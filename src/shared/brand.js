/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Görünen ürün adı (#1289). Arayüzde, bildirimlerde, uzaktan kumanda ve
   yayın katmanı sayfalarında ve başka yazılımların listelediği kaynak adlarında
   yalnız izinli adlar görünür: "CaYaDev SoundVisualizer", "SoundVisualizer",
   "CaYaDev Visualizer".

   ESKİ AD YALNIZ PAKET KİMLİĞİNDE KALIR: package.json build.productName
   (kullanıcı verisi klasörü bu adla bulunuyor; değişirse ayarlar, kitaplıklar
   ve medya kaybolmuş görünür), macOS .app klasörü, dmg birim adı ve sürüm
   dosyası adları (uygulama içi güncelleyici bu kalıpları arıyor). */

const APP_NAME = 'CaYaDev SoundVisualizer';
const LEGACY_NAME = 'CAYADEV Visualizer';

/* Spout/Syphon kaynak adı: tam olarak eski varsayılan olan ad yeni varsayılana
   geçer. Kullanıcının yazdığı başka her ad olduğu gibi kalır. Değişti mi
   döner. */
function migrateTextureShareName(cfg) {
  const t = cfg && typeof cfg === 'object' ? cfg.textureShare : null;
  if (!t || typeof t !== 'object' || t.name !== LEGACY_NAME) return false;
  t.name = APP_NAME;
  return true;
}

module.exports = { APP_NAME, LEGACY_NAME, migrateTextureShareName };
