/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.idle

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.audiofx.Visualizer
import android.os.SystemClock
import android.util.Log
import com.cayadev.visualizer.audio.AudioHub
import com.cayadev.visualizer.bridge.Messages
import kotlin.math.abs

/* Tek başına sahnenin sesi: telefonun çıkış karışımının dalgası (Visualizer, oturum 0). Mikrofon
   DEĞİL, hizmet ve sistem onayı istemez; ses izni uygulamada önceden verildiyse çalışır, burada
   sorulmaz. Uygulamanın kendi sesi akıyorsa (çalar, süren yakalama) o kullanılır.
   Sessizlik yollanmaz: sayfa o zaman kendi sakin sinyaline döner. */
object MixWave {
    private const val TAG = "SVSolo"
    private const val QUIET_MS = 2500L
    private val users = HashSet<SoloStage>()
    private var vis: Visualizer? = null
    private var seq = 0L
    private var loudAt = 0L

    fun add(app: Context, s: SoloStage) { if (users.add(s) && vis == null) start(app) }
    fun remove(s: SoloStage) { if (users.remove(s) && users.isEmpty()) stop() }

    @SuppressLint("MissingPermission")
    private fun start(app: Context) {
        if (app.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return
        val v = try { Visualizer(0) } catch (e: RuntimeException) { Log.i(TAG, "çıkış ölçeri açılamadı: ${e.message}"); return }
        try {
            v.enabled = false
            v.captureSize = Visualizer.getCaptureSizeRange()[1]
            v.scalingMode = Visualizer.SCALING_MODE_NORMALIZED
            val rate = AudioHub.mixRate(app)
            v.setDataCaptureListener(object : Visualizer.OnDataCaptureListener {
                override fun onWaveFormDataCapture(x: Visualizer, wave: ByteArray, samplingRate: Int) {
                    val now = SystemClock.uptimeMillis()
                    if (wave.any { abs((it.toInt() and 0xff) - 128) > 1 }) loudAt = now
                    if (now - loudAt > QUIET_MS || now - AudioHub.pcmAt < 1000) return
                    AudioHub.toSolo(Messages.wave(seq++ and 0xffffffffL, AudioHub.now(), rate, wave))
                }
                override fun onFftDataCapture(x: Visualizer, fft: ByteArray, samplingRate: Int) {}
            }, Visualizer.getMaxCaptureRate(), true, false)
            v.enabled = true
            vis = v
        } catch (e: RuntimeException) {
            Log.i(TAG, "çıkış ölçeri kurulamadı: ${e.message}")
            v.release()
        }
    }

    private fun stop() {
        val v = vis ?: return
        vis = null
        try { v.enabled = false } catch (e: IllegalStateException) { Log.i(TAG, "ölçer kapanırken: ${e.message}") }
        v.release()
    }
}
