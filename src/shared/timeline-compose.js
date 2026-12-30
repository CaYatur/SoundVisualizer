/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Zaman çizelgesi — YALITILMIŞ bileşim (Timeline kullan modu).
 *
 * Eski yol klip uygulamak için canlı yapılandırmayı DEĞİŞTİRİYORDU:
 * Görselleştirici klibi ilk görselleştirici katmanının türünü yazıyor,
 * palet kullanıcının gradyanını eziyordu. Geri sarınca eski hâl dönmüyordu.
 *
 * Burada her etkin görsel klip [başlangıç, bitiş) aralığında KENDİ geçici
 * katmanlarına sahip. Sonuç saf bir işlev: (elle ayar, çizelge, t) → çıkış
 * yapılandırması. Elle ayar, kayıtlı sahne ve şablon hiç değişmez. Canlı
 * çıkış (visualizer), panel önizlemesi ve dışa aktarım aynı işlevi çağırır.
 *
 * Kurallar:
 *  - Etkin görsel klip yoksa (boşluk / bitiş sonrası) çıkış SİYAH.
 *  - Parça sırası: listede üstteki parça önde. Alttan üste birikir.
 *  - Sahne/Şablon: kaynağın tüm katmanları + efektleri yalnız aralığında.
 *    Her sahnenin efekt zinciri, geometri, geçiş, modülasyon ve grupları
 *    kendi alt yığınında korunur; kaynaklar birbirini ezmez.
 *  - Görselleştirici/Video/Görsel/Shader: kendi ayrı katmanı.
 *  - Renk şablonu: kalıcı olmayan zamanlı değiştirici; görsel katmanlar
 *    kurulduktan sonra parça sırasıyla uygulanır (üstteki kazanır).
 *  - Eylem: görsel değil; bileşime girmez (kenar tetikleme panelde).
 *  - Klip yerel kopyası (clip.local.data) varsa kaynak yerine o kullanılır.
 */
(function () {
  const LOCAL_SEP = '~';

  function tryReq(p) { try { return require(p); } catch (e) { return null; } }
  function W(name) { return typeof window !== 'undefined' ? window[name] : undefined; }
  function TL() { return W('SVTimeline') || tryReq('./timeline.js'); }
  function SV() { return W('SV') || tryReq('./defaults.js'); }
  function LY() { return W('SVLayers') || tryReq('../visualizer/layers.js'); }
  function TP() { return W('SVTemplates') || tryReq('./templates.js'); }
  function SCH() { return W('SVSchema') || tryReq('./schema.js'); }

  function clone(v) {
    if (v === undefined) return undefined;
    const sv = SV();
    if (sv && typeof sv.clone === 'function') return sv.clone(v);
    return JSON.parse(JSON.stringify(v));
  }
  function sceneKeys() {
    const s = SCH();
    return (s && s.SCENE_KEYS) || ['background', 'visualizer', 'layers', 'layerStack', 'layerGroups', 'crossfade',
      'geometry', 'postfx', 'logo', 'images', 'media', 'text', 'modulation', 'transition', 'custom', 'milkdrop', 'feedback'];
  }
  function defaults() {
    const sv = SV();
    if (!sv) return {};
    if (sv.DEFAULT_CONFIG) return sv.DEFAULT_CONFIG;
    if (typeof sv.defaultConfig === 'function') return sv.defaultConfig();
    return {};
  }
  function normLayer(l) {
    const ly = LY();
    return ly && ly.normalizeLayer ? ly.normalizeLayer(l) : Object.assign({ enabled: true, opacity: 1, settings: {} }, l);
  }

  const VISUAL_TYPES = { scene: 1, preset: 1, visualizer: 1, background: 1, video: 1, image: 1, shader: 1, logo: 1 };
  function isVisual(c) { return !!c && !!VISUAL_TYPES[c.type]; }

  /* Sahne anahtarlarının siyah tabanı: varsayılanlar, yığın açık, katman yok. */
  function blackScene() {
    const def = defaults();
    const out = {};
    for (const k of sceneKeys()) if (def[k] !== undefined) out[k] = clone(def[k]);
    out.layers = [];
    out.layerStack = Object.assign({}, out.layerStack, { enabled: true });
    delete out.layerStack.classicBackup;
    delete out.layerStack.archivedLayers;
    out.postfx = [];
    out.layerGroups = Array.isArray(out.layerGroups) ? [] : out.layerGroups;
    if (out.background) out.background = Object.assign({}, out.background, { type: 'solid', solidColor: '#000000' });
    if (out.visualizer) out.visualizer = Object.assign({}, out.visualizer, { type: 'none' });
    for (const k of ['images', 'media', 'logo', 'text']) if (out[k] && typeof out[k] === 'object') out[k] = Object.assign({}, out[k], { enabled: false });
    return out;
  }

  /* Yerel kopya yalnız klibin ŞU ANKİ türüne/kaynağına aitse geçerli. */
  function hasLocal(clip) {
    if (!clip || !clip.local || !clip.local.data || typeof clip.local.data !== 'object') return false;
    const f = clip.local.from;
    return !f || (f.type === clip.type && f.ref === clip.ref);
  }

  /* Klibin kaynak sahne verisi (SCENE_KEYS görünümü). Yerel kopya önce. */
  function sourceData(cfg, clip) {
    if (!clip) return null;
    if (hasLocal(clip)) return materializeData(clip.local.data);
    if (clip.type === 'scene') {
      const sc = (Array.isArray(cfg.scenes) ? cfg.scenes : []).find((x) => x && x.id === clip.ref);
      return sc && sc.data ? materializeData(sc.data) : null;
    }
    if (clip.type === 'preset') {
      const T = TP();
      const sv = SV();
      if (!T || !sv) return null;
      const tpl = (T.TEMPLATES || []).find((x) => x && x.id === clip.ref);
      if (!tpl) return null;
      const base = {};
      for (const k of Object.keys(cfg)) if (k !== 'scenes' && k !== 'timeline') base[k] = cfg[k];
      const next = T.apply(base, tpl, {
        defaultConfig: sv.defaultConfig || (() => clone(defaults())),
        deepMerge: sv.deepMerge, clone: clone,
      });
      const out = {};
      for (const k of sceneKeys()) if (next[k] !== undefined) out[k] = clone(next[k]);
      return out;
    }
    return null;
  }
  function materializeData(data) {
    const def = defaults();
    const out = {};
    for (const k of sceneKeys()) {
      const v = data[k] !== undefined ? data[k] : def[k];
      if (v !== undefined) out[k] = clone(v);
    }
    return out;
  }

  /* Sahne verisinin katman listesi: yığın açıksa katmanlar, değilse klasik
     alanlardan sentez (renderer ile aynı kural). */
  function layersOf(data) {
    if (!data) return [];
    const stackOn = data.layerStack && data.layerStack.enabled === true;
    if ((stackOn || (Array.isArray(data.layers) && data.layers.length)) && Array.isArray(data.layers)) return data.layers.slice();
    const ly = LY();
    if (ly && ly.synthesize) return ly.synthesize(clone(data));
    return [];
  }

  /* Katman kimliği klip örneğine özgü: aynı kaynaktan iki klip çakışmasın. */
  function instId(clip, id) { return 'tl' + LOCAL_SEP + clip.id + LOCAL_SEP + String(id || 'ly'); }

  function emitLayers(clip, layers, op) {
    const map = {};
    for (const l of layers) if (l && l.id) map[l.id] = instId(clip, l.id);
    const out = [];
    for (const l of layers) {
      if (!l) continue;
      const c = normLayer(clone(l));
      c.id = instId(clip, l.id);
      if (c.mask && c.mask.from && map[c.mask.from]) c.mask = Object.assign({}, c.mask, { from: map[c.mask.from] });
      c.opacity = (c.opacity == null ? 1 : c.opacity) * op;
      c.tlClip = clip.id;
      out.push(c);
    }
    return out;
  }

  /* VİDEO KLİBİ (#1174). Klibin kırpma bölgesi, döngüsü ve geri oynatması medya
     ayarına gider: video konumunu hem canlı (seekTimeline) hem dışa aktarma (seekTo)
     aynı transportTime(yerel, süre, ayar) ile bulur; yerel zaman kırpma başından
     bağımsız `geçen × hız` (videoLocalTime). Dönüşüm katman dönüşümüne, kırpma
     dikdörtgen maskeye, sığdırma medya ayarına; konum/ölçek/dönüş anahtar kareleri
     'tl.clip.<kimlik>.x|y|scale|rotate' otomasyon hedeflerinden. */
  function videoLayer(clip, base, ctx) {
    const media = {
      enabled: true, source: 'file', file: clip.ref, fit: clip.fit || 'cover',
      loop: clip.loop !== false, inPoint: clip.inPoint || 0, outPoint: clip.outPoint > 0 ? clip.outPoint : 0,
      reverse: clip.reverse === true,
    };
    const out = Object.assign(base, { kind: 'media', settings: { media } });
    const tr = Object.assign({ x: 0, y: 0, scale: 1, rotate: 0, flipX: false, flipY: false }, clip.transform || {});
    const T = TL();
    if (ctx && ctx.tl && T && T.timelineTargetRaw) {
      for (const k of ['x', 'y', 'scale', 'rotate']) {
        const v = T.timelineTargetRaw(ctx.tl, 'tl.clip.' + clip.id + '.' + k, ctx.t);
        if (v != null && isFinite(v)) tr[k] = v;
      }
    }
    if (tr.x || tr.y || tr.scale !== 1 || tr.rotate || tr.flipX || tr.flipY) out.transform = tr;
    const cr = clip.crop;
    if (cr && (cr.l || cr.t || cr.r || cr.b)) {
      const w = Math.max(0.05, 1 - cr.l - cr.r);
      const h = Math.max(0.05, 1 - cr.t - cr.b);
      out.mask = { type: 'rect', x: cr.l + w / 2, y: cr.t + h / 2, w, h, angle: 0, feather: 0, invert: false, from: '' };
    }
    return out;
  }
  // Kopyadaki medya katmanına klibin video ayarlarını uygular (#1174)
  function applyVideoClip(layer, clip, ctx) {
    const v = videoLayer(clip, { id: layer.id, name: layer.name, enabled: layer.enabled !== false }, ctx);
    const own = layer.settings && layer.settings.media ? layer.settings.media : {};
    const media = Object.assign({}, own, {
      inPoint: v.settings.media.inPoint, outPoint: v.settings.media.outPoint,
      loop: v.settings.media.loop, reverse: v.settings.media.reverse,
    });
    if (clip.fit) media.fit = clip.fit;
    const out = Object.assign({}, layer, { settings: Object.assign({}, layer.settings, { media }) });
    if (v.transform) out.transform = v.transform;
    if (v.mask) out.mask = v.mask;
    return out;
  }
  /* Video klibinin yerel zamanı: donuk karede 0 (kırpma başı ya da geri oynatmada
     sonu), değilse geçen × hız. Kırpma başını medya ayarı ekler (videoLayer). */
  function videoLocalTime(c, t, tl) {
    if (c.freeze === true) return 0;
    const r = tl ? rampTable(tl, c) : null;
    if (r) return rampAt(r, t - c.start);
    return Math.max(0, t - c.start) * (c.speed > 0 ? c.speed : 1);
  }

  /* HIZ RAMPASI (#1174). 'tl.clip.<kimlik>.speed' otomasyonu klibin hızını zamanla
     değiştirir. Yerel zaman hızın İNTEGRALİ: sabit adımlı (1/120 sn) yamuk kuralıyla
     bir tablo kurulur, klip ve anahtarlar değişmedikçe önbellekten okunur. Canlı
     (seekTimeline) ve dışa aktarma (seekTo) aynı işlevi çağırır; anahtarın eğrisi
     ne olursa olsun (doğrusal, yumuşak, basamak) aynı sonuç. Hız 0..20 aralığında;
     0 videoyu o karede tutar. */
  const RAMP_STEP = 1 / 120;
  const RAMP_MAX = 20;
  const rampCache = new Map(); // klip kimliği → { sig, cum }
  function rampTrack(tl, c) {
    const path = 'tl.clip.' + c.id + '.speed';
    for (const trk of (tl && tl.tracks) || []) if (trk && trk.kind === 'automation' && trk.target === path && trk.muted !== true && Array.isArray(trk.keys) && trk.keys.length) return trk;
    return null;
  }
  function clipSpeedAt(tl, c, t) {
    const T = TL();
    const v = T && T.timelineTargetRaw ? T.timelineTargetRaw(tl, 'tl.clip.' + c.id + '.speed', t) : null;
    if (v == null || !isFinite(v)) return null;
    return Math.max(0, Math.min(RAMP_MAX, v));
  }
  function rampTable(tl, c) {
    const trk = rampTrack(tl, c);
    if (!trk) return null;
    const dur = Math.max(0, Number(c.dur) || 0);
    // Solo başka parçada da olabilir ve aynı hedefi birden çok şerit sürebilir: hepsi imzada
    const all = tl.tracks.filter((x) => x && (x.kind === 'automation' && x.target === trk.target));
    const sig = JSON.stringify([c.start, dur, c.speed, tl.tracks.some((x) => x && x.solo === true),
      all.map((x) => [x.min, x.max, x.keys, x.solo === true, x.muted === true])]);
    const hit = rampCache.get(c.id);
    if (hit && hit.sig === sig) return hit;
    const n = Math.max(1, Math.ceil(dur / RAMP_STEP));
    const cum = new Float64Array(n + 1);
    let prev = clipSpeedAt(tl, c, c.start);
    if (prev == null) prev = c.speed > 0 ? c.speed : 1;
    for (let i = 1; i <= n; i++) {
      let s = clipSpeedAt(tl, c, c.start + i * RAMP_STEP);
      if (s == null) s = prev;
      cum[i] = cum[i - 1] + ((prev + s) / 2) * RAMP_STEP;
      prev = s;
    }
    const out = { sig, cum };
    if (rampCache.size > 256) rampCache.clear();
    rampCache.set(c.id, out);
    return out;
  }
  function rampAt(r, local) {
    const x = Math.max(0, local) / RAMP_STEP;
    const i = Math.floor(x);
    const cum = r.cum;
    if (i >= cum.length - 1) {
      // Klibin sonundan sonrası: son hızla doğrusal (sınırda ender)
      const last = cum.length > 1 ? (cum[cum.length - 1] - cum[cum.length - 2]) / RAMP_STEP : 0;
      return cum[cum.length - 1] + (x - (cum.length - 1)) * RAMP_STEP * last;
    }
    return cum[i] + (cum[i + 1] - cum[i]) * (x - i);
  }
  // Birimin o anki hızı (canlı oynatma hızı): rampa varsa anlık değer
  function videoRate(c, t, tl) {
    if (tl && rampTrack(tl, c)) { const s = clipSpeedAt(tl, c, t); if (s != null) return s; }
    return c.speed > 0 ? c.speed : 1;
  }

  function mediaLayer(clip, ctx) {
    const base = { id: 'media', name: clip.name || clip.ref, enabled: true };
    if (clip.type === 'visualizer') return Object.assign(base, { kind: 'visualizer', type: clip.ref });
    if (clip.type === 'background') return Object.assign(base, { kind: 'background', type: clip.ref, name: clip.name || 'Arkaplan' });
    if (clip.type === 'shader') return Object.assign(base, { kind: 'visualizer', type: 'custom', presetId: clip.ref });
    if (clip.type === 'video') return videoLayer(clip, base, ctx);
    if (clip.type === 'image') return Object.assign(base, { kind: 'sprites', type: 'front', settings: { images: { enabled: true, items: [SV().normalizeImageItem({ id: 'img_' + clip.id, seed: 1, src: clip.ref, layer: 'front' })] } } });
    if (clip.type === 'logo') {
      const def = defaults().logo || {};
      const ref = String(clip.ref || '');
      // Galeriden gelen resim adresindir. Kitaplık kimliği ayrıca istenir.
      const direct = /^(?:data:|https?:|blob:|content:)/i.test(ref) || ref.indexOf('/files/') >= 0;
      return Object.assign(base, {
        kind: 'logo', name: clip.name || 'Logo',
        settings: { logo: Object.assign({}, def, {
          enabled: true, source: 'manual',
          src: direct ? ref : null,
          libraryId: direct ? '' : (clip.ref || ''),
        }) },
      });
    }
    return null;
  }

  function paletteColors(cfg, ref) {
    const sv = SV();
    const list = ((sv && sv.GRADIENT_PRESETS) || []).concat(cfg.userPresets || []);
    const hit = list.find((g) => g && g.name === ref);
    return hit && Array.isArray(hit.colors) ? hit.colors.slice() : null;
  }

  function colorsForClip(cfg, c) {
    const data = hasLocal(c) && c.local.data;
    const colors = data && data.background && data.background.gradient && data.background.gradient.colors;
    return Array.isArray(colors) ? colors.slice() : paletteColors(cfg, c.ref);
  }

  function applyPalette(scene, colors) {
    scene.background = Object.assign({}, scene.background);
    scene.background.gradient = Object.assign({}, scene.background.gradient, { colors: colors.slice() });
    for (const l of scene.layers) {
      if (l && l.kind === 'background') {
        l.settings = Object.assign({}, l.settings);
        const bg = Object.assign({}, l.settings.background || {});
        bg.gradient = Object.assign({}, bg.gradient, { colors: colors.slice() });
        l.settings.background = bg;
      }
    }
  }

  /* Etkin girdiler, ALTTAN ÜSTE (çizim sırası). Parça listesinde üstteki önde. */
  function entriesBottomUp(tl, t) {
    const T = TL();
    const act = T.activeClipsAt(tl, t);
    const order = new Map(tl.tracks.map((trk, i) => [trk.id, i]));
    return act.slice().sort((a, b) => order.get(b.track.id) - order.get(a.track.id));
  }

  /* Geçişin zamanı saf aritmetik: sarma/duraklatma/dışa aktarım aynı p.
     Giden görüntü yalnız hâlâ ETKİN alt kliplerden oluşur. Biten sahne ya da
     elle taban geçiş uğruna tekrar diriltilmez; altta içerik yoksa siyah. */
  function transitionFor(c, data, tl, t) {
    const T = W('SVTransition') || tryReq('./transition.js');
    if (!T) return null;
    const spec = data.transition || {};
    const own = c.fade > 0 || c.transType || c.transEase;
    const type = c.transType || (spec.enabled === false && !own ? 'cut' : spec.type) || 'crossfade';
    const dur = c.fadeIn > 0 ? c.fadeIn : c.fade > 0 ? c.fade : T.durationSeconds(data, (tl.tempo.filter((e) => e.t <= t).pop() || {}).bpm || 120);
    if (type === 'cut') return null;
    const ease = T.easeOf(c.transEase || spec.ease || 'smooth');
    const exit = Math.min(c.dur, Math.max(0, c.fadeOut || 0));
    const end = c.start + c.dur;
    // Çıkış isteğe bağlıdır: mevcut fadeOut süresi seçili yerel geçişi ters
    // yüzey sırasıyla kapatır. Giriş/çıkış çakışırsa giriş kalan aralığa sığar.
    if (exit > 0 && t >= end - exit && t < end) {
      return { type, out: true, p: ease(Math.max(0, Math.min(1, (t - (end - exit)) / exit))), params: clone(spec.params || {}) };
    }
    const enter = exit > 0 ? Math.min(dur, c.dur - exit) : dur;
    if (!(enter > 0) || t >= c.start + enter) return null;
    const raw = Math.max(0, Math.min(1, (t - c.start) / enter));
    return { type, p: ease(raw), params: clone(spec.params || {}) };
  }

  /* Denetçinin önizlemesi ile gerçek bileşim aynı klip/kaynak ayarını okur. */
  function transitionSettings(cfg, clip) {
    return clone((sourceData(cfg, clip) || blackScene()).transition || {});
  }

  function sourceTime(c, t) {
    const value = c.inPoint + Math.max(0, t - c.start) * c.speed;
    return c.outPoint == null ? value : Math.min(value, Math.max(c.inPoint, c.outPoint));
  }

  /* Ana işlev. tl: makeTimeline çıktısı. Döner: { cfg, active, black }. */
  function composeAt(cfg, tl, t, opts) {
    const T = TL();
    // Paneldeki düzenleme kökü bir klibin görünümüdür, motorun elle tabanı değil.
    if (cfg && cfg.timeline && cfg.timeline.manualBaseline) cfg = Object.assign({}, cfg, cfg.timeline.manualBaseline);
    const o = opts || {};
    const tt = Math.max(0, Number(t) || 0);
    /* Döngü varsa sarılır. Döngü YOKSA son kareye tutunulmaz (evalPlayhead
       bunu yapıyor): içerik bitince çıkış siyah. */
    const wt = tl && tl.loop && tl.loop.enabled && T.evalPlayhead ? T.evalPlayhead(tl, tt) : tt;
    const out = {};
    for (const k of Object.keys(cfg || {})) out[k] = cfg[k];
    const scene = blackScene();
    const entries = cfg.isBlackout === true ? [] : entriesBottomUp(tl, wt);
    let top = null; // en üstteki sahne/şablon verisi
    const palettes = [];
    const units = [];
    const ids = [];
    for (const e of entries) {
      const c = e.clip;
      if (!c || (!c.ref && !hasLocal(c))) continue;
      if (c.type === 'palette') { palettes.push(c); continue; }
      if (!isVisual(c)) continue;
      let op = T.entryOpacity(tl, e.track, c, wt);
      if (c.type === 'scene' || c.type === 'preset') {
        const data = sourceData(cfg, c);
        if (!data) continue; // kaynak yok: katkı yok (siyah kalabilir)
        top = data;
        const transition = transitionFor(c, data, tl, wt);
        if (transition) op = T.entryOpacity(tl, e.track, Object.assign({}, c, { fadeIn: 0, fadeOut: 0 }), wt);
        units.push({ id: c.id, opacity: op, localTime: sourceTime(c, wt), rate: c.speed > 0 ? c.speed : 1, cfg: data, layers: emitLayers(c, layersOf(data), 1), transition });
        scene.layers = scene.layers.concat(emitLayers(c, layersOf(data), op));
        ids.push(c.id);
      } else {
        let ml = hasLocal(c) ? layersOf(materializeData(c.local.data)) : [mediaLayer(c, { tl, t: wt })];
        /* Klip kopyası olan video klibi (#1174): zamanlama (kırpma, döngü, geri oynatma) ve
           görüntü ayarları (dönüşüm, kırpma, sığdırma) her zaman klibin kendisinden; kopya
           panellerin ayarlarını (renk, efekt, maske dışı) taşır. Yoksa denetçiden yapılan
           değişiklik kopyalı klipte görünmüyor, kırpma başı iki kez sayılıyordu. */
        if (c.type === 'video' && hasLocal(c)) ml = ml.map((l) => (l && l.kind === 'media' ? applyVideoClip(l, c, { tl, t: wt }) : l));
        const own = hasLocal(c) ? materializeData(c.local.data) : blackScene();
        const transition = transitionFor(c, own, tl, wt);
        if (transition) op = T.entryOpacity(tl, e.track, Object.assign({}, c, { fadeIn: 0, fadeOut: 0 }), wt);
        const vid = c.type === 'video';
        units.push({
          id: c.id, opacity: op, localTime: vid ? videoLocalTime(c, wt, tl) : sourceTime(c, wt), rate: vid ? videoRate(c, wt, tl) : c.speed > 0 ? c.speed : 1,
          // Donuk kare: video oynamaz, kırpma başındaki karede durur
          hold: vid && c.freeze === true,
          cfg: own, layers: emitLayers(c, ml.filter(Boolean), 1), transition,
        });
        scene.layers = scene.layers.concat(emitLayers(c, ml.filter(Boolean), op));
        ids.push(c.id);
      }
    }
    if (top) {
      for (const k of sceneKeys()) {
        if (k === 'layers' || k === 'layerStack') continue;
        if (top[k] !== undefined) scene[k] = clone(top[k]);
      }
      /* Klasik alanlar artık katman olarak bileşimde; renderer onları
         ikinci kez çizmesin. */
      for (const k of ['images', 'media', 'logo', 'text']) if (scene[k] && typeof scene[k] === 'object') scene[k] = Object.assign({}, scene[k], { enabled: false });
    }
    if (scene.layers.length) for (const p of palettes) {
      const cols = colorsForClip(cfg, p);
      if (cols) applyPalette(scene, cols);
    }
    /* Her sahnenin TÜM sahne alanları kendi alt yığınına gider: alttaki
       sahnenin efektleri/geometrisi/MilkDrop/grupları üst sahneyle ezilmez.
       Klip opaklığı tüm işlenmiş sahneye BİR KEZ uygulanır. */
    for (const u of units) {
      u.cfg = Object.assign({}, cfg, u.cfg, { layers: u.layers, layerStack: { enabled: true }, isBlackout: false });
      delete u.cfg.timelineComposition;
      if (o.automation !== false && T.applyAutomation) u.cfg = T.applyAutomation(u.cfg, tl, wt).cfg;
      u.cfg.transition = Object.assign({}, u.cfg.transition, { enabled: false, type: 'cut', blackoutType: 'cut' });
      for (const p of palettes) { const colors = colorsForClip(cfg, p); if (colors) applyPalette(u.cfg, colors); }
    }
    scene.postfx = []; // efektler sahne alt yığınında, birleşik çıkışa ikinci kez uygulanmaz
    for (const k of Object.keys(scene)) out[k] = scene[k];
    out.timelineComposition = { units, time: wt };
    let res = out;
    if (o.automation !== false && T.applyAutomation) res = T.applyAutomation(out, tl, wt).cfg;
    return { cfg: res, t: wt, active: ids, black: !scene.layers.length };
  }

  /* Klip yerel kopyası — Sahne paneli bu klibi düzenlerken. Kaynak bir kez
     kopyalanır; sonraki düzenlemeler yalnız bu kopyaya gider. */
  function ensureLocal(cfg, clip) {
    if (!clip) return null;
    dropStaleLocal(clip);
    if (hasLocal(clip)) return clip.local;
    let data = null;
    // Yeni klip henüz kaynak seçmemiş olabilir: elle sahneyi ödünç almadan
    // boş bir yerel sahneyle düzenlenir. Dolu ama silinmiş kaynak hâlâ hatadır.
    if (!clip.ref && (isVisual(clip) || clip.type === 'palette')) data = blackScene();
    else if (clip.type === 'scene') {
      // Ham sahne verisi: varsayılanlarla şişirilmez, bileşimde tamamlanır
      const sc = (Array.isArray(cfg.scenes) ? cfg.scenes : []).find((x) => x && x.id === clip.ref);
      data = sc && sc.data ? clone(sc.data) : null;
    } else if (clip.type === 'preset') data = sourceData(cfg, clip);
    else if (clip.type === 'palette') {
      const colors = paletteColors(cfg, clip.ref);
      if (!colors) return null;
      data = { background: { gradient: { colors } }, layers: [], layerStack: { enabled: true } };
    } else {
      const ml = mediaLayer(clip);
      if (!ml) return null;
      data = { layers: [normLayer(ml)], layerStack: { enabled: true } };
    }
    if (!data) return null;
    data.layerStack = Object.assign({}, data.layerStack, { enabled: true });
    data.layers = layersOf(data).map((l) => normLayer(clone(l)));
    clip.local = { from: { type: clip.type, ref: clip.ref }, data };
    return clip.local;
  }

  /* Klip çoğaltılınca yerel kopya derin kopyalanır, katman kimlikleri
     yenilenir: iki örnek birbirini etkilemez. */
  function cloneLocalFor(clip) {
    if (!clip || !clip.local) return;
    clip.local = clone(clip.local);
    const ly = LY();
    const layers = clip.local.data && Array.isArray(clip.local.data.layers) ? clip.local.data.layers : [];
    const map = {};
    for (const l of layers) {
      const nid = ly && ly.newLayerId ? ly.newLayerId() : 'ly_' + Math.random().toString(36).slice(2);
      map[l.id] = nid;
      l.id = nid;
    }
    const remap = (chain) => { for (const f of Array.isArray(chain) ? chain : []) if (f && map[f.mapLayer]) f.mapLayer = map[f.mapLayer]; };
    for (const l of layers) {
      if (l.mask && map[l.mask.from]) l.mask.from = map[l.mask.from];
      if (map[l.shaderInput]) l.shaderInput = map[l.shaderInput];
      remap(l.postfx);
    }
    remap(clip.local.data && clip.local.data.postfx);
  }

  /* Tür/kaynak değişince yerel kopya artık başka kaynağa ait: düşer. */
  function dropStaleLocal(clip) {
    if (!clip || !clip.local || !clip.local.from) return false;
    if (clip.local.from.type === clip.type && clip.local.from.ref === clip.ref) return false;
    delete clip.local;
    return true;
  }

  /* Bir anda bir klibin çıkışa katkı verip vermediği (seçim ≠ çıkış). */
  function clipActiveAt(tl, clipId, t) {
    const T = TL();
    return T.activeClipsAt(tl, t).some((e) => e.clip.id === clipId);
  }

  /* Mod açık mı: "Timeline kullan". Varsayılan kapalı; eski kayıtlarda
     yalnız `enabled` (Çıkışa Bağla) olması modu AÇMAZ. */
  function modeOn(cfg) {
    const t = cfg && cfg.timeline;
    return !!(t && t.useTimeline === true && t.itemEnabled !== false);
  }

  /* Dışa aktarım canlı moddan bağımsızdır; yalnız açıkça seçilmiş true
     çizelgeyi ekler. Geçici normal-panel kökleri yerine elle taban alınır. */
  function exportEnabled(cfg) {
    return !!(cfg && cfg.export && cfg.export.includeTimeline === true && cfg.timeline && cfg.timeline.itemEnabled !== false);
  }
  function exportConfig(cfg) {
    const out = clone(cfg || {});
    if (out.timeline && out.timeline.manualBaseline) {
      const manual = out.timeline.manualBaseline;
      for (const k of sceneKeys()) {
        if (manual[k] === undefined) delete out[k];
        else out[k] = clone(manual[k]);
      }
    }
    if (out.timeline) { delete out.timeline.manualBaseline; delete out.timeline.editTarget; }
    delete out.timelineComposition;
    return out;
  }

  /* İş başlangıcında ID ile seçilir ve derin kopyalanır. Canlı sekmeyi
     değiştirmez; eksik/pasif/boş seçimi sessizce başka çizelgeye düşürmez. */
  function exportJobConfig(cfg, opts) {
    const out = exportConfig(cfg), options = opts || {};
    out.export = out.export || {};
    if (Object.prototype.hasOwnProperty.call(options, 'includeTimeline')) out.export.includeTimeline = options.includeTimeline === true;
    if (Object.prototype.hasOwnProperty.call(options, 'timelineId')) out.export.timelineId = String(options.timelineId || '');
    if (out.export.includeTimeline !== true) return out;
    const T = TL(), timelines = T.listTimelineBank(out.timeline || {});
    const id = out.export.timelineId || (out.timeline && out.timeline.id);
    const selected = timelines.find((x) => x.id === id);
    const fail = (code, message) => {
      const i = W('SVI18n');
      throw Object.assign(new Error(i && i.t ? i.t(message) : message), { code });
    };
    if (!selected) fail('EXPORT_TIMELINE_MISSING', 'Dışa aktarılacak çizelge bulunamadı; yeniden seçin.');
    if (selected.itemEnabled === false) fail('EXPORT_TIMELINE_PASSIVE', 'Seçilen çizelge pasif; dışa aktarmadan önce etkinleştirin.');
    out.timeline = Object.assign({}, out.timeline, selected, { bank: [], order: [selected.id] });
    // Seçilen çizelgenin sesi yoksa etkin sekmenin sesi işe karışmaz (#1172)
    if (!Array.isArray(selected.audioTracks)) delete out.timeline.audioTracks;
    out.export.timelineId = selected.id;
    /* Canlı karartma (panik düğmesi) çevrimdışı çizelge işini etkilemez.
       Aşağıdaki içerik denetimi karartmayı zaten yok sayıyordu; bayrak işe
       taşınınca composeAt hiç klip almıyor, denetim geçip bütün video siyah
       çıkıyordu. Karartma kalkınca panel bayrağı zaten false gönderir. */
    out.isBlackout = false;
    const tl = T.makeTimeline(out.timeline);
    const hasContent = tl.tracks.some((track) => (track.clips || []).some((clip) =>
      composeAt(Object.assign({}, out, { isBlackout: false }), tl, clip.start).cfg.timelineComposition.units.some((u) => u.layers.length > 0)));
    if (!hasContent) fail('EXPORT_TIMELINE_EMPTY', 'Seçilen çizelgede kullanılabilir görsel klip yok; çizelgeyi ve kaynakları denetleyin.');
    return out;
  }

  function layerSig(c) {
    const ls = c && Array.isArray(c.layers) ? c.layers : [];
    return JSON.stringify([ls, c && c.timelineComposition && c.timelineComposition.units.map((u) => [u.id, sceneKeys().map((k) => u.cfg[k])])], (k, v) => (k === 'opacity' ? undefined : v));
  }

  /* Canlı çıkış / önizleme için kare başına bileşim. `state` tüketicinin
     kendi nesnesi: katman listesi değişince yığın yeniden kurulsun, yalnız
     opaklık değişince kurulmasın. Mod kapanınca elle ayar geri verilir.
     Döner: { cfg, rebuild, fx, restore } */
  function live(cfg, t, state) {
    const st = state || {};
    if (!modeOn(cfg) || !TL()) {
      const restore = !!st.on;
      st.on = false; st.sig = null; st.fx = null;
      return { cfg, rebuild: restore, fx: restore, restore };
    }
    let tl = st.tlSrc === cfg.timeline && st.tl ? st.tl : null;
    if (!tl) { tl = TL().makeTimeline(cfg.timeline); st.tl = tl; st.tlSrc = cfg.timeline; }
    const r = composeAt(cfg, tl, t);
    const sig = layerSig(r.cfg);
    const fx = JSON.stringify(r.cfg.postfx || []);
    const rebuild = !st.on || sig !== st.sig;
    const fxCh = !st.on || fx !== st.fx;
    st.on = true; st.sig = sig; st.fx = fx; st.active = r.active; st.black = r.black;
    return { cfg: r.cfg, rebuild, fx: fxCh, restore: false };
  }
  /* YAKLAŞAN KLİPLER. Oynarken [lead] sn sonra başlamış olacak ve henüz etkin olmayan kliplerin
     birimleri (motor efektlerini önden derletsin). Yeni klip görünmedikçe null: bileşim yalnız
     o an, klip başına bir kez kurulur. */
  const LEAD = 3;
  function ahead(cfg, t, state, rate) {
    const st = state || {};
    if (!st.on || !st.tl || !(rate > 0)) return null;
    const slot = Math.floor(t * 2) + '@' + rate;
    if (st.aheadSlot === slot && st.aheadTl === st.tl) return null;
    st.aheadSlot = slot;
    if (st.aheadTl !== st.tl) { st.aheadTl = st.tl; st.aheadIds = new Set(); }
    const at = t + LEAD * rate;
    for (const id of st.active || []) st.aheadIds.delete(id);
    const next = TL().activeClipsAt(st.tl, at).map((e) => e.clip).filter((c) => isVisual(c) && !(st.active || []).includes(c.id) && !st.aheadIds.has(c.id));
    if (!next.length) return null;
    const ids = new Set(next.map((c) => c.id));
    for (const id of ids) st.aheadIds.add(id);
    const units = composeAt(cfg, st.tl, at).cfg.timelineComposition.units;
    // Kesişen klip: şimdiki motor o anda hâlâ kullanımda, yenisine ayrı motor gerek
    return { units: units.filter((u) => ids.has(u.id)), overlap: units.some((u) => (st.active || []).includes(u.id)) };
  }
  function resetLive(state) { if (state) { state.sig = null; state.fx = null; state.tl = null; state.tlSrc = null; } }

  const api = { modeOn, transitionSettings, exportEnabled, exportConfig, exportJobConfig, live, ahead, resetLive, composeAt, ensureLocal, cloneLocalFor, dropStaleLocal, clipActiveAt, blackScene, instId, isVisual, videoLocalTime, videoRate, clipSpeedAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVTimelineCompose = api;
})();
