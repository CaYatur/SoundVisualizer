/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ŞEKİL KATMANI ÇİZİCİSİ (#1177).

   Şekiller 2B yollarla çizilir (metin gibi keskin kenar). Sese tepki veren
   şekil yoksa ve ayar, tuval boyu ve palet değişmediyse kare hiç çizilmez:
   katman tuvali bir önceki kareyi tutar, statik şekil kare başına neredeyse
   bedava. Canlı pencere, önizleme ve dışa aktarıcı aynı çiziciyi kullanır. */
(function () {
  const S = () => window.SVShapes;
  const COMPOSITE = { normal: 'source-over', add: 'lighter', screen: 'screen', multiply: 'multiply', overlay: 'overlay' };

  function hexA(hex, a) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(hex || '');
    if (!m) return hex;
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const al = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Math.max(0, Math.min(1, al * a)) + ')';
  }

  function palette(cfg) {
    const c = cfg && cfg.background && cfg.background.gradient && cfg.background.gradient.colors;
    return Array.isArray(c) && c.length ? c : ['#ffffff', '#7c5cff'];
  }

  class ShapeMode {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sig = '';
      this.state = new Map(); // şekil kimliği → tepki durumu
      this.layoutBounds = null;
      // Katman efekti varken false (layers.js): tuval her karede yeniden çizilir
      this.keepFrame = true;
      this._list = null;
      this._src = null;
      this._raw = '';
    }
    resize() { this.sig = ''; }

    /* Önbellek dizinin KİMLİĞİNE değil içeriğine bağlı. Panel önizlemesi panelin
       yapılandırma nesnelerini paylaşıyor: hizala, dağıt, ok tuşu ve denetçi
       alanları aynı diziyi yerinde değiştiriyordu; kimlik aynı kaldığı için eski
       liste çiziliyor, imza da değişmediğinden şekil önizlemede yerinde
       kalıyordu (#1177). Ham metin aynı zamanda yeniden çizim imzası. */
    _items(cfg) {
      const src = cfg && cfg.shape && Array.isArray(cfg.shape.items) ? cfg.shape.items : [];
      let raw = '';
      try { raw = JSON.stringify(src); } catch { raw = String(Math.random()); }
      if (src !== this._src || raw !== this._raw) { this._src = src; this._raw = raw; this._list = S().normalizeShapes(src); }
      return this._list;
    }

    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      if (!S() || !ctx) return;
      const list = this._items(cfg);
      const pal = palette(cfg);
      const reactive = S().isReactive(list);
      const sig = W + 'x' + H + '|' + pal.join(',') + '|' + this._raw;
      // Statik şekil: değişmediyse tuval önceki kareyi tutuyor
      if (!reactive && this.keepFrame && sig === this.sig) return;
      this.sig = reactive || !this.keepFrame ? '' : sig;
      ctx.clearRect(0, 0, W, H);
      const minDim = Math.min(W, H);
      const boxes = [];
      for (const s of list) {
        if (!s.visible) continue;
        let st = this.state.get(s.id);
        if (!st) { st = {}; this.state.set(s.id, st); }
        const r = S().reactState(s, audio, t, dt, st);
        this._one(ctx, s, W, H, minDim, pal, r);
        const b = S().bounds(Object.assign({}, s, { rotation: s.rotation + r.rotation, x: s.x + (r.dx * Math.min(W, H)) / Math.max(1, W), y: s.y + (r.dy * Math.min(W, H)) / Math.max(1, H) }), W, H, r.scale * Math.max(1, r.sx));
        if (b) boxes.push(b);
      }
      const u = S().unionBounds(boxes);
      // Yerleşim kutusu (#534): düzen editörü bunu okur
      this.layoutBounds = u && W > 0 && H > 0 ? { x: u.x / W, y: u.y / H, w: u.w / W, h: u.h / H } : null;
    }

    _paint(ctx, s, which, hw, hh, pal) {
      if (which === 'fill') {
        if (s.fill === 'none') return null;
        const c1 = S().resolveColor(s.fillColor, pal);
        if (s.fill === 'solid') return c1;
        const c2 = S().resolveColor(s.fillColor2, pal);
        let g;
        if (s.fill === 'radial') g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, Math.max(hw, hh)));
        else {
          const e = S().gradientEnds(s.gradAngle, hw * 2, hh * 2);
          g = ctx.createLinearGradient(e[0], e[1], e[2], e[3]);
        }
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        return g;
      }
      return S().resolveColor(s.strokeColor, pal);
    }

    _one(ctx, s, W, H, minDim, pal, r) {
      const [hw, hh] = S().halfSize(s, minDim);
      if (!(hw > 0) && s.type !== 'path') return;
      const strokePx = s.strokeWidth * minDim;
      ctx.save();
      ctx.translate(s.x * W + r.dx * minDim, s.y * H + r.dy * minDim);
      ctx.rotate(((s.rotation + r.rotation) * Math.PI) / 180);
      if (r.scale !== 1 || r.sx !== 1) ctx.scale(r.scale * r.sx, r.scale);
      ctx.globalAlpha = Math.max(0, Math.min(1, s.opacity * r.opacity));
      ctx.globalCompositeOperation = COMPOSITE[s.blend] || 'source-over';
      // Gölge yalnız bulanıklık açıkken (kayma tek başına sert bir kopya çiziyordu)
      if (s.shadowBlur > 0) {
        ctx.shadowColor = hexA(S().resolveColor(s.shadowColor, pal), s.shadowOpacity);
        ctx.shadowBlur = s.shadowBlur * minDim;
        ctx.shadowOffsetX = s.shadowX * minDim;
        ctx.shadowOffsetY = s.shadowY * minDim;
      }
      ctx.lineWidth = strokePx;
      ctx.lineCap = s.cap;
      ctx.lineJoin = s.join;
      ctx.setLineDash(S().dashPattern(s.dash, strokePx));
      const fill = this._paint(ctx, s, 'fill', hw, hh, pal);
      const stroke = strokePx > 0 ? this._paint(ctx, s, 'stroke', hw, hh, pal) : null;

      if (s.type === 'line' || s.type === 'arrow') {
        const len = hw * 2;
        const g = s.type === 'arrow' ? S().arrowGeometry(len, strokePx, s.headSize, s.head, s.bothEnds) : { shaft: [-hw, hw], heads: [] };
        const col = S().resolveColor(s.strokeColor, pal);
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1, strokePx);
        ctx.beginPath();
        ctx.moveTo(g.shaft[0], 0);
        ctx.lineTo(g.shaft[1], 0);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const hd of g.heads) {
          ctx.beginPath();
          ctx.moveTo(hd[0][0], hd[0][1]);
          ctx.lineTo(hd[1][0], hd[1][1]);
          ctx.lineTo(hd[2][0], hd[2][1]);
          if (s.head === 'triangle') { ctx.closePath(); ctx.fillStyle = col; ctx.fill(); } else ctx.stroke();
        }
        ctx.restore();
        return;
      }

      ctx.beginPath();
      if (s.type === 'rect') {
        const rr = S().cornerRadii(hw * 2, hh * 2, s.radius, s.radii);
        if (ctx.roundRect) ctx.roundRect(-hw, -hh, hw * 2, hh * 2, rr);
        else ctx.rect(-hw, -hh, hw * 2, hh * 2);
      } else if (s.type === 'ellipse') {
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      } else {
        const pts = s.type === 'path'
          ? s.points.map((p) => [p[0] * hw * 2, p[1] * hh * 2])
          : S().polygonPoints(s.sides, hw, hh, s.type === 'star' ? s.inner : null);
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        if (s.type !== 'path' || s.closed) ctx.closePath();
      }
      if (fill && (s.type !== 'path' || s.closed)) { ctx.fillStyle = fill; ctx.fill(); }
      // Gölge dolguya; kenar gölgesiz (çift gölge olmasın) — dolgu yoksa kenarın gölgesi kalır
      if (stroke) {
        if (fill) { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  window.SVModes = window.SVModes || {};
  window.SVModes.shape = ShapeMode;
})();
