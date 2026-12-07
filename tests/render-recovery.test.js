'use strict';
/* Çizim süreci giden pencerenin geri gelmesi ve sayfa hatalarının kaydı (#1290). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const R = require('../src/main/render-recovery.js');
const RE = require('../src/shared/renderer-errors.js');
const FG = require('../src/main/fault-guard.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function fakeWin() {
  const handlers = {};
  const w = {
    destroyed: false,
    reloads: 0,
    isDestroyed() { return this.destroyed; },
    webContents: {
      on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); },
      reload() { w.reloads++; },
    },
    gone(reason) { for (const fn of handlers['render-process-gone'] || []) fn({}, { reason: reason || 'crashed', exitCode: 1 }); },
  };
  return w;
}

const sync = (fn) => fn();

test('first exit reloads the same window; no second window is made', () => {
  const w = fakeWin();
  const log = [];
  R.attach(w, { name: 'VIS 1', schedule: sync, log: (s) => log.push(s) });
  w.gone('crashed');
  assert.strictEqual(w.reloads, 1);
  assert.match(log[0], /\[VIS 1\].*crashed.*1\/3/);
});

test('repeated exits stop at the limit and warn once', () => {
  let t = 0;
  const w = fakeWin();
  const gaveUp = [];
  R.attach(w, { name: 'VIS', schedule: sync, now: () => t, limit: 3, windowMs: 60000, onGiveUp: (r) => gaveUp.push(r) });
  for (let i = 0; i < 6; i++) { w.gone('oom'); t += 1000; }
  assert.strictEqual(w.reloads, 3, 'three reloads, then stop');
  assert.deepStrictEqual(gaveUp, ['oom'], 'one warning only');
});

test('exits spread out over time keep recovering', () => {
  let t = 0;
  const w = fakeWin();
  let gave = 0;
  R.attach(w, { schedule: sync, now: () => t, limit: 3, windowMs: 60000, onGiveUp: () => gave++ });
  for (let i = 0; i < 10; i++) { w.gone('crashed'); t += 61000; }
  assert.strictEqual(w.reloads, 10);
  assert.strictEqual(gave, 0);
});

test('clean exit, a destroyed window and app shutdown are not recovered', () => {
  const a = fakeWin();
  R.attach(a, { schedule: sync });
  a.gone('clean-exit');
  assert.strictEqual(a.reloads, 0);

  const b = fakeWin();
  R.attach(b, { schedule: sync });
  b.destroyed = true;
  b.gone('crashed');
  assert.strictEqual(b.reloads, 0);

  const c = fakeWin();
  R.attach(c, { schedule: sync, shouldSkip: () => true });
  c.gone('crashed');
  assert.strictEqual(c.reloads, 0);

  // Gecikme içinde kapanan pencere yeniden yüklenmez
  const d = fakeWin();
  let later = null;
  R.attach(d, { schedule: (fn) => { later = fn; } });
  d.gone('crashed');
  d.destroyed = true;
  later();
  assert.strictEqual(d.reloads, 0);
});

test('each window has its own budget: one crashing output does not stop another', () => {
  const a = fakeWin();
  const b = fakeWin();
  R.attach(a, { schedule: sync, limit: 1 });
  R.attach(b, { schedule: sync, limit: 1 });
  a.gone(); a.gone(); a.gone();
  b.gone();
  assert.strictEqual(a.reloads, 1);
  assert.strictEqual(b.reloads, 1);
});

test('admin: subscriptions are released before the reload', () => {
  const w = fakeWin();
  const order = [];
  w.webContents.reload = () => order.push('reload');
  R.attach(w, { name: 'ADMIN', schedule: sync, onReload: () => order.push('drop') });
  w.gone('crashed');
  assert.deepStrictEqual(order, ['drop', 'reload']);
});

test('main.js wires recovery to outputs, the floating window and the admin panel', () => {
  const main = read('src/main/main.js');
  assert.match(main, /attachSmoke\(win, 'VIS'\);\r?\n  attachRenderRecovery\(win, 'VIS ' \+ display\.id\);/);
  assert.match(main, /attachSmoke\(win, 'FLOAT'\);\r?\n  attachRenderRecovery\(win, 'FLOAT'\);/);
  assert.match(main, /attachRenderRecovery\(adminWin, 'ADMIN', \{ onReload: /);
  // Panel çökünce ölçer aboneliği yine bırakılıyor
  assert.match(main, /adminWin\.webContents\.on\('render-process-gone', dropAppMeters\);/);
  // Kapanırken kurtarma yok
  assert.match(main, /shouldSkip: \(\) => quitting \|\| forceQuitApp/);
  // Diğer pencerelerin kendi yolu değişmedi: köprü, küçük resim ve dışa aktarma
  assert.ok((main.match(/render-process-gone/g) || []).length >= 7);
});

test('renderer error and rejection serialize to what the main process log accepts', () => {
  const e = new TypeError('x is not a function');
  const a = RE.serialize('error', { error: e, message: 'Uncaught TypeError', filename: 'file:///C:/app/src/visualizer/visualizer.js', lineno: 12, colno: 5 });
  assert.strictEqual(a.kind, 'error');
  assert.strictEqual(a.name, 'TypeError');
  assert.strictEqual(a.message, 'x is not a function');
  assert.strictEqual(a.source, 'src/visualizer/visualizer.js');
  assert.strictEqual(a.line, 12);

  const b = RE.serialize('rejection', { reason: 'nope' });
  assert.strictEqual(b.kind, 'rejection');
  assert.strictEqual(b.name, 'UnhandledRejection');
  assert.strictEqual(b.message, 'nope');

  const c = RE.serialize('rejection', { reason: new RangeError('bad') });
  assert.strictEqual(c.name, 'RangeError');

  // Ana süreç: Error'a dönüşür ve fault-guard'ın kaydına aynı biçimde düşer
  const logged = [];
  const g = FG.createFaultGuard({ log: (key, stack, count, origin) => logged.push({ key, stack, count, origin }), hasWindow: () => false, fallback: () => {} });
  g.handle(RE.toError(a), 'renderer visualizer/index.html error');
  g.handle(RE.toError(b), 'renderer admin/index.html unhandledRejection');
  assert.strictEqual(logged[0].key, 'TypeError: x is not a function');
  assert.strictEqual(logged[1].key, 'UnhandledRejection: nope');
  assert.match(logged[1].stack, /UnhandledRejection: nope/);

  // Bozuk ya da kocaman girdi kısaltılır, hata atmaz
  const big = RE.toError({ message: 'm'.repeat(10000), stack: 's'.repeat(100000), name: {} });
  assert.ok(big.message.length <= 301 && big.stack.length <= 4001);
  assert.doesNotThrow(() => RE.toError(null));
  assert.doesNotThrow(() => RE.serialize('error', null));
});

test('renderer hooks: both events are reported, rate limited, never throw', () => {
  const listeners = {};
  const win = { addEventListener: (ev, fn) => { listeners[ev] = fn; }, location: { pathname: '/C:/app/src/visualizer/index.html' } };
  const sent = [];
  let t = 0;
  RE.install(win, (r) => sent.push(r), { perMinute: 3, now: () => t });
  listeners.error({ error: new Error('a'), message: 'a' });
  listeners.unhandledrejection({ reason: new Error('b') });
  assert.strictEqual(sent.length, 2);
  assert.strictEqual(sent[0].page, 'visualizer/index.html');
  assert.strictEqual(sent[1].kind, 'rejection');
  for (let i = 0; i < 10; i++) listeners.error({ error: new Error('c' + i) });
  assert.strictEqual(sent.length, 3, 'at most 3 per minute');
  t += 61000;
  listeners.error({ error: new Error('d') });
  assert.strictEqual(sent.length, 4, 'the window resets');
  // Gönderim patlasa da dinleyici sessiz kalır
  const w2 = { addEventListener: (ev, fn) => { w2[ev] = fn; }, location: {} };
  RE.install(w2, () => { throw new Error('ipc gone'); });
  assert.doesNotThrow(() => w2.error({ error: new Error('x') }));
});

test('pages load the hook first; preloads expose the bridge; the main process logs it quietly', () => {
  const vis = read('src/visualizer/index.html');
  const adm = read('src/admin/index.html');
  const first = (html) => (html.match(/<script src="([^"]+)"/) || [])[1];
  assert.strictEqual(first(vis), '../shared/renderer-errors.js');
  assert.strictEqual(first(adm), '../shared/renderer-errors.js');
  assert.match(read('src/main/preload-visualizer.js'), /reportRendererError: \(rec\) => ipcRenderer\.send\('renderer-error', rec\)/);
  assert.match(read('src/main/preload-admin.js'), /reportRendererError: \(rec\) => ipcRenderer\.send\('renderer-error', rec\)/);
  const main = read('src/main/main.js');
  const i = main.indexOf('const rendererFaults');
  const block = main.slice(i, main.indexOf("ipcMain.on('renderer-error'", i) + 400);
  assert.match(block, /fallback: \(\) => \{\}/, 'no dialog for renderer errors');
  assert.match(block, /main-errors\.log/);
  assert.doesNotMatch(block, /https?:\/\//, 'no network');
});

test('the animation loop books the next frame before drawing', () => {
  const v = read('src/visualizer/visualizer.js');
  assert.match(v, /function frame\(now\) \{\r?\n    raf = requestAnimationFrame\(frame\);/);
});

test('audio frames and config are not sent to a window whose render process is gone', () => {
  const main = read('src/main/main.js');
  const fn = main.slice(main.indexOf('function sendToVisualizers'), main.indexOf('function sendToVisualizers') + 900);
  assert.match(fn, /for \(const win of openWindows\(\)\) if \(!win\.webContents\.isCrashed\(\)\) win\.webContents\.send\(channel, payload\);/);
});
