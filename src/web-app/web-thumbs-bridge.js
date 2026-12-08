/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICIDA MILKDROP KÜÇÜK RESİM ÇİZİCİSİNİN KÖPRÜSÜ. Masaüstünde gizli pencere
   (src/thumbs) preload-thumbs.js ile ana süreçten iş alıyor; tarayıcıda aynı sayfa
   panelin içinde gizli bir çerçevede açılıyor ve işi panelden (web-md-thumbs.js) alıyor.
   Çizici değişmiyor; yalnız `window.thumbs` ve doku istekleri burada. */
(function () {
  const parentHost = (() => { try { return window.parent && window.parent.SVWebMdThumbs; } catch (e) { return null; } })();
  let onJob = null;
  window.api = {
    // Tarayıcıda doku klasörü yok: doku isteyen preset dokusuz çizilir
    milkdropTextures: () => Promise.resolve([]),
    milkdropTexture: () => Promise.resolve(null),
  };
  window.thumbs = {
    onJob: (cb) => { onJob = cb; },
    done: (key, result) => { if (parentHost) parentHost.done(key, result); },
    ready: () => { if (parentHost) parentHost.ready((job) => { if (onJob) onJob(job); }); },
  };
})();
