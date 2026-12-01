/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.link

import android.content.Context
import com.cayadev.visualizer.store.FontStore
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/* BİLGİSAYARDAN TELEFONA YAZI TİPİ (docs/PHONE-LINK.md "Fonts", #1176). Sayfa, PC'nin `font.list`
   yanıtındaki bir yüzü verir; dosya `font.fetch { id, at }` ile parça parça (sırayla, parça
   onaylanınca sonraki) iner ve telefonun yazı tipi kitaplığına aynı kimlikle yazılır
   (store/FontStore.kt). Dosya adı PC'den alınmaz: kimlik ve bilinen uzantı. Aynı boyutta kayıt
   zaten varsa yeniden indirilmez. En çok 32 MB. */
object LinkFonts {
    private val running = HashSet<String>()

    /** [face]: { id, name, family, style, weight, weightMin, weightMax, italic, variable, size, ext }. Bitince { id }. */
    fun start(ctx: Context, face: JSONObject, done: (JSONObject?, String?) -> Unit) {
        val id = face.optString("id")
        if (!FontStore.SAFE_ID.matches(id)) { done(null, "bad-id"); return }
        if (face.optString("family").isEmpty()) { done(null, "bad-face"); return }
        synchronized(running) { if (!running.add(id)) { done(null, "busy"); return } }
        val finish: (JSONObject?, String?) -> Unit = { r, e ->
            synchronized(running) { running.remove(id) }
            done(r, e)
        }
        val have = FontStore.file(ctx.filesDir, id)
        if (have != null && have.first.length() == face.optLong("size", -1)) { finish(JSONObject().put("id", id), null); return }
        val dir = FontStore.dir(ctx.filesDir)
        dir.mkdirs()
        val part = File(dir, "$id.part")
        val out = try { FileOutputStream(part) } catch (_: Exception) { finish(null, "write"); return }
        var size = -1L
        var ext = FontStore.extOf("x" + face.optString("ext"))
        val fail = { e: String -> try { out.close() } catch (_: Exception) {}; part.delete(); finish(null, e) }
        fun take(res: JSONObject): Boolean {
            val bytes = try { android.util.Base64.decode(res.optString("data"), android.util.Base64.DEFAULT) } catch (_: Exception) { return false }
            return try { out.write(bytes); true } catch (_: Exception) { false }
        }
        fun step(at: Long, tries: Int) {
            PcLink.request("font.fetch", JSONObject().put("id", id).put("at", at)) { rr ->
                if (!rr.optBoolean("ok")) {
                    // Hız sınırı: aynı parça biraz sonra
                    if (rr.optString("error") == "rate" && tries < 20) { Thread { Thread.sleep(250); step(at, tries + 1) }.start(); return@request }
                    fail(rr.optString("error", "failed")); return@request
                }
                val x = rr.optJSONObject("result") ?: JSONObject()
                if (size < 0) {
                    size = x.optLong("size")
                    if (size <= 0 || size > FontStore.MAX_BYTES) { fail("too-big"); return@request }
                    if (ext.isEmpty()) ext = FontStore.extOf("x" + x.optString("ext"))
                }
                if (x.optLong("size") != size || x.optLong("at") != at || !take(x)) { fail("changed"); return@request }
                if (x.optBoolean("done")) {
                    try { out.close() } catch (_: Exception) {}
                    if (part.length() != size) { part.delete(); finish(null, "short-file"); return@request }
                    try { FontStore.put(ctx.filesDir, id, face.optString("name"), ext, part, face) } catch (_: Exception) { part.delete(); finish(null, "write"); return@request }
                    finish(JSONObject().put("id", id), null)
                } else step(part.length(), 0)
            }
        }
        step(0, 0)
    }
}
