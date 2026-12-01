/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.export

import android.content.Context
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import android.net.Uri
import com.cayadev.visualizer.web.ContentPathHandler
import org.json.JSONObject
import java.io.File
import java.nio.ByteBuffer
import java.security.MessageDigest

/* VİDEO KLİP SESİ (#1175, src/mobile/shell-timeline-audio.js).

   Çizelgedeki video klibinin sesi açıkken sayfa o sesi çözmek zorunda. Videonun tamamını
   sayfaya okutmak (yüzlerce MB) telefonda belleği doldurur; bunun yerine ses izi yeniden
   kodlanmadan (MediaExtractor → MediaMuxer) medya klasörüne küçük bir dosya olarak çıkarılır
   ve sayfa onu `/files/<ad>` adresinden çözer. Çıkarma bir kez yapılır: ad kaynak adresinin
   ve boyutunun özetidir, dosya varsa hemen döner.

   Yalnız uygulamanın okuyabildiği iki yer kabul edilir: medya klasörü (`/files/…`, kitaplık
   videoları) ve kullanıcının seçtiği, kalıcı okuma izni olan belge (`/content/<kod>`).
   Ses izi yoksa `{ none: true }`; kap desteklenmeyen kodekse "codec" hatası. */
object VideoAudio {
    private const val ORIGIN = com.cayadev.visualizer.web.WebShell.ORIGIN

    private class Source(val key: String, val open: (MediaExtractor) -> Unit)

    private fun sourceOf(context: Context, url: String): Source {
        val path = (if (url.startsWith(ORIGIN)) url.substring(ORIGIN.length) else url).substringBefore('?')
        if (path.startsWith("/files/")) {
            val media = ExportHub.mediaDir(context).canonicalFile
            val f = File(media, Uri.decode(path.removePrefix("/files/"))).canonicalFile
            require(f.path.startsWith(media.path + File.separator) && f.isFile) { "yok" }
            return Source(path + "|" + f.length() + "|" + f.lastModified()) { it.setDataSource(f.absolutePath) }
        }
        if (path.startsWith(ContentPathHandler.PREFIX)) {
            val uri = requireNotNull(ContentPathHandler.decode(path.removePrefix(ContentPathHandler.PREFIX))) { "geçersiz" }
            require(ContentPathHandler.granted(context, uri)) { "izin yok" }
            var size = -1L
            context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst() && !c.isNull(0)) size = c.getLong(0)
            }
            return Source(uri.toString() + "|" + size) { it.setDataSource(context, uri, null) }
        }
        throw IllegalArgumentException("ulaşılamaz")
    }

    private fun hex(s: String): String =
        MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).take(10).joinToString("") { "%02x".format(it) }

    fun extract(context: Context, url: String): JSONObject {
        val app = context.applicationContext
        val src = sourceOf(app, url)
        val base = "tla-vid-" + hex(src.key)
        val dir = ExportHub.mediaDir(app)
        for (ext in arrayOf(".m4a", ".webm")) {
            val done = File(dir, base + ext)
            if (done.isFile && done.length() > 0) return JSONObject().put("url", "/files/" + done.name).put("bytes", done.length())
        }
        if (File(dir, "$base.none").isFile) return JSONObject().put("none", true)
        val ex = MediaExtractor()
        try {
            src.open(ex)
            var track = -1
            var fmt: MediaFormat? = null
            for (i in 0 until ex.trackCount) {
                val f = ex.getTrackFormat(i)
                if ((f.getString(MediaFormat.KEY_MIME) ?: "").startsWith("audio/")) { track = i; fmt = f; break }
            }
            if (track < 0 || fmt == null) {
                File(dir, "$base.none").writeText("")
                return JSONObject().put("none", true)
            }
            val mime = fmt.getString(MediaFormat.KEY_MIME) ?: ""
            val (kind, ext) = when (mime) {
                MediaFormat.MIMETYPE_AUDIO_AAC, MediaFormat.MIMETYPE_AUDIO_AMR_NB, MediaFormat.MIMETYPE_AUDIO_AMR_WB ->
                    MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4 to ".m4a"
                MediaFormat.MIMETYPE_AUDIO_OPUS, MediaFormat.MIMETYPE_AUDIO_VORBIS ->
                    MediaMuxer.OutputFormat.MUXER_OUTPUT_WEBM to ".webm"
                else -> throw IllegalStateException("codec $mime")
            }
            ex.selectTrack(track)
            val tmp = File(dir, "$base.part")
            val out = File(dir, base + ext)
            val mux = MediaMuxer(tmp.absolutePath, kind)
            try {
                val dst = mux.addTrack(fmt)
                mux.start()
                val cap = if (fmt.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) fmt.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE) else 0
                val buf = ByteBuffer.allocateDirect(maxOf(cap, 256 * 1024))
                val info = android.media.MediaCodec.BufferInfo()
                while (true) {
                    buf.clear()
                    val n = ex.readSampleData(buf, 0)
                    if (n < 0) break
                    info.offset = 0
                    info.size = n
                    info.presentationTimeUs = maxOf(0L, ex.sampleTime)
                    info.flags = if (ex.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0) android.media.MediaCodec.BUFFER_FLAG_KEY_FRAME else 0
                    mux.writeSampleData(dst, buf, info)
                    ex.advance()
                }
                mux.stop()
            } finally {
                try { mux.release() } catch (e: Exception) { /* yarım kalmış */ }
            }
            require(tmp.length() > 0 && tmp.renameTo(out)) { "yazılamadı" }
            return JSONObject().put("url", "/files/" + out.name).put("bytes", out.length())
        } finally {
            ex.release()
        }
    }
}
