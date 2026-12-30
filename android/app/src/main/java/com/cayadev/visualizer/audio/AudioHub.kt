/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.cayadev.visualizer.bridge.Messages
import java.util.concurrent.atomic.AtomicLong

/* SES KAYNAKLARI İLE SAYFA ARASI (docs/android/PLAN.md D4).

   Yakalama iş parçacıkları ham sesi buraya verir; burası ikili iletiyi kurar
   ve ana iş parçacığında sayfaya yollar (yanıt vekili yalnız ana iş
   parçacığından çağrılır). Sayfa yoksa (Activity kapalı) ileti düşer:
   görüntüsü olmayan sesi biriktirmenin anlamı yok. */
object AudioHub {
    private val main = Handler(Looper.getMainLooper())
    private val pcmSeq = AtomicLong(0)
    private val waveSeq = AtomicLong(0)

    /** Sayfaya ikili ileti yollayan işlev (Bridge.postBinary); sayfa yoksa null. */
    @Volatile
    var sink: ((ByteArray) -> Boolean)? = null

    /** İkinci ekranın sayfası (OutputHub); telefonun sayfası dursa da sürer. */
    @Volatile
    var outSink: ((ByteArray) -> Boolean)? = null

    /** Tek başına sahneler (idle/SoloStage.kt): uygulamanın akan sesi onlara da gider. */
    val solo = java.util.concurrent.CopyOnWriteArraySet<(ByteArray) -> Unit>()

    /** Son ham ses bloğunun anı (uptime ms): akan gerçek ses varken çıkış ölçeri susar. */
    @Volatile
    var pcmAt = 0L
        private set

    fun toSolo(msg: ByteArray) { if (solo.isNotEmpty()) main.post { for (s in solo) s(msg) } }

    /** Canlı kaydın sesi (record/LiveRecord.kt): sayfanın gördüğü ses. Son değer bloğun başının
        kaç ms önce duyulduğu; eksi: bilinmiyor, blok şimdi bitti. */
    @Volatile
    var recTap: ((Int, Int, ShortArray, Int, Double) -> Unit)? = null

    /** Çaların her bloğu (PcmClock `heard`): sayfaya bayat diye verilmeyenler dahil. */
    fun playerHeard(sampleRate: Int, channels: Int, samples: ShortArray, ageMs: Double) {
        if (!pcAudio) recTap?.invoke(sampleRate, channels, samples, samples.size, ageMs)
    }

    /** Sayfa durunca kareyi WebView kuyruğuna yazma. PC aktarımı `tap` ile sürer. */
    @Volatile
    var pagePaused = false

    /** Durum değişimi (kaynak, hata) için sayfaya olay. */
    @Volatile
    var events: ((String, String) -> Unit)? = null

    /* PC bağlantısı. `tap`: telefonun kendi sesi (çalar, yakalama, mikrofon) bilgisayara da gider
       (B4, PcLink.pushAudio). `pcAudio`: sayfa yalnız bilgisayarın sesini alır (B5); açıkken
       telefonun kendi sesi sayfaya gitmez, iki akış aynı halka tampona karışmasın. */
    @Volatile
    var tap: ((Int, Int, ShortArray, Int) -> Unit)? = null

    @Volatile
    var pcAudio = false

    /** PC'den gelen PCM'i telefonun hoparlöründen de çal (görselleştiriciye giden akışın aynısı). */
    @Volatile
    var playPc = false

    /** PC sesinin düzeyi. 1 şimdiki ses, 2 iki kat. Görüntü ve hoparlör aynı örnekleri kullanır. */
    @Volatile
    var pcGain = 1f
        set(value) { field = value.coerceIn(0f, 2f) }

    private val speakerLock = Any()
    private var speaker: AudioTrack? = null
    private var speakerRate = 0
    private var speakerCh = 0

    fun enableSpeaker(on: Boolean) {
        playPc = on
        if (!on) synchronized(speakerLock) { releaseSpeakerLocked() }
    }

    @Volatile
    var delivered = 0L
        private set

    @Volatile
    var dropped = 0L
        private set

    fun now(): Double = SystemClock.elapsedRealtimeNanos() / 1e6

    fun pushPcm(sampleRate: Int, channels: Int, source: Int, samples: ShortArray, count: Int) {
        if (source != Messages.SOURCE_PC) tap?.invoke(sampleRate, channels, samples, count)
        if (pcAudio != (source == Messages.SOURCE_PC)) return
        val gain = if (source == Messages.SOURCE_PC) pcGain else 1f
        val data = if (gain == 1f) samples else PcmGain.scale(samples, count, gain)
        val n = if (data === samples) count else data.size
        if (source != Messages.SOURCE_PLAYER) recTap?.invoke(sampleRate, channels, data, n, -1.0)
        if (source == Messages.SOURCE_PC && playPc) speak(sampleRate, channels, data, n)
        pcmAt = SystemClock.uptimeMillis()
        val msg = Messages.pcmS16(pcmSeq.getAndIncrement() and 0xffffffffL, now(), sampleRate, channels, source, data, n)
        post(msg)
    }

    private fun speak(sampleRate: Int, channels: Int, samples: ShortArray, count: Int) {
        if (count <= 0 || sampleRate < 8000) return
        val n = count.coerceAtMost(samples.size)
        val ch = if (channels >= 2) 2 else 1
        synchronized(speakerLock) {
            if (!playPc) return
            var track = speaker
            if (track == null || speakerRate != sampleRate || speakerCh != ch) {
                releaseSpeakerLocked()
                val mask = if (ch == 2) AudioFormat.CHANNEL_OUT_STEREO else AudioFormat.CHANNEL_OUT_MONO
                val min = AudioTrack.getMinBufferSize(sampleRate, mask, AudioFormat.ENCODING_PCM_16BIT)
                if (min <= 0) return
                track = try {
                    AudioTrack.Builder()
                        .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                        .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(sampleRate).setChannelMask(mask).build())
                        .setBufferSizeInBytes(min.coerceAtLeast(sampleRate * ch))
                        .setTransferMode(AudioTrack.MODE_STREAM)
                        .build()
                } catch (_: Exception) { null }
                if (track == null) return
                try { track.play() } catch (_: Exception) { track.release(); return }
                speaker = track
                speakerRate = sampleRate
                speakerCh = ch
            }
            try { track.write(samples, 0, n) } catch (_: Exception) { releaseSpeakerLocked() }
        }
    }

    private fun releaseSpeakerLocked() {
        val t = speaker
        speaker = null
        speakerRate = 0
        speakerCh = 0
        if (t == null) return
        try { t.pause() } catch (_: Exception) {}
        try { t.flush() } catch (_: Exception) {}
        try { t.release() } catch (_: Exception) {}
    }

    /** Çıkış karışımının gerçek örnekleme hızı. `Visualizer.samplingRate` hep 44100 diyor; 48 kHz
        çalan telefonda (çoğu) bütün frekanslar %8 aşağıda görünüyordu (ölçüldü, Android 12). */
    fun mixRate(c: android.content.Context): Int =
        c.getSystemService(android.media.AudioManager::class.java)
            ?.getProperty(android.media.AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE)?.toIntOrNull()?.takeIf { it in 8000..192000 } ?: 44100

    fun pushWave(sampleRate: Int, wave: ByteArray) {
        post(Messages.wave(waveSeq.getAndIncrement() and 0xffffffffL, now(), sampleRate, wave))
    }

    fun status(source: String, state: String) {
        val e = events ?: return
        main.post { e(source, state) }
    }

    private fun post(msg: ByteArray) {
        outSink?.let { o -> main.post { o(msg) } }
        toSolo(msg)
        val s = sink
        /* Arka planda sayfa kareyi işlemez. Kuyruğa yazmak çizim sürecini
           şişirip düşürüyordu; PC'ye giden kopya bundan önce `tap` ile ayrıldı. */
        if (s == null || pagePaused) {
            dropped++
            return
        }
        main.post {
            if (pagePaused) { dropped++; return@post }
            if (s(msg)) delivered++ else dropped++
        }
    }
}
