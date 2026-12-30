/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const M = require('../../src/mobile/midi-map.js');

const T = { 'visualizer.glow': { min: 0, max: 1 }, 'visualizer.barCount': { min: 16, max: 160, int: true }, 'milkdrop.mesh': { steps: [24, 32, 48, 64] } };
function rig(maps) {
  const v = { 'visualizer.glow': 0.5, 'visualizer.barCount': 64, 'milkdrop.mesh': 24 };
  const log = [];
  const e = M.create({ target: (k) => T[k] || null, read: (p) => v[p], value: (p, x) => { v[p] = x; }, act: (k) => log.push(k), hold: (id, on) => log.push(id + (on ? '+' : '-')) });
  return { v, log, e, feed: (b, port, known) => { const p = M.parse(b); if (p) e.feed(p, maps, port, known); } };
}

test('yalnız CC ve nota okunur; hızı sıfır nota bırakmadır', () => {
  assert.strictEqual(M.parse([0xf8]), null);
  assert.strictEqual(M.parse([0xe0, 1, 2]), null);
  assert.deepStrictEqual(M.parse([0xb3, 7, 127]), { kind: 'cc', channel: 4, num: 7, raw: 127, on: true });
  assert.strictEqual(M.parse([0x90, 60, 0]).on, false);
  assert.strictEqual(M.parse([0x80, 60, 64]).on, false);
});

test('kaydırıcı: aralık, ters aralık, tam sayı ve kademeler', () => {
  const r = rig([{ id: 'a', kind: 'cc', cc: 7, channel: 0, target: 'visualizer.glow', min: 1, max: 0 }, { id: 'b', kind: 'cc', cc: 8, channel: 2, target: 'visualizer.barCount' }, { id: 'c', kind: 'cc', cc: 9, target: 'milkdrop.mesh' }]);
  r.feed([0xb0, 7, 127]);
  assert.strictEqual(r.v['visualizer.glow'], 0);
  r.feed([0xb0, 8, 127]); // kanal 1: eşleme kanal 2'yi dinliyor
  assert.strictEqual(r.v['visualizer.barCount'], 64);
  r.feed([0xb1, 8, 127]);
  assert.strictEqual(r.v['visualizer.barCount'], 160);
  r.feed([0xb0, 9, 127]);
  assert.strictEqual(r.v['milkdrop.mesh'], 64);
});

test('eylem yükselirken bir kez; bırakıp basınca yeniden', () => {
  const r = rig([{ id: 'a', kind: 'note', cc: 1, target: 'action:blackout' }, { id: 'b', kind: 'cc', cc: 1, target: 'action:nextScene' }]);
  r.feed([0x90, 1, 100]); r.feed([0x90, 1, 90]); r.feed([0x80, 1, 0]); r.feed([0x90, 1, 100]);
  for (const x of [10, 70, 90, 127, 60, 100]) r.feed([0xb0, 1, x]);
  assert.deepStrictEqual(r.log, ['action:blackout', 'action:blackout', 'action:nextScene', 'action:nextScene']);
});

test('anlık efekt basılıyken sürer; aygıt çıkınca bırakılır', () => {
  const maps = [{ id: 'a', kind: 'note', cc: 1, target: 'fx:flash' }];
  const r = rig(maps);
  r.feed([0x90, 1, 100]); r.feed([0x80, 1, 0]); r.feed([0x90, 1, 100]);
  r.e.release(maps);
  r.e.release(maps);
  assert.deepStrictEqual(r.log, ['flash+', 'flash-', 'flash+', 'flash-']);
});

test('sonsuz düğme tam sayıda ve kademede takılmaz, elle değişen değerden sürer', () => {
  const r = rig([{ id: 'a', kind: 'cc', cc: 1, target: 'visualizer.barCount', relative: 'twos-complement', min: 60, max: 70 }, { id: 'b', kind: 'cc', cc: 2, target: 'milkdrop.mesh', relative: 'twos-complement' }]);
  for (let i = 0; i < 60; i++) r.feed([0xb0, 1, 1]);
  assert.strictEqual(r.v['visualizer.barCount'], 69);
  for (let i = 0; i < 60; i++) r.feed([0xb0, 2, 1]);
  assert.ok(r.v['milkdrop.mesh'] > 32);
  r.v['visualizer.barCount'] = 61;
  r.feed([0xb0, 1, 127]);
  assert.ok(r.v['visualizer.barCount'] <= 61);
});

test('basma gücü istenirse nota değeri; bilinmeyen aygıt ve hedef', () => {
  const r = rig([{ id: 'a', kind: 'note', cc: 1, target: 'visualizer.glow', velocity: true, deviceId: 'pc' }, { id: 'b', kind: 'note', cc: 1, target: 'action:' }, { id: 'c', kind: 'note', cc: 1, target: 'yok.boyle' }]);
  r.feed([0x90, 1, 127], 'tel', ['tel']); // yedekten gelen kimlik bu telefonda yok: dinlenir
  assert.strictEqual(r.v['visualizer.glow'], 1);
  r.feed([0x90, 1, 1], 'tel', ['tel', 'pc']); // o aygıt takılı: yalnız o
  assert.strictEqual(r.v['visualizer.glow'], 1);
});

test('bayt akışı iletilere bölünüyor: running status, yarım ileti, araya giren saat, SysEx', () => {
  const f = M.framer();
  assert.deepStrictEqual(f([0xb0, 7, 10, 7, 11, 0xf8, 7]), [[0xb0, 7, 10], [0xb0, 7, 11]]);
  assert.deepStrictEqual(f([12, 0xf0, 1, 2, 3, 0xf7, 5, 6]), [[0xb0, 7, 12]]);
  assert.deepStrictEqual(f([0xc1, 5, 0x91, 60, 0xf8, 100]), [[0xc1, 5], [0x91, 60, 100]]);
});

test('MIDI uygulamanın kendi okuyucusundan gelir; kapanınca dinleme de kapanır', async () => {
  const vm = require('vm');
  const fs = require('fs');
  const at = (f) => require('path').join(__dirname, '../..', f);
  const src = fs.readFileSync(at('src/mobile/shell-midi.js'), 'utf8');
  // WebView'in Web MIDI'si aygıt görünüp kaybolunca uygulamayı çökertiyor
  assert.ok(!src.includes('requestMIDIAccess'));
  assert.match(fs.readFileSync(at('android/app/src/main/java/com/cayadev/visualizer/midi/MidiIn.kt'), 'utf8'), /catch \(e: RuntimeException\)/);
  const cfg = { control: { midi: { enabled: true, mappings: [{ id: 'a', kind: 'note', cc: 1, target: 'fx:flash' }] } } };
  const log = [];
  let onPorts = null;
  let onData = null;
  let vis = null;
  const document = { addEventListener: (n, f) => { vis = f; }, visibilityState: 'visible' };
  const host = {
    config: { get: () => cfg, local: () => cfg, ready: () => Promise.resolve() }, target: { get: () => ({}), onChange() {} },
    momentary: (l) => log.push('fx:' + l),
    midi: { start: () => { log.push('aç'); return Promise.resolve(); }, stop: () => { log.push('kapat'); return Promise.resolve(); }, onPorts: (f) => { onPorts = f; }, onData: (f) => { onData = f; } },
    midiBt: { onChange() {}, open: () => Promise.resolve({}) },
  };
  const w = { SVMidiMap: M, SVShellUI: {}, SVShell: { h() {}, icon() {}, A: () => host, softRefresh() {} } };
  vm.runInNewContext(src, { window: w, document, navigator: {}, setTimeout, clearTimeout, Date });
  await new Promise((r) => setTimeout(r, 5));
  onPorts({ ports: [{ id: 'Pad#0', name: 'Pad' }] });
  assert.strictEqual(w.SVShellMidi.sub(), 'Pad');
  onData({ id: 'Pad#0', bytes: [0x90, 1, 100] });
  onPorts({ ports: [] }); // kablo çekildi: efekt bırakılır
  document.visibilityState = 'hidden';
  vis();
  onData({ id: 'Pad#0', bytes: [0x90, 1, 100] });
  assert.deepStrictEqual(log, ['aç', 'fx:flash', 'fx:', 'kapat']);
});

test('hedef değişince basılı efekt basıldığı yerde bırakılıyor', () => {
  const vm = require('vm');
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../src/mobile/shell-midi.js'), 'utf8');
  let pc = false;
  let change = null;
  const log = [];
  const cfg = { control: { midi: { enabled: true, mappings: [{ id: 'a', kind: 'note', cc: 1, target: 'fx:flash' }] } } };
  const host = { config: { get: () => cfg, local: () => cfg }, target: { get: () => ({ target: pc ? 'pc' : 'phone' }), onChange: (f) => { change = f; } }, momentary: (l) => log.push('tel:' + l) };
  const w = { SVMidiMap: M, SVShellUI: {}, SVShell: { h() {}, icon() {}, A: () => host }, SVShellLive: { hold: (id, on) => log.push('pc:' + id + (on ? '+' : '-')) } };
  vm.runInNewContext(src, { window: w, document: { addEventListener() {} }, navigator: {}, setTimeout, Date });
  const flip = () => { pc = !pc; change(); change(); };
  w.SVShellMidi._feed([0x90, 1, 100]);
  flip();
  w.SVShellMidi._feed([0x90, 1, 100]);
  flip();
  assert.deepStrictEqual(log, ['tel:flash', 'tel:', 'pc:flash+', 'pc:flash-']);
});

test('MIDI bileşenleri zorunlu sayılmaz, tarama ve konum izni yok', () => {
  const x = require('fs').readFileSync(require('path').join(__dirname, '../app/src/main/AndroidManifest.xml'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(!/BLUETOOTH_SCAN|ACCESS_(FINE|COARSE)_LOCATION/.test(x));
  for (const f of ['hardware.bluetooth"', 'hardware.bluetooth_le"', 'software.midi"', 'software.companion_device_setup"']) assert.match(x, new RegExp('android\\.' + f.replace('.', '\\.') + ' android:required="false"'));
});
