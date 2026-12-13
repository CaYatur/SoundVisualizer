/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PRESET MAĞAZASI ÖN İZLEME SAYFASI (src/web-app/store-preview.js, scripts/build-web.js).
   Sayfanın betik listesi Görsel / Zemin küçük resim çizicisinden üretiliyor: motor
   kopyalanmıyor, liste elle tutulmuyor. İş doğrulaması tarayıcısız sınanıyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const SP = require('../src/web-app/store-preview.js');
const scriptsOf = (html) => [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);

test('ön izleme sayfası küçük resim çizicisinin betik listesini aynen kullanıyor', () => {
  const B = require('../scripts/build-web.js');
  const modes = read('src/thumbs/modes.html');
  const page = B.storePreviewPage(modes);
  const want = scriptsOf(modes).filter((s) => s !== 'mode-thumbs.js').concat(['../admin/studio.js', '../web-app/store-preview.js']);
  assert.deepStrictEqual(scriptsOf(page), want);
  for (const s of want) assert.ok(fs.existsSync(path.join(root, 'src', 'thumbs', s)), s);
  assert.match(page, /<canvas id="view"/);
  assert.match(page, /<div id="stage" hidden><\/div>/);
  assert.match(page, /name="robots" content="noindex"/);
  assert.ok(page.includes(B.CSP));
  assert.ok(!/Gizli pencere/.test(page));
});

test('Studio presetleri uygulamanın kendi kuralıyla sahneye kuruluyor', () => {
  assert.match(read('src/admin/studio.js'), /window\.SVStudio = \{[^}]*applyPresetToCfg/);
  assert.match(read('src/web-app/store-preview.js'), /SVStudio\.applyPresetToCfg\(cfg, p\)/);
  assert.match(read('src/web-app/store-preview.js'), /new window\.SVModes\.milkdrop\(work\)/);
});

test('yalnız izinli kökenler iş verebiliyor', () => {
  assert.ok(SP.allowedOrigin('https://cayadev.com'));
  assert.ok(SP.allowedOrigin('https://www.cayadev.com'));
  assert.ok(SP.allowedOrigin('http://localhost:3000'));
  assert.ok(SP.allowedOrigin('http://127.0.0.1'));
  for (const o of ['https://evil.com', 'https://cayadev.com.evil.com', 'http://cayadev.com', 'null', '', 'http://localhost.evil.com']) {
    assert.ok(!SP.allowedOrigin(o), o);
  }
});

test('iş doğrulaması', () => {
  const md = { sv: 'store-preview', type: 'render', id: 'a1', preset: { kind: 'milkdrop', source: '[preset00]\nzoom=1.01\n' } };
  const ok = SP.checkJob(md);
  assert.ok(ok.ok);
  assert.strictEqual(ok.job.seconds, 6);
  assert.strictEqual(ok.job.preset.textures.length, 0);
  assert.strictEqual(SP.checkJob({ type: 'render' }).error, 'NOT_OURS');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { id: '../x' })).error, 'BAD_ID');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { type: 'eval' })).error, 'BAD_TYPE');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'x'.repeat(460 * 1024) } })).error, 'TOO_BIG');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: '../a.png', bytes: new Uint8Array(4) }] } })).error, 'BAD_TEXTURE');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: 'a.exe', bytes: new Uint8Array(4) }] } })).error, 'BAD_TEXTURE');
  const tex = SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: 'clouds.jpg', bytes: new Uint8Array(4), type: 'image/jpeg' }] } }));
  assert.ok(tex.ok);
  assert.strictEqual(tex.job.preset.textures[0].name, 'clouds.jpg');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { want: { seconds: 99 } })).job.seconds, 10);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'studio' } })).error, 'NO_DATA');
  assert.ok(SP.checkJob(Object.assign({}, md, { type: 'play', preset: { kind: 'studio', data: { format: 'x' } } })).ok);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'js' } })).error, 'BAD_KIND');
  assert.ok(SP.checkJob({ sv: 'store-preview', type: 'stop' }).ok);
});

test('doluluk ölçüsü boş ve patlamış kareyi düşük tutuyor', () => {
  const px = (v, n) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return d; };
  assert.strictEqual(SP.fullnessOf(px(0, 100)), 0);
  assert.strictEqual(SP.fullnessOf(px(120, 100)), 1);
  assert.ok(SP.fullnessOf(px(255, 100)) < 0);
  assert.strictEqual(SP.percentile([5, 1, 3, 2, 4], 0.95), 5);
});
