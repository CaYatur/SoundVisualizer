/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer

import android.content.Context
import android.os.PowerManager
import android.util.Log

/* ISINMA DURUMU (docs/android/HOST.md `thermal`).

   Sistemin kendi ölçüsü (0 = normal … 6 = kapanıyor). Sistem ısınınca işlemciyi ve
   grafiği kendisi yavaşlatıyor; görüntü o zaman düzensiz kasıyor. Sayfa daha erken,
   ölçülü biçimde kaliteyi düşürür (src/mobile/thermal.js). Uygulama düzeyinde dinlenir:
   motor yüzen pencerede Activity'siz de yaşıyor. */
object ThermalWatch {
    @Volatile
    var status = 0
        private set

    /** Durum değişince (ana iş parçacığında). */
    var listener: ((Int) -> Unit)? = null

    private var registered = false

    fun start(context: Context) {
        if (registered) return
        registered = true
        val app = context.applicationContext
        val pm = app.getSystemService(PowerManager::class.java) ?: return
        try {
            pm.addThermalStatusListener(app.mainExecutor) { s ->
                if (s == status) return@addThermalStatusListener
                status = s
                listener?.invoke(s)
                // Uygulama hiç açılmadıysa dinleyici yok; ekran koruyucu ve duvar kâğıdı yine de duyar
                com.cayadev.visualizer.idle.SoloStage.event("thermal", org.json.JSONObject().put("status", s))
            }
        } catch (e: RuntimeException) {
            // Isı bilgisini vermeyen cihaz: kalite kendiliğinden düşmez, gerisi aynı
            Log.w("SVThermal", "ısı durumu okunamıyor", e)
        }
    }
}
