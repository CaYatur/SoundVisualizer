/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.idle

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.service.wallpaper.WallpaperService
import android.util.Log
import android.view.SurfaceHolder
import com.cayadev.visualizer.ScenePresentation
import com.cayadev.visualizer.web.WebShell
import kotlin.math.min
import kotlin.math.roundToInt

/* CANLI DUVAR KÂĞIDI. WebView duvar kâğıdının yüzeyine doğrudan çizemez; canlı kayıttaki gibi
   özel bir sanal ekrana çizer, o ekranın yüzeyi duvar kâğıdınınkidir. Görünmezken ve pil
   tasarrufunda sahne durur (yüzeyde son kare kalır). */
class SceneWallpaper : WallpaperService() {
    override fun onCreateEngine(): Engine = SceneEngine()

    private inner class SceneEngine : Engine() {
        private val main = Handler(Looper.getMainLooper())
        private val power = getSystemService(PowerManager::class.java)
        private var screen: VirtualDisplay? = null
        private var show: ScenePresentation? = null
        private var stage: SoloStage? = null
        private var fails = 0
        private var ready = false
        private val saver = object : BroadcastReceiver() { override fun onReceive(c: Context, i: Intent) = sync() }

        override fun onCreate(holder: SurfaceHolder) {
            super.onCreate(holder)
            registerReceiver(saver, IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED))
        }

        /* Sanal ekran yüzeyle aynı boyda: küçüğü büyütülmüyor (köşede kalıyor), gerçek duvar
           kâğıdında setFixedSize da yasak. Sahnenin tuvalleri zaten 720p ile sınırlı. */
        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            val dpi = (min(width, height) * 160f / 411f).roundToInt()
            val d = screen
            if (d != null) { d.resize(width, height, dpi); d.surface = holder.surface; sync(); return }
            screen = getSystemService(DisplayManager::class.java).createVirtualDisplay(
                "SoundVisualizer", width, height, dpi, holder.surface,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION,
            )
            build()
        }

        private fun build() {
            val d = screen?.display ?: return
            if (WebShell.missingFeatures().isNotEmpty()) return
            val p = ScenePresentation(applicationContext, d)
            try { p.show() } catch (e: RuntimeException) { Log.w(TAG, "duvar kâğıdı penceresi açılamadı", e); return }
            show = p
            // Hep çöken bir sahne sonsuz döngüye girmesin; bir dakika çalışan sahne sayacı sıfırlar
            val born = SystemClock.elapsedRealtime()
            stage = SoloStage(p.context, "wall") {
                drop()
                fails = if (SystemClock.elapsedRealtime() - born > 60_000) 1 else fails + 1
                // Görünmüyorsa şimdi değil, görününce kurulur
                if (fails <= 3) main.postDelayed({ if (stage == null && isVisible) build() }, 4000L * fails)
            }.also { it.open(p.frame) }
            ready = true
            sync()
        }

        /* Pil tasarrufunda ilk kare yine de çizilsin diye sayfa birkaç saniye çalışır. */
        private fun sync() {
            val on = isVisible && screen != null
            stage?.setVisible(on)
            main.removeCallbacks(freeze)
            if (on && power?.isPowerSaveMode == true) main.postDelayed(freeze, if (ready) 6000 else 1500)
            if (on) ready = false
        }
        private val freeze = Runnable { stage?.setVisible(false) }

        override fun onVisibilityChanged(visible: Boolean) { super.onVisibilityChanged(visible); if (visible && stage == null && fails <= 3) build() else sync() }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            stage?.setVisible(false)
            screen?.surface = null
            super.onSurfaceDestroyed(holder)
        }

        private fun drop() {
            stage?.close()
            stage = null
            try { show?.dismiss() } catch (e: RuntimeException) { Log.i(TAG, "pencere kapanırken: ${e.message}") }
            show = null
        }

        override fun onDestroy() {
            main.removeCallbacksAndMessages(null)
            unregisterReceiver(saver)
            drop()
            screen?.release()
            screen = null
            super.onDestroy()
        }
    }

    companion object {
        private const val TAG = "SVSolo"
    }
}
