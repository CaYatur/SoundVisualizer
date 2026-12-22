'use strict';
// Çıkış başına çözünürlük ve kare hızı (#429)
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/shared/low-power.js');
const cfg = (fpsCap, outputs) => ({ power: { fpsCap, outputs } });

test('kare hızı: çıkışın sınırı genel ayarı yükseltmez', () => {
  const outs = { 7: { fps: 30 }, 8: { fps: 120 }, 9: { fps: 3 } };
  assert.deepStrictEqual([7, 8, 9, 5, null].map((id) => L.outputCap(cfg(60, outs), id)), [30, 60, 60, 60, 60]);
  assert.deepStrictEqual([7, 5].map((id) => L.outputCap(cfg(0, outs), id)), [30, 0]);
  assert.strictEqual(L.outputCap(cfg(0, undefined), 7), 0, 'eski ayar dosyası');
  assert.strictEqual(L.outputCap({}, 7), 0);
});

test('çözünürlük: yalnız sınırdan büyük pencere küçülür', () => {
  const c = cfg(0, { 7: { h: 1080 }, 8: { h: 5 } });
  assert.strictEqual(L.outputScale(c, 7, 2160), 0.5);
  assert.deepStrictEqual([L.outputScale(c, 7, 1080), L.outputScale(c, 7, 720), L.outputScale(c, 8, 2160), L.outputScale(c, 5, 2160), L.outputScale(c, null, 2160)], [1, 1, 1, 1, 1]);
});

test('düşük güç kipi çıkış sınırlarını korur, daha hafif olanı seçer', () => {
  const c = L.apply({ power: { lowPower: 'on', fpsCap: 0, renderScale: 1, outputs: { 7: { fps: 60, h: 720 } } }, postfx: [] }, false);
  assert.strictEqual(L.outputCap(c, 7), 30);
  assert.ok(L.outputScale(c, 7, 1440) === 0.5);
});
