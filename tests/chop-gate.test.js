'use strict';
/* Ses kesiği: boşlukta kararır, vuruşta açılır, sessiz sahneyi karartmaz. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const G = require('../src/shared/chop-gate.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function run(samples, dt, opt, state) {
  const s = state || G.createState();
  return samples.map((sample) => G.step(s, sample, dt, opt));
}

test('müzik gelmeden sahne kararmaz', () => {
  const gates = run(Array(40).fill(0.02), 1 / 60, { adapt: 1, threshold: 0.2, hold: 0.03, edge: 0 });
  assert.ok(gates.every((g) => g === 0));
});

test('vuruştan sonraki boşluk kapatır, ses dönünce hemen açar', () => {
  const s = G.createState();
  const opt = { adapt: 1, threshold: 0.2, hold: 0.03, edge: 0 };
  run(Array(6).fill(0.85), 1 / 60, opt, s);
  const gap = run(Array(8).fill(0.04), 1 / 60, opt, s);
  assert.ok(gap[gap.length - 1] === 1, 'boşluk simsiyah olmalı');
  const back = run([0.85], 1 / 60, opt, s);
  assert.strictEqual(back[0], 0);
});

test('beşli kesik yalnız boşluklarda kararır', () => {
  const s = G.createState();
  const opt = { adapt: 1, threshold: 0.2, hold: 0, edge: 0 };
  const pattern = [];
  for (let n = 0; n < 5; n++) {
    pattern.push(0.9, 0.9, 0.9, 0.03, 0.03, 0.03);
  }
  const gates = run(pattern, 1 / 60, opt, s);
  for (let n = 0; n < 5; n++) {
    const hit = gates[n * 6 + 2];
    const gap = gates[n * 6 + 5];
    assert.strictEqual(hit, 0, 'vuruş ' + n);
    assert.strictEqual(gap, 1, 'boşluk ' + n);
  }
});

test('tutma sayacı ara seviyede sıfırlanır', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.1, edge: 0 };
  run(Array(4).fill(0.8), 1 / 60, opt, s);
  run(Array(3).fill(0.02), 1 / 60, opt, s);
  run(Array(2).fill(0.25), 1 / 60, opt, s);
  const again = run(Array(3).fill(0.02), 1 / 60, opt, s);
  assert.ok(again.every((g) => g === 0));
});

test('tutma çok kısa bir çukuru yok sayar', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.1, edge: 0 };
  run(Array(4).fill(0.8), 1 / 60, opt, s);
  const blip = run(Array(3).fill(0.02), 1 / 60, opt, s);
  assert.ok(blip.every((g) => g === 0));
  const held = run(Array(8).fill(0.02), 1 / 60, opt, s);
  assert.strictEqual(held[held.length - 1], 1);
});

test('anlık kip sabit eşiği kullanır, tepeyi değil', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.45, hold: 0, edge: 0 };
  run(Array(8).fill(0.95), 1 / 60, opt, s);
  assert.strictEqual(G.step(s, 0.5, 1 / 60, opt), 0);
  assert.strictEqual(G.step(s, 0.2, 1 / 60, opt), 1);
});

test('uyarlama kısık parçanın kendi boşluğunu da yakalar', () => {
  const s = G.createState();
  const opt = { adapt: 1, threshold: 0.55, hold: 0, edge: 0 };
  run(Array(10).fill(0.22), 1 / 60, opt, s);
  assert.strictEqual(G.step(s, 0.03, 1 / 60, opt), 1);
  assert.strictEqual(G.step(s, 0.22, 1 / 60, opt), 0);
});

test('yumuşak kenar bir karede yarım kalır', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.3, hold: 0, edge: 1 };
  run(Array(4).fill(0.8), 1 / 60, opt, s);
  const gate = G.step(s, 0.02, 1 / 60, opt);
  assert.ok(gate > 0.12 && gate < 0.6, String(gate));
});

test('kesik açılıp kapanınca hareket darbesi vurur', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0, edge: 0 };
  run(Array(4).fill(0.85), 1 / 60, opt, s);
  assert.ok(s.punch < 0.05, 'ilk geliş darbe sayılmamalı: ' + s.punch);
  const closed = run(Array(4).fill(0.02), 1 / 60, opt, s);
  assert.strictEqual(closed[closed.length - 1], 1);
  assert.ok(s.punch > 0.4, 'kapanış darbesi söndü: ' + s.punch);
  const kick = s.kick;
  const opened = G.step(s, 0.9, 1 / 60, opt);
  assert.strictEqual(opened, 0);
  assert.ok(s.punch > 0.9, 'açılış darbesi yok: ' + s.punch);
  assert.notStrictEqual(s.kick, kick);
  const fx = read('src/visualizer/postfx-chop.js');
  assert.match(fx, /Kesik Hareketi/);
  assert.match(fx, /uPunch/);
});

test('ham tayf basi tizden ayırır', () => {
  const raw = new Uint8Array(512);
  raw[3] = 255;
  const audio = { freqRaw: raw, binHz: 48000 / 1024, bass: 0, mid: 0, treble: 1, level: 1 };
  assert.ok(G.bandEnergy(audio, 'bass') > 0.2);
  assert.strictEqual(G.bandEnergy(audio, 'treble'), 0);
});

test('efekt sayfalarda yüklü, küçük resim sayfasında değil', () => {
  const pages = [
    'src/visualizer/index.html',
    'src/exporter/index.html',
    'src/web/overlay.html',
    'src/admin/index.html',
  ];
  for (const page of pages) {
    const html = read(page);
    assert.ok(html.includes('chop-gate.js'), page);
    assert.ok(html.includes('postfx-chop.js'), page);
    assert.ok(html.indexOf('postfx-extra.js') < html.indexOf('postfx-chop.js'), page);
  }
  const thumbs = read('src/thumbs/modes.html');
  assert.ok(!thumbs.includes('postfx-chop.js'));
  assert.ok(!thumbs.includes('chop-gate.js'));
  const fx = read('src/visualizer/postfx-chop.js');
  assert.match(fx, /c \* \(1\.0 - g\)/);
  assert.match(fx, /listens: true/);
});
