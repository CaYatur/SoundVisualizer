/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.idle

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.WebView
import com.cayadev.visualizer.AppRequests
import com.cayadev.visualizer.BuildConfig
import com.cayadev.visualizer.EngineHost
import com.cayadev.visualizer.OutputHub
import com.cayadev.visualizer.OutputRequests
import com.cayadev.visualizer.ThermalWatch
import com.cayadev.visualizer.audio.AudioHub
import com.cayadev.visualizer.bridge.Bridge
import com.cayadev.visualizer.media.NowPlaying
import com.cayadev.visualizer.web.WebShell
import org.json.JSONObject
import java.io.File
import java.util.concurrent.CopyOnWriteArraySet

/* TEK BAŞINA SAHNE (docs/android/HOST.md "Screensaver and wallpaper").

   Ekran koruyucunun ve duvar kâğıdının sayfası. Uygulama hiç açılmadan da çalışır: sayfa ayarı
   dosyadan okur, yazamaz; bilgisayar bağlantısı, yakalama ya da kamera buradan başlamaz.
   Birden çok olabilir (duvar kâğıdının önizlemesi ile kendisi), bu yüzden tek örnek değil. */
class SoloStage(private val context: Context, private val kind: String, private val dim: (Boolean) -> Unit = {}, private val dead: () -> Unit) {
    private val app = context.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private var web: WebView? = null
    private var bridge: Bridge? = null
    // null: daha hiç söylenmedi. Gizliyken kurulan sayfa da durdurulsun (yeni WebView çalışır başlar)
    private var visible: Boolean? = null
    private var sound = false
    private var stamp = 0L
    private val sink: (ByteArray) -> Unit = { bytes -> bridge?.postBinary(bytes) }
    private val reload = Runnable { reloadIfChanged() }

    fun open(parent: ViewGroup) {
        EngineHost.stores(app)
        NowPlaying.init(app)
        NowPlaying.start(app)
        ThermalWatch.start(app)
        stamp = changedAt()
        val w = WebShell.create(context, BuildConfig.DEBUG, OutputHub.PAGE, output = true) { close(); dead() }
        val b = Bridge(app, Requests(), output = true)
        b.install(w)
        web = w
        bridge = b
        parent.addView(w, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        w.loadUrl(WebShell.pageUrl(OutputHub.PAGE) + "&svOut=1&svSolo=$kind")
        all.add(this)
        Log.i(TAG, "açıldı: $kind")
    }

    /** Görünmeyen sahne çizmez, ses dinlemez. */
    fun setVisible(on: Boolean) {
        if (visible == on) return
        visible = on
        main.removeCallbacks(reload)
        if (on) {
            web?.onResume()
            AudioHub.solo.add(sink)
            NowPlaying.status(app)
            reloadIfChanged()
            // Uygulamadan yeni çıkıldıysa son değişikliğin kaydı biraz sonra biter
            main.postDelayed(reload, 2500)
        } else {
            AudioHub.solo.remove(sink)
            web?.onPause()
        }
        syncSound()
    }

    private fun syncSound() { if (visible == true && sound && web != null) MixWave.add(app, this) else MixWave.remove(this) }

    private fun changedAt(): Long = File(app.filesDir, "profile").let { d -> listOf("settings.json", "scenes.json", "library.json").sumOf { File(d, it).lastModified() } }
    private fun reloadIfChanged() {
        val now = changedAt()
        if (now == stamp) return
        stamp = now
        bridge?.event("soloReload", null)
    }

    fun close() {
        all.remove(this)
        setVisible(false)
        MixWave.remove(this)
        main.removeCallbacks(reload)
        bridge?.detach()
        bridge = null
        web?.let { (it.parent as? ViewGroup)?.removeView(it); it.destroy() }
        web = null
    }

    /* Çıkış sayfasının okuyabildikleri, artı ayar dosyasını OKUMA ve çalan parça. */
    private inner class Requests : Bridge.RequestHandler {
        private val pass = AppRequests(app)
        override fun handle(op: String, args: JSONObject, reply: Bridge.Reply) = when {
            op in OutputRequests.READ || op in OWN -> pass.handle(op, args, reply)
            op == "soloReady" -> {
                sound = args.optBoolean("sound")
                syncSound()
                dim(args.optBoolean("dim"))
                reply.ok()
            }
            op == "outputMeter" -> reply.ok()
            else -> reply.fail("not-allowed", op)
        }
    }

    companion object {
        private const val TAG = "SVSolo"
        private val OWN = setOf("storeRead", "nowPlayingStatus", "playerPosition")
        private val all = CopyOnWriteArraySet<SoloStage>()

        /** Açık bütün tek başına sahnelere (çalan parça, ısı). */
        fun event(name: String, v: Any?) { for (s in all) s.bridge?.event(name, v) }
    }
}
