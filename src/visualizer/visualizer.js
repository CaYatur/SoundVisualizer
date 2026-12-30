/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Görselleştirici penceresi kontrolcüsü.

   Sahne artık sabit bir tuval yığını değil, layers.js'in sürdüğü sıralı bir
   KATMAN listesidir (bkz. o dosyanın başındaki açıklama). Buradaki iş kare
   hızı sınırlaması, ses ölçüm bildirimi ve yapılandırmanın katman yığınına
   aktarılmasından ibarettir. */
(function () {
  /* Spout/Syphon yakalama penceresi (?svCapture=1): kompozitör şeffaf
     doğuyor; sayfa da ilk boyamada siyah basmamalı yoksa doku opak kalır.
     Asıl sahne applyConfig ile gelir — opak istenirse o zaman siyah dolar. */
  if (typeof location !== 'undefined' && /(?:\?|&)svCapture=1(?:&|$)/.test(location.search)) {
    document.documentElement.classList.add('sv-transparent');
    document.documentElement.style.background = 'transparent';
    if (document.body) document.body.style.background = 'transparent';
  }

  const stage = document.getElementById('stage');
  const logoImg = document.getElementById('logo');
  const hint = document.getElementById('hint');
  const errBox = document.getElementById('error');

  /* Yüzen pencere: çerçevesiz doğduğu için taşıma / boyut / köşe / kapat
     çubuğu yalnız --sv-floating iken çizilir. Tam ekran pencereler etkilenmez. */
  if (typeof window !== 'undefined' && window.SV_FLOATING) {
    document.documentElement.classList.add('sv-floating');
    const bar = document.createElement('div');
    bar.id = 'sv-float-bar';
    const grip = document.createElement('div');
    grip.className = 'sv-float-grip';
    // İkonlar ikon setinden (#665); set yüklenmemişse yazı
    const ico = (name, alt) => (window.SVIcons ? window.SVIcons.el(name) : document.createTextNode(alt));
    grip.appendChild(ico('grip', '::'));
    function chip(label, fn, icon, title) {
      const b = document.createElement('button');
      b.type = 'button';
      if (title) b.title = title;
      b.className = 'sv-float-chip';
      if (icon) b.appendChild(ico(icon, label)); else b.textContent = label;
      b.addEventListener('click', (e) => { e.preventDefault(); try { fn(); } catch { /* yok */ } });
      return b;
    }
    const sizes = document.createElement('div');
    sizes.className = 'sv-float-group';
    ['S', 'M', 'L'].forEach((k) => sizes.appendChild(chip(k, () => window.api.floatingSize(k.toLowerCase()))));
    const corners = document.createElement('div');
    corners.className = 'sv-float-group';
    [['tl', 'Sol üst köşe'], ['tr', 'Sağ üst köşe'], ['bl', 'Sol alt köşe'], ['br', 'Sağ alt köşe']].forEach((p) => {
      corners.appendChild(chip(p[0], () => window.api.floatingSnap(p[0]), 'corner-' + p[0], p[1]));
    });
    const close = document.createElement('button');
    close.className = 'sv-float-close';
    close.type = 'button';
    close.title = 'Kapat';
    close.appendChild(ico('x', 'x'));
    close.addEventListener('click', () => { try { window.api.floatingClose(); } catch { /* yok */ } });
    bar.appendChild(grip);
    bar.appendChild(sizes);
    bar.appendChild(corners);
    bar.appendChild(close);
    (document.body || document.documentElement).appendChild(bar);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { try { window.api.floatingClose(); } catch { /* yok */ } }
    });
  }



  /* Tam ekran gorsellestirici: F11 ile windowed olunca suruklenebilir olmali.
     Cercevesiz pencerede -webkit-app-region: drag sarti; kilit yalniz windowed. */
  if (typeof window !== 'undefined' && !window.SV_FLOATING && window.api && window.api.onWindowChrome) {
    const bar = document.createElement('div');
    bar.id = 'sv-win-bar';
    const grip = document.createElement('div');
    grip.className = 'sv-win-grip';
    const ico = (name, alt) => (window.SVIcons ? window.SVIcons.el(name) : document.createTextNode(alt));
    grip.appendChild(ico('grip', '::'));
    const label = document.createElement('span');
    label.textContent = 'Taşı';
    grip.appendChild(label);
    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'sv-win-lock';
    lockBtn.title = 'Konum ve boyutu kilitle';
    const setLockUi = (locked) => {
      lockBtn.classList.toggle('on', !!locked);
      document.documentElement.classList.toggle('sv-geo-locked', !!locked);
      lockBtn.textContent = '';
      lockBtn.appendChild(ico(locked ? 'lock' : 'unlock', locked ? 'Kilitli' : 'Açık'));
      const t = document.createElement('span');
      /* Kapaliyken eylem: Kilitle; acikken eylem: Kilidi ac */
      t.textContent = locked ? 'Kilidi aç' : 'Kilitle';
      lockBtn.appendChild(t);
    };
    let locked = false;
    lockBtn.addEventListener('click', (e) => {
      e.preventDefault();
      locked = !locked;
      setLockUi(locked);
      try { window.api.setGeometryLock(locked); } catch { /* yok */ }
    });
    setLockUi(false);
    bar.appendChild(grip);
    bar.appendChild(lockBtn);
    const mount = () => (document.body || document.documentElement).appendChild(bar);
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

    window.api.onWindowChrome((st) => {
      const show = !!(st && st.show);
      const was = document.documentElement.classList.contains('sv-windowed');
      document.documentElement.classList.toggle('sv-windowed', show);
      if (!show) {
        /* Tam ekran / PiP / henüz F11 yok: cubuk kesin gizli. */
        document.documentElement.classList.remove('sv-win-show');
      }
      if (typeof st.locked === 'boolean') {
        locked = st.locked;
        setLockUi(locked);
      }
      /* Yalniz windowed'a YENI geciste flash; config/PiP ayari tekrarinda degil. */
      if (show && !was) {
        document.documentElement.classList.add('sv-win-show');
        setTimeout(() => document.documentElement.classList.remove('sv-win-show'), 1800);
      }
    });
    try {
      window.api.getGeometryLock().then((v) => { locked = !!v; setLockUi(locked); }).catch(() => {});
    } catch { /* yok */ }
  }

  let cfg = window.SV.defaultConfig();
  const audio = new window.SVAudio();
  const sprites = new window.SVSprites(); // ek görsel nesneler / partiküller
  const media = new window.SVMedia(); // web kamerası / video katmanı
  let mediaOn = false;

  // Modülasyon matrisi: kaynakları kare başına hesaplar ve yapılandırmanın
  // modüle edilmiş bir KOPYASINI üretir; saklanan ayarlar değişmez.
  const modulator = new window.SVModulation.Modulator();
  let analysisWanted = true;
  let onBattery = false;

  /* Gösteri saati. Panel yalnızca durum değiştiğinde çıpa yollar; buradaki
     zaman o çıpadan kapalı formülle hesaplanır, böylece tüm ekranlar aynı
     kareyi gösterir ve kare başına IPC gerekmez. */
  let showAnchor = window.SVShowClock ? window.SVShowClock.idle() : null;
  // Ortak oturum saati (#544): yedeklilik açıkken modülasyon evresi buradan; yoksa null
  let sharedEpoch = typeof window.SV_SHARED_EPOCH === 'number' && Number.isFinite(window.SV_SHARED_EPOCH) ? window.SV_SHARED_EPOCH : null;
  /* Ortak vuruş saati (shared/beat-clock.js): panelin çıpası; yoksa null ve tempo eski yoldan */
  let beatWire = null;
  /* Karşılığı olmayan otomasyon hedefleri bir kez bildirilir. Her karede
     yazmak konsolu boğardı; hiç yazmamak da "otomasyon çalışmıyor" diye
     bildirilen ama sebebi görünmeyen bir hataya dönüşürdü. */
  const warnedTargets = Object.create(null);

  /* Öz test kancası. Otomasyonun çizim döngüsüne gerçekten ulaştığını
     ölçmek için: birim testi modelin doğru olduğunu gösterir, bu ise
     modelin uygulamaya BAĞLI olduğunu. İkincisi, bağlamayı unutmakla
     sessizce kaybedilir. */
  window.SVShowDebug = { time: 0, applied: 0, missing: 0, frames: 0 };

  /* Projeksiyon haritalaması bu pencerenin ekranına ait tanımı kullanır.
     Kimlik dönüşümündeyse hiç devreye girmez — kapalı haritalamanın maliyeti
     sıfır olmalı. */
  let mapper = new window.SVMapper.Mapper();
  let mapRevivedAt = 0;
  const displayId = window.SV_DISPLAY_ID;
  // Giden görüntü: OBS sayfası (http) ve Spout/Syphon yakalama penceresi
  const outgoingPage = location.protocol !== 'file:' || /(?:\?|&)svCapture=1(?:&|$)/.test(location.search);
  let mapCanvas = null;

  function outputDef(c) {
    const m = c && c.mapping;
    if (!m || m.enabled === false) return null;
    const outs = m.outputs || {};
    const own = (displayId != null && outs[displayId]) || outs.default || null;
    if (!own || window.SVWarp.isIdentity(own)) return null;
    return own;
  }

  const stack = new window.SVLayers.LayerStack(stage, { logoEl: logoImg });
  modulator.motionSource = () => stack.shaderVideo();
  // Süre ölçümü (#454): panel istedikçe çalışır, istek kesilince birkaç saniyede kendiliğinden durur
  const perf = window.SVPerfMeter ? new window.SVPerfMeter.Meter() : null;
  stack.perf = perf;
  let perfAt = 0;
  stack.setSprites(sprites);
  stack.setMedia(media);

  let raf = 0;
  let lastDraw = 0;
  let lastRaf = 0;
  let frameAcc = 0; // kare hızı sınırı için birikim sayacı
  /* Uyarlanır çözünürlük (#453, shared/adaptive-scale.js): kare kaçıyorsa çizim çözünürlüğü
     basamak basamak düşer, sahne hafifleyince geri yükselir. Kullanıcının ölçeğiyle çarpılır.
     Yalnız uygulamanın açtığı çıkış penceresinde (adresteki işaret); ölçüm araçlarında ve yayın
     katmanında kapalı. */
  const adaptiveHere = typeof location !== 'undefined' && /(?:\?|&)svAdaptive=1(?:&|$)/.test(location.search);
  const adaptive = adaptiveHere && window.SVAdaptiveScale ? window.SVAdaptiveScale.create() : null;
  const adaptiveOpts = { minPeriod: 0, floor: 0, hold: false };
  let autoScale = 1;
  /* Kaçan kare oranı (shared/frame-strain.js): panel önizlemesinin "Otomatik" kipi çıkış
     gerçekten zorlanıyor mu buradan öğreniyor. Uyarlanır Çözünürlük kapalıyken de ölçülür. */
  const strainMeter = window.SVFrameStrain ? window.SVFrameStrain.createMeter() : null;
  let dpr = window.devicePixelRatio || 1;
  let meterT = 0;
  /* Çizilen kare sayısı (#545, gösteri öncesi denetim): çıkış hedef kare
     hızını tutuyor mu. Saniyede bir güncellenir, ölçer iletisine biner. */
  let drawCount = 0;
  let fpsT = 0;
  let drawFps = 0;
  let fpsMeasured = false;
  let lastSilent = false;
  /* Yapılandırma geldiğinde en az bir kare boyanır (#template-output-lag).
     Sessizlikte duraklat açıkken ve ses yokken çizim atlanırdı; panel
     önizlemesi setConfig'te drawOnce + demo sesle güncellenirken açık
     çıkış önceki karenin piksellerinde kalıyordu. Bir sonraki sahne/
     şablon değişiminde geçiş veya ses o eski kareyi "önceki seçim" gibi
     gösteriyordu. Bayrak, applyConfig sonrası ilk gerçek çizimde iner. */
  let needsPaint = false;
  /* Davul vuruşu ölçer iletisine binmez (#437). Yerel yakalama karesi
     vuruşu ana süreçte gider. Bu yol dosya çalma içindir: yakalama
     karesi taze ise aynı vuruş ikinci kez gitmesin. */
  let hitSent = { kick: 0, snare: 0, hat: 0 };

  function oscHit(hits) {
    if (!cfg.oscOut || cfg.oscOut.enabled !== true || cfg.oscOut.hits === false) return;
    if (!window.api || !window.api.sendOscHit || !hits) return;
    if (audio.lastFrameTs && performance.now() - audio.lastFrameTs < 250) return;
    const msg = { kick: 0, snare: 0, hat: 0 };
    let changed = false;
    for (const k of ['kick', 'snare', 'hat']) {
      const v = hits[k] > 0 ? hits[k] : 0;
      msg[k] = v;
      if ((v > 0 || hitSent[k] > 0) && v !== hitSent[k]) changed = true;
    }
    if (!changed) return;
    hitSent = msg;
    window.api.sendOscHit(msg);
  }

  function oscAnalysis(audio) {
    if (!cfg.oscOut || cfg.oscOut.enabled !== true || cfg.oscOut.analysis === false) return null;
    const a = audio.analysis;
    if (!a) return null;
    return {
      centroid: a.centroid, rolloff: a.rolloff, flatness: a.flatness, crest: a.crest,
      flux: a.flux, spread: a.spread, loudness: a.loudness, peak: a.peak,
      dynamics: a.dynamics, harmonic: a.harmonic, percussive: a.percussive,
      width: a.width, correlation: a.correlation,
      pitchHz: a.pitch && a.pitch.hz,
      pitchNote: a.pitch && a.pitch.note,
      pitchConfidence: a.pitch && a.pitch.confidence,
      key: a.key && a.key.name,
      keyConfidence: a.key && a.key.confidence,
      chord: a.chord && a.chord.name,
      chordConfidence: a.chord && a.chord.confidence,
    };
  }

  /* 16 logaritmik bant, görsel bar motorunun balistiği olmadan. Masa
     sesi görür, çizimin yumuşatmasını değil. */
  function oscSpectrum(audio) {
    // WLED ses senkronu da aynı 16 bandı kullanır
    const forOsc = !!cfg.oscOut && cfg.oscOut.enabled === true && cfg.oscOut.analysis !== false;
    const forWled = !!cfg.wledSync && cfg.wledSync.enabled === true;
    if (!forOsc && !forWled) return null;
    const spec = audio.rawSpectrum ? audio.rawSpectrum() : null;
    if (!spec || !spec.length || !audio.binHz) return null;
    const n = 16;
    const out = new Array(n);
    const nyq = (audio.sampleRate || 48000) / 2;
    const log0 = Math.log(30);
    const log1 = Math.log(Math.min(16000, nyq));
    for (let i = 0; i < n; i++) {
      const f0 = Math.exp(log0 + (log1 - log0) * (i / n));
      const f1 = Math.exp(log0 + (log1 - log0) * ((i + 1) / n));
      let i0 = Math.max(0, Math.floor(f0 / audio.binHz));
      let i1 = Math.min(spec.length - 1, Math.ceil(f1 / audio.binHz));
      if (i1 < i0) i1 = i0;
      let s = 0;
      let c = 0;
      for (let k = i0; k <= i1; k++) { s += spec[k]; c++; }
      out[i] = c ? Math.min(1, s / c) : 0;
    }
    return out;
  }

  // --------------------------------------------------------------------------
  // Boyutlandırma
  // --------------------------------------------------------------------------
  /* DÖNDÜRME VE VİDEO DUVARI (shared/output-layout.js): yalnız fiziksel ekran çıkışı. Döndürme
     bütün sayfaya uygulanır, üstteki örtü ve yazılar da döner. */
  const OL = window.SVOutputLayout;
  const physical = !!OL && !outgoingPage && !window.SV_FLOATING;
  let wallCanvas = null;
  let wallFrame = { w: 2, h: 2 };
  let wallPattern = null;
  let wallPatternKey = '';
  function wallOn() { return physical ? OL.wallOf(cfg && cfg.outputLayout, displayId) : null; }

  function turnPage(deg) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const turned = deg === 90 || deg === 270;
    const st = document.body.style;
    st.position = deg ? 'absolute' : '';
    st.width = deg ? (turned ? H : W) + 'px' : '';
    st.height = deg ? (turned ? W : H) + 'px' : '';
    st.transformOrigin = deg ? '0 0' : '';
    st.transform = deg === 90 ? `translate(${W}px, 0) rotate(90deg)` : deg === 270 ? `translate(0, ${H}px) rotate(270deg)`
      : deg === 180 ? `translate(${W}px, ${H}px) rotate(180deg)` : '';
    return turned ? { w: H, h: W } : { w: W, h: H };
  }

  // Hizalama deseni bütün duvar düzlemine çizilir, sahneyle aynı yoldan panellere bölünür
  function patternFor(wall, w, h) {
    const key = JSON.stringify([wall, w, h]);
    if (key === wallPatternKey) return wallPattern;
    wallPatternKey = key;
    wallPattern = wallPattern || document.createElement('canvas');
    wallPattern.width = w;
    wallPattern.height = h;
    const x = wallPattern.getContext('2d');
    const unit = Math.min(w, h);
    x.fillStyle = '#101318';
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#00ff66';
    x.lineWidth = Math.max(2, unit * 0.004);
    x.beginPath();
    x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h);
    x.moveTo(w / 2 + unit * 0.42, h / 2);
    x.arc(w / 2, h / 2, unit * 0.42, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = x.fillStyle = '#ffffff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const p of OL.parts({ wall, cell: 'all' })) {
      const cw = p.sw * w;
      const ch = p.sh * h;
      x.strokeRect(p.sx * w + x.lineWidth, p.sy * h + x.lineWidth, cw - x.lineWidth * 2, ch - x.lineWidth * 2);
      x.font = '600 ' + Math.round(Math.min(cw, ch) * 0.12) + 'px system-ui, sans-serif';
      x.fillText((Math.round(p.dx * wall.cols) + 1) + ' · ' + (Math.round(p.dy * wall.rows) + 1), (p.sx + p.sw / 2) * w, (p.sy + p.sh * 0.2) * h);
    }
    return wallPattern;
  }

  function applyWall() {
    const on = wallOn();
    if (!on) {
      if (wallCanvas) { wallCanvas.remove(); wallCanvas = null; stage.classList.remove('sv-walled'); }
      return;
    }
    const src = mapCanvas || stack.surface();
    if (!src || !src.width || !src.height) return;
    if (!wallCanvas) {
      wallCanvas = document.createElement('canvas');
      wallCanvas.className = 'sv-wall';
      stage.appendChild(wallCanvas);
      stage.classList.add('sv-walled');
    }
    const W = wallFrame.w;
    const H = wallFrame.h;
    if (wallCanvas.width !== W) wallCanvas.width = W;
    if (wallCanvas.height !== H) wallCanvas.height = H;
    const x = wallCanvas.getContext('2d');
    const from = on.wall.pattern ? patternFor(on.wall, src.width, src.height) : src;
    x.clearRect(0, 0, W, H);
    for (const p of OL.parts(on)) {
      const x0 = Math.round(p.dx * W);
      const y0 = Math.round(p.dy * H);
      x.drawImage(from, p.sx * from.width, p.sy * from.height, p.sw * from.width, p.sh * from.height,
        x0, y0, Math.round((p.dx + p.dw) * W) - x0, Math.round((p.dy + p.dh) * H) - y0);
    }
  }

  /* Bu ekranın basıklık düzeltmesi. Haritalamayla aynı örüntü: ekran
     kimliğine özel tanım varsa o, yoksa 'default' (hepsi için). */
  function aspectDef(c) {
    if (wallOn()) return window.SVAspect.defaultOutput(); // duvar milimetreyle ölçülü: oran zaten doğru
    return window.SVAspect.resolve(c && c.aspect, displayId);
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    const box = turnPage(physical ? OL.rotationOf(cfg.outputLayout, displayId) : 0);
    const w = box.w;
    const h = box.h;
    // Arkaplan çözünürlük ölçeği katman yığınının tamamına uygulanır
    const rs = clamp(clamp(cfg.power.renderScale, 0.4, 1) * autoScale, 0.4, 1) * window.SVLowPower.outputScale(cfg, displayId, window.innerHeight * dpr);
    const fw = Math.round(w * dpr * rs);
    const fh = Math.round(h * dpr * rs);

    /* Basıklık düzeltmesi görüntüyü GERMEZ; tuvalin ŞEKLİNİ değiştirir.
       Sahne, panelin gerçek fiziksel oranında bir tuvale çizilir; tuval CSS
       ile %100'e gerildiği için sıkıştırmayı tarayıcı yapar. Bu yüzden
       kırpma da bant da oluşmaz.

       Kritik olan, bunun KATMAN YIĞININA uygulanması: arkaplan,
       görselleştirici, logo, yazı ve görsel nesnelerin hepsi aynı mantıksal
       uzayda çizildiği için tek ayarla hepsi birden düzelir. Görselleri tek
       tek önceden germek gereken durum tam olarak budur ve böylece ortadan
       kalkar. */
    const wall = wallOn();
    wallFrame = { w: Math.max(2, fw), h: Math.max(2, fh) };
    const r = wall ? OL.renderSize(fw, fh, wall) : window.SVAspect.renderSize(fw, fh, aspectDef(cfg));
    stack.resize(r.w, r.h);
    layoutCalib(r);
    layoutLogo();
  }

  // --------------------------------------------------------------------------
  // Kalibrasyon deseni
  //
  // Paneli ölçmek çoğu zaman mümkün değil; ama bir dairenin yuvarlak olup
  // olmadığı gözle görülür. Desen, sahneyle AYNI mantıksal tuvale çizilir ve
  // aynı sıkıştırmadan geçer — dolayısıyla daire ekranda yuvarlak göründüğü
  // anda düzeltme doğrudur. Kullanıcının tek yapması gereken kaydırıcıyı
  // oynatmak.
  // --------------------------------------------------------------------------
  let calibCanvas = null;

  function layoutCalib(r) {
    const def = aspectDef(cfg);
    const pattern = def.pattern || 'none';
    if (pattern === 'none') {
      if (calibCanvas && calibCanvas.parentNode) calibCanvas.parentNode.removeChild(calibCanvas);
      calibCanvas = null;
      return;
    }
    if (!calibCanvas) {
      calibCanvas = document.createElement('canvas');
      calibCanvas.style.position = 'absolute';
      calibCanvas.style.inset = '0';
      calibCanvas.style.width = '100%';
      calibCanvas.style.height = '100%';
      calibCanvas.style.pointerEvents = 'none';
      /* Haritalama tuvali 1000'de; desen onun da üstünde durmalı. Basıklık
         önce ayarlanır, yüzey haritalaması sonra — desen haritalamadan
         geçseydi hangi çarpıklığın hangisinden geldiği anlaşılmazdı. */
      calibCanvas.style.zIndex = '1001';
      stage.appendChild(calibCanvas);
    }
    if (calibCanvas.width !== r.w) calibCanvas.width = r.w;
    if (calibCanvas.height !== r.h) calibCanvas.height = r.h;
    drawCalib(calibCanvas, pattern);
  }

  function drawCalib(canvas, pattern) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const unit = Math.min(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(2, Math.round(unit * 0.004));
    ctx.strokeStyle = '#00ff66';
    ctx.globalAlpha = 0.95;

    if (pattern === 'grid') {
      /* Izgara: tek bir daire yalnızca merkezi anlatır, ızgara ise
         çarpıklığın ekranın her yerinde aynı olup olmadığını gösterir —
         değilse sorun basıklık değil, mercek ya da yüzey geometrisidir ve
         çözümü projeksiyon haritalaması olur. */
      const step = unit / 8;
      ctx.beginPath();
      for (let x = w / 2; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let x = w / 2 - step; x > 0; x -= step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = h / 2; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      for (let y = h / 2 - step; y > 0; y -= step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
      // Izgaranın karesi kare mi: ortaya bir referans daire
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, step * 2, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    const size = unit * 0.6;
    ctx.beginPath();
    if (pattern === 'square') {
      ctx.rect((w - size) / 2, (h - size) / 2, size, size);
    } else {
      ctx.arc(w / 2, h / 2, size / 2, 0, Math.PI * 2);
    }
    ctx.stroke();

    /* Artı işareti: gözle "yuvarlak mı" demek zor olabiliyor, ama iki kolun
       eşit uzunlukta görünüp görünmediği daha kolay seçiliyor. */
    ctx.beginPath();
    ctx.moveTo(w / 2 - size / 2, h / 2);
    ctx.lineTo(w / 2 + size / 2, h / 2);
    ctx.moveTo(w / 2, h / 2 - size / 2);
    ctx.lineTo(w / 2, h / 2 + size / 2);
    ctx.stroke();
  }

  // --------------------------------------------------------------------------
  // Sahne
  // --------------------------------------------------------------------------
  /* Timeline kullan modu: yalıtılmış bileşimin yığın durumu. */
  const tlLive = {};
  function applyScene() {
    if (window.SVTimelineCompose) window.SVTimelineCompose.resetLive(tlLive);
    analysisWanted = !window.SVAnalysis || window.SVAnalysis.neededBy(cfg);
    stack.setConfig(cfg);
    stack.setPostFX(cfg.postfx);
    /* Gövdenin zemini: saydam modda (yayın katmanı ya da "Şeffaf Arkaplan")
       boyanmaz. Bkz. SVLayers.pageBackground — satır içi renk sınıf
       kuralını ezdiği için masaüstü penceresi hiç saydamlaşmıyordu. */
    const pageBg = window.SVLayers.pageBackground(cfg);
    document.body.style.background = pageBg;
    document.documentElement.style.background = pageBg;
    stack.bindMedia(mediaOn && stack.shaderVideo ? stack.shaderVideo() : null);
  }

  /* Haritalama aşaması.

     Katman yığınının ürettiği görünür yüzeyi alır, büker ve kendi tuvalini
     sahneye koyar. Yığın CSS kompozit yolundayken (tek yüzey yok) tek yüzeye
     inmek gerekir; bunu yığından isteriz. */
  function applyMapping(c) {
    const out = outputDef(c);
    if (!out) {
      if (mapCanvas && mapCanvas.parentNode) mapCanvas.parentNode.removeChild(mapCanvas);
      mapCanvas = null;
      stack.setMapping(!!wallOn());
      return;
    }
    stack.setMapping(true);
    const src = stack.surface();
    if (!src) return;
    /* Haritalamanın bağlamı kaybolursa (#594) yeni bir örnek kuruluyor:
       eski tuval sahneden kalkıyor, yenisi aşağıda ilk çizimde yerine
       giriyor. En çok iki saniyede bir — GPU süreci daha kalkmadıysa yeni
       bağlam da hemen kaybolur. */
    if (mapper.contextLost && mapper.contextLost() && performance.now() - mapRevivedAt > 2000) {
      mapRevivedAt = performance.now();
      const old = mapper.canvas;
      try { mapper.dispose(); } catch { /* bağlam zaten gitti */ }
      if (old && old.parentNode) old.parentNode.removeChild(old);
      mapper = new window.SVMapper.Mapper();
      mapCanvas = null;
    }
    mapper.resize(src.width, src.height);
    if (!mapper.render(src, out, window.SVLayers.seeThrough(c))) return;
    if (mapCanvas !== mapper.canvas) {
      mapCanvas = mapper.canvas;
      mapCanvas.style.position = 'absolute';
      mapCanvas.style.inset = '0';
      mapCanvas.style.width = '100%';
      mapCanvas.style.height = '100%';
      mapCanvas.style.zIndex = '1000';
      if (!mapCanvas.parentNode) stage.appendChild(mapCanvas);
    }
  }

  function applyMedia() {
    /* Tekil oynatıcı hep kapalı: açık kalırsa ilk kamera iki kez istenir ve ikinci
       katmanın aygıtı hiç açılmaz. Medyayı katmanların havuzu oynatıyor. */
    mediaOn = Array.isArray(cfg.layers)
      && cfg.layers.some((l) => l && l.kind === 'media' && l.enabled !== false);
    media.apply({ enabled: false });
    stack.syncMedia(cfg);
  }

  // --------------------------------------------------------------------------
  // Logo
  // --------------------------------------------------------------------------
  function applyLogo() {
    const l = cfg.logo;
    if (l && l.enabled && l.src) {
      if (logoImg.src !== l.src) logoImg.src = l.src;
    }
    logoImg.style.display = 'none';
  }

  function layoutLogo() {
    // Logo yerleşimi ve ölçeklemesi LayerStack tuval katmanı tarafından yürütülür
    if (logoImg) logoImg.style.display = 'none';
  }

  // --------------------------------------------------------------------------
  // Render döngüsü
  // --------------------------------------------------------------------------
  /* Boşta ekran koruyucu: uzun sessizlikte karartma katmanı ve gezinen
     saat. DOM katmanı tuvalin üstünde; yalnızca ekran penceresi kararır.
     Giden görüntüye binmez: OBS sayfası (http) ve Spout/Syphon yakalama penceresi. */
  let saver = null;
  let saverEl = null;
  let saverTextAt = 0;
  function screensaverTick(cfg, dt) {
    const SS = window.SVScreensaver;
    if (!SS || outgoingPage) return;
    const c = cfg.screensaver;
    if (!saver) saver = SS.create();
    const silent = audio.level < 0.008 && audio.bass < 0.01;
    SS.update(saver, { silent, dt, now: performance.now(), cfg: c });
    if (!saver.amount) { if (saverEl) saverEl.style.display = 'none'; return; }
    if (!saverEl) {
      saverEl = document.createElement('div');
      saverEl.setAttribute('aria-hidden', 'true');
      saverEl.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;background:#000;';
      const lab = document.createElement('div');
      lab.style.cssText = 'position:absolute;transform:translate(-50%,-50%);color:rgba(255,255,255,.55);font:300 6vmin system-ui,sans-serif;text-align:center;white-space:pre;';
      saverEl.appendChild(lab);
      document.body.appendChild(saverEl);
    }
    const dim = Math.max(0, Math.min(1, c && c.dim != null ? c.dim : 0.85));
    saverEl.style.display = 'block';
    saverEl.style.background = 'rgba(0,0,0,' + (dim * saver.amount).toFixed(3) + ')';
    const lab = saverEl.firstChild;
    lab.style.left = (saver.x * 100).toFixed(2) + '%';
    lab.style.top = (saver.y * 100).toFixed(2) + '%';
    lab.style.opacity = String(saver.amount);
    const nowMs = Date.now();
    if (nowMs - saverTextAt > 1000) {
      saverTextAt = nowMs;
      const parts = [];
      if (!c || c.showClock !== false) parts.push(SS.clockText(new Date()));
      if (c && c.text) parts.push(String(c.text).slice(0, 80));
      lab.textContent = parts.join('\n');
    }
  }

  /* KULÜP KİPİ (shared/club-mode.js). Karartma bu pencerenin kendi sesinden: her çıkışta, OBS
     sayfasında ve paylaşılan dokuda da. Saydam çıkışta siyah kutu değil, boşluk. Ekran
     koruyucunun saati üstte kalır. */
  const CM = window.SVClubMode;
  const clubSilence = CM ? new CM.Silence() : null;
  let clubEl = null;
  let clubDark = false;
  let clubMsg = null;
  let clubFx = false;
  function clubTick(club, see) {
    const on = clubSilence.update(CM.peakDb(audio.freqRaw), performance.now() / 1000, club.silence);
    if (on && !clubEl) {
      clubEl = document.createElement('div');
      clubEl.setAttribute('aria-hidden', 'true');
      clubEl.style.cssText = 'position:fixed;inset:0;z-index:2147482990;pointer-events:none;background:#000;display:none;';
      document.body.appendChild(clubEl);
    }
    if (clubEl) clubEl.style.display = on && !see ? 'block' : 'none';
    document.documentElement.style.opacity = on && see ? '0' : '';
    if (on === clubDark) return;
    clubDark = on;
    needsPaint = true;
  }

  let outputFrozen = false; // çıkış dondurma (#1168)
  // Çıkış düzeyinde flaş sınırlayıcısı (flash-veil.js); açık mı bilgisi ana süreçten, sahneden değil
  let flashOn = window.SV_FLASH_GUARD === true;
  const flashVeil = window.SVFlashVeil ? window.SVFlashVeil.create(document) : null;
  let flashState = 'off';
  function frame(now) {
    raf = requestAnimationFrame(frame);

    // Kare hızı sınırlama.
    // requestAnimationFrame ekranın yenileme hızına kilitlidir; "şu kadar ms
    // geçti mi" karşılaştırması, sınır yenileme hızının tam böleni değilse
    // hedefin çok altına düşer (75 Hz ekranda 60 sınırı => 37.5 FPS).
    // Bunun yerine artan bir sayaç kullanılır: uzun vadeli ortalama tam olarak
    // istenen kare hızına oturur (75 Hz'de 60 için 5 tikin 4'ünde çizilir).
    const cap = window.SVLowPower.outputCap(cfg, displayId);
    const rafDt = lastRaf ? now - lastRaf : 16.7;
    lastRaf = now;
    if (strainMeter) strainMeter.tick(rafDt, cap > 0 ? 1000 / cap : 0);
    if (adaptive) {
      if (cfg.power.adaptiveScale === false) {
        if (autoScale !== 1) { adaptive.reset(); autoScale = 1; resize(); }
      } else {
        // Hedef: kare hızı sınırı varsa o, yoksa ekran; alt sınır kullanıcı ayarı (#453).
        // Nesne her karede yeniden kurulmuyor: çıkış penceresinde kare başına çöp bırakmasın
        adaptiveOpts.minPeriod = cap > 0 ? 1000 / cap : 0;
        adaptiveOpts.floor = cfg.power.adaptiveFloor;
        adaptiveOpts.hold = cfg.power.adaptiveHold === true; // yalnız ısınan telefon (mobile/thermal.js)
        const next = adaptive.tick(rafDt, adaptiveOpts);
        if (next != null) { autoScale = next; resize(); }
      }
    }
    if (cap > 0) {
      const interval = 1000 / cap;
      frameAcc += Math.min(rafDt, interval * 2); // sekme sonrası sıçramayı sınırla
      if (frameAcc < interval) return;
      frameAcc -= interval;
      if (frameAcc > interval) frameAcc = interval; // birikmeyi engelle
    } else {
      frameAcc = 0;
    }

    const drawGap = lastDraw ? now - lastDraw : 16.7;
    const dt = lastDraw ? Math.min(0.05, (now - lastDraw) / 1000) : 0.016;
    lastDraw = now;
    /* KARE EŞLEMESİ (#543). Ortak oturum saati varsa (ana süreç her zaman
       yolluyor; yedeklilikte birincilinki) `t` ondan ve rAF'ın dikey senkron
       damgasından: aynı makinedeki bütün pencereler aynı karede AYNI `t`yi
       hesaplar — canlandırma evresi, logo değişimi sırası, modülasyon. Eskiden
       her pencere kendi açılışından sayıyordu. */
    const t = sharedEpoch != null ? (performance.timeOrigin + now - sharedEpoch) / 1000 : now / 1000;
    if (window.__svFrameLog && window.__svFrameLog.length < 5000) window.__svFrameLog.push([performance.timeOrigin + now, t]);

    // Geçişte eski sahne de çiziliyor; onun göstergesi donmasın
    const timing = !!(perf && perf.on);
    if (timing) perf.frame(drawGap);
    audio.setAnalysis(analysisWanted || !!stack.trans);
    const anTm = timing ? perf.begin('analysis', '', '') : null;
    audio.update(dt);
    if (anTm) perf.end(anTm);
    const hits = audio.analysis && audio.analysis.hits;
    if (hits) oscHit(hits);
    screensaverTick(cfg, dt);
    const club = CM ? CM.normalize(cfg.clubMode) : null;
    if (club && (club.silence.enabled || clubDark)) clubTick(club, window.SVLayers.seeThrough(cfg));

    /* Sessizlikte duraklat (güç tasarrufu).

       Sahne geçişi sürerken duraklamak yok: geçiş ilerlemesini çizim
       karesi taşıyor. Karartma en çok müzik durduğunda kullanılıyor ve
       duraklama tam o anda panik düğmesini işlevsiz bırakıyordu. */
    let drawn = false;
    const silent = cfg.power.pauseOnSilence && audio.level < 0.008 && audio.bass < 0.01 && !stack.trans && !needsPaint;
    if (!silent) {
      /* SIRA BİLİNÇLİ: önce zaman çizelgesi otomasyonu TABANI yazar,
         sonra canlı modülasyon onun üstüne biner. Çizilmiş bir eğri
         değeri belirler, ona atanmış bir LFO da o değerin etrafında
         salınır — ses yazılımlarında beklenen davranış budur. Ters sıra
         çizilen eğriyi görünmez kılardı.
         Yazma kopyala-yaz: kullanıcının kayıtlı ayarına dokunulmaz. */
      let base = cfg;
      let showT = -1;
      /* Durmuş çizelge canlı çıkışı sürmesin (#961): yalnız oynarken
         (veya çıpa playing iken) otomasyon/sync yazar. Duraklatılmış
         kafanın bir klip üzerinde durması Sahne/Şablon seçimini ezmesin. */
      const tlDriving = !!(showAnchor && showAnchor.playing);
      const TC = window.SVTimelineCompose;
      if (TC && (TC.modeOn(cfg) || tlLive.on) && window.SVShowClock) {
        /* Timeline kullan: oynarken de duraklatılmışken de çıkış oynatma
           kafasındaki bileşim. Elle ayar (cfg) değişmez; mod kapanınca
           yığın elle ayara geri kurulur. */
        showT = TC.modeOn(cfg) ? window.SVShowClock.resolve(showAnchor || window.SVShowClock.idle(), Date.now()) : -1;
        const r = TC.live(cfg, showT, tlLive);
        base = r.cfg;
        // Video klipleri çizelge oynarken oynar, dururken kafanın karesinde bekler
        if (base.timelineComposition) {
          base.timelineComposition.playing = tlDriving;
          base.timelineComposition.rate = showAnchor && Number(showAnchor.rate) ? Number(showAnchor.rate) : 1;
        }
        if (r.rebuild) {
          analysisWanted = !window.SVAnalysis || window.SVAnalysis.neededBy(base);
          stack.setConfig(base);
          if (Array.isArray(base.layers) && base.layers.some((l) => l && l.kind === 'media' && l.enabled !== false)) stack.syncMedia(base);
        }
        if (r.fx) stack.setPostFX(base.postfx);
        if (stack.timelineRenderer) {
          const next = tlDriving ? TC.ahead(cfg, showT, tlLive, base.timelineComposition ? base.timelineComposition.rate : 1) : null;
          if (next) stack.timelineRenderer.warm(next);
          stack.timelineRenderer.warmStep(performance.now());
        }
        window.SVShowDebug.time = showT;
        window.SVShowDebug.composed = r.restore ? null : (tlLive.active || []).slice();
        window.SVShowDebug.black = !!tlLive.black;
        if (r.restore) showT = -1;
      } else if (tlDriving && cfg.timeline && cfg.timeline.enabled && cfg.timeline.itemEnabled !== false && window.SVTimeline && window.SVShowClock) {
        showT = window.SVShowClock.resolve(showAnchor, Date.now());
        const auto = window.SVTimeline.applyAutomation(cfg, cfg.timeline, showT);
        base = auto.cfg;
        window.SVShowDebug.time = showT;
        window.SVShowDebug.applied = auto.applied;
        window.SVShowDebug.missing = auto.missing ? auto.missing.length : 0;
        window.SVShowDebug.frames++;
        if (auto.missing) {
          for (const path of auto.missing) {
            if (warnedTargets[path]) continue;
            warnedTargets[path] = 1;
            console.warn('[çizelge] otomasyon hedefi yapılandırmada yok: ' + path);
          }
        }
      }
      /* Yedeklilik (#544): ortak oturum saati varsa modülasyon evresi ondan
         — iki makinede (ve aynı makinenin pencerelerinde) aynı LFO, rastgele
         ve vuruş evresi. Yoksa eski davranış: pencerenin kendi saati. */
      // Duvar saati karenin damgasından: aynı karede bütün pencereler aynı vuruş yerinde
      const live = beatWire && window.SVBeatClock ? window.SVBeatClock.sampleWire(beatWire, Date.now() - (performance.now() - now)) : null;
      if (live) {
        modulator.update(base, audio, t, dt, live);
      } else if (sharedEpoch != null) {
        // `t` zaten ortak saatte (yukarıda); vuruş evresi de ondan
        const md = base.modulation || {};
        const bpm = md.bpm > 0 ? md.bpm : 120;
        const beats = (t * bpm) / 60;
        modulator.update(base, audio, t, dt, { bpm, beatPhase: beats - Math.floor(beats), barPhase: beats / 4 - Math.floor(beats / 4) });
      } else {
        modulator.update(base, audio, t, dt);
      }
      const mcfg = modulator.apply(base, dt);
      // Efekt zinciri nesneleri setChain() ile yakalandığı için modüle edilmiş
      // parametrelerin ulaşması ancak zincir yeniden verilerek olur
      if (modulator.touches('postfx')) stack.setPostFX(mcfg.postfx);
      if (club && (club.sections.enabled || clubFx)) {
        const fx = CM.chain(mcfg.postfx, clubMsg, club, Date.now());
        if (fx !== mcfg.postfx || clubFx) stack.setPostFX(fx);
        clubFx = fx !== mcfg.postfx;
      }
      if (showT >= 0 && stack.syncTimeline) stack.syncTimeline(cfg.timeline, showT);
      if (!outputFrozen) stack.draw(audio, mcfg, t, dt);
      needsPaint = false;
      drawn = !outputFrozen;
      reportMediaTimes(mcfg);
      drawCount++;
      const mapTm = timing ? perf.begin('mapping', '', '') : null;
      applyMapping(mcfg);
      applyWall();
      if (mapTm) perf.end(mapTm);
    }
    if (flashVeil && (flashOn || flashState !== 'off')) {
      const m = cfg && Number.isFinite(Number(cfg.master)) ? Math.max(0, Math.min(1, Number(cfg.master))) : 1;
      const st = flashVeil.tick(stack, { on: flashOn, drawn, master: clubDark ? 0 : m, mapped: !!mapCanvas || !!wallCanvas, page: window.SVLayers.pageBackground(cfg) }, now);
      if (st !== flashState) {
        flashState = st;
        window.api.sendMessage({ type: 'flash-guard', state: st, disp: window.SV_DISPLAY_ID == null ? '' : String(window.SV_DISPLAY_ID) });
      }
    }
    if (timing) {
      perf.endFrame();
      if (now - perfAt > 500) {
        perfAt = now;
        const rep = perf.report();
        if (rep) window.api.sendMessage({ type: 'perf', disp: window.SV_DISPLAY_ID == null ? '' : String(window.SV_DISPLAY_ID), w: stack.width, h: stack.height, cap, rep });
      }
    }
    lastSilent = silent;
    if (!fpsT) fpsT = now;
    if (now - fpsT >= 1000) { drawFps = (drawCount * 1000) / (now - fpsT); drawCount = 0; fpsT = now; fpsMeasured = true; }

    // logo LayerStack tuval katmanı tarafından çizilir; DOM öğesi gizli kalır
    if (logoImg && logoImg.style.display !== 'none') {
      logoImg.style.display = 'none';
    }

    /* "Ses alınamıyor" uyarısı çıkışta GÖSTERİLMEZ. Çıkış pencereleri (ana ekranlar,
       yüzen pencere, OBS/yayın sayfası) seyirciye gider; ses kaynağı seçilmemişken bile
       ekranın ortasında operatör iletisi görünüyordu. Uyarı yalnız yönetici panelinin
       önizlemesinde (src/admin/preview.js, #pvAudioHint). */
    if (hint.style.display === 'block') hint.style.display = 'none';

    // seviye göstergesini ve LED spektrumunu ana sürece bildir (~30 Hz)
    if (now - meterT > 32) {
      meterT = now;
      // palette() gradyan katmanında gl.readPixels kullanır ve GPU işlem
      // hattını senkron olarak bekletir. Yalnızca Dynamic Lighting gerçekten
      // arkaplan renklerini istediğinde çağrılır.
      /* Kaynak `milkdrop` ise (#589) palet o anki görüntüden: hangi ışık
         çıkışı açıksa onun için. Şerit sekiz dilim ister. WLED matrisi
         karenin kendisini ister (#1065). Yığında görüntü yoksa arkaplana
         düşülüyor, ışık sönmesin. */
      const lightSrc = cfg.lighting?.paletteSource;
      const lightsOut = !!cfg.lighting?.enabled || !!cfg.openrgb?.enabled || !!cfg.artnet?.enabled
        || !!cfg.sacn?.enabled || !!cfg.wled?.enabled;
      const generalOut = !!cfg.lighting?.enabled || !!cfg.openrgb?.enabled;
      const lightMode = cfg.lighting && cfg.lighting.mode;
      const wantsBackground = generalOut && (lightSrc === 'background'
        || lightMode === 'background-sync'
        || lightMode === 'threshold-background-burst'
        || lightMode === 'ambient-fusion');
      let backgroundColors = [];
      if (lightSrc === 'milkdrop' && lightsOut) {
        backgroundColors = stack.milkdropColors(8);
        if (!backgroundColors.length) backgroundColors = stack.palette(cfg);
      } else if (wantsBackground) {
        backgroundColors = stack.palette(cfg);
      }
      let lightBars;
      const LR = window.SVLightingRender;
      if (generalOut && LR && audio.rawSpectrum && audio.binHz) {
        lightBars = LR.spectrumColumns(audio.rawSpectrum(), audio.binHz, 32);
      }
      let matrixPixels = null;
      let matrixSampleCols = 0;
      let matrixSampleRows = 0;
      const MP = window.SVMatrixPicture;
      if (lightSrc === 'milkdrop' && cfg.wled && cfg.wled.enabled && cfg.wled.mode === 'matrix' && MP) {
        const grid = MP.gridOf(MP.ledCount(cfg.wled), cfg.wled);
        const size = MP.sampleSize(grid.cols, grid.rows);
        matrixPixels = MP.capture(stack, size.cols, size.rows);
        matrixSampleCols = size.cols;
        matrixSampleRows = size.rows;
      }
      /* Sayfanın o an çizdiği preset tanı için de saklanıyor (#585): her
         ekranın aynı preseti gösterip göstermediği buradan okunuyor. */
      const mdPreset = stack.milkdropPreset();
      window.SVMdLive = mdPreset;
      window.api.sendAudioMeter({
        level: audio.level,
        bass: audio.bass,
        mid: audio.mid,
        treble: audio.treble,
        time: now / 1000,
        backgroundColors,
        bars: lightBars,
        ready: audio.ready,
        // İlk ölçüm bitene kadar null: denetim açılıştaki ilk saniyeyi "0 fps" sanıyordu
        fps: fpsMeasured ? drawFps : null,
        paused: lastSilent,
        fpsCap: window.SVLowPower.outputCap(cfg, displayId),
        // Panel önizlemesi (Otomatik): kaçan kare oranı ve Uyarlanır Çözünürlük ölçeği
        strain: strainMeter ? strainMeter.ratio() : null,
        autoScale,
        /* MilkDrop presetinin `monitor` değişkeni. Yeni bir IPC kanalı
           açmak yerine bu ~30 Hz mesaja biniyor: değer yazar aracı, kare
           başına doğruluk gerekmiyor ve ek kanal ek bakım demek. */
        mdMonitor: stack.milkdropMonitor(),
        /* O an çizilen MilkDrop preseti. Otomatik geçiş seçimini ayara
           yazmıyor; panel ekranda ne olduğunu, önizleme ve diğer ekranlar
           da neyi izleyeceğini buradan öğreniyor. */
        mdPreset,
        // Kendi geçişi olan katmanların seçimi (#905); yoksa null
        mdLayers: stack.milkdropLayers(),
        analysis: oscAnalysis(audio),
        spectrum: oscSpectrum(audio),
        matrixPixels: matrixPixels && matrixPixels.length ? matrixPixels : undefined,
        matrixSampleCols: matrixPixels && matrixPixels.length ? matrixSampleCols : undefined,
        matrixSampleRows: matrixPixels && matrixPixels.length ? matrixSampleRows : undefined,
      });
    }
  }

  // --------------------------------------------------------------------------
  // Yapılandırma uygula (ses yakalama ANA SÜREÇTE yönetilir)
  // --------------------------------------------------------------------------
  /* VİDEO KATMANI SESİ (#1175). Sesi açık video katmanının oynatma konumu her 250 ms'de
     panele gider (genel pencere iletisi); ses yalnız panelden çalar ve bu konumu izler.
     Birden çok çıkış penceresi bildirir; panel en küçük ekran kimliğini seçer. Dışa
     aktarıcı ve yayın katmanında bu köprü yok (sessiz kalır). */
  let mediaTimeAt = 0;
  function reportMediaTimes(c) {
    const now = performance.now();
    if (now - mediaTimeAt < 250 || !window.api || typeof window.api.sendMessage !== 'function' || !stack.mediaOf) return;
    mediaTimeAt = now;
    const list = c && Array.isArray(c.layers) ? c.layers : [];
    for (const l of list) {
      if (!l || l.kind !== 'media' || l.enabled === false) continue;
      const m = l.settings && l.settings.media;
      if (!m || m.soundOn !== true || m.source !== 'file') continue;
      const inst = stack.mediaOf(l);
      const v = inst && inst.video;
      if (!v || !(v.readyState >= 1)) continue;
      window.api.sendMessage({
        type: 'media-time', layer: String(l.id || ''), src: String(m.file || ''),
        t: v.currentTime, rate: v.playbackRate || 1, paused: !!v.paused || m.reverse === true,
        at: Date.now(), disp: window.SV_DISPLAY_ID == null ? '' : String(window.SV_DISPLAY_ID),
      });
    }
  }

  function applyConfig(newCfg) {
    cfg = window.SV.deepMerge(window.SV.defaultConfig(), newCfg);
    /* Düşük güç kipi (#458): yalnız bu pencerenin çizdiği kopya. Web çıkışı da bu
       sayfayı kullanıyor ama onda bu köprü yok (web-shim): OBS kaynağı değişmiyor. */
    if (window.SVLowPower && window.api.getPowerSource) cfg = window.SVLowPower.apply(cfg, onBattery);

    /* Sahne / şablon / kip: yığın güncellendi; sessizlik çizimi atlasa bile
       açık ekran yeni seçimi bir karede göstersin (önizlemedeki drawOnce gibi). */
    needsPaint = true;
    // Kitaplık yazı tipleri (#1176): yüklenene dek metin yedek yığınla çizilir
    if (window.SVFontRuntime) window.SVFontRuntime.sync(cfg);
    applyMedia();
    applyScene();
    applyLogo();
    document.body.style.cursor = (window.SV_FLOATING || !cfg.power.hideCursor) ? 'default' : 'none';
    /* Konumu kilitli yüzen pencerede çubuk hiç görünmez. Kilit yalnız fareyle
       taşımayı kapatıyordu; çubuk üzerine gelince açılıyor, köşe ve S/M/L
       düğmeleri pencereyi kilitliyken de taşıyıp boyutlandırıyordu. Panelin
       kendi düğmeleri ve ESC ile kapatma çalışmaya devam eder. */
    if (window.SV_FLOATING) {
      document.documentElement.classList.toggle('sv-float-locked', !!(cfg.floating && cfg.floating.locked));
    }
    /* Sayfanın zemini de kalkmalı; pencere şeffaf doğsa bile body siyah
       boyadığı sürece arkasındaki masaüstü görünmez. */
    document.documentElement.classList.toggle('sv-transparent',
      window.SVLayers.seeThrough(cfg));
    applyBackgroundKey(cfg);

    audio.applyConfig(cfg.audio);
    applyMaster();
    resize();
  }

  /* Ana opaklık sahnenin üstünde siyah bir tül. 1 tülü yok eder.
     Şeffaf arkaplanda (OBS katmanı, masaüstü üstü pencere) siyah tül
     masaüstünü karartırdı: orada sayfanın kendisi saydamlaşır. */
  function applyMaster() {
    const veil = document.getElementById('masterVeil');
    if (!veil) return;
    const m = cfg && Number.isFinite(Number(cfg.master)) ? Number(cfg.master) : 1;
    const o = Math.max(0, Math.min(1, m));
    const see = !!(window.SVLayers && window.SVLayers.seeThrough(cfg));
    veil.style.opacity = see ? '0' : String(1 - o);
    document.body.style.opacity = see && o < 1 ? String(o) : '';
  }

  /* Şeffaf arkaplanda arkaplan efektinin koyu yerleri saydamlaşır.
     Süzgeç tek bir SVG renk matrisi (eşik: SVLayers.keyMatrix). CSS kompozit
     yolunda arkaplan tuvaline CSS ile (visualizer.css, `.sv-bgkey`), tek
     yüzey yolunda (efekt zinciri, sahne geçişi) çizim sırasında aynı
     süzgeçle uygulanıyor; iki yol aynı görüntüyü veriyor. */
  let keyMatrixEl = null;
  function applyBackgroundKey(c) {
    const L = window.SVLayers;
    const on = L.seeThrough(c);
    if (on && !keyMatrixEl) {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('width', '0');
      svg.setAttribute('height', '0');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.position = 'absolute';
      const filter = document.createElementNS(NS, 'filter');
      filter.setAttribute('id', 'sv-bg-key');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      keyMatrixEl = document.createElementNS(NS, 'feColorMatrix');
      keyMatrixEl.setAttribute('type', 'matrix');
      filter.appendChild(keyMatrixEl);
      svg.appendChild(filter);
      document.body.appendChild(svg);
    }
    if (keyMatrixEl) keyMatrixEl.setAttribute('values', L.keyMatrix(c));
    document.documentElement.classList.toggle('sv-bgkey', on);
    stack.setKeyFilter(on ? 'url(#sv-bg-key)' : null);
  }

  // --------------------------------------------------------------------------
  // Yardımcılar
  // --------------------------------------------------------------------------
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function showError(msg) {
    errBox.textContent = msg;
    errBox.style.display = 'block';
    /* Konsola da yazılıyor: yayın katmanında DevTools açan kullanıcı sebebi
       orada arıyor. v3.1.3'te hata yalnız gizli bir kutudaydı. */
    console.error('[görselleştirici] ' + msg);
  }

  // --------------------------------------------------------------------------
  // Başlat
  // --------------------------------------------------------------------------
  async function init() {
    if (!window.api) {
      showError('Başlatılamadı: pencere köprüsü yok');
      return;
    }
    // Studio presetleri (kullanıcının kendi shader'ları) ana süreçte tutulur.
    // Dinleyici listeden ÖNCE kurulur: kayıt o sırada gelirse yayın düşmesin
    // ve çıkış yeniden başlatılana kadar eski shader'da kalmasın.
    let presetsReady = false;
    const earlyDeltas = [];
    let presetGen = 0;
    let presetCatchBusy = false;
    const onPresetDelta = (d) => {
      const S = window.SVPresets;
      const ups = (d && Array.isArray(d.upsert)) ? d.upsert : [];
      const studio = ups.some((p) => p && p.kind !== 'milkdrop') ||
        (d && Array.isArray(d.remove) ? d.remove : []).some((id) => { const p = S.get(id); return !!p && p.kind !== 'milkdrop'; });
      let patched = false;
      if (typeof cfg !== 'undefined' && cfg && cfg.milkdrop) {
        for (let i = 0; i < ups.length; i++) {
          const p = ups[i];
          if (p && p.kind === 'milkdrop' && p.id === cfg.milkdrop.presetId && typeof p.source === 'string' && p.source !== cfg.milkdrop.source) {
            cfg.milkdrop = Object.assign({}, cfg.milkdrop, { source: p.source, name: p.name || cfg.milkdrop.name });
            patched = true;
            break;
          }
        }
      }
      S.applyDelta(d);
      if (studio) {
        stack.dispose();
        applyScene();
      } else if (patched && typeof applyConfig === 'function') {
        applyConfig(cfg);
      }
    };
    async function catchPresets() {
      if (!window.api.presetsSince || presetCatchBusy) return;
      presetCatchBusy = true;
      try {
        const page = await window.api.presetsSince(presetGen);
        if (!page) return;
        const nextGen = Number(page.gen) || 0;
        if (page.reset || page.bulk) {
          presetGen = nextGen;
          window.SVPresets.setUser(await window.api.getPresets());
          stack.dispose();
          applyScene();
          return;
        }
        presetGen = nextGen;
        const up = page.upsert || [];
        const rm = page.remove || [];
        if (!up.length && !rm.length) return;
        onPresetDelta({ upsert: up, remove: rm, gen: nextGen });
      } catch { /* ana süreç kapandıysa bir sonraki tur dener */ }
      finally { presetCatchBusy = false; }
    }
    if (window.api && window.api.onPresetsDelta) {
      window.api.onPresetsDelta((d) => {
        if (d && d.gen) presetGen = Math.max(presetGen, Number(d.gen) || 0);
        if (!presetsReady) { earlyDeltas.push(d); return; }
        onPresetDelta(d);
      });
    }
    let headGen = 0;
    try {
      if (window.api.presetsHead) {
        const head = await window.api.presetsHead();
        headGen = head && Number(head.gen) || 0;
      }
    } catch { headGen = 0; }
    try {
      window.SVPresets.setUser(await window.api.getPresets());
    } catch { /* preset yoksa yerleşiklerle devam */ }
    presetsReady = true;
    let maxEarly = 0;
    for (let i = 0; i < earlyDeltas.length; i++) {
      const d = earlyDeltas[i];
      if (d && d.gen) maxEarly = Math.max(maxEarly, Number(d.gen) || 0);
      onPresetDelta(d);
    }
    try {
      if (window.api.presetsSince) {
        const page = await window.api.presetsSince(headGen);
        if (page) {
          presetGen = Math.max(maxEarly, Number(page.gen) || 0);
          if (page.reset || page.bulk) {
            try { window.SVPresets.setUser(await window.api.getPresets()); } catch { /* liste yok */ }
            stack.dispose();
            applyScene();
          } else if ((page.upsert && page.upsert.length) || (page.remove && page.remove.length)) {
            onPresetDelta({ upsert: page.upsert || [], remove: page.remove || [], gen: page.gen });
          }
        }
      }
    } catch { /* yakalama yoksa yayın yeter */ }
    presetGen = Math.max(presetGen, maxEarly);
    /* Yedek yoklama; paneldekiyle aynı aralık ve görünürlük koşulu. Ana
       süreç MCP isteğinden ve dosya izleyicisinden sonra farkı zaten
       yayınlıyor. 400 ms'de bir her görselleştirici penceresi preset
       klasörünü ana süreçte baştan okutuyordu (#695). */
    const MCP_PRESET_POLL_MS = 3000;
    setInterval(() => {
      if (cfg && cfg.mcp && cfg.mcp.enabled && !document.hidden) catchPresets();
    }, MCP_PRESET_POLL_MS);
    window.addEventListener('focus', () => { catchPresets(); });
    window.api.onPresets((list) => {
      window.SVPresets.setUser(list);
      // Seçili preset düzenlendiyse motorun kaynağı yenilensin
      stack.dispose();
      applyScene();
    });

    let rawCfg = null;
    /* Bu ekrana sabitlenen kayıtlı sahne (#1179). Canlı ayar aynen gelir ve saklanır; sahne
       alanları burada değişir. Karartma ve sahneye ait olmayan her ayar canlıdan. */
    let viewScene = null;
    const viewed = (raw) => {
      const V = window.SVStreamView;
      if (!viewScene || !V || !raw) return raw;
      return V.apply(raw, { scene: '', layers: [] }, viewScene, { keys: window.SVSchema.SCENE_KEYS, defaults: window.SV.defaultConfig(), merge: window.SV.deepMerge, clone: window.SV.clone });
    };
    if (window.api.onViewScene) {
      window.api.onViewScene((s) => {
        viewScene = s && s.data ? s : null;
        if (rawCfg) applyConfig(viewed(rawCfg));
      });
    }
    /* Yapılandırmadan ÖNCE sorulur: requestConfig ile onConfig arasında başka bekleme olmamalı,
       arada gönderilen ayar kaybolurdu. */
    if (window.api.requestViewScene) viewScene = await Promise.resolve(window.api.requestViewScene()).catch(() => null);

    const saved = await window.api.requestConfig();
    if (saved) cfg = window.SV.deepMerge(window.SV.defaultConfig(), saved);
    /* Ana süreçten gelen son ham yapılandırma. Panel kaydırıcı sürüklerken
       yalnız değişen üst düzey anahtarları yolluyor (config-patch); yama bu
       kopyanın üstüne konur. Tam yapılandırma gelmeden yama uygulanmaz. */
    rawCfg = saved || null;

    applyConfig(viewed(cfg));

    // Ana süreçten gelen ses karelerini al
    window.api.onNativeAudio((frame) => audio.ingestFrame(frame));
    window.api.onConfig((c) => { rawCfg = c; applyConfig(viewed(c)); });
    if (window.api.onPowerSource) {
      const followPower = (s) => {
        const b = !!(s && s.onBattery);
        if (b === onBattery) return;
        onBattery = b;
        if (rawCfg) applyConfig(viewed(rawCfg));
      };
      window.api.onPowerSource(followPower);
      window.api.getPowerSource().then(followPower).catch(() => {});
    }
    if (window.api.onConfigPatch) {
      window.api.onConfigPatch((p) => {
        if (!rawCfg || !p || typeof p !== 'object') return;
        rawCfg = Object.assign({}, rawCfg, p);
        applyConfig(viewed(rawCfg));
      });
    }
    if (window.api.onShowClock) window.api.onShowClock((a) => { showAnchor = a; });
    if (window.api.onPerfWatch && perf) window.api.onPerfWatch(() => perf.watch());
    if (window.api.onMomentaryFx) window.api.onMomentaryFx((list) => { if (stack) stack.setMomentary(list); });
    if (window.api.onMediaScrub) window.api.onMediaScrub((m) => { if (stack && m) stack.scrubMedia(m.layerId, m.frac); });
    if (window.SVTbarHold) window.SVTbarHold.attach(stack);
    if (window.api.onTbar) window.api.onTbar((m) => { if (stack) stack.tbar(m); });
    /* Dondur / sessiz (#1168): donukken çizim atlanır, tuval son kareyi gösterir; ses çözümlemesi sürer. */
    /* Donunca oynayan DOM videoları da durur (yoksa video katmanı kareyi ilerletirdi);
       çözülünce yalnız bizim durdurduklarımız sürer. Web çıkışı (OBS) aynı iletiyi alır. */
    const frozenMedia = new Set();
    const onSafety = (m) => {
      flashOn = !!(m && m.flash);
      const freeze = !!(m && m.freeze);
      if (freeze && !outputFrozen) {
        document.querySelectorAll('video, audio').forEach((v) => { if (!v.paused) { frozenMedia.add(v); try { v.pause(); } catch (e) { /* çözülmemiş */ } } });
      } else if (!freeze && outputFrozen) {
        frozenMedia.forEach((v) => { if (v.isConnected) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } });
        frozenMedia.clear();
      }
      outputFrozen = freeze;
      if (m && m.mute) document.querySelectorAll('video, audio').forEach((v) => { v.muted = true; });
    };
    if (window.api.onOutputSafety) window.api.onOutputSafety(onSafety);
    if (window.api.getOutputSafety) window.api.getOutputSafety().then((m) => { if (m) onSafety(m); }).catch(() => {});
    /* Panelle aynı ekranda açılan tam ekran paneli tamamen örtüyor; "ESC ile çıkış" notu da
       panelin altında kalıyordu. Ana süreç yalnız bu durumda (ve ESC kilitli değilken) kısa bir
       not yollar. Not sayfa katmanında: tuvale çizilmez, Spout'a, yayına ve dışa aktarıma girmez. */
    if (window.api.onExitHint) window.api.onExitHint((m) => {
      const text = m && typeof m.text === 'string' ? m.text : '';
      if (!text) return;
      /* En çok üç kez. Projektöre AYNALANMIŞ bir dizüstü Electron için tek ekran: ana süreç notu
         "panelle aynı ekran" sanıp yollar ve seyirci de görürdü. Yeni kullanıcı notu görür,
         düzenli çalan kullanıcı bir süre sonra görmez. Depo yoksa (gizli kip) not yine çıkar. */
      let seen = 0;
      try { seen = Number(localStorage.getItem('sv-exit-hint-count')) || 0; } catch (e) { seen = 0; }
      if (seen >= 3) return;
      try { localStorage.setItem('sv-exit-hint-count', String(seen + 1)); } catch (e) { /* depo kapalı */ }
      let n = document.getElementById('svExitHint');
      if (!n) {
        n = document.createElement('div');
        n.id = 'svExitHint';
        n.setAttribute('role', 'status');
        document.body.appendChild(n);
      }
      n.textContent = text;
      n.classList.remove('out');
      clearTimeout(n._t1); clearTimeout(n._t2);
      n._t1 = setTimeout(() => n.classList.add('out'), Math.max(1000, Number(m.ms) || 3500));
      n._t2 = setTimeout(() => { if (n.parentNode) n.parentNode.removeChild(n); }, Math.max(1000, Number(m.ms) || 3500) + 700);
    });
    if (window.api.onBeatClock) {
      window.api.onBeatClock((w) => {
        beatWire = window.SVBeatClock ? window.SVBeatClock.cleanWire(w) : null;
        if (beatWire) beatWire.seenAt = Date.now();
      });
    }
    if (window.api.onClubSection) {
      window.api.onClubSection((m) => {
        clubMsg = CM ? CM.cleanMessage(m) : null;
        if (clubMsg) clubMsg.seenAt = Date.now();
      });
    }
    if (window.api.onSharedClock) window.api.onSharedClock((c) => { sharedEpoch = c && Number.isFinite(c.epoch) ? c.epoch : null; });
    /* Açılışta gelen ileti dinleyiciden önce düşebiliyor (ölçüldü: iki
       pencerenin `t`si kendi açılışları kadar, 53 ms ayrıktı): istenir. */
    if (window.api.getSharedClock) {
      window.api.getSharedClock().then((c) => { if (c && Number.isFinite(c.epoch)) sharedEpoch = c.epoch; }).catch(() => {});
    }
    if (window.SVLyricsClock && window.SVLyricsClock.install) window.SVLyricsClock.install(window.api);
    /* LİDERİN MILKDROP SEÇİMİ (#585). Bu sayfa lider değilse ana süreç
       liderin seçimini buraya yolluyor ve motor kendi sayacı yerine onu
       gösteriyor — her ekranda aynı preset, aynı tohum. Zaman damgası
       bu sayfanın saatiyle: mesaj kesilince izleme 1,5 sn'de düşüyor. */
    if (window.api.onMdFollow) {
      window.api.onMdFollow((p) => {
        window.SVMdFollow = p ? Object.assign({ at: performance.now() }, p) : null;
      });
    }
    /* MILKDROP SPRITE'LARI (#577): ana süreç başlatma/silme komutlarını her
       motora yolluyor; sayfa sırayla kuyruğa koyuyor. Pencerenin kendi
       tuşları (K + iki hane...) komutu ana sürece gönderiyor — web
       çıkışında bu çağrı yok, orada tuşlar bir şey yapmıyor. */
    if (window.SVMilkdropSprites) {
      window.SVMilkdropSprites.listen(window.api);
      if (window.api.milkdropSprite) spriteKeys(() => rawCfg && rawCfg.hotkeys);
    }
    /* Çalan parça çıpası. Her kare gelmez — kaynak konumu ancak ara sıra
       günceller — aradaki değeri katmanlar SVNowPlaying ile hesaplar.
       Müzik pencere açılmadan çalıyorsa ilk örnek bu satırdan önce
       gitmiş olabilir. Preload son örneği saklar; burada bir de ana
       sürecin güncel durumunu isteriz ve bu arada canlı mesaj geldiyse
       onu ezmeyiz. */
    if (window.SVLateEvent) {
      await window.SVLateEvent.catchUp(window.SVNowLive, window.api);
    } else if (window.api.onNowPlaying) {
      window.api.onNowPlaying((st) => { window.SVNowLive.state = st; });
    }
    if (window.SVLyricsSync && window.SVLyricsSync.installLibrary) {
      window.SVLyricsSync.installLibrary(window.api);
    }
    window.addEventListener('resize', resize);
    // Ölçekleme değişip pencere boyu aynı kalırsa resize gelmiyor: oran ayrıca izlenir
    const watchScale = () => {
      if (!window.matchMedia) return;
      const q = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
      if (q.addEventListener) q.addEventListener('change', () => { resize(); watchScale(); }, { once: true });
    };
    watchScale();

    raf = requestAnimationFrame(frame);
  }

  /* MilkDrop'un sprite tuşları (shared/milkdrop-sprites.js `spriteKey`).
     Kip açıkken sağ üstte kısa bir ipucu: ▶ başlatma, ■ silme, girilen
     haneler. Yakalama aşamasında dinleniyor: kipteyken ESC yüzen
     pencereyi kapatmasın, kipten çıksın. */
  /* hotkeysOf: kullanıcının kısayol ayarları (cfg.hotkeys). Kipi açan tuşlar shared/hotkeys.js
     kaydından (mdSpriteLaunchMode / mdSpriteKillMode / mdSpriteClear); kayıt yüklenmemişse
     MilkDrop'un K tuşları. */
  function spriteKeys(hotkeysOf) {
    const S = window.SVMilkdropSprites;
    const H = window.SVHotkeys;
    let st = { mode: '', digits: '' };
    let hint = null;
    let hideAt = 0;
    const show = () => {
      if (!hint) {
        hint = document.createElement('div');
        hint.className = 'sv-md-keys';
        hint.style.cssText = 'position:fixed;top:12px;right:14px;z-index:100000;pointer-events:none;' +
          'font:600 15px system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);padding:4px 10px;border-radius:6px;';
        (document.body || document.documentElement).appendChild(hint);
      }
      const label = st.mode ? 'Sprite ' + (st.digits + '__').slice(0, 2) : '';
      if (window.SVIcons) window.SVIcons.set(hint, st.mode ? (st.mode === 'kill' ? 'stop' : 'play') : '', label);
      else hint.textContent = label;
      hint.style.display = st.mode ? 'block' : 'none';
      hideAt = performance.now() + 4000;
    };
    // Kip dört saniye tuşsuz kalırsa kapanıyor
    setInterval(() => {
      if (st.mode && performance.now() > hideAt) { st = { mode: '', digits: '' }; show(); }
    }, 500);
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const act = H ? H.match(e, hotkeysOf ? hotkeysOf() : null, 'output') : undefined;
      const r = S.spriteKey(st, { key: e.key, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, act });
      st = r.st;
      if (r.used) {
        e.preventDefault();
        e.stopImmediatePropagation();
        show();
      }
      if (r.cmd) Promise.resolve(window.api.milkdropSprite(r.cmd)).catch(() => {});
    }, true);
  }

  /* Katman yığınına dışarıdan tek erişim noktası — panelin önizlemesindeki
     `SVPreview.stack()` ile aynı desen. Öz test (#572) WebGL bağlamını
     buradan bulduğu katmanda bilerek kaybettirip karelerin geri geldiğini
     ölçüyor; başka türlü çizen motora ulaşmanın yolu yok. */
  window.SVStage = { stack: () => stack, autoScale: () => autoScale };

  init().catch((e) => showError('Başlatılamadı: ' + (e && e.message ? e.message : e)));
})();
