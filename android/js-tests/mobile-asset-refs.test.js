/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TELEFON ARAYÜZÜNÜN BAŞVURDUĞU assets/ DOSYALARI DEPODA OLMALI. assets/logo-256.png
   üretilen bir dosya (scripts/gen-icons.js) ve .gitignore'da; temiz kopyadan derlenen
   APK'ya girmiyordu, Ayarlar'daki uygulama simgesi boş görünüyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const MOBILE = path.join(ROOT, 'src', 'mobile');

test('telefon arayüzündeki assets/ başvuruları git\'te izlenen dosyalar', () => {
  const tracked = new Set(execFileSync('git', ['ls-files', 'assets'], { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean));
  const refs = [];
  for (const f of fs.readdirSync(MOBILE)) {
    if (!/\.(js|html|css)$/.test(f)) continue;
    const src = fs.readFileSync(path.join(MOBILE, f), 'utf8');
    for (const m of src.matchAll(/(?:\.\.\/)+assets\/([A-Za-z0-9_.\-/]+\.(?:png|svg|webp|jpg))/g)) {
      refs.push({ file: f, asset: 'assets/' + m[1] });
    }
  }
  assert.ok(refs.length > 0, 'en az bir başvuru bulunmalı');
  const missing = refs.filter((r) => !tracked.has(r.asset));
  assert.deepStrictEqual(missing, []);
});
