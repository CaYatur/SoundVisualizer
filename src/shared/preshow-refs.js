/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNENİN BAŞVURDUĞU DOSYALAR (#545): kullanıcı presetleri, logo kitaplığı
   öğeleri ve video dosyaları — HER BİRİ NEREDE geçtiğiyle.

   Gösteri öncesi denetim yalnız kimlik listesi veriyordu ("usr_vis_… eksik");
   hangi sahnede, hangi katmanda olduğu ve ne yapılacağı yazmıyordu. Burada
   toplama (`collect`) ile değiştirme (`replace`) AYNI alanları gezer: panelin
   "nerede" dediği yer, düzeltmenin dokunduğu yerle hep aynı.

   Alanlar (çizicinin okuduğu yerler, layers.js):
     preset — custom.visualizerId, custom.backgroundId, layers[i].presetId
              (yalnız usr_: yerleşikler koddan gelir)
     logo   — logo.libraryId, logo.swap.items[k]; katmanın settings.logo'su
     video  — media.file (katman yığını kapalıyken, media.enabled);
              yığında kind 'media' katmanın settings.media.file'ı
     font   — metin ve Çalan Parça yazı tipi (#1178): text.fontId,
              nowplaying.fontId; katmanların settings.text / settings.nowplaying
   Zaman çizelgesi (#1178): etkin çizelge ve bankadaki diğerleri; video
   klibinin dosyası (media, clip.ref), ses klibinin dosyası (audio, clip.src) ve
   klip kopyalarının içindeki sahne yuvaları (aynı kurallar).
   Kapsam: canlı sahne (scene: null), kayıtlı sahneler (scene: { index, name })
   ve çizelgeler (timeline: { id, name, active }, clip: { id, start, track }). */
(function () {
  const isUserPreset = (x) => typeof x === 'string' && /^usr_/.test(x);
  const isStr = (x) => typeof x === 'string' && x !== '';
  /* Video yuvası medya panelinin yazdığı gibi yazılır (media-panel.js):
     file = adres, fileName = ad, libraryId boş (kitaplık öğesi değil). */
  function setMedia(m, v) {
    m.file = v || '';
    // Önce çöz, sonra böl: sv-media adresinde ters eğik çizgi %5C olarak kodlu
    // (eskiden bölme önce yapılıyordu ve ad bütün yol oluyordu)
    m.fileName = v ? baseName(v) : '';
    m.libraryId = '';
  }

  /* Bir sahnenin (canlı ya da kayıtlı) bütün başvuru yuvaları. Her yuva
     okunabilir (`get`) ve yazılabilir (`set`, null = başvuruyu kaldır). */
  function slots(c, opts) {
    const all = !!(opts && opts.all);
    const out = [];
    if (!c || typeof c !== 'object') return out;
    const cu = c.custom;
    if (cu && typeof cu === 'object') {
      for (const f of ['visualizerId', 'backgroundId']) {
        if (isUserPreset(cu[f])) out.push({ kind: 'preset', id: cu[f], layer: null, field: 'custom.' + f, set: (v) => { cu[f] = v; } });
      }
    }
    const logoSlots = (lg, layer, base) => {
      if (!lg || typeof lg !== 'object') return;
      if (isStr(lg.libraryId)) out.push({ kind: 'logo', id: lg.libraryId, layer, field: base + '.libraryId', set: (v) => { lg.libraryId = v; } });
      const items = lg.swap && Array.isArray(lg.swap.items) ? lg.swap.items : null;
      if (items) {
        items.forEach((x, k) => {
          if (isStr(x)) out.push({ kind: 'logo', id: x, layer, field: base + '.swap', set: (v) => { items[k] = v; } });
        });
      }
    };
    logoSlots(c.logo, null, 'logo');
    const fontSlot = (bag, layer, base) => {
      if (bag && typeof bag === 'object' && isStr(bag.fontId)) out.push({ kind: 'font', id: bag.fontId, layer, field: base + '.fontId', set: (v) => { if (v == null) delete bag.fontId; else bag.fontId = v; } });
    };
    fontSlot(c.text, null, 'text');
    fontSlot(c.nowplaying, null, 'nowplaying');
    (Array.isArray(c.layers) ? c.layers : []).forEach((l, i) => {
      if (!l || typeof l !== 'object') return;
      const layer = { index: i, name: typeof l.name === 'string' ? l.name : '', kind: l.kind || '' };
      if (isUserPreset(l.presetId)) out.push({ kind: 'preset', id: l.presetId, layer, field: 'presetId', set: (v) => { l.presetId = v; } });
      const st = l.settings && typeof l.settings === 'object' ? l.settings : null;
      if (st) logoSlots(st.logo, layer, 'settings.logo');
      if (st) { fontSlot(st.text, layer, 'settings.text'); fontSlot(st.nowplaying, layer, 'settings.nowplaying'); }
      /* Video: denetim için yalnız çizilen katman — export-media.mediaFiles
         ile aynı koşul (kapalı ya da susturulmuş katmanın dosyası yokken
         sorun yok). `all` ise kapalı katmanlar da: yedek makineye giden paket
         ve tam yedek, gösteride açılabilecek her videoyu taşımalı. */
      if (l.kind === 'media' && (all || (l.enabled !== false && !l.muted))) {
        const own = st && st.media && typeof st.media === 'object' ? st.media : null;
        const merged = Object.assign({}, c.media || {}, own || {});
        if (merged.source === 'file' && isStr(merged.file)) {
          out.push({
            kind: 'media', id: merged.file, layer, field: own && isStr(own.file) ? 'settings.media.file' : 'media.file',
            set: (v) => {
              if (own && isStr(own.file)) setMedia(own, v);
              else if (c.media) setMedia(c.media, v);
            },
          });
        }
      }
    });
    return out;
  }

  /* Bir çizelgenin yuvaları: video klibi dosyası, ses klibi dosyası, klip kopyasının
     içindeki sahne yuvaları. Her yuva klibin yeriyle (clip). */
  function timelineSlots(tl, opts) {
    const out = [];
    if (!tl || typeof tl !== 'object') return out;
    for (const t of Array.isArray(tl.tracks) ? tl.tracks : []) {
      if (!t || t.kind === 'automation') continue;
      const track = typeof t.name === 'string' ? t.name : '';
      for (const c of Array.isArray(t.clips) ? t.clips : []) {
        if (!c || typeof c !== 'object') continue;
        const clip = { id: String(c.id || ''), start: Number(c.start) || 0, track };
        if (c.type === 'video' && isStr(c.ref)) out.push({ kind: 'media', id: c.ref, layer: null, clip, field: 'timeline.video', set: (v) => { c.ref = v == null ? '' : v; } });
        if (c.local && c.local.data && typeof c.local.data === 'object') {
          for (const s of slots(c.local.data, opts)) out.push(Object.assign(s, { clip, field: s.field }));
        }
      }
    }
    for (const t of Array.isArray(tl.audioTracks) ? tl.audioTracks : []) {
      if (!t) continue;
      const track = typeof t.name === 'string' ? t.name : '';
      for (const c of Array.isArray(t.clips) ? t.clips : []) {
        if (c && isStr(c.src)) out.push({ kind: 'audio', id: c.src, layer: null, clip: { id: String(c.id || ''), start: Number(c.start) || 0, track }, field: 'timeline.audio', set: (v) => { c.src = v == null ? '' : v; } });
      }
    }
    return out;
  }
  // Etkin çizelge ve bankadakiler (aynı kimlik bir kez: etkin olan kayda geçer)
  function timelines(cfg) {
    const out = [];
    const tl = cfg && cfg.timeline && typeof cfg.timeline === 'object' ? cfg.timeline : null;
    if (!tl) return out;
    out.push({ timeline: { id: String(tl.id || ''), name: typeof tl.name === 'string' ? tl.name : '', active: true }, data: tl });
    for (const b of Array.isArray(tl.bank) ? tl.bank : []) {
      if (!b || typeof b !== 'object' || (b.id && b.id === tl.id)) continue;
      out.push({ timeline: { id: String(b.id || ''), name: typeof b.name === 'string' ? b.name : '', active: false }, data: b });
    }
    return out;
  }

  function scopes(cfg) {
    const out = [{ scene: null, data: cfg }];
    (cfg && Array.isArray(cfg.scenes) ? cfg.scenes : []).forEach((sc, i) => {
      if (sc && sc.data) out.push({ scene: { index: i, name: typeof sc.name === 'string' ? sc.name : '' }, data: sc.data });
    });
    return out;
  }

  /* Başvurular, öğe başına bir kayıt:
     [{ kind, id, where: [{ scene, layer, field }] }]
     Sıra: önce canlı sahnede geçenler, sonra kayıtlı sahnelerdekiler.
     `opts.all`: kapalı ve susturulmuş video katmanları da sayılır. */
  function collect(cfg, opts) {
    const map = new Map();
    const add = (s, where) => {
      const key = s.kind + '\u0000' + s.id;
      let r = map.get(key);
      if (!r) { r = { kind: s.kind, id: s.id, where: [] }; map.set(key, r); }
      r.where.push(where);
    };
    for (const sc of scopes(cfg)) {
      for (const s of slots(sc.data, opts)) add(s, { scene: sc.scene, layer: s.layer, field: s.field });
    }
    for (const tl of timelines(cfg)) {
      for (const s of timelineSlots(tl.data, opts)) add(s, { scene: null, timeline: tl.timeline, clip: s.clip, layer: s.layer, field: s.field });
    }
    return Array.from(map.values());
  }

  // Canlı: canlı sahnede ya da etkin çizelgede (bankadaki pasif çizelge canlı değil)
  const live = (ref) => ref.where.some((w) => !w.scene && (!w.timeline || w.timeline.active));

  /* Başvuruyu her yerde değiştir; `to` null ise kaldır (logo değişim
     listesinden de çıkar). Dönen: değişen yuva sayısı. Yerinde yazar. */
  function replace(cfg, kind, from, to) {
    let n = 0;
    for (const sc of scopes(cfg)) {
      for (const s of slots(sc.data)) {
        if (s.kind !== kind || s.id !== from) continue;
        s.set(to == null ? null : to);
        n++;
      }
      // Kaldırılan logo değişim listesinde boşluk bırakmasın (aşağıda çizelgeler)
      if (kind === 'logo' && to == null) {
        const clean = (lg) => { if (lg && lg.swap && Array.isArray(lg.swap.items)) lg.swap.items = lg.swap.items.filter((x) => x != null); };
        clean(sc.data && sc.data.logo);
        (sc.data && Array.isArray(sc.data.layers) ? sc.data.layers : []).forEach((l) => clean(l && l.settings && l.settings.logo));
      }
    }
    for (const tl of timelines(cfg)) {
      for (const s of timelineSlots(tl.data, { all: true })) {
        if (s.kind !== kind || s.id !== from) continue;
        s.set(to == null ? null : to);
        n++;
      }
    }
    return n;
  }

  /* Toplu değiştirme ve geri alma (#1178): changes [{ kind, from, to }] sırayla
     uygulanır; dönen kayıt `undo` ile tersine çevrilir (bir sonrakinin eski değeri
     öncekinin yenisi olabilir: ters sırayla). */
  function replaceMany(cfg, changes) {
    const done = [];
    for (const ch of Array.isArray(changes) ? changes : []) {
      if (!ch || !isStr(ch.kind) || !isStr(ch.from) || ch.from === ch.to) continue;
      const n = replace(cfg, ch.kind, ch.from, ch.to == null ? null : ch.to);
      if (n) done.push({ kind: ch.kind, from: ch.from, to: ch.to == null ? null : ch.to, n });
    }
    return done;
  }
  function undoMany(cfg, done) {
    let n = 0;
    for (const ch of (Array.isArray(done) ? done : []).slice().reverse()) {
      if (ch && isStr(ch.to)) n += replace(cfg, ch.kind, ch.to, ch.from);
    }
    return n;
  }

  /* Yeniden bağlama eşleşmesi (#1178): eksik dosyanın adına (büyük/küçük harf
     duyarsız) göre aday; birden çok aday varsa eski klasörün adını taşıyan, yoksa
     boyutu bilinen eşleşme, yoksa ilki. Dönen: aday yolu ya da null. */
  function baseName(p) {
    let s = String(p || '');
    try { s = decodeURIComponent(s); } catch { /* bozuk kodlama */ }
    return s.split(/[\\/]/).pop().split('?')[0];
  }
  function parentName(p) {
    const parts = String(p || '').split(/[\\/]/);
    return parts.length > 1 ? parts[parts.length - 2] : '';
  }
  function matchMissing(missingPath, candidates, opts) {
    const o = opts || {};
    const want = baseName(missingPath).toLowerCase();
    if (!want) return null;
    const hits = (Array.isArray(candidates) ? candidates : []).filter((c) => c && baseName(c.path).toLowerCase() === want);
    if (!hits.length) return null;
    if (hits.length === 1) return hits[0].path;
    const par = parentName(missingPath).toLowerCase();
    const sameParent = par ? hits.filter((h) => parentName(h.path).toLowerCase() === par) : [];
    if (sameParent.length === 1) return sameParent[0].path;
    if (o.size > 0) { const bySize = hits.filter((h) => h.size === o.size); if (bySize.length) return bySize[0].path; }
    return (sameParent[0] || hits[0]).path;
  }

  /* Toplamada çakışan adlar (#1178): "ad.mp4", "ad (2).mp4", "ad (3).mp4"… `taken`
     küçük harfli adlar kümesi (yerinde güncellenir). */
  function uniqueName(name, taken) {
    const n = String(name || 'dosya');
    const dot = n.lastIndexOf('.');
    const stem = dot > 0 ? n.slice(0, dot) : n;
    const ext = dot > 0 ? n.slice(dot) : '';
    let out = n;
    for (let i = 2; taken.has(out.toLowerCase()); i++) out = stem + ' (' + i + ')' + ext;
    taken.add(out.toLowerCase());
    return out;
  }

  const api = { collect, replace, live, replaceMany, undoMany, matchMissing, uniqueName, baseName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVPreshowRefs = api;
})();
