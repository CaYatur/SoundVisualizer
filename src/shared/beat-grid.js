/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DOSYANIN VURUŞ IZGARASI (#373). Canlı tempo motoru (tempo.js) son saniyelere bakar;
   burada parçanın tamamı elde, bu yüzden sonuç daha kesin: BPM yüzde birine, ızgara
   birkaç milisaniyeye kadar.

   1. Başlangıç zarfı: üç bandın (bas, orta, tiz) 10 ms'lik enerjisi, logaritmada artışı.
   2. Tempo: zarfın 12 saniyelik parçalarda 60–180 BPM arasındaki periyodiği; parçaların
      ortalaması kaba tempoyu verir (kısa bir köprü ya da sessizlik onu bozmaz).
   3. İnce ayar: bütün parçada aynı fazda kalan tempo aranır; faz vuruşun yerini verir.
   4. Ölçü başı: dört olası yerden basın en çok vurduğu.

   Sabit tempolu müzik varsayılır. `confidence` (0..1) zarfın tek tempoda ne kadar aynı
   fazda kaldığı: canlı çalınmış ya da vuruşsuz parçada düşer. */
(function () {
  const RATE = 12000; // örnek/sn, mono
  const HOP = 120; // 10 ms
  const FPS = RATE / HOP;
  const MIN_BPM = 60;
  const MAX_BPM = 180;
  const WEAK = 0.12;

  /* Akış hâlinde zarf: push(Float32 örnekler), sonunda finish() → { all, low }. */
  function createEnvelope() {
    const kLow = 1 - Math.exp((-2 * Math.PI * 160) / RATE);
    const kMid = 1 - Math.exp((-2 * Math.PI * 1800) / RATE);
    let lp1 = 0, lp2 = 0, md = 0, n = 0;
    const e = [0, 0, 0];
    let prev = null;
    const all = [];
    const low = [];
    return {
      push(v) {
        lp1 += (v - lp1) * kLow;
        lp2 += (lp1 - lp2) * kLow;
        md += (v - md) * kMid;
        const m = md - lp2, h = v - md;
        e[0] += lp2 * lp2; e[1] += m * m; e[2] += h * h;
        if (++n < HOP) return;
        n = 0;
        const now = e.map((x) => Math.log1p(Math.sqrt(x / HOP) * 200));
        e[0] = e[1] = e[2] = 0;
        const d = prev ? now.map((x, i) => Math.max(0, x - prev[i])) : [0, 0, 0];
        prev = now;
        all.push(d[0] * 1.2 + d[1] + d[2] * 0.8);
        low.push(d[0]);
      },
      finish: () => ({ all: Float32Array.from(all), low: Float32Array.from(low) }),
    };
  }

  // Yerel ortalama düşülür (1 sn): yüksek bölüm alçak bölümü ezmesin
  function detrend(x) {
    const w = Math.round(FPS / 2);
    const out = new Float32Array(x.length);
    let sum = 0, a = 0, b = 0;
    for (let i = 0; i < x.length; i++) {
      while (b < Math.min(x.length, i + w)) sum += x[b++];
      while (a < i - w) sum -= x[a++];
      out[i] = Math.max(0, x[i] - (sum / Math.max(1, b - a)) * 1.2);
    }
    return out;
  }

  // f Hz'teki karmaşık bileşen, [from, to) kareleri
  function comp(x, f, from, to) {
    const w = (2 * Math.PI * f) / FPS;
    const cs = Math.cos(w), sn = Math.sin(w);
    let c = Math.cos(w * from), s = Math.sin(w * from);
    let re = 0, im = 0;
    for (let i = from; i < to; i++) {
      if (x[i]) { re += x[i] * c; im -= x[i] * s; }
      const t = c * cs - s * sn;
      s = s * cs + c * sn;
      c = t;
    }
    return [re, im];
  }
  const mag = (v) => Math.hypot(v[0], v[1]);

  /* env: { all, low } → { bpm, beat (ilk vuruş, sn), downbeat (ilk ölçü başı, sn), confidence } ya da null */
  function detect(env) {
    const x = detrend(env.all);
    const N = x.length;
    let total = 0;
    for (const v of x) total += v;
    if (N < FPS * 6 || !(total > 1e-3)) return null;

    // Kaba tempo
    const seg = Math.min(N, Math.round(FPS * 12));
    const count = Math.max(1, Math.min(24, Math.floor(N / seg)));
    const steps = [];
    for (let b = MIN_BPM; b <= MAX_BPM; b += 0.5) steps.push(b);
    const score = new Float64Array(steps.length);
    for (let k = 0; k < count; k++) {
      const from = count > 1 ? Math.floor(((N - seg) * k) / (count - 1)) : 0;
      let en = 0;
      for (let i = from; i < from + seg; i++) en += x[i];
      if (!(en > total * 0.02 / count)) continue;
      steps.forEach((b, i) => {
        const f = b / 60;
        score[i] += (mag(comp(x, f, from, from + seg)) + 0.6 * mag(comp(x, f * 2, from, from + seg)) + 0.3 * mag(comp(x, f * 4, from, from + seg))) / en;
      });
    }
    let bi = 0, bv = -1;
    steps.forEach((b, i) => {
      // Aynı ritim 70 ya da 140 okunabilir: ortadaki tempolar biraz öne alınır
      const v = score[i] * Math.exp(-0.5 * Math.pow(Math.log2(b / 112) / 0.6, 2));
      if (v > bv) { bv = v; bi = i; }
    });

    // İnce ayar: önce yarım, sonra bütün parçada aynı faz
    let bpm = steps[bi];
    let span = 0.6;
    for (let len = Math.min(N, Math.round(FPS * 24)); ; len = Math.min(N, len * 2)) {
      const from = Math.floor((N - len) / 2);
      const step = Math.max(0.0005, (60 * FPS) / len / 12);
      let best = bpm, m = -1;
      for (let b = bpm - span; b <= bpm + span; b += step) {
        const v = mag(comp(x, b / 60, from, from + len)) + 0.6 * mag(comp(x, b / 30, from, from + len));
        if (v > m) { m = v; best = b; }
      }
      bpm = best;
      span = step * 6;
      if (len === N) break;
    }
    // Tam sayıya çok yakınsa odur: stüdyo müziği neredeyse hep tam tempoda
    if (Math.abs(bpm - Math.round(bpm)) < Math.max(0.02, (60 * 0.02) / (N / FPS))) bpm = Math.round(bpm);

    // Faz: vuruş tarağının en çok topladığı yer
    const P = (60 / bpm) * FPS;
    const comb = (sig, off, every) => {
      let s = 0;
      for (let t = off; t < N - 1; t += every) { const i = Math.floor(t); s += sig[i] + (sig[i + 1] - sig[i]) * (t - i); }
      return s;
    };
    let off = 0, om = -1;
    for (let o = 0; o < P; o += 0.25) {
      const v = comb(x, o, P);
      if (v > om) { om = v; off = o; }
    }
    let down = 0, dm = -1;
    for (let k = 0; k < 4; k++) {
      const v = comb(env.low, off + k * P, P * 4);
      if (v > dm * 1.02) { dm = v; down = k; }
    }
    const c = mag(comp(x, bpm / 60, 0, N)) / total;
    const c2 = mag(comp(x, bpm / 30, 0, N)) / total;
    const sec = (fr) => Math.max(0, fr / FPS); // kare i, i·10 ms'de başlayan artış
    return {
      bpm: Math.round(bpm * 1000) / 1000,
      beat: Math.round(sec(off) * 10000) / 10000,
      downbeat: Math.round(sec(off + down * P) * 10000) / 10000,
      confidence: Math.round(Math.min(1, Math.max(c, c2 * 0.9)) * 1000) / 1000,
    };
  }

  const api = { RATE, FPS, WEAK, createEnvelope, detect };
  if (typeof window !== 'undefined') window.SVBeatGrid = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
