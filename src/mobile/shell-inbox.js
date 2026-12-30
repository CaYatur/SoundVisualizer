/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PAYLAŞ İLE GELENLER VE KISAYOLLAR (share/ShareInbox.kt).

   Dosyalar uygulamada kopyalandı; burada yalnız sonuç gösterilir. Şarkı çalarda açılıp
   çalınır, resim/video/preset telefonun Kitaplığında gösterilir. Sahneye kendiliğinden
   katman eklenmez: hedef bilgisayarken onun sahnesi değişirdi. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell) return;
  const S = window.SVShell;
  const A = S.A;

  async function song(a) {
    await A().player.open(a.media, true);
    const M = window.SVShellTimelineAudio;
    if (M && M.userPicked) M.userPicked('player');
    S.toast('Paylaşılan şarkı çalınıyor.');
  }

  async function handle(it) {
    if (it.open) { S.open(it.open); return; }
    if (it.reading) { S.toast('Paylaşılan dosyalar alınıyor…'); return; }
    const lib = it.lib || null;
    const got = lib ? (Number(lib.added) || 0) + (Number(lib.images) || 0) + (Number(lib.videos) || 0) + (Number(lib.duplicates) || 0) : 0;
    if (lib && window.SVShellLibrary && window.SVShellLibrary.received) window.SVShellLibrary.received(lib);
    if (it.lyrics && !lib && !it.audio) { window.SVShellLibrary.lyrics(); S.toast('Şarkı sözü kitaplığa eklendi.'); return; }
    if (it.audio) { await song(it.audio); return; }
    if (!got) S.toast('Paylaşılan dosya alınamadı.');
  }

  let busy = false;
  async function drain() {
    if (busy || !S.ready()) return;
    busy = true;
    try {
      const items = await A().inbox.take();
      for (const it of items) {
        try { await handle(it || {}); } catch (e) { S.toast('Paylaşılan dosya alınamadı.'); }
      }
    } catch (e) { /* eski uygulama kabuğu */ }
    busy = false;
  }

  function start() {
    if (!A() || !A().inbox) return;
    A().inbox.onItem(drain);
    // Uygulama paylaşımla açıldıysa kutu kabuktan önce dolmuştu
    const t = setInterval(() => { if (S.ready()) { clearInterval(t); drain(); } }, 200);
  }
  window.SVShellInbox = Object.freeze({ drain });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
