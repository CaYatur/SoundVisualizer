'use strict';
/* Ekrana sabitlenen sahne (#1179): bir ekran kayıtlı sahnede kalır, ötekiler canlıyı izler. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const D = require('../src/shared/display-scenes.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const disp = (id, x, w, primary) => ({ id, bounds: { x, y: 0, width: w, height: 1080 }, size: { width: w, height: 1080 }, isPrimary: !!primary });
const A = disp(1, 0, 1920, true);
const B = disp(2, 1920, 1280);
const scene = (id) => ({ id, name: 'Sahne ' + id, data: { visualizer: { type: id } } });

test('sabitle, çöz, geri al', () => {
  const cfg = { display: {}, scenes: [scene('s1'), scene('s2')] };
  assert.strictEqual(D.resolve(cfg, [A, B]).size, 0);
  D.setPin(cfg.display, B, 's2', [A, B]);
  assert.deepStrictEqual([...D.resolve(cfg, [A, B])], [[2, { id: 's2', name: 'Sahne s2', data: { visualizer: { type: 's2' } } }]]);
  assert.strictEqual(D.resolve({ display: cfg.display, scenes: [scene('s1')] }, [A, B]).size, 0, 'silinmiş sahne: canlıyı izler');
  D.setPin(cfg.display, B, '', [A, B]);
  assert.deepStrictEqual(cfg.display.scenes, {});
  for (const bad of [null, {}, { display: null }, { display: { scenes: [] } }, { display: { scenes: { 2: 's' } } }]) assert.strictEqual(D.resolve(bad, [A, B]).size, 0);
});

test('ekran kimliği değişirse izinden bulunur; başka ekranın sabiti alınmaz', () => {
  const display = {};
  D.setPin(display, B, 's1', [A, B]);
  const B2 = disp(77, 1920, 1280);
  assert.deepStrictEqual([...D.pins(display, [A, B2])], [[77, 's1']]);
  assert.deepStrictEqual([...D.pins(display, [A])], [], 'takılı değilse birincil ekrana düşmez');
  D.setPin(display, B2, 's2', [A, B2]);
  assert.deepStrictEqual(Object.keys(display.scenes), ['77'], 'eski kimlikle kayıt kalmaz');
});

test('varsayılan ayarda sabit yok ve canlı gönderim değişmez', () => {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  assert.deepStrictEqual(window.SV.defaultConfig().display.scenes, {});
  const M = read('src/main/main.js');
  const body = (n) => new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}').exec(M)[0];
  // Sabit yokken ek ileti yok; canlı yapılandırma her pencereye aynı
  assert.match(body('syncScreenScenes'), /if \(!viewSceneSent\.size && !\(has && Object\.keys\(has\)\.length\)\) return;/);
  assert.match(body('sendToVisualizers'), /for \(const win of wins\) if \(!win\.webContents\.isCrashed\(\)\) win\.webContents\.send\(channel, payload\);/);
});

/* Ana sürecin gönderen kısmı sahte pencerelerle koşar. */
function harness(cfg) {
  const M = read('src/main/main.js');
  const cut = (n) => new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}').exec(M)[0];
  const src = ['screenWindows', 'followsProgram', 'syncScreenScenes', 'meterWindow', 'relayMdFollow'].map(cut).join('\n');
  const mk = (id) => { const log = []; return { log, isDestroyed: () => false, webContents: { id, isCrashed: () => false, send: (ch, m) => log.push([ch, m]) } }; };
  const w1 = mk(101);
  const w2 = mk(102);
  const st = { cfg };
  const f = new Function('env', 'const viewSceneSent = new Map(); let mdFollowSent = { key: "", at: 0 }; const red = {}; const visualizerWins = env.wins, displayScenes = env.D, getDisplayList = env.displays, textureShare = { screens: () => [], window: () => null, windows: () => [] };'
    + 'const openWindows = () => [...env.wins.values()]; const streamServer = { broadcast() {}, peerCount: () => 0 }, redundancy = { withoutStart: (x) => x }; const mdFollowOf = (m) => m, mdFollowKey = (m) => JSON.stringify(m);'
    + src.replace(/currentConfig/g, 'env.st.cfg') + '; return { syncScreenScenes, meterWindow, followsProgram, relayMdFollow };');
  return Object.assign(f({ wins: new Map([[1, w1], [2, w2]]), D, displays: () => [A, B], st }), { w1, w2, st });
}

test('sabit sahne yalnız kendi ekranına ve yalnız değişince; ölçer ve MilkDrop lideri canlı ekran', () => {
  const cfg = { display: {}, scenes: [scene('s1')] };
  const h = harness(cfg);
  h.syncScreenScenes();
  assert.strictEqual(h.meterWindow(), h.w1);
  D.setPin(cfg.display, A, 's1', [A, B]);
  h.syncScreenScenes();
  h.syncScreenScenes();
  assert.deepStrictEqual(h.w1.log.map((x) => [x[0], x[1].id]), [['view-scene', 's1']]);
  assert.deepStrictEqual(h.w2.log, []);
  assert.strictEqual(h.meterWindow(), h.w2, 'ışıklar ve önizleme canlı sahneyi izler');
  h.relayMdFollow(null, { id: 'p' });
  assert.deepStrictEqual([h.w1.log.length, h.w2.log.map((x) => x[0])], [1, ['md-follow']]);
  // Sahne güncellenince yeniden, sabit kalkınca null
  h.st.cfg = Object.assign({}, cfg, { scenes: [{ id: 's1', name: 'x', data: { visualizer: { type: 'z' } } }] });
  h.syncScreenScenes();
  h.st.cfg = { display: { scenes: {} }, scenes: [] };
  h.syncScreenScenes();
  assert.deepStrictEqual(h.w1.log.map((x) => x[1] && x[1].data.visualizer.type), ['s1', 'z', null]);
  assert.strictEqual(h.meterWindow(), h.w1);
});

test('sabit sahne: karartma canlıdan gelir, zaman çizelgesi ekranı sürmez', () => {
  const V = require('../src/shared/stream-view.js');
  const { SCENE_KEYS } = require('../src/shared/schema.js');
  const env = { keys: SCENE_KEYS, defaults: window.SV.defaultConfig(), merge: window.SV.deepMerge, clone: window.SV.clone };
  const none = { scene: '', layers: [] };
  const raw = Object.assign(window.SV.defaultConfig(), { timelineComposition: { x: 1 } });
  const out = V.apply(raw, none, scene('s1'), env);
  assert.strictEqual(out.visualizer.type, 's1');
  assert.ok(!('timelineComposition' in out));
  assert.strictEqual(out.audio, raw.audio, 'sahneye ait olmayan ayar canlıdan');
  const black = Object.assign({}, raw, { isBlackout: true });
  assert.strictEqual(V.apply(black, none, scene('s1'), env), black);
});

test('çalan parça okuması ve web/Spout kaynakları sabitlenen sahne için de açık', () => {
  const M = read('src/main/main.js');
  const body = (n) => new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}').exec(M)[0];
  const run = (display) => {
    const media = { on: null, start() { this.on = true; }, stop() { this.on = false; } };
    const cfg = { display, scenes: [{ id: 's1', data: { visualizer: { type: 'nowplaying' }, layers: [], nowplaying: { source: 'system' } } }], visualizer: { type: 'bars' } };
    new Function('currentConfig', 'displayScenes', 'getDisplayList', 'mediaSession', 'let adminWantsNowPlaying = false; const SHOTS = false, BRIDGE_ONLY = false, bridge = {}, streamServer = {};'
      + /const pinnedSceneData = [^\n]*/.exec(M)[0] + body('wantsNowPlaying') + body('syncNowPlaying') + ';syncNowPlaying();')(cfg, D, () => [A, B], media);
    return media.on;
  };
  const display = {};
  assert.strictEqual(run(display), false);
  D.setPin(display, B, 's1', [A, B]);
  assert.strictEqual(run(display), true);
  assert.match(M, /const pinned = pinnedSceneData\(\);/);
});

test('sayfa açılışı: yapılandırma ile dinleyicisi arasında başka bekleme yok', () => {
  const V = read('src/visualizer/visualizer.js');
  const a = V.indexOf('await window.api.requestConfig()') + 5;
  const b = V.indexOf('window.api.onConfig((c)');
  assert.ok(a > 5 && b > a);
  assert.ok(!/\bawait\b/.test(V.slice(a, b)), 'arada gelen ayar kaybolurdu');
  assert.ok(V.indexOf('window.api.requestViewScene())') < a, 'sahne önce');
});
