/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ANDROID SUNUCUSU: motorun beklediği window.api yüzeyi (#1054).

   Masaüstünde bu yüzeyi önyükleme betiği (preload-visualizer.js), tarayıcıda
   web-shim.js sağlıyor. Android'de Kotlin kabuğu bu dosyayı sayfanın kendi
   betiklerinden ÖNCE çalıştırıyor; böylece masaüstündeki görselleştirici
   sayfası değişmeden açılıyor.

   Sözleşme docs/android/HOST.md'de: preload-visualizer.js'teki her yöntem
   burada TANIMLI. Android'de anlamı olmayanlar boş değer döndürür ya da hiç
   tetiklenmez; motor Android yüzünden `typeof` denetimi yapmak zorunda kalmaz.

   Yapılandırma uygulamanın profil klasöründen okunur ve oraya yazılır
   (src/mobile/profile-store.js, masaüstüyle aynı dosya düzeni). Uygulama
   kaynağı yokken ses demo sinyalinden (src/shared/demo-audio.js) kare
   biçiminde üretiliyor. Ölçüm araçları `window.__svHost` üzerinden yapılandırma
   gönderebiliyor (yalnız geliştirme sürümünde). */
(function () {
  if (typeof window === 'undefined' || window.api) return;
  const env = window.__SV_ANDROID || { debug: false, page: '' };

  // ---- Masaüstü kare biçimi (src/main/audio-frame.js) ----
  const FFT_SIZE = 2048;
  const BINS = FFT_SIZE / 2;

  function listeners() {
    const list = [];
    return {
      add(cb) { if (typeof cb === 'function') list.push(cb); },
      emit(v) {
        for (let i = 0; i < list.length; i++) {
          try { list[i](v); } catch (e) { console.error('[android-host]', e); }
        }
      },
      get size() { return list.length; },
    };
  }
  /* Çalan parça dinleyicisi son örneği saklar. Görüntü sayfası dinlemeye
     geç kalınca ilk parça düşüyordu; PC'ye giden kopya duruyordu. */
  function memory() {
    const base = listeners();
    let seen = false;
    let value;
    return {
      add(cb) {
        if (typeof cb !== 'function') return;
        base.add(cb);
        if (seen) {
          try { cb(value); } catch (e) { console.error('[android-host]', e); }
        }
      },
      emit(v) { seen = true; value = v; base.emit(v); },
      get size() { return base.size; },
    };
  }

  const ev = {
    link: listeners(), linkEvent: listeners(), target: listeners(), pcShot: listeners(), pcUpload: listeners(), pcDownload: listeners(), pcExport: listeners(), pcLive: listeners(), pcMeter: listeners(), pcError: listeners(), pcUpdates: listeners(), update: listeners(),
    config: listeners(), configPatch: listeners(), audio: listeners(), presets: listeners(),
    presetsDelta: listeners(), powerSource: listeners(), nowPlaying: memory(), windowChrome: listeners(),
    showClock: listeners(), momentaryFx: listeners(), lyricsClock: listeners(), lyricsLib: listeners(), mdSprite: listeners(),
    texturesChanged: listeners(), mediaScrub: listeners(), exitHint: listeners(), tbar: listeners(),
    silence: listeners(), audioStatus: listeners(), memory: listeners(), player: listeners(),
    insets: listeners(), back: listeners(), chrome: listeners(), meter: listeners(), lowPower: listeners(), thermal: listeners(), inbox: listeners(), output: listeners(), outputShot: listeners(), recordDone: listeners(), midiBt: listeners(), midiPorts: listeners(), midiIn: listeners(),
  };

  /* İKİNCİ EKRAN (OutputHub.kt). Aynı motor, ikinci bir sayfada (`env.output`): ayar dosyası,
     çalar ve bağlantı bu sayfada; o sayfa motora giden her şeyi buradan alır. Olaylar tek
     yerden, dinleyicilere dağıtılırken aktarılır. Çıkış açıkken bu sayfa sahneyi çizmez:
     motora boş katman listesi gider (kayıtlı ayar ve arayüz aynı kalır). */
  const IS_OUT = !!(window.__SV_ANDROID && window.__SV_ANDROID.output);
  const RELAY = ['config', 'configPatch', 'presets', 'presetsDelta', 'nowPlaying', 'showClock', 'momentaryFx', 'lyricsClock', 'lyricsLib', 'mdSprite', 'texturesChanged', 'mediaScrub', 'tbar'];
  const KEEP = ['nowPlaying', 'showClock', 'momentaryFx', 'lyricsClock', 'lyricsLib']; // geç açılan çıkışa son hâli
  const output = { open: false, display: null, displays: [], rec: null };
  // Canlı kaydın sayfası: sanal ekranın boyu seçilen boydur, kare hızı da seçilen hız
  const REC_FPS = IS_OUT && typeof location !== 'undefined' ? Number((/[?&]svRec=(\d+)/.exec(location.search) || [])[1]) || 0 : 0;
  /* Ekran koruyucu ('dream') ya da duvar kâğıdı ('wall'): ayar dosyadan, yazma yok (solo.js) */
  const SOLO = IS_OUT && window.SVSolo && typeof location !== 'undefined' ? (/[?&]svSolo=(dream|wall)/.exec(location.search) || [])[1] || '' : '';
  const outLast = {};
  let outMd = '';
  const outPresets = new Map(); // sayfa açıkken gelen presetler (PC'ninkiler diskte yok)
  function idle(c) {
    if (!output.open || !c || typeof c !== 'object') return c;
    const o = Object.assign({}, c);
    if (Array.isArray(c.layers)) o.layers = [];
    if (Array.isArray(c.postfx)) o.postfx = [];
    if (c.timeline && typeof c.timeline === 'object') o.timeline = Object.assign({}, c.timeline, { enabled: false });
    // Geçiş, bırakılan sahnenin WebGL bağlamlarını bir süre daha tutardı
    if (c.transition && typeof c.transition === 'object') o.transition = Object.assign({}, c.transition, { enabled: false });
    return o;
  }
  /* Güç ayarı ham gider: çıkış kendi ekranına göre ölçekler, telefondaki açık sayfanın düşük
     kare sınırını almaz. */
  function relay(k, v) {
    if (!output.open) return;
    if ((k === 'config' || k === 'configPatch') && v && v.power && config && config.power) v = Object.assign({}, v, { power: config.power });
    // Metin olarak: uygulama büyük ayarı çözüp yeniden kurmasın, olduğu gibi geçirsin
    request('outputRelay', { k, s: JSON.stringify(v === undefined ? null : v) }).catch(() => {});
  }
  if (IS_OUT) {
    // Son hâl, motor dinlemeye başlamadan gelebilir: saklanır
    for (const k of KEEP) ev[k] = memory();
  } else {
    for (const k of RELAY) {
      const emit = ev[k].emit;
      const cfgKey = k === 'config' || k === 'configPatch';
      ev[k].emit = (v) => {
        if (KEEP.indexOf(k) >= 0) outLast[k] = v;
        if (k === 'presetsDelta' && v) {
          for (const id of v.remove || []) outPresets.delete(String(id));
          for (const p of v.upsert || []) outPresets.set(String(p.id), p);
        }
        relay(k, v);
        emit(cfgKey ? idle(v) : v);
      };
    }
  }
  function onOutputState(v) {
    const was = output.open;
    Object.assign(output, { open: !!(v && v.open), display: v ? v.display : null, displays: (v && v.displays) || [], rec: (v && v.rec) || null });
    if (was !== output.open && config) ev.config.emit(engineOf(viewCfg()));
    if (!output.open) { outMd = ''; ev.outputShot.emit(null); }
    ev.output.emit(output);
  }
  function outputSnapshot() {
    if (!output.open || !config) return; // ayar yüklenince requestConfig gönderir
    relay('hold', timelineHold);
    relay('config', engineOf(viewCfg()));
    if (touchView) relay('touch', { v: touchView });
    if (outPresets.size) relay('presetsDelta', { upsert: Array.from(outPresets.values()), remove: [], gen: Date.now() });
    for (const k of KEEP) if (k in outLast) relay(k, outLast[k]);
  }
  /* Çizelgenin kendi sesi bu sayfada üretiliyor (uygulamadan gelen ses oraya zaten gidiyor) */
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode.apply(null, u8.subarray(i, i + 4096)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function relayFrame(f) {
    if (!output.open || !timelineHold) return;
    relay('audio', { freq: b64(f.freq), time: b64(f.time), left: b64(f.left), right: b64(f.right), sampleRate: f.sampleRate });
  }
  /* Kayıt sahne ilk kez çizilince başlar. Katmanlar kurulduktan sonra birkaç kare beklenir. */
  function whenDrawn(want) {
    const t = Date.now();
    let n = 0;
    const step = () => {
      const st = window.SVStage && window.SVStage.stack ? window.SVStage.stack() : null;
      if (st && st.entries.length >= want) n++;
      if (n < 12 && Date.now() - t < 8000) { requestAnimationFrame(step); return; }
      request('outputDrawn').catch(() => {});
    };
    requestAnimationFrame(step);
  }
  let soloBox = null;
  function soloLoad() {
    return profile.load().then((c) => {
      const o = window.SVSolo.options(c, SOLO);
      const S = window.SVSchema;
      const view = window.SVSolo.view(c, SOLO, (S && S.SCENE_KEYS) || [], window.SV && window.SV.defaultConfig ? window.SV.defaultConfig() : {});
      request('soloReady', { sound: o.sound !== false, dim: o.dim === true }).catch(() => {});
      if (soloBox) soloBox.stop();
      soloBox = SOLO === 'dream' ? window.SVSolo.overlay(o, ((view && view.layers) || []).some((l) => l && l.kind === 'nowplaying' && l.enabled !== false)) : null;
      if (soloBox) soloBox.song(nowPlaying);
      return engineView(view);
    });
  }
  if (SOLO === 'dream') ev.nowPlaying.add((np) => { if (soloBox) soloBox.song(np); });
  /* Sahnede dokunma (scene-touch.js): parmaklar sahnenin çizildiği sayfaya gider; TV ya da canlı
     kayıt açıkken oraya, değilken bu sayfaya. */
  let touchBox = null;
  let touchView = null;
  function touchTake(m) {
    if (!touchBox) {
      if (!window.SVSceneTouch) return;
      touchBox = window.SVSceneTouch.layer(window.document, { colors: () => (config && config.background && config.background.gradient && config.background.gradient.colors) || [] });
      ev.audio.add((f) => { if (f && f.time) touchBox.feed(f.time); });
    }
    touchBox.take(m);
  }
  let outFirst = null;
  const outConfig = IS_OUT ? new Promise((r) => { outFirst = r; }) : null;
  function onRelay(m) {
    if (!m || !m.k) return;
    const v = JSON.parse(m.s);
    if (m.k === 'hold') {
      timelineHold = !!v;
      state.source = v ? 'timeline' : 'demo';
    } else if (m.k === 'touch') {
      touchTake(v);
    } else if (m.k === 'config') {
      config = v;
      const c = engineView(v);
      if (outFirst) {
        outFirst(c);
        outFirst = null;
        if (REC_FPS) whenDrawn(Math.min(1, (c.layers || []).filter((l) => l && l.enabled !== false).length));
      } else ev.config.emit(c);
    } else if (m.k === 'configPatch') {
      if (!config) return;
      config = Object.assign({}, config, v);
      ev.configPatch.emit(engineView(v));
    } else if (m.k === 'audio') {
      lastNativeAt = now();
      ev.audio.emit({ freq: unb64(v.freq), time: unb64(v.time), left: unb64(v.left), right: unb64(v.right), sampleRate: v.sampleRate });
    } else if (RELAY.indexOf(m.k) >= 0) {
      if (m.k === 'nowPlaying') nowPlaying = v;
      ev[m.k].emit(v);
    }
  }

  let config = null;
  let geometryLock = false;
  let onBattery = false;

  // ---- Kanal (docs/android/MESSAGES.md) ----
  const native = typeof window.SVNative === 'object' && window.SVNative ? window.SVNative : null;
  const state = { hello: null, textIn: 0, binaryIn: 0, badBinary: 0, audioFrames: 0, nativeFrames: 0, source: 'demo', audioStatus: null, flushEvents: 0, silent: false, silenceEvents: 0, memoryPressure: null };

  /* Uygulamadan gelen ses (src/mobile/audio-input.js): kare masaüstündekiyle
     aynı halka ve tayfla kurulur. Son gerçek kareden bu kadar süre sonra demo
     sinyale dönülür (masaüstü önizlemesinin REAL_FRAME_TIMEOUT değeri). */
  const REAL_FRAME_TIMEOUT = 700;
  let lastNativeAt = 0;
  let lastFrame = null;
  const M = window.SVMessages || null;
  /* Yakalama sürerken ~3 sn dijital sessizlik: çalan uygulama sesini paylaşmıyor
     olabilir (src/mobile/silence.js). Düzenleyici çıkış karışımı ya da mikrofon önerir. */
  const silence = window.SVSilence ? window.SVSilence.create() : null;
  const input = window.SVAudioInput ? window.SVAudioInput.create((frame) => {
    lastNativeAt = now();
    lastFrame = frame;
    state.nativeFrames++;
    state.audioFrames++;
    ev.audio.emit(frame);
    relayFrame(frame);
    const s = silence && silence.push(frame, now());
    if (s) {
      state.silent = s === 'silent';
      if (state.silent) state.silenceEvents++;
      ev.silence.emit({ silent: state.silent, source: state.audioStatus && state.audioStatus.source });
    }
  }) : null;
  function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  /* PC'den gelen PCM görüntüyü sürer ama yerel yakalama durumu "demo" kalıyordu. */
  let pcAudioUntil = 0;
  let pcAudioTimer = 0;
  function notePcPcm() {
    const fresh = pcAudioUntil > now();
    pcAudioUntil = now() + REAL_FRAME_TIMEOUT;
    /* Demo saati `state.source === 'demo'` iken de kare basıyor. PC sesi
       gelirken kaynak adı değişmezse demo, gerçek karelerin üstüne biner. */
    state.source = 'pc';
    if (!fresh) ev.audioStatus.emit({ source: 'pc', state: 'running' });
    clearTimeout(pcAudioTimer);
    pcAudioTimer = setTimeout(() => {
      if (pcAudioUntil > now()) return;
      if (state.source === 'pc') state.source = 'demo';
      ev.audioStatus.emit(state.audioStatus || { source: '', state: 'stopped' });
    }, REAL_FRAME_TIMEOUT + 40);
  }
  function pcAudioLive() { return pcAudioUntil > now(); }

  function onBinary(buf) {
    const h = M && M.readHeader(buf);
    if (!h || !input) { state.badBinary++; return; }
    if (IS_OUT && timelineHold) return; // çizelgenin sesi telefonun sayfasından gelir
    if (h.type === M.TYPE_PCM) {
      const m = M.readPcm(buf);
      /* Çizelge sesi seçiliyken, ya da hedef bu telefonken PC paketi görüntünün üstüne binmez.
         PC sesi yalnız hedef PC iken (akıcı önizleme) ya da kullanıcı açınca gelir. */
      if (m && m.source === 'pc' && (timelineHold || !followPcAudio())) return;
      if (m) { input.pushPcm(m); if (m.source === 'pc') notePcPcm(); } else state.badBinary++;
    } else if (h.type === M.TYPE_WAVE) {
      const m = M.readWave(buf);
      if (m) input.pushWave(m); else state.badBinary++;
    }
  }
  let nextId = 1;
  const pending = new Map();

  function send(obj) {
    if (!native) return false;
    try { native.postMessage(JSON.stringify(obj)); return true; } catch { return false; }
  }

  function request(op, args) {
    if (!native) return Promise.reject(new Error('native-missing'));
    const id = nextId++;
    const p = new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      send({ t: 'req', id, op, a: args || {} });
    });
    return p.catch((e) => {
      // Dosya seçicisi olmayan televizyon: hangi sayfadan istenirse istensin nedeni söylenir
      const m = /^no-(picker|capture)/.exec(String((e && e.message) || ''));
      if (m && window.SVShell) window.SVShell.toast(m[1] === 'picker' ? 'Bu cihazda dosya seçici yok.' : 'Bu cihaz sistem sesini vermiyor. Mikrofonu deneyin.');
      throw e;
    });
  }

  if (native) {
    native.onmessage = (e) => {
      const d = e && e.data;
      if (typeof d === 'string') {
        state.textIn++;
        let m;
        try { m = JSON.parse(d); } catch { return; }
        if (m.t === 'hello') state.hello = m;
        else if (m.t === 'res' && pending.has(m.id)) {
          const p = pending.get(m.id);
          pending.delete(m.id);
          if (m.ok) p.resolve(m.v); else p.reject(new Error(m.err || 'error'));
        } else if (m.t === 'evt') onEvent(m.ev, m.v);
      } else if (d instanceof ArrayBuffer) {
        state.binaryIn++;
        onBinary(d);
      }
    };
    send({ t: 'hello', v: 1, page: env.page || '' });
  }

  let insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let appUpdate = null; // son bilinen yeni sürüm durumu (update/AppUpdate.kt)
  let systemDark = null; // cihazın gece kipi (uygulamadan; WebView'in prefers-color-scheme'i izlemiyor)
  const systemDarkEv = listeners();
  function onEvent(name, v) {
    if (name === 'backupProgress') {
      backupProgress.emit(v);
    } else if (name === 'uiMode') {
      systemDark = !!(v && v.dark);
      systemDarkEv.emit(systemDark);
    } else if (name === 'insets') {
      // Çentik ve sistem çubukları (dp = CSS piksel)
      insets = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, v);
      ev.insets.emit(insets);
    } else if (name === 'back') {
      // Kimse karşılamazsa uygulama arkaya alınır (Activity kapatılmaz)
      if (ev.back.size) ev.back.emit(v); else request('appToBack').catch(() => {});
    } else if (name === 'windowChrome') {
      /* PiP ve yüzen pencere: yalnız kabuk için. Motorun onWindowChrome'u masaüstündeki
         pencere çubuğunun ({ show }) işi, ona gönderilmez. */
      ev.chrome.emit(v);
    } else if (name === 'flush') {
      state.flushEvents++;
      profile.flush();
    } else if (name === 'powerSource') {
      onBattery = !!(v && v.onBattery);
      ev.powerSource.emit({ onBattery });
      emitLowPower();
    } else if (name === 'thermal') {
      onThermal(v && v.status);
    } else if (name === 'output') {
      onOutputState(v);
    } else if (name === 'midiPorts') {
      ev.midiPorts.emit(v);
    } else if (name === 'midiIn') {
      ev.midiIn.emit(v);
    } else if (name === 'midiBt') {
      ev.midiBt.emit(v);
    } else if (name === 'recordDone') {
      ev.recordDone.emit(v);
    } else if (name === 'outputReady') {
      outputSnapshot();
    } else if (name === 'outputShot') {
      if (output.open) ev.outputShot.emit({ src: 'data:image/jpeg;base64,' + v.jpeg, width: v.width, height: v.height });
    } else if (name === 'outputMeter') {
      outMd = String((v && v.s) || '');
    } else if (name === 'relay') {
      if (IS_OUT) onRelay(v);
    } else if (name === 'soloReload') {
      if (!SOLO) return;
      profile.loaded = null;
      config = null;
      soloLoad().then((c) => { if (c) ev.config.emit(c); });
    } else if (name === 'inbox') {
      ev.inbox.emit(v);
    } else if (name === 'audioStatus') {
      state.audioStatus = v;
      // Kaynak değişti ya da durdu: sessizlik sayacı baştan
      if (silence) silence.reset();
      if (state.silent) { state.silent = false; ev.silence.emit({ silent: false, source: v && v.source }); }
      /* Çizelge kaynağı durdurulan yakalamanın "durdu" olayına yenilmesin. */
      if (!timelineHold) ev.audioStatus.emit(v);
    } else if (name === 'playerState') {
      onPlayerState(v);
    } else if (name === 'mediaSession') {
      onMediaSession(v);
    } else if (name === 'lyricsLib') {
      lyricsItems = Array.isArray(v && v.items) ? v.items : [];
      emitLyrics();
    } else if (name === 'memoryPressure') {
      /* Sistem bellek istiyor (onTrimMemory): bekleyen kayıt hemen yazılır, uygulama
         haber vermeden kapatılabilir. Düzenleyici isterse ağır katmanları uyarır. */
      state.memoryPressure = v;
      profile.flush();
      ev.memory.emit(v);
    } else if (name === 'exportAck' || name === 'exportError') {
      onExportEvent(name, v);
    } else if (name === 'linkState') {
      // PC bağlantısı (link/PcLink.kt): durum, kayıtlı ve ağda bulunan bilgisayarlar
      ev.link.emit(v);
    } else if (name === 'linkEvent') {
      ev.linkEvent.emit(v);
    } else if (name === 'updateState') {
      // Telefon uygulamasının yeni sürüm denetimi bitti (update/AppUpdate.kt)
      appUpdate = v || null;
      ev.update.emit(appUpdate);
    } else if (name === 'linkUpload') {
      // PC'ye dosya gönderiminin ilerlemesi (link/LinkUpload.kt)
      onUploadDone(v);
      ev.pcUpload.emit(v);
    } else if (name === 'linkDownload') {
      // PC'nin videosunun telefona indirilmesi (link/LinkDownload.kt)
      ev.pcDownload.emit(v);
    }
  }

  /* ---- Uygulama içi çalar (PLAN 2.3) ----
     Çaların durumu masaüstündeki "şimdi çalıyor" biçimine çevrilir
     (src/main/media-session.js): şarkı bilgisi katmanı ve şarkı sözü saati
     masaüstündeki gibi çalışır. Konum saniye; `updated` konumun ölçüldüğü an,
     motor aradaki süreyi kendisi ekliyor. */
  let player = { has: false, playing: false, state: 'idle' };
  let nowPlaying = null;
  let playerNow = null; // uygulama içi çalar
  let systemNow = null; // başka uygulamalar (medya oturumu)
  /* Konumun ölçüldüğü an. Sayfa arka plandayken olay gecikir; "şimdi" yazılırsa
     söz saati şarkının gerisinde kalır. `at` yoksa varış anı kullanılır. */
  function measuredAt(v) {
    const nowMs = Date.now();
    const at = Number(v && v.at);
    if (at > 0 && at <= nowMs + 5000) return at;
    return nowMs;
  }
  function onPlayerState(v) {
    if (!v || typeof v !== 'object') return;
    player = v;
    ev.player.emit(v);
    const t = measuredAt(v);
    playerNow = v.has ? {
      has: true,
      playing: !!v.playing,
      title: String(v.title || ''),
      artist: String(v.artist || ''),
      album: String(v.album || ''),
      artwork: String(v.artwork || ''),
      subtitle: '',
      app: 'SoundVisualizer',
      position: (Number(v.position) || 0) / 1000,
      duration: (Number(v.duration) || 0) / 1000,
      updated: t,
      received: Date.now(),
    } : { has: false, playing: false, title: '', artist: '', album: '', artwork: '', subtitle: '', app: '', position: 0, duration: 0, updated: 0, received: Date.now() };
    publishNow();
  }
  /* Başka uygulamalarda çalan parça (media/NowPlaying.kt, bildirim erişimiyle): masaüstündeki
     Windows medya oturumunun karşılığı. Uygulamanın kendi çaları çalıyorsa o kazanır;
     çalmıyorsa sistemde çalan parça. */
  function onMediaSession(v) {
    if (!v || typeof v !== 'object') return;
    systemNow = Object.assign({}, v, { received: Date.now() });
    publishNow();
  }
  let timelineHold = false;
  let timelineNp = null;
  let timelineSeq = 1;
  /* Ekran katmanları olayı kaçırsa da son parçayı buradan okur. */
  function showLive(st) {
    const box = window.SVNowLive || (window.SVNowLive = { state: null });
    box.state = st || null;
    ev.nowPlaying.emit(st);
  }
  function emitTimelineNp() {
    if (!(timelineHold && timelineNp && timelineNp.has)) return;
    showLive(timelineNp);
    lookupLyrics(timelineNp);
  }
  /* Aynı parça yeniden basılınca kabuk her seferinde durumu soruyordu. */
  function sameLive(a, b) {
    if (!a || !b) return !a && !b;
    return !!a.has === !!b.has && (a.title || '') === (b.title || '') && (a.artist || '') === (b.artist || '')
      && (a.artwork || '') === (b.artwork || '') && !!a.playing === !!b.playing && (a.app || '') === (b.app || '')
      && Math.abs((Number(a.position) || 0) - (Number(b.position) || 0)) < 0.4;
  }
  function publishNow() {
    if (timelineHold && timelineNp && timelineNp.has) { emitTimelineNp(); return; }
    /* Çaları boş nesnesi (has:false) gerçek parçanın yerine geçmesin. Boş oturum
       listesi de dış parçayı hemen silmesin: PC son kopyayı tutuyor, telefon boşalıyordu. */
    const p = playerNow && playerNow.has ? playerNow : null;
    const sys = systemNow && systemNow.has ? systemNow : null;
    let next = p && (p.playing || !(sys && sys.playing)) ? p : (sys || p || null);
    if (!next) {
      const external = nowPlaying && nowPlaying.has && nowPlaying.app !== 'SoundVisualizer';
      if (external && !(systemNow && systemNow.ended)) return;
      next = (systemNow && systemNow.ended) ? systemNow
        : (playerNow && playerNow.has === false ? playerNow : (systemNow || playerNow || nowPlaying));
    }
    if (!next) return;
    const quiet = sameLive(nowPlaying, next);
    nowPlaying = next;
    if (!pcSongOn()) {
      if (quiet) {
        const box = window.SVNowLive || (window.SVNowLive = { state: null });
        box.state = next;
      } else {
        showLive(next);
        lookupLyrics(next);
      }
    }
    if (typeof pcNowPlaying === 'function') pcNowPlaying(next);
  }

  /* ---- Şarkı sözleri (store/LyricsHub.kt; masaüstündeki lyrics-lib ve lyrics-lookup) ----
     Kitaplık uygulamada; motor metinli listeyi `onLyricsLib` ile alır ve çalan parçayla
     eşleştirir (src/shared/lyrics-sync.js). Otomatik bulunan söz listenin SONUNA eklenir:
     kullanıcının kitaplığındaki eşleşme önce gelir. Arama yalnız ayar açıksa ve sahnede
     parçayı izleyen bir söz katmanı varsa yapılır (masaüstündeki configFollowsLyrics). */
  let lyricsItems = null;
  let lyricsAuto = null;
  let lyricsSig = '';
  let lyricsCfgSig = '';
  function withAuto(items) {
    const out = Array.isArray(items) ? items.slice() : [];
    if (lyricsAuto && lyricsAuto.text) out.push(lyricsAuto);
    return out;
  }
  /* PC'nin bu parçaya bulduğu söz. Telefon kendi parçasını yollarken PC kitaplığı
     önce gelir; PC'de yoksa telefonun kitaplığı ve otomatik araması kalır. */
  let pcOwn = { items: [], title: '', artist: '' };
  function shownLyrics() {
    const LP = window.SVLinkPhone;
    if (!LP) return pcSongOn() ? [] : withAuto(lyricsItems || []);
    const pcItems = pcSongOn() && pcSong ? pcSong.items : pcOwn.items;
    return LP.lyricChoice({
      followPc: pcSongOn(),
      connected: pc.state === 'connected',
      audioSend,
      track: nowPlaying,
      pcTitle: pcSongOn() && pcSong && pcSong.np ? pcSong.np.title : pcOwn.title,
      pcArtist: pcSongOn() && pcSong && pcSong.np ? pcSong.np.artist : pcOwn.artist,
      pcItems,
      phoneItems: lyricsItems || [],
      phoneAuto: lyricsAuto,
    }).items;
  }
  function emitLyrics() { if (!pcSongOn()) ev.lyricsLib.emit(shownLyrics()); }
  function rememberPcLyrics(m) {
    if (!audioSend || pc.state !== 'connected' || !m || !m.np) return;
    pcOwn = { items: Array.isArray(m.items) ? m.items : [], title: m.np.title || '', artist: m.np.artist || '' };
    if (!pcSongOn()) ev.lyricsLib.emit(shownLyrics());
  }
  /* PC'NİN PARÇASI VE SÖZLERİ (PC bağlantısı): telefon PC'nin sahnesini çizerken söz katmanı ve
     Şimdi Çalıyor PC'de çalanı gösterir (PC'nin 'song' olayı / song.get). Telefonun kendi parçası
     o sırada saklanır; "Bu telefon"a dönünce geri gelir. */
  let pcSong = null;
  let pcSongNp = null;
  let artPull = { id: '', n: 0, timer: 0 };
  /* Parça iletisindeki kapak düşerse song.art küçük yanıtı şarkı boyunca
     sorulur. Üç denemede bırakınca kapak bir sonraki parçaya kadar yoktu. */
  function pullArt(id) {
    if (artPull.id !== id) { if (artPull.timer) clearTimeout(artPull.timer); artPull = { id, n: 0, timer: 0 }; }
    if (artPull.n >= 24 || artPull.timer) return;
    const wait = artPull.n === 0 ? 500 : 3000;
    artPull.n += 1;
    artPull.timer = setTimeout(() => {
      artPull.timer = 0;
      if (!wantsPcSong() || !pcSongNp || pcSongNp.artwork) return;
      if ((pcSongNp.title || '') + '|' + (pcSongNp.artist || '') !== id) return;
      pcAsk('song.art').then((r) => {
        if (!wantsPcSong() || !pcSongNp || pcSongNp.artwork) return;
        if ((pcSongNp.title || '') + '|' + (pcSongNp.artist || '') !== id) return;
        const a = r && r.ok ? r.result : null;
        if (a && a.artwork && (a.title || '') + '|' + (a.artist || '') === id) {
          pcSongNp = Object.assign({}, pcSongNp, { artwork: a.artwork });
          showLive(pcSongNp);
          return;
        }
        pullArt(id);
      }, () => pullArt(id));
    }, wait);
  }
  /* PC'nin parçası: hedef PC iken, ya da telefon PC'nin sesini kullanırken.
     "PC'ye gönder" açıkken telefonun kendi parçası kalır. wantsPcSong aşağıda kurulur. */
  let wantsPcSong = () => false;
  function pcSongOn() { try { return !!(wantsPcSong() && pcSong); } catch (e) { return false; } }
  /* SAAT FARKI: PC'nin damgaları (parça konumu, söz ve gösteri çıpası) PC'nin saatiyle. Telefonun
     saati ileri ya da geri olabilir; sözler o kadar önde ya da geride gidiyordu. Her iletideki
     `at` (PC'nin o anki saati) ile fark ölçülür, damgalar telefonun saatine çevrilir. Ağ gecikmesi
     farkı yalnız büyütür: en küçük ölçüm en doğrusu, eskiyenler yavaşça bırakılır. */
  let pcSkew = null;
  function noteSkew(at) {
    const a = Number(at);
    if (!(a > 0)) return;
    const d = Date.now() - a;
    pcSkew = pcSkew == null || d < pcSkew || Math.abs(d - pcSkew) > 2000 ? d : pcSkew + (d - pcSkew) * 0.05;
  }
  function toPhoneTime(o, keys) {
    if (!o || typeof o !== 'object' || !pcSkew) return o;
    const r = Object.assign({}, o);
    for (const k of keys) if (Number(r[k]) > 0) r[k] = Number(r[k]) + pcSkew;
    return r;
  }
  function syncLagMs(fromSong) {
    if (!pcIn.lossless || pcIn.syncDelay === false || audioSend) return 0;
    const n = Number(fromSong ? pc.watchDelayMs : pc.audioDelayMs) || 0;
    return n > 0 ? Math.min(2500, n) : 0;
  }
  function lagClock(clock, ms) {
    if (!clock || !ms) return clock;
    const o = Object.assign({}, clock);
    /* Çıpa `time + (now - epoch)`. İkisini birden kaydırmak gecikmeyi siler.
       Yalnız süre geri alınır; epoch duyulduğu an olarak kalır. */
    if (Number(o.time) > 0) o.time = Math.max(0, Number(o.time) - ms / 1000);
    return o;
  }
  function applyPcSong(s) {
    if (!wantsPcSong()) return;
    pcSong = s && typeof s === 'object' ? s : null;
    if (pcSong) {
      noteSkew(pcSong.at);
      pc.watchDelayMs = Math.max(0, Math.min(2500, Math.round(Number(pcSong.audioDelayMs) || 0)));
    }
    if (!pcSongOn()) return;
    const np = pcSong.np;
    const prevNp = pcSongNp;
    pcSongNp = np ? toPhoneTime(Object.assign({ has: !!np.title }, np, { received: Date.now() }), ['updated']) : { has: false, playing: false, title: '', artist: '', album: '', artwork: '', position: 0, duration: 0, received: Date.now() };
    /* Konum tazelenirken kapak yeniden gelmez. Boş kapak, aynı parçanın
       elimizdeki kapağını silmesin. */
    if (pcSongNp && pcSongNp.has && !pcSongNp.artwork && prevNp && prevNp.artwork && prevNp.title === pcSongNp.title && prevNp.artist === pcSongNp.artist) pcSongNp.artwork = prevNp.artwork;
    /* Kapaklı ileti düşerse parça kapaksız kalıyordu. Aynı parça için birkaç
       kez song.get: o yanıt baytı her zaman taşır. */
    if (pcSongNp && pcSongNp.has && pcSongNp.title && !pcSongNp.artwork) pullArt(pcSongNp.title + '|' + (pcSongNp.artist || ''));
    else if (artPull.timer) { clearTimeout(artPull.timer); artPull.timer = 0; }
    const lag = syncLagMs(true);
    if (lag && pcSongNp && pcSongNp.playing) {
      /* updated yerinde kalır: o anda duyulan konum, PC'nin konumundan `lag` kadar geridedir. */
      pcSongNp.position = Math.max(0, (Number(pcSongNp.position) || 0) - lag / 1000);
    }
    showLive(pcSongNp);
    ev.lyricsLib.emit(shownLyrics());
    ev.lyricsClock.emit(lagClock(toPhoneTime(pcSong.clock, ['epoch']), lag) || null);
  }
  function restoreOwnSong() {
    pcSongNp = null;
    if (nowPlaying) showLive(nowPlaying);
    ev.lyricsLib.emit(shownLyrics());
    ev.lyricsClock.emit(null);
  }
  function followsLyrics(cfg) {
    if (!cfg) return false;
    const texts = [];
    if (cfg.text) texts.push(cfg.text);
    for (const l of Array.isArray(cfg.layers) ? cfg.layers : []) if (l && l.settings && l.settings.text) texts.push(l.settings.text);
    return texts.some((t) => t && (t.source || 'static') === 'lyrics' && t.lyricsFollow === true);
  }
  // Sahnede söz katmanı var mı (masaüstündeki configUsesLyrics; dışa aktarma işi)
  function usesLyrics(cfg) {
    if (!cfg) return false;
    const texts = [cfg.text].concat((Array.isArray(cfg.layers) ? cfg.layers : []).map((l) => l && l.settings && l.settings.text));
    return texts.some((t) => t && (t.source || 'static') === 'lyrics');
  }
  /* Uygulama içi çaların şarkısına gömülü söz (masaüstündeki "gömülü" adımı): yalnız etiket
     okunur (`playerHead`: uygulama dosyanın başındaki ID3 etiketini verir), ayrıştırma ortak
     modülde (src/shared/id3-lyrics.js). Bulunamazsa önbellek ve sağlayıcılar (uygulama). */
  function embeddedFromPlayer() {
    if (!native || !window.SVId3Lyrics) return resolved(null);
    return request('playerHead').then((r) => {
      if (!r || !r.b64) return null;
      const bin = atob(r.b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return window.SVId3Lyrics.embedded(u8, '');
    }, () => null);
  }
  function lookupLyrics(st) {
    const cfg = config;
    let shown = cfg;
    try { shown = viewCfg() || cfg; } catch (e) { shown = cfg; }
    const phoneL = cfg && cfg.lyricsLookup;
    const shownL = shown && shown.lyricsLookup;
    /* Telefonun kendi söz ayarı yedek. Kapalıysa ekrandaki (PC) sahnenin ayarı. */
    const L = phoneL && phoneL.enabled === true ? phoneL : (shownL && shownL.enabled === true ? shownL : phoneL);
    const enabled = !!(L && L.enabled === true);
    const cs = enabled ? JSON.stringify(L) : '';
    if (cs !== lyricsCfgSig) {
      lyricsCfgSig = cs;
      lyricsSig = '';
      if (!enabled && lyricsAuto) { lyricsAuto = null; emitLyrics(); }
    }
    const follow = followsLyrics(shown) || followsLyrics(cfg);
    if (!enabled || !native || !follow || !st || !st.has || !st.title) return;
    const meta = { title: st.title || '', artist: st.artist || '', album: st.album || '', duration: st.duration > 0 ? st.duration : 0 };
    const sig = meta.artist + '\u0001' + meta.title;
    if (sig === lyricsSig) return;
    lyricsSig = sig;
    // Önce gömülü (yalnız uygulama içi çalar: dosyası elimizde), sonra uygulamanın araması
    const fromPlayer = st === playerNow && L.embedded !== false;
    (fromPlayer ? embeddedFromPlayer() : resolved(null)).then((e) => (e ? { text: e.text, source: 'embedded' } : request('lyricsLookup', { config: L, meta }))).then((r) => {
      if (sig !== lyricsSig) return;
      const next = r && r.text ? { id: 'auto:' + sig, name: r.provider || r.source, artist: meta.artist, title: meta.title, text: r.text, auto: r.source } : null;
      if (!next && !lyricsAuto) return;
      lyricsAuto = next;
      emitLyrics();
    }, () => { /* söz yoksa oynatma sürer */ });
  }
  function lyricsSnapshot() {
    if (!native) return resolved([]);
    return request('lyricsLibSnapshot').then((items) => { lyricsItems = Array.isArray(items) ? items : []; return withAuto(lyricsItems); }, () => withAuto(lyricsItems || []));
  }

  // ---- Demo ses (0E) ----
  const demo = {
    freq: new Uint8Array(BINS),
    time: new Uint8Array(FFT_SIZE),
    left: new Uint8Array(FFT_SIZE),
    right: new Uint8Array(FFT_SIZE),
    sampleRate: 48000,
  };
  let demoTimer = 0;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  function demoTick() {
    const D = window.SVDemoAudio;
    if (!D || !ev.audio.size || state.source !== 'demo') return;
    // Uygulamadan gerçek ses geliyorsa demo susar
    if (lastNativeAt && now() - lastNativeAt < REAL_FRAME_TIMEOUT) return;
    const t = (now() - t0) / 1000;
    D.spectrum(t, demo.freq);
    D.fill(Math.floor(t * D.SR), demo.time, demo.left, demo.right);
    demo.sampleRate = D.SR || 48000;
    state.audioFrames++;
    ev.audio.emit(demo);
  }

  function startDemo() {
    if (demoTimer || typeof setInterval !== 'function') return;
    demoTimer = setInterval(demoTick, 1000 / 60);
  }

  const resolved = (v) => Promise.resolve(v);
  const noop = () => {};

  /* ---- Ayar dosyaları (docs/android/HOST.md "Profile") ----
     Okuma bir kez, ilk requestConfig'te: v4 göçü sayfanın katman kodunu
     (window.SVLayers) istiyor ve bu betik ondan önce çalışıyor. Okuma hata
     verirse (disk, izin) kaydedici KAPALI kalır: varsayılan ayarlar
     kullanıcınınkilerin üstüne yazılmaz. */
  const P = window.SVProfileStore || null;
  const profile = {
    loaded: null,
    saver: null,
    state: { loaded: false, readError: null, broken: false, migrated: false, cleaned: [] },
    load() {
      if (this.loaded) return this.loaded;
      if (!native || !P) return (this.loaded = resolved(config));
      this.loaded = domReady().then(() => request('storeRead', { names: P.FILES })).then(async (texts) => {
        const r = P.load(texts, migrateConfig);
        if (r.broken && !SOLO) {
          // Çözülemeyen dosya ilk kayıttan önce kenara: kullanıcı elle kurtarabilsin
          await request('storeCopy', { from: P.MAIN, to: P.BROKEN, overwrite: true });
          this.state.broken = true;
        }
        if (r.migrated && !SOLO) {
          await request('storeCopy', { from: P.MAIN, to: P.V3_BACKUP, overwrite: false });
          this.state.migrated = true;
        }
        this.state.cleaned = r.cleaned || [];
        if (!SOLO) this.saver = P.createSaver({ write: (files) => request('storeWrite', { files }), seed: r.broken ? null : texts });
        this.state.loaded = true;
        if (r.cfg && !config) config = r.cfg;
        /* İlk açılış (dosya yok) ya da okunamayan dosya: masaüstündeki yeni kurulum gibi
           varsayılanlar ve katman yığını (admin.js effectiveDefaults). Yoksa sayfanın ayarı
           boş kalıyordu: motor kendi varsayılanıyla çiziyor, arayüz "0 katman" gösteriyor ve
           ilk düzenleme motora eksik bir ayar gönderebiliyordu. İlk değişiklikte yazılır. */
        if (!config && window.SV && typeof window.SV.defaultConfig === 'function') {
          config = window.SV.defaultConfig();
          if (window.SVLayers && typeof window.SVLayers.ensureStack === 'function') window.SVLayers.ensureStack(config);
          this.state.fresh = true;
        }
        syncAwake();
        return config;
      }, (e) => {
        this.state.readError = String((e && e.message) || e);
        return config;
      });
      return this.loaded;
    },
    save(cfg) { if (this.saver) this.saver.save(cfg); },
    flush() { return this.saver ? this.saver.flush() : resolved(); },
  };

  /* Sayfanın betikleri bitene kadar beklenir: v4 göçü katman kodunu istiyor ve
     sayfanın kendisinden önce gelen bir istek (ölçüm aracı) göçü atlatmasın. */
  function domReady() {
    if (typeof document === 'undefined' || document.readyState !== 'loading' || !document.addEventListener) return resolved();
    return new Promise((r) => document.addEventListener('DOMContentLoaded', () => r(), { once: true }));
  }

  /* MASAÜSTÜNE ÖZGÜ ÇIKIŞLAR motora kapalı gider. Telefonda ışık (Dynamic
     Lighting, OpenRGB, Art-Net, sACN, WLED) ve OSC çıkışı yok, ama bilgisayardan
     gelen ayarda açık olabilirler. Ölçüldü: ışık paleti MilkDrop'tan alınıyorsa
     motor saniyede ~30 kez GPU'dan piksel okuyor (gl.readPixels işlem hattını
     bekletiyor); emülatörde kare hızı 60'tan ~4'e düşüyor ve görüntü siyah
     kalıyordu, telefonda da boşa iş. Dosyadaki değer DEĞİŞMEZ: ayar bilgisayara
     geri götürülünce ışıklar yine açık. */
  const DESKTOP_OUTPUTS = ['lighting', 'openrgb', 'artnet', 'sacn', 'wled', 'oscOut'];
  /* TELEFON PERFORMANSI. Yalnız motorun gördüğü kopyada; kayıtlı ayar değişmez.
     - Çözünürlük sınırı (`power.maxRes`, varsayılan 720p): telefonun 1080x2400 ekranında her katman
       tam çözünürlükte 2,6 milyon piksel çiziyordu. Sınır kısa kenara göre, Çizim ölçeğiyle çarpılır.
     - Sayfa sahneyi tümüyle örtüyorsa görünmeyen kareler çizilmez (ölçerler akmaya devam etsin diye 12 fps). */
  const isEnginePage = String(env.page || '').indexOf('src/visualizer/') === 0;
  const MAX_RES = { 720: 720, 1080: 1080 };
  const COVERED_FPS = 12;
  /* DENETİM ÖNCELİĞİ (PC bağlantısı): hedef PC iken bir sayfa açıksa telefonun sahnesi yalnız
     arka plandaki önizleme; çizim 15 fps ile sınırlanır. Ölçüldü (emülatör, motor grafikte
     tıkanmışken ~16 fps): sayfa ile uygulama arası gidiş-dönüş p50 157 ms → 50 ms; Canlı
     sekmesinin düğmeleri ve kaydırıcıları bu yolu kullanıyor. Sayfa kapanınca normal hız. */
  const CONTROL_FPS = 15;
  const TH = window.SVThermal;
  const thermal = TH ? TH.create() : null;
  let stageCovered = false;
  let controlFocus = false;
  function phonePower(p) {
    const out = Object.assign({}, p);
    const res = REC_FPS ? 'native' : SOLO ? 720 : (IS_OUT ? p.outputRes : p.maxRes);
    if (REC_FPS) out.fpsCap = REC_FPS;
    else if (SOLO) out.fpsCap = Number(window.SVSolo.options({ power: p }, SOLO).fps) || 30;
    const limit = MAX_RES[res == null ? 720 : res];
    const dpr = window.devicePixelRatio || 1;
    const short = Math.min(window.screen.width, window.screen.height) * dpr;
    if (limit && short > limit) out.renderScale = Math.max(0.4, (Number(p.renderScale) || 1) * (limit / short));
    if (stageCovered) out.fpsCap = COVERED_FPS;
    else if (controlFocus) out.fpsCap = out.fpsCap > 0 ? Math.min(out.fpsCap, CONTROL_FPS) : CONTROL_FPS;
    // Seçim telefonundur: hedef PC iken `p` bilgisayarın güç ayarıdır
    const off = config && config.power && config.power.thermal === false;
    return thermal && !off ? TH.apply(out, thermal.state.level) : out;
  }
  /* Isınınca kalite (src/mobile/thermal.js): yalnız çizim kopyası; `power.thermal: false` kapatır. */
  let thermalTimer = 0;
  function onThermal(status) {
    if (!thermal) return;
    const at = now();
    const changed = status == null ? thermal.step(at) : thermal.set(status, at);
    clearTimeout(thermalTimer);
    const wait = thermal.wait(at);
    if (wait) thermalTimer = setTimeout(() => onThermal(null), wait + 20);
    if (!changed) return;
    if (isEnginePage && config && config.power) ev.configPatch.emit({ power: phonePower(config.power) });
    ev.thermal.emit(thermal.state.level);
  }
  let sheetOpen = false;
  function setControlFocus(on) {
    if (on === controlFocus) return;
    controlFocus = on;
    if (config && config.power) ev.configPatch.emit({ power: phonePower(config.power) });
  }
  function setSheetOpen(on) {
    sheetOpen = !!on;
    setControlFocus(sheetOpen && !!(typeof pc !== 'undefined' && pc.on));
  }
  function setStageCovered(on) {
    if (on === stageCovered) return;
    stageCovered = on;
    if (config && config.power) ev.configPatch.emit({ power: phonePower(config.power) });
  }
  function engineView(c) {
    if (!c || typeof c !== 'object') return c;
    let out = c;
    if (isEnginePage && c.power) out = Object.assign({}, c, { power: phonePower(c.power) });
    for (const k of DESKTOP_OUTPUTS) {
      const v = c[k];
      if (!v || typeof v !== 'object' || v.enabled !== true) continue;
      if (out === c) out = Object.assign({}, c);
      out[k] = Object.assign({}, v, { enabled: false });
    }
    return out;
  }

  /* İÇE AKTARMA (PLAN 2.2). Masaüstündeki tam yedeğin geri yüklemesiyle aynı sonuç:
     ayarlar ve sahneler yedektekiyle değişir, presetler eklenir (aynı kimlik varsa
     yedekteki geçerli). Önceki hâl *.before-import.json olarak kalır. Kitaplık
     dosyaları (logo, video, söz) ve dokular Faz 4'te; sayıları sonuçta döner. */
  /* Eklenenler motorun listesine fark olarak gider (sahne yeniden kurulmaz; kaynak
     seçilince istenir). Kuşak da taşınır: motor sonraki yoklamada listeyi baştan istemez. */
  async function importMilk() {
    if (!native) throw new Error('native-missing');
    const r = (await request('milkImport')) || {};
    const up = Array.isArray(r.upsert) ? r.upsert : [];
    if (up.length) ev.presetsDelta.emit({ upsert: up, remove: [], gen: Number(r.gen) || 0 });
    return { added: r.added || 0, duplicates: r.duplicates || 0, invalid: r.invalid || 0, skipped: r.skipped || 0, ids: up.map((p) => p.id) };
  }

  function usesCamera(c) {
    const list = c && Array.isArray(c.layers) ? c.layers : [];
    return list.some((l) => l && l.kind === 'media' && l.enabled !== false && l.settings && l.settings.media && l.settings.media.enabled !== false && l.settings.media.source === 'webcam');
  }

  /* İçe aktarma iki adım: dosya okunur (openImport), kullanıcı bölümleri seçer (applyImport).
     Dosya okunduğunda telefondaki hiçbir şey değişmemiştir. */
  let openedImport = null;
  async function openImport(opts) {
    if (!native || !P) throw new Error('native-missing');
    await profile.load();
    // Ayarlar okunamadıysa kayıt kapalı: içe aktarılan hiçbir şey yazılmazdı
    if (profile.state.readError) throw new Error('store-read');
    const r = await request(opts.media ? 'importOpen' : 'importPick', opts.media ? { media: String(opts.media) } : {});
    const B = window.SVBackupSections;
    if (r.kind === 'svbackup') {
      const b = P.readBackup(r.meta);
      if (b.error) { await request('importDiscard').catch(() => {}); throw new Error(b.error); }
      let extra = {};
      try { const m = JSON.parse(r.meta); extra = { phone: m.phone, partial: Array.isArray(m.sections) && m.sections.length < B.SECTIONS.length }; } catch (e) { /* readBackup doğruladı */ }
      openedImport = { r, b, incoming: b.settings, summary: b.summary, phone: extra.phone, partial: !!extra.partial };
    } else {
      let incoming;
      try { incoming = P.parseSettings(r.settings); } catch (e) { throw new Error('NOT_SETTINGS'); }
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw new Error('NOT_SETTINGS');
      openedImport = { r, b: null, incoming, summary: null, phone: null, partial: false };
    }
    return { kind: r.kind, summary: openedImport.summary, available: B.available(openedImport.incoming, openedImport.summary || {}) };
  }
  function discardImport() {
    if (!openedImport) return resolved(null);
    openedImport = null;
    return request('importDiscard').catch(() => null);
  }
  /* sections: seçilen bölümler; verilmezse yedekteki her şey (önceki davranış). */
  async function applyImport(sections) {
    const open = openedImport;
    if (!open) throw new Error('no-import');
    openedImport = null;
    const B = window.SVBackupSections;
    const all = !sections;
    const on = new Set(all ? B.SECTIONS : sections);
    const { r, b, summary } = open;
    let incoming = open.incoming;
    let committed = { presets: 0, textures: 0, skipped: 0 };
    if (b) {
      committed = await request('importCommit', {
        ids: on.has('presets') ? b.presetIds : [], textures: on.has('textures') ? b.textures : [],
        libs: ['logos', 'lyrics', 'videos'].filter((k) => on.has(k)).map((k) => (k === 'videos' ? 'media' : k))
          // Yazı tipleri (#1176): kendi bölümü yok; metni taşıyan ayar bölümleriyle gelir
          .concat(['settings', 'scenes', 'timeline'].some((k) => on.has(k)) ? ['fonts'] : []),
      });
      if (committed && committed.libraries && committed.libraries.fonts > 0) fillFontMeta();
    }
    /* Masaüstü kitaplıklarından gelen videolar (store/LibraryRestore.kt): sahnelerdeki eski
       yollar telefondaki adrese eşlenir (masaüstündeki remapMedia; yedek çoğu kez Windows'tan,
       yol karşılaştırması büyük/küçük harf duyarsız). */
    const libs = committed.libraries || null;
    if (libs && libs.map && typeof libs.map === 'object' && Object.keys(libs.map).length) remapMedia(incoming, libs.map);
    // Önceki hâl kenara: bekleyen kayıt önce yazılır ki kopya son hâli taşısın
    await profile.flush();
    for (let i = 0; i < P.FILES.length; i++) await request('storeCopy', { from: P.FILES[i], to: P.BEFORE_IMPORT[i], overwrite: true });
    const loaded = P.load({ [P.MAIN]: JSON.stringify(incoming) }, migrateConfig);
    if (!loaded.cfg) throw new Error('NOT_SETTINGS');
    // Seçilmeyen bölümler telefondaki gibi kalır (göç edilmiş hâlleriyle birleşir)
    const cfg = adoptImported(all ? loaded.cfg : B.mergeSettings(config, loaded.cfg, Array.from(on), open.partial), committed.textures > 0);
    // Telefon yedeğindeki yerel tercihler (Dışa Aktar seçimleri, dil, sahne resimleri)
    const local = open.phone && open.phone.local;
    if (local && typeof local === 'object') {
      for (const k of Object.keys(local)) {
        if (B.localFor(k, Array.from(on)) && typeof local[k] === 'string') { try { localStorage.setItem(k, local[k]); } catch (e) { /* depo dolu */ } }
      }
    }
    setConfig(cfg);
    await profile.flush();
    // Motor yeni presetleri görsün (onPresets: liste değişti, sahne yeniden kurulur)
    if (committed.presets) ev.presets.emit(await request('presetsList').catch(() => []));
    if (committed.textures) ev.texturesChanged.emit();
    // Sözler geldiyse motorun söz listesi yenilenir
    if (libs && libs.lyrics) lyricsSnapshot().then(() => emitLyrics(), () => {});
    return {
      kind: r.kind,
      summary,
      scenes: Array.isArray(cfg.scenes) ? cfg.scenes.length : 0,
      presets: committed.presets || 0,
      textures: committed.textures || 0,
      skipped: (committed.skipped || 0) + (r.skipped || 0),
      later: r.later || null,
      libraries: libs ? { logos: libs.logos || 0, lyrics: libs.lyrics || 0, videos: libs.videos || 0 } : null,
      migrated: !!loaded.migrated,
      // Ölçüm: arşivi okuma ve presetleri işleme süresi (uygulamada, ms)
      timing: { read: r.ms || 0, commit: committed.ms || 0 },
    };
  }
  async function importProfile(opts) {
    await openImport(opts);
    return applyImport(null);
  }

  /* DIŞA AKTARMA (store/BackupWriter.kt). Sahnelerdeki kitaplık dışı videolar adresleriyle gider. */
  function videoRefs(c) {
    const out = new Set();
    const seen = new Set();
    (function walk(v) {
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v);
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (v.source === 'file' && typeof v.file === 'string' && v.file) out.add(v.file);
      for (const k of Object.keys(v)) walk(v[k]);
    })(c);
    return Array.from(out);
  }
  const backupProgress = listeners();
  async function exportBackup(sections, opts) {
    if (!native || !P) throw new Error('native-missing');
    await profile.load();
    await profile.flush();
    const B = window.SVBackupSections;
    const rows = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); rows.push([k, localStorage.getItem(k)]); } } catch (e) { /* depo yok */ }
    const day = new Date();
    day.setMinutes(day.getMinutes() - day.getTimezoneOffset()); // dosya adında yerel gün
    const stamp = day.toISOString().slice(0, 10);
    return request('backupExport', Object.assign({
      sections, name: 'soundvisualizer-telefon-yedek-' + stamp + '.svbackup',
      settings: JSON.stringify(B.pickSettings(config, sections)), local: JSON.stringify(B.pickLocal(rows, sections)),
      refs: sections.indexOf('videos') >= 0 ? videoRefs(config) : [],
    }, opts || {}));
  }

  /* src/main/show-space.js remapMedia: { source: 'file', file } olan her nesnede eski yol
     tabloda varsa yeni adres yazılır. sv-media:// adresi önce yola çevrilir. */
  function remapMedia(obj, map) {
    const table = new Map();
    for (const k of Object.keys(map)) table.set(String(k).toLowerCase(), map[k]);
    const U = window.SVMediaUrl;
    const seen = new Set();
    let n = 0;
    (function walk(v) {
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v);
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (v.source === 'file' && typeof v.file === 'string' && v.file) {
        const raw = U && U.fromMediaUrl ? U.fromMediaUrl(v.file) : v.file;
        const hit = table.get(String(raw).toLowerCase());
        if (hit) { v.file = hit; n++; }
      }
      for (const k of Object.keys(v)) walk(v[k]);
    })(obj);
    return n;
  }

  /* Paneldeki adoptImportedSettings'in sayfada yapılabilen kısmı: varsayılanlarla
     tamamlanır, katman yığını kurulur, resim öğeleri normalleştirilir. */
  function adoptImported(c, texturesAdded) {
    const S = window.SV;
    let out = S && S.deepMerge && S.defaultConfig ? S.deepMerge(S.defaultConfig(), c) : c;
    /* Başka makinenin doku klasörü burada yok (masaüstündeki restore da boşaltıyor);
       dokular uygulamanın klasöründe. Yeni dokular geldiyse motor listeyi yeniden
       istesin (paneldeki textureRev artışı). */
    if (out.milkdrop && typeof out.milkdrop.textureDir === 'string') out.milkdrop.textureDir = '';
    if (texturesAdded) {
      out.milkdropLibrary = out.milkdropLibrary && typeof out.milkdropLibrary === 'object' ? out.milkdropLibrary : {};
      const before = config && config.milkdropLibrary ? +config.milkdropLibrary.textureRev || 0 : 0;
      out.milkdropLibrary.textureRev = Math.max(+out.milkdropLibrary.textureRev || 0, before) + 1;
    }
    if (window.SVLayers && typeof window.SVLayers.ensureStack === 'function') window.SVLayers.ensureStack(out);
    if (S && S.normalizeImageItem && out.images && Array.isArray(out.images.items)) {
      out.images.items = out.images.items.map((it) => S.normalizeImageItem(it));
    }
    return out;
  }

  /* v4 göçü (src/shared/migrate-v4.js): masaüstünde ana süreç yapıyor. Katman
     kodu olmayan sayfada (dışa aktarım) yapılmaz; çevrilmemiş ayar yazılsa da
     docVersion eski kalır, sonraki açılışta çevrilir. */
  function migrateConfig(cfg) {
    const Mg = window.SVMigrateV4;
    if (!Mg || !window.SVLayers || !Mg.needsMigration(cfg)) return false;
    return Mg.migrate(cfg).changed;
  }

  /* Düzenleyicinin (Faz 3) kullanacağı yol: motor hemen uygular, dosya
     birleştirilmiş kayıtla yazılır. patch: kaydırıcı sürüklenirken yalnız
     değişen üst düzey anahtarlar (masaüstündeki config-patch). */
  function setConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    config = cfg;
    ev.config.emit(engineView(cfg));
    profile.save(cfg);
    lookupLyrics(nowPlaying);
    emitLowPower();
    syncAwake();
    fontsLater();
  }
  /* Ekranı açık tut (masaüstündeki power.keepAwake, varsayılan açık): görselleştirici
     izlenirken telefon kararmasın. Dışa aktarım sayfasında her zaman açık. */
  let awake = null;
  function syncAwake() {
    const exporting = String(env.page || '').indexOf('src/exporter/') === 0;
    const on = exporting || !(config && config.power && config.power.keepAwake === false);
    if (on === awake || !native || SOLO) return;
    awake = on;
    request('keepAwake', { on }).catch(() => { awake = null; });
  }
  /* Düşük güç kipi (src/shared/low-power.js): arayüz de cam bulanıklığını bırakır. */
  let lowPowerOn = null;
  function emitLowPower() {
    const L = window.SVLowPower;
    const on = !!(L && config && L.active(config, onBattery));
    if (on === lowPowerOn) return;
    lowPowerOn = on;
    ev.lowPower.emit(on);
  }
  function patchConfig(p) {
    if (!config || !p || typeof p !== 'object') return;
    config = Object.assign({}, config, p);
    ev.configPatch.emit(engineView(p));
    profile.save(config);
    if (p.power) syncAwake();
    if (p.lyricsLookup || p.layers || p.text) lookupLyrics(nowPlaying);
    fontsLater();
  }
  // Açılışta bağlantı durumu henüz kurulmamış olabilir (pc ve pcFonts aşağıda tanımlı)
  function fontsLater() { try { if (pc.state === 'connected') scheduleFonts(); } catch (e) { /* henüz kurulmadı */ } }
  /* Sayfa geri gelince şarkı konumunu yeniden ölç. WebView durunca akan süre
     söz saatine yazılmıyordu; söz, çıkılan yerden geride devam ediyordu. */
  function resumeClocks() {
    if (!native) return;
    request('playerPosition').then((v) => {
      if (!v || !v.has) return;
      const have = playerNow && playerNow.has ? Number(playerNow.updated) || 0 : 0;
      const at = Number(v.at) || 0;
      if (have && at && at < have) return;
      onPlayerState(v);
    }, () => {});
    request('nowPlayingStatus').then((s) => {
      const st = s && s.state;
      if (!st || !st.has) return;
      const have = systemNow && systemNow.has ? Number(systemNow.updated) || 0 : 0;
      const up = Number(st.updated) || 0;
      if (have && up && up < have) return;
      onMediaSession(st);
    }, () => {});
  }
  /* Şarkı uygulamadan önce başladıysa ilk okuma boş kalabiliyor. */
  if (native && typeof setTimeout === 'function') {
    [400, 1200, 3000, 7000].forEach((ms) => setTimeout(() => {
      if (nowPlaying && nowPlaying.has) return;
      request('nowPlayingStatus').then((s) => {
        const st = s && s.state;
        if (st && st.has) onMediaSession(st);
      }, () => {});
    }, ms));
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    // Arka plana geçerken ve sayfa kapanırken bekleyen kayıt hemen yazılır
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') profile.flush();
      else resumeClocks();
    });
  }
  if (typeof window.addEventListener === 'function') window.addEventListener('pagehide', () => { profile.flush(); });

  /* ---- HEDEF: BU TELEFON YA DA PC (PC bağlantısı B2/B3, src/mobile/pc-remote.js) ----
     PC hedefindeyken düzenleyiciler aynı config.get/set/patch yolunu kullanır: okuma PC'nin ayar
     aynasından, yazım değişen anahtarlarla PC'ye. Telefonun kendi ayarına ve profiline dokunulmaz
     (yalnız arayüz teması telefonda kalır). Bağlantı koparsa telefon kendi kipine döner; seçim
     hatırlanır, bağlanınca yeniden PC'ye geçer. */
  const PR = () => window.SVPcRemote;
  const TARGET_KEY = 'sv-link-target';
  const pc = {
    on: false, wanted: false, cfg: null, rev: 0, writing: {}, name: '', state: 'idle', rtt: 0, standby: false,
    live: null, meter: null, drag: null, dragTimer: 0, finalTimer: 0, queue: Promise.resolve(), ping: 0, loading: false,
  };
  try { pc.wanted = localStorage.getItem(TARGET_KEY) === 'pc'; } catch (e) { pc.wanted = false; }
  const viewCfg = () => (pc.on && pc.cfg && PR() ? PR().view(pc.cfg, config) : config);
  const engineOf = (c) => engineView(pc.on && PR() ? localMedia(PR().engine(c, config)) : c);
  const pcEnginePatch = (p) => engineView(localMedia(PR().enginePatch(p)));
  /* PC'NİN VİDEOLARI (docs/PHONE-LINK.md "Videos"). PC'nin ayarındaki video adresi telefonda
     açılmaz; motora giden kopyada telefonun adresine çevrilir (pc-remote.js localizeMedia).
     Karşılık: telefonun kitaplığında aynı kimlik, telefondan PC'ye yollanmış video ya da
     uygulamanın `media.fetch` ile indirdiği kopya (link/LinkDownload.kt). Sahne listesindeki
     videolar çizilmez, indirilmez. */
  const MEDIA_ORIGIN = 'https://appassets.androidplatform.net/files/lib-media/';
  const pcMedia = { byId: {}, byRef: {}, loaded: false, busy: false, again: false, failed: {} };
  const uploadWait = new Map(); // gönderim anahtarı → { resolve, reject, url }
  function localMedia(v) { return PR() && PR().localizeMedia ? PR().localizeMedia(v, pcMedia) : v; }
  /* PC'NİN YAZI TİPLERİ (#1176, docs/PHONE-LINK.md "Fonts"). Metin kitaplık yazı tipini kimlikle
     anar; dosya PC'de. Bağlantı açıkken çizilen ayarın (hedef PC'yken PC'ninki, değilse telefonun)
     kullandığı her kimlik telefonun yazı tipi kitaplığında yoksa, o ailenin PC'deki BÜTÜN yüzleri
     indirilir (kalınlık kaydırıcısı kalın dosyayı da seçebilsin; link/LinkFonts.kt). Motor onları
     /font-list ve /font-file'dan okur (src/shared/font-runtime.js, OBS sayfasıyla aynı yol).
     Eski PC işlemi tanımıyorsa sessizce vazgeçilir; bulunamayan kimlik bir daha istenmez.
     PC'ye kurulu (sistem) yazı tipiyle seçilen metnin kimliği yoktur: o aile adıyla istenir. */
  const pcFonts = { busy: false, again: false, failed: {}, timer: 0 };
  function scheduleFonts() {
    clearTimeout(pcFonts.timer);
    pcFonts.timer = setTimeout(() => { syncFonts().catch(() => {}); }, 400);
  }
  async function syncFonts() {
    const FR = window.SVFontRuntime;
    if (!native || !FR || !FR.usedIds || pc.state !== 'connected') return;
    if (pcFonts.busy) { pcFonts.again = true; return; }
    pcFonts.busy = true;
    try {
      do {
        pcFonts.again = false;
        const drawn = pc.on && pc.cfg ? Object.assign({}, pc.cfg, { scenes: null }) : config;
        const used = Array.from(FR.usedIds(drawn || {}));
        // Kimliksiz seçilen aileler: PC'ye KURULU yazı tipi (Sistem grubu), yalnız CSS ailesi var.
        // Her `font` dizisinin yalnız ilk ailesi; yedek yığın (Segoe UI, Roboto…) istenmez.
        const usedFams = FR.usedFamilies ? Array.from(FR.usedFamilies(drawn || {})) : [];
        if (!used.length && !usedFams.length) break;
        const local = await FR.fetchList(true);
        const have = new Set((local || []).map((f) => f && f.id));
        // toLocaleLowerCase değil: Türkçe yerelde I → ı olur
        const fam = (f) => String((f && f.family) || '').trim().toLowerCase();
        const haveFams = new Set((local || []).map(fam));
        const missing = used.filter((id) => !have.has(id) && !pcFonts.failed[id]);
        const missingFams = usedFams.filter((x) => !haveFams.has(x) && !pcFonts.failed['family:' + x]).slice(0, 16);
        if (!missing.length && !missingFams.length) break;
        // Hata olayı yok (eski PC 'font.list'i tanımaz): doğrudan istek. Eski PC `families`'i yok sayar.
        const r = await request('linkRequest', { op: 'font.list', args: missingFams.length ? { families: missingFams } : {} }).catch(() => null);
        if (!r || r.ok === false || !r.result || !Array.isArray(r.result.items)) {
          for (const id of missing) pcFonts.failed[id] = 'no-list';
          for (const x of missingFams) pcFonts.failed['family:' + x] = 'no-list';
          break;
        }
        const items = r.result.items.filter((f) => f && typeof f.id === 'string');
        const fams = new Set(items.filter((f) => missing.indexOf(f.id) >= 0).map(fam));
        for (const id of missing) if (!items.some((f) => f.id === id)) pcFonts.failed[id] = 'missing';
        for (const x of missingFams) {
          if (items.some((f) => fam(f) === x)) fams.add(x);
          else pcFonts.failed['family:' + x] = 'missing'; // PC'de de yok ya da kopyalanamaz (kısıtlı lisans)
        }
        let got = 0;
        for (const f of items) {
          if (!fams.has(fam(f)) || have.has(f.id) || pcFonts.failed[f.id] || pc.state !== 'connected') continue;
          try { await request('linkFontFetch', { face: f }); got++; } catch (e) { pcFonts.failed[f.id] = String((e && e.message) || 'failed'); }
        }
        if (got) await FR.refresh();
      } while (pcFonts.again && pc.state === 'connected');
    } finally { pcFonts.busy = false; }
  }
  /* Masaüstü yedeğinden gelen yazı tiplerinin kaydında yüz bilgisi yok (masaüstü onu dosyadan
     okuyor). Sayfa dosyayı /font-file'dan alıp ortak ayrıştırıcıyla (src/shared/font-meta.js)
     okur ve kayda yazar. TTF/OTF okunur; WOFF ve WOFF2 sıkıştırılmış, burada açılamaz: aile adı
     dosya adından, kalınlık ekinden (Bold, Light…) çıkarılır. Açılışta ve geri yüklemeden sonra. */
  const WEIGHT_WORDS = [[/thin|hairline/i, 100], [/extra.?light|ultra.?light/i, 200], [/light/i, 300], [/medium/i, 500], [/semi.?bold|demi.?bold/i, 600], [/extra.?bold|ultra.?bold/i, 800], [/black|heavy/i, 900], [/bold/i, 700]];
  function metaFromName(name, id) {
    const base = String(name || id || '').replace(/\.[A-Za-z0-9]{2,6}$/, '');
    const m = /^(.*?)[\s_-]+((?:extra|ultra|semi|demi)?[\s_-]?(?:thin|hairline|light|regular|book|medium|bold|black|heavy)?[\s_-]?(?:italic|oblique)?)$/i.exec(base);
    const tail = m && m[2] ? m[2] : '';
    const family = (m && m[1] && tail ? m[1] : base).replace(/[_]+/g, ' ').trim() || String(id);
    let weight = 400;
    for (const [re, w] of WEIGHT_WORDS) if (re.test(tail)) { weight = w; break; }
    return { family, style: tail, weight, weightMin: weight, weightMax: weight, italic: /italic|oblique/i.test(tail), variable: false };
  }
  let fontFill = null;
  function fillFontMeta() {
    if (!native || fontFill) return fontFill;
    fontFill = (async () => {
      const M = window.SVFontMeta;
      const all = await request('fontLibList').catch(() => null);
      let n = 0;
      for (const it of Array.isArray(all) ? all : []) {
        if (!it || !it.id || it.family) continue;
        let meta = null;
        try {
          const r = await fetch('/font-file?id=' + encodeURIComponent(it.id), { cache: 'no-store' });
          const f = r.ok && M && M.faces ? M.faces(new Uint8Array(await r.arrayBuffer()))[0] : null;
          if (f && f.family) meta = { family: f.family, style: f.style || '', weight: f.weight, weightMin: f.weightMin, weightMax: f.weightMax, italic: !!f.italic, variable: !!f.variable, axes: Array.isArray(f.axes) ? f.axes : [] };
        } catch (e) { /* okunamadı: addan */ }
        try { await request('fontMetaSet', { id: it.id, meta: meta || metaFromName(it.name, it.id) }); n++; } catch (e) { /* kayıt yok */ }
      }
      const FR = window.SVFontRuntime;
      if (n && FR && FR.refresh) await FR.refresh();
    })().catch(() => {}).finally(() => { fontFill = null; });
    return fontFill;
  }
  if (native && typeof setTimeout === 'function') setTimeout(() => { fillFontMeta(); }, 2500);
  async function syncPcMedia() {
    scheduleFonts();
    if (!pc.on || !pc.cfg || !native || !PR() || !PR().missingMedia) return;
    if (pcMedia.busy) { pcMedia.again = true; return; }
    pcMedia.busy = true;
    try {
      if (!pcMedia.loaded) {
        pcMedia.loaded = true;
        const list = await request('libraryList', { key: 'media' }).catch(() => null);
        for (const it of Array.isArray(list) ? list : []) {
          if (it && it.id && it.file && !pcMedia.byId[it.id]) pcMedia.byId[it.id] = MEDIA_ORIGIN + encodeURIComponent(it.file);
        }
      }
      do {
        pcMedia.again = false;
        const drawn = Object.assign({}, pc.cfg, { scenes: null });
        const want = PR().missingMedia(drawn, pcMedia).filter((m) => !pcMedia.failed[m.id || m.file]);
        for (const m of want) {
          if (!pc.on) return;
          let r = null;
          try { r = await request('linkMediaFetch', { id: m.id, file: m.file }); } catch (e) { pcMedia.failed[m.id || m.file] = String((e && e.message) || 'failed'); }
          if (!r || !r.url) continue;
          if (m.id) pcMedia.byId[m.id] = r.url; else pcMedia.byRef[m.file] = r.url;
          if (pc.on) ev.config.emit(engineOf(viewCfg()));
        }
      } while (pcMedia.again && pc.on);
    } finally { pcMedia.busy = false; }
  }
  /* Telefonda seçilen video PC'ye: kitaplığa girer, kimliği döner. Katman telefonun adresi ve
     bu kimlikle yazılır; PC adresi kendi dosyasına çevirir (src/main/link-media.js). */
  function sendLogo(f) {
    if (!f || !f.uri) return Promise.reject(new Error('no-uri'));
    return request('linkUpload', { uri: f.uri, name: f.name || '', kind: 'logo' }).then((r) => new Promise((resolve, reject) => {
      if (!r || !r.key) { reject(new Error('failed')); return; }
      uploadWait.set(r.key, { resolve, reject });
    }));
  }
  function sendVideo(f) {
    if (!f || !f.uri) return Promise.reject(new Error('no-uri'));
    return request('linkUpload', { uri: f.uri, name: f.name || '', kind: 'video' }).then((r) => new Promise((resolve, reject) => {
      if (!r || !r.key) { reject(new Error('failed')); return; }
      uploadWait.set(r.key, { resolve, reject, url: f.url || '' });
    }));
  }
  /* Telefonun kitaplığındaki dosya PC'ye: PC'nin kitaplığında zaten varsa (yedekten ya da daha
     önce gönderildiği için) yeniden gönderilmez. item: { lib: media | logos | images, id, name, url }.
     PC'deki kimlik döner; katman ya da klip o kimlikle yazılır. */
  const pcSent = new Map(); // lib:id → PC'deki kimlik
  async function pcHas(kind, id) {
    for (let offset = 0; offset < 5000; offset += 200) {
      const r = await pcAsk('library.list', { kind, limit: 200, offset });
      const items = (r && r.ok && r.result && r.result.items) || [];
      if (items.some((x) => x && x.id === id)) return true;
      if (items.length < 200) return false;
    }
    return false;
  }
  async function sendLibrary(kind, item) {
    const it = item || {};
    if (!it.id || !it.lib) throw new Error('no-file');
    const key = it.lib + ':' + it.id;
    // "pc-…": PC'den inen video, kimliği PC'ninki
    const known = pcSent.get(key) || String(it.id);
    let id = (await pcHas(kind, known)) ? known : '';
    if (!id) {
      const r = await request('linkUpload', { lib: it.lib, id: it.id, name: it.name || '', kind });
      id = await new Promise((resolve, reject) => {
        if (!r || !r.key) { reject(new Error('failed')); return; }
        uploadWait.set(r.key, { resolve, reject, url: kind === 'video' ? it.url || '' : '' });
      });
      pcSent.set(key, id);
    } else if (kind === 'video' && it.url) pcMedia.byId[id] = it.url;
    return id;
  }
  /* Çizelge sesi: aynı parça parça aktarım. Bitince PC'nin sv-media adresi ve süresi. */
  function sendTimelineAudio(f) {
    if (!f || !f.uri) return Promise.reject(new Error('no-uri'));
    return request('linkUpload', { uri: f.uri, name: f.name || '', kind: 'audio', use: 'timeline' }).then((r) => new Promise((resolve, reject) => {
      if (!r || !r.key) { reject(new Error('failed')); return; }
      uploadWait.set(r.key, { resolve, reject, full: true });
    }));
  }
  function onUploadDone(u) {
    const w = u && uploadWait.get(u.key);
    if (!w || (u.state !== 'done' && u.state !== 'error' && u.state !== 'cancelled')) return;
    uploadWait.delete(u.key);
    if (w.full) {
      if (u.state === 'done' && u.result && u.result.url) w.resolve(u.result);
      else w.reject(new Error(u.error || u.state || 'failed'));
      return;
    }
    const id = u.state === 'done' && u.result && u.result.id;
    if (!id) { w.reject(new Error(u.error || u.state)); return; }
    if (w.url) pcMedia.byId[id] = w.url;
    w.resolve(String(id));
  }
  function pcAsk(op, args) {
    const t0 = Date.now();
    return request('linkRequest', { op, args: args || {} }).then((r) => {
      pc.rtt = Date.now() - t0;
      const out = r || { ok: false, error: 'failed' };
      if (out.ok === false && op !== 'state.get') ev.pcError.emit({ op, error: out.error || 'failed', detail: out.detail || '' });
      return out;
    }, (e) => {
      const out = { ok: false, error: String((e && e.message) || 'failed') };
      ev.pcError.emit({ op, error: out.error, detail: '' });
      return out;
    });
  }
  function emitTarget() { ev.target.emit(targetInfo()); }
  function targetInfo() {
    return {
      target: pc.on ? 'pc' : 'phone', wanted: pc.wanted, name: pc.name, state: pc.state, rtt: pc.rtt, standby: pc.standby, loading: pc.loading,
      audioSend, preview: previewMode, usePcAudio, playPc, pcGain, audioIn: pcIn, level: pc.level || '', readOnly: readOnly(), undo: undoStack.length, error: pc.error || '',
    };
  }
  async function pcLoad() {
    pc.loading = true;
    emitTarget();
    const r = await pcAsk('config.get');
    pc.loading = false;
    if (!r.ok || !r.result || !r.result.config) { emitTarget(); return false; }
    pc.cfg = r.result.config;
    pc.srv = Object.assign({}, pc.cfg);
    pc.rev = Number(r.result.rev) || 0;
    pc.writing = {};
    pc.deferred = {};
    const st = await pcAsk('state.get');
    pc.standby = !!(st.ok && st.result && st.result.standby);
    /* SÜRÜM KİLİDİ (plan §3.4): PC'nin ayar biçimi telefonun bildiğinden yeniyse düzenleme kapalı,
       izleme ve canlı denetim açık. Eski telefon yeni PC ayarını bozmasın. */
    const mine = window.SV && window.SV.defaultConfig ? Number(window.SV.defaultConfig().docVersion) || 0 : 0;
    pc.docNewer = !!(st.ok && st.result && mine && Number(st.result.docVersion) > mine);
    const lv = await pcAsk('live.get');
    if (lv.ok && lv.result) { pc.live = lv.result.show || null; pc.meter = lv.result.meter || null; }
    return true;
  }
  async function setTarget(t) {
    const want = t === 'pc';
    pc.wanted = want;
    try { localStorage.setItem(TARGET_KEY, want ? 'pc' : 'phone'); } catch (e) { /* depo yok */ }
    if (!want) { leavePc(); return targetInfo(); }
    if (pc.state !== 'connected') { emitTarget(); return targetInfo(); }
    if (!(await pcLoad())) return targetInfo();
    pc.on = true;
    ev.config.emit(engineOf(viewCfg()));
    pcMedia.failed = {};
    syncPcMedia();
    pcAsk('song.get').then((r) => { if (r && r.ok && pc.on) { applyPcSong(r.result); if (r.result && r.result.show !== undefined) applyPcShow(r.result.show, r.result.at); } });
    schedulePcPresets();
    pcHeld = '';
    paintPcHeld();
    setControlFocus(sheetOpen);
    syncAudio();
    emitTarget();
    clearInterval(pc.ping);
    // Gecikme göstergesi ve yedek rolü: beş saniyede bir kısa özet
    pc.ping = setInterval(() => {
      if (!pc.on) return;
      pcAsk('state.get').then((r) => { if (r.ok && r.result) { pc.standby = !!r.result.standby; emitTarget(); } });
    }, 5000);
    return targetInfo();
  }
  function leavePc() {
    const was = pc.on;
    flushDrag(true);
    pc.on = false;
    setControlFocus(false);
    clearInterval(pc.ping);
    if (was) ev.config.emit(engineView(config));
    if (was) {
      // Telefonun kendi kipinde PC'nin basılı efektleri ve parçası kalmaz
      pcHeld = '';
      ev.momentaryFx.emit([]);
      ev.showClock.emit(ownShow);
      if (pcSong) { pcSong = null; songArmed = false; restoreOwnSong(); }
    }
    syncAudio();
    emitTarget();
  }
  function onLinkState(v) {
    const st = (v && v.state) || 'idle';
    pc.state = st;
    pc.error = (v && v.error) || '';
    if (v && v.pc && typeof v.pc === 'object') {
      if (v.pc.id) pc.id = String(v.pc.id);
      if (v.pc.name) pc.name = String(v.pc.name);
    }
    if (v && Number.isFinite(Number(v.audioDelayMs))) pc.audioDelayMs = Math.max(0, Math.min(2500, Math.round(Number(v.audioDelayMs))));
    const was = pc.lastState;
    pc.lastState = st;
    pc.level = (v && v.level) || pc.level || '';
    if (st !== 'connected' && pc.on) leavePc(); // PC'ye ulaşılamıyor: telefonun kendi kipi
    else if (st === 'connected' && pc.wanted && !pc.on) setTarget('pc');
    else emitTarget();
    // Bağlanınca "PC'ye gönder" kaldığı yerden; kopunca bilgisayarın sesi beklenmez
    if (st !== was && (st === 'connected' || was === 'connected')) {
      if (st !== 'connected') { watching = false; clearPcPresets(); }
      else { schedulePcPresets(); pcFonts.failed = {}; scheduleFonts(); }
      syncAudio();
    }
  }
  const evLog = []; // son ayar olayları (tanılama: sürüm ve anahtarlar)
  /* PC'de basılı anlık efektler (Canlı özeti `held`) telefonun çizdiği PC sahnesinde de görünür.
     Yalnız değişince motora gider. */
  /* Gösteri saati (zaman çizelgesi): PC hedefindeyken PC'nin çıpası; dönünce telefonunki. */
  let ownShow = null;
  function applyPcShow(anchor, at) {
    if (at) noteSkew(at);
    if (!pc.on) return;
    ev.showClock.emit(lagClock(toPhoneTime(anchor, ['epoch']), syncLagMs(true)) || null);
  }
  let pcHeld = '';
  function paintPcHeld() {
    if (!pc.on) return;
    const list = pc.live && Array.isArray(pc.live.held) ? pc.live.held.map(String) : [];
    const key = list.join(',');
    if (key === pcHeld) return;
    pcHeld = key;
    ev.momentaryFx.emit(list);
  }
  function onLinkEvent(m) {
    if (!m || !m.ev) return;
    if (m.ev === 'config') {
      evLog.push([m.rev, Object.keys(m.patch || {}).join(','), pc.rev]);
      if (evLog.length > 20) evLog.shift();
      if (!pc.cfg || !PR()) return;
      if (m.delta && typeof m.delta === 'object') {
        /* Büyük anahtarın farkı (PC json-delta): tabanı PC'nin bir önceki değeri. Uygulanamazsa
           (taban yok ya da sıra kaçtı) ayar baştan çekilir. */
        const J = window.SVJsonDelta;
        const patch = Object.assign({}, m.patch || {});
        for (const k of Object.keys(m.delta)) {
          const v = J && pc.srv && m.rev === pc.rev + 1 ? J.apply(pc.srv[k], m.delta[k]) : null;
          if (v == null) { pcLoad().then((ok) => { if (ok && pc.on) { ev.config.emit(engineOf(viewCfg())); syncPcMedia(); } }); return; }
          patch[k] = v;
        }
        m = Object.assign({}, m, { patch });
      }
      if (pc.srv && m.rev === pc.rev + 1) for (const k of Object.keys(m.patch || {})) pc.srv[k] = m.patch[k];
      const r = PR().applyEvent(pc, m, Date.now(), 600);
      if (r.refetch) { pcLoad().then((ok) => { if (ok && pc.on) { ev.config.emit(engineOf(viewCfg())); syncPcMedia(); } }); return; }
      if (r.stale) return;
      pc.cfg = r.cfg;
      pc.rev = r.rev;
      if (pc.on && Object.keys(r.patch).length) { ev.configPatch.emit(pcEnginePatch(r.patch)); syncPcMedia(); }
      if (pc.deferred) for (const k of r.superseded || []) delete pc.deferred[k];
      if (Object.keys(r.deferred).length) {
        pc.deferred = Object.assign(pc.deferred || {}, r.deferred);
        scheduleSettle();
      }
    } else if (m.ev === 'live') {
      pc.live = m.show || null;
      ev.pcLive.emit(pc.live);
      paintPcHeld();
    } else if (m.ev === 'song') {
      if (wantsPcSong()) applyPcSong(m);
      else rememberPcLyrics(m);
      if (m.show !== undefined) applyPcShow(m.show, m.at);
    } else if (m.ev === 'presets') {
      schedulePcPresets();
    } else if (m.ev === 'clock') {
      applyPcShow(m.anchor, m.at);
    } else if (m.ev === 'meter') {
      pc.meter = m.meter || null;
      ev.pcMeter.emit(pc.meter);
    } else if (m.ev === 'export') {
      ev.pcExport.emit(m.p || null);
    } else if (m.ev === 'updates') {
      // Bilgisayarın güncelleme durumu (salt okunur; kurulum PC'de)
      ev.pcUpdates.emit(m.state || null);
    }
  }
  /* ---- SES VE ÖNİZLEME (B4/B5) ----
     "PC'ye gönder": telefonun sesi (çalar, yakalama, mikrofon) bilgisayarın ses girişi olur; çalan
     parça ve kapak da gider. Önizleme (hedef PC iken): "akıcı" telefon PC'nin ayarını kendi
     motoruyla PC'nin sesiyle çizer; "gerçek" PC'nin gösterdiği kare (JPEG, saniyede ~4);
     "kapalı" PC'nin ayarı telefonun kendi sesiyle. Telefonun sesi PC'ye giderken akıcı kip
     telefonun kendi sesini kullanır (aynı ses; döngü olmasın). */
  const AUDIO_KEY = 'sv-link-audio';
  const PREVIEW_KEY = 'sv-link-preview';
  let audioSend = false;
  let previewMode = 'smooth';
  try { audioSend = localStorage.getItem(AUDIO_KEY) === '1'; } catch (e) { /* */ }
  try { const v = localStorage.getItem(PREVIEW_KEY); if (v === 'image' || v === 'off' || v === 'smooth') previewMode = v; } catch (e) { /* */ }
  let watching = false;
  let usePcAudio = false;
  try { usePcAudio = localStorage.getItem('sv-link-pc-audio') === '1'; } catch (e) { /* */ }
  let playPc = false;
  try { playPc = localStorage.getItem('sv-link-pc-play') === '1'; } catch (e) { /* */ }
  let pcIn = { known: false, enabled: false, play: false, fallback: true, delayMs: 0, gain: 1, lossless: false, syncDelay: true, state: '', name: '' };
  let songArmed = false;
  wantsPcSong = () => pc.state === 'connected' && !audioSend && (pc.on || usePcAudio || playPc);
  /* Görüntü PC sesini ne zaman izler. Hedef bu telefonken bağlantı tek başına yetmez. */
  function followPcAudio() {
    if (IS_OUT) return true; // hangi sesin geleceğine telefonun sayfası karar verdi
    if (audioSend || pc.state !== 'connected') return false;
    return !(pc.on && previewMode !== 'smooth') && (pc.on || usePcAudio || playPc);
  }
  function releasePcListen() {
    pcAudioUntil = 0;
    clearTimeout(pcAudioTimer);
    pcAudioTimer = 0;
    if (timelineHold || state.source !== 'pc') return;
    state.source = 'demo';
    ev.audioStatus.emit(state.audioStatus || { source: '', state: 'stopped' });
    const live = window.SVShellTimelineAudio;
    if (live && live.syncSource) live.syncSource();
  }
  // Kayıt yoksa %100: Number(null) 0'dır, yeni kurulumda PC'nin sesi sıfırla çarpılıyordu
  let pcGain = 1;
  try { const raw = localStorage.getItem('sv-link-pc-gain'); const g = Number(raw); if (raw !== null && raw !== '' && Number.isFinite(g)) pcGain = Math.max(0, Math.min(2, Math.round(g * 100) / 100)); } catch (e) { /* */ }
  let pcPresetSig = '';
  let pcPresetIds = [];
  let presetPullTimer = 0;
  let presetPullBusy = false;
  let presetPullAgain = false;
  function schedulePcPresets() {
    if (pc.state !== 'connected') return;
    clearTimeout(presetPullTimer);
    presetPullTimer = setTimeout(() => { presetPullTimer = 0; pullPcPresets(); }, 200);
  }
  function applyPcPresetList(items) {
    const S = window.SVPresets;
    if (!S || typeof S.setSession !== 'function') return;
    const sig = items.map((p) => String(p.id) + ':' + (p.updatedAt || 0) + ':' + String((p && (p.shader || p.source)) || '').length).join('\n');
    if (sig === pcPresetSig) return;
    pcPresetSig = sig;
    const prev = pcPresetIds;
    S.setSession(items);
    pcPresetIds = items.map((p) => String(p.id));
    const drop = prev.filter((id) => pcPresetIds.indexOf(id) < 0);
    ev.presetsDelta.emit({ upsert: items, remove: drop, gen: Date.now() });
  }
  function clearPcPresets() {
    clearTimeout(presetPullTimer);
    presetPullTimer = 0;
    pcPresetSig = '';
    const drop = pcPresetIds;
    pcPresetIds = [];
    const S = window.SVPresets;
    if (S && typeof S.setSession === 'function') S.setSession([]);
    if (drop.length) ev.presetsDelta.emit({ upsert: [], remove: drop, gen: Date.now() });
  }
  function pullPcPresets() {
    if (pc.state !== 'connected') return;
    if (presetPullBusy) { presetPullAgain = true; return; }
    presetPullBusy = true;
    pcAsk('presets.user', {}).then((r) => {
      presetPullBusy = false;
      if (pc.state !== 'connected') { clearPcPresets(); return; }
      const items = r && r.ok && r.result && Array.isArray(r.result.items) ? r.result.items : [];
      applyPcPresetList(items);
      if (presetPullAgain) { presetPullAgain = false; pullPcPresets(); }
    }, () => { presetPullBusy = false; });
  }
  function takeAudioIn(ai) {
    if (!ai || typeof ai !== 'object') return;
    const delay = Number(ai.delayMs);
    pcIn = {
      known: true,
      enabled: !!ai.enabled,
      play: ai.play === true,
      fallback: ai.fallback !== false,
      delayMs: Number.isFinite(delay) ? Math.max(0, Math.min(500, Math.round(delay))) : 0,
      gain: window.SVLinkPhone ? window.SVLinkPhone.clampGain(ai.gain == null ? 1 : ai.gain) : 1,
      lossless: ai.lossless === true,
      syncDelay: ai.syncDelay !== false,
      state: typeof ai.state === 'string' ? ai.state : '',
      name: typeof ai.name === 'string' ? ai.name : '',
    };
    request('linkAudioMode', { lossless: pcIn.lossless }).catch(() => {});
    if (Number.isFinite(Number(ai.audioDelayMs))) {
      const n = Math.max(0, Math.min(2500, Math.round(Number(ai.audioDelayMs))));
      if (n !== pc.watchDelayMs) {
        pc.watchDelayMs = n;
        if (pcSong) pcSong.audioDelayMs = n;
        if (wantsPcSong() && pcSong) applyPcSong(pcSong);
      }
    }
  }
  let shotTimer = 0;
  let shotBusy = false;
  function syncAudio() {
    const on = pc.state === 'connected';
    request('linkAudioSend', { on: on && audioSend }).catch(() => {});
    request('linkAudioGain', { gain: pcGain }).catch(() => {});
    if (on && audioSend) {
      const args = { on: true };
      if (pcIn.known) { args.play = pcIn.play; args.fallback = pcIn.fallback; args.delayMs = pcIn.delayMs; args.gain = pcIn.gain; args.lossless = pcIn.lossless; args.syncDelay = pcIn.syncDelay; }
      pcAsk('audio.bridge', args).then((r) => { if (r && r.ok && r.result) { takeAudioIn(r.result); emitTarget(); } pcNowPlaying(nowPlaying, true); });
    }
    /* Hedef PC ve akıcı önizleme: görüntü PC sesini izler. Hedef bu telefon:
       yalnız "PC'nin sesini kullan" ya da hoparlör anahtarı açıksa. Ekran
       görüntüsü önizlemesi motoru örtüyor; orada ham ses gerekmez. */
    const watch = followPcAudio();
    if (watch !== watching) {
      watching = watch;
      request('linkAudioWatch', { on: watch }).catch(() => {});
      if (pc.state === 'connected') pcAsk('audio.watch', { on: watch });
      if (!watch) releasePcListen();
    }
    request('linkAudioPlay', { on: !!(playPc && watch) }).catch(() => {});
    const follow = wantsPcSong();
    if (follow && !songArmed) {
      songArmed = true;
      pcAsk('song.get').then((r) => { if (r && r.ok && wantsPcSong()) applyPcSong(r.result); });
    } else if (!follow && songArmed) {
      songArmed = false;
      if (pcSong) { pcSong = null; restoreOwnSong(); }
    }
    clearInterval(shotTimer);
    shotTimer = 0;
    if (pc.on && previewMode === 'image') shotTimer = setInterval(pcShot, 250);
    else ev.pcShot.emit(null);
  }
  function pcShot() {
    if (shotBusy || !pc.on || document.visibilityState === 'hidden') return;
    shotBusy = true;
    pcAsk('preview.get').then((r) => {
      shotBusy = false;
      if (r && r.ok && r.result && r.result.jpeg && pc.on && previewMode === 'image') ev.pcShot.emit({ src: 'data:image/jpeg;base64,' + r.result.jpeg, width: r.result.width, height: r.result.height });
    });
  }
  /* PC'deki "Telefonun Sesini Ses Girişi Yap" anahtarı ile bu anahtar aynı şeyi söyler:
     bağlıyken PC'nin durumu beş saniyede bir okunur (state.get audioIn); PC'de açılınca telefon
     göndermeye başlar, kapanınca ya da başka telefon seçilince durur. */
  function followPcAudioIn(ai) {
    if (!ai || typeof ai !== 'object' || pc.state !== 'connected') return;
    const before = JSON.stringify(pcIn);
    takeAudioIn(ai);
    if (JSON.stringify(pcIn) !== before) emitTarget(); // PC'de değişti: açık sayfa da görsün
    const want = ai.mine === true;
    if (want === audioSend || Date.now() - audioLocalAt < 8000) return; // telefondaki değişiklik PC'ye henüz yazılıyor
    audioSend = want;
    try { localStorage.setItem(AUDIO_KEY, audioSend ? '1' : '0'); } catch (e) { /* */ }
    syncAudio();
    emitTarget();
  }
  // Sınama ortamında (vm) zamanlayıcı yok: yalnız gerçek sayfada
  if (typeof setInterval === 'function') setInterval(() => {
    if (pc.state !== 'connected' || document.visibilityState === 'hidden' && !audioSend) return;
    pcAsk('state.get').then((r) => { if (r && r.ok && r.result) followPcAudioIn(r.result.audioIn); }, () => {});
  }, 5000);
  let audioLocalAt = 0;
  async function setAudioSend(on) {
    audioLocalAt = Date.now();
    audioSend = !!on;
    try { localStorage.setItem(AUDIO_KEY, audioSend ? '1' : '0'); } catch (e) { /* */ }
    if (!audioSend && pc.state === 'connected') await pcAsk('audio.bridge', { on: false });
    syncAudio();
    emitTarget();
    return targetInfo();
  }
  async function setAudioIn(patch) {
    audioLocalAt = Date.now();
    const args = Object.assign({ on: true, play: !!pcIn.play, fallback: pcIn.fallback !== false, delayMs: pcIn.delayMs || 0, gain: pcIn.gain == null ? 1 : pcIn.gain, lossless: !!pcIn.lossless, syncDelay: pcIn.syncDelay !== false }, patch || {});
    const r = await pcAsk('audio.bridge', args);
    if (r && r.ok && r.result) takeAudioIn(r.result);
    emitTarget();
    return targetInfo();
  }
  function setPreview(mode) {
    previewMode = mode === 'image' || mode === 'off' ? mode : 'smooth';
    try { localStorage.setItem(PREVIEW_KEY, previewMode); } catch (e) { /* */ }
    syncAudio();
    emitTarget();
    return targetInfo();
  }
  /* Çalan parça → PC (yalnız "PC'ye gönder" açıkken). Kapak küçülene kadar
     "gitti" sayılmaz; aksi halde bir sonraki parçaya kadar boş kalıyordu.
     Konum çalarken iki saniyede bir tazelenir: tek çıpa iki saati kaydırıyordu. */
  let npSent = { key: '', at: 0, playing: null, artKey: '' };
  function pcNowPlaying(np, force) {
    if (!audioSend || pc.state !== 'connected' || !np) return;
    const key = np.has ? np.title + '|' + np.artist + '|' + np.album : '';
    const now = Date.now();
    const needArt = !!(np.has && np.artwork && npSent.artKey !== key);
    if (!force && !needArt && key === npSent.key && np.playing === npSent.playing && now - npSent.at < 2000) return;
    const send = (art) => {
      const lag = pcIn.lossless && pcIn.syncDelay !== false ? (Number(pc.audioDelayMs) || 0) : 0;
      const age = np.playing && Number(np.updated) > 0 ? Math.max(0, Date.now() - Number(np.updated)) / 1000 : 0;
      const livePos = (Number(np.position) || 0) + age;
      const args = { has: !!np.has, title: np.title || '', artist: np.artist || '', album: np.album || '', position: Math.max(0, livePos - (np.playing ? lag / 1000 : 0)), duration: Number(np.duration) || 0, playing: !!np.playing, app: np.app || '' };
      if (art) args.artwork = art;
      npSent = { key, at: Date.now(), playing: np.playing, artKey: art ? key : (key === npSent.key ? npSent.artKey : '') };
      pcAsk('nowplaying.set', args).then((r) => { if (art && !(r && r.ok)) npSent.artKey = ''; }, () => { if (art) npSent.artKey = ''; });
    };
    const ship = () => {
      if (needArt) shrinkArt(np.artwork).then(send, () => { npSent.at = 0; });
      else send(null);
    };
    if (pcIn.lossless && pcIn.syncDelay !== false) {
      request('linkStatus').then((v) => {
        if (v && Number.isFinite(Number(v.audioDelayMs))) pc.audioDelayMs = Math.max(0, Math.min(2500, Math.round(Number(v.audioDelayMs))));
      }, () => {}).then(ship);
      return;
    }
    ship();
  }
  if (typeof setInterval === 'function') setInterval(() => {
    if (audioSend && nowPlaying && nowPlaying.playing) pcNowPlaying(nowPlaying);
  }, 2000);
  function shrinkArt(src) {
    return new Promise((resolve, reject) => {
      if (typeof Image === 'undefined' || typeof document === 'undefined' || !document.createElement) { reject(new Error('no-canvas')); return; }
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 512 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.width * k));
        cv.height = Math.max(1, Math.round(img.height * k));
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        let out = cv.toDataURL('image/jpeg', 0.8);
        if (out.length > 190 * 1024) out = cv.toDataURL('image/jpeg', 0.5);
        if (out.length > 190 * 1024) { reject(new Error('too-big')); return; }
        resolve(out);
      };
      img.onerror = () => reject(new Error('bad-image'));
      img.src = src;
    });
  }

  // Telefonun yazımı sürerken gelen PC değerleri: yazım durunca uygulanır
  let settleTimer = 0;
  function scheduleSettle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      if (!pc.cfg || !PR()) return;
      const r = PR().settle(pc, Date.now(), 600);
      pc.cfg = r.cfg;
      pc.deferred = r.deferred;
      if (pc.on && Object.keys(r.patch).length) { ev.configPatch.emit(pcEnginePatch(r.patch)); syncPcMedia(); }
      if (Object.keys(r.deferred).length) scheduleSettle();
    }, 650);
  }
  ev.link.add(onLinkState);
  ev.linkEvent.add(onLinkEvent);
  /* Açılışta durum: uygulama kayıtlı bilgisayara sayfa kurulmadan bağlanmış olabilir (olay
     kaçmış olur). Kabuk hedefi ilk sorduğunda bir kez okunur. */
  function syncLink() {
    if (pc.synced || !native) return;
    pc.synced = true;
    request('linkStatus').then(onLinkState).catch(() => { pc.synced = false; });
  }

  /* Yazım: sürüklerken (patch) saniyede en çok ~16 ara yama, son dokunuştan 350 ms sonra
     kesin yazım (final). Sahne işlemleri sırayla. */
  /* Düzenleme kapalı mı: PC'nin ayarı daha yeni biçimde ya da cihazın düzeyi düzenlemenin altında
     (izle/kumanda). O zaman yazım yollanmaz; düzenleyici PC'nin değerine geri çizilir ve bir kez
     söylenir. Eskiden kumanda düzeyinde kaydırıcı sürüklemek saniyede ~16 reddedilen yama ve her
     biri için bildirim demekti. */
  function readOnly() {
    if (pc.docNewer) return 'doc-newer';
    const lv = pc.level || '';
    return lv && lv !== 'edit' && lv !== 'full' ? 'not-allowed' : '';
  }
  let roNoted = 0;
  /* GERİ AL (plan §4.4): telefonun son 20 kesin yazımının ters yaması. */
  const undoStack = [];
  function pushUndo(prev) {
    undoStack.push(prev);
    if (undoStack.length > 20) undoStack.shift();
    emitTarget();
  }
  function undoLast() {
    const prev = undoStack.pop();
    emitTarget();
    if (!prev || !pc.on || readOnly()) return false;
    pc.cfg = Object.assign({}, pc.cfg, prev);
    ev.config.emit(engineOf(viewCfg()));
    serial('config.patch', { patch: prev, final: true });
    return true;
  }
  function pcWrite(next, final) {
    const d = PR().diff(viewCfg(), next);
    if (Object.keys(d.local).length) patchConfig(d.local); // tema telefonun: kilitliyken de
    const ro = readOnly();
    if (ro && (Object.keys(d.patch).length || d.ops.length || d.apply)) {
      const t = Date.now();
      if (t - roNoted > 4000) { roNoted = t; ev.pcError.emit({ op: 'config.patch', error: ro, detail: '' }); }
      // Sahne çağırmak kumanda işi: kilitliyken de olur
      if (d.apply) serial('scene.apply', { id: d.apply });
      ev.config.emit(engineOf(viewCfg()));
      return;
    }
    if (final && Object.keys(d.patch).length) {
      if (Object.keys(dragPrev).length) flushDrag(true); // yarım kalan sürükleme kendi adımıyla
      const prev = {};
      for (const k of Object.keys(d.patch)) prev[k] = pc.cfg[k] === undefined ? null : JSON.parse(JSON.stringify(pc.cfg[k]));
      pushUndo(prev);
    }
    const keys = Object.keys(d.patch);
    if (keys.length) {
      const t = Date.now();
      // Sürükleme tek geri alma adımıdır: anahtarların sürükleme başındaki değeri
      if (!final) for (const k of keys) if (!(k in dragPrev)) dragPrev[k] = pc.cfg[k] === undefined ? null : JSON.parse(JSON.stringify(pc.cfg[k]));
      for (const k of keys) pc.writing[k] = t;
      pc.cfg = Object.assign({}, pc.cfg, d.patch);
      ev.configPatch.emit(pcEnginePatch(d.patch));
      syncPcMedia();
      pc.drag = Object.assign(pc.drag || {}, d.patch);
      if (final) flushDrag(true);
      else {
        if (!pc.dragTimer) pc.dragTimer = setTimeout(() => { pc.dragTimer = 0; flushDrag(false); }, 60);
        clearTimeout(pc.finalTimer);
        pc.finalTimer = setTimeout(() => flushDrag(true), 350);
      }
    }
    if (d.apply) serial('scene.apply', { id: d.apply });
    for (const o of d.ops) serial(o.op, o.args);
  }
  let dragSent = {};
  let dragPrev = {};
  function flushDrag(final) {
    if (final) { clearTimeout(pc.finalTimer); pc.finalTimer = 0; clearTimeout(pc.dragTimer); pc.dragTimer = 0; }
    const p = pc.drag;
    if (final) {
      // Kesin yazım: sürükleme boyunca değişen bütün anahtarların son hâli
      const all = Object.assign({}, dragSent, p || {});
      const prev = dragPrev;
      dragSent = {};
      dragPrev = {};
      pc.drag = null;
      if (Object.keys(prev).length) pushUndo(prev);
      if (!Object.keys(all).length) return;
      const out = {};
      for (const k of Object.keys(all)) out[k] = pc.cfg[k];
      serial('config.patch', { patch: out, final: true });
      return;
    }
    if (!p) return;
    pc.drag = null;
    Object.assign(dragSent, p);
    sendPatch({ patch: p, final: false });
  }
  function serial(op, args) {
    pc.queue = pc.queue.then(() => (op === 'config.patch' ? sendPatch(args) : pcAsk(op, args))).catch(() => {});
    return pc.queue;
  }
  /* AYAR YAZIMI: büyük zaman çizelgesi bütün olarak değil, PC'nin son onayladığı değerden farkla
     gider (timeline.apply, json-delta.js). PC uygulayamazsa ('stale', eski PC'de 'unknown-op')
     bütün değer gider. Bir klibi kaydırmak 550 KB yerine birkaç yüz bayt; büyük çizelge bağlantı
     sınırına takılmaz. */
  const DELTA_MIN = 32 * 1024;
  function sendPatch(args) {
    const J = window.SVJsonDelta;
    const p = args && args.patch;
    if (!J || !p || p.timeline === undefined || !pc.srv || pc.srv.timeline == null) return pcAsk('config.patch', args);
    const whole = J.size(p.timeline);
    if (whole < DELTA_MIN) return pcAsk('config.patch', args);
    const ops = J.diff(pc.srv.timeline, p.timeline);
    if (!ops || J.size(ops) * 2 >= whole) return pcAsk('config.patch', args);
    const rest = Object.assign({}, p);
    delete rest.timeline;
    const first = Object.keys(rest).length ? pcAsk('config.patch', Object.assign({}, args, { patch: rest })) : Promise.resolve({ ok: true });
    return first.then(() => (ops.length ? pcAsk('timeline.apply', { ops, final: args.final !== false }) : { ok: true })).then((r) => {
      if (r && r.ok) return r;
      return pcAsk('config.patch', Object.assign({}, args, { patch: { timeline: p.timeline } }));
    });
  }

  window.SVAndroid = Object.freeze({
    config: Object.freeze({
      get: () => viewCfg(),
      set: (c) => (pc.on ? pcWrite(c, true) : setConfig(c)),
      patch: (p) => (pc.on ? pcWrite(Object.assign({}, viewCfg(), p), false) : patchConfig(p)),
      flush: () => { if (pc.on) flushDrag(true); return profile.flush(); },
      ready: () => profile.load(),
      /** Telefonun kendi ayarı (hedef PC iken de): tema, güç ve ses seçimi gibi telefona ait şeyler */
      local: () => config,
      /** Telefonun kendi ayarına yazar, hedef PC iken de (ilk açılış durumu PC'ye gitmez, #1118) */
      patchLocal: (p) => patchConfig(p),
      /** Ayarın burada çizilebilir hali: PC'nin video adresleri telefona inen kopyalarla değişir */
      playable: (c) => (pc.on ? localMedia(c) : c),
      /** Profil bu açılışta yeni mi kuruldu (settings.json yoktu). Okunamayıp kenara alınan
         dosya "yeni" sayılmaz: kullanıcının profili vardı. Yüklenmeden önce null. */
      firstRun: () => (profile.state.loaded && !profile.state.readError ? !!(profile.state.fresh && !profile.state.broken) : null),
    }),
    /* Hedef: 'phone' ya da 'pc' (PC bağlantısı). Canlı sayfası PC'nin canlı özetini okur ve
       kumanda işlemlerini doğrudan yollar (docs/PHONE-LINK.md "Operations"). */
    target: Object.freeze({
      get: () => { syncLink(); return targetInfo(); },
      set: (t) => setTarget(t),
      onChange: (cb) => ev.target.add(cb),
    }),
    pc: Object.freeze({
      request: (op, args) => pcAsk(op, args),
      live: () => pc.live,
      meter: () => pc.meter,
      onLive: (cb) => ev.pcLive.add(cb),
      onMeter: (cb) => ev.pcMeter.add(cb),
      onError: (cb) => ev.pcError.add(cb),
      /** Basılı anlık efektler (Canlı sekmesi). Kira uygulamada yenilenir; basılıyken saniyede bir çağrılmalı. */
      hold: (list) => request('linkHeld', { list: Array.isArray(list) ? list : [] }),
      /** "PC'ye gönder": telefonun sesi ve çalan parçası bilgisayarın girişi (tam düzey) */
      audioSend: (on) => setAudioSend(on),
      /** Önizleme kipi: 'smooth' | 'image' | 'off' */
      preview: (mode) => setPreview(mode),
      /** "Gerçek görüntü" karesi: { src, width, height } ya da null */
      onShot: (cb) => ev.pcShot.add(cb),
      /** Telefonun kendi çizimi PC'nin T-bar karışımını izlesin (arm / move / end / cancel). */
      tbarLocal: (m) => { if (m && m.phase) ev.tbar.emit(m); },
      /** Hedef "Bu telefon"ken telefonun sahnesi PC'nin sesiyle sürülsün mü */
      usePcAudio: (on) => { usePcAudio = !!on; try { localStorage.setItem('sv-link-pc-audio', usePcAudio ? '1' : '0'); } catch (e) { /* */ } syncAudio(); emitTarget(); return targetInfo(); },
      /** PC'de çalan sesi telefonun hoparlöründen de çal. Gönderim açıkken kapalı kalır. */
      playPcAudio: (on) => { playPc = !!on; try { localStorage.setItem('sv-link-pc-play', playPc ? '1' : '0'); } catch (e) { /* */ } syncAudio(); emitTarget(); return targetInfo(); },
      playPcGain: (v) => {
        pcGain = window.SVLinkPhone ? window.SVLinkPhone.clampGain(v) : 1;
        try { localStorage.setItem('sv-link-pc-gain', String(pcGain)); } catch (e) { /* */ }
        request('linkAudioGain', { gain: pcGain }).catch(() => {});
        emitTarget();
        return targetInfo();
      },
      /** PC'deki telefon sesi ayarları: hoparlör, yedek giriş, görüntü gecikmesi. */
      audioIn: (patch) => setAudioIn(patch),
      /** Telefonun son PC değişikliğini geri al (en çok 20) */
      undo: () => undoLast(),
      /** PC'ye dosya: önce seçici (kind: video | logo | lyrics | milk | audio), sonra gönderim */
      pick: (kind) => request('linkPick', { kind }),
      upload: (file, kind) => request('linkUpload', { uri: file.uri, name: file.name || '', kind }),
      /** Telefonda seçilen videoyu PC'nin kitaplığına yollar; bitince PC'deki kimlik (katmanın `libraryId`'si). */
      sendVideo: (file) => sendVideo(file),
      /** Galerideki resmi PC logo kitaplığına yollar; bitince kitaplık kimliği. */
      sendLogo: (file) => sendLogo(file),
      /** Telefonun kitaplığındaki video ya da resim PC'nin kitaplığına (varsa gönderilmez); PC'deki kimlik. */
      sendLibrary: (kind, item) => sendLibrary(kind, item),
      /** Çizelgeye konacak ses: PC'ye gider, dönen adres klibin kaynağıdır. */
      sendTimelineAudio: (file) => sendTimelineAudio(file),
      cancelUpload: (key) => request('linkUploadCancel', { key }),
      onUpload: (cb) => ev.pcUpload.add(cb),
      /** PC'nin videosu telefona iniyor: { key, name, size, got, state: begin | sending | done | error } */
      onDownload: (cb) => ev.pcDownload.add(cb),
      onExport: (cb) => ev.pcExport.add(cb),
      /** Bilgisayarın güncelleme durumu (değişince `updates` olayıyla da gelir) */
      onUpdates: (cb) => ev.pcUpdates.add(cb),
      /** Telefonun KENDİ ayarına yazar (hedef PC iken de; ör. PC'deki sahneyi telefona kopyalamak) */
      copyToPhone: (c) => { if (!c || typeof c !== 'object') return; config = c; profile.save(c); if (!pc.on) ev.config.emit(engineView(c)); },
      /** Tanılama (sınama betikleri): aynanın sürümü, bekleyen ve yazılan anahtarlar, son olaylar */
      debug: () => ({ rev: pc.rev, deferred: Object.keys(pc.deferred || {}), writing: pc.writing, events: evLog.slice(), on: pc.on }),
    }),
    /* Çalan parça: uygulama içi çalar ya da (bildirim erişimiyle) başka uygulamalar. */
    /* PC bağlantısı (docs/PHONE-LINK.md). Ağ, şifreleme ve anahtarlar uygulamada; sayfa yalnız
       durumu görür ve istek yollar. */
    link: Object.freeze({
      status: () => request('linkStatus'),
      pairQr: (qr) => request('linkPairQr', { qr }),
      pairCode: (host, port, code) => request('linkPairCode', { host, port, code }),
      connect: (pc) => request('linkConnect', { pc }),
      disconnect: () => request('linkDisconnect'),
      cancel: () => request('linkDisconnect'),
      forget: (pc) => request('linkForget', { pc }),
      setAuto: (pc, on) => request('linkAuto', { pc, on: !!on }),
      request: (op, args) => request('linkRequest', { op, args: args || {} }),
      discover: (on) => request('linkDiscover', { on: !!on }),
      qrFrame: (w, h, data) => request('linkQrFrame', { w, h, data }),
      onState: (cb) => ev.link.add(cb),
      onEvent: (cb) => ev.linkEvent.add(cb),
    }),
    nowPlaying: Object.freeze({
      current: () => (timelineHold && timelineNp && timelineNp.has ? timelineNp : (pcSongOn() && pcSongNp ? pcSongNp : nowPlaying)),
      /** Yalnız başka uygulamalardan gelen (medya oturumu); kart ve sınama için. */
      system: () => systemNow,
      /* Durumun içindeki parça da uygulanır. Olay sayfa hazır olmadan
         düşmüşse kart boş kalıyor, PC'ye giden kopya duruyordu. */
      status: () => request('nowPlayingStatus').then((s) => {
        const st = s && s.state;
        if (st && (st.has || st.ended)) onMediaSession(st);
        return s;
      }),
      openAccess: () => request('nowPlayingAccess'),
      onChange: (cb) => ev.nowPlaying.add(cb),
    }),
    /* Masaüstü yedeğinden gelen logo ve video kitaplıkları (Kitaplık → Medya). */
    libraries: Object.freeze({
      list: (key) => request('libraryList', { key }),
      logo: (id) => request('logoLibRead', { id }),
      importImage: (item) => request('imageLibImport', { name: (item && item.name) || '', dataUrl: (item && item.dataUrl) || '' }),
      remove: (key, id) => request('libraryRemove', { key, id }),
      importVideo: (item) => request('libraryTake', { uri: (item && item.uri) || '', name: (item && item.name) || '' }),
      importFiles: async () => {
        const r = (await request('libraryImport')) || {};
        const up = Array.isArray(r.upsert) ? r.upsert : [];
        if (up.length) ev.presetsDelta.emit({ upsert: up, remove: [], gen: Number(r.gen) || 0 });
        return r;
      },
    }),
    /* Şarkı sözü kitaplığı ve otomatik bulma (Kitaplık → Sözler, Ayarlar). */
    lyrics: Object.freeze({
      list: () => request('lyricsLibList'),
      read: (id) => request('lyricsLibRead', { id }),
      import: () => request('lyricsLibImport'),
      add: (item) => request('lyricsLibAdd', item || {}),
      update: (id, patch) => request('lyricsLibUpdate', { id, patch }),
      remove: (id) => request('lyricsLibRemove', { id }),
      clearCache: () => request('lyricsCacheClear').then((r) => { lyricsSig = ''; if (lyricsAuto) { lyricsAuto = null; emitLyrics(); } lookupLyrics(nowPlaying); return r; }),
      auto: () => lyricsAuto,
      follows: () => followsLyrics(config),
    }),
    /* Ses kaynağı (HOST.md "Shell surface"): capture, mic, visualizer. */
    audio: Object.freeze({
      start: (source) => request('audioStart', { source }),
      stop: () => request('audioStop'),
      status: () => (timelineHold ? { source: 'timeline', state: 'running' } : (pcAudioLive() ? { source: 'pc', state: 'running' } : state.audioStatus)),
      silent: () => state.silent,
      onStatus: (cb) => ev.audioStatus.add(cb),
      onSilence: (cb) => ev.silence.add(cb),
      /* Kaynak listesi açıkken çizelge seçeneği belirdiğinde sayfa yenilensin. */
      poke: () => {
        ev.audioStatus.emit(timelineHold ? { source: 'timeline', state: 'running' } : (pcAudioLive() ? { source: 'pc', state: 'running' } : (state.audioStatus || { source: '', state: 'stopped' })));
      },
      /* Çizelge sesi: görüntüyü ve çalan parçayı bu kaynak sürer. PC paketi o sırada yok sayılır. */
      timeline: (on) => {
        timelineHold = !!on;
        relay('hold', timelineHold);
        if (!on) timelineNp = null;
        if (on) {
          state.source = 'timeline';
          ev.audioStatus.emit({ source: 'timeline', state: 'running' });
          if (native) request('audioStop').catch(() => {});
        } else if (state.source === 'timeline') {
          state.source = 'demo';
          ev.audioStatus.emit(state.audioStatus || { source: '', state: 'stopped' });
          publishNow();
        }
      },
      timelinePcm: (samples, sampleRate) => {
        if (!timelineHold || !samples || !samples.length) return;
        if (output.rec) {
          const s16 = new Int16Array(samples.length);
          for (let i = 0; i < samples.length; i++) s16[i] = Math.max(-1, Math.min(1, samples[i])) * 32767;
          request('recordPcm', { rate: sampleRate || 48000, s: b64(new Uint8Array(s16.buffer)) }).catch(() => {});
        }
        if (!input) return;
        input.pushPcm({ seq: timelineSeq++, samples, sampleRate: sampleRate || 48000, channels: 2, source: 'timeline' });
        lastNativeAt = now();
        state.source = 'timeline';
      },
      timelineMeta: (np) => {
        if (!timelineHold) return;
        const prev = timelineNp;
        timelineNp = np && np.has ? np : null;
        const cur = timelineNp;
        const moved = !prev !== !cur || (cur && prev && (prev.title !== cur.title || prev.artist !== cur.artist || prev.artwork !== cur.artwork || prev.playing !== cur.playing || Math.abs((prev.position || 0) - (cur.position || 0)) > 0.4));
        if (!moved) return;
        if (cur) emitTimelineNp();
        else publishNow();
      },
    }),
    /* Uygulama içi çalar: pick() Android'in dosya seçicisini açar; open(media)
       uygulamanın medya klasöründeki bir dosyayı açar. Durum `onState` ile gelir. */
    player: Object.freeze({
      pick: () => request('playerPick'),
      open: (media, play) => request('playerOpen', { media, play: !!play }),
      reopen: (uri, play) => request('playerOpen', { uri, play: !!play }),
      play: () => request('playerPlay'),
      pause: () => request('playerPause'),
      stop: () => request('playerStop'),
      seek: (ms) => request('playerSeek', { ms }),
      state: () => player,
      // Taze durum (önbellekteki `state()` yalnız olayla değişir; sürekli çalarken olay gelmez)
      refresh: () => request('playerPosition'),
      onState: (cb) => ev.player.add(cb),
    }),
    /* WebGL bağlam bütçesi: sayfa başına en çok GL_LIMIT etkin bağlam. */
    gl: () => glBudget(),
    /* Kabuk (src/mobile/shell.js): ekran kenarı boşlukları, geri tuşu, PiP/yüzen
       pencere durumu, seviye ölçer, düşük güç. */
    insets: () => Object.assign({}, insets),
    /** Sahne bir sayfanın altında tümüyle kaldı: motor kare hızını düşürür. */
    setStageCovered,
    /** Kabukta bir sayfa açık mı (denetim önceliği, yalnız hedef PC iken etkili) */
    setSheetOpen,
    /** Cihaz koyu kipte mi; uygulama henüz bildirmediyse null. */
    systemDark: () => systemDark,
    onSystemDark: (cb) => systemDarkEv.add(cb),
    onInsets: (cb) => ev.insets.add(cb),
    onBack: (cb) => ev.back.add(cb),
    onChrome: (cb) => ev.chrome.add(cb),
    onMeter: (cb) => ev.meter.add(cb),
    onLowPower: (cb) => { ev.lowPower.add(cb); if (lowPowerOn != null) cb(lowPowerOn); },
    /** Isınma kademesi (0 normal … 3): Ayarlar'daki bilgi satırı */
    thermal: () => (thermal && !(config && config.power && config.power.thermal === false) ? thermal.state.level : 0),
    onThermal: (cb) => ev.thermal.add(cb),
    /** Sahnede dokunma: { v: görünüm, smooth } ya da { p: [çizgi no, 'down'|'move'|'up', x, y] } */
    touch: Object.freeze({
      send: (m) => {
        if (m && m.v) touchView = m.v;
        if (output.open) relay('touch', m);
        // Görünüm burada da tutulur: TV kapanınca sahne telefonda aynı yerden sürer
        if (!output.open || (m && m.v)) touchTake(m);
      },
    }),
    /* İkinci ekran (TV, projektör): { open, display, displays: [{ id, name, width, height }] }.
       onShot: çıkışın küçük resmi ({ src, width, height }; kapanınca null). */
    output: Object.freeze({
      get: () => output,
      open: (id) => request('outputOpen', id == null ? {} : { display: id }),
      close: () => request('outputClose'),
      cast: () => request('castSettings'),
      /* Canlı kayıt: { width, height, fps, bitrate, name }. output.rec: { ready, ms, fps } ya da null;
         bitince onRecorded({ uri, name, ms } ya da { error }). */
      record: (o) => request('recordStart', o),
      stopRecord: () => request('recordStop'),
      shareRecord: (uri) => request('exportShare', { uri }),
      onRecorded: (cb) => ev.recordDone.add(cb),
      onChange: (cb) => ev.output.add(cb),
      onShot: (cb) => ev.outputShot.add(cb),
    }),
    /* Paylaş ile gelenler ve kısayollar (share/ShareInbox.kt). take() kutuyu boşaltır. */
    inbox: Object.freeze({
      take: async () => {
        const r = (await request('inboxTake')) || {};
        const items = Array.isArray(r.items) ? r.items : [];
        for (const it of items) {
          const up = it && it.lib && Array.isArray(it.lib.upsert) ? it.lib.upsert : [];
          if (up.length) ev.presetsDelta.emit({ upsert: up, remove: [], gen: Number(it.lib.gen) || 0 });
        }
        return items;
      },
      onItem: (cb) => ev.inbox.add(cb),
    }),
    /** Bu telefonun sahnesinde basılı anlık efektler (hedef PC iken Canlı sayfasının işi) */
    momentary: (list) => { if (!pc.on || !list.length) ev.momentaryFx.emit(Array.isArray(list) ? list.map(String) : []); },
    /* Bluetooth MIDI (midi/BleMidi.kt): { supported, devices: [{ address, name, open }] }. Açılan
       aygıt navigator.requestMIDIAccess listesinde görünür. */
    /* MIDI denetleyicileri (midi/MidiIn.kt): açıkken baytlar gelir */
    midi: Object.freeze({
      start: () => request('midiStart'),
      stop: () => request('midiStop'),
      onPorts: (cb) => ev.midiPorts.add(cb),
      onData: (cb) => ev.midiIn.add(cb),
    }),
    midiBt: Object.freeze({
      open: () => request('midiBtOpen'),
      close: () => request('midiBtClose'),
      add: () => request('midiBtAdd'),
      remove: (address) => request('midiBtRemove', { address }),
      onChange: (cb) => ev.midiBt.add(cb),
    }),
    /* Ekran koruyucu ve canlı duvar kâğıdı: Android'in seçme ekranları */
    idle: Object.freeze({ dream: () => request('dreamSettings'), wall: () => request('wallpaperPick'), gate: () => request('dreamGate'), permission: () => request('popupPermission') }),
    app: Object.freeze({ toBackground: () => request('appToBack') }),
    /* Yeni sürüm uyarısı (PLAN K13): denetim uygulamada, sayfa adres vermez. Uygulama kendini
       kurmaz; open() sürüm sayfasını tarayıcıda açar. Durum: { status: idle|available|latest|
       none|error, current, latest?, name?, notes?, url?, skipped?, error?, mode, checkedAt, checking } */
    updates: Object.freeze({
      state: () => (native ? request('updateState').then((v) => { appUpdate = v || appUpdate; return appUpdate; }) : resolved(null)),
      last: () => appUpdate,
      /** Kendiliğinden denetim (zamanı geldiyse; kip kapalıysa ağa çıkmaz) */
      auto: () => (native ? request('updateCheck', { manual: false }) : resolved(null)),
      check: () => request('updateCheck', { manual: true }),
      setMode: (mode) => request('updateMode', { mode: mode === 'off' ? 'off' : 'notify' }),
      skip: () => request('updateSkip'),
      /** Bu sürümün bildirimi gösterildi (sürüm başına bir kez; uygulamada kalıcı) */
      told: (version) => request('updateTold', { version: String(version || '') }),
      open: () => request('updateOpen'),
      onChange: (cb) => ev.update.add(cb),
    }),
    /* Sistemin resim içinde resmi; w:h görüntünün oranı (1:2,39 … 2,39:1 arası). */
    pip: (w, h) => request('pipEnter', { w: w || 16, h: h || 9 }),
    /* Galeriden dosya: 'video' → { url, name, mime } (kopyalanmaz, akıtılır),
       'image' → { dataUrl, name, width, height } (uzun kenar en çok 1024 px). */
    media: Object.freeze({ pick: (kind) => request('mediaPick', { kind }) }),
    /* Dışa aktarma (Faz 5): iş uygulamaya, motor dışa aktarım sayfasına geçer.
       iş: { cfg, width, height, fps, durationSec (0 = şarkının tamamı), audioUri, outputName } */
    exportOpen: (job) => request('exportOpen', job),
    /* Çizelge ses şeritleri (#1172): seçilen ses medya klasörüne kopyalanır → { url: '/files/<ad>', name };
       dışa aktarma karışımı (WAV) aynı klasöre base64 parçalarla yazılır (first: dosya baştan). */
    timelineAudio: Object.freeze({
      import: (uri) => request('timelineAudioImport', { uri }),
      write: (name, data, first) => request('mediaAppend', { name, data, first: !!first }),
      tags: (url) => request('timelineAudioTags', { url }),
      /* Video klip sesi (#1175): videonun ses izi medya klasörüne çıkarılır →
         { url: '/files/tla-vid-….m4a' } ya da { none: true } (videoda ses yok) */
      extract: (url) => request('timelineAudioExtract', { url }),
    }),
    /** Seçilen şarkının adı, sanatçısı, albümü, süresi ve kapağı. */
    audioTags: (uri) => request('audioTags', { uri }),
    /* Dışa aktarma kodekleri: { avc: true, hevc } (cihazın kodlayıcıları) */
    exportCaps: () => (native ? request('exportCaps') : resolved({ avc: true, hevc: false })),
    floating: Object.freeze({
      // Sahnede açık kamera katmanı varsa uygulama kamera ön plan hizmetini kurar (CameraService)
      open: (o) => request('floatingOpen', Object.assign({ camera: usesCamera(config) }, o || {})),
      close: () => request('floatingClose'),
      set: (o) => request('floatingSet', o || {}),
      state: () => request('floatingState'),
    }),
    /* Bilgisayardan içe aktarma: masaüstünün tam yedeği (.svbackup) ya da settings.json.
       media verilirse uygulamanın medya klasöründeki dosya, yoksa Android'in dosya seçicisi. */
    importProfile: (opts) => importProfile(opts || {}),
    /* Bölüm bölüm yedek: dışa aktarma ve seçerek geri yükleme (src/mobile/shell-backup.js). */
    backup: Object.freeze({
      plan: () => request('backupPlan', { refs: videoRefs(config || {}) }),
      exportTo: (sections, opts) => exportBackup(sections, opts),
      onProgress: (cb) => backupProgress.add(cb),
      open: (opts) => openImport(opts || {}),
      apply: (sections) => applyImport(sections),
      discard: () => discardImport(),
    }),
    /* Telefondan MilkDrop presetleri (.milk, .milk2; Faz 4): Android'in dosya seçicisi,
       birden çok dosya. { added, duplicates, invalid, skipped }; vazgeçilirse 'cancelled'. */
    presets: Object.freeze({
      importMilk: () => importMilk(),
      remove: (ids) => request('presetRemove', { ids: [].concat(ids || []) }),
    }),
    onMemoryPressure: (cb) => ev.memory.add(cb),
    /* Zaman çizelgesinin gösteri saati çıpası (src/shared/showclock.js). Masaüstünde
       panel `sendShowClock` ile pencerelere yollar; burada motor aynı sayfada, olay
       doğrudan `api.onShowClock` dinleyicisine gider (src/mobile/shell-timeline.js). */
    // Telefonun kendi gösteri saati; PC hedefindeyken motor PC'nin saatini izler (applyPcShow)
    showClock: (anchor) => { ownShow = anchor || null; if (!pc.on) ev.showClock.emit(anchor); },
  });

  window.SV_PLATFORM = Object.freeze({ os: 'android', isWindows: false, isMac: false, isLinux: false, isAndroid: true });
  window.SV_DISPLAY_ID = null;
  window.SV_SHARED_EPOCH = null;
  window.SV_FLOATING = false;

  /* HOST.md'deki tablo, aynı sırayla. */
  window.api = {
    requestConfig: () => {
      if (SOLO) return soloLoad();
      if (IS_OUT) { request('outputHello').catch(() => {}); return outConfig; }
      return profile.load().then(() => { outputSnapshot(); return idle(engineOf(viewCfg())); });
    },
    onConfig: (cb) => ev.config.add(cb),
    onConfigPatch: (cb) => ev.configPatch.add(cb),
    /* Sarma kopyası (#1174) masaüstünde: telefonda kopya yok, eşlem hep boş. Medya modu
       yöntemi arıyor; yokluğu hata değil ama sözleşme her yöntemi tanımlamayı istiyor. */
    mediaProxyMap: () => Promise.resolve({}),
    onMediaProxies: () => {},
    onShowClock: (cb) => ev.showClock.add(cb),
    // Telefonun kendi kipinde anlık efekt yok (D6); PC hedefindeyken PC'de basılı olanlar (paintPcHeld)
    onMomentaryFx: (cb) => ev.momentaryFx.add(cb),
    onMediaScrub: (cb) => ev.mediaScrub.add(cb),
    onTbar: (cb) => ev.tbar.add(cb),
    onClubSection: noop, // şarkı bölümü masaüstü panelinden gelir
    onBeatClock: noop, // ortak vuruş saati masaüstü panelinden gelir
    onSharedClock: noop, // yedeklilik oturum saati yalnız masaüstünde
    onViewScene: noop, // ekrana sabitlenen sahne (#1179) masaüstünün çok ekranlı çıkışında
    requestViewScene: () => Promise.resolve(null),
    onPerfWatch: noop, // performans ölçümü (#454) masaüstü panelinin kartı
    onOutputSafety: noop, // önizleme kipi çıkış dondur/sessiz (#1168) yalnız masaüstünde
    getSharedClock: () => resolved(null),
    getOutputSafety: () => resolved(null),
    onLyricsClock: (cb) => ev.lyricsClock.add(cb),
    onNowPlaying: (cb) => ev.nowPlaying.add(cb),
    /* İlk olay sayfa dinlemeden gidebiliyor. Elde örnek yoksa uygulamanın
       son medya oturumu okunur (şarkı açıkken uygulama yeni açıldıysa). */
    nowPlayingCurrent: () => {
      if (nowPlaying && nowPlaying.has) return resolved(nowPlaying);
      if (!native || (IS_OUT && !SOLO)) return resolved(nowPlaying);
      return request('nowPlayingStatus').then((s) => {
        const st = s && s.state;
        if (st && st.has) {
          const have = nowPlaying && nowPlaying.has ? Number(nowPlaying.updated) || 0 : 0;
          const up = Number(st.updated) || 0;
          if (!(have && up && up < have)) onMediaSession(st);
        }
        return nowPlaying;
      }, () => nowPlaying);
    },
    onNativeAudio: (cb) => { ev.audio.add(cb); startDemo(); },
    // Seviye ölçer: arayüzün üst bilgisindeki çubuklar (~30 Hz)
    sendAudioMeter: (m) => {
      if (IS_OUT) {
        // Otomatik geçişin seçtiği preset: telefondaki arayüz adını buradan öğrenir
        const s = JSON.stringify((m && m.mdPreset) || null);
        if (s !== outMd) { outMd = s; request('outputMeter', { s }).catch(() => {}); }
        return;
      }
      if (output.open && m) m = Object.assign({}, m, { mdPreset: outMd ? JSON.parse(outMd) : null });
      if (ev.meter.size) ev.meter.emit(m);
    },
    sendOscHit: noop, // OSC yok
    sendMessage: noop,
    claimCamRelay: () => resolved(false), // kamera aktarımı yayın istemcileri içindir
    releaseCamRelay: noop,
    sendCamFrame: noop,
    sendCamStatus: noop,
    // Yakalanmamış sayfa hataları (src/shared/renderer-errors.js): masaüstünde
    // main-errors.log'a yazılır; burada WebView konsolu üzerinden logcat'e gider.
    reportRendererError: (rec) => { console.error('[renderer]', JSON.stringify(rec)); },
    screenSources: () => resolved([]),
    /* Kullanıcı presetleri uygulamanın profil klasöründen (masaüstündeki presets
       klasörü). Liste MilkDrop kaynağını taşımaz; kaynak çizilecekken istenir. */
    getPresets: () => (native ? request('presetsList').catch(() => []) : resolved([])),
    milkdropPresetSource: (id) => (native ? request('presetsSource', { id: String(id || '') }).then((r) => (r && r.source) || '', () => '') : resolved('')),
    getPowerSource: () => resolved({ onBattery }),
    onPowerSource: (cb) => ev.powerSource.add(cb),
    onPresets: (cb) => ev.presets.add(cb),
    onPresetsDelta: (cb) => ev.presetsDelta.add(cb),
    presetsHead: () => (native ? request('presetsHead').catch(() => ({ gen: 0 })) : resolved({ gen: 0 })),
    presetsSince: (gen) => (native ? request('presetsSince', { gen: Number(gen) || 0 }).catch(() => null) : resolved(null)),
    /* MilkDrop dokuları uygulamanın doku klasöründen; yanıtlar masaüstündekiyle aynı
       biçimde: liste `{ dir, names }`, tek doku `{ name, dataUrl }`. */
    milkdropTextures: () => (native ? request('texturesList').catch(() => ({ dir: '', names: [] })) : resolved({ dir: '', names: [] })),
    milkdropTexture: (name) => (native ? request('textureRead', { name: String(name || '') }).catch(() => null) : resolved(null)),
    onMilkdropTexturesChanged: (cb) => ev.texturesChanged.add(cb),
    /* Kitaplık yazı tipleri (#1176): telefonda henüz yazı tipi kitaplığı yok; çalışma
       zamanı CSS ailesine (yedek yığın) düşer. Kayıt kabul edilir, hiç tetiklenmez. */
    onFontsChanged: () => () => {},
    /* Masaüstü yedeğinden gelen logo kitaplığı (store/LibraryRestore.kt).
       PC hedefindeyken kimlik PC kitaplığındadır; yerelde bayt yoksa
       bağlantıdan istenir. Ayarın içine data URL yazılmaz. */
    logoLibRead: (id) => {
      const local = native ? request('logoLibRead', { id }).catch(() => null) : resolved(null);
      return Promise.resolve(local).then((rec) => {
        if (rec && rec.b64) return rec;
        if (!pc.on && !IS_OUT) return rec || null;
        return pcAsk('logo.get', { id }).then((r) => (r && r.ok && r.result && r.result.b64 ? r.result : (rec || null)));
      });
    },
    lyricsLibSnapshot: () => lyricsSnapshot(),
    lyricsLibRead: (id) => (native ? request('lyricsLibRead', { id }) : resolved(null)),
    onLyricsLib: (cb) => ev.lyricsLib.add(cb),
    floatingClose: noop,
    floatingSnap: noop,
    floatingSize: noop,
    onWindowChrome: (cb) => ev.windowChrome.add(cb),
    onExitHint: (cb) => ev.exitHint.add(cb),
    setGeometryLock: (locked) => { geometryLock = !!locked; },
    getGeometryLock: () => resolved(geometryLock),
    onMdFollow: noop, // yedeklilik (#585)
    onMdSprite: (cb) => ev.mdSprite.add(cb),
    milkdropSpriteImage: () => resolved(null),
    milkdropSprite: () => resolved(null),
  };

  /* ---- Dışa aktarım (docs/android/HOST.md "Export surface") ----
     Dışa aktarım sayfası (src/exporter, değişmeden) window.exp'i masaüstünde
     önyükleme betiğinden alıyor. Burada kareler (I420) ikili kanaldan uygulamaya
     gidiyor; kodlayıcı ve MP4 uygulamada. Kare kodlayıcıya verilince gelen
     exportAck, masaüstündeki "ffmpeg.stdin yazıldı" bekleyişinin karşılığı. */
  const exportState = { job: null, id: 0, began: null, sent: 0, acked: 0, bytes: 0, progress: [0, 0], cancel: false, result: null, error: null, analysis: null, t0: 0 };
  const acks = new Map();
  const jobListeners = listeners();
  /* İş, dışa aktarım sayfasının son betiği (exporter.js) onJob'u kurmadan önce
     gelebilir: bekletilir ve dinleyici kurulunca teslim edilir (ölçüldü: aksi
     halde iş sessizce kayboluyordu). */
  let pendingJob = null;
  let frameSeq = 0;

  function onExportEvent(name, v) {
    const index = v && v.index;
    const w = acks.get(index);
    if (name === 'exportAck') exportState.acked++;
    else exportState.error = (v && v.msg) || 'encode';
    if (w) { acks.delete(index); w(name === 'exportAck'); }
  }

  if (String(env.page || '').indexOf('src/exporter/') === 0 && !window.exp) {
    window.exp = {
      onJob: (cb) => {
        jobListeners.add(cb);
        if (pendingJob) { const j = pendingJob; pendingJob = null; cb(j); }
      },
      ready: (totalFrames) => {
        const j = exportState.job || {};
        // Kodek ve bit hızı dışa aktarma sayfasının seçiminden (H.265 cihazda yoksa uygulama H.264'e döner)
        const opts = { width: j.width, height: j.height, fps: j.fps, total: totalFrames, audio: j.audioName || '', name: j.outputName || '', codec: j.codec === 'hevc' ? 'hevc' : 'avc' };
        if (j.bitrate > 0) opts.bitrate = Math.round(j.bitrate);
        exportState.began = request('exportBegin', opts).then((r) => { exportState.id = r.job; return r; }, (e) => { exportState.error = e.message; throw e; });
      },
      sendFrame: async (data, index) => {
        const began = await exportState.began;
        const j = exportState.job;
        const buf = M.videoFrame(frameSeq++, now(), began.job, index, j.width, j.height, data);
        exportState.sent++;
        exportState.bytes += buf.byteLength;
        const ok = new Promise((resolve) => acks.set(index, resolve));
        native.postMessage(buf);
        const fine = await ok;
        return { cancel: exportState.cancel || !fine };
      },
      progress: (done, total) => { exportState.progress = [done, total]; },
      finish: () => {
        request('exportEnd').then((r) => {
          exportState.result = Object.assign({ pageMs: Math.round(now() - exportState.t0), sentMB: Math.round(exportState.bytes / 1e5) / 10 }, r);
        }, (e) => { exportState.error = e.message; });
      },
      cancelled: () => { request('exportCancel').catch(() => {}); exportState.error = 'cancelled'; },
      error: (msg) => { request('exportCancel').catch(() => {}); exportState.error = String(msg); },
      analysis: (data) => { exportState.analysis = data ? Object.keys(data).length : 0; },
      cancelRequested: () => resolved(exportState.cancel),
    };

    /* Sessiz WAV (8 kHz, mono, 16 bit): 4 saat ~230 MB olurdu, süre işin süresiyle sınırlı. */
    const silentWav = (sec) => {
      const rate = 8000;
      const n = Math.max(1, Math.round(Math.max(0, Math.min(4 * 3600, sec)) * rate));
      const buf = new ArrayBuffer(44 + n * 2);
      const v = new DataView(buf);
      const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      str(36, 'data'); v.setUint32(40, n * 2, true);
      return buf;
    };

    /* ÜRÜN AKIŞI (Faz 5, android/.../export/ExportFlow.kt): sahne sayfası işi uygulamaya
       bıraktı, motor bu sayfaya geçti. İş alınır, şarkı medya klasöründen okunur ve
       dışa aktarım başlar. Ölçüm araçları (geliştirme) işi __svHost.runExport ile verir;
       uygulamada iş yoksa burada bir şey olmaz. */
    const startFromApp = async () => {
      const j = await request('exportJob').catch(() => null);
      const silent = !!(j && j.audioFrom === 'none' && !j.audioUrl);
      if (!j || (!j.audioUrl && !silent)) return;
      let ab;
      /* Sessiz çizelge işi (#1172): şarkı yok; analiz sessizliği görür, videoya ses izi girmez.
         Süre işin süresi (şarkının tamamı yerine çizelgenin uzunluğu, sayfa hesapladı). */
      if (silent) ab = silentWav(Number(j.durationSec) || 0);
      else {
        try { ab = await (await fetch(j.audioUrl)).arrayBuffer(); } catch (e) { exportState.error = 'audio'; return; }
      }
      /* "30 sn" seçilip şarkı daha kısaysa video şarkıyla biter (yoksa sonu sessiz kalıyordu,
         ölçüldü: 20 sn şarkıdan 30 sn video). */
      let want = Number(j.durationSec) > 0 ? Number(j.durationSec) : 0;
      if (want > 0 && typeof AudioContext === 'function') {
        try {
          const ctx = new AudioContext();
          const buf = await ctx.decodeAudioData(ab.slice(0));
          ctx.close();
          if (buf.duration > 0 && buf.duration < want) want = 0;
        } catch (e) { /* çözülemezse istenen süre kalır */ }
      }
      const job = {
        cfg: j.cfg || {}, width: j.width, height: j.height, fps: j.fps, pix: 'yuv420p',
        durationSec: want,
        audioBuffer: ab, audioName: j.audioName, outputName: j.outputName || '', platform: 'android',
        codec: j.codec === 'hevc' ? 'hevc' : 'avc', bitrate: Number(j.bitrate) || 0,
      };
      /* Seçilen şarkının adı ve kapağı (masaüstündeki job.track): Çalan Parça, söz ve logo
         katmanları videoda bunları çizer, ilerleme kare saatinden gelir (exporter.js). */
      const track = j.track && typeof j.track === 'object' ? j.track : { title: String(j.songName || '').replace(/\.[^.]+$/, '') };
      job.track = { title: track.title || '', artist: track.artist || '', album: track.album || '', artwork: track.artwork || '' };
      // Çizelge sesi (#1172): karede çalan klibin adı Çalan Parça'ya (masaüstündeki timelineAudioTags)
      if (j.timelineAudioTags && typeof j.timelineAudioTags === 'object') job.timelineAudioTags = j.timelineAudioTags;
      /* Otomatik söz (masaüstündeki sıra, #937): şarkıya gömülü söz (src/shared/id3-lyrics.js), yoksa
         önbellek ve sağlayıcılar. Bulunamaması dışa aktarmayı durdurmaz. */
      const L = job.cfg.lyricsLookup;
      if (L && L.enabled === true && usesLyrics(job.cfg)) {
        const meta = { title: job.track.title, artist: job.track.artist, album: job.track.album, duration: Number(track.duration) || 0 };
        try {
          const e = L.embedded !== false && window.SVId3Lyrics ? window.SVId3Lyrics.embedded(new Uint8Array(ab), '') : null;
          const r = e ? { text: e.text, source: 'embedded' } : await request('lyricsLookup', { config: L, meta });
          if (r && r.text) job.lyricsAuto = { text: r.text, source: r.source || '', provider: r.provider || '' };
        } catch (e) { /* söz yoksa dışa aktarma sürer */ }
      }
      // Çalan parçayı izleyen söz katmanı kitaplıktan eşleşir (masaüstündeki lyricsLibrary)
      if (followsLyrics(job.cfg)) {
        const items = await lyricsSnapshot();
        const a = job.lyricsAuto;
        job.lyricsLibrary = a ? items.concat([{ id: 'auto:export', name: a.provider || a.source, artist: job.track.artist, title: job.track.title, text: a.text, auto: a.source }]) : items;
      }
      Object.assign(exportState, { job, began: null, sent: 0, acked: 0, bytes: 0, cancel: false, result: null, error: null, t0: now(), song: j.songName || '' });
      if (jobListeners.size) jobListeners.emit(job);
      else pendingJob = job;
    };
    domReady().then(startFromApp);

    /* Dışa aktarma ekranının (src/mobile/export-ui.js) yüzü. */
    window.SVExport = Object.freeze({
      state: () => ({
        progress: exportState.progress.slice(), sent: exportState.sent, acked: exportState.acked, song: exportState.song || '',
        result: exportState.result, error: exportState.error, cancel: exportState.cancel, started: !!exportState.job, t0: exportState.t0,
        size: exportState.job ? { width: exportState.job.width, height: exportState.job.height, fps: exportState.job.fps } : null,
      }),
      cancel: () => { exportState.cancel = true; },
      save: (path) => request('exportSave', { path }),
      share: (uri) => request('exportShare', { uri }),
      close: () => request('exportClose'),
    });
  }

  /* WEBGL BAĞLAM SAYACI. Android WebView'de sayfa başına en çok 8 etkin bağlam
     var (ölçüldü, masaüstünde 16); dokuzuncu açılınca en eskisi kaybolur. Her GL
     katmanı kendi bağlamını açtığı için düzenleyici bir sahne sınıra yaklaşınca
     uyarır (PHASE0.md, R1): sayaç yayın sürümünde de açık.
       attached: belgede duran ve kaybolmamış bağlamlar (0E ölçümleri bununla);
       live: kaybolmamış ve hâlâ tutulan bütün bağlamlar — belgeden çıkarılmış
             tuval de sınıra sayılıyor (zaman çizelgesi katmanları ekran dışında). */
  const GL_LIMIT = 8;
  const gl = { created: 0, lost: 0, max: 0 };
  const glRefs = [];
  function glCount() {
    let attached = 0;
    let live = 0;
    for (let i = glRefs.length - 1; i >= 0; i--) {
      const c = glRefs[i].canvas.deref();
      const x = glRefs[i].ctx.deref();
      if (!c || !x) { glRefs.splice(i, 1); continue; }
      if (x.isContextLost()) continue;
      live++;
      if (c.isConnected) attached++;
    }
    return { attached, live };
  }
  function glActive() { return glCount().attached; }
  function glBudget() {
    const n = glCount();
    return { live: n.live, attached: n.attached, limit: GL_LIMIT, created: gl.created, lost: gl.lost };
  }
  if (typeof HTMLCanvasElement !== 'undefined') {
    const orig = HTMLCanvasElement.prototype.getContext;
    const seen = new WeakSet();
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      const c = orig.call(this, type, opts);
      if (c && (type === 'webgl' || type === 'webgl2') && !seen.has(c)) {
        seen.add(c);
        gl.created++;
        if (typeof WeakRef === 'function') glRefs.push({ canvas: new WeakRef(this), ctx: new WeakRef(c) });
        this.addEventListener('webglcontextlost', () => { gl.lost++; });
      }
      return c;
    };
  }

  /* Ölçüm araçlarının kancası (yalnız geliştirme sürümü). */
  if (env.debug) {
    window.__svHost = {
      state,
      request,
      /* Yalnız motora: ölçümün uyguladığı şablonlar kullanıcının ayarlarına yazılmaz. */
      pushConfig(c) { config = c; ev.config.emit(engineView(c)); },
      saveConfig: setConfig,
      flushConfig: () => profile.flush(),
      profileState() {
        const st = profile.saver ? Object.assign({}, profile.saver.stats) : null;
        return Object.assign({}, profile.state, { saver: st, pending: !!(profile.saver && profile.saver.pending()) });
      },
      /* Dışa aktarım işi (Faz 5'te düzenleyiciden gelecek; 0E'de ölçüm aracından). */
      runExport(job) {
        Object.assign(exportState, { job, began: null, sent: 0, acked: 0, bytes: 0, cancel: false, result: null, error: null, t0: now() });
        if (jobListeners.size) jobListeners.emit(job);
        else pendingJob = job;
      },
      exportState() { return Object.assign({}, exportState, { job: null, began: !!exportState.began }); },
      cancelExport() { exportState.cancel = true; },
      /* WebGL bağlamları: açılan, kaybolan, şu an etkin (kayıp olmayan) ve en çok. */
      glContexts() {
        const active = glActive();
        if (active > gl.max) gl.max = active;
        return Object.assign({ active }, gl);
      },
      patchConfig(p) { ev.configPatch.emit(engineView(p)); },
      savePatch: patchConfig,
      setAudioSource(name) { state.source = name; },
      audioStart(source) { return request('audioStart', { source }); },
      audioStop() { return request('audioStop'); },
      audioStats() { return input ? Object.assign({}, input.stats) : null; },
      playerStats() { return request('playerStats'); },
      /* Son gerçek karenin kopyası (ölçüm: tayftaki tepeler doğru yerde mi). */
      peekFrame() {
        if (!lastFrame) return null;
        return { freq: Array.from(lastFrame.freq), time: Array.from(lastFrame.time), sampleRate: lastFrame.sampleRate };
      },
    };
  }
})();
