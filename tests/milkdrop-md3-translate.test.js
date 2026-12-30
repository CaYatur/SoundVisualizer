'use strict';
/* MILKDROP 3 PRESETLERİNDE DERLENMEYEN YAPILAR (#1342).
 *
 * Ölçüm: MilkDrop 3.37 ile gelen presetler, `scripts/milkdrop-compile-rate.js`.
 * 391 `.milk` dosyasında 766 aşamanın 29'u derlenmiyordu (362/390 preset
 * temiz). `get_fft` dışındaki nedenlerin hepsi aşağıda; her biri derleyicinin
 * gösterdiği satırdan presetin özgün satırına geri izlenerek bulundu. İkisi
 * ilk bakışta presetin kusuru sanılmıştı (eksik `;`, `float == int`), ikisi de
 * bizim çevirimizin hatasıydı.
 *
 * Testler davranış sınıyor: presetin yazdığı yapının geçerli GLSL'e dönüşüp
 * dönüşmediği. 10.347 presetlik korpusta bu değişikliklerin hiçbiri tek bir
 * presetin çevirisini değiştirmedi (çeviri özeti önce/sonra aynı).
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const T = require('../src/shared/milkdrop-shader.js');

const çevir = (src, stage) => T.translate(src, { stage: stage || 'comp', acc: true });
const tr = (src, stage) => çevir(src, stage).glsl;
const gövde = (src, stage) => {
  const g = tr(src, stage);
  const i = g.indexOf('void main()');
  return i < 0 ? g : g.slice(i);
};
// Yardımcılardan SONRAKİ kısım: presetin kendi küresel kodu + main
const presetKodu = (src, stage) => {
  const g = tr(src, stage);
  return g.slice(g.lastIndexOf('hmat4(') );
};

test('birden çok deyimli makro sonundaki noktalı virgülü koruyor', () => {
  /* Çağrı yeri noktalı virgülsüz yazılabiliyor (`C(v)` tek başına bir
     satır). Sondaki `;` alınırsa makronun son deyimi sonraki satıra
     yapışıyor ve sözdizimi hatası oluyor. */
  const g = presetKodu('#define C(u) q = abs(p); u = q.x + 0.01;\n' +
    'shader_body { float3 p = ret; float3 q; float v; C(v)\n ret = v; }');
  assert.match(g, /#define C\(u\) q = abs\(p\); u = q\.x \+ 0\.01;/);
});

test('tek ifadeli makronun noktalı virgülü yine atılıyor', () => {
  const g = presetKodu('#define texx tex2D(sampler_main, uv);\nshader_body { ret = texx; }');
  assert.match(g, /#define texx tex2D\(sampler_main, uv\)\s*\n/);
});

test('süslü parantezli makro küresel kodda tek satır kalıyor', () => {
  /* `}` deyim sınırı sayılınca makro ikiye bölünüyor, ikinci yarısı
     küresel kapsamda çıplak bir `if` olarak kalıyordu. */
  const g = tr('#define F if (a.w>0) {b=a;}  if (lum(b)==0) {b=a;}\n' +
    'float4 a, b;\nshader_body { F ret = b.xyz; }');
  const satır = g.split('\n').find((l) => /#define F/.test(l));
  assert.ok(satır, 'makro satırı yok');
  assert.match(satır, /if \(lum\(b\)==0(?:\.0)?\)/, 'makronun ikinci yarısı aynı satırda olmalı');
});

test('zincirleme atamanın her halkası kendi tipine çevriliyor', () => {
  const g = gövde('float3 ret1, ret2;\nshader_body { ret1 = ret2 = 0.0; ret = ret1 + ret2; }');
  assert.match(g, /ret1 = toV3\(ret2 = toV3\(0\.0\)\)/);
});

test('aşırı yüklenmiş preset fonksiyonu her tanımda kendi dönüş tipini koruyor', () => {
  /* Aynı ad dört imzayla. Sonuncusu (float4) kazanınca öteki üçünün
     `return`u toV4 ile sarılıyordu. */
  const g = tr('float m(float x, float y) { return x - y * floor(x / y); }\n' +
    'float2 m(float2 x, float2 y) { return x - y * floor(x / y); }\n' +
    'float4 m(float4 x, float4 y) { return x - y * floor(x / y); }\n' +
    'shader_body { ret.x = m(time, 2.0); }');
  assert.match(g, /float m\(float x, float y\) \{ return toF\(/);
  assert.match(g, /vec2 m\(vec2 x, vec2 y\) \{ return toV2\(/);
  assert.match(g, /vec4 m\(vec4 x, vec4 y\) \{ return toV4\(/);
  // Argüman sayısı üç imzaya da uyuyor: seçim GLSL'e kalıyor, sarmalayıcı yok
  assert.match(g, /m\(time, 2\.0\)/);
});

test('tamsayı makro gövdesi float oluyor; #if ve dizi boyutundakiler tamsayı kalıyor', () => {
  const g = tr('#define N 70\n#define TOTAL 1.2*N\n#define MAX_ITER 5\n#define K 3\n#define SIZE 4\n' +
    '#if K > 2\n#define FLAG 1\n#endif\n' +
    'shader_body { float a[SIZE]; float t = fmod(time, TOTAL); float c = 0; ' +
    'for (int n = 0; n < MAX_ITER; n++) c += t; ret = c; }');
  assert.match(g, /#define N 70\.0/);
  assert.match(g, /#define MAX_ITER 5\.0/);
  assert.match(g, /#define K 3\s*\n/, '#if içindeki ad tamsayı kalmalı');
  assert.match(g, /#define SIZE 4\s*\n/, 'dizi boyutu tamsayı kalmalı');
});

test('presetin kendi fract/mod tanımı GLSL yerleşiğini yeniden tanımlamıyor', () => {
  const g = tr('float fract(float a) { return a - floor(a); }\n' +
    'float mod(float a, float b) { return a - b * floor(a / b); }\n' +
    'shader_body { ret.x = fract(time) + mod(time, 3.0) + (time % 2.0); }');
  assert.doesNotMatch(g, /float fract\(float a\)/);
  assert.doesNotMatch(g, /float mod\(float a, float b\)/);
  assert.match(g, /float fract_p\(float a\)/);
  assert.match(g, /fract_p\(/);
  assert.match(g, /mod_p\(/);
  // `%` işlecinin karşılığı yerleşik mod'a gitmeli, presetinkine değil
  assert.match(gövde('float mod(float a, float b) { return a; }\nshader_body { ret.x = time % 2.0; }'),
    /mdMod\(time, 2\.0\)/);
});

test('ön eksiz doku adı (`sampler MyTex_001;`) doku planına giriyor', () => {
  const r = çevir('sampler MyTex_001;\nshader_body { ret = tex2D(MyTex_001, uv).xyz; }');
  assert.match(r.glsl, /tex2D\(sampler_MyTex_001, uv\)/);
  assert.ok(r.samplerPlan.some((p) => p.canon === 'sampler_MyTex_001' && p.user));
  assert.doesNotMatch(r.glsl, /[^_]MyTex_001\b(?!.*sampler_)/);
});

test('makroyla tanımlanan doku adına ön ek eklenmiyor', () => {
  const r = çevir('#define iChannel0 sampler_noise_lq\nsampler iChannel0;\n' +
    'shader_body { ret = tex2D(iChannel0, uv).xyz; }');
  assert.doesNotMatch(r.glsl, /sampler_iChannel0/);
});

test('MilkDrop 3 fare değişkeni bildiriliyor, kısaltmaları açılıyor', () => {
  const r = çevir('shader_body { ret = float3(mouse.x, mouse_y, mouse_pos.x); }', 'warp');
  assert.match(r.glsl, /uniform vec4 mouse;/);
  assert.match(r.glsl, /mouse\.y/);
  assert.match(r.glsl, /mouse\.xy\.x/);
  // Değeri artık motor veriyor (BeatDrop'un anlamıyla); yaklaşık sayılmıyor
  assert.ok(!r.soft.some((s) => /mouse/.test(s)), 'fare artık yaklaşık değil');
});

test('presetin kendi `mouse` değişkeni varsa uniform eklenmiyor', () => {
  const r = çevir('shader_body { float2 mouse = uv; ret.xy = mouse; }');
  assert.doesNotMatch(r.glsl, /uniform vec4 mouse;/);
});

test('karışık argümanlı float2x2 ve vektör fmod, sincos yardımcıları var', () => {
  const g = tr('shader_body { float2 d = uv; float2x2 m = float2x2(1, 1, d); float s, c; ' +
    'sincos(time, s, c); ret.xy = mul(uv, m) + fmod(abs(uv - 2), 4) + s + c; }');
  assert.match(g, /hmat2\(1\.0, 1\.0, d\)/);
  assert.match(g, /mat2 hmat2\(float a, float b, vec2 cd\)/);
  assert.match(g, /void sincos\(float x, out float s, out float c\)/);
  assert.match(g, /vec2 fmod\(vec2 a, float b\)/);
});

test('float2x2 karışık argümanları HLSL satır sırasını koruyor', () => {
  /* hmat2(a, b, (c, d)) satırları (a b) ve (c d) olan matris: GLSL'de
     sütun sırasıyla mat2(a, c, b, d). */
  const g = tr('shader_body { ret.x = 0; }');
  assert.match(g, /mat2 hmat2\(float a, float b, vec2 cd\)\{ return mat2\(a, cd\.x, b, cd\.y\); \}/);
  assert.match(g, /mat2 hmat2\(vec2 ab, float c, float d\)\{ return mat2\(ab\.x, c, ab\.y, d\); \}/);
  assert.match(g, /mat2 hmat2\(float a, vec2 bc, float d\)\{ return mat2\(a, bc\.y, bc\.x, d\); \}/);
});

test('cross float4 argümanı ilk üç bileşene kırpıyor', () => {
  const g = tr('shader_body { ret += abs(cross(ret, 1 + slow_roam_sin)); }');
  assert.match(g, /vec3 mdCross\(vec3 a, vec4 b\)\{ return cross\(a, b\.xyz\); \}/);
});

test('if koşulu adın O FONKSİYONDAKİ tipine göre daraltılıyor', () => {
  /* Başka bir fonksiyonda `float3 a` yerel, burada `float a` parametre.
     Tek çizelge `a`yı vec3 sanıp `(a).x == 1.0` yazıyordu. */
  const g = tr('float3 h(float3 p) { float3 a = frac(p); return a; }\n' +
    'float g(float3 p, float a) { if (a == 1) return p.x; return p.y; }\n' +
    'shader_body { ret.x = g(ret, 1.0) + h(ret).x; }');
  assert.doesNotMatch(g, /\(a\)\.x == 1/);
  assert.match(g, /if \(a == 1\.0\)/);
});

test('yerleşik vektörün değişken indeksi tamsayıya çevriliyor', () => {
  const g = gövde('shader_body { for (int i = 0; i < 3; i++) ret[i] = max(ret[i], 0.5); }');
  assert.match(g, /ret\[int\(i\)\]/);
  assert.doesNotMatch(g, /ret\[i\]/);
});

test('q33–q64: yalnız kullanan shader alır, presetin kendi adına dokunulmaz', () => {
  const tr = (src) => T.translate(src, { stage: 'comp' }).glsl;
  const plain = tr('shader_body { ret = q32; }');
  assert.doesNotMatch(plain, /_qi|q33/);
  const hi = tr('float a = q33;\nshader_body { ret = q33 + q64 * _qj.x; }');
  assert.match(hi, /uniform vec4 _qi, _qj, _qk, _ql, _qm, _qn, _qo, _qp;/);
  assert.match(hi, /  q33 = _qi\.x;/);
  assert.match(hi, /  q64 = _qp\.w;/);
  const own = tr('float2 x, q40;\nshader_body { q40 = uv; ret.xy = q40 + q41; }');
  assert.doesNotMatch(own, /q40 = _qj/);
  assert.match(own, /  q41 = _qk\.x;/);
  const engine = fs.readFileSync(path.join(__dirname, '../src/visualizer/modes/milkdrop.js'), 'utf8');
  assert.match(engine, /for \(let p = 0; p < 16; p\+\+\) \{\r?\n\s*if \(p > 7 && !L\[packs\[p\]\]\) continue;/);
});

test('fmod ve % sıfıra doğru keser (HLSL), GLSL mod gibi aşağı yuvarlamaz', () => {
  const g = T.translate('shader_body { ret.x = (uv.x - 0.5) % 0.2 + fmod(uv.y, 3); }', { stage: 'comp' }).glsl;
  assert.match(g, /mdMod\(/);
  assert.match(g, /float fmod\(float a, float b\)\{ return a - b \* trunc\(a \/ b\); \}/);
  assert.match(g, /float mdMod\(float a, float b\)\{ return fmod\(a, b\); \}/);
});

test('geçişte bütün şekiller bütün özel dalgalardan önce çizilir', () => {
  const s = fs.readFileSync(path.join(__dirname, '../src/visualizer/modes/milkdrop.js'), 'utf8');
  const order = (body) => [...body.matchAll(/this\.(_drawShapes|_drawCustomWaves)\(gl, (?:GW, GH|audio), (O|this\.oldPreset|this\.preset)\b/g)].map((m) => m[1].slice(5, 8) + (m[2] === 'this.preset' ? '+' : '-'));
  const at = s.indexOf('this._drawEmbLayer(gl, 0, dst, GW, GH);');
  assert.deepStrictEqual(order(s.slice(at, s.indexOf('this._drawEmbLayer(gl, 2, dst, GW, GH);', at))), ['Sha-', 'Sha+', 'Cus-', 'Cus+']);
  const b = s.indexOf('    _drawBack(gl, src, audio, GW, GH, oldCtx) {');
  assert.deepStrictEqual(order(s.slice(b, s.indexOf('/* Custom dalgalar.', b))), ['Sha-', 'Sha+', 'Cus-', 'Cus+']);
});
