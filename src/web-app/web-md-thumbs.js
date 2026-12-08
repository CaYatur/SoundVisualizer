/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICIDA MILKDROP KÜÇÜK RESİMLERİ. Hazır önizlemesi olan CaYaDev paketi presetleri
   dist/web/thumbs altındaki resimden geliyor. Ötekiler (yerleşik eski presetler,
   içe aktarılanlar) masaüstündeki gibi çiziliyor: aynı çizici sayfası (src/thumbs)
   gizli bir çerçevede, aynı reçeteyle, örnek sesle. Sonuç bu oturumda bellekte (blob
   adresi) tutuluyor; anahtar presetin metninden, metin değişince yeniden çiziliyor. */
(function () {
  if (typeof window === 'undefined') return;
  // src/main/milkdrop-thumbs.js RECIPE ile aynı
  const RECIPE = Object.freeze({ renderW: 640, renderH: 360, frames: 60, fps: 30, thumbW: 256, thumbH: 144, quality: 0.8, textureWaitMs: 3000 });
  const urls = new Map(); // anahtar -> blob adresi ('' = çizilemedi)
  const queue = [];
  const waiting = new Map(); // anahtar -> [kimlik]
  let frame = null;
  let feed = null;
  let busy = null;
  let onReady = null;

  // FNV-1a, iki tur: 16 hane onaltılık (çizici ilk 8 haneyi tohum yapıyor)
  function keyOf(source) {
    const s = String(source || '');
    let a = 0x811c9dc5;
    let b = 0x01000193 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193) >>> 0;
      b = Math.imul(b ^ c, 0x01000193 + 2) >>> 0;
    }
    return 'web-' + ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8);
  }

  function ensureFrame() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:640px;height:360px;border:0;opacity:0;pointer-events:none';
    frame.src = '../thumbs/index.html';
    document.body.appendChild(frame);
  }

  function pump() {
    if (busy || !feed || !queue.length) return;
    const job = queue.shift();
    busy = job;
    // Bir iş takılırsa kuyruk durmasın
    job.timer = setTimeout(() => api.done(job.key, { ok: false, error: 'TIMEOUT' }), 30000);
    feed({ key: job.key, source: job.source, textureDir: '', textureRev: 0, recipe: RECIPE });
  }

  const api = {
    keyOf,
    urlOf: (key) => urls.get(key) || '',
    // Çerçevedeki köprü çağırıyor
    ready(fn) { feed = fn; pump(); },
    done(key, result) {
      const job = busy && busy.key === key ? busy : null;
      if (job) clearTimeout(job.timer);
      busy = null;
      let url = '';
      if (result && result.ok && result.bytes) {
        try { url = URL.createObjectURL(new Blob([result.bytes], { type: 'image/webp' })); } catch (e) { url = ''; }
      }
      urls.set(key, url);
      const ids = waiting.get(key) || [];
      waiting.delete(key);
      if (onReady) ids.forEach((id) => onReady({ id, key: url ? key : '', ok: !!url }));
      // Çizimler arası nefes: panel akıcı kalsın
      setTimeout(pump, 120);
    },
    /* id + kaynak → hazırsa anahtar, çizilemediyse '', bekliyorsa undefined (sonra onReady). */
    request(id, source, cb) {
      onReady = cb;
      const key = keyOf(source);
      if (urls.has(key)) return urls.get(key) ? key : '';
      if (waiting.has(key)) { if (waiting.get(key).indexOf(id) < 0) waiting.get(key).push(id); return undefined; }
      waiting.set(key, [id]);
      queue.push({ key, source });
      ensureFrame();
      pump();
      return undefined;
    },
  };
  window.SVWebMdThumbs = api;
})();
