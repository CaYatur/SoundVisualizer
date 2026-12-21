/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sahneleri tek tek, seçerek ya da topluca taşıma (src/admin/scene-io.js). */
const test = require('node:test');
const assert = require('node:assert');
const IO = require('../src/admin/scene-io.js');

const sc = (id, name, v) => ({ id, name, createdAt: 1, data: { v } });
const opts = (mode) => { let n = 0; return { mode, uid: () => 'yeni' + ++n, now: 9, fallbackName: 'İçe Aktarılan' }; };

test('sahne dosyası: ad Windows kurallarına uyar, çakışan ad numaralanır', () => {
  const t = new Set();
  assert.strictEqual(IO.fileName('Gece: 1/2?', t), 'Gece 1 2.json');
  assert.strictEqual(IO.fileName('gece 1 2', t), 'gece 1 2 (2).json');
  assert.strictEqual(IO.fileName('CON'), 'sahne CON.json');
  assert.strictEqual(IO.fileName('  ..  '), 'sahne.json');
  assert.strictEqual(IO.fileName('..\\..\\kötü'), '.. .. kötü.json');
  assert.ok(IO.fileName('x'.repeat(300)).length < 100);
});

test('sahne içe aktarma: eski dosya, tek sahne, düz liste ve tam ayar dosyası açılır; bozuk dosya ötekileri düşürmez', () => {
  const r = IO.collect([
    { name: 'a.json', ok: true, data: IO.pack([sc('1', 'A'), sc('2', 'B')]) },
    { name: 'b.json', ok: true, data: sc('3', 'C') },
    { name: 'c.json', ok: true, data: [sc('4', 'D'), null, { name: 'verisiz' }] },
    { name: 'bozuk.json', ok: false, error: 'x' },
    { name: 'renk.json', ok: true, data: { type: 'sv-presets', presets: [] } },
  ]);
  assert.deepStrictEqual(r.found.map((x) => x.file + ':' + x.scene.name), ['a.json:A', 'a.json:B', 'b.json:C', 'c.json:D']);
  assert.deepStrictEqual(r.bad, ['bozuk.json', 'renk.json']);
});

test('sahne içe aktarma: ikisini de tut — ad numaralanır, kimlik çakışmaz, girdi değişmez', () => {
  const have = [sc('1', 'Gece', 'eski')];
  const m = IO.merge(have, [sc('1', 'gece', 'yeni'), sc('7', 'Gündüz', 'g'), sc('7', 'Gece', 'z'), { data: {} }], opts('keep'));
  assert.deepStrictEqual(m.list.map((s) => [s.id, s.name]), [['1', 'Gece'], ['yeni1', 'gece (2)'], ['7', 'Gündüz'], ['yeni2', 'Gece (3)'], ['yeni3', 'İçe Aktarılan']]);
  assert.strictEqual(m.added, 4);
  assert.strictEqual(have.length, 1);
  assert.strictEqual(have[0].data.v, 'eski');
});

test('sahne içe aktarma: var olanı değiştir — kimlik, ad ve yer kalır; iki dosyadaki aynı ad birbirini ezmez', () => {
  const m = IO.merge([sc('1', 'Gece', 'eski'), sc('2', 'Son')], [sc('9', 'GECE', 'ilk'), sc('8', 'Gece', 'ikinci'), sc('5', 'Yeni', 'y')], opts('replace'));
  assert.deepStrictEqual(m.list.map((s) => [s.id, s.name, s.data.v]), [['1', 'Gece', 'ilk'], ['2', 'Son', undefined], ['8', 'Gece (2)', 'ikinci'], ['5', 'Yeni', 'y']]);
  assert.deepStrictEqual([m.added, m.replaced], [2, 1]);
});
