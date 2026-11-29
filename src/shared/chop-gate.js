/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses kesiği.
 *
 * Görsel ölçer bas, orta ve tizi yumuşatır; hızlı bir üçlü ya da beşli
 * vuruşun arasındaki boşluk o eğride kaybolur. Bu kapı ham tayfı okur ve
 * boşluğu, yüksekliğin kendisinden ayrı tutar. Kapı 0 görüntüyü bırakır,
 * 1 simsiyah keser. Müzik hiç gelmeden sahne kararmaz: ilk gerçek vuruş
 * kapıyı kurar, sonraki boşluklar kapatır, ses dönünce hemen açılır.
 */
(function () {
  function clamp(value, min, max) {
    const n = Number(value);
    const x = Number.isFinite(n) ? n : 0;
    return Math.max(min, Math.min(max, x));
  }

  function createState() {
    return { peak: 0.35, gate: 0, target: 0, below: 0, seen: false, punch: 0, kick: 1 };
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
    const hold = Math.max(0, Number(opt.hold) || 0);
    const edge = clamp(opt.edge == null ? 0 : opt.edge, 0, 1);
    const rise = 1 - Math.exp(-d / 0.04);
    const fall = 1 - Math.exp(-d / 1.1);
    state.peak += (Math.max(s, 0.02) - state.peak) * (s >= state.peak ? rise : fall);
    if (state.peak < 0.02) state.peak = 0.02;
    const adaptiveLine = Math.max(0.03, state.peak * 0.34);
    const closeAt = threshold * (1 - adapt) + adaptiveLine * adapt;
    const openAt = Math.min(0.98, closeAt + 0.06 + closeAt * 0.35);
    if (!state.seen && s >= Math.max(0.12, openAt * 0.85)) state.seen = true;
    let target = state.target;
    if (!state.seen) {
      target = 0;
      state.below = 0;
    } else if (s >= openAt) {
      target = 0;
      state.below = 0;
    } else if (s <= closeAt) {
      state.below += d;
      if (state.below >= hold) target = 1;
    } else {
      /* Eşikler arasındaki kare tutma süresini biriktirmez. */
      state.below = 0;
    }
    state.punch *= Math.exp(-d / 0.2);
    /* Kapı her yön değiştirdiğinde bir darbe: görüntü zoom, dönüş, kayma ve
       renk ayrımıyla yerine çarpar, sonra yaklaşık bir vuruş boyunca oturur.
       İlk ses gelişi darbe sayılmaz; sahne zaten açıktır. */
    if (state.seen && target !== state.target) {
      state.punch = 1;
      state.kick = -(state.kick || 1);
    }
    state.target = target;
    if (edge <= 0.001) state.gate = target;
    else state.gate += (target - state.gate) * (1 - Math.exp(-d / (0.008 + edge * 0.05)));
    return state.gate;
  }

  const api = { createState, bandEnergy, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  const g = typeof window !== 'undefined' ? window : globalThis;
  if (g) g.SVChopGate = api;
})();
