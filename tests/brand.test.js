'use strict';
/* Görünen ürün adı ve paket kimliği (#1289). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const B = require('../src/shared/brand.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('texture share: the exact old default moves to the new name', () => {
  const cfg = { textureShare: { enabled: true, name: 'CAYADEV Visualizer', width: 1280 } };
  assert.strictEqual(B.migrateTextureShareName(cfg), true);
  assert.strictEqual(cfg.textureShare.name, 'CaYaDev SoundVisualizer');
  assert.strictEqual(cfg.textureShare.width, 1280);
  assert.strictEqual(cfg.textureShare.enabled, true);
});

test('texture share: any other stored name is left alone', () => {
  for (const name of ['My Show', 'CAYADEV Visualizer 2', 'cayadev visualizer', ' CAYADEV Visualizer', '', 'CaYaDev SoundVisualizer']) {
    const cfg = { textureShare: { name } };
    assert.strictEqual(B.migrateTextureShareName(cfg), false, name);
    assert.strictEqual(cfg.textureShare.name, name);
  }
  assert.strictEqual(B.migrateTextureShareName({}), false);
  assert.strictEqual(B.migrateTextureShareName(null), false);
  assert.strictEqual(B.migrateTextureShareName({ textureShare: 'x' }), false);
});

test('texture share: the default and the load path use the new name', () => {
  assert.match(read('src/shared/defaults.js'), /name: 'CaYaDev SoundVisualizer', \/\/ alıcıda görünecek kaynak adı/);
  assert.match(read('src/main/texture-share.js'), /const DEFAULTS = \{ name: 'CaYaDev SoundVisualizer'/);
  const main = read('src/main/main.js');
  const fn = main.slice(main.indexOf('function migrateLoaded'), main.indexOf('function loadSettings'));
  assert.match(fn, /require\('\.\.\/shared\/brand'\)\.migrateTextureShareName\(cfg\)/);
});

test('packaging identity keeps the old name (user data, .app, disk, release files)', () => {
  const pkg = JSON.parse(read('package.json'));
  const b = pkg.build;
  assert.strictEqual(b.productName, 'CAYADEV Visualizer');
  assert.strictEqual(b.dmg.title, 'CAYADEV Visualizer');
  assert.match(b.nsis.artifactName, /^CAYADEV-Visualizer-\$\{version\}-windows-setup\.exe$/);
  assert.match(b.portable.artifactName, /^CAYADEV-Visualizer-\$\{version\}-windows-portable\.exe$/);
  assert.match(b.dmg.artifactName, /^CAYADEV-Visualizer-\$\{version\}-macos-/);
  assert.match(b.deb.artifactName, /^CAYADEV-Visualizer-\$\{version\}-linux-/);
  assert.match(b.appImage.artifactName, /^CAYADEV-Visualizer-\$\{version\}-linux-/);
  assert.match(read('scripts/prepare-identity.js'), /Executable="CAYADEV Visualizer\.exe"/);
  // Mikrofon izni yeni adı söyler
  assert.match(b.mac.extendInfo.NSMicrophoneUsageDescription, /^CaYaDev SoundVisualizer /);
});

test('no user-visible source still shows the old all-caps name', () => {
  const files = [
    'src/shared/i18n.js', 'src/admin/admin.js', 'src/admin/texture-panel.js', 'src/shared/defaults.js',
    'src/main/texture-share.js', 'src/web/remote.html', 'src/web/overlay.html', 'src/web/overlay-diag.js',
    'src/web/remote-manifest.json', 'src/main/stream-server.js', 'src/shared/presets.js', 'src/main/openrgb.js',
    'src/shared/app-audio-linux.js',
  ];
  for (const f of files) assert.doesNotMatch(read(f), /CAYADEV Visualizer/, f);
  // main.js: yalnız göç notu ve eski kısayol adı değil, görünen metinler
  const main = read('src/main/main.js');
  assert.doesNotMatch(main, /trUi\('CAYADEV Visualizer|title: 'CAYADEV Visualizer|generator: 'CAYADEV Visualizer/);
});
