'use strict';
/* DÜZEN EDİTÖRÜNDE DÖNDÜRME TUTAMACI (#1177). Şekil yalnız denetçideki alanla dönüyordu. Tek şekil
   yerinde döner; grup kendi merkezi çevresinde, konumlar karenin en-boy oranıyla pikselde döner. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
global.window = global.window || {};
global.window.SVShapes = require('../src/shared/shapes.js');
const LY = require('../src/shared/layout.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-3);

test('tek şekil yerinde döner; başlangıçtan hesaplanır (birikme yok); -180..180', () => {
  const layer = { id: 'L', kind: 'visualizer', type: 'shape', settings: { shape: { items: [{ id: 'a', type: 'rect', x: 0.3, y: 0.4, w: 0.2, h: 0.1, rotation: 170 }] } } };
  const cfg = { layers: [layer] };
  assert.strictEqual(LY.canRotate(layer), true);
  assert.strictEqual(LY.canRotate({ kind: 'logo' }), false);
  const box = LY.fallbackBox(layer, cfg, 16 / 9);
  const sv = {};
  LY.rotateBy(layer, cfg, box, sv, 20, 16 / 9);
  LY.rotateBy(layer, cfg, box, sv, 30, 16 / 9);
  const it = layer.settings.shape.items[0];
  assert.strictEqual(it.rotation, -160, '170 + 30 = 200 → -160');
  assert.deepStrictEqual([it.x, it.y], [0.3, 0.4], 'tek şekil yerinde');
  LY.rotateBy(layer, cfg, box, sv, 0, 16 / 9);
  assert.strictEqual(it.rotation, 170, 'sıfıra dönünce başlangıç');
});

test('grup merkezi çevresinde döner; en-boy oranıyla pikselde (90° sonra mesafe korunur)', () => {
  const A = 16 / 9;
  const layer = { id: 'G', kind: 'visualizer', type: 'shape', settings: { shape: { items: [
    { id: 'a', type: 'ellipse', x: 0.4, y: 0.5, w: 0.05, h: 0.05, group: 'g' },
    { id: 'b', type: 'ellipse', x: 0.6, y: 0.5, w: 0.05, h: 0.05, group: 'g' },
  ] } } };
  const cfg = { layers: [layer] };
  const box = LY.fallbackBox(layer, cfg, A);
  LY.rotateBy(layer, cfg, box, {}, 90, A);
  const [a, b] = layer.settings.shape.items;
  // Merkez (0.5, 0.5); yatay 0.1 genişlik = 0.1*A piksel → dikeyde 0.1*A yükseklik oranı
  assert.ok(near(a.x, 0.5) && near(b.x, 0.5), a.x + ' ' + b.x);
  assert.ok(near(a.y, 0.5 - 0.1 * A, 2e-3) && near(b.y, 0.5 + 0.1 * A, 2e-3), a.y + ' ' + b.y);
  assert.deepStrictEqual([a.rotation, b.rotation], [90, 90]);
});

test('editör: tutamaç yalnız döndürülebilen öğede; işleyici ve stil', () => {
  const s = read('src/admin/layout-editor.js');
  assert.match(s, /if \(LY\(\)\.canRotate && LY\(\)\.canRotate\(e\.layer\)\) \{/);
  assert.match(s, /function startRotate\(ev, id, boxEl\) \{/);
  assert.match(s, /if \(m\.shiftKey\) deg = Math\.round\(deg \/ 15\) \* 15;/);
  assert.match(s, /if \(cancel\) \{ if \(d\.moved\) write\(0\); \}/);
  assert.match(read('src/admin/pages.css'), /\.lay-rot \{/);
  assert.match(read('src/shared/i18n.js'), /'Döndürmek için sürükleyin \(Shift: 15° adım\)': 'Drag to rotate \(Shift: 15° steps\)'/);
});
