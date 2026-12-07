/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* LOGO TOPU — kenarı seçilen ses aralığıyla yumuşakça kabaran halka, arkasında geciken
   yankı katmanları, içinde disk ve isteğe bağlı görsel (logo, kapak ya da boş).

   Çevre iki yana aynalı: bant değerleri `orbRotate` yönünden başlayıp iki taraftan karşı
   uca gider, ara açılarda yumuşak eğriyle birleşir. Yankılar birbirini süzerek izler
   (zaman sabiti), o yüzden kare hızından bağımsız; rastgelelik yok, dışa aktarım aynı.

   Ortadaki görseli yığın verir (layers.js _centerPicture): katmanın settings.logo'su. */
(function () {
  const G = window.SVGenUtil;
  const { tone, rgba } = G;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => (v == null || !Number.isFinite(Number(v)) ? d : Number(v));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const STEPS = 128; // yarım çevredeki örnek

  // Tepki aralıkları (Hz); 'range' katmanın Tayf Ölçümü aralığı
  const BANDS = { bass: [30, 260], mid: [250, 2200], treble: [2500, 12000] };
  // İçten dışa yankı renkleri
  const RAINBOW = [[255, 214, 64], [255, 58, 78], [214, 62, 255], [62, 96, 255], [28, 200, 140]];
  const ECHO = { rainbow: 1, theme: 1, dark: 1, none: 1 };
  const hex = (s, d) => {
    const c = window.SV.hexToRgb01(/^#[0-9a-f]{6}$/i.test(String(s)) ? s : d);
    return [Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255)];
  };

  /* Yarım çevrede s (0..1) noktasının kabarması. Her bant bir tepe, komşu iki bandın arası
     vadi; düğümlerden kübik (Catmull-Rom) eğri geçer. Uçlarda dizi yansır: aynalı yarı ile
     birleşme yerinde kırık olmaz. */
  const VALLEY = 0.3; // vadinin komşu tepelere oranı
  function knot(a, n, j) {
    if (j < 0) j = -j;
    if (j > 2 * n) j = 4 * n - j;
    if (j & 1) return a[(j - 1) >> 1];
    const r = j >> 1;
    return (a[r > 0 ? r - 1 : 0] + a[r < n ? r : n - 1]) * 0.5 * VALLEY;
  }
  function bulge(a, n, s) {
    const x = s * 2 * n;
    const i = Math.min(2 * n - 1, Math.floor(x));
    const f = x - i;
    const p0 = knot(a, n, i - 1), p1 = knot(a, n, i), p2 = knot(a, n, i + 1), p3 = knot(a, n, i + 2);
    const y = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
    return y > 0 ? y : 0;
  }

  class LogoOrb {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.layoutBounds = null;
      this.center = null; // { source, width, height, cover } — yığın her kare verir
      this.n = 0;
      this.k = -1;
      this.kick = 0;
    }
    resize() {}
    _alloc(n, k) {
      if (this.n !== n) {
        this.n = n;
        this.raw = new Float32Array(n);
        this.lv = new Float32Array(n);
        this.lo = new Float32Array(n).fill(-1); // bandın son tabanı (-1: henüz yok)
        this.hi = new Float32Array(n); // ve son tepesi
        this.k = -1;
      }
      if (this.k !== k) {
        this.k = k;
        this.echo = [];
        for (let i = 0; i < k; i++) this.echo.push(new Float32Array(n));
      }
    }
    /* Katmanın tayf ölçümü, komşu ortalaması kapalı: tepeleri eritiyor, eğri zaten yumuşak */
    _spectrum(sp) {
      if (this._spSrc !== sp || !this._sp) { this._spSrc = sp; this._sp = Object.assign({}, sp, { smooth: 0 }); }
      return this._sp;
    }
    /* Kabaran dış kenar + içte delik (evenodd): disk saydamsa arkadaki sahne görünür. */
    _ring(a, gain, cx, cy, R, reach, hole, rot) {
      const ctx = this.ctx;
      ctx.beginPath();
      for (let i = 0; i < STEPS * 2; i++) {
        const s = i <= STEPS ? i / STEPS : 2 - i / STEPS;
        const th = rot + (i / STEPS) * Math.PI;
        const r = R + bulge(a, this.n, s) * reach * gain;
        const x = cx + Math.cos(th) * r;
        const y = cy + Math.sin(th) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if (hole > 0) {
        ctx.moveTo(cx + hole, cy);
        ctx.arc(cx, cy, hole, 0, TAU);
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      this.layoutBounds = null;
      if (!(W > 0 && H > 0)) return;
      const step = clamp(num(dt, 0.016), 0, 0.1);
      const sens = v.sensitivity || 1;
      const n = clamp(Math.round(num(v.orbPeaks, 4)), 2, 24);
      const style = has(ECHO, v.orbEcho) ? v.orbEcho : 'rainbow';
      const k = style === 'none' ? 0 : clamp(Math.round(num(v.orbEchoes, 5)), 0, 8);
      this._alloc(n, k);

      /* Dar bir aralıkta komşu bantlar hep benzer değerde (FFT kutuları geniş). Her bant kendi
         son birkaç saniyesinin taban-tepe aralığına göre ölçeklenir: hangi bant kendi ölçüsünde
         yükseldiyse orası kabarır. En dar aralık sınırı sessizlikte gürültüyü büyütmez. */
      const range = has(BANDS, v.orbBand) ? BANDS[v.orbBand] : v.orbBand === 'range' ? null : BANDS.bass;
      const bars = audio.getBars(n, range ? range[0] : num(v.minFreq, 20), range ? range[1] : num(v.maxFreq, 20000), this._spectrum(v.spectrum));
      let top = 1e-6;
      let sum = 0;
      const settle = 1 - Math.exp(-step / 2.5);
      for (let i = 0; i < n; i++) {
        const b = clamp(num(bars[i], 0), 0, 1.4);
        if (this.lo[i] < 0) { this.lo[i] = b; this.hi[i] = b; }
        this.lo[i] = b < this.lo[i] ? b : this.lo[i] + (b - this.lo[i]) * settle;
        this.hi[i] = b > this.hi[i] ? b : this.hi[i] + (b - this.hi[i]) * settle;
        const span = Math.max(0.1, this.hi[i] - this.lo[i]);
        // Başlangıç yönündeki tepeler uzaktakilerden büyük
        const x = clamp(((b - this.lo[i]) / span) * (0.35 + b) * 1.5 * sens, 0, 1.4) * (1 - 0.45 * (i / (n - 1)));
        this.raw[i] = x;
        sum += x;
        if (x > top) top = x;
      }
      const sharp = clamp(num(v.orbSharp, 3), 1, 4);
      const up = 1 - Math.exp(-step / 0.018);
      const down = 1 - Math.exp(-step / 0.11);
      for (let i = 0; i < n; i++) {
        // En güçlü bant tam boyda, ötekiler ona oranla söner: az sayıda belirgin tepe
        const x = this.raw[i] * Math.pow(this.raw[i] / top, sharp);
        this.lv[i] += (x - this.lv[i]) * (x > this.lv[i] ? up : down);
      }
      const mean = sum / n;
      this.kick += (mean - this.kick) * (mean > this.kick ? up : down);
      // Her yankı kendinden öncekini gecikmeyle izler
      const lag = 1 - Math.exp(-step / (style === 'dark' ? 0.07 : 0.03));
      for (let e = 0; e < k; e++) {
        const src = e ? this.echo[e - 1] : this.lv;
        const dst = this.echo[e];
        for (let i = 0; i < n; i++) dst[i] += (src[i] - dst[i]) * lag;
      }

      const minDim = Math.min(W, H);
      const rest = (minDim * clamp(num(v.orbSize, 0.5), 0.05, 1.5)) / 2;
      const R = rest * (1 + this.kick * clamp(num(v.orbPulse, 0.12), 0, 1));
      const cx = W * num(v.orbX, 0.5);
      const cy = H * num(v.orbY, 0.5);
      // 0 derece: tepeler üstte başlar
      const rot = -Math.PI / 2 + ((num(v.orbRotate, 0) + num(v.orbSpin, 0) * num(t, 0)) * Math.PI) / 180;
      const reach = R * clamp(num(v.orbLength, 0.6), 0, 2);
      const inner = R * (1 - clamp(num(v.orbRing, 0.08), 0, 0.5));
      const fill = hex(v.orbFillColor, '#0a0a0c');
      const fillA = clamp(num(v.orbFillAlpha, 1), 0, 1);

      for (let e = k - 1; e >= 0; e--) {
        const f = k > 1 ? e / (k - 1) : 0;
        const col = style === 'dark' ? fill
          : style === 'rainbow' ? RAINBOW[Math.round(f * (RAINBOW.length - 1))]
            : tone(v, cfg, f * 0.9, t);
        ctx.fillStyle = rgba(col, style === 'dark' ? 0.75 : 1);
        this._ring(this.echo[e], 1 + (e + 1) * (style === 'dark' ? 0.12 : 0.07), cx, cy, R, reach, inner, rot);
      }
      ctx.fillStyle = rgba(hex(v.orbRingColor, '#ffffff'), 1);
      this._ring(this.lv, 1, cx, cy, R, reach, inner, rot);
      // Parlama diskten ve görselden önce: ikisi de temiz kalır
      this.glow.apply(this.canvas, v.glow, 0.7);

      if (fillA > 0) {
        ctx.fillStyle = rgba(fill, fillA);
        ctx.beginPath();
        ctx.arc(cx, cy, inner + 0.75, 0, TAU);
        ctx.fill();
      }
      this._picture(v, cx, cy, inner);
      this.layoutBounds = { x: (cx - rest) / W, y: (cy - rest) / H, w: (rest * 2) / W, h: (rest * 2) / H };
    }
    _picture(v, cx, cy, r) {
      const p = this.center;
      if (!p || !p.source || !(p.width > 0 && p.height > 0)) return;
      const ctx = this.ctx;
      // Logonun köşegeni diske sığar; albüm kapağı diski doldurur
      const s = p.cover ? (r * 2) / Math.min(p.width, p.height)
        : ((r * 2) / Math.hypot(p.width, p.height)) * clamp(num(v.orbLogoScale, 1), 0.2, 2);
      const w = p.width * s;
      const h = p.height * s;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(p.source, cx - w / 2, cy - h / 2, w, h);
      ctx.restore();
    }
    dispose() { this.center = null; this.echo = null; this.lv = null; this.raw = null; this.n = 0; this.k = -1; }
  }
  LogoOrb.bulge = bulge;

  window.SVModes = window.SVModes || {};
  window.SVModes.logoorb = LogoOrb;
})();
