/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sahne motorlarının panelleri: Katmanlar, Efekt Zinciri ve 3B Geometri.

   Üçü de aynı desende: yapılandırmadaki listeyi/nesneyi doğrudan düzenler ve
   push() ile canlı yayar. Kontroller SVPanel yardımcılarıyla üretildiği için
   görünüm diğer kartlarla aynı kalır. */
(function () {
  const P = () => window.SVPanel;

  if (!window.__svMediaIpc && window.api && window.api.onVisualizerMessage) {
    window.__svMediaIpc = true;
    window.api.onVisualizerMessage((msg) => {
      if (!msg || msg.type !== 'media-status' || typeof window.SVMediaStatus !== 'function') return;
      window.SVMediaStatus(msg);
    });
  }

  /* Tek ayar sıfırlama: admin appendGrouped / lighting-general ile aynı
     data-path + ctrl-reset. Yalnız kategori düzeyi kontroller (yığın anahtarı,
     şeffaf arkaplan vb.); katman kartlarının içi HARİÇ — orada her alanın
     ayrı reseti yok. Bölüm/kategori sıfırlaması layers kökünü fabrika
     varsayılanına (boş dizi) döndürür: kullanıcı katmanları kalkar,
     sevkiyat varsayılan yığını gelir (Layers’a özgü). */
  function attachPath(ctrl, path) {
    const el = P().el;
    ctrl.setAttribute('data-path', path);
    if (P().isModified && P().isModified(path)) ctrl.classList.add('modified');
    const lbl = ctrl.querySelector && ctrl.querySelector('label.lbl');
    if (lbl && P().resetPath && P().defaultAt && P().defaultAt(path) !== undefined) {
      lbl.appendChild(el('button', {
        class: 'ctrl-reset',
        type: 'button',
        icon: 'reset',
        title: 'Bu ayarı varsayılana döndür',
        onclick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          P().resetPath(path);
        },
      }));
    }
    return ctrl;
  }


  /* Katman içi tek ayar sıfırlama: config yolu yok (layers[] varsayılan boş),
     bu yüzden açık varsayılan değerle çalışır. Kategori düzeyi attachPath’ten
     ayrı; yığın anahtarı buna dahil DEĞİL. */
  function attachDefault(ctrl, get, set, defVal) {
    if (!ctrl || defVal === undefined) return ctrl;
    const el = P().el;
    const same = (a, b) => {
      if (a === b) return true;
      if (typeof a === 'object' || typeof b === 'object') {
        try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
      }
      return false;
    };
    /* push() → refreshModifiedMarks() runs this callback. Layer-internal
       controls have no data-path, so the modified class is refreshed only
       here — including while a slider is dragged — so the per-control
       reset appears immediately after a change. */
    const syncModified = () => {
      const mod = !same(get(), defVal);
      if (ctrl.classList && typeof ctrl.classList.toggle === 'function') {
        ctrl.classList.toggle('modified', mod);
      } else if (mod) {
        ctrl.classList.add('modified');
      }
    };
    ctrl.setAttribute('data-sv-local-def', '1');
    ctrl._svSyncModified = syncModified;
    syncModified();
    const lbl = ctrl.querySelector && ctrl.querySelector('label.lbl');
    if (!lbl) return ctrl;
    if (lbl.querySelector && lbl.querySelector('.ctrl-reset')) return ctrl;
    const title = (window.SVI18n && window.SVI18n.t)
      ? window.SVI18n.t('Bu ayarı varsayılana döndür')
      : 'Bu ayarı varsayılana döndür';
    lbl.appendChild(el('button', {
      class: 'ctrl-reset',
      type: 'button',
      icon: 'reset',
      title,
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        const v = (defVal !== null && typeof defVal === 'object')
          ? JSON.parse(JSON.stringify(defVal))
          : defVal;
        set(v);
        /* push, düğmeyi gizleyip odağı düşürür ve kaydırmayı başa alır.
           Konum, düğme hâlâ odaktayken okunur; kayıt ondan sonra gider. */
        if (P().rerender) P().rerender();
        else if (P().apply) P().apply();
        P().push(true);
      },
    }));
    return ctrl;
  }

  /* Kilitli katman yerinden oynamaz; komşusu da onun üstünden geçemez
     (yer değiştirmek onu da taşırdı). */
  function moveItem(list, i, dir) {
    const j = i + dir;
    if (j < 0 || j >= list.length) return false;
    if ((list[i] && list[i].locked) || (list[j] && list[j].locked)) return false;
    const t = list[i];
    list[i] = list[j];
    list[j] = t;
    return true;
  }

  /* Sıra/sil düğmelerinden oluşan başlık çubuğu.

     `reverse`, listenin ekranda ters sırada gösterildiği yerler içindir
     (katmanlar). Orada "yukarı", dizide GERİYE değil İLERİYE gitmek demektir;
     bayrak olmadan oklar kullanıcının gördüğünün tersine çalışırdı. */
  function itemHeader(list, i, title, onChange, extra, reverse) {
    const el = P().el;
    const up = reverse ? 1 : -1;
    // Uçtaki öğenin o yöndeki oku kapalı (gidecek yer yok)
    const can = (d) => i + d >= 0 && i + d < list.length;
    const kids = [
      el('button', {
        class: 'btn ghost tiny', type: 'button', icon: 'chevron-up', title: can(up) ? 'Yukarı taşı' : 'Zaten en üstte',
        disabled: !can(up),
        onclick: () => { if (moveItem(list, i, up)) onChange(); },
      }),
      el('button', {
        class: 'btn ghost tiny', type: 'button', icon: 'chevron-down', title: can(-up) ? 'Aşağı taşı' : 'Zaten en altta',
        disabled: !can(-up),
        onclick: () => { if (moveItem(list, i, -up)) onChange(); },
      }),
      el('span', { class: 'item-title', text: title }),
    ];
    if (extra) kids.push(extra);
    kids.push(
      el('button', {
        class: 'btn ghost tiny danger', type: 'button', icon: 'x', title: 'Kaldır',
        onclick: () => { list.splice(i, 1); onChange(); },
      })
    );
    return el('div', { class: 'item-head' }, kids);
  }

  // Küçük etiketli kaydırıcı (katman/efekt kartlarının içinde)
  function miniSlider(label, get, set, opts) {
    const el = P().el;
    const o = opts || {};
    const fmt = o.fmt || ((v) => (o.percent ? Math.round(v * 100) + '%' : (+v).toFixed(2)));
    const val = el('span', { class: 'val', text: fmt(get()) });
    /* Genişletilmiş aralık katmanda da geçerli. `path` şemadaki satır (noExtend oradan), `extend`
       şemada satırı olmayan katalog ayarı; ikisi de yoksa sınır sabit. */
    const row = o.path ? window.SVSchema.rangeFor(o.path) : null;
    const baseMax = o.max == null ? 1 : o.max;
    const input = el('input', {
      type: 'range',
      min: o.min == null ? 0 : o.min,
      max: (row || o.extend) ? P().sliderMax({ max: baseMax, noExtend: !!(row && row.noExtend) }) : baseMax,
      step: o.step == null ? 0.01 : o.step,
      value: get(),
      oninput: (e) => {
        const v = parseFloat(e.target.value);
        set(v);
        val.textContent = fmt(v);
        P().push(false);
      },
    });
    const ctrl = el('div', { class: 'ctrl', 'data-anchor': String(label).slice(0, 80) }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: label }), val]),
      input,
    ]);
    return o.def !== undefined ? attachDefault(ctrl, get, set, o.def) : ctrl;
  }

  /* ÇİZİM YOLU (pathviz) kartı: şekil, düzenleyici (shared/path-shapes.js ile aynı
     geometri), yön, öğe, konum. Değerler katmanın visualizer ayarında. */
  const PATH_KEYS = ['pathShape', 'pathPoints', 'pathClosed', 'pathSide', 'pathSmooth'];
  function pathVizControls(out, getV, setV, rerender) {
    const PS = window.SVPathShapes;
    const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    if (!PS) return;
    const shapes = PS.PRESET_IDS.map((id) => [id, PS.PRESETS[id].label]).concat([['custom', 'Özel Çizim']]);
    out.push(miniSelect('Şekil', shapes, () => getV('pathShape', 'triangle'), (v) => {
      // Özel çizime geçişte boş liste kalmasın: o anki şekil başlangıç olur
      if (v === 'custom' && !(PS.cleanPoints(getV('pathPoints', [])).length >= 2)) {
        const cur = PS.resolve({ pathShape: getV('pathShape', 'triangle') });
        setV('pathPoints', cur.points.map((q) => [q[0], q[1]]));
        setV('pathClosed', cur.closed);
      }
      setV('pathShape', v);
    }, rerender, 'triangle'));
    if (window.SVPathEditor) {
      let ed = null;
      ed = window.SVPathEditor.create({
        tr,
        get: () => { const o = {}; PATH_KEYS.forEach((k) => { o[k] = getV(k, undefined); }); return o; },
        set: (patch) => { Object.keys(patch).forEach((k) => setV(k, patch[k])); },
        live: () => P().push(false),
        commit: () => {
          P().push(true);
          // Şekil seçici "Özel Çizim"i göstersin (yalnız kip değiştiyse)
          if (ed && ed.getAttribute && ed.getAttribute('data-shape') !== String(getV('pathShape', ''))) rerender();
        },
      });
      if (ed.setAttribute) ed.setAttribute('data-shape', String(getV('pathShape', '')));
      out.push(ed);
    }
    out.push(miniSegment('Yön', [['out', 'Dışarı'], ['in', 'İçeri'], ['both', 'İki Yan']], () => getV('pathSide', 'out'), (v) => setV('pathSide', v), rerender, 'out'));
    out.push(miniSegment('Öğe', [['bars', 'Bar'], ['spikes', 'Diken'], ['dots', 'Nokta'], ['wave', 'Dalga']], () => getV('pathElement', 'bars'), (v) => setV('pathElement', v), rerender, 'bars'));
    out.push(miniSlider('Bar Boyu', () => getV('pathLength', 0.5), (v) => setV('pathLength', v), { path: 'visualizer.pathLength', min: 0.05, max: 1.5, step: 0.01, percent: true, def: 0.5 }));
    out.push(miniSlider('Boyut', () => getV('pathSize', 0.55), (v) => setV('pathSize', v), { path: 'visualizer.pathSize', min: 0.05, max: 2, step: 0.01, percent: true, def: 0.55 }));
    out.push(miniSlider('Yatay Konum', () => getV('pathX', 0.5), (v) => setV('pathX', v), { path: 'visualizer.pathX', min: 0, max: 1, step: 0.005, percent: true, def: 0.5 }));
    out.push(miniSlider('Dikey Konum', () => getV('pathY', 0.5), (v) => setV('pathY', v), { path: 'visualizer.pathY', min: 0, max: 1, step: 0.005, percent: true, def: 0.5 }));
    out.push(miniSlider('Döndür', () => getV('pathRotate', 0), (v) => setV('pathRotate', v), { path: 'visualizer.pathRotate', min: -180, max: 180, step: 1, fmt: (v) => Math.round(v) + '°', def: 0 }));
    out.push(miniSlider('Sürekli Dönüş', () => getV('pathSpin', 0), (v) => setV('pathSpin', v), { path: 'visualizer.pathSpin', min: -180, max: 180, step: 1, fmt: (v) => Math.round(v) + '°/sn', def: 0 }));
    out.push(miniSlider('Bas Nabzı', () => getV('pathPulse', 0.15), (v) => setV('pathPulse', v), { path: 'visualizer.pathPulse', min: 0, max: 1, step: 0.01, percent: true, def: 0.15 }));
    out.push(miniSlider('Yol Çizgisi', () => getV('pathOutline', 0.6), (v) => setV('pathOutline', v), { path: 'visualizer.pathOutline', min: 0, max: 1, step: 0.01, percent: true, def: 0.6 }));
    out.push(miniSlider('Köşe Yumuşatma', () => getV('pathSmooth', 0), (v) => setV('pathSmooth', v), { path: 'visualizer.pathSmooth', min: 0, max: 1, step: 0.01, percent: true, def: 0 }));
    if (PS.resolve({ pathShape: getV('pathShape', 'triangle'), pathPoints: getV('pathPoints', []), pathClosed: getV('pathClosed', true) }).closed) {
      out.push(miniToggle('Tayfı Aynala', () => getV('pathMirror', true) !== false, (v) => setV('pathMirror', v), null, { def: true }));
    }
  }

  /* LOGO TOPU (logoorb) kartı. Ortadaki görsel katmanın settings.logo'sunda: logo kitaplığı,
     yedek, paket ve telefon eşitlemesi o alanı zaten tanıyor. */
  function logoOrbControls(out, l, getV, setV, rerender) {
    const el = P().el;
    const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    const win = nowPlayingPlatform();
    const logo = () => (l.settings && l.settings.logo) || {};
    const setLogo = (patch) => {
      l.settings = l.settings || {};
      l.settings.logo = Object.assign({ enabled: true, source: 'manual', src: '', libraryId: '', kind: '' }, l.settings.logo, patch);
    };
    const lg = logo();
    const what = !l.settings || !l.settings.logo || lg.enabled === false ? 'none' : lg.source === 'track' && win ? 'track' : 'logo';
    out.push(miniSegment('Ortası', [['logo', 'Logo'], win ? ['track', 'Kapak'] : null, ['none', 'Boş']].filter(Boolean), () => what,
      (v) => setLogo({ enabled: v !== 'none', source: v === 'track' ? 'track' : 'manual' }), rerender, 'logo'));
    if (what === 'track') {
      out.push(el('div', { class: 'studio-note dim-hint', text: 'Çalan parçanın albüm kapağı diski doldurur; parça yokken disk boş kalır.' }));
    } else if (what === 'logo') {
      const src = lg.src || (lg.libraryId && window.SVGif && window.SVGif.libraryUrl ? window.SVGif.libraryUrl(lg.libraryId) : '');
      if (src) out.push(el('img', { class: 'layer-preview', src, alt: '' }));
      out.push(el('div', { class: 'row' }, [
        el('button', {
          class: 'btn small', type: 'button', icon: 'image', text: src ? 'Logoyu Değiştir' : 'Logo Seç',
          onclick: () => pickImage((dataUrl, fileName) => {
            setLogo({ enabled: true, source: 'manual', src: dataUrl, libraryId: '', kind: (fileName && /\.gif$/i.test(fileName)) || /^data:image\/gif/i.test(dataUrl) ? 'gif' : 'image' });
            P().push(true);
            rerender();
          }),
        }),
        src ? el('button', {
          class: 'btn ghost small danger', type: 'button', text: 'Kaldır',
          onclick: () => { setLogo({ src: '', libraryId: '', kind: '' }); P().push(true); rerender(); },
        }) : null,
      ].filter(Boolean)));
      if (window.SVLogoLibUi) {
        out.push(window.SVLogoLibUi.mount({
          selectedId: lg.libraryId || '',
          onPick: (it) => {
            setLogo({ enabled: true, source: 'manual', libraryId: it.id, src: '', kind: it.kind || '' });
            if (window.SVLogoRuntime && window.SVLogoRuntime.warm) window.SVLogoRuntime.warm(it.id);
            P().push(true);
            rerender();
          },
          onRemove: (it) => {
            if (logo().libraryId !== it.id) return;
            setLogo({ libraryId: '', kind: logo().src ? logo().kind : '' });
            P().push(true);
            rerender();
          },
        }));
      }
      out.push(miniSlider('Logo Boyutu', () => getV('orbLogoScale', 1), (v) => setV('orbLogoScale', v), { path: 'visualizer.orbLogoScale', min: 0.2, max: 2, step: 0.01, percent: true, def: 1 }));
    }
    out.push(miniSelect('Tepki Aralığı', [['bass', 'Bas'], ['mid', 'Orta'], ['treble', 'Tiz'], ['range', 'Özel Aralık (Tayf Ölçümü)']].map(([v, s]) => [v, tr(s)]), () => getV('orbBand', 'bass'), (v) => setV('orbBand', v), rerender, 'bass'));
    const S = (label, key, def, min, max, step, o) => out.push(miniSlider(label, () => getV(key, def), (v) => setV(key, v), Object.assign({ path: 'visualizer.' + key, min, max, step, def }, o)));
    const pct = { percent: true };
    const int = { fmt: (v) => String(Math.round(v)) };
    S('Boyut', 'orbSize', 0.5, 0.05, 1.5, 0.01, pct);
    S('Kabarma', 'orbLength', 0.6, 0, 2, 0.01, pct);
    S('Tepe Sayısı', 'orbPeaks', 4, 2, 24, 1, int);
    S('Tepe Keskinliği', 'orbSharp', 3, 1, 4, 0.05);
    S('Ses Nabzı', 'orbPulse', 0.12, 0, 1, 0.01, pct);
    S('Döndür', 'orbRotate', 0, -180, 180, 1, { fmt: (v) => Math.round(v) + '°' });
    S('Sürekli Dönüş', 'orbSpin', 0, -180, 180, 1, { fmt: (v) => Math.round(v) + '°/sn' });
    S('Halka Kalınlığı', 'orbRing', 0.08, 0, 0.5, 0.01, pct);
    out.push(miniColor('Halka Rengi', () => getV('orbRingColor', '#ffffff'), (v) => setV('orbRingColor', v), '#ffffff'));
    out.push(miniColor('Disk Rengi', () => getV('orbFillColor', '#0a0a0c'), (v) => setV('orbFillColor', v), '#0a0a0c'));
    S('Disk Opaklığı', 'orbFillAlpha', 1, 0, 1, 0.01, pct);
    out.push(miniSelect('Yankı', [['rainbow', 'Gökkuşağı'], ['theme', 'Renk Moduna Göre'], ['dark', 'Disk Renginde Gölge'], ['none', 'Yok']], () => getV('orbEcho', 'rainbow'), (v) => setV('orbEcho', v), rerender, 'rainbow'));
    if (getV('orbEcho', 'rainbow') !== 'none') S('Yankı Katmanı', 'orbEchoes', 5, 0, 8, 1, int);
    S('Yatay Konum', 'orbX', 0.5, 0, 1, 0.005, pct);
    S('Dikey Konum', 'orbY', 0.5, 0, 1, 0.005, pct);
  }

  function miniSelect(label, options, get, set, onAfter, def) {
    const el = P().el;
    const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    const sel = el('select', {
      class: 'p-in',
      'aria-label': tr(label),
      onchange: (e) => { set(e.target.value); P().push(true); if (onAfter) onAfter(); },
    });
    for (const [v, t] of options) {
      const o = el('option', { value: v, text: tr(t) });
      if (String(get()) === String(v)) o.selected = true;
      sel.appendChild(o);
    }
    const ctrl = P().row(tr(label), sel);
    if (ctrl && ctrl.setAttribute) ctrl.setAttribute('data-anchor', String(label).slice(0, 80));
    return def !== undefined ? attachDefault(ctrl, get, (v) => { set(v); }, def) : ctrl;
  }

  /* Yazı tipi seçici (#1176): içe aktarılan, sistem ve genel aileler; eksik
     yazı tipi uyarısı. inherit: Çalan Parça'nın "Metin Katmanıyla Aynı" seçeneği. */
  function fontCtl(label, get, set, weight, inherit) {
    const FP = window.SVFontPicker;
    if (!FP) return miniSelect(label, NP_FONT_LABELS.slice(inherit ? 0 : 1), () => get().font, (v) => set({ font: v, fontId: '' }));
    return FP.control({ label, get, weight, inherit: !!inherit, set: (v) => { set(v); P().push(true); if (P().rerender) P().rerender(); } });
  }

  /* Yeni görselleştirici katmanı fabrika değerleriyle başlasın. Katman
     yazmadığı alanlarda sahnenin görselleştiricisini miras alıyor
     (layers.js layerConfig); sahnede Parlama 0.8 gibi bir değer varsa yeni
     katman da onunla çiziliyor ve panel boşuna sıfırlama rozeti
     gösteriyordu. Yalnız sahnede farklı olan düz alanlar yazılır; mevcut
     katmanlar ve sahne ayarı değişmez. */
  function seedFactoryVisualizer(layer, cfgIn, defIn) {
    const cfg = cfgIn || (P().cfg ? P().cfg() : {}) || {};
    const def = defIn || ((window.SV && window.SV.defaultConfig) ? window.SV.defaultConfig() : {});
    const fv = (def && def.visualizer) || {};
    const sv = (cfg && cfg.visualizer) || {};
    layer.settings = layer.settings || {};
    const vs = (layer.settings.visualizer = layer.settings.visualizer || {});
    for (const k of Object.keys(fv)) {
      if (k === 'type' || vs[k] !== undefined) continue;
      const f = fv[k];
      if (f !== null && typeof f === 'object') continue;
      if (sv[k] === undefined || sv[k] === f) continue;
      vs[k] = f;
    }
    return layer;
  }

  /* Yeni arkaplan katmanı da fabrika değerleriyle başlasın (layer-factory.js
     seedFactoryBackground ile aynı): yazmadığı alanları sahneden miras alıyor.
     Renk paleti tohumlanmaz; tema kipinde sahnenin canlı paleti kullanılır. */
  function seedFactoryBackground(layer, cfgIn, defIn) {
    const cfg = cfgIn || (P().cfg ? P().cfg() : {}) || {};
    const def = defIn || ((window.SV && window.SV.defaultConfig) ? window.SV.defaultConfig() : {});
    const fb = (def && def.background) || {};
    const sb = (cfg && cfg.background) || {};
    const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    const sameVal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const copyVal = (v) => (v !== null && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
    const seedSection = (own, scene, fact, skip) => {
      for (const k of Object.keys(fact || {})) {
        if (own[k] !== undefined || (skip && skip.indexOf(k) >= 0)) continue;
        const sc = scene ? scene[k] : undefined;
        if (sc === undefined || sameVal(sc, fact[k])) continue;
        own[k] = copyVal(fact[k]);
      }
      return own;
    };
    const type = layer.type;
    layer.settings = layer.settings || {};
    const own = Object.assign({}, layer.settings.background);
    seedSection(own, sb, { colorMode: fb.colorMode, solidColor: fb.solidColor });
    const g = seedSection(Object.assign({}, own.gradient), sb.gradient, fb.gradient, ['colors']);
    if (Object.keys(g).length) own.gradient = g;
    if (type !== 'gradient' && isObj(fb[type])) {
      const m = seedSection(Object.assign({}, own[type]), sb[type], fb[type]);
      if (Object.keys(m).length) own[type] = m;
    }
    if (Object.keys(own).length) layer.settings.background = own;
    return layer;
  }

  function miniSegment(label, options, get, set, onAfter, def) {
    const el = P().el;
    const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
    const cur = get();
    const seg = el('div', { class: 'segment' });
    const btns = [];
    /* Seçili düğmeyi güncel değerden yeniden işaretle. onAfter (yeniden
       çizim) verilmeyen segmentlerde (ör. Bar "Dolgu" Düz/Dikey Degrade)
       eski active sınıfı kategori değiştirip dönene kadar takılı kalıyordu. */
    const syncActive = () => {
      const now = get();
      for (const [bv, bb] of btns) {
        if (bb.classList && typeof bb.classList.toggle === 'function') bb.classList.toggle('active', now === bv);
        else if (now === bv) bb.classList.add('active');
        else if (bb.classList) bb.classList.remove('active');
      }
    };
    for (const [v, t] of options) {
      const b = el('button', {
        type: 'button',
        class: cur === v ? 'active' : '',
        text: tr(t),
        onclick: () => {
          set(v);
          syncActive();
          P().push(true);
          if (onAfter) onAfter();
        },
      });
      btns.push([v, b]);
      seg.appendChild(b);
    }
    const ctrl = el('div', { class: 'ctrl', 'data-anchor': String(label).slice(0, 80) }, [
      el('label', { class: 'lbl', text: tr(label) }),
      seg,
    ]);
    ctrl._svSyncActive = syncActive;
    if (def === undefined) return ctrl;
    attachDefault(ctrl, get, (v) => { set(v); }, def);
    /* Varsayılana döndürme de push() → refreshModifiedMarks() üzerinden
       buraya gelir; seçili düğme de o anda güncellensin. */
    const syncModified = ctrl._svSyncModified;
    ctrl._svSyncModified = () => { if (syncModified) syncModified(); syncActive(); };
    return ctrl;
  }

  /* Çalan parça (ad, kapak, söz takibi) bu platformda geliyor mu: Windows'ta medya oturumundan;
     web sürümünde içe aktarılan dosyanın etiketinden (SV_CAPS.nowPlayingFeed, yalnız web-host.js
     kuruyor). Masaüstü ve Android'de SV_CAPS yok: isWindowsPlatform ile aynı. Logo katmanının
     şarkı resmi bunun dışında (motor tarafı web'de kapağı logoya koymuyor). */
  function nowPlayingPlatform() {
    if (typeof window !== 'undefined' && window.SV_CAPS && window.SV_CAPS.nowPlayingFeed === true) return true;
    return isWindowsPlatform();
  }

  function isWindowsPlatform() {
    if (typeof window !== 'undefined' && window.SV_PLATFORM && typeof window.SV_PLATFORM.isWindows === 'boolean') {
      return window.SV_PLATFORM.isWindows;
    }
    if (typeof process !== 'undefined' && process.platform) {
      return process.platform === 'win32';
    }
    return false;
  }

  /* "3:24" veya saniye. macOS/Linux medya oturumu okumaz; süre bu değerdir. */
  function parseClock(text) {
    const s = String(text == null ? '' : text).trim();
    if (!s) return 0;
    if (/^\d+(\.\d+)?$/.test(s)) return Math.max(0, Number(s));
    const p = s.split(':').map((x) => Number(String(x).trim()));
    if (p.some((n) => !Number.isFinite(n) || n < 0) || p.length < 2 || p.length > 3) return 0;
    if (p.length === 2) return p[0] * 60 + p[1];
    return p[0] * 3600 + p[1] * 60 + p[2];
  }
  function formatClock(sec) {
    sec = Math.round(Number(sec) || 0);
    if (sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const two = (n) => (n < 10 ? '0' + n : String(n));
    return h > 0 ? h + ':' + two(m) + ':' + two(s) : m + ':' + two(s);
  }

  function miniToggle(label, get, set, onAfter, opts) {
    const el = P().el;
    const disabled = !!(opts && opts.disabled);
    const inp = el('input', {
      type: 'checkbox',
      disabled,
      onchange: (e) => {
        if (disabled) return;
        set(e.target.checked);
        P().push(true);
        if (onAfter) onAfter();
      },
    });
    inp.checked = !disabled && !!get();
    const switchEl = el('label', {
      class: 'switch small' + (disabled ? ' disabled' : ''),
      title: (opts && opts.title) || '',
    }, [inp, el('span', { class: 'track' })]);
    if (disabled && switchEl && switchEl.style) {
      switchEl.style.cursor = 'not-allowed';
      switchEl.style.opacity = '0.45';
      switchEl.style.pointerEvents = 'none';
    }
    let labelEl = label;
    if (opts && opts.badge) {
      labelEl = el('span', {}, [
        label + ' ',
        el('span', { class: 'pill', text: opts.badge }),
      ]);
    }
    const ctrl = P().row(labelEl, switchEl);
    if (typeof label === 'string' && ctrl && ctrl.setAttribute) ctrl.setAttribute('data-anchor', label.slice(0, 80));
    return (opts && opts.def !== undefined)
      ? attachDefault(ctrl, get, (v) => { set(!!v); }, opts.def)
      : ctrl;
  }

  function miniColor(label, get, set, def) {
    const el = P().el;
    const inp = el('input', {
      type: 'color',
      value: get() || '#ff0055',
      oninput: (e) => { set(e.target.value); P().push(false); },
    });
    const ctrl = P().row(label, inp);
    if (ctrl && ctrl.setAttribute && label != null) ctrl.setAttribute('data-anchor', String(label).slice(0, 80));
    return def !== undefined ? attachDefault(ctrl, get, set, def) : ctrl;
  }

  /* KARE DİZİSİ (#418): numaralı PNG / JPEG klasörü kitaplıkta saydamlığını koruyan videoya döner */
  const SEQ_ERRORS = {
    'not-numbered': 'Dosya adı bir numarayla bitmiyor (ör. kare_0001.png).',
    'too-few': 'Dizide tek kare var; en az iki numaralı kare gerekir.',
    'too-many': 'Dizi çok uzun (en çok 20.000 kare).',
    busy: 'Başka bir dizi hazırlanıyor.',
  };
  let seqFps = 30, seqBar = null, seqWired = false, seqBusy = false;
  function imageSeqRow(done) {
    const el = P().el;
    if (!seqWired && window.api.onImageSeqProgress) {
      seqWired = true;
      window.api.onImageSeqProgress((p) => { if (seqBar) seqBar.textContent = '%' + Math.round((p || 0) * 100); });
    }
    const state = el('span', { class: 'dim-hint', 'data-no-i18n': '' });
    const stop = el('button', { class: 'btn ghost small', type: 'button', text: 'Durdur', onclick: () => window.api.imageSeqCancel() });
    const go = el('button', { class: 'btn small', type: 'button', icon: 'layers', text: 'Kare Dizisi Seç' });
    const show = (busy) => { seqBusy = busy; go.disabled = busy; stop.style.display = busy ? '' : 'none'; if (!busy) state.textContent = ''; };
    go.addEventListener('click', async () => {
      const still = window.SVTimelineTarget ? window.SVTimelineTarget.capture() : () => true;
      seqBar = state;
      show(true);
      const r = await window.api.imageSeqBuild(seqFps).catch(() => ({ ok: false }));
      show(false);
      if (r && r.ok) {
        P().toast(r.frames + ' ' + tr('kare videoya çevrildi') + (r.gaps ? ' · ' + r.gaps + ' ' + tr('eksik numara atlandı') : ''), 'ok');
        if (still()) done(r);
      } else if (r && !r.canceled && r.error !== 'cancelled') P().toast(tr(SEQ_ERRORS[r.error] || 'Kare dizisi videoya çevrilemedi.'), 'error');
    });
    seqBar = state;
    show(seqBusy);
    const box = foldable('Kare Dizisi (PNG, JPEG)', () => [
      miniSlider('Kare Hızı (kare/sn)', () => seqFps, (v) => { seqFps = v; }, { min: 1, max: 60, step: 1, def: 30, fmt: (v) => String(Math.round(v)) }),
      el('div', { class: 'img-seq-acts' }, [go, stop, state]),
      el('div', { class: 'studio-note dim-hint', text: 'Numaralı kareler bir videoya çevrilip kitaplığa eklenir; PNG saydamlığı korunur, özgün dosyalar değişmez.' }),
    ], 'media-sequence');
    return box;
  }

  const foldStates = {};

  // Katlanır bölüm (dönüşüm / ses gibi ikincil ayarlar için)
  function foldable(title, buildKids, key) {
    const k = key || title;
    const el = P().el;
    const body = el('div', { class: 'fold-body' });
    let open = !!foldStates[k];
    /* Ok ayrı bir öğe ve CSS'le döndürülüyor (.fold-head.open); yazı
       kendi metin düğümünde kalıyor, çeviri onu tam metin eşliyor. */
    const head = el('button', {
      class: 'fold-head' + (open ? ' open' : ''), type: 'button', 'data-anchor': title,
      onclick: () => {
        const root = (typeof document !== 'undefined' && document.getElementById)
          ? document.getElementById('sections') : null;
        const before = (root && head.getBoundingClientRect) ? head.getBoundingClientRect().top : null;
        open = !open;
        foldStates[k] = open;
        head.classList.toggle('open', open);
        body.classList.toggle('open', open);
        if (open && !body.childElementCount) buildKids().forEach((n) => n && body.appendChild(n));
        keepViewport(root, head, before);
      },
    }, [el('span', { class: 'fold-caret', icon: 'caret-right' }), el('span', { text: title })]);
    if (open) {
      body.classList.add('open');
      buildKids().forEach((n) => n && body.appendChild(n));
    }
    return el('div', { class: 'fold' }, [head, body]);
  }

  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  // ==========================================================================
  // KATMAN SATIRI (#622)
  // ==========================================================================
  const layerKey = (l, i) => String((l && l.id) || ('i' + i));

  /* Hangi katmanların açık olduğu. Sahneye değil bu makinedeki panele ait
     bir görünüm tercihi: ayar dosyasına yazılırsa her açıp kapatma bir
     yapılandırma gönderimi ve sahne değişikliği olurdu. */
  let openLayers = null;
  function layerOpenState() {
    if (openLayers) return openLayers;
    openLayers = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem('sv-layers-open') || '[]');
      if (Array.isArray(saved)) saved.forEach((k) => openLayers.add(String(k)));
    } catch { /* depolama yoksa hepsi kapalı başlar */ }
    return openLayers;
  }
  function saveLayerOpen(set) {
    try { localStorage.setItem('sv-layers-open', JSON.stringify([...set].slice(-64))); } catch { /* yok say */ }
  }

  const LAYER_ICONS = { background: 'background', visualizer: 'bars', text: 'text', shape: 'ellipse', media: 'film', sprites: 'sparkles', logo: 'tag', nowplaying: 'music', input: 'broadcast', web: 'window' };

  /* Katman başlığı: sıra okları, tür simgesi, ad ve özet, bayraklar, aç/kapa
     ve kaldır. Liste ekranda ters sırada: "yukarı" dizide İLERİ demek (bkz.
     itemHeader). Ad ve özet tıklanınca da açılıyor — küçük bir oku
     hedeflemek zorunda kalınmasın. */
  function layerHead(list, i, l, name, summary, flags, open, toggle, onChange) {
    const el = P().el;
    const icon = LAYER_ICONS[(l.kind === 'visualizer' && (l.type === 'text' || l.type === 'shape')) ? l.type : (l.kind === 'visualizer' && l.type === 'nowplaying') ? 'nowplaying' : l.kind] || 'grid';
    return el('div', { class: 'layer-head' + (open ? ' open' : '') }, [
      el('div', { class: 'layer-ord' }, [
        /* Komşu kilitliyse ya da katman zaten en üstte/en altta ise ok da
           kapalı: eskiden etkin görünüyor, basınca hiçbir şey olmuyordu.
           İpucu nedenini söylüyor. */
        el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'chevron-up',
          title: l.locked ? 'Kilitli' : i + 1 >= list.length ? 'Zaten en üstte' : (list[i + 1].locked ? 'Üstteki katman kilitli' : 'Yukarı taşı'),
          disabled: !!l.locked || i + 1 >= list.length || !!(list[i + 1] && list[i + 1].locked),
          onclick: () => { if (moveItem(list, i, 1)) onChange(); },
        }),
        el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'chevron-down',
          title: l.locked ? 'Kilitli' : i === 0 ? 'Zaten en altta' : (list[i - 1].locked ? 'Alttaki katman kilitli' : 'Aşağı taşı'),
          disabled: !!l.locked || i === 0 || !!(list[i - 1] && list[i - 1].locked),
          onclick: () => { if (moveItem(list, i, -1)) onChange(); },
        }),
      ]),
      el('span', { class: 'layer-ico', icon }),
      el('button', {
        class: 'layer-name', type: 'button', title: open ? tr('Ayarları gizle') : tr('Ayarları göster'),
        'aria-expanded': open ? 'true' : 'false',
        onclick: toggle,
      }, [
        el('b', { text: name }),
        summary ? el('small', { text: summary }) : null,
      ]),
      flags,
      el('button', {
        class: 'btn ghost tiny layer-caret', type: 'button', icon: open ? 'caret-down' : 'caret-right',
        title: open ? tr('Ayarları gizle') : tr('Ayarları göster'),
        disabled: !!l.locked,
        onclick: toggle,
      }),
      /* Kilit "kazara düzenlemeyi engeller" diyor; kaldırma ve taşıma da
         düzenleme. Eskiden kilitliyken de onaysız siliniyordu. */
      el('button', {
        class: 'btn ghost tiny layer-del', type: 'button', icon: 'x', title: l.locked ? 'Kilitli' : 'Kaldır',
        disabled: !!l.locked,
        onclick: () => { if (l.locked) return; list.splice(i, 1); onChange(); },
      }),
    ]);
  }

  /* Katmanın alt bölümleri sekme şeridi: aynı anda biri açık. Eskiden beş
     katlanır başlık alt alta diziliyordu ve kartın dibinde kayboluyordu.
     Açık sekme panel yeniden çizilince korunuyor (foldStates). */
  /* Sekme ya da katlanır başlık açılıp kapanınca şerit ekranda yerinde
     kalır. Kart kendi sütununda büyür; öbür sütunlar oynamaz (#695). */
  function keepViewport(root, box, before) {
    if (before == null || !root || !box || !box.getBoundingClientRect) return;
    const d = box.getBoundingClientRect().top - before;
    if (d > 0.5 || d < -0.5) root.scrollTop += d;
  }

  // Basit görünümde gizlenen sekmeler
  const ADV_TABS = { mask: 1, fx: 1, group: 1, spectrum: 1 };
  // Bir sonraki katman çiziminde açılacak sekme (tek seferlik)
  let pendingTab = '';
  /* Arama dizini (layerFields): sekmeler belgeye girmeden kurulup ayar adları okunuyor. */
  let harvest = null;
  function harvestTabs(tabs) {
    tabs.forEach((t) => {
      t.build().forEach((n) => {
        if (!n || !n.querySelectorAll) return;
        const found = [...n.querySelectorAll('[data-anchor]')];
        if (n.getAttribute('data-anchor')) found.unshift(n);
        found.forEach((c) => harvest.push({ label: c.getAttribute('data-anchor'), tab: t.key, advanced: !!ADV_TABS[t.key] }));
      });
    });
  }

  /* `sticky`: denetçide bir sekme hep açık; basınca kapanmıyor. */
  function layerTabs(key, tabs, sticky) {
    if (harvest) { harvestTabs(tabs); return []; }
    const el = P().el;
    const pane = el('div', { class: 'layer-pane' });
    const bar = el('div', { class: 'layer-tabs', role: 'tablist' });
    const show = (k) => {
      const root = (typeof document !== 'undefined' && document.getElementById)
        ? document.getElementById('sections') : null;
      const before = (root && root.offsetParent && bar.getBoundingClientRect) ? bar.getBoundingClientRect().top : null;
      pane.innerHTML = '';
      const t = tabs.find((x) => x.key === k);
      if (t) t.build().forEach((n) => n && pane.appendChild(n));
      pane.classList.toggle('open', !!t);
      [...bar.children].forEach((b) => {
        const on = b.getAttribute('data-k') === k;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      keepViewport(root, bar, before);
    };
    tabs.forEach((t) => bar.appendChild(el('button', {
      type: 'button', class: 'layer-tab' + (ADV_TABS[t.key] ? ' sv-adv' : ''), role: 'tab', 'data-k': t.key, 'data-anchor': t.label, text: t.label,
      onclick: () => {
        const now = !sticky && foldStates[key + '_tab'] === t.key ? '' : t.key;
        foldStates[key + '_tab'] = now;
        show(now);
      },
    })));
    const first = sticky && !tabs.some((t) => t.key === foldStates[key + '_tab']) ? tabs[0].key : (foldStates[key + '_tab'] || '');
    show(first);
    return [bar, pane];
  }

  // ==========================================================================
  // KATMANLAR
  // ==========================================================================
  const LAYER_KIND_LABELS = [
    ['background', 'Arkaplan'],
    ['visualizer', 'Görselleştirici'],
    ['media', 'Medya'],
    ['sprites', 'Görsel Nesneler'],
    ['logo', 'Logo'],
    ['nowplaying', 'Çalan Parça'],
    // Ad platformun teknolojisi: Windows'ta Spout, macOS'ta Syphon
    ['input', typeof window !== 'undefined' && window.SV_PLATFORM && window.SV_PLATFORM.isMac ? 'Syphon Girişi' : 'Spout Girişi'],
    ['web', 'Web Sayfası'],
  ];

  /* Katman Ekle menüsünde her türün kendi simgesi: eskiden hepsi "+" taşıyordu,
     aranan tür ancak yazıyı okuyarak bulunuyordu. MilkDrop'un yanında Studio da var. */
  const TEXT_ADD_ICONS = { static: 'text', lyrics: 'mic', now: 'tag' };
  const ADD_ICONS = {
    background: 'background', visualizer: 'bars', media: 'video', sprites: 'sparkles', logo: 'image',
    nowplaying: 'music', input: 'redirect', web: 'globe',
  };

  // ---- Dış kaynak katmanları: durum ve gönderici listesi ----------------
  let sourcesAvail = null;
  let sourceSenders = null;
  let sourceStatus = {};
  let sourceTimer = null;
  let sourceSubscribed = false;

  const URL_REASONS = {
    EMPTY: 'Bir web adresi yazın (https://…).',
    TOO_LONG: 'Adres çok uzun.',
    BAD_URL: 'Adres geçersiz.',
    SCHEME: 'Yalnız http ve https adresleri açılır.',
    CREDENTIALS: 'Adreste kullanıcı adı ve parola olamaz; sayfaya Sayfayla Etkileşim penceresinden girin.',
    LOCAL: 'Yerel ağ adresi engellendi.',
    APP_PORT: 'Uygulamanın kendi servisi web katmanında açılamaz.',
  };

  function isMacPlatform() {
    return !!(typeof window !== 'undefined' && window.SV_PLATFORM && window.SV_PLATFORM.isMac);
  }

  function loadSourcesAvail() {
    if (sourcesAvail || !window.api || typeof window.api.sourcesAvailable !== 'function') return Promise.resolve(sourcesAvail);
    return window.api.sourcesAvailable().then((av) => { sourcesAvail = av || null; return sourcesAvail; }).catch(() => null);
  }

  function refreshSenders() {
    if (!window.api || typeof window.api.sourcesSenders !== 'function') return Promise.resolve(null);
    return window.api.sourcesSenders().then((list) => { sourceSenders = list || { others: [], mine: [] }; return sourceSenders; }).catch(() => null);
  }

  function sourceStatusText(kind, st, layer) {
    const SL = window.SVSourceLayers;
    if (!st) {
      if (layer && layer.enabled === false) return { text: tr('Katman kapalı.'), bad: false };
      if (kind === 'input') {
        const s = SL ? SL.normalizeInput(layer && layer.settings && layer.settings.input) : {};
        return { text: tr(s.sender ? 'Başlatılıyor…' : 'Gönderici seçilmedi.'), bad: false };
      }
      const w = SL ? SL.normalizeWeb(layer && layer.settings && layer.settings.web) : {};
      return { text: tr(w.url ? 'Başlatılıyor…' : 'Adres girilmedi.'), bad: false };
    }
    const size = st.width && st.height ? st.width + '×' + st.height : '';
    const parts = [];
    let bad = false;
    const reason = String(st.error || '');
    /* Katman panelde kapatıldıysa durum, ana sürecin bir sonraki gönderisini
       beklemeden duraklatılmış görünür ("Yüklendi · 30 fps" kalmasın). */
    const off = (layer && layer.enabled === false) || st.active === false;
    const healthy = ['live', 'paused', 'waiting', 'loading', 'starting'].indexOf(st.state) >= 0;
    if (off && healthy) {
      if (size) parts.push(size);
      parts.push(tr('duraklatıldı (katman kapalı, sessiz ya da başka katman solo)'));
      if (kind === 'web' && st.blocked) parts.push(st.blocked + ' ' + tr('istek engellendi'));
      return { text: parts.join(' · '), bad: false };
    }
    if (st.state === 'live') {
      parts.push(tr(kind === 'input' ? 'Bağlı' : 'Yüklendi'));
      if (kind === 'web' && st.title) parts.push(st.title);
      if (size) parts.push(size);
      if (st.fps) parts.push(Math.round(st.fps) + ' fps');
      if (st.path === 'cpu') parts.push(tr('bit eşlem yolu'));
    } else if (st.state === 'waiting') {
      parts.push(tr('Gönderici bekleniyor.'));
    } else if (st.state === 'loading' || st.state === 'starting' || st.state === 'paused') {
      parts.push(tr(kind === 'input' ? 'Başlatılıyor…' : 'Yükleniyor…'));
    } else if (st.state === 'crashed') {
      parts.push(tr('Sayfa çöktü, yeniden açılıyor.'));
      bad = true;
    } else if (st.state === 'failed') {
      parts.push(tr('Sayfa tekrar tekrar çöktü. Yeniden Yükle ile deneyin.'));
      bad = true;
    } else if (st.state === 'unresponsive') {
      parts.push(tr('Sayfa yanıt vermiyor.'));
      bad = true;
    } else if (st.state === 'error') {
      bad = true;
      if (reason === 'UNSUPPORTED_PLATFORM') parts.push(tr('Bu sistemde Spout/Syphon yok.'));
      else if (reason === 'NATIVE_MISSING') parts.push(tr('Spout/Syphon bileşeni yüklenemedi.'));
      else if (reason.indexOf('LOAD_FAILED:') === 0) parts.push(tr('Sayfa açılamadı.') + ' (' + reason.slice(12).trim() + ')');
      else if (URL_REASONS[reason]) parts.push(tr(URL_REASONS[reason]));
      else parts.push(tr('Hata:') + ' ' + reason);
    }
    if (st.active === false && st.state !== 'error' && !healthy) parts.push(tr('duraklatıldı (katman kapalı, sessiz ya da başka katman solo)'));
    if (kind === 'web' && st.blocked) parts.push(st.blocked + ' ' + tr('istek engellendi'));
    if (st.interacting) parts.push(tr('etkileşim penceresi açık'));
    return { text: parts.join(' · '), bad };
  }

  function paintSourceStatus(node) {
    if (!node || !node.getAttribute) return;
    const key = node.getAttribute('data-src-key') || '';
    const kind = node.getAttribute('data-src-kind') || '';
    const id = node.getAttribute('data-src-layer') || '';
    const cfg = P() && P().cfg ? P().cfg() : null;
    const layer = cfg && Array.isArray(cfg.layers) ? cfg.layers.find((x) => x && x.id === id) : null;
    const r = sourceStatusText(kind, key ? sourceStatus[key] : null, layer);
    node.textContent = r.text;
    node.classList.toggle('media-fault', !!r.bad);
    node.classList.toggle('dim-hint', !r.bad);
  }

  /* Kutunun yeri ve boyutu: düzen editöründeki sürüklemeyle aynı ayarlar
     (shared/layout.js input/web). */
  function sourcePlacement(spec, save, rerender, key) {
    const el = P().el;
    const pct = (v) => Math.round(v * 100) + '%';
    return foldable('Konum ve Boyut', () => [
      miniSlider('Yatay', () => spec.x, (v) => { spec.x = v; save(); }, { min: -0.5, max: 1.5, step: 0.005, fmt: pct }),
      miniSlider('Dikey', () => spec.y, (v) => { spec.y = v; save(); }, { min: -0.5, max: 1.5, step: 0.005, fmt: pct }),
      miniSlider('Boyut', () => spec.size, (v) => { spec.size = v; save(); }, { min: 0.05, max: 1.5, step: 0.005, fmt: pct }),
      el('div', { class: 'row' }, [
        el('button', {
          class: 'btn ghost small', type: 'button', icon: 'fullscreen', text: 'Tam Kare',
          title: 'Ortaya al ve bütün kareyi kaplasın',
          onclick: () => { spec.x = 0.5; spec.y = 0.5; spec.size = 1; save(); P().push(true); rerender(); },
        }),
      ]),
      el('div', { class: 'studio-note dim-hint', text: 'Düzen Editöründe kutuyu sürükleyerek de yerleştirebilirsiniz.' }),
    ], 'src-place-' + key);
  }

  function repaintSourceStatus() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('[data-src-key]').forEach(paintSourceStatus);
  }

  /* Durum yalnız bir dış kaynak katmanının kartı açıkken yoklanır; kart
     kapanınca zamanlayıcı kendini durdurur. */
  function watchSources() {
    if (!window.api || typeof window.api.sourcesStatus !== 'function') return;
    if (!sourceSubscribed && typeof window.api.onSourcesStatus === 'function') {
      sourceSubscribed = true;
      window.api.onSourcesStatus((st) => { sourceStatus = st || {}; repaintSourceStatus(); });
    }
    if (sourceTimer) return;
    const tick = () => {
      if (typeof document === 'undefined' || !document.querySelector('[data-src-key]')) {
        clearInterval(sourceTimer);
        sourceTimer = null;
        return;
      }
      window.api.sourcesStatus().then((st) => { sourceStatus = st || {}; repaintSourceStatus(); }).catch(() => {});
    };
    sourceTimer = setInterval(tick, 1000);
    setTimeout(tick, 0);
    if (sourceSenders == null) {
      sourceSenders = { others: [], mine: [] };
      refreshSenders().then(() => { if (window.SVPanel && typeof window.SVPanel.rerender === 'function') window.SVPanel.rerender(); });
    }
  }

  /* Metin bir kind değil; görselleştirici türünün alt tipi. Ayrı düğmeler
     olmadan yalnızca şablon uygulayınca ya da türü sonradan değiştirince
     eklenebiliyordu. */
  const TEXT_ADD_PRESETS = [
    { label: 'Metin', spec: { name: 'Metin', source: 'static' } },
    { label: 'Şarkı Sözü', spec: { name: 'Şarkı Sözü', source: 'lyrics' } },
    {
      label: 'Sanatçı Adı',
      spec: {
        name: 'Sanatçı Adı', source: 'now', field: 'artist',
        content: 'SANATÇI ADI', placeholder: true, size: 0.032, weight: 500, y: 0.83,
      },
    },
  ];

  /* HAZIR MILKDROP KATMANI. Eskiden MilkDrop için önce Görselleştirici eklenip türü
     değiştiriliyor, sonra raftan preset seçiliyordu. Kart katmanı MilkDrop kipinde ve gömülü
     paketten bir MilkDrop 3 presetiyle ekliyor (layers.js makeMilkdropLayer: ortak preseti
     çizen başka katman varsa yeni katman kendi presetini alır), seçiyor ve MilkDrop rafını
     açıyor. */
  function milkdropPreset(id) {
    const MP = window.SVMilkdropPanel;
    const hit = MP && MP.presetById ? MP.presetById(id) : null;
    if (hit && typeof hit.source === 'string') return hit;
    const pack = (window.SVMilkdropBuiltins || window.SVMilkdropPack || []);
    return pack.find((p) => p && p.id === id) || hit || null;
  }
  function addMilkdropLayer(cfg, list) {
    const L = window.SVLayers;
    const made = L.makeMilkdropLayer(cfg, { preset: milkdropPreset(L.MD_DEFAULT_PRESET), name: 'MilkDrop' });
    seedFactoryVisualizer(made);
    list.push(made);
    return made;
  }
  function milkdropAddButton(cfg, list, openNew, rerender) {
    return P().el('button', {
      class: 'btn ghost small', type: 'button', icon: 'drop', text: 'MilkDrop', 'data-add': 'milkdrop',
      onclick: () => {
        const made = addMilkdropLayer(cfg, list);
        const MP = window.SVMilkdropPanel;
        if (MP && MP.pickFor) MP.pickFor(made.settings && made.settings.milkdrop ? made.id : '');
        openNew(made);
        if (window.SVSceneShell && window.SVSceneShell.setShelf) window.SVSceneShell.setShelf('milkdrop');
        rerender();
      },
    });
  }
  /* Varsayılan Studio katmanı: yerleşik bir görselleştirici shader (ilk bulunan). */
  function defaultStudioPreset() {
    const IS = window.SVPresets;
    const list = IS && IS.all ? IS.all() : [];
    return list.find((p) => p && p.engine === 'shader' && p.kind === 'visualizer' && p.builtin)
      || list.find((p) => p && p.engine === 'shader' && p.kind === 'visualizer')
      || null;
  }
  function addStudioLayer(cfg, list) {
    const p = defaultStudioPreset();
    const made = window.SVLayers.normalizeLayer({
      kind: 'visualizer', type: 'custom', name: 'Studio', presetId: p ? p.id : null,
    });
    if (typeof seedFactoryVisualizer === 'function') seedFactoryVisualizer(made);
    list.push(made);
    return made;
  }
  function studioAddButton(cfg, list, openNew, rerender) {
    return P().el('button', {
      class: 'btn ghost small', type: 'button', icon: 'code', text: 'Studio', 'data-add': 'studio',
      onclick: () => {
        const made = addStudioLayer(cfg, list);
        openNew(made);
        if (window.SVSceneShell && window.SVSceneShell.setShelf) window.SVSceneShell.setShelf('studio');
        rerender();
      },
    });
  }

  const BLEND_LABELS = [
    ['normal', 'Normal'], ['add', 'Toplama'], ['screen', 'Ekran\u200B'], ['multiply', 'Çarpma'],
    ['overlay', 'Kaplama'], ['darken', 'Koyulaştır'], ['lighten', 'Açıklaştır'],
    ['color-dodge', 'Renk Soldurma'], ['color-burn', 'Renk Yakma'],
    ['hard-light', 'Sert Işık'], ['soft-light', 'Yumuşak Işık'],
    ['difference', 'Fark'], ['exclusion', 'Dışlama'],
    ['hue', 'Renk Tonu'], ['saturation', 'Doygunluk'], ['color', 'Renk'], ['luminosity', 'Parlaklık'],
  ];

  const BAND_LABELS = [['bass', 'Bas'], ['mid', 'Orta'], ['treble', 'Tiz'], ['level', 'Genel']];

  const MASK_LABELS = [
    ['none', 'Yok'], ['rect', 'Dikdörtgen'], ['ellipse', 'Elips'],
    ['linear', 'Doğrusal Gradyan'], ['radial', 'Işınsal Gradyan'], ['layer', 'Başka Katman'],
  ];

  /* Katman panosu. Sahneler arasında katman taşımanın yolu bu; oturum
     boyunca bellekte durur, ayar dosyasına yazılmaz. */
  let clipboard = null;

  // Mod listeleri tek kaynaktan (shared/mode-catalog.js, #638)
  const MC = () => window.SVModeCatalog || require('../shared/mode-catalog.js');

  // Katman türüne göre seçilebilir mod listesi
  function typeOptionsFor(kind) {
    if (kind === 'background') return MC().layerPairs('background');
    if (kind === 'visualizer') return MC().layerPairs('visualizer');
    if (kind === 'sprites') return [['back', 'Arka Katman'], ['front', 'Ön Katman']];
    if (kind === 'nowplaying') return [];
    return [];
  }

  function pickImage(cb) {
    const stillTarget = window.SVTimelineTarget ? window.SVTimelineTarget.capture() : () => true;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      // Açılamayan dosya (ör. .png adlı metin) katmana yazılmaz
      reader.onload = async () => {
        if (P().imageOk && !(await P().imageOk(reader.result))) return;
        if (stillTarget()) cb(reader.result, file.name);
      };
      reader.readAsDataURL(file);
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 1000);
  }

  function pickVideoFile(cb) {
    const stillTarget = window.SVTimelineTarget ? window.SVTimelineTarget.capture() : () => true;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!stillTarget()) return;
      const url = URL.createObjectURL(file);
      cb(url, file.name);
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 1000);
  }

  const NP_FONT_LABELS = [
    ['', 'Metin Katmanıyla Aynı'],
    ['system-ui, -apple-system, Segoe UI, Roboto, sans-serif', 'Sistem'],
    ['Georgia, "Times New Roman", serif', 'Serif'],
    ['ui-monospace, "Cascadia Code", Consolas, monospace', 'Tek Aralıklı'],
    ['Impact, "Arial Black", sans-serif', 'Ağır Başlık'],
    ['"Trebuchet MS", "Segoe UI", sans-serif', 'Yuvarlak'],
  ];
  const TEXT_FONT_LABELS = NP_FONT_LABELS.slice(1);
  // Yazı tipi genişliği (#1176): CSS anahtar sözcükleri ve yüzdeleri (font-meta.js STRETCH)
  const STRETCH_LABELS = [['ultra-condensed', 'Çok Dar (%50)'], ['extra-condensed', 'Daha Dar (%62,5)'], ['condensed', 'Dar (%75)'], ['semi-condensed', 'Biraz Dar (%87,5)'],
    ['normal', 'Normal (%100)'], ['semi-expanded', 'Biraz Geniş (%112,5)'], ['expanded', 'Geniş (%125)'], ['extra-expanded', 'Daha Geniş (%150)'], ['ultra-expanded', 'Çok Geniş (%200)']];
  const NP_ANIM_LABELS = [
    ['none', 'Yok'], ['fade', 'Belirme'], ['slideUp', 'Yukarı Kayma'],
    ['slideLeft', 'Yana Kayma'], ['scale', 'Büyüme'],
    ['typewriter', 'Daktilo'], ['wipe', 'Silme'],
  ];
  const TEXT_ANIM_LABELS = NP_ANIM_LABELS.slice(0, 5);
  const ALIGN_LABELS = [['left', 'Sola'], ['center', 'Ortaya'], ['right', 'Sağa']];

  /* Çalan Parça kartı katman yığını açıkken gizlenir. Motor
     l.settings.nowplaying alanını kök ayarın üstüne yazar. Yatay ve dikey
     konum Dönüşüm sekmesindedir; burada ikinci bir konum kaydırıcısı yok.
     Geçen süre ve çubuk yalnız Windows medya oturumunda. macOS/Linux
     süreyi elle yazar. */
  function nowplayingBag(l, cfg) {
    l.settings = l.settings || {};
    const np = (l.settings.nowplaying = l.settings.nowplaying || {});
    const root = cfg.nowplaying || {};
    const get = (k, fb) => (np[k] != null ? np[k] : (root[k] != null ? root[k] : fb));
    const set = (k, val) => { np[k] = val; };
    const win = nowPlayingPlatform();
    if (!win && get('source', 'manual') === 'system') set('source', 'manual');
    const fromSystem = win && get('source', 'system') === 'system';
    const showOf = () => Object.assign({}, root.show || {}, np.show || {});
    const setShow = (key, v) => { np.show = Object.assign({}, showOf(), { [key]: v }); };
    const style = (window.SVNowPlaying && window.SVNowPlaying.styleOf)
      ? window.SVNowPlaying.styleOf(get('style', 'modern'))
      : { weight: 600, outline: 0, shadow: 0.55, uppercase: false, barHeight: 0.005, barSegments: 0, barBackOpacity: 0.22 };
    const manual = () => {
      np.manual = Object.assign({ title: '', artist: '', album: '', duration: 0 }, root.manual, np.manual);
      return np.manual;
    };
    return { np, get, set, win, fromSystem, showOf, setShow, style, manual };
  }

  /* Sistemin ne okuduğu: parça, konum ya da neden okunamadığı. Konum çıpadan hesaplanıyor, satır
     yeni mesaj beklemeden akıyor; kart belgeden çıkınca zamanlayıcı da duruyor. */
  function nowplayingStatusRow() {
    const el = P().el;
    const N = window.SVNowPlaying;
    const line = el('div', { class: 'txt-info np-status', 'data-user-text': '' });
    let status = null;
    const paint = () => {
      const live = window.SVNowLive && window.SVNowLive.state;
      const fault = status && (status.supported === false || ((!live || !live.has) && status.error));
      if (fault) {
        line.textContent = tr('Sistemden okunamıyor') + (status.error ? ' — ' + status.error : '');
        line.className = 'txt-info np-status bad';
        return;
      }
      if (!live || !live.has) {
        line.textContent = tr('Şu anda bir şey çalmıyor');
        line.className = 'txt-info np-status';
        return;
      }
      const st = N ? N.resolve(live, Date.now()) : null;
      const who = [live.title, live.artist].filter(Boolean).join(' — ') || tr('(adsız)');
      const time = st && !st.live && st.duration > 0 ? '  ·  ' + N.fmtTime(st.position) + ' / ' + N.fmtTime(st.duration) : '';
      if (window.SVIcons) window.SVIcons.set(line, live.playing ? 'play' : 'pause', who + time);
      else line.textContent = who + time;
      line.className = 'txt-info np-status ok';
    };
    paint();
    if (window.api && window.api.nowPlayingStatus) {
      window.api.nowPlayingStatus().then((v) => { status = v; paint(); }).catch(() => {});
    }
    const tick = setInterval(() => {
      if (!line.isConnected) { clearInterval(tick); return; }
      paint();
    }, 500);
    return [P().row('Canlı Medya', line), el('div', {
      class: 'studio-note dim-hint',
      text: 'Bilgi işletim sisteminin medya oturumundan okunur; Spotify, YouTube Music, tarayıcı ve çoğu oynatıcı desteklenir. Okunan bilgi bu bilgisayardan dışarı çıkmaz.',
    })];
  }

  /* Görsel nesnenin ayarları: her görselin kendi hareketi, kopya sayısı ve ses tepkisi. Klasik kart
     gidince katmandaki tek yer burası. Motor öğeleri her karede okuyor, çizim yeniden kurulmuyor. */
  const SPRITE_MOTIONS = [['static', 'Sabit'], ['float', 'Süzülme'], ['orbit', 'Yörünge'], ['swirl', 'Girdap'],
    ['scatter', 'Saçılma (sese)'], ['rise', 'Yükselme'], ['fall', 'Düşme']];
  const SPRITE_BLENDS = [['normal', 'Normal'], ['screen', 'Ekran (parlak)'], ['add', 'Toplama (ışıltı)']];
  const SPRITE_LAYERS = [['front', 'Önde'], ['back', 'Arkada']];
  function spriteItemBody(it) {
    const el = P().el;
    const D = window.SV.imageItem({});
    const get = (k) => () => (it[k] != null ? it[k] : D[k]);
    const set = (k) => (v) => { it[k] = v; };
    const slider = (label, k, o) => miniSlider(label, get(k), set(k), Object.assign({ def: D[k], extend: true }, o));
    const whole = (v) => String(Math.round(v));
    return el('div', { class: 'img-body' }, [
      miniSelect('Hareket', SPRITE_MOTIONS, get('motion'), set('motion'), null, D.motion),
      slider('Kopya Sayısı', 'count', { min: 1, max: 200, step: 1, fmt: whole }),
      slider('Boyut', 'size', { min: 0.01, max: 0.4, step: 0.005, percent: true }),
      slider('Boyut Çeşitliliği', 'sizeVar', { min: 0, max: 0.95, step: 0.05, percent: true }),
      slider('Saydamlık', 'opacity', { min: 0, max: 1, step: 0.02, percent: true }),
      slider('Yayılma / Alan', 'spread', { min: 0, max: 2, step: 0.05 }),
      slider('Hız', 'speed', { min: 0, max: 2, step: 0.05 }),
      slider('Dönüş', 'spin', { min: 0, max: 2, step: 0.05 }),
      slider('Parlama', 'glow', { min: 0, max: 1, step: 0.02, percent: true }),
      slider('Köşe / Oval', 'cornerRadius', { min: 0, max: 0.5, step: 0.01, percent: true }),
      miniSelect('Karışım', SPRITE_BLENDS, get('blend'), set('blend'), null, D.blend),
      miniSelect('Katman', SPRITE_LAYERS, get('layer'), set('layer'), null, D.layer),
      miniToggle('Üst Üste Binmeyi Engelle', () => !!get('noOverlap')(), set('noOverlap')),
      slider('Minimum Mesafe (boyut çarpanı)', 'minDist', { min: 0.5, max: 3, step: 0.05 }),
    ]);
  }

  function nowplayingLayerControls(l, cfg, rerender) {
    const el = P().el;
    const b = nowplayingBag(l, cfg);
    const out = [];
    if (b.win) {
      out.push(miniSelect('Kaynak', [['system', 'Sistemden Oku'], ['manual', 'Elle Yaz']],
        () => b.get('source', 'system'), (v) => b.set('source', v), rerender));
    }
    if (b.fromSystem) out.push(...nowplayingStatusRow());
    if (!b.fromSystem) {
      const textRow = (label, key, placeholder) => P().row(label, el('input', {
        class: 'p-in', type: 'text', value: b.manual()[key] || '',
        placeholder: placeholder || '',
        oninput: (e) => { b.manual()[key] = e.target.value; P().push(false); },
      }));
      out.push(textRow('Parça Adı', 'title'));
      out.push(textRow('Sanatçı', 'artist'));
      out.push(textRow('Albüm', 'album'));
      out.push(P().row('Süre', el('input', {
        class: 'p-in', type: 'text', value: formatClock(b.manual().duration),
        placeholder: '3:24',
        oninput: (e) => { b.manual().duration = parseClock(e.target.value); P().push(false); },
      })));
    }
    out.push(miniSelect('Ne Zaman', [['always', 'Sürekli Görünsün'], ['onChange', 'Parça Değişince']],
      () => b.get('mode', 'always'), (v) => b.set('mode', v), rerender));
    if (b.get('mode', 'always') === 'onChange') {
      const sp = (window.SVNowPlaying && window.SVNowPlaying.speedOf)
        ? window.SVNowPlaying.speedOf(b.get('speed', 'normal'))
        : { anim: 0.5, hold: 4 };
      out.push(miniSelect('Hız', [['fast', 'Hızlı'], ['normal', 'Normal'], ['slow', 'Yavaş']],
        () => b.get('speed', 'normal'), (v) => {
          b.set('speed', v);
          b.np.animDuration = null;
          b.np.holdSeconds = null;
        }, rerender));
      out.push(miniSlider('Ekranda Kalma', () => (b.get('holdSeconds', null) == null ? sp.hold : b.get('holdSeconds')),
        (v) => b.set('holdSeconds', v), { min: 0.5, max: 20, step: 0.5, fmt: (v) => (+v).toFixed(1) + ' sn', def: sp.hold }));
    }
    out.push(miniSelect('Hizalama', ALIGN_LABELS, () => b.get('align', 'center'), (v) => b.set('align', v), null, 'center'));
    out.push(miniSlider('Dikey Konum', () => (b.get('y', 0.86) == null ? 0.86 : b.get('y', 0.86)),
      (v) => b.set('y', v), { min: 0, max: 1, step: 0.005, percent: true, def: 0.86 }));
    out.push(miniSelect('Dikey Hiza', [['top', 'Üst'], ['middle', 'Orta'], ['bottom', 'Alt']],
      () => b.get('vAlign', 'middle'), (v) => b.set('vAlign', v), null, 'middle'));
    out.push(miniSlider('Boyut', () => (b.get('size', 0.042) == null ? 0.042 : b.get('size', 0.042)),
      (v) => b.set('size', v), { min: 0.015, max: 0.16, step: 0.002, fmt: (v) => (v * 100).toFixed(1) + '%', def: 0.042 }));
    return out;
  }

  function nowplayingTypeKids(l, cfg, rerender) {
    const el = P().el;
    const b = nowplayingBag(l, cfg);
    const showToggle = (key, label, def) => miniToggle(label,
      () => (b.showOf()[key] === undefined ? def : !!b.showOf()[key]),
      (v) => b.setShow(key, v), rerender);
    const out = [
      showToggle('title', 'Parça Adı', true),
      showToggle('artist', 'Sanatçı', true),
      showToggle('album', 'Albüm', false),
    ];
    if (b.fromSystem) {
      out.push(showToggle('appName', 'Oynatıcı Adı', false));
      out.push(showToggle('elapsed', 'Geçen Süre', true));
      out.push(showToggle('remaining', 'Kalan Süre', false));
      out.push(showToggle('total', 'Toplam Süre', true));
      out.push(showToggle('bar', 'İlerleme Çubuğu', true));
    }
    out.push(miniToggle('Parça ve Sanatçı Tek Satırda', () => !!b.get('oneLine', false), (v) => b.set('oneLine', v), rerender));
    if (b.get('oneLine', false)) {
      out.push(P().row('Ayırıcı', el('input', {
        class: 'p-in', type: 'text', value: b.get('separator', ' — '),
        oninput: (e) => { b.set('separator', e.target.value); P().push(false); },
      })));
    }
    if (b.fromSystem) {
      out.push(P().row('Süre Ayırıcı', el('input', {
        class: 'p-in', type: 'text', value: b.get('timeSeparator', ' / '),
        oninput: (e) => { b.set('timeSeparator', e.target.value); P().push(false); },
      })));
    }
    out.push(miniSelect('Kalıp', [['modern', 'Modern'], ['og', 'OG (Klasik)']],
      () => b.get('style', 'modern'), (v) => {
        b.set('style', v);
        b.np.weight = null; b.np.outline = null; b.np.shadow = null;
        b.np.uppercase = null; b.np.barHeight = null; b.np.barSegments = null;
        b.np.barRadius = null; b.np.barBackOpacity = null;
      }, rerender));
    out.push(fontCtl('Yazı Tipi', () => ({ font: b.get('font', '') || '', fontId: b.get('fontId', '') || '' }),
      (v) => { b.set('font', v.font); b.set('fontId', v.fontId || null); }, () => b.get('weight', null) || b.style.weight || 700, true));
    out.push(miniSlider('Kalınlık', () => (b.get('weight', null) == null ? b.style.weight : b.get('weight')),
      (v) => b.set('weight', Math.round(v / 100) * 100),
      { min: 100, max: 900, step: 100, fmt: (v) => String(Math.round(v / 100) * 100), def: b.style.weight }));
    out.push(miniToggle('Büyük Harf', () => (b.get('uppercase', null) == null ? !!b.style.uppercase : !!b.get('uppercase')),
      (v) => b.set('uppercase', v), null, { def: !!b.style.uppercase }));
    out.push(miniSlider('Satır Aralığı', () => (b.get('lineGap', 0.32) == null ? 0.32 : b.get('lineGap', 0.32)),
      (v) => b.set('lineGap', v), { min: 0, max: 1.2, step: 0.02, def: 0.32 }));
    out.push(miniSlider('Yazı Saydamlığı', () => (b.get('opacity', 1) == null ? 1 : b.get('opacity', 1)),
      (v) => b.set('opacity', v), { min: 0, max: 1, step: 0.01, percent: true, def: 1 }));
    out.push(miniSlider('Kontur', () => (b.get('outline', null) == null ? b.style.outline : b.get('outline')),
      (v) => b.set('outline', v), { min: 0, max: 1, step: 0.02, def: b.style.outline }));
    out.push(miniSlider('Gölge', () => (b.get('shadow', null) == null ? b.style.shadow : b.get('shadow')),
      (v) => b.set('shadow', v), { min: 0, max: 1, step: 0.02, def: b.style.shadow }));
    out.push(miniSlider('En Fazla Genişlik', () => (b.get('maxWidth', 0.8) == null ? 0.8 : b.get('maxWidth', 0.8)),
      (v) => b.set('maxWidth', v), { min: 0.2, max: 1, step: 0.01, percent: true, def: 0.8 }));
    out.push(miniToggle('Uzun Adları Kaydır', () => b.get('scrollLongTitles', true) !== false,
      (v) => b.set('scrollLongTitles', v), rerender, { def: true }));
    if (b.get('scrollLongTitles', true) !== false) {
      out.push(miniSlider('Kaydırma Hızı', () => (b.get('scrollSpeed', 1) == null ? 1 : b.get('scrollSpeed', 1)),
        (v) => b.set('scrollSpeed', v), { min: 0.25, max: 4, step: 0.05, fmt: (v) => (+v).toFixed(2) + '×', def: 1 }));
    }
    if (b.fromSystem && b.showOf().bar !== false) {
      out.push(miniSlider('Genişlik', () => (b.get('barWidth', 0.42) == null ? 0.42 : b.get('barWidth', 0.42)),
        (v) => b.set('barWidth', v), { min: 0.05, max: 1, step: 0.01, percent: true, def: 0.42 }));
      out.push(miniSlider('Çubuk Kalınlığı', () => (b.get('barHeight', null) == null ? b.style.barHeight : b.get('barHeight')),
        (v) => b.set('barHeight', v), { min: 0.001, max: 0.04, step: 0.001, fmt: (v) => (v * 100).toFixed(1) + '%', def: b.style.barHeight }));
      out.push(miniSlider('Bölme Sayısı', () => (b.get('barSegments', null) == null ? b.style.barSegments : b.get('barSegments')),
        (v) => b.set('barSegments', Math.round(v)),
        { min: 0, max: 80, step: 1, fmt: (v) => (v < 1 ? 'kesintisiz' : Math.round(v) + ' bölme'), def: b.style.barSegments }));
      out.push(miniSlider('Yazıyla Arası', () => (b.get('barGap', 0.5) == null ? 0.5 : b.get('barGap', 0.5)),
        (v) => b.set('barGap', v), { min: 0, max: 2, step: 0.05, def: 0.5 }));
      out.push(miniSlider('Zemin Koyuluğu', () => (b.get('barBackOpacity', null) == null ? b.style.barBackOpacity : b.get('barBackOpacity')),
        (v) => b.set('barBackOpacity', v), { min: 0, max: 1, step: 0.02, percent: true, def: b.style.barBackOpacity }));
    }
    return out;
  }

  function nowplayingMotionKids(l, cfg) {
    const b = nowplayingBag(l, cfg);
    const spAnim = (window.SVNowPlaying && window.SVNowPlaying.speedOf)
      ? window.SVNowPlaying.speedOf(b.get('speed', 'normal'))
      : { anim: 0.5 };
    return [
      miniSelect('Giriş', NP_ANIM_LABELS, () => b.get('animation', 'slideUp'), (v) => b.set('animation', v)),
      miniSlider('Giriş Süresi', () => (b.get('animDuration', null) == null ? spAnim.anim : b.get('animDuration')),
        (v) => b.set('animDuration', v), { min: 0.05, max: 3, step: 0.05, fmt: (v) => (+v).toFixed(2) + ' sn', def: spAnim.anim }),
    ];
  }

  function nowplayingAudioKids(l, cfg) {
    const b = nowplayingBag(l, cfg);
    return [
      miniSlider('Bas Nabzı', () => (b.get('audioScale', 0.04) == null ? 0.04 : b.get('audioScale', 0.04)),
        (v) => b.set('audioScale', v), { min: 0, max: 0.4, step: 0.01, def: 0.04 }),
    ];
  }

  /* Metin kartı da yığın açıkken gizlenir. Konum Dönüşüm sekmesinde,
     nabız Sese Tepki sekmesinde, giriş Hareket sekmesindedir. */
  function textTypeKids(txt) {
    const weightDef = txt.source === 'now' ? 800 : 700;
    return [
      fontCtl('Yazı Tipi', () => ({ font: txt.font || TEXT_FONT_LABELS[0][0], fontId: txt.fontId || '' }), (v) => {
        txt.font = v.font || TEXT_FONT_LABELS[0][0];
        if (v.fontId) txt.fontId = v.fontId; else delete txt.fontId;
      }, () => txt.weight || weightDef),
      // Değişken yazı tipinde (wght ekseni) 10'luk adım ve eksenin aralığı
      (() => {
        const vf = window.SVFontPicker && window.SVFontPicker.libFace(txt.fontId);
        const varW = !!(vf && vf.variable && vf.weightMax > vf.weightMin);
        const lo = varW ? vf.weightMin : 100;
        const hi = varW ? vf.weightMax : 900;
        const rnd = (v) => (varW ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100);
        return miniSlider('Kalınlık', () => (txt.weight == null ? weightDef : txt.weight), (v) => { txt.weight = Math.max(lo, Math.min(hi, rnd(v))); },
          { min: lo, max: hi, step: varW ? 10 : 100, fmt: (v) => String(rnd(v)), def: weightDef });
      })(),
      // Genişlik: yazı tipinin wdth ekseni varsa (#1176); yalnız aralıktaki anahtar sözcükler
      (() => {
        const M = window.SVFontMeta;
        const vf = window.SVFontPicker && window.SVFontPicker.libFace(txt.fontId);
        const range = M && M.stretchRange ? M.stretchRange(vf) : null;
        if (!range) return null;
        const words = M.stretchWords(range);
        const opts = STRETCH_LABELS.filter(([w]) => words.indexOf(w) >= 0);
        return miniSelect('Genişlik', opts, () => M.stretchWord(txt.stretch), (v) => { if (v === 'normal') delete txt.stretch; else txt.stretch = v; }, null, 'normal');
      })(),
      miniSlider('Yazı Saydamlığı', () => (txt.opacity == null ? 1 : txt.opacity), (v) => { txt.opacity = v; },
        { min: 0, max: 1, step: 0.01, percent: true, def: 1 }),
      miniSlider('Kontur', () => (txt.outline == null ? 0 : txt.outline), (v) => { txt.outline = v; },
        { min: 0, max: 1, step: 0.02, def: 0 }),
      miniSlider('Gölge', () => (txt.shadow == null ? 0 : txt.shadow), (v) => { txt.shadow = v; },
        { min: 0, max: 1, step: 0.02, def: 0 }),
    ].filter(Boolean);
  }

  function textMotionKids(txt) {
    return [
      miniSelect('Giriş', TEXT_ANIM_LABELS, () => txt.animation || 'fade', (v) => { txt.animation = v; }, null, 'fade'),
      miniSlider('Giriş Süresi', () => (txt.animDuration == null ? 0.45 : txt.animDuration),
        (v) => { txt.animDuration = v; }, { min: 0.05, max: 2, step: 0.05, fmt: (v) => (+v).toFixed(2) + ' sn', def: 0.45 }),
    ];
  }

  function textAudioKids(txt, rerender) {
    const pulseDef = txt.source === 'now' ? 0 : 0.12;
    const out = [
      miniSlider('Bas Nabzı', () => (txt.audioScale == null ? pulseDef : txt.audioScale),
        (v) => { txt.audioScale = v; }, { min: 0, max: 0.6, step: 0.01, def: pulseDef }),
      miniSlider('Titreşim', () => txt.audioJitter || 0, (v) => { txt.audioJitter = v; },
        { min: 0, max: 1, step: 0.02, def: 0 }),
      miniToggle('Harf Harf Tepki', () => !!txt.perCharacter, (v) => { txt.perCharacter = v; }, rerender, { def: false }),
    ];
    if (txt.perCharacter) {
      out.push(miniSlider('Harf Yükselmesi', () => (txt.audioLift == null ? 0.25 : txt.audioLift),
        (v) => { txt.audioLift = v; }, { min: 0, max: 1, step: 0.02, def: 0.25 }));
    }
    return out;
  }

  /* Kamera adları izin verilene kadar boş gelebilir. Liste katman kartında
     tutulur; yığın açıkken klasik medya kartı görünmez. */
  let mediaCameras = null;
  function refreshMediaCameras() {
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (!md || !md.enumerateDevices) {
      mediaCameras = [];
      return Promise.resolve();
    }
    return md.enumerateDevices().then((all) => {
      // Uygulamanın kendi sanal kamerası listelenmez: görüntü kendi içine dönerdi
      mediaCameras = (all || []).filter((d) => d && d.kind === 'videoinput' && d.label !== 'CaYaDev SoundVisualizer').map((d) => ({
        id: d.deviceId,
        label: d.label || '',
      }));
    }).catch(() => { mediaCameras = []; });
  }

  /* Ekran kaynağı listesi. Destek yoksa liste boş kalır ve nedeni yazılır. */
  let screenSources = null;
  let screenFault = '';
  function screenFaultText(reason) {
    const M = window.SVScreenCapture;
    if (M && typeof M.faultText === 'function') {
      try { return M.faultText(reason); } catch { /* metin yedeği */ }
    }
    if (reason === 'wayland') {
      return 'Bu oturum Wayland ve X11 ekranı yok. Ekran yakalama yalnız X11 ekranında çalışır.';
    }
    if (reason === 'permission') {
      return 'Ekran kaydı izni verilmedi. Sistem ayarlarından izin verin.';
    }
    return 'Bu ortamda ekran yakalama çalışmıyor.';
  }
  function refreshScreenSources() {
    const api = window.api;
    if (!api || typeof api.screenSources !== 'function') {
      screenSources = [];
      screenFault = screenFaultText('platform');
      return Promise.resolve();
    }
    return api.screenSources().then((res) => {
      if (!res || res.ok === false) {
        screenSources = [];
        screenFault = screenFaultText((res && res.reason) || 'platform');
        return;
      }
      screenSources = (Array.isArray(res.sources) ? res.sources : []).filter((s) => s && s.id);
      screenFault = '';
    }).catch(() => {
      screenSources = [];
      screenFault = screenFaultText('permission');
    });
  }

  /* Bir katmanın kendi kaynağına ait ayarlar.

     Her katman eklenen modun (Barlar, Dalga, Çember, Gradyan vb.) kendine
     has ayarlarını l.settings içinde benzersiz ve bağımsız olarak tutar. */
  /* Frekans aralığı ve tayf ölçümü (#878): bant okuyan görselleştirici
     katmanlarının "Tayf Ölçümü" sekmesi. Görselleştirici kartında vardı,
     katmanda yoktu; çizici katmanın kendi değerlerini zaten okuyor
     (layers.js: sahne ayarının üstüne derin birleştirme). */
  function spectrumKids(l, rerender) {
    const cfg = P().cfg();
    const def = (window.SV && window.SV.defaultConfig) ? window.SV.defaultConfig() : {};
    const defVis = Object.assign({}, def.visualizer || {}, cfg.visualizer || {});
    l.settings = l.settings || {};
    const vs = (l.settings.visualizer = l.settings.visualizer || {});
    /* null = "kalıba bırakılmış" (bar yerleşimi gibi): çizicinin kendi
       varsayılanı gösterilir. Eskiden null kaydırıcıya %0 olarak düşüyor ve
       sıfırlama rozeti boşuna görünüyordu. */
    const getV = (k, fallback) => vs[k] != null ? vs[k] : (defVis[k] != null ? defVis[k] : fallback);
    const setV = (k, val) => { vs[k] = val; };
    const defSp = defVis.spectrum || {};
    const getS = (k, fallback) => {
      const sp = vs.spectrum || {};
      return sp[k] != null ? sp[k] : (defSp[k] != null ? defSp[k] : fallback);
    };
    const setS = (k, val) => { vs.spectrum = Object.assign({}, vs.spectrum, { [k]: val }); };
    const out = [
      miniSlider('Min Frekans (Hz)', () => getV('minFreq', 20), (v) => setV('minFreq', v), { path: 'visualizer.minFreq', min: 20, max: 500, step: 5, def: 20, fmt: (v) => String(Math.round(v)) }),
      miniSlider('Max Frekans (Hz)', () => getV('maxFreq', 20000), (v) => setV('maxFreq', v), { path: 'visualizer.maxFreq', min: 2000, max: 20000, step: 100, def: 20000, fmt: (v) => String(Math.round(v)) }),
      miniSelect('Frekans Ölçeği', [['log', 'Logaritmik (müzikal)'], ['linear', 'Doğrusal'], ['mel', 'Mel (algısal)'], ['bark', 'Bark (kritik bant)']],
        () => getS('scale', 'log'), (v) => setS('scale', v)),
      miniSelect('Genlik Ölçeği', [['linear', 'Doğrusal'], ['db', 'Desibel (sessiz ayrıntıyı görünür kılar)']],
        () => getS('amplitude', 'linear'), (v) => setS('amplitude', v), rerender),
    ];
    if (getS('amplitude', 'linear') === 'db') {
      out.push(miniSlider('dB Tabanı', () => getS('floorDb', -60), (v) => setS('floorDb', v), { path: 'visualizer.spectrum.floorDb', min: -96, max: -24, step: 2, def: -60, fmt: (v) => String(Math.round(v)) }));
    }
    out.push(
      miniSlider('Atak (sn)', () => getS('attack', 0.02), (v) => setS('attack', v), { path: 'visualizer.spectrum.attack', min: 0, max: 0.2, step: 0.005, def: 0.02, fmt: (v) => (+v).toFixed(3) }),
      miniSlider('Bırakma (sn)', () => getS('release', 0.16), (v) => setS('release', v), { path: 'visualizer.spectrum.release', min: 0.01, max: 1.2, step: 0.01, def: 0.16 }),
      miniSlider('Komşu Yayılımı', () => getS('spread', 0), (v) => setS('spread', v), { path: 'visualizer.spectrum.spread', min: 0, max: 0.95, step: 0.01, percent: true, def: 0 }),
      miniSlider('Eğim (dB/oktav)', () => getS('tilt', 0), (v) => setS('tilt', v), { path: 'visualizer.spectrum.tilt', min: -6, max: 12, step: 0.5, def: 0, fmt: (v) => (+v).toFixed(1) }),
      miniSlider('Profil Yumuşatma', () => getS('smooth', 0.25), (v) => setS('smooth', v), { path: 'visualizer.spectrum.smooth', min: 0, max: 1, step: 0.01, percent: true, def: 0.25 }),
    );
    return out;
  }

  /* Logonun sese bağlı ayarları: masaüstünde hareketli logolarda görünür. */
  function logoAudioKids(l) {
    const lg = l.settings && l.settings.logo;
    if (!lg) return [];
    const animated = lg.kind === 'gif' || (window.SVGif && window.SVGif.isAnimatedLogo && window.SVGif.isAnimatedLogo(lg, lg.src));
    if (!animated) return [];
    const slider = (label, key, o) => miniSlider(label, () => lg[key] || 0, (v) => { lg[key] = v; }, Object.assign({ min: 0, max: 1, step: 0.01, percent: true, def: 0 }, o));
    return [
      miniSelect('Ses Bandı', [['bass', 'Bas'], ['mid', 'Orta'], ['treble', 'Tiz'], ['level', 'Seviye']],
        () => lg.audioBand || 'bass', (v) => { lg.audioBand = v; }, undefined, 'bass'),
      slider('Ses → Hız', 'audioSpeed', { path: 'logo.audioSpeed' }),
      slider('Ses → Parlaklık', 'audioBrightness', { path: 'logo.audioBrightness' }),
      slider('Ses → Saydamlık', 'audioOpacity', { path: 'logo.audioOpacity' }),
      slider('Ritim Parlaması', 'beatFlash', { path: 'logo.beatFlash' }),
      slider('Ses → Renk', 'audioHue', { path: 'logo.audioHue' }),
    ];
  }

  /* Görsel nesnelerin sese bağlı ayarları: her görselin kendi değerleri. */
  function spriteAudioKids(l) {
    const el = P().el;
    const items = (l.settings && l.settings.images && l.settings.images.items) || [];
    const D = window.SV.imageItem({});
    const out = [];
    items.forEach((it, idx) => {
      const slider = (label, key) => miniSlider(label, () => (it[key] != null ? it[key] : D[key]), (v) => { it[key] = v; }, { def: D[key], extend: true, min: 0, max: 2, step: 0.05 });
      if (items.length > 1) out.push(el('div', { class: 'lbl', text: it.name || (tr('Görsel') + ' ' + (idx + 1)) }));
      out.push(slider('Ses → Boyut', 'audioSize'), slider('Ses → Hız', 'audioSpeed'), slider('Ses → Saydamlık', 'audioOpacity'));
    });
    return out;
  }

  /* Medya katmanının sese bağlı ayarları: Sese Tepki sekmesinde durur, kaynak ayarlarında değil. */
  function mediaAudioKids(l, rerender) {
    const el = P().el;
    const m = l.settings && l.settings.media;
    if (!m) return [];
    const slider = (label, key, o) => {
      const r = window.SVSchema.rangeFor('media.' + key);
      return miniSlider(label, () => m[key] || 0, (v) => { m[key] = v; }, Object.assign({ min: r.min, max: r.max, def: 0, path: 'media.' + key, percent: true }, o));
    };
    const out = [
      slider('Bas → Yakınlaşma', 'audioZoom', { step: 0.01 }),
      slider('Bas → Saydamlık', 'audioOpacity', { step: 0.02 }),
      slider('Vuruşta Nabız', 'beatPulse', { step: 0.02 }),
    ];
    if ((m.source || 'webcam') !== 'file') return out;
    out.push(miniToggle('Sese Göre Hız', () => m.speedReact === true, (v) => { m.speedReact = v; }, rerender, { def: false }));
    if (m.speedReact === true) {
      const rate = (v) => (+v).toFixed(2) + '×';
      const rateSlider = (label, key, d, o) => miniSlider(label, () => (m[key] == null ? d : m[key]), (v) => { m[key] = v; }, Object.assign({ def: d }, o));
      out.push(miniSelect('Ses Bandı', [['bass', 'Bas'], ['mid', 'Orta'], ['treble', 'Tiz'], ['level', 'Genel']],
        () => m.speedBand || 'bass', (v) => { m.speedBand = v; }, null, 'bass'));
      out.push(rateSlider('En Düşük Hız', 'speedMin', 0.5, { min: 0.1, max: 4, step: 0.05, fmt: rate }));
      out.push(rateSlider('En Yüksek Hız', 'speedMax', 2, { min: 0.1, max: 4, step: 0.05, fmt: rate }));
      out.push(rateSlider('Hız Yumuşatma', 'speedSmooth', 0.15, { min: 0, max: 1, step: 0.01, fmt: (v) => (+v).toFixed(2) + ' ' + tr('sn') }));
      out.push(el('div', { class: 'studio-note dim-hint', text: 'Sessizken en düşük, bant en güçlüyken en yüksek hızda oynar. Vuruşa kilitli döngü açıkken sabit Hız kullanılır.' }));
    }
    return out;
  }

  /* ŞEKİL KATMANI DENETÇİSİ (#1177). Üstte şekil listesi (satır başına simge,
     ad, görünürlük), altında tek "Şekil Ekle" menüsü (temel şekiller ve hazır
     tasarımlar) ve seçili şeklin araçları (hizala, çoğalt, sıra, sil). Ayarlar
     katlanır gruplarda: Konum ve Boyut, Dolgu, Kenar, Gölge, Sese Tepki.
     Sayısal alanlar modülasyon matrisinin de hedefi olabilir
     (layers.N.settings.shape.items.K.alan). */
  const shapeSel = {};
  // Çoklu seçim (kimlik kümesi), yeniden çizimde odak ve uygulama içi pano (#1177)
  const shapeMulti = {};
  const shapeFocus = {};
  const shapeClip = { data: null };
  const SHAPE_TYPE_LABELS = [['rect', 'Dikdörtgen'], ['ellipse', 'Daire / Elips'], ['line', 'Çizgi'], ['arrow', 'Ok'], ['polygon', 'Çokgen'], ['star', 'Yıldız']];
  const SHAPE_ICONS = { rect: 'box', ellipse: 'ellipse', line: 'minus', arrow: 'arrow-right', polygon: 'cube', star: 'star', 'path': 'pencil' };
  /* Şekil türünün kendi küçük çizimi (genel simge setinde dikdörtgen ve çokgen yok;
     kutu/küp simgesi yanıltıcıydı). currentColor: tema rengini izler. */
  const SHAPE_SVG = {
    rect: '<rect x="2.5" y="4.5" width="11" height="7" rx="1.5"/>',
    ellipse: '<ellipse cx="8" cy="8" rx="5.5" ry="5.5"/>',
    line: '<path d="M2.5 8h11"/>',
    arrow: '<path d="M2.5 8h10M9.5 4.5 13 8l-3.5 3.5"/>',
    polygon: '<path d="M8 2.2 13 5.1v5.8L8 13.8 3 10.9V5.1z"/>',
    star: '<path d="m8 2 1.8 3.8 4.1.5-3 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1-3-2.9 4.1-.5z"/>',
    'path': '<path d="M3 12 7 4l3 5 3-3"/>',
  };
  function shapeIcon(type) {
    const span = P().el('span', { class: 'shape-ic', 'aria-hidden': 'true' });
    span.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + (SHAPE_SVG[type] || SHAPE_SVG.rect) + '</svg>';
    return span;
  }
  // Hazır tasarımlar: tek tıkla birden çok şekil (alt bant çubuğu + vurgu şeridi gibi)
  const SHAPE_DESIGNS = [
    { label: 'Alt Bant', icon: 'align-bottom', make: (SH) => [
      SH.makeShape('rect', { name: 'Alt Bant', x: 0.5, y: 0.84, w: 1.3, h: 0.13, radius: 0.3, fill: 'linear', gradAngle: 0, shadowBlur: 0.02 }),
      SH.makeShape('rect', { name: 'Vurgu', x: 0.5, y: 0.915, w: 1.3, h: 0.012, radius: 1, fill: 'solid', fillColor: 'theme:1' }),
    ] },
    { label: 'Çerçeve', icon: 'fullscreen', make: (SH) => [
      SH.makeShape('rect', { name: 'Çerçeve', x: 0.5, y: 0.5, w: 1.62, h: 0.9, radius: 0.06, fill: 'none', strokeWidth: 0.008, strokeColor: 'theme:0' }),
    ] },
    { label: 'Rozet', icon: 'star', make: (SH) => [
      SH.makeShape('ellipse', { name: 'Rozet', x: 0.86, y: 0.18, w: 0.22, h: 0.22, fill: 'radial', strokeWidth: 0.008, strokeColor: SH.CUSTOM.light, reacts: [{ effect: 'pulse', source: 'onsetTrig', amount: 0.6 }] }),
      SH.makeShape('star', { name: 'Yıldız', x: 0.86, y: 0.18, w: 0.12, h: 0.12, fill: 'solid', fillColor: SH.CUSTOM.light }),
    ] },
    { label: 'Ayraç', icon: 'minus', make: (SH) => [
      SH.makeShape('line', { name: 'Ayraç', x: 0.5, y: 0.5, w: 0.8, strokeWidth: 0.006, cap: 'round' }),
    ] },
    { label: 'İşaretçi Ok', icon: 'arrow-right', make: (SH) => [
      SH.makeShape('arrow', { name: 'Ok', x: 0.5, y: 0.5, w: 0.3, strokeWidth: 0.016, head: 'triangle', reacts: [{ effect: 'scale', source: 'bass', amount: 0.4 }] }),
    ] },
  ];
  function shapeKids(l, rerender) {
    const el = P().el;
    const SH = window.SVShapes;
    l.settings = l.settings || {};
    const bag = (l.settings.shape = l.settings.shape || { items: [] });
    if (!Array.isArray(bag.items)) bag.items = [];
    const out = [];
    if (!SH) return out;
    const items = bag.items;
    /* SEÇİM (#1177): birincil şekil (denetçide düzenlenen) ve seçili şekiller
       kümesi (kimlikle). Tıklama: tek şekil, şekil gruptaysa grubun hepsi;
       Ctrl/Cmd: ekle-çıkar; Shift: birincilden aralık. İşlemler (hizala, dağıt,
       çoğalt, sil, sıra, grup, kopyala) seçimin tamamına uygulanır. */
    items.forEach((s) => { if (s && (typeof s.id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(s.id))) s.id = SH.newId(); });
    let sel = Math.max(0, Math.min(items.length - 1, shapeSel[l.id] == null ? 0 : shapeSel[l.id]));
    const multi = shapeMulti[l.id] instanceof Set ? shapeMulti[l.id] : (shapeMulti[l.id] = new Set());
    for (const id of Array.from(multi)) if (!items.some((s) => s.id === id)) multi.delete(id);
    const groupOf = (s) => (s && typeof s.group === 'string' && s.group ? s.group : '');
    // Seçim boşaldıysa (ilk açılış, silme) birincil şekil; gruptaysa tıklamadaki gibi grubun hepsi
    if (items.length && !multi.has(items[sel].id)) {
      multi.clear();
      const g0 = groupOf(items[sel]);
      (g0 ? items.filter((x) => groupOf(x) === g0) : [items[sel]]).forEach((x) => multi.add(x.id));
    }
    const selIdx = () => items.map((s, i) => i).filter((i) => multi.has(items[i].id));
    const keepFocus = () => { shapeFocus[l.id] = true; };
    const commit = () => { P().push(true); rerender(); };
    // Liste işlemleri: yeniden çizimden sonra odak listeye döner (klavye kısayolları sürsün)
    const commitL = () => { keepFocus(); commit(); };
    const setPrimary = (id) => { const k = items.findIndex((s) => s.id === id); shapeSel[l.id] = k >= 0 ? k : Math.max(0, Math.min(items.length - 1, sel)); };
    const typeLabel = (t) => (SHAPE_TYPE_LABELS.find((x) => x[0] === t) || [0, 'Şekil'])[1];
    const nameOf = (s, i) => (s && s.name) || (tr(typeLabel(s && s.type)) + ' ' + (i + 1));
    const selectOnly = (ids, primaryId) => { multi.clear(); ids.forEach((id) => multi.add(id)); setPrimary(primaryId || ids[ids.length - 1]); };
    const add = (made) => {
      const room = SH.MAX_ITEMS - items.length;
      if (room <= 0) { if (P().toast) P().toast(tr('Bir katmanda en çok 64 şekil olabilir.'), 'warn'); return []; }
      const put = made.slice(0, room);
      put.forEach((m) => items.push(m));
      selectOnly(put.map((m) => m.id));
      commitL();
      return put;
    };
    const clickRow = (e, i) => {
      const s = items[i];
      if (e.ctrlKey || e.metaKey) {
        if (multi.has(s.id) && multi.size > 1) {
          multi.delete(s.id);
          if (items[sel] && items[sel].id === s.id) setPrimary(Array.from(multi).pop());
        } else { multi.add(s.id); setPrimary(s.id); }
      } else if (e.shiftKey && items[sel]) {
        const a = Math.min(sel, i);
        const b = Math.max(sel, i);
        for (let k = a; k <= b; k++) multi.add(items[k].id);
        setPrimary(s.id);
      } else {
        const g = groupOf(s);
        selectOnly(g ? items.filter((x) => groupOf(x) === g).map((x) => x.id) : [s.id], s.id);
      }
      keepFocus();
      rerender();
    };

    /* Kutular: konum genişliğe/yüksekliğe, boyut kısa kenara oranlı; önizlemenin
       en-boy oranıyla (eskiden 1000x1000 kare varsayılıyordu ve 16:9'da sola
       hizalanan şekil kenardan taşıyordu). Gölge kutuya katılmaz. */
    const aspect = () => {
      let a = 16 / 9;
      try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sv-ar')); if (v > 0.1 && v < 10) a = v; } catch { /* varsayılan */ }
      return a;
    };
    const boxOf = (idxs) => {
      const A = aspect();
      const W = 1000 * A;
      const H = 1000;
      const u = SH.unionBounds(idxs.map((i) => SH.bounds(Object.assign({}, SH.normalizeShape(items[i], i), { shadowBlur: 0, shadowX: 0, shadowY: 0 }), W, H)));
      return u ? { x: u.x / W, y: u.y / H, w: u.w / W, h: u.h / H } : null;
    };
    // Birimler: seçimdeki her grup bir birim, grupsuz her şekil ayrı birim (birlikte taşınır)
    const units = () => {
      const map = new Map();
      for (const i of selIdx()) {
        const key = groupOf(items[i]) || ('#' + items[i].id);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(i);
      }
      return Array.from(map.entries()).map(([id, idxs]) => Object.assign({ id, idxs }, boxOf(idxs)));
    };
    const shiftIdx = (idxs, dx, dy) => {
      for (const i of idxs) {
        const s = items[i];
        const n = SH.normalizeShape(s, i);
        if (dx) s.x = Math.round(Math.max(-1, Math.min(2, n.x + dx)) * 10000) / 10000;
        if (dy) s.y = Math.round(Math.max(-1, Math.min(2, n.y + dy)) * 10000) / 10000;
      }
    };
    const SAFE = 0.05;
    const alignSel = (mode) => {
      const us = units().filter((u) => u.w > 0 && u.h > 0);
      if (!us.length) return;
      if (us.length === 1) {
        // Tek birim (tek şekil ya da tek grup): güvenli alanın (%5) kenarlarına ve ortasına
        const b = us[0];
        const dx = mode === 'left' ? SAFE - b.x : mode === 'hcenter' ? 0.5 - (b.x + b.w / 2) : mode === 'right' ? 1 - SAFE - (b.x + b.w) : 0;
        const dy = mode === 'top' ? SAFE - b.y : mode === 'vcenter' ? 0.5 - (b.y + b.h / 2) : mode === 'bottom' ? 1 - SAFE - (b.y + b.h) : 0;
        shiftIdx(b.idxs, dx, dy);
      } else {
        const d = window.SVLayout.alignDeltas(us, mode);
        us.forEach((u) => { if (d[u.id]) shiftIdx(u.idxs, d[u.id].dx, d[u.id].dy); });
      }
      commitL();
    };
    const distributeSel = (axis) => {
      const us = units().filter((u) => u.w > 0 && u.h > 0);
      if (us.length < 3) return;
      const d = window.SVLayout.distributeDeltas(us, axis);
      us.forEach((u) => { if (d[u.id]) shiftIdx(u.idxs, d[u.id].dx, d[u.id].dy); });
      commitL();
    };
    // Kopyalar: yeni kimlik, kopyalanan grup kendi içinde yeni grup kimliğiyle kalır
    const cloneAll = (list, offset) => {
      const gmap = new Map();
      return list.map((src) => {
        const c = JSON.parse(JSON.stringify(src));
        c.id = SH.newId();
        if (groupOf(src)) { if (!gmap.has(src.group)) gmap.set(src.group, 'grp_' + SH.newId().replace(/^shp_/, '')); c.group = gmap.get(src.group); }
        if (offset) {
          const n0 = SH.normalizeShape(src);
          c.x = Math.round(Math.min(2, n0.x + offset) * 10000) / 10000;
          c.y = Math.round(Math.min(2, n0.y + offset) * 10000) / 10000;
        }
        return c;
      });
    };
    const duplicateSel = () => {
      const idxs = selIdx();
      if (!idxs.length) return;
      const room = SH.MAX_ITEMS - items.length;
      if (room < idxs.length) { if (P().toast) P().toast(tr('Bir katmanda en çok 64 şekil olabilir.'), 'warn'); return; }
      const copies = cloneAll(idxs.map((i) => items[i]), 0.03);
      items.splice(idxs[idxs.length - 1] + 1, 0, ...copies);
      selectOnly(copies.map((c) => c.id));
      commitL();
    };
    const deleteSel = () => {
      const idxs = selIdx();
      if (!idxs.length) return;
      const first = idxs[0];
      for (let k = idxs.length - 1; k >= 0; k--) items.splice(idxs[k], 1);
      multi.clear();
      shapeSel[l.id] = Math.max(0, Math.min(items.length - 1, first - 1));
      commitL();
    };
    // Sıra: seçilenler bir adım öne / arkaya (seçim bloğu dağılmaz)
    const orderSel = (dir) => {
      const primaryId = items[sel] && items[sel].id;
      if (dir > 0) { for (let i = items.length - 2; i >= 0; i--) if (multi.has(items[i].id) && !multi.has(items[i + 1].id)) { const t = items[i]; items[i] = items[i + 1]; items[i + 1] = t; } }
      else { for (let i = 1; i < items.length; i++) if (multi.has(items[i].id) && !multi.has(items[i - 1].id)) { const t = items[i]; items[i] = items[i - 1]; items[i - 1] = t; } }
      setPrimary(primaryId);
      commitL();
    };
    const canForward = () => items.some((s, i) => i < items.length - 1 && multi.has(s.id) && !multi.has(items[i + 1].id));
    const canBack = () => items.some((s, i) => i > 0 && multi.has(s.id) && !multi.has(items[i - 1].id));
    const groupSel = () => {
      const idxs = selIdx();
      if (idxs.length < 2) return;
      const g = 'grp_' + SH.newId().replace(/^shp_/, '');
      idxs.forEach((i) => { items[i].group = g; });
      commitL();
    };
    const ungroupSel = () => {
      selIdx().forEach((i) => { delete items[i].group; });
      commitL();
    };
    const grouped = () => selIdx().some((i) => groupOf(items[i]));
    const oneGroup = () => { const idxs = selIdx(); const g = idxs.length > 1 && groupOf(items[idxs[0]]); return !!g && idxs.every((i) => groupOf(items[i]) === g); };
    /* Pano (#1177): seçili şekiller JSON olarak; başka bir şekil katmanına, başka
       bir sahneye ya da başka bir kuruluma yapıştırılabilir. Pano okunamazsa
       uygulama içi son kopya kullanılır. */
    const CLIP_TYPE = 'sv-shapes';
    const copySel = async () => {
      const list = selIdx().map((i) => JSON.parse(JSON.stringify(items[i])));
      if (!list.length) return;
      const data = { type: CLIP_TYPE, version: 1, items: list };
      shapeClip.data = data;
      try { await navigator.clipboard.writeText(JSON.stringify(data)); } catch { /* uygulama içi kopya yeter */ }
      if (P().toast) P().toast(tr('Şekiller kopyalandı:') + ' ' + list.length, 'ok');
    };
    const pasteShapes = async () => {
      let data = null;
      try {
        const txt = await navigator.clipboard.readText();
        const j = txt && txt.trim().startsWith('{') ? JSON.parse(txt) : null;
        if (j && j.type === CLIP_TYPE && Array.isArray(j.items)) data = j;
      } catch { /* pano yok */ }
      if (!data) data = shapeClip.data;
      if (!data || !Array.isArray(data.items) || !data.items.length) { if (P().toast) P().toast(tr('Panoda şekil yok.'), 'warn'); return; }
      // Yalnız modelin alanları (normalizeShape): panodan gelen yabancı anahtar ayara girmez
      const clean = SH.normalizeShapes(data.items);
      // Aynı katmana yapıştırılırken üst üste binmesin
      const same = clean.some((c) => items.some((s) => s.id === c.id));
      const put = add(cloneAll(clean, same ? 0.03 : 0));
      if (put.length && P().toast) P().toast(tr('Şekiller yapıştırıldı:') + ' ' + put.length, 'ok');
    };
    // Tuşlar shared/hotkeys.js kaydında (kapsam 'shape'); Ayarlar, Kısayollar'dan değişebilir
    const HK = window.SVHotkeys || (typeof module !== 'undefined' && typeof require === 'function' ? require('../shared/hotkeys.js') : null);
    const hotkeyOv = () => { const c = P().cfg && P().cfg(); return c ? c.hotkeys : null; };
    const onListKey = (e) => {
      const k = e.key;
      const a = HK && !HK.capturing ? HK.match(e, hotkeyOv(), 'shape') : null;
      let done = true;
      if (a === 'shDelete') deleteSel();
      else if (a === 'shDuplicate') duplicateSel();
      else if (a === 'shCopy') copySel();
      else if (a === 'shPaste') pasteShapes();
      else if (a === 'shGroup') groupSel();
      else if (a === 'shUngroup') ungroupSel();
      else if (a === 'shSelectAll') { selectOnly(items.map((s) => s.id), items[sel] && items[sel].id); keepFocus(); rerender(); }
      else if (k.startsWith('Arrow') && items.length) {
        const st = e.shiftKey ? 0.02 : 0.005;
        const dx = k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0;
        const dy = k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0;
        shiftIdx(selIdx(), dx, dy);
        commitL();
      } else done = false;
      if (done) { e.preventDefault(); e.stopPropagation(); }
    };

    // ---- Şekil listesi ----
    const listBox = el('div', { class: 'shape-list', role: 'listbox', 'aria-label': tr('Şekiller'), 'aria-multiselectable': 'true', tabindex: '0',
      title: tr('Ctrl ya da Shift ile birden çok şekil seçin. Ok tuşları kaydırır; kopyala, yapıştır, çoğalt, grupla ve sil tuşları Ayarlar, Kısayollar bölümünde.') });
    listBox.addEventListener('keydown', onListKey);
    if (!items.length) {
      listBox.appendChild(el('div', { class: 'shape-empty' }, [
        el('div', { class: 'shape-empty-title', text: tr('Henüz şekil yok') }),
        el('div', { class: 'shape-empty-hint', text: tr('Aşağıdaki "Şekil Ekle" ile bir dikdörtgen, daire, ok ya da alt bant gibi hazır bir tasarım ekleyin.') }),
      ]));
    }
    // Ekranda en üstteki şekil listenin başında (katman listesiyle aynı kural)
    for (let i = items.length - 1; i >= 0; i--) {
      const s = items[i];
      const on = multi.has(s.id);
      const vis = s.visible !== false;
      const eye = el('button', { class: 'shape-eye' + (vis ? '' : ' off'), type: 'button', icon: vis ? 'eye' : 'eye-off',
        title: tr(vis ? 'Gizle' : 'Göster'), 'aria-label': tr(vis ? 'Gizle' : 'Göster'),
        onclick: (e) => { e.stopPropagation(); s.visible = !vis; commitL(); } });
      const row = el('div', { class: 'shape-row' + (on ? ' on' : '') + (i === sel ? ' primary' : '') + (vis ? '' : ' hidden-shape'), role: 'option', 'aria-selected': on ? 'true' : 'false',
        onclick: (e) => clickRow(e, i) }, [
        shapeIcon(s.type),
        el('span', { class: 'shape-nm', text: nameOf(s, i) }),
        // Tür yalnız ad elle verildiyse (varsayılan ad zaten türü söylüyor)
        s.name ? el('span', { class: 'shape-ty', text: tr(typeLabel(s.type)) }) : null,
        groupOf(s) ? el('span', { class: 'shape-grp', icon: 'group', title: tr('Grupta'), 'aria-label': tr('Grupta') }) : null,
        eye,
      ]);
      listBox.appendChild(row);
    }
    out.push(listBox);
    if (shapeFocus[l.id]) { shapeFocus[l.id] = false; requestAnimationFrame(() => { if (listBox.isConnected) listBox.focus({ preventScroll: true }); }); }

    // ---- Ekle menüsü ve seçimin araçları ----
    const addBtn = el('button', { class: 'btn small shape-add', type: 'button', icon: 'plus', text: tr('Şekil Ekle'),
      onclick: (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const menu = el('div', { class: 'sv-menu shape-menu' });
        menu.appendChild(el('div', { class: 'sv-mh', text: tr('Temel şekiller') }));
        SHAPE_TYPE_LABELS.forEach(([type, label]) => menu.appendChild(el('button', { type: 'button', onclick: () => { menu.remove(); add([SH.makeShape(type)]); } }, [shapeIcon(type), el('span', { text: tr(label) })])));
        menu.appendChild(el('div', { class: 'sv-mh', text: tr('Hazır tasarımlar') }));
        // Hazır tasarımın parçaları grup olarak gelir: birlikte seçilir, taşınır, hizalanır
        SHAPE_DESIGNS.forEach((d) => menu.appendChild(el('button', { type: 'button', icon: d.icon, text: tr(d.label), onclick: () => {
          menu.remove();
          const made = d.make(SH);
          if (made.length > 1) { const g = 'grp_' + SH.newId().replace(/^shp_/, ''); made.forEach((m) => { m.group = g; }); }
          add(made);
        } })));
        if (window.SVSceneShell && window.SVSceneShell.placeMenu) window.SVSceneShell.placeMenu(menu, r.left, r.bottom + 6);
      } });
    const pasteBtn = el('button', { class: 'btn small icon-only', type: 'button', icon: 'paste', title: tr('Yapıştır (Ctrl+V)'), 'aria-label': tr('Yapıştır'), onclick: () => pasteShapes() });
    const tools = el('div', { class: 'shape-tools' }, [addBtn, el('span', { class: 'shape-tools-gap' }), pasteBtn]);
    const ib = (icon, title, fn, off, cls) => el('button', { class: 'btn small icon-only' + (cls ? ' ' + cls : ''), type: 'button', icon, title: tr(title), 'aria-label': tr(title), disabled: off ? true : null, onclick: fn });
    out.push(tools);
    // Seçimin işlemleri: tam genişlikte eşit düğmeler (dar denetçide satır kırılıp tek düğme aşağı düşmesin)
    if (items.length) {
      const count = selIdx().length;
      out.push(el('div', { class: 'shape-actions', role: 'toolbar', 'aria-label': tr('Seçili şekiller') }, [
        ib('copy', 'Kopyala (Ctrl+C)', () => copySel()),
        ib('layers', 'Çoğalt (Ctrl+D)', () => duplicateSel()),
        oneGroup() || (grouped() && count < 2)
          ? ib('ungroup', 'Grubu çöz (Ctrl+Shift+G)', () => ungroupSel())
          : ib('group', 'Grupla (Ctrl+G)', () => groupSel(), count < 2),
        ib('arrow-up', 'Öne getir', () => orderSel(1), !canForward()),
        ib('arrow-down', 'Arkaya gönder', () => orderSel(-1), !canBack()),
        ib('trash', count > 1 ? 'Seçilenleri sil' : 'Sil', () => deleteSel(), false, 'danger'),
      ]));
    }
    if (!items.length) return out;

    // Hizalama ve dağıtma: tek birim güvenli alana, birden çok birim seçimin kutusuna
    const nUnits = units().length;
    out.push(el('div', { class: 'ctrl shape-align-row', 'data-anchor': 'Hizalama' }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: tr('Hizalama') }),
        el('span', { class: 'shape-align-hint', text: nUnits > 1 ? tr('Seçime göre') : tr('Güvenli alana göre') })]),
      el('div', { class: 'shape-align' }, [
        ['align-left', 'Sola hizala', () => alignSel('left')],
        ['align-hcenter', 'Yatayda ortala', () => alignSel('hcenter')],
        ['align-right', 'Sağa hizala', () => alignSel('right')],
        ['align-top', 'Üste hizala', () => alignSel('top')],
        ['align-vcenter', 'Dikeyde ortala', () => alignSel('vcenter')],
        ['align-bottom', 'Alta hizala', () => alignSel('bottom')],
        ['dist-h', 'Yatayda eşit dağıt (en az 3)', () => distributeSel('x'), nUnits < 3],
        ['dist-v', 'Dikeyde eşit dağıt (en az 3)', () => distributeSel('y'), nUnits < 3],
      ].map(([icon, title, fn, off]) => el('button', { class: 'btn small icon-only', type: 'button', icon, title: tr(title), 'aria-label': tr(title), disabled: off ? true : null, onclick: fn }))),
    ]));
    const selCount = selIdx().length;
    if (selCount > 1) {
      out.push(el('div', { class: 'studio-note shape-multi-note' }, [
        el('span', { text: tr('Seçili şekil:') + ' ' }), el('b', { text: String(selCount) }), el('span', { text: '. ' + tr('Ayarlar için listeden tek şekil seçin; araçlar seçimin hepsine uygulanır.') }),
      ]));
      return out;
    }

    const s = items[sel];
    const n = SH.normalizeShape(s, sel);
    // Okunan değer normalize edilmiş halden, yazılan ham kayda (eksik alan varsayılanda kalır)
    const g = (k) => n[k];
    const set = (k) => (v) => { s[k] = v; n[k] = v; };
    const lineLike = n.type === 'line' || n.type === 'arrow';

    // Ad ve tür
    const nameIn = el('input', { class: 'p-in', type: 'text', value: s.name || '', placeholder: nameOf(Object.assign({}, s, { name: '' }), sel), maxlength: '60', 'aria-label': tr('Şekil adı'),
      onchange: (e) => { s.name = String(e.target.value || '').trim().slice(0, 60); commit(); } });
    out.push(P().row(tr('Şekil adı'), nameIn));
    out.push(miniSelect('Tür', SHAPE_TYPE_LABELS, () => n.type, (v) => { s.type = v; if ((v === 'line' || v === 'arrow') && !(n.strokeWidth > 0)) s.strokeWidth = 0.012; }, rerender));

    if (foldStates['shape-pos-' + l.id] == null) foldStates['shape-pos-' + l.id] = true;
    out.push(foldable('Konum ve Boyut', () => {
      const k = [];
      k.push(miniToggle('Görünür', () => n.visible, (v) => { s.visible = v; }, rerender));
      k.push(miniSlider('Yatay Konum', () => g('x'), set('x'), { min: 0, max: 1, step: 0.005, percent: true, def: 0.5 }));
      k.push(miniSlider('Dikey Konum', () => g('y'), set('y'), { min: 0, max: 1, step: 0.005, percent: true, def: 0.5 }));
      k.push(miniSlider(lineLike ? 'Uzunluk' : 'Genişlik', () => g('w'), set('w'), { min: 0, max: 2, step: 0.005, def: SH.PRESETS[n.type].w }));
      if (!lineLike) k.push(miniSlider('Yükseklik', () => g('h'), set('h'), { min: 0, max: 2, step: 0.005, def: SH.PRESETS[n.type].h }));
      k.push(miniSlider('Dönüş', () => g('rotation'), set('rotation'), { min: -180, max: 180, step: 1, fmt: (v) => Math.round(v) + '°', def: 0 }));
      if (n.type === 'rect') k.push(miniSlider('Köşe Yuvarlaklığı', () => g('radius'), (v) => { s.radius = v; n.radius = v; delete s.radii; }, { min: 0, max: 1, step: 0.01, percent: true, def: 0.2 }));
      if (n.type === 'polygon' || n.type === 'star') k.push(miniSlider(n.type === 'star' ? 'Kol Sayısı' : 'Kenar Sayısı', () => g('sides'), (v) => { s.sides = Math.round(v); }, { min: 3, max: 24, step: 1, fmt: (v) => String(Math.round(v)), def: n.type === 'star' ? 5 : 6 }));
      if (n.type === 'star') k.push(miniSlider('İç Yarıçap', () => g('inner'), set('inner'), { min: 0.05, max: 0.95, step: 0.01, percent: true, def: 0.45 }));
      if (n.type === 'arrow') {
        k.push(miniSelect('Ok Başı', [['triangle', 'Dolu Üçgen'], ['open', 'Açık'], ['none', 'Yok']], () => n.head, set('head'), rerender));
        k.push(miniSlider('Baş Boyu', () => g('headSize'), set('headSize'), { min: 1, max: 20, step: 0.5, fmt: (v) => (+v).toFixed(1) + '×', def: 4 }));
        k.push(miniToggle('İki Uçta', () => n.bothEnds, set('bothEnds')));
      }
      return k;
    }, 'shape-pos-' + l.id));

    // Renk: tema paletinden ya da özel
    const colorKids = (label, key, themeVal, def) => {
      const isTheme = /^theme:/.test(n[key]);
      const kids = [miniSegment(label, [['theme', 'Tema'], ['custom', 'Özel']], () => (isTheme ? 'theme' : 'custom'),
        (v) => { s[key] = v === 'theme' ? themeVal : (isTheme ? def : n[key]); }, rerender)];
      if (!isTheme) kids.push(miniColor(label + ' (Özel)', () => n[key], set(key)));
      return kids;
    };
    if (!lineLike) {
      out.push(foldable('Dolgu', () => {
        const k = [miniSelect('Dolgu', [['solid', 'Düz Renk'], ['linear', 'Doğrusal Degrade'], ['radial', 'Dairesel Degrade'], ['none', 'Yok']], () => n.fill, set('fill'), rerender)];
        if (n.fill !== 'none') k.push(...colorKids('Dolgu Rengi', 'fillColor', 'theme:0', SH.CUSTOM.light));
        if (n.fill === 'linear' || n.fill === 'radial') k.push(...colorKids('İkinci Renk', 'fillColor2', 'theme:1', SH.CUSTOM.accent));
        if (n.fill === 'linear') k.push(miniSlider('Degrade Açısı', () => g('gradAngle'), set('gradAngle'), { min: 0, max: 360, step: 1, fmt: (v) => Math.round(v) + '°', def: 90 }));
        k.push(miniSlider('Saydamlık', () => g('opacity'), set('opacity'), { min: 0, max: 1, step: 0.01, percent: true, def: 1 }));
        k.push(miniSelect('Karışım', [['normal', 'Normal'], ['add', 'Ekle'], ['screen', 'Perde'], ['multiply', 'Çarp'], ['overlay', 'Bindirme']], () => n.blend, set('blend')));
        return k;
      }, 'shape-fill-' + l.id));
    }
    const perMille = (v) => (+v * 1000).toFixed(0) + '‰';
    out.push(foldable(lineLike ? 'Çizgi' : 'Kenar', () => {
      const k = [miniSlider(lineLike ? 'Kalınlık' : 'Kenar Kalınlığı', () => g('strokeWidth'), set('strokeWidth'), { min: 0, max: 0.06, step: 0.001, fmt: perMille, def: lineLike ? 0.012 : 0 })];
      k.push(...colorKids(lineLike ? 'Renk' : 'Kenar Rengi', 'strokeColor', 'theme:0', SH.CUSTOM.light));
      k.push(miniSelect('Çizgi Deseni', [['solid', 'Düz'], ['dash', 'Kesik'], ['dot', 'Noktalı'], ['dashdot', 'Kesik-Nokta']], () => n.dash, set('dash')));
      k.push(miniSelect('Uç', [['butt', 'Düz'], ['round', 'Yuvarlak'], ['square', 'Kare']], () => n.cap, set('cap')));
      k.push(miniSelect('Birleşim', [['round', 'Yuvarlak'], ['miter', 'Sivri'], ['bevel', 'Kesik']], () => n.join, set('join')));
      if (lineLike) {
        k.push(miniSlider('Saydamlık', () => g('opacity'), set('opacity'), { min: 0, max: 1, step: 0.01, percent: true, def: 1 }));
        k.push(miniSelect('Karışım', [['normal', 'Normal'], ['add', 'Ekle'], ['screen', 'Perde'], ['multiply', 'Çarp'], ['overlay', 'Bindirme']], () => n.blend, set('blend')));
      }
      return k;
    }, 'shape-stroke-' + l.id));
    out.push(foldable('Gölge', () => [
      miniSlider('Gölge', () => g('shadowBlur'), set('shadowBlur'), { min: 0, max: 0.1, step: 0.002, fmt: perMille, def: 0 }),
      miniSlider('Gölge Yatay', () => g('shadowX'), set('shadowX'), { min: -0.05, max: 0.05, step: 0.001, fmt: perMille, def: 0 }),
      miniSlider('Gölge Dikey', () => g('shadowY'), set('shadowY'), { min: -0.05, max: 0.05, step: 0.001, fmt: perMille, def: 0.01 }),
      miniColor('Gölge Rengi', () => SH.resolveColor(n.shadowColor, []), set('shadowColor')),
      miniSlider('Gölge Saydamlığı', () => g('shadowOpacity'), set('shadowOpacity'), { min: 0, max: 1, step: 0.01, percent: true, def: 0.6 }),
      el('div', { class: 'studio-note dim-hint', text: tr('Gölge, bulanıklık sıfırdan büyükken çizilir.') }),
    ], 'shape-shadow-' + l.id));
    /* Sese tepki: şekil başına en çok 3 tepki. Kaynaklar modülasyon motorunun kare
       tablosundan (bantlar, spektrum, vuruş algılayıcısı, davul tetikleri). Eski tek
       alanlı kayıt ilk düzenlemede listeye çevrilir. */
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
    const reactsOf = () => {
      if (!Array.isArray(s.reacts)) { s.reacts = n.reacts.map((r) => Object.assign({}, r)); delete s.react; delete s.reactAmount; }
      return s.reacts;
    };
    out.push(foldable('Sese Tepki', () => {
      const k = [];
      const list = n.reacts;
      const room = list.length < SH.MAX_REACTS;
      const presets = el('div', { class: 'shape-react-presets' }, REACT_PRESETS.map(([label, r]) => el('button', {
        class: 'btn ghost small', type: 'button', text: tr(label), disabled: room ? null : true,
        title: room ? tr('Bu tepkiyi ekle') : tr('Bir şekilde en çok 3 tepki olabilir.'),
        onclick: () => { reactsOf().push(Object.assign({}, r)); commit(); },
      })));
      k.push(el('div', { class: 'shape-react-head', text: tr('Hazır tepkiler') }));
      k.push(presets);
      if (!list.length) k.push(el('div', { class: 'studio-note dim-hint', text: tr('Şekil şu an sese tepki vermiyor. Yukarıdan hazır bir tepki seçin ya da "Tepki Ekle" ile kendiniz kurun.') }));
      list.forEach((r, i) => {
        const card = el('div', { class: 'shape-react' }, [
          el('div', { class: 'shape-react-title' }, [
            el('span', { text: tr('Tepki') + ' ' + (i + 1) }),
            el('button', { class: 'btn ghost small icon-only danger', type: 'button', icon: 'trash', title: tr('Tepkiyi kaldır'), 'aria-label': tr('Tepkiyi kaldır'),
              onclick: () => { reactsOf().splice(i, 1); commit(); } }),
          ]),
        ]);
        const setR = (key) => (v) => { const rs = reactsOf(); if (rs[i]) rs[i][key] = v; };
        card.appendChild(miniSelect('Etki', REACT_EFFECTS, () => r.effect, setR('effect'), rerender));
        card.appendChild(miniSelect('Kaynak', REACT_SOURCES, () => r.source, setR('source'), rerender));
        card.appendChild(miniSlider('Miktar', () => r.amount, setR('amount'), { min: 0, max: 2, step: 0.05, fmt: (v) => (+v).toFixed(2), def: 0.5 }));
        card.appendChild(miniSlider(r.effect === 'pulse' ? 'Sönüm' : 'Yumuşatma', () => r.smooth, setR('smooth'), { min: 0, max: 0.95, step: 0.05, percent: true, def: 0.3 }));
        k.push(card);
      });
      k.push(el('button', { class: 'btn small shape-react-add', type: 'button', icon: 'plus', text: tr('Tepki Ekle'), disabled: room ? null : true,
        onclick: () => { reactsOf().push({ effect: 'scale', source: 'bass', amount: 0.5, smooth: 0.3 }); commit(); } }));
      k.push(el('div', { class: 'studio-note dim-hint', text: tr('Kaynaklar modülasyon motorunun ortak değerleridir: aynı vuruş algılayıcısı ve davul tetikleri. Daha ince ayar için Modülasyon matrisinde şeklin alanlarını hedef seçebilirsiniz.') }));
      return k;
    }, 'shape-react-' + l.id));
    return out;
  }

  function layerOwnSettings(l, rerender) {
    const el = P().el;
    const cfg = P().cfg();
    const def = (window.SV && window.SV.defaultConfig) ? window.SV.defaultConfig() : {};
    const out = [];

    if (l.kind === 'media') {
      l.settings = l.settings || {};
      const defMedia = def.media || { source: 'webcam', fit: 'cover', loop: true, mirror: false };
      const m = (l.settings.media = l.settings.media || (l.id === 'ly_media' && cfg.media ? Object.assign({}, cfg.media, { enabled: true }) : Object.assign({}, defMedia, { enabled: true })));
      out.push(miniSelect('Medya Kaynağı', [
        ['webcam', 'Web Kamerası'],
        ['file', 'Video Dosyası'],
        ['screen',
          'Ekran'],
      ],
        () => m.source || 'webcam', (v) => {
          /* Havuz anahtarı `cam|` + deviceId. Ekran kimliği oraya da yazılır;
             yoksa ekran, varsayılan kamerayla aynı oynatıcıyı paylaşır. */
          if (v === 'screen') m.deviceId = m.screenId || 'screen:';
          else if (m.source === 'screen' && (m.deviceId === m.screenId || m.deviceId === 'screen:')) m.deviceId = '';
          m.source = v;
        }, rerender));

      if ((m.source || 'webcam') === 'screen') {
        const opts = [['', (screenSources && screenSources.length) ? 'Ekran seçin' : 'Açık ekran yok']];
        (screenSources || []).forEach((s) => {
          opts.push([s.id, s.name || s.id]);
        });
        if (m.screenId && !opts.some((o) => o[0] === m.screenId)) opts.push([m.screenId, 'Kayıtlı ekran']);
        out.push(miniSelect('Ekran Kaynağı', opts, () => m.screenId || '', (v) => {
          m.screenId = v;
          m.deviceId = v || 'screen:';
          if (v) m.enabled = true;
        }, rerender, ''));
        if (screenFault) out.push(el('div', { class: 'studio-note media-fault', text: screenFault }));
        out.push(miniSelect('Yenileme Hızı', [['0', 'Varsayılan (30 fps)'], ['60', '60 fps'], ['15', '15 fps'], ['5', '5 fps']],
          () => String(m.screenFps || 0), (v) => { m.screenFps = Number(v) || 0; }, rerender, '0'));
        out.push(el('div', { class: 'row' }, [
          el('button', {
            class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Ekranları Yenile',
            onclick: async () => { await refreshScreenSources(); rerender(); },
          }),
        ]));
        out.push(el('div', {
          class: 'studio-note dim-hint',
          text: 'Seçilen ekran veya pencere bu katmana çizilir. Görüntü çıkışa, önizlemeye ve bağlı bir yayın sayfasına (OBS) gider. Düşük yenileme hızı yakalama yükünü azaltır. Wayland oturumunda bir X11 ekranı gerekir.',
        }));
        if (screenSources == null) {
          screenSources = [];
          refreshScreenSources().then(() => rerender());
        }
      } else if ((m.source || 'webcam') !== 'file') {
        const opts = [['', 'Varsayılan kamera']];
        (mediaCameras || []).forEach((c, i) => {
          if (c && c.id) opts.push([c.id, c.label || ('Kamera ' + (i + 1))]);
        });
        if (m.deviceId && !opts.some((o) => o[0] === m.deviceId)) opts.push([m.deviceId, 'Kayıtlı kamera']);
        out.push(miniSelect('Kamera', opts, () => m.deviceId || '', (v) => {
          m.deviceId = v;
          const cam = (mediaCameras || []).find((c) => c && c.id === v);
          m.deviceLabel = v ? ((cam && cam.label) || '') : '';
          m.enabled = true;
        }, rerender, ''));
        if (m.deviceId && !m.deviceLabel) {
          const known = (mediaCameras || []).find((c) => c && c.id === m.deviceId && c.label);
          if (known) {
            m.deviceLabel = known.label;
            P().push(true);
          }
        }
        const fault = window.SVMediaWarning ? window.SVMediaWarning(m.deviceId || '') : '';
        if (fault) out.push(el('div', { class: 'studio-note media-fault', text: fault }));
        out.push(el('div', { class: 'row' }, [
          el('button', {
            class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Kameraları Yenile',
            onclick: async () => { await refreshMediaCameras(); rerender(); },
          }),
        ]));
        out.push(el('div', {
          class: 'studio-note dim-hint',
          text: 'Bu katmanın kamerasıdır. İkinci bir medya katmanı başka bir kamerayı aynı anda açar. OBS yayın katmanı kamerayı tarayıcıdan açmaz; görüntü bu uygulamadan gider. Adlar, kameraya izin verilince dolar.',
        }));
        if (mediaCameras == null) {
          mediaCameras = [];
          refreshMediaCameras().then(() => rerender());
        }
      }
      // Kare gecikmesi (#420): canlı kaynakta (kamera, ekran) görüntü bu kadar geriden gelir
      if ((m.source || 'webcam') !== 'file') {
        // Üst sınır motorla aynı (media.js DELAY_MAX); varsayılan ayarda alan yok, 0 sayılıyor
        out.push(miniSlider('Kare Gecikmesi', () => (m.delay == null ? 0 : m.delay), (v) => { m.delay = v; },
          { min: 0, max: 2, def: 0, step: 0.05, fmt: (v) => (v > 0 ? (Math.round(v * 100) / 100).toFixed(2) + ' ' + tr('sn') : tr('kapalı')) }));
      }
      if ((m.source || 'webcam') === 'file') {
        // Seçili dosyanın adı ve küçük bir ön izlemesi
        const info = el('div', { class: 'row' }, [
          el('label', { class: 'lbl', text: 'Dosya' }),
          el('span', { class: 'dim-hint', text: m.file ? (m.fileName || 'seçildi') : 'seçilmedi' }),
        ]);
        out.push(el('div', { class: 'ctrl' }, [info]));
        if (m.file) {
          const prev = el('video', { class: 'layer-preview', muted: true, loop: true, autoplay: true, playsinline: true });
          prev.muted = true;
          /* Seçici "Tümü" süzgeciyle video olmayan dosyayı da kabul ediyor: çözülemezse satır
             bunu söylesin (eskiden hata yutuluyor, katman sessizce boş kalıyordu). */
          prev.addEventListener('error', () => {
            const hint = info.querySelector('.dim-hint');
            if (hint) { hint.textContent = (m.fileName || tr('seçildi')) + ' — ' + tr('bu dosya oynatılamıyor; desteklenen bir video seçin (MP4, WebM, MOV…)'); hint.style.color = 'var(--danger-text)'; }
            prev.hidden = true;
          });
          prev.src = m.file;
          prev.play().catch(() => { /* ön izleme oynatılamazsa satır yine de dursun */ });
          out.push(prev);
        }
        out.push(el('div', { class: 'row' }, [
          el('button', {
            class: 'btn small', type: 'button', icon: 'film', text: m.file ? 'Videoyu Değiştir' : 'Video Seç',
            onclick: async () => {
              if (window.api && window.api.pickVideo) {
                const stillTarget = window.SVTimelineTarget ? window.SVTimelineTarget.capture() : () => true;
                const r = await window.api.pickVideo();
                if (!r || !stillTarget()) return;
                m.file = r.url;
                m.fileName = r.name;
                m.libraryId = '';
                m.enabled = true;
                P().push(true);
                rerender();
              } else {
                pickVideoFile((url, name) => {
                  m.file = url;
                  m.fileName = name;
                  m.libraryId = '';
                  m.enabled = true;
                  P().push(true);
                  rerender();
                });
              }
            },
          }),
          m.file ? el('button', {
            class: 'btn ghost small danger', type: 'button', text: 'Kaldır',
            onclick: () => {
              m.file = '';
              m.fileName = '';
              m.libraryId = '';
              P().push(true);
              rerender();
            },
          }) : null,
        ].filter(Boolean)));
        if (window.api && window.api.imageSeqBuild && !(window.SV_PLATFORM && (window.SV_PLATFORM.isWeb || window.SV_PLATFORM.isAndroid))) {
          out.push(imageSeqRow((r) => { m.file = r.url; m.fileName = r.name; m.libraryId = r.id; m.enabled = true; P().push(true); rerender(); }));
        }
        if (window.SVMediaLibUi) {
          out.push(window.SVMediaLibUi.mount({
            selectedId: m.libraryId || '',
            onPick: (it) => {
              if (!it || !it.url) return;
              m.source = 'file';
              m.file = it.url;
              m.fileName = it.name || '';
              m.libraryId = it.id || '';
              m.enabled = true;
              P().push(true);
              rerender();
            },
            onRemove: (it) => {
              if (!window.SVMediaLibUi.forget(P().cfg(), it)) return;
              P().push(true);
              rerender();
            },
          }));
        }
        out.push(miniToggle('Döngüde Oynat', () => m.loop !== false, (v) => { m.loop = v; }));
        /* Videonun sesi (#1175): varsayılan kapalı. Ses yalnız bu panelden çalar (çıkış
           pencereleri sessiz) ve ilk çıkış penceresinin videosunu izler; görselleştiriciyi
           de sürer. Geri oynatırken susar. */
        out.push(miniToggle('Videonun Sesi', () => m.soundOn === true, (v) => { m.soundOn = v; }, rerender, { def: false }));
        if (m.soundOn === true) {
          out.push(miniSlider('Ses Düzeyi', () => (m.soundVolume == null ? 1 : m.soundVolume), (v) => { m.soundVolume = v; },
            { min: 0, max: 1, step: 0.01, percent: true, def: 1, path: 'media.soundVolume' }));
          out.push(el('div', { class: 'studio-note dim-hint', text: tr('Ses yalnız bu panelden, seçili çıkış aygıtında çalar; çıkış pencereleri sessiz kalır. Konumu ilk çıkış penceresindeki videoyu izler, yoksa önizlemeyi. Görselleştirici bu sese de tepki verir.') }));
        }
        /* VİDEO TAŞIMA (#905): hız, bölge, vuruşa kilitli döngü ve konum. Ayarlar katmanda
           kalıcı; konum kaydırıcısı anlık (çıkışlara ve önizlemeye gidiyor, kaydedilmiyor). */
        const sec = (v) => (Math.round(v * 10) / 10).toFixed(1) + ' ' + tr('sn');
        const tRange = (key) => window.SVSchema.rangeFor('media.' + key);
        const tSlider = (label, key, d, o) => {
          const r = tRange(key);
          return miniSlider(label, () => (m[key] == null ? d : m[key]), (v) => { m[key] = v; }, Object.assign({ min: r.min, max: r.max, def: d, path: 'media.' + key }, o));
        };
        out.push(tSlider('Hız', 'speed', 1, { step: 0.05, fmt: (v) => (+v).toFixed(2) + '×' }));
        out.push(tSlider('Giriş Noktası', 'inPoint', 0, { step: 0.1, fmt: sec }));
        out.push(tSlider('Çıkış Noktası', 'outPoint', 0, { step: 0.1, fmt: (v) => (v > 0 ? sec(v) : tr('sona kadar')) }));
        // Geri oynatma (#417): bölüm sondan başa; varsayılan kapalı
        out.push(miniToggle('Geri Oynat', () => m.reverse === true, (v) => { m.reverse = v; }));
        out.push(miniSelect('Vuruşa Kilitli Döngü', [['0', 'Kapalı'], ['1', '1 vuruş'], ['2', '2 vuruş'], ['4', '4 vuruş (1 ölçü)'], ['8', '8 vuruş (2 ölçü)'], ['16', '16 vuruş (4 ölçü)'], ['32', '32 vuruş (8 ölçü)']],
          () => String(m.loopBeats || 0), (v) => { m.loopBeats = Number(v) || 0; }, rerender, '0'));
        // Vuruşa uyan hız (#374): bölüm kesilmeden seçilen vuruşta bir tur döner
        if (Number(m.loopBeats) > 0) out.push(miniToggle('Hızı Vuruşa Uydur', () => m.loopFit === true, (v) => { m.loopFit = v; }, null, { def: false }), el('div', { class: 'studio-note dim-hint', text: 'Bölümün tamamı seçilen vuruş sayısında bir tur döner; Hız ayarının yerine geçer (0,1× ile 4× arası).' }));
        let scrubAt = 0;
        const scrub = miniSlider('Konum', () => scrubAt, (v) => {
          scrubAt = v;
          if (window.api && window.api.sendMediaScrub) window.api.sendMediaScrub({ layerId: l.id || '', frac: v });
          const st = window.SVPreview && window.SVPreview.stack && window.SVPreview.stack();
          if (st && st.scrubMedia) st.scrubMedia(l.id || '', v);
        }, { min: 0, max: 1, step: 0.001, percent: true });
        if (scrub && scrub.classList) scrub.classList.add('sv-media-scrub');
        out.push(scrub);
        out.push(el('div', { class: 'studio-note dim-hint', text: 'Vuruşa kilitli döngü, bölümü uygulamanın temposuna göre her N vuruşta baştan başlatır; konum kaydırıcısı videoyu canlıda sarar, kaydedilmez.' }));
      }
      out.push(miniSelect('Sığdırma', [['cover', 'Kapla'], ['contain', 'Sığdır'], ['stretch', 'Ger']],
        () => m.fit || 'cover', (v) => { m.fit = v; }));
      out.push(miniToggle('Aynala', () => !!m.mirror, (v) => { m.mirror = v; }));
      // Görüntü ve hareket ayarları: tek medya kartıyla birlikte katmanda kaldı (#905)
      const mediaRange = (key) => window.SVSchema.rangeFor('media.' + key);
      const mediaSlider = (label, key, d, o) => {
        const r = mediaRange(key);
        return miniSlider(label, () => (m[key] == null ? d : m[key]), (v) => { m[key] = v; }, Object.assign({ min: r.min, max: r.max, def: d, path: 'media.' + key }, o));
      };
      out.push(mediaSlider('Kaleydoskop Dilimi', 'kaleido', 0, { step: 1, fmt: (v) => (v < 3 ? tr('kapalı') : Math.round(v) + ' ' + tr('dilim')) }));
      out.push(mediaSlider('Renk Kayması', 'hue', 0, { step: 0.01, percent: true }));
      out.push(mediaSlider('Doygunluk', 'saturate', 1, { step: 0.05 }));
      out.push(mediaSlider('Ken Burns (Yavaş Yakınlaşma ve Kayma)', 'kenBurns', 0, { step: 0.02, percent: true }));
      out.push(mediaSlider('Ken Burns Döngüsü', 'kenBurnsPeriod', 20, { step: 1, fmt: (v) => Math.round(v) + ' ' + tr('sn') }));
      out.push(miniSelect('Renk Anahtarı', [['off', 'Kapalı'], ['chroma', 'Seçilen Renk'], ['luma', 'Parlaklık']],
        () => m.keyMode || 'off', (v) => { m.keyMode = v; }, rerender));
      if ((m.keyMode || 'off') === 'chroma') {
        out.push(miniColor('Anahtar Rengi', () => m.keyColor || '#00ff00', (v) => { m.keyColor = v; }, '#00ff00'));
      }
      if ((m.keyMode || 'off') === 'luma') {
        out.push(miniSelect('Saydam Kalan', [['dark', 'Karanlık'], ['bright', 'Aydınlık']],
          () => (m.keyInvert ? 'bright' : 'dark'), (v) => { m.keyInvert = v === 'bright'; }));
      }
      if ((m.keyMode || 'off') !== 'off') {
        out.push(miniSlider('Anahtar Eşiği', () => (m.keyAmount == null ? 0.3 : m.keyAmount), (v) => { m.keyAmount = v; },
          { min: 0, max: 1, step: 0.01, percent: true, def: 0.3 }));
        out.push(miniSlider('Anahtar Yumuşaklığı', () => (m.keySoft == null ? 0.08 : m.keySoft), (v) => { m.keySoft = v; },
          { min: 0, max: 1, step: 0.01, percent: true, def: 0.08 }));
        if (m.keyMode === 'chroma') {
          out.push(miniSlider('Renk Taşmasını Bastır', () => m.keySpill || 0, (v) => { m.keySpill = v; },
            { min: 0, max: 1, step: 0.01, percent: true, def: 0 }));
        }
        out.push(miniSlider('Anahtar Kenar Yumuşatma', () => m.keyFeather || 0, (v) => { m.keyFeather = v; },
          { min: 0, max: 12, step: 1, def: 0, fmt: (v) => (v < 1 ? tr('kapalı') : Math.round(v) + ' px') }));
        out.push(el('div', { class: 'studio-note dim-hint', text: 'Seçilen renge ya da parlaklığa uyan pikseller saydam olur; alttaki katman delikten görünür. Taşma bastırma, kenarda ve saçta kalan perde rengini kısar; kenar yumuşatma kesimi içe doğru yumuşatır.' }));
      }
      if (!m.enabled) {
        out.push(el('div', { class: 'studio-note dim-hint', text: 'Medya kapalı. Kaynak seçilince açılır.' }));
      }
      return out;
    }

    /* DIŞ KAYNAK KATMANLARI: Spout/Syphon girişi ve web sayfası
       (src/main/layer-sources.js). Ayarlar katmanın `settings.input` ve
       `settings.web` alanında; sınırlar shared/source-layers.js'te. Durum
       satırı yerinde güncellenir, panel her saniye yeniden çizilmez. */
    if (l.kind === 'input' || l.kind === 'web') {
      const SL = window.SVSourceLayers;
      l.settings = l.settings || {};
      const key = SL ? SL.sourceKey(l) : '';
      const status = el('div', { class: 'studio-note src-status', 'data-src-key': key, 'data-src-kind': l.kind, 'data-src-layer': l.id || '' });
      paintSourceStatus(status);
      watchSources();

      if (l.kind === 'input') {
        const s = (l.settings.input = Object.assign({}, SL ? SL.normalizeInput(l.settings.input) : l.settings.input || {}));
        const av = sourcesAvail;
        if (av && !av.input) {
          out.push(el('div', {
            class: 'studio-note media-fault',
            text: av.protocol ? 'Spout/Syphon bu kurulumda yüklenemedi; giriş katmanı çalışmaz.' : 'Spout ve Syphon yalnız Windows ve macOS\'ta var. Bu sistemde giriş katmanı çalışmaz.',
          }));
        }
        const proto = isMacPlatform() ? 'Syphon' : 'Spout';
        const list = sourceSenders || { others: [], mine: [] };
        const opts = [['', list.others.length ? 'Gönderici seçin' : 'Açık gönderici yok']];
        const id = (name, app) => (app ? app + '\u0001' : '') + name;
        list.others.forEach((x) => opts.push([id(x.name, x.app), x.app ? x.name + ' — ' + x.app : x.name]));
        const cur = s.sender ? id(s.sender, s.app) : '';
        if (cur && !opts.some((o) => o[0] === cur)) opts.push([cur, (s.app ? s.sender + ' — ' + s.app : s.sender) + ' ' + tr('(şu an yok)')]);
        out.push(miniSelect(proto + ' Göndericisi', opts, () => cur, (v) => {
          const pick = list.others.find((x) => id(x.name, x.app) === v);
          s.sender = pick ? pick.name : (v.indexOf('\u0001') >= 0 ? v.split('\u0001')[1] : v);
          s.app = pick ? pick.app : (v.indexOf('\u0001') >= 0 ? v.split('\u0001')[0] : '');
          if (!s.sender) s.app = '';
          l.settings.input = s;
        }, rerender));
        out.push(el('div', { class: 'row' }, [
          el('button', {
            class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Göndericileri Yenile',
            onclick: async () => { await refreshSenders(); rerender(); },
          }),
        ]));
        if (list.mine.length && list.mine.some((x) => x.name === s.sender)) {
          out.push(el('div', { class: 'studio-note media-fault', text: 'Bu, uygulamanın kendi Spout/Syphon çıkışı: görüntü kendi içine döner (geri besleme).' }));
        } else if (list.mine.length) {
          out.push(el('div', { class: 'studio-note dim-hint', text: 'Uygulamanın kendi çıkışı listede yok: kendi görüntüsünü giriş olarak almak geri besleme döngüsü kurar.' }));
        }
        out.push(status);
        out.push(miniSelect('Sığdırma', [['contain', 'Sığdır'], ['cover', 'Kapla'], ['stretch', 'Ger']],
          () => s.fit, (v) => { s.fit = v; l.settings.input = s; }, null, 'contain'));
        out.push(sourcePlacement(s, () => { l.settings.input = s; }, rerender, 'in-' + (l.id || '')));
        out.push(miniToggle('Aynala', () => s.mirror, (v) => { s.mirror = v; l.settings.input = s; }, null, { def: false }));
        out.push(miniToggle('Dikey Çevir', () => s.flip, (v) => { s.flip = v; l.settings.input = s; }, null, { def: false }));
        out.push(miniToggle('Saydamlığı Koru', () => s.alpha, (v) => { s.alpha = v; l.settings.input = s; }, null, {
          def: false, title: 'Göndericinin saydamlık kanalını kullan. Görüntü hiç görünmüyorsa kapalı bırakın.',
        }));
        out.push(miniToggle('Kesilince Son Kareyi Tut', () => s.hold, (v) => { s.hold = v; l.settings.input = s; }, null, { def: true }));
        out.push(el('div', {
          class: 'studio-note dim-hint',
          text: 'Aynı bilgisayarda çalışan bir uygulamanın görüntüsünü katman olarak gösterir (TouchDesigner, Resolume, OBS, kamera uygulamaları). Görüntü ekrana, panel önizlemesine, Spout/Syphon çıkışına ve OBS yayın sayfasına gider. Gönderici kapanırsa katman yeniden açılmasını bekler.',
        }));
        return out;
      }

      const w = (l.settings.web = Object.assign({}, SL ? SL.normalizeWeb(l.settings.web) : l.settings.web || {}));
      const save = () => { l.settings.web = w; };
      const verdict = el('div', { class: 'studio-note' });
      const showVerdict = (raw) => {
        const r = SL ? SL.checkUrl(raw) : { ok: true };
        verdict.className = 'studio-note' + (r.ok || !raw ? ' dim-hint' : ' media-fault');
        verdict.textContent = !raw ? tr('Bir web adresi yazın (https://…).')
          : r.ok ? (r.local ? tr('Yerel adres: bu katman yalnız bu kökene erişebilir.') : '')
            : tr(URL_REASONS[r.reason] || 'Adres geçersiz.');
        verdict.style.display = verdict.textContent ? '' : 'none';
      };
      const urlIn = el('input', {
        class: 'p-in', type: 'url', value: w.url, placeholder: 'https://', spellcheck: false, autocomplete: 'off',
        style: 'width:100%;box-sizing:border-box',
        oninput: (e) => showVerdict(e.target.value),
        onchange: (e) => {
          const r = SL ? SL.checkUrl(e.target.value) : { ok: true, url: e.target.value };
          w.url = r.ok ? r.url : String(e.target.value || '').trim();
          if (r.ok) e.target.value = r.url;
          save();
          P().push(true);
          rerender();
        },
      });
      showVerdict(w.url);
      out.push(el('div', { class: 'ctrl', 'data-anchor': 'Web Adresi' }, [
        el('div', { class: 'row' }, [el('label', { class: 'lbl', text: 'Web Adresi' })]),
        urlIn,
        verdict,
      ]));
      out.push(status);
      out.push(el('div', { class: 'row wrap' }, [
        el('button', {
          class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Yeniden Yükle',
          disabled: !w.url,
          onclick: () => { if (window.api && window.api.webLayerReload) window.api.webLayerReload(l.id); },
        }),
        el('button', {
          class: 'btn ghost small', type: 'button', icon: 'hand', text: 'Sayfayla Etkileşim',
          title: 'Sayfayı ayrı bir pencerede açar: oturum açın, çerez onayını verin, sayfada gezinin. Pencere kapanınca katman yenilenir.',
          disabled: !w.url,
          onclick: () => { if (window.api && window.api.webLayerInteract) window.api.webLayerInteract(l.id); },
        }),
      ]));
      const sizes = [['1280x720', '1280 × 720'], ['1920x1080', '1920 × 1080'], ['2560x1440', '2560 × 1440'], ['3840x2160', '3840 × 2160'], ['1080x1920', '1080 × 1920 (dikey)'], ['720x1280', '720 × 1280 (dikey)']];
      const sizeKey = w.width + 'x' + w.height;
      if (!sizes.some((o) => o[0] === sizeKey)) sizes.push([sizeKey, w.width + ' × ' + w.height]);
      out.push(miniSelect('Sayfa Boyutu', sizes, () => sizeKey, (v) => {
        const [a, b] = v.split('x').map(Number);
        w.width = a;
        w.height = b;
        save();
      }, rerender, '1920x1080'));
      out.push(miniSegment('Kare Hızı', [[15, '15'], [30, '30'], [60, '60']], () => w.fps, (v) => { w.fps = v; save(); }, rerender, 30));
      out.push(miniSelect('Yakınlaştırma', [[0.5, '%50'], [0.75, '%75'], [1, '%100'], [1.25, '%125'], [1.5, '%150'], [2, '%200']],
        () => w.zoom, (v) => { w.zoom = Number(v); save(); }, rerender, 1));
      out.push(miniSelect('Sığdırma', [['contain', 'Sığdır'], ['cover', 'Kapla'], ['stretch', 'Ger']],
        () => w.fit, (v) => { w.fit = v; save(); }, null, 'contain'));
      out.push(sourcePlacement(w, save, rerender, 'web-' + (l.id || '')));
      out.push(miniToggle('Saydam Arkaplan', () => w.transparent, (v) => { w.transparent = v; save(); }, null, {
        def: true, title: 'Sayfanın kendi arkaplanı yoksa altındaki katmanlar görünür (uyarı ve sohbet kutuları için).',
      }));
      out.push(miniToggle('Aynala', () => w.mirror, (v) => { w.mirror = v; save(); }, null, { def: false }));
      out.push(miniToggle('Sayfanın Sesini Çal', () => w.audio, (v) => { w.audio = v; save(); }, rerender, { def: false }));
      if (w.audio) {
        out.push(el('div', { class: 'studio-note dim-hint', text: 'Ses varsayılan çıkış aygıtından çalar. O aygıt yakalanıyorsa görselleştirici sayfanın sesine de tepki verir.' }));
      }
      out.push(miniSelect('Kendiliğinden Yenile', [[0, 'Kapalı'], [1, 'Her dakika'], [5, '5 dakikada bir'], [15, '15 dakikada bir'], [60, 'Saatte bir']],
        () => w.reloadMin, (v) => { w.reloadMin = Number(v); save(); }, null, 0));
      out.push(foldable('Özel CSS', () => {
        const area = el('textarea', {
          class: 'p-in code', rows: 5, spellcheck: false,
          placeholder: 'body { background: transparent !important; }',
          onchange: (e) => { w.css = String(e.target.value || '').slice(0, SL ? SL.LIMITS.css : 20000); save(); P().push(true); },
        });
        area.value = w.css || '';
        return [
          area,
          el('div', { class: 'studio-note dim-hint', text: 'Sayfaya eklenir; sayfa her yüklendiğinde yeniden uygulanır. Arkaplanı gizlemek ya da bir öğeyi saklamak için.' }),
        ];
      }, 'web-css-' + (l.id || '')));
      out.push(foldable('Güvenlik ve Veriler', () => [
        el('div', {
          class: 'studio-note dim-hint',
          text: 'Sayfa uygulamadan ayrı, korumalı bir oturumda açılır: uygulamaya, dosyalarınıza, kameraya ve mikrofona erişemez; indirme, açılır pencere ve bildirim engellenir. Bu bilgisayardaki ve yerel ağdaki adreslere yalnız o adresi kendiniz yazdıysanız ulaşır. Çerezler ve oturum açma bilgileri bütün web katmanlarında ortaktır.',
        }),
        el('div', { class: 'row' }, [
          el('button', {
            class: 'btn ghost small', type: 'button', icon: 'trash', text: 'Web Katmanı Verilerini Temizle',
            title: 'Bütün web katmanlarının çerezlerini, oturumlarını ve önbelleğini siler.',
            onclick: async () => {
              if (!(await P().confirm('Bütün web katmanlarının çerezleri, oturum açma bilgileri ve önbelleği silinecek; sayfalar yeniden yüklenecek.', { danger: true, okText: 'Temizle' }))) return;
              // Sonuç okunur: temizlik başarısızsa "temizlendi" denmez
              const ok = !!(window.api && window.api.webLayerClear && await window.api.webLayerClear().catch(() => false));
              if (ok) P().toast('Web katmanı verileri temizlendi.');
              else P().toast('Web katmanı verileri temizlenemedi. Uygulamayı yeniden başlatıp tekrar deneyin.', 'err');
            },
          }),
        ]),
      ], 'web-sec'));
      return out;
    }

    if (l.kind === 'logo') {
      l.settings = l.settings || {};
      const defLogo = def.logo || { scale: 0.22, pulse: 0.3, opacity: 1, glow: 0, x: 0.5, y: 0.5 };
      const baseLogo = (cfg.logo && (cfg.logo.src || cfg.logo.x !== undefined || cfg.logo.y !== undefined)) ? cfg.logo : defLogo;
      const lg = (l.settings.logo = l.settings.logo || Object.assign({ enabled: true, src: (cfg.logo && cfg.logo.src) || '' }, baseLogo, { enabled: true }));
      if (cfg.logo && cfg.logo.src && !lg.src) lg.src = cfg.logo.src;
      if (lg.x === undefined) lg.x = (cfg.logo && cfg.logo.x !== undefined) ? cfg.logo.x : 0.5;
      if (lg.y === undefined) lg.y = (cfg.logo && cfg.logo.y !== undefined) ? cfg.logo.y : 0.5;
      if (lg.scale === undefined) lg.scale = (cfg.logo && cfg.logo.scale !== undefined) ? cfg.logo.scale : 0.22;
      const getL = (k, fallback) => lg[k] != null ? lg[k] : (defLogo[k] != null ? defLogo[k] : fallback);
      const setL = (k, val) => {
        lg[k] = val;
      };

      const logoWin = nowPlayingPlatform();
      if (!logoWin) lg.source = 'manual';
      if (logoWin) {
        out.push(miniSelect('Resim Kaynağı', [
          ['auto', 'Otomatik (Şarkı resmi varsa göster, yoksa özel)'],
          ['manual', 'Özel Resim (Yalnızca seçilen dosya)'],
          ['track', 'Sadece Çalan Şarkı Resmi'],
        ], () => lg.source || 'auto', (v) => {
          lg.source = v;
          P().push(true);
          rerender();
        }, undefined, 'auto'));
      }

      const mode = logoWin ? (lg.source || 'auto') : 'manual';
      if (mode === 'track') {
        const live = (window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has) ? window.SVNowLive.state : null;
        out.push(el('div', {
          class: 'studio-note dim-hint',
          text: 'Yalnızca çalan şarkının albüm kapağı/resmi gösterilir. Şarkı sözü / çalan parça sistemi aktifken şarkı çalınca otomatik devreye girer.',
        }));
        if (live && live.artwork) {
          out.push(el('img', { class: 'layer-preview', src: live.artwork, alt: 'Çalan Şarkı Kapağı' }));
        }
      } else {
        const info = el('div', { class: 'row' }, [
          el('label', { class: 'lbl', text: 'Özel Logo Görseli' }),
          el('span', { class: 'dim-hint', text: lg.src ? 'seçildi' : 'seçilmedi' }),
        ]);
        out.push(el('div', { class: 'ctrl' }, [info]));
        const previewSrc = lg.src || (lg.libraryId && window.SVGif && window.SVGif.libraryUrl(lg.libraryId));
        if (previewSrc) out.push(el('img', { class: 'layer-preview', src: previewSrc, alt: '' }));
        out.push(el('div', { class: 'row' }, [
          el('button', {
            class: 'btn small', type: 'button', icon: 'image', text: lg.src ? 'Logoyu Değiştir' : 'Logo Seç',
            onclick: () => {
              pickImage((dataUrl, fileName) => {
                lg.src = dataUrl;
                lg.libraryId = '';
                lg.kind = (fileName && /\.gif$/i.test(fileName)) || /^data:image\/gif/i.test(dataUrl) ? 'gif' : 'image';
                lg.enabled = true;
                P().push(true);
                rerender();
              });
            },
          }),
          lg.src || lg.libraryId ? el('button', {
            class: 'btn ghost small danger', type: 'button', text: 'Kaldır',
            onclick: () => {
              lg.src = '';
              lg.libraryId = '';
              lg.kind = '';
              P().push(true);
              rerender();
            },
          }) : null,
        ].filter(Boolean)));
        if (mode === 'auto') {
          out.push(el('div', {
            class: 'studio-note dim-hint',
            text: 'Otomatik mod: Çalan şarkının kapağı varsa gösterilir; parça çalmıyorsa veya kapağı yoksa bu özel resim gösterilir.',
          }));
        }
      }
      out.push(miniSlider('Yatay Konum (X)', () => getL('x', 0.5), (v) => setL('x', v), { path: 'logo.x', min: 0, max: 1, step: 0.01, percent: true, def: 0.5}));
      out.push(miniSlider('Dikey Konum (Y)', () => getL('y', 0.5), (v) => setL('y', v), { path: 'logo.y', min: 0, max: 1, step: 0.01, percent: true, def: 0.5}));
      out.push(el('div', { class: 'row', style: 'margin-bottom: 6px;' }, [
        el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'target', text: 'Otomatik Ortala (50%)',
          onclick: () => {
            lg.x = 0.5;
            lg.y = 0.5;
            P().push(true);
            rerender();
          },
        }),
      ]));
      out.push(miniSlider('Boyut', () => getL('scale', 0.22), (v) => setL('scale', v), { path: 'logo.scale', min: 0.05, max: 0.9, step: 0.01, percent: true, def: 0.22}));
      out.push(miniSlider('Nabız', () => getL('pulse', 0.3), (v) => setL('pulse', v), { path: 'logo.pulse', min: 0, max: 1, step: 0.01, percent: true, def: 0.3}));
      out.push(miniSlider('Parlama (Glow)', () => getL('glow', 0), (v) => setL('glow', v), { path: 'logo.glow', min: 0, max: 1, step: 0.02, percent: true, def: defLogo.glow != null ? defLogo.glow : 0}));
      out.push(miniSlider('Köşe / Oval', () => getL('cornerRadius', 0), (v) => setL('cornerRadius', v), { path: 'logo.cornerRadius', min: 0, max: 0.5, step: 0.01, percent: true, def: 0}));
      out.push(miniSlider('Saydamlık', () => getL('opacity', 1), (v) => setL('opacity', v), { path: 'logo.opacity', min: 0, max: 1, step: 0.02, percent: true, def: 1}));
      const gifOn = (lg.kind === 'gif') || (window.SVGif && window.SVGif.isAnimatedLogo && window.SVGif.isAnimatedLogo(lg, lg.src));
      if (gifOn) {
        out.push(miniSlider('Oynatma Hızı', () => getL('speed', 1), (v) => setL('speed', v), { path: 'logo.speed', min: 0.1, max: 3, step: 0.01, def: 1}));
        out.push(miniSelect('Döngü', [['loop', 'Tekrar'], ['pingpong', 'Gidiş-Dönüş'], ['once', 'Bir Kez']],
          () => lg.loop || 'loop', (v) => { lg.loop = v; }, undefined, 'loop'));
        out.push(miniToggle('Ters Oynat', () => !!lg.reverse, (v) => { lg.reverse = v; }));
        out.push(miniToggle('Kenar Yumuşatma', () => lg.smooth !== false, (v) => { lg.smooth = v; }));
        out.push(miniSlider('Parlaklık', () => getL('brightness', 1), (v) => setL('brightness', v), { path: 'logo.brightness', min: 0.2, max: 2, step: 0.01, def: 1}));
        out.push(miniSlider('Renk Kayması', () => getL('hue', 0), (v) => setL('hue', v), { path: 'logo.hue', min: 0, max: 1, step: 0.01, percent: true, def: 0}));
        out.push(miniSlider('Doygunluk', () => getL('saturate', 1), (v) => setL('saturate', v), { path: 'logo.saturate', min: 0, max: 2, step: 0.01, def: 1}));
        out.push(miniSelect('Karışım', [['normal', 'Normal'], ['screen', 'Ekran\u200B'], ['add', 'Ekle']],
          () => lg.blend || 'normal', (v) => { lg.blend = v; }, undefined, 'normal'));
      }
      if ((lg.source || 'auto') !== 'track' && window.SVLogoLibUi) {
        out.push(window.SVLogoLibUi.mount({
          selectedId: lg.libraryId || '',
          onPick: (it) => {
            const wasGif = (lg.kind === 'gif');
            lg.libraryId = it.id;
            lg.src = '';
            lg.kind = it.kind || '';
            lg.enabled = true;
            if (window.SVLogoRuntime && window.SVLogoRuntime.warm) window.SVLogoRuntime.warm(it.id);
            P().push(true);
            rerender();
          },
          onRemove: (it) => {
            if (lg.libraryId !== it.id) return;
            lg.libraryId = '';
            if (!lg.src) lg.kind = '';
            P().push(true);
            rerender();
          },
        }));
      }
      // Logo değişimi (#535): kitaplıktan seçilen görseller kurala göre sırayla
      if (window.SVLogoSwapPanel) out.push(...window.SVLogoSwapPanel.controls(lg, rerender));
      return out;
    }

    if (l.kind === 'sprites') {
      l.settings = l.settings || {};
      const imgs = (l.settings.images = l.settings.images || {
        enabled: true,
        items: (l.id && l.id.startsWith('ly_spr') && cfg.images && Array.isArray(cfg.images.items) && cfg.images.items.length)
          ? JSON.parse(JSON.stringify(cfg.images.items))
          : [],
      });
      if (!Array.isArray(imgs.items)) imgs.items = [];
      const items = imgs.items;

      const imgList = el('div', { class: 'ctrl' });
      if (!items.length) {
        imgList.appendChild(el('div', { class: 'studio-note dim-hint', text: 'Henüz görsel nesne eklenmedi. Aşağıdaki düğmeyle bir görsel seçin.' }));
      }
      items.forEach((it, idx) => {
        const thumb = it.src ? el('img', { class: 'layer-preview', src: it.src, style: 'max-height: 48px; width: auto;' }) : null;
        const nameInput = el('input', {
          class: 'p-in', type: 'text', value: it.name || ('Görsel ' + (idx + 1)),
          onchange: (e) => { it.name = e.target.value.trim() || 'Görsel'; P().push(true); },
        });
        const repBtn = el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'image', text: 'Değiştir',
          onclick: () => {
            pickImage((dataUrl) => {
              it.src = dataUrl;
              P().push(true);
              rerender();
            });
          },
        });
        const delBtn = el('button', {
          class: 'btn ghost tiny danger', type: 'button', icon: 'trash', text: 'Sil',
          onclick: () => {
            imgs.items.splice(idx, 1);
            P().push(true);
            rerender();
          },
        });
        imgList.appendChild(el('div', { class: 'img-head', style: 'margin-bottom: 6px;' }, [
          thumb,
          el('div', { class: 'img-headmain' }, [nameInput, el('div', { class: 'up-actions' }, [repBtn, delBtn])]),
        ]));
        imgList.appendChild(spriteItemBody(it));
      });
      out.push(imgList);

      out.push(el('button', {
        class: 'btn small', type: 'button', icon: 'plus', text: 'Görsel Ekle',
        onclick: () => {
          pickImage((dataUrl, fileName) => {
            imgs.items.push(window.SV.imageItem({ src: dataUrl, name: fileName || ('Görsel ' + (imgs.items.length + 1)) }));
            imgs.enabled = true;
            P().push(true);
            rerender();
          });
        },
      }));
      return out;
    }

    if (l.kind === 'visualizer' && l.type === 'shape') {
      out.push.apply(out, shapeKids(l, rerender));
      return out;
    }
    if (l.kind === 'visualizer' && l.type === 'text') {
      l.settings = l.settings || {};
      const defText = def.text || {
        source: 'static', content: '', size: 0.08, align: 'center', nowSource: 'system',
      };
      const txt = (l.settings.text = l.settings.text || (l.id === 'ly_text' && cfg.text
        ? Object.assign({}, defText, JSON.parse(JSON.stringify(cfg.text)), { enabled: true })
        : Object.assign({}, defText, { enabled: true })));
      txt.enabled = true;
      const src = txt.source || 'static';

      out.push(miniSelect('Metin Kaynağı', [['static', 'Sabit Metin'], ['now', 'Çalan Parça'], ['lyrics', 'Şarkı Sözü (LRC / SRT)']],
        () => src, (v) => {
          /* Katmanı söze çevirmek, hazır "Şarkı Sözü" katmanıyla aynı sonucu versin:
             Windows'ta çalan parçayı izle açık başlar, denetçi de Söz Kütüphanesi
             sekmesine geçer (eskiden sekme şeridin sonunda kalıyor, fark edilmiyordu). */
          if (v === 'lyrics' && src !== 'lyrics' && nowPlayingPlatform()) {
            if (!txt.lyricsSource && txt.lyricsFollow !== true) txt.lyricsFollow = true;
            if (window.SVLyricsLibUi && window.SVLyricsLibUi.library) pendingTab = 'lyricslib';
          }
          txt.source = v;
        }, rerender));

      if (src === 'static') {
        const area = el('textarea', {
          class: 'p-in txt-area', rows: 2, value: txt.content || '',
          oninput: (e) => {
            txt.content = e.target.value;
            delete txt.placeholder;
            P().push(false);
          },
        });
        out.push(el('div', { class: 'ctrl' }, [el('label', { class: 'lbl', text: 'Yazı Metni' }), area]));
        out.push(miniToggle('Kayan Yazı', () => !!txt.marquee, (v) => { txt.marquee = v; }, rerender, { def: false }));
        // Yol üstünde yazı (#415): varsayılan düz; kayan yazı açıkken uygulanmaz
        if (!txt.marquee) {
          out.push(miniSelect('Yazı Yolu', [['', 'Düz Satır'], ['arc', 'Yay'], ['circle', 'Çember'], ['wave', 'Dalga'], ['curve', 'Formül Eğrisi']],
            () => txt.textPath || '', (v) => { txt.textPath = v; }, rerender, ''));
          if (txt.textPath === 'arc' || txt.textPath === 'wave') {
            out.push(miniSlider(txt.textPath === 'arc' ? 'Yay Açıklığı' : 'Dalga Yüksekliği', () => (txt.pathBend == null ? 0.5 : txt.pathBend), (v) => { txt.pathBend = v; }, { min: 0.05, max: 1, step: 0.01, def: 0.5, percent: true }));
          }
          if (txt.textPath === 'curve') {
            out.push(miniSelect('Eğri', window.SVFormulas.catalog().filter((f) => f.family === 'curve2d').map((f) => [f.key, f.label]), () => txt.pathCurve || 'lemniscate', (v) => { txt.pathCurve = v; }, null, 'lemniscate'));
            out.push(miniSlider('Eğri Boyutu', () => (txt.pathSize == null ? 0.75 : txt.pathSize), (v) => { txt.pathSize = v; }, { min: 0.1, max: 2, step: 0.01, def: 0.75, percent: true }));
          }
          if (txt.textPath === 'circle' || txt.textPath === 'wave' || txt.textPath === 'curve') {
            out.push(miniSlider('Yolda Dönüş', () => (txt.pathSpeed == null ? 0 : txt.pathSpeed), (v) => { txt.pathSpeed = v; }, { min: -2, max: 2, step: 0.05, def: 0 }));
          }
        }
        if (txt.marquee) {
          out.push(miniSlider('Kayma Hızı', () => txt.marqueeSpeed || 0.12, (v) => { txt.marqueeSpeed = v; }, { min: 0.02, max: 0.6, step: 0.01, def: 0.12 }));
        }
      } else if (src === 'now') {
        const isWin = nowPlayingPlatform();
        if (!isWin && (txt.nowSource || 'system') === 'system') txt.nowSource = 'manual';
        const isAuto = isWin && (txt.nowSource || 'system') === 'system';

        out.push(miniSelect('Gösterilen Alan', [
          ['title', 'Parça Adı'],
          ['artist', 'Sanatçı Adı'],
          ['both', 'Parça ve Sanatçı'],
        ], () => txt.field || 'both', (v) => { txt.field = v; }, rerender));

        if (isWin && isAuto && window.api && window.api.nowPlayingSubscribe) {
          window.api.nowPlayingSubscribe(true);
        }
        if (isWin) out.push(miniToggle('Sistemden Otomatik Doldur', () => isAuto, (v) => {
          txt.nowSource = v ? 'system' : 'manual';
          if (v && window.api && window.api.nowPlayingSubscribe) {
            window.api.nowPlayingSubscribe(true);
          }
        }, rerender));

          if (isWin) out.push(miniToggle('Şarkı Resmini Göster', () => txt.showArtwork !== false, (v) => {
            txt.showArtwork = v;
            P().push(true);
          }, rerender));

          if (isAuto) {
            const live = (window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has)
              ? window.SVNowLive.state : null;
            const statusText = live
              ? ([live.title, live.artist].filter(Boolean).join(' — ') || tr('(adsız)'))
              : tr('Şu anda sistemde çalan parça yok (yedek kullanılır)');
            const statusClass = live ? 'txt-info np-status ok' : 'txt-info np-status';
            out.push(P().row('Canlı Medya', el('span', { class: statusClass, icon: live ? (live.playing ? 'play' : 'pause') : '', text: statusText, 'data-user-text': '' })));

            out.push(el('div', { class: 'row' }, [
              el('button', {
                class: 'btn small ghost',
                type: 'button',
                icon: 'import', text: 'Çalan Şarkıyı Alanlara Doldur',
                title: 'Çalan parçanın adını ve sanatçısını aşağıdaki yedek kutularına aktarır.',
                onclick: () => {
                  const cur = (window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has)
                    ? window.SVNowLive.state : null;
                  if (!cur || (!cur.title && !cur.artist)) {
                    P().toast('Sistemde çalan aktif parça bulunamadı.');
                    return;
                  }
                  txt.nowPlaying = txt.nowPlaying || {};
                  if (cur.title) txt.nowPlaying.title = cur.title;
                  if (cur.artist) txt.nowPlaying.artist = cur.artist;
                  if (cur.artwork) txt.nowPlaying.artwork = cur.artwork;
                  P().push(true);
                  rerender();
                  P().toast('Çalan parça bilgileri yedek alanlara aktarıldı.');
                },
              }),
            ]));

            out.push(el('div', {
              class: 'studio-note dim-hint',
              text: 'Sistem medya oturumundan (Spotify, YouTube vb.) çalan parça otomatik okunur. Çalmadığında aşağıdaki yedek bilgiler gösterilir.',
            }));
          } else {
            const cur = (window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has)
              ? window.SVNowLive.state : null;
            if (cur && (cur.title || cur.artist)) {
              out.push(el('div', { class: 'row' }, [
                el('button', {
                  class: 'btn small ghost',
                  type: 'button',
                  icon: 'import', text: 'Çalan Şarkıyı Doldur (' + ([cur.title, cur.artist].filter(Boolean).join(' — ')) + ')',
                  onclick: () => {
                    txt.nowPlaying = txt.nowPlaying || {};
                    if (cur.title) txt.nowPlaying.title = cur.title;
                    if (cur.artist) txt.nowPlaying.artist = cur.artist;
                    if (cur.artwork) txt.nowPlaying.artwork = cur.artwork;
                    P().push(true);
                    rerender();
                    P().toast('Şarkı bilgileri alanlara yazıldı.');
                  },
                }),
              ]));
            }
          }

        const titleLabel = isAuto ? 'Yedek Parça Adı' : 'Parça Adı';
        const artistLabel = isAuto ? 'Yedek Sanatçı' : 'Sanatçı';
        const titleVal = txt.field === 'title' ? (txt.content || '') : ((txt.nowPlaying && txt.nowPlaying.title) || (txt.content || ''));
        const artistVal = txt.field === 'artist' ? (txt.content || '') : ((txt.nowPlaying && txt.nowPlaying.artist) || '');

        if (txt.field === 'title') {
          out.push(P().row(titleLabel, el('input', {
            class: 'p-in', type: 'text', value: titleVal,
            placeholder: isAuto ? 'Sistemde şarkı yokken gösterilecek başlık' : 'Örn: Şarkı Adı',
            oninput: (e) => {
              txt.content = e.target.value;
            delete txt.placeholder;
              txt.nowPlaying = txt.nowPlaying || {};
              txt.nowPlaying.title = e.target.value;
              P().push(false);
            },
          })));
        } else if (txt.field === 'artist') {
          out.push(P().row(artistLabel, el('input', {
            class: 'p-in', type: 'text', value: artistVal,
            placeholder: isAuto ? 'Sistemde şarkı yokken gösterilecek sanatçı' : 'Örn: Sanatçı Adı',
            oninput: (e) => {
              txt.content = e.target.value;
            delete txt.placeholder;
              txt.nowPlaying = txt.nowPlaying || {};
              txt.nowPlaying.artist = e.target.value;
              P().push(false);
            },
          })));
        } else {
          out.push(P().row(titleLabel, el('input', {
            class: 'p-in', type: 'text', value: titleVal,
            placeholder: isAuto ? 'Sistemde şarkı yokken gösterilecek başlık' : 'Örn: Şarkı Adı',
            oninput: (e) => {
              txt.nowPlaying = txt.nowPlaying || {};
              txt.nowPlaying.title = e.target.value;
              P().push(false);
            },
          })));
          out.push(P().row(artistLabel, el('input', {
            class: 'p-in', type: 'text', value: artistVal,
            placeholder: isAuto ? 'Sistemde şarkı yokken gösterilecek sanatçı' : 'Örn: Sanatçı Adı',
            oninput: (e) => {
              txt.nowPlaying = txt.nowPlaying || {};
              txt.nowPlaying.artist = e.target.value;
              P().push(false);
            },
          })));
        }
      } else {
        /* Söz kütüphanesi olan yerde (Windows) dosyalar yalnız kütüphaneden eklenir;
           katmana tek dosya yükleme düğmeleri yalnız kütüphanesiz platformlarda kalır. */
        const hasLib = nowPlayingPlatform() && window.SVLyricsLibUi && window.SVLyricsLibUi.block;
        if (!hasLib) {
          const doc = txt.lyricsSource && window.SVLyrics ? window.SVLyrics.parse(txt.lyricsSource) : null;
          const info = doc
            ? doc.lines.length + ' satır · ' + doc.format.toUpperCase()
            : 'yüklü dosya yok';
          out.push(P().row('Dosya', el('span', { class: 'txt-info', text: (txt.lyricsName || '') + ' ' + info })));
          out.push(el('div', { class: 'row' }, [
            el('button', {
              class: 'btn small', type: 'button', icon: 'folder-open', text: 'Söz Dosyası Yükle',
              onclick: async () => {
                if (!window.api || !window.api.importShaderText) { P().toast('İçe aktarma kullanılamıyor.'); return; }
                const stillTarget = window.SVTimelineTarget ? window.SVTimelineTarget.capture() : () => true;
                const r = await window.api.importShaderText();
                if (!stillTarget()) return;
                if (!r || !r.ok) return;
                txt.lyricsSource = r.text;
                txt.lyricsName = r.name || '';
                P().push(true);
                const d = window.SVLyrics ? window.SVLyrics.parse(r.text) : null;
                rerender();
                P().toast(d ? (d.lines.length + ' satır okundu') : 'Yüklendi.');
              },
            }),
            el('button', {
              class: 'btn ghost small', type: 'button', text: 'Temizle',
              onclick: () => {
                txt.lyricsSource = '';
                txt.lyricsName = '';
                P().push(true);
                rerender();
              },
            }),
          ]));
        }
        if (txt.lyricsFollow !== true && window.SVLyricsClock && window.SVLyricsClock.controls) {
          out.push(window.SVLyricsClock.controls({ el }));
        }
        if (nowPlayingPlatform() && window.SVLyricsLibUi && window.SVLyricsLibUi.block) {
          const extra = window.SVLyricsLibUi.block({ txt, rerender });
          for (let i = 0; i < extra.length; i++) out.push(extra[i]);
        }
        out.push(miniSlider('Senkron Kayması', () => txt.offset || 0, (v) => { txt.offset = v; }, {
          min: -10, max: 10, step: 0.05, fmt: (v) => (v > 0 ? '+' : '') + (+v).toFixed(2) + ' sn', def: 0,
        }));
        out.push(miniToggle('Karaoke Vurgusu', () => txt.karaoke !== false, (v) => { txt.karaoke = v; }, rerender, { def: true }));
        if (txt.karaoke !== false) {
          // Kelime süresi (#938): dolum biçimi ve uzatılan hecenin esnemesi
          out.push(miniSelect('Karaoke Dolumu', [['word', 'Kelime Kelime'], ['progressive', 'Kelime İçinde Akan']],
            () => (txt.karaokeFill == null ? 'progressive' : txt.karaokeFill), (v) => { txt.karaokeFill = v; }, null, 'progressive'));
          out.push(miniToggle('Uzatılan Heceyi Esnet', () => txt.karaokeHold === true, (v) => { txt.karaokeHold = v; }, rerender, { def: false }));
          if (txt.karaokeHold === true) {
            out.push(miniSlider('Esneme Eşiği', () => (txt.karaokeHoldMin == null ? 0.6 : txt.karaokeHoldMin), (v) => { txt.karaokeHoldMin = v; },
              { min: 0.2, max: 3, step: 0.05, fmt: (v) => (+v).toFixed(2) + ' sn', def: 0.6 }));
            out.push(miniSlider('Esneme Miktarı', () => (txt.karaokeHoldAmount == null ? 0.25 : txt.karaokeHoldAmount), (v) => { txt.karaokeHoldAmount = v; },
              { min: 0, max: 1, step: 0.01, percent: true, def: 0.25 }));
          }
        }
      }

      /* Kip bu yazının kendisinde durur. Sahne görselleştiricisine yazmak
         diğer metin katmanlarının da aynı kipe geçmesine yol açıyordu. */
      const getTxtMode = () => txt.colorMode
        || (txt.useCustomColor ? 'custom' : null)
        || (cfg.visualizer && cfg.visualizer.colorMode)
        || 'theme';
      const setTxtMode = (m) => {
        txt.colorMode = m;
        txt.useCustomColor = (m === 'custom');
      };
      out.push(miniSegment('Renk Modu', [
        ['custom', 'Sabit Renk'],
        ['theme', 'Renk Teması'],
        ['rainbow', 'Gökkuşağı'],
      ], getTxtMode, setTxtMode, rerender));
      if (getTxtMode() === 'custom') {
        out.push(miniColor('Metin Rengi', () => txt.color || '#ffffff', (v) => { txt.color = v; }, '#ffffff'));
        /* Vurgu yalnız şarkı sözünde söylenen kelimeyi boyar. Sabit yazı ve
           çalan parça bu rengi çizmez; orada göstermek kullanılmayan bir ayar bırakıyordu. */
        if (src === 'lyrics' && txt.karaoke !== false) {
          out.push(miniColor('Vurgu Rengi', () => txt.colorHighlight || '#ffd23f', (v) => { txt.colorHighlight = v; }, '#ffd23f'));
          out.push(el('div', { class: 'studio-note dim-hint',
            text: 'Söylenen kısmı boyar. Sabit yazı ve çalan parça bu rengi kullanmaz.' }));
        }
      }
      const sizeDef = src === 'lyrics' ? 0.07 : src === 'now' ? 0.06 : 0.09;
      const alignDef = src === 'now' ? 'left' : 'center';
      out.push(miniSlider('Yazı Boyutu', () => txt.size == null ? sizeDef : txt.size, (v) => { txt.size = v; },
        { min: 0.01, max: 0.3, step: 0.005, def: sizeDef }));
      out.push(miniSelect('Hizalama', ALIGN_LABELS, () => txt.align || alignDef, (v) => { txt.align = v; }, null, alignDef));
      const yDef = src === 'lyrics' ? 0.82 : src === 'now' ? 0.78 : 0.5;
      out.push(miniSlider('Dikey Konum', () => (txt.y == null ? yDef : txt.y), (v) => { txt.y = v; },
        { min: 0, max: 1, step: 0.005, percent: true, def: yDef }));
      out.push(miniSelect('Dikey Hiza', [['top', 'Üst'], ['middle', 'Orta'], ['bottom', 'Alt']],
        () => txt.vAlign || 'middle', (v) => { txt.vAlign = v; }, null, 'middle'));
      out.push(miniSlider('En Fazla Genişlik', () => (txt.maxWidth == null ? 0.9 : txt.maxWidth), (v) => { txt.maxWidth = v; },
        { min: 0.2, max: 1, step: 0.01, percent: true, def: 0.9 }));
      out.push(miniToggle('Uzun Yazıyı Kaydır', () => txt.scrollOverflow !== false, (v) => { txt.scrollOverflow = v; }, rerender, { def: true }));
      if (txt.scrollOverflow !== false && !txt.marquee) {
        out.push(miniSlider('Kaydırma Hızı', () => (txt.scrollSpeed == null ? 1 : txt.scrollSpeed), (v) => { txt.scrollSpeed = v; },
          { min: 0.25, max: 4, step: 0.05, fmt: (v) => (+v).toFixed(2) + '×', def: 1 }));
      }
      out.push(el('div', { class: 'studio-note dim-hint',
        text: 'Yazı ekrana ya da bu genişliğe sığmazsa kutu ekranın içinde kalır ve yazı ileri geri kayar. Kayan yazı açıkken o döngü kullanılır.' }));
      return out;
    }

    /* Studio görselleştirici katmanı: shader paletinin kaynağı (#883).
       Görselleştirici kartındaki Renk Modu ile aynı anahtar; katman
       yazmamışsa sahnenin değeri geçerli. */
    if (l.kind === 'visualizer' && l.type === 'custom') {
      l.settings = l.settings || {};
      const defVis = Object.assign({}, def.visualizer || {}, cfg.visualizer || {});
      const vs = (l.settings.visualizer = l.settings.visualizer || {});
      const getV = (k, fallback) => vs[k] != null ? vs[k] : (defVis[k] != null ? defVis[k] : fallback);
      out.push(miniSegment('Renk Modu', [
        ['custom', 'Sabit Renk'],
        ['theme', 'Renk Teması'],
        ['rainbow', 'Gökkuşağı'],
      ], () => getV('studioColorMode', 'theme'), (m) => { vs.studioColorMode = m; }, rerender, 'theme'));
      if (getV('studioColorMode', 'theme') === 'custom') {
        out.push(miniColor('Renk', () => getV('color'), (v) => { vs.color = v; }));
        out.push(miniColor('İkincil Renk', () => getV('color2'), (v) => { vs.color2 = v; }));
      }
    }

    /* MILKDROP KATMANI (#909). Motor görselleştirici ayarlarından yalnız
       duyarlılığı okuyor (milkdrop.js); renk kipi ve parlama burada hiçbir şey
       yapmıyordu. Rengi preset kendisi yazıyor. */
    if (l.kind === 'visualizer' && l.type === 'milkdrop') {
      l.settings = l.settings || {};
      const MP = window.SVMilkdropPanel;
      if (MP && MP.isOwnLayer) {
        const own = MP.isOwnLayer(l);
        out.push(miniSegment('Preset', [['shared', 'Ortak'], ['own', 'Bağımsız']], () => (own ? 'own' : 'shared'), (v) => MP.setLayerOwn(cfg, l, v === 'own'), rerender));
        if (own) {
          const name = l.settings.milkdrop.name;
          out.push(P().row('Preset', el('button', {
            class: 'btn ghost tiny', type: 'button', text: name ? tr(name) : tr('Yerleşik varsayılan'),
            title: tr('Sahne sayfasının MilkDrop rafında bu katman için seçin'),
            // Kendi geçişi açıkken ad ölçer mesajıyla güncelleniyor (admin.js)
            'data-md-layer': l.id, 'data-cfg': name ? tr(name) : tr('Yerleşik varsayılan'),
            onclick: () => { MP.pickFor(l.id); P().rerender(); },
          })));
          out.push(el('div', { class: 'studio-note dim-hint', text: 'Listeden seçilen preset bu katmana gider.' }));
          const m = l.settings.milkdrop;
          out.push(miniToggle('Kendi Otomatik Geçişi', () => m.ownAuto === true, (on) => MP.setLayerAuto(cfg, l, on), rerender, { def: false }));
          if (m.ownAuto === true) {
            const bars = m.autoNextUnit === 'bars';
            out.push(miniSegment('Aralık Birimi', [['seconds', 'Saniye'], ['bars', 'Ölçü']], () => (bars ? 'bars' : 'seconds'), (v) => { m.autoNextUnit = v; }, rerender, 'seconds'));
            if (bars) out.push(miniSlider('Aralık', () => (m.autoNextBars == null ? 8 : m.autoNextBars), (v) => { m.autoNextBars = Math.round(v); }, { min: 1, max: 64, step: 1, def: 8 }));
            else out.push(miniSlider('Aralık', () => m.autoNext || 30, (v) => { m.autoNext = Math.round(v); }, { min: 1, max: 120, step: 1, def: 30 }));
            out.push(miniSegment('Sıra', [['sequential', 'Sırayla'], ['random', 'Rastgele']], () => (m.autoOrder === 'random' ? 'random' : 'sequential'), (v) => { m.autoOrder = v; }, rerender, 'sequential'));
            out.push(el('div', { class: 'studio-note dim-hint', text: 'Bu katman kendi aralığıyla geçer; havuz ve sert geçiş ortak ayardan gelir. Bütün ekranlar aynı seçimi gösterir.' }));
          } else {
            out.push(el('div', { class: 'studio-note dim-hint', text: 'Kapalıyken bu presette durur.' }));
          }
        } else {
          out.push(el('div', { class: 'studio-note dim-hint', text: 'Bütün ortak katmanlarla aynı preseti gösterir.' }));
        }
      }
      const vs = (l.settings.visualizer = l.settings.visualizer || {});
      const fallback = (cfg.visualizer && cfg.visualizer.sensitivity != null) ? cfg.visualizer.sensitivity : 1;
      const factory = (def.visualizer && def.visualizer.sensitivity != null) ? def.visualizer.sensitivity : 1;
      out.push(miniSlider('Hassasiyet', () => (vs.sensitivity != null ? vs.sensitivity : fallback), (v) => { vs.sensitivity = v; }, { path: 'visualizer.sensitivity', min: 0.2, max: 3, step: 0.05, def: factory }));
      return out;
    }

    if (l.kind === 'nowplaying' || (l.kind === 'visualizer' && l.type !== 'none' && l.type !== 'custom')) {
      l.settings = l.settings || {};
      /* Katman yazmamışsa motor sahnenin görselleştirici ayarını kullanıyor
         (layers.js layerConfig: cfg.visualizer + katman). Panel fabrika
         değerini gösterince ekranda gökkuşağı çizilirken burada "Renk
         Teması" yazıyordu (#695). Gösterilen değer çizilenle aynı olsun;
         sıfırlama yine fabrika değerine döner. */
      const defVis = Object.assign({}, def.visualizer || {}, cfg.visualizer || {});
      const vs = (l.settings.visualizer = l.settings.visualizer || {});
      if (l.kind === 'nowplaying') l.type = 'nowplaying';
      const getV = (k, fallback) => vs[k] != null ? vs[k] : (defVis[k] != null ? defVis[k] : fallback);
      /* Kaydırıcı varsayılanları tek kaynaktan (defaults.js) gelir. Elle yazılmış
         değerler (Hassasiyet 1, Parlama 0.2, Bar Sayısı 64, Bar Boşluğu 0.3)
         fabrika değerleriyle uyuşmuyor, yeni katmanda boşuna sıfırlama rozeti
         çıkıyordu. */
      const factVis = def.visualizer || {};
      const fd = (k, fb) => (factVis[k] != null ? factVis[k] : fb);
      const setV = (k, val) => { vs[k] = val; };

      /* GELİŞMİŞ MOTORLAR (3B Geometri, Geri Besleme). Renk kipi, renk ve parlama
         bu motorlarda hiçbir şey yapmıyordu: geometri paletini kendi kartından ve
         zeminden, geri besleme kendi gölgelendiricisinden alıyor. Ölü denetim yerine
         yalnız hassasiyet ve motor kartına işaret. */
      if (l.kind === 'visualizer' && MC().is('visualizer', l.type, 'engine')) {
        out.push(miniSlider('Hassasiyet', () => getV('sensitivity', fd('sensitivity', 1)), (v) => setV('sensitivity', v), { path: 'visualizer.sensitivity', min: 0.2, max: 3, step: 0.05, def: fd('sensitivity', 1)}));
        out.push(el('div', { class: 'studio-note dim-hint', 'data-engine-note': l.type, text: 'Renk ve biçim bu motorun kendi ayarlarından gelir (aşağıdaki motor kartı).' }));
        return out;
      }

      // Renk Modu: Sabit Renk · Renk Teması · Gökkuşağı
      const getColorMode = () => {
        if (vs.colorMode) return vs.colorMode;
        if (vs.rainbow !== undefined) return vs.rainbow ? 'rainbow' : 'custom';
        if (defVis.colorMode) return defVis.colorMode;
        return defVis.rainbow ? 'rainbow' : 'custom';
      };

      const setColorMode = (m) => {
        vs.colorMode = m;
        vs.rainbow = (m === 'rainbow');
      };

      out.push(miniSegment('Renk Modu', [
        ['custom', 'Sabit Renk'],
        ['theme', 'Renk Teması'],
        ['rainbow', 'Gökkuşağı'],
      ], getColorMode, (m) => {
        setColorMode(m);
        if (l.type === 'nowplaying') {
          const np = (l.settings.nowplaying = l.settings.nowplaying || {});
          np.colorMode = m;
          np.useCustomColor = (m === 'custom');
        }
      }, rerender));

      if (getColorMode() === 'custom') {
        if (l.type === 'nowplaying') {
          const np = (l.settings.nowplaying = l.settings.nowplaying || {});
          const getNp = (k, fb) => np[k] != null ? np[k] : ((cfg.nowplaying && cfg.nowplaying[k]) || fb);
          const setNp = (k, val) => { np[k] = val; };
          out.push(miniColor('Parça Adı', () => getNp('color', '#ffffff'), (v) => setNp('color', v)));
          out.push(miniColor('İkincil Yazı', () => getNp('colorDim', '#c8c8d0'), (v) => setNp('colorDim', v)));
          if (nowPlayingPlatform() && ((cfg.nowplaying && cfg.nowplaying.source) || 'system') === 'system') {
            out.push(miniColor('Çubuk', () => getNp('colorBar', '#3aa6ff'), (v) => setNp('colorBar', v)));
          }
        } else if (l.type === 'text') {
          /* text layers use settings.text; color controls live in the text block above when type===text.
             This branch is for non-text types only — text returns earlier. */
        } else {
          out.push(miniColor('Renk', () => getV('color', '#ff2d3a'), (v) => setV('color', v)));
          if (MC().is('visualizer', l.type, 'color2')) {
            out.push(miniColor('İkincil Renk', () => getV('color2', '#3aa6ff'), (v) => setV('color2', v)));
          }
        }
      }

      // Album cover overlay for Now Playing layers (default off).
      // Layer stack hides the dedicated Now Playing card (notStack), so expose here.
      if (l.type === 'nowplaying') {
        out.push.apply(out, nowplayingLayerControls(l, cfg, rerender));
        const npCover = (l.settings.nowplaying = l.settings.nowplaying || {});
        const getCover = (k, fb) => {
          if (npCover[k] !== undefined) return npCover[k];
          if (cfg.nowplaying && cfg.nowplaying[k] !== undefined) return cfg.nowplaying[k];
          return fb;
        };
        const setCover = (k, val) => { npCover[k] = val; };
        out.push(miniToggle('Kapağı Göster', () => !!getCover('coverOverlay', false), (v) => {
          setCover('coverOverlay', !!v);
        }, rerender));
        if (getCover('coverOverlay', false)) {
          const coverWin = nowPlayingPlatform();
          if (!coverWin) setCover('coverSource', 'manual');
          out.push(el('div', { class: 'studio-note dim-hint',
            text: 'Çalan parçanın albüm kapağını yazının yanına veya üstüne yerleştirir. Boyut ekranın kısa kenarına göredir. Kapak yoksa bindirme çizilmez. Varsayılan kapalıdır.' }));
          if (coverWin) {
            out.push(miniSelect('Kapak Kaynağı', [
              ['auto', 'Otomatik (Sistem)'],
              ['manual', 'Elle Yükle'],
            ], () => getCover('coverSource', 'auto'), (v) => setCover('coverSource', v), rerender));
            out.push(el('div', { class: 'studio-note dim-hint',
              text: (getCover('coverSource', 'auto') === 'manual')
                ? 'Elle yüklenen resim yazının yanında gösterilir.'
                : 'Windows’ta kapak çalan parçadan otomatik gelir. İsterseniz kendi resminizi de yükleyebilirsiniz; otomatik kapak yoksa o resim kullanılır.' }));
          } else {
            out.push(el('div', { class: 'studio-note dim-hint',
              text: 'Bu platformda albüm kapağı otomatik okunamaz. Gösterilecek resmi elle yükleyin.' }));
          }
          const artNow = () => {
            const m = npCover.manual || (cfg.nowplaying && cfg.nowplaying.manual) || {};
            return m.artwork || '';
          };
          const setArt = (url) => {
            npCover.manual = Object.assign({}, npCover.manual, { artwork: url || '' });
          };
          if (artNow()) out.push(el('img', { class: 'layer-preview', src: artNow(), alt: 'Kapak Görseli' }));
          out.push(el('div', { class: 'row' }, [
            el('button', {
              class: 'btn small', type: 'button', icon: 'image',
              text: artNow() ? 'Kapağı Değiştir' : 'Kapak Seç',
              onclick: () => {
                pickImage((dataUrl) => { setArt(dataUrl); P().push(true); rerender(); });
              },
            }),
            artNow() ? el('button', {
              class: 'btn ghost small danger', type: 'button', text: 'Kapağı Kaldır',
              onclick: () => { setArt(''); P().push(true); rerender(); },
            }) : null,
          ].filter(Boolean)));
          out.push(miniSlider('Kapak Boyutu', () => getCover('coverSize', 0.14), (v) => setCover('coverSize', v),
            { min: 0.05, max: 0.5, step: 0.01, percent: true, def: 0.14}));
          out.push(miniSlider('Yazı Aralığı', () => getCover('coverGap', 0.35), (v) => setCover('coverGap', v),
            { min: 0, max: 1, step: 0.02, percent: true, def: 0.35}));
          out.push(miniSlider('Köşe / Oval', () => getCover('coverRadius', 0.14), (v) => setCover('coverRadius', v),
            { min: 0, max: 0.5, step: 0.01, percent: true, def: 0.14}));
          out.push(miniSelect('Kapak Sığdırma', [
            ['natural', 'Doğal oran'],
            ['square', 'Kareye ger'],
            ['cover', 'Kareye kapla'],
            ['contain', 'Kareye sığdır'],
          ], () => getCover('coverFit', 'natural'), (v) => setCover('coverFit', v)));
          out.push(miniSelect('Kapak Konumu', [
            ['auto', 'Otomatik (Üstte)'],
            ['left', 'Solda'],
            ['right', 'Sağda'],
            ['top', 'Üstte'],
          ], () => getCover('coverSide', 'auto'), (v) => setCover('coverSide', v)));
          out.push(miniSlider('Kapak Bas Nabzı', () => getCover('coverAudioScale', 0), (v) => setCover('coverAudioScale', v),
            { min: 0, max: 0.4, step: 0.01, def: 0}));
        }
      }

      out.push(miniSlider('Hassasiyet', () => getV('sensitivity', fd('sensitivity', 1)), (v) => setV('sensitivity', v), { path: 'visualizer.sensitivity', min: 0.2, max: 3, step: 0.05, def: fd('sensitivity', 1)}));
      if (l.type !== 'spectrogram') {
        out.push(miniSlider('Parlama (Glow)', () => getV('glow', fd('glow', 0.2)), (v) => setV('glow', v), { path: 'visualizer.glow', min: 0, max: 1, step: 0.02, percent: true, def: fd('glow', 0.2)}));
      }

      // Bar / Band ayarları
      // Logo Topu'nun tepe sayısı kendi ayarı (aşağıda)
      if (MC().is('visualizer', l.type, 'bands') && l.type !== 'logoorb') {
        out.push(miniSlider('Bar Sayısı', () => getV('barCount', fd('barCount', 64)), (v) => setV('barCount', v), { path: 'visualizer.barCount', min: 16, max: 160, step: 1, def: fd('barCount', 64)}));
      }
      if (MC().is('visualizer', l.type, 'gap')) {
        out.push(miniSlider('Bar Boşluğu', () => getV('gap', fd('gap', 0.3)), (v) => setV('gap', v), { path: 'visualizer.gap', min: 0, max: 0.8, step: 0.02, percent: true, def: fd('gap', 0.3)}));
      }
      if (['bars', 'wave', 'radialWave', 'sidebars', 'edgebars', 'bellpeaks'].includes(l.type)) {
        out.push(miniToggle('Ayna (Simetri)', () => !!getV('mirror', false), (v) => setV('mirror', v)));
      }

      if (['sidebars', 'linespectrum', 'eq10', 'ledring', 'halfring'].includes(l.type)) {
        out.push(miniToggle('Tepe Noktaları', () => getV('cap', true) !== false, (v) => setV('cap', v), null, { def: true }));
      }

      if (l.type === 'pathviz') pathVizControls(out, getV, setV, rerender);
      if (l.type === 'logoorb') logoOrbControls(out, l, getV, setV, rerender);

      if (l.type === 'bars') {
        out.push(miniToggle('Tepe Noktaları', () => getV('cap', true) !== false, (v) => setV('cap', v), rerender, { def: true }));
        /* Bar biçimi (#879): Görselleştirici kartındakilerle aynı ayarlar */
        out.push(miniSegment('Bar Stili', [['solid', 'Düz'], ['segments', 'Segmentli (LED)']], () => getV('barStyle', 'solid'), (v) => setV('barStyle', v), rerender, 'solid'));
        if (getV('barStyle', 'solid') === 'segments') {
          out.push(miniSlider('Segment Boyu', () => getV('segmentSize', 0.035), (v) => setV('segmentSize', v), { path: 'visualizer.segmentSize', min: 0.01, max: 0.2, step: 0.005, percent: true, def: 0.035 }));
          out.push(miniSlider('Segment Aralığı', () => getV('segmentGap', 0.3), (v) => setV('segmentGap', v), { path: 'visualizer.segmentGap', min: 0, max: 0.8, step: 0.02, percent: true, def: 0.3 }));
        }
        out.push(miniSlider('Köşe Yuvarlaklığı', () => getV('barRadius', 0.4), (v) => setV('barRadius', v), { path: 'visualizer.barRadius', min: 0, max: 0.5, step: 0.01, percent: true, def: 0.4 }));
        out.push(miniSegment('Dolgu', [['flat', 'Düz'], ['gradient', 'Dikey Degrade']], () => getV('barFill', 'flat'), (v) => setV('barFill', v), null, 'flat'));
        if (getV('cap', true) !== false) {
          out.push(miniSlider('Tepe Bekleme (sn)', () => getV('capHold', 0), (v) => setV('capHold', v), { path: 'visualizer.capHold', min: 0, max: 2, step: 0.05, def: 0 }));
          out.push(miniSlider('Tepe Düşüş Hızı', () => getV('capFall', 1), (v) => setV('capFall', v), { path: 'visualizer.capFall', min: 0.25, max: 4, step: 0.05, def: 1 }));
          out.push(miniSegment('Tepe Rengi', [['auto', 'Otomatik'], ['custom', 'Özel']], () => getV('capColorMode', 'auto'), (v) => setV('capColorMode', v), rerender, 'auto'));
          if (getV('capColorMode', 'auto') === 'custom') {
            out.push(miniColor('Tepe Rengi Seç', () => getV('capColor'), (v) => setV('capColor', v)));
          }
        }
        // rerender: Zemin Yansıması Orta'da gizli, yerleşim değişince görünmeli
        out.push(miniSelect('Yerleşim', [['bottom', 'Alt'], ['center', 'Orta'], ['full', 'Tam']], () => getV('position', fd('position', 'bottom')), (v) => setV('position', v), rerender));
        out.push(miniSlider('Bar Genişliği', () => getV('barSpan', 1), (v) => setV('barSpan', v), { path: 'visualizer.barSpan', min: 0.1, max: 1, step: 0.01, percent: true, def: 1}));
        out.push(miniSlider('Yatay Konum', () => getV('barCenterX', 0.5), (v) => setV('barCenterX', v), { path: 'visualizer.barCenterX', min: 0, max: 1, step: 0.01, percent: true, def: 0.5}));
        /* Çizicideki (bars.js) yerleşime bağlı varsayılanlarla aynı */
        const barPos = getV('position', fd('position', 'bottom'));
        const defBarH = barPos === 'center' ? 0.46 : barPos === 'full' ? 0.95 : 0.92;
        const defBase = barPos === 'center' ? 0.5 : 1;
        out.push(miniSlider('Bar Yüksekliği', () => getV('barHeight', defBarH), (v) => setV('barHeight', v), { path: 'visualizer.barHeight', min: 0.05, max: 1, step: 0.01, percent: true, def: defBarH}));
        out.push(miniSlider('Taban Çizgisi', () => getV('baseline', defBase), (v) => setV('baseline', v), { path: 'visualizer.baseline', min: 0, max: 1, step: 0.01, percent: true, def: defBase}));
        if (getV('position', fd('position', 'bottom')) !== 'center') {
          out.push(miniSegment('Büyüme Yönü', [['up', 'Yukarı'], ['down', 'Aşağı']], () => getV('barDirection', 'up'), (v) => setV('barDirection', v), null, 'up'));
          out.push(miniSlider('Zemin Yansıması', () => getV('reflection', 0), (v) => setV('reflection', v), { path: 'visualizer.reflection', min: 0, max: 1, step: 0.02, percent: true, def: 0 }));
          out.push(miniSlider('Yansıma Boyu', () => getV('reflectionLength', 0.4), (v) => setV('reflectionLength', v), { path: 'visualizer.reflectionLength', min: 0.05, max: 1, step: 0.01, percent: true, def: 0.4 }));
        }
      }


      // Tek mod kartıyla aynı koşullar (katalog bayrakları, #638)
      if (MC().is('visualizer', l.type, 'wave')) {
        out.push(miniSlider('Çizgi Kalınlığı', () => getV('lineWidth', fd('lineWidth', 2)), (v) => setV('lineWidth', v), { path: 'visualizer.lineWidth', min: 1, max: 12, step: 0.5, def: fd('lineWidth', 2)}));
      }
      if (MC().is('visualizer', l.type, 'thick')) {
        out.push(miniSlider('Genlik / Dolgu', () => getV('thickness', fd('thickness', 0.5)), (v) => setV('thickness', v), { path: 'visualizer.thickness', min: 0.1, max: 1, step: 0.02, percent: true, def: fd('thickness', 0.5)}));
      }
      if (l.type === 'neontunnel') {
        out.push(miniSlider('Kenar Sayısı', () => getV('tunnelSides', 6), (v) => setV('tunnelSides', Math.round(v)), { path: 'visualizer.tunnelSides', min: 3, max: 12, step: 1, fmt: (v) => String(Math.round(v)), def: 6 }));
      }
      if (l.type === 'lifegrid') {
        out.push(miniSelect('Kural', [['life', 'Yaşam'], ['highlife', 'Çoğalan Yaşam'], ['daynight', 'Gece ve Gündüz'], ['seeds', 'Tohumlar']], () => getV('lifeRule', 'life'), (v) => setV('lifeRule', v), null, 'life'));
      }
      if (l.type === 'trimesh') {
        out.push(miniSelect('Görünüm', [['both', 'Dolu ve Çizgi'], ['fill', 'Dolu Yüzey'], ['wire', 'Yalnız Çizgi']], () => getV('meshStyle', 'both'), (v) => setV('meshStyle', v), null, 'both'));
      }
      if (l.type === 'waterfall3d') {
        out.push(miniSlider('Görünen Süre', () => getV('waterDepth', 4), (v) => setV('waterDepth', v), { path: 'visualizer.waterDepth', min: 1, max: 8, step: 0.5, fmt: (v) => (+v).toFixed(1) + ' ' + tr('sn'), def: 4 }));
      }
      if (l.type === 'typeburst') {
        out.push(P().el('div', { class: 'ctrl' }, [
          P().el('label', { class: 'lbl', text: 'Kelimeler' }),
          P().el('input', {
            class: 'p-in', type: 'text', maxlength: '400', value: String(getV('burstText', '')), placeholder: 'BASS BEAT DROP',
            'aria-label': tr('Kelimeler'), title: 'Boşlukla ayırın. Her vuruşta sıradaki kelime uçar.',
            oninput: (e) => { setV('burstText', e.target.value); P().push(false); }, onchange: () => P().push(true),
          }),
        ]));
        out.push(miniSegment('Uçan Parça', [['word', 'Kelime'], ['letter', 'Harf']], () => getV('burstUnit', 'word'), (v) => setV('burstUnit', v), null, 'word'));
      }
      if (l.type === 'stereotrails') {
        out.push(miniSlider('Yükseklik', () => getV('trailHeight', 1), (v) => setV('trailHeight', v), { path: 'visualizer.trailHeight', min: 0.4, max: 3, step: 0.05, percent: true, def: 1 }));
      }

      return out;
    }

    if (l.kind === 'background') {
      l.settings = l.settings || {};
      const defBg = def.background || {};
      const bg = (l.settings.background = l.settings.background || {});
      const getB = (k, fallback) => bg[k] != null ? bg[k] : (defBg[k] != null ? defBg[k] : fallback);
      const setB = (k, val) => { bg[k] = val; };

      /* Yığın açıkken Arkaplan kartı gizli; şeffaflık burada açılır.
         Kök `background.transparent` pencere / yayın / Spout için de gerekir. */
      out.push(miniToggle('Şeffaf Arkaplan', () => !!getB('transparent', false), (v) => {
        setB('transparent', v);
        const list = cfg.layers || [];
        const any = list.some((x) => x && x.kind === 'background' && x.enabled !== false
          && x.settings && x.settings.background && x.settings.background.transparent);
        cfg.background = cfg.background || {};
        cfg.background.transparent = any;
      }, rerender));
      if (getB('transparent', false)) {
        out.push(el('div', { class: 'studio-note dim-hint', text: 'Şeffaf arkaplan bu katmanın koyu yerlerini saydamlar. Görselleştirici penceresi, yayın ve Spout aynı ayarı paylaşır; açık pencereler bu anahtarla yeniden kurulur.' }));
        out.push(miniToggle('Tam Ekran (Görev Çubuğu Dahil)', () => !!(cfg.background && cfg.background.coverTaskbar), (v) => {
          cfg.background = cfg.background || {};
          cfg.background.coverTaskbar = !!v;
        }, rerender));
        if (l.type !== 'solid') {
          out.push(miniSlider('Saydamlık Eşiği', () => {
            const v = getB('transparentKey', cfg.background && cfg.background.transparentKey);
            return v == null ? 0.2 : v;
          }, (v) => {
            setB('transparentKey', v);
            cfg.background = cfg.background || {};
            cfg.background.transparentKey = v;
          }, { min: 0, max: 1, step: 0.01, percent: true, def: 0.2 }));
        }
      }

      const bgSolid = () => (bg.solidColor != null ? bg.solidColor
        : (cfg.background && cfg.background.solidColor) || '#0a0a12');
      if (l.type === 'solid') {
        out.push(miniColor('Düz Renk', bgSolid, (v) => setB('solidColor', v), '#0a0a12'));
        return out;
      }

      /* Same colorMode path as the main Background card (SV.resolveBackgroundColors).
         Kip ve düz renk bu katmanda kalır; sahne alanına yazmak diğer
         arkaplan katmanlarını da aynı kipe çekiyordu. */
      const getBgColorMode = () => (bg.colorMode != null ? bg.colorMode
        : (cfg.background && cfg.background.colorMode) || 'theme');
      const setBgColorMode = (m) => { setB('colorMode', m); };
      out.push(miniSegment('Renk Modu', [
        ['solid', 'Düz Renk'],
        ['theme', 'Renk Teması'],
        ['rainbow', 'Gökkuşağı'],
      ], getBgColorMode, setBgColorMode, rerender));
      if (getBgColorMode() === 'solid') {
        out.push(miniColor('Düz Renk', bgSolid, (v) => setB('solidColor', v), '#0a0a12'));
      }

      if (l.type === 'gradient') {
        const gr = (bg.gradient = bg.gradient || {});
        const defGr = defBg.gradient || {};
        const sceneGr = (cfg.background && cfg.background.gradient) || {};
        /* Katman yazmamışsa ekrandaki sahne değeri görünür. Sıfırlama
           fabrika varsayılanına döner ve yalnız bu katmana yazılır. */
        const getGr = (k) => (gr[k] !== undefined ? gr[k]
          : (sceneGr[k] !== undefined ? sceneGr[k] : defGr[k]));
        const setGr = (k, val) => { gr[k] = val; };
        const sl = (label, key, opts) => {
          out.push(miniSlider(label, () => getGr(key), (v) => setGr(key, v), Object.assign({ def: defGr[key], path: 'background.gradient.' + key }, opts)));
        };
        const heading = (text) => out.push(el('div', { class: 'group-label', text }));

        out.push(miniSelect('Stil', [
          ['soft', 'Yumuşak (Parlamasız)'],
          ['plasma', 'Plazma (Parlamalı)'],
        ], () => getGr('style'), (v) => setGr('style', v), undefined, defGr.style));
        sl('Akış Hızı', 'speed', { min: 0, max: 2, step: 0.02 });
        sl('Ses Tepkisi', 'audioReactivity', { min: 0, max: 2, step: 0.02 });

        heading('Hareket');
        sl('Tek Yönlü Kayma', 'drift', { min: 0, max: 1, step: 0.01, percent: true });
        sl('Gezinme Alanı', 'wander', { min: 0, max: 2, step: 0.02 });
        sl('Dolanma Miktarı', 'orbit', { min: 0, max: 2, step: 0.02 });
        sl('İç Dönüş (Swirl)', 'swirl', { min: 0, max: 2, step: 0.02 });
        sl('Bozulma (Akışkanlık)', 'warp', { min: 0, max: 2, step: 0.02 });

        heading('Görünüm');
        sl('Ölçek (Yoğunluk)', 'scale', { min: 0.4, max: 3, step: 0.05 });
        sl('Parlaklık (Temel)', 'brightness', { min: 0.4, max: 1.6, step: 0.02 });
        out.push(miniToggle('Hat Çizgilerini Gizle', () => getGr('hideLines') !== false, (v) => setGr('hideLines', v), undefined, { def: defGr.hideLines !== false }));
        sl('Gren', 'grain', { min: 0, max: 0.2, step: 0.005, fmt: (v) => (+v).toFixed(3) });
        sl('Vinyet', 'vignette', { min: 0, max: 1, step: 0.02, percent: true });

        heading('Sese Tepki');
        sl('Ses Patlaması (Parlaklık)', 'audioBrightness', { min: 0, max: 2, step: 0.02 });
        sl('Ses ile Renk Kayması', 'audioHue', { min: 0, max: 1, step: 0.02, percent: true });
        return out;
      }

      /* Tek mod kartıyla aynı liste (katalog, #638). Buradaki eski kopyada
         Yıldız Alanı'nın üç ayarı motorun okumadığı anahtarlara yazıyordu. */
      const own = MC().settingsOf('background', l.type);
      if (own.length) {
        const modeObj = (bg[l.type] = bg[l.type] || {});
        const defModeObj = defBg[l.type] || {};
        /* Katman yazmamışsa motor sahnedeki değeri çiziyor (layerConfig:
           cfg.background + katman); gösterilen değer de o olsun. Sıfırlama
           fabrika değerine döner (#695). */
        const sceneModeObj = (cfg.background && cfg.background[l.type]) || {};
        own.forEach(([key, label, min, max, step, percent]) => {
          const curVal = () => modeObj[key] !== undefined ? modeObj[key]
            : (sceneModeObj[key] !== undefined ? sceneModeObj[key]
              : (defModeObj[key] !== undefined ? defModeObj[key] : min));
          const fallback = defModeObj[key] !== undefined ? defModeObj[key] : min;
          out.push(miniSlider(label, curVal, (v) => { modeObj[key] = v; }, { min, max, step, percent, def: fallback, extend: true }));
        });
        return out;
      }

      return out;
    }

    return out;
  }

  /* `view`: yok = bütün kart (eski yerleşim); { only: id } = o katmanın düzenleyicisi (denetçi);
     { scene: true } = sahneye ait üst bölüm; { add: true } = ekleme düğmeleri. */
  /* Katman satırındaki alt yazı: ne çiziliyor. */
  function layerSummary(l) {
    const opts = typeOptionsFor(l.kind);
    const t = opts.find(([v]) => v === l.type);
    if (t) return tr(t[1]);
    const k = LAYER_KIND_LABELS.find(([id]) => id === l.kind);
    return k ? tr(k[1]) : String(l.type || l.kind || '');
  }

  /* Bir katman türünün her sekmesindeki ayar adları. Kopya üzerinde: layersPanel listeyi
     normalleştirip yeni nesne yazıyor, gerçek liste değişirse satırlardaki düğmeler eski nesneyi tutar. */
  function layerFields(layer) {
    const clone = JSON.parse(JSON.stringify(layer));
    // Boş görsel katmanında ayar adı yok; aranabilsin diye örnek öğe
    if (clone.kind === 'sprites') {
      clone.settings = { images: { enabled: true, items: [window.SV.imageItem({})] } };
    }
    harvest = [];
    try {
      layersPanel({ only: clone.id, list: [clone] });
      return harvest;
    } catch (e) {
      console.warn('Katman ayarları dizine alınamadı: ' + (e && e.message));
      return [];
    } finally {
      harvest = null;
    }
  }

  // Aramadan gelen ayarın sekmesi açık olsun
  function openLayerTab(id, tab) {
    const list = P().cfg().layers || [];
    const i = list.findIndex((l) => l && l.id === id);
    if (i >= 0) foldStates[layerKey(list[i], i) + '_tab'] = tab;
  }

  function layersPanel(view) {
    const el = P().el;
    const cfg = P().cfg();
    const nodes = [];
    const list = (view && view.list) || (Array.isArray(cfg.layers) ? cfg.layers : (cfg.layers = []));
    const rerender = () => P().apply();
    const only = view && view.only;
    const addOnly = !!(view && view.add);

    /* K1: when layer stack hides the Background card, surface the same
       WebGL→solid info notice here (non-blocking). */
    if (window.SVLayers
        && typeof window.SVLayers.isGradientWebGLFallback === 'function'
        && window.SVLayers.isGradientWebGLFallback()) {
      const note = el('div', {
        class: 'studio-note dim-hint',
        text: 'WebGL yok / desteklenmiyor: gradyan düz renge düştü',
      });
      note.setAttribute('data-sv-webgl-fallback-note', '1');
      nodes.push(note);
    }

    /* Arkaplan kartı yığın açıkken gizli; şeffaflık burada, listenin
       en üstünde tek bir anahtar. Pencere / yayın / Spout aynı ayarı
       kullanır ve tüm arkaplan katmanlarına işlenir. */
    const transparent = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        const v = e.target.checked;
        cfg.background = cfg.background || {};
        cfg.background.transparent = v;
        (cfg.layers || []).forEach((ly) => {
          if (ly && ly.kind === 'background') {
            ly.settings = ly.settings || {};
            ly.settings.background = Object.assign({}, ly.settings.background || {}, { transparent: v });
          }
        });
        P().push(true);
        rerender();
      },
    });
    transparent.checked = !!(cfg.background && cfg.background.transparent);
    nodes.push(attachPath(P().row('Şeffaf Arkaplan', el('label', { class: 'switch' }, [transparent, el('span', { class: 'track' })])), 'background.transparent'));
    if (transparent.checked) {
      nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Görselleştirici penceresi, yayın katmanı ve Spout/Syphon aynı anahtarı kullanır. Açık bir görselleştirici varsa pencereler bu ayara göre yeniden kurulur.' }));
      const cover = el('input', {
        type: 'checkbox',
        onchange: (e) => {
          cfg.background = cfg.background || {};
          cfg.background.coverTaskbar = !!e.target.checked;
          P().push(true);
          rerender();
        },
      });
      cover.checked = !!(cfg.background && cfg.background.coverTaskbar);
      nodes.push(attachPath(P().row('Tam Ekran (Görev Çubuğu Dahil)', el('label', { class: 'switch' }, [cover, el('span', { class: 'track' })])), 'background.coverTaskbar'));
      nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Kapalıyken görselleştirici Windows görev çubuğunun dışında kalır (çalışma alanı). Açıkken tüm ekranı — görev çubuğu dahil — kaplar. Yalnızca şeffaf arkaplanda gerekir; opak tam ekran zaten görev çubuğunu örter. Canlı uygulanır; pencere yeniden kurulmaz.' }));
      if (!cfg.background || cfg.background.type !== 'solid') {
        nodes.push(attachPath(miniSlider('Saydamlık Eşiği', () => {
          const v = cfg.background && cfg.background.transparentKey;
          return v == null ? 0.2 : v;
        }, (v) => {
          cfg.background = cfg.background || {};
          cfg.background.transparentKey = v;
          (cfg.layers || []).forEach((ly) => {
            if (ly && ly.kind === 'background') {
              ly.settings = ly.settings || {};
              ly.settings.background = Object.assign({}, ly.settings.background || {}, { transparentKey: v });
            }
          });
        }, { min: 0, max: 1, step: 0.01, percent: true }), 'background.transparentKey'));
      }
    }

    // Göçte arşivlenen katmanlar (#905): silinmedi, buradan geri gelir
    const archived = cfg.layerStack && cfg.layerStack.archivedLayers;
    if (Array.isArray(archived) && archived.length) {
      nodes.push(el('div', { class: 'studio-note', text: 'Bu sahnede eski sürümden kalan katmanlar arşivlendi. Arşivdekilere geçerseniz şu anki liste arşive gider; ikisi arasında kayıpsız gidip gelebilirsiniz.' }));
      nodes.push(el('button', {
        class: 'btn ghost small', type: 'button', icon: 'layers', text: 'Arşivdeki Katmanlara Geç',
        onclick: () => {
          window.SVLayers.swapArchived(cfg);
          rerender();
        },
      }));
    }

    if (only || addOnly) nodes.length = 0;
    if (!list.length && !addOnly) {
      // Son katman silinince liste boş kalır; düğme başlangıç listesini kurar
      nodes.push(
        el('div', { class: 'studio-note', text: 'Katman listesi boş. Listeyi oluşturursanız sahne arkaplan ve görselleştirici katmanlarıyla yeniden başlar, üzerine yenilerini ekleyebilirsiniz.' })
      );
      nodes.push(
        el('button', {
          class: 'btn primary layers-cta', type: 'button', icon: 'layers', text: 'Katman Listesini Oluştur',
          onclick: () => {
            window.SVLayers.rebuildStack(cfg);
            rerender();
          },
        })
      );
      return el('div', {}, nodes);
    }
    if (view && view.scene) return el('div', { class: 'layer-panel' }, nodes);

    /* KATMANLAR KAPALI GELİYOR (#622). Her katman bütün ayarlarıyla açık
       duruyordu: altı katmanlı gerçek bir sahnede kart 4.356 piksel boyundaydı
       ve Sahne kategorisindeki diğer kartlara ancak ekranın dört katı
       kaydırılarak ulaşılıyordu. Artık başlık satırı tür, kaynak, karışım ve
       saydamlığı özetliyor; ayarlar tıklanınca açılıyor ve açık olanlar
       hatırlanıyor (bu makinede, ayar dosyasında değil). */
    const openSet = layerOpenState();
    // Yeni eklenen katman açık gelsin: kullanıcı onu ayarlamak için ekledi
    const openNew = (ly) => {
      openSet.add(layerKey(ly, list.length - 1));
      saveLayerOpen(openSet);
      // Eklenen katman hemen denetçide açılsın
      if (window.SVSceneShell) window.SVSceneShell.select(ly.id, true);
    };
    const keys = list.map((ly, j) => layerKey(ly, j));
    const allOpen = keys.length > 0 && keys.every((k) => openSet.has(k));
    if (!only && !addOnly) nodes.push(el('div', { class: 'layer-toolbar' }, [
      el('span', { class: 'dim-hint', text: 'Liste çizim sırasının tersinde: en üstteki katman görüntüde de en üstte.' }),
      el('button', {
        class: 'btn ghost tiny', type: 'button',
        text: allOpen ? 'Tümünü Kapat' : 'Tümünü Aç',
        onclick: () => {
          keys.forEach((k) => { if (allOpen) openSet.delete(k); else openSet.add(k); });
          saveLayerOpen(openSet);
          rerender();
        },
      }),
    ]));

    for (let i = list.length - 1; i >= 0; i--) {
      if (addOnly) break;
      if (only && (!list[i] || list[i].id !== only)) continue;
      const raw = list[i];
      /* Yerinde normalize: nesne kimliği korunur. Yeni nesne yazmak, denetçinin ve satırların
         elinde tuttuğu katmanı listeden koparıyordu; ad değişikliği ve Kaldır boşa gidiyordu. */
      const l = raw && typeof raw === 'object' ? Object.assign(raw, window.SVLayers.normalizeLayer(raw)) : (list[i] = window.SVLayers.normalizeLayer(raw));
      const typeOpts = typeOptionsFor(l.kind);
      const typeLabel = (typeOpts.find(([v]) => v === l.type) || [null, l.type])[1];
      const kindLabel = LAYER_KIND_LABELS.find(([k]) => k === l.kind)[1];
      const key = layerKey(l, i);
      const open = (only || openSet.has(key)) && !l.locked;

      const enable = el('input', {
        type: 'checkbox',
        onchange: (e) => { l.enabled = e.target.checked; rerender(); },
      });
      enable.checked = l.enabled !== false;

      /* Solo / sessiz / kilit üçlüsü.

         Üçü de bir kompozitörde beklenen ama farklı işler yapan davranışlar:
         solo diğerlerini geri alınabilir biçimde susturur, sessiz katmanı
         ayarlarını kaybetmeden gizler, kilit kazara düzenlemeyi engeller. */
      const flagBtn = (fkey, label, title, cls, icon) => el('button', {
        class: 'btn ghost tiny flagbtn' + (l[fkey] ? ' on ' + cls : ''),
        type: 'button', text: icon ? '' : label, icon, title,
        onclick: () => { l[fkey] = !l[fkey]; rerender(); },
      });
      const flags = el('span', { class: 'layer-flags' }, [
        flagBtn('solo', 'S', 'Solo — yalnızca solo katmanlar çizilir', 'solo'),
        flagBtn('muted', 'M', 'Sessiz — katmanı ayarlarını kaybetmeden gizler', 'mute'),
        flagBtn('locked', '', 'Kilit — kazara düzenlemeyi engeller', 'lock', 'lock'),
        el('label', { class: 'switch small', title: 'Katmanı aç/kapat' }, [enable, el('span', { class: 'track' })]),
      ]);

      // Başlıktaki özet: ne çiziliyor ve nasıl biniyor
      const bits = [];
      if (l.name && l.name !== kindLabel) bits.push(tr(kindLabel));
      if (typeOpts.length && typeLabel && tr(typeLabel) !== tr(l.name || kindLabel)) bits.push(tr(typeLabel));
      if (l.kind === 'input' && window.SVSourceLayers) {
        const sn = window.SVSourceLayers.normalizeInput(l.settings && l.settings.input).sender;
        if (sn) bits.push(sn);
      }
      if (l.kind === 'web' && window.SVSourceLayers) {
        const ur = window.SVSourceLayers.checkUrl(window.SVSourceLayers.normalizeWeb(l.settings && l.settings.web).url);
        if (ur.ok) bits.push(ur.host);
      }
      if (l.kind !== 'logo') {
        if (l.blend && l.blend !== 'normal') {
          const b = BLEND_LABELS.find(([v]) => v === l.blend);
          bits.push(tr(b ? b[1] : l.blend));
        }
        if (typeof l.opacity === 'number' && l.opacity < 0.995) bits.push('%' + Math.round(l.opacity * 100));
      }
      const toggle = () => {
        if (l.locked) return;
        if (openSet.has(key)) openSet.delete(key); else openSet.add(key);
        saveLayerOpen(openSet);
        rerender();
      };
      const kids = only ? [] : [layerHead(list, i, l, tr(l.name || kindLabel), bits.join(' · '), flags, open, toggle, rerender)];

      if (l.locked) {
        kids.push(el('div', { class: 'layer-body locked' }, [
          el('div', { class: 'studio-note dim-hint', text: 'Katman kilitli. Düzenlemek için kilidi açın.' }),
        ]));
        nodes.push(el('div', { class: 'stack-item layer locked', 'data-id': l.id }, kids));
        continue;
      }
      if (!open) {
        nodes.push(el('div', { class: 'stack-item layer', 'data-id': l.id }, kids));
        continue;
      }

      const body = [];
      if (typeOpts.length) {
        body.push(miniSelect('Kaynak', typeOpts, () => l.type, (v) => { l.type = v; }, rerender));
      }
      if (l.type === 'custom') {
        const presets = window.SVPresets
          .byKind(l.kind === 'background' ? 'background' : 'visualizer')
          .filter((p) => p.engine === 'shader')
          .map((p) => [p.id, p.name]);
        /* Katmanın preseti silinmişse katman hiçbir şey çizmiyor; eskiden
           seçici sessizce listenin ilkini gösteriyordu. */
        if (l.presetId && !presets.some((p) => p[0] === l.presetId)) {
          body.push(el('div', { class: 'studio-note media-fault', text: 'Bu katmanın Studio preseti silinmiş; katman boş çiziliyor. Listeden başka bir preset seçin.' }));
        }
        if (presets.length) {
          body.push(miniSelect('Studio Preseti', presets, () => l.presetId || presets[0][0], (v) => { l.presetId = v; }, rerender));
          if (window.SVStudio) body.push(...window.SVStudio.presetParams(l.presetId || presets[0][0]));
        } else {
          body.push(el('div', { class: 'studio-note', text: 'Henüz Studio preseti yok.' }));
        }
        // sv_media / iChannel3 (#875): kamera ve videodan başka her katman da okunabilir
        const others = otherLayers(l);
        if (others.length) {
          body.push(miniSelect('Görüntü Girişi', [['', 'Otomatik (ilk medya katmanı)']].concat(others), () => l.shaderInput || '',
            (v) => { if (v) l.shaderInput = v; else delete l.shaderInput; }));
        }
      }

      /* Katmanın kendi ayarları.

         Medya ve logo katmanları eskiden yalnızca bir satır başlıktan
         ibaretti; ayarları başka kartlarda duruyordu ve katmana bakan
         kullanıcı neyin çizildiğini göremiyordu. Artık kaynak buradan
         seçiliyor, seçili dosyanın adı ve küçük bir ön izlemesi burada
         görünüyor. */
      body.push.apply(body, layerOwnSettings(l, rerender));

      /* Denetçide karışım en üstte, kaynak ilk sekmede (#905). */
      const sourceKids = only ? body.splice(0, body.length) : null;
      if (l.kind !== 'logo') {
        body.push(miniSelect('Karışım', BLEND_LABELS, () => l.blend, (v) => { l.blend = v; }, undefined, 'normal'));
        body.push(miniSlider('Saydamlık', () => l.opacity, (v) => { l.opacity = v; }, { min: 0, max: 1, step: 0.01, percent: true, def: 1}));
      }

      const tabs = [
        {
          key: 'transform', label: 'Dönüşüm',
          build: () => {
            const transKids = [
              miniSlider('Ölçek', () => l.transform.scale, (v) => { l.transform.scale = v; }, { min: 0.2, max: 3, step: 0.01, def: 1 }),
              miniSlider('Dönüş', () => l.transform.rotate, (v) => { l.transform.rotate = v; }, { min: -180, max: 180, step: 1, fmt: (v) => Math.round(v) + '°', def: 0 }),
            ];
            if (l.kind !== 'logo') {
              transKids.push(
                miniSlider('Yatay Konum', () => l.transform.x, (v) => { l.transform.x = v; }, { min: -1, max: 1, step: 0.005, percent: true, def: 0 }),
                miniSlider('Dikey Konum', () => l.transform.y, (v) => { l.transform.y = v; }, { min: -1, max: 1, step: 0.005, percent: true, def: 0 })

              );
            }
            transKids.push(
              miniToggle('Yatay Aynala', () => l.transform.flipX, (v) => { l.transform.flipX = v; }, null, { def: false }),
              miniToggle('Dikey Aynala', () => l.transform.flipY, (v) => { l.transform.flipY = v; }, null, { def: false })
            );
            return transKids;
          },
        },
        {
          key: 'audio', label: 'Sese Tepki',
          build: () => [
            miniSelect('Bant', BAND_LABELS, () => l.audio.band, (v) => { l.audio.band = v; }),
            miniSlider('Ses → Saydamlık', () => l.audio.opacity, (v) => { l.audio.opacity = v; }, { min: 0, max: 1, step: 0.02, percent: true, def: 0 }),
            miniSlider('Ses → Ölçek', () => l.audio.scale, (v) => { l.audio.scale = v; }, { min: 0, max: 1, step: 0.02, percent: true, def: 0 }),
            miniSlider('Ses → Dönüş', () => l.audio.rotate, (v) => { l.audio.rotate = v; }, { min: 0, max: 1, step: 0.02, percent: true, def: 0 }),
          ],
        },
        {
          key: 'mask', label: 'Maske',
          build: () => {
            l.mask = l.mask || { type: 'none' };
            const m = l.mask;
            const out = [miniSelect('Şekil', MASK_LABELS, () => m.type || 'none', (v) => { m.type = v; }, rerender)];
            if (m.type && m.type !== 'none') {
              if (m.type === 'layer') {
                const others = list.filter((x, j) => j !== i && x.id).map((x) => [x.id, x.name || x.kind]);
                out.push(others.length
                  ? miniSelect('Kaynak Katman', others, () => m.from || others[0][0], (v) => { m.from = v; })
                  : el('div', { class: 'studio-note', text: 'Maske için başka katman yok.' }));
              } else {
                out.push(miniSlider('Yatay', () => (m.x == null ? 0.5 : m.x), (v) => { m.x = v; }, { min: -0.2, max: 1.2, step: 0.005, percent: true, def: 0.5 }));
                out.push(miniSlider('Dikey', () => (m.y == null ? 0.5 : m.y), (v) => { m.y = v; }, { min: -0.2, max: 1.2, step: 0.005, percent: true, def: 0.5 }));
                out.push(miniSlider('Genişlik', () => (m.w == null ? 0.6 : m.w), (v) => { m.w = v; }, { min: 0.02, max: 2, step: 0.01, percent: true, def: 0.6 }));
                out.push(miniSlider('Yükseklik', () => (m.h == null ? 0.6 : m.h), (v) => { m.h = v; }, { min: 0.02, max: 2, step: 0.01, percent: true, def: 0.6 }));
                if (m.type === 'linear') {
                  out.push(miniSlider('Açı', () => m.angle || 0, (v) => { m.angle = v; }, { min: 0, max: 1, step: 0.005, def: 0 }));
                }
              }
              out.push(miniSlider('Yumuşaklık', () => (m.feather == null ? 0.1 : m.feather), (v) => { m.feather = v; }, { min: 0, max: 1, step: 0.01, percent: true, def: 0.1 }));
              out.push(miniToggle('Tersine Çevir', () => !!m.invert, (v) => { m.invert = v; }));
            }
            out.push(el('div', { class: 'studio-note dim-hint', text: 'Maske katmanın kendi tuvaline uygulanır; dönüşümle birlikte hareket etmez ve karışım modundan bağımsızdır. Shader tabanlı katmanlarda (Studio, gradyan) 2B maske uygulanamaz.' }));
            return out;
          },
        },
        {
          key: 'fx', label: 'Katman Efektleri',
          build: () => {
            l.postfx = Array.isArray(l.postfx) ? l.postfx : [];
            const FX = window.SVPostFX;
            const out = [];
            l.postfx.forEach((f, fi) => {
              const def = FX && FX.EFFECTS[f.type];
              out.push(el('div', { class: 'row layer-fx-head' }, [
                el('span', { class: 'lbl', text: (fi + 1) + '. ' + (def ? def.label : f.type) }),
                el('button', {
                  class: 'btn ghost tiny danger', type: 'button', icon: 'x',
                  onclick: () => { l.postfx.splice(fi, 1); rerender(); },
                }),
              ]));
              if (def) {
                if (def.listens) {
                  f.audioBand = f.audioBand || 'level';
                  out.push(miniSelect('Dinlenen Bant', BAND_LABELS, () => f.audioBand || 'level', (v) => { f.audioBand = v; }));
                }
                for (const p of def.params || []) {
                  f.params = f.params || {};
                  if (f.params[p.name] == null) f.params[p.name] = p.default;
                  out.push(miniSlider(p.label, () => f.params[p.name], (v) => { f.params[p.name] = v; }, {
                    min: p.min, max: p.max, step: p.step, def: p.default,
                  }));
                }
                if (def.hint) out.push(el('div', { class: 'studio-note dim-hint', text: tr(def.hint) }));
                if (def.lutFile) out.push(lutFileRow(f, rerender));
                if (def.layerMap) out.push(mapLayerRow(f, l));
                /* Efekt zinciriyle aynı bağ: motor zaten fx.audio ve audioBand okuyor. */
                if (def.audio && def.audio.length) {
                  f.audio = f.audio || {};
                  out.push(foldable('Sese Bağla', () => {
                    const audioKids = [];
                    if (!def.listens) audioKids.push(miniSelect('Bant', BAND_LABELS, () => f.audioBand || 'bass', (v) => { f.audioBand = v; }));
                    for (const name of def.audio) {
                      const p = (def.params || []).find((x) => x.name === name);
                      if (!p) continue;
                      audioKids.push(miniSlider(p.label + ' ← ses', () => f.audio[name] || 0, (v) => { f.audio[name] = v; }, {
                        min: 0, max: 1, step: 0.02, percent: true, def: 0,
                      }));
                    }
                    return audioKids;
                  }, 'fxaudio:' + (l.id || i) + ':' + fi));
                }
              }
            });
            const sel = el('select', { class: 'p-in', 'aria-label': tr('Ekle') });
            sel.appendChild(el('option', { value: '', text: '— efekt ekle —' }));
            if (FX) FX.EFFECT_IDS.forEach((id) => sel.appendChild(el('option', { value: id, text: FX.EFFECTS[id].label })));
            sel.onchange = (ev) => {
              const id = ev.target.value;
              if (!id) return;
              l.postfx.push(FX.defaultChainEntry(id));
              rerender();
            };
            out.push(P().row('Ekle', sel));
            out.push(el('div', { class: 'studio-note dim-hint', text: 'Bu zincir yalnızca bu katmana uygulanır; sahnenin geneline uygulanan Efekt Zinciri sekmesinden bağımsızdır.' }));
            return out;
          },
        },
        {
          key: 'group', label: 'Grup ve Fader',
          build: () => [
            P().row('Grup', el('input', {
              class: 'p-in', type: 'text', value: l.group || '', placeholder: 'grup adı (boş = gruplanmamış)',
              oninput: (ev) => { l.group = ev.target.value; P().push(false); },
            })),
            miniSelect('Fader Eğrisi', [['linear', 'Doğrusal'], ['exp', 'Üstel'], ['log', 'Logaritmik']],
              () => l.opacityCurve || 'linear', (v) => { l.opacityCurve = v; }),
            el('div', { class: 'studio-note dim-hint', text: 'Aynı gruptaki katmanlar Gruplar sekmesindeki tek fader ile birlikte kısılır. Doğrusal bir fader görsel olarak doğrusal davranmaz; üstel eğri gerçek bir kısma hissi verir.' }),
          ],
        },
      ];
      if (l.kind === 'visualizer' && MC().is('visualizer', l.type, 'bands')) {
        tabs.splice(2, 0, { key: 'spectrum', label: 'Tayf Ölçümü', build: () => spectrumKids(l, rerender) });
      }
      if (l.kind === 'nowplaying' || (l.kind === 'visualizer' && l.type === 'nowplaying')) {
        const cfgNp = P().cfg();
        tabs.splice(1, 0,
          { key: 'type', label: 'Yazı', build: () => nowplayingTypeKids(l, cfgNp, rerender) },
          { key: 'motion', label: 'Hareket', build: () => nowplayingMotionKids(l, cfgNp) });
        const audioNp = tabs.find((t) => t.key === 'audio');
        const prevNp = audioNp.build;
        audioNp.build = () => prevNp().concat(nowplayingAudioKids(l, cfgNp));
      } else if (l.kind === 'visualizer' && l.type === 'text' && l.settings && l.settings.text) {
        const txt = l.settings.text;
        tabs.splice(1, 0,
          { key: 'type', label: 'Yazı', build: () => textTypeKids(txt) },
          { key: 'motion', label: 'Hareket', build: () => textMotionKids(txt) });
        /* Kütüphane kendi katlanır başlığını taşımasın; Yazı ile aynı şeritte dursun. */
        if ((txt.source || 'static') === 'lyrics' && nowPlayingPlatform()
          && window.SVLyricsLibUi && window.SVLyricsLibUi.library) {
          tabs.splice(2, 0, {
            key: 'lyricslib', label: 'Söz Kütüphanesi',
            build: () => window.SVLyricsLibUi.library({ txt, rerender }),
          });
        }
        const audioTx = tabs.find((t) => t.key === 'audio');
        const prevTx = audioTx.build;
        audioTx.build = () => prevTx().concat(textAudioKids(txt, rerender));
      }
      if (l.kind === 'media' || l.kind === 'logo' || l.kind === 'sprites') {
        const audioOwn = tabs.find((t) => t.key === 'audio');
        const prevOwn = audioOwn.build;
        audioOwn.build = () => prevOwn().concat(l.kind === 'media' ? mediaAudioKids(l, rerender) : l.kind === 'logo' ? logoAudioKids(l) : spriteAudioKids(l));
      }
      if (only) tabs.unshift({ key: 'source', label: 'Kaynak', build: () => sourceKids });
      // Tür / kaynak değişince açılması istenen sekme (ör. söze çevirince Söz Kütüphanesi)
      if (pendingTab && tabs.some((t) => t.key === pendingTab)) {
        foldStates[key + '_tab'] = pendingTab;
        pendingTab = '';
      }
      body.push.apply(body, layerTabs(key, tabs, !!only));

      // ---- Kopyala / çoğalt ----
      body.push(el('div', { class: 'layer-foot' }, [
        el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'copy', text: 'Çoğalt',
          onclick: () => {
            const copy = JSON.parse(JSON.stringify(l));
            copy.id = null;
            copy.name = (l.name || l.kind) + ' (kopya)';
            copy.solo = false;
            const made = window.SVLayers.normalizeLayer(copy);
            list.splice(i + 1, 0, made);
            openSet.add(layerKey(made, i + 1));
            saveLayerOpen(openSet);
            rerender();
          },
        }),
        el('button', {
          class: 'btn ghost tiny', type: 'button', icon: 'copy', text: 'Kopyala',
          title: 'Katmanı panoya al; başka bir sahnede yapıştırılabilir',
          onclick: () => {
            clipboard = JSON.parse(JSON.stringify(l));
            P().toast('Katman kopyalandı.');
          },
        }),
      ]));

      kids.push(el('div', { class: 'layer-body' }, body));
      nodes.push(el('div', { class: 'stack-item layer open', 'data-id': l.id }, kids));
    }

    if (only) return el('div', { class: 'layer-panel' }, nodes);

    // Ekleme menüsü
    const addRow = el('div', { class: 'add-row' });
    /* Spout/Syphon girişi yalnız Windows ve macOS'ta; bileşen yüklenemediyse
       düğme de yok. Durum bilinmeden önce platforma göre karar verilir. */
    if (!sourcesAvail) loadSourcesAvail().then((av) => { if (av && !av.input) rerender(); });
    const inputOk = sourcesAvail ? !!sourcesAvail.input : (isWindowsPlatform() || isMacPlatform());
    LAYER_KIND_LABELS.forEach(([kind, label]) => {
      if (kind === 'input' && !inputOk) return;
      addRow.appendChild(
        el('button', {
          class: 'btn ghost small', type: 'button', icon: ADD_ICONS[kind] || 'plus', text: label,
          onclick: () => {
            let made;
            if (kind === 'nowplaying' && window.SVLayers.makeNowPlayingLayer) {
              made = window.SVLayers.makeNowPlayingLayer({ name: label });
            } else {
              const opts = typeOptionsFor(kind);
              made = window.SVLayers.normalizeLayer({
                kind,
                name: label,
                type: opts.length ? opts[0][0] : 'back',
              });
            }
            if (kind === 'visualizer') seedFactoryVisualizer(made);
            if (kind === 'background') seedFactoryBackground(made);
            list.push(made);
            openNew(made);
            rerender();
          },
        })
      );
      if (kind === 'visualizer') {
        addRow.appendChild(milkdropAddButton(cfg, list, openNew, rerender));
        addRow.appendChild(studioAddButton(cfg, list, openNew, rerender));
      }
    });
    TEXT_ADD_PRESETS.forEach((preset) => {
      addRow.appendChild(
        el('button', {
          class: 'btn ghost small', type: 'button', icon: TEXT_ADD_ICONS[preset.spec && preset.spec.source] || 'text', text: preset.label,
          onclick: () => {
            const layer = window.SVLayers.makeTextLayer
              ? window.SVLayers.makeTextLayer(preset.spec.source === 'lyrics' ? Object.assign({}, preset.spec, { lyricsFollow: nowPlayingPlatform() }) : preset.spec)
              : window.SVLayers.normalizeLayer({
                name: preset.spec.name,
                kind: 'visualizer',
                type: 'text',
                settings: {
                  text: Object.assign({ enabled: true }, preset.spec, { name: undefined }),
                },
              });
            list.push(layer);
            openNew(layer);
            rerender();
          },
        })
      );
    });
    // Şekil katmanı (#1177): alt bant çubuğuyla başlar
    addRow.appendChild(el('button', {
      class: 'btn ghost small', type: 'button', icon: 'ellipse', text: 'Şekil',
      onclick: () => {
        const SH = window.SVShapes;
        const layer = window.SVLayers.normalizeLayer({
          name: 'Şekil', kind: 'visualizer', type: 'shape',
          settings: { shape: { items: SH ? [SH.makeShape('rect', { x: 0.5, y: 0.82, w: 1.1, h: 0.12, radius: 0.35, fill: 'linear', gradAngle: 0, shadowBlur: 0.02 })] : [] } },
        });
        list.push(layer);
        openNew(layer);
        rerender();
      },
    }));
    /* Çizim Yolu: görselleştirici türü ama tür listesinde aranmasın diye burada da.
       Kart şekil seçici ve çizim alanıyla açılır. */
    addRow.appendChild(el('button', {
      class: 'btn ghost small', type: 'button', icon: 'pencil', text: 'Çizim Yolu', 'data-add': 'pathviz',
      onclick: () => {
        const layer = window.SVLayers.normalizeLayer({ name: 'Çizim Yolu', kind: 'visualizer', type: 'pathviz' });
        seedFactoryVisualizer(layer);
        list.push(layer);
        openNew(layer);
        rerender();
      },
    }));
    // Logo Topu: ortası boş gelir, kart logo seçiciyle açılır
    addRow.appendChild(el('button', {
      class: 'btn ghost small', type: 'button', icon: 'target', text: 'Logo Topu', 'data-add': 'logoorb',
      onclick: () => {
        const layer = window.SVLayers.normalizeLayer({
          name: 'Logo Topu', kind: 'visualizer', type: 'logoorb',
          settings: { logo: { enabled: true, source: 'manual', src: '', libraryId: '', kind: '' } },
        });
        seedFactoryVisualizer(layer);
        list.push(layer);
        openNew(layer);
        rerender();
      },
    }));
    if (clipboard) {
      addRow.appendChild(el('button', {
        class: 'btn ghost small', type: 'button', icon: 'paste', text: 'Yapıştır',
        onclick: () => {
          const copy = JSON.parse(JSON.stringify(clipboard));
          copy.id = null;
          copy.solo = false;
          const made = window.SVLayers.normalizeLayer(copy);
          list.push(made);
          openNew(made);
          rerender();
        },
      }));
    }
    if (addOnly) return addRow;
    nodes.push(addRow);

    nodes.push(
      el('button', {
        class: 'btn ghost small', type: 'button', icon: 'reset', text: 'Katmanları Sıfırla',
        title: 'Listeyi arkaplan ve görselleştirici katmanlarına döndürür',
        onclick: async () => {
          if (!(await P().confirm('Katman listesi sıfırlanacak. Sahne arkaplan ve görselleştirici katmanlarıyla yeniden başlayacak.', { danger: true, okText: 'Sıfırla' }))) return;
          window.SVLayers.rebuildStack(cfg);
          rerender();
        },
      })
    );

    return el('div', { class: 'layer-panel' }, nodes);
  }

  // ==========================================================================
  // EFEKT ZİNCİRİ
  // ==========================================================================
  /* 3B LUT efektinin dosya satırı: .cube seç, adı göster, kaldır. Dosya
     tarayıcıda okunur (FileReader); ana sürece ya da diske yazılmaz. Tablo
     src/shared/lut.js ile paketlenip efekt girdisinin `lut` alanına konur,
     böylece sahneyle birlikte kaydedilir ve dışa aktarımda da aynı çıkar. */
  const LUT_ERRORS = {
    empty: 'Dosya boş.',
    tooLarge: 'Dosya çok büyük.',
    noSize: 'LUT_3D_SIZE satırı bulunamadı.',
    badSize: 'LUT boyutu desteklenmiyor.',
    lut1d: '1B LUT desteklenmiyor; 3B .cube dosyası seçin.',
    badRow: 'Veri satırı okunamadı.',
    tooManyRows: 'Dosyada beklenenden fazla satır var.',
    tooFewRows: 'Dosyada beklenenden az satır var.',
    badDomain: 'DOMAIN_MIN/MAX satırı okunamadı.',
    domain: 'Yalnız 0..1 giriş aralıklı LUT desteklenir.',
  };
  // Görüntüsü okunabilecek öteki katmanlar: [id, ad]
  function otherLayers(self) {
    const list = P().cfg().layers;
    return (Array.isArray(list) ? list : []).filter((x) => x && x.id && x !== self && !(self && x.id === self.id)).map((x) => [x.id, x.name || x.kind]);
  }
  // Katmandan Bükme'nin harita katmanı (#350)
  function mapLayerRow(fx, self) {
    const others = otherLayers(self);
    if (!others.length) return P().el('div', { class: 'studio-note', text: 'Harita için başka katman yok.' });
    return miniSelect('Harita Katmanı', [['', '— seç —']].concat(others), () => fx.mapLayer || '', (v) => { if (v) fx.mapLayer = v; else delete fx.mapLayer; });
  }

  function lutFileRow(fx, rerender) {
    const el = P().el;
    const L = window.SVLut;
    const name = fx.lut && L && L.validPacked(fx.lut)
      ? (fx.lut.name || 'LUT') + ' · ' + fx.lut.size + '³'
      : tr('LUT yüklenmedi: görüntü değişmez');
    const input = el('input', {
      type: 'file', accept: '.cube', style: 'display:none',
      onchange: (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f || !L) return;
        if (f.size > L.MAX_TEXT) {
          if (P().toast) P().toast(tr('LUT okunamadı') + ': ' + tr(LUT_ERRORS.tooLarge));
          return;
        }
        const rd = new FileReader();
        rd.onload = () => {
          const r = L.parseCube(String(rd.result || ''));
          if (!r.ok) {
            if (P().toast) P().toast(tr('LUT okunamadı') + ': ' + tr(LUT_ERRORS[r.error] || r.error));
            return;
          }
          fx.lut = L.pack(r, f.name.replace(/\.cube$/i, ''));
          rerender();
        };
        rd.readAsText(f);
      },
    });
    return el('div', { class: 'ctrl' }, [
      el('label', { class: 'lbl', text: tr('LUT Dosyası') }),
      el('div', { class: 'row sv-btn-row' }, [
        el('span', { class: 'val', text: name }),
        input,
        el('button', { class: 'btn small', type: 'button', text: tr('.cube Yükle'), onclick: () => input.click() }),
        fx.lut ? el('button', { class: 'btn ghost small', type: 'button', text: tr('Kaldır'), onclick: () => { delete fx.lut; rerender(); } }) : null,
      ].filter(Boolean)),
    ]);
  }

  function effectsPanel() {
    const el = P().el;
    const cfg = P().cfg();
    const FX = window.SVPostFX;
    const nodes = [];
    const list = Array.isArray(cfg.postfx) ? cfg.postfx : (cfg.postfx = []);
    const rerender = () => P().apply();

    if (!list.length) {
      nodes.push(el('div', { class: 'studio-note', text: 'Zincir boşken sahne doğrudan kompozit edilir; hiçbir ek maliyet yoktur. Efekt eklediğinizde sahne tek yüzeye birleştirilip GPU\'da işlenir ve efektler dışa aktarımda da aynı sırayla uygulanır.' }));
    }

    list.forEach((fx, i) => {
      const def = FX.EFFECTS[fx.type];
      if (!def) return;
      fx.params = fx.params || {};
      fx.audio = fx.audio || {};

      const enable = el('input', {
        type: 'checkbox',
        onchange: (e) => { fx.enabled = e.target.checked; rerender(); },
      });
      enable.checked = fx.enabled !== false;
      const enableBox = el('label', { class: 'switch small', title: 'Efekti aç/kapat' }, [enable, el('span', { class: 'track' })]);

      const kids = [itemHeader(list, i, (i + 1) + '. ' + def.label, rerender, enableBox)];

      if (def.listens) {
        fx.audioBand = fx.audioBand || 'level';
        kids.push(miniSelect('Dinlenen Bant', BAND_LABELS, () => fx.audioBand || 'level', (v) => { fx.audioBand = v; }));
      }
      for (const p of def.params) {
        if (fx.params[p.name] == null) fx.params[p.name] = p.default;
        kids.push(
          miniSlider(p.label, () => fx.params[p.name], (v) => { fx.params[p.name] = v; }, {
            min: p.min, max: p.max, step: p.step, def: p.default,
            fmt: (v) => (p.step >= 1 ? String(Math.round(v)) : (+v).toFixed(3)),
          })
        );
      }
      if (def.hint) kids.push(el('div', { class: 'studio-note dim-hint', text: tr(def.hint) }));

      if (def.lutFile) kids.push(lutFileRow(fx, rerender));
      if (def.layerMap) kids.push(mapLayerRow(fx, null));

      if (def.audio && def.audio.length) {
        kids.push(
          foldable('Sese Bağla', () => {
            const out = [];
            if (!def.listens) out.push(miniSelect('Bant', BAND_LABELS, () => fx.audioBand || 'bass', (v) => { fx.audioBand = v; }));
            for (const name of def.audio) {
              const p = def.params.find((x) => x.name === name);
              if (!p) continue;
              out.push(
                miniSlider(p.label + ' ← ses', () => fx.audio[name] || 0, (v) => { fx.audio[name] = v; }, {
                  min: 0, max: 1, step: 0.02, percent: true, def: 0,
                })
              );
            }
            return out;
          })
        );
      }

      nodes.push(el('div', { class: 'stack-item' }, kids));
    });

    const addSel = el('select', {
      class: 'p-in',
      'aria-label': tr('Yeni Efekt'),
      onchange: (e) => {
        if (!e.target.value) return;
        list.push(FX.defaultChainEntry(e.target.value));
        rerender();
      },
    });
    addSel.appendChild(el('option', { value: '', text: '+ Efekt ekle…' }));
    FX.EFFECT_IDS.forEach((id) => addSel.appendChild(el('option', { value: id, text: FX.EFFECTS[id].label })));
    nodes.push(P().row('Yeni Efekt', addSel));

    return el('div', { class: 'fx-panel' }, nodes);
  }

  // ==========================================================================
  // 3B GEOMETRİ
  // ==========================================================================
  const FAMILY_LABELS = [
    ['surface', 'Yüzey'],
    ['curve3d', 'Uzay Eğrisi'],
    ['curve2d', 'Düzlem Eğrisi'],
    ['attractor', 'Çekici'],
    ['solid', 'Katı'],
    ['model', 'Model'],
  ];
  const MATERIAL_LABELS = [['classic', 'Klasik'], ['matte', 'Mat'], ['metal', 'Metal'], ['glass', 'Cam'], ['toon', 'Çizgi Film'], ['emissive', 'Işıyan']];
  const COPY_LAYOUTS = [['ring', 'Halka'], ['grid', 'Izgara'], ['line', 'Çizgi'], ['sphere', 'Küre Yüzeyi'], ['spiral', 'Sarmal']];
  const OBJ_ERRORS = { size: 'Dosya çok büyük.', empty: 'Dosyada yüzey bulunamadı.', flat: 'Modelin boyutu yok.' };
  const RENDER_LABELS = [['surface', 'Yüzey'], ['wireframe', 'Tel Kafes'], ['points', 'Nokta']];
  const DEFORM_LABELS = [['normal', 'Normal Yönünde'], ['radial', 'Işınsal'], ['vertical', 'Dikey'], ['collapse', 'Çökme']];
  const COLOR_LABELS = [['palette', 'Palet'], ['depth', 'Derinlik'], ['normal', 'Normal'], ['spectrum', 'Spektrum']];

  /* OBJ satırı (#333): dosya tarayıcıda okunur, sadeleştirilmiş ağ sahneye konur
     (shared/obj-model.js); dosya sonradan silinse de sahne çizilir. */
  function modelRow(g, rerender) {
    const el = P().el, O = window.SVObjModel, m = O && O.valid(g.model) ? g.model : null;
    const input = el('input', {
      type: 'file', accept: '.obj', style: 'display:none',
      onchange: (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f || !O) return;
        const fail = (code) => P().toast(tr('Model okunamadı') + ': ' + tr(OBJ_ERRORS[code] || OBJ_ERRORS.empty), 'warn');
        if (f.size > O.MAX_BYTES) { fail('size'); return; }
        const rd = new FileReader();
        rd.onload = () => {
          const r = O.pack(String(rd.result || ''), f.name.replace(/\.obj$/i, ''));
          if (!r.ok) { fail(r.error); return; }
          g.model = r.model;
          rerender();
        };
        rd.onerror = () => fail('empty');
        rd.readAsText(f);
      },
    });
    const nf = (n) => Number(n).toLocaleString(window.SVI18n && window.SVI18n.isEnglish && window.SVI18n.isEnglish() ? 'en' : 'tr');
    return el('div', { class: 'ctrl geo-model' }, [
      el('label', { class: 'lbl', text: tr('Model Dosyası') }),
      el('div', { class: 'geo-model-name', 'data-no-i18n': '', text: m ? m.name + ' · ' + nf(m.tris) + ' ' + tr('üçgen') : tr('Model yüklenmedi') }),
      el('div', { class: 'geo-model-btns' }, [
        input,
        el('button', { class: 'btn small', type: 'button', text: tr('OBJ Yükle'), onclick: () => input.click() }),
        m ? el('button', { class: 'btn ghost small', type: 'button', text: tr('Kaldır'), onclick: () => { g.model = null; rerender(); } }) : null,
      ].filter(Boolean)),
      m && m.source > O.MAX_TRIS ? el('div', { class: 'studio-note dim-hint', text: 'Model akıcı çizilsin diye sadeleştirildi.' }) : null,
    ].filter(Boolean));
  }

  function geometryPanel() {
    const el = P().el;
    const cfg = P().cfg();
    const g = cfg.geometry;
    const nodes = [];
    const rerender = () => P().apply();

    nodes.push(
      P().segment('Aile', 'geometry.family', FAMILY_LABELS.map(([v, l]) => ({ value: v, label: l })), { rebuild: true })
    );

    /* Katalog iki kaynaktan geliyor: parametrik formüller ve katı geometri
       ailesi. Panel ikisi arasında ayrım yapmaz. */
    const isModel = g.family === 'model';
    const full = window.SVFormulas.catalog()
      .concat(window.SVSolids ? window.SVSolids.catalog() : []);
    const cat = full.filter((e) => e.family === g.family);
    if (isModel) nodes.push(modelRow(g, rerender));
    if (!isModel && !cat.length) return el('div', { class: 'studio-note', text: 'Bu ailede formül yok.' });
    if (!isModel && !cat.some((e) => e.key === g.formula)) {
      g.formula = cat[0].key;
      g.params = {};
    }
    if (!isModel) nodes.push(
      miniSelect('Formül', cat.map((e) => [e.key, e.label]), () => g.formula, (v) => { g.formula = v; g.params = {}; }, rerender)
    );

    const active = cat.find((e) => e.key === g.formula);
    if (g.family === 'solid') {
      nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Katı geometri ağı bir kez kurulup GPU\'da kalır; sese bağlı bozulma vertex shader\'da yapılır. Nokta bulutu üreten şekillerde (IFS) çizim kipi otomatik olarak nokta olur.' }));
    }
    if (active) {
      // Formülün kendi parametreleri — tanımdan otomatik üretilir
      if (active.params.length) {
        g.params = g.params || {};
        for (const p of active.params) {
          if (g.params[p.name] == null) g.params[p.name] = p.default;
          nodes.push(
            miniSlider(p.label, () => g.params[p.name], (v) => { g.params[p.name] = v; }, {
              min: p.min, max: p.max, step: p.step, def: p.default,
              fmt: (v) => (p.step >= 1 ? String(Math.round(v)) : (+v).toFixed(3)),
            })
          );
        }
      }
    }

    nodes.push(P().segment('Çizim', 'geometry.render', RENDER_LABELS.map(([v, l]) => ({ value: v, label: l }))));
    if (!isModel) nodes.push(P().slider('Çözünürlük', 'geometry.resolution', { step: 1, fmt: (v) => String(Math.round(v)) }));
    nodes.push(P().slider('Sese Bağlı Bozulma', 'geometry.deform', { step: 0.01 }));
    nodes.push(miniSelect('Bozulma Kipi', DEFORM_LABELS, () => g.deformMode, (v) => { g.deformMode = v; }));
    nodes.push(miniSelect('Renklendirme', COLOR_LABELS, () => g.colorMode, (v) => { g.colorMode = v; }));

    nodes.push(
      foldable('Kamera ve Görünüm', () => [
        P().slider('Dönüş Hızı', 'geometry.spin', { step: 0.01 }),
        P().slider('Eğim', 'geometry.tilt', { step: 0.01 }),
        P().slider('Yakınlaşma', 'geometry.zoom', { step: 0.02 }),
        P().slider('Bas → Kamera', 'geometry.cameraAudio', { step: 0.01, percent: true }),
        P().slider('Nokta Boyutu', 'geometry.pointSize', { step: 0.5 }),
        P().slider('Saydamlık', 'geometry.alpha', { step: 0.01, percent: true }),
      ])
    );

    const deg = (v) => Math.round(v) + '°';
    nodes.push(foldable('Malzeme ve Işık', () => [
      miniSelect('Malzeme', MATERIAL_LABELS, () => g.material || 'classic', (v) => { g.material = v; }, rerender, 'classic'),
    ].concat((g.material || 'classic') === 'classic' ? [] : [
      g.material === 'emissive' ? null : P().slider('Işık Yönü', 'geometry.lightYaw', { step: 1, fmt: deg }),
      g.material === 'emissive' ? null : P().slider('Işık Yüksekliği', 'geometry.lightPitch', { step: 1, fmt: deg }),
      g.material === 'emissive' ? null : P().slider('Parıltı Keskinliği', 'geometry.specPower', { step: 1, fmt: (v) => String(Math.round(v)) }),
      ['matte', 'metal', 'glass'].includes(g.material) ? P().slider('Ortam Yansıması', 'geometry.reflect', { step: 0.01, percent: true }) : null,
      P().slider('Kenar Işığı', 'geometry.rim', { step: 0.01, percent: true }),
    ].filter(Boolean))));
    nodes.push(foldable('Sis ve Alan Derinliği', () => [
      P().slider('Uzaklık Sisi', 'geometry.fog', { step: 0.01, percent: true }),
      P().slider('Alan Derinliği', 'geometry.dof', { step: 0.01, percent: true }),
      P().slider('Odak (ön → arka)', 'geometry.focus', { step: 0.01, percent: true }),
    ]));
    nodes.push(foldable('Kopyalar', () => [
      P().slider('Kopya Sayısı', 'geometry.copies', { step: 1, fmt: (v) => String(Math.round(v)), rebuild: true }),
      miniSelect('Dizilim', COPY_LAYOUTS, () => g.copyLayout || 'ring', (v) => { g.copyLayout = v; }, null, 'ring'),
      P().slider('Kopya Aralığı', 'geometry.copySpread', { step: 0.05 }),
      P().slider('Kopya Boyutu', 'geometry.copyScale', { step: 0.01, percent: true }),
      P().slider('Kendi Bandıyla Büyüme', 'geometry.copyAudio', { step: 0.01, percent: true }),
      P().slider('Sıralı Dönüş', 'geometry.copyTwist', { step: 0.01 }),
      P().slider('Kopya Renk Kayması', 'geometry.copyHue', { step: 0.01 }),
      el('div', { class: 'studio-note dim-hint', text: 'Her kopya tayfın kendi payına düşen bandıyla büyür. Kopya sayısı arttıkça ağ kendiliğinden seyrelir.' }),
    ]));

    if (g.family === 'attractor') {
      nodes.push(
        foldable('Çekici Ayarları', () => [
          P().slider('Nokta Sayısı', 'geometry.attractorPoints', { step: 1000, fmt: (v) => Math.round(v / 1000) + 'k' }),
          P().slider('İntegrasyon Adımı', 'geometry.attractorStep', { step: 0.0005, fmt: (v) => (+v).toFixed(4) }),
        ])
      );
    }

    return el('div', { class: 'geo-panel' }, nodes);
  }

  // ==========================================================================
  // ART-NET / DMX
  // ==========================================================================
  // Matris ölçüleri şemada yok: boş değer yakına kare demektir (artnet.matrixGrid).
  function matrixDimSliders(obj, count, form) {
    const n = Math.max(1, count | 0 || 1);
    const whole = (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 ? v : 0);
    const colsNow = () => whole(obj.matrixCols) || Math.ceil(Math.sqrt(n));
    const rowsNow = () => whole(obj.matrixRows) || Math.ceil(n / colsNow());
    const opt = { min: 1, max: Math.max(n, 64), step: 1, fmt: (v) => String(Math.round(v)) };
    const dims = form && form.numeric
      ? [
        matrixCountBox('Matris Sütunu', whole(obj.matrixCols), colsNow, (v) => { obj.matrixCols = v; }),
        matrixCountBox('Matris Satırı', whole(obj.matrixRows), rowsNow, (v) => { obj.matrixRows = v; }),
      ]
      : [
        miniSlider('Matris Sütunu', colsNow, (v) => { obj.matrixCols = Math.max(1, Math.round(v)); }, opt),
        miniSlider('Matris Satırı', rowsNow, (v) => { obj.matrixRows = Math.max(1, Math.round(v)); }, opt),
      ];
    return dims.concat([
      miniToggle('Yılan Dizilim (Zigzag Kablolama)', () => !!obj.matrixSerpentine, (v) => { obj.matrixSerpentine = !!v; }),
      P().el('div', { class: 'studio-note dim-hint', text: 'Şerit her satırın sonunda geri dönüyorsa açın: tek numaralı satırlar sağdan sola sayılır. Kapalıyken her satır soldan başlar.' }),
    ]);
  }

  /* Boş kutu ölçü yok demektir: ızgara LED sayısından yakına kare olur. */
  function matrixCountBox(label, stored, auto, set) {
    const el = P().el;
    const inp = el('input', {
      type: 'number', class: 'num', min: '1', step: '1', placeholder: String(auto()),
      value: stored ? String(stored) : '',
      onchange: () => {
        const t = String(inp.value || '').trim();
        if (!t) { set(undefined); P().push(true); return; }
        const v = Math.round(Number(t));
        if (!Number.isInteger(v) || v < 1) { inp.value = stored ? String(stored) : ''; return; }
        set(v);
        P().push(true);
      },
    });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: label }), inp]),
    ]);
  }

  const ARTNET_MODES = [
    ['palette', 'Sahne Paleti'],
    ['bands', 'Frekans Bantları'],
    ['spectrum', 'Kayan Spektrum'],
    ['single', 'Tek Renk'],
    ['matrix', 'Matris'],
  ];

  let artnetState = { running: false, error: null, packets: 0 };
  let artnetWatch = false;

  /* Işık profili (#439): Art-Net ve sACN kartlarının ortak satırları. */
  function dmxProfileRows(a, base) {
    const el = P().el, D = window.SVDmxProfiles;
    const out = [];
    const cur = a.profile || (a.channelsPerFixture === 4 ? 'rgbw' : 'rgb');
    const opts = D.PROFILES.map((p) => [p.id, p.label]).concat([['custom', 'Özel düzen']]);
    out.push(miniSelect('Işık Profili', opts, () => cur, (v) => {
      // RGB ve RGBW eski ayarla aynı veriyi üretir: eski alan da güncel kalır
      if (v === 'rgb' || v === 'rgbw') a.channelsPerFixture = v === 'rgbw' ? 4 : 3;
      if (v === 'custom' && !a.profileLayout) { const p = D.PROFILES.find((x) => x.id === cur); a.profileLayout = p ? p.layout : 'R G B'; }
      a.profile = v;
    }, () => P().rerender()));
    if (cur === 'custom') {
      const check = () => {
        const r = D.parse(a.profileLayout);
        return r.bad.length ? tr('Tanınmayan parça:') + ' ' + r.bad.join(' ') : r.tooLong ? tr('En çok 32 kanal kullanılır.') : r.roles.length ? r.roles.length + ' ' + tr('kanal') : tr('Düzen boş; RGB kullanılıyor.');
      };
      const note = el('div', { class: 'studio-note', 'data-no-i18n': '', text: check() });
      out.push(P().row('Kanal Düzeni', el('input', {
        class: 'p-in wide', type: 'text', value: a.profileLayout || '', placeholder: 'D R G B S', spellcheck: 'false', 'aria-label': tr('Kanal Düzeni'),
        oninput: (e) => { a.profileLayout = e.target.value.slice(0, 120); note.textContent = check(); P().push(); },
      })));
      out.push(note);
      out.push(el('div', { class: 'studio-note dim-hint', text: 'R, G, B, W (beyaz), A (kehribar), U (UV), D (dimmer), S (strobe) ya da 0–255 arası sabit bir değer yazın; sıra ışığın kılavuzundaki kanal sırasıdır.' }));
    }
    const roles = D.rolesOf(a) || [];
    if (roles.includes('S')) {
      out.push(P().slider('Strobe', base + '.strobe', { step: 0.01, percent: true }));
      out.push(miniToggle('Yalnız güçlü basta', () => a.strobeOnBass !== false, (v) => { a.strobeOnBass = v; }, null, { def: true }));
    }
    return out;
  }

  function artnetPanel() {
    const el = P().el;
    const cfg = P().cfg();
    const a = cfg.artnet;
    const nodes = [];

    if (!artnetWatch) {
      artnetWatch = true;
      window.api.onArtnetStatus((s) => { artnetState = s; });
      window.api.artnetStatus().then((s) => { artnetState = s; }).catch(() => {});
    }

    // Durum: parçalar ayrı düğümlerde (sayı içeren birleşik metin çevrilemez)
    const st = el('div', { class: 'studio-status ' + (artnetState.running ? 'ok' : artnetState.error ? 'err' : '') });
    if (artnetState.running) {
      st.appendChild(el('span', { icon: 'check' }));
      st.appendChild(el('span', { text: 'Yayında' }));
      st.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      st.appendChild(el('span', { text: 'Evren' }));
      st.appendChild(el('span', { class: 'st-num', text: ' ' + artnetState.universe }));
      st.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      st.appendChild(el('span', { class: 'st-num', text: String(artnetState.packets || 0) + ' ' }));
      st.appendChild(el('span', { text: 'paket' }));
    } else if (artnetState.error) {
      st.appendChild(el('span', { icon: 'x', text: artnetState.error }));
    } else {
      st.appendChild(el('span', { text: 'Kapalı' }));
    }
    nodes.push(P().moduleHead({
      id: 'artnet', title: 'Art-Net Çıkışı', on: !!a.enabled, error: !!artnetState.error, status: st,
      start: 'Göndermeyi Başlat', stop: 'Göndermeyi Durdur',
      toggle: async (next) => {
        a.enabled = next;
        P().push(true);
        artnetState = await window.api.artnetSync();
        P().rerender();
      },
    }));

    if (a.enabled) {
      nodes.push(
        P().row(
          'Hedef Adres',
          el('input', {
            class: 'p-in wide', type: 'text', value: a.host,
            onchange: async (e) => {
              a.host = (e.target.value || '255.255.255.255').trim().slice(0, 64);
              P().push(true);
              artnetState = await window.api.artnetSync();
            },
          })
        )
      );
      nodes.push(P().slider('Evren (Universe)', 'artnet.universe', { step: 1, fmt: (v) => String(Math.round(v)) }));
      nodes.push(P().slider('Başlangıç Kanalı', 'artnet.startChannel', { step: 1, fmt: (v) => String(Math.round(v)) }));
      nodes.push(P().slider('Aygıt Sayısı', 'artnet.fixtures', { step: 1, fmt: (v) => String(Math.round(v)) }));
      dmxProfileRows(a, 'artnet').forEach((node) => nodes.push(node));
      nodes.push(miniSelect('Renk Kaynağı', ARTNET_MODES, () => a.mode, (v) => { a.mode = v; }, () => P().rerender()));
      if (a.mode === 'single') nodes.push(P().color('Renk', 'artnet.color'));
      if (a.mode === 'matrix') {
        const n = Math.max(1, Math.min(170, a.fixtures | 0 || 8));
        matrixDimSliders(a, n).forEach((node) => nodes.push(node));
      }
      nodes.push(P().slider('Parlaklık', 'artnet.brightness', { step: 0.02, percent: true }));
      nodes.push(P().slider('Gönderim Hızı', 'artnet.fps', { step: 1, fmt: (v) => Math.round(v) + ' Hz' }));
      nodes.push(
        el('div', { class: 'studio-note dim-hint', text: 'Varsayılan hedef yayın adresidir; ağdaki tüm Art-Net düğümleri paketi alır. Tek bir arayüze göndermek isterseniz onun IP adresini yazın. DMX 44 Hz üstünü zaten taşımaz, bu yüzden gönderim hızı orada sınırlıdır.' })
      );
    } else {
      nodes.push(
        el('div', { class: 'studio-note', text: 'Sahne renklerini standart DMX protokolüyle (Art-Net) ışık konsollarına, DMX arayüzlerine ve QLC+ gibi yazılımlara yollar. Windows Dynamic Lighting\'in yerine geçmez; o tüketici aygıtlarını, bu sahne ışıklarını sürer.' })
      );
    }

    return el('div', { class: 'artnet-panel' }, nodes);
  }

  window.SVScenePanels = {
    seedFactoryVisualizer,
    seedFactoryBackground,
    layersPanel, effectsPanel, geometryPanel, artnetPanel,
    // Ortak satır üreticileri — diğer paneller de aynı görünümü kullansın
    miniSlider, miniSelect, miniSegment, miniToggle, foldable, itemHeader, moveItem,
    matrixDimSliders, dmxProfileRows,
    isWindows: isWindowsPlatform, parseClock, formatClock,
    sourceStatusText, layerSummary, layerFields, openLayerTab, LAYER_KIND_LABELS, typeOptionsFor, addMilkdropLayer,
  };
})();
