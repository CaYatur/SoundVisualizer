/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
global.window = global.window || {};
require('../src/shared/defaults.js');

test('a parsed colour can be overwritten without changing the next lookup', () => {
  const { hexToRgb01 } = global.window.SV;
  const first = hexToRgb01('#ff0000');
  first[0] = 0.25;
  assert.deepStrictEqual(Array.from(hexToRgb01('#ff0000')), [1, 0, 0]);
  for (let i = 0; i < 2000; i++) hexToRgb01('#' + i.toString(16).padStart(6, '0')); // renk seçicide sürükleme
  assert.deepStrictEqual(Array.from(hexToRgb01('#ff0000')), [1, 0, 0]);
  assert.deepStrictEqual(Array.from(hexToRgb01('bozuk')), [1, 1, 1]);
});
