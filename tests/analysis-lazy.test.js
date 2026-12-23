/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Perde ve armonik/vurmalı oranı okununca hesaplanır: kimse okumazken maliyeti yok,
   seyrek okuyan da her karede okuyanla aynı değeri görür. */
const test = require('node:test');
const assert = require('node:assert');
const { Analyser } = require('../src/shared/analysis.js');
const { Modulator } = require('../src/shared/modulation.js');

const N = 2048;
const time = new Float32Array(N);
const spec = new Float32Array(N / 2);
function feed(a, k) {
  const quiet = k > 60 && k < 75;
  const hz = 110 * Math.pow(2, (k % 24) / 12);
  for (let i = 0; i < N; i++) time[i] = quiet ? 0 : 0.5 * Math.sin((i * hz * 2 * Math.PI) / 48000) + 0.1 * Math.sin(i * k);
  for (let i = 0; i < spec.length; i++) spec[i] = quiet ? 0 : Math.abs(Math.sin(i * 0.37 + k)) / (1 + i / 40);
  a.update(spec, time, 1 / 60); // aynı tamponlar her karede yeniden dolduruluyor
}
const read = (a) => [a.pitch, a.harmonic, a.percussive];

test('reading rarely gives the same pitch and harmonic ratio as reading every frame', () => {
  const every = new Analyser({ sampleRate: 48000, fftSize: N });
  const rare = new Analyser({ sampleRate: 48000, fftSize: N });
  let heard = 0;
  for (let k = 0; k < 160; k++) {
    feed(every, k);
    const want = read(every);
    feed(rare, k);
    if (k === 100) { every.reset(); rare.reset(); }
    if (k % 7 === 0) { assert.deepStrictEqual(read(rare), want, 'kare ' + k); if (want[0].hz > 0) heard++; }
  }
  assert.ok(heard > 5, 'perde gerçekten ölçüldü');
});

test('a modulator that nobody asks does not measure pitch, and the value is right when asked', () => {
  const a = new Analyser({ sampleRate: 48000, fftSize: N });
  let solved = 0;
  const solve = a._pitchSolve;
  a._pitchSolve = function () { solved++; return solve.call(this); };
  const m = new Modulator();
  for (let k = 0; k < 40; k++) { feed(a, k); m.update({ modulation: {} }, { analysis: a }, k / 60, 1 / 60); }
  assert.strictEqual(solved, 0);
  assert.strictEqual(m.value('anPitch'), a.sources().anPitch);
  assert.ok(m.value('anPitch') > 0);
  assert.strictEqual(m.value('anHarmonic'), a.harmonic);
  assert.strictEqual(solved, 1);
});
