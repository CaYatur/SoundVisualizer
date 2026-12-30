/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.idle

import android.service.dreams.DreamService
import android.widget.FrameLayout
import com.cayadev.visualizer.web.WebShell

/* EKRAN KORUYUCU: şarjda ya da yuvadayken sahne, saat ve çalan parça. Ne zaman açılacağına
   Android'in kendi ayarı karar verir; dokununca kapanır. */
class SceneDream : DreamService() {
    private var stage: SoloStage? = null

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = true
        val frame = FrameLayout(this).apply { setBackgroundColor(android.graphics.Color.BLACK) }
        setContentView(frame)
        if (WebShell.missingFeatures().isNotEmpty()) { finish(); return }
        stage = SoloStage(this, "dream", { isScreenBright = !it }) { finish() }.also { it.open(frame) }
    }

    override fun onDreamingStarted() { super.onDreamingStarted(); stage?.setVisible(true) }
    override fun onDreamingStopped() { stage?.setVisible(false); super.onDreamingStopped() }
    override fun onDetachedFromWindow() { stage?.close(); stage = null; super.onDetachedFromWindow() }
}
