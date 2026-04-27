package com.aicommunicator.data

import com.aicommunicator.ai.translation.TranslationEngine
import com.aicommunicator.data.repository.TranslationRepository
import com.aicommunicator.domain.model.AppLanguage
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

class TranslationRepositoryTest {

    private class FakeEngine : TranslationEngine {
        var calls = 0
        override suspend fun translate(text: String, source: AppLanguage, target: AppLanguage): String {
            calls += 1
            return "[$source->$target] $text"
        }
        override fun close() {}
    }

    @Test
    fun `translate returns engine output`() = runTest {
        val engine = FakeEngine()
        val repo = TranslationRepository(engine)
        val result = repo.translate("hello", AppLanguage.ENGLISH, AppLanguage.HINDI)
        assertEquals("[ENGLISH->HINDI] hello", result.translatedText)
        assertEquals(AppLanguage.ENGLISH, result.source)
        assertEquals(AppLanguage.HINDI, result.target)
    }

    @Test
    fun `repeated identical request is served from cache`() = runTest {
        val engine = FakeEngine()
        val repo = TranslationRepository(engine)
        repo.translate("hello", AppLanguage.ENGLISH, AppLanguage.HINDI)
        repo.translate("hello", AppLanguage.ENGLISH, AppLanguage.HINDI)
        assertEquals(1, engine.calls)
    }

    @Test
    fun `clearCache forces a re-run`() = runTest {
        val engine = FakeEngine()
        val repo = TranslationRepository(engine)
        repo.translate("hi", AppLanguage.ENGLISH, AppLanguage.HINDI)
        repo.clearCache()
        repo.translate("hi", AppLanguage.ENGLISH, AppLanguage.HINDI)
        assertEquals(2, engine.calls)
    }
}
