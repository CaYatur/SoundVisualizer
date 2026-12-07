/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇİZİM YOLU DÜZENLEYİCİSİ (pathviz katmanının kartında).

   Küçük bir tuvalde yol: hazır şekilden başlanır, noktalar sürüklenir, kenara
   tıklanınca araya nokta girer, noktaya çift tıklayınca (ya da sağ tık) silinir.
   "Serbest Çiz" kipinde basılı tutup çizilen iz sadeleştirilip kutuya sığdırılır.
   Hazır şeklin bir noktası oynatılınca şekil "özel" olur: noktalar ayara kopyalanır.

   Geometri shared/path-shapes.js'te (çizici de onu kullanıyor): düzenleyicide
   görülen yol ekranda çizilenle aynı. Renkler arayüz temasından (CSS değişkenleri). */
(function () {
  const VIEW = 1.25; // tuvalde görünen birim kutu genişliği (noktaların çevresinde pay)
  const HIT = 11; // nokta tutma yarıçapı (CSS px)

  // Tema rengi (SVUiTheme): panelin dışında renk yazılmaz
  const css = (name) => (window.SVUiTheme ? window.SVUiTheme.color(name) : '') || 'currentColor';

  /* o: { get(): visualizer ayarı (birleşik), set(patch), commit(), live(), tr(s) } */
  function create(o) {
    const PS = window.SVPathShapes;
    const tr = o.tr || ((s) => s);
    const wrap = document.createElement('div');
    wrap.className = 'path-editor';
    const canvas = document.createElement('canvas');
    canvas.className = 'path-editor-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', tr('Yol düzenleyici'));
    canvas.style.touchAction = 'none';
    const hint = document.createElement('div');
    hint.className = 'studio-note dim-hint';
    const tools = document.createElement('div');
    tools.className = 'path-editor-tools';
    wrap.appendChild(canvas);
    wrap.appendChild(tools);
    wrap.appendChild(hint);

    let mode = 'edit'; // 'edit' | 'draw'
    let drag = -1;
    let stroke = null;
    let hover = -1;

    const cur = () => PS.resolve(o.get());
    const isCustom = () => o.get().pathShape === 'custom';
    // Hazır şekli özel noktalara çevirir (ilk düzenlemede)
    function ensureCustom() {
      if (isCustom()) return;
      const p = cur();
      o.set({ pathShape: 'custom', pathPoints: p.points.map((q) => [q[0], q[1]]), pathClosed: p.closed });
    }
    const pts = () => (isCustom() ? PS.cleanPoints(o.get().pathPoints) : cur().points);

    function size() {
      const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: 260, height: 200 };
      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      const w = Math.max(120, Math.round(r.width || 260));
      const h = Math.max(120, Math.round(r.height || 200));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      return { w, h, dpr, s: Math.min(w, h) / VIEW };
    }
    const toPx = (g, p) => [g.w / 2 + p[0] * g.s, g.h / 2 + p[1] * g.s];
    const toUnit = (g, x, y) => [Math.max(-0.6, Math.min(0.6, (x - g.w / 2) / g.s)), Math.max(-0.6, Math.min(0.6, (y - g.h / 2) / g.s))];

    function paint() {
      const g = size();
      const ctx = canvas.getContext && canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
      ctx.clearRect(0, 0, g.w, g.h);
      const line = css('--line');
      const muted = css('--muted2');
      const accent = css('--accent');
      const text = css('--text');
      // Izgara ve birim kutu
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      const a = toPx(g, [-0.5, -0.5]);
      ctx.strokeRect(a[0], a[1], g.s, g.s);
      ctx.beginPath();
      ctx.moveTo(g.w / 2, a[1]); ctx.lineTo(g.w / 2, a[1] + g.s);
      ctx.moveTo(a[0], g.h / 2); ctx.lineTo(a[0] + g.s, g.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (stroke && stroke.length > 1) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        stroke.forEach((p, i) => { const q = toPx(g, p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
        ctx.stroke();
        return;
      }
      const path = { points: pts(), closed: cur().closed };
      const P = path.points;
      if (P.length < 2) return;
      // Dış yönü gösteren kısa çentikler (barların çıkacağı yan)
      const N = 36;
      const buf = { x: new Float32Array(N), y: new Float32Array(N), nx: new Float32Array(N), ny: new Float32Array(N), tx: new Float32Array(N), ty: new Float32Array(N) };
      if (PS.sample(path, N, buf, o.get().pathSmooth) > 0) {
        const side = o.get().pathSide || 'out';
        ctx.strokeStyle = muted;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
          const q = toPx(g, [buf.x[i], buf.y[i]]);
          const L = 9;
          if (side !== 'in') { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + buf.nx[i] * L, q[1] + buf.ny[i] * L); }
          if (side !== 'out') { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] - buf.nx[i] * L * 0.7, q[1] - buf.ny[i] * L * 0.7); }
        }
        ctx.stroke();
      }
      ctx.strokeStyle = text;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      P.forEach((p, i) => { const q = toPx(g, p); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      if (path.closed) ctx.closePath();
      ctx.stroke();
      // Noktalar yalnız özel yolda ve az noktalı hazırlarda (daire/kalp gibi yoğunlarda kalabalık)
      if (isCustom() || P.length <= 12) {
        P.forEach((p, i) => {
          const q = toPx(g, p);
          ctx.beginPath();
          ctx.arc(q[0], q[1], i === drag || i === hover ? 6 : 4.5, 0, Math.PI * 2);
          ctx.fillStyle = i === 0 ? accent : text;
          ctx.fill();
        });
      }
    }

    function hitPoint(g, x, y) {
      const P = pts();
      let best = -1;
      let bd = HIT;
      P.forEach((p, i) => { const q = toPx(g, p); const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    // Tıklanan kenar (araya nokta eklemek için): uzaklık ≤ HIT
    function hitEdge(g, x, y) {
      const P = pts();
      const closed = cur().closed;
      const segs = closed ? P.length : P.length - 1;
      let best = -1;
      let bd = HIT;
      for (let s = 0; s < segs; s++) {
        const a = toPx(g, P[s]);
        const b = toPx(g, P[(s + 1) % P.length]);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const L2 = dx * dx + dy * dy || 1;
        const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
        const d = Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y);
        if (d < bd) { bd = d; best = s; }
      }
      return best;
    }
    const local = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      const g = size();
      const [x, y] = local(e);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* eski sürüm */ }
      if (mode === 'draw') {
        stroke = [toUnit(g, x, y)];
        paint();
        return;
      }
      let i = hitPoint(g, x, y);
      if (i < 0) {
        const s = hitEdge(g, x, y);
        if (s < 0 || pts().length >= PS.MAX_POINTS) return;
        ensureCustom();
        const list = PS.cleanPoints(o.get().pathPoints);
        list.splice(s + 1, 0, toUnit(g, x, y));
        o.set({ pathPoints: list });
        i = s + 1;
        o.live();
      }
      drag = i;
      e.preventDefault();
      paint();
    });
    canvas.addEventListener('pointermove', (e) => {
      const g = size();
      const [x, y] = local(e);
      if (stroke) {
        const p = toUnit(g, x, y);
        const last = stroke[stroke.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.004) stroke.push(p);
        paint();
        return;
      }
      if (drag >= 0) {
        ensureCustom();
        const list = PS.cleanPoints(o.get().pathPoints);
        if (!list[drag]) return;
        let p = toUnit(g, x, y);
        // Shift: 0,05'lik ızgaraya yapış
        if (e.shiftKey) p = [Math.round(p[0] * 20) / 20, Math.round(p[1] * 20) / 20];
        list[drag] = p.map((v) => Math.round(v * 10000) / 10000);
        o.set({ pathPoints: list });
        o.live();
        paint();
        return;
      }
      const h = mode === 'edit' ? hitPoint(g, x, y) : -1;
      if (h !== hover) { hover = h; canvas.style.cursor = h >= 0 ? 'grab' : (hitEdge(g, x, y) >= 0 ? 'copy' : 'default'); paint(); }
    });
    const end = () => {
      if (stroke) {
        const raw = stroke;
        stroke = null;
        if (raw.length >= 3) {
          // Başı ile sonu yakınsa kapalı şekil
          const first = raw[0];
          const last = raw[raw.length - 1];
          const closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.12;
          let simp = PS.simplify(raw, 0.012);
          if (closed && simp.length > 3) simp = simp.slice(0, -1);
          const fitted = PS.fit(simp).map((p) => [p[0] * 0.95, p[1] * 0.95]);
          if (fitted.length >= 2) {
            o.set({ pathShape: 'custom', pathPoints: fitted, pathClosed: closed && fitted.length >= 3 });
            o.commit();
          }
        }
        setMode('edit');
        return;
      }
      if (drag >= 0) { drag = -1; o.commit(); paint(); }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    const removeAt = (e) => {
      if (mode !== 'edit') return;
      const g = size();
      const [x, y] = local(e);
      const i = hitPoint(g, x, y);
      if (i < 0) return;
      e.preventDefault();
      ensureCustom();
      const list = PS.cleanPoints(o.get().pathPoints);
      const min = cur().closed ? 3 : 2;
      if (list.length <= min) return;
      list.splice(i, 1);
      o.set({ pathPoints: list });
      o.commit();
      paint();
    };
    canvas.addEventListener('dblclick', removeAt);
    canvas.addEventListener('contextmenu', removeAt);

    // ---- araç düğmeleri
    const btn = (label, icon, onclick, cls) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn ghost small' + (cls ? ' ' + cls : '');
      b.textContent = tr(label);
      if (icon) b.setAttribute('data-icon', icon);
      b.addEventListener('click', onclick);
      return b;
    };
    const drawBtn = btn('Serbest Çiz', 'pen', () => setMode(mode === 'draw' ? 'edit' : 'draw'));
    const closeBtn = btn('', null, () => {
      ensureCustom();
      const list = PS.cleanPoints(o.get().pathPoints);
      const next = !(o.get().pathClosed !== false);
      if (next && list.length < 3) return;
      o.set({ pathClosed: next });
      o.commit();
      sync();
    });
    const flipBtn = btn('Aynala', 'swap', () => {
      ensureCustom();
      o.set({ pathPoints: PS.cleanPoints(o.get().pathPoints).map((p) => [-p[0], p[1]]) });
      o.commit();
      paint();
    });
    tools.appendChild(drawBtn);
    tools.appendChild(closeBtn);
    tools.appendChild(flipBtn);

    function setMode(m) {
      mode = m;
      drawBtn.classList.toggle('active', m === 'draw');
      drawBtn.setAttribute('aria-pressed', m === 'draw' ? 'true' : 'false');
      canvas.style.cursor = m === 'draw' ? 'crosshair' : 'default';
      sync();
    }
    function sync() {
      const closed = cur().closed;
      closeBtn.textContent = tr(closed ? 'Yolu Aç' : 'Yolu Kapat');
      hint.textContent = tr(mode === 'draw'
        ? 'Basılı tutup şekli çizin; başa dönerseniz şekil kapanır.'
        : 'Noktayı sürükleyin (Shift: ızgaraya yapışır), kenara tıklayıp nokta ekleyin, çift tık ya da sağ tıkla silin. Çentikler barların çıkacağı yanı gösterir.');
      paint();
    }
    // Panel yeniden çizildiğinde ve boyut değişince
    if (typeof ResizeObserver === 'function') {
      try { new ResizeObserver(() => paint()).observe(canvas); } catch { /* eski sürüm */ }
    }
    setTimeout(sync, 0);
    wrap.refresh = sync;
    return wrap;
  }

  window.SVPathEditor = { create };
})();
