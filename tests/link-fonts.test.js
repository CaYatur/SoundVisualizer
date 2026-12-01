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

test('font.list: yalnız yüz bilgisi, yol yok; geçersiz ve yinelenen kimlik atlanır', async () => {
  const api = createLinkFonts({ faces: () => FACES });
  const { items } = await api.list();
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
  assert.match(main, /'font\.list': \(args\) => linkFontsApi\(\)\.list\(args\)/);
  assert.match(main, /'font\.fetch': \(args\) => linkFontsApi\(\)\.fetch\(args\)/);
  assert.match(main, /faces: \(\) => fontFacesForShow\(\),\s+bytes: \(id\) => fontBytesForShow\(id\),\s+system: async \(\) => \(await fontLibrary\.scanSystemFonts\(\{ cachePath: FONT_SCAN_CACHE \}\)\)\.faces/);
  // Sistem taramasının dosya yolu arayüze gitmez
  assert.match(main, /'font-sys:list'[\s\S]{0,300}delete o\.file/);
  const doc = read('docs/PHONE-LINK.md');
  assert.match(doc, /`font\.list`/);
  assert.match(doc, /`font\.fetch`/);
  assert.match(doc, /## Fonts/);
});

/* PC'ye KURULU yazı tipi (kimliksiz, yalnız CSS ailesi): telefon aileyle ister. Kullanıcıda
   "CaYa Font" Windows'a kuruluydu, metinde seçiliydi; telefon adı gösteriyor ama çizemiyordu. */
test('font.list { families }: kurulu yüzler eklenir; kısıtlı, koleksiyon ve kitaplıktaki aile eklenmez', async () => {
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-linkfonts-'));
  try {
    const mk = (n, len) => { const f = path.join(dir, n); fs.writeFileSync(f, Buffer.alloc(len, 7)); return f; };
    const caya = mk('CaYa-Font.otf', CHUNK_MAX + 10);
    const cayaB = mk('CaYa-Font-Bold.ttf', 50);
    const locked = mk('Locked.ttf', 40);
    const coll = mk('Coll.ttc', 40);
    const inter = mk('Inter-Sys.ttf', 40);
    const other = mk('Other.ttf', 40);
    const SYS = [
      { family: 'CaYa Font', style: 'Regular', weight: 500, file: caya, fsType: 0 },
      { family: 'CAYA FONT', style: 'Bold', weight: 700, file: cayaB, fsType: 8 },
      { family: 'Locked', file: locked, fsType: 2 },
      { family: 'Coll', file: coll, fsType: 0 },
      { family: 'Inter', file: inter, fsType: 0 },
      { family: 'Other', file: other, fsType: 0 },
      { family: 'Gone', file: path.join(dir, 'yok.ttf'), fsType: 0 },
    ];
    let scans = 0;
    const api = createLinkFonts({ faces: () => FACES, system: async () => { scans++; return SYS; } });
    // Aile istenmezse sistem taranmaz bile
    assert.deepStrictEqual((await api.list()).items.map((f) => f.id), ['font_a', 'font_b', 'font_v']);
    assert.strictEqual(scans, 0);
    const { items } = await api.list({ families: ['caya font', 'Locked', 'Coll', 'Inter', 'Gone', 42, 'x'.repeat(101)] });
    const sys = items.filter((f) => /^sys-/.test(f.id));
    assert.deepStrictEqual(sys.map((f) => f.family + '|' + f.ext), ['CaYa Font|.otf', 'CAYA FONT|.ttf'], 'iki yüz; kısıtlı, .ttc, kitaplıkta olan Inter ve olmayan dosya yok');
    assert.strictEqual(sys[0].size, CHUNK_MAX + 10);
    assert.strictEqual(sys[0].name, 'CaYa-Font.otf');
    for (const f of items) assert.ok(!('file' in f) && !('fsType' in f), 'yol gönderilmez');
    // Kimlik yoldan türer ve kararlı
    const again = (await api.list({ families: ['CaYa Font'] })).items.filter((f) => /^sys-/.test(f.id));
    assert.strictEqual(again[0].id, sys[0].id);
    // Dosya parça parça, baytlar aynı
    const parts = [];
    for (let at = 0; ;) { const r = await api.fetch({ id: sys[0].id, at }); parts.push(Buffer.from(r.data, 'base64')); at += parts[parts.length - 1].length; assert.strictEqual(r.ext, '.otf'); if (r.done) break; }
    assert.ok(Buffer.concat(parts).equals(fs.readFileSync(caya)));
    // Listede verilmeyen sistem kimliği okunmaz
    const fresh = createLinkFonts({ faces: () => FACES, system: async () => SYS });
    await assert.rejects(fresh.fetch({ id: sys[0].id }), { code: 'no-file' });
    // Tarama hata verirse yalnız kitaplık
    const broken = createLinkFonts({ faces: () => FACES, system: async () => { throw new Error('x'); } });
    assert.strictEqual((await broken.list({ families: ['CaYa Font'] })).items.length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
