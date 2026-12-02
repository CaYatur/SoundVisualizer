/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAYIN DÜZENİ (#534): güvenli alanlar, yakalama ve konumlanabilir öğeler.

   Saf modül: DOM yok. Editör (panel) ve testler kullanıyor.

   Öğenin KUTUSU çizicinin kendisinden gelir (mod `layoutBounds` bildirir):
   yazı genişliği yazı tipine, içeriğe, kapağa ve en büyük genişliğe bağlı;
   ayardan tahmin edilen bir kutu çizilene uymaz. Buradaki `fallbackBox`
   yalnız henüz çizilmemiş öğe için.

   Konum öğenin KENDİ parametrelerine yazılır (barlar barCenterX/baseline,
   kart ve metin x/y, logo x/y), katman dönüşümüne değil: bir konumun tek
   kaynağı olsun, mevcut denetimler aynı sayıyı göstersin ve canlı çıktı ile
   dışa aktarım aynı yoldan çizilsin (#539).

   Kutular çıktı karesine göre normalize: { x, y, w, h }, 0..1. */
(function () {
  /* GÜVENLİ ALANLAR. SMPTE ST 2046-1:2009 §5.1: Safe Action Area genişlik ve
     yüksekliğin %93'ü, Safe Title Area %90'ı, görüntüyle eş merkezli.
     EBU R 95 v1.1 madde 5: aksiyon güvenli alanı %3,5, grafik güvenli alanı
     %5 — üst, alt ve yanlarda. İkisi aynı çifti veriyor. Kenar payı olarak
     tutuluyor; her en-boy oranında karenin kendisine göre. */
  const SAFE = { action: 0.035, title: 0.05 };

  /* PLATFORM ARAYÜZ ALANLARI (#838). Dikey kısa video uygulamaları videonun
     üstüne kendi arayüzünü çiziyor: üstte sekme ve başlık çubuğu, sağda
     beğen/yorum/paylaş sütunu, altta açıklama, ses adı ve gezinme. Ortak,
     yayımlanmış bir standart yok ve yerleşim uygulama sürümüyle oynuyor;
     buradaki değerler büyük üç platformun arayüzlerinin birleşimi, bilerek
     geniş (1080×1920'de üst 230, alt 480, sağ 150, sol 60 piksel). Kare
     gönderiyi profil ızgarası 3:4 kırparak gösteriyor: ızgarada sol ve
     sağdan %12,5 görünmüyor. Yalnız kılavuz, çıktıya hiçbir şey girmiyor.
     Kutular arayüzün KAPLADIĞI bölgeler, kareye göre: { id, x, y, w, h }. */
  const PLATFORM_ZONES = {
    '9:16': [
      { id: 'top', x: 0, y: 0, w: 1, h: 0.12 },
      { id: 'bottom', x: 0, y: 0.75, w: 1, h: 0.25 },
      { id: 'right', x: 0.86, y: 0.12, w: 0.14, h: 0.63 },
      { id: 'left', x: 0, y: 0.12, w: 0.055, h: 0.63 },
    ],
    '1:1': [
      { id: 'grid-left', x: 0, y: 0, w: 0.125, h: 1 },
      { id: 'grid-right', x: 0.875, y: 0, w: 0.125, h: 1 },
    ],
  };
  function platformZones(aspectKey) {
    return (PLATFORM_ZONES[aspectKey] || []).map((z) => Object.assign({}, z));
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  /* null / undefined / boş metin "değer yok" demek: varsayılana düşer.
     Number(null) sonlu bir 0 verdiği için eskiden null alanlar (barSpan,
     barCenterX, barHeight, baseline) 0 sayılıyor, ilk sürüklemede barlar
     küçük bir simgeye çöküyordu. */
  function num(v, d) {
    if (v == null || v === '') return d;
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  // Yakalama çizgileri: karenin kenarları ve merkezi, güvenli alan kenarları
  function frameGuides() {
    const v = [0, 0.5, 1, SAFE.action, 1 - SAFE.action, SAFE.title, 1 - SAFE.title];
    return {
      x: v.map((p) => ({ at: p, kind: kindOf(p) })),
      y: v.map((p) => ({ at: p, kind: kindOf(p) })),
    };
  }
  function kindOf(p) {
    if (p === 0 || p === 1) return 'edge';
    if (p === 0.5) return 'center';
    if (Math.abs(p - SAFE.action) < 1e-9 || Math.abs(p - (1 - SAFE.action)) < 1e-9) return 'action';
    return 'title';
  }

  /* Bir kutuyu yakalar. Kutunun sol/orta/sağ kenarı dikey çizgilere, üst/
     orta/alt kenarı yatay çizgilere bakar; eşik içindeki en yakın çizgi
     kazanır. Diğer öğelerin kenarları ve merkezleri de çizgi olarak verilir.
     tolX/tolY normalize (ekran pikseli / önizleme boyu). Dönen kutu
     kaydırılmış hâl ve hangi çizgilere oturduğu (kılavuz çizimi için). */
  function snapBox(box, guides, tolX, tolY) {
    const pick = (edges, lines, tol) => {
      let best = null;
      for (const e of edges) {
        for (const l of lines) {
          const d = l.at - e.at;
          if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, line: l, edge: e.name };
        }
      }
      return best;
    };
    const ex = [{ name: 'start', at: box.x }, { name: 'center', at: box.x + box.w / 2 }, { name: 'end', at: box.x + box.w }];
    const ey = [{ name: 'start', at: box.y }, { name: 'center', at: box.y + box.h / 2 }, { name: 'end', at: box.y + box.h }];
    const sx = pick(ex, guides.x || [], tolX);
    const sy = pick(ey, guides.y || [], tolY);
    return {
      box: { x: box.x + (sx ? sx.d : 0), y: box.y + (sy ? sy.d : 0), w: box.w, h: box.h },
      x: sx ? sx.line : null,
      y: sy ? sy.line : null,
    };
  }

  // Diğer öğelerin kenar ve merkezleri yakalama çizgisi olur
  function elementGuides(boxes) {
    const x = [];
    const y = [];
    (boxes || []).forEach((b) => {
      if (!b) return;
      x.push({ at: b.x, kind: 'element' }, { at: b.x + b.w / 2, kind: 'element' }, { at: b.x + b.w, kind: 'element' });
      y.push({ at: b.y, kind: 'element' }, { at: b.y + b.h / 2, kind: 'element' }, { at: b.y + b.h, kind: 'element' });
    });
    return { x, y };
  }

  function mergeGuides(a, b) {
    return { x: (a.x || []).concat(b.x || []), y: (a.y || []).concat(b.y || []) };
  }

  /* Merkezi ve boyutu (kısa kenarın oranı) olan görselleştiriciler; X, Y, S anahtar adları */
  const centred = (X, Y, S, def, max) => ({
    section: 'visualizer',
    fields: [
      { key: X, label: 'Yatay', min: 0, max: 1, step: 0.005, def: 0.5 },
      { key: Y, label: 'Dikey', min: 0, max: 1, step: 0.005, def: 0.5 },
      { key: S, label: 'Boyut', min: 0.05, max, step: 0.005, def: def },
    ],
    move(s, dx, dy) {
      s[X] = round(clamp(num(s[X], 0.5) + dx, 0, 1));
      s[Y] = round(clamp(num(s[Y], 0.5) + dy, 0, 1));
    },
    resize: S,
    // Sol üst köşe sabit: merkez, kutunun büyüdüğü yarı kadar kayar
    resizeItems(s, startBox, startVals, k) {
      const s0 = num(startVals && startVals[S], def);
      const s1 = round(clamp(s0 * k, 0.05, max));
      const real = s0 > 0 ? s1 / s0 : 1;
      s[S] = s1;
      s[X] = round(clamp(num(startVals && startVals[X], 0.5) + (startBox.w * (real - 1)) / 2, 0, 1));
      s[Y] = round(clamp(num(startVals && startVals[Y], 0.5) + (startBox.h * (real - 1)) / 2, 0, 1));
      return real;
    },
    fallbackBox(s, aspect) {
      const sz = clamp(num(s[S], def), 0.05, max);
      const a = aspect || 16 / 9;
      const w = a >= 1 ? sz / a : sz;
      const h = a >= 1 ? sz : sz * a;
      return { x: num(s[X], 0.5) - w / 2, y: num(s[Y], 0.5) - h / 2, w, h };
    },
  });

  /* KONUMLANABİLİR ÖĞELER. Her biri hangi ayar bölümünde, hangi
     parametrelerle durduğunu biliyor. `section` katmanın kendi ayarındaki
     bölüm (layer.settings[section]); katmansız kipte genel yapılandırmanın
     aynı bölümü. */
  const KINDS = {
    bars: {
      section: 'visualizer',
      // Barların yerleşim alanı: ses değişse de kutu sabit
      fields: [
        { key: 'barCenterX', label: 'Yatay Merkez', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'baseline', label: 'Taban Çizgisi', min: 0, max: 1, step: 0.005, def: 1 },
        { key: 'barSpan', label: 'Genişlik', min: 0.05, max: 1, step: 0.005, def: 1 },
        { key: 'barHeight', label: 'Yükseklik', min: 0.02, max: 1, step: 0.005, def: 0.92 },
      ],
      move(s, dx, dy) {
        s.barCenterX = round(clamp(num(s.barCenterX, 0.5) + dx, 0, 1));
        s.baseline = round(clamp(num(s.baseline, s.position === 'center' ? 0.5 : 1) + dy, 0, 1));
      },
      fallbackBox(s) {
        const span = clamp(num(s.barSpan, 1), 0, 1);
        const cx = clamp(num(s.barCenterX, 0.5), 0, 1);
        const center = s.position === 'center';
        const base = clamp(num(s.baseline, center ? 0.5 : 1), 0, 1);
        const h = clamp(num(s.barHeight, center ? 0.46 : s.position === 'full' ? 0.95 : 0.92), 0, 1);
        return center
          ? { x: cx - span / 2, y: base - h, w: span, h: h * 2 }
          : { x: cx - span / 2, y: base - h, w: span, h };
      },
    },
    nowplaying: {
      section: 'nowplaying',
      fields: [
        { key: 'x', label: 'Yatay', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: 0, max: 1, step: 0.005, def: 0.86 },
        { key: 'size', label: 'Yazı Boyu', min: 0.01, max: 0.3, step: 0.001, def: 0.042 },
        { key: 'maxWidth', label: 'En Büyük Genişlik', min: 0.1, max: 1, step: 0.01, def: 0.8 },
      ],
      move(s, dx, dy) {
        s.x = round(clamp(num(s.x, 0.5) + dx, 0, 1));
        s.y = round(clamp(num(s.y, 0.86) + dy, 0, 1));
      },
      fallbackBox(s) {
        const w = clamp(num(s.maxWidth, 0.8), 0.1, 1);
        const h = num(s.size, 0.042) * 2;
        const x = num(s.x, 0.5);
        const left = s.align === 'left' ? x : s.align === 'right' ? x - w : x - w / 2;
        return { x: left, y: num(s.y, 0.86) - h / 2, w, h };
      },
    },
    text: {
      section: 'text',
      fields: [
        { key: 'x', label: 'Yatay', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'size', label: 'Yazı Boyu', min: 0.01, max: 0.4, step: 0.001, def: 0.09 },
        { key: 'maxWidth', label: 'En Büyük Genişlik', min: 0.15, max: 1, step: 0.01, def: 0.9 },
      ],
      move(s, dx, dy) {
        const defX = s.align === 'left' ? 0.06 : s.align === 'right' ? 0.94 : 0.5;
        s.x = round(clamp(num(s.x, defX) + dx, 0, 1));
        s.y = round(clamp(num(s.y, 0.5) + dy, 0, 1));
      },
      fallbackBox(s) {
        const w = clamp(num(s.maxWidth, 0.9), 0.15, 1) * 0.5;
        const h = num(s.size, 0.09) * 1.2;
        const defX = s.align === 'left' ? 0.06 : s.align === 'right' ? 0.94 : 0.5;
        const x = num(s.x, defX);
        const left = s.align === 'left' ? x : s.align === 'right' ? x - w : x - w / 2;
        return { x: left, y: num(s.y, 0.5) - h / 2, w, h };
      },
    },
    /* Çizim Yolu (pathviz): yolun merkezi ve boyutu (kısa kenarın oranı). Kutu
       çizicinin bildirdiği (barlar dahil); yoksa yolun kendisi kare kabul edilir. */
    pathviz: centred('pathX', 'pathY', 'pathSize', 0.55, 2),
    // Logo Topu: dururken topun kendisi (kabarma ve nabız kutuyu oynatmaz)
    logoorb: centred('orbX', 'orbY', 'orbSize', 0.5, 1.5),
    logo: {
      section: 'logo',
      fields: [
        { key: 'x', label: 'Yatay', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: 0, max: 1, step: 0.005, def: 0.5 },
        { key: 'scale', label: 'Boyut', min: 0.02, max: 1.5, step: 0.005, def: 0.22 },
      ],
      move(s, dx, dy) {
        s.x = round(clamp(num(s.x, 0.5) + dx, 0, 1));
        s.y = round(clamp(num(s.y, 0.5) + dy, 0, 1));
      },
      resize: 'scale',
      fallbackBox(s, aspect) {
        // Kısa kenara oranlı kare (görselin oranı bilinmiyorsa)
        const sc = clamp(num(s.scale, 0.22), 0.02, 1.5);
        const a = aspect || 16 / 9;
        const w = a >= 1 ? sc / a : sc;
        const h = a >= 1 ? sc : sc * a;
        return { x: num(s.x, 0.5) - w / 2, y: num(s.y, 0.5) - h / 2, w, h };
      },
    },
    /* Dış kaynak katmanları: Spout/Syphon girişi ve web sayfası. Kutu
       katmanın kendi `settings.input` / `settings.web` ayarında (merkez ve
       karenin kaçta kaçı); görüntü kutuya sığdırılarak çiziliyor
       (shared/source-layers.js boxRect). */
    input: {
      section: 'input',
      fields: [
        { key: 'x', label: 'Yatay', min: -0.5, max: 1.5, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: -0.5, max: 1.5, step: 0.005, def: 0.5 },
        { key: 'size', label: 'Boyut', min: 0.05, max: 1.5, step: 0.005, def: 1 },
      ],
      move(s, dx, dy) {
        s.x = round(clamp(num(s.x, 0.5) + dx, -0.5, 1.5));
        s.y = round(clamp(num(s.y, 0.5) + dy, -0.5, 1.5));
      },
      resize: 'size',
      fallbackBox(s) {
        const z = clamp(num(s.size, 1), 0.05, 1.5);
        return { x: num(s.x, 0.5) - z / 2, y: num(s.y, 0.5) - z / 2, w: z, h: z };
      },
    },
    web: {
      section: 'web',
      fields: [
        { key: 'x', label: 'Yatay', min: -0.5, max: 1.5, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: -0.5, max: 1.5, step: 0.005, def: 0.5 },
        { key: 'size', label: 'Boyut', min: 0.05, max: 1.5, step: 0.005, def: 1 },
      ],
      move(s, dx, dy) {
        s.x = round(clamp(num(s.x, 0.5) + dx, -0.5, 1.5));
        s.y = round(clamp(num(s.y, 0.5) + dy, -0.5, 1.5));
      },
      resize: 'size',
      fallbackBox(s) {
        const z = clamp(num(s.size, 1), 0.05, 1.5);
        return { x: num(s.x, 0.5) - z / 2, y: num(s.y, 0.5) - z / 2, w: z, h: z };
      },
    },
    /* Şekil katmanı (#1177): katmanın bütün şekilleri birlikte. Alanlar sanal:
       Yatay/Dikey şekillerin birleşik kutusunun merkezi (yazmak hepsini aynı
       miktar kaydırır), boyutlandırma her şekli kutunun sol üst köşesine göre
       ölçekler. Tek tek şekil denetçide düzenlenir. */
    shape: {
      section: 'shape',
      custom: true,
      fields: [
        { key: 'x', label: 'Yatay', min: -1, max: 2, step: 0.005, def: 0.5 },
        { key: 'y', label: 'Dikey', min: -1, max: 2, step: 0.005, def: 0.5 },
      ],
      get(s, key) {
        const b = shapeBox(s);
        if (!b) return 0.5;
        return round(key === 'x' ? b.x + b.w / 2 : b.y + b.h / 2);
      },
      set(s, key, v) {
        const d = v - this.get(s, key);
        if (key === 'x') shiftShapes(s, d, 0); else shiftShapes(s, 0, d);
      },
      move(s, dx, dy) { shiftShapes(s, dx, dy); },
      resize: 'scale',
      resizeItems(s, startBox, startVals, k) { return scaleShapes(s, startBox, startVals, k); },
      rotateItems(s, startBox, startVals, deg, aspect) { return rotateShapes(s, startBox, startVals, deg, aspect); },
      fallbackBox(s, aspect) { return shapeBox(s, aspect) || { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }; },
    },
  };

  /* ŞEKİL YARDIMCILARI (#1177). Konum (x, y) karenin genişliğine / yüksekliğine,
     boyut (w, h, kenar, gölge) kısa kenara oranlı (shared/shapes.js). Kutu
     varsayılan 16:9 karede hesaplanır; düzen editörü gerçek kutuyu çiziciden alır. */
  const DEF_ASPECT = 16 / 9;
  function shapesMod() {
    if (typeof window !== 'undefined' && window.SVShapes) return window.SVShapes;
    try { return typeof require === 'function' ? require('./shapes') : null; } catch (e) { return null; }
  }
  function shapeItems(s) { return s && Array.isArray(s.items) ? s.items : []; }
  function shapeBox(s, aspect) {
    const SH = shapesMod();
    const list = shapeItems(s);
    if (!SH || !list.length) return null;
    const a = aspect > 0 ? aspect : DEF_ASPECT;
    const W = 1000 * a;
    const H = 1000;
    const u = SH.unionBounds(list.map((it, i) => SH.bounds(SH.normalizeShape(it, i), W, H)));
    return u ? { x: u.x / W, y: u.y / H, w: u.w / W, h: u.h / H } : null;
  }
  function shiftShapes(s, dx, dy) {
    for (const it of shapeItems(s)) {
      if (!it || typeof it !== 'object') continue;
      if (dx) it.x = round(clamp(num(it.x, 0.5) + dx, -1, 2));
      if (dy) it.y = round(clamp(num(it.y, 0.5) + dy, -1, 2));
    }
  }
  /* Boyutlandırma her karede BAŞLANGIÇ hâlinden uygulanır: ilk çağrıda şekillerin
     konum ve ölçüleri `startVals` nesnesine bağlı olarak saklanır (aynı sürükleme
     aynı nesneyi verir), sonra her çağrıda k ile yeniden hesaplanır. */
  const SCALE_KEYS = ['w', 'h', 'strokeWidth', 'shadowBlur', 'shadowX', 'shadowY'];
  const scaleStarts = new WeakMap();
  function scaleShapes(s, startBox, startVals, k) {
    const list = shapeItems(s);
    const SH = shapesMod();
    if (!list.length || !SH || !startBox) return 1;
    const key = startVals && typeof startVals === 'object' ? startVals : {};
    let snap = scaleStarts.get(key);
    if (!snap || snap.length !== list.length) {
      snap = list.map((it, i) => {
        const n = SH.normalizeShape(it, i);
        const o = { x: n.x, y: n.y };
        SCALE_KEYS.forEach((f) => { o[f] = n[f]; });
        return o;
      });
      scaleStarts.set(key, snap);
    }
    // En büyük şekil 4 kısa kenarı, en küçüğü görünür kalsın
    let maxW = 0;
    snap.forEach((o) => { maxW = Math.max(maxW, o.w, o.h); });
    const kk = clamp(k, 0.02, maxW > 0 ? 4 / maxW : 50);
    const ax = startBox.x;
    const ay = startBox.y;
    list.forEach((it, i) => {
      const o = snap[i];
      if (!it || !o) return;
      it.x = round(clamp(ax + (o.x - ax) * kk, -1, 2));
      it.y = round(clamp(ay + (o.y - ay) * kk, -1, 2));
      it.w = round(clamp(o.w * kk, 0, 4));
      if (o.h > 0) it.h = round(clamp(o.h * kk, 0, 4));
      if (o.strokeWidth > 0) it.strokeWidth = Math.round(clamp(o.strokeWidth * kk, 0, 0.2) * 1e5) / 1e5;
      if (o.shadowBlur > 0) it.shadowBlur = Math.round(clamp(o.shadowBlur * kk, 0, 0.2) * 1e5) / 1e5;
      if (o.shadowX) it.shadowX = Math.round(clamp(o.shadowX * kk, -0.2, 0.2) * 1e5) / 1e5;
      if (o.shadowY) it.shadowY = Math.round(clamp(o.shadowY * kk, -0.2, 0.2) * 1e5) / 1e5;
    });
    return kk;
  }

  /* DÖNDÜRME (#1177, düzen editöründe döndürme tutamacı). Her çağrı BAŞLANGIÇ hâlinden: şekillerin
     konumu ve dönüşü `startVals` nesnesine bağlı saklanır. Tek şekil yerinde döner; birden çok
     şekil (grup) birimin merkezi çevresinde döner, konumlar karenin en-boy oranıyla pikselde
     döndürülür (karede çember çember kalır). Döner: uygulanan derece. */
  const rotateStarts = new WeakMap();
  function rotateShapes(s, startBox, startVals, deg, aspect) {
    const list = shapeItems(s);
    const SH = shapesMod();
    if (!list.length || !SH || !startBox || !Number.isFinite(deg)) return 0;
    const key = startVals && typeof startVals === 'object' ? startVals : {};
    let snap = rotateStarts.get(key);
    if (!snap || snap.length !== list.length) {
      snap = list.map((it, i) => { const n = SH.normalizeShape(it, i); return { x: n.x, y: n.y, r: n.rotation }; });
      rotateStarts.set(key, snap);
    }
    const A = aspect > 0 ? aspect : DEF_ASPECT;
    const cx = startBox.x + startBox.w / 2;
    const cy = startBox.y + startBox.h / 2;
    const a = (deg * Math.PI) / 180;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    list.forEach((it, i) => {
      const o = snap[i];
      if (!it || !o) return;
      if (list.length > 1) {
        const px = (o.x - cx) * A;
        const py = o.y - cy;
        it.x = round(clamp(cx + (px * c - py * sn) / A, -1, 2));
        it.y = round(clamp(cy + (px * sn + py * c), -1, 2));
      }
      // -180..180 aralığında tutulur (denetçinin kaydırıcısıyla aynı aralık)
      let r = o.r + deg;
      r = ((((r + 180) % 360) + 360) % 360) - 180;
      it.rotation = Math.round(r * 100) / 100;
    });
    return deg;
  }

  function round(v) { return Math.round(v * 10000) / 10000; }

  // Açılış modülü (#537): tarayıcıda pencereden, testte modülden
  function reveal() {
    if (typeof window !== 'undefined' && window.SVReveal) return window.SVReveal;
    try { return typeof require === 'function' ? require('./reveal') : null; } catch (e) { return null; }
  }

  // Öğenin açılış ayarı katmanda
  function revealOf(layer) {
    const R = reveal();
    return R ? R.normalize(R.specOf(layer) || { type: 'none' }) : null;
  }
  function revealHolder(layer) {
    return reveal() ? layer : null;
  }

  // Katman hangi öğe türü (yoksa null: düzenlenemez)
  function kindOf2(layer) {
    if (!layer) return null;
    if (layer.kind === 'nowplaying') return 'nowplaying';
    if (layer.kind === 'logo') return 'logo';
    if (layer.kind === 'visualizer' && layer.type === 'bars') return 'bars';
    if (layer.kind === 'visualizer' && layer.type === 'pathviz') return 'pathviz';
    if (layer.kind === 'visualizer' && layer.type === 'logoorb') return 'logoorb';
    if (layer.kind === 'visualizer' && layer.type === 'text') return 'text';
    if (layer.kind === 'visualizer' && layer.type === 'shape') return 'shape';
    if (layer.kind === 'input') return 'input';
    if (layer.kind === 'web') return 'web';
    return null;
  }

  /* Öğenin ayar bölümü: katmanın kendi ayarı (katman yığını) ya da genel
     yapılandırma. Yazmak için gerekirse oluşturulur. */
  function sectionOf(layer, cfg, create) {
    const kind = kindOf2(layer);
    if (!kind) return null;
    const sec = KINDS[kind].section;
    /* Logo BİRLEŞTİRİLMİYOR: çizici katmanın logosu varsa yalnız onu,
       yoksa genel logoyu kullanıyor (layers.js `l.settings.logo || cfg.logo`).
       Katmana kısmi bir `{ x }` yazmak logonun kaynağını kaybettirirdi. */
    if (kind === 'logo') {
      const own = layer.settings && layer.settings.logo;
      if (own) return own;
      if (!cfg.logo) { if (!create) return {}; cfg.logo = {}; }
      return cfg.logo;
    }
    if (!layer.settings) { if (!create) return Object.assign({}, cfg && cfg[sec]); layer.settings = {}; }
    if (!layer.settings[sec]) { if (!create) return Object.assign({}, cfg && cfg[sec]); layer.settings[sec] = {}; }
    return create ? layer.settings[sec] : Object.assign({}, cfg && cfg[sec], layer.settings[sec]);
  }

  // Öğeyi normalize (dx, dy) kadar taşır; değişen bölümü döndürür
  function moveBy(layer, cfg, dx, dy) {
    const kind = kindOf2(layer);
    if (!kind) return null;
    // Sanal alanlı türler (şekil) kendi bölümlerini doğrudan değiştirir
    if (KINDS[kind].custom) {
      const sec = sectionOf(layer, cfg, true);
      KINDS[kind].move(sec, dx, dy);
      return sec;
    }
    // Katman ayarı genel ayarın üstüne biniyor: okunan değer birleşik hâl
    const merged = sectionOf(layer, cfg, false);
    const target = sectionOf(layer, cfg, true);
    const tmp = Object.assign({}, merged);
    KINDS[kind].move(tmp, dx, dy);
    KINDS[kind].fields.forEach((f) => { if (tmp[f.key] !== merged[f.key]) target[f.key] = tmp[f.key]; });
    return target;
  }

  // Sayısal alanın değeri (birleşik) ve yazılması
  function getField(layer, cfg, key) {
    const kind = kindOf2(layer);
    const f = kind && KINDS[kind].fields.find((x) => x.key === key);
    if (!f) return null;
    const sec = sectionOf(layer, cfg, false);
    if (KINDS[kind].custom) return KINDS[kind].get(sec, key);
    return num(sec[key], defaultOf(kind, f, sec));
  }

  /* Alanın etkin varsayılanı. Barlarda taban çizgisi ve yükseklik konuma
     (center / full) bağlı; bars.js ile aynı değerler, böylece editörün
     gösterdiği sayı çizicinin gerçekten kullandığıyla aynı olur. */
  function defaultOf(kind, f, sec) {
    if (kind === 'bars') {
      const center = sec && sec.position === 'center';
      if (f.key === 'baseline') return center ? 0.5 : 1;
      if (f.key === 'barHeight') return center ? 0.46 : sec && sec.position === 'full' ? 0.95 : 0.92;
    }
    return f.def;
  }
  function setField(layer, cfg, key, value) {
    const kind = kindOf2(layer);
    const f = kind && KINDS[kind].fields.find((x) => x.key === key);
    if (!f) return false;
    const v = Number(value);
    if (!Number.isFinite(v)) return false;
    if (KINDS[kind].custom) { KINDS[kind].set(sectionOf(layer, cfg, true), key, round(clamp(v, f.min, f.max))); return true; }
    sectionOf(layer, cfg, true)[key] = round(clamp(v, f.min, f.max));
    return true;
  }

  /* BOYUTLANDIRMA: yalnız tek ölçek ayarı olan öğeler (logo `scale`, dış
     kaynaklar `size`). Kutunun merkezi (x, y) ve ölçek birlikte değişir; sol
     üst köşe sabit kalır (sağ alt köşeden tutulup çekilir). `startBox` ve
     `startVals` sürükleme başındaki kutu ve alan değerleri, `k` ölçek
     çarpanı: toplam çarpan her harekette başlangıçtan uygulanır (birikme
     hatası yok). Döndürdüğü gerçek çarpan sınırlara kırpılmış olandır. */
  // Döndürme tutamacı yalnız kendi döndürme işlevi olan türlerde (şekil)
  function canRotate(layer) {
    const kind = kindOf2(layer);
    return !!(kind && typeof KINDS[kind].rotateItems === 'function');
  }
  function rotateBy(layer, cfg, startBox, startVals, deg, aspect) {
    const kind = kindOf2(layer);
    if (!kind || typeof KINDS[kind].rotateItems !== 'function' || !startBox || !Number.isFinite(deg)) return null;
    return KINDS[kind].rotateItems(sectionOf(layer, cfg, true), startBox, startVals, deg, aspect);
  }
  function canResize(layer) {
    const kind = kindOf2(layer);
    return !!(kind && KINDS[kind].resize);
  }

  function resizeBy(layer, cfg, startBox, startVals, k) {
    const kind = kindOf2(layer);
    const key = kind && KINDS[kind].resize;
    if (!key || !startBox || !(k > 0) || !Number.isFinite(k)) return null;
    if (KINDS[kind].resizeItems) return KINDS[kind].resizeItems(sectionOf(layer, cfg, true), startBox, startVals, k);
    const f = KINDS[kind].fields.find((x) => x.key === key);
    const fx = KINDS[kind].fields.find((x) => x.key === 'x');
    const fy = KINDS[kind].fields.find((x) => x.key === 'y');
    const s0 = num(startVals && startVals[key], f.def);
    const s1 = round(clamp(s0 * k, f.min, f.max));
    const real = s0 > 0 ? s1 / s0 : 1;
    const sec = sectionOf(layer, cfg, true);
    sec[key] = s1;
    sec.x = round(clamp(startBox.x + (startBox.w * real) / 2, fx.min, fx.max));
    sec.y = round(clamp(startBox.y + (startBox.h * real) / 2, fy.min, fy.max));
    return real;
  }

  function fallbackBox(layer, cfg, aspect) {
    const kind = kindOf2(layer);
    if (!kind) return null;
    return KINDS[kind].fallbackBox(sectionOf(layer, cfg, false), aspect);
  }

  /* ÇERÇEVE DIŞI (düzen editörü). Kaynak ve web katmanı bilerek kısmen dışarı taşabiliyor
     (alan -0,5…1,5), ama tamamen dışarı çıkan öğe ne görülüyor ne tutulabiliyordu.
     visibleFraction: kutunun çerçeve içindeki alan oranı (0–1).
     reachClamp: kutuyu, her eksende en az `minW` / `minH` kadarı çerçevede kalacak
     biçimde iter (kutu bundan küçükse kutunun tamamı). Konum alanının kendi sınırı
     ayrıca setField / moveBy'da. */
  function visibleFraction(box) {
    if (!box || !(box.w > 0) || !(box.h > 0)) return 0;
    const ix = Math.max(0, Math.min(1, box.x + box.w) - Math.max(0, box.x));
    const iy = Math.max(0, Math.min(1, box.y + box.h) - Math.max(0, box.y));
    return (ix * iy) / (box.w * box.h);
  }
  function reachClamp(box, minW, minH) {
    if (!box) return box;
    const mw = Math.min(box.w, Math.max(0, minW || 0));
    const mh = Math.min(box.h, Math.max(0, minH || 0));
    return {
      x: clamp(box.x, mw - box.w, 1 - mw),
      y: clamp(box.y, mh - box.h, 1 - mh),
      w: box.w,
      h: box.h,
    };
  }
  // Kutuyu sığıyorsa tamamen çerçeveye alır, sığmıyorsa ortalar ("Çerçeveye Getir")
  function intoFrame(box) {
    if (!box) return box;
    const fit = (p, s) => (s >= 1 ? (1 - s) / 2 : clamp(p, 0, 1 - s));
    return { x: fit(box.x, box.w), y: fit(box.y, box.h), w: box.w, h: box.h };
  }

  /* HİZALAMA VE DAĞITMA (düzen editörü). Kutular { id, x, y, w, h }; dönen: id → { dx, dy }.
     Tek kutu çerçeveye, birden çok kutu seçimin sınır kutusuna hizalanır. Dağıtmada uçtaki
     iki kutu yerinde kalır, aradakilerin boşlukları eşitlenir (en az üç kutu). Kayma öğenin
     kendi konum alanına moveBy ile yazılır; alanın sınırı orada uygulanır. */
  function boundsOf(boxes) {
    const list = (boxes || []).filter((b) => b && b.w > 0 && b.h > 0);
    if (!list.length) return null;
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
    for (const b of list) {
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  const ALIGN_MODES = ['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'];
  function alignDeltas(boxes, mode) {
    const out = {};
    const list = (boxes || []).filter((b) => b && b.id != null && b.w > 0 && b.h > 0);
    if (!list.length || ALIGN_MODES.indexOf(mode) < 0) return out;
    const ref = list.length === 1 ? { x: 0, y: 0, w: 1, h: 1 } : boundsOf(list);
    for (const b of list) {
      let dx = 0;
      let dy = 0;
      if (mode === 'left') dx = ref.x - b.x;
      else if (mode === 'hcenter') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
      else if (mode === 'right') dx = ref.x + ref.w - (b.x + b.w);
      else if (mode === 'top') dy = ref.y - b.y;
      else if (mode === 'vcenter') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
      else dy = ref.y + ref.h - (b.y + b.h);
      out[b.id] = { dx: round(dx) || 0, dy: round(dy) || 0 };
    }
    return out;
  }
  function distributeDeltas(boxes, axis) {
    const out = {};
    const list = (boxes || []).filter((b) => b && b.id != null && b.w > 0 && b.h > 0);
    if (list.length < 3) return out;
    const p = axis === 'y' ? 'y' : 'x';
    const s = axis === 'y' ? 'h' : 'w';
    const sorted = list.slice().sort((a, b) => (a[p] + a[s] / 2) - (b[p] + b[s] / 2));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const total = sorted.reduce((sum, b) => sum + b[s], 0);
    const gap = ((last[p] + last[s]) - first[p] - total) / (sorted.length - 1);
    let at = first[p];
    for (const b of sorted) {
      const d = round(at - b[p]) || 0;
      out[b.id] = p === 'y' ? { dx: 0, dy: d } : { dx: d, dy: 0 };
      at += b[s] + gap;
    }
    return out;
  }

  // Normalize kutu (piksel dikdörtgenden)
  function normBox(px, py, pw, ph, W, H) {
    if (!(W > 0) || !(H > 0) || !(pw > 0) || !(ph > 0)) return null;
    return { x: px / W, y: py / H, w: pw / W, h: ph / H };
  }

  /* DÜZEN DOSYASI (#538). Sahnedeki yerleştirilebilir öğeler sırayla:
     katman özellikleri ve öğenin kendi ayar bölümü (birleşik hâl, dosya
     kendi başına yetsin). KULLANICI İÇERİĞİ TAŞINMAZ: logo görseli ve
     kitaplık kimliği, elle girilen parça bilgisi, şarkı sözü gövdesi —
     dosya başka bir kurulumda açılacak ve oradaki logo kullanılacak. */
  const LAYOUT_TYPE = 'sv-layout';
  const LAYOUT_VERSION = 1;
  const LAYER_KEYS = ['name', 'blend', 'opacity', 'enabled', 'group'];
  const STRIP = {
    logo: ['source', 'src', 'libraryId', 'kind'],
    nowplaying: ['manual'],
    text: ['lyricsSource', 'lyricsName', 'nowPlaying'],
    bars: [],
    // Kaynağın kendisi taşınmaz: düzen dosyası başka bir kurulumda açılır
    input: ['sender', 'app'],
    web: ['url', 'css'],
    shape: [],
  };
  const MAX_ELEMENTS = 32;
  // Nesne değişmezinde `__proto__: 1` anahtar değil prototip atar: küme şart
  const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  // Düz veri kopyası: işlev, döngü ve tehlikeli anahtar yok; derinlik sınırlı
  function plain(v, depth) {
    if (v === null || typeof v === 'number' || typeof v === 'boolean') return Number.isNaN(v) ? null : v;
    if (typeof v === 'string') return v.length > 4000 ? v.slice(0, 4000) : v;
    if (depth > 5) return undefined;
    if (Array.isArray(v)) return v.slice(0, 256).map((x) => plain(x, depth + 1)).filter((x) => x !== undefined);
    if (typeof v === 'object') {
      const out = {};
      Object.keys(v).forEach((k) => {
        if (BAD_KEYS.has(k)) return;
        const c = plain(v[k], depth + 1);
        if (c !== undefined) out[k] = c;
      });
      return out;
    }
    return undefined;
  }

  function cleanParams(kind, params) {
    const out = plain(params || {}, 0) || {};
    (STRIP[kind] || []).forEach((k) => { delete out[k]; });
    // Katmansız kipte açılış ayarı bölümde duruyor; dosyada öğenin kendi alanı
    delete out.reveal;
    return out;
  }

  // Dışa aktarım: `layers` etkin katman listesi (katmansız kipte sentezlenen)
  function exportLayout(layers, cfg, meta) {
    const elements = [];
    (layers || []).forEach((l) => {
      const kind = kindOf2(l);
      if (!kind || elements.length >= MAX_ELEMENTS) return;
      const layer = {};
      LAYER_KEYS.forEach((k) => { if (l[k] !== undefined) layer[k] = plain(l[k], 0); });
      const el = { kind, layer, params: cleanParams(kind, sectionOf(l, cfg, false)) };
      // Açılış animasyonu görünüşün parçası (#537); yoksa 'none' (içe aktarım temizlesin)
      const R = reveal();
      if (R) {
        const spec = R.specOf(l);
        el.reveal = spec ? R.normalize(spec) : { type: 'none' };
      }
      elements.push(el);
    });
    return Object.assign({ type: LAYOUT_TYPE, version: LAYOUT_VERSION }, meta && meta.aspect ? { aspect: String(meta.aspect) } : {}, { elements });
  }

  /* İçe aktarım. Her öğe aynı türdeki sıradaki mevcut katmanı günceller;
     yoksa `make(spec)` ile yeni katman eklenir. Sahnedeki diğer öğelere
     dokunulmaz. Katman yığını açık olmalı (çağıran açar). */
  function importLayout(cfg, data, make) {
    if (!data || data.type !== LAYOUT_TYPE) return { ok: false, error: 'not a layout file' };
    if (data.version !== LAYOUT_VERSION) return { ok: false, error: 'unsupported layout version ' + data.version };
    if (!Array.isArray(data.elements) || !data.elements.length) return { ok: false, error: 'no elements' };
    if (!Array.isArray(cfg.layers)) cfg.layers = [];
    const used = new Set();
    let updated = 0;
    let added = 0;
    let skipped = 0;
    data.elements.slice(0, MAX_ELEMENTS).forEach((el) => {
      const kind = el && el.kind;
      if (!kind || !Object.prototype.hasOwnProperty.call(KINDS, kind)) { skipped++; return; }
      const params = cleanParams(kind, el.params);
      const props = {};
      LAYER_KEYS.forEach((k) => { if (el.layer && el.layer[k] !== undefined) props[k] = plain(el.layer[k], 0); });
      let target = cfg.layers.find((l) => l && !used.has(l) && kindOf2(l) === kind);
      if (!target) {
        // Kaynağı olmayan bir giriş ya da web katmanı eklemek boş bir kutu olurdu
        if (typeof make !== 'function' || kind === 'input' || kind === 'web') { skipped++; return; }
        const spec = kind === 'bars' ? { kind: 'visualizer', type: 'bars' }
          : kind === 'text' ? { kind: 'visualizer', type: 'text' }
          : kind === 'nowplaying' ? { kind: 'nowplaying', type: 'nowplaying' }
          : kind === 'shape' ? { kind: 'visualizer', type: 'shape' }
          : { kind: 'logo' };
        target = make(Object.assign(spec, { settings: {} }));
        if (!target) { skipped++; return; }
        cfg.layers.push(target);
        added++;
      } else {
        updated++;
      }
      used.add(target);
      Object.keys(props).forEach((k) => { target[k] = props[k]; });
      // Eski dosyada alan yok: hedefinki kalır
      const R = reveal();
      if (R && el.reveal && typeof el.reveal === 'object') {
        const spec = R.normalize(plain(el.reveal, 0));
        if (R.active(spec)) target.reveal = spec; else delete target.reveal;
      }
      if (kind === 'logo') {
        // Logo görseli yerinde kalır: konum ve görünüş onun nesnesine
        const own = target.settings && target.settings.logo;
        Object.assign(own || (cfg.logo || (cfg.logo = {})), params);
      } else {
        const sec = KINDS[kind].section;
        target.settings = target.settings || {};
        target.settings[sec] = Object.assign({}, target.settings[sec] || {}, params);
      }
    });
    return { ok: true, updated, added, skipped };
  }

  /* YAZI BİÇEMLERİ (#536). Ölçülü yayın görünümü: yazı tipi, kalınlık,
     kontur, gölge ve (kartta) büyük harf. RENGE DOKUNULMAZ — renk
     kullanıcının paletinden ya da kendi seçiminden gelir. Metin katmanı ve
     çalan parça kartı aynı biçemi kendi anahtarlarıyla alır. */
  const SYS = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  const CONDENSED = 'Bahnschrift, "Arial Narrow", "Roboto Condensed", system-ui, sans-serif';
  const STYLES = {
    clean: { name: 'Sade', text: { font: SYS, weight: 600, outline: 0, shadow: 0.3 }, nowplaying: { font: SYS, weight: 600, outline: 0, shadow: 0.35, uppercase: false, style: 'modern' } },
    lower: { name: 'Alt Bant', text: { font: CONDENSED, weight: 700, outline: 0, shadow: 0.2 }, nowplaying: { font: CONDENSED, weight: 700, outline: 0, shadow: 0.2, uppercase: true, style: 'modern' } },
    label: { name: 'Etiket', text: { font: SYS, weight: 800, outline: 0, shadow: 0 }, nowplaying: { font: SYS, weight: 800, outline: 0, shadow: 0, uppercase: false, style: 'modern' } },
    bold: { name: 'Kalın Ekran', text: { font: SYS, weight: 900, outline: 0.18, shadow: 0.45 }, nowplaying: { font: SYS, weight: 900, outline: 0.18, shadow: 0.45, uppercase: true, style: 'modern' } },
    thin: { name: 'İnce', text: { font: SYS, weight: 400, outline: 0, shadow: 0 }, nowplaying: { font: SYS, weight: 400, outline: 0, shadow: 0, uppercase: false, style: 'modern' } },
  };

  function applyStyle(layer, cfg, id) {
    const kind = kindOf2(layer);
    const st = STYLES[id];
    if (!st || !st[kind]) return false;
    Object.assign(sectionOf(layer, cfg, true), st[kind]);
    return true;
  }

  // Öğenin şu anki biçemi (hiçbiri tutmuyorsa null: kullanıcı değiştirmiş)
  function styleIdOf(layer, cfg) {
    const kind = kindOf2(layer);
    if (kind !== 'text' && kind !== 'nowplaying') return null;
    const cur = sectionOf(layer, cfg, false);
    const hit = Object.keys(STYLES).find((id) => {
      const want = STYLES[id][kind];
      return Object.keys(want).every((k) => cur[k] === want[k]);
    });
    return hit || null;
  }

  /* METİN KAYNAĞI (#536): sabit yazı ya da çalan parçanın başlığı,
     sanatçısı veya ikisi. Elle girilen parça bilgisi (nowPlaying) yedek
     olarak kalır: sistemden parça gelmezse o çizilir. */
  const TEXT_SOURCES = [
    ['static', '', 'Sabit Yazı'],
    ['now', 'title', 'Çalan Parça — Başlık'],
    ['now', 'artist', 'Çalan Parça — Sanatçı'],
    ['now', 'both', 'Çalan Parça — Başlık ve Sanatçı'],
  ];
  function textSourceOf(layer, cfg) {
    const s = sectionOf(layer, cfg, false);
    const src = s.source || 'static';
    if (src !== 'now') return src === 'static' ? 'static' : src;
    return 'now:' + (s.field || 'both');
  }
  function setTextSource(layer, cfg, value) {
    if (kindOf2(layer) !== 'text') return false;
    const [src, field] = String(value).split(':');
    const s = sectionOf(layer, cfg, true);
    if (src === 'static') { s.source = 'static'; return true; }
    if (src === 'now' && ['title', 'artist', 'both'].indexOf(field) >= 0) {
      s.source = 'now';
      s.field = field;
      if (!s.nowSource) s.nowSource = 'system';
      return true;
    }
    return false;
  }

  /* ŞEKİL BİRİMLERİ (#1177, düzen editöründe şekil başına tutamaç). Bir şekil katmanı
     düzen editöründe tek kutu değil, birim başına bir kutu olarak açılır: grupsuz her şekil
     bir birim, aynı gruptaki şekiller tek birim (denetçideki gibi birlikte taşınır). Birimin
     vekil katmanı `settings.shape.items` alanında GERÇEK şekil nesnelerine başvurur; mevcut
     taşıma/ölçekleme (shiftShapes, scaleShapes) onları yerinde değiştirir. */
  function shapeUnits(layer) {
    const items = layer && layer.settings && layer.settings.shape && Array.isArray(layer.settings.shape.items) ? layer.settings.shape.items : [];
    const out = [];
    const byGroup = new Map();
    items.forEach((it, i) => {
      if (!it || typeof it !== 'object') return;
      const g = typeof it.group === 'string' && it.group ? it.group : '';
      if (g && byGroup.has(g)) { byGroup.get(g).items.push(it); return; }
      const id = typeof it.id === 'string' && it.id ? it.id : String(i);
      const u = { key: g ? 'g:' + g : 's:' + id, group: g, index: i, items: [it] };
      if (g) byGroup.set(g, u);
      out.push(u);
    });
    return out;
  }
  /* Birimin vekil katmanı: düzen editörünün bütün yolları (kutu, taşıma, ölçekleme, alanlar)
     bunun üstünde çalışır. `id` editörün öğe kimliği (katman kimliğiyle çakışmaz). */
  function shapeProxy(layer, unit, id) {
    return { id, kind: 'visualizer', type: 'shape', name: layer && layer.name, settings: { shape: { items: unit.items } } };
  }

  const api = {
    SAFE, PLATFORM_ZONES, platformZones, KINDS, canResize, resizeBy, canRotate, rotateBy, frameGuides, elementGuides, mergeGuides, snapBox,
    kindOf: kindOf2, sectionOf, moveBy, getField, setField, fallbackBox, normBox, visibleFraction, reachClamp, intoFrame,
    boundsOf, ALIGN_MODES, alignDeltas, distributeDeltas,
    LAYOUT_TYPE, LAYOUT_VERSION, exportLayout, importLayout,
    STYLES, applyStyle, styleIdOf, TEXT_SOURCES, textSourceOf, setTextSource,
    revealOf, revealHolder,
    shapeUnits, shapeProxy,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVLayout = api;
})();
