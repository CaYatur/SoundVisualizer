/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Otomatik VJ — ne değişecek, sırada hangisi var, neden değişmiyor.
 *
 * NEDEN AYRI BİR MODÜL
 * Bu mantık panelin içinde, çizim döngüsünün ortasında duruyordu ve
 * sınanamıyordu. Sınanamadığı için de sessizce bozuktu: varsayılan kaynak
 * "Sahneler", kayıtlı sahnesi olmayan bir kullanıcıda seçim listesi boş
 * kalıyor, seçim başarısız oluyor ve HİÇBİR ŞEY OLMUYOR — ekranda da,
 * panelde de tek kelime açıklama yok. "Otomatik VJ çalışmıyor" şikâyetinin
 * kaynağı buydu; motor baştan beri çalışıyordu, söyleyecek ağzı yoktu.
 *
 * Bu yüzden buradaki asıl işlev plan(): ya "şunu şuna değiştireceğim" der,
 * ya da DEĞİŞTİREMEME SEBEBİNİ döndürür. Arayüz o sebebi yazar.
 *
 * SEÇİM MODELİ
 * Her kaynağın isteğe bağlı bir seçim listesi var (picks). Liste boşsa
 * "hepsi" demektir; doluysa yalnızca seçilenler arasında dolaşılır. Tek bir
 * kavramla kullanıcının istediği her durum karşılanıyor: belirli sahneler,
 * birkaç görselleştirici, yalnızca kendi yaptığı paletler.
 *
 * İMLEÇLER KAYNAK BAŞINA AYRI
 * Eskiden tek bir `cursor` hem "sırada hangi öğe var" hem de "all kipinde
 * sırada hangi TÜR var" sorusunu cevaplıyordu. İkisi birbirini bozuyordu:
 * öğe seçimi imleci ilerlettiği için tür dönüşümü düzensiz atlıyordu.
 */
(function () {
  const SOURCES = ['scenes', 'visualizers', 'palettes', 'backgrounds', 'custom', 'all'];
  const KINDS = ['scenes', 'visualizers', 'palettes', 'backgrounds']; // 'all' bunları dolaşır
  const PALETTE_SOURCES = ['both', 'builtin', 'user'];
  const VIS_TARGETS = ['first', 'all'];
  const ORDERS = ['sequential', 'random'];
  const UNITS = ['bars', 'seconds'];
  /* 'custom' source: the user chooses which kinds take part.
     sequential   one kind per step, rotating like 'all'
     simultaneous every step changes all selected kinds at once */
  const CUSTOM_MODES = ['sequential', 'simultaneous'];
  const CUSTOM_DEFAULT = ['visualizers', 'backgrounds'];
  function customKindsOf(v) {
    const out = KINDS.filter((k) => arr(v).indexOf(k) >= 0); // KINDS order, unique
    return out.length ? out : CUSTOM_DEFAULT.slice();
  }

  /* Dolaşılabilecek görselleştiriciler — panelin tür seçicisinin tamamı,
     üç bilinçli dışlamayla:

       none    ekranı boşaltır; bir geçiş değil, kaybolma olurdu.
       text    görselleştirici değil, metin katmanının türü.
       custom  Studio preseti seçilmemişse hiçbir şey çizmiyor
               (shaderhost.js activePreset -> null), yani sıraya girerse
               ekran boşalabilir. Kullanıcı yine de elle seçebilir.

     Eski dolaşım listesi bunların dışında 17 türü daha atlıyordu
     (spectrogram, flowfield, galaxy, dna, milkdrop...) — panelde vardı ama
     Otomatik VJ'ye hiç uğramıyordu. Liste artık panelin seçicisiyle aynı
     kaynaktan geliyor (shared/mode-catalog.js, #638): dışlamalar orada
     `cycle: false` bayrağı. */
  const MC = (typeof window !== 'undefined' && window.SVModeCatalog) || require('./mode-catalog.js');
  const VISUALIZERS = MC.cycleIds('visualizer');
  /* Background modes that may be cycled. Same catalog flag as the
     visualizers: 'custom' (needs a Studio preset) is excluded here and
     user Studio background presets join the pool as 'preset:<id>'. */
  const BACKGROUNDS = MC.cycleIds('background');
  const PRESET_PREFIX = 'preset:';
  const isBackgroundPick = (v) => typeof v === 'string'
    && (BACKGROUNDS.indexOf(v) >= 0 || (v.indexOf(PRESET_PREFIX) === 0 && v.length > PRESET_PREFIX.length));

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const num = (v, def) => (Number.isFinite(Number(v)) ? Number(v) : def);
  const pick = (list, v, def) => (list.indexOf(v) >= 0 ? v : def);
  const arr = (v) => (Array.isArray(v) ? v : []);

  function defaults() {
    return {
      enabled: false,
      source: 'visualizers',
      unit: 'bars',
      interval: 8,
      order: 'sequential',
      bpmLock: 0,
      beatsPerBar: 4,
      picks: { scenes: [], visualizers: [], palettes: [], backgrounds: [] },
      paletteSource: 'both',
      visualizerTargets: 'all',
      customKinds: CUSTOM_DEFAULT.slice(),
      customMode: 'sequential',
    };
  }

  /* Yapılandırmayı güvenli hale getirir. Eski ayar dosyalarında picks ve
     yeni alanlar yok; eksikler varsayılana düşer, geçersiz değerler
     kırpılır. */
  function normalize(a) {
    const d = defaults();
    const s = a && typeof a === 'object' ? a : {};
    const p = s.picks && typeof s.picks === 'object' ? s.picks : {};
    return {
      enabled: s.enabled === true,
      source: pick(SOURCES, s.source, d.source),
      unit: pick(UNITS, s.unit, d.unit),
      interval: clamp(Math.round(num(s.interval, d.interval)), 1, 64),
      order: pick(ORDERS, s.order, d.order),
      bpmLock: clamp(Math.round(num(s.bpmLock, 0)), 0, 300),
      beatsPerBar: clamp(Math.round(num(s.beatsPerBar, 4)), 1, 16),
      picks: {
        scenes: arr(p.scenes).map(String),
        visualizers: arr(p.visualizers).filter((v) => VISUALIZERS.indexOf(v) >= 0),
        palettes: arr(p.palettes).map(String),
        backgrounds: arr(p.backgrounds).filter(isBackgroundPick),
      },
      paletteSource: pick(PALETTE_SOURCES, s.paletteSource, d.paletteSource),
      visualizerTargets: pick(VIS_TARGETS, s.visualizerTargets, d.visualizerTargets),
      customKinds: customKindsOf(s.customKinds),
      customMode: pick(CUSTOM_MODES, s.customMode, d.customMode),
    };
  }

  // ------------------------------------------------------------- katmanlar

  /* Metin katmanı da kind:'visualizer' taşıyor; ayırt eden alan type.
     Otomatik VJ bunu bilmiyordu ve kullanıcının METİN KATMANINI bir
     spektrum çizerine dönüştürüyordu — geri alınamayan bir veri kaybı.
     (Kodun geri kalanı bu ayrımı zaten yapıyor, bkz. layers.js:271.) */
  function isTextLayer(l) {
    // Şekil katmanı (#1177) da kullanıcının çizimi: spektruma çevrilmez
    return !!l && l.kind === 'visualizer' && (l.type === 'text' || l.type === 'shape');
  }

  /* Değiştirilebilir görselleştirici katmanları. Metin dışlanır, kapalı
     katmanlar da: kapalı bir katmanın türünü değiştirmek ekranda hiçbir şey
     yapmaz ama kullanıcının ayarını sessizce bozar. Kilitli katman da:
     kullanıcı onu sabitledi (eskiden kilitli "bars" 12 sn içinde başka
     bir türe dönüyordu). */
  function visualizerLayers(layers) {
    return arr(layers).filter((l) => l && l.kind === 'visualizer'
      && !isTextLayer(l) && l.enabled !== false && !l.locked);
  }

  /* Transparent (stream overlay) background layer. The renderer draws the
     layer's mode before it looks at the transparency flag (layers.js
     _drawEntryRaw), so switching its type would make the overlay opaque. */
  function isTransparentBackground(l) {
    if (!l || l.kind !== 'background') return false;
    const bg = l.settings && l.settings.background;
    return l.type === 'transparent' || !!(bg && bg.transparent);
  }

  /* Changeable background layers: enabled, not locked (same rule as
     visualizerLayers; a locked background stays put) and not transparent. */
  function backgroundLayers(layers) {
    return arr(layers).filter((l) => l && l.kind === 'background' && l.enabled !== false
      && !l.locked && !isTransparentBackground(l));
  }

  /* Studio presets usable as backgrounds: user-made shader presets of
     kind 'background'. Built-in shader presets are left out on purpose;
     the rotation offers the user's own work next to the stock modes. */
  function studioBackgrounds(list) {
    return arr(list).filter((p) => p && p.id != null && !p.builtin
      && p.engine === 'shader' && p.kind === 'background');
  }

  // -------------------------------------------------------------- adaylar

  /* Bir kaynağın seçilebilir öğeleri. ctx dış dünyadan gelir:
       scenes           [{ id?, name?, data }]
       builtinPalettes  [{ id?, name?, colors }]
       userPalettes     aynısı
     Dönüş: [{ id, label }] — kimlik seçim listesinde saklanan değer. */
  function catalog(kind, ctx) {
    const c = ctx || {};
    if (kind === 'scenes') {
      return arr(c.scenes).map((s, i) => ({
        id: String((s && (s.id != null ? s.id : s.name)) != null
          ? (s.id != null ? s.id : s.name) : i),
        label: (s && s.name) || ('Sahne ' + (i + 1)),
      }));
    }
    if (kind === 'visualizers') {
      return VISUALIZERS.map((v) => ({ id: v, label: v }));
    }
    if (kind === 'backgrounds') {
      const out = BACKGROUNDS.map((v) => ({ id: v, label: MC.label('background', v) }));
      studioBackgrounds(c.studioPresets).forEach((p) => {
        out.push({ id: PRESET_PREFIX + p.id, label: p.name || String(p.id), presetId: String(p.id) });
      });
      return out;
    }
    if (kind === 'palettes') {
      const mode = pick(PALETTE_SOURCES, c.paletteSource, 'both');
      const out = [];
      const add = (list, tag) => {
        arr(list).forEach((p, i) => {
          if (!p || !Array.isArray(p.colors) || !p.colors.length) return;
          const id = String(p.id != null ? p.id : (tag + ':' + (p.name || i)));
          out.push({ id, label: p.name || id, colors: p.colors, builtin: tag === 'b' });
        });
      };
      if (mode !== 'user') add(c.builtinPalettes, 'b');
      if (mode !== 'builtin') add(c.userPalettes, 'u');
      return out;
    }
    return [];
  }

  /* Seçim uygulanmış aday listesi. Seçim listesi BOŞSA hepsi geçerlidir —
     kullanıcı hiçbir şey seçmemişse "hiçbiri" değil "hepsi" kastediyor.

     Seçilenlerden hiçbiri artık mevcut değilse (silinmiş sahne, kaldırılmış
     palet) yine hepsine düşülür: aksi hâlde kullanıcı, sildiği bir sahne
     yüzünden çalışmayı duran bir Otomatik VJ'yle kalırdı ve sebebi
     görünmezdi. */
  function selected(kind, a, ctx) {
    const all = catalog(kind, ctx);
    const want = normalize(a).picks[kind] || [];
    if (!want.length) return all;
    const set = new Set(want.map(String));
    const hit = all.filter((x) => set.has(String(x.id)));
    return hit.length ? hit : all;
  }

  // ---------------------------------------------------------------- sıra

  /* Sıradaki öğenin dizini.

     Rastgele kipte AYNI öğe üst üste seçilmez. Tek öğelik listede bu
     imkânsız olduğu için orada kural uygulanmaz. Bu kozmetik değil: aynı
     görselleştiriciye ikinci kez geçmek kullanıcıya "durdu" diye görünür ve
     şikâyetin bir parçası tam olarak buydu. */
  function nextIndex(len, order, cursor, previous) {
    if (len <= 0) return -1;
    if (len === 1) return 0;
    if (order === 'random') {
      let i = Math.floor(Math.random() * len);
      if (previous != null && i === previous) i = (i + 1 + Math.floor(Math.random() * (len - 1))) % len;
      return i;
    }
    const c = Number.isFinite(cursor) ? cursor : -1;
    return (c + 1) % len;
  }

  /* Tek bir değişimde BİRDEN FAZLA farklı öğe çek.

     Sebebi somut: iki görselleştirici katmanı olan bir sahnede her ikisine
     de AYNI türü yazmak, iki görselleştiriciyi tek görselleştiricinin iki
     kopyasına çevirir — kullanıcının kurduğu katman düzeni görsel olarak
     yok olur. Her katman kendi çekimini almalı.

     Dönüş: { indices, cursor, previous } — imleç ve son değer, sıradaki
     turun kaldığı yerden devam etmesi için geri veriliyor. */
  function drawMany(len, order, cursor, previous, count) {
    const n = Math.max(1, Math.min(Math.round(count) || 1, len));
    const indices = [];
    let cur = Number.isFinite(cursor) ? cursor : -1;
    let prev = previous;
    for (let k = 0; k < n && indices.length < len; k++) {
      let i = nextIndex(len, order, cur, prev);
      // Aynı turda tekrar olmasın: sıradaki boş dizini bul
      let guard = 0;
      while (indices.indexOf(i) >= 0 && guard++ < len) i = (i + 1) % len;
      if (indices.indexOf(i) >= 0) break;
      indices.push(i);
      cur = i;
      prev = i;
    }
    return { indices, cursor: cur, previous: prev };
  }

  /* 'all' kipinde sıradaki TÜR. Boş türler atlanır: kayıtlı sahnesi olmayan
     bir kullanıcıda "Hepsi" seçiliyken her üç turdan biri boşa gitmemeli.

     "Hepsi" HİÇBİR ZAMAN boş kalamaz, çünkü görselleştirici listesi statik ve
     dış dünyaya bağlı değil — sahnesi ve paleti olmayan bir kullanıcıda bile
     en az bir tür döner. Bu bir varsayım değil, listeden gelen bir güvence;
     yine de görselleştiricilere düşülüyor ki sınanamayan bir hata dalı
     yaratılmasın. */
  function nextKind(a, ctx, kindCursor, kinds) {
    const from = kinds || KINDS;
    const usable = from.filter((k) => selected(k, a, ctx).length > 0);
    const pool = usable.length ? usable : (kinds ? [] : ['visualizers']);
    if (!pool.length) return null;
    const c = Number.isFinite(kindCursor) ? kindCursor : -1;
    return pool[(c + 1) % pool.length];
  }

  // ---------------------------------------------------------------- plan

  /* Bir sonraki değişimin planı — ya da neden yapılamadığı.

     state: { cursors: {scenes,visualizers,palettes,all}, last: {kind:index} }
     Dönüş:
       { ok: true, kind, index, item, state }
       { ok: false, code, kind }   code: 'DISABLED' | 'EMPTY' | 'NO_SOURCE'
     Sebep kodu arayüze gider; sessiz başarısızlık kalmaz. */
  function plan(a, ctx, state, count) {
    const cfg = normalize(a);
    const st = state && typeof state === 'object' ? state : {};
    const cursors = Object.assign({ scenes: -1, visualizers: -1, palettes: -1, backgrounds: -1, all: -1, custom: -1 }, st.cursors);
    const last = Object.assign({}, st.last);

    let kind = cfg.source;
    if (kind === 'all') {
      kind = nextKind(cfg, ctx, cursors.all);
      cursors.all = (Number.isFinite(cursors.all) ? cursors.all : -1) + 1;
    } else if (kind === 'custom') {
      if (cfg.customMode === 'simultaneous') return planAll(cfg, ctx, cursors, last, count);
      kind = nextKind(cfg, ctx, cursors.custom, cfg.customKinds);
      if (!kind) return { ok: false, code: 'EMPTY', kind: 'custom' };
      cursors.custom = (Number.isFinite(cursors.custom) ? cursors.custom : -1) + 1;
    }

    const list = selected(kind, cfg, ctx);
    if (!list.length) return { ok: false, code: 'EMPTY', kind };

    const want = kind === 'visualizers' ? Math.max(1, Math.round(count) || 1) : 1;
    // Backgrounds: one look per switch; several layers would just stack copies
    const draw = drawMany(list.length, cfg.order, cursors[kind], last[kind], want);
    if (!draw.indices.length) return { ok: false, code: 'EMPTY', kind };
    cursors[kind] = draw.cursor;
    last[kind] = draw.previous;

    const items = draw.indices.map((i) => list[i]);
    return {
      ok: true, kind,
      index: draw.indices[0], item: items[0], items,
      state: { cursors, last },
    };
  }

  /* custom + simultaneous: one draw per selected, non-empty kind, in KINDS
     order (scenes first, so a scene load does not wipe the other changes).
     Returns { ok, kind:'custom', steps:[{kind,item,items}], state }. */
  function planAll(cfg, ctx, cursors, last, count) {
    const steps = [];
    for (const k of cfg.customKinds) {
      const list = selected(k, cfg, ctx);
      if (!list.length) continue;
      const want = k === 'visualizers' ? Math.max(1, Math.round(count) || 1) : 1;
      const draw = drawMany(list.length, cfg.order, cursors[k], last[k], want);
      if (!draw.indices.length) continue;
      cursors[k] = draw.cursor;
      last[k] = draw.previous;
      const items = draw.indices.map((i) => list[i]);
      steps.push({ kind: k, item: items[0], items });
    }
    if (!steps.length) return { ok: false, code: 'EMPTY', kind: 'custom' };
    return { ok: true, kind: 'custom', steps, item: steps[0].item, items: steps[0].items, state: { cursors, last } };
  }

  /* Kullanıcının seçtiği kaynak hiç çalışabilir mi? Arayüz bunu ÖNCEDEN
     sorup uyarı yazsın diye ayrı: değişim vaktinin gelmesini beklemek
     gerekmemeli — eski davranışta kullanıcı 8 ölçü bekleyip hiçbir şey
     olmadığını görüyor, sebebini ise hiç öğrenemiyordu. */
  function diagnose(a, ctx) {
    const cfg = normalize(a);
    if (cfg.source === 'all') {
      /* Hepsi her zaman çalışır (bkz. nextKind). Buradaki bilgi "çalışıyor
         mu" değil, HANGİ türlerin sıraya girdiği: sahnesi olmayan kullanıcı
         "sahneler atlanıyor" bilgisini görmeli, yoksa eksik olanın ne
         olduğunu anlayamaz. */
      const usable = KINDS.filter((k) => selected(k, cfg, ctx).length > 0);
      const pool = usable.length ? usable : ['visualizers'];
      return { ok: true, kinds: pool, skipped: KINDS.filter((k) => pool.indexOf(k) < 0) };
    }
    if (cfg.source === 'custom') {
      const pool = cfg.customKinds.filter((k) => selected(k, cfg, ctx).length > 0);
      return pool.length
        ? { ok: true, kinds: pool, skipped: cfg.customKinds.filter((k) => pool.indexOf(k) < 0), mode: cfg.customMode }
        : { ok: false, code: 'EMPTY', kinds: cfg.customKinds.slice() };
    }
    const list = selected(cfg.source, cfg, ctx);
    return list.length
      ? { ok: true, kinds: [cfg.source], count: list.length }
      : { ok: false, code: 'EMPTY', kinds: [cfg.source] };
  }

  const api = {
    SOURCES, KINDS, PALETTE_SOURCES, VIS_TARGETS, ORDERS, UNITS, VISUALIZERS, BACKGROUNDS, PRESET_PREFIX, CUSTOM_MODES, CUSTOM_DEFAULT,
    defaults, normalize, isBackgroundPick, customKindsOf,
    isTextLayer, visualizerLayers, backgroundLayers, isTransparentBackground, studioBackgrounds,
    catalog, selected, nextIndex, drawMany, nextKind, plan, planAll, diagnose,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVAutoVJRules = api;
})();
