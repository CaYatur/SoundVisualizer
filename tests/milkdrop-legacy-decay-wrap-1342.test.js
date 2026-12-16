'use strict';
/* MILKDROP 1.05 BETA EKLERİ: KANAL BAŞINA SÖNÜM VE EKSEN BAŞINA SARMA (#1342).
 *
 * Kendi tarifimizden yazıldı (milkdrop-tools/md3fix/bd16-spec.md):
 * - fDecayR/G/B ve denklemdeki decay_r/g/b: 0 tekli `decay`, değilse kanalın
 *   kendi değeri (bayta sarılarak); per_pixel düğüm başına değiştirebiliyor;
 * - nWrapMode_x/y + x_wrap_mode/y_wrap_mode (shader'sız warp) ve
 *   nEchoWrap_x/y + x_echo_wrap/y_echo_wrap (yankı katmanı):
 *   -1 eski kural, 0 kenetle, 1 tekrarla, 2 aynala.
 *
 * Asıl kapı: bu anahtarları kullanmayan presette hiçbir şey değişmiyor.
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
const close = (a, b, msg, eps) => assert.ok(Math.abs(a - b) < (eps || 1e-6), (msg || '') + ': ' + a + ' / ' + b);
const preset = (lines) => new M.Preset(lines.join('\n') + '\n', { seed: 1 });
const IN = (i) => ({ time: i / 60, fps: 60, frame: i });

// ------------------------------------------------------------ dosya ve kare değişkenleri

test('dosya anahtarları denklem adlarına bağlanıyor; yazılmayan sarma kipi -1', () => {
  const p = preset(['fDecayR=0.9', 'fDecayB=0.5', 'nWrapMode_x=2', 'nEchoWrap_y=0']);
  p.frame(IN(0));
  close(p.get('decay_r'), 0.9, 'decay_r');
  close(p.get('decay_g'), 0, 'decay_g');
  close(p.get('decay_b'), 0.5, 'decay_b');
  assert.strictEqual(p.get('x_wrap_mode'), 2);
  assert.strictEqual(p.get('y_wrap_mode'), -1);
  assert.strictEqual(p.get('x_echo_wrap'), -1);
  assert.strictEqual(p.get('y_echo_wrap'), 0);
});

test('dosyadaki sarma kipi -1..2 dışındaysa eski kural, kesirliyse aşağı', () => {
  const p = preset(['nWrapMode_x=7', 'nWrapMode_y=1.9', 'nEchoWrap_x=-3']);
  p.frame(IN(0));
  assert.strictEqual(p.get('x_wrap_mode'), -1);
  assert.strictEqual(p.get('y_wrap_mode'), 1);
  assert.strictEqual(p.get('x_echo_wrap'), -1);
});

test('kare denklemi her kare dosyadaki değerden başlıyor (birikmiyor)', () => {
  const p = preset(['fDecayR=0.5', 'per_frame_1=decay_r = decay_r + 0.1;', 'per_frame_2=x_wrap_mode = x_wrap_mode + 1;']);
  for (let i = 0; i < 5; i++) p.frame(IN(i));
  close(p.get('decay_r'), 0.6, 'decay_r');
  assert.strictEqual(p.get('x_wrap_mode'), 0);
});

test('presetin kendi adı değil: dalga ve şekil havuzları bu adları taşımıyor', () => {
  const p = preset(['per_frame_1=q1 = decay_r + decay_g + decay_b + x_wrap_mode + y_echo_wrap;']);
  p.frame(IN(0));
  close(p.get('q1'), -2, 'varsayılanların toplamı');
});

// ------------------------------------------------------------ düğüm başına sönüm

test('per_pixel sönüm yazıyorsa düğüm başına okunuyor; yazmıyorsa okunmuyor', () => {
  assert.strictEqual(preset(['per_pixel_1=decay_g = x;']).pvDecay, true);
  assert.strictEqual(preset(['per_pixel_1=zoom = 1 + decay_g;']).pvDecay, false);
  assert.strictEqual(preset(['per_frame_1=decay_g = 0.5;']).pvDecay, false);
  assert.strictEqual(preset(['per_pixel_1=Decay_B += 0.1;']).pvDecay, true);
  assert.strictEqual(preset(['per_pixel_1=zoom = 1.01;']).pvDecay, false);
});

test('düğüm kare değeriyle başlıyor, per_pixel değiştiriyor, düğümler arası sızma yok', () => {
  const p = preset(['per_frame_1=decay_r = 0.5;', 'per_pixel_1=decay_g = x;', 'per_pixel_2=decay_b = decay_b + 0.1;']);
  p.frame(IN(0));
  p.captureBase();
  const o = {};
  for (const x of [0.25, 0.75, 0.25]) {
    p.pixel(x, 0.5, 0, 0, o);
    close(o.decay_r, 0.5, 'kare değeri');
    close(o.decay_g, x, 'düğüm');
    close(o.decay_b, 0.1, 'her düğümde baştan');
  }
});

test('sönüm yazmayan presette düğüm çıktısında sönüm alanı yok (iş yok)', () => {
  const p = preset(['per_pixel_1=zoom = 1.02;']);
  p.frame(IN(0));
  p.captureBase();
  const o = p.pixel(0.5, 0.5, 0, 0, {});
  assert.strictEqual(o.decay_r, undefined);
  close(o.zoom, 1.02, 'zoom');
});

test('channelDecay: 0 tekli değer, öbürleri bayta sarılarak', () => {
  const o = M.channelDecay(0.98, 0, 1.2, -0.1);
  close(o[0], 0.98, 'tekli');
  close(o[1], 50 / 255, '1,2 -> 306 & 255');
  close(o[2], 231 / 255, '-0,1 -> 0,906');
  const p = M.channelDecay(0.5, 0.9, 1, 0);
  close(p[0], 229 / 255, '0,9');
  close(p[1], 1, '1');
  close(p[2], 0.5, 'tekli');
  assert.strictEqual(M.decayIsScalar(0, 0, 0), true);
  assert.strictEqual(M.decayIsScalar(0, 0.1, 0), false);
});

test('wrapAxis: -1 eski kural, 1 tekrar, 2 ayna, gerisi kenet', () => {
  assert.strictEqual(M.wrapAxis(-1), null);
  assert.strictEqual(M.wrapAxis(0), 'clamp');
  assert.strictEqual(M.wrapAxis(1), 'repeat');
  assert.strictEqual(M.wrapAxis(2), 'mirror');
  assert.strictEqual(M.wrapAxis(5), 'clamp');
  assert.strictEqual(M.wrapAxis(0.5), 'clamp');
  assert.strictEqual(M.wrapAxis(NaN), 'clamp');
});

// ------------------------------------------------------------ üretilen warp shader'ı

test('üretilen warp shader: kanal yoksa eski satır, varsa kanal başına çarpan', () => {
  assert.ok(M.genWarpText({ fdecay: 0.95 }).includes('    ret *= 0.95;'));
  const t = M.genWarpText({ fdecay: 0.98, fdecayr: 0.9, fdecayb: 0.5 });
  assert.ok(t.includes('    ret *= float3(0.900, 0.980, 0.500);'), t);
});

// ------------------------------------------------------------ çizici

const decayPlan = (self) => new Function(body(method('_decayPlan()'))).call(self);

test('düğüm tamponu yalnız sabit warp yolundaki kanal kullanan presette açılıyor', () => {
  global.window = { SVMilkdrop: M };
  const mk = (lines) => { const p = preset(lines); p.frame(IN(0)); return p; };
  const plain = mk(['per_frame_1=zoom = 1.01;']);
  const frameCh = mk(['per_frame_1=decay_r = 0.9;']);
  const pixCh = mk(['per_pixel_1=decay_r = x;']);
  const base = { _wantAcc: true, decayVerts: new Float32Array(3), warpPreset: null, oldPreset: null, oldWarpPreset: null };
  const s1 = Object.assign({}, base, { preset: plain });
  decayPlan(s1);
  assert.strictEqual(s1._decayOn, false, 'kullanmayan preset');
  const s2 = Object.assign({}, base, { preset: frameCh });
  decayPlan(s2);
  assert.strictEqual(s2._decayOn, true, 'kare değeri');
  const s3 = Object.assign({}, base, { preset: pixCh });
  decayPlan(s3);
  assert.strictEqual(s3._decayOn, true, 'düğüm değeri');
  const s4 = Object.assign({}, base, { preset: frameCh, warpPreset: { prog: 1 } });
  decayPlan(s4);
  assert.strictEqual(s4._decayOn, false, 'warp shader\'ı olan preset');
  const s5 = Object.assign({}, base, { preset: frameCh, _wantAcc: false });
  decayPlan(s5);
  assert.strictEqual(s5._decayOn, false, 'uyum kapalı');
  const s6 = Object.assign({}, base, { preset: plain, oldPreset: frameCh });
  decayPlan(s6);
  assert.strictEqual(s6._decayOn, true, 'geçişte eski preset kullanıyor');
  assert.strictEqual(s6._dvOld, true);
});

test('sabit warp örnekleyicisi: eksen başına kip yalnız `axes` ile, -1 eski kural', () => {
  global.window = { SVMilkdrop: M };
  const calls = [];
  const gl = {
    TEXTURE0: 0, TEXTURE_2D: 1, TEXTURE_WRAP_S: 2, TEXTURE_WRAP_T: 3,
    REPEAT: 10, CLAMP_TO_EDGE: 11, MIRRORED_REPEAT: 12,
    activeTexture() {}, bindTexture() {}, texParameteri: (t, k, v) => calls.push([k, v]),
  };
  const p = preset(['bTexWrap=1', 'nWrapMode_x=2']);
  p.frame(IN(0));
  const self = { gl, preset: p };
  self._glWrap = (v, l) => new Function('v', 'legacy', body(method('_glWrap(v, legacy)'))).call(self, v, l);
  const bind = (snap, axes) => new Function('tex', 'snap', 'axes', body(method('_bindMain(tex, snap, axes)'))).call(self, 5, snap, axes);
  bind(0.5, true);
  assert.deepStrictEqual(calls.splice(0), [[2, 12], [3, 10]]);
  bind(0.5, false);
  assert.deepStrictEqual(calls.splice(0), [[2, 10], [3, 10]], 'eski çağrı aynen');
  const q = preset(['bTexWrap=0', 'per_frame_1=y_wrap_mode = 1; x_wrap_mode = 0;']);
  q.frame(IN(0));
  self.preset = q;
  bind(0.5, true);
  assert.deepStrictEqual(calls.splice(0), [[2, 11], [3, 10]]);
});

test('sabit warp shader: kanal kapalıyken eski çarpan (uDecay), yankı sarması yalnız ikinci katmana', () => {
  const frag = SRC.slice(SRC.indexOf('const WARP_FIXED_FRAG'), SRC.indexOf('const QUAD_VERT'));
  assert.ok(frag.includes('uDecayVtx > 0.5 ? pow(max(vDecay, vec3(0.0)), vec3(uDecayExp)) : vec3(uDecay)'));
  const comp = SRC.slice(SRC.indexOf('const COMP_FIXED_FRAG'), SRC.indexOf('void main(){', SRC.indexOf('const COMP_FIXED_FRAG')));
  assert.ok(comp.includes('return vec2(echoAxis(e.x, uEchoWrap.x), echoAxis(e.y, uEchoWrap.y));'));
  // Geçişte sarma kipleri `wrap` gibi atlıyor
  const snap = SRC.slice(SRC.indexOf('const BLEND_SNAP'), SRC.indexOf('];', SRC.indexOf('const BLEND_SNAP')));
  for (const k of ['x_wrap_mode', 'y_wrap_mode', 'x_echo_wrap', 'y_echo_wrap']) assert.ok(snap.includes("'" + k + "'"), k);
});

test('yankı ekseni: kenet, tekrar ve ayna GLSL kuralıyla', () => {
  // echoAxis'in JS eşi; shader metni yukarıdaki testte sabitlendi
  const ax = (x, m) => (m === 0 ? Math.min(1, Math.max(0, x)) : m === 1 ? x - Math.floor(x)
    : m === 2 ? ((t) => (t > 1 ? 2 - t : t))(x - 2 * Math.floor(x / 2)) : x);
  close(ax(1.25, 0), 1); close(ax(1.25, 1), 0.25); close(ax(1.25, 2), 0.75); close(ax(-0.25, 2), 0.25); close(ax(1.25, -1), 1.25);
});
