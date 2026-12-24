/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/shared/club-mode.js');

const ON = (o) => C.normalize({ sections: Object.assign({ enabled: true }, o) });

test('iki özellik de varsayılan kapalı; bozuk değer sınıra çekilir', () => {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  const d = global.window.SV.defaultConfig().clubMode;
  assert.deepStrictEqual(d, C.normalize(null));
  assert.ok(!d.silence.enabled && !d.sections.enabled);
  const n = C.normalize({ silence: { enabled: 1, sec: 'x', db: -500 }, sections: { amount: 9 } });
  assert.deepStrictEqual([n.silence.enabled, n.silence.sec, n.silence.db, n.sections.amount], [false, 1.5, -85, 1]);
});

test('sessizlik: süre dolunca keser, ses döndüğü karede açar, kapalıyken hiç kesmez', () => {
  const s = new C.Silence();
  const cfg = { enabled: true, sec: 1.5, db: -60 };
  assert.strictEqual(s.update(-20, 0, cfg), false);
  assert.strictEqual(s.update(-90, 1, cfg), false);
  assert.strictEqual(s.update(-90, 2.4, cfg), false);
  assert.strictEqual(s.update(-90, 2.5, cfg), true);
  assert.strictEqual(s.update(-59, 2.51, cfg), false);
  // Tek bir kısa boşluk (iki vuruş arası) kesmez
  for (let t = 3; t < 10; t += 0.1) assert.strictEqual(s.update(Math.round(t * 10) % 10 === 0 ? -20 : -90, t, cfg), false);
  s.update(-90, 20, cfg);
  assert.strictEqual(s.update(-90, 30, cfg), true);
  assert.strictEqual(s.update(-90, 30.1, Object.assign({}, cfg, { enabled: false })), false);
});

test('düzey gerçek dB: boş tayf -90, dolu -18', () => {
  assert.strictEqual(C.peakDb(new Uint8Array(1024)), -90);
  assert.strictEqual(C.peakDb(new Uint8Array(1024).fill(255)), -18);
});

/* 120 BPM'lik sahte parça: davul her vuruşta, tiz düzeyi bölüme göre */
function play(parts, gain) {
  const s = new C.Sections();
  const seen = [];
  let t = 0;
  for (const [len, bass, high0, high1, silent] of parts) {
    for (let k = 0; k < len * 30; k++, t += 1 / 30) {
      const beat = (t % 0.5) / 0.5;
      const id = s.update({
        low: gain * bass * Math.exp(-beat * 5), high: high0 + ((high1 - high0) * k) / (len * 30), silent: !!silent, bpm: 120, now: t, dt: 1 / 30,
      });
      if (!seen.length || seen[seen.length - 1][0] !== id) seen.push([id, t]);
    }
  }
  return seen;
}

test('bölümler sırasıyla bulunur; kısık parça aynı sonucu verir', () => {
  for (const gain of [1, 0.15]) {
    const seen = play([[20, 0.8, 0.3, 0.3], [10, 0, 0.1, 0.1], [8, 0, 0.1, 0.6], [15, 0.8, 0.3, 0.3], [4, 0, 0, 0, true]], gain);
    assert.deepStrictEqual(seen.map((x) => x[0]), ['none', 'groove', 'breakdown', 'build', 'drop', 'groove', 'none'], 'kazanç ' + gain);
    const drop = seen.find((x) => x[0] === 'drop')[1];
    assert.ok(Math.abs(drop - 38) < 0.15, 'drop ' + drop);
  }
});

test('davul dolgusu ve tek alçak nota drop sayılmaz', () => {
  // İki buçuk saniyelik boşluk: bölüm değişse de drop yok
  assert.ok(!play([[20, 0.8, 0.3, 0.3], [2.5, 0, 0.3, 0.3], [10, 0.8, 0.3, 0.3]], 1).some((x) => x[0] === 'drop'));
  assert.ok(!play([[30, 0.8, 0.3, 0.3]], 1).some((x) => x[0] !== 'none' && x[0] !== 'groove'));
});

test('sakin bölümde yalnız sert efektler susar, etkisi yoksa zincirin kendisi döner', () => {
  const chain = [{ type: 'bloom' }, { type: 'strobe' }, { type: 'glitch' }];
  const m = (id, over) => Object.assign({ id, at: 0, bpm: 120, beatAt: 0, seenAt: 1000 }, over);
  const quietOnly = ON({ accent: false });
  assert.deepStrictEqual(C.chain(chain, m('breakdown'), quietOnly, 1000).map((f) => f.type), ['bloom']);
  for (const id of ['none', 'groove', 'build']) assert.strictEqual(C.chain(chain, m(id), quietOnly, 1000), chain);
  assert.strictEqual(C.chain(chain, m('breakdown'), C.normalize(null), 1000), chain, 'kapalı');
  assert.strictEqual(C.chain(chain, m('breakdown'), quietOnly, 1000 + C.MSG_TTL + 1), chain, 'panel sustu');
  assert.strictEqual(C.chain(undefined, m('groove'), quietOnly, 1000), undefined);
});

test('drop vurgusu vuruşta parlar, saniyede üçü geçmez ve biter', () => {
  for (const bpm of [60, 124, 150, 174, 200, 300]) {
    let peaks = 0;
    let prev = 0;
    for (let w = 0; w < 1000; w++) {
      const a = C.accent({ id: 'drop', at: 0, bpm, beatAt: 0 }, w);
      if (a > prev + 0.3) peaks++;
      prev = a;
    }
    assert.ok(peaks <= 3 && peaks >= 1, bpm + ' BPM: ' + peaks);
    assert.strictEqual(C.accent({ id: 'drop', at: 0, bpm, beatAt: 0 }, (60000 / bpm) * 8 + 1), 0);
  }
  // Drop'tan önce etkisiz hâliyle hazır bekler
  const warm = C.chain([], { id: 'build', at: 0, bpm: 120, beatAt: 0, seenAt: 0 }, ON({}), 0);
  assert.deepStrictEqual([warm.length, warm[0].params.exposure, warm[0].params.contrast, warm[0].params.saturation], [1, 0, 1, 1]);
});

test('bozuk ileti atılır', () => {
  for (const m of [null, 5, {}, { id: 'x', at: 1 }, { id: 'drop', at: NaN }]) assert.strictEqual(C.cleanMessage(m), null);
  assert.deepStrictEqual(C.cleanMessage({ id: 'drop', at: 5, bpm: 'z', beatAt: null, y: 1 }), { id: 'drop', at: 5, bpm: 0, beatAt: 0 });
});
