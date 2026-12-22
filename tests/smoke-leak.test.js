'use strict';
// Öz testin kaynak sızıntısı adımı (#460): karar
const test = require('node:test');
const assert = require('node:assert');
const vm = require('vm');
const L = require('../src/main/smoke-leak.js');
const ok = { modes: 10, seen: 5, heap: [20, 22], grew: [] };

test('panel gövdesi tek başına derlenir, adım süresi gömülür', () => {
  assert.doesNotThrow(() => new vm.Script(L.code(70)));
  assert.ok(L.code(70).endsWith('(70)'));
});
test('artan kaynak, şişen bellek ve boş ölçüm hatadır', () => {
  assert.deepStrictEqual(L.verdict(ok), []);
  assert.match(L.verdict(Object.assign({}, ok, { grew: ['Texture at x (1 → 9)'] }))[0], /Texture at x/);
  assert.match(L.verdict(Object.assign({}, ok, { heap: [40, 140] }))[0], /40 to 140/);
  assert.strictEqual(L.verdict(Object.assign({}, ok, { seen: 0 })).length, 1);
  assert.strictEqual(L.verdict(null).length, 1);
});
