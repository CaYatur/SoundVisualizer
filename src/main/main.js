/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';

const { app, BrowserWindow, ipcMain, screen, dialog, protocol, net, shell, powerSaveBlocker, powerMonitor, nativeTheme, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const url = require('url');
const { spawn } = require('child_process');
const nativeAudio = require('./native-audio');
const { DrumHits } = require('./drum-hits');
const dynamicLighting = require('./dynamic-lighting');
const lightingIdentity = require('./lighting-identity');
const streamServer = require('./stream-server');
const phoneLinkLib = require('./phone-link-service');
const linkDiscovery = require('./link-discovery');
const linkLive = require('./link-live');
const linkGuard = require('./link-guard');
const JsonDelta = require('../shared/json-delta.js');
const linkAudio = require('./link-audio');
const linkUpload = require('./link-upload');
const linkMediaLib = require('./link-media');
const oscServer = require('./osc-server');
const artnet = require('./artnet');
const sacn = require('./sacn');
const ddp = require('./ddp');
const wledSync = require('./wled-audiosync');
const oscOut = require('./osc-out');
const artnetIn = require('./artnet-in');
const oscQuery = require('./osc-query');
const oscTree = require('../shared/osc-tree');
const openrgb = require('./openrgb');
const textureShare = require('./texture-share');
const textureOutputs = require('../shared/texture-outputs.js');
const displayScenes = require('../shared/display-scenes.js');
const virtualCamera = require('./virtual-camera');
const layerSourcesLib = require('./layer-sources');
let layerSources = null; // Spout/Syphon girişi ve web katmanı (app hazır olunca)
const presetsStore = require('./presets-store');
const mediaUrl = require('../shared/media-url');
const screenCapture = require('../shared/screen-capture.js');
const { serveMediaFile, isConfiguredMedia } = require('./media-file');
const { MediaSession } = require('./media-session');
const appCapture = require('./app-capture');
const internalAudio = require('../shared/internal-audio.js');
const instances = require('./instances');
const { SettingsGuard } = require('./settings-guard');
const logoLibrary = require('./logo-library');
const fontLibrary = require('./font-library');
const linkLogos = require('./link-logos');
const mediaLibrary = require('./media-library');
const lyricsLibrary = require('./lyrics-library');
const linkPhone = require('../shared/link-phone.js');
const lyricsSync = require('../shared/lyrics-sync');
const uiThemes = require('../shared/ui-themes');
const uiScale = require('../shared/ui-scale');
const appMenu = require('./app-menu');
const aboutInfo = require('./about-info');
const hotkeys = require('../shared/hotkeys');
const mcpServer = require('./mcp-server');
const mqttLite = require('./mqtt-lite');
const mqttBridge = require('./mqtt-bridge');
const faultGuardLib = require('./fault-guard');
const renderRecovery = require('./render-recovery');
const audioRepair = require('../shared/audio-repair');
const repairSignal = audioRepair.createSignalWatch();
/* LINUX: varsayılan çıkışın monitörü (#1284). Ses sunucusuna sorulur ve
   izlenir; "Varsayılan" seçiliyken çıkış değişirse yakalama yeni monitöre
   taşınır. Diğer sistemlerde yok. */
const linuxSink = process.platform === 'linux' ? require('./linux-default-sink').createWatcher({
  log: (m) => { if (process.argv.includes('--smoke')) console.log('[LINUX-SINK] ' + m); },
  onChange: () => followLinuxDefault(),
}) : null;
let linuxHintKey = '';
function linuxCaptureOpts() {
  if (!linuxSink) return {};
  const cur = linuxSink.current();
  const hint = linuxSink.hint();
  linuxHintKey = JSON.stringify(hint);
  return { defaultHint: hint, linuxSetup: cur ? cur.code : '' };
}
function followLinuxDefault() {
  if (!linuxSink || JSON.stringify(linuxSink.hint()) === linuxHintKey) return;
  // Yalnız "Varsayılan" dinleniyorsa; kullanıcının seçtiği aygıta dokunulmaz
  if (!Array.isArray(lastCaptureSource) || !lastCaptureSource.includes('default')) return;
  nativeAudio.stopCapture();
  lastCaptureSource = null;
  syncCapture();
}

// Medya katmanının video dosyalarını okuduğu özel protokol.
// Sayfa file:// (masaüstü) veya http:// (OBS) olsun, CSP tek bir kaynağa
// izin vermekle yetinir ve rastgele yerel dosya okuma yolu açılmaz.
// corsEnabled şart. Görselleştirici videoyu tuvale ve shader'a vermek için
// crossOrigin=anonymous kullanır; bu bir CORS isteğidir. Electron 43,
// bayrak kapalıyken isteği işleyiciye hiç ulaştırmaz ve öğe
// "no supported source" der. Paneldeki küçük <video> bu bayrağı
// kullanmadığı için orada aynı dosya oynar.
protocol.registerSchemesAsPrivileged([
  { scheme: 'sv-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: false } },
  { scheme: 'sv-logo', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: false } },
  // İçe aktarılan yazı tipleri (#1176): yalnız kitaplık kimliği, yalnız kendi klasörü
  { scheme: 'sv-font', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: false } },
  // MilkDrop küçük resimleri (#575): yalnız anahtar, yalnız kendi klasörü
  { scheme: 'sv-thumb', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: false } },
]);

/* Arayüz dili.

   Kullanıcı dili yönetici panelinden seçiyor ve seçim tarayıcı tarafında
   (localStorage) tutuluyor. Ana sürecin de bunu bilmesi gerekir: sistem
   diyalogları ve yayın sunucusunun servis ettiği sayfalar buna göre
   dillenir. Panel açılışta ve dil değişince seçimi buraya bildirir;
   bildirim gelmediyse işletim sistemi diline düşülür. */
let uiLocaleOverride = null;

function appLocale() {
  if (uiLocaleOverride === 'tr' || uiLocaleOverride === 'en') return uiLocaleOverride;
  try { return /^tr(?:-|$)/i.test(app.getLocale()) ? 'tr' : 'en'; }
  catch { return 'en'; }
}

ipcMain.on('ui-language', (e, locale) => {
  if (locale !== 'tr' && locale !== 'en') return;
  if (uiLocaleOverride === locale) return;
  uiLocaleOverride = locale;
});
function trUi(tr, en) { return appLocale() === 'tr' ? tr : en; }

// ----------------------------------------------------------------------------
// Durum
// ----------------------------------------------------------------------------
let adminWin = null;
const visualizerWins = new Map(); // ekran kimliği -> görselleştirme penceresi
let floatingWin = null; // yüzen / resim-içinde-resim penceresi (ekrandan bağımsız)
let currentConfig = null; // son bilinen yapılandırma (admin -> görselleştirici köprüsü)
let lastCaptureSource = null; // o an yakalanan çıkış aygıtı
let previewSubscribed = false; // yönetici panelindeki canlı önizleme kare istiyor mu?

/* GPU ÇÖKÜNCE 3B YENİDEN AÇILABİLMELİ (#572).

   Chromium bir alan adı WebGL kullanırken GPU süreci çökerse o alanı 3B
   API'lerden bir süre, art arda çökmelerde UYGULAMA KAPANANA KADAR
   engelliyor. Tarayıcıda makul; burada değil: engellenen "alan" bizim kendi
   sayfamız ve engellendiğinde bütün görselleştirici siyah kalıyor —
   MilkDrop'un bağlamı geri kurma yolu da (#572) yeni bağlam alamadığı için
   işlemez hâle geliyor. Elektron bunu kapatmak için bu çağrıyı veriyor ve
   yalnız `ready`den ÖNCE kabul ediyor. */
app.disableDomainBlockingFor3DAPIs();

const SMOKE = process.argv.includes('--smoke');

/* SES KÖPRÜSÜ KİPİ (#813). `--bridge` ile açılan kopya görüntü çıkışı ve
   görselleştirici penceresi açmaz, GPU kullanmaz; yalnız sesi yakalayıp ağa
   verir. Ayarları ayrı bir klasörde (<userData>/bridge) tutar: aynı makinede
   olağan uygulamayla birlikte çalışabilsin, iki kopya aynı settings.json'a
   yazmasın. Ayarlardaki "Yalnız ses köprüsü" seçeneği aynı kipi olağan
   klasörle açar (bir sonraki açılışta). */
const BRIDGE_FLAG = process.argv.includes('--bridge');
const BRIDGE_OWN_PROFILE = BRIDGE_FLAG && !process.argv.includes('--bridge-shared-profile');
// Windows taşınabilir sürümü: exe kendini sabit bir geçici klasöre açıyor
const PORTABLE_BUILD = !!process.env.PORTABLE_EXECUTABLE_FILE;
if (BRIDGE_OWN_PROFILE) {
  try { app.setPath('userData', path.join(app.getPath('userData'), 'bridge')); } catch { /* yol değişmedi */ }
}

/* Korumalı alt süreçler kurulum klasörünü okuyabilsin (#1335): Electron
   bunu ilk alt süreçten önce denetler; bu satır o denetimden önce çalışır.
   Bkz. install-dir-access.js. */
const installDirAccess = require('./install-dir-access').prepareInstallDirAccess({
  packaged: app.isPackaged,
  stateFile: path.join(app.getPath('userData'), 'startup', 'install-dir-access.json'),
});
app.once('ready', () => installDirAccess.markReady());

/* Yakalanmamış hata uygulamayı modal kutuda dondurmasın (bkz.
   fault-guard.js). Panel varsa kısa bir uyarı, yoksa eski kutu. Kayıt
   yalnız hata olunca yazılır; öz testte dosyaya hiç yazılmaz. */
const faultGuard = faultGuardLib.createFaultGuard({
  log: (key, stack, count, origin) => {
    console.error('[main] yakalanmamış hata (' + count + ', ' + origin + '): ' + stack);
    if (SMOKE) return;
    const line = new Date().toISOString() + ' ' + origin + ' x' + count + '\n' + stack + '\n\n';
    faultGuardLib.appendCapped(fs, path.join(app.getPath('userData'), 'main-errors.log'), line, 256 * 1024);
  },
  hasWindow: () => !!(adminWin && !adminWin.isDestroyed() && !adminWin.webContents.isLoading()),
  notify: (key, count) => notifyAdmin('main-fault', { message: key, count }),
  fallback: (key, stack) => dialog.showErrorBox(trUi('Ses Görselleştirici', 'Sound Visualizer'), stack),
});
process.on('uncaughtException', (err, origin) => faultGuard.handle(err, origin));
/* Alt süreç açılamıyorsa (#1335, child-launch-guard.js): Chromium'un sessiz düşürmesinden
   önce nedeni söyleyen bir kutu, kayıt ve temiz çıkış. Kutu eşzamanlı; açıkken Chromium da
   bekliyor. Otomasyonda kutu açılmaz, yalnız kayıt ve çıkış. */
const childLaunchGuardLib = require('./child-launch-guard');
// Windows başlatıcısı (native/startup-launcher) açtıysa durum dosyası; yoksa null
const SUPERVISED_STATUS = childLaunchGuardLib.supervisedPath(process.argv);
// Kabuk üzerinden açılınca başlatıcının süreç tutamacı yok: kimliğimizi hemen bildir
if (SUPERVISED_STATUS) childLaunchGuardLib.writeStatus(fs, SUPERVISED_STATUS, { state: 'started', pid: process.pid });
let revealing = false;
const childLaunchGuard = childLaunchGuardLib.createChildLaunchGuard({
  onBlocked: (info) => {
    const logPath = path.join(app.getPath('userData'), 'main-errors.log');
    const osMod = require('os');
    const line = childLaunchGuardLib.collectDiagnostics({
      info,
      versions: process.versions,
      appVersion: app.getVersion(),
      platform: process.platform,
      osRelease: osMod.release(),
      osVersion: typeof osMod.version === 'function' ? osMod.version() : '',
      execPath: process.execPath,
      argv: process.argv,
      windowsStore: !!process.windowsStore,
      noSandbox: app.commandLine.hasSwitch('no-sandbox'),
      whoami: (args) => require('child_process').execFileSync('whoami', args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }),
    });
    console.error('[main] ' + line);
    if (!SMOKE) {
      try { faultGuardLib.appendCapped(fs, logPath, new Date().toISOString() + ' ' + line + '\n\n', 256 * 1024); } catch { /* kayıt yazılamadı */ }
    }
    if (SUPERVISED_STATUS) {
      // Kutuyu başlatıcı gösterir; o sıradaki açılış yolunu deneyecek
      childLaunchGuardLib.writeStatus(fs, SUPERVISED_STATUS, { state: 'blocked', kind: info.kind, code: info.code, failures: info.failures, diagnostics: line });
      forceQuitApp = true;
      app.exit(childLaunchGuardLib.SUPERVISED_EXIT);
      return;
    }
    if (!AUTOMATION_RUN) {
      // Başlatıcı yalnız kurulumda var, uygulamanın yanında (Windows)
      let launcherPath = null;
      revealing = false;
      try {
        const lp = path.join(path.dirname(process.execPath), childLaunchGuardLib.LAUNCHER_EXE);
        // taşınabilir sürüm her açılışta geçici klasöre açılır: orada başlatıcı önerilmez
        if (process.platform === 'win32' && !process.env.PORTABLE_EXECUTABLE_DIR && fs.existsSync(lp)) launcherPath = lp;
      } catch { /* yok say */ }
      const m = childLaunchGuardLib.blockedMessage(appLocale() === 'tr', { code: info.code, logPath, exeName: path.basename(process.execPath), launcherPath });
      try {
        const buttons = m.showLauncher ? [m.showLauncher, m.button] : [m.button];
        const pick = dialog.showMessageBoxSync({ type: 'error', title: trUi('Ses Görselleştirici', 'Sound Visualizer'), message: m.message, detail: m.detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true });
        // Klasörü çalışan Gezgin açar; engelli uygulama süreç başlatmaz
        if (m.showLauncher && pick === 0) { shell.showItemInFolder(launcherPath); revealing = true; }
      } catch { /* kutu yok */ }
    }
    forceQuitApp = true;
    // showItemInFolder işini arka planda yapar; hemen çıkılırsa klasör açılmaz
    if (revealing) setTimeout(() => app.exit(1), 1500);
    else app.exit(1);
  },
});
require('./reload-frames').attach(app); // yeniden yüklenen örtülü pencere donmasın
app.on('child-process-gone', (_e, details) => childLaunchGuard.noteChild(details));
app.on('render-process-gone', (_e, _wc, details) => childLaunchGuard.noteRenderer(details));
if (SUPERVISED_STATUS) {
  // İlk pencere yüklenince başlatıcıya "açıldı" de; bir kez
  let supervisedReady = false;
  app.on('browser-window-created', (_e, w) => {
    w.webContents.once('did-finish-load', () => {
      if (supervisedReady || childLaunchGuard.fired()) return;
      supervisedReady = true;
      childLaunchGuardLib.writeStatus(fs, SUPERVISED_STATUS, { state: 'ready', pid: process.pid, sandbox: !app.commandLine.hasSwitch('no-sandbox') });
    });
  });
}
{
  // Yalnız sınama: SV_TEST_FORCE_LAUNCH_FAIL (child-launch-guard.js forcedFailure)
  const forced = childLaunchGuardLib.forcedFailure(process.env.SV_TEST_FORCE_LAUNCH_FAIL, (sw) => app.commandLine.hasSwitch(sw));
  if (forced) app.once('ready', () => childLaunchGuard.noteRenderer(forced));
}
/* Görselleştirme ve panel sayfasındaki yakalanmamış hata ve reddedilen söz (#1290,
   shared/renderer-errors.js). Ana süreç hatasıyla aynı kayıt ve aynı panel uyarısı; ama
   ileti kutusu hiç açılmaz (çıkış penceresinde gösteri sürüyor olabilir) ve öz testin
   ana süreç hata listesine girmez (sayfa hataları öz testte konsoldan zaten okunuyor). */
const rendererFaults = faultGuardLib.createFaultGuard({
  log: (key, stack, count, origin) => {
    console.error('[renderer] yakalanmamış hata (' + count + ', ' + origin + '): ' + stack);
    if (SMOKE) return;
    const line = new Date().toISOString() + ' ' + origin + ' x' + count + '\n' + stack + '\n\n';
    faultGuardLib.appendCapped(fs, path.join(app.getPath('userData'), 'main-errors.log'), line, 256 * 1024);
  },
  hasWindow: () => !!(adminWin && !adminWin.isDestroyed() && !adminWin.webContents.isLoading()),
  notify: (key, count) => notifyAdmin('main-fault', { message: key, count }),
  fallback: () => {},
});
const rendererErrorsLib = require('../shared/renderer-errors');
ipcMain.on('renderer-error', (_e, rec) => {
  const r = rec && typeof rec === 'object' ? rec : {};
  const origin = 'renderer ' + String(r.page || '?').slice(0, 80) + ' ' + (r.kind === 'rejection' ? 'unhandledRejection' : 'error');
  rendererFaults.handle(rendererErrorsLib.toError(r), origin);
});
/* Pencereler yalnız uygulama sayfalarında kalır; https bağlantıları sistem
   tarayıcısında açılır (nav-guard.js). */
require('./nav-guard').install(app, shell, path.join(__dirname, '..'), (wc) => !!(layerSources && layerSources.isWebContents(wc)));
// Web katmanına istemci sertifikası ve HTTP kimlik doğrulaması verilmez (web-layer-guard.js)
require('./web-layer-guard').guardApp(app, (wc) => !!(layerSources && layerSources.isWebContents(wc)));
const SHOTS = process.argv.includes('--shots'); // README ekran görüntüsü üretici (geliştirme)
/* Tek bir görseli düzeltirken 33 karenin tamamını üretmek gereksiz;
   `--shots --only=milkdrop` yalnızca adı eşleşenleri kaydeder. */
const SHOTS_ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).toLowerCase();
/* Otomasyon koşuları (öz test, ekran görüntüleri, tanılama, kimlik yoklaması)
   başka bir kopya açık diye kullanıcıya SORU SORMAZ ve ayar dosyasının
   bekçisini açmaz (#564): bir sürüm kapısı o an masada ne açık olduğuna
   bağlı olamaz. */
const AUTOMATION_RUN = SMOKE || SHOTS || process.argv.includes('--diag') || !!process.env.SV_IDENTITY_PROBE_FILE;
/* OTOMASYON FİZİKSEL IŞIKLARI SÜRMEZ (#575'te bulundu). Öz test ve ekran
   görüntüsü üreticisi gerçek kullanıcı klasörüyle koşuyor. Kullanıcının
   ayarında Dynamic Lighting açıksa açılışta cihazları sürüyordu; öz testin
   kendi adımları da panelde OpenRGB'yi açıyor — bilgisayarda OpenRGB
   çalışıyorsa onun cihazlarını, Art-Net açıksa ağdaki sahne ışıklarını
   sürerdi. Kamera için kural zaten var (otomasyonda hiç açılmıyor); ışıklar
   için de aynısı: bu kiplerde donanıma giden çağrılar kapalı (bkz.
   `lightingSet`, `syncArtnet`, `syncOpenRgb`). Tanılama (`--diag`) ışıkları
   gerçekten sınamak için var; ona dokunulmuyor. */
const HW_OFF = SMOKE || SHOTS;
/* Electron 35+, console-message: tum alanlar olay nesnesinde; level metin
   ("debug"|"info"|"warning"|"error"). Dinleyici TEK arguman almali — eski
   (e, level, message, ...) imzasi "arguments are deprecated" uyarisi basar.
   consoleInfo olay nesnesini okur; eski konumsal arguman yedegi duruyor. */
/* Chromium, CSP’de script-src yazılmadığında her pencere yüklenişinde bu
   notu basar. Gerçek bir ihlal mesajı ("Refused to...") eşlik etmiyor —
   arandı, yok. Üç ekran açılınca üç not geliyor ve hata listesini
   dolduruyor; bu yüzden süzülür. Gerçek ihlaller süzgeçten geçmez. */
const CONSOLE_NOISE = [
  /Note that 'script-src' was not explicitly set/i,
];

function isConsoleNoise(msg) {
  for (const re of CONSOLE_NOISE) if (re.test(msg)) return true;
  return false;
}

function consoleInfo(e, level, message) {
  const lvl = e && e.level !== undefined ? e.level : level;
  const msg = e && e.message !== undefined ? e.message : message;
  const warnOrWorse =
    typeof lvl === 'string'
      ? lvl === 'warning' || lvl === 'error'
      : typeof lvl === 'number' && lvl >= 2;
  return { level: lvl, message: String(msg == null ? '' : msg), warnOrWorse };
}

function attachSmoke(win, name) {
  if (!SMOKE) return;
  const wc = win.webContents;
  wc.on('console-message', (e) => {
    const c = consoleInfo(e);
    if (isConsoleNoise(c.message)) return;
    console.log(`[${name}] ${c.message}`);
  });
  wc.on('render-process-gone', (e, d) => console.log(`[${name}] CRASH ${d.reason}`));
  wc.on('did-fail-load', (e, code, desc) => console.log(`[${name}] FAIL-LOAD ${code} ${desc}`));
  wc.on('preload-error', (e, p, err) => console.log(`[${name}] PRELOAD-ERR ${err}`));
}

/* Çizim süreci giden pencere aynı yerde yeniden yüklenir (#1290, render-recovery.js):
   canlı çıkış siyah kalmaz, yeni pencere açılmaz. Kapanırken kurtarılmaz. Sınır aşılınca
   panel uyarır; panelin kendisi gittiyse engellemeyen bir ileti kutusu çıkar. */
function attachRenderRecovery(win, name, extra) {
  return renderRecovery.attach(win, Object.assign({
    name,
    shouldSkip: () => quitting || forceQuitApp,
    log: (line) => {
      console.warn(line);
      if (SMOKE) return;
      // main-errors.log'un kendi biçimi: zaman, köken, sayaç; sonra ileti ve boş satır
      try { faultGuardLib.appendCapped(fs, path.join(app.getPath('userData'), 'main-errors.log'), new Date().toISOString() + ' render-process-gone x1\n' + line + '\n\n', 256 * 1024); } catch { /* kayıt yazılamadı */ }
    },
    onGiveUp: () => {
      if (name !== 'ADMIN' && adminWin && !adminWin.isDestroyed()) { notifyAdmin('render-gave-up', { name }); return; }
      dialog.showMessageBox({
        type: 'error',
        title: trUi('Ses Görselleştirici', 'Sound Visualizer'),
        message: trUi('Bir pencerenin çizim süreci tekrar tekrar kapandı; yeniden yükleme durduruldu.', 'A window\'s render process keeps exiting; reloading has stopped.'),
        detail: trUi('Pencereyi kapatıp yeniden açın ya da uygulamayı yeniden başlatın. Ayrıntılar main-errors.log dosyasında.', 'Close and reopen the window, or restart the app. Details are in main-errors.log.'),
      }).catch(() => {});
    },
  }, extra || {}));
}

/* app.quit() Node'un process.exitCode degerini DIKKATE ALMAZ: tarayici sureci
   normal kapanis dizisini isletip 0 ile cikar. Bu yuzden "RESULT: FAIL" yazan
   bir oz test bile kabukta basarili gorunuyordu ve hicbir otomasyon bozuk bir
   derlemeyi yakalayamazdi.
   Cozum: kodu sakla, app.quit() ile normal kapanisi (before-quit temizligi:
   yayin sunucusu, OSC, Art-Net, ses yakalama) calistir, sonra will-quit
   asamasinda app.exit() ile kodu gercekten uygula. */
let pendingExitCode = 0;
function failAndQuit(code) {
  pendingExitCode = code;
  process.exitCode = code;
  restoreSmokeSettings();
  app.quit();
}
/* Modül sonuna kadar yüklendi mi. Yüklenirken kapanış (ikinci kopya, erken
   sinyal) will-quit'i EŞZAMANLI tetikleyebilir; o anda aşağıda `let`/`const`
   ile tanımlanan durum (instanceTimer, pendingPartials) henüz yok ve erişim
   ReferenceError atar (TDZ). Windows'ta köprünün ikinci kopyasında görüldü. */
let mainLoaded = false;
/* Kayıt defterinden çıkış app.exit()'ten ÖNCE: başarısız bir öz test de
   kaydını silmeli, yoksa kullanıcının kopyası bir süre "öz test çalışıyor"
   der. Yüklenmeden kapanışta temizlenecek bir şey yok; çıkış kodu geçerli. */
app.on('will-quit', () => {
  try { if (layerSources) layerSources.shutdown(); } catch { /* kapanıyor */ }
  try { if (linuxSink) linuxSink.stop(); } catch { /* kapanıyor */ }
  if (!mainLoaded) { if (pendingExitCode) process.exit(pendingExitCode); return; }
  stopInstanceRegistry();
  /* Kapanırken yarıda kesilen dışa aktarımın dosyası da gitmeli. */
  flushPartialsSync(1500);
  // Çizelge sesinin geçici karışımı (#1172)
  try { require('./timeline-audio-main').cleanup(); } catch { /* kapanıyor */ }
  if (pendingExitCode) app.exit(pendingExitCode);
});

const SETTINGS_PATH = path.join(app.getPath('userData'), 'settings.json');
const SETTINGS_V3_BACKUP = path.join(app.getPath('userData'), 'settings.v3-backup.json');
/* İlk açılış karşılaması (#1118): profil bu sürümden önce de var mıydı? İlk kayıttan ve v4
   göçünden (settings.v3-backup.json'u o yazıyor) ÖNCE, bir kez bakılır. Var olan profil
   karşılamayı da turu da görmez (src/shared/onboarding.js). */
const ONBOARDING_EXISTING = (() => {
  const dir = app.getPath('userData');
  let scenesText = null;
  try { scenesText = fs.readFileSync(path.join(dir, 'scenes.json'), 'utf8'); } catch { scenesText = null; }
  return require('../shared/onboarding').existingDesktop({
    settings: fs.existsSync(SETTINGS_PATH),
    v3Backup: fs.existsSync(SETTINGS_V3_BACKUP),
    scenesText,
  });
})();
// Flaş sınırlayıcısı: gösteri ayarından ayrı, yeni kurulumda açık (flash-setting.js)
const flashSetting = require('./flash-setting').create({
  file: path.join(app.getPath('userData'), 'output-safety.json'), existing: ONBOARDING_EXISTING, readOnly: process.argv.some((a) => a.startsWith('--smoke')),
});
const settingsStore = require('./settings-store').create(app.getPath('userData'));
const audioBridge = require('./audio-bridge');
const { createInputSwitch } = require('./bridge-input');
const bridgeAnalysis = require('./bridge-analysis');
// Ayarda "yalnız köprü" açıksa da aynı kip; GPU kapatma `ready`den önce olmalı
function bridgeOnlyInSettings(file) {
  try { return !!(JSON.parse(fs.readFileSync(file, 'utf8')).bridge || {}).only; } catch { return false; }
}
const BRIDGE_ONLY = BRIDGE_FLAG || bridgeOnlyInSettings(SETTINGS_PATH);
if (BRIDGE_ONLY) app.disableHardwareAcceleration();
/* GPU'suz Linux/CI (#957): SV_SOFTWARE_GL=1 yazılım WebGL'ini (SwiftShader) açar. Küçük resim
   üretimi ve görsel denetimler başsız makinede de motorla çizilebilsin; olağan açılışı etkilemez. */
if (process.env.SV_SOFTWARE_GL === '1') {
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
  app.commandLine.appendSwitch('use-angle', 'swiftshader');
}
/* Köprü kipinde tek kopya (#813): ikinci kez açmak (kısayol, `--bridge`)
   yeni bir köprü açıp aynı portu ve ses aygıtını kapmaya çalışmasın;
   çalışan köprünün panelini açar. Kilit profil klasörüne bağlı, olağan
   uygulama (başka klasör) bundan etkilenmez ve yanında çalışır. */
let bridgeSecondInstance = false;
if (BRIDGE_ONLY && !SMOKE && !process.argv.includes('--bridge-multi')) {
  if (!app.requestSingleInstanceLock()) {
    /* Çalışan köprü 'second-instance' ile panelini açar. Burada temizlenecek
       bir şey yok: app.quit() modül yüklenirken will-quit'i tetikliyordu. */
    bridgeSecondInstance = true;
    app.exit(0);
  } else {
    app.on('second-instance', (ev, argv) => {
      if (!app.isReady()) return;
      openBridgeWindow();
      if (Array.isArray(argv) && argv.includes('--panel')) openPanelFromBridge();
    });
  }
}
/* Video çözme yolu pencereler açılmadan seçilmeli (bkz. video-decode.js).
   Panel ayarı değiştirdiğinde yeni değer ancak yeniden başlatınca geçerli.
   Seçim Chromium anahtarında yaşıyor; dönüş değerini okuyan yoktu, tutulmuyor. */
require('./video-decode').applyVideoDecodePolicy(app, SETTINGS_PATH);
/* Yüzen pencerenin konumu ayrı tutulur: her taşımada settings.json'u
   (sahne ayarlarıyla birlikte) yeniden yazmak gereksiz disk trafiği olur. */
const FLOATING_BOUNDS_PATH = path.join(app.getPath('userData'), 'floating-window.json');
const LOGO_LIB_DIR = path.join(app.getPath('userData'), 'logo-library');
const MEDIA_LIB_DIR = path.join(app.getPath('userData'), 'media-library');
const LYRICS_LIB_DIR = path.join(app.getPath('userData'), 'lyrics-library');
const FONT_LIB_DIR = path.join(app.getPath('userData'), 'font-library');
const FONT_SCAN_CACHE = path.join(app.getPath('userData'), 'system-fonts.json');

/* ÖZ TEST KULLANICININ AYARLARINA DOKUNMAMALI.

   Öz test gerçek kullanıcı klasörüyle koşuyor ve panelin kendi yolundan
   (`SVPanel.apply()` → update-config → saveSettings) onlarca deneme
   yapılandırması gönderiyor: `sc_test` diye bir deneme sahnesi, bir
   saniyelik Otomatik VJ, dinamik tema, Spout, OpenRGB... Ölçüldü:
   `--smoke-export` eklenmiş iki koşudan sonra settings.json fabrika
   ayarları artı bu deneme değerlerinden ibaretti — kullanıcının altı
   katmanı, sekiz sahnesi ve efekt zinciri gitmişti. Hangi adımın en son
   yazdığını kovalamak yerine kural tek yerde: dosya açılışta okunuyor,
   kapanışta aynen geri yazılıyor ve o andan sonra hiçbir yazım kabul
   edilmiyor. */
const SMOKE_SETTINGS = SMOKE && fs.existsSync(SETTINGS_PATH) ? settingsStore.snapshot() : null;
let settingsFrozen = false;
function restoreSmokeSettings() {
  if (!SMOKE || settingsFrozen) return;
  settingsFrozen = true;
  if (!SMOKE_SETTINGS) return;
  try {
    settingsStore.restore(SMOKE_SETTINGS);
  } catch (e) {
    console.error('[SMOKE] ayarlar geri yazılamadı:', e);
  }
}

// ----------------------------------------------------------------------------
// Ayar kalıcılığı
// ----------------------------------------------------------------------------
/* v4 göçü (#905). Disktekini çevirmeden önce bir kez kopyalar: eski dosya yedek olarak
   kalır, üstüne yazılmaz. Çevrilen bellekteki; dosya bir sonraki kayıtta değişir, o
   zamana kadarki okumalar aynı sonucu verir. */
const migrationLogged = new Set();
function migrateLoaded(cfg) {
  // Eski varsayılan Spout/Syphon adı yeni ada geçer; kullanıcının yazdığı ad kalır (#1289)
  require('../shared/brand').migrateTextureShareName(cfg);
  const migrateV4 = require('../shared/migrate-v4');
  if (!migrateV4.needsMigration(cfg)) return cfg;
  try {
    if (fs.existsSync(SETTINGS_PATH) && !fs.existsSync(SETTINGS_V3_BACKUP)) fs.copyFileSync(SETTINGS_PATH, SETTINGS_V3_BACKUP);
  } catch (e) {
    console.warn('[ayarlar] göç yedeği alınamadı: ' + (e && e.message));
  }
  const r = migrateV4.migrate(cfg);
  const note = r.archived.filter((n) => !migrationLogged.has(n));
  note.forEach((n) => migrationLogged.add(n));
  if (note.length) console.log('[ayarlar] eski katmanlar arşivlendi: ' + note.join(', '));
  return cfg;
}

function loadSettings() {
  /* Kayıt birleştirilirken (#621) disk son değişikliğin 300 ms gerisinde
     kalabiliyor; dosyayı okuyan (yeni açılan pencere, `get-settings`)
     bekleyen kaydı önce yazdırıyor ki eskisiyle aynı içeriği görsün. */
  if (saveQueued) flushSettings();
  try {
    /* Çözümleme SettingsGuard.parse'ta, çünkü çakışmada "diskteki ayarları
       yükle" de aynı yoldan okuyor. BOM'u ayıklıyor: dosya bir metin
       düzenleyicide açılıp kaydedildiğinde (Notepad varsayılan olarak ekler)
       JSON.parse patlar ve kullanıcı tüm ayarlarını sessizce kaybederdi. Eski
       biçimi de çözüyor (source: string -> sources: [string]). */
    return sanitizeLoaded(migrateLoaded(settingsStore.merge(SettingsGuard.parse(fs.readFileSync(SETTINGS_PATH)))));
  } catch {
    return null;
  }
}

/* Load-time cleanup (#768): layers saved while MCP sv_set_layer_settings
   accepted `postfx` carry a stray settings.postfx that never renders. It
   is dropped here (no migration into the real chain) and the layer ids are
   kept so the next MCP write can report them as `cleaned`. */
let startupCleaned = [];
/* The file is read more than once at startup (startup parse, then the
   panel's get-settings via loadSettings) and still holds the stray key until
   the cleaned config is saved, so the same ids come back each read. Log
   each id once per run. */
const strayPostfxLogged = new Set();
function sanitizeLoaded(cfg) {
  if (!cfg || typeof cfg !== 'object') return cfg;
  const ids = require('../shared/mcp').dropStrayLayerPostfx(cfg);
  // First sighting only: logged once and reported once (cleaned)
  const fresh = ids.filter((id) => !strayPostfxLogged.has(id));
  fresh.forEach((id) => { strayPostfxLogged.add(id); startupCleaned.push(id); });
  if (fresh.length) console.log('[settings] dropped stray layers[].settings.postfx on ' + fresh.join(', '));
  return cfg;
}

/* KAYIT BİRLEŞTİRİLİYOR (#621). Panel kaydırıcı sürüklenirken 55 ms'de bir
   yapılandırma gönderiyor ve her gönderim dosyayı EŞZAMANLI yeniden
   yazıyordu: 842 KB'lık gerçek bir ayar dosyasında her yazım ana süreci
   ~15-20 ms kilitliyordu (ölçüldü: gidiş-dönüş p95 0,4 → 15 ms). Ses kareleri
   pencerelere ana süreçten gittiği için bu kilit görüntüye takılma olarak
   yansıyor. Artık son yapılandırma bekletiliyor ve SAVE_DELAY_MS içinde bir
   kez yazılıyor; kapanışta bekleyen yazılıyor (bkz. shutdownCleanup).
   Sürükleme boyunca SAVE_DELAY_MS'de bir yazmak da (gerçek ayarda
   ~640 KB'lık JSON) ana süreci her 300 ms'de bir kilitliyordu (#695).
   Yazım artık son değişiklikten SAVE_DELAY_MS sonra, ama ilk bekleyen
   değişiklikten en geç SAVE_MAX_WAIT_MS sonra. */
const SAVE_DELAY_MS = 300;
const SAVE_MAX_WAIT_MS = 2000;
let saveTimer = null;
let saveQueued = null;
let saveFirstAt = 0;
let recovery = null; // oturum kurtarma (session-recovery.js)

function saveSettings(config) {
  if (settingsFrozen) return;
  if (recovery) recovery.touch();
  saveQueued = config;
  const now = Date.now();
  if (saveTimer) clearTimeout(saveTimer);
  else saveFirstAt = now;
  const wait = Math.max(0, Math.min(SAVE_DELAY_MS, saveFirstAt + SAVE_MAX_WAIT_MS - now));
  saveTimer = setTimeout(() => flushSettings(true), wait);
}

// Bekleyen kayıt atılır: diskteki dosya yüklendiyse eski hâli üstüne yazılmasın
function dropQueuedSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  saveQueued = null;
}

/* canWait: zamanlayıcıdan gelen kayıt. Dosya o an okunamıyorsa (başka bir program yazıyor)
   değişip değişmediği bilinmiyor: üstüne yazmak yerine birazdan yeniden denenir. Kapanışta ve
   zorunlu kayıtta beklenecek vakit yok, kısa bir yeniden okumadan sonra yazılır. */
const SAVE_UNREADABLE_TRIES = 10;
let saveUnreadable = 0;
function flushSettings(canWait) {
  const config = saveQueued;
  dropQueuedSave();
  // Öz test ayarları geri yazdıysa bekleyen kayıt onu ezmemeli
  if (!config || settingsFrozen) return;
  /* Yedek birincili izlerken (#812) aktarılan anahtarlar diske YEREL
     gösteriden yazılır; birincilin kopyası yedeklilik klasörüne gider. */
  const texts = settingsStore.serialize(redundancyDiskView(config));
  /* Başkası dosyayı bu kopya en son bıraktıktan sonra değiştirdiyse ÜSTÜNE
     YAZILMAZ (#564): yapılandırma bellekte kalır, kullanıcıya sorulur. */
  if (settingsGuardOn) {
    let changed = settingsConflict ? true : settingsFilesChanged();
    if (changed === null && canWait === true && ++saveUnreadable <= SAVE_UNREADABLE_TRIES) {
      saveQueued = config;
      saveFirstAt = Date.now();
      saveTimer = setTimeout(() => flushSettings(true), SAVE_DELAY_MS);
      return;
    }
    for (let i = 0; changed === null && canWait !== true && i < 3; i++) {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
      changed = settingsFilesChanged();
    }
    saveUnreadable = 0;
    if (!settingsConflict && changed === true) raiseSettingsConflict();
    if (settingsConflict) {
      pendingSettings = texts;
      return;
    }
  }
  writeSettingsTexts(texts);
}

/* Aynı metin yeniden yazılmaz (#812): depo karşılaştırıyor. Yedek birincili izlerken
   her değişiklikte kayıt sıraya giriyor ama diske giden yerel gösteri değişmiyor;
   eşzamanlı yazım olay döngüsünü boşuna bekletiyordu. */
function writeSettingsTexts(texts) {
  try {
    settingsStore.write(
      texts,
      (name, text) => { if (settingsGuardOn) settingsGuards.get(name).remember(text); },
      (name) => !settingsGuardOn || settingsGuards.get(name).changed() !== true,
    );
    return true;
  } catch (e) {
    console.error('Ayarlar kaydedilemedi:', e);
    return false;
  }
}

// ----------------------------------------------------------------------------
// Aynı ayar klasörünü kullanan kopyalar (#564)
//
// Geliştirme, kurulu ve portable derlemeler tek bir kullanıcı klasörünü
// paylaşıyor ve hiçbiri diğerini beklemiyordu: iki kopya açıkken son yazan
// kazanıyor, ikisi de fark etmiyordu. Üç parça:
//   - açılışta başka bir kopya çalışıyorsa sor (checkOtherCopies);
//   - çalışırken diğer kopyaları panelde göster (kayıt defteri, instances.js);
//   - başkası settings.json'ı değiştirdiyse üstüne yazma (settings-guard.js).
// Üçüncüsü eski sürümleri ve dosyayı elle düzenleyeni de kapsıyor; onlar
// kayıt defterine hiç yazmıyor.
// ----------------------------------------------------------------------------
const INSTANCES_DIR = path.join(app.getPath('userData'), 'instances');
const INSTANCE_KIND = instances.kindOf(process.env, app.isPackaged);
const selfInstance = {
  pid: process.pid,
  version: app.getVersion(),
  kind: INSTANCE_KIND,
  role: SMOKE ? 'selftest' : SHOTS ? 'screenshots' : 'app',
  exe: instances.exeFor(INSTANCE_KIND, { env: process.env, appPath: app.getAppPath(), execPath: process.execPath }),
  startedAt: Date.now(),
};
/* Kayıt defteri denetimi saniyede bir: odak isteği için. Kaydı tazelemek ve
   diğerlerini okumak her dört denetimde bir, dosya bekçisi iki denetimde bir. */
const INSTANCE_TICK_MS = 1000;
let instanceTimer = null;
let instanceTicks = 0;
let otherInstances = [];
let otherInstancesSig = '';

/* Her ayar dosyasının kendi bekçisi: başka bir kopya yalnız sahneleri de değiştirmiş olabilir. */
const settingsGuards = new Map(settingsStore.files().map((name) => [name, new SettingsGuard(settingsStore.fileOf(name))]));
// true: biri değişti; null: biri okunamadı, karar yok; false: hepsi bu kopyanın bıraktığı gibi
function settingsFilesChanged() {
  let unknown = false;
  for (const g of settingsGuards.values()) {
    const c = g.changed();
    if (c === true) return true;
    if (c === null) unknown = true;
  }
  return unknown ? null : false;
}
function rememberSettingsFiles(snap) {
  for (const [name, g] of settingsGuards) g.remember(snap[name]);
}
let settingsGuardOn = false; // otomasyonda kapalı — öz testin kendi kuralı var
let settingsConflict = null; // { since } — sürerken dosyaya yazılmaz
let pendingSettings = null; // çakışma sürerken yazılamayan son yapılandırma (dosya başına metin)

function instanceStatus() {
  const pub = (o) => ({ pid: o.pid, version: o.version, kind: o.kind, role: o.role, exe: o.exe, startedAt: o.startedAt });
  return {
    self: pub(selfInstance),
    others: otherInstances.map(pub),
    conflict: settingsConflict ? { since: settingsConflict.since } : null,
  };
}

function notifyInstanceStatus() {
  notifyAdmin('instance-status', instanceStatus());
}

function raiseSettingsConflict() {
  if (settingsConflict) return;
  settingsConflict = { since: Date.now() };
  console.warn('[ayarlar] settings.json bu kopyanın dışında değişti; üstüne yazılmıyor');
  notifyInstanceStatus();
}

function pollSettingsGuard() {
  if (!settingsGuardOn) return;
  const changed = settingsFilesChanged();
  if (changed === null) return; // şu an okunamadı, sonraki denetim karar verir
  if (changed && !settingsConflict) {
    raiseSettingsConflict();
  } else if (!changed && settingsConflict) {
    /* Dosya bu kopyanın bıraktığı hâle döndü — örneğin öz test kapanırken
       aynı içeriği geri yazdı. Çakışma kendiliğinden bitti; bekleyen
       değişiklik varsa şimdi yazılır. */
    settingsConflict = null;
    if (pendingSettings != null) {
      const texts = pendingSettings;
      pendingSettings = null;
      writeSettingsTexts(texts);
    }
    notifyInstanceStatus();
  }
}

/* Başka bir kopya "çalışan kopyaya geç" dediyse paneli öne getir. Windows
   arka plandaki bir sürecin pencereyi öne almasına izin vermeyebiliyor;
   kısa süreli "her zaman üstte" bu kısıtı aşmanın bilinen yolu. */
function takeFocusRequest() {
  const file = path.join(INSTANCES_DIR, process.pid + '.focus');
  if (!fs.existsSync(file)) return;
  try { fs.unlinkSync(file); } catch { /* başkası sildi */ }
  if (!adminWin || adminWin.isDestroyed()) return;
  if (adminWin.isMinimized()) adminWin.restore();
  adminWin.show();
  adminWin.setAlwaysOnTop(true);
  adminWin.focus();
  adminWin.setAlwaysOnTop(false);
}

function instanceTick() {
  const n = instanceTicks++;
  if (selfInstance.role === 'app') takeFocusRequest();
  if (n % 4 === 0) {
    selfInstance.updatedAt = Date.now();
    selfInstance.locale = appLocale();
    instances.write(INSTANCES_DIR, selfInstance);
    const others = instances.live(INSTANCES_DIR, { selfPid: process.pid });
    const sig = instances.signature(others);
    if (sig !== otherInstancesSig) {
      otherInstancesSig = sig;
      otherInstances = others;
      if (SMOKE && others.length) {
        console.log('[SMOKE] aynı ayar klasöründe başka kopya: ' +
          others.map((o) => o.role + ' ' + o.kind + ' v' + o.version + ' pid ' + o.pid).join(', '));
      }
      notifyInstanceStatus();
    }
  }
  if (n % 2 === 0) pollSettingsGuard();
}

function startInstanceRegistry() {
  if (instanceTimer) return;
  instanceTick();
  instanceTimer = setInterval(instanceTick, INSTANCE_TICK_MS);
}

function stopInstanceRegistry() {
  if (instanceTimer) {
    clearInterval(instanceTimer);
    instanceTimer = null;
  }
  instances.remove(INSTANCES_DIR, process.pid);
  try { fs.unlinkSync(path.join(INSTANCES_DIR, process.pid + '.focus')); } catch { /* yoktu */ }
}

/* Açılışta: aynı klasörü kullanan başka bir kopya açıksa sor.
   true — bu kopya açılsın. false — kullanıcı çalışan kopyaya geçti, bu kopya
   kapanıyor. Yalnız UYGULAMA kopyaları sorulur; çalışan bir öz test sorulmaz,
   onun yazdıkları dosya bekçisine takılır. */
async function checkOtherCopies() {
  const running = instances.live(INSTANCES_DIR, { selfPid: process.pid }).filter((o) => o.role === 'app');
  if (!running.length) return true;
  /* Panel dili henüz bildirilmedi; çalışan kopyanın dili kullanıcının
     seçtiği dildir (ikisi aynı tarayıcı depolamasını paylaşıyor). */
  if (!uiLocaleOverride && running[0].locale) uiLocaleOverride = running[0].locale;
  const kindName = (k) => (k === 'installed' ? trUi('kurulu', 'installed')
    : k === 'portable' ? trUi('taşınabilir', 'portable') : trUi('geliştirme', 'development'));
  const clock = (ms) => new Date(ms).toLocaleTimeString(appLocale() === 'tr' ? 'tr-TR' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const lines = running.map((o) => '• ' + kindName(o.kind) + ' v' + o.version + ' — ' + trUi('açılış', 'started') + ' ' + clock(o.startedAt) + '\n  ' + o.exe);
  const choice = await dialog.showMessageBox({
    type: 'warning',
    title: trUi('CaYaDev SoundVisualizer zaten açık', 'CaYaDev SoundVisualizer is already running'),
    message: trUi('Uygulamanın başka bir kopyası çalışıyor.', 'Another copy of the application is running.'),
    detail: lines.join('\n') + '\n\n' + trUi(
      'İki kopya aynı ayar klasörünü kullanır; birinin kaydettiği ayarlar diğerininkini ezer. Yine de açarsanız bu kopya, ayar dosyası başka biri tarafından değiştirildiğinde üstüne yazmaz ve size sorar.',
      'Both copies use the same settings folder, and settings saved by one overwrite the other’s. If you open this copy anyway, it will not write over the settings file when someone else has changed it, and will ask you instead.'
    ),
    buttons: [trUi('Çalışan Kopyaya Geç', 'Switch to the Running Copy'), trUi('Yine de Aç', 'Open Anyway')],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  });
  if (choice.response === 1) return true;
  /* Birden çok kopya açıksa en eskisi öne gelir: "çalışan kopya" odur. */
  try {
    fs.writeFileSync(path.join(INSTANCES_DIR, running[0].pid + '.focus'), String(process.pid), 'utf8');
  } catch { /* odak isteği gitmezse de bu kopya kapanır */ }
  app.quit();
  return false;
}

// ----------------------------------------------------------------------------
// Ekran listesi
// ----------------------------------------------------------------------------
function getDisplayList() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  return displays.map((d, i) => ({
    id: d.id,
    index: i,
    label: `${trUi('Ekran', 'Display')} ${i + 1}` + (d.id === primary.id ? trUi(' (Birincil)', ' (Primary)') : ''),
    bounds: d.bounds,
    size: d.size,
    scaleFactor: d.scaleFactor,
    // Kare hizi ayarinin "Ekranla Esitle" secenegi bunu gosterir
    refreshRate: Math.round(d.displayFrequency || 0),
    isPrimary: d.id === primary.id,
    isInternal: d.internal,
  }));
}

// ----------------------------------------------------------------------------
// Pencereler
// ----------------------------------------------------------------------------
let portableLightingFocusTimer = null;
function syncPortableLightingFocus() {
  if (!lightingIdentity.isPortable()) return;
  clearTimeout(portableLightingFocusTimer);
  portableLightingFocusTimer = setTimeout(() => {
    const lighting = currentConfig?.lighting;
    if (!lighting?.enabled) return;
    const focused = BrowserWindow.getAllWindows().some((win) => !win.isDestroyed() && win.isFocused());
    if (focused) lightingSet(lighting).catch(() => {});
    else lightingSet({ ...lighting, enabled: false }).catch(() => {});
  }, 120);
}
app.on('browser-window-focus', syncPortableLightingFocus);
app.on('browser-window-blur', syncPortableLightingFocus);

if (process.platform === 'win32') {
  app.setAppUserModelId('com.cayadev.visualizer');
}

let forceQuitApp = false;
let isConfirmingClose = false;

/* SIGTERM/SIGINT (systemd, kill, Ctrl+C) must not wait on the confirm-close
   prompt or a running export: on a headless session nobody answers it.
   The force flag is set BEFORE any window closes so the admin window's
   'close' handler and 'before-quit' skip the prompt; the fallback exit
   does not depend on dialogs or the quit sequence finishing. */
let signalQuit = false;
function quitOnSignal() {
  if (signalQuit) { process.exit(0); return; } // second signal: no more waiting
  signalQuit = true;
  forceQuitApp = true;
  try { exportQueue.stopping = true; } catch { /* not ready yet */ }
  try { if (exportState) exportState.cancel = true; } catch { /* not ready yet */ }
  setTimeout(() => { try { app.exit(0); } finally { process.exit(0); } }, 5000);
  try { app.quit(); } catch { app.exit(0); }
}
/* Chromium installs its own SIGTERM handler during startup, which closes
   windows without telling us. Re-registering after it (on ready and after
   the first window) puts Node's handler back in charge. */
function installSignalHandlers() {
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) {
    process.removeListener(sig, quitOnSignal);
    process.on(sig, quitOnSignal);
  }
}
installSignalHandlers();
app.whenReady().then(() => { installSignalHandlers(); setTimeout(installSignalHandlers, 1000); });
/* Electron'un varsayılan menüsü kaldırılır: Ctrl+R paneli ve çıkışı yeniden yüklüyor, Alt panelde
   genel bir menü çubuğu gösteriyordu (bkz. app-menu.js). */
app.whenReady().then(() => {
  appMenu.install(require('electron').Menu, process.platform, process.argv.includes('--dev'), {
    // macOS "About": panelin kendi Hakkında sayfası (Ayarlar › Hakkında)
    onAbout: () => {
      if (!adminWin || adminWin.isDestroyed()) return;
      if (adminWin.isMinimized()) adminWin.restore();
      adminWin.show();
      adminWin.focus();
      adminWin.webContents.send('open-about');
    },
  });
});
// "Cihaz varsayılanı" teması: sistem açık/koyu değişince pencere zemini de (#770)
app.whenReady().then(() => { nativeTheme.on('updated', syncAdminBackground); });
// Linux: varsayılan çıkış ilk yakalamadan önce çözülmüş olsun (#1284)
app.whenReady().then(() => { if (linuxSink) linuxSink.start().catch(() => {}); });

ipcMain.on('confirm-close-approved', () => {
  forceQuitApp = true;
  if (adminWin && !adminWin.isDestroyed()) adminWin.close();
  else app.quit();
});

/* Süren ya da dosyaya yazılamamış kayıt panelin belleğinde (record-panel.js): panel kapanınca
   gider. Eskiden sormadan kapanıyordu. true: kapat. */
let recordingHeld = false;
let askingRecording = false;
ipcMain.on('record:held', (e, on) => {
  if (adminWin && !adminWin.isDestroyed() && e.sender === adminWin.webContents) recordingHeld = on === true;
});
const recordingBlocksClose = () => recordingHeld && !forceQuitApp && !signalQuit && !SMOKE && !!adminWin && !adminWin.isDestroyed();
async function confirmRecordingLoss() {
  if (askingRecording) return false;
  askingRecording = true;
  try {
    const r = await dialog.showMessageBox(adminWin, {
      type: 'none', // sahnede bildirim sesi çalmaz
      title: trUi('Kaydedilmemiş Kayıt', 'Unsaved Recording'),
      message: trUi('Kaydedilmemiş bir kayıt var. Kapatırsanız silinir.', 'There is an unsaved recording. It will be deleted if you close.'),
      detail: trUi('Kaydı durdurup dosyaya yazmak için Çıktı sayfasındaki Kayıt ve Anlık Görüntü kartını açın.', 'To stop it and write it to a file, open the Recording & Snapshot card on the Output page.'),
      buttons: [trUi('Kaydı Sil ve Kapat', 'Delete and Close'), trUi('İptal', 'Cancel')],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    if (r.response !== 0) return false;
    recordingHeld = false;
    return true;
  } finally {
    askingRecording = false;
  }
}

/* Süren dışa aktarma kapanışta iptal ediliyor ve yazılan kısım siliniyor; saatler süren bir
   video sormadan gidiyordu. Onay o iş içindir: sonradan başlayan iş yeniden sorar. */
let exportLossOk = null;
let askingExport = false;
const exportBlocksClose = () => {
  const job = exportState || exportPrep;
  return !!job && !job.cancel && exportLossOk !== job
    && !forceQuitApp && !signalQuit && !SMOKE && !!adminWin && !adminWin.isDestroyed();
};
async function confirmExportLoss() {
  if (askingExport) return false;
  askingExport = true;
  try {
    const waiting = exportQueue.items.filter((it) => it.status === 'waiting').length;
    const r = await dialog.showMessageBox(adminWin, {
      type: 'none', // sahnede bildirim sesi çalmaz
      title: trUi('Dışa Aktarma Sürüyor', 'Export in Progress'),
      message: trUi('Bir dışa aktarma sürüyor. Kapatırsanız iptal edilir ve yazılan kısım silinir.', 'An export is running. If you close, it is cancelled and the part written so far is deleted.'),
      detail: waiting ? trUi('Kuyrukta bekleyen iş: ', 'Jobs waiting in the queue: ') + waiting : undefined,
      buttons: [trUi('İptal Et ve Kapat', 'Cancel Export and Close'), trUi('Dışa Aktarmaya Devam Et', 'Keep Exporting')],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    if (r.response !== 0) return false;
    exportLossOk = exportState || exportPrep;
    return true;
  } finally {
    askingExport = false;
  }
}

async function confirmCloseIfNeeded(parentWin) {
  if (forceQuitApp || signalQuit || SMOKE) return true;
  const cfg = currentConfig || loadSettings();
  const confirmClose = !!(cfg && cfg.power && cfg.power.confirmClose);
  if (!confirmClose || !anyVisualizerOpen()) return true;
  if (isConfirmingClose) return false;
  isConfirmingClose = true;

  try {
    const win = (parentWin && !parentWin.isDestroyed()) ? parentWin : (adminWin && !adminWin.isDestroyed() ? adminWin : null);
    const boxOpts = {
      type: 'none', // Sahne esnasında kesinlikle sistem bildirim sesi çalmaz
      title: trUi('Uygulamayı Kapat', 'Close Application'),
      message: trUi(
        'Görselleştirici açıkken uygulamayı kapatmak istediğinizden emin misiniz?',
        'Are you sure you want to close the application while the visualizer is active?'
      ),
      detail: trUi(
        'Görselleştirici ekranları ve yönetici paneli sonlandırılacak.',
        'Visualizer displays and the admin panel will be closed.'
      ),
      buttons: [
        trUi('Uygulamayı Kapat', 'Close Application'),
        trUi('İptal', 'Cancel'),
      ],
      defaultId: 1, // Yanlışlıkla basmalara karşı İptal varsayılan odaktadır
      cancelId: 1,
      noLink: true,
    };
    const choice = win ? await dialog.showMessageBox(win, boxOpts) : await dialog.showMessageBox(boxOpts);
    if (choice.response === 0) {
      forceQuitApp = true;
      return true;
    }
    return false;
  } finally {
    isConfirmingClose = false;
  }
}

/* ARAYÜZ TEMASI (#770). Panel penceresinin zemini temanın zemini: pencere
   ilk karesini çizmeden önce bu renkle görünür, aydınlık temada koyu bir
   kare parlamasın. README görüntüleri her zaman CaYaDev. "Cihaz varsayılanı"
   işletim sisteminin tercihini okur; nativeTheme.themeSource değiştirilmez
   (görselleştiricinin tercihini de değiştirirdi). */
function adminUiTheme(cfg) {
  if (SHOTS) return uiThemes.DEFAULT_ID;
  return uiThemes.normalizeId(cfg && cfg.ui && cfg.ui.theme);
}
// Windows karşıtlık temaları ve macOS "Karşıtlığı artır"
function osMoreContrast() {
  return !!(nativeTheme.shouldUseHighContrastColors || nativeTheme.inForcedColorsMode);
}
function adminBackground(cfg) {
  return uiThemes.resolve(adminUiTheme(cfg), nativeTheme.shouldUseDarkColors, osMoreContrast()).tokens['--bg'];
}

/* PANELİN BOYUTU (erişilebilirlik, src/shared/ui-scale.js). Panel ve köprü
   penceresine yakınlaştırma olarak uygulanır; görselleştirici ve yardımcı
   pencereler 1'de kalır. Chromium yakınlaştırmayı adrese bağlı tutuyor ve
   gezinmede sıfırlayabiliyor: her yüklemede ve ayar değişiminde yeniden
   uygulanır. README görüntüleri hep 1. */
function adminZoom(cfg) {
  if (SHOTS) return uiScale.DEFAULT;
  return uiScale.normalize(cfg && cfg.ui && cfg.ui.scale);
}
function applyZoom(win) {
  if (!win || win.isDestroyed()) return;
  const f = adminZoom(currentConfig || {});
  try {
    if (Math.abs(win.webContents.getZoomFactor() - f) > 1e-3) win.webContents.setZoomFactor(f);
  } catch { /* pencere kapanıyor */ }
}
function syncAdminZoom() {
  applyZoom(adminWin);
  applyZoom(bridgeWin);
}
/* Ctrl + / Ctrl − / Ctrl 0: ayarı değiştirir (kalıcı) ve panelin kendi
   kopyasını tazeler; yoksa panelin bir sonraki gönderimi eski değere
   döndürürdü. Varsayılan menünün yakınlaştırma kısayolları da böylece
   bastırılır: onlar ayarı bilmeden yakınlaştırıyordu. */
function stepAdminZoom(dir) {
  /* Yapılandırma yoksa (ilk açılış, okunamayan dosya) panel henüz
     göndermedi: yalnız `ui` taşıyan bir dosya yazılmasın. Tek başına köprü
     kipi boş yapılandırmayla çalışır (#862). */
  if (!currentConfig && !BRIDGE_ONLY) return;
  ensureBridgeConfig();
  const cur = adminZoom(currentConfig);
  const next = uiScale.step(cur, dir);
  if (next === cur) return;
  applyConfigPatch({ ui: Object.assign({}, currentConfig.ui || {}, { scale: next }) });
  notifyAdmin('external-config', currentConfig);
}
/* Kullanıcının değiştirdiği kısayollar (Ayarlar, Kısayollar; shared/hotkeys.js). Panel
   bir tuş bileşimi kaydederken yakınlaştırma tuşları da kaydedilebilsin diye burada
   yakalanmaz (hotkeys:capture). */
const hotkeyOverrides = () => (currentConfig && currentConfig.hotkeys) || null;
let hotkeyCapture = false;
ipcMain.on('hotkeys:capture', (e, on) => { hotkeyCapture = !!on; });
function watchZoomKeys(win) {
  // Tuş kaydı sürerken sayfa yeniden yüklendiyse (çökme kurtarması) bayrak açık kalmasın
  win.webContents.on('did-finish-load', () => { hotkeyCapture = false; });
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || hotkeyCapture) return;
    const a = hotkeys.match(input, hotkeyOverrides(), 'panel');
    const dir = a === 'zoomIn' ? 1 : a === 'zoomOut' ? -1 : a === 'zoomReset' ? 0 : null;
    if (dir === null) return;
    event.preventDefault();
    stepAdminZoom(dir);
  });
  win.webContents.on('did-finish-load', () => applyZoom(win));
  win.webContents.on('did-navigate-in-page', () => applyZoom(win));
}
let adminBgShown = null;
/* Açık köprü durum penceresi de temayı canlı izler (#813): panelde tema
   değişince ya da "sistemle aynı" temada işletim sistemi koyu/açık
   değiştirince. */
let bridgeWinThemeShown = '';
function syncBridgeWinTheme() {
  if (!bridgeWin || bridgeWin.isDestroyed()) return;
  const id = adminUiTheme(currentConfig || {});
  const dark = !!nativeTheme.shouldUseDarkColors;
  const key = id + '|' + dark + '|' + osMoreContrast();
  if (key === bridgeWinThemeShown) return;
  bridgeWinThemeShown = key;
  try { bridgeWin.setBackgroundColor(adminBackground(currentConfig || {})); } catch { /* */ }
  bridgeWin.webContents.send('bridge-win:theme', { id, dark });
}
function syncAdminBackground() {
  syncBridgeWinTheme();
  syncAdminZoom();
  if (!adminWin || adminWin.isDestroyed()) return;
  const bg = adminBackground(currentConfig);
  if (bg === adminBgShown) return;
  adminBgShown = bg;
  try { adminWin.setBackgroundColor(bg); } catch { /* pencere kapanıyor */ }
}

function createAdminWindow() {
  const iconPath = path.join(__dirname, '..', '..', 'build', 'icon.ico');
  const startCfg = currentConfig || loadSettings();
  adminBgShown = adminBackground(startCfg);
  adminWin = new BrowserWindow({
    // Üç sütunlu düzen (kategori rayı + çalışma alanı + önizleme dock'u) için
    // daha geniş varsayılan pencere
    width: 1500,
    height: 940,
    /* 1366x768 ekranda %125 ölçekte çalışma alanı ~1093x574: 680 en küçük
       yükseklik pencereyi ekrandan taşırıyordu. Panel 540 px görüntü
       alanında kullanılabilir (ray ve bölümler kendi içinde kayıyor). */
    minWidth: 1000,
    minHeight: 560,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    title: trUi('Ses Görselleştirici — Yönetici Paneli', 'Sound Visualizer — Admin Panel'),
    backgroundColor: adminBgShown,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-admin.js'),
      // Öz test bütün kartları tek sayfada tarar (admin.js SECTION_PAGES)
      additionalArguments: SMOKE ? ['--sv-all-sections'] : [],
      contextIsolation: true,
      nodeIntegration: false,
      /* Görselleştirici tam ekran ve "her zaman üstte" olduğu için bu
         pencereyi örtüyor. Chromium örtülü pencerede zamanlayıcıları ve
         requestAnimationFrame’i durduruyor; zaman çizelgesi ile klip
         destesi tam sahnedeyken duruyordu. */
      backgroundThrottling: false,
    },
  });

  adminWin.loadFile(path.join(__dirname, '..', 'admin', 'index.html'), { query: { uiTheme: adminUiTheme(startCfg) } });
  attachSmoke(adminWin, 'ADMIN');
  watchZoomKeys(adminWin);

  if (process.argv.includes('--dev')) {
    adminWin.webContents.openDevTools({ mode: 'detach' });
  }

  adminWin.on('close', (e) => {
    if (forceQuitApp || signalQuit || SMOKE) return;
    if (recordingBlocksClose()) {
      e.preventDefault();
      confirmRecordingLoss().then((ok) => { if (ok && adminWin && !adminWin.isDestroyed()) adminWin.close(); });
      return;
    }
    if (exportBlocksClose()) {
      e.preventDefault();
      confirmExportLoss().then((ok) => { if (ok && adminWin && !adminWin.isDestroyed()) adminWin.close(); });
      return;
    }
    const cfg = currentConfig || loadSettings();
    if (cfg?.power?.confirmClose && anyVisualizerOpen()) {
      e.preventDefault();
      if (adminWin.isMinimized()) adminWin.restore();
      adminWin.focus();
      adminWin.webContents.send('request-confirm-close');
    }
  });

  /* Seçicideki canlı ölçerler (#516) küçültülmüş ya da gizli pencerede
     kimseye görünmüyor; yardımcı da o sürece çalışmasın. */
  for (const ev of ['minimize', 'restore', 'hide', 'show']) adminWin.on(ev, () => syncAppMeters());
  /* Panel yeniden yüklenince (dil değişimi) ya da çökünce abonelik sayfayla
     birlikte gider; yeni sayfa seçiciyi gösterirse yeniden abone olur.
     Gezinmenin BAŞINDA bırakılıyor: yeni sayfanın ilk aboneliği her
     durumda bundan sonra gelir, bırakma onu silemez. */
  const dropAppMeters = () => { adminWantsAppMeters = false; syncAppMeters(); };
  adminWin.webContents.on('did-start-navigation', (details) => {
    if (details && details.isMainFrame && !details.isSameDocument) { recordingHeld = false; dropAppMeters(); latencySession.release(); shaderFile.stop(); }
  });
  // Panel gidince yeniden yüklenir; abonelikler yeni sayfayla yeniden kurulur (#1290)
  adminWin.webContents.on('render-process-gone', dropAppMeters);
  adminWin.webContents.on('render-process-gone', () => { recordingHeld = false; }); // kayıt da sayfayla gitti
  attachRenderRecovery(adminWin, 'ADMIN', { onReload: () => { previewSubscribed = false; latencySession.release(); } });

  adminWin.on('closed', () => {
    adminWin = null;
    previewSubscribed = false; // panel gitti, önizleme kare akışı da biter
    latencySession.release(); // yarım kalan gecikme testi hariç tutmayı geri verir
    shaderFile.stop();
    adminWantsAppMeters = false; // ölçer yardımcısı da kapanır
    syncAppMeters();
    /* Panel gitti: onun için ayakta tutulan medya oturumu okuması da bitsin.
       Yapılandırma zaten kullanıyorsa syncNowPlaying yeniden başlatır. */
    adminWantsNowPlaying = false;
    syncNowPlaying();
    // Kasıtlı: kaza koruması bunları geri açmamalı
    closeVisualizer();
    /* Gizli yardımcı pencereler de kapanmalı. Biri bile ayakta kalırsa
       'window-all-closed' HİÇ tetiklenmez ve uygulama görünmez biçimde arka
       planda asılı kalır — ayrıntılı gerekçe closeHelperWindows() başında. */
    closeHelperWindows();
  });
}

/* Görselleştirme pencereleri — ekran başına bir tane.

   Tek pencere yerine bir harita (ekran kimliği -> pencere) tutulur: kullanıcı
   birden çok ekran seçtiğinde hepsinde AYNI ANDA görselleştirme açılır. Ses
   kareleri ve yapılandırma tüm pencerelere birden gider; hepsi aynı motoru
   çalıştırdığı için görüntüler senkron kalır.

   Ses seviyesi bildirimini (Dynamic Lighting'i süren kare) yalnızca İLK pencere
   gönderir; hepsi gönderseydi ışıklar ekran sayısı kadar hızlı güncellenirdi. */
function openWindows() {
  const out = [];
  for (const [id, win] of visualizerWins) {
    if (win && !win.isDestroyed()) out.push(win);
    else visualizerWins.delete(id);
  }
  /* Yüzen pencere bir ekrana ait değil ama aynı yapılandırmayı, ses
     karelerini ve yakalamayı alması gerekir. Ekran başına işlemler
     (setBounds / tam ekran) haritayı ayrı dolaştığı için ona dokunmaz. */
  if (floatingWin && !floatingWin.isDestroyed()) out.push(floatingWin);
  return out;
}

function anyVisualizerOpen() {
  return openWindows().length > 0;
}

// Işık/seviye bildirimini gönderecek pencere (ilk açılan)
function meterWindow() {
  /* Ekran penceresi yokken Spout/Syphon'un ana kaynağı. Eskiden boş dönüyordu ve her
     gizli pencerenin ölçeri geçiyordu: iki kaynakta ışıklara çift kare, MilkDrop'a iki lider. */
  const wins = openWindows();
  // Sabitlenmiş ekran canlı sahneyi göstermiyor: ölçer, ışıklar ve MilkDrop ona bakmaz (#1179)
  return wins.find(followsProgram) || textureShare.window() || wins[0] || null;
}

/* EKRANA SABİTLENEN SAHNE (#1179): canlı yapılandırma her pencereye aynı gider; sabitli
   pencere ayrıca kendi sahnesini alır ve üstüne koyar (visualizer.js). Sahne yalnız
   değişince gönderilir. */
const viewSceneSent = new Map(); // webContents kimliği → son gönderilenin metni
function screenWindows() {
  const out = [];
  for (const [id, win] of visualizerWins) if (win && !win.isDestroyed()) out.push([id, win]);
  return out.concat(textureShare.screens());
}
// Sabitlenen sahnelerin ayarları: canlı sahnede olmayan bir kaynağı onlar kullanıyor olabilir
const pinnedSceneData = () => Array.from(displayScenes.resolve(currentConfig, getDisplayList()).values()).map((s) => s.data);
function followsProgram(win) {
  return !viewSceneSent.has(win.webContents.id);
}
function syncScreenScenes() {
  const has = currentConfig && currentConfig.display && currentConfig.display.scenes;
  if (!viewSceneSent.size && !(has && Object.keys(has).length)) return;
  const want = displayScenes.resolve(currentConfig, getDisplayList());
  const live = new Set();
  for (const [id, win] of screenWindows()) {
    const wc = win.webContents;
    live.add(wc.id);
    const scene = want.get(id) || null;
    const key = scene ? JSON.stringify(scene) : '';
    if (key === (viewSceneSent.get(wc.id) || '')) continue;
    if (key) viewSceneSent.set(wc.id, key);
    else viewSceneSent.delete(wc.id);
    if (!wc.isCrashed()) wc.send('view-scene', scene);
  }
  for (const id of viewSceneSent.keys()) if (!live.has(id)) viewSceneSent.delete(id);
}
// Sayfa ilk karesinden önce sorar: yoksa bir an canlı sahneyi gösterirdi
ipcMain.handle('view-scene:get', (e) => {
  const at = screenWindows().find((x) => x[1].webContents === e.sender);
  if (!at) return null;
  viewSceneSent.delete(e.sender.id);
  const scene = displayScenes.resolve(currentConfig, getDisplayList()).get(at[0]) || null;
  if (scene) viewSceneSent.set(e.sender.id, JSON.stringify(scene));
  return scene;
});

// Tüm görselleştirme pencerelerine mesaj yolla
/* Şeffaf arkaplan isteniyor mu? Pencere oluşturulurken okunur.
   Kök bayrak ya da (yığın açıkken) bir arkaplan katmanının kendi bayrağı. */
function wantsTransparent() {
  const cfg = currentConfig || loadSettings();
  if (!cfg || !cfg.background) return false;
  if (cfg.background.type === 'transparent') return true;
  if (cfg.background.transparent) return true;
  if (Array.isArray(cfg.layers)) {
    for (let i = 0; i < cfg.layers.length; i++) {
      const l = cfg.layers[i];
      if (l && l.kind === 'background' && l.enabled !== false && !l.muted
          && l.settings && l.settings.background && l.settings.background.transparent) {
        return true;
      }
    }
  }
  return false;
}

/* Şeffaf tam ekranda görev çubuğunu ört (bounds + üstte tut). Varsayılan
   false: workArea — görev çubuğu dışarıda kalır. */
function wantsCoverTaskbar() {
  if (!wantsTransparent()) return false;
  const cfg = currentConfig || loadSettings();
  return !!(cfg && cfg.background && cfg.background.coverTaskbar);
}

/* Görselleştirici penceresinin oturacağı dikdörtgen.
   Şeffaf + coverTaskbar kapalı → workArea (görev çubuğu hariç).
   Şeffaf + coverTaskbar açık veya opak → bounds (tam ekran). */
function visualizerRect(display) {
  if (!display) return { x: 0, y: 0, width: 800, height: 600 };
  if (wantsTransparent() && !wantsCoverTaskbar()) {
    const wa = display.workArea;
    if (wa && wa.width > 0 && wa.height > 0) return wa;
  }
  return display.bounds;
}

function applyVisualizerRects() {
  const all = screen.getAllDisplays();
  for (const [id, win] of visualizerWins) {
    if (!win || win.isDestroyed()) continue;
    const display = all.find((d) => d.id === id) || screen.getPrimaryDisplay();
    const nb = visualizerRect(display);
    try {
      /* Skip equality check: after fullscreen/DPI/recreate, getBounds can look
         equal while the taskbar region was never applied. */
      win.setBounds(nb);
    } catch { /* ignore */ }
  }
}

/* coverTaskbar + transparency: raise above shell first (so Windows allows
   covering the taskbar), then apply bounds/workArea. Live on transparent or
   cover changes; also re-run after window recreate. */
function applyCoverTaskbarLive() {
  applyAlwaysOnTop();
  applyVisualizerRects();
}

/* Spout/Syphon GPU dokusu alfa taşımıyor (alıcıda siyah, CPU yolu da
   yayını düşürüyordu). Yakalamaya giden yapılandırmada şeffaflık kapalı:
   sahne opak basılır. Yerel pencere ve OBS tarayıcı kaynağı şeffaf kalır. */
function configForTextureShare(cfg) {
  if (!cfg) return cfg;
  const c = JSON.parse(JSON.stringify(cfg));
  if (c.background) {
    c.background.transparent = false;
    if (c.background.type === 'transparent') {
      c.background.type = 'solid';
      c.background.solidColor = c.background.solidColor && c.background.solidColor !== 'transparent'
        ? c.background.solidColor
        : '#000000';
    }
  }
  if (Array.isArray(c.layers)) {
    for (let i = 0; i < c.layers.length; i++) {
      const l = c.layers[i];
      if (l && l.settings && l.settings.background) l.settings.background.transparent = false;
    }
  }
  return c;
}

/* Görselleştirici pencerelerine giden yapılandırma. Sahne listesi ve renk
   şablonları yalnız panelin ve telefonun işi; gerçek bir ayarda sahneler
   yapılandırmanın yarısı (~330 KB) ve her gönderimde her pencereye
   kopyalanıyordu (#695). */
const RENDERER_OMIT = ['scenes', 'sceneGroups', 'userPresets'];
/* Etiket tablosu gerçek ayarda 291 KB; çizici onu yalnız otomatik geçiş havuzu bir etikete bağlıyken
   okuyor (milkdrop-library.js pool). Her tam gönderimde her pencereye kopyalanıyordu. */
function tagPoolInUse(cfg) {
  const on = (md) => !!md && md.autoFrom === 'tag';
  if (on(cfg.milkdrop)) return true;
  return Array.isArray(cfg.layers) && cfg.layers.some((l) => l && l.settings && on(l.settings.milkdrop));
}
function rendererConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return cfg;
  const out = Object.assign({}, cfg);
  for (const k of RENDERER_OMIT) delete out[k];
  const lib = out.milkdropLibrary;
  if (lib && lib.tags && !tagPoolInUse(cfg)) out.milkdropLibrary = Object.assign({}, lib, { tags: {} });
  return out;
}

/* Değişen üst düzey anahtarlar. Kaydırıcı sürüklenirken panel bütün
   yapılandırma yerine yalnız bunları yolluyor (patch-config). */
function pickKeys(cfg, keys, omit) {
  const out = {};
  let n = 0;
  for (const k of keys) {
    if (omit && omit.indexOf(k) >= 0) continue;
    if (!Object.prototype.hasOwnProperty.call(cfg, k)) continue;
    out[k] = cfg[k];
    n++;
  }
  return n ? out : null;
}

/* Düşük güç kipinin "pildeyken" seçeneği (#458). Karar sayfada (low-power.js);
   burası yalnız güç kaynağını söylüyor. */
function powerSource() {
  try {
    return { onBattery: powerMonitor.isOnBatteryPower() };
  } catch {
    return { onBattery: false };
  }
}
ipcMain.handle('power:source', () => powerSource());
app.whenReady().then(() => {
  const tell = () => {
    const s = powerSource();
    sendToVisualizers('power-source', s);
    notifyAdmin('power-source', s);
  };
  powerMonitor.on('on-battery', tell);
  powerMonitor.on('on-ac', tell);
});

function sendToVisualizers(channel, payload) {
  if (channel === 'config') payload = rendererConfig(payload);
  /* Çizim süreci gitmiş pencereye gönderilmez (#1290): yeniden yüklenene kadar ya da
     yeniden yükleme sınırı aşıldıysa her ses karesinde (~70 Hz) Electron konsola
     "Render frame was disposed" yığını basıyordu. */
  // Sabitlenen sahne ayardan önce gider: pencere tek adımda yeni sahneye geçsin
  if (channel === 'config' || channel === 'config-patch') syncScreenScenes();
  // Canlı geçiş kolu sabitli ekranı ilgilendirmez
  const wins = channel === 'tbar' ? openWindows().filter(followsProgram) : openWindows();
  for (const win of wins) if (!win.webContents.isCrashed()) win.webContents.send(channel, payload);
  /* Spout/Syphon penceresi görünmez ve visualizerWins içinde DEĞİL
     (orası ekranlara ait). Ama aynı yapılandırmayı ve aynı ses
     karelerini alması gerekiyor, yoksa donmuş bir kare yayınlar. */
  const shares = textureShare.windows();
  if (!shares.length) return;
  const out = channel === 'config' || channel === 'config-patch' ? configForTextureShare(payload) : payload;
  for (const ts of shares) if (!ts.webContents.isCrashed() && (channel !== 'tbar' || followsProgram(ts))) ts.webContents.send(channel, out);
}

// İstenen ekran kimliklerini çöz. Boş veya bilinmeyen seçim boş döner;
// birincil ekrana düşmek, panelde hiçbir kutu seçilmemesini geri açıyordu.
function resolveDisplayIds(input) {
  const all = screen.getAllDisplays();
  if (input == null || input === '') return [];
  const raw = Array.isArray(input) ? input : [input];
  const wanted = [];
  for (const id of raw) {
    const n = Number(id);
    if (!all.some((d) => d.id === n)) continue;
    if (wanted.indexOf(n) === -1) wanted.push(n);
  }
  return wanted;
}

/* Paketli sürümde betikler tek dosyada (scripts/bundle-pages.js). Geliştirmede bayat paket
   yüklenmesin diye yalnız SV_BUNDLED ile; öz test ve kare kapısı paketi böyle denetler. */
/* Uyarlanır çözünürlük (#453) yalnız uygulamanın kendi çıkış pencerelerinde: sayfa adresindeki
   işaretle açılır. Öz test, ekran görüntüsü üretici ve ölçüm araçları (bench, golden, parity)
   sayfayı işaretsiz yükler; orada çözünürlük ölçüm sırasında değişmemeli. */
const ADAPTIVE_QUERY = SMOKE || SHOTS ? undefined : { query: { svAdaptive: '1' } };
function visualizerPage() {
  const gen = path.join(__dirname, '..', 'visualizer', 'index.gen.html');
  const use = (app.isPackaged || process.env.SV_BUNDLED) && fs.existsSync(gen);
  return use ? gen : path.join(__dirname, '..', 'visualizer', 'index.html');
}

/* "Panele dönmek için ESC": panelle aynı ekranda açılan tam ekranda kısa not.
   Kural ve gerekçe src/main/exit-hint.js'te. */
const exitHint = require('./exit-hint').create();
function maybeExitHint(win) {
  if (!win || win.isDestroyed() || !adminWin || adminWin.isDestroyed()) return;
  let outId = null;
  let panelId = null;
  try {
    outId = screen.getDisplayMatching(win.getBounds()).id;
    panelId = screen.getDisplayMatching(adminWin.getBounds()).id;
  } catch { return; }
  if (!exitHint.wanted(outId, panelId, Date.now(), { automation: AUTOMATION_RUN, escLocked: escapeLocked() })) return;
  // Sayfa ilk kareyi çizsin: not boş siyah ekranda değil görüntünün üstünde belirsin
  setTimeout(() => {
    if (win.isDestroyed()) return;
    win.webContents.send('exit-hint', { text: trUi('Panele dönmek için ESC', 'Press ESC to return to the panel'), ms: 3500 });
  }, 600);
}

function createVisualizerWindow(display) {
  const iconPath = path.join(__dirname, '..', '..', 'build', 'icon.ico');
  const b = visualizerRect(display);
  const see = wantsTransparent();
  /* Şeffaflık pencere DOĞARKEN belirlenmek zorunda; Electron sonradan
     değiştirmeye izin vermiyor. Ayar değişince pencereler yeniden kurulur.

     Windows + tam ekran: DWM per-piksel alfa tam ekran (exclusive /
     fullscreen) pencerede çalışmaz, şeffaf yerler SİYAH kalır. OBS/web
     katmanı tarayıcı kaynağı olduğu için orada sorun görünmez. Şeffaf
     modda tam ekran yerine ekranı kaplayan çerçevesiz pencere kullanılır.
     Electron belgesi: şeffaf pencerede resizable da bozabilir. */
  const opts = {
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    frame: false,
    transparent: see,
    backgroundColor: see ? '#00000000' : '#000000',
    show: true,
    fullscreen: !see,
    fullscreenable: !see,
    skipTaskbar: false,
    hasShadow: !see,
    title: trUi('Görselleştirme', 'Visualization'),
    webPreferences: {
      preload: path.join(__dirname, 'preload-visualizer.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false, // arka planda da akıcı kalsın
      // Projeksiyon haritalaması ekran başına saklanıyor; pencere hangi
      // ekranda olduğunu bilmeli
      // Ortak saat İLK karede hazır olsun (#543): eşzamansız gelirse t ilk karelerde sıçrar
      additionalArguments: ['--sv-display-id=' + display.id, '--sv-shared-epoch=' + sharedEpochNow()],
    },
  };
  if (see) {
    opts.resizable = false;
    if (process.platform === 'win32') opts.thickFrame = false;
  }
  const win = new BrowserWindow(opts);
  visualizerWins.set(display.id, win);
  outputOpenedAt.set(win, Date.now()); // gösteri öncesi denetim: açılış payı
  notifyVisualizerStatus();

  win.loadFile(visualizerPage(), ADAPTIVE_QUERY);
  attachSmoke(win, 'VIS');
  attachRenderRecovery(win, 'VIS ' + display.id);

  /* Beyaz parlama: show:false + show() Electron hatası.

     electron/electron#45774 — Windows 11'de, 28.x ile 34.x arasındaki
     sürümlerde, gizli doğan bir pencerenin İLK show() çağrısı beyaz
     parlıyor. Sonraki göster/gizle çevrimleri temiz. Bu proje 33.4.11
     kullanıyor ve hata "not planned" olarak kapatıldı; yani bu sürümde
     yukarı akıştan bir düzeltme gelmeyecek.

     Electron'un kendi belgelerindeki diğer yol izleniyor: pencereyi
     GİZLEMEDEN, arkaplan rengiyle birlikte doğrudan açmak. Pencere ilk
     karesinden itibaren backgroundColor ile, yani siyah görünür ve sahne
     hazır olunca üstüne çizilir. show:false -> show() geçişi hiç
     olmadığı için hatanın tetikleyicisi de ortadan kalkar.

     Gösterim anında setBounds/setFullScreen ÇAĞRILMAZ: pencere zaten
     doğru ekranın sınırlarında ve tam ekran doğuyor. Bunları sonradan
     çağırmak, pencerenin bir an ekran dışına taşmasına yol açıyordu. */
  /* On transparent windows Windows may clamp birth bounds to workArea;
     setBounds again after alwaysOnTop so coverTaskbar sticks. */
  applyAlwaysOnTop();
  if (see) {
    try { win.setBounds(visualizerRect(display)); } catch { /* ignore */ }
  }

  // Odak kaybında (başka uygulama öne çıktığında) üstte kalmayı yeniden dayat
  win.on('blur', () => {
    if (wantsRaiseAboveShell()) raiseVisualizer();
  });

  // Pencere yüklenince ses yakalamayı istenen duruma getir. Panel önizlemesi
  // nedeniyle yakalama zaten sürüyorsa yeniden başlatılmaz.
  win.webContents.on('did-finish-load', () => {
    syncCapture();
    notifyVisualizerStatus();
    // Yeni açılan pencereye güncel yapılandırmayı ver (diğerleriyle eşleşsin)
    if (currentConfig) win.webContents.send('config', rendererConfig(currentConfig));
    /* Gösteri saati çıpası da hemen gitmeli: sonradan açılan bir ekran,
       bir sonraki durum değişikliğine kadar oynatma kafasını 0 sanardı. */
    if (showClockAnchor) win.webContents.send('show-clock', showClockAnchor);
    // Önizleme modunda donmuş/sessiz çıkış (#1168): sonradan açılan ekran da aynı durumda
    win.webContents.send('output-safety', outputSafetyState);
    // Ortak oturum saati (#544): sonradan açılan ekran da aynı modülasyon evresinde
    if (red.sharedSent != null) win.webContents.send('shared-clock', { epoch: red.sharedSent });
    ensureLyricsClock();
    if (lyricsClockAnchor) win.webContents.send('lyrics-clock', lyricsClockAnchor);
    /* Calan parca durumu da hemen gitmeli. Kaynak konumu ancak on saniyede
       bir guncelliyor; beklersek yeni acilan ekran o kadar sure bos kalirdi. */
    if (shownNowPlaying().has) win.webContents.send('now-playing', shownNowPlaying());
    win.webContents.send('lyrics-lib', lyricsSnapshot());
    maybeExitHint(win);
  });

  /* Esc tüm ekranlardaki görselleştirmeyi kapatır: kullanıcı diğer ekrandaki
     pencereye kolayca ulaşamayabilir.

     Kaza koruması Esc'i kilitlediğinde acil çıkış için sistem tarafından
     rezerve edilmemiş boşta duran bir kombinasyon gerekir. Windows'ta
     Ctrl+Shift+Esc doğrudan Görev Yöneticisi'ne ayrıldığı için varsayılanlar
     işletim sisteminin yakalamadığı Ctrl+Shift+Q (ve Ctrl+Alt+Shift+Q),
     Ctrl+Shift+Backspace ve geriye dönük uyum için Ctrl+Alt+Shift+Esc.
     Tuşlar Ayarlar, Kısayollar'dan değişebilir (shared/hotkeys.js); kurtarmanın
     son bileşimi kaldırılamaz.

     Bu dinleyici pencereye bağlı (before-input-event), globalShortcut DEĞİL. */
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const ov = hotkeyOverrides();
    const out = hotkeys.match(input, ov, 'output');

    if (out === 'rescue') {
      event.preventDefault();
      closeVisualizer();
      return;
    }

    /* Gösteri kısayolları (shared/hotkeys.js): Boşluk karartır, Ctrl+S anlık görüntü alır,
       Ctrl+R kaydı başlatır ya da durdurur; kullanıcının bağladığı eylemler de buradan.
       Gösteride odak bu penceredeyken de çalışmalı; işi panel yapar (karartma, kayıt ve
       anlık görüntü onun). Basılı tutma yinelemez. */
    const hot = hotkeys.match(input, ov);
    if (hot) {
      event.preventDefault();
      if (!input.isAutoRepeat) notifyAdmin('hotkey', hot);
      return;
    }

    /* F11: tam ekran ile pencere arası. Electron'un kendi kısayolu, konum
       kilidi açık (boyutlanamaz) pencereyi tam ekrana alırken ekranı
       kaplamıyordu: 1280×1024 ekranda 1294×983 kalıyordu (#695). Tam
       ekrana girmeden önce kilit kaldırılır; pencereye dönünce
       leave-full-screen yeniden uygular. Şeffaf pencere tam ekran olamaz. */
    if (out === 'fullscreen' && win.isFullScreenable()) {
      event.preventDefault();
      if (win.isFullScreen()) {
        win.setFullScreen(false);
      } else {
        try { win.setResizable(true); } catch { /* yok */ }
        try { win.setMovable(true); } catch { /* yok */ }
        win.setFullScreen(true);
      }
      return;
    }

    if (out === 'closeOutput') {
      if (escapeLocked()) {
        event.preventDefault();
        notifyAdmin('protection-blocked', null);
        return;
      }
      closeVisualizer();
    }
  });

  /* F11 chrome: yalniz leave-full-screen sonrasi (armed). Dogustan
     fullscreen iken isFullScreen yarisi cubugu gostermesin; enter'da
     her zaman gizle. PiP ayari / config push flash tetiklemesin.

     leave-full-screen aninda Electron bazen hâlâ isFullScreen()=true
     döner; o zaman cubuk acilmaz ve ancak sonradan applyGeometryLockAll
     (ornegin PiP ayari) ile düzelirdi. forceWindowed ile hemen arm et. */
  win._svChromeArmed = false;
  const syncChrome = (opts) => applyGeometryLockToWin(win, opts);
  win.on('enter-full-screen', () => {
    win._svChromeArmed = false;
    syncChrome({ forceFullscreen: true });
  });
  win.on('leave-full-screen', () => {
    win._svChromeArmed = true;
    syncChrome({ forceWindowed: true });
    setTimeout(() => {
      if (!win.isDestroyed() && win._svChromeArmed) syncChrome({ forceWindowed: true });
      fitWindowedToWorkArea(win);
    }, 0);
  });
  win.webContents.on('did-finish-load', () => {
    /* Ilk kare: gizli. F11 ile windowed olunca leave-full-screen açar.
       Yalniz henüz hiç F11 yapilmadiysa disarm et — reload arm'i bozmasin. */
    if (win._svChromeArmed !== true) {
      win._svChromeArmed = false;
      setTimeout(() => syncChrome(), 0);
    } else {
      setTimeout(() => syncChrome({ forceWindowed: true }), 0);
    }
  });

  watchKeepAwake(win);
  win.on('closed', () => {
    visualizerWins.delete(display.id);
    // Kapanış kasıtlı mıydı? closeVisualizer() bunu önceden işaretler;
    // işaret yoksa kapanış çökme ya da Alt+F4 kaynaklıdır.
    const intentional = intentionalCloses.delete(display.id);
    if (!anyVisualizerOpen() && onTopTimer) {
      clearInterval(onTopTimer);
      onTopTimer = null;
    }
    // Panel önizlemesi ya da OBS hâlâ kare istiyorsa yakalama kesintisiz sürer
    syncCapture();
    notifyVisualizerStatus();
    if (!intentional) recoverVisualizer(display.id);
  });

  return win;
}

function floatingIsOpen() {
  return !!(floatingWin && !floatingWin.isDestroyed());
}

/* Ekranı uyanık tut. Chromium tuval çizimi için ekranı uyanık tutmaz:
   görselleştirme açıkken kimse fareye dokunmazsa güç planı ekranı
   karartıyor, gösteri ortasında çıkış kararıyordu (#695). Görünür bir
   çıkış penceresi (ekran başına pencere ya da yüzen pencere) açıkken
   'prevent-display-sleep' tutulur; gizli Spout penceresi ve dışa aktarım
   sayılmaz. Electron bunu Windows, macOS ve Linux'ta sağlar. Ayarlardan
   kapatılabilir (power.keepAwake, varsayılan açık). */
let keepAwakeId = null;
function wantsKeepAwake() {
  const p = currentConfig && currentConfig.power;
  if (p && p.keepAwake === false) return false;
  return openWindows().some((w) => w.isVisible() && !w.isMinimized());
}
function syncKeepAwake() {
  const want = !quitting && wantsKeepAwake();
  const held = keepAwakeId != null && powerSaveBlocker.isStarted(keepAwakeId);
  if (want && !held) {
    try { keepAwakeId = powerSaveBlocker.start('prevent-display-sleep'); } catch { keepAwakeId = null; }
  } else if (!want && keepAwakeId != null) {
    try { if (powerSaveBlocker.isStarted(keepAwakeId)) powerSaveBlocker.stop(keepAwakeId); } catch { /* bırakıldı */ }
    keepAwakeId = null;
  }
}
/* Simge durumuna küçültülen ya da gizlenen pencere ekranı tutmasın.
   Olaylar güvenilir değil: tam ekran pencere geri açılınca Windows
   'restore' vermiyor, yalnız 'focus' geliyor; durum da olaydan biraz sonra
   güncelleniyor. Değerlendirme olaydan kısa süre sonra yapılır, ayrıca
   pencere açıkken 30 sn'de bir (ekran kapanma süreleri dakikalarla). */
function watchKeepAwake(win) {
  const later = () => setTimeout(syncKeepAwake, 100);
  for (const ev of ['show', 'hide', 'minimize', 'restore', 'focus']) win.on(ev, later);
  const tick = setInterval(syncKeepAwake, 30000);
  if (tick.unref) tick.unref();
  win.on('closed', () => clearInterval(tick));
}

function notifyVisualizerStatus() {
  syncKeepAwake();
  const ids = Array.from(visualizerWins.keys());
  notifyAdmin('visualizer-status', {
    open: ids.length > 0 || floatingIsOpen(),
    displayIds: ids,
    displayId: ids.length ? ids[0] : null, // eski alan (geriye dönük uyum)
    floating: floatingIsOpen(),
  });
}

function openVisualizer(displayIds) {
  // Köprü kipinde görüntü çıkışı yok (#813)
  if (BRIDGE_ONLY) { notifyAdmin('bridge-status', bridgeStatus()); return; }
  if (anyVisualizerOpen() || streamOutputOpen()) armLyricsOnOutput();
  const wanted = resolveDisplayIds(displayIds);
  const all = screen.getAllDisplays();

  /* Artık seçili olmayan ekranlardaki pencereleri kapat. Bu kullanıcının
     kararı, dolayısıyla KASITLI: closeVisualizer() üzerinden gitmezse kaza
     koruması ekranı hemen geri açar ve seçim değiştirilemez hale gelirdi. */
  for (const id of Array.from(visualizerWins.keys())) {
    if (wanted.indexOf(id) === -1) closeVisualizer(id);
  }

  for (const id of wanted) {
    const display = all.find((d) => d.id === id) || screen.getPrimaryDisplay();
    const existing = visualizerWins.get(id);
    if (existing && !existing.isDestroyed()) {
      // Var olan pencereyi ekranına yeniden otur (çözünürlük değişmiş olabilir)
      /* Yalnızca gerçekten yanlış ekrandaysa yerleştir. Doğru yerdeki bir
         pencereye setBounds/setFullScreen uygulamak, bir an ekran dışına
         taşmasına yol açıyordu. */
      const nb = visualizerRect(display);
      const cur = existing.getBounds();
      if (cur.x !== nb.x || cur.y !== nb.y || cur.width !== nb.width || cur.height !== nb.height) {
        existing.setBounds(nb);
        if (!wantsTransparent() && !existing.isFullScreen()) existing.setFullScreen(true);
      }
      existing.show();
    } else {
      createVisualizerWindow(display);
    }
  }

  notifyVisualizerStatus();
}

// Yapılandırmadan seçili ses kaynaklarını çöz (yeni "sources" dizisi veya eski
// tek "source" alanı desteklenir)
function configuredSources() {
  // Gecikme testi: yalnız test süresince, testin seçtiği aygıt (ayar değişmez)
  const testSources = latencySession.sources();
  if (testSources) return testSources;
  /* Köprü kesildi, yedek giriş ayrı bir aygıt (#813): mikserin ayrı çıkışı
     (split) ya da başka bir giriş. Boşsa olağan ses girişi. */
  const bc = currentConfig && currentConfig.bridge;
  if (bridge.input && !bridge.input.useBridge && bc && typeof bc.fallbackSource === 'string' && bc.fallbackSource) return [bc.fallbackSource];
  const audio = currentConfig && currentConfig.audio;
  let list = ['default'];
  /* Boş liste bilerek seçilmiş "kaynak yok" (sessiz): panel artık hiçbirini seçmemeye izin
     veriyor. Eski tek "source" alanı yalnız "sources" hiç yokken okunur. */
  if (audio && Array.isArray(audio.sources)) list = audio.sources;
  else if (audio && audio.source) list = [audio.source];
  /* Köprü kipi (#813): tek uygulama seçili ama bu sistemde uygulama başına
     yakalama yok -> aygıt. Durum penceresi nedeni gösterir. */
  if (BRIDGE_ONLY && list.some((x) => x && typeof x === 'object' && x.kind === 'app')) {
    const av = appAvailability();
    if (!av.available) {
      bridge.appFallback = { code: av.code || '', message: av.message || '' };
      const devs = list.filter((x) => typeof x === 'string');
      return devs.length ? devs : ['default'];
    }
  }
  bridge.appFallback = null;
  return list;
}

// Yakalamayı isteyen var mı? Görselleştirici penceresi, paneldeki canlı
// önizleme ya da yayın sunucusuna bağlı bir tarayıcı kaynağı (OBS). Hiçbiri
// yoksa yakalama durdurulur.
//
// OBS katmanı burada mutlaka sayılmalı: kullanıcı görselleştirici penceresini
// hiç açmadan yalnızca tarayıcı kaynağını kullanabilir — o durumda yakalama
// başlamazsa OBS'te hareketsiz bir sahne görünürdü.
function captureWanted() {
  /* Ekran görüntüsü üreticisi sentetik ses enjekte ediyor; gerçek yakalama
     hem gereksiz hem de panele kullanıcının ses aygıtının adını yazıyordu
     ("Yakalanıyor: Hoparlör (…)") — README görüntüsüne giriyordu. */
  if (SHOTS) return false;
  // Köprü bu makinenin sesini birine veriyor (#813)
  if (bridge.sender && bridge.sender.peerCount() > 0) return true;
  // Köprü kipinde durum penceresi görünürken seviye ölçeri için
  if (BRIDGE_ONLY && bridge.sender && bridgeWinVisible()) return true;
  // Ses girişi köprüde: yerel yakalama yalnız yedek giriş gerekince
  if (bridge.input && !bridge.input.wantLocal) return false;
  // Ses girişi telefonda (PC bağlantısı B4): aynı kural
  if (phoneAudio.input && !phoneAudio.input.wantLocal) return false;
  if (BRIDGE_ONLY) return false;
  // PC'nin sesini dinleyen telefon (B5): çıkış penceresi açık olmasa da ses gerekir
  if (linkWatch.size > 0) return true;
  // Ses kablosuna aktarma: görselleştirici kapalıyken de sürer
  if (audioCable.wanted()) return true;
  return (
    anyVisualizerOpen() ||
    previewSubscribed ||
    /* Hiçbir ekranda pencere olmasa bile Spout/Syphon çıkışı sesi
       istiyor: aksi halde alıcı sessiz bir görüntü alır. */
    !!textureShare.window() ||
    // Yalnızca yayın KATMANI ses karesi tüketir; tek başına bağlı bir mobil
    // kumanda yakalamayı ayakta tutmamalı (ses aygıtını boşuna meşgul eder).
    streamServer.overlayCount() > 0
  );
}

// Seçili ses kaynak(lar)ının yakalamasını başlat; kareleri hem görselleştiriciye
// hem de (istendiyse) yönetici panelinin önizlemesine ilet
/* Yakalama karesi gelir gelmez vuruş. Çizim karesindeki algılayıcı,
   dosya çalmada durur; yerel kare akarken o yol susar. */
const nativeDrums = new DrumHits();

/* Dinlenebilir ses (#813): köprü gönderiyorsa yardımcı PCM de verir. Alıcı
   bağlandı diye yakalama yeniden kurulmasın (birincil köprüyse görüntü bir
   an durur); dönüşüm ucuz, gönderim yalnız isteyen alıcıya. */
// Ham ses: köprü yayını ya da PC'nin sesini dinleyen telefon (PC bağlantısı B5, linkWatch)
function bridgePcmWanted() { return !!bridge.sender || linkWatch.size > 0 || audioCable.wanted(); }
/* Kayıpsız aktarımda yardımcı PCM'i boru dolunca atmasın. Hızlı yol eskisi gibi atar. */
function bridgePcmHold() { return linkWatch.size > 0 && phoneLinkCfg().audioIn.lossless === true; }
let lastCapturePcm = false;
let lastCaptureHold = false;
/* Uygulamanın kendi sesi (#1213). internalFeed: panelin zaman çizelgesi
   sesinden ürettiği kareler. lastCaptureSelf: varsayılan sistem çıkışı
   kendi sürecimiz HARİÇ yakalanıyor (Windows süreç loopback'i, macOS
   ScreenCaptureKit tüm sistem kipi). */
const internalFeed = internalAudio.createInternalFeed();
let lastCaptureSelf = false;

/* Gecikme testi sürerken yakalama testin seçtiği aygıta alınır ve kendi sesini
   hariç tutma geçici olarak kalkar (tık kendi sürecimizden çalınıyor). Kira
   bitince ya da panel gidince yakalama ayardaki plana döner; ayarın kendisi
   hiç değişmez (bkz. latency-session.js). */
const latencySession = require('./latency-session.js').create({
  onChange: () => { try { syncCapture(); } catch { /* yakalama kurulamadı: bir sonraki istek yeniden dener */ } },
});
/* Yakalama yeniden kurulurken 'started' gelene kadar bekleyenler (test, ilk
   tıktan önce yakalamanın hazır olduğunu bilsin). */
/* Yakalama yardımcısının bildirdiği akış tamponu ve gecikmesi, aygıt adına göre */
let latencyStreamInfo = {};
let captureStartWaiters = [];
function waitCaptureStarted(ms) {
  return new Promise((resolve) => {
    const w = { resolve, timer: null };
    w.timer = setTimeout(() => { captureStartWaiters = captureStartWaiters.filter((x) => x !== w); resolve(false); }, ms);
    captureStartWaiters.push(w);
  });
}
function noteCaptureStarted() {
  const list = captureStartWaiters;
  captureStartWaiters = [];
  for (const w of list) { clearTimeout(w.timer); w.resolve(true); }
}

/* Varsayılan sistem çıkışını kendi sesimiz olmadan yakalama planı. Yalnız
   Windows'ta, uygulama başına yakalama varken ve gösteride zaman çizelgesi
   sesi varken; ayar audio.excludeSelf (varsayılan açık).
   macOS'ta (#1283) 'default' her zaman yardımcının tüm sistem kipine
   çevrilir (sanal aygıt gerekmez; bu uygulama hariç); sanal aygıt yedek. */
function selfExclusionPlan(real) {
  if (process.platform === 'darwin') {
    let helper = false;
    try { helper = !!appCapture.helperPath(); } catch { helper = false; }
    return internalAudio.planNativeSystem(real, {
      platform: process.platform,
      helper,
      code: helper ? appAvailability().code : '',
      selfPid: process.pid,
      label: trUi('Sistem sesi (bu uygulama hariç)', 'System audio (without this app)'),
    });
  }
  if (process.platform !== 'win32') return { sources: real, applied: false };
  let helper = false;
  try { helper = !!appCapture.helperPath(); } catch { helper = false; }
  return internalAudio.planSelfExclusion(real, {
    platform: process.platform,
    enabled: internalAudio.selfExclusionEnabled(currentConfig),
    bypass: latencySession.active(), // gecikme testi sürerken hariç tutma yok
    hasTimelineAudio: internalAudio.hasTimelineAudio(currentConfig),
    available: helper && appAvailability().available,
    helper,
    selfPid: process.pid,
    selfMatch: path.basename(process.execPath),
    label: trUi('Sistem sesi (bu uygulama hariç)', 'System audio (without this app)'),
  });
}

/* Seçili yerel yakalama kendi çıkışımızı zaten taşıyor mu? Taşıyorsa panel
   karesi karışmaz (aynı ses iki kez sayılmasın). Köprü/telefon girişi
   yereli değiştirdiyse taşımaz. */
function captureCarriesSelf() {
  if (bridge.input && bridge.input.useBridge) return false;
  if (phoneAudio.input && phoneAudio.input.useBridge) return false;
  return internalAudio.captureCarriesSelf({
    sources: Array.isArray(lastCaptureSource) ? lastCaptureSource : [],
    selfExcluded: lastCaptureSelf,
    sinkDefault: internalFeed.sinkDefault(),
  });
}
/* DEMO SES KARESİ: ekran görüntüleri ve "Demo ses" kaynağı (Ses Kaynakları) aynı sesi verir.
   120 BPM vuruş, bas ağırlıklı taban, gezinen tepeler, stereo dalga (src/shared/demo-audio.js). */
const DEMO_AUDIO = require('../shared/demo-audio.js');
function demoAudioFrame(t) {
  const DEMO = DEMO_AUDIO;
  const freq = new Uint8Array(1024);
  const beatPhase = (t * 2) % 1;               // 120 BPM
  const beat = Math.pow(Math.max(0, 1 - beatPhase * 2.2), 2);
  const bar = Math.floor(t * 2 / 4) % 4;
  for (let k = 0; k < 1024; k++) {
    const decay = Math.pow(1 - k / 1024, 2.6);
    const kick = 1.15 * beat * Math.exp(-Math.pow((k - 8) / 12, 2));
    const bass = 0.75 * Math.exp(-Math.pow((k - 26 - 10 * Math.sin(t * 1.1)) / 14, 2));
    const mid1 = 0.62 * Math.exp(-Math.pow((k - 110 - 46 * Math.sin(t * 0.7 + bar)) / 26, 2));
    const mid2 = 0.5 * Math.exp(-Math.pow((k - 260 - 110 * Math.sin(t * 0.9)) / 34, 2));
    const air = 0.42 * Math.exp(-Math.pow((k - 560 - 190 * Math.sin(t * 0.53 + 1)) / 60, 2));
    const hat = 0.35 * (((t * 4) % 1) < 0.32 ? 1 : 0) * Math.exp(-Math.pow((k - 780) / 160, 2));
    const ripple = 0.1 * (0.5 + 0.5 * Math.sin(k * 0.55 + t * 6));
    let v = decay * (0.26 + 0.34 * beat) + kick + bass + mid1 + mid2 + air + hat + ripple * decay;
    freq[k] = Math.max(0, Math.min(255, v * 148));
  }
  /* Sol ve sağ kanal (#566) da ortak sesten: orta + yan ve orta - yan,
     gonyometre bir çizgi değil bir alan çiziyor. */
  const time = new Uint8Array(2048);
  const left = new Uint8Array(2048);
  const right = new Uint8Array(2048);
  DEMO.fill(Math.floor(t * DEMO.SR), time, left, right);
  return { freq, time, left, right, sampleRate: DEMO.SR };
}

/* "Demo ses" kaynağı: yakalama yerine örnek ses, saniyede 60 kare. Gerçek kaynaklarla birlikte
   seçilirse gerçek ses kazanır (demo yalnız tek başına). */
let demoTimer = null;
let demoT0 = 0;
function setDemoAudio(on) {
  if (on && !demoTimer) {
    demoT0 = Date.now();
    demoTimer = setInterval(() => {
      if (bridge.input && bridge.input.useBridge) return;
      if (phoneAudio.input && phoneAudio.input.useBridge) return;
      deliverAudioFrame(demoAudioFrame((Date.now() - demoT0) / 1000));
    }, 1000 / 60);
  } else if (!on && demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }
}
function startVisualizerCapture() {
  const all = configuredSources();
  const real = all.filter((x) => x !== 'demo');
  /* Gerçek kaynak yok: yakalama durur. Demo seçiliyse örnek ses, değilse sessiz. Panel
     önizlemesi sessizken kendiliğinden demoya geçmez (preview.js). */
  if (!real.length) {
    if (Array.isArray(lastCaptureSource) && lastCaptureSource.some((x) => x !== 'demo')) nativeAudio.stopCapture();
    lastCaptureSource = all;
    lastCaptureSelf = false;
    lastCapturePcm = bridgePcmWanted();
    lastCaptureHold = bridgePcmHold();
    const demo = all.indexOf('demo') >= 0;
    setDemoAudio(demo);
    const status = { type: demo ? 'demo' : 'none' };
    notifyAdmin('audio-source-status', status);
    lastCaptureStatus = { type: status.type, code: '', message: '', device: '' };
    notifyBridge();
    return;
  }
  setDemoAudio(false);
  const plan = selfExclusionPlan(real);
  const sources = plan.sources;
  lastCaptureSelf = plan.applied;
  /* Köprü yayındayken kaynak değişti: alıcılara önceden haber, yardımcı
     yeniden kurulurken yedeğe dönüp geri gelmesinler (#813). */
  if (bridge.sender && lastCaptureSource && JSON.stringify(all) !== JSON.stringify(lastCaptureSource)) bridge.sender.switching(3000);
  lastCaptureSource = all;
  lastCapturePcm = bridgePcmWanted();
  lastCaptureHold = bridgePcmHold();
  repairSignal.reset();
  latencyStreamInfo = {};
  bridge.sourceStates = {};
  nativeAudio.startCapture(
    sources,
    (frame) => {
      /* Onarımın sinyal ölçüsü ham karede (#1285): çizelge sesi karışmadan,
         köprü/telefon girişine dönmeden önce. */
      repairSignal.push(frame && frame.time, Date.now());
      // Bu makinenin yakaladığı kare köprüye (#813); köprüden gelen geri gitmez
      const peers = bridge.sender ? bridge.sender.peerCount() : 0;
      if (bridge.sender && (peers > 0 || (BRIDGE_ONLY && bridgeWinVisible()))) {
        if (peers > 0) bridge.sender.frame(frame);
        /* Köprünün çözümlemesi de (bantlar, vuruş, BPM, başlangıç); iki
           karede bir ya da vuruş anında, köprünün saatiyle damgalı. */
        if (!bridge.analyser) bridge.analyser = bridgeAnalysis.createAnalyser(() => (currentConfig && currentConfig.tempoSync && currentConfig.tempoSync.range) || '');
        const a = bridge.analyser.push(frame, Date.now());
        if (peers > 0 && a && (a.beat || (++bridge.analysisN & 1) === 0)) bridge.sender.analysis(a);
        if (a) { bridge.lastAnalysis = a; pushBridgeLevel(a); }
      }
      // Ses girişi köprüdeyse yerel kare görüntüye gitmez (yakalama zaten durur)
      if (bridge.input && bridge.input.useBridge) return;
      if (phoneAudio.input && phoneAudio.input.useBridge) return;
      deliverAudioFrame(frame);
    },
    (status) => {
      if (SMOKE) console.log('[AUDIO-STATUS] ' + JSON.stringify(status));
      /* Kaynaklar kapatıldı (sessiz ya da yalnız örnek ses): durdurulan yakalamanın geç gelen
         bildirimi paneldeki "sessiz" yazısını ezmesin, yakalamayı yeniden başlatmasın. */
      if (!Array.isArray(lastCaptureSource) || !lastCaptureSource.some((x) => x !== 'demo')) return;
      /* Kaynak başına durum (#813): biri eksik ya da açılamadıysa ötekiler
         karışımda sürer; durum penceresi o kaynağın satırında söyler. */
      // Akış bilgisi (gecikme testi): arayüze gitmez, yalnız saklanır
      if (status && status.type === 'stream-info') { latencyStreamInfo[status.device] = status; return; }
      if (status && status.type === 'source') {
        bridge.sourceStates[status.key] = { state: status.state, message: status.message };
        notifyBridgeWindow();
        return;
      }
      if (status && status.type === 'started') armCaptureStable();
      if (status && status.type === 'started') noteCaptureStarted(); // gecikme testi: yakalama hazır
      /* Giriş bu arada köprüye geçtiyse yerel yakalamanın geç gelen "başladı"
         bildirimi paneldeki etiketi eski aygıta çevirmesin (#813). */
      if (status && status.type === 'started' && bridge.input && bridge.input.useBridge) return;
      if (status && status.type === 'exited') { disarmCaptureStable(); scheduleCaptureRestart(); }
      notifyAdmin('audio-source-status', status);
      lastCaptureStatus = status ? { type: status.type, code: status.code || '', message: String(status.message || '').slice(0, 300), device: status.device || '' } : null;
      notifyBridge();
    },
    Object.assign(linuxCaptureOpts(), lastCapturePcm ? { pcm: true, pcmHold: lastCaptureHold, onPcm: (buf, sr, ch) => { if (bridge.sender) bridge.sender.pcm(buf, sr, ch); linkWatchPcm(buf, sr, ch); audioCable.capture(buf, sr, ch); } } : {})
  );
}

/* Ses karesinin görüntüye, ışığa ve web katmanına dağıtımı. Kare yerel
   yakalamadan ya da ses köprüsünden (#813) gelir; iki yol da buradan.
   Zaman çizelgesi çalıyorsa panelin iç karesi buna karışır (#1213). */
function deliverAudioFrame(frame) {
  const now = Date.now();
  internalFeed.noteExternal(now);
  sendAudioFrame(internalFeed.combine(frame, now, captureCarriesSelf(), internalAudio.duckSettings(currentConfig)));
}

/* Zaman çizelgesi sesinin iç karesi (#1213), yalnız yönetim panelinden.
   Dış kaynak akıyorsa onun bir sonraki karesine karışır; akmıyorsa (kaynak
   seçili değil, yakalama durdu) tek başına gider. */
ipcMain.on('timeline-audio:frame', (e, f) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  const ok = (a, n) => a instanceof Uint8Array && a.length === n;
  if (!f || !ok(f.freq, internalAudio.BINS) || !ok(f.time, internalAudio.FFT_SIZE)) return;
  const frame = {
    freq: f.freq, time: f.time,
    left: ok(f.left, internalAudio.FFT_SIZE) ? f.left : f.time,
    right: ok(f.right, internalAudio.FFT_SIZE) ? f.right : f.time,
    sampleRate: Number(f.sampleRate) > 0 ? Number(f.sampleRate) : 48000,
  };
  const now = Date.now();
  internalFeed.push(frame, now, typeof f.sink === 'string' ? f.sink : '');
  if (internalFeed.deliverAlone(now)) sendAudioFrame(frame);
  noteTimelineHeard();
});
/* Çizelge sesinin ham örnekleri. Telefon PC'yi izlerken yakalama bu uygulamayı
   duymuyorsa görüntü susuyordu; bu paket aynı izleme kanalından gider. */
ipcMain.on('timeline-audio:pcm', (e, buf, sr) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  if (b.length < 4) return;
  linkWatchPcm(b, Number(sr) || 48000, 2, true);
  audioCable.timeline(b, Number(sr) || 48000);
  noteTimelineHeard();
});
let timelineChip = false;
let timelineChipTimer = null;
/* Kaynak yokken lastCaptureSource [] oluyor; dizi kendisi dolu sayılırdı ve
   çizelge sesi "Ses kaynağı yok" yazısını hiç değiştiremiyordu. Demo ya da
   gerçek yakalama seçiliyse etiket onlarda kalır. */
function captureLabelOwned() {
  return Array.isArray(lastCaptureSource) && lastCaptureSource.length > 0;
}
function noteTimelineHeard() {
  if (captureLabelOwned()) {
    timelineChip = false;
    clearTimeout(timelineChipTimer);
    timelineChipTimer = null;
    return;
  }
  if (!timelineChip) {
    timelineChip = true;
    notifyAdmin('audio-source-status', { type: 'timeline' });
  }
  clearTimeout(timelineChipTimer);
  timelineChipTimer = setTimeout(() => {
    timelineChip = false;
    if (!captureLabelOwned()) notifyAdmin('audio-source-status', { type: 'none' });
  }, 400);
}

function sendAudioFrame(frame) {
  {
    {
      if (!HW_OFF && frame && frame.freq && currentConfig && currentConfig.oscOut
          && currentConfig.oscOut.enabled === true && currentConfig.oscOut.hits !== false) {
        const hit = nativeDrums.push(frame.freq, frame.sampleRate, Date.now());
        if (hit) oscOut.hit(currentConfig.oscOut, hit);
      }
      if (SMOKE) {
        global.__smokeFrames = (global.__smokeFrames || 0) + 1;
        /* Kare iki kanalı da taşımalı (#566). Sessiz bir aygıtta sol ve sağ
           aynı olabilir; denetlenen şey kanalların hatta VAR olması. */
        if (!(frame.left && frame.right && frame.left.length === 2048 && frame.right.length === 2048)) {
          global.__smokeMonoFrames = (global.__smokeMonoFrames || 0) + 1;
        }
      }
      lastAudioFrameAt = Date.now(); // gösteri öncesi denetim (#545)
      sendToVisualizers('native-audio', frame);
      // Gecikme testi: ana süreçten panele kare iletim süresi için damga
      if (previewSubscribed) notifyAdmin('native-audio', latencySession.active() ? Object.assign({}, frame, { mainAt: Date.now() }) : frame);
      // OBS tarayıcı kaynağı ve diğer web istemcileri
      streamServer.broadcastAudio(frame);
    }
  }
}

/* ---------------------------------------------------------------------------
   SES KÖPRÜSÜ (#813, audio-bridge.js, bridge-input.js)
     gönderen  bu makinenin yakaladığı kareyi ve çalan parçayı ağa verir;
               yalnız biri bağlıyken yakalama açık kalır
     alıcı     "Ses girişi: Ağ köprüsü". Köprünün kareleri yerel yakalamanın
               yerine geçer; köprü susarsa yerel girişe döner, gelince geri
     keşif     gönderen saniyede bir imzalı UDP işareti yollar; alıcı adres
               boşsa eşleşen ilk köprüye bağlanır
   --------------------------------------------------------------------------- */
const bridge = {
  sig: '', cfg: audioBridge.normalize(null), sender: null, beacon: null, receiver: null,
  discovery: null, input: null, tickTimer: null, found: [], meta: null, senderStatus: null,
  receiverStatus: null, id: '', statusTimer: null, analyser: null, analysisN: 0, lastAnalysis: null,
  sourceStates: {}, // kaynak başına durum: anahtar -> { state, message } (#813)
  remoteAnalysis: null,
};

function bridgeId() {
  if (bridge.id) return bridge.id;
  const file = path.join(app.getPath('userData'), 'bridge-id');
  try { bridge.id = fs.readFileSync(file, 'utf8').trim().slice(0, 64); } catch { /* ilk açılış */ }
  if (!bridge.id) {
    bridge.id = require('crypto').randomBytes(8).toString('hex');
    try { fs.writeFileSync(file, bridge.id); } catch { /* salt okunur: her açılışta yeni kimlik */ }
  }
  return bridge.id;
}
function bridgeName(c) {
  return c.name || require('os').hostname().slice(0, 60);
}

function isLocalAddress(h) {
  const a = String(h || '').replace(/^::ffff:/, '');
  if (!a) return false;
  if (a === 'localhost' || a === '::1' || /^127\./.test(a)) return true;
  try {
    for (const list of Object.values(require('os').networkInterfaces())) {
      for (const n of list || []) if (n && String(n.address).replace(/^::ffff:/, '') === a) return true;
    }
  } catch { /* */ }
  return false;
}
function bridgeStatus() {
  const c = bridge.cfg;
  const now = Date.now();
  return {
    only: BRIDGE_ONLY, flag: BRIDGE_FLAG, ownProfile: BRIDGE_OWN_PROFILE,
    // Köprü uygulamasında ayar send:false olabilir; eksik parola yine 'Parola eksik' görünsün (yoksa rozet hep 'Başlıyor' kalıyordu)
    problem: audioBridge.problem(Object.assign({}, c, { send: c.send || BRIDGE_ONLY })), wire: audioBridge.WIRE_VERSION,
    send: c.send || BRIDGE_ONLY, receive: c.receive && !BRIDGE_ONLY,
    sender: bridge.sender ? Object.assign({ name: bridgeName(c) }, bridge.sender.status()) : null,
    receiver: bridge.receiver ? bridge.receiver.status() : null,
    input: bridge.input ? bridge.input.status(now) : null,
    found: bridge.found.map((b) => ({ id: b.id, name: b.name, host: b.host, port: b.port, paired: b.paired, reason: b.reason })),
    // Alıcıda köprünün parçası; köprüde (gönderen) kendi oturumu (Windows SMTC vb.)
    meta: bridge.meta ? { title: bridge.meta.title || '', artist: bridge.meta.artist || '' }
      : (bridge.sender && mediaSession.current().has ? { title: mediaSession.current().title || '', artist: mediaSession.current().artist || '', own: true } : null),
    capturing: !!lastCaptureSource,
    // Köprünün çözümlemesi: gönderende kendi hesabı, alıcıda köprüden gelen
    analysis: slimAnalysis(BRIDGE_ONLY || !c.receive ? bridge.lastAnalysis : bridge.remoteAnalysis),
    fallbackSource: c.fallbackSource || '',
    // Yerel yakalamanın seçtiği kaynak (köprü kesikken yedek giriş dahil)
    localSources: configuredSources(),
    // Dinlenebilir ses: alıcıda çalar, çıkış aygıtları; gönderende dinleyen sayısı
    play: c.play && c.receive && !BRIDGE_ONLY,
    // Köprü bu makinedeyse (aynı PC'de köprü kopyası) varsayılan çıkışta çalmak yankı yapar
    rxLocal: !!(bridge.receiver && isLocalAddress(bridge.receiver.status().host)),
    player: bridgePlayer.status,
    outputs: bridgePlayer.outputs,
    // Damgaların saati: yedeklilik açıksa ortak gösteri saati (#544)
    clock: bridgeClockKind(),
  };
}
/* ZAMAN DAMGALARI (#813, #544). Köprü kendi saatiyle damgalar; alıcı ölçtüğü
   farkla kendi saatine çevirir (localT). Yedeklilik açıksa bir adım daha:
   ortak gösteri saati (sharedT = localT − ortak çıpa). Birincilde çıpa
   kendi oturum başlangıcı, yedekte birincilinki bu makinenin saatine
   çevrilmiş; aynı köprü anı iki makinede AYNI sharedT'yi verir. Köprü
   yedeklilik bağlantısının parçası değil (üçüncü bir cihaz olabilir), o
   yüzden ortak saati doğrudan kullanamıyor; dönüşüm alıcıda. */
function bridgeClockKind() {
  if (red.role === 'primary') return 'shared';
  if (red.role === 'backup' && red.follower && red.follower.status.offsetMs != null && red.primaryStart != null) return 'shared';
  return 'local';
}
function bridgeSharedT(localT) {
  if (!Number.isFinite(localT) || bridgeClockKind() !== 'shared') return null;
  const e = sharedEpochNow();
  return Number.isFinite(e) ? localT - e : null;
}
function slimAnalysis(a) {
  if (!a) return null;
  return { bpm: a.bpm, confidence: a.confidence, level: a.level, bands: a.bands, onsets: a.onsets, ageMs: Number.isFinite(a.localT) ? Math.max(0, Date.now() - a.localT) : (Number.isFinite(a.t) ? Math.max(0, Date.now() - a.t) : null) };
}
function notifyBridge() {
  if (bridge.statusTimer) return;
  bridge.statusTimer = setTimeout(() => {
    bridge.statusTimer = null;
    notifyAdmin('bridge-status', bridgeStatus());
    notifyBridgeWindow();
    updateBridgeTray();
  }, 200);
}

function stopBridge() {
  if (bridge.tickTimer) { clearInterval(bridge.tickTimer); bridge.tickTimer = null; }
  if (bridge.beacon) { bridge.beacon.stop(); bridge.beacon = null; }
  if (bridge.discovery) { bridge.discovery.stop(); bridge.discovery = null; }
  if (bridge.receiver) { bridge.receiver.stop(); bridge.receiver = null; }
  if (bridge.sender) { bridge.sender.stop().catch(() => {}); bridge.sender = null; }
  bridge.input = null;
  bridge.found = [];
  bridge.meta = null;
  bridge.analyser = null;
  bridge.lastAnalysis = null;
  bridge.remoteAnalysis = null;
}
// Durum penceresinin 'Durdur'u: köprü yayını ve yakalama durur, uygulama açık kalır
bridge.paused = false;

// Ayara göre kur; ayar değişmediyse dokunma
function syncBridge() {
  const c = audioBridge.normalize(currentConfig && currentConfig.bridge);
  /* Dinlenebilir sesin ayarları (çal, ses düzeyi, çıkış, tampon) bağlantıyı
     yeniden kurdurmasın: ses düzeyi kaydırılırken köprü kopmasın. */
  const { play, playVolume, playDevice, playLatencyMs, ...linkCfg } = c;
  const sig = JSON.stringify([linkCfg, BRIDGE_ONLY, !!bridge.paused]);
  if (sig === bridge.sig) {
    bridge.cfg = c;
    if (bridge.receiver) bridge.receiver.setAudio(c.play || audioCable.wanted());
    syncBridgePlayer();
    notifyBridge();
    return;
  }
  bridge.sig = sig;
  stopBridge();
  bridge.cfg = c;
  // Öz testte ağ kapalı; köprü kipinin öz testi köprüyü sınamak için açar
  if (audioBridge.problem(Object.assign({}, c, { send: c.send || BRIDGE_ONLY })) || (HW_OFF && !(SMOKE && BRIDGE_ONLY))) { notifyBridge(); syncCapture(); return; }
  if ((c.send || BRIDGE_ONLY) && !bridge.paused) {
    bridge.sender = audioBridge.createSender({
      port: c.port, secret: c.secret, name: bridgeName(c), id: bridgeId(),
      onStatus: () => { syncCapture(); syncNowPlaying(); notifyBridge(); },
    });
    bridge.sender.start().then((st) => { if (st && st.error) console.error('[bridge] port ' + c.port + ' açılamadı: ' + st.error); });
    if (mediaSession.current().has) bridge.sender.meta(bridgeMetaOut(mediaSession.current()));
    bridge.beacon = audioBridge.createBeacon({ id: bridgeId(), name: bridgeName(c), port: c.port, secret: c.secret });
    bridge.beacon.start();
  }
  if (c.receive && !BRIDGE_ONLY) {
    bridge.input = createInputSwitch({ fallback: c.fallback });
    bridge.receiver = audioBridge.createReceiver({
      host: c.host, port: c.port, secret: c.secret, audio: c.play || audioCable.wanted(), name: bridgeName(c),
      onPcm: (data, info) => {
        if (bridge.cfg.play) bridgePlayPcm(data, info);
        if (bridge.input && bridge.input.useBridge) audioCable.remote(data, info.sampleRate, info.channels);
      },
      onFrame: (frame) => {
        const changed = bridge.input.frame(Date.now());
        if (bridge.input.useBridge) deliverAudioFrame(frame);
        if (changed) onBridgeInputChanged();
      },
      onAnalysis: (a) => { a.sharedT = bridgeSharedT(a.localT); bridge.remoteAnalysis = a; },
      onSwitching: (ms) => { if (bridge.input) bridge.input.hold(Date.now(), ms); },
      onMeta: (m) => {
        if (m) m.sharedT = bridgeSharedT(m.localT);
        bridge.meta = m;
        if (m && bridge.input && bridge.input.useBridge) forwardBridgeMeta(m);
      },
      onStatus: () => notifyBridge(),
    });
    // Adres boşsa keşif: imzası tutan ilk köprü
    bridge.discovery = audioBridge.createDiscovery({
      secret: c.secret, selfId: bridgeId(),
      onChange: (list) => {
        bridge.found = list;
        if (!c.host && bridge.receiver) {
          const first = list.find((b) => b.paired);
          // Bağlıyken adres değişmez; köprünün bütün adresleri yedek olarak
          if (first) bridge.receiver.setTarget(first.host, first.port, first.hosts);
        }
        notifyBridge();
      },
      /* Eşleşen köprünün işareti: kopuksak hemen bağlan (yeniden açılan
         köprü). Elle adreste yalnız o adresin işareti sayılır. */
      onBeacon: (b) => {
        if (!b.paired || !bridge.receiver) return;
        const r = bridge.receiver.status();
        const hosts = b.hosts || [b.host];
        if (c.host ? (hosts.indexOf(r.host) >= 0 && b.port === r.port) : hosts.indexOf(r.host) >= 0) bridge.receiver.kick();
      },
    });
    bridge.discovery.start();
    bridge.receiver.start();
    bridge.tickTimer = setInterval(() => {
      if (bridge.input && bridge.input.tick(Date.now())) onBridgeInputChanged();
    }, 100);
    if (bridge.tickTimer.unref) bridge.tickTimer.unref();
  }
  syncBridgePlayer();
  syncCapture();
  notifyBridge();
}

/* ---------------------------------------------------------------------------
   KÖPRÜNÜN SESİNİ ÇALMA (#813). Alıcı isterse köprü ham PCM yollar; burada
   gizli, küçük bir pencerede Web Audio ile çalınır (src/bridge-audio). Üç
   platformda aynı yol: Chromium'un ses çıkışı (Windows WASAPI, macOS
   CoreAudio, Linux PulseAudio/PipeWire). Çıkış aygıtı setSinkId ile seçilir.
   --------------------------------------------------------------------------- */
const bridgePlayer = { win: null, ready: false, status: null, outputs: [], sentCfg: '', closed: false };
function bridgePlayerWanted() {
  const c = bridge.cfg;
  // Telefonun sesi de PC hoparlöründen çalınabilir (PC bağlantısı, phoneLink.audioIn.play)
  const phone = typeof phoneLinkPlayWanted === 'function' && phoneLinkPlayWanted();
  return !!(((c.play && c.receive && bridge.receiver) || phone) && !BRIDGE_ONLY && !SHOTS && !bridgePlayer.closed);
}
/* Gizli pencere (bkz. closeHelperWindows): panel kapanınca uygulama çıkar;
   çalan pencere ayakta kalırsa 'window-all-closed' gelmez. */
function closeBridgePlayer() {
  bridgePlayer.closed = true;
  syncBridgePlayer();
}
function syncBridgePlayer() {
  if (!bridgePlayerWanted()) {
    const w = bridgePlayer.win;
    bridgePlayer.win = null;
    bridgePlayer.ready = false;
    bridgePlayer.status = null;
    bridgePlayer.sentCfg = '';
    if (w && !w.isDestroyed()) w.destroy();
    return;
  }
  if (!bridgePlayer.win || bridgePlayer.win.isDestroyed()) {
    const win = new BrowserWindow({
      width: 200, height: 100, show: false, skipTaskbar: true, focusable: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload-bridge-audio.js'),
        contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    bridgePlayer.win = win;
    bridgePlayer.ready = false;
    bridgePlayer.sentCfg = '';
    attachSmoke(win, 'BRIDGE-AUDIO');
    win.on('closed', () => { if (bridgePlayer.win === win) { bridgePlayer.win = null; bridgePlayer.ready = false; } });
    // Çizim süreci çökerse yeniden kurulur
    win.webContents.on('render-process-gone', () => {
      try { win.destroy(); } catch { /* */ }
      setTimeout(() => syncBridgePlayer(), 1000);
    });
    win.loadFile(path.join(__dirname, '..', 'bridge-audio', 'index.html'));
  }
  sendBridgePlayerCfg();
}
function sendBridgePlayerCfg() {
  const w = bridgePlayer.win;
  if (!w || w.isDestroyed() || !bridgePlayer.ready) return;
  const c = bridge.cfg;
  const cfg = { volume: c.playVolume, device: c.playDevice, latencyMs: c.playLatencyMs };
  const sig = JSON.stringify(cfg);
  if (sig === bridgePlayer.sentCfg) return;
  bridgePlayer.sentCfg = sig;
  w.webContents.send('bridge-audio:config', cfg);
}
function bridgePlayPcm(data, info) {
  const w = bridgePlayer.win;
  if (!w || w.isDestroyed() || !bridgePlayer.ready) return;
  w.webContents.send('bridge-audio:pcm', { data, sampleRate: info.sampleRate, channels: info.channels, seq: info.seq, localT: info.localT, sharedT: bridgeSharedT(info.localT) });
}
const fromBridgePlayer = (e) => !!(bridgePlayer.win && !bridgePlayer.win.isDestroyed() && e.sender === bridgePlayer.win.webContents);
ipcMain.on('bridge-audio:ready', (e) => {
  if (!fromBridgePlayer(e)) return;
  bridgePlayer.ready = true;
  bridgePlayer.sentCfg = '';
  sendBridgePlayerCfg();
});
ipcMain.on('bridge-audio:status', (e, st) => {
  if (!fromBridgePlayer(e) || !st || typeof st !== 'object') return;
  const num = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
  bridgePlayer.status = {
    state: String(st.state || '').slice(0, 20), bufferedMs: num(st.bufferedMs), underruns: num(st.underruns) || 0,
    dropped: num(st.dropped) || 0, chunks: num(st.chunks) || 0, rate: num(st.rate), inputRate: num(st.inputRate),
    sinkError: String(st.sinkError || '').slice(0, 120), outputLatencyMs: num(st.outputLatencyMs),
    // Ortak saate kilitli çalma (#815): son parçanın hedeften sapması, geç/erken atılan
    alignMs: num(st.alignMs), late: num(st.late) || 0, early: num(st.early) || 0,
  };
  notifyBridge();
});
ipcMain.on('bridge-audio:outputs', (e, list) => {
  if (!fromBridgePlayer(e) || !Array.isArray(list)) return;
  bridgePlayer.outputs = list.slice(0, 50).map((d) => ({ id: String((d && d.id) || '').slice(0, 300), label: String((d && d.label) || '').slice(0, 200) }));
  notifyBridge();
});

/* ---------------------------------------------------------------------------
   SES KABLOSUNA AKTARMA (audio-cable.js, yalnız Windows). Köprünün çalıcısından
   ayrı pencere: ikisi aynı anda, farklı çıkışlarda çalışabilir.
   --------------------------------------------------------------------------- */
const { createCable, HELP_URL: CABLE_HELP_URL } = require('./audio-cable.js');
const audioCable = createCable({
  platform: process.platform,
  blocked: SMOKE || SHOTS || BRIDGE_ONLY,
  createWindow: () => {
    const win = new BrowserWindow({
      width: 200, height: 100, show: false, skipTaskbar: true, focusable: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload-cable-audio.js'),
        contextIsolation: true, nodeIntegration: false, backgroundThrottling: false,
        autoplayPolicy: 'no-user-gesture-required',
      },
    });
    attachSmoke(win, 'CABLE-AUDIO');
    win.loadFile(path.join(__dirname, '..', 'cable-audio', 'index.html'));
    return win;
  },
  sources: () => (Array.isArray(lastCaptureSource) ? lastCaptureSource : []),
  carried: () => captureCarriesSelf(),
  timelineSink: () => internalFeed.sink(),
  onStatus: (st) => notifyAdmin('audio-cable-status', st),
  // Yakalama ham sesi vermeye başlar ya da bırakır; köprü alıcısı da dinlenebilir sesi ister
  onWanted: () => {
    if (bridge.receiver) bridge.receiver.setAudio(!!bridge.cfg.play || audioCable.wanted());
    syncCapture();
  },
});
function syncAudioCable() { audioCable.sync((currentConfig && currentConfig.audioCable) || null); }

// Köprü ↔ yerel giriş geçişi: yakalama açılır/kapanır, parça bilgisi el değiştirir
function onBridgeInputChanged() {
  const st = bridge.input ? bridge.input.state : '';
  console.log('[bridge] ses girişi: ' + st);
  syncCapture();
  if (bridge.input && bridge.input.useBridge && bridge.meta) forwardBridgeMeta(bridge.meta);
  else if (mediaSession.current().has) forwardBridgeMeta(mediaSession.current());
  const rs = bridge.receiver ? bridge.receiver.status() : {};
  notifyAdmin('audio-source-status', { type: st === 'bridge' ? 'bridge' : 'bridge-lost', state: st, name: rs.name || rs.host || '' });
  notifyBridge();
}
/* Çalan parça (#813): ses girişi köprüdeyse köprünün parçası, değilse bu
   makinenin oturumu. Çıkışlar, OSC, yayın sayfası ve MCP aynı bilgiyi görsün. */
/* Çizelge sesi çalarken (#1171) Çalan Parça en üstteki ses klibinin etiketleri. */
let timelineNow = null;
function shownNowPlaying() {
  if (timelineNow) return timelineNow;
  if (bridge.input && bridge.input.useBridge && bridge.meta && bridge.meta.has) return bridge.meta;
  if (phoneMetaShown()) return phoneAudio.meta;
  return mediaSession.current();
}
/* Köprüye giden parça bilgisi (#813): kapak küçültülür (en çok 512 px,
   JPEG) ve parça başına bir kez hazırlanır; köprü de her alıcıya bir kez
   yollar (audio-bridge.js artworkId). Kapak yoksa, okunamazsa ya da sınırı
   aşarsa yalnız kapaksız gider; öteki alanlar etkilenmez. */
let bridgeArtCache = { src: '', out: '' };
/* Windows küçük resmi bazen PNG olduğu halde jpeg yazar. Yanlış tür
   Electron'da boş görüntü döner; telefon da o baytı basamaz. */
function retagArt(art) {
  const i = art.indexOf(',');
  if (i < 0) return art;
  let head;
  try { head = Buffer.from(art.slice(i + 1, i + 33), 'base64'); } catch { return art; }
  if (!head || head.length < 3) return art;
  let mime = '';
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) mime = 'jpeg';
  else if (head.length >= 4 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) mime = 'png';
  else if (head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46) mime = 'gif';
  else if (head.length >= 12 && head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP') mime = 'webp';
  if (!mime) return art;
  const want = 'data:image/' + mime + ';base64';
  return art.slice(0, i).toLowerCase().startsWith(want) ? art : want + art.slice(i);
}
function jpegArt(art, maxEdge, quality) {
  try {
    let img = require('electron').nativeImage.createFromDataURL(art);
    if (!img || img.isEmpty()) return '';
    const { width, height } = img.getSize();
    const edge = Math.max(width || 1, height || 1);
    const k = Math.min(1, maxEdge / edge);
    if (k < 1) img = img.resize({ width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), quality: 'good' });
    const out = 'data:image/jpeg;base64,' + img.toJPEG(quality).toString('base64');
    return audioBridge.artworkOk(out) ? out : '';
  } catch { return ''; }
}
function bridgeArtwork(a) {
  if (typeof a !== 'string' || !a.startsWith('data:image/')) return '';
  if (bridgeArtCache.src === a) return bridgeArtCache.out;
  const out = jpegArt(retagArt(a), 512, 85);
  bridgeArtCache = { src: a, out };
  return out;
}
function bridgeMetaOut(st) {
  if (!st || typeof st !== 'object') return st;
  return Object.assign({}, st, { artwork: bridgeArtwork(st.artwork) });
}
function forwardBridgeMeta(st) {
  sendToVisualizers('now-playing', st);
  notifyAdmin('now-playing', st);
  if (linkNowPlaying) { linkNowPlaying.np = st || null; linkSongPush(); }
  lookupLiveLyrics(st);
  if (typeof streamServer.broadcastNowPlaying === 'function') streamServer.broadcastNowPlaying(st);
}

ipcMain.handle('bridge:status', () => bridgeStatus());
ipcMain.handle('bridge:new-secret', () => audioBridge.newSecret());

/* Köprü kipinin sistem tepsisi: durum, panel ve çıkış. Linux'ta tepsi
   masaüstüne bağlı (GNOME'da eklenti ister); panel uygulamayı yeniden
   çalıştırınca ya da `--panel` ile açılır. */
const BRIDGE_TRAY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAA4ElEQVR4nO1XWxKDIAyMDuexh7D3sEfTe7SHaC9kPxw6GiEPGh4f7hczkuyShYAAldFpA4Z5XKnvn8dLlVM8mSNOFcJO0hJrhfQ5ySU5ogIsyCW5ggIsybmcJ3805O/p+RvflrsoBu+JQwVyrBwDc5CbsAScH0hWz5Vcaskwj6u3onoFeoAy3mN4TkdNStnl2vg2LLgEXAJqwgFsF0SoF6QcPWl8W50QQP+Y/Ad7LrITYnCWpFh2sKBEFcgHSW4RodxRMusbMraw6CmwrASVizyGFiK4HO3/mmmFlOwnJvgC21Rjjrt201wAAAAASUVORK5CYII=';
let bridgeTray = null;
function createBridgeTray() {
  if (bridgeTray) return;
  try {
    const { Tray, nativeImage } = require('electron');
    bridgeTray = new Tray(nativeImage.createFromDataURL('data:image/png;base64,' + BRIDGE_TRAY_PNG));
    bridgeTray.on('click', () => openBridgeWindow());
    updateBridgeTray();
  } catch (e) {
    // Tepsi yoksa (ör. GNOME) durum penceresi ana arayüz: gizli açılış yok sayılır
    console.error('[bridge] tepsi kurulamadı, durum penceresi açılıyor:', e && e.message);
    bridgeTray = null;
    openBridgeWindow();
  }
}
const BRIDGE_CARD = { category: 'audio', section: 'Ses Köprüsü' };
function openPanelFromBridge() {
  if (adminWin && !adminWin.isDestroyed()) {
    adminWin.show(); adminWin.focus();
    adminWin.webContents.send('admin-goto', BRIDGE_CARD);
    return;
  }
  createAdminWindow();
  // Panel ilk açılışta yüklenince köprü kartına gider
  if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.once('did-finish-load', () => setTimeout(() => { if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('admin-goto', BRIDGE_CARD); }, 400));
}
function updateBridgeTray() {
  if (!bridgeTray) return;
  const { Menu } = require('electron');
  const s = bridgeStatus();
  const peers = s.sender ? s.sender.clients : 0;
  const line = s.problem ? trUi('Ses köprüsü: eşleşme parolası eksik', 'Audio bridge: pairing secret missing')
    : trUi('Ses köprüsü: ' + peers + ' alıcı', 'Audio bridge: ' + peers + ' receiver(s)');
  bridgeTray.setToolTip(line);
  bridgeTray.setContextMenu(Menu.buildFromTemplate([
    { label: line, enabled: false },
    { label: s.capturing ? trUi('Ses yakalanıyor', 'Capturing audio') : trUi('Ses yakalanmıyor (alıcı yok)', 'Not capturing (no receivers)'), enabled: false },
    { type: 'separator' },
    { label: trUi('Durum Penceresini Göster', 'Show Status Window'), click: () => openBridgeWindow() },
    // Ayarlar köprünün kendi penceresinde (#822); panel gelişmiş ayarlar için
    { label: trUi('Köprü Ayarları', 'Bridge Settings'), click: () => openBridgeWindow('settings') },
    { label: bridge.paused ? trUi('Köprüyü Başlat', 'Start Bridge') : trUi('Köprüyü Durdur', 'Stop Bridge'), click: () => setBridgePaused(!bridge.paused) },
    { type: 'separator' },
    { label: BRIDGE_OWN_PROFILE ? trUi('Köprüyü Kapat, Uygulamayı Aç…', 'Close Bridge, Open the App…') : trUi('Olağan Kipe Dön…', 'Back to Normal Mode…'), click: () => { exitBridgeMode().catch(() => {}); } },
    { label: trUi('Gelişmiş Ayarlar (Panel)', 'Advanced Settings (Panel)'), click: () => openPanelFromBridge() },
    { label: trUi('Çık', 'Quit'), click: () => { forceQuitApp = true; app.quit(); } },
  ]));
}

/* ---------------------------------------------------------------------------
   KÖPRÜ DURUM PENCERESİ (#813). Köprü kipinde küçük, basit bir pencere:
   çalışıyor mu, yakalanan kaynak (aygıt ya da tek uygulama, canlı
   değiştirilir), seviye ölçeri, bağlı alıcılar, kayıp kare, çalan parça ve
   hatalar. Görüntü çizmez, GPU kapalı kalır. Kapatınca gizlenir, köprü
   tepside çalışmaya devam eder; tepsi yoksa (GNOME) uygulamayı yeniden
   açmak pencereyi geri getirir. `--hidden` ya da "Durum Penceresi Açılmasın"
   ayarı açılışta pencereyi açmaz (otomatik başlatma).
   --------------------------------------------------------------------------- */
const BRIDGE_HIDDEN_FLAG = process.argv.includes('--hidden');
let bridgeWin = null;
function closeBridgeWin() {
  const w = bridgeWin;
  bridgeWin = null;
  if (w && !w.isDestroyed()) w.destroy();
}
let bridgeLevelAt = 0;
let lastCaptureStatus = null;
function bridgeWinVisible() {
  return !!(bridgeWin && !bridgeWin.isDestroyed() && bridgeWin.isVisible() && !bridgeWin.isMinimized());
}
function openBridgeWindow(tab) {
  if (!BRIDGE_ONLY) return;
  if (bridgeWin && !bridgeWin.isDestroyed()) {
    if (bridgeWin.isMinimized()) bridgeWin.restore();
    bridgeWin.show(); bridgeWin.focus();
    if (tab) bridgeWin.webContents.send('bridge-win:goto', tab);
    syncCapture(); syncNowPlaying();
    return;
  }
  const iconPath = path.join(__dirname, '..', '..', 'build', 'icon.png');
  const win = new BrowserWindow({
    width: 460, height: 640, minWidth: 360, minHeight: 480,
    title: trUi('Ses Köprüsü', 'Audio Bridge'),
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: adminBackground(currentConfig || {}),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload-bridge-status.js'),
      contextIsolation: true, nodeIntegration: false,
      // Görünmezken ölçer durur; pencere görünür olunca yeniden
      backgroundThrottling: true,
    },
  });
  bridgeWin = win;
  attachSmoke(win, 'BRIDGE-STATUS');
  win.loadFile(path.join(__dirname, '..', 'bridge-status', 'index.html'), { query: { uiTheme: adminUiTheme(currentConfig || {}) } });
  bridgeWinThemeShown = adminUiTheme(currentConfig || {}) + '|' + !!nativeTheme.shouldUseDarkColors + '|' + osMoreContrast();
  watchZoomKeys(win);
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.show(); });
  if (tab) win.webContents.once('did-finish-load', () => { if (!win.isDestroyed()) win.webContents.send('bridge-win:goto', tab); });
  const vis = () => { syncCapture(); syncNowPlaying(); syncAppMeters(); };
  win.on('show', vis); win.on('hide', vis); win.on('minimize', vis); win.on('restore', vis);
  /* Kapatmak pencereyi gerçekten kapatır: köprü tepside sürer, çizim süreci
     (~130 MB) bellekten çıkar; tepsiden açınca yeniden kurulur. */
  win.on('closed', () => {
    if (bridgeWin === win) bridgeWin = null;
    bridgeWinWantsAppMeters = false;
    // Tepsi yoksa pencere ana arayüz: kapanınca uygulama da kapanır
    if (!bridgeTray && !quitting && BRIDGE_ONLY && !(adminWin && !adminWin.isDestroyed())) { forceQuitApp = true; app.quit(); }
    vis();
  });
}
function setBridgePaused(on) {
  bridge.paused = !!on;
  bridge.sig = '';
  syncBridge();
  updateBridgeTray();
}
// Pencereye giden durum: köprünün bütün durumu + yakalama + çalan parça
function bridgeWindowStatus() {
  const s = bridgeStatus();
  const np = mediaSession.current();
  const ms = mediaSession.status();
  return Object.assign(s, {
    paused: !!bridge.paused,
    tray: !!bridgeTray,
    platform: process.platform,
    sources: configuredSources(),
    sourceStates: bridge.sourceStates,
    wantedSources: (currentConfig && currentConfig.audio && Array.isArray(currentConfig.audio.sources) && currentConfig.audio.sources.length) ? currentConfig.audio.sources : ['default'],
    captureStatus: lastCaptureStatus,
    // Her alan isteğe bağlı: kaynağın vermediği boş kalır (#813)
    nowPlaying: np && np.has ? { title: np.title || '', artist: np.artist || '', album: np.album || '', app: np.app || '', duration: Number(np.duration) || 0, playing: !!np.playing, cover: !!bridgeArtwork(np.artwork) } : null,
    nowPlayingInfo: { supported: !!mediaSession.supported, running: !!ms.running, error: ms.error || '' },
    appFallback: bridge.appFallback || null,
    // Pencerenin Ayarlar sekmesi (#822): panel açmadan düzenlenen alanlar
    cfg: bridgeWinCfg(),
    ownProfile: BRIDGE_OWN_PROFILE,
    autostart: bridgeAutostartState(),
  });
}
const BRIDGE_WIN_KEYS = ['name', 'port', 'secret', 'startHidden'];
function bridgeWinCfg() {
  const c = audioBridge.normalize(currentConfig && currentConfig.bridge);
  const out = {};
  for (const k of BRIDGE_WIN_KEYS) out[k] = c[k];
  out.defaultName = require('os').hostname().slice(0, 60);
  return out;
}
const bridgeAutostart = require('./bridge-autostart');
function bridgeAutostartSpec() {
  return bridgeAutostart.spec({ platform: process.platform, packaged: app.isPackaged, env: process.env, execPath: process.execPath, ownProfile: BRIDGE_OWN_PROFILE });
}
function bridgeAutostartDeps() {
  const reg = (args) => require('child_process').execFileSync('reg', args, { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 });
  return { fs, reg, shell, appData: app.getPath('appData'), home: app.getPath('home') };
}
// Sistemin listesini okumak ucuz değil (kayıt defteri): 5 sn önbellek
let bridgeAutostartCache = null;
function bridgeAutostartState() {
  const sp = bridgeAutostartSpec();
  if (!sp.supported) return { supported: false, reason: sp.reason, on: false };
  if (!bridgeAutostartCache || Date.now() - bridgeAutostartCache.at > 5000) bridgeAutostartCache = { at: Date.now(), on: bridgeAutostart.get(bridgeAutostartDeps(), sp) };
  return { supported: true, on: bridgeAutostartCache.on };
}
function setBridgeAutostart(on) {
  const sp = bridgeAutostartSpec();
  if (!sp.supported) return false;
  let v = false;
  try { v = bridgeAutostart.set(bridgeAutostartDeps(), sp, !!on); } catch (e) { console.error('[bridge] oturum açılışı ayarlanamadı:', e && e.message); v = bridgeAutostart.get(bridgeAutostartDeps(), sp); }
  bridgeAutostartCache = { at: Date.now(), on: v };
  return v;
}

/* YENİDEN AÇILIŞ (#822): köprü kipine girerken ya da çıkarken uygulama
   kendini yeniden açar. Taşınabilir exe kendini geçici klasöre açıyor
   (asıl dosya PORTABLE_EXECUTABLE_FILE), AppImage'ın yolu APPIMAGE.
   Geliştirmede argv'deki uygulama yolu ve --user-data-dir korunur.
   Otomasyon koşuları yeniden açılmaz. */
const BRIDGE_ARGS = ['--bridge', '--hidden', '--panel', '--bridge-shared-profile'];
function relaunchApp(dropBridgeArgs) {
  if (AUTOMATION_RUN) return false;
  const args = process.argv.slice(1).filter((a) => !(dropBridgeArgs && BRIDGE_ARGS.includes(a)));
  const execPath = process.env.PORTABLE_EXECUTABLE_FILE || process.env.APPIMAGE || process.execPath;
  app.relaunch({ execPath, args });
  forceQuitApp = true;
  app.quit();
  return true;
}
/* Taze bir profilde (ayar dosyası yok) currentConfig null kalır; köprü
   penceresinin yazan işleyicileri bu yüzden sessizce {ok:false} dönüp hiçbir
   şeyi kaydetmiyordu. Köprüde yazılacak ilk değerle birlikte boş bir
   yapılandırma açılır; bütün varsayılanlar okuyan tarafta (normalize)
   uygulanır. Normal uygulamanın ilk açılışını etkilemesin diye yalnız köprü
   penceresinin işleyicileri çağırır. */
function ensureBridgeConfig() {
  if (!currentConfig) currentConfig = {};
  return true;
}
/* "Yalnız köprü" ayarı diske GERÇEKTEN yazıldı mı. Kayıt gecikmeli
   (saveSettings) ve dosya bekçisi çakışmada yazmıyor (#564); yazılmadan
   yeniden açılan uygulama eski kipte açılırdı. */
function persistBridgeOnly(on) {
  ensureBridgeConfig();
  applyConfigPatch({ bridge: Object.assign({}, currentConfig.bridge || {}, { only: !!on }) });
  flushSettings();
  try { return !!(JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf8')).bridge || {}).only === !!on; } catch { return false; }
}
function settingsNotSavedBox(parent) {
  const o = {
    type: 'error', noLink: true,
    title: trUi('Ses Köprüsü', 'Audio Bridge'),
    message: trUi('Ayar kaydedilemedi; uygulama yeniden açılmadı.', 'The setting could not be saved; the app was not restarted.'),
    detail: trUi('Ayar dosyası başka bir kopya tarafından değiştirilmiş olabilir. Paneldeki uyarıyı çözüp yeniden deneyin.', 'Another copy may have changed the settings file. Resolve the warning in the panel and try again.'),
  };
  return parent ? dialog.showMessageBox(parent, o) : dialog.showMessageBox(o);
}
/* Köprü kipinden çık (#822): köprü kapanır, bağlı alıcılar yerel girişe
   döner, uygulama olağan kipte açılır.
     Ayardan açılan köprü (olağan klasör): "yalnız köprü" kapatılır, yeniden açılır.
     `--bridge` ile ayrı açılan köprü (kendi klasörü): olağan uygulama
     zaten açıksa öne gelir, değilse bayraksız açılır. Köprünün kendi
     ayarları korunur; bir sonraki `--bridge` aynı ayarla açılır.
   Oturum açılınca başlatma da kapatılır: yoksa bir sonraki açılışta köprü
   yine başlardı. */
async function exitBridgeMode() {
  if (!BRIDGE_ONLY || quitting) return { ok: false };
  const parent = bridgeWin && !bridgeWin.isDestroyed() ? bridgeWin : undefined;
  const auto = bridgeAutostartState();
  const peers = bridge.sender ? bridge.sender.peerCount() : 0;
  const detail = [
    peers ? trUi(peers + ' alıcı bağlı; köprü kapanınca kendi yerel girişlerine döner.', peers + ' receiver(s) connected; they fall back to their local input when the bridge closes.') : '',
    auto.on ? trUi('Oturum açılınca köprüyü başlatma da kapatılır.', 'Starting the bridge at sign-in is turned off as well.') : '',
    BRIDGE_OWN_PROFILE ? trUi('Köprünün ayarları korunur; Ses Köprüsü kısayolu onu aynı ayarlarla yeniden açar.', 'The bridge keeps its settings; the Audio Bridge shortcut opens it again with them.') : '',
  ].filter(Boolean).join('\n');
  const o = {
    type: 'question', noLink: true, defaultId: 0, cancelId: 1,
    title: trUi('Ses Köprüsü', 'Audio Bridge'),
    message: trUi('Köprü kapatılıp uygulama olağan kipte açılsın mı?', 'Close the bridge and open the app in normal mode?'),
    detail,
    buttons: [trUi('Olağan Kipte Aç', 'Open in Normal Mode'), trUi('Vazgeç', 'Cancel')],
  };
  const r = parent ? await dialog.showMessageBox(parent, o) : await dialog.showMessageBox(o);
  if (r.response !== 0) return { ok: false, cancelled: true };
  if (auto.on) setBridgeAutostart(false);
  if (!BRIDGE_OWN_PROFILE) {
    if (!persistBridgeOnly(false)) { await settingsNotSavedBox(parent); return { ok: false, error: 'save' }; }
    return { ok: relaunchApp(true) };
  }
  // Olağan uygulama açıksa yenisi açılmaz: o öne gelir (kopya sorusu çıkmasın)
  const appDir = path.dirname(app.getPath('userData'));
  let running = [];
  try { running = instances.live(path.join(appDir, 'instances'), { selfPid: process.pid }).filter((x) => x.role === 'app'); } catch { running = []; }
  if (running.length) {
    try { fs.writeFileSync(path.join(appDir, 'instances', running[0].pid + '.focus'), String(process.pid), 'utf8'); } catch { /* öne gelmezse de köprü kapanır */ }
    forceQuitApp = true;
    app.quit();
    return { ok: true, focused: running[0].pid };
  }
  return { ok: relaunchApp(true) };
}
function notifyBridgeWindow() {
  if (bridgeWin && !bridgeWin.isDestroyed()) bridgeWin.webContents.send('bridge-win:status', bridgeWindowStatus());
}
/* Panelin Ses Köprüsü kartının canlı kutuları (seviye, bantlar, vuruş):
   durum olayları yalnız durum değişince geliyor, ölçüm ayrı ve seyrek
   (~6 Hz) gider; panel görünmüyorsa hiç gitmez (#813). */
let adminBridgeLevelAt = 0;
function pushAdminBridgeLevel(a) {
  if (!bridge.sender || !adminWin || adminWin.isDestroyed() || !adminWin.isVisible() || adminWin.isMinimized()) return;
  const now = Date.now();
  if (now - adminBridgeLevelAt < 150) return;
  adminBridgeLevelAt = now;
  adminWin.webContents.send('bridge-live', { level: a.level, peak: a.peak, bands: a.bands, bpm: a.bpm, confidence: a.confidence, onsets: a.onsets, beat: !!a.beat, phase: a.phase, bar: a.bar, ageMs: 0 });
}
function pushBridgeLevel(a) {
  if (a) pushAdminBridgeLevel(a);
  if (!a || !bridgeWinVisible()) return;
  const now = Date.now();
  if (now - bridgeLevelAt < 50) return;
  bridgeLevelAt = now;
  bridgeWin.webContents.send('bridge-win:level', { level: a.level, peak: a.peak, bands: a.bands, bpm: a.bpm, confidence: a.confidence, onsets: a.onsets, beat: !!a.beat });
}
const fromBridgeWin = (e) => !!(bridgeWin && !bridgeWin.isDestroyed() && e.sender === bridgeWin.webContents);
ipcMain.handle('bridge-win:status', (e) => (fromBridgeWin(e) ? bridgeWindowStatus() : null));
ipcMain.handle('bridge-win:devices', async (e) => {
  if (!fromBridgeWin(e)) return [];
  try { return await nativeAudio.listDevices(); } catch { return []; }
});
/* Kaynakları CANLI değiştirir: köprü yayında kalır, yalnız yakalama yardımcısı
   yeni listeyle yeniden kurulur. Liste uygulamanın Ses Kaynakları seçicisinin
   ürettiği biçimde (audio.sources): aygıt adları ve uygulama hedefleri, karışık.
   Yalnız köprü kipinde bu liste köprünün kendi ayar klasöründe (#813). */
ipcMain.handle('bridge-win:set-sources', (e, list) => {
  if (!fromBridgeWin(e) || !Array.isArray(list)) return { ok: false }; ensureBridgeConfig();
  const next = audioBridge.sanitizeSources(list);
  applyConfigPatch({ audio: Object.assign({}, currentConfig.audio || {}, { sources: next }) });
  notifyAdmin('external-config', currentConfig);
  syncCapture();
  notifyBridgeWindow();
  return { ok: true };
});
ipcMain.handle('bridge-win:app-status', (e) => {
  if (!fromBridgeWin(e)) return { available: false };
  let avail;
  try { avail = appCapture.availability(); } catch (err) { avail = { available: false, code: 'ERROR', message: (err && err.message) || '' }; }
  appAvailCache = { at: Date.now(), value: avail };
  return avail;
});
ipcMain.handle('bridge-win:app-list', (e) => {
  if (!fromBridgeWin(e)) return [];
  try { return appCapture.list(); } catch { return []; }
});
ipcMain.handle('bridge-win:request-permission', (e) => {
  if (!fromBridgeWin(e)) return { permission: false };
  return requestAppAudioPermission();
});
// Uygulama satırlarının canlı ölçerleri: panelinkiyle aynı akış (#516)
let bridgeWinWantsAppMeters = false;
ipcMain.on('bridge-win:app-meters', (e, on) => {
  if (!fromBridgeWin(e)) return;
  bridgeWinWantsAppMeters = !!on;
  syncAppMeters();
});
ipcMain.on('bridge-win:action', (e, what) => {
  if (!fromBridgeWin(e)) return;
  if (what === 'panel') openPanelFromBridge();
  else if (what === 'stop') setBridgePaused(true);
  else if (what === 'start') setBridgePaused(false);
  else if (what === 'quit') { forceQuitApp = true; app.quit(); }
  notifyBridgeWindow();
});
/* Ayarlar sekmesi (#822): ad, port, parola, penceresiz açılış. Yalnız bu
   anahtarlar; değerler panelinkiyle aynı süzgeçten (normalize) geçer.
   Port ya da parola değişince köprü yeniden kurulur, alıcılar yeniden
   bağlanır; pencere bu yüzden yazarken değil alandan çıkınca yollar. */
ipcMain.handle('bridge-win:set-config', (e, patch) => {
  if (!fromBridgeWin(e) || !patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false };
  ensureBridgeConfig();
  const cur = Object.assign({}, currentConfig.bridge || {});
  for (const k of BRIDGE_WIN_KEYS) if (Object.prototype.hasOwnProperty.call(patch, k)) cur[k] = patch[k];
  const n = audioBridge.normalize(cur);
  const next = Object.assign({}, currentConfig.bridge || {});
  for (const k of BRIDGE_WIN_KEYS) next[k] = n[k];
  applyConfigPatch({ bridge: next });
  notifyAdmin('external-config', currentConfig);
  updateBridgeTray();
  notifyBridgeWindow();
  return { ok: true, cfg: bridgeWinCfg() };
});
ipcMain.handle('bridge-win:new-secret', (e) => (fromBridgeWin(e) ? audioBridge.newSecret() : ''));
ipcMain.handle('bridge-win:addresses', (e) => (fromBridgeWin(e) ? audioBridge.lanAddresses() : []));
ipcMain.handle('bridge-win:autostart', (e, on) => {
  if (!fromBridgeWin(e)) return null;
  if (typeof on === 'boolean') setBridgeAutostart(on);
  notifyBridgeWindow();
  return bridgeAutostartState();
});
ipcMain.handle('bridge-win:exit-mode', (e) => (fromBridgeWin(e) ? exitBridgeMode() : { ok: false }));
// Adres ve parolayı kopyala: yalnız kısa metin
ipcMain.handle('bridge-win:copy', async (e, text) => {
  if (!fromBridgeWin(e) || typeof text !== 'string' || text.length > 300) return false;
  try {
    await require('electron').clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
});
/* Paneldeki "Yalnız Ses Köprüsü" anahtarı (#822): değişince "şimdi yeniden
   başlatılsın mı" sorulur; evetse ayar diske yazılır, doğrulanır, uygulama
   yeni kipte açılır. Köprü kipine geçerken `--bridge` bayrakları atılmaz
   (zaten yok); çıkarken atılır. */
ipcMain.handle('bridge:relaunch', async () => {
  if (!currentConfig) return { ok: false };
  const on = audioBridge.normalize(currentConfig.bridge).only;
  if (BRIDGE_OWN_PROFILE) return { ok: false, error: 'own-profile' };
  if (!persistBridgeOnly(on)) { await settingsNotSavedBox(adminWin && !adminWin.isDestroyed() ? adminWin : undefined); return { ok: false, error: 'save' }; }
  if (!on && bridgeAutostartState().on) setBridgeAutostart(false);
  return { ok: relaunchApp(!on) };
});
/* Paneldeki "Ses Köprüsünü Ayrı Aç" (#822): `--bridge` ile ayrı bir kopya
   (kendi klasörü) başlatır; bu uygulama açık kalır. Kurulu sürüm Dynamic
   Lighting için uygulama kimliğiyle çalışıyor ve Windows o süreçte görev
   çubuğu görevini hiçbir yere yazmıyor (ölçüldü: setUserTasks true dönüyor,
   atlama listesi boş); Başlat menüsü kısayolu ve bu düğme kalıyor. Köprü
   zaten açıksa tek kopya kilidi onu öne getirir. Hata ayıklama portları
   taşınmaz (çakışırdı). Taşınabilirde köprü taşınabilir exe'den açılır;
   kabuk, klasördeki exe çalışırken klasörü silmez (prepare-portable-stub). */
ipcMain.handle('bridge:open-separate', () => {
  if (BRIDGE_ONLY || AUTOMATION_RUN) return { ok: false };
  const args = process.argv.slice(1).filter((a) => !BRIDGE_ARGS.includes(a) && !/^--(inspect|remote-debugging-port)/.test(a)).concat('--bridge');
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.env.APPIMAGE || process.execPath;
  try {
    const c = require('child_process').spawn(exe, args, { detached: true, stdio: 'ignore' });
    c.unref();
    return { ok: true };
  } catch (e) { return { ok: false, error: (e && e.message) || '' }; }
});
/* Uygulama başına yakalama bu sistemde yoksa (eski Windows/macOS, izin
   yok, Linux'ta pactl/parec yok) seçili uygulama yerine aygıt yakalanır;
   pencere nedenini gösterir. Denetim pahalı olabilir (macOS izin
   yardımcısı): 30 sn önbellek. */
let appAvailCache = null;
function appAvailability() {
  if (appAvailCache && Date.now() - appAvailCache.at < 30000) return appAvailCache.value;
  let v;
  try { v = appCapture.availability(); } catch (err) { v = { available: false, code: 'ERROR', message: (err && err.message) || '' }; }
  appAvailCache = { at: Date.now(), value: v };
  return v;
}

/* Yakalama yardımcısı beklenmedik biçimde kapanınca yeniden kurulur:
   1, 2, 5, 10 sn arayla, istek sürdükçe. Kaynak listesi değişmediği için
   syncCapture bunu fark etmiyordu; ses kalıcı olarak kesiliyordu (#695). */
const CAPTURE_RETRY_MS = [1000, 2000, 5000, 10000];
let captureRetry = 0;
let captureRetryTimer = null;
/* Bekleme, yakalama bir süre ayakta kaldıktan sonra sıfırlanır. 'started'
   gelir gelmez sıfırlamak, sürekli düşüp kalkan bir aygıtı ~4 sn'de bir
   (bekçi 3 sn + 1 sn) yeniden kurduruyordu; bekleme hiç uzamıyordu. */
const CAPTURE_STABLE_MS = 15000;
let captureStableTimer = null;
function armCaptureStable() {
  disarmCaptureStable();
  captureStableTimer = setTimeout(() => { captureStableTimer = null; captureRetry = 0; }, CAPTURE_STABLE_MS);
  if (captureStableTimer.unref) captureStableTimer.unref();
}
function disarmCaptureStable() {
  if (captureStableTimer) { clearTimeout(captureStableTimer); captureStableTimer = null; }
}
function scheduleCaptureRestart() {
  lastCaptureSource = null;
  if (captureRetryTimer) return;
  const wait = CAPTURE_RETRY_MS[Math.min(captureRetry, CAPTURE_RETRY_MS.length - 1)];
  captureRetry += 1;
  captureRetryTimer = setTimeout(() => {
    captureRetryTimer = null;
    if (captureWanted()) syncCapture();
  }, wait);
  if (captureRetryTimer.unref) captureRetryTimer.unref();
}

// Yakalamayı istenen duruma getir (talep eden yoksa durdur, kaynak değiştiyse
// yeniden başlat).
function syncCapture() {
  const current = Array.isArray(lastCaptureSource) ? lastCaptureSource : null;
  if (!captureWanted()) {
    setDemoAudio(false);
    // Zaten durmuşsa dokunma (yapılandırma her değiştiğinde çağrıldığı için)
    if (current) {
      if (current.some((x) => x !== 'demo')) nativeAudio.stopCapture();
      lastCaptureSource = null;
    }
    return;
  }
  const wanted = configuredSources();
  // Kendi sesini hariç tutma planı değiştiyse de (zaman çizelgesine ilk ses eklendi) yeniden kur
  const selfNow = selfExclusionPlan(wanted.filter((x) => x !== 'demo')).applied;
  if (current && JSON.stringify(current) === JSON.stringify(wanted) && lastCapturePcm === bridgePcmWanted() && lastCaptureHold === bridgePcmHold() && lastCaptureSelf === selfNow) return;
  startVisualizerCapture();
}

// displayId verilirse yalnızca o ekrandakini, verilmezse hepsini kapatır
// ----------------------------------------------------------------------------
// Kaza koruması
//
// Açıkken görselleştirme penceresi beklenmedik biçimde kapanırsa (çökme,
// Alt+F4, sürücü sıfırlaması) anında geri açılır. Varsayılan KAPALI: canlı
// kullanımda istenen davranış budur, ama masaüstünde denerken pencereyi
// kapatamamak sinir bozucu olurdu.
//
// İki ayrı anahtar var; ikincisi yalnızca birincisi açıkken anlamlı:
//   power.protect          -> kapanan pencere geri açılır
//   power.protectNoEscape  -> ESC artık kapatmaz
// ----------------------------------------------------------------------------

/* closeVisualizer() ile işaretlenen kapanışlar kasıtlıdır ve kurtarılmaz. */
const intentionalCloses = new Set();

/* Ekran başına son kurtarma zamanları. Çöküp duran bir pencereyi sonsuza
   kadar geri açmak makineyi kilitler; bu yüzden pencerenin sürekli ölmesi
   durumunda vazgeçilir ve panele bildirilir. */
const recoveryTimes = new Map();
const RECOVERY_WINDOW_MS = 10000;
const RECOVERY_MAX = 4;
let quitting = false;

function protectionOn() {
  return !!(currentConfig && currentConfig.power && currentConfig.power.protect);
}

/* ESC yalnızca koruma AÇIKKEN ve kilit ayrıca istendiğinde devre dışı kalır.
   Koruma kapalıyken bu ayarın tek başına bir etkisi yoktur: aksi halde
   kullanıcı korumayı kapatıp ESC’in neden çalışmadığını anlayamazdı. */
function escapeLocked() {
  return protectionOn() && !!currentConfig.power.protectNoEscape;
}

function recoverVisualizer(displayId) {
  if (!protectionOn() || quitting) return;

  const now = Date.now();
  const hits = (recoveryTimes.get(displayId) || []).filter((t) => now - t < RECOVERY_WINDOW_MS);
  if (hits.length >= RECOVERY_MAX) {
    // Pencere açılır açılmaz yeniden ölüyor. Döngüyü kır ve kullanıcıya söyle.
    recoveryTimes.delete(displayId);
    notifyAdmin('protection-gave-up', displayId);
    return;
  }
  hits.push(now);
  recoveryTimes.set(displayId, hits);

  setTimeout(() => {
    if (!protectionOn() || quitting) return;
    if (visualizerWins.has(displayId)) {
      notifyVisualizerStatus();
      return;
    }
    // Ekran fişten çekilmiş olabilir; olmayan ekrana pencere açmaya çalışma.
    const display = screen.getAllDisplays().find((d) => d.id === displayId);
    if (!display) {
      notifyVisualizerStatus();
      return;
    }
    try {
      createVisualizerWindow(display);
      notifyVisualizerStatus();
      notifyAdmin('protection-recovered', displayId);
    } catch (e) {
      console.error('[koruma] pencere geri açılamadı:', e && e.message);
      notifyVisualizerStatus();
    }
  }, 200);
}

/* Panelden, uzaktan kumandadan ya da ESC’ten gelen KASITLI kapatma.
   Kaza koruması yalnızca işaretlenmemiş kapanışları geri açar; aksi halde
   arayüzdeki "Kapat" düğmesi işe yaramaz hale gelirdi. */
function closeVisualizer(displayId) {
  if (displayId != null) {
    const id = Number(displayId);
    const win = visualizerWins.get(id);
    if (win && !win.isDestroyed()) {
      intentionalCloses.add(id);
      win.close();
    }
    return;
  }
  for (const [id, win] of Array.from(visualizerWins)) {
    if (win && !win.isDestroyed()) {
      intentionalCloses.add(id);
      win.close();
    }
  }
  /* Paneldeki Kapat, yüzen pencereyi de kapatır: yalnız PiP açıkken
     düğme aktif oluyor ama ekran penceresi olmadığı için hiçbir şey
     olmuyordu. */
  closeFloatingWindow();
}

/* Kullanıcıya GÖRÜNMEYEN yardımcı pencereleri kapatır.

   Neden gerekli: Electron'un 'window-all-closed' olayı gizli pencereleri de
   sayar. show:false olan tek bir pencere ayakta kaldığı sürece olay hiç
   tetiklenmez, dolayısıyla app.quit() çağrılmaz, before-quit temizliği
   çalışmaz ve uygulama görünür hiçbir penceresi olmadan arka planda yaşamaya
   devam eder; kullanıcının onu Görev Yöneticisi'nden sonlandırması gerekir.
   Ampirik olarak doğrulandı: gizli pencere yokken olay tetikleniyor, tek bir
   gizli pencere varken tetiklenmiyor.

   İki gizli pencere var:
   - Spout/Syphon paylaşımı: ayar kayıtlıysa AÇILIŞTA oluşuyor (syncTextureShare),
     yani kullanıcı hiçbir şey yapmadan tuzak kurulmuş oluyor. v3.1.3'te
     bildirilen "kapattım ama arka planda açık kalıyor" hatasının nedeni buydu.
   - Dışa aktarma render penceresi: normalde finalizeExport() yok eder, ama
     dışa aktarma sürerken panel kapatılırsa geride kalır ve aynı sonucu verir.
   - MilkDrop küçük resim penceresi (#575): boşta kalınca kendisi kapanıyor,
     ama panel çizim sürerken kapatılırsa ayakta kalırdı.

   Panel kapandığında gösteri biter — closeVisualizer() de aynı yerde çağrılıyor —
   bu yüzden bunların ayakta kalması için bir sebep yok. */
function closeHelperWindows() {
  stopVirtualCamera(); // önce: kamera açıkken textureShare.stop() ortak pencereyi kapatmaz
  textureShare.stop().catch(() => {});
  stopMqtt().catch(() => {});
  /* Yarım kalan dışa aktarmayı düzgün sonlandırır: ffmpeg'i öldürür, pencereyi
     yok eder, yarım dosyayı siler. Dışa aktarma yoksa sessizce döner.
     Kaynaklardan ÖNCE: iş biterken kaynaklar yeniden eşitleniyor, sonra
     kapatılan merkez gizli web sayfalarını yeniden açmasın. */
  finalizeExport('cancelled');
  // Web katmanının görünmez sayfaları ve etkileşim pencereleri (layer-sources.js)
  if (layerSources) layerSources.shutdown();
  closeThumbWin();
  closeModeThumbWin();
  closeBridgePlayer();
  audioCable.close();
  // Köprü kipinde durum penceresi köprünün kendisidir; panel kapanınca kalır
  if (!BRIDGE_ONLY) closeBridgeWin();
}

// ----------------------------------------------------------------------------
// "Her zaman üstte" — görselleştirme penceresi
//
// setAlwaysOnTop tek başına yetmiyor: tam ekran başka bir uygulama öne
// çıktığında Windows pencereyi arkaya alabiliyor. Bu yüzden pencere odağı
// kaybettiğinde ve düzenli aralıklarla en üst seviye yeniden uygulanır.
// ----------------------------------------------------------------------------
let onTopTimer = null;

function wantsAlwaysOnTop() {
  return !!(currentConfig && currentConfig.power && currentConfig.power.alwaysOnTop);
}

/* Her zaman üstte VEYA şeffaf coverTaskbar: görev çubuğunun üstünde kal. */
function wantsRaiseAboveShell() {
  return wantsAlwaysOnTop() || wantsCoverTaskbar();
}

function raiseVisualizer() {
  for (const win of openWindows()) {
    if (win === floatingWin) continue;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true);
    win.moveTop();
  }
  /* Yüzen pencere kendi alwaysOnTop'unu korur. */
  if (floatingIsOpen()) {
    try {
      floatingWin.setAlwaysOnTop(true, 'screen-saver');
      floatingWin.setVisibleOnAllWorkspaces(true);
    } catch { /* yok */ }
  }
}

function applyAlwaysOnTop() {
  if (onTopTimer) {
    clearInterval(onTopTimer);
    onTopTimer = null;
  }
  if (!anyVisualizerOpen()) return;

  if (!wantsRaiseAboveShell()) {
    for (const win of openWindows()) {
      if (win === floatingWin) continue;
      win.setAlwaysOnTop(false);
      win.setVisibleOnAllWorkspaces(false);
    }
    return;
  }
  raiseVisualizer();
  // Başka bir uygulama araya girerse geri al
  onTopTimer = setInterval(() => {
    if (!anyVisualizerOpen()) {
      clearInterval(onTopTimer);
      onTopTimer = null;
      return;
    }
    if (!wantsRaiseAboveShell()) return;
    const needsRaise = openWindows().some((w) => w !== floatingWin && !w.isAlwaysOnTop());
    if (needsRaise) raiseVisualizer();
    else for (const win of openWindows()) {
      if (win === floatingWin) continue;
      win.moveTop();
    }
  }, 1200);
}

function notifyAdmin(channel, payload) {
  // Çizim süreci gitmiş panele gönderim Electron'da "Render frame was disposed" kaydı bırakıyor (#1335)
  if (adminWin && !adminWin.isDestroyed() && !adminWin.webContents.isCrashed()) {
    adminWin.webContents.send(channel, payload);
  }
  // Dışa aktarmanın ilerlemesi telefona da (PC bağlantısı B6; saniyede en çok bir kez, aşama değişince hemen)
  if (channel === 'export-progress' && typeof linkExportNote === 'function') linkExportNote(payload);
  // Güncelleme durumu telefonlara da (salt okunur; kurulum PC'de)
  if (channel === 'updates:status' && typeof linkUpdateNote === 'function') linkUpdateNote();
  // Bitiş ayrı kanalda: telefon da bitti/olmadı/iptal görsün (yol değil, yalnız dosya adı)
  if (channel === 'export-done' && typeof linkExportNote === 'function') {
    const d = payload || {};
    linkExportNote({ phase: String(d.status || 'done'), file: d.output ? path.basename(String(d.output)) : '', error: d.status === 'error' ? String(d.message || '').slice(0, 120) : '' });
  }
}

// ----------------------------------------------------------------------------
// Güncelleme denetimi (#640) — karar src/main/updater.js'te
//
// Otomatik denetim YALNIZ paketlenmiş, gerçek kullanımda: geliştirme kopyası,
// öz test ve ekran görüntüsü aracı hiç ağa çıkmıyor (yalıtılmış profille
// koşan yoklamalar GitHub'ın saatlik sınırını yer, öz testin kullanıcı verisi
// sağlaması bozulurdu). "Şimdi denetle" her yerde çalışır.
// "Bu sürümü atla" ayar dosyasına değil ayrı bir dosyaya yazılıyor: ayar
// dosyası kullanıcının, bekçisi (settings-guard) dış değişikliği sorun sayar.
// ----------------------------------------------------------------------------
const updater = require('./updater');
const UPDATE_STATE_PATH = path.join(app.getPath('userData'), 'update-state.json');
const UPDATE_KIND = updater.installKind(process.platform, process.env, app.isPackaged);
const UPDATE_AUTO = app.isPackaged && !SMOKE && !SHOTS;
const UPDATE_EVERY = 6 * 3600 * 1000;
let updateState = { status: 'idle', current: app.getVersion(), kind: UPDATE_KIND };
let updateTimer = null;

function readUpdateStore() {
  try {
    return JSON.parse(fs.readFileSync(UPDATE_STATE_PATH, 'utf8')) || {};
  } catch (e) {
    return {};
  }
}
function writeUpdateStore(patch) {
  if (!UPDATE_AUTO) return;
  try {
    fs.writeFileSync(UPDATE_STATE_PATH, JSON.stringify(Object.assign(readUpdateStore(), patch)));
  } catch (e) {
    /* yazılamazsa atlama yalnız bu oturumda geçerli */
  }
}

function updateMode() {
  const m = currentConfig && currentConfig.updates && currentConfig.updates.mode;
  return m === 'off' || m === 'auto' ? m : 'notify';
}

async function fetchJsonHttps(url, headers) {
  if (!/^https:\/\//.test(url)) throw new Error('https required');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await net.fetch(url, { headers, signal: ctl.signal });
    if (!res.ok) {
      let body = '';
      try { body = await res.text(); } catch (e) { body = ''; }
      const limited = updater.rateLimitError(res.status, res.headers, body);
      if (limited) throw new Error(limited);
      throw new Error('HTTP ' + res.status);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function runUpdateCheck(manual) {
  // Denetim sürerken, indirirken ya da kurulum hazırken durumu ezme
  if (['checking', 'downloading', 'ready', 'installed'].indexOf(updateState.status) >= 0) return updateState;
  const previous = updateState;
  updateState = Object.assign({}, previous, { status: 'checking', checkError: '' });
  notifyAdmin('updates:status', updateState);
  const store = readUpdateStore();
  const res = await updater.check({
    current: app.getVersion(),
    kind: UPDATE_KIND,
    arch: process.arch,
    skipVersion: manual ? '' : store.skipVersion,
    fetchJson: fetchJsonHttps,
  });
  updateState = updater.applyCheckResult(previous, res, { manual: !!manual, auto: UPDATE_AUTO, mode: updateMode() });
  notifyAdmin('updates:status', updateState);
  // Başarısız yeniden denetim, duran "yeni sürüm" haberini indirmenin bahanesi yapmasın
  if (!(updateState.status === 'available' && updateState.checkError)) autoUpdateAfterCheck(updateState);
  return updateState;
}

function scheduleUpdateChecks() {
  if (!UPDATE_AUTO) return;
  if (updateTimer) clearInterval(updateTimer);
  const tick = () => {
    if (updateMode() !== 'off') runUpdateCheck(false).catch(() => {});
  };
  setTimeout(tick, 20000);
  updateTimer = setInterval(tick, UPDATE_EVERY);
}

/* Hakkında sayfası (src/main/about-info.js): sürüm, derleme, bu makinedeki veri yolları.
   Klasör açma yalnız listedeki anahtarlarla; panel yol göndermez. */
const aboutOpts = () => ({ kind: UPDATE_KIND, presetsDir: presetsStore.dir(), osRelease: require('os').release() });
ipcMain.handle('about:info', (e) => (fromAdmin(e) ? aboutInfo.info(app, aboutOpts()) : null));
ipcMain.handle('about:reveal', (e, key) => {
  if (!fromAdmin(e)) return false;
  const t = aboutInfo.revealTarget(aboutInfo.paths(app, aboutOpts()), String(key || ''), (p) => fs.existsSync(p));
  if (!t) return false;
  if (t.file) shell.showItemInFolder(t.path);
  else shell.openPath(t.path);
  return true;
});
/* Gecikme testi oturumu. on=true: yakalama `sources` aygıtına alınır (zaten
   açıksa kaynak değişir) ve kendi sesini hariç tutma kalkar; on=false: her
   şey ayardaki haline döner. Yakalama gerçekten yeniden kurulduysa `ready`
   yenisinin 'started' dediğini söyler: test ilk tıktan önce bunu bekler,
   yeniden kurma süresi ölçüme karışmaz. */
ipcMain.handle('latency:stream-info', (e) => (fromAdmin(e) ? Object.values(latencyStreamInfo) : []));
ipcMain.handle('latency:session', async (e, on, sources) => {
  if (!fromAdmin(e)) return { ok: false, restarted: false, ready: false };
  if (!on) {
    latencySession.release();
    return { ok: true, restarted: false, ready: true };
  }
  const beforeSrc = JSON.stringify(lastCaptureSource);
  const beforeSelf = lastCaptureSelf;
  if (!latencySession.acquire(sources)) return { ok: false, restarted: false, ready: false };
  const restarted = JSON.stringify(lastCaptureSource) !== beforeSrc || lastCaptureSelf !== beforeSelf;
  const ready = restarted ? await waitCaptureStarted(8000) : true;
  return { ok: true, restarted, ready };
});
/* Pano ana süreçte. Kum havuzundaki preload'da clipboard modülü yok; Electron 44
   writeText söz döndürür, bitmeden başarı sayılmaz. Yalnız panel. Sınır, hata
   raporu ve bölüm listesi için. */
ipcMain.handle('clipboard:write', async (e, text) => {
  if (!fromAdmin(e) || typeof text !== 'string' || text.length > 256000) return false;
  try {
    await require('electron').clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
});
ipcMain.handle('updates:state', () => Object.assign({}, updateState, { auto: UPDATE_AUTO, mode: updateMode() }));
ipcMain.handle('updates:check', () => runUpdateCheck(true));
ipcMain.handle('updates:skip', () => {
  if (updateState.latest) {
    writeUpdateStore({ skipVersion: updateState.latest });
    updateState = Object.assign({}, updateState, { skipped: true });
    notifyAdmin('updates:status', updateState);
  }
  return updateState;
});
/* Adres arayüzden ALINMIYOR: yalnız son denetimin döndürdüğü GitHub
   adreslerinden biri açılıyor (updater.parseRelease yalnız github.com'u
   kabul ediyor). */
ipcMain.handle('updates:open', (_e, which) => {
  const target = which === 'asset' && updateState.asset && updateState.asset.url
    ? updateState.asset.url
    : updateState.releaseUrl || updater.RELEASES_PAGE;
  if (/^https:\/\/github\.com\//.test(target)) shell.openExternal(target);
  return target;
});

/* 2. adım: indir, doğrula, kur (#640). Kurallar src/main/update-install.js'te:
   yalnız GitHub alan adları, boyut sınırı ve SHA-256 tutmadan hiçbir şey
   çalışmıyor ya da yerine konmuyor. Yalnız Windows kurulumu ve AppImage
   uygulamanın içinden kurulabiliyor; geliştirme kopyası hiç indirmiyor. */
const updateInstall = require('./update-install');
let updateReadyFile = null; // indirilip doğrulanmış Windows kurulum dosyası
let updateBusy = false;

/* İndirme, denetimle aynı Chromium yığınından gider; sistem vekili (proxy)
   böylece indirmeye de uygulanır. Node https.get vekili kullanmaz, istek
   orada takılıyordu. Yönlendirme burada izlenmez: indirme kodu adresi
   izinli GitHub alan adlarına karşı denetler. 30 sn veri gelmezse kesilir.
   Kimlik soran vekil yanıtlanmazsa istek sonsuza kadar bekler; boş kimlik
   isteği hatayla bitirir. */
function updateRequest(url) {
  return new Promise((resolve, reject) => {
    let req;
    try {
      // Kimlik ve çerez yok: yalnız dosyanın kendisi. manual:
      // yönlendirmeyi indirme kodu, izinli alan adından sonra izler.
      // identity: Chromium gövdeyi açarsa GitHub SHA-256'ı tutmaz.
      req = net.request({
        method: 'GET',
        url,
        redirect: 'manual',
        credentials: 'omit',
      });
    } catch (e) {
      reject(e);
      return;
    }
    req.setHeader('User-Agent', 'CAYADEV-Visualizer/' + app.getVersion());
    req.setHeader('Accept', 'application/octet-stream');
    req.setHeader('Accept-Encoding', 'identity');
    let settled = false;
    let idle = null;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      if (idle) clearTimeout(idle);
      reject(err instanceof Error ? err : new Error(String((err && err.message) || err || 'download failed')));
    };
    const arm = (kill) => {
      if (idle) clearTimeout(idle);
      idle = setTimeout(kill, 30000);
    };
    arm(() => {
      try { req.abort(); } catch (e) { /* iptal */ }
      fail(new Error('timeout'));
    });
    req.on('login', (_auth, callback) => {
      fail(new Error('proxy authentication required'));
      try { callback('', ''); } catch (e) { /* vekil kimliği yok */ }
    });
    req.on('redirect', (statusCode, _method, redirectUrl) => {
      if (settled) return;
      settled = true;
      if (idle) clearTimeout(idle);
      resolve({
        status: statusCode,
        headers: { location: redirectUrl },
        body: { resume() {}, destroy() {} },
      });
    });
    req.on('response', (res) => {
      if (settled) return;
      settled = true;
      const bump = () => arm(() => {
        try { res.destroy(new Error('timeout')); } catch (e) { /* akış kapandı */ }
      });
      bump();
      res.on('data', bump);
      res.on('end', () => { if (idle) clearTimeout(idle); });
      res.on('error', () => { if (idle) clearTimeout(idle); });
      const headers = {};
      const raw = res.headers || {};
      Object.keys(raw).forEach((k) => {
        const v = raw[k];
        headers[String(k).toLowerCase()] = Array.isArray(v) ? v[0] : v;
      });
      resolve({ status: res.statusCode, headers, body: res });
    });
    req.on('error', fail);
    req.end();
  });
}

async function downloadUpdate() {
  const s = updateState;
  if (!app.isPackaged) throw new Error('development copy: download is disabled');
  if (updateBusy) return updateState;
  if (s.status !== 'available' || !s.installable || !s.asset) throw new Error('not installable here');
  const fsp = fs.promises;
  const fsx = { createWriteStream: (p) => fs.createWriteStream(p), rename: fsp.rename, unlink: fsp.unlink, chmod: fsp.chmod };
  let dest;
  const target = process.env.APPIMAGE;
  if (UPDATE_KIND === 'appimage') {
    // Klasöre yazılamıyorsa (ör. /opt) yerinde değiştirilemez: yalnız haber ver
    try {
      fs.accessSync(path.dirname(target), fs.constants.W_OK);
    } catch (e) {
      throw new Error('the AppImage folder is not writable');
    }
    dest = updateInstall.appImageTemp(target, s.asset.name);
  } else {
    const dir = path.join(app.getPath('temp'), 'cayadev-update');
    fs.mkdirSync(dir, { recursive: true });
    dest = path.join(dir, path.basename(s.asset.name));
  }
  updateBusy = true;
  let last = 0;
  const post = (patch) => {
    updateState = Object.assign({}, updateState, patch);
    notifyAdmin('updates:status', updateState);
  };
  post({ status: 'downloading', progress: 0, downloadError: '' });
  try {
    await updateInstall.download({
      url: s.asset.url, size: s.asset.size, digest: s.asset.digest, dest,
      request: updateRequest, fsx,
      onProgress: (p) => {
        const now = Date.now();
        if (now - last > 250 || p >= 1) { last = now; post({ progress: p }); }
      },
    });
    if (UPDATE_KIND === 'appimage') {
      await updateInstall.replaceAppImage(dest, target, fsx);
      post({ status: 'installed', progress: 1 });
    } else {
      updateReadyFile = dest;
      post({ status: 'ready', progress: 1 });
    }
  } catch (e) {
    post({ status: 'available', downloadError: String((e && e.message) || e) });
    throw e;
  } finally {
    updateBusy = false;
  }
  return updateState;
}

ipcMain.handle('updates:download', () => downloadUpdate().catch((e) => Object.assign({}, updateState, { downloadError: String((e && e.message) || e) })));
// Kullanıcı istedi: kaza korumasını geçip çık; kurulum ya da yeni AppImage başlar
ipcMain.handle('updates:install', () => installUpdateNow());
// Kurucuyu başlatmanın tek yolu: yönetici izni burada isteniyor (#926)
function startUpdateInstaller(silent) {
  return updateInstall.startInstaller({
    file: updateReadyFile,
    silent,
    spawn: require('child_process').spawn,
    elevate: path.join(process.resourcesPath, 'elevate.exe'),
    exists: fs.existsSync,
    openPath: (f) => shell.openPath(f),
  }).catch((e) => ({ ok: false, error: String((e && e.message) || e) }));
}
function installUpdateNow() {
  if (UPDATE_KIND === 'nsis' && updateReadyFile && fs.existsSync(updateReadyFile)) {
    // Kurucu gerçekten doğmadan çıkma: dosya silinmiş ya da izin yoksa
    // kullanıcı hatayı görsün, indirilen dosya yerinde kalsın.
    return startUpdateInstaller(false).then((r) => {
      updateState = Object.assign({}, updateState, { installError: r.ok ? '' : r.error });
      notifyAdmin('updates:status', updateState);
      if (!r.ok) return r;
      updateReadyFile = null;
      forceQuitApp = true;
      setTimeout(() => app.quit(), 200);
      return { ok: true };
    });
  }
  if (UPDATE_KIND === 'appimage' && updateState.status === 'installed' && process.env.APPIMAGE) {
    // process.execPath eski imajın içinde; yeniden açılış yeni dosyadan
    app.relaunch({ execPath: process.env.APPIMAGE, args: process.argv.slice(1) });
    forceQuitApp = true;
    app.quit();
    return { ok: true };
  }
  return { ok: false, error: 'No downloaded update is ready to install.' };
}

/* Otomatik kip: yeni sürüm kurulabiliyorsa kendiliğinden indirilir; Windows'ta
   uygulama kapanırken sessiz kurulur (tüm kullanıcılar için kurulumda Windows
   yine izin ister). AppImage indirilir indirilmez yerine konur. */
function autoUpdateAfterCheck(res) {
  if (!UPDATE_AUTO || updateMode() !== 'auto') return;
  if (res.status === 'available' && res.installable && !res.skipped) downloadUpdate().catch(() => {});
}
/* Otomatik kipte sessiz kurulum kapanırken. Kurucu doğmadan çıkılırsa
   kullanıcı hata görmeden güncelleme kayboluyordu. before-quit çıkışı
   kurucu spawn olana kadar tutar; hata kutusundan sonra kapanır. */
let silentInstallClaimed = false;
function silentInstallPending() {
  return !!(UPDATE_AUTO && updateMode() === 'auto' && UPDATE_KIND === 'nsis'
    && updateReadyFile && fs.existsSync(updateReadyFile));
}
function armSilentInstall(e) {
  if (silentInstallClaimed || !silentInstallPending()) return false;
  e.preventDefault();
  silentInstallClaimed = true;
  startUpdateInstaller(true).then((r) => {
    if (r && r.ok) updateReadyFile = null;
    else {
      try {
        dialog.showErrorBox(
          trUi('Güncelleme', 'Update'),
          trUi(
            'Kurulum başlatılamadı. Uygulama kapanıyor; bir sonraki açılışta güncelleme yeniden indirilecek.',
            'The installer could not be started. The app is closing; the update will be downloaded again next time it opens.'
          )
        );
      } catch (box) { /* kutu yok */ }
    }
    forceQuitApp = true;
    app.quit();
  });
  return true;
}

// ----------------------------------------------------------------------------
// IPC
// ----------------------------------------------------------------------------
ipcMain.handle('get-displays', () => getDisplayList());

// Tüm ses aygıtları (çıkış + giriş/mikrofon) ve ayrıntılı tanılama
ipcMain.handle('get-output-devices', () => nativeAudio.listDevices());

/* Uygulama başına ses yakalama. Liste ANLIK: hangi uygulamanın ses oturumu
   olduğu sürekli değişiyor, o yüzden önbelleğe alınmıyor. */
ipcMain.handle('app-audio:list', () => {
  try { return appCapture.list(); } catch (_) { return []; }
});
ipcMain.handle('app-audio:status', () => {
  try { return appCapture.availability(); } catch (e) {
    return { available: false, code: 'ERROR', message: (e && e.message) || String(e) };
  }
});

/* Seçicideki canlı ölçerler (#516). Panel seçiciyi gösterdiği sürece
   abone; ayrıca pencere küçültülmüş ya da gizliyse akış durur. Panelde
   backgroundThrottling kapalı; document.hidden'a tek başına güvenmemek
   için pencere durumu burada ayrıca denetleniyor. (Ölçüldü: başka
   pencerelerin tamamen örttüğü panelde document.hidden yine true oluyor
   ve panel aboneliği bırakıyor.) */
let adminWantsAppMeters = false;
const appMeters = appCapture.createMeterStream({
  send: (payload) => {
    notifyAdmin('app-audio-levels', payload);
    if (bridgeWin && !bridgeWin.isDestroyed()) bridgeWin.webContents.send('bridge-win:app-levels', payload);
  },
});
function syncAppMeters() {
  const win = adminWin && !adminWin.isDestroyed() ? adminWin : null;
  const visible = !!win && win.isVisible() && !win.isMinimized();
  // Köprü kipinin durum penceresi de aynı seçiciyi gösteriyor (#813)
  const bw = typeof bridgeWinVisible === 'function' && bridgeWinVisible() && bridgeWinWantsAppMeters;
  appMeters.setWanted(!quitting && ((adminWantsAppMeters && visible) || bw));
}
ipcMain.on('app-audio:meters', (e, on) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  adminWantsAppMeters = !!on;
  syncAppMeters();
});
/* macOS: izin penceresi yalnızca ilk istekte çıkıyor. Kullanıcı daha önce
   reddettiyse macOS bir daha sormuyor; o zaman ilgili ayar sayfası açılıyor,
   yoksa düğme hiçbir şey yapmıyormuş gibi görünürdü. İlk basışta yalnız
   sistemin kendi penceresi açılıyor (iki pencere üst üste çıkmasın); hâlâ
   izin yoksa sonraki basışlar ayar sayfasını açıyor. */
let appAudioPermissionAsked = false;
ipcMain.handle('app-audio:request-permission', () => requestAppAudioPermission());
// Panel ve ses köprüsünün durum penceresi aynı yoldan ister (#813)
function requestAppAudioPermission() {
  if (process.platform !== 'darwin') return { permission: true, openedSettings: false };
  let r = { permission: false };
  try { r = appCapture.requestPermission(); } catch (_) { /* yardımcı yok */ }
  const firstAsk = !appAudioPermissionAsked;
  appAudioPermissionAsked = true;
  let openedSettings = false;
  if (!r.permission && !firstAsk) {
    shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture')
      .catch(() => {});
    openedSettings = true;
  }
  /* İzin şimdi verildiyse önbellekteki "izin yok" 30 sn beklemesin: tüm
     sistem sesi planı (#1283) yedek aygıttan yerel yakalamaya geçsin. */
  appAvailCache = null;
  if (r.permission && captureWanted()) syncCapture();
  return { permission: !!r.permission, openedSettings };
}
ipcMain.handle('diagnose-audio', () => nativeAudio.diagnoseAudio());

function runProcess(executable, args, timeoutMs = 10 * 60 * 1000) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let child;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    try {
      child = spawn(executable, args, { windowsHide: false });
    } catch (error) {
      return resolve({ ok: false, code: null, stdout, stderr, error: error.message });
    }
    const timer = setTimeout(() => {
      try { child.kill(); } catch {}
      finish({ ok: false, code: null, stdout, stderr, error: 'INSTALL_TIMEOUT' });
    }, timeoutMs);
    child.stdout?.on('data', (data) => { stdout += data.toString(); });
    child.stderr?.on('data', (data) => { stderr += data.toString(); });
    child.on('error', (error) => finish({ ok: false, code: null, stdout, stderr, error: error.message }));
    child.on('close', (code) => finish({ ok: code === 0, code, stdout, stderr, error: code === 0 ? null : `EXIT_${code}` }));
  });
}

/* REHBERLİ SES ONARIMI (#1285).

   Ana süreç yalnız ölçer, yakalamayı yeniden kurar ve kaydı tutar; karar
   src/shared/audio-repair.js'te. Kaynak listesini (audio.sources) panel
   değiştirir: yapılandırmanın sahibi o, buradan yazılan değer panelin bir
   sonraki gönderiminde ezilirdi. Otomasyon (MCP) aynı değişikliği kendi
   withConfig yolundan yapar. */
let repairSession = null;
function repairSessionNow(fresh) {
  if (fresh || !repairSession) repairSession = audioRepair.createSession({ platform: process.platform });
  return repairSession;
}

async function gatherRepairFacts(opts) {
  const o = opts || {};
  const diagnostic = await nativeAudio.diagnoseAudio();
  const audio = currentConfig && currentConfig.audio;
  let sources = ['default'];
  if (audio && Array.isArray(audio.sources)) sources = audio.sources;
  else if (audio && audio.source) sources = [audio.source];
  const facts = {
    platform: process.platform,
    packaged: app.isPackaged,
    diagnostic,
    sources,
    inputVia: bridge.input && bridge.input.useBridge ? 'bridge' : (phoneAudio.input && phoneAudio.input.useBridge ? 'phone' : ''),
    signal: Array.isArray(lastCaptureSource) && lastCaptureSource.some((x) => x !== 'demo') ? repairSignal.state(Date.now()) : { capturing: false, silentMs: null },
    expecting: o.expecting !== false,
    wantMic: o.wantMic === true,
    capture: { restarts: captureRetry, status: lastCaptureStatus ? lastCaptureStatus.type : '' },
  };
  /* macOS'ta bu, izni yardımcıyı eşzamanlı çalıştırarak denetler; yalnız
     kullanıcı onarımı açıkça başlattığında çağrılıyor. */
  let av = null;
  try { av = appCapture.availability(); } catch (_) { av = null; }
  facts.appCapture = !!av && (!!av.available || !!av.canRequest);
  if (process.platform === 'darwin') {
    facts.mac = {
      permission: av && av.available ? true : (av && av.canRequest ? false : undefined),
      helper: !!appCapture.helperPath && !!appCapture.helperPath(),
      /* Yardımcının tüm sistem kipi (#1283): yardımcı var ve macOS yeterli
         (izin henüz verilmemiş olabilir; onu MAC_PERMISSION_OFF söylüyor).
         Yalnız bu yokken sanal aygıt önerilir. */
      nativeSystem: !!av && !!appCapture.helperPath && !!appCapture.helperPath() && (av.code === 'OK' || av.code === 'MAC_NO_PERMISSION'),
    };
  }
  if (process.platform === 'linux') {
    try { facts.linux = Object.assign({ defaultMonitor: undefined }, appCapture.linuxServers()); } catch (_) { facts.linux = {}; }
    const cur = linuxSink ? linuxSink.current() : null;
    if (cur) {
      facts.linux.setupCode = cur.code;
      facts.linux.monitor = cur.monitor;
      // Sunucunun monitörü ses modülünün listesinde görünüyor mu (#1284)
      const dev = cur.monitor ? require('../shared/linux-monitor.js').matchDevice(cur.monitor, diagnostic.devices || []) : null;
      facts.linux.defaultMonitor = dev ? dev.name : (cur.code === 'OK' || cur.code === 'MONITOR_MISSING' || cur.code === 'NO_DEFAULT_SINK' ? null : undefined);
    }
  }
  return facts;
}

async function repairAssess(opts, fresh) {
  const session = repairSessionNow(fresh);
  const facts = await gatherRepairFacts(opts);
  const assessment = audioRepair.assess(facts);
  session.assessed(assessment, facts);
  return { assessment, facts, session };
}

function restartCaptureForRepair() {
  if (Array.isArray(lastCaptureSource) && lastCaptureSource.some((x) => x !== 'demo')) nativeAudio.stopCapture();
  lastCaptureSource = null;
  captureRetry = 0;
  syncCapture();
}

/* Yalnız ana sürecin yapabildiği adımlar. Kaynak değişikliği ve seçici
   panelde; yardım metni zaten pencerede. */
async function runRepairAction(offer, opts) {
  const o = opts || {};
  const a = offer && offer.action ? offer.action : {};
  switch (a.type) {
    case 'restart':
      restartCaptureForRepair();
      return { result: 'ok' };
    case 'retry': {
      nativeAudio.resetNodeCache?.();
      const d = await nativeAudio.diagnoseAudio();
      if (d.ok) restartCaptureForRepair();
      return { result: d.ok ? 'ok' : 'failed', detail: d.ok ? '' : (d.error && d.error.code) || '' };
    }
    case 'request-permission': {
      if (o.automation) return { result: 'needs-user' };
      const r = requestAppAudioPermission();
      return { result: r.permission ? 'ok' : 'needs-user' };
    }
    case 'open-settings': {
      if (o.automation) return { result: 'needs-user' };
      const urls = {
        'win-sound': 'ms-settings:sound',
        'win-privacy': 'ms-settings:privacy-microphone',
        'mac-sound': 'x-apple.systempreferences:com.apple.preference.sound',
        'mac-microphone': 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
      };
      const url = urls[a.target];
      if (!url) return { result: 'skipped' };
      try { await shell.openExternal(url); } catch (_) { return { result: 'failed' }; }
      return { result: 'needs-user' };
    }
    case 'install-runtime': {
      // Son çare; pencere ayrıca onay aldı. Otomasyon kurulum başlatamaz.
      if (o.automation || process.platform !== 'win32') return { result: 'needs-user' };
      const install = await runProcess('winget.exe', [
        'install', '--id', 'OpenJS.NodeJS.LTS', '-e', '--silent',
        '--accept-source-agreements', '--accept-package-agreements',
      ]);
      if (!install.ok) {
        const wingetMissing = /ENOENT|not found/i.test(install.error || '');
        return { result: 'failed', detail: wingetMissing ? 'WINGET_NOT_FOUND' : 'NODE_INSTALL_FAILED ' + (install.error || install.code || '') };
      }
      nativeAudio.resetNodeCache?.();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const after = await nativeAudio.diagnoseAudio();
      if (after.ok) restartCaptureForRepair();
      return { result: after.ok ? 'ok' : 'failed' };
    }
    default:
      return { result: 'skipped' };
  }
}

function repairMeta() {
  return { version: app.getVersion(), arch: process.arch, osRelease: require('os').release(), packaged: app.isPackaged };
}

function fromAdmin(e) {
  return !!adminWin && !adminWin.isDestroyed() && e.sender === adminWin.webContents;
}

ipcMain.handle('audio-repair:assess', async (e, opts) => {
  if (!fromAdmin(e)) return null;
  const o = opts && typeof opts === 'object' ? opts : {};
  const { assessment, session } = await repairAssess({ wantMic: !!o.wantMic, expecting: o.expecting !== false }, !!o.fresh);
  return { assessment, steps: session.steps(), canUndo: session.canUndo() };
});

ipcMain.handle('audio-repair:run', async (e, id) => {
  if (!fromAdmin(e)) return null;
  const session = repairSessionNow(false);
  const offer = session.offerById(String(id || ''));
  if (!offer) return { result: 'skipped' };
  session.choice(offer.id, 'accepted');
  const r = await runRepairAction(offer);
  session.result(offer.id, r.result, r.detail);
  return Object.assign({ steps: session.steps(), canUndo: session.canUndo() }, r);
});

/* Panelin bildirdiği seçim ve kaynak değişiklikleri (kayıt ve geri alma). */
ipcMain.handle('audio-repair:note', (e, n) => {
  if (!fromAdmin(e) || !n || typeof n !== 'object') return null;
  const session = repairSessionNow(false);
  const id = String(n.offer || '').slice(0, 200);
  if (n.kind === 'choice' && ['accepted', 'declined', 'cancelled'].includes(n.choice)) session.choice(id, n.choice);
  else if (n.kind === 'result' && ['ok', 'failed', 'skipped', 'cancelled', 'needs-user'].includes(n.result)) session.result(id, n.result, typeof n.detail === 'string' ? n.detail.slice(0, 200) : '');
  else if (n.kind === 'sources' && Array.isArray(n.prev) && Array.isArray(n.next)) session.sourcesChanged(n.prev, n.next);
  return { steps: session.steps(), canUndo: session.canUndo() };
});

ipcMain.handle('audio-repair:undo', (e, current) => {
  if (!fromAdmin(e)) return null;
  const session = repairSessionNow(false);
  const prev = session.takeUndo(Array.isArray(current) ? current : []);
  return { sources: prev, steps: session.steps(), canUndo: session.canUndo() };
});

ipcMain.handle('audio-repair:log', async (e, mode) => {
  if (!fromAdmin(e)) return null;
  const text = repairSessionNow(false).exportText(repairMeta());
  if (mode === 'copy') {
    try {
      await require('electron').clipboard.writeText(text);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }
  if (mode === 'save') {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return dialog.showSaveDialog(adminWin, {
      defaultPath: path.join(app.getPath('documents'), 'soundvisualizer-audio-repair-' + stamp + '.txt'),
      filters: [{ name: 'Text', extensions: ['txt'] }],
    }).then((r) => {
      if (r.canceled || !r.filePath) return { ok: false, cancelled: true };
      fs.writeFileSync(r.filePath, text, 'utf8');
      return { ok: true };
    }).catch((err) => ({ ok: false, error: String((err && err.message) || err) }));
  }
  return { ok: true, text };
});

/* Otomasyon (MCP) yolu: aynı denetim, aynı karar. Sistem penceresi
   açmaz; izin ya da kullanıcı adımı gerekenler "needs-user" döner.
   apply verilirse yalnız izin gerektirmeyen bir öneri uygulanır. */
async function repairAudioForAutomation(args) {
  const a = args && typeof args === 'object' ? args : {};
  const { assessment, session } = await repairAssess({ wantMic: !!a.wantMic, expecting: a.expecting !== false }, false);
  const results = [];
  let applySources = null;
  let apply = typeof a.apply === 'string' && a.apply ? a.apply : '';
  // Eski davranış: sorun yoksa yakalamayı baştan kur
  if (!apply && assessment.state === 'healthy') apply = 'restart';
  if (apply) {
    const offer = session.offerById(apply);
    if (!offer) {
      results.push({ offer: apply, result: 'skipped', detail: 'unknown offer' });
    } else if (offer.needsGrant || offer.explicit) {
      session.choice(offer.id, 'accepted');
      session.result(offer.id, 'needs-user');
      results.push({ offer: offer.id, result: 'needs-user' });
    } else if (offer.action.type === 'switch-sources') {
      session.choice(offer.id, 'accepted');
      applySources = offer.action.sources.slice();
      results.push({ offer: offer.id, result: 'ok' });
    } else if (offer.action.type === 'open-picker' || offer.action.type === 'open-help') {
      session.result(offer.id, 'needs-user');
      results.push({ offer: offer.id, result: 'needs-user' });
    } else {
      session.choice(offer.id, 'accepted');
      const r = await runRepairAction(offer, { automation: true });
      session.result(offer.id, r.result, r.detail);
      results.push({ offer: offer.id, result: r.result, detail: r.detail || '' });
    }
  }
  return {
    ok: true,
    state: assessment.state,
    findings: assessment.findings,
    offers: assessment.offers.map((x) => ({ id: x.id, key: x.key, action: x.action.type, needsGrant: x.needsGrant || x.action.type === 'open-settings' || x.action.type === 'request-permission', explicit: x.explicit, mic: x.mic, detail: x.detail })),
    results,
    applySources,
  };
}

/* Karşılama ve tur (#1118) ne zaman hiç gösterilmez: otomasyon (öz test, README görüntüleri,
   tanılama), köprü kipi, gizli açılış. Ölçüm düzenekleri kendi settings.json'unu yazıyor, o
   yüzden zaten "var olan profil"; SV_NO_ONBOARDING=1 yine de kapatır. */
ipcMain.handle('onboarding-info', () => ({
  existing: ONBOARDING_EXISTING,
  automation: !!(AUTOMATION_RUN || BRIDGE_ONLY || BRIDGE_HIDDEN_FLAG || process.env.SV_NO_ONBOARDING === '1'),
}));

ipcMain.handle('get-settings', () => {
  const s = loadSettings();
  // README görüntüleri kullanıcının temasıyla değil, CaYaDev ile (#770)
  if (SHOTS && s && typeof s === 'object') s.ui = Object.assign({}, s.ui, { theme: uiThemes.DEFAULT_ID });
  return s;
});

// ----------------------------------------------------------------------------
// Yüzen / resim-içinde-resim penceresi
//
// Aynı visualizer/index.html küçük, taşınabilir, her zaman üstte bir
// pencerede açılır. İçerik sendToVisualizers ile geldiği için her
// görselleştirici türü çalışır. Ekran başına mantığa (mapping / tam ekran)
// girmez.
// ----------------------------------------------------------------------------
function floatingPrefs() {
  const f = (currentConfig && currentConfig.floating) || {};
  return {
    opacity: typeof f.opacity === 'number' ? Math.max(0.2, Math.min(1, f.opacity)) : 1,
    clickThrough: !!f.clickThrough,
    aspectLock: f.aspectLock !== false,
    locked: !!f.locked,
  };
}

function readFloatingBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(FLOATING_BOUNDS_PATH, 'utf-8'));
    if (b && Number.isFinite(b.width) && Number.isFinite(b.height)) return b;
  } catch { /* yok / bozuk */ }
  return null;
}

let floatingSaveTimer = null;
function saveFloatingBounds() {
  if (!floatingIsOpen()) return;
  const b = floatingWin.getBounds();
  clearTimeout(floatingSaveTimer);
  floatingSaveTimer = setTimeout(() => {
    try { fs.writeFileSync(FLOATING_BOUNDS_PATH, JSON.stringify(b), 'utf-8'); } catch { /* yok say */ }
  }, 600);
}

function clampFloatingBounds(b) {
  const def = { width: 480, height: 270 };
  const disp = screen.getPrimaryDisplay();
  const wa = disp.workArea;
  const width = Math.max(160, Math.min((b && b.width) || def.width, wa.width));
  const height = Math.max(90, Math.min((b && b.height) || def.height, wa.height));
  let x = b && Number.isFinite(b.x) ? b.x : wa.x + wa.width - width - 24;
  let y = b && Number.isFinite(b.y) ? b.y : wa.y + wa.height - height - 24;
  const all = screen.getAllDisplays();
  const onScreen = all.some((d) => x + 40 < d.bounds.x + d.bounds.width && x + width - 40 > d.bounds.x && y + 20 < d.bounds.y + d.bounds.height && y + height - 20 > d.bounds.y);
  if (!onScreen) { x = wa.x + wa.width - width - 24; y = wa.y + wa.height - height - 24; }
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function applyFloatingPrefs() {
  if (!floatingIsOpen()) return;
  const p = floatingPrefs();
  try { floatingWin.setOpacity(p.opacity); } catch { /* yok */ }
  try { floatingWin.setMovable(!p.locked); } catch { /* yok */ }
  try { floatingWin.setResizable(!p.locked); } catch { /* yok */ }
  try { floatingWin.setIgnoreMouseEvents(!!p.clickThrough, { forward: true }); } catch { /* yok */ }
}

function snapFloating(where) {
  if (!floatingIsOpen()) return;
  const b = floatingWin.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  const m = 16;
  let x = b.x, y = b.y;
  if (where === 'tl' || where === 'bl') x = wa.x + m;
  if (where === 'tr' || where === 'br') x = wa.x + wa.width - b.width - m;
  if (where === 'tl' || where === 'tr') y = wa.y + m;
  if (where === 'bl' || where === 'br') y = wa.y + wa.height - b.height - m;
  floatingWin.setBounds({ x: Math.round(x), y: Math.round(y), width: b.width, height: b.height });
  saveFloatingBounds();
}

function sizeFloating(kind) {
  if (!floatingIsOpen()) return;
  const sizes = { s: [320, 180], m: [480, 270], l: [640, 360], xl: [960, 540] };
  const pair = sizes[kind] || sizes.m;
  const b = floatingWin.getBounds();
  const next = clampFloatingBounds({ x: b.x, y: b.y, width: pair[0], height: pair[1] });
  floatingWin.setBounds(next);
  saveFloatingBounds();
}

function createFloatingWindow() {
  if (floatingIsOpen()) { floatingWin.show(); floatingWin.focus(); return floatingWin; }
  const iconPath = path.join(__dirname, '..', '..', 'build', 'icon.ico');
  const b = clampFloatingBounds(readFloatingBounds());
  const primaryId = screen.getPrimaryDisplay().id;
  const win = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    minWidth: 160, minHeight: 90,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    frame: false,
    transparent: false,
    backgroundColor: '#000000',
    show: true,
    resizable: true,
    movable: true,
    minimizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    hasShadow: true,
    title: trUi('Yüzen Görselleştirici', 'Floating Visualizer'),
    webPreferences: {
      preload: path.join(__dirname, 'preload-visualizer.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      additionalArguments: ['--sv-display-id=' + primaryId, '--sv-floating=1', '--sv-shared-epoch=' + sharedEpochNow()],
    },
  });
  floatingWin = win;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  win.loadFile(visualizerPage(), ADAPTIVE_QUERY);
  attachSmoke(win, 'FLOAT');
  attachRenderRecovery(win, 'FLOAT');
  applyFloatingPrefs();
  applyGeometryLockAll();

  win.on('move', saveFloatingBounds);
  win.on('resize', () => {
    if (floatingPrefs().aspectLock && !win._svAspectBusy) {
      const cur = win.getBounds();
      const ratio = 16 / 9;
      const h = Math.max(90, Math.round(cur.width / ratio));
      if (Math.abs(h - cur.height) > 2) {
        win._svAspectBusy = true;
        win.setBounds({ x: cur.x, y: cur.y, width: cur.width, height: h });
        win._svAspectBusy = false;
      }
    }
    saveFloatingBounds();
  });

  win.webContents.on('did-finish-load', () => {
    syncCapture();
    if (currentConfig) win.webContents.send('config', rendererConfig(currentConfig));
    if (showClockAnchor) win.webContents.send('show-clock', showClockAnchor);
    // Ortak oturum saati (#544): sonradan açılan ekran da aynı modülasyon evresinde
    win.webContents.send('output-safety', outputSafetyState);
    if (red.sharedSent != null) win.webContents.send('shared-clock', { epoch: red.sharedSent });
    ensureLyricsClock();
    if (lyricsClockAnchor) win.webContents.send('lyrics-clock', lyricsClockAnchor);
    if (shownNowPlaying().has) win.webContents.send('now-playing', shownNowPlaying());
    win.webContents.send('lyrics-lib', lyricsSnapshot());
    notifyVisualizerStatus();
  });

  watchKeepAwake(win);
  win.on('closed', () => {
    if (floatingWin === win) floatingWin = null;
    syncCapture();
    applyAlwaysOnTop();
    notifyVisualizerStatus();
  });

  syncCapture();
  applyAlwaysOnTop();
  notifyVisualizerStatus();
  return win;
}

/* `close()` eşzamansız: pencere hemen ardından hâlâ açık görünüyordu ve
   MCP `open:false` isteğine `open:true` dönüyordu. Kapanış olayı (ya da
   en çok 3 sn) beklenir. */
function closeFloatingWindow() {
  if (!floatingIsOpen()) return Promise.resolve();
  const win = floatingWin;
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 3000);
    win.once('closed', () => { clearTimeout(timer); resolve(); });
    win.close();
  });
}

ipcMain.handle('floating:toggle', async () => {
  if (floatingIsOpen()) { await closeFloatingWindow(); return { open: floatingIsOpen() }; }
  createFloatingWindow();
  return { open: true };
});
ipcMain.handle('floating:is-open', () => floatingIsOpen());
ipcMain.handle('floating:snap', (e, where) => { snapFloating(where); return true; });
ipcMain.handle('floating:size', (e, kind) => { sizeFloating(kind); return true; });
ipcMain.on('floating:close', () => closeFloatingWindow());
/* Pencerenin kendi çubuğundan gelen komutlar: konum kilitliyken yok sayılır
   (çubuk o sırada gizli; eski bir sayfa ya da kısayol yine de göndermesin).
   Paneldeki aynı düğmeler ayrı kanaldan (handle) gelir ve çalışır. */
ipcMain.on('floating:snap', (e, where) => { if (!floatingPrefs().locked) snapFloating(where); });
ipcMain.on('floating:size', (e, kind) => { if (!floatingPrefs().locked) sizeFloating(kind); });

/* Tam ekrandan (F11) cekilince tasima/yeniden boyut; kilit cfg.power.geometryLock. */
/* Tam ekrandan çıkınca pencere ekranı birebir kaplıyorsa çalışma alanına
   sığdırılır; yoksa pencere olduğu anlaşılmıyor ve görev çubuğunu örtüyor.
   Electron'un kendi kısayolu bunu yapıyordu, elle geçişte yapılmıyor. */
function fitWindowedToWorkArea(win) {
  if (!win || win.isDestroyed() || win.isFullScreen()) return;
  let b;
  try { b = win.getBounds(); } catch { return; }
  const d = screen.getDisplayMatching(b);
  if (!d || !d.workArea) return;
  const wa = d.workArea;
  const full = b.width >= d.bounds.width && b.height >= d.bounds.height;
  if (!full || (wa.width === d.bounds.width && wa.height === d.bounds.height)) return;
  try { win.setBounds(wa); } catch { /* yok */ }
}

function geometryLocked() {
  return !!(currentConfig && currentConfig.power && currentConfig.power.geometryLock);
}
function applyGeometryLockToWin(win, opts) {
  if (!win || win.isDestroyed()) return;
  /* PiP / yüzen pencere: kendi cubugu var; F11 chrome asla burada degil. */
  if (win === floatingWin) return;
  const locked = geometryLocked();
  /* Yalniz tam ekrana girebilen (opak) pencereler: F11 sonrasi windowed.
     Seffaf modda fullscreenable=false; ekrani kaplayan sabit pencere kalir. */
  let canFs = false;
  try { canFs = !!win.isFullScreenable(); } catch { canFs = false; }
  let isFs = false;
  try { isFs = !!win.isFullScreen(); } catch { isFs = false; }
  /* leave/enter olayinda Electron'un isFullScreen gecikmesine guvenme. */
  if (opts && opts.forceWindowed) isFs = false;
  if (opts && opts.forceFullscreen) isFs = true;
  /* _svChromeArmed: yalniz leave-full-screen ile true. Dogustan fullscreen
     pencerede isFullScreen() gecici false donup cubugu yanlis gostermesin;
     ayar / PiP degisince de F11'siz flash olmasin. */
  const armed = win._svChromeArmed === true;
  const show = !!(canFs && !isFs && armed);
  if (show) {
    try { win.setMovable(!locked); } catch { /* yok */ }
    try { win.setResizable(!locked); } catch { /* yok */ }
  }
  try {
    if (!win.webContents.isDestroyed()) {
      win.webContents.send('window-chrome', { show, locked });
    }
  } catch { /* yok */ }
}
function applyGeometryLockAll() {
  for (const win of visualizerWins.values()) applyGeometryLockToWin(win);
}
/* Pencere çubuğundaki kilit. Kayıt da burada: panel dış ayarı geri
   göndermiyor, kaydedilmezse kilit bir sonraki açılışta kayboluyordu. */
ipcMain.on('visualizer:geometry-lock', (e, locked) => {
  if (!currentConfig) return;
  currentConfig.power = Object.assign({}, currentConfig.power, { geometryLock: !!locked });
  saveSettings(currentConfig);
  applyGeometryLockAll();
  notifyAdmin('external-config', currentConfig);
});
ipcMain.handle('visualizer:geometry-lock-get', () => geometryLocked());


ipcMain.handle('open-visualizer', (e, displayIds) => {
  openVisualizer(displayIds);
  return true;
});

ipcMain.handle('close-visualizer', (e, displayId) => {
  closeVisualizer(displayId);
  return true;
});

/* Gösteri saati çıpası. Panel taşımayı her oynattığında/durdurduğunda/
   sardığında BİR KEZ yollar; zaman her karede yollanmaz. Pencereler çıpadan
   kapalı formülle hesapladığı için aralarında kayma olmaz.
   (bkz. src/shared/showclock.js) */
let showClockAnchor = null;
/* Anlık efektler (#905): ayara ve kayda yazılmaz, her çıkışa anında gider. */
ipcMain.on('momentary-fx', (e, list) => {
  const held = Array.isArray(list) ? list.slice(0, 6) : [];
  sendToVisualizers('momentary-fx', held);
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'momentary-fx', list: held }, 'overlay');
});
/* Performans Ölçümü (#454): panel kartı açıkken birkaç saniyede bir yenilenen istek */
ipcMain.on('perf-watch', () => sendToVisualizers('perf-watch'));
/* T-bar (#905): elle sürülen sahne geçişi. Ayara ve kayda yazılmaz; sahnenin kendisi her
   zamanki yapılandırma yoluyla gidiyor, bu ileti yalnız geçişin ilerlemesini taşıyor. Sıra
   korunuyor: kurulum, sahneden önce her pencereye ulaşıyor. */
/* ÇIKIŞ GÜVENLİĞİ (#1168): dondur (son kareyi tut) ve sessiz. Ayara yazılmaz; yeni açılan
   pencere de aynı durumu alsın diye burada tutulur. */
let outputSafetyState = { freeze: false, mute: false, flash: flashSetting.get().on };
ipcMain.on('output-safety', (e, m) => {
  outputSafetyState = { freeze: !!(m && m.freeze), mute: !!(m && m.mute), flash: flashSetting.get().on };
  shareOutputSafety();
});
ipcMain.handle('output-safety:get', () => outputSafetyState);
function shareOutputSafety() {
  sendToVisualizers('output-safety', outputSafetyState);
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'output-safety', m: outputSafetyState }, 'overlay');
}
/* Flaş sınırlayıcısı (shared/flash-guard.js). Yalnız panel açıp kapatır; `told` eski profile
   bir kez gösterilen bildirimi kapatır. */
ipcMain.handle('flash-guard:get', () => flashSetting.get());
ipcMain.handle('flash-guard:set', (e, on) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return flashSetting.get();
  const saved = flashSetting.set(on === true);
  outputSafetyState = Object.assign({}, outputSafetyState, { flash: flashSetting.get().on });
  shareOutputSafety();
  return Object.assign({ saved }, flashSetting.get());
});
ipcMain.on('flash-guard:told', () => flashSetting.markTold());
/* Program monitörü (#1167): ilk çıkış penceresinin gösterdiği kare, küçük JPEG. */
ipcMain.handle('program:snapshot', async () => {
  const win = openWindows().find(followsProgram);
  try { return win ? await captureShown(win) : null; } catch { return null; }
});
/* Canlıya yakın Program monitörü: önizleme kipi açıkken ilk çıkış penceresinden küçük
   JPEG kareler, panel abone olduğu sürece itilir. Yakalama süresi ölçülür: pahalıysa
   (zayıf GPU, büyük pencere) hız anlık görüntü aralığına düşer, ucuzsa ~10 kare/sn. */
const PGM_W = 320;
let pgmOn = false;
let pgmTimer = null;
let pgmCost = 0; // yakalama + küçültme süresi, üstel ortalama (ms)
function pgmInterval() {
  if (pgmCost > 45) return 1500;
  if (pgmCost > 20) return 250;
  return 100;
}
function pgmSchedule(ms) {
  if (pgmTimer) clearTimeout(pgmTimer);
  pgmTimer = pgmOn ? setTimeout(pgmTick, ms) : null;
}
async function pgmTick() {
  pgmTimer = null;
  if (!pgmOn || !adminWin || adminWin.isDestroyed()) return;
  const win = openWindows().find(followsProgram);
  if (!win || win.webContents.isDestroyed()) {
    adminWin.webContents.send('program:frame', null);
    pgmSchedule(1000);
    return;
  }
  const t0 = Date.now();
  let frame = null;
  try {
    const image = await win.webContents.capturePage();
    if (image && !image.isEmpty()) {
      const size = image.getSize();
      const out = size.width > PGM_W ? image.resize({ width: PGM_W, height: Math.max(1, Math.round(size.height * PGM_W / size.width)), quality: 'good' }) : image;
      const buf = out.toJPEG(55);
      if (buf && buf.length) frame = { dataUrl: 'data:image/jpeg;base64,' + buf.toString('base64'), interval: 0 };
    }
  } catch { frame = null; }
  const cost = Date.now() - t0;
  pgmCost = pgmCost ? pgmCost * 0.8 + cost * 0.2 : cost;
  if (frame) frame.interval = pgmInterval();
  if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('program:frame', frame);
  pgmSchedule(pgmInterval());
}
ipcMain.on('program:monitor', (e, on) => {
  pgmOn = !!on;
  if (pgmOn) { pgmCost = 0; pgmSchedule(0); } else pgmSchedule(0);
});
const TBAR_PHASES = new Set(['arm', 'move', 'end', 'cancel']);
ipcMain.on('tbar', (e, m) => {
  if (!m || !TBAR_PHASES.has(m.phase)) return;
  const msg = { phase: m.phase, p: Math.max(0, Math.min(1, Number(m.p) || 0)) };
  sendToVisualizers('tbar', msg);
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'tbar', m: msg }, 'overlay');
});

/* Video sarma (#905): paneldeki konum kaydırıcısı. Ayara yazılmaz; her çıkış penceresine. */
ipcMain.on('media-scrub', (e, m) => {
  if (!m || typeof m !== 'object') return;
  const frac = Math.max(0, Math.min(1, Number(m.frac) || 0));
  const layerId = typeof m.layerId === 'string' ? m.layerId.slice(0, 64) : '';
  sendToVisualizers('media-scrub', { layerId, frac });
});

/* Web çıkışı da çıpayı almalı: "Timeline kullan" açıkken çıkış oynatma
   kafasındaki bileşim. Çıpa gitmeyince web sayfası 0. saniyeyi çiziyor,
   orada klip yoksa siyah kalıyordu. */
function broadcastShowClock() {
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'show-clock', anchor: showClockAnchor }, 'overlay');
  /* Telefon PC'nin sahnesini çizerken zaman çizelgesi PC'nin saatiyle aksın: yoksa PC'de oynayan
     çizelge telefonda durur, telefondan dokunulunca ilerlerdi. */
  try { if (linkSvc && linkSvc.sessionCount() > 0) linkSvc.broadcast({ ev: 'clock', anchor: showClockAnchor, at: Date.now() }); } catch { /* açılışta bağlantı yok */ }
}
ipcMain.on('show-clock', (e, anchor) => {
  showClockAnchor = anchor || null;
  sendToVisualizers('show-clock', showClockAnchor);
  broadcastShowClock();
  // Yedeklilik (#544): birincilin taşıması yedeğe de gider
  if (red.role === 'primary' && streamServer.peerCount()) streamServer.sendPeers({ type: 'show-clock', anchor: showClockAnchor });
});

/* ORTAK VURUŞ SAATİ (shared/beat-clock.js). Panel çıpayı değişince ve saniyede bir
   yollar; burada denetlenip her çıkışa dağıtılır. null: pencereler eski davranışta. */
const beatClock = require('../shared/beat-clock');
ipcMain.on('beat-clock', (e, w) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  const clean = beatClock.cleanWire(w);
  sendToVisualizers('beat-clock', clean);
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'beat-clock', clock: clean }, 'overlay');
});
// Şarkının bölümü (shared/club-mode.js): aynı yol
ipcMain.on('club-section', (e, m) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  const clean = require('../shared/club-mode').cleanMessage(m);
  if (!clean) return;
  sendToVisualizers('club-section', clean);
  if (streamServer.overlayCount() > 0) streamServer.broadcast({ type: 'club-section', m: clean }, 'overlay');
});

ipcMain.handle('visualizer-open-displays', () => Array.from(visualizerWins.keys()));

ipcMain.handle('visualizer-is-open', () => {
  return anyVisualizerOpen();
});

ipcMain.handle('get-visualizer-status', () => {
  const ids = Array.from(visualizerWins.keys()).filter((id) => {
    const w = visualizerWins.get(id);
    return w && !w.isDestroyed();
  });
  return {
    open: ids.length > 0 || floatingIsOpen(),
    displayIds: ids,
    displayId: ids.length ? ids[0] : null,
    floating: floatingIsOpen(),
  };
});

/* Şeffaflık pencere doğarken kilitlenir. Bayrak değiştiyse açık
   görselleştirici pencerelerini aynı ekranlarda yeniden kur — kullanıcı
   kapatıp açmak zorunda kalmasın, Windows'ta siyah zemin kalmasın. */
let recreateTimer = null;
function recreateVisualizerWindows() {
  const ids = Array.from(visualizerWins.keys()).filter((id) => {
    const w = visualizerWins.get(id);
    return w && !w.isDestroyed();
  });
  if (!ids.length) return;
  for (const id of ids) {
    const w = visualizerWins.get(id);
    intentionalCloses.add(id);
    try { w.destroy(); } catch { /* zaten kapanmış */ }
    visualizerWins.delete(id);
  }
  openVisualizer(ids);
}

// Admin -> ana süreç -> görselleştirici (yapılandırma güncellemesi)

let mcpHandle = null;
const mcpLive = { bpm: 0, confidence: 0, level: 0, bass: 0, mid: 0, treble: 0, at: 0 };

function noteMcpLive(data) {
  if (!data || typeof data !== 'object') return;
  if (data.level != null) mcpLive.level = data.level;
  if (data.bass != null) mcpLive.bass = data.bass;
  if (data.mid != null) mcpLive.mid = data.mid;
  if (data.treble != null) mcpLive.treble = data.treble;
  if (data.bpm != null) mcpLive.bpm = data.bpm;
  if (data.confidence != null) mcpLive.confidence = data.confidence;
  mcpLive.at = Date.now();
}

const VISUALIZER_READY_JS = '(() => {' +
  'const c = document.querySelector("canvas");' +
  'if (!c || c.width < 8 || c.height < 8) return false;' +
  'return true;' +
  '})()';

const ADMIN_PREVIEW_RECT_JS = '(() => {' +
  'const P = window.SVPreview;' +
  'if (!P || typeof P.stack !== "function" || !P.stack()) return null;' +
  'const stage = document.getElementById("previewStage");' +
  'if (!stage) return null;' +
  'const r = stage.getBoundingClientRect();' +
  'if (r.width < 8 || r.height < 8) return null;' +
  'return { x: Math.max(0, Math.floor(r.x)), y: Math.max(0, Math.floor(r.y)), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) };' +
  '})()';

const PREVIEW_NOT_READY = 'The preview canvas is not ready.';

function jpegOfShown(image) {
  if (!image || image.isEmpty()) return null;
  const size = image.getSize();
  if (!size || size.width < 8 || size.height < 8) return null;
  let out = image;
  if (size.width > 480) {
    const height = Math.max(1, Math.round(size.height * (480 / size.width)));
    out = image.resize({ width: 480, height: height });
  }
  const sized = out.getSize();
  const buf = out.toJPEG(62);
  if (!buf || !buf.length) return null;
  return {
    width: sized.width,
    height: sized.height,
    dataUrl: 'data:image/jpeg;base64,' + buf.toString('base64'),
  };
}

async function captureShown(win, rect) {
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return null;
  const image = rect ? await win.webContents.capturePage(rect) : await win.webContents.capturePage();
  return jpegOfShown(image);
}

/* Canvas toDataURL reads the WebGL drawing buffer, which is already empty
   after the frame is shown, so the JPEG was 480px and fully black. capturePage
   takes the pixels the window is actually showing. */
async function mcpCapturePreview() {
  const shown = [];
  for (const win of visualizerWins.values()) shown.push(win);
  if (floatingWin && !floatingWin.isDestroyed()) shown.push(floatingWin);
  for (const win of shown) {
    if (!win || win.isDestroyed()) continue;
    try {
      const ready = await win.webContents.executeJavaScript(VISUALIZER_READY_JS);
      if (!ready) continue;
      const img = await captureShown(win);
      if (img) return img;
    } catch (e) { /* this window has no frame yet */ }
  }
  if (adminWin && !adminWin.isDestroyed()) {
    try {
      const rect = await adminWin.webContents.executeJavaScript(ADMIN_PREVIEW_RECT_JS);
      if (rect && rect.width >= 8 && rect.height >= 8) {
        const img = await captureShown(adminWin, rect);
        if (img) return img;
      }
    } catch (e) { /* admin preview is not up */ }
  }
  return { error: PREVIEW_NOT_READY };
}

function mcpAdminCall(js) {
  if (!adminWin || adminWin.isDestroyed()) return Promise.resolve({ ok: false, error: 'Admin window is not open.' });
  return adminWin.webContents.executeJavaScript(js);
}

function ensureMcp() {
  if (mcpHandle) return mcpHandle;
  mcpHandle = mcpServer.create({
    userData: app.getPath('userData'),
    getConfig: () => currentConfig,
    // Load-time cleanup to report once (see sanitizeLoaded)
    takeStartupCleaned: () => { const ids = startupCleaned; startupCleaned = []; return ids; },
    setConfig: (cfg) => {
      applyIncomingConfig(cfg);
      notifyAdmin('external-config', currentConfig);
    },
    live: () => Object.assign({}, mcpLive),
    nowPlaying: () => shownNowPlaying(),
    displays: () => getDisplayList(),
    outputStatus: () => ({ open: anyVisualizerOpen(), ids: Array.from(visualizerWins.keys()) }),
    presets: {
      list: () => presetsStore.list(),
      get: (id) => presetsStore.get(id),
      save: (preset) => {
        const r = presetsStore.save(preset);
        if (r && r.ok && r.preset) broadcastPresetDelta([r.preset], []);
        return r;
      },
      remove: (id) => {
        const r = presetsStore.remove(id);
        if (r && r.ok) broadcastPresetDelta([], [String(id)]);
        return r;
      },
    },
    /* Her MCP turu klasörün adlarına bakıyor. Araç dosyayı deponun
       kaydından değil de yanından yazdıysa açık pencereler aynı turda
       görüyor. Bütün dosyaları stat'lamıyor. */
    syncPresets: () => {
      const delta = presetsStore.syncDisk();
      if (delta.upsert.length || delta.remove.length) broadcastPresetDelta(delta.upsert, delta.remove);
    },
    openOutput: (ids) => openVisualizer(ids),
    closeOutput: (id) => closeVisualizer(id),
    setFloatingOpen: async (open) => {
      if (open) {
        createFloatingWindow();
        return { open: floatingIsOpen() };
      }
      await closeFloatingWindow();
      return { open: floatingIsOpen() };
    },
    stopClips: () => mcpAdminCall('(() => { const C = window.SVClipDeckPanel; if (!C || !C.stopAll) return { ok:false, error:"Clip deck is not loaded." }; C.stopAll(); return { ok:true }; })()'),
    startExport: (opts) => startExportJob(opts),
    startAnalysis: (opts) => startAnalysisJob(opts),
    cancelExport: () => { if (exportState) exportState.cancel = true; cancelExportPrep(); return true; },
    outPathGuard: (file, overwrite) => mcpServer.outPathGuard(file, overwrite, [app.getPath('userData'), path.dirname(process.execPath), app.getAppPath()]),
    writeText: (file, text) => { fs.writeFileSync(file, text, 'utf8'); return true; },
    writeBinary: (file, buf) => { fs.writeFileSync(file, buf); return true; },
    capturePreview: () => mcpCapturePreview(),
    recordStart: () => mcpAdminCall('(async () => { const R = window.SVRecordPanel; if (!R || !R.start) return { ok:false, error:"Recorder is not loaded." }; const r = await R.start(window.SVPanel.cfg()); return r && r.ok === false ? r : { ok:true }; })()'),
    recordStop: () => mcpAdminCall('(async () => { const R = window.SVRecordPanel; if (!R || !R.stop) return { ok:false, error:"Recorder is not loaded." }; await R.stop(); return { ok:true }; })()'),
    // Önizleme kipi (#1168): panelin kendi gönderim/dondurma yolu
    previewTake: (mode, seconds) => mcpAdminCall('(() => { const P = window.SVPanel; const a = ' + JSON.stringify({ mode: ['cut', 'fade', 'scene'].includes(mode) ? mode : 'fade', seconds: Math.max(0.05, Math.min(10, Number(seconds) || 1)) }) + '; if (!P || !P.draftOn) return { ok:false, error:"Preview mode is not available." }; if (!P.draftOn()) return { ok:false, error:"Preview mode is off. Turn it on in the panel first." }; P.draftTake(a.mode, a.seconds); if (window.SVPreviewMode) window.SVPreviewMode.sync(); return { ok:true, mode:a.mode }; })()'),
    outputFreeze: (state) => mcpAdminCall('(() => { const P = window.SVPanel; const s = ' + JSON.stringify(String(state || '')) + '; if (!P || !P.outputSafety) return { ok:false, error:"Output freeze is not available." }; const cur = P.outputSafetyState().freeze; const next = s === "toggle" ? !cur : s === "on"; P.outputSafety({ freeze: next }); if (window.SVPreviewMode) window.SVPreviewMode.sync(); return { ok:true, frozen: next }; })()'),
    timeline: (action, time) => mcpAdminCall('(() => { const T = window.SVTimelinePanel; const a = ' + JSON.stringify({ action: action, time: time }) + '; if (!T) return { ok:false, error:"Timeline is not loaded." }; if (a.action==="play" && T.play) T.play(); else if (a.action==="pause" && T.pause) T.pause(); else if (a.action==="stop" && T.stop) T.stop(); else if (a.action==="seek" && T.seek) T.seek(Number(a.time)||0); else return { ok:false, error:"Unknown transport action." }; const tr = T.transport ? T.transport() : null; return { ok:true, playing:!!(tr&&tr.playing), time: tr ? tr.time : null }; })()'),
    launchClip: (args) => mcpAdminCall('(() => { const C = window.SVClipDeckPanel; if (!C || !C.launchSlot) return { ok:false, error:"Clip deck is not loaded." }; const hit = C.launchSlot(' + Number(args && args.row) + ',' + Number(args && args.col) + '); return hit === false ? { ok:false, error:"No clip in that slot. Read sv_get_clipdeck for the filled slots." } : { ok:true }; })()'),
    locale: () => appLocale(),
    // Söz kütüphanesi: MCP yalnız okur (sv_lyrics_library)
    lyricsLibrary: {
      list: () => lyricsLibrary.list(lyricsLibDir()),
      read: (id) => lyricsLibrary.read(lyricsLibDir(), id),
    },
    /* Panelin önizleme motorundaki canlı analiz (Ses › Ses Çözümlemesi). */
    analysis: () => mcpAdminCall('(() => { const P = window.SVPreview; const eng = P && P.isLive && P.isLive() && P.audioEngine ? P.audioEngine() : null; const a = eng && eng.analysis; if (!a || a.silent) return null; const pick = (o) => o ? JSON.parse(JSON.stringify(o)) : null; return { key: pick(a.key), chord: pick(a.chord), pitch: pick(a.pitch), loudness: a.loudness, peak: a.peak, dynamics: a.dynamics, crest: a.crest, centroid: a.centroid, spread: a.spread, flatness: a.flatness, rolloff: a.rolloff, flux: a.flux, harmonic: a.harmonic, percussive: a.percussive, width: a.width, correlation: a.correlation, bands: pick(a.bands), hits: pick(a.hits), chroma: Array.from(a.chromaSmooth || []), humDetected: !!a.humDetected }; })()'),
    diagnoseAudio: () => nativeAudio.diagnoseAudio(),
    /* Rehberli onarımın otomasyon yolu (#1285): plan ve sonuçlar döner,
       sistem penceresi açılmaz; kullanıcı adımı gerekenler "needs-user". */
    repairAudio: (args) => repairAudioForAutomation(args),
    repairAudioNote: (prev, next) => repairSessionNow(false).sourcesChanged(prev, next),
    newStreamToken: () => streamServer.newToken(),
    downloadUpdate: () => downloadUpdate().catch((e) => Object.assign({}, updateState, { ok: false, error: String((e && e.message) || e) })),
    installUpdate: () => installUpdateNow(),
  });
  return mcpHandle;
}

/* Yalnız anahtar ya da kapı değişince. Her ayar gönderimi (kaydırıcı
   sürüklerken saniyede ~18) buradan geçiyordu; MCP kapalıyken her seferinde
   uç nokta dosyasını silmeye çalışıyordu.
   Kapı başka bir programdaysa açılış en çok beş saniyede bir yeniden
   denenir; eskiden bu deneme her gönderimde, kendiliğinden oluyordu. */
let mcpSyncKey = null;
let mcpRetryAt = 0;
function syncMcp() {
  try {
    const m = currentConfig && currentConfig.mcp;
    const enabled = !!(m && m.enabled === true);
    const key = enabled + '|' + (m && m.port);
    if (key === mcpSyncKey) {
      const down = enabled && mcpHandle && !mcpHandle.status().running;
      if (!down || Date.now() < mcpRetryAt) return Promise.resolve(null);
    }
    mcpSyncKey = key;
    mcpRetryAt = Date.now() + 5000;
    return ensureMcp().sync(enabled);
  } catch (e) {
    console.error('[MCP] sync failed:', e);
    return Promise.resolve(null);
  }
}

ipcMain.handle('mcp:status', () => (mcpHandle ? mcpHandle.status() : { enabled: false, running: false, host: '127.0.0.1', port: 0, shell: '', script: '' }));

/* MQTT / Home Assistant (mqtt-lite.js, mqtt-bridge.js). Varsayılan kapalı;
   aracı adresi kullanıcıdan. Ayar anahtarı değişmedikçe bağlantı yeniden
   kurulmaz. Durum yarım saniyede bir okunur, yalnız değişen konu gider.
   Komutlar (allowControl) OSC girişinin yolundan uygulanır: panel aynı
   osc-tree planını çalıştırır, ayrı bir yazma yolu yok. Öz test ve ekran
   görüntüsünde (HW_OFF) ağa bağlanılmaz. */
const mqttRun = { client: null, key: '', prev: null, timer: null, cfg: null, error: '', generation: 0 };
function mqttStatus() {
  const c = mqttRun.client ? mqttRun.client.status() : { connected: false, error: '' };
  return { connected: c.connected, error: c.error || mqttRun.error || '' };
}
function stopMqtt() {
  mqttRun.generation++;
  clearInterval(mqttRun.timer);
  mqttRun.timer = null;
  const cl = mqttRun.client;
  const base = mqttRun.cfg ? mqttRun.cfg.baseTopic : '';
  mqttRun.client = null;
  mqttRun.key = '';
  mqttRun.prev = null;
  mqttRun.cfg = null;
  if (!cl) return Promise.resolve();
  return cl.stop(base ? [{ topic: base + '/status', payload: 'offline', retain: true }] : []);
}
function mqttTick() {
  const cl = mqttRun.client;
  if (!cl || !cl.status().connected) return;
  let next;
  try { next = mqttBridge.stateOf(oscOutContext()); } catch (e) { return; }
  for (const m of mqttBridge.stateMessages(mqttRun.prev, next, mqttRun.cfg)) cl.publish(m.topic, m.payload, m.retain);
  mqttRun.prev = next;
}
function syncMqtt() {
  const c = mqttBridge.normalize(currentConfig && currentConfig.mqtt);
  if (!c.enabled || !c.host || HW_OFF) {
    mqttRun.error = '';
    const was = !!mqttRun.client;
    return stopMqtt().then(() => { if (was) notifyAdmin('mqtt-status', mqttStatus()); });
  }
  const key = JSON.stringify(c);
  if (mqttRun.client && key === mqttRun.key) return Promise.resolve();
  const stopped = stopMqtt();
  const generation = mqttRun.generation;
  return stopped.then(() => {
    // Daha yeni kapatma/ayar isteği varsa eski bağlantı yeniden doğmasın.
    if (generation !== mqttRun.generation) return;
    const node = mqttBridge.nodeIdOf(require('os').hostname());
    const cl = mqttLite.createClient({
      host: c.host, port: c.port, tls: c.tls, username: c.username, password: c.password,
      clientId: 'soundvisualizer-' + node + '-' + process.pid,
      will: { topic: c.baseTopic + '/status', payload: 'offline', retain: true },
    });
    mqttRun.client = cl;
    mqttRun.key = key;
    mqttRun.cfg = c;
    mqttRun.error = '';
    cl.on('connect', () => {
      if (mqttRun.client !== cl) return;
      cl.publish(c.baseTopic + '/status', 'online', true);
      for (const m of mqttBridge.discoveryMessages(c, { nodeId: node, version: app.getVersion() })) cl.publish(m.topic, m.payload, m.retain);
      cl.subscribe(mqttBridge.commandTopics(c));
      mqttRun.prev = null;
      mqttTick();
      notifyAdmin('mqtt-status', mqttStatus());
    });
    cl.on('close', () => { if (mqttRun.client === cl) notifyAdmin('mqtt-status', mqttStatus()); });
    cl.on('error', (msg) => {
      if (mqttRun.client !== cl) return;
      mqttRun.error = String(msg || '');
      notifyAdmin('mqtt-status', mqttStatus());
    });
    cl.on('message', (topic, payload, retained) => {
      // Aracının sakladığı eski komut bağlanınca bir daha uygulanmaz
      if (retained || mqttRun.client !== cl) return;
      const messages = mqttBridge.commandToOsc(topic, payload, c, oscTree.prefixOf(currentConfig));
      if (messages.length) notifyAdmin('osc-message', { messages, source: 'mqtt' });
    });
    cl.start();
    mqttRun.timer = setInterval(mqttTick, 500);
  });
}
ipcMain.handle('mqtt:status', () => mqttStatus());
ipcMain.on('mcp:live', (e, data) => noteMcpLive(data));

/* Öz testin bir ölçümü sürerken panelin ayar gönderimleri bekletilir.
   Öz test gerçek ayarlarla koşuyor; orada dinamik tema gibi bir şey panelden
   kendiliğinden tam yapılandırma yollayabiliyor (ölçüldü: bir koşuda 26-29
   gönderim, düzensiz aralıklarla). Sprite ölçümünün ortasına düşen biri hem
   görselleştiriciyi kullanıcının sahnesine döndürüyor hem de bellekteki
   geçici sprite dosyasını siliyordu: paketli koşuda üçte bir "NO_FILE".
   Bekletme bitince en son tam yapılandırma, ardından yamalar sırayla
   uygulanır. Yalnız runSmoke açar. */
let smokeHold = null;
function smokeHoldStart() { smokeHold = { full: null, patches: [] }; }
function smokeHoldEnd() {
  const h = smokeHold;
  smokeHold = null;
  if (!h) return;
  if (h.full) applyIncomingConfig(h.full);
  for (const p of h.patches) applyConfigPatch(p);
}

/* Panel değişmeyen ağır anahtarları göndermiyor (#905): burada bellektekiyle tamamlanır.
   Nesne aynı kaldığı için depo onları yeniden metne çevirmiyor. */
const KEPT_KEYS = new Set(['scenes', 'milkdropLibrary', 'userPresets']);
function restoreKeptKeys(config) {
  if (!config || !Array.isArray(config.__keep)) return config;
  for (const k of config.__keep) {
    if (KEPT_KEYS.has(k) && currentConfig && currentConfig[k] !== undefined) config[k] = currentConfig[k];
  }
  delete config.__keep;
  return config;
}
ipcMain.on('update-config', (e, config) => {
  const full = restoreKeptKeys(config);
  if (smokeHold) { smokeHold.full = full; smokeHold.patches = []; return; }
  applyIncomingConfig(full);
});
/* Panelin kaydırıcı sürüklerken yolladığı değişen üst düzey anahtarlar.
   Sürükleme bitince panel bütün yapılandırmayı yine yollar (#695). Tam
   yapılandırma gelmeden yama uygulanmaz. */
ipcMain.on('patch-config', (e, patch) => {
  if (smokeHold) { smokeHold.patches.push(patch); return; }
  applyConfigPatch(patch);
});
function applyConfigPatch(patch) {
  if (!currentConfig || !patch || typeof patch !== 'object' || Array.isArray(patch)) return;
  const next = Object.assign({}, currentConfig);
  const keys = [];
  for (const k of Object.keys(patch)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    next[k] = patch[k];
    keys.push(k);
  }
  if (!keys.length) return;
  applyIncomingConfig(next, { patchKeys: keys });
}

/* Elle yüklenen sözün ortak saati. Ekran açılınca başlar. Dosya değişince,
   bir ekran, web veya OBS istemcisi açıksa ya da saat zaten kurulmuşsa
   başa sarar. Oynat, duraklat ve durdur panelden bir çıpa olarak gelir;
   süre her karede yollanmaz. */
function streamOutputOpen() {
  return !!(streamServer && typeof streamServer.clientCount === 'function' && streamServer.clientCount() > 0);
}
let lyricsClockAnchor = null;
let lyricsClockKey = '';

function lyricBodySig(src) {
  let h = 0;
  for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
  return src.length + ':' + h;
}

function manualLyricsKey(cfg) {
  if (!cfg) return '';
  const parts = [];
  const take = (t) => {
    if (!t || (t.source || 'static') !== 'lyrics' || t.lyricsFollow === true) return;
    const src = String(t.lyricsSource || '');
    if (!src.trim()) return;
    parts.push(lyricBodySig(src));
  };
  take(cfg.text);
  const layers = Array.isArray(cfg.layers) ? cfg.layers : [];
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (l && l.settings) take(l.settings.text);
  }
  return parts.join('\n');
}

function publishLyricsClock(anchor) {
  lyricsClockAnchor = anchor;
  sendToVisualizers('lyrics-clock', anchor);
  linkSongPush();
  notifyAdmin('lyrics-clock', anchor);
  if (streamServer && typeof streamServer.broadcast === 'function') {
    streamServer.broadcast({ type: 'lyrics-clock', anchor });
  }
}

function ensureLyricsClock() {
  const key = manualLyricsKey(currentConfig);
  if (!key) return;
  if (!lyricsClockAnchor || lyricsClockKey !== key) {
    lyricsClockKey = key;
    publishLyricsClock({ run: 'play', time: 0, epoch: Date.now() });
  }
}

/* Ekranlar zaten açıksa Ekranları Uygula durmuş sözü hemen oynatır.
   Saat, yapılandırma kaydından ve büyük sahne iletisinden önce gider. */
function armLyricsOnOutput() {
  const key = manualLyricsKey(currentConfig);
  if (!key) return;
  const clock = require('../shared/lyrics-clock.js');
  if (!clock.startsOnOutput(lyricsClockAnchor) && lyricsClockKey === key) return;
  lyricsClockKey = key;
  publishLyricsClock({ run: 'play', time: 0, epoch: Date.now() });
}

// Herhangi bir söz katmanı var mı (platformdan bağımsız) — otomatik söz için
function configUsesLyrics(cfg) {
  if (!cfg) return false;
  const texts = [cfg.text].concat((Array.isArray(cfg.layers) ? cfg.layers : []).map((l) => l && l.settings && l.settings.text));
  return texts.some((t) => t && (t.source || 'static') === 'lyrics');
}
function configFollowsLyrics(cfg) {
  if (process.platform !== 'win32' || !cfg) return false;
  const texts = [];
  if (cfg.text) texts.push(cfg.text);
  const layers = Array.isArray(cfg.layers) ? cfg.layers : [];
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (l && l.settings && l.settings.text) texts.push(l.settings.text);
  }
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    if (t && (t.source || 'static') === 'lyrics' && t.lyricsFollow === true) return true;
  }
  return false;
}

function noteLyricsFile(cfg) {
  const key = manualLyricsKey(cfg);
  if (key === lyricsClockKey) return;
  lyricsClockKey = key;
  if (!key) return;
  if (anyVisualizerOpen() || streamOutputOpen() || lyricsClockAnchor) {
    publishLyricsClock({ run: 'play', time: 0, epoch: Date.now() });
  }
}

ipcMain.on('lyrics-clock', (e, anchor) => {
  if (!anchor || typeof anchor !== 'object') return;
  const run = anchor.run === 'pause' || anchor.run === 'stop' ? anchor.run : 'play';
  publishLyricsClock({
    run,
    time: Math.max(0, Number(anchor.time) || 0),
    epoch: Number(anchor.epoch) || Date.now(),
  });
});

/* Yeni yapılandırmayı her yere uygular. Panelden gelen yapılandırma
   kaydedilir; diskten YÜKLENEN (ayar çakışmasında "diskteki ayarları yükle")
   zaten diskte olduğu için kaydedilmez. */
function applyIncomingConfig(config, opts) {
  const stack = stackHelpers();
  if (stack) stack.ensureStack(config); // MCP ve uzak yol da katman listesinde kalsın (#905)
  opts = redundancyGuard(config, opts); // yedek izlerken görüntü birincilden (#540)
  noteLyricsFile(config);
  scheduleProxyMap(); // ayara yeni video girdiyse kopyası pencerelere bildirilir (#1174)
  const save = !(opts && opts.save === false);
  const prevSee = wantsTransparent();
  const prevCover = wantsCoverTaskbar();
  const prevLightingJson = JSON.stringify((currentConfig && currentConfig.lighting) || null);
  currentConfig = config;
  if (save) saveSettings(config);
  syncAdminBackground();
  /* Every config push used to call lightingSet; in dynamic modes that hits
     addon.setAll(baseLevel) and flickers the lights. Re-apply only when the
     lighting tree actually changed. */
  const nextLightingJson = JSON.stringify((config && config.lighting) || null);
  if (prevLightingJson !== nextLightingJson) {
    lightingSet(config?.lighting).catch(() => {});
  }
  const nowSee = wantsTransparent();
  const nowCover = wantsCoverTaskbar();
  /* Sahne/preset değişimi her zaman hemen gitsin. Şeffaflık kromu için
     pencere yeniden kurulacaksa bile önce canlı pencere yeni sahneyi
     çizsin — aksi halde şarkı çalarken sahne değişimi pencere yüklenene
     (veya bir sonraki parça olayına) kadar donmuş kalıyordu. */
  const patchKeys = opts && Array.isArray(opts.patchKeys) ? opts.patchKeys : null;
  if (anyVisualizerOpen() || textureShare.window()) {
    if (patchKeys) {
      const p = pickKeys(config, patchKeys, RENDERER_OMIT);
      if (p) sendToVisualizers('config-patch', p);
    } else {
      sendToVisualizers('config', config);
    }
    if (anyVisualizerOpen()) {
      /* Live-apply when transparency or cover changes. Not only the cover
         flag: toggling transparent off/on still needs bounds + raise before
         and after recreate. */
      if (prevCover !== nowCover || prevSee !== nowSee) applyCoverTaskbarLive();
      else applyAlwaysOnTop();
    }
    applyFloatingPrefs();
    applyGeometryLockAll();
  }
  if (prevSee !== nowSee && anyVisualizerOpen()) {
    if (recreateTimer) clearTimeout(recreateTimer);
    recreateTimer = setTimeout(() => {
      recreateTimer = null;
      if (anyVisualizerOpen()) {
        recreateVisualizerWindows();
        /* After recreate: if the OS clamped transparent birth size to
           workArea, re-assert the coverTaskbar preference. */
        applyCoverTaskbarLive();
      }
    }, 40);
  }
  if (patchKeys) {
    const p = pickKeys(config, patchKeys);
    if (p) streamServer.broadcast({ type: 'config-patch', patch: p });
  } else {
    // Web çıkışı sahne listesini ve etiketleri okumuyor; kumanda sahne listesini gösteriyor
    streamServer.broadcast({ type: 'config', config: rendererConfig(config) }, 'overlay');
    streamServer.broadcast({ type: 'config', config }, 'remote');
  }
  syncBridge(); // ses köprüsü (#813)
  // Köprü kipinde görüntü, ışık, yayın ve OSC çıkışları kapalı kalır
  if (!BRIDGE_ONLY) {
    syncRedundancy();
    redundancyPush(patchKeys);
    syncPhoneLink();
    syncStreamServer();
    syncOscServer();
    syncArtnet();
    syncLedNet();
    syncOscOut();
    syncOpenRgb();
    syncArtnetIn();
    syncTextureShare();
    syncLayerSources();
    syncVirtualCamera();
    syncAudioCable();
    syncRemotePeers();
    syncMqtt();
  }
  syncTempoSync();
  syncRecovery();
  syncLyricsLookup();
  syncNowPlaying();
  // Ses kaynağı değiştiyse yakalamayı yeniden başlat. Bu, görselleştirici kapalıyken
  // yalnızca panel önizlemesi dinliyor olsa da geçerlidir.
  syncCapture();
  syncKeepAwake();
  syncMcp();
  phoneAudioSync();
  linkConfigSync(patchKeys); // telefonların ayar aynası
}

// Aynı ayar klasörünü kullanan kopyalar ve ayar dosyası çakışması (#564)
ipcMain.handle('instances:status', () => instanceStatus());

/* Çakışmanın iki çıkışı:
     'keep' — bu kopyadaki ayarlar diske yazılır, diskteki değişikliğin üstüne;
     'load' — diskteki dosya okunur ve bu kopyada her yere uygulanır.
   Diskteki dosya okunamıyor ya da çözülemiyorsa çakışma SÜRER: bozuk bir
   dosyayı "yüklemek" kullanıcının bu kopyadaki ayarlarını da kaybettirir. */
ipcMain.handle('settings-conflict:resolve', (e, choice) => {
  if (!settingsConflict) return { ok: true };
  if (choice === 'keep') {
    const texts = pendingSettings != null
      ? pendingSettings
      : currentConfig ? settingsStore.serialize(redundancyDiskView(currentConfig)) : null;
    if (texts == null || !writeSettingsTexts(texts)) return { ok: false, error: 'write' };
    pendingSettings = null;
    settingsConflict = null;
    notifyInstanceStatus();
    return { ok: true };
  }
  if (choice === 'load') {
    let snap;
    let loaded;
    try {
      snap = settingsStore.snapshot();
      loaded = settingsStore.merge(SettingsGuard.parse(snap['settings.json']), snap);
    } catch {
      return { ok: false, error: 'read' };
    }
    if (!loaded || typeof loaded !== 'object') return { ok: false, error: 'read' };
    dropQueuedSave();
    rememberSettingsFiles(snap);
    pendingSettings = null;
    settingsConflict = null;
    sanitizeLoaded(migrateLoaded(loaded));
    applyIncomingConfig(loaded, { save: false });
    notifyAdmin('external-config', loaded); // panel kendi kopyasını tazelesin
    notifyInstanceStatus();
    return { ok: true };
  }
  return { ok: false, error: 'choice' };
});

// Yönetici panelindeki canlı önizleme kare akışını açıp kapatır. Görselleştirici
// kapalıyken de yakalamayı ayakta tutabilir; kimse dinlemiyorsa yakalama durur.
ipcMain.on('preview:subscribe', (e, on) => {
  const next = !!on;
  if (next === previewSubscribed) return;
  previewSubscribed = next;
  syncCapture();
});

// Görselleştirici açıldığında mevcut yapılandırmayı ister
ipcMain.handle('request-config', () => rendererConfig(currentConfig));
/* Dynamic Lighting'e giden her ayar buradan geçiyor: otomasyonda ışıklar
   hep kapalı gidiyor (bkz. HW_OFF). Tarama da cihazlara bir anlığına el
   koyuyor; otomasyonda hiç yapılmıyor. */
function lightingSet(lighting) {
  return dynamicLighting.setConfig(HW_OFF ? Object.assign({}, lighting, { enabled: false }) : lighting);
}

ipcMain.handle('lighting:scan', () => (HW_OFF
  ? { ok: true, supported: false, devices: [], automation: true }
  : dynamicLighting.scan()));
ipcMain.handle('lighting:availability', () => dynamicLighting.availability());
ipcMain.handle('lighting:apply', (e, lighting) => lightingSet(lighting));
ipcMain.handle('lighting:identity-status', () => lightingIdentity.status(dynamicLighting));
ipcMain.handle('lighting:open-settings', () => lightingIdentity.openDynamicLightingSettings());

// ----------------------------------------------------------------------------
// Genel JSON içe/dışa aktarma (renk şablonları + arkaplan ayarları)
// ----------------------------------------------------------------------------
ipcMain.handle('file:export-json', async (e, defaultName, data) => {
  try {
    const r = await dialog.showSaveDialog(adminWin, {
      title: trUi('Dışa Aktar', 'Export'),
      defaultPath: defaultName || 'disa-aktarim.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    /* Ayar yedeği hangi sürümden çıktığını taşır. Panel eskiden sabit
       '1.3.1' yazıyordu; sürümü yalnız ana süreç doğru biliyor. */
    if (data && typeof data === 'object' && data.type === 'cayadev-visualizer-settings') data = Object.assign({}, data, { appVersion: app.getVersion() });
    fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2), 'utf-8');
    return { ok: true, path: r.filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('file:import-json', async (e, title) => {
  try {
    const r = await dialog.showOpenDialog(adminWin, {
      title: appLocale() === 'tr'
        ? (title || 'İçe Aktar')
        : ({ 'Renk Şablonlarını İçe Aktar': 'Import Color Presets', 'Arkaplan Ayarlarını İçe Aktar': 'Import Background Settings' }[title] || 'Import'),
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    const raw = fs.readFileSync(r.filePaths[0], 'utf-8');
    // Notepad/PowerShell BOM'u: JSON.parse ilk karakterde düşer
    return { ok: true, data: JSON.parse(raw.replace(/^\uFEFF/, '')) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

/* Her sahne ayrı dosyaya: klasör sorulur. Klasörde aynı adlı dosya varsa
   üzerine yazılmaz, numaralı ad alır. */
ipcMain.handle('file:export-json-many', async (e, files) => {
  try {
    const list = (Array.isArray(files) ? files : []).slice(0, 500);
    if (!list.length) return { ok: false, error: 'EMPTY' };
    const r = await dialog.showOpenDialog(adminWin, {
      title: trUi('Dışa Aktarılacak Klasör', 'Export Folder'),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
    for (const f of list) {
      const base = path.basename(String(f && f.name || 'sahne.json')).replace(/\.json$/i, '');
      const text = JSON.stringify(f && f.data, null, 2);
      for (let n = 1; ; n++) {
        try {
          fs.writeFileSync(path.join(r.filePaths[0], base + (n > 1 ? ' (' + n + ')' : '') + '.json'), text, { encoding: 'utf-8', flag: 'wx' });
          break;
        } catch (err) { if (err.code !== 'EEXIST' || n > 999) throw err; }
      }
    }
    return { ok: true, path: r.filePaths[0], count: list.length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

const scenePacksOpened = new Map(); // token → dosya; yol panelden gelmez
ipcMain.handle('file:import-json-many', async (e, title) => {
  try {
    const r = await dialog.showOpenDialog(adminWin, {
      title: appLocale() === 'tr' ? (title || 'İçe Aktar') : ({ 'Sahneleri İçe Aktar': 'Import Scenes' }[title] || 'Import'),
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: trUi('Sahneler', 'Scenes'), extensions: ['json', fullBackup.SCENE_EXT.slice(1)] }],
    });
    if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
    // Bozuk bir dosya ötekileri düşürmesin: her biri kendi sonucunu taşır
    const files = r.filePaths.map((file) => {
      const name = path.basename(file);
      // Dosyalarıyla paket (#449): burada yalnız sahneler okunur, dosyalar seçimden sonra açılır
      if (path.extname(file).toLowerCase() === fullBackup.SCENE_EXT) {
        try {
          const s = fullBackup.inspect(file, fullBackup.SCENE_TYPE);
          const token = require('crypto').randomBytes(12).toString('hex');
          scenePacksOpened.set(token, file);
          return { name, ok: true, pack: token, data: { type: 'sv-scenes', scenes: s.list } };
        } catch (err) { return { name, ok: false, error: (err && err.code) || err.message, newer: !!err && err.code === 'FORMAT' }; }
      }
      try { return { name, ok: true, data: JSON.parse(fs.readFileSync(file, 'utf-8').replace(/^\uFEFF/, '')) }; } catch (err) { return { name, ok: false, error: err.message }; }
    });
    return { ok: true, files };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Görselleştirici -> admin (ses seviyesi göstergesi vb.)
// Yalnızca ilk pencerenin karesi dinlenir: her ekran ayrı kare gönderirse
// Dynamic Lighting ekran sayısı kadar hızlı güncellenir ve efektler bozulur.
/* MILKDROP: HER EKRANDA AYNI PRESET (#585).

   Her pencere, Spout/Syphon ve web çıkışı kendi otomatik geçiş sayacını
   koşturuyordu: rastgele sırada her ekran başka bir preset gösteriyordu.
   Artık seçimi TEK motor yapıyor — ölçer mesajı iletilen pencere, yani ilk
   görselleştirici penceresi, o yoksa Spout/Syphon penceresi, o da yoksa
   panel önizlemesi — ve seçimi tohumuyla birlikte diğerlerine gidiyor.

   Seçim değişince hemen, değişmezse 250 ms'de bir yollanıyor: izleyen,
   1,5 sn mesaj almazsa kendi sayacına dönüyor. "Her ekran kendi seçer"
   (`milkdropControl.independent`) açıkken hiç yollanmıyor. Panel
   önizlemesi ölçer mesajının kendisini izlediği için burada ayrıca yok. */
let mdFollowSent = { key: '', at: 0 };
function mdFollowOf(mp) {
  return { id: mp.id || null, name: mp.name || null, base: mp.base || '', cut: !!mp.cut,
    blend: typeof mp.blend === 'number' ? mp.blend : null, seed: Number.isInteger(mp.seed) ? mp.seed : null,
    /* Liderin önceden derlediği SIRADAKİ preset (#573): izleyenler de onu
       önceden derliyor, değişim geldiğinde hepsi aynı anda geçebiliyor. */
    next: typeof mp.next === 'string' ? mp.next : null,
    /* Liderin geçişi başlattığı an (#812, duvar saati): izleyen geç
       başladıysa geçişini öne alıp hizalanıyor. Anahtara girmiyor. */
    startedAt: Number.isFinite(mp.startedAt) ? mp.startedAt : null };
}
const mdFollowKey = (f) => [f.id, f.base, f.cut, f.blend, f.seed, f.next].join('|');
function relayMdFollow(sender, mp, mpLayers) {
  const layers = mpLayers && typeof mpLayers === 'object' ? mpLayers : null;
  if (!mp && !layers) return;
  const ctl = currentConfig && currentConfig.milkdropControl;
  if (ctl && ctl.independent === true) return;
  const follow = mdFollowOf(mp || {});
  /* Kendi geçişi olan katmanların payı aynı mesajda (#905): ekranlar katman katman aynı seçimi gösterir. */
  let key = mdFollowKey(follow);
  if (layers) {
    follow.layers = {};
    for (const id of Object.keys(layers)) {
      follow.layers[id] = mdFollowOf(layers[id] || {});
      key += ';' + id + '=' + mdFollowKey(follow.layers[id]);
    }
  }
  const now = Date.now();
  /* Yedek birincili izlerken kendi seçimini dağıtmaz (#540): ekranları
     birincilin seçimini alıyor (onPrimaryMessage). */
  if (red.role === 'backup' && red.follower && red.follower.follows() && now - red.mdFromPrimaryAt < 1500) return;
  if (key === mdFollowSent.key && now - mdFollowSent.at < 250) return;
  mdFollowSent = { key, at: now };
  for (const win of openWindows()) {
    if (win.webContents !== sender && followsProgram(win)) win.webContents.send('md-follow', follow);
  }
  for (const ts of textureShare.windows()) {
    if (ts.webContents !== sender && followsProgram(ts)) ts.webContents.send('md-follow', follow);
  }
  // Başka makinedeki web sayfasının saati ayrı: geçiş anı ona gitmiyor
  streamServer.broadcast({ type: 'md-follow', follow: redundancy.withoutStart(follow) }, 'overlay');
  /* Yedeğe preset içerik özeti ve seçim anı da gider (#812): yedek kendi
     presetinin aynı olup olmadığını bilsin; tohum (#585) zaten seçimde. */
  if (red.role === 'primary' && streamServer.peerCount()) {
    streamServer.sendPeers({ type: 'md-follow', follow: Object.assign({}, follow, { hash: mdPresetHash(follow.id) }) });
  }
}

// Kullanıcı presetinin içerik özeti; yerleşik preset uygulamayla gelir ('')
function mdPresetHash(id) {
  if (!id) return '';
  const p = presetsStore.get(id);
  if (!p || p.builtin) return '';
  const key = p.id + '|' + (p.updatedAt || 0);
  let fp = presetFpCache.get(key);
  if (!fp) { fp = showInventory.presetFp(p); presetFpCache.set(key, fp); }
  return fp;
}
/* Yedek: birincilin MilkDrop seçimi bu makinede aynı mı (#812). Preset yoksa
   pencere eski presette kalıyordu (milkdrop.js izleyici yolu) ve kimse
   bilmiyordu; artık durumda listelenir, paket kopyası giderir. */
function noteMdParity(follow) {
  const own = follow && follow.id ? presetForShow(follow.id) : null;
  const status = redundancy.mdParity(follow, own && !own.builtin ? showInventory.presetFp(own) : '');
  const id = String(follow && follow.id || '');
  if (!id) return;
  // Otomatik seçim değişti: önceki otomatik presetin uyarısı artık geçersiz
  let pruned = false;
  for (const [k, v] of Object.entries(red.parity)) if (v.via === 'auto' && k !== id) { delete red.parity[k]; pruned = true; }
  const prev = red.parity[id];
  if (!status) { if (prev && prev.via === 'auto') { delete red.parity[id]; pruned = true; } if (pruned) notifyRedundancySoon(); return; }
  if (prev && prev.status === status) { if (pruned) notifyRedundancySoon(); return; }
  red.parity[id] = { id, name: String(follow.name || id).slice(0, 120), status, via: 'auto', at: Date.now() };
  notifyRedundancySoon();
}

/* EL İLE SEÇİLEN PRESET DE DENETLENİR (#812, Windows'ta bulundu). Uyarı
   yalnız otomatik seçimde çıkıyordu: el ile seçilen (panel, klip destesi,
   AutoVJ, zaman çizelgesi — hepsi sahnenin `milkdrop.presetId`'sine ya da
   MilkDrop katmanının `presetId`'sine yazıyor) birincile özgü preset hiç
   kaydedilmiyordu. Bu yol birincilin penceresini beklemiyor: sahne
   kopyasıyla gelen kimlik ve kaynak burada yerel kütüphaneyle
   karşılaştırılıyor. Yerleşik presetler uygulamayla gelir, denetlenmez. */
let mdBuiltinIds = null;
function isMdBuiltin(id) {
  if (!mdBuiltinIds) {
    let list = [];
    try { list = require('../shared/presets-milkdrop.js'); } catch { list = []; }
    mdBuiltinIds = new Set((Array.isArray(list) ? list : []).map((p) => p && p.id).filter(Boolean));
  }
  return mdBuiltinIds.has(id) || /^md_caya_/.test(id);
}
function manualMdRefs(cfg) {
  const out = [];
  if (!cfg || typeof cfg !== 'object') return out;
  const md = cfg.milkdrop;
  if (md && typeof md.presetId === 'string' && md.presetId) out.push({ id: md.presetId, name: md.name, source: md.source });
  if (Array.isArray(cfg.layers)) {
    for (const l of cfg.layers) {
      if (l && l.type === 'milkdrop' && typeof l.presetId === 'string' && l.presetId) out.push({ id: l.presetId, name: l.name, source: '' });
    }
  }
  return out;
}
function noteMdManual(cfg) {
  const now = new Map();
  for (const r of manualMdRefs(cfg)) {
    if (isMdBuiltin(r.id) || now.has(r.id)) continue;
    const own = presetForShow(r.id);
    let status = '';
    if (!own) status = 'missing';
    else if (!own.builtin && typeof r.source === 'string' && r.source && typeof own.source === 'string' && own.source !== r.source) status = 'different';
    if (status) now.set(r.id, { id: r.id, name: String(r.name || (own && own.name) || r.id).slice(0, 120), status, via: 'manual' });
  }
  let changed = false;
  for (const [k, v] of Object.entries(red.parity)) if (v.via === 'manual' && !now.has(k)) { delete red.parity[k]; changed = true; }
  for (const [k, v] of now) {
    const p = red.parity[k];
    if (p && p.status === v.status) continue;
    red.parity[k] = Object.assign(v, { at: Date.now() });
    changed = true;
  }
  if (changed) notifyRedundancySoon();
  return now.size;
}

/* Görselleştirici penceresi ve Spout/Syphon yokken lider panel
   önizlemesi: seçimini buradan yolluyor ve yalnız web çıkışı izliyor. */
ipcMain.on('md-live', (e, mp, layers) => {
  if (openWindows().some(followsProgram) || textureShare.window()) return;
  relayMdFollow(e.sender, mp, layers);
});

ipcMain.on('audio-meter', (e, data) => {
  noteMcpLive(data);
  // Gösteri öncesi denetim (#545): her çıkışın kare hızı, ilk pencere süzgecinden önce
  // fps null: pencere ilk ölçümünü henüz bitirmedi (ilk saniye), 0 değil
  if (data && (Number.isFinite(data.fps) || data.fps === null)) {
    // strain/scale: panel önizlemesinin Otomatik kipi (shared/frame-strain.js)
    outputFps.set(e.sender.id, { fps: Number(data.fps) || 0, measuring: data.fps === null, paused: !!data.paused, cap: Number(data.fpsCap) || 0, at: Date.now(),
      strain: Number.isFinite(data.strain) ? data.strain : null, scale: Number.isFinite(data.autoScale) ? data.autoScale : 1 });
  }
  if (data && Number.isFinite(data.level)) lastMeterLevel = data.level;
  if (data && typeof data === 'object') {
    if (Number.isFinite(data.level)) oscLive.level = data.level;
    if (Number.isFinite(data.bass)) oscLive.bass = data.bass;
    if (Number.isFinite(data.mid)) oscLive.mid = data.mid;
    if (Number.isFinite(data.treble)) oscLive.treble = data.treble;
  }
  const primary = meterWindow();
  if (primary && e.sender !== primary.webContents) return;
  // Yalnız sabitli ekran açıksa onun preseti canlı sahnenin değil: önizlemeye ve ötekilere gitmez
  if (data && viewSceneSent.has(e.sender.id)) { delete data.mdPreset; delete data.mdLayers; }
  if (data && (data.mdPreset || data.mdLayers)) relayMdFollow(e.sender, data.mdPreset, data.mdLayers);
  /* Matris görüntüsü on binlerce bayt. Yönetici paneli bunu çizmiyor;
     DDP gönderimi kendi kopyasını alır. */
  const shot = data && data.matrixPixels ? {
    matrixPixels: data.matrixPixels,
    matrixSampleCols: data.matrixSampleCols,
    matrixSampleRows: data.matrixSampleRows,
  } : null;
  if (shot) {
    delete data.matrixPixels;
    delete data.matrixSampleCols;
    delete data.matrixSampleRows;
  }
  /* Panel önizlemesi (Otomatik): ölçer yalnız birincil pencereden gelir, karar bütün
     çıkışların en kötüsüyle verilir */
  if (data && typeof data === 'object') {
    let strain = null;
    let scale = 1;
    const at = Date.now();
    for (const v of outputFps.values()) {
      if (at - v.at > 3000) continue;
      if (v.strain != null && (strain == null || v.strain > strain)) strain = v.strain;
      if (v.scale < scale) scale = v.scale;
    }
    data.outStrain = strain;
    data.outScale = scale;
  }
  notifyAdmin('audio-meter', data);
  /* Çıkış yetkisi (#814): ışık ve OSC yalnız kapısı açıksa. Kapı yetki
     değişince bir kez hesaplanır (redAuth.gates); burada tek okuma. */
  const g = redAuth.gates;
  if (g.lighting) dynamicLighting.onAudioFrame(data, currentConfig);
  if (g.artnet && currentConfig && currentConfig.artnet && currentConfig.artnet.enabled) {
    artnet.send(currentConfig.artnet, data);
  }
  /* sACN, WLED (DDP) ve WLED ses senkronu: ağ ışık çıkışları Art-Net ile
     aynı yetki kapısından geçer; yedek makine aynı ışıklara ikinci kez
     yollamaz. Kapalıyken send() hiçbir şey yapmaz. */
  if (g.artnet && currentConfig) {
    if (currentConfig.sacn && currentConfig.sacn.enabled) sacn.send(currentConfig.sacn, data);
    if (currentConfig.wled && currentConfig.wled.enabled) {
      ddp.send(currentConfig.wled, shot ? Object.assign({}, data, shot) : data);
    }
    if (currentConfig.wledSync && currentConfig.wledSync.enabled) wledSync.send(currentConfig.wledSync, data);
  }
  if (g.oscOut && currentConfig && currentConfig.oscOut && currentConfig.oscOut.enabled) {
    oscOut.send(currentConfig.oscOut, data, oscOutContext());
  }
  /* OpenRGB, Dynamic Lighting ile AYNI görünüm ayarlarını kullanır
     (cfg.lighting): iki ayrı ayar olsaydı aynı masadaki iki aygıt iki
     farklı renk yakardı. Windows'ta ikisi birlikte de çalışabilir. */
  if (g.openrgb && currentConfig && currentConfig.openrgb && currentConfig.openrgb.enabled) {
    openrgb.send(currentConfig.openrgb, currentConfig.lighting, data, currentConfig);
  }
});

// Görselleştirici -> admin (durum/hata bilgisi)
ipcMain.on('visualizer-message', (e, msg) => {
  if (SMOKE) console.log('[VIS-MSG] ' + JSON.stringify(msg));
  notifyAdmin('visualizer-message', msg);
});

/* Masaüstünün açtığı kamera, OBS tarayıcı kaynağına kare olarak gider.
   Yayın sayfası getUserMedia çağırmaz. */
ipcMain.handle('cam-relay-claim', (e, key) => streamServer.claimCam(e.sender.id, key));
ipcMain.on('cam-relay-release', (e, key) => streamServer.releaseCam(e.sender.id, key));
ipcMain.on('cam-frame', (e, msg) => {
  if (!msg || msg.jpeg == null) return;
  if (!streamServer.touchCam(e.sender.id, msg.key)) return;
  const jpeg = Buffer.isBuffer(msg.jpeg) ? msg.jpeg : Buffer.from(msg.jpeg);
  streamServer.broadcastCam(msg.key, jpeg);
});
ipcMain.on('cam-status', (e, msg) => {
  if (!msg) return;
  streamServer.broadcastCamStatus(msg.key, msg.error, msg.ready);
});

// Ses giriş cihazlarını listele (renderer enumerateDevices sonucu admin'e iletilir)
ipcMain.on('report-audio-devices', (e, devices) => {
  if (SHOTS) return; // gerçek aygıt adları görüntüye girmesin
  notifyAdmin('audio-devices', devices);
});


// ----------------------------------------------------------------------------
// Studio presetleri (kullanıcının kendi görselleştirici/arkaplan tasarımları)
//
// Presetler settings.json'da DEĞİL, userData/presets/ altında ayrı dosyalarda
// tutulur; ayar dosyası her kaydırıcı hareketinde baştan yazıldığı için shader
// kaynağını oraya koymak gereksiz disk trafiği demekti.
// ----------------------------------------------------------------------------
function notifyAll(channel, payload) {
  if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send(channel, payload);
  sendToVisualizers(channel, payload);
}

/* PRESET YAYINI (#574). Önceden her kayıt bütün listeyi — kaynaklarıyla —
   panele, her pencereye, Spout/Syphon'a ve web istemcilerine yeniden
   gönderiyordu; 10.347 presette her değişim 116 MB ve ~2,4 sn ana süreç
   kilidi. Şimdi yalnız değişenler gidiyor (`presets-delta`); bütün liste
   yalnız sayfa açılırken isteniyor (`presets:list`). Web istemcilerine
   MilkDrop kaynakları hiç gitmiyor (stream-server.js `publicPresets`). */
/* Açık pencere listeyi isterken kaçırdığı yayını buradan tamamlıyor.
   Gövdeler en fazla 32 kayıt tutuluyor; büyük bir içe aktarımın kaynakları
   ikinci kez bellekte durmuyor — kaçıran sayfa listeyi yeniden istiyor. */
let presetGen = 0;
const presetJournal = [];

/* Seçili MilkDrop presetinin dosyası değişince ayardaki kopya da değişsin.
   Yoksa bir sonraki kaydırıcı eski kaynağı geri yazar ve ekran eski presete
   döner. Yapılandırmanın tamamı yeniden uygulanmıyor: ışık ve yakalama
   durur. */
function followActivePreset(upsert) {
  if (!currentConfig || !currentConfig.milkdrop || !upsert || !upsert.length) return;
  let changed = false;
  const follow = (md) => {
    const p = md && md.presetId ? upsert.find((x) => x && x.kind === 'milkdrop' && x.id === md.presetId && typeof x.source === 'string') : null;
    if (!p || p.source === md.source) return md;
    changed = true;
    return Object.assign({}, md, { source: p.source, name: p.name || md.name });
  };
  currentConfig.milkdrop = follow(currentConfig.milkdrop);
  // Kendi preseti olan katmanların metni ayrı kopya (#909)
  for (const l of Array.isArray(currentConfig.layers) ? currentConfig.layers : []) {
    if (l && l.settings && l.settings.milkdrop && l.settings.milkdrop.presetId) l.settings.milkdrop = follow(l.settings.milkdrop);
  }
  if (!changed) return;
  sendToVisualizers('config', currentConfig);
  notifyAdmin('external-config', currentConfig);
  streamServer.broadcast({ type: 'config', config: currentConfig });
  saveSettings(currentConfig);
}

function broadcastPresetDelta(upsert, remove) {
  const up = upsert || [];
  const rm = remove || [];
  if (!up.length && !rm.length) return;
  presetGen += 1;
  const bulk = up.length > 24;
  const lean = leanPresets(up);
  presetJournal.push({ gen: presetGen, upsert: bulk ? [] : lean, remove: rm, bulk: bulk });
  if (presetJournal.length > 32) presetJournal.shift();
  const delta = { upsert: lean, remove: rm, gen: presetGen };
  notifyAll('presets-delta', delta);
  streamServer.broadcast({ type: 'presets-delta', delta });
  try { if (linkSvc && linkSvc.sessionCount() > 0) linkSvc.broadcast({ ev: 'presets' }); } catch { /* bağlantı henüz yok */ }
  followActivePreset(up);
  scheduleCompare(); // yedekle gösteri karşılaştırması bayatladı (#541)
}

// Açılışta arka planda okunmuş olabilir; değilse okuma burada bitiyor
ipcMain.handle('presets:list', async () => {
  await presetsStore.warm();
  const list = presetsStore.list();
  /* `list()` yeni adı önbelleğe alır ama bunu yayınlamazsa diğer pencereler
     eski listede kalır. Aynı turda biriken fark burada gidiyor. */
  const disk = presetsStore.syncDisk();
  if (disk.upsert.length || disk.remove.length) broadcastPresetDelta(disk.upsert, disk.remove);
  // Yedek birincilin kopyasını çizerken paketteki eksik presetler (#812)
  return leanPresets(withOverlayPresets(list));
});
/* Metin yalnız gerektiğinde (#906): liste metinsiz gidiyor (preset-lean.js) */
ipcMain.handle('presets:source', async (e, id) => {
  const p = (await presetsStore.getAsync(String(id || ''))) || isolatedPreset(String(id || ''));
  return p && typeof p.source === 'string' ? p.source : '';
});
ipcMain.handle('presets:head', () => ({ gen: presetGen }));
ipcMain.handle('presets:since', (e, gen) => {
  const disk = presetsStore.syncDisk();
  if (disk.upsert.length || disk.remove.length) broadcastPresetDelta(disk.upsert, disk.remove);
  const g = Number(gen) || 0;
  if (presetJournal.length && g > 0 && g < presetJournal[0].gen) {
    return { gen: presetGen, reset: true, upsert: [], remove: [] };
  }
  const upsert = [];
  const remove = [];
  let bulk = false;
  for (const entry of presetJournal) {
    if (entry.gen <= g) continue;
    if (entry.bulk) bulk = true;
    else upsert.push.apply(upsert, entry.upsert);
    remove.push.apply(remove, entry.remove);
  }
  return { gen: presetGen, bulk, upsert, remove };
});
ipcMain.handle('presets:save', (e, preset) => {
  const r = presetsStore.save(preset);
  if (r.ok) broadcastPresetDelta([r.preset], []);
  return r;
});
ipcMain.handle('presets:delete', (e, id) => {
  const r = presetsStore.remove(id);
  if (r.ok) broadcastPresetDelta([], [String(id)]);
  return r;
});
/* Toplu kayıt parça parça (presets-store.js `saveManyAsync`); kaydeden
   sayfaya ilerleme gidiyor, yayın bir kez ve sonunda. */
ipcMain.handle('presets:save-many', async (e, list) => {
  const sender = e.sender;
  const saved = await presetsStore.saveManyAsync(list, (done, total) => {
    if (sender && !sender.isDestroyed()) sender.send('presets-progress', { done, total });
  });
  if (saved.length) broadcastPresetDelta(saved, []);
  return { ok: true, saved };
});
/* MilkDrop preset paketleri yüzlerce .milk dosyasından oluşur; tek tek
   almak kullanılmaz olurdu. Bu yüzden çoklu seçim ve klasör seçimi birlikte
   sunuluyor. Dosya sayısı ve toplam boyut sınırlanır: bir kullanıcının
   yanlışlıkla on binlerce dosyalık bir klasör seçmesi uygulamayı
   kilitlememeli. */
ipcMain.handle('presets:import-milk', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('MilkDrop Preseti İçe Aktar', 'Import MilkDrop Presets'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('MilkDrop presetleri', 'MilkDrop presets'), extensions: ['milk'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const out = [];
  let skipped = 0;
  let total = 0;
  for (const file of r.filePaths.slice(0, 600)) {
    try {
      const stat = fs.statSync(file);
      if (stat.size > 512 * 1024) { skipped++; continue; }
      total += stat.size;
      if (total > 24 * 1024 * 1024) { skipped++; continue; }
      const text = fs.readFileSync(file, 'utf-8');
      // Boş ya da preset olmayan dosya eklenmez (bkz. milkdrop-import looksLikePreset)
      if (!mdImport.looksLikePreset(text)) { skipped++; continue; }
      out.push({ name: path.basename(file, path.extname(file)), text });
    } catch { skipped++; }
  }
  return { ok: true, files: out, skipped: skipped + Math.max(0, r.filePaths.length - 600) };
});

/* Canlı kayıt sonucu. Tarayıcı WebM üretir; MP4 ve GIF dönüşümünü paketin
   içindeki ffmpeg yapar.

   GIF için iki geçiş gerekir: önce renk paleti çıkarılır, sonra o paletle
   kodlanır. Tek geçişte varsayılan 216 renklik web paleti kullanılır ve
   sonuç gözle görülür biçimde bantlanır. */
async function saveRecording(buffer, opts) {
  const o = opts || {};
  const fmt = o.format === 'mp4' ? 'mp4' : o.format === 'gif' ? 'gif' : 'webm';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const base = 'cayadev-' + stamp;
  const r = await dialog.showSaveDialog(adminWin, {
    title: trUi('Kaydı Kaydet', 'Save Recording'),
    defaultPath: path.join(app.getPath('videos') || app.getPath('downloads'), base + '.' + fmt),
    filters: [{ name: fmt.toUpperCase(), extensions: [fmt] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };

  const tmp = path.join(app.getPath('temp'), base + '.webm');
  try {
    fs.writeFileSync(tmp, Buffer.from(buffer));
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch { /* hiç oluşmadı */ }
    return { ok: false, error: 'geçici dosya yazılamadı: ' + err.message };
  }
  if (fmt === 'webm') {
    try {
      fs.copyFileSync(tmp, r.filePath);
      fs.unlinkSync(tmp);
      return { ok: true, path: r.filePath };
    } catch (err) {
      try { fs.unlinkSync(tmp); } catch { /* yok */ }
      return { ok: false, error: err.message };
    }
  }

  const ff = resolveFfmpeg();
  const run = (args) => new Promise((resolve) => {
    let proc;
    try { proc = spawn(ff, args, { windowsHide: true }); } catch (err) { resolve('ffmpeg başlatılamadı: ' + err.message); return; }
    let log = '';
    proc.stderr.on('data', (d) => { log += String(d); });
    proc.on('error', (err) => resolve(String(err.message)));
    proc.on('close', (code) => resolve(code === 0 ? '' : (log.split('\n').slice(-4).join(' ') || ('ffmpeg ' + code))));
  });

  // Yan dosyaya çevrilir: dönüştürme yarıda kalırsa seçilen adın eski içeriği bozulmaz
  const out = exportFormats.partialPath(r.filePath);
  let err = '';
  if (fmt === 'mp4') {
    err = await run(['-y', '-i', tmp, '-c:v', 'libx264', '-preset', 'medium', '-crf', '17',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  } else {
    const pal = path.join(app.getPath('temp'), base + '-pal.png');
    const fps = Math.max(5, Math.min(30, o.gifFps || 15));
    const width = Math.max(120, Math.min(1280, o.gifWidth || 640));
    const vf = 'fps=' + fps + ',scale=' + width + ':-1:flags=lanczos';
    err = await run(['-y', '-i', tmp, '-vf', vf + ',palettegen=stats_mode=diff', pal]);
    if (!err) {
      err = await run(['-y', '-i', tmp, '-i', pal, '-lavfi',
        vf + ' [x]; [x][1:v] paletteuse=dither=bayer:bayer_scale=3', out]);
    }
    try { fs.unlinkSync(pal); } catch { /* yoksay */ }
  }
  try { fs.unlinkSync(tmp); } catch { /* yoksay */ }
  if (!err) { try { fs.renameSync(out, r.filePath); } catch (e) { err = e.message; } }
  if (err) { try { fs.unlinkSync(out); } catch { /* hiç oluşmadı */ } return { ok: false, error: err }; }
  return { ok: true, path: r.filePath };
}

ipcMain.handle('record:save', async (e, a1, a2) => {
  const buffer = (a1 && (a1.data || a1.buffer)) ? (a1.data || a1.buffer) : a1;
  const opts = (a1 && a1.opts) ? a1.opts : a2;
  try {
    return await saveRecording(buffer, opts);
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
});

async function handleSnapshotSave(dataUrl) {
  const raw = String(dataUrl || '');
  const m = /^data:image\/\w+;base64,(.+)$/.exec(raw);
  if (!m) return { ok: false, error: 'PNG verisi geçersiz' };
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  // JPEG yalnız YouTube küçük resminden geliyor (#839): adı ve süzgeci ona göre
  const jpeg = /^data:image\/jpeg;/.test(raw);
  const r = await dialog.showSaveDialog(adminWin || BrowserWindow.getFocusedWindow(), {
    title: jpeg ? trUi('Küçük Resmi Kaydet', 'Save Thumbnail') : trUi('Anlık Görüntüyü Kaydet', 'Save Snapshot'),
    defaultPath: path.join(app.getPath('pictures') || app.getPath('downloads'),
      'cayadev-' + (jpeg ? 'thumbnail-' : '') + stamp + (jpeg ? '.jpg' : '.png')),
    filters: [jpeg ? { name: 'JPEG', extensions: ['jpg', 'jpeg'] } : { name: 'PNG', extensions: ['png'] },
      { name: trUi('Tüm Dosyalar', 'All Files'), extensions: ['*'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try {
    fs.writeFileSync(r.filePath, Buffer.from(m[1], 'base64'));
    return { ok: true, path: r.filePath };
  } catch (err) {
    return { ok: false, error: String(err.message) };
  }
}

ipcMain.handle('snapshot:save', async (e, payload) => {
  return await handleSnapshotSave((payload && payload.dataUrl) ? payload.dataUrl : payload);
});

/* YouTube küçük resmi (#839). Açık bir çıkış penceresi varsa karesi ondan,
   tam çözünürlükte alınıyor: panelin önizlemesi küçük (ölçüldü: 341×192)
   ve büyütmek ayrıntı eklemiyor. capturePage pencerenin GÖSTERDİĞİ
   pikselleri veriyor (WebGL tamponu sunulduktan sonra boş). 16:9'a ortadan
   kırpılıp 1280×720'ye indiriliyor, kalite 2 MB'ye sığana dek düşüyor.
   Çıkış penceresi yoksa { ok: false }: panel önizlemeden alıyor. */
ipcMain.handle('thumbnail:from-output', async () => {
  const R = require('../shared/recorder.js');
  const shown = [];
  for (const win of visualizerWins.values()) shown.push(win);
  if (floatingWin && !floatingWin.isDestroyed()) shown.push(floatingWin);
  for (const win of shown) {
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) continue;
    try {
      const ready = await win.webContents.executeJavaScript(VISUALIZER_READY_JS);
      if (!ready) continue;
      const image = await win.webContents.capturePage();
      if (!image || image.isEmpty()) continue;
      const sz = image.getSize();
      const c = R.coverRect(sz.width, sz.height, R.THUMB.w, R.THUMB.h);
      const crop = { x: Math.round(c.x), y: Math.round(c.y), width: Math.round(c.w), height: Math.round(c.h) };
      const fit = image.crop(crop).resize({ width: R.THUMB.w, height: R.THUMB.h, quality: 'best' });
      const pick = R.pickJpeg((q) => 'data:image/jpeg;base64,' + fit.toJPEG(Math.round(q * 100)).toString('base64'));
      return { ok: true, dataUrl: pick.url, bytes: pick.bytes, source: [sz.width, sz.height] };
    } catch (err) { /* bu pencerede henüz kare yok */ }
  }
  return { ok: false };
});

ipcMain.handle('presets:open-folder', () => {
  shell.openPath(presetsStore.dir());
  return true;
});

// Metin tabanlı içe aktarma (Shadertoy .glsl / ISF .fs / MilkDrop .milk)
ipcMain.handle('presets:import-text', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Shader / Preset İçe Aktar', 'Import Shader / Preset'),
    properties: ['openFile'],
    filters: [
      { name: trUi('Shader, preset ve söz dosyaları', 'Shader, preset and lyrics files'), extensions: ['glsl', 'fs', 'frag', 'txt', 'milk', 'json', 'svpreset', 'svpack', 'lrc', 'srt'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  const file = r.filePaths[0];
  try {
    const stat = fs.statSync(file);
    if (stat.size > 2 * 1024 * 1024) return { ok: false, error: 'FILE_TOO_LARGE' };
    return {
      ok: true,
      name: path.basename(file, path.extname(file)),
      ext: path.extname(file).toLowerCase(),
      text: fs.readFileSync(file, 'utf-8'),
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

/* Studio kodunu dışarıdaki bir düzenleyicide yazma (#408). `seed` verilirse kod önce seçilen
   yeni dosyaya yazılır, verilmezse var olan bir dosya açılır; ikisinde de dosya izlenir. */
const shaderFile = require('./shader-file').createWatcher({
  send: (d) => { if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('studio-file', d); },
});
ipcMain.handle('studio:watch-file', async (e, seed) => {
  const filters = [
    { name: trUi('GLSL shader', 'GLSL Shader'), extensions: ['glsl', 'frag', 'fs', 'txt'] },
    { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
  ];
  if (seed && typeof seed.text === 'string') {
    const r = await dialog.showSaveDialog(adminWin, {
      title: trUi('Shader Kodunu Dosyaya Yaz ve İzle', 'Write Shader Code to a File and Watch It'),
      defaultPath: String(seed.name || 'shader').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').trim().slice(0, 60) + '.glsl',
      filters,
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    return shaderFile.start(r.filePath, seed.text);
  }
  const r = await dialog.showOpenDialog(adminWin, { title: trUi('İzlenecek Shader Dosyası', 'Shader File to Watch'), properties: ['openFile'], filters });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  return shaderFile.start(r.filePaths[0]);
});
ipcMain.handle('studio:unwatch-file', () => { shaderFile.stop(); return true; });

// ----------------------------------------------------------------------------
// Yayın sunucusu (OBS tarayıcı kaynağı + mobil kumanda)
// ----------------------------------------------------------------------------

// Kumandanın sabit ağaç ve adlı eylem komutları: doğrulama remote-commands.js'te
const remoteCommands = require('./remote-commands');

// Uzaktan kumandanın değiştirmesine izin verilen ayar yolları.
// Liste kasıtlı olarak dar: yayın sunucusu ayarları, kontrol yüzeyleri ve dosya
// yolları telefondan değiştirilemez. Gelen mesajlar VERİDİR, komut değil.
const REMOTE_ALLOWED = [
  '_activeSceneId',
  'audio.sensitivity', 'audio.smoothing', 'audio.bassBoost',
  'visualizer.', 'background.', 'logo.opacity', 'logo.scale', 'logo.pulse',
  'power.fpsCap', 'power.renderScale', 'power.pauseOnSilence',
  'custom.visualizerId', 'custom.backgroundId', 'feedback.',
  'media.opacity', 'media.enabled', 'media.kaleido', 'media.hue',
];

/* Kumandanın yazdığı sayıların güvenli aralığı. Üst sınırlar panelin
   genişletilmiş aralığı (5×) kadar. Eskiden değer olduğu gibi yazılıyordu:
   power.fpsCap = 0.01 görüntüyü ~100 sn'de bir kareye düşürüyordu (#695).
   Önek yolları (visualizer., background., feedback.) çok alanlı; onları
   görselleştirici kendisi sıkıştırıyor. */
const REMOTE_RANGES = {
  'audio.sensitivity': [0, 20], 'audio.smoothing': [0, 0.99], 'audio.bassBoost': [0, 20],
  'logo.opacity': [0, 1], 'logo.scale': [0.01, 3], 'logo.pulse': [0, 5],
  'power.fpsCap': [0, 1000], 'power.renderScale': [0.1, 1],
  'media.opacity': [0, 1], 'media.kaleido': [0, 60], 'media.hue': [-360, 360],
};
function remoteNumber(p, v) {
  if (typeof v !== 'number') return v;
  if (!Number.isFinite(v)) return undefined;
  const r = REMOTE_RANGES[p];
  if (!r) return v;
  let x = Math.min(r[1], Math.max(r[0], v));
  // 0 = ekranla eşitle; sıfırın üstünde çok küçük bir sınır görüntüyü dondurur
  if (p === 'power.fpsCap' && x > 0 && x < 10) x = 10;
  return x;
}

function remotePathAllowed(p) {
  if (typeof p !== 'string' || p.length > 120) return false;
  if (p.includes('__proto__') || p.includes('prototype') || p.includes('constructor')) return false;
  return REMOTE_ALLOWED.some((pref) => (pref.endsWith('.') ? p.startsWith(pref) : p === pref));
}

/* Kumanda yığın açıkken (bkz. layers.js "GENEL KONTROLLER YIĞINDA"): mod
   ve arkaplan düğmeleri ilk canlı katmanın türünü değiştirir, kaydırıcılar
   katmanın kendi değerine de yazar. Eskiden yalnız genel alan yazılıyordu;
   yığında ekran hiç değişmiyordu. Kural panelinkiyle aynı dosyadan. */
let layersHelpers;
function stackHelpers() {
  if (layersHelpers === undefined) {
    try { layersHelpers = require('../visualizer/layers.js'); } catch { layersHelpers = null; }
  }
  return layersHelpers;
}
function setRemotePath(cfg, p, value) {
  const L = stackHelpers();
  const stack = !!L;
  if (stack && p === 'visualizer.type') { L.adoptVisualizer(cfg, { type: value }); return; }
  if (stack && p === 'background.type') { L.adoptBackground(cfg, { type: value }); return; }
  setConfigPath(cfg, p, value);
  if (stack) {
    const eff = L.effectivePath(cfg, p);
    if (eff !== p) setConfigPath(cfg, eff, value);
  }
}

function setConfigPath(obj, p, value) {
  const keys = p.split('.');
  let node = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (typeof node[keys[i]] !== 'object' || node[keys[i]] === null) node[keys[i]] = {};
    node = node[keys[i]];
  }
  node[keys[keys.length - 1]] = value;
}

// Web istemcisinden gelen komut: doğrula, uygula, herkese yay.
function applyRemoteCommand(msg, client) {
  if (!currentConfig) return;
  if (client && client.kind !== 'remote') return;
  // Öbür kopyalara da (eşten gelen `relayed` komut bir daha aktarılmaz)
  peerRelay.forward(msg);
  if (msg.action === 'openVisualizer') {
    // Kullanıcının seçtiği tüm ekranlar; eski kayıtlarda tek kimlik olabilir
    const d = currentConfig.display || {};
    openVisualizer(Array.isArray(d.ids) && d.ids.length ? d.ids : d.id);
    return;
  }
  if (msg.action === 'closeVisualizer') {
    closeVisualizer();
    return;
  }

  if (msg.action === 'osc') {
    const m = remoteCommands.oscMessage(msg, currentConfig, oscTree);
    if (m) notifyAdmin('osc-message', { messages: [m], source: 'remote' });
    return;
  }
  if (msg.action === 'run') {
    if (remoteCommands.actionAllowed(msg.id)) notifyAdmin('remote-action', msg.id);
    return;
  }

  if (msg.action === 'scene') {
    const scene = (currentConfig.scenes || []).find((s) => s.id === msg.id);
    if (!scene || !scene.data) return;
    currentConfig._activeSceneId = scene.id;
    const keepTransparent = !!(currentConfig.background && currentConfig.background.transparent);
    const keepKey = currentConfig.background && currentConfig.background.transparentKey;
    const keepCover = currentConfig.background && currentConfig.background.coverTaskbar;
    for (const key of ShowKeys.SCENE) {
      if (scene.data[key] !== undefined) currentConfig[key] = JSON.parse(JSON.stringify(scene.data[key]));
    }
    if (currentConfig.background) {
      currentConfig.background.transparent = keepTransparent;
      if (keepKey != null) currentConfig.background.transparentKey = keepKey;
      if (keepCover != null) currentConfig.background.coverTaskbar = !!keepCover;
    }
  } else if (msg.action === 'blackout') {
    /* Karartmayı PANEL yapar, telefon değil.

       Telefon yalnızca arkaplan ve görselleştirici türünü değiştirebiliyordu;
       katman yığını açıkken sahne katmanlardan çizildiği için ekran hiç
       kararmıyordu — panik düğmesi tam ihtiyaç anında işe yaramıyordu.
       Katman listesini uzaktan yazılabilir yapmak yerine (izinli yollar
       kasıtlı olarak dar) paneldeki tek gerçek uygulamaya devrediliyor;
       böylece geri yükleme durumu da tek yerde kalıyor. */
    notifyAdmin('remote-action', 'blackout');
    return;
  } else if (msg.action === 'set') {
    if (!remotePathAllowed(msg.path)) return;
    const v = msg.value;
    const okType =
      typeof v === 'number' ||
      typeof v === 'boolean' ||
      (typeof v === 'string' && v.length <= 64) ||
      (Array.isArray(v) && v.length <= 8 && v.every((x) => typeof x === 'string' && x.length <= 16));
    if (!okType) return;
    const safe = remoteNumber(msg.path, v);
    if (safe === undefined) return;
    setRemotePath(currentConfig, msg.path, safe);
  } else {
    return;
  }

  saveSettings(currentConfig);
  sendToVisualizers('config', currentConfig);
  notifyAdmin('external-config', currentConfig); // panel kendi kopyasını tazelesin
  streamServer.broadcast({ type: 'config', config: currentConfig });
  lightingSet(currentConfig.lighting).catch(() => {});
  linkConfigSync(null); // web kumandasının yerinde değiştirdiği ayar telefonlara da
}

/* KUMANDANIN CANLI ÖZETİ: seviye, tempo, çizelge ve karartma. Yapılandırmada olmayan,
   saniyede birkaç kez değişen şeyler. Yalnız kumanda bağlıyken ve değişince gider. */
let remoteLiveSent = '';
const remoteLiveTimer = setInterval(() => {
  if (!currentConfig || !streamServer.remoteCount || streamServer.remoteCount() < 1) { remoteLiveSent = ''; return; }
  let state;
  try { state = remoteCommands.liveState(oscOutContext(), mcpLive, Date.now()); } catch { return; }
  const key = JSON.stringify(state);
  if (key === remoteLiveSent) return;
  remoteLiveSent = key;
  streamServer.broadcast({ type: 'live', state }, 'remote');
}, 200);
if (remoteLiveTimer.unref) remoteLiveTimer.unref();

/* Kumandadaki mod karosunun resmi: uygulamayla gelen ya da çalışma anında çizilmiş dosya.
   İstemci yalnız tür adı yollar; anahtar burada hesaplanır, yol yanıtta yoktur. */
let remoteThumbCtx = null;
function remoteModeThumb(kind, type) {
  if (modeThumbsLib.KINDS.indexOf(kind) < 0 || typeof type !== 'string' || !/^[A-Za-z0-9_-]{1,48}$/.test(type)) return null;
  try {
    if (!remoteThumbCtx) remoteThumbCtx = modeThumbsLib.context(path.join(__dirname, '..', '..'));
    const key = modeThumbsLib.keyOf(remoteThumbCtx, kind, type);
    return key ? modeThumbsLib.fileForModeUrl(modeThumbShippedDir(), modeThumbDir(), modeThumbsLib.urlOf(key)) : null;
  } catch { return null; }
}

// ----------------------------------------------------------------------------
// Telefon bağlantısı (#1054, docs/PHONE-LINK.md). Kimlik ve cihaz anahtarları ayar dosyasında
// değil, ayrı dosyada; işletim sisteminin korumasıyla (safeStorage) şifreli. Yedeğe ve
// yedeklilik eşine gitmez: anahtar başka makineye taşınmasın.
// ----------------------------------------------------------------------------
const phoneLinkFile = () => path.join(app.getPath('userData'), 'phone-link.json');
const linkProtect = {
  seal: (buf) => {
    const { safeStorage } = require('electron');
    try {
      if (safeStorage.isEncryptionAvailable()) return 'e:' + safeStorage.encryptString(Buffer.from(buf).toString('base64')).toString('base64');
    } catch { /* korumasız sisteme düş */ }
    return 'p:' + Buffer.from(buf).toString('base64');
  },
  unseal: (s) => {
    const t = String(s || '');
    if (t.startsWith('e:')) return Buffer.from(require('electron').safeStorage.decryptString(Buffer.from(t.slice(2), 'base64')), 'base64');
    if (t.startsWith('p:')) return Buffer.from(t.slice(2), 'base64');
    return null;
  },
};
let linkSvc = null;
let phoneLinkOn = false;
const linkDisc = linkDiscovery.create();
function phoneLinkCfg() {
  const p = (currentConfig && currentConfig.phoneLink) || {};
  const a = p.audioIn && typeof p.audioIn === 'object' ? p.audioIn : {};
  return {
    enabled: p.enabled === true, discoverable: p.discoverable !== false,
    // Telefonun sesi ses girişi (B4): device boş = hangi telefon gönderirse
    audioIn: {
      enabled: a.enabled === true, device: typeof a.device === 'string' ? a.device.slice(0, 64) : '', fallback: a.fallback !== false,
      delayMs: Number.isFinite(Number(a.delayMs)) ? Math.max(0, Math.min(500, Math.round(Number(a.delayMs)))) : 0,
      play: a.play === true, // telefonun sesini PC hoparlöründen de çal (ses düzeyi ve aygıt: ses köprüsünün ayarı)
      gain: linkPhone.clampGain(a.gain == null ? 1 : a.gain), // 1 = gelen düzey, 2 = iki kat
      lossless: a.lossless === true, // kapalı: hızlı yol (paket dolunca atılır). açık: paket atılmaz, gecikme birikebilir
      syncDelay: a.syncDelay !== false, // kayıpsızdayken görüntü, söz ve şarkı saati aynı gecikmeyle gelir
    },
  };
}
function phoneLinkService() {
  if (linkSvc) return linkSvc;
  const pkg = require('./show-package');
  linkSvc = phoneLinkLib.createService({
    stream: streamServer,
    store: {
      read: () => pkg.readJson(phoneLinkFile()),
      write: (o) => { try { pkg.writeJsonAtomic(phoneLinkFile(), o); } catch (e) { console.warn('[phone-link] kaydedilemedi:', e && e.message); } },
    },
    protect: linkProtect,
    notify: (ch, p) => notifyAdmin(ch, p),
    pcName: () => require('os').hostname().slice(0, 60),
    addresses: () => streamServer.lanAddresses(),
    port: () => streamServer.status().port || 0,
    running: () => !!streamServer.status().phoneLink,
    gate: () => linkGate(),
    onSessionClose: (client) => { linkHeldDrop(client); phoneAudioDrop(client); linkWatchDrop(client); linkUploads().dropOwner(client); },
    onAudio: (client, buf, device) => phoneAudioPacket(client, buf, device),
    extra: () => ({ audioIn: phoneAudioStatus() }),
    ops: Object.assign({
      // Bağlantıyı doğrulayan kısa özet
      'state.get': (args, ctx) => ({
        /* Telefonun sesi giriş mi (PC'deki anahtar): telefon "PC'ye gönder"i buna göre açar ya
           da kapatır. mine: bu telefon için (belirli bir telefon seçiliyse yalnız o). */
        audioIn: (() => {
          const a = phoneLinkCfg().audioIn;
          const me = String((ctx && ctx.device && ctx.device.id) || '');
          return { enabled: !!a.enabled, mine: !!a.enabled && (!a.device || a.device === me), state: phoneAudio.input ? phoneAudio.input.state : 'off', play: a.play === true, fallback: a.fallback !== false, delayMs: a.delayMs, gain: a.gain, lossless: a.lossless === true, syncDelay: a.syncDelay !== false, audioDelayMs: linkPcmDelayMs };
        })(),
        app: app.getVersion(),
        platform: process.platform,
        docVersion: (currentConfig && currentConfig.docVersion) || 0,
        activeScene: (currentConfig && currentConfig._activeSceneId) || null,
        scenes: ((currentConfig && currentConfig.scenes) || []).map((s) => ({ id: s.id, name: s.name })),
        standby: !!linkGate(),
      }),
      // Ayar aynası (B2/B3): telefonun Canlı ve düzenleme sayfaları bunu okur
      'config.get': () => linkConfigSnapshot(),
      'live.get': () => ({ meter: linkMeter(), show: linkLiveShow.last }),
      // Çalan parça, ona uyan sözler ve söz saati (telefon PC'nin sahnesini çizerken)
      'song.get': () => linkSongState(),
      /* Kapak ayrı ve küçük: sözlerle birlikte giden parça iletisi düşünce
         telefon bunu şarkı boyunca sorar. Bayt her çağrıda durur. */
      'song.art': () => {
        const s = linkSongState();
        const np = s && s.np;
        return { title: (np && np.title) || '', artist: (np && np.artist) || '', artwork: (np && np.artwork) || '' };
      },
      /* Gösterinin başvurduğu logo kitaplığı öğesi. Ayar aynası yalnız kimliği
         taşır; telefon yerelde bulamazsa baytı buradan alır. Başvurulmayan
         ya da 8 MB üstü dosya gitmez. */
      'logo.get': (args) => {
        const r = linkLogos.serveLogo(currentConfig || {}, args && args.id, (id) => {
          const info = logoLibrary.fileInfo(logoLibDir(), id);
          if (!info) return null;
          if (info.size > linkLogos.MAX_LINK_BYTES) return { size: info.size };
          const rec = logoLibrary.read(logoLibDir(), id);
          if (!rec || !rec.b64) return null;
          return { id: rec.id, mime: rec.mime, b64: rec.b64, size: info.size };
        });
        if (r.error) throw Object.assign(new Error(r.error), { code: r.error });
        return { id: r.id, mime: r.mime, b64: r.b64 };
      },
      /* Seçici önizlemesi. logo.get yalnız gösterinin başvurduğu kimliği verir;
         listelenen ama henüz kullanılmayan logo o yüzden boş kalıyordu. */
      'library.logo': (args) => {
        const info = logoLibrary.fileInfo(logoLibDir(), args && args.id);
        if (!info) throw Object.assign(new Error('missing'), { code: 'missing' });
        if (info.size > linkLogos.MAX_LINK_BYTES) throw Object.assign(new Error('too-big'), { code: 'too-big' });
        const rec = logoLibrary.read(logoLibDir(), args.id);
        if (!rec || !rec.b64) throw Object.assign(new Error('missing'), { code: 'missing' });
        return { id: rec.id, mime: rec.mime, b64: rec.b64 };
      },
      /* Önizleme (B5). "Gerçek görüntü": çıkışın gösterdiği kare, 480 px JPEG (MCP sv_get_preview
         ile aynı yol). "Akıcı": telefon PC'nin ayarını kendisi çizer, sesi audio.watch ile alır. */
      /* Kare 250 ms paylaşılır: gösteri makinesinde ekran yakalama ve JPEG ana süreçte; birden çok
         telefon "gerçek görüntü" izlerken her biri ayrı yakalatmasın. Aynı anda gelen istek
         süren yakalamayı bekler. */
      'preview.get': () => linkPreviewShot(),
      'audio.watch': (args, ctx) => {
        if (typeof args.on !== 'boolean' || !ctx || !ctx.client) throw Object.assign(new Error('bad-args'), { code: 'bad-args' });
        return linkWatchSet(ctx.client, args.on);
      },
      /* Telefonun sesini bu bilgisayarın ses girişi yap (tam düzey). Ayar panelin yolundan:
         panel tek yazar. Açınca giriş isteyen telefona bağlanır. */
      'nowplaying.set': (args) => {
        const m = linkAudio.cleanMeta(args, phoneAudio.meta, Date.now());
        if (!m) throw Object.assign(new Error('bad-args'), { code: 'bad-args' });
        const before = phoneAudio.meta;
        phoneAudio.meta = m;
        const same = before && before.has === m.has && before.title === m.title && before.artist === m.artist && before.artwork === m.artwork
          && before.playing === m.playing && Math.abs(before.position - m.position) < 2;
        /* Parça bitince de ekran güncellensin. Yalnız `has` iken iletmek,
           telefon boşalınca PC'de eski adı ve kapağı bırakıyordu. */
        const show = !!(phoneAudio.input && phoneAudio.input.useBridge);
        if (show && !same && (m.has || (before && before.has))) forwardBridgeMeta(m);
        return { shown: phoneMetaShown() };
      },
      'audio.bridge': (args, ctx) => {
        if (typeof args.on !== 'boolean') throw Object.assign(new Error('bad-args'), { code: 'bad-args' });
        const cur = phoneLinkCfg().audioIn;
        const delay = Number(args.delayMs);
        /* play ve gecikme telefonda da yönetilir. Yalnız aç/kapa gelince PC'deki
           hoparlör ve gecikme seçimi silinmesin. */
        const next = {
          enabled: args.on,
          device: args.on ? String((ctx && ctx.device && ctx.device.id) || '') : cur.device,
          fallback: typeof args.fallback === 'boolean' ? args.fallback : cur.fallback !== false,
          play: typeof args.play === 'boolean' ? args.play : cur.play === true,
          delayMs: Number.isFinite(delay) ? Math.max(0, Math.min(500, Math.round(delay))) : cur.delayMs,
          gain: args.gain == null ? cur.gain : linkPhone.clampGain(args.gain),
          lossless: typeof args.lossless === 'boolean' ? args.lossless : cur.lossless === true,
          syncDelay: typeof args.syncDelay === 'boolean' ? args.syncDelay : cur.syncDelay !== false,
        };
        const pl = Object.assign({}, (currentConfig && currentConfig.phoneLink) || {}, { audioIn: next });
        return linkPanelRun('patch', { patch: { phoneLink: pl }, final: true }).then(() => { syncCapture(); return phoneAudioStatus(); });
      },
    }, linkControlOps(), linkEditOps(), linkManageOps()),
  });
  return linkSvc;
}

/* Bağlantının ortak kapısı (izle dışındaki her işlem, phone-link-service gate). Yedek rolünde
   birincili izlerken görüntü birincilden gelir: telefonun yazdığı ezilir ya da iki kopya ayrışır.
   Öz test ölçerken panelin gönderimleri de bekletiliyor (smokeHold). */
function linkGate() {
  if (smokeHold) return 'busy';
  if (red.role === 'backup' && red.follower && red.follower.follows()) return 'standby';
  return '';
}

/* CANLI DENETİM (B2): istek src/main/link-live.js'te doğrulanır, panelde tek girişten uygulanır
   (src/admin/link-live.js). Panele giden kod yalnız denetlenmiş veriden JSON olarak kurulur. */
function linkControlOps() {
  const run = (op, args) => {
    const p = linkLive.plan(op, args, currentConfig || {}, oscTree, remoteCommands.ACTIONS);
    return p.kind === 'osc' ? linkPanelRun('osc', { message: p.message }) : linkPanelRun(p.op, p.args);
  };
  const out = {};
  for (const op of ['scene.apply', 'cue.set', 'blackout', 'tbar', 'master.set', 'mixer.set', 'deck.trigger', 'deck.stop',
    'macro.set', 'tempo.set', 'tempo.tap', 'autovj.toggle', 'milkdrop.nav', 'timeline.transport', 'run']) {
    out[op] = (args) => run(op, args);
  }
  out.momentary = (args, ctx) => linkHeldSet(ctx && ctx.client, linkLive.plan('momentary', args, currentConfig || {}, oscTree, remoteCommands.ACTIONS).args.list);
  return out;
}

/* AYARLAR, ÇIKIŞLAR, KAYIT, DIŞA AKTARMA, KİTAPLIK, DOSYA (B6). Hiçbir işlem telefondan yol
   almaz: çıkış klasörü bu makinenin, şarkı telefondan gönderilmiş dosyanın kimliği, kitaplık
   öğesi kendi kimliği. Telefonun dosyaları uygulamanın link-uploads klasörüne yazılır
   (src/main/link-upload.js), kitaplığa alınınca silinir; açılışta artakalan temizlenir. */
let linkUp = null;
/* Telefon ↔ PC video başvurusu (link-media.js): kitaplık kimliği ortak dil */
let linkMedia = null;
// Telefon yamasının yol kuralı (link-guard.js check opts)
const linkGuardOpts = {
  seen: new Set(),
  // Video kitaplığı ve telefonun yolladığı çizelge sesi (file.end o klasörün adresini döner)
  allow: (p) => [mediaLibDir(), path.join(app.getPath('userData'), 'timeline-audio')].some((dir) => {
    const rel = path.relative(dir, p);
    return !!rel && !path.isAbsolute(rel) && rel.split(/[\\/]/)[0] !== '..';
  }),
};
function linkMediaApi() {
  if (!linkMedia) linkMedia = linkMediaLib.createLinkMedia({ library: mediaLibrary, libDir: () => mediaLibDir(), mediaUrl });
  return linkMedia;
}
/* PC'den telefona yazı tipi (link-fonts.js, #1176): kitaplık ve paket katmanı, gösterideki gibi */
let linkFonts = null;
function linkFontsApi() {
  // Sistem yüzleri: metin PC'ye kurulu bir yazı tipiyle seçildiyse (kimliksiz) telefon aileyle ister
  if (!linkFonts) linkFonts = require('./link-fonts').createLinkFonts({
    faces: () => fontFacesForShow(),
    bytes: (id) => fontBytesForShow(id),
    system: async () => (await fontLibrary.scanSystemFonts({ cachePath: FONT_SCAN_CACHE })).faces,
  });
  return linkFonts;
}
const linkUploadsDir = () => path.join(app.getPath('userData'), 'link-uploads');
function linkUploads() {
  if (!linkUp) {
    try { fs.rmSync(linkUploadsDir(), { recursive: true, force: true }); } catch { /* kilitli */ }
    linkUp = linkUpload.createUploads({ dir: linkUploadsDir() });
  }
  return linkUp;
}
const linkSongs = new Map(); // dışa aktarma için gönderilen şarkılar: kimlik → dosya
let linkExportLast = null;
let linkExportAt = 0;
function linkExportNote(p) {
  linkExportLast = Object.assign({ at: Date.now() }, p || {});
  const t = Date.now();
  const phase = p && p.phase;
  if (!linkSvc || linkSvc.sessionCount() < 1) return;
  if (phase === 'render' && t - linkExportAt < 1000) return;
  linkExportAt = t;
  linkSvc.broadcast({ ev: 'export', p: linkExportLast });
}
/* Bilgisayarın güncelleme durumu telefona (izin listesiyle): sürüm, yeni sürüm, son denetim.
   Dosya yolu, indirme adresi ve sürüm notu gönderilmez; sürüm sayfası yalnız github.com. */
function linkUpdateState() {
  const s = updateState || {};
  const url = typeof s.releaseUrl === 'string' && /^https:\/\/github\.com\//.test(s.releaseUrl) ? s.releaseUrl.slice(0, 300) : '';
  const err = s.status === 'error' ? s.error : s.checkError;
  return {
    status: String(s.status || 'idle'),
    current: app.getVersion(),
    latest: typeof s.latest === 'string' ? s.latest.slice(0, 40) : '',
    name: typeof s.name === 'string' ? s.name.slice(0, 120) : '',
    publishedAt: typeof s.publishedAt === 'string' ? s.publishedAt.slice(0, 40) : '',
    releaseUrl: url,
    skipped: !!s.skipped,
    installable: !!s.installable,
    checkedAt: Number(s.checkedAt) || 0,
    error: err ? String(err).slice(0, 120) : '',
    mode: updateMode(),
    auto: UPDATE_AUTO,
  };
}
let linkUpdateAt = 0;
let linkUpdateLast = '';
function linkUpdateNote() {
  if (!linkSvc || linkSvc.sessionCount() < 1) return;
  const st = linkUpdateState();
  const t = Date.now();
  // İndirme ilerlemesi sık gelir: durum değişmedikçe saniyede en çok bir kez
  if (st.status === linkUpdateLast && t - linkUpdateAt < 1000) return;
  linkUpdateAt = t;
  linkUpdateLast = st.status;
  linkSvc.broadcast({ ev: 'updates', state: st });
}
function linkDisplayIds(raw) {
  const known = new Set(getDisplayList().map((d) => d.id));
  const ids = [];
  const list = Array.isArray(raw) ? raw : (raw == null || raw === '' ? [] : [raw]);
  for (const x of list) {
    const n = Number(x);
    if (!known.has(n) || ids.indexOf(n) >= 0) continue;
    ids.push(n);
  }
  return ids;
}
function linkRememberDisplays(ids) {
  if (!currentConfig) return;
  const prev = currentConfig.display && typeof currentConfig.display === 'object' ? currentConfig.display : {};
  let prints = prev.prints || {};
  try {
    const match = require('../shared/display-match');
    if (match && match.prints) prints = match.prints(ids, getDisplayList());
  } catch { /* iz yoksa kimlik yeter */ }
  currentConfig.display = Object.assign({}, prev, {
    ids: ids.slice(), id: ids.length ? ids[0] : null, chosen: true, prints,
  });
  saveSettings(currentConfig);
  notifyAdmin('external-config', currentConfig);
  linkConfigSync(['display']);
}
function linkManageOps() {
  const bad = (code) => Object.assign(new Error(code || 'bad-args'), { code: code || 'bad-args' });
  const ID = /^[A-Za-z0-9_.:-]{1,80}$/;
  const adminRun = (js) => mcpAdminCall(js).then((r) => {
    if (r && r.ok === false) throw bad(/^[a-z-]{1,32}$/.test(String(r.error || '')) ? r.error : 'failed');
    return r || { ok: true };
  });
  const exportDir = () => path.join(app.getPath('videos'), 'SoundVisualizer');
  return {
    // Ekranlar ve çıkışlar (yalnız bu makinenin ekran kimlikleri)
    'updates.state': () => linkUpdateState(),
    // PC'deki "Şimdi denetle" ile aynı (elle denetim kip kapalıyken de çalışır)
    'updates.check': () => runUpdateCheck(true).then(() => linkUpdateState(), () => linkUpdateState()),
    'output.list': () => ({
      displays: getDisplayList().map((d) => ({ id: d.id, label: d.label, width: d.size && d.size.width, height: d.size && d.size.height, primary: !!d.isPrimary })),
      open: Array.from(visualizerWins.keys()),
      floating: floatingIsOpen(),
      selected: (currentConfig && currentConfig.display && currentConfig.display.ids) || [],
    }),
    'output.open': (args) => {
      const ids = linkDisplayIds(args && args.ids);
      if (Array.isArray(args && args.ids) && !ids.length) throw bad();
      const d = (currentConfig && currentConfig.display) || {};
      const use = ids.length ? ids : linkDisplayIds(Array.isArray(d.ids) && d.ids.length ? d.ids : d.id);
      openVisualizer(use);
      /* Kapanış pencereyi listeden hemen düşürmez. Seçim istenen kimliktir;
         yoksa ilk dokunuş yalnız pencereyi kapatır, seçim ikinciye kalır. */
      linkRememberDisplays(use);
      const selected = currentConfig && currentConfig.display && currentConfig.display.ids;
      return { open: use.slice(), selected: selected || [], floating: floatingIsOpen() };
    },
    'output.close': (args) => {
      if (args && args.id != null) {
        const id = Number(args.id);
        if (!getDisplayList().some((x) => x.id === id)) throw bad();
        closeVisualizer(id);
        const prev = linkDisplayIds((currentConfig && currentConfig.display && currentConfig.display.ids) || []);
        const next = prev.filter((x) => x !== id);
        linkRememberDisplays(next);
        return { open: next, selected: next, floating: floatingIsOpen() };
      }
      closeVisualizer(undefined);
      linkRememberDisplays([]);
      return { open: [], selected: [], floating: floatingIsOpen() };
    },
    'output.set': async (args) => {
      if (typeof args.floating !== 'boolean') throw bad();
      if (args.floating) createFloatingWindow(); else await closeFloatingWindow();
      return { floating: floatingIsOpen() };
    },
    // Ses aygıtları: seçimin kendisi config.patch { audio } ile (tam düzey)
    'audio.sources': async () => {
      let devices = [];
      try { devices = await nativeAudio.listDevices(); } catch { devices = []; }
      const a = (currentConfig && currentConfig.audio) || {};
      return { devices: (devices || []).slice(0, 64).map((x) => ({ name: x.name, kind: x.kind || x.type || '', isDefault: !!x.isDefault })), sources: a.sources || (a.source ? [a.source] : []), phone: phoneAudioStatus() };
    },
    'record.start': () => adminRun('(async () => { const R = window.SVRecordPanel; if (!R || !R.start) return { ok:false, error:"unsupported" }; const r = await R.start(window.SVPanel.cfg()); return r && r.ok === false ? { ok:false, error:"failed" } : { ok:true }; })()'),
    'record.stop': () => adminRun('(async () => { const R = window.SVRecordPanel; if (!R || !R.stop) return { ok:false, error:"unsupported" }; await R.stop(); return { ok:true }; })()'),
    /* Dışa aktarma: şarkı telefondan gönderilmiş dosya (file.end kimliği), çıktı bu makinenin
       Videolar/SoundVisualizer klasörü. Biçim, çözünürlük ve kare hızı listeden. */
    'export.start': async (args) => {
      const song = typeof args.audio === 'string' ? linkSongs.get(args.audio) : null;
      if (!song || !fs.existsSync(song.file)) throw bad('no-song');
      const fmt = exportFormats.format(typeof args.format === 'string' ? args.format : exportFormats.DEFAULT_FORMAT);
      if (!fmt) throw bad();
      const res = typeof args.resolution === 'string' && exportFormats.RESOLUTIONS[args.resolution] ? args.resolution : '1080p';
      const fps = exportFormats.FPS.includes(Number(args.fps)) ? Number(args.fps) : 60;
      if (exportQueue.running || exportBusy()) throw bad('busy');
      fs.mkdirSync(exportDir(), { recursive: true });
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 13);
      const base = song.name.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60) || 'telefon';
      const outputPath = path.join(exportDir(), base + '-' + stamp + '.' + fmt.ext);
      const quality = exportFormats.QUALITIES && exportFormats.QUALITIES.indexOf(args.quality) >= 0 ? args.quality : undefined;
      const r = await startExportJob({ audioPath: song.file, outputPath, format: fmt.id, resolution: res, fps, quality });
      if (!r || r.ok === false) throw Object.assign(new Error('failed'), { code: 'failed', detail: String((r && r.error) || '').slice(0, 64) });
      return { started: true, file: path.basename(outputPath) };
    },
    'export.cancel': () => { if (exportState) exportState.cancel = true; cancelExportPrep(); return { cancelled: exportBusy() }; },
    'export.status': () => ({ running: exportBusy(), last: linkExportLast, songs: Array.from(linkSongs.entries()).map(([id, s]) => ({ id, name: s.name, size: s.size })) }),
    // Kitaplık listeleri (kimlik ve ad; yol yok) ve mod küçük resmi
    'library.list': async (args) => {
      const kind = args.kind;
      const q = typeof args.q === 'string' ? args.q.trim().toLocaleLowerCase('tr').slice(0, 80) : '';
      const off = Number.isInteger(args.offset) && args.offset >= 0 ? args.offset : 0;
      const lim = Number.isInteger(args.limit) && args.limit > 0 ? Math.min(200, args.limit) : 60;
      let items;
      if (kind === 'video') items = mediaLibrary.list(mediaLibDir()).map((x) => ({ id: x.id, name: x.name || x.id, size: x.size || 0 }));
      else if (kind === 'logo') items = logoLibrary.list(logoLibDir()).map((x) => ({ id: x.id, name: x.name || x.id }));
      else if (kind === 'lyrics') items = lyricsLibrary.list(lyricsLibDir()).map((x) => ({ id: x.id, name: x.name || x.title || x.id, artist: x.artist || '' }));
      else if (kind === 'milkdrop') {
        /* 10 bin presetlik liste bütünüyle ana sürece taşınmasın: süzme ve sayfa panelde. */
        const r = await mcpAdminCall('(() => { const a = ' + JSON.stringify({ q, off, lim }) + '; const M = window.SVMilkdropPanel; let l = M && M.visibleList ? M.visibleList() : []; if (a.q) l = l.filter((p) => String(p.name || p.id || "").toLocaleLowerCase("tr").indexOf(a.q) >= 0); return { total: l.length, items: l.slice(a.off, a.off + a.lim).map((p) => ({ id: p.id, name: p.name || p.id, author: p.author || "" })) }; })()');
        return r && Array.isArray(r.items) ? r : { total: 0, items: [] };
      } else throw bad();
      if (q) items = items.filter((x) => String(x.name || '').toLocaleLowerCase('tr').indexOf(q) >= 0);
      return { total: items.length, items: items.slice(off, off + lim) };
    },
    /* Kullanıcının yüklediği MilkDrop ve Studio presetleri, gövdeyle.
       Yerleşik paket gitmez. Telefon bağlıyken kendi kitaplığında gösterir
       ve PC'de açılan Studio preseti boş kalmaz. */
    'presets.user': () => {
      const items = linkPhone.packUserPresets(presetsStore.list(), (id) => presetsStore.get(id), linkPhone.activePresetIds(currentConfig));
      return { items };
    },
    'thumb.get': (args) => {
      // Telefon "visualizer"/"background" der; küçük resim deposunun türleri vis/bg (mode-thumbs.js)
      const kind = args.kind === 'background' ? 'bg' : args.kind === 'visualizer' ? 'vis' : '';
      if (!kind || typeof args.type !== 'string') throw bad();
      const file = remoteModeThumb(kind, args.type);
      if (!file || !fs.existsSync(file)) throw bad('no-thumb');
      const buf = fs.readFileSync(file);
      if (buf.length > 512 * 1024) throw bad('too-big');
      return { type: 'image/' + (path.extname(file).slice(1).toLowerCase() === 'png' ? 'png' : 'webp'), data: buf.toString('base64') };
    },
    'milkdrop.load': (args) => {
      if (typeof args.id !== 'string' || !ID.test(args.id)) throw bad();
      return adminRun('(() => { const M = window.SVMilkdropPanel; const id = ' + JSON.stringify(args.id) + '; const p = M && M.presetById ? M.presetById(id) : null; if (!p) return { ok:false, error:"bad-args" }; const c = window.SVPanel.cfg(); if (p.lazy && M.go) M.go(c, p); else if (M.load) M.load(c, p); return { ok:true, name: p.name || id }; })()');
    },
    /* PC'nin videosu telefona (link-media.js): kitaplık kimliğiyle ya da ayarda video olarak
       duran adresle, parça parça. Telefon kendi kitaplığına yazar ve kendi adresiyle çizer. */
    'media.fetch': (args) => linkMediaApi().fetch(args, currentConfig || {}),
    // Yazı tipleri (#1176): yüz bilgisi ve dosya parça parça; telefon kendi kitaplığına yazar
    'font.list': (args) => linkFontsApi().list(args),
    'font.fetch': (args) => linkFontsApi().fetch(args),
    // Dosya gönderme: parça parça, sırayla; bitince türüne göre kitaplığa
    'file.begin': (args, ctx) => linkUploads().begin(ctx.client, args),
    'file.chunk': (args, ctx) => linkUploads().chunk(ctx.client, args),
    'file.cancel': (args, ctx) => ({ cancelled: linkUploads().cancel(ctx.client, String(args.id || '')) }),
    'file.end': async (args, ctx) => {
      const f = linkUploads().end(ctx.client, args);
      const cleanup = () => { try { fs.unlinkSync(f.file); } catch { /* */ } };
      let out = { kind: f.kind, name: f.name };
      try {
        if (f.kind === 'audio' && f.use === 'timeline') {
          // Çizelge sesi: kalıcı klasör, sv-media adresi. Geçici şarkı kovasına girmez.
          const keep = path.join(app.getPath('userData'), 'timeline-audio');
          fs.mkdirSync(keep, { recursive: true });
          const dest = path.join(keep, f.id + '-' + f.name);
          fs.renameSync(f.file, dest);
          const dur = await audioDurationSec(resolveFfmpeg(), dest);
          if (!(dur > 0)) {
            try { fs.unlinkSync(dest); } catch { /* */ }
            throw Object.assign(new Error('bad-audio'), { code: 'bad-audio' });
          }
          timelineAudioPicked.add(path.resolve(dest));
          return Object.assign(out, { url: mediaUrl.toMediaUrl(dest), dur, use: 'timeline' });
        }
        if (f.kind === 'audio') {
          // Dışa aktarmanın şarkısı: en çok üç tane tutulur, en eskisi silinir
          linkSongs.set(f.id, f);
          while (linkSongs.size > 3) { const [old, s] = linkSongs.entries().next().value; linkSongs.delete(old); try { fs.unlinkSync(s.file); } catch { /* */ } }
          return Object.assign(out, { id: f.id });
        }
        let r;
        if (f.kind === 'video') r = await mediaLibrary.importFileAsync(mediaLibDir(), f.file, f.name);
        else if (f.kind === 'logo') r = await logoLibrary.importFileAsync(logoLibDir(), f.file, f.name);
        else if (f.kind === 'lyrics') r = lyricsLibrary.importFile(lyricsLibDir(), f.file, f.name);
        else if (f.kind === 'milk') {
          const text = fs.readFileSync(f.file, 'utf8');
          r = presetsStore.save({ name: f.name.replace(/\.milk2?$/i, ''), kind: 'milkdrop', engine: 'milkdrop', source: text });
          if (r && r.ok && r.preset) broadcastPresetDelta([r.preset], []);
        }
        cleanup();
        // Aynı dosya kitaplıkta zaten varsa hata değil: var olan öğenin kimliği döner
        if (r && r.error === 'DUPLICATE' && r.item) r = { ok: true, item: r.item, duplicate: true };
        if (!r || r.ok === false) throw Object.assign(new Error('import-failed'), { code: 'import-failed', detail: String((r && r.error) || '').slice(0, 64) });
        const item = r.item || r.preset || r.entry || null;
        if (item && item.id) out.id = item.id;
        if (r.duplicate) out.duplicate = true;
        notifyAdmin('phonelink-file', { kind: f.kind, name: f.name });
        return out;
      } catch (e) { cleanup(); throw e; }
    },
  };
}

const linkShot = { at: 0, img: null, pending: null };
function linkPreviewShot() {
  if (linkShot.img && Date.now() - linkShot.at < 250) return Promise.resolve(linkShot.img);
  if (linkShot.pending) return linkShot.pending;
  linkShot.pending = mcpCapturePreview().then((img) => {
    linkShot.pending = null;
    if (!img || img.error || !img.dataUrl) throw Object.assign(new Error('no-preview'), { code: 'no-preview' });
    linkShot.img = { width: img.width, height: img.height, jpeg: img.dataUrl.slice(img.dataUrl.indexOf(',') + 1) };
    linkShot.at = Date.now();
    return linkShot.img;
  }, (e) => { linkShot.pending = null; throw e; });
  return linkShot.pending;
}

/* PC'NİN SESİ → TELEFON (B5, "Akıcı" önizleme ve telefonu ek ekran olarak kullanma). Dinleyen
   telefona yakalama yardımcısının ham sesi (s16 stereo, kendi hızında) şifreli gider; telefon
   kareyi kendi kurar (aynı ortak tayf hesabı) ve PC'nin ayarını kendi motoruyla çizer. Paket
   biçimi telefonun yolladığıyla aynı (link-audio.js). Telefonun kuyruğu doluysa paket atlanır:
   gecikme birikmesin. Yerel yakalama açık değilse (ses girişi köprüde ya da telefonda) gitmez. */
const linkWatch = new Map(); // istemci → { seq }
function linkWatchSet(client, on) {
  const had = linkWatch.size;
  if (on) { if (!linkWatch.has(client)) linkWatch.set(client, { seq: 0, dropped: 0 }); } else linkWatch.delete(client);
  // Ham ses isteği değişti: yardımcı PCM vererek (ya da vermeden) yeniden kurulur
  if ((had > 0) !== (linkWatch.size > 0)) syncCapture();
  return { on: linkWatch.has(client), capture: !!lastCaptureSource };
}
function linkWatchDrop(client) {
  if (!linkWatch.delete(client)) return;
  if (!linkWatch.size) syncCapture();
}
let linkPcmDelayMs = 0;
function linkWatchSend(client, w, sr, ch, body) {
  if (!client.link || client.link.stage !== 'session' || client.link.closed) return false;
  const head = Buffer.alloc(linkAudio.HEAD);
  head[0] = linkAudio.KIND_PCM;
  head[1] = linkAudio.VERSION;
  head.writeUInt32BE(sr >>> 0, 6);
  head[10] = ch === 1 ? 1 : 2;
  head.writeUInt32BE(w.seq++ >>> 0, 2);
  const sealed = client.link.encryptBinary(Buffer.concat([head, body]));
  if (!sealed) return false;
  streamServer.linkSendBinary(client, sealed);
  return true;
}
function linkWatchChunks(buf, channels) {
  const frameBytes = 2 * channels;
  const frames = Math.floor(buf.length / frameBytes);
  const out = [];
  let off = 0;
  while (off < frames) {
    const n = Math.min(linkAudio.MAX_SAMPLES, frames - off);
    out.push(Buffer.from(buf.subarray(off * frameBytes, (off + n) * frameBytes)));
    off += n;
  }
  return out;
}
function linkWatchQueuedMs(w) {
  if (!w.q || !w.q.length) return 0;
  const ch = w.ch === 1 ? 1 : 2;
  let queued = 0;
  for (const b of w.q) queued += b.length / (2 * ch);
  return Math.round(queued * 1000 / (w.sr || 48000));
}
function linkWatchNoteDelay() {
  if (phoneLinkCfg().audioIn.lossless !== true) { linkPcmDelayMs = 0; return; }
  let delay = 0;
  for (const [, w] of linkWatch) delay = Math.max(delay, linkWatchQueuedMs(w));
  linkPcmDelayMs = delay;
}
function linkWatchDrain(client, w) {
  if (w.draining) return;
  const step = () => {
    if (!w.q || !w.q.length || !linkWatch.has(client) || phoneLinkCfg().audioIn.lossless !== true) {
      w.draining = false;
      linkWatchNoteDelay();
      return;
    }
    const blocked = client.backpressure || (client.socket && client.socket.writableLength > 512 * 1024);
    if (blocked) { w.draining = true; setTimeout(step, 20); return; }
    linkWatchSend(client, w, w.sr || 48000, w.ch === 1 ? 1 : 2, w.q.shift());
    linkWatchNoteDelay();
    if (w.q.length) { w.draining = true; setTimeout(step, 0); } else w.draining = false;
  };
  w.draining = true;
  step();
}
let timelinePcmAt = 0;
function linkWatchPcm(buf, sr, ch, fromTimeline) {
  /* Çizelge sesi duyulurken yakalama paketi karışmaz: telefon bir kaynağı duyar.
     Çizelge susunca (yaklaşık 250 ms) yakalama kaldığı yerden sürer. */
  if (fromTimeline) timelinePcmAt = Date.now();
  else if (timelinePcmAt && Date.now() - timelinePcmAt < 250) return;
  if (!linkWatch.size || !linkSvc || !buf || !buf.length) return;
  const channels = ch === 1 ? 1 : 2;
  const chunks = linkWatchChunks(buf, channels);
  if (!chunks.length) return;
  const lossless = phoneLinkCfg().audioIn.lossless === true;
  for (const [client, w] of linkWatch) {
    if (!client.link || client.link.stage !== 'session' || client.link.closed) continue;
    if (!lossless) {
      /* Hızlı yol: kuyruk yok. Soket dolunca paket atılır (eşik aynı, 256 KB).
         Tampon bir paketten uzunsa sığan parçalar gider, kalanı atılır. */
      if (w.q && w.q.length) { w.dropped += w.q.length; w.q.length = 0; }
      for (const body of chunks) {
        const blocked = client.backpressure || (client.socket && client.socket.writableLength > 256 * 1024);
        if (blocked) { w.dropped++; continue; }
        linkWatchSend(client, w, sr, channels, body);
      }
      continue;
    }
    if (!w.q) w.q = [];
    w.sr = sr || 48000;
    w.ch = channels;
    for (const body of chunks) w.q.push(body);
    const frameBytes = 2 * channels;
    let queued = 0;
    for (const b of w.q) queued += b.length / frameBytes;
    const cap = Math.round((sr || 48000) * 2);
    while (queued > cap && w.q.length > 1) { queued -= w.q.shift().length / frameBytes; w.dropped++; }
    linkWatchDrain(client, w);
  }
  linkWatchNoteDelay();
}

/* TELEFONUN SESİ (B4, src/main/link-audio.js). Telefonun PCM'i bu makinede kareye çevrilir;
   giriş geçişi ses köprüsününkiyle aynı makine (bridge-input.js): kare gelince telefona geçilir,
   telefon susarsa yedek giriş (yerel yakalama) açılır. Telefonun sesi gelirken yerel yakalama
   kapalı: aygıt boşuna tutulmaz. */
const phoneAudio = { input: null, key: '', framers: new Map(), from: null, timer: null, name: '', meta: null };
// Çalan parça bilgisi telefondan mı (ses girişi telefondayken ve telefon bildirdiyse)
const phoneMetaShown = () => !!(phoneAudio.input && phoneAudio.input.useBridge && phoneAudio.meta && phoneAudio.meta.has);
/* Telefonun sesini dinlenebilir yapmak (plan §4.7, varsayılan kapalı): ses köprüsünün gizli çalma
   penceresi kullanılır (src/bridge-audio), ses düzeyi, çıkış aygıtı ve tampon onun ayarından. */
function phoneLinkPlayWanted() {
  const a = phoneLinkCfg().audioIn;
  return !!(phoneLinkOn && a.enabled && a.play);
}
function phoneAudioSync() {
  syncBridgePlayer();
  const a = phoneLinkCfg().audioIn;
  // Gecikme ayarı girişi yeniden kurmaz (kaydırırken telefon sesi kopmasın)
  const key = phoneLinkOn && a.enabled ? JSON.stringify([a.device, a.fallback]) : '';
  if (key === phoneAudio.key) return;
  phoneAudio.key = key;
  phoneAudio.framers.clear();
  phoneAudio.from = null;
  clearInterval(phoneAudio.timer);
  phoneAudio.timer = null;
  const was = !!(phoneAudio.input && phoneAudio.input.useBridge);
  phoneAudio.input = key ? createInputSwitch({ fallback: a.fallback }) : null;
  if (phoneAudio.input) {
    phoneAudio.timer = setInterval(() => { if (phoneAudio.input && phoneAudio.input.tick(Date.now())) phoneAudioChanged(); }, 100);
    if (phoneAudio.timer.unref) phoneAudio.timer.unref();
  }
  if (was || key) phoneAudioChanged();
}
function phoneAudioPacket(client, buf, device) {
  const inp = phoneAudio.input;
  if (!inp) return;
  const want = phoneLinkCfg().audioIn.device;
  if (want && (!device || device.id !== want)) return;
  // Aynı anda iki telefon yollarsa ilk gelen sürer; o susunca öbürü
  if (phoneAudio.from && phoneAudio.from !== client && inp.useBridge) return;
  const p = linkAudio.decode(buf);
  if (!p) return;
  /* Köprü sesi kısık gelebilir. 1 şimdiki düzey, 2 iki kat. Görüntü ve hoparlör aynı örnekleri kullanır. */
  linkPhone.scalePcm16(p.samples, phoneLinkCfg().audioIn.gain);
  let fr = phoneAudio.framers.get(client);
  if (!fr) {
    fr = linkAudio.createFramer({
      onFrame: (frame) => {
        if (phoneAudio.input !== inp) return;
        phoneAudio.from = client;
        phoneAudio.name = (device && device.name) || '';
        const changed = inp.frame(Date.now());
        if (inp.useBridge) {
          // Görüntü gecikmesi (kablosuz ağın dalgalanmasına karşı ayar; 0 = hemen)
          const delay = phoneLinkCfg().audioIn.delayMs;
          if (delay > 0) setTimeout(() => { if (phoneAudio.input === inp && inp.useBridge) deliverAudioFrame(frame); }, delay);
          else deliverAudioFrame(frame);
        }
        if (changed) phoneAudioChanged();
      },
    });
    phoneAudio.framers.set(client, fr);
  }
  fr.push(p);
  if (inp.useBridge && phoneAudio.from === client && audioCable.wanted()) {
    audioCable.remote(Buffer.from(p.samples.buffer, p.samples.byteOffset, p.samples.byteLength), p.sampleRate, p.channels);
  }
  // Dinlenebilir ses: giriş telefondayken paketin kendisi (s16, telefonun hızında) çalma penceresine
  if (inp.useBridge && phoneAudio.from === client && phoneLinkPlayWanted()) {
    bridgePlayPcm(Buffer.from(p.samples.buffer, p.samples.byteOffset, p.samples.byteLength), { sampleRate: p.sampleRate, channels: p.channels, seq: p.seq });
  }
}
function phoneAudioDrop(client) {
  phoneAudio.framers.delete(client);
  if (phoneAudio.from === client) phoneAudio.from = null; // giriş tik'i yedeğe döner
}
function phoneAudioChanged() {
  syncCapture();
  // Parça bilgisi girişi izler: telefona geçince telefonun parçası, dönünce bu makinenin
  if (phoneMetaShown()) forwardBridgeMeta(phoneAudio.meta);
  else if (!(bridge.input && bridge.input.useBridge)) forwardBridgeMeta(mediaSession.current());
  const st = phoneAudio.input ? phoneAudio.input.state : '';
  // Kapatılınca yerel yakalama kendi "başladı" durumunu yollar
  if (st) notifyAdmin('audio-source-status', { type: st === 'bridge' ? 'phone' : 'phone-lost', state: st, name: phoneAudio.name || '' });
  if (linkSvc) notifyAdmin('phonelink-state', linkSvc.status({ running: !!streamServer.status().phoneLink }));
}
/* PARÇA VE SÖZLER → TELEFON. Telefon PC'nin sahnesini kendisi çizerken (akıcı önizleme) söz
   katmanı ve Şimdi Çalıyor PC'deki gibi görünsün: PC'nin çalan parçası, ona uyan sözler (bulunan
   ve kitaplıkta adı tutanlar; bütün kitaplık değil) ve söz saati. Kapak büyükse gönderilmez. */
var linkNowPlaying = { np: null, key: '', timer: 0 };
function linkSongState() {
  /* Canlı oturum. Önbellekteki ilk parça, şarkı değişince de telefona gidiyordu. */
  const np = (typeof shownNowPlaying === 'function' ? shownNowPlaying() : null) || linkNowPlaying.np || (mediaSession && typeof mediaSession.current === 'function' ? mediaSession.current() : null);
  const title = String((np && np.title) || '').toLowerCase();
  let items = [];
  if (title) {
    try {
      items = lyricsSnapshot().filter((it) => it && it.text && (String(it.id || '').startsWith('auto:') || String(it.title || it.name || '').toLowerCase().indexOf(title) >= 0 || title.indexOf(String(it.title || '').toLowerCase() || '\u0000') >= 0)).slice(0, 4);
    } catch { items = []; }
  }
  const nowMs = Date.now();
  const live = linkLiveAnchor(np, nowMs);
  let art = live && live.artwork;
  /* Kapak telefona küçülerek gider. Büyük veri adresi iletinin tamamını
     düşürüyor; düşen kapak şarkı değişene kadar bir daha gelmiyordu. */
  if (typeof art === 'string' && art.startsWith('data:image/')) art = shrinkDataArt(art) || '';
  if (typeof art === 'string' && art.length > 96 * 1024) art = '';
  // at: PC'nin saati. Telefon aradaki farkı ölçüp damgaları kendi saatine çevirir (sözler önde gitmesin)
  const ain = phoneLinkCfg().audioIn;
  const audioDelayMs = ain.lossless === true && ain.syncDelay !== false ? linkPcmDelayMs : 0;
  return { np: live ? Object.assign({}, live, { artwork: art || '' }) : null, items, clock: linkLiveClock(lyricsClockAnchor, nowMs), show: linkLiveClock(showClockAnchor, nowMs), at: nowMs, audioDelayMs };
}
/* Çıpa bir kez gidince iki taraf kendi saatiyle sayıyor ve kayıyordu.
   Durdurup sürdürmek yeni çıpa kurduğu için düzeliyordu. Gönderilen kopya
   o anki konumu taşır; PC'deki asıl çıpa değiştirilmez. */
function linkLiveAnchor(np, now) {
  if (!np || !np.has) return np;
  const o = Object.assign({}, np);
  if (!o.playing) return o;
  const up = Number(o.updated) || 0;
  const age = up > 0 ? Math.max(0, (now - up) / 1000) : 0;
  let pos = Math.max(0, (Number(o.position) || 0) + age);
  const dur = Number(o.duration) || 0;
  if (dur > 0) pos = Math.min(pos, dur);
  o.position = pos;
  o.updated = now;
  return o;
}
function linkLiveClock(clock, now) {
  if (!clock || typeof clock !== 'object') return clock || null;
  const playing = clock.run === 'play' || clock.playing === true;
  if (!playing) return clock;
  const epoch = Number(clock.epoch) || 0;
  const time = Math.max(0, Number(clock.time) || 0);
  const elapsed = epoch > 0 ? Math.max(0, (now - epoch) / 1000) : 0;
  return Object.assign({}, clock, { time: time + elapsed, epoch: now });
}
function linkSongPush() {
  try { if (!linkSvc || !linkNowPlaying) return; } catch { return; } // açılışta bağlantı henüz kurulmadıysa
  if (!linkSvc || linkSvc.sessionCount() === 0) return;
  if (!linkNowPlaying.beat && typeof setInterval === 'function') {
    linkNowPlaying.beat = setInterval(() => {
      try {
        if (!linkSvc || linkSvc.sessionCount() < 1) return;
        const np = typeof shownNowPlaying === 'function' ? shownNowPlaying() : null;
        if ((np && np.playing) || (lyricsClockAnchor && lyricsClockAnchor.run === 'play')) linkSongPush();
      } catch { /* parça yok */ }
    }, 2000);
  }
  clearTimeout(linkNowPlaying.timer);
  // Aynı anda gelen değişiklikler (parça + söz + saat) tek iletide
  linkNowPlaying.timer = setTimeout(() => {
    const s = linkSongState();
    const hasArt = !!(s.np && s.np.artwork);
    /* Aynı uzunluktaki iki kapak birbirinin yerine geçmesin. İlk iki iletide
       bayt gider: biri düşerse ikincisi kapakısız parçayı kalıcı bırakmasın. */
    const artHash = hasArt ? require('crypto').createHash('sha1').update(s.np.artwork).digest('hex').slice(0, 16) : '';
    const artId = hasArt ? (s.np.title + '\0' + s.np.artist + '\0' + artHash) : '';
    if (artId !== linkNowPlaying.sentArt) { linkNowPlaying.artSends = 0; linkNowPlaying.artAt = 0; }
    /* İlk iki ileti ve sonra yaklaşık 6 sn'de bir. Telefon geç bağlansa
       ya da büyük çerçeve düşse de kapak şarkı açıkken yeniden gider. */
    const includeArt = hasArt && ((linkNowPlaying.artSends || 0) < 2 || Date.now() - (linkNowPlaying.artAt || 0) >= 6000);
    const key = JSON.stringify([s.np && s.np.title, s.np && s.np.artist, s.np && s.np.playing, s.np && Math.round(s.np.position || 0), includeArt ? artHash : (hasArt ? 1 : 0), s.items.map((i) => i.id + ':' + i.text.length), s.clock && Math.round((s.clock.time || 0))]);
    if (key === linkNowPlaying.key) return;
    linkNowPlaying.key = key;
    if (includeArt) {
      linkNowPlaying.sentArt = artId;
      linkNowPlaying.artSends = (linkNowPlaying.artSends || 0) + 1;
      linkNowPlaying.artAt = Date.now();
    } else if (hasArt) {
      s.np = Object.assign({}, s.np, { artwork: '' });
      linkNowPlaying.sentArt = artId;
    }
    linkSvc.broadcast(Object.assign({ ev: 'song' }, s));
  }, 120);
}
function phoneAudioStatus() {
  const a = phoneLinkCfg().audioIn;
  const inp = phoneAudio.input;
  const fr = phoneAudio.from ? phoneAudio.framers.get(phoneAudio.from) : null;
  return Object.assign({ enabled: a.enabled, device: a.device, fallback: a.fallback, play: a.play === true, delayMs: a.delayMs, gain: a.gain, lossless: a.lossless === true, syncDelay: a.syncDelay !== false, audioDelayMs: linkPcmDelayMs, state: inp ? inp.state : 'off', name: phoneAudio.name }, fr ? { stats: fr.stats() } : {});
}

/* ANLIK EFEKT KİRASI ana süreçte. Telefon basılı tuttuğu listeyi ~0,5 sn'de bir yeniler; yenileme
   burada yalnız zamanı tazeler, panele gidilmez. Panel yalnız BİRLEŞİK liste değişince çağrılır
   (basış, bırakış, kiranın dolması, oturumun kapanması). Eskiden her yenileme panelde
   uygulanıyordu; panel meşgulken (emülatörde ölçüldü) yenileme 1,5 sn'yi aşıp efekt düşüyordu.
   Panelin kendi kirası (live-shell.js) yalnız güvenlik ağı: canlıyken liste saniyede bir yeniden
   yollanır. */
const LINK_HELD_MS = 1500;
const linkHeld = new Map(); // istemci → { list, at }
let linkHeldSent = '[]';
let linkHeldTimer = null;
function linkHeldUnion() {
  const set = new Set();
  for (const v of linkHeld.values()) for (const id of v.list) set.add(id);
  return linkLive.MOMENTARY.filter((id) => set.has(id));
}
let linkHeldAt = 0;
function linkHeldPush(force) {
  const union = linkHeldUnion();
  const key = JSON.stringify(union);
  if (!force && key === linkHeldSent) return Promise.resolve({ ok: true });
  linkHeldSent = key;
  linkHeldAt = Date.now();
  return linkPanelRun('momentary', { list: union });
}
// Çeyrek saniyede bir: dolan kira düşer; liste değişmediyse panel saniyede bir tazelenir
function linkHeldTick() {
  const now = Date.now();
  for (const [c, v] of linkHeld) if (now - v.at > LINK_HELD_MS) linkHeld.delete(c);
  if (!linkHeld.size && linkHeldSent === '[]') { clearInterval(linkHeldTimer); linkHeldTimer = null; return; }
  linkHeldPush(linkHeld.size > 0 && now - linkHeldAt >= 1000).catch(() => {});
}
function linkHeldSet(client, list) {
  const key = client || 'unknown';
  if (list.length) linkHeld.set(key, { list, at: Date.now() });
  else linkHeld.delete(key);
  if (!linkHeldTimer) {
    linkHeldTimer = setInterval(linkHeldTick, 250);
    if (linkHeldTimer.unref) linkHeldTimer.unref();
  }
  return linkHeldPush(false).then(() => ({ ok: true, held: linkHeldUnion() }));
}
function linkHeldDrop(client) {
  if (!linkHeld.delete(client)) return;
  linkHeldPush(false).catch(() => {});
}

/* DÜZENLEME (B3). Yazım bekçisi (src/main/link-guard.js) yamayı bu makinenin ayarına göre
   denetler; uygulamayı panel yapar (tek yazar). Sahne listesi tümüyle yollanmaz (gerçek bir
   ayarda ~330 KB): sahne ekle/güncelle/adlandır/sil/sırala ayrı işlem. */
function linkPanelRun(op, args) {
  return mcpAdminCall('(window.SVLinkLive ? window.SVLinkLive.run(' + JSON.stringify(op) + ', ' + JSON.stringify(args) + ') : { ok: false, error: "panel-closed" })')
    .then((r) => {
      if (!r || r.ok === false) {
        const why = r && typeof r.error === 'string' && /^[a-z-]{1,32}$/.test(r.error) ? r.error : (r && r.error ? 'panel-closed' : 'failed');
        throw Object.assign(new Error(why), { code: why });
      }
      linkLiveKick();
      return r;
    });
}
function linkEditOps() {
  const bad = (code, detail) => Object.assign(new Error(code || 'bad-args'), { code: code || 'bad-args', detail: detail || undefined });
  const ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
  const sceneOf = (id) => (typeof id === 'string' && ID_RE.test(id) ? ((currentConfig && currentConfig.scenes) || []).find((s) => s && s.id === id) : null);
  const nameOf = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80) : '');
  const newId = (pre) => pre + Date.now().toString(36) + require('crypto').randomBytes(4).toString('hex');
  const sceneData = (data) => {
    if (data == null) return null;
    const g = linkGuard.checkSceneData(data, currentConfig || {}, linkGuardOpts);
    if (!g.ok) throw bad(g.error, g.key);
    return g.patch;
  };
  const HEX = /^#[0-9a-fA-F]{6}$/;
  return {
    'config.patch': (args, ctx) => {
      const level = (ctx && ctx.device && ctx.device.level) || 'view';
      // Telefonun kendi video adresi PC'ye yazılmaz: kitaplık kimliği PC'nin dosyasına çevrilir
      const patch = linkMediaApi().rewritePatch(args.patch).patch;
      const g = linkGuard.check(patch, currentConfig || {}, level, linkGuardOpts);
      if (!g.ok) throw bad(g.error, g.key);
      return linkPanelRun('patch', { patch: g.patch, final: args.final !== false }).then(() => ({ rev: linkMirror.rev }));
    },
    /* Zaman çizelgesi farkı (json-delta.js): telefon bütün çizelge yerine değişen yerleri yollar.
       Fark PC'nin şimdiki çizelgesine uygulanır, sonuç config.patch'in bekçisinden aynen geçer.
       Uygulanamazsa (telefonun bildiği çizelge eskimiş) 'stale': telefon tam çizelgeyi yollar. */
    'timeline.apply': (args, ctx) => {
      const level = (ctx && ctx.device && ctx.device.level) || 'view';
      if (!JsonDelta.validOps(args.ops)) throw bad('bad-args');
      const cur = currentConfig && currentConfig.timeline !== undefined ? currentConfig.timeline : null;
      const next = JsonDelta.apply(cur, args.ops);
      if (next == null || typeof next !== 'object' || Array.isArray(next)) throw bad('stale');
      const g = linkGuard.check(linkMediaApi().rewritePatch({ timeline: next }).patch, currentConfig || {}, level, linkGuardOpts);
      if (!g.ok) throw bad(g.error, g.key);
      return linkPanelRun('patch', { patch: g.patch, final: args.final !== false }).then(() => ({ rev: linkMirror.rev }));
    },
    'scene.create': (args) => {
      const name = nameOf(args.name);
      const data = sceneData(args.data);
      return linkPanelRun('sceneCreate', { id: newId('sc_'), name: name || '', data, group: typeof args.group === 'string' && ID_RE.test(args.group) ? args.group : '' }).then((r) => ({ id: r.id }));
    },
    'scene.save': (args) => {
      if (!sceneOf(args.id)) throw bad();
      return linkPanelRun('sceneSave', { id: args.id, data: sceneData(args.data) }).then(() => ({ id: args.id }));
    },
    'scene.rename': (args) => {
      const name = nameOf(args.name);
      if (!sceneOf(args.id) || !name) throw bad();
      return linkPanelRun('sceneRename', { id: args.id, name }).then(() => ({ id: args.id }));
    },
    'scene.delete': (args) => {
      if (!sceneOf(args.id)) throw bad();
      return linkPanelRun('sceneDelete', { id: args.id }).then(() => ({ id: args.id }));
    },
    'scene.reorder': (args) => {
      const ids = Array.isArray(args.ids) ? args.ids : null;
      if (!ids || ids.length > 5000 || ids.some((id) => typeof id !== 'string' || !ID_RE.test(id))) throw bad();
      return linkPanelRun('sceneReorder', { ids }).then(() => ({ n: ids.length }));
    },
    /* Sahne grupları: tek iş, panelin listesine ortak kurallarla uygulanır (scene-groups.js).
       Metinler burada süzülür; tanınmayan grup ve sahne kimliği panelde bir şey değiştirmez. */
    'scene.groups': (args) => {
      const action = ['add', 'rename', 'remove', 'order', 'assign'].indexOf(args.action) >= 0 ? args.action : '';
      const listed = action === 'order' || action === 'assign';
      const id = typeof args.id === 'string' && ID_RE.test(args.id) ? args.id : '';
      const ids = Array.isArray(args.ids) ? args.ids : [];
      const name = nameOf(args.name);
      if (!action || (action !== 'order' && !id) || ((action === 'add' || action === 'rename') && !name)) throw bad();
      if (listed && (!ids.length || ids.length > 5000 || ids.some((x) => typeof x !== 'string' || !ID_RE.test(x)))) throw bad();
      return linkPanelRun('sceneGroups', { action, id, name, ids: listed ? ids : [] }).then(() => ({ id }));
    },
    'palette.save': (args) => {
      const name = nameOf(args.name) || 'Palette';
      let colors = null;
      if (args.colors != null) {
        if (!Array.isArray(args.colors) || args.colors.length < 2 || args.colors.length > 5 || args.colors.some((c) => typeof c !== 'string' || !HEX.test(c))) throw bad();
        colors = args.colors.slice();
      }
      return linkPanelRun('paletteSave', { id: newId('up_'), name, colors }).then((r) => ({ id: r.id }));
    },
    'palette.delete': (args) => {
      if (typeof args.id !== 'string' || !ID_RE.test(args.id)) throw bad();
      return linkPanelRun('paletteDelete', { id: args.id }).then(() => ({ id: args.id }));
    },
  };
}

/* AYAR AYNASI. Sürüm her değişimde artar; olay yalnız değişen üst anahtarları taşır (karşılaştırma
   anahtar başına metinle, yalnız oturumu açık telefon varken). Telefon sürüm atlarsa config.get
   ile yeniden çeker. Bu makineye ait anahtarlar (jetonlar, bağlantı anahtarları) hiç gitmez. */
const linkMirror = { rev: 0, sig: new Map() };
// Bu boydan büyük anahtar değişince telefona fark gider (json-delta.js)
const LINK_DELTA_MIN = 32 * 1024;
const linkSig = (v) => { try { return JSON.stringify(v === undefined ? null : v); } catch { return ''; } };
function linkConfigSnapshot() {
  const pub = linkLive.publicConfig(currentConfig || {});
  linkMirror.sig = new Map(Object.keys(pub).map((k) => [k, linkSig(pub[k])]));
  return { rev: linkMirror.rev, config: pub };
}
function linkConfigSync(patchKeys) {
  if (!linkSvc || linkSvc.sessionCount() < 1) { linkMirror.sig.clear(); return; }
  const cfg = currentConfig || {};
  const keys = patchKeys || Array.from(new Set(Object.keys(cfg).concat(Array.from(linkMirror.sig.keys()))));
  const patch = {};
  let delta = null;
  let n = 0;
  for (const k of keys) {
    if (linkLive.PRIVATE_KEYS.indexOf(k) >= 0 || k === '__proto__') continue;
    const sig = linkSig(cfg[k]);
    const was = linkMirror.sig.get(k);
    if (was === sig) continue;
    linkMirror.sig.set(k, sig);
    n++;
    /* Büyük değer (zaman çizelgesi yüzlerce KB): telefonun bildiği önceki hâlden fark. Önceki
       hâl imzanın kendisi (JSON metni); fark bütününden küçük değilse bütün değer gider. */
    if (was && sig.length > LINK_DELTA_MIN && cfg[k] !== undefined) {
      let ops = null;
      try { ops = JsonDelta.diff(JSON.parse(was), cfg[k]); } catch { ops = null; }
      if (ops && JsonDelta.size(ops) * 2 < sig.length) { (delta || (delta = {}))[k] = ops; continue; }
    }
    patch[k] = cfg[k] === undefined ? null : cfg[k];
  }
  if (!n) return;
  linkMirror.rev++;
  linkSvc.broadcast(delta ? { ev: 'config', rev: linkMirror.rev, patch, delta } : { ev: 'config', rev: linkMirror.rev, patch });
}

/* CANLI ÖZET. Ölçer (seviye, bantlar, tempo, vuruş) saniyede 5 kez, değişince; gösteri durumu
   (sıradaki sahne, T-bar, anlık efektler, çizelge kafası) panelden, değişince. Yalnız oturumu
   açık telefon varken; web kumandasının zamanlayıcısından ayrı. */
const linkLiveShow = { last: null, key: '', meterKey: '', busy: false };
function linkMeter() {
  const m = remoteCommands.liveState(oscOutContext(), mcpLive, Date.now());
  m.beat = Number.isFinite(oscLive.beat) ? oscLive.beat : 0;
  m.beatsPerBar = oscLive.beatsPerBar || 4;
  return m;
}
async function linkLiveTick() {
  if (!linkSvc || !currentConfig || linkSvc.sessionCount() < 1) { linkLiveShow.key = ''; linkLiveShow.meterKey = ''; return; }
  const meter = linkMeter();
  const mk = JSON.stringify(meter);
  if (mk !== linkLiveShow.meterKey) { linkLiveShow.meterKey = mk; linkSvc.broadcast({ ev: 'meter', meter }); }
  if (linkLiveShow.busy) return;
  linkLiveShow.busy = true;
  let show = null;
  try { show = await mcpAdminCall('(window.SVLinkLive ? window.SVLinkLive.snapshot() : null)'); } catch { show = null; }
  linkLiveShow.busy = false;
  if (!show || show.ok === false) return;
  const key = JSON.stringify(show);
  if (key === linkLiveShow.key) return;
  linkLiveShow.key = key;
  linkLiveShow.last = show;
  if (linkSvc.sessionCount() > 0) linkSvc.broadcast({ ev: 'live', show });
}
// İşlemden hemen sonra: telefon düğmenin etkisini bir sonraki tıkı beklemeden görsün
function linkLiveKick() { setTimeout(() => { linkLiveTick().catch(() => {}); }, 30); }
const linkLiveTimer = setInterval(() => { linkLiveTick().catch(() => {}); }, 200);
if (linkLiveTimer.unref) linkLiveTimer.unref();
// Ayar değişince: bayrak yayın sunucusuna, hizmete. Sunucuyu syncStreamServer açar/kapatır.
function syncPhoneLink() {
  const pc = phoneLinkCfg();
  if (pc.enabled === phoneLinkOn) return;
  phoneLinkOn = pc.enabled;
  streamServer.setPhoneLink(phoneLinkOn);
  phoneLinkService().setEnabled(phoneLinkOn);
}
function syncLinkDiscovery() {
  const st = streamServer.status();
  if (phoneLinkOn && phoneLinkCfg().discoverable && st.running && st.phoneLink) {
    linkDisc.start({ id: phoneLinkService().pcId(), name: require('os').hostname().slice(0, 60), port: st.port });
  } else {
    linkDisc.stop();
  }
}

let streamSyncing = false;
let streamResync = false;
function syncStreamServer() {
  const s = (currentConfig && currentConfig.stream) || {};
  /* Sürerken gelen çağrı düşmez, bitince bir kez daha koşar: ayar arada
     değişmiş olabilir (ör. rol Birincil → Kapalı). start() aynı ayarla
     sunucuyu yeniden başlatmaz. */
  if (streamSyncing) { streamResync = true; return Promise.resolve(streamServer.status()); }
  streamSyncing = true;
  const done = (r) => {
    streamSyncing = false;
    // Sunucu birincilin yedeğe kapısı: panel "açılamadı"da kalmasın
    if (red.role === 'primary') notifyRedundancy();
    if (streamResync) { streamResync = false; syncStreamServer(); }
    return r;
  };
  // Birincil makine (#540) yedeğe yayın sunucusundan ulaşır: kapalıysa da açılır
  const peerHost = red.role === 'primary' && !redundancy.problem(red.cfg);
  if (!s.enabled && !peerHost && !phoneLinkOn) return streamServer.stop().then(() => { syncLinkDiscovery(); return done(streamServer.status()); });
  /* Yayın çıkışı kapalı, makine birincil: sunucu YALNIZ yedek için açılır —
     yayın sayfası ve jeton yok. Eskiden burada jeton üretiliyordu; panelin
     kopyasında jeton olmadığından her panel gönderiminde jeton değişiyor,
     sunucu yeniden başlıyor ve yedeğin bağlantısı kopuyordu (ölçüldü:
     yedeğe geçiş denemesinde birincil yaşarken yetki alındı). */
  const peerOnly = !s.enabled;
  if (!peerOnly) {
    if (!s.token) s.token = streamServer.newToken();
    if (!s.remoteToken || s.remoteToken === s.token) s.remoteToken = streamServer.newToken();
  }
  return streamServer
    .start(peerOnly ? { port: s.port, lan: !!s.lan, peerOnly: true } : s, {
      getConfig: () => currentConfig,
      getRendererConfig: () => rendererConfig(currentConfig),
      getPresets: () => presetsStore.list(),
      getLocale: () => appLocale(),
      getVersion: () => app.getVersion(),
      getNowPlaying: () => shownNowPlaying(),
      getLyricsLibrary: () => lyricsSnapshot(),
      getOutputSafety: () => outputSafetyState,
      getLyricsClock: () => lyricsClockAnchor,
      getShowClock: () => showClockAnchor,
      /* MilkDrop dokuları (#586): adlar ve doğrulanmış dosya. Web çıkışı
         yalnız bir ad gönderiyor; yol IPC'dekiyle aynı denetimden geçiyor. */
      mdTextureNames: () => textureNames().names,
      mdTextureFile: (name, sub) => textureFile(name, sub),
      /* MilkDrop sprite resmi (#577): kimlikle; yol ana süreçte çözülüyor. */
      mdSpriteFile: (key) => spriteImageFile(key),
      /* MilkDrop preset kaynağı (#574): listede kaynaksız gidiyor, sayfa
         çizeceği presetin kaynağını kimliğiyle istiyor. */
      mdPresetSource: (id) => {
        const p = presetForShow(id);
        return p && p.kind === 'milkdrop' && typeof p.source === 'string' ? p.source : null;
      },
      logoFile: (id) => logoInfoForShow(id),
      // Yayın sayfasının yazı tipleri (#1176): yalnız gösterinin kullandığı ailelerin yüzleri
      fontList: () => showFontFaces(currentConfig),
      fontBytes: async (id) => {
        if (!showFontFaces(currentConfig).some((f) => f.id === id)) return null;
        return fontBytesForShow(id);
      },
      modeThumbFile: (kind, type) => remoteModeThumb(kind, type),
      onCommand: (msg, client) => applyRemoteCommand(msg, client),
      onPeerOpen: (client) => onPeerOpen(client),
      onPeerMessage: (msg, client) => onPeerMessage(msg, client),
      // Telefon bağlantısı: şifreli kanal phone-link-service.js'te
      ...phoneLinkService().hooks,
      onClientsChanged: (list) => {
        notifyAdmin('stream-clients', list);
        syncCapture(); // ilk istemci bağlanınca yakalamayı başlat, son ayrılınca durdur
        syncNowPlaying(); // Web istemcisi bağlanınca çalan parça oturumunu senkronize et
        ensureLyricsClock(); // OBS de açık ekran gibi aynı söz saatine bağlansın
      },
    })
    .then((st) => {
      notifyAdmin('stream-status', st);
      syncLinkDiscovery();
      notifyAdmin('phonelink-state', phoneLinkService().status({ running: !!st.phoneLink, error: st.error || null }));
      return done(st);
    });
}

/* ---------------------------------------------------------------------------
   YEDEKLİLİK (#540, redundancy.js). Birincil: yayın sunucusundan yedeğe
   anlık görüntü, değişen anahtarlar, MilkDrop seçimi ve kalp atışı. Yedek:
   birincile bağlanır, izlerken görüntüyü ondan alır (kurulum hiç değişmez),
   atış eşiği aşılınca kendiliğinden ya da elle yetkiyi alır.
   --------------------------------------------------------------------------- */
const redundancy = require('./redundancy');
const linkTempo = require('./link-tempo');
const djTempo = require('./dj-tempo');
const remotePeers = require('./remote-peers');
const sessionRecovery = require('./session-recovery');

/* Ableton Link: tempoSync.source 'link' iken açık. Tempo ve vuruş çıpası panele gider;
   panel ortak vuruş saatini ve modulation.bpm'i besler (MIDI saatiyle aynı yol).
   linkMode 'join' değilse ağda görünmez. Oturumun temposuna yalnız kullanıcı düğmeye
   basınca yazılır (link:set-tempo). */
let linkNode = null;
let linkState = { bpm: 0, peers: 0 };
/* DJ ağı: tempoSync.source 'dj' iken UDP 50001 dinlenir; hiçbir şey yollanmaz (./dj-tempo.js). */
let djListener = null;
let djState = { bpm: 0, peers: 0, devices: [] };
function syncDjTempo(ts) {
  if (ts.source === 'dj' && !BRIDGE_ONLY) {
    if (!djListener) djListener = djTempo.createListener((st) => { djState = st; notifyAdmin('tempo-sync', Object.assign({ source: 'dj' }, st)); });
    djListener.setPlayer(ts.djPlayer);
    djListener.start();
  } else if (djListener) {
    djListener.stop();
    djListener = null;
    djState = { bpm: 0, peers: 0, devices: [] };
    notifyAdmin('tempo-sync', { source: 'off', bpm: 0, peers: 0 });
  }
}
let linkHold = null; // yalnızken tutulacak tempo (panel yollar)
function syncTempoSync() {
  const ts = (currentConfig && currentConfig.tempoSync) || {};
  syncDjTempo(ts);
  const want = ts.source === 'link' && !BRIDGE_ONLY;
  if (!want || ts.linkMode !== 'join' || !ts.linkHold) linkHold = null;
  if (want) {
    const fresh = !linkNode;
    if (fresh) {
      linkNode = linkTempo.createNode((st) => { linkState = st; notifyAdmin('tempo-sync', Object.assign({ source: 'link' }, st)); }, {
        quantum: () => (currentConfig && currentConfig.autovj && Number(currentConfig.autovj.beatsPerBar)) || 4,
      });
    }
    linkNode.configure({ mode: ts.linkMode, hold: linkHold });
    if (fresh) linkNode.start();
  } else if (linkNode) {
    linkNode.stop();
    linkNode = null;
    linkState = { bpm: 0, peers: 0 };
    notifyAdmin('tempo-sync', { source: 'off', bpm: 0, peers: 0 });
  }
}

/* Çoklu kopya kumandası: kabul edilen komut stream.remotePeers'a da gider */
const peerRelay = remotePeers.createRelay({ WebSocket: typeof WebSocket !== 'undefined' ? WebSocket : null });
function syncRemotePeers() {
  const st = (currentConfig && currentConfig.stream) || {};
  peerRelay.update(st.enabled && st.remote !== false ? st.remotePeers || '' : '');
}

/* Oturum kurtarma: userData/recovery altında dönen anlık kopyalar */
let recoveryNotice = null;
function recoveryDir() { return path.join(app.getPath('userData'), 'recovery'); }
function syncRecovery() {
  if (!recovery || AUTOMATION_RUN) return;
  const rc = (currentConfig && currentConfig.recovery) || {};
  recovery.setEnabled(rc.enabled !== false);
  if (rc.enabled === false) recovery.stop();
  else recovery.start(() => currentConfig, rc.intervalSec);
}
const ShowKeys = require('../shared/show-keys');
let pkgTextures = new Map(); // yedekte paketle gelen MilkDrop dokuları: küçük harfli ad -> { name, file }
const red = {
  sig: '', role: 'off', cfg: redundancy.normalize(null),
  follower: null, client: null, beatTimer: null, tickTimer: null,
  seq: 0, sent: {}, peerState: '', mdFromPrimaryAt: 0, adminTimer: null,
  // Yedek: birincilden gelen son görüntü ve gösteri (yerel panel ezmesin)
  mirror: null,
  /* Ortak oturum saati (#544): birincilin oturum başlangıcı, birincilin
     saatinde. Modülasyon evresi bundan sayılır; iki makinede aynı evre.
     Unix zamanı değil, yakın bir başlangıç: shader'lara giden float32
     zaman büyük sayıda adım adım ilerlerdi. */
  sessionStart: Date.now(),
  primaryStart: null,
  sharedSent: null,
  /* Yalıtılmış gösteri (#812, show-space.js). `isolated`: yedek rolü çalışıyor
     ve yerel gösteri ayrı tutuluyor. `source`: bellekteki yapılandırmanın
     taşıdığı gösteri ('primary' | 'local'). `override`: operatörün yetkideyken
     seçtiği. `primaryLatest`: birincilden gelen son kopya (yetkideyken de
     güncellenir, canlıya uygulanmaz; bırakınca uygulanır). */
  space: null, isolated: false, source: 'primary', override: null, primaryLatest: null,
  primarySavedSig: '', pull: null, pullAuto: null, pkgServe: null, pkgResult: null, parity: {},
  statusTimer: null,
  /* Paketteki, bu makinede OLMAYAN presetler ve logolar (#812). Kütüphaneye
     eklenmez; yalnız birincilin kopyası çizilirken pencerelere görünür.
     `overlayShown`: pencerelere şu an duyurulmuş preset kimlikleri. */
  overlay: { presets: new Map(), logos: new Map(), fonts: new Map() }, overlayShown: new Set(),
};
const showSpaceMod = require('./show-space');
const showPackage = require('./show-package');

/* ---------------------------------------------------------------------------
   YETKİ VE ÇIKIŞ KAPISI (#814). Kim karar veriyor (holder), dönem (term,
   diskte), yeniden açılan birincilin çiti (fenced), yedeğin atışı
   (peer-beat), iki yönetici alarmı, Art-Net tanığı, korumalı geri verme,
   iki yönlü komut ve öteki makinenin izlenmesi. Kararlar redundancy.js'te.
   --------------------------------------------------------------------------- */
const ALL_OPEN = Object.freeze({ artnet: true, oscOut: true, openrgb: true, lighting: true });
const redAuth = {
  terms: null, holder: 'self', gates: ALL_OPEN,
  fenced: false, fenceTimer: null,
  peerBeat: null, // birincilde: yedeğin son atışı { state, term, at }
  peerBeatTimer: null, infoTimer: null, authTimer: null,
  split: '', splitAt: 0, // iki yönetici: neden ('term' | 'artnet')
  witness: null,
  handback: null, // yedekte: { at, armedAt, scene, black }
  aliveSince: 0, prevBeatAt: 0, // yedekte: birincilin kesintisiz atış başlangıcı
  compare: null, // yedekte: birincilin son karşılaştırma sonucu
  dedupe: redundancy.createCtlDedupe(256), pending: new Map(), ctlSeq: 0,
  peerInfo: null, // öteki makinenin özeti (izleme kutucuğu)
  monWanted: false, monTimer: null, monFrame: null, monPeerWants: false,
  snapRev: 0, lastRev: 0, beatHolder: '', beatTerm: 0,
  suspendId: null,
  /* Vuruş ve faz eşlemesi (#815): bu makinenin tempo ızgarası (panelden) ve
     yedekte birincilinki (atıştan, bu makinenin saatine çevrilmiş). */
  tempoLocal: null, tempoRemote: null,
};

/* İşletim sistemi bildirimi (#815): devralma, iki yönetici, birincilin
   geri çekilmesi. Ses panelde ve isteğe bağlı (canlı mekânda dinleti
   karışımına sızmasın: varsayılan kapalı). */
const RED_NOTES = {
  takeover: { tr: ['Yedek yetkiyi aldı', 'Bu makine gösteriyi yönetiyor.'], en: ['Backup took over', 'This machine is running the show.'] },
  split: { tr: ['İki yönetici', 'İki makine de yetkide. Birinde yetkiyi bırakın.'], en: ['Two masters', 'Both machines hold authority. Release on one of them.'] },
  stepped: { tr: ['Yetki yedekte', 'Yedek gösteriyi yönetiyor; bu makinenin ışık ve OSC çıkışı kapalı.'], en: ['The backup holds authority', 'The backup is running the show; this machine\'s lighting and OSC output are off.'] },
};
function redNotify(kind) {
  const n = RED_NOTES[kind];
  if (!n || SMOKE || !Notification || !Notification.isSupported || !Notification.isSupported()) return;
  const [title, body] = n[appLocale() === 'tr' ? 'tr' : 'en'];
  try { new Notification({ title: 'CaYaDev SoundVisualizer · ' + title, body, silent: true }).show(); } catch { /* bildirim yok */ }
}
function redTerms() {
  if (!redAuth.terms) redAuth.terms = redundancy.createTermStore(path.join(app.getPath('userData'), 'redundancy', 'term.json'));
  return redAuth.terms;
}
function blackedOut() { return oscLive && oscLive.blackout === true; }

/* Yetkiyi ve kapıları yeniden hesaplar. Değişince: Art-Net için seçilen
   davranış (son kareyi tut ya da bir kez sıfır), günlük ve panel. */
function updateAuthority() {
  const st = red.follower ? red.follower.status.state : '';
  const pb = redAuth.peerBeat;
  const holder = redundancy.authority({
    role: red.role, state: st, fenced: redAuth.fenced,
    peerState: pb ? pb.state : '', peerTerm: pb ? pb.term : 0, term: redTerms().term,
  });
  // Rol kapalı ya da ayarı eksik (yedeklilik çalışmıyor): kapılar açık, eskisi gibi
  const live = (red.role === 'primary' || red.role === 'backup') && !redundancy.problem(red.cfg);
  const gates = live ? Object.freeze(redundancy.gates(holder, red.cfg)) : ALL_OPEN;
  const was = redAuth.gates;
  const changed = holder !== redAuth.holder || JSON.stringify(gates) !== JSON.stringify(was);
  redAuth.holder = holder;
  redAuth.gates = gates;
  if (!changed) return false;
  if (was.artnet && !gates.artnet && red.cfg.artnetOnLoss === 'zero' && currentConfig && currentConfig.artnet) artnet.sendZero(currentConfig.artnet);
  console.log('[redundancy] yetki: ' + holder + ' (dönem ' + redTerms().term + ')' + (redAuth.fenced ? ' · çitli' : ''));
  if (red.role === 'primary' && holder === 'peer') redNotify('stepped');
  notifyRedundancySoon();
  return true;
}

// Birincil: çit kalkar (yedeğin durumu görüldü ya da yedek hiç yok)
function unfence(why) {
  if (!redAuth.fenced) return;
  redAuth.fenced = false;
  if (redAuth.fenceTimer) { clearTimeout(redAuth.fenceTimer); redAuth.fenceTimer = null; }
  console.log('[redundancy] çit kalktı: ' + why);
  updateAuthority();
}

function raiseSplit(why) {
  if (!redAuth.split) { console.warn('[redundancy] İKİ YÖNETİCİ: ' + why); redNotify('split'); }
  const fresh = !redAuth.split;
  redAuth.split = why;
  redAuth.splitAt = Date.now();
  if (red.follower) red.follower.setVeto('split');
  if (fresh) notifyRedundancy();
}
function clearSplit() {
  if (!redAuth.split) return;
  redAuth.split = '';
  if (red.follower) red.follower.setVeto(witnessVeto());
  notifyRedundancySoon();
}
// Art-Net tanığı: başka bir kaynak aynı evrene gönderiyor mu (son 2 sn)
function witnessForeign() { return redAuth.witness ? redAuth.witness.foreign(Date.now()) : []; }
function witnessVeto() {
  return red.role === 'backup' && witnessForeign().length && red.follower && red.follower.status.state !== 'active' ? 'artnet' : '';
}
function syncWitness() {
  const want = red.role !== 'off' && red.cfg.artnetWitness && !HW_OFF && currentConfig && currentConfig.artnet && currentConfig.artnet.enabled;
  if (want && !redAuth.witness) {
    redAuth.witness = artnet.createWitness({
      universe: () => (currentConfig && currentConfig.artnet ? currentConfig.artnet.universe | 0 : 0),
      own: () => {
        const out = ['127.0.0.1'];
        const nets = require('os').networkInterfaces();
        for (const k of Object.keys(nets)) for (const a of nets[k] || []) if (a && a.address) out.push(a.address);
        return out;
      },
    });
    redAuth.witness.start();
  } else if (!want && redAuth.witness) {
    redAuth.witness.stop();
    redAuth.witness = null;
  }
}

/* Saniyede bir: tanık, çit, öteki makinenin atışının tazeliği, iki yönetici
   kuralının yeniden değerlendirilmesi ve öteki makineye özet. */
function authTick() {
  const now = Date.now();
  // Birincil: yedeğin atışı eşiği aştıysa (yedek gitti) kendi yetkisine döner
  if (red.role === 'primary' && redAuth.peerBeat && now - redAuth.peerBeat.at > red.cfg.timeoutMs) {
    redAuth.peerBeat = null;
    updateAuthority();
  }
  const foreign = witnessForeign();
  if (red.role === 'backup' && red.follower) red.follower.setVeto(redAuth.split ? 'split' : witnessVeto());
  // Yetkideyken başka bir kaynak da aynı evrene gönderiyorsa iki yönetici
  if (foreign.length && redAuth.holder === 'self' && redAuth.gates.artnet && red.role !== 'off') raiseSplit('artnet');
  else if (redAuth.split === 'artnet' && !foreign.length && now - redAuth.splitAt > 3000) clearSplit();
  sendPeerInfo();
  if (red.role !== 'off') notifyRedundancySoon();
}

// Öteki makineye özet (izleme kutucuğu, gösteri öncesi denetim)
function peerInfoMsg() {
  let fps = 0;
  let n = 0;
  for (const v of outputFps.values()) if (Date.now() - v.at < 3000 && v.fps) { fps += v.fps; n++; }
  const a = (currentConfig && currentConfig.artnet) || {};
  return {
    type: 'peer-info', role: red.role, state: red.follower ? red.follower.status.state : '',
    holder: redAuth.holder, term: redTerms().term, fenced: redAuth.fenced, split: redAuth.split,
    fps: n ? Math.round(fps / n) : 0, level: Math.round((Number(lastMeterLevel) || 0) * 1000) / 1000,
    bridge: bridge.input ? bridge.input.state : '', gates: redAuth.gates,
    artnet: a.enabled ? { host: a.host || '255.255.255.255', universe: a.universe | 0, mode: (red.cfg.outputs || {}).artnet || 'authority' } : null,
    version: app.getVersion(), at: Date.now(),
  };
}
function sendPeerInfo() {
  if (red.role === 'primary' && streamServer.peerCount()) streamServer.sendPeers(peerInfoMsg());
  else if (red.role === 'backup' && red.client) red.client.send(peerInfoMsg());
}
function onPeerInfo(msg) {
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const str = (v, n) => String(v == null ? '' : v).slice(0, n || 40);
  redAuth.peerInfo = {
    role: str(msg.role, 10), state: str(msg.state, 12), holder: str(msg.holder, 8), term: num(msg.term), fenced: !!msg.fenced, split: str(msg.split, 10),
    fps: num(msg.fps), level: num(msg.level), bridge: str(msg.bridge, 12), version: str(msg.version, 40),
    gates: msg.gates && typeof msg.gates === 'object' ? Object.fromEntries(redundancy.GATED.map((k) => [k, msg.gates[k] !== false])) : null,
    artnet: msg.artnet && typeof msg.artnet === 'object' ? { host: str(msg.artnet.host, 64), universe: num(msg.artnet.universe), mode: msg.artnet.mode === 'always' ? 'always' : 'authority' } : null,
    at: Date.now(),
  };
}

/* İZLEME ÖNİZLEMESİ (#814): öteki makinenin panelinde bu bölüm açıkken
   saniyede iki küçük JPEG (≈320 px, en çok ~30 KB). Atış aynı bağlantıda:
   kare büyükse kalite düşer, yine büyükse o kare atlanır. */
function syncMonitorSender() {
  const want = redAuth.monPeerWants && red.role !== 'off';
  if (want && !redAuth.monTimer) {
    redAuth.monTimer = setInterval(() => { sendMonitorFrame().catch(() => {}); }, 500);
  } else if (!want && redAuth.monTimer) {
    clearInterval(redAuth.monTimer);
    redAuth.monTimer = null;
  }
}
let monBusy = false;
async function sendMonitorFrame() {
  if (monBusy) return;
  const w = meterWindow();
  if (!w || w.isDestroyed()) return;
  monBusy = true;
  try {
    const img = await w.webContents.capturePage();
    if (!img || img.isEmpty()) return;
    const small = img.resize({ width: 320, quality: 'good' });
    let jpg = small.toJPEG(55);
    if (jpg.length > 30 * 1024) jpg = small.toJPEG(35);
    if (jpg.length > 30 * 1024) return;
    const sz = small.getSize();
    const msg = { type: 'mon-frame', w: sz.width, h: sz.height, at: Date.now(), jpg: jpg.toString('base64') };
    if (red.role === 'primary') streamServer.sendPeers(msg);
    else if (red.client) red.client.send(msg);
  } finally { monBusy = false; }
}
function onMonFrame(msg) {
  if (!redAuth.monWanted || typeof msg.jpg !== 'string' || msg.jpg.length > 48 * 1024) return;
  redAuth.monFrame = { src: 'data:image/jpeg;base64,' + msg.jpg, w: msg.w | 0, h: msg.h | 0, at: Date.now() };
  notifyAdmin('redundancy-monitor', redAuth.monFrame);
}
function requestMonitor(on) {
  redAuth.monWanted = !!on;
  if (!on) redAuth.monFrame = null;
  const msg = { type: 'mon', on: !!on };
  if (red.role === 'primary') streamServer.sendPeers(msg);
  else if (red.client) red.client.send(msg);
}

/* İKİ YÖNLÜ KOMUT (#814). Gösteri komutu: yetki bu makinedeyse burada
   uygulanır, değilse öteki makineye gider ve sonucu beklenir. Yedeklilik
   komutu her zaman yedekte uygulanır. */
function ctlSend(msg) {
  if (red.role === 'primary') streamServer.sendPeers(msg);
  else if (red.client) red.client.send(msg);
}
function ctlRemote(action, args) {
  return new Promise((resolve) => {
    const id = process.pid + '-' + Date.now().toString(36) + '-' + (++redAuth.ctlSeq);
    const timer = setTimeout(() => { redAuth.pending.delete(id); resolve({ ok: false, error: 'timeout' }); }, 3000);
    redAuth.pending.set(id, (r) => { clearTimeout(timer); resolve(r); });
    ctlSend({ type: 'ctl', id, action, args: args || {}, term: redTerms().term });
  });
}
// Bu makinede uygula: gösteri komutu panele, yedeklilik komutu ana sürece
function ctlApply(action, args) {
  const kind = redundancy.ctlKind(action);
  if (kind === 'show') {
    if (redAuth.holder !== 'self') return { ok: false, error: 'not-authority' };
    notifyAdmin('redundancy-ctl', { action, args: args && typeof args === 'object' ? { id: String(args.id || '').slice(0, 120) } : {} });
    return { ok: true, applied: red.role };
  }
  if (kind === 'red') {
    if (red.role !== 'backup' || !red.follower) return { ok: false, error: 'not-backup' };
    const now = Date.now();
    if (action === 'redTakeover') { if (red.follower.takeover(now)) onFollowerChanged(); }
    else if (action === 'redRelease') { if (red.follower.release(now)) onFollowerChanged(); }
    else if (action === 'redRearm') { if (red.follower.rearm() && red.follower.tick(now)) onFollowerChanged(); }
    else if (action === 'redHandback') { const r = armHandback(args && args.at); if (!r.ok) return r; }
    else if (action === 'redPkgRequest') { if (red.client) red.client.send({ type: 'pkg-request', kinds: showPackage.KINDS }); }
    notifyRedundancySoon();
    return { ok: true, applied: 'backup' };
  }
  return { ok: false, error: 'action' };
}
function onCtl(msg) {
  if (!msg || typeof msg.id !== 'string' || !redAuth.dedupe(msg.id)) return;
  const r = ctlApply(String(msg.action || ''), msg.args);
  ctlSend({ type: 'ctl-result', id: msg.id, ok: !!r.ok, error: r.error || '', applied: r.applied || '' });
}
function onCtlResult(msg) {
  const fn = msg && redAuth.pending.get(msg.id);
  if (!fn) return;
  redAuth.pending.delete(msg.id);
  fn({ ok: !!msg.ok, error: String(msg.error || '').slice(0, 30), applied: String(msg.applied || '').slice(0, 10), remote: true });
}

/* KORUMALI GERİ VERME (#814). Koşullar tutarsa kurulur; seçilen anda
   (hemen, sonraki sahne, karartma) yedek dönemi artırır, birincile bildirir
   ve yetkiyi bırakır. Birincil bildirimi alınca aynı dönemle yetkiyi alır:
   ikisinin de yetkide (ya da hiçbirinin) olduğu süre en çok bir atış. */
function handbackPre() {
  const f = red.follower ? red.follower.status : {};
  return redundancy.handbackCheck({
    role: red.role, state: f.state, aliveMs: redAuth.aliveSince ? Date.now() - redAuth.aliveSince : 0,
    differences: redAuth.compare ? redAuth.compare.differences : null, offsetSamples: f.offsetSamples,
    primaryVersion: red.primaryVersion || '', version: app.getVersion(),
  });
}
function armHandback(at) {
  const when = redundancy.HANDBACK_AT.indexOf(at) >= 0 ? at : red.cfg.handbackAt;
  const failed = handbackPre();
  if (failed.length) return { ok: false, error: 'precondition', failed };
  redAuth.handback = { at: when, armedAt: Date.now(), scene: currentConfig ? currentConfig._activeSceneId || '' : '', black: blackedOut() };
  console.log('[redundancy] geri verme kuruldu (' + when + ')');
  checkHandback();
  notifyRedundancy();
  return { ok: true, at: when };
}
function checkHandback() {
  const h = redAuth.handback;
  if (!h || red.role !== 'backup' || !red.follower) return;
  if (red.follower.status.state !== 'active') { redAuth.handback = null; return; }
  const now = { scene: currentConfig ? currentConfig._activeSceneId || '' : '', black: blackedOut() };
  if (!redundancy.handbackDue(h.at, h, now)) return;
  // Koşullar o anda da tutmalı (birincil yeniden düşmüş olabilir)
  const failed = handbackPre();
  if (failed.length) { redAuth.handback = null; console.warn('[redundancy] geri verme iptal: ' + failed.join(',')); notifyRedundancy(); return; }
  redAuth.handback = null;
  const term = redTerms().bump(redAuth.beatTerm);
  if (red.client) red.client.send({ type: 'handback', term });
  console.log('[redundancy] yetki birincile geri verildi (dönem ' + term + ')');
  if (red.follower.release(Date.now())) onFollowerChanged();
}

function redSpace() {
  if (!red.space) red.space = showSpaceMod.createShowSpace(path.join(app.getPath('userData'), 'redundancy'));
  return red.space;
}

/* Ana sürümü farklı birincilden gelen hello (#905). Anlık görüntü hello'dan sonra
   geliyor, yani hiçbir şey uygulanmadan kesiliyor. İzleme de bitiyor: birincili
   kaybetti sayıp kendiliğinden yetki almasın. */
function refusePrimaryMajor(version) {
  red.versionMismatch = String(version).slice(0, 40);
  if (red.tickTimer) { clearInterval(red.tickTimer); red.tickTimer = null; }
  if (redAuth.peerBeatTimer) { clearInterval(redAuth.peerBeatTimer); redAuth.peerBeatTimer = null; }
  if (red.client) { red.client.close(); red.client = null; }
  red.follower = null;
  console.warn('[redundancy] birincil farklı ana sürümde (' + red.versionMismatch + '), eşleşme yapılmadı');
  notifyRedundancy();
}
/* Birincil: eski sürüm yedeğin kodu değiştirilemez ve bağlantı kesilirse birincili
   kaybetti sayıp kendiliğinden yetki alıyor, iki makine birden yönetiyor (ölçüldü).
   O yüzden bağlantı kalıyor, atış gidiyor, başka hiçbir şey gitmiyor. */
function refusePeerMajor(client, version) {
  if (client.peerInfoTimer) { clearTimeout(client.peerInfoTimer); client.peerInfoTimer = null; }
  client.peerRefused = true;
  red.peerMismatch = String(version).slice(0, 40);
  console.warn('[redundancy] yedek farklı ana sürümde (' + red.peerMismatch + '), gösteri gönderilmiyor');
  notifyRedundancy();
}

function redundancyStatus() {
  const base = {
    role: red.role, problem: red.versionMismatch ? 'version' : redundancy.problem(red.cfg), archives: showArchives(),
    versionMismatch: red.versionMismatch || '', peerMismatch: red.peerMismatch && streamServer.peerCount() ? red.peerMismatch : '',
    // Yetki (#814): kimde, dönem, çit, kapılar, iki yönetici, tanık, öteki makine
    holder: redAuth.holder, term: red.role === 'off' ? 0 : redTerms().term, fenced: redAuth.fenced, gates: redAuth.gates,
    split: redAuth.split, witness: redAuth.witness ? Object.assign(redAuth.witness.status(), { foreign: witnessForeign() }) : null,
    peerInfo: redAuth.peerInfo, outputs: red.cfg.outputs,
    // Vuruş eşlemesi (#815): bu makinenin ızgarası ve (yedekte) birincilinki
    tempo: redAuth.tempoLocal, tempoRemote: redAuth.tempoRemote, alarmSound: red.cfg.alarmSound === true,
  };
  if (red.role === 'primary') {
    const peers = streamServer.peerCount();
    return Object.assign(base, {
      peers, peerState: red.peerState, serverRunning: !!streamServer.status().running, show: red.show || null,
      // Panelin kutucukları: atış aralığı, gönderilen atış, kendi en uzun gecikmesi, bağlantı süresi
      heartbeatMs: red.cfg.heartbeatMs, beatsSent: red.beatsSent || 0, ownMaxGap: red.ownMaxGap || 0, peerSince: peers ? red.peerSince || 0 : 0,
      legacyPeers: streamServer.legacyPeerCount ? streamServer.legacyPeerCount() : 0,
      peerBeat: redAuth.peerBeat ? { state: redAuth.peerBeat.state, term: redAuth.peerBeat.term, ageMs: Date.now() - redAuth.peerBeat.at } : null,
    });
  }
  if (red.role === 'backup' && red.follower) {
    return Object.assign(base, red.follower.status, {
      // Yetki (#814): eşleşme biçimi, geri verme koşulları ve kurulu geri verme
      linkMode: red.client ? red.client.mode : '', handback: redAuth.handback, handbackFailed: handbackPre(),
      compare: redAuth.compare, primaryVersion: red.primaryVersion || '', version: app.getVersion(), rev: redAuth.lastRev,
    }, { sharedEpoch: red.sharedSent, space: spaceStatus(), pkg: red.pull ? red.pull.status : null, pkgResult: red.pkgResult, parity: Object.values(red.parity).slice(-20), pkgMedia: packagedMedia() });
  }
  return base;
}
function notifyRedundancy() { notifyAdmin('redundancy-status', redundancyStatus()); }
// Paket aktarımında her parçada değil, en çok saniyede dört kez
function notifyRedundancySoon() {
  if (red.statusTimer) return;
  red.statusTimer = setTimeout(() => { red.statusTimer = null; notifyRedundancy(); }, 250);
}

/* ---------------------------------------------------------------------------
   YALITILMIŞ GÖSTERİ (#812, show-space.js). Yedek rolündeyken aktarılan
   anahtarlar (show-keys REPLICATED) bellekte seçili gösteriyi taşır, diske
   her zaman yerel gösteri yazılır.
   --------------------------------------------------------------------------- */
function primaryScenesOf(show) {
  return (show && Array.isArray(show.scenes) ? show.scenes : []).filter((sc) => sc && sc.id).slice(0, 200)
    .map((sc) => ({ id: String(sc.id), name: String(sc.name || sc.id).slice(0, 120) }));
}
function primaryShowNow() {
  if (red.primaryLatest) return red.primaryLatest;
  if (red.source === 'primary' && currentConfig) return ShowKeys.pick(currentConfig, ShowKeys.REPLICATED);
  const p = red.isolated ? redSpace().loadPrimary() : null;
  return p ? p.show : null;
}
function spaceStatus() {
  if (!red.isolated) return null;
  const sum = redSpace().summary();
  return {
    source: red.source, override: red.override, takeoverData: red.cfg.takeoverData,
    local: sum.local, primary: sum.primary, primaryScenes: primaryScenesOf(primaryShowNow()),
  };
}

// flushSettings'ten: diske gidecek görünüm (bkz. show-space.js forDisk)
function redundancyDiskView(config) {
  try {
    if (!red.isolated || red.role !== 'backup' || !config) return config;
    const sp = redSpace();
    const show = ShowKeys.pick(config, ShowKeys.REPLICATED);
    if (red.source === 'local') {
      // Yerel gösteri çiziliyor: yaptığınız değişiklik yerel gösterinin
      sp.saveLocal(show);
      return config;
    }
    // Birincilin kopyası (izlerken ya da kopyayla yetkideyken)
    const sig = JSON.stringify(show);
    if (sig !== red.primarySavedSig) {
      red.primarySavedSig = sig;
      // Arka planda; aynı metin dosyaya gider (#812, olay döngüsü beklemesin)
      sp.savePrimaryJson(sig, { version: red.primaryVersion || '' });
    }
    return sp.forDisk(config);
  } catch (e) {
    console.error('[redundancy] gösteri alanı yazılamadı:', e && e.message);
    return config;
  }
}

// Paketteki video kopyaları: birincilin başvurduğu yol → bu makinedeki dosya
function packageMediaMap() {
  const man = showPackage.currentManifest(redSpace().pkgRoot);
  const map = {};
  for (const it of (man && Array.isArray(man.items) ? man.items : [])) {
    if (it && it.kind === 'media' && typeof it.ref === 'string') map[it.ref] = showPackage.currentFile(redSpace().pkgRoot, it);
  }
  return map;
}
function remapShowMedia(show) {
  if (!show || !red.isolated) return 0;
  return showSpaceMod.remapMedia(show, packageMediaMap(), {
    toRaw: (v) => mediaUrl.fromMediaUrl(v),
    toRef: (local, orig) => (String(orig).startsWith(mediaUrl.PREFIX) ? mediaUrl.toMediaUrl(local) : local),
    caseInsensitive: process.platform === 'win32',
  });
}

/* Seçili gösteriyi canlıya koyar. Önce bekleyen kayıt yazılır: değişiklik
   doğru gösterinin dosyasına gitsin. */
/* ---------------------------------------------------------------------------
   YALITILMIŞ PAKET KATMANI (#812). Birincilin paketindeki, yedekte olmayan
   preset ve logolar yedeğin kütüphanesine EKLENMEZ: paket klasöründe kalır.
   Birincilin kopyası çizilirken (izleme ya da birincil verisiyle devralma)
   pencereler onları kütüphanedeymiş gibi görür; yerel gösteriye geçince ya
   da rol kapanınca kaybolur. Operatör tek tek "kütüphaneye ekle" diyebilir.
   --------------------------------------------------------------------------- */
function overlayOn() {
  return red.role === 'backup' && red.isolated && red.source === 'primary';
}
function isolatedPreset(id) {
  if (!overlayOn() || !id) return null;
  return red.overlay.presets.get(String(id)) || null;
}
// Gösterinin çizdiği preset: önce kütüphane, sonra (açıksa) katman
// Yerel gösteri arşivleri (#812), en yenisi önce, en çok 10
/* Durum saniyede bir kuruluyor (#814 authTick, panel, gösteri öncesi
   denetim): arşiv listesi klasörün değişme anına göre önbellekte. */
let archivesCache = { key: '', list: [] };
function showArchives() {
  try {
    let key = '';
    try { key = String(fs.statSync(redSpace().dir).mtimeMs); } catch { return []; }
    if (key !== archivesCache.key) archivesCache = { key, list: redSpace().listArchives().slice(0, 10) };
    return archivesCache.list;
  } catch { return []; }
}
/* Bu makinede kopyalanmış videolar (#812): devralma seçeneklerinde adı ve
   boyutuyla listelenir. Manifest değişmedikçe yeniden okunmaz. */
let pkgMediaCache = { key: '', mt: '', list: [] };
function packagedMedia() {
  /* Manifest yalnız dosyası değişince okunur (#815): durum saniyede bir
     kuruluyor, manifest 50 000 öğeye dek çıkabiliyor. */
  let mt = '';
  try { mt = String(fs.statSync(path.join(redSpace().pkgRoot, 'current', 'manifest.json')).mtimeMs); } catch { mt = 'none'; }
  if (mt === pkgMediaCache.mt) return pkgMediaCache.list;
  let m = null;
  try { m = showPackage.currentManifest(redSpace().pkgRoot); } catch { m = null; }
  const key = m ? m.pkg + '|' + (m.installedAt || 0) + '|' + (m.mediaRemovedAt || 0) : '';
  pkgMediaCache.mt = mt;
  if (key !== pkgMediaCache.key) {
    const items = m && Array.isArray(m.items) ? m.items.filter((it) => it && it.kind === 'media') : [];
    pkgMediaCache = { key, mt, list: items.slice(0, 100).map((it) => ({ name: String(it.name || it.path).slice(0, 200), size: it.size, carried: !!it.carried })) };
  }
  return pkgMediaCache.list;
}
function presetForShow(id) {
  return presetsStore.get(id) || isolatedPreset(id);
}
/* Yazı tipleri, yalıtılmış katman dahil (#1176). Yedek birincilin kopyasını
   çizerken paketteki yazı tipleri kitaplıktaki gibi görünür; kendi kitaplığı
   önce gelir (aynı kimlik). Yüz bilgisi dosya başına bir kez okunur. */
const overlayFontMeta = new Map(); // dosya → yüz
function overlayFontFaces() {
  if (!overlayOn() || !red.overlay.fonts || !red.overlay.fonts.size) return [];
  const out = [];
  for (const [id, it] of red.overlay.fonts) {
    if (fontLibrary.fileInfo(fontLibDir(), id)) continue;
    if (!overlayFontMeta.has(it.file)) overlayFontMeta.set(it.file, fontLibrary.facesOfFile(it.file)[0] || null);
    const f = overlayFontMeta.get(it.file);
    out.push({
      id, family: (f && f.family) || it.name || id, style: (f && f.style) || '',
      weight: f ? f.weight : 400, weightMin: f ? f.weightMin : 400, weightMax: f ? f.weightMax : 400,
      italic: !!(f && f.italic), variable: !!(f && f.variable), source: 'package',
    });
  }
  return out;
}
function fontFacesForShow() {
  return fontLibrary.listFonts(fontLibDir()).concat(overlayFontFaces());
}
function fontKnownForShow(id) {
  if (fontLibrary.fileInfo(fontLibDir(), id)) return true;
  return !!(overlayOn() && red.overlay.fonts && red.overlay.fonts.has(String(id || '')));
}
async function fontBytesForShow(id) {
  const own = await fontLibrary.readBytes(fontLibDir(), id);
  if (own || !overlayOn() || !red.overlay.fonts) return own;
  const it = red.overlay.fonts.get(String(id || ''));
  if (!it) return null;
  try { return { buf: await fs.promises.readFile(it.file), mime: fontLibrary.mimeFor(it.file) }; } catch { return null; }
}

function logoInfoForShow(id) {
  const own = logoLibrary.fileInfo(logoLibDir(), id);
  if (own || !overlayOn()) return own;
  const it = red.overlay.logos.get(String(id || ''));
  if (!it) return null;
  let st = null;
  try { st = fs.statSync(it.file); } catch { return null; }
  return { file: it.file, mime: logoLibrary.mimeFor(it.file), size: st.size, kind: logoLibrary.kindOf(it.file), name: it.name };
}
async function logoBytesForShow(id) {
  const own = await logoLibrary.readBytes(logoLibDir(), id);
  if (own || !overlayOn()) return own;
  const info = logoInfoForShow(id);
  if (!info) return null;
  try {
    const buf = await fs.promises.readFile(info.file);
    return { file: info.file, size: info.size, mime: info.mime, buf };
  } catch { return null; }
}
// Kütüphane listesine katmandakiler (pencereler ve panel aynı listeyi görür)
function withOverlayPresets(list) {
  if (!red.overlayShown.size) return list;
  const have = new Set(list.map((p) => p && p.id));
  const out = list.slice();
  for (const id of red.overlayShown) {
    const p = red.overlay.presets.get(id);
    if (p && !have.has(id)) out.push(p);
  }
  return out;
}
/* Pencerelere duyurulan katmanı istenen hâle getirir: açılınca eksikler
   eklenir, kapanınca çıkarılır (kütüphaneye eklenmişse oradaki sürüm kalır). */
function syncOverlay() {
  const want = new Set();
  if (overlayOn()) {
    for (const id of red.overlay.presets.keys()) if (!presetsStore.has(id)) want.add(id);
  }
  const up = [];
  const rm = [];
  for (const id of want) if (!red.overlayShown.has(id)) up.push(red.overlay.presets.get(id));
  for (const id of red.overlayShown) {
    if (want.has(id)) continue;
    const own = presetsStore.get(id);
    if (own) up.push(own); else rm.push(id);
  }
  red.overlayShown = want;
  if (up.length || rm.length) broadcastPresetDelta(up, rm);
  // Kütüphane ya da ayrı alan değişti: el ile seçilen presetin uyarısı tazelensin
  if (red.role === 'backup' && red.follower && red.follower.follows()) noteMdManual(currentConfig);
}

function applyRedShow(show, source) {
  if (saveQueued) flushSettings();
  const switched = red.source !== source;
  red.source = source;
  // Katman yapılandırmadan ÖNCE: pencere sahnenin presetini listede bulsun
  syncOverlay();
  if (!currentConfig) return;
  const next = Object.assign({}, currentConfig);
  const s2 = JSON.parse(JSON.stringify(show || {}));
  if (source === 'primary') remapShowMedia(s2);
  const changed = redSpace().place(next, s2);
  if (source === 'primary') red.mirror = ShowKeys.pick(next, ShowKeys.REPLICATED);
  if (changed.length) applyIncomingConfig(next, { patchKeys: changed, fromPrimary: true });
  // Gösteri değişti (devralma, bırakma, gösteri seçimi): panel beklemeden
  if (switched) notifyAdminConfigNow();
  else if (!red.adminTimer) {
    red.adminTimer = setTimeout(() => { red.adminTimer = null; notifyAdmin('external-config', currentConfig); }, 150);
  }
  notifyRedundancy();
}

function enterBackupSpace() {
  const sp = redSpace();
  try {
    // Geçiş: yerel gösteri yoksa ayarlarda ne varsa o (hiçbir şey silinmez)
    if (sp.captureLocal(currentConfig)) console.log('[redundancy] yerel gösteri ayrı tutuluyor: ' + sp.localFile);
  } catch (e) {
    // Yerel gösteri güvenceye alınamadıysa yalıtım AÇILMAZ: eski davranış yerine hiç yazmamak
    console.error('[redundancy] yerel gösteri kaydedilemedi, yedek rolü yalıtımsız:', e && e.message);
    return;
  }
  red.isolated = true;
  red.source = 'primary';
  red.override = null;
  red.primaryLatest = null;
  const p = sp.loadPrimary();
  red.primarySavedSig = p ? JSON.stringify(p.show) : '';
  // Önceki oturumda kurulmuş paket: katmanı ve sonucu oradan
  try { loadPackageOverlay(); } catch (e) { console.error('[redundancy] paket okunamadı:', e && e.message); }
  // Önceki oturumdan birincilin kopyası: birincil kapalıyken açılan yedek de onu çizer
  if (p) setImmediate(() => { if (red.isolated && red.source === 'primary' && !red.primaryLatest) applyRedShow(p.show, 'primary'); });
}

/* Panelin kopyası HEMEN güncellenir (#812). Panel yapılandırmanın tamamını
   geri yolluyor: bayat kopyadaki bir düzenleme, ana sürecin az önce geri
   koyduğu gösteriyi ezip settings.json'a yazardı (rol kapatılınca yerel
   gösteri geri geliyor, panel birincilinkini göstermeye devam ediyordu). */
function notifyAdminConfigNow() {
  if (red.adminTimer) { clearTimeout(red.adminTimer); red.adminTimer = null; }
  if (currentConfig) notifyAdmin('external-config', currentConfig);
}

function leaveBackupSpace() {
  if (!red.isolated) return;
  if (saveQueued) flushSettings();
  red.isolated = false;
  red.primaryLatest = null;
  red.override = null;
  red.source = 'primary';
  // Birincilin presetleri pencerelerden çekilir; kütüphaneye hiçbiri girmedi
  syncOverlay();
  // Paketin dokuları da: pencereler listeyi yeniden istesin
  sendToVisualizers('milkdrop-textures-changed', null);
  setImmediate(() => {
    if (red.isolated || !currentConfig) return;
    const next = Object.assign({}, currentConfig);
    const changed = redSpace().restoreLocal(next);
    if (changed && changed.length) applyIncomingConfig(next, { patchKeys: changed });
    else if (changed) saveSettings(currentConfig);
    notifyAdminConfigNow();
    console.log('[redundancy] yerel gösteri geri kondu');
  });
}

function stopRedundancy() {
  red.versionMismatch = '';
  red.peerMismatch = '';
  if (red.beatTimer) { clearInterval(red.beatTimer); red.beatTimer = null; }
  if (red.tickTimer) { clearInterval(red.tickTimer); red.tickTimer = null; }
  if (red.client) { red.client.close(); red.client = null; }
  red.follower = null;
  red.sent = {};
  red.peerState = '';
  red.mirror = null;
  red.show = null;
  red.backupInv = null;
  red.backupCaps = [];
  red.primaryStart = null;
  red.invParts = null;
  red.pkgServe = null;
  red.parity = {};
  red.beatsSent = 0;
  red.ownMaxGap = 0;
  red.peerSince = 0;
  red.wasActive = false;
  if (red.compareTimer) { clearTimeout(red.compareTimer); red.compareTimer = null; }
  streamServer.setPeerSecret('');
  // Yetki (#814): zamanlayıcılar ve öteki makinenin bilgisi
  for (const k of ['peerBeatTimer', 'infoTimer', 'monTimer']) if (redAuth[k]) { clearInterval(redAuth[k]); redAuth[k] = null; }
  if (redAuth.fenceTimer) { clearTimeout(redAuth.fenceTimer); redAuth.fenceTimer = null; }
  redAuth.fenced = false;
  redAuth.peerBeat = null;
  redAuth.peerInfo = null;
  redAuth.split = '';
  redAuth.handback = null;
  redAuth.compare = null;
  redAuth.aliveSince = 0;
  redAuth.monPeerWants = false;
  redAuth.monFrame = null;
  for (const fn of redAuth.pending.values()) fn({ ok: false, error: 'closed' });
  redAuth.pending.clear();
}

// Yapılandırmadaki rol değiştiyse yeniden kur
function syncRedundancy() {
  const c = redundancy.normalize(currentConfig && currentConfig.redundancy);
  /* Bağlantıyı kurdurmayan ayarlar (#812, #814, #815) her eşitlemede
     alınır: devralma verisi, çıkış yetkisi, Art-Net davranışı ve tanığı,
     geri verme anı, alarm sesi, vuruş kilidi. Eskiden yalnız devralma
     verisi alınıyordu; "Her zaman"a çevrilen bir çıkış bağlantı ayarı da
     değişene (ya da uygulama yeniden açılana) dek eski kapıda kalırdı. */
  const prevSoft = JSON.stringify(redundancy.SOFT_KEYS.map((k) => red.cfg[k]));
  for (const k of redundancy.SOFT_KEYS) red.cfg[k] = c[k];
  const sig = redundancy.linkSig(c);
  if (sig === red.sig) {
    if (JSON.stringify(redundancy.SOFT_KEYS.map((k) => red.cfg[k])) !== prevSoft) { updateAuthority(); syncWitness(); notifyRedundancySoon(); }
    return;
  }
  red.sig = sig;
  const wasIsolated = red.isolated;
  stopRedundancy();
  red.cfg = c;
  red.role = c.role;
  const runsBackup = c.role === 'backup' && !redundancy.problem(c);
  if (wasIsolated && !runsBackup) leaveBackupSpace();
  if (runsBackup && !wasIsolated) enterBackupSpace();
  redTerms().load(c.secret);
  const prevRole = red.prevRole;
  red.prevRole = c.role;
  syncWitness();
  syncAppSuspension();
  if (c.role === 'off' || redundancy.problem(c)) { updateAuthority(); syncSharedClock(); notifyRedundancy(); return; }
  redAuth.infoTimer = setInterval(authTick, 1000);
  if (c.role === 'primary') {
    /* ÇİTLİ AÇILIŞ (#814): çöküp yeniden açılan birincil, yedeğin yetkide
       olup olmadığını görmeden ışık ve OSC sürmez. Yedeğin atışı gelince ya
       da eşiğin iki katı boyunca hiç yedek yoksa çit kalkar. */
    redAuth.fenced = prevRole !== 'primary';
    if (redAuth.fenced) redAuth.fenceTimer = setTimeout(() => { if (!streamServer.peerCount() || !redAuth.peerBeat) unfence('yedek yok'); }, c.timeoutMs * 2);
  }
  updateAuthority();
  if (c.role === 'primary') {
    streamServer.setPeerSecret(c.secret);
    syncStreamServer();
    let prevBeat = 0;
    red.beatTimer = setInterval(() => {
      const now = Date.now();
      // Kendi gecikmesi: yedek, atış arasının hangi tarafta uzadığını görsün
      const gap = prevBeat ? now - prevBeat : 0;
      prevBeat = now;
      if (gap > (red.ownMaxGap || 0)) red.ownMaxGap = gap;
      if (streamServer.peerCount()) {
        // Dönem ve yetki her atışta (#814): yedek iki yöneticiyi buradan görür
        const beat = Object.assign(redundancy.beatMsg(red.seq++, currentConfig, now), { gap, start: red.sessionStart, term: redTerms().term, holder: redAuth.holder, black: blackedOut() });
        // Tempo ızgarası (#815): iki atışta bir, tazeyse (panel saniyede on kez bildirir)
        const tl = redAuth.tempoLocal;
        if (tl && (red.seq & 1) === 0 && now - tl.at < 1000) beat.tempo = tl;
        streamServer.sendPeers(beat);
        red.beatsSent = (red.beatsSent || 0) + 1;
      }
    }, c.heartbeatMs);
  } else {
    red.follower = redundancy.createFollower(c, Date.now());
    /* Eşleşme (#814): önce HMAC sınaması; birincil eskiyse açık parolalı
       eski adres (bir sürüm daha). */
    red.client = redundancy.createClient({
      urls: [redundancy.peerUrlHmac(c), redundancy.peerUrl(c)], secret: c.secret,
      onOpen: () => {
        red.follower.connected();
        // Birincil anlık görüntüyü sürümümüzü görünce gönderiyor (#905)
        if (red.client) red.client.send(peerInfoMsg());
        // Yarıda kalan paket aktarımı kaldığı yerden (#812)
        if (red.pull) { for (const r of red.pull.resume()) red.client.send(Object.assign({ type: 'pkg-get', pkg: red.pull.status.pkg }, r)); finishPull(); }
        notifyRedundancy();
      },
      onClose: () => { if (red.follower) red.follower.disconnected(); notifyRedundancy(); },
      onMessage: onPrimaryMessage,
    });
    // Yedeğin atışı (#814): birincil yedeğin durumunu ve dönemini görür
    redAuth.peerBeatTimer = setInterval(() => {
      if (!red.client || !red.follower) return;
      const fs0 = red.follower.status;
      red.client.send({ type: 'peer-beat', at: Date.now(), state: fs0.state, term: redTerms().term });
      checkHandback();
    }, c.heartbeatMs);
    /* Denetim setImmediate ile: ana iş parçacığı meşgul kaldıysa bekleyen
       atışlar önce okunsun (zamanlayıcı → G/Ç → setImmediate). Yoksa
       yoğun bir anın ardından gelen ilk denetim eski atışa bakıp
       birincil yaşarken yetkiyi alabilirdi. */
    red.tickTimer = setInterval(() => {
      setImmediate(() => { if (red.follower && red.follower.tick(Date.now())) onFollowerChanged(); });
    }, Math.max(25, Math.min(100, Math.round(c.heartbeatMs / 2))));
  }
  syncSharedClock(true);
  notifyRedundancy();
}

const PEER_INFO_WAIT_MS = 5000;
// Birincil: yeni bağlanan yedeğe kim olduğu ve bütün görüntü
function onPeerOpen(client) {
  red.peerSince = Date.now();
  /* Anlık görüntü yedeğin sürümünü bekliyor (#905). Bu sürüm bağlanır bağlanmaz
     bildiriyor, eskisi saniyede bir. Hiç bildirmeyen eski yedek süre dolunca alır. */
  client.peerInfoTimer = setTimeout(() => finishPeerOpen(client), PEER_INFO_WAIT_MS);
  notifyRedundancy();
}
function finishPeerOpen(client) {
  if (client.peerInfoTimer) { clearTimeout(client.peerInfoTimer); client.peerInfoTimer = null; }
  sendPeerSnapshot(client);
  // Anlık görüntü uygulandıktan sonra gösteri karşılaştırması (#541)
  requestInventory();
  notifyRedundancy();
}
/* Yedeğe bütün görüntü. Bağlanınca ve yedek yetkiyi bırakıp yeniden
   izlemeye geçince (`peer-resync`): yetkideyken attığı iletileri telafi eder. */
function sendPeerSnapshot(client) {
  streamServer.sendJson(client, { type: 'hello', version: app.getVersion(), role: 'primary', start: red.sessionStart });
  if (showClockAnchor) streamServer.sendJson(client, { type: 'show-clock', anchor: showClockAnchor });
  // `rev`: yedek taze bir anlık görüntüyü yeniden oynatılandan ayırır (#814)
  streamServer.sendJson(client, Object.assign(redundancy.snapshotMsg(currentConfig, Date.now()), { rev: ++redAuth.snapRev }));
  red.sent = {};
  for (const k of ShowKeys.REPLICATED) red.sent[k] = JSON.stringify(currentConfig ? currentConfig[k] : undefined);
}
function onPeerMessage(msg, client) {
  if (client && client.peerRefused) return;
  if (msg && msg.type === 'peer-state' && typeof msg.state === 'string') {
    red.peerState = msg.state.slice(0, 20);
    notifyRedundancy();
  } else if (msg && msg.type === 'peer-inventory') {
    onPeerInventory(msg);
  } else if (msg && msg.type === 'peer-resync' && client && red.role === 'primary') {
    sendPeerSnapshot(client);
  } else if (msg && msg.type === 'pkg-request' && client && red.role === 'primary') {
    servePackageManifest(client, showPackage.kindsFrom(msg.kinds)).catch((e) => streamServer.sendJson(client, { type: 'pkg-error', code: 'build', detail: String(e && e.message || e).slice(0, 120) }));
  } else if (msg && msg.type === 'pkg-get' && client && red.role === 'primary') {
    servePackageChunk(client, msg).catch(() => streamServer.sendJson(client, { type: 'pkg-error', pkg: msg.pkg, code: 'read' }));
  } else if (msg && msg.type === 'peer-beat' && red.role === 'primary') {
    onPeerBeat(msg);
  } else if (msg && msg.type === 'peer-info') {
    if (client && red.role === 'primary' && redundancy.majorMismatch(msg.version, app.getVersion())) refusePeerMajor(client, msg.version);
    else {
      onPeerInfo(msg);
      if (client && client.peerInfoTimer) finishPeerOpen(client);
    }
  } else if (msg && msg.type === 'ctl') {
    onCtl(msg);
  } else if (msg && msg.type === 'ctl-result') {
    onCtlResult(msg);
  } else if (msg && msg.type === 'mon') {
    redAuth.monPeerWants = msg.on === true;
    syncMonitorSender();
  } else if (msg && msg.type === 'mon-frame') {
    onMonFrame(msg);
  } else if (msg && msg.type === 'handback' && red.role === 'primary') {
    // Yedek yetkiyi bu dönemle geri verdi: atışını beklemeden yetki burada
    const t = Number(msg.term);
    if (Number.isInteger(t)) redTerms().see(t);
    redAuth.peerBeat = { state: 'following', term: redTerms().term, at: Date.now() };
    clearSplit();
    console.log('[redundancy] yedek yetkiyi geri verdi (dönem ' + redTerms().term + ')');
    updateAuthority();
  }
}

/* Birincil: yedeğin atışı (#814). Yedek yetkide ve dönemi daha yeniyse
   birincil geri çekilir (kapılar kapanır, Otomatik VJ ve çizelge panelde
   durur). Yedek yetkide DEĞİLSE dönemi benimsenir: geri verilen yetki
   sonraki karşılaştırmada yeniden yedeğe geçmesin. Eşit dönemle iki
   tarafın da yetkide olması iki yönetici sayılır. */
function onPeerBeat(msg) {
  const state = typeof msg.state === 'string' ? msg.state.slice(0, 12) : '';
  const term = Number.isInteger(msg.term) ? msg.term : 0;
  redAuth.peerBeat = { state, term, at: Date.now() };
  if (red.peerState !== state) { red.peerState = state; notifyRedundancySoon(); }
  if (redAuth.fenced) unfence('yedeğin atışı');
  if (state !== 'active') {
    redTerms().see(term);
    if (redAuth.split === 'term') clearSplit();
  } else if (term <= redTerms().term && redAuth.holder === 'self') {
    raiseSplit('term');
  }
  updateAuthority();
}

/* İçerik değişti (preset, logo, ayar): karşılaştırma bayatladı. Birincil
   kısa bir aradan sonra yeniden ister (sürüklemede her yamada değil). */
function scheduleCompare() {
  if (red.role !== 'primary' || !streamServer.peerCount()) return;
  if (red.compareTimer) clearTimeout(red.compareTimer);
  red.compareTimer = setTimeout(() => { red.compareTimer = null; requestInventory(); }, 1500);
}

/* Birincil: yapılandırma değişince yedeğe değişen anahtarlar. Sürüklemede
   gelen yama anahtarları doğrudan; tam yapılandırmada son yollananla
   karşılaştırılır (yalnız bağlı yedek varken). */
function redundancyPush(patchKeys) {
  if (red.role !== 'primary' || !streamServer.peerCount() || !currentConfig) return;
  const keys = patchKeys ? patchKeys.filter((k) => ShowKeys.REPLICATED.indexOf(k) >= 0) : ShowKeys.REPLICATED;
  const changed = [];
  for (const k of keys) {
    const j = JSON.stringify(currentConfig[k]);
    if (j !== red.sent[k]) { red.sent[k] = j; changed.push(k); }
  }
  const msg = redundancy.patchMsg(currentConfig, changed, Date.now());
  if (msg) { streamServer.sendPeers(msg); scheduleCompare(); }
}

/* Yedek birincili izlerken görüntü ve gösteri birincilden (#540): yerel
   panelin gönderdiği eski kopya onu geri almasın; panel kendi kopyasını
   tazeler. Kurulum anahtarları serbest. Yapılandırmayı yerinde düzeltir,
   (gerekirse süzülmüş) seçenekleri döndürür. */
function redundancyGuard(config, opts) {
  if (red.role !== 'backup' || !red.mirror || !red.follower || !red.follower.follows() || (opts && opts.fromPrimary) || !config) return opts;
  let overrode = false;
  for (const k of Object.keys(red.mirror)) {
    if (JSON.stringify(config[k]) !== JSON.stringify(red.mirror[k])) { config[k] = JSON.parse(JSON.stringify(red.mirror[k])); overrode = true; }
  }
  if (overrode && !red.adminTimer) {
    red.adminTimer = setTimeout(() => { red.adminTimer = null; notifyAdmin('external-config', currentConfig); }, 150);
  }
  if (opts && Array.isArray(opts.patchKeys)) return Object.assign({}, opts, { patchKeys: opts.patchKeys.filter((k) => !(k in red.mirror)) });
  return opts;
}

/* Yedek: birincilin atışındaki dönem ve yetki (#814). Kesintisiz atış
   başlangıcı geri verme koşulu için tutulur. Yetkideyken birincil de
   "yetki bende" diyorsa ve dönemi en az bizimki kadarsa iki yönetici. */
function onPrimaryBeatAuth(msg) {
  const now = Date.now();
  const limit = red.follower ? red.follower.status.lossLimitMs || red.cfg.timeoutMs : red.cfg.timeoutMs;
  if (!redAuth.aliveSince || now - redAuth.prevBeatAt > limit) redAuth.aliveSince = now;
  redAuth.prevBeatAt = now;
  const term = Number.isInteger(msg.term) ? msg.term : 0;
  redAuth.beatTerm = term;
  if (msg.tempo && typeof msg.tempo === 'object' && red.follower) {
    const t = msg.tempo;
    const bpm = Number(t.bpm);
    // Birincilin ortak vuruş saati (varsa): yedeğin görselleri de aynı vuruşta
    const clock = beatClock.cleanWire(t.clock);
    if (clock) clock.beatAt = red.follower.toLocal(clock.beatAt);
    if (bpm > 0 && bpm < 400 && Number.isFinite(t.beatAt)) {
      redAuth.tempoRemote = {
        clock,
        bpm, beatAt: red.follower.toLocal(t.beatAt), bar: (t.bar | 0) % 16, beatsPerBar: Math.max(1, Math.min(16, t.beatsPerBar | 0 || 4)),
        confidence: Math.max(0, Math.min(1, Number(t.confidence) || 0)), at: now,
      };
      if (red.follower.follows()) notifyAdmin('redundancy-tempo', redAuth.tempoRemote);
    }
  }
  redAuth.beatHolder = msg.holder === 'self' ? 'self' : msg.holder === 'peer' ? 'peer' : '';
  const st = red.follower ? red.follower.status.state : '';
  // İzlerken birincilin dönemi benimsenir (yeni bir devralma ondan büyük olsun)
  if (st !== 'active') redTerms().see(term);
  if (redundancy.splitBrain({ role: red.role, state: st, beatHolder: redAuth.beatHolder, beatTerm: term, term: redTerms().term })) raiseSplit('term');
  else if (redAuth.split === 'term' && (redAuth.beatHolder !== 'self' || st !== 'active')) clearSplit();
}

// Yedek: birincilden gelen ileti
function onPrimaryMessage(msg) {
  const f = red.follower;
  if (!f) return;
  if (msg.type === 'hello' && redundancy.majorMismatch(msg.version, app.getVersion())) { refusePrimaryMajor(msg.version); return; }
  if (msg.type === 'hello' || msg.type === 'beat') {
    if (Number.isFinite(msg.start)) red.primaryStart = msg.start;
    if (msg.type === 'beat') onPrimaryBeatAuth(msg);
    /* Birincilin sürümü: bu dal döndüğü için aşağıdaki eski satıra hiç
       ulaşılmıyordu; primary-show.json sürümü hep boş yazılıyordu. */
    if (msg.type === 'hello' && typeof msg.version === 'string') red.primaryVersion = msg.version.slice(0, 40);
    const held = f.status.autoHeld;
    if (msg.type === 'beat' && f.beat(msg, Date.now())) onFollowerChanged();
    else if (held && !f.status.autoHeld) notifyRedundancySoon();
    syncSharedClock();
    return;
  }
  if (msg.type === 'show-clock') {
    /* Birincilin çıpası bu makinenin saatine çevrilir: çıpa birincilin
       Date.now'uyla damgalı, pencereler yedeğin Date.now'uyla hesaplıyor. */
    if (!f.follows()) return;
    const a = msg.anchor && typeof msg.anchor === 'object' ? Object.assign({}, msg.anchor) : null;
    if (a && Number.isFinite(a.epoch)) a.epoch = f.toLocal(a.epoch);
    showClockAnchor = a;
    sendToVisualizers('show-clock', showClockAnchor);
    broadcastShowClock();
    notifyAdmin('show-clock-follow', showClockAnchor);
    return;
  }
  if (msg.type === 'inventory-request') { sendInventory(msg.id).catch(() => {}); return; }
  // Yetki (#814): karşılaştırma sonucu, öteki makinenin özeti, komut, izleme
  if (msg.type === 'compare-result') {
    redAuth.compare = { differences: Number.isInteger(msg.differences) ? msg.differences : null, hash: String(msg.hash || '').slice(0, 64), at: Date.now() };
    notifyRedundancySoon();
    return;
  }
  if (msg.type === 'peer-info') { onPeerInfo(msg); return; }
  if (msg.type === 'ctl') { onCtl(msg); return; }
  if (msg.type === 'ctl-result') { onCtlResult(msg); return; }
  if (msg.type === 'mon') { redAuth.monPeerWants = msg.on === true; syncMonitorSender(); return; }
  if (msg.type === 'mon-frame') { onMonFrame(msg); return; }
  if (msg.type === 'asset') { onPrimaryAsset(msg); return; }
  if (msg.type === 'push-notice') { if (red.isolated) pullPackageForPush(); return; }
  if (msg.type === 'md-follow') {
    // Birincilin MilkDrop seçimi bu makinenin BÜTÜN ekranlarına
    if (!f.follows() || !msg.follow) return;
    red.mdFromPrimaryAt = Date.now();
    noteMdParity(msg.follow);
    const follow = redundancy.localFollow(msg.follow, (ms) => f.toLocal(ms));
    for (const win of openWindows().concat(textureShare.windows())) if (followsProgram(win)) win.webContents.send('md-follow', follow);
    // Başka makinedeki web sayfasının saati ayrı: geçiş anı ona gitmiyor
    streamServer.broadcast({ type: 'md-follow', follow: redundancy.withoutStart(follow) }, 'overlay');
    return;
  }
  if (msg.type === 'pkg-manifest') { onPackageManifest(msg); return; }
  if (msg.type === 'pkg-chunk') { onPackageChunk(msg); return; }
  if (msg.type === 'pkg-error') { onPackageError(msg); return; }
  if (msg.type === 'snapshot' && Number.isInteger(msg.rev)) redAuth.lastRev = msg.rev;
  if ((msg.type === 'snapshot' || msg.type === 'patch') && red.isolated) {
    /* Birincilin son kopyası her zaman tutulur (#812): yetkideyken canlıya
       uygulanmaz, "Yetkiyi Bırak"ta uygulanır. */
    if (!red.primaryLatest || msg.type === 'snapshot') red.primaryLatest = {};
    redundancy.applyIncoming(red.primaryLatest, msg);
  }
  if ((msg.type === 'snapshot' || msg.type === 'patch') && f.follows() && currentConfig) {
    if (!red.mirror || msg.type === 'snapshot') red.mirror = {};
    redundancy.applyIncoming(red.mirror, msg);
    const next = Object.assign({}, currentConfig);
    const changed = redundancy.applyIncoming(next, msg);
    // Paketle kopyalanan videolar bu makinedeki kopyaya (#812)
    if (red.isolated && remapShowMedia(next)) { remapShowMedia(red.mirror); changed.push(...ShowKeys.REPLICATED.filter((k) => changed.indexOf(k) < 0 && JSON.stringify(next[k]) !== JSON.stringify(currentConfig[k]))); }
    // El ile seçilen MilkDrop presetleri de bu makinede var mı (#812)
    noteMdManual(next);
    if (!changed.length) return;
    applyIncomingConfig(next, { patchKeys: changed, fromPrimary: true });
    // Panelin kopyası da tazelensin: yoksa paneldeki ilk değişiklik geri alırdı
    if (!red.adminTimer) {
      red.adminTimer = setTimeout(() => { red.adminTimer = null; notifyAdmin('external-config', currentConfig); }, 150);
    }
  }
}

/* Pencerelere ortak oturum saati: birincilde kendi başlangıcı, yedekte
   birincilinki bu makinenin saatine çevrilmiş; rol kapalıysa yok (pencere
   eski davranışta, kendi saatinde). Fark atış başına en çok 1 ms kaydığı
   için 2 ms'den büyük değişimde yollanır. */
function sharedEpoch() {
  /* Yetkiyi almış yedek yayında: saat DONAR. Yeniden açılan birincilin yeni
     başlangıcı burada t'yi geri sıçratırdı — açılış canlandırmaları yeniden
     oynar, logo sırası atlar, bazı modlar kesinti süresi kadar durur.
     Yeni başlangıç ancak yedek yeniden izlemeye geçince alınır. */
  if (red.role === 'backup' && red.follower && red.follower.status.state === 'active' && red.sharedSent != null) {
    return red.sharedSent;
  }
  if (red.role === 'backup' && red.follower && red.primaryStart != null && red.follower.status.offsetMs != null) {
    return red.follower.toLocal(red.primaryStart);
  }
  /* Kare eşlemesi (#543): yedeklilik kapalıyken (ve birincilde) bu
     makinenin oturum başlangıcı — aynı makinedeki pencereler aynı evrede. */
  return red.sessionStart;
}
function sharedEpochNow() { return red.sharedSent != null ? red.sharedSent : sharedEpoch(); }
ipcMain.handle('shared-clock:get', () => ({ epoch: sharedEpochNow() }));
function syncSharedClock(force) {
  const e = sharedEpoch();
  const prev = red.sharedSent;
  if (!force && (e === prev || (e != null && prev != null && Math.abs(e - prev) <= 2))) return;
  red.sharedSent = e;
  sendToVisualizers('shared-clock', { epoch: e });
}

function onFollowerChanged() {
  if (!red.follower) return;
  const st = red.follower.status;
  /* Devralma yeni bir dönem açar (#814): görülenlerin en büyüğünden bir
     fazlası, diskte. Birincil bunu görünce geri çekilir. */
  if (st.state === 'active' && !red.wasActive) redTerms().bump(redAuth.beatTerm);
  if (red.client) {
    red.client.send({ type: 'peer-state', state: st.state });
    red.client.send({ type: 'peer-beat', at: Date.now(), state: st.state, term: redTerms().term });
  }
  /* İzlemeye her dönüşte taze kopya (#814): eskiden yalnız yetkiden
     dönüşte isteniyordu; kayıptan dönen yedek de birincilin son hâlini
     bir anlık görüntüyle doğrular. */
  if (st.state === 'following' && red.prevFollowState && red.prevFollowState !== 'following' && red.prevFollowState !== 'connecting' && !red.wasActive && red.client) {
    red.client.send({ type: 'peer-resync' });
  }
  red.prevFollowState = st.state;
  if (st.state !== 'active') redAuth.handback = null;
  if (st.state === 'active' && !red.wasActive) redNotify('takeover');
  if (st.state === 'active') console.log('[redundancy] yedek yetkiyi aldı (' + st.takenBy + ', dönem ' + redTerms().term + ')');
  if (red.isolated) {
    const want = redundancy.showSource(st.state, red.cfg, red.override);
    if (st.state === 'active' && want === 'local' && red.source !== 'local') {
      // Devralma yerel gösteriyle (#812): birincilin kopyası dosyasında kalır
      const l = redSpace().loadLocal();
      applyRedShow(l ? l.show : {}, 'local');
    } else if (st.state !== 'active' && red.wasActive) {
      /* Yetki bırakıldı: birincilin son kopyası canlıya ve birincilden taze
         bir anlık görüntü istenir (yetkideyken atılan iletiler). */
      red.override = null;
      const p = red.primaryLatest || (redSpace().loadPrimary() || {}).show;
      if (p) applyRedShow(p, 'primary'); else red.source = 'primary';
      if (red.client) red.client.send({ type: 'peer-resync' });
    }
  }
  red.wasActive = st.state === 'active';
  updateAuthority();
  notifyRedundancy();
}

/* ---------------------------------------------------------------------------
   GÖSTERİ PAKETİ (#812, show-package.js). Yedek ister, birincil manifesti
   kurar; yedek operatörü listeyi görüp onaylar (videolar ayrıca), parçalar
   ikişer ikişer istenir — kalp atışı aynı bağlantıda, araya girebilsin.
   --------------------------------------------------------------------------- */
const pkgHashCache = new Map(); // yol|boyut|mtime -> sha256
async function cachedFileHash(file) {
  const st = await fs.promises.stat(file);
  const key = file + '|' + st.size + '|' + st.mtimeMs;
  if (pkgHashCache.has(key)) return { size: st.size, sha256: pkgHashCache.get(key) };
  const h = await showPackage.hashFile(file);
  pkgHashCache.set(key, h);
  return { size: st.size, sha256: h };
}

/* Birincil: paketin girdileri (presetler, logolar, sahnelerin videoları,
   MilkDrop dokuları). `kinds`: yedeğin tanıdığı türler (eski yedek
   dokuları bilmiyor, manifestin tamamını reddederdi). */
async function buildPackageEntries(kinds) {
  const want = new Set(kinds || showPackage.KINDS);
  const entries = [];
  let i = 0;
  for (const p of (want.has('presets') ? presetsStore.list() : [])) {
    if (!p || !p.id || p.builtin) continue;
    const full = presetsStore.get(p.id);
    if (!full) continue;
    const bytes = Buffer.from(JSON.stringify(full), 'utf-8');
    entries.push({ kind: 'presets', id: p.id, name: p.name || p.id, ext: '.json', size: bytes.length, sha256: showPackage.sha256(bytes), bytes });
    if (++i % 25 === 0) await new Promise((r) => setImmediate(r));
  }
  for (const it of (want.has('logos') ? logoLibrary.loadManifest(logoLibDir()).items : [])) {
    if (!it || !it.id) continue;
    const info = logoLibrary.fileInfo(logoLibDir(), it.id);
    if (!info || !info.file) continue;
    try {
      const h = await cachedFileHash(info.file);
      entries.push({ kind: 'logos', id: it.id, name: it.name || it.id, ext: path.extname(info.file), size: h.size, sha256: h.sha256, src: info.file });
    } catch { /* okunamadı: pakete girmez */ }
  }
  // Yazı tipleri (#1176): gösterinin kullandığı ailelerin yüzleri; yedekte metin aynı yazı tipiyle çizilsin
  for (const f of (want.has('fonts') ? showFontFaces(currentConfig) : [])) {
    const info = fontLibrary.fileInfo(fontLibDir(), f.id);
    if (!info || !info.file) continue;
    try {
      const h = await cachedFileHash(info.file);
      entries.push({ kind: 'fonts', id: f.id, name: String(f.family || f.id) + (f.style ? ' ' + f.style : ''), ext: path.extname(info.file), size: h.size, sha256: h.sha256, src: info.file });
    } catch { /* okunamadı: pakete girmez */ }
  }
  for (const raw of (want.has('media') ? Object.keys(showMediaPaths(currentConfig)) : [])) {
    if (!raw || !fs.existsSync(raw)) continue;
    try {
      const h = await cachedFileHash(raw);
      entries.push({ kind: 'media', id: raw, name: path.basename(raw), ext: path.extname(raw), size: h.size, sha256: h.sha256, src: raw, ref: raw });
    } catch { /* okunamadı */ }
  }
  if (want.has('textures')) {
    for (const t of await showTextureFiles()) {
      try {
        const h = await cachedFileHash(t.file);
        entries.push({ kind: 'textures', id: t.name.toLowerCase(), name: t.name, ext: path.extname(t.name), size: h.size, sha256: h.sha256, src: t.file });
      } catch { /* okunamadı */ }
    }
  }
  return entries;
}

/* Gösterinin MilkDrop dokuları: içe aktarılan paketlerin dokuları (uygulamanın
   klasörü) hepsi; kullanıcının seçtiği klasörden yalnız kullanıcı
   presetlerinin ADIYLA istedikleri (klasör binlerce dosya olabilir). Ad
   çakışırsa motorun sırası: önce kullanıcının klasörü. */
const texWantCache = new Map(); // kimlik|güncelleme -> presetin istediği doku adları
async function showTextureFiles(only) {
  const wanted = new Set();
  let i = 0;
  for (const lean of presetsStore.list()) {
    if (!lean || !lean.id || lean.builtin || (only && !only.has(lean.id))) continue;
    const key = lean.id + '|' + (lean.updatedAt || 0);
    let names = texWantCache.get(key);
    if (!names) {
      const p = presetsStore.get(lean.id);
      if (!p) continue;
      names = Array.from(mdTex.userSamplers(typeof p.source === 'string' ? p.source : JSON.stringify(p)).names);
      texWantCache.set(key, names);
    }
    for (const n of names) wanted.add(n);
    // Büyük kütüphane: kalp atışı aynı iş parçacığında
    if (++i % 200 === 0) await new Promise((r) => setImmediate(r));
  }
  const out = [];
  const seen = new Set();
  const add = (dir, name) => {
    const k = name.toLowerCase();
    if (seen.has(k)) return;
    const t = mdTex.textureFileInfo(dir, name, TEX_MAX_BYTES);
    if (!t) return;
    seen.add(k);
    out.push({ name, file: t.file });
  };
  const user = textureDir();
  if (user) for (const n of mdTex.listTextures(user).names) if (wanted.has(n.replace(/\.[^.]+$/, '').toLowerCase())) add(user, n);
  // Sahne paketi (#449) yalnız kendi presetlerinin dokularını taşır
  for (const n of mdTex.listTextures(managedTextureDir()).names) if (!only || wanted.has(n.replace(/\.[^.]+$/, '').toLowerCase())) add(managedTextureDir(), n);
  return out;
}

async function servePackageManifest(client, kinds) {
  const entries = await buildPackageEntries(kinds);
  const manifest = showPackage.buildManifest(entries, { version: app.getVersion() });
  const byPath = new Map();
  for (const e of entries) byPath.set(showPackage.entryName(e.kind, e.id, e.ext), e);
  red.pkgServe = { pkg: manifest.pkg, byPath };
  streamServer.sendJson(client, { type: 'pkg-manifest', manifest });
}

// Birincil: yalnız son manifestteki dosyalar, adıyla (yedek yol veremez)
async function servePackageChunk(client, msg) {
  const sv = red.pkgServe;
  if (!sv || msg.pkg !== sv.pkg) { streamServer.sendJson(client, { type: 'pkg-error', pkg: msg.pkg, code: 'unknown-pkg' }); return; }
  const e = sv.byPath.get(msg.path);
  const c = Number(msg.c);
  if (!e || !Number.isInteger(c)) { streamServer.sendJson(client, { type: 'pkg-error', pkg: msg.pkg, code: 'unknown' }); return; }
  let part;
  if (e.bytes) {
    const buf = e.bytes.subarray(c * showPackage.CHUNK, (c + 1) * showPackage.CHUNK);
    part = { buf, sha: showPackage.sha256(buf) };
  } else {
    part = await showPackage.readChunk(e.src, e.size, c);
  }
  if (part.error) { streamServer.sendJson(client, { type: 'pkg-error', pkg: msg.pkg, code: part.error, path: msg.path }); return; }
  streamServer.sendJson(client, { type: 'pkg-chunk', pkg: msg.pkg, path: msg.path, c, sha: part.sha, b64: part.buf.toString('base64') });
}

function pkgSend(requests) {
  if (!red.client || !red.pull) return;
  for (const r of requests || []) red.client.send(Object.assign({ type: 'pkg-get', pkg: red.pull.status.pkg }, r));
}
function onPackageManifest(msg) {
  if (!red.pull) red.pull = showPackage.createPull({ window: 2, root: redSpace().pkgRoot });
  const auto = red.pullAuto;
  red.pull.offer(msg.manifest);
  // Birincil yeniden başladıysa aynı paket (aynı özet) onay istemeden sürer
  /* `any`: birincilin "farkı gönder"i (#812) — videosuz paket onay istemeden
     iner; sonra aynı paket gibi sürdürülür. */
  if (auto && (auto.any || red.pull.status.pkg === auto.pkg)) {
    try {
      pkgSend(red.pull.confirm({ media: auto.media }, pkgReceiver));
      finishPull();
      red.pullAuto = { pkg: red.pull.status.pkg, media: auto.media };
    } catch (err) {
      red.pull.fail('stage');
      console.error('[redundancy] paket hazırlanamadı:', err && err.message);
    }
  }
  notifyRedundancy();
}
function pkgReceiver(manifest, only) {
  return showPackage.createReceiver({ root: redSpace().pkgRoot, manifest, only });
}
function onPackageChunk(msg) {
  if (!red.pull) return;
  const r = red.pull.chunk(msg, Date.now());
  pkgSend(r.requests);
  if (r.done) finishPull();
  notifyRedundancySoon();
}
/* Doğrulama ve takas. Parça gelince (chunk) ya da hiçbir şey eksik değilken
   onay/sürdürme anında (#812: öncekinden dolan pakette parça hiç gelmez). */
function finishPull() {
  if (!red.pull || red.pull.status.state !== 'verifying') return;
  red.pull.finish().then((ok) => {
    if (ok && ok.retry) pkgSend(ok.retry);
    else if (ok === true) { red.pullAuto = null; installPackage(); }
    notifyRedundancy();
  }).catch(() => notifyRedundancy());
}
function onPackageError(msg) {
  if (!red.pull) return;
  if (msg.code === 'unknown-pkg' && red.pullAuto) {
    // Birincil manifesti unuttu (yeniden başladı): yeniden iste, aynıysa sürer
    if (red.client) red.client.send({ type: 'pkg-request', kinds: showPackage.KINDS });
    return;
  }
  red.pull.fail(msg.code);
  notifyRedundancy();
}

/* Doğrulanmış paketin okunuşu (#812). Hiçbir şey yedeğin kütüphanesine
   YAZILMAZ:
     - bu makinede olmayan preset/logo → yalıtılmış katman (`red.overlay`),
       `isolated` listesinde; operatör tek tek kütüphaneye ekleyebilir
     - aynı kimlik, aynı içerik → `same`
     - aynı kimlik, farklı içerik → yerel olan kalır, `conflicts` listesinde
   Videolar paketin içinde kalır; birincilin sahnesi onlara eşlenir. */
function loadPackageOverlay() {
  const root = redSpace().pkgRoot;
  const man = showPackage.currentManifest(root);
  const presets = new Map();
  const logos = new Map();
  const textures = new Map();
  const fonts = new Map();
  if (!man) {
    red.overlay = { presets, logos, fonts };
    setPackageTextures(textures);
    return null;
  }
  const res = { at: Date.now(), added: 0, same: 0, media: 0, conflicts: [], isolated: [], isolatedCount: 0 };
  for (const it of man.items) {
    const file = showPackage.currentFile(root, it);
    if (it.kind === 'presets') {
      const p = showPackage.readJson(file);
      if (!p || typeof p.id !== 'string') continue;
      const own = presetsStore.get(p.id);
      const name = String(p.name || p.id).slice(0, 120);
      if (!own) {
        presets.set(p.id, Object.assign({}, p, { builtin: false, fromPrimary: true }));
        res.isolatedCount++;
        res.isolated.push({ kind: 'preset', id: p.id, name });
      } else if (showInventory.presetFp(own) === showInventory.presetFp(p)) res.same++;
      else res.conflicts.push({ kind: 'preset', id: p.id, name });
    } else if (it.kind === 'logos') {
      const own = logoLibrary.fileInfo(logoLibDir(), it.id);
      const name = String(it.name || it.id).slice(0, 120);
      if (!own || !own.file) {
        logos.set(String(it.id), { file, name: it.name || it.id });
        res.isolatedCount++;
        res.isolated.push({ kind: 'logo', id: it.id, name });
      } else if (showInventory.fileFp(own.file) === showInventory.fileFp(file)) res.same++;
      else res.conflicts.push({ kind: 'logo', id: it.id, name });
    } else if (it.kind === 'fonts') {
      // Yazı tipi (#1176): bu makinede yoksa ayrı alandan okunur, kitaplığa kendiliğinden girmez
      const own = fontLibrary.fileInfo(fontLibDir(), it.id);
      const name = String(it.name || it.id).slice(0, 120);
      if (!own || !own.file) {
        fonts.set(String(it.id), { file, name: it.name || it.id });
        res.isolatedCount++;
        res.isolated.push({ kind: 'font', id: it.id, name });
      } else if (showInventory.fileFp(own.file) === showInventory.fileFp(file)) res.same++;
      else res.conflicts.push({ kind: 'font', id: it.id, name });
    } else if (it.kind === 'media') res.media++;
    else if (it.kind === 'textures') {
      // Ad → dosya: depodaki adı küçük harfli ve özetli, motor özgün adla arıyor
      const name = String(it.name || '');
      if (mdTex.isTextureFile(name) && !/[\\/]/.test(name)) textures.set(name.toLowerCase(), { name, file });
    }
  }
  setPackageTextures(textures);
  res.conflicts = res.conflicts.slice(0, 200);
  res.isolated = res.isolated.slice(0, 200);
  red.overlay = { presets, logos, fonts };
  red.pkgResult = res;
  return res;
}

function installPackage() {
  if (!loadPackageOverlay()) return;
  // Paketteki yazı tipleri pencerelerin listesine girsin
  broadcastFonts();
  // Çizilen birincil kopyasının videoları pakettekine, presetleri katmana
  if (red.isolated && red.source === 'primary') {
    const show = primaryShowNow();
    if (show) applyRedShow(show, 'primary');
    else syncOverlay();
  }
  notifyRedundancy();
}

/* ---------------------------------------------------------------------------
   GÖSTERİ KARŞILAŞTIRMASI (#541, show-inventory.js). Birincil yedekten
   envanter ister, kendi envanteriyle karşılaştırır; fark listesi panelde.
   Operatör onaylarsa presetler ve logolar birincilden gönderilir; video
   dosyaları yalnız bildirilir.
   --------------------------------------------------------------------------- */
const showInventory = require('./show-inventory');
const PreshowRefs = require('../shared/preshow-refs');
const presetFpCache = new Map();
let localInvBusy = null;

// Sahnelerin başvurduğu video adresleri (kapalı katmanlar dahil)
/* Gösterinin kullandığı kitaplık yazı tiplerinin aileleri ve o ailelerin bütün
   yüzleri (#1176). Kalınlık kaydırıcısı Bold dosyasını seçebilsin diye aile
   bütün gelir; kitaplığın geri kalanı (adlar dahil) dışarı verilmez. */
function showFontFaces(cfg) {
  const ids = fontLibrary.usedFontIds(cfg || {});
  if (!ids.size) return [];
  const all = fontFacesForShow();
  const fams = new Set(all.filter((f) => ids.has(f.id)).map((f) => String(f.family || '').toLowerCase()));
  return all.filter((f) => fams.has(String(f.family || '').toLowerCase())).map(publicFace);
}
/* Sayfalara giden yüz kaydı (panel sv-font://meta/list, OBS /font-list): yol yok; eksenler
   değişken yazı tipinin kalınlık ve genişlik (wdth, #1176) aralığı için */
function publicFace(f) {
  const axes = (Array.isArray(f.axes) ? f.axes : []).filter((a) => a && /^[A-Za-z0-9 ]{4}$/.test(String(a.tag || '')))
    .slice(0, 16).map((a) => ({ tag: String(a.tag), min: Number(a.min) || 0, def: Number(a.def) || 0, max: Number(a.max) || 0 }));
  return { id: f.id, family: f.family, style: f.style, weight: f.weight, weightMin: f.weightMin, weightMax: f.weightMax, italic: f.italic, variable: f.variable, axes };
}

// Video ve (#1178) çizelge ses dosyaları: yedek ve gösteri paketi gösterinin kullandığı her dosyayı taşısın
function showMediaRefs(cfg) {
  const out = [];
  for (const r of PreshowRefs.collect(cfg, { all: true })) if ((r.kind === 'media' || r.kind === 'audio') && out.indexOf(r.id) < 0) out.push(r.id);
  return out;
}

/* Sahnenin ve kayıtlı sahnelerin video dosyaları (yol → parmak izi).
   Kapalı ya da susturulmuş katmanlar da: yedeğe geçen operatör o katmanı
   açınca video orada olmalı. Liste gösteri öncesi denetimin gezdiği
   yuvalarla aynı (preshow-refs). */
function showMediaPaths(cfg) {
  const files = new Set(showMediaRefs(cfg));
  const out = {};
  for (const f of files) {
    const raw = mediaUrl.fromMediaUrl(f);
    out[raw] = raw && fs.existsSync(raw) ? showInventory.fileFp(raw) : 'missing';
  }
  return out;
}

/* Yerel envanter. Büyük MilkDrop kütüphanesinde preset özeti önbellekten
   (kimlik|güncelleme); hesap 200 presette bir olay döngüsüne bırakılır —
   kalp atışı aynı iş parçacığında. */
function buildLocalInventory() {
  if (localInvBusy) return localInvBusy;
  localInvBusy = (async () => {
    const presets = [];
    let i = 0;
    for (const lean of presetsStore.list()) {
      if (!lean || !lean.id) continue;
      const key = lean.id + '|' + (lean.updatedAt || 0);
      let fp = presetFpCache.get(key);
      if (!fp) {
        const p = presetsStore.get(lean.id);
        if (!p) continue;
        fp = showInventory.presetFp(p);
        presetFpCache.set(key, fp);
      }
      presets.push({ id: lean.id, fp });
      if (++i % 25 === 0) await new Promise((r) => setImmediate(r));
    }
    /* Logo: dosyanın kendisinden (boyut + baş/son özeti). Kitaplık
       kaydındaki `fp` eski öğelerde yok; ona güvenmek aynı dosyayı farklı
       gösteriyordu. Logolar küçük ve az. */
    const logos = logoLibrary.loadManifest(logoLibDir()).items.filter((it) => it && it.id).map((it) => {
      const info = logoLibrary.fileInfo(logoLibDir(), it.id);
      return { id: it.id, size: info ? info.size : 0, fp: info && info.file ? showInventory.fileFp(info.file) : 'missing' };
    });
    return showInventory.build({ version: app.getVersion(), cfg: currentConfig, presets, logos, media: showMediaPaths(currentConfig) });
  })().finally(() => { localInvBusy = null; });
  return localInvBusy;
}

// Birincil: farkın okunur listesi (panel)
function labelDiff(d) {
  if (d.kind === 'preset') { const p = presetsStore.get(d.id); return p && p.name ? p.name : d.id; }
  if (d.kind === 'logo') {
    const it = logoLibrary.loadManifest(logoLibDir()).items.find((x) => x && x.id === d.id);
    return it && it.name ? it.name : d.id;
  }
  if (d.kind === 'media') return path.basename(d.id);
  return d.id;
}

async function compareShow() {
  if (red.role !== 'primary' || !red.backupInv) return null;
  const own = await buildLocalInventory();
  const list = showInventory.diff(own, red.backupInv);
  red.show = {
    hash: own.hash, peerHash: red.backupInv.hash, checkedAt: Date.now(),
    differences: list.filter((d) => d.status !== 'extra').length,
    pushable: list.filter((d) => d.pushable && d.status !== 'extra').length,
    items: list.slice(0, 40).map((d) => Object.assign({}, d, { label: labelDiff(d) })),
  };
  // Yedek de bilsin (#814): geri verme "gösteriler aynı" koşulunu buradan okur
  streamServer.sendPeers({ type: 'compare-result', differences: red.show.differences, hash: red.show.hash, at: Date.now() });
  notifyRedundancy();
  return red.show;
}

function requestInventory() {
  if (red.role === 'primary' && streamServer.peerCount()) {
    red.invReq = (red.invReq || 0) + 1;
    streamServer.sendPeers({ type: 'inventory-request', id: red.invReq });
  }
}

// Birincil: yedeğin envanter parçaları
function onPeerInventory(msg) {
  if (!msg || typeof msg.items !== 'object' || !Number.isInteger(msg.part) || !Number.isInteger(msg.of)) return;
  if (msg.part === 0 || !red.invParts || red.invParts.id !== msg.id) red.invParts = { id: msg.id, items: {}, got: 0 };
  // Yedeğin yetenekleri (#812): 'pkg' = gönderimi gösteri paketiyle çeker
  if (msg.part === 0) red.backupCaps = Array.isArray(msg.caps) ? msg.caps.filter((c) => typeof c === 'string').slice(0, 10) : [];
  Object.assign(red.invParts.items, msg.items);
  red.invParts.got++;
  if (red.invParts.got >= msg.of) {
    red.backupInv = { items: red.invParts.items, hash: showInventory.hashOf(red.invParts.items) };
    red.invParts = null;
    compareShow().catch(() => {});
  }
}

// Yedek: envanteri parça parça gönder
async function sendInventory(reqId) {
  if (!red.client) return;
  const inv = await buildLocalInventory();
  const parts = showInventory.chunks(inv.items, 2000);
  /* Yalıtılmış yedek "farkı gönder"i paketle çeker (#812): birincil öğeleri
     tek tek, logonun tamamını tek iletide yollamaz. */
  const caps = red.isolated ? ['pkg'] : [];
  parts.forEach((items, part) => red.client.send(Object.assign({ type: 'peer-inventory', id: reqId, part, of: parts.length, items }, part === 0 ? { caps } : {})));
}

/* Yedek: birincilden gelen öğe. Bağlantı eşleşme parolasıyla doğrulandı;
   yalnız uygulamanın kendi kitaplıklarına yazılır ve içe aktarmadaki
   denetimlerden geçer. */
function onPrimaryAsset(msg) {
  /* Yalıtılmış yedek (#812) kütüphanesine doğrudan yazmaz: birincilin
     "farkı gönder"i gösteri paketini (videosuz) çektirir; eksikler paketin
     katmanında kalır, operatör tek tek kütüphaneye alır. */
  if (red.isolated) { pullPackageForPush(); return false; }
  /* Yedeğin kendi öğesi ezilmez (#812): aynı kimlik varsa gönderim atlanır;
     birincilin sürümü gösteri paketiyle gelir ve operatör tek tek seçer. */
  if (msg.kind === 'preset' && msg.preset && typeof msg.preset === 'object' && typeof msg.preset.id === 'string') {
    if (presetsStore.has(msg.preset.id)) return false;
    const r = presetsStore.save(Object.assign({}, msg.preset, { builtin: false }));
    if (r.ok) broadcastPresetDelta([r.preset], []);
    return r.ok;
  }
  if (msg.kind === 'logo' && typeof msg.b64 === 'string') {
    const own = logoLibrary.fileInfo(logoLibDir(), String(msg.id || ''));
    if (own && own.file) return false;
    const r = logoLibrary.importBytes(logoLibDir(), { id: msg.id, name: msg.name, ext: msg.ext, bytes: Buffer.from(msg.b64, 'base64') });
    return r.ok;
  }
  return false;
}

function pullPackageForPush() {
  const st = red.pull && red.pull.status ? red.pull.status.state : 'idle';
  if (st === 'transferring' || st === 'verifying') return;
  // Gönderim öğe öğe gelir: ilk öğe paketi ister, gerisi aynı isteğe düşer
  const now = Date.now();
  if (now - (red.pushPullAt || 0) < 3000) return;
  red.pushPullAt = now;
  if (!red.client) return;
  if (!red.pull) red.pull = showPackage.createPull({ window: 2, root: redSpace().pkgRoot });
  red.pull.cancel();
  red.pullAuto = { any: true, media: false };
  red.client.send({ type: 'pkg-request', kinds: showPackage.KINDS });
  notifyRedundancySoon();
}

// Birincil: farkı gönder (operatör panelde onayladı)
ipcMain.handle('redundancy:push', async () => {
  if (red.role !== 'primary' || !streamServer.peerCount() || !red.show) return { ok: false, sent: 0 };
  const own = await buildLocalInventory();
  const list = showInventory.diff(own, red.backupInv).filter((d) => d.pushable && d.status !== 'extra');
  /* Yeni yedek (#812) öğeleri gösteri paketinden, 256 KB'lık parçalarla
     çeker: burada yalnız küçük bir haber gider. Büyük bir logoyu tek
     iletide yollamak aynı bağlantıdaki kalp atışını saniyelerce bekletiyordu
     (soğuk açılışta 1,7 sn ölçüldü). */
  if (Array.isArray(red.backupCaps) && red.backupCaps.indexOf('pkg') >= 0) {
    streamServer.sendPeers({ type: 'push-notice', n: list.length });
    return { ok: true, sent: list.length, via: 'package' };
  }
  let sent = 0;
  for (const d of list) {
    if (d.kind === 'preset') {
      const p = presetsStore.get(d.id);
      if (!p) continue;
      streamServer.sendPeers({ type: 'asset', kind: 'preset', preset: p });
      sent++;
    } else if (d.kind === 'logo') {
      const info = logoLibrary.fileInfo(logoLibDir(), d.id);
      if (!info || !info.file) continue;
      const it = logoLibrary.loadManifest(logoLibDir()).items.find((x) => x && x.id === d.id) || {};
      let bytes;
      try { bytes = fs.readFileSync(info.file); } catch { continue; }
      streamServer.sendPeers({ type: 'asset', kind: 'logo', id: d.id, name: it.name || d.id, ext: path.extname(info.file).toLowerCase(), b64: bytes.toString('base64') });
      sent++;
    }
    // Eski yedek: her öğeden sonra olay döngüsü nefes alsın, kalp atışı arada gitsin
    await new Promise((r) => setImmediate(r));
  }
  requestInventory();
  return { ok: true, sent };
});
ipcMain.handle('redundancy:compare', () => { requestInventory(); return redundancyStatus(); });

/* ---------------------------------------------------------------------------
   GÖSTERİ ÖNCESİ DENETİM (#545, preshow.js). Durum burada toplanır:
   ekranlar, çıkışların kare hızı (ölçer iletisinden), ses karesinin yaşı,
   sahnenin dosyaları, yedeklilik, disk.
   --------------------------------------------------------------------------- */
const preshow = require('./preshow');
const outputFps = new Map(); // webContents kimliği -> { fps, measuring, paused, cap, at }
const outputOpenedAt = new WeakMap(); // pencere -> açılış zamanı
/* Son denetimin gösterdiği eksik dosya yolları: panel yalnız bunları
   klasörde açtırabilir (IPC'den gelen keyfi yol açılmaz). */
let preshowPaths = new Set();
let lastAudioFrameAt = 0;
let lastMeterLevel = 0;

/* Windows'ta Chromium bütün pencereleri TEK bir dikey senkronla çiziyor:
   birincil ekranın ve çıkış penceresi açık ekranların EN YAVAŞI. Ölçüldü
   (75 Hz birincil, 60 Hz ve 165 Hz ikincil; pencere başına rAF):
     yalnız 165           → 75
     75 birincil + 165    → 75, 75
     60 + 165             → 60, 60
     75 birincil + 60     → 60, 60   (birincil bile 60'a iniyor)
   Kilidi kaldıran --disable-frame-rate-limit dikey senkronu da bırakıyor
   (ölçüldü: 533–629 fps, kareler ekrana hizasız); kullanılmıyor.
   Dönen: { hz, label, primary } — ortak hız ve onu belirleyen ekran;
   Windows dışında null (her pencere kendi ekranında). */
function sharedOutputRate(list) {
  if (process.platform !== 'win32') return null;
  const displays = list || getDisplayList();
  const primary = displays.find((d) => d.isPrimary);
  let best = primary && primary.refreshRate ? { hz: primary.refreshRate, label: primary.label, primary: true } : null;
  for (const [displayId, win] of visualizerWins) {
    if (!win || win.isDestroyed()) continue;
    const d = displays.find((x) => String(x.id) === String(displayId));
    if (d && d.refreshRate && (!best || d.refreshRate < best.hz)) best = { hz: d.refreshRate, label: d.label, primary: !!d.isPrimary };
  }
  return best;
}

function outputTarget(displayId, cap, shared) {
  const all = screen.getAllDisplays();
  const d = all.find((x) => String(x.id) === String(displayId));
  let hz = (d && d.displayFrequency) || 60;
  if (shared && shared.hz) hz = Math.min(hz, shared.hz);
  return cap > 0 ? Math.min(cap, hz) : hz;
}

function freeBytes(dir) {
  try { const st = fs.statfsSync(dir); return st.bavail * st.bsize; } catch { return Infinity; }
}

/* Eksik dosyalar, nedeni ve yeriyle. Preset için diskte dosyası varsa ama
   okunamıyorsa (bozuk JSON) bu ayrı söylenir: çözüm başka.
   `path` gösterilecek tam yol (var olmasa da: kullanıcı nerede aradığını
   görsün); `reveal` açılabilecek VAR OLAN dosya ya da klasör, yoksa boş.
   Logo kitaplığı klasörü verilmez: dosyalar orada kimlikle duruyor. */
function preshowMissing(cfg) {
  const libIds = new Set(logoLibrary.loadManifest(logoLibDir()).items.map((x) => x && x.id));
  const out = [];
  for (const r of PreshowRefs.collect(cfg)) {
    if (r.kind === 'preset') {
      if (presetsStore.has(r.id)) continue;
      const file = path.join(presetsStore.dir(), String(r.id).replace(/[^A-Za-z0-9_-]/g, '') + '.json');
      const exists = fs.existsSync(file);
      out.push(Object.assign({}, r, {
        name: r.id, reason: exists ? 'unreadable' : 'absent', path: exists ? file : '',
        reveal: exists ? file : presetsStore.dir(), revealFile: exists,
      }));
    } else if (r.kind === 'logo') {
      if (libIds.has(r.id)) continue;
      out.push(Object.assign({}, r, { name: r.id, reason: 'absent', path: '', reveal: '', revealFile: false }));
    } else if (r.kind === 'font') {
      // İçe aktarılan yazı tipi kitaplıkta değil (#1176/#1178): metin yedek yazı tipiyle çizilir
      if (fontKnownForShow(r.id)) continue;
      out.push(Object.assign({}, r, { name: r.id, reason: 'absent', path: '', reveal: '', revealFile: false }));
    } else {
      const raw = mediaUrl.fromMediaUrl(r.id);
      if (raw && fs.existsSync(raw)) continue;
      const dir = raw ? path.dirname(raw) : '';
      out.push(Object.assign({}, r, {
        name: raw ? path.basename(raw) : String(r.id), reason: 'absent', path: raw || '',
        reveal: dir && fs.existsSync(dir) ? dir : '', revealFile: false,
      }));
    }
  }
  return out;
}

async function preshowCheck() {
  const cfg = currentConfig || {};
  const list = getDisplayList();
  const displays = list.map((d) => ({ id: d.id, label: d.label }));
  const shared = sharedOutputRate(list);
  const now = Date.now();
  const outputs = [];
  for (const [displayId, win] of visualizerWins) {
    if (!win || win.isDestroyed()) continue;
    const m = outputFps.get(win.webContents.id);
    const fresh = m && now - m.at < 3000;
    // Açılışın ilk 3 sn'si ölçüm payı; sonra ileti yoksa pencere çizmiyor
    const young = now - (outputOpenedAt.get(win) || 0) < 3000;
    const d = list.find((x) => String(x.id) === String(displayId));
    outputs.push({
      displayId,
      label: d ? d.label : String(displayId),
      fps: fresh ? m.fps : 0,
      measuring: fresh ? !!m.measuring : young,
      stale: !fresh && !young,
      paused: fresh ? !!m.paused : false,
      target: outputTarget(displayId, fresh ? m.cap : 0, shared),
      cap: fresh ? m.cap : 0,
      hz: d ? d.refreshRate : 0,
    });
  }
  // Sahnenin başvurduğu dosyalar: video yolları, logo kitaplığı, kullanıcı presetleri
  const missing = preshowMissing(cfg);
  preshowPaths = new Set(missing.map((x) => x.reveal).filter(Boolean));
  let exportDir = '';
  try { exportDir = app.getPath('videos'); } catch { exportDir = app.getPath('userData'); }
  const disks = [
    { label: 'userData', free: freeBytes(app.getPath('userData')) },
    { label: 'temp', free: freeBytes(require('os').tmpdir()) },
    { label: 'export', free: freeBytes(exportDir) },
  ];
  return preshow.evaluate({
    displays,
    wantedDisplays: (cfg.display && Array.isArray(cfg.display.ids)) ? cfg.display.ids : [],
    outputs,
    sharedRate: shared,
    audio: { wanted: captureWanted() || !!bridge.input, ageMs: lastAudioFrameAt ? now - lastAudioFrameAt : Infinity, level: lastMeterLevel },
    missing,
    redundancy: redundancyStatus(),
    artnet: cfg.artnet && cfg.artnet.enabled ? { host: cfg.artnet.host || '255.255.255.255', universe: cfg.artnet.universe | 0 } : null,
    bridge: bridge.input ? { receive: true, state: bridge.input.state, fallback: bridge.cfg.fallback, fallbackSource: bridge.cfg.fallbackSource || '', problem: audioBridge.problem(bridge.cfg),
      from: bridge.receiver ? (function (r) { return r.host ? (r.name ? r.name + ' — ' : '') + r.host + ':' + r.port : ''; })(bridge.receiver.status()) : '' }
      : (bridge.cfg.receive ? { receive: true, state: 'waiting', fallback: bridge.cfg.fallback, problem: audioBridge.problem(bridge.cfg) } : null),
    disks,
  });
}
ipcMain.handle('preshow:check', () => preshowCheck());

/* EKSİK MEDYA VE TOPLAMA (#1178). Yalnız gösterinin (o anki yapılandırmanın)
   başvurduğu dosyalar raporlanır ve kopyalanır; panelden gelen yol kabul edilmez. */
const mediaCollect = require('./media-collect');
let mediaCollectJob = null;
function mediaReport() {
  return mediaCollect.report(PreshowRefs.collect(currentConfig || {}, { all: true }), (id) => mediaUrl.fromMediaUrl(String(id || '')) || '');
}
/* SARMA KOPYASI (#1174, media-proxy.js). Panel bir video adresi verir; yalnız şimdiki ayarda
   duran ya da kitaplıktaki dosya için çalışır (yol panelden serbestçe gelmez). */
let mediaProxy = null;
function mediaProxyApi() {
  if (!mediaProxy) {
    mediaProxy = require('./media-proxy').createMediaProxy({
      dir: () => path.join(app.getPath('userData'), 'media-proxies'),
      ffmpeg: () => resolveFfmpeg(),
      onEvent: (e) => {
        notifyAdmin('media-proxy', { url: mediaUrl.toMediaUrl(e.src), state: e.state, progress: e.progress });
        if (e.state === 'ready') scheduleProxyMap(true);
      },
    });
  }
  return mediaProxy;
}
/* Kopya EŞLEMİ: ayardaki video adresi (metnin kendisi) → kopyanın anahtarı. Çiziciler adrese
   `?p=<anahtar>` ekleyip kopyayı ayrı adresle açar; özgün adres hep özgün dosyayı verir. Böylece
   açık bir oynatıcının parça istekleri arasında dosya değişmez (aynı adresin bir isteği özgün,
   sonraki kopya olsaydı oynatıcı iki dosyayı karıştırırdı). Dosya değişince anahtar uymaz. */
let proxyMapSig = '';
let proxyMapNow = {};
let proxyMapTimer = null;
function proxyMap() {
  const out = {};
  const api = mediaProxyApi();
  for (const s of linkMediaLib.videoRefs(currentConfig || {})) {
    const raw = mediaUrl.fromMediaUrl(s);
    if (!raw || !path.isAbsolute(raw) || !api.ready(raw)) continue;
    const k = api.keyOf(raw);
    if (k) out[s] = k;
  }
  return out;
}
function scheduleProxyMap(now) {
  if (proxyMapTimer) clearTimeout(proxyMapTimer);
  proxyMapTimer = setTimeout(() => {
    proxyMapTimer = null;
    let map = {};
    try { map = proxyMap(); } catch { map = {}; }
    const sig = JSON.stringify(map);
    if (sig === proxyMapSig) return;
    proxyMapSig = sig;
    proxyMapNow = map;
    sendToVisualizers('media-proxies', map);
    notifyAdmin('media-proxies', map);
  }, now ? 0 : 500);
}
function proxySource(url) {
  const raw = typeof url === 'string' ? mediaUrl.fromMediaUrl(url) : null;
  if (!raw || !path.isAbsolute(raw)) throw Object.assign(new Error('bad-url'), { code: 'bad-url' });
  if (!isConfiguredMedia(currentConfig, raw, mediaUrl) && !mediaLibrary.ownsPath(mediaLibDir(), raw)) throw Object.assign(new Error('not-allowed'), { code: 'not-allowed' });
  return raw;
}
const proxyFail = (e) => ({ ok: false, error: (e && e.code) || 'failed' });
ipcMain.handle('media-proxy:status', (e, url) => { try { return Object.assign({ ok: true }, mediaProxyApi().status(proxySource(url))); } catch (x) { return proxyFail(x); } });
ipcMain.handle('media-proxy:analyze', async (e, url) => { try { return Object.assign({ ok: true }, await mediaProxyApi().analyze(proxySource(url))); } catch (x) { return proxyFail(x); } });
ipcMain.handle('media-proxy:build', async (e, url) => { try { return Object.assign({ ok: true }, await mediaProxyApi().build(proxySource(url))); } catch (x) { return proxyFail(x); } });
ipcMain.handle('media-proxy:cancel', () => ({ ok: mediaProxyApi().cancel() }));
ipcMain.handle('media-proxy:remove', (e, url) => { try { const ok = mediaProxyApi().remove(proxySource(url)); scheduleProxyMap(true); return { ok }; } catch (x) { return proxyFail(x); } });
ipcMain.handle('media-proxy:usage', () => Object.assign({ ok: true }, mediaProxyApi().usage()));
ipcMain.handle('media-proxy:clear', () => { const removed = mediaProxyApi().clear(); scheduleProxyMap(true); return { ok: true, removed }; });
// Çizicilerin ilk eşlemi (açılışta; sonra 'media-proxies' olayıyla)
ipcMain.handle('media-proxy:map', () => { try { proxyMapNow = proxyMap(); proxyMapSig = JSON.stringify(proxyMapNow); } catch { /* boş */ } return proxyMapNow; });

ipcMain.handle('media:report', () => {
  const items = mediaReport();
  return { items, total: items.reduce((n, x) => n + x.size, 0), missing: items.filter((x) => !x.exists).length };
});
// Eksik dosyaları seçilen klasörde (alt klasörleriyle) ad eşleşmesiyle arar
ipcMain.handle('media:find-in-folder', async () => {
  const missing = mediaReport().filter((x) => !x.exists && x.path);
  if (!missing.length) return { ok: true, found: [], missing: 0 };
  const r = await dialog.showOpenDialog(adminWin, { title: trUi('Eksik Dosyaları Ara', 'Find Missing Files'), properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const res = await mediaCollect.scan(r.filePaths[0]);
  const found = [];
  for (const m of missing) {
    const hit = PreshowRefs.matchMissing(m.path, res.files);
    if (hit) found.push({ kind: m.kind, id: m.id, name: m.name, to: mediaUrl.toMediaUrl(hit), path: hit });
  }
  return { ok: true, found, missing: missing.length, truncated: res.truncated, folder: r.filePaths[0] };
});
// Kullanılan dosyaları bir klasöre kopyala; dönen eşlemeyle panel başvuruları çevirebilir
ipcMain.handle('media:collect', async () => {
  if (mediaCollectJob) return { ok: false, error: 'busy' };
  const items = mediaReport().filter((x) => x.exists);
  if (!items.length) return { ok: false, error: 'empty' };
  const r = await dialog.showOpenDialog(adminWin, { title: trUi('Medyayı Bu Klasöre Topla', 'Collect Media Into This Folder'), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const dest = r.filePaths[0];
  // Aynı dosya iki kez başvurulmuş olabilir: bir kez kopyalanır
  const uniq = [];
  const seenPath = new Set();
  for (const it of items) { const k = path.resolve(it.path).toLowerCase(); if (!seenPath.has(k)) { seenPath.add(k); uniq.push(it); } }
  const signal = { cancelled: false };
  mediaCollectJob = signal;
  try {
    const res = await mediaCollect.collect(uniq, dest, PreshowRefs.uniqueName, (p) => notifyAdmin('media-collect-progress', p), signal);
    // Başvuru eşlemesi: aynı dosyaya giden bütün kimlikler yeni adrese
    const byPath = new Map(res.copied.map((c) => [path.resolve(c.from).toLowerCase(), c.to]));
    const map = items.filter((it) => byPath.has(path.resolve(it.path).toLowerCase()))
      .map((it) => ({ kind: it.kind, from: it.id, to: mediaUrl.toMediaUrl(byPath.get(path.resolve(it.path).toLowerCase())) }));
    return { ok: res.ok, cancelled: res.cancelled, copied: res.copied.length, failed: res.failed, map, folder: dest };
  } finally {
    mediaCollectJob = null;
  }
});
ipcMain.handle('media:collect-cancel', () => { if (mediaCollectJob) mediaCollectJob.cancelled = true; return true; });
// Eksik dosyayı/klasörü göster: yalnız son denetimin verdiği yollar
ipcMain.handle('preshow:reveal', (e, p) => {
  if (typeof p !== 'string' || !preshowPaths.has(p)) return false;
  if (fs.existsSync(p) && fs.statSync(p).isFile()) shell.showItemInFolder(p);
  else shell.openPath(p);
  return true;
});

ipcMain.handle('redundancy:status', () => redundancyStatus());
ipcMain.handle('redundancy:takeover', () => {
  if (red.role !== 'backup' || !red.follower) return redundancyStatus();
  if (red.follower.takeover(Date.now())) onFollowerChanged();
  return redundancyStatus();
});
ipcMain.handle('redundancy:release', () => {
  if (red.role !== 'backup' || !red.follower) return redundancyStatus();
  if (red.follower.release(Date.now())) onFollowerChanged();
  return redundancyStatus();
});
/* Yerel gösteriyi bir arşivden geri yükle (#812; operatör panelde onayladı).
   O anki gösteri önce arşivlenir. Yedek rolünde birincilin kopyası
   çiziliyorsa canlı görüntü değişmez: geri yüklenen, yerel gösteri olur
   (rol kapanınca ya da "Bu Makinenin Gösterisine Geç"te gelir). */
ipcMain.handle('redundancy:restore-archive', (e, name) => {
  const sp = redSpace();
  const a = sp.readArchive(name);
  if (!a || !currentConfig) return { ok: false, error: 'archive' };
  if (saveQueued) flushSettings();
  let backup = '';
  try {
    if (red.isolated) {
      const l = sp.loadLocal();
      backup = sp.archiveShow(l ? l.show : ShowKeys.pick(currentConfig, ShowKeys.REPLICATED));
      sp.saveLocal(a.show);
      if (red.source === 'local') applyRedShow(a.show, 'local');
    } else {
      backup = sp.archiveShow(ShowKeys.pick(currentConfig, ShowKeys.REPLICATED));
      const next = Object.assign({}, currentConfig);
      const changed = sp.place(next, JSON.parse(JSON.stringify(a.show)));
      if (changed.length) applyIncomingConfig(next, { patchKeys: changed });
      else saveSettings(currentConfig);
      notifyAdminConfigNow();
    }
  } catch (err) {
    console.warn('[redundancy] arşiv geri yüklenemedi: ' + (err && err.message));
    return { ok: false, error: 'write' };
  }
  console.log('[redundancy] yerel gösteri arşivden geri yüklendi: ' + a.name + ' (önceki: ' + backup + ')');
  notifyRedundancy();
  return { ok: true, name: a.name, backup, scenes: a.scenes, live: !red.isolated || red.source === 'local' };
});

// El ile bırakıştan sonra otomatik devralmayı yeniden kur (#812)
ipcMain.handle('redundancy:rearm', () => {
  if (red.role !== 'backup' || !red.follower) return redundancyStatus();
  if (red.follower.rearm()) {
    console.log('[redundancy] otomatik devralma yeniden kuruldu');
    if (red.follower.tick(Date.now())) onFollowerChanged();
    else notifyRedundancySoon();
  }
  return redundancyStatus();
});
// Yalıtılmış gösteri ve paket (#812)
ipcMain.handle('redundancy:use-show', (e, which) => {
  if (red.role !== 'backup' || !red.isolated || !red.follower || red.follower.status.state !== 'active') return redundancyStatus();
  const src = which === 'local' ? 'local' : 'primary';
  red.override = src;
  if (src !== red.source) {
    if (src === 'local') { const l = redSpace().loadLocal(); applyRedShow(l ? l.show : {}, 'local'); }
    else { const p = redSpace().loadPrimary(); applyRedShow(p ? p.show : (red.primaryLatest || {}), 'primary'); }
  }
  return redundancyStatus();
});
ipcMain.handle('redundancy:import-scene', (e, id) => {
  if (red.role !== 'backup' || !red.isolated) return { ok: false };
  const show = primaryShowNow();
  const sc = (show && Array.isArray(show.scenes) ? show.scenes : []).find((x) => x && x.id === id);
  if (!sc) return { ok: false };
  if (saveQueued) flushSettings();
  const copy = redSpace().importScene(sc);
  if (!copy) return { ok: false };
  // Yerel gösteri çiziliyorsa listede hemen görünsün
  if (red.source === 'local' && currentConfig) {
    const next = Object.assign({}, currentConfig, { scenes: (Array.isArray(currentConfig.scenes) ? currentConfig.scenes : []).concat([copy]) });
    applyIncomingConfig(next, { patchKeys: ['scenes'], fromPrimary: true });
    notifyAdminConfigNow();
  }
  notifyRedundancy();
  return { ok: true, id: copy.id, name: copy.name || copy.id };
});
// Paket çakışması: operatör onayladı, birincilin sürümü yerelin yerine
/* Paketteki bir preseti/logoyu yerel kütüphaneye al (#812): panel her öğe
   için ayrı onay ister. Çakışmada yerelin üstüne yazar (operatör seçti);
   yalıtılmış katmandakini kütüphaneye ekler. İkisinde de kimlik aynı kalır:
   birincilin sahnesi o kimliği gösteriyor. */
ipcMain.handle('redundancy:use-primary-asset', (e, spec) => {
  if (red.role !== 'backup' || !spec || !red.pkgResult) return { ok: false };
  const root = redSpace().pkgRoot;
  const man = showPackage.currentManifest(root);
  const kind = spec.kind === 'logo' ? 'logos' : spec.kind === 'font' ? 'fonts' : 'presets';
  const it = man && man.items.find((x) => x && x.kind === kind && x.id === spec.id);
  if (!it) return { ok: false };
  const file = showPackage.currentFile(root, it);
  let ok = false;
  if (kind === 'presets') {
    const p = showPackage.readJson(file);
    const clean = p ? Object.assign({}, p, { builtin: false }) : null;
    if (clean) delete clean.fromPrimary;
    const r = clean ? presetsStore.save(clean) : { ok: false };
    if (r.ok) {
      red.overlay.presets.delete(spec.id);
      // Katmanda duyurulmuşsa kütüphanedeki sürümle değişir (aynı kimlik)
      red.overlayShown.delete(spec.id);
      broadcastPresetDelta([r.preset], []);
    }
    ok = !!r.ok;
  } else if (kind === 'fonts') {
    let bytes = null;
    try { bytes = fs.readFileSync(file); } catch { /* */ }
    ok = !!(bytes && fontLibrary.importBytes(fontLibDir(), { id: it.id, name: it.name, ext: path.extname(it.path), bytes }).ok);
    if (ok) { if (red.overlay.fonts) red.overlay.fonts.delete(String(spec.id)); broadcastFonts(); }
  } else {
    let bytes = null;
    try { bytes = fs.readFileSync(file); } catch { /* */ }
    ok = !!(bytes && logoLibrary.importBytes(logoLibDir(), { id: it.id, name: it.name, ext: path.extname(it.path), bytes }).ok);
    if (ok) red.overlay.logos.delete(String(spec.id));
  }
  if (ok) {
    const keep = (c) => !(c.kind === spec.kind && c.id === spec.id);
    const before = red.pkgResult.isolated ? red.pkgResult.isolated.length : 0;
    red.pkgResult.conflicts = red.pkgResult.conflicts.filter(keep);
    if (red.pkgResult.isolated) {
      red.pkgResult.isolated = red.pkgResult.isolated.filter(keep);
      if (red.pkgResult.isolated.length < before) red.pkgResult.isolatedCount = Math.max(0, (red.pkgResult.isolatedCount || 0) - 1);
    }
    red.pkgResult.added = (red.pkgResult.added || 0) + 1;
  }
  notifyRedundancy();
  return { ok };
});
ipcMain.handle('redundancy:pkg-request', () => {
  if (red.role !== 'backup' || !red.client) return redundancyStatus();
  if (!red.pull) red.pull = showPackage.createPull({ window: 2, root: redSpace().pkgRoot });
  red.pullAuto = null;
  red.pull.cancel();
  red.pkgRequestedAt = Date.now();
  red.client.send({ type: 'pkg-request', kinds: showPackage.KINDS });
  return redundancyStatus();
});
ipcMain.handle('redundancy:pkg-confirm', (e, choice) => {
  if (red.role !== 'backup' || !red.pull) return redundancyStatus();
  const media = !!(choice && choice.media);
  try {
    pkgSend(red.pull.confirm({ media }, pkgReceiver));
    finishPull();
    red.pullAuto = { pkg: red.pull.status.pkg, media };
  } catch (err) {
    red.pull.fail('stage');
    console.error('[redundancy] paket hazırlanamadı:', err && err.message);
  }
  return redundancyStatus();
});
ipcMain.handle('redundancy:pkg-cancel', () => {
  if (red.pull) red.pull.cancel();
  red.pullAuto = null;
  return redundancyStatus();
});
ipcMain.handle('redundancy:new-secret', () => require('crypto').randomBytes(18).toString('base64url'));
// Korumalı geri verme (#814): koşullar tutmazsa hangisi olduğu döner
ipcMain.handle('redundancy:handback', (e, at) => {
  if (red.role !== 'backup' || !red.follower) return { ok: false, error: 'not-backup' };
  if (at === 'cancel') { redAuth.handback = null; notifyRedundancy(); return { ok: true, canceled: true }; }
  return armHandback(at);
});
/* İki yönlü komut (#814): yetki bu makinedeyse panel kendisi uygular
   (`local`), değilse öteki makineye gider; yedeklilik komutları yedeğe. */
ipcMain.handle('redundancy:ctl', async (e, req) => {
  const action = req && typeof req.action === 'string' ? req.action : '';
  const kind = redundancy.ctlKind(action);
  if (!kind || red.role === 'off') return { ok: false, error: 'action' };
  if (kind === 'show') {
    if (redAuth.holder === 'self') return { ok: true, local: true };
    return ctlRemote(action, req.args);
  }
  if (red.role === 'backup') return ctlApply(action, req.args);
  return ctlRemote(action, req.args);
});
/* Tempo ızgarası (#815): panelin tempo motoru saniyede on kez bildirir.
   `beatAt` son vuruşun duvar saati (ms). Birincil bunu atışa koyar; yedek
   kendi izleme durumunu ve faz farkını bildirir (panelde kutucuk). */
ipcMain.on('redundancy:tempo', (e, t) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents || !t || typeof t !== 'object') return;
  const bpm = Number(t.bpm);
  redAuth.tempoLocal = {
    bpm: Number.isFinite(bpm) ? Math.round(bpm * 100) / 100 : 0, beatAt: Number(t.beatAt) || 0, bar: t.bar | 0, beatsPerBar: t.beatsPerBar | 0 || 4,
    confidence: Number(t.confidence) || 0, clock: beatClock.cleanWire(t.clock), following: !!t.following, phaseErrP95: Number.isFinite(t.phaseErrP95) ? t.phaseErrP95 : null, at: Date.now(),
  };
});
/* Kopyalanmış videoları kaldır (#815; operatör onayladı). Yalnız paket
   klasörü; preset ve logolar kalır. */
ipcMain.handle('redundancy:remove-videos', () => {
  if (red.role !== 'backup' || !red.isolated) return { ok: false, error: 'not-backup' };
  let r;
  try { r = showPackage.removeMedia(redSpace().pkgRoot); } catch (err) { return { ok: false, error: String(err && err.message || err).slice(0, 80) }; }
  console.log('[redundancy] kopyalanmış videolar kaldırıldı: ' + JSON.stringify(r));
  notifyRedundancy();
  return r;
});
// Öteki makinenin önizlemesi yalnız panel bu bölümü gösterirken (#814)
ipcMain.handle('redundancy:monitor', (e, on) => { requestMonitor(on === true); return redAuth.monFrame; });

/* macOS App Nap ve zamanlayıcı kısması (#814): rol açıkken uygulama askıya
   alınmasın; yedek arka plandayken atış zamanlayıcıları gecikmesin. */
function syncAppSuspension() {
  const want = red.role === 'primary' || red.role === 'backup';
  if (want && redAuth.suspendId == null) {
    try { redAuth.suspendId = powerSaveBlocker.start('prevent-app-suspension'); } catch { redAuth.suspendId = null; }
  } else if (!want && redAuth.suspendId != null) {
    try { if (powerSaveBlocker.isStarted(redAuth.suspendId)) powerSaveBlocker.stop(redAuth.suspendId); } catch { /* */ }
    redAuth.suspendId = null;
  }
}

/* Art-Net GİRİŞİ: masadan gelen DMX kanalları paneldeki eşlemelere gider.
   Varsayılan kapalı ve yalnız 127.0.0.1'i dinler. Kendi Art-Net çıkışımızla
   aynı evren seçilirse açılmaz (kendi yayınımızı okuyup döngüye girerdi). */
let artnetInRx = null;
let artnetInKey = '';
let artnetInGeneration = 0;
let artnetInState = { listening: false, error: '', packets: 0 };
function artnetInStatus() {
  return artnetInRx ? artnetInRx.status() : Object.assign({}, artnetInState);
}
function syncArtnetIn() {
  const c = (currentConfig && currentConfig.control && currentConfig.control.artnet) || {};
  const out = (currentConfig && currentConfig.artnet) || {};
  const stopRx = () => {
    artnetInGeneration++;
    const rx = artnetInRx;
    artnetInRx = null;
    artnetInKey = '';
    return rx ? rx.stop() : Promise.resolve();
  };
  if (!c.enabled || HW_OFF) {
    artnetInState = { listening: false, error: '', packets: 0 };
    return stopRx().then(() => { notifyAdmin('artnetin-status', artnetInStatus()); return artnetInStatus(); });
  }
  const universe = Math.max(0, Math.min(32767, c.universe | 0));
  if (out.enabled && (out.universe | 0) === universe) {
    artnetInState = { listening: false, error: 'same-universe', packets: 0, universe };
    return stopRx().then(() => { notifyAdmin('artnetin-status', artnetInStatus()); return artnetInStatus(); });
  }
  const bind = artnetIn.safeBind(c.bind);
  const port = Math.max(1, Math.min(65535, c.port | 0 || artnet.ART_PORT));
  const key = bind + ':' + port + '/' + universe;
  if (artnetInRx && key === artnetInKey) return Promise.resolve(artnetInStatus());
  const stopped = stopRx();
  const generation = artnetInGeneration;
  return stopped.then(() => {
    // Beklenen kapanışın ardından daha yeni kapatma/ayar isteği gelmiş olabilir.
    if (generation !== artnetInGeneration) return artnetInStatus();
    artnetInRx = artnetIn.createReceiver({
      bind, port, universe,
      onChanges: (msg) => notifyAdmin('artnet-in', msg),
    });
    artnetInKey = key;
    return artnetInRx.start();
  }).then((st) => { notifyAdmin('artnetin-status', st); return st; });
}

function syncArtnet() {
  const a = (currentConfig && currentConfig.artnet) || {};
  // Otomasyonda ağdaki sahne ışıklarına paket gitmiyor (bkz. HW_OFF)
  if (!a.enabled || HW_OFF) return artnet.stop().then(() => { syncWitness(); return artnet.status(); });
  return artnet.start(a).then((st) => {
    notifyAdmin('artnet-status', st);
    syncWitness();
    return st;
  });
}

/* Ağ LED çıkışları: sACN, WLED (DDP) ve WLED ses senkronu. Hepsi varsayılan
   kapalı; Art-Net gibi otomasyonda (HW_OFF) ağa paket gitmez. */
function ledNetStatus() {
  return { sacn: sacn.status(), wled: ddp.status(), wledSync: wledSync.status() };
}
function syncLedNet() {
  const c = currentConfig || {};
  const pick = (k) => (HW_OFF ? { enabled: false } : (c[k] || { enabled: false }));
  // sACN kapanırken "akış bitti" paketi yollar; ayar kapalıysa son ayarla
  const s = pick('sacn');
  return Promise.all([
    s.enabled ? sacn.start(s) : sacn.stop(c.sacn),
    ddp.start(pick('wled')),
    wledSync.start(pick('wledSync')),
  ]).then((list) => {
    const st = { sacn: list[0] || sacn.status(), wled: list[1] || ddp.status(), wledSync: list[2] || wledSync.status() };
    notifyAdmin('lednet-status', st);
    return st;
  }).catch(() => ledNetStatus());
}

/* OSC çıkışı (#437). OSC girişinin ayarı da veriliyor: hedef bu
   bilgisayarın OSC girişiyse osc-out.js göndermiyor (geri besleme). Art-Net
   gibi otomasyonda (HW_OFF) ağa paket gitmiyor. */
function syncOscOut() {
  const o = (currentConfig && currentConfig.oscOut) || {};
  if (!o.enabled || HW_OFF) return oscOut.stop().then(() => oscOut.status());
  const oscIn = currentConfig.control && currentConfig.control.osc;
  return oscOut.start(o, oscIn).then((st) => {
    notifyAdmin('oscout-status', st);
    return st;
  });
}

/* Ana sürecin bildikleri: tempo panelden (mcpLive), sahne adı ve ekrandaki
   görselleştirici/arkaplan türü ayardan. Yığın açıkken tür ilk görünür
   katmandan okunuyor (layers.js currentType), Studio ve MCP gibi. */
/* Panelin saat iletisi (tempo:clock) son fazı, çalmayı, karartmayı ve
   desteyi bırakır. Ölçer karesi bunları da taşır; imza değişmediyse
   planlayıcı yeniden yollamaz. */
let oscLive = {
  phase: null, beat: 0, beatsPerBar: 4, bpm: 0, confidence: 0,
  playing: false, blackout: false, timeline: false, deck: null,
  level: null, bass: null, mid: null, treble: null,
};

function oscTrackTitle(st) {
  if (!st || !st.has || typeof st.title !== 'string' || !st.title) return '';
  return st.artist ? st.artist + ' — ' + st.title : st.title;
}

function oscLayers(cfg) {
  const layers = cfg && Array.isArray(cfg.layers) ? cfg.layers : [];
  return layers.slice(0, 32).map((l) => ({
    name: l && typeof l.name === 'string' ? l.name : '',
    opacity: l && Number.isFinite(Number(l.opacity)) ? Number(l.opacity) : 1,
    enabled: !l || l.enabled !== false,
  }));
}

function oscOutContext() {
  const cfg = currentConfig || {};
  const scene = (cfg.scenes || []).find((s) => s && s.id === cfg._activeSceneId);
  const L = stackHelpers();
  const typeOf = (section) => (L ? L.currentType(cfg, section) : cfg[section] && cfg[section].type) || '';
  const bg = cfg.background || {};
  const bpm = Number.isFinite(oscLive.bpm) && oscLive.bpm > 0 ? oscLive.bpm : mcpLive.bpm;
  const confidence = Number.isFinite(oscLive.confidence) ? oscLive.confidence : mcpLive.confidence;
  return {
    bpm,
    confidence,
    phase: oscLive.phase,
    beat: oscLive.beat,
    beatsPerBar: oscLive.beatsPerBar || (cfg.autovj && cfg.autovj.beatsPerBar) || 4,
    playing: oscLive.playing === true,
    scene: scene && typeof scene.name === 'string' ? scene.name : '',
    visualizer: typeOf('visualizer'),
    background: typeOf('background'),
    colors: bg.gradient && Array.isArray(bg.gradient.colors) ? bg.gradient.colors : [],
    show: {
      blackout: oscLive.blackout === true,
      palette: typeof bg.colorMode === 'string' ? bg.colorMode : '',
      brightness: bg.gradient && Number.isFinite(bg.gradient.brightness) ? bg.gradient.brightness : 1,
      transition: cfg.transition && typeof cfg.transition.type === 'string' ? cfg.transition.type : '',
      autovj: !!(cfg.autovj && cfg.autovj.enabled),
      track: oscTrackTitle(shownNowPlaying()),
      timeline: oscLive.timeline === true,
      layers: oscLayers(cfg),
      deck: oscLive.deck,
      opacity: Number.isFinite(Number(cfg.master)) ? Math.max(0, Math.min(1, Number(cfg.master))) : 1,
      crossfade: cfg.crossfade && Number.isFinite(Number(cfg.crossfade.value)) ? Number(cfg.crossfade.value) : 0,
      controls: oscOut.controlValues(cfg),
    },
  };
}

/* Ayarları değişmediyse ve pencere çalışıyorsa yeniden başlatılmaz. Her
   ayar gönderiminde start() çağrılıyordu: pencereye bütün yapılandırma
   kopyalanıp yeniden yollanıyor, söz kitaplığı diskten baştan okunuyordu.
   Sahne değişikliği pencereye zaten sendToVisualizers ile gidiyor (#695). */
let textureShareKey = '';
/* DIŞ KAYNAK KATMANLARI (Spout/Syphon girişi, web sayfası). Kaynaklar
   ana süreçte bir kez açılır, kareler her pencereye dağıtılır
   (layer-sources.js). Web katmanındaki sayfa uygulamanın kendi portlarına
   ulaşamaz; liste her istekte güncel durumdan okunur. */
function layerSourcePorts() {
  const out = [];
  const take = (v) => { const n = Number(v); if (Number.isInteger(n) && n > 0) out.push(n); };
  try { take(streamServer.status().port); } catch { /* kapalı */ }
  try { take(oscQuery.status().port); } catch { /* kapalı */ }
  try { if (mcpHandle) take(mcpHandle.status().port); } catch { /* kapalı */ }
  try { if (bridge && bridge.cfg) take(bridge.cfg.port); } catch { /* kapalı */ }
  try { if (currentConfig && currentConfig.redundancy) take(currentConfig.redundancy.port); } catch { /* yok */ }
  try { if (currentConfig && currentConfig.stream) take(currentConfig.stream.port); } catch { /* yok */ }
  return out;
}

function ensureLayerSources() {
  if (layerSources || !app.isReady()) return layerSources;
  layerSources = layerSourcesLib.create({
    electron: require('electron'),
    getLocale: () => appLocale(),
    /* SV_SOURCES_CPU=1: doku yolu kapalı, kareler bit eşlem gider. Linux'un
       yolunu Windows'ta ve macOS'ta denemek için (geliştirme). */
    sharedTexture: process.env.SV_SOURCES_CPU === '1' ? null : undefined,
    loadBridge: textureShare.bridge,
    ownSenderNames: () => {
      const t = (currentConfig && currentConfig.textureShare) || {};
      const st = textureShare.status();
      return textureOutputs.list(t).map((x) => x.name).concat(st.name, st.published, st.outputs.map((x) => x.name), st.outputs.map((x) => x.published)).filter(Boolean);
    },
    appPorts: layerSourcePorts,
    log: (m) => console.log('[sources] ' + m),
    onStatus: () => notifyAdmin('sources-status', layerSources ? layerSources.status() : {}),
  });
  return layerSources;
}

function syncLayerSources() {
  const hub = ensureLayerSources();
  if (!hub) return;
  // Köprü kipinde ve öz testin ağsız koşusunda dış kaynak açılmaz
  /* Dışa aktarılan kuyruk işi başka bir sahne olabilir (#539): o işin web
     ve Spout/Syphon katmanları da iş bitene dek açık kalır. */
  // Ekrana sabitlenen sahnenin web ve Spout/Syphon katmanları da açık kalır (#1179)
  const pinned = pinnedSceneData();
  const more = pinned.concat(exportSourceCfg || []);
  hub.sync(BRIDGE_ONLY ? null : (more.length ? [currentConfig].concat(more) : currentConfig));
}

ipcMain.on('sources:hello', (e, info) => {
  const hub = ensureLayerSources();
  if (hub) hub.addConsumer(e.sender, info || {});
});
ipcMain.handle('sources:status', () => (layerSources ? layerSources.status() : {}));
ipcMain.handle('sources:available', () => {
  const hub = ensureLayerSources();
  return hub ? hub.available() : { input: false, web: false, gpu: false, protocol: '' };
});
ipcMain.handle('sources:senders', () => {
  const hub = ensureLayerSources();
  return hub ? hub.listSenders() : { others: [], mine: [] };
});
ipcMain.handle('sources:web-reload', (e, layerId) => !!(layerSources && layerSources.reloadWeb(String(layerId || ''))));
ipcMain.handle('sources:web-interact', (e, layerId) => !!(layerSources && layerSources.interactWeb(String(layerId || ''))));
// Henüz web katmanı açılmamış olsa da önceki oturumların verisi kalıcı bölümde durur: kaynak kurulur
ipcMain.handle('sources:web-clear', () => {
  const hub = ensureLayerSources();
  return hub ? hub.clearWebData() : false;
});

function syncTextureShare() {
  const t = (currentConfig && currentConfig.textureShare) || {};
  if (!t.enabled) {
    textureShareKey = '';
    return textureShare.stop().then((st) => {
      syncCapture();
      return st;
    });
  }
  const key = JSON.stringify(t);
  const live = textureShare.window();
  const wanted = textureOutputs.list(t);
  // Bir kaynağın gizli penceresi kapandıysa anahtar aynı olsa da yeniden açılır
  const whole = textureShare.windows().length >= wanted.length;
  if (key === textureShareKey && live && !live.isDestroyed() && textureShare.status().running && whole) {
    return Promise.resolve(textureShare.status());
  }
  textureShareKey = key;
  const hooks = { onReady: feedHiddenOutput };
  return textureShare.start(Object.assign({}, t, wanted[0]), hooks).then((st) => {
    /* Bu sistemde Spout/Syphon yoksa ek pencere de açılmaz. Sayfa yüklenirken ayar
       değiştiyse eski liste yenisinin üstüne yazılmaz. */
    return st.running && textureShareKey === key ? textureShare.syncOutputs(wanted.slice(1), hooks) : null;
  }).then(() => {
    const st = textureShare.status();
    notifyAdmin('texture-share-status', st);
    /* Pencere yeni açıldıysa yakalama gerekiyor olabilir. */
    syncCapture();
    return st;
  });
}

// Gizli çıkış penceresi (Spout/Syphon ve sanal kamera) yüklenince ilk durumunu alır
function feedHiddenOutput(w) {
  if (!w || w.isDestroyed()) return;
  w.webContents.send('output-safety', outputSafetyState);
  if (currentConfig) w.webContents.send('config', configForTextureShare(rendererConfig(currentConfig)));
  if (showClockAnchor) w.webContents.send('show-clock', showClockAnchor);
  ensureLyricsClock();
  if (lyricsClockAnchor) w.webContents.send('lyrics-clock', lyricsClockAnchor);
  if (shownNowPlaying().has) w.webContents.send('now-playing', shownNowPlaying());
  w.webContents.send('lyrics-lib', lyricsSnapshot());
}

/* SANAL KAMERA (yalnız Windows). Görüntü Spout'la aynı gizli pencereden gelir.
   Her ayar gönderiminde çağrılır: ayar aynıysa hiçbir şey yapmaz. Açma ve
   kapama sıraya girer; sıradaki iş o anki isteği okur. Ayar başka bir
   sistemden taşınmış olabilir: karar burada, arayüzde değil. */
let virtualCameraKey = 'off';
let virtualCameraQueue = Promise.resolve();
let virtualCameraBooted = false;
function virtualCameraWant() {
  const c = currentConfig && currentConfig.virtualCamera;
  if (process.platform !== 'win32' || HW_OFF || BRIDGE_ONLY || quitting) return null;
  return c && c.enabled === true ? virtualCamera.normalize(c) : null;
}
function syncVirtualCamera(force) {
  const want = virtualCameraWant();
  const key = want ? JSON.stringify(want) : 'off';
  /* Kapalı başlarken: ayar başka yerden (yedek, içe aktarma) kapandıysa eski
     kayıt listede kalmış olabilir; bir kez bakılır. */
  const sweep = !want && !virtualCameraBooted && process.platform === 'win32' && !HW_OFF && !BRIDGE_ONLY
    && fs.existsSync(path.join(app.getPath('userData'), 'virtual-camera'));
  virtualCameraBooted = true;
  if (key === virtualCameraKey && !force && !sweep) return virtualCameraQueue;
  virtualCameraKey = key;
  virtualCameraQueue = virtualCameraQueue.then(applyVirtualCamera).catch((e) => {
    console.error('[vcam] ' + (e && e.message));
    return virtualCamera.status();
  });
  return virtualCameraQueue;
}
async function applyVirtualCamera() {
  if (quitting) return virtualCamera.status();
  const want = virtualCameraWant();
  let st;
  if (want) {
    st = await virtualCamera.start(want, {
      userData: app.getPath('userData'),
      onChange: (s) => { textureShare.applyRate(); notifyAdmin('virtual-camera-status', s); },
    });
  } else {
    await textureShare.setCamera(null);
    st = await virtualCamera.stop({ unregister: true });
  }
  if (quitting) return st;
  if (want) {
    await textureShare.setCamera(st.running ? {
      width: want.width, height: want.height, fps: want.fps,
      wants: () => virtualCamera.wants(), push: virtualCamera.push, inUse: () => virtualCamera.status().inUse,
    } : null, { onReady: feedHiddenOutput });
  }
  notifyAdmin('virtual-camera-status', st);
  syncCapture();
  return st;
}
/* Kapanış: kayıt durur (alıcının kamera seçimi bozulmasın), görüntü biter. */
function stopVirtualCamera() {
  virtualCameraKey = 'off';
  textureShare.setCamera(null).catch(() => {});
  virtualCamera.stop().catch(() => {});
}

/* OpenRGB bağlantısı yalnız açılınca ya da adres veya port değişince
   kurulur. Aygıt seçimi, parlaklık ve kare hızı her karede güncel ayardan
   okunuyor (openrgb.send). Eskiden her ayar gönderimi soketi kapatıp
   yeniden bağlanıyor ve bütün aygıtları yeniden listeliyordu: kaydırıcı
   sürüklenirken saniyede ~14 bağlantı, her tıklamada bir tane; ışıklara o
   arada renk gitmiyordu (#695). Kopan bağlantıyı modülün kendi yeniden
   deneme zamanlayıcısı kurar. */
let openRgbKey = null;
let openRgbStarting = null;
let openRgbStartedAt = 0;
/* opts.retry: panelden gelen istek. Bağlantı kopmuşsa zamanlayıcıyı
   beklemeden hemen yeniden dener; bağlanırken gelirse onu bekler. Sunucu
   el sıkışmada bağlantıyı sessizce kapatırsa start() hiç sonuçlanmıyor;
   bekleyen deneme bu yüzden en çok 10 sn paylaşılır. */
function syncOpenRgb(opts) {
  const o = (currentConfig && currentConfig.openrgb) || {};
  // Otomasyonda OpenRGB sunucusuna bağlanılmıyor (bkz. HW_OFF)
  if (!o.enabled || HW_OFF) {
    openRgbStarting = null;
    if (openRgbKey === null && !openrgb.status().running) return Promise.resolve(openrgb.status());
    openRgbKey = null;
    return openrgb.stop().then(() => openrgb.status());
  }
  const key = (o.host || '127.0.0.1') + '|' + (Number(o.port) || 0);
  const now = openrgb.status();
  if (key === openRgbKey && now.running) {
    const retry = !!(opts && opts.retry);
    if (!retry || now.connected) return Promise.resolve(now);
    if (openRgbStarting && Date.now() - openRgbStartedAt < 10000) return openRgbStarting;
  }
  openRgbKey = key;
  const run = openrgb.start(o).then((st) => {
    if (openRgbStarting === run) openRgbStarting = null;
    notifyAdmin('openrgb-status', st);
    return st;
  });
  openRgbStarting = run;
  openRgbStartedAt = Date.now();
  return run;
}

let oscInGen = 0;
let lastOscInStatus = null;
/* Çalışan dinleyicinin anahtarı (UDP portu ve OSCQuery portu) ve süren
   açılış. applyIncomingConfig her ayar gönderiminde buraya geliyor: kaydırıcı
   sürüklerken ve her gelen OSC iletisinden sonra. Anahtar aynıysa UDP
   soketleri, OSCQuery sunucusu ve mDNS duyurusu yeniden kurulmaz; önek ve
   eşlemeler canlı okunuyor. Açılamayan bir port da her gönderimde yeniden
   denenmez: panelin "osc:sync" çağrısı (port alanı, anahtar) zorlar. */
let oscInKey = '';
let oscInPending = null;
function oscInStatus() {
  const st = oscServer.status();
  if (!lastOscInStatus) return st;
  st.queryPort = lastOscInStatus.queryPort;
  st.query = lastOscInStatus.query;
  st.mdns = lastOscInStatus.mdns;
  st.mdnsAnnounce = lastOscInStatus.mdnsAnnounce;
  st.queryMoved = lastOscInStatus.queryMoved;
  if (lastOscInStatus.queryError) st.queryError = lastOscInStatus.queryError;
  return st;
}
function syncOscServer(opts) {
  const force = !!(opts && opts.force);
  const raw = (currentConfig && currentConfig.control && currentConfig.control.osc) || {};
  const o = oscTree.normalizeSettings(raw);
  /* Öz test ve ekran görüntüsü ağa soket açmaz (HW_OFF). */
  if (!o.enabled || HW_OFF) {
    const gen = ++oscInGen;
    oscInKey = '';
    oscInPending = null;
    return Promise.all([oscServer.stop(), oscQuery.stop()]).then(() => {
      if (gen === oscInGen) lastOscInStatus = null;
      return oscServer.status();
    });
  }
  const key = o.port + ':' + o.queryPort;
  if (!force && oscInPending && oscInPending.key === key) return oscInPending.promise;
  if (!force && !oscInPending && key === oscInKey) return Promise.resolve(oscInStatus());
  const gen = ++oscInGen;
  const job = oscServer.start(o, (packet) => {
    const wait = oscTree.delayMs(packet && packet.time, Date.now());
    const send = () => {
      if (gen !== oscInGen) return;
      notifyAdmin('osc-message', packet);
    };
    if (wait > 0) setTimeout(send, wait);
    else send();
  }).then((st) => {
    if (gen !== oscInGen) return st;
    return oscQuery.start({
      port: o.queryPort,
      oscPort: o.port,
      getState: () => ({
        cfg: currentConfig,
        live: {
          blackout: oscLive.blackout,
          timeline: oscLive.timeline,
          deck: oscLive.deck && typeof oscLive.deck.active === 'string' ? oscLive.deck.active : '',
          level: oscLive.level,
          bpm: oscLive.bpm > 0 ? oscLive.bpm : undefined,
          playing: oscLive.playing,
          track: oscTrackTitle(shownNowPlaying()),
        },
      }),
    }).then((q) => {
      if (gen !== oscInGen) return st;
      st.queryPort = q.port;
      st.query = q.running;
      st.mdns = q.mdns;
      st.mdnsAnnounce = q.mdnsAnnounce;
      st.queryMoved = q.moved === true;
      if (q.error) st.queryError = q.error;
      if (q.running && q.port && currentConfig && currentConfig.control && currentConfig.control.osc
          && currentConfig.control.osc.queryPort !== q.port) {
        currentConfig.control.osc.queryPort = q.port;
        saveSettings(currentConfig);
      }
      lastOscInStatus = st;
      oscInKey = o.port + ':' + (q.running && q.port ? q.port : o.queryPort);
      notifyAdmin('osc-status', st);
      return st;
    });
  }).finally(() => {
    if (oscInPending && oscInPending.gen === gen) oscInPending = null;
  });
  oscInPending = { key, gen, promise: job };
  return job;
}

/* ---------------------------------------------------------------- calan parca

   Sistemin medya oturumu YALNIZCA ozellik acikken okunur. Kullanicinin ne
   dinledigi hassas bir bilgi; kimse istemeden dinlenmesin diye surec ancak
   ekranda gosterilecekse baslatiliyor. Okunan bilgi bu makinedeki
   pencerelerin disina cikmiyor. (bkz. src/main/media-session.js) */
const mediaSession = new MediaSession();
let adminWantsNowPlaying = false;

mediaSession.subscribe((st) => {
  // Köprü çalan parçayı da verir (#813)
  if (bridge.sender) bridge.sender.meta(bridgeMetaOut(st));
  /* Durum penceresinin Çalan Parça kartı HER parça/kapak değişiminde en son
     durumdan çizilsin (#813). Önceden pencereye haber gitmiyordu; kart bir
     sonraki başka bir durum olayına kadar eski uygulama/albümü ve "Kapak: yok"
     gösteriyordu. */
  if (bridgeWinVisible()) notifyBridgeWindow();
  // Ses girişi köprüdeyken parça bilgisi de köprünün (telefondayken telefonun)
  if (bridge.input && bridge.input.useBridge && bridge.meta) return;
  if (phoneMetaShown()) return;
  if (timelineNow) return; // çizelge sesi çalıyor: kart onun
  sendToVisualizers('now-playing', st);
  notifyAdmin('now-playing', st);
  /* Telefon PC'nin parçasını izler. Önbellek ilk parçada kalırsa sonraki
     şarkı ve söz telefona hiç gitmiyordu. */
  if (linkNowPlaying) { linkNowPlaying.np = st || null; linkSongPush(); }
  lookupLiveLyrics(st);
  if (typeof streamServer.broadcastNowPlaying === 'function') {
    streamServer.broadcastNowPlaying(st);
  }
});

// Yapilandirmanin herhangi bir yerinde sistemden okuyan bir kullanim var mi?
function wantsNowPlaying(cfg) {
  if (!cfg) return false;
  const systemNow = (n) => !!n && n.enabled !== false && (n.source || 'system') === 'system';
  const systemText = (t) => !!t && t.enabled !== false && t.source === 'now' && (t.nowSource || 'system') === 'system';
  const lyricsFollow = (t) => !!t && t.enabled !== false && t.source === 'lyrics' && t.lyricsFollow === true;
  const wantsLogoArtwork = (lg) => !!lg && lg.enabled !== false && (lg.source === 'auto' || lg.source === 'track');
  const wantsTrackLogoArtwork = (lg) => !!lg && lg.enabled !== false && lg.source === 'track';

  if (cfg.dynamicTheme && cfg.dynamicTheme.enabled) return true;
  if (cfg.visualizer && cfg.visualizer.type === 'nowplaying' && systemNow(cfg.nowplaying)) return true;
  if (cfg.visualizer && cfg.visualizer.type === 'text' && systemText(cfg.text)) return true;
  if (cfg.visualizer && cfg.visualizer.type === 'text' && lyricsFollow(cfg.text)) return true;
  if (wantsTrackLogoArtwork(cfg.logo)) return true;

  const layers = Array.isArray(cfg.layers) ? cfg.layers : [];
  for (const l of layers) {
    if (!l || l.enabled === false) continue;
    const over = l.settings || {};
    if (l.type === 'nowplaying' && systemNow(over.nowplaying || cfg.nowplaying)) return true;
    if (l.type === 'text' && systemText(over.text || cfg.text)) return true;
    if (l.type === 'text' && lyricsFollow(over.text || cfg.text)) return true;
    if (l.kind === 'logo' && wantsTrackLogoArtwork((l.settings && l.settings.logo) || cfg.logo)) return true;
    // Logo Topu'nun ortasındaki çalan parça kapağı
    if (l.type === 'logoorb' && wantsTrackLogoArtwork(over.logo)) return true;
  }

  const hasLyricsOrText = (cfg.text && cfg.text.enabled !== false && (cfg.text.source === 'now' || cfg.text.source === 'lyrics'))
    || layers.some((l) => l && l.enabled !== false && ((l.type === 'text' && ((l.settings && l.settings.text && l.settings.text.enabled !== false) || (!l.settings && cfg.text && cfg.text.enabled !== false))) || l.type === 'nowplaying'));

  if (hasLyricsOrText) {
    if (wantsLogoArtwork(cfg.logo)) return true;
    for (const l of layers) {
      if (l && l.enabled !== false && l.kind === 'logo' && wantsLogoArtwork((l.settings && l.settings.logo) || cfg.logo)) {
        return true;
      }
    }
  }

  return false;
}

function syncNowPlaying() {
  const streamWants = streamServer.status && streamServer.status().running && typeof streamServer.clientCount === 'function' && streamServer.clientCount() > 0;
  // Köprü çalan parçayı alıcılara da veriyor (#813)
  const bridgeWants = !!(bridge.sender && (bridge.sender.peerCount() > 0 || (BRIDGE_ONLY && bridgeWinVisible())));
  // Görüntü üreticide o an çalan parça (kullanıcının müziği) hiç okunmaz
  const want = !SHOTS && (adminWantsNowPlaying || wantsNowPlaying(currentConfig) || streamWants || bridgeWants
    || pinnedSceneData().some((d) => wantsNowPlaying(Object.assign({}, currentConfig, d))));
  if (want) mediaSession.start();
  else mediaSession.stop();
}

/* Panel kendi onizlemesi icin okumayi acik tutabilir; panel kapaninca
   ozellik kullanilmiyorsa okuma da duruyor. */
ipcMain.on('nowplaying:subscribe', (e, on) => {
  adminWantsNowPlaying = !!on;
  syncNowPlaying();
  if (on && shownNowPlaying().has) notifyAdmin('now-playing', shownNowPlaying());
});
ipcMain.handle('nowplaying:status', () => mediaSession.status());
ipcMain.handle('nowplaying:current', () => shownNowPlaying());

ipcMain.handle('stream:status', () => streamServer.status());
ipcMain.handle('stream:sync', () => syncStreamServer());
ipcMain.handle('stream:new-token', () => streamServer.newToken());
ipcMain.handle('stream:lan-address', () => streamServer.lanAddress());
// Telefon bağlantısı paneli
ipcMain.handle('phonelink:status', () => {
  const st = streamServer.status();
  return phoneLinkService().status({ running: !!st.phoneLink, error: st.error || null, safe: (() => { try { return require('electron').safeStorage.isEncryptionAvailable(); } catch { return false; } })() });
});
ipcMain.handle('phonelink:new-code', () => (phoneLinkOn ? phoneLinkService().newCode() : null));
ipcMain.handle('phonelink:confirm', (e, no, ok) => phoneLinkService().confirm(Number(no), !!ok));
ipcMain.handle('phonelink:forget', (e, id) => { phoneLinkService().forget(String(id || '')); return true; });
ipcMain.handle('phonelink:forget-all', () => { phoneLinkService().forgetAll(); return true; });
ipcMain.handle('phonelink:set-level', (e, id, level) => phoneLinkService().setLevel(String(id || ''), String(level || '')));
ipcMain.handle('phonelink:disconnect', (e, id) => { phoneLinkService().disconnect(String(id || '')); return true; });
ipcMain.handle('stream:open', (e, which) => {
  const u = streamServer.status().urls;
  const target = which === 'remote' ? u.remote : u.overlay;
  if (target) shell.openExternal(target);
  return target || '';
});
ipcMain.handle('osc:status', () => oscInStatus());
ipcMain.handle('osc:sync', () => syncOscServer({ force: true }));
ipcMain.handle('link:set-tempo', (e, bpm) => {
  if (!linkNode || !adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return false;
  return linkNode.setTempo(bpm);
});
// Boş oturumu müziğin temposunda tut: { bpm, beatAt (duvar saati, ms), beat } ya da null
ipcMain.on('link:hold', (e, h) => {
  const ts = (currentConfig && currentConfig.tempoSync) || {};
  if (!linkNode || ts.linkMode !== 'join' || !ts.linkHold) return;
  const ok = h && [h.bpm, h.beatAt, h.beat].every(Number.isFinite) && Math.abs(Date.now() - h.beatAt) < 60000;
  linkHold = ok ? { bpm: h.bpm, beat: h.beat, beatAt: linkNode.localTime(h.beatAt) } : null;
  linkNode.configure({ mode: 'join', hold: linkHold });
});
ipcMain.handle('tempo-sync:status', () => Object.assign({ source: (currentConfig && currentConfig.tempoSync && currentConfig.tempoSync.source) || 'off' }, djListener ? djState : linkState));
ipcMain.handle('recovery:status', () => {
  const n = recoveryNotice;
  recoveryNotice = n ? Object.assign({}, n, { shown: true }) : null;
  return n && !n.shown ? n : null;
});
ipcMain.handle('session-history:list', async () => (recovery ? recovery.history() : []));
ipcMain.handle('session-history:get', async (e, id) => {
  // Yedek rolünde ayarlar birincilin gösterisiyle karışırdı
  if (red.isolated) return { ok: false, error: 'REDUNDANCY_ROLE' };
  const cfg = recovery ? await recovery.historyConfig(String(id || '')) : null;
  if (!cfg) return { ok: false };
  // Kaydedilemezse dönülmez: şu anki hâl kaybolurdu
  try { await recovery.keep(currentConfig); } catch { return { ok: false, error: 'WRITE' }; }
  sanitizeLoaded(migrateLoaded(cfg)); // kopya eski sürümden olabilir
  return { ok: true, settings: cfg };
});
ipcMain.handle('remote-peers:status', () => peerRelay.status());
ipcMain.handle('artnet:status', () => artnet.status());
ipcMain.handle('artnet:sync', () => syncArtnet());
ipcMain.handle('lednet:status', () => ledNetStatus());
ipcMain.handle('lednet:sync', () => syncLedNet());
// WLED keşfi ve bilgisi yalnız kullanıcı düğmeye basınca; otomasyonda ağa çıkılmaz
ipcMain.handle('wled:discover', () => (HW_OFF ? { ok: false, error: 'disabled', devices: [] } : ddp.discover({ ms: 2000 })));
ipcMain.handle('wled:info', (e, host) => (HW_OFF ? { ok: false, error: 'disabled' } : ddp.fetchInfo(String(host || '').slice(0, 260), 2500)));
ipcMain.handle('oscout:status', () => oscOut.status());
ipcMain.handle('oscout:sync', () => syncOscOut());
ipcMain.handle('artnetin:status', () => artnetInStatus());
ipcMain.handle('artnetin:sync', () => syncArtnetIn());
ipcMain.handle('artnetin:resync', () => { if (artnetInRx) artnetInRx.resync(); return true; });
/* Tempo motorunun vuruşu panelden geliyor (autovj.js). Yalnız panel
   penceresinden kabul edilir: vuruş başka bir sayfadan uydurulamasın. */
function noteOscLive(info) {
  if (!info || typeof info !== 'object') return;
  if (Number.isFinite(info.phase)) oscLive.phase = info.phase;
  if (Number.isFinite(info.beat)) oscLive.beat = info.beat;
  if (Number.isFinite(info.beatsPerBar)) oscLive.beatsPerBar = info.beatsPerBar;
  if (Number.isFinite(info.bpm)) oscLive.bpm = info.bpm;
  if (Number.isFinite(info.confidence)) oscLive.confidence = info.confidence;
  if (typeof info.playing === 'boolean') oscLive.playing = info.playing;
  const show = info.show && typeof info.show === 'object' ? info.show : null;
  if (show) {
    if (typeof show.blackout === 'boolean') oscLive.blackout = show.blackout;
    if (typeof show.timeline === 'boolean') oscLive.timeline = show.timeline;
    if (show.deck && typeof show.deck === 'object') oscLive.deck = show.deck;
  }
}

ipcMain.on('tempo:beat', (e, info) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  // Yetki kapısı (#814/#815): vuruş, saat ve çarpma da ölçer karesi gibi
  if (!redAuth.gates.oscOut) return;
  if (!currentConfig || !currentConfig.oscOut || !currentConfig.oscOut.enabled) return;
  noteOscLive(info);
  oscOut.beat(currentConfig.oscOut, info);
});
/* Faz, çalma ve gösteri durumu. Vuruş kenarı tempo:beat'te kalır. */
/* Durum OSC çıkışı kapalıyken de not edilir: MQTT ve telefon kumandası karartmayı, tempoyu
   ve çizelgeyi buradan okuyor. Eskiden yalnız OSC çıkışı açıkken güncelleniyordu; MQTT tek
   başına açıkken Home Assistant'taki karartma ve tempo eski değerde kalıyordu. */
ipcMain.on('tempo:clock', (e, info) => {
  if (!adminWin || adminWin.isDestroyed() || e.sender !== adminWin.webContents) return;
  noteOscLive(info);
  if (!redAuth.gates.oscOut) return;
  if (!currentConfig || !currentConfig.oscOut || !currentConfig.oscOut.enabled) return;
  const track = oscTrackTitle(shownNowPlaying());
  const show = Object.assign({}, info && info.show, { track });
  oscOut.clock(currentConfig.oscOut, Object.assign({}, info, { show }));
});
/* Vuruş, çizim karesinden. Yalnız ölçeri kabul edilen pencereden. */
ipcMain.on('osc-hit', (e, hits) => {
  const primary = meterWindow();
  if (primary && e.sender !== primary.webContents) return;
  if (!redAuth.gates.oscOut) return;
  if (!currentConfig || !currentConfig.oscOut || !currentConfig.oscOut.enabled) return;
  oscOut.hit(currentConfig.oscOut, hits);
});
ipcMain.handle('openrgb:status', () => openrgb.status());
ipcMain.handle('openrgb:sync', () => syncOpenRgb({ retry: true }));
/* Bağlı değilken "Aygıtları Yenile" bağlanmayı yeniden dener: OpenRGB
   uygulama açıldıktan sonra başlatıldıysa beklemek gerekmesin. */
ipcMain.handle('openrgb:rescan', () => {
  if (HW_OFF) return openrgb.status();
  if (!openrgb.status().connected) return syncOpenRgb({ retry: true });
  return openrgb.rescan();
});
ipcMain.handle('texture:status', () => textureShare.status());
ipcMain.handle('texture:sync', () => syncTextureShare());
ipcMain.handle('texture:senders', () => textureShare.listSenders());
ipcMain.handle('texture:test', (e, id) => textureShare.testDelivery(id));
ipcMain.handle('vcam:status', () => virtualCamera.status());
ipcMain.handle('vcam:retry', () => syncVirtualCamera(true));
// Ses kablosuna aktarma (audio-cable.js). Yardım adresi sabittir; panelden adres alınmaz.
ipcMain.handle('cable:status', () => audioCable.status());
ipcMain.handle('cable:help', () => shell.openExternal(CABLE_HELP_URL).then(() => true, () => false));
ipcMain.on('cable-audio:ready', (e) => audioCable.onReady(e.sender));
ipcMain.on('cable-audio:status', (e, st) => audioCable.onPlayer(e.sender, st));
ipcMain.on('cable-audio:outputs', (e, list) => audioCable.onOutputs(e.sender, list));

// ----------------------------------------------------------------------------
// MilkDrop doku paketi (#560 madde 2)
//
// Presetler kendi görsellerini ada göre istiyor: `sampler_worms` diyen bir
// preset doku klasöründe `worms.jpg` arıyor. Preset paketleri bu görselleri
// getirmiyor, kullanıcının kendi MilkDrop kurulumundaki `textures` klasörünü
// göstermesi gerekiyor.
//
// Dosyalar renderer'a VERİ olarak gidiyor (data URL), yeni bir protokol
// açılmıyor: bir preset en fazla altı doku istiyor ve doku paketindeki
// görseller küçük. Kapsam, `sv-media`daki ilkeyle aynı — yalnızca
// yapılandırmada SEÇİLİ klasörün içi; sayfaya genel dosya sistemi erişimi yok.
// ----------------------------------------------------------------------------
const mdTex = require('./milkdrop-textures');
const TEX_MAX_BYTES = 8 * 1024 * 1024;

/* Yapılandırmadaki doku klasörü. Ayarlanmamışsa boş dize döner ve okuma
   yolları da boş döner — kaynak "klasör yok"la "dosya yok"u ayırmıyor,
   ikisinde de gürültüye düşüyor. */
function textureDir() {
  /* Yedek birincilin gösterisini çizerken sahnenin `milkdrop.textureDir`'i
     BİRİNCİLİN klasörü: o yol bu makinede yok ya da başka bir şey. Bu
     makinenin kendi gösterisindeki klasör kullanılır. */
  if (red.isolated && red.source === 'primary') {
    let local = null;
    try { local = redSpace().loadLocal(); } catch { local = null; }
    const ld = local && local.show && local.show.milkdrop && local.show.milkdrop.textureDir;
    return typeof ld === 'string' ? ld : '';
  }
  const d = currentConfig && currentConfig.milkdrop && currentConfig.milkdrop.textureDir;
  return typeof d === 'string' ? d : '';
}

ipcMain.handle('milkdrop:pick-textures', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('MilkDrop Doku Klasörü Seç', 'Choose MilkDrop Texture Folder'),
    properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  const dir = r.filePaths[0];
  try {
    return { ok: true, dir, count: fs.readdirSync(dir).filter(mdTex.isTextureFile).length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

/* Doku adları ve tek bir dokunun DOĞRULANMIŞ dosyası. IPC de yayın sunucusu
   da bunları kullanıyor (#586): web çıkışının dosya erişimi yok, görseller
   ona sunucudan gidiyor ve aynı denetimden geçmeleri gerekiyor. */
/* İçe aktarılan paketlerin dokuları (#574) uygulamanın kendi klasörüne
   kopyalanıyor; kullanıcının seçtiği klasörden SONRA aranıyor, yani aynı ad
   iki yerdeyse kullanıcınınki geçerli. */
function managedTextureDir() {
  return path.join(app.getPath('userData'), 'milkdrop-textures');
}

function textureDirs() {
  return [textureDir(), managedTextureDir()];
}

/* YEDEKTE BİRİNCİLİN DOKULARI (#812). Paketle gelen dokular yedeğin
   klasörlerine yazılmaz; adla bulunur, yerel klasörlerden SONRA (aynı ad
   yerelde varsa o geçerli). Yalnız yalıtılmış yedek rolünde. Liste
   değişince pencereler doku listesini yeniden ister. */
function setPackageTextures(map) {
  const sig = (m) => Array.from(m.values()).map((t) => t.name + '>' + t.file).sort().join('|');
  const changed = sig(map) !== sig(pkgTextures);
  pkgTextures = map;
  if (changed) sendToVisualizers('milkdrop-textures-changed', null);
}
function packageTextures() {
  return red.isolated ? pkgTextures : null;
}

function textureNames() {
  return mdTex.listTexturesWith(textureDirs(), packageTextures());
}

/* `sub`: yalnız 'sprites' — MilkDrop 3'ün gömülü sprite resimleri doku
   klasörünün `sprites` alt klasöründe duruyor (#1342). Ad yine ayırıcısız,
   alt klasör sabit bir sözcük: istek klasör dışına çıkamıyor. */
function textureFile(name, sub) {
  if (sub === 'sprites') {
    return mdTex.textureFileInfoIn(textureDirs().filter(Boolean).map((d) => path.join(d, 'sprites')), name, TEX_MAX_BYTES);
  }
  return mdTex.textureFileInfoWith(textureDirs(), name, TEX_MAX_BYTES, packageTextures());
}

/* Klasördeki görsel dosyalarının adları. Preset `sampler_worms` derken
   uzantıyı yazmıyor; eşleme renderer'da yapılıyor. */
ipcMain.handle('milkdrop:textures', () => textureNames());

ipcMain.handle('milkdrop:texture', (e, name, sub) => {
  const t = textureFile(name, sub);
  if (!t) return null;
  try {
    return { name, dataUrl: 'data:' + t.mime + ';base64,' + fs.readFileSync(t.file).toString('base64') };
  } catch {
    return null;
  }
});

// ----------------------------------------------------------------------------
// MilkDrop kütüphanesi içe aktarımı (#574): ZIP, klasör, makinede bulunanlar
//
// İKİ AŞAMA: tarama bir plan üretiyor ve sayfaya yalnız özeti gidiyor (kaç
// preset, kaç doku, kaç MB, neler atlanacak); plan burada, kimliğiyle
// bekliyor. Kullanıcı onaylarsa aynı kimlikle çalıştırılıyor. Sormadan
// hiçbir şey kopyalanmıyor. Dosya listeleri sayfaya gitmiyor; kaynağın
// kendi yolu (`where`) yalnız listede ipucu olarak gidiyor.
// ----------------------------------------------------------------------------
const mdImport = require('./milkdrop-import');
const libraryPlans = new Map(); // kimlik → plan (son 32)

function keepPlan(plan) {
  const token = 'lib_' + require('crypto').randomBytes(8).toString('hex');
  libraryPlans.set(token, plan);
  while (libraryPlans.size > 32) libraryPlans.delete(libraryPlans.keys().next().value);
  return Object.assign({ token, where: plan.source }, mdImport.summary(plan));
}

ipcMain.handle('milkdrop:library-pick', async (e, kind) => {
  const isZip = kind === 'zip';
  const r = await dialog.showOpenDialog(adminWin, isZip ? {
    title: trUi('MilkDrop Paketi Seç (ZIP)', 'Choose MilkDrop Pack (ZIP)'),
    properties: ['openFile'],
    filters: [{ name: 'ZIP', extensions: ['zip'] }, { name: trUi('Tümü', 'All Files'), extensions: ['*'] }],
  } : {
    title: trUi('MilkDrop Preset Klasörü Seç', 'Choose MilkDrop Preset Folder'),
    properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  try {
    const plan = isZip ? mdImport.scanZip(r.filePaths[0]) : await mdImport.scanFolder(r.filePaths[0]);
    return Object.assign({ ok: true }, keepPlan(plan));
  } catch (err) {
    return { ok: false, error: (err && err.code) || 'READ_FAILED' };
  }
});

/* Makinede arama: bilinen kurulum klasörleri ve kullanıcı klasörleri
   (İndirilenler, Masaüstü, Müzik, Belgeler). Yalnız düğmeyle, sonuçlar
   yalnız bu makinede. Kullanıcı klasörlerinin yeri sistemden: OneDrive
   taşımış olabilir, Linux'ta adları yerel dilde. */
function knownFolder(name) {
  try { return app.getPath(name); } catch { return ''; }
}

ipcMain.handle('milkdrop:library-discover', async () => {
  const env = {
    platform: process.platform,
    home: app.getPath('home'),
    appData: process.env.APPDATA || app.getPath('appData'),
    programFiles: process.env.ProgramFiles || '',
    programFilesX86: process.env['ProgramFiles(x86)'] || '',
    downloads: knownFolder('downloads'),
    desktop: knownFolder('desktop'),
    music: knownFolder('music'),
    documents: knownFolder('documents'),
  };
  /* Ölçüm kancası: SV_LIBRARY_ROOTS (yol ayırıcısıyla birden çok) aramaya
     ek kök veriyor, ilk onlara bakılıyor; yalıtılmış uçtan uca denemeler
     kullanıcının kendi klasörlerine dosya koymadan sınansın diye. */
  const roots = (process.env.SV_LIBRARY_ROOTS || '').split(path.delimiter).filter(Boolean);
  const r = await mdImport.discover(env, { budgetMs: 8000, roots });
  return { ok: true, complete: r.complete, libraries: r.libraries.map(keepPlan) };
});

/* Aramada süresi yetmeyip eksik sayılan kütüphane: onaydan önce baştan
   sona taranıyor; onay gerçek sayıları gösteriyor, eksik içe aktarım
   olmuyor. Yeni plan eskisinin yerini alıyor. */
ipcMain.handle('milkdrop:library-rescan', async (e, token) => {
  const key = String(token || '');
  const old = libraryPlans.get(key);
  if (!old) return { ok: false, error: 'NO_PLAN' };
  try {
    const plan = await mdImport.rescan(old);
    libraryPlans.delete(key);
    return Object.assign({ ok: true }, keepPlan(plan));
  } catch (err) {
    return { ok: false, error: (err && err.code) || 'READ_FAILED' };
  }
});

ipcMain.handle('milkdrop:library-import', async (e, token) => {
  const plan = libraryPlans.get(String(token || ''));
  if (!plan) return { ok: false, error: 'NO_PLAN' };
  if (plan.tooBig) return { ok: false, error: 'TOO_BIG' };
  const sender = e.sender;
  const r = await mdImport.runImport(plan, {
    existing: () => presetsStore.listFull(),
    saveManyAsync: presetsStore.saveManyAsync,
    textureDir: managedTextureDir(),
    onProgress: (phase, done, total) => {
      if (sender && !sender.isDestroyed()) sender.send('milkdrop:library-progress', { phase, done, total });
    },
  });
  libraryPlans.delete(String(token));
  // Yeni presetler bir kez ve yalnız onlar yayınlanıyor; sayfaya kimlik ve etiket dönüyor
  if (r.presets && r.presets.length) broadcastPresetDelta(r.presets, []);
  delete r.presets;
  return r;
});

// ----------------------------------------------------------------------------
// MilkDrop küçük resimleri (#575)
//
// Panel görünen hücrelerin kimliklerini istiyor. Burada her birinin
// ANAHTARI hesaplanıyor (reçete + kaynak + istediği dokular); önbellekte
// olan hemen dönüyor, olmayan kuyruğa giriyor ve gizli bir pencerede tek
// tek çiziliyor. Biten `milkdrop:thumb` ile sayfaya bildiriliyor. Pencere
// boşta kalınca kapanıyor. Ayrıntı: src/main/milkdrop-thumbs.js.
// ----------------------------------------------------------------------------
const mdThumbs = require('./milkdrop-thumbs');
const THUMB_IDLE_MS = 20000;
const THUMB_JOB_MS = 30000;
let thumbRecipe = '';
let thumbQ = null;
let thumbWin = null;
let thumbWinReady = null;
let thumbJob = null; // { key, resolve, timer }
let thumbIdle = null;
let thumbClient = null; // son isteyen sayfa
let thumbPruned = false;
let mdBuiltins = null;

/* Öz test gerçek kullanıcı verisiyle koşuyor: küçük resimler onun yerine
   geçici bir klasöre (öz testin sonunda siliniyor). */
let smokeThumbDir = '';
function thumbDir() {
  if (SMOKE) {
    if (!smokeThumbDir) smokeThumbDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sv-smoke-thumbs-'));
    return smokeThumbDir;
  }
  return path.join(app.getPath('userData'), 'milkdrop-thumbs');
}

function milkdropBuiltins() {
  if (!mdBuiltins) {
    try { mdBuiltins = require('../shared/presets-milkdrop.js'); } catch { mdBuiltins = []; }
    if (!Array.isArray(mdBuiltins)) mdBuiltins = [];
  }
  return mdBuiltins;
}

async function thumbSourceOf(id) {
  const b = milkdropBuiltins().find((p) => p.id === id);
  if (b) return b.source;
  const p = await presetsStore.getAsync(id);
  return p && p.kind === 'milkdrop' && typeof p.source === 'string' ? p.source : null;
}

function thumbRecipeHash() {
  if (!thumbRecipe) thumbRecipe = mdThumbs.recipeHash(path.join(__dirname, '..', '..'));
  return thumbRecipe;
}

/* İstek başına bir kez: motorun göreceği sıralı doku listesi ve her
   dosyanın damgası (boyut + değişme zamanı). */
function thumbTextureLib() {
  const dirs = textureDirs();
  const names = mdTex.listTexturesIn(dirs).names;
  const stamps = new Map();
  return {
    names,
    stamp(n) {
      if (!stamps.has(n)) {
        let s = '-';
        const t = mdTex.textureFileInfoIn(dirs, n, TEX_MAX_BYTES);
        if (t) {
          try { const st = fs.statSync(t.file); s = st.size + ':' + Math.round(st.mtimeMs); } catch { s = '-'; }
        }
        stamps.set(n, s);
      }
      return stamps.get(n);
    },
  };
}

function thumbKeyOf(source, lib) {
  return mdThumbs.keyOf(thumbRecipeHash(), source, mdThumbs.textureSig(source, lib));
}

function ensureThumbWin() {
  if (thumbWin && !thumbWin.isDestroyed()) return thumbWinReady;
  const win = new BrowserWindow({
    width: 320,
    height: 180,
    show: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-thumbs.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  thumbWin = win;
  attachSmoke(win, 'THUMBS');
  thumbWinReady = new Promise((resolve) => {
    const onReady = (e) => {
      if (e.sender !== win.webContents) return;
      ipcMain.removeListener('thumbs:ready', onReady);
      resolve(true);
    };
    ipcMain.on('thumbs:ready', onReady);
    win.on('closed', () => { ipcMain.removeListener('thumbs:ready', onReady); resolve(false); });
  });
  win.on('closed', () => {
    if (thumbWin === win) { thumbWin = null; thumbWinReady = null; }
    const j = thumbJob;
    if (j) { thumbJob = null; clearTimeout(j.timer); j.resolve(null); }
  });
  /* Çizim süreci çöktüyse pencere kapanmıyor, `closed` gelmiyor: süren iş
     30 sn bekler, sonraki her hücre de. Pencere yok ediliyor; süren iş
     başarısız, sıradaki yeni bir pencerede. */
  win.webContents.on('render-process-gone', () => {
    try { win.destroy(); } catch { /* zaten kapalı */ }
  });
  win.loadFile(path.join(__dirname, '..', 'thumbs', 'index.html')).catch(() => {
    try { win.destroy(); } catch { /* zaten kapalı */ }
  });
  return thumbWinReady;
}

/* Gizli pencere (bkz. closeHelperWindows): panel kapanınca bekleyen işler
   bırakılıyor ve pencere hemen kapanıyor. */
function closeThumbWin() {
  clearTimeout(thumbIdle);
  if (thumbQ) thumbQ.clear();
  if (thumbWin && !thumbWin.isDestroyed()) { try { thumbWin.destroy(); } catch { /* zaten kapalı */ } }
}

function closeThumbWinSoon() {
  clearTimeout(thumbIdle);
  thumbIdle = setTimeout(() => {
    if (thumbQ && thumbQ.pending()) return;
    if (thumbWin && !thumbWin.isDestroyed()) { try { thumbWin.destroy(); } catch { /* zaten kapalı */ } }
  }, THUMB_IDLE_MS);
}

ipcMain.on('thumbs:done', (e, key, r) => {
  const j = thumbJob;
  if (!j || !thumbWin || thumbWin.isDestroyed() || e.sender !== thumbWin.webContents || j.key !== key) return;
  thumbJob = null;
  clearTimeout(j.timer);
  j.resolve(r);
});

/* ÇIKIŞ AÇIKKEN KÜÇÜK RESİM SEYREK ÇİZİLİR (#905, #957). Gizli pencere GPU'yu canlı görüntüyle
   paylaşıyor ve her preset için shader derliyor: tümleşik GPU'da 5 katmanlı sahnede sayfa kareleri
   takılıyordu. #905 çıkış açıkken çizimi TAMAMEN durdurmuştu; ama çıkış (ya da Spout/doku paylaşımı)
   v4'te çoğu zaman açık, kuyruk hiç ilerlemiyor ve kitaplıktaki bütün hücreler çizgili bekliyordu
   (#957). Şimdi çıkış açıkken işler arasında THUMB_BUSY_GAP_MS bekleniyor: tek iş, aralıklı. */
const THUMB_BUSY_GAP_MS = 1500;
let thumbLastEnd = 0;
function thumbOutputBusy() {
  if (SMOKE) return false;
  return openWindows().length > 0 || !!textureShare.window() || !!(exportWin && !exportWin.isDestroyed());
}
// Bekleme süresi: çıkış yoksa 0, varsa son işin bitişinden bu yana kalan aralık
function thumbGapMs(busy, now, lastEnd) {
  return busy ? Math.max(0, THUMB_BUSY_GAP_MS - (now - lastEnd)) : 0;
}
async function thumbTurn() {
  const ms = thumbGapMs(thumbOutputBusy(), Date.now(), thumbLastEnd);
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}

async function renderThumb(job) {
  await thumbTurn();
  clearTimeout(thumbIdle);
  /* Kuyrukta beklerken dokular değiştiyse bu anahtarın görüntüsü artık bu
     değil: çizilmiyor, bekleyenlere yeniden istemeleri söyleniyor. */
  if (thumbKeyOf(job.source, thumbTextureLib()) !== job.key) return { stale: true };
  const ready = await ensureThumbWin();
  if (!ready || !thumbWin || thumbWin.isDestroyed()) return null;
  const cfg = currentConfig || {};
  const md = cfg.milkdrop || {};
  const lib = cfg.milkdropLibrary || {};
  const r = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (thumbJob && thumbJob.key === job.key) { thumbJob = null; resolve(null); }
    }, THUMB_JOB_MS);
    thumbJob = { key: job.key, resolve, timer };
    thumbWin.webContents.send('thumbs:job', {
      key: job.key, source: job.source,
      textureDir: md.textureDir || '', textureRev: +lib.textureRev || 0,
      recipe: mdThumbs.RECIPE,
    });
  });
  thumbLastEnd = Date.now();
  closeThumbWinSoon();
  return r && r.ok && r.bytes ? Buffer.from(r.bytes) : null;
}

function thumbQueue() {
  if (!thumbQ) {
    thumbQ = new mdThumbs.ThumbQueue({
      dir: thumbDir(),
      render: renderThumb,
      onReady: (id, key, ok, stale) => {
        if (thumbClient && !thumbClient.isDestroyed()) thumbClient.send('milkdrop:thumb', { id, key, ok, stale: !!stale });
      },
    });
  }
  return thumbQ;
}

/* Oturum başına bir kez, arka planda: bugünkü presetlerin anahtarı olmayan
   küçük resimler siliniyor. Anahtarlar parça parça hesaplanıyor; ana süreç
   sesi, ışıkları ve IPC'yi beklemeden sürdürsün. */
async function pruneThumbs() {
  const started = Date.now();
  await presetsStore.warm();
  const lib = thumbTextureLib();
  const live = new Set();
  for (const p of milkdropBuiltins()) if (typeof p.source === 'string') live.add(thumbKeyOf(p.source, lib));
  let i = 0;
  await presetsStore.eachFull(async (p) => {
    if (p.kind === 'milkdrop' && typeof p.source === 'string') live.add(thumbKeyOf(p.source, lib));
    if (++i % 250 === 0) await new Promise((r) => setImmediate(r));
  });
  mdThumbs.prune(thumbDir(), live, started);
}

ipcMain.handle('milkdrop:thumbs', async (e, ids) => {
  await presetsStore.warm();
  const list = Array.isArray(ids) ? ids.filter((x) => typeof x === 'string').slice(0, 200) : [];
  thumbClient = e.sender;
  const lib = thumbTextureLib();
  const items = [];
  for (const id of list) {
    const source = await thumbSourceOf(id);
    if (typeof source === 'string' && source) items.push({ id, source, key: thumbKeyOf(source, lib) });
  }
  const ready = thumbQueue().request(items);
  if (!thumbPruned) {
    thumbPruned = true;
    // Bütün preset dosyalarını okuyor: canlı görüntüyü beklemeden değil
    setTimeout(() => { thumbTurn().then(pruneThumbs).catch(() => {}); }, 5000);
  }
  return { ok: true, ready };
});

// ----------------------------------------------------------------------------
// Görsel / Zemin küçük resimleri (#957) — bkz. src/main/mode-thumbs.js.
// MilkDrop'unkiyle aynı boru hattı: ThumbQueue, aynı önyükleme
// (preload-thumbs.js), aynı seyreklik (thumbTurn), `sv-thumb://m/…`.
// Ayrı gizli pencere: sayfası katman motorunu yüklüyor.
// ----------------------------------------------------------------------------
const modeThumbsLib = require('./mode-thumbs');
let modeThumbWin = null;
let modeThumbWinReady = null;
let modeThumbJob = null;
let modeThumbIdle = null;
let modeThumbQ = null;
let modeThumbClient = null;
let smokeModeThumbDir = null;

function modeThumbDir() {
  if (SMOKE) {
    if (!smokeModeThumbDir) smokeModeThumbDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sv-smoke-mthumbs-'));
    return smokeModeThumbDir;
  }
  return path.join(app.getPath('userData'), 'mode-thumbs');
}
const modeThumbShippedDir = () => path.join(__dirname, '..', '..', modeThumbsLib.SHIPPED_DIR);

function ensureModeThumbWin() {
  if (modeThumbWin && !modeThumbWin.isDestroyed()) return modeThumbWinReady;
  const R = modeThumbsLib.RECIPE;
  const win = new BrowserWindow({
    width: R.renderW,
    height: R.renderH,
    show: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-thumbs.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  modeThumbWin = win;
  attachSmoke(win, 'MODETHUMBS');
  modeThumbWinReady = new Promise((resolve) => {
    const onReady = (e) => {
      if (e.sender !== win.webContents) return;
      ipcMain.removeListener('thumbs:ready', onReady);
      resolve(true);
    };
    ipcMain.on('thumbs:ready', onReady);
    win.on('closed', () => { ipcMain.removeListener('thumbs:ready', onReady); resolve(false); });
  });
  win.on('closed', () => {
    if (modeThumbWin === win) { modeThumbWin = null; modeThumbWinReady = null; }
    const j = modeThumbJob;
    if (j) { modeThumbJob = null; clearTimeout(j.timer); j.resolve(null); }
  });
  win.webContents.on('render-process-gone', () => {
    try { win.destroy(); } catch { /* zaten kapalı */ }
  });
  win.loadFile(path.join(__dirname, '..', 'thumbs', 'modes.html')).catch(() => {
    try { win.destroy(); } catch { /* zaten kapalı */ }
  });
  return modeThumbWinReady;
}

function closeModeThumbWin() {
  clearTimeout(modeThumbIdle);
  if (modeThumbQ) modeThumbQ.queue.clear();
  if (modeThumbWin && !modeThumbWin.isDestroyed()) { try { modeThumbWin.destroy(); } catch { /* zaten kapalı */ } }
}

ipcMain.on('thumbs:done', (e, key, r) => {
  const j = modeThumbJob;
  if (!j || !modeThumbWin || modeThumbWin.isDestroyed() || e.sender !== modeThumbWin.webContents || j.key !== key) return;
  modeThumbJob = null;
  clearTimeout(j.timer);
  j.resolve(r);
});

async function renderModeThumb(meta) {
  await thumbTurn();
  clearTimeout(modeThumbIdle);
  const ready = await ensureModeThumbWin();
  if (!ready || !modeThumbWin || modeThumbWin.isDestroyed()) return null;
  const r = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (modeThumbJob && modeThumbJob.key === meta.key) { modeThumbJob = null; resolve(null); }
    }, THUMB_JOB_MS);
    modeThumbJob = { key: meta.key, resolve, timer };
    modeThumbWin.webContents.send('thumbs:job', meta);
  });
  thumbLastEnd = Date.now();
  modeThumbIdle = setTimeout(() => {
    if (modeThumbQ && modeThumbQ.queue.pending()) return;
    if (modeThumbWin && !modeThumbWin.isDestroyed()) { try { modeThumbWin.destroy(); } catch { /* zaten kapalı */ } }
  }, THUMB_IDLE_MS);
  return r && r.ok && r.bytes ? Buffer.from(r.bytes) : null;
}

function modeThumbQueue() {
  if (!modeThumbQ) {
    modeThumbQ = new modeThumbsLib.ModeThumbs({
      root: path.join(__dirname, '..', '..'),
      shippedDir: modeThumbShippedDir(),
      dir: modeThumbDir(),
      render: renderModeThumb,
      onReady: (id, url) => {
        if (modeThumbClient && !modeThumbClient.isDestroyed()) modeThumbClient.send('modes:thumb', { id, url });
      },
    });
  }
  return modeThumbQ;
}

// items: [{ id, kind: 'vis'|'bg', type }] → { ready: { id: url|'' } }
ipcMain.handle('modes:thumbs', async (e, items) => {
  const list = Array.isArray(items) ? items.slice(0, 200) : [];
  modeThumbClient = e.sender;
  try {
    return { ok: true, ready: modeThumbQueue().request(list) };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err), ready: {} };
  }
});

// ----------------------------------------------------------------------------
// MilkDrop sprite'ları (#577): milk_img.ini
//
// Kullanıcı bir `milk_img.ini` seçiyor (MilkDrop'un sprite dosyası).
// Başlatma ya da silme komutu — panelden, denetleyiciden, görselleştirici
// penceresinin tuşlarından — buraya geliyor ve buradan HER motora gidiyor:
// görselleştirici pencereleri, Spout/Syphon, panel önizlemesi, web çıkışı.
// Komut sıra numarası ve başlatmada bir tohum taşıyor; her ekran aynı
// komutları aynı sırayla uyguluyor ve sprite'ın `rand`ı her yerde aynı.
//
// ini her başlatmada YENİDEN okunuyor — MilkDrop'ta da öyle ("milk_img.ini
// is never cached"): dosyayı düzeltip aynı numarayı yeniden başlatmak
// yetiyor. Resmin yolu sayfaya hiç gitmiyor; sayfa resmi burada üretilen
// bir kimlikle istiyor ve yalnız ini'den çözülüp başlatılmış resimler
// istenebilir.
// ----------------------------------------------------------------------------
const mdSprites = require('../shared/milkdrop-sprites.js');
const mdSpriteFiles = require('./milkdrop-sprite-files');
let mdSpriteSeq = 0;
const mdSpriteImages = new Map(); // kimlik → dosya

function spriteIniFile() {
  const c = currentConfig && currentConfig.milkdropControl;
  return c && typeof c.spriteFile === 'string' ? c.spriteFile : '';
}

function readSprites() {
  const file = spriteIniFile();
  if (!file) return { file: '', sprites: [], defs: new Map(), error: 'NO_FILE' };
  const r = mdSpriteFiles.readIni(file);
  if (!r.ok) return { file, sprites: [], defs: new Map(), error: r.error };
  const { defs } = mdSprites.parseImgIni(r.text);
  const sprites = [...defs.values()].sort((a, b) => a.num.localeCompare(b.num)).map((d) => ({
    num: d.num,
    desc: d.desc,
    img: d.img ? path.basename(d.img.replace(/\\/g, '/')) : '',
    error: mdSpriteFiles.resolveImage(file, d.img).error || '',
  }));
  return { file, sprites, defs, error: '' };
}

function sendSpriteCommand(c) {
  const cmd = Object.assign({ id: ++mdSpriteSeq }, c);
  for (const win of openWindows()) win.webContents.send('md-sprite', cmd);
  for (const ts of textureShare.windows()) ts.webContents.send('md-sprite', cmd);
  if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('md-sprite', cmd);
  streamServer.broadcast({ type: 'md-sprite', cmd }, 'overlay');
  return cmd;
}

/* { op: 'launch' | 'kill', num } ya da { op: 'newest' | 'oldest' | 'all' }.
   Dönüş { ok } ya da { ok: false, error, num }. */
function spriteCommand(req) {
  const op = req && req.op;
  if (op === 'launch') {
    const num = mdSprites.spriteNum(req.num);
    if (!num) return { ok: false, error: 'BAD_NUM' };
    const r = readSprites();
    if (r.error) return { ok: false, error: r.error, num };
    const def = r.defs.get(num);
    if (!def) return { ok: false, error: 'NOT_DEFINED', num };
    const img = mdSpriteFiles.resolveImage(r.file, def.img);
    if (img.error) return { ok: false, error: img.error, num };
    const key = mdSpriteFiles.imageKey(img.file);
    mdSpriteImages.delete(key);
    mdSpriteImages.set(key, img.file);
    if (mdSpriteImages.size > 256) mdSpriteImages.delete(mdSpriteImages.keys().next().value);
    sendSpriteCommand({
      op, num, key,
      seed: require('crypto').randomInt(1, 2147483647),
      // Sayfaya yol değil kimlik: `img` burada resmin kimliği
      def: { num, img: key, colorkey: def.colorkey, init: def.init, code: def.code },
    });
    return { ok: true, num };
  }
  if (op === 'kill') {
    const num = mdSprites.spriteNum(req.num);
    if (!num) return { ok: false, error: 'BAD_NUM' };
    sendSpriteCommand({ op, num });
    return { ok: true, num };
  }
  if (op === 'newest' || op === 'oldest' || op === 'all') {
    sendSpriteCommand({ op });
    return { ok: true };
  }
  return { ok: false, error: 'BAD_OP' };
}

/* Kimliğin dosyası, yeniden doğrulanmış: dosya bu arada silinmiş ya da
   büyümüş olabilir. */
function spriteImageFile(key) {
  const file = mdSpriteImages.get(String(key || ''));
  if (!file) return null;
  const r = mdSpriteFiles.resolveImage('', file);
  return r.error ? null : { file: r.file, mime: r.mime, size: r.size };
}

ipcMain.handle('milkdrop:pick-sprites', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('MilkDrop Sprite Dosyası Seç (milk_img.ini)', 'Choose MilkDrop Sprite File (milk_img.ini)'),
    properties: ['openFile'],
    filters: [{ name: 'milk_img.ini', extensions: ['ini'] }],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  const file = r.filePaths[0];
  const ini = mdSpriteFiles.readIni(file);
  if (!ini.ok) return { ok: false, error: ini.error };
  return { ok: true, file, count: mdSprites.parseImgIni(ini.text).defs.size };
});

ipcMain.handle('milkdrop:sprites', () => {
  const r = readSprites();
  return { file: r.file, sprites: r.sprites, error: r.error };
});

ipcMain.handle('milkdrop:sprite', (e, req) => spriteCommand(req));

ipcMain.handle('milkdrop:sprite-image', (e, key) => {
  const t = spriteImageFile(key);
  if (!t) return null;
  try {
    return { key, dataUrl: 'data:' + t.mime + ';base64,' + fs.readFileSync(t.file).toString('base64') };
  } catch {
    return null;
  }
});

// ----------------------------------------------------------------------------
// Logo / görsel kitaplığı (userData/logo-library)
// ----------------------------------------------------------------------------
function logoLibDir() {
  try { return LOGO_LIB_DIR; } catch { return path.join(app.getPath('userData'), 'logo-library'); }
}
function fontLibDir() {
  try { return FONT_LIB_DIR; } catch { return path.join(app.getPath('userData'), 'font-library'); }
}
function mediaLibDir() {
  try { return MEDIA_LIB_DIR; } catch { return path.join(app.getPath('userData'), 'media-library'); }
}

ipcMain.handle('logo-lib:list', () => logoLibrary.list(logoLibDir()));
ipcMain.handle('logo-lib:read', async (e, id) => {
  // Yedekte birincilin kopyası çizilirken paketteki logo da (#812)
  const entry = await logoBytesForShow(id);
  if (!entry || !entry.buf) return null;
  const info = logoInfoForShow(id);
  return {
    id: String(id || ''),
    name: info && info.name,
    kind: info && info.kind,
    mime: entry.mime || (info && info.mime) || 'application/octet-stream',
    b64: entry.buf.toString('base64'),
  };
});
ipcMain.handle('logo-lib:remove', (e, id) => logoLibrary.remove(logoLibDir(), id));
function lyricsLibDir() {
  try { return LYRICS_LIB_DIR; } catch { return path.join(app.getPath('userData'), 'lyrics-library'); }
}
/* Otomatik bulunan söz (#937) kitaplığın SONUNA eklenir: kullanıcının kendi
   kitaplığındaki eşleşme her zaman önce gelir. Diske yazılmaz (önbellek
   ayrı, lyrics-cache klasöründe). */
const lyricsLookup = require('./lyrics-lookup');
let lyricsAutoItem = null;
function lyricsCacheDir() { return path.join(app.getPath('userData'), 'lyrics-cache'); }
function lyricsSnapshot(extra) {
  let items;
  try { items = lyricsLibrary.snapshot(lyricsLibDir()); } catch { items = []; }
  for (const it of [lyricsAutoItem, extra]) if (it && it.text) items.push(it);
  // Zaman çizelgesi klibinin sözü başta (#1213): o dosyaya özel
  return timelineLyrics.mergeLibrary(Array.from(lyricsTimelineItems.values()), items);
}

/* Zaman çizelgesi klibinin sözü (#1213). Çalan Parça gibi en üstteki duyulur
   klibi izler: yan dosya ve gömülü söz her zaman, önbellek/sağlayıcı yalnız
   Otomatik Söz Bul açıksa. Dosya başına bir kez aranır; sonuç (söz yoksa da)
   saklanır, klip yeniden çalınca tekrar aranmaz. */
const timelineLyrics = require('../shared/timeline-lyrics.js');
const lyricsTimelineItems = new Map(); // src -> öğe
const lyricsTimelineTried = new Map(); // src -> imza (başlık/sanatçı + ayar)
async function timelineClipLyrics(raw, np, tag, cfg) {
  const meta = { title: np.title || '', artist: np.artist || '', album: np.album || '', duration: np.duration > 0 ? np.duration : 0 };
  let res = null;
  try {
    res = await lyricsLookup.lookup({ audioPath: raw, meta, tags: tag || null, config: timelineLyrics.lookupConfig(cfg && cfg.lyricsLookup), cacheDir: lyricsCacheDir() });
  } catch { res = null; }
  return timelineLyrics.itemFor(np, res);
}
function lookupTimelineLyrics(raw, np, tag) {
  if (!np || !np.src) return;
  const sig = (np.artist || '') + '\u0001' + (np.title || '') + '\u0001' + JSON.stringify((currentConfig && currentConfig.lyricsLookup) || null);
  if (lyricsTimelineTried.get(np.src) === sig) return;
  lyricsTimelineTried.set(np.src, sig);
  if (lyricsTimelineTried.size > 64) lyricsTimelineTried.delete(lyricsTimelineTried.keys().next().value);
  timelineClipLyrics(raw, np, tag, currentConfig).then((item) => {
    if (lyricsTimelineTried.get(np.src) !== sig) return;
    const had = lyricsTimelineItems.has(np.src);
    if (item) lyricsTimelineItems.set(np.src, item);
    else lyricsTimelineItems.delete(np.src);
    if (lyricsTimelineItems.size > 32) lyricsTimelineItems.delete(lyricsTimelineItems.keys().next().value);
    if (item || had) publishLyricsLib();
  }).catch(() => { /* söz yoksa oynatma sürer */ });
}
/* Dışa aktarma (#1213): işin çizelgesindeki her duyulur klip dosyası için
   aynı arama; kare kare Çalan Parça (nowPlayingAt) bu öğelerle eşleşir. */
async function exportTimelineLyrics(cfg, tags) {
  if (!tags) return [];
  const A = require('../shared/timeline-audio.js');
  const ats = cfg && cfg.timeline ? cfg.timeline.audioTracks : null;
  const out = [];
  const seen = new Set();
  for (const t of A.audibleTracks(ats)) for (const c of t.clips) {
    if (!c.src || seen.has(c.src) || !tags[c.src]) continue;
    seen.add(c.src);
    const raw = mediaUrl.fromMediaUrl(c.src);
    if (!raw || !fs.existsSync(raw)) continue;
    const np = A.nowPlayingAt([{ clips: [c] }], c.start, () => tags[c.src]);
    if (!np) continue;
    const item = await timelineClipLyrics(raw, np, tags[c.src], cfg);
    if (item) out.push(item);
  }
  return out;
}
function autoLyricsItem(meta, res) {
  if (!res || !res.text) return null;
  return { id: 'auto:' + lyricsLookup.cacheKey(meta), name: res.provider || res.source, artist: meta.artist || '', title: meta.title || '', text: res.text, auto: res.source };
}
/* Canlı: sistemde çalan parça değişince. Ses dosyası yolu bilinmediği için
   yan dosya/gömülü yok; önbellek ve sağlayıcılar. Asla beklenmez. */
let lyricsAutoSig = '';
function lookupLiveLyrics(st) {
  const cfg = currentConfig;
  if (!cfg || !cfg.lyricsLookup || cfg.lyricsLookup.enabled !== true || !configFollowsLyrics(cfg)) return;
  const meta = { title: (st && st.title) || '', artist: (st && st.artist) || '', album: (st && st.album) || '', duration: st && st.duration > 0 ? st.duration : 0 };
  const sig = meta.artist + '\u0001' + meta.title;
  if (!meta.title || sig === lyricsAutoSig) return;
  lyricsAutoSig = sig;
  lyricsLookup.lookup({ meta, config: cfg.lyricsLookup, cacheDir: lyricsCacheDir() }).then((res) => {
    if (sig !== lyricsAutoSig) return;
    const next = autoLyricsItem(meta, res);
    if (!next && !lyricsAutoItem) return;
    lyricsAutoItem = next;
    publishLyricsLib();
  }).catch(() => { /* söz yoksa oynatma sürer */ });
}
/* Ayar değişince: kapatılınca bulunan söz kalkar; açılınca ya da sağlayıcı
   değişince aynı parçaya yeniden bakılır. */
/* Bulunan söz yalnız arama kapatılınca ya da ayarı değişince kalkar. Söz katmanı
   olmayan bir sahneye geçmek onu silmiyordu ama siliyordu: sahne geçişinde (ve T-bar
   tutulurken) giden sahne hâlâ ekrandayken sözü boşalıyordu; geri dönülünce önbellekten
   yeniden geliyor, yazı bir an sonra beliriyordu. Arama yine yalnız sözü izleyen bir
   sahnede yapılıyor (lookupLiveLyrics); başka parçanın sözü eşleşmediği için çizilmez. */
let lyricsLookupCfgSig = '';
function syncLyricsLookup() {
  const cfg = currentConfig;
  const enabled = !!(cfg && cfg.lyricsLookup && cfg.lyricsLookup.enabled === true);
  const sig = enabled ? JSON.stringify(cfg.lyricsLookup) : '';
  if (sig !== lyricsLookupCfgSig) {
    lyricsLookupCfgSig = sig;
    lyricsAutoSig = '';
    if (!enabled) {
      if (lyricsAutoItem) { lyricsAutoItem = null; publishLyricsLib(); }
      return;
    }
  }
  if (!enabled || !configFollowsLyrics(cfg)) return;
  // Aynı parça için yeniden aranmaz (lyricsAutoSig); başka sahnedeyken parça değiştiyse şimdi
  const st = shownNowPlaying();
  if (st && st.title) lookupLiveLyrics(st);
}
function publishLyricsLib() {
  const items = lyricsSnapshot();
  sendToVisualizers('lyrics-lib', items);
  linkSongPush();
  notifyAdmin('lyrics-lib', items);
  if (streamServer && typeof streamServer.broadcast === 'function') {
    streamServer.broadcast({ type: 'lyrics-lib', items });
  }
  return items;
}
ipcMain.handle('lyrics-lib:list', () => lyricsLibrary.list(lyricsLibDir()));
ipcMain.handle('lyrics-lib:snapshot', () => lyricsSnapshot());
ipcMain.handle('lyrics-cache:clear', () => {
  const n = lyricsLookup.clearCache(lyricsCacheDir());
  lyricsAutoSig = '';
  if (lyricsAutoItem) { lyricsAutoItem = null; publishLyricsLib(); }
  const st = shownNowPlaying();
  if (st && st.title) lookupLiveLyrics(st);
  return n;
});
ipcMain.handle('lyrics-lib:read', (e, id) => lyricsLibrary.read(lyricsLibDir(), id));
ipcMain.handle('lyrics-lib:remove', (e, id) => {
  const r = lyricsLibrary.remove(lyricsLibDir(), id);
  publishLyricsLib();
  return r;
});
ipcMain.handle('lyrics-lib:update', (e, id, patch) => {
  const r = lyricsLibrary.update(lyricsLibDir(), id, patch || {});
  publishLyricsLib();
  return r;
});
/* Kitaplık içe aktarmalarının ortak sonucu: panel kaçının eklendiğini,
   kaçının zaten olduğunu ve kaçının eklenemediğini söyleyebilsin. Eskiden
   yinelenen ya da başarısız seçim sessizce hiçbir şey yapmıyordu (#695). */
function tallyImport(one, added, tally) {
  if (one && one.ok) added.push(one.item);
  else if (one && one.error === 'DUPLICATE') tally.duplicates += 1;
  else tally.failed += 1;
}
function importResult(added, tally) {
  return { ok: added.length > 0, added, duplicates: tally.duplicates, failed: tally.failed };
}

ipcMain.handle('lyrics-lib:import', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Söz Kütüphanesine Ekle', 'Add Lyrics to Library'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('Şarkı Sözü', 'Lyrics'), extensions: ['lrc', 'srt', 'txt'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const added = [];
  const tally = { duplicates: 0, failed: 0 };
  for (const file of r.filePaths) {
    let text = '';
    try { text = fs.readFileSync(file, 'utf8'); } catch { text = ''; }
    const meta = lyricsSync.guessMeta(text, path.basename(file));
    const one = lyricsLibrary.importFile(lyricsLibDir(), file, path.basename(file), meta);
    tallyImport(one, added, tally);
  }
  publishLyricsLib();
  return importResult(added, tally);
});

ipcMain.handle('logo-lib:import', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Resim / GIF Ekle', 'Add Images / GIFs'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('Görseller', 'Images'), extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const added = [];
  const tally = { duplicates: 0, failed: 0 };
  for (const file of r.filePaths) {
    const one = logoLibrary.importFile(logoLibDir(), file, path.basename(file));
    tallyImport(one, added, tally);
  }
  return importResult(added, tally);
});

/* YAZI TİPLERİ (#1176). Kitaplık değişince bütün pencerelere haber gider:
   çıkış pencereleri ve dışa aktarıcı yüz listesini yeniden okur. */
function broadcastFonts() {
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) try { w.webContents.send('fonts-changed'); } catch { /* kapanıyor */ }
  }
}
async function importFonts(files) {
  const added = [];
  const tally = { duplicates: 0, failed: 0 };
  const errors = [];
  for (const file of (Array.isArray(files) ? files : []).slice(0, 200)) {
    if (typeof file !== 'string' || !file) continue;
    const one = await fontLibrary.importFileAsync(fontLibDir(), file, path.basename(file));
    tallyImport(one, added, tally);
    if (!one.ok && one.error !== 'DUPLICATE') errors.push({ name: path.basename(file), error: one.error || 'READ' });
  }
  if (added.length) broadcastFonts();
  const listed = fontLibrary.listFonts(fontLibDir());
  return Object.assign(importResult(added.map((a) => listed.find((x) => x.id === a.id) || a), tally), { errors });
}
ipcMain.handle('font-lib:list', () => fontLibrary.listFonts(fontLibDir()));
ipcMain.handle('font-lib:import', async (e, paths) => {
  if (Array.isArray(paths) && paths.length) return importFonts(paths);
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Yazı Tipi İçe Aktar', 'Import Fonts'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('Yazı tipleri', 'Fonts'), extensions: ['ttf', 'otf', 'woff', 'woff2'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  return importFonts(r.filePaths);
});
ipcMain.handle('font-lib:remove', (e, id) => {
  const r = fontLibrary.remove(fontLibDir(), String(id || ''));
  broadcastFonts();
  return r;
});
// Kitaplık yazı tipinin kullanıldığı yerler (silmeden önce uyarı)
ipcMain.handle('font-lib:usage', (e, id) => {
  const want = String(id || '');
  const out = { current: false, scenes: [] };
  try { out.current = fontLibrary.usedFontIds(currentConfig).has(want); } catch { /* yok */ }
  try {
    for (const sc of Array.isArray(currentConfig.scenes) ? currentConfig.scenes : []) {
      if (sc && fontLibrary.usedFontIds(sc).has(want)) out.scenes.push(String(sc.name || sc.id || '').slice(0, 80));
    }
  } catch { /* yok */ }
  return out;
});
ipcMain.handle('font-sys:list', async (e, refresh) => {
  const r = await fontLibrary.scanSystemFonts({ refresh: !!refresh, cachePath: FONT_SCAN_CACHE });
  // Dosya yolu arayüze gönderilmez
  return { faces: r.faces.map((f) => { const o = Object.assign({}, f); delete o.file; return o; }), files: r.files, ms: r.ms };
});

ipcMain.handle('media-lib:list', () => {
  const dir = mediaLibDir();
  return mediaLibrary.list(dir).map((it) => {
    const info = mediaLibrary.fileInfo(dir, it.id);
    return Object.assign({}, it, { url: info ? mediaUrl.toMediaUrl(info.file) : '' });
  });
});
/* Kare dizisi (#418): kareler videoya çevrilir, video kitaplığa girer */
let imageSeqJob = null;
ipcMain.handle('image-seq:build', async (e, fps) => {
  if (imageSeqJob) return { ok: false, error: 'busy' };
  const seqLib = require('./image-sequence');
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Dizinin Bir Karesini Seç', 'Choose One Frame of the Sequence'),
    properties: ['openFile'],
    filters: [{ name: trUi('Numaralı Kareler', 'Numbered Frames'), extensions: ['png', 'jpg', 'jpeg'] }],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  if (imageSeqJob) return { ok: false, error: 'busy' };
  const out = path.join(require('os').tmpdir(), 'sv-seq-' + process.pid + '-' + Date.now() + '.webm');
  try {
    const seq = seqLib.scan(r.filePaths[0]);
    if (!seq) return { ok: false, error: 'not-numbered' };
    imageSeqJob = seqLib.build({ ffmpeg: resolveFfmpeg(), seq, fps, out, onProgress: (p) => notifyAdmin('image-seq-progress', p) });
    const done = await imageSeqJob.promise;
    const one = await mediaLibrary.importFileAsync(mediaLibDir(), out, seq.name + '.webm');
    const info = one && one.item ? mediaLibrary.fileInfo(mediaLibDir(), one.item.id) : null;
    if (!info) return { ok: false, error: (one && one.error) || 'failed' };
    return { ok: true, id: one.item.id, name: one.item.name, url: mediaUrl.toMediaUrl(info.file), frames: done.frames, fps: done.fps, gaps: done.gaps };
  } catch (x) {
    if (x && x.log) console.warn('[image-seq] ' + x.log.slice(-600));
    return { ok: false, error: (x && x.code) || 'failed' };
  } finally {
    imageSeqJob = null;
    fs.unlink(out, () => {});
  }
});
ipcMain.on('image-seq:cancel', () => { if (imageSeqJob) imageSeqJob.cancel(); });

ipcMain.handle('media-lib:remove', (e, id) => mediaLibrary.remove(mediaLibDir(), id));
ipcMain.handle('media-lib:import', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Videoyu Kitaplığa Ekle', 'Add Videos to Library'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('Video Dosyaları', 'Video Files'), extensions: ['mp4', 'webm', 'mkv', 'mov', 'avi', 'm4v'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  const added = [];
  const tally = { duplicates: 0, failed: 0 };
  for (const file of r.filePaths) {
    const one = await mediaLibrary.importFileAsync(mediaLibDir(), file, path.basename(file));
    tallyImport(one, added, tally);
  }
  return importResult(added, tally);
});

// ----------------------------------------------------------------------------
// Tam yedek (full-backup.js): ayarlar, sahneler ve kullandıkları dosyalar
// ----------------------------------------------------------------------------
const fullBackup = require('./full-backup');
const backupOpened = new Map(); // jeton -> seçilen arşivin yolu (panel yol veremez)
let backupBusy = false;

/* Bu makinenin gösterisi: yedek rolünde birincilin kopyası çiziliyorsa
   diskteki (yerel) görünüm; yoksa o anki yapılandırma. */
function backupConfig() {
  let cfg = currentConfig || {};
  if (red.isolated && red.source === 'primary') {
    try { cfg = redSpace().forDisk(cfg); } catch { /* yerel gösteri okunamadı: o anki */ }
  }
  return JSON.parse(JSON.stringify(cfg));
}

/* `light`: yalnız boyut tahmini (kart her çizildiğinde). Doku seçimi bütün
   presetleri okur; büyük MilkDrop kitaplığında pahalı, tahmine gerekmiyor. */
async function backupSource(includeVideos, light) {
  const settings = backupConfig();
  const items = (lib, dir) => lib.loadManifest(dir).items.filter((it) => it && it.id).map((it) => {
    const info = lib.fileInfo ? lib.fileInfo(dir, it.id) : lib.resolveId(dir, it.id);
    return info && info.file ? Object.assign({}, it, { src: info.file }) : null;
  }).filter(Boolean);
  return {
    appVersion: app.getVersion(),
    platform: process.platform,
    settings,
    eachPreset: (fn) => presetsStore.eachFull(fn),
    libraries: [
      { key: 'logos', dir: logoLibDir(), items: items(logoLibrary, logoLibDir()) },
      { key: 'media', dir: mediaLibDir(), items: items(mediaLibrary, mediaLibDir()) },
      { key: 'lyrics', dir: lyricsLibDir(), items: items(lyricsLibrary, lyricsLibDir()) },
      { key: 'fonts', dir: fontLibDir(), items: items(fontLibrary, fontLibDir()) },
    ],
    textures: light ? [] : await showTextureFiles(),
    media: showMediaRefs(settings).map((u) => mediaUrl.fromMediaUrl(u)).filter(Boolean),
    includeVideos: !!includeVideos,
    caseInsensitive: process.platform === 'win32',
  };
}

function backupProgress(p) {
  notifyAdmin('backup-progress', p);
}

// Panel videoların sayısını ve boyutunu önceden göstersin
ipcMain.handle('backup:plan', async () => {
  try {
    const p = await fullBackup.plan(await backupSource(true, true));
    return { ok: true, videoBytes: p.videoBytes, videos: p.videos };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err).slice(0, 160) };
  }
});

ipcMain.handle('backup:export', async (e, opts) => {
  if (backupBusy) return { ok: false, error: 'BUSY' };
  const day = new Date();
  day.setMinutes(day.getMinutes() - day.getTimezoneOffset()); // dosya adında yerel gün
  const stamp = day.toISOString().slice(0, 10);
  const r = await dialog.showSaveDialog(adminWin, {
    title: trUi('Tam Yedek Al', 'Create Full Backup'),
    defaultPath: 'soundvisualizer-yedek-' + stamp + fullBackup.EXT,
    filters: [{ name: trUi('SoundVisualizer Yedeği', 'SoundVisualizer Backup'), extensions: [fullBackup.EXT.slice(1)] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  backupBusy = true;
  try {
    if (saveQueued) flushSettings();
    const src = await backupSource(!!(opts && opts.includeVideos));
    const res = await fullBackup.writeBackup(r.filePath, src, backupProgress);
    return Object.assign({ ok: true, path: r.filePath }, res);
  } catch (err) {
    return { ok: false, error: String(err && err.message || err).slice(0, 160) };
  } finally {
    backupBusy = false;
  }
});

// Arşivi seçer ve ne geri yükleneceğini söyler; hiçbir şey yazılmaz
ipcMain.handle('backup:open', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Tam Yedekten Geri Yükle', 'Restore from Full Backup'),
    properties: ['openFile'],
    filters: [{ name: trUi('SoundVisualizer Yedeği', 'SoundVisualizer Backup'), extensions: [fullBackup.EXT.slice(1), 'zip'] }],
  });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  try {
    const summary = fullBackup.inspect(r.filePaths[0]);
    const token = require('crypto').randomBytes(12).toString('hex');
    backupOpened.clear();
    backupOpened.set(token, r.filePaths[0]);
    return { ok: true, token, name: path.basename(r.filePaths[0]), summary };
  } catch (err) {
    return { ok: false, error: (err && err.code) || 'NOT_BACKUP' };
  }
});

/* SAHNE PAKETİ (#449). Sahneler panelden gelir (kayıtlı sahneler); hangi dosyaların
   gireceğini gösteri öncesi denetimin gezdiği yuvalar belirler. */
async function scenePackSource(scenes, light) {
  const list = JSON.parse(JSON.stringify(Array.isArray(scenes) ? scenes : [])).filter((s) => s && s.data && typeof s.data === 'object');
  const refs = PreshowRefs.collect({ scenes: list }, { all: true });
  const src = fullBackup.sceneSource(await backupSource(true, true), list, refs, (u) => mediaUrl.fromMediaUrl(u));
  src.textures = light || !src.presetIds.size ? [] : await showTextureFiles(src.presetIds);
  return src;
}
ipcMain.handle('scene-pack:plan', async (e, scenes) => {
  try {
    const src = await scenePackSource(scenes, true);
    const p = await fullBackup.plan(src);
    const files = p.media.length + Object.values(p.libraries).reduce((n, l) => n + l.items.length, 0) + src.presetIds.size;
    return { ok: true, files, bytes: p.bytes };
  } catch { return { ok: false }; }
});
ipcMain.handle('scene-pack:export', async (e, opts) => {
  if (backupBusy) return { ok: false, error: 'BUSY' };
  const o = opts || {};
  backupBusy = true;
  try {
    const src = await scenePackSource(o.scenes);
    if (!src.settings.scenes.length) return { ok: false };
    const base = path.basename(String(o.name || 'sahneler')).replace(/\.json$/i, '');
    const r = await dialog.showSaveDialog(adminWin, {
      title: trUi('Sahne Paketini Kaydet', 'Save Scene Pack'),
      defaultPath: base + fullBackup.SCENE_EXT,
      filters: [{ name: trUi('Sahne Paketi', 'Scene Pack'), extensions: [fullBackup.SCENE_EXT.slice(1)] }],
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    const res = await fullBackup.writeBackup(r.filePath, src);
    return Object.assign({ ok: true }, res);
  } catch (err) {
    return { ok: false, error: String(err && err.message || err).slice(0, 160) };
  } finally {
    backupBusy = false;
  }
});
/* Paketin dosyalarını kitaplıklara açar; yolları bu makineye eşlenmiş sahneler döner. */
ipcMain.handle('scene-pack:restore', async (e, token) => {
  const file = scenePacksOpened.get(String(token || ''));
  if (!file) return { ok: false, error: 'NO_FILE' };
  if (red.isolated) return { ok: false, error: 'REDUNDANCY_ROLE' };
  if (backupBusy) return { ok: false, error: 'BUSY' };
  backupBusy = true;
  try {
    const res = await fullBackup.restore(file, Object.assign(backupTarget(), { type: fullBackup.SCENE_TYPE }));
    scenePacksOpened.delete(String(token));
    if (res.counts.fonts) broadcastFonts();
    return { ok: true, scenes: res.settings.scenes || [], counts: res.counts };
  } catch (err) {
    return { ok: false, error: (err && err.code) || String(err && err.message || err).slice(0, 160) };
  } finally {
    backupBusy = false;
  }
});

// Arşivin açılacağı yerler: tam yedek ve sahne paketi aynı kitaplıklara yazar
function backupTarget() {
  const lib = (l, extra) => Object.assign({ invalidateCache: l.invalidateCache }, extra);
  return {
    savePresets: async (list) => {
      const saved = await presetsStore.saveManyAsync(list);
      broadcastPresetDelta(saved, []);
      return saved;
    },
    libraries: {
      logos: { dir: logoLibDir(), lib: lib(logoLibrary, { isFile: logoLibrary.isFile }) },
      media: { dir: mediaLibDir(), lib: lib(mediaLibrary, { isFile: mediaLibrary.isFile }) },
      lyrics: { dir: lyricsLibDir(), lib: lib(lyricsLibrary, { isFile: lyricsLibrary.isLyricFile }) },
      fonts: { dir: fontLibDir(), lib: lib(fontLibrary, { isFile: fontLibrary.isFile }) },
    },
    textureDir: managedTextureDir(),
    restoredMediaDir: path.join(app.getPath('userData'), 'restored-media'),
    caseInsensitive: process.platform === 'win32',
  };
}
ipcMain.handle('backup:restore', async (e, token) => {
  const file = backupOpened.get(String(token || ''));
  if (!file) return { ok: false, error: 'NO_FILE' };
  // Yedek rolünde ayarlar birincilin gösterisiyle karışırdı
  if (red.isolated) return { ok: false, error: 'REDUNDANCY_ROLE' };
  if (backupBusy) return { ok: false, error: 'BUSY' };
  backupBusy = true;
  try {
    const res = await fullBackup.restore(file, backupTarget(), backupProgress);
    backupOpened.delete(String(token));
    publishLyricsLib();
    if (res.counts && res.counts.fonts) broadcastFonts();
    return { ok: true, settings: res.settings, counts: res.counts, summary: res.summary };
  } catch (err) {
    return { ok: false, error: (err && err.code) || String(err && err.message || err).slice(0, 160) };
  } finally {
    backupBusy = false;
  }
});

// ----------------------------------------------------------------------------
// Medya katmanı: video dosyası seçimi
// ----------------------------------------------------------------------------
ipcMain.handle('media:pick-video', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Video Dosyası Seç', 'Choose Video File'),
    properties: ['openFile'],
    filters: [
      { name: trUi('Video Dosyaları', 'Video Files'), extensions: ['mp4', 'webm', 'mkv', 'mov', 'avi', 'm4v'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  return {
    path: r.filePaths[0],
    url: mediaUrl.toMediaUrl(r.filePaths[0]),
    name: path.basename(r.filePaths[0]),
  };
});

/* Ekran kaynağı: pencere ve ekran listesi. Web katmanı bu yolu kullanamaz;
   onun oturumu ekran paylaşımını boş yanıtla reddeder (web-layer-guard). */
ipcMain.handle('media:screen-sources', async () => {
  const sup = screenCapture.support({
    platform: process.platform,
    display: process.env.DISPLAY,
    session: process.env.XDG_SESSION_TYPE,
    wayland: process.env.WAYLAND_DISPLAY,
  });
  if (!sup.ok) return { ok: false, reason: sup.reason || 'platform' };
  try {
    const list = await require('electron').desktopCapturer.getSources({
      types: ['screen', 'window'],
      thumbnailSize: { width: 0, height: 0 },
    });
    const sources = [];
    for (const s of list || []) {
      if (!s || s.id == null) continue;
      sources.push({ id: String(s.id), name: s.name == null ? '' : String(s.name) });
    }
    return { ok: true, sources };
  } catch {
    return { ok: false, reason: 'permission' };
  }
});

// Kamera listesi renderer'dan gelir (enumerateDevices)
ipcMain.on('report-video-devices', (e, devices) => notifyAdmin('video-devices', devices));

// ----------------------------------------------------------------------------
// Video Dışa Aktarma (MP3/ses -> kayıpsız video)
// Ekran/ses KAYDI yok: gizli bir render penceresi her kareyi offline ve birebir
// çizer, ham RGBA kareleri buraya akıtır; ffmpeg görsel-kayıpsız H.264 MP4'e kodlar
// ve kaynak sesi olduğu gibi (yeniden kodlamadan) videoya gömer.
// ----------------------------------------------------------------------------
let exportWin = null;
let ffmpegProc = null;
/* Hazırlanan iş: ses karıştırılırken, kodlayıcı yoklanırken ve video ara kopyaları yapılırken
   dolu. exportState ancak ffmpeg açılınca kuruluyor; iptal ve "tek iş" kuralı o arada
   yalnız ona baktığı için boşa düşüyordu. */
let exportPrep = null; // { cancel }
let exportPrepProc = null;
const exportBusy = () => !!(exportState || exportPrep);
function cancelExportPrep() {
  if (!exportPrep) return;
  exportPrep.cancel = true;
  timelineAudio.abort();
  if (exportPrepProc) { try { exportPrepProc.kill(); } catch { /* kapandı */ } }
}
let exportState = null; // { outputPath, ffErr } — aktifken dolu, biter bitmez null
let lastExportProfile = null; // son ölçümlü işin aşama süreleri (#531)
const exportDoneWaiters = []; // finalizeExport sonucu bekleyenler (kuyruk)

/* DIŞA AKTARMA KUYRUĞU (#526).

   "Bir sahne on şarkıya", "bir şarkı üç çözünürlükte": işler sırayla,
   biri hata verse de sonraki koşuyor. Her iş eklendiği anın sahne
   yapılandırmasını taşıyor. Kuyruk bellekte; uygulama kapanınca biter.
   Panel her değişikliği `export-queue` ile görüyor. */
const exportQueue = { items: [], running: false, stopping: false, seq: 0 };
const QUEUE_MAX = 200;

function queueState() {
  return {
    running: exportQueue.running,
    items: exportQueue.items.map((it) => ({
      id: it.id, name: path.basename(it.outputPath), outputPath: it.outputPath,
      audioName: it.audioPath ? path.basename(it.audioPath) : trUi('Zaman çizelgesi sesi', 'Timeline audio'),
      audioFrom: it.opts.audioFrom === 'timeline' || it.opts.audioFrom === 'none' ? it.opts.audioFrom : 'file',
      format: it.opts.format, resolution: it.opts.resolution, fps: it.opts.fps,
      status: it.status, message: it.message || '', output: it.output || '',
    })),
  };
}
function queueNotify() { notifyAdmin('export-queue', queueState()); }

/* Aynı adlı çıktı kuyrukta ya da diskte varsa "(2)" eklenir: on şarkı aynı
   klasöre giderken biri ötekinin üstüne yazmasın. */
function queueUniquePath(p, self) {
  const taken = (q) => fs.existsSync(q) || exportQueue.items.some((it) => it !== self && it.status !== 'done' && it.outputPath === q);
  if (!taken(p)) return p;
  const ext = path.extname(p);
  const stem = p.slice(0, p.length - ext.length);
  for (let n = 2; n < 1000; n++) {
    const q = stem + ' (' + n + ')' + ext;
    if (!taken(q)) return q;
  }
  return p;
}

function queueAdd(list) {
  const added = [];
  for (const raw of Array.isArray(list) ? list : []) {
    if (exportQueue.items.length >= QUEUE_MAX) break;
    const r = raw || {};
    const opts = Object.assign({}, r.opts || {});
    const fmt = exportFormats.format(opts.format || exportFormats.DEFAULT_FORMAT);
    /* Ses kararı işle birlikte saklanır (#1172): 'timeline' işi dosya yolu
       taşımaz, kendi dondurulmuş çizelgesinin sesini karıştırır. */
    const want = r.audioFrom || opts.audioFrom;
    const fromTimeline = want === 'timeline' || want === 'none';
    opts.audioFrom = fromTimeline ? want : 'file';
    if (!fmt || (!fromTimeline && (typeof r.audioPath !== 'string' || !path.isAbsolute(r.audioPath)))) continue;
    if (typeof r.outputPath !== 'string' || require('../shared/mcp').badOutPath(r.outputPath, [fmt.ext])) continue;
    const item = {
      id: 'q' + (++exportQueue.seq),
      audioPath: fromTimeline ? null : r.audioPath,
      outputPath: queueUniquePath(r.outputPath),
      opts,
      // Sahne o anki hâliyle donduruluyor
      cfg: JSON.parse(JSON.stringify(currentConfig || {})),
      status: 'waiting',
    };
    exportQueue.items.push(item);
    added.push(item.id);
  }
  queueNotify();
  return { ok: true, added };
}

async function queueRun() {
  if (exportQueue.running) return { ok: false, error: 'running' };
  exportQueue.running = true;
  exportQueue.stopping = false;
  queueNotify();
  try {
    for (;;) {
      if (exportQueue.stopping) break;
      const item = exportQueue.items.find((it) => it.status === 'waiting');
      if (!item) break;
      // Elle başlatılmış bir iş sürüyorsa bitmesini bekle
      while (exportBusy()) await new Promise((r) => setTimeout(r, 300));
      item.status = 'running';
      item.message = '';
      queueNotify();
      let resolveDone = null;
      const done = new Promise((resolve) => { resolveDone = resolve; exportDoneWaiters.push(resolve); });
      let res;
      try {
        res = await startExportJob(Object.assign({}, item.opts, { audioPath: item.audioPath, outputPath: item.outputPath }), null, { cfg: item.cfg });
      } catch (err) {
        res = { ok: false, error: (err && err.message) || String(err) };
      }
      if (!res || !res.ok) {
        // Başlamadı: bekleyeni geri al, sonraki işe geç
        const i = exportDoneWaiters.indexOf(resolveDone);
        if (i >= 0) exportDoneWaiters.splice(i, 1);
        item.status = res && res.cancelled ? 'cancelled' : 'error';
        item.message = res && res.cancelled ? '' : (res && res.error) || 'error';
        queueNotify();
        continue;
      }
      const out = await done;
      item.status = out.status === 'done' ? 'done' : (out.status === 'cancelled' ? 'cancelled' : 'error');
      item.message = out.message || '';
      item.output = out.output || '';
      queueNotify();
    }
  } finally {
    exportQueue.running = false;
    exportQueue.stopping = false;
    // Durdurulan kuyrukta koşan iş iptal edildi; kalanlar bekliyor
    queueNotify();
  }
  return { ok: true };
}

function queueStop() {
  if (!exportQueue.running) return { ok: true };
  exportQueue.stopping = true;
  if (exportState) exportState.cancel = true;
  cancelExportPrep();
  queueNotify();
  return { ok: true };
}

function queueRemove(id) {
  const i = exportQueue.items.findIndex((it) => it.id === id && it.status !== 'running');
  if (i >= 0) exportQueue.items.splice(i, 1);
  queueNotify();
  return { ok: i >= 0 };
}

function queueClearFinished() {
  exportQueue.items = exportQueue.items.filter((it) => it.status === 'waiting' || it.status === 'running');
  queueNotify();
  return { ok: true };
}

/* Bitmemiş ya da hatalı işi yeniden sıraya al. */
function queueRetry(id) {
  const it = exportQueue.items.find((x) => x.id === id);
  if (it && it.status !== 'running' && it.status !== 'waiting') {
    it.status = 'waiting';
    it.message = '';
    it.outputPath = queueUniquePath(it.outputPath, it); // kendi adı dolu sayılmasın
  }
  queueNotify();
  return { ok: !!it };
}

/* Yarım kalan dışa aktarım dosyaları. ffmpeg öldürülünce Windows dosya
   tutamacını hemen bırakmayabilir; silme süreç kapanınca, gerekirse birkaç
   kez denenir. Uygulama bu arada kapanıyorsa will-quit kalanları kısa bir
   süre bekleyerek siler: eskiden tek bir 200 ms'lik zamanlayıcı vardı,
   süreç ondan önce bitiyor ve oynatılamayan yarım MP4 kalıyordu (#695). */
const pendingPartials = new Set();
function dropPartial(file) {
  try {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    pendingPartials.delete(file);
    return true;
  } catch {
    return false; // tutamaç henüz açık
  }
}
function removePartial(file, proc) {
  if (!file) return;
  pendingPartials.add(file);
  let tries = 0;
  const retry = () => {
    if (!pendingPartials.has(file) || dropPartial(file) || ++tries >= 10) return;
    setTimeout(retry, 200);
  };
  if (proc && proc.exitCode == null && proc.signalCode == null) proc.once('close', () => setTimeout(retry, 50));
  setTimeout(retry, 200);
}
/* Yarım kare dizisi: klasörü bu iş açtı, içindekiler yalnız bu işin
   kareleri. ffmpeg kapanınca bütünüyle kaldırılır. */
function removePartialDir(dir, proc) {
  const drop = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* tutamaç açık */ } };
  if (proc && proc.exitCode == null && proc.signalCode == null) proc.once('close', () => setTimeout(drop, 50));
  else setTimeout(drop, 50);
}
/* Segment yazıcısının 001.mp4, 002.mp4… dosyalarına işaretçi adı verir
   (#527). Sayı tutmazsa iş hata sayılıyor: eksik bölüm sessizce geçmesin. */
function nameChapters(dir, names, ext) {
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => /^\d{3}\./.test(f)).sort();
  } catch (err) {
    return { ok: false, error: err.message };
  }
  if (files.length !== names.length) {
    return { ok: false, error: trUi('Bölüm sayısı tutmuyor: ', 'Chapter count does not match: ') + files.length + ' / ' + names.length };
  }
  const word = trUi('Bölüm', 'Chapter');
  try {
    files.forEach((f, i) => fs.renameSync(path.join(dir, f), path.join(dir, exportFormats.chapterFileName(i, names[i], ext, word))));
  } catch (err) {
    return { ok: false, error: err.message };
  }
  return { ok: true };
}

/* Geçici çıktıyı asıl adına taşır. Dosyada hedef varsa üstüne yazılır
   (kaydetme penceresi bunu zaten sordu); kare dizisinde klasör adı
   doluysa yanına numaralı yenisi seçilir. Windows tutamacı hemen
   bırakmayabildiği için birkaç kez denenir. */
function promotePartial(partial, workDir, finalPath) {
  let dest = finalPath;
  if (workDir) {
    const base = finalPath;
    for (let n = 2; fs.existsSync(dest) && n < 1000; n++) dest = base + ' (' + n + ')';
  }
  const src = workDir || partial;
  let last = null;
  const nap = new Int32Array(new SharedArrayBuffer(4));
  for (let i = 0; i < 10; i++) {
    try {
      fs.renameSync(src, dest);
      return { ok: true, path: dest };
    } catch (err) {
      last = err;
      Atomics.wait(nap, 0, 0, 100);
    }
  }
  return { ok: false, error: (last && last.message) || 'rename' };
}
function flushPartialsSync(budgetMs) {
  const end = Date.now() + budgetMs;
  const nap = new Int32Array(new SharedArrayBuffer(4));
  while (pendingPartials.size && Date.now() < end) {
    for (const f of Array.from(pendingPartials)) dropPartial(f);
    if (pendingPartials.size) Atomics.wait(nap, 0, 0, 50);
  }
}

/* Ses dosyasının süresi, saniye (ffmpeg dökümündeki "Duration:"). Ölçülemezse 0. */
function audioDurationSec(ff, file) {
  return new Promise((resolve) => {
    let err = '';
    let p;
    try { p = spawn(ff, ['-hide_banner', '-i', file], { windowsHide: true }); } catch { return resolve(0); }
    p.stderr.on('data', (d) => { err += d.toString(); });
    p.on('error', () => resolve(0));
    p.on('close', () => {
      const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      resolve(m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0);
    });
  });
}

// Paketlenmiş ffmpeg (ffmpeg-static); yoksa sistem PATH'indeki "ffmpeg".
function resolveFfmpeg() {
  try {
    let p = require('ffmpeg-static');
    if (p) {
      p = p.replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
      if (fs.existsSync(p)) return p;
    }
  } catch {}
  return 'ffmpeg';
}

const exportFormats = require('../shared/export-formats.js');
const { leanPresets } = require('../shared/preset-lean.js');

/* Bu makinede hangi kodlayıcılar GERÇEKTEN çalışıyor (#521)?

   Listede olmak yetmez: NVENC, AMF ve QSV sürücü ve GPU ister, ffmpeg-static
   de her işletim sisteminde farklı bir ikili getirir. Her kodlayıcı, gerçek
   işin argümanlarının AYNISIYLA kısa bir deneme kodlamasından geçiyor
   (export-formats.js `probeArgs`); geçemeyen sunulmuyor. Sonuç önbellekte. */
let _encCache = null;
let _encRoutes = {};
/* Sistem ffmpeg'i (#904). AppImage kendi kitaplıklarını LD_LIBRARY_PATH'e koyuyor;
   sistem ikilisi onları görürse yüklenemiyor. */
const SYSTEM_FFMPEG = 'ffmpeg';
function encoderEnv(bin) {
  if (bin !== SYSTEM_FFMPEG || !process.env.APPIMAGE) return process.env;
  const env = Object.assign({}, process.env);
  delete env.LD_LIBRARY_PATH;
  delete env.LD_PRELOAD;
  return env;
}
function probeOne(bin, args) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; resolve(v); };
    let p;
    try {
      p = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'ignore'], env: encoderEnv(bin) });
    } catch {
      return finish(false);
    }
    p.on('error', () => finish(false));
    p.on('exit', (code) => finish(code === 0));
    setTimeout(() => { try { p.kill(); } catch {} finish(false); }, 15000);
  });
}
/* GPU'da renk çevirme WebGL2 istiyor. Yoksa (kara liste, sürücü) kare RGBA gidiyor,
   çevirmeyi ffmpeg yapıyor: daha yavaş ama aynı sonuç. Eskiden iş "GPU renk
   dönüştürücüsü kurulamadı" diye tamamen düşüyordu. Chromium'un durum bildirimine
   bakılmıyor: WSL'de ölçüldü, bağlam alınamazken "yok" demiyor. Bağlam isteniyor. */
let _webgl2 = null;
function hasWebgl2() {
  if (_webgl2) return _webgl2;
  if (!adminWin || adminWin.isDestroyed()) return Promise.resolve(true);
  _webgl2 = adminWin.webContents.executeJavaScript(`(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  })()`).catch(() => true);
  return _webgl2;
}

// Bir ikilide derlenmiş kodlayıcı adları; yoklanamazsa null (elemeden denenir)
function encoderNames(bin) {
  return new Promise((resolve) => {
    let out = '';
    let p;
    try {
      p = spawn(bin, ['-hide_banner', '-encoders'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: encoderEnv(bin) });
    } catch {
      return resolve(null);
    }
    const stop = setTimeout(() => { try { p.kill(); } catch {} resolve(null); }, 5000);
    p.stdout.on('data', (d) => { out += d; });
    p.on('error', () => { clearTimeout(stop); resolve([]); });
    p.on('exit', (code) => {
      clearTimeout(stop);
      resolve(code === 0 ? out.split('\n').map((l) => l.trim().split(/\s+/)[1]).filter(Boolean) : []);
    });
  });
}
function renderNodes() {
  try {
    return fs.readdirSync('/dev/dri').filter((n) => /^renderD\d+$/.test(n)).sort().map((n) => '/dev/dri/' + n);
  } catch {
    return [];
  }
}
/* Kodlayıcılar ve 10 bit denemeleri ("hevc_nvenc@10"); karar encoder-probe.js'te */
function probeEncoders() {
  if (_encCache) return _encCache;
  const bundled = resolveFfmpeg();
  _encCache = require('./encoder-probe.js').probeEncoders({
    platform: process.platform,
    bins: bundled === SYSTEM_FFMPEG ? [bundled] : [bundled, SYSTEM_FFMPEG],
    keys: exportFormats.probeKeys(),
    renderNodes: process.platform === 'linux' ? renderNodes() : [],
    run: probeOne,
    list: encoderNames,
  }).then((r) => {
    _encRoutes = r.routes;
    return r.map;
  });
  return _encCache;
}
// Eski sorgu: H.264 için çalışan bir GPU kodlayıcısı var mı
async function detectGpuEncoder() {
  const ok = await probeEncoders();
  return exportFormats.encodersFor(exportFormats.format('mp4-h264'))
    .some((e) => exportFormats.ENCODERS[e].gpu && ok[e]);
}

/* Panelin ve MCP'nin göreceği biçim listesi: her biçim, bu makinede
   kullanılabilir mi ve hangi kodlayıcılarla. */
async function exportCapabilities() {
  const ok = await probeEncoders();
  return {
    formats: exportFormats.FORMATS.map((f) => ({
      id: f.id, ext: f.ext, kind: f.kind, alpha: f.alpha, audio: !!f.audio, fpsMax: f.fpsMax || 0,
      label: f.label,
      available: exportFormats.available(f, (e) => ok[e]),
      gpuCapable: exportFormats.encodersFor(f).some((e) => exportFormats.ENCODERS[e].gpu),
      encoders: exportFormats.encodersFor(f).filter((e) => ok[exportFormats.probeKey(f, e)])
        .map((e) => ({ id: e, gpu: exportFormats.ENCODERS[e].gpu, label: exportFormats.ENCODERS[e].label })),
    })),
  };
}

ipcMain.handle('export:gpu-available', () => detectGpuEncoder());
ipcMain.handle('export:capabilities', () => exportCapabilities());

ipcMain.handle('export:pick-audio', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Ses Dosyası Seç', 'Choose Audio File'),
    properties: ['openFile'],
    filters: [
      { name: trUi('Ses Dosyaları', 'Audio Files'), extensions: ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  return r.filePaths[0];
});

/* Zaman çizelgesi sesi (#1171). Seçilen dosyalar sv-media ile sunulabilir
   (taslakta henüz kayıtlı yapılandırmada olmasalar da). Süre ffmpeg'den. */
const timelineAudio = require('./timeline-audio-main');
const timelineAudioPicked = new Set();
ipcMain.handle('timeline-audio:pick', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Ses Ekle', 'Add Audio'),
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: trUi('Ses Dosyaları', 'Audio Files'), extensions: require('../shared/timeline-audio.js').EXTS }],
  });
  if (r.canceled || !r.filePaths.length) return [];
  const ff = resolveFfmpeg();
  const out = [];
  for (const f of r.filePaths) {
    const dur = await audioDurationSec(ff, f);
    // Çözülemeyen ya da desteklenmeyen dosya çizelgeye girmez
    if (!(dur > 0)) { out.push({ path: f, name: path.basename(f), error: true }); continue; }
    timelineAudioPicked.add(path.resolve(f));
    out.push({ path: f, url: mediaUrl.toMediaUrl(f), name: path.basename(f), dur });
  }
  return out;
});
/* Ses klibi etiketleri (başlık, sanatçı, kapak); dosya başına bir kez.
   Kapak telefona sığsın diye JPEG ve en çok ~180 KB. Büyük PNG ilk iletide
   düşüyor, telefonda kapak bir daha gelmiyordu. */
const timelineTagCache = new Map();
let artShrinkCache = { src: '', out: '' };
function shrinkDataArt(art) {
  if (typeof art !== 'string' || !art.startsWith('data:image/')) return '';
  if (artShrinkCache.src === art) return artShrinkCache.out;
  const fixed = retagArt(art);
  const cap = 96 * 1024;
  let out = '';
  if (fixed.length <= cap && /^data:image\/(jpeg|png|webp|gif);base64,/i.test(fixed)) out = fixed;
  else {
    for (const edge of [512, 384, 256, 160]) {
      for (const q of [82, 60, 42]) {
        const small = jpegArt(fixed, edge, q);
        if (small && small.length <= cap) { out = small; break; }
      }
      if (out) break;
    }
  }
  artShrinkCache = { src: art, out };
  return out;
}
function timelineCoverJpeg(raw) {
  return new Promise((resolve) => {
    const ff = resolveFfmpeg();
    if (!ff) { resolve(''); return; }
    const chunks = [];
    let size = 0;
    let proc;
    const done = (art) => { clearTimeout(timer); resolve(art || ''); };
    const timer = setTimeout(() => { try { if (proc) proc.kill(); } catch { /* yok */ } done(''); }, 8000);
    try {
      proc = spawn(ff, [
        '-hide_banner', '-loglevel', 'error', '-i', raw,
        '-map', '0:v:0', '-vf', 'scale=512:512:force_original_aspect_ratio=decrease',
        '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '6', 'pipe:1',
      ], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { done(''); return; }
    proc.on('error', () => done(''));
    if (proc.stdout) proc.stdout.on('data', (d) => { size += d.length; if (size <= 180000) chunks.push(Buffer.from(d)); });
    proc.on('close', () => {
      if (!chunks.length || size > 180000) { done(''); return; }
      const buf = Buffer.concat(chunks);
      done(buf.length > 32 ? 'data:image/jpeg;base64,' + buf.toString('base64') : '');
    });
  });
}
function timelineAudioTags(raw) {
  const key = path.resolve(raw);
  if (!timelineTagCache.has(key)) {
    const p = require('../shared/audio-tags.js').readAudioTags(resolveFfmpeg(), raw, path.basename(raw, path.extname(raw)))
      .catch(() => ({ title: path.basename(raw, path.extname(raw)), artist: '', album: '', artwork: '' }))
      .then(async (tag) => {
        const t = tag || { title: path.basename(raw, path.extname(raw)), artist: '', album: '', artwork: '' };
        let art = shrinkDataArt(t.artwork);
        if (!art) art = await timelineCoverJpeg(raw);
        t.artwork = art || '';
        return t;
      });
    if (timelineTagCache.size > 64) timelineTagCache.delete(timelineTagCache.keys().next().value);
    timelineTagCache.set(key, p);
  }
  return timelineTagCache.get(key);
}
function publishNowPlaying(st) {
  sendToVisualizers('now-playing', st);
  notifyAdmin('now-playing', st);
  if (typeof streamServer.broadcastNowPlaying === 'function') streamServer.broadcastNowPlaying(st);
}
/* Panel çalan klibi bildirir (yalnız değişince); null: çizelge sesi durdu,
   kart yeniden sistemin/köprünün parçasına döner. */
let timelineNowSeq = 0;
ipcMain.on('timeline-audio:now', async (e, info) => {
  const seq = ++timelineNowSeq;
  const raw = info && info.src ? mediaUrl.fromMediaUrl(String(info.src)) : '';
  if (!raw || !(timelineAudioPicked.has(path.resolve(raw)) || isConfiguredMedia(currentConfig, raw, mediaUrl))) {
    if (timelineNow) { timelineNow = null; publishNowPlaying(shownNowPlaying()); linkSongPush(); }
    return;
  }
  const tag = await timelineAudioTags(raw);
  if (seq !== timelineNowSeq) return;
  const now = Date.now();
  const A = require('../shared/timeline-audio.js');
  timelineNow = Object.assign({}, A.nowPlayingAt([{ clips: [Object.assign({}, info.clip || {}, { src: info.src })] }], Number(info.t) || 0, () => tag, { playing: info.playing !== false, now }) || {},
    { has: true, app: 'Timeline' });
  if (!timelineNow.title) timelineNow = null;
  publishNowPlaying(shownNowPlaying());
  /* Sözden önce de gitsin: kapak ilk parça iletisinde olsun. */
  linkSongPush();
  // Söz katmanı da bu klibi izler (#1213)
  if (timelineNow) lookupTimelineLyrics(raw, timelineNow, tag);
});

/* Video klibinde ses akışı var mı (#1175): denetçi "bu videoda ses yok" der, karışım
   sessiz videoyu atlar (ffmpeg [n:a] bulamayınca bütün dışa aktarma düşerdi). */
/* Video klibinin film şeridi (#1174): yalnız yapılandırmadaki (çizelgedeki) video. */
ipcMain.handle('timeline-video:strip', async (e, src) => {
  const raw = mediaUrl.fromMediaUrl(String(src || ''));
  if (!raw || !isConfiguredMedia(currentConfig, raw, mediaUrl)) return null;
  return require('./video-strip').strip(resolveFfmpeg(), raw);
});
ipcMain.handle('timeline-audio:has-audio', async (e, src) => {
  const raw = mediaUrl.fromMediaUrl(String(src || ''));
  if (!raw || !isConfiguredMedia(currentConfig, raw, mediaUrl)) return null;
  return timelineAudio.hasAudioStream(resolveFfmpeg(), raw);
});
ipcMain.handle('timeline-audio:peaks', async (e, src) => {
  const raw = mediaUrl.fromMediaUrl(String(src || ''));
  if (!raw || !(timelineAudioPicked.has(path.resolve(raw)) || isConfiguredMedia(currentConfig, raw, mediaUrl))) return null;
  const p = await timelineAudio.peaks(resolveFfmpeg(), raw);
  return p ? { rate: p.rate, dur: p.dur, data: p.data } : null;
});

ipcMain.handle('timeline-audio:tempo', async (e, src) => {
  const raw = mediaUrl.fromMediaUrl(String(src || ''));
  if (!raw || !(timelineAudioPicked.has(path.resolve(raw)) || isConfiguredMedia(currentConfig, raw, mediaUrl))) return null;
  return timelineAudio.tempo(resolveFfmpeg(), raw);
});

ipcMain.handle('export:pick-output', async (e, defaultName, formatId) => {
  const fmt = exportFormats.format(formatId) || exportFormats.format(exportFormats.DEFAULT_FORMAT);
  const seq = fmt.kind === 'sequence';
  const r = await dialog.showSaveDialog(adminWin, {
    /* Kare dizisinde seçilen ad bir KLASÖRÜN adı olur: kareler yanına,
       o adla açılan klasöre yazılır (ad_000001.png …). */
    title: seq ? trUi('Kare Dizisini Kaydet', 'Save Frame Sequence') : trUi('Videoyu Kaydet', 'Save Video'),
    defaultPath: defaultName || ('gorsellestirme.' + fmt.ext),
    filters: [{ name: fmt.label[appLocale() === 'tr' ? 0 : 1], extensions: [fmt.ext] }],
  });
  if (r.canceled || !r.filePath) return null;
  return r.filePath;
});

/* Dışa aktarma işini başlatır. IPC işleyicisinden ayrı bir fonksiyon olmasının
   sebebi, öz testin (--smoke-export) aynı yolu bir pencere olmadan
   çağırabilmesi: dışa aktarıcı ayrı bir pencere ve ayrı bir preload kullandığı
   için orada bozulan bir şey başka hiçbir testte görünmez. */
/* `bench` yalnız ölçüm sürücüsünden (--bench-export) gelir: aşama süreleri,
   kare özeti, ham kare dökümü ve karşılaştırma için RGBA yolu. Panel ve MCP
   yalnız `opts` verebiliyor; dosya yazan `dumpRaw` gibi bir seçeneğin oradan
   açılamaması için ikisi ayrı parametre. */
// Son dışa aktarma işinin yapılandırması: sv-media o işin videolarını da sunar
let exportMediaCfg = null;
let exportMediaPaths = new Set();
// Süren video dışa aktarımının yapılandırması: dış kaynakları da açılır
let exportSourceCfg = null;
/* Dışa aktarımda video katmanının ara kopyaları (#539, export-media.js):
   her karesi anahtar kare, kare başı sarma ucuz. İş bitince silinir. */
const exportMedia = require('./export-media');
const exportMediaTemp = { dir: null, paths: new Set() };

function runFfmpegCapture(ff, args) {
  return new Promise((resolve) => {
    let err = '';
    let proc;
    try { proc = spawn(ff, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); }
    catch { return resolve({ code: -1, err: 'spawn failed' }); }
    if (exportPrep) exportPrepProc = proc; // uzun ara kopya iptalde beklenmesin
    const end = (code) => { if (exportPrepProc === proc) exportPrepProc = null; resolve({ code, err }); };
    proc.stderr.on('data', (d) => { if (err.length < 64000) err += d.toString(); });
    proc.on('error', () => end(-1));
    proc.on('close', end);
  });
}

/* Sahnedeki her video dosyası için ara kopya; { cfg değeri: kopyanın
   sv-media adresi }. Kopyalanamayan (yok, saydamlıklı, çevirme hatası)
   eşlemeye girmez, dışa aktarıcı özgün dosyayı kullanır. */
async function prepareExportMedia(ff, cfg, maxSec, w, h) {
  const files = exportMedia.jobMediaFiles(cfg);
  const map = {};
  if (!files.length) return map;
  cleanupExportMedia();
  let i = 0;
  for (const file of files) {
    if (exportPrep && exportPrep.cancel) return map;
    const raw = mediaUrl.fromMediaUrl(file);
    if (!raw || !fs.existsSync(raw)) continue;
    const probe = await runFfmpegCapture(ff, ['-hide_banner', '-i', raw]);
    if (exportMedia.hasAlpha(probe.err)) continue;
    if (!exportMediaTemp.dir) {
      try { exportMediaTemp.dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sv-export-media-')); }
      catch { return map; }
    }
    const out = exportMedia.tempName(exportMediaTemp.dir, i++);
    const res = await runFfmpegCapture(ff, exportMedia.transcodeArgs(raw, out, { maxSec: require('../shared/timeline-compose').exportEnabled(cfg) ? 0 : maxSec, width: w, height: h }));
    if (res.code === 0 && fs.existsSync(out) && fs.statSync(out).size > 0) {
      exportMediaTemp.paths.add(path.resolve(out));
      map[file] = mediaUrl.toMediaUrl(out);
    } else {
      console.warn('[export] video ara kopyası yapılamadı, özgün dosya kullanılacak: ' + (res.err || '').slice(-300));
    }
  }
  return map;
}

function cleanupExportMedia() {
  const dir = exportMediaTemp.dir;
  exportMediaTemp.dir = null;
  exportMediaTemp.paths.clear();
  // Kapanan pencerenin tuttuğu dosya birkaç yüz ms daha kilitli kalabiliyor: arka planda yeniden denenir
  if (dir) fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }, () => { /* hâlâ kilitli: işletim sistemi temizler */ });
}
async function exportTimelineTags(cfg) {
  const A = require('../shared/timeline-audio.js');
  const ats = cfg && cfg.export && cfg.export.includeTimeline === true && cfg.timeline ? cfg.timeline.audioTracks : null;
  if (!A.hasAudio(ats)) return null;
  const out = {};
  for (const t of A.audibleTracks(ats)) for (const c of t.clips) {
    if (!c.src || out[c.src]) continue;
    const raw = mediaUrl.fromMediaUrl(c.src);
    if (raw && fs.existsSync(raw)) out[c.src] = await timelineAudioTags(raw);
  }
  return out;
}

/* Zaman çizelgesi sesiyle dışa aktarma (#1172): karışım geçici bir WAV'a
   yazılır. İş başlamadan dönerse (hata, iptal) karışım burada silinir;
   başladıysa finalizeExport siler. Başka bir iş sürerken o işin karışımına
   dokunulmaz. */
async function startExportJob(opts, bench, extra) {
  if (exportBusy()) return { ok: false, error: trUi('Zaten bir dışa aktarma sürüyor.', 'An export is already running.') };
  const prep = { cancel: false };
  exportPrep = prep;
  let r;
  try { r = await startExportJobInner(opts, bench, extra); }
  catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
  finally { exportPrep = null; }
  if (prep.cancel && (!r || !r.ok)) r = { ok: false, cancelled: true, error: trUi('İptal edildi.', 'Cancelled.') };
  if ((!r || !r.ok) && !exportState) timelineAudio.cleanup();
  return r;
}

/* Dışa aktarılacak işin duyulur çizelge sesi (yoksa null). exportJobConfig
   seçilen çizelgenin sesini zaten işe taşıyor. */
function exportJobTimelineAudio(jobCfg) {
  const A = require('../shared/timeline-audio.js');
  // Ses şeritleri + video klip sesi (#1175)
  const ats = jobCfg && jobCfg.export && jobCfg.export.includeTimeline === true && jobCfg.timeline ? A.allTracks(jobCfg.timeline) : null;
  return A.hasAudio(ats) ? ats : null;
}

async function startExportJobInner(opts, bench, extra) {
  bench = bench || null;
  opts = opts || {};
  if (exportState) return { ok: false, error: trUi('Zaten bir dışa aktarma sürüyor.', 'An export is already running.') };
  /* Sahne yapılandırması: kuyruk işi eklendiği anın kopyasını taşıyor
     (#526); sonradan yapılan değişiklik sıradaki işleri değiştirmesin. */
  let jobCfg = (extra && extra.cfg) || currentConfig;
  /* İş kopyası: klip düzenleyicisinin geçici görünümü dışa aktarılmaz.
     Çizelge yalnız açıkça seçilmiş true ile dahil edilir. */
  try { jobCfg = require('../shared/timeline-compose').exportJobConfig(jobCfg, opts); }
  catch (e) {
    const messages = {
      EXPORT_TIMELINE_MISSING: trUi('Dışa aktarılacak çizelge bulunamadı; yeniden seçin.', 'The export timeline was not found; select it again.'),
      EXPORT_TIMELINE_PASSIVE: trUi('Seçilen çizelge pasif; dışa aktarmadan önce etkinleştirin.', 'The selected timeline is passive; enable it before exporting.'),
      EXPORT_TIMELINE_EMPTY: trUi('Seçilen çizelgede kullanılabilir görsel klip yok; çizelgeyi ve kaynakları denetleyin.', 'The selected timeline has no usable visual clips; check the timeline and its sources.'),
    };
    return { ok: false, error: messages[e.code] || String(e.message || e) };
  }
  /* Kuyruktaki sahnenin videosu o anki ayarda olmayabilir (#539):
     sv-media işleyicisi dışa aktarılan işin medyasını da sunar. */
  exportMediaCfg = jobCfg;
  exportMediaPaths = new Set(exportMedia.jobMediaFiles(jobCfg).map((f) => path.resolve(mediaUrl.fromMediaUrl(f))));
  /* Ses kaynağı (#1172): audioFrom 'file' | 'timeline'; verilmezse eski
     kural (audioPath varsa dosya), yoksa seçilen çizelgenin sesi. */
  const tlAudio = exportJobTimelineAudio(jobCfg);
  const tlIncluded = !!(jobCfg && jobCfg.export && jobCfg.export.includeTimeline === true);
  const audioSrc = require('../shared/timeline-audio.js').exportAudioSource({ audioFrom: opts.audioFrom, audioPath: opts.audioPath, timeline: !!tlAudio, included: tlIncluded });
  if (audioSrc.error === 'BAD_AUDIO_FROM') {
    return { ok: false, error: trUi('Geçersiz ses kaynağı: ', 'Invalid audio source: ') + String(opts.audioFrom) + ' (timeline, file)' };
  }
  if (audioSrc.error === 'NO_TIMELINE') {
    return { ok: false, error: trUi('Sessiz dışa aktarma için zaman çizelgesi dahil edilmeli.', 'A silent export needs the timeline to be included.') };
  }
  if (audioSrc.error === 'NO_TIMELINE_AUDIO') {
    return { ok: false, error: trUi('Dışa aktarılacak çizelgede ses klibi yok; bir ses dosyası seçin ya da çizelgeyi dahil edin.',
      'The export timeline has no audio clips; choose an audio file or include the timeline.') };
  }
  /* useTimelineAudio: dosya yerine geçici bir WAV (çizelge karışımı ya da
     çizelge sesi yoksa sessizlik); silent: o sessiz durum. */
  const silent = audioSrc.source === 'none';
  const useTimelineAudio = audioSrc.source === 'timeline' || silent;
  let audioPath = useTimelineAudio ? null : opts.audioPath;
  const outputPath = opts.outputPath;
  /* Yollar panelden ya da MCP'den gelir. ffmpeg -y ile üzerine yazar ve
     tcp:// ya da pipe: gibi adresleri de çıktı sayar: MCP'nin kuralı burada
     da geçerli, yerel, mutlak bir .mp4. */
  if (!useTimelineAudio && (typeof audioPath !== 'string' || !path.isAbsolute(audioPath) || !fs.existsSync(audioPath))) {
    return { ok: false, error: trUi('Ses dosyası bulunamadı.', 'Audio file not found.') };
  }
  if (!outputPath) return { ok: false, error: trUi('Çıktı yolu seçilmedi.', 'No output path was chosen.') };
  const fmt = exportFormats.format(opts.format || exportFormats.DEFAULT_FORMAT);
  if (!fmt) return { ok: false, error: trUi('Bilinmeyen biçim: ', 'Unknown format: ') + opts.format };
  const outBad = require('../shared/mcp').badOutPath(outputPath, [fmt.ext]);
  if (outBad) return { ok: false, error: trUi('Çıktı yolu geçersiz: ', 'Invalid output path: ') + outBad };

  const res = exportFormats.RESOLUTIONS[opts.resolution] || exportFormats.RESOLUTIONS['1080p'];
  const w = res[0];
  const h = res[1];
  let fps = exportFormats.FPS.includes(Number(opts.fps)) ? Number(opts.fps) : 60;
  if (fmt.fpsMax && fps > fmt.fpsMax) fps = fmt.fpsMax;

  /* Kodlayıcı: GPU istendiyse bu makinede çalışan ilk GPU kodlayıcısı
     (NVIDIA, AMD, Intel sırasıyla), yoksa CPU. Deneme kodlamasını geçmemiş
     bir kodlayıcı hiç seçilmez. */
  const prep = exportPrep;
  const stopped = { ok: false, cancelled: true };
  const okMap = await probeEncoders();
  if (prep && prep.cancel) return stopped;
  // Bölümleme zorunlu anahtar kare istiyor; AMF onu yok sayıyor (#527)
  const wantChapters = opts.chapters === true && fmt.kind === 'video';
  const encoderId = exportFormats.pickEncoder(fmt, opts.encoder === 'gpu' ? 'gpu' : 'cpu', (e) => okMap[e],
    { forcedKeys: wantChapters });
  if (!encoderId) {
    return { ok: false, error: trUi('Bu biçimin kodlayıcısı bu bilgisayarda çalışmıyor: ', 'No working encoder for this format on this computer: ') + fmt.id };
  }
  const encoder = exportFormats.ENCODERS[encoderId].gpu ? 'gpu' : 'cpu';
  const speed = exportFormats.SPEEDS.includes(opts.speed) ? opts.speed : 'balanced';
  const quality = exportFormats.QUALITIES.includes(opts.quality) ? opts.quality : 'visually-lossless';

  /* Kare dizisi: seçilen adla bir KLASÖR açılır, kareler içine yazılır
     (ad_000001.png …). Klasör zaten varsa yanına numaralı yenisi açılır;
     başka bir işin karelerinin üstüne yazılmaz. */
  let target = outputPath;
  /* Yarım dosya asıl yolda hiç olmuyor (#532): çıktı önce `.partial`
     adıyla yazılıyor, ffmpeg başarıyla kapanınca asıl adına taşınıyor.
     Kare dizisinde aynısı klasör için. */
  let seqDir = null;
  let workDir = null;
  if (fmt.kind === 'sequence') {
    const stem = path.basename(outputPath, path.extname(outputPath));
    const parent = path.dirname(outputPath);
    seqDir = path.join(parent, stem);
    for (let n = 2; fs.existsSync(seqDir) && n < 1000; n++) seqDir = path.join(parent, stem + ' (' + n + ')');
    workDir = seqDir + '.partial';
    for (let n = 2; fs.existsSync(workDir) && n < 1000; n++) workDir = seqDir + '.partial' + n;
    target = exportFormats.sequencePattern(workDir, stem, fmt.ext);
  } else {
    target = exportFormats.partialPath(outputPath);
  }

  const ff = resolveFfmpeg();
  /* Çizelge sesi: karışım, canlı çalmayla aynı karışım tanımından (sessiz/solo
     parçalar, geçişler, otomasyon, kısma dahil) geçici, kayıpsız bir WAV'a
     yazılır. Hem görüntü analizi hem videonun ses izi bu dosyadan. */
  if (useTimelineAudio) {
    let tlLen = 0;
    if (silent) {
      const TLm = require('../shared/timeline.js');
      try { tlLen = TLm.timelineLength(TLm.makeTimeline((jobCfg && jobCfg.timeline) || {})); } catch { tlLen = 0; }
    }
    const mix = silent
      ? await timelineAudio.silence(ff, tlLen)
      : await timelineAudio.mixdown(ff, tlAudio, { srcPath: (s) => mediaUrl.fromMediaUrl(String(s || '')), cancelled: () => !!(prep && prep.cancel) });
    if (prep && prep.cancel) return stopped;
    if (!mix.ok) {
      if (mix.error === 'missing') {
        const names = (mix.missing || []).map((f) => path.basename(String(f || '?'))).slice(0, 5).join(', ');
        return { ok: false, error: trUi('Çizelgedeki ses dosyası bulunamadı: ', 'A timeline audio file is missing: ') + names };
      }
      if (mix.error === 'disk') return { ok: false, error: trUi('Diskte yer yok; çizelge sesi karıştırılamadı.', 'Not enough disk space to mix the timeline audio.') };
      if (mix.error === 'empty') {
        return { ok: false, error: silent ? trUi('Zaman çizelgesi boş; süre ondan alınamaz.', 'The timeline is empty, so it cannot set the duration.')
          : trUi('Çizelgede duyulur ses klibi yok.', 'The timeline has no audible audio clips.') };
      }
      return { ok: false, error: trUi('Çizelge sesi karıştırılamadı: ', 'Could not mix the timeline audio: ') + mix.error };
    }
    audioPath = mix.file;
  }
  let audioBuf;
  try {
    audioBuf = fs.readFileSync(audioPath);
  } catch (err) {
    return { ok: false, error: trUi('Ses dosyası okunamadı: ', 'Could not read the audio file: ') + err.message };
  }

  let track = {
    title: path.basename(audioPath, path.extname(audioPath)),
    artist: '',
    album: '',
    artwork: '',
  };
  if (useTimelineAudio) {
    // Karışımın etiketi yok: başlık çizelgenin adı (Çalan Parça kare kare klipten)
    const tlName = jobCfg && jobCfg.timeline && typeof jobCfg.timeline.name === 'string' ? jobCfg.timeline.name.trim() : '';
    track.title = tlName || trUi('Zaman çizelgesi sesi', 'Timeline audio');
  } else {
    try {
      const read = await require('../shared/audio-tags.js').readAudioTags(ff, audioPath, track.title);
      if (read) track = read;
    } catch { /* etiket yoksa dosya adı yeter */ }
  }

  /* Süre (#523): sesin kendisi, sabit saniye, zaman çizelgesinin
     uzunluğu ya da N ölçü. Ses süresi ffmpeg'den ölçülüyor; video ve ses
     tam bu süre kadar yazılıyor (ses kısaysa sessizlikle doluyor). */
  const audioSec = await audioDurationSec(ff, audioPath);
  /* Otomatik söz (#937): yan dosya → gömülü → önbellek → sağlayıcı. Söz
     katmanı yoksa ya da özellik kapalıysa hiç bakılmaz; bulunamaması dışa
     aktarmayı durdurmaz. */
  let lyricsAuto = null;
  // Karışımın yan dosyası ve gömülü sözü olmaz: otomatik söz yalnız dosyada
  if (!useTimelineAudio && jobCfg && jobCfg.lyricsLookup && jobCfg.lyricsLookup.enabled === true && configUsesLyrics(jobCfg)) {
    try {
      const meta = { title: track.title, artist: track.artist, album: track.album, duration: audioSec || 0 };
      const res = await lyricsLookup.lookup({ audioPath, meta, tags: track, config: jobCfg.lyricsLookup, cacheDir: lyricsCacheDir() });
      lyricsAuto = autoLyricsItem(meta, res);
    } catch { lyricsAuto = null; }
  }
  // Söz metni parça bilgisiyle pencerelere taşınmasın
  if (track && track.lyrics != null) { track = Object.assign({}, track); delete track.lyrics; }
  const durSpec = opts.duration && typeof opts.duration === 'object' ? opts.duration : { mode: 'audio' };
  const TL = require('../shared/timeline.js');
  const tlCfg = (jobCfg && jobCfg.timeline) || {};
  let tempoMap = null;
  try {
    tempoMap = Number(durSpec.bpm) > 0
      ? TL.makeTempoMap([{ t: 0, bpm: Number(durSpec.bpm), beatsPerBar: Number(durSpec.beatsPerBar) > 0 ? Number(durSpec.beatsPerBar) : 4 }])
      : TL.makeTimeline(tlCfg).tempo;
  } catch { tempoMap = null; }
  const dur = exportFormats.resolveDuration(durSpec, {
    audioSec,
    timelineSec: (() => { try { return TL.timelineLength(TL.makeTimeline(tlCfg)); } catch { return 0; } })(),
    barsToSeconds: tempoMap ? (n) => TL.barsToSeconds(tempoMap, n + 1, 1) : null,
  });
  if (!dur.ok) {
    const msg = {
      TIMELINE_EMPTY: trUi('Zaman çizelgesi boş; süre ondan alınamaz.', 'The timeline is empty, so it cannot set the duration.'),
      BAD_BARS: trUi('Ölçü sayısı geçersiz.', 'The number of bars is not valid.'),
      NO_DURATION: trUi('Süre belirlenemedi.', 'The duration could not be determined.'),
    }[dur.code] || dur.code;
    return { ok: false, error: msg };
  }
  /* "Sesin süresi" seçiliyken eski kural geçerli (-shortest): ffmpeg'in
     ölçtüğü süreyle çözülen süre arasındaki küçük fark sesi kesmesin. */
  const durationSec = dur.mode === 'audio' ? 0 : dur.seconds;
  /* Kusursuz döngü (#840): L + X saniye çiziliyor, ffmpeg sonu başa bağlayıp
     tam L saniye yazıyor; ses eklenmiyor. Bölümlemeyle birlikte olmaz. */
  const loopSpec = opts.loop === true && !wantChapters ? { seconds: dur.seconds, cross: Number(opts.loopCrossfade) || 0.5 } : null;
  const loop = exportFormats.loopPlan(loopSpec, fps, fmt);
  const renderSec = loop ? loop.render : durationSec;
  /* Ses analizi yanına (JSON/CSV/MIDI): satır N, videonun N. karesi.
     Döngüde çıktı X. kareden başlayıp başa bağlandığı için satırlar
     videoyla örtüşmezdi; o yüzden döngüyle birlikte yok. */
  const wantAnalysis = opts.analysis === true && !loop;

  /* YouTube bölüm listesi (#837): işaretçilerden, videonun süresine göre.
     Metin şimdi hazırlanıyor, dosya iş başarıyla bitince yazılıyor. İşaretçi
     yoksa dosya da yok. Bölümlere ayrılan iş (#527) listeyi ayrıca istemeden de
     klasörüne alıyor: klasör işaretçilerden çıkıyor, liste de aynı işaretçilerin
     özeti; yalnız ayrı bir seçenekle yazılması "bölüm" seçilince dosyanın
     neden çıkmadığını soruyordu. */
  let chapterListText = '';
  if ((opts.chapterList === true || wantChapters) && fmt.kind === 'video') {
    let markers = [];
    try { markers = TL.makeTimeline(tlCfg).markers; } catch { markers = []; }
    if (markers.length) {
      chapterListText = exportFormats.youtubeChapters(markers, dur.seconds,
        { first: trUi('Başlangıç', 'Start'), chapter: trUi('Bölüm', 'Chapter') }).text + '\n';
    }
  }

  /* Bölümler (#527): TEK render, işaretçilerde zorunlu anahtar kare ve
     ffmpeg'in segment yazıcısıyla kesim. Her bölümü ayrı çizmek MilkDrop
     gibi geri beslemeli katmanları sınırda farklı başlatırdı. Dosyalar bir
     klasöre gidiyor ve işaretçinin adını alıyor; kare dizisindeki gibi önce
     `.partial` klasörüne. */
  let chapters = null;
  if (wantChapters) {
    let markers = [];
    try { markers = TL.makeTimeline(tlCfg).markers; } catch { markers = []; }
    chapters = exportFormats.chapterPlan(markers, dur.seconds, fps, trUi('Başlangıç', 'Start'));
    if (!chapters.cuts.length) {
      return { ok: false, error: trUi('Bölmek için zaman çizelgesinde bu süre içinde bir işaretçi yok.',
        'There is no timeline marker within this length to split at.') };
    }
    const stem = path.basename(outputPath, path.extname(outputPath));
    const parent = path.dirname(outputPath);
    seqDir = path.join(parent, stem);
    for (let n = 2; fs.existsSync(seqDir) && n < 1000; n++) seqDir = path.join(parent, stem + ' (' + n + ')');
    workDir = seqDir + '.partial';
    for (let n = 2; fs.existsSync(workDir) && n < 1000; n++) workDir = seqDir + '.partial' + n;
    target = workDir.replace(/%/g, '%%') + '/%03d.' + fmt.ext;
  }
  /* Sahne adı meta veriye (#528): panel gönderiyor; MCP vermezse etkin sahne. */
  let sceneName = typeof opts.sceneName === 'string' ? opts.sceneName.slice(0, 120) : '';
  if (!sceneName && jobCfg && jobCfg._activeSceneId && Array.isArray(jobCfg.scenes)) {
    const sc = jobCfg.scenes.find((x) => x && x.id === jobCfg._activeSceneId);
    if (sc && typeof sc.name === 'string') sceneName = sc.name.slice(0, 120);
  }
  const bpmMeta = Number(durSpec.bpm) > 0 ? Number(durSpec.bpm)
    : (tlCfg.enabled && tempoMap && tempoMap[0] ? tempoMap[0].bpm : 0);

  /* Kare GPU'da I420'ye çevrilsin mi (#531)? 4:2:0 biçimlerde ve boyut
     uygunsa evet. Ölçüm sürücüsü karşılaştırma için RGBA yolunu
     zorlayabiliyor (`bench.rgba`). */
  const pix = !(bench && bench.rgba) && exportFormats.takesYuv420(fmt, encoderId)
    && w % 4 === 0 && h % 2 === 0 && await hasWebgl2() ? 'yuv420p' : 'rgba';
  // Yoklamada geçen yolun aynısı: ikili ve çeşit (#904)
  const route = _encRoutes[exportFormats.probeKey(fmt, encoderId)] || {};
  const args = exportFormats.buildArgs({
    fmt, encoder: encoderId, variant: route.variant, w, h, fps, quality, speed, inputPix: pix,
    threads: Math.max(1, Math.min(8, require('os').cpus().length)),
    audioPath, audioExt: path.extname(audioPath), audioSec, output: target,
    durationSec: loop ? loop.frames / fps : durationSec, loop: loop ? loopSpec : null,
    chapters: chapters ? chapters.cuts : null,
    meta: { title: track.title, artist: track.artist, album: track.album, scene: sceneName, bpm: bpmMeta },
  });

  // Buradan sonrası tek solukta: iş kurulduktan sonra iptal exportState'ten geçer
  if (prep && prep.cancel) return stopped;
  if (workDir) {
    try {
      fs.mkdirSync(workDir, { recursive: true });
    } catch (err) {
      return { ok: false, error: trUi('Klasör açılamadı: ', 'Could not create the folder: ') + err.message };
    }
  }

  try {
    const encBin = route.bin || ff;
    ffmpegProc = spawn(encBin, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'], env: encoderEnv(encBin) });
  } catch (err) {
    return { ok: false, error: trUi('ffmpeg başlatılamadı: ', 'Could not start ffmpeg: ') + err.message };
  }

  exportState = {
    outputPath: seqDir || outputPath, seqDir, workDir, partial: workDir || target,
    format: fmt.id, encoderId, ffErr: '', encoder, finishAt: 0, cancel: false,
    chapterNames: chapters ? chapters.names : null, ext: fmt.ext, chapterListText,
    analysisData: null, startedAt: 0, total: 0, timelineMix: useTimelineAudio,
  };
  if (jobCfg !== currentConfig) {
    exportSourceCfg = jobCfg;
    syncLayerSources();
  }
  /* Ölçüm (#531): ana süreç tarafındaki yazma/bekleme süreleri ve kare
     özetleri. Özet, hızlandırmanın görüntüyü değiştirmediğini kanıtlamak
     için: aynı iş aynı kareleri vermeli. */
  if (bench) {
    exportState.prof = { t0: Date.now(), copyMs: 0, writeMs: 0, drainMs: 0, frames: 0, digest: require('crypto').createHash('sha1'),
      dump: bench.dumpRaw ? fs.createWriteStream(bench.dumpRaw) : null, pix };
  }
  notifyAdmin('export-progress', {
    phase: 'start', encoder,
    encoderLabel: exportFormats.ENCODERS[encoderId] ? exportFormats.ENCODERS[encoderId].label : '',
  });
  /* Every handler below is bound to THIS job. After a cancel the old
     ffmpeg's late 'exit'/'close' used to finalize the NEXT export (it
     checked the current exportState), destroying its render window. */
  const job = exportState;
  const proc = ffmpegProc;
  const isMine = () => exportState === job;
  proc.stderr.on('data', (d) => {
    if (!isMine()) return;
    exportState.ffErr += d.toString();
    if (exportState.ffErr.length > 8000) exportState.ffErr = exportState.ffErr.slice(-8000);
  });
  proc.stdin.on('error', () => {}); // iptal/kapanışta EPIPE'i yut
  proc.on('error', (err) => { if (isMine()) finalizeExport('error', trUi('ffmpeg hatası: ', 'ffmpeg error: ') + err.message); });
  const onFfClosed = (code) => {
    // Süre dolunca değil, süreç gerçekten kapanınca. null kod ikinci
    // olayın sayısal sonucunu bekler; erken 'tamam' arayüzü yanıltıyordu.
    if (!isMine() || code == null) return;
    if (code === 0) finalizeExport('done');
    else if (exportState.cancel) finalizeExport('cancelled');
    else finalizeExport('error', trUi('ffmpeg çıkış kodu ', 'ffmpeg exit code ') + code + '\n' + (exportState.ffErr || '').slice(-1200));
  };
  proc.on('exit', onFfClosed);
  proc.on('close', onFfClosed);

  /* Video katmanlarının ara kopyaları (#539). Süre sesin süresiyse ses
     dosyasınınki; bilinmiyorsa kaynak kısaltılmaz. */
  const mediaMap = await prepareExportMedia(ff, jobCfg, renderSec > 0 ? renderSec : (audioSec || 0), w, h);
  if (!isMine() || exportState.cancel) {
    if (isMine()) finalizeExport('cancelled');
    return { ok: false, error: trUi('Dışa aktarma başlamadan durdu.', 'The export stopped before it started.') };
  }

  const win = openExportWindow();
  win.webContents.on('render-process-gone', () => {
    if (!isMine()) return;
    if (exportState.finishAt) {
      endExportStdin();
      return;
    }
    finalizeExport('error', trUi('Görüntü süreci kapandı. Dışa aktarma durduruldu.', 'The render process exited. Export stopped.'), { keep: true });
  });

  try {
    await win.loadFile(path.join(__dirname, '..', 'exporter', 'index.html'));
  } catch (err) {
    if (isMine()) finalizeExport('error', trUi('Render penceresi yüklenemedi: ', 'Could not load the render window: ') + err.message);
    return { ok: false, error: trUi('Render penceresi yüklenemedi.', 'Could not load the render window.') };
  }
  /* Studio presetleri: dışa aktarıcı bunlar olmadan 'custom' modu boş çizerdi. MilkDrop metinleri
     de: dışa aktarımda otomatik geçiş metni beklemeden, kare kare aynı yerde olmalı. */
  const jobPresets = await presetsStore.listFull();
  // Çizelge klipleri: etiketler (Çalan Parça) ve sözleri (#1213), pencereye gitmeden önce
  const tlTagsForJob = await exportTimelineTags(jobCfg);
  const tlLyricsForJob = configUsesLyrics(jobCfg) ? await exportTimelineLyrics(jobCfg, tlTagsForJob) : [];
  // Cancelled or failed while the window was loading: do not send the job
  if (!isMine() || win.isDestroyed()) return { ok: false, error: trUi('Dışa aktarma başlamadan durdu.', 'The export stopped before it started.') };

  const ab = audioBuf.buffer.slice(audioBuf.byteOffset, audioBuf.byteOffset + audioBuf.byteLength);
  exportWin.webContents.send('export:job', {
    presets: jobPresets,
    audioBuffer: ab,
    width: w,
    height: h,
    fps,
    cfg: jobCfg || {},
    /* Dosyanın adı, kapağı ve — takip açıksa — kütüphane sözü.
       Normal söz dosyası kütüphaneyle değiştirilmez. */
    track,
    // Çizelge ses klipleri (#1171): Çalan Parça karedeki en üst klibi gösterir
    timelineAudioTags: tlTagsForJob,
    profile: !!bench,
    /* Saydam biçimde sahne yayın katmanıyla aynı kuralla çizilir:
       arkaplan boyanmaz, arkaplan efektinin koyu yerleri saydamlaşır. */
    alpha: !!fmt.alpha,
    // Kusursuz döngüde canlı kaynak katmanları (web sayfası, Spout/Syphon) dondurulur
    loopFreeze: !!loop,
    /* Canlı sahne değilse kaynakları iş başında yeni açıldı: ilk kareleri
       beklenir, yoksa videonun başında katman boş kalır (ms) */
    sourceWait: exportSourceCfg ? 5000 : 0,
    pix,
    // 0 = sesin süresi; aksi hâlde kare sayısı bundan (#523). Döngüde geçiş payıyla (#840)
    durationSec: renderSec,
    platform: process.platform,
    /* Çizelge klibinin sözü (#1213) takip kapalıyken de gelir: klip
       canlıda olduğu gibi kendi sözünü klibin yerel zamanında çalar. */
    lyricsLibrary: timelineLyrics.mergeLibrary(tlLyricsForJob, configFollowsLyrics(jobCfg) ? lyricsSnapshot(lyricsAuto) : []),
    // Elle söz dosyası yüklenmemiş söz katmanının yedeği (#937)
    lyricsAuto: lyricsAuto ? { text: lyricsAuto.text, source: lyricsAuto.auto } : null,
    // Video katmanı: cfg'deki dosya → her karesi anahtar kare ara kopya (#539)
    mediaMap,
    analysis: wantAnalysis,
    audioName: path.basename(audioPath),
    generator: 'CaYaDev SoundVisualizer ' + app.getVersion(),
  });

  return { ok: true, audioFrom: silent ? 'none' : useTimelineAudio ? 'timeline' : 'file' };
}

/* Gizli render penceresi (offscreen kanvas; ekrana çizilmez). Video ve
   yalnız analiz işleri aynı pencereyi açar; closeHelperWindows exportWin'i
   kapatır. */
function openExportWindow() {
  exportWin = new BrowserWindow({
    width: 320,
    height: 200,
    show: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-exporter.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  const win = exportWin;
  attachSmoke(win, 'EXPORT');
  // Only clear the global if it still points at this job's window
  win.on('closed', () => { if (exportWin === win) exportWin = null; });
  return win;
}

/* Ses analizi dosyaları: JSON, CSV, MIDI. Her biri önce `.partial` adıyla
   yazılıp taşınıyor (#532): yarım dosya asıl adda hiç olmuyor. Biri bile
   yazılamazsa yazılanlar siliniyor; üçü birlikte var ya da hiçbiri. */
function writeAnalysisFiles(base, data) {
  const AE = require('../shared/analysis-export.js');
  const files = [
    [base + '.json', () => AE.toJson(data)],
    [base + '.csv', () => AE.toCsv(data)],
    [base + '.mid', () => Buffer.from(AE.toMidi(data))],
  ];
  const done = [];
  const out = [];
  try {
    for (const [file, make] of files) {
      const tmp = exportFormats.partialPath(file);
      done.push(tmp); // yazma yarıda kalırsa o da silinsin
      fs.writeFileSync(tmp, make());
    }
    for (let i = 0; i < files.length; i++) {
      fs.renameSync(done[i], files[i][0]);
      out.push(files[i][0]);
    }
    return { ok: true, paths: out };
  } catch (err) {
    for (const f of done.concat(out)) { try { fs.unlinkSync(f); } catch { /* yok */ } }
    return { ok: false, error: err.message };
  }
}

/* Yalnız ses analizi (video yok). Video dışa aktarımıyla aynı gizli
   pencere ve aynı kare saati: dosya, aynı ses ve fps'le bir videonun
   yanına yazılanla birebir aynı. Aynı anda tek iş kuralı da ortak; ilerleme
   ve iptal aynı yoldan. */
async function startAnalysisJob(opts) {
  if (exportBusy()) return { ok: false, error: trUi('Zaten bir dışa aktarma sürüyor.', 'An export is already running.') };
  opts = opts || {};
  const audioPath = opts.audioPath;
  const outputPath = opts.outputPath;
  if (typeof audioPath !== 'string' || !path.isAbsolute(audioPath) || !fs.existsSync(audioPath)) {
    return { ok: false, error: trUi('Ses dosyası bulunamadı.', 'Audio file not found.') };
  }
  if (!outputPath) return { ok: false, error: trUi('Çıktı yolu seçilmedi.', 'No output path was chosen.') };
  const outBad = require('../shared/mcp').badOutPath(outputPath, ['json']);
  if (outBad) return { ok: false, error: trUi('Çıktı yolu geçersiz: ', 'Invalid output path: ') + outBad };
  const fps = exportFormats.FPS.includes(Number(opts.fps)) ? Number(opts.fps) : 60;
  let audioBuf;
  try {
    audioBuf = fs.readFileSync(audioPath);
  } catch (err) {
    return { ok: false, error: trUi('Ses dosyası okunamadı: ', 'Could not read the audio file: ') + err.message };
  }
  exportState = {
    outputPath, seqDir: null, workDir: null, partial: null, format: 'analysis', encoderId: null,
    ffErr: '', encoder: '', finishAt: 0, cancel: false, chapterNames: null, ext: 'json',
    chapterListText: '', analysisOnly: true, analysisData: null, startedAt: 0, total: 0,
  };
  exportMediaCfg = null;
  exportMediaPaths.clear();
  const job = exportState;
  const isMine = () => exportState === job;
  notifyAdmin('export-progress', { phase: 'start', encoder: '', encoderLabel: '', kind: 'analysis' });

  const win = openExportWindow();
  win.webContents.on('render-process-gone', () => {
    if (isMine()) finalizeExport('error', trUi('Görüntü süreci kapandı. Dışa aktarma durduruldu.', 'The render process exited. Export stopped.'));
  });
  try {
    await win.loadFile(path.join(__dirname, '..', 'exporter', 'index.html'));
  } catch (err) {
    if (isMine()) finalizeExport('error', trUi('Render penceresi yüklenemedi: ', 'Could not load the render window: ') + err.message);
    return { ok: false, error: trUi('Render penceresi yüklenemedi.', 'Could not load the render window.') };
  }
  if (!isMine() || win.isDestroyed()) return { ok: false, error: trUi('Dışa aktarma başlamadan durdu.', 'The export stopped before it started.') };
  const ab = audioBuf.buffer.slice(audioBuf.byteOffset, audioBuf.byteOffset + audioBuf.byteLength);
  win.webContents.send('export:job', {
    analysisOnly: true,
    audioBuffer: ab,
    audioName: path.basename(audioPath),
    generator: 'CaYaDev SoundVisualizer ' + app.getVersion(),
    fps,
    cfg: currentConfig || {},
    platform: process.platform,
  });
  return { ok: true };
}

ipcMain.handle('export:analysis-start', (e, opts) => startAnalysisJob(opts));
ipcMain.handle('export:pick-analysis-output', async (e, defaultName) => {
  const r = await dialog.showSaveDialog(adminWin, {
    title: trUi('Ses analizini kaydet', 'Save the audio analysis'),
    defaultPath: String(defaultName || 'analysis') + ' - analysis.json',
    filters: [{ name: trUi('Ses analizi (JSON, yanına CSV ve MIDI)', 'Audio analysis (JSON, with CSV and MIDI)'), extensions: ['json'] }],
  });
  return r.canceled ? null : r.filePath;
});
// Kayıtçının verisi işin sonunda bir kez gelir; dosyalar iş bitince yazılır
ipcMain.on('export:analysis', (e, data) => {
  if (exportState && data && typeof data === 'object' && data.format === 'cayadev-audio-analysis') exportState.analysisData = data;
});
ipcMain.handle('export:cancel-requested', () => !exportState || !!exportState.cancel);

ipcMain.handle('export:start', (e, opts) => {
  if (exportQueue.running) return { ok: false, error: trUi('Dışa aktarma kuyruğu çalışıyor.', 'The export queue is running.') };
  return startExportJob(opts);
});

// Dışa aktarma bitene kadar bekler (yalnızca öz test kullanır)
function awaitExportDone(timeoutMs) {
  const limit = Date.now() + (timeoutMs || 120000);
  return new Promise((resolve) => {
    const tick = () => {
      if (!exportState) return resolve(true);
      if (Date.now() > limit) return resolve(false);
      setTimeout(tick, 200);
    };
    tick();
  });
}

// Kuyruk (#526). Başlat beklemiyor: kuyruk arka planda koşuyor, panel
// durumu `export-queue` ile görüyor.
ipcMain.handle('export:queue-state', () => queueState());
ipcMain.handle('export:queue-add', (e, items) => queueAdd(items));
ipcMain.handle('export:queue-start', () => {
  if (exportQueue.running) return { ok: false, error: 'running' };
  if (exportBusy()) return { ok: false, error: trUi('Bir dışa aktarma sürüyor.', 'An export is already running.') };
  queueRun().catch(() => {});
  return { ok: true };
});
ipcMain.handle('export:queue-stop', () => queueStop());
ipcMain.handle('export:queue-remove', (e, id) => queueRemove(String(id || '')));
ipcMain.handle('export:queue-retry', (e, id) => queueRetry(String(id || '')));
ipcMain.handle('export:queue-clear', () => queueClearFinished());
ipcMain.handle('export:pick-audio-multi', async () => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Ses Dosyaları Seç', 'Choose Audio Files'),
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: trUi('Ses Dosyaları', 'Audio Files'), extensions: ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus'] },
      { name: trUi('Tümü', 'All Files'), extensions: ['*'] },
    ],
  });
  return r.canceled ? [] : r.filePaths.slice(0, QUEUE_MAX);
});
ipcMain.handle('export:pick-folder', async (e, defaultPath) => {
  const r = await dialog.showOpenDialog(adminWin, {
    title: trUi('Çıktı Klasörü Seç', 'Choose Output Folder'),
    defaultPath: typeof defaultPath === 'string' && defaultPath ? defaultPath : undefined,
    properties: ['openDirectory', 'createDirectory'],
  });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});

ipcMain.handle('export:cancel', () => {
  if (exportState) exportState.cancel = true;
  cancelExportPrep();
  return true;
});

// Bir RGBA kareyi ffmpeg.stdin'e yaz; geri basınç için "drain"i bekle.
ipcMain.handle('export:frame', async (e, data) => {
  if (!exportState || exportState.cancel || !ffmpegProc || !ffmpegProc.stdin.writable) {
    return { cancel: true };
  }
  const prof = exportState.prof;
  const tw = prof ? performance.now() : 0;
  /* IPC kareyi zaten yeni bir belleğe çözüyor; ikinci kopya gereksiz.
     Buffer.from(typedArray) Uint8ClampedArray'i öğe öğe kopyalıyordu: 1080p'de
     kare başına 7 ms, 4K'da 28 ms (#531). Bellek ffmpeg yazana kadar bu
     Buffer'da kalıyor, kimse onu yeniden kullanmıyor. */
  const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (prof) {
    prof.copyMs += performance.now() - tw;
    prof.digest.update(buf);
    prof.frames++;
    if (prof.dump) prof.dump.write(buf); // ölçüm: gönderilen ham kareler
  }
  const tw2 = prof ? performance.now() : 0;
  const ok = ffmpegProc.stdin.write(buf);
  if (prof) prof.writeMs += performance.now() - tw2;
  if (!ok) {
    const td = prof ? performance.now() : 0;
    // Tampon doluysa ffmpeg işliyordur. Süre dolunca işi başarısız saymak
    // çubuğu ve iptali kaldırıyordu; gerçek kapanış veya iptal beklenir.
    const drained = await new Promise((res) => {
      const s = ffmpegProc && ffmpegProc.stdin;
      if (!s) return res(false);
      let settled = false;
      const done = (v) => {
        if (settled) return;
        settled = true;
        clearInterval(poll);
        s.removeListener('drain', onDrain);
        s.removeListener('close', onClose);
        res(v);
      };
      const onDrain = () => done(true);
      const onClose = () => done(false);
      const poll = setInterval(() => {
        if (!exportState || exportState.cancel) done(false);
      }, 200);
      s.once('drain', onDrain);
      s.once('close', onClose);
    });
    if (prof) prof.drainMs += performance.now() - td;
    if (!exportState || exportState.cancel) return { cancel: true };
    if (!drained) {
      finalizeExport('error', trUi('Kodlayıcı borusu kapandı. Dışa aktarma durduruldu.', 'The encoder pipe closed. Export stopped.'));
      return { cancel: true };
    }
  }
  return { cancel: !!(exportState && exportState.cancel) };
});

/* İlerleme, saniyedeki kare ve kalan süre (#532). Saat ilk kareden
   başlıyor: ses çözme ve sahne kurulumu kalan süreyi şişirmesin. */
ipcMain.on('export:ready', (e, total) => {
  if (exportState) { exportState.startedAt = Date.now(); exportState.total = Number(total) || 0; }
  notifyAdmin('export-progress', { phase: 'render', done: 0, total });
});
ipcMain.on('export:progress', (e, p) => {
  const st = exportState && exportState.startedAt
    ? exportFormats.progressStats(p.done, p.total, Date.now() - exportState.startedAt) : null;
  notifyAdmin('export-progress', {
    phase: 'render', done: p.done, total: p.total,
    fps: st ? Math.round(st.fps * 10) / 10 : 0, eta: st ? st.eta : null,
  });
});
function endExportStdin() {
  const proc = ffmpegProc;
  if (!proc || !proc.stdin || proc.stdin.destroyed) return;
  try { proc.stdin.end(); } catch { /* kapalı */ }
}

ipcMain.on('export:finish', (e, stats) => {
  // Tüm kareler yazıldı: stdin'i kapat -> ffmpeg kalan kodlamayı bitirip 'exit' verir.
  // Arayüz burada kapanmaz. Tamam veya hata, sürecin çıkış koduyla gelir.
  // Yalnız analizde kodlanacak bir şey yok: iş burada biter
  if (exportState && exportState.analysisOnly) { finalizeExport('done'); return; }
  notifyAdmin('export-progress', { phase: 'encode' });
  if (exportState) exportState.finishAt = Date.now();
  if (exportState && exportState.prof && stats && typeof stats === 'object') exportState.prof.renderer = stats;
  endExportStdin();
});
ipcMain.on('export:cancelled', () => finalizeExport('cancelled'));
ipcMain.on('export:error', (e, msg) => finalizeExport('error', msg));

function finalizeExport(status, message, opts) {
  if (!exportState) return; // tek sefer
  // Çizelge sesinin geçici karışımı (#1172): bitince, iptalde ve hatada
  if (exportState.timelineMix) timelineAudio.cleanup();
  exportMediaPaths.clear();
  exportMediaCfg = null;
  const out = exportState.outputPath;
  const seqDir = exportState.seqDir;
  const workDir = exportState.workDir;
  const partial = exportState.partial;
  const chapterNames = exportState.chapterNames;
  const chapterListText = exportState.chapterListText;
  const analysisData = exportState.analysisData || null;
  const analysisOnly = !!exportState.analysisOnly;
  const ext = exportState.ext;
  const encoder = exportState.encoder;
  const encoderId = exportState.encoderId;
  const prof = exportState.prof;
  if (prof && prof.dump) prof.dump.end();
  if (prof) {
    lastExportProfile = {
      pix: prof.pix,
      status,
      wallMs: Date.now() - prof.t0,
      tailMs: exportState.finishAt ? Date.now() - exportState.finishAt : 0,
      copyMs: Math.round(prof.copyMs),
      writeMs: Math.round(prof.writeMs),
      drainMs: Math.round(prof.drainMs),
      frames: prof.frames,
      sha1: prof.digest.digest('hex'),
      renderer: prof.renderer || null,
    };
  }
  exportState = null;
  if (exportSourceCfg) {
    exportSourceCfg = null;
    syncLayerSources();
  }

  const proc = ffmpegProc;
  if (status !== 'done' && ffmpegProc) {
    try { ffmpegProc.stdin.destroy(); } catch {}
    try { ffmpegProc.kill(); } catch {}
  }
  ffmpegProc = null;

  if (exportWin && !exportWin.isDestroyed()) {
    try { exportWin.destroy(); } catch {}
  }
  exportWin = null;
  cleanupExportMedia(); // pencere kapandıktan sonra: açık video dosyası silinemiyor

  /* Başarıda geçici çıktı asıl adına taşınıyor; taşınamazsa iş HATA
     sayılıyor ve geçici dosya yerinde kalıyor (kaybolmasın). İptal ve
     hatada geçici çıktı siliniyor; asıl yolda hiçbir zaman yarım dosya
     olmuyor. */
  let finalOut = out;
  if (status === 'done' && chapterNames && workDir) {
    const named = nameChapters(workDir, chapterNames, ext);
    if (!named.ok) { status = 'error'; message = named.error; }
  }
  if (status === 'done' && partial) {
    const moved = promotePartial(partial, seqDir ? workDir : null, seqDir || out);
    if (moved.ok) {
      finalOut = moved.path;
    } else {
      status = 'error';
      finalOut = partial;
      message = trUi('Dosya asıl adına taşınamadı: ', 'Could not move the file to its final name: ') + moved.error + ' (' + partial + ')';
    }
  } else if (status !== 'done' && partial && !(opts && opts.keep)) {
    if (workDir) removePartialDir(workDir, proc);
    else removePartial(partial, proc);
  } else if (opts && opts.keep) {
    // Çöken görüntü süreci: yazılmış kısım saklanıyor, yeri söyleniyor
    finalOut = partial;
  }
  /* Bölüm listesi (#837) videonun yanına; bölümlere ayrılmışsa klasörün
     içine. Yazılamazsa video yine başarılı: liste panelden de kopyalanıyor. */
  if (status === 'done' && chapterListText && finalOut) {
    const listPath = seqDir ? path.join(finalOut, 'YouTube chapters.txt')
      : path.join(path.dirname(finalOut), path.basename(finalOut, path.extname(finalOut)) + ' - YouTube chapters.txt');
    try { fs.writeFileSync(listPath, chapterListText, 'utf-8'); } catch (err) { console.warn('[export] bölüm listesi yazılamadı: ' + err.message); }
  }
  /* Ses analizi: video dışa aktarımında videonun yanına ("<ad> - analysis.*"),
     klasöre yazılan işlerde klasörün içine ("analysis.*"), yalnız analizde
     seçilen adla. Yalnız analizde dosyalar işin kendisi: yazılamazsa iş
     hata; video işinde video yine başarılı, uyarı iletide. */
  if (status === 'done' && analysisData) {
    const base = analysisOnly ? out.replace(/\.json$/i, '')
      : seqDir ? path.join(finalOut, 'analysis')
        : path.join(path.dirname(finalOut), path.basename(finalOut, path.extname(finalOut)) + ' - analysis');
    const wrote = writeAnalysisFiles(base, analysisData);
    if (wrote.ok) {
      if (analysisOnly) finalOut = wrote.paths[0];
    } else if (analysisOnly) {
      status = 'error';
      message = trUi('Analiz dosyaları yazılamadı: ', 'Could not write the analysis files: ') + wrote.error;
    } else {
      message = trUi('Video hazır, ama analiz dosyaları yazılamadı: ', 'The video is done, but the analysis files could not be written: ') + wrote.error;
    }
  } else if (status === 'done' && analysisOnly) {
    status = 'error';
    message = trUi('Analiz verisi gelmedi.', 'No analysis data arrived.');
  }

  // Kuyruk işin sonucunu bekliyor (#526)
  const waiters = exportDoneWaiters.splice(0);
  for (const w of waiters) { try { w({ status, message: message || '', output: finalOut }); } catch { /* yok */ } }
  // Ölçüm kaydı SON durumu taşısın: ad verme ya da taşıma işi hataya çevirebiliyor
  if (prof && lastExportProfile) { lastExportProfile.status = status; lastExportProfile.message = message || ''; }
  notifyAdmin('export-done', {
    status, output: finalOut, message: message || '', encoder, kind: analysisOnly ? 'analysis' : 'video',
    encoderLabel: encoderId && exportFormats.ENCODERS[encoderId] ? exportFormats.ENCODERS[encoderId].label : '',
  });
}

// ----------------------------------------------------------------------------
// Uygulama yaşam döngüsü
// ----------------------------------------------------------------------------
app.whenReady().then(async () => {
  if (bridgeSecondInstance) { app.exit(0); return; }
  if (process.env.SV_IDENTITY_PROBE_FILE) {
    const probePath = process.env.SV_IDENTITY_PROBE_FILE;
    const payload = lightingIdentity.status(dynamicLighting);
    try {
      fs.mkdirSync(path.dirname(probePath), { recursive: true });
      fs.writeFileSync(probePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {}
    app.quit();
    return;
  }
  // Tanılama modu: paketlenmiş aygıt listeleme yolunu GUI'siz çalıştırır.
  // Çıktıyı hem konsola hem de %APPDATA%/soundvisualizer/diag.log dosyasına yazar
  // (portable exe konsol çıktısını geri vermediği için dosya şart).
  if (process.argv.includes('--diag')) {
    const logPath = path.join(app.getPath('userData'), 'diag.log');
    try { fs.mkdirSync(path.dirname(logPath), { recursive: true }); } catch {}
    if (!process.env.SV_DEBUG_FILE) process.env.SV_DEBUG_FILE = logPath;
    const lines = [];
    const L = (...a) => {
      const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ');
      lines.push(s);
      console.log(s);
    };
    L('[DIAG] ' + new Date().toISOString());
    L('[DIAG] platform=', process.platform, 'execPath=', process.execPath);
    L('[DIAG] resourcesPath=', process.resourcesPath || '(yok)');
    L('[DIAG] __dirname=', __dirname);
    L('[DIAG] PATH has node dir?', (process.env.PATH || '').toLowerCase().includes('nodejs'));
    try {
      const devs = await nativeAudio.listDevices();
      L('[DIAG] listDevices count =', Array.isArray(devs) ? devs.length : 'NOT-ARRAY');
      L('[DIAG] devices =', JSON.stringify(devs));
    } catch (e) {
      L('[DIAG] listDevices threw:', (e && e.message) || String(e));
    }
    try { fs.writeFileSync(logPath, lines.join('\n') + '\n', { flag: 'a' }); } catch {}
    app.quit();
    return;
  }

  /* Aynı ayar klasörünü kullanan başka bir kopya (#564). Soru her şeyden
     ÖNCE: kullanıcı çalışan kopyaya geçerse bu kopya hiçbir şey başlatmadan,
     hiçbir şey yazmadan kapanmalı. */
  if (!AUTOMATION_RUN && !(await checkOtherCopies())) return;

  /* Dosya BİR KEZ okunuyor: hem yapılandırma hem bekçinin öğrendiği hâl
     aynı baytlardan gelsin. Arada başka bir kopya yazarsa ikisi ayrışır ve
     bekçi, bu kopyanın hiç görmediği bir içeriği "bizimki" sanardı. */
  const startupFiles = settingsStore.snapshot();
  const startupSettings = startupFiles['settings.json'];
  if (!AUTOMATION_RUN) {
    rememberSettingsFiles(startupFiles);
    settingsGuardOn = true;
  }
  startInstanceRegistry();

  try {
    currentConfig = startupSettings ? settingsStore.merge(SettingsGuard.parse(startupSettings), startupFiles) : null;
  } catch {
    currentConfig = null;
  }
  /* Çökme kurtarma: önceki oturum düzgün kapanmadıysa ve ayar dosyası
     okunamadıysa en yeni sağlam anlık kopya geri gelir. */
  if (!AUTOMATION_RUN) {
    try {
      recovery = sessionRecovery.create({ dir: recoveryDir(), keep: 5 });
      const crashed = recovery.begin();
      recovery.archive().catch(() => {}); // oturum geçmişi (#452)
      if (crashed) {
        const usable = currentConfig && typeof currentConfig === 'object' && !Array.isArray(currentConfig);
        // "Sağlam" yalnız dosya gerçekten okunduysa: silinmiş ya da bozuk dosya varsayılanla açılır
        recoveryNotice = { crashed: true, restored: false, intact: !!startupSettings && !!usable, at: crashed.at };
        if (sessionRecovery.shouldRestore(crashed, startupSettings, usable)) {
          const snap = recovery.latest();
          if (snap) {
            currentConfig = snap.config;
            recoveryNotice.restored = true;
            recoveryNotice.file = snap.file;
            saveSettings(currentConfig);
          }
        }
      }
    } catch { recovery = null; }
  }
  // Bozuk dosya ilk kayıtla silinmesin; kullanıcı ne olduğunu görsün
  if (!AUTOMATION_RUN) {
    const broken = settingsStore.keepBroken(startupFiles);
    if (broken.length) recoveryNotice = Object.assign({}, recoveryNotice, { broken });
  }
  // Göç kurtarmadan sonra: geri gelen kopya eski sürümden olabilir
  sanitizeLoaded(migrateLoaded(currentConfig)); // v4 göçü (#905), stray layer settings.postfx (#768)
  if (currentConfig?.lighting?.enabled) {
    lightingSet(currentConfig.lighting).catch(() => {});
  }
  syncNowPlaying();
  /* Preset deposu arka planda okunmaya başlıyor (#574): pencereler açılıp
     listeyi isteyene kadar binlerce dosyanın okuması büyük ölçüde bitmiş
     oluyor ve ana süreç o arada bekletilmiyor. */
  presetsStore.warm().then(() => {
    presetsStore.watch((delta) => {
      if (delta && (delta.upsert.length || delta.remove.length)) broadcastPresetDelta(delta.upsert, delta.remove);
    });
  }).catch(() => {});
  syncMcp();
  syncRecovery();
  syncTempoSync();
  syncRemotePeers();

  // Medya katmanının video dosyalarını okuduğu protokol. Yalnızca
  // yapılandırmada SEÇİLİ olan dosyayı açar; sayfaya genel dosya sistemi
  // erişimi vermez.
  protocol.handle('sv-media', (request) => {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Range',
          'Access-Control-Max-Age': '86400',
        },
      });
    }
    try {
      const raw = mediaUrl.fromMediaUrl(request.url);
      const inLibrary = raw && mediaLibrary.ownsPath(mediaLibDir(), raw);
      const inExport = !!(raw && ((exportMediaCfg && isConfiguredMedia(exportMediaCfg, raw, mediaUrl))
        || exportMediaPaths.has(path.resolve(raw)) || exportMediaTemp.paths.has(path.resolve(raw))));
      const picked = !!(raw && timelineAudioPicked.has(path.resolve(raw)));
      if (!raw || (!isConfiguredMedia(currentConfig, raw, mediaUrl) && !inLibrary && !inExport && !picked)) {
        return new Response('forbidden', { status: 403 });
      }
      /* Sarma kopyası (#1174): yalnız `?p=<anahtar>` adresi (çizici eşlemden ekler) ve anahtar
         dosyanın şimdiki hâline uyuyorsa. Özgün adres hep özgün dosya: açık oynatıcının parça
         istekleri arasında dosya değişmez. Dışa aktarma kendi ara kopyasını kullanır. */
      let pk = '';
      try { pk = new URL(request.url).searchParams.get('p') || ''; } catch { pk = ''; }
      const proxy = pk && !inExport && mediaProxyApi().keyOf(raw) === pk ? mediaProxyApi().ready(raw) : null;
      return serveMediaFile(proxy || raw, request.headers.get('range'));
    } catch {
      return new Response('error', { status: 500 });
    }
  });

  protocol.handle('sv-logo', async (request) => {
    try {
      const u = new URL(request.url);
      const id = decodeURIComponent((u.pathname || '').replace(/^\//, '') || u.hostname || '');
      const entry = await logoBytesForShow(id);
      if (!entry || !entry.buf) return new Response('not found', { status: 404 });
      const headers = new Headers();
      if (entry.mime) headers.set('Content-Type', entry.mime);
      headers.set('Cache-Control', 'private, max-age=300');
      /* corsEnabled açıkken tuval crossOrigin=anonymous ile okur. Başlık
         yoksa görsel hiç gelmez; başlık varken tuval temiz kalır. */
      headers.set('Access-Control-Allow-Origin', '*');
      return new Response(new Uint8Array(entry.buf), { status: 200, headers });
    } catch {
      return new Response('error', { status: 500 });
    }
  });

  /* Yazı tipi baytları ve yüz listesi (#1176): `sv-font://f/<kimlik>` dosya,
     `sv-font://meta/list` kitaplıktaki yüzler (JSON). Kitaplık dışı yol açılmaz. */
  protocol.handle('sv-font', async (request) => {
    try {
      const u = new URL(request.url);
      const headers = new Headers();
      headers.set('Access-Control-Allow-Origin', '*');
      if (u.hostname === 'meta') {
        headers.set('Content-Type', 'application/json');
        headers.set('Cache-Control', 'no-store');
        const list = fontFacesForShow().map(publicFace);
        return new Response(JSON.stringify(list), { status: 200, headers });
      }
      const id = decodeURIComponent((u.pathname || '').replace(/^\//, ''));
      const entry = await fontBytesForShow(id);
      if (!entry || !entry.buf) return new Response('not found', { status: 404, headers });
      if (entry.mime) headers.set('Content-Type', entry.mime);
      headers.set('Cache-Control', 'private, max-age=300');
      return new Response(new Uint8Array(entry.buf), { status: 200, headers });
    } catch {
      return new Response('error', { status: 500 });
    }
  });

  /* MilkDrop küçük resimleri (#575). Adres bir yol değil, içeriğin
     anahtarı: dosya yalnız küçük resim klasöründen okunuyor. Anahtar
     içerikten türediği için değişmiyor, önbellekte süresiz kalabilir. */
  protocol.handle('sv-thumb', async (request) => {
    // `sv-thumb://m/…` Görsel/Zemin küçük resmi (#957); gerisi MilkDrop (`sv-thumb://t/…`)
    const modeFile = modeThumbsLib.fileForModeUrl(modeThumbShippedDir(), modeThumbDir(), request.url);
    const file = modeFile || mdThumbs.fileForUrl(thumbDir(), request.url);
    if (!file) return new Response('not found', { status: 404 });
    try {
      const buf = await fs.promises.readFile(file);
      return new Response(new Uint8Array(buf), {
        status: 200,
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=31536000, immutable' },
      });
    } catch {
      return new Response('not found', { status: 404 });
    }
  });

  /* Kamera izni yalnızca kendi pencerelerimize verilir.

     Otomasyon kiplerinde (--smoke, --shots) KAMERA HİÇ AÇILMAZ. Kaydedilmiş
     ayarlarda medya katmanı açık ve kaynağı web kameraysa, bu araçlar
     kamerayı gerçekten açıyordu: işletim sistemi kamera göstergesi yanıyor ve
     kullanıcının odası üretilen görsellere girebiliyordu. Bir test ya da
     belge aracının sessizce kamera açması kabul edilebilir değil.

     Denetim izin katmanında, çünkü yapılandırmayı tek tek yerlerde kapatmak
     yetmez: yeni bir kod yolu yine getUserMedia çağırabilir. Burada
     reddedilince çağrı hangi yoldan gelirse gelsin başarısız olur ve medya
     katmanı bunu zaten hata olarak karşılıyor. */
  const sess = require('electron').session.defaultSession;
  const AUTOMATION = SHOTS || process.argv.includes('--smoke');
  sess.setPermissionRequestHandler((wc, permission, callback) => {
    const own = BrowserWindow.getAllWindows().some((w) => !w.isDestroyed() && w.webContents === wc);
    if (AUTOMATION && permission === 'media') { callback(false); return; }
    callback(own && (permission === 'media' || permission === 'midi' || permission === 'midiSysex' || permission === 'fullscreen'));
  });
  // Bazı yollar izin isteği yapmadan doğrudan aygıt açmayı dener; o da kapalı
  if (AUTOMATION && sess.setPermissionCheckHandler) {
    sess.setPermissionCheckHandler((wc, permission) => permission !== 'media');
  }
  if (AUTOMATION && sess.setDevicePermissionHandler) {
    sess.setDevicePermissionHandler(() => false);
  }
  if (!BRIDGE_ONLY || process.argv.includes('--panel')) createAdminWindow();
  scheduleUpdateChecks(); // yalnız paketlenmiş gerçek kullanımda (#640)

  /* Windows görev çubuğu atlama listesi (#813): "Ses Köprüsü" görevi
     uygulamayı --bridge ile açar. Ölçüldü (#822):
       - Kurulu sürüm Dynamic Lighting için paket kimliğiyle çalışıyor; o
         süreçte görev çubuğu düğmesi paketin uygulamasına bağlı ve
         setUserTasks hiçbir şey yazmıyor. Kimlik varsa liste paketin WinRT
         JumpList'ine yazılır (yerel eklenti), yoksa setUserTasks.
       - Taşınabilir sürümde yok: atlama listesi exe'nin yolunu saklar, o yol
         geçici klasör; kurulu sürümle aynı uygulama kimliğini de paylaşır. */
  if (process.platform === 'win32' && app.isPackaged && !AUTOMATION_RUN && !PORTABLE_BUILD) {
    const title = trUi('Ses Köprüsü', 'Audio Bridge');
    const description = trUi('Yalnız ses köprüsü kipinde aç', 'Open in audio bridge mode');
    const packaged = dynamicLighting.setPackageJumpList('--bridge', title, description);
    if (packaged !== 'no-identity') {
      if (!packaged.startsWith('ok:')) console.warn('[jump-list]', packaged);
    } else {
      try {
        const exe = process.execPath;
        app.setUserTasks([{ program: exe, arguments: '--bridge', iconPath: exe, iconIndex: 0, title, description }]);
      } catch { /* atlama listesi yok */ }
    }
  }

  // Ses köprüsü (#813): gönderen, alıcı ve keşif ayara göre
  syncBridge();
  if (BRIDGE_ONLY) {
    /* Yalnız köprü: görüntü, ışık, yayın ve OSC çıkışları açılmaz. Panel
       açılmaz; sistem tepsisinden ya da uygulamayı yeniden çalıştırarak
       açılır (`--panel` ile açılışta da). */
    createBridgeTray();
    const startHidden = BRIDGE_HIDDEN_FLAG || (currentConfig && currentConfig.bridge && currentConfig.bridge.startHidden === true);
    if (!startHidden || !bridgeTray) openBridgeWindow();
    syncCapture();
  } else {
  // Yayın sunucusu ve OSC alıcısı kayıtlı ayarlara göre açılır
  syncRedundancy(); // birincilse yayın sunucusunu da açar (#540)
  syncPhoneLink();
  syncStreamServer().catch(() => {});
  syncOscServer().catch(() => {});
  syncArtnet().catch(() => {});
  syncLedNet().catch(() => {});
  syncOscOut().catch(() => {});
  syncOpenRgb().catch(() => {});
  syncArtnetIn().catch(() => {});
  syncTextureShare().catch(() => {});
  syncLayerSources();
  syncVirtualCamera().catch(() => {});
  syncAudioCable();
  syncMqtt();
  }

  // Ekran değişikliklerini admin'e bildir
  // Sabitli ekran takılıp çıkınca sahnesi ve onun kaynakları (web, Spout, çalan parça) da izler (#1179)
  const followDisplays = () => { syncScreenScenes(); syncLayerSources(); syncNowPlaying(); };
  screen.on('display-added', followDisplays);
  screen.on('display-removed', followDisplays);
  screen.on('display-added', () => notifyAdmin('displays-changed', getDisplayList()));
  screen.on('display-removed', () => notifyAdmin('displays-changed', getDisplayList()));
  screen.on('display-metrics-changed', () => notifyAdmin('displays-changed', getDisplayList()));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createAdminWindow();
  });

  if (SHOTS) {
    runShots().catch((e) => {
      console.error('[SHOTS] error', e);
      app.quit();
    });
  }

  if (SMOKE) {
    runSmoke().catch((e) => {
      console.log('[SMOKE] FAIL ' + (e && e.message));
      failAndQuit(1);
    });
  }

  const benchArg = process.argv.find((a) => a.startsWith('--bench-export='));
  if (benchArg) {
    runExportBench(benchArg.slice('--bench-export='.length)).catch((e) => {
      console.log('[BENCH] FAIL ' + (e && e.stack));
      app.exit(1);
    });
  }
});

/* Dışa aktarma ölçümü (#531): `--bench-export=<iş.json>`.

   Hızlandırma bir iddia değil ölçüm olsun diye: aynı işler aynı sabit
   yapılandırmayla koşuyor, aşama süreleri ve kare özetleri bir dosyaya
   yazılıyor. Özet aynı kalmalı; değişirse görüntü değişmiş demektir.
   Yalıtılmış bir --user-data-dir ile çalıştırılmalı. */
async function runExportBench(file) {
  const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
  const results = [];
  /* Panel açılırken kendi ayarlarını gönderiyor (update-config) ve bu,
     işin yapılandırmasını DEĞİŞTİRİYORDU: ilk iş bazen panelin ayarıyla
     çizildi (farklı kare özeti), bölümleme ilk işte işaretçi göremedi.
     Ölçüm boyunca panelin güncellemeleri öz testteki gibi bekletiliyor. */
  smokeHoldStart();
  const base = currentConfig;
  /* Kuyruk denemesi (#526): işler kuyruğa eklenip kuyruk koşturuluyor.
     İşin sahnesi eklendiği anın yapılandırması; sonradan değişmesi
     sıradaki işleri etkilememeli (`changeAfterAdd`). */
  if (spec.queue) {
    for (const q of spec.queue.items || []) {
      currentConfig = JSON.parse(JSON.stringify(q.cfg || {}));
      queueAdd([{ audioPath: q.audio || spec.audio, outputPath: path.join(spec.outDir, q.name), opts: q.opts || {} }]);
    }
    if (spec.queue.changeAfterAdd) currentConfig = JSON.parse(JSON.stringify(spec.queue.changeAfterAdd));
    if (spec.queue.stopAfterMs) setTimeout(() => queueStop(), spec.queue.stopAfterMs);
    const t0 = Date.now();
    await queueRun();
    const state = queueState();
    console.log('[BENCH] ' + JSON.stringify({ queue: state, ms: Date.now() - t0 }));
    currentConfig = base;
    smokeHoldEnd();
    fs.writeFileSync(spec.result, JSON.stringify(state, null, 2));
    // app.exit will-quit'i atlıyor: bekleyen yarım dosya silmeleri burada
    await new Promise((r) => setTimeout(r, 500));
    flushPartialsSync(3000);
    app.exit(0);
    return;
  }
  for (const job of spec.jobs || []) {
    /* Profilin kayıtlı ayarları MİRAS ALINMIYOR: dışa aktarıcı iş
       yapılandırmasını varsayılanlarla birleştiriyor. Miras alınsaydı aynı
       iş, profil ilk açılışta boşken ve panel ayarları kaydettikten sonra
       farklı kareler verirdi (ölçüldü: fireworks ve bars özetleri değişti,
       MilkDrop değişmedi). */
    currentConfig = JSON.parse(JSON.stringify(job.cfg || {}));
    lastExportProfile = null;
    const out = path.join(spec.outDir, job.name + '.' + (job.ext || 'mp4'));
    try { fs.unlinkSync(out); } catch { /* yok */ }
    const t0 = Date.now();
    // Yalnız ses analizi işi de aynı yoldan ölçülüyor (ext: 'json')
    const res = job.analysisOnly
      ? await startAnalysisJob(Object.assign({}, job.opts, { audioPath: job.audio || spec.audio, outputPath: out }))
      : await startExportJob(Object.assign({}, job.opts, { audioPath: job.audio || spec.audio, outputPath: out }),
        { rgba: !!job.rgba, dumpRaw: job.dumpRaw || null });
    /* İptal ve kapanış denemesi (#532): asıl yolda yarım dosya kalmamalı. */
    if (res && res.ok && job.cancelAfterMs) setTimeout(() => { if (exportState) exportState.cancel = true; }, job.cancelAfterMs);
    if (res && res.ok && job.quitAfterMs) setTimeout(() => app.quit(), job.quitAfterMs);
    const done = res && res.ok ? await awaitExportDone(30 * 60 * 1000) : false;
    const row = { name: job.name, ok: !!(res && res.ok) && done, error: res && res.error, ms: Date.now() - t0, out,
      size: fs.existsSync(out) ? fs.statSync(out).size : 0, profile: lastExportProfile };
    console.log('[BENCH] ' + JSON.stringify(row));
    results.push(row);
  }
  currentConfig = base;
  smokeHoldEnd();
  fs.writeFileSync(spec.result, JSON.stringify(results, null, 2));
  await new Promise((r) => setTimeout(r, 500));
  flushPartialsSync(3000);
  app.exit(0);
}


// ----------------------------------------------------------------------------
// Öz test (--smoke)
//
// Kayıtlı HER görselleştirici modunu ve HER arkaplanı sırayla açar, konsol
// hatalarını toplar. Modlar elle <script> etiketiyle yüklendiği için (paketleyici
// yok), yeni bir modu üç HTML'den birine eklemeyi unutmak sessiz bir hataya yol
// açardı; bu test onu gürültülü hale getirir.
// ----------------------------------------------------------------------------
/* KÖPRÜ KİPİNİN ÖZ TESTİ (#813): `--smoke --bridge`. Pencere ve görüntü
   yok, GPU kapalı, köprü yayında; panel açılıp İngilizce arayüzde
   çevrilmemiş metin aranır (köprü kipinde görünen bölümler). */
async function runBridgeSmoke() {
  const errors = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Temiz profil: geçici parola ve rastgele port (makinedeki başka köprüyle çakışmasın)
  if (!currentConfig) currentConfig = {};
  if (audioBridge.problem(Object.assign({}, currentConfig.bridge, { only: true }))) {
    currentConfig.bridge = Object.assign({}, currentConfig.bridge, { secret: audioBridge.newSecret(), port: 40000 + Math.floor(Math.random() * 9000) });
    syncBridge();
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 8000 && !(bridge.sender && bridge.sender.status().listening)) await wait(100);
  const st = bridgeStatus();
  console.log('[SMOKE] köprü kipi: ' + JSON.stringify({ only: st.only, flag: st.flag, listening: !!(st.sender && st.sender.listening), port: st.sender && st.sender.port, problem: st.problem }));
  if (!st.only) errors.push('bridge smoke: not in bridge-only mode');
  if (!st.problem && !(st.sender && st.sender.listening)) errors.push('bridge smoke: sender is not listening (' + (st.sender && st.sender.error) + ')');
  // Yalnız köprünün durum penceresi açık olmalı (görüntü penceresi yok)
  const wins = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed() && w !== bridgeWin);
  if (wins.length) errors.push('bridge smoke: ' + wins.length + ' window(s) open in bridge mode besides the status window');
  if (!process.argv.includes('--hidden') && !(bridgeWin && !bridgeWin.isDestroyed())) errors.push('bridge smoke: the status window did not open');
  if (process.argv.includes('--hidden') && bridgeWin && bridgeWin.isVisible()) errors.push('bridge smoke: --hidden still showed the status window');
  if (openWindows().length || textureShare.window()) errors.push('bridge smoke: a visual output is open');
  if (app.isHardwareAccelerationEnabled()) errors.push('bridge smoke: GPU acceleration is still on');
  if (!bridgeTray) errors.push('bridge smoke: no tray');
  // Durum penceresi İngilizce: çevrilmemiş metin yok
  if (bridgeWin && !bridgeWin.isDestroyed()) {
    const bw = bridgeWin.webContents;
    await new Promise((r) => (bw.isLoading() ? bw.once('did-finish-load', r) : r()));
    await bw.executeJavaScript("localStorage.setItem('sv-language','en')");
    bw.reload();
    await new Promise((r) => bw.once('did-finish-load', r));
    await wait(1500);
    const out = await bw.executeJavaScript(`(async function(){
      var out = [];
      var segs = document.querySelectorAll('.bs-seg button');
      for (var k = 0; k < Math.max(1, segs.length); k++) {
        if (segs[k]) { segs[k].click(); await new Promise(function(r){ setTimeout(r, 400); }); }
        var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
        while ((n = walker.nextNode())) {
          var t = (n.nodeValue || '').trim();
          if (t.length < 2 || !/[çğıöşüÇĞİÖŞÜ]/.test(t)) continue;
          if (n.parentElement && n.parentElement.closest('[data-user-text],option,script,style')) continue;
          out.push(t.slice(0, 90));
        }
      }
      return { title: document.title, out: out, cards: document.querySelectorAll('.bs-card').length };
    })()`);
    if (!out.cards) errors.push('bridge smoke: the status window drew nothing');
    if (/[çğıöşüÇĞİÖŞÜ]/.test(out.title)) out.out.push(out.title);
    if (out.out.length) errors.push('bridge smoke: untranslated in the English status window: ' + Array.from(new Set(out.out)).slice(0, 10).join(' | '));
    else console.log('[SMOKE] i18n (köprü durum penceresi): İngilizce arayüzde çevrilmemiş metin yok');
    await bw.executeJavaScript("localStorage.removeItem('sv-language')");
  }
  // Panel: tepsiden açılan yol
  openPanelFromBridge();
  const wc = adminWin.webContents;
  await new Promise((r) => (wc.isLoading() ? wc.once('did-finish-load', r) : r()));
  await wc.executeJavaScript("localStorage.setItem('sv-language','en')");
  wc.reload();
  await new Promise((r) => wc.once('did-finish-load', r));
  await wait(1500);
  const visAfter = openWindows().length;
  if (visAfter) errors.push('bridge smoke: opening the panel opened a visualizer window');
  const found = await wc.executeJavaScript(`(async function(){
    var out = [];
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) {
      items[i].click();
      await new Promise(function(r){ setTimeout(r, 300); });
      var heads = document.querySelectorAll('.sv-content .fold-head:not(.open)');
      for (var h = 0; h < heads.length; h++) heads[h].click();
      await new Promise(function(r){ setTimeout(r, 150); });
      var bp = document.querySelector('#sections .bridge-panel');
      if (!bp) continue;
      var walker = document.createTreeWalker(bp, NodeFilter.SHOW_TEXT), n;
      while ((n = walker.nextNode())) {
        var t = (n.nodeValue || '').trim();
        if (t.length < 2 || !/[çğıöşüÇĞİÖŞÜ]/.test(t)) continue;
        if (n.parentElement && n.parentElement.closest('[data-user-text],option')) continue;
        out.push(t.slice(0, 90));
      }
      return { seen: true, out: out };
    }
    return { seen: false, out: out };
  })()`);
  if (!found.seen) errors.push('bridge smoke: the audio bridge section was not found in the panel');
  else if (found.out.length) errors.push('bridge smoke: untranslated in English UI: ' + Array.from(new Set(found.out)).slice(0, 10).join(' | '));
  else console.log('[SMOKE] i18n (köprü kipi): İngilizce arayüzde çevrilmemiş metin yok');
  await wc.executeJavaScript("localStorage.removeItem('sv-language')");
  for (const k of faultGuard.errors()) errors.push('main process: uncaught ' + k);
  if (errors.length) {
    console.log('[SMOKE] RESULT: FAIL (' + errors.length + ' error)');
    errors.forEach((m) => console.log('[SMOKE]   ! ' + m));
    forceQuitApp = true;
    failAndQuit(1);
    return;
  }
  console.log('[SMOKE] RESULT: PASS');
  restoreSmokeSettings();
  forceQuitApp = true;
  app.quit();
}

async function runSmoke() {
  if (BRIDGE_ONLY) return runBridgeSmoke();
  const errors = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* Yalnız tema karşıtlığı: görselleştirici turu dakikalar sürüyor.
     `--smoke-themes` o turu atlar. Profil kapanışta açılıştaki kopyaya döner. */
  const themeOnly = process.argv.includes('--smoke-themes');
  if (themeOnly) console.log('[SMOKE] yalnız tema karşıtlığı');

  /* Kamera gerçekten kapalı mı?

     Bu denetimin sebebi somut: öz test ve ekran görüntüsü üreticisi,
     kaydedilmiş ayarlarda medya katmanı açıkken kamerayı açıyordu ve
     işletim sisteminin kamera göstergesi yanıyordu. İzin katmanında
     kapatmak yetmez, KAPANDIĞINI ölçmek gerekir. */
  const cameraProbe = async (win) => {
    const r = await win.webContents.executeJavaScript(
      "navigator.mediaDevices.getUserMedia({video:true})" +
      ".then(function(s){s.getTracks().forEach(function(t){t.stop();});return 'AÇILDI';})" +
      ".catch(function(e){return 'reddedildi: ' + (e && e.name);})"
    );
    return r;
  };

  if (!themeOnly) {
  console.log('[SMOKE] opening visualizer on primary display');
  openVisualizer(screen.getPrimaryDisplay().id);
  await wait(2200);
  if (!anyVisualizerOpen()) throw new Error('visualizer window did not open');

  const wc = meterWindow().webContents;
  wc.on('console-message', (e) => {
    const c = consoleInfo(e);
    if (isConsoleNoise(c.message)) return;
    if (c.warnOrWorse || /error|hata|failed|undefined is not/i.test(c.message)) errors.push(c.message);
  });

  /* PANELİN OTOMATİK VJ'Sİ SUSTURULUYOR. Öz test gerçek ayarlarla koşuyor;
     orada Otomatik VJ açıksa panel birkaç saniyede bir sahneyi değiştirip
     görselleştiriciye gönderiyor ve testin kurduğu sahneyi ölçümün
     ortasında eziyordu: ölçülen MilkDrop katmanı yoklamalar arasında
     atılıyor, adımlar rastgele düşüyordu. Yalnız paneldeki bellek kopyası
     değişiyor, dosyaya yazılmıyor (öz test ayar yazmıyor); Otomatik VJ'nin
     kendi denetimi aşağıda onu yeniden açıp ölçüyor. */
  if (adminWin && !adminWin.isDestroyed()) {
    const held = await adminWin.webContents.executeJavaScript(
      '(function(){ var c = window.SVPanel && window.SVPanel.cfg(); if (!c) return "panel yok";' +
      ' var was = !!(c.autovj && c.autovj.enabled); if (c.autovj) c.autovj.enabled = false; return was ? "kapatıldı" : "zaten kapalı"; })()'
    ).catch((e) => 'hata: ' + (e && e.message));
    console.log('[SMOKE] panelin Otomatik VJ\'si: ' + held);
    /* Timeline kullan açıksa çıkış elle sahne değil, çizelge bileşimidir.
       MilkDrop, gradyan, sprite ve otomasyon ölçümleri elle katmanı arar;
       bileşim üst yığını boşalttığı için hepsi "layer" diye düşüyordu.
       Bayrak burada kapanır. Klip eklemek onu yeniden açar; o adımdan
       sonra deste ve Otomatik VJ'den önce yine kapatılır. */
    const tlOff = await adminWin.webContents.executeJavaScript(
      '(function(){ var c = window.SVPanel && window.SVPanel.cfg(); if (!c || !c.timeline) return "yok";' +
      ' var was = c.timeline.useTimeline === true;' +
      ' if (window.SVTimelinePanel && window.SVTimelinePanel.useTimeline) window.SVTimelinePanel.useTimeline(false);' +
      ' else { c.timeline.useTimeline = false; if (window.SVPanel.apply) window.SVPanel.apply(); }' +
      ' return was ? "kapatıldı" : "zaten kapalı"; })()'
    ).catch((e) => 'hata: ' + (e && e.message));
    console.log('[SMOKE] timeline kullan: ' + tlOff);
  }

  const cam = await cameraProbe(meterWindow());
  console.log('[SMOKE] kamera: ' + cam);
  if (cam === 'AÇILDI') errors.push('camera opened during automation - it must stay off');

  const modes = await wc.executeJavaScript('Object.keys(window.SVModes || {})');
  const backgrounds = await wc.executeJavaScript('Object.keys(window.SVBackgrounds || {})');
  console.log('[SMOKE] registered visualizer modes (' + modes.length + '): ' + modes.join(', '));
  console.log('[SMOKE] registered backgrounds (' + backgrounds.length + '): ' + backgrounds.join(', '));

  const base = JSON.parse(JSON.stringify(currentConfig || {}));
  /* Medya katmanı kapatılır: izin katmanı zaten kamerayı reddediyor ama
     yapılandırmayı da kapatmak, testin her karede boşuna aygıt açmaya
     çalışmasını ve konsolu hata mesajıyla doldurmasını engelliyor. */
  base.media = Object.assign({}, base.media, { enabled: false, source: 'file' });
  if (base.timeline) base.timeline = Object.assign({}, base.timeline, { useTimeline: false });
  const send = (over) => wc.send('config', Object.assign({}, base, over));

  // Her ön mod (gradient bir arkaplan motorudur, ön mod olarak atlanır)
  for (const m of modes) {
    if (m === 'gradient') continue;
    send({ visualizer: Object.assign({}, base.visualizer, { type: m }), background: { type: 'solid', solidColor: '#101018' } });
    await wait(260);
    // Katman yığını gerçekten tuval üretti mi ve boyutlandı mı?
    const look = () => wc.executeJavaScript(
      '(function(){var c=document.querySelectorAll("#stage canvas");' +
      'return { n: c.length, w: c.length ? c[c.length-1].width : 0 };})()'
    );
    /* Soru "tuval oluşuyor mu", "260 ms'de mi" değil: gerçek ayarlarda
       açılış sahnesi (ör. bir MilkDrop katmanı) pencereyi ilk ayarın
       ulaştığı anda meşgul tutabiliyor. En çok ~2 sn bekleniyor. */
    let st = await look();
    for (let i = 0; i < 8 && !(st.n && st.w); i++) {
      await wait(220);
      st = await look();
    }
    if (!st.n) errors.push('mode ' + m + ': katman tuvali oluşmadı');
    else if (!st.w) errors.push('mode ' + m + ': katman tuvalinin genişliği sıfır');
    /* Tuval oluşması çizildiği anlamına gelmiyor: Geri Besleme motorunun
       shader'ı eklendiğinden beri derlenmiyordu ve bu tur onu geçiriyordu.
       Shader barındıran bir mod derleme hatası tutuyorsa düşür. */
    const shaderErr = await wc.executeJavaScript(
      '(function(){var s=window.SVStage&&window.SVStage.stack();var E=(s&&s.entries)||[];' +
      'for(var i=0;i<E.length;i++){var o=E[i].mode;var h=o&&o.host;' +
      'if(h&&h.error&&!o.ready&&E[i].layer&&E[i].layer.kind==="visualizer")return String(h.error.message||h.error);}return "";})()'
    ).catch(() => '');
    if (shaderErr && m !== 'custom') errors.push('mode ' + m + ': shader derlenmedi — ' + shaderErr);
  }
  console.log('[SMOKE] visualizer modes drawn: ' + (modes.length - 1));

  // Her arkaplan
  for (const b of backgrounds) {
    send({ background: Object.assign({}, base.background, { type: b }), visualizer: Object.assign({}, base.visualizer, { type: 'bars' }) });
    await wait(240);
  }
  send({ background: Object.assign({}, base.background, { type: 'gradient' }) });
  await wait(300);
  console.log('[SMOKE] backgrounds drawn: ' + backgrounds.length);

  /* BAĞLAM KAYBINDAN GERİ DÖNÜYOR MU? (#572)

     Sürücü sıfırlanması ya da GPU sürecinin çökmesi bütün WebGL
     nesnelerini götürüyor. Birim testler motoru sahte bir GL ile kurup
     mantığı ölçüyor; GERÇEKTEN geri geldiğini ancak gerçek bir bağlamı
     kaybettirip kareleri saymak gösterebilir.

     İKİ YOL ayrı ayrı ölçülüyor, çünkü ikisi farklı kodtan geçiyor:
     tarayıcı bağlamı geri verdiğinde (restoreContext) aynı tuvalde,
     vermediğinde süre dolunca yeni bir tuvalde. İkincisi gerçek hayatta
     tarayıcının vazgeçtiği durum ve sessizce siyah kalmanın tek çaresi.

     Ölçülen: kareler devam ediyor mu, GÖRÜNTÜ geri geliyor mu (piksel), ve
     çalışan presetin NESNESİ aynı mı kaldı — denklem havuzu ve saat
     kayboluyorsa "geri geldi" demek yanlış olurdu. */
  const lossProbe = async () => {
    /* Otomatik geçiş ve sert kesme KAPALI: ölçüt "çalışan presetin nesnesi
       aynı kaldı mı" ve preset kendiliğinden değişirse o ölçüt yanlış
       yerden düşerdi. */
    /* Katman yığını KAPALI gönderiliyor: açıkken sahneyi `cfg.layers`
       belirliyor ve `visualizer.type` sahnede bir MilkDrop katmanı
       doğurmuyor (#560, madde 8). Ölçüm için gereken, çizen bir motor. */
    /* Ölçülen preset YERLEŞİK ilk preset, kullanıcınınki değil. Öz test
       gerçek ayarlarla koşuyor ve "görüntü geri geldi mi" ölçütü seçili
       presetin sessizlikte ne çizdiğine bağlıydı: dalga saydamlığı 0,001
       olan bir preset seçiliyken geri besleme tamponu kaybolunca ekran ses
       gelene kadar karanlık kalıyor ve adım rastgele düşüyordu. */
    const probeMd = milkdropBuiltins()[0];
    send({ visualizer: Object.assign({}, base.visualizer, { type: 'milkdrop' }),
      layers: [{ id: 'ly_smoke_md', kind: 'visualizer', type: 'milkdrop', enabled: true, settings: {} }],
      layerStack: Object.assign({}, base.layerStack, { enabled: true }),
      milkdrop: Object.assign({}, base.milkdrop, { autoNext: 0, autoNextBars: 0, hardCut: 'off' },
        probeMd ? { presetId: probeMd.id, name: probeMd.name, source: probeMd.source } : {}),
      background: { type: 'solid', solidColor: '#000000' } });
    const find = `(function () {
      var s = window.SVStage && window.SVStage.stack();
      if (!s) return 'stage';
      var e = s.entries.filter(function (x) { return x.mode && x.mode.gl2 && x.canvas && x.canvas.isConnected; })[0];
      if (!e) return 'layer';
      /* Aynı katman iki yoklamada üst üste bulunmalı: gönderilen ayar henüz
         uygulanmadıysa bulunan, bir önceki sahnenin atılmak üzere olan
         katmanı olabilir. Atılan tuval sıfır boyuta iniyor (#621) ve ölçüm
         ölü bir motoru okurdu. */
      var same = window.__md === e.mode;
      window.__md = e.mode;
      window.__mdCanvas = e.canvas;
      if (!same) return 'settling';
      return e.mode.gl ? true : 'context';
    })()`;
    let found = null;
    for (let i = 0; i < 12; i++) {
      await wait(300);
      found = await wc.executeJavaScript(find);
      if (found === true) break;
    }
    if (found !== true) return { hata: 'the MilkDrop layer never started drawing (' + found + ')' };
    /* Görüntü ölçüsü: katman tuvalindeki birkaç noktanın en parlağı.
       Motor çiziyorsa siyah kalmıyor; bağlam kayıpken yeni kare hiç
       gelmediği için de burada eski kare durabilir — bu yüzden asıl
       ölçüt kare SAYACI, piksel ise "gerçekten resim var" güvencesi. */
    const probe = (what) => wc.executeJavaScript(`(function () {
      var m = window.__md, c = window.__mdCanvas;
      /* Katmanın KENDİ tuvalinden okumuyoruz: GPU destekli bir 2D tuvali
         arka arkaya okumak Chromium'da "willReadFrequently" uyarısı
         bastırıyor ve öz test her uyarıyı hata sayıyor. Görüntü 8x8'e
         küçültülüp işlemci tarafındaki tuvalden TEK seferde okunuyor. */
      var s = window.__mdSample;
      if (!s) {
        s = window.__mdSample = document.createElement('canvas');
        s.width = 8; s.height = 8;
      }
      if (!c || !c.width || !c.height) return { what: ${JSON.stringify(what)}, hata: 'the measured layer was disposed mid-probe' };
      var x = s.getContext('2d', { willReadFrequently: true }), mx = 0;
      x.clearRect(0, 0, 8, 8);
      x.drawImage(c, 0, 0, 8, 8);
      var d = x.getImageData(0, 0, 8, 8).data;
      for (var i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
      return { what: ${JSON.stringify(what)}, frames: m.frameNo, time: m.time, px: mx,
        lost: !!(m.gl && m.gl.isContextLost && m.gl.isContextLost()), recoveries: m.recoveries || 0,
        by: m.recoveredBy || '', mark: m.preset ? m.preset.__smokeMark || 0 : -1 };
    })()`);
    const out = {};
    for (const phase of ['restored', 'new-canvas']) {
      await wc.executeJavaScript('(function(){ var m = window.__md; if (m.preset) m.preset.__smokeMark = 1;' +
        'window.__mdExt = m.gl.getExtension("WEBGL_lose_context"); if (window.__mdExt) window.__mdExt.loseContext();' +
        'return !!window.__mdExt; })()');
      const before = await probe(phase);
      await wait(400);
      const lost = await probe(phase);
      if (phase === 'restored') {
        await wc.executeJavaScript('window.__mdExt.restoreContext();0;');
        await wait(1200);
      } else {
        // Kimse geri vermiyor: motor kendi süresini doldurup yeni tuvale geçmeli
        await wait(4500);
      }
      out[phase] = { before, lost, after: await probe(phase) };
    }
    return out;
  };
  /* Panel ölçümün ortasında tam ayar basabiliyor (Timeline kullan dahil).
     Sprite için konan bekletme MilkDrop ve gradyan ölçümünü de sarıyor:
     basılan ayar elle sahneyi ya da çizelge bileşimini geri getirip
     ölçülen katmanı siliyordu. */
  smokeHoldStart();
  let loss;
  let surf;
  let spr;
  try {
  loss = await lossProbe();
  console.log('[SMOKE] bağlam kaybı: ' + JSON.stringify(loss));
  if (loss.hata) {
    errors.push('context loss: ' + loss.hata);
  } else {
    for (const phase of ['restored', 'new-canvas']) {
      const p = loss[phase];
      const gone = [p.before, p.lost, p.after].filter((r) => r && r.hata)[0];
      if (gone) {
        errors.push('context loss (' + phase + '): ' + gone.hata);
        continue;
      }
      if (!p.lost.lost && p.lost.frames > p.before.frames + 2) {
        errors.push('context loss (' + phase + '): the context was never lost, so nothing was measured');
      }
      if (!(p.after.frames > p.lost.frames)) {
        errors.push('context loss (' + phase + '): no frames after the context came back (' +
          p.lost.frames + ' -> ' + p.after.frames + ')');
      }
      if (p.after.lost) errors.push('context loss (' + phase + '): the engine is still on a lost context');
      if (!(p.after.px > 8)) {
        errors.push('context loss (' + phase + '): the picture did not come back (brightest sample ' + p.after.px + ')');
      }
      if (p.after.mark !== 1) {
        errors.push('context loss (' + phase + '): the running preset was rebuilt, its equation state is gone');
      }
      if (!(p.after.time >= p.before.time)) {
        errors.push('context loss (' + phase + '): the preset clock restarted (' + p.before.time + ' -> ' + p.after.time + ')');
      }
    }
    if (loss['new-canvas'] && loss['new-canvas'].after.by !== 'new-canvas') {
      errors.push('context loss: recovery without a restore did not go through a new canvas (' +
        loss['new-canvas'].after.by + ')');
    }
  }



  /* DİĞER YÜZEYLER DE DÖNÜYOR MU? (#594)

     Gerçek bir GPU sıfırlanması bütün bağlamları birden götürüyor; MilkDrop
     dönse bile gradyan arkaplan ya da son görüntüyü çizen efekt zinciri
     siyah kalsaydı ekran yine kararırdı. İkisinin bağlamı gerçekten
     kaybettiriliyor ve katman yığını yeni örnekler kurmalı. Örnek, bir
     sonraki karenin HEMEN ARDINDAN alınıyor: bu yüzeylerin çizim tamponu
     korunmuyor ve kare gösterildikten sonra okunursa boş görünürdü. */
  const surfaceProbe = async () => {
    send({ visualizer: Object.assign({}, base.visualizer, { type: 'bars' }),
      layers: [
        { id: 'ly_smoke_bg', kind: 'background', type: 'gradient', enabled: true, settings: {} },
        { id: 'ly_smoke_vis', kind: 'visualizer', type: 'bars', enabled: true, settings: {} },
      ],
      layerStack: Object.assign({}, base.layerStack, { enabled: true }),
      background: Object.assign({}, base.background, { type: 'gradient' }),
      postfx: [{ type: 'bloom', enabled: true }] });
    await wait(1200);
    const GRAD = "s.entries.filter(function (x) { return x.mode && x.gl && typeof x.mode.contextLost === 'function'; })[0]";
    const sample = (what) => wc.executeJavaScript(`new Promise(function (done) {
      requestAnimationFrame(function () {
        var s = window.SVStage && window.SVStage.stack();
        if (!s) return done({ hata: 'stage' });
        var g = ${GRAD};
        var px = function (c) {
          if (!c || !c.width) return -1;
          var q = window.__svSample || (window.__svSample = document.createElement('canvas'));
          q.width = 8; q.height = 8;
          var x = q.getContext('2d', { willReadFrequently: true });
          x.clearRect(0, 0, 8, 8);
          x.drawImage(c, 0, 0, 8, 8);
          var d = x.getImageData(0, 0, 8, 8).data, mx = 0;
          for (var i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
          return mx;
        };
        done({ what: ${JSON.stringify(what)}, revived: s.revived || 0,
          grad: g ? { lost: g.mode.contextLost(), px: px(g.canvas) } : null,
          fx: s.postfx ? { lost: s.postfx.contextLost(), work: s.postfx.hasWork(), px: px(s.postfx.canvas) } : null });
      });
    })`);
    const lose = (expr) => wc.executeJavaScript(`(function () {
      var s = window.SVStage.stack(); var o = ${expr};
      var ext = o && o.gl && o.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      return !!ext;
    })()`);
    /* Yeni sahne makinenin yüküne göre geç kurulabiliyor: tek bir anlık
       bakış yerine kurulana kadar (en çok ~4 sn) bekleniyor. */
    let before = await sample('before');
    for (let i = 0; i < 10 && (before.hata || !before.grad || !before.fx); i++) {
      await wait(300);
      before = await sample('before');
    }
    if (before.hata || !before.grad || !before.fx) return { hata: 'the gradient layer or the effect chain was not on the stage', before };
    const lostGrad = await lose(GRAD + '.mode');
    const lostFx = await lose('s.postfx');
    await wait(900);
    const after = await sample('after');
    return { before, after, lostGrad, lostFx };
  };
  surf = await surfaceProbe();
  console.log('[SMOKE] yüzeylerin bağlam kaybı: ' + JSON.stringify(surf));
  if (surf.hata) {
    errors.push('context loss (surfaces): ' + surf.hata);
  } else {
    if (!surf.lostGrad || !surf.lostFx) errors.push('context loss (surfaces): the context could not be lost, nothing was measured');
    if (!(surf.after.revived >= surf.before.revived + 2)) {
      errors.push('context loss (surfaces): the stage did not rebuild both surfaces (' +
        surf.before.revived + ' -> ' + surf.after.revived + ')');
    }
    if (!surf.after.grad || surf.after.grad.lost || !(surf.after.grad.px > 8)) {
      errors.push('context loss (surfaces): the gradient background did not come back (' + JSON.stringify(surf.after.grad) + ')');
    }
    if (!surf.after.fx || surf.after.fx.lost || !surf.after.fx.work || !(surf.after.fx.px > 8)) {
      errors.push('context loss (surfaces): the effect chain did not come back (' + JSON.stringify(surf.after.fx) + ')');
    }
  }

  /* SPRITE'LAR GERÇEKTEN ÇİZİLİYOR MU? (#577)

     Birim testler motorun hangi hedefe ne çizdiğini sahte bir GL ile
     ölçüyor; zincirin tamamını — ini'yi okuyan ana süreç, komutu taşıyan
     IPC, resmi kimlikle isteyen sayfa, renk anahtarını uygulayıp dokuyu
     yükleyen motor — ancak gerçek bir pencere gösterebilir. Kırmızı bir
     resim, decal kipinde ve iz bırakmadan (burn = 0) ekranın ortasına
     başlatılıyor; ortası kırmızı olmalı, "hepsini sil"den sonra olmamalı. */
  const spriteProbe = async () => {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sv-smoke-spr-'));
    const px = Buffer.alloc(64 * 64 * 4);
    for (let i = 0; i < px.length; i += 4) { px[i] = 0; px[i + 1] = 0; px[i + 2] = 255; px[i + 3] = 255; } // BGRA: kırmızı
    fs.writeFileSync(path.join(dir, 'kirmizi.png'), require('electron').nativeImage.createFromBitmap(px, { width: 64, height: 64 }).toPNG());
    const ini = path.join(dir, 'milk_img.ini');
    fs.writeFileSync(ini, '[img00]\nimg=kirmizi.png\ninit_1=blendmode = 1; burn = 0; sx = 0.3; sy = 0.3;\n');
    /* ini'yi ANA SÜREÇ okuyor ve `send` ayarı yalnız pencereye yolluyor:
       dosya bellekteki ayara da, geçici olarak, yazılıyor. Öz testte ayar
       kaydı kapalı; diske bir şey gitmiyor ve sonda eski hâline dönüyor. */
    const prevCtl = currentConfig && currentConfig.milkdropControl;
    currentConfig = Object.assign({}, currentConfig, { milkdropControl: Object.assign({}, prevCtl, { spriteFile: ini }) });
    send({ visualizer: Object.assign({}, base.visualizer, { type: 'milkdrop' }),
      layers: [{ id: 'ly_smoke_md', kind: 'visualizer', type: 'milkdrop', enabled: true, settings: {} }],
      layerStack: Object.assign({}, base.layerStack, { enabled: true }),
      milkdrop: Object.assign({}, base.milkdrop, { autoNext: 0, autoNextBars: 0, hardCut: 'off' }),
      postfx: [], background: { type: 'solid', solidColor: '#000000' } });
    await wait(900);
    const sample = (what) => wc.executeJavaScript(`new Promise(function (done) {
      requestAnimationFrame(function () {
        var s = window.SVStage && window.SVStage.stack();
        var e = s && s.entries.filter(function (x) { return x.mode && x.mode.gl2; })[0];
        if (!e) return done({ hata: 'layer' });
        var c = e.canvas;
        var q = window.__sprSample || (window.__sprSample = document.createElement('canvas'));
        q.width = 8; q.height = 8;
        var x = q.getContext('2d', { willReadFrequently: true });
        x.clearRect(0, 0, 8, 8);
        x.drawImage(c, c.width / 2 - 4, c.height / 2 - 4, 8, 8, 0, 0, 8, 8);
        var d = x.getImageData(0, 0, 8, 8).data, r = 0, g = 0, b = 0;
        for (var i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        var n = d.length / 4;
        done({ what: ${JSON.stringify(what)}, live: e.mode.spritesLive ? e.mode.spritesLive() : null,
          rgb: [Math.round(r / n), Math.round(g / n), Math.round(b / n)] });
      });
    })`);
    const before = await sample('before');
    const launched = spriteCommand({ op: 'launch', num: '00' });
    await wait(700);
    const on = await sample('on');
    const killed = spriteCommand({ op: 'all' });
    await wait(700);
    const off = await sample('off');
    currentConfig = Object.assign({}, currentConfig, { milkdropControl: prevCtl });
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* geçici */ }
    return { launched, killed, before, on, off };
  };
  spr = await spriteProbe();
  } finally { smokeHoldEnd(); }
  console.log('[SMOKE] sprite: ' + JSON.stringify(spr));
  {
    const red = (p) => p && p.rgb && p.rgb[0] >= 200 && p.rgb[1] <= 60 && p.rgb[2] <= 60;
    if (!spr.launched || !spr.launched.ok) errors.push('sprite: the launch was refused (' + JSON.stringify(spr.launched) + ')');
    else if (red(spr.before)) errors.push('sprite: the picture was already red, nothing was measured');
    else {
      if (!spr.on || !spr.on.live || spr.on.live.length !== 1) errors.push('sprite: the engine is not running the sprite (' + JSON.stringify(spr.on) + ')');
      if (!red(spr.on)) errors.push('sprite: the sprite did not reach the screen (' + JSON.stringify(spr.on && spr.on.rgb) + ')');
      if (!spr.off || !spr.off.live || spr.off.live.length !== 0) errors.push('sprite: removing all left a sprite running');
      if (red(spr.off)) errors.push('sprite: the sprite stayed on screen after it was removed');
    }
  }

  /* --- MilkDrop küçük resmi (#575) ---
     Zincirin tamamı yalnız gerçek uygulamada görünüyor: reçetenin özeti
     (paketlenmiş uygulamada asar'ın içindeki dosyalar), kuyruk, gizli
     pencere, `sv-thumb:` protokolü ve panelin CSP'si. Yerleşik bir preset
     çiziliyor — öz testte küçük resim klasörü geçici bir klasör, kullanıcının
     verisine yazılmıyor — ve panelde bir <img> ile geri okunuyor. */
  const thumbProbe = async () => {
    try {
      await presetsStore.warm();
      const b = milkdropBuiltins()[0];
      if (!b) return { hata: 'yerleşik preset yok' };
      const key = thumbKeyOf(b.source, thumbTextureLib());
      const file = path.join(thumbDir(), key + '.webp');
      const t0 = Date.now();
      thumbQueue().request([{ id: b.id, key, source: b.source }]);
      for (let i = 0; i < 120 && !fs.existsSync(file); i++) await wait(250);
      const ms = Date.now() - t0;
      if (!fs.existsSync(file)) return { hata: 'dosya yazılmadı', ms };
      const head = fs.readFileSync(file).subarray(0, 12).toString('latin1');
      const img = adminWin && !adminWin.isDestroyed() ? await adminWin.webContents.executeJavaScript(`new Promise(function (done) {
        var i = new Image();
        i.onload = function () { done({ w: i.naturalWidth, h: i.naturalHeight }); };
        i.onerror = function () { done({ hata: 'yüklenmedi' }); };
        i.src = ${JSON.stringify('sv-thumb://t/' + key + '.webp')};
      })`) : { hata: 'panel yok' };
      return { ms, bytes: fs.statSync(file).size, webp: head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP', img };
    } catch (e) {
      return { hata: String((e && e.message) || e) };
    }
  };
  const th = await thumbProbe();
  console.log('[SMOKE] küçük resim: ' + JSON.stringify(th));
  if (th.hata) errors.push('thumbnail: ' + th.hata);
  else {
    if (!th.webp) errors.push('thumbnail: the file is not a WebP');
    if (!th.img || th.img.w !== mdThumbs.RECIPE.thumbW || th.img.h !== mdThumbs.RECIPE.thumbH) {
      errors.push('thumbnail: the panel could not show it (' + JSON.stringify(th.img) + ')');
    }
  }

  /* --- Rasterizer denemesi (--smoke-raster) ---
     Aynı 2D arkaplanı iki tuvale çizer: biri willReadFrequently (yazılım
     rasterizer), diğeri normal (GPU). Piksel farkı, katman refactoru
     sonrası dışa aktarımdaki küçük değişimin kaynağını gösterir. */
  if (process.argv.includes('--smoke-raster')) {
    const probe = await wc.executeJavaScript(`(function(){
      var W = 640, H = 360;
      function make(readFreq){
        var c = document.createElement('canvas');
        c.width = W; c.height = H;
        return c.getContext('2d', readFreq ? { willReadFrequently: true } : undefined);
      }
      var cfg = window.SV.defaultConfig();
      var out = {};
      ['corridor','nebula','spiral'].forEach(function(name){
        var A = make(true), B = make(false);
        var ma = new window.SVBackgrounds[name]();
        var mb = new window.SVBackgrounds[name]();
        var fakeAudio = { level: 0.4, bass: 0.6, mid: 0.3, treble: 0.2, ready: true,
          getBars: function(n){ var a = new Float32Array(n); for (var i=0;i<n;i++) a[i]=0.5; return a; },
          timeBytes: new Uint8Array(2048) };
        ma.draw(A, fakeAudio, cfg, 1.5, W, H, 1/60);
        mb.draw(B, fakeAudio, cfg, 1.5, W, H, 1/60);
        var da = A.getImageData(0,0,W,H).data;
        var db = B.getImageData(0,0,W,H).data;
        var diff = 0, maxd = 0, n = 0;
        for (var i=0;i<da.length;i+=4){
          for (var k=0;k<3;k++){
            var d = Math.abs(da[i+k]-db[i+k]);
            if (d) { diff += d; n++; if (d > maxd) maxd = d; }
          }
        }
        out[name] = { farkliKanal: n, ortalamaFark: n ? +(diff/n).toFixed(2) : 0, enBuyukFark: maxd };
      });
      return out;
    })()`);
    console.log('[SMOKE] rasterizer farkı (yazılım vs GPU): ' + JSON.stringify(probe));
  }

  /* Son-işlem zinciri: her efekt gerçek GPU'da derleniyor ve çıktı üretiyor mu?
     Kaynak olarak bilinen bir desen verilir; efekt sonrası kare hem SİYAH
     olmamalı hem de (kimlik efekti olmadığı için) kaynaktan farklı olmalı. */
  const fxReport = await wc.executeJavaScript(`(function(){
    if (!window.SVPostFX) return [{ id: 'HOST', ok: false, error: 'SVPostFX yok' }];
    var W = 160, H = 90;
    // kaynak: renkli köşegen desen (her efektin ısıracağı yapı)
    var src = document.createElement('canvas');
    src.width = W; src.height = H;
    var c = src.getContext('2d');
    var g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ff2020'); g.addColorStop(0.5, '#20ff80'); g.addColorStop(1, '#2040ff');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffffff';
    for (var i = 0; i < 8; i++) c.fillRect(i * 20, 20 + (i % 3) * 18, 9, 30);

    var read = document.createElement('canvas');
    read.width = W; read.height = H;
    var rc = read.getContext('2d', { willReadFrequently: true });
    function stats(canvas){
      rc.clearRect(0, 0, W, H);
      rc.drawImage(canvas, 0, 0, W, H);
      var d = rc.getImageData(0, 0, W, H).data;
      var sum = 0, nonzero = 0;
      for (var i = 0; i < d.length; i += 4) {
        var v = d[i] + d[i+1] + d[i+2];
        sum += v;
        if (v > 12) nonzero++;
      }
      return { avg: sum / (d.length / 4) / 3, lit: nonzero / (d.length / 4) };
    }
    var srcStats = stats(src);

    var audio = { level: 0.5, bass: 0.7, mid: 0.4, treble: 0.3 };
    var out = [];
    var ids = window.SVPostFX.EFFECT_IDS;
    for (var k = 0; k < ids.length; k++) {
      var type = ids[k];
      var fx = new window.SVPostFX.PostFX();
      try {
        fx.resize(W, H);
        var entry = window.SVPostFX.defaultChainEntry(type);
        fx.setChain([entry]);
        if (!fx.hasWork()) { out.push({ id: type, ok: false, error: 'zincir boş' }); fx.dispose(); continue; }
        var ok = fx.render(src, audio, 1.25, 1/60);
        var s = ok ? stats(fx.canvas) : null;
        out.push({
          id: type,
          ok: !!ok && !!s && s.lit > 0.02,
          lit: s ? +s.lit.toFixed(3) : 0,
          avg: s ? +s.avg.toFixed(1) : 0,
          srcAvg: +srcStats.avg.toFixed(1)
        });
      } catch (e) {
        out.push({ id: type, ok: false, error: e.message });
      }
      fx.dispose();
    }
    return out;
  })()`);
  let fxFail = 0;
  for (const r of fxReport) {
    if (!r.ok) { fxFail++; errors.push('postfx ' + r.id + ': ' + (r.error || 'çıktı boş/siyah')); }
  }
  console.log('[SMOKE] post-fx: ' + fxReport.length + ' efekt, ' + (fxReport.length - fxFail) + ' çalışıyor');
  fxReport.forEach((r) => console.log('[SMOKE]   ' + (r.ok ? '✓' : '✗') + ' ' + r.id + (r.ok ? ' (dolu %' + Math.round(r.lit * 100) + ', parlaklık ' + r.avg + ' / kaynak ' + r.srcAvg + ')' : ' — ' + (r.error || 'boş'))));


  /* Sahne geçişleri: her geçiş türü gerçekten iki kareyi birleştiriyor mu?

     Maske matematiği tests/transition.test.js'te ölçülüyor; burada ölçülen
     şey birleştiricinin TUVAL tarafı: p=0'da çıktı giden karenin, p=1'de
     gelen karenin aynısı olmalı, arada ise ikisinden de farklı bir şey
     üretmeli. Bir geçişin sessizce hiçbir şey yapmaması tam olarak bu üçlü
     kontrolle yakalanır. */
  const transReport = await wc.executeJavaScript(`(function(){
    if (!window.SVTransition) return [{ id: 'HOST', ok: false, error: 'modül yok' }];
    var T = window.SVTransition;
    var W = 96, H = 64;
    function solid(rgb) {
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d');
      x.fillStyle = rgb;
      x.fillRect(0, 0, W, H);
      return c;
    }
    var from = (function () {
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#ff2200');
      g.addColorStop(1, '#220000');
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      return c;
    })();
    var to = solid('#0044ff');
    var out = document.createElement('canvas');
    out.width = W; out.height = H;
    var octx = out.getContext('2d');
    var read = document.createElement('canvas');
    read.width = W; read.height = H;
    var rctx = read.getContext('2d', { willReadFrequently: true });

    function avg() {
      rctx.clearRect(0, 0, W, H);
      rctx.drawImage(out, 0, 0);
      var d = rctx.getImageData(0, 0, W, H).data;
      var r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) { r += d[i]; g += d[i+1]; b += d[i+2]; n++; }
      return [Math.round(r/n), Math.round(g/n), Math.round(b/n)];
    }

    // Uçların ölçütü sabit bir eşik değil, kaynakların kendi ortalamaları
    octx.clearRect(0, 0, W, H); octx.drawImage(from, 0, 0);
    var avgFrom = avg();
    octx.clearRect(0, 0, W, H); octx.drawImage(to, 0, 0);
    var avgTo = avg();
    function dist(a, b) { return Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]) + Math.abs(a[2]-b[2]); }

    var comp = new T.Compositor();
    var res = [];
    T.TRANSITION_IDS.forEach(function (id) {
      try {
        var def = T.TRANSITIONS[id];
        var o = {};
        (def.params || []).forEach(function (p) { o[p.name] = p.default; });
        comp.compose(octx, from, to, W, H, id, 0, o);
        var a0 = avg();
        comp.compose(octx, from, to, W, H, id, 1, o);
        var a1 = avg();
        comp.compose(octx, from, to, W, H, id, 0.5, o);
        var mid = avg();
        var startOk = dist(a0, avgFrom) < 12;
        var endOk = dist(a1, avgTo) < 12;
        // Ortada ikisinden de ayrışmalı (kesme hariç: o zaten sıçrar)
        var midOk = id === 'cut' ? true : (dist(mid, a0) > 14 && dist(mid, a1) > 14);
        var why = '';
        if (!startOk) why = 'p=0 giden kare değil [' + a0.join(' ') + ' yerine ' + avgFrom.join(' ') + ']';
        else if (!endOk) why = 'p=1 gelen kare değil [' + a1.join(' ') + ' yerine ' + avgTo.join(' ') + ']';
        else if (!midOk) why = 'orta kare uçlardan ayrışmıyor [' + mid.join(' ') + ']';
        res.push({ id: id, ok: startOk && endOk && midOk, a0: a0, a1: a1, mid: mid, error: why });
      } catch (e) {
        res.push({ id: id, ok: false, error: String(e && e.message || e) });
      }
    });
    return res;
  })()`);
  const trFail = transReport.filter((r) => !r.ok).length;
  if (trFail) errors.push(trFail + ' geçiş çalışmıyor');
  console.log('[SMOKE] geçişler: ' + transReport.length + ' tür, ' + (transReport.length - trFail) + ' çalışıyor');
  transReport.filter((r) => !r.ok).forEach((r) =>
    console.log('[SMOKE]   ✗ ' + r.id + ' — ' + (r.error || 'bilinmiyor')));

  /* Projeksiyon haritalaması: bükme, kırpma, kenar harmanlama, renk
     düzeltme ve hizalama desenleri GPU'da gerçekten çalışıyor mu?

     Matematiği tests/warp.test.js ölçüyor. Burada ölçülen şey shader
     tarafı: kimlik ayarında çıktı kaynağın aynısı olmalı (haritalama
     kapalıyken görüntü bozulmamalı), köşe çekildiğinde görüntü küçülüp
     kenarlarda siyah kalmalı, kenar harmanlama kenarı karartmalı ve test
     deseni görüntüyü değiştirmeli. */
  const mapReport = await wc.executeJavaScript(`(function(){
    if (!window.SVMapper || !window.SVWarp) return [{ id: 'HOST', ok: false, error: 'modül yok' }];
    var W = 128, H = 96;
    var src = document.createElement('canvas');
    src.width = W; src.height = H;
    var sx = src.getContext('2d');
    sx.fillStyle = '#ffffff'; sx.fillRect(0, 0, W, H);
    sx.fillStyle = '#ff4400'; sx.fillRect(W * 0.25, H * 0.25, W * 0.5, H * 0.5);

    var read = document.createElement('canvas');
    read.width = W; read.height = H;
    var rctx = read.getContext('2d', { willReadFrequently: true });
    function stats(cv) {
      rctx.clearRect(0, 0, W, H);
      rctx.drawImage(cv, 0, 0, W, H);
      var d = rctx.getImageData(0, 0, W, H).data;
      var sum = 0, lit = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) {
        var l = (d[i] + d[i+1] + d[i+2]) / 3;
        sum += l; if (l > 8) lit++; n++;
      }
      return { avg: Math.round(sum / n), lit: lit / n };
    }

    var m = new window.SVMapper.Mapper();
    m.resize(W, H);
    var base = stats(src);
    var res = [];
    function check(id, build, verify) {
      try {
        var out = window.SVWarp.defaultOutput();
        out.enabled = true;
        build(out);
        var drew = m.render(src, out);
        if (!drew) { res.push({ id: id, ok: false, error: 'render atlandı (kimlik sayıldı?)' }); return; }
        var st = stats(m.canvas);
        var why = verify(st, base);
        res.push({ id: id, ok: !why, error: why || '', avg: st.avg, lit: Math.round(st.lit * 100) });
      } catch (e) {
        res.push({ id: id, ok: false, error: String(e && e.message || e) });
      }
    }

    // Kimlik: render() hiç çalışmamalı, çağıran kaynağı doğrudan kullanır
    try {
      var idOut = window.SVWarp.defaultOutput();
      idOut.enabled = true;
      var skipped = m.render(src, idOut) === false;
      res.push({ id: 'kimlik-atlanır', ok: skipped, error: skipped ? '' : 'kimlik ayarda gereksiz render' });
    } catch (e) { res.push({ id: 'kimlik-atlanır', ok: false, error: String(e) }); }

    check('köşe-düzeltme', function (o) {
      o.corners = [[0.15, 0.1], [0.9, 0.05], [0.85, 0.95], [0.1, 0.85]];
    }, function (st, b) {
      // Dörtgen küçüldü: kenarlarda siyah kalmalı, dolu oran düşmeli
      if (st.lit >= b.lit - 0.05) return 'görüntü küçülmedi (dolu %' + Math.round(st.lit * 100) + ')';
      if (st.lit < 0.3) return 'görüntü kayboldu';
      return '';
    });

    check('ağ-bükme', function (o) {
      o.mesh = window.SVWarp.identityGrid(3, 3);
      o.mesh.pts[(1 * 3 + 1) * 2 + 1] = 0.75;  // orta noktayı aşağı çek
    }, function (st) {
      if (st.lit < 0.5) return 'bükmede görüntü kayboldu';
      return '';
    });

    check('kenar-harmanlama', function (o) {
      o.edges = { left: 0.3, right: 0.3, top: 0.3, bottom: 0.3, gamma: 1 };
    }, function (st, b) {
      if (st.avg >= b.avg - 12) return 'kenarlar kararmadı (' + st.avg + ' / ' + b.avg + ')';
      return '';
    });

    check('renk-düzeltme', function (o) {
      o.color = { brightness: 0.45, contrast: 1, gamma: 1, r: 1, g: 1, b: 1 };
    }, function (st, b) {
      if (st.avg >= b.avg - 30) return 'parlaklık uygulanmadı (' + st.avg + ' / ' + b.avg + ')';
      return '';
    });

    check('kırpma', function (o) {
      o.crop = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    }, function (st) {
      // Yalnızca turuncu kare kalmalı: ortalama belirgin değişir
      if (st.lit < 0.9) return 'kırpma sonrası boşluk var';
      return '';
    });

    check('maske', function (o) {
      o.masks = [[[0.0, 0.0], [0.5, 0.0], [0.5, 1.0], [0.0, 1.0]]];
    }, function (st, b) {
      if (st.lit > b.lit - 0.3) return 'maske uygulanmadı (dolu %' + Math.round(st.lit * 100) + ')';
      return '';
    });

    ['grid', 'cross', 'bars', 'circle'].forEach(function (pat) {
      check('desen-' + pat, function (o) { o.testPattern = pat; }, function (st, b) {
        if (Math.abs(st.avg - b.avg) < 6) return 'desen görüntüyü değiştirmedi';
        return '';
      });
    });

    m.dispose();
    return res;
  })()`);
  const mapFail = mapReport.filter((r) => !r.ok).length;
  if (mapFail) errors.push(mapFail + ' haritalama kontrolü başarısız');
  console.log('[SMOKE] haritalama: ' + mapReport.length + ' kontrol, ' + (mapReport.length - mapFail) + ' geçti');
  mapReport.filter((r) => !r.ok).forEach((r) =>
    console.log('[SMOKE]   ✗ ' + r.id + ' — ' + (r.error || 'bilinmiyor')));
  /* 3B geometri motoru: katalogtaki HER formül ağ kuruyor ve gerçekten
     çiziliyor mu? Formül sayısı reklam malzemesi olmaya elverişli olduğu
     için burada tek tek çizdirilip boş olmadıkları ölçülür. */
  const geoReport = await wc.executeJavaScript(`(function(){
    if (!window.SVFormulas || !window.SVModes.geometry) return [{ key: 'HOST', ok: false, error: 'motor yok' }];
    var W = 200, H = 140;
    var target = document.createElement('canvas');
    target.width = W; target.height = H;
    // Okuma AYRI bir tuvalde yapılır; hedefin kendi bağlamında
    // clearRect yapmak motorun az önce çizdiğini silerdi.
    var readCv = document.createElement('canvas');
    readCv.width = W; readCv.height = H;
    var read = readCv.getContext('2d', { willReadFrequently: true });
    var geo = new window.SVModes.geometry(target);
    if (!geo.gl || !geo.prog) return [{ key: 'INIT', family: '-', ok: false, error: 'WebGL2 bağlamı ya da program kurulamadı' }];
    var audio = {
      level: 0.5, bass: 0.7, mid: 0.4, treble: 0.3, ready: true,
      getBars: function(n){ var a = new Float32Array(n); for (var i=0;i<n;i++) a[i] = 0.3 + 0.5*Math.sin(i*0.05); return a; },
      timeBytes: new Uint8Array(2048)
    };
    var out = [];
    // Katı geometri ailesi de aynı taramadan geçmeli
    var cat = window.SVFormulas.catalog()
      .concat(window.SVSolids ? window.SVSolids.catalog() : []);
    for (var i = 0; i < cat.length; i++) {
      var e = cat[i];
      var cfg = window.SV.defaultConfig();
      cfg.geometry.family = e.family;
      cfg.geometry.formula = e.key;
      cfg.geometry.params = {};
      /* Aileye uygun çizim modu. Katılarda nokta bulutu üretenler (IFS)
         nokta, ağ üretenler tel kafes ister — yüzey kipinde bir L-sistem
         çizgisinin üçgeni yok ve ekran boş kalırdı. */
      if (e.family === 'solid') {
        cfg.geometry.render = /^ifs/.test(e.key) ? 'points' : 'wireframe';
      } else {
        cfg.geometry.render = e.family === 'surface' ? 'wireframe' : 'points';
      }
      cfg.geometry.attractorPoints = 4000;
      cfg.geometry.resolution = e.family === 'surface' ? 40 : 24;
      try {
        geo.draw(audio, cfg, 1.7, 1/60);
        read.clearRect(0,0,W,H);
        read.drawImage(target, 0, 0);
        var d = read.getImageData(0,0,W,H).data;
        var lit = 0;
        for (var k = 0; k < d.length; k += 4) if (d[k+3] > 8 && (d[k]+d[k+1]+d[k+2]) > 12) lit++;
        var frac = lit / (d.length/4);
        out.push({ key: e.key, family: e.family, accuracy: e.accuracy, ok: frac > 0.0008, lit: +frac.toFixed(4) });
      } catch (err) {
        out.push({ key: e.key, family: e.family, ok: false, error: err.message });
      }
    }
    geo.dispose();
    return out;
  })()`);
  {
    let bad = geoReport.filter((r) => !r.ok);
    const byFam = {};
    geoReport.forEach((r) => { byFam[r.family] = (byFam[r.family] || 0) + 1; });
    console.log('[SMOKE] 3B geometri: ' + geoReport.length + ' formül (' +
      Object.keys(byFam).map((k) => k + ':' + byFam[k]).join(', ') + '), ' +
      (geoReport.length - bad.length) + ' çiziliyor');
    bad.forEach((r) => console.log('[SMOKE]   ✗ ' + r.family + '/' + r.key + ' — ' + (r.error || 'boş kare')));
    bad.forEach((r) => errors.push('geometry ' + r.family + '/' + r.key + ': ' + (r.error || 'boş kare')));
  }

  // Studio shader motoru: yerleşik presetlerin hepsi derleniyor mu?
  const shaderReport = await wc.executeJavaScript(`(function(){
    try {
      var host = new window.SVShaderHost({});
      host.resize(160, 90);
      var out = [];
      for (var i = 0; i < window.SVPresets.BUILTIN.length; i++) {
        var p = window.SVPresets.BUILTIN[i];
        /* Yerleşik havuzda artık yalnız shader yok: MilkDrop presetleri de
           orada (kendi motorları çalıştırıyor, GLSL'leri yok). Boş kaynağı
           Studio host'una vermek "mainImage bulunamadı" veriyordu. */
        if (p.engine !== 'shader') continue;
        var r = host.setSource(p.shader, p.controls);
        out.push({ id: p.id, ok: !!r.ok, error: r.ok ? null : (r.error && r.error.message) });
      }
      host.dispose();
      return out;
    } catch (e) { return [{ id: 'HOST', ok: false, error: e.message }]; }
  })()`);
  for (const r of shaderReport) {
    console.log('[SMOKE] shader ' + r.id + ': ' + (r.ok ? 'OK' : 'FAIL — ' + r.error));
    if (!r.ok) errors.push('shader ' + r.id + ': ' + r.error);
  }

  // --- Yönetici paneli: her kategori hatasız çiziliyor mu? ---
  if (adminWin && !adminWin.isDestroyed()) {
    const awc = adminWin.webContents;
    const adminErrors = [];
    awc.on('console-message', (e) => {
    const c = consoleInfo(e);
      if (isConsoleNoise(c.message)) return;
      if (c.warnOrWorse) adminErrors.push(c.message);
    });
    const cats = await awc.executeJavaScript(
      "Array.from(document.querySelectorAll('.nav-item .nav-label')).map(function(n){return n.textContent;})"
    );
    console.log('[SMOKE] admin categories (' + cats.length + '): ' + cats.join(', '));
    for (let i = 0; i < cats.length; i++) {
      await awc.executeJavaScript(
        "(function(){var b=document.querySelectorAll('.nav-item')[" + i + "]; if(b) b.click(); " +
        "return document.querySelectorAll('.sv-content .card').length;})()"
      );
      await wait(320);
      const cards = await awc.executeJavaScript("document.querySelectorAll('.sv-content .card').length");
      console.log('[SMOKE]   ' + cats[i] + ' -> ' + cards + ' kart');
      if (!cards) errors.push('admin category "' + cats[i] + '" rendered 0 cards');
    }

    /* Her bölüm varsayılana döndürülebilmeli.

       Özel paneller kontrollerini kendi modüllerinde kuruyor ve bir zamanlar
       hiçbir yapılandırma kökü bildirmiyorlardı; kök olmayınca sıfırlama
       düğmesi de çıkmıyordu. Burada bildirilen köklerin gerçekten
       varsayılanlarda karşılığı olup olmadığı denetleniyor — yanlış yazılmış
       bir kök sessizce yok sayılır ve düğme yine kaybolurdu. */
    const rootCheck = await awc.executeJavaScript(
      '(function(){ var api = window.SVAdminDebug; if (!api) return { skip: true };' +
      'return api.checkSectionRoots(); })()'
    );
    if (rootCheck && rootCheck.skip) {
      console.log('[SMOKE] section roots: denetim arayüzü yok');
    } else if (rootCheck) {
      console.log('[SMOKE] section roots: ' + rootCheck.withRoots + ' bölüm kök bildiriyor, ' +
        rootCheck.resettable + ' bölüm sıfırlanabilir');
      if (rootCheck.bad && rootCheck.bad.length) {
        errors.push('section roots not in defaults: ' + rootCheck.bad.join(', '));
      }
    }

    /* Mantıksal öznitelikler. el() disabled:false'u disabled="false" diye
       yazıyordu ve HTML'de bu öznitelik VARLIĞIYLA etki ettiği için Kayıt,
       Anlık Görüntü ve MilkDrop içe aktarma düğmeleri hep pasif doğuyordu. */
    const boolCheck = await awc.executeJavaScript(
      '(function(){ var api = window.SVAdminDebug; if (!api || !api.checkBoolAttrs) return { skip: true };' +
      'return api.checkBoolAttrs(); })()'
    );
    if (boolCheck && !boolCheck.skip) {
      const ok = boolCheck.offDisabled === false && boolCheck.onDisabled === true &&
        boolCheck.boxChecked === false && boolCheck.offHasAttr === false;
      console.log('[SMOKE] mantıksal öznitelikler: ' + (ok ? 'doğru' : JSON.stringify(boolCheck)));
      if (!ok) errors.push('boolean attributes broken: ' + JSON.stringify(boolCheck));
    }
    // Studio: yeni shader oluştur, derlensin
    await awc.executeJavaScript(
      "(function(){var b=document.querySelector('[data-cat=\"studio\"]'); if(b) b.click();})()"
    );
    await wait(320);
    const studioProbe = await awc.executeJavaScript(
      "(function(){var b=Array.from(document.querySelectorAll('.studio-toolbar button')).find(function(x){return x.textContent.indexOf('Shader')>=0;});" +
      "if(!b) return {ok:false,why:'shader button missing'}; b.click(); return {ok:true};})()"
    );
    await wait(600);
    const studioState = await awc.executeJavaScript(
      "(function(){var s=document.getElementById('studioStatus');var c=document.getElementById('studioCode');" +
      "return {status: s?s.textContent:'(yok)', hasEditor: !!c, ok: s? s.className.indexOf('err')<0 : false};})()"
    );
    console.log('[SMOKE] studio: ' + JSON.stringify(studioProbe) + ' ' + JSON.stringify(studioState));
    if (!studioState.hasEditor) errors.push('studio editor did not render');
    if (!studioState.ok) errors.push('studio starter shader failed to compile: ' + studioState.status);

    // Sahne üretici
    const genProbe = await awc.executeJavaScript(
      "(function(){ if(!window.SVSceneGen) return {ok:false}; var r = window.SVSceneGen.generate(); " +
      "return {ok:true, bg:r.bg, vis:r.vis, colors:r.scene.background.gradient.colors.length};})()"
    );
    console.log('[SMOKE] scene generator: ' + JSON.stringify(genProbe));
    if (!genProbe.ok || genProbe.colors !== 5) errors.push('scene generator failed');

    adminErrors.forEach((m) => errors.push('admin: ' + m));
  }

  // --- Çoklu ekran: her seçili ekranda ayrı pencere açılıyor mu? ---
  {
    const all = screen.getAllDisplays().map((d) => d.id);
    openVisualizer(all);
    await wait(1800);
    const opened = Array.from(visualizerWins.keys());
    console.log('[SMOKE] displays=' + all.length + ' opened windows=' + opened.length);
    if (opened.length !== all.length) errors.push('multi-display: ' + opened.length + '/' + all.length + ' windows opened');

    // Tek ekrana dönünce fazlalıklar kapanmalı
    openVisualizer([all[0]]);
    await wait(900);
    const after = Array.from(visualizerWins.keys());
    console.log('[SMOKE] after narrowing to 1 -> ' + after.length + ' window(s)');
    if (after.length !== 1) errors.push('multi-display: narrowing left ' + after.length + ' windows');
  }

  /* --- Kaza koruması ---
     Dört durumu da gerçek pencerede dener, çünkü mantık ana süreçte yaşıyor
     ve birim testiyle erişilemiyor. En kritik olan sonuncusu: koruma AÇIK ve
     ESC KİLİTLİ iken paneldeki Kapat hâlâ çalışmazsa kullanıcı kendi
     ekranına kilitlenir. */
  {
    const prev = {
      protect: currentConfig.power.protect,
      noEsc: currentConfig.power.protectNoEscape,
    };
    const one = screen.getPrimaryDisplay().id;

    // 1) Koruma KAPALI: beklenmedik kapanış kurtarılmamalı (bugünkü davranış)
    currentConfig.power.protect = false;
    openVisualizer([one]);
    await wait(1200);
    let w = visualizerWins.get(one);
    if (w && !w.isDestroyed()) w.close(); // closeVisualizer DEĞİL: kaza taklidi
    await wait(900);
    console.log('[SMOKE] koruma kapalı -> pencere ' + (visualizerWins.has(one) ? 'geri açıldı' : 'kapalı kaldı'));
    if (visualizerWins.has(one)) errors.push('protection: recovered while disabled');

    // 2) Koruma AÇIK: beklenmedik kapanış geri açılmalı
    currentConfig.power.protect = true;
    openVisualizer([one]);
    await wait(1200);
    w = visualizerWins.get(one);
    if (w && !w.isDestroyed()) w.close();
    await wait(1400);
    console.log('[SMOKE] koruma açık -> pencere ' + (visualizerWins.has(one) ? 'geri açıldı' : 'KAPALI KALDI'));
    if (!visualizerWins.has(one)) errors.push('protection: did not recover while enabled');

    // 3) Koruma AÇIK ama kapatma KASITLI: geri açılmamalı
    closeVisualizer(one);
    await wait(1400);
    console.log('[SMOKE] kasıtlı kapatma -> pencere ' + (visualizerWins.has(one) ? 'GERİ AÇILDI' : 'kapalı kaldı'));
    if (visualizerWins.has(one)) errors.push('protection: reopened after an intentional close');

    /* Sentetik ESC. before-input-event yalnızca gerçek giriş olaylarında
       tetiklendiği için tuşu sendInputEvent ile pencereye göndeririz; JS
       tarafında KeyboardEvent uydurmak bu dinleyiciyi çalıştırmaz. */
    const sendEsc = async (win, mods) => {
      win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape', modifiers: mods || [] });
      win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape', modifiers: mods || [] });
      await wait(900);
    };

    /* Panel bu beklemeler sırasında kendi kopyasını geri yollayabiliyor
       (dinamik tema push(true) bütün yapılandırmayı değiştirir). Kilit
       kararı tuş anındaki ana süreç kopyasına bakıyor; pencere açıldıktan
       sonra bayrakları yeniden yazmazsak kullanıcının kayıtlı
       protectNoEscape değeri tuşu ezer. */
    const pinEsc = (locked) => {
      currentConfig.power.protect = true;
      currentConfig.power.protectNoEscape = !!locked;
    };

    // 4) Koruma AÇIK, ESC serbest: ESC kapatmalı
    pinEsc(false);
    openVisualizer([one]);
    await wait(1200);
    pinEsc(false);
    await sendEsc(visualizerWins.get(one));
    console.log('[SMOKE] ESC serbest -> pencere ' + (visualizerWins.has(one) ? 'KAPANMADI' : 'kapandı'));
    if (visualizerWins.has(one)) errors.push('protection: Esc did not close while it was allowed');

    // 5) Koruma AÇIK, ESC kilitli: ESC kapatmamalı
    pinEsc(true);
    openVisualizer([one]);
    await wait(1200);
    pinEsc(true);
    await sendEsc(visualizerWins.get(one));
    console.log('[SMOKE] ESC kilitli -> pencere ' + (visualizerWins.has(one) ? 'açık kaldı' : 'KAPANDI'));
    if (!visualizerWins.has(one)) errors.push('protection: Esc closed the window while the lock was on');

    // 6) Kurtarma kısayolu Ctrl+Alt+Shift+Esc kilidi aşmalı
    if (visualizerWins.has(one)) {
      await sendEsc(visualizerWins.get(one), ['control', 'alt', 'shift']);
      console.log('[SMOKE] Ctrl+Alt+Shift+Esc -> pencere ' + (visualizerWins.has(one) ? 'KAPANMADI' : 'kapandı'));
      if (visualizerWins.has(one)) errors.push('protection: rescue shortcut did not close the window');
    }

    // 7) ESC kilitliyken paneldeki Kapat hâlâ çalışmalı — kilitlenme testi
    currentConfig.power.protectNoEscape = true;
    openVisualizer([one]);
    await wait(1200);
    closeVisualizer(one);
    await wait(1400);
    console.log('[SMOKE] ESC kilitli + panelden kapat -> ' + (visualizerWins.has(one) ? 'KAPANMADI' : 'kapandı'));
    if (visualizerWins.has(one)) errors.push('protection: panel close blocked while Esc was locked - user can be locked out');

    currentConfig.power.protect = prev.protect;
    currentConfig.power.protectNoEscape = prev.noEsc;
  }

  // --- Karartma düğmesi ---
  if (adminWin && !adminWin.isDestroyed()) {
    const awc2 = adminWin.webContents;
    /* Geri yükleme, sahnenin KARARTMADAN ÖNCEKİ haliyle karşılaştırılır.

       Önceki sürüm "arkaplan artık solid değilse geri gelmiştir" diyordu;
       oysa öz test bu noktaya düz renk arkaplanlı bir sahneyle geliyor ve
       doğru çalışan geri yükleme de solid döndürüyordu. Test, uygulamada
       olmayan bir hatayı bildiriyordu. */
    const snap = () => (currentConfig
      ? currentConfig.background.type + '/' + (currentConfig.background.solidColor || '-') +
        '/' + currentConfig.visualizer.type
      : 'yok');
    const pre = snap();
    const before = await awc2.executeJavaScript(
      "(function(){var b=document.getElementById('blackoutBtn'); if(!b) return null; b.click(); return true;})()"
    );
    await wait(400);
    const dark = currentConfig && currentConfig.background.type === 'solid' &&
      currentConfig.background.solidColor === '#000000' && currentConfig.visualizer.type === 'none' &&
      currentConfig.isBlackout === true;
    await awc2.executeJavaScript("document.getElementById('blackoutBtn').click()");
    await wait(400);
    const post = snap();
    const restored = post === pre && currentConfig.isBlackout !== true;
    console.log('[SMOKE] blackout: karart=' + dark + ' geriyükle=' + restored +
      ' (' + pre + ' -> ' + post + ')');
    if (!before) errors.push('blackout button missing');
    else if (!dark) errors.push('blackout did not darken the scene');
    else if (!restored) errors.push('blackout did not restore the scene');
  }

  /* --- Zaman çizelgesi ve klip destesi ---
     Birim testleri modellerin doğru olduğunu gösteriyor; burada ölçülen
     şey modellerin UYGULAMAYA BAĞLI olduğu. Bir IPC kanalını, bir script
     etiketini ya da bir çağrıyı unutmak birim testinden geçer ama üründe
     hiçbir şey çalışmaz. */
  /* Bu denetim açık bir görselleştirici penceresi ister: otomasyonun çizim
     döngüsüne ulaştığı ancak orada ölçülebilir. Önceki koruma denetimi
     pencereleri kapatarak bitiyor, o yüzden burada yeniden açılır. */
  if (adminWin && !adminWin.isDestroyed()) {
    openVisualizer([screen.getPrimaryDisplay().id]);
    await wait(1500);
  }
  if (adminWin && !adminWin.isDestroyed() && anyVisualizerOpen()) {
    const awc5 = adminWin.webContents;
    const vwc = meterWindow().webContents;

    // 1) Modüller her iki pencerede de yüklendi mi?
    const modsAdmin = await awc5.executeJavaScript(
      "[!!window.SVTimeline, !!window.SVClipDeck, !!window.SVShowClock, !!window.SVTimelinePanel, !!window.SVClipDeckPanel, !!window.SVPerformView].join(',')"
    );
    const modsVis = await vwc.executeJavaScript(
      "[!!window.SVTimeline, !!window.SVShowClock].join(',')"
    );
    console.log('[SMOKE] çizelge modülleri panel=' + modsAdmin + ' görselleştirici=' + modsVis);
    if (modsAdmin.indexOf('false') >= 0) errors.push('timeline: modules missing in admin: ' + modsAdmin);
    if (modsVis.indexOf('false') >= 0) errors.push('timeline: modules missing in visualizer: ' + modsVis);

    // 2) Otomasyon çizim döngüsüne ULAŞIYOR mu?
    const setup = await awc5.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      /* Otomasyon elle sahnenin üstüne yazılır. Timeline kullan açıksa
         görselleştirici bileşim dalındadır ve bu sayacı artırmaz. */
      c.timeline.useTimeline = false;
      c.timeline.enabled = true;
      c.timeline.tempo = [{ t: 0, bpm: 120, beatsPerBar: 4 }];
      c.timeline.tracks = [{
        kind: "automation", name: "test",
        target: "visualizer.sensitivity", min: 0.2, max: 0.9,
        keys: [{ t: 0, v: 0 }, { t: 8, v: 1 }]
      }];
      window.SVPanel.apply();
      window.SVTimelinePanel.seek(4);
      /* İlk taşıma kurulumu, Timeline kullan kapalıyken enabled'ı kapatır.
         Otomasyonun çalışması için ölçüm bayrağı kapalı, taşıma açık kalır. */
      if (c.timeline.useTimeline !== true) c.timeline.enabled = true;
      window.SVPanel.apply();
      window.SVTimelinePanel.play();
      return "hazır";
    })()`);
    console.log('[SMOKE] çizelge kurulumu: ' + setup);
    await wait(1500);

    const panelState = await awc5.executeJavaScript('JSON.stringify({ t: window.SVTimelinePanel.transport().time, playing: window.SVTimelinePanel.transport().playing })');
    console.log('[SMOKE] panel taşıma: ' + panelState);
    const ps = JSON.parse(panelState);
    /* Panelin kendi oynatma kafası da ilerlemeli. Görselleştirici çıpadan
       doğru zamanı hesaplarken panel yerinde kalırsa ikisi ayrışır ve
       operatör ekranda gördüğünden başka bir yeri düzenler. */
    if (!(ps.t > 4.2)) errors.push('timeline: panel transport did not advance (t=' + ps.t + ')');
    if (!ps.playing) errors.push('timeline: panel transport is not playing');
    const dbg = await vwc.executeJavaScript('JSON.stringify(window.SVShowDebug || null)');
    console.log('[SMOKE] görselleştirici otomasyon durumu: ' + dbg);
    const st = JSON.parse(dbg || 'null');
    if (!st) errors.push('timeline: SVShowDebug missing in visualizer');
    else {
      if (!st.frames) errors.push('timeline: automation never ran in the visualizer draw loop');
      if (st.applied < 1) errors.push('timeline: automation applied no targets (wiring lost)');
      if (st.missing > 0) errors.push('timeline: automation target not found in config');
      // Oynatma kafası paneldeki taşımayla aynı yerde mi? Çıpa ulaşmazsa 0 kalır.
      if (!(st.time > 3.5)) errors.push('timeline: show clock anchor did not reach the visualizer (t=' + st.time + ')');
    }

    /* 2b) Paneldeki düğmeler gerçekten iş yapıyor mu?

       Kullanıcı "＋ Klip Parçası"nın hiçbir şey yapmadığını bildirdi ve
       haklıydı: model her karede yeniden kuruluyor, eklenen parça bir
       sonraki karede atılıyordu. Model doğruydu, panelin o modele
       TUTUNMASI yanlıştı — hiçbir birim testi bunu yakalayamazdı.

       Bu yüzden burada gerçek düğmeye tıklanır ve sonucun YAPILANDIRMAYA
       yazıldığı doğrulanır. */
    const btnRes = await awc5.executeJavaScript(`(function(){
      /* Parça ve işaret ekleme "Yeni Şerit" menüsünde; menü her seferinde yeniden açılıyor. */
      function clickByText(txt) {
        var opener = document.querySelector("#sections .tl-add");
        if (!opener) return false;
        opener.click();
        var all = document.querySelectorAll(".sv-menu button");
        for (var i = 0; i < all.length; i++) {
          if ((all[i].textContent || "").indexOf(txt) >= 0) { all[i].click(); return true; }
        }
        document.querySelectorAll(".sv-menu").forEach(function (m) { m.remove(); });
        return false;
      }
      var c = window.SVPanel.cfg();
      c.timeline.tracks = [];
      c.timeline.markers = [];
      /* Düğmeler yalnızca GÖRÜNEN kategoride DOM’dadır. Zaman çizelgesi
         Kontrol kategorisinde; oraya geçmeden düğme aranırsa bulunamaz. */
      var navs = document.querySelectorAll(".nav-item");
      for (var n = 0; n < navs.length; n++) {
        var lbl = navs[n].querySelector(".nav-label");
        var txt = lbl ? (lbl.textContent || "") : "";
        if (navs[n].getAttribute("data-cat") === "time") { navs[n].click(); break; }
      }
      window.SVPanel.rerender();

      var out = { clipBtn: false, autoBtn: false, markBtn: false, tracks: 0, autos: 0, marks: 0 };
      out.clipBtn = clickByText("Klip Parçası");
      out.autoBtn = clickByText("Otomasyon Parçası");
      out.markBtn = clickByText("Kafada İşaret");
      var t = window.SVPanel.cfg().timeline;
      out.tracks = (t.tracks || []).length;
      out.autos = (t.tracks || []).filter(function(x){ return x.kind === "automation"; }).length;
      out.marks = (t.markers || []).length;
      return JSON.stringify(out);
    })()`);
    console.log('[SMOKE] panel düğmeleri: ' + btnRes);
    const br = JSON.parse(btnRes);
    if (!br.clipBtn) errors.push('timeline: the add-clip-track button was not found');
    if (!br.autoBtn) errors.push('timeline: the add-automation-track button was not found');
    if (!br.markBtn) errors.push('timeline: the add-marker button was not found');
    if (br.tracks !== 2) errors.push('timeline: add-track buttons did not persist tracks (got ' + br.tracks + ', expected 2)');
    if (br.autos !== 1) errors.push('timeline: the automation track was not created');
    if (br.marks !== 1) errors.push('timeline: the add-marker button did not persist a marker');

    /* 2b-2) BOŞ bir parçaya klip eklenebiliyor mu?

       Kullanıcı "zaman çizelgesi böyle mi çalışmalı?" diye sordu ve haklıydı:
       ilk klibi oluşturmanın hiçbir yolu yoktu. Klip ekleme düğmesi yalnızca
       ZATEN SEÇİLİ bir klip varken çiziliyordu, boş parçada panel "bir klip
       seçin" diyordu ve seçilecek klip yoktu. Çizelge bu haliyle kullanılamaz
       durumdaydı. */
    /* "Yeni Şerit" menüsündeki "Kafada Klip": seçili (yoksa ilk) klip parçasına,
       oynatma kafasına ekliyor. Şeride çift tıklamak da ekliyor; burada düğme sınanıyor. */
    const clipRes = await awc5.executeJavaScript(`(function(){
      var opener = document.querySelector("#sections .tl-add");
      if (opener) opener.click();
      var bs = document.querySelectorAll(".sv-menu button");
      var found = null;
      for (var j = 0; j < bs.length; j++) {
        var tx = bs[j].textContent || "";
        if ((tx.indexOf("Kafada Klip") >= 0 || tx.indexOf("Clip at Playhead") >= 0) && bs[j].title) { found = bs[j]; break; }
      }
      if (!found) return JSON.stringify({ button: false, clips: -1 });
      found.click();
      var t = window.SVPanel.cfg().timeline;
      var clipTracks = (t.tracks || []).filter(function(x){ return x.kind === "clip"; });
      var n = 0;
      for (var k = 0; k < clipTracks.length; k++) n += (clipTracks[k].clips || []).length;
      return JSON.stringify({ button: true, clips: n });
    })()`);
    console.log('[SMOKE] boş parçaya klip: ' + clipRes);
    const cr = JSON.parse(clipRes);
    if (!cr.button) errors.push('timeline: no way to add a clip to an empty track - the timeline is unusable');
    if (cr.clips < 1) errors.push('timeline: the add-clip button did not create a clip (got ' + cr.clips + ')');

    /* Klip parçası eklemek Timeline kullan'ı açar. Deste ve Otomatik VJ
       elle sahneye yazar; bayrak açıkken bu yazı klibin kopyasına gider
       ve ölçülen geçiş ile katman türleri hemen geri alınır. */
    const tlBack = await awc5.executeJavaScript(`(function(){
      if (window.SVTimelinePanel && window.SVTimelinePanel.useTimeline) window.SVTimelinePanel.useTimeline(false);
      else {
        var c = window.SVPanel.cfg();
        if (c.timeline) c.timeline.useTimeline = false;
        window.SVPanel.apply();
      }
      return window.SVPanel.cfg().timeline.useTimeline === true;
    })()`);
    console.log('[SMOKE] timeline kullan ölçümden önce: ' + (tlBack ? 'açık kaldı' : 'kapalı'));
    if (tlBack) errors.push('timeline: Use Timeline stayed on after the hand-scene probes');

    /* 2c) Kaynak seçici var olan sahneleri listeliyor mu?
       Kullanıcının sahne kimliği ezberlemesi gerekmemeli. */
    const pickRes = await awc5.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.scenes = [{ id: "sc_test", name: "Deneme Sahnesi", data: {} }];
      c.clipdeck.enabled = true;
      c.clipdeck.decks = [{ id: "deck", name: "A", rows: 2, cols: 2, rowNames: {},
        slots: [{ row: 0, col: 0, type: "scene", ref: "", name: "T" }] }];
      window.SVPanel.rerender();
      var opts = window.SVClipDeckPanel && window.SVClipDeckPanel.refOptions
        ? window.SVClipDeckPanel.refOptions("scene") : null;
      var pal = window.SVClipDeckPanel && window.SVClipDeckPanel.refOptions
        ? window.SVClipDeckPanel.refOptions("palette") : null;
      var tpl = window.SVClipDeckPanel && window.SVClipDeckPanel.refOptions
        ? window.SVClipDeckPanel.refOptions("preset") : null;
      return JSON.stringify({
        scenes: opts ? opts.length : -1,
        sceneLabel: opts && opts.length ? opts[0][1] : "",
        palettes: pal ? pal.length : -1,
        templates: tpl ? tpl.length : -1
      });
    })()`);
    console.log('[SMOKE] kaynak seçici: ' + pickRes);
    const pk = JSON.parse(pickRes);
    if (pk.scenes !== 1) errors.push('source picker: saved scenes are not listed (got ' + pk.scenes + ')');
    if (pk.sceneLabel !== 'Deneme Sahnesi') errors.push('source picker: scene is listed by id rather than by name');
    if (!(pk.palettes > 10)) errors.push('source picker: color presets are not listed (got ' + pk.palettes + ')');
    if (!(pk.templates > 10)) errors.push('source picker: templates are not listed (got ' + pk.templates + ')');

    // 3) Klip destesi ölçüye hizalı ateşliyor mu?
    const deckRes = await awc5.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.clipdeck.enabled = true;
      c.clipdeck.decks = [{ id: "deck", name: "A", rows: 2, cols: 2, rowNames: {},
        slots: [{ row: 0, col: 0, type: "scene", ref: "yok", quantize: "bar", name: "T" }] }];
      window.SVPanel.apply();
      var e = window.SVClipDeckPanel.engine();
      e.decks = c.clipdeck.decks.map(window.SVClipDeck.makeDeck);
      var tr = window.SVTimelinePanel.transport();
      var fired = 0;
      e.on(function(t){ if (t === "fire") fired++; });
      e.launch("deck", 0, 0, tr.time, tr.tl.tempo);
      var armedAt = e.armed.length ? e.armed[0].at : -1;
      var beat = window.SVTimeline.secondsToBeats(tr.tl.tempo, armedAt);
      // 120bpm 4/4: ölçü 4 vuruş. Hazırlık tam ölçü sınırına düşmeli.
      var onBar = Math.abs(beat / 4 - Math.round(beat / 4)) < 1e-6;
      return JSON.stringify({ armed: e.armed.length, armedAt: armedAt, beat: beat, onBar: onBar });
    })()`);
    console.log('[SMOKE] deste hazırlığı: ' + deckRes);
    const dr = JSON.parse(deckRes);
    if (dr.armed !== 1) errors.push('clipdeck: launch did not arm a slot');
    if (!dr.onBar) errors.push('clipdeck: quantised launch did not land on a bar line (beat=' + dr.beat + ')');

    await wait(2600);
    const fireRes = await awc5.executeJavaScript(
      'JSON.stringify({ active: window.SVClipDeckPanel.engine().activeSlots().length, armed: window.SVClipDeckPanel.engine().armed.length })'
    );
    console.log('[SMOKE] deste ateşleme: ' + fireRes);
    const fr = JSON.parse(fireRes);
    if (fr.active < 1) errors.push('clipdeck: armed slot never fired');

    /* 4) Deste, kullanıcının geçiş ayarını KALICI olarak ezmiyor mu?
       Kesme yalnız o gönderimde. applyScene gönderdikten hemen sonra
       kullanıcının geçişini geri koyar; panelde kesme kalmaz. Sahne
       verisinde geçiş yoksa varsayılan süre kullanıcınınkinin yerine
       geçmemeli. */
    const transRes = await awc5.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.transition.enabled = true;
      c.transition.duration = 1.75;
      var before = { enabled: c.transition.enabled, duration: c.transition.duration };
      var sent = [];
      var preview = window.SVPreview;
      var origSet = preview && preview.setConfig;
      if (origSet) {
        preview.setConfig = function(next) {
          var t = next && next.transition;
          if (t) sent.push({ enabled: t.enabled === true, duration: t.duration });
          return origSet.apply(this, arguments);
        };
      }
      var dp = window.SVClipDeckPanel;
      try {
        dp.engine().emit("fire", { deckId: "deck", slot: { type: "scene", ref: "sc_test", row: 0, col: 0 }, fade: 0, transition: "cut", at: 0 });
      } finally {
        if (origSet) preview.setConfig = origSet;
      }
      var after = { enabled: c.transition.enabled, duration: c.transition.duration };
      return JSON.stringify({ before: before, sent: sent, after: after });
    })()`);
    /* Eski yol geri vermeyi zamanlayıcıya bırakıyordu. Hâlâ sonradan
       ezilmediğini görmek için kısa beklenir. */
    await wait(700);
    const afterRes = await awc5.executeJavaScript(
      'JSON.stringify({ enabled: window.SVPanel.cfg().transition.enabled, duration: window.SVPanel.cfg().transition.duration })'
    );
    console.log('[SMOKE] geçiş ayarı koruması: ' + transRes + ' -> ' + afterRes);
    const tx = JSON.parse(transRes);
    const ax = JSON.parse(afterRes);
    if (!tx.sent || !tx.sent.some(function (s) { return s.enabled === false; })) errors.push('clipdeck: a cut slot did not take over the transition');
    if (tx.after.enabled !== true || Math.abs(tx.after.duration - 1.75) > 1e-6) errors.push('clipdeck: the user transition was not restored after the cut (got ' + tx.after.duration + ')');
    if (ax.enabled !== true) errors.push('clipdeck: the user transition setting was NOT restored after the fade');
    if (Math.abs(ax.duration - 1.75) > 1e-6) errors.push('clipdeck: the user transition duration was not restored (got ' + ax.duration + ')');

    // Kurulumu geri al — sonraki denetimler temiz yapılandırma bekliyor
    await awc5.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      window.SVClipDeckPanel.engine().stopAll();
      window.SVTimelinePanel.transport().stop();
      c.timeline.enabled = false; c.timeline.tracks = []; c.timeline.markers = [];
      c.scenes = [];
      c.clipdeck.enabled = false;
      window.SVPanel.apply();
      return 1;
    })()`);
    await wait(400);
  }

  /* --- Otomatik VJ ---
     Birim testleri seçim ve sıra kurallarını kanıtlıyor. Burada kanıtlanan
     üç şey onların ulaşamadığı yerde: panelin gerçekten uyarı YAZDIĞI,
     değişimin yapılandırmaya ULAŞTIĞI ve metin katmanının SAĞ KALDIĞI.

     Üçü de daha önce sessizce bozuktu ve hiçbiri birim testiyle görülemezdi:
     kayıtlı sahnesi olmayan kullanıcıda özellik hiçbir şey yapmıyor, hiçbir
     şey söylemiyordu; metin katmanı ise spektrum çizerine dönüşüyordu. */
  if (adminWin && !adminWin.isDestroyed()) {
    const awj = adminWin.webContents;

    // Tempo bölümünü ekrana getir (durum satırı ancak çizilince var olur)
    const shown = await awj.executeJavaScript(`(async function(){
      var items = document.querySelectorAll('.nav-item');
      for (var i = 0; i < items.length; i++) {
        items[i].click();
        await new Promise(function(r){ setTimeout(r, 120); });
        if (document.getElementById('autovjStatus')) return i;
      }
      return -1;
    })()`);
    if (shown < 0) errors.push('autovj: the status line was never rendered');

    /* 1) SESSİZ KALMIYOR: sahne yokken sebebini yazıyor. */
    const warn = await awj.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.scenes = [];
      c.autovj = Object.assign({}, c.autovj, { enabled: true, source: 'scenes' });
      window.SVPanel.apply();
      var el = document.getElementById('autovjStatus');
      /* Uyarı ikonu metinde değil ayrı bir öğe (#665): ikon adı + metin */
      return el ? (el.dataset.icon || '') + '|' + el.textContent : '';
    })()`);
    console.log('[SMOKE] otomatik VJ boş kaynak uyarısı: ' + JSON.stringify(warn));
    if (!warn || warn.indexOf('warning|') !== 0 || warn.length <= 'warning|'.length) {
      errors.push('autovj: no warning shown when the chosen source is empty (silent failure is back)');
    }

    /* 2) METİN KATMANI SAĞ KALIYOR ve TÜM görselleştirici katmanları değişiyor. */
    await awj.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.layerStack = Object.assign({}, c.layerStack, { enabled: true });
      c.layers = [
        { id: 'ly_txt', kind: 'visualizer', type: 'text', enabled: true, settings: {} },
        { id: 'ly_a', kind: 'visualizer', type: 'bars', enabled: true, settings: {} },
        { id: 'ly_b', kind: 'visualizer', type: 'wave', enabled: true, settings: {} }
      ];
      c.autovj = Object.assign({}, c.autovj, {
        enabled: true, source: 'visualizers', unit: 'seconds', interval: 1,
        order: 'sequential', visualizerTargets: 'all'
      });
      window.SVPanel.apply();
      // Panelin yeniden kurulup kurulmadığını anlamak için işaret bırak
      var st = document.getElementById('autovjStatus');
      if (st) st.dataset.svMark = 'kalici';
      window.__svBase = window.SVAutoVJ.counters();
      return 1;
    })()`);
    await wait(1300);
    /* İKİ ÖRNEK, arada zaman var.

       Önce "katman hâlâ başlangıç türünde mi" diye bakılıyordu ve bu YANLIŞ
       bir denetimdi: başlangıç türleri (bars, wave) dolaşım listesinin
       kendisinde de var, dolayısıyla rotasyon oraya denk geldiğinde test
       ürün sağlamken düşüyordu. Paketlenmiş öz test bunu yakaladı.
       Doğru soru "değer şu mu" değil, "ZAMAN İÇİNDE DEĞİŞİYOR MU". */
    const sample1 = await awj.executeJavaScript(`(function(){
      var t = {};
      (window.SVPanel.cfg().layers || []).forEach(function(l){ t[l.id] = l.type; });
      return t.ly_a + '|' + t.ly_b;
    })()`);
    await wait(1300);

    const after = await awj.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      var byId = {};
      (c.layers || []).forEach(function(l){ byId[l.id] = l.type; });
      var st = document.getElementById('autovjStatus');
      return JSON.stringify({
        text: byId.ly_txt,
        a: byId.ly_a,
        b: byId.ly_b,
        status: st ? st.textContent.slice(0, 70) : null,
        pair: byId.ly_a + '|' + byId.ly_b,
        switches: window.SVAutoVJ.counters().switchCount - window.__svBase.switchCount,
        renders: window.SVAutoVJ.counters().panelRenders - window.__svBase.panelRenders
      });
    })()`);
    console.log('[SMOKE] otomatik VJ katman sonucu: ' + after);
    const av = JSON.parse(after);

    if (av.text !== 'text') {
      errors.push('autovj: the text layer was overwritten (type is now ' + av.text + ')');
    }
    /* Değerin ne olduğu değil, DEĞİŞTİĞİ sınanıyor: sıralı kipte iki örnek
       arası mutlaka ilerlemeli. */
    if (av.pair === sample1) {
      errors.push('autovj: the visualizer layers did not change between two samples ('
        + sample1 + ') — the switch never reaches the config');
    }
    /* İki katman FARKLI tür almalı. Aynı türü almaları, iki
       görselleştiriciyi tek görselleştiricinin iki kopyasına çevirir ve
       kullanıcının kurduğu katman düzenini görsel olarak yok eder. */
    if (av.a === av.b) {
      errors.push('autovj: both visualizer layers got the same type ('
        + av.a + ') — a two-layer stack collapses into one');
    }
    /* Panel her değişimde yeniden kurulmamalı: kurulursa kullanıcının o anda
       yaptığı tıklama, yerinden kaldırılmış bir düğüme gider ve düşer. Eski
       kod tam olarak bunu yapıyordu (değişim başına bir render).

       Mutlak sıfır iddia EDİLEMEZ: ışık aygıtı sayısı değişince admin zaten
       tüm paneli yeniden çiziyor. Sınanan şey oran: değişimler yeniden
       kurulumdan çok olmalı. Eski davranışta ikisi eşitti. */
    if (av.switches < 2) {
      errors.push('autovj: only ' + av.switches + ' switch(es) in 2.6s — the loop is not running');
    } else if (av.renders >= av.switches) {
      errors.push('autovj: the panel is rebuilt on every switch again ('
        + av.renders + ' rebuilds for ' + av.switches + ' switches) — clicks will be dropped');
    }
    if (!av.status) errors.push('autovj: the status line went blank while running');

    await awj.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.autovj.enabled = false;
      c.layers = [];
      c.layerStack = Object.assign({}, c.layerStack, { enabled: false });
      window.SVPanel.apply();
      return 1;
    })()`);
    await wait(400);
  }

  /* --- Basıklık düzeltmesi ---
     Matematiği birim testleri kanıtlıyor (tests/aspect.test.js). Burada
     kanıtlanan başka bir şey: ayarın GERÇEKTEN çizim tuvaline ulaştığı.
     Düzeltme, katman yığınının mantıksal boyutunu değiştirerek çalışıyor;
     yapılandırma yolu bir yerde kopsa birim testleri yine geçer, ekranda
     hiçbir şey değişmezdi. Ölçülen şey tuvalin oranı: pencerenin oranı
     çarpı PAR olmalı. */
  if (adminWin && !adminWin.isDestroyed() && anyVisualizerOpen()) {
    const awc6 = adminWin.webContents;
    const vwc6 = meterWindow().webContents;
    const PAR = 1.681;

    await awc6.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.aspect = { enabled: true, outputs: { default: {
        enabled: true, par: ${PAR}, quality: 'quality', pattern: 'circle'
      } } };
      window.SVPanel.apply();
      return 1;
    })()`);
    await wait(900);

    const shot = await vwc6.executeJavaScript(`(function(){
      var cv = document.querySelector('#stage canvas');
      var calib = Array.from(document.querySelectorAll('#stage canvas'))
        .filter(function(c){ return c.style.zIndex === '1001'; }).length;
      return JSON.stringify({
        win: [window.innerWidth, window.innerHeight],
        canvas: cv ? [cv.width, cv.height] : null,
        calib: calib
      });
    })()`);
    console.log('[SMOKE] basıklık düzeltmesi: ' + shot);
    const asp = JSON.parse(shot);
    if (!asp.canvas) {
      errors.push('aspect: no layer canvas in the visualizer');
    } else {
      const want = (asp.win[0] / asp.win[1]) * PAR;
      const got = asp.canvas[0] / asp.canvas[1];
      const off = Math.abs(got - want) / want;
      console.log('[SMOKE] basıklık oranı: beklenen ' + want.toFixed(4) + ', ölçülen ' + got.toFixed(4));
      if (off > 0.02) {
        errors.push('aspect: logical canvas is not reshaped (want ' + want.toFixed(4) + ', got ' + got.toFixed(4) + ')');
      }
      /* Kapalıyken tuval pencereyle aynı oranda olmalı: aksi hâlde yukarıdaki
         ölçüm "her zaman doğru" olur ve hiçbir şey kanıtlamaz. */
      await awc6.executeJavaScript(`(function(){
        var c = window.SVPanel.cfg();
        c.aspect.enabled = false;
        window.SVPanel.apply();
        return 1;
      })()`);
      await wait(700);
      const off2 = await vwc6.executeJavaScript(`(function(){
        var cv = document.querySelector('#stage canvas');
        return cv ? (cv.width / cv.height) / (window.innerWidth / window.innerHeight) : 0;
      })()`);
      console.log('[SMOKE] basıklık kapalı oranı: ' + Number(off2).toFixed(4));
      if (Math.abs(off2 - 1) > 0.02) {
        errors.push('aspect: canvas is still reshaped after switching the correction off (' + off2 + ')');
      }
    }
    if (asp.calib < 1) errors.push('aspect: the calibration pattern was not drawn');

    /* Basıklık düzeltmesi + projeksiyon haritalaması BİRLİKTE.

       İkisinin temiz beste yaptığı akıl yürütmeyle biliniyordu: haritalama
       koordinatları normalleştirilmiş, ağ da tamamen normalleştirilmiş
       uzayda kuruluyor (mapper.js _buildMesh), dolayısıyla kaynak tuvalin
       boyutu değişse de hizalama kaymaz. Ama ağ önbelleğinin imzası kaynak
       boyutunu İÇERMİYOR; yanlış olsaydı belirti tam da burada, boyut
       değişince eskimiş bir ağın kullanılması olurdu. Akıl yürütmek yerine
       ölçülüyor. */
    await awc6.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.aspect = { enabled: true, outputs: { default: {
        enabled: true, par: ${PAR}, quality: 'quality', pattern: 'none'
      } } };
      c.mapping = { enabled: true, outputs: { default: Object.assign(
        window.SVWarp.defaultOutput(),
        { enabled: true, corners: [[0.05, 0.02], [0.97, 0], [1, 0.95], [0, 1]] }
      ) } };
      window.SVPanel.apply();
      return 1;
    })()`);
    await wait(1200);

    const both = await vwc6.executeJavaScript(`(function(){
      var src = document.querySelector('#stage canvas');
      var map = Array.from(document.querySelectorAll('#stage canvas'))
        .filter(function(c){ return c.style.zIndex === '1000'; })[0] || null;
      return JSON.stringify({
        src: src ? [src.width, src.height] : null,
        map: map ? [map.width, map.height] : null
      });
    })()`);
    console.log('[SMOKE] basıklık + haritalama: ' + both);
    const bt = JSON.parse(both);
    if (!bt.map) {
      errors.push('aspect+mapping: the mapper canvas is missing when both stages are on');
    } else if (!bt.src || bt.map[0] !== bt.src[0] || bt.map[1] !== bt.src[1]) {
      /* Haritalayıcı kaynak tuvalin DÜZELTİLMİŞ boyutunu almalı. Eski
         boyutta kalsaydı görüntü haritalama aşamasında yeniden ezilirdi. */
      errors.push('aspect+mapping: the mapper did not follow the corrected canvas size (src '
        + JSON.stringify(bt.src) + ', mapper ' + JSON.stringify(bt.map) + ')');
    }

    await awc6.executeJavaScript(`(function(){
      var c = window.SVPanel.cfg();
      c.aspect = { enabled: false, outputs: {} };
      c.mapping = { enabled: false, outputs: {} };
      window.SVPanel.apply();
      return 1;
    })()`);
    await wait(400);

    // Döndürme ve video duvarı: ayar çıkışın tuvaline ulaşıyor, kapanınca iz bırakmıyor
    const layoutShot = async (layout) => {
      await awc6.executeJavaScript('window.SVPanel.cfg().outputLayout = ' + JSON.stringify(layout) + '; window.SVPanel.apply(); 1');
      await wait(900);
      return JSON.parse(await vwc6.executeJavaScript(`(function(){
        var cv = document.querySelector('#stage canvas');
        var w = document.querySelector('#stage canvas.sv-wall');
        return JSON.stringify({ win: innerWidth / innerHeight, canvas: cv ? cv.width / cv.height : 0, wall: w ? w.width / w.height : 0, turned: document.body.style.transform });
      })()`));
    };
    const off = { rotate: { default: 0 }, wall: { enabled: false }, cells: { default: 'all' } };
    const turned = await layoutShot(Object.assign({}, off, { rotate: { default: 90 } }));
    const walled = await layoutShot(Object.assign({}, off, { wall: { enabled: true, cols: 2, rows: 1, w: 1000, h: 500, gapX: 100, gapY: 0 } }));
    const plain = await layoutShot(off);
    console.log('[SMOKE] döndürme ve duvar: ' + JSON.stringify({ turned, walled, plain }));
    if (Math.abs(turned.canvas * turned.win - 1) > 0.02 || !turned.turned) errors.push('output layout: rotation did not reach the output ' + JSON.stringify(turned));
    if (Math.abs(walled.canvas - 4.2) > 0.05 || Math.abs(walled.wall - walled.win) > 0.02) errors.push('output layout: the video wall is not drawn ' + JSON.stringify(walled));
    if (Math.abs(plain.canvas - plain.win) > 0.02 || plain.wall || plain.turned) errors.push('output layout: traces left after switching off ' + JSON.stringify(plain));
  }
  }

  /* --- İngilizce arayüz denetimi ---
     Panel İngilizceye alınır ve tüm kategorilerde ÇEVRİLMEMİŞ Türkçe metin
     aranır. Modlar ve paneller elle sözlüğe yazıldığı için bir dizeyi
     unutmak çok kolay; bu tarama onu gürültülü hale getirir.
     Kullanıcı içeriği (aygıt adları, sahne adları) taramanın dışında. */
  if (adminWin && !adminWin.isDestroyed()) {
    const awc3 = adminWin.webContents;
    if (!themeOnly) {
    await awc3.executeJavaScript("localStorage.setItem('sv-language','en')");
    awc3.reload();
    await new Promise((r) => awc3.once('did-finish-load', r));
    await wait(1800);

    /* Varsayılan olarak KAPALI gelen bölümleri AÇ. Kapalı bir panel
       yalnızca "şu an kapalı" notunu çizer; içindeki onlarca etiket hiç
       DOM’a girmez ve tarama onları göremez — çevrilmemiş metnin fark
       edilmeden yayına çıkmasının en kolay yolu bu.

       Ana süreçteki currentConfig’i değiştirmek YETMEZ: panel yeniden
       yüklenince ayarları diskteki settings.json’dan okuyor. Bu yüzden
       anahtar panelin KENDİ yapılandırma nesnesinde çevrilir. */
    const opened = await awc3.executeJavaScript(`(function(){
      if (!window.SVPanel) return 'panel yok';
      var c = window.SVPanel.cfg();
      if (!c.timeline || !c.clipdeck || !c.openrgb) return 'bölüm yok';
      c.timeline.enabled = true;
      c.clipdeck.enabled = true;
      /* OpenRGB de varsayılan kapalı: açılmazsa panelin bütün etiketleri
         DOM'a hiç girmez ve çevrilmemiş metin fark edilmeden çıkar. */
      c.openrgb.enabled = true;
      /* Spout/Syphon paneli de varsayilan kapali. Linux'ta bu anahtar
         hicbir sey yapmaz ama panel yine cizilir (orada NEDEN olmadigini
         anlatan metin var) ve o metnin de cevrilmis olmasi gerekir. */
      if (c.textureShare) c.textureShare.enabled = true;
      window.SVPanel.rerender();
      return 'açıldı';
    })()`);
    console.log('[SMOKE] i18n taraması için çizelge/deste: ' + opened);
    if (opened !== 'açıldı') errors.push('i18n scan could not open timeline/clipdeck: ' + opened);
    await wait(900);
    } else {
      for (let i = 0; i < 25; i++) {
        const ok = await awc3.executeJavaScript('!!(window.SVPanel && window.SVPanel.cfg && window.SVPanel.cfg().clipdeck)').catch(() => false);
        if (ok) break;
        await wait(200);
      }
      const openedTheme = await awc3.executeJavaScript(`(function(){
        if (!window.SVPanel) return 'panel yok';
        var c = window.SVPanel.cfg();
        if (!c.timeline || !c.clipdeck || !c.openrgb) return 'bölüm yok';
        c.timeline.enabled = true;
        c.clipdeck.enabled = true;
        c.openrgb.enabled = true;
        if (c.textureShare) c.textureShare.enabled = true;
        window.SVPanel.rerender();
        return 'açıldı';
      })()`);
      console.log('[SMOKE] tema taraması için çizelge/deste: ' + openedTheme);
      if (openedTheme !== 'açıldı') errors.push('theme scan could not open timeline/clipdeck: ' + openedTheme);
      await wait(500);
    }

    /* DOLU PANEL (#777). Öz testin ayarlarında kayıtlı sahne, önizlemeli
       klip hücresi ya da kaynağı seçilmemiş yuva yok; çeviri ve karşıtlık
       taramaları o ekranları hiç görmüyordu (seçili sahnenin alt yazısı
       Aydınlık'ta 3,9:1 kalmıştı, #775). Panelin kendi nesnesine temsilî
       içerik eklenir, seçili sahne görüntüyü değiştirmeyen bir kopyadır;
       tema adımından sonra eski hâline döner. Disk zaten korunuyor. */
    const populated = await awc3.executeJavaScript(`(function(){
      var P = window.SVPanel; if (!P) return { error: 'panel yok' };
      var c = P.cfg();
      // Önceki adımlar başka bir desteyi etkin bırakabiliyor: görünen deste
      var decks = (c.clipdeck && c.clipdeck.decks) || [];
      var deck = decks.filter(function (d) { return d && d.id === c.clipdeck.activeDeck; })[0] || decks[0];
      if (!deck) return { error: 'deste yok' };
      window.__smokePopulateDeck = deck.id;
      window.__smokePopulateBackup = JSON.stringify({ scenes: c.scenes || [], slots: deck.slots || [], rows: deck.rows, cols: deck.cols, active: c._activeSceneId || null });
      // Önceki deste adımı ızgarayı 2x2 bırakıyor; yuvalar ızgaranın içinde kalmalı
      deck.rows = Math.max(+deck.rows || 0, 3);
      deck.cols = Math.max(+deck.cols || 0, 4);
      var same = JSON.parse(JSON.stringify(c)); delete same.scenes;
      var bgScene = function (id, name, bg) {
        var d = JSON.parse(JSON.stringify(same));
        d.background = Object.assign({}, d.background, bg);
        return { id: id, name: name, data: d };
      };
      c.scenes = (c.scenes || []).concat([
        { id: 'smoke-same', name: 'Smoke current', data: same },
        bgScene('smoke-white', 'Smoke white', { type: 'solid', solidColor: '#ffffff' }),
        bgScene('smoke-black', 'Smoke black', { type: 'solid', solidColor: '#000000' }),
        bgScene('smoke-grad', 'Smoke gradient', { type: 'gradient', gradient: { colors: ['#ffffff', '#ffe066', '#00ffff'] } }),
      ]);
      var img = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="white"/></svg>');
      deck.slots = [
        { row: 0, col: 0, name: 'White scene', type: 'scene', ref: 'smoke-white' },
        { row: 0, col: 1, name: 'Black scene', type: 'scene', ref: 'smoke-black' },
        { row: 0, col: 2, name: 'Gradient scene', type: 'scene', ref: 'smoke-grad' },
        { row: 0, col: 3, name: 'White image', type: 'image', ref: img },
        { row: 1, col: 0, name: 'White slot', type: 'palette', ref: 'x', color: '#ffffff' },
        { row: 1, col: 1, name: 'Black slot', type: 'palette', ref: 'x', color: '#000000' },
        { row: 1, col: 2, name: 'No source', type: 'video', ref: '' },
      ];
      P.applyScene('smoke-same');
      P.rerender();
      return { scenes: c.scenes.length, slots: deck.slots.length };
    })()`);
    console.log('[SMOKE] dolu panel: ' + JSON.stringify(populated));
    if (!populated || populated.error) errors.push('populated panel: ' + ((populated && populated.error) || 'no result'));
    await wait(700);
    if (!themeOnly) {
    const openFolds = "(function(){var h=document.querySelectorAll('.sv-content .fold-head:not(.open)');for(var i=0;i<h.length;i++)h[i].click();return h.length;})()";

    const cats = await awc3.executeJavaScript(
      "Array.from(document.querySelectorAll('.nav-item .nav-label')).map(function(n){return n.textContent;})"
    );
    console.log('[SMOKE] EN categories: ' + cats.join(', '));

    const scan = [];
    for (let i = 0; i < cats.length; i++) {
      await awc3.executeJavaScript("(function(){var b=document.querySelectorAll('.nav-item')[" + i + "]; if(b) b.click();})()");
      await wait(340);
      // Katlanır bölümler kapalıyken içerikleri DOM'da yok
      if (await awc3.executeJavaScript(openFolds)) await wait(300);
      const found = await awc3.executeJavaScript(`(function(){
        var skip = 'source-name,audio-state,scene-name,up-name,map-signal,url-field,client-addr,gen-pair,np-live'.split(',');
        var out = [];
        // Yer tutucu ve başlık metinleri de taranır: gözle görünür oldukları
        // halde metin düğümü olmadıkları için kolayca gözden kaçarlar.
        var attrs = document.querySelectorAll('.sv-content [placeholder], .sv-content [title]');
        /* Kullanıcı içeriği (preset, sahne, katman, klip adları) çevrilmez ve
           taranmaz: onu çizen öğe data-user-text (metni ve altı) ya da
           data-user-attr (yalnız title/placeholder) ile işaretlenir. */
        for (var ai = 0; ai < attrs.length; ai++) {
          if (attrs[ai].closest('[data-user-attr],[data-user-text]')) continue;
          var av = (attrs[ai].getAttribute('placeholder') || '') + ' ' + (attrs[ai].getAttribute('title') || '');
          if (/[çğıöşüÇĞİÖŞÜ]/.test(av)) out.push(av.trim().slice(0, 90));
        }
        var walker = document.createTreeWalker(document.getElementById('sections'), NodeFilter.SHOW_TEXT);
        var n;
        while ((n = walker.nextNode())) {
          var text = (n.nodeValue || '').trim();
          if (!text || text.length < 2) continue;
          if (!/[çğıöşüÇĞİÖŞÜ]/.test(text)) continue;
          var el = n.parentElement, skipIt = false;
          while (el && el.id !== 'sections') {
            for (var k = 0; k < skip.length; k++) if (el.classList && el.classList.contains(skip[k])) skipIt = true;
            if (el.tagName === 'OPTION' || el.tagName === 'INPUT') skipIt = true;
            if (el.hasAttribute && el.hasAttribute('data-user-text')) skipIt = true;
            el = el.parentElement;
          }
          if (!skipIt) out.push(text.slice(0, 90));
        }
        return out;
      })()`);
      found.forEach((f) => scan.push(cats[i] + ': ' + f));
    }

    /* Üst uyarı bantları #sections'ın DIŞINDA ve tarama onları hiç görmüyordu.
       Gizli olsalar da metinleri DOM'da; göründükleri an İngilizce olmalılar
       (#564 iki bant ekledi). Değişken içerik atlanır: ses tanılamasının
       ayrıntısı ve başka kopyanın yolu — yol kullanıcının klasör adıdır. */
    const bannerFound = await awc3.executeJavaScript(`(function(){
      var out = [];
      var boxes = document.querySelectorAll('.banner');
      for (var b = 0; b < boxes.length; b++) {
        var walker = document.createTreeWalker(boxes[b], NodeFilter.SHOW_TEXT);
        var n;
        while ((n = walker.nextNode())) {
          var text = (n.nodeValue || '').trim();
          if (text.length < 2 || !/[çğıöşüÇĞİÖŞÜ]/.test(text)) continue;
          var p = n.parentElement;
          if (p && (p.id === 'bannerDetail' || p.classList.contains('copy-path'))) continue;
          out.push(text.slice(0, 90));
        }
      }
      return out;
    })()`);
    bannerFound.forEach((f) => scan.push('bant: ' + f));

    if (scan.length) {
      console.log('[SMOKE] ÇEVRİLMEMİŞ (' + scan.length + '):');
      Array.from(new Set(scan)).slice(0, 40).forEach((s) => console.log('[SMOKE]   ~ ' + s));
      errors.push(scan.length + ' untranslated string(s) in English UI');
    } else {
      console.log('[SMOKE] i18n: İngilizce arayüzde çevrilmemiş metin yok');
    }

    await awc3.executeJavaScript("localStorage.removeItem('sv-language')");
    }
  }

  /* --- Arayüz temaları: ekrandaki yazıların karşıtlığı (#770) ---
     Her tema panelin kendi seçicisinden seçilir, bütün kategoriler
     kaydırılarak taranır ve doğrudan yazı taşıyan her görünür öğenin
     tarayıcının çizdiği rengi zeminiyle ölçülür (src/shared/ui-contrast-audit.js).
     Statik testler tablodaki ikilileri ölçüyor; bu, satır içi bir renk ya da
     yanlış zemine konmuş bir yazı gibi yalnız çizimde görünen hatayı yakalar.
     Sonunda kullanıcının teması geri seçilir. */
  if (adminWin && !adminWin.isDestroyed()) {
    const awc4 = adminWin.webContents;
    try {
      await awc4.executeJavaScript(fs.readFileSync(path.join(__dirname, '..', 'shared', 'ui-contrast-audit.js'), 'utf8') + '; 1');
      const report = await awc4.executeJavaScript(`(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const A = window.SVUiContrastAudit, U = window.SVUiTheme, UT = window.SVUiThemes;
        if (!A || !U || !UT) return { error: 'theme scripts missing' };
        const click = (sel) => { const e = document.querySelector(sel); if (e) e.click(); return !!e; };
        const original = U.choice();
        const cats = Array.from(document.querySelectorAll('[data-cat]')).map((b) => b.dataset.cat);
        const out = [];
        // Dolu panelin ekranları gerçekten tarandı mı (#777)
        const seen = { active: false, thumbs: 0, noref: 0, folds: 0 };
        for (const t of UT.THEMES) {
          click('[data-cat="settings"]'); await sleep(450);
          if (!click('.ui-theme-opt[data-theme="' + t.id + '"]')) { out.push({ theme: t.id, error: 'not in the picker' }); continue; }
          await sleep(250);
          /* Her ayar değişikliği seçili sahne vurgusunu kaldırıyor (bilerek):
             dolu panelin seçili satırı her temada yeniden seçilir. */
          if (window.__smokePopulateBackup && window.SVPanel) { window.SVPanel.applyScene('smoke-same'); await sleep(250); }
          let checked = 0, min = Infinity;
          const fails = [];
          const tiny = [];
          for (const c of cats) {
            click('[data-cat="' + c + '"]'); await sleep(400);
            // Klip destesi Canlı sayfasında ikinci sekmede
            if (c === 'live' && window.SVLiveShell) { window.SVLiveShell.setLower('deck'); await sleep(300); }
            // Katlanır bölümlerin içeriği kapalıyken DOM'da yok
            const folds = document.querySelectorAll('.sv-content .fold-head:not(.open)');
            folds.forEach((h) => h.click());
            if (folds.length) { seen.folds += folds.length; await sleep(250); }
            if (document.querySelector('#sceneList .scene-item.active')) seen.active = true;
            seen.thumbs = Math.max(seen.thumbs, document.querySelectorAll('.cd-cell > .cd-thumb').length);
            seen.noref = Math.max(seen.noref, document.querySelectorAll('.cd-cell.noref').length);
            const s = document.getElementById('sections');
            const steps = Math.min(14, Math.ceil(s.scrollHeight / Math.max(1, s.clientHeight)));
            for (let k = 0; k < steps; k++) {
              s.scrollTop = k * s.clientHeight; await sleep(100);
              const r = A.audit(document, window, { pageBg: getComputedStyle(document.body).backgroundColor, aaa: !!U.current().aaa });
              checked += r.checked;
              if (r.min < min) min = r.min;
              r.fails.forEach((f) => { if (!fails.some((x) => x.path === f.path && x.text === f.text)) fails.push(Object.assign({ cat: c }, f)); });
              r.tiny.forEach((f) => { if (!tiny.some((x) => x.path === f.path)) tiny.push(Object.assign({ cat: c }, f)); });
            }
          }
          out.push({ theme: t.id, applied: document.documentElement.getAttribute('data-ui-theme'), checked, min, failCount: fails.length, fails: fails.slice(0, 8), tinyCount: tiny.length, tiny: tiny.slice(0, 8) });
        }
        click('[data-cat="settings"]'); await sleep(350);
        click('.ui-theme-opt[data-theme="' + original + '"]');
        await sleep(200);
        return { themes: out, restored: U.choice() === original, seen };
      })()`);
      if (!report || report.error) {
        errors.push('ui themes: ' + ((report && report.error) || 'no report'));
      } else {
        report.themes.forEach((r) => {
          if (r.error) { errors.push('ui theme ' + r.theme + ': ' + r.error); return; }
          console.log('[SMOKE] tema ' + r.theme + ': ' + r.checked + ' yazı, en düşük karşıtlık ' + r.min + ', eşik altı ' + r.failCount);
          r.fails.forEach((f) => console.log('[SMOKE]   ~ ' + f.cat + ' ' + f.ratio + ' < ' + f.need + ' ' + f.path + ' «' + f.text + '»'));
          if (r.applied !== r.theme) errors.push('ui theme ' + r.theme + ' was not applied (' + r.applied + ')');
          if (r.checked < 500) errors.push('ui theme ' + r.theme + ': only ' + r.checked + ' text elements measured');
          if (r.failCount) errors.push('ui theme ' + r.theme + ': ' + r.failCount + ' text element(s) below the contrast threshold');
          /* Yazı boyutu temadan bağımsız: yalnız ilk temada raporlanır,
             aynı öğe her temada bir daha sayılmasın. */
          if (r === report.themes[0] && r.tinyCount) {
            r.tiny.forEach((f) => console.log('[SMOKE]   ~ küçük yazı ' + f.cat + ' ' + f.px + 'px ' + f.path + ' «' + f.text + '»'));
            errors.push('ui text: ' + r.tinyCount + ' text element(s) smaller than 11 px');
          }
        });
        if (!report.restored) errors.push('ui themes: the user\'s theme was not restored');
        console.log('[SMOKE] dolu panel tarandı: ' + JSON.stringify(report.seen));
        const sn = report.seen || {};
        if (!sn.active || sn.thumbs < 4 || sn.noref < 1) {
          errors.push('ui themes: the populated panel was not scanned (' + JSON.stringify(sn) + ')');
        }
      }
    } catch (e) {
      errors.push('ui themes: ' + (e && e.message ? e.message : e));
    }
    /* --- Erişilebilirlik (#777): adsız denetim ve görünmeyen klavye odağı ---
       Ad Chromium'un kendi erişilebilirlik ağacından okunur (ekran okuyucunun
       duyduğu ad). Odak gerçek Tab tuşlarıyla dolaşılır; odaklanan öğenin
       görünüşü odaksız anlık görüntüsüyle aynıysa odak görünmüyordur.
       İlk ölçümde 139 adsız denetim ve 68 görünmeyen odak vardı.
       Tema taramasında atlanır: o tur dakikalar sürer ve karşıtlığı ölçmez. */
    if (!themeOnly) try {
      const dbg = awc4.debugger;
      let attached = false;
      try { dbg.attach('1.3'); attached = true; } catch (e) { console.log('[SMOKE] erişilebilirlik: hata ayıklayıcı bağlanamadı, atlandı'); }
      if (attached) {
        await dbg.sendCommand('Accessibility.enable');
        await dbg.sendCommand('DOM.enable');
        const ROLES = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'combobox', 'textbox', 'slider',
          'spinbutton', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'listbox', 'searchbox', 'treeitem']);
        const cats = await awc4.executeJavaScript("Array.from(document.querySelectorAll('[data-cat]')).map(function (b) { return b.dataset.cat; })");
        const unnamed = new Map();
        const hidden = new Map();
        let named = 0;
        let tabbed = 0;
        const tab = async () => {
          await dbg.sendCommand('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
          await dbg.sendCommand('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        };
        for (const c of cats) {
          await awc4.executeJavaScript(`(async function () {
            var b = document.querySelector('[data-cat="${c}"]'); if (b) b.click();
            await new Promise(function (r) { setTimeout(r, 400); });
            var h = document.querySelectorAll('.sv-content .fold-head:not(.open)');
            for (var i = 0; i < h.length; i++) h[i].click();
            await new Promise(function (r) { setTimeout(r, 300); });
            var P = ['outline-style','outline-width','outline-color','box-shadow','border-top-color','border-bottom-color','background-color','color'];
            window.__a11ySnap = function (e) { var s = getComputedStyle(e); return P.map(function (p) { return s.getPropertyValue(p); }).join('|'); };
            window.__a11yBase = new Map();
            document.querySelectorAll('#sections button, #sections a[href], #sections input, #sections select, #sections textarea, #sections [tabindex]').forEach(function (e) { window.__a11yBase.set(e, window.__a11ySnap(e)); });
            if (document.activeElement) document.activeElement.blur();
            return 1;
          })()`);
          const tree = (await dbg.sendCommand('Accessibility.getFullAXTree')).nodes || [];
          for (const n of tree) {
            if (n.ignored || !n.role || !ROLES.has(n.role.value)) continue;
            if (String((n.name && n.name.value) || '').trim()) { named++; continue; }
            let d = n.role.value;
            try {
              const nd = (await dbg.sendCommand('DOM.describeNode', { backendNodeId: n.backendDOMNodeId })).node;
              const at = nd.attributes || [];
              const cls = at[at.indexOf('class') + 1];
              d += ' ' + nd.nodeName.toLowerCase() + (at.indexOf('class') >= 0 && cls ? '.' + cls.split(/\s+/).slice(0, 2).join('.') : '');
            } catch (e) { /* düğüm gitti */ }
            unnamed.set(d, (unnamed.get(d) || 0) + 1);
          }
          const seen = new Set();
          for (let k = 0; k < 400; k++) {
            await tab();
            const r = await awc4.executeJavaScript(`(function () {
              var a = document.activeElement; if (!a || a === document.body || !a.closest('#sections')) return null;
              if (a.getAnimations) a.getAnimations().forEach(function (x) { try { x.finish(); } catch (e) { /* sonsuz */ } });
              var base = window.__a11yBase.get(a);
              if (!a.dataset.a11yk) a.dataset.a11yk = String(Math.random()).slice(2);
              var d = a.tagName.toLowerCase() + (typeof a.className === 'string' && a.className ? '.' + a.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
              return { k: a.dataset.a11yk, d: d, same: base !== undefined && base === window.__a11ySnap(a) };
            })()`);
            if (!r) { if (seen.size > 5) break; continue; }
            if (seen.has(r.k)) break;
            seen.add(r.k);
            tabbed++;
            if (r.same) hidden.set(r.d, (hidden.get(r.d) || 0) + 1);
          }
        }
        /* Düzen editörü (#534): açılınca önizleme pencereye taşınır, içindeki
           her denetimin adı olmalı, kapanınca önizleme yerine döner. */
        const lay = await awc4.executeJavaScript(`(async function () {
          var b = document.getElementById('layoutEditBtn');
          if (!b || !window.SVLayoutEditor) return { err: 'no editor' };
          b.click();
          await new Promise(function (r) { setTimeout(r, 900); });
          var stage = document.getElementById('previewStage');
          return { open: window.SVLayoutEditor.isOpen(), inDialog: !!(stage && stage.closest('.lay-editor')), boxes: document.querySelectorAll('.lay-box').length };
        })()`);
        let layUnnamed = 0;
        if (lay && lay.inDialog) {
          const tree = (await dbg.sendCommand('Accessibility.getFullAXTree')).nodes || [];
          const dlg = await awc4.executeJavaScript("(function(){var p=document.querySelector('.lay-editor');return p?p.querySelectorAll('button, input, select, textarea').length:0})()");
          for (const n of tree) {
            if (n.ignored || !n.role || !ROLES.has(n.role.value)) continue;
            if (!String((n.name && n.name.value) || '').trim()) layUnnamed++;
          }
          lay.controls = dlg;
        }
        const back = await awc4.executeJavaScript(`(async function () {
          if (window.SVLayoutEditor) window.SVLayoutEditor.close();
          await new Promise(function (r) { setTimeout(r, 300); });
          var stage = document.getElementById('previewStage');
          return !!(stage && stage.closest('#dock, .sv-frame')) && !(window.SVLayoutEditor && window.SVLayoutEditor.isOpen());
        })()`);
        console.log('[SMOKE] düzen editörü: ' + JSON.stringify(lay) + ', adsız ' + layUnnamed + ', önizleme yerine döndü ' + back);
        if (!lay || lay.err || !lay.open || !lay.inDialog) errors.push('layout editor did not open with the preview: ' + JSON.stringify(lay));
        if (layUnnamed) errors.push('layout editor: ' + layUnnamed + ' control(s) without an accessible name');
        if (!back) errors.push('layout editor: the preview did not return to the dock');
        try { dbg.detach(); } catch (e) { /* zaten ayrıldı */ }
        console.log('[SMOKE] erişilebilirlik: ' + named + ' adlı denetim, ' + tabbed + ' odaklanan öğe');
        unnamed.forEach((n, d) => console.log('[SMOKE]   ~ adsız ' + n + ' × ' + d));
        hidden.forEach((n, d) => console.log('[SMOKE]   ~ odak görünmüyor ' + n + ' × ' + d));
        if (unnamed.size) errors.push('a11y: ' + [...unnamed.values()].reduce((a, b) => a + b, 0) + ' control(s) without an accessible name');
        if (hidden.size) errors.push('a11y: ' + [...hidden.values()].reduce((a, b) => a + b, 0) + ' focusable element(s) without a visible focus change');
        if (named < 500) errors.push('a11y: only ' + named + ' named controls seen');
        if (tabbed < 300) errors.push('a11y: only ' + tabbed + ' elements reached with Tab');
      }
    } catch (e) {
      errors.push('a11y: ' + (e && e.message ? e.message : e));
    }
    // Dolu panel eski hâline (sahneler, yuvalar, seçili sahne)
    try {
      await awc4.executeJavaScript(`(function(){
        var raw = window.__smokePopulateBackup; if (!raw || !window.SVPanel) return false;
        var b = JSON.parse(raw), c = window.SVPanel.cfg();
        c.scenes = b.scenes;
        var d = ((c.clipdeck && c.clipdeck.decks) || []).filter(function (x) { return x && x.id === window.__smokePopulateDeck; })[0];
        if (d) { d.slots = b.slots; d.rows = b.rows; d.cols = b.cols; }
        delete window.__smokePopulateDeck;
        c._activeSceneId = b.active;
        delete window.__smokePopulateBackup;
        window.SVPanel.apply();
        return true;
      })()`);
    } catch (e) { /* panel kapanıyor */ }
  }

  /* --- Panel ekran görüntüleri (--smoke-shots) ---
     Görsel bir gözle bakılmadan "çizildi" demek yetmiyor: kartların taşması,
     boş kalan bir sütun ya da okunmaz bir kod editörü ancak resimde görünür. */
  if (process.argv.includes('--smoke-shots') && adminWin && !adminWin.isDestroyed()) {
    const shotDir = process.env.SV_SHOT_DIR || path.join(app.getPath('userData'), 'smoke-shots');
    try { fs.mkdirSync(shotDir, { recursive: true }); } catch { /* var */ }
    // Tam ekran görselleştirme pencereleri paneli örter; örtülü pencerede
    // requestAnimationFrame çalışmaz ve kare zorlaması sonsuza kadar bekler.
    closeVisualizer();
    await wait(600);
    adminWin.show();
    adminWin.focus();
    await wait(400);
    const awc4 = adminWin.webContents;
    const catNames = await awc4.executeJavaScript(
      "Array.from(document.querySelectorAll('.nav-item .nav-label')).map(function(n){return n.textContent;})"
    );
    for (let i = 0; i < catNames.length; i++) {
      await awc4.executeJavaScript("(function(){var b=document.querySelectorAll('.nav-item')[" + i + "]; if(b) b.click();})()");
      await wait(1200);
      /* capturePage son SUNULAN kareyi verir; iki rAF bekleyip yeni kareyi zorla.
         Pencere yine de örtülüyse rAF hiç çalışmaz — bu yüzden zamanlayıcıyla
         yarıştırılır ve test asla asılı kalmaz. */
      await awc4.executeJavaScript(
        'new Promise(function(r){var d=setTimeout(r,800);' +
          'requestAnimationFrame(function(){requestAnimationFrame(function(){clearTimeout(d);r();});});})'
      );
      await wait(250);
      const img = await awc4.capturePage();
      const file = path.join(shotDir, String(i + 1).padStart(2, '0') + '-' + catNames[i].replace(/[^A-Za-z0-9]+/g, '') + '.png');
      fs.writeFileSync(file, img.toPNG());
      console.log('[SMOKE] shot: ' + file);
    }
  }

  /* --- Video dışa aktarma öz testi (--smoke-export) ---
     Dışa aktarıcı AYRI bir pencere ve AYRI bir preload kullanır; modlar orada
     da elle <script> ile yüklenir. Bu yüzden panelde ve görselleştiricide
     sorunsuz çalışan bir mod, dışa aktarımda sessizce boş render edilebilir.
     Test kısa bir ses üretir, iki sahneyi gerçekten kodlar ve videonun
     SİYAH OLMADIĞINI doğrular. */
  if (process.argv.includes('--smoke-export')) {
    const outDir = process.env.SV_EXPORT_DIR || path.join(app.getPath('userData'), 'smoke-export');
    try { fs.mkdirSync(outDir, { recursive: true }); } catch { /* var */ }
    const wav = path.join(outDir, 'tone.wav');
    const ffmpegBin = resolveFfmpeg();

    const runFf = (ffArgs) =>
      new Promise((resolve) => {
        let err = '';
        let proc;
        try { proc = spawn(ffmpegBin, ffArgs, { windowsHide: true }); }
        catch { return resolve({ ok: false, err: 'spawn failed' }); }
        proc.stderr.on('data', (d) => { err += d.toString(); });
        proc.on('error', () => resolve({ ok: false, err: 'spawn failed' }));
        proc.on('close', (code) => resolve({ ok: code === 0, err }));
      });

    /* 4 saniyelik vuruşlu ton: bas darbeleri olay tabanlı modları da
       tetikler. STEREO ve iki kanalı farklı (#566): sol = 0,9 × karışım +
       0,1 × 330 Hz, sağ = 0,9 × karışım - 0,1 × 330 Hz. Mono bir dosya dışa
       aktarımın iki kanalı ayrı çözen yolunu hiç sınamazdı; orta kanal
       eski karışımın kendisi, yalnız %10 kısık. */
    const gen = await runFf([
      '-y', '-f', 'lavfi', '-i', 'sine=frequency=60:duration=4',
      '-f', 'lavfi', '-i', 'sine=frequency=880:duration=4',
      '-f', 'lavfi', '-i', 'sine=frequency=330:duration=4',
      '-filter_complex',
      '[0:a]tremolo=f=2:d=0.9[b];[b][1:a]amix=inputs=2:weights=3 1[m];' +
        '[m][2:a]amerge=inputs=2,pan=stereo|c0=0.9*c0+0.1*c1|c1=0.9*c0-0.1*c1[a]',
      '-map', '[a]', wav,
    ]);

    if (!gen.ok) {
      console.log('[SMOKE] export: test sesi üretilemedi, adım atlandı');
    } else {
      // 'custom' yolunu sınamak için geçici bir Studio preseti yaz
      const tmpPreset = presetsStore.save({
        id: 'smoke_export_shader',
        kind: 'visualizer',
        engine: 'shader',
        name: 'Smoke Export Test',
        controls: [],
        shader:
          'void mainImage(out vec4 o, in vec2 fc){\n' +
          '  vec2 uv = fc / sv_resolution;\n' +
          '  float bar = step(uv.y, 0.25 + sv_spec(uv.x) * 0.7);\n' +
          '  vec3 col = sv_col(uv.x) * bar + vec3(0.15, 0.05, 0.25);\n' +
          '  o = vec4(col, 1.0);\n' +
          '}',
      });

      const cases = [
        { name: 'fireworks', over: { visualizer: { type: 'fireworks' }, background: { type: 'corridor' } } },
        /* MilkDrop da DÜZ SİYAH üstünde. Dışa aktarıcının HTML'inde motorun
           ses, HLSL ve shader parçaları yoktu; hiçbir dışa aktarma durumu
           MilkDrop'u kapsamadığı için bu görünmedi. Motor çizmezse video
           siyah kalır ve aşağıdaki blackdetect denetimi yakalar. */
        { name: 'milkdrop', over: { visualizer: { type: 'milkdrop' }, background: { type: 'solid', solidColor: '#000000' } } },
        tmpPreset.ok
          // Arkaplan bilerek DÜZ SİYAH: böylece kareye renk koyabilecek tek şey
          // Studio shader'ıdır. Shader çizmezse video baştan sona siyah çıkar ve
          // aşağıdaki blackdetect denetimi bunu yakalar.
          ? { name: 'studio-shader', over: { visualizer: { type: 'custom' }, background: { type: 'solid', solidColor: '#000000' }, custom: { visualizerId: tmpPreset.preset.id } } }
          : null,
      ].filter(Boolean);

      /* Yapılandırma TAMAMEN sabit: kullanıcının o anki ayarları miras
         alınsaydı aynı sahne her koşuda farklı render edilir ve sürümler
         arası kare karşılaştırması (regresyon ağı) imkânsız olurdu.
         Dışa aktarıcı bunu zaten varsayılanlarla derin birleştiriyor. */
      const PINNED = {
        audio: { sensitivity: 0.25, smoothing: 0.5, bassBoost: 2.05 },
        power: { fpsCap: 60, renderScale: 1, pauseOnSilence: false, hideCursor: true },
        logo: { enabled: false },
        images: { enabled: false, items: [] },
        media: { enabled: false },
        lighting: { enabled: false },
      };
      const baseCfg = JSON.parse(JSON.stringify(currentConfig || {}));
      for (const c of cases) {
        const out = path.join(outDir, c.name + '.mp4');
        try { fs.unlinkSync(out); } catch { /* yok */ }
        currentConfig = Object.assign({}, JSON.parse(JSON.stringify(PINNED)), {
          visualizer: Object.assign({ rainbow: true, sensitivity: 0.7, glow: 0.46, barCount: 160, gap: 0.36, position: 'center', thickness: 0.42, lineWidth: 3, cap: true, mirror: false, color: '#3aa6ff', color2: '#d24bff', minFreq: 20, maxFreq: 20000 }, c.over.visualizer),
          background: Object.assign({ gradient: { colors: ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'] } }, c.over.background),
          custom: Object.assign({ visualizerId: null, backgroundId: null, params: {} }, c.over.custom || {}),
        });

        const res = await startExportJob({
          audioPath: wav, outputPath: out,
          resolution: '720p', fps: 30, quality: 'balanced', encoder: 'cpu', speed: 'fast',
        });
        const finished = res && res.ok ? await awaitExportDone(150000) : false;
        const size = fs.existsSync(out) ? fs.statSync(out).size : 0;

        // Siyah kare taraması: sahne hiç çizilmediyse video baştan sona karanlıktır
        let blackSpans = 0;
        if (size > 0) {
          const probe = await runFf(['-i', out, '-vf', 'blackdetect=d=0.4:pix_th=0.06', '-an', '-f', 'null', '-']);
          blackSpans = (probe.err.match(/black_duration:[0-9.]+/g) || [])
            .map((m) => parseFloat(m.split(':')[1]))
            .reduce((a, b) => a + b, 0);
        }

        console.log(
          '[SMOKE] export ' + c.name + ': ' + (finished ? 'bitti' : 'BİTMEDİ') +
          ' · ' + Math.round(size / 1024) + ' KB · siyah ' + blackSpans.toFixed(1) + ' sn'
        );
        if (!res || !res.ok) errors.push('export ' + c.name + ' başlatılamadı: ' + (res && res.error));
        else if (!finished) errors.push('export ' + c.name + ' zaman aşımına uğradı');
        else if (size < 20000) errors.push('export ' + c.name + ' çok küçük dosya üretti (' + size + ' B)');
        else if (blackSpans > 2.5) errors.push('export ' + c.name + ' neredeyse tamamen siyah (' + blackSpans.toFixed(1) + ' sn)');
      }

      /* Video dosyası katmanı (#539). Dışa aktarıcı medya modunu hiç
         yüklemiyordu: video arkaplanlı düzen videoda arkaplansız çıkıyordu.
         Kaynak videonun her karesinin kırmızısı kare numarasını taşıyor
         (N × 4, 30 fps, 2 sn, döngü). Dışa aktarılan videonun i. karesi
         kaynağın i mod 60. karesi olmalı: oynayan video işleme hızına göre
         ilerlerdi, kare saatine sarılan video kareyi tam verir. */
      {
        const src = path.join(outDir, 'media-src.mp4');
        const out = path.join(outDir, 'media-layer.mp4');
        try { fs.unlinkSync(out); } catch { /* yok */ }
        const mk = await runFf(['-y', '-f', 'lavfi', '-i', "color=c=black:s=320x180:r=30:d=2,format=rgb24,geq=r='N*4':g='0':b='0'",
          // Varsayılan GOP (tek anahtar kare): dışa aktarım ara kopyayı kullanmalı
          '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-qp', '0', src]);
        if (!mk.ok) {
          errors.push('export media-layer: test videosu üretilemedi');
        } else {
          currentConfig = Object.assign({}, JSON.parse(JSON.stringify(PINNED)), {
            isBlackout: false,
            layerStack: { enabled: true },
            layers: [{ id: 'ly_smoke_media', kind: 'media', enabled: true, settings: {} }],
            visualizer: { type: 'none' },
            background: { type: 'solid', solidColor: '#000000' },
            media: { enabled: true, source: 'file', file: mediaUrl.toMediaUrl(src), loop: true, fit: 'cover', layer: 'back', opacity: 1 },
          });
          const res = await startExportJob({ audioPath: wav, outputPath: out, resolution: '720p', fps: 30, quality: 'balanced', encoder: 'cpu', speed: 'fast' });
          const finished = res && res.ok ? await awaitExportDone(150000) : false;
          // Kare başına ortadaki pikselin kırmızısı: 1x1'e küçült, ham oku
          let reds = [];
          if (finished && fs.existsSync(out)) {
            const raw = path.join(outDir, 'media-layer.rgb');
            const rd = await runFf(['-y', '-i', out, '-vf', 'crop=64:64:(iw-64)/2:(ih-64)/2,scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', raw]);
            if (rd.ok) { const b = fs.readFileSync(raw); for (let i = 0; i + 2 < b.length; i += 3) reds.push(b[i]); }
          }
          let worst = 0;
          reds.forEach((r, i) => { worst = Math.max(worst, Math.abs(r - (i % 60) * 4)); });
          console.log('[SMOKE] export media-layer: ' + (finished ? 'bitti' : 'BİTMEDİ') + ' · ' + reds.length + ' kare · en kötü kırmızı farkı ' + worst +
            (reds.length ? ' · ilk ' + reds.slice(0, 4).join(',') + ' · 60. ' + reds.slice(60, 63).join(',') : ''));
          if (!finished) errors.push('export media-layer bitmedi');
          else if (reds.length < 100) errors.push('export media-layer: kare okunamadı (' + reds.length + ')');
          else if (worst > 8) errors.push('export media-layer: video kare saatini izlemiyor (en kötü fark ' + worst + ')');
        }
      }

      /* Biçimler (#521, #525, #529). Her biri gerçekten kodlanıp ffmpeg'e
         geri okutuluyor: kodek, piksel biçimi (alfa için yuva…) ve renk
         etiketi dosyada olmalı. Kare dizisinde kare sayısı tutmalı.
         Paket ffprobe taşımıyor; `ffmpeg -i` dökümü okunuyor. */
      const fmtCases = [
        { format: 'mov-prores4444', ext: 'mov', want: [/Video: prores/, /yuva444p/, /bt709/, /Audio: pcm_s24le/] },
        { format: 'webm-vp9', ext: 'webm', want: [/Video: vp9/, /bt709/, /Audio: opus/] },
        { format: 'png-seq', ext: 'png', frames: 120 },
      ];
      for (const fc of fmtCases) {
        const out = path.join(outDir, 'fmt-' + fc.format + '.' + fc.ext);
        const seqDir = path.join(outDir, 'fmt-' + fc.format);
        try { fs.unlinkSync(out); } catch { /* yok */ }
        try { fs.rmSync(seqDir, { recursive: true, force: true }); } catch { /* yok */ }
        currentConfig = Object.assign({}, JSON.parse(JSON.stringify(PINNED)), {
          visualizer: { type: 'bars', rainbow: true, sensitivity: 0.7 },
          background: { type: 'corridor' },
        });
        const res = await startExportJob({
          audioPath: wav, outputPath: out, format: fc.format,
          resolution: '720p', fps: 30, quality: 'balanced', encoder: 'cpu', speed: 'fast',
        });
        const finished = res && res.ok ? await awaitExportDone(150000) : false;
        let verdict = '';
        if (!res || !res.ok) verdict = 'başlatılamadı: ' + (res && res.error);
        else if (!finished) verdict = 'zaman aşımı';
        else if (fc.frames) {
          const n = fs.existsSync(seqDir) ? fs.readdirSync(seqDir).filter((f) => f.endsWith('.' + fc.ext)).length : 0;
          if (n !== fc.frames) verdict = n + ' kare (beklenen ' + fc.frames + ')';
        } else {
          const info = (await runFf(['-hide_banner', '-i', out])).err;
          const miss = fc.want.filter((re) => !re.test(info));
          if (miss.length) verdict = 'dökümde yok: ' + miss.map(String).join(', ');
        }
        console.log('[SMOKE] export biçim ' + fc.format + ': ' + (verdict || 'tamam'));
        if (verdict) errors.push('export biçim ' + fc.format + ' ' + verdict);
      }

      currentConfig = baseCfg;
      if (tmpPreset.ok) presetsStore.remove(tmpPreset.preset.id);
    }
  }

  /* Spout/Syphon paneli ciziliyor mu? Panel dizi dondurse ya da
     yuklenmese kart tumuyle kaybolur ve konsolda tek satir hata kalir. */
  const texPanel = await adminWin.webContents.executeJavaScript(`(function(){
    if (!window.SVTexturePanel || !window.SVPanel) return JSON.stringify({ hata: 'panel yok' });
    var c = window.SVPanel.cfg();
    if (c.textureShare) c.textureShare.enabled = true;
    window.SVPanel.rerender();
    var n = window.SVTexturePanel.panel();
    return JSON.stringify({
      düğümTürü: (n && n.nodeType) || 0,
      çocuk: (n && n.childNodes) ? n.childNodes.length : -1,
      protokol: window.SVTexturePanel.protocolName(),
    });
  })()`);
  console.log('[SMOKE] Spout/Syphon paneli: ' + texPanel);
  {
    const t = JSON.parse(texPanel);
    if (t.hata) errors.push('texture-share: ' + t.hata);
    else {
      if (t.düğümTürü !== 1) errors.push('texture-share: the panel did not return a single element node');
      /* Linux (ve Spout/Syphon'siz kurulum): panel bilerek tek uyari dugumu
         dondurur (supported===false). cocuk>2 esigi Windows/macOS UX'i icindi;
         burada false-positive olmasin. */
      const texAv = textureShare.available();
      if (texAv && texAv.ok === false) {
        console.log('[SMOKE] texture-share panel: unsupported here (' + (texAv.reason || 'n/a') + '), children=' + t.çocuk + ' (note-only OK)');
      } else if (!(t.çocuk > 2)) {
        errors.push('texture-share: the panel drew almost nothing (' + t.çocuk + ' children)');
      }
      if (texAv && texAv.ok !== false) {
        if (!/^(Spout|Syphon)/.test(t.protokol)) errors.push('texture-share: protocol name is wrong for this platform: ' + t.protokol);
      }
    }
  }

  /* Spout/Syphon: gerçekten yayında mı ve kare AKIYOR mu?
     Gönderici kaydı görünüp kare akmazsa alıcı donmuş bir görüntü
     alır ve her şey yolunda sanır — sessizce yanlış olan durum bu. */
  {
    const av = textureShare.available();
    if (!av.ok) {
      console.log('[SMOKE] Spout/Syphon: bu platformda yok (' + av.reason + ')');
    } else {
      /* Önceki adımlar katman yığınını kapatıp görselleştiriciyi 'none'
         bırakabiliyor. Chromium, pikseller değişmezse ikinci bir paint
         üretmez; o zaman gönderici kaydı oluşur ama sayaç 1'de kalır ve
         alıcı donmuş bir kare görür. Ölçüm kendi sahnesini kullanır:
         tuval her karede değişen 2D dalga, sessizlikte duraklama kapalı.
         Ekran pencereleri de kapanır — içlerindeki WebGL bağlamları yeni
         offscreen pencerenin karelerini GPU'da bekletebiliyor. Bitince
         aynı ekranlar geri açılır. */
      const heldIds = Array.from(visualizerWins.keys());
      if (heldIds.length) {
        closeVisualizer();
        for (let i = 0; i < 20 && anyVisualizerOpen(); i++) await wait(100);
      }
      const prevConfig = currentConfig;
      currentConfig = JSON.parse(JSON.stringify(prevConfig || {}));
      currentConfig.textureShare = Object.assign({}, currentConfig.textureShare, {
        enabled: true, name: 'CAYADEV Smoke', width: 640, height: 360, fps: 30,
      });
      currentConfig.power = Object.assign({}, currentConfig.power, { pauseOnSilence: false, fpsCap: 30 });
      currentConfig.layerStack = Object.assign({}, currentConfig.layerStack, { enabled: false });
      currentConfig.layers = [];
      currentConfig.visualizer = Object.assign({}, currentConfig.visualizer, { type: 'none' });
      currentConfig.background = { type: 'waves' };
      if (currentConfig.mapping) currentConfig.mapping.enabled = false;
      if (currentConfig.aspect) currentConfig.aspect.enabled = false;
      let ts;
      let mine = false;
      try {
        await syncTextureShare();

        /* Sabit bekleme yerine YOKLAMA. Spout'un gönderici kaydı paylaşılan bir
           defterde oluşuyor ve bunun ne kadar süreceği makineye göre değişiyor;
           3 saniyelik sabit bekleme koşuların bir kısmında yetmiyor ve öz test
           ürün sağlamken "sender is not registered" diye düşüyordu. Ölçüldü:
           aynı derlemede arka arkaya FAIL, PASS, PASS.

           Denetim zayıflamıyor — kayıt hiç oluşmazsa süre dolduğunda yine
           düşüyor; yalnızca zamanlamaya duyarlılığı kalkıyor. */
        for (let k = 0; k < 20 && !mine; k++) {
          await wait(300);
          mine = textureShare.listSenders().map((x) => x.name).indexOf('CAYADEV Smoke') >= 0;
        }
        /* Kayıt, ilk paint'te oluşuyor. O kareden sonra akış gecikirse sayaç
           hâlâ 1'dir. Akış başlayana kadar kısa yoklama, sonra taze 2 saniye:
           eşik bu pencerenin kendisine ait, yoklama süresine değil. */
        const born = textureShare.status().frames;
        let moved = born > 2;
        for (let k = 0; k < 16 && !moved; k++) {
          await wait(500);
          moved = textureShare.status().frames > born + 2;
        }
        const before = textureShare.status().frames;
        const MEASURE_MS = 2000;
        await wait(MEASURE_MS);
        ts = textureShare.status();
        const delta = ts.frames - before;
        console.log('[SMOKE] Spout/Syphon: ' + JSON.stringify({
          protokol: ts.protocol, kare: delta, toplam: ts.frames, düşen: ts.dropped,
          boyut: ts.width + 'x' + ts.height, kayıt: mine, hata: ts.error,
        }));
        if (!ts.running) errors.push('texture-share: did not start');
        if (!mine) errors.push('texture-share: the sender is not registered with ' + ts.protocol);
        /* 30 fps ayarında 2 saniye ~60 kare demek; eşik 20'de üç kat pay var. */
        if (!(delta > 20)) {
          let page = '';
          const tw = textureShare.window();
          if (tw && !tw.isDestroyed()) {
            try {
              page = await tw.webContents.executeJavaScript(
                '(function(){var e=document.getElementById("error");' +
                'return JSON.stringify({err:e?e.textContent:"",' +
                'canvases:document.querySelectorAll("#stage canvas").length,' +
                'hidden:document.hidden,iw:innerWidth,ih:innerHeight});})()'
              );
            } catch (e) { page = String((e && e.message) || e); }
          }
          errors.push('texture-share: only ' + delta + ' frames in '
            + (MEASURE_MS / 1000) + 's — the receiver would see a frozen image'
            + (page ? ' [' + page + ']' : ''));
        }
        if (ts.dropped > ts.frames / 10) errors.push('texture-share: dropped ' + ts.dropped + ' of ' + (ts.frames + ts.dropped) + ' frames');
      } finally {
        const stopped = await textureShare.stop();
        /* Syphon'un sunucu dizini kapanışı dağıtık bildirimle, birkaç yüz ms sonra
           öğreniyor (macOS'ta hem gerçek Mac'te hem CI'da hemen sonra listede kalıyordu).
           Alıcılar da aynı dizini okuyor: 3 sn içinde düşmesi yeterli. */
        const goneT0 = Date.now();
        let after = textureShare.listSenders().map((x) => x.name);
        while (after.indexOf('CAYADEV Smoke') >= 0 && Date.now() - goneT0 < 3000) {
          await new Promise((r) => setTimeout(r, 100));
          after = textureShare.listSenders().map((x) => x.name);
        }
        if (after.indexOf('CAYADEV Smoke') >= 0) errors.push('texture-share: the sender stayed registered 3 s after stop');
        else console.log('[SMOKE] texture-share: sender gone ' + (Date.now() - goneT0) + ' ms after stop');
        if (stopped.running) errors.push('texture-share: still running after stop');
        currentConfig = prevConfig;
        if (currentConfig && currentConfig.textureShare) currentConfig.textureShare.enabled = false;
        if (heldIds.length) {
          openVisualizer(heldIds);
          await wait(1800);
        }
      }
    }
  }

  /* OpenRGB paneli gerçekten çiziliyor mu ve mod listesini Dynamic
     Lighting ile PAYLAŞIYOR mu? İki ayrı liste olsaydı aynı mod iki
     kartta iki farklı adla görünürdü ve bunu kimse fark etmezdi. */
  const orgb = await adminWin.webContents.executeJavaScript(`(function(){
    if (!window.SVOpenRGBPanel || !window.SVPanel) return JSON.stringify({ hata: 'panel yok' });
    var c = window.SVPanel.cfg();
    c.openrgb.enabled = true;
    window.SVPanel.rerender();
    var nodes = window.SVOpenRGBPanel.panel();
    var modes = window.SVOpenRGBPanel.modes();
    var shared = window.SVPanel.lightingModes ? window.SVPanel.lightingModes() : [];
    return JSON.stringify({
      düğümTürü: (nodes && nodes.nodeType) || 0,
      düğüm: (nodes && nodes.childNodes) ? nodes.childNodes.length : -1,
      mod: modes.length,
      ortakListe: shared.length > 0 && modes.every(function(m){
        return shared.some(function(x){ return x.value === m.value && x.label === m.label; });
      }),
      statikYok: modes.every(function(m){ return m.value !== 'single-color'; }),
    });
  })()`);
  console.log('[SMOKE] OpenRGB paneli: ' + orgb);
  {
    const o = JSON.parse(orgb);
    if (o.hata) errors.push('openrgb: ' + o.hata);
    else {
      /* Çerçeve appendChild ile ekliyor: dizi dönmek paneli tümüyle
         görünmez yapar ve konsola tek satır hata bırakır. */
      if (o.düğümTürü !== 1) errors.push('openrgb: the panel did not return a single element node');
      if (!(o.düğüm > 4)) errors.push('openrgb: the panel drew almost nothing (' + o.düğüm + ' children)');
      if (!(o.mod > 4)) errors.push('openrgb: no lighting modes are offered');
      if (!o.ortakListe) errors.push('openrgb: the mode list is a second copy, not the shared one');
      if (!o.statikYok) errors.push('openrgb: static modes are offered but cannot be driven');
    }
  }

  /* MilkDrop denklemleri ARAYÜZDE gerçekten derleniyor mu?
     Birim testler bunu göremez: Node'da CSP yok, `new Function` orada her
     zaman çalışır. Tarayıcı bağlamında ise sayfanın Content-Security-Policy
     başlığı onu engelleyebilir ve preset sessizce ölü doğar — kullanıcı
     yalnızca "derleme hatası" görür, sebebini görmez.

     Sadece hata yokluğuna bakmak yetmez: yanlış kod üreten bir derleyici de
     hatasız görünür. Bu yüzden SONUÇ ölçülüyor. */
  const milk = await adminWin.webContents.executeJavaScript(`(function(){
    if (!window.SVMilkdrop) return JSON.stringify({ hata: 'SVMilkdrop yüklenmedi' });
    try {
      var m = window.SVMilkdrop;
      var pool = new m.Pool();
      var c = m.compile('x = 2 + 3; y = x * 5; z = sqrt(y); w = if(above(y,10), 7, 9); v = 10 % 3; u = 2 ^ 3; t = 1/0;', pool, { mode: { md2: true }, md2Funcs: true });
      c.run();
      return JSON.stringify({
        hata: '',
        derlemeHatasi: c.error || '',
        d: ['x', 'y', 'z', 'w', 'v', 'u', 't'].map(function (k) { return pool.values[pool.id(k)]; }).join(','),
      });
    } catch (e) {
      return JSON.stringify({ hata: String((e && e.message) || e) });
    }
  })()`);
  console.log('[SMOKE] MilkDrop derlemesi: ' + milk);
  {
    const mk = JSON.parse(milk);
    if (mk.hata) {
      errors.push('milkdrop: ' + mk.hata);
    } else if (mk.derlemeHatasi) {
      /* En muhtemel sebep budur ve mesajı kullanıcıya bir şey anlatmıyor. */
      errors.push('milkdrop: the expression compiler failed in the renderer (' + mk.derlemeHatasi + ')');
    } else if (mk.d !== '5,25,5,7,1,8,0') {
      /* Yalnızca "hata yok" demek yetmez: yanlış kod üreten bir derleyici de
         hatasız görünür. Bu yedi değer aritmetiği, sqrt'ı, if()'in kısa
         devresini, modülüsü, üssü ve sıfıra bölmeyi birlikte ölçüyor. */
      errors.push('milkdrop: compiled but produced the wrong values (' + mk.d + ', expected 5,25,5,7,1,8,0)');
    }
  }

  /* YAYIN KATMANI GERÇEKTEN AÇILIYOR MU? (#563)

     v3.1.3'te OBS/tarayıcı katmanı her açılışta boş kaldı: overlay.html
     görselleştiricinin yeni bağımlılığı `aspect.js`i yüklemiyordu, sayfa
     başlatılırken çöktü ve hata metni gizli bir kutuda kaldı. Birim testi
     (tests/web-overlay.test.js) betik listelerini karşılaştırıyor; bu adım
     sayfayı GERÇEK yayın sunucusundan açıp başlatmanın bittiğini ölçüyor.
     Paketlenmiş derlemenin öz testi de aynı yoldan geçtiği için asar içinden
     servis edilen dosyalar da sınanmış oluyor. Kullanıcının kendi yayın
     portuna dokunulmuyor: boş bir port seçiliyor, iş bitince ayar geri
     alınıyor ve sunucu eski hâline getiriliyor. */
  const smokeOverlay = async () => {
    const port = await new Promise((resolve, reject) => {
      const s = require('net').createServer();
      s.on('error', reject);
      s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    });
    const prevStream = currentConfig.stream;
    currentConfig.stream = Object.assign({}, prevStream, { enabled: true, port, lan: false, requireToken: false });
    let win = null;
    try {
      const st = await syncStreamServer();
      if (!st || !st.running) return { hata: 'stream server did not start on port ' + port + ' (' + (st && st.error) + ')' };
      /* GÖRÜNÜR küçük bir pencere, gizli değil: gizli pencere 'window-all-closed'
         olayını engelleyen hata sınıfıdır (tests/shutdown.test.js) ve ayrıca
         gizli sayfada kareler çizilmez — kare başına atılan bir istisna da
         ancak görünür sayfada konsola düşer. */
      win = new BrowserWindow({
        show: true, width: 640, height: 360, focusable: false, skipTaskbar: true,
        webPreferences: { backgroundThrottling: false },
      });
      const konsol = [];
      win.webContents.on('console-message', (e) => {
    const c = consoleInfo(e);
        if (isConsoleNoise(c.message)) return;
        if (c.level === 3 || c.level === 'error') konsol.push(c.message.slice(0, 200));
      });
      /* `?debug=1`: aynı yükleme tanı kartını da (#565) sınıyor. Kart kendi
         sayaçlarını okuyor; sayfanın başlaması kadar kartın doğru rapor
         etmesi de denetleniyor. */
      await win.loadURL('http://127.0.0.1:' + port + '/?transparent=0&debug=1');
      let r = null;
      for (let i = 0; i < 48; i++) {
        await wait(250);
        r = await win.webContents.executeJavaScript(`(function () {
          var e = document.getElementById('error');
          var max = 0;
          document.querySelectorAll('#stage canvas').forEach(function (c) {
            max = Math.max(max, Math.min(c.width, c.height));
          });
          var k = document.getElementById('svDiag');
          return { status: document.documentElement.getAttribute('data-sv-status'),
                   err: e ? e.textContent : '', canvasMax: max,
                   kart: k ? { status: k.dataset.status, configs: +k.dataset.configs, audioFrames: +k.dataset.audioFrames,
                               version: k.dataset.version, canvas: k.dataset.canvas, error: k.dataset.error,
                               rows: k.querySelectorAll('.d-row').length } : null };
        })()`);
        const cardReady = r.kart && r.kart.configs > 0 && (r.kart.audioFrames > 0 || !(global.__smokeFrames > 0));
        if (r.err || (r.status === 'connected' && r.canvasMax > 16 && cardReady)) break;
      }
      return Object.assign({ port }, r, { konsol });
    } finally {
      if (win && !win.isDestroyed()) win.destroy();
      currentConfig.stream = prevStream;
      await syncStreamServer().catch(() => {});
    }
  };
  const overlayRes = await smokeOverlay();
  console.log('[SMOKE] yayın katmanı: ' + JSON.stringify(overlayRes));
  if (overlayRes.hata) {
    errors.push('overlay: ' + overlayRes.hata);
  } else {
    if (overlayRes.err) errors.push('overlay: the page failed to start (' + overlayRes.err + ')');
    else if (overlayRes.status !== 'connected') errors.push('overlay: never connected to the stream server (' + overlayRes.status + ')');
    else if (!(overlayRes.canvasMax > 16)) errors.push('overlay: the stage never got a size - the page did not start');
    if (overlayRes.konsol && overlayRes.konsol.length) errors.push('overlay: console errors: ' + overlayRes.konsol.join(' | '));
    const k = overlayRes.kart;
    if (!k) {
      errors.push('overlay diagnostics: ?debug=1 did not show the card');
    } else {
      if (k.status !== 'connected') errors.push('overlay diagnostics: the card reports "' + k.status + '" on a connected page');
      if (!(k.configs > 0)) errors.push('overlay diagnostics: the card never saw the configuration arrive');
      if (k.version !== app.getVersion()) errors.push('overlay diagnostics: the card shows version "' + k.version + '", expected ' + app.getVersion());
      if (global.__smokeFrames > 0 && !(k.audioFrames > 0)) errors.push('overlay diagnostics: audio is flowing but the card counted no audio frames');
      if (k.error) errors.push('overlay diagnostics: the card reports an error on a healthy page: ' + k.error);
      if (k.rows !== 7) errors.push('overlay diagnostics: expected 7 rows, found ' + k.rows);
    }
  }

  /* SAYDAMLIK EFEKT ZİNCİRİNDEN SAĞ ÇIKIYOR MU?

     Zincirin her geçişi alfayı 1 yazıyordu: tek bir efekt açıkken şeffaf
     pencere de OBS katmanı da opak bir dikdörtgendi. Saydam zemin üstünde
     beyaz bir kare, parlamayla birlikte işleniyor ve PİKSELLER okunuyor:
     saydam modda boş köşe saydam, kare görünür; saydam olmayan modda köşe
     eskisi gibi opak kalmalı. */
  const alphaProbe = await meterWindow().webContents.executeJavaScript(`(function () {
    try {
      var src = document.createElement('canvas');
      src.width = 64; src.height = 64;
      var g = src.getContext('2d');
      g.clearRect(0, 0, 64, 64);
      g.fillStyle = '#ffffff';
      g.fillRect(24, 24, 16, 16);
      var fx = new window.SVPostFX.PostFX();
      if (!fx.gl) return JSON.stringify({ hata: fx.error || 'WebGL2 yok' });
      fx.setChain([{ type: 'bloom', enabled: true }]);
      fx.resize(64, 64);
      var out = {};
      [false, true].forEach(function (see) {
        fx.render(src, null, 0, 0.016, see);
        var gl = fx.gl, px = new Uint8Array(4);
        gl.readPixels(2, 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        var corner = px[3];
        gl.readPixels(32, 32, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        out[see ? 'saydam' : 'opak'] = { köşe: corner, merkez: px[3] };
      });
      fx.dispose();
      return JSON.stringify(out);
    } catch (e) {
      return JSON.stringify({ hata: String((e && e.message) || e) });
    }
  })()`);
  console.log('[SMOKE] efekt zincirinde saydamlık: ' + alphaProbe);
  {
    const a = JSON.parse(alphaProbe);
    if (a.hata) errors.push('postfx alpha: ' + a.hata);
    else {
      if (a.opak.köşe !== 255) errors.push('postfx alpha: the opaque path changed (corner alpha ' + a.opak.köşe + ', expected 255)');
      if (a.saydam.köşe !== 0) errors.push('postfx alpha: an empty corner is not transparent in see-through mode (alpha ' + a.saydam.köşe + ')');
      if (a.saydam.merkez !== 255) errors.push('postfx alpha: the drawn square lost its opacity in see-through mode (alpha ' + a.saydam.merkez + ')');
    }
  }

  /* Ses yardımcısını UYGULAMANIN KENDİ ikilisi mi çalıştırıyor?
     Harici node'a düşmek burada görünmez: bu makinede node kurulu.
     Kullanıcının makinesinde ise ses tümüyle ölür. Ölç. */
  const audioDiag = await nativeAudio.diagnoseAudio();
  console.log('[SMOKE] ses çalıştırıcısı: ' + JSON.stringify({
    ok: audioDiag.ok,
    runner: audioDiag.runner || null,
    devices: (audioDiag.devices || []).length,
  }));
  if (!audioDiag.ok) {
    errors.push('audio: device enumeration failed (' + ((audioDiag.error && audioDiag.error.code) || 'unknown') + ')');
  } else if (audioDiag.runner !== 'self') {
    errors.push(
      'audio: the helper fell back to an external Node (' + audioDiag.runner +
        ") — a packaged build must run it with the application's own binary"
    );
  }

  /* Kopya kayıt defteri (#564). Öz test kendini "öz test" diye kaydetmeli —
     aynı klasörü kullanan bir kullanıcı kopyası bunu paneline yazıyor — ve
     ayar dosyasının bekçisi KAPALI kalmalı: öz test ayarları kendi kuralıyla
     geri yazıyor, bekçi o yazımları çakışma sayıp durdurmamalı. */
  {
    let own = null;
    try { own = JSON.parse(fs.readFileSync(instances.fileFor(INSTANCES_DIR, process.pid), 'utf8')); } catch { own = null; }
    console.log('[SMOKE] kopya kaydı: ' + JSON.stringify(own
      ? { role: own.role, kind: own.kind, version: own.version, others: otherInstances.length, bekçi: settingsGuardOn }
      : null));
    if (!own) errors.push('instance registry: the self-test did not register itself');
    else if (own.role !== 'selftest') errors.push('instance registry: the self-test registered as ' + own.role);
    if (settingsGuardOn) errors.push('settings guard: must stay off in the self-test');
  }

  /* Ses yardımcısından gelen kare sayısı YAZILMAKLA kalmamalı, DENETLENMELİ.

     Bunun sebebi somut: uygulama başına ses yakalama eklendiğinde yardımcının
     iki yeni modülü asar arşivinin içinde kaldı, paketlenmiş derlemede
     yardımcı sessizce çöktü ve bu satır "frames received from helper = 0"
     yazdı — ama öz test yine de PASS verdi. Hata yalnızca sayının önceki
     çalıştırmadan hatırlanması sayesinde fark edildi; bir dahakine
     hatırlanmayabilirdi.

     Eşik bilerek düşük: burada ölçülen "ses hattı yaşıyor mu", akıcılık
     değil. Birkaç saniyelik bir öz testte onlarca kare gelir; sıfıra yakın
     bir sayı hattın koptuğu anlamına gelir. */
  const smokeFrames = global.__smokeFrames || 0;
  console.log('[SMOKE] frames received from helper = ' + smokeFrames);
  if (smokeFrames < 30) {
    errors.push('audio: only ' + smokeFrames + ' frames arrived from the helper — the audio path is broken');
  }
  const monoFrames = global.__smokeMonoFrames || 0;
  console.log('[SMOKE] helper frames without left/right channels = ' + monoFrames);
  if (monoFrames > 0) {
    errors.push('audio: ' + monoFrames + ' helper frames arrived without the left and right channels');
  }
  // Kaynak sızıntısı (#460): bütün mod ve efektler iki tur
  if (adminWin && !adminWin.isDestroyed()) {
    const leak = require('./smoke-leak');
    const res = await adminWin.webContents.executeJavaScript(leak.code(70)).catch((e) => { errors.push('resource leak check: ' + (e && e.message)); return null; });
    if (res) { console.log('[SMOKE] kaynak sızıntısı: ' + JSON.stringify(res)); errors.push(...leak.verdict(res)); }
  }
  // Öz testin küçük resim klasörü geçici (#575)
  closeThumbWin();
  closeModeThumbWin();
  if (smokeThumbDir) { try { fs.rmSync(smokeThumbDir, { recursive: true, force: true }); } catch { /* geçici */ } }
  // İşleyici kutuyu kaldırdı; ana süreç hatası yine de koşuyu düşürmeli
  for (const k of faultGuard.errors()) errors.push('main process: uncaught ' + k);
  if (errors.length) {
    console.log('[SMOKE] RESULT: FAIL (' + errors.length + ' error)');
    errors.slice(0, 20).forEach((m) => console.log('[SMOKE]   ! ' + m));
    failAndQuit(1);
    return;
  }
  console.log('[SMOKE] RESULT: PASS');
  restoreSmokeSettings();
  app.quit();
}

/* Kapanış temizliği.

   Tek yerde duruyor çünkü before-quit'in İKİ dalı da aynı listeyi çalıştırmak
   zorunda ve liste kopyalandığında sürükleniyordu: textureShare ile openrgb
   her iki dalda da eksikti. textureShare'inki görünür bir hataya yol açıyordu —
   Spout göndericisi uygulama kapandıktan sonra da kayıtlı kalıyordu. */
function shutdownCleanup() {
  /* Süren dışa aktarım: ffmpeg durdurulur, geçici çıktı silinir
     (will-quit'teki flushPartialsSync bekler). Eskiden ffmpeg arkada
     kalabiliyor ve yarım dosya yerinde duruyordu. */
  // Kuyruk da durmalı: iptal edilen işin ardından sıradaki başlamasın
  exportQueue.stopping = true;
  if (exportState) finalizeExport('cancelled');
  cancelExportPrep();
  quitting = true; // kapanış sırasında kaza koruması devreye girmemeli
  flushSettings(); // birleştirilmiş kayıt beklemede kalmasın
  if (recovery) {
    const off = currentConfig && currentConfig.recovery && currentConfig.recovery.enabled === false;
    try { recovery.end(off ? null : currentConfig); } catch { /* */ }
  }
  if (linkNode) linkNode.stop();
  if (djListener) djListener.stop();
  peerRelay.stop();
  streamServer.stop().catch(() => {});
  linkDisc.stop(); // ağdaki duyuru kapanışta da susmalı
  oscServer.stop().catch(() => {});
  oscQuery.stop().catch(() => {});
  artnet.stop().catch(() => {});
  sacn.stop(currentConfig && currentConfig.sacn && currentConfig.sacn.enabled ? currentConfig.sacn : null).catch(() => {});
  ddp.stop().catch(() => {});
  wledSync.stop().catch(() => {});
  oscOut.stop().catch(() => {});
  dynamicLighting.stop().catch(() => {});
  openrgb.stop().catch(() => {});
  if (artnetInRx) artnetInRx.stop().catch(() => {});
  stopVirtualCamera();
  textureShare.stop().catch(() => {});
  if (layerSources) layerSources.shutdown(); // web katmanının görünmez sayfaları
  mediaSession.stop();
  appMeters.stop(); // seçicinin ölçer yardımcısı (#516)
  nativeAudio.stopCapture();
  syncKeepAwake(); // quitting: ekranı bırak
  if (mcpHandle) mcpHandle.stop().catch(() => {});
}

// Kapanış sorusu açılamadı: uygulama açık kalır, kullanıcı yeniden deneyebilir
function quitAskFailed(e) { console.error('[çıkış] onay sorulamadı:', e && e.message); }

app.on('before-quit', (e) => {
  if (forceQuitApp || signalQuit || SMOKE) {
    // Sinyal çıkışını tutma: kurucuyu yine başlat, sonra temizle
    if (signalQuit && silentInstallPending() && !silentInstallClaimed) {
      silentInstallClaimed = true;
      try { updateInstall.runInstaller(updateReadyFile, true, require('child_process').spawn); } catch (err) { /* sinyal */ }
      updateReadyFile = null;
    } else if (!signalQuit && !SMOKE && armSilentInstall(e)) return;
    shutdownCleanup();
    return;
  }
  if (recordingBlocksClose()) {
    e.preventDefault();
    confirmRecordingLoss().then((ok) => { if (ok) app.quit(); }).catch(quitAskFailed);
    return;
  }
  if (exportBlocksClose()) {
    e.preventDefault();
    confirmExportLoss().then((ok) => { if (ok) app.quit(); }).catch(quitAskFailed);
    return;
  }
  const cfg = currentConfig || loadSettings();
  if (cfg?.power?.confirmClose && anyVisualizerOpen()) {
    e.preventDefault();
    confirmCloseIfNeeded(adminWin).then((confirmed) => {
      if (confirmed) {
        forceQuitApp = true;
        app.quit();
      }
    }).catch(quitAskFailed);
    return;
  }
  if (armSilentInstall(e)) return;
  shutdownCleanup();
});

app.on('window-all-closed', () => {
  // Köprü kipi panel kapanınca da sürer; tepsiden "Çık" ile kapanır (#813)
  if (BRIDGE_ONLY && bridgeTray && !forceQuitApp) return;
  if (process.platform !== 'darwin') app.quit();
});

// ----------------------------------------------------------------------------
// SHOTS — README için ekran görüntüsü üretici (geliştirme aracı, `--shots`)
// Sentetik (sahte) ses karesi enjekte ederek arayüz ve görselleştiriciyi
// "canlı" gösterip docs/screenshots/ altına PNG kaydeder. Gerçek ses yakalanmaz.
// ----------------------------------------------------------------------------
async function runShots() {
  /* Gerçek ses aygıtının adı panele hiç gitmez: demo sesi ölçeri oynatınca panel "Yakalanıyor:
     Hoparlör (…)" yazıyordu ve README görseline giriyordu. Gerçek adlar yalnız aşağıdaki denetim için. */
  const realDevices = await nativeAudio.listDevices().then((l) => l.map((d) => d.name).filter(Boolean)).catch(() => []);
  const shotDevices = [{ name: 'System Audio', kind: 'output', loopback: true, isDefault: true }];
  nativeAudio.listDevices = async () => shotDevices;
  nativeAudio.diagnoseAudio = async () => ({ ok: true, devices: shotDevices });
  /* Üretici KULLANICININ AYARLARINA YAZMAZ. Panel görüntüleri için panele
     gösterilmelik bir şov (zaman çizelgesi, klip destesi, MilkDrop) veriliyor;
     panel bunu ana sürece geri yollarsa diske gitmesin. Öz testteki kural. */
  settingsFrozen = true;
  const shotsDir = path.join(__dirname, '..', '..', 'docs', 'screenshots');
  fs.mkdirSync(shotsDir, { recursive: true });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const assertNoDevice = async (win) => {
    const text = await win.webContents.executeJavaScript('document.body.innerText').catch(() => '');
    const leak = realDevices.find((n) => text.includes(n));
    if (leak) throw new Error('gerçek ses aygıtı adı görünüyor');
  };
  const save = async (win, name) => {
    /* capturePage son SUNULAN kareyi verir. İki rAF bekleyip taze kareyi
       zorluyoruz; pencere örtülüyse rAF hiç çalışmayacağı için zamanlayıcıyla
       yarıştırılır ve üretici asla asılı kalmaz. */
    try {
      await win.webContents.executeJavaScript(
        'new Promise(function(r){var d=setTimeout(r,600);' +
          'requestAnimationFrame(function(){requestAnimationFrame(function(){clearTimeout(d);r();});});})'
      );
    } catch (e) { /* pencere kapanmış olabilir */ }
    await assertNoDevice(win);
    const img = await win.webContents.capturePage();
    let png = img.toPNG();
    /* Panel görüntüleri paletle (libimagequant, dither'lı). Canlı önizlemeden beslenen ortam ışığı
       PNG'de kötü sıkışıyor: 20 görüntü 22 MB'tı, böyle ~6 MB. Ölçüldü: ortalama kanal farkı
       0,7–2,3 seviye, yazılar ve arayüz aynı. Sahne çizimlerine (renk geçişleri) uygulanmıyor. */
    if (/^panel-.*\.png$/.test(name)) {
      try { png = await require('sharp')(png).png({ palette: true, quality: 92, effort: 10, dither: 1.0, compressionLevel: 9 }).toBuffer(); }
      catch (e) { /* sharp yok: özgün PNG */ }
    }
    fs.writeFileSync(path.join(shotsDir, name), png);
    console.log('[SHOTS] saved ' + name);
  };

  // Hareketli demo (animasyonlu GIF) — kareleri yakalayıp sharp ile birleştirir
  const saveGif = async (win, name, frames, delayMs, width) => {
    let sharp;
    try { sharp = require('sharp'); } catch (e) {
      console.log('[SHOTS] sharp yok, GIF atlandı: ' + name);
      return;
    }
    const bufs = [];
    for (let k = 0; k < frames; k++) {
      const img = await win.webContents.capturePage();
      bufs.push(await sharp(img.toPNG()).resize(width).png().toBuffer());
      await wait(delayMs);
    }
    await sharp(bufs, { join: { animated: true } })
      .gif({ loop: 0, delay: delayMs })
      .toFile(path.join(shotsDir, name));
    console.log('[SHOTS] saved ' + name);
  };

  /* Sentetik ses karesi.

     Gerçek ses yakalanmıyor: ekran görüntüleri her makinede, her seferinde
     aynı görünmeli ve o an ne çalıyorsa ona bağlı olmamalı. Sinyal müzikal
     olacak biçimde kuruluyor — 120 BPM'lik bir vuruş, bas ağırlıklı bir taban,
     spektrumda gezinen tepe noktaları ve stereo bir dalga formu. Böylece
     hiçbir kare "sessiz" yakalanmıyor.

     ZAMAN VERİSİ ve iki kanal src/shared/demo-audio.js'ten (#560): panel
     önizlemesinin ve MilkDrop render ölçümünün verdiği sesin aynısı. Burada
     2048 örnekte 4, 6 ve 12 devirlik üç alçak sinüs vardı (~94-281 Hz);
     MilkDrop bantlarını bu diziden kendi FFT'siyle hesaplıyor ve orta ile
     tiz banda yalnız nicemleme gürültüsü düşüyordu. Seviye (RMS) de bu
     diziden, yani her mod aynı sesi görüyor. Tayf eğrisi burada kalıyor;
     vuruşu ve hi-hat'i o sesle aynı ızgarada (120 BPM, sekizlik hi-hat). */
  const makeFrame = demoAudioFrame;

  // ==========================================================================
  // 1) Yönetici paneli — İNGİLİZCE arayüzle
  // ==========================================================================
  const adminReady = async () => {
    for (let k = 0; k < 60; k++) {
      if (!adminWin || adminWin.isDestroyed()) return false;
      try {
        const n = await adminWin.webContents.executeJavaScript(
          "document.querySelectorAll('.sv-content .card, .sv-content .sv-lt').length"
        );
        if (n > 0) return true;
      } catch (e) { /* henüz yüklenmedi */ }
      await wait(250);
    }
    return false;
  };

  let uiState = null;
  if (adminWin && !adminWin.isDestroyed()) {
    // Dili İngilizceye alıp yeniden yükle: README uluslararası okuyucuya hitap
    // ediyor ve görüntülerdeki arayüzün de İngilizce olması gerekiyor.
    try {
      uiState = await adminWin.webContents.executeJavaScript(
        "(function(){var s={lang:localStorage.getItem('sv-language'),c:localStorage.getItem('sv-category'),a:localStorage.getItem('sv-advanced'),md:localStorage.getItem('sv-md-view'),pl:localStorage.getItem('sv-preview-live')};" +
          "localStorage.setItem('sv-language','en');localStorage.setItem('sv-advanced','0');localStorage.setItem('sv-md-view','grid');localStorage.setItem('sv-preview-live','1');" +
          'return JSON.stringify(s)})()'
      );
      adminWin.reload();
    } catch (e) { /* yoksay */ }
    await wait(1500);
    if (!(await adminReady())) console.log('[SHOTS] panel hazır olmadı, yine de kaydediliyor');
  }

  const want = (name) => !SHOTS_ONLY || String(name).toLowerCase().includes(SHOTS_ONLY);

  /* Çalan Parça katmanı, kartlar ve vitrin: elle yazılan kaynak ve üretilmiş bir
     kapak. Sistem kaynağı KULLANILMAZ — o an bilgisayarda ne çalıyorsa (kullanıcının kendi
     müziği) README'ye girerdi. */
  const SHOT_COVER = 'data:image/svg+xml;base64,' + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2d95"/>' +
    '<stop offset="0.55" stop-color="#7c3aed"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>' +
    '<rect width="512" height="512" fill="url(#g)"/>' +
    '<circle cx="256" cy="256" r="150" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="10"/>' +
    '<circle cx="256" cy="256" r="96" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="6"/>' +
    '<circle cx="256" cy="256" r="18" fill="#fff"/></svg>'
  ).toString('base64');
  /* Gösterilmelik şov: boş bir zaman çizelgesi ya da klip destesi kartın ne
     yaptığını anlatmıyor. Panele kaydedilmeyen bir yapılandırma veriliyor
     (`external-config`, MCP ve telefonun yolu); ayarlar yukarıda donduruldu,
     sonda panel gerçek yapılandırmaya döndürülüyor. Her şey şablonlardan ve
     yerleşik paletlerden: görüntüdeki her klibe tek tıkla ulaşılabiliyor. */
  const MD_PRESETS = require('../shared/presets-milkdrop.js');
  const realCfg = JSON.parse(JSON.stringify(currentConfig || {}));
  const bar = 60 / 124 * 4; // 124 BPM'de bir ölçü
  const tlClip = (ref, startBar, bars, color) => ({ type: 'preset', ref, start: startBar * bar, dur: bars * bar, fade: 1, color });
  const SHOW = {
    layerStack: { enabled: true },
    layers: [
      { id: 'ly_show_bg', name: 'Background', kind: 'background', type: 'gradient', enabled: true, settings: {} },
      { id: 'ly_show_md', name: 'MilkDrop', kind: 'visualizer', type: 'milkdrop', enabled: true, settings: {} },
      { id: 'ly_show_geo', name: 'Wire Torus', kind: 'visualizer', type: 'geometry', enabled: true, blend: 'screen', opacity: 0.7, settings: {} },
      { id: 'ly_show_bars', name: 'Spectrum', kind: 'visualizer', type: 'bars', enabled: true, blend: 'screen', opacity: 0.55, settings: {} },
      { id: 'ly_show_np', name: 'Track Info', kind: 'nowplaying', type: 'nowplaying', enabled: true, settings: { nowplaying: {
        source: 'manual', mode: 'always', animation: 'none',
        manual: { title: 'Midnight Signal', artist: 'CAYADEV & Aurora', album: 'Night Drive', duration: 214, artwork: SHOT_COVER },
      } } },
    ],
    visualizer: { type: 'milkdrop' },
    /* Efekt zinciri boş olunca README'nin efekt görseli "Add effect…" diyen boş bir kart gösteriyordu. */
    postfx: [
      { id: 'fx_show_bloom', type: 'bloom', enabled: true, opacity: 1, params: { threshold: 0.4, intensity: 1.3, radius: 3 } },
      { id: 'fx_show_chroma', type: 'chroma', enabled: true, opacity: 1, params: { amount: 0.004 } },
      { id: 'fx_show_vignette', type: 'vignette', enabled: true, opacity: 1, params: { amount: 0.35 } },
    ],
    /* Modülasyon görseli: adlı makrolar ve sesten gelen birkaç bağlantı. Boşken sekiz adsız %0 makro
       görünüyordu. Hedefler şovun kendi ayarları (efekt zinciri, katman saydamlığı). */
    modulation: Object.assign({}, realCfg.modulation || {}, {
      enabled: true,
      macros: [['Energy', 0.72], ['Glow', 0.55], ['Motion', 0.4], ['Color Drift', 0.3], ['Strobe', 0], ['Warp', 0.2], ['', 0], ['', 0]]
        .map(([name, value]) => ({ name, value })),
      routes: [
        { id: 'show_r1', enabled: true, source: 'anKick', target: 'postfx.0.params.intensity', min: 0.8, max: 2.4, mode: 'set', curve: 'exp', amount: 1 },
        { id: 'show_r2', enabled: true, source: 'bass', target: 'postfx.1.params.amount', min: 0, max: 0.012, mode: 'set', curve: 'linear', amount: 1 },
        { id: 'show_r3', enabled: true, source: 'lfo1', target: 'postfx.2.params.amount', min: 0.2, max: 0.5, mode: 'set', curve: 'linear', amount: 1 },
        { id: 'show_r4', enabled: true, source: 'macro2', target: 'postfx.0.params.radius', min: 1, max: 5, mode: 'set', curve: 'linear', amount: 1 },
      ],
    }),
    milkdrop: { presetId: MD_PRESETS[0].id, name: MD_PRESETS[0].name, source: MD_PRESETS[0].source },
    timeline: {
      enabled: true,
      tempo: [{ t: 0, bpm: 124, beatsPerBar: 4 }, { t: 24 * bar, bpm: 140, beatsPerBar: 4 }],
      tracks: [
        { name: 'Scenes', color: '#e11d2a', clips: [
          tlClip('amb-aurora', 0, 8), tlClip('club-tunnel', 8, 8), tlClip('club-milkdrop', 16, 8),
          tlClip('geo-lorenz', 24, 8), tlClip('club-strobe', 32, 4),
        ] },
        { name: 'Broadcast', color: '#3b82f6', clips: [
          tlClip('bc-label', 0, 4), tlClip('bc-line', 12, 6), tlClip('bc-minimal', 28, 8),
        ] },
        { name: 'Palette', color: '#a855f7', clips: [
          { type: 'palette', ref: 'Siberpunk', start: 4 * bar, dur: 4 * bar },
          { type: 'palette', ref: 'Neon', start: 20 * bar, dur: 6 * bar },
        ] },
        { kind: 'automation', name: 'Sensitivity', color: '#22c55e', target: 'audio.sensitivity', min: 0, max: 4,
          keys: [{ t: 0, v: 0.8 }, { t: 8 * bar, v: 2.2, curve: 'scurve' }, { t: 16 * bar, v: 1.2 },
            { t: 24 * bar, v: 3.4, curve: 'exp' }, { t: 36 * bar, v: 1 }] },
      ],
      markers: [{ t: 0, name: 'Intro' }, { t: 8 * bar, name: 'Build' }, { t: 16 * bar, name: 'Drop' },
        { t: 24 * bar, name: 'Break' }, { t: 32 * bar, name: 'Outro' }],
      loop: { enabled: true, start: 16 * bar, end: 24 * bar },
      zoom: 9,
      laneHeight: 44,
    },
    clipdeck: {
      enabled: true,
      activeDeck: 'deck',
      decks: [{
        id: 'deck', name: 'Main', rows: 5, cols: 6,
        rowNames: { 0: 'Warm-up', 1: 'Build', 2: 'Drop', 3: 'Break', 4: 'Encore' },
        colNames: { 0: 'Ambient', 1: 'Club', 2: '3D', 3: 'Broadcast', 4: 'Color', 5: 'Accent' },
        slots: [
          ['amb-aurora', 'club-tunnel', 'geo-klein', 'bc-label', 'Siberpunk', 'scr-plasma'],
          ['amb-caustics', 'club-laser', 'geo-lorenz', 'bc-line', 'Neon', null],
          ['amb-flow', 'club-strobe', 'geo-supershape', 'bc-minimal', null, 'club-fireworks'],
          ['amb-ink', 'club-milkdrop', 'geo-chladni', null, null, 'gen-synthwave'],
          [null, 'club-mandala', null, 'bc-amber', null, null],
        ].flatMap((row, r) => row.map((ref, c) => (ref ? {
          row: r, col: c, ref, type: c === 4 ? 'palette' : 'preset', quantize: 'global',
          follow: r === 2 && c === 1 ? 'next' : 'none', dur: r === 2 && c === 1 ? 8 * bar : null,
        } : null)).filter(Boolean)),
      }],
    },
  };
  /* VİTRİN (README'nin başı, 12.11): uygulamanın ana sayfası olan Sahne sayfası, demo bir
     sahneyle ve hareket hâlinde. Şovun önizlemesi panel kartları için dolu ama kalabalık (üç
     görsel üst üste); burada tek bir CaYaDev MilkDrop preseti, gece göğü, gökkuşağı barlar ve
     kapaklı Çalan Parça kartı. Klip sayfanın en üstünde döndüğü için yanıp sönen bir preset
     seçilmiyor (vitrin klibinin kuralı). Ayrı yapılandırma; çekimden sonra şov geri veriliyor. */
  const SHOWCASE_NAME = 'showcase-scene.webp';
  const SHOWCASE_MD = MD_PRESETS.find((x) => x.id === 'md_caya_hologram_globe') || MD_PRESETS[0];
  const SHOWCASE = {
    layerStack: { enabled: true },
    layers: [
      { id: 'ly_sc_bg', name: 'Night Sky', kind: 'background', type: 'nightsky', enabled: true, settings: {} },
      { id: 'ly_sc_md', name: 'MilkDrop', kind: 'visualizer', type: 'milkdrop', enabled: true, blend: 'screen', opacity: 1, settings: {} },
      { id: 'ly_sc_bars', name: 'Spectrum', kind: 'visualizer', type: 'bars', enabled: true, blend: 'screen', opacity: 0.9,
        settings: { visualizer: { position: 'bottom', colorMode: 'rainbow', rainbow: true, barCount: 72, gap: 0.3, cap: true, glow: 0.5 } } },
      { id: 'ly_sc_np', name: 'Track Info', kind: 'nowplaying', type: 'nowplaying', enabled: true, settings: { nowplaying: {
        source: 'manual', style: 'modern', coverOverlay: true, coverSource: 'manual', coverSide: 'left',
        coverSize: 0.24, coverGap: 0.14, coverRadius: 0.08, mode: 'always', animation: 'none',
        align: 'left', x: 0.17, y: 0.13, size: 0.045,
        manual: { title: 'Midnight Signal', artist: 'CAYADEV & Aurora', album: 'Night Drive', duration: 214, artwork: SHOT_COVER },
        show: { title: true, artist: true, album: false, total: false },
      } } },
    ],
    visualizer: { type: 'milkdrop' },
    postfx: [
      { id: 'fx_sc_bloom', type: 'bloom', enabled: true, opacity: 1, params: { threshold: 0.45, intensity: 1.1, radius: 3 } },
      { id: 'fx_sc_vignette', type: 'vignette', enabled: true, opacity: 1, params: { amount: 0.3 } },
    ],
    milkdrop: { presetId: SHOWCASE_MD.id, name: SHOWCASE_MD.name, source: SHOWCASE_MD.source },
  };
  /* Panel görüntüleri, hepsi şov yapılandırmasında. [sayfa, dosya, görünmesi gereken öğe,
     hazırlık]. Sayfanın düzeni değişince eski adres sessizce başka bir ekranı kaydederdi:
     öğe yoksa görüntü YAZILMAZ ve koşu başarısız biter. MCP kartı bilerek yok: açıkken kurulum
     komutu kullanıcının uygulama veri klasörünün yolunu gösteriyor. */
  const SHELL = 'window.SVSceneShell';
  const PANELS = [
    ['scene', 'panel-scene.png', '#svInspector .layer-tabs', `${SHELL}.select('ly_show_md');${SHELL}.setShelf('milkdrop')`],
    ['scene', 'panel-layers.png', '#svInspector .layer-tabs', `${SHELL}.select('ly_show_bars');setTimeout(function(){Array.from(document.querySelectorAll('button')).filter(function(b){return b.textContent==='Go to the matching shelf'&&b.getClientRects().length;}).slice(0,1).forEach(function(b){b.click();});},500)`],
    ['scene', 'panel-milkdrop.png', '.md-grid', `${SHELL}.select('ly_show_md');${SHELL}.setShelf('milkdrop')`],
    ['scene', 'panel-effects.png', '.card[data-card="effects"]', `${SHELL}.setShelf('effects')`],
    ['scene', 'panel-modulation.png', '.card[data-card="modulation"]', `${SHELL}.setShelf('modulation')`],
    ['scene', 'panel-templates.png', '.card[data-card="templates"]', `${SHELL}.setShelf('templates')`],
    ['scene', 'panel-transition.png', '.card[data-card="transition"]', `${SHELL}.select('')`],
    ['scene', 'panel-geometry.png', '.card[data-card="geometry"]', `${SHELL}.select('ly_show_geo')`],
    // Düzen editörü (#994): aynı önizleme büyük çerçevede, öğeler ve güvenli alanlar
    ['scene', 'panel-layout.png', '#layTitle', `${SHELL}.select('ly_show_np');window.SVLayoutEditor.open()`, 'close-layout'],
    ['live', 'panel-clipdeck.png', '.card[data-card="clipdeck"]', "window.SVLiveShell.setLower('deck')"],
    ['time', 'panel-timeline.png', '.card[data-card="timeline"]'],
    ['studio', 'panel-studio.png', '.card[data-card="studio"]', "window.SVPanel.setSection('studio')"],
    ['studio', 'panel-mdedit.png', '.card[data-card="mdedit"]', "window.SVPanel.setSection('mdedit');document.querySelector('.card[data-card=\"mdedit\"] button').click()"],
    // Kurulum sayfaları ilk bölümleriyle açılıyor (Ses Kaynakları, MIDI): bölüm açıkça seçilir
    ['audio', 'panel-analysis.png', '.card[data-card="deepanalysis"]', "window.SVPanel.setSection('deepanalysis')"],
    ['output', 'panel-mapping.png', '.card[data-card="mapping"]', "window.SVPanel.setSection('mapping')"],
    ['output', 'panel-record.png', '.card[data-card="record"]', "window.SVPanel.setSection('record')"],
    ['output', 'panel-output.png', '.card[data-card="stream"]', "window.SVPanel.setSection('stream')"],
    ['control', 'panel-control.png', '.card[data-card="oscOut"]', "window.SVPanel.setSection('oscOut')"],
    /* Canlı sayfası EN SONDA: örnek sahneler kuruluyor ve biri canlıya alınıyor, yani panelin
       katmanları şovdan sahneye dönüyor. Sekiz örnek sahne (ilk açılıştaki düğmenin kurduğu),
       MilkDrop Flow canlıda, Aurora sırada ve T-bar yarıda: iki sahnenin karışımı. Çubuk dış
       denetimde önce kendi ucunda "yakalanmalı" (live-shell tbarTo), o yüzden adım adım. */
    ['live', 'panel-live.png', '#svLive .sv-tlever', [
      "var P=window.SVPanel;window.SVLiveShell.setLower('scenes');if(!P.scenes().length)P.addStarterScenes();",
      'var s=P.scenes();P.applyScene(s[0].id);',
      "setTimeout(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'F3',bubbles:true}));},2600);",
      'setTimeout(function(){var L=window.SVLiveShell;[0.01,0.1,0.2,0.3,0.4,0.45].forEach(function(v,i){setTimeout(function(){L.tbarTo(v);},i*120);});},4200);',
    ].join(''), 'wait:7000'],
  ];
  const missing = [];
  if (adminWin && !adminWin.isDestroyed() && (PANELS.some((p) => want(p[1])) || want('panel-remote.png') || want(SHOWCASE_NAME))) {
    const awc = adminWin.webContents;
    awc.send('external-config', Object.assign({}, realCfg, SHOW));
    /* Panel görüntüleri boyunca da sentetik ses: üreticide gerçek yakalama kapalı, önizleme demo
       sinyalinde kalıyor ve Ses Çözümlemesi (yalnız gerçek karede ölçüyor) bütün değerleri "—" ve
       "silent" gösteriyordu. Sahnelerin pompasıyla aynı kare. */
    const pt0 = Date.now();
    const panelPump = setInterval(() => {
      if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('native-audio', makeFrame((Date.now() - pt0) / 1000));
    }, 25);
    await wait(1500);
    if (want(SHOWCASE_NAME)) {
      let sharp = null;
      try { sharp = require('sharp'); } catch (e) { console.log('[SHOTS] sharp yok, atlandı: ' + SHOWCASE_NAME); }
      if (sharp) {
        try {
          awc.send('external-config', Object.assign({}, realCfg, SHOWCASE));
          await wait(1500);
          await awc.executeJavaScript("window.SVPanel.setCategory('scene')");
          await wait(900);
          await awc.executeJavaScript(`(function(){${SHELL}.select('ly_sc_md');${SHELL}.setShelf('milkdrop')})()`);
          /* Raftaki küçük resimler arka planda çiziliyor; yeni bir profilde ilk koşu birkaç
             dakika sürebilir. Boş kutularla klip yazılmaz. */
          let ready = false;
          for (let k = 0; k < 480 && !ready; k++) {
            await wait(500);
            ready = await awc.executeJavaScript(
              "(function(){var b=[].slice.call(document.querySelectorAll('.md-grid .md-thumb-box img')).slice(0,12);" +
                'return b.length>=8&&b.every(function(i){return i.complete&&i.naturalWidth>0;});})()'
            ).catch(() => false);
          }
          if (!ready) throw new Error('raftaki küçük resimler çizilmedi');
          await wait(3000);
          await assertNoDevice(adminWin);
          /* Kareler boyama aboneliğinden: capturePage bu pencerede kare başına ~360 ms sürüyordu
             (klip saniyede 3 kare). Abonelik ham BGRA bitmap veriyor; PNG'ye çeviri çekimden sonra.
             Kare süreleri gerçek aralıklar, klip gerçek hızında oynuyor. */
          const raw = await new Promise((resolve) => {
            const wc = adminWin.webContents;
            const got = [];
            let last = 0;
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              try { wc.endFrameSubscription(); } catch (e) { /* kapanmış */ }
              resolve(got);
            };
            wc.beginFrameSubscription(false, (image) => {
              const now = Date.now();
              if (done || now - last < 75) return;
              last = now;
              const sz = image.getSize();
              got.push({ buf: Buffer.from(image.toBitmap()), w: sz.width, h: sz.height, t: now });
              if (got.length >= 56) finish();
            });
            setTimeout(finish, 20000);
          });
          await assertNoDevice(adminWin);
          const frames = raw.filter((f) => raw.length && f.w === raw[0].w && f.h === raw[0].h);
          if (frames.length < 24) throw new Error('kare aboneliği az kare verdi: ' + frames.length);
          const bufs = [];
          for (const f of frames) {
            for (let i = 0; i < f.buf.length; i += 4) { const b = f.buf[i]; f.buf[i] = f.buf[i + 2]; f.buf[i + 2] = b; }
            bufs.push(await sharp(f.buf, { raw: { width: f.w, height: f.h, channels: 4 } }).png().toBuffer());
          }
          const delays = frames.map((f, i) => (i + 1 < frames.length ? frames[i + 1].t - f.t : 80));
          await sharp(bufs, { join: { animated: true } })
            .webp({ loop: 0, delay: delays, quality: 90, effort: 6, smartSubsample: true })
            .toFile(path.join(shotsDir, SHOWCASE_NAME));
          console.log('[SHOTS] saved ' + SHOWCASE_NAME + ' (' + bufs.length + ' kare, ' +
            Math.round((frames[frames.length - 1].t - frames[0].t) / Math.max(1, frames.length - 1)) + ' ms)');
        } catch (e) {
          missing.push(SHOWCASE_NAME + ': ' + (e && e.message));
        }
        awc.send('external-config', Object.assign({}, realCfg, SHOW));
        await wait(1500);
      }
    }
    /* Şovda sahneler de olsun: ilk açılıştaki "Örnek sahneleri ekle" düğmesinin kurduğu sekiz sahne.
       Zaman sayfasının Sahneler listesi ve raftaki Sahne sekmesi boş görünmesin. Düğmenin bildirimi
       ilk görüntüye girmesin diye gizlenir. */
    await awc.executeJavaScript(
      "(function(){var P=window.SVPanel;if(P&&P.addStarterScenes&&!P.scenes().length)P.addStarterScenes();" +
        "setTimeout(function(){document.querySelectorAll('.toast').forEach(function(t){t.classList.add('hidden');});},300);})()"
    ).catch(() => {});
    await wait(1200);
    for (const [page, name, need, prep, after] of PANELS) {
      if (!want(name)) continue;
      try {
        await awc.executeJavaScript(`window.SVPanel.setCategory(${JSON.stringify(page)})`);
        await wait(900);
        if (prep) {
          await awc.executeJavaScript(`(function(){${prep}})()`);
          await wait(1200);
        }
        // Hazırlığı zamanlayıcılarla süren görüntüler (Canlı: sahne, sıra, T-bar) kendi süresini bekler
        if (after && /^wait:\d+$/.test(after)) await wait(Number(after.slice(5)));
        const found = await awc.executeJavaScript(
          `(function(){var c=document.querySelector(${JSON.stringify(need)});if(!c||!c.getClientRects().length)return false;` +
            "c.style.scrollMarginTop='96px';c.scrollIntoView({block:'start'});return true})()"
        );
        if (!found) { missing.push(name + ' (' + need + ')'); continue; }
        await wait(1200);
        await save(adminWin, name);
        if (after === 'close-layout') await awc.executeJavaScript('window.SVLayoutEditor && window.SVLayoutEditor.close()').catch(() => {});
      } catch (e) {
        missing.push(name + ': ' + (e && e.message));
      }
    }
    /* TELEFON KUMANDASI (#995): uygulamanın kendi yayın sunucusundan, telefon boyutunda, şov
       hâlâ panelde açıkken (sahneler ve canlı sahne kumandada da görünsün). Sunucu yalnız bu
       görüntü için, yalnız bu makineye (127.0.0.1) ve boş bir kapıda açılıp kapanır. */
    if (want('panel-remote.png')) {
      const prevStream = currentConfig && currentConfig.stream;
      let rw = null;
      try {
        const port = await new Promise((resolve, reject) => {
          const s = require('net').createServer();
          s.on('error', reject);
          s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
        });
        currentConfig.stream = Object.assign({}, prevStream, { enabled: true, port, lan: false, requireToken: false, remote: true });
        const st = await syncStreamServer();
        if (!st || !st.running) throw new Error('yayın sunucusu açılmadı');
        rw = new BrowserWindow({ width: 430, height: 932, show: true, frame: false, backgroundColor: '#0b0910', webPreferences: { backgroundThrottling: false } });
        await rw.loadURL('http://127.0.0.1:' + port + '/remote');
        let ok = false;
        for (let k = 0; k < 40 && !ok; k++) {
          await wait(250);
          ok = await rw.webContents.executeJavaScript("/Bağlı|Connected/.test((document.getElementById('statusText')||{}).textContent||'')").catch(() => false);
        }
        if (!ok) throw new Error('kumanda bağlanmadı');
        await wait(2500);
        await save(rw, 'panel-remote.png');
      } catch (e) {
        missing.push('panel-remote.png: ' + (e && e.message));
      } finally {
        if (rw && !rw.isDestroyed()) rw.destroy();
        if (currentConfig) currentConfig.stream = prevStream;
        await syncStreamServer().catch(() => {});
      }
    }
    clearInterval(panelPump);
    awc.send('external-config', realCfg);
    await wait(600);
  }
  if (missing.length) {
    console.log('[SHOTS] HEDEF BULUNAMADI, görüntü yazılmadı:\n  ' + missing.join('\n  '));
    process.exitCode = 1;
  }

  // ==========================================================================
  // 2) Sahneler — hazır şablonlardan, canlı sinyalle
  // ==========================================================================
  const vw = new BrowserWindow({
    width: 1600,
    height: 900,
    frame: false,
    backgroundColor: '#000000',
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload-visualizer.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  await vw.loadFile(path.join(__dirname, '..', 'visualizer', 'index.html'));
  await wait(1200);

  const t0 = Date.now();
  const pump = setInterval(() => {
    const frame = makeFrame((Date.now() - t0) / 1000);
    if (!vw.isDestroyed()) vw.webContents.send('native-audio', frame);
    // Panelin canlı önizlemesi ve seviye ölçerleri de dolu görünsün
    if (adminWin && !adminWin.isDestroyed()) adminWin.webContents.send('native-audio', frame);
  }, 25);

  const base = loadSettings() || {};
  // Sahne dışındaki alanlar sabitlensin: güç ayarı ve imleç görüntüyü etkiler
  base.power = Object.assign({}, base.power, { fpsCap: 60, renderScale: 1, pauseOnSilence: false, hideCursor: true });
  /* Ses hassasiyeti: fabrika değeri (0,25) gerçek, yüksek sesli müzik içindir.
     Demo sinyali onun kadar yüklü değil; barlar zaman verisinden (Goertzel)
     hesaplandığından beri görseller sönük çıkıyordu — kısa barlar, cılız dalgalar.
     Görüntü kullanıcının elle çevirdiği bir ayara bağlı kalmasın diye sabit. */
  const SHOT_SENS = 0.6;
  base.audio = Object.assign({}, base.audio, { sensitivity: SHOT_SENS });

  /* Medya katmanı KAPATILIR.

     Kaydedilmiş ayarlarda medya açık ve kaynağı web kamerasıysa, ekran
     görüntüsü üreticisi kamerayı açar: işletim sistemi kamera göstergesini
     yakar ve kullanıcının odası README görsellerine girebilir. Bir belge
     aracının sessizce kamera açması kabul edilebilir değil.

     Ayrıca üretilen görüntüyü makineye bağımlı kılardı; aynı komut başka
     bir bilgisayarda başka bir kare üretirdi. */
  base.media = Object.assign({}, base.media, { enabled: false, source: 'file' });

  /* Şablonu görselleştirici penceresinin İÇİNDE uygula: şablon motoru orada
     zaten yüklü ve aynı kodu iki yerde tutmak gerekmiyor. */
  /* `post`: şablondan sonra `cfg` üzerinde koşan kısa bir JS parçası (ör.
     katman listesini değiştirmek; deepMerge dizileri birleştiremiyor). */
  const applyTemplate = async (id, over, post) => {
    /* Logo kullanıcınınki gibi TABANDAN veriliyor: şablon onu kendi logo
       katmanlarına taşıyor (templates.js apply). Sonradan `over` ile
       yazılan logo o katmanlara ulaşmıyordu; yayın sahneleri, şablonlar
       logo katmanı taşımaya başlayalı (b6ef117) logosuz çıkıyordu. */
    const from = over && over.logo && over.logo.src
      ? Object.assign({}, base, { logo: Object.assign({}, base.logo, { src: over.logo.src }) })
      : base;
    /* Sahne geçişi kapalı: bazı şablonlar 2,5 sn'lik geçiş kuruyor ve
       bekleme ondan kısaysa görüntüye önceki sahnenin hayaleti giriyordu —
       metin sahnesinde bir önceki yayın sahnesinin başlığı, GIF'lerin ilk
       karelerinde önceki sahne. */
    const cfg = await vw.webContents.executeJavaScript(
      '(function(){' +
        'var base=' + JSON.stringify(from) + ';' +
        'var t=(window.SVTemplates.TEMPLATES||[]).filter(function(x){return x.id===' + JSON.stringify(id) + ';})[0];' +
        'if(!t) return null;' +
        'var out=window.SVTemplates.apply(base,t,{defaultConfig:window.SV.defaultConfig,deepMerge:window.SV.deepMerge,clone:window.SV.clone});' +
        'var over=' + JSON.stringify(over || {}) + ';' +
        'var cfg=window.SV.deepMerge(out, over);' +
        'cfg.transition=Object.assign({},cfg.transition,{enabled:false});' +
        (post || '') +
        'return cfg;' +
      '})()'
    );
    if (!cfg) { console.log('[SHOTS] şablon yok: ' + id); return false; }
    vw.webContents.send('config', cfg);
    return true;
  };

  /* README için seçilen sahneler. Hepsi kullanıcının Kitaplık > Hazır
     Şablonlar kartından tek tıkla ulaşabileceği şeyler; görüntüdeki şeyin
     ulaşılabilir olması, ulaşılamaz bir şeyi göstermekten iyidir. */
  /* Müzik videosu şablonları logo ve parça bilgisi ister; ekran görüntüsü
     bunlarsız yarım görünürdü. Logo, dosyaya bağımlı kalmamak için burada
     üretiliyor. */
  const SHOT_LOGO = 'data:image/svg+xml;base64,' + Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">' +
    '<rect width="256" height="256" rx="26" fill="#ffffff"/>' +
    '<path d="M60 176V80h30c26 0 42 18 42 48s-16 48-42 48H60zm30-24h6c11 0 18-9 18-24s-7-24-18-24h-6v48z" fill="#111"/>' +
    '<circle cx="176" cy="104" r="20" fill="#111"/><rect x="160" y="128" width="32" height="48" rx="8" fill="#111"/>' +
    '</svg>'
  ).toString('base64');
  const NOW_PLAYING = {
    logo: { enabled: true, src: SHOT_LOGO },
    text: { nowPlaying: { title: 'MIDNIGHT SIGNAL', artist: 'CAYADEV & AURORA' } },
  };
  /* Kart şablonları parça bilgisini ve kapağı "Çalan Parça" katmanından
     çiziyor; katman sistemden okuyor ve üretim sırasında çalan parça yok.
     Görüntü için katmanlar elle yazılan parçaya ve kapağa çevrilir. */
  const NP_TRACK = { title: 'MIDNIGHT SIGNAL', artist: 'CAYADEV & AURORA', album: '', artwork: SHOT_COVER };
  /* Cover Ring kapağı logo katmanından alıyor: genel `nowplaying.manual`
     kapağı da yazılır, logo katmanı onu parça resmi olarak gösterir. */
  const NP_POST = '(cfg.layers||[]).forEach(function(l){' +
    'if(l&&l.kind==="nowplaying"&&l.settings&&l.settings.nowplaying){' +
    'l.settings.nowplaying.source="manual";' +
    'l.settings.nowplaying.manual=' + JSON.stringify(NP_TRACK) + ';' +
    '}});' +
    'cfg.nowplaying=Object.assign({},cfg.nowplaying,{enabled:true,manual:' + JSON.stringify(NP_TRACK) + '});';
  const postFor = (over) => (over === NOW_PLAYING ? NP_POST : '');

  const SCENES = [
    ['club-strobe', 'scene-club-strobe.png', 2200],
    ['club-tunnel', 'scene-tunnel.png', 2200],
    ['club-milkdrop', 'scene-milkdrop.png', 3200],
    ['club-attractor', 'scene-attractor.png', 2600],
    ['geo-lorenz', 'scene-lorenz.png', 2600],
    ['geo-klein', 'scene-klein.png', 2400],
    ['geo-supershape', 'scene-supershape.png', 2400],
    ['gen-synthwave', 'scene-synthwave.png', 2200],
    ['gen-dnb', 'scene-dnb.png', 2200],
    ['amb-aurora', 'scene-aurora.png', 2400],
    ['amb-caustics', 'scene-caustics.png', 2400],
    ['amb-flow', 'scene-flowfield.png', 3000],
    ['geo-knot', 'scene-knot.png', 2400],
    ['geo-chladni', 'scene-chladni.png', 2400],
    ['scr-stained', 'scene-stained.png', 2200],
    ['mus-chroma', 'scene-chroma.png', 2600],
    ['mus-galaxy', 'scene-galaxy.png', 2600],
    ['scr-plasma', 'scene-plasma.png', 2200],
    ['evt-gala', 'scene-gala.png', 2200],
    // Müzik videosu kartları: kapak ve parça bilgisi tek katmanda, barlar aynı kenar boşluğunda
    ['bc-label', 'scene-broadcast-label.png', 2600, NOW_PLAYING],
    ['bc-line', 'scene-broadcast-line.png', 2600, NOW_PLAYING],
    ['bc-minimal', 'scene-broadcast-minimal.png', 2600, NOW_PLAYING],
    ['bc-amber', 'scene-broadcast-amber.png', 2600, NOW_PLAYING],
    ['bc-ring', 'scene-broadcast-ring.png', 2600, NOW_PLAYING],
    ['bc-stage', 'scene-broadcast-stage.png', 2600, NOW_PLAYING],
  ];

  /* Özenle üretilmiş iki görüntü (73a7d43): README'nin MilkDrop görselleri
     kendi presetlerimizden, ortak demo sesiyle ve ayrıca ayarlanarak
     üretildi — fotoğraf Kutup Işığı'ndan, GIF Sonsuz Tünel'den, 11 fps ve
     iki geçişli paletle. Buradaki şablon yolu onları başka ayarlarla
     (GIF'te başka preset, kare hızı ve tek geçişli palet) ezerdi. Tam koşu
     da `--only=scene-` gibi geniş bir süzgeç de atlıyor; yalnız açıkça
     istenirse (`--only=milkdrop`) üretiliyor. */
  const CURATED = new Set(['scene-milkdrop.png', 'demo-milkdrop.gif']);
  const wantShot = (name) => want(name) && (!CURATED.has(name) || SHOTS_ONLY.includes('milkdrop'));

  for (const [id, name, settle, over] of SCENES) {
    if (!wantShot(name)) continue;
    if (!(await applyTemplate(id, over, postFor(over)))) continue;
    await wait(settle);
    await save(vw, name);
  }

  // Metin / şarkı sözü katmanı: ayrı, çünkü şablonlarda yok
  if (want('scene-text.png')) await applyTemplate('amb-aurora', {
    visualizer: { type: 'text' },
    text: {
      enabled: true, source: 'static', content: 'CAYADEV',
      size: 0.16, weight: 800, perCharacter: true, audioScale: 0.18, outline: 0.25, shadow: 0.5,
    },
  });
  if (want('scene-text.png')) {
    await wait(2000);
    await save(vw, 'scene-text.png');
  }

  if (want('scene-nowplaying.png')) {
    const np = {
      source: 'manual', style: 'modern', coverOverlay: true, coverSource: 'manual', coverSide: 'left',
      coverSize: 0.24, coverGap: 0.14, coverRadius: 0.08, mode: 'always', animation: 'none',
      align: 'left', x: 0.25, y: 0.74, size: 0.055,
      manual: { title: 'Midnight Signal', artist: 'CAYADEV & Aurora', album: 'Night Drive', duration: 214, artwork: SHOT_COVER },
      show: { title: true, artist: true, album: true, total: true },
    };
    const ok = await applyTemplate('amb-aurora', { nowplaying: np },
      'var L=window.SVLayers;if(L&&L.synthesize&&!(cfg.layers&&cfg.layers.length)){cfg.layers=L.synthesize(cfg);}' +
      "cfg.layers=(cfg.layers||[]).concat([{id:'np_shot',name:'Now Playing',enabled:true,kind:'nowplaying',type:'nowplaying'," +
      'blend:"normal",opacity:1,settings:{nowplaying:' + JSON.stringify(np) + '}}]);' +
      'cfg.layerStack=Object.assign({},cfg.layerStack,{enabled:true});');
    if (ok) {
      await wait(2400);
      await save(vw, 'scene-nowplaying.png');
    }
  }

  // ==========================================================================
  // 3) Hareketli demolar
  // ==========================================================================
  const GIFS = [
    ['club-tunnel', 'demo-tunnel.gif', 34, 60, 760],
    ['club-milkdrop', 'demo-milkdrop.gif', 34, 60, 760],
    ['geo-lorenz', 'demo-geometry.gif', 30, 65, 760],
    ['gen-dnb', 'demo-dnb.gif', 30, 65, 760],
  ];
  for (const [id, name, frames, delay, width] of GIFS) {
    if (!wantShot(name)) continue;
    if (!(await applyTemplate(id))) continue;
    await wait(1600);
    await saveGif(vw, name, frames, delay, width);
  }

  /* Vitrin klibi: README'nin en üstündeki tek GIF. Birkaç şablon art arda,
     her biri ~1 sn. Boyut sınırlı tutuluyor (GitHub büyük GIF'i geç yükler):
     sınırlı palet ve hafif titreme. MilkDrop sahnesi kendi presetimizle.
     Çakar ışık (club-strobe) bilerek yok: sayfanın en üstünde yanıp sönen
     bir görüntü ışığa duyarlı okuyucuya zarar verebilir. */
  /* v4 vitrini (#905): en yeni CaYaDev MilkDrop presetleri, çok geçişli Studio zemini (Mürekkep
     Akışı) üstünde yeni bir mod, yeni Korona, sonra 3B, synthwave ve yayın kartı. Üçüncü öğe
     bekleme süresi: mürekkep birikerek doluyor. */
  const mdOver = (name) => {
    const p = MD_PRESETS.find((x) => x.name === name) || MD_PRESETS[0];
    return { milkdrop: { presetId: p.id, name: p.name, source: p.source } };
  };
  const heroLayers = (bg, vis, extra) => Object.assign({
    layerStack: { enabled: true },
    layers: [
      { id: 'ly_hero_bg', name: 'Background', kind: 'background', type: bg, enabled: true, opacity: 1, blend: 'normal', settings: {} },
      { id: 'ly_hero_vis', name: 'Visualizer', kind: 'visualizer', type: vis, enabled: true, opacity: 1, blend: 'normal', settings: {} },
    ],
  }, extra || {});
  const HERO = [
    ['club-milkdrop', mdOver('Hologram Globe')],
    ['club-milkdrop', heroLayers('custom', 'liquidspectrum', { custom: { backgroundId: 'sh_ink_flow' } }), 3200],
    ['club-milkdrop', mdOver('Stained Glass')],
    ['club-milkdrop', heroLayers('nightsky', 'corona')],
    ['geo-lorenz'],
    ['gen-synthwave'],
    ['bc-label', NOW_PLAYING],
  ];
  /* Klibin başı kullanıcının kendi kaydı (demo-visualizer.gif, 10.10):
     degrade üzerinde logolu gökkuşağı barlar. Uygulamadan üretilmiyor, elle
     kaydedildi; kareleri olduğu gibi alınıp aynı genişliğe getiriliyor.
     Dosyada yalnız ilk karenin süresi yazılı, gerisi 0 (tarayıcı 0'ı
     100 ms oynatıyor); burada bütün klip gibi 75 ms.

     Biçim animasyonlu WebP (12.10). GIF bütün klibe tek bir 128 renklik
     palet veriyordu: açık degrade, koyu MilkDrop ve pembe sahneler aynı
     paleti paylaşınca logonun kırmızısı somona döndü, synthwave gökyüzü
     basamaklandı. Ham kareye göre ölçüldü (9 kare, PSNR): eski GIF 30,4 dB
     (en kötü 25), WebP q90 35,2 dB (en kötü 31), 4,9 MB yerine 5,1 MB. Kare
     başına paletli GIF 41,7 dB ama 15 MB. */
  const HERO_LEAD = path.join(shotsDir, 'demo-visualizer.gif');
  if (want('hero.webp')) {
    let sharp = null;
    try { sharp = require('sharp'); } catch (e) { console.log('[SHOTS] sharp yok, atlandı: hero.webp'); }
    if (sharp) {
      const bufs = [];
      if (fs.existsSync(HERO_LEAD)) {
        const meta = await sharp(HERO_LEAD, { animated: true }).metadata();
        for (let i = 0; i < (meta.pages || 1); i++) {
          bufs.push(await sharp(HERO_LEAD, { page: i }).resize(800, 450, { fit: 'cover' }).png().toBuffer());
        }
      }
      for (const [id, over, settle] of HERO) {
        if (!(await applyTemplate(id, over, postFor(over)))) continue;
        await wait(settle || 1500);
        for (let k = 0; k < 14; k++) {
          const img = await vw.webContents.capturePage();
          bufs.push(await sharp(img.toPNG()).resize(800).png().toBuffer());
          await wait(70);
        }
      }
      await sharp(bufs, { join: { animated: true } })
        // Süre kare başına: tek sayı verilince WebP'de yalnız ilk kare 75 ms oluyordu
        .webp({ loop: 0, delay: bufs.map(() => 75), quality: 90, effort: 6, smartSubsample: true })
        .toFile(path.join(shotsDir, 'hero.webp'));
      console.log('[SHOTS] saved hero.webp');
    }
  }

  /* Klasik görünüşler, hareketli: uygulamanın ilk sürümlerinden beri olan
     parlak degrade arkaplan + bar/dalga/çember. Şablonsuz, fabrika
     ayarlarından; logo uygulamanın kendi simgesi. */
  let APP_LOGO = null;
  try { APP_LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'logo-256.png')).toString('base64'); } catch (e) { /* logosuz */ }
  const PAL = {
    aurora: ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'],
    neon: ['#ff00cc', '#3333ff', '#00ffe0', '#9d00ff', '#ff0066'],
    ocean: ['#0f2027', '#1c92d2', '#2af5d4', '#136a8a', '#0b486b'],
    night: ['#020111', '#191654', '#43377c', '#7b2ff7', '#22264b'],
    forest: ['#0b3d2e', '#1e6f5c', '#56c596', '#a3eb9d', '#0f5132'],
    sunset: ['#ff5e62', '#ff9966', '#ffcf6b', '#c94b8e', '#5b2c83'],
  };
  const grad = (style, colors, b, h) => ({ type: 'gradient', gradient: { style, colors, audioBrightness: b, audioHue: h } });
  const rainbow = (v) => Object.assign({ colorMode: 'rainbow', rainbow: true }, v);
  const withLogo = APP_LOGO ? { logo: { enabled: true, src: APP_LOGO, scale: 0.16, glow: 0.35, pulse: 0.3, x: 0.5, y: 0.5 } } : {};
  const CLASSIC = [
    ['demo-visualizer.gif', Object.assign({ visualizer: rainbow({ type: 'centerBars', barCount: 84, gap: 0.2, glow: 0.55 }), background: grad('plasma', PAL.neon, 0.9, 0.12) }, withLogo)],
    ['demo-bars.gif', { visualizer: rainbow({ type: 'bars', position: 'bottom', barCount: 72, gap: 0.28, cap: true, glow: 0.5 }), background: grad('soft', PAL.aurora, 0.6, 0.1) }],
    ['demo-circular.gif', Object.assign({ visualizer: rainbow({ type: 'circular', barCount: 120, gap: 0.1, glow: 0.55 }), background: grad('soft', PAL.forest, 0.6, 0.1) }, withLogo)],
    ['demo-mirror.gif', { visualizer: rainbow({ type: 'bars', position: 'bottom', mirror: true, barCount: 72, gap: 0.32, cap: true, glow: 0.6, sensitivity: 0.5 }), background: grad('plasma', PAL.ocean, 0.3, 0.05) }],
    ['demo-wave.gif', { visualizer: rainbow({ type: 'wave', thickness: 0.75, lineWidth: 6, glow: 0.8, mirror: false, sensitivity: 1.2 }), background: grad('plasma', PAL.night, 1.0, 0.15) }],
    ['demo-sunset.gif', { visualizer: { type: 'wave', colorMode: 'custom', rainbow: false, color: '#ffd3b6', thickness: 0.55, lineWidth: 4, glow: 0.5, mirror: true }, background: grad('soft', PAL.sunset, 0.6, 0.06) }],
  ];
  for (const [name, over] of CLASSIC) {
    if (!want(name)) continue;
    const cfg = await vw.webContents.executeJavaScript(
      '(function(){var c=window.SV.defaultConfig();' +
        'c=window.SV.deepMerge(c,' + JSON.stringify(over) + ');' +
        'c.audio=Object.assign({},c.audio,{sensitivity:' + SHOT_SENS + '});' +
        'c.power=Object.assign({},c.power,' + JSON.stringify(base.power) + ');' +
        'c.transition=Object.assign({},c.transition,{enabled:false});' +
        "c.media=Object.assign({},c.media,{enabled:false,source:'file'});" +
        'return c;})()'
    );
    vw.webContents.send('config', cfg);
    await wait(1600);
    await saveGif(vw, name, 28, 60, 560);
  }

  /* Mod kolajları: kataloğun TAMAMI (mode-catalog.js), İngilizce adlarıyla.
     Elle seçilmiş bir liste yeni modları göstermiyordu; eski kolaj 59 modun
     on altısını gösteriyordu. Her kare fabrika ayarlarından: kullanıcının
     ayarına bağlı değil. */
  const MC = require('../shared/mode-catalog.js');
  let label = (s) => s;
  if (adminWin && !adminWin.isDestroyed()) {
    try {
      const names = await adminWin.webContents.executeJavaScript(
        '(function(){var C=window.SVModeCatalog,t=window.SVI18n.t,o={};' +
          'C.VISUALIZERS.concat(C.BACKGROUNDS).forEach(function(m){o[m.label]=t(m.label);});return o;})()'
      );
      label = (s) => names[s] || s;
    } catch (e) { /* Türkçe adlarla devam */ }
  }
  const SHEET_EXTRA = {
    visualizer: {
      text: { text: { enabled: true, source: 'static', content: 'CAYADEV', size: 0.16, weight: 800, perCharacter: true } },
      nowplaying: { nowplaying: { source: 'manual', style: 'modern', mode: 'always', animation: 'none', size: 0.1, y: 0.62, manual: { title: 'Midnight Signal', artist: 'CAYADEV & Aurora', duration: 214 } } },
      milkdrop: { milkdrop: { presetId: MD_PRESETS[0].id, name: MD_PRESETS[0].name, source: MD_PRESETS[0].source } },
      custom: { custom: { visualizerId: 'sh_specring' } },
      // Fabrika ayarında barlar ortada ve Merkez moduna benziyor; kolajda alttan
      bars: { visualizer: { position: 'bottom' } },
      // İnce çizgili ve koyu modlar küçük karede kayboluyordu
      ...Object.fromEntries(['tunnel', 'flowfield', 'moire', 'galaxy', 'ripplegrid', 'cardioid', 'ridges', 'terrain', 'ribbon']
        .map((id) => [id, { visualizer: { glow: 1, sensitivity: 2, lineWidth: 7, thickness: 0.9 } }])),
      lissajous: { visualizer: { glow: 1, sensitivity: 4, lineWidth: 6, thickness: 0.9 } },
      // Ortadaki görsel katmanın kendi ayarında
      logoorb: { layers: [
        { id: 'bg', kind: 'background', type: 'solid', name: 'bg', enabled: true, opacity: 1, blend: 'normal' },
        { id: 'orb', kind: 'visualizer', type: 'logoorb', name: 'orb', enabled: true, opacity: 1, blend: 'normal',
          settings: { logo: { enabled: true, source: 'manual', src: 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'logo-256.png')).toString('base64') }, visualizer: { orbSize: 0.62, orbEchoes: 8, orbLogoScale: 1.15 } } },
      ] },
    },
    background: {
      custom: { custom: { backgroundId: 'sh_aurora' } },
    },
  };
  const modeSheet = async (kind, name) => {
    let sharp;
    try { sharp = require('sharp'); } catch (e) { console.log('[SHOTS] sharp yok, kolaj atlandı: ' + name); return; }
    const list = (kind === 'visualizer' ? MC.VISUALIZERS : MC.BACKGROUNDS)
      // 'shape' boş başlayan bir katman aracı: görselleştirici sayılmıyor, karesi de boş çıkıyor
      .filter((m) => m.id !== 'none' && !(kind === 'visualizer' && m.id === 'shape'));
    const TW = 320, TH = 180, LH = 30, COLS = 6;
    const tiles = [];
    for (const m of list) {
      const x = [
        /* Fabrika hassasiyeti gerçek ses içindir; demo sesinde modların
           yarısı soluk kalıyordu. Kolajda gökkuşağı ve biraz daha hassasiyet. */
        kind === 'visualizer'
          ? { audio: { sensitivity: SHOT_SENS }, background: { type: 'solid', solidColor: '#07070d' },
            visualizer: { type: m.id, colorMode: 'rainbow', rainbow: true, glow: 0.6 } }
          : { audio: { sensitivity: SHOT_SENS }, background: { type: m.id, solidColor: '#3b1d6e' }, visualizer: { type: 'none' } },
        SHEET_EXTRA[kind][m.id] || {},
      ];
      const cfg = await vw.webContents.executeJavaScript(
        '(function(){var c=window.SV.defaultConfig();' +
          'c=window.SV.deepMerge(window.SV.deepMerge(c,' + JSON.stringify(x[0]) + '),' + JSON.stringify(x[1]) + ');' +
          'c.power=Object.assign({},c.power,' + JSON.stringify(base.power) + ');' +
          'c.transition=Object.assign({},c.transition,{enabled:false});' +
          "c.media=Object.assign({},c.media,{enabled:false,source:'file'});" +
          'return c;})()'
      );
      vw.webContents.send('config', cfg);
      // Geçmiş biriktiren ve yavaş kurulan modlar daha uzun bekler
      await wait(m.engine || /^(spectrogram|tunnel|ribbon|wave3d|terrain|galaxy|attractorfield|fireworks|flowfield|flock|ropes|stereotrails)$/.test(m.id) ? 3200 : 1800);
      /* Tek an yetmiyor: şimşek ve havai fişek iki vuruş arasında boş kare veriyordu.
         Birkaç kareden en dolu ve en renkli olanı kalır. */
      let best = null;
      for (let i = 0; i < 8; i++) {
        if (i) await wait(170);
        const tile = await sharp((await vw.webContents.capturePage()).toPNG()).resize(TW, TH).png().toBuffer();
        const px = await sharp(tile).removeAlpha().raw().toBuffer();
        let score = 0;
        for (let j = 0; j < px.length; j += 3) {
          const hi = Math.max(px[j], px[j + 1], px[j + 2]);
          score += hi + 3 * (hi - Math.min(px[j], px[j + 1], px[j + 2]));
        }
        if (!best || score > best.score) best = { tile, score };
      }
      tiles.push({ img: best.tile, name: label(m.label) });
    }
    const rows = Math.ceil(tiles.length / COLS);
    const W = COLS * TW, H = rows * (TH + LH);
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' +
      tiles.map((t, i) => '<text x="' + ((i % COLS) * TW + 12) + '" y="' + (Math.floor(i / COLS) * (TH + LH) + TH + 21) +
        '" font-family="Segoe UI, Helvetica, Arial, sans-serif" font-size="16" fill="#e8e8f0">' + esc(t.name) + '</text>').join('') +
      '</svg>';
    await sharp({ create: { width: W, height: H, channels: 3, background: '#0b0b12' } })
      .composite(tiles.map((t, i) => ({ input: t.img, left: (i % COLS) * TW, top: Math.floor(i / COLS) * (TH + LH) }))
        .concat([{ input: Buffer.from(svg), left: 0, top: 0 }]))
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(path.join(shotsDir, name));
    console.log('[SHOTS] saved ' + name + ' (' + tiles.length + ')');
  };
  if (want('modes-visualizer.jpg')) await modeSheet('visualizer', 'modes-visualizer.jpg');
  if (want('modes-background.jpg')) await modeSheet('background', 'modes-background.jpg');

  // Kullanıcının arayüz tercihini geri yükle
  if (uiState && adminWin && !adminWin.isDestroyed()) {
    try {
      await adminWin.webContents.executeJavaScript(
        '(function(){var s=' + uiState + ';' +
          "if(s.lang)localStorage.setItem('sv-language',s.lang);else localStorage.removeItem('sv-language');" +
          "if(s.c)localStorage.setItem('sv-category',s.c);else localStorage.removeItem('sv-category');" +
          "if(s.a)localStorage.setItem('sv-advanced',s.a);else localStorage.removeItem('sv-advanced');" +
          "if(s.md)localStorage.setItem('sv-md-view',s.md);else localStorage.removeItem('sv-md-view');" +
          "if(s.pl)localStorage.setItem('sv-preview-live',s.pl);else localStorage.removeItem('sv-preview-live');" +
          'return true})()'
      );
    } catch (e) { /* yoksay */ }
  }

  clearInterval(pump);
  console.log('[SHOTS] done');
  closeVisualizer(); // kasıtlı: koruma geri açmasın
  if (missing.length) app.exit(1);
  app.quit();
}

// Bu satıra kadar her üst düzey tanım çalıştı: kapanış temizliği güvenli
mainLoaded = true;
