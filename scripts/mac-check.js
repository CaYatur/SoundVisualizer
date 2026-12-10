/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GERÇEK MAC SINAMASI (#1283, #1286, #1288).

   Tek satırla çalıştırılır (scripts/mac-check.sh indirir, kurar, bunu çağırır):
     curl -fsSL https://raw.githubusercontent.com/CaYatur/SoundVisualizer/main/scripts/mac-check.sh | bash
   Depo kopyasında doğrudan: npm run check:mac [-- --skip-tests] [-- --skip-app]

   Ölçtükleri (AppAudioHelper.swift sonundaki DOĞRULANACAKLAR listesi):
     - ses motoru (audify) yükleniyor mu, birim testleri bu Mac'te geçiyor mu
     - Swift yardımcısı derleniyor mu, Ekran Kaydı izni okunuyor mu
     - --list: pencereli bir uygulama listede, sesli işareti doğru mu
     - --system: bilinen frekanstaki ton yakalanıyor mu; biçim 48 kHz stereo
       float32 mi; sessizlikte tampon geliyor mu; gecikme kabaca ne kadar
     - --capture include/exclude: iki uygulamada iki ton; yalnız seçilen geliyor mu
     - ebeveyn kapanınca yardımcı çıkıyor mu (PARENT-EXITED)
     - uygulamanın öz testi (--smoke) ve uygulamanın kendisi sistem sesini
       "Varsayılan" kaynaktan alıyor mu, kapanınca yardımcı kalıyor mu

   Ton, native/mac-check-tone'daki küçük bir uygulamadan çalar (hoparlörden
   kısa bip sesleri gelir). Rapor masaüstüne yazılır ve panoya kopyalanır;
   ev klasörü yolu ~ olarak yazılır, aygıt adları yazılmaz.

   Çıkış: 0 hepsi geçti, 1 en az bir FAIL, 2 Ekran Kaydı izni gerekiyor. */

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const SR = 48000;

// ---------- saf yardımcılar (tests/mac-check.test.js) ----------

/* Ham PCM (float32 LE, stereo, serpiştirilmiş) parçalarını tek mono diziye
   çevirir. Parçalar örnek sınırında bölünmüş olmayabilir; artık atılmaz,
   sonraki parçayla birleşir. */
function toMono(chunks) {
  const buf = Buffer.concat(chunks.map((c) => (Buffer.isBuffer(c) ? c : c.data)));
  const frames = Math.floor(buf.length / 8);
  const out = new Float32Array(frames);
  let bad = 0;
  for (let i = 0; i < frames; i++) {
    const l = buf.readFloatLE(i * 8);
    const r = buf.readFloatLE(i * 8 + 4);
    if (!Number.isFinite(l) || !Number.isFinite(r) || Math.abs(l) > 4 || Math.abs(r) > 4) bad++;
    out[i] = (l + r) / 2;
  }
  return { mono: out, frames, remainder: buf.length % 8, bad };
}

// Tek frekansın gücü (Goertzel), örnek başına normalize
function goertzel(x, freq, sr = SR, start = 0, end = x.length) {
  const n = end - start;
  if (n <= 0) return 0;
  const w = (2 * Math.PI * freq) / sr;
  const c = 2 * Math.cos(w);
  let s1 = 0;
  let s2 = 0;
  for (let i = start; i < end; i++) {
    const s0 = x[i] + c * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const p = s1 * s1 + s2 * s2 - c * s1 * s2;
  return p / (n * n);
}

function rms(x, start = 0, end = x.length) {
  let s = 0;
  for (let i = start; i < end; i++) s += x[i] * x[i];
  return end > start ? Math.sqrt(s / (end - start)) : 0;
}

const db = (a, b) => 10 * Math.log10((a + 1e-20) / (b + 1e-20));

/* Hangi ton baskın: iki frekansın gücü arasındaki dB farkı ve toplam
   seviye. 0.25 genlikli sinüsün Goertzel gücü ~ (0.25/2)^2 = 0.0156. */
function toneVerdict(mono, fa, fb) {
  const pa = goertzel(mono, fa);
  const pb = goertzel(mono, fb);
  return { level: rms(mono), pa, pb, diffDb: db(pa, pb) };
}

/* İlk kez tonun duyulduğu an (ms, parçanın varış saati). chunks: {t, data}.
   Blok blok bakılır; ton gücü eşiği geçen ilk blok. */
function firstHeard(chunks, freq, threshold = 1e-4) {
  let carry = Buffer.alloc(0);
  for (const c of chunks) {
    const buf = Buffer.concat([carry, c.data]);
    const frames = Math.floor(buf.length / 8);
    carry = buf.subarray(frames * 8);
    if (frames < 256) continue;
    const mono = new Float32Array(frames);
    for (let i = 0; i < frames; i++) mono[i] = (buf.readFloatLE(i * 8) + buf.readFloatLE(i * 8 + 4)) / 2;
    if (goertzel(mono, freq) > threshold) return c.t;
  }
  return null;
}

// Ev klasörü ve kullanıcı adı rapora girmesin
function redact(s, home = os.homedir(), user = (() => { try { return os.userInfo().username; } catch { return ''; } })()) {
  let out = String(s == null ? '' : s);
  if (home) out = out.split(home).join('~');
  if (user && user.length > 2) out = out.replace(new RegExp(user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '<user>');
  return out;
}

function parseArgs(argv) {
  const o = { skipTests: false, skipApp: false, skipSmoke: false, ci: false };
  for (const a of argv) {
    if (a === '--skip-tests') o.skipTests = true;
    else if (a === '--skip-app') o.skipApp = true;
    else if (a === '--skip-smoke') o.skipSmoke = true;
    else if (a === '--ci') o.ci = true;
  }
  return o;
}

module.exports = { toMono, goertzel, rms, db, toneVerdict, firstHeard, redact, parseArgs };

// ---------- çalıştırma ----------

if (require.main === module) {
  main().catch((e) => {
    console.error('Beklenmeyen hata: ' + redact(e && e.stack ? e.stack : e));
    process.exit(1);
  });
}

async function main() {
  if (process.platform !== 'darwin') {
    console.log('Bu sınama yalnız macOS içindir.');
    process.exit(1);
  }
  const opts = parseArgs(process.argv.slice(2));
  const WORK = path.join(os.tmpdir(), 'sv-mac-check');
  fs.mkdirSync(WORK, { recursive: true });
  const HELPER = path.join(ROOT, 'native', 'app-audio-helper-mac', 'build', 'app-audio-helper');
  const REPORT = opts.ci ? path.join(ROOT, 'mac-check-report.txt') : path.join(os.homedir(), 'Desktop', 'SoundVisualizer-mac-check.txt');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const results = [];
  const lines = [];
  const note = (s) => { lines.push(redact(s)); console.log('  ' + redact(s)); };
  /* Bu bölümde TERMİNALDEN başlatılan bir yardımcı ScreenCaptureKit ses
     vermediği için Core Audio Tap'a geçtiyse, dinleme terminalin kimliğiyle
     çalışıyor: macOS Sistem Sesi Kaydı iznini terminale yazıyor ve terminalin
     Info.plist'inde bu izin için açıklama yok (CI'da ölçüldü), dinleme hata
     vermeden sıfır veriyor. Paketli uygulamada bu durum yok. O bölümdeki FAIL
     satırları INFO'ya iniyor; yedek yolun kararı "uygulama kimliğiyle"
     satırlarında (Electron.app kimliği, açıklaması var) ve onlar FAIL veriyor. */
  let terminalTap = null;
  let seenTerminalTap = null; // bu Mac'te terminal kimliğiyle yedeğe geçildi mi
  let tapProven = false; // uygulama kimliğiyle dinleme bu Mac'te tonu duydu mu
  const rec = (status, title, detail) => {
    /* Gevşetme yalnız yedek yol bu Mac'te uygulama kimliğiyle KANITLANDIYSA:
       yoksa her yerde sessiz kalan bir dinleme "ALL PASS" gösterirdi. */
    if (status === 'FAIL' && terminalTap && (opts.ci || tapProven)) {
      status = 'INFO';
      detail = `${detail || ''} [yedek yol terminal kimliğiyle (${terminalTap}); karar "uygulama kimliğiyle" satırlarında]`;
    }
    results.push({ status, title, detail: redact(detail || '') });
    const mark = { PASS: '\x1b[32mPASS\x1b[0m', FAIL: '\x1b[31mFAIL\x1b[0m', INFO: '\x1b[36mINFO\x1b[0m', SKIP: '\x1b[33mSKIP\x1b[0m' }[status] || status;
    console.log(`[${mark}] ${title}${detail ? ' — ' + redact(detail) : ''}`);
  };
  const run = (cmd, args, o = {}) => cp.spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...o });
  /* "Uygulama" bölümünde uygulama terminalden açılıyor: yardımcısı yedeğe
     geçerse o da terminal kimliğiyle çalışır; önceki bölümlerde görüldüyse
     orada da aynı açıklama geçerli. */
  const section = (s) => { terminalTap = s === 'Uygulama' ? seenTerminalTap : null; console.log('\n\x1b[1m' + s + '\x1b[0m'); };

  /* Önceki (yarıda kesilmiş) turlardan kalan yardımcılar ScreenCaptureKit
     bağlantısını tutup yeni akışları sessiz bırakabiliyor; ölçümden önce
     temizlenir ve kaç tane bulunduğu rapora yazılır. Yalnız bu klasörün
     derlediği yardımcı ve sınama tonları; kurulu uygulamaya dokunulmaz. */
  {
    const stale = (run('pgrep', ['-f', 'app-audio-helper-mac/build/app-audio-helper']).stdout || '').trim();
    const tones = (run('pgrep', ['-f', 'SVTone-[ab].app/Contents/MacOS/SVTone']).stdout || '').trim();
    if (stale) run('pkill', ['-9', '-f', 'app-audio-helper-mac/build/app-audio-helper']);
    if (tones) run('pkill', ['-9', '-f', 'SVTone-[ab].app/Contents/MacOS/SVTone']);
    const count = (s) => (s ? s.split('\n').length : 0);
    lines.push(`başlangıçta kalan yardımcı: ${count(stale)}, kalan ton: ${count(tones)}${stale || tones ? ' (sonlandırıldı)' : ''}`);
    const others = (run('pgrep', ['-f', 'app-audio-helper']).stdout || '').trim();
    if (others) lines.push('başka app-audio-helper süreçleri (dokunulmadı): ' + others.split('\n').length);
  }

  function writeReport(extra) {
    const head = [
      'SoundVisualizer mac-check',
      'date: ' + new Date().toISOString(),
      'commit: ' + (run('git', ['rev-parse', '--short', 'HEAD']).stdout || '?').trim(),
      'macOS: ' + (run('sw_vers', ['-productVersion']).stdout || '?').trim() + ' (' + (run('sw_vers', ['-buildVersion']).stdout || '?').trim() + ')',
      'machine: ' + (run('sysctl', ['-n', 'machdep.cpu.brand_string']).stdout || '?').trim() + ', ' + os.arch() + ', ' + Math.round(os.totalmem() / 2 ** 30) + ' GB',
      'node: ' + process.version,
      '',
    ];
    const body = results.map((r) => `[${r.status}] ${r.title}${r.detail ? ' — ' + r.detail : ''}`);
    const text = head.concat(body, ['', 'notes:'], lines, extra ? ['', extra] : []).join('\n') + '\n';
    fs.writeFileSync(REPORT, text);
    if (!opts.ci) { try { cp.spawnSync('pbcopy', [], { input: text }); } catch { /* pano yoksa geç */ } }
    return text;
  }

  // ---- ton uygulaması ----
  const toneApps = {};
  function buildTone() {
    const bin = path.join(WORK, 'SVTone');
    const src = path.join(ROOT, 'native', 'mac-check-tone', 'main.swift');
    const r = run('xcrun', ['swiftc', '-O', '-target', (os.arch() === 'x64' ? 'x86_64' : 'arm64') + '-apple-macos13.0', src, '-o', bin]);
    if (r.status !== 0) throw new Error('ton uygulaması derlenemedi: ' + (r.stderr || '').slice(-600));
    // İki ayrı paket kimliği: include/exclude iki ayrı "uygulama" ister
    for (const [key, id] of [['a', 'com.cayadev.svcheck.tone-a'], ['b', 'com.cayadev.svcheck.tone-b']]) {
      const app = path.join(WORK, `SVTone-${key}.app`);
      fs.rmSync(app, { recursive: true, force: true });
      fs.mkdirSync(path.join(app, 'Contents', 'MacOS'), { recursive: true });
      fs.copyFileSync(bin, path.join(app, 'Contents', 'MacOS', 'SVTone'));
      fs.chmodSync(path.join(app, 'Contents', 'MacOS', 'SVTone'), 0o755);
      fs.writeFileSync(path.join(app, 'Contents', 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>${id}</string>
<key>CFBundleName</key><string>SVTone ${key.toUpperCase()}</string>
<key>CFBundleExecutable</key><string>SVTone</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
</dict></plist>
`);
      run('codesign', ['--force', '--sign', '-', app]);
      toneApps[key] = app;
    }
  }
  /* Tonu başlatır; pid ve START anını (epoch ms) döner. open -n her seferinde
     yeni örnek açar, -g öne getirmez. */
  async function startTone(key, hz, secs) {
    const out = path.join(WORK, `tone-${key}-${Date.now()}.out`);
    fs.writeFileSync(out, '');
    const r = run('open', ['-n', '-g', '--stdout', out, '--stderr', out, toneApps[key], '--args', String(hz), String(secs)]);
    if (r.status !== 0) throw new Error('open başarısız: ' + (r.stderr || '').trim());
    const end = Date.now() + 8000;
    let pid = 0;
    let start = 0;
    while (Date.now() < end) {
      if (!pid) {
        const p = run('pgrep', ['-n', '-f', `SVTone-${key}.app/Contents/MacOS/SVTone ${hz}`]);
        pid = Number((p.stdout || '').trim().split('\n').pop()) || 0;
      }
      const txt = fs.readFileSync(out, 'utf8');
      const m = txt.match(/START (\d+)/);
      if (m) start = Number(m[1]);
      if (/ENGINE-FAIL/.test(txt)) throw new Error('ton çalınamadı: ' + txt.trim());
      if (pid && start) break;
      await sleep(100);
    }
    if (!pid || !start) throw new Error(`ton uygulaması başlamadı (pid=${pid}, start=${start})`);
    return { pid, start };
  }
  const stopTones = () => { run('pkill', ['-f', 'SVTone-[ab].app/Contents/MacOS/SVTone']); };

  /* Yardımcıyı başlatır, stdout'u zaman damgalı parçalar olarak toplar.
     viaElectron: uygulamadaki gibi araya ELECTRON_RUN_AS_NODE ile çalışan
     Electron ikilisi girer (native-audio.js → loopback-helper.js → yardımcı). */
  /* Yardımcıyı Electron.app'in KENDİ kimliğiyle başlatır (LaunchServices,
     `open`): macOS'un izin için baktığı "sorumlu uygulama" o zaman terminal
     değil Electron.app olur. Core Audio Tap'ın izni (Sistem Sesi Kaydı)
     sorumlu uygulamanın Info.plist'inde NSAudioCaptureUsageDescription
     istiyor: Terminal.app'te yok (CI'da ölçüldü), Electron.app'te ve paketli
     uygulamada var. Anahtar yokken macOS sormadan yalnız sıfır veriyor; bu
     kip olmadan sınama paketli uygulamayı temsil etmezdi. stdout/stderr
     dosyaya yazılıp okunuyor (open borusu taşımıyor). */
  function startHelperAsApp(args, extraEnv = []) {
    const tag = `app-${Date.now()}`;
    const outF = path.join(WORK, tag + '.out');
    const errF = path.join(WORK, tag + '.err');
    const pidF = path.join(WORK, tag + '.pid');
    const exitF = path.join(WORK, tag + '.exit');
    for (const f of [outF, errF]) fs.writeFileSync(f, '');
    const relay = path.join(WORK, 'relay-app.js');
    fs.writeFileSync(relay, [
      "const fs=require('fs');const [pidF,exitF,exe,...a]=process.argv.slice(2);",
      "fs.writeFileSync(pidF,String(process.pid));",
      "const c=require('child_process').spawn(exe,a,{stdio:['ignore','inherit','inherit']});",
      "c.on('exit',(x,s)=>{fs.writeFileSync(exitF,String(x==null?(s||1):x));process.exit(x==null?1:x);});",
      "process.on('SIGTERM',()=>{c.kill('SIGTERM');});",
      '',
    ].join('\n'));
    const app = path.join(ROOT, 'node_modules', 'electron', 'dist', 'Electron.app');
    const opener = cp.spawn('open', ['-n', '-W', '-g', '--env', 'ELECTRON_RUN_AS_NODE=1', ...extraEnv.flatMap((e) => ['--env', e]), '--stdout', outF, '--stderr', errF,
      app, '--args', relay, pidF, exitF, HELPER, ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    const child = new (require('events'))();
    child.stdout = new (require('events'))();
    child.stderr = new (require('events'))();
    let openErr = '';
    opener.stderr.on('data', (d) => { openErr += d; });
    const offs = { out: 0, err: 0 };
    const pump = () => {
      for (const [k, f, ev] of [['out', outF, child.stdout], ['err', errF, child.stderr]]) {
        let size = 0;
        try { size = fs.statSync(f).size; } catch { continue; }
        if (size <= offs[k]) continue;
        const fd = fs.openSync(f, 'r');
        const buf = Buffer.alloc(size - offs[k]);
        fs.readSync(fd, buf, 0, buf.length, offs[k]);
        fs.closeSync(fd);
        offs[k] = size;
        ev.emit('data', buf);
      }
    };
    const timer = setInterval(pump, 50);
    opener.on('exit', (code) => {
      pump();
      clearInterval(timer);
      let x = null;
      try { x = Number(fs.readFileSync(exitF, 'utf8')); } catch { x = code === 0 ? 0 : 'open-failed ' + openErr.trim(); }
      if (openErr.trim()) child.stderr.emit('data', Buffer.from('OPEN ' + openErr.trim() + '\n'));
      child.emit('exit', x, null);
    });
    child.kill = (sig) => {
      try { process.kill(Number(fs.readFileSync(pidF, 'utf8')), sig || 'SIGTERM'); } catch { /* henüz yok ya da çıktı */ }
    };
    return child;
  }

  function startHelper(args, viaElectron, extraEnv = []) {
    let child;
    if (viaElectron === 'app') {
      child = startHelperAsApp(args, extraEnv);
    } else if (viaElectron) {
      const relay = path.join(WORK, 'relay.js');
      fs.writeFileSync(relay, "const c=require('child_process').spawn(process.argv[2],process.argv.slice(3),{stdio:['ignore','inherit','inherit']});c.on('exit',(x)=>process.exit(x==null?1:x));process.on('SIGTERM',()=>{c.kill('SIGTERM');});\n");
      const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
      child = cp.spawn(require(path.join(ROOT, 'node_modules', 'electron')), [relay, HELPER, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    } else {
      child = cp.spawn(HELPER, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    }
    /* started: İLK GERÇEK SES VERİSİ (AUDIO-FLOWING), *-CAPTURE-START değil.
       ScreenCaptureKit akışı açıp hiç ses vermeyebiliyor (gerçek Mac, 10.12);
       yardımcı o zaman 2.5 sn sonra Core Audio Tap'a geçiyor ve ikinci bir
       AUDIO-FLOWING yazıyor. Ölçüm her zaman en sonuncudan sayılır; yoksa
       yedeğe geçmiş, çalışan bir akış sessizlik penceresinden ölçülürdü. */
    const h = { child, chunks: [], err: '', exit: null, started: null, flows: 0 };
    child.stdout.on('data', (d) => h.chunks.push({ t: Date.now(), data: d }));
    child.stderr.on('data', (d) => {
      h.err += d.toString();
      const n = (h.err.match(/AUDIO-FLOWING/g) || []).length;
      if (n > h.flows) { h.flows = n; h.started = Date.now(); }
      const who = /TAP-STARTING[^\n]*responsible=-?\d+ ?(\S*)/.exec(h.err);
      if (who && viaElectron !== 'app' && !terminalTap && !/Electron|cayadev/i.test(who[1])) seenTerminalTap = terminalTap = who[1] || 'terminal';
    });
    child.on('exit', (code, sig) => { h.exit = code == null ? sig : code; });
    h.waitStart = async (ms = 12000) => {
      const end = Date.now() + ms;
      while (Date.now() < end && h.started == null && h.exit == null) await sleep(50);
      return h.started != null;
    };
    h.stop = async () => {
      if (h.exit == null) { child.kill('SIGTERM'); }
      const end = Date.now() + 3000;
      while (Date.now() < end && h.exit == null) await sleep(50);
      if (h.exit == null) child.kill('SIGKILL');
    };
    h.since = (t) => h.chunks.filter((c) => c.t >= t);
    return h;
  }
  const errLine = (h) => redact(h.err.trim().split('\n').slice(-3).join(' | '));

  console.log('\nSoundVisualizer Mac sınaması. Başka bir uygulamada müzik çalıyorsa durdurun;');
  console.log('hoparlörden birkaç kez kısa bip sesi gelecek. Toplam 10–25 dakika sürer.\n');

  // 1. ortam
  section('Ortam');
  const swVer = (run('sw_vers', ['-productVersion']).stdout || '').trim();
  rec(Number(swVer.split('.')[0]) >= 13 ? 'PASS' : 'FAIL', 'macOS 13 ya da yenisi', swVer);
  rec('INFO', 'işlemci', os.arch());

  // 2. ses motoru
  section('Ses motoru');
  {
    const r = run(process.execPath, ['scripts/check-runtime.js']);
    const dev = ((r.stdout || '').match(/^aygıt\s*:.*$/m) || [''])[0];
    rec(r.status === 0 ? 'PASS' : 'FAIL', 'audify yükleniyor (npm run check:runtime)', r.status === 0 ? dev.replace(/\s+/g, ' ') : (r.stderr || r.stdout || '').trim().slice(-400));
  }

  // 3. birim testleri
  section('Birim testleri');
  if (opts.skipTests) rec('SKIP', 'birim testleri', '--skip-tests');
  else {
    console.log('  (1–3 dakika)');
    const r = run(process.execPath, ['scripts/test.js']);
    const out = (r.stdout || '') + (r.stderr || '');
    const pick = (k) => ((out.match(new RegExp('^[#ℹ] ' + k + ' (\\d+)', 'm')) || [])[1]);
    const summary = `tests ${pick('tests') || '?'}, pass ${pick('pass') || '?'}, fail ${pick('fail') || '?'}, skipped ${pick('skipped') || '?'}`;
    /* Node 24'ün eski sürümleri macOS'ta saf JS bir test dosyasını ara sıra
       SIGSEGV ile düşürüyor: CI'da layer-mode-sections 10 koşuda 24.11.1'de 4,
       24.12.0'da 2 kez çöktü; 24.22.3 ve 22'de hiç (10.12.2026). Bu bir test
       hatası değil; düşen her dosya çökmeyse ayrıca söylenir. */
    const segv = (out.match(/signal: 'SIGSEGV'/g) || []).length;
    const failed = Number(pick('fail') || 0);
    const onlyCrash = r.status !== 0 && segv > 0 && segv >= failed;
    rec(r.status === 0 ? 'PASS' : onlyCrash ? 'INFO' : 'FAIL', 'npm test', summary
      + (onlyCrash ? ` — ${segv} dosyada Node çöktü (SIGSEGV), test hatası değil; Node ${process.version} yerine güncel bir 22 ya da 24 sürümü önerilir` : ''));
    if (r.status !== 0) {
      const fails = out.split('\n').filter((l) => /^not ok|✖/.test(l)).slice(0, 15);
      fails.forEach((l) => note('test fail: ' + l.trim()));
      /* Satır başlığı nedeni söylemiyor (dosya bütün olarak düşebiliyor: çökme, süre
         aşımı). Çıktının tamamı günlüklere, hata satırları rapora. */
      keepLog('npm-test.log', out);
      out.split('\n').filter((l) => /^\s+(error|code|failureType|message):|Error:|ERR_/.test(l))
        .slice(0, 12).forEach((l) => note('test detail: ' + redact(l.trim()).slice(0, 220)));
    }
  }

  // 4. yardımcı ve ton uygulaması
  section('Ses yakalama yardımcısı');
  {
    const r = run(process.execPath, ['scripts/prepare-app-audio-mac.js', '--strict']);
    const ok = r.status === 0 && fs.existsSync(HELPER);
    rec(ok ? 'PASS' : 'FAIL', 'Swift yardımcısı derleniyor', ok ? '' : (r.stderr || r.stdout || '').trim().slice(-600));
    if (!ok) { finish(); return; }
    const sig = run('codesign', ['-dv', HELPER]);
    note('codesign: ' + ((sig.stderr || '').match(/Signature=.*$/m) || ['?'])[0]);
  }
  try { buildTone(); rec('PASS', 'ton uygulaması derlendi', ''); } catch (e) { rec('FAIL', 'ton uygulaması derlendi', e.message); finish(); return; }

  // 5. izin
  section('Ekran Kaydı izni');
  const check = () => { try { return JSON.parse(run(HELPER, ['--check']).stdout.trim()).permission === true; } catch { return false; } };
  if (!check()) {
    run(HELPER, ['--request']);
    if (opts.ci) {
      rec('SKIP', 'Ekran Kaydı izni', 'koşucuda izin yok; yakalama adımları atlandı');
    } else {
      rec('INFO', 'Ekran Kaydı izni', 'henüz verilmedi');
      const msg = [
        'Ekran Kaydı izni gerekiyor (ScreenCaptureKit yalnız ses için de bunu istiyor).',
        '1. Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı (ya da Ekran Kaydı) bölümünü açın.',
        '2. Listede Terminal (ya da kullandığınız uçbirim) için anahtarı açın. Listede yoksa + ile ekleyin.',
        '3. macOS "çıkıp yeniden açın" derse Terminal\'i tamamen kapatıp (Cmd+Q) yeniden açın.',
        '4. Aynı satırı yeniden çalıştırın; bu sefer bağımlılık kurulumu atlanır.',
      ];
      console.log('\n\x1b[33m' + msg.join('\n') + '\x1b[0m');
      run('open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture']);
      writeReport('PERMISSION NEEDED: run again after granting Screen Recording to the terminal');
      process.exit(2);
    }
  } else {
    rec('PASS', 'Ekran Kaydı izni', 'verilmiş (--check true)');
  }
  const canCapture = check();

  if (canCapture) {
    // 6. uygulama listesi
    section('Uygulama listesi (--list)');
    try {
      const t = await startTone('a', 440, 6);
      await sleep(1500);
      const r = run(HELPER, ['--list']);
      let list = [];
      try { list = JSON.parse(r.stdout); } catch { /* aşağıda */ }
      const me = list.find((a) => a.pid === t.pid);
      rec(Array.isArray(list) && list.length ? 'PASS' : 'FAIL', '--list JSON döndü', `${list.length} uygulama`);
      rec(me ? 'PASS' : 'FAIL', 'pencereli ton uygulaması listede', me ? `name=${me.name} audible=${me.audible}` : 'listede yok');
      if (me) rec(me.audible === true ? 'PASS' : 'INFO', 'çalan uygulama "sesli" işaretli (macOS 14.2+)', String(me.audible));
      stopTones();
    } catch (e) { stopTones(); rec('FAIL', '--list', e.message); }

    /* 6b. Core Audio Tap (#1283): ScreenCaptureKit ses vermezse yardımcı
       sesi macOS 14.2+ Core Audio Tap ile alıyor (sistem ve uygulama başına).
       Bu yolun AYRI bir izni var (Yalnız Sistem Sesi Kaydı); ilk kullanımda
       macOS bir pencere açar ve yanıtlanana dek kurulum bekler. Bu yüzden
       izin ölçümlerden ÖNCE, burada isteniyor: sonraki bölümlerde yedeğe
       geçilirse pencere yüzünden ölçüm kaçmasın. Burada yalnız dinleme
       (--system-tap) denenir: hangi yolun bu Mac'te çalıştığı ayrı ayrı
       görünsün. GitHub'ın barındırılan koşucularında dinleme başlamıyor
       (yanıtlayan yok / AudioDeviceStart 0x10004003): duyulmaması FAIL değil
       INFO; ScreenCaptureKit'in sesi aşağıdaki bölümlerde zaten ölçülüyor. */
    section('Core Audio Tap (--system-tap)');
    {
      const tc = run(HELPER, ['--tap-check']);
      const tcOut = (tc.stdout || tc.stderr || '').trim();
      rec('INFO', 'Sistem Sesi Kaydı izni (Core Audio Tap)', tcOut);
      /* Terminalden çalışırken izin terminal uygulamasına yazılıyor (sorumlu
         süreç). Onun Info.plist'inde kullanım açıklaması yoksa macOS izni
         sormadan reddedebilir: o zaman bu Mac'te dinlemenin sonucu
         uygulamanın kendisini (paketteki anahtar var) temsil etmez. */
      const termId = process.env.__CFBundleIdentifier || '';
      if (termId) {
        let appPath = termId === 'com.apple.Terminal' ? '/System/Applications/Utilities/Terminal.app' : '';
        if (!appPath) appPath = ((run('mdfind', [`kMDItemCFBundleIdentifier == '${termId}'`]).stdout || '').split('\n')[0] || '').trim();
        const key = appPath ? run('plutil', ['-extract', 'NSAudioCaptureUsageDescription', 'raw', path.join(appPath, 'Contents', 'Info.plist')]) : null;
        note(`izin sorumlusu: ${termId} (${appPath || 'yolu bulunamadı'}), NSAudioCaptureUsageDescription ${key && key.status === 0 ? 'var' : 'yok'}`);
      }
      /* Dinleme Electron.app kimliğiyle (paketli uygulamadaki gibi) başlatılıyor;
         --tap-check terminalin iznini gösteriyor, Electron.app'inkini değil.
         İzin verilmişse ses hemen gelir ve beklenmez. */
      const wait = opts.ci ? 15000 : 62000; // yardımcı yanıtsız pencerede 59 sn'de çıkıyor
      if (!opts.ci) {
        console.log('\n\x1b[33mmacOS şimdi bir izin penceresi gösterebilir: "Electron" sistem sesini kaydetmek istiyor.');
        console.log('İzin Ver\'e basın (yaklaşık 55 sn içinde). Bu, uygulamanın kullandığı yedek ses yolunun izni');
        console.log('(Sistem Sesi Kaydı); sonra Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı\'ndan');
        console.log('kaldırılabilir. Pencere çıkmazsa bir şey yapmanız gerekmiyor.\x1b[0m\n');
      }
      try {
        await startTone('a', 440, wait / 1000 + 30);
        await sleep(500);
        /* İzin pencerede yeni verildiyse yardımcı sessiz kalıp kendini kapatıyor
           ("permission was granted while this helper ran"); uygulamada ana süreç
           yenisini açar, burada bir kez yeniden deneniyor. */
        let tapHeard = false;
        for (let attempt = 1; attempt <= 2; attempt++) {
          const h = startHelper(['--system-tap', '1'], 'app');
          const ok = await h.waitStart(wait);
          let regrant = false;
          if (!ok) {
            /* Pencere 59 sn'de yanıtlanmadıysa yardımcı çıkıyor; ikinci deneme
               pencereyi yeniden getirir. */
            regrant = /not answered in 59 s/.test(h.err);
            if (!(regrant && attempt === 1)) rec(opts.ci ? 'INFO' : 'FAIL', 'Core Audio Tap (uygulama kimliğiyle) başladı', `hayır: ${errLine(h)}`);
          }
          else {
            await sleep(5000);
            regrant = /permission was granted while/.test(h.err);
            if (!(regrant && attempt === 1)) {
              const m = toMono(h.since(h.started + 300).map((c) => c.data));
              const v = toneVerdict(m.mono, 440, 1000);
              if (v.pa > 1e-4 && v.diffDb > 10) tapHeard = tapProven = true;
              /* Gerçek Mac'te bu satır yedek yolun kararı: başladı ama duymadıysa FAIL
                 (CI'da dinleme başlamıyor, orada INFO). */
              rec(v.pa > 1e-4 && v.diffDb > 10 ? 'PASS' : (opts.ci ? 'INFO' : 'FAIL'), 'Core Audio Tap (uygulama kimliğiyle): 440 Hz ton duyuldu',
                `seviye ${v.level.toFixed(4)}, 440/1000 farkı ${v.diffDb.toFixed(1)} dB, ${(m.frames / SR).toFixed(2)} sn veri / ~4.7 sn; ${(h.err.match(/SYSTEM-CAPTURE-START[^\n]*/) || [''])[0]}`);
            }
          }
          await h.stop();
          noteBackends(`--system-tap (uygulama kimliğiyle${attempt > 1 ? ', 2. deneme' : ''})`, h.err);
          if (!(regrant && attempt === 1)) break;
          note(/not answered in 59 s/.test(h.err) ? 'izin penceresi 59 sn içinde yanıtlanmadı; bir kez daha soruluyor'
            : 'Sistem Sesi Kaydı izni bu sınama sırasında verildi; yardımcı yeniden başlatıldı');
        }
        /* Yedeğe geçiş, uygulamanın kullandığı yolla (--system) uçtan uca:
           SV_MAC_FORCE_TAP_FALLBACK=1 ScreenCaptureKit sesini yok saydırıyor,
           yardımcı 2.5 sn'de NO-AUDIO deyip dinlemeye geçmeli. CI dinlemeyi
           başlatamıyor (0x10004003), orada geçiş kararı ve kurulum adımları
           sınanır; gerçek Mac'te izin verildiyse ton da duyulmalı. */
        /* Yalnız CI'da: --system önce ScreenCaptureKit'i açıyor, onun izni
           (Ekran Kaydı) de sorumlu uygulamaya yazılıyor. Gerçek Mac'te
           Electron.app'in bu izni yok; satır yeni bir izin penceresi açar ve
           yanlış FAIL verirdi. Orada kararı yukarıdaki satır veriyor. */
        if (!opts.ci) note('zorlanmış yedek satırı yalnız CI\'da koşuyor (Electron.app\'in burada Ekran Kaydı izni yok); yedek yolun kararı "Core Audio Tap (uygulama kimliğiyle)" satırı');
        else {
        stopTones();
        await startTone('a', 440, 30);
        await sleep(500);
        {
          const h = startHelper(['--system'], 'app', ['SV_MAC_FORCE_TAP_FALLBACK=1']);
          const end = Date.now() + 20000;
          while (Date.now() < end && h.exit == null && !/AUDIO-FLOWING backend=coreaudio-tap|TAP-FAIL|TAP-PERMISSION|TAP-STEP format/.test(h.err)) await sleep(100);
          await sleep(1000);
          const chain = /FORCED-FALLBACK/.test(h.err) && /NO-AUDIO/.test(h.err) && /TAP-STARTING/.test(h.err)
            && /create-aggregate-device status=0/.test(h.err) && !/AUDIO-FLOWING backend=screencapturekit/.test(h.err);
          rec(chain ? 'PASS' : 'FAIL', 'zorlanmış yedek: ses gelmeyince Core Audio Tap\'a geçiyor', chain ? 'NO-AUDIO → TAP-STARTING → kurulum adımları' : `çıkış=${h.exit} ${errLine(h)}`);
          if (/AUDIO-FLOWING backend=coreaudio-tap/.test(h.err) || tapHeard) {
            await h.waitStart(5000);
            await sleep(3000);
            const m = toMono(h.since((h.started || Date.now()) + 300).map((c) => c.data));
            const v = toneVerdict(m.mono, 440, 1000);
            const heard = v.pa > 1e-4 && v.diffDb > 10;
            rec(heard ? 'PASS' : (tapHeard ? 'FAIL' : 'INFO'), 'zorlanmış yedek: 440 Hz ton --system yolunda duyuldu',
              `seviye ${v.level.toFixed(4)}, 440/1000 farkı ${v.diffDb.toFixed(1)} dB, ${(m.frames / SR).toFixed(2)} sn veri / ~2.7 sn; ${(h.err.match(/SYSTEM-CAPTURE-START[^\n]*coreaudio-tap[^\n]*/) || [''])[0]}`);
          }
          await h.stop();
          noteBackends('zorlanmış yedek (uygulama kimliğiyle)', h.err);
        }
        }
        const after = (run(HELPER, ['--tap-check']).stdout || '').trim();
        if (after !== tcOut) note('Sistem Sesi Kaydı izni sonra: ' + after);
      } catch (e) { rec('INFO', 'Core Audio Tap', e.message); }
      stopTones();
      /* İzin penceresinde bekleyen (yanıtlanmamış) bir yardımcı ya da onu
         taşıyan Electron kalırsa sonraki ölçümleri etkileyebilir: kaç tane
         kaldığı rapora, kendisi sonlandırılır. */
      await sleep(1000);
      const left = (run('pgrep', ['-f', 'app-audio-helper-mac/build/app-audio-helper']).stdout || '').trim();
      const relays = (run('pgrep', ['-f', 'relay-app.js']).stdout || '').trim();
      if (left) run('pkill', ['-9', '-f', 'app-audio-helper-mac/build/app-audio-helper']);
      if (relays) run('pkill', ['-9', '-f', 'relay-app.js']);
      if (left || relays) note(`dinleme bölümünden kalan süreç: yardımcı ${left ? left.split('\n').length : 0}, aktarıcı ${relays ? relays.split('\n').length : 0} (sonlandırıldı)`);
      await sleep(500);
    }

    // 7. tüm sistem sesi
    section('Tüm sistem sesi (--system)');
    {
      const h = startHelper(['--system']);
      const ok = await h.waitStart();
      const startLines = (h.err.match(/SYSTEM-CAPTURE-START[^\n]*/g) || []);
      rec(ok ? 'PASS' : 'FAIL', 'SYSTEM-CAPTURE-START ve ilk ses verisi', ok ? startLines[startLines.length - 1] : `çıkış=${h.exit} ${errLine(h)}`);
      if (ok) {
        await sleep(1500);
        const quiet = toMono(h.since(h.started).map((c) => c.data));
        rec(quiet.frames > SR * 0.8 ? 'PASS' : 'INFO', 'sessizlikte de tampon geliyor', `${(quiet.frames / SR).toFixed(2)} sn veri / ~1.5 sn`);
        try {
          const t = await startTone('a', 440, 4);
          await sleep(3500);
          const seg = h.chunks.filter((c) => c.t >= t.start);
          const m = toMono(seg.map((c) => c.data));
          const v = toneVerdict(m.mono, 440, 1000);
          rec(m.remainder === 0 && m.bad === 0 ? 'PASS' : 'FAIL', 'biçim: float32 stereo, geçerli değerler', `artık bayt ${m.remainder}, geçersiz örnek ${m.bad}`);
          rec(v.pa > 1e-4 && v.diffDb > 10 ? 'PASS' : 'FAIL', '440 Hz ton sistem sesinde duyuldu', `seviye ${v.level.toFixed(4)}, 440/1000 farkı ${v.diffDb.toFixed(1)} dB`);
          const heard = firstHeard(seg, 440);
          rec('INFO', 'gecikme (ses motoru başlangıcından ilk duyulan bloğa)', heard ? `${heard - t.start} ms` : 'ölçülemedi');
          const rate = m.frames / Math.max(0.001, (seg.length ? seg[seg.length - 1].t - seg[0].t : 1) / 1000);
          note(`--system örnek hızı (kaba): ${Math.round(rate)} /sn (beklenen ~48000)`);
        } catch (e) { rec('FAIL', 'ton sistem sesinde', e.message); }
        stopTones();
        /* Başka bir süreç uygulama listesini (--list, SCShareableContent)
           isteyince açık akış -3805 ile duruyor (#1283; gerçek Mac'te ve CI'da
           ölçüldü). Yardımcı aynı süzgeçle yeniden başlamalı ve çıkmamalı;
           ton boyunca ses kesintisiz gelmeli. */
        try {
          const t = await startTone('a', 440, 7);
          await sleep(800);
          /* --list engellemeden: spawnSync Node'u durdurur, yardımcının borusu
             okunmaz ve dolunca ses kendiliğinden düşer; ölçülen şey kesinti olmalı. */
          const listAsync = () => new Promise((res) => { const c = cp.spawn(HELPER, ['--list'], { stdio: 'ignore' }); c.on('exit', res); c.on('error', res); });
          for (let i = 0; i < 3; i++) { await listAsync(); await sleep(700); }
          // Art arda iki kesinti: ikincisi yeniden başlatma sürerken gelir (uygulamada görüldü)
          cp.spawn(HELPER, ['--list'], { stdio: 'ignore' });
          await sleep(200);
          cp.spawn(HELPER, ['--list'], { stdio: 'ignore' });
          await sleep(1500);
          await sleep(1000);
          const seg = h.chunks.filter((c) => c.t >= t.start + 500);
          const span = seg.length ? (seg[seg.length - 1].t - seg[0].t) / 1000 : 0;
          const m = toMono(seg.map((c) => c.data));
          const v = toneVerdict(m.mono, 440, 1000);
          const restarts = (h.err.match(/STREAM-RESTART/g) || []).length;
          const resumed = (h.err.match(/STREAM-RESUMED/g) || []).length;
          const alive = h.exit == null;
          // Boşluk nerede: parçalar arası en uzun süre ve yeniden başlatma süreleri
          let maxGap = 0;
          for (let i = 1; i < seg.length; i++) maxGap = Math.max(maxGap, seg[i].t - seg[i - 1].t);
          const took = (h.err.match(/STREAM-RESUMED after (\d+) ms/g) || []).map((x) => x.replace(/\D+/g, ''));
          note(`--list satırı: en uzun veri boşluğu ${maxGap} ms; yeniden başlatma süreleri ${took.join(', ') || '-'} ms`);
          // Yarım saniyelik dilimlerde veri: eksik nerede (her dilim 0.5 sn = 24000 kare beklenir)
          const bins = [];
          for (const c of seg) { const k = Math.floor((c.t - seg[0].t) / 500); bins[k] = (bins[k] || 0) + c.data.length / 8; }
          note('--list satırı: 0.5 sn dilimlerde kare (beklenen 24000): ' + Array.from(bins, (x) => Math.round((x || 0) / 1000) + 'k').join(' '));
          /* --list artık ScreenCaptureKit'e sormuyor (NSWorkspace): akış hiç
             kesilmemeli. Yeniden başlatma olduysa tetikleyici hâlâ duruyor. */
          rec(alive && restarts === 0 && v.pa > 1e-4 && m.frames > SR * span * 0.85 ? 'PASS' : 'FAIL',
            '--list sırasında akış sürüyor (yeniden başlatma)',
            `çıkış=${alive ? 'yok' : h.exit}, ${(m.frames / SR).toFixed(2)} sn veri / ${span.toFixed(2)} sn, yeniden başlatma ${restarts}, sürdü ${resumed}, 440 Hz ${v.diffDb.toFixed(1)} dB`);
        } catch (e) { rec('FAIL', '--list sırasında akış', e.message); }
        stopTones();
      }
      await h.stop();
      noteBackends('--system', h.err);
    }

    /* 7b. uygulamanın kendi kullanımı: --system <pid> o uygulamayı hariç tutar
       (uygulama kendi ana sürecini verir). A (440) hariç, B (1000) duyulmalı;
       akış kopmamalı. */
    section('Tüm sistem sesi, bir uygulama hariç (--system <pid>)');
    for (const via of [false, true]) {
      const tag = via ? ' (Electron üzerinden, uygulamadaki gibi)' : '';
      try {
        const a = await startTone('a', 440, 9);
        await startTone('b', 1000, 9);
        await sleep(600);
        const h = startHelper(['--system', String(a.pid)], via);
        const ok = await h.waitStart();
        if (!ok) rec('FAIL', '--system <pid> başladı' + tag, `çıkış=${h.exit} ${errLine(h)}`);
        else {
          await sleep(3000);
          const m = toMono(h.since(h.started + 300).map((c) => c.data));
          const v = toneVerdict(m.mono, 440, 1000);
          const stopped = /STREAM-STOPPED/.test(h.err) || h.exit != null;
          rec(stopped ? 'FAIL' : 'PASS', '--system <pid>: akış kopmadan sürüyor' + tag, stopped ? `çıkış=${h.exit} ${errLine(h)}` : (h.err.match(/SYSTEM-CAPTURE-START[^\n]*/g) || ['']).pop());
          rec(v.diffDb < -15 ? 'PASS' : 'FAIL', '--system <pid>: hariç tutulan duyulmuyor, öteki duyuluyor' + tag, `440/1000 farkı ${v.diffDb.toFixed(1)} dB, seviye ${v.level.toFixed(4)}`);
        }
        await h.stop();
      } catch (e) { rec('FAIL', '--system <pid>' + tag, e.message); }
      stopTones();
      await sleep(500);
    }

    // 8. uygulama başına: içer / hariç tut
    section('Uygulama başına yakalama (--capture)');
    try {
      // Yedeğe geçilirse her kip ~3 sn geç başlıyor: ton ikisini de kapsasın
      const a = await startTone('a', 440, 16);
      const b = await startTone('b', 1000, 16);
      await sleep(800);
      for (const mode of ['include', 'exclude']) {
        const h = startHelper(['--capture', String(a.pid), mode]);
        const ok = await h.waitStart();
        if (!ok) { rec('FAIL', `--capture ${mode}`, `çıkış=${h.exit} ${errLine(h)}`); await h.stop(); continue; }
        await sleep(2500);
        const m = toMono(h.since(h.started + 300).map((c) => c.data));
        const v = toneVerdict(m.mono, 440, 1000);
        await h.stop();
        noteBackends('--capture ' + mode, h.err);
        if (mode === 'include') {
          rec(v.diffDb > 15 ? 'PASS' : 'FAIL', 'include: yalnız seçilen uygulamanın sesi (440 Hz)', `440/1000 farkı ${v.diffDb.toFixed(1)} dB, seviye ${v.level.toFixed(4)}`);
        } else {
          rec(v.diffDb < -15 ? 'PASS' : 'FAIL', 'exclude: seçilen dışındaki ses (1000 Hz), seçilen yok', `440/1000 farkı ${v.diffDb.toFixed(1)} dB, seviye ${v.level.toFixed(4)}`);
        }
      }
    } catch (e) { rec('FAIL', '--capture', e.message); }
    stopTones();
    await sleep(500);

    // 9. hedef kapanınca
    section('Hedef ve ebeveyn kapanınca');
    try {
      const a = await startTone('a', 440, 3);
      const h = startHelper(['--capture', String(a.pid), 'include']);
      await h.waitStart();
      const end = Date.now() + 9000;
      while (Date.now() < end && h.exit == null) await sleep(100);
      rec(h.exit != null && /TARGET-EXITED/.test(h.err) ? 'PASS' : 'FAIL', 'hedef uygulama kapanınca yardımcı çıkıyor (TARGET-EXITED)', h.exit != null ? `çıkış=${h.exit}` : 'hâlâ çalışıyor');
      await h.stop();
    } catch (e) { rec('FAIL', 'TARGET-EXITED', e.message); }
    {
      // Ebeveyn bash; 2 sn sonra çıkar, yardımcı launchd'ye kalır ve kendini kapatmalı
      const r = run('bash', ['-c', `"${HELPER}" --system >/dev/null 2>&1 & echo $!; sleep 2`]);
      const pid = Number((r.stdout || '').trim()) || 0;
      const t0 = Date.now();
      let alive = pid > 0;
      while (alive && Date.now() - t0 < 8000) {
        try { process.kill(pid, 0); await sleep(200); } catch { alive = false; }
      }
      if (alive) { try { process.kill(pid, 'SIGKILL'); } catch { /* yok */ } }
      rec(pid && !alive ? 'PASS' : 'FAIL', 'ebeveyn kapanınca yardımcı çıkıyor (PARENT-EXITED)', pid ? (alive ? '8 sn sonra hâlâ çalışıyordu' : `${Date.now() - t0} ms içinde`) : 'başlatılamadı');
    }
  } else {
    rec('SKIP', 'yakalama ölçümleri', 'Ekran Kaydı izni yok');
  }

  // 10. uygulama
  section('Uygulama');
  if (opts.skipApp) rec('SKIP', 'uygulama sınamaları', '--skip-app');
  else if (opts.skipSmoke) {
    // Hızlı tur: öz test atlanır, uygulamanın ses satırları kalır
    rec('SKIP', 'öz test', '--skip-smoke');
    if (canCapture) await appAudio();
  } else {
    const smokeUd = path.join(WORK, 'smoke-profile');
    fs.rmSync(smokeUd, { recursive: true, force: true });
    console.log('  öz test (5–12 dakika, pencereler açılıp kapanır)');
    const r = run(process.execPath, ['scripts/start.js', '--user-data-dir=' + smokeUd, '--smoke'], { timeout: 25 * 60 * 1000 });
    const out = (r.stdout || '') + (r.stderr || '');
    const res = (out.match(/RESULT: (\w+)/) || [])[1];
    rec(res === 'PASS' ? 'PASS' : 'FAIL', 'öz test (npm run smoke, yalıtılmış profil)', res || (r.error ? r.error.message : 'RESULT satırı yok'));
    if (res !== 'PASS') {
      const own = out.split('\n').filter((l) => /\[SMOKE\]\s+!/.test(l));
      (own.length ? own : out.split('\n').filter((l) => /FAIL|✗/.test(l))).slice(0, 20).forEach((l) => note('smoke: ' + l.trim()));
    }
    noteStreamStops('smoke', out);
    keepLog('smoke.log', out);

    if (canCapture) await appAudio();
  }

  finish();

  /* Uygulamanın kendisi: "Varsayılan" kaynakla açılır (macOS'ta yardımcının
     --system kipi), panel önizlemesine gelen ses karelerinin seviyesi tonla
     ve tonsuz ölçülür; kapanınca yardımcı süreç kalmamalı. */
  async function appAudio() {
    const ud = path.join(WORK, 'app-profile');
    fs.rmSync(ud, { recursive: true, force: true });
    fs.mkdirSync(ud, { recursive: true });
    fs.writeFileSync(path.join(ud, 'settings.json'), JSON.stringify({ audio: { sources: ['default'] }, stream: { enabled: false } }));
    const port = 9339;
    const env = { ...process.env, SV_NO_ONBOARDING: '1', SV_DEBUG: '1' };
    delete env.ELECTRON_RUN_AS_NODE;
    let appOut = '';
    const inspectPort = 9340;
    const app = cp.spawn(process.execPath, ['scripts/start.js', '--user-data-dir=' + ud, '--remote-debugging-port=' + port, '--inspect=' + inspectPort], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const appT0 = Date.now();
    const stamp = (d) => String(d).split('\n').filter(Boolean).map((l) => '+' + (Date.now() - appT0) + ' ' + l).join('\n') + '\n';
    app.stdout.on('data', (d) => { appOut += stamp(d); });
    app.stderr.on('data', (d) => { appOut += stamp(d); });
    const kill = () => {
      run('pkill', ['-f', 'user-data-dir=' + ud]);
      try { process.kill(-app.pid, 'SIGTERM'); } catch { /* yok */ }
    };
    try {
      let target = null;
      for (let i = 0; i < 60 && !target; i++) {
        await sleep(1000);
        try {
          const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
          target = list.find((x) => x.type === 'page' && /admin\/index\.html/.test(x.url));
        } catch { /* henüz yok */ }
      }
      if (!target) { rec('FAIL', 'uygulama açıldı (panel)', '60 sn içinde panel bulunamadı'); kill(); return; }
      rec('PASS', 'uygulama açıldı (panel)', '');
      const ws = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      let id = 0;
      const pend = new Map();
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
      const ev = (expression) => new Promise((res) => {
        const i = ++id;
        pend.set(i, (d) => res(d.result && d.result.result ? d.result.result.value : null));
        ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
      });
      /* The panel's preview starts on the Demo signal and re-syncs its own
         subscription on every status change, which turns a bare
         subscribePreview(true) back off. Switch the preview to Live the way
         the badge does (stored choice + reload), then measure. */
      const live = await ev(`localStorage.getItem('sv-preview-live')`);
      if (live !== '1') {
        await ev(`(()=>{localStorage.setItem('sv-preview-live','1');setTimeout(()=>location.reload(),50);return true})()`);
        await sleep(6000);
      }
      await ev(`(()=>{window.api.subscribePreview&&window.api.subscribePreview(true);window.__svlv=[];window.api.onNativeAudio(f=>{const a=f&&f.left;if(!a)return;let s=0;for(let i=0;i<a.length;i++){const x=(a[i]-128)/128;s+=x*x}window.__svlv.push([Date.now(),Math.sqrt(s/a.length)])});return true})()`);
      await sleep(6000); // yakalama başlasın, sonra sessizlik ölçülsün
      const quiet = await ev(`(()=>{const t=Date.now()-2500;const v=window.__svlv.filter(x=>x[0]>t).map(x=>x[1]);return [v.length, v.length? v.reduce((a,b)=>a+b,0)/v.length : 0]})()`);
      const tone = await startTone('a', 440, 4);
      await sleep(3000);
      const loud = await ev(`(()=>{const t=Date.now()-2500;const v=window.__svlv.filter(x=>x[0]>t).map(x=>x[1]);return [v.length, v.length? v.reduce((a,b)=>a+b,0)/v.length : 0]})()`);
      stopTones();
      const qv = quiet ? quiet[1] : 0;
      const lv = loud ? loud[1] : 0;
      rec(loud && loud[0] > 10 ? 'PASS' : 'FAIL', 'panele ses kareleri geliyor', `${loud ? loud[0] : 0} kare / 2.5 sn`);
      rec(lv > 0.01 && lv > qv * 4 ? 'PASS' : 'FAIL', 'uygulama sistem sesini Varsayılan kaynaktan alıyor', `sessiz ${qv.toFixed(4)} → tonla ${lv.toFixed(4)}`);
      void tone;
      const st = await ev(`(async()=>{try{const s=await window.api.getSettings();return JSON.stringify(s.audio&&s.audio.sources)}catch(e){return String(e)}})()`);
      note('app audio.sources: ' + st);
      /* Ayırıcı deney: uygulama açıkken onun ana sürecini, uygulamanın DIŞINDAN
         başlatılan yardımcıyla hariç tut. Burada kopmuyorsa kopma uygulamanın
         yardımcıyı başlatma zincirinden, kopuyorsa Electron uygulamasını hariç
         tutmaktan geliyor. */
      const ps = (run('ps', ['-axo', 'pid=,args=']).stdout || '').split('\n');
      const mainLine = ps.find((l) => l.includes('user-data-dir=' + ud) && !l.includes('--type=') && /Electron/.test(l));
      const mainPid = mainLine ? Number(mainLine.trim().split(/\s+/)[0]) : 0;
      if (mainPid) {
        const h = startHelper(['--system', String(mainPid)]);
        const ok = await h.waitStart();
        await startTone('a', 440, 4);
        await sleep(3000);
        const stopped = !ok || /STREAM-STOPPED/.test(h.err) || h.exit != null;
        const m = toMono(h.since((h.started || Date.now()) + 300).map((c) => c.data));
        const lvl = rms(m.mono);
        // Ton çalıyor: yalnız sessizlik saatinin sıfırları geliyorsa geçmemeli (gerçek Mac, 10.12)
        rec(stopped || lvl < 0.01 ? 'FAIL' : 'PASS', 'dışarıdan yardımcı, açık uygulama hariç: akış sürüyor ve tonu duyuyor', stopped ? `çıkış=${h.exit} ${errLine(h)}` : `seviye ${lvl.toFixed(4)}`);
        await h.stop();
        stopTones();
      } else note('uygulamanın ana süreci bulunamadı (ps)');
      await mainProcessSpawns(inspectPort);
      ws.close();
    } catch (e) {
      rec('FAIL', 'uygulama ses sınaması', e.message);
    }
    kill();
    await sleep(1000);
    const t0 = Date.now();
    let left = '';
    while (Date.now() - t0 < 8000) {
      left = (run('pgrep', ['-f', 'app-audio-helper-mac/build/app-audio-helper']).stdout || '').trim();
      if (!left) break;
      await sleep(250);
    }
    noteStreamStops('app', appOut);
    keepLog('app.log', appOut);
    rec(left ? 'FAIL' : 'PASS', 'uygulama kapanınca yardımcı kalmıyor', left ? `kalan pid: ${left.replace(/\n/g, ',')}` : `${Date.now() - t0} ms`);
    if (left) run('pkill', ['-f', 'app-audio-helper-mac/build/app-audio-helper']);
  }

  /* Yardımcıyı uygulamanın ANA SÜRECİNDEN başlatır (Node denetçisiyle):
     uygulamadaki ata zinciri birebir. Bir kez uygulamayı hariç tutarak
     (--system <ana pid>), bir kez hiçbir şeyi hariç tutmadan (--system 1:
     izlenen süreç launchd, dışlanan uygulama yok). Biri kopup öteki
     kopmuyorsa neden "kendi uygulamasını hariç tutmak". */
  async function mainProcessSpawns(inspectPort) {
    let target = null;
    try {
      const list = await (await fetch(`http://127.0.0.1:${inspectPort}/json/list`)).json();
      target = list[0];
    } catch { /* yok */ }
    if (!target) { note('ana süreç denetçisine bağlanılamadı'); return; }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0;
    const pend = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
    const ev = (expression) => new Promise((res) => {
      const i = ++id;
      pend.set(i, (d) => res(d.result && d.result.result ? d.result.result.value : JSON.stringify(d.result || d.error || null)));
      ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    for (const [label, argExpr] of [['uygulama hariç', 'String(process.pid)'], ['hiçbir şey hariç değil', "'1'"]]) {
      await startTone('a', 440, 12);
      /* Baytlar ilk gerçek ses verisinden (AUDIO-FLOWING) sonra 3 sn sayılır:
         ScreenCaptureKit ses vermezse yardımcı 2.5 sn sonra dinlemeye geçiyor.
         Sessizlik saati tek başına ~120 bayt/ms yazar (gerçek Mac, 10.12),
         gerçek tamponlar ~384 bayt/ms (48 kHz stereo float32). */
      const expr = `new Promise((res)=>{const cp=process.mainModule.require('child_process');`
        + `const c=cp.spawn(${JSON.stringify(HELPER)},['--system',${argExpr}],{stdio:['ignore','pipe','pipe']});`
        + `let n=0,n0=-1,t0=0,err='';const t1=Date.now();`
        + `const done=()=>{try{c.kill()}catch(e){};res(JSON.stringify({bytes:n0<0?0:n-n0,ms:t0?Date.now()-t0:0,wait:t0?t0-t1:-1,err:err.slice(0,600)}))};`
        + `c.stdout.on('data',d=>{n+=d.length});`
        + `c.stderr.on('data',d=>{err+=d;if(n0<0&&/AUDIO-FLOWING/.test(err)){n0=n;t0=Date.now();setTimeout(done,3000)}});`
        + `setTimeout(()=>{if(n0<0)done()},10000)})`;
      const out = await ev(expr);
      stopTones();
      let r = null;
      try { r = JSON.parse(out); } catch { r = { bytes: 0, ms: 0, wait: -1, err: String(out) }; }
      const stopped = /STREAM-STOPPED|PERMISSION/.test(r.err);
      const rate = r.ms > 0 ? r.bytes / r.ms : 0;
      rec(stopped || rate < 300 ? 'FAIL' : 'PASS', `ana süreçten yardımcı (${label})`,
        `${Math.round(rate)} bayt/ms ilk sesten sonra (${r.wait < 0 ? 'ses gelmedi' : 'ilk ses ' + r.wait + ' ms'}); ${redact(r.err.replace(/\n/g, ' | ')).slice(0, 260)}`);
      await sleep(500);
    }
    ws.close();
  }

  /* Uygulama içinde yardımcının akışı kesiliyorsa (STREAM-STOPPED) kaç kez ve
     ilk nedeni: tek başına yardımcı çalışırken uygulamada kopma ayrı bir bulgu. */
  /* Hangi yoldan ses geldi, ScreenCaptureKit ses vermedi mi, dinleme neden
     başlamadı: ayırt edici satırlar rapora. */
  function noteBackends(where, out) {
    const lines2 = String(out || '').split('\n').filter((l) => /backend=|NO-AUDIO|TAP-|START-FAIL/.test(l));
    if (lines2.length) note(`${where}: ` + lines2.map((l) => l.trim().slice(0, 140)).join(' | ').slice(0, 600));
    /* Terminalden başlatılan yardımcı yedeğe geçip yalnız sıfır aldıysa neden
       büyük olasılıkla izin sahibidir (terminalde NSAudioCaptureUsageDescription
       yok): bir kez açıkla ki o satırlardaki FAIL uygulamaya yorulmasın. */
    if (!noteBackends.explained && /TAP-SILENT/.test(String(out || '')) && !/uygulama kimliğiyle/.test(where)) {
      noteBackends.explained = true;
      note('yedek yol terminalden başlatıldığında sessiz kaldı (TAP-SILENT): macOS bu izni terminal uygulamasına yazıyor ve terminalde '
        + 'Sistem Sesi Kaydı açıklaması yok. Paketli uygulamayı temsil eden satır "Core Audio Tap (uygulama kimliğiyle)" satırıdır.');
    }
  }

  function noteStreamStops(where, out) {
    const lines = out.split('\n');
    const stops = lines.filter((l) => /STREAM-STOPPED|PERMISSION-DENIED|START-FAIL|CONTENT-FAIL/.test(l));
    if (stops.length) note(`${where}: yardımcı akışı ${stops.length} kez durdu; ilki: ${stops[0].trim().slice(0, 200)}`);
    const starts = lines.filter((l) => /SYSTEM-CAPTURE-START/.test(l));
    if (starts.length) note(`${where}: ${starts.length} kez başladı; ilki: ${starts[0].trim().slice(0, 160)}`);
    const restarts = lines.filter((l) => /STREAM-RESTART/.test(l));
    if (restarts.length) note(`${where}: akış ${restarts.length} kez kendi içinde yeniden başladı (yardımcı çıkmadan)`);
    const early = lines.filter((l) => /STREAM-EARLY-STOP/.test(l));
    const openStops = lines.filter((l) => /STREAM-OPEN-STOP/.test(l));
    if (openStops.length) note(`${where}: akış ${openStops.length} kez açılırken kesildi, yenisi açıldı`);
    if (early.length) note(`${where}: akış ${early.length} kez açılırken durdu (işleyiciler kurulunca işlendi)`);
  }
  // Ayrıntılı günlük: CI'da artefakta girer, Mac'te geçici klasörde kalır
  function keepLog(name, text) {
    const dir = opts.ci ? path.join(ROOT, 'mac-check-logs') : path.join(WORK, 'logs');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name), redact(text));
  }

  function finish() {
    stopTones();
    const fails = results.filter((r) => r.status === 'FAIL').length;
    /* Mac'te ayrıntılı günlükler (uygulama, öz test) de masaüstüne, tek
       zip olarak: rapordaki bir kopmanın nedeni çoğu zaman onlarda. */
    let zip = '';
    if (!opts.ci && fs.existsSync(path.join(WORK, 'logs'))) {
      zip = path.join(os.homedir(), 'Desktop', 'SoundVisualizer-mac-check-logs.zip');
      try { fs.rmSync(zip, { force: true }); } catch { /* yok */ }
      if (run('ditto', ['-c', '-k', '--keepParent', path.join(WORK, 'logs'), zip]).status !== 0) zip = '';
    }
    if (zip) note('logs: ' + redact(zip));
    const text = writeReport(fails ? `${fails} FAIL` : 'ALL PASS');
    void text;
    console.log('\n' + (fails ? `\x1b[31m${fails} adım başarısız.\x1b[0m` : '\x1b[32mHepsi geçti.\x1b[0m'));
    console.log('Rapor: ' + redact(REPORT) + (opts.ci ? '' : '  (panoya da kopyalandı: sohbete yapıştırabilirsiniz)'));
    if (zip) console.log('Günlükler: ' + redact(zip));
    process.exit(fails ? 1 : 0);
  }
}
