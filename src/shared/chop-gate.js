/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses vurgusu.
 *
 * Görüntü boşlukta ya da şarkı sürerken simsiyah kalmaz. Ham bant bir
 * sıçrama yaptığında kısa bir kararma ve hareket darbesi vurur, sonra
 * görüntü geri gelir. Kararma, seçilen süreden ve iki saniyeden uzun
 * tutunmaz. Müzik hiç gelmeden darbe olmaz.
 */
(function () {
  function clamp(value, min, max) {
    const n = Number(value);
    const x = Number.isFinite(n) ? n : 0;
    return Math.max(min, Math.min(max, x));
  }

  function createState() {
    return { peak: 0.35, gate: 0, flash: 0, flashAge: 0, cool: 0, prev: 0, seen: false, punch: 0, kick: 1 };
  }

  /* Anlık karartma: vuruşların arasındaki kısa sessizlikte kararır, ses
     dönünce aynı anda açılır. Süre boşluğun kendisidir. Uzun sessizlik
     siyah tutulmaz. */
  function createDipState() {
    return { peak: 0.2, gate: 0, below: 0, seen: false };
  }

  /* Ham tayf varsa yumuşatılmış ölçere düşülmez. Seviye zaman alanının
     RMS'idir; bantlar kendi frekans pencerelerinin RMS'idir. */
  function bandEnergy(audio, band) {
    if (!audio) return 0;
    const name = band === 'mid' || band === 'treble' || band === 'level' ? band : 'bass';
    if (name === 'level') {
      const time = audio.timeBytes;
      if (time && time.length) {
        let sum = 0;
        for (let i = 0; i < time.length; i++) {
          const s = (time[i] - 128) / 128;
          sum += s * s;
        }
        return clamp(Math.sqrt(sum / time.length) * 1.8, 0, 1);
      }
      return clamp(audio.level, 0, 1);
    }
    const raw = audio.freqRaw;
    const binHz = Number(audio.binHz);
    if (raw && raw.length && binHz > 0) {
      const span = name === 'mid' ? [160, 2000] : name === 'treble' ? [2000, 9000] : [20, 160];
      let i0 = Math.max(1, Math.floor(span[0] / binHz));
      let i1 = Math.min(raw.length - 1, Math.ceil(span[1] / binHz));
      if (i1 < i0) i1 = i0;
      let power = 0;
      const bins = i1 - i0 + 1;
      for (let i = i0; i <= i1; i++) {
        const v = (Number(raw[i]) || 0) / 255;
        power += v * v;
      }
      return clamp(Math.sqrt(power / bins) * 1.7, 0, 1);
    }
    const fallback = name === 'mid' ? audio.mid : name === 'treble' ? audio.treble : audio.bass;
    return clamp(fallback, 0, 1);
  }

  function step(state, sample, dt, options) {
    const opt = options || {};
    const s = clamp(sample, 0, 1);
    const d = clamp(dt, 0.001, 0.15);
    const adapt = clamp(opt.adapt == null ? 1 : opt.adapt, 0, 1);
    const threshold = clamp(opt.threshold == null ? 0.2 : opt.threshold, 0.02, 0.8);
    const hold = clamp(opt.hold == null ? 0.08 : opt.hold, 0, 2);
    const edge = clamp(opt.edge == null ? 0 : opt.edge, 0, 1);
    const riseK = 1 - Math.exp(-d / 0.04);
    const fall = 1 - Math.exp(-d / 1.1);
    state.peak += (Math.max(s, 0.02) - state.peak) * (s >= state.peak ? riseK : fall);
    if (state.peak < 0.02) state.peak = 0.02;
    const adaptiveLine = Math.max(0.03, state.peak * 0.34);
    const closeAt = threshold * (1 - adapt) + adaptiveLine * adapt;
    const openAt = Math.min(0.98, closeAt + 0.06 + closeAt * 0.35);
    const life = hold <= 0.001 ? 0.02 : hold;
    state.punch *= Math.exp(-d / 0.2);
    state.cool = Math.max(0, (state.cool || 0) - d);
    if (state.flash > 0) {
      state.flashAge = (state.flashAge || 0) + d;
      state.flash *= Math.exp(-d / (life * 0.34));
      if (state.flashAge >= life || state.flash < 0.02) state.flash = 0;
    }
    const wasSeen = state.seen;
    if (!wasSeen && s >= Math.max(0.12, openAt * 0.85)) state.seen = true;
    const prev = state.prev || 0;
    const rise = s - prev;
    const jump = Math.max(0.05, closeAt * 0.4);
    const crossed = wasSeen && s >= openAt && prev < openAt;
    const spiked = wasSeen && rise >= jump && s >= closeAt;
    /* İlk geliş vurgu sayılmaz. Sonraki sıçrama hareketi çarptırır ve
       kararmayı başlatır; kararma seçilen sürede söner, iki saniyeyi geçmez. */
    if (wasSeen && state.cool <= 0 && (crossed || spiked)) {
      state.punch = 1;
      state.kick = -(state.kick || 1);
      state.flash = 1;
      state.flashAge = 0;
      state.cool = 0.08;
    }
    const aim = state.flash;
    if (edge <= 0.001) state.gate = aim;
    else state.gate += (aim - state.gate) * (1 - Math.exp(-d / (0.008 + edge * 0.05)));
    state.prev = s;
    return state.gate;
  }

  function dip(state, sample, dt, options) {
    const opt = options || {};
    const s = clamp(sample, 0, 1);
    const d = clamp(dt, 0.001, 0.15);
    const adapt = clamp(opt.adapt == null ? 1 : opt.adapt, 0, 1);
    const sens = clamp(opt.sensitivity == null ? 0.7 : opt.sensitivity, 0, 1);
    const edge = clamp(opt.edge == null ? 0 : opt.edge, 0, 1);
    const up = 1 - Math.exp(-d / 0.025);
    const down = 1 - Math.exp(-d / 0.4);
    state.peak += (Math.max(s, 0.015) - state.peak) * (s >= state.peak ? up : down);
    if (state.peak < 0.015) state.peak = 0.015;
    /* Hassasiyet yükseldikçe daha sığ boşluklar da kararır. */
    const ratio = 0.07 + sens * 0.2;
    const adaptive = Math.max(0.02, state.peak * ratio);
    const fixed = 0.025 + sens * 0.16;
    const closeAt = fixed * (1 - adapt) + adaptive * adapt;
    if (!state.seen && s >= Math.max(0.12, closeAt * 2)) state.seen = true;
    let aim = 0;
    if (state.seen && s <= closeAt) {
      state.below += d;
      aim = state.below <= 0.14 ? 1 : 0;
    } else state.below = 0;
    if (edge <= 0.001) state.gate = aim;
    else state.gate += (aim - state.gate) * (1 - Math.exp(-d / (0.006 + edge * 0.04)));
    return state.gate;
  }

  const api = { createState, createDipState, bandEnergy, step, dip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  const g = typeof window !== 'undefined' ? window : globalThis;
  if (g) g.SVChopGate = api;
})();
