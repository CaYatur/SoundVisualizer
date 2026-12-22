/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sade, tanıdık görselleştiriciler: yatay ve kenar barları, çizgi tayf, 10 bantlı
   ekolayzer, stereo dalga, akan ses kaydı, LED halka, renkli tepeler, yarım halka, nokta
   halka, sinüs demeti, hoparlör, kaset ve ekran çerçevesi.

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

  // RENKLİ TEPELER — üst üste binen yarı saydam çanlar; ayna açıkken ortadan iki yana
  class BellPeaks extends Base {
    draw(audio, cfg, t) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const n = clamp(Math.round((v.barCount | 0) / 6), 6, 24), sens = sensOf(v);
      const lv = this.bands(audio, v, n);
      this.clear();
      const mid = !!v.mirror, base = mid ? H / 2 : H * 0.88, amp = (mid ? H * 0.42 : H * 0.76);
      const step = W / (n + 1), wide = step * (1.5 + clamp(num(v.thickness, 0.42), 0, 1) * 1.9), lw = lineOf(v, W, H);
      ctx.save();
      ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), x = (i + 1) * step, h = Math.max(2, clamp(lv[i] * sens, 0, 1) * amp);
        const c = tone(v, cfg, f, t);
        const g = ctx.createLinearGradient(0, base - h, 0, mid ? base + h : base);
        g.addColorStop(0, rgba(c, 0.72));
        g.addColorStop(mid ? 0.5 : 1, rgba(c, mid ? 0.28 : 0.1));
        if (mid) g.addColorStop(1, rgba(c, 0.72));
        ctx.fillStyle = g;
        ctx.strokeStyle = rgba(c, 0.95);
        ctx.lineWidth = lw * 0.7;
        ctx.beginPath();
        for (let s = 0; s < (mid ? 2 : 1); s++) {
          const y = s ? base + h : base - h;
          ctx.moveTo(x - wide, base);
          ctx.bezierCurveTo(x - wide * 0.42, base, x - wide * 0.36, y, x, y);
          ctx.bezierCurveTo(x + wide * 0.36, y, x + wide * 0.42, base, x + wide, base);
        }
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      this.finish(v, 0.7);
    }
  }

  // YARIM HALKA — alt kenardan doğan güneş gibi, çubuklar yukarı yelpaze açar
  class HalfRing extends Base {
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const half = clamp((v.barCount | 0) >> 1, 8, 64), n = half * 2, sens = sensOf(v);
      const lv = this.bands(audio, v, half), pk = this.peaks(lv, half, sens, dt);
      this.clear();
      const S = Math.min(W * 0.5, H * 0.9), r0 = S * 0.46, max = S * 0.48, cy = H * 0.96, seg = Math.PI / n;
      const bw = Math.max(1, r0 * seg * (1 - gapOf(v)));
      ctx.save();
      ctx.translate(W / 2, cy);
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const b = i < half ? half - 1 - i : i - half; // bas tepede, iki yan simetrik
        const a = Math.PI + (i + 0.5) * seg, ca = Math.cos(a), sa = Math.sin(a);
        const r1 = r0 + Math.max(bw * 0.2, clamp(lv[b] * sens, 0, 1) * max);
        ctx.strokeStyle = rgba(tone(v, cfg, b / (half - 1), t), 1);
        ctx.lineWidth = bw;
        ctx.beginPath();
        ctx.moveTo(ca * r0, sa * r0);
        ctx.lineTo(ca * r1, sa * r1);
        const p = r0 + pk[b] * max + bw * 1.6;
        if (v.cap !== false && p > r1 + bw * 1.2) {
          ctx.moveTo(ca * p, sa * p);
          ctx.lineTo(ca * (p + 0.01), sa * (p + 0.01));
        }
        ctx.stroke();
      }
      // İç kenar: basla kalınlaşan ince yay
      ctx.strokeStyle = rgba(tone(v, cfg, 0, t), 0.8);
      ctx.lineWidth = Math.max(1, S * 0.006 * (1 + clamp(num(audio.bass, 0) * sens, 0, 1.5)));
      ctx.beginPath();
      ctx.arc(0, 0, r0 * 0.93, Math.PI, TAU);
      ctx.stroke();
      ctx.restore();
      this.finish(v);
    }
  }

  // NOKTA HALKA — noktalar sesle dışarı kayar; içteki küçük eşi ters yönde
  class DotRing extends Base {
    constructor(canvas) { super(canvas); this.rot = 0; }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer;
      const half = clamp((v.barCount | 0) >> 1, 8, 48), n = half * 2, sens = sensOf(v);
      const lv = this.bands(audio, v, half);
      this.rot = (this.rot + clamp(num(dt, 1 / 60), 0, 0.1) * 0.12) % TAU;
      this.clear();
      const S = Math.min(W, H), r0 = S * 0.27, seg = TAU / n, dot = Math.max(0.8, r0 * seg * (1 - gapOf(v)) * 0.46);
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(this.rot);
      for (let i = 0; i < n; i++) {
        const b = i < half ? i : n - 1 - i, x = clamp(lv[b] * sens, 0, 1), a = Math.PI / 2 + (i + 0.5) * seg;
        const ca = Math.cos(a), sa = Math.sin(a), c = tone(v, cfg, b / (half - 1), t);
        const out = r0 + x * S * 0.19, inn = r0 - S * 0.03 - x * S * 0.1;
        ctx.strokeStyle = rgba(c, 0.18 + x * 0.42);
        ctx.lineWidth = Math.max(0.6, dot * 0.5);
        ctx.beginPath();
        ctx.moveTo(ca * inn, sa * inn);
        ctx.lineTo(ca * out, sa * out);
        ctx.stroke();
        ctx.fillStyle = rgba(c, 1);
        ctx.beginPath();
        ctx.arc(ca * out, sa * out, dot * (1 + x * 1.1), 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba(c, 0.6);
        ctx.beginPath();
        ctx.arc(ca * inn, sa * inn, dot * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      this.finish(v);
    }
  }

  // SİNÜS DEMETİ — sesli asistanlardaki gibi uçları sıfıra inen, iç içe geçen eğriler
  const SIN_N = 6;
  class SineBundle extends Base {
    constructor(canvas) {
      super(canvas);
      this.ph = new Float32Array(SIN_N);
      this.lv = new Float32Array(SIN_N);
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer, sens = sensOf(v);
      const b = this.bands(audio, v, SIN_N), d = clamp(num(dt, 1 / 60), 0, 0.1), k = 1 - Math.exp(-d * 9);
      this.clear();
      const lw = lineOf(v, W, H), amp = H * 0.44 * clamp(num(v.thickness, 0.42) * 3.2, 0.2, 2);
      const pts = clamp(Math.round(W / 8), 40, 200);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      for (let i = SIN_N - 1; i >= 0; i--) {
        this.lv[i] += (clamp(num(b[i], 0) * sens, 0, 1.1) - this.lv[i]) * k;
        this.ph[i] = (this.ph[i] + d * (1.6 + i * 0.55 + this.lv[i] * 3)) % (TAU * 100);
        const c = tone(v, cfg, i / (SIN_N - 1), t), a = amp * (0.05 + this.lv[i] * (0.95 - i * 0.07));
        const cen = 0.5 + 0.13 * Math.sin(i * 2.4), fr = 7 + i * 3.4;
        const y = (u) => {
          const q = (u - cen) / 0.44, env = 1 / (1 + 6 * q * q * q * q + 2 * q * q), edge = Math.sin(Math.PI * u);
          return Math.sin(u * fr - this.ph[i]) * env * edge * a;
        };
        const g = ctx.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, rgba(c, 0));
        g.addColorStop(0.5, rgba(c, 0.95));
        g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = ctx.strokeStyle = g;
        ctx.lineWidth = i === 0 ? lw * 1.3 : lw * 0.75;
        ctx.beginPath();
        for (let s = 0; s <= pts; s++) ctx.lineTo((s / pts) * W, H / 2 + y(s / pts));
        ctx.stroke();
        // Eğri ile ters eşi arasındaki yaprak
        for (let s = pts; s >= 0; s--) ctx.lineTo((s / pts) * W, H / 2 - y(s / pts) * 0.6);
        ctx.closePath();
        ctx.globalAlpha = 0.2;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      this.finish(v, 1);
    }
    dispose() { super.dispose(); this.ph.fill(0); this.lv.fill(0); }
  }

  // HOPARLÖR — ortada bas, yanlarda orta ve tiz; koni sese göre ileri geri oynar
  class Speaker extends Base {
    constructor(canvas) {
      super(canvas);
      this.x = new Float32Array(3); // koni konumu
      this.w = new Float32Array(3); // yayılan halkanın yaşı (1: yok)
      this.w.fill(1);
      this.last = new Float32Array(3);
    }
    cone(cx, cy, R, x, wave, c, c2) {
      const { ctx } = this;
      const disc = (r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, r), 0, TAU); ctx.fill(); };
      const dk = (k) => [(c[0] * k) | 0, (c[1] * k) | 0, (c[2] * k) | 0];
      if (wave < 1) {
        ctx.strokeStyle = rgba(c, (1 - wave) * 0.7);
        ctx.lineWidth = Math.max(1, R * 0.035 * (1 - wave) + 1);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (1.02 + wave * 0.42), 0, TAU);
        ctx.stroke();
      }
      // Metal çerçeve ve vidalar
      const g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      g.addColorStop(0, rgba(dk(0.62), 1));
      g.addColorStop(0.5, rgba(dk(0.2), 1));
      g.addColorStop(1, rgba(dk(0.42), 1));
      disc(R, g);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + 0.39;
        ctx.fillStyle = rgba(dk(0.08), 1);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * R * 0.93, cy + Math.sin(a) * R * 0.93, R * 0.026, 0, TAU);
        ctx.fill();
      }
      disc(R * 0.865, rgba(dk(0.05), 1));
      // Lastik kenar: koni ileri çıkınca ışığı yakalar
      ctx.strokeStyle = rgba(dk(0.2 + x * 0.3), 1);
      ctx.lineWidth = R * 0.085;
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.795 + x * 0.012), 0, TAU);
      ctx.stroke();
      const rc = R * (0.7 + x * 0.05);
      const k = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, rc);
      k.addColorStop(0, rgba(dk(0.1 + x * 0.35), 1));
      k.addColorStop(0.75, rgba(dk(0.3 + x * 0.4), 1));
      k.addColorStop(1, rgba(dk(0.5 + x * 0.5), 1));
      disc(rc, k);
      ctx.lineWidth = Math.max(0.6, R * 0.008);
      for (let i = 1; i < 5; i++) {
        ctx.strokeStyle = rgba(dk(0.12 + x * 0.3), 0.75);
        ctx.beginPath();
        ctx.arc(cx, cy, rc * (0.4 + i * 0.125), 0, TAU);
        ctx.stroke();
      }
      // Toz kapağı: öne geldikçe büyür ve parlar
      const cap = R * (0.25 + x * 0.075), q = ctx.createRadialGradient(cx - cap * 0.35, cy - cap * 0.4, cap * 0.05, cx, cy, cap);
      q.addColorStop(0, rgba([Math.min(255, c2[0] + 90), Math.min(255, c2[1] + 90), Math.min(255, c2[2] + 90)], 1));
      q.addColorStop(0.55, rgba(c2, 1));
      q.addColorStop(1, rgba([(c2[0] * 0.35) | 0, (c2[1] * 0.35) | 0, (c2[2] * 0.35) | 0], 1));
      disc(cap, q);
      ctx.strokeStyle = rgba(c, 0.25 + 0.75 * x);
      ctx.lineWidth = Math.max(1, R * 0.018);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.865, 0, TAU);
      ctx.stroke();
    }
    draw(audio, cfg, t, dt) {
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer, sens = sensOf(v);
      const d = clamp(num(dt, 1 / 60), 0, 0.1), src = [audio.bass, audio.mid, audio.treble];
      for (let i = 0; i < 3; i++) {
        const x = clamp(num(src[i], 0) * sens, 0, 1);
        this.x[i] += (x - this.x[i]) * (1 - Math.exp(-d * (x > this.x[i] ? 40 : 14)));
        this.w[i] = Math.min(1, this.w[i] + d * 2.6);
        // Halka yalnız belirgin bir yükselişte doğar
        if (x > this.last[i] + 0.09 && x > 0.35 && this.w[i] > 0.45) this.w[i] = 0;
        this.last[i] += (x - this.last[i]) * (1 - Math.exp(-d * 10));
      }
      this.clear();
      const tall = H > W, long = tall ? H : W, R = Math.min(Math.min(W, H) * 0.36, long * 0.165), r = R * 0.66;
      const off = R * 1.32 + r;
      const at = (i, rad, side) => {
        const cx = W / 2 + (tall ? 0 : side * off), cy = H / 2 + (tall ? side * off : 0);
        this.cone(cx, cy, rad, this.x[i], this.w[i], tone(v, cfg, [0.05, 0.5, 0.95][i], t), tone(v, cfg, [0.25, 0.7, 0.75][i], t));
      };
      at(1, r, -1);
      at(2, r, 1);
      at(0, R, 0);
      this.finish(v, 0.5);
    }
    dispose() { super.dispose(); this.x.fill(0); this.w.fill(1); this.last.fill(0); }
  }

  // KASET — makaralar döner, etikette tayf, pencerede sarılan bant
  class Cassette extends Base {
    constructor(canvas) { super(canvas); this.a = 0; this.tape = 0; }
    reel(x, y, r, wound, c, ang) {
      const { ctx } = this;
      ctx.fillStyle = 'rgba(28,20,18,1)';
      ctx.beginPath();
      ctx.arc(x, y, wound, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.07)';
      ctx.lineWidth = Math.max(0.6, r * 0.05);
      for (let k = 1; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x, y, r + (wound - r) * (k / 4), 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(240,238,232,1)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(c, 1);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,238,232,1)';
      ctx.lineWidth = r * 0.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = ang + (k / 6) * TAU;
        ctx.moveTo(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36);
        ctx.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
      }
      ctx.stroke();
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer, sens = sensOf(v);
      const d = clamp(num(dt, 1 / 60), 0, 0.1), n = clamp((v.barCount | 0) >> 1, 12, 40);
      const lv = this.bands(audio, v, n), lvl = clamp(num(audio.level, 0) * sens, 0, 1), bass = clamp(num(audio.bass, 0) * sens, 0, 1);
      // Ses sustukça makaralar yavaşlar; bant üç dakikada bir yandan öbürüne geçer
      this.a = (this.a + d * (0.25 + lvl * 4.2)) % TAU;
      this.tape = (this.tape + d / 180) % 2;
      this.clear();
      const w = Math.min(W * 0.82, H * 0.8 * 1.56), h = w / 1.56, c0 = tone(v, cfg, 0.08, t), c1 = tone(v, cfg, 0.9, t);
      const dk = (c, k) => [(c[0] * k) | 0, (c[1] * k) | 0, (c[2] * k) | 0];
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(1 + bass * 0.018, 1 + bass * 0.018);
      ctx.translate(-w / 2, -h / 2);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, rgba(dk(c0, 0.46), 1));
      g.addColorStop(1, rgba(dk(c0, 0.2), 1));
      ctx.fillStyle = g;
      bar(ctx, 0, 0, w, h, h * 0.06);
      ctx.strokeStyle = rgba(c0, 0.85);
      ctx.lineWidth = Math.max(1, w * 0.004);
      ctx.stroke();
      // Etiket: kağıt, üstte renk şeridi, içinde tayf
      const lx = w * 0.075, ly = h * 0.09, lw = w * 0.85, lh = h * 0.62;
      ctx.fillStyle = 'rgba(238,235,226,1)';
      bar(ctx, lx, ly, lw, lh, h * 0.035);
      ctx.fillStyle = rgba(c1, 1);
      ctx.fillRect(lx, ly + lh * 0.86, lw, lh * 0.05);
      ctx.fillStyle = rgba(c0, 1);
      ctx.fillRect(lx, ly + lh * 0.92, lw, lh * 0.035);
      const slot = (lw * 0.9) / n, bw = Math.max(1, slot * (1 - gapOf(v)));
      for (let i = 0; i < n; i++) {
        const bh = Math.max(1, clamp(lv[i] * sens, 0, 1) * lh * 0.32);
        ctx.fillStyle = rgba(dk(tone(v, cfg, i / (n - 1), t), 0.88), 1);
        ctx.fillRect(lx + lw * 0.05 + i * slot + (slot - bw) / 2, ly + lh * 0.39 - bh, bw, bh);
      }
      // Pencere ve makaralar
      const px = w * 0.2, py = h * 0.375, pw = w * 0.6, ph = h * 0.235;
      ctx.fillStyle = rgba(dk(c0, 0.26), 1);
      bar(ctx, px, py, pw, ph, ph * 0.5);
      const r = ph * 0.34, y = py + ph / 2, x1 = px + ph * 0.62, x2 = px + pw - ph * 0.62;
      const f = 1 - Math.abs(this.tape - 1); // 0 → 1 → 0
      ctx.save();
      ctx.beginPath();
      ctx.rect(px + pw * 0.27, py + ph * 0.14, pw * 0.46, ph * 0.72);
      ctx.clip();
      ctx.fillStyle = rgba(dk(c0, 0.1), 1);
      ctx.fillRect(px, py, pw, ph);
      const big = pw * 0.52, small = pw * 0.29;
      ctx.fillStyle = 'rgba(58,38,30,1)';
      ctx.beginPath();
      ctx.arc(x1, y, Math.sqrt(big * big * (1 - f) + small * small * f), 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(46,30,24,1)';
      ctx.beginPath();
      ctx.arc(x2, y, Math.sqrt(big * big * f + small * small * (1 - f)), 0, TAU);
      ctx.fill();
      ctx.restore();
      this.reel(x1, y, r, r * 1.14, c1, -this.a);
      this.reel(x2, y, r, r * 1.14, c1, -this.a);
      // Alt parça: yamuk kapak ve delikler
      ctx.fillStyle = rgba(dk(c0, 0.34), 1);
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h);
      ctx.lineTo(w * 0.235, h * 0.78);
      ctx.lineTo(w * 0.765, h * 0.78);
      ctx.lineTo(w * 0.8, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(dk(c0, 0.07), 1);
      for (const [x, yy, q] of [[0.3, 0.9, 0.02], [0.42, 0.91, 0.012], [0.58, 0.91, 0.012], [0.7, 0.9, 0.02], [0.035, 0.05, 0.009], [0.965, 0.05, 0.009], [0.035, 0.95, 0.009], [0.965, 0.95, 0.009]]) {
        ctx.beginPath();
        ctx.arc(w * x, h * yy, w * q, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      this.finish(v, 0.4);
    }
  }

  // ÇERÇEVE — ekranın kenarını saran çizgi, tayfla içeri kabarır; orta bütünüyle boş
  const FR_N = 320;
  class EdgeFrame extends Base {
    draw(audio, cfg, t) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer, sens = sensOf(v);
      const m = clamp(v.barCount | 0, 12, 96), lv = this.bands(audio, v, m);
      this.clear();
      const S = Math.min(W, H), pad = S * 0.022, r = S * 0.07, amp = S * 0.17 * clamp(num(v.thickness, 0.42) * 2, 0.2, 2);
      const w = Math.max(1, W - pad * 2), h = Math.max(1, H - pad * 2), rr = Math.min(r, w / 2, h / 2);
      const sx = w - rr * 2, sy = h - rr * 2, q = (Math.PI / 2) * rr, all = 2 * (sx + sy) + 4 * q;
      // Alt orta noktadan saat yönünün tersine çevre; nokta ve içe bakan yön
      const parts = [sx / 2, q, sy, q, sx, q, sy, q, sx / 2];
      const put = (s, k) => {
        s = ((s % all) + all) % all;
        let i = 0;
        while (i < 8 && s > parts[i]) s -= parts[i++];
        // Çerçeve bütünüyle içeri kayar: köşe yayı da aynı pay kadar taşınır, çizgi kendini kesmez
        k = Math.min(k, sx * 0.45, sy * 0.45);
        const L = pad + k, T = pad + k, R = pad + w - k, B = pad + h - k, u = s / Math.max(parts[i], 1e-3), m2 = W / 2;
        if (i === 0) return ctx.lineTo(m2 + u * (R - rr - m2), B);
        if (i === 2) return ctx.lineTo(R, B - rr - u * (B - T - rr * 2));
        if (i === 4) return ctx.lineTo(R - rr - u * (R - L - rr * 2), T);
        if (i === 6) return ctx.lineTo(L, T + rr + u * (B - T - rr * 2));
        if (i === 8) return ctx.lineTo(L + rr + u * (m2 - L - rr), B);
        const j = (i - 1) / 2, a = (Math.PI / 2) * (1 - j - Math.min(1, u));
        ctx.lineTo((j < 2 ? R - rr : L + rr) + Math.cos(a) * rr, (j === 0 || j === 3 ? B - rr : T + rr) + Math.sin(a) * rr);
      };
      const val = (i) => {
        // Bas altta ortada, tiz üstte ortada: iki yan simetrik
        const f = (1 - Math.abs((i / FR_N) * 2 - 1)) * (m - 1), a = f | 0, b = Math.min(m - 1, a + 1), u = f - a, e = u * u * (3 - 2 * u);
        return Math.pow(clamp((lv[a] + (lv[b] - lv[a]) * e) * sens, 0, 1), 1.4);
      };
      const g = ctx.createLinearGradient(0, H, 0, 0);
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, rgba(tone(v, cfg, i / 6, t), 1));
      const lw = lineOf(v, W, H);
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.fillStyle = ctx.strokeStyle = g;
      ctx.beginPath();
      for (let i = 0; i <= FR_N; i++) put((i / FR_N) * all, val(i) * amp);
      ctx.closePath();
      ctx.lineWidth = lw;
      ctx.stroke();
      // Çizgi ile kenar arası dolgu
      ctx.rect(0, 0, W, H);
      ctx.globalAlpha = 0.28;
      ctx.fill('evenodd');
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = Math.max(1, lw * 0.5);
      ctx.beginPath();
      for (let i = 0; i <= FR_N; i++) put((i / FR_N) * all, val(i) * amp * 1.5 + lw * 1.5);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      this.finish(v, 1);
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
    bellpeaks: BellPeaks,
    halfring: HalfRing,
    dotring: DotRing,
    sinebundle: SineBundle,
    speaker: Speaker,
    cassette: Cassette,
    edgeframe: EdgeFrame,
  });
})();
