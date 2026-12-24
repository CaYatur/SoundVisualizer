/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/shared/output-layout.js');

const wall = (o) => ({ wall: Object.assign({ enabled: true, cols: 3, rows: 2, w: 1000, h: 600, gapX: 20, gapY: 10 }, o) });
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= (e || 1e-9), (m || '') + ' ' + a + ' / ' + b);

test('varsayılan ayar hiçbir çıkışı değiştirmez', () => {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  const d = global.window.SV.defaultConfig().outputLayout;
  assert.deepStrictEqual(d.wall, L.normWall(null));
  for (const root of [d, null, undefined, {}, 7]) {
    assert.strictEqual(L.rotationOf(root, 5), 0);
    assert.strictEqual(L.wallOf(root, 5), null);
  }
});

test('ekranın kendi seçimi varsayılanın önüne geçer; bozuk değer yok sayılır', () => {
  const r = { rotate: { default: 90, 7: 0, 8: 270, 9: 45 } };
  assert.deepStrictEqual([1, 7, 8, 9, null].map((id) => L.rotationOf(r, id)), [90, 0, 270, 0, 90]);
  const root = Object.assign(wall(), { cells: { default: 'all', 1: '2,1', 2: 'none', 3: '9,9' } });
  assert.strictEqual(L.wallOf(root, 1).cell, '2,1');
  assert.strictEqual(L.wallOf(root, 2), null);
  assert.strictEqual(L.wallOf(root, 3).cell, 'all', 'olmayan panel');
  assert.strictEqual(L.wallOf(root, 4).cell, 'all');
  const w = L.normWall({ cols: 99, rows: -1, w: 'x', gapX: -5, quality: 'z' });
  assert.deepStrictEqual([w.cols, w.rows, w.w, w.gapX, w.quality], [8, 1, 1210, 0, 'balanced']);
});

test('milimetre korunur: her panel kendi yerindeki parçayı gösterir, boşluğa düşen gösterilmez', () => {
  const on = L.wallOf(wall(), 1);
  const pl = L.plane(on.wall);
  assert.deepStrictEqual(pl, { w: 3040, h: 1210 });
  const parts = L.parts(on);
  assert.strictEqual(parts.length, 6);
  parts.forEach((p, i) => {
    near(p.sx * pl.w, (i % 3) * 1020, 1e-9);
    near(p.sy * pl.h, Math.floor(i / 3) * 610, 1e-9);
    near(p.sw * pl.w, 1000, 1e-9);
    near(p.sh * pl.h, 600, 1e-9);
  });
  // Köşegen: bir panelin sağ kenarından çıkan nokta, ötekinin solunda boşluk kadar ileride başlar
  near((parts[1].sx - (parts[0].sx + parts[0].sw)) * pl.w, 20, 1e-9);
  // Tek panel aynı parçayı tam ekran gösterir
  const one = L.parts(L.wallOf(Object.assign(wall(), { cells: { default: '1,1' } }), 1))[0];
  assert.deepStrictEqual([one.sx, one.sy, one.dx, one.dy, one.dw, one.dh], [parts[4].sx, parts[4].sy, 0, 0, 1, 1]);
});

test('çizim tuvali düzlemin oranında: daire panelde yuvarlak, çözünürlük panelden az değil', () => {
  for (const [cell, fw, fh] of [['all', 3840, 2160], ['0,0', 1920, 1080], ['all', 1080, 1920]]) {
    const on = L.wallOf(Object.assign(wall({ quality: 'sharp' }), { cells: { default: cell } }), 1);
    const pl = L.plane(on.wall);
    const r = L.renderSize(fw, fh, on);
    near(r.w / r.h, pl.w / pl.h, 0.002, cell);
    const p = L.parts(on)[0];
    if (r.detail === 1) {
      assert.ok(p.sw * r.w >= p.dw * fw - 1.5 && p.sh * r.h >= p.dh * fh - 1.5, cell + ' ' + JSON.stringify(r));
    }
  }
});

test('tavan: büyük duvarda tuval sınırlı kalır, oran bozulmaz', () => {
  for (const quality of ['balanced', 'sharp']) {
    const on = L.wallOf(Object.assign(wall({ cols: 8, rows: 1, quality }), { cells: { default: '0,0' } }), 1);
    const r = L.renderSize(3840, 2160, on);
    assert.ok(r.w <= 8192 && r.w * r.h <= 3840 * 2160 * 2 * 1.001 && r.detail < 1, JSON.stringify(r));
    const pl = L.plane(on.wall);
    near(r.w / r.h, pl.w / pl.h, 0.02);
  }
});
