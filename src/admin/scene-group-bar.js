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
    const cfg = P().cfg();
    const gs = G().list(cfg);
    // Boş harf: "Grup B" silindiyse yeniden kullanılabilir, ama iki grup aynı adı taşımaz
    const used = new Set(gs.map((g, i) => nameOf(g, i)));
    let i = gs.length;
    while (used.has(tr('Grup') + ' ' + G().letter(i))) i++;
    const id = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    G().add(cfg, id, tr('Grup') + ' ' + G().letter(i));
    P().pushSceneList();
    select(id);
    if (menu) menu.paint(id); // adı hemen yazılsın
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
    const m = menu;
    menu = null;
    m.box.remove();
    if (m.endEdit) m.endEdit(); // yazılan ad kaybolmasın
  }
  function moveMenu(anchor, sceneId) {
    const cfg = P().cfg();
    const sc = P().scenes().find((s) => s && s.id === sceneId);
    if (!sc) return;
    const from = G().groupOf(cfg, sc);
    const items = G().list(cfg).map((g, i) => [g.id, nameOf(g, i)]).filter(([id]) => id !== from);
    openMenu(anchor, sceneId, tr('Gruba taşı'), (box) => {
      box.replaceChildren(P().el('div', { class: 'sv-gmenu-h', text: tr('Gruba taşı') }),
        ...items.map(([id, nm]) => P().el('button', { type: 'button', role: 'menuitem', 'data-no-i18n': '', text: nm, onclick: () => { closeMenu(); moveScenes([sceneId], id); } })));
    });
  }
  /* Grupların tek menüsü: ada tıklayınca geçilir; her satırda sıralama tutamağı (sürükle ya da
     ok tuşları), yerinde ad değiştirme ve silme. Menü düzenlerken açık kalır. */
  function groupMenu(anchor) {
    const el = P().el;
    const small = (icon, label, fn) => el('button', { class: 'icon-btn small', type: 'button', icon, title: tr(label), 'aria-label': tr(label), onclick: fn });
    openMenu(anchor, 'groups', tr('Sahne grupları'), (box, repaint, editing) => {
      const cfg = P().cfg();
      const cur = current();
      const gs = G().list(cfg);
      const many = gs.length > 1;
      const order = gs.slice();
      const rows = el('div', { class: 'sv-grows' }, gs.map((g, i) => {
        const nm = nameOf(g, i);
        return el('div', { class: 'sv-grow-row' + (g.id === cur ? ' on' : ''), 'data-group': g.id }, [
          many ? P().dragHandle(tr('Grubu taşı')) : null,
          editing === g.id ? nameInput(g.id, nm, repaint)
            : el('button', { class: 'sv-gpick', type: 'button', role: 'menuitem', 'data-no-i18n': '', text: nm, onclick: () => { closeMenu(); select(g.id); } }),
          small('pencil', 'Grubu yeniden adlandır', () => repaint(g.id)),
          many ? small('trash', 'Grubu sil (sahneleri silinmez)', () => askRemove(g.id)) : null,
        ].filter(Boolean));
      }));
      P().sortableList(rows, () => order, '.sv-grow-row', () => {
        if (G().order(P().cfg(), order.map((g) => g.id), nameById)) { P().pushSceneList(); refresh(); }
        repaint();
      });
      const act = (icon, label, fn) => el('button', { type: 'button', role: 'menuitem', icon, text: tr(label), onclick: fn });
      box.replaceChildren(...[
        el('div', { class: 'sv-gmenu-h', text: tr('Sahne grupları') }), rows, el('div', { class: 'sv-gmenu-sep' }),
        act('plus', 'Yeni sahne grubu', create),
        many ? act('swap', 'Başka gruptan sahne taşı', () => addScenes(cur)) : null,
      ].filter(Boolean));
    }, true);
  }
  function nameInput(id, name, repaint) {
    const inp = P().el('input', { class: 'sv-gname', type: 'text', maxlength: String(G().NAME_MAX), 'aria-label': tr('Grup adı'), 'data-no-i18n': '' });
    inp.value = name;
    let done = false;
    const end = (save) => {
      if (done) return;
      done = true;
      if (save && G().cleanName(inp.value) !== name && G().rename(P().cfg(), id, inp.value)) { P().pushSceneList(); refresh(); }
      if (menu && menu.endEdit) { menu.endEdit = null; repaint(); }
    };
    const flush = () => end(true);
    if (menu) menu.endEdit = flush;
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); end(true); }
    });
    // Menüdeki başka düğmeye basıldıysa önce o tıklama işlensin
    inp.addEventListener('blur', () => setTimeout(() => end(true), 180));
    inp.svCancel = () => end(false);
    setTimeout(() => { if (inp.isConnected) { inp.focus(); inp.select(); } }, 0);
    return inp;
  }
  function openMenu(anchor, id, title, fill, left) {
    const open = menu && menu.id === id;
    closeMenu();
    if (open) return;
    const box = P().el('div', { class: 'sv-gmenu', role: 'menu', 'aria-label': title });
    const at = anchor.getBoundingClientRect();
    document.body.appendChild(box);
    const paint = (editing) => {
      if (!menu || menu.box !== box) return;
      // Açık ad kutusu satırlar yenilenmeden kaydedilir; gecikmiş blur yeni kutuyu silmesin
      const pending = menu.endEdit;
      menu.endEdit = null;
      if (pending) pending();
      fill(box, paint, editing);
      const b = box.getBoundingClientRect();
      box.style.left = Math.max(8, Math.min(window.innerWidth - b.width - 8, left ? at.left : at.right - b.width)) + 'px';
      box.style.top = (at.bottom + 6 + b.height > window.innerHeight - 8 ? Math.max(8, at.top - 6 - b.height) : at.bottom + 6) + 'px';
      if (editing) return;
      const first = box.querySelector('.on .sv-gpick') || box.querySelector('button');
      if (first && !box.contains(document.activeElement)) first.focus();
    };
    // Sayfa yeniden kurulunca düğme de yenilenir: aynı düğmeye basmak menüyü kapatır (openMenu)
    const away = (e) => { if (!box.contains(e.target) && !anchor.contains(e.target) && !(left && e.target.closest && e.target.closest('.sv-gdrop'))) closeMenu(); };
    const key = (e) => {
      const t = e.target;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (t && t.svCancel) t.svCancel(); else { closeMenu(); if (anchor.isConnected) anchor.focus(); }
        return;
      }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !t || !t.closest || t.tagName === 'INPUT') return;
      if (t.closest('.drag-handle')) return; // tutamakta ok tuşu sırayı değiştirir
      const list = [...box.querySelectorAll('.sv-gpick, [role=menuitem]')];
      const n = list.indexOf(document.activeElement);
      e.preventDefault();
      e.stopPropagation();
      list[(n + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
    };
    menu = { box, away, key, id, paint, endEdit: null };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('blur', closeMenu);
    paint();
  }

  // ---- çubuk ----
  /* Tek küçük düğme: seçili grubun adı. Bütün gruplar ve işleri menüsünde; çok grup da olsa dar
     başlıkta taşmaz. */
  function bar() {
    const el = P().el;
    const cfg = P().cfg();
    const gs = G().list(cfg);
    const cur = current();
    const liveSc = P().scenes().find((s) => s && s.id === P().activeSceneId());
    const live = !!liveSc && G().groupOf(cfg, liveSc, gs) === cur;
    const at = gs.findIndex((g) => g.id === cur);
    const nm = nameOf(gs[at], at);
    return el('div', { class: 'sv-gbar' }, [el('button', {
      class: 'sv-gdrop' + (live ? ' has-live' : ''), type: 'button', 'aria-haspopup': 'menu',
      title: tr('Sahne grupları') + ': ' + nm + (live ? ' · ' + tr('Canlı sahne bu grupta') : ''),
      onclick: (e) => groupMenu(e.currentTarget),
    }, [el('span', { 'data-no-i18n': '', text: nm }), el('i', { class: 'sv-gcaret', 'aria-hidden': 'true' })])]);
  }
  // Yerinde duran çubuk (raf): yalnız bir şey değiştiyse yeniden kurulur
  function sig() {
    const live = P().scenes().find((s) => s && s.id === P().activeSceneId());
    return JSON.stringify([G().list(P().cfg()), current(), live ? G().groupOf(P().cfg(), live) : '', tr('Grup')]);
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
