'use strict';
/* ŞEKİL DÜZENLEME (#1177): düzen editöründe şekil katmanı (birlikte taşıma ve
 * boyutlandırma), çoklu seçim, hizalama/dağıtma (en-boy oranıyla), grup,
 * pano, modülasyon hedefleri. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const L = require('../src/shared/layout.js');
const SH = require('../src/shared/shapes.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const layerOf = () => ({
  kind: 'visualizer', type: 'shape', name: 'Şekiller',
  settings: { shape: { items: [
    { id: 'a', type: 'rect', x: 0.3, y: 0.4, w: 0.2, h: 0.1, strokeWidth: 0.01, shadowBlur: 0.02, shadowY: 0.01 },
    { id: 'b', type: 'ellipse', x: 0.6, y: 0.5, w: 0.1, h: 0.1 },
  ] } },
});

test('düzen: şekil katmanı düzenlenebilir öğe, alanlar birleşik kutunun merkezi', () => {
  const l = layerOf();
  const cfg = { layers: [l] };
  assert.strictEqual(L.kindOf(l), 'shape');
  assert.strictEqual(L.canResize(l), true);
  assert.deepStrictEqual(L.KINDS.shape.fields.map((f) => f.key), ['x', 'y']);
  const x0 = L.getField(l, cfg, 'x');
  const y0 = L.getField(l, cfg, 'y');
  assert.ok(x0 > 0.3 && x0 < 0.6 && y0 > 0.35 && y0 < 0.55, x0 + ' ' + y0);
  // Taşıma bütün şekilleri aynı miktar kaydırır
  L.moveBy(l, cfg, 0.1, -0.05);
  assert.deepStrictEqual(l.settings.shape.items.map((s) => [s.x, s.y]), [[0.4, 0.35], [0.7, 0.45]]);
  // Merkezi yazmak öteleme: aradaki uzaklık korunur
  L.setField(l, cfg, 'x', 0.5);
  assert.ok(Math.abs(L.getField(l, cfg, 'x') - 0.5) < 2e-4);
  const [a, b] = l.settings.shape.items;
  assert.ok(Math.abs((b.x - a.x) - 0.3) < 2e-4);
});

test('düzen: editörün sürükleme düzeni (başlangıca dön + toplam kayma) birikme yapmaz', () => {
  const l = layerOf();
  const cfg = { layers: [l] };
  const start = { x: L.getField(l, cfg, 'x'), y: L.getField(l, cfg, 'y') };
  const before = JSON.stringify(l.settings.shape.items.map((s) => [s.x, s.y]));
  for (let f = 1; f <= 30; f++) {
    Object.keys(start).forEach((k) => L.setField(l, cfg, k, start[k]));
    L.moveBy(l, cfg, 0.001 * f, 0.0005 * f);
  }
  Object.keys(start).forEach((k) => L.setField(l, cfg, k, start[k]));
  const after = l.settings.shape.items.map((s) => [s.x, s.y]);
  JSON.parse(before).forEach((p, i) => { assert.ok(Math.abs(p[0] - after[i][0]) < 3e-4 && Math.abs(p[1] - after[i][1]) < 3e-4, JSON.stringify([p, after[i]])); });
});

test('düzen: boyutlandırma her karede başlangıçtan; konum, boyut, kenar ve gölge ölçeklenir', () => {
  const l = layerOf();
  const cfg = { layers: [l] };
  const startVals = { x: L.getField(l, cfg, 'x'), y: L.getField(l, cfg, 'y') };
  const box = L.fallbackBox(l, cfg, 16 / 9);
  L.resizeBy(l, cfg, box, startVals, 2);
  const once = JSON.stringify(l.settings.shape.items);
  L.resizeBy(l, cfg, box, startVals, 2);
  assert.strictEqual(JSON.stringify(l.settings.shape.items), once, 'aynı çarpan aynı sonuç');
  const [a, b] = l.settings.shape.items;
  assert.deepStrictEqual([a.w, a.h, b.w, b.h], [0.4, 0.2, 0.2, 0.2]);
  assert.strictEqual(a.strokeWidth, 0.02);
  assert.strictEqual(a.shadowBlur, 0.04);
  // Sol üst köşe sabit: şekil merkezleri köşeden iki kat uzakta
  assert.ok(Math.abs((a.x - box.x) - 2 * (0.3 - box.x)) < 2e-4);
  L.resizeBy(l, cfg, box, startVals, 1);
  assert.deepStrictEqual(l.settings.shape.items.map((s) => [s.x, s.y, s.w, s.h]), [[0.3, 0.4, 0.2, 0.1], [0.6, 0.5, 0.1, 0.1]]);
  // En büyük şekil 4 kısa kenarı aşmaz
  L.resizeBy(l, cfg, box, startVals, 1000);
  assert.ok(l.settings.shape.items.every((s) => s.w <= 4));
});

test('düzen dosyası: şekil katmanı dışa aktarılır, içe aktarımda katman kurulur', () => {
  const l = layerOf();
  const data = L.exportLayout([l], { layers: [l] }, { aspect: '16:9' });
  assert.strictEqual(data.elements[0].kind, 'shape');
  assert.strictEqual(data.elements[0].params.items.length, 2);
  const cfg = { layers: [] };
  const r = L.importLayout(cfg, data, (spec) => Object.assign({ id: 'new' }, spec));
  assert.deepStrictEqual([r.ok, r.added], [true, 1]);
  assert.deepStrictEqual([cfg.layers[0].kind, cfg.layers[0].type], ['visualizer', 'shape']);
  assert.strictEqual(cfg.layers[0].settings.shape.items[1].type, 'ellipse');
});

test('model: grup kimliği korunur, geçersizi boşalır; çizimi etkilemez', () => {
  assert.strictEqual(SH.normalizeShape({ type: 'rect', group: 'grp_ab' }).group, 'grp_ab');
  assert.strictEqual(SH.normalizeShape({ type: 'rect', group: 'kötü grup!' }).group, '');
  assert.strictEqual(SH.normalizeShape({ type: 'rect' }).group, '');
});

test('denetçi: çoklu seçim, birimler, hizalama/dağıtma ortak kuralla ve en-boy oranıyla', () => {
  const sp = read('src/admin/scene-panels.js');
  const body = sp.slice(sp.indexOf('function shapeKids('), sp.indexOf('function shapeKids(') + 26000);
  assert.match(sp, /const shapeMulti = \{\};\n  const shapeFocus = \{\};\n  const shapeClip = \{ data: null \};/);
  assert.match(body, /if \(e\.ctrlKey \|\| e\.metaKey\)/);
  assert.match(body, /\} else if \(e\.shiftKey && items\[sel\]\) \{/);
  // Gruptaki şekle tıklamak grubun hepsini seçer
  assert.match(body, /selectOnly\(g \? items\.filter\(\(x\) => groupOf\(x\) === g\)\.map\(\(x\) => x\.id\) : \[s\.id\], s\.id\)/);
  // Kare değil önizlemenin oranı (eski 1000x1000 hatası)
  assert.match(body, /getPropertyValue\('--sv-ar'\)/);
  assert.match(body, /const W = 1000 \* A;/);
  assert.doesNotMatch(body, /SH\.bounds\(n, 1000, 1000\)/);
  // Birden çok birim seçimin kutusuna, dağıtma en az üç birim: düzen editörüyle aynı işlevler
  assert.match(body, /window\.SVLayout\.alignDeltas\(us, mode\)/);
  assert.match(body, /window\.SVLayout\.distributeDeltas\(us, axis\)/);
  assert.match(body, /\['dist-h', 'Yatayda eşit dağıt \(en az 3\)', \(\) => distributeSel\('x'\), nUnits < 3\]/);
  // Klavye: sayfanın kısayollarına sızmaz (Sil katmanı silmesin)
  assert.match(body, /if \(done\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); \}/);
  // Pano biçimi ve kopyada yeni kimlik + grubun kendi içinde yeni kimliği
  assert.match(body, /const CLIP_TYPE = 'sv-shapes';/);
  assert.match(body, /c\.id = SH\.newId\(\);/);
  // Yapıştırılan yalnız modelin alanları: panodaki yabancı anahtar (__proto__ dahil) ayara girmez
  assert.match(body, /const clean = SH\.normalizeShapes\(data\.items\);/);
  assert.match(body, /gmap\.set\(src\.group, 'grp_'/);
  // Hazır tasarımın parçaları grup olarak gelir
  assert.match(body, /if \(made\.length > 1\) \{ const g = 'grp_'/);
});

test('modülasyon: her şeklin taşıdığı sayısal alanlar hedef', () => {
  const mp = read('src/admin/modulation-panel.js');
  assert.match(mp, /shapeTargets\(l, i, g, out\);/);
  assert.match(mp, /'layers\.' \+ i \+ '\.settings\.shape\.items\.' \+ k \+ '\.' \+ key/);
  assert.match(mp, /if \(typeof s\[key\] !== 'number'\) continue;/);
  // Katalogu çalıştır: sahte pencereyle
  const vm = require('vm');
  const src = mp;
  const m = src.match(/const SHAPE_TARGETS = \[[\s\S]*?\n  \];\n  function shapeTargets[\s\S]*?\n  \}\n/);
  assert.ok(m, 'shapeTargets bulunamadı');
  const ctx = vm.createContext({ out: [] });
  vm.runInContext(m[0] + '\nshapeTargets({ kind: "visualizer", type: "shape", settings: { shape: { items: [{ type: "rect", x: 0.5, y: 0.5, w: 0.2 }, { name: "Rozet", type: "star", rotation: 10 }] } } }, 2, "Katman 3", out);', ctx);
  const paths = ctx.out.map((o) => o.path);
  assert.deepStrictEqual(paths, ['layers.2.settings.shape.items.0.x', 'layers.2.settings.shape.items.0.y', 'layers.2.settings.shape.items.0.w', 'layers.2.settings.shape.items.1.rotation']);
  assert.strictEqual(ctx.out[0].group, 'Katman 3 · Dikdörtgen 1');
  assert.strictEqual(ctx.out[3].group, 'Katman 3 · Rozet');
});

test('düzen editörü şekil katmanını adlandırıyor, simgeler var', () => {
  const le = read('src/admin/layout-editor.js');
  assert.match(le, /shape: 'Şekiller' \}/);
  const icons = read('src/shared/icons.js');
  assert.match(icons, /\n    group: \[/);
  assert.match(icons, /\n    ungroup: \[/);
});

test('çizici: aynı dizi yerinde değişince şekil yeniden çizilir (önbellek içeriğe bağlı)', () => {
  const vm = require('vm');
  let clears = 0;
  const ctx2d = new Proxy({}, { get: (t, k) => (k === 'clearRect' ? () => { clears++; } : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 1600, height: 900, getContext: () => ctx2d };
  const win = { SVShapes: SH };
  const ctx = vm.createContext({ window: win, Math, JSON, Object, Array, Number, String, Map, Set });
  vm.runInContext(read('src/visualizer/modes/shape.js'), ctx);
  const m = new win.SVModes.shape(canvas);
  const items = [{ id: 'a', type: 'rect', x: 0.3, y: 0.4, w: 0.2, h: 0.1 }];
  const cfg = { shape: { items }, background: { gradient: { colors: ['#ffffff', '#000000'] } } };
  m.draw({}, cfg, 0, 0.016);
  const box0 = m.layoutBounds.x;
  m.draw({}, cfg, 0.016, 0.016);
  assert.strictEqual(clears, 1, 'değişmeyen şekil yeniden çizilmez');
  items[0].x = 0.6; // panel önizlemesi: aynı dizi, aynı nesne
  m.draw({}, cfg, 0.032, 0.016);
  assert.strictEqual(clears, 2, 'yerinde değişiklik yeniden çizer');
  assert.ok(m.layoutBounds.x > box0 + 0.25, 'kutu yeni konumda');
});
