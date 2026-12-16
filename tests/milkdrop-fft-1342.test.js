'use strict';
/* MILKDROP 3'ÜN `get_fft` DOKUSU VE FFTAttack/FFTDecay (#1342).
 *
 * Model gerçek MilkDrop 3'ün ekranından ölçüldü (ayrıntı
 * `src/shared/milkdrop-audio.js`, `MilkdropFft`). Testler ölçülen davranışı
 * sınıyor: doğrusal eksen, eğimsiz düzey, -12/-24 dBFS tonlarının sonda
 * sütunundaki değeri, gürültünün tabanın altında kalması, komşu göze
 * yayılma, sönüm ve yükseliş katsayıları; çeviride `get_fft`in yalnız
 * kullanan presete eklenmesi.
 */
const test = require('node:test');
const assert = require('node:assert');
const A = require('../src/shared/milkdrop-audio.js');
const T = require('../src/shared/milkdrop-shader.js');
const M = require('../src/shared/milkdrop.js');

const SR = 48000;
const N = A.FFT_TEX;

// 8 bitlik zaman verisi, AnalyserNode'un baytları gibi: 128 * (1 + x)
function ton(f, db, faz) {
  const a = Math.pow(10, db / 20);
  const o = new Uint8Array(2048);
  for (let i = 0; i < o.length; i++) {
    o[i] = Math.max(0, Math.min(255, Math.floor(128 * (1 + a * Math.sin(2 * Math.PI * f * i / SR + (faz || 0))))));
  }
  return o;
}
function gürültü(db, tohum) {
  const a = Math.pow(10, db / 20);
  let s = tohum >>> 0;
  const o = new Uint8Array(2048);
  for (let i = 0; i < o.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    o[i] = Math.max(0, Math.min(255, Math.floor(128 * (1 + a * (s / 4294967296 * 2 - 1)))));
  }
  return o;
}
const sessiz = () => new Uint8Array(2048).fill(128);

// Sondanın okuduğu nokta: 320 sütunluk ekranda `col`, doğrusal süzme, teksel merkezleri (k + 0,5) / N
function sütun(v, col) {
  const tc = (col + 0.5) / 320 * N - 0.5;
  const k = Math.floor(tc), fr = tc - k;
  return v[k] * (1 - fr) + v[k + 1] * fr;
}
// Birkaç fazın ortalaması (kayıt ~1,4 sn'lik karenin ortalaması)
function ortalama(üret) {
  const fx = new A.MilkdropFft();
  const acc = new Float64Array(N);
  const K = 12;
  for (let p = 0; p < K; p++) {
    const t = fx.levels(üret(p * 0.52));
    for (let i = 0; i < N; i++) acc[i] += t[i] / K;
  }
  return acc;
}
const tepe = (v) => { let k = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[k]) k = i; return k; };

test('eksen doğrusal 0..Nyquist: 1 kHz ve 4 kHz kendi gözlerinde', () => {
  const g = SR / 2 / N; // göz başına Hz
  const k1 = tepe(ortalama((f) => ton(1000, -12, f)));
  const k4 = tepe(ortalama((f) => ton(4000, -12, f)));
  assert.ok(Math.abs(k1 * g - 1000) <= g, '1 kHz gözü ' + k1);
  assert.ok(Math.abs(k4 * g - 4000) <= g, '4 kHz gözü ' + k4);
});

test('MilkDrop 3 ölçümü: -12 dBFS 0,957, -24 dBFS 0,447 (sonda sütunu 13)', () => {
  const v12 = sütun(ortalama((f) => ton(1000, -12, f)), 13);
  const v24 = sütun(ortalama((f) => ton(1000, -24, f)), 13);
  assert.ok(Math.abs(v12 - 0.957) < 0.03, '-12 dBFS ' + v12);
  assert.ok(Math.abs(v24 - 0.447) < 0.03, '-24 dBFS ' + v24);
});

test('eğim yok: aynı genlikte 4 kHz 1 kHz kadar okunuyor (MilkDrop 2 eşitleyicisi yok)', () => {
  const v1 = sütun(ortalama((f) => ton(1000, -12, f)), 13);
  const v4 = sütun(ortalama((f) => ton(4000, -12, f)), 53);
  assert.ok(Math.abs(v1 - v4) < 0.04, v1 + ' / ' + v4);
});

test('tepenin yanları ölçülen biçimde iniyor (sütun 11 ve 15)', () => {
  const v = ortalama((f) => ton(1000, -12, f));
  // MilkDrop 3: sütun 11 0,41, sütun 15 0,51, sütun 20 0,05
  assert.ok(Math.abs(sütun(v, 11) - 0.41) < 0.05, 'sütun 11 ' + sütun(v, 11));
  assert.ok(Math.abs(sütun(v, 15) - 0.51) < 0.05, 'sütun 15 ' + sütun(v, 15));
  assert.ok(Math.abs(sütun(v, 20) - 0.05) < 0.03, 'sütun 20 ' + sütun(v, 20));
});

test('yayılma: her göz komşusunun FFT_SPREAD katından küçük değil', () => {
  const t = new A.MilkdropFft().levels(ton(2500, -6));
  for (let i = 1; i < N; i++) {
    assert.ok(t[i] >= t[i - 1] * A.FFT_SPREAD - 1e-6, 'göz ' + i);
    assert.ok(t[i - 1] >= t[i] * A.FFT_SPREAD - 1e-6, 'göz ' + (i - 1));
  }
});

test('beyaz gürültü (-18 dBFS) tabanın altında: 0 okunuyor (MilkDrop 3 de 0)', () => {
  const v = ortalama((f) => gürültü(-18, 1 + Math.round(f * 100)));
  for (const c of [20, 40, 60, 80, 100, 120]) assert.ok(sütun(v, c) < 0.02, 'sütun ' + c + ' ' + sütun(v, c));
});

test('sessizlik ve eksik tampon sıfır, değerler 0..1', () => {
  const fx = new A.MilkdropFft();
  for (const x of fx.levels(sessiz())) assert.strictEqual(x, 0);
  for (const x of fx.levels(new Uint8Array(10))) assert.strictEqual(x, 0);
  for (const x of fx.levels(null)) assert.strictEqual(x, 0);
  for (const x of fx.levels(ton(1000, 0))) assert.ok(x >= 0 && x <= 1);
});

function söndür(attack, decay, dt, kare) {
  const fx = new A.MilkdropFft();
  for (let i = 0; i < 30; i++) fx.update(ton(1000, -12), 1 / 60, attack, decay);
  const k = tepe(fx.value);
  const önce = fx.value[k];
  for (let i = 0; i < kare; i++) fx.update(sessiz(), dt, attack, decay);
  return fx.value[k] / önce;
}

test('FFTDecay: 60 fps karede çarpan 1 - (1 - D) / 10 (MilkDrop 3: 0,85 -> 0,985, 0,2 -> 0,92)', () => {
  assert.ok(Math.abs(söndür(0.5, 0.85, 1 / 60, 1) - 0.985) < 1e-6);
  assert.ok(Math.abs(söndür(0.5, 0.2, 1 / 60, 1) - 0.92) < 1e-6);
  // Anahtar yoksa ölçülen varsayılan 0,7
  assert.strictEqual(A.FFT_DECAY_DEFAULT, 0.7);
  assert.ok(Math.abs(söndür(undefined, undefined, 1 / 60, 1) - 0.97) < 1e-6);
});

test('sönüm kare hızından bağımsız: 30 fps\'te bir kare = 60 fps\'te iki kare', () => {
  const a = söndür(0.5, 0.85, 1 / 30, 1);
  const b = söndür(0.5, 0.85, 1 / 60, 2);
  assert.ok(Math.abs(a - b) < 1e-6, a + ' / ' + b);
});

test('FFTAttack: kare başına yeni değerin payı A (0,9 iki karede %99, 0,5 %75)', () => {
  const yüksel = (attack) => {
    const fx = new A.MilkdropFft();
    const hedef = fx.levels(ton(1000, -12)).slice();
    const k = tepe(hedef);
    const g = new A.MilkdropFft();
    g.update(ton(1000, -12), 1 / 60, attack, 0.7);
    g.update(ton(1000, -12), 1 / 60, attack, 0.7);
    return g.value[k] / hedef[k];
  };
  assert.ok(Math.abs(yüksel(0.9) - 0.99) < 0.01);
  assert.ok(Math.abs(yüksel(0.5) - 0.75) < 0.01);
  assert.strictEqual(A.FFT_ATTACK_DEFAULT, 0.5);
});

test('aralık dışı anahtarlar 0..1\'e kırpılıyor, doku baytları değerle aynı', () => {
  const fx = new A.MilkdropFft();
  fx.update(ton(1000, -12), 1 / 60, 7, -3);
  for (let i = 0; i < N; i++) {
    assert.ok(fx.value[i] >= 0 && fx.value[i] <= 1);
    assert.strictEqual(fx.bytes[i], Math.round(fx.value[i] * 255));
  }
});

const çevir = (src) => T.translate(src, { stage: 'comp', acc: true });

test('get_fft çağıran presete doku, yardımcı ve Hz ölçeği ekleniyor', () => {
  const r = çevir('shader_body { ret = get_fft(uv.x) + get_fft_hz(440.0); }');
  const p = r.samplerPlan.find((x) => x.name === T.FFT_SAMPLER);
  assert.ok(p, 'planda sampler_fft');
  assert.strictEqual(p.wrap, 'clamp');
  assert.strictEqual(p.filter, 'linear');
  assert.match(r.glsl, /uniform sampler2D sampler_fft;/);
  // Doku iki satırlı: 0. satır değer (v = 0,25), 1. satır tepe tutma (BeatDrop)
  assert.match(r.glsl, /float get_fft\(float p\)\{ return texture\(sampler_fft, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.25\)\)\.x; \}/);
  assert.match(r.glsl, /uniform float sv_fft_hz;/);
  assert.match(r.glsl, /float get_fft_hz\(float hz\)/);
});

test('get_fft kullanmayan presetin çevirisinde hiçbir iz yok (MilkDrop 2 çevirisi değişmiyor)', () => {
  const r = çevir('shader_body { ret = tex2D(sampler_main, uv).xyz; }');
  assert.ok(!r.samplerPlan.some((x) => x.canon === T.FFT_SAMPLER));
  assert.doesNotMatch(r.glsl, /sampler_fft|get_fft|sv_fft_hz/);
});

test('kendi get_fft işlevini yazan presetinki kalıyor (çift tanım yok)', () => {
  const r = çevir('float get_fft(float p) { return p; }\nshader_body { ret = get_fft(uv.x); }');
  assert.doesNotMatch(r.glsl, /texture\(sampler_fft/);
});

test('FFTAttack/FFTDecay okunuyor ve iki okuyuş ayrışmıyor', () => {
  const metin = '[preset00]\nFFTAttack=0.900\nFFTDecay=0.200\nzoom=1.0\n';
  const p = M.parseMilkMd2(metin).params;
  assert.strictEqual(p.fftattack, 0.9);
  assert.strictEqual(p.fftdecay, 0.2);
  assert.strictEqual(M.readingsDiffer(metin), false);
});
