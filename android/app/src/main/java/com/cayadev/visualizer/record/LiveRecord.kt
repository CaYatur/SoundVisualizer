/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.record

import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import android.util.Log
import com.cayadev.visualizer.EngineHost
import com.cayadev.visualizer.OutputHub
import com.cayadev.visualizer.audio.AudioHub
import com.cayadev.visualizer.export.ExportFlow
import com.cayadev.visualizer.export.ExportNames
import org.json.JSONObject
import java.io.File
import kotlin.math.roundToInt

/* CANLI KAYIT (docs/android/HOST.md "Live recording"). Sahne ikinci ekranın sayfasıyla
   (OutputHub) sanal bir ekrana çizilir; o ekranın yüzeyi kodlayıcının girişidir. Kayıtta
   arayüz görünmez, kayıt sürerken sahne değiştirilebilir. Bitince galeriye. */
object LiveRecord {
    private const val TAG = "SVRecord"
    private val main = Handler(Looper.getMainLooper())
    private var session: LiveSession? = null
    private var screen: VirtualDisplay? = null
    private var file: File? = null
    private var fps = 30
    private var stopping = false

    val active: Boolean get() = session != null

    fun state(): JSONObject? = session?.let { s ->
        val ms = if (s.startedAt == 0L) 0 else (System.nanoTime() - s.startedAt) / 1_000_000
        JSONObject().put("ready", s.startedAt != 0L).put("ms", ms).put("fps", fps)
    }

    /** null: başladı; yoksa hata kodu. */
    fun start(app: Context, args: JSONObject): String? {
        if (active || OutputHub.isOpen) return "busy"
        val w = args.optInt("width", 1280).coerceIn(320, 1920) and 1.inv()
        val h = args.optInt("height", 720).coerceIn(320, 1920) and 1.inv()
        fps = if (args.optInt("fps", 30) == 60) 60 else 30
        val dir = app.getExternalFilesDir(Environment.DIRECTORY_MOVIES) ?: app.filesDir
        if (StatFs(dir.path).availableBytes < LiveSession.MIN_FREE) return "space"
        /* Yazılırken ayrı klasörde. Uygulama kayıtta öldürülürse MP4'ün dizini yazılmamış olur ve
           dosya açılmaz: kalanlar sonraki kayıtta temizlenir. */
        val tmp = File(dir, "live").apply { mkdirs() }
        tmp.listFiles()?.forEach { it.delete() }
        val out = File(tmp, ExportNames.output(args.optString("name"), System.currentTimeMillis()))
        val s = try {
            LiveSession(out, w, h, fps, args.optInt("bitrate", (w * h * fps * 0.15).toInt())) { why -> main.post { stop(app, why) } }
        } catch (e: Exception) {
            Log.e(TAG, "kodlayıcı açılamadı", e)
            return "encoder"
        }
        // Yoğunluk telefonunki gibi: yazılar kayıtta da aynı oranda
        val dpi = (minOf(w, h) * 160f / 411f).roundToInt()
        val d = app.getSystemService(DisplayManager::class.java).createVirtualDisplay(
            "SoundVisualizer", w, h, dpi, s.surface,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION,
        )
        session = s
        screen = d
        file = out
        stopping = false
        if (d == null || !OutputHub.openOn(app, d.display, fps)) { stop(app, "display"); return "display" }
        AudioHub.recTap = { rate, ch, samples, n, age -> s.pcm(rate, ch, samples, n, age) }
        // Sayfa hiç çizemezse kayıt sonsuza dek "hazırlanıyor" kalmasın
        main.postDelayed({ if (session === s && s.startedAt == 0L) stop(app, "display") }, 20_000)
        return null
    }

    /** Çıkış sayfası sahneyi çizdi. */
    fun drawn(app: Context) {
        val s = session ?: return
        s.begin()
        main.postDelayed({ if (session === s) OutputHub.send(app) }, 60)
    }

    /** Biter; sonuç `recordDone` olayıyla: { uri, name, ms } ya da { error }. [why]: kendiliğinden durduysa. */
    fun stop(app: Context, why: String? = null) {
        val s = session ?: return
        if (stopping) return
        stopping = true
        AudioHub.recTap = null
        val f = file
        s.finish { ms ->
            val r = JSONObject().put("ms", ms).put("why", why ?: JSONObject.NULL)
            if (ms < 0 || f == null) r.put("error", why ?: "empty") else {
                try {
                    val saved = ExportFlow.save(app, f.path)
                    r.put("uri", saved.getString("uri")).put("name", saved.getString("name"))
                } catch (e: Exception) {
                    // Dosya uygulamanın klasöründe kalır, silinmez (temizlenen klasörden çıkar)
                    f.renameTo(File(f.parentFile!!.parentFile, f.name))
                    Log.e(TAG, "galeriye yazılamadı", e)
                    r.put("error", "save")
                }
            }
            main.post {
                session = null
                file = null
                OutputHub.close(app)
                screen?.release()
                screen = null
                EngineHost.bridge?.event("recordDone", r)
            }
        }
    }
}
