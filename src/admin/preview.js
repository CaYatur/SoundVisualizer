/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Yönetici panelindeki canlı önizleme.

   Görselleştirici penceresiyle AYNI katman motorunu (layers.js) küçük bir
   sahnede çalıştırır; böylece panelde görülen ile ekrana/yayına giden görüntü
   arasında ikinci bir render yolu oluşmaz.

   Ses kaynağı iki türlü olabilir:
     • Gerçek  — ana süreçten gelen native-audio kareleri (yakalama etkinken)
     • Demo    — gerçek kare gelmiyorsa üretilen örnek sinyal (müzik benzeri)
   Böylece görselleştirici kapalıyken bile önizleme canlı kalır. */
(function () {
  const REAL_FRAME_TIMEOUT = 700; // ms — bu süre kare gelmezse demo sinyale düş
  const PREVIEW_FPS = 45; // panelin kendi kare sınırı (CPU/GPU dostu)
  /* ÇIKIŞ AÇIKKEN SEYREK ÇİZİM (#908). Önizleme bütün sahneyi yeniden çiziyor:
     gerçek bir sahnede toplam 167'nin 52'si (çekirdek %) yalnız bu. Çıkış
     açıkken görüntüyü asıl o veriyor. Yalnız ÇİZİM seyrekleşiyor: ses motoru
     45 Hz'de kalıyor, çünkü Otomatik VJ'nin tempo motoru (autovj.js), Studio
     ve çözümleme paneli onu okuyor; ses yavaşlasa BPM takibi bozulurdu. */
  const PREVIEW_FPS_LOW = 20;
  const PREVIEW_MAX_H = 540;
  const PREVIEW_MAX_H_OUTPUT = 180;
  const BINS = 1024;
  const TIME_LEN = 2048;

  let stage, layerHost, logoImg;
  let cfg = window.SV.defaultConfig();
  let audio = null;
  let sprites = null;
  let media = null;
  let stack = null;
  let outputOpen = false;
  /* Otomatik (smart): çıkış gerçekten zorlanırsa seyrek (shared/frame-strain.js). Karar
     ana sürecin ölçer iletisindeki çıkış oranıyla (noteOutputStrain) veriliyor. */
  const strainGov = window.SVFrameStrain ? window.SVFrameStrain.createGovernor() : null;
  let strainThrottled = false;
  // Önizleme bu karede seyrek mi: ayar ve (Otomatik'te) çıkışın durumu
  function previewThrottled() {
    const rate = cfg && cfg.power && cfg.power.previewRate;
    if (rate === 'full') return false;
    if (rate === 'low') return true;
    if (!outputOpen) return false;
    return rate === 'smart' ? strainThrottled : true;
  }
  let onBattery = false;
  let rawNext = null;
  let sceneAcc = 0;
  let sceneSkipped = 0;
  // Modülasyon matrisi — önizleme de görselleştirici penceresiyle aynı
  // modüle edilmiş yapılandırmayı görmeli, yoksa panel yalan söyler
  const modulator = new window.SVModulation.Modulator();
  modulator.motionSource = () => (stack ? stack.shaderVideo() : null);
  const perf = window.SVPerfMeter ? new window.SVPerfMeter.Meter() : null; // çıkış kapalıyken ölçülen (#454)

  let raf = 0;
  let lastDraw = 0;
  let lastRaf = 0;
  let frameAcc = 0; // kare hızı sınırı için birikim sayacı
  let lastRealFrame = 0;
  let paused = false;
  let started = false;
  let liveSource = false;
  let onSourceChange = null;
  let lastW = 0;
  let lastH = 0;
  /* Tarayıcı dışa aktarımı (yalnız web, SV_CAPS.web): masaüstü işi ayrı bir pencerede
     çıkış boyutunda çiziyor (exporter.js). Tarayıcıda kayıt önizlemeden alındığı için
     iş boyunca önizleme çıkış boyutunda ve işin kare hızında çizer. Masaüstünde hiç
     kurulmaz; değerler boşken her şey eskisi gibi. */
  let forcedSize = null; // [w, h]
  let forcedFps = 0;
  /* Çizelgeli iş: masaüstü işin kendi yapılandırmasındaki çizelgeyi çiziyor (exporter.js,
     exportJobConfig), canlı "Timeline kullan" modundan bağımsız. Tarayıcıda iş boyunca
     önizleme bileşimi bu yapılandırmadan alır. */
  let forcedTl = null;
  const webOnly = () => !!(window.SV_CAPS && window.SV_CAPS.web);

  const synthFreq = new Uint8Array(BINS);
  const synthTime = new Uint8Array(TIME_LEN);
  const synthLeft = new Uint8Array(TIME_LEN);
  const synthRight = new Uint8Array(TIME_LEN);
  const synthFrame = {
    freq: synthFreq, time: synthTime, left: synthLeft, right: synthRight, sampleRate: 48000,
  };

  // --------------------------------------------------------------------------
  // Demo sinyali — 120 BPM civarı, bas vuruşu + hareketli orta/tiz içerik
  // --------------------------------------------------------------------------
  function sourcesOff() {
    const P = window.SVPanel;
    const c = P && P.cfg ? P.cfg() : null;
    const s = c && c.audio && c.audio.sources;
    return Array.isArray(s) && s.length === 0;
  }
  function buildSyntheticFrame(t) {
    const D = window.SVDemoAudio;
    /* Tayf da örnek sesten (src/shared/demo-audio.js `spectrum`): mod küçük resimleri aynı
       eğriyi kullanıyor. Eski eğride bas hep tavandaydı, vuruşla çalışan modlar demoda boştu. */
    D.spectrum(t, synthFreq);

    /* ZAMAN VERİSİ ve iki kanal src/shared/demo-audio.js'ten: MilkDrop render
       ölçümünün her kareye verdiği sesin aynısı. MilkDrop'un bantları ve
       dalgaları yukarıdaki tayfı değil bu diziyi okuyor ve kendi FFT'sini
       hesaplıyor. Buradaki eski üç alçak sinüs (2048 örnekte 3, 7 ve 17
       devir, ~70-398 Hz) orta ve tiz banda yalnız nicemleme gürültüsü
       düşürüyordu: 45 FPS'te `mid` 0,64-1,38, `treb` 0,66-1,30 arasında
       kalıyordu; bu seste 0,38-10,5 ve 0,25-11,4. Tayfın vuruşu ve
       hi-hat'i bu sesle aynı ızgarada. Kanallar ayrı: gonyometre
       demoda da bir alan çiziyor. */
    D.fill(Math.floor(t * D.SR), synthTime, synthLeft, synthRight);
    return synthFrame;
  }

  // --------------------------------------------------------------------------
  // Boyutlandırma — sahne kutusuna göre (pencereye göre değil)
  // --------------------------------------------------------------------------
  /* `known`: kutunun boyu ölçülmeden son bilinen değer kullanılıyor (#905). setConfig her
     ayar değişiminde buraya geliyordu ve kutuyu ölçmek, kaydırıcının yeni değer yazısı yüzünden
     kirlenmiş yerleşimi zorla hesaplatıyordu: kaydırıcı sürüklerken 6 sn'lik panel profilinde
     3,5 sn. Kutunun boyu değişince ResizeObserver zaten ölçüyor. */
  function resize(force, known) {
    if (!stage || !stack) return;
    let w;
    let h;
    if (known && lastW > 0 && lastH > 0) {
      w = lastW;
      h = lastH;
    } else {
      const rect = stage.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width));
      h = Math.max(1, Math.round(rect.height));
    }
    // Boyut değişmediyse tuvalleri yeniden ayırma (kaydırıcı sürüklerken önemli)
    if (!force && w === lastW && h === lastH) {
      layoutLogo(w, h);
      return;
    }
    lastW = w;
    lastH = h;
    if (forcedSize) {
      stack.resize(forcedSize[0], forcedSize[1]);
      layoutLogo(w, h);
      return;
    }
    /* Sahne sayfasında önizleme büyük: çizim yükü kutunun boyuyla değil bu sınırla büyüsün
       (#905). Çıkış açıkken öncelik çıkışın: eski küçük önizlemenin çizim boyu. Tümleşik GPU'da 5
       katmanlı sahnede 360p çıkış penceresini 56-58 fps'e indiriyordu, 180p'de 61 kalıyor.
       Önizleme Hızı "Tam" ise hep büyük. */
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const small = outputOpen && previewThrottled();
    const scale = Math.min(dpr, (small ? PREVIEW_MAX_H_OUTPUT : PREVIEW_MAX_H) / h);
    stack.resize(Math.round(w * scale), Math.round(h * scale));
    layoutLogo(w, h);
  }

  // --------------------------------------------------------------------------
  // Sprite ve medya
  // --------------------------------------------------------------------------
  // Partikül sabitleri yalnızca bu alanlar değişince yeniden üretilir; diğer
  // parametreler (hız, saydamlık, ışıltı…) doğrudan cfg üzerinden canlı okunur.
  function applyMedia() {
    if (!media || !stack) return;
    media.apply({ enabled: false });
    if (stack.syncMedia) stack.syncMedia(cfg);
  }

  // --------------------------------------------------------------------------
  // Logo
  // --------------------------------------------------------------------------
  function applyLogo() {
    if (!logoImg) return;
    const l = cfg.logo;
    if (l && l.enabled && l.src) {
      if (logoImg.src !== l.src) logoImg.src = l.src;
    }
    logoImg.style.display = 'none';
  }

  function layoutLogo(w, h) {
    // Logo yerleşimi ve ölçeklemesi LayerStack tuvali tarafından yönetilir
    if (logoImg) logoImg.style.display = 'none';
  }

  /* ÖNİZLEME LİDER OLDUĞUNDA (#585). Görselleştirici penceresi ve
     Spout/Syphon yokken MilkDrop'un seçimini önizleme yapıyor; web çıkışı
     onu izlesin diye seçim ana sürece gidiyor — değişince hemen, değişmezse
     yarım saniyede bir. Önizleme bir pencereyi izlerken (ölçer mesajı
     taze) lider o pencere; burada yollanacak bir şey yok. */
  let mdLiveKey = '';
  let mdLiveAt = 0;
  function reportMdLive(now) {
    if (!window.api || !window.api.sendMdLive) return;
    const F = window.SVMdFollow;
    if (F && now - F.at < 1500) return;
    const mp = stack.milkdropPreset();
    const layers = stack.milkdropLayers();
    if (!mp && !layers) return;
    const part = (p) => (p ? [p.id, p.base, p.cut, p.blend, p.seed].join('|') : '');
    const key = part(mp) + (layers ? ';' + Object.keys(layers).map((k) => k + '=' + part(layers[k])).join(';') : '');
    if (key === mdLiveKey && now - mdLiveAt < 500) return;
    mdLiveKey = key;
    mdLiveAt = now;
    window.api.sendMdLive(mp, layers);
  }

  // --------------------------------------------------------------------------
  function sceneFps() {
    return previewThrottled() ? PREVIEW_FPS_LOW : PREVIEW_FPS;
  }

  // Bu karede sahne çizilsin mi? Hız ekranın tam böleni olmayabilir: birikimli
  function sceneDue(dt) {
    if (forcedFps) return true;
    const fps = sceneFps();
    if (fps >= PREVIEW_FPS) return true;
    const every = 1 / fps;
    sceneAcc += dt;
    if (sceneAcc < every) return false;
    sceneAcc -= every;
    if (sceneAcc > every) sceneAcc = 0;
    return true;
  }

  /* Kareyi kopyalamak isteyenler: WebGL tamponu çizimden sonraki görevde boşalıyor (preserveDrawingBuffer
     kapalı), kopya çizimle aynı görevde alınmalı. */
  let frameTap = null;
  const nextTaps = [];

  /* Ses uyarısı yalnız burada (operatörün önizlemesi). Çıkış pencereleri seyirciye
     gittiği için orada gösterilmez (visualizer.js). Kaynak hiç seçilmemişse ve seçili
     kaynaktan kare gelmiyorsa iki ayrı cümle; kare gelince gizlenir. */
  let audioHintKey = '';
  /* Rozetin seçimi (Canlı / Demo). Demo seçiliyken gelen gerçek kareler önizlemeye
     girmez: görselleştirici açıkken ana süreç kare yollamayı sürdürüyor, eskiden bu
     kareler önizlemeyi "Canlı"da tutuyor, rozete tıklamak hiçbir şeyi değiştirmiyordu.
     Bağlantı (lastAnyFrame) Demo'dayken de izlenir: Canlı'ya dönülünce ses yoksa uyarılır. */
  let demoForced = false;
  let lastAnyFrame = 0;
  let lastFrame = null;
  function audioHintText(live, now) {
    if (demoForced || live || now - lastRealFrame < 1500) return '';
    return sourcesOff()
      ? 'Ses kaynağı seçilmedi — Ses Kaynakları\'ndan bir kaynak seçin'
      : 'Ses alınamıyor — Ses Kaynakları\'ndan bir aygıt seçin';
  }
  function showAudioHint(text) {
    if (text === audioHintKey) return;
    audioHintKey = text;
    const el = typeof document !== 'undefined' ? document.getElementById('pvAudioHint') : null;
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  function renderFrame(now, dt, t, skipScene) {
    if (!stack || !audio) return;
    const live = now - lastRealFrame < REAL_FRAME_TIMEOUT;
    if (live !== liveSource) {
      liveSource = live;
      if (onSourceChange) onSourceChange(live);
    }
    showAudioHint(audioHintText(live, now));
    if (!live) {
      /* Ses kaynağı bilerek kapatıldıysa (Ses Kaynakları'nda hiçbiri) önizleme sessiz kalır,
         demoya geçmez; demo isteyen "Demo ses"i seçer (ana süreç örnek sesi gerçek kare gibi
         yollar). */
      if (sourcesOff() && !demoForced) {
        synthFreq.fill(0); synthTime.fill(128); synthLeft.fill(128); synthRight.fill(128);
        audio.ingestFrame(synthFrame);
      } else audio.ingestFrame(buildSyntheticFrame(t));
    }

    audio.update(dt);
    if (!live && audio.analysis) {
      audio.analysis.reset();
      audio.analysis.silent = true;
    }
    // Çizilmeyen karelerin süresi sonrakine ekleniyor: zarflar yavaşlamasın
    if (skipScene) { sceneSkipped += dt; return; }
    const sceneDt = dt + sceneSkipped;
    sceneSkipped = 0;

    let base = cfg;
    const TC = window.SVTimelineCompose;
    if (TC && (TC.modeOn(cfg) || forcedTl || tlLive.on) && window.SVShowClock) {
      // Timeline kullan: önizleme de çıkışla aynı yalıtılmış bileşimi çizer
      let a = window.SVTimelinePanel && window.SVTimelinePanel.anchor ? window.SVTimelinePanel.anchor() : null;
      if (!a) a = window.SVShowClock.idle();
      // forcedTl yalnız web dışa aktarımında dolu (setExportTimeline)
      const r = forcedTl
        ? TC.live(forcedTl, window.SVShowClock.resolve(a, Date.now()), tlLive)
        : TC.live(cfg, TC.modeOn(cfg) ? window.SVShowClock.resolve(a, Date.now()) : 0, tlLive);
      base = r.cfg;
      // Video klipleri çıkıştaki gibi: oynarken oynar, dururken kafanın karesinde bekler
      if (base.timelineComposition) {
        base.timelineComposition.playing = !!(a && a.playing);
        base.timelineComposition.rate = a && Number(a.rate) ? Number(a.rate) : 1;
      }
      if (r.rebuild) stack.setConfig(base);
      if (r.fx) stack.setPostFX(base.postfx);
    } else
    /* Önizleme de durmuş çizelgeyi sürmesin: yalnız playing çıpasında
       otomasyon uygula (açık çıkış ile aynı kural). */
    if (cfg.timeline && cfg.timeline.enabled && cfg.timeline.itemEnabled !== false && window.SVTimeline && window.SVShowClock) {
      let showAnchor = null;
      if (window.SVTimelinePanel && typeof window.SVTimelinePanel.anchor === 'function') {
        showAnchor = window.SVTimelinePanel.anchor();
      }
      if (!showAnchor && window.SVTimelinePanel && typeof window.SVTimelinePanel.transport === 'function') {
        const tr = window.SVTimelinePanel.transport();
        if (tr && window.SVShowClock) {
          showAnchor = window.SVShowClock.anchorFrom(tr, Date.now(), tr.tl && tr.tl.loop);
        }
      }
      if (!showAnchor) {
        showAnchor = window.SVShowClock.idle();
      }
      if (showAnchor && showAnchor.playing) {
        const showT = window.SVShowClock.resolve(showAnchor, Date.now());
        const auto = window.SVTimeline.applyAutomation(cfg, cfg.timeline, showT);
        base = auto.cfg;
      }
    }

    // Ortak vuruş saati: önizleme de çıkışlarla aynı vuruşta
    const beatNow = window.SVBeatPanel ? window.SVBeatPanel.sample() : null;
    if (beatNow) modulator.update(base, audio, t, sceneDt, beatNow);
    else modulator.update(base, audio, t, sceneDt);
    const mcfg = modulator.apply(base, sceneDt);
    if (modulator.touches('postfx')) stack.setPostFX(mcfg.postfx);
    stack.perf = perf;
    if (perf && perf.on) perf.frame(dt * 1000);
    stack.draw(audio, mcfg, t, sceneDt);
    reportMdLive(now);
    if (perf && perf.on) perf.endFrame();
    if (frameTap) frameTap(now);
    if (nextTaps.length) nextTaps.splice(0).forEach((fn) => fn());

    // logo LayerStack tuvali tarafından çizilir; DOM öğesi gizli kalır
    if (logoImg && logoImg.style.display !== 'none') {
      logoImg.style.display = 'none';
    }
  }

  /* Duraklatılmış önizlemede tek kare: yeni kapak ya da ayar görünsün.
     Döngü çalışıyorsa bir sonraki karesi zaten çizer; burada çizmek
     kaydırıcı sürüklerken kareyi ikiye katlıyordu. */
  function drawOnce() {
    if (raf && !paused && !document.hidden) return;
    const now = performance.now();
    renderFrame(now, 0.016, now / 1000);
  }

  /* Panel küçültülünce kareler saniyede bire iniyor (ölçüldü); zamanlayıcılar normal.
     Otomatik VJ, tetikler ve OSC bu ses motorunu okuyor: kare gelmezse yalnız ses işlenir,
     sahne çizilmez. */
  const STALL_MS = 100;
  let lastAudio = 0;
  function keepAudio() {
    const now = performance.now();
    if (paused || document.hidden || now - lastFrameAt < STALL_MS) return;
    const dt = Math.min(0.05, (now - (lastAudio || now)) / 1000);
    lastAudio = now;
    renderFrame(now, dt, now / 1000, true);
    sceneSkipped = 0; // çizim dönünce birikmiş süre sıçratmasın
  }
  let lastFrameAt = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    lastFrameAt = lastAudio = performance.now();
    if (paused || document.hidden) return;

    // Görselleştiricideki ile aynı birikimli sınırlama: "şu kadar ms geçti mi"
    // karşılaştırması, sınır ekranın yenileme hızının tam böleni değilse hedefin
    // çok altına düşer (75 Hz ekranda 45 sınırı => 37.5 FPS).
    const interval = 1000 / (forcedFps || PREVIEW_FPS);
    const rafDt = lastRaf ? now - lastRaf : 16.7;
    lastRaf = now;
    frameAcc += Math.min(rafDt, interval * 2);
    if (frameAcc < interval) return;
    frameAcc -= interval;
    if (frameAcc > interval) frameAcc = interval;

    const dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 0.016;
    lastDraw = now;
    const t = now / 1000;
    renderFrame(now, dt, t, !sceneDue(dt));
  }

  // --------------------------------------------------------------------------
  // Genel API
  // --------------------------------------------------------------------------
  function init(opts) {
    if (started) return true;
    stage = document.getElementById('previewStage');
    layerHost = document.getElementById('pvStage');
    logoImg = document.getElementById('pvLogo');
    if (!stage || !layerHost) return false;

    window.SVNowLive = window.SVNowLive || { state: null };
    if (window.api && window.api.onNowPlaying) {
      window.api.onNowPlaying((st) => {
        window.SVNowLive.state = st;
        drawOnce();
      });
    }
    if (window.api && window.api.nowPlayingCurrent) {
      window.api.nowPlayingCurrent().then((st) => {
        if (st) {
          window.SVNowLive.state = st;
          drawOnce();
        }
      }).catch(() => {});
    }
    /* MilkDrop sprite komutları (#577): önizleme de bir motor, sprite'ları
       ekranlarla birlikte gösteriyor. */
    if (window.SVMilkdropSprites && window.api) window.SVMilkdropSprites.listen(window.api);
    if (window.api && window.api.onPowerSource) {
      const followPower = (s) => {
        const b = !!(s && s.onBattery);
        if (b === onBattery) return;
        onBattery = b;
        if (rawNext) setConfig(rawNext);
      };
      window.api.onPowerSource(followPower);
      window.api.getPowerSource().then(followPower).catch(() => {});
    }

    audio = new window.SVAudio();
    sprites = new window.SVSprites();
    media = new window.SVMedia();
    // Önizleme dış kaynağın durumunu yazar; çıkış pencereleri boş bırakır
    stack = new window.SVLayers.LayerStack(layerHost, { logoEl: logoImg, placeholder: true });
    stack.setSprites(sprites);
    stack.setMedia(media);
    onSourceChange = (opts && opts.onSourceChange) || null;

    // Demo sinyalinde bile ilk kareden itibaren çizim yapılabilsin
    audio.ingestFrame(buildSyntheticFrame(0));

    setConfig(cfg);

    if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
    window.addEventListener('resize', () => resize());

    started = true;
    raf = requestAnimationFrame(frame);
    setInterval(keepAudio, 1000 / PREVIEW_FPS);
    return true;
  }

  /* Studio kaydı aynı katman anahtarını taşır; setConfig eski motoru
     yeniden kullanır ve önizleme yeniden başlatılana kadar boş kalır.
     Çıkış penceresi presets-delta'da yığını atıyor. Aynı iş burada. */
  function notePresets() {
    if (!stack) return;
    try { stack.dispose(); } catch { /* motor zaten kapanmış */ }
    setConfig(cfg);
  }

  const tlLive = {};
  function setConfig(next) {
    const wasSmall = outputOpen && previewThrottled();
    rawNext = next;
    cfg = window.SV.deepMerge(window.SV.defaultConfig(), next);
    // Düşük güç kipi (#458): panelin ayarı değil, çizilen kopya
    if (window.SVLowPower) cfg = window.SVLowPower.apply(cfg, onBattery);
    if (!stack) return;
    // Önizleme Hızı değişince çizim boyu da değişiyor
    if (wasSmall !== (outputOpen && previewThrottled())) resize(true, true);
    applyMedia();
    if (window.SVTimelineCompose) window.SVTimelineCompose.resetLive(tlLive);
    stack.setConfig(cfg);
    stack.setPostFX(cfg.postfx);
    /* Modlar setConfig ile yeni kurulur; sv_media bağı ondan sonra.
       Yığındaki her kamera kendi katmanında çizilir. Shader girişi alttaki
       ilk açık medya katmanının görüntüsüdür. */
    const mediaOn = Array.isArray(cfg.layers)
      && cfg.layers.some((l) => l && l.kind === 'media' && l.enabled !== false);
    stack.bindMedia(mediaOn && stack.shaderVideo ? stack.shaderVideo() : null);
    applyLogo();
    // Önizlemede ses ayarları da birebir uygulanır (hassasiyet/yumuşatma etkisi görünsün)
    audio.applyConfig(cfg.audio);
    resize(true, true);
    drawOnce();
  }

  function ingest(f) {
    if (!audio || !f || !f.freq) return;
    lastAnyFrame = performance.now();
    lastFrame = f;
    if (demoForced) return;
    lastRealFrame = lastAnyFrame;
    audio.ingestFrame(f);
  }

  function setPaused(v) {
    paused = !!v;
    if (stage) stage.classList.toggle('paused', paused);
  }

  // Gerçek ses akarken seviye göstergeleri buradan beslenebilir (görselleştirici
  // kapalıyken ana süreçten 'audio-meter' gelmediği için)
  function getLevels() {
    if (!audio) return null;
    return { level: audio.level, bass: audio.bass, mid: audio.mid, treble: audio.treble };
  }

  /* Video katmanı sesi (#1175): çıkış penceresi açık değilken panel sesi önizlemedeki
     videonun konumunu izler. Döner { t, rate, paused } ya da null. */
  function mediaTime(layerId) {
    if (!stack || !stack.mediaOf) return null;
    const c = window.SVPanel && window.SVPanel.cfg ? window.SVPanel.cfg() : null;
    const l = c && Array.isArray(c.layers) ? c.layers.find((x) => x && x.id === layerId) : null;
    if (!l) return null;
    const inst = stack.mediaOf(l);
    const v = inst && inst.video;
    if (!v || !(v.readyState >= 1)) return null;
    const m = (l.settings && l.settings.media) || {};
    return { t: v.currentTime, rate: v.playbackRate || 1, paused: !!v.paused || m.reverse === true };
  }

  window.SVPreview = {
    mediaTime,
    init,
    setConfig,
    drawOnce,
    notePresets,
    // Panel canlı modülasyon göstergelerini buradan okur
    modulator: () => modulator,
    // Studio önizlemesi aynı ses motorunu kullanır: panelde iki ayrı analiz
    // çalıştırmak hem israf hem de iki farklı görüntü demek olurdu.
    audioEngine: () => audio,
    stack: () => stack,
    // T-bar (#905): panel önizlemesi de çıkışlarla aynı karışımı gösteriyor
    tbar: (m) => { if (stack) stack.tbar(m); },
    onFrame: (fn) => { frameTap = fn; },
    nextFrame: (fn) => { nextTaps.push(fn); },
    ingest,
    setPaused,
    setOutputOpen: (open) => {
      if (outputOpen === !!open) return;
      outputOpen = !!open;
      if (strainGov) strainGov.reset();
      strainThrottled = false;
      resize(true);
    },
    /* Ana sürecin ölçer iletisi (~30 Hz): çıkışların en kötü kaçan kare oranı ve en küçük
       Uyarlanır Çözünürlük ölçeği. Yalnız Otomatik kipte ve çıkış açıkken karar verir. */
    noteOutputStrain: (ratio, scale, now) => {
      if (!strainGov || !outputOpen) return;
      const t = now != null ? now : performance.now();
      const was = strainThrottled;
      strainThrottled = strainGov.update(t, ratio == null ? null : Number(ratio), scale == null ? 1 : Number(scale));
      if (was !== strainThrottled && cfg.power && cfg.power.previewRate === 'smart') resize(true);
    },
    previewThrottled: () => previewThrottled(),
    // Performans Ölçümü (#454): çıkış kapalıyken önizlemenin ölçümü
    perfWatch: () => { if (perf) perf.watch(); },
    perfReport: () => { const rep = perf && perf.on ? perf.report() : null; return rep && { w: stack ? stack.width : 0, h: stack ? stack.height : 0, cap: sceneFps(), rep }; },
    getLevels,
    // Yalnız web dışa aktarımı: [w, h] ya da null (bkz. forcedSize)
    setRenderSize: (w, h) => {
      if (!webOnly()) return false;
      forcedSize = w > 0 && h > 0 ? [Math.round(w), Math.round(h)] : null;
      resize(true);
      return true;
    },
    // Yalnız web dışa aktarımı: işin yapılandırması (çizelge bileşimi) ya da null
    setExportTimeline: (jobCfg) => {
      if (!webOnly()) return false;
      forcedTl = jobCfg ? window.SV.deepMerge(window.SV.defaultConfig(), jobCfg) : null;
      if (forcedTl) forcedTl.timeline = Object.assign({}, forcedTl.timeline, { useTimeline: true, itemEnabled: true });
      if (window.SVTimelineCompose) window.SVTimelineCompose.resetLive(tlLive);
      return true;
    },
    setFrameRate: (fps) => {
      if (!webOnly()) return false;
      forcedFps = fps > 0 ? Math.min(120, Number(fps)) : 0;
      frameAcc = 0;
      return true;
    },
    isPaused: () => paused,
    isLive: () => liveSource,
    // Çıkışların duyduğu ham tayf; ses gelmiyorsa null (önizleme o sırada demoya düşebilir)
    outputFreq: () => (lastFrame && performance.now() - lastAnyFrame < REAL_FRAME_TIMEOUT ? lastFrame.freq : null),
    // Rozet: Demo seçiliyken gerçek kareler yok sayılır (çıkışlar etkilenmez)
    setDemo: (on) => { demoForced = !!on; if (demoForced) lastRealFrame = 0; },
    isDemo: () => demoForced,
    // Ana süreçten son `ms` içinde (sessiz de olsa) ses karesi geldi mi
    hasConnection: (ms) => performance.now() - lastAnyFrame < (ms || 1500),
  };
})();
