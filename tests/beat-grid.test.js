'use strict';
// Dosyanın temposu ve ızgarası (#373)
const test = require('node:test');
const assert = require('node:assert');
const BG = require('../src/shared/beat-grid.js');
const TE = require('../src/shared/timeline-edit.js');
const TL = require('../src/shared/timeline.js');

// Davul: ölçü başında güçlü kick, 2 ve 4'te trampet, sekizliklerde zil; üstünde ton ve hışırtı
function song(bpm, start, sec, o) {
  const R = BG.RATE;
  const opt = o || {};
  const out = new Float32Array(R * sec);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;
  const hit = (t, len, f) => { const a = Math.round(t * R); for (let i = 0; i < len * R; i++) if (a + i >= 0 && a + i < out.length) out[a + i] += f(i / R); };
  const beat = 60 / bpm;
  for (let k = 0; start + k * beat < sec; k++) {
    const t = start + k * beat;
    if (!opt.hatsOnly && k % 2 === 0) hit(t, 0.2, (u) => (k % 4 === 0 ? 0.8 : 0.45) * Math.exp(-u * 18) * Math.sin(2 * Math.PI * (55 * u + 6 * (1 - Math.exp(-u * 30)))));
    if (!opt.hatsOnly && k % 2 === 1) hit(t, 0.12, (u) => 0.35 * Math.exp(-u * 35) * rnd());
    for (const e of [0, 0.5]) hit(t + e * beat, 0.04, (u) => 0.12 * Math.exp(-u * 90) * rnd());
  }
  for (let i = 0; i < out.length; i++) out[i] += 0.08 * Math.sin((2 * Math.PI * 220 * i) / R) + 0.01 * rnd();
  return out;
}
const run = (pcm) => { const e = BG.createEnvelope(); for (const v of pcm) e.push(v); return BG.detect(e.finish()); };

test('tempo yüzde birine, vuruş ve ölçü başı 15 ms içinde', () => {
  for (const [bpm, start] of [[120, 0.4], [97.3, 1.13], [128, 0], [140, 0.77], [84.5, 0.25], [174, 0.3]]) {
    const r = run(song(bpm, start, 60));
    // 174 yarı tempoda da doğru okunur
    const ratio = r.bpm / bpm;
    const k = Math.abs(ratio - 0.5) < 0.01 ? 0.5 : 1;
    assert.ok(Math.abs(r.bpm - bpm * k) < 0.03, bpm + ' → ' + r.bpm);
    const near = (t, p) => { const q = ((t - start) % p + p) % p; return Math.min(q, p - q); };
    assert.ok(near(r.beat, 60 / bpm) < 0.015, bpm + ' vuruş ' + r.beat);
    if (k === 1) assert.ok(near(r.downbeat, 240 / bpm) < 0.015, bpm + ' ölçü başı ' + r.downbeat);
    assert.ok(r.confidence > BG.WEAK * 1.5, bpm + ' güven ' + r.confidence);
  }
});

test('vuruşsuz ses: güven eşiğin altında; sessizlik ve kısa dosya sonuç vermez', () => {
  const R = BG.RATE;
  let seed = 3;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;
  const pad = new Float32Array(R * 40).map((v, i) => 0.3 * Math.sin((2 * Math.PI * 110 * i) / R) * (0.6 + 0.4 * Math.sin(i / R * 0.7)) + 0.05 * rnd());
  const r = run(pad);
  assert.ok(!r || r.confidence < BG.WEAK, JSON.stringify(r));
  assert.strictEqual(run(new Float32Array(R * 20)), null);
  assert.strictEqual(run(song(120, 0, 3)), null);
});

test('ızgara: ölçü başı bulunan vuruşta, klip dışındaki tempo kalır', () => {
  const cases = [[[{ t: 0, bpm: 120, beatsPerBar: 4 }], 0, 200, 0.4, 97.3], [[{ t: 0, bpm: 120, beatsPerBar: 4 }], 0, 200, 0, 128],
    [[{ t: 0, bpm: 90, beatsPerBar: 4 }, { t: 40, bpm: 100, beatsPerBar: 4 }, { t: 300, bpm: 70, beatsPerBar: 4 }], 21.3, 200, 22.9, 140], [[{ t: 0, bpm: 120, beatsPerBar: 3 }], 5, 60, 4.2, 150]];
  for (const [map, s, e, d, bpm] of cases) {
    const list = TE.alignTempo(map, s, e, d, bpm);
    const m = TL.makeTempoMap(list);
    const bar = map[0].beatsPerBar;
    const beatAt = (t) => { let k = 0; for (let i = 0; i < m.length; i++) if (m[i].t <= t + 1e-9) k = i; return m[k].beat0 + ((t - m[k].t) * m[k].bpm) / 60; };
    const barSec = (60 / bpm) * bar;
    let t = d;
    while (t < s + barSec * 2) t += barSec;
    for (let k = 0; k < 5; k++, t += barSec) {
      const b = beatAt(t) / bar;
      assert.ok(Math.abs(b - Math.round(b)) < 1e-6, JSON.stringify([d, bpm, b]));
    }
    assert.ok(m.every((x) => x.bpm >= bpm * 0.4 && x.bpm <= bpm * 2.5 || x.t < s || x.t > e));
    assert.deepStrictEqual(list.filter((x) => x.t < s - 1e-6 || x.t > e), map.filter((x) => x.t < s - 1e-6 || x.t > e));
  }
});

test('dosyadan: ffmpeg ile okunan WAV aynı tempoyu verir', async (t) => {
  const M = require('../src/main/timeline-audio-main.js');
  assert.strictEqual(typeof M.tempo, 'function');
  let ff = null;
  try { ff = require('ffmpeg-static'); } catch {}
  const fs = require('fs');
  if (!ff || !fs.existsSync(ff)) return t.skip('ffmpeg yok');
  const pcm = song(97.5, 0.4, 24);
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(BG.RATE, 24); b.writeUInt32LE(BG.RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32000), 44 + i * 2));
  const file = require('path').join(fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'sv-tempo-')), 'a.wav');
  fs.writeFileSync(file, b);
  try {
    const r = await M.tempo(ff, file);
    assert.ok(r && Math.abs(r.bpm - 97.5) < 0.1, JSON.stringify(r));
  } finally { fs.rmSync(require('path').dirname(file), { recursive: true, force: true }); }
});
