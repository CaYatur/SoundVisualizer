'use strict';
/* Kural ve büyüme modları (generative6.js), akışkan (fluid.js), tayf geçmişi (gpu-scene.js). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const MC = require('../src/shared/mode-catalog.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const IDS = ['lifegrid', 'ltree', 'dendrite', 'trimesh', 'pianoroll', 'tubegrid', 'typeburst'];

function load() {
  const window = { SV: { hexToRgb01: () => [0.2, 0.4, 0.8] }, SVGlow: class { apply() {} } };
  const box = vm.createContext({ window, Math, Number, Object, Array, Set, Map, String, Float32Array, Float64Array, Uint8Array, Uint16Array, Int16Array, performance, console, document: { createElement: () => canvas(2, 2) } });
  for (const f of ['src/shared/onset.js', 'src/shared/gl-link.js', 'src/visualizer/modes/generative.js', 'src/visualizer/modes/gpu-scene.js', 'src/visualizer/modes/generative6.js', 'src/visualizer/modes/fluid.js']) vm.runInContext(read(f), box);
  return window;
}
function canvas(w, h) {
  const ops = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => {
      for (const x of a) if (typeof x === 'number') assert.ok(Number.isFinite(x), String(k) + ' sonlu sayı ister');
      ops.push(String(k) + ':' + a.map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join(','));
      return { addColorStop() {} };
    }),
  });
  return { width: w, height: h, getContext: (id) => (id === '2d' ? ctx : null), ops, addEventListener() {} };
}
const audio = (x) => ({ bass: x, mid: x, treble: x, level: x, getBars: (n) => new Float32Array(n).fill(x) });
const beat = (i) => audio(i % 15 < 3 ? 0.9 : 0.1);
const conf = (v) => ({ visualizer: Object.assign({ barCount: 64, colorMode: 'custom', color: '#fff', color2: '#000' }, v), background: {} });

test('her boyda ve seste sonlu değerlerle çizer, arkaplanı açık bırakır', () => {
  const M = load().SVModes;
  const extras = [{}, { lifeRule: 'toString', meshStyle: 'wire', burstText: '   ', burstUnit: 'letter', lineWidth: 0 }, { lifeRule: 'daynight', meshStyle: 'fill', burstText: 'ŞARKI 🎵 söz', sensitivity: 5 }, { lifeRule: 'seeds' }];
  for (const id of IDS.concat('fluid')) {
    assert.ok(MC.get('visualizer', id), id + ' katalogda');
    for (const [w, h] of [[640, 360], [120, 900], [2, 2]]) for (const v of extras) {
      const c = canvas(w, h), m = new M[id](c);
      for (const [i, x] of [0, 0.5, 5, NaN].entries()) m.draw(audio(x), conf(v), i / 30, 1 / 30);
      assert.ok(c.ops.includes('clearRect:0.00,0.00,' + w.toFixed(2) + ',' + h.toFixed(2)), id);
      assert.ok(c.ops.some((o) => /^(fill|stroke|fillRect|fillText):/.test(o)), id + ' boş');
      m.dispose();
    }
  }
});

test('aynı girdi aynı kareyi verir', () => {
  const run = (id) => {
    const c = canvas(320, 180), m = new (load().SVModes[id])(c);
    for (let i = 0; i < 90; i++) m.draw(beat(i), conf(), i / 30, 1 / 30);
    return c.ops.slice(-4000).join('\n');
  };
  for (const id of IDS) assert.strictEqual(run(id), run(id), id);
});

test('yaşam oyunu kuralı: yanıp sönen üçlü döner, kare durur', () => {
  const m = new (load().SVModes.lifegrid)(canvas(400, 400));
  m.fit(400, 400);
  const live = () => [...m.age.keys()].filter((i) => m.age[i]).map((i) => (i % m.cols) + ',' + ((i / m.cols) | 0)).sort().join(' ');
  for (const [x, y] of [[4, 5], [5, 5], [6, 5], [20, 20], [21, 20], [20, 21], [21, 21]]) m.set(x, y);
  const first = live();
  m.evolve('life');
  assert.strictEqual(live(), '20,20 20,21 21,20 21,21 5,4 5,5 5,6');
  m.evolve('life');
  assert.strictEqual(live(), first);
});

test('Delaunay: hiçbir nokta başka üçgenin çevrel çemberinde değil, ağ bütün alanı örter', () => {
  const tri = load().SVDelaunay;
  const xs = [], ys = [];
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 80; i++) { xs.push(r() * 2 - 1); ys.push(r() * 2 - 1); }
  xs.push(-1, 1, 1, -1); ys.push(-1, -1, 1, 1);
  const T = tri(xs, ys, xs.length);
  let area = 0;
  for (const [a, b, c] of T) {
    const bx = xs[b] - xs[a], by = ys[b] - ys[a], cx = xs[c] - xs[a], cy = ys[c] - ys[a], D = 2 * (bx * cy - by * cx);
    area += Math.abs(D) / 4;
    const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, ux = (cy * b2 - by * c2) / D, uy = (bx * c2 - cx * b2) / D, R = ux * ux + uy * uy;
    for (let i = 0; i < xs.length; i++) if (i !== a && i !== b && i !== c) assert.ok((xs[i] - xs[a] - ux) ** 2 + (ys[i] - ys[a] - uy) ** 2 > R - 1e-7);
  }
  assert.ok(Math.abs(area - 4) < 0.02, String(area));
});

test('kristal: her tanecik bir öncekine yapışık, dolunca yeniden başlar', () => {
  const m = new (load().SVModes.dendrite)(canvas(200, 200));
  for (let i = 1; i < m.n; i++) {
    assert.ok(m.par[i] >= 0 && m.par[i] < i);
    assert.ok(Math.abs(Math.hypot(m.px[i] - m.px[m.par[i]], m.py[i] - m.py[m.par[i]]) - 1) < 1e-3);
  }
  m.R = 200;
  for (let i = 0; i < 200; i++) m.draw(audio(0.5), conf(), i / 30, 1 / 30);
  assert.ok(m.R < 100 && m.n > 200);
});

test('piyano rulosu: çalan tuşun notası açılır, susunca kapanır; akort dışı tuş yanmaz', () => {
  const m = new (load().SVModes.pianoroll)(canvas(400, 300));
  const one = (k, x) => ({ level: x, getBars: (n) => { const a = new Float32Array(n); a[k] = x; if (k) a[k - 1] = x * 0.6; return a; } });
  for (let i = 0; i < 10; i++) m.draw(one(21, 0.9), conf(), 0, 1 / 60);
  assert.deepStrictEqual([...m.open.keys()].filter((i) => m.open[i] >= 0), [21]);
  for (let i = 0; i < 8; i++) m.draw(one(21, 0), conf(), 0, 1 / 60);
  assert.ok(m.open.every((q) => q < 0));
  // Yarım seslik bantların ortası tuşun frekansı: La4 440 Hz
  const src = read('src/visualizer/modes/generative6.js');
  assert.match(src, /KEY_LOW - 0\.5 - 69/);
});

test('uçan sözler: metin değişince baştan, harf kipinde tek tek', () => {
  const m = new (load().SVModes.typeburst)(canvas(400, 300));
  assert.deepStrictEqual([...m.pieces({ burstText: ' bir  iki ' })], ['bir', 'iki']);
  assert.deepStrictEqual([...m.pieces({ burstText: 'ş 🎵', burstUnit: 'letter' })], ['ş', '🎵']);
  assert.deepStrictEqual([...m.pieces({ burstText: '' })], ['BEAT']);
});

test('tayf geçmişi süreye bağlı: 30 ve 144 karede aynı satır sayısı', () => {
  const G = load().SVGpuScene;
  const rows = (fps) => { const s = new G.State(); for (let i = 0; i < fps * 3; i++) s.record(s.step(audio(0.5), 1 / fps, 1)); return s.rows + s.frac; };
  assert.ok(Math.abs(rows(30) - 3 * G.HIST_RATE) < 1.01 && Math.abs(rows(144) - rows(30)) < 1.01);
});

test('akışkan yeni WebGL bağlamı açmaz, dokularını siler', () => {
  const src = read('src/visualizer/modes/fluid.js');
  assert.doesNotMatch(src, /getContext\('webgl/);
  const w = load(), gone = [];
  const gl = { isContextLost: () => false, deleteTexture: (t) => gone.push(t), deleteFramebuffer: (t) => gone.push(t) };
  const m = new w.SVModes.fluid(canvas(20, 20));
  m.tex = { gl, all: [{ t: 1, f: 2 }, { t: 3, f: 4 }] };
  m.dispose();
  m.dispose();
  assert.deepStrictEqual(gone, [1, 2, 3, 4]);
});

test('her sayfada yardımcılarından sonra yükleniyor', () => {
  for (const page of ['src/admin/index.html', 'src/exporter/index.html', 'src/thumbs/modes.html', 'src/visualizer/index.html', 'src/web/overlay.html']) {
    const html = read(page), at = (f) => html.indexOf('modes/' + f);
    assert.ok(at('generative6.js') > at('generative.js') && at('fluid.js') > at('gpu-scene.js') && at('gpu-scene.js') > 0, page);
  }
});
