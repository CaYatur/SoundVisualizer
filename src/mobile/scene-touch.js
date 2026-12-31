/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNEDE DOKUNMA: hesap ve çizim (parmakları src/mobile/shell-touch.js izler).

   - Görünüm { x, y, s, a }: iki parmakla kaydırma (ekranın oranı), yakınlık ve açı. Sahnenin
     kutusuna CSS dönüşümü olarak uygulanır; katmanlar ve kayıtlı sahne değişmez. Sahne her
     açıda ekranı doldurur: döndükçe gereken kadar kendiliğinden büyür, köşede siyah kalmaz.
   - Çizgi: tek parmağın geçtiği yol, çalan sesin dalgasıyla titreşir ve iki saniyede söner.
     Fareyle etkileşen MilkDrop presetleri de aynı parmağı görür.

   Aynı dosya TV ve canlı kayıt sayfasında da çalışır: telefon parmakları oraya yollar
   (android-host.js, `touch`), orada kendi boyuna göre çizilir. */
(function (root, make) {
  const api = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SVSceneTouch = api;
})(typeof window !== 'undefined' ? window : null, function () {
  const MAX_ZOOM = 6;
  const LIFE = 2000; // çizginin ömrü (ms)
  const MAX_POINTS = 240;
  const MAX_STROKES = 8;
  const BACK_MS = 260;
  const REST = Object.freeze({ x: 0, y: 0, s: 1, a: 0 });
  const num = (v, d) => (Number.isFinite(v) ? v : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** Açıyı −π…π aralığına getirir. */
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

  /** Bu açıda ekranı boşluksuz dolduran en küçük büyütme. */
  function cover(a, w, h) {
    const c = Math.abs(Math.cos(a));
    const s = Math.abs(Math.sin(a));
    return Math.max((w * c + h * s) / w, (w * s + h * c) / h);
  }

  /** Görünümü sınırlar: yakınlık en az `cover`, kaydırma sahnenin kenarını ekrana sokmaz. */
  function fit(v, w, h) {
    const a = wrap(num(v && v.a, 0));
    const s = clamp(num(v && v.s, 1), cover(a, w, h), Math.max(MAX_ZOOM, cover(a, w, h)));
    const c = Math.cos(a);
    const n = Math.sin(a);
    // Kaydırma sahnenin kendi eksenlerinde: orada boşta kalan pay kadar
    const px = num(v && v.x, 0) * w;
    const py = num(v && v.y, 0) * h;
    const freeX = Math.max(0, (s * w - (w * Math.abs(c) + h * Math.abs(n))) / 2);
    const freeY = Math.max(0, (s * h - (w * Math.abs(n) + h * Math.abs(c))) / 2);
    const lx = clamp(px * c + py * n, -freeX, freeX);
    const ly = clamp(-px * n + py * c, -freeY, freeY);
    return { x: (lx * c - ly * n) / w, y: (lx * n + ly * c) / h, s, a };
  }

  const isRest = (v) => !v || (Math.abs(v.s - 1) < 0.005 && Math.abs(v.a) < 0.005 && Math.abs(v.x) < 0.002 && Math.abs(v.y) < 0.002);

  /** İki parmağın önceki ve şimdiki yeri (piksel) → yeni görünüm. Parmakların altındaki nokta
      parmaklarla birlikte gider. `z` istenen yakınlık, `s` uygulanan: dönerken köşe için eklenen
      büyütme geri çevrilince kalmasın. */
  function pinch(v, from, to, w, h) {
    const d = (p) => Math.max(24, Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y));
    const ang = (p) => Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x);
    const mid = (p) => ({ x: (p[0].x + p[1].x) / 2 - w / 2, y: (p[0].y + p[1].y) / 2 - h / 2 });
    const z = clamp((v.z || v.s) * d(to) / d(from), 1, MAX_ZOOM);
    const t = wrap(ang(to) - ang(from));
    const s = Math.max(z, cover(v.a + t, w, h));
    const k = s / v.s;
    const m0 = mid(from);
    const m1 = mid(to);
    const rx = (v.x * w - m0.x) * k;
    const ry = (v.y * h - m0.y) * k;
    const c = Math.cos(t);
    const n = Math.sin(t);
    return Object.assign(fit({ x: (m1.x + rx * c - ry * n) / w, y: (m1.y + rx * n + ry * c) / h, s, a: v.a + t }, w, h), { z });
  }

  /** Dik açılara yakın bırakılan görünüm oraya oturur; elle tam 0° bulmak zor. */
  function settle(v, w, h) {
    const q = Math.round(v.a / (Math.PI / 2)) * (Math.PI / 2);
    const z = v.z || v.s;
    return Object.assign(fit({ x: v.x, y: v.y, s: z, a: Math.abs(v.a - q) < 0.09 ? q : v.a }, w, h), { z });
  }

  /** Ekran noktasının (0..1) sahne içindeki yeri (0..1). */
  function toScene(v, x, y, w, h) {
    const dx = (x - 0.5 - v.x) * w;
    const dy = (y - 0.5 - v.y) * h;
    const c = Math.cos(v.a);
    const n = Math.sin(v.a);
    return { x: (dx * c + dy * n) / v.s / w + 0.5, y: (-dx * n + dy * c) / v.s / h + 0.5 };
  }

  /** Çizginin dalgalı hâli: noktalar arası `step` pikselde bir örnek, yolun dikine ses dalgası.
      pts: [{ x, y, t }] piksel; wave: 0..255 (128 = sessiz). Döner: [{ x, y, k }], k: kalan ömür 0..1. */
  function wavy(pts, wave, amp, now, step) {
    const out = [];
    // Kısık seste de titreşim görülsün: dalganın kendi tepesine göre (sessizlikte düz)
    let peak = 0;
    for (let j = 0; wave && j < wave.length; j += 3) peak = Math.max(peak, Math.abs(wave[j] - 128));
    const gain = peak < 3 ? 0 : 1 / Math.max(28, peak);
    let i = 0;
    for (let k = 1; k < pts.length; k++) {
      const p = pts[k - 1];
      const q = pts[k];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      if (!(len > 0)) continue;
      const nx = -(q.y - p.y) / len;
      const ny = (q.x - p.x) / len;
      const n = Math.max(1, Math.round(len / step));
      for (let j = 0; j < n; j++) {
        const f = j / n;
        const life = clamp(1 - (now - (p.t + (q.t - p.t) * f)) / LIFE, 0, 1);
        const w = wave && wave.length ? (wave[(i * 10) % wave.length] - 128) * gain : 0;
        out.push({ x: p.x + (q.x - p.x) * f + nx * w * amp * life, y: p.y + (q.y - p.y) * f + ny * w * amp * life, k: life });
        i++;
      }
    }
    return out;
  }

  /** Sayfadaki görünen kısım: görünümü #stage'e uygular, çizgileri üst tuvale çizer. */
  function layer(doc, opts) {
    const win = doc.defaultView;
    const colors = (opts && opts.colors) || (() => []);
    let view = REST;
    let anim = null;
    let wave = null;
    let canvas = null;
    let g = null;
    let raf = 0;
    const strokes = new Map();
    const size = () => ({ w: Math.max(1, win.innerWidth), h: Math.max(1, win.innerHeight) });

    function put(v) {
      view = v;
      const st = doc.getElementById('stage');
      if (!st) return;
      const { w, h } = size();
      st.style.transform = isRest(v) ? '' : 'translate(' + (v.x * w).toFixed(2) + 'px,' + (v.y * h).toFixed(2) + 'px) rotate(' + v.a.toFixed(5) + 'rad) scale(' + v.s.toFixed(4) + ')';
    }
    /** smooth: önceki görünümden kayarak geçer (bırakınca oturma, sıfırlama). */
    function setView(v, smooth) {
      const { w, h } = size();
      const to = isRest(v) ? REST : fit(v, w, h);
      if (!smooth) { anim = null; put(to); return; }
      anim = { from: view, to, t0: win.performance.now() };
      kick();
    }

    /* MilkDrop fareyi kendi tuvalinden okuyor; parmağın sahnedeki yeri aynı yoldan verilir. */
    function mouse(type, x, y) {
      const { w, h } = size();
      const p = toScene(view, x, y, w, h);
      for (const c of doc.querySelectorAll('#stage canvas')) {
        const r = c.getBoundingClientRect();
        c.dispatchEvent(new win.MouseEvent(type, { clientX: r.left + p.x * r.width, clientY: r.top + p.y * r.height }));
      }
    }
    /** Parmak: id, 'down' | 'move' | 'up', ekrandaki yeri 0..1. */
    function point(id, phase, x, y) {
      const now = win.performance.now();
      if (phase === 'down') {
        if (strokes.size >= MAX_STROKES) strokes.delete(strokes.keys().next().value);
        strokes.set(id, { pts: [{ x, y, t: now }], open: true });
        mouse('mousedown', x, y);
      } else {
        const s = strokes.get(id);
        if (!s || !s.open) return;
        if (phase === 'move') {
          s.pts.push({ x, y, t: now });
          if (s.pts.length > MAX_POINTS) s.pts.shift();
          mouse('mousemove', x, y);
        } else { s.open = false; mouse('mouseup', x, y); mouse('mouseleave', x, y); }
      }
      kick();
    }

    function kick() { if (!raf) raf = win.requestAnimationFrame(draw); }
    function overlay(w, h) {
      if (!canvas) {
        canvas = doc.createElement('canvas');
        canvas.id = 'sv-touch';
        canvas.setAttribute('aria-hidden', 'true');
        Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '6' });
        g = canvas.getContext('2d');
      }
      const st = doc.getElementById('stage');
      if (!canvas.isConnected) st.parentNode.insertBefore(canvas, st.nextSibling);
      // Yumuşak çizgi tam çözünürlük istemiyor
      const d = Math.min(1.5, win.devicePixelRatio || 1);
      const cw = Math.round(w * d);
      const ch = Math.round(h * d);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, h);
    }
    /** line: wavy() noktaları; half: en kalın yerde yarı kalınlık. */
    function ribbon(line, half, color, alpha) {
      const n = line.length;
      if (n < 2) return;
      const side = (i, d) => {
        const p = line[Math.max(0, i - 1)];
        const q = line[Math.min(n - 1, i + 1)];
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const r = half * Math.min(1, line[i].k * 1.4) * d;
        return [line[i].x - (q.y - p.y) / len * r, line[i].y + (q.x - p.x) / len * r];
      };
      g.beginPath();
      for (let i = 0; i < n; i++) { const p = side(i, 1); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
      for (let i = n - 1; i >= 0; i--) { const p = side(i, -1); g.lineTo(p[0], p[1]); }
      g.closePath();
      const e = line[n - 1];
      const r = half * Math.min(1, e.k * 1.4);
      g.moveTo(e.x + r, e.y);
      g.arc(e.x, e.y, r, 0, Math.PI * 2, true); // şeritle aynı yönde: kesişim delinmesin
      g.fillStyle = color;
      g.globalAlpha = alpha;
      g.fill();
    }
    function draw() {
      raf = 0;
      const now = win.performance.now();
      const { w, h } = size();
      if (anim) {
        const f = clamp((now - anim.t0) / BACK_MS, 0, 1);
        const e = 1 - Math.pow(1 - f, 3);
        const A = anim.from;
        const B = anim.to;
        const mix = (k) => A[k] + (B[k] - A[k]) * e;
        put(f >= 1 ? B : fit({ x: mix('x'), y: mix('y'), s: mix('s'), a: A.a + wrap(B.a - A.a) * e }, w, h));
        if (f >= 1) anim = null;
      }
      for (const [id, s] of strokes) {
        while (s.pts.length && now - s.pts[0].t > LIFE) s.pts.shift();
        if (!s.pts.length && !s.open) strokes.delete(id);
      }
      if (strokes.size) {
        overlay(w, h);
        const amp = Math.min(w, h) * 0.07;
        const list = colors().filter(Boolean);
        let n = 0;
        for (const s of strokes.values()) {
          const line = wavy(s.pts.map((p) => ({ x: p.x * w, y: p.y * h, t: p.t })), wave, amp, now, 5);
          const color = list[n++ % (list.length || 1)] || '#ffffff';
          /* Önce renkli hâle, üstüne beyaz çekirdek: açık renkli sahnede hâle, koyuda çekirdek
             seçilir. Tek parça şerit; eskiyen ucu incelerek biter, ek yeri görünmez. */
          ribbon(line, 9, color, 0.8);
          ribbon(line, 2.4, '#ffffff', 1);
        }
        g.globalAlpha = 1;
      } else if (canvas && canvas.isConnected) {
        canvas.remove();
        canvas.width = canvas.height = 1; // boşta bellek tutmasın
      }
      if (anim || strokes.size) kick();
    }
    // Ekran döndü ya da boyu değişti: sınırlar yeni boya göre
    win.addEventListener('resize', () => { if (!isRest(view)) setView(view, false); });

    return {
      setView, point,
      view: () => view,
      feed: (time) => { wave = time; },
      /** Telefondan gelen ileti: { v: görünüm, smooth } ya da { p: [id, evre, x, y] }. */
      take(m) {
        if (!m) return;
        if (m.v) setView(m.v, !!m.smooth);
        if (Array.isArray(m.p)) point(m.p[0], m.p[1], num(m.p[2], 0.5), num(m.p[3], 0.5));
      },
      busy: () => !!anim || strokes.size > 0,
    };
  }

  return { REST, MAX_ZOOM, LIFE, wrap, cover, fit, isRest, pinch, settle, toScene, wavy, layer };
});
