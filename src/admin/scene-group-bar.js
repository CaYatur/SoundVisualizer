/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNE GRUBU ÇUBUĞU. Sahne rafı, Canlı ızgarası ve Kitaplık'taki sahne kartı aynı çubuğu ve
   aynı seçimi kullanır: birinde değişen grup öbürlerinde de değişir. Seçim bu bilgisayarın
   görünümü (yerel depo), ayar değil: grup değiştirmek çıkışa bir şey yollamaz, geri alma
   geçmişine girmez, canlı sahneye dokunmaz. */
(function () {
  const G = () => window.SVSceneGroups;
  const P = () => window.SVPanel;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const KEY = 'sv-scene-group';
  let sel = null;
  /* Ad düzenleme sayfa yeniden kurulsa da sürer (Canlı sayfası her sahne geçişinde kuruluyor). */
  let edit = null;
  let menu = null;

  const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  function current() {
    if (sel === null) sel = read();
    return G().valid(P().cfg(), sel);
  }
  function nameOf(g, i) {
    const at = i == null ? G().list(P().cfg()).findIndex((x) => x.id === g.id) : i;
    return g.name || tr('Grup') + ' ' + G().letter(Math.max(0, at));
  }
  const nameById = (id) => {
    const gs = G().list(P().cfg());
    const i = gs.findIndex((g) => g.id === id);
    return i < 0 ? '' : nameOf(gs[i], i);
  };
  const refresh = () => P().refreshSceneViews();
  function select(id) {
    const was = current();
    sel = G().valid(P().cfg(), id);
    try { localStorage.setItem(KEY, sel); } catch { /* depo yok: seçim bu oturumluk */ }
    if (sel !== was) refresh();
  }
  const scenes = () => G().scenesOf(P().cfg(), current());

  // ---- işler ----
  function create() {
    closeMenu();
    const cfg = P().cfg();
    const gs = G().list(cfg);
    // Boş harf: "Grup B" silindiyse yeniden kullanılabilir, ama iki grup aynı adı taşımaz
    const used = new Set(gs.map((g, i) => nameOf(g, i)));
    let i = gs.length;
    while (used.has(tr('Grup') + ' ' + G().letter(i))) i++;
    const id = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    G().add(cfg, id, tr('Grup') + ' ' + G().letter(i));
    P().pushSceneList();
    edit = { id, value: nameById(id), focus: true };
    select(id);
  }
  function startRename(id) {
    closeMenu();
    edit = { id, value: nameById(id), focus: true };
    refresh();
  }
  function endRename(save) {
    const e = edit;
    if (!e) return;
    edit = null;
    if (save && G().cleanName(e.value) !== nameById(e.id) && G().rename(P().cfg(), e.id, e.value)) P().pushSceneList();
    refresh();
  }
  async function askRemove(id) {
    closeMenu();
    const cfg = P().cfg();
    const to = G().heir(cfg, id);
    if (!to) return;
    const n = G().scenesOf(cfg, id).length;
    const text = tr('Bu sahne grubu silinecek.') + '\n\n' + nameById(id)
      + (n ? '\n\n' + tr('Sahneleri silinmez; şu gruba taşınır:') + ' ' + nameById(to) + ' (' + n + ')' : '');
    if (n && !(await P().confirm(text, { danger: true, okText: tr('Sil') }))) return;
    const went = G().remove(P().cfg(), id);
    if (!went) return;
    P().pushSceneList();
    if (sel === id) { sel = null; try { localStorage.setItem(KEY, went); } catch { sel = went; } }
    refresh();
  }
  /* Öbür gruplardaki sahnelerden seçip bu gruba taşır. */
  async function addScenes(id) {
    closeMenu();
    const cfg = P().cfg();
    const others = P().scenes().filter((s) => s && G().groupOf(cfg, s) !== id);
    if (!others.length) { P().toast(tr('Başka grupta sahne yok.'), 'warn'); return; }
    const r = await window.SVSceneIO.pick(P().el, {
      title: tr('Bu gruba sahne taşı') + ': ' + nameById(id),
      items: others.map((s) => ({ label: tr(s.name || 'Sahne'), meta: nameById(G().groupOf(cfg, s)) + ' · ' + P().sceneSummary(s), swatch: P().sceneGradient(s), on: false })),
      okText: (n) => tr('Taşı ({n})').replace('{n}', String(n)),
    });
    if (r) moveScenes(r.picked.map((i) => others[i].id), id);
  }
  function moveScenes(ids, id) {
    const n = G().assign(P().cfg(), ids, id);
    if (!n) return;
    P().pushSceneList();
    refresh();
    P().toast(tr('{n} sahne taşındı:').replace('{n}', String(n)) + ' ' + nameById(id), 'ok');
  }

  // ---- açılır menü (sahneyi gruba taşı) ----
  function closeMenu() {
    if (!menu) return;
    document.removeEventListener('pointerdown', menu.away, true);
    document.removeEventListener('keydown', menu.key, true);
    window.removeEventListener('blur', closeMenu);
    menu.box.remove();
    menu = null;
  }
  function moveMenu(anchor, sceneId) {
    const open = menu && menu.sceneId === sceneId;
    closeMenu();
    if (open) return;
    const cfg = P().cfg();
    const sc = P().scenes().find((s) => s && s.id === sceneId);
    if (!sc) return;
    const from = G().groupOf(cfg, sc);
    const items = G().list(cfg).map((g, i) => [g.id, nameOf(g, i)]).filter(([id]) => id !== from);
    const box = P().el('div', { class: 'sv-gmenu', role: 'menu', 'aria-label': tr('Gruba taşı') }, [
      P().el('div', { class: 'sv-gmenu-h', text: tr('Gruba taşı') }),
    ].concat(items.map(([id, nm]) => P().el('button', { type: 'button', role: 'menuitem', 'data-no-i18n': '', text: nm, onclick: () => { closeMenu(); moveScenes([sceneId], id); } }))));
    document.body.appendChild(box);
    const r = anchor.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(window.innerWidth - b.width - 8, r.right - b.width)) + 'px';
    box.style.top = (r.bottom + 6 + b.height > window.innerHeight - 8 ? Math.max(8, r.top - 6 - b.height) : r.bottom + 6) + 'px';
    const away = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target)) closeMenu(); };
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); if (anchor.isConnected) anchor.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const list = [...box.querySelectorAll('button')];
      const at = list.indexOf(document.activeElement);
      e.preventDefault();
      e.stopPropagation();
      list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    };
    menu = { box, away, key, sceneId };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('blur', closeMenu);
    const first = box.querySelector('button');
    if (first) first.focus();
  }

  // ---- çubuk ----
  function nameInput() {
    const st = edit;
    const inp = P().el('input', { class: 'sv-gname', type: 'text', maxlength: String(G().NAME_MAX), 'aria-label': tr('Grup adı'), 'data-no-i18n': '' });
    inp.value = st.value;
    const fit = () => { inp.style.width = Math.max(8, Math.min(26, inp.value.length + 2)) + 'ch'; };
    fit();
    inp.addEventListener('input', () => { st.value = inp.value; fit(); });
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); endRename(true); } else if (e.key === 'Escape') { e.preventDefault(); endRename(false); }
    });
    // Sayfa yeniden kurulunca kutu da yenilenir: o blur düzenlemeyi bitirmesin
    inp.addEventListener('blur', () => { setTimeout(() => { if (edit === st && inp.isConnected && document.activeElement !== inp) endRename(true); }, 0); });
    const all = st.focus;
    st.focus = false;
    setTimeout(() => { if (edit !== st || !inp.isConnected) return; inp.focus(); if (all) inp.select(); }, 0);
    return inp;
  }
  function bar() {
    const el = P().el;
    const cfg = P().cfg();
    const gs = G().list(cfg);
    const cur = current();
    const liveSc = P().scenes().find((s) => s && s.id === P().activeSceneId());
    const live = liveSc ? G().groupOf(cfg, liveSc, gs) : '';
    const pills = el('div', { class: 'sv-pills sv-gpills', role: 'tablist', 'aria-label': tr('Sahne grupları') }, gs.map((g, i) => {
      if (edit && edit.id === g.id) return nameInput();
      const on = g.id === cur;
      const nm = nameOf(g, i);
      return el('button', {
        class: (on ? 'on' : '') + (g.id === live ? ' has-live' : ''), type: 'button', role: 'tab', 'aria-selected': String(on), 'data-no-i18n': '', 'data-group': g.id, text: nm,
        title: nm + (g.id === live ? ' · ' + tr('Canlı sahne bu grupta') : '') + ' · ' + tr('Çift tıklayınca adı değişir'),
        // Çift tıklama sayıdan okunur: ilk tıklama çubuğu yeniden kurduğu için dblclick oluşmuyor
        onclick: (e) => { if (e && e.detail >= 2) startRename(g.id); else select(g.id); },
      });
    }));
    pills.addEventListener('wheel', (e) => { if (pills.scrollWidth > pills.clientWidth && !e.deltaX) { pills.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    const act = (icon, label, fn, extra) => el('button', Object.assign({ class: 'icon-btn small', type: 'button', icon, title: tr(label), 'aria-label': tr(label), onclick: fn }, extra || {}));
    const box = el('div', { class: 'sv-gbar' }, [
      pills,
      el('div', { class: 'sv-gacts' }, [
        act('plus', 'Yeni sahne grubu', create, { class: 'icon-btn small sv-gadd' }),
        act('pencil', 'Grubu yeniden adlandır', () => startRename(cur)),
        gs.length > 1 ? act('swap', 'Başka gruptan sahne taşı', () => addScenes(cur)) : null,
        gs.length > 1 ? act('trash', 'Grubu sil (sahneleri silinmez)', () => askRemove(cur)) : null,
      ].filter(Boolean)),
    ]);
    // Seçili grup dar çubukta görünür kalsın
    requestAnimationFrame(() => {
      const on = pills.querySelector('.on, input');
      if (!on || pills.scrollWidth <= pills.clientWidth) return;
      pills.scrollLeft = on.offsetLeft - pills.offsetLeft - (pills.clientWidth - on.offsetWidth) / 2;
    });
    return box;
  }
  // Yerinde duran çubuk (raf): yalnız bir şey değiştiyse yeniden kurulur
  function sig() {
    const live = P().scenes().find((s) => s && s.id === P().activeSceneId());
    return JSON.stringify([G().list(P().cfg()), current(), live ? G().groupOf(P().cfg(), live) : '', edit && edit.id, tr('Grup')]);
  }
  function mount(host) {
    const s = sig();
    if (host._svSig === s && host.firstChild) return;
    host._svSig = s;
    host.replaceChildren(bar());
  }
  /* Boş liste: hiç sahne yoksa örnek sahne önerisi, yalnız bu grup boşsa grubun kendi notu. */
  function empty(text) {
    const el = P().el;
    if (!P().scenes().length) return el('div', { class: 'scene-empty' }, [el('div', { text: tr(text) }), P().starterButton()]);
    return el('div', { class: 'scene-empty' }, [
      el('div', { text: tr('Bu grupta sahne yok. “Kaydet” mevcut görünümü bu gruba ekler; başka gruplardaki sahneleri de taşıyabilirsiniz.') }),
      el('button', { class: 'btn small sv-starter', type: 'button', icon: 'swap', text: tr('Sahne Taşı'), onclick: () => addScenes(current()) }),
    ]);
  }

  window.SVSceneGroupBar = { current, select, scenes, nameById, bar, mount, empty, moveMenu, many: () => G().list(P().cfg()).length > 1 };
})();
