/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ ÇALIŞMA ZAMANI (#1176) — panel, çıkış pencereleri, dışa aktarıcı.

   Sahnenin kullandığı kitaplık yazı tiplerini (`fontId`) belgeye FontFace
   olarak kaydeder ve yükler. Aynı ailenin kitaplıktaki BÜTÜN yüzleri birlikte
   kaydedilir: kalınlık kaydırıcısı Bold dosyasını da seçebilsin. Yüz kendi
   ağırlığıyla (değişken yazı tipinde aralıkla) ve eğikliğiyle kaydedilir.

   Yazı tipi yüklenene dek tuval metni CSS dizisinin yedek yığınıyla çizer;
   eksik yazı tipi (başka makineye taşınan sahne) hiçbir zaman boş metin
   vermez. Dışa aktarıcı ilk kareden önce `ensure` ile bekler (en çok 8 sn). */
(function () {
  if (typeof window === 'undefined') return;
  const registered = new Map(); // id → { face, status }
  let list = null;
  let listing = null;
  let lastSig = '';
  let lastCfg = null;
  const subs = new Set();
  /* Yayın sayfası (OBS, #1176) HTTP'den açılıyor ve sv-font:// şeması yalnız
     uygulama pencerelerinde var: orada yayın sunucusunun jetonlu yolları. */
  const HTTP = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
  const LIST_URL = HTTP ? '/font-list' : 'sv-font://meta/list';
  const fileUrl = (id) => (HTTP ? '/font-file?id=' + encodeURIComponent(id) : 'sv-font://f/' + encodeURIComponent(id));

  function fetchList(force) {
    if (list && !force) return Promise.resolve(list);
    if (listing) return listing;
    listing = (async () => {
      try {
        const r = await fetch(LIST_URL, { cache: 'no-store', credentials: 'same-origin' });
        const j = r.ok ? await r.json() : [];
        list = Array.isArray(j) ? j : [];
      } catch {
        list = list || [];
      }
      return list;
    })();
    return listing.finally(() => { listing = null; });
  }

  // toLocaleLowerCase değil: Türkçe yerelde I → ı olur
  const fold = (s) => String(s || '').trim().toLowerCase();

  /* Ayardaki her `fontId` ve her `font` dizisinin İLK ailesi (metin, Çalan Parça, katmanlar,
     çizelge birimleri). Yedek yığındaki aileler (Segoe UI, Roboto…) ve genel aileler sayılmaz. */
  function scan(cfg) {
    const ids = new Set();
    const families = new Set();
    const seen = new Set();
    const M = window.SVFontMeta;
    const visit = (v, depth) => {
      if (!v || typeof v !== 'object' || depth > 12 || seen.has(v)) return;
      seen.add(v);
      if (Array.isArray(v)) { for (const x of v) visit(x, depth + 1); return; }
      for (const k in v) {
        const x = v[k];
        if (k === 'fontId') { if (typeof x === 'string' && x) ids.add(x); }
        else if (k === 'font') {
          const fam = typeof x === 'string' && M && M.primaryFamily ? fold(M.primaryFamily(x)) : '';
          if (fam) families.add(fam);
        }
        else if (x && typeof x === 'object' && k !== 'scenes' && k !== 'presets') visit(x, depth + 1);
      }
    };
    visit(cfg, 0);
    return { ids, families };
  }
  function usedIds(cfg) { return scan(cfg).ids; }
  /* Kimliksiz seçilen aileler de (PC'ye kurulu yazı tipi): kitaplıkta o aile varsa o yüzler */
  function usedFamilies(cfg) { return scan(cfg).families; }

  function register(f) {
    if (registered.has(f.id) || typeof FontFace !== 'function' || !document.fonts) return registered.get(f.id);
    const desc = {
      weight: f.variable && f.weightMax > f.weightMin ? f.weightMin + ' ' + f.weightMax : String(f.weight || 400),
      style: f.italic ? 'italic' : 'normal',
      display: 'block',
    };
    // Değişken yazı tipinin genişlik ekseni (wdth): kanvasın fontStretch'i bu aralıkta seçer
    const M = window.SVFontMeta;
    const wr = M && M.stretchRange ? M.stretchRange(f) : null;
    if (wr) desc.stretch = wr[0] + '% ' + wr[1] + '%';
    const rec = { face: null, status: 'loading', family: f.family };
    try {
      rec.face = new FontFace(f.family, 'url("' + fileUrl(f.id) + '")', desc);
      document.fonts.add(rec.face);
      rec.done = rec.face.load().then(() => { rec.status = 'ok'; notify(); }, () => { rec.status = 'error'; notify(); });
    } catch {
      rec.status = 'error';
      rec.done = Promise.resolve();
    }
    registered.set(f.id, rec);
    return rec;
  }

  function notify() { for (const fn of subs) { try { fn(); } catch { /* dinleyici */ } } }

  /* Ayardaki yazı tiplerini kaydet ve yüklenmelerini bekle (en çok timeoutMs). */
  async function ensure(cfg, timeoutMs) {
    const used = scan(cfg);
    const ids = used.ids;
    if (!ids.size && !used.families.size) return true;
    let all = await fetchList(false);
    if ([...ids].some((id) => !all.some((f) => f.id === id))) all = await fetchList(true);
    const families = new Set(all.filter((f) => ids.has(f.id)).map((f) => fold(f.family)));
    for (const fam of used.families) families.add(fam);
    const waits = [];
    for (const f of all) {
      if (!families.has(fold(f.family))) continue;
      const rec = register(f);
      if (rec && rec.done) waits.push(rec.done);
    }
    if (!waits.length) return true;
    const t = Math.max(0, Number(timeoutMs) || 0);
    if (!t) return Promise.all(waits).then(() => true);
    return Promise.race([Promise.all(waits).then(() => true), new Promise((r) => setTimeout(() => r(false), t))]);
  }

  /* Ayar değişince çağrılır; kullanılan kimlikler ve aileler değişmediyse iş yok. */
  function sync(cfg) {
    lastCfg = cfg;
    const u = scan(cfg);
    const sig = Array.from(u.ids).sort().join('|') + (u.families.size ? '#' + Array.from(u.families).sort().join('|') : '');
    if (sig === lastSig) return;
    lastSig = sig;
    if (sig) ensure(cfg, 0).catch(() => {});
  }

  /* Bir kimliğin durumu: 'ok' | 'loading' | 'missing' | 'error' | '' (liste yok) */
  function status(id) {
    if (!id) return '';
    const r = registered.get(id);
    if (r) return r.status;
    if (!list) return '';
    return list.some((f) => f.id === id) ? 'loading' : 'missing';
  }

  function refresh() {
    return fetchList(true).then((l) => {
      // Silinen yüzler belgeden çıkar; yeniden eklenen kimlik yeniden kaydolur
      for (const [id, rec] of registered) {
        if (!l.some((f) => f.id === id)) {
          try { if (rec.face) document.fonts.delete(rec.face); } catch { /* yok */ }
          registered.delete(id);
        }
      }
      lastSig = '';
      if (lastCfg) sync(lastCfg);
      notify();
      return l;
    });
  }

  const api = { ensure, sync, status, refresh, usedIds, usedFamilies, list: () => list || [], fetchList, fileUrl, listUrl: LIST_URL, onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  window.SVFontRuntime = api;
  // Kitaplık değişince (içe aktarma, silme) bütün pencereler listeyi yeniler
  try {
    if (window.api && typeof window.api.onFontsChanged === 'function') window.api.onFontsChanged(() => { refresh().catch(() => {}); });
    else if (window.exp && typeof window.exp.onFontsChanged === 'function') window.exp.onFontsChanged(() => { refresh().catch(() => {}); });
  } catch { /* köprü yok */ }
})();
