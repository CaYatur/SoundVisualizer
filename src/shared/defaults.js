/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Hem yönetici panelinde hem görselleştirici penceresinde yüklenir.
   window.SV altında ortak varsayılanlar + yardımcılar sağlar. */
(function () {
  const DEFAULT_CONFIG = {
    version: 1,
    /* Gösteri ana opaklığı. 1 tam görüntü, 0 siyah. Sahne anı bunu
       değiştirmez; masa karartmadan bağımsız kısar. */
    master: 1,
    // Görselleştirmenin açılacağı ekranlar. Birden fazla seçilirse her birinde
    // ayrı bir tam ekran pencere açılır. `id` eski sürümlerle uyum için kalır.
    display: { id: null, ids: [], scenes: {} }, // scenes: ekrana sabitlenen kayıtlı sahne (display-scenes.js)

    audio: {
      /* Aygıt adları makineye özeldir; varsayılan her zaman sistem çıkışıdır.
         Liste iki tür kaynak taşıyabilir ve hepsi FFT'den önce karışır:
           'default' | '<aygıt adı>'              — çıkış (loopback) ya da mikrofon
           { kind:'app', match:'<exe adı>', mode } — tek bir uygulamanın sesi
         Uygulama hedefinde SÜREÇ KİMLİĞİ saklanmaz: uygulama kapanıp
         açıldığında kimlik değişir, ada göre yeniden bulunur.
         (bkz. src/shared/app-audio.js) */
      sources: ['default'],
      /* Sistem sesi kendi sürecimiz hariç yakalansın (#1213, Windows; zaman
         çizelgesi sesi zaten içeriden çözümleniyor, iki kez sayılmasın) */
      excludeSelf: true,
      /* Çizelge / video sesi çalarken canlı girişi kıs (#1175): yalnız çözümleme;
         dB, saniye (shared/internal-audio.js duckSettings) */
      duckInput: { enabled: false, amount: -18, attack: 0.08, release: 0.6, hold: 0.25 },
      sensitivity: 0.25, // genel kazanç
      smoothing: 0.5, // zaman yumuşatma (0..0.95)
      bassBoost: 2.05, // düşük frekans vurgusu
      humGuard: true, // 50/60 Hz şebeke uğultusu ve dip gürültüsü filtresi (akıllı sessizlik)
      // MilkDrop'un kendi giriş ayarları (genel analizden bağımsız, varsayılan nötr)
      milkdrop: { gate: false, gateThreshold: 0.02, gateHold: 0.5, gain: 1, smoothing: 0 },
    },

    background: {
      // Tüm türler ve grupları: shared/mode-catalog.js (#638)
      type: 'gradient',
      solidColor: '#08080f',
      /* Color mode for effect palettes (one source of truth for Admin + Layers).
         theme = gradient.colors, solid = solidColor x5, rainbow = fixed spectrum. */
      colorMode: 'theme', // 'theme' | 'solid' | 'rainbow'
      /* Şeffaf arkaplan. Açıkken görselleştirici penceresi arkasındaki
         masaüstünü gösterir ve düz renk arkaplan boyanmaz.
         DİKKAT: pencerenin şeffaflığı Electron'da yalnızca OLUŞTURULURKEN
         verilebiliyor; bu yüzden değişiklik ancak görselleştirici yeniden
         açılınca geçerli olur (panel de bunu yazıyor). */
      transparent: false,
      /* Şeffaf tam ekran: varsayılan görev çubuğunu DIŞLAR (workArea).
         Açıkken display.bounds + görev çubuğunun üstünde tutma — tam
         ekranı (görev çubuğu dahil) kaplar. Opak exclusive fullscreen
         zaten örtüğü için yalnızca şeffaf modda uygulanır. */
      coverTaskbar: false,
      /* Şeffaf arkaplanda arkaplan EFEKTİNİN saydamlık eşiği (0..1):
         parlaklığı bunun altında kalan yerler masaüstünü gösterir, siyah
         tamamen saydam. Bkz. SVLayers.keyMatrix. */
      transparentKey: 0.2,
      // Not: 2D arkaplan modları da bu bloğun colors/speed/audioReactivity/
      // brightness/vignette alanlarını okur; böylece renk seçiciler, hazır
      // şablonlar ve kullanıcı şablonları tüm arkaplan modlarında geçerli kalır.
      gradient: {
        colors: ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'],
        style: 'plasma', // 'soft' = yumuşak/parlamasız, 'plasma' = parlamalı
        speed: 0.5,
        drift: 0.05, // tek yönlü kayma miktarı
        wander: 0.85, // sınırlı gezinme/dolanma alanı
        orbit: 1.12, // renk alanlarının yörüngesel hareketi
        swirl: 0.8, // merkez çevresi iç dönüş
        scale: 1.1,
        warp: 0.58, // bozulma miktarı (akışkanlık)
        audioReactivity: 0.8, // sese tepki (akış/dalgalanma)
        brightness: 1.0, // temel parlaklık
        audioBrightness: 1.8, // ses patlaması parlaklığı (ayarlanabilir)
        audioHue: 0.36, // ses ile renk kayması miktarı (0 = kapalı)
        hideLines: true, // belirgin damar/şimşek çizgilerini yumuşat
        grain: 0.0, // film greni (banding'i gizler)
        vignette: 0.34,
      },

      // --- 2D arkaplan modlarının kendi ayarları ---
      // Ortak alanlar (renkler, akış hızı, ses tepkisi, parlaklık, vinyet)
      // yukarıdaki gradient bloğundan okunur; aşağıdakiler moda özeldir.
      starfield: {
        count: 340, // yıldız sayısı
        depth: 1.0, // perspektif derinliği
        size: 1.0, // yıldız boyutu çarpanı
        trail: 1.0, // hız izi uzunluğu
        twinkle: 0.35, // parıldama miktarı
        bassPush: 2.2, // bas darbesinin hızlandırma etkisi
      },
      grid: {
        horizon: 0.52, // ufuk çizgisinin dikey konumu
        rows: 18, // yatay çizgi sayısı
        cols: 26, // dikey çizgi sayısı
        lineWidth: 1.0,
        horizonGlow: 0.55, // ufuk parlamasının gücü
        skyIntensity: 0.95, // gökyüzü gradyanının yoğunluğu
        spectrumBars: 1.0, // dikey çizgilerin spektruma tepkisi
        bassPush: 1.6,
      },
      waves: {
        layers: 6, // katman sayısı
        amplitude: 1.0, // tepe yüksekliği
        frequency: 1.0, // dalga sıklığı
        spread: 1.0, // katmanlar arası açıklık
        opacity: 1.0,
        bassPush: 1.1,
      },
      bokeh: {
        count: 26, // ışık topu sayısı
        size: 1.0, // boyut çarpanı
        sizeVar: 1.0, // boyut çeşitliliği
        drift: 1.0, // süzülme miktarı
        pulse: 0.5, // bas nabzı
        opacity: 1.0,
      },
      rain: {
        columns: 68, // sütun sayısı
        speed: 1.0,
        trail: 1.0, // damla izinin uzunluğu
        density: 0.7, // aynı anda düşen sütun oranı
        thickness: 1.0,
        bassPush: 1.4,
      },
      aurora: {
        bands: 5, // perde sayısı
        amplitude: 1.0, // dalgalanma yüksekliği
        thickness: 1.0, // perde kalınlığı
        softness: 1.0, // kenar yumuşaklığı
        height: 0.55, // perdelerin dikey konumu
        bassPush: 1.2,
      },
      network: {
        nodes: 54, // düğüm sayısı
        linkDist: 0.18, // bağlantı mesafesi (kısa kenara oran)
        nodeSize: 1.0,
        lineWidth: 1.0,
        speed: 1.0,
        bassPush: 1.5,
      },
      rings: {
        rate: 2.4, // saniyedeki halka sayısı
        speed: 1.0, // genişleme hızı
        thickness: 1.0,
        beatSpawn: 1.0, // bas darbesinde ek halka doğurma
        fade: 1.0, // sönme hızı
      },
      nebula: {
        clouds: 7, // bulut katmanı sayısı
        size: 1.0, // bulut yarıçapı çarpanı
        softness: 1.0, // kenar yumuşaklığı
        drift: 1.0, // sürüklenme hızı
        density: 0.75, // yoğunluk / opaklık
        bassPush: 1.4,
      },
      hexgrid: {
        size: 1.0, // altıgen boyutu
        gap: 0.14, // hücreler arası boşluk
        spectrum: 1.0, // spektrumun hücrelere yansıması
        wave: 0.6, // merkezden yayılan dalga
        speed: 1.0,
        bassPush: 1.5,
      },
      ink: {
        blobs: 5, // mürekkep damlası sayısı
        viscosity: 1.0, // akış yumuşaklığı
        swirl: 1.0, // burulma miktarı
        spread: 1.0, // yayılma alanı
        opacity: 0.9,
        bassPush: 1.6,
      },
      snow: {
        count: 260, // parçacık sayısı
        size: 1.0,
        fall: 1.0, // düşme hızı
        sway: 1.0, // yanal salınım
        depth: 1.0, // derinlik katmanları
        bassPush: 1.2,
      },
      city: {
        buildings: 34, // bina sayısı
        height: 1.0, // bina yüksekliği çarpanı
        windows: 1.0, // pencere yoğunluğu
        skyGlow: 0.8, // gökyüzü parlaması
        parallax: 1.0, // ikinci katman kayması
        bassPush: 1.4,
      },
      corridor: {
        rings: 26, // koridor halkası sayısı
        speed: 1.0, // ilerleme hızı
        sides: 0, // 0 = daire, 3..12 = çokgen
        twist: 0.5, // dönüş miktarı
        lineWidth: 1.0,
        bassPush: 1.8,
      },
      spiral: {
        arms: 3, // kol sayısı
        turns: 4.5, // tur sayısı
        thickness: 1.0,
        speed: 1.0,
        taper: 0.7, // uca doğru incelme
        bassPush: 1.3,
      },
      mosaic: {
        cells: 26, // hücre sayısı (kısa kenar)
        jitter: 0.55, // hücre düzensizliği
        borders: 0.35, // hücre kenar kalınlığı
        response: 1.0, // spektrum tepkisi
        speed: 0.6,
        bassPush: 1.2,
      },
      // Üretken zeminler (#638): motorun mset() yedekleriyle aynı değerler
      liquid: { bands: 7, warp: 1, sharp: 0.6 },
      plasma: { scale: 1, swirl: 1 },
      caustics: { scale: 1, sharp: 1 },
      ribbons: { count: 7, width: 1, wave: 1 },
      contours: { lines: 26, scale: 1, drift: 1 },
      wavefield: { depth: 26, amp: 1, spacing: 1 },
      embers: { drift: 1, size: 1, glowAmt: 1 },
      sand: { flow: 1, layers: 5, grain: 1 },
      stained: { count: 46, lead: 1, glowAmt: 1 },
      circuit: { count: 34, pulse: 1, thickness: 1 },
      prism: { slices: 14, depth: 1, spin: 1 },
      globe: { tilt: 0.4, links: 1, size: 1 },
      wireframe: { rings: 16, sides: 10, speed: 1 },
      hexpulse: { size: 1, gap: 1, wave: 1 },
      lavalamp: { blobs: 7, size: 1, flow: 1, glowAmt: 1, bassPush: 1.2 },
      colorcloud: { blobs: 5, size: 1, drift: 1, contrast: 1, bassPush: 1 },
      silk: { folds: 7, amplitude: 1, flow: 1, sheen: 0.6, bassPush: 1 },
      sunset: { sun: 1, stripes: 6, mountains: 1, haze: 0.6, bassPush: 1 },
      dunes: { layers: 6, height: 1, drift: 1, haze: 0.6, bassPush: 1 },
      nightsky: { stars: 260, twinkle: 1, milky: 0.6, shooting: 1, bassPush: 1 },
      stripes: { count: 9, angle: 0.62, speed: 1, softness: 0.15, bassPush: 1 },
      cloudsea: { cover: 0.6, height: 0.6, sun: 1, softness: 0.4, bassPush: 1 },
      opensea: { height: 1, frequency: 1, sun: 0.35, sparkle: 1, bassPush: 1 },
      iridescent: { scale: 1, folds: 1, film: 1, sheen: 1, bassPush: 1 },
      rainglass: { rain: 1, size: 1, lights: 1, blur: 0.5, bassPush: 1 },
      fjord: { height: 1, haze: 0.5, sun: 1, ripple: 1, bassPush: 1 },
      polarnight: { light: 1, folds: 1, stars: 1, reflect: 0.8, bassPush: 1 },
      mistforest: { trees: 0.6, mist: 0.6, moon: 1, rays: 0.6, bassPush: 1 },
      fractalhall: { speed: 1, detail: 0.6, light: 1, haze: 0.3, bassPush: 1 },
      flutedglass: { flutes: 26, refract: 1, softness: 0.5, grain: 0.2, bassPush: 1 },
      discoball: { size: 1, spots: 13, beams: 0.6, light: 1, bassPush: 1 },
      sunburst: { rays: 18, spin: 1, center: 0.5, softness: 0.35, bassPush: 1 },
      shapes: { count: 34, size: 1, rise: 1, filled: 0.35, bassPush: 1 },
      speedlines: { count: 130, center: 0.45, thickness: 1, speed: 1, bassPush: 1 },
      backdrop: { light: 1, spread: 1, floor: 0.7, drift: 1, bassPush: 1 },
      dotgrid: { cells: 26, size: 0.55, wave: 1, speed: 1, bassPush: 1.2 },
      papercut: { layers: 6, relief: 1, sway: 1, shadow: 0.6, bassPush: 1 },
      lowpoly: { cells: 16, jitter: 0.6, shimmer: 1, relief: 1, bassPush: 1.2 },
      clouds: { scale: 1, cover: 0.5, drift: 1, softness: 1, bassPush: 1 },
      halftone: { cells: 38, angle: 0.26, contrast: 1, response: 1, bassPush: 1.3 },
      spotlights: { beams: 5, spread: 1, sweep: 1, haze: 0.35, bassPush: 1.5 },
      cubes: { size: 1, wave: 1, pop: 1, bassPush: 1.2 },
      fireflies: { count: 60, size: 1, drift: 1, sync: 0.4, bassPush: 1.2 },
      storm: { cover: 0.6, rain: 1, flash: 1, bassPush: 1.5 },
      underwater: { rays: 5, bubbles: 70, sway: 1, depth: 0.6, bassPush: 1.2 },
      mirror: { segments: 8, scale: 1, swirl: 1, bassPush: 1.2 },
    },

    visualizer: {
      // Tüm türler ve grupları: shared/mode-catalog.js (#638)
      type: 'bars',
      colorMode: 'theme', // 'custom' | 'theme' | 'rainbow'
      studioColorMode: 'theme', // Studio paletinin kaynağı: 'theme' | 'custom' | 'rainbow' (#883)
      rainbow: false,
      color: '#3aa6ff',
      color2: '#d24bff',
      barCount: 160,
      minFreq: 20,
      maxFreq: 20000,
      sensitivity: 0.7,
      mirror: false,
      lineWidth: 3,
      cap: true, // bar tepe noktaları
      reflection: 0, // zemin yansıması gücü 0..1 (#842); 0 = kapalı
      reflectionLength: 0.4, // yansımanın boyu, bar yüksekliğine oran
      /* Bar biçimi (#879). Varsayılanlar eski çizimi birebir verir. */
      barStyle: 'solid', // 'solid' | 'segments' (LED blokları)
      segmentSize: 0.035, // blok boyu, en yüksek bar boyuna oran
      segmentGap: 0.3, // blok arası, blok boyuna oran
      barRadius: 0.4, // köşe yarıçapı, bar genişliğine oran 0..0.5
      barFill: 'flat', // 'flat' | 'gradient' (tabandan uca dikey degrade)
      barDirection: 'up', // 'up' | 'down' (ortada yerleşimde yok sayılır)
      capHold: 0, // tepe noktasının düşmeden önce beklediği süre (sn)
      capFall: 1, // tepe düşüş ivmesinin çarpanı
      capColorMode: 'auto', // 'auto' (bar renginden) | 'custom'
      capColor: '#ffffff',
      glow: 0.46,
      gap: 0.36, // barlar arası boşluk oranı
      position: 'center', // 'bottom' | 'center' | 'full' (bars için)
      thickness: 0.42, // dalga/çember için
      trailHeight: 1, // Stereo İzler tepe çarpanı; 1 bugünkü yükseklik
      /* Çizim Yolu (pathviz). Noktalar merkezi (0,0) olan birim kutuda (-0,5..0,5,
         y aşağı); geometri shared/path-shapes.js. */
      pathShape: 'triangle', // hazır şekil kimliği ya da 'custom' (pathPoints)
      pathPoints: [], // [[x, y], …] yalnız pathShape 'custom' iken
      pathClosed: true, // özel yol kapalı mı (açık: çizgi boyunca)
      pathSide: 'out', // 'out' | 'in' | 'both'
      pathElement: 'bars', // 'bars' | 'dots' | 'spikes' | 'wave'
      pathX: 0.5, // merkez, kadranın oranı
      pathY: 0.5,
      pathSize: 0.55, // kısa kenarın oranı
      pathRotate: 0, // derece
      pathSpin: 0, // derece/sn
      pathLength: 0.5, // bar boyu çarpanı
      pathOutline: 0.6, // yolun kendi çizgisi (saydamlık, 0 kapalı)
      pathPulse: 0.15, // basla büyüme
      pathSmooth: 0, // köşelerde bar yönünü yumuşatma 0..1
      pathMirror: true, // kapalı yolda tayf iki yöne aynalı
      /* Logo Topu (logoorb). Ortadaki görsel katmanın settings.logo'sunda. */
      orbBand: 'bass', // tepki aralığı: 'bass' | 'mid' | 'treble' | 'range' (minFreq..maxFreq)
      orbX: 0.5, // merkez, kadranın oranı
      orbY: 0.5,
      orbSize: 0.5, // dururken çap, kısa kenarın oranı
      orbLength: 0.6, // kabarma, yarıçapın katı
      orbPeaks: 4, // yarım çevredeki tepe sayısı
      orbSharp: 3, // tepe keskinliği (üs)
      orbPulse: 0.12, // topun sesle büyümesi
      orbRing: 0.08, // halka kalınlığı, yarıçapın oranı
      orbRotate: 0, // derece; 0 = tepeler üstte başlar, 180 = altta
      orbSpin: 0, // derece/sn
      orbEcho: 'rainbow', // arkadaki yankılar: 'rainbow' | 'theme' | 'dark' | 'none'
      orbEchoes: 5, // yankı katmanı sayısı
      orbRingColor: '#ffffff',
      orbFillColor: '#0a0a0c', // diskin rengi
      orbFillAlpha: 1, // disk opaklığı; 0 = ortası boş halka
      orbLogoScale: 1, // logonun diskteki boyutu
      tunnelSides: 6, // Neon Tünel halkalarının kenar sayısı 3..12
      lifeRule: 'life', // Yaşam Oyunu kuralı: 'life' | 'highlife' | 'daynight' | 'seeds'
      meshStyle: 'both', // Üçgen Ağ: 'both' | 'fill' | 'wire'
      waterDepth: 4, // 3B Şelale Tayfı: görünen süre (sn) 1..8
      burstText: 'BASS BEAT DROP', // Uçan Sözler: boşlukla ayrılan kelimeler
      burstUnit: 'word', // 'word' | 'letter'

      /* Bar yerleşimi (yayın/müzik videosu düzenleri için).
         null = eski davranış: tam genişlik, position alanının verdiği taban
         ve yükseklik. Değer verilince bar bloğu kadranın belli bir yerine
         oturur — köşeye, ortaya, ince bir şerit halinde. */
      barSpan: null, // genişlik oranı 0..1
      barCenterX: null, // yatay merkez 0..1
      barHeight: null, // en yüksek barın kadrandaki oranı 0..1
      baseline: null, // taban çizgisinin dikey konumu 0..1

      /* Tayf ölçümü — bar tabanlı modların hepsi buradan okur.

         Varsayılanlar eski görünüşü korur (log ölçek, doğrusal genlik,
         yayılım kapalı); değişen tek şey barların artık aynı FFT kutusunu
         paylaşmaması. Ayrıntı için src/shared/spectrum.js. */
      spectrum: {
        scale: 'log', // 'log' | 'linear' | 'mel' | 'bark'
        amplitude: 'linear', // 'linear' | 'db'
        floorDb: -60, // dB kipinde taban
        tilt: 0, // oktav başına dB; tiz ucu kaldırmak için
        attack: 0.02, // saniye — yükselme zaman sabiti
        release: 0.16, // saniye — düşme zaman sabiti
        spread: 0, // komşu yayılımı 0..0.95
        smooth: 0.25, // komşu ortalaması — profili yumuşatır 0..1
      },
    },

    logo: {
      enabled: false,
      source: 'auto', // 'auto' | 'manual' | 'track'
      src: null, // dataURL (tek seferlik içe aktarma)
      libraryId: '', // kitaplık öğesi; src yerine dosya kimliği
      kind: '', // '' | 'image' | 'gif'
      scale: 0.22, // ekranın kısa kenarına oran
      opacity: 1,
      pulse: 0.3, // sese tepki (büyüme)
      x: 0.5,
      y: 0.5, // konum oranı (otomatik ortalama = 0.5, 0.5)
      glow: 0.2,
      cornerRadius: 0, // 0..0.5 of min(logo w,h); 0.5 = circle/oval
      // GIF seçilince panelde açılan oynatma / görünüm / ses
      speed: 1,
      loop: 'loop', // 'loop' | 'pingpong' | 'once'
      reverse: false,
      smooth: true,
      brightness: 1,
      hue: 0,
      saturate: 1,
      blend: 'normal', // 'normal' | 'screen' | 'add'
      audioSpeed: 0,
      audioBrightness: 0,
      audioOpacity: 0,
      beatFlash: 0,
      audioHue: 0,
      audioBand: 'bass', // 'bass' | 'mid' | 'treble' | 'level'
    },

    /* Yüzen / resim-içinde-resim penceresi. Konum ayrı dosyada; burada
       oynatıcı tercihleri durur. */
    floating: {
      opacity: 1,
      clickThrough: false,
      aspectLock: true,
      locked: false,
    },

    /* Güncelleme denetimi (#640): 'off' | 'notify' (varsayılan, yalnız haber
       verir) | 'auto'. Tek ağ isteği GitHub Releases'e; kimlik gönderilmez. */
    updates: {
      mode: 'notify',
    },

    /* Kullanıcının değiştirdiği kısayollar (Ayarlar, Kısayollar; src/shared/hotkeys.js):
       { eylem: ['Ctrl+B', …] }. Kayıt yoksa varsayılan tuşlar; boş liste tuşu kaldırır. */
    hotkeys: {},

    /* Panelin görünümü (#770 ve erişilebilirlik). Görselleştirici çıktısını
       etkilemez. "Varsayılanlara Sıfırla" bunların hepsini korur:
       okunabilirlik için seçilmiş bir ayar sıfırlamayla kaybolmamalı. */
    ui: {
      // src/shared/ui-themes.js'teki bir kimlik ya da 'system' (Cihaz varsayılanı)
      theme: 'system',
      // Panelin boyutu: 0.9 | 1 | 1.1 | 1.25 | 1.5 (src/shared/ui-scale.js)
      scale: 1,
      // Paneldeki geçiş ve animasyonları kapat (sistemin tercihi ayrıca izlenir)
      reduceMotion: false,
      // Sahne listesinin düzeni: 'list' (tek sütun, sıralı) | 'grid' (satır satır ızgara)
      sceneView: 'list',
      /* Mod hedefi: false (varsayılan) = Görsel/Zemin/MilkDrop modu yalnız
         seçili katmana gider, uymayan raf kilitlenir; MCP de katman kimliği
         ister. true = eski davranış, mod o türün ilk katmanına yönlenir. */
      modeTargetAuto: false,
    },

    power: {
      // 0 = ekranla eşitle (her yenilemede bir kare). En akıcı sonuç budur:
      // ekranın yenileme hızının tam böleni olmayan bir sınır (75 Hz'de 60 gibi)
      // kare aralıklarını eşitsizleştirir.
      fpsCap: 0, // 0(ekranla eşitle — varsayılan) | 30 | 60 | 120
      /* Paneldeki önizlemenin çizim hızı (#908). smart: çıkış gerçekten zorlanırsa seyrek
         (shared/frame-strain.js), auto: çıkış açıkken seyrek, full: her zaman akıcı,
         low: her zaman seyrek. Çıkışı etkilemez. */
      previewRate: 'smart',
      /* Düşük güç kipi (#458). off | battery (yalnız pildeyken) | on. Kare hızı,
         çözünürlük ve efektler çizilen kopyada kısılıyor (low-power.js). */
      lowPower: 'off',
      renderScale: 1.0, // arkaplan çözünürlük ölçeği (0.5..1)
      adaptiveScale: true, // kare kaçıyorsa çözünürlüğü kendiliğinden düşür (#453)
      adaptiveFloor: 0.5, // uyarlanır çözünürlüğün inebileceği en düşük ölçek
      outputs: {}, // çıkış başına sınır (#429): ekran kimliği → { h: en çok yükseklik, fps }
      pauseOnSilence: false,
      hideCursor: true,
      // Görselleştirme penceresini her zaman diğer pencerelerin üstünde tut.
      // Başka bir uygulama öne çıkarsa pencere kendini yeniden üste taşır.
      alwaysOnTop: false,
      /* Tam ekrandan cikinca tasima/boyut kilidi (F11 windowed). */
      geometryLock: false,
      /* Görselleştirme penceresi açıkken ekran kararmasın ve uykuya
         geçmesin (Windows, macOS, Linux). Varsayılan AÇIK: gösteri
         ortasında çıkışın kararması hatadır; kapatılabilir. */
      keepAwake: true,
      /* Medya katmanı videoları donanımla çözülsün mü. Varsayılan kapalı
         (yazılım): bkz. src/main/video-decode.js. Açılışta okunur. */
      hwVideoDecode: false,

      /* Kaza koruması. Açıkken görselleştirme penceresi beklenmedik biçimde
         kapanırsa (çökme, Alt+F4) anında geri açılır. Varsayılan KAPALI:
         masaüstünde denerken pencereyi kapatamamak sinir bozucu olur. */
      protect: false,
      /* ESC ile kapatmayı da engelle. Yalnızca protect açıkken anlamlıdır;
         bu haldeyken pencere ancak panelden ya da Ctrl+Shift+Q (veya
         Ctrl+Alt+Shift+Q) ile kapanır. */
      protectNoEscape: false,
      /* Yanlışlıkla kapatmayı önleme. Açıkken ve görselleştirici herhangi bir
         ekranda etkinken uygulama kapatılmak istenirse onay penceresi açılır. */
      confirmClose: false,
    },

    /* Dinamik / Olay Temelli Renk Teması (yalnızca Windows SMTC).
       Çalan parçanın albüm kapağındaki renkleri miksleyerek veya şarkı
       geçişlerinde stüdyo tarzı rastgele / armonik renkler üreterek
       sahne ve görselleştirici renklerini otomatik günceller. */
    dynamicTheme: {
      enabled: false,
      mode: 'artworkOrRandom', // 'artwork' | 'artworkOrRandom' | 'random' | 'energyMood' | 'presetCycle' | 'presetRandom'
      applyToBackground: true,
      applyToVisualizer: true,
    },

    // Windows Dynamic Lighting (LampArray). Varsayılan KAPALI; uyumlu aygıt
    // yoksa yönetici paneli açılışta da kapalı tutar.
    lighting: {
      enabled: false,
      mode: 'beat-pulse',
      color: '#ff0000',
      color2: '#f00000',
      bassColor: '#52ff3f',
      midColor: '#35b8ff',
      trebleColor: '#d43cff',
      brightness: 1.0,
      intensity: 1.0,
      smoothing: 0.48,
      updateRate: 5,
      layout: 'global', // 'global' | 'per-device' | 'uniform'
      paletteSource: 'background', // 'visualizer' | 'background' | 'bands' | 'rainbow' | 'custom'
      colorSpeed: 0.45,
      spread: 2.25,
      saturation: 0.92,
      baseLevel: 0.02,
      bassGain: 1.9,
      midGain: 1.6,
      trebleGain: 1.05,
      spectrumContrast: 0.82,
      zoneBlend: 0.55,
      flashStrength: 1.5,
      flashThreshold: 0.52,
      flashDecay: 0.87,
      triggerBand: 'auto', // 'bass' | 'mid' | 'treble' | 'level' | 'auto'
      rippleSpeed: 0.8,
      rippleWidth: 0.16,
      rippleDirection: 'forward', // 'forward' | 'reverse' | 'alternate'
      fusionMix: 0.55,
      flowSpeed: 0.45,
      audioAcceleration: 1.3,
      bandResponse: 'instant', // 'instant' | 'punchy' | 'smooth'
      bandAttack: 0.92,
      bandRelease: 0.38,
      bandThreshold: 0.6,
      bandHardness: 0.63,
      bandSeparation: 0.78,
      bandPattern: 'zones', // 'zones' | 'alternate' | 'mirror' | 'dominant'
      rainbowStyle: 'ordered', // 'ordered' | 'single'
      rainbowSpeed: 0.5,
      rainbowAudioBand: 'level',
      rainbowAudioBrightness: 0.85,
      rainbowBaseBrightness: 0.2,
      rainbowSpread: 1.0,
      thresholdBurstSource: 'bass', // 'bass' | 'mid' | 'treble' | 'level' | 'auto'
      thresholdBurstThreshold: 0.55,
      thresholdBurstMode: 'hybrid', // 'pulse' | 'proportional' | 'hybrid'
      thresholdBurstStrength: 1.0,
      thresholdBurstDecay: 0.82,
      thresholdBurstCooldown: 120,
      thresholdBurstBaseBrightness: 0.04,
      thresholdBurstColorPosition: 'source', // 'source' | 'center' | 'spread'
      deviceColors: {},
      deviceLedColors: {},
    },

    // Ek görsel nesneler / partiküller. Bir veya birden fazla resim yüklenip
    // sahnede gezinir, saçılır, yörünge çizer; saydamlık + ses tepkisi ayarlanır.
    images: {
      enabled: false,
      items: [], // imageItem() ile üretilen nesneler
    },

    // ------------------------------------------------------------------
    // Katman yığını.
    //
    // Boşsa panel ilk çizimde varsayılan katmanları kuruyor; eski ayarlar göçle
    // (shared/migrate-v4.js) bir kez listeye çevriliyor.
    //
    // Not: her modun kendi içindeki parlama (glow) yerinde kalır — o, şeklin
    // kendi görünümünün parçası. Kompozisyon seviyesindeki bloom ayrı bir
    // son-işlem efektidir ve varsayılan olarak kapalıdır; ikisi toplanır.
    // ------------------------------------------------------------------
    layers: [],
    /* Eski sürümden kalma anahtar. v4'te sahne her zaman katman listesi: panel ilk çizimde bunu
       true yapıyor. null, deepMerge eski dosyalara false sızdırmasın diye. */
    layerStack: { enabled: null },

    // Ayar biçimi (#905). Yeni kurulumda çevrilecek bir şey yok; göç migrate-v4.js'te
    docVersion: 4,

    // ------------------------------------------------------------------
    // Son-işlem efekt zinciri. Katmanların BİRLEŞTİRİLMİŞ çıktısına sırayla
    // uygulanır; sıra kullanıcıya aittir (bloom'dan önce mi sonra mı renk
    // düzeltmesi yapıldığı görüntüyü değiştirir).
    //
    // Zincir boşken sahne CSS ile kompozit edilir (en ucuz yol). İlk efekt
    // eklendiği anda motor tek bir birleştirme yüzeyine geçer ve zinciri
    // GPU'da çalıştırır — yani bedeli yalnızca kullanan öder.
    // { id, type, enabled, params:{}, audio:{param:miktar}, audioBand }
    // ------------------------------------------------------------------
    postfx: [],

    // Kullanıcı renk şablonları (arkaplan gradyanı). Kalıcıdır; içe/dışa aktarılabilir.
    userPresets: [], // { id, name, colors:[5] }

    // Sahneler: tüm görünümün (arkaplan + görselleştirici + logo + görsel nesneler)
    // adlandırılmış anlık görüntüsü. Tek tıkla geri yüklenir; içe/dışa aktarılabilir.
    // { id, name, createdAt, data: { background, visualizer, logo, images } }
    scenes: [],
    // Sahne grupları { id, name } (scene-groups.js); sahnenin grubu kendi `group` alanında
    sceneGroups: [],

    // ------------------------------------------------------------------
    // Yayın çıkışı (OBS / tarayıcı kaynağı + mobil uzaktan kumanda)
    //
    // Uygulama yerel bir HTTP + WebSocket sunucusu açar. OBS'e "Tarayıcı
    // Kaynağı" olarak eklenen sayfa, görselleştiricinin AYNI motorunu
    // çalıştırır; ses analizi kareleri WebSocket ile akar. Böylece pencere
    // yakalamaya, ekran kaydına veya native eklentiye gerek kalmaz.
    // ------------------------------------------------------------------
    stream: {
      enabled: false,
      port: 8722,
      lan: false, // true = 0.0.0.0 (telefon/başka makine erişir), false = yalnız 127.0.0.1
      token: '', // görselleştirici (OBS / Web) jetonu
      remoteToken: '', // mobil uzaktan kumanda jetonu (ayrı güvenlik jetonu)
      transparent: false, // artık kullanılmıyor; şeffaflık background.transparent ile aynı
      remote: true, // /remote mobil kumanda sayfası açık mı
      overlayFps: 60, // tarayıcı kaynağının kare hızı sınırı
      quality: 1.0, // tarayıcı kaynağı çözünürlük ölçeği
      // Yedeklilik (#815): öbür makinenin yayın sayfası adresleri; sayfa buraya düşer
      fallbackUrls: '',
      // Çoklu kopya kumandası: öbür kopyaların /remote adresleri (jetonlu), satır başına bir tane
      remotePeers: '',
    },

    // ------------------------------------------------------------------
    // Tempo ve otomatik VJ.
    //
    // BPM, spektral akıdan bulunan vuruşların aralık histogramıyla kestirilir
    // (bkz. shared/tempo.js). Otomatik VJ, ölçü ya da saniye başına sahne,
    // görselleştirici veya renk şablonu değiştirir; geçiş vuruşa hizalanır.
    // ------------------------------------------------------------------
    // ------------------------------------------------------------------
    // Katman grupları ve A/B çapraz geçişi.
    //
    // layerGroups: grup adı -> { opacity, muted }. Aynı gruptaki katmanlar
    // tek fader ile birlikte kısılır.
    //
    // "A" ve "B" adlı gruplar özel: crossfade.value ikisi arasında eşit güç
    // eğrisiyle geçiş yapar — doğrusal karışımda ortada toplam parlaklık
    // düşerdi.
    // ------------------------------------------------------------------
    layerGroups: {},
    crossfade: { enabled: true, value: 0 },

    // ------------------------------------------------------------------
    // Metin ve şarkı sözü katmanı.
    //
    // Yazı ölçüsü ekranın KISA kenarına orandır: aynı sahne 1080p monitörde
    // ve 4K projektörde aynı görünsün diye. Piksel vermek çözünürlük
    // değişince yazıyı kaybettirirdi.
    // ------------------------------------------------------------------
    text: {
      enabled: false,
      source: 'static', // 'static' | 'lyrics' | 'now'
      field: 'both',    // 'title' | 'artist' | 'both' — source === 'now' iken çizilen alan
      content: 'CAYADEV',
      /* Şablonun yer tutucusu (ör. "SANATÇI ADI"): parça bilgisi yokken
         görünür ve arayüz dilinde çizilir. Kullanıcının yazdığı metin
         çevrilmez; bu bayrak yalnız şablondan gelir. */
      placeholder: false,
      font: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
      size: 0.09,       // kısa kenara oran
      weight: 700,
      align: 'center',
      x: 0.5,
      y: 0.5,
      opacity: 1,
      outline: 0.2,
      shadow: 0.4,
      useCustomColor: false,
      color: '#ffffff',
      colorHighlight: '#ffd23f',
      animation: 'fade', // 'none' | 'fade' | 'slideUp' | 'slideLeft' | 'scale'
      animDuration: 0.45,
      audioScale: 0.12,
      audioJitter: 0,
      audioLift: 0.25,
      perCharacter: false,
      marquee: false,
      marqueeSpeed: 0.12,
      /* Sığmayan satır kutuya kırpılıp ileri geri kayar (çalan parça katmanı gibi). */
      scrollOverflow: true,
      scrollSpeed: 1,
      maxWidth: 0.9,
      karaoke: true,
      /* Kelime süresi (#938): süre LRC damgalarından (ses analizi yok).
         'progressive' etkin kelimeyi soldan sağa doldurur; kısa kelimelerde
         neredeyse anında biter. Uzatılan hecede son sesli çoğalır (loooove). */
      karaokeFill: 'progressive',
      karaokeHold: false, // varsayılan: kelime süresince durur, sesli uzamaz (#938 esneme isteğe bağlı)
      karaokeHoldMin: 0.6,  // bu kadar uzun tutulan kelimede sesli uzar (sn)
      karaokeHoldAmount: 0.25,
      offset: 0,        // söz senkron düzeltmesi (sn)
      lyricsSource: '', // LRC/SRT dosya içeriği
      lyricsName: '',
      /* Windows: kütüphane, sistemdeki parçanın konumunu izler.
         Kapalıyken ve Windows dışında elle yüklenen dosya ekran saatiyle akar. */
      lyricsFollow: false,
      lyricsMatch: 'exact', // 'exact' | 'partial'
      nowPlaying: { title: '', artist: '' },
      nowSource: 'system', // 'system' = sistemden oku | 'manual' = elle yazılan
      showArtwork: true, // Şarkı çaldığında albüm kapağını/resmini logo katmanında göster
    },

    // ------------------------------------------------------------------
    // Çalan parça katmanı.
    //
    // Bilgiyi işletim sisteminin medya oturumundan alır; hangi oynatıcı
    // olduğu fark etmez. Konum SÜREKLİ gelmez — kaynak ancak ara sıra
    // güncelliyor — o yüzden gelen her örnek bir çıpadır ve aradaki değer
    // yerelde hesaplanır (bkz. src/shared/nowplaying.js).
    //
    // Yazı ölçüsü, metin katmanında olduğu gibi, ekranın KISA kenarına
    // orandır: aynı sahne 1080p monitörde ve 4K projektörde aynı görünsün.
    // ------------------------------------------------------------------
    /* Otomatik söz bulma (#937): yan .lrc/.srt → gömülü etiket → önbellek →
       kullanıcının tanımladığı sağlayıcılar. Sağlayıcı listesi BOŞ gelir;
       boşken hiçbir ağ isteği yapılmaz. LRCLIB hazır şablon olarak UI'dan
       eklenir (src/shared/lyrics-providers.js); varsayılana yazılmaz. Sağlayıcı:
       { name, url: 'https://example.com/api/get?artist={artist}&title={title}',
         format: 'lrc' | 'json', path: 'syncedLyrics', enabled } */
    // Dış tempo: 'off' | 'link' (Ableton Link, yalnız dinleme) | 'midi' (MIDI saati) | 'dj' (DJ ağı, yalnız dinleme)
    /* Ortak vuruş saati (shared/beat-clock.js). range: sesten bulunan temponun aralığı.
       offsetMs / linkOffsetMs: görseli öne alan gecikme telafisi. audioVisuals: sesten
       bulunan vuruş da görselleri sürsün. deckFollow: klip destesi çizelge yerine bu saatte.
       Elle düzeltmeler (vur, kaydır, kilit) ayara yazılmaz. */
    tempoSync: { source: 'off', midiDevice: 'all', range: '60-180', offsetMs: 0, linkOffsetMs: 0, audioVisuals: false, deckFollow: false },
    // Oturum kurtarma: userData/recovery altında dönen anlık kopyalar
    recovery: { enabled: true, intervalSec: 120 },
    // Boşta ekran koruyucu: sessizlikte karart, gezinen saat göster
    screensaver: { enabled: false, idleSec: 300, dim: 0.85, showClock: true, text: '', fadeSec: 2 },
    // Kulüp kipi (shared/club-mode.js): müzik durunca karartma ve şarkı bölümleri; ikisi de isteğe bağlı
    clubMode: { silence: { enabled: false, sec: 1.5, db: -72 }, sections: { enabled: false, calm: true, accent: true, amount: 0.5 } },
    lyricsLookup: {
      enabled: false,
      sidecar: true,
      embedded: true,
      cache: true,
      providers: [],
      timeoutMs: 4000,
    },

    nowplaying: {
      enabled: true,
      source: 'system',   // 'system' | 'manual'
      showArtwork: true, // logo layer may show track artwork when NP/lyrics active
      /* NP overlay: album cover beside the text block. Default OFF. */
      coverOverlay: false,
      /* auto = Windows medya oturumu; manual = elle yüklenen resim.
         macOS/Linux paneli bunu manual'a çeker. */
      coverSource: 'auto',
      coverSize: 0.14, // fraction of display short side (legacy >1 = text-block height)
      coverGap: 0.35,  // gap between cover and text (fraction of cover)
      coverRadius: 0.14, // corner radius 0..0.5 of min(coverW,coverH) (0.5 = circle/oval)
      coverSide: 'auto', // 'auto' (= top) | 'left' | 'right' | 'top'
      /* text = x yazının kenarı (kapak dışına asılır); group = x kapak
         dahil bütün grubun kenarı, her en-boy oranında aynı boşluk. */
      anchor: 'text',
      // Şablon kartı: parça yokken panel önizlemesinde yer tutucu yazı
      placeholder: false,
      /* Fit: natural = keep aspect (default); square = legacy stretch-to-square;
         cover = square box + crop-fill; contain = square box + letterbox. */
      coverFit: 'natural', // 'natural' | 'square' | 'cover' | 'contain'
      coverAudioScale: 0, // separate bass pulse for cover (0 = still; text keeps audioScale)
      manual: { title: '', artist: '', album: '' },

      // Görünürlük: sürekli mi, yoksa yalnızca parça değişince mi
      mode: 'always',     // 'always' | 'onChange'
      speed: 'normal',    // 'fast' | 'normal' | 'slow'
      animDuration: null, // null = hız kademesinden
      holdSeconds: null,  // null = hız kademesinden
      animation: 'slideUp', // 'none'|'fade'|'slideUp'|'slideLeft'|'scale'|'typewriter'|'wipe'
      style: 'modern',    // 'modern' | 'og'

      // Hangi alanlar görünsün (her biri tek tek kapatılabilir)
      show: {
        title: true, artist: true, album: false, appName: false,
        elapsed: true, remaining: false, total: true, bar: true,
      },
      separator: ' — ',
      timeSeparator: ' / ',
      uppercase: null,    // null = kalıptan
      oneLine: false,     // parça ve sanatçıyı tek satırda birleştir

      // Yerleşim
      x: 0.5,
      y: 0.86,
      align: 'center',
      size: 0.042,        // kısa kenara oran
      weight: null,       // null = kalıptan
      font: '',           // boş = metin katmanıyla aynı yazı tipi
      lineGap: 0.32,      // satır aralığı (yazı ölçüsüne oran)
      opacity: 1,
      maxWidth: 0.8,      // uzun başlıklar bu genişliğe sığdırılır
      scrollLongTitles: true,
      scrollSpeed: 1,     // 1 = varsayılan tempo; büyüdükçe kaydırma hızlanır

      // İlerleme çubuğu
      barWidth: 0.42,
      barHeight: null,    // null = kalıptan
      barSegments: null,  // null = kalıptan (OG kalıbı bölmeli çizer)
      barRadius: null,
      barBackOpacity: null,
      barGap: 0.5,        // çubuk ile yazı arası (yazı ölçüsüne oran)

      // Renk
      useCustomColor: false,
      color: '#ffffff',
      colorDim: '#b9b9cc',
      colorBar: '#7c5cff',
      outline: null,      // null = kalıptan
      shadow: null,
      audioScale: 0.04,   // sese göre hafif nabız
    },

    // ------------------------------------------------------------------
    // Canlı kayıt.
    //
    // Çevrimdışı dışa aktarıcıdan farklı: sahneyi yeniden çizmez, ekranda
    // görüneni yakalar. O anki canlı ses girdisiyle oluşan bir anı kaydetmenin
    // başka yolu yok.
    // ------------------------------------------------------------------
    recording: {
      format: 'mp4', // 'webm' | 'mp4' | 'gif'
      fps: 60,
      bitrate: 16000000,
      limit: 0, // saniye; 0 = sınırsız
      // Zaman çizelgesi çalınca başla, durunca bitir (#530)
      followTimeline: false,
      gifFps: 15,
      gifWidth: 640,
      snapshotScale: 1,
      /* Yakalama çözünürlüğü. Kayıt ve anlık görüntü, önizleme yüzeyinin
         kendi boyutunda değil, bu boyuttaki sabit bir tuvalde toplanır:
         önizleme panel yeniden çizilince boyut değiştirebiliyor ve
         boyutu değişen bir tuvalin akışı kesiliyordu. 0 = önizleme boyutu. */
      captureWidth: 1920,
      captureHeight: 1080,
    },

    // ------------------------------------------------------------------
    // MilkDrop motoru.
    //
    // source: preset metni (.milk dosyasının içeriği). Boşsa yerleşik
    // varsayılan preset kullanılır. Denklemler src/shared/milkdrop.js
    // tarafından derlenip çalıştırılır.
    // ------------------------------------------------------------------
    milkdrop: {
      presetId: '',
      name: '',
      source: '',
      autoNext: 0, // 0 = kapalı, >0 = kaç saniyede bir başka presete geç
      /* 'sequential' | 'random'. Rastgelede o an çizilen preset HİÇ
         seçilmiyor: aynı presete "geçmek" ekranda hiçbir şey değiştirmez ve
         kullanıcı onu geçiş değil arıza diye okur (shared/milkdrop-cycle.js). */
      autoOrder: 'sequential',
      /* MILKDROP 2'NIN ZAMANLAMASI (#568, shared/milkdrop-cycle.js).

         autoNextRand — araliga eklenen rastgele pay (sn). Sonraki gecis
           gecis suresi + aralik + 0..pay sonra. MilkDrop'un kendi
           varsayilani 16 sn aralik + 10 sn pay; burada 0, cunku aralik
           kullanicinin: "8 saniyede bir" diyenin gecisleri kendiliginden
           dagilmamali.
         hardCut — 'off' | 'md2'. Sesin ani yukselisinde karismadan yeni
           preset. MilkDrop'ta da varsayilan KAPALI (plugin.cpp:491).
         hardCutThreshold / hardCutHalfLife — MilkDrop'un
           fHardCutLoudnessThresh (2,5) ve fHardCutHalflife (60). */
      autoNextRand: 0,
      /* ARALIK BİRİMİ (#571). 'seconds' | 'bars'. Ölçüde aralığı
         autoNextBars veriyor (0 = kapalı); tempo görselleştiricinin kendi
         sesinden kestiriliyor, kilidi Otomatik VJ'nin BPM kilidi. Birimi
         değiştirmek "8 saniye"yi "8 ölçü"ye çevirmesin diye iki ayrı alan.
         Aralık görünüşün parçası: kilit ve puanlar gibi ayrı bir bloğa
         değil, sahneyle birlikte kaydedilen bu bloğa ait. */
      autoNextUnit: 'seconds',
      autoNextBars: 8,
      /* PARÇA DEĞİŞİNCE (#582): Şimdi Çalıyor yeni bir parça gördüğünde
         sıradaki preset (autoOrder'a göre). Zamanlayıcıdan bağımsız; kilit
         bunu da durduruyor. */
      trackAdvance: false,
      /* HAVUZ (#576): otomatik geçiş (zamanlayıcı, sert geçiş, parça
         değişimi) yalnız bunlardan seçiyor. 'all' | 'favorites' | 'tag'
         (+ autoTag). Elle ◀/▶/🎲 ve listeden seçim bütün presetlere gidiyor.
         Sahneyle kaydediliyor: bir sahne "sakin" etiketinden, öbürü
         favorilerden geçebilir. Favori ve etiketlerin kendisi aşağıda,
         `milkdropLibrary`de. */
      autoFrom: 'all',
      autoTag: '',
      hardCut: 'off',
      hardCutThreshold: 2.5,
      hardCutHalfLife: 60,
      /* PUANA GÖRE SEÇİM (#569) — rastgele sıra puana göre ağırlıklı;
         MilkDrop'ta da varsayılan açık (plugin.cpp:509). Puanların kendisi
         aşağıda, `milkdropLibrary`de. */
      useRatings: true,
      /* Warp agi siklıgı. MilkDrop'un varsayılanı 32x24, "yuksek kalite"
         ayarı 48x36. Ag seyrek oldugunda bozulma dugumler arasında dogrusal
         interpolasyonla doluyor ve kıvrımlı warp'larda koseli gorunuyor;
         maliyeti per_pixel'in dugum sayısı kadar artması, yani 96x72 ag
         32x24'un dokuz katı denklem kosturuyor. */
      mesh: 64,
      /* Ic cozunurluk carpanı. 1 = tuval boyutu. 1'in ustunde once buyuk
         render edilip tuvale kuculterek yazılıyor: kenarlar ve ince sekiller
         1440p/4K ekranlarda belirginlesiyor. Maliyet carpanın KARESI kadar.
         Ust sınırı maxSize kesiyor. */
      renderScale: 1,
      /* Preset gecisi suresi (saniye). 0 = sert kesme.

         1,7 MilkDrop'un kendi varsayilani (`fBlendTimeUser`; kendi kendine
         gecerken 2,7 kullaniyor). Gecis artik MilkDrop'un cift boru hatti:
         eski preset donmus bir kare degil, kendi denklemleri ve
         shader'lariyla kosmaya devam ediyor ve iki ag dugum dugum
         karisiyor. Varsayilanin kapali olma sebebi donmus karenin uzun
         gecislerde belli olmasiydi; o sebep kalmadi. */
      blendTime: 1.7,
      /* CIZGI CIZIMI. Dalgalar tek tekselllik `LINE_STRIP` ile
         ciziliyordu ve tirtikli goruniyordu; motor bunu kaydirilmis
         kopyalarla kalinlastiriyordu, ki kenari duzeltmiyor.

           'smooth'   — kenar yumusatmali serit, ESKI YOLUN biraktigi isigi
                        koruyor (olculdu: ±%12 icinde). Varsayilan.
           'thin'     — kenar yumusatmali ama gercek kalinlik; isik korumasi
                        yok, dalga tasiyan presetler sonukleseiyor.
           'milkdrop' — MilkDrop'un kendi kaydirmali kalinlastirmasi. */
      lineStyle: 'smooth',
      /* HAREKET VEKTORLERI (#750): 'fixed' presetin istedigi alan
         (varsayilan); 'mirrored' MilkDrop 2'deki gibi dikey aynali alan.
         Yalnizca MilkDrop uyumu acikken gecerli. */
      motionVectors: 'fixed',
      /* FLAS SINIRLAMA. Nobet riski tasiyan yanip sonmeyi keser.
         Olcut WCAG 2.3.1'in "genel flas" tanimi: bagil parlaklikta
         0,10'dan buyuk ve saniyede ucten fazla degisim.
         VARSAYILAN ACIK, cunku olctuk: 70 presetlik kesitte %90'i esigin
         altinda kaliyor ve hic etkilenmiyor; devreye yalnizca WCAG'in
         riskli dedigi %7,1'de giriyor. Kapali hal ham goruntuyu verir. */
      flashLimit: true,
      /* MILKDROP 3'UN GOMULU SPRITE'LARI (#1342). Preset dosyasinin sonundaki
         [SPRITEn] bolumleri. MilkDrop 3 onlari G tusuna dek gizliyor; burada
         presetin istedigi ciziliyor, false kapatiyor. */
      presetSprites: true,
      /* MilkDrop DOKU PAKETININ klasoru (`sampler_worms`, `sampler_clouds`
         gibi adlarla aranan gorseller).

         Bos birakilirsa preset kendi dokusunu isteyince yerine gurultu
         baglaniyor — yani eski davranis. Olculdu: korpustaki presetlerin
         %16,9'u en az bir kullanici dokusu istiyor, 66 ayri ad. Preset
         paketleri bu gorselleri GETIRMIYOR; kullanicinin MilkDrop kurulumundaki
         `textures` klasorunu gostermesi gerekiyor. */
      textureDir: '',
      /* "MilkDrop uyumlu" anahtari. ACIK (varsayilan) olculebilir uyum
         hatalarini duzeltilmis degerlerle kosuyor: gurultu dokularinin
         kafes olcekleri, gercek 3B hacim gurultusu, MilkDrop'un roam
         frekanslari, ekran boyunca degisen `hue_shader` ve bulanikligin
         dogru olcegi.

         KAPALI motorun onceki yaklasik degerlerini geri veriyor. Anahtar
         yalnizca DEGERLERI degistiriyor, yapiyi degil: ayni shader,
         ayni dokular, ayni birimler. Boylece tek kod yolu ve tek test
         yuzeyi kaliyor — iki ayri boru hatti bakim maliyetini ikiye
         katlardi. */
      accurate: true,
      /* BİÇİM (#567): 'auto' | 'md2' | 'md3'. MilkDrop 3 kuralları 16 dalga
         ve şekil yuvası ve q1–q64 demek; MilkDrop 2 dörder yuva ve q1–q32.
         Otomatik her preseti yüklenirken inceliyor ve MilkDrop 3
         uzantısı kullanıyorsa onun kurallarıyla okuyor. Uyumdan ayrı bir
         eksen: uyum MilkDrop'un değerlerini, biçim hangi MilkDrop'un dosya
         kurallarını seçiyor. */
      format: 'auto',
    },

    /* MILKDROP KİTAPLIĞI VE CANLI DENETİM — SAHNEYE AİT DEĞİL.

       Sahne kaydı `milkdrop` bloğunu BÜTÜNÜYLE saklayıp geri yüklüyor,
       şablon da onu varsayılana döndürüyor (admin.js applyScene,
       control.js nextScene, templates.js apply). Puanlar orada dursaydı
       eski bir sahneye geçmek, Otomatik VJ'nin bir sahne çekmesi ya da bir
       şablon denemek kullanıcının verdiği bütün puanları silerdi; kilit ve
       "şimdi kes" de sahneyle birlikte gelip giderdi. Bu iki blok o
       listelerde yok.

       milkdropLibrary.ratings (#569) — yalnız kullanıcının verdiği puanlar,
         kimlik → 0..5. Verilmemiş puan presetin kendi dosyasındaki
         fRating'den geliyor (yoksa 3). Preset kaydına yazılmıyor: her kayıt
         bütün listeyi kaynaklarıyla bütün pencerelere yeniden yayınlıyor.
       milkdropLibrary.favorites (#576) — kimlik → true.
       milkdropLibrary.tags (#576) — kimlik → etiket dizisi (en çok 16, her
         biri en çok 32 karakter; shared/milkdrop-library.js). Puanlarla
         birlikte paketle dışa aktarılıyor, içe aktarımda yeni kimliğe
         katlanıyor.
       milkdropControl.locked (#568) — kilit: otomatik geçiş ve sert geçiş
         durur, elle seçim çalışır.
       milkdropControl.cutTo (#570) — "şimdi kes": elle seçilen preset bu
         kimlikse karışmadan yükleniyor. Panel her seçimde temizliyor.
       milkdropControl.independent (#585) — "her ekran kendi seçer". Kapalıyken
         (varsayılan) ilk görselleştirici penceresi seçiyor, diğer pencereler,
         Spout/Syphon ve web çıkışı onu izliyor.
       milkdropControl.spriteFile (#577) — MilkDrop'un sprite dosyası
         (`milk_img.ini`). Gösteri aracı: sahneyle değişmemeli.
       milkdropControl.reduceMotion (#581) — 'system' (işletim sisteminin
         "hareketi azalt" ayarını izle) | 'on' | 'off'. Azaltılırken flaş
         sınırlayıcı açık kalıyor, sert geçiş yok, geçişler uzun. */
    milkdropLibrary: {
      ratings: {},
      favorites: {},
      tags: {},
      /* İçe aktarılan paketlerin dokuları (#574) uygulamanın klasörüne
         kopyalanıyor; her içe aktarım bu sayacı artırıyor ve motorlar doku
         listesini yeniden istiyor. */
      textureRev: 0,
    },
    milkdropControl: {
      locked: false,
      cutTo: '',
      independent: false,
      spriteFile: '',
      reduceMotion: 'system',
      // İçe aktarımda paketin kategori klasörü etiket olsun (#574, #576)
      importFolderTags: true,
    },

    // ------------------------------------------------------------------
    // Projeksiyon haritalaması.
    //
    // Görüntüyü düz bir dikdörtgen olmayan yüzeye oturtmak için: köşe
    // düzeltme (homografi), ağ bükme, kırpma, kenar harmanlama, ekran başına
    // renk düzeltme, maske ve hizalama desenleri.
    //
    // outputs: ekran kimliği -> çıkış tanımı (bkz. src/shared/warp.js
    // defaultOutput). Boş bırakılırsa haritalama tamamen atlanır ve
    // ölçülebilir bir maliyeti olmaz.
    // ------------------------------------------------------------------
    mapping: {
      enabled: false,
      outputs: {},
      presets: [], // adlı mekân düzenleri: { id, name, outputs } (#384), sahneden bağımsız
    },

    // ------------------------------------------------------------------
    // Piksel en boy oranı düzeltmesi ("basıklık").
    //
    // Bildirdiği çözünürlükle fiziksel şekli uyuşmayan paneller için:
    // 1920x1080 besleyip gerçekte 3:1 olan bir sahne ekranında daire elips,
    // logo ve yazı basık çıkar. Düzeltme, sahneyi panelin GERÇEK şeklinde
    // bir tuvale çizip çerçeveye sıkıştırır; kırpma ve bant olmaz ve tek
    // ayarla arkaplan, görselleştirici, logo, yazı hep birden düzelir.
    //
    // Haritalamayla (mapping) aynı biçim: ekran kimliği başına tanım,
    // 'default' hepsi için. Matematik src/shared/aspect.js'te.
    // ------------------------------------------------------------------
    aspect: {
      enabled: false,
      outputs: {},
    },

    // Ekran döndürme ve video duvarı (shared/output-layout.js); ekran kimliği başına, 'default' hepsi için
    outputLayout: {
      rotate: { default: 0 },
      wall: { enabled: false, cols: 2, rows: 2, w: 1210, h: 680, gapX: 0, gapY: 0, quality: 'balanced', pattern: false },
      cells: { default: 'all' },
    },

    // ------------------------------------------------------------------
    // Sahne geçişleri.
    //
    // Sahne değiştirmek eskiden sert kesmeydi. Geçiş yalnızca SAHNE
    // değiştiğinde tetiklenir (mod, arkaplan, preset, palet ya da katman
    // yapısı); kaydırıcı oynatmak geçiş başlatmaz — yoksa panel
    // kullanılamaz hale gelirdi.
    // ------------------------------------------------------------------
    transition: {
      enabled: true,
      type: 'crossfade',
      duration: 0.7,
      unit: 'seconds', // 'seconds' | 'beats'
      ease: 'smooth',
      params: {},
      blackoutType: 'crossfade', // 'crossfade' | 'cut' | 'dissolve'
      blackoutDuration: 0.4,
    },

    // ------------------------------------------------------------------
    // Modülasyon matrisi.
    //
    // Herhangi bir kaynağı (ses bandı, LFO, zarf, makro, rastgele, tempo)
    // herhangi bir sayısal ayara bağlar. Motor src/shared/modulation.js'te;
    // burada yalnızca kullanıcının kurduğu yönlendirmeler saklanır.
    //
    // Yönlendirme alanları:
    //   source  — kaynak kimliği (SVModulation.catalog())
    //   target  — noktalı yapılandırma yolu, ör. 'postfx.0.params.strength'
    //   min/max — hedefin süpürüleceği aralık
    //   mode    — 'set' | 'add' | 'mul'
    //   curve   — 'linear' | 'exp' | 'exp3' | 'log' | 'scurve' | 'ease' | 'abs'
    //   amount  — etki miktarı (0..1)
    //   smooth  — saniye cinsinden yumuşatma
    //   steps   — 1'den büyükse değeri basamaklandırır
    // ------------------------------------------------------------------
    modulation: {
      enabled: true,
      routes: [],
      bpm: 0, // 0 = tempo motorundan al
      timeRate: 0.1,
      lfos: [
        { shape: 'sine', rate: 0.25, sync: false, division: '1/1', phase: 0, width: 0.25, bipolar: false },
        { shape: 'triangle', rate: 0.5, sync: false, division: '1/2', phase: 0, width: 0.25, bipolar: false },
        { shape: 'sawUp', rate: 1, sync: false, division: '1/4', phase: 0, width: 0.25, bipolar: false },
        { shape: 'smoothRandom', rate: 0.6, sync: false, division: '1/4', phase: 0, width: 0.25, bipolar: false },
      ],
      envelopes: [
        { band: 'bass', attack: 0.02, release: 0.3 },
        { band: 'treble', attack: 0.01, release: 0.15 },
      ],
      /* Serbest bantlar (fband1..4): Hz aralığı ve dB penceresi kullanıcının.
         floor dB'de kaynak 0, ceil dB'de 1. Aynı değerler modulation.js
         FREE_BAND_DEFAULTS'ta; alanı olmayan eski ayarlar onları okur. */
      freeBands: [
        { lo: 40, hi: 90, floor: -48, ceil: -18, attack: 0.005, release: 0.12 },
        { lo: 150, hi: 400, floor: -40, ceil: -19, attack: 0.01, release: 0.15 },
        { lo: 1500, hi: 4000, floor: -60, ceil: -28, attack: 0.01, release: 0.15 },
        { lo: 6000, hi: 14000, floor: -70, ceil: -36, attack: 0.005, release: 0.1 },
      ],
      /* Adım sıralayıcılar (seq1..2): tempoya kilitli değer dizileri. Tüm
         adımlar 0 başlar; bir yönlendirmeye bağlanmadıkça etkisizdir. */
      sequencers: [
        { length: 8, division: '1/4', glide: 0, values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { length: 16, division: '1/16', glide: 0, values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      ],
      /* Adlar boş başlar. Bir ad yapılandırmada saklanan DEĞERdir, arayüz
         metni değil; içine Türkçe yazmak İngilizce arayüzde çevrilemeyen bir
         dize bırakırdı. Panel boş adı çevrilmiş bir yer tutucuyla gösterir. */
      macros: [
        { name: '', value: 0 }, { name: '', value: 0 },
        { name: '', value: 0 }, { name: '', value: 0 },
        { name: '', value: 0 }, { name: '', value: 0 },
        { name: '', value: 0 }, { name: '', value: 0 },
      ],
      // Sayaçlar (count1..2): tetik başına bir adım (modulation.js)
      counters: [{ source: 'onsetTrig', steps: 4 }, { source: 'onsetTrig', steps: 8 }],
      random: { rate: 1, sync: false, division: '1/1' },
    },

    /* ------------------------------------------------------------------
       Zaman çizelgesi (gösteri). SAHNEYE AİT DEĞİLDİR: SCENE_KEYS içinde
       yer almaz, çünkü bir sahneyi uygulamak gösterinin tamamını silerdi.
       Zamanın tek kaynağı saniyedir; ölçü/vuruş tempo haritasından
       türetilir (bkz. shared/timeline.js).
       ------------------------------------------------------------------ */
    timeline: {
      enabled: false,
      /* Oynatma kafası panelde yaşar ve tüm görselleştirici pencereleri
         aynı değeri okur; her pencere kendi saatini tutsaydı ekranlar
         arasında kayma görünürdü. */
      /* Banka: birden çok çizelge. Çalışan belge aşağıdaki alanlarda;
         diğerleri bank[] içinde. itemEnabled=false → silmeden pasif. */
      id: 'tl1',
      name: 'A',
      itemEnabled: true,
      bank: [],
      tempo: [{ t: 0, bpm: 120, beatsPerBar: 4 }],
      tracks: [],
      markers: [],
      loop: { enabled: false, start: 0, end: 0 },
      snap: 'bar', // off | bar | beat | half | quarter | 1s | 0.5s | frame
      fps: 60, // yalnızca kare yakalaması için
      /* Görünüm durumu: yakınlaştırma saniye başına piksel. */
      zoom: 60,
      scroll: 0,
      ruler: 'both', // time | bars | both
      followPlayhead: true,
      /* "Timeline kullan": açıkken çıkış çizelgenin yalıtılmış bileşimi,
         kapalıyken (varsayılan) çizelge elle ayara hiç dokunmaz. Eski
         `applyEditsImmediately` tercihi kaldırıldı; mod açıkken düzenlemeler
         her zaman hemen yansır. */
      useTimeline: false,
      // Şerit yüksekliği, piksel (28..120); tam pencerede yer açmak için büyütülür
      laneHeight: 40,
    },

    /* ------------------------------------------------------------------
       Gösteri listesi (#371): sıralı adımlar { id, name, note, action }.
       action '' (yalnız not), 'scene:<kimlik>' ya da control.js eylemi.
       ------------------------------------------------------------------ */
    setlist: { items: [] },

    /* ------------------------------------------------------------------
       Klip destesi. Zaman çizelgesiyle AYNI saati ve niceleyiciyi kullanır.
       Boş yuvalar saklanmaz; 8x8 bir deste tek klip içeriyorsa dosyada tek
       kayıt olur (bkz. shared/clipdeck.js).
       ------------------------------------------------------------------ */
    clipdeck: {
      enabled: false,
      decks: [{ id: 'deck', name: 'A', rows: 6, cols: 6, slots: [], rowNames: {} }],
      activeDeck: 'deck',
      defaultQuantize: 'bar',
      /* Ateşlenen yuvaları çizelgeye kaydet: doğaçlanan set düzenlenebilir
         hale gelsin diye. Varsayılan kapalı — kayıt beklenmedik biçimde
         çizelgeye parça eklemez. */
      recording: false,
    },

    autovj: {
      enabled: false,
      /* Varsayılan kaynak SAHNELER DEĞİL.
         Sahneler varsayılandı ve kayıtlı sahnesi olmayan kullanıcıda —
         yani her yeni kullanıcıda — Otomatik VJ açılıyor, hiçbir şey
         yapmıyor ve sebebini de söylemiyordu. Görselleştiriciler her zaman
         doludur, dolayısıyla ilk denemede çalışır. */
      source: 'visualizers', // 'scenes' | 'visualizers' | 'palettes' | 'all'
      unit: 'bars', // 'bars' | 'seconds'
      interval: 8,
      order: 'sequential', // 'sequential' | 'random'
      bpmLock: 0, // 0 = otomatik kestirim
      beatsPerBar: 4,
      /* Dolaşıma girecek öğeler. Boş liste "hepsi" demektir; kullanıcı
         belirli sahneleri ya da birkaç görselleştiriciyi seçebilir. */
      picks: { scenes: [], visualizers: [], palettes: [] },
      paletteSource: 'both', // 'both' | 'builtin' | 'user'
      visualizerTargets: 'all', // 'all' | 'first' — kaç katman değişsin
      /* Tetikli eylemler (#268): { id, enabled, source, every, gap, action }. Otomatik VJ'nin
         kendisi kapalıyken de çalışır. Sahnede değil gösteride durur: sahneye konsaydı
         "sonraki sahne" eylemi ilk çalışmasında kendi kuralını silerdi. */
      triggers: [],
    },

    // ------------------------------------------------------------------
    // Art-Net (DMX over Ethernet) çıkışı.
    //
    // Sahne renklerini profesyonel ışık dünyasının standart protokolüyle
    // yayar. Windows Dynamic Lighting'in tamamlayıcısıdır: o tüketici
    // aygıtlarını, bu sahne ışıklarını sürer.
    // ------------------------------------------------------------------
    // Spout (Windows) / Syphon (macOS): görüntüyü aynı makinedeki başka bir
    // uygulamaya GPU üzerinden verir — Resolume, OBS, TouchDesigner. Pencere
    // yakalama yok, eklenti yok, CPU kopyası yok. Linux'ta YOKTUR: Spout bir
    // Windows, Syphon bir macOS teknolojisi ve Linux'ta yerleşik eşdeğeri yok.
    textureShare: {
      enabled: false,
      name: 'CaYaDev SoundVisualizer', // alıcıda görünecek kaynak adı
      width: 1920,
      height: 1080,
      fps: 60,
      outputs: {}, // ekran başına ek kaynak (#511): ekran kimliği → { name, width, height }
    },

    // Sanal kamera: görüntü Zoom, Discord, Teams ve tarayıcıların kamera
    // listesine girer. YALNIZ Windows (src/main/virtual-camera.js); başka
    // sistemde ve web sürümünde ayar durur, kart çizilmez, hiçbir şey açılmaz.
    virtualCamera: { enabled: false, width: 1280, height: 720, fps: 30, flipX: false, flipY: false },

    // Ses kablosuna aktarma: görselleştiricinin sesi kurulu bir sanal ses kablosuna
    // çalınır. YALNIZ Windows (src/main/audio-cable.js); kart başka yerde çizilmez.
    audioCable: { enabled: false, device: '', deviceLabel: '', volume: 1, latencyMs: 80 },

    // OpenRGB: ayrı çalışan bir sunucuya bağlanır (kullanıcı kurar ve
    // Settings > General > Enable SDK Server ile açar). Windows Dynamic
    // Lighting'in YERİNE geçmez, yanına eklenir — LampArray'in tanımadığı
    // aygıtları sürer ve macOS ile Linux'ta RGB'nin tek yoludur.
    // Görünüm ayarları (mod, yoğunluk, düzen) lighting ile ORTAKTIR;
    // ayrı olsaydı aynı masada iki farklı renk yanardı.
    openrgb: {
      enabled: false,
      host: '127.0.0.1',
      port: 6742,
      fps: 30,
      brightness: 1,
      devices: [], // boş = bulunan bütün sürülebilir aygıtlar
    },

    artnet: {
      enabled: false,
      host: '255.255.255.255', // yayın adresi; tek düğüm için onun IP'si
      port: 6454,
      universe: 0,
      startChannel: 1,
      fixtures: 8,
      channelsPerFixture: 3, // 3 = RGB, 4 = RGBW
      profile: '', // shared/dmx-profiles.js; boş = yukarıdaki RGB / RGBW, 'custom' = profileLayout
      profileLayout: '',
      strobe: 0, // strobe kanalı olan profillerde
      strobeOnBass: true,
      mode: 'palette', // 'palette' | 'bands' | 'spectrum' | 'single'
      color: '#ff2020', // mode === 'single' için
      brightness: 1,
      fps: 30, // DMX zaten 44 Hz üstünü taşımaz
    },

    // ------------------------------------------------------------------
    // Ağ LED çıkışları. Hepsi varsayılan KAPALI; açılınca yalnız gönderir,
    // hiçbir porta dinlemek için bağlanmaz.
    // sACN (E1.31): Art-Net ile aynı kanal üreticisi; boş host = evrenin
    // multicast adresi (239.255.H.L).
    // ------------------------------------------------------------------
    sacn: {
      enabled: false,
      host: '', // boş = multicast; tek düğüm için onun IP'si (unicast)
      port: 5568,
      universe: 1, // sACN evrenleri 1'den başlar
      priority: 100, // 0..200, E1.31 varsayılanı 100
      sourceName: 'SoundVisualizer',
      startChannel: 1,
      fixtures: 8,
      channelsPerFixture: 3,
      profile: '', // shared/dmx-profiles.js; boş = yukarıdaki RGB / RGBW, 'custom' = profileLayout
      profileLayout: '',
      strobe: 0, // strobe kanalı olan profillerde
      strobeOnBass: true,
      mode: 'palette', // 'palette' | 'bands' | 'spectrum' | 'single'
      color: '#ff2020',
      brightness: 1,
      fps: 30,
    },
    // WLED doğrudan sürme (DDP, UDP 4048). Host boşsa hiçbir şey gönderilmez.
    wled: {
      enabled: false,
      host: '',
      port: 4048,
      ledCount: 60,
      mode: 'palette',
      color: '#ff2020',
      brightness: 1,
      fps: 30,
    },
    // WLED ses senkronu (Audio Sync v2) yayını
    wledSync: {
      enabled: false,
      host: '239.0.0.1', // WLED'in varsayılan multicast adresi
      port: 11988,
      fps: 40,
    },

    // ------------------------------------------------------------------
    // OSC çıkışı (#437): ses seviyeleri, vuruşlar, tempo ve sahne/mod
    // değişimleri başka yazılımlara (Resolume, TouchDesigner, ışık masası).
    // Varsayılan kapalı ve hedef bu bilgisayar. Adresler src/main/osc-out.js.
    // ------------------------------------------------------------------
    oscOut: {
      enabled: false,
      host: '127.0.0.1',
      port: 9001, // OSC girişi 9000'de; aynı port geri besleme olurdu
      rate: 30, // seviye iletileri, Hz (en çok 30: ölçer bu hızda)
      prefix: '/cayadev',
      levels: true,
      hits: true,
      tempo: true,
      state: true,
      analysis: true, // tayf, perde, akor ve 16 bant
      latencyMs: 0, // pozitif: saat geri kalır (geç hoparlör)
      extra: '', // ek hedefler, satır başına host:port ya da [ipv6]:port
    },

    // ------------------------------------------------------------------
    // Harici kontrol yüzeyleri (MIDI / OSC)
    // Eşleme: { id, source:'midi'|'osc', channel, cc, address, path, min, max, mode }
    // ------------------------------------------------------------------
    control: {
      // feedback: MIDI çıkışı ile denetleyici LED / motorlu fader geri bildirimi (varsayılan kapalı)
      midi: { enabled: false, deviceId: 'all', mappings: [], feedback: { enabled: false, outputId: 'auto', onVelocity: 127, offVelocity: 0 } },
      osc: { enabled: false, port: 9000, queryPort: 17801, prefix: '/cayadev', mappings: [] },
      // Oyun kumandası (Gamepad API): düğme/eksen → ayar ya da eylem
      gamepad: { enabled: false, mappings: [] },
      // Art-Net (DMX) girişi: masadan gelen kanallar ayarlara/eylemlere.
      // Varsayılan kapalı ve yalnız bu bilgisayar (127.0.0.1) dinlenir.
      // Eşleme: { id, channel (1..512), target, min, max }
      artnet: { enabled: false, bind: '127.0.0.1', port: 6454, universe: 0, mappings: [] },
      // MIDI Time Code girişi: Zaman Çizelgesi dış zaman koduna kilitlenir
      mtc: { enabled: false, deviceId: 'all', offsetSec: 0 },
    },

    // ------------------------------------------------------------------
    // Medya katmanı: web kamerası veya video dosyası sahneye katman olarak
    // girer; sese göre yakınlaşır, rengi kayar, kaleydoskoba girer.
    // ------------------------------------------------------------------
    media: {
      enabled: false,
      source: 'webcam', // 'webcam' | 'file'
      deviceId: '', // boş = varsayılan kamera
      deviceLabel: '', // Panelde görünen ad. Yayın katmanı kamerayı tarayıcıdan açmaz.
      file: null, // video dosyası (sv-media adresi)
      libraryId: '', // kitaplık öğesi; dosya userData/media-library altında
      fit: 'cover', // 'cover' | 'contain' | 'stretch'
      opacity: 0.85,
      blend: 'normal', // 'normal' | 'screen' | 'add' | 'multiply'
      layer: 'back', // 'back' (görselin arkasında) | 'front'
      loop: true,
      mirror: false,
      kaleido: 0, // 0 = kapalı, 3..12 = dilim sayısı
      hue: 0, // renk kayması (0..1)
      saturate: 1,
      audioZoom: 0.12, // bas -> yakınlaşma
      audioOpacity: 0, // bas -> saydamlık nabzı
      kenBurns: 0, // yavaş yakınlaşma ve kayma 0..1 (#841); 0 = kapalı
      kenBurnsPeriod: 20, // bir döngü, saniye
      beatPulse: 0, // vuruşta kısa yakınlaşma 0..1 (#841)
      // Video taşıma (#905): hız, bölge (sn; 0 = baş/son) ve vuruşa kilitli döngü (vuruş; 0 = kapalı)
      speed: 1,
      inPoint: 0,
      outPoint: 0,
      loopBeats: 0,
      loopFit: false, // vuruş döngüsünde bölümün tamamını o kadar vuruşa sığdıran hız (#374)
      /* Videonun sesi (#1175): varsayılan KAPALI (eski davranış). Açıkken ses yalnız
         denetim panelinden çalar ve ilk çıkış penceresinin video konumunu izler; çıkış
         pencereleri sessiz kalır (birden çok ekran sesi katlamaz). */
      soundOn: false,
      soundVolume: 1, // 0..1
    },

    // ------------------------------------------------------------------
    // Studio: kullanıcının kendi yaptığı görselleştirici/arkaplan presetleri.
    // Preset İÇERİĞİ burada DEĞİL, userData/presets/*.json altında durur:
    // ayar dosyası her kaydırıcı hareketinde diske yazılıyor, shader
    // kaynağını oraya koymak dosyayı gereksiz şişirirdi. Burada yalnızca
    // seçim ve kullanıcının o presete verdiği parametre değerleri tutulur.
    // ------------------------------------------------------------------
    custom: {
      visualizerId: null, // visualizer.type === 'custom' iken kullanılan preset
      backgroundId: null, // background.type === 'custom' iken kullanılan preset
      params: {}, // { presetId: { paramAdı: değer } }
    },

    // ------------------------------------------------------------------
    // 3B parametrik geometri motoru (visualizer.type === 'geometry').
    // Formüller shared/formulas.js'te; kapalı formlu olanlar
    // tests/formulas.test.js ile sayısal olarak doğrulanır.
    // ------------------------------------------------------------------
    geometry: {
      family: 'surface', // 'surface' | 'curve3d' | 'curve2d' | 'attractor'
      formula: 'torus',
      params: {}, // formülün kendi parametreleri (boşsa varsayılanlar)
      render: 'wireframe', // 'surface' | 'wireframe' | 'points'
      resolution: 72, // yüzey ızgarası / eğri çözünürlüğü
      deform: 0.28, // sese bağlı bozulma miktarı
      deformMode: 'normal', // 'normal' | 'radial' | 'vertical' | 'collapse'
      spin: 0.18, // kendi ekseninde dönüş hızı
      tilt: 0.32, // kamera eğimi
      zoom: 1,
      cameraAudio: 0.12, // bas -> kamera yakınlaşması
      pointSize: 2.5,
      colorMode: 'palette', // 'palette' | 'depth' | 'normal' | 'spectrum'
      alpha: 1,
      attractorPoints: 20000, // çekici nokta sayısı
      attractorStep: 0.006, // integrasyon adımı
      material: 'classic', // 'classic' | 'matte' | 'metal' | 'glass' | 'toon' | 'emissive'
      lightYaw: 34, // ışığın yönü (derece, bakışa göre)
      lightPitch: 44,
      specPower: 40, // parlaklık noktasının keskinliği
      rim: 0.25, // kenar ışığı
      reflect: 0.8, // ortam yansıması
      fog: 0,
      dof: 0, // alan derinliği
      focus: 0.35, // odak: 0 önde, 1 arkada
      copies: 1,
      copyLayout: 'ring', // 'ring' | 'grid' | 'line' | 'sphere' | 'spiral'
      copySpread: 1.6,
      copyScale: 0.5,
      copyAudio: 0.6, // her kopya tayfın kendi bandıyla büyür
      copyTwist: 0,
      copyHue: 0.5,
      model: null, // içe aktarılan OBJ (shared/obj-model.js pack)
    },

    // MilkDrop ailesi geri besleme (feedback) motoru ayarları
    feedback: {
      zoom: 1.006,
      rotate: 0.0,
      warp: 0.55,
      decay: 0.965,
      dx: 0.0,
      dy: 0.0,
      swirl: 0.35,
      waveMode: 'line', // 'line' | 'circle' | 'dual' | 'spectrum'
      waveAmp: 1.0,
      waveThickness: 1.0,
      echo: 0.0,
      bassZoom: 0.05,
      bassRotate: 0.02,
      sharpen: 0.25,
    },

    // Video dışa aktarma (MP3/ses -> kayıpsız video). Ekran/ses kaydı değil:
    // her kare offline ve birebir render edilir, ses kaynaktan kopyalanır.
    export: {
      format: 'mp4-h264', // export-formats.js FORMATS kimliği (#521)
      /* Süre kaynağı (#523): ses dosyası, sabit saniye, zaman çizelgesinin
         uzunluğu ya da N ölçü (bpm 0 = zaman çizelgesinin temposu). */
      duration: { mode: 'audio', seconds: 30, bars: 16, bpm: 0 },
      /* İstenirse çizelgeyi videoya uygula (canlı moddan bağımsız).
         Varsayılan KAPALI; kayıtlı açık tercih korunur.
         Açıkken döngü sarar; boşluk ve döngüsüz bitiş siyahtır. */
      includeTimeline: false,
      timelineId: '', // boş: iş eklenirken etkin çizelgenin kimliği alınır
      chapters: false, // zaman çizelgesi işaretçilerinden bölümlere ayır (#527)
      chapterList: false, // işaretçilerden YouTube bölüm listesi .txt (#837)
      mapping: '', // videoya uygulanan haritalama: '' yok, 'default' ya da ekran kimliği (#386)
      analysis: false, // ses analizini videonun yanına yaz: JSON, CSV, MIDI
      loop: false, // kusursuz döngü: son başa çapraz geçişle bağlanır, sessiz (#840)
      loopCrossfade: 0.5, // döngü geçişi, saniye
      resolution: '1080p', // export-formats.js RESOLUTIONS anahtarı
      fps: 60, // 24 | 25 | 30 | 50 | 60
      quality: 'visually-lossless', // 'visually-lossless' | 'high' | 'balanced'
      encoder: 'gpu', // 'gpu' (NVIDIA NVENC, hızlı) | 'cpu' (libx264, en uyumlu)
      speed: 'balanced', // 'fast' | 'balanced' | 'quality' — hız/kalite dengesi (preset)
    },

    /* MCP control card. Master stays off. When enabled, the mode is read until the user picks another. */
    mcp: {
      enabled: false,
      mode: 'read',
      port: 38471,
      httpApi: false, // belgeli HTTP API (/api/v1, OpenAPI); MCP ile aynı jeton ve izin
    },

    /* Yedeklilik (#540). Kurulum ayarı: makineye özgü, aktarılmaz.
       primary: yayın sunucusu yedeğe görüntüyü ve kalp atışını yollar.
       backup: birincile bağlanır, sıcak bekler; atış eşiği aşılınca
       kendiliğinden ya da elle yetkiyi alır. Parola en az 16 karakter. */
    redundancy: {
      role: 'off', // 'off' | 'primary' | 'backup'
      host: '', // yedek: birincilin adresi
      port: 8722, // yedek: birincilin yayın sunucusu bağlantı noktası
      secret: '', // eşleşme parolası (iki makinede aynı)
      heartbeatMs: 250,
      timeoutMs: 1500,
      takeover: 'auto', // 'auto' | 'manual'
      takeoverData: 'primary', // devralmada: birincilin kopyası | 'local' (#812)
      /* Çıkış yetkisi (#814): 'authority' = yalnız yetkideki makine gönderir,
         'always' = her zaman (iki makine de). */
      outputs: { artnet: 'authority', oscOut: 'authority', openrgb: 'authority', lighting: 'authority' },
      artnetOnLoss: 'hold', // yetki gidince: son kareyi tut | 'zero' (bir kez sıfır)
      handbackAt: 'scene', // geri verme anı: 'now' | 'scene' | 'black'
      artnetWitness: true, // ağda aynı evrene başka kaynak gönderiyor mu (iki yönetici ipucu)
      alarmSound: false, // devralma ve iki yönetici alarmında ses (#815); varsayılan yalnız görsel
      phaseLock: true, // izleyen yedek birincilin tempo ızgarasını kullanır (#815)
    },

    /* MQTT / Home Assistant. Varsayılan kapalı; aracı adresi kullanıcıdan.
       Durum <baseTopic>/state/... konularına gider. allowControl açık
       değilse hiçbir komut dinlenmez. Parola MCP'de ve web istemcilerinde
       gizlidir. Yedeklilikte aktarılmaz (show-keys izin listesinde yok). */
    mqtt: {
      enabled: false,
      host: '',
      port: 1883,
      tls: false,
      username: '',
      password: '',
      baseTopic: 'soundvisualizer',
      discovery: true,
      discoveryPrefix: 'homeassistant',
      allowControl: false,
    },

    /* Ses köprüsü (#813). Kurulum ayarı: makineye özgü, aktarılmaz.
       send: bu makinenin yakaladığı ses ağa verilir (olağan kipte de).
       only: açılışta yalnız köprü — görüntü çıkışı ve GPU yok (sonraki açılış).
       receive: ses girişi ağ köprüsünden; köprü susarsa `fallback` yerel girişe.
       host boşsa köprü ağda kendiliğinden bulunur. Parola en az 16 karakter. */
    bridge: {
      send: false,
      only: false,
      receive: false,
      port: 8741,
      name: '',
      secret: '',
      host: '',
      fallback: true,
      // Köprü kesilince kullanılacak giriş (mikserin ayrı çıkışı); boşsa olağan giriş
      fallbackSource: '',
      // Alıcı: köprünün dinlenebilir sesini çal (PCM), ses düzeyi, çıkış aygıtı, tampon
      play: false,
      playVolume: 0.3,
      playVolumeSet: false,
      playDevice: '',
      playLatencyMs: 120,
      // Köprü kipi: durum penceresi açılışta açılmasın (yalnız tepsi; --hidden ile aynı)
      startHidden: false,
    },
  };

  // Ek görsel nesne (partikül emitör) varsayılanları.
  const IMAGE_DEFAULTS = {
    name: 'Görsel',
    src: null, // dataURL
    count: 14, // kopya / partikül sayısı
    size: 0.07, // kısa kenara oran
    sizeVar: 0.45, // boyut rastgeleliği (0..1)
    opacity: 0.85,
    motion: 'float', // 'static'|'float'|'orbit'|'swirl'|'scatter'|'rise'|'fall'
    speed: 0.5,
    spread: 0.7, // gezinme alanı / yörünge yarıçapı
    spin: 0.15, // kendi ekseninde dönüş
    audioSize: 0.45, // bas -> boyut nabzı
    audioSpeed: 0.35, // seviye -> hareket hızı
    audioOpacity: 0.0, // bas -> saydamlık nabzı
    glow: 0.15,
    cornerRadius: 0, // 0..0.5 of min(sprite w,h); 0.5 = circle/oval
    blend: 'normal', // 'normal'|'screen'|'add'
    layer: 'front', // 'front' (görselin önünde) | 'back' (arkasında)
    noOverlap: false, // üst üste binmeyi engelle
    minDist: 1.1,    // spriteların merkez mesafesi (boyut çarpanı); 1=kenar kenar, >1=boşluk
  };

  // Yeni bir görsel nesne üret (benzersiz id + deterministik seed ile)
  function imageItem(over) {
    const seed = ((Date.now() & 0xffffff) ^ ((Math.random() * 0xffffff) | 0)) >>> 0 || 1;
    return Object.assign({}, IMAGE_DEFAULTS, { id: 'img_' + seed.toString(36), seed }, over || {});
  }

  // Eksik alanları varsayılanlarla doldur (eski kayıtlar / içe aktarım için)
  function normalizeImageItem(it) {
    const out = Object.assign({}, IMAGE_DEFAULTS, it || {});
    if (out.seed == null) out.seed = ((Math.random() * 0xffffff) | 0) >>> 0 || 1;
    if (out.id == null) out.id = 'img_' + out.seed.toString(36);
    return out;
  }

  /* Hazır renk şablonları (arkaplan gradyanı).

     Kategorilere ayrıldı; her şablon beş renk noktası taşır ve tüm arkaplan
     modlarında, 3B geometride ve Studio shader'larında (sv_col) aynı şekilde
     kullanılır. 'group' alanı yalnızca panelde başlık üretmek içindir. */
  const GRADIENT_PRESETS = [
    // --- Klasikler ---
    { group: 'Klasikler', name: 'Aurora', colors: ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'] },
    { name: 'Gün Batımı', colors: ['#ff5e62', '#ff9966', '#ffcf6b', '#c94b8e', '#5b2c83'] },
    { name: 'Okyanus', colors: ['#0f2027', '#1c92d2', '#2af5d4', '#136a8a', '#0b486b'] },
    { name: 'Neon', colors: ['#ff00cc', '#3333ff', '#00ffe0', '#9d00ff', '#ff0066'] },
    { name: 'Orman', colors: ['#0b3d2e', '#1e6f5c', '#56c596', '#a3eb9d', '#0f5132'] },
    { name: 'Lav', colors: ['#1a0000', '#7a0000', '#ff2e00', '#ff8a00', '#ffd000'] },
    { name: 'Pastel', colors: ['#a8e6cf', '#dcedc1', '#ffd3b6', '#ffaaa5', '#d7a6ff'] },
    { name: 'Gece', colors: ['#020111', '#191654', '#43377c', '#7b2ff7', '#22264b'] },
    { name: 'Buz', colors: ['#cfefff', '#74c0ff', '#3a7bd5', '#7ee8fa', '#eaf6ff'] },
    { name: 'Tek Renk', colors: ['#3aa6ff', '#3aa6ff', '#1c4fa0', '#3aa6ff', '#1c4fa0'] },

    // --- Sıcak ---
    { group: 'Sıcak', name: 'Çöl', colors: ['#3d1a0e', '#8a4b2a', '#d99058', '#f2c98a', '#fff0d1'] },
    { name: 'Sonbahar', colors: ['#2b1608', '#7a3b12', '#c96a1f', '#e8a33d', '#f5d76e'] },
    { name: 'Şafak', colors: ['#2b1055', '#7597de', '#ff8f70', '#ffc46b', '#fff3b0'] },
    { name: 'Kor', colors: ['#0a0000', '#3d0a00', '#992d00', '#ff6b1a', '#ffb703'] },
    { name: 'Şeftali', colors: ['#5c2a3a', '#a8556b', '#e8899a', '#ffc2b4', '#ffe8d6'] },
    { name: 'Altın Saat', colors: ['#2e1a05', '#8c5a14', '#d9962b', '#f5c95c', '#fdeaa8'] },
    { name: 'Bakır', colors: ['#1f0f08', '#5c2d16', '#a85a2e', '#d98c52', '#f0c39b'] },
    { name: 'Şarap', colors: ['#1a0208', '#4d0a1f', '#8c1839', '#c73659', '#e88b9f'] },
    { name: 'Mercan', colors: ['#3d0f2b', '#8c1f4d', '#e05263', '#ff8a5c', '#ffd6a5'] },
    { name: 'Baharat', colors: ['#2b0f00', '#6b2400', '#b34700', '#e07b1a', '#f2b544'] },

    // --- Soğuk ---
    { group: 'Soğuk', name: 'Kutup', colors: ['#03111f', '#0a3a5c', '#1e7a99', '#5ec4cc', '#c9f2ee'] },
    { name: 'Derin Deniz', colors: ['#00121f', '#012a4a', '#01497c', '#2a6f97', '#61a5c2'] },
    { name: 'Nane', colors: ['#04241c', '#0a4a3a', '#16a085', '#5fdba7', '#c8f7dc'] },
    { name: 'Gökyüzü', colors: ['#0b1d33', '#1c4a80', '#3d84c6', '#7fb3e8', '#cfe4f7'] },
    { name: 'Kış Sabahı', colors: ['#1a2130', '#3b4a63', '#6e88a6', '#a8c0d6', '#e4eef5'] },
    { name: 'Turkuaz', colors: ['#02141a', '#04414d', '#0a7c8c', '#26c6c6', '#a8f0ec'] },
    { name: 'Lavanta', colors: ['#1a1030', '#3d2a63', '#6b52a3', '#a58fd6', '#dfd4f2'] },
    { name: 'Sis', colors: ['#141a1f', '#2e3a45', '#54666e', '#8fa3a8', '#d1dde0'] },
    { name: 'Kuzey Işığı', colors: ['#010b14', '#04304a', '#0e8b7a', '#5ce8a8', '#b6f5d8'] },
    { name: 'Buzul', colors: ['#0a1a26', '#17475c', '#3d87a6', '#82c4d9', '#dff2f7'] },

    // --- Neon ve siber ---
    { group: 'Neon ve Siber', name: 'Siberpunk', colors: ['#05010f', '#2d0a4e', '#c724b1', '#00f0ff', '#f9f871'] },
    { name: 'Synthwave', colors: ['#0d0221', '#3a015c', '#ff1f8f', '#ff8c42', '#00e5ff'] },
    { name: 'Vapor', colors: ['#1a0b2e', '#7b2ff7', '#ff6ec7', '#00e0d3', '#f9f3ff'] },
    { name: 'Asit', colors: ['#04140a', '#0f4d1a', '#4ade2e', '#b6ff3d', '#f0ffb3'] },
    { name: 'Ultraviyole', colors: ['#0a0018', '#2e0066', '#6f00ff', '#b14aff', '#e9c6ff'] },
    { name: 'Matris', colors: ['#000600', '#022c02', '#0a8c14', '#2ee62e', '#b3ffb3'] },
    { name: 'Gece Kulübü', colors: ['#12002b', '#5b00b5', '#ff007a', '#00e5ff', '#2b0050'] },
    { name: 'Lazer', colors: ['#0a0014', '#4d0080', '#ff0066', '#ffcc00', '#00ffcc'] },
    { name: 'Hologram', colors: ['#0f0f2b', '#2e6ee6', '#4ae8d6', '#c78cff', '#ffe0f5'] },
    { name: 'Devre', colors: ['#02100e', '#053d33', '#0f9e7a', '#6be0a8', '#d0f5e4'] },

    // --- Karanlık ---
    { group: 'Karanlık', name: 'Kömür', colors: ['#050507', '#141419', '#2b2b33', '#4d4d59', '#8a8a99'] },
    { name: 'Gotik', colors: ['#08040a', '#210d2b', '#45164d', '#7a2e70', '#b05c96'] },
    { name: 'Uzay Boşluğu', colors: ['#000208', '#050c26', '#0e1d4d', '#1f3b8c', '#4a6bd6'] },
    { name: 'Kan Ayı', colors: ['#0a0202', '#2b0505', '#6b0f0f', '#a82626', '#d95c5c'] },
    { name: 'Zift', colors: ['#020204', '#0a1014', '#14262e', '#26454f', '#3d6b75'] },
    { name: 'Gölge', colors: ['#060409', '#170f1f', '#2e1f3d', '#4d3a63', '#7a648f'] },

    // --- Aydınlık ---
    { group: 'Aydınlık', name: 'Kağıt', colors: ['#f5f0e8', '#e0d6c4', '#c4b49a', '#9e8b70', '#6b5c45'] },
    { name: 'Bahar', colors: ['#eaf7d9', '#b8e6a0', '#7dcf7d', '#4aa89e', '#3d7fb5'] },
    { name: 'Şeker', colors: ['#fff0f7', '#ffc2e0', '#ff8ac4', '#c78cff', '#8ad4ff'] },
    { name: 'Limonata', colors: ['#fffbe0', '#fff0a3', '#ffd45c', '#ffab3d', '#ff7a45'] },
    { name: 'Deniz Köpüğü', colors: ['#f0fffa', '#c2f5e4', '#8adfd0', '#52bfc4', '#2e88a6'] },
    { name: 'Gündüz', colors: ['#e8f4ff', '#b8dcff', '#7ab8f5', '#4a8fd6', '#2b62a3'] },

    // --- Tek renk aileleri ---
    { group: 'Tek Renk Aileleri', name: 'Mono Kırmızı', colors: ['#1a0000', '#4d0000', '#990000', '#e60000', '#ff8080'] },
    { name: 'Mono Mavi', colors: ['#000a1a', '#00234d', '#004799', '#0a7ae6', '#80c4ff'] },
    { name: 'Mono Yeşil', colors: ['#001a08', '#004d19', '#009933', '#1ae65c', '#8fffb8'] },
    { name: 'Mono Mor', colors: ['#0f001a', '#2e004d', '#5c0099', '#9a1ae6', '#d18aff'] },
    { name: 'Mono Turuncu', colors: ['#1a0800', '#4d1c00', '#993800', '#e65c00', '#ffb380'] },
    { name: 'Gri Tonlama', colors: ['#000000', '#3d3d3d', '#7a7a7a', '#b8b8b8', '#ffffff'] },
  ];

  // Derin birleştirme (kaydedilen ayarları varsayılanlarla doldurur)
  function deepMerge(base, override) {
    if (override == null) return clone(base);
    if (Array.isArray(base)) {
      return Array.isArray(override) ? override.slice() : clone(base);
    }
    if (typeof base === 'object' && base !== null) {
      const out = {};
      for (const k of Object.keys(base)) {
        out[k] = deepMerge(base[k], override ? override[k] : undefined);
      }
      // override içindeki ekstra anahtarları da koru
      if (override && typeof override === 'object') {
        for (const k of Object.keys(override)) {
          if (!(k in out)) out[k] = override[k];
        }
      }
      // Eski yapılandırmalarda visualizer.colorMode yoksa ve rainbow tanımlıysa colorMode'u rainbow'a göre senkronize et
      if ('colorMode' in base && 'rainbow' in base) {
        if (override && override.colorMode !== undefined) {
          out.colorMode = override.colorMode;
          if (override.rainbow === undefined) {
            out.rainbow = (override.colorMode === 'rainbow');
          }
        } else if (override && override.colorMode === undefined && override.rainbow !== undefined) {
          out.colorMode = override.rainbow ? 'rainbow' : 'custom';
        }
      }
      return out;
    }
    return override === undefined ? base : override;
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function defaultConfig() {
    return clone(DEFAULT_CONFIG);
  }

  /* Hex -> [r,g,b] 0..1

     Girdi her zaman geçerli olmayabilir: renkler preset dosyalarından,
     şablonlardan ve eski ayar dosyalarından geliyor ve eksik ya da bozuk
     olabiliyor. Böyle bir durumda çökmek yerine beyaz döndürülür — bir
     karenin yanlış renkte çizilmesi, o karenin hiç çizilmemesinden iyidir. */
  function hexToRgb01(hex) {
    if (typeof hex !== 'string') return parseRgb01(hex);
    let c = rgbCache.get(hex);
    if (!c) {
      // Renk seçicide sürüklerken binlerce ayrı renk gelir; sınırsız büyümesin
      if (rgbCache.size >= 512) rgbCache.clear();
      rgbCache.set(hex, c = parseRgb01(hex));
    }
    return [c[0], c[1], c[2]]; // her çağıran kendi dizisini alır: üzerine yazan önbelleği bozmasın
  }
  // Kare başına binlerce kez aynı birkaç renk soruluyor
  const rgbCache = new Map();
  function parseRgb01(hex) {
    const raw = String(hex == null ? '' : hex).trim();
    if (raw.startsWith('rgb')) {
      const m = raw.match(/[\d.]+/g);
      if (m && m.length >= 3) {
        return [+m[0] / 255, +m[1] / 255, +m[2] / 255];
      }
    }
    const h = raw.replace(/^#/, '');
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return [1, 1, 1];
    const n = parseInt(full, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  /* Resolve the 5-stop palette the background effects actually paint with.
     Admin (stack off) and Layers (stack on) both write background.colorMode;
     renderers must call this instead of reading gradient.colors raw. */
  const BG_RAINBOW_COLORS = ['#ff0040', '#ff8c00', '#ffd400', '#00e676', '#2979ff'];
  function resolveBackgroundColors(cfg) {
    const bg = (cfg && cfg.background) || {};
    const mode = bg.colorMode || 'theme';
    if (mode === 'solid') {
      const c = bg.solidColor || '#08080f';
      return [c, c, c, c, c];
    }
    if (mode === 'rainbow') return BG_RAINBOW_COLORS.slice();
    const cols = (bg.gradient && bg.gradient.colors) || [];
    return cols.length ? cols.slice(0, 5) : ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'];
  }

  /* 5 noktalı arkaplan gradyanı / renk temasından oran (0..1) boyunca renk örnekleme */
  function sampleThemeColor(cfg, pos) {
    const list = resolveBackgroundColors(cfg);
    const p = Math.max(0, Math.min(0.9999, ((Number(pos || 0) % 1) + 1) % 1));
    const x = p * (list.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    const a = hexToRgb01(list[i]);
    const b = hexToRgb01(list[Math.min(list.length - 1, i + 1)]);
    const r = Math.round((a[0] + (b[0] - a[0]) * f) * 255);
    const g = Math.round((a[1] + (b[1] - a[1]) * f) * 255);
    const bl = Math.round((a[2] + (b[2] - a[2]) * f) * 255);
    return `rgb(${r},${g},${bl})`;
  }

  function sampleThemeColorRgb(cfg, pos) {
    const list = resolveBackgroundColors(cfg);
    const p = Math.max(0, Math.min(0.9999, ((Number(pos || 0) % 1) + 1) % 1));
    const x = p * (list.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    const a = hexToRgb01(list[i]);
    const b = hexToRgb01(list[Math.min(list.length - 1, i + 1)]);
    return [
      Math.round((a[0] + (b[0] - a[0]) * f) * 255),
      Math.round((a[1] + (b[1] - a[1]) * f) * 255),
      Math.round((a[2] + (b[2] - a[2]) * f) * 255),
    ];
  }

  window.SV = {
    DEFAULT_CONFIG,
    GRADIENT_PRESETS,
    IMAGE_DEFAULTS,
    imageItem,
    normalizeImageItem,
    defaultConfig,
    deepMerge,
    clone,
    hexToRgb01,
    sampleThemeColor,
    sampleThemeColorRgb,
    resolveBackgroundColors,
  };
})();
