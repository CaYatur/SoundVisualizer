/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇIKIŞ BAŞINA ÇÖZÜNÜRLÜK VE KARE HIZI (#429): Güç / Performans içindeki bölüm. 4K projektör ile
   1080p izleme ekranı aynı anda açıkken her pencere kendi sınırıyla çizer. Hesap
   shared/low-power.js'te (outputCap, outputScale). */
(function () {
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const HEIGHTS = [2160, 1440, 1080, 720, 540];
  const RATES = [120, 60, 30, 24];
  let displays = [];
  let asked = false;

  function store(id, key, v) {
    const p = P().cfg().power, outs = p.outputs || (p.outputs = {});
    const o = Object.assign({}, outs[id], { [key]: v });
    if (o.h || o.fps) outs[id] = o; else delete outs[id];
    P().push(true);
  }

  function panel() {
    const el = P().el, SP = window.SVScenePanels;
    if (!asked && window.api && window.api.getDisplays) {
      asked = true;
      Promise.resolve(window.api.getDisplays()).then((l) => { displays = Array.isArray(l) ? l : []; P().rerender(); }).catch(() => {});
      if (window.api.onDisplaysChanged) window.api.onDisplaysChanged((l) => { displays = Array.isArray(l) ? l : displays; P().rerender(); });
    }
    if (!displays.length) return null;
    return SP.foldable('Çıkış Başına Sınır', () => {
      const kids = [el('div', { class: 'studio-note dim-hint', text: 'Her ekranın çıkışı kendi sınırıyla çizilir: 4K projektör tam çözünürlükte kalırken ikinci ekran daha hafif çalışabilir. Genel ayarların üstüne biner, onları yükseltmez.' })];
      displays.forEach((d, i) => {
        const id = String(d.id), own = () => (P().cfg().power.outputs || {})[id] || {};
        const full = Math.round(((d.size && d.size.height) || 0) * (d.scaleFactor || 1));
        kids.push(el('div', { class: 'mod-gen' }, [
          el('div', { class: 'item-head' }, [el('span', { class: 'item-title', 'data-no-i18n': '', text: T('Ekran') + ' ' + (i + 1) + (d.isPrimary ? ' (' + T('Birincil') + ')' : '') + (full ? ' · ' + Math.round(d.size.width * (d.scaleFactor || 1)) + ' × ' + full : '') })]),
          SP.miniSelect('Çözünürlük', [['0', 'Tam çözünürlük']].concat(HEIGHTS.filter((h) => !full || h < full || h === Number(own().h)).map((h) => [String(h), 'En çok ' + h + 'p'])),
            () => String(own().h || 0), (v) => store(id, 'h', Number(v) || 0), null, '0'),
          SP.miniSelect('Kare Hızı', [['0', 'Genel ayar']].concat(RATES.map((f) => [String(f), 'En fazla ' + f + ' FPS'])),
            () => String(own().fps || 0), (v) => store(id, 'fps', Number(v) || 0), null, '0'),
        ]));
      });
      return kids;
    }, 'output-limits');
  }

  window.SVOutputLimits = { panel };
})();
