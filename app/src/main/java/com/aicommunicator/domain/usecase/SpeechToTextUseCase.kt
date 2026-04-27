package com.aicommunicator.domain.usecase

import com.aicommunicator.ai.stt.SpeechRecognizerEngine
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.flow.Flow

class SpeechToTextUseCase(private val engine: SpeechRecognizerEngine) {
    operator fun invoke(language: AppLanguage): Flow<SpeechRecognizerEngine.SttEvent> =
        engine.listen(language)

    fun stop() = engine.stop()
}
