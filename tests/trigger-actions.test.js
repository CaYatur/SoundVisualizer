'use strict';
/* Tetikli eylemler ve sayaç (#268), vuruş keskinliği (#282) */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const TA = require('../src/shared/trigger-actions.js');
const { Onset } = require('../src/shared/onset.js');
const { AttackMeter, neededBy } = require('../src/shared/analysis.js');
const MOD = require('../src/shared/modulation.js');
global.window = {};
require('../src/shared/defaults.js');
const { defaultConfig } = global.window.SV;
delete global.window;
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

// Saniyede iki vuruşluk bas davul
function run(rules, sec, fps, hold) {
  const e = new TA.Engine(Onset), out = [];
  for (let i = 0; i < sec * fps; i++) {
    const p = (i / fps) % 0.5, k = p < 0.08 ? 0.8 : 0.05;
    for (const f of e.step(rules, { onset: k, kick: k, snare: 0, hat: 0 }, 1 / fps, hold && hold(i / fps))) out.push([i / fps, f.action]);
  }
  return out;
}

test('her N vuruşta bir çalışır, en az aralığa uyar, kare hızından bağımsızdır', () => {
  const r = { id: 'a', source: 'kick', every: 4, gap: 0.25, action: 'nextScene' };
  for (const fps of [30, 60, 144]) {
    const n = run([r], 10.2, fps).length;
    assert.ok(n === 5, fps + ' kare: ' + n);
  }
  const gaps = run([{ ...r, every: 1, gap: 2 }], 10.2, 60);
  assert.ok(gaps.length >= 4 && gaps.length <= 6);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i][0] - gaps[i - 1][0] >= 2 - 1e-6);
  assert.strictEqual(run([{ ...r, source: 'snare' }], 5, 60).length, 0);
});

test('izleyen yedek makinede çalışmaz, devralınca birikmiş eylem boşalmaz', () => {
  const out = run([{ id: 'a', source: 'kick', every: 4, gap: 0.25, action: 'nextScene' }], 10, 60, (t) => t < 5);
  assert.ok(out.length >= 2 && out[0][0] > 6.4, JSON.stringify(out));
});

test('gösteriyi bozabilecek eylemler listeye giremez', () => {
  for (const a of ['blackout', 'outputFreeze', 'previewTake', 'redTakeover', 'redRelease', 'tlStop', 'deckStopAll', 'mdSpriteAll', 'mdFavorite', null, {}]) {
    assert.strictEqual(TA.allowed(a), false);
    assert.strictEqual(run([{ id: 'a', every: 1, action: a }], 3, 60).length, 0);
  }
  const control = read('src/admin/control.js');
  for (const a of TA.ALLOWED) assert.ok(control.includes("action: '" + a + "'"), a);
});

test('kurallar sahnede değil: sahne değişimi kuralı silmez, yedeğe gider', () => {
  const { SCENE_KEYS } = require('../src/shared/schema.js');
  assert.ok(!SCENE_KEYS.includes('autovj'));
  assert.ok(Array.isArray(defaultConfig().autovj.triggers));
});

test('sayaç vuruşla ilerler, sonda başa döner; parlatma zarfı kare hızından bağımsız', () => {
  const at = (fps, env) => {
    const m = new MOD.Modulator(), seen = [];
    const cfg = { modulation: { counters: [{ source: 'onsetTrig', steps: 3 }], envelopes: [{ band: 'onsetTrig', release: 0.3 }] } };
    for (let i = 0; i < fps * 3; i++) {
      const p = (i / fps) % 0.5;
      m.update(cfg, { bass: p < 0.08 ? 0.8 : 0.05, getBars: (n) => new Float32Array(n) }, i / fps, 1 / fps);
      if (env) seen.push(m.values.env1); else if (seen[seen.length - 1] !== m.values.count1) seen.push(m.values.count1);
    }
    return seen;
  };
  assert.deepStrictEqual(at(60).slice(0, 4), [0, 0.5, 1, 0]);
  for (const fps of [30, 60, 144]) assert.ok(Math.max(...at(fps, true)) === 1);
  assert.deepStrictEqual(MOD.counter({ counters: [{ source: '__proto__', steps: 999 }] }, 0), { source: 'onsetTrig', steps: 32 });
});

test('varsayılan ayar çözümlemeyi boşuna çalıştırmaz; keskinlik yönlendirmesi çalıştırır', () => {
  const modulation = defaultConfig().modulation;
  assert.strictEqual(neededBy({ modulation }), false);
  assert.strictEqual(neededBy({ modulation: { routes: [{ source: 'anSharpness' }] } }), true);
});

// Atağı bilinen vuruşlar: motorun verdiği gibi son 2048 örneklik örtüşen pencere
function measure(attackMs, fps, hz) {
  const sr = 48000, m = new AttackMeter(sr), sig = new Float32Array(sr * 3), a = (attackMs / 1000) * sr, got = [];
  for (let i = 0; i < sig.length; i++) {
    const k = i % (sr / 2) - 2000;
    if (k < 0) continue;
    sig[i] = 0.8 * Math.sin((2 * Math.PI * hz * k) / sr) * (k < a ? k / a : Math.exp(-(k - a) / (sr * 0.06)));
  }
  for (let f = 1; f < fps * 3; f++) {
    const end = Math.round((f / fps) * sr), n = m.count;
    m.push(sig.subarray(Math.max(0, end - 2048), end), 1 / fps);
    if (m.count !== n) got.push(m.ms);
  }
  return { ms: got, sharp: m.sharpness };
}
test('keskinlik: trampet tokmaktan ayrılır, sonuç kare hızıyla değişmez', () => {
  for (const hz of [180, 900]) for (const fps of [30, 60, 144]) {
    const hard = measure(2, fps, hz), soft = measure(60, fps, hz);
    assert.strictEqual(hard.ms.length, 6, hz + ' Hz ' + fps + ' kare sert: ' + hard.ms);
    assert.strictEqual(soft.ms.length, 6, hz + ' Hz ' + fps + ' kare yumuşak: ' + soft.ms);
    assert.ok(hard.ms.every((v) => v < 6), 'sert ' + hard.ms);
    assert.ok(soft.ms.every((v) => v > 30 && v < 75), 'yumuşak ' + soft.ms);
    assert.ok(hard.sharp > 0.7 && soft.sharp < 0.4);
  }
  const quiet = new AttackMeter(48000);
  for (let i = 0; i < 60; i++) quiet.push(new Float32Array(2048), 1 / 60);
  assert.strictEqual(quiet.count, 0);
});

test('aynı kimlikli iki kuralın sayacı ayrı', () => {
  const r = { id: 'a', source: 'kick', every: 4, gap: 0.25, action: 'nextScene' };
  const out = run([r, { ...r, action: 'nextBackground' }], 10.2, 60).map((x) => x[1]);
  assert.deepStrictEqual([out.filter((a) => a === 'nextScene').length, out.filter((a) => a === 'nextBackground').length], [5, 5]);
});
