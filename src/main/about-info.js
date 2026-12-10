/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Hakkında sayfasının verisi (Ayarlar › Hakkında): sürüm, derleme ve bu makinedeki
   veri yolları. Yollar her açılışta Electron'dan okunur: taşınabilir Windows kopyası,
   --user-data-dir ve macOS'ta Application Support farklı yerlere yazar.
   Panel yol göndermez, yalnız anahtar gönderir (`reveal(key)`); hangi yolun açılacağını
   bu liste belirler. Etiketler panelde çevrilir (i18n). */
const path = require('path');

/* key → { label, kind } sırası sayfadaki sıradır. `kind: 'file'` klasörde seçili gösterilir. */
function paths(app, opts) {
  const o = opts || {};
  const user = app.getPath('userData');
  let videos = '';
  try { videos = path.join(app.getPath('videos'), 'SoundVisualizer'); } catch { videos = ''; }
  const list = [
    { key: 'userData', label: 'Kullanıcı Verisi', path: user, kind: 'dir' },
    { key: 'settings', label: 'Ayar Dosyası', path: path.join(user, 'settings.json'), kind: 'file' },
    { key: 'presets', label: 'Kayıtlı Presetler', path: o.presetsDir || path.join(user, 'presets'), kind: 'dir' },
    { key: 'media', label: 'Medya Kitaplığı', path: path.join(user, 'media-library'), kind: 'dir' },
    { key: 'errors', label: 'Hata Kaydı', path: path.join(user, 'main-errors.log'), kind: 'file' },
    { key: 'export', label: 'Dışa Aktarılan Videolar', path: videos, kind: 'dir' },
    { key: 'program', label: 'Program Klasörü', path: path.dirname(o.execPath || process.execPath), kind: 'dir' },
  ];
  return list.filter((x) => x.path);
}

function info(app, opts) {
  const o = opts || {};
  const v = o.versions || process.versions;
  return {
    version: app.getVersion(),
    kind: o.kind || 'dev',
    packaged: !!app.isPackaged,
    platform: o.platform || process.platform,
    arch: o.arch || process.arch,
    osRelease: o.osRelease || '',
    electron: v.electron || '',
    chrome: v.chrome || '',
    node: v.node || '',
    v8: v.v8 || '',
    paths: paths(app, o).map((x) => ({ key: x.key, label: x.label, path: x.path, kind: x.kind })),
  };
}

/* Anahtarın yolunu bulur; var olmayan dosyada klasörünü, var olmayan klasörde en yakın
   var olan üst klasörü açar (ör. henüz dışa aktarım yapılmadıysa Videolar). */
function revealTarget(list, key, exists) {
  const item = (list || []).find((x) => x.key === key);
  if (!item) return null;
  if (exists(item.path)) return { path: item.path, file: item.kind === 'file' };
  let dir = item.kind === 'file' ? path.dirname(item.path) : item.path;
  for (let i = 0; i < 4 && dir && !exists(dir); i++) {
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return exists(dir) ? { path: dir, file: false } : null;
}

module.exports = { paths, info, revealTarget };
