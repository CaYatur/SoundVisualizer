'use strict';
/* Yarım kalan yazım eski dosyayı bozmaz (kitaplık dizini, preset, ayarlar). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeFileSafe } = require('../src/main/safe-write.js');

function inDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-safe-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const boom = (code) => { throw Object.assign(new Error(code), { code }); };

test('yeni dosya yazılır, var olan değişir, geçici dosya kalmaz', () => inDir((dir) => {
  const f = path.join(dir, 'a.json');
  writeFileSafe(f, 'bir', { flush: true });
  writeFileSafe(f, 'iki');
  assert.strictEqual(fs.readFileSync(f, 'utf8'), 'iki');
  assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
}));

test('disk dolarsa eski içerik durur ve hata duyulur', () => inDir((dir) => {
  const f = path.join(dir, 'a.json');
  fs.writeFileSync(f, 'eski');
  // Yarısını yazıp dolan disk
  const F = Object.assign({}, fs, { writeFileSync: (p, d) => { fs.writeFileSync(p, String(d).slice(0, 2)); boom('ENOSPC'); } });
  assert.throws(() => writeFileSafe(f, 'yepyeni', { fs: F }), /ENOSPC/);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), 'eski');
  assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
}));

test('yeniden adlandırma kilide takılırsa doğrudan yazılır', () => inDir((dir) => {
  const f = path.join(dir, 'a.json');
  fs.writeFileSync(f, 'eski');
  writeFileSafe(f, 'yeni', { fs: Object.assign({}, fs, { renameSync: () => boom('EPERM') }) });
  assert.strictEqual(fs.readFileSync(f, 'utf8'), 'yeni');
  assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
}));

test('sembolik bağ bağ olarak kalır', (t) => inDir((dir) => {
  const real = path.join(dir, 'gercek.json');
  const link = path.join(dir, 'bag.json');
  fs.writeFileSync(real, 'eski');
  try { fs.symlinkSync(real, link); } catch { t.skip('bağ kurma izni yok'); return; }
  writeFileSafe(link, 'yeni');
  assert.ok(fs.lstatSync(link).isSymbolicLink());
  assert.strictEqual(fs.readFileSync(real, 'utf8'), 'yeni');
}));

test('kitaplıklar, presetler ve ayarlar bu yolu kullanır', () => {
  const read = (n) => fs.readFileSync(path.join(__dirname, '..', 'src', 'main', n), 'utf8');
  for (const n of ['logo-library.js', 'lyrics-library.js']) assert.match(read(n), /writeFileSafe\(manifestPath\(dir\)/, n);
  assert.match(read('presets-store.js'), /writeFileSafe\(r\.file, r\.json/);
  assert.match(read('settings-store.js'), /writeFileSafe\(file, texts\[name\], \{ fs: F \}\)/);
});
