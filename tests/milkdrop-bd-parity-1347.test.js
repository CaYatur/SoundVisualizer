'use strict';
/* #1347 İLE GELEN BEATDROP KAYNAKLI EKLERİN DAVRANIŞ EŞLİĞİ.
 *
 * #1347 shader'a get_fft_peak/get_fft_peak_hz, get_wave/get_wave_left/
 * get_wave_right, sysTime/sysDate (ve kısaltmaları), aspect_sd ve mouse
 * vektörünü (mouse_clicked/mouse_released); denklemlere saati (year …
 * totalseconds), imleci (mousex, mousey, mousedown, mouseclick) ve Ctrl+ok
 * tuşlarını (ctrllt, ctrlrt, ctrlup, ctrldn); basit dalgaya da 16 (üçgen)
 * ve 17 (havai fişek) kiplerini ekledi. Bu dosya o davranışların BeatDrop
 * kaynağından (BSD-3) okunan kurallarla örtüştüğünü sınıyor.
 *
 * Beklenen değerler BeatDrop'un kurallarından BURADA yeniden hesaplanıyor
 * (bağımsız bir model), sonra motorun kendi yöntemleri sahte bir 'this'
 * ile koşturulup çıkan sonuçla karşılaştırılıyor. Bilerek farklı bırakılan
 * üç yerde (saat girdileri per_pixel'e de veriliyor, aspect_sd = aspect,
 * tepe inişi 0,6 sn) motorun KENDİ davranışı sınanıyor.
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
  assert.ok(i > 0, sig + ' bulunamadı');
  const end = SRC.indexOf('\n    }', i);
  assert.ok(end > i, sig + ' sonu bulunamadı');
  return SRC.slice(i, end + 6);
}
const body = (src) => src.slice(src.indexOf('{') + 1, src.lastIndexOf('}'));
const run = (sig, self, ...args) => new Function(
  ...sig.slice(sig.indexOf('(') + 1, sig.indexOf(')')).split(',').map((s) => s.trim()).filter(Boolean),
  body(method(sig))).apply(self, args);
const çevir = (src) => T.translate(src, { stage: 'comp', acc: true });
const close = (a, b, msg, eps) => assert.ok(Math.abs(a - b) <= (eps === undefined ? 1e-5 : eps),
  (msg || '') + ': ' + a + ' / ' + b);

// ============================================================ duvar saati

/* BeatDrop: yerel SYSTEMTIME; totalseconds = saat*3600 + dakika*60 + saniye +
   ms/1000; hafta günü 1 = pazartesi … 7 = pazar (Pazar 0 geliyor, 7 yapılıyor). */
function bdClock(d) {
  const wd = d.getDay();
  return {
    year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), weekday: wd === 0 ? 7 : wd,
    hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(), milliseconds: d.getMilliseconds(),
    totalseconds: d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000,
  };
}

test('duvar saati: haftanın yedi günü ve gün içi anlar BeatDrop kuralıyla aynı', () => {
  // 2026-12-14 pazartesi … 2026-12-20 pazar
  for (let k = 0; k < 7; k++) {
    for (const [h, mi, s, ms] of [[0, 0, 0, 0], [9, 30, 15, 250], [23, 59, 59, 999]]) {
      const d = new Date(2026, 11, 14 + k, h, mi, s, ms);
      const self = { frameNo: k * 10 + h, clock: () => d };
      const c = run('_clockNow()', self);
      const b = bdClock(d);
      for (const key of Object.keys(b)) close(c[key], b[key], key + ' @ ' + d.toDateString(), 1e-4);
    }
  }
  const sun = run('_clockNow()', { frameNo: 1, clock: () => new Date(2026, 11, 20, 12) });
  assert.strictEqual(sun.weekday, 7, 'pazar 7');
  const mon = run('_clockNow()', { frameNo: 1, clock: () => new Date(2026, 11, 14, 12) });
  assert.strictEqual(mon.weekday, 1, 'pazartesi 1');
});

test('shader sysTime/sysDate bileşenleri denklemin saatiyle aynı kaynaktan', () => {
  // BeatDrop _c15 = (saat, dakika, saniye, totalseconds), _c16 = (yıl, ay, gün, hafta günü)
  const d = new Date(2026, 11, 17, 7, 8, 9, 10);
  const c = run('_clockNow()', { frameNo: 3, clock: () => d });
  const b = bdClock(d);
  assert.deepStrictEqual([c.hour, c.minute, c.second, +c.totalseconds.toFixed(3)],
    [b.hour, b.minute, b.second, +b.totalseconds.toFixed(3)]);
  assert.deepStrictEqual([c.year, c.month, c.day, c.weekday], [b.year, b.month, b.day, b.weekday]);
  assert.match(SRC, /gl\.uniform4f\(L\.sysTime, c\.hour, c\.minute, c\.second, c\.totalseconds\)/);
  assert.match(SRC, /gl\.uniform4f\(L\.sysDate, c\.year, c\.month, c\.day, c\.weekday\)/);
});

test('sysTime/sysDate kısaltmalarının sekizi de kendi bileşenine açılıyor', () => {
  const names = {
    sysTimeHour: 'sysTime.x', sysTimeMinute: 'sysTime.y', sysTimeSecond: 'sysTime.z', sysTimeTotalSeconds: 'sysTime.w',
    sysDateYear: 'sysDate.x', sysDateMonth: 'sysDate.y', sysDateDay: 'sysDate.z', sysDateWeekday: 'sysDate.w',
  };
  for (const [n, part] of Object.entries(names)) {
    const r = çevir('shader_body { ret = float3(' + n + ', 0, 0); }');
    assert.ok(r.glsl.includes(part), n + ' -> ' + part);
    assert.ok(!new RegExp('\\b' + n + '\\b').test(r.glsl), n + ' kalmamalı');
    const vec = part.split('.')[0];
    assert.ok(r.glsl.includes('uniform vec4 ' + vec + ';'), vec + ' uniformu');
  }
});

test('aspect_sd: bizde ekrana bağlı kip yok, aspect ile aynı (bilinen fark)', () => {
  const r = çevir('shader_body { ret = float3(aspect_sd.x, aspect_sd.y, aspect.z); }');
  assert.match(r.glsl, /aspect\.x, aspect\.y/);
  assert.doesNotMatch(r.glsl, /aspect_sd/);
});

// ============================================================ imleç ve tıklama

/* Sahte tuval ve pencere: olay dinleyicilerini toplar. */
function fakeTarget(extra) {
  const L = {};
  return Object.assign({
    L,
    addEventListener(t, f) { (L[t] || (L[t] = [])).push(f); },
    fire(t, e) { for (const f of L[t] || []) f(e || {}); },
  }, extra || {});
}
function mouseEngine(w, h) {
  w = w || 800; h = h || 400;
  const canvas = fakeTarget({ getBoundingClientRect: () => ({ left: 10, top: 20, width: w, height: h }) });
  const win = fakeTarget();
  const self = {
    canvas, _mouseBound: false,
    mouse: { x: 0.5, y: 0.5, down: 0, inside: 0, lastX: 0, lastY: 0, click: 0 },
    ctrlKeys: { lt: 0, rt: 0, up: 0, dn: 0 },
    clock: () => new Date(2026, 11, 16, 12, 0, 0, 0),
    frameNo: 1,
  };
  self._clockNow = () => run('_clockNow()', self);
  const hadWin = 'window' in globalThis;
  const oldWin = globalThis.window;
  globalThis.window = win;
  try { run('_bindMouse()', self); } finally { if (hadWin) globalThis.window = oldWin; else delete globalThis.window; }
  const at = (px, py) => ({ clientX: 10 + px * w, clientY: 20 + py * h });
  return {
    self, canvas, win,
    move: (px, py) => canvas.fire('mousemove', at(px, py)),
    down: (px, py) => canvas.fire('mousedown', at(px, py)),
    ext: () => run('_extInputs()', self),
    vec: () => Array.from(run('_mouseUniform()', self)),
  };
}
// Kare sonundaki tıklama sayacı: motorun draw() içindeki satırı
function endFrame(self) {
  assert.match(SRC, /if \(this\.mouse\.click > 0\) this\.mouse\.click--;/);
  if (self.mouse.click > 0) self.mouse.click--;
}

test('imleç konumu: denklemde y yukarı, shader vektöründe y aşağı (uv gibi), 0..1', () => {
  const m = mouseEngine(800, 400);
  for (const [px, py] of [[0, 0], [0.25, 0.75], [1, 1], [0.6, 0.1]]) {
    m.move(px, py);
    const e = m.ext();
    // BeatDrop: x = pt.x/w, y = 1 - pt.y/h
    close(e.mousex, px, 'mousex');
    close(e.mousey, 1 - py, 'mousey');
    const v = m.vec();
    close(v[0], px, 'mouse.x');
    close(v[1], py, 'mouse.y aşağı');
  }
});

test('imleç tuvalin dışındayken iki tarafta da konum -1', () => {
  const m = mouseEngine();
  m.move(0.3, 0.3);
  m.canvas.fire('mouseleave');
  const e = m.ext(), v = m.vec();
  assert.deepStrictEqual([e.mousex, e.mousey], [-1, -1]);
  assert.deepStrictEqual([v[0], v[1]], [-1, -1]);
});

test('tıklama: mousedown basılıyken 1; mouseclick tıklanan kare ve bir sonraki kare 1', () => {
  const m = mouseEngine();
  m.down(0.4, 0.2);
  let e = m.ext(), v = m.vec();
  assert.strictEqual(e.mousedown, 1);
  assert.strictEqual(e.mouseclick, 1, 'tıklanan kare');
  // shader: z = son tıklamanın x'i, tuş basılıyken artı; w = son tıklamanın y'si (aşağı), tıklandıysa artı
  close(v[2], 0.4, 'mouse.z');
  close(v[3], 0.2, 'mouse.w');
  endFrame(m.self);
  e = m.ext(); v = m.vec();
  assert.strictEqual(e.mouseclick, 1, 'ikinci kare');
  assert.ok(v[3] > 0, 'ikinci karede w artı');
  endFrame(m.self);
  e = m.ext(); v = m.vec();
  assert.strictEqual(e.mouseclick, 0, 'üçüncü kare');
  assert.strictEqual(e.mousedown, 1, 'basılı kalıyor');
  // Bırakınca: z eksi (büyüklüğü tıklamanın x'i), w eksi
  m.canvas.fire('mouseup');
  e = m.ext(); v = m.vec();
  assert.strictEqual(e.mousedown, 0);
  close(v[2], -0.4, 'bırakınca z');
  close(v[3], -0.2, 'tık geçince w');
});

test('basılıyken imleç kaysa da tıklamanın yeri saklanıyor', () => {
  const m = mouseEngine();
  m.down(0.1, 0.9);
  m.move(0.8, 0.3);
  const v = m.vec();
  close(v[0], 0.8, 'şimdiki x');
  close(v[2], 0.1, 'tıklanan x');
  close(v[3], 0.9, 'tıklanan y (aşağı)');
});

test('Ctrl+ok: Ctrl ile basınca 1, bırakınca 0; Ctrl yokken ok 1 yapmıyor; odak gidince hepsi 0', () => {
  const m = mouseEngine();
  const K = () => { const e = m.ext(); return [e.ctrllt, e.ctrlrt, e.ctrlup, e.ctrldn]; };
  m.win.fire('keydown', { key: 'ArrowLeft', ctrlKey: false });
  assert.deepStrictEqual(K(), [0, 0, 0, 0], 'Ctrl yok');
  m.win.fire('keydown', { key: 'ArrowLeft', ctrlKey: true });
  m.win.fire('keydown', { key: 'ArrowDown', ctrlKey: true });
  assert.deepStrictEqual(K(), [1, 0, 0, 1]);
  m.win.fire('keydown', { key: 'ArrowRight', ctrlKey: true });
  m.win.fire('keydown', { key: 'ArrowUp', ctrlKey: true });
  assert.deepStrictEqual(K(), [1, 1, 1, 1]);
  m.win.fire('keyup', { key: 'ArrowLeft' });
  assert.deepStrictEqual(K(), [0, 1, 1, 1]);
  m.win.fire('blur');
  assert.deepStrictEqual(K(), [0, 0, 0, 0], 'odak gidince');
});

// ============================================================ denklem girdileri

const EXT = {
  year: 2026, month: 12, day: 16, weekday: 3, hour: 21, minute: 5, second: 9,
  milliseconds: 250, totalseconds: 21 * 3600 + 5 * 60 + 9.25,
  mousex: 0.25, mousey: 0.75, mousedown: 1, mouseclick: 1, ctrllt: 1, ctrlrt: 0, ctrlup: 0, ctrldn: 1,
};

test('saat, imleç ve Ctrl+ok girdileri özel dalganın nokta koduna ve şekle ulaşıyor', () => {
  const p = new M.Preset([
    'wavecode_0_enabled=1',
    'wave_0_per_point1=r = weekday / 7;',
    'wave_0_per_point2=g = mouseclick;',
    'shapecode_0_enabled=1',
    'shape_0_per_frame1=rad = ctrldn * 0.3 + totalseconds / 100000;',
  ].join('\n') + '\n', { seed: 1 });
  assert.deepStrictEqual(p.extIn, ['weekday', 'totalseconds', 'mouseclick', 'ctrldn']);
  p.frame({ time: 0, fps: 60, frame: 1 }, EXT);
  const w = p.waves.find((x) => x && x.enabled);
  p.waveFrame(w);
  const o = p.wavePoint(w, 0.5, 0, 0, {});
  close(o.r, 3 / 7, 'nokta: weekday');
  close(o.g, 1, 'nokta: mouseclick');
  const s = p.shapes.find((x) => x && x.enabled);
  const so = p.shapeFrame(s, 0, {});
  close(so.rad, 0.3 + EXT.totalseconds / 100000, 'şekil');
});

test('saat girdileri per_pixel koduna da veriliyor (bilinen fark: BeatDrop per-vertex saat vermiyor)', () => {
  const p = new M.Preset([
    'per_frame_1=q1 = 0;',
    'per_pixel_1=rot = hour / 24 + mousex;',
  ].join('\n') + '\n', { seed: 1 });
  p.frame({ time: 0, fps: 60, frame: 1 }, EXT);
  p.captureBase();
  close(p.pixel(0.5, 0.5, 0, 0, {}).rot, 21 / 24 + 0.25, 'per_pixel saat + imleç');
});

test('imleç ve Ctrl+ok per_pixel kodunda: BeatDrop da bunları per-vertex değişkeni olarak veriyor', () => {
  const p = new M.Preset([
    'per_pixel_1=dx = mousey - mousedown + ctrlrt;',
  ].join('\n') + '\n', { seed: 1 });
  assert.deepStrictEqual(p.extIn, ['mousey', 'mousedown', 'ctrlrt']);
  p.frame({ time: 0, fps: 60, frame: 1 }, EXT);
  p.captureBase();
  close(p.pixel(0.5, 0.5, 0, 0, {}).dx, 0.75 - 1 + 0, 'per_pixel imleç');
});

// ============================================================ tayf tepesi

function tone(amp, hz) {
  const b = new Uint8Array(2048);
  for (let i = 0; i < b.length; i++) b[i] = Math.round(128 + 127 * amp * Math.sin(2 * Math.PI * hz * i / 48000));
  return b;
}

test('tepe tutma: değer tepeye ulaşınca tepe onu alıyor, iniş sırasında tepe 0\'ın altına düşmüyor', () => {
  const f = new A.MilkdropFft();
  const quiet = new Uint8Array(2048).fill(128);
  const loud = tone(0.8, 700);
  for (let n = 0; n < 40; n++) f.update(loud, 1 / 60, 0.5, 0.7);
  const bin = f.value.indexOf(Math.max(...f.value));
  close(f.peak[bin], f.value[bin], 'tepe değeri aldı');
  // Daha yüksek bir ses gelince tepe hemen yeni değere çıkıyor
  const louder = tone(1.0, 700);
  f.update(louder, 1 / 60, 0.5, 0.7);
  close(f.peak[bin], f.value[bin], 'yükselişte tepe');
  for (const buf of [quiet, tone(0.05, 700), quiet]) {
    for (let n = 0; n < 120; n++) {
      f.update(buf, n % 7 === 0 ? 1 / 30 : 1 / 60, 0.5, 0.7);
      for (let i = 0; i < A.FFT_TEX; i++) assert.ok(f.peak[i] >= 0, 'tepe >= 0');
    }
  }
});

test('tepe tutma süresi FFTDecay ile uzuyor: 0,25 sn (decay 0) … ~1 sn (decay 1\'e yakın)', () => {
  // FFTDecay = 1 iken değer hiç sönmüyor, o yüzden 0,9 kullanılıyor
  const fell = {};
  for (const D of [0, 0.5, 0.9]) {
    const f = new A.MilkdropFft();
    const loud = tone(0.8, 1000), quiet = new Uint8Array(2048).fill(128);
    for (let k = 0; k < 40; k++) f.update(loud, 1 / 60, 0.9, D);
    const bin = f.value.indexOf(Math.max(...f.value));
    const top = f.peak[bin];
    const hold = 0.25 + 0.75 * D;
    let t = 0;
    fell[D] = -1;
    for (let n = 0; n < 200; n++) {
      f.update(quiet, 1 / 60, 0.9, D);
      t += 1 / 60;
      if (f.peak[bin] < top - 1e-6) { fell[D] = t; break; }
    }
    assert.ok(fell[D] > 0, 'tepe düştü');
    // Tutma kare adımlarıyla sayılıyor; iki kare pay
    assert.ok(fell[D] >= hold - 1e-9 && fell[D] <= hold + 2 / 60 + 1e-9,
      'decay ' + D + ': düşüş ' + fell[D] + ', beklenen ' + hold);
  }
  assert.ok(fell[0] < fell[0.5] && fell[0.5] < fell[0.9], 'decay büyüdükçe tutma uzuyor');
});

test('tepe inişi: 0,6 sn zaman sabitiyle üstel (bizim seçimimiz), kare süresinden bağımsız', () => {
  const f = new A.MilkdropFft();
  const loud = tone(0.8, 1000), quiet = new Uint8Array(2048).fill(128);
  for (let k = 0; k < 40; k++) f.update(loud, 1 / 60, 0.9, 0);
  const bin = f.value.indexOf(Math.max(...f.value));
  let guard = 0;
  const top = f.peak[bin];
  while (f.peak[bin] >= top - 1e-9 && guard++ < 100) f.update(quiet, 1 / 60, 0.9, 0);
  assert.ok(guard < 100, 'iniş başladı');
  // İniş başladı; bundan sonra her adımda çarpan exp(-dt / 0,6)
  for (const dt of [1 / 60, 0.05, 0.1, 1 / 30]) {
    const before = f.peak[bin];
    f.update(quiet, dt, 0.9, 0);
    close(f.peak[bin] / before, Math.exp(-dt / 0.6), 'dt ' + dt, 1e-5);
  }
});

test('get_fft_peak dokunun 1. satırını, get_fft 0. satırını okuyor; hz işlevleri 1/Nyquist ile', () => {
  const r = çevir('shader_body { ret = float3(get_fft(uv.x), get_fft_peak(uv.x), get_fft_peak_hz(1000.0)); }');
  assert.match(r.glsl, /float get_fft\(float p\)\{ return texture\(sampler_fft, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.25\)\)\.x; \}/);
  assert.match(r.glsl, /float get_fft_peak\(float p\)\{ return texture\(sampler_fft, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.75\)\)\.x; \}/);
  assert.match(r.glsl, /float get_fft_peak_hz\(float hz\)\{ return get_fft_peak\(hz \* sv_fft_hz\); \}/);
  assert.match(r.glsl, /#define HAS_FFT_PEAK 1/);
  // sv_fft_hz = 2 / örnekleme hızı: 44,1 kHz'de BeatDrop'un sabit 1/22050 bölmesiyle aynı
  assert.match(SRC, /gl\.uniform1f\(L\.sv_fft_hz, 2 \/ \(this\._fftRate \|\| 48000\)\)/);
  close(2 / 44100, 1 / 22050, '44,1 kHz');
});

// ============================================================ dalga dokusu

test('get_wave*: sol 0. satır, sağ 1. satır, mono ikisinin ortalaması; konum 0..1 kırpılı', () => {
  const r = çevir('shader_body { ret = float3(get_wave(uv.x), get_wave_left(uv.x), get_wave_right(uv.x)); }');
  assert.match(r.glsl, /get_wave_left\(float p\)\{ return texture\(sampler_wave, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.25\)\)\.x/);
  assert.match(r.glsl, /get_wave_right\(float p\)\{ return texture\(sampler_wave, vec2\(clamp\(p, 0\.0, 1\.0\), 0\.75\)\)\.x/);
  assert.match(r.glsl, /get_wave\(float p\)\{ return \(get_wave_left\(p\) \+ get_wave_right\(p\)\) \* 0\.5; \}/);
});

test('dalga dokusu baytları: BeatDrop örneği 128\'e bölüyor; bayt çözümü aynı -1..1 aralığını veriyor', () => {
  let up = null;
  const gl = {
    TEXTURE_2D: 1, RED: 2, UNSIGNED_BYTE: 3, UNPACK_ALIGNMENT: 4,
    bindTexture() {}, pixelStorei() {},
    texSubImage2D(t, l, x, y, w, h, f, ty, data) { up = Array.from(data); },
  };
  const left = new Float32Array(576), right = new Float32Array(576);
  for (let i = 0; i < 480; i++) { left[i] = -128 + (i * 256) / 479; right[i] = 127 - (i * 255) / 479; }
  const self = { gl, warpPreset: { usesWave: true }, _waves: { left, right }, _waveTexture: () => 1 };
  run('_updateWave(audio)', self, {});
  assert.ok(up && up.length === 960, '480 x 2 yüklendi');
  const dec = (byte) => (byte / 255) * (255 / 128) - 1;
  for (const i of [0, 1, 100, 239, 240, 400, 479]) {
    // BeatDrop: fWaveform / 128
    close(dec(up[i]), left[i] / 128, 'sol ' + i, 1 / 128 + 1e-6);
    close(dec(up[480 + i]), right[i] / 128, 'sağ ' + i, 1 / 128 + 1e-6);
  }
  close(dec(128), 0, 'sessizlik');
});

// ============================================================ dalga kipleri 16–17

const glStub = new Proxy({}, {
  get(_, k) {
    if (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k)) return k;
    return () => {};
  },
});
const CLIP = /\r?\n  function clipWaveLine\(exs, eys\) \{[\s\S]*?\r?\n  \}\r?\n/.exec(SRC);
assert.ok(CLIP, 'clipWaveLine kaynaktan çıkarılamadı');
const clipWaveLine = new Function(CLIP[0] + '\nreturn clipWaveLine;')();

function drawWave(opts) {
  const fn = new Function('gl', 'GW', 'GH', 'window', 'smoothWave', 'clipWaveLine',
    body(method('_drawWaveModes(gl, GW, GH)')));
  const md3 = new Function('mode', 'c', 'clipWaveLine', body(method('_md3WaveMode(mode, c)')));
  const vol = new Function('a', body(method('_waveVolAlpha(a)')));
  const modeAlpha = new Function('a', 'mode', 'GW', body(method('_waveModeAlpha(a, mode, GW)')));
  const fileOf = new Function('P', 'key', 'dflt', body(method('_fileOf(P, key, dflt)')));
  const fileVal = new Function('key', 'dflt', body(method('_fileVal(key, dflt)')));
  const vals = Object.assign({
    wave_mode: 0, wave_a: 1, wave_r: 1, wave_g: 1, wave_b: 1, wave_x: 0.5, wave_y: 0.5,
    wave_mystery: 0, wave_brighten: 0, wave_usedots: 0, wave_thick: 0, wave_additive: 0,
    bass: 1, mid: 1, treb: 1,
  }, opts.vals || {});
  const preset = { get: (k) => vals[k], file: { params: {} }, md3: opts.md3 !== false };
  let got = null;
  const self = {
    _wantAcc: true,
    preset,
    oldPreset: opts.old ? { get: (k) => vals[k], file: { params: {} }, md3: true } : null,
    blendProg: 1,
    _fileOf: fileOf,
    _fileVal: fileVal,
    time: opts.time || 0,
    _fL: opts.L,
    _fR: opts.R,
    _rel: opts.rel || null,
    lineData: new Float32Array(4096 * 6),
    waveData: new Float32Array(8192 * 6),
    _waveVolAlpha: vol,
    _waveModeAlpha: modeAlpha,
    _bands: null,
    _blend() {},
    _strip(gl, kind, vd, vn, vbreak) { got = { vd: Float32Array.from(vd), vn, vbreak, kind }; },
    _md3WaveMode(mode, c) { return md3.call(this, mode, c, clipWaveLine); },
    _frameSpectrum() { return null; },
  };
  const copy = (src, n, out, from, to) => {
    for (let i = 0; i < n * 6; i++) out[to * 6 + i] = src[from * 6 + i];
    return n;
  };
  fn.call(self, glStub, opts.GW || 1920, opts.GH || 1080, { SVMilkdrop: M }, copy, clipWaveLine);
  return got;
}
// Y çizimden önce ters çevriliyor; beklenenler çevirmeden önceki formüller
const pt = (r, i) => [r.vd[i * 6], -r.vd[i * 6 + 1]];
function chans(seed) {
  const L = new Float32Array(576), R = new Float32Array(576);
  for (let i = 0; i < 576; i++) {
    L[i] = Math.sin(i * 0.11 + (seed || 0)) * 0.5;
    R[i] = Math.cos(i * 0.07 + (seed || 0) * 2) * 0.4;
  }
  return { L, R };
}
const aspect = (GW, GH) => [GH > GW ? GW / GH : 1, GW > GH ? GH / GW : 1];

/* BeatDrop kip 16 (üçgen), kendi hesabımızla. */
function bdTriangle(L, R, time, myst, posX, posY, GW, GH) {
  const n = 240, [aspX, aspY] = aspect(GW, GH);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = i / n;
    const ang = p * 6.28 + time * 0.2;
    const phi0 = (Math.floor(p * 3) + 0.5) / 3 * 6.28 + time * 0.2;
    let e = Math.cos(ang - phi0);
    if (Math.abs(e) < 0.02) e = e < 0 ? -0.02 : 0.02;
    let rad = (0.7 + e * (L[i] + R[i]) * 0.5 + myst) / (2 * e);
    rad = Math.max(-2, Math.min(2, rad));
    out.push([rad * Math.cos(ang) * aspY + posX, rad * Math.sin(ang) * aspX + posY]);
  }
  return out;
}

test('kip 16 üçgen: bütün noktalar BeatDrop formülüyle aynı (zaman, gizem, konum, en-boy)', () => {
  for (const [GW, GH] of [[1920, 1080], [800, 1000]]) {
    for (const [time, myst, wx, wy] of [[0, 0, 0.5, 0.5], [3.7, 0.4, 0.2, 0.8], [12.25, -0.3, 0.5, 0.5]]) {
      const { L, R } = chans(time);
      const r = drawWave({ L, R, time, GW, GH, vals: { wave_mode: 16, wave_mystery: myst, wave_x: wx, wave_y: wy } });
      const exp = bdTriangle(L, R, time, myst, wx * 2 - 1, wy * 2 - 1, GW, GH);
      assert.strictEqual(r.vn, 241, '240 nokta + kapanış');
      for (let i = 0; i < 240; i++) {
        const [x, y] = pt(r, i);
        close(x, exp[i][0], 'x ' + i, 2e-5);
        close(y, exp[i][1], 'y ' + i, 2e-5);
      }
      assert.deepStrictEqual(pt(r, 240), pt(r, 0), 'harman yokken kapanıyor');
    }
  }
});

test('kip 16 üçgen: yarıçap ±2 içinde kalıyor, geçiş sırasında kapanış noktası eklenmiyor', () => {
  const L = new Float32Array(576).fill(1), R = new Float32Array(576).fill(1);
  const r = drawWave({ L, R, vals: { wave_mode: 16, wave_mystery: 5 } });
  for (let i = 0; i < r.vn; i++) {
    const [x, y] = pt(r, i);
    assert.ok(isFinite(x) && isFinite(y) && Math.hypot(x, y) <= 2.0001, 'nokta ' + i + ': ' + x + ',' + y);
  }
  const { L: L2, R: R2 } = chans();
  const b = drawWave({ L: L2, R: R2, old: true, vals: { wave_mode: 16 } });
  assert.strictEqual(b.vn, 240, 'geçişte kapanış yok');
});

test('kip numarası BeatDrop gibi 18\'e göre: 34 kip 16, 35 kip 17, 17,9 kip 17', () => {
  const { L, R } = chans();
  const same = (a, b) => assert.deepStrictEqual(Array.from(a.vd.slice(0, a.vn * 6)), Array.from(b.vd.slice(0, b.vn * 6)));
  same(drawWave({ L, R, time: 1.3, vals: { wave_mode: 34 } }), drawWave({ L, R, time: 1.3, vals: { wave_mode: 16 } }));
  same(drawWave({ L, R, time: 1.3, vals: { wave_mode: 35 } }), drawWave({ L, R, time: 1.3, vals: { wave_mode: 17 } }));
  same(drawWave({ L, R, time: 1.3, vals: { wave_mode: 17.9 } }), drawWave({ L, R, time: 1.3, vals: { wave_mode: 17 } }));
});

/* BeatDrop kip 17 (havai fişek) konumları, kendi hesabımızla. */
function bdFireworks(L, R, time, myst, rel, posX, posY, GW, GH) {
  const [aspX, aspY] = aspect(GW, GH);
  const period = 1 - myst + 0.001;
  const phase = (time % period) / period;
  const seed = Math.trunc(time / period) * 10;
  const frac = (v) => v - Math.floor(v);
  let bx = frac(seed * 0.1345) * 2 - 1, by = frac(seed * 0.2783) * 2 - 1;
  // BeatDrop: frac(seed) > 0,3 ise merkeze çekiyor; seed 10'un katı olduğu için hiç tutmuyor
  if (frac(seed) > 0.3) { bx *= 0.3; by *= 0.3; }
  const size = Math.min(1, phase * 4);
  const boost = 1 + 2 * (rel.bass + rel.mid) * 0.5;
  const out = [];
  for (let i = 0; i < 256; i++) {
    const ang = i / 256 * 6.283185;
    const j = (i * 3) % 480;
    const dist = size * (0.7 + 0.3 * ((seed + i * 0.1) % 1)) * (0.5 + 0.5 * (L[j] + R[j]) * 0.5) * boost;
    const sw = time * 3 + ang;
    const x = bx + Math.cos(ang) * dist + Math.cos(sw) * size * 0.1;
    const y = by + Math.sin(ang) * dist + Math.sin(sw) * size * 0.1;
    out.push([x * aspY + posX, y * aspX + posY]);
  }
  return out;
}

test('kip 17 havai fişek: 256 noktanın konumu BeatDrop formülüyle aynı (patlama sırası, ses, gizem)', () => {
  for (const [time, myst, rel] of [[0.2, 0, { bass: 1, mid: 1 }], [1.6, 0, { bass: 0.4, mid: 1.3 }],
    [5.05, 0.5, { bass: 1.2, mid: 0.7 }], [9.9, -0.5, { bass: 0, mid: 0 }]]) {
    const { L, R } = chans(time);
    const r = drawWave({ L, R, time, rel, vals: { wave_mode: 17, wave_mystery: myst, wave_x: 0.3, wave_y: 0.6 } });
    const exp = bdFireworks(L, R, time, myst, rel, 0.3 * 2 - 1, 0.6 * 2 - 1, 1920, 1080);
    assert.ok(r.vn === 256 || r.vn === 257, 'nokta sayısı ' + r.vn);
    for (let i = 0; i < 256; i++) {
      const [x, y] = pt(r, i);
      close(x, exp[i][0], 'x ' + i + ' @' + time, 2e-5);
      close(y, exp[i][1], 'y ' + i + ' @' + time, 2e-5);
    }
  }
});

test('kip 17 havai fişek: alfa patlamanın yaşıyla 1 - faz^3 kadar sönüyor (bir kez uygulanıyor)', () => {
  const { L, R } = chans();
  for (const time of [0.05, 0.3, 0.6, 0.95]) {
    const r = drawWave({ L, R, time, vals: { wave_mode: 17 } });
    const ref = drawWave({ L, R, time, vals: { wave_mode: 16 } });
    const phase = (time % 1.001) / 1.001;
    close(r.vd[5] / ref.vd[5], 1 - Math.pow(phase, 3), 'sönüm @' + time, 1e-5);
  }
});
