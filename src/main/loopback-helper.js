/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ayrı bir süreçte çalışır; onu uygulamanın kendi ikilisi node kipinde
   başlatır (ELECTRON_RUN_AS_NODE). Böylece üç platformda da ayrıca Node
   kurulması gerekmez. Ayrı süreç olmasının sebebi yalıtım: native ses geri
   çağrısında bir çökme tüm uygulamayı götürmesin.

   Sistem sesini veren aygıtı yakalar, FFT analizini hesaplar ve ikili kareler
   halinde stdout'a yazar. O aygıtın hangisi olduğu platforma göre değişir
   (bkz. src/shared/audio-devices.js). Varsayılan seçimde mikrofon ASLA
   yakalanmaz; mikrofon yalnızca kullanıcı adıyla seçerse kullanılır.

   Kullanım:
     node loopback-helper.js --list            -> JSON aygıt listesi (metin) yazar, çıkar
     node loopback-helper.js --capture <json>  -> ikili analiz kareleri akıtır
   <json> = {"device":"default" | "<aygıt adı>"}
*/

const { RtAudio, RtAudioApi, RtAudioFormat } = require('audify');

/* Karenin yerleşimi ve kaynak tamponları ana süreçle ORTAK (bkz.
   audio-frame.js): biri değişip öbürü değişmeseydi kareler kayardı. */
const frameFormat = require('./audio-frame.js');
const { OFFSET } = frameFormat;
/* Tayf hesabı dışa aktarım ve Android ile ORTAK (#1054): üçü aynı baytları
   üretmeli, yoksa aynı sahne canlıda ve videoda farklı tepki verir. */
const spectrum = require('../shared/audio-spectrum.js').create();
const FRAME = 512; // callback başına örnek

// İşletim sistemine göre ses arka ucu (Windows: WASAPI, macOS: CoreAudio, Linux: Pulse/ALSA)
function makeRt() {
  const plat = process.platform;
  try {
    if (plat === 'win32') return new RtAudio(RtAudioApi.WINDOWS_WASAPI);
    if (plat === 'darwin') return new RtAudio(RtAudioApi.MACOSX_CORE);
    if (plat === 'linux') {
      try {
        return new RtAudio(RtAudioApi.LINUX_PULSE);
      } catch {
        return new RtAudio(RtAudioApi.LINUX_ALSA);
      }
    }
  } catch {}
  return new RtAudio();
}

/* Hangi aygıtın sistem sesini verdiği platforma göre değişir; kural saf bir
   modülde tutulur ki çalıştıramadığımız platformlar da sınanabilsin. */
const devices = require('../shared/audio-devices.js');

// Hem çıkış (hoparlör -> loopback) hem giriş (mikrofon -> kayıt) aygıtları
function listAll(rt) {
  /* Arka uç ve giriş kanalları: Linux'ta Pulse arka ucunun çıkış aygıtı
     giriş olarak açılınca monitörünü veriyor (audio-devices.isPulseOutputMonitor). */
  let api = '';
  try { api = String(rt.getApi ? rt.getApi() : '').toLowerCase(); } catch { api = ''; }
  return devices.markLoopback(
    rt.getDevices().map((d) => {
      const isOut = d.outputChannels > 0;
      return {
        id: d.id,
        name: d.name,
        kind: isOut ? 'output' : 'input',
        channels: isOut ? d.outputChannels : d.inputChannels,
        inputChannels: d.inputChannels || 0,
        api,
        isDefault: isOut ? !!d.isDefaultOutput : !!d.isDefaultInput,
        sampleRate: d.preferredSampleRate || 48000,
      };
    })
  );
}

// ---- Komut: liste ----
if (process.argv.includes('--list')) {
  try {
    const rt = makeRt();
    process.stdout.write(JSON.stringify(listAll(rt)));
  } catch (e) {
    process.stderr.write('LIST-FAIL ' + e.message);
    process.stdout.write('[]');
  }
  process.exit(0);
}

// ---- Komut: yakalama ----
const capIdx = process.argv.indexOf('--capture');
let opts = {};
if (capIdx >= 0 && process.argv[capIdx + 1]) {
  try {
    opts = JSON.parse(process.argv[capIdx + 1]);
  } catch {}
}

// Birden çok kaynak desteklenir. Geriye dönük uyum: tek "device" da kabul edilir.
let requested = Array.isArray(opts.devices)
  ? opts.devices
  : opts.device
  ? [opts.device]
  : ['default'];
if (requested.length === 0) requested = ['default'];

/* Kaynak listesi hem aygıt adı (metin) hem uygulama hedefi (nesne)
   taşıyabiliyor. İkisi aynı karışıma yazıyor, o yüzden burada yalnızca
   ayrıştırılıyorlar. (bkz. src/shared/app-audio.js) */
const appAudio = require('../shared/app-audio.js');
const appCapture = require('./app-capture.js');
const split = appAudio.splitSources(requested);
let wanted = split.devices;
const wantedApps = split.apps;
/* Yalnızca uygulama seçildiyse hiçbir aygıt açılmamalı. Aksi halde
   varsayılan çıkış da karışıma girer ve kullanıcı "yalnızca şu uygulama"
   dediği halde sistemin tamamını duyar. */
if (wanted.length === 0 && wantedApps.length === 0) wanted = ['default'];

const rtList = makeRt();
const all = listAll(rtList);

/* macOS tüm sistem sesi (#1283). Ana süreç "Varsayılan"ı yardımcının
   --system kipine çevirdi; Ekran Kaydı izni yoksa (fallback 'default') ve
   kullanıcının kurduğu sanal bir aygıt (BlackHole gibi) varsa o kullanılır:
   kurulu yedek çalışırken izin hatası gösterilmesin. Sanal aygıt yoksa
   sistem kaynağı kalır; yardımcı izin hatasıyla çıkar ve satır nedenini
   söyler (mikrofona sessizce düşülmez). */
{
  const at = wantedApps.findIndex((a) => a.system && a.fallback === 'default');
  if (at >= 0 && devices.markLoopback(all).some((d) => d.loopback)) {
    wantedApps.splice(at, 1);
    if (wanted.indexOf('default') < 0) wanted.push('default');
    process.stderr.write('SYSTEM-FALLBACK virtual-device\n');
  }
}

/* Linux (#1284): ana süreç ses sunucusuna varsayılan çıkışın monitörünü
   sordu ve açıklamasını/adını ipucu olarak verdi. Ses modülü Pulse aygıtını
   açıklamasıyla adlandırıyor; bulunamazsa ad kalıbına düşülür. */
const defaultHint = opts.defaultHint && typeof opts.defaultHint === 'object' ? opts.defaultHint : null;
function hintedDefault() {
  if (!defaultHint) return null;
  return require('../shared/linux-monitor.js').matchDevice(defaultHint, all);
}

function resolveDevice(name) {
  if (name === 'default') return hintedDefault() || devices.pickDefault(all);
  return all.find((d) => d.name === name);
}

const resolved = [];
const seen = new Set();
for (const name of wanted) {
  const d = resolveDevice(name);
  if (d && !seen.has(d.id)) {
    seen.add(d.id);
    resolved.push(d);
  } else if (!d) {
    /* Kaynaklardan biri yok (çıkarılmış USB aygıt): ötekiler yine açılır;
       hangisinin eksik olduğu ana sürece söylenir (SRC satırı). */
    process.stderr.write('SRC ' + JSON.stringify({ key: name, state: 'missing' }) + '\n');
  }
}
if (resolved.length === 0 && wantedApps.length === 0) {
  process.stderr.write('NO-DEVICE');
  process.exit(2);
}

/* Varsayılan istendi ama bu platformda sistem sesini veren bir aygıt yoksa,
   çalışmaya devam etmek yerine NEDENİNİ söyle. macOS'ta buraya yalnız
   yerleşik sistem yakalaması (#1283) kullanılamıyorsa gelinir (yardımcı
   yok ya da eski macOS); o zaman yedek olarak sanal bir aygıt gerekir.
   Sessizce mikrofonu dinlemek, kullanıcının saatlerce yanlış kaynağı
   dinlemesi demek olurdu. */
if (wanted.length === 1 && wanted[0] === 'default') {
  /* Linux (#1284): ses sunucusunun monitörü eşleştiyse sorun yok; ad kalıbı
     da bir şey bulamadıysa genel metin yerine makineye uyan neden. */
  const generic = hintedDefault() ? null : devices.loopbackAdvice(all);
  const linuxCode = typeof opts.linuxSetup === 'string' ? opts.linuxSetup : '';
  const specific = generic && process.platform === 'linux' && linuxCode ? require('../shared/linux-monitor.js').adviceFor(linuxCode) : null;
  const advice = specific || generic;
  if (advice) process.stderr.write('NO-LOOPBACK ' + advice.code + ' ' + advice.message + '\n');
}

/* Karışım: mono ve iki kanal. Tayf mono karışımdan hesaplanıyor — eskisi
   gibi; iki kanal yalnız zaman baytları olarak karenin sonuna ekleniyor. */
const mixed = new frameFormat.SourceRings();

// Çıkış karesi: işaret, örnekleme hızı, tayf, mono, sol, sağ (audio-frame.js)
const outBuf = Buffer.allocUnsafe(frameFormat.FRAME_BYTES);
outBuf[0] = frameFormat.MARKER0;
outBuf[1] = frameFormat.MARKER1;

function emit() {
  // frekans baytları (0..255), dB ölçekli; hesap src/shared/audio-spectrum.js
  spectrum.spectrum(mixed.mono, outBuf, OFFSET.freq);
  // zaman baytları (128 merkez): mono, sonra iki kanal
  frameFormat.writeTime(outBuf, OFFSET.time, mixed.mono);
  frameFormat.writeTime(outBuf, OFFSET.left, mixed.left);
  frameFormat.writeTime(outBuf, OFFSET.right, mixed.right);
  const ok = process.stdout.write(outBuf);
  return ok;
}

let backpressure = false;
process.stdout.on('drain', () => { backpressure = false; drainPcm(); });
process.stdout.on('error', () => process.exit(0));

const instances = [];
const sources = []; // her kaynak için ayrı tamponlar: mono + iki kanal
const started = [];
let startedSr = 48000;

/* DİNLENEBİLİR SES (#813). İstenirse (opts.pcm) İLK kaynağın sesi s16
   stereo olarak, kendi örnekleme hızında karelerin arasına yazılır (bkz.
   audio-frame.js encodePcm). Yalnız ilk kaynak: kaynakların hızları farklı
   olabilir ve burada örnek hızı dönüştürülmüyor. Boru doluysa (geri basınç)
   PCM atılır; görüntünün karesi önceliklidir. */
const wantPcm = opts.pcm === true;
/* Kayıpsız aktarım (pcmHold): boru dolunca örnek atılmaz, kısa bir kuyrukta bekler.
   Hızlı yol (pcmHold yok) eskisi gibi dolu boruda paketi bırakır. */
const pcmHold = opts.pcmHold === true;
const pcmQueue = [];
let pcmQueued = 0;
const PCM_HOLD_BYTES = 48000 * 2 * 2;
// Uygulama yakalama yardımcılarının üçü de 48 kHz veriyor (app-capture.js)
const APP_RATE = 48000;
let pcmSent = false;
function drainPcm() {
  while (pcmQueue.length && !backpressure) {
    const item = pcmQueue.shift();
    pcmQueued -= item.s16.length;
    const ok = process.stdout.write(frameFormat.encodePcm(item.sr, item.s16));
    if (!pcmSent) { pcmSent = true; process.stderr.write('PCM-START sr=' + item.sr + '\n'); }
    if (!ok) { backpressure = true; return; }
  }
}
function writePcm(sr, s16) {
  if (!s16.length) return;
  if (pcmHold) {
    pcmQueue.push({ sr, s16 });
    pcmQueued += s16.length;
    while (pcmQueued > PCM_HOLD_BYTES && pcmQueue.length > 1) pcmQueued -= pcmQueue.shift().s16.length;
    drainPcm();
    return;
  }
  if (backpressure) return;
  const ok = process.stdout.write(frameFormat.encodePcm(sr, s16));
  if (!pcmSent) { pcmSent = true; process.stderr.write('PCM-START sr=' + sr + '\n'); }
  if (!ok) backpressure = true;
}

function makeCallback(src, nCh, pcmRate, resample) {
  return (pcm) => {
    const f = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
    if (resample) src.pushFloat32(resample(f), nCh);
    else src.pushFloat32(f, nCh);
    if (pcmRate && wantPcm) writePcm(pcmRate, frameFormat.floatToS16Stereo(f, nCh));
  };
}

// Seçilen her aygıt için ayrı akış aç (çıkış -> loopback, giriş -> mikrofon kaydı)
for (const d of resolved) {
  try {
    const inst = makeRt();
    // Pulse çıkışı monitörüyle açılır: giriş kanallarına göre
    const nCh = Math.min(2, devices.isPulseOutputMonitor(d) ? d.inputChannels : d.channels) || 2;
    const src = new frameFormat.SourceRings();
    const actualFrames = inst.openStream(
      null,
      { deviceId: d.id, nChannels: nCh, firstChannel: 0 },
      RtAudioFormat.RTAUDIO_FLOAT32,
      d.sampleRate,
      FRAME,
      'cap' + d.id,
      makeCallback(src, nCh, instances.length === 0 ? d.sampleRate || 48000 : 0,
        // Karışımın hızı ilk açılan aygıtınki; başka hızdaki kaynak ona çevrilir
        instances.length ? frameFormat.createResampler(d.sampleRate, startedSr, nCh) : null),
      null
    );
    inst.start();
    /* Akışın gerçek tamponu ve RtAudio'nun bildirdiği gecikme (gecikme testi,
       yalnız yazılım tahmini). Okunamazsa sessizce atlanır. */
    try {
      process.stderr.write('INFO ' + JSON.stringify({
        device: d.name,
        kind: d.kind,
        bufferFrames: Number(actualFrames) > 0 ? Number(actualFrames) : FRAME,
        latencyFrames: Number(inst.getStreamLatency()) || 0,
        sampleRate: Number(inst.getStreamSampleRate()) || d.sampleRate || 0,
      }) + '\n');
    } catch {}
    instances.push(inst);
    sources.push(src);
    started.push(d.name);
    if (instances.length === 1) startedSr = d.sampleRate || startedSr;
  } catch (e) {
    process.stderr.write('DEV-FAIL ' + d.name + ' ' + e.message + '\n');
    process.stderr.write('SRC ' + JSON.stringify({ key: wanted.find((n) => resolveDevice(n) === d) || d.name, state: 'failed', message: String(e.message || '').slice(0, 200) }) + '\n');
  }
}

/* ---------------------------------------------- uygulama başına yakalama

   Aygıt akışlarıyla aynı karışıma yazar: her uygulama kendi tamponlarını
   alır ve aşağıdaki zamanlayıcı hepsini birlikte karıştırır. Böylece
   "yalnızca Spotify" da, "Spotify + mikrofon" da aynı yolla çalışıyor.

   PCM ayrı bir süreçten geliyor (bkz. app-capture.js): Windows'ta
   native/app-audio-helper (WASAPI süreç loopback'i COM üzerinden ve
   Node'dan çağrılamıyor), macOS'ta native/app-audio-helper-mac
   (ScreenCaptureKit), Linux'ta parec süreçlerini yöneten ve alt süreç gibi
   davranan bir oturum (app-capture-linux.js). Üçü de aynı biçimi veriyor. */
const appProcs = [];
const appWatch = []; // bağlı uygulamanın bekçisi: { pid, lastData, attachedAt, lastCheck }
let lastSrc = {};
// Uygulama satırının durumu ana sürece (SRC satırı); aynısı yinelenmez
function srcState(app, state, message) {
  // macOS tüm sistem sesi "Varsayılan" satırının yerini alıyor (#1283)
  const key = app.system ? 'default' : 'app:' + appAudio.baseName(app.match);
  if (lastSrc[key] === state && !message) return;
  lastSrc[key] = state;
  process.stderr.write('SRC ' + JSON.stringify(message ? { key, state, message } : { key, state }) + '\n');
}
/* Her uygulama kaynağı için tamponlar AYRILIR, süreç sonradan bağlansa bile
   karışımdaki yeri sabit kalsın diye. */
const appSources = wantedApps.map(() => {
  const s = new frameFormat.SourceRings();
  sources.push(s);
  return s;
});

/* Seçilen uygulamayı yakalamaya bağlar. Bağlanamazsa (uygulama henüz açık
   değil) sessiz kalır ve aşağıdaki zamanlayıcı yeniden dener.

   Yeniden deneme şart: kullanıcı "Spotify'ı dinle" deyip Spotify'ı sonra
   açıyor. Tek seferlik bir denemede yakalama ölür ve uygulama açıldığında
   kendiliğinden gelmezdi; kullanıcı da sebebini göremezdi. */
/* İzin yüzünden çıkan sistem yakalaması her 2 sn'de bir yeniden
   başlatılmasın; izin sonradan verilirse yine de birkaç saniyede bağlanır
   (yardımcı her açılışta izni yeniden okuyor). */
const DENIED_RETRY_MS = 10000;
const SYSTEM_RETRY_MS = 5000;
const appBackoffUntil = [];

function attachApp(app, index) {
  if (appProcs[index]) return true;
  if (appBackoffUntil[index] && Date.now() < appBackoffUntil[index]) return false;
  let target;
  /* macOS tüm sistem sesi (#1283): hedef süreç yok; yardımcı ana süreci
     (app.pid) izliyor. */
  if (app.system) target = { pid: app.pid > 0 ? app.pid : 0, name: 'system', matched: 'system' };
  /* Kendi sürecimiz (#1213, hariç tutma): süreç listesi kendimizi
     göstermiyor (withoutSelf), kimlik doğrudan ana sürecinki. */
  else if (app.self && app.pid > 0) target = { pid: app.pid, name: app.match, matched: 'self' };
  else try {
    target = appCapture.resolve(app);
  } catch (e) {
    process.stderr.write('APP-FAIL ' + app.match + ' ' + e.message + '\n');
    srcState(app, 'failed', String(e.message || '').slice(0, 200));
    return false;
  }
  if (!target) return false;

  const child = app.system ? appCapture.spawnSystem(target.pid) : appCapture.spawn(target.pid, app.mode, target.name);
  if (!child) {
    if (app.system) srcState(app, 'failed', 'Ses yakalama yardımcısı bulunamadı; bu paket Swift yardımcısı olmadan derlenmiş olabilir.');
    return false;
  }
  appProcs[index] = child;
  /* Kimlik: süreç kimliği (pid) her açılışta değişir; uygulama ADIYLA
     (app.match: exe adı / paket adı) yeniden bulunur. pid yalnız bu
     bağlantının bekçisi için tutuluyor (#813). */
  appWatch[index] = { pid: target.pid, lastData: Date.now(), attachedAt: Date.now(), lastCheck: 0 };
  const src = appSources[index];

  /* stdout ham float32 stereo akıtıyor. Parçalar kare sınırına düşmek zorunda
     değil, o yüzden artan baytlar bir sonraki parçaya taşınıyor; taşımasaydık
     kanallar kayar ve ses bozulurdu. */
  let carry = Buffer.alloc(0);
  const resample = instances.length ? frameFormat.createResampler(APP_RATE, startedSr, 2) : null;
  child.stdout.on('data', (chunk) => {
    const buf = carry.length ? Buffer.concat([carry, chunk]) : chunk;
    const frames = Math.floor(buf.length / 8); // 2 kanal x float32
    if (appWatch[index] && appProcs[index] === child) appWatch[index].lastData = Date.now();
    if (frames > 0) {
      const usable = frames * 8;
      if (resample) {
        const f = new Float32Array(frames * 2);
        for (let i = 0; i < f.length; i++) f[i] = buf.readFloatLE(i * 4);
        src.pushFloat32(resample(f), 2);
      } else src.pushStereoLE(buf, frames);
      // Aygıt yoksa dinlenebilir ses ilk uygulamadan
      if (wantPcm && instances.length === 0 && index === 0) writePcm(APP_RATE, frameFormat.stereoLEToS16(buf, frames));
      carry = Buffer.from(buf.subarray(usable));
    } else {
      carry = Buffer.from(buf);
    }
    if (carry.length > 65536) carry = Buffer.alloc(0); // bozuk akışta şişmesin
  });
  child.stderr.on('data', (d) => {
    const t = String(d).trim();
    if (!t) return;
    process.stderr.write(t + '\n');
    /* Linux oturumu uygulamayı ADLA izliyor ve akışlar (sink-input dizini)
       değişince kendisi yeniden bağlanıyor; burada yalnız satırın durumu:
       dahil kipinde akış yoksa uygulama kapalı. */
    const m = /APP-STREAMS (\d+)/.exec(t);
    if (m && app.mode !== 'exclude' && appProcs[index] === child) srcState(app, Number(m[1]) > 0 ? 'ok' : 'closed');
  });
  child.on('error', (e) => process.stderr.write('APP-SPAWN-FAIL ' + e.message + '\n'));
  /* Hedef uygulama kapanırsa yardımcı da biter. Tamponu sıfırlayıp yeniden
     denemeye bırakıyoruz; kullanıcı uygulamayı yeniden açtığında bağlanır. */
  child.on('exit', (code) => {
    if (appProcs[index] === child) {
      appProcs[index] = null;
      appWatch[index] = null;
      src.reset();
      process.stderr.write('APP-DETACHED ' + app.match + '\n');
      /* İzin reddi "kapandı" değil: kullanıcıya neyin eksik olduğu söylenmeli
         (#1283; Ses Sorununu Çöz izni isteyip Sistem Ayarları'nı açabiliyor). */
      if (code === appCapture.EXIT_PERMISSION) {
        appBackoffUntil[index] = Date.now() + DENIED_RETRY_MS;
        process.stderr.write('APP-PERMISSION-DENIED ' + app.match + '\n');
        // Metinler Türkçe; panel ve durum penceresi İngilizce sözlükten çevirir
        srcState(app, 'failed', app.system
          ? 'Sistem sesini yakalamak için Ekran Kaydı izni gerekiyor: Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı.'
          : 'Uygulama sesini dinlemek için Ekran Kaydı izni gerekiyor: Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı.');
      } else if (code === appCapture.EXIT_TAP_PERMISSION) {
        /* Ekran Kaydı yolu bu Mac'te ses vermedi; yedek yolun ayrı izni
           (Yalnız Sistem Sesi Kaydı) kapalı. Yeniden deneme seyrek. */
        appBackoffUntil[index] = Date.now() + DENIED_RETRY_MS;
        process.stderr.write('APP-TAP-PERMISSION-DENIED ' + app.match + '\n');
        srcState(app, 'failed', 'Ses yakalamak için Sistem Sesi Kaydı izni gerekiyor: Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı › Yalnızca Sistem Sesi Kaydı.');
      } else if (app.system && code) {
        /* Tüm sistem yakalaması açılamadı (ekran kilitli, ekran yok, akış
           başlamadı): 2 sn'de bir sessizce yeniden başlatmak yerine biraz
           bekle ve satırda söyle; nedeni günlükte (yardımcının stderr'i). */
        appBackoffUntil[index] = Date.now() + SYSTEM_RETRY_MS;
        srcState(app, 'failed', 'Sistem sesi yakalanamadı; yeniden deneniyor.');
      } else {
        srcState(app, 'closed');
      }
    }
  });

  process.stderr.write('APP-ATTACHED ' + app.match + ' pid=' + target.pid
    + ' (' + target.matched + ')\n');
  srcState(app, 'ok');
  return true;
}

wantedApps.forEach((app, i) => {
  appProcs[i] = null;
  if (!attachApp(app, i) && !app.system) {
    process.stderr.write('APP-NOT-RUNNING ' + app.match + '\n');
    srcState(app, 'waiting');
  }
  started.push(app.label || app.match);
});

/* Bağlanamamış uygulamalar için düşük sıklıkta yeniden deneme. Süreç listesi
   almak ucuz değil, o yüzden yalnızca eksik varken ve seyrek çalışıyor. */
const retryTimer = wantedApps.length ? setInterval(() => {
  for (let i = 0; i < wantedApps.length; i++) {
    if (!appProcs[i]) attachApp(wantedApps[i], i);
  }
}, 2000) : null;
if (retryTimer && retryTimer.unref) retryTimer.unref();

/* BEKÇİ (#813). Windows ve macOS yardımcısı hedef süreç ölünce her zaman
   çıkmıyor: satır "bağlı" kalıyor, uygulama yeniden açılınca da eski pid'e
   bakıyordu (yalnız işareti kaldırıp yeniden koymak düzeltiyordu). Saniyede
   bir: pid yaşamıyorsa ya da ~2 sn veri gelmediyse ve uygulama artık başka
   bir pid'deyse (yeniden açıldı) bayat yardımcı durdurulur, satır "kapandı"
   olur ve uygulama adıyla yeniden bağlanılır. Uygulama yalnız susmuşsa
   (aynı pid) dokunulmaz. Linux'ta oturum zaten adla izliyor. */
// SV_APP_WATCH=1: Linux'ta da (deneme düzeneği bekçiyi gerçek süreçle sınar)
const watchTimer = wantedApps.length && (process.platform !== 'linux' || process.env.SV_APP_WATCH === '1') ? setInterval(() => {
  const now = Date.now();
  for (let i = 0; i < wantedApps.length; i++) {
    const w = appWatch[i];
    const child = appProcs[i];
    // Kendi sürecimiz yaşadıkça hedef değişmez; sessizlik "kapandı" sayılmasın
    if (!w || !child || wantedApps[i].self) continue;
    const verdict = appCapture.staleVerdict(w, now, appAudio.pidAlive(w.pid), () => {
      w.lastCheck = now;
      let t = null;
      try { t = appCapture.resolve(wantedApps[i]); } catch { t = null; }
      return t ? t.pid : 0;
    });
    if (verdict === 'ok') continue;
    process.stderr.write('APP-STALE ' + wantedApps[i].match + ' pid=' + w.pid + ' (' + verdict + ')\n');
    appProcs[i] = null;
    appWatch[i] = null;
    appSources[i].reset();
    try { child.kill(); } catch { /* zaten öldü */ }
    srcState(wantedApps[i], 'closed');
    attachApp(wantedApps[i], i); // yeniden açıldıysa hemen bağlan
  }
}, 1000) : null;
if (watchTimer && watchTimer.unref) watchTimer.unref();

/* Yardımcı süreçler bizimle birlikte ölmeli; yoksa görselleştirici
   kapandıktan sonra arka planda ses yakalamaya devam ederler. */
function killApps() {
  if (retryTimer) clearInterval(retryTimer);
  if (watchTimer) clearInterval(watchTimer);
  for (const c of appProcs) {
    if (!c) continue;
    try { c.kill(); } catch { /* zaten öldü */ }
  }
}
process.on('exit', killApps);
process.on('SIGTERM', () => { killApps(); process.exit(0); });

/* Uygulama seçilmişse henüz bağlanmamış olsa bile çıkmıyoruz: yeniden
   deneme zamanlayıcısı uygulama açılınca bağlayacak. */
if (instances.length === 0 && wantedApps.length === 0) {
  process.stderr.write('START-FAIL hicbir kaynak acilamadi');
  process.exit(3);
}

outBuf.writeUInt32LE(startedSr, OFFSET.sampleRate);
process.stderr.write('CAPTURE-START ' + started.join(' + ') + '\n');

// Kaynakları karıştır + yayınla (~70 Hz)
/* Normalleştirme KARIŞTIRILAN kaynak sayısına göre olmalı, açılan aygıt
   sayısına göre değil. Uygulama yakalama geldiğinde bunlar ayrıştı: yalnızca
   bir uygulama seçilince aygıt sayısı sıfır oluyordu ve 1/sqrt(0) = Infinity
   karışımı NaN'a düşürüyordu — kareler akmaya devam ediyor ama hepsi sıfır
   çıkıyordu, yani sessiz bir görselleştirici ve görünür bir hata yok. */
const norm = 1 / Math.sqrt(Math.max(1, sources.length));
const timer = setInterval(() => {
  if (backpressure) return;
  frameFormat.mixSources(mixed, sources, norm);
  const ok = emit();
  if (!ok) backpressure = true;
}, 14);

// Ebeveyn ölünce/STDIN kapanınca çık
process.stdin.on('end', cleanup);
process.stdin.on('close', cleanup);
process.stdin.resume();
function cleanup() {
  clearInterval(timer);
  for (const inst of instances) {
    try { inst.stop(); inst.closeStream(); } catch {}
  }
  process.exit(0);
}
