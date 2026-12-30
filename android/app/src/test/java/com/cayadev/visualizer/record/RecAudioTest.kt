/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.record

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RecAudioTest {
    private val s = RecAudio.RATE.toLong()

    /** Bloklar [at] anlarında (kare) gelir; her biri [n] kare. Toplam sessizlik ve kırpma döner. */
    private fun run(at: List<Long>, n: Int): Pair<Long, Long> {
        val r = RecAudio()
        var pos = 0L
        var pad = 0L
        var skip = 0L
        for (t in at) {
            val p = r.place(pos, t - n, t, n)
            pos += p.pad + n - p.skip
            pad += p.pad
            skip += p.skip
        }
        return pad to skip
    }

    @Test fun `ilk parça tam yerine konur`() {
        assertEquals(RecAudio.Place(2400, 0), RecAudio().place(0, 2400, 2912, 512))
    }

    @Test fun `takılıp birden gelen ses kesilmez`() {
        // 480 karelik bloklar; her saniye 0,4 sn takılma, sonra hepsi birden
        val at = (1..800L).map { i -> val t = i * 480; if (t % s in 1..(s * 2 / 5)) t / s * s + s * 2 / 5 else t }
        val (pad, skip) = run(at, 480)
        assertTrue("sessizlik $pad", pad <= s * 2 / 5)
        assertEquals(0, skip)
    }

    @Test fun `uzun duraklama tam boyuyla sessizlik olur`() {
        val at = (1..200L).map { it * 480 } + (1..200L).map { 200 * 480 + 2 * s + it * 480 }
        assertEquals(2 * s to 0L, run(at, 480))
    }

    @Test fun `yarım saniyelik gerçek boşluk bir saniye içinde kapanır`() {
        val at = (1..200L).map { it * 480 } + (1..300L).map { 200 * 480 + s / 2 + it * 480 }
        assertEquals(s / 2 to 0L, run(at, 480))
    }

    @Test fun `önden giden ses kırpılır`() {
        // Bir anda yarım saniye fazla blok, sonra düzenli akış
        val at = (1..100L).map { it * 480 } + List(50) { 100 * 480L } + (101..500L).map { it * 480 }
        val (pad, skip) = run(at, 480)
        assertEquals(0, pad)
        assertTrue("kırpılan $skip", skip > 0)
    }

    @Test fun `tek kanal iki yana gider`() {
        assertArrayEquals(shortArrayOf(5, 5, -7, -7), RecAudio.toStereo48(shortArrayOf(5, -7), 2, 1, 48000))
    }

    @Test fun `44,1 kHz bir saniye bir saniye kalır`() {
        val s = ShortArray(44100 * 2) { if (it % 2 == 0) 1000 else -1000 }
        val d = RecAudio.toStereo48(s, s.size, 2, 44100)
        assertEquals(48000 * 2, d.size)
        assertEquals(1000, d[60000].toInt())
        assertEquals(-1000, d[60001].toInt())
    }

    @Test fun `boş girdi`() {
        assertEquals(0, RecAudio.toStereo48(ShortArray(0), 0, 2, 48000).size)
    }
}
