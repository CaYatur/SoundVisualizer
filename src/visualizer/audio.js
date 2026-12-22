/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses analiz motoru (görselleştirici penceresinde çalışır).
   Artık ses yakalama ANA SÜREÇTE yapılır (WASAPI loopback, yalnızca çıkış aygıtı —
   mikrofon yok). Bu sınıf ana süreçten gelen FFT karelerini alır ve
   bar/bant/seviye verisi üretir. */
(function () {
  const FFT_SIZE = 2048;
  const BINS = FFT_SIZE / 2; // 1024
  // Frekans baytının dB ölçeği (loopback-helper.js MIN_DB/MAX_DB)
  const BYTE_DB0 = -90;
  const BYTE_DB_RANGE = 72;

  class AudioEngine {
    constructor() {
      this.fftSize = FFT_SIZE;
      this.bins = BINS;
      this.freqRaw = new Uint8Array(BINS); // ana süreçten ham frekans (0..255)
      this.timeBytes = new Uint8Array(FFT_SIZE); // zaman alanı (128 merkez)
      /* Sol ve sağ kanal, 128 merkezli (#566). Yakalama iki kanalı
         ortalayıp atıyordu; stereo genişliği, korelasyon ve gonyometre
         bu yüzden hiç iki kanal görmedi. Kare kanal taşımıyorsa (sentetik
         önizleme, eski biçim) ikisi de mono dizinin kopyası ve `stereo`
         false: o durumda doğru ölçüm genişlik 0, korelasyon 1. */
      this.timeL = new Uint8Array(FFT_SIZE);
      this.timeR = new Uint8Array(FFT_SIZE);
      this.stereo = false;
      this.freq = new Float32Array(BINS); // işlenmiş + yumuşatılmış (0..1)
      this.sampleRate = 48000;
      this.binHz = this.sampleRate / FFT_SIZE;

      this.bass = 0;
      this.mid = 0;
      this.treble = 0;
      this.level = 0;

      this.cfg = { sensitivity: 1.4, smoothing: 0.65, bassBoost: 1.0, humGuard: true };
      this._barsCache = {};
      this._engines = {};
      this._frame = 0; // update() sayacı: aynı karede aynı barlar bir kez ölçülür
      this._clock = 0; // update() sürelerinin toplamı
      this._dt = 1 / 60;
      this.ready = false;
      this.lastFrameTs = 0;

      /* Derin çözümleme (kroma, tonalite, akor, tınısal betimleyiciler,
         gürlük, temel frekans, armonik/vurmalı ayrışması). Ayrı bir modülde
         durur çünkü saf aritmetiktir ve testleri GPU'suz koşar. Buradaki tek
         iş, kareyi ona iletmek. */
      this.analysis = window.SVAnalysis ? new window.SVAnalysis.Analyser({
        sampleRate: this.sampleRate,
        fftSize: FFT_SIZE,
        humGuard: this.cfg.humGuard !== false,
      }) : null;
      // Zaman alanı bayt olarak geliyor (128 merkez); çözümleme -1..1 ister
      this._timeF = new Float32Array(FFT_SIZE);
      this._leftF = new Float32Array(FFT_SIZE);
      this._rightF = new Float32Array(FFT_SIZE);
      this._stereoIn = { left: this._leftF, right: this._rightF };
      this._analysisOn = true;
    }

    applyConfig(audioCfg) {
      this.cfg = Object.assign({}, this.cfg, audioCfg || {});
      if (this.analysis) {
        this.analysis.humGuard = this.cfg.humGuard !== false;
      }
    }

    // Ana süreçten gelen kare
    ingestFrame(frame) {
      if (!frame || !frame.freq) return;
      this.freqRaw.set(frame.freq);
      this.timeBytes.set(frame.time);
      const n = this.timeBytes.length;
      if (frame.left && frame.right && frame.left.length === n && frame.right.length === n) {
        this.timeL.set(frame.left);
        this.timeR.set(frame.right);
        this.stereo = true;
      } else {
        this.timeL.set(this.timeBytes);
        this.timeR.set(this.timeBytes);
        this.stereo = false;
      }
      if (frame.sampleRate && frame.sampleRate !== this.sampleRate) {
        this.sampleRate = frame.sampleRate;
        this.binHz = this.sampleRate / FFT_SIZE;
        this._barsCache = {};
        this._engines = {};
      }
      this.ready = true;
      this.lastFrameTs = performance.now();
      this._silent = false;
    }

    // Her karede çağrılır. dt saniye cinsinden; çözümlemenin zaman
    // sabitleri buna dayanır (kare hızından bağımsızlık).
    update(dt) {
      // Sayaç hazır olmadan da ilerler: yoksa barlar ilk sonuçta donardı
      this._frame++;
      this._clock += dt > 0 ? dt : 1 / 60;
      if (!this.ready) return;
      this._dt = dt > 0 ? dt : 1 / 60;
      /* Kare kesildi (kaynak yok ya da akış durdu, #1213): son kare ekranda
         donmasın, sessizliğe süzülsün. Vuruş/boşta animasyonları ve MilkDrop
         update() ile sürmeye devam eder; yeni kare gelince kaldığı yerden. */
      const SI = typeof window !== 'undefined' ? window.SVInternalAudio : null;
      if (SI && !this._silent && this.lastFrameTs && performance.now() - this.lastFrameTs > SI.STALE_MS) {
        this._silent = SI.decaySilence({ freq: this.freqRaw, time: this.timeBytes, left: this.timeL, right: this.timeR }, this._dt);
      }
      const sens = this.cfg.sensitivity || 1;
      const boost = this.cfg.bassBoost || 1;
      const sm = Math.max(0, Math.min(0.95, this.cfg.smoothing));
      const n = this.bins;
      const f = this.freq;

      for (let i = 0; i < n; i++) {
        let v = this.freqRaw[i] / 255;
        const lowW = 1 + (boost - 1) * Math.max(0, 1 - i / (n * 0.18));
        v = Math.min(1, v * sens * lowW);
        f[i] = sm * f[i] + (1 - sm) * v; // zaman yumuşatması
      }

      // Zaman alanından RMS seviye
      let sum = 0;
      const t = this.timeBytes;
      for (let i = 0; i < t.length; i++) {
        const s = (t[i] - 128) / 128;
        sum += s * s;
      }
      const rms = Math.sqrt(sum / t.length);
      const lvl = Math.min(1, rms * 1.8 * sens);

      this.frameNo = (this.frameNo || 0) + 1; // yeni ses karesi (tetikli eylemler sayar)
      const bass = this._bandAvg(20, 160);
      const mid = this._bandAvg(160, 2000);
      const treble = this._bandAvg(2000, 9000);

      this.bass = smooth(this.bass, bass, 0.5, 0.12);
      this.mid = smooth(this.mid, mid, 0.5, 0.14);
      this.treble = smooth(this.treble, treble, 0.6, 0.2);
      this.level = smooth(this.level, lvl, 0.55, 0.12);

      /* Zaman alanı her karede -1..1'e çevriliyor. Eskiden yalnızca derin
         çözümleme açıkken yapılıyordu; artık bar motorunun Goertzel yolu da
         buna dayandığı için koşulsuz. Maliyeti 2048 çarpma. */
      for (let i = 0; i < t.length; i++) this._timeF[i] = (t[i] - 128) / 128;

      if (this.analysis && this._analysisOn) {
        /* İki kanal da veriliyor (#566). `analysis.update` dördüncü
           argümanı bekliyordu ve hiç almıyordu: genişlik 0'da, korelasyon
           1'de sabit kalıyor, modülasyon kaynakları hiç kıpırdamıyordu.
           Mono karede kanallar aynı dizi, sonuç genişlik 0 ve korelasyon 1
           — mono sesin doğru ölçümü. */
        const L = this.timeL, R = this.timeR;
        for (let i = 0; i < L.length; i++) {
          this._leftF[i] = (L[i] - 128) / 128;
          this._rightF[i] = (R[i] - 128) / 128;
        }
        // Yumuşatılmamış tayf verilir: çözümleme kendi zaman sabitlerini
        // uyguluyor, iki kez yumuşatmak tepkiyi gereksiz körelttirdi
        this.analysis.update(this.rawSpectrum(), this._timeF, dt || 1 / 60, this._stereoIn);
      }
    }

    /* Ham (yumuşatılmamış, duyarlılık uygulanmamış) 0..1 tayf.
       Çözümleme buradan okur: kullanıcının duyarlılık ayarı görsel bir
       tercihtir, ölçüm ondan etkilenmemeli. */
    rawSpectrum() {
      if (!this._raw01 || this._raw01.length !== this.bins) this._raw01 = new Float32Array(this.bins);
      for (let i = 0; i < this.bins; i++) this._raw01[i] = this.freqRaw[i] / 255;
      return this._raw01;
    }

    /* Bir frekans aralığının gücü, dB cinsinden (serbest bant kaynağı).
       Bayt ölçeği loopback-helper.js ve dışa aktarıcıyla aynı: 0 = -90 dB,
       255 = -18 dB. Kutular dB'de değil güçte ortalanır; yoksa tek bir
       yüksek tepe, sessiz komşularıyla ortalanıp gerçekte olduğundan kısık
       görünürdü. Duyarlılık ve yumuşatma uygulanmaz: bunlar görsel tercih,
       kullanıcının seçtiği dB penceresi gerçek düzeyle eşleşmeli. Merkezi
       aralığa düşen kutu yoksa (dar bir bant) en yakın kutu okunur. */
    bandDb(f0, f1) {
      const lo = Math.min(f0, f1);
      const hi = Math.max(f0, f1);
      const last = this.freqRaw.length - 1;
      let i0 = Math.ceil(lo / this.binHz);
      let i1 = Math.floor(hi / this.binHz);
      if (i1 < i0) i0 = i1 = Math.round((lo + hi) / 2 / this.binHz);
      i0 = Math.max(1, Math.min(last, i0));
      i1 = Math.max(i0, Math.min(last, i1));
      let p = 0;
      for (let i = i0; i <= i1; i++) {
        p += Math.pow(10, (BYTE_DB0 + (this.freqRaw[i] / 255) * BYTE_DB_RANGE) / 10);
      }
      return 10 * Math.log10(p / (i1 - i0 + 1));
    }

    // Çözümlemeyi kapatmak (düşük güç kipinde) — ölçüm maliyeti sıfırlanır
    setAnalysis(on) {
      this._analysisOn = !!on;
    }

    _bandAvg(f0, f1) {
      const i0 = Math.max(0, Math.floor(f0 / this.binHz));
      const i1 = Math.min(this.freq.length - 1, Math.ceil(f1 / this.binHz));
      let s = 0;
      let c = 0;
      for (let i = i0; i <= i1; i++) {
        s += this.freq[i];
        c++;
      }
      return c ? Math.min(1, (s / c) * 1.15) : 0;
    }

    /* Bar dizisi (0..1). Her bar bir frekans bandını temsil eder.

       Hesap src/shared/spectrum.js'te; buradaki iş yalnızca doğru kaynağı ve
       ayarları ona vermek. Motor bar düzeni başına ayrı tutuluyor çünkü
       balistik durumu (her barın o anki yüksekliği) düzene bağlı: aynı motoru
       farklı bar sayılarıyla paylaşmak barları birbirinin geçmişiyle
       sürüklerdi.

       Anahtar balistiği etkileyen HER ayarı içeriyor ve aynı karede aynı
       anahtar ikinci kez sorulursa ilk sonuç dönüyor (#878). Önceden yalnız
       sayı, aralık ve ölçek anahtardaydı: aynı bar sayısındaki iki katman
       tek motoru paylaşıyor, her çağrı atak/bırakmayı bir adım daha
       ilerletiyordu. İkinci katmanın barları karede iki adım gidiyor,
       atak/bırakması farklı katmanlar birbirinin durumunu karıştırıyordu. */
    getBars(count, minFreq, maxFreq, opts) {
      const S = window.SVSpectrum;
      const n = Math.max(1, count | 0);
      if (!S) return this._legacyBars(n, minFreq, maxFreq);

      const o = S.normalise(Object.assign({}, opts, {
        count: n,
        minFreq: minFreq,
        maxFreq: Math.min(maxFreq, this.sampleRate / 2),
        dt: this._dt || 1 / 60,
      }));
      const key = [n, o.minFreq, o.maxFreq, o.scale, o.amplitude, o.floorDb, o.tilt,
        o.attack, o.release, o.spread, o.smooth, o.gain, o.exact ? 1 : 0].join(':');
      let eng = this._engines[key];
      if (!eng) {
        this._sweepEngines();
        eng = new S.BarEngine();
        this._engines[key] = eng;
      }
      if (eng._svFrame === this._frame && eng._svOut) return eng._svOut;
      /* Çizim sesten seyrekse (çıkış açıkken önizleme, #908) balistik geçen
         süreyle yürüsün, yoksa barlar ağır kalkıp iner. Ardışık karede değer
         `_dt`nin kendisi: canlı ve dışa aktarım birebir aynı. */
      if (eng._svFrame != null && this._frame - eng._svFrame > 1) o.dt = Math.min(0.25, this._clock - eng._svClock);
      eng._svFrame = this._frame;
      eng._svClock = this._clock;
      eng._svOut = eng.compute(
        { spec: this.freq, binHz: this.binHz, time: this._timeF, sampleRate: this.sampleRate },
        o
      );
      return eng._svOut;
    }

    /* Kaydırıcı sürüklenirken her değer yeni bir motor kuruyor; bir süredir
       sorulmayanlar atılıyor ki harita büyümesin. */
    _sweepEngines() {
      const keys = Object.keys(this._engines);
      if (keys.length <= 16) return;
      for (const k of keys) {
        const e = this._engines[k];
        if (this._frame - (e._svFrame || 0) > 120) delete this._engines[k];
      }
    }

    /* Tayf modülü yüklenmemişse (yalın gömme senaryoları) eski davranış.
       Düşük barları kilitleyen kusuru vardır ama hiç bar çizmemekten iyidir. */
    _legacyBars(count, minFreq, maxFreq) {
      const key = count + ':' + minFreq + ':' + maxFreq;
      let cache = this._barsCache[key];
      if (!cache || cache.out.length !== count) {
        const ranges = [];
        const nyq = this.sampleRate / 2;
        const lminF = Math.log(Math.max(20, minFreq));
        const lmaxF = Math.log(Math.min(maxFreq, nyq));
        for (let b = 0; b < count; b++) {
          const f0 = Math.exp(lminF + ((lmaxF - lminF) * b) / count);
          const f1 = Math.exp(lminF + ((lmaxF - lminF) * (b + 1)) / count);
          let i0 = Math.floor(f0 / this.binHz);
          let i1 = Math.max(i0, Math.floor(f1 / this.binHz) - 1);
          i0 = Math.max(0, Math.min(i0, this.freq.length - 1));
          i1 = Math.max(i0, Math.min(i1, this.freq.length - 1));
          ranges.push([i0, i1]);
        }
        cache = { ranges, out: new Float32Array(count), smoothArr: new Float32Array(count) };
        this._barsCache[key] = cache;
      }
      const { ranges, out, smoothArr } = cache;
      for (let b = 0; b < count; b++) {
        const [i0, i1] = ranges[b];
        let max = 0;
        let s = 0;
        for (let i = i0; i <= i1; i++) {
          const v = this.freq[i];
          if (v > max) max = v;
          s += v;
        }
        const cnt = i1 - i0 + 1;
        const val = Math.min(1, max * 0.6 + (s / cnt) * 0.4);
        smoothArr[b] = smooth(smoothArr[b], val, 0.7, 0.22);
        out[b] = smoothArr[b];
      }
      return out;
    }
  }

  // attack/release yumuşatma: yükselişte hızlı, düşüşte yavaş
  function smooth(cur, target, attack, release) {
    const k = target > cur ? attack : release;
    return cur + (target - cur) * k;
  }

  window.SVAudio = AudioEngine;
})();
