package com.aicommunicator.ai.translation

import ai.onnxruntime.OrtSession
import java.io.File

/**
 * Thin wrapper around the SentencePiece vocab shipped with NLLB-200.
 *
 * For the MVP we expose just the surface a greedy decoder needs. The real
 * implementation should bind to the native `sentencepiece` library — drop in
 * `com.github.google.sentencepiece:sentencepiece-android` (or your own JNI wrapper)
 * and replace the bodies below. Keeping it injectable means the rest of the
 * pipeline (and unit tests) stay decoupled from the native side.
 */
open class SentencePieceTokenizer {

    open val bosTokenId: Long = 0L
    open val eosTokenId: Long = 2L

    open fun load(modelFile: File) { /* native init */ }

    open fun langTokenId(langCode: String): Long {
        // NLLB encodes lang tokens like ">>hin_Deva<<" — map to vocab id here.
        return langCode.hashCode().toLong() and 0xFFFFL
    }

    open fun encode(text: String, sourceLang: String): LongArray {
        return text.codePoints().toArray().map { it.toLong() }.toLongArray()
    }

    open fun decode(tokenIds: LongArray): String {
        val sb = StringBuilder()
        tokenIds.forEach { id ->
            if (id == bosTokenId || id == eosTokenId) return@forEach
            if (id in 0x20..0x10FFFF) sb.appendCodePoint(id.toInt())
        }
        return sb.toString().trim()
    }

    open fun argmaxLastToken(result: OrtSession.Result): Long = eosTokenId
}
