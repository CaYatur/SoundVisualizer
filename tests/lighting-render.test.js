'use strict';
/* Işık renk hesabının testleri.
 *
 * fixtures-lighting.json güncel hesabın sözleşmesidir: 10 mod × 12 kare ×
 * 5 konum. Bilerek değişen bir renk hesabından sonra anlık görüntü yeniden
 * üretilir. Testin işi sessiz kaymayı gürültülü hale getirmektir.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const R = require('../src/shared/lighting-render.js');
const FIXTURE = require('./fixtures-lighting.json');

/* Anlık görüntüyü üreten kurulum. Değiştirilirse karşılaştırma anlamını
   yitirir, o yüzden burada sabit. */
function setup() {
  const r = R.createRenderer();
  const lighting = r.normalizeLighting({
    enabled: true, intensity: 0.8, brightness: 0.9, smoothing: 0.4, spread: 1.3,
    baseLevel: 0.15, colorSource: 'palette', color: '#ff3366', color2: '#33aaff',
    bandResponse: 'smooth', layout: 'global', speed: 1.2, threshold: 0.4, hardness: 0.5,
  });
  const visual = {
    visualizer: { color: '#22cc88', color2: '#8822cc', rainbow: false },
    background: { type: 'gradient', gradient: { from: '#101020', to: '#403060' } },
  };
  const frames = [];
  for (let i = 0; i < 12; i++) {
    frames.push({
      level: 0.2 + 0.7 * Math.abs(Math.sin(i * 1.1)),
      bass: 0.1 + 0.8 * Math.abs(Math.cos(i * 0.7)),
      mid: 0.3 + 0.5 * Math.abs(Math.sin(i * 0.5 + 1)),
      treble: 0.05 + 0.9 * Math.abs(Math.cos(i * 1.7)),
      bars: [0.2, 0.5, 0.9, 0.4, 0.1],
    });
  }
  return { r, lighting, visual, frames };
}

function renderMode(ctx, mode) {
  const { r, lighting, visual, frames } = ctx;
  r.resetAnimation(mode);
  const rows = [];
  let now = 1000;
  for (const f of frames) {
    now += 40;
    const state = r.updateAnimation(f, lighting, visual, now);
    rows.push([0, 0.25, 0.5, 0.75, 1]
      .map((p) => r.renderPixel(mode, p, f.bars, lighting, visual, state))
      .join(' '));
  }
  return rows;
}

test('renk hesabı kayıtlı anlık görüntüyü birebir koruyor', () => {
  const ctx = setup();
  for (const mode of R.DYNAMIC_MODES) {
    assert.deepStrictEqual(renderMode(ctx, mode), FIXTURE[mode],
      mode + ' modunun çıktısı değişti — renk hesabı bozulmuş olabilir');
  }
});

test('anlık görüntü bütün dinamik modları kapsıyor', () => {
  /* Yeni bir mod eklenip anlık görüntüye girmezse bu test onu hatırlatır;
     aksi halde mod hiç sınanmadan yaşar. */
  assert.deepStrictEqual(
    Object.keys(FIXTURE).sort(),
    [...R.DYNAMIC_MODES].sort(),
    'mod listesiyle anlık görüntü uyuşmuyor'
  );
});

test('her tüketici KENDİ animasyon durumunu alıyor', () => {
  /* Ortak bir durum olsaydı Dynamic Lighting ile OpenRGB aynı karede
     zamanlayıcıyı iki kez ilerletir, dalga ve parlama hızları ikiye
     katlanırdı — ve bu ancak gerçek bir aygıtta fark edilirdi. */
  const a = R.createRenderer();
  const b = R.createRenderer();
  assert.notStrictEqual(a.animation, b.animation);
  a.animation.phase = 42;
  assert.notStrictEqual(b.animation.phase, 42);
});

test('iki tüketici aynı girdiye aynı rengi veriyor', () => {
  /* Paylaşılan modülün varlık sebebi bu. İki ayrı uygulama olsaydı zamanla
     kayarlar ve aynı sahnede iki farklı renk üretirlerdi. */
  const one = setup();
  const two = setup();
  for (const mode of ['visualizer-sync', 'ripple', 'rainbow']) {
    assert.deepStrictEqual(renderMode(one, mode), renderMode(two, mode), mode);
  }
});

test('üretilen renkler geçerli onaltılık kod', () => {
  const ctx = setup();
  for (const mode of R.DYNAMIC_MODES) {
    for (const row of renderMode(ctx, mode)) {
      for (const hex of row.split(' ')) {
        assert.match(hex, /^#[0-9a-f]{6}$/, mode + ' geçersiz renk üretti: ' + hex);
      }
    }
  }
});

test('ses gelmediğinde de renk üretiliyor', () => {
  /* Sessizlikte çökmek yerine taban seviyesine düşmeli. */
  const { r, lighting, visual } = setup();
  for (const mode of R.DYNAMIC_MODES) {
    r.resetAnimation(mode);
    const state = r.updateAnimation({}, lighting, visual, 1000);
    const hex = r.renderPixel(mode, 0.5, null, lighting, visual, state);
    assert.match(hex, /^#[0-9a-f]{6}$/, mode + ' sessizlikte bozuk renk verdi: ' + hex);
  }
});

function quietLighting(r, extra) {
  return r.normalizeLighting(Object.assign({
    enabled: true,
    normalize: 0,
    squelch: 0,
    smoothing: 0,
    bandResponse: 'instant',
    bandThreshold: 0,
    bandSeparation: 0,
    bandHardness: 0.5,
    bassGain: 1,
    midGain: 1,
    trebleGain: 1,
    intensity: 1,
    baseLevel: 0.02,
    flashThreshold: 0.2,
    flashStrength: 1,
    flashDecay: 0.5,
    triggerBand: 'bass',
  }, extra || {}));
}

test('sürekli yüksek bas yeni vuruşları yutmuyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { mode: 'beat-pulse' });
  r.resetAnimation('beat-pulse');
  let now = 1000;
  let held = 0;
  const frame = (bass) => ({ level: bass, bass, mid: 0.15, treble: 0.08 });
  for (let i = 0; i < 25; i++) {
    now += 40;
    if (r.updateAnimation(frame(0.82), lighting, {}, now).hit) held++;
  }
  assert.ok(held <= 2, 'düz bas sürekli patlamamalı: ' + held);
  let bumps = 0;
  for (let i = 0; i < 8; i++) {
    now += 40;
    r.updateAnimation(frame(0.82), lighting, {}, now);
    now += 40;
    if (r.updateAnimation(frame(0.99), lighting, {}, now).hit) bumps++;
    now += 320;
    r.updateAnimation(frame(0.82), lighting, {}, now);
  }
  assert.ok(bumps >= 5, 'üst üste vuruşlar kaçtı: ' + bumps);
});

test('gürültü kapısı eşiğin altını susturuyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { squelch: 0.12, normalize: 0, mode: 'visualizer-sync' });
  r.resetAnimation('visualizer-sync');
  const state = r.updateAnimation({ level: 0.05, bass: 0.04, mid: 0.03, treble: 0.02 }, lighting, {}, 1000);
  assert.strictEqual(state.bands.level, 0);
  assert.strictEqual(state.bands.bass, 0);
});

test('seviye dengeleme kısık parçayı hedefe çekiyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { normalize: 1, squelch: 0, mode: 'visualizer-sync' });
  r.resetAnimation('visualizer-sync');
  let now = 1000;
  let level = 0;
  for (let i = 0; i < 80; i++) {
    now += 50;
    level = r.updateAnimation({ level: 0.16, bass: 0.16, mid: 0.16, treble: 0.16 }, lighting, {}, now).bands.level;
  }
  assert.ok(level > 0.45, 'kısık seviye dengelenmedi: ' + level);
});

test('ışık eğrisi 1 doğrusal, yükseldikçe ortayı kararır', () => {
  const r = R.createRenderer();
  const fresh = r.normalizeLighting({});
  assert.strictEqual(fresh.responseCurve, 1);
  assert.strictEqual(fresh.normalize, 0);
  assert.strictEqual(fresh.squelch, 0.3);
  assert.strictEqual(r.scaleHex('#ffffff', 0.5), '#808080');
  assert.strictEqual(r.scaleHex('#ffffff', 1), '#ffffff');
  assert.strictEqual(r.scaleHex('#000000', 2), '#000000');
  const curved = r.scaleHex('#ffffff', 0.5, 2.2);
  const channel = parseInt(curved.slice(1, 3), 16);
  assert.ok(channel > 40 && channel < 80, 'eğri 2.2 ortayı karartmalı: ' + curved);
  const hot = r.scaleHex('#ff8844', 1.35, 2.2);
  const red = parseInt(hot.slice(1, 3), 16);
  const green = parseInt(hot.slice(3, 5), 16);
  const blue = parseInt(hot.slice(5, 7), 16);
  assert.ok(green > 136 && blue > 68, 'taşma diğer kanalları da açmalı: ' + hot);
  assert.ok(red >= green && green >= blue, 'ton sırası bozuldu: ' + hot);
  const migrated = r.normalizeLighting({ normalize: 0.75, squelch: 0.04 });
  assert.strictEqual(migrated.normalize, 0);
  assert.strictEqual(migrated.squelch, 0.3);
  const kept = r.normalizeLighting({ normalize: 0.75, squelch: 0.04, responseCurve: 2.2 });
  assert.strictEqual(kept.normalize, 0.75);
  assert.strictEqual(kept.squelch, 0.04);
  assert.strictEqual(kept.responseCurve, 2.2);
});

test('ana parlaklık gamayı ikinci kez uygulamıyor', () => {
  const r = R.createRenderer();
  const full = r.scaleHex('#ff0000', 1);
  assert.strictEqual(r.scaleMaster(full, 1), full);
  const half = r.scaleMaster('#ffffff', 0.5);
  const direct = r.scaleHex('#ffffff', 0.5);
  assert.strictEqual(half, direct);
  assert.strictEqual(r.scaleMaster('#ffffff', 0.5, 2.2), r.scaleHex('#ffffff', 0.5, 2.2));
});

test('32 sütun şerit boyunca ayrılıyor', () => {
  const peakAt = (cols) => cols.reduce((best, v, i) => (v > cols[best] ? i : best), 0);
  const spec = new Array(512).fill(0);
  spec[3] = 1;
  const low = R.spectrumColumns(spec, 48000 / 1024, 32);
  spec[3] = 0;
  spec[200] = 1;
  const high = R.spectrumColumns(spec, 48000 / 1024, 32);
  assert.ok(peakAt(low) < 12, 'bas tepesi solda değil: ' + peakAt(low));
  assert.ok(peakAt(high) > 16, 'tiz tepesi sağda değil: ' + peakAt(high));
  const flat = R.spectrumColumns(new Array(512).fill(0.25), 48000 / 1024, 32);
  assert.ok(flat[28] > flat[1], 'düz tayfın tizi solun altında kalmamalı');
  assert.notStrictEqual(flat[0], flat[1]);
});

test('görselleştirici akışı seçilen renk kaynağını kullanıyor', () => {
  const r = R.createRenderer();
  const visual = { visualizer: { color: '#00ff00', color2: '#00ff00', rainbow: false } };
  const custom = quietLighting(r, { mode: 'visualizer-sync', paletteSource: 'custom', color: '#ff0000', color2: '#ff0000', colorSpeed: 0 });
  const bands = quietLighting(r, { mode: 'visualizer-sync', paletteSource: 'bands', colorSpeed: 0, bassColor: '#0000ff', midColor: '#0000ff', trebleColor: '#0000ff' });
  r.resetAnimation('visualizer-sync');
  const frame = { level: 0.8, bass: 0.8, mid: 0.8, treble: 0.8, bars: new Array(32).fill(0.8) };
  const a = r.renderPixel('visualizer-sync', 0.2, frame.bars, custom, visual, r.updateAnimation(frame, custom, visual, 2000));
  r.resetAnimation('visualizer-sync');
  const b = r.renderPixel('visualizer-sync', 0.2, frame.bars, bands, visual, r.updateAnimation(frame, bands, visual, 2000));
  assert.notStrictEqual(a, b);
  assert.ok(a.startsWith('#ff') || a.slice(1, 3) > a.slice(5, 7), 'özel renk kırmızı ağırlıklı olmalı: ' + a);
});

test('gökkuşağı hızı renk akışından bağımsız', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { mode: 'rainbow', colorSpeed: 0, rainbowSpeed: 1.5, rainbowStyle: 'single', rainbowAudioBrightness: 0 });
  r.resetAnimation('rainbow');
  const frame = { level: 0.4, bass: 0.2, mid: 0.2, treble: 0.2 };
  const first = r.renderPixel('rainbow', 0.5, null, lighting, {}, r.updateAnimation(frame, lighting, {}, 1000));
  let now = 1000;
  let last = first;
  for (let i = 0; i < 20; i++) {
    now += 50;
    last = r.renderPixel('rainbow', 0.5, null, lighting, {}, r.updateAnimation(frame, lighting, {}, now));
  }
  assert.notStrictEqual(first, last);
});

test('yumuşatma 24 Hz ile 60 Hz sonunda aynı yere varıyor', () => {
  function run(dtMs) {
    const r = R.createRenderer();
    const lighting = quietLighting(r, { smoothing: 0.65, mode: 'visualizer-sync' });
    r.resetAnimation('visualizer-sync');
    let now = 0;
    let level = 0;
    const steps = Math.round(1000 / dtMs);
    for (let i = 0; i < steps; i++) {
      now += dtMs;
      level = r.updateAnimation({ level: 1, bass: 1, mid: 1, treble: 1 }, lighting, {}, now).bands.level;
    }
    return level;
  }
  const slow = run(1000 / 24);
  const fast = run(1000 / 60);
  assert.ok(Math.abs(slow - fast) < 0.06, 'kare hızı yumuşatmayı kaydırdı: ' + slow + ' / ' + fast);
});

test('bant ayrıştırma yüksek bandı sıfırlamıyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { bandSeparation: 1, bandHardness: 1, mode: 'band-zones' });
  r.resetAnimation('band-zones');
  const state = r.updateAnimation({ level: 1, bass: 1, mid: 1, treble: 1 }, lighting, {}, 1000);
  assert.ok(state.bands.bass > 0.35, 'bas silindi: ' + state.bands.bass);
  assert.ok(state.bands.mid > 0.35, 'orta silindi: ' + state.bands.mid);
  assert.ok(state.bands.treble > 0.35, 'tiz silindi: ' + state.bands.treble);
});

test('aygıt akışı sessizlikte taban ışığında kalıyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { mode: 'device-flow', baseLevel: 0.02, intensity: 1, flowSpeed: 0 });
  r.resetAnimation('device-flow');
  const hex = r.renderPixel('device-flow', 0.5, null, lighting, {}, r.updateAnimation({}, lighting, {}, 1000));
  const channel = parseInt(hex.slice(1, 3), 16);
  assert.ok(channel < 40, 'sessiz akış fazla açık: ' + hex);
});

test('vuruş patlamasında ses tepkisi parlaklığı değiştiriyor', () => {
  const r = R.createRenderer();
  const loud = { level: 0.9, bass: 0.9, mid: 0.4, treble: 0.2 };
  const low = quietLighting(r, { mode: 'beat-pulse', intensity: 0, paletteSource: 'custom', color: '#ffffff', color2: '#ffffff' });
  const high = quietLighting(r, { mode: 'beat-pulse', intensity: 1, paletteSource: 'custom', color: '#ffffff', color2: '#ffffff' });
  r.resetAnimation('beat-pulse');
  const dim = r.renderPixel('beat-pulse', 0.5, null, low, {}, r.updateAnimation(loud, low, {}, 1500));
  r.resetAnimation('beat-pulse');
  const bright = r.renderPixel('beat-pulse', 0.5, null, high, {}, r.updateAnimation(loud, high, {}, 1500));
  const dimC = parseInt(dim.slice(1, 3), 16);
  const brightC = parseInt(bright.slice(1, 3), 16);
  assert.ok(brightC > dimC + 4, 'ses tepkisi etkisiz: ' + dim + ' / ' + bright);
});

test('arka plan senkronu örneklenmiş paleti renk kaynağından bağımsız kullanıyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { mode: 'background-sync', paletteSource: 'visualizer', colorSpeed: 0, intensity: 1, baseLevel: 0 });
  const visual = R.withSampledColors({ background: { type: 'solid', solidColor: '#00ff00' }, visualizer: { color: '#0000ff', color2: '#0000ff' } },
    { backgroundColors: ['#ff0000', '#ff0000'] });
  r.resetAnimation('background-sync');
  const hex = r.renderPixel('background-sync', 0.1, null, lighting, visual, r.updateAnimation({ level: 1, bass: 1, mid: 1, treble: 1 }, lighting, visual, 1000));
  const red = parseInt(hex.slice(1, 3), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  assert.ok(red > blue, 'örneklenmiş kırmızı yerine başka renk: ' + hex);
});

test('bar spektrumu üç banda düşmeden konuma göre değişiyor', () => {
  const r = R.createRenderer();
  const lighting = quietLighting(r, { mode: 'spectrum-bars', paletteSource: 'custom', color: '#ffffff', color2: '#ffffff', spectrumContrast: 1, spread: 1 });
  const bars = new Array(32).fill(0);
  bars[0] = 1;
  r.resetAnimation('spectrum-bars');
  const state = r.updateAnimation({ level: 0.2, bass: 0.2, mid: 0.2, treble: 0.2, bars }, lighting, {}, 1000);
  const left = r.renderPixel('spectrum-bars', 0, bars, lighting, {}, state);
  const right = r.renderPixel('spectrum-bars', 1, bars, lighting, {}, state);
  assert.notStrictEqual(left, right);
  assert.ok(parseInt(left.slice(1, 3), 16) > parseInt(right.slice(1, 3), 16), left + ' / ' + right);
});

function channelOf(hex) {
  return parseInt(String(hex).slice(1, 3), 16);
}

function showLighting(r, extra) {
  return r.normalizeLighting(Object.assign({
    mode: 'beat-pulse',
    normalize: 0,
    squelch: 0,
    responseCurve: 1,
    smoothing: 0,
    bandResponse: 'instant',
    bandThreshold: 0.6,
    bandHardness: 0.63,
    bandSeparation: 0.78,
    bassGain: 1.9,
    midGain: 1.6,
    trebleGain: 1.05,
    intensity: 1,
    baseLevel: 0.02,
    flashThreshold: 0.52,
    flashStrength: 1.5,
    flashDecay: 0.87,
    paletteSource: 'custom',
    color: '#ffffff',
    color2: '#ffffff',
  }, extra || {}));
}

function pulseChannel(r, lighting, frame) {
  r.resetAnimation('beat-pulse');
  const state = r.updateAnimation(frame, lighting, {}, 2000);
  return channelOf(r.renderPixel('beat-pulse', 0.5, null, lighting, {}, state));
}

test('mid, tiz ve otomatik seçim seçilen bandı izler', () => {
  const r = R.createRenderer();
  const midHeavy = { level: 0.7, bass: 0.22, mid: 0.82, treble: 0.08 };
  const bassHeavy = { level: 0.7, bass: 0.9, mid: 0.08, treble: 0.05 };
  const trebleHeavy = { level: 0.55, bass: 0.16, mid: 0.1, treble: 0.88 };
  const midOn = showLighting(r, { triggerBand: 'mid' });
  const midLit = pulseChannel(r, midOn, midHeavy);
  const midDark = pulseChannel(r, midOn, bassHeavy);
  assert.ok(midLit > 180, 'orta seçiliyken orta zayıf: ' + midLit);
  assert.ok(midDark < 90, 'orta seçiliyken bas hâlâ sürüyor: ' + midDark);
  const trebleOn = showLighting(r, { triggerBand: 'treble' });
  const trebleLit = pulseChannel(r, trebleOn, trebleHeavy);
  const trebleDark = pulseChannel(r, trebleOn, bassHeavy);
  assert.ok(trebleLit > 180, 'tiz seçiliyken tiz zayıf: ' + trebleLit);
  assert.ok(trebleDark < 80, 'tiz seçiliyken bas hâlâ sürüyor: ' + trebleDark);
  const auto = showLighting(r, { triggerBand: 'auto' });
  const bassOnly = showLighting(r, { triggerBand: 'bass' });
  const autoMid = pulseChannel(r, auto, midHeavy);
  const bassOnMid = pulseChannel(r, bassOnly, midHeavy);
  assert.ok(autoMid > bassOnMid + 40, 'otomatik seçim basa kilitli: ' + autoMid + ' / ' + bassOnMid);
  const autoTreble = pulseChannel(r, auto, trebleHeavy);
  const bassOnTreble = pulseChannel(r, bassOnly, trebleHeavy);
  assert.ok(autoTreble > bassOnTreble + 40, 'otomatik seçim tizi kaçırdı: ' + autoTreble + ' / ' + bassOnTreble);
});

test('dynamic-lighting artık kendi kopyasını taşımıyor', () => {
  /* İki kopya kalırsa biri düzeltilip diğeri unutulur. */
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'dynamic-lighting.js'), 'utf-8');
  assert.match(src, /require\('\.\.\/shared\/lighting-render\.js'\)/,
    'paylaşılan modül kullanılmıyor');
  assert.ok(!/^function renderPixel\(/m.test(src),
    'renderPixel hâlâ dynamic-lighting.js içinde — iki kopya var');
  assert.ok(!/^function updateAnimation\(/m.test(src),
    'updateAnimation hâlâ dynamic-lighting.js içinde');
});
