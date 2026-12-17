'use strict';
/* MILKDROP 3'ÜN GÖMÜLÜ SPRITE'LARI (#1342).
 *
 * Preset dosyasının sonundaki `[SPRITEn_BEGIN]` … `[SPRITEn_END]` bölümleri:
 * okuma, kaydedilmiş ayarların kodla birleşmesi, 5–10 karışım kipleri, katmanlar,
 * dosyaya bağlı yaşam döngüsü ve resmin doku klasöründen bulunması. Bloklar bu
 * dosyada elle yazıldı; gerçek MilkDrop 3 presetleri depoya girmiyor.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const S = require('../src/shared/milkdrop-sprites.js');
const M = require('../src/shared/milkdrop.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf-8').replace(/\r\n/g, '\n');
const SRC = read('src/visualizer/modes/milkdrop.js');
function method(sig) {
  const i = SRC.indexOf('    ' + sig + ' {');
  assert.ok(i > 0, sig + ' bulunamadı');
  return SRC.slice(i + sig.length + 6, SRC.indexOf('\n    }', i));
}

const BLOCK = (o) => [
  '[SPRITE1_BEGIN]',
  'SpriteName=' + (o.name !== undefined ? o.name : 'sprites\\Ring.png'),
  'SpriteColorKey=0x102030',
  'SpriteLayer=' + (o.layer !== undefined ? o.layer : 1),
  'SpriteBlend=' + (o.blend !== undefined ? o.blend : 5),
  'SpriteAlpha=' + (o.alpha !== undefined ? o.alpha : 0.5),
  'SpriteBurn=1',
  'SpriteX=0.2', 'SpriteY=-0.4',
  'SpriteSX=-0.5', 'SpriteSY=-0.25',
  'SpriteRot=' + (o.rot !== undefined ? o.rot : 2),
  'SpriteSpeed=0.5',
  'SpriteRepeatX=2', 'SpriteRepeatY=3',
  'code_1=' + (o.code !== undefined ? o.code : 'sx = 1; sy = 1; a = 0.8;'),
  '[SPRITE1_END]',
].join('\r\n');
const FILE = (o) => '[preset00]\r\nzoom=1\r\n' + BLOCK(o || {}) + '\r\n';

test('blok okunuyor: ad ve klasör ipucu, renk anahtarı, kaydedilmiş ayarlar, kod', () => {
  const [d, more] = S.parseEmbedded(FILE());
  assert.strictEqual(more, undefined);
  assert.strictEqual(d.img, 'Ring.png');
  assert.strictEqual(d.folder, 'sprites');
  assert.strictEqual(d.colorkey, 0x102030);
  assert.strictEqual(d.code, 'sx = 1; sy = 1; a = 0.8;');
  assert.deepStrictEqual(d.emb, {
    layer: 0, blend: 5, alpha: 0.5, burn: 1, x: 0.2, y: -0.4, sx: -0.5, sy: -0.25,
    spin: -0.5, repeatx: 2, repeaty: 3,
  });
  assert.strictEqual(S.parseEmbedded(FILE({ name: 'textures\\Clouds.jpg' }))[0].folder, 'textures');
});

test('sınırlar: katman 0..4, kip 0..10, alfa 0..1; adsız ya da klasör dışı ad', () => {
  const d = S.parseEmbedded(FILE({ layer: 9, blend: 14, alpha: 3, rot: 1 }))[0];
  assert.deepStrictEqual([d.emb.layer, d.emb.blend, d.emb.alpha, d.emb.spin], [3, 10, 1, 0.5]);
  assert.deepStrictEqual(S.parseEmbedded(FILE({ name: '' })), []);
  // Yalnız son parça ad; yolun kalanı klasör ipucu sayılmıyor
  const t = S.parseEmbedded(FILE({ name: 'sprites\\..\\..\\x.png' }))[0];
  assert.deepStrictEqual([t.img, t.folder], ['x.png', '']);
  assert.deepStrictEqual(S.parseEmbedded('[preset00]\nzoom=1\n'), []);
  // .milk2 dosyasında da bölüm iki presetten sonra
  const two = '[PRESET1_BEGIN]\nzoom=1\n[PRESET1_END]\n[PRESET2_BEGIN]\nzoom=1\n[PRESET2_END]\n' + BLOCK({});
  assert.strictEqual(S.parseEmbedded(two).length, 1);
  assert.strictEqual(M.parseMilk2(two).sprites, 1, 'çift preset ayırıcısı etkilenmiyor');
});

test('kodla birleşme: ayarlar başlangıç, kaymalar ve alfa koddan sonra, dönme kendi saatiyle', () => {
  const d = S.parseEmbedded(FILE({ code: 'sx = 1; sy = 1; a = 0.8; q = blendmode + burn * 10 + repeatx * 100;' }))[0];
  const set = new S.SpriteSet(M);
  const slot = set.launch(d, { seed: 1, time: 10, frame: 600 });
  assert.ok(slot >= 0);
  assert.strictEqual(set.slots[slot].warn, '');
  const [o] = set.step({ time: 12, frame: 720 });
  assert.strictEqual(set.slots[slot].pool.get('q'), 5 + 10 + 200, 'blendmode, burn ve repeatx dosyadan başlıyor');
  assert.strictEqual(o.blendmode, 5, '0..10 kenetleniyor, 4 değil');
  assert.strictEqual(o.layer, 0, 'dosyadaki 1 en derin yuva');
  assert.ok(Math.abs(o.x - (0.5 + 0.1)) < 1e-9 && Math.abs(o.y - (0.5 - 0.2)) < 1e-9, 'kayma düzlemde, x\'e yarısı');
  assert.ok(Math.abs(o.sx - 0.5) < 1e-9 && Math.abs(o.sy - 0.75) < 1e-9);
  assert.ok(Math.abs(o.a - 0.4) < 1e-9, 'alfa çarpılıyor');
  assert.ok(Math.abs(o.rot - (-0.5 * 2)) < 1e-9, 'iki saniyede −1 radyan');
});

test('elle başlatılan sprite değişmiyor: kip yine 0..4, kayma yok', () => {
  const set = new S.SpriteSet(M);
  set.launch({ num: '01', img: 'a', colorkey: 0, init: '', code: 'blendmode = 7; x = 0.25;' }, { seed: 1 });
  const [o] = set.step({ time: 1, frame: 1 });
  assert.deepStrictEqual([o.blendmode, o.x, o.layer], [4, 0.25, undefined]);
});

test('kipler 5–10: gölgelendirici biçimi ve karışım', () => {
  const base = { r: 1, g: 0.5, b: 0.25, a: 1 };
  const got = [5, 6, 7, 8, 9, 10].map((m) => {
    const c = S.spriteColor(Object.assign({ blendmode: m }, base), M);
    return [c.blend, c.shape, c.texAlpha];
  });
  assert.deepStrictEqual(got, [
    ['mul', 5, true], ['mul', 6, true], ['premul', 7, true], ['premul', 8, true], ['mul', 9, true], ['add', 10, true],
  ]);
  // 5, 6, 9, 10 presetin a'sını yok sayıyor (MilkDrop 3'te ölçüldü); geçişteki solma kalıyor
  const half = Object.assign({}, base, { a: 0.5 });
  assert.deepStrictEqual([5, 6, 9, 10].map((m) => S.spriteColor(Object.assign({ blendmode: m }, half), M).color[3]), [1, 1, 1, 1]);
  const near = (x, y) => Math.abs(x - y) < 1 / 255 + 1e-9; // köşe rengi 8 bite iniyor
  assert.ok(near(S.spriteColor(Object.assign({ blendmode: 5, fade: 0.25 }, half), M).color[3], 0.25), 'solma');
  for (const m of [7, 8]) assert.ok(near(S.spriteColor(Object.assign({ blendmode: m, fade: 0.25 }, half), M).color[3], 0.5), 'a: ' + m);
  for (let m = 0; m <= 4; m++) assert.ok(!S.spriteColor(Object.assign({ blendmode: m }, base), M).shape, 'eski kipler değişmedi: ' + m);
  const FRAG = /const SPRITE_FRAG = `([\s\S]*?)`;/.exec(SRC)[1];
  assert.match(FRAG, /if \(uShape == 5\) outColor = vec4\(mix\(vec3\(1\.0\), k, f\), 1\.0\);/);
  assert.match(FRAG, /else if \(uShape == 6\) outColor = vec4\(mix\(vec3\(1\.0\), 1\.0 - k, f\), 1\.0\);/);
  assert.match(FRAG, /else if \(uShape == 7\) outColor = vec4\(\(1\.0 - k\) \* f, f\);/);
  assert.match(FRAG, /else if \(uShape == 8\) outColor = vec4\(0\.0, 0\.0, 0\.0, f\);/);
  assert.match(FRAG, /else if \(uShape == 9\) outColor = vec4\(mix\(vec3\(1\.0\), clamp\(t\.rgb \+ uCol\.rgb - 0\.5, 0\.0, 1\.0\), f\), 1\.0\);/);
  assert.match(FRAG, /else if \(uShape == 10\) outColor = vec4\(2\.0 \* k \* f, 1\.0\);/);
  assert.match(FRAG, /else outColor = vec4\(k, f\);/);
  const L = method('_spriteList(gl, list, burnDst, outFb, GW, GH, ySign)');
  assert.match(L, /b === 'mul'\) gl\.blendFunc\(gl\.DST_COLOR, gl\.ZERO\)/);
  assert.match(L, /b === 'premul'\) gl\.blendFunc\(gl\.ONE, gl\.ONE_MINUS_SRC_ALPHA\)/);
  assert.match(L, /gl\.disable\(gl\.BLEND\);\n\s*gl\.blendEquation\(gl\.FUNC_ADD\);/, 'denklem geri alınıyor');
});

// Motorun yöntemleri sahte bir nesne üzerinde
function engine() {
  const fn = (args, sig) => new Function(...args, method(sig));
  const e = { time: 5, frameNo: 300, _spriteIn: { time: 5, frame: 300 }, _wantAcc: true, _emb: null, _embOld: null };
  e._embSwitch = fn(['key', 'text', 'bt'], '_embSwitch(key, text, bt)').bind(e);
  e._embStep = fn([], '_embStep()').bind(e);
  return e;
}
function withWin(f) {
  const saved = { sp: global.window, };
  global.window = { SVMilkdropSprites: S, SVMilkdrop: M };
  global.hashSeed = (s) => s.length;
  try { return f(); } finally { global.window = saved.sp; delete global.hashSeed; }
}

test('yaşam döngüsü: dosyaya bağlı; geçişte kendi saatiyle söner/belirir, sert geçişte hemen', () => withWin(() => {
  const e = engine();
  e._embSwitch('A', FILE({ layer: 1 }), 2);
  assert.ok(e._emb.set && e._emb.set.count() === 1);
  assert.strictEqual(e._emb.dur, 0, 'ilk yüklemede belirme yok');
  assert.strictEqual(e._emb.set.slots[0].key, 'emb:sprites/Ring.png');
  const setA = e._emb.set;
  e._embSwitch('A', FILE({ layer: 1 }), 2);
  assert.strictEqual(e._emb.set, setA, 'aynı dosya (.milk2 ikinci aşaması) yeniden başlatmıyor');
  e._embStep();
  assert.strictEqual(e._embLists[0].length, 1);
  assert.ok(Math.abs(e._embLists[0][0].a - 0.4) < 1e-9);

  e._embSwitch('B', FILE({ layer: 4 }), 2);
  assert.strictEqual(e._embOld.set, setA);
  e._spriteIn = { time: 6, frame: 360 };
  e._embStep();
  assert.ok(Math.abs(e._embLists[0][0].a - 0.2) < 1e-9, 'eski yarı yolda');
  assert.ok(Math.abs(e._embLists[3][0].a - 0.2) < 1e-9, 'yeni yarı yolda');
  e._spriteIn = { time: 7.5, frame: 450 };
  e._embStep();
  assert.strictEqual(e._embOld, null, 'eski bitti');
  assert.strictEqual(e._embLists[0].length, 0);
  assert.ok(Math.abs(e._embLists[3][0].a - 0.4) < 1e-9);

  e._embSwitch('C', '[preset00]\nzoom=1\n', 0);
  assert.strictEqual(e._embOld, null, 'sert geçişte eski hemen gidiyor');
  e._embStep();
  assert.strictEqual(e._embLists, null);

  e._embSwitch('D', FILE({}), 0);
  e._embOff = true;
  e._embStep();
  assert.strictEqual(e._embLists, null, 'ayar kapalıyken çizilmiyor');
}));

test('katmanlar karede doğru yerde, üst katman elle başlatılanlarla', () => {
  const at = (s) => { const i = SRC.indexOf(s); assert.ok(i > 0, s); return i; };
  const step = at('this._embStep();');
  const l0 = at('this._drawEmbLayer(gl, 0, dst, GW, GH);');
  const shapes = at('this._drawShapes(gl, GW, GH, this.preset, oldCtx ? this.blendProg : 1);');
  const l1 = at('this._drawEmbLayer(gl, 1, dst, GW, GH);');
  const waves = at('this._drawCustomWaves(gl, audio, this.preset, oldCtx ? this.blendProg : 1);');
  const l2 = at('this._drawEmbLayer(gl, 2, dst, GW, GH);');
  const main = at('this._drawWaveModes(gl, GW, GH);');
  const l3 = at('this._drawEmbLayer(gl, 3, dst, GW, GH);');
  const top = at('this._drawSprites(gl, dst, fl ? fl.raw.fb : null, GW, GH);');
  assert.ok(step < l0 && l0 < shapes && shapes < l1 && l1 < waves && waves < l2 && l2 < main && main < l3 && l3 < top);
  assert.match(method('_drawSprites(gl, dst, outFb, GW, GH)'), /const top = this\._embLists \? this\._embLists\[4\] : null;/);
  assert.match(method('_drawEmbLayer(gl, layer, dst, GW, GH)'), /this\._spriteList\(gl, list, null, dst\.fb, GW, GH, -1\);/);
  assert.match(SRC, /this\._dropOld\(\);\n\s*this\._embSwitch\(baseKey, rawSrc, bt\);/);
  // Kullanılan dokular bırakılmıyor
  assert.match(method('_releaseSpriteTex()'), /for \(const E of \[this\._emb, this\._embOld\]\)/);
});

test('resim doku klasöründen: önce sprites alt klasörü; ad ayırıcısız, alt klasör sabit', () => {
  const tex = method('_spriteTexFor(key, colorkey)');
  assert.match(tex, /\[\[img, 'sprites'\], \[img, ''\]\] : \[\[img, ''\], \[img, 'sprites'\]\]/);
  const main = read('src/main/main.js');
  assert.match(main, /function textureFile\(name, sub\) \{\n  if \(sub === 'sprites'\) \{\n    return mdTex\.textureFileInfoIn\(textureDirs\(\)\.filter\(Boolean\)\.map\(\(d\) => path\.join\(d, 'sprites'\)\), name, TEX_MAX_BYTES\);/);
  assert.match(main, /ipcMain\.handle\('milkdrop:texture', \(e, name, sub\) => \{\n  const t = textureFile\(name, sub\);/);
  assert.match(read('src/main/stream-server.js'), /hooks\.mdTextureFile\(name, sub === 'sprites' \? 'sprites' : ''\)/);
  assert.match(read('src/web/web-shim.js'), /\+ \(sub === 'sprites' \? '&sub=sprites' : ''\)/);
  for (const f of ['src/main/preload-visualizer.js', 'src/main/preload-admin.js', 'src/main/preload-exporter.js']) {
    assert.match(read(f), /milkdropTexture: \(name, sub\) => ipcRenderer\.invoke\('milkdrop:texture', name, sub\)/);
  }
  // Ad yine tek parça: ayırıcı içeren ad klasörde reddediliyor
  const T = require('../src/main/milkdrop-textures.js');
  assert.strictEqual(T.resolveTexture('/tmp/tex/sprites', '../x.png'), '');
});

test('ayar, varsayılan ve İngilizce karşılıklar', () => {
  assert.match(read('src/shared/defaults.js'), /presetSprites: true,/);
  assert.match(SRC, /this\._embOff = !!\(cfg\.milkdrop && cfg\.milkdrop\.presetSprites === false\);/);
  const panel = read('src/admin/milkdrop-panel.js');
  assert.match(panel, /md\.presetSprites === false \? 0 : 1, \(v\) => \{ md\.presetSprites = Number\(v\) === 1; \}/);
  assert.ok(!/sprite bölümleri henüz yok/.test(panel), 'eski "henüz yok" notu kalktı');
  const I = read('src/shared/i18n.js');
  for (const k of ["'Preset Sprite\\'ları': 'Preset Sprites'", "'Açık (presetin istediği)': 'On (as the preset asks)'"]) {
    assert.ok(I.includes(k), k);
  }
  assert.ok(I.includes('MilkDrop 3 presets can carry their own sprites'));
  assert.ok(I.includes('MilkDrop 3 sprites embedded in presets are drawn too'));
  assert.ok(I.includes('The MilkDrop 1.05 beta keys are read too'));
});

/* Katman sırası MilkDrop 3 ekranında ölçüldü: dosyadaki 0 en üstte (comp'tan
   sonra), 1..4 derinden yüzeye. Yuvalar çizim sırasında. */
test('katman: dosya değeri MilkDrop 3 sırasıyla çizim yuvasına çevriliyor', () => {
  const slot = (v) => S.parseEmbedded(FILE({ layer: v }))[0].emb.layer;
  assert.deepStrictEqual([0, 1, 2, 3, 4].map(slot), [4, 0, 1, 2, 3]);
});
