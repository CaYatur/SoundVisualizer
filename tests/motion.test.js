'use strict';
// Kamera hareketi modülasyon kaynağı (#423)
const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/shared/motion.js');
const Mod = require('../src/shared/modulation.js');

const frame = (fn) => Uint8Array.from({ length: M.W * M.H }, (_, i) => fn(i % M.W, Math.floor(i / M.W)));
const still = frame(() => 100);

test('durgun ve gürültülü görüntü hareket sayılmaz', () => {
  assert.strictEqual(M.compare(still, still).level, 0);
  const noisy = frame((x, y) => 100 + ((x * 7 + y * 13) % 11));
  assert.deepStrictEqual([M.compare(still, noisy).level, M.compare(still, noisy).x], [0, null]);
});

test('sağ üstteki hareket: merkez ve bölge doğru, tam kare hareket daha büyük', () => {
  const a = M.compare(still, frame((x, y) => (x > 24 && y < 6 ? 220 : 100)));
  assert.ok(a.x > 0.8 && a.y < 0.2 && a.level > 0.05, JSON.stringify(a));
  assert.strictEqual(a.zones.indexOf(Math.max(...a.zones)), 2);
  const all = M.compare(still, frame(() => 220));
  assert.ok(all.level > a.level && all.level <= 1);
  assert.ok(Math.abs(all.x - 0.5) < 0.01 && Math.abs(all.y - 0.5) < 0.01);
});

test('ölçüm yalnız kaynak kullanılınca istenir', () => {
  assert.strictEqual(M.wanted({ routes: [{ source: 'bass' }] }), false);
  assert.strictEqual(M.wanted({ routes: [{ source: 'mvX', enabled: false }] }), false);
  assert.strictEqual(M.wanted({ routes: [{ source: 'mvX' }] }), true);
  assert.strictEqual(M.wanted({ enabled: false, routes: [{ source: 'mvX' }] }), false);
  assert.strictEqual(M.wanted({ envelopes: [{ band: 'mvLevel' }] }), true);
});

test('görüntü kaybolunca değer sıfıra iner, konum son yerinde kalır; görüntü yoksa atmaz', () => {
  const m = new M.Meter(), seq = [still, frame((x) => (x < 8 ? 230 : 100)), null];
  let i = 0;
  m._grab = () => seq[Math.min(i++, 2)];
  for (let k = 0; k < 2; k++) m.step({}, 1 / 30);
  assert.ok(m.out.mvLevel > 0 && m.out.mvX < 0.5);
  const x = m.out.mvX;
  for (let k = 0; k < 90; k++) m.step(null, 1 / 30);
  assert.ok(m.out.mvLevel < 0.01);
  assert.strictEqual(m.out.mvX, x);
});

test('katalogda ve kaynak kimlikleri tek', () => {
  const ids = Mod.catalog({}).map((s) => s.id);
  for (const id of M.IDS) assert.ok(ids.includes(id), id);
  assert.strictEqual(new Set(ids).size, ids.length);
});
