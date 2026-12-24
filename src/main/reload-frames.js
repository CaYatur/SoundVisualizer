/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YENİDEN YÜKLENEN ÖRTÜLÜ PENCERE DONMASIN.

   Panel ve çıkışlar `backgroundThrottling: false` ile açılıyor: tam ekran çıkış paneli
   örtse de vuruş saati, zaman çizelgesi ve önizleme sürsün. Ama başka bir pencerenin
   örttüğü sayfa yeniden yüklenince (çökme kurtarması, panelin kendini yenilemesi) ayar
   tutulduğu hâlde requestAnimationFrame hiç çalışmıyor (Electron 44, Windows 11'de
   ölçüldü: 1,2 sn'de 91 kare yerine 0). Ayarı açıp yeniden kapatmak kareleri geri getiriyor. */
function attach(app) {
  app.on('web-contents-created', (e, wc) => {
    let loads = 0;
    wc.on('did-finish-load', () => {
      if (++loads < 2) return; // ilk yüklemede sorun yok
      try {
        if (wc.isDestroyed() || wc.isOffscreen() || wc.getBackgroundThrottling()) return;
        wc.setBackgroundThrottling(true);
        wc.setBackgroundThrottling(false);
      } catch { /* pencere kapanıyor */ }
    });
  });
}

module.exports = { attach };
