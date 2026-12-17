/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MİNİ VİDEO DÜZENLEYİCİ (#1174): klip modeli (dönüşüm, kırpma, sığdırma, döngü, geri
   oynatma, donuk kare), bileşimin medya katmanına çevirisi (canlı ve dışa aktarma aynı
   transportTime), dönüşüm anahtar kareleri, klip kopyasında da klibin ayarları, bölme /
   birleştirme / boşluğu kapatarak silme ve film şeridi yardımcıları. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.window = global.window || {};
require('../src/shared/defaults.js');
const T = require('../src/shared/timeline.js');
const C = require('../src/shared/timeline-compose.js');
const E = require('../src/shared/timeline-edit.js');
const V = require('../src/main/video-strip.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

const unitAt = (clips, t, extra) => {
  const tl = T.makeTimeline(Object.assign({ tracks: [{ id: 'v', kind: 'clip', clips }] }, extra));
  const r = C.composeAt(window.SV.defaultConfig(), tl, t);
  return r.cfg.timelineComposition.units[0];
};

test('model: video alanları isteğe bağlı, varsayılanda kayda girmez, sınırlanır', () => {
  const plain = T.makeClip({ type: 'video', ref: 'a' });
  assert.deepStrictEqual([plain.transform, plain.crop, plain.fit, plain.reverse, plain.freeze, plain.loop], [undefined, undefined, undefined, undefined, undefined, true]);
  const m = T.makeClip({ type: 'video', ref: 'a', transform: { x: 9, scale: 0, rotate: 30, flipX: true }, crop: { l: 0.9, r: 0.9 }, fit: 'contain', reverse: true, freeze: true, loop: false });
  assert.deepStrictEqual(m.transform, { x: 2, y: 0, scale: 0.05, rotate: 30, flipX: true, flipY: false });
  assert.ok(Math.abs(m.crop.l + m.crop.r - 0.95) < 1e-9, 'karşılıklı kırpma en çok %95');
  assert.deepStrictEqual([m.fit, m.reverse, m.freeze, m.loop], ['contain', true, true, false]);
  assert.strictEqual(T.makeClip({ type: 'video', transform: { x: 0, scale: 1 } }).transform, undefined);
  assert.strictEqual(T.makeClip({ type: 'scene', transform: { x: 1 } }).transform, undefined);
});

test('bileşim: kırpma, döngü, geri oynatma medya ayarına; dönüşüm katmana; kırpma maske', () => {
  const u = unitAt([{ id: 'c', type: 'video', ref: 'v', start: 0, dur: 10, inPoint: 2, outPoint: 6, speed: 2, transform: { x: 0.1, scale: 1.5 }, crop: { l: 0.1, r: 0.1, t: 0.2 }, fit: 'contain', reverse: true, loop: false }], 5);
  assert.strictEqual(u.localTime, 10, 'yerel zaman geçen × hız; kırpma başını medya ekler');
  assert.strictEqual(u.hold, false);
  const L = u.layers[0];
  assert.deepStrictEqual(
    { inPoint: L.settings.media.inPoint, outPoint: L.settings.media.outPoint, loop: L.settings.media.loop, reverse: L.settings.media.reverse, fit: L.settings.media.fit },
    { inPoint: 2, outPoint: 6, loop: false, reverse: true, fit: 'contain' });
  assert.strictEqual(L.transform.x, 0.1);
  assert.strictEqual(L.transform.scale, 1.5);
  assert.deepStrictEqual({ type: L.mask.type, x: +L.mask.x.toFixed(6), y: +L.mask.y.toFixed(6), w: +L.mask.w.toFixed(6), h: +L.mask.h.toFixed(6), feather: L.mask.feather },
    { type: 'rect', x: 0.5, y: 0.6, w: 0.8, h: 0.8, feather: 0 });
  // Ayarsız video: eski çıktı (dönüşüm ve maske yok, döngü açık, kırpma başından)
  const p = unitAt([{ id: 'p', type: 'video', ref: 'v', start: 0, dur: 4, inPoint: 1 }], 2).layers[0];
  assert.strictEqual(p.settings.media.loop, true);
  assert.strictEqual(p.settings.media.inPoint, 1);
  assert.deepStrictEqual([p.transform.x, p.transform.scale, p.mask.type], [0, 1, 'none']);
});

test('donuk kare: yerel zaman 0 ve video oynatılmaz (hold); dışa aktarma aynı kareyi sarar', () => {
  const u = unitAt([{ id: 'f', type: 'video', ref: 'v', start: 0, dur: 5, inPoint: 4, freeze: true }], 3);
  assert.strictEqual(u.localTime, 0);
  assert.strictEqual(u.hold, true);
  assert.match(read('src/visualizer/timeline-render.js'), /m\.seekTimeline\(u\.localTime, vidPlaying && u\.hold !== true, vidRate\)/);
});

test('dönüşüm anahtar kareleri: tl.clip.<id>.x|y|scale|rotate otomasyonu ham aralıkta', () => {
  const extraTrack = { id: 'a', kind: 'automation', target: 'tl.clip.c.rotate', min: -90, max: 90, keys: [{ t: 0, v: 0 }, { t: 10, v: 1 }] };
  const tl = T.makeTimeline({ tracks: [{ id: 'v', kind: 'clip', clips: [{ id: 'c', type: 'video', ref: 'v', start: 0, dur: 10 }] }, extraTrack] });
  const at = (t) => C.composeAt(window.SV.defaultConfig(), tl, t).cfg.timelineComposition.units[0].layers[0].transform.rotate;
  assert.strictEqual(at(0), -90);
  assert.ok(Math.abs(at(9.999) - 90) < 0.05, 'klip bitişinden hemen önce +90');
  assert.ok(Math.abs(at(5)) < 1e-9);
  assert.strictEqual(T.timelineTargetRaw(tl, 'tl.clip.c.rotate', 2.5), -45);
  assert.strictEqual(T.timelineTargetRaw(tl, 'tl.clip.c.x', 2.5), null);
});

test('klip kopyası olan video: zamanlama ve görüntü klipten, kopyanın diğer ayarları kalır', () => {
  const local = { from: { type: 'video', ref: 'v' }, data: { layers: [{ id: 'media', kind: 'media', enabled: true, settings: { media: { enabled: true, source: 'file', file: 'v', fit: 'cover', loop: true, hue: 0.3, inPoint: 1 } } }] } };
  const u = unitAt([{ id: 'c', type: 'video', ref: 'v', start: 0, dur: 6, inPoint: 2, transform: { scale: 0.5 }, local }], 3);
  assert.strictEqual(u.localTime, 3, 'kırpma başı iki kez sayılmaz');
  const L = u.layers[0];
  assert.strictEqual(L.settings.media.inPoint, 2);
  assert.strictEqual(L.settings.media.hue, 0.3);
  assert.strictEqual(L.transform.scale, 0.5);
});

test('bölme: donuk karede iki parça aynı kare; geri oynatmada bölge sondan bölünür', () => {
  const f = T.makeClip({ type: 'video', ref: 'v', start: 0, dur: 6, inPoint: 3, freeze: true });
  const fr = E.splitClip(f, 2);
  assert.deepStrictEqual([f.inPoint, fr.inPoint], [3, 3]);
  const r = T.makeClip({ type: 'video', ref: 'v', start: 0, dur: 4, inPoint: 2, outPoint: 6, reverse: true });
  const rr = E.splitClip(r, 1);
  assert.deepStrictEqual([r.inPoint, r.outPoint, rr.inPoint, rr.outPoint], [5, 6, 2, 5]);
  const n = T.makeClip({ type: 'video', ref: 'v', start: 0, dur: 8, inPoint: 1, speed: 2 });
  const nr = E.splitClip(n, 3);
  assert.deepStrictEqual([n.dur, nr.start, nr.inPoint], [3, 3, 7]);
});

test('birleştir: bölmenin tersi; ayrık kaynak, boşluk, farklı hız ya da donuk karede olmaz', () => {
  const a = T.makeClip({ type: 'video', ref: 'v', start: 0, dur: 8, inPoint: 1 });
  const b = E.splitClip(a, 3);
  assert.strictEqual(E.canJoinVideo(a, b), true);
  assert.strictEqual(E.joinVideo(a, b), true);
  assert.deepStrictEqual([a.dur, a.inPoint], [8, 1]);
  const x = T.makeClip({ type: 'video', ref: 'v', start: 0, dur: 2, inPoint: 0 });
  assert.strictEqual(E.canJoinVideo(x, T.makeClip({ type: 'video', ref: 'w', start: 2, dur: 2, inPoint: 2 })), false);
  assert.strictEqual(E.canJoinVideo(x, T.makeClip({ type: 'video', ref: 'v', start: 2.5, dur: 2, inPoint: 2 })), false);
  assert.strictEqual(E.canJoinVideo(x, T.makeClip({ type: 'video', ref: 'v', start: 2, dur: 2, inPoint: 2, speed: 2 })), false);
  assert.strictEqual(E.canJoinVideo(x, T.makeClip({ type: 'video', ref: 'v', start: 2, dur: 2, inPoint: 2, freeze: true })), false);
  assert.strictEqual(E.canJoinVideo(x, T.makeClip({ type: 'video', ref: 'v', start: 2, dur: 2, inPoint: 2, transform: { scale: 2 } })), false);
});

test('boşluğu kapatarak sil: arkadaki klipler silinen süre kadar kayar, öndekiler yerinde', () => {
  const trk = { clips: [T.makeClip({ id: 'a', start: 0, dur: 2 }), T.makeClip({ id: 'b', start: 2, dur: 3 }), T.makeClip({ id: 'c', start: 5, dur: 1 }), T.makeClip({ id: 'd', start: 8, dur: 1 })] };
  assert.strictEqual(E.rippleDelete(trk, ['b']), 1);
  assert.deepStrictEqual(trk.clips.map((x) => x.id + '@' + x.start), ['a@0', 'c@2', 'd@5']);
  assert.strictEqual(E.rippleDelete(trk, ['yok']), 0);
});

test('film şeridi yardımcıları: MJPEG bölme, süre okuma, kare sayısı', () => {
  const jpg = (n) => Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(n, 7), Buffer.from([0xff, 0xd9])]);
  const out = [];
  const rest = V.splitJpegs(Buffer.concat([jpg(5), jpg(3), Buffer.from([0xff, 0xd8, 1, 2])]), out);
  assert.strictEqual(out.length, 2);
  assert.strictEqual(rest.length, 4, 'yarım kare sonraki parçaya kalır');
  assert.strictEqual(V.parseDuration('  Duration: 00:01:02.50, start'), 62.5);
  assert.strictEqual(V.parseDuration('yok'), 0);
  assert.deepStrictEqual([V.frameCount(2), V.frameCount(30), V.frameCount(900)], [8, 30, 60]);
});

test('panel bağlantıları: görüntü bölümü, birleştir, Shift+Del, film şeridi, otomasyon hedefleri, etiket', () => {
  const p = read('src/admin/timeline-panel.js');
  for (const k of ["p.row('Sığdırma'", "p.row('Konum X'", "p.row('Ölçek'", "chk('Geri Oynat'", "chk('Donuk Kare'", "p.row('Kırp: Sol'"]) assert.ok(p.includes(k), k);
  assert.match(p, /function joinSelection\(\)/);
  assert.match(p, /function rippleDeleteSelection\(\)/);
  assert.match(p, /case 'tlRippleDelete':\s*if \(selection && selection\.kind === 'clip'\) \{ if \(rippleDeleteSelection\(\)\)/);
  assert.match(p, /if \(c\.type === 'video' && cw > 30\) drawStrip\(c, x, top, cw, hh\);/);
  assert.match(p, /\['scale', 'Klip Ölçeği', 0\.1, 4\]/);
  assert.match(read('src/main/main.js'), /ipcMain\.handle\('timeline-video:strip'/);
  // Video etiketi: önce çöz sonra böl (yerel dosyada %5C)
  assert.match(read('src/admin/clipdeck-panel.js'), /try \{ dec = decodeURIComponent\(dec\); \}/);
});
