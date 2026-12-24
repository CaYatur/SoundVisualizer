/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { create } = require('../src/main/flash-setting');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sv-flash-')), 'output-safety.json');

test('yeni kurulumda açık, var olan profilde kapalı; seçim kalıcı', () => {
  const a = tmp();
  assert.deepStrictEqual(create({ file: a, existing: false }).get(), { on: true, told: true });
  // İkinci açılışta profil artık "var olan": yazılmış değer korunur
  assert.strictEqual(create({ file: a, existing: true }).get().on, true);
  const b = tmp();
  const s = create({ file: b, existing: true });
  assert.deepStrictEqual(s.get(), { on: false, told: false });
  s.markTold();
  assert.deepStrictEqual(create({ file: b, existing: true }).get(), { on: false, told: true });
  s.set(true);
  assert.strictEqual(create({ file: b, existing: true }).get().on, true);
});

test('okunamayan dosya güvenli tarafta: açık; öz test diske yazmaz', () => {
  const a = tmp();
  fs.writeFileSync(a, '{"flashGuard":');
  assert.strictEqual(create({ file: a, existing: true }).get().on, true);
  const b = tmp();
  create({ file: b, existing: false, readOnly: true }).set(false);
  assert.strictEqual(fs.existsSync(b), false);
});

test('ayar gösteri ayarında yok: sahne, yedek, sıfırlama ve uzaktan yama değiştiremez', () => {
  for (const f of ['src/shared/defaults.js', 'src/shared/mcp.js', 'src/main/link-guard.js', 'src/shared/backup-sections.js', 'src/shared/osc-tree.js', 'src/main/remote-commands.js']) {
    assert.doesNotMatch(read(f), /flashGuard/, f);
  }
  assert.match(read('src/main/main.js'), /ipcMain\.handle\('flash-guard:set', \(e, on\) => \{\n\s*if \(!adminWin \|\| adminWin\.isDestroyed\(\) \|\| e\.sender !== adminWin\.webContents\)/);
});

test('her canlı çıkış durumu alıyor: ekran, yüzen pencere, Spout/kamera penceresi, OBS sayfası', () => {
  const m = read('src/main/main.js');
  assert.strictEqual(m.split("win.webContents.send('output-safety', outputSafetyState)").length - 1, 2);
  assert.match(m, /function feedHiddenOutput\(w\) \{\n\s*w\.webContents\.send\('output-safety', outputSafetyState\);|function feedHiddenOutput\(w\) \{\n\s*if \(!w \|\| w\.isDestroyed\(\)\) return;\n\s*w\.webContents\.send\('output-safety', outputSafetyState\);/);
  assert.match(read('src/main/stream-server.js'), /if \(safety\) sendJson\(client, \{ type: 'output-safety', m: safety \}\)/);
  for (const f of ['src/visualizer/index.html', 'src/web/overlay.html']) {
    const h = read(f);
    assert.ok(h.indexOf('flash-guard.js') > 0 && h.indexOf('flash-guard.js') < h.indexOf('flash-veil.js') && h.indexOf('flash-veil.js') < h.indexOf('visualizer.js"'), f);
  }
});
