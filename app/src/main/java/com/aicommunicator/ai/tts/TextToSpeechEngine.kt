package com.aicommunicator.ai.tts

import android.content.Context
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.suspendCancellableCoroutine
import java.util.Locale
import java.util.UUID
import kotlin.coroutines.resume

/**
 * Wraps Android's on-device [TextToSpeech] engine.
 *
 * `init` is suspended so callers can safely await the first available voice
 * before queuing utterances. `speak` returns once the audio has finished
 * playing, which makes it easy to chain UI state transitions.
 */
class TextToSpeechEngine(private val context: Context) {

    private var tts: TextToSpeech? = null

    suspend fun init(): Boolean = suspendCancellableCoroutine { cont ->
        val engine = TextToSpeech(context.applicationContext) { status ->
            if (cont.isActive) cont.resume(status == TextToSpeech.SUCCESS)
        }
        tts = engine
        cont.invokeOnCancellation { shutdown() }
    }

    suspend fun speak(text: String, language: AppLanguage): Unit = suspendCancellableCoroutine { cont ->
        val engine = tts ?: run {
            if (cont.isActive) cont.resume(Unit)
            return@suspendCancellableCoroutine
        }
        val locale = Locale.forLanguageTag(language.locale)
        val available = engine.setLanguage(locale)
        if (available == TextToSpeech.LANG_MISSING_DATA || available == TextToSpeech.LANG_NOT_SUPPORTED) {
            if (cont.isActive) cont.resume(Unit)
            return@suspendCancellableCoroutine
        }

        val utteranceId = UUID.randomUUID().toString()
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) { if (cont.isActive) cont.resume(Unit) }
            @Deprecated("Deprecated in API 21+")
            override fun onError(id: String?) { if (cont.isActive) cont.resume(Unit) }
        })
        engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)

        cont.invokeOnCancellation { engine.stop() }
    }

    fun shutdown() {
        tts?.stop()
        tts?.shutdown()
        tts = null
    }
}
