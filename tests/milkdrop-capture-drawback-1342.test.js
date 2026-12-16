'use strict';
/* MILKDROP 1.05 BETA EKLERİ: ARKA ÇİZİM, DOKU YAKALAMA VE ŞEKİL SARMASI (#1342).
 *
 * Kendi tarifimizden yazıldı (milkdrop-tools/md3fix/bd16-spec.md):
 * - wavecode_N_bDrawBack / shapecode_N_bDrawBack: öğe önceki kareye, warp'tan önce;
 * - shapecode_N_tex_capture (vars. 1), tex_cx / tex_cy (vars. 0,5): dokulu şeklin
 *   yakaladığı görüntü, merkezi ve tutulan anlık görüntü;
 * - shapecode_N_x_wrap_mode / y_wrap_mode (vars. -1): dokulu şeklin eksen başına sarması.
 *
 * Asıl kapı: varsayılan değerlerle eski dokulu şeklin aynısı, ek kopya yok.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../src/shared/milkdrop.js');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'src/visualizer/modes/milkdrop.js'), 'utf-8').replace(/\r\n/g, '\n');
function method(sig) {
  const i = SRC.indexOf('    ' + sig + ' {');
  assert.ok(i >= 0, sig + ' bulunamadı');
  const end = SRC.indexOf('\n    }', i);
  return SRC.slice(i, end + 6);
}
const body = (src) => src.slice(src.indexOf('{') + 1, src.lastIndexOf('}'));
const preset = (lines) => new M.Preset(lines.join('\n') + '\n', { seed: 1 });
const IN = (i) => ({ time: i / 60, fps: 60, frame: i });

// ------------------------------------------------------------ dosya ve denklem

test('şekil anahtarları okunuyor; yazılmayanlar varsayılan', () => {
  const p = preset([
    'shapecode_0_enabled=1', 'shapecode_0_textured=1', 'shapecode_0_tex_capture=0',
    'shapecode_0_tex_cx=0.25', 'shapecode_0_x_wrap_mode=2', 'shapecode_0_bDrawBack=1',
    'shapecode_1_enabled=1',
  ]);
  p.frame(IN(0));
  const [a, b] = p.shapes.filter((s) => s.enabled);
  const o = p.shapeFrame(a, 0, {});
  assert.strictEqual(a.drawBack, true);
  assert.strictEqual(o.tex_capture, 0);
  assert.strictEqual(o.tex_cx, 0.25);
  assert.strictEqual(o.tex_cy, 0.5);
  assert.strictEqual(o.x_wrap_mode, 2);
  assert.strictEqual(o.y_wrap_mode, -1);
  const d = p.shapeFrame(b, 0, {});
  assert.strictEqual(b.drawBack, false);
  assert.strictEqual(d.tex_capture, 1);
  assert.strictEqual(d.tex_cx, 0.5);
  assert.strictEqual(d.x_wrap_mode, -1);
});

test('dosyadaki şekil sarma kipi -1..2 dışındaysa -1', () => {
  const p = preset(['shapecode_0_enabled=1', 'shapecode_0_x_wrap_mode=7', 'shapecode_0_y_wrap_mode=-4']);
  p.frame(IN(0));
  const o = p.shapeFrame(p.shapes.find((s) => s.enabled), 0, {});
  assert.strictEqual(o.x_wrap_mode, -1);
  assert.strictEqual(o.y_wrap_mode, -1);
});

test('şeklin kare denklemi yeni değişkenleri yazıyor; her örnekte dosyadan başlıyor', () => {
  const p = preset([
    'shapecode_0_enabled=1', 'shapecode_0_num_inst=2',
    'shape_0_per_frame1=tex_capture = instance; tex_cx = tex_cx + 0.1; y_wrap_mode = 1;',
  ]);
  p.frame(IN(0));
  const s = p.shapes.find((x) => x.enabled);
  const o0 = Object.assign({}, p.shapeFrame(s, 0, {}));
  const o1 = Object.assign({}, p.shapeFrame(s, 1, {}));
  assert.strictEqual(o0.tex_capture, 0);
  assert.strictEqual(o1.tex_capture, 1);
  assert.ok(Math.abs(o1.tex_cx - 0.6) < 1e-9, 'birikmedi');
  assert.strictEqual(o1.y_wrap_mode, 1);
});

test('dalganın arka çizim bayrağı', () => {
  const p = preset(['wavecode_0_enabled=1', 'wavecode_0_bDrawBack=1', 'wavecode_1_enabled=1']);
  const [a, b] = p.waves.filter((w) => w.enabled);
  assert.strictEqual(a.drawBack, true);
  assert.strictEqual(b.drawBack, false);
});

// ------------------------------------------------------------ yakalama yuvası

function capSelf() {
  const log = [];
  const self = {
    _shapeSrcTex: 'SRC', _backCap: null, oldPreset: null, blendProg: 1,
    gl: { deleteTexture: (t) => log.push('del ' + t), deleteFramebuffer() {} },
    _copyInto: (t, from) => { log.push('copy ' + from.name); return { tex: 'HELD:' + from.name, fb: 1 }; },
  };
  self._capSet = (r, tex, cx, cy, own) => new Function('r', 'tex', 'cx', 'cy', 'own',
    body(method('_capSet(r, tex, cx, cy, own)'))).call(self, r, tex, cx, cy, own);
  // Karalama nesnesi yeniden kullanılıyor: karşılaştırma için kopyası
  self.cap = (i, o, incoming, back) => {
    const r = new Function('i', 'o', 'incoming', 'back',
      body(method('_shapeCapture(i, o, incoming, back)'))).call(self, i, o, incoming, back);
    return r && Object.assign({}, r);
  };
  self.end = () => new Function('src', 'dst', body(method('_captureEnd(src, dst)')))
    .call(self, { name: 'src' }, { name: 'dst' });
  return { self, log };
}
const sh = (cap, cx, cy) => ({ tex_capture: cap, tex_cx: cx === undefined ? 0.5 : cx, tex_cy: cy === undefined ? 0.5 : cy });

test('ilk kare: önde eski dokulu şekil (kendi merkeziyle), arkada çizilecek yakalama yok', () => {
  const { self } = capSelf();
  assert.deepStrictEqual(self.cap(0, sh(1, 0.3), true, false), { tex: 'SRC', cx: 0.3, cy: 0.5, own: false });
  assert.strictEqual(self.cap(1, sh(1), true, true), false);
});

test('canlı yakalama: önceki kare + önceki karenin merkezi, kopya yok', () => {
  const { self, log } = capSelf();
  self.cap(0, sh(1, 0.3), true, false);
  self.end();
  assert.deepStrictEqual(log, [], 'canlı yuva kopyalanmıyor');
  // Bu karede merkez değişse de örnek bir önceki karenin yakalaması
  assert.deepStrictEqual(self.cap(0, sh(1, 0.9), true, false), { tex: 'SRC', cx: 0.3, cy: 0.5, own: false });
  self.end();
  assert.deepStrictEqual(self.cap(0, sh(1, 0.9), true, false), { tex: 'SRC', cx: 0.9, cy: 0.5, own: false });
});

test('tutma: canlıdan geçince son yakalama (önceki kare), hiç yoksa bu kare; sonra donuk', () => {
  const a = capSelf();
  a.self.cap(0, sh(1, 0.4), true, false);
  a.self.end();
  a.self.cap(0, sh(0, 0.8), true, false);
  a.self.end();
  assert.deepStrictEqual(a.log, ['copy src'], 'canlıdan: önceki karenin sonu');
  assert.deepStrictEqual(a.self.cap(0, sh(0, 0.1), true, false), { tex: 'HELD:src', cx: 0.4, cy: 0.5, own: true });
  a.self.end();
  assert.deepStrictEqual(a.log, ['copy src'], 'tutulan yuva yeniden kopyalanmıyor');

  const b = capSelf();
  b.self.cap(0, sh(0, 0.7), true, false);
  b.self.end();
  assert.deepStrictEqual(b.log, ['copy dst'], 'yakalama yoksa bu kare');
  assert.deepStrictEqual(b.self.cap(0, sh(0), true, true), { tex: 'HELD:dst', cx: 0.7, cy: 0.5, own: true },
    'arka çizim de tutulan görüntüyü okuyor');
});

test('örneklerden biri yakala derse yuva canlı kalıyor', () => {
  const { self, log } = capSelf();
  self.cap(0, sh(0), true, false);
  self.cap(0, sh(0.2), true, false);
  self.end();
  assert.deepStrictEqual(log, []);
  assert.strictEqual(self._caps[0].state, 'live');
});

test('kullanılmayan yuva bırakılıyor; geçişte gelen presetin merkezi kazanıyor', () => {
  const { self, log } = capSelf();
  self.cap(0, sh(0), true, false);
  self.end();
  self.end();
  assert.deepStrictEqual(log, ['copy dst', 'del HELD:dst']);
  assert.strictEqual(self._caps[0], null);
  // Gelen preset önce ya da sonra çizilse de merkez onun
  self.cap(1, sh(1, 0.2), false, false);
  self.cap(1, sh(1, 0.6), true, false);
  self.cap(1, sh(1, 0.9), false, false);
  self.end();
  assert.strictEqual(self._caps[1].cx, 0.6);
});

test('geçişin ortasında tutulan yuva bir kez bu kareden yenileniyor', () => {
  const { self, log } = capSelf();
  self.oldPreset = {};
  self.blendProg = 0.2;
  self.cap(0, sh(0, 0.3), true, false);
  self.end();
  self.blendProg = 0.4;
  self.cap(0, sh(0, 0.35), true, false);
  self.end();
  self.blendProg = 0.55;
  self.cap(0, sh(0, 0.45), true, false);
  self.end();
  self.blendProg = 0.7;
  self.cap(0, sh(0), true, false);
  self.end();
  assert.deepStrictEqual(log, ['copy dst', 'copy dst']);
  assert.strictEqual(self._caps[0].hcx, 0.45);
});

test('arka çizimde canlı yakalama önceki karenin kopyasından', () => {
  const { self } = capSelf();
  self.cap(0, sh(1), true, true);
  self.end();
  assert.strictEqual(self.cap(0, sh(1), true, true), false, 'kopya yoksa çizilmiyor');
  self._backCap = { tex: 'BACK' };
  assert.deepStrictEqual(self.cap(0, sh(1), true, true), { tex: 'BACK', cx: 0.5, cy: 0.5, own: true });
});

// ------------------------------------------------------------ örnekleme durumu

function texSelf(legacy) {
  const calls = [];
  const gl = {
    TEXTURE_2D: 1, TEXTURE_WRAP_S: 2, TEXTURE_WRAP_T: 3, REPEAT: 10, CLAMP_TO_EDGE: 11, MIRRORED_REPEAT: 12,
    getTexParameter: (t, k) => (k === 2 ? legacy[0] : legacy[1]),
    bindTexture: (t, x) => calls.push(['bind', x]),
    texParameteri: (t, k, v) => calls.push([k === 2 ? 'S' : 'T', v]),
    uniform1f: (l, v) => calls.push([l, v]),
    uniform2f: (l, a, b) => calls.push([l, a, b]),
    uniform2i: (l, a, b) => calls.push([l, a, b]),
  };
  const self = { gl, locShapeTex: { on: 'on', off: 'off', wrap: 'wrap' }, _shapeSrcTex: 'SRC' };
  self._glWrap = (v, l) => new Function('v', 'legacy', body(method('_glWrap(v, legacy)'))).call(self, v, l);
  self.state = (cap, o) => new Function('gl', 'cap', 'o', body(method('_shapeTexState(gl, cap, o)'))).call(self, gl, cap, o);
  self.restore = () => new Function('gl', body(method('_shapeTexRestore(gl)'))).call(self, gl);
  return { self, calls };
}
global.window = { SVMilkdrop: M };
const W = (x, y) => ({ x_wrap_mode: x, y_wrap_mode: y });

test('varsayılan dokulu şekil: tek bir değişiklik yok', () => {
  const { self, calls } = texSelf([10, 10]);
  assert.strictEqual(self.state({ tex: 'SRC', cx: 0.5, cy: 0.5, own: false }, W(-1, -1)), false);
  assert.deepStrictEqual(calls, [['on', 0]]);
  const n = texSelf([10, 10]);
  assert.strictEqual(n.self.state(null, W(2, 2)), false, 'uyum kapalı');
  assert.deepStrictEqual(n.calls, [['on', 0]]);
});

test('eksen kipi: -1 o anki adresleme, diğerleri kendi kipi; önceki kare sonra geri', () => {
  const { self, calls } = texSelf([11, 10]);
  assert.strictEqual(self.state({ tex: 'SRC', cx: 0.5, cy: 0.5, own: false }, W(2, -1)), true);
  assert.deepStrictEqual(calls.splice(0), [['on', 0], ['S', 12], ['T', 10]]);
  self.restore();
  assert.deepStrictEqual(calls, [['bind', 'SRC'], ['S', 11], ['T', 10]]);
});

test('merkez kaydırılmışsa sarma shader\'da, donanım tekrarlı', () => {
  const { self, calls } = texSelf([11, 11]);
  self.state({ tex: 'SRC', cx: 0.3, cy: 0.75, own: false }, W(-1, 2));
  assert.deepStrictEqual(calls, [['on', 1], ['off', 0.3 - 0.5, 0.25], ['wrap', 0, 2], ['S', 10], ['T', 10]]);
});

test('tutulan görüntü kendi dokusunda, o anki adreslemeyle; önceki kareye dokunulmuyor', () => {
  const { self, calls } = texSelf([11, 10]);
  assert.strictEqual(self.state({ tex: 'HELD', cx: 0.5, cy: 0.5, own: true }, W(-1, -1)), false);
  assert.deepStrictEqual(calls, [['bind', 'HELD'], ['on', 0], ['S', 11], ['T', 10]]);
});

// ------------------------------------------------------------ arka çizim

test('arka çizim: sıra eski şekiller, eski dalgalar, yeni şekiller, yeni dalgalar; kopya yalnız şekil varsa', () => {
  const log = [];
  const mk = (shBack, wvBack) => ({
    shapes: [{ enabled: true, drawBack: shBack }], waves: [{ enabled: true, drawBack: wvBack }],
  });
  const run = (P, O) => {
    log.length = 0;
    const self = {
      preset: P, oldPreset: O, blendProg: 0.25,
      _drawShapes: (gl, GW, GH, X, am, back) => log.push(['S', X === P ? 'new' : 'old', am, back]),
      _drawCustomWaves: (gl, audio, X, am, back) => log.push(['W', X === P ? 'new' : 'old', am, back]),
      _copyInto: (t, from) => { log.push(['copy', from]); return 'CAP'; },
      _waveSamples: () => log.push(['samples']),
      _fileVal: (k, d) => d,
    };
    self._backItems = (X) => new Function('P', body(method('_backItems(P)'))).call(self, X);
    const gl = { FRAMEBUFFER: 1, bindFramebuffer: () => log.push(['bind']), viewport() {} };
    new Function('gl', 'src', 'audio', 'GW', 'GH', 'oldCtx', body(method('_drawBack(gl, src, audio, GW, GH, oldCtx)')))
      .call(self, gl, { fb: 1, tex: 2 }, {}, 8, 8, O ? {} : null);
    return self;
  };
  run(mk(false, false), null);
  assert.deepStrictEqual(log, [], 'arka öğe yoksa hiçbir şey');
  const s = run(mk(true, false), mk(false, true));
  assert.strictEqual(s._backCap, 'CAP');
  assert.deepStrictEqual(log.map((x) => x.join(' ')), [
    'copy [object Object]', 'bind', 'samples',
    'S old 0.75 true', 'W old 0.75 true', 'S new 0.25 true', 'W new 0.25 true']);
  run(mk(false, true), null);
  assert.deepStrictEqual(log.map((x) => x[0]), ['bind', 'samples', 'S', 'W'], 'yalnız dalga: kopya yok');
});

test('kaynak: ön çizim arka öğeleri atlıyor, arka çizim warp\'tan önce, yakalama kare sonunda', () => {
  const ds = method('_drawShapes(gl, GW, GH, preset, am, back)');
  assert.match(ds, /if \(acc \? !!s\.drawBack !== !!back : back\) continue;/);
  const cw = method('_drawCustomWaves(gl, audio, preset, am, back)');
  assert.match(cw, /if \(acc \? !!w\.drawBack !== !!back : back\) continue;/);
  const back = SRC.indexOf('this._drawBack(gl, src, audio, GW, GH, oldCtx)');
  const warp = SRC.indexOf('// --- 3. WARP GEÇİŞİ');
  const wave = SRC.indexOf('this._updateWave(audio);');
  assert.ok(wave >= 0 && back > wave && warp > back, 'dalga verisinden sonra, warp\'tan önce');
  const end = SRC.indexOf('this._captureEnd(src, dst)');
  assert.ok(end > SRC.indexOf('this._drawBorders(gl);') && end < SRC.indexOf('--- 6. COMP'), 'kenarlıktan sonra, comp\'tan önce');
});

test('şekil shader\'ı: kapalıyken eski örnekleme, açıkken sarma ve sarmalı kaydırma', () => {
  const frag = SRC.slice(SRC.indexOf('const SHAPE_TEX_FRAG'), SRC.indexOf('const SPRITE_VERT'));
  assert.match(frag, /if \(uTexOn > 0\.5\) uv = fract\(vec2\(texAxis\(uv\.x, uTexWrap\.x\), texAxis\(uv\.y, uTexWrap\.y\)\) \+ uTexOff\);/);
  assert.match(frag, /outColor = texture\(uSrc, uv\) \* vCol;/);
});
