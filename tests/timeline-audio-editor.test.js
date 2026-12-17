/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MİNİ SES DÜZENLEYİCİ (#1173): çakışan kliplerde eşit güç geçişi, kısma
   eğrisi (çizim) ve kısmanın otomasyona işlenmesi, eğri sadeleştirme. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../src/shared/timeline-audio.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= (eps || 1e-6), (msg || '') + ' ' + a + ' != ' + b);

function gainOfClip(desc, clipId, t) {
  const s = desc.sources.find((x) => x.clipId === clipId);
  if (!s || t < s.at - 1e-9 || t > s.at + s.dur + 1e-9) return 0;
  return A.gainAtPoints(s.points, t - s.at);
}

test('çakışma: aynı şeritte üst üste binen iki klip eşit güçte geçer', () => {
  const tracks = [{ id: 't', clips: [
    { id: 'a', src: 'a.mp3', start: 0, dur: 10 },
    { id: 'b', src: 'b.mp3', start: 8, dur: 10 },
  ] }];
  const xf = A.overlapFades(A.normalize(tracks)[0]);
  assert.deepStrictEqual(xf.get('a'), { in: 0, out: 2 });
  assert.deepStrictEqual(xf.get('b'), { in: 2, out: 0 });
  const d = A.mixDescription(tracks);
  // Çakışmanın dışında iki klip de tam kazanç
  near(gainOfClip(d, 'a', 4), 1, 1e-6);
  near(gainOfClip(d, 'b', 14), 1, 1e-6);
  // Çakışmada güç toplamı sabit (örnekleme noktalarında ve aralarında doğrusal ara değer)
  for (let t = 8; t <= 10.0001; t += 0.125) {
    const ga = gainOfClip(d, 'a', t);
    const gb = gainOfClip(d, 'b', t);
    near(ga * ga + gb * gb, 1, 0.01, 'güç toplamı t=' + t);
  }
  near(gainOfClip(d, 'a', 9), Math.cos(Math.PI / 4), 1e-3);
  near(gainOfClip(d, 'b', 9), Math.sin(Math.PI / 4), 1e-3);
});

test('çakışma: içte kalan klip ve sessiz klip geçiş yapmaz; farklı şeritler etkilenmez', () => {
  const inner = A.overlapFades(A.normalize([{ clips: [
    { id: 'a', src: 'a.mp3', start: 0, dur: 10 },
    { id: 'b', src: 'b.mp3', start: 2, dur: 3 },
  ] }])[0]);
  assert.strictEqual(inner.size, 0);
  const muted = A.overlapFades(A.normalize([{ clips: [
    { id: 'a', src: 'a.mp3', start: 0, dur: 10 },
    { id: 'b', src: 'b.mp3', start: 8, dur: 10, mute: true },
  ] }])[0]);
  assert.strictEqual(muted.size, 0);
  const d = A.mixDescription([
    { id: 'x', clips: [{ id: 'a', src: 'a.mp3', start: 0, dur: 10 }] },
    { id: 'y', clips: [{ id: 'b', src: 'b.mp3', start: 8, dur: 10 }] },
  ]);
  near(gainOfClip(d, 'a', 9.5), 1, 1e-6);
  near(gainOfClip(d, 'b', 8.5), 1, 1e-6);
});

test('çakışma: klibin kendi solması geçişle çarpılır, kazanç 1i aşmaz', () => {
  const d = A.mixDescription([{ id: 't', clips: [
    { id: 'a', src: 'a.mp3', start: 0, dur: 10, fadeOut: 4 },
    { id: 'b', src: 'b.mp3', start: 9, dur: 5 },
  ] }]);
  for (let t = 0; t <= 14; t += 0.25) {
    assert.ok(gainOfClip(d, 'a', t) <= 1 + 1e-9);
    assert.ok(gainOfClip(d, 'b', t) <= 1 + 1e-9);
  }
  // 9,5 sn: solma (doğrusal, 0,5/4) × geçiş (cos 45°)
  near(gainOfClip(d, 'a', 9.5), (0.5 / 4) * Math.cos(Math.PI / 4), 0.01);
});

// Kare dalga anahtar zarfı: 2-4 sn arası yüksek
function keyPeaks() {
  const rate = 100;
  const data = new Float32Array(10 * rate);
  for (let i = 2 * rate; i < 4 * rate; i++) data[i] = 0.8;
  return { rate, data };
}

test('kısma eğrisi: karışımdaki kazançla aynı, yüklenmemiş dalga "hazır değil"', () => {
  const pk = keyPeaks();
  const tracks = [
    { id: 'music', clips: [{ id: 'm', src: 'm.mp3', start: 0, dur: 10 }], duck: { key: 'voice', amount: -12, attack: 0.05, release: 0.3, hold: 0, threshold: 0.2 } },
    { id: 'voice', clips: [{ id: 'v', src: 'v.mp3', start: 0, dur: 10 }] },
  ];
  const peaksOf = (src) => (src === 'v.mp3' ? pk : null);
  const cur = A.duckGainCurve(tracks, 'music', peaksOf, 50);
  assert.ok(cur && cur.ready);
  near(cur.gains[50], 1, 1e-6); // 1 sn: anahtar sessiz
  near(cur.gains[175], A.dbToGain(-12), 0.01); // 3,5 sn: tam kısma
  const d = A.mixDescription(tracks, { peaksOf });
  near(gainOfClip(d, 'm', 3.5), cur.gains[175], 0.02);
  const notYet = A.duckGainCurve(tracks, 'music', () => null, 50);
  assert.strictEqual(notYet.ready, false);
  assert.strictEqual(A.duckGainCurve(tracks, 'voice', peaksOf, 50), null);
});

test('kısmayı otomasyona işle: duyulan aynı kalır, kısma kalkar, noktalar sadeleşir', () => {
  const pk = keyPeaks();
  const peaksOf = (src) => (src === 'v.mp3' ? pk : null);
  const tracks = [
    { id: 'music', clips: [{ id: 'm', src: 'm.mp3', start: 0, dur: 10 }], volume: [{ t: 0, db: -3 }, { t: 10, db: -3 }], duck: { key: 'voice', amount: -12, attack: 0.05, release: 0.3, hold: 0, threshold: 0.2 } },
    { id: 'voice', clips: [{ id: 'v', src: 'v.mp3', start: 0, dur: 10 }] },
  ];
  const before = A.mixDescription(tracks, { peaksOf });
  const r = A.bakeDuck(tracks, 'music', peaksOf);
  assert.ok(r.tracks, JSON.stringify(r));
  const music = r.tracks.find((t) => t.id === 'music');
  assert.strictEqual(music.duck, null);
  assert.ok(music.volume.length >= 4 && music.volume.length < 120, 'nokta sayısı ' + music.volume.length);
  const after = A.mixDescription(r.tracks, { peaksOf });
  for (let t = 0.5; t < 9.5; t += 0.1) {
    const g0 = gainOfClip(before, 'm', t);
    const g1 = gainOfClip(after, 'm', t);
    // 0,5 dB sadeleştirme payı ve rampadaki örnekleme farkı
    near(A.gainToDb(g1), A.gainToDb(g0), 0.8, 't=' + t.toFixed(1));
  }
  assert.deepStrictEqual(A.bakeDuck(tracks, 'voice', peaksOf), { error: 'NO_DUCK' });
  assert.deepStrictEqual(A.bakeDuck(tracks, 'music', () => null), { error: 'NOT_READY' });
});

test('sadeleştirme: düz çizgi iki noktaya iner, köşe korunur', () => {
  const line = [];
  for (let i = 0; i <= 10; i++) line.push({ t: i, db: -i });
  assert.deepStrictEqual(A.simplifyPoints(line, 0.1).map((p) => p.t), [0, 10]);
  const corner = [{ t: 0, db: 0 }, { t: 1, db: 0 }, { t: 2, db: -12 }, { t: 3, db: -12 }];
  assert.deepStrictEqual(A.simplifyPoints(corner, 0.5).map((p) => p.t), [0, 1, 2, 3]);
  assert.strictEqual(A.gainToDb(0), A.MIN_DB);
  near(A.gainToDb(A.dbToGain(-6)), -6, 1e-9);
});

test('panel: kısmanın tüm ayarları, otomasyona işleme, LUFS ve Z kısayolu bağlı', () => {
  const ui = read('src/admin/timeline-audio.js');
  for (const k of ['Kısma eşiği (dB)', 'Saldırı (ms)', 'Bırakma (ms)', 'Tutma (ms)', 'Otomasyona İşle']) assert.ok(ui.includes("'" + k + "'"), k);
  assert.ok(ui.includes('bakeDuck('), 'otomasyona işleme modeli kullanıyor');
  assert.ok(ui.includes('duckGainCurve('), 'şeritte kısma eğrisi çiziliyor');
  assert.ok(ui.includes('LoudnessMeter'), 'ana çıkış gürlüğü ortak ölçerle');
  const panel = read('src/admin/timeline-panel.js');
  // Tuşlar kısayol kaydında (shared/hotkeys.js, kapsam 'timeline')
  const hk = read('src/shared/hotkeys.js');
  assert.ok(hk.includes("{ id: 'tlZoomSel', keys: ['Z'], text: 'Seçime yakınlaştır' }"));
  assert.ok(hk.includes("{ id: 'tlRippleDelete', keys: ['Shift+Delete', 'Shift+Backspace'],"));
  assert.ok(panel.includes('zoomToSelection'));
  const i18n = read('src/shared/i18n.js');
  for (const k of ['Kısma eşiği (dB)', 'Saldırı (ms)', 'Bırakma (ms)', 'Tutma (ms)', 'Otomasyona İşle', 'Seçime yakınlaştır']) assert.ok(i18n.includes("'" + k + "':"), 'çeviri: ' + k);
});
