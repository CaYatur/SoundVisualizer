/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Telefonda ilk açılış karşılaması ve kısa tur (#1118). Kural masaüstüyle ortak
   (src/shared/onboarding.js, tests/first-run-ux.test.js); burada telefona özgü bağlar. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const OB = require(path.join(root, 'src/shared/onboarding.js'));

test('telefon kendi anahtarını kullanıyor: bilgisayar yedeği karşılamayı kapatmıyor', () => {
  const pcDone = { onboarding: { welcome: 'done', tour: 'done' } };
  assert.strictEqual(OB.decide(pcDone, { key: OB.KEY_MOBILE, existing: false }).show, true);
  assert.strictEqual(OB.decide(pcDone, { key: OB.KEY_MOBILE, existing: true }).show, false, 'güncelleme alan telefon sessiz');
  const src = read('src/mobile/shell-onboarding.js');
  assert.match(src, /const KEY = 'onboardingMobile';/);
});

test('durum telefonun kendi ayarına yazılıyor, hedef PC iken de', () => {
  const host = read('src/mobile/android-host.js');
  assert.match(host, /patchLocal: \(p\) => patchConfig\(p\),/);
  assert.match(host, /firstRun: \(\) => \(profile\.state\.loaded && !profile\.state\.readError \? !!\(profile\.state\.fresh && !profile\.state\.broken\) : null\),/);
  const src = read('src/mobile/shell-onboarding.js');
  assert.match(src, /A\(\)\.config\.local\(\)/);
  assert.doesNotMatch(src.replace(/A\(\)\.config\.patchLocal \? A\(\)\.config\.patchLocal\(p\) : A\(\)\.config\.patch\(p\)/, ''), /config\.patch\(/, 'PC\'ye yazan yol kullanılmıyor');
});

test('geri tuşu karşılamayı ve turu kapatıyor (kabuğun pencere yığını)', () => {
  const shell = read('src/mobile/shell.js');
  assert.match(shell, /function overlay\(node, onCancel\) \{/);
  assert.match(shell, /overlay: \(node, onCancel\) => overlay\(node, onCancel\),/);
  const src = read('src/mobile/shell-onboarding.js');
  assert.match(src, /welcomeClose = S\.overlay\(node, \(\) => \{ welcomeClose = null; setState\(\{ welcome: 'skipped', tour: 'skipped' \}\); \}\);/);
  assert.match(src, /tour\.close = S\.overlay\(node, \(\) => finish\('skipped', true\)\);/);
  // Tur dokunmayı engellemez
  assert.match(read('src/mobile/shell.css'), /\.dialog-scrim\.onb-tour \{[^}]*pointer-events: none;/);
});

test('tur gerçek denetimleri gösteriyor; son adım PC\'ye Bağlan', () => {
  const src = read('src/mobile/shell-onboarding.js');
  for (const s of ['.scene-card', '[data-tab="layers"]', '[data-tab="library"]', '[data-tour="timeline"]', '[data-tour="pclink"]', '.target-chip']) assert.ok(src.includes(s), s);
  assert.match(read('src/mobile/shell.js'), /'data-tour': 'timeline'/);
  assert.match(read('src/mobile/shell-settings.js'), /tourMark\(navRow\('monitor', 'PC\\'ye Bağlan'/);
});

test('uygulama ortak kuralı ve kabuk modülünü PC bağlantısından sonra yüklüyor', () => {
  const kt = read('android/app/src/main/java/com/cayadev/visualizer/web/WebShell.kt');
  const a = kt.indexOf('"web/src/mobile/shell-pclink.js"');
  const b = kt.indexOf('"web/src/shared/onboarding.js"');
  const c = kt.indexOf('"web/src/mobile/shell-onboarding.js"');
  assert.ok(a > 0 && b > a && c > b, [a, b, c].join(','));
});

test('karşılamadan sonra PC ile bağlanma sorusu; evet PC\'ye Bağlan sayfasını açar', () => {
  const src = read('src/mobile/shell-onboarding.js');
  assert.match(src, /const linkPage = !TV && !pcLinked\(\) && window\.SVShellPcLink \? await askPc\(\) : false;/);
  assert.match(src, /S\.openPage\(window\.SVShellPcLink\.page\(\)\);/);
  // Geri tuşu "Şimdi değil" ile aynı
  assert.match(src, /close = S\.overlay\(node, \(\) => \{ close = null; resolve\(false\); \}\);/);
  const I = read('src/shared/i18n.js');
  for (const k of ['Bilgisayarla bağlamak ister misiniz?', 'Şimdi değil', 'Evet, bağla']) assert.ok(I.includes("'" + k + "':"), k);
});
