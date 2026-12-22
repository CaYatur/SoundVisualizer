'use strict';
/* Mekân düzenleri (#384) ve videoya haritalama (#386). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const W = require('../src/shared/warp.js');

const bent = (x) => Object.assign(W.defaultOutput(), { enabled: true, corners: [[x, 0], [1, 0], [1, 1], [0, 1]] });

test('düzen: kaydet, değiştir, geri yükle; kayıt canlı ayara bağlı kalmaz', () => {
  const m = { outputs: { default: bent(0.1) } };
  const p = W.savePreset(m, '  Salon A ');
  assert.strictEqual(p.name, 'Salon A');
  assert.strictEqual(W.activePreset(m), p.id);
  m.outputs.default.corners[0][0] = 0.3;
  assert.strictEqual(p.outputs.default.corners[0][0], 0.1);
  assert.strictEqual(W.activePreset(m), null);
  assert.strictEqual(W.loadPreset(m, p.id), true);
  assert.strictEqual(m.outputs.default.corners[0][0], 0.1);
  m.outputs.default.corners[0][0] = 0.4;
  assert.strictEqual(p.outputs.default.corners[0][0], 0.1, 'yüklenen düzen kayda bağlı kalmamalı');
});

test('düzen: aynı ad üstüne yazar, boş ad ve sınır aşımı reddedilir', () => {
  const m = { outputs: { default: bent(0.1) }, presets: [] };
  const a = W.savePreset(m, 'Salon');
  m.outputs.default = bent(0.2);
  assert.strictEqual(W.savePreset(m, 'SALON').id, a.id);
  assert.strictEqual(m.presets.length, 1);
  assert.strictEqual(m.presets[0].outputs.default.corners[0][0], 0.2);
  assert.strictEqual(W.savePreset(m, '   '), null);
  for (let i = 1; i < W.PRESET_MAX; i++) assert.ok(W.savePreset(m, 'd' + i));
  assert.strictEqual(W.savePreset(m, 'fazla'), null);
  assert.strictEqual(W.loadPreset(m, 'yok'), false);
});

test('düzen: panelin açtığı boş tanım farktan sayılmaz, bükülü ortak tanımı ezeni sayılır', () => {
  const blank = () => Object.assign(W.defaultOutput(), { enabled: true });
  const m = { outputs: { 2: bent(0.1) } };
  const p = W.savePreset(m, 'x');
  m.outputs.default = blank();
  assert.strictEqual(W.activePreset(m), p.id);
  const n = { outputs: { default: bent(0.1) } };
  W.savePreset(n, 'y');
  n.outputs['3'] = blank();
  assert.strictEqual(W.activePreset(n), null);
});

test('videoya giden tanım: istenmedikçe yok, ekranın kendi tanımı önce, hizalama deseni yok', () => {
  const mapping = { enabled: false, outputs: { default: bent(0.1), 7: Object.assign(bent(0.2), { testPattern: 'grid' }) } };
  assert.strictEqual(W.exportOutput(mapping, ''), null);
  assert.strictEqual(W.exportOutput(null, 'default'), null);
  assert.strictEqual(W.exportOutput(mapping, 'default').corners[0][0], 0.1);
  assert.strictEqual(W.exportOutput(mapping, '7').corners[0][0], 0.2);
  assert.strictEqual(W.exportOutput(mapping, '7').testPattern, 'none');
  assert.strictEqual(mapping.outputs['7'].testPattern, 'grid', 'ayarın kendisi değişmemeli');
  assert.strictEqual(W.exportOutput(mapping, '99').corners[0][0], 0.1, 'takılı olmayan ekran ortak tanımı alır');
  assert.strictEqual(W.exportOutput({ outputs: { default: W.defaultOutput() } }, 'default'), null);
});

test('dışa aktarıcı bükücüyü efektlerden sonra, ana opaklıktan önce çağırır', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/exporter/exporter.js'), 'utf8');
  const at = (s) => { const i = src.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.ok(at('postfx.render(comp') < at('mapper.render(comp'));
  assert.ok(at('mapper.render(comp') < at('const master ='));
});
