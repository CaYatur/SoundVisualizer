'use strict';
// Bir katmanın görüntüsünü okuyanlar: Katmandan Bükme (#350) ve Studio görüntü girişi (#875)
const test = require('node:test');
const assert = require('node:assert');

global.window = global.window || {};
require('../src/shared/defaults.js');
global.window.SVSchema = require('../src/shared/schema.js');
const L = require('../src/visualizer/layers.js');
const TC = require('../src/shared/timeline-compose.js');
const Stack = L.LayerStack.prototype;

const canvas = (w = 64, h = 36) => ({ width: w, height: h, getContext: () => ({ drawImage() {} }) });
const stack = (layers) => {
  const s = Object.create(Stack);
  s.entries = layers.map((l) => ({ layer: l, canvas: canvas(), mode: l.host ? { host: l.host } : {}, gl: !!l.gl }));
  s._fxBase = [];
  return s;
};

test('okunan katman örtülse de çizilir; kapalı efekt saymaz', () => {
  const s = stack([{ id: 'a', kind: 'visualizer' }, { id: 'b', kind: 'visualizer' }, { id: 'c', kind: 'visualizer', shaderInput: 'b' }]);
  s._fxBase = [{ type: 'layerwarp', mapLayer: 'a', enabled: false }];
  s._noteWanted();
  assert.strictEqual(s._covered(s.entries[0], 0, 2), true);
  assert.strictEqual(s._covered(s.entries[1], 1, 2), false);
  s._fxBase[0].enabled = true;
  s._noteWanted();
  assert.strictEqual(s._covered(s.entries[0], 0, 2), false);
});

test('layerPicture: olmayan katman ve henüz çizilmemiş WebGL katmanı null', () => {
  const s = stack([{ id: 'a' }, { id: 'g', gl: true }]);
  assert.strictEqual(s.layerPicture('a'), s.entries[0].canvas);
  assert.strictEqual(s.layerPicture('yok'), null);
  assert.strictEqual(s.layerPicture('g'), null);
});

test('shader girişi: seçilen katman, kendisi değil; seçim yokken bindMedia ezilmez', () => {
  let got;
  const host = { setMedia: (v) => { got = v; } };
  const s = stack([{ id: 'a' }, { id: 's', host }]);
  s._feedShader(s.entries[1], { id: 's', shaderInput: 'a' });
  assert.strictEqual(got, s.entries[0].canvas);
  s._feedShader(s.entries[1], { id: 's', shaderInput: 's' });
  assert.strictEqual(got, null);
  s.bindMedia('kamera');
  assert.strictEqual(got, 'kamera');
  s.entries[1]._fed = false;
  got = 'dokunulmadı';
  s._feedShader(s.entries[1], { id: 's' });
  assert.strictEqual(got, 'dokunulmadı');
});

test('dışa aktarım: bindMedia çağrılmadan ilk medya katmanı shadera bağlanır', () => {
  let got;
  const s = stack([{ id: 's', host: { setMedia: (v) => { got = v; } } }]);
  s._mediaByLayer = new Map([['m', 'k']]);
  s._mediaPool = new Map([['k', { drawable: () => 'video' }]]);
  s._feedShader(s.entries[0], { id: 's' });
  assert.strictEqual(got, 'video');
});

test('klip çoğaltılınca katman başvuruları yeni kimliklere taşınır', () => {
  const clip = { local: { from: {}, data: {
    postfx: [{ type: 'layerwarp', mapLayer: 'a' }],
    layers: [{ id: 'a' }, { id: 'b', shaderInput: 'a', postfx: [{ type: 'layerwarp', mapLayer: 'a' }], mask: { type: 'layer', from: 'a' } }],
  } } };
  TC.cloneLocalFor(clip);
  const d = clip.local.data, id = d.layers[0].id;
  assert.notStrictEqual(id, 'a');
  assert.deepStrictEqual([d.postfx[0].mapLayer, d.layers[1].shaderInput, d.layers[1].postfx[0].mapLayer, d.layers[1].mask.from], [id, id, id, id]);
});
