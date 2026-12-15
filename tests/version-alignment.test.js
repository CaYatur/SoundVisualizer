'use strict';
/* Masaüstü ve Android aynı sürüm numarasını taşır (16.12 kararı). Gradle CI'da koşmadığı
   için kural kaynaktan denetlenir. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const pkg = JSON.parse(read('package.json'));

// build.gradle.kts'teki formülün aynısı
function versionCode(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/.exec(v);
  if (!m) return null;
  const pre = m[4] ? Number(m[4]) : 99;
  return (Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3])) * 100 + pre;
}

test('sürüm X.Y.Z ya da X.Y.Z-beta.N; kilit dosyası aynı numarada', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-beta\.(?:[1-9]|[1-8]\d|9[0-8]))?$/);
  const lock = JSON.parse(read('package-lock.json'));
  assert.strictEqual(lock.version, pkg.version);
  assert.strictEqual(lock.packages[''].version, pkg.version);
});

test('Android sürüm adı ön sürüm ekini taşır; sürüm kodu beta < asıl < sonraki', () => {
  const g = read('android/app/build.gradle.kts');
  assert.ok(g.includes('(\\\\d+\\\\.\\\\d+\\\\.\\\\d+(?:-[0-9A-Za-z.]+)?)'), 'sürüm adı eki atıyor');
  assert.ok(g.includes('(a * 10000 + b * 100 + c) * 100 + (pre ?: 99)'));
  assert.match(g, /versionName = appVersion/);
  assert.strictEqual(versionCode('4.0.2-beta.1'), 4000201);
  assert.strictEqual(versionCode('4.0.2'), 4000299);
  assert.ok(versionCode('4.0.2-beta.1') > 40001, 'eski biçimdeki 4.0.1 kodundan büyük olmalı');
  assert.ok(versionCode('4.0.2') > versionCode('4.0.2-beta.98'));
  assert.ok(versionCode('4.0.3-beta.1') > versionCode('4.0.2'));
  assert.ok(versionCode(pkg.version) > 40001);
});

test('telefonun güncelleme denetimi ön sürümü masaüstüyle aynı sıralar', () => {
  const k = read('android/app/src/main/java/com/cayadev/visualizer/update/AppUpdate.kt');
  assert.match(k, /const val FINAL = Int\.MAX_VALUE/);
  assert.match(k, /for \(i in 0 until 4\)/);
  const { compareVersions } = require('../src/main/updater.js');
  assert.ok(compareVersions('4.0.2', '4.0.2-beta.1') > 0);
  assert.ok(compareVersions('4.0.2-beta.1', '4.0.1') > 0);
});
