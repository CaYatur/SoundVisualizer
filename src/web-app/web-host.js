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
  /* Uygulama sürümü: scripts/build-web.js derlerken package.json'daki sürümü yazar. Derlenmeden
     sunulan kopyada yer tutucu kalır; Hakkında sayfası o zaman sürüm göstermez. */
  const APP_VERSION = '__SV_APP_VERSION__';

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

  // Ürün sayfası: masaüstü ve Android uygulamalarının indirme yeri
  const PRODUCT_URL = 'https://cayadev.com/product/cayadev-soundvisualizer';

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
    virtualCamera: false,   // sanal kamera (yalnız Windows masaüstü)
    audioCable: false,      // ses kablosuna aktarma (yalnız Windows masaüstü)
    videoExport: true,      // tarayıcıda MediaRecorder ile gerçek zamanlı dışa aktarım
    realtimeExport: true,   // iş kare kare değil, önizlemeden gerçek zamanlı: kare atlanabilir
    nativeEncoder: false,   // kodlayıcı (GPU/CPU) ve hız/kalite dengesi seçilemez
    recordSave: true,       // tarayıcıda MediaRecorder kaydı, dosya indirilir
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
  // Karşılama için: bu tarayıcı uygulamayı daha önce açtı mı (ilk kayıttan ÖNCE bakılır)
  const ONB_EXISTING = current != null || (() => { try { return window.localStorage.getItem(NS + 'audio-intro') === '1'; } catch (e) { return false; } })();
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
  /* Bir kerelik: web, Windows sayılmadığı için Linux/macOS kuralı kapak kaynağını
     ve logo resim kaynağını "elle" yapıyordu. Kayıtlı ayarda bu kalmışsa yeni
     Çalan Parça ve Logo katmanları da elle geliyor. Elle yüklenmiş resim yoksa
     Windows varsayılanı olan otomatik kaynağa dönülür. Resim yüklenmişse
     dokunulmaz. Bir kez çalışır. */
  (function migrateCoverSource() {
    if (load('mig-cover-src-v1', false)) return;
    save('mig-cover-src-v1', true);
    if (!current || typeof current !== 'object') return;
    const hasArt = (np) => !!(np && np.manual && np.manual.artwork);
    const fixNp = (np) => {
      if (!np || typeof np !== 'object' || np.coverSource !== 'manual' || hasArt(np)) return false;
      np.coverSource = 'auto';
      return true;
    };
    const fixLogo = (lg) => {
      if (!lg || typeof lg !== 'object' || lg.source !== 'manual' || lg.src || lg.libraryId) return false;
      lg.source = 'auto';
      return true;
    };
    const fixCfg = (c) => {
      if (!c || typeof c !== 'object') return false;
      let touched = fixNp(c.nowplaying);
      if (fixLogo(c.logo)) touched = true;
      if (Array.isArray(c.layers)) {
        c.layers.forEach((l) => {
          if (!l || !l.settings) return;
          if (fixNp(l.settings.nowplaying)) touched = true;
          if (fixLogo(l.settings.logo)) touched = true;
        });
      }
      if (Array.isArray(c.scenes)) c.scenes.forEach((sc) => { if (fixCfg(sc && (sc.cfg || sc.settings || sc))) touched = true; });
      return touched;
    };
    if (fixCfg(current)) save('settings', current);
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
  /* Tarayıcı depoları: logo, yazı tipi ve video kitaplıkları IndexedDB'de.
     Çerez kullanılmaz. Video blob adresleri zaman çizelgesi haritasına yazılır,
     böylece yeniden açılışta eski adres yenisiyle değişir. */
  const SVWebLibs = (function () {
    const DB = 'sv-web-libs';
    const MEDIA_DB = 'sv-web-media';
    const MAP_KEY = 'sv-web:tl-media';
    const LIST_KEY = 'sv-web:media-lib';
    let dbP = null;
    function open(name, stores) {
      return new Promise((resolve) => {
        try {
          const r = indexedDB.open(name, 1);
          r.onupgradeneeded = () => {
            for (const st of stores) if (!r.result.objectStoreNames.contains(st)) r.result.createObjectStore(st);
          };
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    }
    function db() {
      if (!dbP) dbP = open(DB, ['logos', 'fonts']);
      return dbP;
    }
    let mediaDbP = null;
    function mediaDb() {
      if (!mediaDbP) mediaDbP = open(MEDIA_DB, ['files']);
      return mediaDbP;
    }
    function tx(dbp, store, mode, fn) {
      return Promise.resolve(typeof dbp === 'function' ? dbp() : dbp).then((d) => new Promise((resolve) => {
        if (!d) return resolve(null);
        try {
          const t = d.transaction(store, mode);
          const req = fn(t.objectStore(store));
          t.oncomplete = () => resolve(req ? req.result : true);
          t.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      }));
    }
    const nid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    function all(store) {
      return tx(db, store, 'readonly', (s) => s.getAll()).then((rows) => (Array.isArray(rows) ? rows : []));
    }
    function put(store, rec) { return tx(db, store, 'readwrite', (s) => s.put(rec, rec.id)); }
    function del(store, id) { return tx(db, store, 'readwrite', (s) => s.delete(String(id || ''))); }
    function get(store, id) { return tx(db, store, 'readonly', (s) => s.get(String(id || ''))); }

    function blobToB64(blob) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => {
          const t = String(r.result || '');
          resolve(t.slice(t.indexOf(',') + 1));
        };
        r.onerror = () => reject(r.error);
        r.readAsDataURL(blob);
      });
    }
    const pub = (it) => ({ id: it.id, name: it.name, kind: it.kind, mime: it.mime, size: it.size, createdAt: it.createdAt });

    async function importInto(store, files, maxBytes, kindOf, extra) {
      const existing = await all(store);
      const added = [];
      let duplicates = 0;
      let failed = 0;
      for (const f of files) {
        if (!f || !f.size || f.size > maxBytes) { failed++; continue; }
        if (existing.some((x) => x && x.name === f.name && x.size === f.size)) { duplicates++; continue; }
        const rec = {
          id: nid(store[0]),
          name: f.name,
          kind: kindOf(f.name),
          mime: f.type || 'application/octet-stream',
          size: f.size,
          createdAt: Date.now(),
          blob: f,
        };
        if (extra) await extra(rec, f);
        await put(store, rec);
        existing.push(rec);
        added.push(pub(rec));
      }
      return { ok: added.length > 0, added, duplicates, failed };
    }

    async function logoImport() {
      const files = await pickFiles('image/png,image/jpeg,image/gif,image/webp,image/bmp,.png,.jpg,.jpeg,.gif,.webp,.bmp', true);
      if (!files.length) return { ok: false, canceled: true };
      return importInto('logos', files, 24 * 1024 * 1024, (n) => (/\.gif$/i.test(n) ? 'gif' : 'image'));
    }
    async function logoList() { return (await all('logos')).map(pub); }
    async function logoRemove(id) { await del('logos', id); return { ok: true }; }
    async function logoRead(id) {
      const rec = await get('logos', id);
      if (!rec || !rec.blob) return null;
      try {
        return { id: rec.id, name: rec.name, kind: rec.kind, mime: rec.mime, b64: await blobToB64(rec.blob) };
      } catch (e) { return null; }
    }

    async function fontExtra(rec, f) {
      rec.kind = 'font';
      rec.family = f.name.replace(/\.[^.]+$/, '');
      rec.style = '';
      rec.full = rec.family;
      rec.weight = 400;
      rec.weightMin = 400;
      rec.weightMax = 400;
      rec.italic = false;
      rec.variable = false;
      rec.axes = [];
      rec.source = 'library';
      try {
        const buf = new Uint8Array(await f.arrayBuffer());
        const faces = window.SVFontMeta && window.SVFontMeta.faces ? window.SVFontMeta.faces(buf) : [];
        const face = faces && faces[0];
        if (face) {
          rec.family = face.family || rec.family;
          rec.style = face.style || '';
          rec.full = face.full || rec.family;
          rec.weight = face.weight || 400;
          rec.weightMin = face.weightMin || rec.weight;
          rec.weightMax = face.weightMax || rec.weight;
          rec.italic = !!face.italic;
          rec.variable = !!face.variable;
          rec.axes = face.axes || [];
        }
      } catch (e) { /* dosya adı aile olur */ }
    }
    const fontPub = (it) => Object.assign(pub(it), {
      family: it.family || it.name,
      style: it.style || '',
      full: it.full || it.family || it.name,
      weight: it.weight || 400,
      weightMin: it.weightMin || 400,
      weightMax: it.weightMax || 400,
      italic: !!it.italic,
      variable: !!it.variable,
      axes: it.axes || [],
      source: 'library',
    });
    async function fontImport() {
      const files = await pickFiles('.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2', true);
      if (!files.length) return { ok: false, canceled: true };
      const r = await importInto('fonts', files, 32 * 1024 * 1024, () => 'font', fontExtra);
      const listed = await all('fonts');
      r.added = (r.added || []).map((a) => fontPub(listed.find((x) => x.id === a.id) || a));
      r.errors = [];
      fontCache = null;
      return r;
    }
    async function fontList() { return (await all('fonts')).map(fontPub); }
    async function fontRemove(id) { await del('fonts', id); fontCache = null; return { ok: true }; }

    let fontCache = null;
    const fontUrls = new Map();
    async function fontRecords() {
      if (!fontCache) fontCache = await all('fonts');
      return fontCache;
    }
    /* fetch olmayan ortamda (birim testlerinin vm'i) kanca kurulmaz; tarayıcıda hep var. */
    const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
    if (nativeFetch) window.fetch = function (input, init) {
      const raw = typeof input === 'string' ? input : (input && input.url) || '';
      let path = raw;
      try { path = new URL(raw, location.href).pathname + new URL(raw, location.href).search; } catch (e) { /* */ }
      if (/\/font-list(?:\?|$)/.test(path)) {
        return fontList().then((list) => new Response(JSON.stringify(list), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      const m = /\/font-file\?id=([^&]+)/.exec(path);
      if (m) {
        const id = decodeURIComponent(m[1]);
        return get('fonts', id).then((rec) => {
          if (!rec || !rec.blob) return new Response('', { status: 404 });
          return new Response(rec.blob, { status: 200, headers: { 'Content-Type': rec.mime || 'font/ttf' } });
        });
      }
      return nativeFetch(input, init);
    };

    function readMediaList() {
      try { return JSON.parse(localStorage.getItem(LIST_KEY) || '[]') || []; } catch (e) { return []; }
    }
    function writeMediaList(list) {
      try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch (e) { /* kota */ }
    }
    function readMap() {
      try { return JSON.parse(localStorage.getItem(MAP_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    function writeMap(m) {
      try { localStorage.setItem(MAP_KEY, JSON.stringify(m)); } catch (e) { /* kota */ }
    }
    const mediaUrls = new Map();
    async function rememberVideo(file) {
      const id = nid('v');
      await tx(mediaDb, 'files', 'readwrite', (s) => s.put({ name: file.name, type: file.type, blob: file }, id));
      const url = URL.createObjectURL(file);
      const m = readMap();
      m[url] = id;
      writeMap(m);
      return { id, url, name: file.name, size: file.size };
    }
    async function mediaImport() {
      const files = await pickFiles('video/mp4,video/webm,video/quicktime,.mp4,.webm,.mkv,.mov,.avi,.m4v', true);
      if (!files.length) return { ok: false, canceled: true };
      const list = readMediaList();
      const added = [];
      let duplicates = 0;
      let failed = 0;
      for (const f of files) {
        if (!f || !f.size || f.size > 512 * 1024 * 1024) { failed++; continue; }
        if (list.some((x) => x && x.name === f.name && x.size === f.size)) { duplicates++; continue; }
        const saved = await rememberVideo(f);
        const item = { id: saved.id, name: f.name, kind: 'video', mime: f.type || 'video/mp4', size: f.size, createdAt: Date.now() };
        list.push(item);
        mediaUrls.set(item.id, saved.url);
        added.push(Object.assign({}, item, { url: saved.url }));
      }
      writeMediaList(list);
      return { ok: added.length > 0, added, duplicates, failed };
    }
    async function mediaList() {
      const list = readMediaList();
      const out = [];
      for (const it of list) {
        let url = mediaUrls.get(it.id);
        if (!url) {
          const rec = await tx(mediaDb, 'files', 'readonly', (s) => s.get(it.id));
          if (rec && rec.blob) {
            url = URL.createObjectURL(rec.blob);
            mediaUrls.set(it.id, url);
            const m = readMap();
            m[url] = it.id;
            writeMap(m);
          }
        }
        out.push(Object.assign({}, it, { url: url || '' }));
      }
      return out;
    }
    async function mediaRemove(id) {
      writeMediaList(readMediaList().filter((x) => x && x.id !== id));
      mediaUrls.delete(id);
      return { ok: true };
    }
    async function pickVideo() {
      const files = await pickFiles('video/*,.mp4,.webm,.mkv,.mov,.avi,.m4v', false);
      if (!files.length) return null;
      const saved = await rememberVideo(files[0]);
      return { url: saved.url, name: saved.name };
    }

    return { logoImport, logoList, logoRemove, logoRead, fontImport, fontList, fontRemove, mediaImport, mediaList, mediaRemove, pickVideo };
  })();
  window.SVWebLibs = SVWebLibs;

  /* MilkDrop kütüphanesi: ZIP ya da klasör. Tarayıcı klasör seçebilir
     (webkitdirectory) ve ZIP'i kendisi açar. Presetler tarayıcı deposundaki
     preset listesine yazılır. Dokular web'de çizilmediği için sayılır, saklanmaz. */
  const mdPlans = new Map();
  const MD_PRESET_MAX = 450 * 1024;
  const MD_GENERIC = /^(presets?|milkdrop\d?|milkdrop ?presets?|resources|plugins)$/i;
  const isTexName = (n) => /\.(png|jpe?g|gif|bmp|webp|tga|dds)$/i.test(n);
  function mdSkip(parts) {
    const name = parts[parts.length - 1] || '';
    if (name.indexOf('._') === 0) return true;
    for (let i = 0; i < parts.length - 1; i++) {
      const d = parts[i];
      if (d === '__MACOSX' || d === 'node_modules' || d[0] === '.') return true;
    }
    return false;
  }
  function mdTags(presets) {
    if (!presets.length) return;
    let common = presets[0].dirs.slice();
    for (const p of presets) {
      let i = 0;
      while (i < common.length && i < p.dirs.length && common[i] === p.dirs[i]) i++;
      common = common.slice(0, i);
      if (!common.length) break;
    }
    for (const p of presets) {
      const rest = p.dirs.slice(common.length);
      const t = rest.find((d) => !MD_GENERIC.test(d.trim()));
      p.tag = t ? t.trim().slice(0, 32) : '';
    }
  }
  function mdDecode(bytes) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { return new TextDecoder('latin1').decode(bytes); }
  }
  async function unzipEntries(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    const min = Math.max(0, buf.length - 22 - 65535);
    for (let i = buf.length - 22; i >= min; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('READ_FAILED');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = [];
    for (let n = 0; n < count; n++) {
      if (off + 46 > buf.length || dv.getUint32(off, true) !== 0x02014b50) break;
      const flags = dv.getUint16(off + 8, true);
      const method = dv.getUint16(off + 10, true);
      const comp = dv.getUint32(off + 20, true);
      const size = dv.getUint32(off + 24, true);
      const nameLen = dv.getUint16(off + 28, true);
      const extraLen = dv.getUint16(off + 30, true);
      const commentLen = dv.getUint16(off + 32, true);
      const local = dv.getUint32(off + 42, true);
      const name = new TextDecoder(flags & 0x800 ? 'utf-8' : 'utf-8').decode(buf.subarray(off + 46, off + 46 + nameLen));
      entries.push({ name, flags, method, comp, size, local });
      off += 46 + nameLen + extraLen + commentLen;
    }
    async function read(e) {
      const nameLen = dv.getUint16(e.local + 26, true);
      const extraLen = dv.getUint16(e.local + 28, true);
      const start = e.local + 30 + nameLen + extraLen;
      const data = buf.subarray(start, start + e.comp);
      if (e.method === 0) return data;
      if (e.method === 8) {
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      }
      throw new Error('unsupported');
    }
    return { entries, read };
  }
  function mdClassify(pathName, size) {
    const parts = String(pathName || '').replace(/\\/g, '/').split('/').filter(Boolean);
    if (!parts.length || mdSkip(parts)) return null;
    const name = parts[parts.length - 1];
    const dirs = parts.slice(0, -1);
    const ext = (name.match(/\.[^.]+$/) || [''])[0].toLowerCase();
    if (ext === '.milk' || ext === '.milk2') return { type: 'preset', name: name.slice(0, -ext.length), dirs, size };
    if (isTexName(name)) {
      const inTex = dirs.some((d) => d.toLowerCase() === 'textures' || d.toLowerCase() === 'sprites');
      return { type: inTex ? 'texture' : 'loose', name, dirs, size };
    }
    return null;
  }
  function mdSummary(plan) {
    return {
      kind: plan.kind,
      label: plan.label,
      presets: plan.presets.length,
      textures: plan.textures,
      loose: plan.loose,
      bytes: plan.bytes,
      complete: true,
      searchCut: false,
      tooBig: false,
      skipped: plan.skipped,
      tags: new Set(plan.presets.map((p) => p.tag).filter(Boolean)).size,
    };
  }
  function mdKeep(plan) {
    const token = 'lib_' + Math.random().toString(36).slice(2, 10);
    mdPlans.set(token, plan);
    while (mdPlans.size > 8) mdPlans.delete(mdPlans.keys().next().value);
    return Object.assign({ ok: true, token, where: plan.label }, mdSummary(plan));
  }
  async function mdPlanFromItems(kind, label, items) {
    const plan = { kind, label, presets: [], textures: 0, loose: 0, bytes: 0, skipped: {} };
    for (const it of items) {
      const c = mdClassify(it.path, it.size);
      if (!c) continue;
      if (c.type === 'texture') { plan.textures++; plan.bytes += c.size || 0; continue; }
      if (c.type === 'loose') { plan.loose++; continue; }
      if (!it.size) { plan.skipped.empty = (plan.skipped.empty || 0) + 1; continue; }
      if (it.size > MD_PRESET_MAX) { plan.skipped.tooLarge = (plan.skipped.tooLarge || 0) + 1; continue; }
      let text = '';
      try { text = mdDecode(await it.read()); } catch (e) { plan.skipped.unsupported = (plan.skipped.unsupported || 0) + 1; continue; }
      if (!/^[ \t]*[A-Za-z_][A-Za-z0-9_]*[ \t]*=/m.test(text)) { plan.skipped.invalid = (plan.skipped.invalid || 0) + 1; continue; }
      plan.presets.push({ name: c.name, dirs: c.dirs, text, tag: '' });
      plan.bytes += it.size;
    }
    mdTags(plan.presets);
    return plan;
  }
  function pickDirectory() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.webkitdirectory = true;
      input.multiple = true;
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
  async function pickMilkdropLibrary(kind) {
    try {
      if (kind === 'zip') {
        const files = await pickFiles('.zip,application/zip', false);
        if (!files.length) return { ok: false, canceled: true };
        const z = await unzipEntries(files[0]);
        const items = [];
        for (const e of z.entries) {
          if (/\/$/.test(e.name)) continue;
          if (e.flags & 1) continue;
          items.push({ path: e.name, size: e.size, read: () => z.read(e) });
        }
        return mdKeep(await mdPlanFromItems('zip', files[0].name, items));
      }
      const files = await pickDirectory();
      if (!files.length) return { ok: false, canceled: true };
      const label = (files[0].webkitRelativePath || files[0].name).split('/')[0] || 'klasör';
      const items = files.map((f) => ({
        path: f.webkitRelativePath || f.name,
        size: f.size,
        read: async () => new Uint8Array(await f.arrayBuffer()),
      }));
      return mdKeep(await mdPlanFromItems('folder', label, items));
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'READ_FAILED' };
    }
  }
  async function importMilkdropLibrary(token) {
    const plan = mdPlans.get(String(token || ''));
    if (!plan) return { ok: false, error: 'NO_PLAN' };
    const seen = new Set();
    for (const p of presets) {
      if (p && p.kind === 'milkdrop' && typeof p.source === 'string') seen.add(p.name + '\0' + p.source);
    }
    const saved = [];
    let duplicates = 0;
    const addedPresets = [];
    for (const it of plan.presets) {
      const k = it.name + '\0' + it.text;
      if (seen.has(k)) { duplicates++; continue; }
      seen.add(k);
      const rec = upsertPreset({
        id: 'md_' + Math.random().toString(36).slice(2, 10),
        kind: 'milkdrop',
        name: it.name,
        source: it.text,
        updatedAt: Date.now(),
      });
      if (!rec) continue;
      addedPresets.push(rec);
      saved.push({ id: rec.id, tag: it.tag || '' });
    }
    if (addedPresets.length) presetsChanged(addedPresets, []);
    mdPlans.delete(String(token || ''));
    return {
      ok: true,
      added: addedPresets.length,
      duplicates,
      failed: 0,
      textures: { copied: 0, same: 0, conflicts: 0, failed: 0 },
      skipped: plan.skipped,
      saved,
    };
  }



  /* Tarayıcı dışa aktarımı: ffmpeg yok. Önizleme tuvali captureStream +
     MediaRecorder ile, çalan ses hoparlöre giden düğümlerden alınır.
     Çevrimdışı kare kare çizim değil; süre boyunca gerçek zamanlı kaydeder. */
  const webAudioDests = [];
  (function hookSpeakerAudio() {
    if (PAGE !== 'admin' || typeof AudioNode === 'undefined') return;
    const orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (target) {
      const ret = orig.apply(this, arguments);
      try {
        if (target && typeof AudioDestinationNode !== 'undefined' && target instanceof AudioDestinationNode) {
          const ctx = target.context;
          let dest = webAudioDests.find((d) => d.context === ctx);
          if (!dest) {
            dest = ctx.createMediaStreamDestination();
            webAudioDests.push(dest);
          }
          orig.call(this, dest);
          // Dışa aktarma sürerken açılan çizelge bağlamı da hoparlöre çalmasın
          if (webExportJob) webMuteCtx(ctx);
        }
      } catch (e) { /* ses yakalanamazsa video yine kaydedilir */ }
      return ret;
    };
  })();

  /* Dışa aktarma ses dosyası (tarayıcıda yol yok): seçilen dosya burada tutulur,
     arayüze yalnız adı döner. */
  let webExportFile = null; // { name, blob, url, duration, buffer }
  async function webPickExportAudio() {
    // Belgesiz ortamda (birim testlerinin vm'i) dosya seçilemez: öteki seçicilerin boş yanıtı
    if (typeof document === 'undefined') return { ok: false, canceled: true };
    const files = await pickFiles('audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus', false);
    if (!files.length) return null;
    const f = files[0];
    let duration = 0;
    let buffer = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const c = new AC();
      buffer = await c.decodeAudioData(await f.arrayBuffer());
      duration = buffer.duration || 0;
      c.close().catch(() => {});
    } catch (e) { /* süre okunamazsa zaman çizelgesi / 30 sn */ }
    if (webExportFile && webExportFile.url) { try { URL.revokeObjectURL(webExportFile.url); } catch (e) { /* */ } }
    webExportFile = { name: f.name, blob: f, url: URL.createObjectURL(f), duration, buffer };
    return f.name;
  }

  function webExportFormats() {
    const list = [];
    const can = (m) => { try { return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m); } catch (e) { return false; } };
    if (can('video/mp4;codecs=avc1') || can('video/mp4')) list.push({ id: 'mp4-h264', ext: 'mp4', kind: 'video', available: true, encoders: [], label: ['MP4 — H.264', 'MP4 — H.264'] });
    list.push({ id: 'webm-vp9', ext: 'webm', kind: 'video', available: true, encoders: [], label: ['WebM — VP9', 'WebM — VP9'] });
    return list;
  }

  function webPickMime(wantMp4) {
    const wanted = wantMp4
      /* Masaüstü H.264 High + AAC yazıyor; tarayıcı destekliyorsa aynısı istenir
         (avc1.640033 = High, seviye 5.1: 4K / 60'a kadar). */
      ? ['video/mp4;codecs=avc1.640033,mp4a.40.2', 'video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    if (typeof MediaRecorder === 'undefined') return '';
    for (const m of wanted) {
      try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { /* */ }
    }
    return '';
  }

  function webDownloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  let webExportJob = null;
  /* Dışa aktarma sürerken önizleme yalnız işin sesinden beslenir (masaüstünde
     çevrimdışı render işin ses dosyasını çözümler; canlı kaynak ya da örnek ses
     görüntüye karışmaz). Motorun ve çizelgenin kareleri o sırada önizlemeye gitmez. */
  let webExportFeeding = false;
  /* İş sürerken hoparlöre giden bağlamlar (çizelge sesi) susturulur: masaüstü
     dışa aktarırken ses çalmaz. Kayıt düğümü bağlamın içinde olduğu için kayda
     girer. Bağlam -> önceki çıkış aygıtı. */
  const webMutedCtx = new Map();

  function trUi(tr, en) {
    const loc = window.SVI18n && window.SVI18n.locale;
    return loc && !/^tr/i.test(String(loc)) ? en : tr;
  }

  function webEngineCtx() {
    const eng = window.SVWebAudioEngine;
    try { return eng && eng.context ? eng.context() : null; } catch (e) { return null; }
  }

  /* Hoparlöre bağlanan, motor dışı bir bağlamı iş boyunca sustur (setSinkId
     'none': bağlam işlemeyi sürdürür, kayıt düğümü sesi almaya devam eder). */
  function webMuteCtx(ctx) {
    const job = webExportJob;
    if (!job || !job.muteSpeakers || !ctx || ctx.state === 'closed') return;
    if (ctx === webEngineCtx() || ctx === job.actx) return;
    if (typeof ctx.setSinkId !== 'function') return;
    /* Susturulmuş bağlamın aygıtı dize olarak geri döndüyse (çizelge sesi bağlamı
       kurulurken kayıtlı çıkış aygıtını uyguluyor) o aygıt saklanıp yeniden susturulur. */
    if (webMutedCtx.has(ctx) && typeof ctx.sinkId !== 'string') return;
    webMutedCtx.set(ctx, typeof ctx.sinkId === 'string' ? ctx.sinkId : '');
    try { ctx.setSinkId({ type: 'none' }).catch(() => {}); } catch (e) { /* */ }
  }
  function webUnmuteAll() {
    for (const [ctx, prev] of webMutedCtx) {
      try { ctx.setSinkId(typeof prev === 'string' ? prev : '').catch(() => {}); } catch (e) { /* */ }
    }
    webMutedCtx.clear();
  }

  function webTimelinePanel() {
    const P = window.SVTimelinePanel;
    return P && typeof P.seek === 'function' && typeof P.play === 'function' ? P : null;
  }

  /* Masaüstündeki işin seçimi (main.js startExportJobInner): aynı paylaşılan
     kurallar (timeline-compose exportJobConfig, timeline-audio exportAudioSource,
     export-formats resolveDuration) ve aynı iletiler. Yalnız kodlayıcı farklı. */
  async function webPlanExport(o) {
    const TC = window.SVTimelineCompose;
    const A = window.SVTimelineAudioCore;
    const TL = window.SVTimeline;
    const FX = window.SVExportFormats;
    if (!TC || !A || !TL || !FX) return { error: trUi('Dışa aktarma modülleri yüklenmedi.', 'The export modules are not loaded.') };
    const base = current || (window.SVPanel && window.SVPanel.cfg && window.SVPanel.cfg()) || {};
    let jobCfg;
    try { jobCfg = TC.exportJobConfig(base, o); }
    catch (e) {
      const messages = {
        EXPORT_TIMELINE_MISSING: trUi('Dışa aktarılacak çizelge bulunamadı; yeniden seçin.', 'The export timeline was not found; select it again.'),
        EXPORT_TIMELINE_PASSIVE: trUi('Seçilen çizelge pasif; dışa aktarmadan önce etkinleştirin.', 'The selected timeline is passive; enable it before exporting.'),
        EXPORT_TIMELINE_EMPTY: trUi('Seçilen çizelgede kullanılabilir görsel klip yok; çizelgeyi ve kaynakları denetleyin.', 'The selected timeline has no usable visual clips; check the timeline and its sources.'),
      };
      return { error: messages[e.code] || String(e.message || e) };
    }
    const included = !!(jobCfg && jobCfg.export && jobCfg.export.includeTimeline === true);
    const ats = included && jobCfg.timeline ? A.allTracks(jobCfg.timeline) : null;
    const tlAudio = A.hasAudio(ats) ? ats : null;
    const src = A.exportAudioSource({ audioFrom: o.audioFrom, audioPath: o.audioPath, timeline: !!tlAudio, included });
    if (src.error === 'BAD_AUDIO_FROM') return { error: trUi('Geçersiz ses kaynağı: ', 'Invalid audio source: ') + String(o.audioFrom) + ' (timeline, file)' };
    if (src.error === 'NO_TIMELINE') return { error: trUi('Sessiz dışa aktarma için zaman çizelgesi dahil edilmeli.', 'A silent export needs the timeline to be included.') };
    if (src.error === 'NO_TIMELINE_AUDIO') {
      return { error: trUi('Dışa aktarılacak çizelgede ses klibi yok; bir ses dosyası seçin ya da çizelgeyi dahil edin.',
        'The export timeline has no audio clips; choose an audio file or include the timeline.') };
    }
    const silent = src.source === 'none';
    const useTimelineAudio = src.source === 'timeline' || silent;
    // Tarayıcıda yol yok: seçilen dosya adıyla tutuluyor (webPickExportAudio)
    if (!useTimelineAudio && (typeof o.audioPath !== 'string' || !webExportFile || webExportFile.name !== o.audioPath)) {
      return { error: trUi('Ses dosyası bulunamadı.', 'Audio file not found.') };
    }
    let tlLen = 0;
    try { tlLen = TL.timelineLength(TL.makeTimeline((jobCfg && jobCfg.timeline) || {})); } catch (e) { tlLen = 0; }
    let audioSec = 0;
    let buffer = null;
    if (silent) {
      if (!(tlLen > 0)) return { error: trUi('Zaman çizelgesi boş; süre ondan alınamaz.', 'The timeline is empty, so it cannot set the duration.') };
      audioSec = tlLen;
    } else if (useTimelineAudio) {
      audioSec = Number(A.exportAudioSummary(tlAudio).duration) || 0;
      if (!(audioSec > 0)) return { error: trUi('Çizelgede duyulur ses klibi yok.', 'The timeline has no audible audio clips.') };
    } else {
      try { buffer = await webDecodeExportFile(); }
      catch (e) { return { error: trUi('Ses dosyası okunamadı: ', 'Could not read the audio file: ') + String((e && e.message) || e) }; }
      audioSec = buffer.duration || 0;
    }
    const durSpec = o.duration && typeof o.duration === 'object' ? o.duration : { mode: 'audio' };
    const tlCfg = (jobCfg && jobCfg.timeline) || {};
    let tempoMap = null;
    try {
      tempoMap = Number(durSpec.bpm) > 0
        ? TL.makeTempoMap([{ t: 0, bpm: Number(durSpec.bpm), beatsPerBar: Number(durSpec.beatsPerBar) > 0 ? Number(durSpec.beatsPerBar) : 4 }])
        : TL.makeTimeline(tlCfg).tempo;
    } catch (e) { tempoMap = null; }
    const dur = FX.resolveDuration(durSpec, {
      audioSec,
      timelineSec: tlLen,
      barsToSeconds: tempoMap ? (n) => TL.barsToSeconds(tempoMap, n + 1, 1) : null,
    });
    if (!dur.ok) {
      const msg = {
        TIMELINE_EMPTY: trUi('Zaman çizelgesi boş; süre ondan alınamaz.', 'The timeline is empty, so it cannot set the duration.'),
        BAD_BARS: trUi('Ölçü sayısı geçersiz.', 'The number of bars is not valid.'),
        NO_DURATION: trUi('Süre belirlenemedi.', 'The duration could not be determined.'),
      }[dur.code] || dur.code;
      return { error: msg };
    }
    return { source: src.source, silent, useTimelineAudio, included, seconds: dur.seconds, buffer, jobCfg };
  }

  async function webDecodeExportFile() {
    const f = webExportFile;
    if (!f) throw new Error('no file');
    if (f.buffer) return f.buffer;
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = new AC();
    try {
      f.buffer = await c.decodeAudioData(await f.blob.arrayBuffer());
      f.duration = f.buffer.duration || 0;
      return f.buffer;
    } finally { c.close().catch(() => {}); }
  }

  /* Masaüstü işi ayrı bir pencerede çıkış boyutunda çiziyor (exporter.js: stack.resize(w, h),
     renderScale 1). Tarayıcıda kayıt önizlemeden alındığı için iş boyunca önizleme o boyutta
     ve işin kare hızında çizer; önizleme kutusunda en-boy oranı korunur (object-fit). */
  const WEB_EXPORT_CLASS = 'sv-web-exporting';
  function webExportStyle(on) {
    const host = document.getElementById('pvStage');
    if (on && !document.getElementById('svWebExportCss')) {
      const st = document.createElement('style');
      st.id = 'svWebExportCss';
      st.textContent = '#pvStage.' + WEB_EXPORT_CLASS + ' canvas{object-fit:contain;}';
      document.head.appendChild(st);
    }
    if (host) host.classList.toggle(WEB_EXPORT_CLASS, !!on);
  }

  function webAwaitSurface(w, h, fps) {
    const prev = window.SVPreview;
    const stack = prev && prev.stack && prev.stack();
    if (!stack) return Promise.resolve(null);
    if (prev.isPaused && prev.isPaused() && prev.setPaused) prev.setPaused(false);
    webExportStyle(true);
    if (prev.setRenderSize) prev.setRenderSize(w, h);
    if (prev.setFrameRate) prev.setFrameRate(fps);
    if (stack.setForceSingle) stack.setForceSingle(true);
    if (stack._ensureComp) stack._ensureComp();
    const deadline = performance.now() + 2000;
    return new Promise((resolve) => {
      const look = () => {
        const cv = stack.surface && stack.surface();
        if (cv && cv.width === w && cv.height === h) { resolve(cv); return; }
        if (performance.now() > deadline) { resolve(cv || null); return; }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
  }

  function webReleaseSurface() {
    const prev = window.SVPreview;
    const stack = prev && prev.stack && prev.stack();
    if (stack && stack.setForceSingle) stack.setForceSingle(false);
    if (prev && prev.setRenderSize) prev.setRenderSize(0, 0);
    if (prev && prev.setFrameRate) prev.setFrameRate(0);
    if (prev && prev.setExportTimeline) prev.setExportTimeline(null);
    webExportStyle(false);
  }

  /* Kalite: masaüstü sabit niceleyiciyle kodluyor (export-formats.js QUANT: x264 CRF 14 / 18 / 22,
     VP9 15 / 24 / 32). MediaRecorder niceleyici almıyor, yalnız bit hızı; kademeler piksel ve kare
     başına bit olarak eşlenir. "Görsel kayıpsız" masaüstünde de kayıplı (CRF 14); gerçek kayıpsız
     yalnız masaüstünün PNG / EXR kare dizileri. */
  const WEB_QUALITY_BPP = { 'visually-lossless': 0.3, high: 0.15, balanced: 0.07 };
  function webExportBitrate(quality, w, h, fps) {
    const bpp = WEB_QUALITY_BPP[quality] || WEB_QUALITY_BPP['visually-lossless'];
    return Math.round(Math.max(4e6, Math.min(400e6, w * h * fps * bpp)));
  }
  // Atlanan kare: beklenen (süre × FPS) eksi kopyalanan. %2'ye kadar başlangıç/bitiş payı sayılır.
  function webExportDrop(seconds, fps, frames) {
    const expected = Math.max(1, Math.round(Number(seconds) * Number(fps)));
    const dropped = Math.max(0, expected - Math.max(0, Number(frames) || 0));
    const pct = Math.round((dropped / expected) * 1000) / 10;
    return { expected, dropped, pct, warn: pct > 2 };
  }
  function webCodecName(mime) {
    if (/avc1|mp4/.test(mime) && !/vp/.test(mime)) return 'H.264';
    if (/vp9/.test(mime)) return 'VP9';
    if (/vp8/.test(mime)) return 'VP8';
    if (/av01/.test(mime)) return 'AV1';
    return mime;
  }

  /* İşin sesinin çözümlemesi: motorun (web-audio.js) aynı kare biçimi ve aynı tayf
     hesabı. Kare önizlemeye gider; görüntü işin sesine tepki verir. */
  function webExportFeeder(actx, input) {
    const SPEC = window.SVAudioSpectrum;
    const N = 2048;
    const frame = { freq: new Uint8Array(N / 2), time: new Uint8Array(N), left: new Uint8Array(N), right: new Uint8Array(N), sampleRate: actx.sampleRate };
    const mono = new Float32Array(N);
    const fl = new Float32Array(N);
    const fr = new Float32Array(N);
    let anL = null;
    let anR = null;
    if (input) {
      const mix = actx.createGain();
      mix.channelCount = 2;
      mix.channelCountMode = 'explicit';
      mix.channelInterpretation = 'speakers';
      const split = actx.createChannelSplitter(2);
      anL = actx.createAnalyser();
      anR = actx.createAnalyser();
      anL.fftSize = N; anR.fftSize = N;
      anL.smoothingTimeConstant = 0; anR.smoothingTimeConstant = 0;
      input.connect(mix);
      mix.connect(split);
      split.connect(anL, 0);
      split.connect(anR, 1);
    }
    const spectrum = SPEC ? SPEC.create() : null;
    const tick = () => {
      if (anL) {
        anL.getFloatTimeDomainData(fl);
        anR.getFloatTimeDomainData(fr);
        for (let k = 0; k < N; k++) mono[k] = (fl[k] + fr[k]) * 0.5;
      } else { mono.fill(0); fl.fill(0); fr.fill(0); }
      if (spectrum) {
        spectrum.spectrum(mono, frame.freq, 0);
        SPEC.timeBytes(mono, frame.time, 0);
        SPEC.timeBytes(fl, frame.left, 0);
        SPEC.timeBytes(fr, frame.right, 0);
      }
      emit('nativeAudio', frame);
    };
    const timer = setInterval(tick, 1000 / 60);
    tick();
    return { stop: () => clearInterval(timer) };
  }

  function webCancelExport() {
    const job = webExportJob;
    if (!job) return Promise.resolve({ ok: true });
    job.cancelled = true;
    try { if (job.rec && job.rec.state !== 'inactive') job.rec.stop(); } catch (e) { /* */ }
    return Promise.resolve({ ok: true });
  }

  async function webStartExport(opts) {
    const o = opts || {};
    if (webExportJob) return { ok: false, error: trUi('Zaten bir dışa aktarma sürüyor.', 'An export is already running.') };
    if (typeof MediaRecorder === 'undefined') return { ok: false, error: trUi('Bu tarayıcı video kaydını desteklemiyor.', 'This browser cannot record video.') };
    const plan = await webPlanExport(o);
    if (plan.error) return { ok: false, error: plan.error };
    const wantMp4 = String(o.format || '').indexOf('mp4') >= 0;
    const mime = webPickMime(wantMp4);
    if (!mime) return { ok: false, error: trUi('Bu tarayıcı video kodlayamıyor.', 'This browser cannot encode video.') };
    /* Çözünürlük ve kare hızı masaüstünün kuralıyla (main.js: RESOLUTIONS, yoksa 1080p;
       FPS listesinde değilse 60). 1080p hep 1920×1080; dikey ayrı bir seçenek. */
    const FXM = window.SVExportFormats;
    const resTable = (FXM && FXM.RESOLUTIONS) || { '1080p': [1920, 1080] };
    const outRes = resTable[o.resolution] || resTable['1080p'];
    const cw = outRes[0];
    const ch = outRes[1];
    const fpsList = (FXM && FXM.FPS) || [24, 25, 30, 50, 60];
    const fps = fpsList.includes(Number(o.fps)) ? Number(o.fps) : 60;
    const canvas = await webAwaitSurface(cw, ch, fps);
    if (!canvas || !canvas.captureStream) {
      webReleaseSurface();
      return { ok: false, error: trUi('Önizleme tuvali yakalanamadı.', 'Could not capture the preview canvas.') };
    }
    const seconds = plan.seconds;
    /* Önizleme yüzeyi doğrudan yakalanmıyor: yüzey iş içinde değişebiliyor (geçiş, efekt)
       ve captureStream akışı kesiliyor. Sabit boyutlu ayrı tuvale kopyalanır. */
    const cap = document.createElement('canvas');
    cap.width = Math.max(2, Math.round(cw));
    cap.height = Math.max(2, Math.round(ch));
    const capCtx = cap.getContext('2d');
    capCtx.imageSmoothingQuality = 'high';
    /* Belgeye bağlı olmayan tuvali tarayıcı boyamaz; captureStream o zaman tek
       kare verir. Tuval ekranın dışında belgeye eklenir, kayıt bitince kaldırılır. */
    cap.setAttribute('aria-hidden', 'true');
    cap.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + cap.width + 'px;height:' + cap.height + 'px;pointer-events:none;';
    document.body.appendChild(cap);

    let stream;
    let capTrack = null;
    try {
      stream = cap.captureStream(0);
      capTrack = stream.getVideoTracks()[0] || null;
      if (!capTrack || typeof capTrack.requestFrame !== 'function') { stream = cap.captureStream(fps); capTrack = null; }
    } catch (e) {
      cap.remove();
      webReleaseSurface();
      return { ok: false, error: String(e.message || e) };
    }

    /* İşin ses bağlamı: dosya burada çalınır ama hoparlöre değil, yalnız kayda ve
       çözümlemeye gider. Sessiz işte aynı düğüm sessiz bir iz verir. */
    const AC = window.AudioContext || window.webkitAudioContext;
    let actx = null;
    let dest = null;
    try {
      actx = new AC();
      dest = actx.createMediaStreamDestination();
      if (actx.state === 'suspended') await actx.resume().catch(() => {});
    } catch (e) { actx = null; dest = null; }
    let fileSrc = null;
    if (plan.source === 'file' && actx && plan.buffer) {
      fileSrc = actx.createBufferSource();
      fileSrc.buffer = plan.buffer;
      fileSrc.connect(dest);
    }
    if (plan.source !== 'timeline' && actx) {
      /* Sürekli sessiz taban: girişi olmayan (ya da dosyası biten) kayıt düğümü örnek
         vermiyor; sessiz işte ses izi hiç olmuyor, dosya kısaysa iz erken bitiyordu.
         Masaüstü de süreyi sessizlikle dolduruyor. */
      try {
        const z = actx.createConstantSource();
        z.offset.value = 0;
        z.connect(dest);
        z.start();
      } catch (e) { /* */ }
    }

    const job = {
      rec: null, cancelled: false, timer: 0, startedTimeline: false, actx, fileSrc, feeder: null,
      muteSpeakers: true, frames: 0, stopped: false,
    };
    webExportJob = job;

    /* Çizelge sesi: çizelgenin kendi bağlamından (hoparlörü susturulmuş) alınır.
       Bağlam ilk çalmada kurulabildiği için çalma kayıttan önce başlatılıp bağlam
       beklenir, sonra başa sarılır. */
    const panel = webTimelinePanel();
    const engCtx = webEngineCtx();
    for (const d of webAudioDests) webMuteCtx(d.context);
    let audioTrack = null;
    if (plan.source === 'timeline') {
      const pick = () => webAudioDests.find((d) => d.context !== engCtx && d.context !== actx && d.context.state !== 'closed');
      let tld = pick();
      if (!tld && panel) {
        try { panel.seek(0); panel.play(); job.startedTimeline = true; } catch (e) { /* */ }
        const until = performance.now() + 2000;
        while (!tld && performance.now() < until) {
          await new Promise((r) => setTimeout(r, 50));
          tld = pick();
        }
        try { if (panel.pause) panel.pause(); panel.seek(0); } catch (e) { /* */ }
        // Ön çalmanın sesleri dursun; yoksa kayıt başlayınca kaldıkları yerden sürüyorlar
        await new Promise((r) => setTimeout(r, 400));
      }
      if (tld) {
        webMuteCtx(tld.context);
        if (tld.context.state === 'suspended') tld.context.resume().catch(() => {});
        audioTrack = tld.stream.getAudioTracks()[0] || null;
      }
    } else if (dest) {
      audioTrack = dest.stream.getAudioTracks()[0] || null;
    }
    // MediaRecorder yalnız ilk ses izini yazar: tek iz eklenir
    if (audioTrack) stream.addTrack(audioTrack);

    let rec;
    const bitrate = webExportBitrate(o.quality, cw, ch, fps);
    try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate, audioBitsPerSecond: 320000 }); }
    catch (e) {
      webExportJob = null;
      webUnmuteAll();
      try { cap.remove(); } catch (e2) { /* */ }
      try { if (actx) actx.close().catch(() => {}); } catch (e2) { /* */ }
      webReleaseSurface();
      return { ok: false, error: String(e.message || e) };
    }
    job.rec = rec;

    /* Kopya önizlemenin çizimiyle aynı görevde (SVPreview.nextFrame): WebGL tamponu
       çizimden sonraki görevde boşalıyor (preserveDrawingBuffer kapalı). Ayrı bir
       animasyon karesinde kopyalanınca kayda boş (siyah) kareler giriyordu. */
    const blit = () => {
      if (job.stopped) return;
      const prev = window.SVPreview;
      const stack = prev && prev.stack && prev.stack();
      const src = (stack && stack.surface && stack.surface()) || canvas;
      if (src && src.width && src.height) {
        const W = cap.width;
        const H = cap.height;
        const k = Math.min(W / src.width, H / src.height);
        const w = src.width * k;
        const h = src.height * k;
        capCtx.fillStyle = '#000';
        capCtx.fillRect(0, 0, W, H);
        try { capCtx.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); } catch (e) { /* */ }
        if (capTrack && capTrack.requestFrame) { try { capTrack.requestFrame(); } catch (e) { /* */ } }
        job.frames++;
      }
    };
    let pumpRaf = 0;
    const prevApi = window.SVPreview;
    const tap = () => { blit(); if (!job.stopped) prevApi.nextFrame(tap); };
    const useTap = !!(prevApi && typeof prevApi.nextFrame === 'function');
    const rafPump = () => { blit(); if (!job.stopped) pumpRaf = requestAnimationFrame(rafPump); };
    job.stopPump = () => { job.stopped = true; if (pumpRaf) cancelAnimationFrame(pumpRaf); };

    /* Görüntü yalnız işin sesinden: dosya, çizelge (kendi kareleri) ya da sessizlik.
       Rozet "Demo"dayken önizleme gelen kareleri yok sayıyor; iş boyunca kaldırılır. */
    job.demoWas = !!(prevApi && prevApi.isDemo && prevApi.isDemo());
    if (job.demoWas && prevApi.setDemo) prevApi.setDemo(false);
    if (plan.source !== 'timeline' && actx) {
      webExportFeeding = true;
      job.feeder = webExportFeeder(actx, fileSrc);
    }

    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const finished = new Promise((resolve) => { rec.onstop = () => resolve(); });
    /* Çizelgeli işin ilk karesi çizelgenin 0. saniyesi olmalı (masaüstü kare 0'ı
       composeAt(jobCfg, 0) ile çiziyor). Önceden kafa başa kayıt başladıktan SONRA
       sarılıyordu: ilk kare kafanın eski yerindeki (çoğu kez önceki işin sonundaki,
       çizelge dışı) görüntüydü; "Timeline kullan" kapalıyken de önizleme çizelgeyi
       hiç çizmiyordu. Önce iş yapılandırması ve kafa 0'a alınır, önizleme onunla
       çizene kadar beklenir, sonra ilk kare kopyalanır. */
    const tlJob = (plan.included || plan.source === 'timeline') && panel;
    if (tlJob) {
      try { if (panel.pause) panel.pause(); panel.seek(0); } catch (e) { /* */ }
      if (prevApi && prevApi.setExportTimeline) prevApi.setExportTimeline(plan.jobCfg);
      if (useTap) {
        for (let i = 0; i < 2; i++) {
          await new Promise((resolve) => {
            const t = setTimeout(resolve, 500);
            prevApi.nextFrame(() => { clearTimeout(t); resolve(); });
          });
        }
      }
    }
    // İlk kare kopyalanmadan kayıt başlamaz: videonun başına boş (siyah) kare girmesin
    if (useTap) {
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 500);
        prevApi.nextFrame(() => { clearTimeout(t); blit(); resolve(); });
      });
    } else blit();
    rec.start(250);
    // Kayıt tuvalinde son kopya duruyor: kaydın ilk karesi o olsun
    if (capTrack && capTrack.requestFrame) { try { capTrack.requestFrame(); } catch (e) { /* */ } }
    /* Kaydedicinin ses izi ~0,1 sn geç açılıyor; dosya hemen çalınca başı kayda
       girmiyordu (ölçüm: 0,07 sn kayıp). Çalma o kadar ileri kurulur. */
    const audioT0 = actx ? actx.currentTime + 0.1 : 0;
    if (fileSrc) { try { fileSrc.start(audioT0); } catch (e) { /* */ } }
    if (useTap) prevApi.nextFrame(tap); else rafPump();

    if (tlJob) {
      try {
        panel.seek(0);
        panel.play();
        job.startedTimeline = true;
      } catch (e) { /* */ }
    }

    const t0 = performance.now();
    const total = Math.max(1, Math.round(seconds * fps));
    // Etiket gerçek kodlamayı söyler: tarayıcı, kodek ve bit hızı
    const label = trUi('Tarayıcı', 'Browser') + ', ' + webCodecName(mime) + ' ' + Math.round(bitrate / 1e6) + ' Mbps';
    emit('exportProgress', { phase: 'start', encoder: 'browser', encoderLabel: label, kind: 'video' });
    let lastFrames = 0;
    let lastAt = t0;
    let rate = 0;
    job.timer = setInterval(() => {
      for (const d of webAudioDests) webMuteCtx(d.context);
      const now = performance.now();
      /* Süre işin ses saatinden (dosya ya da sessiz iz): kayıt kodlayıcısının
         başlama gecikmesi sesin sonunu kesmesin. Çizelge sesi duvar saatinden. */
      const elapsed = Math.max(0, actx && plan.source !== 'timeline' ? actx.currentTime - audioT0 : (now - t0) / 1000);
      job.elapsed = elapsed;
      if (now - lastAt >= 1000) {
        rate = Math.round(((job.frames - lastFrames) * 1000 / (now - lastAt)) * 10) / 10;
        lastFrames = job.frames;
        lastAt = now;
      }
      const done = Math.max(0, Math.min(total, Math.round(elapsed * fps)));
      emit('exportProgress', { phase: 'render', done, total, fps: rate, eta: Math.max(0, Math.ceil(seconds - elapsed)) });
      /* Çizelge duvar saatinden ve çalma kaydedici açıldıktan sonra başlıyor: sonu
         kesilmesin diye kısa bir pay. */
      const endAt = plan.source === 'timeline' ? seconds + 0.15 : seconds;
      if (elapsed >= endAt || job.cancelled) {
        clearInterval(job.timer);
        try { if (rec.state !== 'inactive') rec.stop(); } catch (e) { /* */ }
      }
    }, 100);

    finished.then(() => {
      clearInterval(job.timer);
      if (job.stopPump) job.stopPump();
      if (job.feeder) job.feeder.stop();
      webExportFeeding = false;
      if (job.demoWas && prevApi && prevApi.setDemo) prevApi.setDemo(true);
      try { cap.remove(); } catch (e) { /* */ }
      if (job.fileSrc) { try { job.fileSrc.stop(); } catch (e) { /* */ } }
      if (job.actx) { try { job.actx.close().catch(() => {}); } catch (e) { /* */ } }
      if (job.startedTimeline && panel && typeof panel.pause === 'function') {
        try { panel.pause(); } catch (e) { /* */ }
      }
      webUnmuteAll();
      webReleaseSurface();
      webExportJob = null;
      if (job.cancelled) {
        emit('exportDone', { status: 'cancelled' });
        return;
      }
      const type = mime.indexOf('mp4') >= 0 ? 'video/mp4' : 'video/webm';
      const blob = new Blob(chunks, { type });
      if (!blob.size) {
        emit('exportDone', { status: 'error', message: trUi('Kayıt boş kaldı.', 'The recording is empty.') });
        return;
      }
      let name = String(o.outputPath || 'cayadev-export');
      const ext = type === 'video/mp4' ? 'mp4' : 'webm';
      name = name.replace(/\.[^.]+$/, '') + '.' + ext;
      webDownloadBlob(blob, name.split(/[\\/]/).pop());
      /* Gerçek zamanlı kayıt: önizleme hedef hızda çizemediyse kare atlanmıştır. Beklenen kare
         sayısı (geçen süre × FPS) ile kayda kopyalanan kare sayısı karşılaştırılır; %2'yi
         geçen kayıp söylenir ve kare atlamayan masaüstü dışa aktarımı önerilir. */
      const drop = webExportDrop(job.elapsed || seconds, fps, job.frames);
      const message = drop.warn
        ? trUi('Bilgisayar yetişemedi: ' + drop.dropped + ' kare atlandı (%' + drop.pct + '). Kare atlamayan dışa aktarım masaüstü uygulamasında.',
          'The computer could not keep up: ' + drop.dropped + ' frames were skipped (' + drop.pct + '%). The desktop app exports without skipping frames.')
        : '';
      emit('exportDone', { status: 'done', output: name.split(/[\\/]/).pop(), encoder: 'browser', encoderLabel: label, message, dropped: drop.dropped });
    });
    return { ok: true };
  }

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
  const ADMIN_KEYS = ('sendClubSection audioCableStatus audioCableHelp onAudioCableStatus recordingHeld shaderFileWatch shaderFileUnwatch onShaderFile reportRendererError onRenderGaveUp copyToClipboard getDisplays importMilk pickMilkdropTextures milkdropTextures milkdropTexture pickMilkdropSprites milkdropSprites milkdropSprite milkdropSpriteImage onMdSprite logoLibList logoLibRead logoLibRemove logoLibImport fontLibList fontLibImport fontLibRemove fontLibUsage fontSysList pathForFile onFontsChanged mediaLibList mediaLibRemove mediaLibImport lyricsLibList lyricsLibSnapshot lyricsCacheClear lyricsLibRead lyricsLibRemove lyricsLibUpdate lyricsLibImport onLyricsLib toggleFloating floatingIsOpen floatingSnap floatingSize saveRecording saveSnapshot getOutputDevices diagnoseAudio audioRepairAssess audioRepairRun audioRepairNote audioRepairUndo audioRepairLog getSettings visualizerIsOpen getVisualizerStatus scanLighting getLightingAvailability openrgbStatus openrgbSync openrgbRescan textureStatus textureSync textureSenders textureTest onTextureStatus virtualCameraStatus virtualCameraRetry onVirtualCameraStatus perfWatch onOpenRgbStatus applyLighting getLightingIdentityStatus openDynamicLightingSettings allSections subscribePreview latencySession latencyStreamInfo sendMomentaryFx sendMediaScrub sendTbar sendOutputSafety flashGuardGet flashGuardSet flashGuardTold programSnapshot programMonitor onProgramFrame sendMdLive onNativeAudio openVisualizer closeVisualizer updateConfig patchConfig setUiLanguage exportJson importJson exportJsonMany importJsonMany backupPlan backupExport backupOpen backupRestore onBackupProgress gpuAvailable pickExportAudio pickTimelineAudio timelineAudioPeaks timelineAudioHasAudio timelineVideoStrip mediaReport mediaFindInFolder mediaCollect mediaCollectCancel onMediaCollectProgress mediaProxyStatus mediaProxyAnalyze mediaProxyBuild mediaProxyCancel mediaProxyRemove mediaProxyUsage mediaProxyClear onMediaProxy mediaProxyMap onMediaProxies timelineAudioNow timelineAudioFrame timelineAudioPcm pickExportOutput exportCapabilities exportQueueState exportQueueAdd exportQueueStart exportQueueStop exportQueueRemove exportQueueRetry exportQueueClear onExportQueue pickExportAudioMulti pickExportFolder startExport pickAnalysisOutput startAnalysisExport cancelExport onExportProgress onExportDone listPresets milkdropPresetSource getPowerSource onPowerSource savePreset deletePreset savePresets openPresetsFolder importShaderText onPresets onPresetsDelta presetsHead presetsSince onPresetsProgress pickMilkdropLibrary discoverMilkdropLibraries rescanMilkdropLibrary importMilkdropLibrary onMilkdropLibraryProgress milkdropThumbs onMilkdropThumb modeThumbs onModeThumb streamStatus streamSync streamNewToken streamLanAddress streamOpen onStreamStatus onStreamClients phoneLinkStatus phoneLinkNewCode phoneLinkConfirm phoneLinkForget phoneLinkForgetAll phoneLinkSetLevel phoneLinkDisconnect onPhoneLinkState onPhoneLinkSas onPhoneLinkFile redundancyStatus redundancyTakeover redundancyRelease redundancyRearm redundancyHandback redundancyCtl redundancyMonitor reportRedTempo onRedundancyTempo redundancyRemoveVideos onRedundancyCtl onRedundancyMonitor redundancyRestoreArchive redundancyNewSecret redundancyCompare redundancyPush redundancyUseShow redundancyImportScene redundancyUsePrimaryAsset redundancyPkgRequest redundancyPkgConfirm redundancyPkgCancel preshowCheck preshowReveal onRedundancyStatus bridgeStatus bridgeNewSecret bridgeRelaunch bridgeOpenSeparate onBridgeStatus onBridgeLive onGoto onShowClockFollow artnetStatus artnetSync onArtnetStatus ledNetStatus ledNetSync onLedNetStatus wledDiscover wledInfo oscStatus oscSync sendBeatClock tempoSyncStatus linkSetTempo linkHoldTempo onTempoSync recoveryStatus remotePeersStatus onOscMessage onOscStatus oscOutStatus oscOutSync onOscOutStatus artnetInStatus artnetInSync artnetInResync onArtnetIn onArtnetInStatus reportTempoBeat reportTempoClock updatesState updatesCheck updatesSkip updatesDownload updatesInstall updatesOpen onUpdatesStatus pickVideo timelineAudioTempo scenePackPlan scenePackExport scenePackRestore sessionHistory sessionHistoryGet imageSeqBuild imageSeqCancel onImageSeqProgress screenSources sourcesStatus sourcesAvailable sourcesSenders onSourcesStatus webLayerReload webLayerInteract webLayerClear claimCamRelay releaseCamRelay sendCamFrame sendCamStatus reportVideoDevices onProtectionBlocked onProtectionRecovered onProtectionGaveUp sendShowClock sendLyricsClock onLyricsClock listAudioApps appAudioStatus appAudioMeters onAppAudioLevels requestAppAudioPermission nowPlayingSubscribe nowPlayingStatus nowPlayingCurrent mcpStatus mqttStatus onMqttStatus mcpReportLive onNowPlaying onExternalConfig thumbnailFromOutput onVisualizerStatus onDisplaysChanged onRemoteAction onHotkey hotkeyCapture onMainFault onAudioMeter onAudioSourceStatus onVisualizerMessage onRequestConfirmClose confirmCloseApproved instanceStatus onInstanceStatus resolveSettingsConflict onboardingInfo aboutInfo aboutReveal onOpenAbout').split(' ');
  const VISUALIZER_KEYS = ('reportRendererError requestConfig onConfig onConfigPatch mediaProxyMap onMediaProxies onBeatClock onClubSection onPerfWatch onShowClock onMomentaryFx onMediaScrub onTbar onViewScene requestViewScene onOutputSafety getOutputSafety onSharedClock getSharedClock onLyricsClock onNowPlaying nowPlayingCurrent onNativeAudio sendAudioMeter sendOscHit sendMessage claimCamRelay releaseCamRelay sendCamFrame sendCamStatus screenSources getPresets milkdropPresetSource getPowerSource onPowerSource onPresets onPresetsDelta presetsHead presetsSince milkdropTextures milkdropTexture onMilkdropTexturesChanged logoLibRead onFontsChanged lyricsLibSnapshot lyricsLibRead onLyricsLib floatingClose floatingSnap floatingSize onWindowChrome onExitHint setGeometryLock getGeometryLock onMdFollow onMdSprite milkdropSpriteImage milkdropSprite').split(' ');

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
    getOutputSafety: () => Promise.resolve(null),
    nowPlayingCurrent: () => Promise.resolve(null),
    screenSources: () => Promise.resolve([]),
    lyricsLibSnapshot: () => Promise.resolve([]),
    logoLibRead: (id) => (window.SVWebLibs ? window.SVWebLibs.logoRead(id) : Promise.resolve(null)),
    onNativeAudio: on('nativeAudio'),
    onPresets: on('presets'),
    onPresetsDelta: on('presetsDelta'),
  };

  // ================================================================ PANEL
  /* Hakkında sayfası için tarayıcı adı ve sürümü (yalnız bilgi). */
  function browserName() {
    const ua = navigator.userAgent || '';
    const m = /Edg\/([\d.]+)/.exec(ua) || /OPR\/([\d.]+)/.exec(ua) || /Firefox\/([\d.]+)/.exec(ua)
      || /Chrome\/([\d.]+)/.exec(ua) || /Version\/([\d.]+).*Safari/.exec(ua);
    if (!m) return '';
    const name = /Edg\//.test(m[0]) ? 'Edge' : /OPR\//.test(m[0]) ? 'Opera' : /Firefox/.test(m[0]) ? 'Firefox' : /Chrome/.test(m[0]) ? 'Chrome' : 'Safari';
    return name + ' ' + m[1].split('.')[0];
  }
  /* Derleme eki: build-web.js stillere ve betiklere ?v=<özet> ekler. */
  function webBuildId() {
    const n = document.querySelector('link[href*="?v="], script[src*="?v="]');
    const m = n && /[?&]v=([0-9a-f]+)/.exec(n.getAttribute('href') || n.getAttribute('src') || '');
    return m ? m[1] : '';
  }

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
      // Dışa aktarma sürerken önizleme işin sesinden besleniyor (webExportFeeder)
      if (!webExportFeeding) emit('nativeAudio', frame);
      if (visAlive()) post({ t: 'audio', sr: frame.sampleRate, f: frame.freq, ti: frame.time, l: frame.left, r: frame.right });
      meterTick(frame);
    }
    const audio = window.SVWebAudio ? window.SVWebAudio.create((frame) => {
      if (performance.now() - timelineAt < 250) return;
      if (!webExportFeeding) emit('nativeAudio', frame);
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
      copyToClipboard: async (text) => {
        try {
          if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') return false;
          await navigator.clipboard.writeText(String(text || ''));
          return true;
        } catch (e) { return false; }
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
    /* İlk açılış (src/admin/onboarding.js): bu tarayıcıda daha önce ayar kaydedildiyse ya da eski
       sürümün ses penceresi görüldüyse kullanıcı yeni değil, karşılama kendiliğinden açılmaz. */
    onboardingInfo: () => Promise.resolve({ existing: ONB_EXISTING, automation: false }),
    /* Hakkında sayfası: tarayıcıda dosya yolu yok; yerine bu sitenin tarayıcıdaki depolaması
       (ayarlar, kitaplık, presetler) ve derleme eki gösterilir. */
    aboutInfo: async () => {
      const out = {
        version: /^\d/.test(APP_VERSION) ? APP_VERSION : '', kind: 'web', packaged: true, platform: 'web',
        browserOs, browser: browserName(), paths: [], storage: null, build: webBuildId(),
      };
      try {
        const st = navigator.storage;
        if (st && st.estimate) {
          const e = await st.estimate();
          out.storage = { usage: e.usage || 0, quota: e.quota || 0, persisted: st.persisted ? await st.persisted() : false };
        }
      } catch (e) { /* tarayıcı vermedi */ }
      return out;
    },
    aboutReveal: () => Promise.resolve(false),
    onOpenAbout: () => {},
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
    audioCableStatus: () => Promise.resolve({ supported: false, active: false, state: 'off' }),
    virtualCameraStatus: () => Promise.resolve({ running: false, supported: false, inUse: false, error: null, reason: 'web' }),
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
      exportJsonMany: async (list) => {
        // Tarayıcı art arda indirmeleri düşürebiliyor: araya kısa bekleme
        for (const f of list || []) {
          download(f.name, JSON.stringify(f.data, null, 2));
          await new Promise((r) => setTimeout(r, 250));
        }
        return { ok: true, count: (list || []).length };
      },
      importJsonMany: async () => {
        const files = await pickFiles('.json,application/json', true);
        if (!files.length) return { ok: false, canceled: true };
        const out = [];
        for (const f of files) {
          try { out.push({ name: f.name, ok: true, data: JSON.parse((await f.text()).replace(/^\uFEFF/, '')) }); } catch (e) { out.push({ name: f.name, ok: false, error: e.message }); }
        }
        return { ok: true, files: out };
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
      pickMilkdropLibrary: (kind) => pickMilkdropLibrary(kind),
      importMilkdropLibrary: (token) => importMilkdropLibrary(token),
      logoLibList: () => SVWebLibs.logoList(),
      logoLibImport: () => SVWebLibs.logoImport(),
      logoLibRemove: (id) => SVWebLibs.logoRemove(id),
      fontLibList: () => SVWebLibs.fontList(),
      fontLibImport: () => SVWebLibs.fontImport(),
      fontLibRemove: (id) => SVWebLibs.fontRemove(id),
      mediaLibList: () => SVWebLibs.mediaList(),
      mediaLibImport: () => SVWebLibs.mediaImport(),
      mediaLibRemove: (id) => SVWebLibs.mediaRemove(id),
      pickVideo: () => SVWebLibs.pickVideo(),
      saveRecording: (data, opts) => {
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
        const mp4 = bytes.length > 8 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
        const ext = mp4 ? 'mp4' : 'webm';
        const blob = new Blob([bytes], { type: mp4 ? 'video/mp4' : 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.href = url;
        a.download = 'cayadev-' + stamp + '.' + ext;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        return Promise.resolve({ ok: true, path: a.download });
      },
      pickExportAudio: () => webPickExportAudio(),
      pickExportOutput: (suggested) => Promise.resolve(String(suggested || 'cayadev-export.webm')),
      exportCapabilities: () => Promise.resolve({ web: true, formats: webExportFormats() }),
      /* Dinleyici adı 'on' öneki olmadan yayılıyor; bağlanmazsa ilerleme ve bitiş arayüze ulaşmıyor. */
      onExportProgress: on('exportProgress'),
      onExportDone: on('exportDone'),
      startExport: (opts) => webStartExport(opts),
      cancelExport: () => webCancelExport(),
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
    _exportDrop: webExportDrop,
    // Ürün sayfası, panelin dilinde (masaüstü / Android indirme önerileri buraya gider)
    productUrl: () => PRODUCT_URL + '/' + (/^tr/i.test(String((window.SVI18n && window.SVI18n.locale) || 'tr')) ? 'tr' : 'en'),
  };
})();
