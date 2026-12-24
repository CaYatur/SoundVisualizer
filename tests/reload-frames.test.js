/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');
const { attach } = require('../src/main/reload-frames');

test('yeniden yüklenen pencerede kareler geri açılıyor, ilk yükleme ve kısıtlı pencere dışında', () => {
  const app = new EventEmitter();
  attach(app);
  const make = (throttled, offscreen) => {
    const wc = new EventEmitter();
    const calls = [];
    Object.assign(wc, {
      isDestroyed: () => false, isOffscreen: () => !!offscreen,
      getBackgroundThrottling: () => throttled, setBackgroundThrottling: (v) => calls.push(v),
    });
    app.emit('web-contents-created', {}, wc);
    wc.emit('did-finish-load');
    assert.deepStrictEqual(calls, []);
    wc.emit('did-finish-load');
    return calls;
  };
  assert.deepStrictEqual(make(false), [true, false]);
  assert.deepStrictEqual(make(true), []);
  assert.deepStrictEqual(make(false, true), []);
});

test('ana süreç pencereler açılmadan bağlıyor', () => {
  const main = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
  assert.match(main, /require\('\.\/reload-frames'\)\.attach\(app\)/);
});
