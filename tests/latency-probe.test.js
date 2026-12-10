'use strict';
/* Gecikme testinin saf hesabı (src/shared/latency-probe.js): tık üretimi,
   tayf bandı enerjisi, başlangıç eşiği ve algılama, çıkış zamanı, döküm ve
   rapor metni. Panel (src/admin/latency-panel.js) bunları DOM'la bağlıyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const L = require('../src/shared/latency-probe.js');
const spectrumLib = require('../src/shared/audio-spectrum.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= (eps || 1e-6), (msg || '') + ' ' + a + ' ≈ ' + b);

test('tık: kısa, sınırlı, her seferinde aynı', () => {
  const a = L.makeClick(48000);
  const b = L.makeClick(48000);
  assert.strictEqual(a.length, 288); // 6 ms
  assert.deepStrictEqual(Array.from(a), Array.from(b));
  let peak = 0;
  for (const v of a) peak = Math.max(peak, Math.abs(v));
  assert.ok(peak > 0.3 && peak <= 0.8, 'tepe ' + peak);
  // Sönüyor: son çeyrek ilk çeyrekten sessiz
  const q = a.length >> 2;
  const rms = (s, e) => Math.sqrt(a.slice(s, e).reduce((x, v) => x + v * v, 0) / (e - s));
  assert.ok(rms(a.length - q, a.length) < rms(0, q) / 2);
  assert.strictEqual(L.makeClick(44100, { ms: 10, gain: 0 }).every((v) => v === 0), true);
});

test('bant enerjisi: tiz bant ortalaması, sınırlar kırpılır', () => {
  const f = new Uint8Array(1024);
  // 48 kHz: kutu 23,4 Hz; 1500–8000 Hz → 64..342
  for (let i = 64; i <= 342; i++) f[i] = 200;
  near(L.bandEnergy(f, 48000), 200, 1e-9);
  assert.strictEqual(L.bandEnergy(f, 48000, 0, 500), 0);
  assert.strictEqual(L.bandEnergy(null, 48000), 0);
  assert.ok(L.bandEnergy(f, 48000, 0, 1e9) > 0);
});

test('tık, görselleştiricinin tayf hesabında tiz bandı yükseltiyor', () => {
  const spec = spectrumLib.create();
  const N = spectrumLib.FFT_SIZE;
  const quiet = new Float32Array(N);
  for (let i = 0; i < N; i++) quiet[i] = 0.001 * Math.sin(i * 0.05);
  const withClick = quiet.slice();
  const click = L.makeClick(48000);
  withClick.set(click, N / 2 - 100); // pencerenin ortası
  const fq = new Uint8Array(N / 2);
  const fc = new Uint8Array(N / 2);
  spec.spectrum(quiet, fq, 0);
  const spec2 = spectrumLib.create();
  spec2.spectrum(withClick, fc, 0);
  const eq = L.bandEnergy(fq, 48000);
  const ec = L.bandEnergy(fc, 48000);
  const thr = L.onsetThreshold([eq, eq, eq, eq]);
  assert.ok(ec > thr, 'tık ' + ec + ' eşik ' + thr + ' sessiz ' + eq);
});

test('eşik: ortanca + en az minRise ya da k × MAD', () => {
  assert.strictEqual(L.onsetThreshold([]), null);
  assert.strictEqual(L.onsetThreshold([10, 10, 10, 10]), 34);
  // Gürültülü taban: MAD 10 → pay 40
  assert.strictEqual(L.onsetThreshold([40, 50, 60, 50, 30, 70]), 50 + 40);
  assert.strictEqual(L.onsetThreshold([10, 10], { minRise: 5, k: 0 }), 15);
  assert.strictEqual(L.onsetThreshold([250, 250]), 254);
});

test('başlangıç: from öncesi sayılmaz, ilk aşan kare döner', () => {
  const frames = [
    { t: 0, energy: 90 }, { t: 14, energy: 10 }, { t: 28, energy: 12 },
    { t: 42, energy: 60 }, { t: 56, energy: 80 },
  ];
  assert.strictEqual(L.detectOnset(frames, 40, 10), 42);
  assert.strictEqual(L.detectOnset(frames, 40), 0);
  assert.strictEqual(L.detectOnset(frames, 100, 0), null);
  assert.strictEqual(L.detectOnset(frames, null, 0), null);
  assert.strictEqual(L.detectOnset(null, 10, 0), null);
});

test('çıkış zamanı: getOutputTimestamp varsa ondan, yoksa gecikmeyle', () => {
  near(L.outputTime(2.06, { timestamp: { contextTime: 2.0, performanceTime: 1000 } }), 1060, 1e-6);
  // Zaman damgası henüz sıfır: şimdi + planlanan + çıkış ve taban gecikmesi
  near(L.outputTime(2.06, { timestamp: { contextTime: 0, performanceTime: 0 }, now: 500, currentTime: 2.0, outputLatency: 0.02, baseLatency: 0.01 }), 500 + 60 + 30, 1e-6);
  near(L.outputTime(1, { now: 10, currentTime: 1 }), 10, 1e-9);
});

test('yumuşatma gecikmesi: basamağın yarısına varma süresi', () => {
  assert.strictEqual(L.smoothingDelayMs(0, 16), 0);
  near(L.smoothingDelayMs(0.5, 10), 10, 1e-9);
  near(L.smoothingDelayMs(0.65, 1000 / 60), Math.log(0.5) / Math.log(0.65) * 1000 / 60, 1e-9);
  // Üst sınır 0.95 (audio.js ile aynı)
  near(L.smoothingDelayMs(0.99, 10), L.smoothingDelayMs(0.95, 10), 1e-9);
});

test('döküm: masaüstü', () => {
  const b = L.breakdown({ kind: 'desktop', sampleRate: 48000, smoothing: 0, frameMs: 1000 / 60 });
  const get = (k) => b.items.find((x) => x.key === k);
  near(get('deviceBuffer').ms, 512 / 48, 1e-9);
  near(get('fftWindow').ms, 2048 / 48 / 2, 1e-9);
  near(get('hop').ms, 7, 1e-9);
  assert.strictEqual(get('smoothing').ms, 0);
  near(get('render').ms, 25, 1e-9);
  assert.strictEqual(get('render').estimate, true);
  near(b.total, b.capture + b.analysis + b.render, 1e-9);
  near(b.capture, 512 / 48, 1e-9);
  assert.ok(!b.items.some((x) => x.key === 'contextBuffer'));
});

test('döküm: tarayıcı akışın tamponunu kullanır', () => {
  const b = L.breakdown({ kind: 'web', sampleRate: 44100, baseLatency: 0.01, trackLatency: 0.02, frameMs: 1000 / 144 });
  const get = (k) => b.items.find((x) => x.key === k);
  near(get('contextBuffer').ms, 10, 1e-9);
  near(get('trackLatency').ms, 20, 1e-9);
  near(get('hop').ms, 1000 / 60 / 2, 1e-9);
  near(b.capture, 30, 1e-9);
  assert.ok(!get('deviceBuffer'));
  // Bilinmeyen taban gecikmesi tahmin diye işaretlenir
  assert.strictEqual(L.breakdown({ kind: 'web' }).items[0].estimate, true);
});

test('özet ve kare istatistiği', () => {
  assert.deepStrictEqual(L.summarize([]), { n: 0, min: null, median: null, max: null, mean: null });
  const s = L.summarize([30, 10, 20, NaN, 40]);
  assert.strictEqual(s.n, 4);
  assert.strictEqual(s.min, 10);
  assert.strictEqual(s.median, 25);
  assert.strictEqual(s.max, 40);
  const st = L.frameStats([0, 16.7, 33.4, 50.1, 500, 516.7]);
  near(st.frameMs, 16.7, 1e-6);
  near(st.hz, 1000 / 16.7, 1e-6);
  assert.strictEqual(L.frameStats([]).frameMs, null);
});

test('rapor metni: döküm, tık sonucu ve mikrofon notu', () => {
  const r = {
    source: 'Mic', mic: true, sampleRate: 48000, frame: { hz: 60, frameMs: 16.7 },
    breakdown: L.breakdown({ sampleRate: 48000, smoothing: 0.5, frameMs: 16.7 }),
    output: 12.3, click: L.summarize([40, 50, 60]), tries: 10,
  };
  const text = L.formatReport(r);
  assert.match(text, /Gecikme testi/);
  assert.match(text, /3\/10/);
  assert.match(text, /ortanca 50\.0 ms/);
  assert.match(text, /Aygıt tamponu: 10\.7 ms/);
  assert.match(text, /mikrofona/);
  const en = L.formatReport(Object.assign({}, r, { mic: false }), (s) => (s === 'ortanca' ? 'median' : s));
  assert.match(en, /median 50\.0 ms/);
  assert.doesNotMatch(en, /mikrofona/);
});

test('sabitler yakalama yardımcısı ve tarayıcı girişiyle aynı', () => {
  const helper = read('src/main/loopback-helper.js');
  assert.match(helper, new RegExp('const FRAME = ' + L.DESKTOP_BUFFER_FRAMES + ';'));
  assert.match(helper, new RegExp('\\}, ' + L.DESKTOP_HOP_MS + '\\);'));
  assert.match(read('src/web-app/web-audio.js'), /setInterval\(tick, 1000 \/ 60\)/);
  assert.strictEqual(L.FFT_SIZE, spectrumLib.FFT_SIZE);
});

test('kart: panel betikleri yükleniyor, şemada ve çeviride', () => {
  const html = read('src/admin/index.html');
  assert.match(html, /<script src="\.\.\/shared\/latency-probe\.js"><\/script>/);
  assert.match(html, /<script src="latency-panel\.js"><\/script>/);
  const admin = read('src/admin/admin.js');
  assert.match(admin, /id: 'latency',/);
  assert.match(admin, /case 'latencypanel':/);
  const i18n = read('src/shared/i18n.js');
  const panel = read('src/admin/latency-panel.js');
  const strings = [...panel.matchAll(/tr\('((?:[^'\\]|\\.)+)'\)/g)].map((m) => m[1].replace(/\\'/g, "'"));
  assert.ok(strings.length > 15, 'metin bulunamadı');
  for (const s of strings.concat(Object.values(L.LABELS))) {
    const key = "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "':";
    assert.ok(i18n.includes(key), 'çevirisi yok: ' + s);
  }
});

test('panel kendiliğinden çalışmaz: test yalnız düğmeyle başlar', () => {
  const panel = read('src/admin/latency-panel.js');
  // Kare dinleyicisi test sürmüyorken bir şey biriktirmez
  assert.match(panel, /if \(!running \|\| !f \|\| !f\.freq\) return;/);
  // Ses bağlamı yalnız openContext içinde kuruluyor, o da run'dan çağrılıyor
  const ctxAt = panel.indexOf('new AC(');
  assert.ok(ctxAt > panel.indexOf('async function openContext('));
  assert.ok(ctxAt < panel.indexOf('// Tek tık'));
  assert.match(panel, /startBtn\.addEventListener\('click', \(\) => \{ run\(view, sel, dev\); \}\);/);
});

test('çıkış eşlemesi: varsayılan ≠ seçilen hoparlör', () => {
  const outs = [
    { deviceId: 'default', label: 'Default - Speakers (Realtek(R) Audio)' },
    { deviceId: 'communications', label: 'Communications - Speakers (Realtek(R) Audio)' },
    { deviceId: 'idA', label: 'Speakers (Realtek(R) Audio)' },
    { deviceId: 'idB', label: 'LG ULTRAGEAR (NVIDIA High Definition Audio)' },
  ];
  // B seçili, Windows varsayılanı A: tık B'nin kimliğine gider, '' (varsayılan) olmaz
  assert.strictEqual(L.matchSink('LG ULTRAGEAR (NVIDIA High Definition Audio)', false, outs), 'idB');
  // Varsayılan olan seçiliyse varsayılan çıkış
  assert.strictEqual(L.matchSink('Speakers (Realtek(R) Audio)', true, outs), '');
  // "Default - " ön ekli etiket varsayılan sanal uçla eşleşmez, gerçek ucu bulur
  assert.strictEqual(L.matchSink('Speakers (Realtek(R) Audio)', false, outs), 'idA');
  // Eşleşmeyen ad: null (test başlamaz, varsayılana düşülmez)
  assert.strictEqual(L.matchSink('Bilinmeyen Aygıt', false, outs), null);
  assert.strictEqual(L.matchSink('', false, outs), null);
  assert.strictEqual(L.matchSink('Bilinmeyen Aygıt', false, []), null);
  // Yakalama seçilen adla açılır, 'default' hiç gönderilmez (panel kaynağı)
  const panel = read('src/admin/latency-panel.js');
  assert.match(panel, /window\.api\.latencySession\(true, \[name\]\)/);
  assert.match(panel, /await captureTo\(out\.name\)/);
  assert.doesNotMatch(panel, /captureTo\('default'\)/);
  assert.match(panel, /if \(sinkId == null\) throw new Error/);
});

test('sessiz giriş: tüm kareler sıfırsa algılanır', () => {
  assert.strictEqual(L.isSilentFrame(new Uint8Array(8), new Uint8Array(8).fill(128)), true);
  const f = new Uint8Array(8); f[3] = 1;
  assert.strictEqual(L.isSilentFrame(f, new Uint8Array(8).fill(128)), false);
  assert.strictEqual(L.isSilentFrame(new Uint8Array(8), new Uint8Array(8).fill(129)), false);
  const silent = Array.from({ length: 20 }, () => ({ silent: true }));
  assert.strictEqual(L.isSilentInput(silent), true);
  assert.strictEqual(L.isSilentInput(silent.slice(0, 5)), false); // az kare: karar yok
  assert.strictEqual(L.isSilentInput(silent.slice(0, 19).concat([{ silent: false }, { silent: false }, { silent: false }])), false);
});

test('mikrofon: giriş tarafı toplamdan loopback çıkarılarak', () => {
  assert.strictEqual(L.estimateInputSide(60, 25), 35);
  assert.strictEqual(L.estimateInputSide(20, 25), null); // negatif: güvenilmez
  assert.strictEqual(L.estimateInputSide(null, 25), null);
  assert.strictEqual(L.estimateInputSide(60, null), null);
});

test('yalnız yazılım tahmini: tampon ve gecikmenin büyüğü, zaman damgası yok', () => {
  const e = L.softwareEstimate({ sampleRate: 48000, bufferFrames: 512, latencyFrames: 960, deliveryMs: 3 });
  const get = (k) => e.items.find((x) => x.key === k);
  near(get('streamLatency').ms, 960 / 48, 1e-9); // 20 ms: toplanmaz, büyüğü
  assert.strictEqual(get('streamLatency').estimate, false);
  near(get('delivery').ms, 3, 1e-9);
  near(e.total, 20 + 2048 / 48 / 2 + 7 + 3, 1e-6);
  assert.strictEqual(e.timestamps, false);
  // Bildirim yoksa tampondan, tahmin diye işaretli
  const f = L.softwareEstimate({ sampleRate: 48000 });
  assert.strictEqual(f.items[0].estimate, true);
  near(f.items[0].ms, 512 / 48, 1e-9);
  assert.ok(!f.items.some((x) => x.key === 'delivery'));
  const text = L.formatReport({ source: 'Mic', mic: true, software: e, sampleRate: 48000 });
  assert.match(text, /Yalnız yazılım tahmini/);
  assert.match(text, /zaman damgası alınamadı/);
});

test('rapor: mikrofon toplamı, loopback ve giriş tarafı', () => {
  const text = L.formatReport({
    source: 'Mic', mic: true, tries: 10, click: L.summarize([50, 60]), loop: L.summarize([20, 20]), inputEstimate: 35,
    breakdown: L.breakdown({ sampleRate: 48000 }),
  });
  assert.match(text, /Hoparlör → mikrofon toplamı: 55\.0 ms/);
  assert.match(text, /Hoparlör \(loopback\) ortanca: 20\.0 ms/);
  assert.match(text, /Giriş tarafı \(tahmin\): 35\.0 ms/);
});

test('akış bilgisi: yardımcı INFO satırı ayrıştırılır, ana süreç tutar', () => {
  const NA = require('../src/main/native-audio.js');
  const r = NA.splitSourceLines('CAPTURE-START A\nINFO {"device":"USB Mic","kind":"input","bufferFrames":512,"latencyFrames":480,"sampleRate":48000}\nINFO {bozuk');
  assert.deepStrictEqual(r.info, [{ type: 'stream-info', device: 'USB Mic', kind: 'input', bufferFrames: 512, latencyFrames: 480, sampleRate: 48000 }]);
  assert.strictEqual(r.rest, 'CAPTURE-START A\nINFO {bozuk');
  const helper = read('src/main/loopback-helper.js');
  assert.match(helper, /process\.stderr\.write\('INFO '/);
  assert.match(helper, /inst\.getStreamLatency\(\)/);
  const main = read('src/main/main.js');
  assert.match(main, /status\.type === 'stream-info'\) \{ latencyStreamInfo\[status\.device\] = status; return; \}/);
  assert.match(main, /ipcMain\.handle\('latency:stream-info'/);
});
