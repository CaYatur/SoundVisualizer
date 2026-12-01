'use strict';
/* HIZ RAMPASI (#1174): 'tl.clip.<kimlik>.speed' otomasyonu. Yerel zaman hızın
 * integrali; canlı ve dışa aktarma aynı işlevle; rampalı klibin sesi susar. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.window = global.window || {};
require('../src/shared/defaults.js');
const T = require('../src/shared/timeline.js');
const C = require('../src/shared/timeline-compose.js');
const A = require('../src/shared/timeline-audio.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const clip = { id: 'v1', type: 'video', ref: 'sv-media://local/x.mp4', start: 2, dur: 10, speed: 1, audio: { on: true, gain: 0 } };
function tlWith(keys, extra) {
  return T.makeTimeline({
    tracks: [
      { id: 't1', kind: 'clip', clips: [clip] },
      Object.assign({ id: 'a1', kind: 'automation', target: 'tl.clip.v1.speed', min: 0, max: 4, keys }, extra || {}),
    ],
  });
}
const close = (a, b, e) => Math.abs(a - b) <= (e || 1e-3);

test('rampasız klip: geçen × sabit hız (eski davranış)', () => {
  const tl = T.makeTimeline({ tracks: [{ id: 't1', kind: 'clip', clips: [Object.assign({}, clip, { speed: 2 })] }] });
  const c = tl.tracks[0].clips[0];
  assert.strictEqual(C.videoLocalTime(c, 5, tl), 6);
  assert.strictEqual(C.videoRate(c, 5, tl), 2);
});

test('sabit değerli rampa: hız × süre; doğrusal rampa: integral (yamuk)', () => {
  // Normalize 0,5 → 0..4 aralığında 2×
  let tl = tlWith([{ t: 0, v: 0.5 }]);
  let c = tl.tracks[0].clips[0];
  assert.ok(close(C.videoLocalTime(c, 7, tl), 10), String(C.videoLocalTime(c, 7, tl)));
  // 1× → 3× doğrusal, klip başından (t=2) 4 sn boyunca: ∫ = 4 × (1+3)/2 = 8
  tl = tlWith([{ t: 2, v: 0.25 }, { t: 6, v: 0.75 }]);
  c = tl.tracks[0].clips[0];
  assert.ok(close(C.videoLocalTime(c, 6, tl), 8, 2e-3), String(C.videoLocalTime(c, 6, tl)));
  // Rampadan sonra 3× sürer: 2 sn daha → +6
  assert.ok(close(C.videoLocalTime(c, 8, tl), 14, 2e-3));
  assert.ok(close(C.videoRate(c, 4, tl), 2));
});

test('hız 0: video o karede durur; yerel zaman azalmaz (tekdüze)', () => {
  const tl = tlWith([{ t: 2, v: 0.25 }, { t: 4, v: 0 }, { t: 6, v: 0 }, { t: 8, v: 0.25 }]);
  const c = tl.tracks[0].clips[0];
  const at4 = C.videoLocalTime(c, 4, tl);
  const at6 = C.videoLocalTime(c, 6, tl);
  assert.ok(close(at4, at6, 1e-6), at4 + ' / ' + at6);
  let prev = -1;
  for (let t = 2; t <= 12; t += 0.05) { const v = C.videoLocalTime(c, t, tl); assert.ok(v >= prev - 1e-9); prev = v; }
});

test('önbellek: anahtar değişince tablo yenilenir; susturulan rampa yok sayılır', () => {
  const tl = tlWith([{ t: 0, v: 0.25 }]);
  const c = tl.tracks[0].clips[0];
  assert.ok(close(C.videoLocalTime(c, 4, tl), 2));
  tl.tracks[1].keys = [{ t: 0, v: 0.5 }];
  assert.ok(close(C.videoLocalTime(c, 4, tl), 4));
  const muted = tlWith([{ t: 0, v: 0.5 }], { muted: true });
  assert.strictEqual(C.videoLocalTime(muted.tracks[0].clips[0], 4, muted), 2);
});

test('bileşim: video birimi rampalı yerel zaman ve anlık hızla; ses karışımı rampalı klibi almaz', () => {
  const tl = tlWith([{ t: 2, v: 0.25 }, { t: 6, v: 0.75 }]);
  const out = C.composeAt(global.window.SV.defaultConfig(), tl, 6);
  const unit = out.cfg.timelineComposition.units.find((u) => u.id === 'v1');
  assert.ok(unit, 'video birimi');
  assert.ok(close(unit.localTime, 8, 2e-3), String(unit.localTime));
  assert.ok(close(unit.rate, 3, 1e-3));
  assert.strictEqual(A.videoAudioTrack(tl), null, 'rampalı klibin sesi susar');
  const flat = T.makeTimeline({ tracks: [{ id: 't1', kind: 'clip', clips: [clip] }] });
  assert.ok(A.videoAudioTrack(flat), 'rampasız klibin sesi karışımda');
});

test('panel: hız rampası otomasyon hedefi listede', () => {
  assert.match(read('src/admin/timeline-panel.js'), /\['speed', 'Klip Hızı \(rampa\)', 0, 4\]/);
});

test('canlı oynatma: 0 hız 1× olmuyor; 0,0625 altı kare kare hedefleniyor', () => {
  const tr = read('src/visualizer/timeline-render.js');
  assert.match(tr, /\(Number\.isFinite\(ur\) && ur >= 0 \? ur : 1\)/);
  assert.doesNotMatch(tr, /\(Number\(u\.rate\) \|\| 1\)/);
  const md = read('src/visualizer/modes/media.js');
  assert.match(md, /const crawl = Number\.isFinite\(r\) && Math\.abs\(r\) < 0\.0625;/);
  assert.match(md, /if \(!playing \|\| back \|\| crawl \|\| m\.reverse === true\) \{/);
});
