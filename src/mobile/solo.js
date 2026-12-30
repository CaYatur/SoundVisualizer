/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TEK BAŞINA SAHNE: ekran koruyucu ve canlı duvar kâğıdı (idle/SoloStage.kt, HOST.md
   "Screensaver and wallpaper"). Uygulama hiç açılmamış olabilir: sayfa ayarı dosyadan kendisi
   okur, hiçbir şey yazmaz. Seçimler telefonundur: `power.idle.dream` ve `power.idle.wall`. */
(function () {
  const DEF = {
    dream: { scene: '', fps: 30, sound: true, clock: true, song: true, dim: false },
    wall: { scene: '', fps: 20, sound: true },
  };
  /** Kayıtlı seçimler, eksikler varsayılanla. */
  function options(cfg, kind) {
    const all = cfg && cfg.power && cfg.power.idle;
    return Object.assign({}, DEF[kind], all && all[kind]);
  }

  /** Sahneyi çağrılmış ayar: sahneye ait anahtarlar sahnedekiyle, onda olmayanlar varsayılanla. */
  function withScene(cfg, sc, keys, def) {
    const next = Object.assign({}, cfg);
    const data = (sc && sc.data) || {};
    for (const k of keys) {
      const v = data[k] !== undefined ? data[k] : (def || {})[k];
      if (v === undefined) delete next[k];
      else next[k] = JSON.parse(JSON.stringify(v));
    }
    next._activeSceneId = sc.id;
    return next;
  }

  // Kaynağı yazılmamış ortam katmanı da kameradır (defaults.js: 'webcam'); yalnız dosya kalır
  const live = (m) => !m || m.source !== 'file';
  const isCamera = (l) => !!(l && l.kind === 'media' && live(l.settings && l.settings.media));
  /* Motorun göreceği ayar. Karartma kalkar, çizelge durur (saati yok), kamera katmanı çıkar:
     duvar kâğıdı kamerayı kendiliğinden açmamalı. */
  function view(cfg, kind, keys, def) {
    if (!cfg || typeof cfg !== 'object') return cfg;
    const o = options(cfg, kind);
    const sc = o.scene ? (cfg.scenes || []).find((s) => s && s.id === o.scene) : null;
    const c = sc ? withScene(cfg, sc, keys, def) : Object.assign({}, cfg);
    c.isBlackout = false;
    if (c.timeline && typeof c.timeline === 'object') c.timeline = Object.assign({}, c.timeline, { enabled: false });
    if (c.autovj && typeof c.autovj === 'object') c.autovj = Object.assign({}, c.autovj, { enabled: false });
    if (Array.isArray(c.layers)) c.layers = c.layers.filter((l) => !isCamera(l));
    if (c.media && live(c.media)) c.media = Object.assign({}, c.media, { enabled: false });
    return c;
  }

  /* Dilin kendi saat biçimi, "AM/PM" yazısı olmadan */
  function clock(d, lang) {
    return new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).formatToParts(d).filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim();
  }
  /* Ekran koruyucunun saati ve çalan parçası. Yeri dakikada bir değişir: aynı yazı saatlerce
     aynı noktada durursa OLED ekranda iz bırakır. */
  const SPOTS = [[8, 10], [10, 72], [14, 40], [8, 78], [12, 16], [9, 55]];
  function overlay(opts, hasSong) {
    let box = document.getElementById('sv-solo');
    if (box) box.remove();
    if (!opts.clock && !(opts.song && !hasSong)) return { song() {}, stop() {} };
    box = document.createElement('div');
    box.id = 'sv-solo';
    box.style.cssText = 'position:fixed;z-index:9;max-width:80vw;color:#fff;text-shadow:0 1px 12px rgb(0 0 0 / .7);font-family:Geist,system-ui,sans-serif;transition:opacity 1.2s;pointer-events:none';
    const time = document.createElement('div');
    time.style.cssText = 'font-size:min(20vmin,96px);font-weight:300;line-height:1;font-variant-numeric:tabular-nums';
    const title = document.createElement('div');
    title.style.cssText = 'font-size:min(5vmin,22px);margin-top:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    const artist = document.createElement('div');
    artist.style.cssText = 'font-size:min(4vmin,17px);opacity:.75;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    box.append(time, title, artist);
    document.body.appendChild(box);
    let spot = 0;
    const place = () => { const [x, y] = SPOTS[spot++ % SPOTS.length]; box.style.left = x + 'vw'; box.style.top = y + 'vh'; };
    const write = () => { if (opts.clock) time.textContent = clock(new Date()); };
    place();
    write();
    let last = Math.floor(Date.now() / 60000);
    const t = setInterval(() => {
      const m = Math.floor(Date.now() / 60000);
      if (m === last) return;
      last = m;
      box.style.opacity = '0';
      setTimeout(() => { write(); place(); box.style.opacity = '1'; }, 1300);
    }, 1000);
    return {
      song(np) {
        const on = opts.song && !hasSong && !!(np && np.has && np.title);
        title.textContent = on ? np.title : '';
        artist.textContent = on ? np.artist || '' : '';
      },
      stop() { clearInterval(t); box.remove(); },
    };
  }

  const api = { DEF, options, withScene, view, clock, overlay };
  if (typeof window !== 'undefined') window.SVSolo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
