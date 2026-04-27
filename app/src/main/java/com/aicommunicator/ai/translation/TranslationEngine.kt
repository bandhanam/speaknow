package com.aicommunicator.ai.translation

import com.aicommunicator.domain.model.AppLanguage

/**
 * Abstract translation contract — lets us swap the underlying engine
 * (ONNX Runtime, llama.cpp, fake, etc.) without touching the use-cases.
 */
interface TranslationEngine {
    suspend fun translate(text: String, source: AppLanguage, target: AppLanguage): String
    fun close()
}
