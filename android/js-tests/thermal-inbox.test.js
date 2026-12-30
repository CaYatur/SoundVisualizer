/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ISINMAYA GÖRE KALİTE, PAYLAŞ İLE AÇMA VE KISAYOLLAR */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const T = require('../../src/mobile/thermal.js');
const JAVA = 'android/app/src/main/java/com/cayadev/visualizer/';

test('ısı: kademe hemen iner, birer birer ve bekleyerek çıkar', () => {
  const t = T.create({ holdMs: 1000 });
  assert.strictEqual(t.set(1, 0), false, 'hafif ısınmada değişiklik yok');
  assert.strictEqual(t.set(3, 10), true);
  assert.strictEqual(t.state.level, 2);
  assert.strictEqual(t.set(0, 5000), false, 'soğuma o andan sayılır');
  assert.strictEqual(t.wait(5000), 1000);
  assert.strictEqual(t.step(5999), false);
  assert.strictEqual(t.step(6000), true);
  assert.strictEqual(t.state.level, 1);
  assert.strictEqual(t.step(6500), false);
  assert.strictEqual(t.step(7000), true);
  assert.strictEqual(t.state.level, 0);
  assert.strictEqual(t.wait(7000), 0);
});

test('ısı: beklerken yeniden ısınırsa sayaç baştan', () => {
  const t = T.create({ holdMs: 1000 });
  t.set(2, 0);
  t.set(0, 100);
  t.set(2, 900);
  assert.strictEqual(t.state.level, 1);
  t.set(0, 1000);
  assert.strictEqual(t.step(1500), false);
  assert.strictEqual(t.step(2000), true);
});

test('ısı: ayar yalnız aşağı çekiliyor, asıl nesne değişmiyor', () => {
  const p = { fpsCap: 0, renderScale: 1, keepAwake: true };
  assert.strictEqual(T.apply(p, 0), p);
  assert.deepStrictEqual(T.apply(p, 1), { fpsCap: 30, adaptiveHold: true, renderScale: 0.85, keepAwake: true });
  assert.strictEqual(T.apply({ fpsCap: 12, renderScale: 0.5 }, 3).fpsCap, 12);
  assert.strictEqual(T.apply({ fpsCap: 12, renderScale: 0.5 }, 3).renderScale, 0.4);
  assert.strictEqual(T.apply({ renderScale: 0.3 }, 3).renderScale, 0.3, 'tabandan küçük seçim büyümez');
  assert.deepStrictEqual(p, { fpsCap: 0, renderScale: 1, keepAwake: true });
});

function host(page) {
  const sent = [];
  const native = { postMessage: (m) => sent.push(JSON.parse(m)) };
  const window = { __SV_ANDROID: { debug: true, page }, SVNative: native, devicePixelRatio: 1, screen: { width: 400, height: 800 } };
  const ctx = {
    window, console, performance: { now: () => 0 }, setInterval: () => 0, setTimeout: () => 0, clearTimeout() {},
    Promise, JSON, Map, Object, Uint8Array, Int16Array, Float32Array, ArrayBuffer, DataView, Array, Error, Math, WeakRef, WeakSet,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['src/shared/audio-spectrum.js', 'src/mobile/messages.js', 'src/mobile/audio-input.js', 'src/mobile/silence.js', 'src/mobile/thermal.js', 'src/mobile/android-host.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  const msg = (m) => native.onmessage({ data: JSON.stringify(m) });
  return { window, sent, event: (ev, v) => msg({ t: 'evt', ev, v }), answer: (id, v) => msg({ t: 'res', id, ok: true, v }) };
}

test('ısı: motora kısılmış ayar gidiyor, kayıtlı ayar aynı; dışa aktarma etkilenmiyor', () => {
  for (const [page, want] of [['src/visualizer/index.html', [24]], ['src/exporter/index.html', []]]) {
    const h = host(page);
    const cfg = { power: { fpsCap: 60, renderScale: 1, maxRes: 'native' } };
    h.window.SVAndroid.config.set(cfg);
    const got = [];
    h.window.api.onConfigPatch((p) => got.push(p.power.fpsCap));
    h.event('thermal', { status: 3 });
    assert.deepStrictEqual(got, want, page);
    assert.strictEqual(h.window.SVAndroid.config.local().power.fpsCap, 60);
  }
});

test('ısı: kapatılınca kalite düşmüyor', () => {
  const h = host('src/visualizer/index.html');
  h.window.SVAndroid.config.set({ power: { fpsCap: 60, renderScale: 1, maxRes: 'native', thermal: false } });
  const got = [];
  h.window.api.onConfigPatch((p) => got.push(p.power.fpsCap));
  h.event('thermal', { status: 4 });
  assert.deepStrictEqual(got, [60]);
  assert.strictEqual(h.window.SVAndroid.thermal(), 0);
});

test('kutu: gelen presetler motorun listesine fark olarak giriyor', async () => {
  const h = host('src/visualizer/index.html');
  const deltas = [];
  h.window.api.onPresetsDelta((d) => deltas.push(d.upsert.length));
  let nudged = 0;
  h.window.SVAndroid.inbox.onItem(() => nudged++);
  h.event('inbox', {});
  assert.strictEqual(nudged, 1);
  const p = h.window.SVAndroid.inbox.take();
  const req = h.sent.find((m) => m.op === 'inboxTake');
  h.answer(req.id, { items: [{ lib: { added: 1, gen: 3, upsert: [{ id: 'a' }] } }, { open: 'audio' }] });
  assert.strictEqual((await p).length, 2);
  assert.deepStrictEqual(deltas, [1]);
});

test('paylaşım: niyet bir kez alınıyor, dosya kopyalanıyor, kısayol yalnız sekme açıyor', () => {
  const main = read(JAVA + 'MainActivity.kt');
  assert.match(main, /savedInstanceState == null && \(intent\?\.flags \?: 0\) and Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0/);
  const box = read(JAVA + 'share/ShareInbox.kt');
  assert.match(box, /it\.scheme == "content"/);
  assert.ok(!/takePersistable/.test(box), 'paylaşımın izni kalıcı alınamaz');
  assert.ok(!/AudioService/.test(box), 'dışarıdan gelen niyet ses yakalama başlatamaz');
  const tabs = read(JAVA + 'share/ShareRules.kt').match(/TABS = setOf\(([^)]*)\)/)[1].match(/\w+/g);
  const shell = read('src/mobile/shell.js');
  const known = [...shell.slice(shell.indexOf('const TABS = ['), shell.indexOf('const renderers')).matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
  for (const t of tabs) assert.ok(known.includes(t), t);
  const used = [...read('android/app/src/main/res/xml/shortcuts.xml').matchAll(/android:value="(\w+)"/g)].map((m) => m[1]);
  assert.strictEqual(used.length, 3);
  for (const t of used) assert.ok(tabs.includes(t), t);
});

test('bildirim paneli düğmesi yalnız sisteme açık, Android 14+ yolu doğru', () => {
  const mf = read('android/app/src/main/AndroidManifest.xml');
  const tile = mf.slice(mf.indexOf('.share.OpenTile'), mf.indexOf('</service>', mf.indexOf('.share.OpenTile')));
  assert.match(tile, /BIND_QUICK_SETTINGS_TILE/);
  assert.match(read(JAVA + 'share/OpenTile.kt'), /SDK_INT >= 34\) startActivityAndCollapse\(PendingIntent\.getActivity\([^)]*FLAG_IMMUTABLE\)\)/);
});
