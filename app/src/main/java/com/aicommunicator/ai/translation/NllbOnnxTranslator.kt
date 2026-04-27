package com.aicommunicator.ai.translation

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.Context
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.nio.LongBuffer

/**
 * NLLB-200 translator using ONNX Runtime.
 *
 * The model + SentencePiece tokenizer are downloaded on first launch into
 * filesDir/models/nllb/. We load them lazily on the first call and cache the
 * session for subsequent translations.
 *
 * Model conversion notes (one-off, on a workstation):
 *   1. Export NLLB-200-distilled-600M from HuggingFace to ONNX
 *      (use `optimum-cli export onnx --model facebook/nllb-200-distilled-600M nllb-onnx/`).
 *   2. Quantize to INT8 with `onnxruntime.quantization.quantize_dynamic`
 *      to bring the footprint down to ~250 MB.
 *   3. Upload encoder.onnx, decoder.onnx and tokenizer.model to your CDN —
 *      the app fetches them via [com.aicommunicator.storage.ModelManager].
 */
class NllbOnnxTranslator(
    private val context: Context,
    private val tokenizer: SentencePieceTokenizer = SentencePieceTokenizer(),
) : TranslationEngine {

    @Volatile private var env: OrtEnvironment? = null
    @Volatile private var encoder: OrtSession? = null
    @Volatile private var decoder: OrtSession? = null

    private fun ensureLoaded() {
        if (encoder != null && decoder != null) return
        synchronized(this) {
            if (encoder != null && decoder != null) return
            val dir = File(context.filesDir, "models/nllb")
            check(dir.exists()) { "NLLB model directory missing: ${dir.absolutePath}" }

            val ortEnv = OrtEnvironment.getEnvironment().also { env = it }
            val opts = OrtSession.SessionOptions().apply {
                setIntraOpNumThreads(Runtime.getRuntime().availableProcessors().coerceAtMost(4))
                setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
            }
            encoder = ortEnv.createSession(File(dir, "encoder.onnx").absolutePath, opts)
            decoder = ortEnv.createSession(File(dir, "decoder.onnx").absolutePath, opts)
            tokenizer.load(File(dir, "tokenizer.model"))
        }
    }

    override suspend fun translate(
        text: String,
        source: AppLanguage,
        target: AppLanguage
    ): String = withContext(Dispatchers.Default) {
        if (text.isBlank()) return@withContext ""
        ensureLoaded()

        val ortEnv = env ?: return@withContext ""
        val enc = encoder ?: return@withContext ""
        val dec = decoder ?: return@withContext ""

        val inputIds = tokenizer.encode(text, sourceLang = source.code)
        val attentionMask = LongArray(inputIds.size) { 1L }
        val shape = longArrayOf(1, inputIds.size.toLong())

        val encOutputs = OnnxTensor.createTensor(ortEnv, LongBuffer.wrap(inputIds), shape).use { ids ->
            OnnxTensor.createTensor(ortEnv, LongBuffer.wrap(attentionMask), shape).use { mask ->
                enc.run(mapOf("input_ids" to ids, "attention_mask" to mask))
            }
        }

        val outputIds = greedyDecode(
            ortEnv = ortEnv,
            decoder = dec,
            encoderHidden = encOutputs,
            attentionMask = attentionMask,
            targetLang = target.code,
        )
        encOutputs.close()
        tokenizer.decode(outputIds)
    }

    /**
     * Minimal greedy decoder. For production, plug in beam search and a KV cache
     * to keep latency under ~150 ms per sentence on a mid-range device.
     */
    private fun greedyDecode(
        ortEnv: OrtEnvironment,
        decoder: OrtSession,
        encoderHidden: OrtSession.Result,
        attentionMask: LongArray,
        targetLang: String,
        maxTokens: Int = 128,
    ): LongArray {
        val tokens = mutableListOf(tokenizer.bosTokenId, tokenizer.langTokenId(targetLang))
        val maskShape = longArrayOf(1, attentionMask.size.toLong())

        repeat(maxTokens) {
            val decShape = longArrayOf(1, tokens.size.toLong())
            OnnxTensor.createTensor(ortEnv, LongBuffer.wrap(tokens.toLongArray()), decShape).use { decIds ->
                OnnxTensor.createTensor(ortEnv, LongBuffer.wrap(attentionMask), maskShape).use { mask ->
                    val out = decoder.run(
                        mapOf(
                            "input_ids" to decIds,
                            "encoder_hidden_states" to encoderHidden[0],
                            "encoder_attention_mask" to mask,
                        )
                    )
                    val nextId = tokenizer.argmaxLastToken(out)
                    out.close()
                    tokens.add(nextId)
                    if (nextId == tokenizer.eosTokenId) return tokens.toLongArray()
                }
            }
        }
        return tokens.toLongArray()
    }

    override fun close() {
        encoder?.close(); encoder = null
        decoder?.close(); decoder = null
        env?.close(); env = null
    }
}
