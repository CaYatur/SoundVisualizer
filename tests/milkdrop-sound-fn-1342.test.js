'use strict';
/* MILKDROP 1.05 BETA: `sound(a, b)` (#1342).
 *
 * Kendi tarifimizden yazıldı (milkdrop-tools/md3fix/bd16-spec.md): klasik MilkDrop 2
 * tayfının (576 örnek, zarf ve eşitleyici açık, 512 göz) iki kanal ortalaması,
 * [alt, üst) aralığında toplanıyor; sınırlar kesilip 0..512'ye kenetleniyor, sıraları
 * önemsiz; eşit ya da sonlu olmayan sınır 0. Parantezsiz `sound` presetin değişkeni.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../src/shared/milkdrop.js');
const A = require('../src/shared/milkdrop-audio.js');

const IN = { time: 0, fps: 60, frame: 0 };
const L = new Float32Array(512).map((_, i) => i);
const R = new Float32Array(512).map((_, i) => i + 2);
const q = (code, acc, keys) => {
  const p = new M.Preset('per_frame_1=' + code + '\n', { seed: 1, accurate: acc });
  assert.deepStrictEqual(p.errors, []);
  p.frame(IN);
  return keys.map((k) => p.get(k));
};

test('aralık toplamı: iki kanal ortalaması, [alt, üst), iki kipte de', () => {
  M.setSound(() => ({ left: L, right: R }));
  for (const acc of [true, false]) {
    // (0+2)/2 + (1+3)/2 + (2+4)/2 = 6; son iki göz (510+512)/2 + (511+513)/2 = 1023
    assert.deepStrictEqual(q('q1 = sound(0, 3); q2 = sound(510, 512);', acc, ['q1', 'q2']), [6, 1023], 'acc ' + acc);
  }
  M.setSound(null);
});

test('sınırlar kesiliyor, kenetleniyor, sırası önemsiz; eşit ya da sonsuz 0', () => {
  M.setSound(() => ({ left: L, right: R }));
  assert.deepStrictEqual(q('q1 = sound(3.9, 0.2); q2 = sound(510, 900); q3 = sound(-5, 1); q4 = sound(5, 5.7); q5 = sound(0, 1/0);',
    true, ['q1', 'q2', 'q3', 'q4', 'q5']), [6, 1023, 1, 0, 0]);
  M.setSound(null);
});

test('tayf kaynağı yoksa 0; tayf yalnız çağrılınca isteniyor', () => {
  M.setSound(null);
  assert.deepStrictEqual(q('q1 = sound(0, 512);', true, ['q1']), [0]);
  let asked = 0;
  M.setSound(() => { asked++; return { left: L, right: R }; });
  q('q1 = 1;', true, ['q1']);
  assert.strictEqual(asked, 0, 'çağırmayan presette tayf hesaplanmıyor');
  q('q1 = sound(4, 4); q2 = sound(0, 2);', true, ['q1']);
  assert.strictEqual(asked, 1, 'eşit sınır kaynağa sormuyor');
  M.setSound(null);
});

test('parantezsiz `sound` presetin değişkeni (korpusta 43 preset), iki kipte de', () => {
  M.setSound(() => ({ left: L, right: R }));
  for (const acc of [true, false]) {
    assert.deepStrictEqual(q('q1 = sound; sound = 4; q2 = sound + sound(0, 1);', acc, ['q1', 'q2']), [0, 5], 'acc ' + acc);
  }
  M.setSound(null);
});

test('düzenleyicinin işlev listesinde', () => {
  assert.ok(M.callNames(true).includes('sound'));
  assert.ok(M.callNames(false).includes('sound'));
});

test('gerçek MilkDrop tayfı: bir ton kendi gözünde toplanıyor', () => {
  // 1024 noktalı FFT, göz k = k/1024 devir/örnek; 64. göze bir ton
  const n = 576;
  const tb = new Uint8Array(n);
  for (let i = 0; i < n; i++) tb[i] = 128 + Math.round(100 * Math.sin(2 * Math.PI * 64 * i / 1024));
  const sp = new A.MilkdropSpectrum();
  sp.update(tb);
  M.setSound(() => ({ left: sp.out, right: sp.out }));
  const [on, off, all] = q('q1 = sound(60, 69); q2 = sound(200, 209); q3 = sound(0, 512);', true, ['q1', 'q2', 'q3']);
  assert.ok(on > 0 && on > off * 20, 'ton gözü ' + on + ' / uzak göz ' + off);
  assert.ok(Math.abs(all - Array.from(sp.out).reduce((s, v) => s + v, 0)) < 1e-3 * all, 'tam aralık');
  M.setSound(null);
});

test('çizici: kaynak her karenin başında, tayf kare başına bir kez', () => {
  const SRC = fs.readFileSync(path.join(__dirname, '..', 'src/visualizer/modes/milkdrop.js'), 'utf-8').replace(/\r\n/g, '\n');
  const set = SRC.indexOf('window.SVMilkdrop.setSound(');
  const waves = SRC.indexOf('this._frameWaves(audio);');
  const frame = SRC.indexOf('this.preset.frame(inputs, ext);');
  assert.ok(waves >= 0 && set > waves && frame > set, 'tayf bayatlatıldıktan sonra, denklemlerden önce');
  assert.match(SRC, /this\._soundFn = \(\) => this\._frameSpectrum\(this\._soundAudio\)/);
});
