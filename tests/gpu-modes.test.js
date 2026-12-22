/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GPU sahneleri: gpu-scene.js, generative5.js, backgrounds-gen4.js. Gölgelendiricinin
   derlenmesi gerçek uygulamada görülür; burada WebGL2 yokken yedek, faz, NaN ve yükleme
   sırası. Katalog/varsayılan eşliği tests/mode-catalog.test.js'te. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const VIS = ['barring', 'gemstone', 'chromedrops', 'lightsilk', 'blackhole', 'plasmaball', 'flame', 'fractalorb', 'liquidtubes', 'soundscape', 'waterfall3d', 'ferrofluid'];
const BG = ['cloudsea', 'opensea', 'iridescent', 'rainglass', 'fjord', 'polarnight', 'mistforest', 'fractalhall', 'flutedglass', 'discoball'];

function mock2d(ops) {
  return new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => { ops.push(k); return k === 'createLinearGradient' || k === 'createRadialGradient' ? { addColorStop: (p, c) => ops.push(c) } : a[0]; }),
    set: (o, k, v) => { o[k] = v; return true; },
  });
}
function load(webgl2) {
  let contexts = 0;
  global.window = { SV: { hexToRgb01: () => [0.2, 0.5, 0.9] }, SVGlow: class { apply() {} } };
  global.document = { createElement: () => ({ width: 0, height: 0, addEventListener() {}, getContext: (k) => { if (k !== 'webgl2') return mock2d([]); contexts++; return webgl2 || null; } }) };
  for (const f of ['src/shared/gl-link.js', 'src/visualizer/modes/generative.js', 'src/visualizer/modes/backgrounds.js', 'src/visualizer/modes/gpu-scene.js', 'src/visualizer/modes/generative5.js', 'src/visualizer/modes/backgrounds-gen4.js']) {
    const p = path.join(root, f);
    delete require.cache[require.resolve(p)];
    require(p);
  }
  return () => contexts;
}
const audio = (l) => ({ bass: l, mid: l, treble: l, level: l, getBars: (n) => new Float32Array(n).fill(l) });
const cfg = { visualizer: { colorMode: 'theme' }, background: { gradient: { colors: ['#000000', '#ffffff'] } } };

test('WebGL2 yokken her mod 2D yedeğini çizer; bağlam bir kez istenir', () => {
  const contexts = load(null);
  for (const id of VIS) {
    const ops = [];
    const m = new window.SVModes[id]({ width: 640, height: 360, getContext: () => mock2d(ops) });
    for (let i = 0; i < 5; i++) m.draw(audio(0.5), cfg, i / 30, 1 / 30);
    assert.ok(ops.includes('stroke'), id);
  }
  for (const id of BG) {
    const ops = [];
    const m = new window.SVBackgrounds[id]();
    m.draw(mock2d(ops), audio(0.5), cfg, 0, 640, 360, 1 / 30);
    assert.ok(ops.includes('fillRect'), id);
    assert.ok(!ops.some((o) => /NaN/.test(String(o))), id);
    assert.ok(m.palette(cfg).length > 0, id);
  }
  assert.strictEqual(contexts(), 1);
});

test('kaybolan bağlam: önce yedek çizilir, geri gelmezse yenisi kurulur', () => {
  const gl = new Proxy({ isContextLost: () => true }, { get: (o, k) => o[k] || (() => ({})) });
  const contexts = load(gl);
  const ops = [];
  const m = new window.SVModes.barring({ width: 64, height: 36, getContext: () => mock2d(ops) });
  m.draw(audio(0.5), cfg, 0, 1 / 30);
  assert.ok(ops.includes('stroke'));
  assert.strictEqual(contexts(), 1);
  for (let i = 0; i < 185; i++) m.draw(audio(0.5), cfg, i / 30, 1 / 30);
  assert.strictEqual(contexts(), 2);
});

test('ilk çizimde düşen gölgelendirici önceki sahneyi göstermez, yedeği çizer', () => {
  let error = 1280, draws = 0; // 1280: sahneden önce kalmış hata
  const gl = new Proxy({ isContextLost: () => false, drawArrays: () => { draws++; error = 1282; }, getError: () => { const e = error; error = 0; return e; }, getShaderParameter: () => true, getProgramParameter: () => true, getProgramInfoLog: () => '', getExtension: () => null }, { get: (o, k) => o[k] || (() => ({})) });
  load(gl);
  const warn = console.warn;
  console.warn = () => {};
  try {
    const ops = [];
    const m = new window.SVModes.blackhole({ width: 64, height: 36, getContext: () => mock2d(ops) });
    for (let i = 0; i < 4; i++) m.draw(audio(0.5), cfg, i / 30, 1 / 30);
    assert.ok(ops.includes('stroke'));
    assert.ok(!ops.includes('drawImage'));
    assert.strictEqual(draws, 1);
  } finally { console.warn = warn; }
});

test('faz geri sarmaz ve bozuk ses ya da süre durumu bozmaz', () => {
  load(null);
  const m = new window.SVModes.gemstone({ width: 64, height: 36, getContext: () => mock2d([]) });
  let last = -1;
  for (let i = 0; i < 60; i++) {
    m.draw(audio(i % 10 < 5 ? 1 : 0), cfg, i / 30, 1 / 30);
    assert.ok(m.s.t > last);
    last = m.s.t;
  }
  m.draw(Object.assign(audio(NaN), { getBars: () => [NaN] }), cfg, NaN, NaN);
  m.draw({}, cfg, 0, 60); // uzun duraklama tek adımda sıçratmaz
  assert.ok(Number.isFinite(m.s.t) && m.s.t - last < 0.2);
  assert.ok([m.s.bass, m.s.level, ...m.s.bands].every(Number.isFinite));
});

test('tek ortak bağlam; saat ve rastgelelik dışarıdan', () => {
  for (const f of ['gpu-scene.js', 'generative5.js', 'backgrounds-gen4.js']) {
    const src = read('src/visualizer/modes/' + f).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /Math\.random\(|Date\.now\(|performance\.now\(/, f);
    if (f !== 'gpu-scene.js') assert.doesNotMatch(src, /getContext\('webgl/, f);
  }
});

test('her sayfada ortak çizici modlardan önce', () => {
  for (const page of ['src/admin/index.html', 'src/exporter/index.html', 'src/thumbs/modes.html', 'src/visualizer/index.html', 'src/web/overlay.html']) {
    const h = read(page);
    const at = (f) => { const i = h.indexOf(f); assert.ok(i > 0, page + ': ' + f); return i; };
    assert.ok(at('shared/gl-link.js') < at('modes/gpu-scene.js') && at('modes/gpu-scene.js') < at('modes/generative5.js') && at('modes/gpu-scene.js') < at('modes/backgrounds-gen4.js'), page);
    assert.ok(at('modes/generative.js') < at('modes/generative5.js') && at('modes/backgrounds.js') < at('modes/backgrounds-gen4.js'), page);
  }
});
