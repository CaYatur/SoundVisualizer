'use strict';
/* FADER KAYDI (#1173): çalarken hazır şeridin kaydırıcısı ses otomasyonuna
 * yazılır; aralıktaki eski noktalar değişir, uçlarda eski eğri korunur. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = require('../src/shared/timeline-audio.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

test('boş otomasyona kayıt: örnekler inceltilir, sınır noktası eklenmez', () => {
  const samples = [];
  for (let i = 0; i <= 60; i++) samples.push({ t: 1 + i / 60, db: -6 });
  const out = A.mergeRecorded([], samples, 1, 2, 0.25);
  assert.deepStrictEqual(out, [{ t: 1, db: -6 }, { t: 2, db: -6 }]);
});

test('var olan otomasyon: aralıktaki noktalar değişir, uçlarda eski değer korunur', () => {
  const orig = [{ t: 0, db: 0 }, { t: 3, db: 6 }, { t: 10, db: -6 }];
  const out = A.mergeRecorded(orig, [{ t: 2, db: -3 }, { t: 3, db: -3 }, { t: 4, db: -12 }], 2, 4, 0.25);
  assert.ok(!out.some((p) => p.t === 3 && p.db === 6), 'aralıktaki eski nokta silindi');
  // Kayıttan önce ve sonra eğri eskisiyle aynı
  assert.ok(Math.abs(A.automationDbAt(out, 1) - A.automationDbAt(orig, 1)) < 0.11);
  assert.ok(Math.abs(A.automationDbAt(out, 8) - A.automationDbAt(orig, 8)) < 0.11);
  // Aralığın içi kayıt
  assert.strictEqual(A.automationDbAt(out, 2.5), -3);
  assert.strictEqual(A.automationDbAt(out, 4), -12);
  // Sıralı
  for (let i = 1; i < out.length; i++) assert.ok(out[i].t >= out[i - 1].t);
});

test('sınırlar: dB aralığa kırpılır, örnek yoksa eski liste', () => {
  const out = A.mergeRecorded([], [{ t: 1, db: -500 }, { t: 2, db: 99 }], 1, 2, 0);
  assert.deepStrictEqual(out.map((p) => p.db), [A.MIN_DB, A.MAX_DB]);
  const orig = [{ t: 0, db: -3 }];
  assert.deepStrictEqual(A.mergeRecorded(orig, [], 0, 5, 0.25), orig);
});

test('panel: hazır şerit + çalıyor ise kazanç değil otomasyon, bırakınca tek adım ve kazanç aynı', () => {
  const ta = read('src/admin/timeline-audio.js');
  assert.match(ta, /const recArmed = new Set\(\);/);
  assert.match(ta, /if \(recArmed\.has\(t\.id\) && playingNow\(\)\) \{/);
  assert.match(ta, /recPass\.samples\.push\(\{ t: now, db: v - recPass\.gain \}\);/);
  assert.match(ta, /upd\(\(x\) => \{ x\.volume = pts; x\.gain = pass\.gain; \}\);/);
  // Hazırlık başlık imzasında: düğme yeniden çizilir
  assert.match(ta, /t\.clips\.length, recArmed\.has\(t\.id\)\]\)/);
  assert.match(read('src/admin/pages.css'), /\.tl-tog\.a\.on \{ background: var\(--danger\);/);
});
