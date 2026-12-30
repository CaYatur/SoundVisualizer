/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer

import org.junit.Assert.assertEquals
import org.junit.Test

class ThermalWatchTest {
    @Test fun batteryHeat() {
        assertEquals(0, ThermalWatch.batteryStatus(439, 0))
        assertEquals(2, ThermalWatch.batteryStatus(440, 0))
        assertEquals(3, ThermalWatch.batteryStatus(470, 2))
        // Eşikte gidip gelmez: 2 °C soğumadan inmez
        assertEquals(3, ThermalWatch.batteryStatus(451, 3))
        assertEquals(2, ThermalWatch.batteryStatus(449, 3))
        assertEquals(2, ThermalWatch.batteryStatus(420, 2))
        assertEquals(0, ThermalWatch.batteryStatus(419, 2))
        assertEquals(0, ThermalWatch.batteryStatus(0, 0))
    }
}
