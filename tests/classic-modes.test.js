'use strict';
/* Sade modlar (src/visualizer/modes/classics.js). Kayıt ve çeviri eşleşmesi
   mode-catalog.test.js'te; burada çizimin kendisi. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const MC = require('../src/shared/mode-catalog.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const IDS = ['sidebars', 'edgebars', 'eq10', 'recorder', 'stereowave', 'linespectrum', 'ledring', 'bellpeaks', 'halfring', 'dotring', 'sinebundle', 'speaker', 'cassette', 'edgeframe'];

function load() {
  const window = { SV: { hexToRgb01: () => [0.2, 0.4, 0.8] }, SVGlow: class { apply() {} } };
  const box = vm.createContext({ window, Math, Float32Array, Uint8Array, Number, Object });
  for (const f of ['generative.js', 'classics.js']) vm.runInContext(read('src/visualizer/modes/' + f), box);
  return window.SVModes;
}
/* Çizim çağrılarını sayılarıyla kaydeden tuval. NaN olan çağrı hatadır. */
function canvas(w, h) {
  const ops = [];
  const ctx = new Proxy({}, {
    get: (o, k) => {
      if (k in o) return o[k];
      return (...a) => {
        for (const x of a) if (typeof x === 'number') assert.ok(Number.isFinite(x), String(k) + ' sonlu sayı ister');
        ops.push(String(k) + ':' + a.map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join(','));
        return { addColorStop() {} };
      };
    },
  });
  return { width: w, height: h, getContext: () => ctx, ops };
}
function audio(level) {
  const L = new Uint8Array(2048), R = new Uint8Array(2048);
  for (let i = 0; i < 2048; i++) { L[i] = 128 + Math.sin(i / 20) * level * 120; R[i] = 128 + Math.sin(i / 7) * level * 60; }
  return { getBars: (n) => new Float32Array(n).fill(level), timeL: L, timeR: R, timeBytes: L };
}
const cfg = { visualizer: { barCount: 64, colorMode: 'custom', color: '#fff', color2: '#000' }, background: {} };

test('her boyda ve seste sonlu değerlerle çizer, arkaplanı açık bırakır', () => {
  const modes = load();
  for (const id of IDS) {
    assert.ok(MC.get('visualizer', id), id + ' katalogda');
    for (const [w, h] of [[640, 360], [360, 640], [2, 2]]) {
      for (const level of [0, 0.5, 5]) {
        for (const extra of [{}, { mirror: true, cap: false, gap: 0.8, barCount: 0 }]) {
          const c = canvas(w, h);
          const m = new modes[id](c);
          const conf = { visualizer: Object.assign({}, cfg.visualizer, extra), background: {} };
          for (let i = 0; i < 3; i++) m.draw(audio(level), conf, i / 60, 1 / 60);
          assert.ok(c.ops.includes(`clearRect:0.00,0.00,${w.toFixed(2)},${h.toFixed(2)}`), id);
          m.dispose();
        }
      }
    }
  }
});

test('aynı girdi aynı kareyi verir', () => {
  const run = (id) => {
    const c = canvas(320, 180), m = new (load()[id])(c);
    for (let i = 0; i < 30; i++) m.draw(audio(Math.abs(Math.sin(i))), cfg, i / 30, 1 / 30);
    return c.ops.join('\n');
  };
  for (const id of IDS) assert.strictEqual(run(id), run(id), id);
});

test('ses kaydı kare hızından bağımsız akar', () => {
  const head = (fps) => {
    const m = new (load().recorder)(canvas(320, 180));
    for (let i = 0; i < fps * 2; i++) m.draw(audio(0.5), cfg, i / fps, 1 / fps);
    return m.head;
  };
  assert.ok(Math.abs(head(30) - head(144)) <= 1);
});

test('stereo dalga iki kanalı derin çözümleme kapalıyken de ayrı çizer', () => {
  const window = {};
  vm.runInNewContext(read('src/visualizer/audio.js'), { window, Math, Float32Array, Uint8Array, performance, Object, Number });
  const a = new window.SVAudio(), src = audio(0.5);
  a.ingestFrame({ freq: new Uint8Array(a.bins), time: src.timeBytes, left: src.timeL, right: src.timeR });
  a._analysisOn = false;
  a.update(1 / 60);
  const c = canvas(320, 180), m = new (load().stereowave)(c);
  m.draw(a, cfg, 0, 1 / 60);
  const parts = c.ops.join('\n').split('beginPath:').filter((p) => p.split('lineTo').length > 100);
  assert.strictEqual(parts.length, 2);
  const shape = (p, mid) => p.match(/lineTo:[\d.]+,[\d.]+/g).map((s) => Math.round(Number(s.split(',')[1]) - mid));
  assert.notDeepStrictEqual(shape(parts[0], 180 * 0.28), shape(parts[1], 180 * 0.72));
});

test('her sayfada yardımcılarından sonra yükleniyor', () => {
  for (const page of ['src/admin/index.html', 'src/exporter/index.html', 'src/thumbs/modes.html', 'src/visualizer/index.html', 'src/web/overlay.html']) {
    const html = read(page);
    assert.ok(html.indexOf('modes/classics.js') > html.indexOf('modes/generative.js'), page);
  }
});
