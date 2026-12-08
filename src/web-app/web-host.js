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
  window.SV_PLATFORM = Object.freeze({
    os: 'web', browserOs, isWindows: false, isMac: false, isLinux: false, isAndroid: false, isWeb: true,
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
    multiDisplay: false,    // ekran seçimi, projeksiyon haritalama
    textureShare: false,    // Spout / Syphon
    videoExport: false,     // ffmpeg ile çevrimdışı dışa aktarım
    recordSave: false,      // MP4/GIF dönüştürmeli kayıt
    timelineAudio: false,   // zaman çizelgesi ses çözümlemesi (ana süreç)
    lyricsLookup: false,    // söz sağlayıcıları (ağ)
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
    lyricsLibSnapshot: () => Promise.resolve({ items: [] }),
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
    const audio = window.SVWebAudio ? window.SVWebAudio.create((frame) => {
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
    }

    function visualizerStatus() {
      const open = !!visAlive();
      return { open, displays: open ? [1] : [], count: open ? 1 : 0 };
    }
    setInterval(() => {
      if (outWin && outWin.closed) { outWin = null; emit('visualizerStatus', visualizerStatus()); }
    }, 1000);

    if (bc) {
      bc.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.t === 'hello' || m.t === 'alive') visSeenAt = performance.now();
        if (m.t === 'hello') post({ t: 'config', cfg: engineView(current), presets });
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
      getSettings: () => {
        applyAudio(current);
        return Promise.resolve(current ? JSON.parse(JSON.stringify(current)) : null);
      },
      updateConfig: (cfg) => {
        current = restoreKept(cfg);
        persistSoon();
        applyAudio(current);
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
