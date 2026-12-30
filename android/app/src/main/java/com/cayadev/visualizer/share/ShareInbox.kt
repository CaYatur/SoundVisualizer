/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.share

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.core.content.IntentCompat
import com.cayadev.visualizer.EngineHost
import com.cayadev.visualizer.MainActivity
import com.cayadev.visualizer.export.ExportHub
import com.cayadev.visualizer.media.MediaPick
import com.cayadev.visualizer.player.PlayerHub
import com.cayadev.visualizer.store.LyricsHub
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.InputStream

/* PAYLAŞ İLE GELEN DOSYALAR VE KISAYOLLAR (docs/android/HOST.md `inboxTake`).

   - Başka uygulamanın verdiği okuma izni geçicidir (kalıcısı alınamaz); bu yüzden dosya
     hemen uygulamanın kendi klasörüne KOPYALANIR. Resim, video ve MilkDrop dosyası
     kitaplığa; şarkı medya/shared klasörüne (yeni şarkı gelince eskisi silinir); söz
     dosyası söz kitaplığına.
   - Sonuç kutuda bekler, sahne sayfası hazır olunca alır (`inboxTake`). Uygulama yeni
     açılıyorsa ya da dışa aktarma sürüyorsa hiçbir iş kesilmez: dışa aktarma sayfası
     kutuyu okumaz, sonuç sahneye dönünce görünür.
   - Niyeti her uygulama gönderebilir: yalnız content:// adresi, sınırlı sayı ve boyut;
     kısayol yalnız bir sekme açar. */
object ShareInbox {
    private const val TAG = "SVShare"
    const val ACTION_OPEN = "com.cayadev.visualizer.OPEN"
    const val EXTRA_TAB = "tab"
    private const val SHARED_DIR = "shared"

    private val main = Handler(Looper.getMainLooper())
    private val box = ArrayList<JSONObject>()

    /** Sayfa kutuyu boşaltır (ana iş parçacığında). */
    fun take(): JSONArray = JSONArray().also { a -> box.forEach { a.put(it) }; box.clear() }

    private fun put(v: JSONObject) {
        box.add(v)
        EngineHost.bridge?.event("inbox", JSONObject())
    }

    /** Uygulamaya gelen niyet. Aynı niyet bir kez verilmeli (MainActivity). */
    fun accept(activity: MainActivity, intent: Intent?) {
        when (intent?.action) {
            ACTION_OPEN -> {
                val tab = intent.getStringExtra(EXTRA_TAB)
                if (tab in ShareRules.TABS) put(JSONObject().put("open", tab))
            }
            Intent.ACTION_SEND, Intent.ACTION_SEND_MULTIPLE -> {
                val uris = streams(intent).filter { it.scheme == "content" && it.authority?.startsWith(activity.packageName) != true }
                if (uris.isEmpty()) { put(JSONObject().put("failed", 1)); return }
                put(JSONObject().put("reading", uris.size))
                copy(activity, uris.take(ShareRules.MAX_FILES), maxOf(0, uris.size - ShareRules.MAX_FILES))
            }
        }
    }

    private fun streams(intent: Intent): List<Uri> = try {
        if (intent.action == Intent.ACTION_SEND) listOfNotNull(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java))
        else IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)?.filterNotNull().orEmpty()
    } catch (e: RuntimeException) {
        // Bozuk ya da yabancı türde ek
        Log.w(TAG, "paylaşım okunamadı", e)
        emptyList()
    }

    private fun copy(activity: MainActivity, uris: List<Uri>, over: Int) {
        val app = activity.applicationContext
        val playing = PlayerHub.service?.currentUri()?.path
        Thread {
            val lib = ArrayList<Uri>()
            val lyrics = ArrayList<Uri>()
            val out = JSONObject()
            var failed = over
            for (u in uris) {
                // Ad ve tür karşı uygulamadan sorulur: yavaş ya da hatalı olabilir
                val name = try { MediaPick.displayName(app, u) } catch (e: Exception) { "" }
                val mime = try { app.contentResolver.getType(u) ?: "" } catch (e: Exception) { "" }
                when (ShareRules.kindOf(name, mime)) {
                    ShareRules.Kind.LYRICS -> lyrics.add(u)
                    ShareRules.Kind.LIBRARY -> lib.add(u)
                    ShareRules.Kind.AUDIO -> {
                        // Çalar tek şarkı çalar: ilk şarkı alınır, ötekiler sayılır
                        val f = if (out.has("audio")) null else audio(app, u, ShareRules.audioFileName(name, mime), playing)
                        if (f != null) out.put("audio", JSONObject().put("media", SHARED_DIR + "/" + f.name).put("name", f.nameWithoutExtension))
                        else failed++
                    }
                }
            }
            main.post { library(activity, lib, lyrics, out, failed) }
        }.start()
    }

    private fun library(activity: MainActivity, lib: List<Uri>, lyrics: List<Uri>, out: JSONObject, failed: Int) {
        val end = { r: JSONObject?, miss: Int ->
            if (r != null) out.put("lib", r)
            put(out.put("failed", failed + miss))
        }
        val files = { miss: Int ->
            if (lib.isEmpty()) end(null, miss)
            else EngineHost.profile.importLibrary(activity.libraryDocs(lib)) { r, _ -> end(r, miss + if (r == null) lib.size else 0) }
        }
        if (lyrics.isEmpty()) { files(0); return }
        LyricsHub.importUris(lyrics) { r, _ ->
            if (r != null) out.put("lyrics", r)
            files(if (r == null) lyrics.size else 0)
        }
    }

    /* Şarkının kopyası. Yarım kalan dosya bırakılmaz; önceki paylaşılan şarkılar silinir,
       yalnız çalarda açık olan kalır (sonraki paylaşımda silinir). */
    private fun audio(app: Context, uri: Uri, name: String, playing: String?): File? {
        val dir = File(ExportHub.mediaDir(app), SHARED_DIR).also { it.mkdirs() }
        val part = File(dir, "." + System.nanoTime() + ".part")
        try {
            val ok = app.contentResolver.openInputStream(uri)?.use { copyCapped(it, part, ShareRules.MAX_AUDIO_BYTES) } ?: false
            if (!ok) return null
            var f = File(dir, name)
            var n = 2
            while (f.path == playing) f = File(dir, name.substringBeforeLast('.') + " " + (n++) + "." + name.substringAfterLast('.'))
            dir.listFiles()?.forEach { if (it != part && it.path != playing) it.delete() }
            return if (part.renameTo(f)) f else null
        } catch (e: Exception) {
            Log.w(TAG, "şarkı kopyalanamadı", e)
            return null
        } finally {
            part.delete()
        }
    }

    private fun copyCapped(input: InputStream, to: File, max: Long): Boolean {
        var total = 0L
        to.outputStream().use { o ->
            val buf = ByteArray(64 * 1024)
            while (true) {
                val n = input.read(buf)
                if (n < 0) break
                total += n
                if (total > max) return false
                o.write(buf, 0, n)
            }
        }
        return total > 0
    }
}
