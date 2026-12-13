/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÖRNEK SESİN TEMPOSU — preset mağazası ön izlemesi (src/web-app/store-preview.js)
 * örnek şarkıyı istenen BPM'de çalıyor.
 *
 * Şarkı yine src/shared/demo-audio.js'in kendisi; burada kopyası yok. 120 BPM'lik
 * kayıt plak gibi hızlandırılıp yavaşlatılıyor: istenen tempodaki j. örnek, 120
 * BPM'lik kaydın j × bpm / 120. örneği. Kick, trampet, hi-hat, bas hattı ve tayfın
 * vuruşu birlikte yeni ızgaraya oturuyor; sesin perdesi de aynı oranda kayıyor
 * (90 BPM'de dörtte üç). Ses çalınmadığı için perde duyulmuyor, yalnız bantlar
 * biraz kayıyor.
 *
 * NEDEN AYRI DOSYA: demo-audio.js'in içeriği masaüstündeki küçük resim önbelleklerinin
 * anahtarına giriyor (src/main/milkdrop-thumbs.js PAGE_FILES, mode-thumbs.js). Ona
 * dokunmak uygulamayla gelen bütün küçük resimleri eskitirdi. 120 BPM'de bu dosya
 * demo-audio.js ile bayt bayt aynı sonucu veriyor.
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

  /* demo-audio.js fill gibi: `end` indisli örnekle BİTEN pencere, ama istenen tempoda. */
  function fill(end, time, left, right, bpm) {
    const r = bpmOf(bpm) / BASE_BPM;
    if (r === 1) return D.fill(end, time, left, right);
    const n = time.length;
    for (let k = 0; k < n; k++) {
      const j = Math.round((end - (n - 1) + k) * r);
      const s = D.sampleAt(j);
      time[k] = D.toByte(s);
      if (left || right) {
        const d = D.sideAt(j);
        if (left) left[k] = D.toByte(s + d);
        if (right) right[k] = D.toByte(s - d);
      }
    }
  }

  /* demo-audio.js spectrum gibi, istenen tempoda. */
  function spectrum(t, out, bpm) {
    return D.spectrum(t * bpmOf(bpm) / BASE_BPM, out);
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

  const api = { BASE_BPM, DEFAULT_BPM, MIN_BPM, MAX_BPM, bpmOf, beatOf, fill, spectrum, frame, phase };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVDemoTempo = api;
})();
