/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ŞEKİL KATMANI (#1177) — saf model ve geometri, DOM yok.

   Bir şekil katmanı sıralı bir şekil listesi taşır (`settings.shape.items`):
   alt bant çubuğu + simge + etiket kutusu tek katman olabilir. Katman
   `kind: 'visualizer', type: 'shape'` olarak saklanır: eski sürüm bu modu
   tanımaz ve katmanı saydam bırakır (layers.js: modsuz görselleştirici
   temizlenir), istisna atmaz.

   Konum (x, y) tuvalin oranı, merkez. Boyut (w, h), kenar kalınlığı ve gölge
   kısa kenarın oranı: daire her en-boyda daire kalır. Dönüş derece.

   Sese tepki hazır kalıplarla (nabız, bas, salınım, düzey); metin katmanının
   "Bas Nabzı" gibi modun içinde hesaplanır. Her sayısal alan ayrıca
   modülasyon matrisinin noktalı yolla hedefi olabilir
   (`layers.N.settings.shape.items.K.w`). */
(function () {
  const TYPES = ['rect', 'ellipse', 'line', 'arrow', 'polygon', 'star', 'path'];
  const FILLS = ['none', 'solid', 'linear', 'radial'];
  const DASHES = ['solid', 'dash', 'dot', 'dashdot'];
  const CAPS = ['butt', 'round', 'square'];
  const JOINS = ['miter', 'round', 'bevel'];
  const HEADS = ['triangle', 'open', 'none'];
  const REACTS = ['none', 'pulse', 'bass', 'wobble', 'level'];
  const BLENDS = ['normal', 'add', 'screen', 'multiply', 'overlay'];
  const MAX_ITEMS = 64;
  // Özel renge geçince başlangıç renkleri (panel bunları kullanır; tema dışı sabit renk panelde yok)
  const CUSTOM = Object.freeze({ light: '#ffffff', accent: '#7c5cff', dark: '#000000' });
  const MAX_POINTS = 64;

  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (v, list, d) => (list.indexOf(v) >= 0 ? v : d);
  const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  // Renk: #hex ya da tema paletinden konum 'theme:0..1'
  const color = (v, d) => (typeof v === 'string' && (HEX.test(v) || /^theme:(0(\.\d+)?|1(\.0+)?)$/.test(v)) ? v : d);
  let seq = 0;
  const newId = () => 'shp_' + Date.now().toString(36) + '_' + (seq++).toString(36);

  // Tür başına başlangıç ölçüsü (yeni şekil)
  const PRESETS = {
    rect: { w: 0.5, h: 0.18, radius: 0.2 },
    ellipse: { w: 0.3, h: 0.3 },
    line: { w: 0.5, h: 0, fill: 'none', strokeWidth: 0.012 },
    arrow: { w: 0.45, h: 0, fill: 'none', strokeWidth: 0.014, head: 'triangle', headSize: 4 },
    polygon: { w: 0.3, h: 0.3, sides: 6 },
    star: { w: 0.32, h: 0.32, sides: 5, inner: 0.45 },
    path: { w: 0.3, h: 0.3, points: [[-0.5, 0.5], [0, -0.5], [0.5, 0.5]] },
  };

  function normalizeShape(s, i) {
    const o = s && typeof s === 'object' ? s : {};
    const type = pick(o.type, TYPES, 'rect');
    const p = PRESETS[type];
    const lineLike = type === 'line' || type === 'arrow';
    const pts = Array.isArray(o.points) ? o.points : p.points;
    return {
      id: typeof o.id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o.id) ? o.id : 'shp_' + (i == null ? newId() : i),
      type,
      name: typeof o.name === 'string' ? o.name.slice(0, 60) : '',
      visible: o.visible !== false,
      x: clamp(num(o.x, 0.5), -1, 2),
      y: clamp(num(o.y, 0.5), -1, 2),
      w: clamp(num(o.w, p.w), 0, 4),
      h: lineLike ? 0 : clamp(num(o.h, p.h), 0, 4),
      rotation: clamp(num(o.rotation, 0), -3600, 3600),
      // Köşe yuvarlaklığı: kısa kenarın yarısının oranı; köşe başına isteğe bağlı [sol üst, sağ üst, sağ alt, sol alt]
      radius: clamp(num(o.radius, p.radius == null ? 0 : p.radius), 0, 1),
      radii: Array.isArray(o.radii) && o.radii.length === 4 ? o.radii.map((r) => clamp(num(r, 0), 0, 1)) : null,
      sides: Math.round(clamp(num(o.sides, p.sides || 6), 3, 24)),
      inner: clamp(num(o.inner, p.inner == null ? 0.45 : p.inner), 0.05, 0.95),
      points: (pts || []).slice(0, MAX_POINTS).filter((q) => Array.isArray(q) && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1])))
        .map((q) => [clamp(Number(q[0]), -2, 2), clamp(Number(q[1]), -2, 2)]),
      closed: o.closed !== false,
      fill: pick(o.fill, FILLS, p.fill || 'solid'),
      fillColor: color(o.fillColor, 'theme:0'),
      fillColor2: color(o.fillColor2, 'theme:1'),
      gradAngle: clamp(num(o.gradAngle, 90), -360, 360),
      strokeWidth: clamp(num(o.strokeWidth, p.strokeWidth == null ? 0 : p.strokeWidth), 0, 0.2),
      strokeColor: color(o.strokeColor, lineLike ? 'theme:0' : '#ffffff'),
      dash: pick(o.dash, DASHES, 'solid'),
      cap: pick(o.cap, CAPS, lineLike ? 'round' : 'butt'),
      join: pick(o.join, JOINS, 'round'),
      head: pick(o.head, HEADS, p.head || 'triangle'),
      headSize: clamp(num(o.headSize, p.headSize || 4), 1, 20),
      bothEnds: o.bothEnds === true,
      shadowBlur: clamp(num(o.shadowBlur, 0), 0, 0.2),
      shadowX: clamp(num(o.shadowX, 0), -0.2, 0.2),
      shadowY: clamp(num(o.shadowY, 0.01), -0.2, 0.2),
      shadowColor: color(o.shadowColor, '#000000'),
      shadowOpacity: clamp(num(o.shadowOpacity, 0.6), 0, 1),
      opacity: clamp(num(o.opacity, 1), 0, 1),
      blend: pick(o.blend, BLENDS, 'normal'),
      react: pick(o.react, REACTS, 'none'),
      reactAmount: clamp(num(o.reactAmount, 0.5), 0, 2),
    };
  }

  function normalizeShapes(list) {
    return (Array.isArray(list) ? list : []).slice(0, MAX_ITEMS).map((s, i) => normalizeShape(s, i));
  }

  function makeShape(type, over) {
    return normalizeShape(Object.assign({ type, id: newId() }, PRESETS[type] || {}, over || {}));
  }

  /* Köşe yarıçapları piksel: [sol üst, sağ üst, sağ alt, sol alt]; komşu iki
     yarıçapın toplamı kenarı aşmaz (CSS kuralı gibi orantılı küçülür). */
  function cornerRadii(wPx, hPx, radius, radii) {
    const base = Math.min(wPx, hPx) / 2;
    let r = (radii || [radius, radius, radius, radius]).map((k) => Math.max(0, k) * base);
    const f = Math.min(1,
      wPx / Math.max(1e-9, r[0] + r[1]), wPx / Math.max(1e-9, r[3] + r[2]),
      hPx / Math.max(1e-9, r[0] + r[3]), hPx / Math.max(1e-9, r[1] + r[2]));
    if (f < 1) r = r.map((k) => k * f);
    return r;
  }

  /* Düzgün çokgen ya da yıldız: merkezde, yarıçap (rx, ry) elips içinde, ilk
     köşe yukarıda. inner verilirse yıldız (2n köşe). */
  function polygonPoints(n, rx, ry, inner) {
    const sides = Math.max(3, Math.round(n));
    const star = inner != null;
    const k = star ? sides * 2 : sides;
    const out = [];
    for (let i = 0; i < k; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / k;
      const f = star && i % 2 === 1 ? inner : 1;
      out.push([Math.cos(a) * rx * f, Math.sin(a) * ry * f]);
    }
    return out;
  }

  /* Ok: yatay, merkezde, toplam uzunluk len. Gövde ucu başın tabanında biter
     (kalın çizgide uç başın dışına taşmasın). Döner: { shaft: [x0, x1],
     heads: [[[x,y],[x,y],[x,y]], …] } */
  function arrowGeometry(len, stroke, headSize, head, bothEnds) {
    const half = len / 2;
    const hl = head === 'none' ? 0 : Math.min(len * (bothEnds ? 0.45 : 0.9), Math.max(stroke, 1) * headSize);
    const hw = hl * 0.6;
    const heads = [];
    let x0 = -half;
    let x1 = half;
    if (hl > 0) {
      heads.push([[half - hl, -hw], [half, 0], [half - hl, hw]]);
      if (head === 'triangle') x1 = half - hl * 0.6;
      if (bothEnds) {
        heads.push([[-half + hl, -hw], [-half, 0], [-half + hl, hw]]);
        if (head === 'triangle') x0 = -half + hl * 0.6;
      }
    }
    return { shaft: [x0, x1], heads, headLen: hl };
  }

  // Kesik çizgi deseni (piksel), kenar kalınlığına göre ölçekli
  function dashPattern(name, strokePx) {
    const s = Math.max(1, strokePx);
    if (name === 'dash') return [s * 3, s * 2];
    if (name === 'dot') return [s * 0.01, s * 2];
    if (name === 'dashdot') return [s * 3, s * 1.6, s * 0.01, s * 1.6];
    return [];
  }

  // Doğrusal gradyanın uçları: açı derece (0 = soldan sağa, 90 = yukarıdan aşağıya)
  function gradientEnds(angle, wPx, hPx) {
    const a = (num(angle, 90) * Math.PI) / 180;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const half = (Math.abs(wPx * c) + Math.abs(hPx * s)) / 2;
    return [-c * half, -s * half, c * half, s * half];
  }

  // Şeklin yerel (dönmemiş) kutusunun piksel yarı ölçüleri
  function halfSize(s, minDim) {
    const lineLike = s.type === 'line' || s.type === 'arrow';
    const w = s.w * minDim;
    const h = lineLike ? Math.max(s.strokeWidth * minDim, 1) : s.h * minDim;
    return [w / 2, h / 2];
  }

  /* Dönmüş şeklin eksene hizalı kutusu (piksel), kenar, gölge ve ok başı
     payı dahil. Düzen editörü ve kirli alan için. */
  function bounds(s, W, H, scale) {
    const minDim = Math.min(W, H);
    const k = num(scale, 1);
    let [hw, hh] = halfSize(s, minDim);
    if (s.type === 'arrow') hh = Math.max(hh, arrowGeometry(s.w * minDim, s.strokeWidth * minDim, s.headSize, s.head, s.bothEnds).headLen * 0.6);
    hw *= k;
    hh *= k;
    const a = (s.rotation * Math.PI) / 180;
    const c = Math.abs(Math.cos(a));
    const n = Math.abs(Math.sin(a));
    const pad = (s.strokeWidth * minDim) / 2 + 1;
    const ex = hw * c + hh * n + pad;
    const ey = hw * n + hh * c + pad;
    const cx = s.x * W;
    const cy = s.y * H;
    const sh = s.shadowBlur > 0 ? (s.shadowBlur * 2 + Math.max(Math.abs(s.shadowX), Math.abs(s.shadowY))) * minDim : 0;
    return { x: cx - ex - sh, y: cy - ey - sh, w: (ex + sh) * 2, h: (ey + sh) * 2 };
  }

  function unionBounds(list) {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const b of list) {
      if (!b) continue;
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    }
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }

  /* SESE TEPKİ. state: şekil başına { pulse } (kareler arası). Döner
     { scale, opacity, rotation } çarpan/ek. Belirlenimci: yalnız ses karesi
     ve `t`; dışa aktarma kare kare aynı. */
  function reactState(s, audio, t, dt, state) {
    const out = { scale: 1, opacity: 1, rotation: 0 };
    if (!s || s.react === 'none' || !(s.reactAmount > 0)) return out;
    const a = audio || {};
    const amt = s.reactAmount;
    const st = state || {};
    const step = clamp(num(dt, 1 / 60), 0, 0.1);
    if (s.react === 'pulse') {
      // Önce sönüm, sonra vuruş: vuruş karesinde tam nabız
      st.pulse = Math.max(0, num(st.pulse, 0) - step / 0.22);
      if (a.beat) st.pulse = 1;
      const e = st.pulse * st.pulse;
      out.scale = 1 + 0.18 * amt * e;
    } else if (s.react === 'bass') {
      out.scale = 1 + 0.35 * amt * clamp(num(a.bass, 0), 0, 1.4);
    } else if (s.react === 'wobble') {
      const lv = clamp(num(a.level, 0), 0, 1.4);
      out.rotation = Math.sin(num(t, 0) * 7) * 14 * amt * (0.25 + lv);
      out.scale = 1 + 0.06 * amt * lv;
    } else if (s.react === 'level') {
      out.opacity = clamp(0.15 + 0.85 * clamp(num(a.level, 0) * (0.6 + amt), 0, 1), 0, 1);
    }
    return out;
  }

  const isReactive = (list) => (list || []).some((s) => s && s.visible !== false && s.react && s.react !== 'none' && s.reactAmount > 0);

  // Değişmeyen çizimi atlamak için imza (sırası ve her alanı)
  function signature(list) {
    return JSON.stringify(list || []);
  }

  // Tema konumunu (theme:0..1) ya da hex'i hex'e çevirir; palet tema renkleri
  function resolveColor(v, palette) {
    if (typeof v !== 'string') return '#ffffff';
    const m = /^theme:(.+)$/.exec(v);
    if (!m) return v;
    const cols = Array.isArray(palette) && palette.length ? palette : ['#ffffff', '#7c5cff'];
    const pos = clamp(Number(m[1]) || 0, 0, 1) * (cols.length - 1);
    return cols[Math.round(pos)] || cols[0];
  }

  const api = {
    TYPES, FILLS, DASHES, CAPS, JOINS, HEADS, REACTS, BLENDS, MAX_ITEMS, PRESETS, CUSTOM,
    normalizeShape, normalizeShapes, makeShape, cornerRadii, polygonPoints, arrowGeometry, dashPattern,
    gradientEnds, halfSize, bounds, unionBounds, reactState, isReactive, signature, resolveColor, newId,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVShapes = api;
})();
