/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.update

import androidx.activity.ComponentActivity

/* GITHUB DERLEMESİ: mağazanın kendi güncelleme akışı yok. Yeni sürüm uyarısı eskisi gibi
   GitHub sürüm listesinden gelir (update/AppUpdate.kt). Play derlemesinde aynı ad
   (src/play) Google Play uygulama içi güncellemesini çalıştırır. */
object StoreUpdates {
    fun attach(activity: ComponentActivity) {}
    fun onResume(activity: ComponentActivity) {}
    fun onDestroy(activity: ComponentActivity) {}
}
