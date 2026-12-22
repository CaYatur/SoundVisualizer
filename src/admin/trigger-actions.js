/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Tetikli Eylemler (#268): Tempo ve Otomatik VJ kartındaki bölüm ve çalıştırıcısı.
   Karar shared/trigger-actions.js'te. Otomatik VJ döngüsünden çağrılır: yedek makine
   birincili izlerken burada da eylem çalışmaz. */
(function () {
  const P = () => window.SVPanel;
  const SP = () => window.SVScenePanels;
  const A = () => window.SVTriggerActions;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const SOURCE_LABELS = [['kick', 'Bas Davul'], ['snare', 'Trampet'], ['hat', 'Hi-Hat'], ['onset', 'Vuruş (genel)']];

  let engine = null;
  let frame = -1;
  let wait = 0;
  let lastNow = 0;

  function tick(audio, cfg, now, hold) {
    const list = cfg.autovj && cfg.autovj.triggers;
    const an = audio.analysis;
    const dt = Math.min(0.25, Math.max(0, now - lastNow));
    lastNow = now;
    if (!Array.isArray(list) || !list.length || !an) { engine = null; return; }
    if (!engine) { engine = new (A().Engine)(window.SVOnset.Onset); frame = audio.frameNo; wait = 0; }
    /* Ses motoru önizleme hızında yenilenir, bu döngü ekran hızında döner. Aynı karenin
       ikinci kez okunması artışı sıfır, sonrakini iki kat hızlı gösterirdi. */
    wait += dt;
    if (audio.frameNo === frame || !(wait > 0)) return;
    frame = audio.frameNo;
    const fired = engine.step(list, { onset: audio.bass, kick: an.bands.kick, snare: an.bands.snare, hat: an.bands.hat }, wait, hold);
    wait = 0;
    for (const f of fired) {
      try {
        // Panel yeniden çizilmez: kullanıcının o anda yaptığı tıklama düşmesin (autovj.js)
        if (window.SVControl.runAction(f.action, P().cfg(), true) !== true) P().push(true);
      } catch (e) { console.error('[trigger-actions]', e); }
      const dot = document.querySelector('[data-trigger="' + CSS.escape(f.id) + '"]');
      if (dot) { dot.classList.add('hit'); setTimeout(() => dot.classList.remove('hit'), 180); }
    }
  }

  function actionOptions() {
    const out = [['', 'Eylem seçin']];
    for (const t of window.SVControl.allTargets()) if (t.action && A().allowed(t.action)) out.push([t.action, T(t.label).replace(/^(Eylem|Action) · /, '')]);
    return out;
  }

  function panel() {
    const el = P().el;
    const vj = P().cfg().autovj;
    const list = Array.isArray(vj.triggers) ? vj.triggers : (vj.triggers = []);
    const rerender = () => P().apply();
    const options = actionOptions();
    const kids = [el('div', { class: 'studio-note dim-hint', text: 'Seçilen vuruş algılanınca bir eylem çalışır. Otomatik VJ kapalıyken de çalışır; önizleme duraklatılmışsa durur.' })];
    list.forEach((r, i) => {
      const n = A().normalize(r);
      // Silinmiş bir deste yuvasını gösteren kural sessizce ilk seçeneğe kaymasın
      const opts = options.some((o) => o[0] === n.action) ? options : options.concat([[n.action, T('Artık yok') + ' · ' + n.action]]);
      kids.push(el('div', { class: 'mod-gen' }, [
        el('div', { class: 'item-head' }, [
          el('span', { class: 'beat-dot', 'data-trigger': n.id, 'aria-hidden': 'true' }),
          el('span', { class: 'item-title', text: T('Eylem') + ' ' + (i + 1) }),
          el('button', { class: 'btn ghost small danger', type: 'button', icon: 'trash', title: 'Sil', 'aria-label': T('Sil') + ': ' + T('Eylem') + ' ' + (i + 1), onclick: () => { list.splice(i, 1); rerender(); } }),
        ]),
        SP().miniToggle('Etkin', () => n.enabled, (v) => { r.enabled = v; }),
        SP().miniSelect('Tetik', SOURCE_LABELS, () => n.source, (v) => { r.source = v; }),
        SP().miniSelect('Eylem', opts, () => n.action, (v) => { r.action = v; }),
        SP().miniSlider('Kaç Vuruşta Bir', () => A().normalize(r).every, (v) => { r.every = Math.round(v); }, { min: 1, max: A().EVERY_MAX, step: 1, fmt: (v) => String(Math.round(v)) }),
        SP().miniSlider('En Az Aralık', () => A().normalize(r).gap, (v) => { r.gap = v; }, { min: A().GAP_MIN, max: A().GAP_MAX, step: 0.25, fmt: (v) => (+v).toFixed(2) + ' ' + T('sn') }),
      ]));
    });
    if (list.length < A().MAX) {
      kids.push(el('div', { class: 'row sv-btn-row' }, [el('button', {
        class: 'btn ghost small', type: 'button', icon: 'plus', text: 'Eylem Ekle',
        onclick: () => { list.push({ id: 'ta_' + Math.random().toString(36).slice(2, 8), enabled: true, source: 'kick', every: 4, gap: 1, action: '' }); rerender(); },
      })]));
    }
    return SP().foldable('Tetikli Eylemler', () => kids);
  }

  window.SVTriggerPanel = { tick, panel };
})();
