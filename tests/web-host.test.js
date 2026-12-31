/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICI SÜRÜMÜNÜN SÖZLEŞMESİ (src/web-app/web-host.js).

   Masaüstündeki önyükleme betikleri panelin ve motorun gördüğü yüzeyin TEK
   kaynağı. Oraya yeni bir yöntem eklenince web ev sahibi güncellenene kadar bu
   test düşer: panel tarayıcıda tanımsız bir yöntemle karşılaşmaz. Ayrıca yetenek
   kuralının masaüstünü değiştirmediği ve derlemenin sayfaları doğru çevirdiği
   denetleniyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

function exposedKeys(src, name) {
  const start = src.indexOf("exposeInMainWorld('" + name + "', {");
  assert.ok(start >= 0, name + ' bloğu bulunamadı');
  let depth = 0;
  let i = src.indexOf('{', start);
  const from = i;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) break; }
  }
  const body = src.slice(from + 1, i);
  const keys = [];
  let d = 0;
  for (const line of body.split('\n')) {
    if (d === 0) {
      const m = /^\s{2}([A-Za-z_$][\w$]*)\s*:/.exec(line);
      if (m) keys.push(m[1]);
    }
    for (const ch of line) { if (ch === '{' || ch === '(' || ch === '[') d++; else if (ch === '}' || ch === ')' || ch === ']') d--; }
  }
  return Array.from(new Set(keys));
}

function loadHost(pathname) {
  const store = new Map();
  const window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    screen: { width: 1920, height: 1080 },
    devicePixelRatio: 1,
  };
  const ctx = {
    window, console, Promise, JSON, Map, Set, Object, Array, Uint8Array, Float32Array, Error, Math, Number, String,
    location: { pathname },
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', mediaDevices: { getUserMedia() {}, getDisplayMedia() {} } },
    performance: { now: () => 0 },
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
  };
  window.navigator = ctx.navigator;
  vm.createContext(ctx);
  for (const f of ['src/shared/audio-spectrum.js', 'src/shared/demo-audio.js', 'src/web-app/web-audio.js', 'src/web-app/web-host.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  return window;
}

test('panel yüzeyi: masaüstündeki her yöntem web ev sahibinde tanımlı', () => {
  const desktop = exposedKeys(read('src/main/preload-admin.js'), 'api');
  assert.ok(desktop.length > 200);
  const w = loadHost('/app/admin/index.html');
  assert.strictEqual(w.SVWebHost.page, 'admin');
  // allSections masaüstünde de işlev değil, öz test bayrağı: tarayıcıda kapalı olmalı
  assert.strictEqual(w.api.allSections, false, 'allSections dolu olursa bölüm sekmeleri kaybolur');
  const missing = desktop.filter((k) => k !== 'allSections' && typeof w.api[k] !== 'function');
  assert.deepStrictEqual(missing, []);
  const extra = Object.keys(w.api).filter((k) => !desktop.includes(k));
  assert.deepStrictEqual(extra, [], 'masaüstünde olmayan yöntem');
});

test('görselleştirici yüzeyi: masaüstündeki her yöntem tanımlı', () => {
  const desktop = exposedKeys(read('src/main/preload-visualizer.js'), 'api');
  const w = loadHost('/app/visualizer/index.html');
  assert.strictEqual(w.SVWebHost.page, 'visualizer');
  const missing = desktop.filter((k) => typeof w.api[k] !== 'function');
  assert.deepStrictEqual(missing, []);
});

test('platform: tarayıcıda işletim sistemine özgü bayraklar kapalı, karar yeteneklerde', () => {
  const w = loadHost('/app/admin/index.html');
  assert.ok(!w.SV_PLATFORM.isWindows, "Windows yolları kapalı");
  assert.strictEqual(w.SV_PLATFORM.isWindows, null, "logo şarkı resmi için \"bilinmiyor\" (false değil)");
  assert.strictEqual(w.SV_PLATFORM.browserOs, 'win32');
  assert.strictEqual(w.SV_CAPS.dynamicLighting, false);
  assert.strictEqual(w.SV_CAPS.network, false);
  assert.strictEqual(w.SV_CAPS.microphone, true);
});

test('ayar: güncelleme saklanır, motor görünümünde ışık çıkışları kapalı ama ayarda kalır', async () => {
  const w = loadHost('/app/admin/index.html');
  w.api.updateConfig({ lighting: { enabled: true }, artnet: { enabled: true }, audio: { sources: ['demo'] } });
  const saved = await w.api.getSettings();
  assert.strictEqual(saved.lighting.enabled, true);
  const view = w.SVWebHost.engineView(saved);
  assert.strictEqual(view.lighting.enabled, false);
  assert.strictEqual(view.artnet.enabled, false);
  assert.strictEqual(saved.lighting.enabled, true, 'kayıt değişmemeli');
});

test('presetler: kaydet, listele, kaynak, sil', async () => {
  const w = loadHost('/app/admin/index.html');
  const r = await w.api.savePreset({ id: 'md_x', kind: 'milkdrop', name: 'X', source: '[preset00]\nzoom=1' });
  assert.ok(r.ok);
  assert.strictEqual((await w.api.listPresets()).length, 1);
  assert.match(await w.api.milkdropPresetSource('md_x'), /zoom=1/);
  const since = await w.api.presetsSince(1);
  assert.strictEqual(since.upsert[0].id, 'md_x');
  assert.ok((await w.api.deletePreset('md_x')).ok);
  assert.strictEqual((await w.api.listPresets()).length, 0);
});

test('boş yanıtlar: tarayıcıda olmayan özellik çökmeden boş döner', async () => {
  const w = loadHost('/app/admin/index.html');
  assert.deepStrictEqual(Array.from(await w.api.mediaLibList()), []);
  const st = await w.api.streamStatus();
  assert.strictEqual(st.supported, false);
  const pick = await w.api.pickExportAudio();
  assert.strictEqual(pick.ok, false);
  assert.strictEqual(typeof w.api.onOscMessage(() => {}), 'function');
  assert.strictEqual(typeof (await w.api.mediaProxyMap()), 'object');
});

function loadCaps(caps) {
  const window = caps ? { SV_CAPS: caps } : {};
  const ctx = { window, console };
  vm.createContext(ctx);
  vm.runInContext(read('src/shared/capabilities.js'), ctx);
  return window.SVCaps;
}

test('yetenek kuralı: SV_CAPS yoksa (masaüstü) hiçbir şey gizlenmez', () => {
  const C = loadCaps(null);
  assert.strictEqual(C.active(), false);
  for (const id of Object.keys(C.NEEDS)) assert.strictEqual(C.sectionAllowed(id), true, id);
  assert.strictEqual(C.controlAllowed({ path: 'audio.excludeSelf' }), true);
});

test('yetenek kuralı: desteklenmeyen kart ve denetim gizlenir', () => {
  const C = loadCaps({ network: false, dynamicLighting: false, midi: true, systemAudio: false });
  assert.strictEqual(C.sectionAllowed('osc'), false);
  assert.strictEqual(C.sectionAllowed('lighting'), false);
  assert.strictEqual(C.sectionAllowed('midi'), true);
  assert.strictEqual(C.sectionAllowed('milkdrop'), true, 'tabloda olmayan kart hep görünür');
  assert.strictEqual(C.controlAllowed({ path: 'audio.excludeSelf' }), false);
  assert.strictEqual(C.controlAllowed({ path: 'audio.sensitivity' }), true);
  assert.strictEqual(C.listAllowed('midi network'), false);
});

test('yetenek tablosundaki kart kimlikleri panelin şemasında var', () => {
  const src = read('src/admin/admin.js');
  const C = loadCaps(null);
  for (const id of Object.keys(C.NEEDS)) {
    assert.ok(src.includes("id: '" + id + "'"), 'admin.js şemasında yok: ' + id);
  }
});

test('derleme: sayfaya web ev sahibi motordan önce eklenir, CSP tarayıcınınki olur', () => {
  const B = require('../scripts/build-web.js');
  for (const page of ['admin', 'visualizer']) {
    const html = read('src/' + page + '/index.html');
    const out = B.transformPage(html, page);
    assert.ok(out.includes(B.CSP), page + ' CSP');
    assert.ok(!/sv-logo:|sv-media:/.test(out.match(/Content-Security-Policy" content="([^"]+)"/)[1]), page + ' Electron protokolü kalmamalı');
    const host = out.indexOf('../web-app/web-host.js');
    const firstEngine = out.indexOf('../shared/defaults.js');
    assert.ok(host > 0 && host < firstEngine, page + ': ev sahibi önce yüklenmeli');
    assert.ok(out.includes('../web-app/web-ui.js'));
    assert.ok(!/<script[^>]+src="https?:/.test(out), 'uzak betik olmamalı');
    assert.ok(!/<script>(?!<)/.test(out.replace(/<script src=[^>]+><\/script>/g, '')), 'satır içi betik olmamalı');
  }
});

test('ses: tarayıcı kaynakları listelenir, kaynak adları sabit', () => {
  const w = loadHost('/app/admin/index.html');
  const names = Array.from(w.SVWebAudio.devices(), (d) => d.name);
  assert.deepStrictEqual(names, [w.SVWebAudio.SOURCES.mic, w.SVWebAudio.SOURCES.share, w.SVWebAudio.SOURCES.file]);
  const a = w.SVWebAudio.create(() => {});
  assert.strictEqual(typeof a.force, 'function');
});

test('küçük resimler: Görsel/Zemin uygulamayla gelen dosyadan, MilkDrop paketi hazır resimden', async () => {
  const w = loadHost('/app/admin/index.html');
  w.SV_WEB_MODE_THUMBS = { 'vis:bars': 'a'.repeat(40) };
  w.SV_WEB_THUMBS = ['neon-monsoon'];
  const m = await w.api.modeThumbs([{ id: 'vis:bars', kind: 'vis', type: 'bars' }, { id: 'bg:solid', kind: 'bg', type: 'solid' }]);
  assert.strictEqual(m.ready['vis:bars'], '../../assets/mode-thumbs/' + 'a'.repeat(40) + '.webp');
  assert.strictEqual(m.ready['bg:solid'], '');
  const t = await w.api.milkdropThumbs(['md_caya_neon_monsoon', 'md_yok']);
  assert.strictEqual(t.ready.md_caya_neon_monsoon, 'neon-monsoon');
  assert.strictEqual(t.ready.md_yok, '', 'kaynağı olmayan preset çizilemez');
  assert.strictEqual(w.SV_THUMB_URL('neon-monsoon'), '../../thumbs/neon-monsoon.jpg');
});

test('derleme: Görsel/Zemin anahtarları masaüstündeki hesapla ve dosyası olanlar', () => {
  const B = require('../scripts/build-web.js');
  const map = B.modeThumbMap();
  const keys = Object.keys(map);
  assert.ok(keys.length > 50, 'beklenenden az: ' + keys.length);
  assert.ok(keys.includes('vis:bars'));
  for (const k of keys) assert.ok(fs.existsSync(path.join(root, 'assets', 'mode-thumbs', map[k] + '.webp')), k);
});

test('derleme: MilkDrop küçük resim sayfası köprüyle ve tarayıcı CSP ile', () => {
  const B = require('../scripts/build-web.js');
  const out = B.transformThumbsPage(read('src/thumbs/index.html'));
  assert.ok(out.includes(B.CSP));
  const bridge = out.indexOf('../web-app/web-thumbs-bridge.js');
  assert.ok(bridge > 0 && bridge < out.indexOf('../shared/milkdrop.js'), 'köprü çizicinin betiklerinden önce');
  assert.ok(out.includes('thumbs.js'));
});

test('çökme kurtarma: tarayıcıda önceki oturum kaydı yok (her açılışta uyarı çıkmasın)', async () => {
  const w = loadHost('/app/admin/index.html');
  assert.strictEqual(await w.api.recoveryStatus(), null);
});

test('zaman çizelgesi: tarayıcıda açık, ses klibi araçları tanımlı', async () => {
  const w = loadHost('/app/admin/index.html');
  assert.strictEqual(w.SV_CAPS.timelineAudio, true);
  assert.strictEqual(await w.api.timelineVideoStrip('x'), null);
  assert.strictEqual(await w.api.timelineAudioHasAudio('x'), false);
  assert.doesNotThrow(() => w.api.timelineAudioFrame({ freq: new Uint8Array(1024), time: new Uint8Array(2048) }));
});

/* Etiket okuyucu (src/web-app/web-media-info.js): masaüstü ffmpeg'le okuyor, tarayıcı dosyadan. */
function loadMediaInfo() {
  const store = {};
  const ctx = {
    TextDecoder, Blob, Uint8Array, atob, console, URL, setTimeout, clearTimeout, AbortController,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('src/shared/id3-lyrics.js'), ctx);
  vm.runInContext(read('src/web-app/web-media-info.js'), ctx);
  return ctx;
}
function id3Frame(id, body) {
  const b = Buffer.from(body);
  const h = Buffer.alloc(10);
  h.write(id, 0, 'latin1');
  h.writeUInt32BE(b.length, 4);
  return Buffer.concat([h, b]);
}
function id3Tag(frames) {
  const body = Buffer.concat(frames);
  const h = Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]);
  const n = body.length;
  h[6] = (n >> 21) & 0x7f; h[7] = (n >> 14) & 0x7f; h[8] = (n >> 7) & 0x7f; h[9] = n & 0x7f;
  return Buffer.concat([h, body]);
}
const text = (s) => Buffer.concat([Buffer.from([3]), Buffer.from(s, 'utf8')]);

test('etiket: ID3 ad, sanatçı, albüm ve gömülü söz; eksik alan boş kalır', async () => {
  const w = loadMediaInfo();
  const tag = id3Tag([
    id3Frame('TIT2', text('Gece Mavisi')),
    id3Frame('TPE1', text('Test Sanatçı')),
    id3Frame('TALB', text('Albüm')),
    id3Frame('TXXX', Buffer.concat([Buffer.from([3]), Buffer.from('lyrics-eng\0', 'utf8'), Buffer.from('[00:01.00]Birinci satır', 'utf8')])),
  ]);
  const t = await w.SVWebMediaInfo.readTags(new Blob([tag, Buffer.alloc(64)]), 'sarki.mp3');
  assert.strictEqual(t.title, 'Gece Mavisi');
  assert.strictEqual(t.artist, 'Test Sanatçı');
  assert.strictEqual(t.album, 'Albüm');
  assert.strictEqual(t.lyrics, '[00:01.00]Birinci satır');
  assert.strictEqual(t.artwork, '');
  const plain = await w.SVWebMediaInfo.readTags(new Blob([Buffer.alloc(256)]), 'Benim Kaydım.wav');
  assert.deepStrictEqual({ title: plain.title, artist: plain.artist, album: plain.album, lyrics: plain.lyrics, tagged: plain.tagged },
    { title: 'Benim Kaydım', artist: '', album: '', lyrics: '', tagged: false });
});

test('etiket: Vorbis yorumları (FLAC, Ogg) ve söz arama kapalıyken ağa çıkılmaz', async () => {
  const w = loadMediaInfo();
  const c = (s) => { const b = Buffer.from(s, 'utf8'); const l = Buffer.alloc(4); l.writeUInt32LE(b.length); return Buffer.concat([l, b]); };
  const n = Buffer.alloc(4); n.writeUInt32LE(3);
  const out = {};
  w.SVWebMediaInfo._parse.parseVorbis(new Uint8Array(Buffer.concat([c('libFLAC'), n, c('TITLE=Başlık'), c('ARTIST=Sanatçı'), c('LYRICS=satır')])), out);
  assert.strictEqual(out.title, 'Başlık');
  assert.strictEqual(out.artist, 'Sanatçı');
  assert.strictEqual(out.lyrics, 'satır');
  let calls = 0;
  w.fetch = () => { calls++; return Promise.reject(new Error('ağ')); };
  const cfg = { enabled: false, providers: [{ name: 'LRCLIB', url: 'https://lrclib.net/api/get?artist_name={artist}&track_name={title}', format: 'json', path: 'syncedLyrics', enabled: true }] };
  assert.strictEqual(await w.SVWebMediaInfo.lookup({ title: 'A', artist: 'B' }, { lyrics: '' }, cfg), null);
  const emb = await w.SVWebMediaInfo.lookup({ title: 'A', artist: 'B' }, { lyrics: '[00:01.00]x' }, cfg);
  assert.strictEqual(emb.source, 'embedded');
  assert.strictEqual(calls, 0);
});

test('çalan parça beslemesi yalnız web ev sahibinde: masaüstü ve Android kuralı aynı kalır', () => {
  const users = ['src/admin/admin.js', 'src/admin/scene-panels.js', 'src/visualizer/modes/text.js', 'src/visualizer/modes/nowplaying.js'];
  for (const f of users) {
    const src = read(f);
    assert.ok(src.includes('SV_CAPS.nowPlayingFeed === true'), f);
    assert.ok(!/nowPlayingFeed\s*:/.test(src), f + ' bayrağı kurmamalı');
  }
  assert.ok(/nowPlayingFeed: true/.test(read('src/web-app/web-host.js')));
  for (const f of ['src/main/preload-admin.js', 'src/main/preload-visualizer.js', 'src/mobile/android-host.js']) {
    assert.ok(!/SV_CAPS\s*=/.test(read(f)), f + ' SV_CAPS kurmamalı');
  }
});

test('söz katmanı: web\'de de Windows gibi "Çalan Parçayı İzle" açık başlar, yeni ayar bir kez düzeltilir', () => {
  const panel = read('src/admin/scene-panels.js');
  assert.match(panel, /lyricsFollow: nowPlayingPlatform\(\)/);
  assert.ok(!/lyricsFollow: isWindowsPlatform\(\)/.test(panel), 'masaüstü kuralı korunuyor: bayrak yoksa nowPlayingPlatform = isWindowsPlatform');
  const host = read('src/web-app/web-host.js');
  assert.match(host, /mig-follow-v1/);
  assert.match(host, /!t\.lyricsSource/, 'dosya yüklenmiş katmana dokunulmaz');
});

test('ses paneli: ilk açılışta bir kez kendiliğinden açılır, iki dilde not taşır', () => {
  const ui = read('src/web-app/web-ui.js');
  assert.match(ui, /sv-web:audio-intro/);
  assert.match(ui, /Pick an audio source or open an audio file to start/);
  assert.match(ui, /Başlamak için bir ses kaynağı seçin/);
});

test('konum çubuğu: süresi bilinmeyen dosyada da dolar, takılı "seeking" kalmaz', () => {
  const ui = read('src/web-app/web-ui.js');
  assert.match(ui, /decodeAudioData/);
  assert.match(ui, /ev\.buttons === 0/);
  assert.match(ui, /setInterval\(\(\) => \{[\s\S]{0,200}paintTime\(\)/);
});

test('yayın: art arda gelen betikler tek pakette, arada HTML olan gruplar ayrı kalır', () => {
  const B = require('../scripts/build-web.js');
  const os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svweb-bundle-'));
  try {
    for (const n of ['a', 'b', 'c', 'd']) fs.writeFileSync(path.join(dir, n + '.js'), "'use strict';\nwindow." + n + ' = 1');
    const html = [
      '<head>',
      '    <script src="a.js"></script>',
      '    <!-- not -->',
      '    <script src="b.js"></script>',
      '</head><body><div id="x"></div>',
      '    <script src="c.js"></script>',
      '',
      '    <script src="d.js"></script>',
      '</body>',
    ].join('\n');
    const r = B.bundlePage(html, dir);
    assert.strictEqual(r.bundles.length, 2, 'baş ve gövde ayrı');
    assert.match(r.html, /<head>\n {4}<script src="bundle\.[0-9a-f]{10}\.js"><\/script>/);
    assert.ok(r.html.indexOf('<div id="x">') < r.html.lastIndexOf('bundle.'), 'gövde betikleri DOM\'dan sonra kalır');
    const code = fs.readFileSync(path.join(dir, r.bundles[0].name), 'utf8');
    assert.ok(code.indexOf('window.a') < code.indexOf('window.b'), 'sıra korunur');
    assert.match(code, /window\.a = 1\n;\n/, 'noktalı virgülsüz dosya sonrakine karışmaz');
    // Tek betik birleşmez; use strict olmayan reddedilir
    assert.strictEqual(B.bundlePage('<p>\n  <script src="a.js"></script>\n</p>', dir).bundles.length, 0);
    fs.writeFileSync(path.join(dir, 'e.js'), 'window.e = 1');
    assert.throws(() => B.bundlePage('  <script src="a.js"></script>\n  <script src="e.js"></script>', dir), /use strict/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('yayın: sürüm eki, önbellek kuralları ve başlık dosyası', () => {
  const B = require('../scripts/build-web.js');
  const v = B.versionAssets('<link rel="stylesheet" href="admin.css" /><script src="../web-app/x.js"></script><script src="bundle.0123456789.js"></script><script src="https://e.com/a.js"></script>', 'abc');
  assert.ok(v.includes('admin.css?v=abc') && v.includes('x.js?v=abc'));
  assert.ok(v.includes('"bundle.0123456789.js"') && v.includes('"https://e.com/a.js"'), 'paket ve uzak adres eksiz');
  assert.strictEqual(B.cacheControlFor('/web/app/admin/bundle.0123456789.js'), B.CACHE.immutable);
  assert.strictEqual(B.cacheControlFor('/web/'), 'no-cache');
  assert.strictEqual(B.cacheControlFor('/app/admin/index.html'), 'no-cache');
  assert.strictEqual(B.cacheControlFor('/app/admin/admin.css?v=1'), B.CACHE.code);
  assert.strictEqual(B.cacheControlFor('/thumbs/a.jpg'), B.CACHE.asset);
  const h = B.headersFile();
  assert.ok(h.includes('Content-Security-Policy: ' + B.CSP));
  assert.ok(h.includes('/app/*/bundle.*\n  Cache-Control: ' + B.CACHE.immutable));
});

test('web dışa aktarımı: atlanan kare ölçülür, %2 üstü bildirilir', () => {
  const w = loadHost('/app/admin/index.html');
  const D = w.SVWebHost._exportDrop;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(D(10, 30, 300))), { expected: 300, dropped: 0, pct: 0, warn: false });
  assert.strictEqual(D(10, 30, 296).warn, false, 'başlangıç/bitiş payı');
  const d = D(10, 60, 450);
  assert.strictEqual(d.dropped, 150);
  assert.strictEqual(d.pct, 25);
  assert.strictEqual(d.warn, true);
  assert.strictEqual(w.SV_CAPS.realtimeExport, true);
  assert.strictEqual(w.SV_CAPS.nativeEncoder, false);
  assert.match(w.SVWebHost.productUrl(), /^https:\/\/cayadev\.com\/product\/cayadev-soundvisualizer\/(tr|en)$/);
});

test('web dışa aktarımı: kodlayıcı ve hız gizli, "kayıpsız" denmez, masaüstü önerilir (masaüstünde değişmez)', () => {
  const C = require('../src/shared/capabilities.js');
  assert.deepStrictEqual(C.CONTROL_NEEDS['export.encoder'], ['nativeEncoder']);
  assert.deepStrictEqual(C.CONTROL_NEEDS['export.speed'], ['nativeEncoder']);
  const src = read('src/admin/admin.js');
  assert.match(src, /return !!\(window\.SV_CAPS && window\.SV_CAPS\.realtimeExport === true\);/);
  assert.match(src, /label: realtimeExport\(\) \? 'En Yüksek Bit Hızı' : 'Görsel Kayıpsız \(en yüksek\)'/);
  assert.match(src, /desc: realtimeExport\(\)\s*\? 'Tarayıcı kaydı:/);
  assert.match(src, /link: \{ text: 'Masaüstü uygulamasını indir', href: \(\) =>/);
  assert.match(src, /show: \(\) => realtimeExport\(\),/);
  // Bağlantı yalnız https
  assert.ok(src.includes("if (href && /^https:\\/\\//.test(href))"));
  const I = read('src/shared/i18n.js');
  for (const k of ['En Yüksek Bit Hızı', 'Masaüstü uygulamasını indir']) assert.ok(I.includes("'" + k + "':"), k);
});

test('sunucu modülü: CSP ve önbellek kuralları derlemeyle aynı', () => {
  const M = require('../scripts/web-express-mount.js');
  const B = require('../scripts/build-web.js');
  assert.strictEqual(M.CSP, B.CSP);
  assert.deepStrictEqual(M.CACHE, B.CACHE);
  for (const u of ['/soundvisualizer/', '/soundvisualizer/app/admin/index.html', '/x/bundle.0123456789.js', '/a/b.css?v=1', '/a/c.png'])
    assert.strictEqual(M.cacheControlFor(u), B.cacheControlFor(u), u);
});

test('sunucu modülü: önek altında yönlendirme, sıkıştırılmış dosya, 304, dizin dışı yok', async () => {
  const http = require('node:http');
  const os = require('node:os');
  const M = require('../scripts/web-express-mount.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svmount-'));
  fs.mkdirSync(path.join(dir, 'app'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>ok');
  fs.writeFileSync(path.join(dir, 'app', 'bundle.0123456789.js'), 'x'.repeat(2000));
  fs.writeFileSync(path.join(dir, 'app', 'bundle.0123456789.js.br'), 'br-bytes');
  fs.writeFileSync(path.join(dir, '_headers'), '/*');
  fs.writeFileSync(path.join(path.dirname(dir), path.basename(dir) + '-secret.txt'), 'no');
  const prefix = '/soundvisualizer';
  const h = M.createHandler({ dir, prefix });
  // Express'in app.use(prefix) davranışı: önek req.url'den çıkarılır, originalUrl kalır
  const srv = http.createServer((req, res) => {
    const next = () => { res.statusCode = 404; res.end('site404'); };
    const p = req.url.split('?')[0];
    if (p !== prefix && !p.startsWith(prefix + '/')) return next();
    req.originalUrl = req.url;
    req.url = req.url.slice(prefix.length) || '/';
    h(req, res, next);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = (u, headers) => fetch(base + u, { headers: headers || {}, redirect: 'manual' });
  try {
    let r = await get('/soundvisualizer?x=1');
    assert.strictEqual(r.status, 301);
    assert.strictEqual(r.headers.get('location'), '/soundvisualizer/?x=1');
    r = await get('/soundvisualizer/');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('cache-control'), 'no-cache');
    assert.match(r.headers.get('content-type'), /^text\/html/);
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
    r = await get('/soundvisualizer/app', {});
    assert.strictEqual(r.status, 301);
    assert.strictEqual(r.headers.get('location'), '/soundvisualizer/app/');
    // fetch kendisi açacağı için ham baytları http ile al
    const raw = await new Promise((res) => http.get(base + '/soundvisualizer/app/bundle.0123456789.js', { headers: { 'accept-encoding': 'br, gzip' } }, (m) => {
      let b = ''; m.on('data', (c) => { b += c; }); m.on('end', () => res({ m, b }));
    }));
    assert.strictEqual(raw.m.headers['content-encoding'], 'br');
    assert.strictEqual(raw.b, 'br-bytes');
    assert.strictEqual(raw.m.headers['cache-control'], 'public, max-age=31536000, immutable');
    assert.match(raw.m.headers['content-type'], /^text\/javascript/);
    const etag = raw.m.headers.etag;
    r = await get('/soundvisualizer/app/bundle.0123456789.js', { 'accept-encoding': 'br', 'if-none-match': etag });
    assert.strictEqual(r.status, 304);
    r = await get('/soundvisualizer/app/bundle.0123456789.js', { 'accept-encoding': 'identity' });
    assert.strictEqual((await r.text()).length, 2000);
    assert.strictEqual((await get('/soundvisualizer/_headers')).status, 404);
    assert.strictEqual((await get('/soundvisualizer/yok.js')).status, 404);
    const trav = await get('/soundvisualizer/..%2f' + path.basename(dir) + '-secret.txt');
    assert.ok(trav.status === 403 || trav.status === 404, String(trav.status));
    assert.strictEqual((await get('/soundvisualizerX/')).status, 404);
  } finally {
    // Windows: okunmamış yanıt gövdeleri sunucuda dosya akışını açık tutar; bağlantıları kapatıp bekle, silmeyi yinele
    srv.closeAllConnections();
    await new Promise((r) => srv.close(r));
    // Geçici klasör: Windows + Node 20 sunucu kapandıktan sonra da silmeyi bir süre reddedebiliyor (Node 22+ siliyor);
    // temizlik testin konusu değil, kalırsa işletim sisteminin geçici klasöründe kalır
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch (e) { if (e.code !== 'ENOTEMPTY' && e.code !== 'EBUSY' && e.code !== 'EPERM') throw e; }
    fs.rmSync(path.join(path.dirname(dir), path.basename(dir) + '-secret.txt'), { force: true });
  }
});

test('bağımsız sunucu: önekli ve öneksiz (vekil kesmiş) iletim, vekil başlığı, X-Forwarded-Prefix', async () => {
  const http = require('node:http');
  const os = require('node:os');
  const { createServer } = require('../scripts/web-server.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svsrv-'));
  fs.mkdirSync(path.join(dir, 'app'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>root');
  fs.writeFileSync(path.join(dir, 'app', 'a.js'), 'a');
  const srv = createServer({ dir, prefix: '/soundvisualizer' });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = (u, headers) => fetch(base + u, { headers: headers || {}, redirect: 'manual' });
  try {
    let r = await get('/soundvisualizer/');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('x-cayadev-proxy-aware'), '1');
    assert.strictEqual(await r.text(), '<!doctype html>root');
    r = await get('/soundvisualizer');
    assert.strictEqual(r.status, 301);
    assert.strictEqual(r.headers.get('location'), '/soundvisualizer/');
    // vekil öneki kesmiş
    r = await get('/');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('cache-control'), 'no-cache');
    r = await get('/app/a.js');
    assert.strictEqual(await r.text(), 'a');
    r = await get('/app');
    assert.strictEqual(r.headers.get('location'), '/soundvisualizer/app/');
    r = await get('/app', { 'x-forwarded-prefix': '/sv' });
    assert.strictEqual(r.headers.get('location'), '/sv/app/');
    r = await get('/app', { 'x-forwarded-prefix': '/x y<' });
    assert.strictEqual(r.headers.get('location'), '/soundvisualizer/app/', 'geçersiz önek yok sayılır');
    r = await get('/yok.js');
    assert.strictEqual(r.status, 404);
    assert.strictEqual(r.headers.get('x-cayadev-proxy-aware'), '1');
  } finally {
    // Windows: okunmamış yanıt gövdeleri sunucuda dosya akışını açık tutar; bağlantıları kapatıp bekle, silmeyi yinele
    srv.closeAllConnections();
    await new Promise((r) => srv.close(r));
    // Geçici klasör: Windows + Node 20 sunucu kapandıktan sonra da silmeyi bir süre reddedebiliyor (Node 22+ siliyor);
    // temizlik testin konusu değil, kalırsa işletim sisteminin geçici klasöründe kalır
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch (e) { if (e.code !== 'ENOTEMPTY' && e.code !== 'EBUSY' && e.code !== 'EPERM') throw e; }
  }
});

test('sürümlü yayın: sunucu current işaretçisini izler, yeni sürüm yeniden başlatmasız gelir', async () => {
  const os = require('node:os');
  const { createServer } = require('../scripts/web-server.js');
  const B = require('../scripts/build-web.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svrel-'));
  const mk = (v, body) => { fs.mkdirSync(path.join(dir, v)); fs.writeFileSync(path.join(dir, v, 'index.html'), body); };
  mk('aaaaaaaaaa', 'v1');
  fs.writeFileSync(path.join(dir, 'current'), 'aaaaaaaaaa\n');
  const srv = createServer({ dir, prefix: '/soundvisualizer', pollMs: 0 });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const get = async (u) => (await fetch('http://127.0.0.1:' + srv.address().port + u)).text();
  try {
    assert.strictEqual(await get('/soundvisualizer/'), 'v1');
    mk('bbbbbbbbbb', 'v2');
    fs.writeFileSync(path.join(dir, 'current'), 'bbbbbbbbbb\n');
    assert.strictEqual(await get('/soundvisualizer/'), 'v2');
    fs.writeFileSync(path.join(dir, 'current'), '../etc\n');
    assert.strictEqual(await get('/soundvisualizer/'), 'v2', 'geçersiz işaretçi: son geçerli sürüm kalır');
    fs.writeFileSync(path.join(dir, 'current'), 'bbbbbbbbbb\n');
    // eski sürümler: yayındaki + en fazla `keep` eski kalır, yalnız sürüm adlı klasörler silinir
    mk('cccccccccc', 'v0'); mk('dddddddddd', 'v0');
    fs.mkdirSync(path.join(dir, 'keep-me'));
    const t = Date.now() / 1000;
    fs.utimesSync(path.join(dir, 'cccccccccc'), t - 300, t - 300);
    fs.utimesSync(path.join(dir, 'dddddddddd'), t - 200, t - 200);
    fs.utimesSync(path.join(dir, 'aaaaaaaaaa'), t - 100, t - 100);
    const removed = B.pruneReleases(dir, 2);
    assert.deepStrictEqual(removed, ['cccccccccc']);
    assert.ok(fs.existsSync(path.join(dir, 'bbbbbbbbbb')) && fs.existsSync(path.join(dir, 'keep-me')));
    assert.strictEqual(B.readCurrent(dir), 'bbbbbbbbbb');
  } finally {
    // Windows: okunmamış yanıt gövdeleri sunucuda dosya akışını açık tutar; bağlantıları kapatıp bekle, silmeyi yinele
    srv.closeAllConnections();
    await new Promise((r) => srv.close(r));
    // Geçici klasör: Windows + Node 20 sunucu kapandıktan sonra da silmeyi bir süre reddedebiliyor (Node 22+ siliyor);
    // temizlik testin konusu değil, kalırsa işletim sisteminin geçici klasöründe kalır
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch (e) { if (e.code !== 'ENOTEMPTY' && e.code !== 'EBUSY' && e.code !== 'EPERM') throw e; }
  }
});

test('dizin: kök sayfa uygulamanın kendisi ve dizine açık, app/ altındaki sayfalar noindex', () => {
  const os = require('node:os');
  const B = require('../scripts/build-web.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svweb-index-'));
  try {
    const out = B.build(path.join(dir, 'web'));
    const page = (p) => fs.readFileSync(path.join(out, p), 'utf8');
    const robots = (html) => [...html.matchAll(/<meta name="robots" content="([^"]*)" \/>/g)].map((m) => m[1]);
    // Kök: yönlendirme yok, panel göreli yollarını <base> ile bulur
    const root = page('index.html');
    assert.ok(!/http-equiv="refresh"/.test(root), 'kök başka adrese yönlenmemeli');
    assert.match(root, /<base href="app\/admin\/" \/>/);
    assert.deepStrictEqual(robots(root), ['index, follow']);
    assert.match(root, /<link rel="canonical" href="https:\/\/app\.cayadev\.com\/soundvisualizer\/" \/>/);
    assert.match(root, /<meta name="description" content="[^"]+" \/>/);
    assert.match(root, /<title>CaYaDev SoundVisualizer: Free Online Music Visualizer<\/title>/);
    assert.match(root, /property="og:url" content="https:\/\/app\.cayadev\.com\/soundvisualizer\/"/);
    // Kök, panelin aynısı: yalnız base, başlık ve dizin etiketleri farklı
    const admin = page('app/admin/index.html');
    const strip = (html) => html
      .replace(/[ \t]*<base href="app\/admin\/" \/>\r?\n/, '')
      .replace(/<title>[^<]*<\/title>/, '')
      .replace(/[ \t]*<meta name="robots" content="[^"]*" \/>\r?\n/, '')
      .replace(/[ \t]*<meta name="description" content="[^"]*" \/>\r?\n/, '')
      .replace(/[ \t]*<link rel="canonical" href="[^"]*" \/>\r?\n/, '');
    assert.strictEqual(strip(root), strip(admin));
    for (const p of ['app/admin/index.html', 'app/visualizer/index.html', 'app/thumbs/index.html', 'app/thumbs/store-preview.html']) {
      assert.deepStrictEqual(robots(page(p)), ['noindex'], p);
    }
    assert.ok(!/X-Robots-Tag/i.test(page('_headers')), 'başlık dosyası dizini engellememeli');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('dizin: kök sayfa panelin noindex satırı yoksa üretilmez', () => {
  const B = require('../scripts/build-web.js');
  assert.throws(() => B.rootPage('<html>\n  <head>\n    <title>x</title>\n  </head>\n</html>'), /noindex/);
});
