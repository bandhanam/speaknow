package com.aicommunicator.domain

import com.aicommunicator.domain.model.AppLanguage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test

class AppLanguageTest {

    @Test
    fun `every language has a non-blank NLLB code, locale and Vosk model`() {
        AppLanguage.entries.forEach { lang ->
            assertNotNull(lang.code)
            assertNotNull(lang.locale)
            assertNotNull(lang.voskModel)
            assert(lang.code.isNotBlank()) { "${lang.name} has blank code" }
            assert(lang.locale.isNotBlank()) { "${lang.name} has blank locale" }
            assert(lang.voskModel.isNotBlank()) { "${lang.name} has blank voskModel" }
        }
    }

    @Test
    fun `fromCode returns the matching language`() {
        assertEquals(AppLanguage.HINDI, AppLanguage.fromCode("hin_Deva"))
        assertEquals(AppLanguage.TAMIL, AppLanguage.fromCode("tam_Taml"))
    }

    @Test
    fun `fromCode falls back to English on unknown code`() {
        assertEquals(AppLanguage.ENGLISH, AppLanguage.fromCode("zz_Zzzz"))
    }
}
