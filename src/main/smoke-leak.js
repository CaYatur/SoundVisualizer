/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÖZ TEST: KAYNAK SIZINTISI (#460). Panel önizlemesinde bütün görselleştirici ve zeminler, her
   biri sıradaki bir efektle, iki tur çizilir. İkinci turun sonunda yaşayan GPU kaynağı (doku,
   tampon, kare tamponu, program) birinci turun sonundakinden fazlaysa bir şey silinmiyordur.
   Bağlamı kapatılmış kaynaklar sayılmaz: onlar bağlamla birlikte gider. Hata iletisi artan
   kaynağın oluşturulduğu yeri söyler. Ayarlar sonda geri konur. */

// Panelde çalışan gövde (executeJavaScript)
async function inPage(stepMs) {
  /* global window, performance, WebGL2RenderingContext */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = WebGL2RenderingContext.prototype, live = new Map(), undo = [];
  for (const k of ['Texture', 'Buffer', 'Framebuffer', 'Program']) {
    const c = P['create' + k], d = P['delete' + k];
    P['create' + k] = function (...a) {
      const o = c.apply(this, a);
      if (o) live.set(o, [this, k + ' ' + String(new Error().stack).split('\n').slice(2, 5).map((s) => s.trim().replace(/file:.*\/src\//, '')).join(' < ')]);
      return o;
    };
    P['delete' + k] = function (o) { live.delete(o); return d.call(this, o); };
    undo.push(() => { P['create' + k] = c; P['delete' + k] = d; });
  }
  const cfg = window.SVPanel.cfg(), M = window.SVModeCatalog;
  const keep = { layers: cfg.layers, postfx: cfg.postfx };
  const layer = (kind, type) => window.SVLayers.normalizeLayer({ id: 'smoke_leak', kind, type, name: 'smoke' });
  const modes = M.cycleIds('visualizer').map((t) => ['visualizer', t]).concat(M.cycleIds('background').map((t) => ['background', t]));
  const fx = Object.keys(window.SVPostFX.EFFECTS);
  const count = () => {
    const n = {};
    for (const [gl, at] of live.values()) if (!gl.isContextLost()) n[at] = (n[at] || 0) + 1;
    return n;
  };
  const turns = [], heap = [];
  try {
    for (let turn = 0; turn < 2; turn++) {
      for (let i = 0; i < modes.length; i++) {
        cfg.layers = [layer(modes[i][0], modes[i][1])];
        cfg.postfx = [{ id: 'smoke_fx', type: fx[i % fx.length], enabled: true, params: {} }];
        window.SVPanel.pushList();
        await wait(stepMs);
      }
      cfg.layers = [layer('visualizer', 'bars')];
      cfg.postfx = [];
      window.SVPanel.pushList();
      await wait(1200);
      turns.push(count());
      heap.push(Math.round(performance.memory.usedJSHeapSize / 1e6));
    }
  } finally {
    cfg.layers = keep.layers;
    cfg.postfx = keep.postfx;
    window.SVPanel.pushList();
    undo.forEach((f) => f());
  }
  const grew = Object.keys(turns[1]).filter((k) => turns[1][k] > (turns[0][k] || 0)).map((k) => k + ' (' + (turns[0][k] || 0) + ' → ' + turns[1][k] + ')');
  return { modes: modes.length, effects: fx.length, seen: live.size, live: Object.values(turns[1]).reduce((a, b) => a + b, 0), heap, grew };
}

const code = (stepMs) => '(' + inPage.toString() + ')(' + Number(stepMs) + ')';

function verdict(r) {
  if (!r || !(r.modes > 0)) return ['resource leak check: the panel returned no result'];
  if (!(r.seen > 0)) return ['resource leak check: the preview drew nothing'];
  const out = r.grew.slice(0, 5).map((s) => 'resource leak: ' + s);
  if (r.heap[1] > r.heap[0] * 1.5 + 40) out.push('resource leak: heap grew from ' + r.heap[0] + ' to ' + r.heap[1] + ' MB in the second round');
  return out;
}

module.exports = { code, verdict };
