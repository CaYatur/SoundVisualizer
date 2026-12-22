'use strict';
/* Bütün 2B modlar uç ayarlarda: sonlu olmayan sayı, negatif yarıçap ya da istisna yok.
   Tarayıcıda negatif yarıçap arc() içinde hata atar ve katman o karede yarım kalır. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const MC = require('../src/shared/mode-catalog.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
// Kendi motoru ya da kendi testi olanlar; GPU sahnelerinin 2B yedeği de burada çiziliyor
const SKIP = new Set(['none', 'custom', 'milkdrop', 'geometry', 'feedback', 'solid', 'gradient', 'text', 'nowplaying', 'shape']);
const RADIUS = { arc: [2], ellipse: [2, 3], createRadialGradient: [2, 5] };

let note = () => {};
const finite = (name, a) => {
  for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) return note(`${name}(${a.map((v) => (typeof v === 'object' ? 'nesne' : v)).join(',')})`);
  for (const i of RADIUS[name] || []) if (a[i] < 0) return note(`${name} yarıçapı ${a[i]}`);
};
const pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h) * 4) });

function canvas(w, h) {
  const c = { width: w || 300, height: h || 150, style: {}, addEventListener() {}, removeEventListener() {} };
  const special = {
    canvas: c,
    measureText: () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    getImageData: (x, y, iw, ih) => pixels(iw | 0, ih | 0),
    createImageData: (iw, ih) => (typeof iw === 'object' ? pixels(iw.width, iw.height) : pixels(iw | 0, ih | 0)),
    createPattern: () => ({ setTransform() {} }),
  };
  const ctx = new Proxy(special, {
    get(o, k) {
      if (k in o) return o[k];
      const name = String(k);
      const stops = { addColorStop: (p, col) => { if (!(p >= 0 && p <= 1)) note('addColorStop ' + p); if (/NaN|undefined/.test(col)) note('renk ' + col); } };
      return (o[k] = (...a) => { finite(name, a); return stops; });
    },
    set(o, k, v) {
      if (/NaN|undefined/.test(typeof v === 'string' ? v : '') || (typeof v === 'number' && !Number.isFinite(v))) note(`${String(k)} = ${v}`);
      o[k] = v;
      return true;
    },
  });
  c.getContext = (t) => (t === '2d' ? ctx : null);
  return c;
}

function load() {
  const window = { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  const node = () => ({ style: {}, addEventListener() {}, setAttribute() {}, appendChild() {}, remove() {} });
  const document = { createElement: (t) => (t === 'canvas' ? canvas() : node()), addEventListener() {}, body: node(), documentElement: node(), head: node(), fonts: { load: () => Promise.resolve(), check: () => true } };
  class Path2D { constructor() { return new Proxy({}, { get: (o, k) => (...a) => finite(String(k), a) }); } }
  class ImageData { constructor(w, h) { Object.assign(this, pixels(w | 0, h | 0)); } }
  const box = vm.createContext({ window, self: window, document, Path2D, ImageData, performance, console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, Image: class { addEventListener() {} }, navigator: { userAgent: '' }, localStorage: { getItem: () => null, setItem() {} }, location: { search: '', href: 'http://x/' }, URL });
  const list = [...read('src/thumbs/modes.html').matchAll(/src="\.\.\/([^"]+)"/g)].map((m) => 'src/' + m[1]);
  for (const f of list) if (!/i18n|milkdrop/.test(f)) vm.runInContext(read(f), box, { filename: f });
  return window;
}

const W = load();
const defaults = JSON.stringify(W.SV.defaultConfig());
const audio = new W.SVAudio();
function feed(level, i) {
  const n = 2048, freq = new Uint8Array(audio.bins).fill(level * 255), time = new Uint8Array(n), left = new Uint8Array(n), right = new Uint8Array(n);
  for (let k = 0; k < n; k++) { time[k] = left[k] = 128 + 127 * level * Math.sin(k / 9 + i); right[k] = 128 - 127 * level * Math.sin(k / 5); }
  audio.ingestFrame({ freq, time, left, right, sampleRate: 48000 });
  audio.update(1 / 60);
}
const VMIN = { barCount: 1, colorMode: 'theme', gap: 0, thickness: 0, lineWidth: 0, sensitivity: 0, glow: 0, minFreq: 20, maxFreq: 21 };
const VMAX = { barCount: 255, gap: 0.95, thickness: 1, lineWidth: 12, sensitivity: 3, glow: 1, minFreq: 20, maxFreq: 22000, mirror: true };

for (const kind of ['visualizer', 'background']) {
  test(`${kind}: uç ayarlarda geçerli çizim`, () => {
    const bad = new Set();
    let count = 0;
    for (const id of MC.ids(kind)) {
      if (SKIP.has(id)) continue;
      const Mode = (kind === 'visualizer' ? W.SVModes : W.SVBackgrounds)[id];
      assert.ok(Mode, id + ' kayıtlı');
      count++;
      for (const edge of ['varsayılan', 'en az', 'en çok']) {
        for (const [w, h] of [[160, 90], [1, 1]]) {
          note = (s) => bad.add(`${id} ${w}x${h} ${edge}: ${s}`.slice(0, 160));
          const cfg = JSON.parse(defaults);
          if (edge === 'en az') cfg.background.gradient.colors = ['#3aa6ff']; // tek renkli tema
          if (kind === 'visualizer') Object.assign(cfg.visualizer, { type: id }, edge === 'en az' ? VMIN : edge === 'en çok' ? VMAX : {});
          else {
            cfg.background.type = id;
            if (edge !== 'varsayılan') cfg.background[id] = Object.fromEntries(MC.settingsOf(kind, id).map((q) => [q[0], q[edge === 'en az' ? 2 : 3]]));
          }
          try {
            const c = canvas(w, h), m = new Mode(c);
            for (let i = 0; i < 4; i++) {
              feed(i === 2 ? 0 : 1, i);
              const t = i / 60, dt = i === 3 ? 0 : 1 / 60;
              if (kind === 'visualizer') m.draw(audio, cfg, t, dt);
              else m.draw(c.getContext('2d'), audio, cfg, t, w, h, dt);
            }
            if (m.dispose) m.dispose();
          } catch (e) { note('istisna ' + e.message); }
        }
      }
    }
    assert.ok(count > 40, 'katalog okundu: ' + count);
    assert.deepStrictEqual([...bad].slice(0, 20), []);
  });
}
