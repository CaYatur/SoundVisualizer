/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* VİDEO KLİP SESİ (#1175): video klibinin sesi çizelge ses karışımının bir kaynağı.
   Varsayılan kapalı; hız sese uygulanır (karışım ofseti, atempo zinciri); susturulan
   parça sessiz; kısma anahtarı olabilir; ses akışı olmayan video karışımı bozmaz. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const A = require('../src/shared/timeline-audio.js');
const T = require('../src/shared/timeline.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= (eps || 1e-6), (msg || '') + ' ' + a + ' != ' + b);

const vclip = (o) => Object.assign({ id: 'c1', type: 'video', ref: 'sv-media://local/a.mp4', start: 2, dur: 4, inPoint: 1, speed: 1 }, o);
const tl = (clips, extra) => Object.assign({ audioTracks: [], tracks: [{ id: 'v1', kind: 'clip', clips }] }, extra);

test('varsayılan kapalı: ses alanı olmayan ya da kapalı video karışıma girmez', () => {
  assert.strictEqual(A.videoAudioTrack(tl([vclip()])), null);
  assert.strictEqual(A.videoAudioTrack(tl([vclip({ audio: { on: false } })])), null);
  assert.deepStrictEqual(A.allTracks(tl([vclip()])), []);
  assert.strictEqual(A.hasAudio(A.allTracks(tl([vclip()]))), false);
  // Görsel klip modeli alanı taşır ve sınırlar; video dışı klipte alan yok
  const m = T.makeClip(vclip({ audio: { on: true, gain: 99, fadeIn: -1 } }));
  assert.deepStrictEqual(m.audio, { on: true, gain: 12, fadeIn: 0, fadeOut: 0, mute: false });
  assert.strictEqual(T.makeClip({ type: 'scene', audio: { on: true } }).audio, undefined);
});

test('açık video sesi: sanal parça, kaynak ofseti kırpma başından, kazanç ve solma', () => {
  const t = tl([vclip({ audio: { on: true, gain: -6, fadeIn: 1 } })]);
  const all = A.allTracks(t);
  assert.deepStrictEqual(all.map((x) => x.id), [A.VIDEO_TRACK]);
  assert.strictEqual(A.hasAudio(all), true);
  const d = A.mixDescription(all);
  assert.strictEqual(d.sources.length, 1);
  const s = d.sources[0];
  assert.deepStrictEqual([s.src, s.at, s.offset, s.dur, s.rate], ['sv-media://local/a.mp4', 2, 1, 4, 1]);
  near(A.gainAtPoints(s.points, 0), 0, 1e-9); // solma başı
  near(A.gainAtPoints(s.points, 2), A.dbToGain(-6), 1e-6);
  // Ses şeritleriyle birlikte: ikisi de karışımda
  const both = A.allTracks(Object.assign(t, { audioTracks: [{ id: 'm', clips: [{ src: 'm.mp3', start: 0, dur: 10 }] }] }));
  assert.deepStrictEqual(both.map((x) => x.id), ['m', A.VIDEO_TRACK]);
});

test('hız sese uygulanır: ofset ve zarf kaynakta rate kat; ffmpeg dur*rate keser, atempo zinciri', () => {
  const d = A.mixDescription(A.allTracks(tl([vclip({ speed: 2, audio: { on: true } })])), { from: 3 });
  const s = d.sources[0];
  // 3. sn: klibin 1 sn'si geçti, kaynakta 1 + 1*2 = 3
  near(s.offset, 3, 1e-9);
  assert.strictEqual(s.rate, 2);
  const f = A.ffmpegFilter(d, () => 0);
  assert.match(f, /atrim=start=3\.000000:duration=6\.000000,asetpts=PTS-STARTPTS,atempo=2,aformat/);
  assert.strictEqual(A.atempoChain(1), '');
  assert.strictEqual(A.atempoChain(5), ',atempo=2,atempo=2,atempo=1.25');
  assert.strictEqual(A.atempoChain(0.2), ',atempo=0.5,atempo=0.5,atempo=0.8');
  // Ses dosyası klibinde hız 1: eski çıktı değişmez
  const plain = A.ffmpegFilter(A.mixDescription([{ clips: [{ src: 'a.mp3', start: 0, dur: 2 }] }]), () => 0);
  assert.doesNotMatch(plain, /atempo/);
  // Zarf (kısma anahtarı) kaynağı hızla okur
  const pk = { rate: 10, data: new Float32Array(200) };
  pk.data[1 * 10 + 2 * 10] = 0.9; // kaynakta 3. sn (in 1 + 1 sn * 2)
  const env = A.trackEnvelope(A.videoAudioTrack(tl([vclip({ speed: 2, audio: { on: true } })])), () => pk, 10, 10);
  near(env[30], 0.9, 1e-6);
});

test('susturulan görsel parça ve sessiz klip sessiz; otomasyon parçası atlanır', () => {
  const muted = { audioTracks: [], tracks: [{ id: 'v1', kind: 'clip', muted: true, clips: [vclip({ audio: { on: true } })] }] };
  assert.strictEqual(A.videoAudioTrack(muted), null);
  const auto = { tracks: [{ id: 'a', kind: 'automation', clips: [vclip({ audio: { on: true } })] }] };
  assert.strictEqual(A.videoAudioTrack(auto), null);
  const m = A.mixDescription(A.allTracks(tl([vclip({ audio: { on: true, mute: true } })])));
  assert.strictEqual(m.sources.length, 0);
});

test('video sesi kısma anahtarı: video çalarken müzik şeridi kısılır', () => {
  const pk = { rate: 50, data: new Float32Array(500).fill(0.8) };
  const t = tl([vclip({ start: 0, dur: 10, inPoint: 0, audio: { on: true } })], {
    audioTracks: [{ id: 'music', clips: [{ id: 'm', src: 'm.mp3', start: 0, dur: 10 }], duck: { key: A.VIDEO_TRACK, amount: -12, threshold: 0.2 } }],
  });
  const d = A.mixDescription(A.allTracks(t), { peaksOf: (src) => (src === 'sv-media://local/a.mp4' ? pk : null) });
  const music = d.sources.find((s) => s.clipId === 'm');
  near(A.gainAtPoints(music.points, 5), A.dbToGain(-12), 0.02);
});

test('panel, dışa aktarma ve denetçi bağlantıları', () => {
  const panel = read('src/admin/timeline-audio.js');
  assert.match(panel, /function mixTracks\(\)/);
  // Çalınan karışım video sesini de içerir; Önizleme'de Program'ın çizelgesinden (#1173)
  assert.match(panel, /function playMix\(\) \{\n\s+const c = playTl\(\);\n\s+return c && A\(\) && A\(\)\.allTracks \? A\(\)\.allTracks\(c\) : playTracks\(\);/);
  assert.match(panel, /const list = playMix\(\);/);
  assert.match(panel, /v\.audio\.playbackRate = rate/);
  assert.match(panel, /const want = s\.offset \+ local \* rate;/);
  assert.match(panel, /audio\.preservesPitch = true;/);
  assert.match(panel, /value: A\(\)\.VIDEO_TRACK, text: tr\('Video klip sesi'\)/);
  const main = read('src/main/main.js');
  assert.match(main, /A\.allTracks\(jobCfg\.timeline\)/);
  assert.match(main, /ipcMain\.handle\('timeline-audio:has-audio'/);
  assert.match(read('src/admin/admin.js'), /const all = A\.allTracks \? A\.allTracks\(sel\) : sel\.audioTracks;/);
  const insp = read('src/admin/timeline-panel.js');
  assert.match(insp, /grid\.appendChild\(p\.row\('Klip Sesi', on\)\);/);
  assert.match(insp, /Bu videoda ses akışı yok; klip sessiz kalır\./);
});

function ffmpegPath() {
  try { return require('ffmpeg-static'); } catch { return null; }
}

test('ses akışı yoklaması ve sessiz videolu karışım (ffmpeg varsa)', async (t) => {
  const ff = ffmpegPath();
  if (!ff || !fs.existsSync(ff)) { t.skip('ffmpeg yok'); return; }
  const M = require('../src/main/timeline-audio-main.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-va-'));
  try {
    const withAudio = path.join(dir, 'with.mp4');
    const noAudio = path.join(dir, 'without.mp4');
    const mk = (args) => spawnSync(ff, ['-v', 'error', '-y'].concat(args), { windowsHide: true });
    mk(['-f', 'lavfi', '-i', 'color=c=red:s=64x36:d=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', withAudio]);
    mk(['-f', 'lavfi', '-i', 'color=c=blue:s=64x36:d=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', noAudio]);
    assert.strictEqual(await M.hasAudioStream(ff, withAudio), true);
    assert.strictEqual(await M.hasAudioStream(ff, noAudio), false);
    const tracks = A.allTracks(tl([
      vclip({ id: 'a', ref: withAudio, start: 0, dur: 2, inPoint: 0, audio: { on: true } }),
      vclip({ id: 'b', ref: noAudio, start: 0, dur: 2, inPoint: 0, audio: { on: true } }),
    ]));
    const r = await M.mixdown(ff, tracks, { to: 2 });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    assert.strictEqual(r.sources, 1, 'sessiz video karışımdan çıktı');
    M.cleanup();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('video katmanı sesi: varsayılan kapalı, şema, çıkış penceresi konum bildirir, panel izler', () => {
  global.window = global.window || {};
  const D = require('../src/shared/defaults.js');
  const def = (D.defaultConfig || (global.window.SV && global.window.SV.defaultConfig))();
  assert.strictEqual(def.media.soundOn, false);
  assert.strictEqual(def.media.soundVolume, 1);
  const Schema = require('../src/shared/schema.js');
  assert.deepStrictEqual([Schema.rangeFor('media.soundVolume').min, Schema.rangeFor('media.soundVolume').max], [0, 1]);
  const vis = read('src/visualizer/visualizer.js');
  assert.match(vis, /function reportMediaTimes\(c\)/);
  assert.match(vis, /type: 'media-time', layer: String\(l\.id \|\| ''\)/);
  assert.match(vis, /reportMediaTimes\(mcfg\);/);
  const panel = read('src/admin/timeline-audio.js');
  assert.match(panel, /function layerTick\(\)/);
  assert.match(panel, /msg\.type !== 'media-time'/);
  // En küçük ekran kimliği; 1,2 sn'den eski bildirim yok sayılır; yoksa önizleme
  assert.match(panel, /now - r\.recv > 1200/);
  assert.match(panel, /window\.SVPreview\.mediaTime\(layerId\)/);
  assert.match(panel, /gain\.connect\(master\);/);
  assert.match(panel, /try \{ layerTick\(\); \}/);
  assert.match(read('src/admin/preview.js'), /function mediaTime\(layerId\)/);
  assert.match(read('src/admin/scene-panels.js'), /miniToggle\('Videonun Sesi', \(\) => m\.soundOn === true/);
});
