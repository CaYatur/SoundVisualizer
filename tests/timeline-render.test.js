/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Alt sahne yığınlarının yaşam süresi ve render çağrı sırası. Gerçek piksel
   eşitliği ayrıca scripts/ui-tl-render.js ile Electron'da ölçülür. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Renderer } = require('../src/visualizer/timeline-render.js');
function harness() {
  const calls = [], stacks = [], transitions = [];
  let seq = 0;
  function canvas() {
    const c = { id: ++seq, width: 0, height: 0 };
    const ctx = { canvas: c, save() {}, restore() {}, setTransform() {}, clearRect() {}, fillRect() {}, drawImage(image) { calls.push(['image', image.id, this.globalAlpha]); } };
    c.getContext = () => ctx; return c;
  }
  const r = new Renderer({ canvas, compositor: () => ({ compose(ctx, from, to, w, h, type, p, params) { transitions.push({ type, p, params, from: from.id, to: to.id }); } }), stack() {
    const s = { id: stacks.length, width: 0, height: 0,
      setConfig(cfg) { this.cfg = cfg; this.configs = (this.configs || 0) + 1; },
      setPostFX(fx) { this.fx = fx; this.postfx = { hasWork: () => !!fx.length, resize() {}, canvas: canvas(), render() { calls.push(['fx', fx.map((f) => f.type)]); } }; },
      syncMedia() {}, resize(w, h) { this.width = w; this.height = h; },
      _ensureComp() { if (!this.compCanvas) { this.compCanvas = canvas(); this.compCtx = this.compCanvas.getContext(); } },
      drawTo(ctx, audio, cfg, t) { calls.push(['scene', cfg.geometry.zoom, t]); },
      _assetModes() { return [this.id]; }, dispose() { this.disposed = true; },
    }; stacks.push(s); return s;
  } });
  return { r, calls, stacks, transitions, ctx: canvas().getContext() };
}
const unit = (id, zoom, fx, op = 1) => ({ id, opacity: op, localTime: 2, cfg: { geometry: { zoom }, postfx: fx.map((type) => ({ type })), layers: [], transition: { enabled: false } }, transition: null });
test('each scene is rendered and processed before group opacity, reused, disposed at end', () => {
  const h = harness(), a = unit('a', 2, ['grade']), b = unit('b', 3, ['vignette'], 0.4);
  h.r.draw(h.ctx, { units: [a, b], time: 1.5 }, {}, 77, 0, 64, 32);
  assert.deepEqual(h.calls.filter((c) => c[0] === 'scene'), [['scene', 2, 1.5], ['scene', 3, 1.5]]);
  assert.deepEqual(h.calls.filter((c) => c[0] === 'fx'), [['fx', ['grade']], ['fx', ['vignette']]]);
  assert.ok(h.calls.some((c) => c[0] === 'image' && c[2] === 0.4));
  assert.equal(h.stacks[0].compCanvas.width, 64); assert.equal(h.stacks[0].compCanvas.height, 32);
  h.r.draw(h.ctx, { units: [a, b], time: 1.75 }, {}, 78, 0, 64, 32);
  assert.equal(h.stacks.length, 2); assert.equal(h.stacks[0].configs, 1);
  h.r.draw(h.ctx, { units: [a], time: 3 }, {}, 80, 0, 64, 32);
  assert.equal(h.stacks[1].disposed, true); assert.deepEqual(h.r.assetModes(), [0]);
  h.r.draw(h.ctx, { units: [], time: 5 }, {}, 82, 0, 64, 32);
  assert.equal(h.stacks[0].disposed, true); assert.equal(h.r.children.size, 0);
});
test('nonfade style/easing progress and params reach actual compositor, independent of previous frame', () => {
  const h = harness(), a = unit('a', 2, []);
  for (const p of [0, 0.5, 1, 0.25]) {
    a.transition = { type: 'wipe', p, params: { direction: 'left' } };
    h.r.draw(h.ctx, { units: [a], time: p }, {}, 100, 0.016, 64, 32);
  }
  assert.deepEqual(h.transitions.map((r) => r.p), [0, 0.5, 1, 0.25]);
  assert.ok(h.transitions.every((r) => r.type === 'wipe' && r.params.direction === 'left'));
  a.transition = { type: 'wipe', out: true, p: 0.75, params: { direction: 'left' } };
  h.r.draw(h.ctx, { units: [a], time: 0.75 }, {}, 100, 0.016, 64, 32);
  const exit = h.transitions[h.transitions.length - 1];
  assert.equal(exit.from, h.r.to.id, 'exit starts from the clip composite');
  assert.equal(exit.to, h.r.from.id, 'exit reveals only the active underlay');
  assert.equal(exit.type, 'wipe'); assert.equal(exit.p, 0.75);

});
test('a pause a few frames behind does not rebuild the scene', () => {
  const h = harness(), a = unit('a', 2, []);
  h.r.draw(h.ctx, { units: [a], time: 4, playing: true }, {}, 1, 0, 64, 32);
  const stack = h.stacks[0];
  h.r.draw(h.ctx, { units: [a], time: 3.7, playing: false }, {}, 2, 0, 64, 32);
  assert.equal(stack.disposed, undefined);
  assert.equal(h.stacks.length, 1);
  h.r.draw(h.ctx, { units: [a], time: 3.6, playing: true }, {}, 3, 0, 64, 32);
  assert.equal(stack.disposed, true, 'scrubbing backward while playing still rebuilds');
});

test('offline preparation creates current media players before seeking with clip-local time', async () => {
  const h = harness(), a = unit('a', 2, []);
  h.r.prepare({ units: [a] });
  const times = []; h.stacks[0]._mediaPool = new Map([['file', { seekTo(t) { times.push(t); return true; } }]]);
  a.localTime = 3.75;
  assert.equal(await h.r.seekMedia({ units: [a] }), true); assert.deepEqual(times, [3.75]);
  h.stacks[0]._mediaPool.set('file', { seekTo() { return false; } });
  assert.equal(await h.r.seekMedia({ units: [a] }), false, 'missing/unreadable media is reported, not a stale frame');
  h.r.dispose(); assert.equal(h.stacks[0].disposed, true);
});

test('scene readouts are forwarded from active child stacks; hidden/expired clips do not own monitors', () => {
  const h = harness(), a = unit('a', 1, []), b = unit('b', 2, []);
  h.r.prepare({ units: [a, b] });
  h.stacks[0].milkdropMonitor = () => 10; h.stacks[1].milkdropMonitor = () => 20;
  h.stacks[0].milkdropLayers = () => ({ 'tl~a~md': 'one' }); h.stacks[1].milkdropLayers = () => ({ 'tl~b~md': 'two' });
  assert.equal(h.r.read('milkdropMonitor'), 20);
  b.opacity = 0; assert.equal(h.r.read('milkdropMonitor'), 10);
  assert.deepEqual(h.r.layerReadouts(), { 'tl~a~md': 'one', 'tl~b~md': 'two' });
  h.r.prepare({ units: [a] }); assert.equal(h.r.read('milkdropMonitor'), 10);
});

/* Geriye sürükleme: her kare yığını baştan kurar. Zamana bağlı olmayan durum
   (çalan parça kartı, yazı girişi, yüklü resimler, video oynatıcıları) yeni yığına geçer. */
function rewindHarness(np) {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  global.window.SVNowPlaying = require('../src/shared/nowplaying.js');
  require('../src/visualizer/modes/nowplaying.js');
  const h = harness(), seen = { alpha: 0 };
  const base = h.r.env.stack;
  h.r.env.stack = () => {
    const s = base();
    s._imageCache = {};
    s.setConfig = (cfg) => {
      const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k]
        : k === 'measureText' ? () => ({ width: 40 })
          : k === 'fillText' ? () => { seen.alpha = o.globalAlpha; } : () => {}) });
      const canvas = { width: 800, height: 600, getContext: () => ctx };
      s.entries = [{ layer: { id: 'np' }, mode: new global.window.SVModes.nowplaying(canvas) }, { layer: { id: 'spr' } }];
    };
    s.drawTo = (ctx, audio, cfg, t, dt) => { seen.alpha = 0; s.entries[0].mode.draw({ level: 0, bass: 0 }, cfg, t, dt); };
    s.dispose = () => { for (const e of s.entries) if (e.mode) e.mode.dispose(); s.disposed = true; };
    return s;
  };
  const u = unit('a', 1, []);
  u.cfg.nowplaying = Object.assign({ enabled: true, source: 'manual', animation: 'slideUp', manual: { title: 'Parça' } }, np);
  let time = 30;
  const run = (n, step) => {
    const out = [];
    for (let i = 0; i < n; i++) { time += step; h.r.draw(h.ctx, { units: [u], time }, {}, 0, 1 / 60, 64, 32); out.push(seen.alpha); }
    return out;
  };
  return { h, run };
}

test('geriye sürüklerken çalan parça kartı açık kalır, giriş canlandırması baştan başlamaz', () => {
  const { h, run } = rewindHarness({});
  assert.ok(run(90, 1 / 60).pop() > 0.99, 'ileri akışta açılır');
  const back = run(60, -1 / 10);
  assert.ok(h.stacks.length > 30, 'yığın geri giderken gerçekten baştan kuruluyor');
  assert.ok(Math.min(...back) > 0.99, 'geri giderken hiçbir karede sönmez: ' + Math.min(...back));
  assert.ok(Math.min(...run(30, 0)) > 0.99, 'bırakınca açık');
  // Kart açılmadan geri sürüklenirse giriş yine tamamlanır
  const b = rewindHarness({});
  b.run(1, 0);
  assert.ok(b.run(90, -1 / 60).pop() > 0.99, 'yalnız geri giderken de açılır');
});

test('"değişince göster" kartı çekildikten sonra geri sarınca yeniden görünür ve yine çekilir', () => {
  const { run } = rewindHarness({ mode: 'onChange', holdSeconds: 1, animDuration: 0.2 });
  run(180, 1 / 60);
  assert.equal(run(1, 0)[0], 0, 'bekleme bitti: kart çekildi');
  assert.ok(Math.min(...run(120, -1 / 60)) > 0.9, 'geri giderken görünür');
  assert.equal(run(120, 0).pop(), 0, 'durunca süresi dolunca çekilir');
});

test('"değişince göster": süreler verilmemişse (null) hız kademesi geçerli', () => {
  const N = require('../src/shared/nowplaying.js');
  const d = { mode: 'onChange', speed: 'normal', animDuration: null, holdSeconds: null };
  assert.equal(N.envelope(2, d).phase, 'hold');
  assert.equal(N.envelope(2, d).alpha, 1);
  assert.equal(N.envelope(6, d).phase, 'done');
});

test('geri sarmada yüklü resimler ve görsel nesneler yeni yığına geçer', () => {
  const { h, run } = rewindHarness({});
  run(1, 0);
  const s0 = h.stacks[0], img = {}, spr = {};
  s0._imageCache.logo = img; s0.entries[1].sprites = spr;
  run(1, -1);
  assert.equal(h.stacks.length, 2); assert.equal(s0.disposed, true);
  assert.equal(h.stacks[1]._imageCache.logo, img); assert.equal(h.stacks[1].entries[1].sprites, spr);
});

function textRewindHarness() {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  require('../src/visualizer/modes/text.js');
  const h = harness(), seen = { alpha: 0 };
  const base = h.r.env.stack;
  h.r.env.stack = () => {
    const s = base();
    s.setConfig = () => {
      const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k]
        : k === 'measureText' ? () => ({ width: 40 })
          : k === 'fillText' ? () => { seen.alpha = o.globalAlpha; } : () => {}) });
      const canvas = { width: 800, height: 600, getContext: () => ctx };
      s.entries = [{ layer: { id: 'tx' }, mode: new global.window.SVModes.text(canvas) }];
    };
    s.drawTo = (c, audio, cfg, t, dt) => { seen.alpha = 0; s.entries[0].mode.draw({ level: 0, bass: 0 }, cfg, t, dt); };
    s.dispose = () => { for (const e of s.entries || []) if (e.mode && e.mode.dispose) e.mode.dispose(); s.disposed = true; };
    return s;
  };
  const u = unit('a', 1, []);
  u.cfg.visualizer = { type: 'text' };
  u.cfg.text = { enabled: true, source: 'static', content: 'Parça', animation: 'fade', animDuration: 0.3, colorMode: 'custom', color: '#ffffff' };
  let time = 10;
  const run = (n, step) => {
    const out = [];
    for (let i = 0; i < n; i++) { time += step; h.r.draw(h.ctx, { units: [u], time }, {}, 0, 1 / 60, 64, 32); out.push(seen.alpha); }
    return out;
  };
  return { h, run };
}

test('geriye sürüklerken parça adı yazısı açık kalır, giriş baştan başlamaz', () => {
  const { h, run } = textRewindHarness();
  assert.ok(run(40, 1 / 60).pop() > 0.99, 'ileri akışta açılır');
  const back = run(20, -1 / 10);
  assert.ok(h.stacks.length > 10, 'yığın geri giderken baştan kuruluyor');
  assert.ok(Math.min(...back) > 0.99, 'geri giderken yazı sönmez: ' + Math.min(...back));
});

test('kare farkı taşıma hızını izler: 2× hızlanır, geri oynatırken ilerlemez, dururken sahne canlı kalır', () => {
  const { r, stacks, ctx } = harness();
  const seen = [];
  const draw = (extra) => r.draw(ctx, Object.assign({ time: 1, units: [{ id: 'a', opacity: 1, localTime: 1, rate: 1, layers: [], cfg: { geometry: { zoom: 1 }, layers: [], postfx: [] } }] }, extra), null, 1, 0.016, 100, 50);
  draw({});
  stacks[0].drawTo = (c, audio, cfg, t, dt) => { seen.push(dt); };
  draw({ playing: true, rate: 1 });
  draw({ playing: true, rate: 2 });
  draw({ playing: true, rate: 16 });
  draw({ playing: true, rate: -1 });
  draw({ playing: false, rate: 1 });
  assert.deepEqual(seen, [0.016, 0.032, 0.1, 1e-6, 0.016]);
});
