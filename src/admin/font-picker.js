/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ SEÇİCİ (#1176) — Metin ve Çalan Parça katmanları.

   Sıra: son kullanılanlar, içe aktarılanlar (kitaplık), sistem yazı tipleri,
   genel aileler. Her satır kendi yazı tipiyle çizilir (canlı önizleme). Sistem
   listesi yüzlerce aile olabilir: liste sanal, yalnız görünen satırlar DOM'da.
   Arama aile adında, büyük/küçük harf ve Türkçe İ/ı ayrımı olmadan.

   Seçim { font, fontId } verir: `font` her zaman CSS aile dizisi (eski sürüm
   bunu okur), `fontId` yalnız kitaplık yazı tipinde. Dosya sürükleyip bırakmak
   da içe aktarır. Panel denetimi (`control`) eksik yazı tipini uyarı satırıyla
   gösterir ve yerine yenisini seçtirir. */
(function () {
  const P = () => window.SVPanel;
  const M = () => window.SVFontMeta;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const RECENT_KEY = 'sv-font-recent';
  const ROW_H = 30;

  const GENERIC = [
    ['system-ui, -apple-system, Segoe UI, Roboto, sans-serif', 'Sistem'],
    ['Georgia, "Times New Roman", serif', 'Serif'],
    ['ui-monospace, "Cascadia Code", Consolas, monospace', 'Tek Aralıklı'],
    ['Impact, "Arial Black", sans-serif', 'Ağır Başlık'],
    ['"Trebuchet MS", "Segoe UI", sans-serif', 'Yuvarlak'],
  ];

  let lib = null; // kitaplık yüzleri
  let sys = null; // sistem yüzleri
  let sysLoading = null;
  const subs = new Set();
  const notify = () => { for (const fn of subs) { try { fn(); } catch { /* dinleyici */ } } };

  function loadLib(force) {
    if (lib && !force) return Promise.resolve(lib);
    if (!window.api || !window.api.fontLibList) { lib = []; return Promise.resolve(lib); }
    return window.api.fontLibList().then((l) => { lib = Array.isArray(l) ? l : []; notify(); return lib; }, () => { lib = lib || []; return lib; });
  }
  function loadSys(force) {
    if (sys && !force) return Promise.resolve(sys);
    if (sysLoading) return sysLoading;
    if (!window.api || !window.api.fontSysList) { sys = []; return Promise.resolve(sys); }
    sysLoading = window.api.fontSysList(!!force).then((r) => { sys = (r && Array.isArray(r.faces)) ? r.faces : []; notify(); return sys; }, () => { sys = sys || []; return sys; })
      .finally(() => { sysLoading = null; });
    return sysLoading;
  }
  if (window.api && typeof window.api.onFontsChanged === 'function') window.api.onFontsChanged(() => { loadLib(true); });

  const fold = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');

  function readRecent() {
    try { const j = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(j) ? j.filter((x) => x && typeof x.font === 'string').slice(0, 6) : []; } catch { return []; }
  }
  function pushRecent(v) {
    try {
      const list = readRecent().filter((x) => !(x.font === v.font && (x.fontId || '') === (v.fontId || '')));
      list.unshift({ font: v.font, fontId: v.fontId || '', label: v.label || '' });
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
    } catch { /* depolama yok */ }
  }

  /* Seçili değerin adı ve durumu. missing: kitaplık kimliği yok ya da aile
     bu bilgisayarda (sistemde ve kitaplıkta) bulunamadı. */
  function describe(font, fontId) {
    const m = M();
    const fam = m ? m.primaryFamily(font) : '';
    const g = GENERIC.find((x) => x[0] === font);
    if (fontId) {
      if (lib && !lib.some((f) => f.id === fontId)) return { label: fam || tr('İçe aktarılan yazı tipi'), missing: 'library' };
      const f = lib ? lib.find((x) => x.id === fontId) : null;
      return { label: (f && f.family) || fam, missing: '' };
    }
    if (g) return { label: tr(g[1]), missing: '' };
    if (!fam) return { label: tr('Sistem'), missing: '' };
    const lf = fold(fam);
    if (sys && sys.length && !sys.some((f) => fold(f.family) === lf) && !(lib || []).some((f) => fold(f.family) === lf)) return { label: fam, missing: 'system' };
    return { label: fam, missing: '' };
  }

  // Aile listesi: [{ family, faces, source }]
  function families(list, source) {
    const m = M();
    return m ? m.groupFamilies(list || []).map((g) => Object.assign(g, { source })) : [];
  }
  function faceSummary(g) {
    const f = g.faces;
    const v = f.find((x) => x.variable && x.weightMax > x.weightMin);
    if (v) return tr('Değişken') + ' ' + v.weightMin + '–' + v.weightMax;
    return f.length > 1 ? f.length + ' ' + tr('stil') : (f[0] && f[0].style) || '';
  }

  let openMenu = null;
  /* Seçiciyi aç. o: { anchor, font, fontId, weight, onPick({ font, fontId, weight? }) } */
  function open(o) {
    const el = P().el;
    if (openMenu) { openMenu.remove(); openMenu = null; }
    const search = el('input', { class: 'p-in fp-search', type: 'search', placeholder: tr('Yazı tipi ara'), 'aria-label': tr('Yazı tipi ara') });
    const importBtn = el('button', { class: 'btn small', type: 'button', text: tr('İçe Aktar…'), title: tr('TTF, OTF, WOFF ya da WOFF2 dosyası ekle (sürükleyip bırakmak da olur)') });
    const refreshBtn = el('button', { class: 'btn small', type: 'button', text: tr('Yenile'), title: tr('Sistem yazı tiplerini yeniden tara') });
    const scroller = el('div', { class: 'fp-list', role: 'listbox', 'aria-label': tr('Yazı tipleri') });
    const spacer = el('div', { class: 'fp-spacer' });
    const rowsBox = el('div', { class: 'fp-rows' });
    scroller.appendChild(spacer);
    scroller.appendChild(rowsBox);
    const status = el('div', { class: 'fp-status', role: 'status' });
    const menu = el('div', { class: 'sv-menu fp-menu' }, [
      el('div', { class: 'fp-head' }, [search, importBtn, refreshBtn]),
      scroller,
      status,
    ]);
    openMenu = menu;
    let rows = [];

    const pick = (v) => {
      pushRecent(v);
      menu.remove();
      openMenu = null;
      o.onPick({ font: v.font, fontId: v.fontId || '', weight: v.weight });
    };

    function build() {
      const m = M();
      const q = fold(search.value.trim());
      const match = (name) => !q || fold(name).indexOf(q) >= 0;
      rows = [];
      if (o.inherit && !q) rows.push({ label: tr('Metin Katmanıyla Aynı'), font: '', fontId: '', css: '' });
      const recent = readRecent().filter((r) => match(r.label || (m ? m.primaryFamily(r.font) : r.font)));
      if (recent.length && !q) {
        rows.push({ head: tr('Son kullanılanlar') });
        for (const r of recent) rows.push({ label: r.label || describe(r.font, r.fontId).label, font: r.font, fontId: r.fontId, css: r.font });
      }
      const libF = families(lib, 'library').filter((g) => match(g.family));
      rows.push({ head: tr('İçe aktarılan') + (lib ? ' (' + families(lib, 'library').length + ')' : '') });
      if (!libF.length) rows.push({ note: lib && lib.length ? tr('Eşleşen yok') : tr('Henüz yok. "İçe Aktar…" ile ya da dosyayı buraya bırakarak ekleyin.') });
      for (const g of libF) {
        const face = m.pickFace(g.faces, o.weight || 400, false) || g.faces[0];
        rows.push({ label: g.family, meta: faceSummary(g), font: m.cssFamily(g.family), fontId: face.id, css: m.cssFamily(g.family), lib: g });
      }
      const sysF = families(sys, 'system').filter((g) => match(g.family));
      rows.push({ head: tr('Sistem') + (sys ? ' (' + families(sys, 'system').length + ')' : '') });
      if (!sys) rows.push({ note: tr('Sistem yazı tipleri okunuyor…') });
      else if (!sysF.length) rows.push({ note: tr('Eşleşen yok') });
      for (const g of sysF) rows.push({ label: g.family, meta: faceSummary(g), font: m.cssFamily(g.family), fontId: '', css: m.cssFamily(g.family) });
      const gen = GENERIC.filter((x) => match(tr(x[1])));
      if (gen.length) {
        rows.push({ head: tr('Genel') });
        for (const [v, t] of gen) rows.push({ label: tr(t), font: v, fontId: '', css: v });
      }
      spacer.style.height = rows.length * ROW_H + 'px';
      paint();
    }

    function paint() {
      const top = scroller.scrollTop;
      const h = scroller.clientHeight || 320;
      const a = Math.max(0, Math.floor(top / ROW_H) - 4);
      const b = Math.min(rows.length, Math.ceil((top + h) / ROW_H) + 4);
      rowsBox.style.transform = 'translateY(' + a * ROW_H + 'px)';
      rowsBox.textContent = '';
      for (let i = a; i < b; i++) {
        const r = rows[i];
        let node;
        if (r.head) node = el('div', { class: 'fp-hd', text: r.head });
        else if (r.note) node = el('div', { class: 'fp-note', text: r.note });
        else {
          const on = r.font === o.font && (r.fontId || '') === (o.fontId || '');
          const name = el('span', { class: 'fp-name', text: r.label });
          name.style.fontFamily = r.css;
          const kids = [name, el('span', { class: 'fp-meta', text: r.meta || '' })];
          if (r.lib) {
            const x = el('button', { class: 'fp-del', type: 'button', title: tr('Kitaplıktan kaldır'), 'aria-label': tr('Kitaplıktan kaldır') + ': ' + r.label, text: '×' });
            x.addEventListener('click', (e) => { e.stopPropagation(); removeFamily(r.lib); });
            kids.push(x);
          }
          node = el('button', { class: 'fp-row' + (on ? ' on' : ''), type: 'button', role: 'option', 'aria-selected': on ? 'true' : 'false' }, kids);
          node.addEventListener('click', () => pick({ font: r.font, fontId: r.fontId, label: r.label }));
        }
        node.style.height = ROW_H + 'px';
        rowsBox.appendChild(node);
      }
    }

    async function removeFamily(g) {
      for (const f of g.faces) {
        const use = window.api.fontLibUsage ? await window.api.fontLibUsage(f.id) : null;
        const where = use ? (use.current ? [tr('geçerli sahne')] : []).concat(use.scenes || []) : [];
        const msg = where.length
          ? tr('Bu yazı tipi kullanılıyor:') + ' ' + where.slice(0, 6).join(', ') + '. ' + tr('Kaldırırsanız metin yedek yazı tipiyle çizilir.')
          : tr('Yazı tipi kitaplıktan kaldırılacak.');
        const ok = P().confirm ? await P().confirm(msg, { title: tr('Yazı tipi kaldırılsın mı?'), okText: tr('Kaldır'), danger: true, defaultCancel: true }) : true;
        if (!ok) return;
        await window.api.fontLibRemove(f.id);
      }
      await loadLib(true);
      build();
    }

    async function doImport(paths) {
      if (!window.api || !window.api.fontLibImport) return;
      status.textContent = tr('İçe aktarılıyor…');
      const r = await window.api.fontLibImport(paths || null);
      if (!r || r.canceled) { status.textContent = ''; return; }
      await loadLib(true);
      const parts = [];
      if (r.added && r.added.length) parts.push(r.added.length + ' ' + tr('yazı tipi eklendi'));
      if (r.duplicates) parts.push(r.duplicates + ' ' + tr('zaten kitaplıkta'));
      for (const e of r.errors || []) parts.push(e.name + ': ' + errorText(e.error));
      /* Lisans hatırlatması (#1176): içe aktarılan yazı tipi videoya gömülür,
         yayın sayfasına ve yedek makineye kopyalanır. */
      if (r.added && r.added.length) parts.push(tr('Lisansın video, yayın ve yedek makinede kullanıma izin verdiğinden emin olun.'));
      status.textContent = parts.join(' · ');
      build();
    }

    search.addEventListener('input', () => { scroller.scrollTop = 0; build(); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const first = rows.find((r) => r.font); if (first) pick(first); }
    });
    scroller.addEventListener('scroll', paint, { passive: true });
    importBtn.addEventListener('click', () => doImport(null));
    refreshBtn.addEventListener('click', () => { sys = null; status.textContent = tr('Sistem yazı tipleri okunuyor…'); build(); loadSys(true).then(() => { status.textContent = ''; build(); }); });
    menu.addEventListener('dragover', (e) => { e.preventDefault(); menu.classList.add('drop'); });
    menu.addEventListener('dragleave', () => menu.classList.remove('drop'));
    menu.addEventListener('drop', (e) => {
      e.preventDefault();
      menu.classList.remove('drop');
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      const paths = files.map((f) => (window.api && window.api.pathForFile ? window.api.pathForFile(f) : '')).filter(Boolean);
      if (paths.length) doImport(paths);
    });

    const r = o.anchor && o.anchor.getBoundingClientRect ? o.anchor.getBoundingClientRect() : { left: 80, bottom: 80 };
    if (window.SVSceneShell && window.SVSceneShell.placeMenu) window.SVSceneShell.placeMenu(menu, r.left, r.bottom + 4);
    else { menu.style.left = r.left + 'px'; menu.style.top = r.bottom + 4 + 'px'; document.body.appendChild(menu); }
    // Ekran kenarına yapışmasın: her yanda en az 12 px (ortak yerleştirici 8 px bırakıyor)
    try {
      const mr = menu.getBoundingClientRect();
      const left = Math.max(12, Math.min(mr.left, window.innerWidth - mr.width - 12));
      const top = Math.max(12, Math.min(mr.top, window.innerHeight - mr.height - 12));
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
    } catch { /* ölçü yok */ }
    build();
    Promise.all([loadLib(false), loadSys(false)]).then(() => { if (menu.isConnected) build(); });
    // Seçili satıra kaydır
    const at = rows.findIndex((x) => x.font === o.font && (x.fontId || '') === (o.fontId || '') && !x.head);
    if (at > 6) scroller.scrollTop = (at - 3) * ROW_H;
    setTimeout(() => { try { search.focus(); } catch { /* yok */ } }, 0);
    return menu;
  }

  function errorText(code) {
    return tr({
      TYPE: 'yazı tipi dosyası değil (TTF, OTF, WOFF, WOFF2)',
      SIZE: 'dosya boş ya da 32 MB sınırını aşıyor',
      READ: 'dosya okunamadı',
    }[code] || 'eklenemedi');
  }

  /* Panel denetimi: düğme (seçili ad kendi yazı tipiyle) + eksikse uyarı.
     o: { label, get() → { font, fontId }, set({ font, fontId }), weight() } */
  function control(o) {
    const el = P().el;
    const btn = el('button', { class: 'p-in fp-btn', type: 'button', 'aria-haspopup': 'listbox' });
    const warn = el('div', { class: 'fp-warn', role: 'note' });
    const wrap = el('div', { class: 'fp-ctrl' }, [btn, warn]);
    const render = () => {
      const v = o.get() || {};
      const d = o.inherit && !v.font ? { label: tr('Metin Katmanıyla Aynı'), missing: '' } : describe(v.font, v.fontId);
      btn.textContent = d.label;
      btn.style.fontFamily = v.font || '';
      btn.title = tr('Yazı tipini değiştir');
      if (d.missing) {
        warn.textContent = d.missing === 'library'
          ? tr('İçe aktarılan yazı tipi bu bilgisayarda yok; yedek yazı tipiyle çiziliyor. Dosyayı yeniden içe aktarın ya da başka bir yazı tipi seçin.')
          : tr('Bu yazı tipi bu bilgisayarda yüklü değil; yedek yazı tipiyle çiziliyor.');
        warn.hidden = false;
      } else { warn.textContent = ''; warn.hidden = true; }
    };
    btn.addEventListener('click', () => {
      const v = o.get() || {};
      open({ anchor: btn, font: v.font, fontId: v.fontId, inherit: o.inherit, weight: o.weight ? o.weight() : 400, onPick: (pv) => { o.set(pv); render(); } });
    });
    const unsub = (() => { const fn = () => { if (!btn.isConnected) { subs.delete(fn); return; } render(); }; subs.add(fn); return fn; })();
    void unsub;
    render();
    // İlk açılışta listeler yoksa arka planda yüklenir; gelince uyarı güncellenir
    loadLib(false);
    if (!sys) loadSys(false);
    const row = P().row(tr(o.label), wrap);
    if (row && row.setAttribute) row.setAttribute('data-anchor', String(o.label).slice(0, 80));
    return row;
  }

  /* Seçili kitaplık yüzü (kalınlık kaydırıcısının adımı için) */
  function libFace(fontId) {
    return fontId && lib ? lib.find((f) => f.id === fontId) || null : null;
  }

  window.SVFontPicker = { open, control, describe, libFace, GENERIC, loadLib, loadSys, _rows: () => (openMenu ? Array.from(openMenu.querySelectorAll('.fp-row .fp-name')).map((n) => n.textContent) : []) };
})();
