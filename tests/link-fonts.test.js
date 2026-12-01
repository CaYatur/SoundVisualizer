'use strict';
/* PC'den telefona yazı tipi (#1176; src/main/link-fonts.js, docs/PHONE-LINK.md "Fonts").
   Telefon kitaplık yazı tipini bilmiyordu, metin yedek aileyle çiziliyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createLinkFonts, CHUNK_MAX } = require('../src/main/link-fonts.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const FACES = [
  { id: 'font_a', name: 'Inter-Regular.ttf', mime: 'font/ttf', family: 'Inter', style: 'Regular', weight: 400, weightMin: 400, weightMax: 400, size: 600000 },
  { id: 'font_b', name: 'Inter-Bold.woff2', mime: 'font/woff2', family: 'Inter', style: 'Bold', weight: 700, size: 10 },
  { id: 'font_v', family: 'Roboto Flex', weight: 400, weightMin: 100, weightMax: 1000, variable: true, italic: false, source: 'package', axes: [{ tag: 'wght', min: 100, def: 400, max: 1000 }, { tag: 'wdth', min: 25, def: 100, max: 151 }, { tag: '<bad>', min: 0, max: 1 }] },
  { id: '../evil', family: 'X' },
  { id: 'font_a', family: 'Dup' },
];

test('font.list: yalnız yüz bilgisi, yol yok; geçersiz ve yinelenen kimlik atlanır', () => {
  const api = createLinkFonts({ faces: () => FACES });
  const { items } = api.list();
  assert.deepStrictEqual(items.map((f) => f.id), ['font_a', 'font_b', 'font_v']);
  assert.strictEqual(items[0].ext, '.ttf');
  assert.strictEqual(items[1].ext, '.woff2');
  assert.strictEqual(items[1].weightMin, 700, 'aralık yoksa kalınlığın kendisi');
  assert.strictEqual(items[2].variable, true);
  assert.strictEqual(items[2].weightMax, 1000);
  // Eksenler (genişlik dahil) gider; bozuk etiket atlanır
  assert.deepStrictEqual(items[2].axes.map((a) => a.tag + ':' + a.min + '-' + a.max), ['wght:100-1000', 'wdth:25-151']);
  assert.deepStrictEqual(items[0].axes, []);
  for (const f of items) assert.ok(!('file' in f) && !('source' in f), 'yol ya da kaynak gönderilmez');
});

test('font.fetch: 256 KB parçalar, birleşince dosyanın aynısı; dosya parça başına bir kez okunur', async () => {
  const buf = Buffer.alloc(CHUNK_MAX * 2 + 1234);
  for (let i = 0; i < buf.length; i++) buf[i] = (i * 31) & 255;
  let reads = 0;
  const api = createLinkFonts({ faces: () => FACES, bytes: async (id) => { reads++; return id === 'font_a' ? { buf, mime: 'font/ttf' } : null; } });
  const parts = [];
  let at = 0;
  for (;;) {
    const r = await api.fetch({ id: 'font_a', at });
    assert.strictEqual(r.size, buf.length);
    assert.strictEqual(r.at, at);
    assert.strictEqual(r.ext, '.ttf');
    const b = Buffer.from(r.data, 'base64');
    assert.ok(b.length <= CHUNK_MAX);
    parts.push(b);
    at += b.length;
    if (r.done) break;
  }
  assert.ok(Buffer.concat(parts).equals(buf));
  assert.strictEqual(reads, 1, 'parça başına yeniden okunmuyor');
});

test('font.fetch: listede olmayan kimlik, yol ve bozuk konum reddedilir', async () => {
  const api = createLinkFonts({ faces: () => FACES, bytes: async () => ({ buf: Buffer.from('abc') }) });
  await assert.rejects(api.fetch({ id: '../evil' }), { code: 'bad-args' });
  await assert.rejects(api.fetch({ id: 'font_zz' }), { code: 'no-file' });
  await assert.rejects(api.fetch({ id: 'font_a', at: 99 }), { code: 'bad-args' });
  const none = createLinkFonts({ faces: () => FACES, bytes: async () => null });
  await assert.rejects(none.fetch({ id: 'font_a' }), { code: 'no-file' });
});

test('bağlantı: işlemler izleme düzeyinde, ana süreçte bağlı ve belgede', () => {
  const link = read('src/main/phone-link.js');
  assert.match(link, /'font\.list': 'view', 'font\.fetch': 'view'/);
  const main = read('src/main/main.js');
  assert.match(main, /'font\.list': \(\) => linkFontsApi\(\)\.list\(\)/);
  assert.match(main, /'font\.fetch': \(args\) => linkFontsApi\(\)\.fetch\(args\)/);
  assert.match(main, /createLinkFonts\(\{ faces: \(\) => fontFacesForShow\(\), bytes: \(id\) => fontBytesForShow\(id\) \}\)/);
  const doc = read('docs/PHONE-LINK.md');
  assert.match(doc, /`font\.list`/);
  assert.match(doc, /`font\.fetch`/);
  assert.match(doc, /## Fonts/);
});
