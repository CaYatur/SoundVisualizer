'use strict';
/* Kaydetme penceresinde İptal, dolan disk ya da dönüştürme hatası kaydı silmez. */
const test = require('node:test');
const assert = require('node:assert');

test('yazılamayan kayıt bellekte kalır, yeniden denenince yazılır', async () => {
  const saved = global.window;
  const sent = [];
  const held = [];
  const answers = [{ ok: false, canceled: true }, { ok: false, error: 'ENOSPC' }, new Error('ipc'), { ok: true, path: 'a.webm' }];
  global.window = {
    api: { recordingHeld: (on) => held.push(on), saveRecording: async (b, o) => { sent.push([b.length, o.format]); const a = answers.shift(); if (a instanceof Error) throw a; return a; } },
    SVPanel: { rerender() {}, toast() {}, confirm: async () => false },
  };
  try {
    delete require.cache[require.resolve('../src/admin/record-panel.js')];
    require('../src/admin/record-panel.js');
    const R = global.window.SVRecordPanel;
    const blob = new Blob([new Uint8Array(5000)]);
    const cfg = { recording: { format: 'gif' } };
    for (let i = 0; i < 3; i++) {
      await R.finish(blob, cfg);
      assert.strictEqual(R.hasUnsaved(), true, 'deneme ' + i);
      assert.strictEqual(await R.mayReload(), false, 'dil değişimi sorar');
    }
    // Yanlışlıkla başlatılan çok kısa kayıt bekleyeni ezmez
    await R.finish(new Blob([new Uint8Array(10)]), cfg);
    assert.strictEqual(R.hasUnsaved(), true);
    cfg.recording.format = 'webm';
    await R.finish(blob, cfg);
    assert.strictEqual(R.hasUnsaved(), false);
    assert.strictEqual(await R.mayReload(), true);
    assert.deepStrictEqual(held, [true, false], 'kapanış uyarısı yalnız kayıt beklerken');
    assert.deepStrictEqual(sent, [[5000, 'gif'], [5000, 'gif'], [5000, 'gif'], [5000, 'webm']]);
  } finally {
    if (saved === undefined) delete global.window; else global.window = saved;
  }
});

test('kapanış ve çıkış, kaydedilmemiş kaydı önce sorar', () => {
  const M = require('fs').readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8').replace(/\r\n/g, '\n');
  const close = M.slice(M.indexOf("adminWin.on('close', (e) => {"));
  assert.ok(close.indexOf('recordingBlocksClose()') < close.indexOf('confirmClose'), 'pencere');
  const quit = M.slice(M.indexOf("app.on('before-quit', (e) => {"));
  const own = quit.slice(quit.indexOf('if (recordingBlocksClose())'));
  assert.ok(own.indexOf('e.preventDefault()') < own.indexOf('shutdownCleanup()'), 'temizlik sorudan sonra');
  assert.match(M, /const recordingBlocksClose = \(\) => recordingHeld && !forceQuitApp && !signalQuit && !SMOKE/);
});
