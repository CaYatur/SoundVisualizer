'use strict';
/* TAYF TEPE TUTMANIN ALT SINIRI (`get_fft_peak`).
 *
 * İnerken tepe her kare 0,6 sn'lik üstel adımla çarpılıyor. Değer yavaş
 * sönüyorsa (yüksek FFTDecay) ve neredeyse sessiz düzeylerdeyse bu adım
 * tepeyi bir kare boyunca o anki değerin az altına indirebiliyordu. Tepe
 * değerin üst sınırı olmalı: hiçbir karede değerin ve 0'ın altına inmemeli.
 * Bekleme süresi, iniş sabiti ve doku satırları değişmemeli.
 */
const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/shared/milkdrop-audio.js');

const SR = 48000;
function ton(f, genlik) {
  const o = new Uint8Array(2048);
  for (let i = 0; i < o.length; i++) o[i] = Math.floor(128 * (1 + genlik * Math.sin(2 * Math.PI * f * i / SR)));
  return o;
}
const sessiz = () => new Uint8Array(2048).fill(128);

// Yüksek sesle tepeyi kaldır, sonra sessizliğe bırak; her karede her gözü denetle
function koş(D, dt, kareler) {
  const f = new A.MilkdropFft();
  const loud = ton(1000, 0.25), quiet = sessiz();
  const ihlal = [];
  for (let n = 0; n < kareler; n++) {
    f.update(n < 60 ? loud : quiet, dt, 0.9, D);
    for (let i = 0; i < A.FFT_TEX; i++) {
      if (f.peak[i] < f.value[i] || !(f.peak[i] >= 0)) {
        if (ihlal.length < 3) ihlal.push({ kare: n, göz: i, tepe: f.peak[i], değer: f.value[i] });
      }
      assert.strictEqual(f.peakBytes[i], Math.round(f.peak[i] * 255), 'tepe baytı');
      assert.strictEqual(f.bytes[i], Math.round(f.value[i] * 255), 'değer baytı');
    }
  }
  return ihlal;
}

for (const D of [0.9, 0.95]) {
  for (const dt of [1 / 60, 1 / 30, 1 / 144]) {
    test('tepe tutma: FFTDecay ' + D + ', dt ' + dt.toFixed(5) + ' — inen tepe değerin ve 0\'ın altına inmiyor', () => {
      const ihlal = koş(D, dt, Math.ceil(12 / dt));
      assert.deepStrictEqual(ihlal, [], 'tepenin değerin altına indiği kareler: ' + JSON.stringify(ihlal));
    });
  }
}

test('tepe tutma: alt sınır inişi değiştirmiyor — değerin üstündeyken iniş yine 0,6 sn sabitle', () => {
  const f = new A.MilkdropFft();
  const loud = ton(1000, 0.25), quiet = sessiz();
  const D = 0.2, hold = 0.25 + 0.75 * D;
  for (let k = 0; k < 30; k++) f.update(loud, 1 / 60, 0.9, D);
  const bin = f.value.indexOf(Math.max(...f.value));
  let t = 0;
  while (t + 1 / 60 < hold - 1e-9) { f.update(quiet, 1 / 60, 0.9, D); t += 1 / 60; }
  f.update(quiet, 1 / 60, 0.9, D);
  f.update(quiet, 1 / 60, 0.9, D);
  const a = f.peak[bin];
  f.update(quiet, 0.1, 0.9, D);
  assert.ok(f.peak[bin] > f.value[bin], 'bu noktada tepe değerin üstünde');
  assert.ok(Math.abs(f.peak[bin] / a - Math.exp(-0.1 / 0.6)) < 1e-6, 'iniş oranı ' + f.peak[bin] / a);
});
