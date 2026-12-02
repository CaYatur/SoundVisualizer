/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Görselleştirici modlarının dördüncü bölümü: çizilen yol boyunca tayf ve müzik
   videosu tarzları.

   Sözleşme diğer modlarla aynı:
     new Mode(canvas) -> draw(audio, cfg, t, dt) -> resize() -> dispose()

   Ortak yardımcılar generative.js'ten (window.SVGenUtil) ve yol geometrisi
   shared/path-shapes.js'ten (window.SVPathShapes); bu dosya ikisinden SONRA yüklenmeli.
   Rastgelelik yalnız tohumlu üreteçten; zaman çizim saatinden (t, dt): çevrimdışı dışa
   aktarım kare kare tekrarlanabilir. Kare başına dizi ayrılmaz; tuval saydam kalır. */
(function () {
  const G = window.SVGenUtil;
  const { tone, rgba } = G;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const sensOf = (v) => v.sensitivity || 1;

  function follow(self, bars, n, sens, dt, fall) {
    if (!self.lv || self.lv.length !== n) self.lv = new Float32Array(n);
    const lv = self.lv;
    const k = Math.min(1, (dt || 0.016) * (fall || 9));
    for (let i = 0; i < n; i++) {
      const x = clamp(bars[i] * sens, 0, 1.3);
      lv[i] = x > lv[i] ? x : lv[i] + (x - lv[i]) * k;
    }
    return lv;
  }

  // ==========================================================================
  // ÇİZİM YOLU — kullanıcının çizdiği (ya da hazır) şeklin dışında, içinde ya
  // da iki yanında barlar, noktalar, dikenler veya dalga
  // ==========================================================================
  // Yön çarpanları: dış +1, iç -1 (iç kısa: şeklin ortasında çakışmasın); iki yan ikisi
  const SIDES = { out: [1], in: [-0.8], both: [1, -0.7] };
  const ELEMENTS = { bars: 1, dots: 1, spikes: 1, wave: 1 };
  class PathViz {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.n = 0;
      this.layoutBounds = null;
    }
    resize() {}
    _alloc(n) {
      if (this.n === n) return;
      this.n = n;
      this.s = {
        x: new Float32Array(n), y: new Float32Array(n),
        nx: new Float32Array(n), ny: new Float32Array(n),
        tx: new Float32Array(n), ty: new Float32Array(n),
      };
      this.len = new Float32Array(n);
      this._a = this._a || new Float32Array(4);
      this._b = this._b || new Float32Array(4);
    }
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      this.layoutBounds = null;
      const PS = window.SVPathShapes;
      if (!PS || !(W > 0 && H > 0)) return;

      const n = clamp(v.barCount | 0, 16, 160);
      this._alloc(n);
      const path = PS.resolve(v);
      const smooth = num(v.pathSmooth, 0);
      if (!(PS.sample(path, n, this.s, smooth) > 0)) return;

      // Tayf: kapalı yolda iki yöne aynalı (başlangıç köşesinde dikiş görünmez)
      const mirror = v.pathMirror !== false && path.closed;
      const bands = mirror ? Math.ceil(n / 2) : n;
      const lv = follow(this, audio.getBars(bands, v.minFreq, v.maxFreq, v.spectrum), bands, sensOf(v), dt, 8);

      const minDim = Math.min(W, H);
      const bass = clamp(num(audio.bass, 0), 0, 1.5);
      const pulse = 1 + bass * clamp(num(v.pathPulse, 0.15), 0, 1);
      const S = minDim * clamp(num(v.pathSize, 0.55), 0.05, 2) * pulse;
      const cx = W * num(v.pathX, 0.5);
      const cy = H * num(v.pathY, 0.5);
      const ang = ((num(v.pathRotate, 0) + num(v.pathSpin, 0) * (Number.isFinite(t) ? t : 0)) * Math.PI) / 180;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dirs = Object.prototype.hasOwnProperty.call(SIDES, v.pathSide) ? SIDES[v.pathSide] : SIDES.out;
      const el = Object.prototype.hasOwnProperty.call(ELEMENTS, v.pathElement) ? v.pathElement : 'bars';
      const reach = S * 0.42 * clamp(num(v.pathLength, 0.5), 0.05, 1.5);
      const sx = this.s.x, sy = this.s.y, nx = this.s.nx, ny = this.s.ny;
      const len = this.len;
      for (let i = 0; i < n; i++) {
        const b = mirror ? Math.min(i, n - 1 - i) : i;
        len[i] = (0.03 + lv[Math.min(b, bands - 1)]) * reach;
      }
      // Birim kutu → piksel (dönüş merkez çevresinde); normal yalnız döner
      const P = (i, off, out) => {
        const ux = sx[i];
        const uy = sy[i];
        const rx = (ux * ca - uy * sa) * S;
        const ry = (ux * sa + uy * ca) * S;
        const ox = nx[i] * ca - ny[i] * sa;
        const oy = nx[i] * sa + ny[i] * ca;
        out[0] = cx + rx + ox * off;
        out[1] = cy + ry + oy * off;
        out[2] = ox;
        out[3] = oy;
      };
      const a = this._a;
      const bq = this._b;
      const totalPx = this._perim(path, S);
      const spacing = totalPx / n;
      const gap = clamp(v.gap == null ? 0.36 : v.gap, 0, 0.9);
      const half = Math.max(0.5, spacing * (1 - gap) * 0.5);

      // Yolun kendisi (ince çizgi)
      const outline = clamp(num(v.pathOutline, 0.6), 0, 1);
      if (outline > 0) {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          P(i, 0, a);
          if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
        }
        if (path.closed) ctx.closePath();
        ctx.lineWidth = Math.max(1, minDim * 0.004);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = rgba(tone(v, cfg, 0.5, t), outline);
        ctx.stroke();
      }

      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const grow = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };

      for (const dir of dirs) {
        if (el === 'wave') {
          // Uçlardan geçen eğri; yol ile arası saydam dolgu
          ctx.beginPath();
          for (let i = 0; i < n; i++) {
            P(i, len[i] * dir, a);
            grow(a[0], a[1]);
            if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
          }
          if (path.closed) ctx.closePath();
          const col = tone(v, cfg, dir > 0 ? 0.2 : 0.8, t);
          ctx.lineWidth = Math.max(1.5, num(v.lineWidth, 3) * (minDim / 720));
          ctx.strokeStyle = rgba(col, 0.95);
          ctx.stroke();
          /* Dolgu yalnız yol ile eğri arasındaki şeritte: eğriye yolu ters yönde ekleyip
             evenodd. Eskiden kapalı yolun iç dalgası şeklin bütün içini boyuyordu. */
          if (path.closed) {
            P(n - 1, 0, a);
            ctx.moveTo(a[0], a[1]);
            for (let i = n - 2; i >= 0; i--) { P(i, 0, a); ctx.lineTo(a[0], a[1]); }
            ctx.closePath();
          } else {
            for (let i = n - 1; i >= 0; i--) { P(i, 0, a); ctx.lineTo(a[0], a[1]); }
          }
          ctx.fillStyle = rgba(col, 0.2);
          ctx.fill('evenodd');
          continue;
        }
        for (let i = 0; i < n; i++) {
          const L = len[i] * dir;
          P(i, 0, a);
          P(i, L, bq);
          grow(bq[0], bq[1]);
          const col = tone(v, cfg, i / Math.max(1, n - 1), t);
          // Yola teğet yön (normalin dik)
          const tx = -a[3];
          const ty = a[2];
          ctx.fillStyle = rgba(col, 0.92);
          ctx.beginPath();
          if (el === 'bars') {
            ctx.moveTo(a[0] + tx * half, a[1] + ty * half);
            ctx.lineTo(bq[0] + tx * half, bq[1] + ty * half);
            ctx.lineTo(bq[0] - tx * half, bq[1] - ty * half);
            ctx.lineTo(a[0] - tx * half, a[1] - ty * half);
          } else if (el === 'spikes') {
            ctx.moveTo(a[0] + tx * half, a[1] + ty * half);
            ctx.lineTo(bq[0], bq[1]);
            ctx.lineTo(a[0] - tx * half, a[1] - ty * half);
          } else {
            ctx.arc(bq[0], bq[1], Math.max(minDim * 0.004, half * 0.9), 0, Math.PI * 2);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      // Düzen editörünün kutusu: yolun kendisi ve en uzak bar ucu
      for (let i = 0; i < n; i++) { P(i, 0, a); grow(a[0], a[1]); }
      if (x1 > x0 && y1 > y0) this.layoutBounds = { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H };
      this.glow.apply(this.canvas, v.glow, 0.8);
    }
    // Yolun piksel uzunluğu (bar genişliği için); nokta sayısı küçük, ayırma yok
    _perim(path, S) {
      const pts = path.points;
      const segs = path.closed ? pts.length : pts.length - 1;
      let L = 0;
      for (let s = 0; s < segs; s++) {
        const p = pts[s];
        const q = pts[(s + 1) % pts.length];
        L += Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      return L * S;
    }
    dispose() { this.lv = null; this.s = null; this.len = null; this.n = 0; }
  }

  // ==========================================================================
  // IŞIK ŞERİTLERİ — karanlıkta dikey ışık şeritleri; her şerit bir bant, vuruşta
  // rastgele şeritler beyaz parlar, kenarlarda renk kayması (RGB ayrışması)
  // ==========================================================================
  class LightStrips {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.onset = G.onset(0.12);
      this.rand = G.rng(0x51a7);
      this.n = 0;
    }
    resize() {}
    _alloc(n) {
      if (this.n === n) return;
      this.n = n;
      const r = G.rng(0x2b19 + n);
      this.pos = new Float32Array(n); // 0..1 yatay
      this.wid = new Float32Array(n); // şerit genişliği, çerçeve oranı
      this.band = new Uint8Array(n);
      this.flash = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        this.pos[i] = 0.06 + r() * 0.88;
        this.wid[i] = 0.002 + Math.pow(r(), 2.2) * 0.016;
        this.band[i] = Math.floor(r() * 24);
      }
    }
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      const n = clamp(Math.round((v.barCount | 0) / 2), 12, 80);
      this._alloc(n);
      const step = Math.min(0.05, dt || 0.016);
      const lv = follow(this, audio.getBars(24, v.minFreq, v.maxFreq, v.spectrum), 24, sensOf(v), dt, 14);
      const hit = this.onset.push(num(audio.bass, 0) * sensOf(v), step);
      if (hit) {
        // Vuruşta şeritlerin üçte biri parlar
        for (let i = 0; i < n; i++) if (this.rand() < 0.34) this.flash[i] = 1;
      }
      const decay = Math.exp(-step * 7);
      const top = H * 0.16;
      const hgt = H * 0.68;
      const split = Math.max(1, W * 0.0025) * (0.4 + num(audio.level, 0) * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        this.flash[i] *= decay;
        const e = clamp(lv[this.band[i]] * 0.85 + this.flash[i], 0, 1.2);
        if (e < 0.02) continue;
        const x = this.pos[i] * W;
        const w = Math.max(1, this.wid[i] * W * (0.6 + e));
        const col = tone(v, cfg, this.pos[i], t);
        const white = clamp(this.flash[i], 0, 1);
        // Üç kanal ayrı kaydırılır: kenarlarda kırmızı/mavi saçak
        ctx.fillStyle = 'rgba(255,40,40,' + (e * 0.5) + ')';
        ctx.fillRect(x - split - w / 2, top, w, hgt);
        ctx.fillStyle = 'rgba(40,120,255,' + (e * 0.5) + ')';
        ctx.fillRect(x + split - w / 2, top, w, hgt);
        const mix = (k) => Math.round(col[k] + (255 - col[k]) * (0.35 + white * 0.65));
        ctx.fillStyle = 'rgba(' + mix(0) + ',' + mix(1) + ',' + mix(2) + ',' + Math.min(1, e) + ')';
        ctx.fillRect(x - w / 2, top, w, hgt);
      }
      ctx.globalCompositeOperation = 'source-over';
      this.layoutBounds = { x: 0.04, y: top / H, w: 0.92, h: hgt / H };
      this.glow.apply(this.canvas, v.glow, 1);
    }
    dispose() { this.lv = null; this.n = 0; }
  }

  // ==========================================================================
  // NEON TÜNEL — öne doğru akan çokgen halkalar; kenarlar sesle titrer
  // ==========================================================================
  class NeonTunnel {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.noise = G.makeNoise(0x77c1);
      this.z = 0;
      this.R = 14;
      this.rot = new Float32Array(this.R);
      const r = G.rng(0x4e11);
      for (let i = 0; i < this.R; i++) this.rot[i] = r() * Math.PI * 2;
    }
    resize() {}
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      const step = Math.min(0.05, dt || 0.016);
      const sens = sensOf(v);
      const bass = clamp(num(audio.bass, 0) * sens, 0, 1.5);
      const treble = clamp(num(audio.treble, 0) * sens, 0, 1.5);
      const sides = clamp(Math.round(num(v.tunnelSides, 6)), 3, 12);
      this.z = (this.z + step * (0.35 + bass * 1.6)) % 1;
      const cx = W / 2;
      const cy = H / 2;
      const maxR = Math.hypot(W, H) * 0.62;
      const lw = Math.max(1, num(v.lineWidth, 3) * (Math.min(W, H) / 720));
      const seg = 7; // kenar başına titreyen ara nokta
      for (let k = this.R - 1; k >= 0; k--) {
        // Halkanın derinliği: 0 (uzak) → 1 (yakın)
        const d = (k / this.R + this.z) % 1;
        const r = maxR * Math.pow(d, 2.2) + 6;
        const fade = d < 0.12 ? d / 0.12 : 1;
        const col = tone(v, cfg, (k / this.R + t * 0.05) % 1, t);
        const jag = (0.012 + treble * 0.06) * r;
        const rot = this.rot[k] + t * 0.15 * (k & 1 ? 1 : -1);
        ctx.beginPath();
        for (let s = 0; s < sides; s++) {
          const a0 = rot + (s / sides) * Math.PI * 2;
          const a1 = rot + ((s + 1) / sides) * Math.PI * 2;
          const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
          const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
          for (let j = 0; j < seg; j++) {
            const u = j / seg;
            const nz = j === 0 ? 0 : this.noise(s * 3.1 + j * 0.9, k * 7.3 + t * 6) * jag;
            const px = x0 + (x1 - x0) * u + Math.cos(a0 + Math.PI / sides) * nz;
            const py = y0 + (y1 - y0) * u + Math.sin(a0 + Math.PI / sides) * nz;
            if (s === 0 && j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
        }
        ctx.closePath();
        ctx.lineJoin = 'miter';
        ctx.lineWidth = lw * (0.4 + d * 3.2) * (1 + bass * 0.6);
        ctx.strokeStyle = rgba(col, 0.9 * fade);
        ctx.stroke();
      }
      this.layoutBounds = null;
      this.glow.apply(this.canvas, v.glow, 1);
    }
    dispose() {}
  }

  // ==========================================================================
  // DİKEN TACI — ortada halka, çevresinde bantlara göre uzayan kavisli bıçaklar;
  // ortaya logo katmanı konabilir (halkanın içi boş)
  // ==========================================================================
  class SpikeCrown {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.layoutBounds = null;
    }
    resize() {}
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      const blades = clamp(Math.round((v.barCount | 0) / 4), 6, 40);
      const half = Math.ceil(blades / 2);
      const lv = follow(this, audio.getBars(half, v.minFreq, v.maxFreq, v.spectrum), half, sensOf(v), dt, 7);
      const m = Math.min(W, H);
      const bass = clamp(num(audio.bass, 0) * sensOf(v), 0, 1.5);
      const R = m * 0.2 * (1 + bass * 0.12);
      const cx = W / 2;
      const cy = H / 2;
      const curve = clamp(v.thickness == null ? 0.42 : v.thickness, 0.1, 1);
      const spin = t * 0.08;
      // Halka
      ctx.lineWidth = Math.max(2, m * 0.012);
      ctx.strokeStyle = rgba(tone(v, cfg, 0.5, t), 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < blades; i++) {
        const b = Math.min(i, blades - 1 - i); // iki yana aynalı: tepe bas
        const e = lv[Math.min(b, half - 1)];
        const a = spin - Math.PI / 2 + (i / blades) * Math.PI * 2;
        const L = m * (0.04 + e * 0.3);
        const w = (Math.PI * 2 * R) / blades * 0.36;
        const ca = Math.cos(a), sa = Math.sin(a);
        const bx = cx + ca * (R + ctx.lineWidth * 0.5);
        const by = cy + sa * (R + ctx.lineWidth * 0.5);
        // Uç, yana kavis (bıçak)
        const tipx = bx + ca * L - sa * L * curve * 0.55;
        const tipy = by + sa * L + ca * L * curve * 0.55;
        const col = tone(v, cfg, i / blades, t);
        ctx.fillStyle = rgba(col, 0.95);
        ctx.beginPath();
        ctx.moveTo(bx - sa * w, by + ca * w);
        ctx.quadraticCurveTo(bx + ca * L * 0.6 - sa * w * 0.2, by + sa * L * 0.6 + ca * w * 0.2, tipx, tipy);
        ctx.quadraticCurveTo(bx + ca * L * 0.45 + sa * w * 0.9, by + sa * L * 0.45 - ca * w * 0.9, bx + sa * w, by - ca * w);
        ctx.closePath();
        ctx.fill();
      }
      const ext = (R + m * 0.4) / 1;
      this.layoutBounds = { x: (cx - ext) / W, y: Math.max(0, (cy - ext) / H), w: (2 * ext) / W, h: Math.min(1, (2 * ext) / H) };
      this.glow.apply(this.canvas, v.glow, 0.9);
    }
    dispose() { this.lv = null; }
  }

  // ==========================================================================
  // IŞIKLI DAMLALAR — birleşen renkli damlalar, ışık ve parlama ile üç boyutlu
  // görünür (düşük çözünürlüklü alanda gölgelenip yumuşak büyütülür)
  // ==========================================================================
  class LitBlobs {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.noise = G.makeNoise(0x3d07);
      this.K = 7;
      this.fw = 0;
      this.fh = 0;
      this.off = null;
      this.bx = new Float32Array(this.K);
      this.by = new Float32Array(this.K);
      this.br = new Float32Array(this.K);
      this.cols = new Float32Array(this.K * 3);
      this.layoutBounds = null;
    }
    resize() {}
    _surface(W, H) {
      const fw = Math.max(64, Math.min(320, Math.round(W / 4)));
      const fh = Math.max(36, Math.round((fw * H) / W));
      if (fw === this.fw && fh === this.fh && this.off) return;
      this.fw = fw;
      this.fh = fh;
      const doc = typeof document !== 'undefined' ? document : null;
      this.off = doc ? doc.createElement('canvas') : null;
      if (!this.off) return;
      this.off.width = fw;
      this.off.height = fh;
      this.octx = this.off.getContext('2d');
      this.img = this.octx.createImageData(fw, fh);
      this.field = new Float32Array(fw * fh);
    }
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      this._surface(W, H);
      if (!this.off) return;
      const fw = this.fw, fh = this.fh, K = this.K;
      const lv = follow(this, audio.getBars(K, v.minFreq, v.maxFreq, v.spectrum), K, sensOf(v), dt, 6);
      const asp = fw / fh;
      // Damlalar ortada, gürültüyle gezinir; boyu kendi bandıyla şişer
      for (let k = 0; k < K; k++) {
        const nx = this.noise(k * 1.7, t * 0.18);
        const ny = this.noise(k * 2.3 + 40, t * 0.16);
        // Her damlanın kendi yörünge merkezi (tohumlu): hepsi tek topa toplanmasın
        const ox = Math.cos(k * 2.399) * 0.17;
        const oy = Math.sin(k * 2.399) * 0.13;
        this.bx[k] = 0.5 + ox + nx * 0.3;
        this.by[k] = 0.48 + oy + ny * 0.22;
        this.br[k] = 0.06 + lv[k] * 0.07;
        const c = tone(v, cfg, k / K, t);
        this.cols[k * 3] = c[0]; this.cols[k * 3 + 1] = c[1]; this.cols[k * 3 + 2] = c[2];
      }
      const f = this.field;
      for (let y = 0; y < fh; y++) {
        const uy = y / fh;
        for (let x = 0; x < fw; x++) {
          const ux = (x / fw) * asp;
          let s = 0;
          for (let k = 0; k < K; k++) {
            const dx = ux - this.bx[k] * asp;
            const dy = uy - this.by[k];
            s += (this.br[k] * this.br[k]) / (dx * dx + dy * dy + 1e-5);
          }
          f[y * fw + x] = s;
        }
      }
      const d = this.img.data;
      // Işık sol üstten; yüzey eğimi alan türevinden
      const lx = -0.45, ly = -0.6, lz = 0.66;
      for (let y = 0; y < fh; y++) {
        for (let x = 0; x < fw; x++) {
          const i = y * fw + x;
          const s = f[i];
          const o = i * 4;
          // Kenar yumuşak: eşiğin biraz altından başlayıp açılır (tırtık görünmesin)
          if (s < 0.8) { d[o + 3] = 0; continue; }
          /* Yükseklik 1 - 1/alan: kenarda 0, merkezde 1'e yaklaşan yumuşak kubbe. Alanın
             kendisinin türevi merkezde sonsuza gidip yön değiştiriyor, damlanın ortası
             kararıyordu. */
          const hh = (q) => 1 - 1 / Math.max(q, 0.05);
          const gx = hh(f[i + (x < fw - 1 ? 1 : 0)]) - hh(f[i - (x > 0 ? 1 : 0)]);
          const gy = hh(f[i + (y < fh - 1 ? fw : 0)]) - hh(f[i - (y > 0 ? fw : 0)]);
          let nz = 0.22;
          const len = Math.hypot(gx, gy, nz);
          const nxx = -gx / len, nyy = -gy / len;
          nz /= len;
          const dif = Math.max(0, nxx * lx + nyy * ly + nz * lz);
          const hx = lx, hy = ly, hz = lz + 1;
          const hl = Math.hypot(hx, hy, hz);
          const spec = Math.pow(Math.max(0, (nxx * hx + nyy * hy + nz * hz) / hl), 24);
          // Renk: en yakın (en büyük katkı) damlanın rengi, komşularla karışık
          const ux = (x / fw) * asp, uy = y / fh;
          let r = 0, g = 0, b = 0, wsum = 0;
          for (let k = 0; k < K; k++) {
            const dx = ux - this.bx[k] * asp, dy = uy - this.by[k];
            const w = Math.pow((this.br[k] * this.br[k]) / (dx * dx + dy * dy + 1e-5), 2);
            r += this.cols[k * 3] * w; g += this.cols[k * 3 + 1] * w; b += this.cols[k * 3 + 2] * w;
            wsum += w;
          }
          const sh = 0.35 + dif * 0.75;
          d[o] = clamp(r / wsum * sh + spec * 255, 0, 255);
          d[o + 1] = clamp(g / wsum * sh + spec * 255, 0, 255);
          d[o + 2] = clamp(b / wsum * sh + spec * 255, 0, 255);
          d[o + 3] = clamp((s - 0.8) * 1100, 0, 255);
        }
      }
      this.octx.putImageData(this.img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, 0, 0, W, H);
      this.glow.apply(this.canvas, v.glow, 0.6);
    }
    dispose() { this.off = null; this.field = null; this.img = null; this.lv = null; }
  }

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, {
    pathviz: PathViz,
    lightstrips: LightStrips,
    neontunnel: NeonTunnel,
    spikecrown: SpikeCrown,
    litblobs: LitBlobs,
  });
})();
