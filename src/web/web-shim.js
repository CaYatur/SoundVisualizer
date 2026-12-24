/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Tarayıcı köprüsü: görselleştiricinin beklediği window.api yüzeyini
   WebSocket üzerinden sağlar.

   visualizer.js ana süreçle yalnızca dört noktadan konuşur — requestConfig,
   onConfig, onNativeAudio, sendAudioMeter (artı Studio için getPresets/
   onPresets). Bu dosya aynı dört yüzeyi WebSocket'e bağladığı için OBS'teki
   sayfa masaüstündeki pencereyle BİREBİR aynı kodu çalıştırır: ikinci bir
   render motoru yok, dolayısıyla iki çıktı asla birbirinden ayrışmaz. */
(function () {
  const params = new URLSearchParams(location.search);
  const token = params.get('token') || '';
  // Sayfa türü yoldan anlaşılır: kumanda sayfasının ikili ses karelerine
  // ihtiyacı yok ve 'overlay' sayılırsa ses yakalamayı boşuna ayakta tutar.
  const kind = params.get('kind') || (location.pathname.indexOf('/remote') === 0 ? 'remote' : 'overlay');
  // ?transparent=0 -> arkaplanı da göster (tam sahne olarak kullanmak için)
  const forceOpaque = params.get('transparent') === '0';
  // ?scene= / ?layers= (#430): bu sayfanın kendi görünümü (shared/stream-view.js)
  const V = window.SVStreamView;
  const view = kind === 'overlay' && V ? V.parse(params) : { scene: '', layers: [] };
  let viewScene = null;
  const fpsOverride = parseInt(params.get('fps') || '', 10);
  const scaleOverride = parseFloat(params.get('scale') || '');

  /* `presets` bütün liste geldiğinde (bağlanınca), `presetsDelta` yalnız
     değişenler geldiğinde (#574), `presetsList` her ikisinde güncel listenin
     tamamıyla (kumanda sayfası listeyi kendisi tutmuyor). */
  const handlers = {
    config: [], audio: [], presets: [], presetsDelta: [], presetsList: [], status: [], nowPlaying: [],
    showClock: [], beatClock: [], clubSection: [], mdFollow: [], mdSprite: [], lyricsLib: [], lyricsClock: [], momentaryFx: [], tbar: [], outputSafety: [], live: [],
  };
  let lyricsLibItems = [];
  let lyricsLibSeen = false;
  let lyricsClockAnchor = null;
  let lyricsClockSeen = false;
  let showClockAnchor = null;
  let safetySeen = null;
  let showClockSeen = false;
  let ws = null;
  let retry = 0;
  let firstConfig = null;
  /* Uygulamanın son ham (dönüşümden önceki) ayarı. Kaydırıcı sürüklenirken
     uygulama yalnız değişen üst düzey anahtarları yolluyor (config-patch);
     yama bu kopyanın üstüne konur, ilk tam ayar gelmeden uygulanmaz. */
  let lastRawConfig = null;
  let firstPresets = null;
  let presetList = [];
  let resolveConfig;
  let resolvePresets;
  const configReady = new Promise((r) => { resolveConfig = r; });
  const presetsReady = new Promise((r) => { resolvePresets = r; });

  const freqBuf = new Uint8Array(1024);
  const timeBuf = new Uint8Array(2048);
  const leftBuf = new Uint8Array(2048);
  const rightBuf = new Uint8Array(2048);

  /* Sayfanın durumu (#565). Sayaçlar HER ZAMAN tutuluyor — ileti başına bir
     artırma; `?debug=1` ile açılan tanı kartı (overlay-diag.js) bunları
     okuyor. Bağlantı, yapılandırma ve ses ayrı ayrı sayılıyor, çünkü boş bir
     yayının sebebi hangisinin eksik olduğudur. */
  const status = {
    kind,
    status: 'connecting',
    attempts: 0,
    connectedAt: 0,
    lastCloseAt: 0,
    app: '',
    version: '',
    configs: 0,
    lastConfigAt: 0,
    audioFrames: 0,
    lastAudioAt: 0,
    sampleRate: 0,
    transparency: forceOpaque ? 'forced-opaque' : params.get('transparent') === '1' ? 'forced-transparent' : 'app',
    appTransparent: false,
    blackout: false,
  };
  window.SVOverlayStatus = status;

  /* YEDEK ADRESLER (#815). İlk uç bu sayfanın kendi sunucusu; ardından
     uygulamanın yazdığı öbür makineler (window.__SV_FALLBACK). Aynı uca üç
     deneme tutmazsa sıradakine geçilir. Yedekteyken 5 sn'de bir ilk uç
     yoklanır; açılınca ona dönülür. Sayfa son karesini ve ayarını korur:
     geçişte boş kalmaz. */
  const proto0 = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const endpoints = [{ ws: `${proto0}//${location.host}/ws`, token }].concat(
    (Array.isArray(window.__SV_FALLBACK) ? window.__SV_FALLBACK : []).filter((f) => f && typeof f.ws === 'string').slice(0, 4)
      .map((f) => ({ ws: f.ws, token: typeof f.token === 'string' ? f.token : '' })));
  let cur = 0;
  let failsHere = 0;
  let probeTimer = null;
  /* Canlılık (#815): sunucu saniyede bir `tick` yollar. Kablo çekilince
     soket kapanmaz (FIN yok) ve sayfa sonsuza dek beklerdi; 1,5 sn hiç
     ileti gelmezse bağlantı ölü sayılır. Bağlanma denemesi de 1,5 sn'de
     kesilir: Windows'ta kapalı bir uca deneme ~2 sn sürüyor. */
  let lastMsgAt = 0;
  let connectTimer = null;
  /* Ölü bağlantıyı bırak: karşı taraf donmuşken close() el sıkışması
     bitmiyor ve onclose saniyelerce gelmiyor (ölçüldü: askıdaki birincilde
     sayfa hiç geçmedi). İşleyiciler sökülür, yeniden deneme hemen. */
  function abandon(sock) {
    if (!sock) return;
    sock.onopen = null; sock.onmessage = null; sock.onerror = null; sock.onclose = null;
    try { sock.close(); } catch { /* */ }
    if (ws === sock) ws = null;
    status.lastCloseAt = Date.now();
    setStatus('closed');
    scheduleRetry();
  }
  // Test ortamlarında (vm) zamanlayıcı yok: bekçi yalnız tarayıcıda
  if (typeof setInterval === 'function') setInterval(() => {
    if (ws && ws.readyState === 1 && lastMsgAt && Date.now() - lastMsgAt > 1500) {
      lastMsgAt = 0;
      // 1,5 sn sessiz uç ölü: yeniden denemeden sıradaki uca (ölçüldü: 5 sn → ~2,5 sn)
      if (endpoints.length > 1) failsHere = 1;
      abandon(ws);
    }
  }, 250);
  function urlFor(i) {
    const e = endpoints[i] || endpoints[0];
    const q = new URLSearchParams({ kind });
    if (e.token) q.set('token', e.token);
    if (view.scene) q.set('scene', view.scene);
    return `${e.ws}?${q.toString()}`;
  }
  function wsUrl() { return urlFor(cur); }
  function probeHome() {
    if (probeTimer || endpoints.length < 2) return;
    probeTimer = setInterval(() => {
      if (cur === 0) { clearInterval(probeTimer); probeTimer = null; return; }
      let p;
      try { p = new WebSocket(urlFor(0)); } catch { return; }
      p.onopen = () => {
        try { p.close(); } catch { /* */ }
        cur = 0;
        failsHere = 0;
        status.endpoint = 0;
        // Yedekteki bağlantı kapanır; onclose hemen ilk uca bağlanır
        abandon(ws);
      };
      p.onerror = () => { try { p.close(); } catch { /* */ } };
    }, 5000);
  }

  /* Saydamlık yayın katmanında uygulama penceresiyle AYNI ayardır
     (`background.transparent` ve katmanlardaki karşılığı). Eski yol
     `stream.transparent` açıkken arkaplan türünü 'transparent' yapıp
     efektleri düşürüyor, yazıyı parlaklık-alfaya sokuyordu — pencere
     kapalı olsa bile OBS her zaman şeffaf çiziyordu.
     URL `?transparent=0` opak, `?transparent=1` şeffaf zorlar (kaynak
     bazında kaçış). Karartma sürerken şeffaflık yok. */
  function transform(cfg) {
    if (!cfg) return cfg;
    // Kumanda sayfası GERÇEK yapılandırmayı görmeli: saydamlık ve kare hızı
    // dönüşümleri yalnızca yayın katmanı içindir. Aksi halde telefonda
    // arkaplan türü 'transparent' görünür ve hiçbir sahne eşleşmez.
    if (kind !== 'overlay') return cfg;
    if (viewScene || view.layers.length) {
      cfg = V.apply(cfg, view, viewScene, { keys: window.SVSchema.SCENE_KEYS, defaults: window.SV.defaultConfig(), merge: window.SV.deepMerge, clone: window.SV.clone });
    }
    const c = JSON.parse(JSON.stringify(cfg));
    if (c.isBlackout) {
      /* karartma: şeffaflığa dokunma, siyah kalsın */
    } else if (forceOpaque) {
      c.background = Object.assign({}, c.background, { transparent: false });
      if (Array.isArray(c.layers)) {
        for (let i = 0; i < c.layers.length; i++) {
          const l = c.layers[i];
          if (l && l.settings && l.settings.background) {
            l.settings.background = Object.assign({}, l.settings.background, { transparent: false });
          }
        }
      }
    } else if (params.get('transparent') === '1') {
      c.background = Object.assign({}, c.background, { transparent: true });
    }
    c.power = Object.assign({}, c.power, {
      hideCursor: true,
      alwaysOnTop: false,
      pauseOnSilence: false,
      fpsCap: isFinite(fpsOverride) ? fpsOverride : (c.stream && c.stream.overlayFps) || 60,
      renderScale: isFinite(scaleOverride)
        ? Math.max(0.4, Math.min(1, scaleOverride))
        : Math.max(0.4, Math.min(1, (c.stream && c.stream.quality) || 1)),
    });
    // Tarayıcıda yerel dosya yolu okunamaz; video sunucudan akar.
    if (c.media && c.media.enabled && c.media.source === 'file') {
      c.media = Object.assign({}, c.media, { file: '/media-file' + (token ? '?token=' + encodeURIComponent(token) : '') });
    }
    return c;
  }

  function connect() {
    /* Yeniden denemeler durumu "bağlanıyor"a ÇEKMİYOR: sayfadaki "bağlantı
       yok" uyarısı (`data-sv-status`) her denemede bir an kaybolup gelirdi.
       Kart son bilinen durumu deneme sayısıyla birlikte gösteriyor. */
    status.attempts++;
    try { ws = new WebSocket(wsUrl()); } catch { scheduleRetry(); return; }
    ws.binaryType = 'arraybuffer';
    const me = ws;
    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = setTimeout(() => { if (me.readyState === 0) abandon(me); }, 1500);

    ws.onopen = () => {
      retry = 0;
      failsHere = 0;
      lastMsgAt = Date.now();
      if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
      status.connectedAt = Date.now();
      status.endpoint = cur;
      setStatus('connected');
      if (cur !== 0) probeHome();
    };

    ws.onmessage = (ev) => {
      lastMsgAt = Date.now();
      if (typeof ev.data !== 'string') { onAudio(ev.data); return; }
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (typeof msg.serverNow === 'number' && isFinite(msg.serverNow)) {
        window.SVServerNow = { offset: msg.serverNow - Date.now() };
      }
      if (msg.type === 'hello') {
        status.app = String(msg.app || '');
        status.version = String(msg.version || '');
        /* Takip kararı sunucunun işletim sistemine bakar. OBS'nin kendi
           platformu değil: söz ve saat uygulama makinesinden gelir. */
        const os = String(msg.platform || '');
        if (os) {
          window.SV_PLATFORM = {
            os: os,
            isWindows: os === 'win32',
            isMac: os === 'darwin',
            isLinux: os === 'linux',
          };
        }
      } else if (msg.type === 'view-scene') {
        // Bulunamayan ya da silinen sahne: sayfa canlı görüntüye döner
        viewScene = msg.scene && msg.scene.data ? msg.scene : null;
        status.viewScene = view.scene ? (viewScene ? String(viewScene.name || viewScene.id) : '?') : '';
        if (lastRawConfig && firstConfig) {
          const again = transform(lastRawConfig);
          handlers.config.forEach((h) => h(again));
        }
      } else if (msg.type === 'config' || msg.type === 'config-patch') {
        let raw;
        if (msg.type === 'config') raw = msg.config || {};
        else if (lastRawConfig && msg.patch && typeof msg.patch === 'object') raw = Object.assign({}, lastRawConfig, msg.patch);
        else return;
        lastRawConfig = raw;
        status.configs++;
        status.lastConfigAt = Date.now();
        /* Dönüşümden ÖNCEKİ ayar: kart uygulamanın anahtarını gösteriyor,
           URL'nin zorladığını ayrıca yazıyor. */
        status.appTransparent = !!(raw.background && raw.background.transparent);
        status.blackout = !!raw.isBlackout;
        const c = transform(raw);
        if (!firstConfig) { firstConfig = c; resolveConfig(c); }
        handlers.config.forEach((h) => h(c));
      } else if (msg.type === 'presets') {
        const list = msg.presets || [];
        presetList = list.slice();
        if (!firstPresets) { firstPresets = list; resolvePresets(list); }
        handlers.presets.forEach((h) => h(list));
        handlers.presetsList.forEach((h) => h(presetList));
      } else if (msg.type === 'presets-delta') {
        /* Değişiklik yayını (#574): köprü güncel listeyi kendisi de tutuyor,
           kumanda bütün listeyi alsın; görselleştirici değişiklikle yetiniyor. */
        const d = msg.delta || {};
        const up = Array.isArray(d.upsert) ? d.upsert.filter((p) => p && p.id) : [];
        const drop = new Set((Array.isArray(d.remove) ? d.remove : []).map(String).concat(up.map((p) => String(p.id))));
        presetList = presetList.filter((p) => !drop.has(String(p && p.id))).concat(up);
        handlers.presetsDelta.forEach((h) => h(d));
        handlers.presetsList.forEach((h) => h(presetList));
      } else if (msg.type === 'now-playing') {
        if (window.SVNowLive) window.SVNowLive.state = msg.state;
        else window.SVNowLive = { state: msg.state };
        handlers.nowPlaying.forEach((h) => h(msg.state));
      } else if (msg.type === 'lyrics-lib') {
        lyricsLibItems = Array.isArray(msg.items) ? msg.items : [];
        lyricsLibSeen = true;
        window.SVLyricsLib = window.SVLyricsLib || { items: [], sig: '' };
        window.SVLyricsLib.items = lyricsLibItems;
        handlers.lyricsLib.forEach((h) => h(lyricsLibItems));
      } else if (msg.type === 'lyrics-clock') {
        lyricsClockAnchor = msg.anchor || null;
        lyricsClockSeen = true;
        window.SVLyricsRun = window.SVLyricsRun || { anchor: null };
        window.SVLyricsRun.anchor = lyricsClockAnchor;
        handlers.lyricsClock.forEach((h) => h(lyricsClockAnchor));
      } else if (msg.type === 'momentary-fx') {
        handlers.momentaryFx.forEach((h) => h(msg.list));
      } else if (msg.type === 'tbar') {
        handlers.tbar.forEach((h) => h(msg.m));
      } else if (msg.type === 'output-safety') {
        // Çıkış dondurma (#1168): OBS kaplaması da son karede kalır
        safetySeen = msg.m;
        handlers.outputSafety.forEach((h) => h(msg.m));
      } else if (msg.type === 'show-clock') {
        /* Çıpa uygulamanın Date.now'uyla damgalı; sayfa kendi saatiyle
           hesaplıyor. Başka makinedeki OBS için damga bu saate çevrilir. */
        let anchor = msg.anchor && typeof msg.anchor === 'object' ? Object.assign({}, msg.anchor) : null;
        const box = window.SVServerNow;
        if (anchor && isFinite(anchor.epoch) && box && isFinite(box.offset)) anchor.epoch -= box.offset;
        showClockAnchor = anchor;
        showClockSeen = true;
        handlers.showClock.forEach((h) => h(anchor));
      } else if (msg.type === 'beat-clock') {
        // Ortak vuruş saati: damga uygulamanın saatinde, show-clock gibi bu sayfanınkine çevrilir
        const box = window.SVServerNow;
        const w = msg.clock && typeof msg.clock === 'object' ? Object.assign({}, msg.clock) : null;
        if (w && box && isFinite(box.offset)) w.beatAt -= box.offset;
        handlers.beatClock.forEach((h) => h(w));
      } else if (msg.type === 'club-section') {
        const off = window.SVServerNow && isFinite(window.SVServerNow.offset) ? window.SVServerNow.offset : 0;
        const m = msg.m && typeof msg.m === 'object' ? Object.assign({}, msg.m, { at: msg.m.at - off, beatAt: msg.m.beatAt ? msg.m.beatAt - off : 0 }) : null;
        handlers.clubSection.forEach((h) => h(m));
      } else if (msg.type === 'md-follow') {
        // Liderin MilkDrop seçimi (#585): web çıkışı hep izleyici
        handlers.mdFollow.forEach((h) => h(msg.follow || null));
      } else if (msg.type === 'md-sprite') {
        // MilkDrop sprite komutu (#577): her ekranla aynı sırayla
        handlers.mdSprite.forEach((h) => h(msg.cmd || null));
      } else if (msg.type === 'cam-frame') {
        if (typeof window.SVCamFrame === 'function') window.SVCamFrame(String(msg.key || ''), String(msg.data || ''));
      } else if (msg.type === 'cam-status') {
        if (typeof window.SVCamStatus === 'function') window.SVCamStatus(String(msg.key || ''), msg.error || '', !!msg.ready);
      } else if (msg.type === 'live') {
        // Kumandanın canlı özeti: seviye, tempo, çizelge, karartma
        handlers.live.forEach((h) => h(msg.state || {}));
      } else if (msg.type === 'status') {
        handlers.status.forEach((h) => h(msg));
      }
    };

    ws.onerror = () => setStatus('error');
    ws.onclose = () => {
      status.lastCloseAt = Date.now();
      setStatus('closed');
      scheduleRetry();
    };
  }

  function scheduleRetry() {
    /* Aynı uca iki deneme (çalışan bir uç düştüyse ilki 250 ms sonra):
       tutmazsa sıradaki uç, hemen. Ölçüldü: üç denemeyle geçiş ~5 sn. */
    if (endpoints.length > 1 && ++failsHere >= 2) {
      failsHere = 0;
      cur = (cur + 1) % endpoints.length;
      status.endpoint = cur;
      retry = 0;
      setTimeout(connect, 100);
      return;
    }
    retry = Math.min(retry + 1, 10);
    setTimeout(connect, cur === 0 && !status.connectedAt ? Math.min(5000, 250 * retry) : Math.min(1000, 250 * retry));
  }

  function onAudio(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12) return;
    const dv = new DataView(buffer);
    const sampleRate = dv.getUint32(0, true);
    const fLen = dv.getUint32(4, true);
    const tLen = dv.getUint32(8, true);
    if (12 + fLen + tLen > buffer.byteLength) return;
    // Boyutlar motorun beklediğinden farklı gelirse kırp/doldur: sürüm
    // farkında sessizce bozulmak yerine çalışmaya devam etsin.
    const f = new Uint8Array(buffer, 12, fLen);
    const t = new Uint8Array(buffer, 12 + fLen, tLen);
    freqBuf.fill(0);
    timeBuf.fill(128);
    freqBuf.set(f.subarray(0, Math.min(f.length, freqBuf.length)));
    timeBuf.set(t.subarray(0, Math.min(t.length, timeBuf.length)));
    const frame = { freq: freqBuf, time: timeBuf, sampleRate };
    /* Sol ve sağ kanal (#566): sunucu onları mono dizinin ardına, aynı
       uzunlukta ekliyor. İleti taşımıyorsa kare mono kalıyor ve ses motoru
       iki kanalı mono diziden kuruyor. */
    if (12 + fLen + 3 * tLen <= buffer.byteLength) {
      const l = new Uint8Array(buffer, 12 + fLen + tLen, tLen);
      const r = new Uint8Array(buffer, 12 + fLen + 2 * tLen, tLen);
      leftBuf.fill(128);
      rightBuf.fill(128);
      leftBuf.set(l.subarray(0, Math.min(l.length, leftBuf.length)));
      rightBuf.set(r.subarray(0, Math.min(r.length, rightBuf.length)));
      frame.left = leftBuf;
      frame.right = rightBuf;
    }
    status.audioFrames++;
    status.lastAudioAt = Date.now();
    status.sampleRate = sampleRate;
    handlers.audio.forEach((h) => h(frame));
  }

  function setStatus(s) {
    status.status = s;
    document.documentElement.setAttribute('data-sv-status', s);
  }

  function send(obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  window.api = {
    requestConfig: () => configReady,
    onConfig: (cb) => handlers.config.push(cb),
    onNativeAudio: (cb) => handlers.audio.push(cb),
    getPresets: () => presetsReady,
    onPresets: (cb) => handlers.presets.push(cb),
    onPresetsDelta: (cb) => handlers.presetsDelta.push(cb),
    onNowPlaying: (cb) => handlers.nowPlaying.push(cb),
    onMomentaryFx: (cb) => handlers.momentaryFx.push(cb),
    onTbar: (cb) => handlers.tbar.push(cb),
    // Bağlanınca gelen durum dinleyiciden önce olabilir: son örnek yeniden verilir
    onOutputSafety: (cb) => { handlers.outputSafety.push(cb); if (safetySeen) cb(safetySeen); },
    onBeatClock: (cb) => handlers.beatClock.push(cb),
    onClubSection: (cb) => handlers.clubSection.push(cb),
    // Zaman çizelgesi çıpası da dinleyiciden önce gelebilir: son örnek yeniden verilir
    onShowClock: (cb) => {
      handlers.showClock.push(cb);
      if (showClockSeen && typeof cb === 'function') cb(showClockAnchor);
    },
    /* Kütüphane ve söz saati, dinleyici kurulmadan önce gelebilir.
       Son örnek abone olunca yeniden verilir. */
    onLyricsLib: (cb) => {
      handlers.lyricsLib.push(cb);
      if (lyricsLibSeen && typeof cb === 'function') cb(lyricsLibItems);
    },
    onLyricsClock: (cb) => {
      handlers.lyricsClock.push(cb);
      if (lyricsClockSeen && typeof cb === 'function') cb(lyricsClockAnchor);
    },
    onMdFollow: (cb) => handlers.mdFollow.push(cb),
    onMdSprite: (cb) => handlers.mdSprite.push(cb),
    sendAudioMeter: () => {}, // tarayıcı tarafında ışık senkronu yok
    sendMessage: () => {},
    /* MilkDrop dokuları (#586): yayın sunucusundan. Tek doku bir URL olarak
       dönüyor ve motor onu doğrudan görsel kaynağı yapıyor — base64'e
       çevirip geri açmaya gerek yok; aynı köken, yani tuval kirlenmiyor.
       Jeton, medya dosyasında olduğu gibi adrese AÇIKÇA ekleniyor: çereze
       ya da Referer'e güvenilmiyor. */
    milkdropTextures: () => fetch('/milkdrop/textures' + (token ? '?token=' + encodeURIComponent(token) : ''), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { names: [] }))
      .catch(() => ({ names: [] })),
    milkdropTexture: (name, sub) => Promise.resolve({
      name,
      url: '/milkdrop/texture?name=' + encodeURIComponent(String(name || ''))
        + (sub === 'sprites' ? '&sub=sprites' : '')
        + (token ? '&token=' + encodeURIComponent(token) : ''),
    }),
    /* Sprite resmi (#577): yol değil, ana sürecin verdiği kimlik. */
    milkdropSpriteImage: (key) => Promise.resolve({
      key,
      url: '/milkdrop/sprite?key=' + encodeURIComponent(String(key || ''))
        + (token ? '&token=' + encodeURIComponent(token) : ''),
    }),
    /* MilkDrop preset kaynağı (#574): liste kaynaksız geliyor; motor çizeceği
       presetin kaynağını kimliğiyle istiyor. Dönüş: kaynak ya da null. */
    milkdropPresetSource: (id) => fetch('/milkdrop/preset?id=' + encodeURIComponent(String(id || ''))
      + (token ? '&token=' + encodeURIComponent(token) : ''), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && typeof j.source === 'string' ? j.source : null))
      .catch(() => null),
  };

  // Uzaktan kumanda sayfasının kullandığı ek yüzey
  window.SVRemote = {
    send,
    onConfig: (cb) => handlers.config.push(cb),
    // Güncel listenin tamamı: bağlanınca ve her değişiklikte (#574)
    onPresets: (cb) => handlers.presetsList.push(cb),
    onStatus: (cb) => handlers.status.push(cb),
    onNowPlaying: (cb) => handlers.nowPlaying.push(cb),
    onLive: (cb) => handlers.live.push(cb),
    ready: configReady,
    presetsReady,
    raw: () => firstConfig,
  };

  connect();
})();
