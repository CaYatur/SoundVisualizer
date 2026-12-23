'use strict';
/* Kaydetme penceresinde İptal, dolan disk ya da dönüştürme hatası kaydı silmez. */
const test = require('node:test');
const assert = require('node:assert');

test('yazılamayan kayıt bellekte kalır, yeniden denenince yazılır', async () => {
  const saved = global.window;
  const sent = [];
  const answers = [{ ok: false, canceled: true }, { ok: false, error: 'ENOSPC' }, new Error('ipc'), { ok: true, path: 'a.webm' }];
  global.window = {
    api: { saveRecording: async (b, o) => { sent.push([b.length, o.format]); const a = answers.shift(); if (a instanceof Error) throw a; return a; } },
    SVPanel: { rerender() {}, toast() {} },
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
    }
    // Yanlışlıkla başlatılan çok kısa kayıt bekleyeni ezmez
    await R.finish(new Blob([new Uint8Array(10)]), cfg);
    assert.strictEqual(R.hasUnsaved(), true);
    cfg.recording.format = 'webm';
    await R.finish(blob, cfg);
    assert.strictEqual(R.hasUnsaved(), false);
    assert.deepStrictEqual(sent, [[5000, 'gif'], [5000, 'gif'], [5000, 'gif'], [5000, 'webm']]);
  } finally {
    if (saved === undefined) delete global.window; else global.window = saved;
  }
});
