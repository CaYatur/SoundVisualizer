'use strict';
/* ÇİZİM YOLU: geometri (shared/path-shapes.js), çizici (pathviz) ve panel bağlantısı. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PS = require('../src/shared/path-shapes.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const buf = (n) => ({
  x: new Float32Array(n), y: new Float32Array(n), nx: new Float32Array(n), ny: new Float32Array(n),
  tx: new Float32Array(n), ty: new Float32Array(n),
});

test('dış yön çizim yönünden bağımsız: saat yönü ve tersi aynı normalleri verir', () => {
  const tri = PS.PRESETS.triangle.points;
  const a = buf(30);
  const b = buf(30);
  PS.sample({ points: tri, closed: true }, 30, a, 0);
  PS.sample({ points: tri.slice().reverse(), closed: true }, 30, b, 0);
  // Her örneğin normali merkezden uzaklaşıyor (dış)
  for (const s of [a, b]) {
    for (let i = 0; i < 30; i++) {
      const dot = s.x[i] * s.nx[i] + s.y[i] * s.ny[i];
      assert.ok(dot > 0, 'örnek ' + i + ' içe bakıyor');
    }
  }
});

test('noktalar yay uzunluğuna göre eşit aralıklı: uzun kenar daha çok bar alır', () => {
  // 3:1 dikdörtgen: uzun kenarlarda kısa kenarların üç katı örnek
  const rect = [[-0.5, -1 / 6], [0.5, -1 / 6], [0.5, 1 / 6], [-0.5, 1 / 6]];
  const n = 80;
  const s = buf(n);
  const L = PS.sample({ points: rect, closed: true }, n, s, 0);
  assert.ok(Math.abs(L - (2 + 2 / 3)) < 1e-6, String(L));
  let top = 0;
  let right = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(s.y[i] + 1 / 6) < 1e-4) top++;
    if (Math.abs(s.x[i] - 0.5) < 1e-4) right++;
  }
  assert.strictEqual(top, 30);
  assert.strictEqual(right, 10);
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]);
    assert.ok(d <= L / n + 1e-4, 'aralık ' + i);
  }
});

test('açık yolda dış yan solda: soldan sağa çizgide yukarı', () => {
  const s = buf(5);
  PS.sample({ points: [[-0.5, 0], [0.5, 0]], closed: false }, 5, s, 0);
  for (let i = 0; i < 5; i++) assert.ok(s.ny[i] < -0.99);
  assert.strictEqual(s.x[0], -0.5);
  assert.strictEqual(s.x[4], 0.5);
});

test('köşe yumuşatma normalleri komşularla ortalar, birim uzunlukta kalır', () => {
  const n = 48;
  const hard = buf(n);
  const soft = buf(n);
  PS.sample({ points: PS.PRESETS.square.points, closed: true }, n, hard, 0);
  PS.sample({ points: PS.PRESETS.square.points, closed: true }, n, soft, 1);
  let changed = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(Math.hypot(soft.nx[i], soft.ny[i]) - 1) < 1e-5);
    if (Math.abs(soft.nx[i] - hard.nx[i]) > 1e-3) changed++;
  }
  assert.ok(changed > 0 && changed < n, String(changed));
});

test('bozuk ya da eksik özel yol hazır şekle düşer; açık yolda üç nokta şartı yok', () => {
  assert.strictEqual(PS.resolve({ pathShape: 'custom', pathPoints: [[0, 0]] }).points, PS.PRESETS.triangle.points);
  assert.strictEqual(PS.resolve({ pathShape: 'yok' }).points, PS.PRESETS.triangle.points);
  assert.strictEqual(PS.resolve({ pathShape: 'custom', pathPoints: 'x' }).points, PS.PRESETS.triangle.points);
  const two = PS.resolve({ pathShape: 'custom', pathPoints: [[0, 0], [0.3, 0.1]], pathClosed: true });
  assert.strictEqual(two.closed, false, 'iki noktalı yol kapanamaz');
  const many = PS.cleanPoints(Array.from({ length: 300 }, (_, i) => [i / 300, 0]));
  assert.strictEqual(many.length, PS.MAX_POINTS);
  assert.deepStrictEqual(PS.cleanPoints([[5, -5], ['a', 0]]), [[1, -1]]);
});

test('serbest çizim sadeleşir ve kutuya sığar', () => {
  const raw = [];
  for (let i = 0; i <= 200; i++) raw.push([i / 200 * 0.3, (i % 50 < 25 ? 0 : 0) + i / 2000]);
  const simp = PS.simplify(raw, 0.012);
  assert.ok(simp.length < 10, String(simp.length));
  const fitted = PS.fit([[0.1, 0.1], [0.2, 0.1], [0.2, 0.15]]);
  const xs = fitted.map((p) => p[0]);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 1) < 1e-6, 'en uzun kenar kutuyu dolduruyor');
});

test('hazır şekiller birim kutuda ve kapalılar en az üç noktalı', () => {
  for (const id of PS.PRESET_IDS) {
    const p = PS.PRESETS[id];
    assert.ok(p.label, id);
    assert.ok(p.points.length >= (p.closed ? 3 : 2), id);
    for (const q of p.points) assert.ok(Math.abs(q[0]) <= 0.5 + 1e-9 && Math.abs(q[1]) <= 0.5 + 1e-9, id + ' ' + q);
  }
});

function loadMode() {
  global.window = global.window || {};
  global.window.SVPathShapes = PS;
  global.window.SVGlow = function () { this.apply = () => {}; };
  global.window.SVGenUtil = {
    tone: () => [255, 255, 255],
    rgba: (c, a) => 'rgba(' + c.join(',') + ',' + a + ')',
  };
  require('../src/visualizer/modes/generative4.js');
  return global.window.SVModes.pathviz;
}
function fakeCanvas() {
  const calls = { fill: 0, stroke: 0 };
  const ctx = new Proxy({}, {
    get: (_, k) => (k === 'fill' ? () => { calls.fill++; } : k === 'stroke' ? () => { calls.stroke++; } : () => {}),
    set: () => true,
  });
  return { canvas: { width: 1280, height: 720, getContext: () => ctx }, calls };
}
const audio = { bass: 0.4, getBars: (n) => new Float32Array(n).fill(0.5) };

test('çizici: her yön ve öğe çiziyor, düzen kutusu yolun çevresinde', () => {
  const Mode = loadMode();
  for (const side of ['out', 'in', 'both']) {
    for (const el of ['bars', 'spikes', 'dots', 'wave']) {
      const f = fakeCanvas();
      const m = new Mode(f.canvas);
      m.draw(audio, { visualizer: { barCount: 40, pathSide: side, pathElement: el, pathShape: 'trapezoid' } }, 1, 1 / 60);
      assert.ok(f.calls.fill > 0, side + '/' + el);
      const b = m.layoutBounds;
      assert.ok(b && b.w > 0 && b.h > 0 && b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 && b.y + b.h <= 1, side + '/' + el + ' ' + JSON.stringify(b));
    }
  }
});

test('çizici: bozuk ayar istisna atmaz; kare başına dizi ayırmaz', () => {
  const Mode = loadMode();
  const f = fakeCanvas();
  const m = new Mode(f.canvas);
  m.draw(audio, { visualizer: { pathSide: 'constructor', pathElement: 'toString', pathShape: 'custom', pathPoints: null } }, 0, 0);
  assert.ok(m.layoutBounds);
  const src = read('src/visualizer/modes/generative4.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(src, /Math\.random\(|Date\.now\(|performance\.now\(/);
  const draw = src.slice(src.indexOf('draw(audio, cfg, t, dt) {'));
  assert.doesNotMatch(draw.slice(0, draw.indexOf('_perim(')), /new Float32Array\(/, 'diziler _alloc içinde');
});

test('panel: Çizim Yolu kartı düzenleyiciyi ve ayarları kuruyor; düzenleyici betiği yükleniyor', () => {
  const sp = read('src/admin/scene-panels.js');
  assert.match(sp, /if \(l\.type === 'pathviz'\) pathVizControls\(out, getV, setV, rerender\);/);
  assert.match(sp, /window\.SVPathEditor\.create\(\{/);
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('path-editor.js') > 0 && html.indexOf('path-editor.js') < html.indexOf('scene-panels.js'));
  for (const page of ['src/admin/index.html', 'src/exporter/index.html', 'src/thumbs/modes.html', 'src/visualizer/index.html', 'src/web/overlay.html']) {
    const h = read(page);
    assert.ok(h.indexOf('path-shapes.js') > 0 && h.indexOf('path-shapes.js') < h.indexOf('generative4.js'), page);
  }
});

test('başa dönen kapalı serbest çizim köşelerini korur (uçlar çakışınca iki noktaya inmez)', () => {
  const raw = [];
  for (let i = 0; i <= 100; i++) {
    const a = -Math.PI / 2 + (i / 100) * Math.PI * 2;
    raw.push([Math.cos(a) * 0.4, Math.sin(a) * 0.4]);
  }
  const simp = PS.simplify(raw, 0.012);
  assert.ok(simp.length >= 8, String(simp.length));
});

/* Müzik videosu tarzları (generative4.js): her biri çiziyor, bozuk sesle istisna atmıyor,
   tohumlu (aynı kare dizisi aynı çizim). */
function styleCanvas() {
  const ops = [];
  const mk = () => new Proxy({}, {
    get: (_, k) => {
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (k === 'putImageData') return (img) => { let a = 0; for (let i = 3; i < img.data.length; i += 4) a += img.data[i]; ops.push('put:' + a); };
      if (k === 'getContext') return undefined;
      return (...args) => { ops.push(k + ':' + args.map((x) => (typeof x === 'number' ? x.toFixed(2) : typeof x)).join(',')); };
    },
    set: (_, k, val) => { ops.push('=' + String(k) + ':' + String(val)); return true; },
  });
  const ctx = mk();
  global.document = global.document || { createElement: () => ({ width: 0, height: 0, getContext: () => mk() }) };
  return { canvas: { width: 640, height: 360, getContext: () => ctx }, ops };
}
test('tarz modları çiziyor ve aynı ses dizisinde aynı kareyi veriyor', () => {
  loadMode();
  global.window.SVGenUtil = Object.assign({}, global.window.SVGenUtil, {
    rng: (seed) => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; },
    makeNoise: () => (a, b) => Math.sin(a * 1.3 + b * 0.7) * 0.5,
    onset: () => { let n = 0; return { push: () => (++n % 20 === 0) }; },
  });
  delete require.cache[require.resolve('../src/visualizer/modes/generative4.js')];
  require('../src/visualizer/modes/generative4.js');
  for (const id of ['lightstrips', 'neontunnel', 'spikecrown', 'litblobs']) {
    const run = () => {
      const f = styleCanvas();
      const m = new global.window.SVModes[id](f.canvas);
      for (let i = 0; i < 40; i++) {
        const lvl = 0.3 + 0.3 * Math.sin(i / 3);
        m.draw({ bass: lvl, treble: lvl / 2, level: lvl, getBars: (n) => new Float32Array(n).fill(lvl) }, { visualizer: { barCount: 64 } }, i / 30, 1 / 30);
      }
      return f.ops;
    };
    const a = run();
    assert.ok(a.some((o) => /^(fill|stroke|fillRect|drawImage)/.test(o)), id + ' çizmiyor');
    assert.deepStrictEqual(run(), a, id + ' tekrarlanabilir değil');
    const f = styleCanvas();
    const m = new global.window.SVModes[id](f.canvas);
    m.draw({ bass: NaN, getBars: (n) => new Float32Array(n) }, { visualizer: {} }, NaN, 0);
  }
});
