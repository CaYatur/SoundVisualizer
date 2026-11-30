/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ŞEKİL KATMANI (#1177): normalize ve sınırlar, köşe yarıçapı, çokgen/yıldız,
   ok, kesik desen, gradyan uçları, kutu, sese tepki (belirlenimci), renk
   çözümü; katmanın eski sürümde zararsızlığı ve kayıt noktaları. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../src/shared/shapes.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= (eps || 1e-9), (msg || '') + ' ' + a + ' != ' + b);

test('normalize: varsayılanlar, sınırlar, bilinmeyen değerler ve en çok 64 şekil', () => {
  const s = S.normalizeShape({ type: 'nope', x: 9, w: -1, fill: 'x', dash: 'y', fillColor: 'red', react: 'z', sides: 99, opacity: 3 });
  assert.strictEqual(s.type, 'rect');
  assert.strictEqual(s.x, 2);
  assert.strictEqual(s.w, 0);
  assert.strictEqual(s.fill, 'solid');
  assert.strictEqual(s.dash, 'solid');
  assert.strictEqual(s.fillColor, 'theme:0');
  assert.strictEqual(s.react, 'none');
  assert.strictEqual(s.sides, 24);
  assert.strictEqual(s.opacity, 1);
  assert.strictEqual(S.normalizeShape({ fillColor: '#ABC' }).fillColor, '#ABC');
  assert.strictEqual(S.normalizeShape({ fillColor: 'theme:0.5' }).fillColor, 'theme:0.5');
  // Çizgi ve okta yükseklik yok, dolgu yok, uç yuvarlak
  const ln = S.makeShape('line');
  assert.deepStrictEqual([ln.h, ln.fill, ln.cap], [0, 'none', 'round']);
  assert.strictEqual(S.normalizeShapes(new Array(100).fill({})).length, S.MAX_ITEMS);
  assert.deepStrictEqual(S.normalizeShapes(null), []);
  // Serbest noktalar sınırlı ve sayısal
  const p = S.normalizeShape({ type: 'path', points: [[0, 0], ['a', 1], [5, -5], null] });
  assert.deepStrictEqual(p.points, [[0, 0], [2, -2]]);
});

test('köşe yarıçapı: oran kısa kenarın yarısı, komşu toplamı kenarı aşmaz', () => {
  assert.deepStrictEqual(S.cornerRadii(200, 100, 1), [50, 50, 50, 50]);
  assert.deepStrictEqual(S.cornerRadii(200, 100, 0.5), [25, 25, 25, 25]);
  const r = S.cornerRadii(100, 40, 0, [1, 1, 0, 0]);
  assert.deepStrictEqual(r, [20, 20, 0, 0]);
  // Aşırı köşeler orantılı küçülür
  const big = S.cornerRadii(10, 100, 0, [1, 1, 1, 1]);
  assert.ok(big[0] + big[1] <= 10 + 1e-9);
});

test('çokgen ve yıldız: köşe sayısı, ilk köşe yukarıda, yarıçaplar', () => {
  const hex = S.polygonPoints(6, 10, 10);
  assert.strictEqual(hex.length, 6);
  near(hex[0][0], 0, 1e-9);
  near(hex[0][1], -10, 1e-9);
  for (const p of hex) near(Math.hypot(p[0], p[1]), 10, 1e-9);
  const star = S.polygonPoints(5, 10, 10, 0.4);
  assert.strictEqual(star.length, 10);
  near(Math.hypot(star[1][0], star[1][1]), 4, 1e-9);
  assert.strictEqual(S.polygonPoints(1, 5, 5).length, 3);
});

test('ok: gövde başın tabanında biter, iki uçta iki baş, başsız ok çizgi', () => {
  const a = S.arrowGeometry(100, 4, 4, 'triangle', false);
  assert.strictEqual(a.heads.length, 1);
  near(a.headLen, 16);
  near(a.heads[0][1][0], 50);
  assert.ok(a.shaft[1] < 50 && a.shaft[1] > 50 - 16);
  near(a.shaft[0], -50);
  const b = S.arrowGeometry(100, 4, 4, 'triangle', true);
  assert.strictEqual(b.heads.length, 2);
  assert.ok(b.shaft[0] > -50);
  const o = S.arrowGeometry(100, 4, 4, 'open', false);
  near(o.shaft[1], 50); // açık baş: gövde uca dek
  assert.deepStrictEqual(S.arrowGeometry(100, 4, 4, 'none', false).heads, []);
  // Kısa okta baş uzunluğu oku geçmez
  assert.ok(S.arrowGeometry(10, 8, 20, 'triangle', false).headLen <= 9);
});

test('kesik desen ve gradyan uçları', () => {
  assert.deepStrictEqual(S.dashPattern('solid', 4), []);
  assert.deepStrictEqual(S.dashPattern('dash', 4), [12, 8]);
  assert.strictEqual(S.dashPattern('dashdot', 2).length, 4);
  const e = S.gradientEnds(0, 200, 100);
  near(e[0], -100); near(e[2], 100); near(e[1], 0, 1e-9);
  const v = S.gradientEnds(90, 200, 100);
  near(v[1], -50, 1e-9); near(v[3], 50, 1e-9);
});

test('kutu: dönüş, ölçek, kenar ve gölge payı; birleşim', () => {
  const r = S.normalizeShape({ type: 'rect', x: 0.5, y: 0.5, w: 0.5, h: 0.25 });
  const b = S.bounds(r, 1000, 1000);
  near(b.w, 502); near(b.h, 252);
  const r90 = S.bounds(Object.assign({}, r, { rotation: 90 }), 1000, 1000);
  near(r90.w, 252, 1e-6); near(r90.h, 502, 1e-6);
  const big = S.bounds(r, 1000, 1000, 2);
  near(big.w, 1002);
  const sh = S.bounds(Object.assign({}, r, { shadowBlur: 0.01, shadowY: 0.02 }), 1000, 1000);
  assert.ok(sh.h > b.h + 60);
  // Gölge bulanıklığı yokken kayma kutuyu büyütmez (çizici de gölge çizmez)
  near(S.bounds(Object.assign({}, r, { shadowY: 0.05 }), 1000, 1000).h, b.h);
  const u = S.unionBounds([{ x: 0, y: 0, w: 10, h: 10 }, null, { x: 20, y: 5, w: 5, h: 20 }]);
  assert.deepStrictEqual(u, { x: 0, y: 0, w: 25, h: 25 });
  assert.strictEqual(S.unionBounds([]), null);
});

test('sese tepki: nabız vuruşta büyür ve söner; bas ölçekler; salınım t ile belirlenimci', () => {
  const p = S.normalizeShape({ react: 'pulse', reactAmount: 1 });
  const st = {};
  const hit = S.reactState(p, { beat: true }, 0, 1 / 60, st);
  near(hit.scale, 1.18, 1e-9);
  let last = hit.scale;
  for (let i = 0; i < 30; i++) last = S.reactState(p, { beat: false }, 0, 1 / 60, st).scale;
  near(last, 1, 1e-9);
  const bass = S.normalizeShape({ react: 'bass', reactAmount: 1 });
  near(S.reactState(bass, { bass: 1 }, 0, 0.016, {}).scale, 1.35, 1e-9);
  const wob = S.normalizeShape({ react: 'wobble', reactAmount: 1 });
  assert.deepStrictEqual(S.reactState(wob, { level: 0.5 }, 1.25, 0.016, {}), S.reactState(wob, { level: 0.5 }, 1.25, 0.016, {}));
  assert.deepStrictEqual(S.reactState(S.normalizeShape({}), { bass: 1, beat: true }, 0, 0.016, {}), { scale: 1, opacity: 1, rotation: 0 });
  assert.strictEqual(S.isReactive([S.normalizeShape({}), bass]), true);
  assert.strictEqual(S.isReactive([S.normalizeShape({}), Object.assign({}, bass, { visible: false })]), false);
});

test('renk çözümü: tema konumu paletten, hex olduğu gibi', () => {
  const pal = ['#111111', '#222222', '#333333'];
  assert.strictEqual(S.resolveColor('theme:0', pal), '#111111');
  assert.strictEqual(S.resolveColor('theme:1', pal), '#333333');
  assert.strictEqual(S.resolveColor('theme:0.5', pal), '#222222');
  assert.strictEqual(S.resolveColor('#abcdef', pal), '#abcdef');
  assert.strictEqual(S.resolveColor('theme:0', []), '#ffffff');
});

test('katman: eski sürümde zararsız, metin gibi bindirme; türü değiştiren otomasyonlar şekle dokunmaz', () => {
  const layers = read('src/visualizer/layers.js');
  // Modu tanımayan sürüm katmanı temizler, istisna atmaz
  assert.match(layers, /if \(!e\.mode\) \{ if \(e\.ctx\) e\.ctx\.clearRect\(0, 0, W, H\); return; \}/);
  assert.match(layers, /const OVERLAY_VIS = \{ text: 1, nowplaying: 1, shape: 1 \};/);
  assert.match(layers, /if \('keepFrame' in e\.mode\) e\.mode\.keepFrame = !hasLayerFx\(l\);/);
  assert.match(layers, /const hasLayerFx = \(l\) => Array\.isArray\(l\.postfx\) && l\.postfx\.some/);
  assert.match(read('src/admin/scene-shell.js'), /OVERLAY_VIS = \{ text: 1, nowplaying: 1, shape: 1 \}/);
  assert.match(read('src/shared/timeline.js'), /l\.type === 'nowplaying' \|\| l\.type === 'shape';/);
  assert.match(read('src/admin/clipdeck-panel.js'), /l\.type === 'nowplaying' \|\| l\.type === 'shape';/);
  assert.match(read('src/shared/mcp.js'), /l\.type !== 'nowplaying' && l\.type !== 'shape'/);
  assert.match(read('src/shared/autovj.js'), /\(l\.type === 'text' \|\| l\.type === 'shape'\)/);
  assert.match(read('src/shared/mode-catalog.js'), /V\('shape', 'Şekil', 'Metin', \{ cycle: false \}\)/);
  for (const p of ['src/visualizer/index.html', 'src/exporter/index.html', 'src/admin/index.html', 'src/web/overlay.html']) {
    const h = read(p);
    const a = h.indexOf('shared/shapes.js');
    const b = h.indexOf('modes/shape.js');
    assert.ok(a > 0 && b > a, p);
  }
  const panel = read('src/admin/scene-panels.js');
  assert.match(panel, /function shapeKids\(l, rerender\)/);
  assert.match(panel, /type: 'shape',\n\s+settings: \{ shape: \{ items:/);
});

test('çizici: statik şekil değişmeyen karede çizilmez, efekt varken her kare çizilir', () => {
  const mode = read('src/visualizer/modes/shape.js');
  assert.match(mode, /if \(!reactive && this\.keepFrame && sig === this\.sig\) return;/);
  assert.match(mode, /if \(s\.shadowBlur > 0\) \{/);
  assert.match(mode, /window\.SVModes\.shape = ShapeMode;/);
});
