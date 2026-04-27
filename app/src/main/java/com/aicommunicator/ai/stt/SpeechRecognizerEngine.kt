package com.aicommunicator.ai.stt

import android.content.Context
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flowOn
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import java.io.File

/**
 * Offline speech recognizer backed by Vosk.
 *
 * Models live under context.filesDir/models/<voskModel>/ and are downloaded
 * by [com.aicommunicator.storage.ModelManager] on first launch — never bundled
 * inside the APK to keep install size small.
 */
class SpeechRecognizerEngine(private val context: Context) {

    private var speechService: SpeechService? = null
    private var recognizer: Recognizer? = null
    private var model: Model? = null

    /**
     * Streams recognition events for [language].
     *
     * Emits partial hypotheses as they arrive and a final transcript when the
     * speaker pauses. The flow auto-cleans the audio pipeline on cancellation.
     */
    fun listen(language: AppLanguage): Flow<SttEvent> = callbackFlow {
        val modelDir = File(context.filesDir, "models/${language.voskModel}")
        check(modelDir.exists()) { "Vosk model missing: ${modelDir.absolutePath}" }

        val loadedModel = Model(modelDir.absolutePath).also { model = it }
        val rec = Recognizer(loadedModel, SAMPLE_RATE).also { recognizer = it }

        val listener = object : RecognitionListener {
            override fun onPartialResult(hypothesis: String?) {
                hypothesis?.let { trySend(SttEvent.Partial(extract(it, "partial"))) }
            }

            override fun onResult(hypothesis: String?) {
                hypothesis?.let { trySend(SttEvent.Final(extract(it, "text"))) }
            }

            override fun onFinalResult(hypothesis: String?) {
                hypothesis?.let { trySend(SttEvent.Final(extract(it, "text"))) }
                channel.close()
            }

            override fun onError(e: Exception?) {
                close(e ?: RuntimeException("Vosk error"))
            }

            override fun onTimeout() {
                channel.close()
            }
        }

        speechService = SpeechService(rec, SAMPLE_RATE).also { it.startListening(listener) }

        awaitClose { stop() }
    }.flowOn(Dispatchers.IO)

    fun stop() {
        speechService?.stop()
        speechService?.shutdown()
        speechService = null
        recognizer?.close()
        recognizer = null
        model?.close()
        model = null
    }

    private fun extract(json: String, key: String): String =
        runCatching { JSONObject(json).optString(key, "") }.getOrDefault("")

    sealed interface SttEvent {
        data class Partial(val text: String) : SttEvent
        data class Final(val text: String) : SttEvent
    }

    companion object {
        private const val SAMPLE_RATE = 16_000.0f
    }
}
