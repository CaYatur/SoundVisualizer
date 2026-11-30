/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ZAMAN ÇİZELGESİ BAŞLIK HİZASI: başlık sütunu içerikle büyümez (ses adları tek
   harfe inmesin), görsel parçalar ses şeritleri gibi rozetli (V1/O1, A1), görüntü
   bölümünün başlığı var, araç çubuğu seçicisi komşularıyla aynı yükseklikte ve
   tam pencerede görüntü bölümü ses bölümüyle aynı çerçevede. Ölçülen değerler
   yalıtılmış uygulamada: rozet x=25/26, ad x=56/57, M sütunu x=165 iki bölümde aynı. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

test('başlık sütunu sabit genişlikte, ad kutusu esnek', () => {
  const css = read('src/admin/pages.css');
  assert.match(css, /\.tl-heads \{ flex: 0 0 \d+px; min-width: 0;/);
  assert.match(css, /\.tl-panel \.tl-head input\.tl-trackname \{ flex: 1 1 0; width: 0; min-width: \d+px; \}/);
  assert.match(css, /\.tl-toolbar input\.num, \.tl-toolbar \.sel \{ height: 28px; margin: 0;/);
});

test('görsel parça rozeti renk seçiciyi taşır; görüntü bölümü başlığı var', () => {
  const js = read('src/admin/timeline-panel.js');
  assert.match(js, /class: 'tl-vbadge'/);
  assert.match(js, /'O' \+ \(\+\+oNo\) : 'V' \+ \(\+\+vNo\)/);
  assert.match(js, /class: 'tl-head-ruler', text: tt\('Görüntü'\)/);
  assert.match(js, /badge,\n\s+name,\n\s+tog\('M'/);
  assert.match(read('src/admin/pages.css'), /\.tl-vbadge input\[type='color'\]\.tl-swatch \{ position: absolute; inset: 0;/);
  assert.match(read('src/admin/admin.css'), /\.tl-panel\.tl-full > \.tl-editor \{ border: 0;/);
  assert.ok(read('src/shared/i18n.js').includes("'Görüntü':"));
});
