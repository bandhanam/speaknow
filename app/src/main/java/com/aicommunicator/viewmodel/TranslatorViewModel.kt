package com.aicommunicator.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.aicommunicator.ai.stt.SpeechRecognizerEngine.SttEvent
import com.aicommunicator.di.AppContainer
import com.aicommunicator.domain.model.AppLanguage
import com.aicommunicator.domain.usecase.SpeechToTextUseCase
import com.aicommunicator.domain.usecase.TextToSpeechUseCase
import com.aicommunicator.domain.usecase.TranslateUseCase
import com.aicommunicator.storage.ModelManager
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Drives the single translator screen.
 *
 * State is exposed as an immutable [UiState] so Compose can collect it with
 * `collectAsStateWithLifecycle()` and re-render predictably.
 */
class TranslatorViewModel(
    private val stt: SpeechToTextUseCase,
    private val translate: TranslateUseCase,
    private val tts: TextToSpeechUseCase,
    private val modelManager: ModelManager,
) : ViewModel() {

    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state.asStateFlow()

    private var listenJob: Job? = null

    init {
        viewModelScope.launch { tts.ensureReady() }
        prepareModels()
    }

    fun setInputLanguage(language: AppLanguage) =
        _state.update { it.copy(inputLanguage = language) }

    fun setOutputLanguage(language: AppLanguage) =
        _state.update { it.copy(outputLanguage = language) }

    fun swapLanguages() = _state.update {
        it.copy(inputLanguage = it.outputLanguage, outputLanguage = it.inputLanguage)
    }

    fun toggleListening() {
        if (_state.value.phase == Phase.Listening) stopListening() else startListening()
    }

    fun replayOutput() {
        val current = _state.value
        if (current.outputText.isBlank()) return
        viewModelScope.launch {
            _state.update { it.copy(phase = Phase.Speaking) }
            tts(current.outputText, current.outputLanguage)
            _state.update { it.copy(phase = Phase.Idle) }
        }
    }

    private fun startListening() {
        val current = _state.value
        listenJob?.cancel()
        listenJob = viewModelScope.launch {
            _state.update { it.copy(phase = Phase.Listening, inputText = "", outputText = "") }
            runCatching {
                stt(current.inputLanguage).collect { event ->
                    when (event) {
                        is SttEvent.Partial -> _state.update { it.copy(inputText = event.text) }
                        is SttEvent.Final -> {
                            _state.update { it.copy(inputText = event.text) }
                            if (event.text.isNotBlank()) translateAndSpeak(event.text)
                        }
                    }
                }
            }.onFailure { error ->
                _state.update { it.copy(phase = Phase.Idle, errorMessage = error.message) }
            }
        }
    }

    private fun stopListening() {
        stt.stop()
        listenJob?.cancel()
        _state.update { it.copy(phase = Phase.Idle) }
    }

    private suspend fun translateAndSpeak(text: String) {
        val current = _state.value
        _state.update { it.copy(phase = Phase.Translating) }
        val result = translate(text, current.inputLanguage, current.outputLanguage)
        _state.update { it.copy(outputText = result.translatedText, phase = Phase.Speaking) }
        tts(result.translatedText, current.outputLanguage)
        _state.update { it.copy(phase = Phase.Idle) }
    }

    private fun prepareModels() {
        viewModelScope.launch {
            val needed = setOf(AppLanguage.ENGLISH, AppLanguage.HINDI, AppLanguage.TAMIL, AppLanguage.TELUGU)
            modelManager.ensureAssets(needed).collect { progress ->
                _state.update {
                    it.copy(
                        downloadProgress = progress.value,
                        downloadLabel = progress.label,
                        modelsReady = progress.value >= 1f,
                    )
                }
            }
        }
    }

    override fun onCleared() {
        super.onCleared()
        stt.stop()
        tts.shutdown()
    }

    data class UiState(
        val inputLanguage: AppLanguage = AppLanguage.ENGLISH,
        val outputLanguage: AppLanguage = AppLanguage.HINDI,
        val inputText: String = "",
        val outputText: String = "",
        val phase: Phase = Phase.Idle,
        val downloadProgress: Float = 0f,
        val downloadLabel: String = "",
        val modelsReady: Boolean = false,
        val errorMessage: String? = null,
    )

    enum class Phase { Idle, Listening, Translating, Speaking }

    class Factory(private val container: AppContainer) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T = TranslatorViewModel(
            stt = container.speechToTextUseCase,
            translate = container.translateUseCase,
            tts = container.textToSpeechUseCase,
            modelManager = container.modelManager,
        ) as T
    }
}
