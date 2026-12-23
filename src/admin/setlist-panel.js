/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GÖSTERİ LİSTESİ (#371): Canlı sayfasındaki sıralı adımlar. Her adımın adı, notu ve bir eylemi
   var (sahne, deste satırı, çizelge...). Tek tuş, pedal, OSC ya da telefon komutuyla ilerler:
   `setlistNext` / `setlistPrev` (control.js). Eylem runAction'dan geçer, yani önizleme kipi,
   geçiş ayarı ve klip kuralları öteki yüzeylerle aynı.
   Liste yapılandırmada (cfg.setlist), kalınan yer bu bilgisayarda (yeniden açılınca sürer). */
(function () {
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const MAX = 200;
  const KEY = 'sv-setlist-at';
  const PLAIN = ['nextScene', 'nextVisualizer', 'prevVisualizer', 'nextBackground', 'nextPalette', 'tlPlay', 'tlPause', 'tlStop', 'tlNextMarker', 'deckStopAll', 'mdNext', 'mdRandom'];
  let at = '';
  let edit = false;
  try { at = localStorage.getItem(KEY) || ''; } catch { /* depo yok */ }

  const items = () => { const s = P().cfg().setlist; return s && Array.isArray(s.items) ? s.items : []; };
  const index = () => items().findIndex((x) => x && x.id === at);
  const uid = () => 'cue_' + Math.random().toString(36).slice(2, 9);

  function setAt(id) {
    at = id;
    try { localStorage.setItem(KEY, id); } catch { /* depo yok */ }
  }

  /* Adımın eylemi. Dönüş runAction ile aynı: true → çağıran yeniden göndermez */
  function run(action, cfg) {
    if (!action) return true;
    if (action.startsWith('scene:')) {
      const id = action.slice(6);
      if (!P().scenes().some((s) => s && s.id === id)) return false;
      P().applyScene(id);
      return true;
    }
    return window.SVControl.runAction(action, cfg, true);
  }
  function goTo(i, cfg) {
    const it = items()[i];
    if (!it) return true;
    setAt(it.id);
    const r = run(it.action, cfg || P().cfg());
    if (r === false) P().toast(T('Bu adımın sahnesi artık yok:') + ' ' + (it.name || i + 1), 'warn');
    repaint();
    return r === false ? true : r;
  }
  // Sonda ve başta durur; canlı gösteri kendiliğinden başa sarmaz
  function step(d, cfg) {
    const list = items(), i = index(), n = i < 0 ? (d > 0 ? 0 : -1) : i + d;
    if (!list.length || n < 0 || n >= list.length) return true;
    return goTo(n, cfg);
  }
  const click = (fn) => { if (fn() !== true) P().push(true); };

  function save() { P().pushList(); }
  function change(fn) {
    const c = P().cfg();
    if (!c.setlist || !Array.isArray(c.setlist.items)) c.setlist = { items: [] };
    fn(c.setlist.items);
    save();
    repaint();
  }

  function options() {
    const out = [['', T('Yalnız not (eylem yok)')]];
    for (const s of P().scenes()) if (s && s.id) out.push(['scene:' + s.id, T('Sahne') + ' · ' + T(s.name || 'Sahne')]);
    for (const t of window.SVControl.allTargets()) {
      if (t.action && (PLAIN.includes(t.action) || /^deck(Slot|Row):/.test(t.action))) out.push([t.action, T(t.label).replace(/^(Eylem|Action) · /, '')]);
    }
    return out;
  }
  function labelOf(action, opts) {
    const o = opts.find((x) => x[0] === action);
    return o ? o[1] : T('Artık yok');
  }

  let host = null;
  function repaint() { const old = host; if (old && old.isConnected) old.replaceWith(body()); reveal(); }
  // Sıradaki adım uzun listede de görünür kalsın (yalnız listenin kendi kaydırması)
  function reveal() {
    if (edit || !host || !host.isConnected) return;
    const box = host.closest('.sv-cbody'), on = host.querySelector('.sl-row.next') || host.querySelector('.sl-row.on');
    if (!box || !on) return;
    const b = box.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 16;
    else if (r.top < b.top + 64) box.scrollTop -= b.top + 64 - r.top;
  }

  function row(it, i, n, opts, cur) {
    const el = P().el;
    const go = el('button', { class: 'sl-no', type: 'button', text: String(i + 1), title: T('Bu adıma git'), 'aria-label': T('Bu adıma git') + ': ' + (it.name || i + 1), onclick: () => click(() => goTo(i)) });
    if (!edit) {
      return el('div', { class: 'sl-row' + (i === cur ? ' on' : i === cur + 1 ? ' next' : ''), 'aria-current': i === cur ? 'step' : 'false' }, [
        go,
        el('div', { class: 'sl-main', 'data-no-i18n': '' }, [
          el('div', { class: 'sl-name', text: it.name || labelOf(it.action, opts) }),
          it.note ? el('div', { class: 'sl-note', text: it.note }) : null,
        ].filter(Boolean)),
        it.name ? el('span', { class: 'sl-act', 'data-no-i18n': '', text: labelOf(it.action, opts) }) : null,
      ].filter(Boolean));
    }
    const set = (k) => (e) => { const v = e.target.value; const x = items().find((y) => y.id === it.id); if (x) { x[k] = v; save(); } };
    const list = opts.some((o) => o[0] === it.action) ? opts : opts.concat([[it.action, T('Artık yok')]]);
    const sel = el('select', { class: 'p-in', 'aria-label': 'Adımın Eylemi', 'data-no-i18n': '', onchange: set('action') }, list.map((o) => el('option', { value: o[0], text: o[1] })));
    sel.value = it.action || '';
    const move = (d) => () => change((a) => { const k = a.findIndex((y) => y.id === it.id); if (k + d >= 0 && k + d < a.length) a.splice(k + d, 0, a.splice(k, 1)[0]); });
    return el('div', { class: 'sl-row edit' + (i === cur ? ' on' : '') }, [
      go,
      el('div', { class: 'sl-main' }, [
        el('div', { class: 'sl-fields' }, [
          el('input', { class: 'txt', type: 'text', maxlength: 80, value: it.name || '', placeholder: 'Adım adı', 'aria-label': 'Adım adı', onchange: set('name') }), sel,
        ]),
        el('textarea', { class: 'txt sl-ta', rows: 2, maxlength: 500, placeholder: 'Not: işaret, söz, ışık…', 'aria-label': 'Adım notu', text: it.note || '', onchange: set('note') }),
      ]),
      el('div', { class: 'sl-tools' }, [
        el('button', { class: 'btn ghost small', type: 'button', icon: 'chevron-up', title: 'Yukarı Taşı', 'aria-label': 'Yukarı Taşı', disabled: i === 0, onclick: move(-1) }),
        el('button', { class: 'btn ghost small', type: 'button', icon: 'chevron-down', title: 'Aşağı Taşı', 'aria-label': 'Aşağı Taşı', disabled: i === n - 1, onclick: move(1) }),
        el('button', { class: 'btn ghost small danger', type: 'button', icon: 'trash', title: 'Sil', 'aria-label': T('Sil') + ': ' + (it.name || i + 1), onclick: () => change((a) => { const k = a.findIndex((y) => y.id === it.id); if (k >= 0) a.splice(k, 1); }) }),
      ]),
    ]);
  }

  function body() {
    const el = P().el;
    const list = items(), cur = index(), opts = options(), nxt = list[cur + 1];
    const kids = [];
    if (list.length) {
      kids.push(el('div', { class: 'sl-head' }, [
        el('button', { class: 'btn small', type: 'button', icon: 'prev', text: 'Önceki', disabled: cur <= 0, onclick: () => click(() => step(-1)) }),
        el('button', { class: 'btn sl-go', type: 'button', disabled: !nxt, 'data-no-i18n': '', text: nxt ? T('GO') + ' · ' + (nxt.name || labelOf(nxt.action, opts)) : T('Listenin sonu'), title: T('Sıradaki adıma geç'), onclick: () => click(() => step(1)) }),
        el('span', { class: 'sl-pos', 'data-no-i18n': '', text: (cur + 1) + ' / ' + list.length }),
        el('button', { class: 'btn ghost small', type: 'button', text: 'Başa Al', disabled: cur < 0, title: 'Kalınan yeri sıfırla; ekran değişmez', onclick: () => { setAt(''); repaint(); } }),
        el('button', { class: 'btn ghost small' + (edit ? ' on' : ''), type: 'button', icon: 'pencil', text: edit ? 'Bitti' : 'Düzenle', 'aria-pressed': String(edit), onclick: () => { edit = !edit; repaint(); } }),
      ]));
      kids.push(el('div', { class: 'sl-list' }, list.map((it, i) => row(it, i, list.length, opts, cur))));
    } else {
      kids.push(el('div', { class: 'studio-note dim-hint', text: 'Gösterinin adımlarını sırayla yazın: her adım bir sahneye geçer, bir klip satırı başlatır ya da yalnız not gösterir. Sıradaki adım tek düğmeyle, klavyeyle, MIDI pedalıyla ya da telefondan gelir (Ayarlar, Kısayollar).' }));
    }
    if (edit || !list.length) {
      const room = MAX - list.length;
      kids.push(el('div', { class: 'sl-add' }, [
        el('button', { class: 'btn small', type: 'button', icon: 'plus', text: 'Adım Ekle', disabled: room <= 0, onclick: () => { edit = true; const s = P().activeSceneId && P().activeSceneId(); change((a) => a.push({ id: uid(), name: '', note: '', action: s ? 'scene:' + s : '' })); } }),
        el('button', { class: 'btn ghost small', type: 'button', icon: 'layers', text: 'Kayıtlı Sahneleri Ekle', disabled: room <= 0 || !P().groupScenes().length, onclick: () => { edit = true; change((a) => { for (const s of P().groupScenes().slice(0, room)) a.push({ id: uid(), name: T(s.name || 'Sahne'), note: '', action: 'scene:' + s.id }); }); } }),
      ]));
    }
    host = el('div', { class: 'sl-body' }, kids);
    return host;
  }

  window.SVSetlist = { body, step, goTo, items, index };
})();
