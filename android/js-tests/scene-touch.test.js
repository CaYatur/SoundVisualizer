/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const T = require('../../src/mobile/scene-touch.js');
const W = 400;
const H = 800;
const near = (a, b, e) => assert.ok(Math.abs(a - b) < (e || 1e-6), a + ' ≠ ' + b);

/** Ekranın dört köşesi sahnenin içinde mi (siyah kalan yer yok) */
function covered(v) {
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const p = T.toScene(v, x, y, W, H);
    if (p.x < -1e-6 || p.x > 1 + 1e-6 || p.y < -1e-6 || p.y > 1 + 1e-6) return false;
  }
  return true;
}

test('sahnede dokunma: hangi hareket gelirse gelsin ekranda boşluk kalmaz', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let v = T.REST;
  for (let i = 0; i < 3000; i++) {
    const p = () => ({ x: rnd() * W, y: rnd() * H });
    v = T.pinch(v, [p(), p()], [p(), p()], W, H);
    assert.ok(covered(v), JSON.stringify(v));
    assert.ok(v.s <= T.MAX_ZOOM + 1e-9);
  }
  assert.ok(covered(T.fit({ x: NaN, y: 9, s: undefined, a: Infinity }, W, H)), 'bozuk değer');
});

test('sahnede dokunma: parmakların altındaki nokta parmaklarla gider', () => {
  const v0 = T.fit({ x: 0, y: 0, s: 3, a: 0.4 }, W, H);
  const from = [{ x: 150, y: 350 }, { x: 250, y: 420 }];
  const to = [{ x: 140, y: 350 }, { x: 265, y: 430 }];
  const v1 = T.pinch(v0, from, to, W, H);
  for (let i = 0; i < 2; i++) {
    const a = T.toScene(v0, from[i].x / W, from[i].y / H, W, H);
    const b = T.toScene(v1, to[i].x / W, to[i].y / H, W, H);
    near(a.x, b.x, 1e-6);
    near(a.y, b.y, 1e-6);
  }
});

test('sahnede dokunma: döndürüp geri çevirmek sahneyi büyük bırakmaz', () => {
  const at = (a) => [{ x: 200 - 90 * Math.cos(a), y: 400 - 90 * Math.sin(a) }, { x: 200 + 90 * Math.cos(a), y: 400 + 90 * Math.sin(a) }];
  let v = T.REST;
  const turn = (from, to) => { for (let i = 0; i < 20; i++) v = T.pinch(v, at(from + (to - from) * i / 20), at(from + (to - from) * (i + 1) / 20), W, H); };
  turn(0, 0.8);
  assert.ok(v.s > 1.5, 'dönükken köşeyi kapatacak kadar büyük');
  v = T.settle(v, W, H); // parmaklar kalktı, yeni bir hareketle geri
  turn(0.8, 0);
  assert.ok(T.isRest(T.settle(v, W, H)), JSON.stringify(v));
});

test('sahnede dokunma: dik açıya yakın bırakılan görünüm oturur, küçük oynama sıfır sayılır', () => {
  const v = T.settle(T.fit({ x: 0, y: 0, s: 1, a: 0 }, W, H), W, H);
  assert.ok(T.isRest(T.settle({ x: 0, y: 0, s: T.cover(0.05, W, H), z: 1, a: 0.05 }, W, H)));
  assert.ok(T.isRest(v), JSON.stringify(v));
  near(T.settle({ x: 0, y: 0, s: 2, a: Math.PI / 2 - 0.05 }, W, H).a, Math.PI / 2);
  near(T.settle(T.fit({ x: 0, y: 0, s: 3, a: 0.6 }, W, H), W, H).a, 0.6);
  assert.ok(!T.isRest(T.fit({ x: 0, y: 0, s: 1, a: Math.PI }, W, H)), 'baş aşağı sahne sıfır değildir');
});

test('sahnede dokunma: çizgi sessizlikte düz, seste dikine titreşir, ömrü bitince söner', () => {
  const pts = [{ x: 0, y: 100, t: 1000 }, { x: 100, y: 100, t: 1000 }];
  const quiet = T.wavy(pts, new Uint8Array(64).fill(128), 50, 1000, 5);
  assert.strictEqual(quiet.length, 20);
  assert.ok(quiet.every((p) => p.y === 100 && p.k === 1));
  const loud = T.wavy(pts, Uint8Array.from({ length: 64 }, (_, i) => ((i >> 1) % 2 ? 255 : 0)), 50, 1000, 5);
  assert.ok(loud.some((p) => p.y > 140) && loud.some((p) => p.y < 60));
  loud.forEach((p, i) => near(p.x, quiet[i].x));
  assert.ok(T.wavy(pts, null, 50, 1000 + T.LIFE, 5).every((p) => p.k === 0));
});
