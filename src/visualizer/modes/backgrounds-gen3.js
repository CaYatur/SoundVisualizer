/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Arkaplanların beşinci bölümü (#905): yazının ve logonun arkasında durabilecek sade zeminler
   (renk bulutu, ipek, kağıt, nokta deseni, şeritler) ile manzaralar (gün batımı, kum tepeleri,
   gece göğü).

   backgrounds.js ile aynı sözleşme:
     draw(ctx, audio, cfg, t, W, H, dt)  — verilen 2D bağlama çizer
     palette(cfg)                        — Dynamic Lighting için renk listesi

   Her arkaplanın kendi ayarları katalogda (shared/mode-catalog.js, `settings`), varsayılanları
   defaults.js'te. Buradaki mset() yedekleri o varsayılanlarla aynı olmak ZORUNDA;
   tests/mode-catalog.test.js karşılaştırıyor.

   Piksel başına hesaplayan zemin küçük bir tamponda çizip büyütür; kare başına tampon ya da
   dizi üretilmez. Rastgelelik tohumlu: dışa aktarım kare kare tekrarlanabilir. */
(function () {
  const U = window.SVBgUtil;
  const { rgba, lerpColor, gset, mset, rng, vignette, basePalette } = U;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const dark = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const css = (c, a) => rgba([c[0] | 0, c[1] | 0, c[2] | 0], a == null ? 1 : a);

  // ============================== RENK BULUTU ==============================
  // Yavaşça gezen büyük renk lekeleri: yumuşak, sade bir "mesh gradient" zemini
  class ColorCloud {
    constructor() {
      const r = rng(0xc10d);
      this.seed = [];
      for (let i = 0; i < 8; i++) this.seed.push([r() * TAU, r() * TAU, 0.4 + r() * 0.7, 0.4 + r() * 0.7]);
      this.buf = null;
      this.cols = [];
      this.px = new Float32Array(8);
      this.py = new Float32Array(8);
    }
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'colorcloud', { blobs: 5, size: 1, drift: 1, contrast: 1, bassPush: 1 });
      const w = 64;
      const h = Math.max(8, Math.round(64 * H / W));
      if (!this.buf || this.buf.height !== h) {
        this.buf = document.createElement('canvas');
        this.buf.width = w;
        this.buf.height = h;
        this.bctx = this.buf.getContext('2d');
        this.img = this.bctx.createImageData(w, h);
      }
      const n = clamp(Math.round(m.blobs), 2, 8);
      const T = t * g.speed * 0.22 * m.drift;
      const bass = audio.bass * g.react * m.bassPush;
      for (let i = 0; i < n; i++) {
        const s = this.seed[i];
        this.px[i] = 0.5 + 0.42 * Math.sin(T * s[2] + s[0]);
        this.py[i] = 0.5 + 0.42 * Math.cos(T * s[3] + s[1]);
        this.cols[i] = lerpColor(cfg, n === 1 ? 0.5 : i / (n - 1));
      }
      const d = this.img.data;
      const fall = 13 / (m.size * m.size * (1 + bass * 0.25));
      const lo = 0.5 - 0.5 * m.contrast;
      for (let y = 0; y < h; y++) {
        const fy = y / (h - 1);
        for (let x = 0; x < w; x++) {
          const fx = x / (w - 1);
          let r = 0; let gg = 0; let b = 0; let sum = 0;
          for (let i = 0; i < n; i++) {
            const dx = fx - this.px[i];
            const dy = fy - this.py[i];
            const wgt = Math.exp(-(dx * dx + dy * dy) * fall);
            const c = this.cols[i];
            r += c[0] * wgt; gg += c[1] * wgt; b += c[2] * wgt; sum += wgt;
          }
          // Ağırlıklı ortalama renk; parlaklık lekelerin yoğunluğundan
          const lum = clamp(lo + (1 - lo) * Math.min(1, sum * 0.9), 0.08, 1) / (sum || 1);
          const o = (y * w + x) * 4;
          d[o] = r * lum; d[o + 1] = gg * lum; d[o + 2] = b * lum; d[o + 3] = 255;
        }
      }
      this.bctx.putImageData(this.img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Parlaklık siyah zeminin üstünde saydamlıkla: 1'in üstü tam parlak
      ctx.fillStyle = 'rgb(0,0,0)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = clamp(g.bright, 0, 1);
      ctx.drawImage(this.buf, 0, 0, W, H);
      ctx.globalAlpha = 1;
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ================================= İPEK =================================
  // Üst üste binen, yavaşça dalgalanan kumaş kıvrımları; her kıvrım kendi gölgesiyle
  class Silk {
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'silk', { folds: 7, amplitude: 1, flow: 1, sheen: 0.6, bassPush: 1 });
      const n = clamp(Math.round(m.folds), 3, 14);
      const T = t * g.speed * 0.5 * m.flow;
      const bass = audio.bass * g.react * m.bassPush;
      ctx.fillStyle = css(dark(lerpColor(cfg, 0), 0.22 * g.bright));
      ctx.fillRect(0, 0, W, H);
      const amp = H * 0.09 * m.amplitude * (1 + bass * 0.35);
      const steps = 48;
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1);
        const y0 = H * (-0.05 + 1.15 * f);
        const col = lerpColor(cfg, f);
        const top = dark(col, (0.55 + 0.45 * Math.sin(f * 5 + T * 0.4) * 0.5 + 0.25) * g.bright);
        const grad = ctx.createLinearGradient(0, y0 - amp, 0, y0 + H * 0.3);
        grad.addColorStop(0, css(mix(top, [255, 255, 255], 0.22 * m.sheen)));
        grad.addColorStop(0.18, css(top));
        grad.addColorStop(1, css(dark(top, 0.35)));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let s = 0; s <= steps; s++) {
          const x = s / steps;
          const y = y0
            + Math.sin(x * 3.1 + T + i * 1.3) * amp
            + Math.sin(x * 7.3 - T * 0.7 + i * 2.1) * amp * 0.35;
          ctx.lineTo(x * W, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================= NEON GÜN BATIMI =============================
  // Çizgili güneş, ufuk parıltısı, dağ silueti ve suya düşen yansıma
  class Sunset {
    constructor() {
      const r = rng(0x5e75);
      this.ridge = new Float32Array(65);
      let y = 0.5;
      for (let i = 0; i < 65; i++) {
        y = clamp(y + (r() - 0.5) * 0.28, 0.1, 1);
        this.ridge[i] = y;
      }
    }
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'sunset', { sun: 1, stripes: 6, mountains: 1, haze: 0.6, bassPush: 1 });
      const bass = audio.bass * g.react * m.bassPush;
      const hz = H * 0.62;
      const c0 = lerpColor(cfg, 0);
      const c1 = lerpColor(cfg, 0.5);
      const c2 = lerpColor(cfg, 1);
      const b = g.bright;
      // Gök: üstte koyu, ufukta parlak
      const sky = ctx.createLinearGradient(0, 0, 0, hz);
      sky.addColorStop(0, css(dark(c0, 0.12 * b)));
      sky.addColorStop(0.6, css(dark(c0, 0.45 * b)));
      sky.addColorStop(1, css(dark(mix(c1, c2, 0.5), (0.7 + m.haze * 0.3) * b)));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, hz);
      // Güneş: aşağıya doğru kalınlaşan boşluklarla dilimlenmiş disk
      const R = Math.min(W, H) * 0.24 * m.sun * (1 + bass * 0.06);
      const cx = W / 2;
      const cy = hz - R * 0.28;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, hz);
      ctx.clip();
      const halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.3);
      halo.addColorStop(0, css(c2, 0.5 * m.haze * b));
      halo.addColorStop(1, css(c2, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, hz);
      const sun = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      sun.addColorStop(0, css(mix(c2, [255, 255, 255], 0.35), b > 1 ? 1 : b));
      sun.addColorStop(1, css(c1, b > 1 ? 1 : b));
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      const ns = clamp(Math.round(m.stripes), 0, 12);
      if (ns) {
        ctx.globalCompositeOperation = 'destination-out';
        const drift = (t * g.speed * 0.12) % 1;
        for (let i = 0; i < ns; i++) {
          const f = ((i + drift) / ns);
          const y = cy - R * 0.1 + f * R * 1.1;
          ctx.fillRect(cx - R, y, R * 2, Math.max(1, R * 0.02 + f * R * 0.07));
        }
        ctx.globalCompositeOperation = 'source-over';
        // Dilimlerin arkasında gök rengi kalsın
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = css(dark(mix(c1, c2, 0.5), 0.55 * b));
        ctx.fillRect(0, 0, W, hz);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      // Dağlar
      if (m.mountains > 0.01) {
        ctx.fillStyle = css(dark(c0, 0.1 * b));
        ctx.beginPath();
        ctx.moveTo(0, hz);
        for (let i = 0; i <= 64; i++) ctx.lineTo((i / 64) * W, hz - this.ridge[i] * H * 0.13 * m.mountains * (0.4 + Math.abs(i / 64 - 0.5) * 1.6));
        ctx.lineTo(W, hz);
        ctx.closePath();
        ctx.fill();
      }
      // Su: koyu zemin, güneşin kırık yansıması
      const sea = ctx.createLinearGradient(0, hz, 0, H);
      sea.addColorStop(0, css(dark(mix(c1, c0, 0.5), 0.5 * b)));
      sea.addColorStop(1, css(dark(c0, 0.08 * b)));
      ctx.fillStyle = sea;
      ctx.fillRect(0, hz, W, H - hz);
      const rows = 22;
      for (let i = 0; i < rows; i++) {
        const f = (i + 0.5) / rows;
        const y = hz + f * f * (H - hz);
        const wob = Math.sin(t * g.speed * 1.6 + i * 1.7) * R * 0.12 * (0.4 + f);
        const half = R * (0.85 - f * 0.45) * (1 + bass * 0.12);
        ctx.fillStyle = css(mix(c2, c1, f), (0.5 - f * 0.4) * (b > 1 ? 1 : b));
        ctx.fillRect(cx - half + wob, y, half * 2, Math.max(1, (H - hz) * 0.012 * (0.5 + f * 1.5)));
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================== KUM TEPELERİ ==============================
  // Katman katman uzaklaşan tepeler; uzaktakiler puslu, yakındakiler koyu
  class Dunes {
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'dunes', { layers: 6, height: 1, drift: 1, haze: 0.6, bassPush: 1 });
      const n = clamp(Math.round(m.layers), 3, 10);
      const b = g.bright;
      const far = lerpColor(cfg, 1);
      const near = lerpColor(cfg, 0);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, css(dark(mix(far, [255, 255, 255], 0.15), 0.85 * b)));
      sky.addColorStop(1, css(dark(mix(far, near, 0.35), 0.75 * b)));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      // Alçak bir güneş
      const sx = W * 0.72;
      const sy = H * 0.3;
      const sr = Math.min(W, H) * 0.07;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 4);
      sg.addColorStop(0, css(mix(far, [255, 255, 255], 0.7), 0.9 * (b > 1 ? 1 : b)));
      sg.addColorStop(0.25, css(mix(far, [255, 255, 255], 0.5), 0.45 * m.haze));
      sg.addColorStop(1, css(far, 0));
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      const bass = audio.bass * g.react * m.bassPush;
      const T = t * g.speed * 0.06 * m.drift;
      const steps = 56;
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1); // 0 uzak, 1 yakın
        const y0 = H * (0.42 + 0.5 * f);
        const amp = H * (0.035 + 0.075 * f) * m.height * (1 + bass * 0.12 * f);
        // Uzak tepeler göğe karışır (pus), yakınlar koyulaşır
        const col = dark(mix(mix(far, near, f), far, (1 - f) * m.haze * 0.5), (0.8 - 0.62 * f) * b);
        ctx.fillStyle = css(col);
        ctx.beginPath();
        ctx.moveTo(0, H);
        const shift = T * (0.4 + f * 2.2) + i * 9.7;
        for (let s = 0; s <= steps; s++) {
          const x = s / steps;
          const u = x * (1.6 + f * 1.4) + shift;
          const y = y0 - (Math.sin(u * 2.1) * 0.55 + Math.sin(u * 4.7 + 1.3) * 0.25 + Math.sin(u * 0.9 + 4) * 0.4) * amp;
          ctx.lineTo(x * W, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // =============================== GECE GÖĞÜ ===============================
  // Göz kırpan yıldızlar, soluk bir samanyolu şeridi ve vuruşta kayan yıldız
  const SKY_STARS = 420;
  class NightSky {
    constructor() {
      const r = rng(0x51a7);
      this.x = new Float32Array(SKY_STARS);
      this.y = new Float32Array(SKY_STARS);
      this.s = new Float32Array(SKY_STARS);
      this.p = new Float32Array(SKY_STARS);
      for (let i = 0; i < SKY_STARS; i++) {
        this.x[i] = r();
        // Yarısı şeridin çevresinde toplanır
        this.y[i] = i & 1 ? r() : clamp(0.5 + (r() + r() + r() - 1.5) * 0.3, 0, 1);
        this.s[i] = 0.3 + r() * r() * 1.7;
        this.p[i] = r() * TAU;
      }
      this.rand = rng(0x0a17);
      this.shoot = -1;
      this.sx = 0; this.sy = 0; this.sa = 0;
      this.prevBass = 0;
    }
    draw(ctx, audio, cfg, t, W, H, dt) {
      const g = gset(cfg);
      const m = mset(cfg, 'nightsky', { stars: 260, twinkle: 1, milky: 0.6, shooting: 1, bassPush: 1 });
      const b = g.bright;
      const c0 = lerpColor(cfg, 0);
      const c1 = lerpColor(cfg, 0.6);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, css(dark(c0, 0.05 * b)));
      sky.addColorStop(1, css(dark(c1, 0.3 * b)));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      // Samanyolu: eğik, yumuşak bir ışık şeridi
      if (m.milky > 0.01) {
        ctx.save();
        ctx.translate(W / 2, H / 2);
        ctx.rotate(-0.42);
        const band = ctx.createLinearGradient(0, -H * 0.28, 0, H * 0.28);
        band.addColorStop(0, css(c1, 0));
        band.addColorStop(0.5, css(mix(c1, [255, 255, 255], 0.3), 0.2 * m.milky * b));
        band.addColorStop(1, css(c1, 0));
        ctx.fillStyle = band;
        ctx.fillRect(-W, -H * 0.28, W * 2, H * 0.56);
        ctx.restore();
      }
      const n = clamp(Math.round(m.stars), 40, SKY_STARS);
      const level = audio.level * g.react;
      const unit = Math.min(W, H) * 0.0016;
      const T = t * (0.6 + g.speed) * m.twinkle;
      const ca = Math.cos(-0.42);
      const sa = Math.sin(-0.42);
      for (let i = 0; i < n; i++) {
        let x = this.x[i];
        let y = this.y[i];
        if (!(i & 1)) {
          // Şerit yıldızları şeritle aynı açıda
          const dx = (x - 0.5) * 1.5;
          const dy = y - 0.5;
          x = 0.5 + dx * ca - dy * sa * (H / W);
          y = 0.5 + dx * sa * (W / H) + dy * ca;
        }
        const tw = 0.55 + 0.45 * Math.sin(T * (0.7 + this.s[i]) + this.p[i]);
        const a = clamp((0.25 + tw * 0.75) * (0.7 + level * 0.6), 0, 1);
        const r = unit * this.s[i] * (0.8 + tw * 0.4);
        ctx.fillStyle = css(mix([255, 255, 255], lerpColor(cfg, (i % 7) / 6), 0.3), a * (b > 1 ? 1 : b));
        ctx.fillRect(x * W - r, y * H - r, r * 2, r * 2);
      }
      // Kayan yıldız: güçlü bas vuruşunda, aynı anda yalnız bir tane
      const bass = audio.bass * g.react * m.bassPush;
      if (this.shoot < 0 && m.shooting > 0.01 && bass > 0.55 && bass - this.prevBass > 0.12 / m.shooting) {
        this.shoot = 0;
        this.sx = 0.15 + this.rand() * 0.7;
        this.sy = 0.05 + this.rand() * 0.35;
        this.sa = 0.35 + this.rand() * 0.5;
      }
      this.prevBass = bass;
      if (this.shoot >= 0) {
        this.shoot += (dt || 0.016) * 1.6;
        const k = this.shoot;
        if (k >= 1) this.shoot = -1;
        else {
          const len = Math.min(W, H) * 0.26;
          const hx = this.sx * W + Math.cos(this.sa) * len * k * 2;
          const hy = this.sy * H + Math.sin(this.sa) * len * k * 2;
          const tr = ctx.createLinearGradient(hx, hy, hx - Math.cos(this.sa) * len, hy - Math.sin(this.sa) * len);
          tr.addColorStop(0, 'rgba(255,255,255,' + (1 - k).toFixed(3) + ')');
          tr.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = tr;
          ctx.lineWidth = Math.max(1, unit * 1.6);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(hx - Math.cos(this.sa) * len, hy - Math.sin(this.sa) * len);
          ctx.stroke();
        }
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================= ÇAPRAZ ŞERİTLER =============================
  // Kayan eğik renk şeritleri: kısa video ve duyuru için sert, grafik bir zemin
  class Stripes {
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'stripes', { count: 9, angle: 0.62, speed: 1, softness: 0.15, bassPush: 1 });
      const n = clamp(Math.round(m.count), 2, 24);
      const b = g.bright;
      const ang = (m.angle - 0.5) * Math.PI * 0.9;
      const diag = Math.hypot(W, H);
      const bw = diag / n;
      const bass = audio.bass * g.react * m.bassPush;
      const shift = ((t * g.speed * 0.12 * m.speed) % 1 + 1) % 1;
      ctx.fillStyle = css(dark(lerpColor(cfg, 0), 0.25 * b));
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(ang);
      for (let i = -1; i <= n; i++) {
        const idx = ((i % n) + n) % n;
        const f = n === 1 ? 0.5 : idx / (n - 1);
        // Sıra dışı şeritler basla genişler
        const grow = (idx & 1) ? 1 + bass * 0.25 : 1 - bass * 0.12;
        const x = -diag / 2 + (i + shift) * bw;
        const col = dark(lerpColor(cfg, f), (0.55 + 0.45 * ((idx & 1) ? 1 : 0.6)) * b);
        if (m.softness > 0.01) {
          const gr = ctx.createLinearGradient(x, 0, x + bw * grow, 0);
          gr.addColorStop(0, css(dark(col, 1 - m.softness * 0.7)));
          gr.addColorStop(0.5, css(col));
          gr.addColorStop(1, css(dark(col, 1 - m.softness * 0.7)));
          ctx.fillStyle = gr;
        } else ctx.fillStyle = css(col);
        ctx.fillRect(x, -diag / 2, bw * grow + 1, diag);
      }
      ctx.restore();
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================== NOKTA DESENİ ==============================
  // Düzenli nokta ızgarası; merkezden yayılan dalga noktaları büyütür
  class DotGrid {
    constructor() { this.cols = []; }
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'dotgrid', { cells: 26, size: 0.55, wave: 1, speed: 1, bassPush: 1.2 });
      const b = g.bright;
      ctx.fillStyle = css(dark(lerpColor(cfg, 0), 0.14 * b));
      ctx.fillRect(0, 0, W, H);
      const nx = clamp(Math.round(m.cells), 8, 60);
      const cell = W / nx;
      const ny = Math.ceil(H / cell) + 1;
      const y0 = (H - (ny - 1) * cell) / 2;
      const bass = audio.bass * g.react * m.bassPush;
      const T = t * (0.5 + g.speed) * 1.6 * m.speed;
      for (let k = 0; k < 12; k++) this.cols[k] = lerpColor(cfg, k / 11);
      const maxR = cell * 0.5 * m.size;
      const cx = W / 2;
      const cy = H / 2;
      const norm = 1 / Math.hypot(cx, cy);
      for (let j = 0; j < ny; j++) {
        const y = y0 + j * cell;
        for (let i = 0; i < nx; i++) {
          const x = (i + 0.5) * cell;
          const d = Math.hypot(x - cx, y - cy) * norm;
          const wv = 0.5 + 0.5 * Math.sin(d * 9 * m.wave - T);
          const r = maxR * (0.18 + 0.82 * wv * (0.55 + bass * 0.55));
          if (r < 0.4) continue;
          ctx.fillStyle = css(dark(this.cols[Math.min(11, (d * 12) | 0)], (0.35 + wv * 0.65) * b));
          ctx.beginPath();
          ctx.arc(x, y, Math.min(r, cell * 0.5), 0, TAU);
          ctx.fill();
        }
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================= KAĞIT KATMANLARI =============================
  // Üst üste kesilmiş kağıtlar: her katmanın altında yumuşak bir gölge
  class PaperCut {
    draw(ctx, audio, cfg, t, W, H) {
      const g = gset(cfg);
      const m = mset(cfg, 'papercut', { layers: 6, relief: 1, sway: 1, shadow: 0.6, bassPush: 1 });
      const n = clamp(Math.round(m.layers), 3, 10);
      const b = g.bright;
      ctx.fillStyle = css(dark(lerpColor(cfg, 1), 0.9 * b));
      ctx.fillRect(0, 0, W, H);
      const bass = audio.bass * g.react * m.bassPush;
      const T = t * g.speed * 0.35 * m.sway;
      const steps = 40;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,' + clamp(0.55 * m.shadow, 0, 0.9).toFixed(3) + ')';
      ctx.shadowBlur = Math.min(W, H) * 0.03 * m.shadow;
      ctx.shadowOffsetY = -Math.min(W, H) * 0.008 * m.shadow;
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / n; // 1 en öndeki
        const y0 = H * (0.2 + 0.72 * f);
        const amp = H * 0.07 * m.relief * (1 + bass * 0.2);
        ctx.fillStyle = css(dark(lerpColor(cfg, 1 - f), (0.95 - 0.5 * f) * b));
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let s = 0; s <= steps; s++) {
          const x = s / steps;
          const y = y0
            + Math.sin(x * (2.2 + i * 0.6) + T * (0.6 + i * 0.15) + i * 2.4) * amp
            + Math.sin(x * (5.1 + i) - T * 0.4 + i) * amp * 0.3;
          ctx.lineTo(x * W, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================== GÜNEŞ IŞINLARI ==============================
  // Ortadan açılan iki renkli dilimler: poster ve sahne arkası klasiği
  class Sunburst {
    constructor() { this.a = 0; this.b = 0; }
    draw(ctx, audio, cfg, t, W, H, dt) {
      const g = gset(cfg);
      const m = mset(cfg, 'sunburst', { rays: 18, spin: 1, center: 0.5, softness: 0.35, bassPush: 1 });
      const d = clamp(Number(dt) || 0, 0, 0.1), b = g.bright;
      const bass = clamp((audio.bass || 0) * g.react * m.bassPush, 0, 3);
      this.b += (bass - this.b) * (1 - Math.exp(-d * 14));
      this.a = (this.a + d * g.speed * m.spin * (0.16 + this.b * 0.12)) % TAU;
      const n = clamp(Math.round(m.rays), 4, 48), cx = W / 2, cy = H * m.center, R = Math.hypot(W, H);
      const c0 = lerpColor(cfg, 0.12), c1 = lerpColor(cfg, 0.55), c2 = lerpColor(cfg, 0.92);
      const ground = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.75);
      ground.addColorStop(0, css(dark(c0, 0.62 * b)));
      ground.addColorStop(1, css(dark(c0, 0.34 * b)));
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, W, H);
      const ray = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.75);
      ray.addColorStop(0, css(dark(c2, Math.min(1.1, 0.95 * b))));
      ray.addColorStop(1, css(dark(c1, 0.92 * b)));
      ctx.fillStyle = ray;
      const seg = TAU / n, half = seg * 0.25 * (1 + Math.min(0.5, this.b * 0.22));
      // Yumuşak kenar: aynı dilim, birkaç genişlikte üst üste
      const soft = m.softness > 0.01 ? 5 : 1;
      for (let s = 0; s < soft; s++) {
        const w = half * (soft === 1 ? 1 : 1 + (0.5 - s / (soft - 1)) * 1.3 * m.softness);
        ctx.globalAlpha = soft === 1 ? 1 : 1 / (soft - s);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = this.a + i * seg;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R);
          ctx.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R);
          ctx.closePath();
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * (0.42 + Math.min(0.5, this.b * 0.18)));
      core.addColorStop(0, css(mix(c2, [255, 255, 255], 0.35), clamp((0.55 + this.b * 0.25) * b, 0, 1)));
      core.addColorStop(1, css(c2, 0));
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, H);
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================= UÇUŞAN ŞEKİLLER =============================
  // Yavaşça yükselen kare, üçgen, halka ve artılar; açılış ekranlarının sade zemini
  const SHAPE_N = 120;
  class FloatingShapes {
    constructor() {
      const r = rng(0x5a9e);
      this.s = [];
      for (let i = 0; i < SHAPE_N; i++) this.s.push({ x: r(), y: r(), z: 0.35 + r() * 0.65, k: (r() * 5) | 0, a: r() * TAU, w: (r() - 0.5) * 1.4, c: r(), o: r() });
      this.t = 0;
    }
    draw(ctx, audio, cfg, t, W, H, dt) {
      const g = gset(cfg);
      const m = mset(cfg, 'shapes', { count: 34, size: 1, rise: 1, filled: 0.35, bassPush: 1 });
      const d = clamp(Number(dt) || 0, 0, 0.1), b = g.bright, S = Math.min(W, H);
      const bass = clamp((audio.bass || 0) * g.react * m.bassPush, 0, 3), lvl = clamp((audio.level || 0) * g.react, 0, 1.5);
      this.t += d * g.speed * (0.8 + lvl);
      const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
      bg.addColorStop(0, css(dark(lerpColor(cfg, 0.1), 0.5 * b)));
      bg.addColorStop(1, css(dark(lerpColor(cfg, 0.55), 0.3 * b)));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const n = clamp(Math.round(m.count), 4, SHAPE_N);
      ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const q = this.s[i], span = 1.4;
        const y = 1.2 - ((((1 - q.y) * span + this.t * 0.07 * m.rise * q.z) % span + span) % span);
        const x = q.x + Math.sin(this.t * 0.4 + q.a) * 0.018;
        const r = S * 0.062 * m.size * q.z * (1 + bass * 0.16 * q.o);
        const col = lerpColor(cfg, 0.25 + q.c * 0.75), al = clamp((0.22 + q.z * 0.5) * (0.7 + lvl * 0.4), 0, 0.95);
        ctx.save();
        ctx.translate(x * W, y * H);
        ctx.rotate(q.a + this.t * q.w * 0.5);
        ctx.beginPath();
        if (q.k === 0) ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
        else if (q.k === 1) { for (let k = 0; k < 3; k++) ctx.lineTo(Math.cos((k / 3) * TAU) * r, Math.sin((k / 3) * TAU) * r); ctx.closePath(); }
        else if (q.k === 2) ctx.arc(0, 0, r * 0.85, 0, TAU);
        else if (q.k === 3) { for (let k = 0; k < 6; k++) ctx.lineTo(Math.cos((k / 6) * TAU) * r, Math.sin((k / 6) * TAU) * r); ctx.closePath(); }
        else { ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8); }
        if (q.o < m.filled && q.k !== 4) {
          ctx.fillStyle = css(dark(col, b), al * 0.75);
          ctx.fill();
        } else {
          ctx.strokeStyle = css(dark(col, Math.min(1.2, b * 1.1)), al);
          ctx.lineWidth = Math.max(1, r * (q.k === 4 ? 0.3 : 0.13));
          ctx.stroke();
        }
        ctx.restore();
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // ============================== HIZ ÇİZGİLERİ ==============================
  // Kenarlardan ortaya koşan ince üçgenler; orta, yazı ve logo için açık kalır
  const SPEED_N = 240;
  class SpeedLines {
    constructor() {
      const r = rng(0x71c3);
      this.s = [];
      for (let i = 0; i < SPEED_N; i++) this.s.push([r() * TAU, r(), 0.35 + r() * 0.65, r(), 0.5 + r()]);
      this.t = 0;
      this.b = 0;
    }
    draw(ctx, audio, cfg, t, W, H, dt) {
      const g = gset(cfg);
      const m = mset(cfg, 'speedlines', { count: 130, center: 0.45, thickness: 1, speed: 1, bassPush: 1 });
      const d = clamp(Number(dt) || 0, 0, 0.1), b = g.bright;
      const bass = clamp((audio.bass || 0) * g.react * m.bassPush, 0, 3), lvl = clamp((audio.level || 0) * g.react, 0, 1.5);
      this.b += (bass - this.b) * (1 - Math.exp(-d * (bass > this.b ? 30 : 7)));
      this.t += d * (0.3 + g.speed) * m.speed * (1.1 + lvl * 1.6);
      const cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * 0.54;
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      bg.addColorStop(0, css(dark(lerpColor(cfg, 0.5), (0.42 + Math.min(0.3, this.b * 0.12)) * b)));
      bg.addColorStop(1, css(dark(lerpColor(cfg, 0.05), 0.3 * b)));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const n = clamp(Math.round(m.count), 20, SPEED_N), hole = clamp(m.center - Math.min(0.14, this.b * 0.07), 0.05, 0.95);
      const ax = W * 0.5 / Math.max(1e-6, Math.hypot(W, H) * 0.5), ay = H * 0.5 / Math.max(1e-6, Math.hypot(W, H) * 0.5);
      for (let i = 0; i < n; i++) {
        const q = this.s[i], p = (q[1] + this.t * q[4] * 0.55) % 1, life = Math.sin(p * Math.PI);
        // Her geçişte başka bir açı: aynı çizgi yanıp sönmüş gibi durmaz
        const a = q[0] + Math.floor(q[1] + this.t * q[4] * 0.55) * 2.39996;
        const ca = Math.cos(a), sa = Math.sin(a);
        // İç uç, çerçevenin en boyuna uyan elipsin üzerinde
        const r0 = R * (hole + (1 - hole) * (1 - q[2]) * 0.75 + (1 - p) * 0.1), w = 0.011 * m.thickness * (0.5 + q[3] * 1.5) * (1 + this.b * 0.25);
        ctx.fillStyle = css(dark(lerpColor(cfg, 0.45 + q[3] * 0.55), Math.min(1.25, b * 1.1)), clamp(life * (0.4 + q[2] * 0.45 + lvl * 0.2), 0, 1));
        ctx.beginPath();
        ctx.moveTo(cx + ca * r0 * ax * 1.3, cy + sa * r0 * ay * 1.3);
        ctx.lineTo(cx + Math.cos(a - w) * R * 1.4, cy + Math.sin(a - w) * R * 1.4);
        ctx.lineTo(cx + Math.cos(a + w) * R * 1.4, cy + Math.sin(a + w) * R * 1.4);
        ctx.closePath();
        ctx.fill();
      }
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  // =============================== STÜDYO FONU ===============================
  // Fotoğraf stüdyosundaki kesintisiz fon: yumuşak ışık, ufku olmayan zemin
  class StudioBackdrop {
    constructor() { this.b = 0; this.a = 0; }
    draw(ctx, audio, cfg, t, W, H, dt) {
      const g = gset(cfg);
      const m = mset(cfg, 'backdrop', { light: 1, spread: 1, floor: 0.7, drift: 1, bassPush: 1 });
      const d = clamp(Number(dt) || 0, 0, 0.1), b = g.bright;
      const bass = clamp((audio.bass || 0) * g.react * m.bassPush, 0, 3);
      this.b += (bass - this.b) * (1 - Math.exp(-d * 7));
      this.a = (this.a + d * g.speed * m.drift * 0.5) % (TAU * 50);
      const S = Math.max(W, H), hy = H * m.floor;
      const c0 = lerpColor(cfg, 0.18), c1 = lerpColor(cfg, 0.5), c2 = lerpColor(cfg, 0.85);
      const base = ctx.createLinearGradient(0, 0, 0, H);
      const at = clamp(m.floor, 0.3, 0.95);
      base.addColorStop(0, css(dark(c0, 0.3 * b)));
      base.addColorStop(at - 0.12, css(dark(c0, 0.52 * b)));
      base.addColorStop(at, css(dark(mix(c0, c1, 0.4), 0.46 * b)));
      base.addColorStop(1, css(dark(mix(c0, c1, 0.5), 0.72 * b)));
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      const pool = (x, y, r, c, a, sq) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, sq);
        const q = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        const k = clamp(a * m.light * b, 0, 1);
        q.addColorStop(0, css(c, k));
        q.addColorStop(0.35, css(c, k * 0.62));
        q.addColorStop(0.7, css(c, k * 0.17));
        q.addColorStop(1, css(c, 0));
        ctx.fillStyle = q;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
      };
      const s = 0.42 * S * m.spread * (1 + Math.min(0.3, this.b * 0.1));
      // Arkadaki ana ışık, iki yandan renkli dolgu, zeminde yansıması
      pool(W * (0.5 + Math.sin(this.a) * 0.05), H * 0.42, s, mix(c1, [255, 255, 255], 0.3), 0.62 + this.b * 0.16, 1);
      pool(W * (0.1 + Math.sin(this.a * 0.7 + 1) * 0.05), H * 0.4, s * 0.95, c2, 0.42 + this.b * 0.12, 1);
      pool(W * (0.9 + Math.cos(this.a * 0.6) * 0.05), H * 0.46, s * 0.95, c0, 0.5 + this.b * 0.12, 1);
      pool(W * 0.5, hy + (H - hy) * 0.55, s * 1.1, mix(c1, c2, 0.4), 0.5 + this.b * 0.14, 0.3);
      vignette(ctx, W, H, g.vignette);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  Object.assign(window.SVBackgrounds, {
    colorcloud: ColorCloud,
    silk: Silk,
    sunset: Sunset,
    dunes: Dunes,
    nightsky: NightSky,
    stripes: Stripes,
    dotgrid: DotGrid,
    papercut: PaperCut,
    sunburst: Sunburst,
    shapes: FloatingShapes,
    speedlines: SpeedLines,
    backdrop: StudioBackdrop,
  });
})();
