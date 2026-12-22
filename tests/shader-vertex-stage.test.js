'use strict';
// Studio köşe aşaması (#402): //@vertex bölümü
const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
require('../src/visualizer/modes/shaderhost.js');
const MP = global.window.SVShaderPasses;
const IMG = 'void mainImage(out vec4 o, in vec2 p){ o = vec4(1.0); }';
const VS = 'void mainVertex(inout vec4 position, inout vec2 uv){ position.x *= 0.5; }';

test('tek geçişli kodun sonundaki köşe bölümü: önceki kod görüntü geçişi', () => {
  const mp = MP.splitPasses(IMG + '\n//@vertex grid=12\n' + VS);
  assert.strictEqual(mp.error, null);
  assert.deepStrictEqual([mp.common.length, mp.passes.length, mp.vertex.grid, mp.vertex.line], [0, 0, 12, 3]);
  const fs = MP.passSource(mp, mp.image, 'uniform float uA;\n');
  assert.match(fs, /in vec2 sv_meshUv;[\s\S]*uniform float uA;[\s\S]*mainImage\(c, sv_meshUv \* iResolution\.xy\)/);
  const vs = MP.vertexSource(mp, 'uniform float uA;\n');
  assert.ok(vs.startsWith('#version 300 es'));
  assert.match(vs, /in vec2 aPos;[\s\S]*uniform sampler2D sv_bufA;[\s\S]*uniform float uA;[\s\S]*#line 3\nvoid mainVertex/);
  assert.ok(!/sv_fragOut/.test(vs));
  // Köşesiz geçiş eski girişini koruyor
  const plain = MP.splitPasses('//@pass image\n' + IMG);
  assert.strictEqual(plain.vertex, null);
  assert.match(MP.passSource(plain, plain.image, ''), /mainImage\(c, gl_FragCoord\.xy\)/);
});

test('çok geçişte köşe yalnız görüntüde; ağ sınırı ve hatalar', () => {
  const mp = MP.splitPasses('//@common\nfloat k;\n//@pass A\n' + IMG + '\n//@pass image\n' + IMG + '\n//@vertex\n' + VS);
  assert.strictEqual(mp.error, null);
  assert.strictEqual(mp.vertex.grid, 64);
  assert.match(MP.passSource(mp, mp.passes[0], ''), /gl_FragCoord\.xy/);
  assert.match(MP.vertexSource(mp, ''), /float k;/);
  assert.strictEqual(MP.splitPasses(IMG + '\n//@vertex grid=9999\n' + VS).vertex.grid, 256);
  assert.match(MP.splitPasses('//@vertex\n' + VS).error.message, /mainImage/);
  assert.match(MP.splitPasses(IMG + '\n//@vertex\nfloat x;').error.message, /mainVertex/);
  assert.match(MP.splitPasses(IMG + '\n//@vertex\n' + VS + '\n//@vertex\n' + VS).error.message, /iki kez/);
});

test('ağ: köşe ve dizin sayısı, dizinler sınırda', () => {
  const m = MP.meshData(3);
  assert.deepStrictEqual([m.pos.length, m.idx.length, Math.max(...m.idx)], [32, 54, 15]);
  assert.deepStrictEqual([Math.min(...m.pos), Math.max(...m.pos)], [-1, 1]);
});
