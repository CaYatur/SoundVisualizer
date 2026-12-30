/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.PowerManager
import android.util.Log

/* ISINMA DURUMU (docs/android/HOST.md `thermal`).

   Sistemin kendi ölçüsü (0 = normal … 6 = kapanıyor). Sistem ısınınca işlemciyi ve
   grafiği kendisi yavaşlatıyor; görüntü o zaman düzensiz kasıyor. Sayfa daha erken,
   ölçülü biçimde kaliteyi düşürür (src/mobile/thermal.js). Uygulama düzeyinde dinlenir:
   motor yüzen pencerede Activity'siz de yaşıyor.

   PİL YEDEĞİ. Bazı telefonlar bu ölçüyü hiç vermiyor (Redmi Note 9 Pro, Android 12: pil 46 °C
   iken durum hâlâ 0). Pil sıcaklığı her telefonda var: 44 °C orta, 47 °C ciddi sayılır, 2 °C
   soğumadan geri alınmaz. İkisinden yüksek olan geçerli. */
object ThermalWatch {
    @Volatile
    var status = 0
        private set

    /** Durum değişince (ana iş parçacığında). */
    var listener: ((Int) -> Unit)? = null

    private var registered = false
    private var system = 0
    private var battery = 0

    /** Pil sıcaklığı (onda bir °C) → ısı durumu; `was` bir önceki sonuç. */
    fun batteryStatus(temp: Int, was: Int): Int {
        fun on(limit: Int, status: Int) = temp >= if (was >= status) limit - 20 else limit
        return if (on(470, 3)) 3 else if (on(440, 2)) 2 else 0
    }

    private fun publish() {
        val s = maxOf(system, battery)
        if (s == status) return
        status = s
        listener?.invoke(s)
        // Uygulama hiç açılmadıysa dinleyici yok; ekran koruyucu ve duvar kâğıdı yine de duyar
        com.cayadev.visualizer.idle.SoloStage.event("thermal", org.json.JSONObject().put("status", s))
    }

    fun start(context: Context) {
        if (registered) return
        registered = true
        val app = context.applicationContext
        app.registerReceiver(object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                battery = batteryStatus(i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0), battery)
                publish()
            }
        }, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val pm = app.getSystemService(PowerManager::class.java) ?: return
        try {
            pm.addThermalStatusListener(app.mainExecutor) { s ->
                system = s
                publish()
            }
        } catch (e: RuntimeException) {
            // Isı bilgisini vermeyen cihaz: kalite kendiliğinden düşmez, gerisi aynı
            Log.w("SVThermal", "ısı durumu okunamıyor", e)
        }
    }
}
