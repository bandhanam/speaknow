package com.aicommunicator.domain.usecase

import com.aicommunicator.data.repository.TranslationRepository
import com.aicommunicator.domain.model.AppLanguage
import com.aicommunicator.domain.model.TranslationResult

class TranslateUseCase(private val repository: TranslationRepository) {
    suspend operator fun invoke(
        text: String,
        source: AppLanguage,
        target: AppLanguage,
    ): TranslationResult = repository.translate(text, source, target)
}
