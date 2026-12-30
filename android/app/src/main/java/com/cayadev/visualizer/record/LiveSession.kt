/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.record

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.StatFs
import android.util.Log
import android.view.Surface
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/* CANLI KAYIT, kodlama ucu. Görüntü kodlayıcının giriş yüzeyine doğrudan çizilir (sanal ekran,
   LiveRecord.kt): kare kopyalanmaz. Ses AAC. Dışa aktarımdan (ExportSession) farkı saat:
   orada kare sırası, burada gerçek zaman.

   Kodlayıcılar ve MP4 tek iş parçacığında; ses blokları kilitli bir kuyrukla gelir. */
class LiveSession(private val out: File, width: Int, height: Int, fps: Int, bitrate: Int, private val onFail: (String) -> Unit) {
    private val tag = "SVRecord"
    private val video: MediaCodec
    private val audio: MediaCodec
    private val muxer = MediaMuxer(out.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    val surface: Surface
    private val thread = HandlerThread("sv-record").also { it.start() }
    private val handler = Handler(thread.looper)
    private var videoTrack = -1
    private var audioTrack = -1
    private var muxing = false
    private val held = ArrayList<Triple<Boolean, ByteBuffer, MediaCodec.BufferInfo>>() // iki iz de belli olana dek
    @Volatile private var t0 = 0L // System.nanoTime
    private var keyed = false
    private var lastVideoUs = 0L
    private var videoDone = false
    private var audioDone = false
    private var bytes = 0L
    private var ticks = 0
    private var failed = false

    private val lock = Any()
    private val queue = ArrayDeque<ShortArray>()
    private var placed = 0L // kuyruğa konan son yer (kare)
    private var fed = 0L // kodlayıcıya verilen
    private val line = RecAudio()

    val startedAt: Long get() = t0

    init {
        val vf = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
            setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
            setInteger(MediaFormat.KEY_FRAME_RATE, fps)
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 2)
            // Duran sahnede yüzeye yeni kare gelmez: son kare yinelenir
            setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 200_000L)
        }
        video = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
        audio = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        try {
            video.configure(vf, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            surface = video.createInputSurface()
            val af = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, RecAudio.RATE, 2).apply {
                setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                setInteger(MediaFormat.KEY_BIT_RATE, 192_000)
                setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384)
            }
            audio.configure(af, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            video.start()
            audio.start()
        } catch (e: Exception) {
            video.release()
            audio.release()
            muxer.release()
            thread.quitSafely()
            out.delete()
            throw e
        }
    }

    /** Sahne ilk karesini çizdi: kayıt bu andan başlar (öncesi yükleme ekranı). */
    fun begin() = handler.post {
        if (t0 != 0L) return@post
        t0 = System.nanoTime()
        video.setParameters(Bundle().apply { putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0) })
    }

    private fun nowFrames(ns: Long = System.nanoTime()) = (ns - t0) * RecAudio.RATE / 1_000_000_000L

    /** Ses bloğu (herhangi bir iş parçacığından). */
    fun pcm(rate: Int, channels: Int, samples: ShortArray, count: Int, ageMs: Double = -1.0) {
        if (t0 == 0L) return
        val now = System.nanoTime()
        var s = RecAudio.toStereo48(samples, count, channels, rate)
        val n = s.size / 2
        if (n == 0) return
        synchronized(lock) {
            val at = nowFrames(now)
            val p = line.place(placed, (if (ageMs < 0) at - n else at - (ageMs * RecAudio.RATE / 1000).toLong()).coerceAtLeast(0), at, n)
            silence(p.pad)
            if (p.skip > 0) s = s.copyOfRange(p.skip * 2, s.size)
            if (s.isNotEmpty()) { queue.addLast(s); placed += s.size / 2 }
        }
    }

    private fun silence(frames: Int) {
        var left = frames
        while (left > 0) {
            val n = minOf(left, 4096)
            queue.addLast(ShortArray(n * 2))
            placed += n
            left -= n
        }
    }

    private val tick = object : Runnable {
        override fun run() {
            if (failed || videoDone && audioDone) return
            try {
                if (t0 != 0L) {
                    // Ses gelmiyorsa çizgi sessizlikle ilerler. Çaların bekletebildiği süre kadar (4 sn) geriden:
                    // takılmada geç gelen sesin yerine sessizlik yazılmış olmasın
                    synchronized(lock) { val g = nowFrames() - RecAudio.RATE * 4 - placed; if (g > 0) silence(g.toInt()) }
                    feedAudio(false)
                }
                drain(video, true)
                drain(audio, false)
                /* Galeriye kopyalanırken aynı boy bir kez daha gerekir: ona da yer kalmalı.
                   4 GB üstü MP4 her oynatıcıda açılmıyor. */
                if (++ticks % 200 == 0 && (StatFs(out.parent).availableBytes < bytes + MIN_FREE || bytes > MAX_BYTES)) onFail("space")
            } catch (e: Exception) {
                fail(e)
                return
            }
            handler.postDelayed(this, 10)
        }
    }

    init { handler.post(tick) }

    private fun fail(e: Exception) {
        Log.e(tag, "kayıt durdu", e)
        failed = true
        onFail("encode")
    }

    private fun feedAudio(end: Boolean) {
        while (true) {
            val block = synchronized(lock) { queue.removeFirstOrNull() } ?: break
            var at = 0
            while (at < block.size) {
                val i = audio.dequeueInputBuffer(if (end) 10_000 else 0)
                if (i < 0) {
                    drain(audio, false)
                    if (!end) { synchronized(lock) { queue.addFirst(block.copyOfRange(at, block.size)) }; return }
                    continue
                }
                val buf = audio.getInputBuffer(i)!!.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
                val n = minOf(buf.remaining() and 1.inv(), block.size - at)
                buf.put(block, at, n)
                audio.queueInputBuffer(i, 0, n * 2, fed * 1_000_000L / RecAudio.RATE, 0)
                fed += n / 2
                at += n
            }
        }
    }

    private fun drain(codec: MediaCodec, isVideo: Boolean) {
        val info = MediaCodec.BufferInfo()
        while (true) {
            val i = codec.dequeueOutputBuffer(info, 0)
            if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                if (isVideo) videoTrack = muxer.addTrack(codec.outputFormat) else audioTrack = muxer.addTrack(codec.outputFormat)
                if (videoTrack >= 0 && audioTrack >= 0) {
                    muxer.start()
                    muxing = true
                    for ((v, b, bi) in held) write(v, b, bi)
                    held.clear()
                }
                continue
            }
            if (i < 0) return
            val buf = codec.getOutputBuffer(i)!!
            if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
                buf.position(info.offset)
                buf.limit(info.offset + info.size)
                take(isVideo, buf, info)
            }
            codec.releaseOutputBuffer(i, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) { if (isVideo) videoDone = true else audioDone = true; return }
        }
    }

    private fun take(isVideo: Boolean, buf: ByteBuffer, info: MediaCodec.BufferInfo) {
        if (t0 == 0L) return
        if (isVideo) {
            // Yüzey karelerinin saati System.nanoTime ile aynı (µs)
            val us = info.presentationTimeUs - t0 / 1000
            if (us < 0 || (!keyed && info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME == 0)) return
            // İlk kare 0'a: oynatıcıda baştaki boşluk siyah görünmesin
            info.presentationTimeUs = if (keyed) maxOf(us, lastVideoUs + 1) else 0
            keyed = true
            lastVideoUs = info.presentationTimeUs
        }
        if (muxing) { write(isVideo, buf, info); return }
        val copy = ByteBuffer.allocate(info.size).put(buf).apply { flip() }
        held.add(Triple(isVideo, copy, MediaCodec.BufferInfo().apply { set(0, info.size, info.presentationTimeUs, info.flags) }))
    }

    private fun write(isVideo: Boolean, buf: ByteBuffer, info: MediaCodec.BufferInfo) {
        muxer.writeSampleData(if (isVideo) videoTrack else audioTrack, buf, info)
        bytes += info.size
    }

    /** Dosyayı kapatır. [done] kayıt iş parçacığında çağrılır: süre (ms), hiç kare yoksa -1. */
    fun finish(done: (Long) -> Unit) = handler.post {
        handler.removeCallbacks(tick)
        try {
            if (!failed && t0 != 0L) {
                synchronized(lock) { val g = nowFrames() - placed; if (g > 0) silence(g.toInt()) }
                feedAudio(true)
                video.signalEndOfInputStream()
                var i: Int
                do { drain(audio, false); i = audio.dequeueInputBuffer(10_000) } while (i < 0)
                audio.queueInputBuffer(i, 0, 0, fed * 1_000_000L / RecAudio.RATE, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                val limit = System.nanoTime() + 3_000_000_000L
                while (!(videoDone && audioDone) && System.nanoTime() < limit) { drain(video, true); drain(audio, false); Thread.sleep(3) }
            }
        } catch (e: Exception) {
            Log.w(tag, "sonu kapatılamadı; yazılan kısım saklanır", e)
        }
        var ok = false
        try { if (muxing) { muxer.stop(); ok = keyed } } catch (e: Exception) { Log.e(tag, "dosya kapatılamadı", e) }
        try { muxer.release() } catch (_: Exception) {}
        for (c in listOf(video, audio)) { try { c.stop() } catch (_: Exception) {}; c.release() }
        surface.release()
        if (!ok) out.delete()
        done(if (ok) lastVideoUs / 1000 else -1)
        thread.quitSafely()
    }

    companion object {
        const val MIN_FREE = 300L * 1024 * 1024
        private const val MAX_BYTES = 3900L * 1024 * 1024
    }
}
