'use strict';
/* İki sahne arası (#448) */
const test = require('node:test');
const assert = require('node:assert');
const { morph } = require('../src/shared/scene-morph.js');
const schema = require('../src/shared/schema.js');

const A = { visualizer: { type: 'bars', glow: 0, barCount: 64, color: '#000000', mirror: false }, background: { type: 'solid', gradient: { colors: ['#000000', '#ff0000'], speed: 1 } },
  layers: [{ id: 'x1', kind: 'visualizer', type: 'bars', opacity: 0, settings: { visualizer: { barCount: 20 } } }, { id: 'x2', kind: 'text', type: '', opacity: 1 }], postfx: [{ type: 'bloom', params: { strength: 0 } }] };
const B = { visualizer: { type: 'wave', glow: 1, barCount: 97, color: '#ffffff', mirror: true }, background: { type: 'solid', gradient: { colors: ['#ffffff', '#0000ff'], speed: 2 } },
  layers: [{ id: 'y9', kind: 'background', type: 'solid', opacity: 1 }, { id: 'y1', kind: 'visualizer', type: 'bars', opacity: 1, settings: { visualizer: { barCount: 41 } } }], postfx: [{ type: 'glitch', params: {} }, { type: 'bloom', params: { strength: 2 } }] };

test('uçlar iki sahnenin birebir kendisi, girdiler değişmez', () => {
  const a0 = JSON.stringify(A), b0 = JSON.stringify(B);
  assert.deepStrictEqual(morph(A, B, 0, schema), A);
  assert.deepStrictEqual(morph(A, B, 1, schema), B);
  const m = morph(A, B, 0.3, schema);
  m.layers[0].opacity = 9; m.background.gradient.colors[0] = 'x'; m.layers[1].id = 'z';
  assert.strictEqual(JSON.stringify(A), a0);
  assert.strictEqual(JSON.stringify(B), b0);
  assert.deepStrictEqual(morph(A, B, NaN, schema), A);
});

test('sayı ve renk akar, sayaç tam kalır, tür ortada değişir', () => {
  const q = morph(A, B, 0.25, schema), r = morph(A, B, 0.75, schema);
  assert.strictEqual(q.visualizer.glow, 0.25);
  assert.strictEqual(q.background.gradient.speed, 1.25); // tam sayı girilmiş hız yuvarlanmaz
  assert.ok(Number.isInteger(q.visualizer.barCount) && q.visualizer.barCount === 72);
  assert.strictEqual(q.visualizer.color, '#404040');
  assert.deepStrictEqual(q.background.gradient.colors, ['#404040', '#bf0040']);
  assert.deepStrictEqual([q.visualizer.type, q.visualizer.mirror, r.visualizer.type, r.visualizer.mirror], ['bars', false, 'wave', true]);
});

test('katman ve efekt aynı kimlik ya da türle eşleşir; eşsiz olan ortada değişir', () => {
  const q = morph(A, B, 0.25, schema), r = morph(A, B, 0.75, schema);
  assert.deepStrictEqual(q.layers.map((l) => l.id), ['x1', 'x2']);
  assert.deepStrictEqual(r.layers.map((l) => l.id), ['y9', 'y1']);
  assert.strictEqual(q.layers[0].opacity, 0.25);
  assert.strictEqual(r.layers[1].opacity, 0.75);
  assert.ok(Number.isInteger(q.layers[0].settings.visualizer.barCount));
  assert.strictEqual(q.postfx[0].params.strength, 0.5);
  assert.strictEqual(r.postfx[1].params.strength, 1.5);
});
