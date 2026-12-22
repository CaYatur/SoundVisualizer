/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sahne Üretici — yazdığınız ruh halinden bir sahne kurar.

   Tamamen ÇEVRİMDIŞI çalışır: hiçbir servise bağlanmaz, hesap veya anahtar
   istemez. Metin, ağırlıklı bir anahtar kelime sözlüğünden dört eksene
   çevrilir (enerji, sıcaklık, karanlık, organiklik); sahne bu eksenlerden
   tohumlanmış deterministik bir üreticiyle kurulur. Aynı metin + aynı tohum
   her zaman aynı sahneyi verir, böylece beğendiğinizi geri getirebilirsiniz.

   Türkçe ve İngilizce anahtar kelimeler birlikte tanınır. */
(function () {
  const P = () => window.SVPanel;

  let prompt = '';
  let seed = 1;
  let lastResult = null;
  // Sahneyi değiştirme (#447): ölçü ve son değişikliğin geri alma kaydı
  let mutateAmount = 0.25;
  let lastMutation = null;

  /* Katman yığını açıkken ekrandaki değer ilk canlı katmanın kopyası (layers.js
     effectivePath); genel alan eskimiş olabilir. Okuma oradan, yazma ikisine birden
     (denetim eşlemeleriyle aynı: control.js applyMappingManual). Kilitli katmana dokunulmaz:
     kullanıcı onu sabitledi. */
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const copy = (v) => (Array.isArray(v) ? v.slice() : v);
  function effOf(cfg, path) {
    const L = window.SVLayers;
    return L && L.effectivePath ? L.effectivePath(cfg, path) : path;
  }
  function lockedAt(cfg, eff) {
    const k = String(eff).split('.');
    return k[0] === 'layers' && !!(cfg.layers && cfg.layers[Number(k[1])] && cfg.layers[Number(k[1])].locked);
  }
  function mutateScene() {
    const M = window.SVSceneMutate;
    if (!M || !window.SVSchema) return;
    const cfg = P().cfg();
    const read = (p) => { const e = effOf(cfg, p); return lockedAt(cfg, e) ? undefined : getPath(cfg, e); };
    const r = M.mutate(cfg, mutateAmount, (Math.random() * 1e9) | 0, window.SVSchema, read);
    if (!r.changes.length) { P().toast('Değiştirilecek bir ayar bulunamadı.', 'warn'); return; }
    // Geri alma: yazılan her yolun (genel ve katman) kendi önceki değeri
    const undo = [];
    for (const c of r.changes) {
      const eff = effOf(cfg, c.path);
      for (const p of eff !== c.path ? [c.path, eff] : [c.path]) {
        undo.push({ path: p, value: copy(getPath(cfg, p)) });
        P().set(p, copy(c.to));
      }
    }
    lastMutation = undo;
    P().push(true);
    P().rerender();
  }
  function undoMutation() {
    if (!lastMutation) return;
    for (const u of lastMutation) P().set(u.path, copy(u.value));
    lastMutation = null;
    P().push(true);
    P().rerender();
  }

  /* İKİ SAHNE ARASI (#448). Görünüm sahne yükleyicisinden geçer (applyScene, data): karartma,
     şeffaf arkaplan ve çıkış ayarları korunur. Sürüklerken karede en çok bir kez uygulanır. */
  const morph = { a: '', b: '', p: 0, raf: 0 };
  // Sahnede olmayan alanlar varsayılandan: eksik alan ortada değil baştan aynı olsun
  function sceneFull(id) {
    const sc = P().scenes().find((s) => s.id === id);
    if (!sc || !sc.data) return null;
    const out = {}, def = window.SV.DEFAULT_CONFIG;
    for (const k of window.SVSchema.SCENE_KEYS) {
      const d = sc.data[k];
      const v = d === undefined ? def[k] : d && typeof d === 'object' && !Array.isArray(d) ? window.SV.deepMerge(window.SV.clone(def[k] || {}), window.SV.clone(d)) : d;
      if (v !== undefined) out[k] = window.SV.clone(v);
    }
    return out;
  }
  let morphPair = null; // sürükleme boyunca iki uç
  function morphApply(dragging) {
    morph.raf = 0;
    if (!morphPair) morphPair = [sceneFull(morph.a), sceneFull(morph.b)];
    const [a, b] = morphPair;
    if (!a || !b) { morphPair = null; return; }
    if (!dragging && (morph.p === 0 || morph.p === 1)) P().applyScene(morph.p ? morph.b : morph.a, { noRender: true });
    else P().applyScene(null, { data: window.SVSceneMorph.morph(a, b, morph.p, window.SVSchema), noRender: true, dragging });
    if (!dragging) morphPair = null;
  }
  function morphSection() {
    const el = P().el;
    const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    const list = P().scenes().filter((s) => s && s.id && s.data);
    const kids = [el('div', { class: 'studio-note dim-hint', text: list.length < 2 ? 'Bunun için en az iki kayıtlı sahne gerekir.' : 'Sayılar ve renkler iki sahne arasında akar; mod türü gibi ayarlar tam ortada değişir.' })];
    if (list.length >= 2) {
      if (!list.some((s) => s.id === morph.a)) morph.a = list[0].id;
      if (!list.some((s) => s.id === morph.b) || morph.b === morph.a) morph.b = list.find((s) => s.id !== morph.a).id;
      const pick = (label, key) => {
        const sel = el('select', { class: 'p-in', 'aria-label': T(label), onchange: (e) => { morph[key] = e.target.value; morph.p = 0; morphPair = null; P().rerender(); } },
          list.map((s) => el('option', { value: s.id, 'data-no-i18n': '', text: s.name || s.id })));
        sel.value = morph[key];
        return el('div', { class: 'ctrl' }, [el('label', { class: 'lbl', text: label }), sel]);
      };
      const val = el('span', { class: 'val', text: Math.round(morph.p * 100) + '%' });
      const bar = el('input', {
        type: 'range', min: 0, max: 1, step: 0.005, value: morph.p, 'aria-label': T('Sahneler Arası Konum'),
        oninput: (e) => {
          morph.p = parseFloat(e.target.value);
          val.textContent = Math.round(morph.p * 100) + '%';
          if (!morph.raf) morph.raf = requestAnimationFrame(() => morphApply(true));
        },
        onchange: () => { if (morph.raf) cancelAnimationFrame(morph.raf); morphApply(false); },
      });
      kids.push(pick('Birinci Sahne', 'a'), pick('İkinci Sahne', 'b'),
        el('div', { class: 'ctrl' }, [el('div', { class: 'row' }, [el('label', { class: 'lbl', text: 'Sahneler Arası Konum' }), val]), bar]));
    }
    return window.SVScenePanels.foldable('İki Sahne Arası', () => kids);
  }

  // Anahtar kelime -> eksen ağırlıkları. Eksenler -1..1 arası birikir.
  // [enerji, sıcaklık, karanlık, organiklik]
  const LEXICON = [
    [['enerjik', 'hızlı', 'sert', 'agresif', 'parti', 'rave', 'techno', 'drum', 'bass', 'metal', 'rock', 'dans', 'coşku', 'patlama',
      'energetic', 'fast', 'hard', 'aggressive', 'party', 'punch', 'intense', 'wild', 'hype'], [0.9, 0.2, 0, -0.2]],
    [['sakin', 'yavaş', 'huzurlu', 'ambient', 'lofi', 'lo-fi', 'chill', 'dingin', 'yumuşak', 'rüya', 'uyku', 'meditasyon',
      'calm', 'slow', 'peaceful', 'dreamy', 'soft', 'gentle', 'sleep', 'meditation', 'relax'], [-0.85, 0, 0.15, 0.5]],
    [['sıcak', 'gün batımı', 'günbatımı', 'ateş', 'lav', 'turuncu', 'kırmızı', 'sonbahar', 'çöl', 'altın',
      'warm', 'sunset', 'fire', 'lava', 'orange', 'red', 'autumn', 'desert', 'golden', 'amber'], [0.15, 0.95, -0.1, 0.15]],
    [['soğuk', 'buz', 'kış', 'mavi', 'okyanus', 'deniz', 'kar', 'kuzey', 'kutup',
      'cold', 'ice', 'winter', 'blue', 'ocean', 'sea', 'snow', 'arctic', 'frost'], [-0.1, -0.95, 0.1, 0.25]],
    [['karanlık', 'gece', 'gotik', 'uzay', 'derin', 'gizem', 'korku', 'siyah',
      'dark', 'night', 'noir', 'space', 'deep', 'mystery', 'horror', 'black', 'shadow'], [0.05, -0.2, 0.95, 0]],
    [['parlak', 'neon', 'ışık', 'gündüz', 'renkli', 'canlı', 'gökkuşağı',
      'bright', 'neon', 'light', 'glow', 'colorful', 'vivid', 'rainbow', 'day'], [0.35, 0.1, -0.85, -0.15]],
    [['doğa', 'orman', 'su', 'sıvı', 'akışkan', 'bulut', 'duman', 'organik', 'yosun', 'bitki',
      'nature', 'forest', 'water', 'liquid', 'fluid', 'cloud', 'smoke', 'organic', 'plant'], [-0.2, 0, 0, 0.95]],
    [['geometrik', 'retro', 'ızgara', 'dijital', 'siber', 'teknoloji', 'matrix', 'sentetik', 'makine', 'robot',
      'geometric', 'retro', 'grid', 'digital', 'cyber', 'tech', 'synthwave', 'machine', 'robot', 'circuit'], [0.3, 0, 0.2, -0.95]],
    [['minimal', 'sade', 'temiz', 'basit', 'boş', 'clean', 'simple', 'minimalist', 'empty'], [-0.3, 0, 0, 0]],
    [['yoğun', 'karmaşık', 'dolu', 'kaotik', 'complex', 'busy', 'dense', 'chaotic', 'maximal'], [0.5, 0, 0, 0]],
  ];

  // Eksenlere göre aday havuzları. Her aday: [tür, ağırlık fonksiyonu]
  const BACKGROUNDS = [
    ['gradient', (a) => 1 + a.organic * 0.8 - a.energy * 0.2],
    ['ink', (a) => 0.7 + a.organic * 1.1 - a.energy * 0.3],
    ['nebula', (a) => 0.7 + a.organic * 0.8 + a.dark * 0.7],
    ['waves', (a) => 0.6 + a.organic * 0.7 - Math.abs(a.energy) * 0.2],
    ['aurora', (a) => 0.6 + a.organic * 0.6 + a.dark * 0.5 - a.warm * 0.3],
    ['grid', (a) => 0.5 - a.organic * 1.0 + a.energy * 0.5],
    ['hexgrid', (a) => 0.4 - a.organic * 0.9 + a.energy * 0.4],
    ['mosaic', (a) => 0.4 - a.organic * 0.7],
    ['corridor', (a) => 0.4 - a.organic * 0.6 + a.energy * 0.7],
    ['spiral', (a) => 0.35 + a.energy * 0.5],
    ['rings', (a) => 0.4 + a.energy * 0.6],
    ['network', (a) => 0.4 - a.organic * 0.7],
    ['starfield', (a) => 0.5 + a.dark * 0.9 + a.energy * 0.3],
    ['snow', (a) => 0.4 - a.warm * 0.7 - a.energy * 0.3],
    ['bokeh', (a) => 0.5 - a.energy * 0.4 + a.organic * 0.3],
    ['rain', (a) => 0.35 - a.organic * 0.6 + a.dark * 0.5],
    ['city', (a) => 0.35 + a.dark * 0.6 - a.organic * 0.4],
  ];

  const VISUALIZERS = [
    ['bars', (a) => 1 + a.energy * 0.4 - a.organic * 0.3],
    ['centerBars', (a) => 0.8 + a.energy * 0.4],
    ['blocks', (a) => 0.6 - a.organic * 0.6 + a.energy * 0.4],
    ['dots', (a) => 0.5 - a.organic * 0.5],
    ['wave', (a) => 0.8 - a.energy * 0.2 + a.organic * 0.4],
    ['ribbon', (a) => 0.6 + a.organic * 0.5],
    ['wave3d', (a) => 0.5 + a.organic * 0.3],
    ['lissajous', (a) => 0.4 - a.organic * 0.4],
    ['strings', (a) => 0.4 + a.organic * 0.5 - a.energy * 0.3],
    ['circular', (a) => 0.7],
    ['radialWave', (a) => 0.5 + a.organic * 0.3],
    ['starburst', (a) => 0.5 + a.energy * 0.5],
    ['arcs', (a) => 0.45],
    ['pinwheel', (a) => 0.4 + a.energy * 0.4],
    ['mandala', (a) => 0.45 + a.organic * 0.4 - a.energy * 0.2],
    ['kaleido', (a) => 0.45 + a.energy * 0.3],
    ['vortex', (a) => 0.4 + a.energy * 0.5],
    ['helix', (a) => 0.4 + a.organic * 0.3],
    ['tunnel', (a) => 0.4 + a.energy * 0.5 - a.organic * 0.3],
    ['orb', (a) => 0.4 + a.organic * 0.3],
    ['particles', (a) => 0.5 + a.energy * 0.7],
    ['fireworks', (a) => 0.3 + a.energy * 0.9],
    ['lightning', (a) => 0.25 + a.energy * 0.9 + a.dark * 0.4],
    ['bubbles', (a) => 0.35 + a.organic * 0.6 - a.energy * 0.3],
    ['metaball', (a) => 0.35 + a.organic * 0.7],
    ['ripplegrid', (a) => 0.35 - a.organic * 0.3],
    ['skyline', (a) => 0.3 + a.dark * 0.4 - a.organic * 0.3],
    ['spectrogram', (a) => 0.25 - a.organic * 0.3],
    ['feedback', (a) => 0.3 + a.energy * 0.4 + a.dark * 0.4],
  ];

  /* Elle ağırlık verilmemiş modlar katalogdan, grubuna göre bir varsayılanla
     havuza girer (#638). Eskiden havuz elle tutuluyordu ve yeni modların
     çoğu sahne üreticisine hiç çıkmıyordu. Kendi ayar kartı olan motorlar
     (MilkDrop, 3B geometri, Studio) rastgele seçilmiyor. */
  const MC = () => window.SVModeCatalog;
  const GROUP_WEIGHT = {
    'Üretken Sistemler': (a) => 0.3 + a.organic * 0.3,
    'Ölçüm': (a) => 0.2 - a.organic * 0.3,
    'Üretken Zeminler': (a) => 0.35 + a.organic * 0.2,
  };
  function withCatalog(list, kind) {
    const have = new Set(list.map((x) => x[0]));
    const out = list.slice();
    for (const m of (MC() ? MC()[kind === 'background' ? 'BACKGROUNDS' : 'VISUALIZERS'] : [])) {
      if (have.has(m.id) || m.cycle === false || m.engine || m.id === 'solid') continue;
      out.push([m.id, GROUP_WEIGHT[m.group] || (() => 0.3)]);
    }
    return out;
  }

  function rng(s) {
    let x = (s >>> 0) || 1;
    return () => {
      x ^= x << 13; x >>>= 0;
      x ^= x >> 17;
      x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    };
  }

  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Metni dört eksene indirger
  function analyze(text) {
    const lower = ' ' + String(text || '').toLocaleLowerCase('tr') + ' ';
    const axes = { energy: 0, warm: 0, dark: 0, organic: 0 };
    let hits = 0;
    for (const [words, w] of LEXICON) {
      for (const word of words) {
        if (lower.indexOf(word) === -1) continue;
        hits++;
        axes.energy += w[0];
        axes.warm += w[1];
        axes.dark += w[2];
        axes.organic += w[3];
        break; // aynı grup birden çok kez sayılmasın
      }
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    // Hiç eşleşme yoksa metnin kendisinden tohumlanmış nötr-rastgele eksenler
    if (!hits) {
      const r = rng(hashString(lower) ^ seed);
      return { energy: r() * 2 - 1, warm: r() * 2 - 1, dark: r() * 2 - 1, organic: r() * 2 - 1, hits: 0 };
    }
    return {
      energy: clamp(axes.energy / Math.max(1, hits * 0.7)),
      warm: clamp(axes.warm / Math.max(1, hits * 0.7)),
      dark: clamp(axes.dark / Math.max(1, hits * 0.7)),
      organic: clamp(axes.organic / Math.max(1, hits * 0.7)),
      hits,
    };
  }

  function pick(pool, axes, rand) {
    // Ağırlıklı seçim: negatif ağırlıklar sıfırlanır, kalanı tohuma göre çekilir
    const scored = pool.map(([v, f]) => [v, Math.max(0.02, f(axes))]);
    const total = scored.reduce((s, x) => s + x[1], 0);
    let r = rand() * total;
    for (const [v, w] of scored) {
      r -= w;
      if (r <= 0) return v;
    }
    return scored[scored.length - 1][0];
  }

  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const c = l - a * Math.max(-1, Math.min(Math.min(k - 3, 9 - k), 1));
      return Math.round(255 * c).toString(16).padStart(2, '0');
    };
    return '#' + f(0) + f(8) + f(4);
  }

  // Eksenlerden 5 renkli palet üretir
  function palette(axes, rand) {
    // Sıcaklık ekseni ana tonu belirler: +1 ≈ 25° (turuncu), -1 ≈ 210° (mavi)
    const baseHue = 210 - (axes.warm + 1) * 0.5 * 195 + (rand() - 0.5) * 30;
    const spread = 25 + (axes.energy + 1) * 0.5 * 90 + rand() * 25;
    const sat = 0.45 + (axes.energy + 1) * 0.5 * 0.42 + rand() * 0.1;
    const baseLight = 0.62 - (axes.dark + 1) * 0.5 * 0.32;
    const out = [];
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const h = baseHue + (f - 0.5) * spread * (axes.organic > 0 ? 1 : 1.5);
      const l = Math.max(0.1, Math.min(0.86, baseLight + (f - 0.5) * (0.22 + rand() * 0.1)));
      const s = Math.max(0.2, Math.min(1, sat + (rand() - 0.5) * 0.18));
      out.push(hsl(h, s, l));
    }
    return out;
  }

  function generate() {
    const axes = analyze(prompt);
    const rand = rng(hashString(String(prompt)) ^ (seed * 2654435761));
    const bg = pick(withCatalog(BACKGROUNDS, 'background'), axes, rand);
    const vis = pick(withCatalog(VISUALIZERS, 'visualizer'), axes, rand);
    const colors = palette(axes, rand);

    const energy01 = (axes.energy + 1) / 2;
    const scene = {
      background: {
        type: bg,
        gradient: {
          colors,
          style: axes.dark > 0.1 || energy01 > 0.6 ? 'plasma' : 'soft',
          speed: +(0.18 + energy01 * 1.0).toFixed(2),
          audioReactivity: +(0.4 + energy01 * 1.1).toFixed(2),
          brightness: +(0.75 + (1 - (axes.dark + 1) / 2) * 0.5).toFixed(2),
          audioBrightness: +(0.5 + energy01 * 1.4).toFixed(2),
          audioHue: +(energy01 * 0.6).toFixed(2),
          vignette: +(0.2 + (axes.dark + 1) / 2 * 0.4).toFixed(2),
          scale: +(0.8 + rand() * 0.7).toFixed(2),
          warp: +(0.25 + ((axes.organic + 1) / 2) * 1.0).toFixed(2),
          swirl: +(((axes.organic + 1) / 2) * 1.3).toFixed(2),
        },
      },
      visualizer: {
        type: vis,
        rainbow: rand() < 0.35 + energy01 * 0.4,
        color: colors[2],
        color2: colors[4],
        barCount: Math.round(48 + energy01 * 110),
        sensitivity: +(0.5 + energy01 * 0.9).toFixed(2),
        glow: +(0.2 + energy01 * 0.6).toFixed(2),
        gap: +(0.12 + (1 - energy01) * 0.4).toFixed(2),
        mirror: rand() < 0.3,
        position: rand() < 0.45 ? 'bottom' : 'center',
        thickness: +(0.25 + rand() * 0.5).toFixed(2),
        lineWidth: +(1.5 + energy01 * 5).toFixed(1),
      },
    };

    lastResult = { scene, axes, bg, vis };
    return lastResult;
  }

  function apply() {
    const r = lastResult || generate();
    const cfg = P().cfg();
    cfg.background = window.SV.deepMerge(cfg.background, r.scene.background);
    cfg.visualizer = window.SV.deepMerge(cfg.visualizer, r.scene.visualizer);
    P().push(true);
    P().rerender();
  }

  /* Eksenleri okunur etiketlere çevirir.
     Her parça ayrı bir düğüm olarak çizilir: çeviri sözlüğü tam metin
     eşleştirdiği için birleşik bir cümle asla çevrilemezdi. */
  function describe(axes) {
    const w = (v, lo, hi) => (v > 0.25 ? hi : v < -0.25 ? lo : 'dengeli');
    return [
      ['Enerji', w(axes.energy, 'sakin', 'yüksek')],
      ['Sıcaklık', w(axes.warm, 'soğuk', 'sıcak')],
      ['Ton', w(axes.dark, 'aydınlık', 'karanlık')],
      ['Doku', w(axes.organic, 'geometrik', 'organik')],
    ];
  }

  const EXAMPLES = ['karanlık sinematik uzay', 'enerjik neon techno', 'sakin orman sabahı'];

  function panel() {
    const el = P().el;
    const nodes = [];

    const input = el('input', {
      class: 'p-in wide', type: 'text', value: prompt,
      placeholder: 'Bir ruh hali yazın',
      oninput: (e) => { prompt = e.target.value.slice(0, 200); },
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { seed = (Math.random() * 1e9) | 0; generate(); apply(); }
    });
    nodes.push(P().row('Ruh Hali', input));
    /* Örnekler tek tıkla üretiyor; yazı çevrilmiş haliyle okunuyor, üretici iki dili de anlıyor. */
    nodes.push(el('div', { class: 'gen-examples' }, EXAMPLES.map((t) => el('button', {
      class: 'gen-example', type: 'button', text: t,
      onclick: (e) => { prompt = e.currentTarget.textContent; seed = (Math.random() * 1e9) | 0; generate(); apply(); },
    }))));

    nodes.push(
      el('div', { class: 'gen-actions' }, [
        el('button', {
          class: 'btn primary', type: 'button', icon: 'sparkles', text: 'Sahne Üret',
          onclick: () => { generate(); apply(); P().toast('Sahne kuruldu.', 'ok'); },
        }),
        el('button', {
          class: 'btn', type: 'button', icon: 'dice', text: 'Karıştır',
          title: 'Aynı ruh hali, farklı yorum',
          onclick: () => { seed = (Math.random() * 1e9) | 0; generate(); apply(); },
        }),
      ])
    );

    /* SAHNEYİ DEĞİŞTİR (#447): şu anki sahne seçilen ölçüde oynar; mod türü, ses, yazı,
       logo ve çıkış ayarları yerinde kalır. Son değişiklik tek adımda geri alınır. */
    if (window.SVSceneMutate && window.SVScenePanels && window.SVScenePanels.miniSlider) {
      nodes.push(window.SVScenePanels.miniSlider('Değiştirme Ölçüsü', () => mutateAmount, (v) => { mutateAmount = v; },
        { min: 0.05, max: 1, step: 0.05, def: 0.25, percent: true }));
      nodes.push(el('div', { class: 'gen-actions' }, [
        el('button', {
          class: 'btn', type: 'button', icon: 'dna', text: 'Sahneyi Değiştir',
          title: 'Şu anki sahnenin ayarlarını seçilen ölçüde rastgele oynatır',
          onclick: mutateScene,
        }),
        el('button', {
          class: 'btn ghost', type: 'button', icon: 'undo', text: 'Geri al',
          disabled: lastMutation ? null : true,
          onclick: undoMutation,
        }),
      ]));
      nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Arkaplan, görselleştirici, geri besleme ve 3B ayarları aralıkları içinde oynar; renklerin tonu birlikte döner. Mod türü, ses, yazı, logo ve çıkış ayarları değişmez.' }));
    }
    if (window.SVSceneMorph && window.SVScenePanels) nodes.push(morphSection());

    if (lastResult) {
      const sw = el('div', { class: 'gen-swatch' });
      sw.style.background = 'linear-gradient(90deg,' + lastResult.scene.background.gradient.colors.join(',') + ')';
      nodes.push(sw);
      const chips = el('div', { class: 'gen-chips' });
      describe(lastResult.axes).forEach(([k, v]) => {
        chips.appendChild(
          el('span', { class: 'gen-chip' }, [
            el('b', { text: k }),
            el('i', { text: v }),
          ])
        );
      });
      nodes.push(
        el('div', { class: 'studio-note' }, [
          chips,
          el('div', { class: 'gen-pair' }, [
            el('span', { class: 'dim-hint', text: 'Arkaplan' }),
            el('span', { text: MC().label('background', lastResult.bg) }),
            el('span', { class: 'dim-hint', text: 'Görselleştirici' }),
            el('span', { text: MC().label('visualizer', lastResult.vis) }),
          ]),
        ])
      );
    }

    nodes.push(
      el('div', { class: 'studio-note dim-hint', text: 'Tamamen bu bilgisayarda çalışır — hiçbir servise bağlanmaz. Yazdığınız metin enerji, sıcaklık, aydınlık ve doku eksenlerine çevrilir; sahne bu eksenlerden tohumlanmış deterministik bir üreticiyle kurulur. Beğendiğinizi sağdaki Sahneler bölümünden kaydedin.' })
    );

    return el('div', {}, nodes);
  }

  window.SVSceneGen = { panel, generate };
})();
