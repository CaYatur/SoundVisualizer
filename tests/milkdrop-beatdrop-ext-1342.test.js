'use strict';
/* BEATDROP 1.5'İN PRESET DİLİ EKLERİ (#1342).
 *
 * Kendi tarifimizden yazıldı:
 * - shader işlevleri `get_fft_peak*` ve `get_wave*`;
 * - `sysTime`/`sysDate` ve `aspect_sd`;
 * - BeatDrop'un `mouse` vektörü ve denklemlerdeki saat/imleç/Ctrl+ok girdileri.
 *
 * Testler şunları sınıyor:
 * - her şeyin yalnız kullanan presete eklenmesi;
 * - presetin kendi değişkeninin ezilmemesi;
 * - tepe tutmanın bekleme ve iniş kuralı;
 * - motorun saat, imleç ve dalga dokusu hesapları.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = require('../src/shared/milkdrop-audio.js');
const T = require('../src/shared/milkdrop-shader.js');
const M = require('../src/shared/milkdrop.js');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'src/visualizer/modes/milkdrop.js'), 'utf-8');
function method(sig) {
  const i = SRC.indexOf('    ' + sig + ' {');
  assert.ok(i >= 0, sig + ' bulunamadı');
  const end = SRC.indexOf('\n    }', i);
  return SRC.slice(i, end + 6);
}
const body = (src) => src.slice(src.indexOf('{') + 1, src.lastIndexOf('}'));
const çevir = (src) => T.translate(src, { stage: 'comp', acc: true });
const close = (a, b, msg, eps) => assert.ok(Math.abs(a - b) < (eps || 1e-6), (msg || '') + ': ' + a + ' / ' + b);

// ------------------------------------------------------------ denklem girdileri

const ext = (o) => M.extInputs(Object.assign({ init: '', perFrame: '', perPixel: '', waves: [], shapes: [] }, o));

test('ek girdi yalnız okunup hiç yazılmıyorsa isteniyor', () => {
  assert.deepStrictEqual(ext({ perFrame: 'q1 = hour + minute / 60;' }), ['hour', 'minute']);
  assert.deepStrictEqual(ext({ perFrame: 'q1 = 1;' }), []);
  assert.deepStrictEqual(ext({}), []);
});

test('büyük harfle, bileşik atamayla ya da assign() ile yazılan ad verilmiyor', () => {
  assert.deepStrictEqual(ext({ perFrame: 'Second = 3; q1 = second;' }), []);
  assert.deepStrictEqual(ext({ perFrame: 'q1 = hour; minute += 1;' }), ['hour']);
  assert.deepStrictEqual(ext({ perFrame: 'assign(day, 2); q1 = day + month;' }), ['month']);
});

test('başka blokta yazılan ad da verilmiyor; dalga ve şekil blokları sayılıyor', () => {
  assert.deepStrictEqual(ext({ init: 'second = 0;', perFrame: 'q1 = second;' }), []);
  assert.deepStrictEqual(ext({ waves: [{ init: '', per_frame: 't1 = weekday;', per_point: 'x = mousex;' }] }),
    ['weekday', 'mousex']);
  assert.deepStrictEqual(ext({ shapes: [{ init: 'ctrllt = 0;', per_frame: 'x = ctrllt + ctrlup;' }] }), ['ctrlup']);
});

const EXT = {
  year: 2026, month: 12, day: 16, weekday: 3, hour: 21, minute: 5, second: 9,
  milliseconds: 250, totalseconds: 21 * 3600 + 5 * 60 + 9.25,
  mousex: 0.25, mousey: 0.75, mousedown: 1, mouseclick: 0, ctrllt: 1, ctrlrt: 0, ctrlup: 0, ctrldn: 0,
};

test('preset kare denklemi ve düğüm kodu ek girdiyi görüyor', () => {
  const p = new M.Preset([
    'per_frame_1=q1 = hour * 100 + minute;',
    'per_frame_2=q2 = mousex;',
    'per_pixel_1=zoom = 1 + ctrllt;',
  ].join('\n') + '\n', { seed: 1 });
  assert.deepStrictEqual(p.extIn, ['hour', 'minute', 'mousex', 'ctrllt']);
  p.frame({ time: 0, fps: 60, frame: 1 }, EXT);
  p.captureBase();
  close(p.get('q1'), 2105, 'q1');
  close(p.get('q2'), 0.25, 'q2');
  close(p.pixel(0.5, 0.5, 0, 0, {}).zoom, 2, 'düğüm');
});

test('presetin kendi `second`ı ezilmiyor', () => {
  const p = new M.Preset([
    'per_frame_init_1=second = 0;',
    'per_frame_1=second = second + 1;',
    'per_frame_2=q1 = second;',
  ].join('\n') + '\n', { seed: 1 });
  assert.deepStrictEqual(p.extIn, []);
  for (let i = 0; i < 3; i++) p.frame({ time: i / 60, fps: 60, frame: i }, EXT);
  close(p.get('q1'), 3, 'kendi sayacı');
});

test('dalga kare denklemi ek girdiyi görüyor', () => {
  const p = new M.Preset([
    'wavecode_0_enabled=1',
    'wave_0_per_frame1=t1 = day;',
  ].join('\n') + '\n', { seed: 1 });
  assert.deepStrictEqual(p.extIn, ['day']);
  p.frame({ time: 0, fps: 60, frame: 1 }, EXT);
  const w = p.waves.find((x) => x && x.enabled);
  p.waveFrame(w);
  close(w.pool.get('t1'), 16, 't1');
});

// ------------------------------------------------------------ tepe tutma

test('tepe tutma: değer düşünce tepe (0,25 + 0,75 x FFTDecay) sn bekliyor, sonra 0,6 sn sabitle iniyor', () => {
  const f = new A.MilkdropFft();
  const loud = new Uint8Array(2048);
  for (let i = 0; i < loud.length; i++) loud[i] = Math.floor(128 * (1 + 0.25 * Math.sin(2 * Math.PI * 1000 * i / 48000)));
  const quiet = new Uint8Array(2048).fill(128);
  const D = 0.2, hold = 0.25 + 0.75 * D;
  for (let k = 0; k < 30; k++) f.update(loud, 1 / 60, 0.9, D);
  const bin = f.value.indexOf(Math.max(...f.value));
  const top = f.peak[bin];
  assert.ok(top > 0.5, 'tepe ' + top);
  close(top, f.value[bin], 'tepe değeri izliyor');
  // Bekleme süresince tepe sabit, değer hızla iniyor
  let t = 0;
  while (t + 1 / 60 < hold - 1e-9) { f.update(quiet, 1 / 60, 0.9, D); t += 1 / 60; }
  close(f.peak[bin], top, 'beklemede sabit');
  assert.ok(f.value[bin] < top * 0.5, 'değer indi');
  // Bekleme bitince iniş: dt'den bağımsız olarak 0,6 sn'lik üstel
  f.update(quiet, 1 / 60, 0.9, D);
  f.update(quiet, 1 / 60, 0.9, D);
  const a = f.peak[bin];
  f.update(quiet, 0.1, 0.9, D);
  close(f.peak[bin] / a, Math.exp(-0.1 / 0.6), 'iniş', 1e-6);
  // Dokunun iki satırı: değer ve tepe
  assert.strictEqual(f.rows.length, 2 * A.FFT_TEX);
  assert.strictEqual(f.peakBytes[bin], Math.round(f.peak[bin] * 255));
  assert.strictEqual(f.rows[A.FFT_TEX + bin], f.peakBytes[bin]);
  f.reset();
  assert.strictEqual(f.peak[bin], 0);
});

// ------------------------------------------------------------ shader

test('yalnız get_fft_peak çağıran presete de tayf dokusu giriyor', () => {
  const r = çevir('shader_body { ret = get_fft_peak(uv.x) + get_fft_peak_hz(440.0); }');
  assert.ok(r.samplerPlan.some((p) => p.canon === T.FFT_SAMPLER));
  assert.match(r.glsl, /float get_fft_peak\(float p\)\{ return texture\(sampler_fft, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.75\)\)\.x; \}/);
  assert.match(r.glsl, /#define HAS_FFT_PEAK 1/);
});

test('get_wave: dalga dokusu, iki satır, bayttan -1..1', () => {
  const r = çevir('shader_body { ret = float3(get_wave(uv.x), get_wave_left(uv.y), get_wave_right(0.5)); }');
  const p = r.samplerPlan.find((x) => x.canon === T.WAVE_SAMPLER);
  assert.ok(p, 'planda sampler_wave');
  assert.strictEqual(p.wrap, 'clamp');
  assert.ok(!r.samplerPlan.some((x) => x.canon === T.FFT_SAMPLER), 'tayf dokusu gereksiz');
  assert.match(r.glsl, /uniform sampler2D sampler_wave;/);
  assert.match(r.glsl, /get_wave_left\(float p\)\{ return texture\(sampler_wave, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.25\)\)\.x \* \(255\.0 \/ 128\.0\) - 1\.0; \}/);
  assert.match(r.glsl, /get_wave_right\(float p\)\{ return texture\(sampler_wave, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.75\)\)/);
  // Bayt kodlaması: örnek x 128 + 128; sessizlik 0, uçlar -1 ve ~+1
  const dec = (byte) => (byte / 255) * (255 / 128) - 1;
  close(dec(128), 0, 'sessizlik');
  close(dec(0), -1, 'alt uç');
  close(dec(255), 127 / 128, 'üst uç');
});

test('kendi get_wave işlevini yazan presete ekleme yapılmıyor; kullanmayan çeviri değişmiyor', () => {
  const r = çevir('float get_wave(float p) { return p; }\nshader_body { ret = get_wave(uv.x) + get_wave_left(0.2); }');
  assert.ok(!r.samplerPlan.some((x) => x.canon === T.WAVE_SAMPLER));
  assert.doesNotMatch(r.glsl, /sampler_wave/);
  const plain = çevir('shader_body { ret = tex2D(sampler_main, uv).xyz; }');
  assert.doesNotMatch(plain.glsl, /sampler_wave|sysTime|sysDate|HAS_FFT_PEAK|uniform vec4 mouse/);
});

test('sysTime/sysDate ve kısaltmaları uniform oluyor; aspect_sd aspect', () => {
  const r = çevir('shader_body { ret = float3(sysTimeHour + sysTime.w, sysDateWeekday * sysDate.x, aspect_sd.x); }');
  assert.match(r.glsl, /uniform vec4 sysTime;/);
  assert.match(r.glsl, /uniform vec4 sysDate;/);
  assert.match(r.glsl, /sysTime\.x \+ sysTime\.w/);
  assert.match(r.glsl, /sysDate\.w \* sysDate\.x/);
  assert.match(r.glsl, /aspect\.x/);
  assert.doesNotMatch(r.glsl, /aspect_sd|sysTimeHour|sysDateWeekday/);
});

test('presetin kendi sysTime ya da aspect_sd tanımı kalıyor', () => {
  const r = çevir('float4 sysTime = float4(1,2,3,4);\n#define aspect_sd float4(2,2,1,1)\nshader_body { ret = float3(sysTime.x, aspect_sd.x, 0); }');
  assert.doesNotMatch(r.glsl, /uniform vec4 sysTime;/);
  assert.match(r.glsl, /aspect_sd/);
});

test('mouse_clicked ve mouse_released mouse vektörünün z ve w bileşeni', () => {
  const r = çevir('shader_body { ret = float3(mouse_clicked, mouse_released, mouse_x); }');
  assert.match(r.glsl, /uniform vec4 mouse;/);
  assert.match(r.glsl, /mouse\.z, mouse\.w, mouse\.x/);
});

// ------------------------------------------------------------ motor

const runMethod = (sig, self, ...args) => new Function(...sig.slice(sig.indexOf('(') + 1, sig.indexOf(')')).split(',').map((s) => s.trim()).filter(Boolean),
  body(method(sig))).apply(self, args);

test('duvar saati: yerel saat, pazar 7, toplam saniye milisaniyeli, kare başına bir kez', () => {
  let calls = 0;
  const self = { frameNo: 5, clock: () => { calls++; return new Date(2026, 11, 20, 13, 4, 5, 500); } };
  const c = runMethod('_clockNow()', self);
  assert.deepStrictEqual([c.year, c.month, c.day, c.weekday], [2026, 12, 20, 7]);
  assert.deepStrictEqual([c.hour, c.minute, c.second, c.milliseconds], [13, 4, 5, 500]);
  close(c.totalseconds, 13 * 3600 + 4 * 60 + 5.5, 'toplam');
  runMethod('_clockNow()', self);
  assert.strictEqual(calls, 1, 'aynı karede bir kez');
  self.frameNo = 6;
  self.clock = () => new Date(2026, 11, 21, 0, 0, 0, 0);
  assert.strictEqual(runMethod('_clockNow()', self).weekday, 1, 'pazartesi 1');
});

test('denklemin imleci y yukarı ve dışarıda -1; shader vektörü BeatDrop anlamında', () => {
  const self = {
    mouse: { x: 0.2, y: 0.3, down: 1, inside: 1, lastX: 0.4, lastY: 0.6, click: 2 },
    ctrlKeys: { lt: 0, rt: 1, up: 0, dn: 0 },
    _clockNow: () => ({ hour: 1 }),
  };
  const e = runMethod('_extInputs()', self);
  close(e.mousex, 0.2, 'x');
  close(e.mousey, 0.7, 'y yukarı');
  assert.deepStrictEqual([e.mousedown, e.mouseclick, e.ctrlrt, e.ctrllt, e.hour], [1, 1, 1, 0, 1]);
  const v = runMethod('_mouseUniform()', self);
  assert.deepStrictEqual(Array.from(v).map((x) => +x.toFixed(4)), [0.2, 0.3, 0.4, 0.6]);
  Object.assign(self.mouse, { inside: 0, down: 0, click: 0 });
  const e2 = runMethod('_extInputs()', self);
  assert.deepStrictEqual([e2.mousex, e2.mousey, e2.mousedown, e2.mouseclick], [-1, -1, 0, 0]);
  const v2 = runMethod('_mouseUniform()', self);
  assert.deepStrictEqual(Array.from(v2).map((x) => +x.toFixed(4)), [-1, -1, -0.4, -0.6]);
});

test('ek girdiler yalnız isteyen preset varken hesaplanıyor; tıklama iki kare sürüyor', () => {
  assert.match(SRC, /const ext = wantsExt\(this\.preset\) \|\| wantsExt\(this\.oldPreset\) \? this\._extInputs\(\) : null;/);
  assert.match(SRC, /this\.preset\.frame\(inputs, ext\);/);
  assert.match(SRC, /if \(this\.mouse\.click > 0\) this\.mouse\.click--;/);
  assert.match(SRC, /m\.click = 2;/);
});

test('dalga dokusu: uyum açıkken hizalanmış örnekler, kapalıyken en yeni ham baytlar', () => {
  let up = null;
  const gl = {
    TEXTURE_2D: 1, RED: 2, UNSIGNED_BYTE: 3, UNPACK_ALIGNMENT: 4,
    bindTexture() {}, pixelStorei() {},
    texSubImage2D(t, l, x, y, w, h, f, ty, data) { up = { w, h, data: Array.from(data) }; },
  };
  const left = new Float32Array(576), right = new Float32Array(576);
  left[0] = 64; right[0] = -200; left[479] = -1.4;
  const self = {
    gl, compPreset: { usesWave: true }, _waves: { left, right },
    _waveTexture: () => 9,
  };
  runMethod('_updateWave(audio)', self, {});
  assert.deepStrictEqual([up.w, up.h], [480, 2]);
  assert.deepStrictEqual([up.data[0], up.data[480], up.data[479], up.data[1]], [192, 0, 127, 128]);
  // Uyum kapalı: hizalama yok, kanalın en yeni 480 baytı
  const tl = new Uint8Array(1024).fill(100); tl[1023] = 7;
  self._waves = null;
  runMethod('_updateWave(audio)', self, { timeBytes: tl, timeL: tl, timeR: null });
  assert.deepStrictEqual([up.data[479], up.data[0], up.data[959]], [7, 100, 7]);
  // Kullanan preset yoksa hiç yüklenmiyor
  up = null;
  self.compPreset = { usesWave: false };
  runMethod('_updateWave(audio)', self, { timeBytes: tl });
  assert.strictEqual(up, null);
});
