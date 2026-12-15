/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Alt süreç açılamıyorsa açıkça söyle ve temiz kapan (#1335).

   Windows ya da bir güvenlik yazılımı uygulamanın kendi alt süreçlerini
   (GPU, çizim) başlatmasını engellerse Chromium her denemede
   `launch-failed` verir: korumalı alanla kod 18, `--no-sandbox` ile kod 63.
   GPU dokuz kez açılamayınca Chromium "GPU process isn't usable. Goodbye."
   diyerek ana süreci 0x80000003 ile düşürür; kullanıcı yalnız bir an boş
   pencere görür, Görev Yöneticisi'nde süreç "askıya alındı" görünür (Windows
   hata raporu çöken süreci tutuyor) ve uygulama sessizce kapanır.

   Bu nöbetçi o durumu erken tanır: bir çizim süreci açılamadığında ya da
   GPU süreci üst üste açılamadığında bir kez `onBlocked` çağırır. Ana süreç
   orada ileti kutusunu EŞZAMANLI açar; kutu açıkken UI iş parçacığı bekler,
   Chromium'un düşürmesi de beklediği için kullanıcı nedeni okuyabilir.

   Olağan açılışta hiçbir şey yapmaz: yalnız `launch-failed` sayılır.
   Çökme, bellek yetmemesi ve öldürülme render-recovery.js'in işi. */

const DEFAULT_GPU_LIMIT = 3;

function createChildLaunchGuard(opts) {
  const o = opts || {};
  const gpuLimit = o.gpuLimit > 0 ? o.gpuLimit : DEFAULT_GPU_LIMIT;
  let gpuFails = 0;
  let fired = false;
  let lastCode = null;
  // Kayıt için: bu açılışta görülen her launch-failed (tip ve kod), en çok 20
  const failures = [];
  function remember(type, code) {
    if (failures.length < 20) failures.push(String(type || '?') + ':' + (Number.isFinite(code) ? code : '?'));
  }

  function fire(kind, code) {
    if (fired) return false;
    fired = true;
    try { if (typeof o.onBlocked === 'function') o.onBlocked({ kind, code, gpuFails, failures: failures.slice() }); } catch { /* kutu gösterilemedi */ }
    return true;
  }

  /* app 'child-process-gone': { type, reason, exitCode } */
  function noteChild(details) {
    const d = details || {};
    if (d.reason !== 'launch-failed') return false;
    remember(d.type, d.exitCode);
    /* Ağ, ses gibi yardımcı süreçler tek başına uygulamayı durdurmaz; Chromium onları
       yeniden açar. Burada yalnız GPU sayılır, çizim süreci noteRenderer'dan gelir. */
    if (d.type !== 'GPU') return false;
    lastCode = Number.isFinite(d.exitCode) ? d.exitCode : lastCode;
    gpuFails++;
    return gpuFails >= gpuLimit ? fire('gpu', lastCode) : false;
  }

  /* app 'render-process-gone': { reason, exitCode } */
  function noteRenderer(details) {
    const d = details || {};
    if (d.reason !== 'launch-failed') return false;
    remember('Renderer', d.exitCode);
    lastCode = Number.isFinite(d.exitCode) ? d.exitCode : lastCode;
    return fire('renderer', lastCode);
  }

  return { noteChild, noteRenderer, fired: () => fired, gpuFails: () => gpuFails, failures: () => failures.slice() };
}

/* Kod 18 = korumalı alanla süreç oluşturulamadı (SBOX_ERROR_CREATE_PROCESS),
   63 = korumalı alan kapalıyken de oluşturulamadı. Kayıtta okunur olsun diye. */
function codeMeaning(code) {
  if (code === 18) return 'sandboxed process creation failed';
  if (code === 63) return 'unsandboxed process creation failed';
  return 'unknown';
}

/* Windows hesap bilgisi `whoami` çıktısından: bütünlük düzeyi ve RID 500. */
function parseWhoami(groupsText, userText) {
  const g = String(groupsText || '');
  const m = g.match(/S-1-16-(\d+)/);
  const rid = Number(m && m[1]);
  const level = rid === 16384 ? 'system' : rid === 12288 ? 'high (elevated)' : rid === 8192 ? 'medium' : rid === 4096 ? 'low' : 'unknown';
  const u = String(userText || '').match(/S-1-5-21-[\d-]+/);
  return { integrity: level, builtinAdmin: u ? /-500$/.test(u[0]) : null };
}

/* Teşhis bloğu. Bağımlılıklar dışarıdan verilir (sınamada sahte):
     info      onBlocked'a gelen nesne
     versions  process.versions
     appVersion, platform, osRelease, osVersion, execPath, argv, windowsStore
     noSandbox  --no-sandbox ile mi açıldı
     whoami(args) -> metin; hata fırlatabilir (süreç açılamıyorsa zaten açılamaz) */
function collectDiagnostics(d) {
  const x = d || {};
  const info = x.info || {};
  const v = x.versions || {};
  const lines = [
    'child-launch-blocked kind=' + info.kind + ' code=' + info.code + ' (' + codeMeaning(info.code) + ') gpuFails=' + info.gpuFails,
    'failures: ' + ((info.failures || []).join(', ') || 'none'),
    'app ' + (x.appVersion || '?') + ', electron ' + (v.electron || '?') + ', chrome ' + (v.chrome || '?'),
    'os ' + (x.platform || '?') + ' ' + (x.osRelease || '?') + ' (' + (x.osVersion || '?') + ')',
    'exe ' + (x.execPath || '?'),
    'identity package: ' + (x.windowsStore ? 'yes' : 'no') + ', sandbox: ' + (x.noSandbox ? 'off (--no-sandbox)' : 'on'),
    'args: ' + ((x.argv || []).slice(1).join(' ') || '(none)'),
  ];
  if (x.platform === 'win32' && typeof x.whoami === 'function') {
    try {
      const w = parseWhoami(x.whoami(['/groups']), x.whoami(['/user']));
      lines.push('account: integrity ' + w.integrity + ', built-in Administrator ' + (w.builtinAdmin === null ? 'unknown' : (w.builtinAdmin ? 'yes' : 'no')));
    } catch (err) {
      lines.push('account: whoami could not start (' + ((err && (err.code || err.message)) || 'error') + '); new processes are blocked for this app');
    }
  }
  return lines.join('\n');
}

/* İleti kutusunun metni. `tr` true ise Türkçe.
   Tam engelde uygulamanın içinden çıkış yok: tek süreç kipi Electron 44'te
   çöküyor, yeniden başlatma ve bağlantı açma da yeni süreç ister. Bu yüzden
   metin engeli gerçekten kaldıran adımları sayar; bağlantı düğmesi yok,
   adres metnin içinde (kutudaki metin Ctrl+C ile kopyalanabiliyor). */
const REPORT_URL = 'https://github.com/CaYatur/SoundVisualizer/issues';
// Tarayıcı kendi süreçlerini açabildiği için web sürümü bu engelden etkilenmez
const WEB_URL = 'https://app.cayadev.com';
/* Windows başlatıcısı (native/startup-launcher). Kurulum klasöründe uygulamanın yanında
   durur; kısayolu yok. Engellenen uygulama yeni süreç açamadığı için başlatıcıyı kendisi
   başlatamaz: uyarı yolunu yazar ve "göster" düğmesiyle dosyayı klasörde seçili açtırır
   (klasörü zaten çalışan Gezgin açar). */
const LAUNCHER_EXE = 'CaYaDev SoundVisualizer Launcher.exe';

function blockedMessage(tr, info) {
  const i = info || {};
  const code = Number.isFinite(i.code) ? String(i.code) : '?';
  const logPath = i.logPath || 'main-errors.log';
  const exe = i.exeName || 'CAYADEV Visualizer.exe';
  if (tr) {
    return {
      message: 'SoundVisualizer grafik ve pencere süreçlerini başlatamadı.',
      detail: 'Windows ya da bir güvenlik yazılımı, uygulamanın kendi yardımcı süreçlerini açmasını engelledi (kod ' + code + '). '
        + 'Bu süreçler olmadan uygulama çalışamaz ve şimdi kapanacak.\n\n'
        + 'Engeli kaldırmak için:\n'
        + (i.launcherPath ? '- Uygulamanın kurulu olduğu klasördeki "' + LAUNCHER_EXE + '" ile açın: uygulamayı başka yollarla başlatmayı dener, olmazsa ayrıntılı bir rapor hazırlar. "Başlatıcıyı göster" dosyayı klasörde seçili açar:\n  ' + i.launcherPath + '\n' : '')
        + '- Güvenlik yazılımınızda uygulamaya davranış korumasından ya da uygulama denetiminden izin verin. Yalnız dosya taraması istisnası yetmez; denemek için bu korumayı kısa süre kapatabilirsiniz.\n'
        + '- Windows Güvenliği > Uygulama ve tarayıcı denetimi > Exploit protection ayarları > Program ayarları listesinde "' + exe + '" varsa kaldırın.\n'
        + '- Uygulamayı başka bir programın başlatıcısı, oyun hızlandırıcı ya da korumalı alan aracı üzerinden açmayın.\n'
        + '- Uygulamayı yönetici olarak değil, normal açın.\n'
        + '- Kurulum klasörünü güvenlik yazılımınızda istisna olarak ekleyin.\n\n'
        + 'Bu sırada web sürümünü kullanabilirsiniz: ' + WEB_URL + '\n\n'
        + 'Sorun sürerse ' + REPORT_URL + ' adresinden bu kayıtla birlikte bildirin:\n' + logPath,
      button: 'Kapat',
      showLauncher: i.launcherPath ? 'Başlatıcıyı göster' : null,
    };
  }
  return {
    message: 'SoundVisualizer could not start its graphics and window processes.',
    detail: 'Windows or security software blocked the app from starting its own helper processes (code ' + code + '). '
      + 'The app cannot run without them and will now close.\n\n'
      + 'To remove the block:\n'
      + (i.launcherPath ? '- Start it with "' + LAUNCHER_EXE + '" in the app\'s installation folder: it tries other ways to start the app and, if none works, prepares a detailed report. "Show the launcher" opens the folder with it selected:\n  ' + i.launcherPath + '\n' : '')
      + '- In your security software, allow the app in its behavior protection or application control. A file-scan exclusion alone is not enough; to test, you can turn that protection off for a moment.\n'
      + '- In Windows Security > App & browser control > Exploit protection settings > Program settings, remove "' + exe + '" if it is listed.\n'
      + '- Do not start the app through another program\'s launcher, a game booster or a sandboxing tool.\n'
      + '- Start the app normally, not as administrator.\n'
      + '- Add the installation folder as an exception in your security software.\n\n'
      + 'Meanwhile you can use the web version: ' + WEB_URL + '\n\n'
      + 'If it keeps happening, report it at ' + REPORT_URL + ' with this log:\n' + logPath,
    button: 'Close',
    showLauncher: i.launcherPath ? 'Show the launcher' : null,
  };
}


/* BAŞLATICI İLE EL SIKIŞMA (Windows, native/startup-launcher).
   Başlatıcı Electron'u `--sv-supervised=<durum dosyası>` ile açar. Uygulama ilk
   pencere yüklenince dosyaya {state:'ready'} yazar; nöbetçi tetiklenirse kutu
   açmadan {state:'blocked', ...} yazar ve SUPERVISED_EXIT ile çıkar. Başlatıcı
   karara zaman aşımıyla değil bu dosya ve çıkış koduyla varır, sonra sıradaki
   açılış yolunu dener. */
const SUPERVISED_EXIT = 87;

function supervisedPath(argv) {
  for (const a of argv || []) {
    const m = /^--sv-supervised=(.+)$/.exec(String(a));
    if (m) return m[1].replace(/^"|"$/g, '');
  }
  return null;
}

function writeStatus(fsMod, file, obj) {
  if (!file) return false;
  try {
    const tmp = file + '.tmp';
    fsMod.writeFileSync(tmp, JSON.stringify(Object.assign({ t: new Date().toISOString() }, obj)));
    fsMod.renameSync(tmp, file);
    return true;
  } catch { return false; }
}

/* Yalnız sınama için: SV_TEST_FORCE_LAUNCH_FAIL açılışı engellenmiş gibi yapar.
   'always' her açılışta; virgüllü anahtar listesi (ör. 'no-sandbox') o anahtarlardan
   biri yoksa. Böylece başlatıcının merdiveni gerçek bir engel kurmadan sınanır.
   Dönen kod, gerçek Chromium'daki gibi korumalı alan açıkken 18, kapalıyken 63. */
function forcedFailure(value, hasSwitch) {
  const v = String(value || '').trim();
  if (!v) return null;
  const has = typeof hasSwitch === 'function' ? hasSwitch : () => false;
  if (v !== 'always') {
    const cures = v.split(',').map((x) => x.trim()).filter(Boolean);
    if (cures.some((sw) => has(sw))) return null;
  }
  return { reason: 'launch-failed', exitCode: has('no-sandbox') ? 63 : 18 };
}

/* BAŞLATICININ BULDUĞU YOL KISAYOLDAN AÇILIŞTA DA (#1335).
   Başlatıcı çalışan bir yol bulunca onu `startup/launcher.json`a yazar ama kısayollar
   uygulamayı doğrudan açar: o yol yalnız başlatıcıdan açılınca uygulanıyordu, kullanıcı her
   seferinde kurulum klasörüne gidip başlatıcıyı açmak zorundaydı. Burada yalnız anahtarla
   kurulabilen basamaklar var; iş sınırı dışı ve kabuk üzerinden açılış başka bir süreç ister,
   onlar başlatıcıda kalır. Liste Program.cs'teki Ladder ile aynı (sınamada karşılaştırılıyor). */
const REMEMBERED_SWITCHES = {
  'gpu-sandbox-off': ['disable-gpu-sandbox'],
  'in-process-gpu': ['in-process-gpu'],
  'software-gpu': ['in-process-gpu', 'disable-gpu', 'disable-gpu-compositing'],
  'no-sandbox': ['no-sandbox'],
  'no-sandbox-minimal': ['no-sandbox', 'in-process-gpu', 'disable-gpu', 'disable-gpu-compositing'],
};
// .NET DateTime.Ticks: 0001-01-01'den beri 100 ns; Unix başlangıcı bu sayıda tik
const DOTNET_EPOCH_TICKS = 621355968000000000n;

/* Başlatıcının hatırladığı yol bu exe için hâlâ geçerliyse anahtarlarını verir, yoksa null.
     stateText  launcher.json'un metni (okunamadıysa null)
     exeStat    fs.statSync(execPath, { bigint: true }) sonucu
   Başlatıcının anahtarı "sürüm|boyut|LastWriteTimeUtc.Ticks". Boyut ve zaman tutmazsa exe
   değişmiştir (güncelleme): başlatıcı gibi burada da olağan açılış yeniden denenir. */
function rememberedStart(stateText, exeStat) {
  if (!stateText || !exeStat) return null;
  let st;
  try { st = JSON.parse(String(stateText).replace(/^﻿/, '')); } catch { return null; }
  if (!st || typeof st.key !== 'string' || typeof st.rung !== 'string') return null;
  const switches = REMEMBERED_SWITCHES[st.rung];
  if (!switches) return null;
  const parts = st.key.split('|');
  if (parts.length < 3) return null;
  const size = parts[parts.length - 2];
  const ticks = parts[parts.length - 1];
  try {
    if (BigInt(size) !== BigInt(exeStat.size)) return null;
    if (BigInt(ticks) !== BigInt(exeStat.mtimeNs) / 100n + DOTNET_EPOCH_TICKS) return null;
  } catch { return null; }
  return { rung: st.rung, switches: switches.slice() };
}

module.exports = { LAUNCHER_EXE, SUPERVISED_EXIT, supervisedPath, writeStatus, forcedFailure, rememberedStart, REMEMBERED_SWITCHES, createChildLaunchGuard, blockedMessage, REPORT_URL, WEB_URL, collectDiagnostics, parseWhoami, codeMeaning, DEFAULT_GPU_LIMIT };
