'use strict';
/* VARSAYILAN DALGANIN KİPLERİ (#560).
 *
 * Kaynak milkdropfs.cpp:2666-3035 (jecassis/foo_vis_milk2 5b44cea). Kipler
 * hangi kanalı okuduklarında ve kaç çizgi çizdiklerinde birbirinden
 * ayrılıyor; motor bunların bir kısmını tek bir "iki kanalın ortalaması,
 * çift çizgi" davranışına indirmişti:
 *   - kip 0 (çember, korpusun %28,6'sı) SAĞ kanalı okuyor, ortalamayı değil;
 *   - kip 4 (yatay "el yazısı", %4,8) Y'yi SOL kanaldan alıyor, X'i sağdan;
 *   - kip 6 (%7,3) TEK çizgi, kip 7 (%25,6) iki çizgi.
 *
 * Testler motorun kendi `_drawWaveModes` gövdesini sahte bir `this` ile
 * ÇALIŞTIRIYOR ve çıkan tepe noktalarını kaynaktan elle türetilmiş
 * değerlerle karşılaştırıyor; böylece "kod şu satırı içeriyor" değil
 * "şu noktayı çiziyor" sınanıyor.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(root, 'src/visualizer/modes/milkdrop.js'), 'utf-8');
const MD = require('../src/shared/milkdrop.js');

// Bir sınıf yönteminin gövdesini kaynaktan söker (girintiye göre)
function method(sig) {
  const i = SRC.indexOf('    ' + sig + ' {');
  assert.ok(i > 0, sig + ' bulunamadı');
  const end = SRC.indexOf('\n    }', i);
  assert.ok(end > i, sig + ' sonu bulunamadı');
  return SRC.slice(i, end + 6);
}
const body = (src) => src.slice(src.indexOf('{') + 1, src.lastIndexOf('}'));

const glStub = new Proxy({}, {
  get(_, k) {
    if (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k)) return k;
    return () => {};
  },
});

/* Motorun `_drawWaveModes`ini koşturur ve çizilen tepe noktalarını verir.
   `smoothWave` yerine birebir kopyalayan bir taklit veriliyor: bu test
   noktaların KONUMUNU sınıyor, yumuşatmanın kendisi ayrı test dosyasında. */
// Açılı çizginin kırpması modül düzeyinde (kip 6/7 ve MilkDrop 3'ün 8–11'i)
const CLIP = /\r?\n  function clipWaveLine\(exs, eys\) \{[\s\S]*?\r?\n  \}\r?\n/.exec(SRC);
assert.ok(CLIP, 'clipWaveLine kaynaktan çıkarılamadı');
const clipWaveLine = new Function(CLIP[0] + '\nreturn clipWaveLine;')();

function drawWave(opts) {
  const fn = new Function('gl', 'GW', 'GH', 'window', 'smoothWave', 'clipWaveLine',
    body(method('_drawWaveModes(gl, GW, GH)')));
  const md3 = new Function('mode', 'c', 'clipWaveLine', body(method('_md3WaveMode(mode, c)')));
  const vol = new Function('a', body(method('_waveVolAlpha(a)')));
  const modeAlpha = new Function('a', 'mode', 'GW', body(method('_waveModeAlpha(a, mode, GW)')));
  // Sesle sönmenin anahtarı ve aralığı dosyadan okunuyor (#580)
  const fileOf = new Function('P', 'key', 'dflt', body(method('_fileOf(P, key, dflt)')));
  const fileVal = new Function('key', 'dflt', body(method('_fileVal(key, dflt)')));
  const vals = Object.assign({
    wave_mode: 0, wave_a: 1, wave_r: 1, wave_g: 1, wave_b: 1, wave_x: 0.5, wave_y: 0.5,
    wave_mystery: 0, wave_brighten: 0, wave_usedots: 0, wave_thick: 0, wave_additive: 0,
    bass: 1, mid: 1, treb: 1,
  }, opts.vals || {});
  const preset = { get: (k) => vals[k], file: { params: opts.file || {} }, md3: !!opts.md3 };
  let got = null;
  const self = {
    _wantAcc: opts.acc !== false,
    preset,
    oldPreset: null,
    blendProg: 1,
    _fileOf: fileOf,
    _fileVal: fileVal,
    time: opts.time || 0,
    _fL: opts.L,
    _fR: opts.R,
    lineData: new Float32Array(4096 * 6),
    waveData: new Float32Array(8192 * 6),
    _waveVolAlpha: vol,
    _waveModeAlpha: modeAlpha,
    _bands: opts.bands || null,
    _blend() {},
    _strip(gl, kind, vd, vn, vbreak) { got = { vd, vn, vbreak, kind }; },
    _md3WaveMode(mode, c) { return md3.call(this, mode, c, clipWaveLine); },
    _frameSpectrum() { return opts.spec || null; },
  };
  const copy = (src, n, out, from, to) => {
    for (let i = 0; i < n * 6; i++) out[to * 6 + i] = src[from * 6 + i];
    return n;
  };
  fn.call(self, glStub, opts.GW || 1920, opts.GH || 1080, { SVMilkdrop: MD }, copy, clipWaveLine);
  return got;
}

/* i. tepe noktası [x, y]. MilkDrop bütün y'leri çizimden hemen önce ters
   çeviriyor (milkdropfs.cpp:3223-3230, "VMS öncesiyle tutarlı kalmak için");
   aşağıdaki beklenen değerler kaynağın çevirmeden ÖNCEKİ formülleri, o
   yüzden burada geri çevriliyor. Çevirmenin kendisi ayrı testte (#580). */
const pt = (r, i) => [r.vd[i * 6], -r.vd[i * 6 + 1]];
// Ayrı iki kanal: sol ve sağ kesinlikle farklı diziler
function chans() {
  const L = new Float32Array(576), R = new Float32Array(576);
  for (let i = 0; i < 576; i++) {
    L[i] = Math.sin(i * 0.11) * 0.5;
    R[i] = Math.cos(i * 0.07) * 0.4;
  }
  return { L, R };
}
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, msg + ': ' + a + ' / ' + b);

// ------------------------------------------------------------------ kip 0

test('kip 0 çemberi sağ kanaldan çiziyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, vals: { wave_mode: 0 } });
  /* MilkDrop: nVerts = 480/2 = 240, sample_offset = (480-240)/2 = 120,
     rad = 0.5 + 0.4 * fR[i + off], ang = i/(n-1) * 6.28 + t*0.2.
     Harmanlanan ilk %10 dışında kalan bir nokta seçiliyor. */
  const n = 240, off = 120, i = 100;
  const rad = 0.5 + 0.4 * R[i + off];
  const ang = i * (1 / (n - 1)) * 6.28;
  const [x, y] = pt(r, i);
  close(x, rad * Math.cos(ang) * (1080 / 1920), 'x');
  close(y, rad * Math.sin(ang), 'y');
  // Çember kapanıyor: son nokta ilkinin kopyası
  assert.strictEqual(r.vn, n + 1);
  assert.deepStrictEqual(pt(r, n), pt(r, 0));
});

test('kip 0 uyum kapalıyken iki kanalın ortalamasını okuyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, acc: false, vals: { wave_mode: 0 } });
  const n = 256, off = 128, i = 100;
  const rad = 0.5 + 0.4 * (L[i + off] + R[i + off]) * 0.5;
  const ang = i * (1 / (n - 1)) * 6.28;
  close(pt(r, i)[0], rad * Math.cos(ang) * (1080 / 1920), 'x');
});

// ------------------------------------------------------------------ kip 4

test('kip 4 Y\'yi sol, X\'i sağ kanaldan alıyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, vals: { wave_mode: 4, wave_mystery: 0 } });
  /* MilkDrop: w1 = 0.45 + 0.5*(myst*0.5+0.5), momentum i > 1'den sonra
     başlıyor; ilk iki nokta ham. x = -1 + 2*i/n + posX + fR[i+25]*0.44,
     y = fL[i]*0.47 + posY. */
  const n = 480;
  for (const i of [0, 1]) {
    const [x, y] = pt(r, i);
    close(x, -1 + 2 * (i / n) + R[i + 25] * 0.44, 'x' + i);
    close(y, L[i] * 0.47, 'y' + i);
  }
});

test('kip 4 uyum kapalıyken Y\'de ortalamayı okuyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, acc: false, vals: { wave_mode: 4 } });
  close(pt(r, 0)[1], 0.5 * (L[0] + R[0]) * 0.47, 'y');
});

// ---------------------------------------------------------------- kip 6/7

test('kip 6 tek çizgi ve yalnız sol kanal', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, vals: { wave_mode: 6, wave_y: 0.9 } });
  const half = 240, off = 120;
  assert.strictEqual(r.vn, half, 'tek çizgi olmalı');
  assert.strictEqual(r.vbreak, -1, 'kırılma noktası olmamalı');
  /* myst = 0 → ang = 0, dx = 1, dy = 0; kenarlar ±3 iken ±1,1'e
     kırpılıyor, adım 2,2/half. Ayırma YOK: tek çizgide MilkDrop sep'i hiç
     hesaplamıyor. */
  const stepX = 2.2 / half;
  for (const i of [0, 37, half - 1]) {
    const [x, y] = pt(r, i);
    assert.ok(Math.abs(x - (-1.1 + stepX * i)) < 1e-4, 'x' + i + ': ' + x);
    close(y, 0.25 * L[i + off], 'y' + i); // pdx = -dy = 0, pdy = dx = 1 → y = f
  }
});

test('kip 7 iki çizgi, ikincisi sağ kanal ve ters ayırma', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, vals: { wave_mode: 7, wave_y: 0.9 } });
  const half = 240, off = 120;
  assert.strictEqual(r.vn, half * 2);
  assert.strictEqual(r.vbreak, half);
  const posY = 0.9 * 2 - 1;
  const s = Math.pow(posY * 0.5 + 0.5, 2); // MilkDrop: (wave_y*0.5+0.5)^2
  assert.ok(s > 0.1, 'ayırma sıfır çıkmamalı');
  close(pt(r, 10)[1], 0.25 * L[10 + off] + s, 'ilk çizgi');
  close(pt(r, half + 10)[1], 0.25 * R[10 + off] - s, 'ikinci çizgi');
});

test('kip 6 uyum kapalıyken eski çift çizgiyi çiziyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, acc: false, vals: { wave_mode: 6, wave_y: 0.9 } });
  const half = 256;
  assert.strictEqual(r.vn, half * 2, 'eski yolda iki çizgi');
  assert.strictEqual(r.vbreak, half);
});

// --------------------------------------------------------------- geometri

test('kip 4 nokta sayısı genişliğin üçte biriyle sınırlı, okuma ortadan', () => {
  const { L, R } = chans();
  // 960 piksel → sınır 320; okuma (480-320)/2 = 80'den başlıyor
  const r = drawWave({ L, R, GW: 960, GH: 720, vals: { wave_mode: 4 } });
  const n = 320, off = 80;
  assert.strictEqual(r.vn, n);
  for (const i of [0, 1]) {
    const [x, y] = pt(r, i);
    close(x, -1 + 2 * (i / n) + R[i + 25 + off] * 0.44, 'x' + i);
    close(y, L[i + off] * 0.47, 'y' + i);
  }
  // 1440 ve üstünde sınır ısırmıyor: 480 nokta, kayma 0
  const wide = drawWave({ L, R, GW: 1440, GH: 900, vals: { wave_mode: 4 } });
  assert.strictEqual(wide.vn, 480);
  close(pt(wide, 0)[1], L[0] * 0.47, 'geniş y0');
});

test('kip 6/7 nokta sayısı da sınırlı ve okuma ortadan', () => {
  const { L, R } = chans();
  // 480 piksel → sınır 160; okuma (480-160)/2 = 160
  const r = drawWave({ L, R, GW: 480, GH: 360, vals: { wave_mode: 6 } });
  assert.strictEqual(r.vn, 160);
  close(pt(r, 3)[1], 0.25 * L[3 + 160], 'y3');
  // 720 ve üstünde 240 nokta kalıyor (240*3 = 720)
  const wide = drawWave({ L, R, GW: 720, GH: 540, vals: { wave_mode: 6 } });
  assert.strictEqual(wide.vn, 240);
});

test('kip 6/7 çizgisi ekrana kırpılıyor ve noktalar kalan parçaya yayılıyor', () => {
  const { L, R } = chans();
  const r = drawWave({ L, R, vals: { wave_mode: 6, wave_x: 0.5, wave_mystery: 0 } });
  const half = 240;
  const first = pt(r, 0)[0], last = pt(r, half - 1)[0];
  assert.ok(Math.abs(first + 1.1) < 1e-4, 'ilk nokta sol kenarda: ' + first);
  assert.ok(last < 1.1 && last > 1.05, 'son nokta sağ kenara yakın: ' + last);
  // Adım: kırpılmış 2,2 uzunluk / nokta sayısı
  close((last - first) / (half - 1), 2.2 / half, 'adım');
});

test('kip 6/7 açılı çizgide kırpma ve dik yön bağımsız hesapla tutuyor', () => {
  const { L, R } = chans();
  const myst = 0.5, posX = 0.6 * 2 - 1;
  const r = drawWave({ L, R, vals: { wave_mode: 6, wave_mystery: myst, wave_x: 0.6 } });
  /* Kaynaktaki kırpma burada BAĞIMSIZ olarak yeniden yazıldı
     (milkdropfs.cpp:2937-2986): iki uç, dört kenara karşı, karşı uç
     çapa alınarak. */
  const ang = 1.57 * myst;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const cx = posX * Math.cos(ang + 1.57), cy = posX * Math.sin(ang + 1.57);
  const ex = [cx - dx * 3, cx + dx * 3], ey = [cy - dy * 3, cy + dy * 3];
  for (let i = 0; i < 2; i++) {
    const o = 1 - i;
    const edges = [
      () => (ex[i] > 1.1 ? (1.1 - ex[o]) / (ex[i] - ex[o]) : null),
      () => (ex[i] < -1.1 ? (-1.1 - ex[o]) / (ex[i] - ex[o]) : null),
      () => (ey[i] > 1.1 ? (1.1 - ey[o]) / (ey[i] - ey[o]) : null),
      () => (ey[i] < -1.1 ? (-1.1 - ey[o]) / (ey[i] - ey[o]) : null),
    ];
    for (const f of edges) {
      const t = f();
      if (t === null) continue;
      const ddx = ex[i] - ex[o], ddy = ey[i] - ey[o];
      ex[i] = ex[o] + ddx * t;
      ey[i] = ey[o] + ddy * t;
    }
  }
  const half = 240, off = 120;
  const stepX = (ex[1] - ex[0]) / half, stepY = (ey[1] - ey[0]) / half;
  const ang2 = Math.atan2(stepY, stepX);
  const pdx = Math.cos(ang2 + 1.57), pdy = Math.sin(ang2 + 1.57);
  for (const i of [0, 91, half - 1]) {
    const f = 0.25 * L[i + off];
    const [x, y] = pt(r, i);
    close(x, ex[0] + stepX * i + pdx * f, 'x' + i);
    close(y, ey[0] + stepY * i + pdy * f, 'y' + i);
  }
  // Kırpma gerçekten işledi: çizginin kendisi ekran sınırında başlıyor
  assert.ok(Math.max(Math.abs(ex[0]), Math.abs(ey[0])) <= 1.1001, 'kırpılmış uç');
  assert.ok(Math.abs(ex[0] - (cx - dx * 3)) > 0.5, 'kırpma hiç olmamış');
});

test('kip 4 ve 6/7 uyum kapalıyken sınırsız ve kaymasız', () => {
  const { L, R } = chans();
  const m4 = drawWave({ L, R, acc: false, GW: 240, GH: 180, vals: { wave_mode: 4 } });
  assert.strictEqual(m4.vn, 512, 'eski yolda sınır yok');
  close(pt(m4, 0)[1], 0.5 * (L[0] + R[0]) * 0.47, 'eski y0');
  const m6 = drawWave({ L, R, acc: false, GW: 240, GH: 180, vals: { wave_mode: 6 } });
  assert.strictEqual(m6.vn, 512, 'eski yolda çift çizgi ve sınır yok');
  close(pt(m6, 0)[0], -3, 'eski çizgi ±3 arasında');
});

// ------------------------------------------------------------------- alfa

// Çizilen alfa: tepe verisinin 6. bileşeni
const alphaOf = (r) => r.vd[5];

test('alfa sırası: önce kipin çarpanı, sonra sesle değiştirme ve kenetleme', () => {
  const { L, R } = chans();
  /* MilkDrop: alpha = wave_a * kip çarpanı, sonra kenetleme. wave_a = 2 ve
     kip 2, 512 piksel → 2 * 0,09 = 0,18. Motor önce kenetleyip (1) sonra
     çarptığı için 0,09 çiziyordu. */
  const r = drawWave({ L, R, GW: 512, GH: 384, vals: { wave_mode: 2, wave_a: 2 } });
  close(alphaOf(r), MD.colorNorm(0.18), 'kip 2, wave_a = 2');
  // 1'in altında iki sıra da aynı sonucu veriyor
  const half = drawWave({ L, R, GW: 512, GH: 384, vals: { wave_mode: 2, wave_a: 0.5 } });
  close(alphaOf(half), MD.colorNorm(0.045), 'kip 2, wave_a = 0,5');
  // Eski yol: kenetlemeden sonra çarpım
  const old = drawWave({ L, R, acc: false, GW: 512, GH: 384, vals: { wave_mode: 2, wave_a: 2 } });
  // Eski yolda çarpan 8 bite indirmeden SONRA geliyor, yani sonuç tekrar
  // nicemlenmiyor: min(1, colorNorm(1) * 0,09)
  close(alphaOf(old), Math.min(1, MD.colorNorm(1) * 0.09), 'eski sıra');
});

test('kip 2 ve 5 soluklaştırma çarpanı genişliğe göre', () => {
  const { L, R } = chans();
  const want = [[256, 0.07], [512, 0.09], [1024, 0.11], [2048, 0.13], [3840, 0.15]];
  for (const [w, mul] of want) {
    for (const mode of [2, 5]) {
      const r = drawWave({ L, R, GW: w, GH: Math.round(w * 0.75), vals: { wave_mode: mode, wave_a: 1 } });
      close(alphaOf(r), MD.colorNorm(mul), 'kip ' + mode + ' @' + w);
    }
  }
  // Aradaki boyutlar da bir kovaya düşüyor: 960 → 1024 kovası
  const mid = drawWave({ L, R, GW: 960, GH: 720, vals: { wave_mode: 2, wave_a: 1 } });
  close(alphaOf(mid), MD.colorNorm(0.11), '960');
});

test('kip 3 alfayı ATIYOR ve ham tiz bandının karesiyle çarpıyor', () => {
  const { L, R } = chans();
  const bands = { imm: [0, 0, 0.5] };
  // 0,22 (1024 kovası) * 1,3 * 0,5^2 = 0,0715; wave_a hükümsüz
  const r = drawWave({ L, R, GW: 960, GH: 720, bands, vals: { wave_mode: 3, wave_a: 0.9 } });
  close(alphaOf(r), MD.colorNorm(0.22 * 1.3 * 0.25), 'tiz 0,5');
  const r2 = drawWave({ L, R, GW: 960, GH: 720, bands, vals: { wave_mode: 3, wave_a: 0.1 } });
  close(alphaOf(r2), alphaOf(r), 'wave_a sonucu değiştirmiyor');
  // Tiz yükselince kenetleniyor
  const loud = drawWave({ L, R, GW: 960, GH: 720, bands: { imm: [0, 0, 3] }, vals: { wave_mode: 3 } });
  close(alphaOf(loud), MD.colorNorm(1), 'yüksek tizde opak');
  // Bant zinciri yoksa presetin gördüğü orana düşülüyor
  const noBands = drawWave({ L, R, GW: 960, GH: 720, vals: { wave_mode: 3, treb: 1 } });
  close(alphaOf(noBands), MD.colorNorm(0.22 * 1.3), 'bant yok');
});

test('kip numarası kesiliyor, eksi numarada hiç çizilmiyor', () => {
  const { L, R } = chans();
  // 2,7 → kip 2 (kesme), yuvarlansaydı kip 3 olurdu ve alfa bambaşka çıkardı
  const frac = drawWave({ L, R, GW: 512, GH: 384, vals: { wave_mode: 2.7, wave_a: 1 } });
  close(alphaOf(frac), MD.colorNorm(0.09), 'kesme');
  // 9 → 1, -1 → hiçbir case yok
  const wrap = drawWave({ L, R, GW: 512, GH: 384, vals: { wave_mode: 9, wave_a: 0.4 } });
  close(alphaOf(wrap), MD.colorNorm(0.5), '9 → kip 1 (0,4 * 1,25)');
  assert.strictEqual(drawWave({ L, R, vals: { wave_mode: -1 } }), null, 'eksi kipte çizim yok');
  assert.strictEqual(drawWave({ L, R, vals: { wave_mode: NaN } }), null, 'sayı değilse çizim yok');
  // Eski yol yuvarlıyor ve eksi numarayı sarıyor
  const oldRound = drawWave({ L, R, acc: false, GW: 512, GH: 384, vals: { wave_mode: 2.7, wave_a: 1 } });
  close(alphaOf(oldRound), MD.colorNorm(Math.min(1, MD.colorNorm(1) * 1.3)), 'eski yol 2,7 → kip 3');
  assert.ok(drawWave({ L, R, acc: false, vals: { wave_mode: -1 } }) !== null, 'eski yolda eksi kip çiziliyor');
});

test('renk kırmızı, yeşil, mavi sırasında kalıyor — kaynaktaki yer değiştirme bir aktarım hatası', () => {
  /* jecassis/foo_vis_milk2 5b44cea, milkdropfs.cpp:3100-3102:
       v1[0].r = COLOR_NORM(cr);  v1[0].g = COLOR_NORM(cb);  v1[0].b = COLOR_NORM(cg);
     Yeşile mavi, maviye yeşil gidiyor gibi okunuyor ve üç kez "tepe
     noktası yapısı elimde yok" diye ertelendi. Yapı support.h:71-75'te:
     düz `float r, g, b, a`, girdi düzeni R32G32B32A32 (d3d11shim.cpp:77-80) —
     yani o çatal gerçekten yer değiştirmiş çiziyor.
     MilkDrop 2 ise çizmiyor. O çatal D3D11'e aktarılmış; aktardığı D3D9
     kodu rengi tek satırda kuruyor: `v1[0].Diffuse =
     D3DCOLOR_RGBA_01(cr, cg, cb, alpha1);` (mvsoft74/BeatDrop 53d83ee,
     milkdropfs.cpp:3225). Çatalın kendi dosyası da her kipte o dönemin
     satırını yorum olarak taşıyor: `//color = D3DCOLOR_RGBA_01(cr, cg, cb,
     alpha);` (2697, 2734, 2764 …). Diğer bütün renk yerleri (şekil, özel
     dalga, kenarlık, hareket vektörleri) de sıralı. Yer değiştirme D3D11
     aktarımında girmiş; motor sıralı kalıyor. */
  const { L, R } = chans();
  const vals = { wave_r: 0.2, wave_g: 0.5, wave_b: 0.8 };
  for (let mode = 0; mode <= 7; mode++) {
    const r = drawWave({ L, R, GW: 960, GH: 720, vals: Object.assign({ wave_mode: mode }, vals) });
    assert.ok(r && r.vn > 0, 'kip ' + mode + ' çizmedi');
    close(r.vd[2], MD.colorNorm(0.2), 'kip ' + mode + ' kırmızı');
    close(r.vd[3], MD.colorNorm(0.5), 'kip ' + mode + ' yeşil wave_g\'den');
    close(r.vd[4], MD.colorNorm(0.8), 'kip ' + mode + ' mavi wave_b\'den');
  }
});

// ------------------------------------------------------------------ kayıt

test('kanal okumaları kaynakta da kipe göre ayrışıyor', () => {
  const dw = method('_drawWaveModes(gl, GW, GH)');
  assert.match(dw, /acc \? R\[i \+ off\] : \(L\[i \+ off\] \+ R\[i \+ off\]\) \* 0\.5/);
  assert.match(dw, /acc \? L\[i \+ off\] : 0\.5 \* \(L\[i\] \+ R\[i\]\)/);
  assert.match(dw, /const two = mode === 7 \|\| !acc;/);
});

/* SON ÇEVİRME (#580). İç tampon MilkDrop yönüne geçti (satır 0 üstte); orada
   MilkDrop'un kendi çevirmesi gerekiyor. Referans çizicide (BeatDrop'tan
   derlenen MilkDrop 2) dalga kipi 7'nin iki çizgisi bu çevirme olmadan
   ekranın öbür yarısına düşüyordu. */
test('bütün noktaların y\'si çizimden önce ters çevriliyor (kip 0 ve 6)', () => {
  const { L, R } = chans();
  const r6 = drawWave({ L, R, vals: { wave_mode: 6, wave_y: 0.9 } });
  for (const i of [0, 37, 239]) close(r6.vd[i * 6 + 1], -0.25 * L[i + 120], 'kip 6 y' + i);
  // Kip 0 çemberin merkezi (wave_y 0.8 → +0.6) çevrilince −0.6 çevresinde
  const r0 = drawWave({ L, R, vals: { wave_mode: 0, wave_y: 0.8 } });
  let s = 0;
  for (let i = 0; i < r0.vn; i++) s += r0.vd[i * 6 + 1];
  assert.ok(Math.abs(s / r0.vn + 0.6) < 0.05, 'çemberin ortası ' + (s / r0.vn));
});

// ------------------------------------------------------ MilkDrop 3: kip 8–15

/* MilkDrop 3'ün yeni basit dalgaları (#1342) yalnız MilkDrop 3 kurallarında;
   MilkDrop 2 kuralında kip 8'e göre kalan alınıyor. Beklenen değerler
   kendi tarifimizden (md3 kipleri: 8 tayf, 9 büyük, 10 X, 11 iki dikey,
   12 sarmal, 13 yıldız, 14 çiçek, 15 kement). */
const md3Wave = (mode, extra) => {
  const { L, R } = chans();
  return drawWave(Object.assign({ L, R, md3: true, vals: { wave_mode: mode } }, extra || {}));
};

test('MilkDrop 2 kuralında kip 15, kip 7 olarak çiziliyor; MilkDrop 3 kuralında kendisi', () => {
  const { L, R } = chans();
  const md2 = drawWave({ L, R, vals: { wave_mode: 15 } });
  const md2as7 = drawWave({ L, R, vals: { wave_mode: 7 } });
  assert.deepStrictEqual(Array.from(md2.vd.slice(0, md2.vn * 6)), Array.from(md2as7.vd.slice(0, md2as7.vn * 6)));
  const md3 = md3Wave(15);
  assert.strictEqual(md3.vbreak, -1);
  assert.notDeepStrictEqual(Array.from(md3.vd.slice(0, 12)), Array.from(md2.vd.slice(0, 12)));
});

test('kip 9: tek şerit, sapma iki kanalın ortalaması (kip 6\'nın dört katı)', () => {
  const { L, R } = chans();
  const r = md3Wave(9);
  assert.strictEqual(r.vbreak, -1);
  assert.strictEqual(r.vn, 240);
  // Açı 0 (gizem 0), konum ortada: çizgi yatay, ±1,1'e kırpılmış; dik yön +y
  const off = 120, i = 77;
  const sx = 2.2 / 240;
  const [x, y] = pt(r, i);
  assert.ok(Math.abs(x - (-1.1 + sx * i)) < 1e-2, 'x ' + x);
  assert.ok(Math.abs(y - (L[i + off] + R[i + off]) * 0.5) < 1e-2, 'y ' + y);
});

test('kip 10 ve 11: iki ayrı şerit, sol ve sağ kanal; 11\'de dikey ve ∓0,45', () => {
  const { L, R } = chans();
  const x10 = md3Wave(10);
  assert.strictEqual(x10.vbreak, 240);
  assert.strictEqual(x10.vn, 480);
  const v11 = md3Wave(11);
  assert.strictEqual(v11.vbreak, 240);
  // Dikey çizgi: x sabit -0,45 + sapma, y boyunca ilerliyor
  const i = 40;
  const [xa] = pt(v11, i);
  const [xb] = pt(v11, 240 + i);
  assert.ok(Math.abs(xa - (-0.45 - 0.35 * L[i])) < 1e-2, 'sol ' + xa);
  assert.ok(Math.abs(xb - (0.45 - 0.35 * R[i])) < 1e-2, 'sağ ' + xb);
});

test('kip 8: 256 nokta; tayf yoksa düz çizgi, varsa ln ile sapıyor', () => {
  const flat = md3Wave(8);
  assert.strictEqual(flat.vn, 256);
  for (let i = 0; i < 256; i += 31) close(pt(flat, i)[1], 0, 'düz ' + i);
  const left = new Float32Array(512).fill(Math.E), right = new Float32Array(512).fill(Math.E);
  const sp = md3Wave(8, { spec: { left, right } });
  // (e+e+e+e)/2 = 2e → 0,1*ln(2e)
  close(pt(sp, 100)[1], 0.1 * Math.log(2 * Math.E), 'tayf sapması');
});

test('kip 13 yıldız ve 14 çiçek kapalı; 14 konumu eksiyle alıyor', () => {
  const s = md3Wave(13);
  assert.strictEqual(s.vn, 241);
  close(s.vd[240 * 6], s.vd[0], 'kapanış x');
  const f0 = md3Wave(14);
  const f1 = md3Wave(14, { vals: { wave_mode: 14, wave_x: 0.75 } });
  // wave_x 0,5 → 0,75: posX +0,5; çiçekte x −0,5 kayıyor
  close(pt(f1, 10)[0] - pt(f0, 10)[0], -0.5, 'eksi konum');
});

test('kip 15 kement: x\'te konum ve en-boy yok, 12 ve 15 alfayı 1,25 ile çarpıyor', () => {
  const a = md3Wave(15, { time: 1.3 });
  const b = md3Wave(15, { time: 1.3, vals: { wave_mode: 15, wave_x: 0.9 } });
  close(pt(a, 33)[0], pt(b, 33)[0], 'x konumdan bağımsız');
  const { L, R } = chans();
  const i = 33, t = 1.3;
  const ang = 0.5 * (L[i + 32] + R[i + 32]) * 1.57 + 2 * t;
  close(pt(a, i)[0], Math.cos(t) / 2 + Math.cos(ang * 2 + Math.tan(t / ang)), 'x formülü');
  const modeAlpha = new Function('a', 'mode', 'GW', body(method('_waveModeAlpha(a, mode, GW)')));
  close(modeAlpha(0.4, 12, 1920), 0.5, 'kip 12');
  close(modeAlpha(0.4, 15, 1920), 0.5, 'kip 15');
  close(modeAlpha(0.4, 13, 1920), 0.4, 'kip 13');
});

// ------------------------------------------------------ BeatDrop: kip 16–17

test('MilkDrop 3 kuralında 18 kip: 18 kip 0, MilkDrop 2 kuralında 16 kip 0', () => {
  const a = md3Wave(18), b = md3Wave(0);
  assert.deepStrictEqual(Array.from(a.vd.slice(0, a.vn * 6)), Array.from(b.vd.slice(0, b.vn * 6)));
  const { L, R } = chans();
  const c = drawWave({ L, R, vals: { wave_mode: 16 } }), z = drawWave({ L, R, vals: { wave_mode: 0 } });
  assert.deepStrictEqual(Array.from(c.vd.slice(0, c.vn * 6)), Array.from(z.vd.slice(0, z.vn * 6)));
});

test('kip 16 üçgen: 240 nokta + kapanış, yarıçap kenarın dikinden', () => {
  const { L, R } = chans();
  const r = md3Wave(16, { time: 0 });
  assert.strictEqual(r.vn, 241);
  close(r.vd[240 * 6], r.vd[0], 'kapanış');
  // i = 0: açı 0, kenarın merkezi 60° → uzaklık cos(-1,0467)
  const e = Math.cos(-(0.5 / 3) * 6.28);
  const rad = (0.7 + e * (L[0] + R[0]) * 0.5) / (2 * e);
  // 1920x1080'de x en-boyla (1080/1920) kısalıyor
  close(pt(r, 0)[0], rad * 1080 / 1920, 'x');
  // Köşede sıfıra bölme yok, her nokta sonlu ve ±2 içinde
  for (let i = 0; i < 240; i++) {
    const [px, py] = pt(r, i);
    assert.ok(isFinite(px) && isFinite(py) && Math.abs(px) < 2.5 && Math.abs(py) < 2.5, 'nokta ' + i);
  }
});

test('kip 17 havai fişek: 256 nokta, alfa patlamanın yaşıyla bir kez sönüyor', () => {
  const r = md3Wave(17, { time: 0.5 });
  assert.strictEqual(r.vn, 256);
  const ref = md3Wave(9, { time: 0.5 });
  const phase = (0.5 % 1.001) / 1.001;
  close(r.vd[5] / ref.vd[5], 1 - Math.pow(phase, 3), 'sönüm');
  for (let i = 0; i < 256; i++) {
    const [px, py] = pt(r, i);
    assert.ok(isFinite(px) && isFinite(py), 'nokta ' + i);
  }
});
