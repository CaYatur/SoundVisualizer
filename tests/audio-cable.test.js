/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses kablosuna aktarma: kurallar, çıkışa bağlanma ve ana süreç parçası. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const R = require('../src/shared/cable-audio.js');
const { createBinder } = require('../src/cable-audio/cable-core.js');
const { createCable, HELP_URL } = require('../src/main/audio-cable.js');

const CABLE = { id: 'c1', label: 'CABLE Input (VB-Audio Virtual Cable)' };
const CABLE_REC = 'CABLE Output (VB-Audio Virtual Cable)';
const SPK = { id: 's1', label: 'Hoparlör (Logitech G733 Gaming Headset) (046d:0ab5)' };
const DEF = { id: 'default', label: 'Varsayılan - Hoparlör (Logitech G733 Gaming Headset) (046d:0ab5)' };
const LIST = [DEF, SPK, CABLE];
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('kablo adları: bilinen markalar tanınır, gerçek hoparlör kablo sayılmaz', () => {
  for (const n of [CABLE.label, 'VoiceMeeter Input (VB-Audio VoiceMeeter VAIO)', 'Line 1 (Virtual Audio Cable)', 'CABLE-A Input (VB-Audio Cable A)', 'Hi-Fi Cable Input (VB-Audio Hi-Fi Cable)']) assert.ok(R.isCable(n), n);
  for (const n of [SPK.label, 'Hoparlör (Realtek(R) Audio)', 'NVIDIA Output (NVIDIA High Definition Audio)', 'SteelSeries (Arctis Vacuum)', 'NVIDIA Virtual Audio Device (Wave Extensible) (WDM)', 'Headphones (Oculus Virtual Audio Device)', '']) assert.ok(!R.isCable(n), n);
  assert.strictEqual(R.driverOf('Hoparlör (2- Realtek(R) Audio)'), 'realtek(r) audio');
  assert.strictEqual(R.clean(SPK.label), 'Hoparlör (Logitech G733 Gaming Headset)');
});

test('Voicemod: kablo sayılır, öbür ucu döngü denetiminde tanınır, kendiliğinden seçilmez', () => {
  const vm = 'Dummy Output (Voicemod)';
  assert.ok(R.isCable(vm) && R.isChatMic(vm));
  assert.ok(!R.isChatMic(CABLE.label));
  assert.strictEqual(R.captureBlock({ output: vm, sources: ['Mikrofon (Voicemod)'], defaultLabel: SPK.label }), 'source');
  assert.match(read('src/admin/cable-panel.js'), /plain = cables\.filter\(\(d\) => !R\(\)\.isChatMic\(d\.label\)\);\s+if \(next && !v\.device && plain\.length === 1\) choose\(plain\[0\]\)/);
});

test('ayar sınırlardan geçer', () => {
  assert.deepStrictEqual(R.normalize(null), { enabled: false, device: '', deviceLabel: '', volume: 1, latencyMs: 80 });
  const n = R.normalize({ enabled: 1, device: 5, volume: 9, latencyMs: 1 });
  assert.deepStrictEqual([n.enabled, n.device, n.volume, n.latencyMs], [false, '', 1, 40]);
  assert.strictEqual(R.normalize({ volume: 0 }).volume, 0);
  assert.match(read('src/shared/defaults.js'), /audioCable: \{ enabled: false, device: '', deviceLabel: '', volume: 1, latencyMs: 80 \}/);
});

test('çıkış seçimi: kimlik, sonra tek eşleşen ad; bulunmazsa başka çıkışa düşülmez', () => {
  assert.strictEqual(R.resolve(LIST, 'c1', '').id, 'c1');
  assert.strictEqual(R.resolve(LIST, 'eski', CABLE.label).id, 'c1');
  assert.strictEqual(R.resolve(LIST, 'eski', 'Yok (Yok)'), null);
  assert.strictEqual(R.resolve([DEF], 'default', DEF.label), null);
  assert.strictEqual(R.resolve([CABLE, { id: 'c2', label: CABLE.label }], 'eski', CABLE.label), null, 'iki aynı ad: tahmin edilmez');
  assert.strictEqual(R.defaultOutput(LIST).id, 's1');
  assert.strictEqual(R.defaultOutput([SPK]), null);
});

test('döngü: varsayılan çıkış kablo, kaynak kablonun bir ucu, varsayılan bilinmiyor', () => {
  const o = { output: CABLE.label, defaultLabel: SPK.label };
  const b = (sources, x) => R.captureBlock(Object.assign({}, o, { sources }, x));
  assert.strictEqual(b(['default']), '');
  assert.strictEqual(b(['default'], { defaultLabel: CABLE.label }), 'default');
  assert.strictEqual(b(['default'], { defaultLabel: '' }), 'unknown');
  assert.strictEqual(b([CABLE_REC]), 'source');
  assert.strictEqual(b([CABLE.label]), 'source');
  assert.strictEqual(b([{ kind: 'app', mode: 'exclude', match: 'spotify' }]), 'exclude');
  assert.strictEqual(b([{ kind: 'app', mode: 'exclude', match: 'x', self: true }]), '', 'kendimizi hariç tutan sistem sesi döngü değil');
  assert.strictEqual(b(['Mikrofon (Realtek(R) Audio)', { kind: 'app', name: 'Spotify' }], { defaultLabel: '' }), '');
  assert.strictEqual(b(['Mikrofon (Realtek(R) Audio)'], { output: 'Hoparlör (Realtek(R) Audio)' }), '', 'kablo olmayan aygıtın mikrofonu döngü değil');
  assert.strictEqual(R.timelineBlock({ carried: true }), 'carried');
  assert.strictEqual(R.timelineBlock({ sink: 'c1', device: 'c1', output: CABLE.label, defaultLabel: SPK.label }), 'default');
  assert.strictEqual(R.timelineBlock({ sink: '', device: 'c1', output: CABLE.label, defaultLabel: CABLE.label }), 'default');
  assert.strictEqual(R.timelineBlock({ sink: '', device: 'c1', output: CABLE.label, defaultLabel: SPK.label }), '');
});

function binderRig(setSink) {
  const log = [];
  const b = createBinder({ rules: R, mute: (on) => log.push(on ? 'sus' : 'ac'), setSink: async (id) => { log.push('bagla ' + id); if (setSink) await setSink(id); } });
  return { b, log };
}
test('çalıcı: ses ancak çıkış onaylanınca açılır; hata ve kayıpta susar, geri gelince bağlanır', async () => {
  const a = binderRig();
  await a.b.want('c1', CABLE.label);
  assert.deepStrictEqual([a.b.status().state, a.log.indexOf('ac')], ['missing', -1]);
  await a.b.devices(LIST);
  assert.strictEqual(a.b.status().state, 'open');
  assert.deepStrictEqual(a.log.slice(-3), ['sus', 'bagla c1', 'ac']);
  await a.b.devices([DEF, SPK]);
  assert.deepStrictEqual([a.b.status().state, a.b.status().open, a.log[a.log.length - 1]], ['missing', false, 'sus']);
  await a.b.devices([DEF, SPK, { id: 'yeni', label: CABLE.label }]);
  assert.deepStrictEqual([a.b.status().state, a.log[a.log.length - 2]], ['open', 'bagla yeni']);

  let bad = true;
  const e = binderRig(() => { if (bad) throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); });
  await e.b.devices(LIST);
  await e.b.want('c1', '');
  assert.deepStrictEqual([e.b.status().state, e.b.status().error, e.log[e.log.length - 1]], ['error', 'NotAllowedError', 'sus']);
  bad = false;
  await e.b.devices(LIST);
  assert.strictEqual(e.b.status().state, 'open', 'aygıt listesi değişince yeniden denenir');
});
test('çalıcı: bağlanırken seçim değişirse eski çıkışta ses açılmaz', async () => {
  let go;
  const r = binderRig((id) => (id === 's1' ? new Promise((x) => { go = x; }) : null));
  await r.b.devices(LIST);
  const p = r.b.want('s1', '');
  r.b.want('c1', '');
  go();
  await p;
  assert.deepStrictEqual(r.log.filter((x) => x !== 'sus'), ['bagla s1', 'bagla c1', 'ac']);
});

function rig(over) {
  const w = { sent: [], dead: false, on() {}, isDestroyed: () => w.dead, destroy() { w.dead = true; } };
  w.webContents = { on() {}, send: (ch, m) => w.sent.push([ch, m]) };
  const s = Object.assign({ sources: ['default'], carried: false, sink: '', wanted: 0, made: 0, last: null }, over);
  const c = createCable({ platform: s.platform || 'win32', blocked: !!s.blocked, createWindow: () => { s.made++; w.dead = false; return w; },
    sources: () => s.sources, carried: () => s.carried, timelineSink: () => s.sink, onStatus: (x) => { s.last = x; }, onWanted: () => { s.wanted++; } });
  const open = () => { c.onReady(w.webContents); c.onOutputs(w.webContents, LIST); c.onPlayer(w.webContents, { state: 'open', label: CABLE.label }); };
  return { c, w, s, open, pcm: () => w.sent.filter((x) => x[0] === 'cable-audio:pcm').map((x) => x[1].src) };
}
const ON = { enabled: true, device: 'c1', deviceLabel: CABLE.label };
const PCM = Buffer.alloc(8);

test('ana süreç: başka platformda, öz testte ve kapalıyken pencere açılmaz', () => {
  for (const [o, cfg] of [[{ platform: 'darwin' }, ON], [{ blocked: true }, ON], [{}, { enabled: true }], [{}, { device: 'c1' }]]) {
    const x = rig(o);
    x.c.sync(cfg);
    assert.deepStrictEqual([x.s.made, x.c.wanted(), x.c.capture(PCM, 48000, 2)], [0, false, false]);
  }
});
test('ana süreç: ses yalnız çıkış açıkken gider; döngüde yakalama durur, telefon sürer', () => {
  const x = rig();
  x.c.sync(ON);
  assert.deepStrictEqual([x.s.made, x.s.wanted, x.c.capture(PCM, 48000, 2)], [1, 1, false]);
  x.open();
  assert.strictEqual(x.c.capture(PCM, 48000, 2), true);
  x.s.sources = [CABLE_REC];
  assert.strictEqual(x.c.capture(PCM, 48000, 2), false);
  assert.strictEqual(x.c.status().block, 'source');
  assert.strictEqual(x.c.remote(PCM, 48000, 1), true);
  x.c.onPlayer(x.w.webContents, { state: 'missing' });
  assert.strictEqual(x.c.remote(PCM, 48000, 1), false);
  assert.deepStrictEqual(x.pcm(), ['capture', 'remote']);
  x.c.onPlayer({}, { state: 'open' });
  assert.strictEqual(x.c.status().state, 'missing', 'yabancı pencerenin iletisi sayılmaz');
});
test('ana süreç: aktarırken varsayılan çıkış kabloya çevrilirse yakalama hemen durur', () => {
  const x = rig();
  x.c.sync(ON);
  x.open();
  assert.strictEqual(x.c.capture(PCM, 48000, 2), true);
  x.c.onOutputs(x.w.webContents, [{ id: 'default', label: 'Default - ' + CABLE.label }, SPK, CABLE]);
  assert.deepStrictEqual([x.c.capture(PCM, 48000, 2), x.c.timeline(PCM, 48000), x.c.status().block], [false, false, 'default']);
  assert.match(read('src/cable-audio/player.js'), /setInterval\(listOutputs, 2500\)/);
});
test('ana süreç: döngü denetimi gerçekte açık olan çıkışın adını kullanır', () => {
  const x = rig({ sources: ['Yeni Ad (Aygıt)'] });
  x.c.sync({ enabled: true, device: 's9', deviceLabel: 'Eski Ad (Aygıt)' });
  x.open();
  x.c.onPlayer(x.w.webContents, { state: 'open', label: 'Yeni Ad (Aygıt)' });
  assert.strictEqual(x.c.status().block, 'source');
});
test('ana süreç: zaman çizelgesi bir kez gider', () => {
  const x = rig({ carried: true });
  x.c.sync(ON);
  x.open();
  assert.strictEqual(x.c.timeline(PCM, 48000), false, 'yakalama zaten taşıyor');
  x.s.carried = false;
  assert.strictEqual(x.c.timeline(PCM, 48000), true);
  x.s.sink = 'c1';
  assert.strictEqual(x.c.timeline(PCM, 48000), false, 'çizelge zaten kabloda çalıyor');
});
test('ana süreç: ayar değişince yeniden kurulmaz; kapanınca pencere gider ve geri açılmaz', () => {
  const x = rig();
  x.c.sync(ON);
  x.open();
  x.c.sync(Object.assign({ volume: 0.5 }, ON));
  assert.strictEqual(x.s.made, 1);
  assert.strictEqual(x.w.sent.filter((m) => m[0] === 'cable-audio:config').pop()[1].volume, 0.5);
  x.c.close();
  assert.ok(x.w.dead);
  x.c.sync(ON);
  assert.strictEqual(x.s.made, 1);
});

test('bağlantılar: yakalama, telefon, köprü ve çizelge besler; kart yalnız Windows; ajan ve telefon yazamaz', () => {
  const main = read('src/main/main.js');
  assert.match(main, /blocked: SMOKE \|\| SHOTS \|\| BRIDGE_ONLY/);
  assert.match(main, /if \(audioCable\.wanted\(\)\) return true;/);
  assert.match(main, /function bridgePcmWanted\(\) \{[^}]*audioCable\.wanted\(\)/);
  assert.match(main, /audioCable\.capture\(buf, sr, ch\)/);
  assert.match(main, /audioCable\.timeline\(b,/);
  assert.strictEqual(main.split('audioCable.remote(').length - 1, 2);
  assert.match(main, /ipcMain\.handle\('cable:help', \(\) => shell\.openExternal\(CABLE_HELP_URL\)/);
  assert.match(HELP_URL, /^https:\/\/vb-audio\.com\//);
  assert.match(read('src/admin/admin.js'), /id: 'audioCable',\s+category: 'audio',[\s\S]{0,60}wide: true,\s+show: isWindows,/);
  assert.match(read('src/web-app/web-host.js'), /audioCable: false,/);
  assert.match(read('src/admin/admin.js'), /incoming\.audioCable = JSON\.parse\(JSON\.stringify\(cfg\.audioCable\)\)/, 'içe aktarılan ayar bu makinenin seçimini değiştirmez');
  assert.match(read('src/shared/mcp.js'), /audioCable: 'never'/);
  assert.ok(require('../src/main/link-live.js').PRIVATE_KEYS.includes('audioCable'));
});
