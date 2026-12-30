/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.share

/* PAYLAŞILAN DOSYANIN KURALLARI (Android'e bağlı olmayan kısım; ShareRulesTest).

   Ad ve tür başka bir uygulamadan geliyor, ikisine de güvenilmez: ad temizlenir,
   tür adın uzantısıyla birlikte değerlendirilir. */
object ShareRules {
    enum class Kind { AUDIO, LYRICS, LIBRARY }

    const val MAX_FILES = 20
    const val MAX_AUDIO_BYTES = 512L * 1024 * 1024

    /** Kısayolların açabildiği sekmeler. Hiçbiri kendiliğinden ses yakalama başlatmaz. */
    val TABS = setOf("scene", "layers", "library", "audio", "settings")

    private val AUDIO_EXT = setOf("mp3", "m4a", "aac", "ogg", "oga", "opus", "flac", "wav", "mka")
    private val LYRICS_EXT = setOf("lrc", "srt")

    private fun ext(name: String) = name.substringAfterLast('.', "").lowercase()

    /** Kitaplığın tanımadığı dosyayı kitaplık kendisi atlar ve sayar. */
    fun kindOf(name: String, mime: String): Kind {
        val e = ext(name)
        return when {
            e in LYRICS_EXT -> Kind.LYRICS
            mime.startsWith("audio/", true) || e in AUDIO_EXT -> Kind.AUDIO
            else -> Kind.LIBRARY
        }
    }

    /** Dosya sisteminde güvenli ad; uzantı yoksa ya da ses uzantısı değilse türden. */
    fun audioFileName(name: String, mime: String): String {
        val known = ext(name) in AUDIO_EXT
        val e = if (known) ext(name) else when (mime.lowercase()) {
            "audio/mpeg", "audio/mp3" -> "mp3"
            "audio/ogg", "application/ogg" -> "ogg"
            "audio/opus" -> "opus"
            "audio/flac", "audio/x-flac" -> "flac"
            "audio/wav", "audio/x-wav", "audio/wave" -> "wav"
            "audio/aac" -> "aac"
            else -> "m4a"
        }
        val raw = if (known) name.substringBeforeLast('.') else name
        val base = raw.map { if (it.code < 32 || it.code == 127 || it in "/\\:*?\"<>|") ' ' else it }.joinToString("")
            .replace(Regex("\\s+"), " ").trim().trimStart('.').trim().take(80).trim()
        return base.ifEmpty { "song" } + "." + e
    }
}
