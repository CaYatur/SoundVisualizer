'use strict';
// DMX ışık profilleri (#439): Art-Net ve sACN aynı üreticiden
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/shared/dmx-profiles.js');
const A = require('../src/main/artnet.js');

const base = { fixtures: 2, startChannel: 1, brightness: 0.5, mode: 'single', color: '#ff8000' };
const frame = { level: 1, bass: 1 };
const ch = (c, f = frame) => [...A.buildChannels({ ...base, ...c }, f)];

test('RGB ve RGBW profili eski ayarla bayt bayt aynı; boş profil eskisi', () => {
  assert.deepStrictEqual(ch({ profile: 'rgb' }), ch({ channelsPerFixture: 3 }));
  assert.deepStrictEqual(ch({ profile: 'rgbw' }), ch({ channelsPerFixture: 4 }));
  assert.deepStrictEqual(ch({ profile: '', channelsPerFixture: 4 }), ch({ channelsPerFixture: 4 }));
  assert.deepStrictEqual(ch({ profile: 'yok' }), ch({}));
});

test('dimmer: şiddet dimmerdan, renk tam ölçekte; ikinci ışık düzenin ardından', () => {
  const c = ch({ profile: 'drgb' });
  assert.deepStrictEqual(c.slice(0, 4), [128, 255, 128, 0]);
  assert.deepStrictEqual(c.slice(4, 8), c.slice(0, 4));
  assert.deepStrictEqual(ch({ profile: 'drgb' }, {}).slice(0, 4), [0, 0, 0, 0], 'sessizlikte sıfıra bölme yok');
});

test('strobe: kapalı 0, yalnız güçlü basta açılır', () => {
  const s = (c, f) => ch({ profile: 'drgbs', ...c }, f)[4];
  assert.strictEqual(s({}), 0);
  assert.strictEqual(s({ strobe: 0.5, strobeOnBass: true }), 128);
  assert.strictEqual(s({ strobe: 0.5, strobeOnBass: true }, { level: 1, bass: 0.2 }), 0);
  assert.strictEqual(s({ strobe: 0.5, strobeOnBass: false }, { level: 1, bass: 0.2 }), 128);
});

test('özel düzen: kısaltmalar, sabit değerler, tanınmayan parça bildirilir', () => {
  assert.deepStrictEqual(D.parse('d rgb, 255;0').roles, ['D', 'R', 'G', 'B', 255, 0]);
  assert.deepStrictEqual(D.parse('R G X 300').bad, ['X', '300']);
  assert.strictEqual(D.parse('R '.repeat(40)).roles.length, D.MAX);
  assert.deepStrictEqual(ch({ profile: 'custom', profileLayout: 'B 200 R' }).slice(0, 3), [0, 200, 128]);
  assert.deepStrictEqual(ch({ profile: 'custom', profileLayout: '???' }), ch({}));
});

test('evren sınırı aşılmaz, değerler 0..1, her profil çalışır', () => {
  for (const p of D.PROFILES) {
    const roles = D.rolesOf({ profile: p.id });
    assert.ok(roles && roles.length, p.id);
    for (const rgb of [[1, 1, 1], [1, 0.7, 0], [0.2, 0, 1], [0, 0, 0]]) for (const v of D.values(roles, rgb, 1, 0)) assert.ok(v >= 0 && v <= 1, p.id);
    assert.ok(A.buildChannels({ ...base, profile: p.id, fixtures: 170, startChannel: 400 }, frame).length <= 512);
  }
});
