/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNEDE DOKUNMA: parmaklar (hesap ve çizim src/mobile/scene-touch.js).

   Tek parmak sürüklenince sesle titreşen bir çizgi; iki parmak yakınlaştırır, döndürür ve
   kaydırır; çift dokunuş ya da üst bilgideki düğme görünümü sıfırlar. Kısa dokunuş eskisi gibi:
   tam ekrandan çıkar. Görünüm sahneye kaydedilmez, uygulama yeniden açılınca sıfırdır.

   Hedef bilgisayarken kapalı: telefondaki görüntü yalnız önizleme olur, çıkışı değiştirmezdi. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVSceneTouch) return;
  const S = window.SVShell;
  const T = window.SVSceneTouch;
  const { h, icon, A } = S;
  const SLOP = 14; // bu kadar kaymayan parmak dokunuştur
  const TAP_MS = 350;
  const DOUBLE_MS = 320;

  const power = () => ((A() && A().config.local && A().config.local()) || {}).power || {};
  const enabled = () => power().touch !== false;
  const pcTarget = () => { const t = A().target && A().target.get(); return !!(t && t.target === 'pc'); };
  function usable() {
    const st = S.state();
    return enabled() && st.ready && !st.pip && !st.floating && !pcTarget();
  }

  const fingers = new Map();
  let view = T.REST;
  let mode = ''; // '' | 'draw' | 'pinch'
  let gesture = false; // bu dokunuş bir harekete dönüştü: tam ekrandan çıkarmaz
  let firstAt = 0;
  let start = null;
  let lastTap = null;
  let stroke = 0;
  let chip = null;

  const send = (m) => A().touch.send(m);
  const W = () => Math.max(1, window.innerWidth);
  const H = () => Math.max(1, window.innerHeight);
  function paint() {
    const hud = document.querySelector('#sv-shell .hud');
    if (!hud) return;
    if (!chip) {
      chip = h('button', { class: 'iconbtn glass live view-chip', hidden: true, 'aria-label': 'Görünümü sıfırla', title: 'Görünümü sıfırla', onclick: () => reset() }, [icon('reset')]);
      hud.insertBefore(chip, hud.querySelector('.spacer').nextSibling);
    }
    const on = !T.isRest(view);
    if (chip.hidden === on) chip.hidden = !on;
  }
  function setView(v, smooth) { view = v; send({ v, smooth: !!smooth }); paint(); }
  function reset() { if (!T.isRest(view)) setView(T.REST, true); }

  const pair = () => Array.from(fingers.values()).slice(0, 2).map((p) => ({ x: p.x, y: p.y }));
  function endStroke() {
    if (mode === 'draw') { const f = start; send({ p: [stroke, 'up', f.x / W(), f.y / H()] }); }
  }

  function down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!fingers.size) {
      gesture = false;
      mode = '';
      const root = document.getElementById('sv-shell');
      if (!usable() || (root && root.contains(e.target))) return;
      firstAt = e.timeStamp;
      start = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId };
    } else if (fingers.size >= 2) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) { endStroke(); mode = 'pinch'; gesture = true; }
  }
  function move(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (mode === 'pinch') {
      const from = pair();
      f.x = e.clientX;
      f.y = e.clientY;
      if (fingers.size === 2) setView(T.pinch(view, from, pair(), W(), H()));
      return;
    }
    f.x = e.clientX;
    f.y = e.clientY;
    if (e.pointerId !== start.id) return;
    if (!mode && Math.hypot(f.x - start.x0, f.y - start.y0) > SLOP) {
      mode = 'draw';
      gesture = true;
      send({ p: [++stroke, 'down', start.x0 / W(), start.y0 / H()] });
    }
    start.x = f.x;
    start.y = f.y;
    if (mode === 'draw') send({ p: [stroke, 'move', f.x / W(), f.y / H()] });
  }
  function up(e) {
    if (!fingers.delete(e.pointerId)) return;
    if (mode === 'pinch') {
      // İkinci parmak da kalkana kadar yeni çizgi başlamaz
      lastTap = null;
      if (fingers.size === 1) setView(T.settle(view, W(), H()), true);
      return;
    }
    endStroke();
    mode = '';
    if (gesture || e.type !== 'pointerup' || e.timeStamp - firstAt > TAP_MS) { lastTap = null; return; }
    const tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (lastTap && tap.t - lastTap.t < DOUBLE_MS && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 48) { lastTap = null; reset(); } else lastTap = tap;
  }
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  // Kapatılınca ya da hedef bilgisayara geçince eğik kalan görünüm bırakılmaz
  const check = () => { if (!enabled() || pcTarget()) reset(); };
  window.api.onConfigPatch(check);
  if (A().target) A().target.onChange(check);

  window.SVShellTouch = Object.freeze({
    /** Süren ya da az önce biten dokunuş bir hareket mi (tam ekrandan çıkarma) */
    busy: () => gesture,
    enabled,
    enable: (on) => A().config.patchLocal({ power: Object.assign({}, power(), { touch: !!on }) }),
    reset,
    view: () => view,
  });
})();
