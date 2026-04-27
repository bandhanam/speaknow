package com.aicommunicator.domain.usecase

import com.aicommunicator.ai.tts.TextToSpeechEngine
import com.aicommunicator.domain.model.AppLanguage

class TextToSpeechUseCase(private val engine: TextToSpeechEngine) {
    suspend fun ensureReady(): Boolean = engine.init()
    suspend operator fun invoke(text: String, language: AppLanguage) =
        engine.speak(text, language)
    fun shutdown() = engine.shutdown()
}
