'use strict';
/* Dışa aktarma hazırlığı (kodlayıcı yoklama, ses karıştırma, video ara kopyası) sürerken:
   iptal boşa düşüyordu (exportState henüz yok), ikinci iş de başlayabiliyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const M = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'main.js'), 'utf8').replace(/\r\n/g, '\n');
const cut = (from) => {
  const a = M.indexOf(from);
  assert.ok(a > 0, from);
  return M.slice(a, M.indexOf('\n}\n', a) + 3);
};

function prepBox(inner) {
  const calls = { abort: 0, cleanup: 0 };
  const ctx = { trUi: (a, b) => b, timelineAudio: { abort() { calls.abort++; }, cleanup() { calls.cleanup++; } }, startExportJobInner: inner };
  vm.createContext(ctx);
  vm.runInContext(cut('let exportPrep = null;') + 'let exportState = null;\n' + cut('async function startExportJob(opts')
    + 'this.api = { startExportJob, cancelExportPrep, exportBusy };', ctx);
  return { api: ctx.api, calls };
}

test('hazırlık sürerken iptal işi durdurur, ikinci iş başlamaz', async () => {
  let go;
  const box = prepBox(() => new Promise((r) => { go = r; }));
  const first = box.api.startExportJob({});
  assert.strictEqual(box.api.exportBusy(), true);
  const second = await box.api.startExportJob({});
  assert.strictEqual(second.ok, false);
  assert.ok(!second.cancelled);
  assert.strictEqual(box.api.exportBusy(), true, 'reddedilen iş, sürenin kaydını silmez');
  box.api.cancelExportPrep();
  assert.strictEqual(box.calls.abort, 1);
  go({ ok: false, error: 'ffmpeg' });
  const r = await first;
  assert.strictEqual(r.cancelled, true);
  assert.strictEqual(box.api.exportBusy(), false);
  // Sonraki iş önceki iptalden etkilenmez
  const third = box.api.startExportJob({});
  go({ ok: true });
  assert.strictEqual((await third).ok, true);
});

test('hazırlık hata atarsa yeni iş başlayabilir', async () => {
  const box = prepBox(async () => { throw new Error('boom'); });
  const r = await box.api.startExportJob({});
  assert.strictEqual(r.error, 'boom');
  assert.ok(!r.cancelled);
  assert.strictEqual(box.api.exportBusy(), false);
});

test('kuyrukta yeniden dene işin kendi adını dolu saymaz', () => {
  const ctx = { path, fs: { existsSync: () => false }, exportQueue: { items: [] }, queueNotify() {} };
  vm.createContext(ctx);
  vm.runInContext(cut('function queueUniquePath(') + cut('function queueRetry(') + 'this.api = { queueUniquePath, queueRetry };', ctx);
  ctx.exportQueue.items.push({ id: 'a', status: 'error', outputPath: 'x.mp4' });
  ctx.api.queueRetry('a');
  assert.strictEqual(ctx.exportQueue.items[0].outputPath, 'x.mp4');
  assert.strictEqual(ctx.api.queueUniquePath('x.mp4'), 'x (2).mp4', 'başka iş için hâlâ dolu');
});

test('analiz dosyalarından biri yazılamazsa hiçbiri kalmaz', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-an-'));
  try {
    const F = require('../src/shared/export-formats.js');
    const AE = { toJson: () => '{}', toCsv: () => 'a', toMidi: () => [1] };
    const ctx = { exportFormats: F, Buffer, fs, require: () => AE };
    vm.createContext(ctx);
    vm.runInContext(cut('function writeAnalysisFiles(') + 'this.w = writeAnalysisFiles;', ctx);
    fs.mkdirSync(path.join(dir, 's.mid')); // son taşıma başarısız olur
    fs.writeFileSync(path.join(dir, 's.mid', 'x'), '');
    assert.strictEqual(ctx.w(path.join(dir, 's'), {}).ok, false);
    assert.deepStrictEqual(fs.readdirSync(dir), ['s.mid']);
    assert.strictEqual(ctx.w(path.join(dir, 't'), {}).ok, true);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('kapanış, süren dışa aktarma için sorar', () => {
  const src = M.slice(M.indexOf('let exportLossOk = null;'), M.indexOf('async function confirmExportLoss('));
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext('let exportState = null, exportPrep = null, forceQuitApp = false, signalQuit = false; const SMOKE = false; const adminWin = { isDestroyed: () => false };\n'
    + src + 'this.api = { blocks: exportBlocksClose, set(s, p) { exportState = s; exportPrep = p; }, ok(j) { exportLossOk = j; }, force() { forceQuitApp = true; } };', ctx);
  const a = ctx.api;
  assert.strictEqual(a.blocks(), false, 'iş yokken sormaz');
  const job = { cancel: false };
  a.set(job, null);
  assert.strictEqual(a.blocks(), true);
  a.ok(job);
  assert.strictEqual(a.blocks(), false, 'onaylanan iş yeniden sorulmaz');
  a.set({ cancel: false }, null);
  assert.strictEqual(a.blocks(), true, 'yeni iş sorar');
  a.set(null, { cancel: true });
  assert.strictEqual(a.blocks(), false, 'iptal edilmiş iş kapanışı tutmaz');
  a.set({ cancel: false }, null);
  a.force();
  assert.strictEqual(a.blocks(), false, 'güncelleme kurulumu tutulmaz');
  assert.strictEqual((M.match(/if \(exportBlocksClose\(\)\) \{/g) || []).length, 2, 'panel penceresi ve before-quit');
});
