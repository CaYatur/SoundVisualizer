/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../src/shared/flash-guard');

const N = G.COLS * G.ROWS;
/* Ekranda görüneni AYRI bir sayaçla ölçer: tepe ve çukurları sonradan bulur, her bir saniyelik
   pencerede kaç artış-azalış çifti var. Sınırlayıcının kendi sayımı kullanılmaz. */
function flashes(series, step) {
  const ext = [series[0]];
  let dir = 0;
  for (const p of series) {
    const e = ext[ext.length - 1];
    if (dir >= 0 && p.v > e.v) { ext[ext.length - 1] = p; dir = dir || 1; } else if (dir <= 0 && p.v < e.v) { ext[ext.length - 1] = p; dir = dir || -1; } else if (Math.abs(p.v - e.v) >= step) { ext.push(p); dir = -Math.sign(e.v - p.v) || dir; dir = p.v > e.v ? 1 : -1; }
  }
  const moves = [];
  for (let i = 1; i < ext.length; i++) if (Math.abs(ext[i].v - ext[i - 1].v) >= step && Math.min(ext[i].v, ext[i - 1].v) < 0.8) moves.push(ext[i].t);
  let most = 0;
  for (let i = 0; i < moves.length; i++) {
    let c = 0;
    while (i + c < moves.length && moves[i + c] - moves[i] < 1000) c++;
    most = Math.max(most, Math.floor(c / 2));
  }
  return most;
}
/* paint(i, t) -> [parlaklık, kırmızı]; hücre başına görünen dizi */
function run(paint, o) {
  const opt = Object.assign({ fps: 60, sec: 6 }, o);
  const g = G.create();
  const m = { lum: new Float32Array(N), red: new Float32Array(N) };
  const out = Array.from({ length: N }, () => []);
  let on = 0;
  let frames = 0;
  for (let t = 0; t < opt.sec * 1000; t += 1000 / opt.fps) {
    for (let i = 0; i < N; i++) { const p = paint(i, t); m.lum[i] = p[0]; m.red[i] = p[1] || 0; }
    const r = g.step(m, t, opt);
    frames++;
    if (r.active) on++;
    for (let i = 0; i < N; i++) out[i].push({ t, v: m.lum[i] * Math.pow(1 - r.alpha[i], 2.2), r: m.red[i] * Math.pow(1 - r.alpha[i], 2.2) });
  }
  return { out, on: on / frames };
}
const worst = (r, step, key) => Math.max(...r.out.map((s) => flashes(key ? s.map((p) => ({ t: p.t, v: p.r })) : s, step)));
const square = (hz, t, ph) => ((t / 1000) * hz + (ph || 0)) % 1 < 0.5;

test('sayaç: 10 Hz ham strobe on flaş, sabit görüntü sıfır', () => {
  const s = [];
  for (let t = 0; t < 3000; t += 10) s.push({ t, v: square(10, t) ? 1 : 0 });
  assert.ok(flashes(s, 0.1) >= 9);
  assert.strictEqual(flashes(s.map((p) => ({ t: p.t, v: 0.5 })), 0.1), 0);
});

test('tam ekran strobe: her hızda ve kare hızında saniyede en çok üç flaş', () => {
  for (const hz of [4, 5, 7, 10, 15, 20]) {
    for (const fps of [30, 60, 144]) {
      const r = run((i, t) => [square(hz, t) ? 1 : 0], { fps });
      const w = worst(r, 0.1);
      assert.ok(w <= 3, `${hz} Hz ${fps} fps: ${w}`);
      assert.ok(w >= 2, 'tamamen de söndürmüyor');
    }
  }
});

test('birkaç kareye yayılan artış da sayılıyor', () => {
  const r = run((i, t) => [0.5 + 0.5 * Math.sin((t / 1000) * 8 * 2 * Math.PI)]);
  assert.ok(worst(r, 0.1) <= 3);
});

test('üç flaşa kadar hiç dokunulmuyor', () => {
  for (const hz of [1, 2, 2.9]) {
    assert.strictEqual(run((i, t) => [square(hz, t) ? 1 : 0]).on, 0, hz + ' Hz');
  }
  // eşik altı titreme
  assert.strictEqual(run((i, t) => [square(12, t) ? 0.58 : 0.5]).on, 0);
  // karanlık hâli 0,80 üstünde
  assert.strictEqual(run((i, t) => [square(12, t) ? 1 : 0.85]).on, 0);
});

test('ekranın bir bölümü: yarım ekran ve üçte birlik köşe sınırlanıyor, küçük nokta sınırlanmıyor', () => {
  const x = (i) => i % G.COLS;
  const y = (i) => Math.floor(i / G.COLS);
  const half = run((i, t) => [x(i) < 8 && square(10, t) ? 1 : 0]);
  assert.ok(worst(half, 0.1) <= 3);
  const corner = run((i, t) => [x(i) < 5 && y(i) < 3 && square(10, t) ? 1 : 0]);
  assert.ok(worst(corner, 0.1) <= 3);
  const dot = run((i, t) => [i === 40 && square(10, t) ? 1 : 0]);
  assert.strictEqual(dot.on, 0);
});

test('bütçeleri farklı anlarda dolan hücreler: tam ekran flaş hiçbirinden sızmıyor', () => {
  // Her hücre önce kendi başına birkaç kez parlıyor, sonra hepsi birlikte
  const r = run((i, t) => [t < 1500 ? (((t + i * 97) % 1100) < 90 ? 0.6 : 0) : square(9, t) ? 1 : 0.05], { sec: 5 });
  const after = { out: r.out.map((s) => s.filter((p) => p.t > 1500)) };
  assert.ok(worst(after, 0.1) <= 3, String(worst(after, 0.1)));
});

test('gerginlik: dağınık noktalarda beklenmez, alan dolunca dördüncü flaştan ÖNCE başlar', () => {
  const feed = (cells) => {
    const g = G.create();
    const m = { lum: new Float32Array(144), red: new Float32Array(144), cover: new Float32Array(144).fill(1) };
    const at = [];
    for (let t = 0; t < 900; t += 13) {
      m.lum.fill(0);
      if (square(5, t)) cells.forEach((i) => { m.lum[i] = 0.6; });
      at.push([t, g.tense(t), g.step(m, t).active]);
    }
    return at;
  };
  // Aynı görüş alanında dörtten az hücre: hiç gerilmez
  assert.ok(feed([0, 8, 70, 143]).every((x) => !x[1]));
  const all = feed([...Array(144).keys()]);
  const tense = all.find((x) => x[1]);
  const active = all.find((x) => x[2]);
  assert.ok(tense && active && tense[0] < active[0], 'önce gerilir, sonra karartır');
  assert.ok(all.filter((x) => x[2]).every((x) => x[1]), 'karartılan her karede beklenmiş');
});

test('karşıt evreli iki yarı: ekran ortalaması sabit ama ikisi de sınırlanıyor', () => {
  const r = run((i, t) => [square(10, t, i % G.COLS < 8 ? 0 : 0.5) ? 1 : 0]);
  assert.ok(worst(r, 0.1) <= 3);
});

test('doygun kırmızı daha sıkı: saniyede en çok iki', () => {
  const r = run((i, t) => (square(10, t) ? [0.2126, 1] : [0, 0]));
  assert.ok(worst(r, 0.0625, true) <= 2, String(worst(r, 0.0625, true)));
  // parlaklığı eşiğin altında kalan koyu kırmızı da
  const d = run((i, t) => (square(8, t) ? [0.06, 0.28] : [0, 0]));
  assert.ok(worst(d, 0.0625, true) <= 2);
});

test('haritalama: tek hücrelik flaş bile bütün ekrana uygulanan örtüyle sınırlanıyor', () => {
  const r = run((i, t) => [i === 40 && square(10, t) ? 1 : 0], { uniform: true });
  assert.ok(worst(r, 0.1) <= 3);
  assert.ok(r.on > 0);
});

test('strobe bitince görüntü yarım saniyede tam açılıyor', () => {
  const r = run((i, t) => [t > 3000 || square(12, t) ? 1 : 0], { sec: 5 });
  for (const s of r.out) for (const p of s) if (p.t > 4000) assert.strictEqual(p.v, 1);
});

test('ölçüm: önce doğrusallaştırıp sonra ortalıyor; doygun kırmızı ve kazanç', () => {
  const w = 32;
  const h = 18;
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = i % 2 ? 255 : 0; px.set([v, v, v, 255], i * 4); }
  const m = G.measure(px, w, h, G.COLS, G.ROWS);
  assert.ok(Math.abs(m.lum[0] - 0.5) < 1e-4, 'siyah-beyaz karışımı 0,5');
  for (let i = 0; i < w * h; i++) px.set([255, 0, 0, 255], i * 4);
  const r = G.measure(px, w, h, G.COLS, G.ROWS);
  assert.ok(Math.abs(r.red[5] - 1) < 1e-5 && Math.abs(r.lum[5] - 0.2126) < 1e-4);
  assert.ok(G.measure(px, w, h, G.COLS, G.ROWS, null, 0).lum[5] === 0, 'karartılmış ana çıkış');
});
