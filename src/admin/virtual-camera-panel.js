/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sanal kamera kartı. Yalnız Windows'ta çizilir (admin.js `show`); web
   sürümünde ve telefonda kart yoktur. Ana süreç: src/main/virtual-camera.js. */
(function () {
  const P = () => window.SVPanel;
  let watching = false;
  let state = { running: false, supported: null, inUse: false, error: null, reason: null };

  const shapeOf = (x) => [x.supported, !!x.running, !!x.inUse, x.error || '', x.reason || '', x.width, x.height].join('|');
  function setState(s) {
    const before = shapeOf(state);
    state = s || state;
    if (shapeOf(state) === before || typeof document === 'undefined') return;
    if (document.querySelector('.vcam-panel') && P() && typeof P().rerender === 'function') {
      try { P().rerender(); } catch { /* panel kapalı */ }
    }
  }

  function errorText(code) {
    const c = String(code || '');
    if (c === 'BUSY') return 'Sanal kamerayı uygulamanın başka bir kopyası kullanıyor. O kopyada kapatıp yeniden deneyin.';
    if (/^(INSTALL|REGISTRY)/.test(c)) return 'Kamera bu kullanıcı hesabına kaydedilemedi. Güvenlik yazılımı engelliyor olabilir.';
    return 'Görüntü kameraya aktarılamadı. Kamerayı kapatıp yeniden açın.';
  }

  function panel() {
    const el = P().el;
    const cfg = P().cfg();
    const v = cfg.virtualCamera || (cfg.virtualCamera = {});
    const wrap = (nodes, attrs) => el('div', Object.assign({ class: 'vcam-panel' }, attrs), nodes);
    const nodes = [];

    if (!watching) {
      watching = true;
      window.api.onVirtualCameraStatus(setState);
      window.api.virtualCameraStatus().then(setState).catch(() => setState(Object.assign({}, state, { supported: false, reason: 'NATIVE_MISSING' })));
    }
    if (state.supported == null) return wrap([], { 'aria-busy': 'true' });
    if (state.supported === false) {
      return wrap([el('div', { class: 'settings-io-note', text: 'Sanal kamera bileşeni bu kurulumda yüklenemedi. Uygulamayı yeniden kurun.' })]);
    }

    const ok = state.running && !state.error;
    const st = el('div', { class: 'studio-status ' + (ok ? 'ok' : state.error ? 'err' : '') });
    const sep = () => el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' });
    if (state.error) {
      st.append(el('span', { icon: 'x' }), el('span', { text: 'Hata' }));
    } else if (ok) {
      st.append(el('span', { icon: 'check' }), el('span', { text: state.inUse ? 'Kullanılıyor' : 'Kullanılmıyor' }), sep(),
        el('span', { class: 'st-num', text: state.width + '×' + state.height }));
    } else st.append(el('span', { text: 'Kapalı' }));

    /* Yapılandırma ana sürece ayrı bir iletiyle gidiyor: kamera orada kendi
       kendine eşitlenir, durum onVirtualCameraStatus ile döner. */
    const apply = () => { P().push(true); P().rerender(); };
    nodes.push(P().moduleHead({
      id: 'vcam', title: 'Sanal Kamera', on: v.enabled === true, error: !!state.error, status: st,
      start: 'Kamerayı Aç', stop: 'Kamerayı Kapat',
      toggle: (next) => { v.enabled = !!next; apply(); },
    }));

    if (state.error) {
      nodes.push(el('div', { class: 'studio-note', text: errorText(state.error) }));
      const again = el('button', { class: 'btn small', type: 'button', text: 'Yeniden Dene' });
      again.addEventListener('click', () => { window.api.virtualCameraRetry().then(setState).catch(() => {}); });
      nodes.push(el('div', { class: 'btn-row' }, [again]));
    }

    if (v.enabled !== true) {
      nodes.push(el('div', {
        class: 'settings-io-note',
        text: 'Açıldığında "CaYaDev SoundVisualizer" adlı bir kamera Zoom, Discord, Teams, OBS ve tarayıcıların kamera listesine eklenir. Yönetici izni gerekmez.',
      }));
      return wrap(nodes);
    }

    const sizes = [
      ['1280x720', '1280×720 (önerilen)'], ['1920x1080', '1920×1080'], ['640x360', '640×360'], ['640x480', '640×480 (4:3)'],
      ['720x1280', '720×1280 (dikey)'], ['1080x1920', '1080×1920 (dikey)'],
    ];
    const cur = (Number(v.width) || 1280) + 'x' + (Number(v.height) || 720);
    const size = el('select', {
      'aria-label': 'Çözünürlük',
      onchange: (e) => { [v.width, v.height] = e.target.value.split('x').map(Number); apply(); },
    });
    for (const [value, text] of sizes) {
      const o = el('option', { value, text });
      if (value === cur) o.selected = true;
      size.appendChild(o);
    }
    nodes.push(P().row('Çözünürlük', size));

    const fps = el('select', { 'aria-label': 'Kare Hızı', onchange: (e) => { v.fps = Number(e.target.value); apply(); } });
    for (const n of [24, 30, 60]) {
      const o = el('option', { value: String(n), text: n + ' fps' });
      if (n === (Number(v.fps) || 30)) o.selected = true;
      fps.appendChild(o);
    }
    nodes.push(P().row('Kare Hızı', fps));

    for (const [key, text] of [['flipX', 'Yatay Aynala'], ['flipY', 'Dikey Aynala']]) {
      const inp = el('input', { type: 'checkbox', 'aria-label': text, onchange: (e) => { v[key] = !!e.target.checked; apply(); } });
      inp.checked = v[key] === true;
      nodes.push(P().row(text, el('label', { class: 'switch small' }, [inp, el('span', { class: 'track' })])));
    }
    if (v.flipX || v.flipY) {
      nodes.push(el('div', { class: 'studio-note', text: 'Aynalama karşı tarafın gördüğü görüntüyü de çevirir; ekranı, Spout\'u ve kaydı değiştirmez.' }));
    }

    nodes.push(el('div', {
      class: 'settings-io-note',
      text: 'Alıcı uygulamada kamera olarak "CaYaDev SoundVisualizer" seçin; listede yoksa o uygulamadan tamamen çıkıp yeniden açın (Discord gibi pencere kapanınca arka planda kalanlarda saatin yanındaki simgeden çıkın). Kamera yalnız görüntü taşır, ses gitmez.',
    }));
    nodes.push(el('div', {
      class: 'studio-note dim-hint',
      text: 'Bazı uygulamalar kendi önizlemenizi aynalı gösterir; karşı taraf yazıları düz görür. Microsoft Store\'dan gelen bazı uygulamalar (ör. Windows Kamera) bu kamera türünü listelemez.',
    }));
    return wrap(nodes);
  }

  const api = { panel, errorText, _reset: () => { watching = false; state = { running: false, supported: null, inUse: false, error: null, reason: null }; } };
  if (typeof window !== 'undefined') window.SVVirtualCameraPanel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
