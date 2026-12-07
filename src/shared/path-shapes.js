/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇİZİM YOLU — saf geometri, DOM yok. "Çizim Yolu" görselleştiricisi (pathviz)
   ve paneldeki yol düzenleyicisi aynı kodu kullanır.

   Yol, merkezi (0, 0) olan birim kutuda noktalar: x ve y -0,5..0,5, y aşağı.
   Kutu çizimde kısa kenarın oranıyla ölçeklenir; üçgen her en-boyda üçgen kalır.

   Barlar yolun üstüne yay uzunluğuna göre EŞİT aralıkla dizilir (köşe sayısı
   değil): uzun kenar daha çok bar alır. Her barın yönü yolun normali. "Dış"
   yönü yolun çizim yönüne bağlı değil: kapalı yolda işaretli alandan bulunur,
   saat yönünde ya da tersine çizilen aynı üçgen aynı barları verir. Açık yolda
   (çizgi, dalga) "dış" yolun sol yanı (soldan sağa çizgide yukarı). */
(function () {
  const TAU = Math.PI * 2;
  const MAX_POINTS = 96;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

  function ring(n, r, phase, rIn) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * TAU;
      const rr = rIn != null && (i & 1) ? rIn : r;
      out.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    return out;
  }
  function heart() {
    const out = [];
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const x = 16 * Math.pow(Math.sin(a), 3);
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      out.push([x / 34, (y + 2.5) / 34]);
    }
    return out;
  }
  function sine() {
    const out = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      out.push([u - 0.5, Math.sin(u * TAU) * 0.22]);
    }
    return out;
  }
  const r4 = (p) => [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000];

  /* Hazır şekiller. Her biri düzenleyicide başlangıç noktasıdır: kullanıcı bir
     noktayı oynatınca şekil "özel" olur ve noktalar ayara kopyalanır. */
  const PRESETS = {
    triangle: { label: 'Üçgen', closed: true, points: [[0, -0.47], [0.5, 0.4], [-0.5, 0.4]] },
    square: { label: 'Kare', closed: true, points: [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]] },
    trapezoid: { label: 'Yamuk', closed: true, points: [[-0.27, -0.36], [0.27, -0.36], [0.5, 0.36], [-0.5, 0.36]] },
    diamond: { label: 'Elmas', closed: true, points: [[0, -0.5], [0.4, 0], [0, 0.5], [-0.4, 0]] },
    hexagon: { label: 'Altıgen', closed: true, points: ring(6, 0.5, -Math.PI / 2).map(r4) },
    star: { label: 'Yıldız', closed: true, points: ring(10, 0.5, -Math.PI / 2, 0.22).map(r4) },
    heart: { label: 'Kalp', closed: true, points: fit(heart()).map((q) => r4([q[0] * 0.96, q[1] * 0.96])) },
    circle: { label: 'Daire', closed: true, points: ring(48, 0.48, -Math.PI / 2).map(r4) },
    line: { label: 'Çizgi', closed: false, points: [[-0.5, 0.2], [0.5, 0.2]] },
    sine: { label: 'Dalga Çizgisi', closed: false, points: sine().map(r4) },
  };
  const PRESET_IDS = Object.keys(PRESETS);

  /* Ayardan çizilecek yol: { points, closed }. Özel noktalar geçersizse (iki
     noktadan az, sayı değil) hazır şekle düşer; bozuk kayıt boş ekran vermez. */
  function cleanPoints(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, MAX_POINTS)
      .filter((q) => Array.isArray(q) && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1])))
      .map((q) => [clamp(Number(q[0]), -1, 1), clamp(Number(q[1]), -1, 1)]);
  }
  function resolve(v) {
    const o = v || {};
    if (o.pathShape === 'custom') {
      const pts = cleanPoints(o.pathPoints);
      if (pts.length >= 2) return { points: pts, closed: o.pathClosed !== false && pts.length >= 3 };
    }
    const p = PRESETS[o.pathShape] || PRESETS.triangle;
    return { points: p.points, closed: p.closed };
  }

  // İşaretli alan (y aşağı): > 0 ekranda saat yönü
  function signedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  /* Yolu n eşit aralıklı noktaya böler. Yazılan diziler (uzunluk ≥ n):
     x, y (birim kutuda konum), nx, ny (dışa bakan birim normal).
     smooth 0..1: köşelerde normalin komşularla ortalanma genişliği (0 keskin:
     her kenarın barları kenara dik, köşede yelpaze açılır). Dönen: toplam uzunluk. */
  function sample(path, n, out, smooth) {
    const pts = path.points;
    const closed = !!path.closed && pts.length >= 3;
    const segs = closed ? pts.length : pts.length - 1;
    if (segs < 1 || n < 1) return 0;
    // Kenar uzunlukları (çağrı başına; nokta sayısı ≤ 96, ayırma yok)
    let total = 0;
    for (let s = 0; s < segs; s++) {
      const p = pts[s];
      const q = pts[(s + 1) % pts.length];
      total += Math.hypot(q[0] - p[0], q[1] - p[1]);
    }
    if (!(total > 0)) return 0;
    const sign = closed ? (signedArea(pts) >= 0 ? 1 : -1) : 1;
    let seg = 0;
    let segStart = 0;
    let segLen = Math.hypot(pts[1 % pts.length][0] - pts[0][0], pts[1 % pts.length][1] - pts[0][1]);
    for (let i = 0; i < n; i++) {
      const d = closed ? ((i + 0.5) / n) * total : (n === 1 ? 0.5 : i / (n - 1)) * total;
      while (seg < segs - 1 && d > segStart + segLen) {
        segStart += segLen;
        seg++;
        const p = pts[seg];
        const q = pts[(seg + 1) % pts.length];
        segLen = Math.hypot(q[0] - p[0], q[1] - p[1]);
      }
      const p = pts[seg];
      const q = pts[(seg + 1) % pts.length];
      const k = segLen > 0 ? clamp((d - segStart) / segLen, 0, 1) : 0;
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      out.x[i] = p[0] + dx * k;
      out.y[i] = p[1] + dy * k;
      // Dış normal: saat yönünde (y aşağı) (dy, -dx)
      out.nx[i] = (sign * dy) / len;
      out.ny[i] = (sign * -dx) / len;
    }
    const w = Math.round(clamp(num(smooth, 0), 0, 1) * Math.max(0, n / 12));
    if (w > 0) {
      // Kutu süzgeci; tmp dizileri çağıranın (ayırma yok)
      const tx = out.tx;
      const ty = out.ty;
      for (let i = 0; i < n; i++) {
        let sx = 0;
        let sy = 0;
        for (let j = -w; j <= w; j++) {
          let m = i + j;
          if (closed) m = (m + n) % n;
          else m = clamp(m, 0, n - 1);
          sx += out.nx[m];
          sy += out.ny[m];
        }
        const l = Math.hypot(sx, sy) || 1;
        tx[i] = sx / l;
        ty[i] = sy / l;
      }
      for (let i = 0; i < n; i++) { out.nx[i] = tx[i]; out.ny[i] = ty[i]; }
    }
    return total;
  }

  /* Serbest çizimin sadeleştirilmesi (Ramer–Douglas–Peucker): elle çizilen yüzlerce
     noktadan şekli koruyan birkaç düzinesi kalır. eps birim kutuda. */
  function simplify(pts, eps) {
    if (!Array.isArray(pts) || pts.length < 3) return (pts || []).slice();
    const e = num(eps, 0.01);
    const keep = new Uint8Array(pts.length);
    keep[0] = 1;
    keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      const p = pts[a];
      const q = pts[b];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const L = Math.hypot(dx, dy);
      let best = -1;
      let at = -1;
      for (let i = a + 1; i < b; i++) {
        /* Uçlar çakışıyorsa (başa dönen kapalı çizim) doğruya değil o noktaya uzaklık;
           yoksa bütün ara noktalar "doğrunun üstünde" sayılıp şekil iki noktaya iniyordu. */
        const d = L > 1e-9
          ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + q[0] * p[1] - q[1] * p[0]) / L
          : Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]);
        if (d > best) { best = d; at = i; }
      }
      if (best > e && at > 0) {
        keep[at] = 1;
        stack.push([a, at], [at, b]);
      }
    }
    const out = [];
    for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(r4(pts[i]));
    return out.slice(0, MAX_POINTS);
  }

  /* Noktaları birim kutuya sığdırır (oran korunur, ortalanır). Serbest çizim
     düzenleyicinin bir köşesinde kalsa da şekil kutunun tamamını kullanır. */
  function fit(pts) {
    if (!Array.isArray(pts) || !pts.length) return [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    const s = Math.max(x1 - x0, y1 - y0);
    if (!(s > 1e-6)) return pts.map(r4);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    return pts.map((p) => r4([(p[0] - cx) / s, (p[1] - cy) / s]));
  }

  const api = { PRESETS, PRESET_IDS, MAX_POINTS, resolve, cleanPoints, signedArea, sample, simplify, fit };
  if (typeof window !== 'undefined') window.SVPathShapes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
