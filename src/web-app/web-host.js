/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* WEB SUNUCUSU (ev sahibi): panelin ve görselleştiricinin beklediği window.api
   yüzeyi, tarayıcıda.

   Masaüstünde bu yüzeyi önyükleme betikleri (src/main/preload-admin.js,
   preload-visualizer.js), Android'de src/mobile/android-host.js sağlıyor. Burada
   aynı yüzey tarayıcının kendi araçlarıyla kuruluyor; panel ve motor DEĞİŞMEDEN
   açılıyor. Sözleşme Android'inkiyle aynı:

   - Masaüstündeki HER yöntem burada tanımlı (tests/web-host.test.js denetler).
   - Tarayıcıda anlamı olmayan yöntem boş değer döndürür ya da hiç tetiklenmez;
     ilgili kart yetenek kuralıyla gizlenir (src/shared/capabilities.js).
   - Ayar tarayıcıda saklanır (localStorage). Kaydedilmiş ayar yeniden YAZILMAZ:
     görselleştiriciye giden kopyada yalnız tarayıcının sürmediği çıkışlar kapalı
     ("motor görünümü", docs/android/HOST.md'deki gibi).
   - Panel ile ayrı görselleştirici penceresi aynı kökenden BroadcastChannel ile
     konuşur (masaüstünde ana süreç aracılık ediyordu). */
(function () {
  if (typeof window === 'undefined' || window.api) return;

  const PAGE = /\/visualizer\//.test(location.pathname) ? 'visualizer' : 'admin';
  const NS = 'sv-web:';
  const VERSION = 'web-1';

  // ---------------------------------------------------------------- platform
  const ua = (navigator && navigator.userAgent) || '';
  const browserOs = /Windows/i.test(ua) ? 'win32'
    : /Android/i.test(ua) ? 'android'
      : /iPhone|iPad|iPod/i.test(ua) ? 'ios'
        : /Mac OS X|Macintosh/i.test(ua) ? 'darwin'
          : /Linux|CrOS/i.test(ua) ? 'linux' : 'unknown';
  /* İşletim sistemine özgü (Windows/macOS) yollar tarayıcıda yok: hepsi false.
     Kararları SV_CAPS veriyor; `browserOs` yalnız bilgi. */
  /* `isWindows` burada false DEĞİL, null (bilinmiyor): logo görselini çözen motor (layers.js
     resolveLogoSrc) `=== false` olanı "kapak okunamaz" sayıp şarkı resmini hiç denemiyor.
     Tarayıcıda kapağı içe aktarılan dosyanın etiketi veriyor (SV_CAPS.nowPlayingFeed). Panelde
     `isWindows` hep doğruluk için sınanıyor: null da yanlış sayılır, hiçbir Windows yolu açılmaz. */
  window.SV_PLATFORM = Object.freeze({
    os: 'web', browserOs, isWindows: null, isMac: false, isLinux: false, isAndroid: false, isWeb: true,
  });
  window.SV_DISPLAY_ID = null;
  window.SV_SHARED_EPOCH = null;
  window.SV_FLOATING = false;
  window.SV_THUMB_URL = (key) => {
    const k = String(key || '');
    // Tarayıcıda çizilenler (web-md-thumbs.js) bellekte; paket presetleri hazır resim
    if (k.indexOf('web-') === 0 && window.SVWebMdThumbs) return window.SVWebMdThumbs.urlOf(k);
    return '../../thumbs/' + encodeURIComponent(k) + '.jpg';
  };

  const md = navigator.mediaDevices || null;
  /* YETENEKLER. false = bu tarayıcıda yok, arayüzde gizlenir. Masaüstü
     kurmuyor; kurulmadığında her şey var sayılır. */
  window.SV_CAPS = Object.freeze({
    web: true,
    desktopApp: false,      // ana süreç işleri: kurtarma, gösteri öncesi denetim, ekran koruyucu
    network: false,         // UDP/TCP: OSC, Art-Net, sACN, WLED, MQTT, ses köprüsü, yedekleme
    localServer: false,     // OBS yayın sunucusu, MCP
    dynamicLighting: false, // Windows Dynamic Lighting
    mediaSession: false,    // sistemde çalan parça (SMTC)
    nowPlayingFeed: true,   // çalan parça içe aktarılan dosyanın etiketinden (ad, kapak, söz)
    multiDisplay: false,    // ekran seçimi, projeksiyon haritalama
    textureShare: false,    // Spout / Syphon
    videoExport: false,     // ffmpeg ile çevrimdışı dışa aktarım
    recordSave: false,      // MP4/GIF dönüştürmeli kayıt
    timelineAudio: true,    // zaman çizelgesi: ses klipleri Web Audio ile (web-timeline.js)
    lyricsLookup: true,     // söz: gömülü, kitaplık, önbellek, kullanıcının açtığı sağlayıcı (web-media-info.js)
    fileSystem: false,      // tam yedek / gösteri paketi
    updates: false,         // uygulama güncelleme
    systemAudio: false,     // sistem çıkışı (loopback)
    appAudio: false,        // uygulama başına ses
    midi: typeof navigator.requestMIDIAccess === 'function',
    gamepad: typeof navigator.getGamepads === 'function',
    microphone: !!(md && md.getUserMedia),
    displayAudio: !!(md && md.getDisplayMedia),
    webgl2: typeof window.WebGL2RenderingContext === 'function',
  });

  // ---------------------------------------------------------------- depolama
  const mem = {};
  function load(key, fallback) {
    try {
      const raw = window.localStorage.getItem(NS + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) {
      return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : fallback;
    }
  }
  function save(key, value) {
    mem[key] = value;
    try {
      window.localStorage.setItem(NS + key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn('[web-host] kaydedilemedi (' + key + '):', e && e.name);
      return false;
    }
  }

  // ---------------------------------------------------------------- olaylar
  const listeners = new Map();
  function on(name) {
    return (cb) => {
      if (typeof cb !== 'function') return () => {};
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(cb);
      return () => {
        const l = listeners.get(name) || [];
        const i = l.indexOf(cb);
        if (i >= 0) l.splice(i, 1);
      };
    };
  }
  function emit(name, ...args) {
    const l = listeners.get(name);
    if (!l) return;
    for (const cb of l.slice()) {
      try { cb(...args); } catch (e) { console.error('[web-host] ' + name, e); }
    }
  }

  const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('sv-web-v1') : null;
  function post(msg) { if (bc) { try { bc.postMessage(msg); } catch (e) { /* kopyalanamadı */ } } }

  // ---------------------------------------------------------------- ayar
  let current = load('settings', null);
  /* Bir kerelik: eski web sürümü yeni Şarkı Sözü katmanını "Çalan Parçayı İzle" kapalı
     açıyordu (pencere Windows değil diye). Masaüstü Windows'taki gibi açık olsun: yalnız
     söz kaynağı seçili, elle yüklenmiş dosyası olmayan katmanlar açılır; dosya yüklenmişse
     kapalı bırakmak bilinçli bir seçim olabilir, dokunulmaz. Bir kez çalışır. */
  (function migrateLyricsFollow() {
    if (load('mig-follow-v1', false)) return;
    save('mig-follow-v1', true);
    if (!current || typeof current !== 'object') return;
    const fix = (t) => {
      if (t && typeof t === 'object' && t.source === 'lyrics' && t.lyricsFollow !== true && !t.lyricsSource) { t.lyricsFollow = true; return true; }
      return false;
    };
    let touched = fix(current.text);
    if (Array.isArray(current.layers)) current.layers.forEach((l) => { if (l && l.settings && fix(l.settings.text)) touched = true; });
    if (touched) save('settings', current);
  })();
  let saveTimer = null;
  function persistSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save('settings', current), 250);
  }
  /* Motor görünümü: tarayıcının sürmediği çıkışlar motora kapalı gider (ayarda
     kalır). Android'deki gibi: yoksa motor olmayan ışıklar için GPU'dan okur. */
  const ENGINE_OFF = ['lighting', 'openrgb', 'artnet', 'sacn', 'wled', 'oscOut'];
  function engineView(cfg) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    const c = Object.assign({}, cfg);
    for (const k of ENGINE_OFF) {
      if (c[k] && typeof c[k] === 'object' && c[k].enabled) c[k] = Object.assign({}, c[k], { enabled: false });
    }
    return c;
  }
  // Panelin __keep listesi: yollanmayan büyük anahtarlar sondaki ayardan alınır
  function restoreKept(cfg) {
    if (!cfg || !Array.isArray(cfg.__keep)) return cfg;
    const out = Object.assign({}, cfg);
    for (const k of cfg.__keep) {
      if (current && current[k] !== undefined) out[k] = current[k];
    }
    delete out.__keep;
    return out;
  }

  // ---------------------------------------------------------------- presetler
  let presets = load('presets', []);
  if (!Array.isArray(presets)) presets = [];
  let presetGen = 1;
  const journal = [];
  function presetsChanged(upsert, remove) {
    presetGen++;
    journal.push({ gen: presetGen, upsert, remove });
    if (journal.length > 50) journal.shift();
    save('presets', presets);
    const delta = { gen: presetGen, upsert, remove };
    emit('presetsDelta', delta);
    emit('presets', presets.slice());
    post({ t: 'presets', list: presets });
  }
  function upsertPreset(p) {
    if (!p || typeof p !== 'object') return null;
    const id = String(p.id || ('p_' + Math.random().toString(36).slice(2, 10)));
    const next = Object.assign({}, p, { id, builtin: false, updatedAt: p.updatedAt || Date.now() });
    const i = presets.findIndex((x) => x && x.id === id);
    if (i >= 0) presets[i] = next; else presets.push(next);
    return next;
  }

  // ---------------------------------------------------------------- dosya seçimi
  function pickFiles(accept, multiple) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      if (accept) input.accept = accept;
      input.multiple = !!multiple;
      input.style.display = 'none';
      let done = false;
      const finish = (files) => {
        if (done) return;
        done = true;
        try { input.remove(); } catch (e) { /* */ }
        resolve(files);
      };
      input.addEventListener('change', () => finish(Array.from(input.files || [])));
      input.addEventListener('cancel', () => finish([]));
      document.body.appendChild(input);
      input.click();
    });
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name || 'cayadev.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  }

  // ---------------------------------------------------------------- ekran
  function displays() {
    const w = (window.screen && window.screen.width) || window.innerWidth || 1920;
    const h = (window.screen && window.screen.height) || window.innerHeight || 1080;
    const b = { x: 0, y: 0, width: w, height: h };
    return [{
      id: 1, index: 0, label: 'Bu tarayıcı', bounds: b, size: { width: w, height: h },
      scaleFactor: window.devicePixelRatio || 1, refreshRate: 60, isPrimary: true, isInternal: true,
    }];
  }

  // ---------------------------------------------------------------- boş yanıtlar
  const UNAVAILABLE = Object.freeze({
    ok: false, available: false, supported: false, running: false, enabled: false, web: true,
    reason: 'web', message: 'Tarayıcı sürümünde kullanılamıyor.',
    devices: [], items: [], list: [], clients: [], peers: [], senders: [],
  });
  /* Tanımsız kalan yöntemlerin ortak davranışı. Ada göre en zararsız boş değer. */
  function stubFor(name) {
    if (/^on[A-Z]/.test(name)) return on(name);
    if (/^(send|report|claim|release|subscribe|confirm|set)[A-Z]/.test(name)) return () => Promise.resolve(false);
    if (/(List|Sources|Senders|Snapshot|Thumbs|Peaks|Devices)$|^list|^discover/.test(name)) return () => Promise.resolve([]);
    if (/(Status|State|Availability|Capabilities|Info|Usage|Map)$/.test(name)) return () => Promise.resolve(Object.assign({}, UNAVAILABLE));
    if (/^(pick|import)|Import$/.test(name)) return () => Promise.resolve({ ok: false, canceled: true });
    return () => Promise.resolve(null);
  }

  /* Masaüstündeki yüzeyin anahtarları (preload-admin.js / preload-visualizer.js).
     tests/web-host.test.js yenisi eklenince burayı da güncellemeyi zorunlu kılar. */
  const ADMIN_KEYS = ('reportRendererError onRenderGaveUp copyToClipboard getDisplays importMilk pickMilkdropTextures milkdropTextures milkdropTexture pickMilkdropSprites milkdropSprites milkdropSprite milkdropSpriteImage onMdSprite logoLibList logoLibRead logoLibRemove logoLibImport fontLibList fontLibImport fontLibRemove fontLibUsage fontSysList pathForFile onFontsChanged mediaLibList mediaLibRemove mediaLibImport lyricsLibList lyricsLibSnapshot lyricsCacheClear lyricsLibRead lyricsLibRemove lyricsLibUpdate lyricsLibImport onLyricsLib toggleFloating floatingIsOpen floatingSnap floatingSize saveRecording saveSnapshot getOutputDevices diagnoseAudio audioRepairAssess audioRepairRun audioRepairNote audioRepairUndo audioRepairLog getSettings visualizerIsOpen getVisualizerStatus scanLighting getLightingAvailability openrgbStatus openrgbSync openrgbRescan textureStatus textureSync textureSenders onTextureStatus onOpenRgbStatus applyLighting getLightingIdentityStatus openDynamicLightingSettings allSections subscribePreview sendMomentaryFx sendMediaScrub sendTbar sendOutputSafety programSnapshot programMonitor onProgramFrame sendMdLive onNativeAudio openVisualizer closeVisualizer updateConfig patchConfig setUiLanguage exportJson importJson backupPlan backupExport backupOpen backupRestore onBackupProgress gpuAvailable pickExportAudio pickTimelineAudio timelineAudioPeaks timelineAudioHasAudio timelineVideoStrip mediaReport mediaFindInFolder mediaCollect mediaCollectCancel onMediaCollectProgress mediaProxyStatus mediaProxyAnalyze mediaProxyBuild mediaProxyCancel mediaProxyRemove mediaProxyUsage mediaProxyClear onMediaProxy mediaProxyMap onMediaProxies timelineAudioNow timelineAudioFrame timelineAudioPcm pickExportOutput exportCapabilities exportQueueState exportQueueAdd exportQueueStart exportQueueStop exportQueueRemove exportQueueRetry exportQueueClear onExportQueue pickExportAudioMulti pickExportFolder startExport pickAnalysisOutput startAnalysisExport cancelExport onExportProgress onExportDone listPresets milkdropPresetSource getPowerSource onPowerSource savePreset deletePreset savePresets openPresetsFolder importShaderText onPresets onPresetsDelta presetsHead presetsSince onPresetsProgress pickMilkdropLibrary discoverMilkdropLibraries rescanMilkdropLibrary importMilkdropLibrary onMilkdropLibraryProgress milkdropThumbs onMilkdropThumb modeThumbs onModeThumb streamStatus streamSync streamNewToken streamLanAddress streamOpen onStreamStatus onStreamClients phoneLinkStatus phoneLinkNewCode phoneLinkConfirm phoneLinkForget phoneLinkForgetAll phoneLinkSetLevel phoneLinkDisconnect onPhoneLinkState onPhoneLinkSas onPhoneLinkFile redundancyStatus redundancyTakeover redundancyRelease redundancyRearm redundancyHandback redundancyCtl redundancyMonitor reportRedTempo onRedundancyTempo redundancyRemoveVideos onRedundancyCtl onRedundancyMonitor redundancyRestoreArchive redundancyNewSecret redundancyCompare redundancyPush redundancyUseShow redundancyImportScene redundancyUsePrimaryAsset redundancyPkgRequest redundancyPkgConfirm redundancyPkgCancel preshowCheck preshowReveal onRedundancyStatus bridgeStatus bridgeNewSecret bridgeRelaunch bridgeOpenSeparate onBridgeStatus onBridgeLive onGoto onShowClockFollow artnetStatus artnetSync onArtnetStatus ledNetStatus ledNetSync onLedNetStatus wledDiscover wledInfo oscStatus oscSync tempoSyncStatus onTempoSync recoveryStatus remotePeersStatus onOscMessage onOscStatus oscOutStatus oscOutSync onOscOutStatus artnetInStatus artnetInSync artnetInResync onArtnetIn onArtnetInStatus reportTempoBeat reportTempoClock updatesState updatesCheck updatesSkip updatesDownload updatesInstall updatesOpen onUpdatesStatus pickVideo screenSources sourcesStatus sourcesAvailable sourcesSenders onSourcesStatus webLayerReload webLayerInteract webLayerClear claimCamRelay releaseCamRelay sendCamFrame sendCamStatus reportVideoDevices onProtectionBlocked onProtectionRecovered onProtectionGaveUp sendShowClock sendLyricsClock onLyricsClock listAudioApps appAudioStatus appAudioMeters onAppAudioLevels requestAppAudioPermission nowPlayingSubscribe nowPlayingStatus nowPlayingCurrent mcpStatus mqttStatus onMqttStatus mcpReportLive onNowPlaying onExternalConfig thumbnailFromOutput onVisualizerStatus onDisplaysChanged onRemoteAction onHotkey onMainFault onAudioMeter onAudioSourceStatus onVisualizerMessage onRequestConfirmClose confirmCloseApproved instanceStatus onInstanceStatus resolveSettingsConflict').split(' ');
  const VISUALIZER_KEYS = ('reportRendererError requestConfig onConfig onConfigPatch mediaProxyMap onMediaProxies onShowClock onMomentaryFx onMediaScrub onTbar onOutputSafety onSharedClock getSharedClock onLyricsClock onNowPlaying nowPlayingCurrent onNativeAudio sendAudioMeter sendOscHit sendMessage claimCamRelay releaseCamRelay sendCamFrame sendCamStatus screenSources getPresets milkdropPresetSource getPowerSource onPowerSource onPresets onPresetsDelta presetsHead presetsSince milkdropTextures milkdropTexture onMilkdropTexturesChanged logoLibRead onFontsChanged lyricsLibSnapshot lyricsLibRead onLyricsLib floatingClose floatingSnap floatingSize onWindowChrome onExitHint setGeometryLock getGeometryLock onMdFollow onMdSprite milkdropSpriteImage milkdropSprite').split(' ');

  // ---------------------------------------------------------------- ortak gerçek yöntemler
  const missing = new Set();
  const common = {
    reportRendererError: (rec) => { console.error('[renderer-error]', rec && (rec.message || rec)); },
    getPowerSource: () => Promise.resolve({ onBattery: false }),
    listPresets: () => Promise.resolve(presets.slice()),
    getPresets: () => Promise.resolve(presets.slice()),
    milkdropPresetSource: (id) => {
      const p = presets.find((x) => x && x.id === String(id || ''));
      return Promise.resolve(p && typeof p.source === 'string' ? p.source : '');
    },
    presetsHead: () => Promise.resolve({ gen: presetGen }),
    presetsSince: (gen) => {
      const g = Number(gen) || 0;
      if (journal.length && g > 0 && g < journal[0].gen - 1) return Promise.resolve({ gen: presetGen, reset: true, upsert: [], remove: [] });
      const upsert = [];
      const remove = [];
      for (const e of journal) if (e.gen > g) { upsert.push(...e.upsert); remove.push(...e.remove); }
      return Promise.resolve({ gen: presetGen, upsert, remove });
    },
    milkdropTextures: () => Promise.resolve({ dir: '', names: [] }),
    milkdropTexture: () => Promise.resolve(null),
    milkdropSprites: () => Promise.resolve({ ok: false, items: [] }),
    milkdropSprite: () => Promise.resolve(null),
    milkdropSpriteImage: () => Promise.resolve(null),
    mediaProxyMap: () => Promise.resolve({}),
    getSharedClock: () => Promise.resolve(null),
    nowPlayingCurrent: () => Promise.resolve(null),
    screenSources: () => Promise.resolve([]),
    lyricsLibSnapshot: () => Promise.resolve([]),
    logoLibRead: () => Promise.resolve(null),
    onNativeAudio: on('nativeAudio'),
    onPresets: on('presets'),
    onPresetsDelta: on('presetsDelta'),
  };

  // ================================================================ PANEL
  function buildAdmin() {
    let outWin = null;
    /* Çıkış penceresi panel yeniden yüklenince de sesi alsın: pencere başvurusu (outWin)
       yenilemede kayboluyor, pencere ise yaşıyor. Görselleştirici her saniye "buradayım"
       diyor; son 3 sn içinde duyulduysa ses ona da gidiyor. */
    let visSeenAt = 0;
    const visAlive = () => (outWin && !outWin.closed) || performance.now() - visSeenAt < 3000;
    /* Zaman çizelgesi çalarken ses karesi onun karışımından (timelineAudioFrame); masaüstünde
       de ana süreç çizelge sesini yakalamanın yerine koyuyor. */
    let timelineAt = 0;
    let timelineNowSeq = 0;
    function deliver(frame) {
      emit('nativeAudio', frame);
      if (visAlive()) post({ t: 'audio', sr: frame.sampleRate, f: frame.freq, ti: frame.time, l: frame.left, r: frame.right });
      meterTick(frame);
    }
    const audio = window.SVWebAudio ? window.SVWebAudio.create((frame) => {
      if (performance.now() - timelineAt < 250) return;
      emit('nativeAudio', frame);
      // Ayrı görselleştirici penceresi aynı sesi görsün
      if (visAlive()) post({ t: 'audio', sr: frame.sampleRate, f: frame.freq, ti: frame.time, l: frame.left, r: frame.right });
      meterTick(frame);
    }, {
      onStatus: (st) => {
        // Masaüstü yakalamanın durum iletisiyle aynı biçim (admin.js onAudioSourceStatus)
        emit('audioSourceStatus', { type: 'started', device: st.active.length ? st.active.join(' + ') : 'Örnek ses (demo)', web: true });
        if (window.SVWebDock) window.SVWebDock.status(st);
      },
    }) : null;
    window.SVWebAudioEngine = audio;
    window.SVWebNowFile = (file) => adoptFile(file);
    if (audio) audio.start();

    let meterAt = 0;
    function meterTick(frame) {
      const now = performance.now();
      if (now - meterAt < 66) return;
      meterAt = now;
      let peak = 0;
      for (let i = 0; i < frame.time.length; i += 8) peak = Math.max(peak, Math.abs(frame.time[i] - 128) / 128);
      emit('audioMeter', { level: peak, peak, l: peak, r: peak });
    }

    function applyAudio(cfg) {
      if (!audio) return;
      const list = cfg && cfg.audio && Array.isArray(cfg.audio.sources) ? cfg.audio.sources : [];
      audio.setSources(list);
      // Dosya kaynağı kapandıysa çalan parça da kalkıyor (çizelge klibi hariç)
      if (npFile && !fileSourceOn(list)) { npFile = null; if (typeof publishNow === 'function') publishNow(); }
    }

    function visualizerStatus() {
      const open = !!visAlive();
      return { open, displays: open ? [1] : [], count: open ? 1 : 0 };
    }
    setInterval(() => {
      if (outWin && outWin.closed) { outWin = null; emit('visualizerStatus', visualizerStatus()); }
    }, 1000);

    /* ÇALAN PARÇA (masaüstünde ana süreç: timelineAudioTags + publishNowPlaying). İçe aktarılan
       dosyanın etiketi (ad, sanatçı, albüm, kapak, gömülü söz) web-media-info.js ile dosyadan
       okunuyor; Çalan Parça, söz ve logo katmanları sistemdeki parça gibi bunu kullanıyor.
       Çizelge klibi, masaüstündeki gibi, çubuktaki dosyanın önünde. */
    const MI = window.SVWebMediaInfo;
    const tagCache = new Map(); // adres ya da dosya -> Promise<etiket>
    let npFile = null;     // { tags, el }
    let npTimeline = null; // durum
    let npShown = null;
    let lyricsAuto = null;
    let lyricsSig = '';
    function tagsOf(key, blobP, name) {
      if (!MI) return Promise.resolve(null);
      if (!tagCache.has(key)) {
        tagCache.set(key, Promise.resolve(blobP).then((b) => (b ? MI.readTags(b, name) : null)).catch(() => null));
        if (tagCache.size > 32) tagCache.delete(tagCache.keys().next().value);
      }
      return tagCache.get(key);
    }
    function fileState() {
      if (!npFile || !npFile.tags) return null;
      const el = npFile.el;
      const t = npFile.tags;
      const now = Date.now();
      return {
        has: true, playing: !!(el && !el.paused), title: t.title, artist: t.artist, album: t.album, artwork: t.artwork,
        app: 'SoundVisualizer', position: el ? el.currentTime || 0 : 0, duration: el && isFinite(el.duration) ? el.duration : 0,
        updated: now, received: now, src: 'web-file',
      };
    }
    function libraryItems() {
      const lib = MI ? MI.library.snapshot() : [];
      return lyricsAuto ? [lyricsAuto].concat(lib) : lib;
    }
    function publishLyrics() {
      const items = libraryItems();
      emit('lyricsLib', items);
      post({ t: 'lyrics', items });
    }
    function lookupLyrics(st, tags) {
      if (!MI || !st || !st.title) return;
      const cfg = (current && current.lyricsLookup) || {};
      const sig = st.artist + '\u0001' + st.title + '\u0001' + JSON.stringify(cfg);
      if (sig === lyricsSig) return;
      lyricsSig = sig;
      MI.lookup({ title: st.title, artist: st.artist, album: st.album, duration: st.duration }, tags, cfg).then((r) => {
        if (sig !== lyricsSig) return;
        const next = r && r.text ? { id: 'auto:' + st.artist + '\u0001' + st.title, name: r.provider || r.source, artist: st.artist, title: st.title, text: r.text, auto: r.source } : null;
        if (!next && !lyricsAuto) return;
        lyricsAuto = next;
        publishLyrics();
      });
    }
    function publishNow() {
      const st = npTimeline || fileState();
      npShown = st;
      emit('nowPlaying', st);
      post({ t: 'np', st: st && st.tags ? Object.assign({}, st, { tags: undefined }) : st });
      if (st) lookupLyrics(st, npTimeline ? npTimeline.tags : npFile && npFile.tags);
    }
    function wireFileElement(el) {
      if (!el || el.__svNp) return;
      el.__svNp = true;
      ['play', 'pause', 'seeked', 'durationchange', 'ended'].forEach((e) => el.addEventListener(e, () => { if (npFile && npFile.el === el) publishNow(); }));
    }
    function adoptFile(file) {
      if (!file || !audio) return;
      const el = audio.element && audio.element();
      wireFileElement(el);
      const entry = { tags: null, el, file };
      npFile = entry;
      tagsOf(file, file, file.name).then((t) => { if (npFile === entry) { entry.tags = t; publishNow(); } });
    }
    function fileSourceOn(list) {
      const S = window.SVWebAudio && window.SVWebAudio.SOURCES;
      return !!(S && list.indexOf(S.file) >= 0);
    }

    if (bc) {
      bc.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.t === 'hello' || m.t === 'alive') visSeenAt = performance.now();
        if (m.t === 'hello') {
          post({ t: 'config', cfg: engineView(current), presets });
          post({ t: 'np', st: npShown });
          post({ t: 'lyrics', items: libraryItems() });
        }
      };
      // Açık kalmış bir çıkış penceresi yeniden selam versin: güncel ayarı alsın
      post({ t: 'panel' });
    }

    const api = {
      copyToClipboard: (text) => {
        try { navigator.clipboard.writeText(String(text || '')); return true; } catch (e) { return false; }
      },
      getDisplays: () => Promise.resolve(displays()),
      pathForFile: () => '',
      setUiLanguage: () => {},
      getSettings: async () => {
        applyAudio(current);
        const copy = current ? JSON.parse(JSON.stringify(current)) : null;
        // Zaman çizelgesi ses kliplerinin önceki oturumdaki adresleri yenileniyor
        return copy && window.SVWebTimeline ? window.SVWebTimeline.restore(copy) : copy;
      },
      // Masaüstünde öz test bayrağı (--sv-all-sections), işlev değil. Doluysa panel bölüm
      // sekmelerini atlayıp bütün kartları tek sayfaya diziyordu (Stüdyo, Çıktı dağınık).
      allSections: false,
      // ---- Zaman çizelgesi sesi (web-timeline.js)
      pickTimelineAudio: () => (window.SVWebTimeline ? window.SVWebTimeline.pick(pickFiles) : Promise.resolve([])),
      timelineAudioPeaks: (src) => (window.SVWebTimeline ? window.SVWebTimeline.peaks(src) : Promise.resolve(null)),
      timelineAudioFrame: (f) => {
        if (!f || !f.freq || !f.time) return;
        timelineAt = performance.now();
        deliver({ freq: f.freq, time: f.time, left: f.left || f.time, right: f.right || f.time, sampleRate: Number(f.sampleRate) > 0 ? Number(f.sampleRate) : 48000 });
      },
      timelineAudioPcm: () => {},
      // Çizelgenin çalan klibi (timeline-audio.js sendNow): masaüstündeki timeline-audio:now
      timelineAudioNow: (info) => {
        const seq = (timelineNowSeq = (timelineNowSeq || 0) + 1);
        if (!info || !info.src || !info.clip) { if (npTimeline) { npTimeline = null; publishNow(); } return; }
        const c = info.clip;
        tagsOf(String(info.src), fetch(String(info.src)).then((r) => r.blob()), c.name || '').then((t) => {
          if (seq !== timelineNowSeq) return;
          const now = Date.now();
          const start = Number(c.start) || 0;
          const inPt = Number(c.in) || 0;
          npTimeline = {
            has: true, playing: info.playing !== false,
            title: (t && t.title) || String(c.name || '').replace(/\.[^.]+$/, ''),
            artist: (t && t.artist) || '', album: (t && t.album) || '', artwork: (t && t.artwork) || '',
            app: 'Timeline', position: Math.max(0, inPt + (Number(info.t) || 0) - start),
            duration: Number(c.srcDur) > 0 ? Number(c.srcDur) : inPt + (Number(c.dur) || 0),
            updated: now, received: now, src: String(info.src), clipId: c.id, tags: t,
          };
          if (!npTimeline.title) npTimeline = null;
          publishNow();
        });
      },
      // ---- Çalan parça ve söz kitaplığı (web-media-info.js)
      nowPlayingCurrent: () => Promise.resolve(npShown),
      nowPlayingStatus: () => Promise.resolve({ available: false, web: true, source: npShown ? 'file' : '' }),
      onNowPlaying: on('nowPlaying'),
      lyricsLibSnapshot: () => Promise.resolve(libraryItems()),
      onLyricsLib: on('lyricsLib'),
      lyricsLibList: () => Promise.resolve(MI ? MI.library.list() : []),
      lyricsLibRead: (id) => Promise.resolve(MI ? MI.library.read(String(id)) : null),
      lyricsLibRemove: (id) => { const r = MI ? MI.library.remove(String(id)) : { ok: false }; publishLyrics(); return Promise.resolve(r); },
      lyricsLibUpdate: (id, patch) => { const r = MI ? MI.library.update(String(id), patch || {}) : { ok: false }; publishLyrics(); return Promise.resolve(r); },
      lyricsLibImport: async () => {
        const files = await pickFiles('.lrc,.srt,.txt', true);
        if (!files.length) return { ok: false, canceled: true };
        const r = MI ? await MI.library.importFiles(files) : { ok: false, added: [], duplicates: 0, failed: files.length };
        publishLyrics();
        return r;
      },
      lyricsCacheClear: () => {
        const n = MI ? MI.cache.clear() : 0;
        lyricsSig = '';
        if (lyricsAuto && lyricsAuto.auto === 'cache') { lyricsAuto = null; publishLyrics(); }
        if (npShown) lookupLyrics(npShown, npTimeline ? npTimeline.tags : npFile && npFile.tags);
        return Promise.resolve(n);
      },
      timelineAudioHasAudio: () => Promise.resolve(false),
      timelineVideoStrip: () => Promise.resolve(null),
      updateConfig: (cfg) => {
        current = restoreKept(cfg);
        persistSoon();
        applyAudio(current);
        if (npShown) lookupLyrics(npShown, npTimeline ? npTimeline.tags : npFile && npFile.tags);
        post({ t: 'config', cfg: engineView(current) });
      },
      patchConfig: (patch) => {
        if (!current || !patch || typeof patch !== 'object') return;
        const next = Object.assign({}, current);
        for (const k of Object.keys(patch)) {
          if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
          next[k] = patch[k];
        }
        current = next;
        persistSoon();
        if (patch.audio) applyAudio(current);
        if (patch.lyricsLookup && npShown) lookupLyrics(npShown, npTimeline ? npTimeline.tags : npFile && npFile.tags);
        post({ t: 'patch', p: engineView(patch) });
      },
      getOutputDevices: () => Promise.resolve(window.SVWebAudio ? window.SVWebAudio.devices() : []),
      diagnoseAudio: () => Promise.resolve({ ok: true, web: true, devices: window.SVWebAudio ? window.SVWebAudio.devices() : [] }),
      visualizerIsOpen: () => Promise.resolve(!!visAlive()),
      getVisualizerStatus: () => Promise.resolve(visualizerStatus()),
      openVisualizer: () => {
        if (outWin && !outWin.closed) { try { outWin.focus(); } catch (e) { /* */ } return Promise.resolve(true); }
        outWin = window.open('../visualizer/index.html', 'sv-web-output', 'popup,width=1280,height=720');
        emit('visualizerStatus', visualizerStatus());
        return Promise.resolve(!!outWin);
      },
      closeVisualizer: () => {
        if (outWin && !outWin.closed) outWin.close();
        outWin = null;
        emit('visualizerStatus', visualizerStatus());
        return Promise.resolve(true);
      },
      getLightingIdentityStatus: () => Promise.resolve({ portable: false, packaged: false, hasIdentity: false, canInstall: false }),
      scanLighting: () => Promise.resolve({ ok: false, supported: false, devices: [] }),
      getLightingAvailability: () => Promise.resolve({ ok: false, devices: [], availableCount: 0, totalCount: 0 }),
      listAudioApps: () => Promise.resolve([]),
      appAudioStatus: () => Promise.resolve({ available: false, web: true, message: 'Tarayıcıda uygulama başına ses yok.' }),
      gpuAvailable: () => Promise.resolve(false),
      exportCapabilities: () => Promise.resolve(null),
      /* Yerleşik CaYaDev presetlerinin hazır resimleri (presets/previews, derlemede
       dist/web/thumbs altına kopyalanır; liste web-thumbs.js'te). */
    /* Hazır resmi olmayanlar (yerleşik eski presetler, içe aktarılanlar) masaüstündeki
       gibi çiziliyor (web-md-thumbs.js); bitince onMilkdropThumb ile geliyor. */
    milkdropThumbs: (ids) => {
      const have = new Set(Array.isArray(window.SV_WEB_THUMBS) ? window.SV_WEB_THUMBS : []);
      const builtins = Array.isArray(window.SVMilkdropBuiltins) ? window.SVMilkdropBuiltins : [];
      const T = window.SVWebMdThumbs;
      const ready = {};
      for (const raw of Array.isArray(ids) ? ids : []) {
        const id = String(raw);
        const m = /^md_caya_(.+)$/.exec(id);
        const slug = m ? m[1].replace(/_/g, '-') : '';
        if (slug && have.has(slug)) { ready[id] = slug; continue; }
        const p = presets.find((x) => x && x.id === id) || builtins.find((x) => x && x.id === id);
        const src = p && typeof p.source === 'string' ? p.source : '';
        if (!src || !T) { ready[id] = ''; continue; }
        const k = T.request(id, src, (t) => emit('milkdropThumb', t));
        if (k !== undefined) ready[id] = k;
      }
      return Promise.resolve({ ok: true, ready });
    },
    onMilkdropThumb: on('milkdropThumb'),
    /* Çökme kurtarma (masaüstünde ana süreç ayar dosyasının yedeğini tutuyor). Tarayıcıda
       böyle bir oturum kaydı yok: "yok" (null) dönmeli. Genel "kullanılamıyor" nesnesi dolu
       sayıldığı için panel her açılışta "Önceki oturum beklenmedik biçimde kapandı…
       varsayılan ayarlarla açıldı" diyordu (extras-panel.js checkRecovery). */
    recoveryStatus: () => Promise.resolve(null),
    /* Görsel / Zemin küçük resimleri: uygulamayla gelen assets/mode-thumbs (anahtarlar
       derlemede, masaüstündeki hesapla: src/main/mode-thumbs.js → web-mode-thumbs.js). */
    modeThumbs: (items) => {
      const map = window.SV_WEB_MODE_THUMBS || {};
      const ready = {};
      for (const it of Array.isArray(items) ? items : []) {
        if (!it || typeof it.id !== 'string') continue;
        const key = map[String(it.kind) + ':' + String(it.type)];
        ready[it.id] = key ? '../../assets/mode-thumbs/' + key + '.webp' : '';
      }
      return Promise.resolve({ ok: true, ready });
    },
    textureStatus: () => Promise.resolve({ running: false, supported: false, protocol: '', frames: 0, dropped: 0, error: null, reason: 'web' }),
      sourcesAvailable: () => Promise.resolve({ input: false, screen: false, window: false }),
      importMilk: async () => {
        const files = await pickFiles('.milk,.milk2,.txt', true);
        if (!files.length) return { ok: false, canceled: true };
        const out = [];
        let skipped = 0;
        for (const f of files.slice(0, 600)) {
          if (f.size > 512 * 1024) { skipped++; continue; }
          try {
            const text = await f.text();
            if (!/\[preset|per_frame|per_pixel|warp_|comp_|fDecay|zoom=/i.test(text)) { skipped++; continue; }
            out.push({ name: f.name.replace(/\.[^.]+$/, ''), text });
          } catch (e) { skipped++; }
        }
        return { ok: true, files: out, skipped };
      },
      importShaderText: async () => {
        const files = await pickFiles('.glsl,.frag,.fs,.txt,.json', false);
        if (!files.length) return { ok: false, canceled: true };
        return { ok: true, name: files[0].name, text: await files[0].text() };
      },
      exportJson: (name, data) => {
        download(name, JSON.stringify(data, null, 2));
        return Promise.resolve({ ok: true, path: name });
      },
      importJson: async () => {
        const files = await pickFiles('.json,application/json', false);
        if (!files.length) return { ok: false, canceled: true };
        try {
          const raw = await files[0].text();
          return { ok: true, data: JSON.parse(raw.replace(/^\uFEFF/, '')) };
        } catch (e) {
          return { ok: false, error: e.message };
        }
      },
      savePreset: (p) => {
        const saved = upsertPreset(p);
        if (!saved) return Promise.resolve({ ok: false, error: 'bad preset' });
        presetsChanged([saved], []);
        return Promise.resolve({ ok: true, preset: saved });
      },
      savePresets: (list) => {
        const saved = (Array.isArray(list) ? list : []).map(upsertPreset).filter(Boolean);
        if (saved.length) presetsChanged(saved, []);
        return Promise.resolve({ ok: true, saved });
      },
      deletePreset: (id) => {
        const i = presets.findIndex((x) => x && x.id === String(id));
        if (i < 0) return Promise.resolve({ ok: false });
        presets.splice(i, 1);
        presetsChanged([], [String(id)]);
        return Promise.resolve({ ok: true });
      },
      saveSnapshot: (dataUrl) => {
        const a = document.createElement('a');
        a.href = String(dataUrl || '');
        a.download = 'cayadev-visualizer.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return Promise.resolve({ ok: true });
      },
      onVisualizerStatus: on('visualizerStatus'),
      onAudioMeter: on('audioMeter'),
      onAudioSourceStatus: on('audioSourceStatus'),
    };
    return assemble(ADMIN_KEYS, api);
  }

  // ================================================================ GÖRSELLEŞTİRİCİ
  function buildVisualizer() {
    let resolveCfg;
    const cfgReady = new Promise((r) => { resolveCfg = r; });
    let lastCfg = null;
    let lastAudioAt = 0;
    let vizNow = null;
    let vizLyrics = [];
    const SPEC = window.SVAudioSpectrum;
    const f = { freq: new Uint8Array(1024), time: new Uint8Array(2048), left: new Uint8Array(2048), right: new Uint8Array(2048), sampleRate: 48000 };

    if (bc) {
      bc.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.t === 'config') {
          lastCfg = m.cfg || null;
          if (Array.isArray(m.presets)) presets = m.presets;
          if (resolveCfg) { const r = resolveCfg; resolveCfg = null; r(lastCfg); } else emit('config', lastCfg);
        } else if (m.t === 'patch') {
          emit('configPatch', m.p);
        } else if (m.t === 'presets') {
          presets = Array.isArray(m.list) ? m.list : [];
          emit('presets', presets.slice());
        } else if (m.t === 'panel') {
          post({ t: 'hello' });
        } else if (m.t === 'np') {
          vizNow = m.st || null;
          emit('nowPlaying', vizNow);
        } else if (m.t === 'lyrics') {
          vizLyrics = Array.isArray(m.items) ? m.items : [];
          emit('lyricsLib', vizLyrics);
        } else if (m.t === 'audio') {
          lastAudioAt = performance.now();
          panelAudioAt = lastAudioAt;
          f.freq.set(m.f); f.time.set(m.ti); f.left.set(m.l); f.right.set(m.r); f.sampleRate = m.sr;
          emit('nativeAudio', f);
        }
      };
      post({ t: 'hello' });
      setInterval(() => post({ t: 'alive' }), 1000);
    }
    // Panel yoksa: kayıtlı ayar ve örnek ses (pencere tek başına da çalışır)
    setTimeout(() => {
      if (resolveCfg) { const r = resolveCfg; resolveCfg = null; r(engineView(current)); }
    }, 600);
    if (window.SVWebAudio && SPEC) {
      const local = window.SVWebAudio.create((frame) => {
        if (performance.now() - lastAudioAt > 1500) emit('nativeAudio', frame);
      });
      local.start();
    }

    const api = {
      requestConfig: () => cfgReady,
      onConfig: on('config'),
      onConfigPatch: on('configPatch'),
      sendAudioMeter: () => {},
      sendMessage: () => {},
      nowPlayingCurrent: () => Promise.resolve(vizNow),
      onNowPlaying: on('nowPlaying'),
      lyricsLibSnapshot: () => Promise.resolve(vizLyrics),
      lyricsLibRead: (id) => Promise.resolve(vizLyrics.find((x) => x && x.id === id) || null),
      onLyricsLib: on('lyricsLib'),
      getGeometryLock: () => Promise.resolve(false),
    };
    return assemble(VISUALIZER_KEYS, api);
  }

  function assemble(keys, own) {
    const api = {};
    for (const k of keys) {
      if (Object.prototype.hasOwnProperty.call(own, k)) api[k] = own[k];
      else if (Object.prototype.hasOwnProperty.call(common, k)) api[k] = common[k];
      else { api[k] = stubFor(k); missing.add(k); }
    }
    return api;
  }

  // Çıkış penceresi: son ses karesi panelden mi geldi (yerel örnek ses değil)
  let panelAudioAt = 0;
  window.api = PAGE === 'visualizer' ? buildVisualizer() : buildAdmin();
  window.SVWebHost = {
    page: PAGE, version: VERSION, emit, caps: window.SV_CAPS,
    stubbed: () => Array.from(missing).sort(),
    engineView, ADMIN_KEYS, VISUALIZER_KEYS,
    audioFromPanel: () => performance.now() - panelAudioAt < 1500,
    reset: () => { try { Object.keys(localStorage).filter((k) => k.indexOf(NS) === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* */ } },
  };
})();
