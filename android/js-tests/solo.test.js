/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const S = require('../../src/mobile/solo.js');
const read = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');

const cam = { id: 'k', kind: 'media', settings: { media: { source: 'webcam' } } };
const file = { id: 'v', kind: 'media', settings: { media: { source: 'file', file: 'a.mp4' } } };
const cfg = () => ({
  isBlackout: true, timeline: { enabled: true, clips: 3 }, autovj: { enabled: true }, visualizer: { type: 'bars' }, layers: [{ id: 'a', kind: 'visualizer' }, cam],
  scenes: [{ id: 's1', name: 'x', data: { visualizer: { type: 'wave' }, layers: [cam, { id: 'b', kind: 'background' }] } }], power: { idle: { dream: { scene: 's1' }, wall: { scene: 'silinmis', fps: 15 } } },
});

test('tek başına sahne: karartma, çizelge ve kamera yok; kayıtlı ayar değişmiyor', () => {
  const c = cfg();
  const v = S.view(c, 'wall', ['visualizer', 'layers'], {});
  assert.strictEqual(v.isBlackout, false);
  assert.strictEqual(v.timeline.enabled, false);
  assert.strictEqual(v.autovj.enabled, false);
  assert.deepStrictEqual(v.layers.map((l) => l.id), ['a']); // silinmiş sahne: uygulamadaki son hâl
  assert.deepStrictEqual(c, cfg());
});

test('kamera süzgeci gerçek kaynak adına bakar; video katmanı kalır', () => {
  const src = /source: '(\w+)', \/\/ 'webcam' \| 'file'/.exec(read('src/shared/defaults.js'))[1];
  assert.strictEqual(src, cam.settings.media.source);
  const v = S.view({ layers: [cam, file, { id: 'x', kind: 'media', settings: {} }], media: { enabled: true, source: src } }, 'wall', [], {});
  assert.deepStrictEqual(v.layers.map((l) => l.id), ['v']);
  assert.strictEqual(v.media.enabled, false);
});

test('seçilen sahne: sahnede olmayan anahtar varsayılandan gelir', () => {
  const v = S.view(cfg(), 'dream', ['visualizer', 'layers', 'text'], { text: { on: 0 } });
  assert.strictEqual(v.visualizer.type, 'wave');
  assert.deepStrictEqual(v.layers.map((l) => l.id), ['b']);
  assert.deepStrictEqual(v.text, { on: 0 });
  assert.strictEqual(v._activeSceneId, 's1');
});

test('seçenekler eksikleri varsayılanla tamamlar', () => {
  assert.strictEqual(S.options({}, 'wall').fps, 20);
  assert.deepStrictEqual([S.options(cfg(), 'wall').fps, S.options(cfg(), 'wall').sound], [15, true]);
});

test('saat dilin biçiminde, AM/PM yazısı olmadan', () => {
  const d = new Date(2026, 0, 1, 19, 5);
  assert.strictEqual(S.clock(d, 'tr'), '19:05');
  assert.strictEqual(S.clock(d, 'en-US'), '7:05');
});

test('uygulama kapalıyken: hizmetler yalnız sisteme açık, sayfa yazamaz, bağlantı ve yakalama başlamaz', () => {
  const m = read('android/app/src/main/AndroidManifest.xml');
  for (const [n, p] of [['SceneDream', 'BIND_DREAM_SERVICE'], ['SceneWallpaper', 'BIND_WALLPAPER']]) {
    const b = m.split('<service').find((x) => x.includes('.idle.' + n)).split('</service>')[0];
    assert.ok(b.includes('android:permission="android.permission.' + p + '"'), n);
  }
  const J = 'android/app/src/main/java/com/cayadev/visualizer/';
  const s = read(J + 'idle/SoloStage.kt');
  assert.match(s, /OWN = setOf\("storeRead", "nowPlayingStatus", "playerPosition"\)/);
  assert.ok(!/PcLink|AudioService|storeWrite/.test(s));
  // Uygulama sonra açılınca dinleyiciler yine kurulur: depo ve dinleyiciler ayrı korunuyor
  const e = read(J + 'EngineHost.kt');
  assert.match(e, /if \(!watched\) \{ watched = true; watchApp\(app\) \}/);
});
