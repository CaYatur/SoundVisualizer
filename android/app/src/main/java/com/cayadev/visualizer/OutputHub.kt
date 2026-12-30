/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer

import android.annotation.SuppressLint
import android.app.Presentation
import android.content.Context
import android.graphics.Bitmap
import android.hardware.display.DisplayManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.view.Display
import android.view.PixelCopy
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import android.widget.FrameLayout
import com.cayadev.visualizer.audio.AudioHub
import com.cayadev.visualizer.bridge.Bridge
import com.cayadev.visualizer.record.LiveRecord
import com.cayadev.visualizer.web.WebShell
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.concurrent.thread
import kotlin.math.max
import kotlin.math.roundToInt

/* TV YA DA PROJEKTÖR ÇIKIŞI (docs/android/HOST.md "Second screen").

   Kabloyla ya da kablosuz bağlanan ekranda yalnız sahne, telefonda denetimler. Telefonun
   sayfası aynı zamanda düzenleyici olduğu için oraya taşınamaz; ikinci ekranda ikinci bir
   sayfa açılır: kabuk yok, ayar dosyasına yazmaz, gösterdiği her şeyi telefonun sayfasından
   alır (`relay`). O sürerken telefonun sayfası sahneyi çizmez (ekran kartında tek sahne) ve
   buradan gelen küçük resmi gösterir.

   Uygulama düzeyinde: Activity yeniden kurulsa da görüntü kesilmez. */
@SuppressLint("StaticFieldLeak") // uygulama bağlamıyla kuruluyor
object OutputHub {
    private const val TAG = "SVOutput"
    const val PAGE = "src/visualizer/index.html"
    private const val SHOT_MS = 400L
    private const val REC_SHOT_MS = 120L
    private const val SHOT_WIDTH = 480

    private val main = Handler(Looper.getMainLooper())
    private var show: ScenePresentation? = null
    private var web: WebView? = null
    private var bridge: Bridge? = null
    private var started = false
    private var shotBusy = false
    private var relaunches = 0
    private var dark = false
    private var recFps = 0

    /** Telefonun ekranı açık ve uygulama önde mi (küçük önizleme yalnız o zaman alınır). */
    var phoneVisible = false

    val isOpen: Boolean get() = show != null

    fun start(context: Context) {
        if (started) return
        started = true
        val app = context.applicationContext
        app.getSystemService(DisplayManager::class.java).registerDisplayListener(object : DisplayManager.DisplayListener {
            override fun onDisplayAdded(displayId: Int) = send(app)
            override fun onDisplayChanged(displayId: Int) { if (show?.display?.displayId == displayId) syncPower() }
            override fun onDisplayRemoved(displayId: Int) {
                if (show?.display?.displayId == displayId) close(app) else send(app)
            }
        }, main)
    }

    private fun displays(app: Context): List<Display> =
        app.getSystemService(DisplayManager::class.java).getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION)
            // Kendi sanal ekranlarımız (duvar kâğıdı, canlı kayıt) TV değil
            .filter { it.flags and Display.FLAG_PRIVATE == 0 || it.name != "SoundVisualizer" }
            .filter { it.displayId != Display.DEFAULT_DISPLAY && !(recFps > 0 && it.displayId == show?.display?.displayId) }

    fun state(app: Context): JSONObject {
        val list = JSONArray()
        for (d in displays(app)) list.put(JSONObject().put("id", d.displayId).put("name", d.name).put("width", d.mode.physicalWidth).put("height", d.mode.physicalHeight))
        return JSONObject().put("open", isOpen).put("display", show?.display?.displayId ?: JSONObject.NULL).put("displays", list)
            .put("rec", LiveRecord.state() ?: JSONObject.NULL)
    }

    /** Telefonun sayfasına durum: ekran takıldı/çıktı, çıkış açıldı/kapandı, sayfa yeniden yüklendi. */
    fun send(app: Context) { EngineHost.bridge?.event("output", state(app)) }

    fun open(context: Context, displayId: Int?): Boolean {
        val app = context.applicationContext
        val d = displays(app).let { l -> if (displayId == null) l.firstOrNull() else l.firstOrNull { it.displayId == displayId } } ?: return false
        if (LiveRecord.active) return false
        if (show?.display?.displayId == d.displayId) { send(app); return true }
        return openOn(app, d, 0)
    }

    /** [rec]: canlı kaydın kare hızı (LiveRecord.kt), 0: gerçek ekran. */
    fun openOn(app: Context, d: Display, rec: Int): Boolean {
        closeNow()
        recFps = rec
        val s = ScenePresentation(app, d)
        try {
            s.show()
        } catch (e: RuntimeException) {
            // InvalidDisplayException, BadTokenException: ekran bu arada çıkarıldı ya da kapalı
            Log.w(TAG, "ekrana pencere açılamadı", e)
            return false
        }
        show = s
        s.setOnDismissListener { if (show === s) { if (LiveRecord.active) LiveRecord.stop(app, "display") else close(app) } }
        val w = WebShell.create(s.context, BuildConfig.DEBUG, PAGE, output = true) { relaunch(app, d.displayId) }
        val b = Bridge(app, OutputRequests(app, AppRequests(app)), output = true)
        b.install(w)
        s.frame.addView(w, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        w.loadUrl(WebShell.pageUrl(PAGE) + "&svOut=1" + if (rec > 0) "&svRec=$rec" else "")
        web = w
        bridge = b
        AudioHub.outSink = { bytes -> b.postBinary(bytes) }
        dark = false
        syncPower()
        send(app)
        main.removeCallbacks(shot)
        main.postDelayed(shot, SHOT_MS)
        Log.i(TAG, "çıkış açıldı: ${d.name}")
        return true
    }

    fun close(app: Context) {
        if (!isOpen) return
        closeNow()
        relaunches = 0
        send(app.applicationContext)
        // Uygulama arkadaysa telefonun sayfası yalnız çıkış için çalışıyordu
        EngineHost.activity?.syncPaused()
    }

    /* Ekran karardıysa (telefon kilitlendi, TV kapandı) çizilmez; duran sayfanın kuyruğuna
       ses yazılmaz (AudioHub.pagePaused ile aynı gerekçe). */
    private fun syncPower() {
        val off = show?.display?.state == Display.STATE_OFF
        if (off == dark) return
        dark = off
        if (off) { AudioHub.outSink = null; web?.onPause() } else {
            val b = bridge
            AudioHub.outSink = { bytes -> b?.postBinary(bytes) ?: false }
            web?.onResume()
        }
    }

    private fun closeNow() {
        main.removeCallbacks(shot)
        AudioHub.outSink = null
        bridge?.detach()
        bridge = null
        web?.let { (it.parent as? ViewGroup)?.removeView(it); it.destroy() }
        web = null
        val s = show
        show = null
        recFps = 0
        s?.setOnDismissListener(null)
        try { s?.dismiss() } catch (e: RuntimeException) { Log.w(TAG, "ekran kapanırken", e) }
        shotBusy = false
    }

    /* Çizim süreci iki sayfanın ortak süreci: ölünce telefonun sayfası da yeniden kurulur.
       Önce o; çıkış biraz sonra. Hep çöken bir sahne sonsuz döngüye girmesin diye en çok üç kez. */
    private fun relaunch(app: Context, displayId: Int) {
        // Kayıt sürüyorsa buraya kadarı saklanır
        if (LiveRecord.active) { LiveRecord.stop(app, "engine"); return }
        closeNow()
        send(app)
        if (++relaunches > 3) return
        main.postDelayed({ if (!isOpen) open(app, displayId) }, 3000)
    }

    /** Telefonun sayfasından çıkışın sayfasına (ayar, saat, çalan parça…). */
    fun relay(v: JSONObject) { bridge?.event("relay", v) }

    /** Çıkışın sayfası hazır: telefonun sayfası bildiği her şeyi baştan yollar. */
    fun ready() { EngineHost.bridge?.event("outputReady", null) }

    fun event(name: String, v: Any?) { bridge?.event(name, v) }

    /* Telefondaki önizleme: çıkış penceresinin küçük resmi. Telefonun sayfası arkadayken
       ya da önceki resim sürerken alınmaz. */
    private val shot = object : Runnable {
        override fun run() {
            val s = show ?: return
            // Kayıtta sahne yalnız bu resimden izleniyor: daha sık
            main.postDelayed(this, if (recFps > 0) REC_SHOT_MS else SHOT_MS)
            val win = s.window ?: return
            val fw = s.frame.width
            val fh = s.frame.height
            if (shotBusy || dark || !phoneVisible || fw < 2 || fh < 2) return
            val bw = minOf(SHOT_WIDTH, fw)
            val bmp = Bitmap.createBitmap(bw, max(1, (bw * fh / fw.toFloat()).roundToInt()), Bitmap.Config.ARGB_8888)
            shotBusy = true
            try {
                PixelCopy.request(win, bmp, { r ->
                    if (r != PixelCopy.SUCCESS) { shotBusy = false; bmp.recycle(); return@request }
                    thread {
                        val out = ByteArrayOutputStream()
                        bmp.compress(Bitmap.CompressFormat.JPEG, 65, out)
                        val v = JSONObject().put("jpeg", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)).put("width", bmp.width).put("height", bmp.height)
                        bmp.recycle()
                        main.post { shotBusy = false; if (show === s) EngineHost.bridge?.event("outputShot", v) }
                    }
                }, main)
            } catch (e: IllegalArgumentException) {
                // Pencerenin yüzeyi henüz yok
                shotBusy = false
                bmp.recycle()
            }
        }
    }

}

/* Yalnız sahneyi taşıyan pencere: TV, canlı kayıt ve duvar kâğıdının sanal ekranı. */
class ScenePresentation(context: Context, display: Display) : Presentation(context, display, android.R.style.Theme_Black_NoTitleBar_Fullscreen) {
    val frame = FrameLayout(getContext()).apply { setBackgroundColor(android.graphics.Color.BLACK) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE)
        setCancelable(false)
        setContentView(frame)
    }
}
/* Çıkış sayfasının isteyebildikleri: yalnız sahneyi çizmek için OKUDUKLARI. Ayar yazamaz,
   ses kaynağı, bağlantı ya da pencere açamaz. */
class OutputRequests(private val context: Context, private val app: Bridge.RequestHandler) : Bridge.RequestHandler {
    override fun handle(op: String, args: JSONObject, reply: Bridge.Reply) = when {
        op == "outputHello" -> { OutputHub.ready(); reply.ok() }
        op == "outputDrawn" -> { LiveRecord.drawn(context); reply.ok() }
        op == "outputMeter" -> { EngineHost.bridge?.event("outputMeter", args); reply.ok() }
        op in READ -> app.handle(op, args, reply)
        op == "linkRequest" && args.optString("op") == "logo.get" -> app.handle(op, args, reply)
        else -> reply.fail("not-allowed", op)
    }

    companion object {
        val READ = setOf(
            "presetsList", "presetsSource", "presetsHead", "presetsSince", "texturesList", "textureRead",
            "logoLibRead", "lyricsLibSnapshot", "lyricsLibRead",
        )
    }
}
