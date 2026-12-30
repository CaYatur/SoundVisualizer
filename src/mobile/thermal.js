/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ISINMAYA GÖRE KALİTE. Android'in ısı durumu (0 normal … 6 kapanıyor) üç kademeye
   çevrilir. Sistem ısınınca işlemciyi ve grafiği kendisi kısıyor ve görüntü düzensiz
   kasıyor; önce davranıp düzgün akan, biraz daha yumuşak bir görüntü veriyoruz.

   Kademe hemen iner, tek tek ve bekleyerek çıkar: soğuyunca hemen eski kaliteye
   dönülseydi telefon yeniden ısınır, görüntü sürekli değişirdi. Yalnız çizime giden
   kopya değişir (android-host.js phonePower), kayıtlı ayar ve efektler aynı kalır. */
(function () {
  const HOLD_MS = 60000;
  const LEVELS = [
    null,
    { fps: 30, scale: 0.85 },
    { fps: 24, scale: 0.7 },
    { fps: 15, scale: 0.5 },
  ];

  /** Android ısı durumu → istenen kademe */
  function levelOf(status) {
    const s = Number(status) || 0;
    return s >= 4 ? 3 : s === 3 ? 2 : s === 2 ? 1 : 0;
  }

  function create(opts) {
    const hold = (opts && opts.holdMs) || HOLD_MS;
    const st = { level: 0, want: 0, since: 0 };
    /** Yeni durum ya da saat; kademe değiştiyse true. */
    function step(now) {
      if (st.want > st.level) { st.level = st.want; st.since = now; return true; }
      if (st.want < st.level && now - st.since >= hold) { st.level--; st.since = now; return true; }
      return false;
    }
    return {
      state: st,
      set(status, now) {
        const w = levelOf(status);
        // Soğuma o andan sayılır; yeniden ısınırsa bekleme baştan başlar
        if (w !== st.want) { st.want = w; if (w <= st.level) st.since = now; }
        return step(now);
      },
      step,
      /** Kademe inene kadar kalan süre (ms); bekleyen yoksa 0 */
      wait: (now) => (st.want < st.level ? Math.max(1, hold - (now - st.since)) : 0),
    };
  }

  /** Güç ayarının kademeye göre kısılmış kopyası; yalnız aşağı çeker. */
  function apply(power, level) {
    const l = LEVELS[level];
    if (!l) return power;
    const fps = Number(power.fpsCap) || 0;
    return Object.assign({}, power, {
      fpsCap: fps > 0 ? Math.min(fps, l.fps) : l.fps,
      adaptiveHold: true, // otomatik çözünürlük bu sırada yükselmez (adaptive-scale.js)
      renderScale: Math.max(Math.min(0.4, Number(power.renderScale) || 1), (Number(power.renderScale) || 1) * l.scale),
    });
  }

  const api = { HOLD_MS, LEVELS, levelOf, create, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVThermal = api;
})();
