/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* AYARLAR > KISAYOLLAR. Kayıttaki (shared/hotkeys.js) her eylemin tuşları görünür;
   tuş eklenir, kaldırılır ya da varsayılana döner. Kullanıcının değiştirdikleri
   `cfg.hotkeys` içinde (kayıt yoksa varsayılan, boş liste = tuşu kaldırılmış).

   Tuş kaydı: "Tuş Ekle"ye basınca sıradaki bileşim yakalanır. Esc de atanabilir bir tuş
   olduğu için kayıt Esc ile değil Vazgeç düğmesiyle biter. Kayıt sürerken panelin ve ana
   sürecin kendi kısayolları (yakınlaştırma dahil) çalışmaz (HK.capturing, hotkeys:capture).
   Aynı yerde çalışan başka bir eylemin tuşu seçilirse sorulur: o eylemden alınıp buna mı
   verilsin. Değiştirilemeyen tuşlar gerekçeleriyle altta listelenir. */
(function () {
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s) || s;
  const HK = () => window.SVHotkeys;
  const P = () => window.SVPanel;
  const mac = () => !!(window.SV_PLATFORM && window.SV_PLATFORM.isMac);

  let host = null;
  let query = '';
  let capture = null; // { id, listener }

  const overrides = () => {
    const cfg = P() && P().cfg();
    return HK().clean(cfg && cfg.hotkeys);
  };
  function save(next) {
    const cfg = P() && P().cfg();
    if (!cfg) return;
    cfg.hotkeys = HK().clean(next);
    P().push(true);
    paint();
  }

  function actionText(a) {
    return tr(a.label || a.text) + (a.n ? ' (' + a.n + ')' : '');
  }

  function stopCapture() {
    if (!capture) return;
    window.removeEventListener('keydown', capture.listener, true);
    window.removeEventListener('pointerdown', capture.away, true);
    capture = null;
    HK().capturing = false;
    if (window.api && window.api.hotkeyCapture) window.api.hotkeyCapture(false);
  }

  async function take(id, chord) {
    const H = HK();
    let ov = overrides();
    if (H.RESERVED[chord]) {
      P().toast(tr('Bu tuş atanamaz') + ': ' + H.label(chord, mac(), tr) + '. ' + tr(H.RESERVED[chord]), 'warn');
      return false;
    }
    if (H.keysOf(id, ov).indexOf(chord) >= 0) return true;
    const other = H.owner(chord, ov, id);
    if (other) {
      const b = H.ACTIONS.find((x) => x.id === other);
      const min = b && b.min && H.keysOf(other, ov).length <= b.min;
      if (min) {
        P().toast(tr('Bu tuş kurtarma için kalan son tuş; önce kurtarmaya başka bir tuş ekleyin.'), 'warn');
        return false;
      }
      const ok = await P().confirm(
        H.label(chord, mac(), tr) + ' ' + tr('şu anda başka bir eylemin tuşu') + ': ' + actionText(b) + '. '
          + tr('O eylemden alınıp bu eyleme verilsin mi?'),
        { title: tr('Tuş zaten kullanılıyor'), okText: tr('Bu Eyleme Ver') });
      if (!ok) return false;
      ov = H.removeChord(ov, other, chord);
    }
    save(H.addChord(ov, id, chord));
    return true;
  }

  function startCapture(id) {
    stopCapture();
    const H = HK();
    const listener = (e) => {
      // Ayarlar sayfasından çıkıldıysa kayıt biter, tuş kendi işine gider
      if (!host || !host.isConnected) { stopCapture(); return; }
      const chord = H.chordOf(e);
      if (!chord) return; // yalnız değiştirici tuş: bekle
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const target = capture && capture.id;
      stopCapture();
      take(target, chord).then(() => paint());
    };
    /* Kayıt sürerken başka bir yere tıklamak kaydı bitirir: arama kutusuna tıklayıp
       yazmaya başlayınca ilk harf eyleme atanıyordu. */
    const away = (e) => {
      const t = e.target;
      if (t && t.closest && t.closest('.hk-row.capturing')) return;
      stopCapture();
      // Çizim tıklamadan SONRA: hemen çizilirse tıklanan düğme yok olur, tıklama kaybolur
      window.addEventListener('pointerup', () => setTimeout(paint, 0), { once: true });
    };
    capture = { id, listener, away };
    H.capturing = true;
    if (window.api && window.api.hotkeyCapture) window.api.hotkeyCapture(true);
    window.addEventListener('keydown', listener, true);
    window.addEventListener('pointerdown', away, true);
    paint();
  }

  function chip(el, id, chord, removable) {
    const H = HK();
    const parts = H.parts(chord, mac());
    const combo = el('span', { class: 'hk-combo' });
    parts.forEach((k, i) => {
      if (i) combo.appendChild(el('span', { class: 'keys-help-plus', text: '+' }));
      combo.appendChild(el('kbd', { text: H.keyText(k, tr) }));
    });
    const name = H.label(chord, mac(), tr);
    return el('span', { class: 'hk-chip' }, [
      combo,
      el('button', {
        class: 'btn small icon-only ghost', type: 'button', icon: 'x',
        title: removable ? tr('Bu tuşu kaldır') + ': ' + name : tr('Kurtarma için en az bir tuş kalmalı'),
        'aria-label': tr('Bu tuşu kaldır') + ': ' + name,
        disabled: !removable,
        onclick: () => save(H.removeChord(overrides(), id, chord)),
      }),
    ]);
  }

  function row(el, a, ov) {
    const H = HK();
    const keys = H.keysOf(a.id, ov);
    const changed = keys.join('|') !== a.keys.join('|');
    const capturing = capture && capture.id === a.id;
    const removable = !(a.min && keys.length <= a.min);
    const keyCell = el('div', { class: 'hk-keys' }, capturing
      ? [el('span', { class: 'hk-wait', role: 'status', text: tr('Bir tuş bileşimine basın…') })]
      : keys.length ? keys.map((c) => chip(el, a.id, c, removable)) : [el('span', { class: 'hk-none', text: tr('Tuş yok') })]);
    const tools = el('div', { class: 'hk-tools' }, [
      capturing
        ? el('button', { class: 'btn small', type: 'button', text: tr('Vazgeç'), onclick: () => { stopCapture(); paint(); } })
        : el('button', { class: 'btn small', type: 'button', icon: 'plus', text: tr('Tuş Ekle'), title: tr('Bu eyleme yeni bir tuş bileşimi ata'), onclick: () => startCapture(a.id) }),
      changed && !capturing
        ? el('button', { class: 'btn small ghost', type: 'button', text: tr('Varsayılan'), title: tr('Varsayılan tuşlar') + ': ' + (a.keys.length ? a.keys.map((c) => H.label(c, mac(), tr)).join(', ') : tr('Tuş yok')), onclick: () => save(H.resetAction(overrides(), a.id)) })
        : null,
    ]);
    return el('div', { class: 'hk-row' + (changed ? ' changed' : '') + (capturing ? ' capturing' : ''), 'data-hk': a.id }, [
      el('div', { class: 'hk-name', text: actionText(a) }),
      keyCell,
      tools,
    ]);
  }

  function matches(a, ov) {
    if (!query) return true;
    const H = HK();
    const fold = (s) => (window.SVText && window.SVText.fold ? window.SVText.fold(s) : String(s).toLowerCase());
    const hay = fold(actionText(a) + ' ' + a.text + ' ' + tr(a.group) + ' ' + H.keysOf(a.id, ov).map((c) => H.label(c, mac(), tr) + ' ' + c).join(' '));
    return fold(query).split(/\s+/).filter(Boolean).every((w) => hay.indexOf(w) >= 0);
  }

  // Kapalı başlayan gruplar ve açıklamaları
  const FOLD_NOTES = {
    'Atanabilir Eylemler': 'MIDI, OSC ve telefonla aynı eylemler; varsayılan tuşları yok. Bağladığınız tuş panelde ve çıkış penceresinde çalışır.',
    'Zaman Çizelgesi': 'Zaman sayfasında, bir yazı alanında değilken çalışır; orada panel kısayollarından önce gelir.',
    'Düzen Editörü': 'Düzen editörü açıkken çalışır.',
    'Şekil Düzenleyici': 'Şekil listesi odaktayken çalışır.',
  };
  const openGroups = new Set();

  function paint() {
    // Kart sayfaya eklenmeden de çizilir (panel() dönmeden önce)
    if (!host || !P() || !HK()) return;
    const el = P().el;
    const H = HK();
    const ov = overrides();
    const body = [];
    const clash = H.conflicts(ov);
    if (clash.length) {
      body.push(el('div', { class: 'studio-note warn', text: tr('Aynı yerde iki eyleme bağlı tuşlar var; ilk eylem çalışır') + ': '
        + clash.map((c) => H.label(c.chord, mac(), tr)).join(', ') }));
    }
    const groups = [];
    for (const a of H.ACTIONS) {
      let g = groups.find((x) => x.title === a.group);
      if (!g) { g = { title: a.group, rows: [] }; groups.push(g); }
      if (matches(a, ov)) g.rows.push(a);
    }
    let shown = 0;
    for (const g of groups) {
      if (!g.rows.length) continue;
      shown += g.rows.length;
      const rows = g.rows.map((a) => row(el, a, ov));
      const note = FOLD_NOTES[g.title];
      if (note && !query) {
        /* Uzun ya da yalnız bir düzenleyicide geçerli gruplar kapalı başlar. Değiştirilmiş
           (atanabilir eylemlerde: bağlanmış) satırı olan, tuş beklenen ya da kullanıcının
           açtığı grup açık kalır: düzenleme sonrası yeniden çizimde kapanmasın. */
        const touched = g.rows.filter((a) => (g.title === 'Atanabilir Eylemler'
          ? H.keysOf(a.id, ov).length > 0
          : Object.prototype.hasOwnProperty.call(ov || {}, a.id))).length;
        const det = el('details', { class: 'hk-group hk-more' }, [
          el('summary', { class: 'hk-group-title', text: tr(g.title) + (touched ? ' (' + touched + ')' : '') }),
          el('div', { class: 'studio-note dim-hint', text: tr(note) }),
        ].concat(rows));
        if (touched || openGroups.has(g.title) || (capture && g.rows.some((a) => a.id === capture.id))) det.open = true;
        det.addEventListener('toggle', () => { if (det.open) openGroups.add(g.title); else openGroups.delete(g.title); });
        body.push(det);
      } else {
        body.push(el('div', { class: 'hk-group' }, [el('div', { class: 'hk-group-title', text: tr(g.title) })].concat(rows)));
      }
    }
    if (!shown) body.push(el('div', { class: 'studio-note dim-hint', text: tr('Aramayla eşleşen kısayol yok.') }));
    if (!query) {
      body.push(el('div', { class: 'hk-group' }, [
        el('div', { class: 'hk-group-title', text: tr('Değiştirilemeyen tuşlar') }),
        el('div', { class: 'hk-fixed' }, H.FIXED.map((f) => el('div', { class: 'hk-fixed-row' }, [
          el('div', { class: 'hk-fixed-keys', text: tr(f.keys) }),
          el('div', { class: 'hk-fixed-text', text: tr(f.text) }),
        ]))),
      ]));
    }
    const list = host.querySelector('.hk-list');
    if (list) list.replaceChildren.apply(list, body);
    const reset = host.querySelector('.hk-reset');
    if (reset) reset.disabled = !Object.keys(ov).length;
  }

  function panel() {
    const p = P();
    if (!p || !HK()) return null;
    const el = p.el;
    stopCapture();
    const search = el('input', {
      type: 'search', class: 'hk-search', value: query, placeholder: tr('Kısayollarda ara'), 'aria-label': tr('Kısayollarda ara'),
      oninput: (e) => { query = e.target.value; paint(); },
    });
    host = el('div', { class: 'ctrl hk-panel' }, [
      el('div', { class: 'studio-note dim-hint', text: tr('Her eylemin tuşlarını değiştirin, kaldırın ya da yeni tuş ekleyin. Ctrl ya da Alt kullanmayan tuşlar yazı alanlarında çalışmaz; Zaman ve Stüdyo sayfalarında da o sayfanın düzenleyicisine kalır.') }),
      el('div', { class: 'hk-head' }, [
        search,
        el('button', {
          class: 'btn small hk-reset', type: 'button', text: tr('Tümünü Varsayılana Döndür'),
          onclick: async () => {
            const ok = await p.confirm(tr('Bütün kısayollar varsayılan tuşlarına dönecek; eklediğiniz ve kaldırdığınız tuşlar silinir.'), { danger: true, okText: tr('Varsayılana Döndür') });
            if (ok) save({});
          },
        }),
      ]),
      el('div', { class: 'hk-list' }),
    ]);
    paint();
    return host;
  }

  window.SVHotkeysPanel = { panel, paint, stopCapture, capturing: () => !!capture };
})();
