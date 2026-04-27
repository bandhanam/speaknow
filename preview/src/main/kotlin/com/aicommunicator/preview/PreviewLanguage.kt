package com.aicommunicator.preview

/**
 * Desktop-only mirror of the Android `AppLanguage` enum.
 *
 * We can't depend on the Android module from a JVM-only Compose Desktop app,
 * so the preview keeps its own tiny copy. Same fields, same display strings.
 */
enum class PreviewLanguage(
    val code: String,
    val locale: String,
    val display: String,
) {
    ENGLISH("eng_Latn", "en-US", "English"),
    HINDI("hin_Deva", "hi-IN", "हिन्दी"),
    TAMIL("tam_Taml", "ta-IN", "தமிழ்"),
    TELUGU("tel_Telu", "te-IN", "తెలుగు"),
}
