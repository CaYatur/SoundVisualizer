/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* İKİNCİ EKRAN (OutputHub.kt, android-host.js "İKİNCİ EKRAN"). İki sayfa birbirine
   uygulama olmadan bağlanır: telefonun `outputRelay` istekleri öteki sayfaya olay olur. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));

function page(output) {
  const sent = [];
  const native = { postMessage: (m) => { if (typeof m === 'string') sent.push(JSON.parse(m)); } };
  const window = { __SV_ANDROID: { debug: true, page: 'src/visualizer/index.html', output }, SVNative: native, screen: { width: 640, height: 360 }, devicePixelRatio: 3 };
  const ctx = { window, console, performance, Promise, JSON, Map, Object, Uint8Array, Int16Array, Float32Array, Array, Error, Date, setTimeout, clearTimeout, btoa, atob, String, Number, Math };
  vm.createContext(ctx);
  vm.runInContext(read('src/mobile/android-host.js'), ctx);
  const say = (o) => native.onmessage({ data: JSON.stringify(o) });
  return { w: window, sent, evt: (ev, v) => say({ t: 'evt', ev, v }), reqs: (op) => sent.filter((m) => m.op === op).map((m) => m.a) };
}
function pair() {
  const phone = page(false);
  const tv = page(true);
  let n = 0;
  const pump = () => { const r = phone.reqs('outputRelay'); for (; n < r.length; n++) tv.evt('relay', plain(r[n])); };
  return { phone, tv, pump };
}
const CFG = { layers: [{ id: 'a' }, { id: 'b' }], postfx: [{ id: 'p' }], timeline: { enabled: true, tracks: [] }, power: { renderScale: 1, fpsCap: 30, maxRes: '720', outputRes: '1080' } };
const OPEN = { open: true, display: 2, displays: [{ id: 2, name: 'TV', width: 1920, height: 1080 }] };

test('çıkış açıkken telefonun motoru boş sahne alır, kayıtlı ayar değişmez', () => {
  const { phone } = pair();
  const got = [];
  phone.w.api.onConfig((c) => got.push(plain(c)));
  phone.w.__svHost.pushConfig(plain(CFG));
  phone.evt('output', OPEN);
  assert.deepStrictEqual(got.at(-1).layers, []);
  assert.deepStrictEqual(got.at(-1).postfx, []);
  assert.strictEqual(got.at(-1).timeline.enabled, false);
  assert.strictEqual(phone.w.SVAndroid.config.get().layers.length, 2);
  phone.evt('output', { open: false, display: null, displays: [] });
  assert.strictEqual(got.at(-1).layers.length, 2, 'kapanınca sahne geri gelir');
});

test('kapalıyken hiçbir şey aktarılmaz', () => {
  const { phone } = pair();
  phone.w.__svHost.pushConfig(plain(CFG));
  phone.w.SVAndroid.showClock({ epoch: 1, playing: true });
  assert.strictEqual(phone.reqs('outputRelay').length, 0);
});

test('geç açılan çıkış ayarı, saati ve parçayı dinlemeye başlamadan önce gelse de alır', async () => {
  const { phone, tv, pump } = pair();
  phone.w.__svHost.pushConfig(plain(CFG));
  phone.w.SVAndroid.showClock({ epoch: 123, playing: true });
  phone.evt('playerState', { has: true, playing: true, title: 'Şarkı', position: 5000, duration: 60000 });
  phone.evt('output', OPEN);
  const first = tv.w.api.requestConfig();
  assert.strictEqual(tv.reqs('outputHello').length, 1);
  phone.evt('outputReady', null);
  pump();
  const cfg = await first;
  assert.strictEqual(cfg.layers.length, 2);
  let clock = null; let song = null;
  tv.w.api.onShowClock((a) => { clock = a; });
  tv.w.api.onNowPlaying((s) => { song = s; });
  assert.strictEqual(clock.epoch, 123);
  assert.strictEqual(song.title, 'Şarkı');
  const patches = [];
  tv.w.api.onConfigPatch((p) => patches.push(p));
  phone.w.SVAndroid.config.patch({ layers: [{ id: 'c' }] });
  pump();
  assert.strictEqual(patches.at(-1).layers[0].id, 'c');
});

test('çıkışın çözünürlüğü telefonun sınırından ayrı', async () => {
  const { phone, tv, pump } = pair();
  phone.w.__svHost.pushConfig(plain(CFG));
  phone.evt('output', OPEN);
  const c = tv.w.api.requestConfig();
  phone.evt('outputReady', null);
  pump();
  // Ekranın kısa kenarı 1080 px: 720 sınırı 0,667'ye indirirdi, 1080 indirmez
  assert.strictEqual((await c).power.renderScale, 1);
});

test('çizelge kaynağı seçiliyken TV demo ses üretmez, bırakılınca demo sürer', async () => {
  const { phone, tv, pump } = pair();
  phone.w.__svHost.pushConfig(plain(CFG));
  phone.evt('output', OPEN);
  tv.w.api.requestConfig();
  phone.w.SVAndroid.audio.timeline(true);
  phone.evt('outputReady', null);
  pump();
  assert.strictEqual(tv.w.__svHost.state.source, 'timeline');
  phone.w.SVAndroid.audio.timeline(false);
  pump();
  assert.strictEqual(tv.w.__svHost.state.source, 'demo');
});

test('TV\'nin gösterdiği MilkDrop preseti telefondaki ölçere yazılır', () => {
  const { phone, tv } = pair();
  phone.evt('output', OPEN);
  tv.w.api.sendAudioMeter({ level: 0.5, mdPreset: { id: 'x', name: 'Ad' } });
  tv.w.api.sendAudioMeter({ level: 0.6, mdPreset: { id: 'x', name: 'Ad' } });
  const r = tv.reqs('outputMeter');
  assert.strictEqual(r.length, 1, 'yalnız değişince');
  phone.evt('outputMeter', r[0]);
  let m = null;
  phone.w.SVAndroid.onMeter((v) => { m = v; });
  phone.w.api.sendAudioMeter({ level: 0.2, mdPreset: null });
  assert.strictEqual(m.mdPreset.name, 'Ad');
  assert.strictEqual(m.level, 0.2);
});

test('çıkış sayfası yalnız okuyabilir', () => {
  const kt = read('android/app/src/main/java/com/cayadev/visualizer/OutputHub.kt');
  const list = kt.slice(kt.indexOf('val READ = setOf('), kt.indexOf(')', kt.indexOf('val READ = setOf(')));
  const ops = [...list.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  assert.ok(ops.length >= 8);
  for (const op of ops) assert.doesNotMatch(op, /Write|Set|Start|Open|Remove|Save|Apply|Send/, op);
});

/* CANLI KAYIT (record/LiveRecord.kt): aynı ikinci sayfa, sanal ekranda */
test('kayıt sayfası sahneyi çizince haber verir; ekranın gücü kayıttan bağımsız', async () => {
  const native = { postMessage: (m) => { if (typeof m === 'string') sent.push(JSON.parse(m)); } };
  const sent = [];
  const window = { __SV_ANDROID: { debug: true, page: 'src/visualizer/index.html', output: true }, SVNative: native, screen: { width: 1280, height: 720 }, devicePixelRatio: 1, SVStage: { stack: () => ({ entries: [1, 2] }) } };
  const ctx = { window, console, performance, Promise, JSON, Map, Object, Uint8Array, Int16Array, Float32Array, Array, Error, Date, setTimeout, clearTimeout, btoa, atob, String, Number, Math, isFinite, location: { search: '?embed=1&svOut=1&svRec=60' }, requestAnimationFrame: (f) => setTimeout(f, 0) };
  vm.createContext(ctx);
  vm.runInContext(read('src/mobile/android-host.js'), ctx);
  const first = window.api.requestConfig();
  native.onmessage({ data: JSON.stringify({ t: 'evt', ev: 'relay', v: { k: 'config', s: JSON.stringify(CFG) } }) });
  for (let i = 0; i < 100 && !sent.some((m) => m.op === 'outputDrawn'); i++) await new Promise((r) => setTimeout(r, 10));
  assert.strictEqual(sent.filter((m) => m.op === 'outputDrawn').length, 1);
  assert.strictEqual((await first).power.fpsCap, 60);
});

test('kayıtta çizelgenin sesi uygulamaya gider, kayıt yokken gitmez', () => {
  const { phone } = pair();
  const A = phone.w.SVAndroid;
  A.audio.timeline(true);
  A.audio.timelinePcm(new Float32Array([0, 1, -1, 2]), 44100);
  assert.strictEqual(phone.reqs('recordPcm').length, 0);
  phone.evt('output', Object.assign({}, OPEN, { rec: { ready: true, ms: 0, fps: 30 } }));
  A.audio.timelinePcm(new Float32Array([0, 1, -1, 2]), 44100);
  const [r] = phone.reqs('recordPcm');
  assert.strictEqual(r.rate, 44100);
  const b = Buffer.from(r.s, 'base64');
  assert.deepStrictEqual([0, 2, 4, 6].map((i) => b.readInt16LE(i)), [0, 32767, -32767, 32767]);
});

test('kayıt sonucu ve durumu sayfaya ulaşır', () => {
  const { phone } = pair();
  const done = [];
  phone.w.SVAndroid.output.onRecorded((v) => done.push(plain(v)));
  phone.evt('output', Object.assign({}, OPEN, { rec: { ready: false, ms: 0, fps: 30 } }));
  assert.strictEqual(phone.w.SVAndroid.output.get().rec.ready, false);
  phone.evt('recordDone', { uri: 'content://x', name: 'a.mp4', ms: 5000 });
  phone.evt('output', { open: false, display: null, displays: [] });
  assert.strictEqual(phone.w.SVAndroid.output.get().rec, null);
  assert.strictEqual(done[0].name, 'a.mp4');
});

test('sahnede dokunma: çıkış açıkken parmak oraya gider, geç açılan çıkış görünümü alır', () => {
  const { phone, tv, pump } = pair();
  const got = { phone: [], tv: [] };
  for (const [k, pg] of [['phone', phone], ['tv', tv]]) {
    pg.w.document = {};
    pg.w.SVSceneTouch = { layer: () => ({ take: (m) => got[k].push(plain(m)), feed() {} }) };
  }
  phone.w.__svHost.pushConfig(plain(CFG));
  const v = { x: 0, y: 0, s: 2, a: 0 };
  phone.w.SVAndroid.touch.send({ p: [1, 'down', 0.5, 0.5] });
  phone.w.SVAndroid.touch.send({ v });
  assert.deepStrictEqual(got.phone, [{ p: [1, 'down', 0.5, 0.5] }, { v }]);
  phone.evt('output', OPEN);
  phone.evt('outputReady', null);
  pump();
  assert.deepStrictEqual(got.tv, [{ v }], 'görünüm sonradan açılan çıkışa da gider');
  phone.w.SVAndroid.touch.send({ p: [2, 'down', 0.1, 0.2] });
  pump();
  assert.deepStrictEqual(got.tv.at(-1), { p: [2, 'down', 0.1, 0.2] });
  assert.strictEqual(got.phone.length, 2, 'telefonda ikinci kez çizilmez');
});
