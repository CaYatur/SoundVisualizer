/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KLAVYE KISAYOLLARI PENCERESİ. Kısayollar yalnız README'de yazıyordu; uygulamanın içinde
   bakılacak bir yer yoktu. Liste shared/hotkeys.js'te (tek tanım) ve kullanıcının Ayarlar,
   Kısayollar'da değiştirdiği tuşlarla gösterilir. `?` ile, aramadan ("kısayol") ve üst
   çubuktaki düğmeden açılır; Esc ya da dışına tıklamak kapatır. */
(function () {
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s) || s;
  let node = null;
  let lastFocus = null;

  function isOpen() {
    return !!(node && node.isConnected);
  }

  function close() {
    if (!node) return;
    node.remove();
    node = null;
    document.removeEventListener('keydown', onKey, true);
    if (lastFocus && lastFocus.isConnected && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  function onKey(e) {
    const HK = window.SVHotkeys;
    const cfg = window.SVPanel && window.SVPanel.cfg && window.SVPanel.cfg();
    if (e.key === 'Escape' || (HK && HK.is(e, cfg && cfg.hotkeys, 'help'))) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  function combo(el, keys) {
    const c = el('span', { class: 'keys-help-combo' });
    keys.forEach((k, i) => {
      if (i) c.appendChild(el('span', { class: 'keys-help-plus', text: '+' }));
      // Tuş adı çevrilmez ("Alt" sözlükte Türkçe sözcük); yalnız Boşluk Tuşu
      c.appendChild(el('kbd', { text: window.SVHotkeys.keyText(k, tr) }));
    });
    return c;
  }

  function open() {
    if (isOpen()) { close(); return; }
    const P = window.SVPanel;
    const HK = window.SVHotkeys;
    if (!P || !HK || !document.body) return;
    const el = P.el;
    const mac = !!(window.SV_PLATFORM && window.SV_PLATFORM.isMac);
    const body = el('div', { class: 'keys-help-body' });
    const cfg = P.cfg && P.cfg();
    HK.groups(cfg && cfg.hotkeys, mac).forEach((g) => {
      body.appendChild(el('div', { class: 'keys-help-group', text: tr(g.title) }));
      const list = el('div', { class: 'keys-help-list' });
      g.keys.forEach((row) => {
        // Birden çok tuşu olan eylem: hepsi alt alta
        list.appendChild(el('span', { class: 'keys-help-combos' }, [row.keys].concat(row.alts || []).map((k) => combo(el, k))));
        list.appendChild(el('span', { class: 'keys-help-text', text: tr(row.text) + (row.n ? ' (' + row.n + ')' : '') }));
      });
      body.appendChild(list);
    });
    const closeBtn = el('button', { class: 'btn small', type: 'button', icon: 'x', title: tr('Kapat (Esc)'), 'aria-label': tr('Kapat (Esc)'), onclick: close });
    node = el('div', { class: 'ask-backdrop keys-help-backdrop' }, [
      el('div', { class: 'ask-panel keys-help', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Klavye kısayolları') }, [
        el('div', { class: 'keys-help-head' }, [el('div', { class: 'ask-title', text: tr('Klavye kısayolları') }), closeBtn]),
        body,
        el('div', { class: 'ask-text keys-help-more', text: tr(HK.MORE) }),
        el('div', { class: 'keys-help-foot' }, [
          el('span', { class: 'ask-text', text: tr('Tuşlar Ayarlar, Kısayollar bölümünden değiştirilebilir ya da kaldırılabilir.') }),
          el('button', {
            class: 'btn small', type: 'button', text: tr('Kısayolları Düzenle'),
            onclick: () => {
              close();
              if (P.openSettings) P.openSettings();
              setTimeout(() => {
                const n = document.querySelector('.hk-panel');
                if (n) { n.scrollIntoView({ block: 'start' }); const s = n.querySelector('.hk-search'); if (s) s.focus(); }
              }, 60);
            },
          }),
        ]),
      ]),
    ]);
    node.addEventListener('mousedown', (e) => { if (e.target === node) close(); });
    lastFocus = document.activeElement;
    document.body.appendChild(node);
    document.addEventListener('keydown', onKey, true);
    closeBtn.focus();
  }

  window.SVShortcutsHelp = { open, close, isOpen };
})();
