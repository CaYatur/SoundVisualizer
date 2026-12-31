/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const K = require('../../src/mobile/shell-keys.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', '..', p), 'utf8').replace(/\r\n/g, '\n');
const R = (left, top, w, h) => ({ left, top, right: left + w, bottom: top + h });
const [L, RI, U, D] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

test('kumanda: ızgarada her yön yandaki kutuya gider, kenarda durur', () => {
  const grid = [];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) grid.push(R(x * 110, y * 110, 100, 100));
  const from = (i, d) => K.pick(grid[i], grid.map((r, k) => (k === i ? null : r)), d);
  assert.deepStrictEqual([from(4, L), from(4, RI), from(4, U), from(4, D)], [3, 5, 1, 7]);
  assert.deepStrictEqual([from(0, L), from(0, U), from(8, RI), from(8, D)], [-1, -1, -1, -1]);
});

test('kumanda: hizadaki uzak düğme çaprazdaki yakına yeğlenir', () => {
  const rects = [R(130, 60, 40, 40), R(0, 160, 100, 40)];
  assert.strictEqual(K.pick(R(0, 0, 100, 40), rects, D), 1);
});

test('kumanda: iç içe ve aynı satırdaki düğme aşağıda sayılmaz', () => {
  // Satırın kendisi ve sağındaki küçük düğme: aşağı tuşu sıradaki satıra gider
  const row = R(0, 0, 300, 56);
  assert.strictEqual(K.pick(row, [R(250, 8, 48, 48), R(0, 60, 300, 56)], D), 1);
  assert.strictEqual(K.pick(R(0, 0, 240, 56), [R(250, 8, 48, 48), R(0, 60, 300, 56)], RI), 0);
});

test('kumanda: silinen düğmenin yerine en yakını', () => {
  assert.strictEqual(K.nearest(R(100, 100, 50, 50), [R(0, 0, 50, 50), null, R(110, 104, 50, 50)]), 2);
  assert.strictEqual(K.nearest(R(0, 0, 1, 1), []), -1);
});

test('televizyon: başlatıcı kaydı, afiş ve zorunlu olmayan donanım', () => {
  const m = read('android/app/src/main/AndroidManifest.xml');
  assert.match(m, /android\.intent\.category\.LEANBACK_LAUNCHER/);
  assert.match(m, /android:banner="@drawable\/tv_banner"/);
  for (const f of ['android.software.leanback', 'android.hardware.touchscreen', 'android.hardware.microphone', 'android.hardware.camera', 'android.hardware.wifi']) {
    assert.ok(m.includes('<uses-feature android:name="' + f + '" android:required="false" />'), f);
  }
  const png = fs.readFileSync(path.join(__dirname, '..', 'app/src/main/res/drawable-xhdpi/tv_banner.png'));
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [320, 180]);
});

test('televizyon: seçici olmayan cihazda dosya düğmeleri çökmez', () => {
  const k = read('android/app/src/main/java/com/cayadev/visualizer/MainActivity.kt');
  assert.ok(!/ask(Audio|Import|Milk|Lyrics|Library|Media|Link|Backup|Projection)\.launch\(/.test(k), 'doğrudan launch, seçici yoksa uygulamayı kapatır');
});
