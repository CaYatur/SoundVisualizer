/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.store

import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/* TELEFONUN YAZI TİPİ KİTAPLIĞI (#1176). Masaüstündeki font-library ile aynı biçim:
   `font-library/manifest.json` { items: [{ id, name, file, size, family, style, weight,
   weightMin, weightMax, italic, variable }] } ve dosyalar yanında. İki kaynak:
     - PC bağlantısı (link/LinkFonts.kt): yüz bilgisi PC'den gelir, dosya parça parça iner.
     - Masaüstü yedeği (LibraryRestore): kayıtta yüz bilgisi yok; sayfa dosyayı okuyup
       (src/shared/font-meta.js) `fontMetaSet` ile tamamlar.
   Motor listeyi ve dosyayı /font-list ve /font-file adresinden okur (web/FontServe.kt);
   yüz bilgisi eksik kayıt listede görünmez (aile adı olmadan FontFace kurulamaz).
   Kimlik ve dosya adı denetlenir; hiçbir yol dışarıdan alınmaz. */
object FontStore {
    val SAFE_ID = Regex("^[A-Za-z0-9_-]{1,80}$")
    val EXT = listOf(".ttf", ".otf", ".woff", ".woff2")
    val MIME = mapOf(".ttf" to "font/ttf", ".otf" to "font/otf", ".woff" to "font/woff", ".woff2" to "font/woff2")
    const val MAX_BYTES = 32L * 1024 * 1024
    private val lock = Any()

    fun dir(filesDir: File): File = File(filesDir, "font-library")

    fun extOf(name: String): String {
        val e = "." + name.substringAfterLast('.', "").lowercase()
        return if (e in EXT) e else ""
    }

    private fun read(filesDir: File): List<JSONObject> = synchronized(lock) {
        try {
            val a = JSONObject(File(dir(filesDir), "manifest.json").readText()).optJSONArray("items") ?: JSONArray()
            (0 until a.length()).mapNotNull { a.optJSONObject(it) }
        } catch (_: Exception) { emptyList() }
    }

    /** Bütün kayıtlar (yüz bilgisi eksik olanlar dahil; sayfa tamamlamak için). */
    fun all(filesDir: File): JSONArray = JSONArray(read(filesDir).filter { valid(filesDir, it) != null })

    /** Motorun listesi: yalnız dosyası duran ve aile adı bilinen yüzler (font-runtime.js biçimi). */
    fun list(filesDir: File): JSONArray {
        val out = JSONArray()
        for (it in read(filesDir)) {
            if (valid(filesDir, it) == null || it.optString("family").isEmpty()) continue
            out.put(JSONObject()
                .put("id", it.optString("id"))
                .put("name", it.optString("name"))
                .put("family", it.optString("family"))
                .put("style", it.optString("style"))
                .put("weight", it.optInt("weight", 400))
                .put("weightMin", it.optInt("weightMin", it.optInt("weight", 400)))
                .put("weightMax", it.optInt("weightMax", it.optInt("weight", 400)))
                .put("italic", it.optBoolean("italic"))
                .put("variable", it.optBoolean("variable"))
                .put("size", it.optLong("size"))
                // Değişken eksenler: kalınlık ve genişlik (wdth) aralığı motora ve seçiciye
                .put("axes", it.optJSONArray("axes") ?: JSONArray())
                .put("source", "library"))
        }
        return out
    }

    /** Kaydın dosyası (kimlik, düz ad, bilinen uzantı ve klasörün içinde) ya da null. */
    private fun valid(filesDir: File, it: JSONObject): File? {
        val id = it.optString("id")
        val file = it.optString("file")
        if (!SAFE_ID.matches(id) || !LibraryRestore.plainName(file) || extOf(file).isEmpty()) return null
        val d = dir(filesDir).canonicalFile
        val f = File(d, file).canonicalFile
        if (f.parentFile != d || !f.isFile) return null
        return f
    }

    /** Kimliğin dosyası ve türü ya da null. */
    fun file(filesDir: File, id: String): Pair<File, String>? {
        if (!SAFE_ID.matches(id)) return null
        val it = read(filesDir).firstOrNull { x -> x.optString("id") == id } ?: return null
        val f = valid(filesDir, it) ?: return null
        return f to (MIME[extOf(f.name)] ?: "application/octet-stream")
    }

    /** Yüz bilgisi temiz bir kayda (PC'den ya da sayfadan gelen; yol alanı alınmaz). */
    fun cleanMeta(src: JSONObject): JSONObject {
        fun num(k: String, d: Int): Int { val v = src.optDouble(k, d.toDouble()); return if (v.isFinite()) v.toInt().coerceIn(1, 1000) else d }
        val w = num("weight", 400)
        return JSONObject()
            .put("family", src.optString("family").take(120))
            .put("style", src.optString("style").take(60))
            .put("weight", w)
            .put("weightMin", num("weightMin", w))
            .put("weightMax", num("weightMax", w))
            .put("italic", src.optBoolean("italic"))
            .put("variable", src.optBoolean("variable"))
            .put("axes", cleanAxes(src.optJSONArray("axes")))
    }

    private val AXIS_TAG = Regex("^[A-Za-z0-9 ]{4}$")
    /** Eksen listesi: dört karakterli etiket ve sayısal aralık, en çok 16 (genişlik seçimi için). */
    fun cleanAxes(a: JSONArray?): JSONArray {
        val out = JSONArray()
        if (a == null) return out
        for (i in 0 until minOf(a.length(), 16)) {
            val x = a.optJSONObject(i) ?: continue
            val tag = x.optString("tag")
            val mn = x.optDouble("min", Double.NaN)
            val mx = x.optDouble("max", Double.NaN)
            if (!AXIS_TAG.matches(tag) || !mn.isFinite() || !mx.isFinite()) continue
            val df = x.optDouble("def", mn)
            out.put(JSONObject().put("tag", tag).put("min", mn).put("max", mx).put("def", if (df.isFinite()) df else mn))
        }
        return out
    }

    /** İnen dosyayı kitaplığa koyar: `<kimlik><uzantı>`, kayıt yüz bilgisiyle. */
    fun put(filesDir: File, id: String, name: String, ext: String, tmp: File, meta: JSONObject) {
        require(SAFE_ID.matches(id)) { "bad-id" }
        val e = if (ext in EXT) ext else ".ttf"
        val d = dir(filesDir)
        d.mkdirs()
        val dst = File(d, id + e)
        synchronized(lock) {
            if (dst.exists()) dst.delete()
            if (!tmp.renameTo(dst)) { tmp.copyTo(dst, overwrite = true); tmp.delete() }
            val item = cleanMeta(meta).put("id", id).put("name", name.take(120).ifEmpty { dst.name }).put("file", dst.name).put("size", dst.length()).put("mime", MIME[e])
            LibraryRestore.upsertManifest(d, listOf(item))
        }
    }

    /** Yedekten gelen kaydın yüz bilgisini tamamlar (sayfa dosyayı okudu). */
    fun setMeta(filesDir: File, id: String, meta: JSONObject): Boolean {
        if (!SAFE_ID.matches(id)) return false
        synchronized(lock) {
            val it = read(filesDir).firstOrNull { x -> x.optString("id") == id } ?: return false
            if (valid(filesDir, it) == null) return false
            val clean = cleanMeta(meta)
            if (clean.optString("family").isEmpty()) return false
            val next = JSONObject(it.toString())
            for (k in clean.keys()) next.put(k, clean.get(k))
            LibraryRestore.upsertManifest(dir(filesDir), listOf(next))
        }
        return true
    }
}
