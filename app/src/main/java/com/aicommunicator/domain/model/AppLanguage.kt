package com.aicommunicator.domain.model

/**
 * Languages supported by the offline pipeline.
 *
 * - [code]      -> NLLB-200 language code (used by the translation model).
 * - [locale]    -> BCP-47 tag used by Android's TextToSpeech engine.
 * - [voskModel] -> Folder name of the Vosk acoustic model (downloaded on first launch).
 * - [display]   -> Human-readable label shown in the UI.
 */
enum class AppLanguage(
    val code: String,
    val locale: String,
    val voskModel: String,
    val display: String
) {
    ENGLISH("eng_Latn", "en-US", "vosk-model-small-en-us", "English"),
    HINDI("hin_Deva", "hi-IN", "vosk-model-small-hi", "हिन्दी"),
    TAMIL("tam_Taml", "ta-IN", "vosk-model-small-ta", "தமிழ்"),
    TELUGU("tel_Telu", "te-IN", "vosk-model-small-te", "తెలుగు");

    companion object {
        fun fromCode(code: String): AppLanguage =
            entries.firstOrNull { it.code == code } ?: ENGLISH
    }
}
