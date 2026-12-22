'use strict';
// Süre ölçeri (#454, #455)
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/shared/perf-meter.js');

function clocked() { const c = { t: 0 }; return { c, m: new P.Meter(() => c.t) }; }
function fakeGl(nsPerQuery) {
  const ext = { TIME_ELAPSED_EXT: 1, GPU_DISJOINT_EXT: 2 };
  return {
    QUERY_RESULT: 3, QUERY_RESULT_AVAILABLE: 4, live: 0, open: 0, disjoint: false, ready: true,
    getExtension: () => ext, createQuery() { this.live++; return {}; }, deleteQuery() { this.live--; },
    beginQuery() { assert.strictEqual(this.open, 0, 'iç içe sorgu'); this.open++; }, endQuery() { this.open--; },
    getQueryParameter(q, k) { return k === 4 ? this.ready : nsPerQuery; }, getParameter() { return this.disjoint; }, isContextLost: () => false,
  };
}

test('istek kesilince ölçüm kendiliğinden durur', () => {
  const { c, m } = clocked();
  assert.strictEqual(m.on, false);
  c.t = 10; m.watch(1000);
  assert.strictEqual(m.on, true);
  c.t = 1011;
  assert.strictEqual(m.on, false);
  assert.strictEqual(m.report(), null);
});

test('iç aşamanın süresi dıştan düşülür; ortalama kare başına', () => {
  const { c, m } = clocked();
  c.t = 1; m.watch();
  for (let i = 0; i < 2; i++) {
    m.frame(20);
    const a = m.begin('layer', 'x', 'visualizer:bars'); c.t += 3;
    const b = m.begin('fx', 'e', 'bloom'); c.t += 5; m.end(b);
    c.t += 1; m.end(a); m.endFrame();
  }
  const r = m.report(), by = Object.fromEntries(r.stages.map((s) => [s.kind, s]));
  assert.deepStrictEqual([by.layer.cpu, by.fx.cpu, r.work, r.fps, r.frame], [4, 5, 9, 50, 20]);
  assert.strictEqual(by.layer.gpu, null);
  assert.strictEqual(m.report(), null, 'sayaçlar sıfırlandı');
});

test('kart süresi: aynı bağlamda iç içe sorgu açılmaz, sorgular geri verilir, saat değişimi atılır', () => {
  const { c, m } = clocked(), gl = fakeGl(4e6);
  c.t = 1; m.watch();
  m.frame(16);
  const a = m.begin('layer', 'x', '', gl), b = m.begin('fx', 'e', 'bloom', gl);
  m.end(b); m.end(a);
  m.frame(16);
  const r = m.report(), by = Object.fromEntries(r.stages.map((s) => [s.kind, s]));
  assert.strictEqual(by.layer.gpu, 4);
  assert.strictEqual(by.fx.gpu, null);
  assert.strictEqual(gl.live, 0);
  gl.disjoint = true;
  m.frame(16); m.end(m.begin('layer', 'x', '', gl)); m.frame(16);
  assert.strictEqual(m.report().stages[0].gpu, null);
  gl.ready = false; m.watch();
  for (let i = 0; i < 200; i++) { m.frame(16); m.end(m.begin('layer', 'x', '', gl)); }
  assert.ok(gl.live <= 64, 'bekleyen sorgu birikmez');
});

test('atılan çizim ölçümü bozmaz', () => {
  const { c, m } = clocked();
  c.t = 1; m.watch(); m.frame(16);
  const a = m.begin('layer', 'x', ''); m.begin('fx', 'yarım', 'bloom'); c.t += 2; m.end(a);
  assert.strictEqual(m.open.length, 0);
  m.end(a);
  assert.strictEqual(m.report().stages.find((s) => s.kind === 'layer').cpu, 2);
});

test('yorum: efekt, kart, işlemci uyarısı ve en pahalı efekt', () => {
  const rep = (work, stages) => ({ work, stages });
  const v = P.verdict(rep(2, [{ kind: 'fx', id: 'a', cpu: 0.1, gpu: 3 }, { kind: 'fx', id: 'b', cpu: 0.1, gpu: 9 }]), 16.7);
  assert.deepStrictEqual([v.warn, v.topFx.id, v.gpu], ['fx', 'b', 12]);
  assert.strictEqual(P.verdict(rep(2, [{ kind: 'layer', id: 'a', cpu: 1, gpu: 17 }]), 16.7).warn, 'gpu');
  assert.strictEqual(P.verdict(rep(17, [{ kind: 'layer', id: 'a', cpu: 17, gpu: null }]), 16.7).warn, 'cpu');
  assert.strictEqual(P.verdict(rep(3, [{ kind: 'layer', id: 'a', cpu: 3, gpu: 4 }]), 16.7).warn, '');
});
