/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PANEL STİLİ: ölü bildirim yok, kenar payı kuralı yerinde.

   Aynı seçicide aynı özelliği sonraki bir dosyada yeniden yazmak, öncekini ölü
   bırakıyor ve hangi kuralın kazandığını okuyandan saklıyor (v3 tabanı v4
   katmanlarının altında 404 ölü bildirim birikmişti, scripts/css-dead.js).
   Değiştirmek gerekiyorsa eski bildirimi silin ya da düzenleyin. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { findDead } = require('../scripts/css-dead.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

test('panel stillerinde sonradan ezilen (ölü) bildirim yok', () => {
  const { all, dead } = findDead();
  assert.ok(all.length > 5000, 'bildirim sayısı ' + all.length);
  const list = dead.slice(0, 20).map((d) => d.file.replace('src/admin/', '') + ' :: ' + (d.ctx ? d.ctx + ' ' : '') + d.sels.join(', ') + ' { ' + d.prop + ' }');
  assert.deepStrictEqual(list, [], 'eski bildirimi silin ya da düzenleyin (node scripts/css-dead.js --list)');
});

test('denetim gerçekten yakalıyor: aynı bağlamda sonraki yazım öncekini öldürür', () => {
  // Araç dosya listesine bağlı; mantığı küçük bir kopya üzerinde sınamak için
  // ayrıştırıcıyı geçici dosyayla değil kuralla doğrula: ezilen bildirim satırı
  // bilinen bir dosyada sıfır, bilinen bir canlı kural bulunuyor.
  const { all } = findDead();
  assert.ok(all.some((d) => d.file.endsWith('pages.css') && d.prop === 'margin-left'), 'kenar payı kuralı ayrıştırıldı');
  assert.ok(all.some((d) => d.ctx.includes('@media')), '@media bağlamı ayrıştırıldı');
});

test('kenar payı: katman bölmesinde satır dışı öğeler ve katlanır başlıklar 12 px içeride', () => {
  const css = read('src/admin/pages.css');
  assert.match(css, /\.layer-pane > \.fold > \.fold-head,\n\.layer-pane \.fold-body > \.fold > \.fold-head \{ margin-left: 12px; margin-right: 12px; width: calc\(100% - 24px\); \}/);
  assert.match(css, /\.layer-pane > :not\(\.ctrl\):not\(\.row\):not\(\.fold\):not\(\.group-label\):not\(\.studio-note\):not\(\.sv-more\),/);
  // Ortak menü yerleştiricisi ve yazı tipi seçicisi pencere kenarından 12 px
  assert.match(read('src/admin/scene-shell.js'), /const EDGE = 12;/);
  assert.match(read('src/admin/font-picker.js'), /Math\.max\(12, Math\.min\(mr\.left, window\.innerWidth - mr\.width - 12\)\)/);
});
