'use strict';
/* Ses vurgusu: boşlukta siyah kalmaz, sıçramada kısa kararır ve hareket vurur. */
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

function runDip(samples, dt, opt, state) {
  const s = state || G.createDipState();
  return samples.map((sample) => G.dip(s, sample, dt, opt));
}

test('müzik gelmeden sahne kararmaz', () => {
  const gates = run(Array(40).fill(0.02), 1 / 60, { adapt: 1, threshold: 0.2, hold: 0.08, edge: 0 });
  assert.ok(gates.every((g) => g === 0));
});

test('sessizlik ve süren ses görüntüyü siyah tutmaz', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.08, edge: 0 };
  run(Array(6).fill(0.85), 1 / 60, opt, s);
  const loud = run(Array(40).fill(0.85), 1 / 60, opt, s);
  assert.ok(loud.every((g) => g < 0.05), 'ses varken siyah kaldı: ' + loud[loud.length - 1]);
  const gap = run(Array(120).fill(0.02), 1 / 60, opt, s);
  assert.ok(gap.every((g) => g < 0.05), 'boşluk siyah kaldı: ' + gap[gap.length - 1]);
});

test('sıçrama kısa kararır, süre dolunca ses sürse de açılır', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.08, edge: 0 };
  run(Array(6).fill(0.85), 1 / 60, opt, s);
  run(Array(4).fill(0.02), 1 / 60, opt, s);
  const hit = G.step(s, 0.9, 1 / 60, opt);
  assert.ok(hit > 0.8, 'vuruş kararmadı: ' + hit);
  const later = run(Array(20).fill(0.9), 1 / 60, opt, s);
  assert.ok(later[later.length - 1] < 0.05, 'kararma seste kaldı: ' + later[later.length - 1]);
});

test('kararma iki saniyeyi geçmez', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 2, edge: 0 };
  run(Array(6).fill(0.85), 1 / 60, opt, s);
  run(Array(3).fill(0.02), 1 / 60, opt, s);
  const hit = G.step(s, 0.95, 1 / 60, opt);
  assert.ok(hit > 0.8, 'uzun vurgu başlamadı: ' + hit);
  const tail = run(Array(130).fill(0.95), 1 / 60, opt, s);
  assert.strictEqual(tail[tail.length - 1], 0);
});

test('yumuşak kenar vuruşta bir karede yarım kalır', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.2, edge: 1 };
  run(Array(4).fill(0.8), 1 / 60, opt, s);
  run(Array(3).fill(0.02), 1 / 60, opt, s);
  const gate = G.step(s, 0.9, 1 / 60, opt);
  assert.ok(gate > 0.12 && gate < 0.6, String(gate));
});

test('ilk geliş darbe sayılmaz, sonraki sıçrama vurur', () => {
  const s = G.createState();
  const opt = { adapt: 0, threshold: 0.2, hold: 0.08, edge: 0 };
  run(Array(4).fill(0.85), 1 / 60, opt, s);
  assert.ok(s.punch < 0.05, 'ilk geliş darbe sayılmamalı: ' + s.punch);
  run(Array(4).fill(0.02), 1 / 60, opt, s);
  assert.ok(s.punch < 0.05, 'boşluk darbe sayılmamalı: ' + s.punch);
  const kick = s.kick;
  const opened = G.step(s, 0.9, 1 / 60, opt);
  assert.ok(opened > 0.8, 'vuruş yok: ' + opened);
  assert.ok(s.punch > 0.9, 'hareket darbesi yok: ' + s.punch);
  assert.notStrictEqual(s.kick, kick);
  const fx = read('src/visualizer/postfx-chop.js');
  assert.match(fx, /Vurgu Hareketi/);
  assert.match(fx, /Ses Vurgusu/);
  assert.match(fx, /Anlık Karartma/);
  assert.match(fx, /uPunch/);
});

test('kısa boşluk kararır, ses dönünce aynı karede açılır', () => {
  const s = G.createDipState();
  const opt = { adapt: 1, sensitivity: 0.7, edge: 0 };
  const loud = runDip(Array(8).fill(0.35), 1 / 60, opt, s);
  assert.ok(loud.every((g) => g === 0), 'vuruşun kendisi karardı');
  assert.strictEqual(G.dip(s, 0.012, 1 / 60, opt), 1);
  assert.strictEqual(G.dip(s, 0.35, 1 / 60, opt), 0);
});

test('ardışık boşluklar birbirini beklemez', () => {
  const s = G.createDipState();
  const opt = { adapt: 1, sensitivity: 0.7, edge: 0 };
  runDip(Array(6).fill(0.32), 1 / 60, opt, s);
  assert.strictEqual(G.dip(s, 0.01, 1 / 60, opt), 1);
  assert.strictEqual(G.dip(s, 0.3, 1 / 60, opt), 0);
  assert.strictEqual(G.dip(s, 0.008, 1 / 60, opt), 1);
  assert.strictEqual(G.dip(s, 0.28, 1 / 60, opt), 0);
});

test('uzun sessizlik siyah kalmaz', () => {
  const s = G.createDipState();
  const opt = { adapt: 1, sensitivity: 0.7, edge: 0 };
  runDip(Array(6).fill(0.4), 1 / 60, opt, s);
  const gates = runDip(Array(20).fill(0.01), 1 / 60, opt, s);
  assert.strictEqual(gates[0], 1);
  assert.strictEqual(gates[gates.length - 1], 0);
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
