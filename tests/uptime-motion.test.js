/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Hareketin hızı sese bağlıysa, hızdaki değişim geçen sürenin tamamıyla çarpılmamalı:
   uygulama saatlerce açıkken resim her vuruşta sıçrıyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const advance = (() => {
  const src = read('src/visualizer/modes/backgrounds.js');
  const from = src.indexOf('  function advance(');
  return new Function(src.slice(from, src.indexOf('window.SVBgUtil')) + 'return advance;')();
})();

test('hız değişince yol sıçramıyor, uygulama ne kadar açık olursa olsun', () => {
  for (const t0 of [0, 3600, 86400]) {
    const o = {};
    let last = advance(o, t0, 0.5, 0.5);
    for (let i = 1; i <= 300; i++) {
      const v = advance(o, t0 + i / 60, i % 30 < 5 ? 1.9 : 0.5, 0.5);
      assert.ok(v - last > 0 && v - last <= 1.9 / 60 + 1e-6, t0 + ': ' + (v - last));
      last = v;
    }
  }
});

test('zaman geri sarınca ya da atlayınca yer yalnız zamana bağlı', () => {
  const o = {};
  for (let i = 0; i < 60; i++) advance(o, i / 60, 3, 0.5);
  assert.strictEqual(advance(o, 0.25, 3, 0.5), 0.125);
  assert.strictEqual(advance(o, 40, 3, 0.5), 20);
});

test('modlarda süre doğrudan sese bağlı bir hızla çarpılmıyor', () => {
  const dir = path.join(__dirname, '..', 'src', 'visualizer', 'modes');
  const bad = [];
  for (const f of fs.readdirSync(dir)) {
    fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((line, i) => {
      if (/\b[tT] \* .*\([^)]*\b(audio\.(level|bass|mid|treble)|bass \*|lvl)/.test(line) && /(spin|rise|scroll|drift|ang|off) = /.test(line)) bad.push(f + ':' + (i + 1));
    });
  }
  assert.deepStrictEqual(bad, []);
});

test('doku paylaşımı penceresi kendini tanıtıyor', () => {
  assert.match(read('src/main/texture-share.js'), /loadFile\([^;]*query: \{ svCapture: '1' \}/);
  assert.match(read('src/visualizer/visualizer.js'), /const outgoingPage = [^;]*svCapture=1/);
});
