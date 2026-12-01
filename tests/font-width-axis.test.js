'use strict';
/* DEĞİŞKEN YAZI TİPİNİN GENİŞLİK EKSENİ (wdth, #1176). Kalınlık ekseni vardı; genişlik
   seçilemiyordu. Yüzün wdth aralığı FontFace'e bildirilir, metin ctx.fontStretch ile çizer,
   panel yalnız aralıktaki anahtar sözcükleri gösterir. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../src/shared/font-meta.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

test('aralık: wdth ekseni okunur, tek değerli ya da eksensiz yüz null', () => {
  assert.deepStrictEqual(M.stretchRange({ axes: [{ tag: 'wght', min: 100, max: 900 }, { tag: 'wdth', min: 75, def: 100, max: 125 }] }), [75, 125]);
  assert.strictEqual(M.stretchRange({ axes: [{ tag: 'wght', min: 100, max: 900 }] }), null);
  assert.strictEqual(M.stretchRange({ axes: [{ tag: 'wdth', min: 100, max: 100 }] }), null);
  assert.strictEqual(M.stretchRange(null), null);
  assert.deepStrictEqual(M.stretchRange({ axes: [{ tag: 'wdth', min: 5, max: 900 }] }), [25, 400], 'uç değerler sınırlanır');
});

test('anahtar sözcükler: yalnız aralıktakiler, normal her zaman; bilinmeyen değer normal', () => {
  assert.deepStrictEqual(M.stretchWords([75, 125]), ['condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded']);
  assert.deepStrictEqual(M.stretchWords([110, 160]), ['normal', 'semi-expanded', 'expanded', 'extra-expanded']);
  assert.deepStrictEqual(M.stretchWords(null), ['normal']);
  assert.strictEqual(M.stretchWord('condensed'), 'condensed');
  assert.strictEqual(M.stretchWord('75%'), 'normal');
  assert.strictEqual(M.stretchWord(undefined), 'normal');
  // Yüzdeler CSS Fonts'taki gibi
  assert.deepStrictEqual(M.STRETCH.map((s) => s[1]), [50, 62.5, 75, 87.5, 100, 112.5, 125, 150, 200]);
});

test('çizim, yüz kaydı ve panel bağlı; eski kayıt normal genişlikte', () => {
  const t = read('src/visualizer/modes/text.js');
  assert.match(t, /const want = M && M\.stretchWord \? M\.stretchWord\(T\.stretch\) : 'normal';\n\s+if \(ctx\.fontStretch !== want\) ctx\.fontStretch = want;/);
  // ctx.font yazımı fontStretch'i sıfırlar: genişlik font'tan SONRA
  assert.ok(t.indexOf("ctx.font = weight + ' '") < t.indexOf('ctx.fontStretch = want'));
  assert.match(read('src/shared/font-runtime.js'), /if \(wr\) desc\.stretch = wr\[0\] \+ '% ' \+ wr\[1\] \+ '%';/);
  const p = read('src/admin/scene-panels.js');
  assert.match(p, /return miniSelect\('Genişlik', opts, \(\) => M\.stretchWord\(txt\.stretch\)/);
  assert.match(p, /\]\.filter\(Boolean\);\n  \}\n\n  function textMotionKids/);
  const i18n = read('src/shared/i18n.js');
  for (const k of ['Dar (%75)', 'Geniş (%125)', 'Çok Geniş (%200)']) assert.ok(i18n.includes("'" + k + "':"), k);
});

test('yüz listeleri (panel ve OBS) eksenleri taşır; yol yok', () => {
  const main = read('src/main/main.js');
  assert.match(main, /function publicFace\(f\) \{/);
  assert.match(main, /const list = fontFacesForShow\(\)\.map\(publicFace\);/);
  assert.match(main, /return all\.filter\(\(f\) => fams\.has\(String\(f\.family \|\| ''\)\.toLowerCase\(\)\)\)\.map\(publicFace\);/);
  assert.match(main, /return \{ id: f\.id, family: f\.family, style: f\.style, weight: f\.weight, weightMin: f\.weightMin, weightMax: f\.weightMax, italic: f\.italic, variable: f\.variable, axes \};/);
});
