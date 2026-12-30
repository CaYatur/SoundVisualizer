/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.share

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ShareRulesTest {
    @Test
    fun `tur ad ve mime ile belirleniyor`() {
        assertEquals(ShareRules.Kind.AUDIO, ShareRules.kindOf("a.mp3", ""))
        assertEquals(ShareRules.Kind.AUDIO, ShareRules.kindOf("kayit", "audio/mpeg"))
        assertEquals(ShareRules.Kind.LYRICS, ShareRules.kindOf("a.LRC", "application/octet-stream"))
        assertEquals(ShareRules.Kind.LIBRARY, ShareRules.kindOf("a.milk", "application/octet-stream"))
        assertEquals(ShareRules.Kind.LIBRARY, ShareRules.kindOf("a.mp4", "video/mp4"))
        assertEquals(ShareRules.Kind.LIBRARY, ShareRules.kindOf("", ""))
    }

    @Test
    fun `ad klasor disina cikamiyor`() {
        assertEquals("etc passwd.mp3", ShareRules.audioFileName("../../etc/passwd.mp3", "").removePrefix(".. ").trimStart('.', ' '))
        for (n in listOf("../x.mp3", "a/b.mp3", "a\\b.mp3", "..", ".", "", "\u0000.mp3")) {
            val r = ShareRules.audioFileName(n, "audio/mpeg")
            assertFalse(r, r.contains('/') || r.contains('\\') || r.startsWith("."))
            assertTrue(r, r.endsWith(".mp3") && r.length > 4)
        }
    }

    @Test
    fun `uzanti turden, uzun ad kisaliyor`() {
        assertEquals("Şarkı.flac", ShareRules.audioFileName("Şarkı", "audio/flac"))
        assertEquals("v1.2 mix.m4a", ShareRules.audioFileName("v1.2 mix", "audio/mp4"))
        assertTrue(ShareRules.audioFileName("x".repeat(500) + ".mp3", "").length <= 84)
    }

    @Test
    fun `kisayol yalniz sekme aciyor`() {
        assertTrue("audio" in ShareRules.TABS)
        assertFalse("capture" in ShareRules.TABS)
    }
}
