package com.aicommunicator.preview

import kotlinx.coroutines.delay

/**
 * Stand-in for the offline pipeline so the desktop preview is interactive
 * without an Android device, microphone, or downloaded models.
 *
 * - "Listening" replays a hard-coded phrase per source language.
 * - "Translation" uses a tiny lookup table; unknown phrases get prefixed.
 * - "Speaking" is just a delay so the UI states animate convincingly.
 */
object FakeTranslator {

    private val sampleInputs = mapOf(
        PreviewLanguage.ENGLISH to "Hello, how are you today?",
        PreviewLanguage.HINDI to "नमस्ते, आप कैसे हैं?",
        PreviewLanguage.TAMIL to "வணக்கம், எப்படி இருக்கிறீர்கள்?",
        PreviewLanguage.TELUGU to "నమస్కారం, మీరు ఎలా ఉన్నారు?",
    )

    private val canned = mapOf(
        (PreviewLanguage.ENGLISH to PreviewLanguage.HINDI) to "नमस्ते, आज आप कैसे हैं?",
        (PreviewLanguage.ENGLISH to PreviewLanguage.TAMIL) to "வணக்கம், இன்று எப்படி இருக்கிறீர்கள்?",
        (PreviewLanguage.ENGLISH to PreviewLanguage.TELUGU) to "నమస్కారం, ఈరోజు మీరు ఎలా ఉన్నారు?",
        (PreviewLanguage.HINDI to PreviewLanguage.ENGLISH) to "Hello, how are you?",
        (PreviewLanguage.TAMIL to PreviewLanguage.ENGLISH) to "Hello, how are you?",
        (PreviewLanguage.TELUGU to PreviewLanguage.ENGLISH) to "Hello, how are you?",
    )

    fun sampleFor(lang: PreviewLanguage): String =
        sampleInputs[lang] ?: "Sample phrase"

    suspend fun listen(): String {
        delay(900)
        return ""
    }

    suspend fun translate(text: String, source: PreviewLanguage, target: PreviewLanguage): String {
        delay(550)
        if (source == target) return text
        return canned[source to target] ?: "[$source -> $target] $text"
    }

    suspend fun speak(text: String) {
        delay(text.length.coerceAtMost(40) * 30L + 400L)
    }
}
