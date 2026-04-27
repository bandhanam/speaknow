package com.aicommunicator.storage

import android.content.Context
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.zip.ZipInputStream

/**
 * Downloads and unpacks offline models on first launch.
 *
 * Layout under `filesDir`:
 *   models/
 *     vosk-model-small-en-us/   (Vosk acoustic model per language)
 *     vosk-model-small-hi/
 *     nllb/
 *       encoder.onnx            (quantized NLLB encoder)
 *       decoder.onnx
 *       tokenizer.model
 *
 * Replace [voskUrl]/[nllbUrl] with your CDN. Models are intentionally NOT
 * bundled inside the APK to keep the install under 30 MB.
 */
class ModelManager(
    private val context: Context,
    private val client: OkHttpClient = defaultClient(),
) {

    private val modelsDir: File get() = File(context.filesDir, "models").apply { mkdirs() }

    fun isLanguageReady(lang: AppLanguage): Boolean =
        File(modelsDir, lang.voskModel).isDirectory

    fun isTranslatorReady(): Boolean {
        val dir = File(modelsDir, "nllb")
        return File(dir, "encoder.onnx").exists() &&
                File(dir, "decoder.onnx").exists() &&
                File(dir, "tokenizer.model").exists()
    }

    /**
     * Ensures every required asset is on disk. Emits a 0..1 progress value so
     * the UI can show a download indicator on first launch.
     */
    fun ensureAssets(languages: Set<AppLanguage>): Flow<Progress> = flow {
        val tasks = mutableListOf<DownloadTask>()
        languages.filterNot(::isLanguageReady).forEach { lang ->
            tasks += DownloadTask(
                url = voskUrl(lang),
                destination = File(modelsDir, lang.voskModel),
                isZip = true,
                label = "Vosk · ${lang.display}",
            )
        }
        if (!isTranslatorReady()) {
            val nllbDir = File(modelsDir, "nllb").apply { mkdirs() }
            tasks += DownloadTask(nllbUrl("encoder.onnx"), File(nllbDir, "encoder.onnx"), false, "NLLB encoder")
            tasks += DownloadTask(nllbUrl("decoder.onnx"), File(nllbDir, "decoder.onnx"), false, "NLLB decoder")
            tasks += DownloadTask(nllbUrl("tokenizer.model"), File(nllbDir, "tokenizer.model"), false, "Tokenizer")
        }

        if (tasks.isEmpty()) {
            emit(Progress(1f, "Ready"))
            return@flow
        }

        tasks.forEachIndexed { index, task ->
            emit(Progress(index.toFloat() / tasks.size, "Downloading ${task.label}…"))
            download(task)
        }
        emit(Progress(1f, "Ready"))
    }.flowOn(Dispatchers.IO)

    private fun download(task: DownloadTask) {
        val request = Request.Builder().url(task.url).build()
        client.newCall(request).execute().use { response ->
            check(response.isSuccessful) { "Download failed: ${task.url} -> HTTP ${response.code}" }
            val body = response.body ?: error("Empty body for ${task.url}")
            if (task.isZip) {
                task.destination.mkdirs()
                ZipInputStream(body.byteStream()).use { zip ->
                    var entry = zip.nextEntry
                    while (entry != null) {
                        val out = File(task.destination, entry.name)
                        if (entry.isDirectory) out.mkdirs() else {
                            out.parentFile?.mkdirs()
                            out.outputStream().use { zip.copyTo(it) }
                        }
                        entry = zip.nextEntry
                    }
                }
            } else {
                task.destination.parentFile?.mkdirs()
                task.destination.outputStream().use { body.byteStream().copyTo(it) }
            }
        }
    }

    private fun voskUrl(lang: AppLanguage): String =
        "https://alphacephei.com/vosk/models/${lang.voskModel}.zip"

    private fun nllbUrl(file: String): String =
        "https://your-cdn.example.com/aicommunicator/nllb-200-distilled-int8/$file"

    data class Progress(val value: Float, val label: String)

    private data class DownloadTask(
        val url: String,
        val destination: File,
        val isZip: Boolean,
        val label: String,
    )

    companion object {
        private fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(5, TimeUnit.MINUTES)
            .build()
    }
}
