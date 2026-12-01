'use strict';
/* YAYIN SAYFASININ YAZI TİPLERİ (#1176). OBS tarayıcı kaynağı sayfayı HTTP'den
 * açıyor; sv-font:// şeması orada yok ve kitaplık yazı tipi sessizce yedek
 * yazı tipine düşüyordu. Yayın sunucusu iki jetonlu yol veriyor; liste yalnız
 * gösterinin kullandığı ailelerin yüzleri, dosya kimlikle. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');
const S = require('../src/main/stream-server.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const BYTES = Buffer.from('wOF2-test-bytes');

function get(port, p) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'] || '', body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

async function startServer(hooks) {
  for (let i = 0; i < 20; i++) {
    const port = 20000 + Math.floor(Math.random() * 30000);
    const st = await S.start({ enabled: true, port, requireToken: true, token: 'ovl', remoteToken: 'rmt' }, hooks);
    if (st.running) return port;
  }
  throw new Error('boş port bulunamadı');
}

test('yayın sunucusu: yazı tipi listesi ve dosyası jetonun arkasında, kimlikle', { timeout: 15000 }, async () => {
  const faces = [{ id: 'fnt_a', family: 'Deneme Sans', weight: 400 }, { id: 'fnt_b', family: 'Deneme Sans', weight: 700 }];
  const asked = [];
  const port = await startServer({
    getConfig: () => ({ stream: {} }),
    fontList: () => faces,
    fontBytes: async (id) => { asked.push(id); return faces.some((f) => f.id === id) ? { buf: BYTES, mime: 'font/woff2' } : null; },
  });
  try {
    assert.strictEqual((await get(port, '/font-list')).status, 401);
    assert.strictEqual((await get(port, '/font-file?id=fnt_a')).status, 401);
    const list = await get(port, '/font-list?token=ovl');
    assert.strictEqual(list.status, 200);
    assert.match(list.type, /^application\/json/);
    assert.deepStrictEqual(JSON.parse(list.body.toString('utf8')), faces);
    const one = await get(port, '/font-file?id=fnt_b&token=ovl');
    assert.strictEqual(one.status, 200);
    assert.strictEqual(one.type, 'font/woff2');
    assert.ok(one.body.equals(BYTES));
    for (const bad of ['yok', '', '..%2Fgizli']) {
      assert.strictEqual((await get(port, '/font-file?id=' + bad + '&token=ovl')).status, 404, bad);
    }
    // Uzaktan kumanda jetonu da alt kaynak için geçerli (sayfa çerezleriyle aynı kural)
    assert.strictEqual((await get(port, '/font-list?token=rmt')).status, 200);
  } finally {
    await S.stop();
  }
});

test('yayın sunucusu: kanca yoksa ya da hata verirse boş liste / 404, sunucu düşmez', { timeout: 15000 }, async () => {
  const port = await startServer({ getConfig: () => ({ stream: {} }), fontList: () => { throw new Error('x'); }, fontBytes: async () => { throw new Error('y'); } });
  try {
    const list = await get(port, '/font-list?token=ovl');
    assert.strictEqual(list.status, 200);
    assert.deepStrictEqual(JSON.parse(list.body.toString('utf8')), []);
    assert.strictEqual((await get(port, '/font-file?id=fnt_a&token=ovl')).status, 404);
  } finally {
    await S.stop();
  }
});

function runtimeIn(protocol) {
  const fetched = [];
  const faces = [];
  class FontFace {
    constructor(family, src) { this.family = family; this.src = src; faces.push(this); }
    load() { return Promise.resolve(this); }
  }
  const win = {
    location: { protocol },
    fetch: async (u) => { fetched.push(u); return { ok: true, json: async () => [{ id: 'fnt_a', family: 'Deneme Sans', weight: 400 }] }; },
    FontFace,
    document: { fonts: { add() {}, delete() {} } },
  };
  win.window = win;
  const ctx = vm.createContext(Object.assign(win, { setTimeout, Promise, Map, Set, encodeURIComponent, String, Number, Array, Math }));
  vm.runInContext(read('src/shared/font-runtime.js'), ctx);
  return { R: ctx.SVFontRuntime, fetched, faces };
}

test('font-runtime: HTTP sayfasında yayın sunucusunun yolları, uygulama pencerelerinde sv-font://', async () => {
  const web = runtimeIn('http:');
  assert.strictEqual(web.R.listUrl, '/font-list');
  await web.R.ensure({ text: { fontId: 'fnt_a' } }, 0);
  assert.deepStrictEqual(web.fetched, ['/font-list']);
  assert.strictEqual(web.faces[0].src, 'url("/font-file?id=fnt_a")');
  const app = runtimeIn('file:');
  await app.R.ensure({ text: { fontId: 'fnt_a' } }, 0);
  assert.deepStrictEqual(app.fetched, ['sv-font://meta/list']);
  assert.strictEqual(app.faces[0].src, 'url("sv-font://f/fnt_a")');
});

test('ana süreç: yayın kancaları gösterinin kullandığı ailelerle sınırlı', () => {
  const main = read('src/main/main.js');
  assert.match(main, /fontList: \(\) => showFontFaces\(currentConfig\)/);
  assert.match(main, /fontBytes: async \(id\) => \{\s*if \(!showFontFaces\(currentConfig\)\.some\(\(f\) => f\.id === id\)\) return null;/);
  assert.match(main, /function showFontFaces\(cfg\) \{[\s\S]{0,200}fontLibrary\.usedFontIds\(cfg \|\| \{\}\)/);
  // Yayın sayfası yazı tipi çalışma zamanını yüklüyor
  const ov = read('src/web/overlay.html');
  assert.ok(ov.includes('/app/shared/font-runtime.js'));
});

test('gösteri paketi: yazı tipi girdisi geçerli, adı kimlikten', () => {
  const Pkg = require('../src/main/show-package.js');
  const bytes = Buffer.from('font');
  const m = Pkg.buildManifest([
    { kind: 'fonts', id: 'font_ab12', name: 'Deneme Sans Bold', ext: '.WOFF2', size: bytes.length, sha256: Pkg.sha256(bytes) },
  ], { version: 't' });
  assert.strictEqual(Pkg.validateManifest(m), '');
  assert.match(m.items[0].path, /^fonts\/font_ab12-[0-9a-f]{10}\.woff2$/);
});

test('ana süreç: paket yazı tiplerini taşıyor, yedek katmandan okuyor, kitaplığa onayla alıyor', () => {
  const main = read('src/main/main.js');
  const build = main.slice(main.indexOf('async function buildPackageEntries('), main.indexOf('/* Gösterinin MilkDrop dokuları'));
  assert.match(build, /want\.has\('fonts'\) \? showFontFaces\(currentConfig\) : \[\]/);
  assert.match(build, /kind: 'fonts', id: f\.id/);
  // Katman: kendi kitaplığı önce, paketteki yalnız yedek birincilin kopyasını çizerken
  assert.match(main, /function overlayFontFaces\(\) \{\n  if \(!overlayOn\(\) \|\| !red\.overlay\.fonts/);
  assert.match(main, /function fontFacesForShow\(\) \{\n  return fontLibrary\.listFonts\(fontLibDir\(\)\)\.concat\(overlayFontFaces\(\)\);/);
  // Pencereler (sv-font), yayın sayfası ve ön gösteri denetimi aynı birleşik listeyi görüyor
  assert.match(main, /const list = fontFacesForShow\(\)\.map\(/);
  assert.match(main, /const entry = await fontBytesForShow\(id\);/);
  assert.match(main, /if \(fontKnownForShow\(r\.id\)\) continue;/);
  // Kütüphaneye al: aynı kimlikle, sonra pencereler listeyi yeniler
  assert.match(main, /spec\.kind === 'font' \? 'fonts'/);
  assert.match(main, /fontLibrary\.importBytes\(fontLibDir\(\), \{ id: it\.id/);
  assert.match(main, /function installPackage\(\) \{\n  if \(!loadPackageOverlay\(\)\) return;\n[^\n]*\n  broadcastFonts\(\);/);
  const panel = read('src/admin/redundancy-panel.js');
  assert.match(panel, /for \(const k of \['presets', 'logos', 'fonts', 'textures', 'media'\]\)/);
});
