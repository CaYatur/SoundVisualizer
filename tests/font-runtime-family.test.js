/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KİMLİKSİZ SEÇİLEN YAZI TİPİ (src/shared/font-runtime.js). Metin PC'ye kurulu bir yazı tipiyle
   seçilince yalnız CSS ailesi vardır (`font`), `fontId` yoktur. Telefon o ailenin dosyasını
   PC'den alıp kendi kitaplığına koysa da motor yalnız kimliğe baktığı için yüzü kaydetmiyordu:
   ayar seçili görünüyor, metin yedek aileyle çiziliyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const src = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function boot(list) {
  const added = [];
  class FontFace {
    constructor(family, url, desc) { this.family = family; this.url = url; this.desc = desc; }
    load() { return Promise.resolve(this); }
  }
  const window = {};
  const ctx = {
    window,
    document: { fonts: { add: (f) => added.push(f), delete: () => {} } },
    FontFace,
    location: { protocol: 'https:' },
    fetch: async () => ({ ok: true, json: async () => list }),
    setTimeout,
    Promise,
  };
  vm.createContext(ctx);
  vm.runInContext(src('src/shared/font-meta.js'), ctx);
  ctx.window.SVFontMeta = ctx.window.SVFontMeta || ctx.SVFontMeta;
  vm.runInContext(src('src/shared/font-runtime.js'), ctx);
  return { FR: window.SVFontRuntime, added };
}

const LIST = [
  { id: 'sys-aaa', family: 'CaYa Font', weight: 500 },
  { id: 'sys-bbb', family: 'CAYA FONT', weight: 700 },
  { id: 'font_r', family: 'Roboto', weight: 400 },
  { id: 'font_i', family: 'Inter', weight: 400 },
];

test('aileler: her `font` dizisinin ilk ailesi; yedek yığın ve genel aileler sayılmaz', () => {
  const { FR } = boot(LIST);
  assert.ok(FR.usedFamilies, 'usedFamilies dışa açık');
  const cfg = {
    text: { font: '"CaYa Font", system-ui, -apple-system, Segoe UI, Roboto, sans-serif' },
    nowplaying: { font: '' },
    layers: [{ settings: { text: { font: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' } } }, { settings: { text: { font: 'Inter, sans-serif', fontId: 'font_i' } } }],
    scenes: [{ text: { font: '"Sahnede", sans-serif' } }],
  };
  assert.deepStrictEqual(Array.from(FR.usedFamilies(cfg)).sort(), ['caya font', 'inter']);
  assert.deepStrictEqual(Array.from(FR.usedIds(cfg)), ['font_i']);
});

test('ensure: kimliksiz seçilen ailenin kitaplıktaki bütün yüzleri kaydolur; Roboto (yedek yığında) kaydolmaz', async () => {
  const { FR, added } = boot(LIST);
  const ok = await FR.ensure({ layers: [{ settings: { text: { font: '"CaYa Font", system-ui, -apple-system, Segoe UI, Roboto, sans-serif' } } }] }, 0);
  assert.strictEqual(ok, true);
  assert.deepStrictEqual(added.map((f) => f.family + '|' + f.desc.weight).sort(), ['CAYA FONT|700', 'CaYa Font|500']);
  assert.ok(added.every((f) => /\/font-file\?id=sys-/.test(f.url)));
});

test('ensure: varsayılan yığın yazı tipi istemez; sync imzası aileyi de sayar', async () => {
  const { FR, added } = boot(LIST);
  assert.strictEqual(await FR.ensure({ text: { font: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' } }, 0), true);
  assert.strictEqual(added.length, 0);
  // Aynı kimlik, farklı aile: sync yeniden çalışır (imza değişti)
  FR.sync({ text: { font: '"CaYa Font", sans-serif' } });
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(added.length, 2);
});
