/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ŞEKİL KATMANININ AYARLARI (#1177; masaüstündeki src/admin/scene-panels.js shapeKids).

   Aynı model (src/shared/shapes.js) ve aynı alanlar: şekil listesi (ekle, hazır tasarım, çoğalt,
   sıra, gizle, sil), hizalama, tür, konum ve boyut, dolgu, kenar, gölge ve en çok üç sese tepki.
   Dokunmatik ekranda çoklu seçim yok; bunun yerine grup korunur: gruptaki bir şeklin konumu
   değişince grubun hepsi aynı kadar kayar, hizalama da grubu tek birim sayar. Değerler katmanın
   ham kaydına yazılır; okunan değer normalize edilmiş hâlden gelir (eksik alan varsayılanda kalır).
   android/js-tests/shape-editor.test.js masaüstündeki alanların burada da olduğunu denetler. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon } = S;
  const SH = () => window.SVShapes;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  const TYPE_LABELS = [['rect', 'Dikdörtgen'], ['ellipse', 'Daire / Elips'], ['line', 'Çizgi'], ['arrow', 'Ok'], ['polygon', 'Çokgen'], ['star', 'Yıldız']];
  /* Türün kendi küçük çizimi (masaüstündekiyle aynı); currentColor tema rengini izler */
  const SHAPE_SVG = {
    rect: '<rect x="2.5" y="4.5" width="11" height="7" rx="1.5"/>',
    ellipse: '<ellipse cx="8" cy="8" rx="5.5" ry="5.5"/>',
    line: '<path d="M2.5 8h11"/>',
    arrow: '<path d="M2.5 8h10M9.5 4.5 13 8l-3.5 3.5"/>',
    polygon: '<path d="M8 2.2 13 5.1v5.8L8 13.8 3 10.9V5.1z"/>',
    star: '<path d="m8 2 1.8 3.8 4.1.5-3 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1-3-2.9 4.1-.5z"/>',
    path: '<path d="M3 12 7 4l3 5 3-3"/>',
  };
  function shapeIcon(type) {
    const span = h('span', { class: 'shape-ic', 'aria-hidden': 'true' });
    span.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + (SHAPE_SVG[type] || SHAPE_SVG.rect) + '</svg>';
    return span;
  }
  /* Hazır tasarımlar: masaüstündekilerle aynı (tek dokunuşla birden çok şekil, birlikte grup) */
  const DESIGNS = [
    { id: 'lowerthird', label: 'Alt Bant', icon: 'align-bottom', make: (K) => [
      K.makeShape('rect', { name: 'Alt Bant', x: 0.5, y: 0.84, w: 1.3, h: 0.13, radius: 0.3, fill: 'linear', gradAngle: 0, shadowBlur: 0.02 }),
      K.makeShape('rect', { name: 'Vurgu', x: 0.5, y: 0.915, w: 1.3, h: 0.012, radius: 1, fill: 'solid', fillColor: 'theme:1' }),
    ] },
    { id: 'frame', label: 'Çerçeve', icon: 'fullscreen', make: (K) => [
      K.makeShape('rect', { name: 'Çerçeve', x: 0.5, y: 0.5, w: 1.62, h: 0.9, radius: 0.06, fill: 'none', strokeWidth: 0.008, strokeColor: 'theme:0' }),
    ] },
    { id: 'badge', label: 'Rozet', icon: 'star', make: (K) => [
      K.makeShape('ellipse', { name: 'Rozet', x: 0.86, y: 0.18, w: 0.22, h: 0.22, fill: 'radial', strokeWidth: 0.008, strokeColor: K.CUSTOM.light, reacts: [{ effect: 'pulse', source: 'onsetTrig', amount: 0.6 }] }),
      K.makeShape('star', { name: 'Yıldız', x: 0.86, y: 0.18, w: 0.12, h: 0.12, fill: 'solid', fillColor: K.CUSTOM.light }),
    ] },
    { id: 'divider', label: 'Ayraç', icon: 'minus', make: (K) => [
      K.makeShape('line', { name: 'Ayraç', x: 0.5, y: 0.5, w: 0.8, strokeWidth: 0.006, cap: 'round' }),
    ] },
    { id: 'pointer', label: 'İşaretçi Ok', icon: 'arrow-right', make: (K) => [
      K.makeShape('arrow', { name: 'Ok', x: 0.5, y: 0.5, w: 0.3, strokeWidth: 0.016, head: 'triangle', reacts: [{ effect: 'scale', source: 'bass', amount: 0.4 }] }),
    ] },
  ];
  const BLEND_LABELS = [['normal', 'Normal'], ['add', 'Ekle'], ['screen', 'Perde'], ['multiply', 'Çarp'], ['overlay', 'Bindirme']];
  const REACT_EFFECTS = [['pulse', 'Nabız (tetikte büyü)'], ['scale', 'Ölçek'], ['opacity', 'Saydamlık'], ['rotate', 'Dönüş'], ['wobble', 'Salınım'], ['shake', 'Titreşim'], ['stretch', 'Yatay Esneme'], ['lift', 'Yükselme']];
  const REACT_SOURCES = [['bass', 'Bas'], ['mid', 'Orta'], ['treble', 'Tiz'], ['level', 'Genel Düzey'], ['onset', 'Vuruş Zarfı'], ['onsetTrig', 'Vuruş (tetik)'],
    ['kickTrig', 'Bas Davul (tetik)'], ['snareTrig', 'Trampet (tetik)'], ['hatTrig', 'Hi-hat (tetik)'],
    ['band0', 'Spektrum 1 (en alçak)'], ['band1', 'Spektrum 2'], ['band2', 'Spektrum 3'], ['band3', 'Spektrum 4'], ['band4', 'Spektrum 5'], ['band5', 'Spektrum 6'], ['band6', 'Spektrum 7'], ['band7', 'Spektrum 8 (en tiz)']];
  const REACT_PRESETS = [
    ['Vuruşta Nabız', { effect: 'pulse', source: 'onsetTrig', amount: 0.8, smooth: 0.3 }],
    ['Bas Davulla Nabız', { effect: 'pulse', source: 'kickTrig', amount: 0.9, smooth: 0.25 }],
    ['Basla Büyü', { effect: 'scale', source: 'bass', amount: 0.6, smooth: 0.35 }],
    ['Düzeyle Parla', { effect: 'opacity', source: 'level', amount: 1, smooth: 0.3 }],
    ['Salınım', { effect: 'wobble', source: 'level', amount: 0.7, smooth: 0.4 }],
    ['Tizle Titreşim', { effect: 'shake', source: 'treble', amount: 0.6, smooth: 0.2 }],
    ['Ortayla Esne', { effect: 'stretch', source: 'mid', amount: 0.5, smooth: 0.35 }],
  ];
  const SAFE = 0.05; // tek birim hizalaması güvenli alanın kenarına (masaüstüyle aynı)
  const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  const selOf = new Map(); // katman kimliği → seçili şekil kimliği
  let tab = 'place';

  const itemsOf = (l) => (l && l.settings && l.settings.shape && Array.isArray(l.settings.shape.items) ? l.settings.shape.items : []);
  const groupOf = (s) => (s && typeof s.group === 'string' && s.group ? s.group : '');
  const r4 = (v) => Math.round(v * 10000) / 10000;
  const lineLike = (n) => n.type === 'line' || n.type === 'arrow';
  const perMille = (v) => (+v * 1000).toFixed(0) + '‰';
  /* Çıkışın en-boy oranı (hizalama ve dağıtma kutuları; daire her oranda daire kalır) */
  function aspect() {
    const st = document.getElementById('stage');
    const w = st ? st.clientWidth : window.innerWidth;
    const hh = st ? st.clientHeight : window.innerHeight;
    return w > 0 && hh > 0 ? w / hh : 16 / 9;
  }
  /* Şekillerin kutusu tuvalin oranında (gölge hariç) */
  function boxOf(list) {
    const K = SH();
    const W = 1000 * aspect();
    const H = 1000;
    const u = K.unionBounds(list.map((s, i) => K.bounds(Object.assign({}, K.normalizeShape(s, i), { shadowBlur: 0, shadowX: 0, shadowY: 0 }), W, H)));
    return u ? { x: u.x / W, y: u.y / H, w: u.w / W, h: u.h / H } : null;
  }
  /* Bir şeklin birimi: gruptaysa grubun hepsi */
  function unitOf(items, s) {
    const g = groupOf(s);
    return g ? items.filter((x) => groupOf(x) === g) : [s];
  }
  function shift(list, dx, dy) {
    const K = SH();
    for (const s of list) {
      const n = K.normalizeShape(s, 0);
      if (dx) s.x = r4(Math.max(-1, Math.min(2, n.x + dx)));
      if (dy) s.y = r4(Math.max(-1, Math.min(2, n.y + dy)));
    }
  }
  function nameOf(n, i) {
    if (n.name) return n.name;
    const t = TYPE_LABELS.find(([k]) => k === n.type);
    return tr(t ? t[1] : 'Şekil') + ' ' + (i + 1);
  }

  function controls(getLayer, set, ctx) {
    const root = h('div', { class: 'shape-ed' });
    const write = (fn) => set((x) => {
      x.settings = x.settings || {};
      const bag = (x.settings.shape = x.settings.shape && typeof x.settings.shape === 'object' ? x.settings.shape : { items: [] });
      if (!Array.isArray(bag.items)) bag.items = [];
      fn(bag.items);
    });
    // Kimliksiz eski kayıt: düzenleme kimlikle yapıldığı için önce kimlik verilir
    {
      const raw = itemsOf(getLayer());
      if (raw.some((s) => !s || typeof s.id !== 'string' || !ID_RE.test(s.id))) {
        write((items) => items.forEach((s) => { if (s && (typeof s.id !== 'string' || !ID_RE.test(s.id))) s.id = SH().newId(); }));
      }
    }
    const lid = () => { const l = getLayer(); return l ? l.id : ''; };
    const selId = () => {
      const items = itemsOf(getLayer());
      const cur = selOf.get(lid());
      if (cur && items.some((s) => s && s.id === cur)) return cur;
      const first = items.find((s) => s && s.id);
      return first ? first.id : '';
    };
    const select = (id) => { selOf.set(lid(), id); paint(); };
    /* Seçili şekle yazım (ham kayıt, kimlikle bulunur) */
    const edit = (fn) => write((items) => { const s = items.find((x) => x && x.id === selId()); if (s) fn(s, items); });
    const put = (k) => (v) => edit((s) => { s[k] = v; });
    /* Konum: gruptaki şekil değişince grubun hepsi aynı kadar kayar */
    const putPos = (k) => (v) => edit((s, items) => {
      const n = SH().normalizeShape(s, 0);
      const d = v - n[k];
      if (!d) return;
      shift(unitOf(items, s), k === 'x' ? d : 0, k === 'y' ? d : 0);
    });

    function paint() {
      root.textContent = '';
      const K = SH();
      if (!K) { root.appendChild(h('div', { class: 'hint', text: 'Şekil modeli yüklenemedi.' })); return; }
      const raw = itemsOf(getLayer());
      const items = K.normalizeShapes(raw);
      const sid = selId();
      root.appendChild(listCard(K, raw, items, sid));
      const idx = items.findIndex((s) => s.id === sid);
      if (idx < 0) return;
      root.appendChild(alignCard(K, raw, idx));
      const n = items[idx];
      const tabsList = [['place', 'Konum'], lineLike(n) ? null : ['fill', 'Dolgu'], ['stroke', lineLike(n) ? 'Çizgi' : 'Kenar'], ['shadow', 'Gölge'], ['react', 'Sese Tepki']].filter(Boolean);
      if (!tabsList.some(([k]) => k === tab)) tab = 'place';
      const pane = h('div', { class: 'edit-pane' });
      const show = (t) => {
        tab = t;
        pane.textContent = '';
        const fresh = SH().normalizeShapes(itemsOf(getLayer())).find((s) => s.id === selId());
        if (!fresh) return;
        const i = SH().normalizeShapes(itemsOf(getLayer())).findIndex((s) => s.id === fresh.id);
        const PANES = { place: placeKids, fill: fillKids, stroke: strokeKids, shadow: shadowKids, react: reactKids };
        for (const k of (PANES[t] || placeKids)(fresh, i, () => show(tab))) pane.appendChild(k);
      };
      root.appendChild(U.tabs(tabsList, tab, show));
      root.appendChild(pane);
      show(tab);
    }

    // ---- Liste ve araçlar
    function listCard(K, raw, items, sid) {
      const kids = [];
      if (!items.length) {
        kids.push(h('div', { class: 'empty', text: 'Henüz şekil yok' }));
        kids.push(h('div', { class: 'hint', text: 'Aşağıdaki "Şekil Ekle" ile bir dikdörtgen, daire, ok ya da alt bant gibi hazır bir tasarım ekleyin.' }));
      }
      const list = h('div', { class: 'shape-list', role: 'listbox', 'aria-label': tr('Şekiller') });
      items.forEach((n, i) => {
        const on = n.id === sid;
        const grouped = !!groupOf(n);
        list.appendChild(h('div', { class: 'shape-row' + (on ? ' sel' : '') + (n.visible ? '' : ' off'), role: 'option', 'aria-selected': on ? 'true' : 'false' }, [
          h('button', { class: 'shape-pick', onclick: () => select(n.id) }, [
            shapeIcon(n.type),
            h('span', { class: 'shape-name', 'data-user-text': '', text: nameOf(n, i) }),
            grouped ? h('span', { class: 'shape-tag', text: 'Grupta' }) : null,
            // isReactive bir liste alır (görünür ve miktarı sıfırdan büyük tepki)
            K.isReactive && K.isReactive([n]) ? h('span', { class: 'shape-tag', text: 'Ses' }) : null,
          ]),
          h('button', {
            class: 'iconbtn plain', 'aria-label': tr(n.visible ? 'Gizle' : 'Göster'), title: tr(n.visible ? 'Gizle' : 'Göster'),
            onclick: () => { write((arr) => { const s = arr.find((x) => x && x.id === n.id); if (s) s.visible = !n.visible; }); paint(); },
          }, [icon(n.visible ? 'eye' : 'eye-off')]),
        ]));
      });
      if (items.length) kids.push(list);
      const full = items.length >= K.MAX_ITEMS;
      const at = items.findIndex((s) => s.id === sid);
      const cur = at >= 0 ? items[at] : null;
      const btn = (ic, label, fn, opt) => h('button', { class: 'btn' + (opt && opt.cls ? ' ' + opt.cls : ''), disabled: opt && opt.off ? true : null, onclick: fn }, [icon(ic), h('span', { text: label })]);
      kids.push(h('div', { class: 'btn-row shape-tools' }, [
        btn('plus', 'Şekil Ekle', () => addShape(), { off: full }),
        btn('sparkles', 'Hazır tasarımlar', () => addDesign(), { off: full }),
        cur ? btn('copy', 'Çoğalt', () => duplicate(), { off: full }) : null,
        cur ? btn('arrow-up', 'Öne Getir', () => move(1), { off: at >= items.length - 1 }) : null,
        cur ? btn('arrow-down', 'Arkaya Gönder', () => move(-1), { off: at <= 0 }) : null,
        cur && groupOf(cur) ? btn('ungroup', 'Gruptan çıkar', () => { edit((s) => { s.group = ''; }); paint(); }) : null,
        cur ? btn('trash', 'Sil', () => remove(), { cls: 'danger' }) : null,
      ].filter(Boolean)));
      if (full) kids.push(h('div', { class: 'hint', text: 'Bir katmanda en çok 64 şekil olabilir.' }));
      return U.card(kids, 'shape-card');
    }
    async function addShape() {
      const v = await S.choose(tr('Şekil Ekle'), TYPE_LABELS.map(([k, t]) => [k, tr(t)]), '');
      if (!v) return;
      const made = SH().makeShape(v, { x: 0.5, y: 0.5 });
      write((items) => { if (items.length < SH().MAX_ITEMS) items.push(made); });
      select(made.id);
    }
    async function addDesign() {
      const v = await S.choose(tr('Hazır tasarımlar'), DESIGNS.map((d) => [d.id, tr(d.label)]), '');
      const d = DESIGNS.find((x) => x.id === v);
      if (!d) return;
      // Birden çok şekilli tasarım tek grup: birlikte taşınır ve hizalanır
      const made = named(d.make(SH()));
      write((items) => { for (const s of made) if (items.length < SH().MAX_ITEMS) items.push(s); });
      select(made[0].id);
    }
    function duplicate() {
      let id = '';
      write((items) => {
        const i = items.findIndex((x) => x && x.id === selId());
        if (i < 0 || items.length >= SH().MAX_ITEMS) return;
        const copy = JSON.parse(JSON.stringify(items[i]));
        copy.id = SH().newId();
        copy.group = '';
        copy.name = copy.name ? String(copy.name).slice(0, 52) + ' ' + tr('kopya') : '';
        const n = SH().normalizeShape(copy, 0);
        copy.x = r4(Math.min(2, n.x + 0.03));
        copy.y = r4(Math.min(2, n.y + 0.03));
        items.splice(i + 1, 0, copy);
        id = copy.id;
      });
      if (id) select(id);
    }
    /* Sıra: listede sonraki şekil üstte çizilir */
    function move(dir) {
      write((items) => {
        const i = items.findIndex((x) => x && x.id === selId());
        const j = i + dir;
        if (i < 0 || j < 0 || j >= items.length) return;
        const t = items[i]; items[i] = items[j]; items[j] = t;
      });
      paint();
    }
    async function remove() {
      const ok = await S.confirm(tr('Şekil silinsin mi?'), tr('Sil'), true);
      if (!ok) return;
      const items = itemsOf(getLayer());
      const i = items.findIndex((x) => x && x.id === selId());
      write((arr) => { const k = arr.findIndex((x) => x && x.id === selId()); if (k >= 0) arr.splice(k, 1); });
      const rest = itemsOf(getLayer());
      const next = rest[Math.min(Math.max(0, i), rest.length - 1)];
      if (next) selOf.set(lid(), next.id); else selOf.delete(lid());
      paint();
    }

    // ---- Hizalama: tek birim (şekil ya da grubu) güvenli alanın kenarına ve ortasına
    function alignCard(K, raw, idx) {
      const align = (mode) => {
        write((items) => {
          const s = items.find((x) => x && x.id === selId());
          if (!s) return;
          const unit = unitOf(items, s);
          const b = boxOf(unit);
          if (!b || !(b.w > 0 || b.h > 0)) return;
          const dx = mode === 'left' ? SAFE - b.x : mode === 'hcenter' ? 0.5 - (b.x + b.w / 2) : mode === 'right' ? 1 - SAFE - (b.x + b.w) : 0;
          const dy = mode === 'top' ? SAFE - b.y : mode === 'vcenter' ? 0.5 - (b.y + b.h / 2) : mode === 'bottom' ? 1 - SAFE - (b.y + b.h) : 0;
          shift(unit, dx, dy);
        });
        paint();
      };
      const grouped = !!groupOf(raw[idx]);
      return U.card([
        h('div', { class: 'ctl-row' }, [h('div', { class: 'ctl-label', text: 'Hizalama' }), h('span', { class: 'row-sub', text: grouped ? 'Grup, güvenli alana göre' : 'Güvenli alana göre' })]),
        h('div', { class: 'shape-align' }, [
          ['align-left', 'Sola hizala', 'left'], ['align-hcenter', 'Yatayda ortala', 'hcenter'], ['align-right', 'Sağa hizala', 'right'],
          ['align-top', 'Üste hizala', 'top'], ['align-vcenter', 'Dikeyde ortala', 'vcenter'], ['align-bottom', 'Alta hizala', 'bottom'],
        ].map(([ic, title, mode]) => h('button', { class: 'iconbtn', 'aria-label': tr(title), title: tr(title), onclick: () => align(mode) }, [icon(ic)]))),
      ], 'shape-card');
    }

    // ---- Ayar sekmeleri
    const def = (type, k) => { const p = SH().PRESETS[type] || {}; return p[k]; };
    function placeKids(n, i, again) {
      const k = [
        U.text({ label: 'Şekil adı', value: n.name || '', placeholder: nameOf(Object.assign({}, n, { name: '' }), i), onChange: (v) => { put('name')(String(v || '').trim().slice(0, 60)); paint(); } }),
        U.select({ label: 'Tür', value: n.type, options: TYPE_LABELS, onChange: (v) => {
          edit((s) => { s.type = v; if ((v === 'line' || v === 'arrow') && !(n.strokeWidth > 0)) s.strokeWidth = 0.012; });
          paint();
        } }),
        U.toggle({ label: 'Görünür', value: n.visible, onChange: (v) => { put('visible')(!!v); paint(); } }),
        U.slider({ label: 'Yatay Konum', min: 0, max: 1, step: 0.005, percent: true, value: n.x, def: 0.5, onInput: putPos('x') }),
        U.slider({ label: 'Dikey Konum', min: 0, max: 1, step: 0.005, percent: true, value: n.y, def: 0.5, onInput: putPos('y') }),
        U.slider({ label: lineLike(n) ? 'Uzunluk' : 'Genişlik', min: 0, max: 2, step: 0.005, value: n.w, def: def(n.type, 'w'), onInput: put('w') }),
        lineLike(n) ? null : U.slider({ label: 'Yükseklik', min: 0, max: 2, step: 0.005, value: n.h, def: def(n.type, 'h'), onInput: put('h') }),
        U.slider({ label: 'Dönüş', min: -180, max: 180, step: 1, value: Math.max(-180, Math.min(180, n.rotation)), def: 0, format: (v) => Math.round(v) + '°', onInput: put('rotation') }),
      ];
      if (n.type === 'rect') k.push(U.slider({ label: 'Köşe Yuvarlaklığı', min: 0, max: 1, step: 0.01, percent: true, value: n.radius, def: 0.2, onInput: (v) => edit((s) => { s.radius = v; delete s.radii; }) }));
      if (n.type === 'polygon' || n.type === 'star') k.push(U.slider({ label: n.type === 'star' ? 'Kol Sayısı' : 'Kenar Sayısı', min: 3, max: 24, step: 1, value: n.sides, def: n.type === 'star' ? 5 : 6, onInput: (v) => put('sides')(Math.round(v)) }));
      if (n.type === 'star') k.push(U.slider({ label: 'İç Yarıçap', min: 0.05, max: 0.95, step: 0.01, percent: true, value: n.inner, def: 0.45, onInput: put('inner') }));
      if (n.type === 'arrow') {
        k.push(U.select({ label: 'Ok Başı', value: n.head, options: [['triangle', 'Dolu Üçgen'], ['open', 'Açık'], ['none', 'Yok']], onChange: put('head') }));
        k.push(U.slider({ label: 'Baş Boyu', min: 1, max: 20, step: 0.5, value: n.headSize, def: 4, format: (v) => U.num(v, 1) + '×', onInput: put('headSize') }));
        k.push(U.toggle({ label: 'İki Uçta', value: n.bothEnds, onChange: (v) => put('bothEnds')(!!v) }));
      }
      if (groupOf(n)) k.push(h('div', { class: 'hint', text: 'Bu şekil bir grupta: konumu değişince grubun hepsi birlikte kayar.' }));
      return [U.card(k)];
    }
    /* Renk: tema paletinden ya da özel (masaüstündeki gibi) */
    function colorKids(n, label, key, themeVal, fallback, again) {
      const isTheme = /^theme:/.test(n[key]);
      const out = [U.seg({ label, options: [['theme', 'Tema'], ['custom', 'Özel']], value: isTheme ? 'theme' : 'custom', onChange: (v) => {
        edit((s) => { s[key] = v === 'theme' ? themeVal : (isTheme ? fallback : n[key]); });
        again();
      } })];
      if (!isTheme) out.push(U.color({ label: tr(label) + ' (' + tr('Özel') + ')', value: n[key], onInput: put(key) }));
      return out;
    }
    function blendKids(n) {
      return [
        U.slider({ label: 'Saydamlık', min: 0, max: 1, step: 0.01, percent: true, value: n.opacity, def: 1, onInput: put('opacity') }),
        U.select({ label: 'Karışım', value: n.blend, options: BLEND_LABELS, onChange: put('blend') }),
      ];
    }
    function fillKids(n, i, again) {
      const K = SH();
      const k = [U.select({ label: 'Dolgu', value: n.fill, options: [['solid', 'Düz Renk'], ['linear', 'Doğrusal Degrade'], ['radial', 'Dairesel Degrade'], ['none', 'Yok']], onChange: (v) => { put('fill')(v); again(); } })];
      if (n.fill !== 'none') k.push(...colorKids(n, 'Dolgu Rengi', 'fillColor', 'theme:0', K.CUSTOM.light, again));
      if (n.fill === 'linear' || n.fill === 'radial') k.push(...colorKids(n, 'İkinci Renk', 'fillColor2', 'theme:1', K.CUSTOM.accent, again));
      if (n.fill === 'linear') k.push(U.slider({ label: 'Degrade Açısı', min: 0, max: 360, step: 1, value: ((n.gradAngle % 360) + 360) % 360, def: 90, format: (v) => Math.round(v) + '°', onInput: put('gradAngle') }));
      k.push(...blendKids(n));
      return [U.card(k)];
    }
    function strokeKids(n, i, again) {
      const K = SH();
      const ll = lineLike(n);
      const k = [U.slider({ label: ll ? 'Kalınlık' : 'Kenar Kalınlığı', min: 0, max: 0.06, step: 0.001, value: Math.min(0.06, n.strokeWidth), def: ll ? 0.012 : 0, format: perMille, onInput: put('strokeWidth') })];
      k.push(...colorKids(n, ll ? 'Renk' : 'Kenar Rengi', 'strokeColor', 'theme:0', K.CUSTOM.light, again));
      k.push(U.select({ label: 'Çizgi Deseni', value: n.dash, options: [['solid', 'Düz'], ['dash', 'Kesik'], ['dot', 'Noktalı'], ['dashdot', 'Kesik-Nokta']], onChange: put('dash') }));
      k.push(U.select({ label: 'Uç', value: n.cap, options: [['butt', 'Düz'], ['round', 'Yuvarlak'], ['square', 'Kare']], onChange: put('cap') }));
      k.push(U.select({ label: 'Birleşim', value: n.join, options: [['round', 'Yuvarlak'], ['miter', 'Sivri'], ['bevel', 'Kesik']], onChange: put('join') }));
      if (ll) k.push(...blendKids(n));
      return [U.card(k)];
    }
    function shadowKids(n) {
      const K = SH();
      return [U.card([
        U.slider({ label: 'Gölge', min: 0, max: 0.1, step: 0.002, value: Math.min(0.1, n.shadowBlur), def: 0, format: perMille, onInput: put('shadowBlur') }),
        U.slider({ label: 'Gölge Yatay', min: -0.05, max: 0.05, step: 0.001, value: Math.max(-0.05, Math.min(0.05, n.shadowX)), def: 0, format: perMille, onInput: put('shadowX') }),
        U.slider({ label: 'Gölge Dikey', min: -0.05, max: 0.05, step: 0.001, value: Math.max(-0.05, Math.min(0.05, n.shadowY)), def: 0.01, format: perMille, onInput: put('shadowY') }),
        U.color({ label: 'Gölge Rengi', value: K.resolveColor(n.shadowColor, []), def: '#000000', onInput: put('shadowColor') }),
        U.slider({ label: 'Gölge Saydamlığı', min: 0, max: 1, step: 0.01, percent: true, value: n.shadowOpacity, def: 0.6, onInput: put('shadowOpacity') }),
        h('div', { class: 'hint', text: 'Gölge, bulanıklık sıfırdan büyükken çizilir.' }),
      ])];
    }
    /* Sese tepki: en çok 3. Eski tek alanlı kayıt ilk düzenlemede listeye çevrilir. */
    function reactKids(n, i, again) {
      const K = SH();
      const list = n.reacts;
      const room = list.length < K.MAX_REACTS;
      const editReacts = (fn) => edit((s) => {
        if (!Array.isArray(s.reacts)) { s.reacts = K.normalizeReacts(s).map((r) => Object.assign({}, r)); delete s.react; delete s.reactAmount; }
        fn(s.reacts);
      });
      const out = [];
      out.push(U.card([
        h('div', { class: 'ctl-label', text: 'Hazır tepkiler' }),
        h('div', { class: 'shape-chips' }, REACT_PRESETS.map(([label, r]) => h('button', {
          class: 'shape-chip', disabled: room ? null : true, title: tr(room ? 'Bu tepkiyi ekle' : 'Bir şekilde en çok 3 tepki olabilir.'),
          onclick: () => { editReacts((rs) => { if (rs.length < K.MAX_REACTS) rs.push(Object.assign({}, r)); }); again(); },
        }, [h('span', { text: label })]))),
        list.length ? null : h('div', { class: 'hint', text: 'Şekil şu an sese tepki vermiyor. Yukarıdan hazır bir tepki seçin ya da "Tepki Ekle" ile kendiniz kurun.' }),
      ]));
      list.forEach((r, j) => {
        const setR = (key) => (v) => editReacts((rs) => { if (rs[j]) rs[j][key] = v; });
        out.push(U.card([
          h('div', { class: 'shape-react-title' }, [
            h('span', { text: tr('Tepki') + ' ' + (j + 1) }),
            h('button', { class: 'iconbtn plain danger', 'aria-label': tr('Tepkiyi kaldır'), title: tr('Tepkiyi kaldır'), onclick: () => { editReacts((rs) => { rs.splice(j, 1); }); again(); } }, [icon('trash')]),
          ]),
          U.select({ label: 'Etki', value: r.effect, options: REACT_EFFECTS, onChange: (v) => { setR('effect')(v); again(); } }),
          U.select({ label: 'Kaynak', value: r.source, options: REACT_SOURCES, onChange: setR('source') }),
          U.slider({ label: 'Miktar', min: 0, max: 2, step: 0.05, value: r.amount, def: 0.5, onInput: setR('amount') }),
          U.slider({ label: r.effect === 'pulse' ? 'Sönüm' : 'Yumuşatma', min: 0, max: 0.95, step: 0.05, percent: true, value: r.smooth, def: 0.3, onInput: setR('smooth') }),
        ]));
      });
      out.push(h('div', { class: 'btn-row' }, [h('button', {
        class: 'btn', disabled: room ? null : true,
        onclick: () => { editReacts((rs) => { if (rs.length < K.MAX_REACTS) rs.push({ effect: 'scale', source: 'bass', amount: 0.5, smooth: 0.3 }); }); again(); },
      }, [icon('plus'), h('span', { text: 'Tepki Ekle' })])]));
      out.push(h('div', { class: 'hint', text: 'Kaynaklar modülasyon motorunun ortak değerleridir: aynı vuruş algılayıcısı ve davul tetikleri. Daha ince ayar için Modülasyon matrisinde şeklin alanlarını hedef seçebilirsiniz.' }));
      return out;
    }

    paint();
    return [root];
  }

  /* Yeni şekil katmanının şekilleri (Katman Ekle → Şekil). Boş tasarım alt bant çubuğuyla başlar
     (masaüstündeki "Şekil" düğmesi gibi). */
  function designItems(id) {
    const K = SH();
    if (!K) return [];
    const d = DESIGNS.find((x) => x.id === id);
    if (!d) return [K.makeShape('rect', { x: 0.5, y: 0.82, w: 1.1, h: 0.12, radius: 0.35, fill: 'linear', gradAngle: 0, shadowBlur: 0.02 })];
    return named(d.make(K));
  }
  /* Hazır tasarımın şekil adları arayüz dilinde yazılır (kullanıcı verisi olarak kalır); çok
     şekilli tasarım tek grup */
  function named(made) {
    const K = SH();
    made.forEach((s) => { if (s.name) s.name = tr(s.name); });
    if (made.length > 1) { const g = 'grp_' + K.newId().slice(4); made.forEach((s) => { s.group = g; }); }
    return made;
  }

  window.SVShellShapes = Object.freeze({ controls, designItems, DESIGNS: DESIGNS.map((d) => ({ id: d.id, label: d.label, icon: d.icon })) });
})();
