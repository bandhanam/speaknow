package com.aicommunicator.domain.model

data class TranslationResult(
    val sourceText: String,
    val translatedText: String,
    val source: AppLanguage,
    val target: AppLanguage,
    val durationMs: Long
)
