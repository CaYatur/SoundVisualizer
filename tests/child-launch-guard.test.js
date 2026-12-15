'use strict';
/* Alt süreç açılamayınca açık uyarı ve temiz çıkış (#1335). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const G = require('../src/main/child-launch-guard.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function guard(extra) {
  const calls = [];
  const g = G.createChildLaunchGuard(Object.assign({ onBlocked: (i) => calls.push(i) }, extra || {}));
  return { g, calls };
}

test('çizim süreci açılamazsa bir kez uyarır ve kodu taşır', () => {
  const { g, calls } = guard();
  assert.strictEqual(g.noteRenderer({ reason: 'launch-failed', exitCode: 18 }), true);
  assert.strictEqual(g.noteRenderer({ reason: 'launch-failed', exitCode: 18 }), false);
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(calls[0], { kind: 'renderer', code: 18, gpuFails: 0, failures: ['Renderer:18'] });
  assert.strictEqual(g.fired(), true);
});

test('GPU süreci ancak üst üste açılamazsa uyarır', () => {
  const { g, calls } = guard();
  g.noteChild({ type: 'GPU', reason: 'launch-failed', exitCode: 63 });
  g.noteChild({ type: 'GPU', reason: 'launch-failed', exitCode: 63 });
  assert.strictEqual(calls.length, 0);
  g.noteChild({ type: 'GPU', reason: 'launch-failed', exitCode: 63 });
  assert.deepStrictEqual(calls, [{ kind: 'gpu', code: 63, gpuFails: 3, failures: ['GPU:63', 'GPU:63', 'GPU:63'] }]);
});

test('olağan çökme, öldürülme ve yardımcı süreçler uyarı açmaz', () => {
  const { g, calls } = guard();
  g.noteRenderer({ reason: 'crashed', exitCode: 1 });
  g.noteRenderer({ reason: 'oom', exitCode: 1 });
  g.noteRenderer({ reason: 'clean-exit', exitCode: 0 });
  for (let i = 0; i < 5; i++) g.noteChild({ type: 'Utility', reason: 'launch-failed', exitCode: 63 });
  for (let i = 0; i < 5; i++) g.noteChild({ type: 'GPU', reason: 'crashed', exitCode: 1 });
  g.noteChild(null);
  g.noteRenderer(undefined);
  assert.strictEqual(calls.length, 0);
  assert.strictEqual(g.gpuFails(), 0);
});

test('GPU sayısı çizim süreci uyarısına eklenir; geri çağrı hatası yutulur', () => {
  const g = G.createChildLaunchGuard({ onBlocked: () => { throw new Error('kutu yok'); } });
  g.noteChild({ type: 'GPU', reason: 'launch-failed', exitCode: 18 });
  assert.strictEqual(g.noteRenderer({ reason: 'launch-failed' }), true);
  assert.strictEqual(g.fired(), true);
});

test('ileti metni iki dilde kodu ve kayıt yolunu içerir', () => {
  for (const tr of [true, false]) {
    const m = G.blockedMessage(tr, { code: 18, logPath: 'C:\\x\\main-errors.log' });
    assert.ok(m.message && m.button);
    assert.ok(m.detail.includes('18'));
    assert.ok(m.detail.includes('C:\\x\\main-errors.log'));
  }
  assert.ok(G.blockedMessage(false, {}).detail.includes('code ?'));
  assert.ok(G.blockedMessage(true, {}).detail.includes('main-errors.log'));
});

test('ana süreç nöbetçiyi uygulama olaylarına bağlıyor ve kutuyu eşzamanlı açıyor', () => {
  const src = read('src/main/main.js');
  assert.match(src, /app\.on\('child-process-gone', \(_e, details\) => childLaunchGuard\.noteChild\(details\)\)/);
  assert.match(src, /app\.on\('render-process-gone', \(_e, _wc, details\) => childLaunchGuard\.noteRenderer\(details\)\)/);
  assert.match(src, /dialog\.showMessageBoxSync\(\{ type: 'error'/);
  // otomasyonda kutu yok: kutu dalının içinde başlatıcı yolu ve ileti, başka bir şey değil
  const box = /if \(!AUTOMATION_RUN\) \{([\s\S]*?)const m = childLaunchGuardLib\.blockedMessage/.exec(src);
  assert.ok(box, 'kutu otomasyon dalının içinde değil');
  assert.doesNotMatch(box[1], /showMessageBox|app\.exit/);
  // Çizim süreci gitmiş panele gönderilmez
  assert.match(src, /!adminWin\.webContents\.isCrashed\(\)\) \{\s*adminWin\.webContents\.send\(channel, payload\)/);
});

test('kod anlamları ve whoami çözümlemesi', () => {
  assert.strictEqual(G.codeMeaning(18), 'sandboxed process creation failed');
  assert.strictEqual(G.codeMeaning(63), 'unsandboxed process creation failed');
  assert.strictEqual(G.codeMeaning(5), 'unknown');
  const groups = 'Mandatory Label\\High Mandatory Level  Label  S-1-16-12288\nBUILTIN\\Administrators  Alias  S-1-5-32-544';
  assert.deepStrictEqual(G.parseWhoami(groups, 'pc\\admin S-1-5-21-1-2-3-500'), { integrity: 'high (elevated)', builtinAdmin: true });
  assert.deepStrictEqual(G.parseWhoami('Zorunlu Etiket  S-1-16-8192', 'pc\\a S-1-5-21-1-2-3-1001'), { integrity: 'medium', builtinAdmin: false });
  assert.deepStrictEqual(G.parseWhoami('', ''), { integrity: 'unknown', builtinAdmin: null });
});

test('teşhis bloğu sürümleri, hataları ve hesabı yazar', () => {
  const { g, calls } = guard();
  g.noteChild({ type: 'Utility', reason: 'launch-failed', exitCode: 63 });
  g.noteChild({ type: 'GPU', reason: 'launch-failed', exitCode: 18 });
  g.noteRenderer({ reason: 'launch-failed', exitCode: 18 });
  assert.deepStrictEqual(calls[0].failures, ['Utility:63', 'GPU:18', 'Renderer:18']);
  const text = G.collectDiagnostics({
    info: calls[0], versions: { electron: '44.11.1', chrome: '146.0' }, appVersion: '4.0.1',
    platform: 'win32', osRelease: '10.0.19045', osVersion: 'Windows 10 Home', execPath: 'D:\\a\\b.exe',
    argv: ['b.exe', '--no-sandbox'], windowsStore: true, noSandbox: true,
    whoami: (a) => (a[0] === '/groups' ? 'S-1-16-12288' : 'x S-1-5-21-9-500'),
  });
  for (const want of ['code=18 (sandboxed process creation failed)', 'failures: Utility:63, GPU:18, Renderer:18',
    'electron 44.11.1', 'os win32 10.0.19045 (Windows 10 Home)', 'exe D:\\a\\b.exe', 'identity package: yes, sandbox: off',
    'args: --no-sandbox', 'account: integrity high (elevated), built-in Administrator yes']) {
    assert.ok(text.includes(want), want);
  }
});

test('whoami açılamazsa bu da kayda geçer; Windows dışında hesap satırı yok', () => {
  const blocked = G.collectDiagnostics({ info: { kind: 'renderer', code: 63 }, platform: 'win32', whoami: () => { const e = new Error('spawn'); e.code = 'EPERM'; throw e; } });
  assert.match(blocked, /account: whoami could not start \(EPERM\); new processes are blocked/);
  const mac = G.collectDiagnostics({ info: { kind: 'gpu', code: 1 }, platform: 'darwin', whoami: () => 'x' });
  assert.ok(!mac.includes('account:'));
  assert.ok(mac.includes('args: (none)'));
});

test('uyarı engeli kaldıran adımları ve bildirim adresini iki dilde sayar', () => {
  const tr = G.blockedMessage(true, { code: 18, logPath: 'L', exeName: 'X.exe' }).detail;
  const en = G.blockedMessage(false, { code: 18, logPath: 'L', exeName: 'X.exe' }).detail;
  for (const want of ['davranış korumasından', 'Exploit protection', '"X.exe"', 'başka bir programın başlatıcısı', 'yönetici olarak değil', G.REPORT_URL, 'web sürümünü kullanabilirsiniz: https://app.cayadev.com']) assert.ok(tr.includes(want), want);
  for (const want of ['behavior protection', 'Exploit protection', '"X.exe"', "another program\'s launcher", 'not as administrator', G.REPORT_URL, 'use the web version: https://app.cayadev.com']) assert.ok(en.includes(want), want);
  assert.ok(G.blockedMessage(false, {}).detail.includes('"CAYADEV Visualizer.exe"'));
});
