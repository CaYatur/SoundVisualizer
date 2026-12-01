'use strict';
/* DÜZEN EDİTÖRÜNDE ŞEKİL BAŞINA TUTAMAÇ (#1177). Şekil katmanı tek kutuydu: tek bir şekli
   tuvalde taşımak ya da boyutlandırmak olmuyordu. Şimdi birim (grupsuz şekil ya da grup)
   başına kutu; vekil katman gerçek şekil nesnelerine başvurur. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
global.window = global.window || {};
global.window.SVShapes = require('../src/shared/shapes.js');
const LY = require('../src/shared/layout.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const layerOf = () => ({
  id: 'L1', kind: 'visualizer', type: 'shape',
  settings: { shape: { items: [
    { id: 'a', type: 'rect', x: 0.2, y: 0.2, w: 0.2, h: 0.1 },
    { id: 'b', type: 'ellipse', x: 0.6, y: 0.6, w: 0.1, h: 0.1, group: 'g1' },
    { id: 'c', type: 'star', x: 0.7, y: 0.6, w: 0.1, h: 0.1, group: 'g1' },
    { id: 'd', type: 'line', x: 0.5, y: 0.9, w: 0.4 },
  ] } },
});

test('birimler: grupsuz şekil tek, aynı gruptakiler birlikte; sıra korunur', () => {
  const u = LY.shapeUnits(layerOf());
  assert.deepStrictEqual(u.map((x) => x.key), ['s:a', 'g:g1', 's:d']);
  assert.deepStrictEqual(u[1].items.map((x) => x.id), ['b', 'c']);
  assert.deepStrictEqual(LY.shapeUnits({ kind: 'visualizer', type: 'shape' }), []);
});

test('vekil üstünden taşıma ve ölçekleme yalnız o birimin gerçek şekillerini değiştirir', () => {
  const layer = layerOf();
  const cfg = { layers: [layer] };
  const units = LY.shapeUnits(layer);
  const grp = LY.shapeProxy(layer, units[1], 'L1::g:g1');
  assert.strictEqual(LY.kindOf(grp), 'shape');
  LY.moveBy(grp, cfg, 0.1, -0.05);
  const it = layer.settings.shape.items;
  assert.deepStrictEqual([it[1].x, it[1].y, it[2].x, it[2].y], [0.7, 0.55, 0.8, 0.55]);
  assert.deepStrictEqual([it[0].x, it[3].x], [0.2, 0.5], 'diğer birimler yerinde');
  // Alanlar birimin kutusu: merkezi yazmak birimi kaydırır
  const single = LY.shapeProxy(layer, units[0], 'L1::s:a');
  const cx = LY.getField(single, cfg, 'x');
  LY.setField(single, cfg, 'x', cx + 0.1);
  assert.ok(Math.abs(it[0].x - 0.3) < 1e-6, String(it[0].x));
  // Ölçekleme: yalnız seçili şekil
  const box = LY.fallbackBox(single, cfg, 16 / 9);
  LY.resizeBy(single, cfg, box, {}, 2);
  assert.ok(Math.abs(it[0].w - 0.4) < 1e-6 && Math.abs(it[0].h - 0.2) < 1e-6);
  assert.strictEqual(it[3].w, 0.4, 'çizgi değişmedi');
  // Kutu birimin kendisi (katmanın birleşik kutusu değil)
  const whole = LY.fallbackBox(layer, cfg, 16 / 9);
  const unitBox = LY.fallbackBox(grp, cfg, 16 / 9);
  assert.ok(unitBox.w < whole.w && unitBox.h < whole.h);
});

test('editör: çok birimli katman birim başına öğe; görünürlük ve kilit gerçek katmana', () => {
  const s = read('src/admin/layout-editor.js');
  assert.match(s, /const units = kind === 'shape' && LY\(\)\.shapeUnits \? LY\(\)\.shapeUnits\(layer\) : \[\];\n\s+if \(units\.length > 1\) \{/);
  assert.match(s, /layer: LY\(\)\.shapeProxy\(layer, u, id\), parent: layer, unit: u,/);
  assert.match(s, /const real = e\.parent \|\| e\.layer;/);
  assert.match(s, /e\.unit\.items\.forEach\(\(it\) => \{ if \(it\) it\.visible = show; \}\);/);
  assert.match(s, /LY\(\)\.revealHolder\(e\.parent \|\| e\.layer, cfg\)/);
});

test('editör: şekil biriminin açılış animasyonu katmanın kendisine yazılır', () => {
  const s = read('src/admin/layout-editor.js');
  assert.match(s, /const owner = cur\.parent \|\| cur\.layer;\n\s+const spec = LY\(\)\.revealOf\(owner, P\(\)\.cfg\(\)\);/);
  assert.match(s, /const h = LY\(\)\.revealHolder\(owner, P\(\)\.cfg\(\)\);/);
});
