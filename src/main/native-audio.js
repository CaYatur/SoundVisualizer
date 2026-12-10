/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ana süreçte çalışır. loopback-helper.js'i alt-süreç olarak çalıştırır.
   Çalıştırıcı, uygulamanın KENDİ ikilisidir: Electron ELECTRON_RUN_AS_NODE=1
   ile node gibi davranır, audify de N-API olduğu için sorunsuz yüklenir.
   Böylece üç platformda da ayrıca Node kurulmasına ya da paketle birlikte
   node ikilisi gönderilmesine gerek kalmaz. Sistemdeki node yalnız yedektir.
   - listDevices(): tüm ses aygıtlarını (çıkış + giriş/mikrofon) döndürür
   - startCapture(devices, onFrame, onStatus): bir veya birden fazla aygıtı yakalar */

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Hata ayıklama günlüğü — SV_DEBUG=1 (stderr) veya SV_DEBUG_FILE (dosya) ile açılır.
// Env çağrı anında okunur (modül yüklenince değil) ki main.js sonradan ayarlayabilsin.
function dbg(...a) {
  if (!process.env.SV_DEBUG && !process.env.SV_DEBUG_FILE) return;
  const line = '[native-audio] ' + a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
  console.error(line);
  if (process.env.SV_DEBUG_FILE) {
    try {
      fs.appendFileSync(process.env.SV_DEBUG_FILE, line + '\n');
    } catch {}
  }
}

// Paketlenmiş (asar) uygulamada helper ve audify, app.asar.unpacked altında bulunur.
// Harici "node" süreci asar içini okuyamaz; bu yüzden çözülmüş (unpacked) yolu kullan.
function unpacked(p) {
  return p.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
}

const HELPER = unpacked(path.join(__dirname, 'loopback-helper.js'));
// ROOT'u HELPER'dan türet (yukarıdaki gibi "app.asar" ile biten yolda replace eşleşmez)
const ROOT = path.join(path.dirname(HELPER), '..', '..');
/* Karenin yerleşimi yardımcıyla ORTAK: işaret, örnekleme hızı, tayf, mono,
   sol ve sağ kanal (bkz. audio-frame.js, #566). */
const frameFormat = require('./audio-frame.js');
const FRAME_BYTES = frameFormat.FRAME_BYTES;

// Sistem node yürütülebilirini bul (paketlenmiş uygulamada PATH güvenilir olmayabilir)
let _nodeCache = null;
function findNode() {
  if (_nodeCache) return _nodeCache;
  const win = process.platform === 'win32';
  const exe = win ? 'node.exe' : 'node';

  // 1) Paketle birlikte gelen Node çalışma zamanı. Böylece hedef bilgisayarda
  // ayrıca Node.js kurulu olmasına gerek kalmaz.
  const bundledCandidates = [
    path.join(process.resourcesPath || '', 'runtime', exe),
    path.join(__dirname, '..', '..', 'build', 'runtime', exe),
  ];
  for (const candidate of bundledCandidates) {
    if (candidate && fs.existsSync(candidate)) {
      _nodeCache = candidate;
      return candidate;
    }
  }

  // 2) En güvenilir harici seçenek: işletim sistemine sor (gerçek PATH'i kullanır)
  try {
    const cmd = win ? 'where node' : 'command -v node';
    const found = execSync(cmd, { encoding: 'utf-8' })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)[0];
    if (found && fs.existsSync(found)) {
      _nodeCache = found;
      return found;
    }
  } catch {}

  const candidates = [];
  // 2) PATH üzerindeki dizinler
  const PATH = process.env.PATH || process.env.Path || '';
  PATH.split(path.delimiter).forEach((d) => {
    if (d) candidates.push(path.join(d, exe));
  });
  // 3) Yaygın kurulum konumları (PATH boşsa / GUI süreci için)
  const LOCALAPPDATA = process.env.LOCALAPPDATA || '';
  if (win) {
    candidates.push(
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'nodejs', 'node.exe'),
      path.join(LOCALAPPDATA, 'Programs', 'nodejs', 'node.exe'),
      path.join(process.env.APPDATA || '', 'npm', 'node.exe'),
      // sürüm yöneticileri: fnm, volta, scoop
      path.join(LOCALAPPDATA, 'Volta', 'bin', 'node.exe'),
      path.join(process.env.USERPROFILE || '', 'scoop', 'apps', 'nodejs', 'current', 'node.exe'),
      path.join(process.env.USERPROFILE || '', 'scoop', 'shims', 'node.exe')
    );
    // fnm: %LOCALAPPDATA%\fnm_multishells\<...>\node.exe — en yenisini tara
    try {
      const fnmRoot = path.join(LOCALAPPDATA, 'fnm', 'node-versions');
      if (fs.existsSync(fnmRoot)) {
        for (const v of fs.readdirSync(fnmRoot)) {
          candidates.push(path.join(fnmRoot, v, 'installation', 'node.exe'));
        }
      }
    } catch {}
  } else {
    candidates.push(
      '/usr/local/bin/node',
      '/opt/homebrew/bin/node',
      '/usr/bin/node',
      path.join(process.env.HOME || '', '.nvm', 'current', 'bin', 'node')
    );
  }
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(c)) {
        _nodeCache = c;
        return c;
      }
    } catch {}
  }
  dbg('findNode: hiçbir aday bulunamadı, "node"a düşülüyor');
  _nodeCache = 'node'; // son çare: PATH'e güven
  return _nodeCache;
}

/* --- Yardımcıyı çalıştıracak süreç ------------------------------------
   selfRunner: uygulamanın kendi ikilisi, node kipinde. Paketlenmiş
   uygulamada HER ZAMAN vardır; kurulum gerektirmez, indirme büyütmez.
   externalRunner: sistemdeki node. Yalnızca yedek. */
/* Linux AppImage: ses modülü Pulse istemci kütüphanesini sistemden yüklesin,
   paketin usr/lib'inden değil (#1284). Diğer sistemlerde ortam aynen kalır. */
function baseEnv() {
  return process.platform === 'linux' ? require('../shared/linux-monitor.js').systemEnv(process.env) : Object.assign({}, process.env);
}

function selfRunner() {
  const env = Object.assign(baseEnv(), { ELECTRON_RUN_AS_NODE: '1' });
  /* Alt süreç bir pencere açmaya çalışmasın. */
  delete env.ELECTRON_NO_ATTACH_CONSOLE;
  return { exe: process.execPath, env, kind: 'self' };
}

function externalRunner() {
  const env = baseEnv();
  delete env.ELECTRON_RUN_AS_NODE;
  return { exe: findNode(), env, kind: 'external' };
}

/* Son başarılı çalıştırıcı — yakalama da onu kullanır ki liste ile
   yakalama farklı süreçlerle çalışmasın. */
let _runner = null;

function runnerOrder() {
  return [selfRunner(), externalRunner()];
}

/* Empty device list is platform-blind without this: Windows Sound
   wording on Linux/macOS sends users to the wrong settings. Align the
   actionable half with loopbackAdvice (PulseAudio/PipeWire / macOS /
   Windows). */
function noDevicesMessage(platform) {
  const p = platform || process.platform;
  if (p === 'linux') {
    return 'No active audio devices were detected. PulseAudio or PipeWire normally exposes devices — check that the audio server is running and a monitor source is available.';
  }
  if (p === 'darwin') {
    return 'No active audio devices were detected. Check macOS Sound settings and reconnect the device.';
  }
  return 'No active audio devices were detected. Check Windows Sound settings and reconnect the device.';
}

function accessDeniedMessage(platform) {
  const p = platform || process.platform;
  if (p === 'linux') {
    return 'Access to the audio subsystem was denied. Check PulseAudio/PipeWire permissions and restart the application.';
  }
  if (p === 'darwin') {
    return 'macOS denied access to the audio subsystem. Check Sound and Privacy settings and restart the application.';
  }
  return 'Windows denied access to the audio subsystem. Restart the application and check audio privacy/security settings.';
}

function classifyListError({ code, signal, stderr, spawnError, timedOut, node, helperExists, runner }) {
  if (!helperExists) return { code: 'HELPER_MISSING', message: 'Audio helper files are missing from the installation.' };
  if (timedOut) return { code: 'DEVICE_ENUM_TIMEOUT', message: 'Audio device detection timed out.' };
  if (spawnError && /ENOENT/i.test(spawnError.code || spawnError.message)) {
    /* Kendi ikilimiz bulunamadıysa bu bir kurulum bozulmasıdır, kullanıcının
       Node kurmasıyla ilgisi yok. Harici yedekte ise gerçekten node yoktur. */
    return runner && runner.kind === 'self'
      ? { code: 'RUNTIME_MISSING', message: 'The application runtime could not be started. The installation looks damaged — reinstall the application.' }
      : { code: 'NODE_NOT_FOUND', message: 'Node.js could not be found. Install Node.js or repair its PATH configuration.' };
  }
  if (spawnError) return { code: 'PROCESS_START_FAILED', message: `The audio helper could not start: ${spawnError.message}` };
  const where = process.platform + "-" + process.arch;
  if (/Cannot find module ['"].*audify/i.test(stderr)) {
    return { code: 'AUDIFY_MISSING', message: `The native audio engine is missing for this platform (${where}). Reinstall or repair the application.` };
  }
  /* Native ikili var ama yüklenemiyor: yanlış mimari, eksik paylaşımlı
     kütüphane (macOS .dylib / Linux .so) ya da imza/karantina. Platformu
     adıyla söyle, yoksa kullanıcı neyi bildireceğini bilemez. */
  if (/dlopen|\.dylib|\.so[.\d]*:|image not found|libc|GLIBC|code signature|not permitted/i.test(stderr)) {
    return { code: 'AUDIFY_LOAD_FAILED', message: `The native audio engine could not be loaded on ${where}. Report this with the details below.` };
  }
  if (/was compiled against a different Node\.js version|NODE_MODULE_VERSION|not a valid Win32 application/i.test(stderr)) {
    return { code: 'NATIVE_ABI_MISMATCH', message: 'The native audio module is incompatible with this Node.js version. Reinstall Node.js LTS and the application.' };
  }
  if (/access denied|eperm|eacces/i.test(stderr)) {
    return { code: 'ACCESS_DENIED', message: accessDeniedMessage() };
  }
  if (code !== 0) return { code: 'HELPER_EXITED', message: `The audio helper exited unexpectedly (code ${code ?? 'unknown'}${signal ? `, signal ${signal}` : ''}).` };
  return { code: 'NO_DEVICES', message: noDevicesMessage() };
}

function listDevicesAttempt(timeoutMs = 6000, runner = selfRunner()) {
  return new Promise((resolve) => {
    let out = '';
    let err = '';
    let settled = false;
    let spawnError = null;
    const node = runner.exe;
    const helperExists = fs.existsSync(HELPER);
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    if (!helperExists) {
      return resolve({ devices: [], ok: false, node, runner: runner.kind, helper: HELPER, error: classifyListError({ helperExists, runner }) });
    }

    let child;
    try {
      child = spawn(node, [HELPER, '--list'], { cwd: ROOT, windowsHide: true, env: runner.env });
    } catch (e) {
      spawnError = e;
      return resolve({ devices: [], ok: false, node, helper: HELPER, error: classifyListError({ spawnError, node, helperExists, runner }) });
    }

    const timer = setTimeout(() => {
      try { child.kill(); } catch {}
      finish({ devices: [], ok: false, node, helper: HELPER, stderr: err.trim(), error: classifyListError({ timedOut: true, node, helperExists, runner }) });
    }, timeoutMs);

    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (err += d.toString()));
    child.on('error', (e) => { spawnError = e; });
    child.on('close', (code, signal) => {
      if (spawnError) {
        return finish({ devices: [], ok: false, node, helper: HELPER, stderr: err.trim(), error: classifyListError({ spawnError, node, helperExists, runner }) });
      }
      let parsed;
      try { parsed = JSON.parse(out); } catch (e) {
        return finish({ devices: [], ok: false, node, helper: HELPER, stderr: err.trim(), error: { code: 'INVALID_HELPER_OUTPUT', message: `The audio helper returned invalid data: ${e.message}` } });
      }
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return finish({ devices: [], ok: false, node, helper: HELPER, stderr: err.trim(), error: classifyListError({ code, signal, stderr: err, node, helperExists, runner }) });
      }
      finish({ devices: parsed, ok: true, node, runner: runner.kind, helper: HELPER, stderr: err.trim(), error: null });
    });
  });
}

/* Önce kendi ikilimizle, olmazsa sistemdeki node ile dene. Çalışan
   yol saklanır ki yakalama aynı süreçle yapılsın. */
async function diagnoseAudio() {
  let firstError = null;
  for (const runner of runnerOrder()) {
    const res = await listDevicesAttempt(6000, runner);
    if (res.ok) {
      _runner = runner;
      return firstError ? { ...res, retried: true, firstError } : res;
    }
    if (!firstError) firstError = res.error;
    _nodeCache = null;
    await new Promise((r) => setTimeout(r, 250));
  }
  /* İkisi de olmadı: son bir kez, daha geniş süreyle kendi ikilimiz. */
  const last = await listDevicesAttempt(8000, selfRunner());
  if (last.ok) _runner = selfRunner();
  return { ...last, retried: true, firstError };
}

async function listDevices() {
  const result = await diagnoseAudio();
  return result.devices || [];
}

// Geriye dönük uyum takma adı
const listOutputDevices = listDevices;

const STALL_MS = 3000;
const WATCHDOG_TICK_MS = 1000;
let capChild = null;
let acc = Buffer.alloc(0);
let frameCb = null;
let pcmCb = null;
let captureGeneration = 0;

/* opts.pcm: yardımcı dinlenebilir sesi de (s16 stereo) verir; opts.onPcm
   (buf, sampleRate, kanal) ile gelir. Ses köprüsü (#813) kullanıyor. */
function startCapture(devices, onFrame, onStatus, opts) {
  stopCapture();
  const generation = ++captureGeneration;
  frameCb = onFrame;
  pcmCb = opts && typeof opts.onPcm === 'function' ? opts.onPcm : null;
  acc = Buffer.alloc(0);

  // Geriye dönük uyum: tek string veya dizi kabul edilir
  const arr = Array.isArray(devices) ? devices : [devices || 'default'];
  const payload = opts && opts.pcm ? { devices: arr, pcm: true, pcmHold: opts.pcmHold === true } : { devices: arr };
  // Linux: varsayılan çıkışın monitörü (#1284)
  if (opts && opts.defaultHint && typeof opts.defaultHint === 'object') payload.defaultHint = { description: String(opts.defaultHint.description || ''), name: String(opts.defaultHint.name || '') };
  if (opts && typeof opts.linuxSetup === 'string') payload.linuxSetup = opts.linuxSetup;
  const arg = JSON.stringify(payload);
  let child;
  /* Listeleme hangi çalıştırıcıyla başardıysa yakalama da onunla olsun. */
  const runner = _runner || selfRunner();
  dbg('startCapture devices=', arr, 'runner=', runner.kind, runner.exe);
  try {
    child = spawn(runner.exe, [HELPER, '--capture', arg], { cwd: ROOT, windowsHide: true, env: runner.env });
  } catch (e) {
    if (onStatus) onStatus({ type: 'error', message: 'ses yardımcısı başlatılamadı: ' + e.message });
    return;
  }
  capChild = child;

  /* Bekçi: yardımcı başladıktan sonra sessizlikte de ~70 Hz kare yollar.
     Süreç canlı ama kare kesildiyse (uykudan dönüşte takılan ses yolu,
     askıya alınmış süreç) eskiden hiçbir şey olmuyordu: ekran duruyor,
     panel "Yakalanıyor" demeye devam ediyordu (#695). İlk kareden sonra
     STALL_MS boyunca kare gelmezse yardımcı öldürülür; kuşak değişmediği
     için çıkış "exited" olarak bildirilir ve ana süreç yeniden kurar.
     Olay döngüsü tıkalıysa ya da sistem uyuduysa (tik geç geldiyse) o tur
     sayılmaz: borudaki kareler henüz okunmamış olabilir. */
  let lastFrameAt = 0;
  let lastTick = Date.now();
  let stalled = false;
  const watchdog = setInterval(() => {
    const now = Date.now();
    const lag = now - lastTick;
    lastTick = now;
    if (stalled) return;
    if (child !== capChild || generation !== captureGeneration) { clearInterval(watchdog); return; }
    if (!lastFrameAt) return;
    if (lag > WATCHDOG_TICK_MS * 1.5) { lastFrameAt = now; return; }
    if (now - lastFrameAt > STALL_MS) {
      // Tek sefer: çıkış gelene dek yeniden öldürmeye kalkmasın
      stalled = true;
      clearInterval(watchdog);
      dbg('capture stalled for', now - lastFrameAt, 'ms; restarting helper');
      try { child.kill(); } catch { /* zaten kapandı */ }
    }
  }, WATCHDOG_TICK_MS);
  if (watchdog.unref) watchdog.unref();

  child.stdout.on('data', (chunk) => {
    if (generation !== captureGeneration || child !== capChild || !Buffer.isBuffer(chunk)) return;
    lastFrameAt = Date.now();
    if (!Buffer.isBuffer(acc)) acc = Buffer.alloc(0);
    acc = acc.length ? Buffer.concat([acc, chunk]) : Buffer.from(chunk);
    parseFrames(generation);
  });

  child.stderr.on('data', (d) => {
    /* Kaynak başına durum (#813): biri düşerse ötekiler sürer; hangisi
       düştüğü ayrı bildirilir. Satırlar ayıklanır, geri kalan eski yoldan. */
    const split = splitSourceLines(d.toString());
    if (onStatus && generation === captureGeneration) for (const x of split.sources) onStatus(x);
    if (onStatus && generation === captureGeneration) for (const x of split.info) onStatus(x);
    const s = split.rest;
    if (!s) return;
    if (s.includes('CAPTURE-START')) {
      const name = s.replace(/^CAPTURE-START\s*/, '').split(' sr=')[0];
      if (onStatus) onStatus({ type: 'started', device: name });
    } else if (s.includes('NO-LOOPBACK')) {
      /* Bu platformda sistem sesini veren bir aygıt yok. Hata değil bir
         eksik: macOS'ta normaldir ve kullanıcının bir sanal aygıt kurması
         gerekir. Yakalama devam eder ama kullanıcı NEDENİNİ görmeli. */
      const m = /NO-LOOPBACK\s+(\S+)\s*([\s\S]*)/.exec(s);
      if (onStatus) {
        onStatus({
          type: 'no-loopback',
          code: (m && m[1]) || 'NO_LOOPBACK',
          message: (m && m[2].trim()) || s,
        });
      }
    } else if (s.includes('NO-DEVICE')) {
      /* Seçili aygıt yok (USB kulaklık çıkarılmış olabilir). Yardımcı
         kapanır, ana süreç aralıklarla yeniden dener; aygıt takılınca
         yakalama kendiliğinden başlar. */
      if (onStatus) onStatus({ type: 'error', code: 'NO_DEVICE', message: 'Seçili ses aygıtı bulunamadı. Takıldığında yakalama kendiliğinden başlar.' });
    } else if (s.includes('START-FAIL') || s.includes('NO-OUTPUT')) {
      if (onStatus) onStatus({ type: 'error', message: s });
    } else {
      console.log('[loopback] ' + s);
    }
  });

  child.on('error', (e) => {
    clearInterval(watchdog);
    if (onStatus) onStatus({ type: 'error', message: 'ses yardımcısı çalıştırılamadı (' + e.message + ')' });
  });
  child.on('exit', (code, signal) => {
    clearInterval(watchdog);
    if (child !== capChild) return;
    capChild = null;
    /* stopCapture kuşağı artırır; kuşak hâlâ bizimkiyse çıkış beklenmedik:
       yardımcı çöktü, aygıt kalktı ya da uykuda öldürüldü. Eskiden sessiz
       kalıyordu ve yakalama bir daha kurulmuyordu (#695). */
    if (generation === captureGeneration && onStatus) {
      onStatus({ type: 'exited', code: code == null ? null : code, signal: signal || null });
    }
  });
}

/* Yardımcının "SRC {json}" satırları: kaynak başına durum (#813). Geri
   kalan metin eski yoldan (CAPTURE-START, NO-LOOPBACK, …) okunur. */
function splitSourceLines(text) {
  const rest = [];
  const sources = [];
  const info = [];
  for (const ln of String(text || '').split(/\r?\n/)) {
    /* "INFO {json}": akışın tamponu ve gecikmesi (gecikme testi) */
    const mi = /^INFO (\{.*\})\s*$/.exec(ln.trim());
    if (mi) {
      let j = null;
      try { j = JSON.parse(mi[1]); } catch { j = null; }
      if (j && typeof j.device === 'string') {
        info.push({
          type: 'stream-info', device: j.device.slice(0, 300), kind: String(j.kind || '').slice(0, 10),
          bufferFrames: Number(j.bufferFrames) || 0, latencyFrames: Number(j.latencyFrames) || 0, sampleRate: Number(j.sampleRate) || 0,
        });
      }
      continue;
    }
    const m = /^SRC (\{.*\})\s*$/.exec(ln.trim());
    if (!m) { rest.push(ln); continue; }
    let j = null;
    try { j = JSON.parse(m[1]); } catch { j = null; }
    if (!j || typeof j.key !== 'string') continue;
    sources.push({ type: 'source', key: j.key.slice(0, 300), state: String(j.state || '').slice(0, 20), message: String(j.message || '').slice(0, 200) });
  }
  return { sources, info, rest: rest.join('\n').trim() };
}

function parseFrames(generation) {
  if (generation !== captureGeneration || !Buffer.isBuffer(acc)) return;
  // Kareler ve (istenmişse) PCM paketleri; hiza kayarsa yeniden aranır
  acc = frameFormat.splitHelperStream(acc, (frame) => {
    if (generation === captureGeneration && frameCb) frameCb(frame);
  }, (buf, sr, ch) => {
    if (generation === captureGeneration && pcmCb) pcmCb(buf, sr, ch);
  });
}

function stopCapture() {
  captureGeneration++;
  const child = capChild;
  capChild = null;
  frameCb = null;
  pcmCb = null;
  acc = Buffer.alloc(0);

  if (child) {
    try { child.stdout?.removeAllListeners('data'); } catch {}
    try { child.stderr?.removeAllListeners('data'); } catch {}
    try { child.stdin?.end(); } catch {}
    try { child.kill(); } catch {}
  }
}

function resetNodeCache() {
  _nodeCache = null;
  _runner = null;
}

module.exports = { splitSourceLines, listDevices, listOutputDevices, diagnoseAudio, resetNodeCache, startCapture, stopCapture, selfRunner, externalRunner, runnerOrder, classifyListError, noDevicesMessage, accessDeniedMessage };
