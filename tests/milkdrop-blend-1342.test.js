'use strict';
/* MILKDROP 3'ÜN KARIŞIM DESENLERİ (.milk2 `blending_pattern`, #1342).

   Desenler gerçek MilkDrop 3'ün ekranından ölçüldü (ayrıntı
   `src/shared/milkdrop.js`, `md3BlendPattern`). Testler ölçülen davranışı
   sınıyor: düğümün karışımı `a * ilerleme + c`, satır 0 ekranın altı;
   rastgele sayıların neye gittiği, yön, en-boy ve bilinmeyen adın eski
   yola bırakılması.
 */
const test = require('node:test');
const assert = require('node:assert');
const M = require('../src/shared/milkdrop.js');

const GX = 64, GY = 48, N = (GX + 1) * (GY + 1);
const HALF = [0.5, 0.5, 0.5, 0.5, 0.5];

function desen(pattern, opts) {
  const o = Object.assign({ direction: 1, random: HALF, ax: 1, ay: 780 / 800 }, opts);
  const A = new Float32Array(N), C = new Float32Array(N);
  const ok = M.md3BlendPattern({ pattern, direction: o.direction, random: o.random }, GX, GY, o.ax, o.ay, A, C);
  // x 0..GX soldan, y 0..GY aşağıdan; karışım 0..1
  const m = (x, y, p) => Math.max(0, Math.min(1, A[y * (GX + 1) + x] * p + C[y * (GX + 1) + x]));
  return { ok, A, C, m };
}

const ADLAR = ('side plasma plasma2 plasma3 cercle square snail snail2 snail3 triangle donuts corner patches '
  + 'checkerboard bubbles stars stars2 clock nuclear arrow cisor wave curtain vertical horizontal '
  + 'linesvertical lineshorizontal cross cross2 zoom').split(' ');

test('ölçülen 30 desenin hepsi tanınıyor, büyük/küçük harf fark etmiyor', () => {
  assert.strictEqual(ADLAR.length, 30);
  for (const n of ADLAR) assert.ok(desen(n).ok, n);
  assert.ok(desen('CERCLE').ok);
});

test('bilinmeyen ad false döndürüyor ve dizilere dokunmuyor (motor eski yola düşüyor)', () => {
  const A = new Float32Array(N).fill(7), C = new Float32Array(N).fill(7);
  assert.strictEqual(M.md3BlendPattern({ pattern: 'yokboyle', random: HALF }, GX, GY, 1, 1, A, C), false);
  assert.strictEqual(M.md3BlendPattern(null, GX, GY, 1, 1, A, C), false);
  assert.ok(A.every((v) => v === 7) && C.every((v) => v === 7));
});

test('ilerleme 1\'de her düğüm yeni presette, 0\'da eskisinde (zoom dahil)', () => {
  for (const n of ADLAR) {
    const d = desen(n, { random: [0.2, 0.7, 0.35, 0.9, 0.1] });
    for (let k = 0; k < N; k++) {
      const x = k % (GX + 1), y = Math.floor(k / (GX + 1));
      assert.ok(d.m(x, y, 1) >= 0.999, n + ' p=1');
      if (n !== 'cross2') assert.ok(d.m(x, y, 0) <= 0.001, n + ' p=0');
    }
  }
});

test('zoom düz geçiş: her düğümde karışım ilerlemenin kendisi', () => {
  const d = desen('zoom');
  for (const p of [0.25, 0.5, 0.75]) assert.strictEqual(d.m(10, 20, p), p);
});

test('side: açı r1\'den, bant r2\'den; r1 = 0,5 soldan sağa siler', () => {
  const d = desen('side');
  assert.ok(d.m(0, 24, 0.5) > 0.99 && d.m(GX, 24, 0.5) < 0.01);
  assert.ok(Math.abs(d.m(32, 24, 0.5) - 0.5) < 0.02);
  // r1 = 0,25: açı yukarı -> önce üst dönüyor (y aşağıdan; r1 = 0,5'te önce sol)
  const u = desen('side', { random: [0.25, 0.5, 0.5, 0.5, 0.5] });
  assert.ok(u.m(32, GY, 0.5) > 0.99 && u.m(32, 0, 0.5) < 0.01);
  // bant: kenarın 0,1..0,9 genişliği r2 ile büyüyor
  const genis = (r2) => {
    const e = desen('side', { random: [0.5, r2, 0.5, 0.5, 0.5] });
    let n = 0;
    for (let x = 0; x <= GX; x++) { const v = e.m(x, 24, 0.5); if (v > 0.1 && v < 0.9) n++; }
    return n;
  };
  assert.ok(genis(0.9) > genis(0.1));
});

test('cercle dıştan içe döner; yön -1 tersine çeviriyor; side ve square yönden etkilenmiyor', () => {
  const d = desen('cercle');
  assert.ok(d.m(0, 0, 0.5) > 0.99 && d.m(32, 24, 0.5) < 0.01);
  const i = desen('cercle', { direction: -1 });
  assert.ok(i.m(0, 0, 0.5) < 0.01 && i.m(32, 24, 0.5) > 0.99);
  for (const n of ['side', 'square', 'snail']) {
    const a = desen(n), b = desen(n, { direction: -1 });
    assert.deepStrictEqual(Array.from(a.C), Array.from(b.C), n);
  }
});

test('16:9: cercle ekranda yuvarlak (aynı uzaklıkta yatay ve dikey düğüm aynı karışımda)', () => {
  const ay = 9 / 16;
  const d = desen('cercle', { ay });
  // yatayda 16 düğüm = 0,25 genişlik; dikeyde aynı ekran uzaklığı 0,25 / ay yükseklik
  const dyNode = Math.round(0.25 / ay * GY);
  assert.ok(Math.abs(d.m(32 + 16, 24, 0.5) - d.m(32, 24 + dyNode, 0.5)) < 0.06);
});

test('sinüslü desenler: t 1/3..1, bant dairesel bandın üçte biri; 0,75\'te ekranın tamamı yeni presette', () => {
  for (const n of ['clock', 'nuclear', 'stars', 'stars2', 'cisor', 'wave', 'donuts', 'checkerboard']) {
    const d = desen(n);
    for (let k = 0; k < N; k++) assert.ok(d.A[k] * 0.75 + d.C[k] >= 0.999, n);
  }
  const cb = 0.02 + 0.14 * 0.5 + 0.34 * 0.5;
  const d = desen('clock');
  assert.ok(Math.abs(1 / d.A[0] * (1 + cb / 3) - cb / 3) < 1e-4);
});

test('clock üstten başlıyor, nuclear üç kol, stars beş kol', () => {
  const d = desen('clock');
  assert.ok(d.m(32, GY, 0.25) > 0.99 && d.m(32, 0, 0.25) < 0.01);
  const kol = (n) => {
    const e = desen(n);
    let s = 0, prev = null;
    for (let i = 0; i < 360; i++) {
      const a = i / 360 * 2 * Math.PI;
      const x = Math.round(32 + 20 * Math.cos(a)), y = Math.round(24 + 20 * Math.sin(a));
      const w = e.m(x, y, 0.5) > 0.5;
      if (prev !== null && w && !prev) s++;
      prev = w;
    }
    return s;
  };
  assert.strictEqual(kol('nuclear'), 3);
  assert.strictEqual(kol('stars'), 5);
});

test('çizgi desenlerinde sıklık r1 ile orantılı (60 * r1)', () => {
  const say = (r1) => {
    const d = desen('linesvertical', { random: [r1, 0.5, 0.5, 0.5, 0.5] });
    let s = 0;
    for (let x = 1; x <= GX; x++) if ((d.m(x, 24, 0.5) > 0.5) !== (d.m(x - 1, 24, 0.5) > 0.5)) s++;
    return s;
  };
  assert.ok(say(0.8) > 2 * say(0.3));
});

test('plasma: beş sayı eşitse alan düz (0,75\'te bile eski preset), farklıysa bulut; plasma2 karekök', () => {
  const d = desen('plasma');
  assert.ok(d.m(5, 5, 0.75) < 0.01 && d.m(60, 40, 0.75) < 0.01);
  const R = [0.2, 0.7, 0.35, 0.9, 0.1];
  const p1 = desen('plasma', { random: R }), p2 = desen('plasma2', { random: R });
  let beyaz = 0;
  for (let k = 0; k < N; k++) {
    const x = k % (GX + 1), y = Math.floor(k / (GX + 1));
    if (p1.m(x, y, 0.5) > 0.5) beyaz++;
    assert.ok(p2.m(x, y, 0.5) >= p1.m(x, y, 0.5) - 1e-6);
  }
  assert.ok(beyaz > N * 0.1 && beyaz < N * 0.9);
  // Aynı dosya aynı deseni veriyor
  assert.deepStrictEqual(Array.from(desen('plasma', { random: R }).C), Array.from(p1.C));
});

test('corner sol altta, cross2 kollarının dışı en sona kalıyor', () => {
  const d = desen('corner');
  assert.ok(d.m(16, 7, 0.5) < 0.01 && d.m(GX, GY, 0.5) > 0.99);
  const c = desen('cross2');
  assert.ok(c.m(0, 0, 0.75) < 0.01);
  assert.ok(c.m(32 + 6, 0, 0.75) > 0.3);
});

test('plasma3: beş sayı eşitken ekran tek parça (0,25\'te çoğu yolda, 0,5\'te tamamen yeni preset)', () => {
  const d = desen('plasma3');
  const v = d.m(10, 10, 0.25);
  assert.ok(v > 0.6 && v < 0.9, String(v));
  assert.strictEqual(d.m(10, 10, 0.25), d.m(60, 40, 0.25));
  assert.ok(d.m(30, 30, 0.5) > 0.999);
});
