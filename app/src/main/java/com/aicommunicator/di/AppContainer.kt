package com.aicommunicator.di

import android.content.Context
import com.aicommunicator.ai.stt.SpeechRecognizerEngine
import com.aicommunicator.ai.translation.NllbOnnxTranslator
import com.aicommunicator.ai.translation.TranslationEngine
import com.aicommunicator.ai.tts.TextToSpeechEngine
import com.aicommunicator.data.repository.TranslationRepository
import com.aicommunicator.domain.usecase.SpeechToTextUseCase
import com.aicommunicator.domain.usecase.TextToSpeechUseCase
import com.aicommunicator.domain.usecase.TranslateUseCase
import com.aicommunicator.storage.ModelManager

/**
 * Lightweight, hand-rolled DI graph. Keeps the project free of Hilt/Dagger
 * for the MVP — swap in a real DI framework as the app grows.
 */
class AppContainer(context: Context) {

    private val appContext = context.applicationContext

    val modelManager: ModelManager by lazy { ModelManager(appContext) }

    private val sttEngine: SpeechRecognizerEngine by lazy { SpeechRecognizerEngine(appContext) }
    private val ttsEngine: TextToSpeechEngine by lazy { TextToSpeechEngine(appContext) }
    private val translator: TranslationEngine by lazy { NllbOnnxTranslator(appContext) }

    private val translationRepository: TranslationRepository by lazy {
        TranslationRepository(translator)
    }

    val speechToTextUseCase: SpeechToTextUseCase by lazy { SpeechToTextUseCase(sttEngine) }
    val translateUseCase: TranslateUseCase by lazy { TranslateUseCase(translationRepository) }
    val textToSpeechUseCase: TextToSpeechUseCase by lazy { TextToSpeechUseCase(ttsEngine) }
}
