'use strict';
/* CANLI GİRİŞİ KISMA (#1175): çizelge / video sesi çalarken görselleştiricinin
 * duyduğu dış kaynak kısılır. Ayar, kısıcı (atak, tutma, bırakma), kare
 * ölçekleme ve karıştırma kuralı. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const IA = require('../src/shared/internal-audio.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');

function frameOf(amp, bins) {
  const time = new Uint8Array(IA.FFT_SIZE);
  for (let i = 0; i < time.length; i++) time[i] = 128 + Math.round(amp * Math.sin(i / 7));
  const freq = new Uint8Array(IA.BINS);
  for (let i = 0; i < freq.length; i++) freq[i] = i < 64 ? bins : 0;
  return { freq, time, left: time, right: time, sampleRate: 48000 };
}

test('ayar: kapalıyken null, açıkken sınırlı değerler', () => {
  assert.strictEqual(IA.duckSettings({ audio: {} }), null);
  assert.strictEqual(IA.duckSettings({ audio: { duckInput: { enabled: false } } }), null);
  assert.deepStrictEqual(IA.duckSettings({ audio: { duckInput: { enabled: true } } }), IA.DUCK_DEF);
  const s = IA.duckSettings({ audio: { duckInput: { enabled: true, amount: -200, attack: 0, release: 99, hold: -1 } } });
  assert.deepStrictEqual(s, { amount: -60, attack: 0.005, release: 5, hold: 0 });
});

test('kısıcı: atakta hedefe iner, tutma süresince kalır, bırakmada döner', () => {
  const s = { amount: -20, attack: 0.05, release: 0.5, hold: 0.2 };
  const d = IA.createDucker();
  let t = 1000;
  d.step(false, t, s);
  // 0,3 sn iç ses: atak 50 ms, ~6 zaman sabiti sonra hedefte (0,1)
  for (let i = 0; i < 18; i++) { t += 16.7; d.step(true, t, s); }
  assert.ok(Math.abs(d.gain() - 0.1) < 0.01, 'kısık: ' + d.gain());
  // Tutma: ses bittikten 150 ms sonra hâlâ kısık
  for (let i = 0; i < 9; i++) { t += 16.7; d.step(false, t, s); }
  assert.ok(d.gain() < 0.11, 'tutmada: ' + d.gain());
  // Bırakma: 2 sn sonra neredeyse tam kazanç
  for (let i = 0; i < 120; i++) { t += 16.7; d.step(false, t, s); }
  assert.ok(d.gain() > 0.97, 'döndü: ' + d.gain());
  // Kare hızından bağımsız: 30 fps ile aynı süre aynı yere
  const a = IA.createDucker();
  const b = IA.createDucker();
  let ta = 0;
  let tb = 0;
  a.step(false, 1, s); b.step(false, 1, s); ta = 1; tb = 1;
  for (let i = 0; i < 6; i++) { ta += 16.6667; a.step(true, ta, s); }
  for (let i = 0; i < 3; i++) { tb += 33.3333; b.step(true, tb, s); }
  assert.ok(Math.abs(a.gain() - b.gain()) < 0.01, a.gain() + ' / ' + b.gain());
  // Kapalı ayar kazancı hemen 1'e alır
  d.step(true, t + 20, s);
  assert.strictEqual(d.step(true, t + 40, null), 1);
});

test('kare ölçekleme: zaman alanı orantılı, tayf dB kadar kayar, sıfır bayt taban altı kalır', () => {
  const f = frameOf(100, 200);
  const g = Math.pow(10, -12 / 20);
  const o = IA.scaleFrame(f, g);
  const peak = (t) => { let m = 0; for (const v of t) m = Math.max(m, Math.abs(v - 128)); return m; };
  assert.ok(Math.abs(peak(o.time) - 100 * g) <= 1);
  const shift = (12 / (IA.MAX_DB - IA.MIN_DB)) * 255;
  assert.ok(Math.abs(o.freq[10] - (200 - shift)) <= 1, String(o.freq[10]));
  assert.strictEqual(o.freq[100], 0);
  assert.strictEqual(IA.scaleFrame(f, 1), f, 'tam kazançta kopya yok');
});

test('karıştırma: iç ses varken dış kaynak kısılır; yakalama kendi sesimizi taşıyorsa dokunulmaz', () => {
  const duck = { amount: -30, attack: 0.005, release: 0.5, hold: 0 };
  const ext = frameOf(100, 220);
  const inner = frameOf(0, 0);
  const feed = IA.createInternalFeed();
  let now = 10000;
  feed.combine(ext, now, false, duck);
  feed.push(inner, now, '');
  let out;
  for (let i = 0; i < 10; i++) { now += 16; feed.push(inner, now, ''); out = feed.combine(ext, now, false, duck); }
  const peak = (t) => { let m = 0; for (const v of t) m = Math.max(m, Math.abs(v - 128)); return m; };
  assert.ok(peak(out.time) <= 4, 'kısıldı: ' + peak(out.time));
  assert.ok(feed.duckGain() < 0.04);
  // Kendi sesini taşıyan yakalama: kısma yok, kazanç sıfırlanır
  const same = feed.combine(ext, now + 16, true, duck);
  assert.strictEqual(same, ext);
  assert.strictEqual(feed.duckGain(), 1);
  // Ayar kapalı: dış kare olduğu gibi karışır
  const off = IA.createInternalFeed();
  off.push(inner, now, '');
  const m = off.combine(ext, now + 1, false, null);
  assert.ok(peak(m.time) >= 99);
});

test('bağlantılar: ana süreç ayarı geçiriyor, varsayılan kapalı, panelde anahtar ve miktar', () => {
  const main = read('src/main/main.js');
  assert.match(main, /internalFeed\.combine\(frame, now, captureCarriesSelf\(\), internalAudio\.duckSettings\(currentConfig\)\)/);
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  assert.deepStrictEqual(global.window.SV.defaultConfig().audio.duckInput, { enabled: false, amount: -18, attack: 0.08, release: 0.6, hold: 0.25 });
  const admin = read('src/admin/admin.js');
  assert.match(admin, /path: 'audio\.duckInput\.enabled'/);
  assert.match(admin, /path: 'audio\.duckInput\.amount'/);
  assert.match(admin, /path: 'audio\.duckInput\.amount', label: 'Kısma Miktarı', min: -40, max: 0, step: 1,/);
});

test('modülasyon kataloğu kısma ayarını hedef yapmıyor', () => {
  assert.match(read('src/admin/modulation-panel.js'), /\{ path: 'audio', label: 'Ses', skip: \['duckInput'\] \}/);
});
