package com.aicommunicator.data.repository

import com.aicommunicator.ai.translation.TranslationEngine
import com.aicommunicator.domain.model.AppLanguage
import com.aicommunicator.domain.model.TranslationResult

/**
 * Single source of truth for translation requests.
 *
 * Caches the latest result so the UI can show "previous translation" without
 * re-running inference. Extend with a Room-backed history table when shipping
 * Phase 2 (chat-style log + favorites).
 */
class TranslationRepository(
    private val engine: TranslationEngine,
) {

    @Volatile private var lastResult: TranslationResult? = null

    suspend fun translate(
        text: String,
        source: AppLanguage,
        target: AppLanguage,
    ): TranslationResult {
        val cached = lastResult
        if (cached != null &&
            cached.sourceText == text &&
            cached.source == source &&
            cached.target == target
        ) return cached

        val started = System.currentTimeMillis()
        val translated = engine.translate(text, source, target)
        return TranslationResult(
            sourceText = text,
            translatedText = translated,
            source = source,
            target = target,
            durationMs = System.currentTimeMillis() - started,
        ).also { lastResult = it }
    }

    fun clearCache() { lastResult = null }
}
