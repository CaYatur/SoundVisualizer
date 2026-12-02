'use strict';
/* LOGO TOPU: kenar eğrisi, ses aralığı, yankı, ortadaki görsel (logo / kapak / boş). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
global.window = global.window || {};
require('../src/shared/defaults.js');
window.SVGlow = window.SVGlow || class { apply() {} };
require('../src/visualizer/modes/generative.js');
require('../src/visualizer/modes/logo-orb.js');
const Orb = window.SVModes.logoorb;

function stage() {
  const log = { fills: [], images: [] };
  let pts = [];
  const ctx = {
    clearRect() {}, save() {}, restore() {}, clip() {}, closePath() {},
    beginPath() { pts = []; },
    moveTo(x, y) { pts.push([x, y]); },
    lineTo(x, y) { pts.push([x, y]); },
    arc(x, y, r) { pts.arc = r; },
    fill(rule) { log.fills.push({ color: this.fillStyle, pts, arc: pts.arc, rule }); },
    drawImage(src, x, y, w, h) { log.images.push({ src, x, y, w, h }); },
  };
  const mode = new Orb({ width: 400, height: 400, getContext: () => ctx });
  return { mode, log };
}
/* Vurup duran bas: dört bantta 0.5 sn'de bir */
const audioAt = (i, asked) => ({
  getBars(n, lo, hi) { if (asked) asked.push([lo, hi]); return new Float32Array(n).fill(i % 30 < 4 ? 0.9 : 0.1); },
});
const run = (s, vis, frames, asked) => {
  let peak = 0;
  for (let i = 0; i < frames; i++) {
    s.log.fills.length = 0; s.log.images.length = 0;
    s.mode.draw(audioAt(i, asked), { visualizer: vis }, i / 60, 1 / 60);
    const ring = s.log.fills.filter((f) => f.rule === 'evenodd').pop();
    for (const [x, y] of ring.pts) peak = Math.max(peak, Math.hypot(x - 200, y - 200));
  }
  return peak;
};

test('kenar eğrisi: her bant bir tepe, aralar vadi, iki uçta kırık yok', () => {
  const a = [1, 0.5, 0.8];
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(Orb.bulge(a, 3, (i * 2 + 1) / 6) - a[i]) < 1e-9, 'tepe ' + i);
  assert.ok(Orb.bulge(a, 3, 0) < 0.35 && Orb.bulge(a, 3, 1 / 3) < 0.35, 'vadi');
  for (const end of [0, 1]) {
    const d = Math.abs(Orb.bulge(a, 3, end) - Orb.bulge(a, 3, Math.abs(end - 1e-3)));
    assert.ok(d < 1e-3, 'uçta eğim sıfıra yakın: ' + d);
  }
  for (let i = 0; i <= 100; i++) assert.ok(Orb.bulge([1, 0, 1, 0], 4, i / 100) >= 0, 'içeri çökmez');
});

test('vuruşta kabarır, sessizlikte halka tam daire', () => {
  const s = stage();
  assert.ok(run(s, { orbPulse: 0 }, 120) > 100 * 1.15, 'kabarma');
  const q = stage();
  for (let i = 0; i < 60; i++) { q.log.fills.length = 0; q.mode.draw({ getBars: (n) => new Float32Array(n) }, { visualizer: {} }, i / 60, 1 / 60); }
  const ring = q.log.fills.filter((f) => f.rule === 'evenodd').pop();
  for (const [x, y] of ring.pts.slice(0, 256)) assert.ok(Math.abs(Math.hypot(x - 200, y - 200) - 100) < 1e-6);
  assert.deepStrictEqual(q.mode.layoutBounds, { x: 0.25, y: 0.25, w: 0.5, h: 0.5 });
});

test('tepki aralığı seçilir: bas, orta, tiz ya da katmanın kendi aralığı', () => {
  const want = { bass: [30, 260], mid: [250, 2200], treble: [2500, 12000], range: [60, 5000], bozuk: [30, 260] };
  for (const k of Object.keys(want)) {
    const asked = [];
    run(stage(), { orbBand: k, minFreq: 60, maxFreq: 5000 }, 1, asked);
    assert.deepStrictEqual(asked[0], want[k], k);
  }
});

test('yankı sayısı ve kapalı yankı; disk opaklığı 0 ise ortası boyanmaz', () => {
  const count = (vis) => { const s = stage(); run(s, vis, 2); return { rings: s.log.fills.filter((f) => f.rule === 'evenodd').length, discs: s.log.fills.filter((f) => f.rule !== 'evenodd').length }; };
  assert.deepStrictEqual(count({ orbEchoes: 5 }), { rings: 6, discs: 1 });
  assert.deepStrictEqual(count({ orbEcho: 'none' }), { rings: 1, discs: 1 });
  assert.deepStrictEqual(count({ orbEcho: 'dark', orbEchoes: 2, orbFillAlpha: 0 }), { rings: 3, discs: 0 });
});

test('kare hızı görüntüyü değiştirmez (dışa aktarma 30/60 fps)', () => {
  const at = (fps) => {
    const s = stage();
    for (let i = 0; i < fps; i++) s.mode.draw({ getBars: (n) => new Float32Array(n).fill(i >= fps / 2 ? 0.8 : 0.1) }, { visualizer: {} }, i / fps, 1 / fps);
    return s.mode.lv[0];
  };
  assert.ok(Math.abs(at(30) - at(60)) < 0.06, at(30) + ' / ' + at(60));
});

test('ortadaki görsel: logo diske sığar, kapak doldurur, yoksa boş', () => {
  const s = stage();
  run(s, { orbPulse: 0 }, 1);
  assert.strictEqual(s.log.images.length, 0, 'boş');
  s.mode.center = { source: 'L', width: 300, height: 400 };
  run(s, { orbPulse: 0 }, 1);
  const l = s.log.images[0];
  assert.ok(Math.abs(Math.hypot(l.w, l.h) - 184) < 1e-6, 'köşegen = disk çapı');
  s.mode.center = { source: 'K', width: 300, height: 400, cover: true };
  run(s, { orbPulse: 0 }, 1);
  assert.ok(Math.abs(s.log.images[0].w - 184) < 1e-6 && s.log.images[0].h > 184, 'kısa kenar diski doldurur');
});

test('yığın ortaya yalnız katmanın kendi logosunu verir, genel logoya düşmez', () => {
  require('../src/visualizer/layers.js');
  const LS = window.SVLayers.LayerStack;
  const img = { naturalWidth: 10, naturalHeight: 5 };
  const self = { _getImage: () => img, _logoDrawable: () => null };
  const pic = (logo, cfg) => LS.prototype._centerPicture.call(self, { settings: logo ? { logo } : {} }, cfg || { logo: { enabled: true, src: 'data:genel' } }, null, 0);
  assert.strictEqual(pic(null), null);
  assert.strictEqual(pic({ enabled: true, source: 'manual', src: '' }), null);
  assert.strictEqual(pic({ enabled: false, src: 'data:x' }), null, 'boş seçili');
  assert.deepStrictEqual(pic({ enabled: true, source: 'manual', src: 'data:x' }), { source: img, width: 10, height: 5, cover: false });
});

test('bağlantılar: beş sayfa, dışa aktarma ön yüklemesi, çalan parça isteği, yerleşim', () => {
  for (const p of ['src/admin/index.html', 'src/exporter/index.html', 'src/thumbs/modes.html', 'src/visualizer/index.html', 'src/web/overlay.html']) {
    const h = read(p);
    assert.ok(h.indexOf('modes/logo-orb.js') > h.indexOf('modes/generative.js'), p);
  }
  assert.match(read('src/exporter/exporter.js'), /l\.type === 'logoorb'\) addLogo\(/);
  assert.match(read('src/main/main.js'), /l\.type === 'logoorb' && wantsTrackLogoArtwork\(over\.logo\)/);
  const L = require('../src/shared/layout.js');
  const box = L.KINDS.logoorb.fallbackBox({}, 16 / 9);
  assert.ok(Math.abs(box.h - 0.5) < 1e-9 && Math.abs(box.x + box.w / 2 - 0.5) < 1e-9);
  const d = window.SV.defaultConfig().visualizer;
  for (const k of ['orbSize', 'orbPeaks', 'orbBand', 'orbEcho']) assert.ok(d[k] !== undefined, k);
});
