/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer

import android.annotation.SuppressLint
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import com.cayadev.visualizer.bridge.Bridge
import com.cayadev.visualizer.bridge.Messages
import com.cayadev.visualizer.export.ExportHub
import com.cayadev.visualizer.idle.SoloStage
import com.cayadev.visualizer.player.PlayerHub
import com.cayadev.visualizer.store.ProfileStore
import com.cayadev.visualizer.web.WebShell
import org.json.JSONObject
import java.lang.ref.WeakReference

/* TEK MOTORUN SAHİBİ (docs/android/PLAN.md D2, 0E7).

   WebView (yani motorun kendisi) Activity'ye değil uygulamaya ait: uygulama
   bağlamıyla kurulur ve bir ekrandan ötekine TAŞINIR — tam ekran Activity,
   yüzen pencere. Böylece sistem Activity'yi kapatsa bile (bazı üreticiler
   arka plandaki uygulamada bunu sık yapıyor) yüzen pencere çizmeye devam eder;
   uygulamaya dönülünce aynı motor kaldığı yerden sürer, sahne yeniden kurulmaz. */
@SuppressLint("StaticFieldLeak") // bilerek uygulama ömürlü; WebView uygulama bağlamıyla kuruluyor, Activity tutulmuyor
object EngineHost {
    private const val TAG = "SVEngine"

    var web: WebView? = null
        private set
    var bridge: Bridge? = null
        private set
    private var page: String = ""

    /** İzin ve sistem onayı isteyen işler için şu anki Activity (yoksa null). */
    private var activityRef: WeakReference<MainActivity>? = null
    val activity: MainActivity? get() = activityRef?.get()

    lateinit var exportHub: ExportHub
        private set

    /** Ayar dosyaları (profil klasörü); motor yeniden kurulsa da aynı depo. */
    lateinit var profile: ProfileStore
        private set

    /** Ekranı açık tut (sayfanın power.keepAwake'i; dışa aktarımda her zaman). Motorun
        bağlı olduğu kapsayıcıda (View.keepScreenOn): motor hangi penceredeyse (tam ekran,
        yüzen pencere) orada geçerli, Activity'nin yeniden kurulmasından etkilenmez.
        WebView'in kendisine konmuyor: Chromium onu kendisi yönetip eziyor (ölçüldü: WebView'e
        konunca mHoldScreenWindow boş kaldı). Chromium'un o bayrağı açması da süzülüyor
        (WebShell.create): ayar kapalıyken ekranı tutan başka bir görünüm kalmıyor. */
    var keepAwake = true
        set(v) { field = v; (web?.parent as? View)?.keepScreenOn = v; FloatingWindow.keepAwake(v) }

    fun register(a: MainActivity) { activityRef = WeakReference(a) }

    fun unregister(a: MainActivity) { if (activityRef?.get() === a) activityRef = null }

    private var watched = false

    /** Dosya depoları. Ekran koruyucu ve duvar kâğıdı motoru kurmadan yalnız bunları kullanır (idle/SoloStage.kt). */
    fun stores(app: Context) {
        if (!::exportHub.isInitialized) exportHub = ExportHub(app) { name, v -> bridge?.event(name, v) }
        if (!::profile.isInitialized) profile = ProfileStore(app)
    }

    /** Motoru kurar (yoksa) ve döndürür. İstekler [handler]'a gider. */
    fun ensure(context: Context, page: String, debug: Boolean, handler: Bridge.RequestHandler): WebView {
        web?.let { if (this.page == page) return it }
        destroy()
        val app = context.applicationContext
        stores(app)
        if (!watched) { watched = true; watchApp(app) }
        val w = WebShell.create(app, debug, page) { dead -> rebuild(app, dead, debug, handler) }
        val b = Bridge(app, handler) { head, bytes ->
            if (head.type == Messages.TYPE_VIDEO_FRAME) exportHub.frame(bytes)
        }
        b.install(w)
        w.loadUrl(WebShell.pageUrl(page))
        web = w
        bridge = b
        this.page = page
        Log.i(TAG, "motor kuruldu: $page")
        return w
    }

    /* Uygulama düzeyinde bir kez: pil durumu ve bellek baskısı. Activity değil
       uygulama dinliyor, çünkü motor yüzen pencerede Activity'siz de yaşıyor. */
    private fun watchApp(app: Context) {
        PowerWatch.listener = { b ->
            bridge?.event("powerSource", JSONObject().put("onBattery", b))
            OutputHub.event("powerSource", JSONObject().put("onBattery", b))
        }
        PlayerHub.events = { v -> bridge?.event("playerState", v); SoloStage.event("playerState", v) }
        // Başka uygulamalarda çalan parça (bildirim erişimi verildiyse)
        com.cayadev.visualizer.media.NowPlaying.init(app)
        com.cayadev.visualizer.media.NowPlaying.events = { v -> bridge?.event("mediaSession", v) }
        // PC bağlantısı (docs/PHONE-LINK.md): kayıtlı bilgisayara kendiliğinden bağlanır
        com.cayadev.visualizer.link.PcLink.init(app) { name, v -> bridge?.event(name, v) }
        com.cayadev.visualizer.link.LinkUpload.events = { name, v -> bridge?.event(name, v) }
        com.cayadev.visualizer.link.LinkDownload.events = { name, v -> bridge?.event(name, v) }
        // Telefonun sesi bilgisayara da (yalnız "PC'ye gönder" açıkken, PcLink.sendAudio)
        com.cayadev.visualizer.audio.AudioHub.tap = { rate, ch, s, n -> com.cayadev.visualizer.link.PcLink.pushAudio(rate, ch, s, n) }
        com.cayadev.visualizer.media.NowPlaying.start(app)
        // Söz kitaplığı değişince motor yeni listeyi alır (masaüstündeki lyrics-lib yayını)
        com.cayadev.visualizer.store.LyricsHub.init(app)
        com.cayadev.visualizer.store.LyricsHub.events = { items -> bridge?.event("lyricsLib", org.json.JSONObject().put("items", items)) }
        PowerWatch.start(app)
        ThermalWatch.listener = { s ->
            bridge?.event("thermal", JSONObject().put("status", s))
            OutputHub.event("thermal", JSONObject().put("status", s))
        }
        OutputHub.start(app)
        ThermalWatch.start(app)
        app.registerComponentCallbacks(object : ComponentCallbacks2 {
            /* Arka plana geçiş (UI_HIDDEN) ve sistemin bellek istemesi: sayfa bekleyen
               kaydı yazar. Android 14'ten beri yalnız UI_HIDDEN ve BACKGROUND geliyor. */
            override fun onTrimMemory(level: Int) {
                if (level < ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW) return
                bridge?.event("memoryPressure", JSONObject().put("level", level))
            }

            // Cihazın açık/koyu tercihi (Cihaz varsayılanı teması canlı izler)
            override fun onConfigurationChanged(newConfig: Configuration) { sendUiMode(newConfig) }

            @Deprecated("Deprecated in Java")
            override fun onLowMemory() {
                bridge?.event("memoryPressure", JSONObject().put("level", ComponentCallbacks2.TRIM_MEMORY_COMPLETE))
            }
        })
    }

    /** Cihazın gece kipini sayfaya bildirir. WebView'in prefers-color-scheme'i bunu izlemiyor. */
    fun sendUiMode(config: Configuration) {
        val dark = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        bridge?.event("uiMode", JSONObject().put("dark", dark))
    }

    /** Motoru [parent]'a taşır (öncekinden çıkararak). WebGL bağlamı korunur (0E7'de ölçüldü). */
    fun attach(parent: ViewGroup) {
        val w = web ?: return
        val old = w.parent as? ViewGroup
        if (old === parent) return
        // Bırakılan kapsayıcı ekranı tutmaya devam etmesin (yüzen pencereden dönüşte ölçüldü)
        old?.keepScreenOn = false
        old?.removeView(w)
        // En alta: yüzen pencerede üstte dokunuş katmanı var
        parent.addView(w, 0, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        parent.keepScreenOn = keepAwake
        // Kumandanın tuşları sayfaya gitsin
        w.requestFocus()
    }

    /* Aynı motorda başka bir sayfa (dışa aktarım, export/ExportFlow.kt). Mantıksal sayfa
       değişmez: Activity yeniden kurulurken (döndürme) ensure() motoru baştan kurmasın,
       süren iş kesilmesin. */
    fun loadPage(path: String) {
        web?.loadUrl(WebShell.pageUrl(path))
    }

    fun detach() {
        val w = web ?: return
        (w.parent as? ViewGroup)?.let { it.keepScreenOn = false; it.removeView(w) }
    }

    private fun rebuild(context: Context, dead: WebView, debug: Boolean, handler: Bridge.RequestHandler) {
        val parent = dead.parent as? ViewGroup
        bridge?.detach()
        parent?.removeView(dead)
        dead.destroy()
        web = null
        bridge = null
        val p = page
        page = ""
        ensure(context, p, debug, handler)
        parent?.let { attach(it) }
    }

    fun destroy() {
        com.cayadev.visualizer.midi.MidiIn.stop() // yeni sayfa kendisi yeniden açar
        bridge?.detach()
        web?.let {
            (it.parent as? ViewGroup)?.removeView(it)
            it.destroy()
        }
        web = null
        bridge = null
        page = ""
    }
}
