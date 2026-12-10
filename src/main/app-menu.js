/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* UYGULAMA MENÜSÜ. Uygulama menü kurmadığında Electron kendi varsayılanını koyuyor:
   Dosya / Düzen / Görünüm / Pencere. Çubuk gizli olsa da kısayolları çalışıyordu:
     Ctrl+R        paneli ve çıkış penceresini yeniden yüklüyordu (gösteri ortasında),
     Ctrl+Shift+I  geliştirici araçlarını açıyordu,
     Ctrl+W        odaktaki pencereyi kapatıyordu,
     Alt           panelde Electron'un genel menü çubuğunu gösteriyordu.
   Windows ve Linux'ta menü kaldırılıyor; kopyala/yapıştır ve yazı alanındaki geri al
   Chromium'un kendi işi, menüye bağlı değil. macOS'ta menü çubuğu sistemin parçası ve
   Cmd+C/V/Q oradan geliyor: yalnız uygulama, Düzen ve Pencere menüleri kalıyor, Görünüm
   (yeniden yükle, geliştirici araçları) yok. `--dev` ile açıldığında F5 ve F12 duruyor. */

const { APP_NAME } = require('../shared/brand');

/* `hooks.onAbout`: "About" panelin kendi Hakkında sayfasını açar (Ayarlar › Hakkında);
   verilmezse macOS'un hazır Hakkında penceresi kalır. */
function template(platform, dev, hooks) {
  const out = [];
  if (platform === 'darwin') {
    /* Electron'un hazır uygulama menüsü "Hakkında/Gizle/Çık" yazılarını app.name'den
       alıyor; o da paket adı (soundvisualizer, kullanıcı verisi klasörü buna bağlı,
       değiştirilmez). Etiketler görünen adla açıkça yazılıyor. */
    out.push({
      role: 'appMenu',
      label: APP_NAME,
      submenu: [
        hooks && typeof hooks.onAbout === 'function'
          ? { label: 'About ' + APP_NAME, click: () => hooks.onAbout() }
          : { role: 'about', label: 'About ' + APP_NAME },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide', label: 'Hide ' + APP_NAME },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit', label: 'Quit ' + APP_NAME },
      ],
    }, { role: 'editMenu' }, { role: 'windowMenu' });
  }
  if (dev) {
    out.push({
      label: 'Developer',
      submenu: [
        { role: 'reload', accelerator: 'F5' },
        { role: 'toggleDevTools', accelerator: 'F12' },
      ],
    });
  }
  return out.length ? out : null;
}

function install(Menu, platform, dev, hooks) {
  const t = template(platform, dev, hooks);
  Menu.setApplicationMenu(t ? Menu.buildFromTemplate(t) : null);
  return t;
}

module.exports = { template, install };
