'use strict';
/* ÖNİZLEME / PROGRAM YALITIMI: ses, video klibi ve şekil düzenlemeleri (#1173, #1174, #1177).
   Taslak yapılandırmanın tamamını kapsıyor (#1167); burada yeni alanların da kapsandığı ve
   panelde DUYULAN sesin Program'dan çalındığı denetlenir. Önceden panel çizelge sesini ve
   video katmanı sesini taslaktan çalıyordu: taslaktaki ses düzenlemesi seyirciye hemen gidiyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const Core = require('../src/shared/program-draft.js');

const sample = () => ({
  layers: [{ id: 'sh', kind: 'visualizer', type: 'shape', settings: { shape: { items: [{ id: 's1', type: 'rect', x: 0.5, y: 0.5 }] } } }],
  timeline: {
    tracks: [
      { id: 't1', kind: 'clip', clips: [{ id: 'v1', type: 'video', ref: 'sv-media://local/a.mp4', start: 0, dur: 10, speed: 1 }] },
      { id: 'a1', kind: 'automation', target: 'tl.clip.v1.speed', keys: [{ t: 0, v: 0.25 }] },
    ],
    audioTracks: [{ id: 'at1', gain: 0, volume: [], clips: [{ id: 'c1', src: 'sv-media://local/s.wav', start: 0, dur: 5 }] }],
  },
  scenes: [],
});

test('taslakta ses şeridi, klip hızı, rampa ve şekil düzenlemesi Program\'a sızmaz; Gönder\'de geçer', () => {
  const d = Core.create();
  const cfg = sample();
  const before = JSON.stringify(sample());
  d.begin(cfg);
  cfg.timeline.audioTracks[0].gain = -12;
  cfg.timeline.audioTracks[0].volume = [{ t: 1, db: -6 }];
  cfg.timeline.audioTracks[0].clips[0].fadeIn = 0.5;
  cfg.timeline.tracks[0].clips[0].speed = 2;
  cfg.timeline.tracks[1].keys = [{ t: 0, v: 0.75 }];
  cfg.layers[0].settings.shape.items[0].x = 0.1;
  const out = d.persistent(cfg);
  const pick = (c) => JSON.stringify({ layers: c.layers, timeline: c.timeline });
  assert.strictEqual(pick(out), pick(JSON.parse(before)), 'Program değişmedi');
  assert.strictEqual(d.program().timeline.audioTracks[0].gain, 0);
  const taken = d.take(cfg);
  assert.ok(taken, 'gönderim');
  assert.strictEqual(d.program().timeline.audioTracks[0].gain, -12);
  assert.strictEqual(d.program().layers[0].settings.shape.items[0].x, 0.1);
});

test('panelde duyulan çizelge ve video katmanı sesi Önizleme\'de Program kopyasından', () => {
  const s = read('src/admin/timeline-audio.js');
  assert.match(s, /function programCfg\(\) \{[\s\S]*?S\.draftOn\(\) && typeof S\.programView === 'function'\) return S\.programView\(\)/);
  // Karışım, çalan parça ve katman sesi Program'dan; düzenleme arayüzü taslakta
  assert.match(s, /function currentDesc\(\) \{\n\s+const list = playMix\(\);/);
  assert.match(s, /const list = playTracks\(\);\n\s+if \(!list\.length && !voices\.size && !lastNow && !playMix\(\)\.length\) return;/);
  assert.match(s, /function soundLayers\(\) \{\n\s+const c = programCfg\(\);/);
  assert.doesNotMatch(s, /function soundLayers\(\) \{\n\s+const c = window\.SVPanel && typeof window\.SVPanel\.cfg/);
  // Panel programView'ı açıyor
  assert.match(read('src/admin/admin.js'), /programView: \(\) => programView\(\),/);
});
