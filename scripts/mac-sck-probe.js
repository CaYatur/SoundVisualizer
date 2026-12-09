/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DENEY (#1283): ScreenCaptureKit akışı neden yalnız SoundVisualizer hariç
   tutulunca kopuyor? Hariç tutulan uygulamanın türü ve süzgeç biçimi
   değiştirilerek ayrılıyor. Yalnız test/mac-sck-probe dalında. */
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HELPER = path.join(ROOT, 'native', 'app-audio-helper-mac', 'build', 'app-audio-helper');
const ELECTRON = require(path.join(ROOT, 'node_modules', 'electron'));
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'sck-probe-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = [];
const log = (s) => { console.log(s); out.push(s); };

const MAIN = `
const { app, BrowserWindow } = require('electron');
const kind = process.env.PROBE_KIND;
app.whenReady().then(() => {
  const page = 'data:text/html,<body style="background:%23234">probe</body>';
  if (kind === 'nowindow') return;
  if (kind === 'visible' || kind === 'hidden' || kind === 'two') {
    const w = new BrowserWindow({ width: 400, height: 300 }); w.loadURL(page);
  }
  if (kind === 'hidden') { const h = new BrowserWindow({ show: false, width: 300, height: 200 }); h.loadURL(page); }
  if (kind === 'two') { const h = new BrowserWindow({ width: 300, height: 200, x: 500, y: 100 }); h.loadURL(page); }
  if (kind === 'transparent') {
    const t = new BrowserWindow({ width: 400, height: 300, transparent: true, frame: false }); t.loadURL('data:text/html,<body style="background:transparent">t</body>');
  }
  // Pencere çalkantısı: gizli ya da görünür pencere 300 ms'de bir açılıp kapanıyor
  if (kind === 'churn-hidden' || kind === 'churn-visible') {
    const w = new BrowserWindow({ width: 400, height: 300 }); w.loadURL(page);
    setInterval(() => {
      const h = new BrowserWindow({ show: kind === 'churn-visible', width: 200, height: 150, x: 600, y: 100 });
      h.loadURL(page);
      setTimeout(() => h.destroy(), 150);
    }, 300);
  }
  if (kind === 'resize') {
    const w = new BrowserWindow({ width: 400, height: 300 }); w.loadURL(page);
    let k = 0; setInterval(() => { k++; w.setSize(400 + (k % 2) * 50, 300); }, 300);
  }
  if (kind === 'audio' || kind === 'audio-silent') {
    const w = new BrowserWindow({ width: 400, height: 300 });
    const g = kind === 'audio' ? 0.2 : 0;
    w.loadURL('data:text/html,<body>audio<script>const c=new AudioContext();const o=c.createOscillator();o.frequency.value=660;const g=c.createGain();g.gain.value=' + g + ';o.connect(g).connect(c.destination);o.start();</script></body>');
  }
  if (kind === 'offscreen') {
    const o = new BrowserWindow({ show: false, webPreferences: { offscreen: true } }); o.loadURL(page);
    const w = new BrowserWindow({ width: 400, height: 300 }); w.loadURL(page);
  }
});
app.on('window-all-closed', () => {});
`;

function startProbeApp(kind) {
  const dir = path.join(WORK, 'app-' + kind);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'main.js'), MAIN);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe-' + kind, main: 'main.js' }));
  const env = { ...process.env, PROBE_KIND: kind };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = cp.spawn(ELECTRON, [dir, '--user-data-dir=' + path.join(dir, 'ud'), '--autoplay-policy=no-user-gesture-required'], { env, stdio: 'ignore', detached: true });
  return { pid: child.pid, kill: () => { try { process.kill(-child.pid, 'SIGTERM'); } catch { /* yok */ } } };
}

function startSv(sources, flags) {
  const ud = path.join(WORK, 'sv-' + sources.length + '-' + (flags || []).length);
  fs.mkdirSync(ud, { recursive: true });
  fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ audio: { sources }, stream: { enabled: false } }));
  const env = { ...process.env, SV_NO_ONBOARDING: '1', SV_DEBUG: '1' };
  delete env.ELECTRON_RUN_AS_NODE;
  let text = '';
  const child = cp.spawn(process.execPath, ['scripts/start.js', '--user-data-dir=' + ud].concat(flags || []), { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  child.stdout.on('data', (d) => { text += d; });
  child.stderr.on('data', (d) => { text += d; });
  const mainPid = () => {
    const ps = (cp.spawnSync('ps', ['-axo', 'pid=,args='], { encoding: 'utf8' }).stdout || '').split('\n');
    const l = ps.find((x) => x.includes('user-data-dir=' + ud) && !x.includes('--type=') && /Electron/.test(x));
    return l ? Number(l.trim().split(/\s+/)[0]) : 0;
  };
  return {
    mainPid, log: () => text,
    kill: () => { cp.spawnSync('pkill', ['-f', 'user-data-dir=' + ud]); try { process.kill(-child.pid, 'SIGTERM'); } catch { /* yok */ } },
  };
}

async function runHelper(pid, variant, novideo) {
  const env = { ...process.env, SV_SCK_VARIANT: variant };
  if (novideo) env.SV_SCK_NOVIDEO = '1';
  const h = cp.spawn(HELPER, ['--system', String(pid)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let bytes = 0; let err = '';
  h.stdout.on('data', (d) => { bytes += d.length; });
  h.stderr.on('data', (d) => { err += d; });
  let exit = null;
  h.on('exit', (c, s) => { exit = c == null ? s : c; });
  await sleep(6000);
  if (exit == null) h.kill('SIGTERM');
  await sleep(500);
  const stopped = /STREAM-STOPPED[^\n]*/.exec(err);
  const tag = (novideo ? variant + '+novideo' : variant);
  log(`  ${tag.padEnd(26)} ${stopped ? 'STOPPED ' + stopped[0].slice(15) : 'ok'} · ${bytes} B · exit=${exit}`);
  const extra = err.split('\n').filter((l) => /EXCLUDED-|START-FAIL|PERMISSION|NO-/.test(l));
  if (variant === 'apps' && !novideo) extra.slice(0, 12).forEach((l) => log('     ' + l));
  return !!stopped;
}

async function suite(label, pid) {
  log(`\n== ${label} (pid ${pid})`);
  if (!pid) { log('  no pid'); return; }
  for (const [v, nv] of [['apps', false], ['apps', true], ['apps-except-windows', false], ['windows', false], ['none', false]]) {
    await runHelper(pid, v, nv);
  }
}

(async () => {
  log('helper --check: ' + cp.spawnSync(HELPER, ['--check'], { encoding: 'utf8' }).stdout.trim());
  for (const kind of ['churn-hidden', 'churn-visible', 'resize']) {
    const a = startProbeApp(kind);
    await sleep(5000);
    await suite('electron ' + kind, a.pid);
    a.kill();
    await sleep(1500);
  }
  for (const [sources, flags] of [[['default'], []], [['default'], ['--remote-debugging-port=9339', '--inspect=9340']]]) {
    const sv = startSv(sources, flags);
    let pid = 0;
    for (let i = 0; i < 40 && !pid; i++) { await sleep(1000); pid = sv.mainPid(); }
    log('\n== SV startup (helper started as soon as the pid exists)');
    await runHelper(pid, 'apps', false);
    await runHelper(pid, 'apps', false);
    await sleep(8000);
    log('\n-- SV flags=' + flags.join(' ') + ' own helper lines (first 20 s):');
    sv.log().split('\n').filter((l) => /loopback|AUDIO-STATUS|native-audio|CAPTURE|demo|Demo/.test(l)).slice(0, 15).forEach((l) => log('   ' + l.slice(0, 200)));
    await suite('SoundVisualizer sources=' + JSON.stringify(sources) + ' ' + flags.join(' '), pid);
    const stops = (sv.log().match(/STREAM-STOPPED[^\n]*/g) || []);
    log(`  app's own helper: ${stops.length} stops${stops[0] ? ' · ' + stops[0] : ''}`);
    sv.kill();
    await sleep(2000);
  }
  fs.writeFileSync(path.join(ROOT, 'sck-probe-report.txt'), out.join('\n') + '\n');
})();
