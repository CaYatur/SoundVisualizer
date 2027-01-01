'use strict';
/* Yarım kalan yazım eski dosyayı bozmaz (kitaplık dizini, preset, ayarlar). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { writeFileSafe } = require('../src/main/safe-write.js');

function inDir(fn) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sv-safe-')));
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

test('kilitli dosyaya doğrudan yazım yarıda kalırsa eski içerik döner; dönemezse geçici dosya durur', () => inDir((dir) => {
  const f = path.join(dir, 'a.json');
  fs.writeFileSync(f, 'eski');
  let broken = false;
  const F = (stay) => Object.assign({}, fs, {
    renameSync: () => boom('EPERM'),
    writeFileSync: (p, d, o) => {
      if (p !== f || (broken && !stay)) return fs.writeFileSync(p, d, o);
      broken = true;
      fs.writeFileSync(p, String(d).slice(0, 2));
      return boom('ENOSPC');
    },
  });
  assert.throws(() => writeFileSafe(f, 'yepyeni', { fs: F(false) }), /ENOSPC/);
  assert.strictEqual(fs.readFileSync(f, 'utf8'), 'eski');
  assert.deepStrictEqual(fs.readdirSync(dir), ['a.json']);
  assert.throws(() => writeFileSafe(f, 'yepyeni', { fs: F(true) }), /ENOSPC/);
  const left = fs.readdirSync(dir).filter((n) => n !== 'a.json');
  assert.strictEqual(left.length, 1);
  assert.strictEqual(fs.readFileSync(path.join(dir, left[0]), 'utf8'), 'yepyeni');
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

test('bozuk kitaplık dizini üstüne yazılmadan yanına kopyalanır', () => inDir((dir) => {
  const lib = require('../src/main/lyrics-library.js');
  const man = path.join(dir, 'manifest.json');
  assert.deepStrictEqual(lib.loadManifest(dir).items, []);
  assert.deepStrictEqual(fs.readdirSync(dir), [], 'dosya yokken kopya yok');
  fs.writeFileSync(man, '{"items":[{"id":"a"}');
  lib.loadManifest(dir);
  fs.writeFileSync(man, '{"items":[');
  lib.loadManifest(dir);
  assert.strictEqual(fs.readFileSync(man + '.broken', 'utf8'), '{"items":[{"id":"a"}');
}));

test('canlı kaydın MP4 ve GIF dönüşümü yan dosyaya yapılır', () => {
  const M = fs.readFileSync(path.join(__dirname, '..', 'src/main/main.js'), 'utf8').replace(/\r\n/g, '\n');
  const fn = /async function saveRecording\([^)]*\) \{[\s\S]*?\n\}/.exec(M)[0];
  assert.match(fn, /const out = exportFormats\.partialPath\(r\.filePath\);/);
  assert.ok(!/faststart', r\.filePath|bayer_scale=3', r\.filePath/.test(fn));
  assert.match(fn, /fs\.renameSync\(out, r\.filePath\)/);
});
