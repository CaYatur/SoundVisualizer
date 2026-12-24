/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DÖNDÜRME VE VİDEO DUVARI KARTI (Çıktı). Hesap: shared/output-layout.js */
(function () {
  const L = () => window.SVOutputLayout;
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  let displays = [];

  const nameOf = (d) => d.label || T('Ekran') + ' ' + d.id;
  const note = (text) => P().el('div', { class: 'studio-note dim-hint', text: T(text) });

  function save() { P().push(true); P().rerender(); }

  function pick(options, value, onChange) {
    const el = P().el;
    const s = el('select', { class: 'p-in', onchange: (e) => onChange(e.target.value) },
      options.map(([v, text]) => el('option', { value: v, text })));
    s.value = value;
    return s;
  }

  /* Ekran başına seçim: önce varsayılan, birden çok ekran varsa her biri için ayrı satır */
  function perDisplay(map, options, normal) {
    const p = P();
    const set = (key, v) => { if (v === '') delete map[key]; else map[key] = v; save(); };
    const rows = [p.row(T(displays.length > 1 ? 'Tüm Ekranlar' : 'Ekran'), pick(options, String(normal(map.default)), (v) => set('default', v)))];
    if (displays.length > 1) {
      for (const d of displays) {
        const has = Object.prototype.hasOwnProperty.call(map, d.id);
        rows.push(p.row(nameOf(d), pick([['', T('Tüm Ekranlar ile aynı')]].concat(options), has ? String(normal(map[d.id])) : '', (v) => set(String(d.id), v))));
      }
    }
    return rows;
  }

  function mm(label, wall, key, min) {
    const p = P();
    return p.row(T(label), p.el('span', { class: 'wall-mm' }, [
      p.el('input', {
        class: 'p-in tiny', type: 'number', step: 'any', min, value: wall[key], 'aria-label': T(label),
        onchange: (e) => { wall[key] = e.target.value; wall[key] = L().normWall(wall)[key]; save(); },
      }),
      p.el('span', { text: 'mm' }),
    ]));
  }

  // Duvarın ölçekli şeması: boşluklar gerçek oranında
  function diagram(root, wall) {
    const el = P().el;
    const pl = L().plane(wall);
    const cells = [];
    const users = new Map();
    for (const d of displays) {
      const on = L().wallOf(root, d.id);
      if (on && on.cell !== 'all') users.set(on.cell, (users.get(on.cell) || []).concat(nameOf(d)));
    }
    for (const q of L().parts({ wall, cell: 'all' })) {
      const c = Math.round(q.dx * wall.cols);
      const r = Math.round(q.dy * wall.rows);
      const who = users.get(c + ',' + r);
      cells.push(el('div', {
        class: 'wall-cell' + (who ? ' on' : ''), title: who ? who.join(', ') : '',
        style: `left:${q.sx * 100}%;top:${q.sy * 100}%;width:${q.sw * 100}%;height:${q.sh * 100}%`,
        text: (c + 1) + '·' + (r + 1),
      }));
    }
    return el('div', { class: 'wall-map', 'aria-hidden': 'true', style: `aspect-ratio:${pl.w}/${pl.h};max-width:min(100%, ${Math.round((260 * pl.w) / pl.h)}px)` }, cells);
  }

  function costText(root) {
    const d = displays.find((x) => x.isPrimary) || displays[0];
    if (!d || !d.size) return '';
    const on = L().wallOf(root, d.id);
    if (!on) return T('Bu ekran duvarda değil:') + ' ' + nameOf(d);
    const rot = L().rotationOf(root, d.id) % 180 !== 0;
    const w = d.size.width * (d.scaleFactor || 1);
    const h = d.size.height * (d.scaleFactor || 1);
    const r = L().renderSize(rot ? h : w, rot ? w : h, on);
    return nameOf(d) + ': ' + T('sahne') + ' ' + r.w + ' × ' + r.h + ' ' + T('çizilir') + ' (' + r.cost.toFixed(1) + '×)'
      + (r.detail < 0.995 ? ' · ' + T('ayrıntı') + ' %' + Math.round(r.detail * 100) : '');
  }

  function panel() {
    const p = P();
    const cfg = p.cfg();
    const root = cfg.outputLayout || (cfg.outputLayout = window.SV.defaultConfig().outputLayout);
    root.rotate = root.rotate || {};
    root.cells = root.cells || {};
    root.wall = L().normWall(root.wall);
    const wall = root.wall;
    const angles = [['0', T('Yok')], ['90', T('90° sağa')], ['180', '180°'], ['270', T('90° sola')]];
    const nodes = [
      p.el('div', { class: 'wall-title', text: T('Döndürme') }),
      ...perDisplay(root.rotate, angles, (v) => (L().rotationOf({ rotate: { default: v } }, null))),
      note('Dik asılmış ama bilgisayara yatay görünen ekranlar için: sahne dik çizilir, kırpılmaz. İşletim sistemi ekranı zaten döndürüyorsa kapalı bırakın.'),
      p.toggle(T('Video Duvarı'), 'outputLayout.wall.enabled', { rebuild: true }),
    ];
    if (wall.enabled) {
      const places = [['all', T('Bütün duvar (tek sinyal)')]];
      for (let r = 0; r < wall.rows; r++) for (let c = 0; c < wall.cols; c++) places.push([c + ',' + r, T('Sütun') + ' ' + (c + 1) + ', ' + T('Satır') + ' ' + (r + 1)]);
      places.push(['none', T('Duvarda değil')]);
      const count = Array.from({ length: L().MAX_GRID }, (_, i) => [String(i + 1), String(i + 1)]);
      const cost = costText(root);
      nodes.push(
        p.row(T('Yan Yana Panel'), pick(count, String(wall.cols), (v) => { wall.cols = +v; save(); })),
        p.row(T('Üst Üste Panel'), pick(count, String(wall.rows), (v) => { wall.rows = +v; save(); })),
        mm('Görünen Genişlik', wall, 'w', 10),
        mm('Görünen Yükseklik', wall, 'h', 10),
        mm('Yatay Boşluk', wall, 'gapX', 0),
        mm('Dikey Boşluk', wall, 'gapY', 0),
        note('Genişlik ve yükseklik, tek panelin görüntü veren alanıdır. Boşluk, yan yana iki görüntü alanının arasıdır: iki çerçevenin kalınlığı artı aradaki açıklık.'),
        diagram(root, wall),
        p.el('div', { class: 'wall-title sub', text: T('Hangi Çıkış Hangi Panelde') }),
        ...perDisplay(root.cells, places, (v) => L().normCell(v, wall)),
        p.row(T('Ayrıntı'), pick([['balanced', T('Dengeli')], ['sharp', T('Keskin (daha çok GPU)')]], wall.quality, (v) => { wall.quality = v; save(); })),
        ...(cost ? [note(cost)] : []),
        p.toggle(T('Hizalama Deseni'), 'outputLayout.wall.pattern'),
        note('Desendeki çember ve köşegenler panelden panele kırılmadan geçmeli; kırılıyorsa boşluğu değiştirin.'),
        note('Tek sinyalle beslenen duvar en iyisidir: sahne bir kez çizilir, paneller hep aynı karede kalır. Her panel ayrı ekransa sahne her ekranda ayrı çizilir; saat ortaktır ama parçacık, MilkDrop gibi rastgeleliği olan sahnelerde panel sınırında fark görülebilir.'),
      );
    }
    nodes.push(note('Yalnız ekran çıkışlarına uygulanır. Yüzen pencere, OBS, Spout/Syphon, sanal kamera, kayıt ve dışa aktarılan video tam sahneyi alır.'));
    return p.el('div', { class: 'control-panel' }, nodes);
  }

  async function init() {
    try { displays = (await window.api.getDisplays()) || []; } catch { displays = []; }
    if (window.api && window.api.onDisplaysChanged) window.api.onDisplaysChanged(async () => { try { displays = (await window.api.getDisplays()) || []; } catch { /* eski liste */ } });
  }
  window.addEventListener('load', () => setTimeout(init, 500));
  window.SVOutputLayoutPanel = { panel };
})();
