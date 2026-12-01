/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ KİTAPLIĞI (#1176): içe aktarma denetimi (imza, kopya), yüz
   bilgisiyle liste, sistem klasörleri, sistem taraması ve önbelleği,
   kullanılan kimlikler; sayfalara bağlantı (CSP, betikler, dışa aktarıcı
   beklemesi, seçici). Yazı tipi dosyası depoya girmez: baytlar üretilir. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const F = require('../src/main/font-library.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const be16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v); return b; };
const be32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
const utf16 = (s) => { const b = Buffer.alloc(s.length * 2); for (let i = 0; i < s.length; i++) b.writeUInt16BE(s.charCodeAt(i), i * 2); return b; };
function ttf(family, style, weight) {
  const names = [[1, family], [2, style], [4, family + ' ' + style]];
  const strs = names.map((n) => utf16(n[1]));
  let off = 0;
  const recs = [];
  names.forEach((n, i) => { recs.push(be16(3), be16(1), be16(0x409), be16(n[0]), be16(strs[i].length), be16(off)); off += strs[i].length; });
  const name = Buffer.concat([be16(0), be16(names.length), be16(6 + names.length * 12), ...recs, ...strs]);
  const os2 = Buffer.alloc(78);
  os2.writeUInt16BE(weight, 4);
  const tables = [['OS/2', os2], ['name', name]];
  let at = 12 + tables.length * 16;
  const dir = [];
  const data = [];
  for (const [t, body] of tables) {
    const pad = Buffer.alloc((4 - (body.length % 4)) % 4);
    dir.push(Buffer.from(t, 'latin1'), be32(0), be32(at), be32(body.length));
    data.push(body, pad);
    at += body.length + pad.length;
  }
  return Buffer.concat([be32(0x00010000), be16(tables.length), be16(0), be16(0), be16(0), ...dir, ...data]);
}
function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'sv-font-')); }

test('içe aktarma: geçerli yazı tipi eklenir, aynı dosya ikinci kez eklenmez, yazı tipi olmayan reddedilir', async () => {
  const dir = tmp();
  try {
    const lib = path.join(dir, 'font-library');
    const src = path.join(dir, 'Marka-Bold.ttf');
    fs.writeFileSync(src, ttf('Marka Sans', 'Bold', 700));
    const r = await F.importFileAsync(lib, src, 'Marka-Bold.ttf');
    assert.strictEqual(r.ok, true);
    assert.ok(/^font_/.test(r.item.id));
    const again = await F.importFileAsync(lib, src, 'Marka-Bold.ttf');
    assert.strictEqual(again.error, 'DUPLICATE');
    // Uzantı yazı tipi, içerik değil
    const fake = path.join(dir, 'sahte.ttf');
    fs.writeFileSync(fake, 'not a font at all, just text');
    assert.strictEqual((await F.importFileAsync(lib, fake, 'sahte.ttf')).error, 'TYPE');
    // Desteklenmeyen uzantı
    const exe = path.join(dir, 'x.exe');
    fs.writeFileSync(exe, ttf('X', 'Regular', 400));
    assert.strictEqual((await F.importFileAsync(lib, exe, 'x.exe')).error, 'TYPE');
    const list = F.listFonts(lib);
    assert.strictEqual(list.length, 1);
    assert.deepStrictEqual(
      { family: list[0].family, style: list[0].style, weight: list[0].weight, mime: list[0].mime, source: list[0].source },
      { family: 'Marka Sans', style: 'Bold', weight: 700, mime: 'font/ttf', source: 'library' });
    // Ad tablosu okunamayan yazı tipi dosya adıyla listelenir (silme ve yedek çalışsın)
    const info = F.fileInfo(lib, r.item.id);
    assert.ok(info && fs.existsSync(info.file));
    F.remove(lib, r.item.id);
    assert.deepStrictEqual(F.listFonts(lib), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sistem klasörleri: her işletim sistemi için yalnız okunacak yollar', () => {
  const w = F.systemFontDirs('win32', { WINDIR: 'C:\\Windows', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' }, 'C:\\Users\\a');
  assert.deepStrictEqual(w, ['C:\\Windows\\Fonts', 'C:\\Users\\a\\AppData\\Local\\Microsoft\\Windows\\Fonts']);
  const m = F.systemFontDirs('darwin', {}, '/Users/a');
  assert.ok(m.indexOf('/Library/Fonts') >= 0 && m.indexOf('/Users/a/Library/Fonts') >= 0);
  const l = F.systemFontDirs('linux', { XDG_DATA_HOME: '/home/a/.data' }, '/home/a');
  assert.ok(l.indexOf('/usr/share/fonts') >= 0 && l.indexOf('/home/a/.local/share/fonts') >= 0 && l.indexOf('/home/a/.data/fonts') >= 0);
});

test('sistem taraması: alt klasörler okunur, bozuk dosya atlanır, önbellek ikinci taramada kullanılır', async () => {
  const dir = tmp();
  try {
    const fonts = path.join(dir, 'Fonts');
    fs.mkdirSync(path.join(fonts, 'alt'), { recursive: true });
    fs.writeFileSync(path.join(fonts, 'a.ttf'), ttf('Alfa', 'Regular', 400));
    fs.writeFileSync(path.join(fonts, 'alt', 'b.otf'), ttf('Beta', 'Light', 300));
    fs.writeFileSync(path.join(fonts, 'bozuk.ttf'), 'xx');
    fs.writeFileSync(path.join(fonts, 'not.txt'), 'yok');
    const cachePath = path.join(dir, 'system-fonts.json');
    F._resetSystemCache();
    const r = await F.scanSystemFonts({ dirs: [fonts, path.join(dir, 'olmayan')], cachePath, refresh: true });
    assert.strictEqual(r.files, 3);
    assert.deepStrictEqual(r.faces.map((f) => f.family + ':' + f.weight).sort(), ['Alfa:400', 'Beta:300']);
    assert.ok(r.faces.every((f) => f.source === 'system'));
    const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    assert.strictEqual(Object.keys(cache.files).length, 3);
    // v2: gömme izni (fsType) önbellekte; yol yalnız ana süreçteki sonuçta (telefona gönderilecek dosya için)
    assert.strictEqual(cache.v, 2);
    assert.ok(r.faces.every((f) => typeof f.fsType === 'number' && path.isAbsolute(f.file)));
    // Eski (v1) önbellek okunmaz: içinde işaretli yüz olsa da dosya yeniden okunur
    fs.writeFileSync(cachePath, JSON.stringify({ v: 1, files: Object.fromEntries(Object.entries(cache.files).map(([k, v]) => [k, { k: v.k, f: [{ family: 'Eski' }] }])) }));
    F._resetSystemCache();
    const r1 = await F.scanSystemFonts({ dirs: [fonts], cachePath });
    assert.ok(!r1.faces.some((f) => f.family === 'Eski'));
    // Önbellekte işaretli dosya: içerik okunmadan önbellekteki yüz gelir
    const key = Object.keys(cache.files).find((k) => k.endsWith('a.ttf'));
    cache.files[key].f = [{ family: 'Önbellekten', style: 'Regular', weight: 400, weightMin: 400, weightMax: 400, italic: false, variable: false }];
    fs.writeFileSync(cachePath, JSON.stringify(cache));
    F._resetSystemCache();
    const r2 = await F.scanSystemFonts({ dirs: [fonts], cachePath });
    assert.ok(r2.faces.some((f) => f.family === 'Önbellekten'));
    // Bellekte: aynı sonuç, yeniden tarama yok
    assert.strictEqual(await F.scanSystemFonts({ dirs: [fonts], cachePath }), r2);
  } finally {
    F._resetSystemCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('kullanılan yazı tipi kimlikleri: metin, Çalan Parça, katmanlar, sahneler', () => {
  const cfg = {
    text: { font: '"A", sans-serif', fontId: 'font_a' },
    layers: [{ settings: { nowplaying: { fontId: 'font_b' } } }, { settings: { text: { fontId: '' } } }],
    scenes: [{ data: { text: { fontId: 'font_c' } } }],
  };
  cfg.self = cfg;
  assert.deepStrictEqual(Array.from(F.usedFontIds(cfg)).sort(), ['font_a', 'font_b', 'font_c']);
});

test('sayfalara bağlantı: CSP, betik sırası, dışa aktarıcı ilk kareyi bekler, seçici panelde', () => {
  for (const p of ['src/visualizer/index.html', 'src/exporter/index.html', 'src/admin/index.html']) {
    const h = read(p);
    assert.ok(/font-src 'self' sv-font:/.test(h) && /connect-src [^;]*sv-font:/.test(h), p + ' CSP');
    const a = h.indexOf('../shared/font-meta.js');
    const b = h.indexOf('../shared/font-runtime.js');
    assert.ok(a > 0 && b > a, p + ' betik sırası');
  }
  assert.ok(/SVFontRuntime\.ensure\(cfg, 8000\)/.test(read('src/exporter/exporter.js')));
  assert.ok(/SVFontRuntime\.sync\(cfg\)/.test(read('src/visualizer/visualizer.js')));
  assert.ok(/SVFontRuntime\.sync\(cfg\)/.test(read('src/admin/admin.js')));
  const main = read('src/main/main.js');
  assert.ok(/scheme: 'sv-font'/.test(main) && /protocol\.handle\('sv-font'/.test(main));
  assert.ok(/key: 'fonts', dir: fontLibDir\(\)/.test(main), 'tam yedek yazı tiplerini taşır');
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('font-picker.js') > 0 && html.indexOf('font-picker.js') < html.indexOf('scene-panels.js'));
  const sp = read('src/admin/scene-panels.js');
  assert.ok((sp.match(/fontCtl\('Yazı Tipi'/g) || []).length === 2, 'Metin ve Çalan Parça seçicisi');
});
