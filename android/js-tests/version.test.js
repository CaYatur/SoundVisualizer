/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ANDROID SÜRÜMÜ (PLAN K9; 02.12 kararı): masaüstüyle AYNI numara ve AYNI Release.
   Sürüm kökteki package.json'dan; APK masaüstü dosyalarıyla aynı adlandırmayla eklenir,
   "Latest" işaretine dokunulmaz. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..', '..');
const R = require('../tools/release-apk.js');

test('sürüm tek yerden: package.json, gradle versionCode ondan', () => {
  const v = R.appVersion(root);
  assert.match(v, /^\d+\.\d+\.\d+$/);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(String(pkg.version).startsWith(v));
  const gradle = fs.readFileSync(path.join(root, 'android/app/build.gradle.kts'), 'utf8');
  assert.ok(gradle.includes('File(repoRoot, "package.json")'), 'gradle sürümü package.json\'dan okur');
  assert.ok(gradle.includes('versionCode = appVersionCode') && gradle.includes('versionName = appVersion'));
  assert.ok(/a \* 10000 \+ b \* 100 \+ c/.test(gradle));
  assert.ok(gradle.includes('versionNameSuffix = "-dev"'));
  assert.ok(!fs.existsSync(path.join(root, 'android/version.properties')), 'ayrı sürüm dosyası yok');
});

test('etiket masaüstüyle aynı: vX.Y.Z ve package.json sürümü', () => {
  assert.strictEqual(R.checkTag('v1.2.3', '1.2.3').ok, true);
  assert.strictEqual(R.checkTag('android-v1.2.3', '1.2.3').ok, false);
  assert.strictEqual(R.checkTag('v1.2.4', '1.2.3').ok, false);
  assert.strictEqual(R.checkTag('v1.2', '1.2').ok, false);
  assert.strictEqual(R.assetName('4.1.0'), 'CAYADEV-Visualizer-4.1.0-android.apk');
});

test('masaüstünün yayın betiği Android etiketini reddeder ve APK yolunu söyler', () => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts/release-assets.js'), 'android-v1.0.0', '--check'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /android\/tools\/release-apk\.js v\d/);
});

test('masaüstü denetimi APK dosyasını beklenmeyen dosya saymaz, etiketini aynı biçimde bekler', () => {
  const src = fs.readFileSync(path.join(root, 'scripts/release-assets.js'), 'utf8');
  assert.ok(src.includes('ANDROID_ASSETS') && src.includes("'-android.apk'") && src.includes("'Android — APK'"));
  const apk = fs.readFileSync(path.join(root, 'android/tools/release-apk.js'), 'utf8');
  assert.ok(apk.includes("' (Android — APK)'") && apk.includes("'.sha256 (Android — SHA-256)'"));
});

test('APK betiği Release açmaz, Latest\'e dokunmaz, geliştirme imzasını reddeder', () => {
  const src = fs.readFileSync(path.join(root, 'android/tools/release-apk.js'), 'utf8');
  assert.ok(!/release', 'create'/.test(src), 'Release açmak ayrı onay');
  assert.ok(!src.includes("'--latest=false'"), 'APK masaüstüyle aynı sürümde: Latest değişmez');
  assert.ok(src.includes('CN=Android Debug'), 'geliştirme imzalı APK yayımlanmaz');
});
