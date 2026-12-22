'use strict';
// 3B Geometri: kopyalar (#329), malzeme (#330/#331), sis ve derinlik (#332), OBJ (#333)
const test = require('node:test');
const assert = require('node:assert');

global.window = global.window || {};
const O = require('../src/shared/obj-model.js');
global.window.SVObjModel = O;
const Schema = require('../src/shared/schema.js');
require('../src/shared/defaults.js');
global.window.SVFormulas = require('../src/shared/formulas.js');
global.window.SVSolids = require('../src/shared/solids.js');
require('../src/visualizer/modes/geometry3d.js');
const G = global.window.SVGeometry;

const CUBE = `# kup
v 0 0 0\nv 2 0 0\nv 2 2 0\nv 0 2 0\nv 0 0 2\nv 2 0 2\nv 2 2 2\nv 0 2 2
f 4 3 2 1\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8`;

test('OBJ: dörtgenler üçgene bölünür, ağ birim kutuya oturur, küpün kenarı keskin kalır', () => {
  const r = O.pack(CUBE, 'küp');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.model.verts, 8);
  assert.strictEqual(r.model.tris, 12);
  const m = O.mesh(r.model);
  assert.strictEqual(m.count, 36);
  for (const v of m.pos) assert.ok(Math.abs(Math.abs(v) - 1) < 1e-4);
  for (let i = 0; i < m.count; i++) {
    const n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]].map(Math.abs).sort();
    assert.ok(n[2] > 0.999 && n[1] < 1e-3, 'yüz normali eksene paralel');
  }
  // Bozulma yönü aynı köşede ortak: yüzler birbirinden ayrılmaz
  const at = new Map();
  for (let i = 0; i < m.count; i++) {
    const k = [0, 1, 2].map((c) => m.pos[i * 3 + c].toFixed(3)).join();
    const d = [0, 1, 2].map((c) => m.dir[i * 3 + c].toFixed(3)).join();
    assert.strictEqual(at.get(k) || d, d);
    at.set(k, d);
  }
});

test('OBJ: eksi numara, doku/normal ekleri, satır devamı; bozuk girdi hata döndürür', () => {
  const r = O.parse('v 0 0 0\r\nv 1 0 0\r\nv 0 1 0\r\nf -3/1/1 -2//2 \\\r\n -1/4\r\nf 1 2 99\r\nf 1 1 2');
  assert.deepStrictEqual(r.tri, [0, 1, 2]);
  assert.strictEqual(O.pack('merhaba', 'x').error, 'empty');
  assert.strictEqual(O.pack('v 1 1 1\nv 1 1 1\nv 1 1 1\nf 1 2 3', 'x').error, 'flat');
  for (const bad of [null, {}, { verts: 3, tris: 1, data: '' }, { verts: 1e9, tris: 1, data: 'AAAA' }]) assert.strictEqual(O.mesh(bad), null);
  const m = O.pack(CUBE, 'x').model;
  assert.strictEqual(O.mesh({ ...m, data: '////'.repeat(m.data.length / 4) }), null, 'dizin sınırı');
});

test('OBJ: büyük ağ üçgen sınırına kadar sadeleşir', () => {
  const N = 220, out = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) out.push(`v ${x} ${Math.sin(x / 9) * 20} ${y}`);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x + 1; out.push(`f ${a} ${a + 1} ${a + N + 2} ${a + N + 1}`); }
  const m = O.pack(out.join('\n'), 'x').model;
  assert.strictEqual(m.source, N * N * 2);
  assert.ok(m.tris <= O.MAX_TRIS && m.tris > O.MAX_TRIS / 4, String(m.tris));
  assert.ok(m.data.length < 400000);
  assert.ok(O.mesh(m));
});

test('kopyalar: tek kopya bugünkü çizimle aynı, düzenler sınırda ve kendi bandını izler', () => {
  const g = G.geomCfg({ geometry: {} });
  const one = G.copiesOf(g, () => 1);
  assert.deepStrictEqual([one.n, one.reach, ...one.at.slice(0, 4), one.turn[0], one.turn[1]], [1, 1, 0, 0, 0, 1, 0, 0]);
  for (const copyLayout of ['ring', 'grid', 'line', 'sphere', 'spiral']) {
    const c = G.copiesOf({ ...g, copies: 500, copyLayout }, (x) => x);
    assert.strictEqual(c.n, G.MAX_COPIES);
    assert.ok(c.at.every(Number.isFinite) && c.reach > 0);
    assert.ok(c.at[63 * 4 + 3] > c.at[3], copyLayout + ' son kopya kendi bandıyla büyür');
    const seen = new Set();
    for (let i = 0; i < c.n; i++) seen.add([0, 1, 2].map((k) => c.at[i * 4 + k].toFixed(3)).join());
    assert.strictEqual(seen.size, c.n, copyLayout + ' üst üste kopya yok');
  }
  assert.strictEqual(G.copiesOf({ ...g, copies: 'x' }, () => NaN).n, 1);
});

test('köşe bütçesi: çok kopyada ağ seyrelir, tek kopyada dokunulmaz', () => {
  assert.strictEqual(G.budget(G.geomCfg({ geometry: { resolution: 200 } })).resolution, 200);
  const b = G.budget(G.geomCfg({ geometry: { resolution: 200, copies: 64, attractorPoints: 200000 } }));
  assert.ok(b.resolution ** 2 * 64 <= 500000 && b.attractorPoints * 64 <= 1000000);
});

test('yüzeyin son satır ve sütununda da normal var (dikişte bozulmayan disk kalmaz)', () => {
  const m = G.buildMesh(G.geomCfg({ geometry: { family: 'surface', formula: 'torus', resolution: 24 } }));
  for (let i = 0; i < m.count; i++) assert.ok(Math.hypot(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]) > 0.99, 'köşe ' + i);
});

test('yeni ayarların varsayılanı klasik görünüm ve şemada', () => {
  const g = global.window.SV.defaultConfig().geometry;
  assert.deepStrictEqual([g.material, g.copies, g.fog, g.dof, g.model], ['classic', 1, 0, 0, null]);
  const paths = new Set(Schema.RANGES.map((r) => r.path));
  for (const k of ['lightYaw', 'lightPitch', 'specPower', 'rim', 'reflect', 'fog', 'dof', 'focus', 'copies', 'copySpread', 'copyScale', 'copyAudio', 'copyTwist', 'copyHue']) assert.ok(paths.has('geometry.' + k), k);
  for (const k of Object.keys(g)) if (k in G.geomCfg({})) assert.deepStrictEqual(G.geomCfg({})[k], g[k], k + ' iki yerde aynı');
});
