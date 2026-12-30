/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.record

/* CANLI KAYDIN SES ÇİZGİSİ (saf hesap, JVM testinde denetleniyor).

   Ses parça parça gelir: çalar duraklar, kaynak değişir, örnekleme hızı farklıdır. Kayıtta
   ise kesintisiz bir çizgidir ve görüntüyle aynı saatte durmalı. Geliş anı da oynar: meşgul
   telefonda yarım saniye takılıp ardından hepsi birden gelebilir; her gecikmeyi boşluk
   saymak sesi kesik kesik yapıyordu (emülatörde ölçüldü: saniyelik bipler 0,75–1,25 sn).

   Bu yüzden bir saniyelik pencereye bakılır: gecikme pencerenin TAMAMINDA sürüyorsa
   (en küçük değeri de büyükse) gerçek boşluktur ve sessizlikle dolar; araya giren takılmada
   parçalar yetişir, en küçük değer sıfıra döner ve sese dokunulmaz. */
class RecAudio {
    /** Birimi kare (kanal başına örnek). */
    data class Place(val pad: Int, val skip: Int)

    private var last = Long.MIN_VALUE
    private var from = 0L
    private var low = 0L
    private var high = 0L

    /** [pos]: yazılan son yer; [want]: geliş anına göre yer; [now]: geliş anı; hepsi kare. */
    fun place(pos: Long, want: Long, now: Long, frames: Int): Place {
        val diff = want - pos
        val fresh = last == Long.MIN_VALUE || now - last > RATE
        last = now
        if (fresh) {
            window(now, 0)
            return if (diff > 0) Place(diff.coerceAtMost(Int.MAX_VALUE.toLong()).toInt(), 0) else Place(0, (-diff).coerceAtMost(frames.toLong()).toInt())
        }
        low = minOf(low, diff)
        high = maxOf(high, diff)
        if (now - from < RATE) return Place(0, 0)
        val r = when {
            low > SLACK -> Place(low.toInt(), 0)
            high < -SLACK -> Place(0, (-high).coerceAtMost(frames.toLong()).toInt())
            else -> Place(0, 0)
        }
        window(now, null)
        return r
    }

    private fun window(now: Long, value: Long?) {
        from = now
        low = value ?: Long.MAX_VALUE
        high = value ?: Long.MIN_VALUE
    }

    companion object {
        const val RATE = 48000
        const val SLACK = RATE * 6 / 100

        /** Her giriş 48 kHz stereoya: tek kanal iki yana, farklı hız doğrusal ara değerle. */
        fun toStereo48(src: ShortArray, count: Int, channels: Int, rate: Int): ShortArray {
            val ch = channels.coerceAtLeast(1)
            val frames = count.coerceAtMost(src.size) / ch
            if (frames <= 0 || rate <= 0) return ShortArray(0)
            val out = (frames.toLong() * RATE / rate).toInt()
            val dst = ShortArray(out * 2)
            val right = if (ch > 1) 1 else 0
            if (rate == RATE) {
                for (i in 0 until out) { dst[2 * i] = src[i * ch]; dst[2 * i + 1] = src[i * ch + right] }
                return dst
            }
            val step = rate.toDouble() / RATE
            for (i in 0 until out) {
                val p = i * step
                val a = p.toInt().coerceAtMost(frames - 1)
                val b = (a + 1).coerceAtMost(frames - 1)
                val f = p - a
                dst[2 * i] = (src[a * ch] + (src[b * ch] - src[a * ch]) * f).toInt().toShort()
                dst[2 * i + 1] = (src[a * ch + right] + (src[b * ch + right] - src[a * ch + right]) * f).toInt().toShort()
            }
            return dst
        }
    }
}
