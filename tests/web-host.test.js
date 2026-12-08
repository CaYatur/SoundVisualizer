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
  const missing = desktop.filter((k) => typeof w.api[k] !== 'function');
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
  assert.strictEqual(w.SV_PLATFORM.isWindows, false);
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
