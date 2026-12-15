/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÖRNEK SESİN TEMPOSU — preset mağazası ön izlemesi (src/web-app/store-preview.js)
 * örnek şarkıyı istenen BPM'de ve vuruşu belirgin çalıyor.
 *
 * Şarkı yine src/shared/demo-audio.js'in kendisi; burada kopyası yok. 120 BPM'lik
 * kayıt plak gibi hızlandırılıp yavaşlatılıyor: istenen tempodaki j. örnek, 120
 * BPM'lik kaydın j × bpm / 120. örneği. Kick, trampet, hi-hat, bas hattı ve tayfın
 * vuruşu birlikte yeni ızgaraya oturuyor; sesin perdesi de aynı oranda kayıyor
 * (90 BPM'de dörtte üç). Ses çalınmadığı için perde duyulmuyor, yalnız bantlar
 * biraz kayıyor.
 *
 * VURUŞ VURGUSU (accent): MilkDrop bantlarını kendi FFT'siyle dalga biçiminden
 * çıkarıyor (milkdrop-audio.js MilkdropBands, 576 örneklik pencere). Şarkıdaki
 * sekizlik bas hattı bu pencerede kick kadar enerji taşıyor; bas oranı vuruş
 * arasında da tepe yapıyor, ön izleme tempoya oturmuyor gibi görünüyordu (bas
 * oranının vuruş aralığındaki öz ilintisi 120 BPM'de 0,50). Dalga biçimi her vuruşun
 * başında tam, sonra 90 ms'lik üstel bir eğriyle %20'ye iniyor (yan zincir sıkıştırma
 * gibi): öz ilinti 0,84, vuruş başına tek belirgin tepe.
 *
 * Hazır tayf (SVAudio → Studio modları) da aynı eğriyle vurgulanıyor. Örnek tayfın
 * basında kick ile vuruş arası arasındaki fark küçüktü (SVAudio basi 0,69-0,97, mod
 * çubukları 0,54-0,91): Studio sahneleri vuruşta kıpırdamıyor gibi duruyordu. Alt
 * %12'lik bant vurguyla çarpılıp 1,9 kat yükseltiliyor (tavan 255), üst bant yarı
 * yarıya vurgulanıyor: bas 0,43-0,84, çubuklar 0,29-0,80.
 *
 * NEDEN AYRI DOSYA: demo-audio.js'in içeriği masaüstündeki küçük resim önbelleklerinin
 * anahtarına giriyor (src/main/milkdrop-thumbs.js PAGE_FILES, mode-thumbs.js). Ona
 * dokunmak uygulamayla gelen bütün küçük resimleri eskitirdi.
 */
(function () {
  const D = typeof module !== 'undefined' && module.exports
    ? require('./demo-audio.js')
    : window.SVDemoAudio;
  const BASE_BPM = 120;
  const DEFAULT_BPM = 120;
  const MIN_BPM = 60;
  const MAX_BPM = 180;

  /* Geçerli BPM: tam sayı, 60-180; geçersizse 120. */
  function bpmOf(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n <= 0) return DEFAULT_BPM;
    return Math.max(MIN_BPM, Math.min(MAX_BPM, n));
  }

  /* Bir vuruşun saniyesi. */
  function beatOf(bpm) {
    return 60 / bpmOf(bpm);
  }

  const ACCENT_FLOOR = 0.2;
  const ACCENT_TAU = 0.09;

  /* 120 BPM kaydının j. örneğindeki vurgu: vuruş anında 1, vuruşun sonuna doğru 0,2. */
  function accent(j) {
    return accentAt(j / D.SR);
  }

  /* demo-audio.js fill gibi: `end` indisli örnekle BİTEN pencere, ama istenen tempoda
     ve vuruşu vurgulanmış. */
  function fill(end, time, left, right, bpm) {
    const r = bpmOf(bpm) / BASE_BPM;
    const n = time.length;
    for (let k = 0; k < n; k++) {
      const j = Math.round((end - (n - 1) + k) * r);
      const g = accent(j);
      const s = D.sampleAt(j) * g;
      time[k] = D.toByte(s);
      if (left || right) {
        const d = D.sideAt(j) * g;
        if (left) left[k] = D.toByte(s + d);
        if (right) right[k] = D.toByte(s - d);
      }
    }
  }

  const LOW_SPLIT = 0.12;
  const LOW_GAIN = 1.9;
  const HIGH_KEEP = 0.6;

  /* Saniye cinsinden 120 BPM kaydındaki konumun vurgusu (accent'in tayf için olanı). */
  function accentAt(tt) {
    const tb = tt - Math.floor(tt / D.BEAT) * D.BEAT;
    return ACCENT_FLOOR + (1 - ACCENT_FLOOR) * Math.exp(-tb / ACCENT_TAU);
  }

  /* demo-audio.js spectrum gibi, istenen tempoda ve vuruşu vurgulanmış. */
  function spectrum(t, out, bpm) {
    const tt = t * bpmOf(bpm) / BASE_BPM;
    D.spectrum(tt, out);
    const g = accentAt(tt);
    const n = out.length;
    const hi = HIGH_KEEP + (1 - HIGH_KEEP) * g;
    for (let i = 0; i < n; i++) {
      const w = Math.max(0, 1 - i / (n * LOW_SPLIT));
      const k = LOW_GAIN * g * w + hi * (1 - w);
      out[i] = Math.min(255, out[i] * k) | 0;
    }
    return out;
  }

  /* SVAudio.ingestFrame'in beklediği kare (yakalama yardımcısının biçimi): hazır tayf,
     kronolojik zaman verisi, iki kanal. */
  function frame(t, bpm) {
    const freq = new Uint8Array(1024);
    const time = new Uint8Array(2048);
    const left = new Uint8Array(2048);
    const right = new Uint8Array(2048);
    spectrum(t, freq, bpm);
    fill(Math.floor(t * D.SR), time, left, right, bpm);
    return { freq, time, left, right, sampleRate: D.SR };
  }

  /* Vuruşun evresi 0..1 (0 = vuruş anı): ön izlemenin köşesindeki işaret için. */
  function phase(t, bpm) {
    const x = t / beatOf(bpm);
    return x - Math.floor(x);
  }

  const api = { BASE_BPM, DEFAULT_BPM, MIN_BPM, MAX_BPM, ACCENT_FLOOR, ACCENT_TAU, bpmOf, beatOf, accent, fill, spectrum, frame, phase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVDemoTempo = api;
})();
