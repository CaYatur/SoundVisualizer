'use strict';
/* GÖLGELENDİRİCİSİ DOSYADA OLMAYAN MILKDROP 3 PRESETLERİ (#1342).
 *
 * Yer tutucu warp + dosyanın "yalnız MilkDrop 3'te çalışır" notu birlikte: panel
 * presetin neden boş göründüğünü söylüyor, motor hiçbir şeyi atlatmıyor. Örnekler
 * bu dosyada elle yazıldı. Ölçüm: MD3 paketinin 390 .milk dosyasında 70 eşleşme,
 * 10.347 presetlik korpusta 0.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../src/shared/milkdrop.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf-8').replace(/\r\n/g, '\n');
const NOTE = '// This shader works only with MD3 :)';
const milk = (warp, comp) => [
  'MILKDROP_PRESET_VERSION=201', '[preset00]', 'fDecay=0.98', 'per_frame_1=q5 = time;',
  ...warp.map((l, i) => 'warp_' + (i + 1) + '=`' + l),
  ...comp.map((l, i) => 'comp_' + (i + 1) + '=`' + l),
].join('\r\n');
const STUB = ['shader_body', '{', '// sample previous frame', 'ret = tex2D(sampler_main, uv).xyz;', '', 'ret *= 0.94; //or try: ret -= 0.004;', '}'];
const PASS = ['shader_body', '{', '    ret = GetPixel(uv);', '}'];
const REAL = ['shader_body', '{', 'ret = tex2D(sampler_main, uv).xyz * (0.5 + 0.5*sin(time + uv.x*9));', '}'];

// Yazarın notu yorum satırı olarak dosyada
const withNote = (warp, comp) => milk(warp, comp).replace('[preset00]', '[preset00]\r\n' + 'warp_0=`' + NOTE);

test('yer tutucu warp + not: işaretleniyor', () => {
  assert.strictEqual(M.md3Placeholder(withNote(STUB, PASS)), 1);
  // Boş gövde de yer tutucu
  assert.strictEqual(M.md3Placeholder(withNote(['shader_body', '{', '}'], PASS)), 1);
  // Comp'taki küçük son işlem sonucu değiştirmiyor: belirleyici warp
  assert.strictEqual(M.md3Placeholder(withNote(STUB, ['shader_body', '{', 'uv = 1-uv; ret = GetPixel(uv); ret*=1.8;', '}'])), 1);
});

test('not tek başına ya da yer tutucu tek başına yetmiyor', () => {
  assert.strictEqual(M.md3Placeholder(withNote(REAL, PASS)), 0, 'gölgelendiricisi dosyada olan, aynı notu taşıyan');
  assert.strictEqual(M.md3Placeholder(milk(STUB, PASS)), 0, 'not yok: sıradan bir sönme presetidir');
  assert.strictEqual(M.md3Placeholder(''), 0);
  assert.strictEqual(M.md3Placeholder(null), 0);
});

test('.milk2: iki preset ayrı bakılıyor', () => {
  const one = withNote(STUB, PASS);
  const real = milk(REAL, PASS);
  const dbl = (a, b) => 'blending_pattern=side\n[PRESET1_BEGIN]\n' + a + '\n[PRESET1_END]\n[PRESET2_BEGIN]\n' + b + '\n[PRESET2_END]\n';
  assert.strictEqual(M.md3Placeholder(dbl(one, real)), 1);
  assert.strictEqual(M.md3Placeholder(dbl(one, one)), 2);
  assert.strictEqual(M.md3Placeholder(dbl(real, real)), 0);
});

test('panel söylüyor (TR/EN), motor atlatmıyor', () => {
  const panel = read('src/admin/milkdrop-panel.js');
  assert.match(panel, /return M && M\.md3Placeholder && md\.source \? M\.md3Placeholder\(md\.source\) : 0;/);
  assert.match(panel, /Bu presetin gölgelendiricisi dosyada yok/);
  const I = read('src/shared/i18n.js');
  assert.ok(I.includes('This preset’s shader is not in the file'));
  // Çizici bu bilgiyi kullanmıyor: preset dosyadaki hâliyle çiziliyor
  assert.ok(!/md3Placeholder/.test(read('src/visualizer/modes/milkdrop.js')));
});
