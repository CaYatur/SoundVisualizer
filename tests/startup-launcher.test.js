'use strict';
/* Windows başlatıcısı ile uygulama arasındaki el sıkışma (#1335, native/startup-launcher).
   C# tarafı CI'da derlenmiyor; sözleşmenin iki ucu kaynaktan karşılaştırılır. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const G = require('../src/main/child-launch-guard.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const LAUNCHER = ['Program.cs', 'Diagnostics.cs', 'Native.cs'].map((f) => read('native/startup-launcher/' + f)).join('\n');
const PROGRAM = read('native/startup-launcher/Program.cs');

test('durum dosyası yolu argümandan okunur; yoksa denetimsiz', () => {
  assert.strictEqual(G.supervisedPath(['app.exe', '--x', '--sv-supervised=C:\\u d\\status.json']), 'C:\\u d\\status.json');
  assert.strictEqual(G.supervisedPath(['app.exe', '--sv-supervised="C:\\a\\s.json"']), 'C:\\a\\s.json');
  assert.strictEqual(G.supervisedPath(['app.exe', '--sv-supervised']), null);
  assert.strictEqual(G.supervisedPath(undefined), null);
});

test('durum dosyası bütün yazılır, yazılamazsa sessizce false döner', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-status-'));
  try {
    const f = path.join(dir, 'status.json');
    assert.strictEqual(G.writeStatus(fs, f, { state: 'started', pid: 42 }), true);
    assert.strictEqual(G.writeStatus(fs, f, { state: 'ready', pid: 42 }), true);
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.strictEqual(j.state, 'ready');
    assert.strictEqual(j.pid, 42);
    assert.match(j.t, /^\d{4}-\d\d-\d\dT/);
    assert.ok(!fs.existsSync(f + '.tmp'));
    assert.strictEqual(G.writeStatus(fs, path.join(dir, 'yok', 'status.json'), { state: 'ready' }), false);
    assert.strictEqual(G.writeStatus(fs, null, { state: 'ready' }), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('sınama kancası: boşsa yok, always her basamakta, liste o anahtarla çözülür', () => {
  const sw = (...on) => (s) => on.includes(s);
  assert.strictEqual(G.forcedFailure('', sw()), null);
  assert.strictEqual(G.forcedFailure(undefined, sw()), null);
  assert.deepStrictEqual(G.forcedFailure('always', sw()), { reason: 'launch-failed', exitCode: 18 });
  assert.deepStrictEqual(G.forcedFailure('always', sw('no-sandbox')), { reason: 'launch-failed', exitCode: 63 });
  assert.deepStrictEqual(G.forcedFailure('no-sandbox', sw()), { reason: 'launch-failed', exitCode: 18 });
  assert.strictEqual(G.forcedFailure('no-sandbox', sw('no-sandbox')), null);
  assert.strictEqual(G.forcedFailure('disable-gpu-sandbox, in-process-gpu', sw('in-process-gpu')), null);
});

test('ana süreç: başta started, ilk sayfada ready, engelde kutusuz blocked ve ayrı çıkış kodu', () => {
  const main = read('src/main/main.js');
  assert.match(main, /SUPERVISED_STATUS = childLaunchGuardLib\.supervisedPath\(process\.argv\)/);
  assert.match(main, /writeStatus\(fs, SUPERVISED_STATUS, \{ state: 'started', pid: process\.pid \}\)/);
  assert.match(main, /state: 'ready', pid: process\.pid/);
  assert.match(main, /state: 'blocked', kind: info\.kind, code: info\.code/);
  assert.match(main, /app\.exit\(childLaunchGuardLib\.SUPERVISED_EXIT\)/);
  // denetimli kipte uygulamanın kendi kutusu açılmaz: blocked dalı kutudan önce döner
  const blocked = main.indexOf("state: 'blocked'");
  const box = main.indexOf('childLaunchGuardLib.blockedMessage(');
  assert.ok(blocked > 0 && box > blocked);
  assert.match(main, /forcedFailure\(process\.env\.SV_TEST_FORCE_LAUNCH_FAIL/);
});

test('başlatıcı ile uygulama aynı sözleşmeyi konuşur', () => {
  assert.match(PROGRAM, new RegExp(`const int SupervisedExit = ${G.SUPERVISED_EXIT};`));
  assert.ok(PROGRAM.includes('"--sv-supervised=" + status'));
  for (const field of ['"state"', '"kind"', '"code"', '"diagnostics"', '"pid"']) assert.ok(PROGRAM.includes(field), field);
  for (const state of ['"ready"', '"blocked"']) assert.ok(PROGRAM.includes('st.state == ' + state), state);
  assert.ok(PROGRAM.includes(`const string WebUrl = "${G.WEB_URL}"`));
  assert.ok(PROGRAM.includes(`const string ReportUrl = "${G.REPORT_URL}"`));
});

test('merdiven: önce bayraklar, korumalı alan kapatma en sonda, sonra nedeni değiştiren yollar', () => {
  const ids = [...PROGRAM.matchAll(/new\("([a-z-]+)", Mode\.(\w+)/g)].map((m) => m[1] + ':' + m[2]);
  assert.deepStrictEqual(ids, [
    'default:Direct', 'gpu-sandbox-off:Direct', 'in-process-gpu:Direct', 'software-gpu:Direct',
    'no-sandbox:Direct', 'no-sandbox-minimal:Direct',
    'breakaway:Breakaway', 'breakaway-no-sandbox:Breakaway',
    'shell:Shell', 'shell-no-sandbox:Shell',
  ]);
  // korumalı alanı kapatan her basamak kullanıcıya ayrıca söylenir
  assert.ok(PROGRAM.includes('if (r.Args.Contains("--no-sandbox"))'));
  // hatırlanan yol güncellemeden sonra sıfırlanır
  assert.match(PROGRAM, /if \(state\.Key == key\)/);
  // merdiven yalnız gerçek engelde iner: çökmede aynı yol bir kez daha, sonra dur
  assert.ok(PROGRAM.includes('if (!retried) { retried = true; i--; continue; }'));
  assert.match(PROGRAM, /crash = a;\s*break;/);
});

test('başlatıcı güvenlik yazılımını kışkırtan şeyleri yapmaz', () => {
  const code = LAUNCHER.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const bad of [/powershell/i, /cmd\.exe/i, /whoami/i, /wmic/i, /CREATE_SUSPENDED|0x00000004\s*\/\*\s*suspended/i,
    /AssignProcessToJobObject/, /CreateJobObject/, /CopyFile|File\.Copy|CreateHardLink/, /DuplicateTokenEx|CreateProcessWithTokenW|CreateProcessAsUser/,
    /WriteProcessMemory|VirtualAllocEx|CreateRemoteThread/]) {
    assert.ok(!bad.test(code), String(bad));
  }
  // olağan açılışta başka sürecin modülleri okunmaz: yalnız bir yol başarısız olduktan sonra
  assert.match(PROGRAM, /bool probe = opt\.Diagnose \|\| attempts\.Any\(x => x\.Outcome != "skipped"\);/);
  assert.strictEqual((PROGRAM.match(/= Modules\(pid\)/g) || []).length, 2);
  assert.strictEqual((PROGRAM.match(/if \(probe && !snap[12] &&/g) || []).length, 2);
  const proj = read('native/startup-launcher/startup-launcher.csproj');
  assert.match(proj, /<PublishAot>true<\/PublishAot>/);
  assert.doesNotMatch(proj, /EnableCompressionInSingleFile|PublishSingleFile/);
  assert.match(read('native/startup-launcher/app.manifest'), /level="asInvoker"/);
});

test('başlatıcı CaYaDev SoundVisualizer adını taşır; derleme, paket ve kısayol aynı adı kullanır', () => {
  const name = 'CaYaDev SoundVisualizer Launcher';
  assert.match(read('native/startup-launcher/startup-launcher.csproj'), new RegExp('<AssemblyName>' + name + '</AssemblyName>'));
  assert.ok(read('scripts/prepare-launcher.js').includes("'" + name + ".exe'"));
  assert.strictEqual(G.LAUNCHER_EXE, name + '.exe');
  const files = JSON.parse(read('package.json')).build.win.extraFiles.filter((f) => /startup-launcher/.test(f.from));
  assert.deepStrictEqual(files.map((f) => [f.from.split('/').pop(), f.to]), [[name + '.exe', name + '.exe']]);
  assert.ok(PROGRAM.includes('"CaYaDev SoundVisualizer", (error'));
  assert.doesNotMatch(LAUNCHER + read('scripts/prepare-launcher.js'), /CAYADEV Visualizer Launcher/);
});

test('kısayollar uygulamayı doğrudan açar; başlatıcı yalnız kurulum klasöründe durur', () => {
  // imzasız yeni exe her açılışta güvenlik taramasına takıldığı için olağan yolda değil
  const nsh = read('scripts/windows-shortcuts.nsh');
  assert.doesNotMatch(nsh, /Launcher|Safe Start/);
  for (const link of ['$newStartMenuLink', '$newDesktopLink']) {
    assert.ok(nsh.includes('CreateShortCut "' + link + '" "$INSTDIR\\${APP_EXECUTABLE_FILENAME}"'), link);
  }
  const files = JSON.parse(read('package.json')).build.win.extraFiles.map((f) => f.to);
  assert.ok(files.includes(G.LAUNCHER_EXE), 'kurulum klasörüne girmiyor');
});

test('engel uyarısı başlatıcının yolunu yazar ve klasörde gösterir', () => {
  const p = 'C:\\Program Files\\X\\' + G.LAUNCHER_EXE;
  const tr = G.blockedMessage(true, { code: 18, launcherPath: p });
  const en = G.blockedMessage(false, { code: 18, launcherPath: p });
  assert.ok(tr.detail.includes('kurulu olduğu klasördeki "' + G.LAUNCHER_EXE + '"') && tr.detail.includes(p));
  assert.ok(en.detail.includes('installation folder') && en.detail.includes(p));
  assert.strictEqual(tr.showLauncher, 'Başlatıcıyı göster');
  assert.strictEqual(en.showLauncher, 'Show the launcher');
  // başlatıcı yoksa (taşınabilir sürüm, macOS, Linux) adım ve düğme yok
  const none = G.blockedMessage(false, { code: 18 });
  assert.strictEqual(none.showLauncher, null);
  assert.ok(!none.detail.includes(G.LAUNCHER_EXE));
  const main = read('src/main/main.js');
  assert.match(main, /path\.join\(path\.dirname\(process\.execPath\), childLaunchGuardLib\.LAUNCHER_EXE\)/);
  assert.match(main, /if \(m\.showLauncher && pick === 0\) \{ shell\.showItemInFolder\(launcherPath\); revealing = true; \}/);
  // klasörü Gezgin arka planda açar; hemen çıkılırsa açılmıyordu
  assert.match(main, /if \(revealing\) setTimeout\(\(\) => app\.exit\(1\), \d+\);/);
  assert.match(main, /process\.platform === 'win32' && !process\.env\.PORTABLE_EXECUTABLE_DIR && fs\.existsSync\(lp\)/);
});

test('yönetici olarak açılış ayrı dosyalara yazar; normal açılışın hatırlanan yolu değişmez', () => {
  assert.match(PROGRAM, /var suffix = SystemInfo\.Elevated\(\) \? "-admin" : "";/);
  assert.match(PROGRAM, /"launcher" \+ suffix \+ "\.json"/);
  assert.match(PROGRAM, /"startup-report" \+ suffix \+ "\.txt"/);
  // eski sabit adlar kalmadı
  assert.doesNotMatch(PROGRAM, /"launcher\.json"|"startup-report\.txt"/);
  assert.match(PROGRAM, /LauncherState\.Save\(stateFile, key, rung\)/);
});

test('rapor güvenlik olay günlüklerini yalnız okur', () => {
  const diag = read('native/startup-launcher/Diagnostics.cs');
  assert.match(diag, /== Windows security event logs since the launcher started/);
  for (const log of ['Security-Mitigations/KernelMode', 'Security-Mitigations/UserMode', 'CodeIntegrity/Operational', 'AppLocker/EXE and DLL', 'Windows Defender/Operational']) {
    assert.ok(diag.includes('"Microsoft-Windows-' + log + '"'), log);
  }
  // yalnız sorgu, gezinme, çizim ve kapatma: silme, dışa aktarma, abonelik yok
  const evt = [...LAUNCHER.matchAll(/extern \w+ (Evt\w+)\(/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual(evt, ['EvtClose', 'EvtNext', 'EvtQuery', 'EvtRender']);
  // başlatıcının çalıştığı dakikalarla sınırlı
  assert.match(diag, /EventLogs\.Recent\(Program\.StartedUtc\.AddMinutes\(-2\), opt\.Target\)/);
});

/* #1335: klasörün izinlerinde bir uygulama paketi SID'i (S-1-15-2-…) olup
   ALL APPLICATION PACKAGES yoksa Electron açılışta durur. Kurucu, taşınabilir
   kabuk ve uygulamanın kendisi izni verir; başlatıcı durumu tanır. */
const IDA = require('../src/main/install-dir-access.js');

test('kurulum klasörü izni: ilk açılışta ve yarım kalan açılıştan sonra verilir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-ida-'));
  try {
    const exe = path.join(dir, 'app', 'CAYADEV Visualizer.exe');
    fs.mkdirSync(path.dirname(exe), { recursive: true });
    fs.writeFileSync(exe, 'x');
    const stateFile = path.join(dir, 'ud', 'startup', 'install-dir-access.json');
    const calls = [];
    const run = (file, args) => { calls.push([file, args]); };
    const go = () => IDA.prepareInstallDirAccess({ platform: 'win32', packaged: true, exePath: exe, stateFile, run, systemRoot: 'C:\\Windows' });
    // ilk açılış: izin verilir, açılış "yarım" kaydedilir
    let r = go();
    assert.strictEqual(r.ran, true);
    assert.deepStrictEqual(calls[0], [path.join('C:\\Windows', 'System32', 'icacls.exe'), [path.dirname(exe), '/grant', '*S-1-15-2-1:(OI)(CI)(RX)', '/Q']]);
    assert.strictEqual(JSON.parse(fs.readFileSync(stateFile, 'utf8')).pending, true);
    // hazır olmadan biten açılış: bir sonraki açılış yine dener
    r = go();
    assert.strictEqual(r.ran, true);
    r.markReady();
    // hazır olan açılıştan sonra: icacls çalışmaz
    r = go();
    assert.strictEqual(r.ran, false);
    assert.strictEqual(calls.length, 2);
    r.markReady();
    // exe değişti (güncelleme): yeniden verilir
    fs.writeFileSync(exe, 'xy');
    assert.strictEqual(go().ran, true);
    // icacls başarısızsa sessizce geçer
    const bad = IDA.prepareInstallDirAccess({ platform: 'win32', packaged: true, exePath: exe, stateFile, run: () => { throw new Error('denied'); } });
    assert.strictEqual(bad.ok, false);
    // Windows dışı ve geliştirme koşusu: hiçbir şey yapmaz
    assert.strictEqual(IDA.prepareInstallDirAccess({ platform: 'linux', packaged: true, exePath: exe, stateFile, run }).ran, false);
    assert.strictEqual(IDA.prepareInstallDirAccess({ platform: 'win32', packaged: false, exePath: exe, stateFile, run }).ran, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('kurulum klasörü izni main.js başında, Electron denetiminden önce kurulur', () => {
  const M = read('src/main/main.js');
  const at = M.indexOf("require('./install-dir-access').prepareInstallDirAccess(");
  assert.ok(at > 0);
  // ilk pencereden ve tek örnek kilidinden önce, eşzamanlı
  assert.ok(at < M.indexOf('requestSingleInstanceLock()'));
  assert.ok(at < M.indexOf('new BrowserWindow('));
  assert.match(M, /stateFile: path\.join\(app\.getPath\('userData'\), 'startup', 'install-dir-access\.json'\)/);
  assert.match(M, /app\.once\('ready', \(\) => installDirAccess\.markReady\(\)\);/);
});

test('kurucu izni kimlik kaydından sonra, PowerShell olmadan verir', () => {
  const nsh = read('scripts/installer.nsh');
  const grant = nsh.indexOf(`nsExec::ExecToLog '"$SYSDIR\\icacls.exe" "$INSTDIR" /grant *S-1-15-2-1:(OI)(CI)(RX) /Q'`);
  assert.ok(grant > 0, 'icacls satırı');
  assert.ok(grant > nsh.indexOf('install-identity.ps1'), 'kimlik kaydından sonra');
  assert.ok(grant < nsh.indexOf('!macroend'), 'customInstall içinde');
});

test('taşınabilir kabuk açılan klasöre izni exe çalışmadan önce verir, bir kez', () => {
  const STUB = require('../scripts/prepare-portable-stub');
  const fixture = [
    'Section',
    '  RMDir /r $INSTDIR',
    '  SetOutPath $INSTDIR',
    '  File /r "${APP_DIR_64}\\*.*"',
    '  System::Call \'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0\'',
    '\tExecWait "$INSTDIR\\${APP_EXECUTABLE_FILENAME} $R0" $0',
    '  SetOutPath $EXEDIR',
    '\tRMDir /r $INSTDIR',
    'SectionEnd',
    '',
  ].join('\n');
  const { text, changed } = STUB.patch(fixture);
  assert.ok(changed);
  const grant = text.indexOf(`nsExec::Exec '"$SYSDIR\\icacls.exe" "$INSTDIR" /grant *S-1-15-2-1:(OI)(CI)(RX) /Q'`);
  assert.ok(grant > text.indexOf('File /r'), 'dosyalar açıldıktan sonra');
  assert.ok(grant < text.indexOf('cayadev_run:'), 'exe çalışmadan önce');
  assert.ok(grant < text.indexOf('ExecWait'));
  assert.strictEqual(STUB.patch(text).changed, false);
  // yalnız eski (#822) yamayı taşıyan şablona izin adımı bir kez eklenir
  const old = text.replace(/  ; cayadev-portable-acl[^\n]*\n[^\n]*\n  Pop \$R8\n/, '');
  assert.ok(!old.includes(STUB.ACL_MARK));
  const again = STUB.patch(old);
  assert.ok(again.changed);
  assert.strictEqual(again.text, text);
});

test('başlatıcı okunamayan kurulum klasörünü tanır ve paket SID satırlarını listeler', () => {
  const diag = read('native/startup-launcher/Diagnostics.cs');
  assert.match(diag, /e\.Contains\("install_dir_access"\)/);
  assert.match(diag, /INSTALL FOLDER NOT READABLE/);
  // uygulama sonunda açıldıysa (kendini onardıysa) düzeltme satırı yazılmaz
  assert.match(diag, /if \(unreadable && success == null\)/);
  assert.match(diag, /\/grant \*S-1-15-2-1:\(OI\)\(CI\)\(RX\)/);
  assert.match(diag, /== App package entries in folder permissions/);
  // bizim kimlik paketimizin SID'i ayrıca işaretlenir
  assert.ok(diag.includes('S-1-15-2-2241375920-59977569-2036863800-1373678111-1581434484-3687213614-419963609'));
  // yalnız okur
  assert.doesNotMatch(diag, /SetAccessControl|AddAccessRule|SetAccessRule/);
});
