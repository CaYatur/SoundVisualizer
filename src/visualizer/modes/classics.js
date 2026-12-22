/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sade, tanıdık görselleştiriciler: yatay ve kenar barları, çizgi tayf, 10 bantlı
   ekolayzer, stereo dalga, akan ses kaydı ve LED halka.

   Sözleşme diğer modlarla aynı: new Mode(canvas) -> draw(audio, cfg, t, dt).
   generative.js'ten (window.SVGenUtil) SONRA yüklenir. Hareket kare sayısına değil
   geçen süreye bağlı, rastgelelik yok: dışa aktarım canlıyla aynı. Kare başına dizi
   ayrılmaz, tuval saydam kalır. */
(function () {
  const { tone, rgba } = window.SVGenUtil;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (x, d) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const sensOf = (v) => num(v.sensitivity, 1) || 1;
  const gapOf = (v) => clamp(num(v.gap, 0.36), 0, 0.8);
  const lineOf = (v, W, H) => Math.max(1, num(v.lineWidth, 3) * Math.min(W, H) / 1080);

  class Base {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.pk = null; // bant başına tepe
      this.hold = null; // tepenin bekleme süresi
    }
    resize() {}
    bands(audio, v, n) { return audio.getBars(n, v.minFreq, v.maxFreq, v.spectrum); }
    /* Tepe değerleri: kısa süre bekler, sonra sabit hızla iner. */
    peaks(bars, n, sens, dt) {
      if (!this.pk || this.pk.length !== n) {
        this.pk = new Float32Array(n);
        this.hold = new Float32Array(n);
      }
      const d = clamp(num(dt, 1 / 60), 0, 0.1);
      for (let i = 0; i < n; i++) {
        const x = clamp(bars[i] * sens, 0, 1);
        if (x >= this.pk[i]) { this.pk[i] = x; this.hold[i] = 0.35; }
        else if (this.hold[i] > 0) this.hold[i] -= d;
        else this.pk[i] = Math.max(x, this.pk[i] - d * 0.55);
      }
      return this.pk;
    }
    clear() { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
    finish(v, k) { this.glow.apply(this.canvas, v.glow, k || 0.8); }
    dispose() { this.pk = this.hold = null; }
  }

  function bar(ctx, x, y, w, h, r) {
    if (!(w > 0) || !(h > 0)) return;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  // YATAY BARLAR — bas altta; ayna açıkken ortadan iki yana
  class SideBars extends Base {
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const n = clamp(v.barCount | 0, 8, 64), sens = sensOf(v);
      const lv = this.bands(audio, v, n), pk = this.peaks(lv, n, sens, dt);
      this.clear();
      const slot = (H * 0.88) / n, bh = Math.max(1, slot * (1 - gapOf(v))), y0 = H * 0.94;
      const cap = Math.max(2, W * 0.003);
      const mid = !!v.mirror, x0 = mid ? W / 2 : W * 0.05, max = mid ? W * 0.45 : W * 0.88;
      for (let i = 0; i < n; i++) {
        const w = Math.max(bh * 0.5, clamp(lv[i] * sens, 0, 1) * max);
        const y = y0 - (i + 1) * slot + (slot - bh) / 2;
        const px = pk[i] * max + cap * 1.5;
        const c = tone(v, cfg, i / (n - 1), t);
        ctx.fillStyle = rgba(c, 1);
        bar(ctx, mid ? x0 - w : x0, y, mid ? w * 2 : w, bh, bh * 0.4);
        if (v.cap !== false && px > w + cap) {
          ctx.fillStyle = rgba(c, 0.75);
          ctx.fillRect(x0 + px, y, cap, bh);
          if (mid) ctx.fillRect(x0 - px - cap, y, cap, bh);
        }
      }
      this.finish(v);
    }
  }

  // KENAR BARLARI — üstten ve alttan ortaya uzanır; orta metin ya da logo için boş kalır
  class EdgeBars extends Base {
    draw(audio, cfg, t) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const n = clamp(v.barCount | 0, 8, 160), sens = sensOf(v);
      const lv = this.bands(audio, v, n);
      this.clear();
      const slot = W / n, bw = Math.max(1, slot * (1 - gapOf(v))), max = H * 0.36;
      for (let i = 0; i < n; i++) {
        // Ayna: bas ortada. Kapalıyken üst sıra ters yönde akar, iki kenar dengelenir
        const lo = v.mirror ? Math.min(n - 1, Math.floor(Math.abs(i + 0.5 - n / 2) * 2)) : i;
        const hi = v.mirror ? lo : n - 1 - i;
        const x = i * slot + (slot - bw) / 2;
        const a = Math.max(2, clamp(lv[lo] * sens, 0, 1) * max), b = Math.max(2, clamp(lv[hi] * sens, 0, 1) * max);
        // Yuvarlak uç yalnız ortaya bakar: çubuk kenarın biraz dışından başlar
        const r = bw * 0.4;
        ctx.fillStyle = rgba(tone(v, cfg, lo / (n - 1), t), 1);
        bar(ctx, x, H - a, bw, a + r * 2, r);
        ctx.fillStyle = rgba(tone(v, cfg, hi / (n - 1), t), 1);
        bar(ctx, x, -r * 2, bw, b + r * 2, r);
      }
      this.finish(v);
    }
  }

  // ÇİZGİ TAYF — ince tayf eğrisi, altında hafif dolgu, üstünde yavaş inen tepe çizgisi
  class LineSpectrum extends Base {
    curve(a, n, sens, x0, step, base, amp) {
      const { ctx } = this;
      const y = (i) => base - clamp(a[i] * sens, 0, 1) * amp;
      ctx.moveTo(x0, y(0));
      for (let i = 1; i < n - 1; i++) {
        ctx.quadraticCurveTo(x0 + i * step, y(i), x0 + (i + 0.5) * step, (y(i) + y(i + 1)) / 2);
      }
      ctx.lineTo(x0 + (n - 1) * step, y(n - 1));
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const n = clamp(v.barCount | 0, 24, 160), sens = sensOf(v);
      const lv = this.bands(audio, v, n), pk = this.peaks(lv, n, sens, dt);
      this.clear();
      const x0 = W * 0.04, x1 = W * 0.96, step = (x1 - x0) / (n - 1), base = H * 0.86, amp = H * 0.7;
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rgba(tone(v, cfg, i / 6, t), 1));
      const lw = lineOf(v, W, H);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.fillStyle = ctx.strokeStyle = g;
      ctx.beginPath();
      this.curve(lv, n, sens, x0, step, base, amp);
      ctx.lineTo(x1, base);
      ctx.lineTo(x0, base);
      ctx.closePath();
      ctx.globalAlpha = clamp(num(v.thickness, 0.42), 0, 1) * 0.45;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = lw;
      ctx.beginPath();
      this.curve(lv, n, sens, x0, step, base, amp);
      ctx.stroke();
      if (v.cap !== false) {
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = Math.max(1, lw * 0.5);
        ctx.beginPath();
        this.curve(pk, n, 1, x0, step, base - lw, amp);
        ctx.stroke();
      }
      ctx.restore();
      this.finish(v, 0.9);
    }
  }

  // 10 BANT EKOLAYZER — müzik setlerindeki sabit bantlar, LED basamaklar ve frekans yazıları
  const EQ = ['31', '63', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
  class Eq10 extends Base {
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const n = EQ.length, sens = sensOf(v), rows = 18;
      // Bant ortaları birer oktav aralıklı: 22 Hz – 22,6 kHz on eşit oktava bölünür
      const lv = audio.getBars(n, 22, 22627, v.spectrum), pk = this.peaks(lv, n, sens, dt);
      this.clear();
      const S = Math.min(W * 0.86, H * 1.5), slot = S / n, bw = slot * (1 - gapOf(v) * 0.8);
      const x0 = (W - S) / 2, hAll = Math.min(H * 0.7, S * 0.8), rowH = hAll / rows, h = rowH * 0.68;
      const base = H / 2 + hAll / 2 - H * 0.02;
      const font = Math.max(8, Math.min(slot * 0.34, H * 0.035));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = `600 ${font}px system-ui, "Segoe UI", sans-serif`;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * slot + (slot - bw) / 2;
        const on = Math.round(clamp(lv[i] * sens, 0, 1) * rows);
        const top = Math.round(pk[i] * rows) - 1;
        for (let k = 0; k < rows; k++) {
          const lit = k < on || (v.cap !== false && k === top);
          // Renk seviyeyi anlatır: altta birinci, tepede ikinci renk
          ctx.fillStyle = rgba(tone(v, cfg, k / (rows - 1), t), lit ? 1 : 0.1);
          bar(ctx, x, base - (k + 1) * rowH + (rowH - h) / 2, bw, h, Math.min(h * 0.3, 4));
        }
        // Yazı da modun renginde: açık arkaplanda da okunur
        ctx.fillStyle = rgba(tone(v, cfg, 0.1, t), 0.9);
        ctx.fillText(EQ[i], x + bw / 2, base + rowH * 0.6);
      }
      this.finish(v, 0.7);
    }
  }

  // STEREO DALGA — sol kanal üstte, sağ kanal altta
  class StereoWave extends Base {
    draw(audio, cfg, t) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      this.clear();
      // Ham kanallar: ondalıklı kopyalar (_leftF) yalnız derin çözümleme açıkken doluyor
      const L = audio.timeL || audio.timeBytes, R = audio.timeR || audio.timeBytes;
      if (!L || !R) return;
      const sens = sensOf(v), amp = H * 0.3 * clamp(num(v.thickness, 0.42) * 2.4, 0.2, 2.4), lw = lineOf(v, W, H);
      const pts = Math.min(W, 1024), len = L.length;
      ctx.save();
      ctx.lineJoin = 'round';
      for (let ch = 0; ch < 2; ch++) {
        const d = ch ? R : L, mid = H * (ch ? 0.72 : 0.28);
        const c = tone(v, cfg, ch ? 0.85 : 0.15, t);
        ctx.strokeStyle = rgba(c, 0.22);
        ctx.lineWidth = Math.max(1, lw * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, mid);
        ctx.lineTo(W, mid);
        ctx.stroke();
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const u = i / Math.max(1, pts - 1);
          const y = mid - clamp(((d[Math.round(u * (len - 1))] - 128) / 128) * sens * amp, -H * 0.24, H * 0.24);
          if (i) ctx.lineTo(u * W, y);
          else ctx.moveTo(0, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      this.finish(v, 1);
    }
  }

  // SES KAYDI — kayıt uygulamalarındaki gibi sağdan sola akan yuvarlak uçlu çubuklar
  const REC_N = 128, REC_STEP = 0.045;
  class Recorder extends Base {
    constructor(canvas) {
      super(canvas);
      this.hist = new Float32Array(REC_N);
      this.head = 0;
      this.acc = 0;
      this.max = 0;
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const d = audio.timeBytes;
      let p = 0;
      if (d) for (let i = 0; i < d.length; i += 2) p = Math.max(p, Math.abs(d[i] - 128));
      this.max = Math.max(this.max, p / 128);
      this.acc += clamp(num(dt, 1 / 60), 0, 0.25);
      while (this.acc >= REC_STEP) {
        this.acc -= REC_STEP;
        this.head = (this.head + 1) % REC_N;
        this.hist[this.head] = this.max;
        this.max = p / 128;
      }
      this.clear();
      const slot = Math.max(3, Math.max(W, H) / 96), bw = Math.max(2, slot * (1 - gapOf(v)));
      const n = Math.min(REC_N - 1, Math.ceil(W / slot) + 1), off = (this.acc / REC_STEP) * slot;
      const amp = H * 0.7 * clamp(num(v.thickness, 0.42) * 2, 0.2, 1.4), sens = sensOf(v);
      for (let i = 0; i < n; i++) {
        const x = W - i * slot - off;
        const f = 1 - i / n; // eskidikçe soluklaşır
        const h = Math.max(bw, Math.min(H * 0.92, this.hist[(this.head - i + REC_N) % REC_N] * sens * amp));
        ctx.fillStyle = rgba(tone(v, cfg, f, t), 0.3 + 0.7 * f);
        bar(ctx, x, H / 2 - h / 2, bw, h, bw / 2);
      }
      this.finish(v);
    }
    dispose() { super.dispose(); this.hist.fill(0); }
  }

  // LED HALKA — bantların halka çevresinde basamak basamak yandığı ekolayzer
  class LedRing extends Base {
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const half = clamp((v.barCount | 0) >> 1, 8, 36), n = half * 2, rows = 12, sens = sensOf(v);
      const lv = this.bands(audio, v, half), pk = this.peaks(lv, half, sens, dt);
      this.clear();
      const S = Math.min(W, H), r0 = S * 0.19, r1 = S * 0.45, rowH = (r1 - r0) / rows, seg = TAU / n;
      const pad = seg * gapOf(v) * 0.5;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.lineWidth = rowH * 0.62;
      for (let k = 0; k < rows; k++) {
        const r = r0 + (k + 0.5) * rowH;
        const on = tone(v, cfg, k / (rows - 1), t);
        // Aynı halkanın yanan ve sönük parçaları iki yolda toplanır: kare başına 24 çizim
        for (let lit = 0; lit < 2; lit++) {
          ctx.strokeStyle = rgba(on, lit ? 1 : 0.1);
          ctx.beginPath();
          for (let i = 0; i < n; i++) {
            const b = i < half ? i : n - 1 - i; // bas altta, iki yan simetrik
            const up = Math.round(clamp(lv[b] * sens, 0, 1) * rows);
            const is = k < up || (v.cap !== false && k === Math.round(pk[b] * rows) - 1) ? 1 : 0;
            if (is !== lit) continue;
            const a = Math.PI / 2 + i * seg;
            ctx.moveTo(Math.cos(a + pad) * r, Math.sin(a + pad) * r);
            ctx.arc(0, 0, r, a + pad, a + seg - pad);
          }
          ctx.stroke();
        }
      }
      ctx.restore();
      this.finish(v, 0.7);
    }
  }

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, {
    sidebars: SideBars,
    edgebars: EdgeBars,
    linespectrum: LineSpectrum,
    eq10: Eq10,
    stereowave: StereoWave,
    recorder: Recorder,
    ledring: LedRing,
  });
})();
