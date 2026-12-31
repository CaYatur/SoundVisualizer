/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MOBİL ARAYÜZ KABUĞU (docs/android/PLAN.md Faz 3.2, onaylı taslaklar 1, 11, 13).

   Ayrı bir sayfa yok: arayüz, masaüstündeki görselleştirici sayfasının ÜSTÜNE
   kurulur (D2: tek motor). Sahne motorun kendi tuvali; kabuk yalnız üst bilgiyi,
   sahne kartını, sahne şeridini, alt gezinmeyi ve alttan açılan sayfaları çizer.

   - Metinler Türkçe yazılır; src/shared/i18n.js sayfadaki metni kendiliğinden
     çeviriyor (İngilizce karşılıkları orada).
   - Renkler temadan (src/shared/ui-themes.js, ayarın `ui.theme`'i; masaüstündeki anahtar).
   - Tam ekranda, sistem PiP'inde ve yüzen pencerede kabuk gizlenir.
   - Geri tuşu önce açık sayfayı kapatır, sonra tam ekrandan çıkar; en son
     uygulamayı arkaya alır (motor ve ses sürer; Activity kapatılmaz).
   - Ekran kenarı boşlukları (çentik, sistem çubukları) uygulamadan gelir.

   Sekmelerin içeriği sonraki adımlarda `SVShell.tab(id, render)` ile eklenir. */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const env = window.__SV_ANDROID || {};
  if (String(env.page || '').indexOf('src/visualizer/') !== 0) return;

  const SOURCE_NAMES = {
    capture: 'Sistem sesi', mic: 'Mikrofon', visualizer: 'Çıkış karışımı', player: 'Çalar', pc: 'PC sesi', timeline: 'Zaman çizelgesi sesi',
  };
  const TABS = [
    { id: 'scene', icon: 'image', label: 'Sahne' },
    // Yalnız hedef PC iken (PC bağlantısı, src/mobile/shell-live.js)
    { id: 'live', icon: 'bolt', label: 'Canlı', pc: true },
    { id: 'layers', icon: 'layers', label: 'Katmanlar' },
    { id: 'library', icon: 'library', label: 'Kitaplık' },
    { id: 'audio', icon: 'speaker', label: 'Ses' },
    { id: 'settings', icon: 'gear', label: 'Ayarlar' },
  ];
  const renderers = {};

  /* ready: ayar yüklenene kadar kabuk gizli. Yoksa açılışta bir an varsayılan tema
     ve boş sahne şeridi görünürdü (neon kullanan biri önce CaYaDev'i görüyordu). */
  const state = { tab: 'scene', ready: false, fullscreen: false, pip: false, floating: false, level: 0, source: null };
  let root = null;
  let refs = {};

  function h(tag, attrs, kids) {
    const n = document.createElement(tag);
    for (const k of Object.keys(attrs || {})) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of [].concat(kids || [])) if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    return n;
  }
  function icon(name) {
    const I = window.SVIcons;
    return I && I.has(name) ? I.el(name) : h('span', { class: 'svi' });
  }

  const A = () => window.SVAndroid;
  const cfg = () => (A() && A().config.get()) || null;

  // ---- Tema ----
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const T = window.SVUiThemes;
    if (!T) return;
    const c = cfg();
    if (!c) return; // ayar gelmeden tema seçilmez (:root zaten CaYaDev)
    const id = T.normalizeId(c.ui && c.ui.theme);
    // WebView gece kipini izlemiyor (ölçüldü: koyu cihazda da "açık" diyor); tercih uygulamadan gelir
    const sys = A() && A().systemDark ? A().systemDark() : null;
    const dark = sys != null ? sys : (darkQuery ? darkQuery.matches : true);
    // Her ayar değişiminde 70 değişken yazılıp bütün sayfanın stili yeniden hesaplanıyordu
    const key = id + '|' + dark;
    if (key === themeKey) return;
    themeKey = key;
    T.apply(document, id, dark, false);
  }
  let themeKey = '';
  /* Eski sürümlerden kalan CaYaDev seçimi bir kez "Cihaz varsayılanı"na döner (masaüstünün
     varsayılanı). Bundan sonra elle seçilen ya da yedekten gelen tema olduğu gibi kalır. */
  /* Telefonun varsayılan kare sınırı 30: ekran hızında çizmek telefonu ısıtıp kasıyordu. Eski
     kayıtlardaki "ekran" değeri bir kez 30 olur; Ayarlar'dan yeniden seçilebilir. */
  function migratePerf() {
    const KEY = 'sv-perf-default-v1';
    try {
      if (localStorage.getItem(KEY)) return;
      localStorage.setItem(KEY, '1');
    } catch (e) { return; }
    // Telefonun kendi ayarı: hedef PC iken cfg() PC'nin ayarıdır, sınır oraya yazılmamalı
    const c = A().config.local();
    if (c && c.power && !c.power.fpsCap) A().config.patchLocal({ power: Object.assign({}, c.power, { fpsCap: 30 }) });
  }
  function migrateTheme() {
    const KEY = 'sv-theme-default-v2';
    try {
      if (localStorage.getItem(KEY)) return;
      localStorage.setItem(KEY, '1');
    } catch (e) { return; }
    const c = cfg();
    if (c && c.ui && c.ui.theme === 'cayadev') A().config.patch({ ui: Object.assign({}, c.ui, { theme: 'system' }) });
  }

  // ---- Görünürlük ----
  function updateVisibility() {
    if (!root) return;
    root.classList.toggle('hidden', !state.ready || state.fullscreen || state.pip || state.floating);
  }
  function setFullscreen(on) {
    state.fullscreen = !!on;
    if (on) closeSheet();
    updateVisibility();
  }

  // ---- Sayfalar ----
  /* Bir sekmenin içeriği bir sayfa YIĞINI: kök sayfa (ör. katman listesi) ve onun
     üstüne açılanlar (katman ayarları, katman ekle). Geri tuşu önce üstteki sayfayı
     kapatır. Sayfa: { title, render(body, ctx), actions?(slot, ctx), onConfig?(ctx) }.
     onConfig: ayar başka yerden değişti (Otomatik VJ, sahne çağırma); sayfa
     kendini yenileyip yenilemeyeceğine kendisi karar verir. */
  let stack = [];
  const ctx = {
    get foot() { return refs.sheetParts ? refs.sheetParts.foot : null; },
    close: () => closeSheet(),
    push: (page) => { stack.push(page); showPage(); },
    pop: () => { if (stack.length > 1) { leave(stack.pop()); showPage(); } },
    refresh: () => showPage(),
    depth: () => stack.length,
    get top() { return stack[stack.length - 1] || null; },
  };
  /* DIŞARIDAN GELEN YENİLEME (PC'deki değişiklik, bağlantı durumu, ses kaynağı): sayfa baştan
     çizilir. Parmak bir denetimin üstündeyken ya da bir metin alanı yazılırken çizilirse
     kaydırıcı elden kaçar, klavye kapanır; bu yüzden bırakılınca çizilir. Sayfanın kendi
     düğmeleri ctx.refresh ile hemen çizer. */
  let held = false;
  let softPage = null;
  function typing() {
    const el = document.activeElement;
    if (!el || !refs.sheet || !refs.sheet.contains(el)) return false;
    return el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(el.type || 'text'));
  }
  function softRefresh(page) {
    const top = ctx.top;
    if (!top || (page && page !== top && page !== top.src)) return;
    if (held || typing()) { softPage = top; return; }
    softPage = null;
    showPage();
  }
  function flushSoft() {
    if (!softPage || held || typing()) return;
    const p = softPage;
    softPage = null;
    if (p === ctx.top) showPage();
  }
  function watchHolds() {
    document.addEventListener('pointerdown', (e) => { if (refs.sheet && refs.sheet.contains(e.target)) held = true; }, true);
    // Düğmenin kendi tıklaması önce işlensin
    const up = () => { if (!held) return; held = false; setTimeout(flushSoft, 0); };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('blur', up);
    document.addEventListener('focusout', () => setTimeout(flushSoft, 0), true);
  }
  /* MIDI düğmesi çevrilirken ayar saniyede yirmi kez yazılır: motor her değeri hemen alır,
     açık sayfa en çok 0,3 saniyede bir yeniden çizilir. */
  let quiet = false;
  let quietTimer = 0;
  function quietly(fn) { quiet = true; try { fn(); } finally { quiet = false; } }
  // onConfig bu görünümü alır: refresh yukarıdaki kurala uyar, geri kalanı ctx ile aynı
  const softCtx = Object.create(ctx, { refresh: { value: () => softRefresh() } });
  // Sayfa kapanırken kendi işini bırakır (ör. okunmuş yedeğin geçici dosyaları)
  function leave(page) { if (page && page.onLeave) { try { page.onLeave(); } catch (e) { console.error('[shell]', e); } } }
  function pageOf(id) {
    const tab = TABS.find((t) => t.id === id);
    const r = renderers[id];
    if (typeof r === 'function') return { title: tab.label, render: r };
    if (r && typeof r === 'object') return Object.assign({ title: tab.label, src: r }, r);
    return { title: tab.label, render: (body) => body.appendChild(h('div', { class: 'hint', text: 'Bu bölüm henüz hazır değil.' })) };
  }
  function openTab(id) {
    state.tab = id;
    for (const b of refs.navButtons) {
      const on = b.dataset.tab === id;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    if (id === 'scene') { closeSheet(); return; }
    openSheetWith(pageOf(id));
  }
  /* Sayfayı yeni bir alttan açılan sayfada açar (sekme ya da sekme dışı sayfa). */
  function openSheetWith(page) {
    const label = typeof page.title === 'function' ? page.title() : page.title;
    const backBtn = h('button', { class: 'iconbtn plain', 'aria-label': 'Geri', title: 'Geri', onclick: () => ctx.pop() }, [icon('chevron-left')]);
    const lead = h('div', { class: 'sheet-lead' });
    const title = h('h2');
    const sub = h('div', { class: 'sheet-sub' });
    const actions = h('div', { class: 'sheet-actions' });
    const body = h('div', { class: 'sheet-body' });
    const foot = h('div', { class: 'sheet-foot' });
    const sheet = h('section', { class: 'sheet live', 'aria-label': label }, [
      h('div', { class: 'grabber' }),
      h('div', { class: 'sheet-head' }, [backBtn, lead, h('div', { class: 'sheet-titles' }, [title, sub]), actions]),
      body,
      foot,
    ]);
    // Açık sayfalar kapanır: kamera, dinleme ve zamanlayıcılar sekme değişince de bırakılsın
    stack.splice(0).reverse().forEach(leave);
    if (refs.sheet) refs.sheet.remove();
    refs.sheet = sheet;
    refs.sheetParts = { backBtn, lead, title, sub, actions, body, foot };
    root.insertBefore(sheet, refs.nav);
    stack = [page];
    showPage();
    root.classList.add('has-sheet');
  }
  function showPage() {
    const p = refs.sheetParts;
    const page = stack[stack.length - 1];
    if (!p || !page) return;
    const fresh = page !== shown;
    const keep = fresh ? 0 : p.body.scrollTop;
    // Yatay kayan sekmeler de yerinde kalır (dokununca sıra başa dönüyordu)
    const strips = fresh ? [] : Array.from(p.body.querySelectorAll('.tabs, .pills')).map((el) => ({ n: el.children.length, left: el.scrollLeft }));
    shown = page;
    if (fresh) guardTaps();
    // Sayfa boyu (taslak 2/3/4): liste alttan üçte iki, ayarlar daha uzun, ekleme tam boy
    refs.sheet.dataset.size = page.size || 'normal';
    root.classList.toggle('sheet-full', page.size === 'full' || page.size === 'screen');
    // Zaman çizelgesi altta yerleşik: sahne üstte görünür, gezinme ve şerit gizli (shell.css)
    root.classList.toggle('sheet-dock', page.size === 'dock');
    p.backBtn.hidden = stack.length < 2;
    p.title.textContent = typeof page.title === 'function' ? page.title() : page.title;
    const sub = page.subtitle ? (typeof page.subtitle === 'function' ? page.subtitle() : page.subtitle) : '';
    p.sub.textContent = sub || '';
    p.sub.hidden = !sub;
    for (const k of ['lead', 'actions', 'body', 'foot']) p[k].textContent = '';
    // Gövde sayfalar arasında ortak: önceki sayfanın sınıfı kalmasın (çizelgenin tl-dock'u kaydırmayı kapatıyordu)
    p.body.className = 'sheet-body';
    if (page.lead) page.lead(p.lead, ctx);
    p.lead.hidden = !p.lead.firstChild;
    if (page.actions) page.actions(p.actions, ctx);
    page.render(p.body, ctx);
    p.foot.hidden = !p.foot.firstChild;
    // Aynı sayfa yeniden çizildiyse kaydırma yeri korunur (düğmeye basınca başa atlamasın)
    p.body.scrollTop = keep;
    Array.from(p.body.querySelectorAll('.tabs, .pills')).forEach((el, i) => {
      if (strips[i] && strips[i].n === el.children.length) el.scrollLeft = strips[i].left;
    });
    syncCovered();
  }
  /* Sayfa sahneyi tümüyle örtüyor mu (dik telefonda tam sayfalar; yan panel örtmez). */
  function syncCovered() {
    const r = refs.sheet ? refs.sheet.getBoundingClientRect() : null;
    const on = !!r && r.width >= window.innerWidth * 0.95 && r.height >= window.innerHeight * 0.9;
    if (A() && A().setStageCovered) A().setStageCovered(on);
    if (A() && A().setSheetOpen) A().setSheetOpen(!!refs.sheet);
  }
  let shown = null;
  /* Yeni sayfa açılınca yarım saniye dokunuş alınmaz. Çift dokunuşla açılan sayfada tarayıcının
     ikinci dokunuştan ürettiği tıklama, parmağın altına gelen ayara düşüyordu. */
  const TAP_GUARD_MS = 500;
  let guardTimer = 0;
  function guardTaps() {
    const sheet = refs.sheet;
    if (!sheet) return;
    sheet.classList.add('tap-guard');
    clearTimeout(guardTimer);
    guardTimer = setTimeout(() => sheet.classList.remove('tap-guard'), TAP_GUARD_MS);
  }

  /* Onay penceresi. WebView'in yerel confirm'ü sayfayı (motoru da) bekletiyordu;
     bu, kabuğun içinde. Promise<boolean>. */
  /* alertOnly: yalnız bilgi (hata, sonuç). Vazgeç düğmesi çizilmez; tek Tamam. */
  function confirmBox(text, okText, danger, alertOnly) {
    return new Promise((resolve) => {
      const cancel = () => done(false);
      const done = (v) => {
        const i = dialogs.indexOf(cancel);
        if (i >= 0) dialogs.splice(i, 1);
        box.remove();
        resolve(v);
      };
      const ok = h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), text: okText || 'Tamam', onclick: () => done(true) });
      const box = h('div', { class: 'dialog-scrim live', role: 'presentation', onclick: (e) => { if (e.target === box) done(false); } }, [
        h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': text }, [
          h('div', { class: 'dialog-text', text }),
          h('div', { class: 'btn-row' }, alertOnly ? [ok] : [h('button', { class: 'btn ghost', text: 'Vazgeç', onclick: () => done(false) }), ok]),
        ]),
      ]);
      dialogs.push(cancel);
      root.appendChild(box);
      ok.focus();
    });
  }
  /* Metin sorma (window.prompt yerine; o da yerel pencere). Ad girme gibi kısa metinler.
     Promise<metin | null>; boş metin null. allowEmpty: boş metin de geçerli yanıt ('' döner),
     null yalnız Vazgeç (arama kutuları: boş = hepsi). */
  function promptBox(title, value, okText, allowEmpty) {
    return new Promise((resolve) => {
      const cancel = () => done(null);
      const done = (v) => {
        const i = dialogs.indexOf(cancel);
        if (i >= 0) dialogs.splice(i, 1);
        box.remove();
        const text = v == null ? null : String(v).trim();
        resolve(text || (allowEmpty && text === '' ? '' : null));
      };
      const input = h('input', { type: 'text', class: 'field', 'aria-label': title || '', maxlength: '80', value: value || '' });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(input.value); });
      const box = h('div', { class: 'dialog-scrim live', role: 'presentation', onclick: (e) => { if (e.target === box) done(null); } }, [
        h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' }, [
          title ? h('div', { class: 'dialog-text', text: title }) : null,
          input,
          h('div', { class: 'btn-row' }, [
            h('button', { class: 'btn ghost', text: 'Vazgeç', onclick: () => done(null) }),
            h('button', { class: 'btn primary', text: okText || 'Tamam', onclick: () => done(input.value) }),
          ]),
        ]),
      ]);
      dialogs.push(cancel);
      root.appendChild(box);
      input.focus();
      input.select();
    });
  }

  /* Seçenek listesi (açılır seçim kutusu yerine). WebView uygulama bağlamıyla kuruluyor
     (yüzen pencere için Activity dışında); bu yüzden <select> için Android seçicisi
     hiç açılmıyordu (ölçüldü: dokununca kutu odaklanıyor, pencere gelmiyor). Liste kabuğun
     içinde: geri tuşu ve dışına dokunma kapatır. Promise<seçilen değer | null>. */
  function chooseBox(title, options, value) {
    return new Promise((resolve) => {
      const cancel = () => done(null);
      const done = (v) => {
        const i = dialogs.indexOf(cancel);
        if (i >= 0) dialogs.splice(i, 1);
        box.remove();
        resolve(v);
      };
      let current = null;
      const items = (options || []).map(([v, t]) => {
        const on = String(v) === String(value);
        const b = h('button', { class: 'choice' + (on ? ' on' : ''), role: 'option', 'aria-selected': on ? 'true' : 'false', 'data-v': String(v), onclick: () => done(String(v)) }, [
          h('span', { class: 'grow-text', text: t }),
          on ? icon('check') : null,
        ]);
        if (on) current = b;
        return b;
      });
      const list = h('div', { class: 'choice-list', role: 'listbox', 'aria-label': title || '' }, items);
      const box = h('div', { class: 'dialog-scrim live', role: 'presentation', onclick: (e) => { if (e.target === box) done(null); } }, [
        h('div', { class: 'dialog choose', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' }, [
          title ? h('div', { class: 'dialog-text', text: title }) : null,
          list,
        ]),
      ]);
      dialogs.push(cancel);
      root.appendChild(box);
      if (current) { current.scrollIntoView({ block: 'center' }); current.focus(); }
    });
  }
  /* Renk seçici (input type=color yerine; o da Android penceresini açamıyordu).
     Ton, doygunluk ve parlaklık kaydırıcıları, renk kodu ve hazır renkler (masaüstünün
     renk şablonlarından). Sürüklerken onLive canlı uygular; Vazgeç ilk rengi geri koyar.
     Promise<'#rrggbb' | null>. */
  const hexRe = /^#?([0-9a-f]{6})$/i;
  function hexToHsv(hex) {
    const m = hexRe.exec(String(hex || '').trim());
    const n = m ? parseInt(m[1], 16) : 0xffffff;
    const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let hh = 0;
    if (d) hh = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: (hh * 60 + 360) % 360, s: max ? d / max : 0, v: max };
  }
  function hsvToHex(c) {
    const f = (k) => { const x = (k + c.h / 60) % 6; return c.v - c.v * c.s * Math.max(0, Math.min(x, 4 - x, 1)); };
    return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  }
  function quickColors() {
    const out = [];
    for (const p of (window.SV && window.SV.GRADIENT_PRESETS) || []) {
      for (const c of (p && p.colors) || []) {
        const k = String(c).toLowerCase();
        if (hexRe.test(k) && out.indexOf(k) < 0) out.push(k);
        if (out.length >= 24) return out;
      }
    }
    return out;
  }
  function colorBox(title, value, onLive) {
    return new Promise((resolve) => {
      const first = hexRe.test(String(value || '')) ? ('#' + hexRe.exec(value)[1]).toLowerCase() : '#ffffff';
      const c = hexToHsv(first);
      const cancel = () => done(null);
      const done = (v) => {
        const i = dialogs.indexOf(cancel);
        if (i >= 0) dialogs.splice(i, 1);
        box.remove();
        if (v == null && onLive && hsvToHex(c) !== first) onLive(first);
        resolve(v);
      };
      const preview = h('div', { class: 'color-preview', 'aria-hidden': 'true' });
      const code = h('input', { type: 'text', class: 'field mono', 'aria-label': 'Renk', maxlength: '7', spellcheck: 'false', autocapitalize: 'off' });
      const mk = (label, max, key, scale) => {
        const input = h('input', { type: 'range', min: '0', max: String(max), step: '1', 'aria-label': label });
        input.addEventListener('input', () => { c[key] = +input.value / scale; paint(true); });
        return { input, scale, key, row: h('div', { class: 'ctl-row col' }, [h('div', { class: 'ctl-label', text: label }), input]) };
      };
      const sliders = [mk('Renk Tonu', 360, 'h', 1), mk('Doygunluk', 100, 's', 100), mk('Parlaklık', 100, 'v', 100)];
      sliders[0].input.style.setProperty('--track', 'linear-gradient(90deg, ' + [0, 60, 120, 180, 240, 300, 360].map((x) => hsvToHex({ h: x % 360, s: 1, v: 1 })).join(', ') + ')');
      function paint(live, fromCode) {
        const hex = hsvToHex(c);
        preview.style.background = hex;
        if (!fromCode) code.value = hex;
        for (const s of sliders) {
          s.input.value = String(Math.round(c[s.key] * s.scale));
          s.input.style.setProperty('--p', (c[s.key] * s.scale / (+s.input.max) * 100) + '%');
        }
        // İzlerin renkleri seçilen renkten (CSS'te renk değeri yok, değişkenle)
        sliders[1].input.style.setProperty('--track', 'linear-gradient(90deg, ' + hsvToHex({ h: c.h, s: 0, v: c.v }) + ', ' + hsvToHex({ h: c.h, s: 1, v: c.v }) + ')');
        sliders[2].input.style.setProperty('--track', 'linear-gradient(90deg, ' + hsvToHex({ h: 0, s: 0, v: 0 }) + ', ' + hsvToHex({ h: c.h, s: c.s, v: 1 }) + ')');
        if (live && onLive) onLive(hex);
      }
      code.addEventListener('input', () => {
        if (!hexRe.test(code.value.trim())) return;
        Object.assign(c, hexToHsv(code.value));
        paint(true, true);
      });
      const swatches = quickColors().map((hex) => h('button', {
        class: 'qcolor', 'aria-label': hex, style: 'background:' + hex,
        onclick: () => { Object.assign(c, hexToHsv(hex)); paint(true); },
      }));
      const box = h('div', { class: 'dialog-scrim live', role: 'presentation', onclick: (e) => { if (e.target === box) done(null); } }, [
        h('div', { class: 'dialog color-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Renk' }, [
          title ? h('div', { class: 'dialog-text', text: title }) : null,
          h('div', { class: 'color-head' }, [preview, code]),
        ].concat(sliders.map((s) => s.row), swatches.length ? [
          h('div', { class: 'section-label', text: 'Hazır renkler' }),
          h('div', { class: 'qcolors' }, swatches),
        ] : [], [
          h('div', { class: 'btn-row' }, [
            h('button', { class: 'btn ghost', text: 'Vazgeç', onclick: () => done(null) }),
            h('button', { class: 'btn primary', text: 'Tamam', onclick: () => done(hsvToHex(c)) }),
          ]),
        ])),
      ]);
      paint(false);
      dialogs.push(cancel);
      root.appendChild(box);
    });
  }
  const dialogs = [];
  /* Kabuğa açılan özel pencere (ilk açılış karşılaması ve turu, #1118). Düğüm `.dialog-scrim`
     taşımalı: geri tuşu en üstteki pencereyi kapatır ve onCancel'ı çağırır. Dönen işlev
     pencereyi sessizce kaldırır. */
  function overlay(node, onCancel) {
    if (!root || !node) return () => {};
    const remove = () => {
      const i = dialogs.indexOf(cancel);
      if (i >= 0) dialogs.splice(i, 1);
      node.remove();
    };
    const cancel = () => { remove(); if (onCancel) onCancel(); };
    dialogs.push(cancel);
    root.appendChild(node);
    return remove;
  }
  function closeDialog() {
    const open = root && root.querySelector('.dialog-scrim');
    if (!open) return false;
    const f = dialogs.pop();
    if (f) f(); else open.remove();
    return true;
  }
  function closeSheet() {
    if (refs.sheet) { refs.sheet.remove(); refs.sheet = null; refs.sheetParts = null; }
    stack.slice().reverse().forEach(leave);
    stack = [];
    if (root) root.classList.remove('has-sheet', 'sheet-full', 'sheet-dock', 'tl-tall');
    syncCovered();
    if (refs.navButtons && state.tab !== 'scene') {
      state.tab = 'scene';
      for (const b of refs.navButtons) b.classList.toggle('on', b.dataset.tab === 'scene');
    }
  }

  /* Geri tuşu: true dönerse kabuk karşıladı. */
  function back() {
    if (closeDialog()) return true;
    if (refs.sheet && stack.length > 1) { ctx.pop(); return true; }
    if (refs.sheet) { closeSheet(); return true; }
    if (state.fullscreen) { setFullscreen(false); return true; }
    return false;
  }

  /* Tutamaçtan sürükleme. Satır parmakla birlikte kayar; bırakınca yeni yer satır
     yüksekliğine göre hesaplanır. touch-action: none ve pointer capture olmadan
     tarayıcı dikey kaydırmayı alıp pointercancel gönderiyor. */
  function dragRow(grip, row, onMove) {
    grip.svMove = onMove; // kumandayla sıralama (shell-keys.js)
    grip.addEventListener('pointerdown', (e) => {
      const box = row.parentNode;
      if (!box) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const rows = Array.from(box.children);
      const from = rows.indexOf(row);
      const pitch = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.getBoundingClientRect().height;
      const y0 = e.clientY;
      let to = from;
      row.classList.add('dragging');
      const move = (ev) => {
        const dy = ev.clientY - y0;
        row.style.transform = 'translateY(' + dy + 'px)';
        to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / Math.max(1, pitch))));
        rows.forEach((r, k) => {
          if (r === row) return;
          let shift = 0;
          if (from < to && k > from && k <= to) shift = -pitch;
          if (from > to && k < from && k >= to) shift = pitch;
          r.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
        });
      };
      const end = (ev) => {
        grip.removeEventListener('pointermove', move);
        grip.removeEventListener('pointerup', end);
        grip.removeEventListener('pointercancel', end);
        rows.forEach((r) => { r.style.transform = ''; });
        row.classList.remove('dragging');
        if (ev.type === 'pointercancel' || to === from) return;
        onMove(from, to);
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', end);
      grip.addEventListener('pointercancel', end);
    });
  }

  // ---- Sahne ----
  function scenes() {
    const c = cfg();
    return c && Array.isArray(c.scenes) ? c.scenes : [];
  }
  /* Sahne grubu (src/shared/scene-groups.js): bu telefonun görünümü, ayar değil. Boş: bütün sahneler.
     Ana ekran şeridi, Kitaplık ve Canlı aynı seçimi kullanır. */
  const GROUP_KEY = 'sv-shell-scene-group';
  function sceneGroup() {
    const G = window.SVSceneGroups;
    let id = '';
    try { id = localStorage.getItem(GROUP_KEY) || ''; } catch (e) { /* depo yok */ }
    return G && G.list(cfg()).some((g) => g.id === id) ? id : '';
  }
  function shownScenes() {
    const id = sceneGroup();
    return id ? window.SVSceneGroups.scenesOf(cfg(), id) : scenes();
  }
  /* Grup seçme düğmesi. Listenin sonundaki satır düzenleme sayfasını açar (shell-groups.js). Tek
     grup varken yalnız `manage` isteyen sayfada (Kitaplık) çizilir ve doğrudan düzenlemeye gider. */
  function groupButton(pg, manage) {
    const G = window.SVSceneGroups;
    const gs = G ? G.list(cfg()) : [];
    const edit = () => { if (window.SVShellGroups) pg.push(window.SVShellGroups.page()); };
    if (gs.length < 2) return manage ? h('button', { class: 'btn', onclick: edit }, [icon('folder'), 'Sahne grupları']) : null;
    const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    const names = gs.map((g, i) => [g.id, g.name || tr('Grup') + ' ' + G.letter(i)]);
    const cur = sceneGroup();
    const label = cur ? names.find((n) => n[0] === cur)[1] : tr('Tüm sahneler');
    return h('button', { class: 'select-btn scene-group', 'aria-haspopup': 'listbox', 'aria-label': tr('Sahne grupları') + ': ' + label, onclick: () => {
      chooseBox('Sahne grupları', [['', tr('Tüm sahneler')]].concat(names, [['#edit', tr('Grupları düzenle…')]]), sceneGroup()).then((v) => {
        if (v == null) return;
        if (v === '#edit') { edit(); return; }
        try { localStorage.setItem(GROUP_KEY, v); } catch (e) { /* depo yok */ }
        renderScenes();
        pg.refresh();
      });
    } }, [h('span', { class: 'grow-text', text: label }), icon('chevron-down')]);
  }
  function activeScene() {
    const c = cfg();
    const id = c && c._activeSceneId;
    return scenes().find((s) => s && s.id === id) || null;
  }
  /* Sahneyi çağırır (panelin timeline-target.js loadScene'i): sahneye ait
     anahtarlar sahnedekiyle, sahnede olmayanlar varsayılanla. */
  function recallScene(sc) {
    const c = cfg();
    const S = window.SVSchema;
    if (!c || !sc || !S) return;
    A().config.set(window.SVSolo.withScene(c, sc, S.SCENE_KEYS, window.SV && window.SV.defaultConfig ? window.SV.defaultConfig() : {}));
    grabSceneThumb(sc.id);
  }
  /* SAHNENİN KÜÇÜK RESMİ (masaüstündeki grabSceneThumb, src/admin/admin.js): sahne açılınca,
     kaydedilince ya da güncellenince sahnenin kendi görüntüsünden 240x135 bir kare. Mod
     resmi sahnenin renklerini ve katmanlarını göstermiyordu (yanlış görünüyordu). Ayara
     girmiyor: tarayıcı deposunda, sahne başına ~10 KB. Geçiş sürerken iki sahnenin karışımı
     çekilmesin diye geçiş bitene dek beklenir; sahne değiştiyse çekilmez. Kare motorun çizdiği
     animasyon karesinde alınır (WebGL tuvalleri kareden sonra temizleniyor). */
  const SCENE_THUMB = 'sv-scene-thumb:';
  function sceneShot(id) {
    try { return localStorage.getItem(SCENE_THUMB + id) || ''; } catch (e) { return ''; }
  }
  /* now: kaydedilen/güncellenen görünüm zaten ekranda, beklemeden çekilir (kutu bir an bile
     mod resmini göstermesin); sahne açılınca geçiş bitene dek beklenir. */
  function grabSceneThumb(id, tries, now) {
    setTimeout(() => {
      const c = cfg();
      if (!c || c._activeSceneId !== id) return;
      const st = window.SVStage && window.SVStage.stack ? window.SVStage.stack() : null;
      if (st && st.trans) { if ((tries || 0) < 40) grabSceneThumb(id, (tries || 0) + 1); return; }
      requestAnimationFrame(() => {
        if ((cfg() || {})._activeSceneId !== id) return;
        const stage = document.getElementById('stage');
        // TV açıkken telefonun sahnesi boş: TV'nin küçük resmi kullanılır (shell-display.js)
        const tv = document.getElementById('sv-out-shot');
        const list = tv && !tv.hidden && tv.naturalWidth ? [tv] : (stage ? stage.querySelectorAll('canvas') : []);
        if (!list.length) return;
        const cv = document.createElement('canvas');
        cv.width = 240;
        cv.height = 135;
        const g = cv.getContext('2d');
        g.fillStyle = '#000';
        g.fillRect(0, 0, cv.width, cv.height);
        list.forEach((n) => {
          const nw = n.naturalWidth || n.width, nh = n.naturalHeight || n.height;
          if (!nw || !nh || n.style.display === 'none') return;
          // Tuval sahnenin oranında değilse ortası (telefon dik tutulunca)
          const k = Math.min(nw / 16, nh / 9);
          const sw = 16 * k, sh = 9 * k;
          try { g.drawImage(n, (nw - sw) / 2, (nh - sh) / 2, sw, sh, 0, 0, cv.width, cv.height); } catch (e) { /* henüz çizilmedi */ }
        });
        try { localStorage.setItem(SCENE_THUMB + id, cv.toDataURL('image/webp', 0.7)); } catch (e) { /* depo dolu: mod resmi kalır */ }
        // Ekrandaki bütün kutular (şerit, Kitaplık → Sahneler) hemen yeni resme geçer: sayfa
        // yeniden çizilmeden mod resmi kalıyordu (telefonda görüldü)
        paintSceneThumbs(id);
      });
    }, tries ? 400 : (now ? 30 : 1400));
  }
  /* "3 katman" / "3 layers": sayı metnin içinde, sözlük çeviremez; dil burada seçilir. */
  function countLabel(n) {
    const en = !!(window.SVI18n && window.SVI18n.locale === 'en');
    return en ? n + (n === 1 ? ' layer' : ' layers') : n + ' katman';
  }
  /* Çizilen ortak MilkDrop presetinin adı: otomatik geçişin seçimi (ölçer iletisi), yoksa
     ayardaki seçim, o da yoksa preset deposundaki adı. */
  let liveMd = '';
  function mdName(c) {
    if (liveMd) return liveMd;
    const m = c.milkdrop || {};
    if (m.name) return m.name;
    const P = window.SVPresets;
    const p = P && P.get ? P.get(m.presetId || '') : null;
    return (p && p.name) || '';
  }
  /* Sahne kutusunun resmi: sahnenin en üstteki görselleştiricisinin (yoksa arkaplanının)
     mod küçük resmi; ikisi de yoksa adının baş harfleri. */
  function sceneArt(sc) {
    const shot = sc && sc.id ? sceneShot(sc.id) : '';
    if (shot) return h('div', { class: 'art img', 'aria-hidden': 'true', 'data-scene': sc.id }, [h('img', { src: shot, alt: '', decoding: 'async' })]);
    const box = sceneArtFallback(sc);
    if (sc && sc.id) box.setAttribute('data-scene', sc.id);
    return box;
  }
  /* Sahnenin karesi alınınca o sahneyi gösteren her kutu yeni resme geçer. */
  function paintSceneThumbs(id) {
    if (!root) return;
    const shot = sceneShot(id);
    if (!shot) return;
    for (const el of root.querySelectorAll('[data-scene]')) {
      if (el.getAttribute('data-scene') !== id) continue;
      const fresh = h('div', { class: 'art img', 'aria-hidden': 'true', 'data-scene': id }, [h('img', { src: shot, alt: '', decoding: 'async' })]);
      // Kitaplık kutusunda .ph sınıfı da var (boyut kuralları)
      if (el.classList.contains('ph')) fresh.classList.add('ph');
      el.replaceWith(fresh);
    }
  }
  function sceneArtFallback(sc) {
    const L = window.SVShellLayers;
    const list = sc && sc.data && Array.isArray(sc.data.layers) ? sc.data.layers : [];
    let key = '';
    if (L) {
      for (let i = list.length - 1; i >= 0 && !key; i--) {
        const l = list[i];
        if (l && l.kind === 'visualizer' && l.type !== 'text' && l.type !== 'shape' && l.enabled !== false) key = L.thumbKey('visualizer', l.type);
      }
      for (let i = list.length - 1; i >= 0 && !key; i--) {
        const l = list[i];
        if (l && l.kind === 'background' && l.enabled !== false) key = L.thumbKey('background', l.type);
      }
    }
    if (key) return h('div', { class: 'art img', 'aria-hidden': 'true' }, [h('img', { src: '../../assets/mode-thumbs/' + key + '.webp', alt: '', decoding: 'async' })]);
    return h('div', { class: 'art', 'aria-hidden': 'true', text: initials(sc.name) });
  }
  function initials(name) {
    const w = String(name || '?').trim().split(/\s+/).filter(Boolean);
    return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase();
  }
  /* Şerit yalnız sahne listesi ya da etkin sahne değişince yeniden kurulur: her ayar değişiminde
     (kaydırıcı sürüklerken) bütün kutular baştan kuruluyor, şerit de başa dönüyordu. */
  let scenesKey = null;
  function paintSceneStrip(list, act) {
    const key = JSON.stringify([act && act.id, list.map((s) => [s && s.id, s && s.name])]);
    if (key === scenesKey) return;
    scenesKey = key;
    const left = refs.scenes.scrollLeft;
    refs.scenes.textContent = '';
    // İlk kurulumda sahne yok: hazır şablonlara götüren kutu
    if (!scenes().length && window.SVShellLibrary) {
      refs.scenes.appendChild(h('button', { class: 'scene glass live start', onclick: () => window.SVShellLibrary.templates() }, [
        h('div', { class: 'art', 'aria-hidden': 'true' }, [icon('sparkles')]),
        h('div', { class: 'cap', text: 'Şablonlar' }),
      ]));
    }
    for (const sc of list) {
      const on = act && act.id === sc.id;
      refs.scenes.appendChild(h('button', {
        class: 'scene glass live' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false',
        onclick: () => recallScene(sc),
      }, [sceneArt(sc), h('div', { class: 'cap', text: sc.name || '' })]));
    }
    refs.scenes.scrollLeft = left;
  }
  function renderScenes() {
    const list = shownScenes();
    const act = activeScene();
    paintSceneStrip(list, act);
    const c = cfg();
    refs.sceneTitle.textContent = act ? act.name : 'Sahne';
    /* Yeni kurulumda liste ayarda yok, motor eski alanlardan sentezliyor (layers.js resolve):
       sayı çizilen listeden; yoksa "0 katman" yazıyordu. */
    const stackOn = !!(c && c.layerStack && c.layerStack.enabled);
    const drawn = c && Array.isArray(c.layers) && (c.layers.length || stackOn) ? c.layers
      : (c && window.SVLayers && window.SVLayers.synthesize ? window.SVLayers.synthesize(c) : []);
    const n = drawn.filter((l) => l && l.enabled !== false).length;
    /* "5 katman · MilkDrop: Aurora" (taslak 1): çizilen ortak MilkDrop presetinin adı */
    refs.sceneSub.textContent = '';
    refs.sceneSub.appendChild(document.createTextNode(countLabel(n)));
    const md = c && Array.isArray(c.layers) && c.layers.some((l) => l && l.kind === 'visualizer' && l.type === 'milkdrop' && l.enabled !== false)
      ? mdName(c) : '';
    if (md) refs.sceneSub.append(' · MilkDrop: ', h('span', { text: md }));
    const vj = !!(c && c.autovj && c.autovj.enabled);
    refs.vj.classList.toggle('on', vj);
    refs.vj.setAttribute('aria-pressed', vj ? 'true' : 'false');
  }
  function toggleVj() {
    const c = cfg();
    if (!c) return;
    const vj = Object.assign({}, c.autovj, { enabled: !(c.autovj && c.autovj.enabled) });
    A().config.patch({ autovj: vj });
    renderScenes();
  }

  // ---- Üst bilgi ----
  function renderSource() {
    const st = A() && A().audio.status();
    const running = st && st.state === 'running' ? st.source : null;
    state.source = running;
    refs.sourceLabel.textContent = running ? (SOURCE_NAMES[running] || running) : 'Demo ses';
    refs.sourceDot.classList.toggle('on', !!running);
  }
  /* Seviye algısal ölçekte (karekök): müzik çoğunlukla 0,05–0,15 arasında,
     doğrusal ölçekte çubuklar kıpırdamıyordu (demo seste ölçüldü). */
  let meterAt = 0;
  function renderMeter(level) {
    // Saniyede 15 kez, yerleşim hesabı gerektirmeyen dönüşümle; arayüz gizliyken hiç yazılmaz
    const now = performance.now();
    if (now - meterAt < 66 || root.classList.contains('hidden')) return;
    meterAt = now;
    const bars = refs.meterBars;
    const v = Math.sqrt(Math.max(0, Math.min(1, level || 0)));
    for (let i = 0; i < bars.length; i++) {
      const k = (i + 1) / bars.length;
      const s = 'scaleY(' + ((2 + 14 * Math.min(1, v * 1.6 * (1.1 - k * 0.2))) / 16).toFixed(2) + ')';
      if (bars[i].style.transform !== s) bars[i].style.transform = s;
    }
  }

  function refreshChrome() {
    const T = window.SVShellTimeline;
    const on = !!(T && T.modeOn());
    if (refs.tlChip) refs.tlChip.hidden = !on;
    if (refs.hud) refs.hud.classList.toggle('tl-on', on);
  }
  /* Üst bilgi kendi genişliğine göre sıkışır (dik telefon, yan panel açık yatay telefon):
     yazılar yarıda kesilmesin diye önce çiplerin yazısı küçülür, sonra kaynağın adı gizlenir. */
  function fitHud() {
    const w = refs.hud ? refs.hud.clientWidth : 0;
    if (!w) return;
    refs.hud.classList.toggle('compact', w < 560);
    refs.hud.classList.toggle('tight', w < 430);
  }
  function timelineChipMenu() {
    const T = window.SVShellTimeline;
    if (!T) return;
    chooseBox('Çıkış zaman çizelgesinde', [['open', 'Zaman çizelgesini aç'], ['off', 'Elle ayara dön']], '').then((v) => {
      if (v === 'open') openSheetWith(T.page());
      else if (v === 'off') { T.unlinkOutput(); refreshChrome(); }
    });
  }

  // ---- Kurulum ----
  function build() {
    const meterBars = [h('i'), h('i'), h('i', { class: 'm' }), h('i', { class: 'h' })];
    const sourceDot = h('span', { class: 'dot', 'aria-hidden': 'true' });
    const sourceLabel = h('span', { class: 'label', text: 'Demo ses' });
    // Tempo çipi (taslak 1): telefonun tempo motorundan; tempo bulunmadıysa gizli
    const bpmValue = h('span');
    const bpmChip = h('div', { class: 'chip glass mono bpm-chip', hidden: true }, [bpmValue, h('span', { class: 'dim bpm-unit', text: 'BPM' })]);
    /* Çıkış zaman çizelgesindeyken (Timeline kullan) sahne, Otomatik VJ ve katman değişiklikleri
       ekranda görünmez; çip bunu söyler: dokununca çizelgeyi aç ya da elle ayara dön. */
    const tlChip = h('button', { class: 'chip glass live tl-mode-chip', hidden: true, 'aria-label': 'Çıkış zaman çizelgesinde', onclick: timelineChipMenu }, [icon('timeline'), h('span', { class: 'label', text: 'Zaman çizelgesi' })]);
    const hud = h('div', { class: 'hud' }, [
      h('button', { class: 'chip glass live source-chip', 'aria-label': 'Ses', onclick: () => openTab('audio') }, [sourceDot, sourceLabel, h('span', { class: 'meter', 'aria-hidden': 'true' }, meterBars)]),
      bpmChip,
      tlChip,
      h('div', { class: 'spacer' }),
      h('button', {
        class: 'iconbtn glass live', 'aria-label': 'Görüntüleme', title: 'Görüntüleme',
        onclick: () => (window.SVShellDisplay ? openSheetWith(window.SVShellDisplay.page()) : A().floating.open()),
      }, [icon('window')]),
      h('button', { class: 'iconbtn glass live', 'aria-label': 'Tam ekran', title: 'Tam ekran', onclick: () => setFullscreen(true) }, [icon('fullscreen')]),
    ]);
    const sceneTitle = h('div', { class: 'title' });
    const sceneSub = h('div', { class: 'sub' });
    const vj = h('button', { class: 'pill vj-pill', 'aria-label': 'Otomatik VJ', onclick: toggleVj }, [icon('dice'), h('span', { class: 'pill-label', text: 'Otomatik VJ' })]);
    // Dışa aktar (taslak 1): şu anki sahne bir şarkıyla videoya (src/mobile/shell-export.js)
    const exportBtn = h('button', {
      class: 'iconbtn plain', 'aria-label': 'Dışa Aktar', title: 'Dışa Aktar',
      onclick: () => { if (window.SVShellExport) openSheetWith(window.SVShellExport.page()); },
    }, [icon('export')]);
    // Başlığa dokununca sahne ayarları (ad, kaydet, renk teması; src/mobile/shell-scene.js)
    const sceneOpen = h('button', { class: 'grow scene-open', onclick: () => { if (window.SVShellScene) openSheetWith(window.SVShellScene.page()); } }, [sceneTitle, sceneSub]);
    // Zaman çizelgesi (src/mobile/shell-timeline.js): şarkı üzerine sahne klipleri
    const timelineBtn = h('button', {
      class: 'iconbtn plain', 'aria-label': 'Zaman Çizelgesi', title: 'Zaman Çizelgesi', 'data-tour': 'timeline',
      onclick: () => { if (window.SVShellTimeline) openSheetWith(window.SVShellTimeline.page()); },
    }, [icon('timeline')]);
    const sceneCard = h('div', { class: 'scene-card glass live' }, [sceneOpen, vj, timelineBtn, exportBtn]);
    const scenesStrip = h('div', { class: 'scenes live', role: 'group', 'aria-label': 'Sahneler' });
    const navButtons = TABS.map((t) => h('button', {
      'data-tab': t.id, class: t.id === state.tab ? 'on' : '', hidden: !!t.pc, onclick: () => (state.tab === t.id && t.id !== 'scene' ? closeSheet() : openTab(t.id)),
    }, [icon(t.icon), t.label]));
    const nav = h('nav', { class: 'nav glass live', 'aria-label': 'Ana gezinme' }, navButtons);
    /* HEDEF ÇİPİ (taslak 16): "Bu telefon" ya da bağlı PC'nin adı ve gecikmesi. Kayıtlı bilgisayar
       yoksa gizli; dokununca hedef menüsü. */
    const targetLabel = h('span', { class: 'label' });
    const targetDim = h('span', { class: 'dim mono' });
    const targetIcon = h('span', { class: 'target-icon' }, [icon('phone')]);
    const targetChip = h('button', { class: 'chip glass live target-chip', hidden: true, 'aria-label': 'Hedef', onclick: targetMenu }, [targetIcon, targetLabel, targetDim]);
    hud.insertBefore(targetChip, hud.firstChild);
    const toastText = h('span', { class: 'grow-text' });
    const toastBox = h('div', { class: 'toast glass live', role: 'status', 'aria-live': 'polite', hidden: true }, [
      toastText,
      h('button', { class: 'iconbtn plain toast-x', 'aria-label': 'Kapat', onclick: () => { toastBox.hidden = true; clearTimeout(toastTimer); } }, [icon('x')]),
    ]);
    // "Gerçek görüntü" önizlemesi: PC'nin gösterdiği kare sahnenin üstünde, arayüzün altında
    const pcShot = h('img', { class: 'pc-shot', alt: '', hidden: true, decoding: 'async' });
    const pcBannerText = h('span', { class: 'grow-text' });
    const pcBanner = h('div', { class: 'pc-banner glass live', role: 'status', hidden: true }, [icon('monitor'), pcBannerText,
      h('button', { class: 'btn', onclick: () => { if (A().target) A().target.set('phone'); } }, [h('span', { text: 'Bu telefona dön' })]),
      h('button', { class: 'iconbtn plain', 'aria-label': 'Kapat', onclick: () => { bannerDismissed = bannerKey(); paintBanner(); } }, [icon('x')])]);
    root = h('div', { id: 'sv-shell' }, [pcShot, hud, pcBanner, sceneCard, scenesStrip, nav, toastBox]);
    refs = { hud, tlChip, meterBars, sourceDot, sourceLabel, bpmChip, bpmValue, sceneTitle, sceneSub, vj, sceneCard, scenes: scenesStrip, nav, navButtons, sheet: null, targetChip, targetLabel, targetDim, targetIcon, toastBox, toastText, pcShot, pcBanner, pcBannerText };
    document.body.appendChild(root);
    if (typeof ResizeObserver === 'function') new ResizeObserver(fitHud).observe(hud);
    fitHud();
  }

  // ---- Hedef: bu telefon ya da PC (PC bağlantısı) ----
  let targetSt = { target: 'phone', wanted: false, name: '', state: 'idle', rtt: 0, standby: false };
  let savedPcs = 0;
  let linkSnap = { saved: [], state: 'idle', pc: null };
  function paintTarget() {
    if (!refs.targetChip) return;
    const pcOn = targetSt.target === 'pc';
    refs.targetChip.hidden = !pcOn && !savedPcs && !targetSt.wanted;
    refs.targetChip.classList.toggle('on', pcOn);
    refs.targetIcon.textContent = '';
    refs.targetIcon.appendChild(icon(pcOn ? 'monitor' : 'phone'));
    const tr = (t) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(t) : t);
    refs.targetLabel.textContent = pcOn ? (targetSt.name || 'PC') : tr('Bu telefon');
    refs.targetDim.textContent = pcOn ? (targetSt.standby ? tr('yedek') : targetSt.rtt ? targetSt.rtt + ' ms' : '')
      : targetSt.wanted && targetSt.state !== 'connected' ? tr('PC bekleniyor') : '';
    // Canlı sekmesi yalnız PC hedefinde
    for (const b of refs.navButtons) if (b.dataset.tab === 'live') b.hidden = !pcOn;
    if (!pcOn && state.tab === 'live') closeSheet();
    root.classList.toggle('target-pc', pcOn);
    paintBanner();
  }
  async function targetMenu() {
    const T = A().target;
    const P = A().pc;
    if (!T) return;
    const st = T.get();
    const tr = (t) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(t) : t);
    const saved = Array.isArray(linkSnap.saved) ? linkSnap.saved : [];
    const session = linkSnap.pc && linkSnap.pc.id ? linkSnap.pc : null;
    const seen = new Set();
    const pcs = [];
    for (const p of saved) {
      if (!p || !p.id || seen.has(p.id)) continue;
      seen.add(p.id);
      pcs.push(p);
    }
    if (session && !seen.has(session.id)) pcs.push({ id: session.id, name: session.name || st.name || 'PC' });
    const liveId = session && (linkSnap.state === 'connected' || linkSnap.state === 'connecting' || linkSnap.state === 'reconnecting') ? String(session.id) : '';
    const PREV = { smooth: tr('Akıcı'), image: tr('Gerçek görüntü'), off: tr('Kapalı') };
    const opts = [['phone', tr('Bu telefon')]];
    for (const p of pcs) {
      const on = liveId && liveId === String(p.id);
      const label = (p.name || 'PC') + ' · ' + (on ? (linkSnap.state === 'connected' ? tr('bağlı') : tr('bağlanıyor')) : tr('bağlı değil'));
      opts.push(['pc:' + p.id, label]);
    }
    if (st.target === 'pc') {
      opts.push(['preview', tr('Önizleme') + ': ' + (PREV[st.preview] || PREV.smooth)]);
      opts.push(['manage', tr('PC Ayarları')]);
      if (st.undo > 0) opts.push(['undo', tr('Son değişikliği geri al') + ' (' + st.undo + ')']);
    }
    opts.push(['display', tr('Ek ekran olarak kullan')], ['setup', tr('Bağlantı ayarları')]);
    const current = (st.target === 'pc' || st.wanted) && liveId ? 'pc:' + liveId : 'phone';
    const v = await chooseBox('Hedef', opts, current);
    if (!v) return;
    if (v === 'preview') {
      /* Akıcı: telefon bilgisayarın ayarını bilgisayarın sesiyle kendisi çizer (az veri, piksel
         piksel aynı değil: bilgisayardaki kamera, ekran yakalama, web sayfası telefonda yok).
         Gerçek görüntü: bilgisayarın gösterdiği kare, saniyede birkaç kez. Kapalı: bilgisayarın
         ayarı telefonun kendi sesiyle. Önizleme hedefte değil, PC bağlantısında. */
      const m = await chooseBox('Önizleme', [['smooth', PREV.smooth], ['image', PREV.image], ['off', PREV.off]], st.preview || 'smooth');
      if (m && P && P.preview) P.preview(m);
      return;
    }
    if (v === 'manage' && window.SVShellPcManage) { openSheetWith(window.SVShellPcManage.page()); return; }
    if (v === 'undo') { if (!(P && P.undo())) toast('Geri alınacak değişiklik yok.'); return; }
    if (v === 'display') {
      // Telefon PC'nin bir çıkışı gibi: PC hedefi, akıcı önizleme, arayüzsüz tam ekran
      const r = await T.set('pc');
      if (!r || r.target !== 'pc') { toast('PC\'ye bağlı değil. Bağlanınca PC\'ye geçilecek.'); return; }
      if (P && P.preview) P.preview('smooth');
      setFullscreen(true);
      return;
    }
    if (v.indexOf('pc:') === 0) {
      const id = v.slice(3);
      const already = liveId === id && linkSnap.state === 'connected';
      if (!already && A().link) A().link.connect(id).catch(() => {});
      const r = await T.set('pc');
      if (!r || r.target !== 'pc') toast(already ? 'PC ayarı okunamadı. Yeniden deneyin.' : 'PC\'ye bağlı değil. Bağlanınca PC\'ye geçilecek.');
      return;
    }
    if (v === 'phone') { await T.set('phone'); return; }
    if (v === 'setup' && window.SVShellPcLink) openSheetWith(window.SVShellPcLink.page());
  }
  /* Kısa bildirim (PC bir değişikliği kabul etmediğinde gibi). Dört saniyede kendiliğinden kalkar. */
  let toastTimer = 0;
  function toast(text) {
    const box = refs.toastBox;
    if (!box) return;
    const tr = (t) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(t) : t);
    if (refs.toastText) refs.toastText.textContent = tr(text);
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, 4000);
  }
  // PC'nin reddettiği yazım: hangi alan, neden
  const PC_ERR = {
    'not-allowed': 'Bu ayarı telefondan değiştirme izniniz yok.',
    path: 'PC\'de olmayan bir dosya seçilemez. Dosyayı PC\'nin kitaplığından seçin.',
    'needs-pc': 'Web sayfası ve görüntü girişleri yalnız PC\'de düzenlenir.',
    locked: 'Kilitli katman taşınamaz ya da silinemez.',
    standby: 'Bu PC yedek rolünde; değişiklik birincil kopyada yapılmalı.',
    busy: 'PC şu an öz test yapıyor; birazdan yeniden deneyin.',
    'panel-closed': 'PC\'de uygulamanın paneli kapalı.',
    'doc-newer': 'PC\'nin ayar biçimi daha yeni. Bozulmasın diye düzenleme kapalı; izleme ve canlı denetim açık. Telefon uygulamasını güncelleyin.',
    rate: 'PC şu an çok istek alıyor; birazdan yeniden deneyin.',
    'no-song': 'Önce şarkıyı telefondan gönderin.',
    'too-big': 'Dosya çok büyük.',
    'bad-type': 'Bu dosya türü gönderilemez.',
  };
  /* BAĞLANTI DURUMLARI (taslak 21): PC seçiliyken bağlantı koparsa üstte bant: yeniden
     bağlanıyor ya da neden bağlanamadığı, "Bu telefona dön" düğmesiyle. */
  const LINK_ERR = {
    unreachable: 'Bilgisayara ulaşılamıyor. PC kapalı, uykuda ya da başka bir ağda olabilir. Telefon kendi sahnesine döndü.',
    'link-off': 'Bilgisayarda Telefon Bağlantısı kapalı.',
    lost: 'Bağlantı koptu.',
    'unknown-device': 'Bu telefonun bağlantısı PC\'de kaldırılmış. Yeniden eşleşmek için PC\'de yeni kod oluşturun.',
    protocol: 'PC\'deki uygulama bu sürümle uyumsuz. İkisini de güncelleyin.',
  };
  let bannerDismissed = '';
  function bannerKey() {
    return [targetSt.state, targetSt.error || '', targetSt.name || '', targetSt.wanted ? '1' : '0'].join('|');
  }
  function paintBanner() {
    const b = refs.pcBanner;
    if (!b) return;
    const key = bannerKey();
    if (bannerDismissed && bannerDismissed !== key) bannerDismissed = '';
    const show = !bannerDismissed && targetSt.wanted && targetSt.target !== 'pc' && targetSt.state !== 'connected';
    b.hidden = !show;
    if (!show) return;
    const tr = (t) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(t) : t);
    const reconnecting = targetSt.state === 'reconnecting' || targetSt.state === 'connecting';
    refs.pcBannerText.textContent = reconnecting
      ? tr('{pc} için yeniden bağlanılıyor…').replace('{pc}', targetSt.name || 'PC') + (targetSt.error && LINK_ERR[targetSt.error] ? ' ' + tr(LINK_ERR[targetSt.error]) : '')
      : tr(LINK_ERR[targetSt.error] || 'PC\'ye bağlı değil.') + ' ' + tr('Aynı ağda olduğunuzdan emin olun; misafir ağlarında cihazlar birbirini görmeyebilir.');
  }
  function onPcError(e) {
    if (!e || (e.error === 'timeout' && e.op === 'momentary')) return;
    toast(PC_ERR[e.error] || 'PC değişikliği uygulamadı.');
  }

  /* Televizyon görüntünün kenarını kesebiliyor: her kenarda ekranın %5'i boş kalır */
  const TV_INSET = env.tv ? { top: 27, right: 48, bottom: 27, left: 48 } : {};
  function setInsets(v) {
    if (!root || !v) return;
    for (const k of ['top', 'right', 'bottom', 'left']) root.style.setProperty('--inset-' + k, Math.max(Number(v[k]) || 0, TV_INSET[k] || 0) + 'px');
  }

  function start() {
    const S = A();
    if (!S || document.getElementById('sv-shell')) return;
    document.head.appendChild(h('link', { rel: 'stylesheet', href: '../mobile/shell.css' }));
    build();
    watchHolds();
    updateVisibility();
    applyTheme();
    if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);
    if (S.onSystemDark) S.onSystemDark(applyTheme);
    setInsets(S.insets() || {});
    S.onInsets(setInsets);
    S.onChrome((v) => {
      if (v && 'pip' in v) state.pip = !!v.pip;
      if (v && 'floating' in v) state.floating = !!v.floating;
      updateVisibility();
    });
    S.onBack(() => { if (!back()) S.app.toBackground(); });
    if (S.target) {
      S.target.onChange((v) => { targetSt = v || targetSt; paintTarget(); });
      targetSt = S.target.get();
      if (S.link) {
        const seen = (v) => {
          if (v) linkSnap = v;
          savedPcs = v && Array.isArray(v.saved) ? v.saved.length : savedPcs;
          paintTarget();
        };
        S.link.onState(seen);
        S.link.status().then(seen, () => {});
      }
      if (S.pc) S.pc.onError(onPcError);
      if (S.pc && S.pc.onShot) S.pc.onShot((v) => {
        const img = refs.pcShot;
        if (!img) return;
        if (!v) { img.hidden = true; img.removeAttribute('src'); return; }
        img.src = v.src;
        img.hidden = false;
      });
      paintTarget();
    }
    S.onLowPower((on) => root.classList.toggle('flat', !!on));
    S.audio.onStatus(renderSource);
    S.onMeter((m) => {
      renderMeter(m && m.level);
      const n = (m && m.mdPreset && m.mdPreset.name) || '';
      if (n !== liveMd) { liveMd = n; if (state.ready) renderScenes(); }
    });
    const changed = () => {
      if (quiet) { if (!quietTimer) quietTimer = setTimeout(() => { quietTimer = 0; changed(); }, 300); return; }
      applyTheme(); renderScenes(); refreshChrome();
      const top = ctx.top;
      if (top && top.onConfig) top.onConfig(softCtx);
    };
    window.api.onConfig(changed);
    window.api.onConfigPatch(changed);
    // Tam ekrandayken sahneye dokunmak arayüzü geri getirir
    // (sahnede çizim ve iki parmak hareketi çıkarmaz: src/mobile/shell-touch.js)
    document.addEventListener('pointerup', () => { if (state.fullscreen && !(window.SVShellTouch && window.SVShellTouch.busy())) setFullscreen(false); }, true);
    // Tempo çipi saniyede dört kez; arayüz gizliyken yazılmaz
    setInterval(() => {
      if (!root || root.classList.contains('hidden') || !window.SVMobileVJ) return;
      const b = Math.round(window.SVMobileVJ.tempo().bpm || 0);
      refs.bpmChip.hidden = !b;
      const t = String(b);
      if (b && refs.bpmValue.textContent !== t) refs.bpmValue.textContent = t;
    }, 250);
    // Sahne kutularının resimleri küçük resim dizini gelince
    if (window.SVShellLayers) window.SVShellLayers.thumbsReady().then(() => { scenesKey = null; if (state.ready) renderScenes(); });
    S.config.ready().then(() => {
      migrateTheme();
      migratePerf();
      applyTheme(); renderScenes(); renderSource(); refreshChrome();
      state.ready = true;
      updateVisibility();
    });
  }

  window.SVShell = Object.freeze({
    /** Bir sekmenin kök sayfası: render(body, ctx) işlevi ya da { title, render, actions, onConfig }. */
    tab(id, page) { renderers[id] = page; if (state.tab === id && refs.sheet) openTab(id); },
    open: (id) => openTab(id),
    close: closeSheet,
    /** Dışarıdan gelen değişiklik için yenileme: dokunma ya da yazma sürerken bekler. page
        verilirse yalnız o sayfa üstteyken. */
    softRefresh,
    /** fn içindeki ayar yazımı ekranı en çok 0,3 saniyede bir çizdirir (sürekli akan değerler) */
    quiet: quietly,
    /** Üstteki sayfa bu mu */
    isTop: (page) => !!refs.sheet && !!ctx.top && (ctx.top === page || ctx.top.src === page),
    /** PC'nin hata kodunun cümlesi (yoksa boş) */
    pcErrText: (code) => PC_ERR[code] || '',
    back,
    state: () => Object.assign({}, state, { sheet: !!refs.sheet, depth: stack.length }),
    /** Ortak yardımcılar: sekme dosyaları aynı DOM ve simge yolunu kullansın. */
    h,
    icon,
    A,
    confirm: confirmBox,
    // Bilgi kutusu: hata ve sonuç iletileri için tek düğme
    alert: (text, okText) => confirmBox(text, okText, false, true),
    choose: chooseBox,
    /** Sahne grupları: seçili grubun sahneleri ve seçme düğmesi */
    shownScenes: () => shownScenes(),
    sceneGroup: () => sceneGroup(),
    groupButton: (pg, manage) => groupButton(pg, manage),
    /** Tutamaçtan satır sıralama: onMove(eski yer, yeni yer) */
    dragRow,
    prompt: promptBox,
    /** Sahnenin küçük resmi: sahneden alınan kare; yoksa en üstteki görselleştiricinin mod resmi. */
    grabSceneThumb: (id, now) => grabSceneThumb(id, 0, !!now),
    sceneArt: (sc) => sceneArt(sc),
    pickColor: colorBox,
    /** Ana ekrandaki durum çipleri (zaman çizelgesi kipi) */
    refreshChrome: () => refreshChrome(),
    countLabel,
    /** Kayıtlı sahneyi kimliğiyle çağırır (Otomatik VJ, Kitaplık). true: bulundu. */
    recallScene(id) {
      const sc = scenes().find((s) => s && String(s.id) === String(id));
      if (!sc) return false;
      recallScene(sc);
      return true;
    },
    /** Sekme dışı bir sayfa açar (ör. Görüntüleme): alt gezinmede Sahne seçili kalır. */
    openPage(page) { openSheetWith(page); },
    /** Kısa bildirim */
    toast: (text) => toast(text),
    fullscreen: (on) => setFullscreen(on),
    /** Geri tuşuyla kapanan özel pencere (ilk açılış, #1118) */
    overlay: (node, onCancel) => overlay(node, onCancel),
    /** Kabuk ayarla birlikte göründü mü (karşılama ondan önce açılmaz) */
    ready: () => state.ready,
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
