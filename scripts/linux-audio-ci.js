/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* LINUX SES SINAMASI (#1284) — gerçek PulseAudio ile, CI'da.

   Çalışan bir PulseAudio (ya da pipewire-pulse) ve PATH'te pactl ister;
   audify NODE_PATH'ten bulunursa yakalama yardımcısı da sınanır.

   1. İki null-sink kurar (SV_A, SV_B), varsayılanı SV_A yapar.
   2. Ses sunucusunun kaynak listesini ve audify'ın aygıt adlarını döker:
      eşleme varsayımı (RtAudio Pulse aygıtını device.description ile
      adlandırır) gerçek çıktıyla görülsün.
   3. İzleyici varsayılanı SV_A'nın monitörü olarak çözmeli; yardımcı
      "Varsayılan"ı o monitörle açmalı.
   4. Varsayılan SV_B'ye geçince izleyici olaydan haber vermeli; yardımcı
      yeni monitörle açılmalı.
   5. SV_B kaldırılınca izleyici yeniden çözmeli, sessiz kalmamalı.

   Gerçek donanım değil: null-sink'ler üzerinde sınanır. */
const { execFileSync, spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const M = require('../src/shared/linux-monitor.js');
const W = require('../src/main/linux-default-sink.js');

const ROOT = path.join(__dirname, '..');
const HELPER = path.join(ROOT, 'src', 'main', 'loopback-helper.js');
const ENV = M.systemEnv(process.env, { LC_ALL: 'C', LANG: 'C' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pactl = (...args) => execFileSync('pactl', args, { env: ENV, encoding: 'utf8' }).trim();

function hasAudify() {
  try { require.resolve('audify'); return true; } catch { return false; }
}

function helperList() {
  const out = execFileSync(process.execPath, [HELPER, '--list'], { cwd: ROOT, env: ENV, encoding: 'utf8', timeout: 15000 });
  return JSON.parse(out);
}

/* Yardımcıyı ipucuyla aç, hangi aygıtı açtığını oku, kapat. */
function helperStart(hint, code) {
  return new Promise((resolve) => {
    const arg = JSON.stringify({ devices: ['default'], defaultHint: hint, linuxSetup: code || 'OK' });
    const child = spawn(process.execPath, [HELPER, '--capture', arg], { cwd: ROOT, env: ENV });
    let err = '';
    const done = (v) => { try { child.kill(); } catch { /* bitti */ } resolve(v); };
    const t = setTimeout(() => done({ started: null, stderr: err }), 10000);
    child.stdout.on('data', () => {});
    child.stderr.on('data', (d) => {
      err += String(d);
      const m = /CAPTURE-START (.+)\n/.exec(err);
      if (m) { clearTimeout(t); done({ started: m[1].trim(), stderr: err }); }
    });
    child.on('exit', () => { clearTimeout(t); resolve({ started: null, stderr: err }); });
  });
}

async function waitFor(fn, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  return null;
}

(async () => {
  const modules = [];
  const results = [];
  const step = (s) => { results.push(s); console.log('ok - ' + s); };
  try {
    console.log(pactl('info'));
    modules.push(pactl('load-module', 'module-null-sink', 'sink_name=sv_a', 'sink_properties=device.description=SV_A'));
    modules.push(pactl('load-module', 'module-null-sink', 'sink_name=sv_b', 'sink_properties=device.description=SV_B'));
    pactl('set-default-sink', 'sv_a');
    await sleep(500);

    const sources = M.parseSources(pactl('list', 'sources'));
    console.log('server sources:\n' + sources.map((s) => '  ' + JSON.stringify(s)).join('\n'));
    const monA = M.monitorOfSink('sv_a', sources);
    assert.ok(monA, 'sv_a monitörü sunucuda yok');
    step('server has sv_a.monitor (' + monA.description + ')');

    const audify = hasAudify();
    let devices = null;
    let devA = null;
    if (audify) {
      devices = helperList();
      console.log('audify devices:\n' + devices.map((d) => '  ' + JSON.stringify({ name: d.name, kind: d.kind, isDefault: d.isDefault })).join('\n'));
      const dev = M.matchDevice(monA, devices);
      assert.ok(dev, 'audify listesinde sv_a monitörü eşleşmedi');
      devA = dev;
      step('audify shows the default output monitor: ' + dev.name + ' (' + dev.kind + ', ' + (dev.api || '?') + ')');
    } else {
      console.log('audify not found on NODE_PATH: helper checks skipped');
    }

    const changes = [];
    const watcher = W.createWatcher({ onChange: (r) => changes.push(r), log: (m) => console.log('  [watcher] ' + m), pollMs: 60000 });
    const first = await watcher.start();
    assert.strictEqual(first.code, 'OK', JSON.stringify(first));
    assert.strictEqual(first.sink, 'sv_a');
    assert.strictEqual(first.monitor.name, monA.name);
    step('watcher resolves the default output monitor: ' + first.monitor.name);

    if (audify) {
      const r = await helperStart(watcher.hint());
      assert.strictEqual(r.started, devA.name, 'yardımcı başka aygıt açtı:\n' + r.stderr);
      assert.ok(!/NO-LOOPBACK/.test(r.stderr), 'monitör açıldığı hâlde "monitör yok" uyarısı:\n' + r.stderr);
      step('helper opens "default" on the default output monitor');
    }

    // Çıkış değişir: olay yoklamadan (60 sn) önce gelmeli
    pactl('set-default-sink', 'sv_b');
    const toB = await waitFor(() => changes.find((c) => c.sink === 'sv_b'), 4000);
    assert.ok(toB, 'varsayılan değişikliği olayla gelmedi');
    const monB = M.monitorOfSink('sv_b', M.parseSources(pactl('list', 'sources')));
    assert.strictEqual(toB.monitor.name, monB.name);
    step('default output change is noticed through events: ' + toB.monitor.name);

    if (audify) {
      const r = await helperStart(watcher.hint());
      const devB = M.matchDevice(monB, helperList());
      assert.ok(devB, 'audify listesinde sv_b monitörü eşleşmedi');
      assert.strictEqual(r.started, devB.name, 'yardımcı yeni monitörü açmadı:\n' + r.stderr);
      step('helper follows to the new monitor');
    }

    // Çıkış kaybolur: yeniden çözülmeli (sessiz kalmamalı)
    const before = changes.length;
    pactl('unload-module', modules.pop());
    const after = await waitFor(() => changes.length > before && changes[changes.length - 1], 4000);
    assert.ok(after, 'çıkış kaldırılınca yeniden çözülmedi');
    assert.notStrictEqual(after.sink, 'sv_b');
    step('removed output is re-resolved: ' + after.code + ' ' + (after.sink || '(none)'));

    watcher.stop();
    console.log('\nall ' + results.length + ' checks passed');
  } catch (e) {
    console.error('FAIL: ' + (e && e.stack || e));
    process.exitCode = 1;
  } finally {
    for (const id of modules) { try { pactl('unload-module', id); } catch { /* yok */ } }
  }
})();
