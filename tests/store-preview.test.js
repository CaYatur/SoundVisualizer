/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PRESET MAĞAZASI ÖN İZLEME SAYFASI (src/web-app/store-preview.js, scripts/build-web.js).
   Sayfanın betik listesi Görsel / Zemin küçük resim çizicisinden üretiliyor: motor
   kopyalanmıyor, liste elle tutulmuyor. İş doğrulaması tarayıcısız sınanıyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const SP = require('../src/web-app/store-preview.js');
const scriptsOf = (html) => [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);

test('ön izleme sayfası küçük resim çizicisinin betik listesini aynen kullanıyor', () => {
  const B = require('../scripts/build-web.js');
  const modes = read('src/thumbs/modes.html');
  const page = B.storePreviewPage(modes);
  const want = scriptsOf(modes).filter((s) => s !== 'mode-thumbs.js').concat(['../admin/studio.js', '../shared/demo-tempo.js', '../web-app/store-preview.js']);
  assert.deepStrictEqual(scriptsOf(page), want);
  for (const s of want) assert.ok(fs.existsSync(path.join(root, 'src', 'thumbs', s)), s);
  assert.match(page, /<canvas id="view"/);
  assert.match(page, /<div id="stage" hidden><\/div>/);
  assert.match(page, /name="robots" content="noindex"/);
  assert.ok(page.includes(B.CSP));
  assert.ok(!/Gizli pencere/.test(page));
});

test('Studio presetleri uygulamanın kendi kuralıyla sahneye kuruluyor', () => {
  assert.match(read('src/admin/studio.js'), /window\.SVStudio = \{[^}]*applyPresetToCfg/);
  assert.match(read('src/web-app/store-preview.js'), /SVStudio\.applyPresetToCfg\(cfg, p\)/);
  assert.match(read('src/web-app/store-preview.js'), /new window\.SVModes\.milkdrop\(work\)/);
});

test('yalnız izinli kökenler iş verebiliyor', () => {
  assert.ok(SP.allowedOrigin('https://cayadev.com'));
  assert.ok(SP.allowedOrigin('https://www.cayadev.com'));
  assert.ok(SP.allowedOrigin('http://localhost:3000'));
  assert.ok(SP.allowedOrigin('http://127.0.0.1'));
  for (const o of ['https://evil.com', 'https://cayadev.com.evil.com', 'http://cayadev.com', 'null', '', 'http://localhost.evil.com']) {
    assert.ok(!SP.allowedOrigin(o), o);
  }
});

test('iş doğrulaması', () => {
  const md = { sv: 'store-preview', type: 'render', id: 'a1', preset: { kind: 'milkdrop', source: '[preset00]\nzoom=1.01\n' } };
  const ok = SP.checkJob(md);
  assert.ok(ok.ok);
  assert.strictEqual(ok.job.seconds, 6);
  assert.strictEqual(ok.job.preset.textures.length, 0);
  assert.strictEqual(SP.checkJob({ type: 'render' }).error, 'NOT_OURS');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { id: '../x' })).error, 'BAD_ID');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { type: 'eval' })).error, 'BAD_TYPE');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'x'.repeat(460 * 1024) } })).error, 'TOO_BIG');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: '../a.png', bytes: new Uint8Array(4) }] } })).error, 'BAD_TEXTURE');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: 'a.exe', bytes: new Uint8Array(4) }] } })).error, 'BAD_TEXTURE');
  const tex = SP.checkJob(Object.assign({}, md, { preset: { kind: 'milkdrop', source: 'a', textures: [{ name: 'clouds.jpg', bytes: new Uint8Array(4), type: 'image/jpeg' }] } }));
  assert.ok(tex.ok);
  assert.strictEqual(tex.job.preset.textures[0].name, 'clouds.jpg');
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { want: { seconds: 99 } })).job.seconds, 10);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'studio' } })).error, 'NO_DATA');
  assert.ok(SP.checkJob(Object.assign({}, md, { type: 'play', preset: { kind: 'studio', data: { format: 'x' } } })).ok);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { preset: { kind: 'js' } })).error, 'BAD_KIND');
  assert.ok(SP.checkJob({ sv: 'store-preview', type: 'stop' }).ok);
});

test('doluluk ölçüsü boş ve patlamış kareyi düşük tutuyor', () => {
  const px = (v, n) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return d; };
  assert.strictEqual(SP.fullnessOf(px(0, 100)), 0);
  assert.strictEqual(SP.fullnessOf(px(120, 100)), 1);
  assert.ok(SP.fullnessOf(px(255, 100)) < 0);
  assert.strictEqual(SP.percentile([5, 1, 3, 2, 4], 0.95), 5);
});

test('sessiz demo ritim: BPM işte, varsayılan 120, 60-180 arası', () => {
  const md = { sv: 'store-preview', type: 'play', id: 'b1', preset: { kind: 'milkdrop', source: '[preset00]\nzoom=1.01\n' } };
  assert.strictEqual(SP.checkJob(md).job.bpm, 120);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { bpm: 95 })).job.bpm, 95);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { bpm: 999 })).job.bpm, 180);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { bpm: 20 })).job.bpm, 60);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { bpm: 'x' })).job.bpm, 120);
  assert.strictEqual(SP.checkJob(Object.assign({}, md, { type: 'render', want: { bpm: 70.4 } })).job.bpm, 70);
});

test('ön izleme sesi uygulamanın kendi ses girişinden geçiyor, hoparlöre değil', () => {
  const src = read('src/web-app/store-preview.js');
  // iki çizici aynı SVAudio nesnesini okuyor; kare onun ingestFrame/update yolundan
  assert.match(src, /const audio = new window\.SVAudio\(\);/);
  assert.match(src, /audio\.ingestFrame\(TEMPO\.frame\(t, bpm\)\);\s*audio\.update\(1 \/ FPS\);/);
  assert.match(src, /mode\.draw\(audio, cfg, i \/ FPS, 1 \/ FPS\)/);
  assert.match(src, /stack\.composeTo\(vctx, audio, use, t, dt, false\)/);
  // uygulamadaki gibi modülasyon işliyor; vuruş LFO'ları örnek sesin temposuyla
  assert.match(src, /modulator\.update\(cfg, audio, t, dt, \{ bpm, beatPhase: beats - Math\.floor\(beats\), barPhase: beats \/ 4 - Math\.floor\(beats \/ 4\) \}\)/);
  assert.match(src, /use = modulator\.apply\(cfg, dt\)/);
  assert.strictEqual((src.match(/new window\.SVAudio\(\)/g) || []).length, 1, 'tek ses girişi');
  // sessiz: ses bağlamı ya da çalan öğe yok
  assert.doesNotMatch(src, /new (window\.)?(Audio|AudioContext|webkitAudioContext)\(|\.play\(\)/);
  assert.doesNotMatch(src, /mdAudioAt|stackFrameAt/);
});

test('demo-tempo.js: örnek şarkı ve tayf vuruş vurgusuyla, şarkının kopyası değil', () => {
  const D = require('../src/shared/demo-audio.js');
  const T = require('../src/shared/demo-tempo.js');
  // dalga biçimi: şarkının örneği × vurgu; 120 BPM'de aynı indis
  for (const end of [48000, 492345, -19200]) {
    const t = new Uint8Array(2048), l = new Uint8Array(2048), r = new Uint8Array(2048);
    T.fill(end, t, l, r, 120);
    for (const k of [0, 777, 2047]) {
      const j = end - 2047 + k;
      const g = T.accent(j);
      assert.strictEqual(t[k], D.toByte(D.sampleAt(j) * g), 'pencere ' + end + ' / ' + k);
      assert.strictEqual(l[k], D.toByte((D.sampleAt(j) + D.sideAt(j)) * g));
      assert.strictEqual(r[k], D.toByte((D.sampleAt(j) - D.sideAt(j)) * g));
    }
  }
  // vurgu: vuruş anında 1, vuruş sonunda tabana yakın
  assert.strictEqual(T.accent(0), 1);
  assert.strictEqual(T.accent(D.SR * D.BEAT), 1);
  assert.ok(T.accent(Math.round(D.SR * D.BEAT * 0.98)) < T.ACCENT_FLOOR + 0.02);
  // tayf: vuruş anında bas yükseltilmiş, vuruş sonunda tabana yakın
  for (const t of [0, 0.26, 1.01, 7.9]) {
    const a = new Uint8Array(1024);
    D.spectrum(t, a);
    const b = T.frame(t, 120).freq;
    const g = T.accent(Math.round(t * D.SR));
    const w = 1 - 2 / (1024 * 0.12);
    const k = 1.9 * g * w + (0.6 + 0.4 * g) * (1 - w);
    assert.ok(Math.abs(b[2] - Math.min(255, a[2] * k)) <= 1, t + ' sn bas');
    assert.ok(b[900] <= a[900], t + ' sn tiz kısılır ya da aynı kalır');
  }
  // 90 BPM'de j. örnek, 120 BPM kaydının j × 0,75. örneği
  const m = new Uint8Array(4);
  T.fill(4800, m, null, null, 90);
  assert.strictEqual(m[3], D.toByte(D.sampleAt(3600) * T.accent(3600)));
  assert.strictEqual(T.beatOf(90), 60 / 90);
  assert.strictEqual(T.beatOf('x'), D.BEAT);
  assert.ok(Math.abs(T.phase(2 * 60 / 90 + 0.01, 90) - 0.015) < 1e-9);
  // şarkının tarifi burada yok
  assert.doesNotMatch(read('src/shared/demo-tempo.js'), /Math\.sin\(2 \* Math\.PI/);
});

test('MilkDrop bantları demo ritmi seçilen BPM ile görüyor (vuruş başına tek tepe)', () => {
  /* MilkDrop, bantları hazır tayftan değil dalga biçiminden kendi FFT'siyle çıkarıyor
     (milkdrop.js: MilkdropWaves → MilkdropBands). Ön izlemenin verdiği sol/sağ kanalla
     bas oranının öz ilintisi vuruş aralığında güçlü, yarım vuruşta zayıf olmalı. */
  const vm = require('node:vm');
  const T = require('../src/shared/demo-tempo.js');
  const win = {};
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(read('src/shared/milkdrop-audio.js'), ctx, { filename: 'milkdrop-audio.js' });
  const M = win.SVMilkdropAudio;
  const corr = (x, lag) => {
    const m = x.reduce((a, b) => a + b, 0) / x.length;
    let v = 0, c = 0;
    for (let i = 0; i < x.length; i++) v += (x[i] - m) ** 2;
    for (let i = 0; i + lag < x.length; i++) c += (x[i] - m) * (x[i + lag] - m);
    return (c / (x.length - lag)) / (v / x.length);
  };
  for (const bpm of [90, 120, 150]) {
    const w = new M.MilkdropWaves();
    const b = new M.MilkdropBands();
    const bass = [];
    for (let i = 0; i < SP.FPS * 16; i++) {
      const f = T.frame(i / SP.FPS, bpm);
      w.update(f.left, f.right);
      bass.push(b.update(1 / SP.FPS, w.left).bass);
    }
    const s = bass.slice(SP.FPS * 3);
    const lag = Math.round(T.beatOf(bpm) * SP.FPS);
    const onBeat = corr(s, lag);
    const half = corr(s, Math.round(lag / 2));
    assert.ok(onBeat > 0.7, `${bpm} BPM: vuruş aralığında öz ilinti ${onBeat.toFixed(2)}`);
    assert.ok(half < 0.1, `${bpm} BPM: yarım vuruşta öz ilinti ${half.toFixed(2)}`);
  }
});

test('uygulamanın ses motoru demo ritmi seçilen BPM ile görüyor', () => {
  /* Ön izleme sayfasının her karede yaptığının aynısı: örnek ses → SVAudio.ingestFrame
     → update. Basın tepeleri seçilen tempoda gelmeli; MilkDrop da Studio da bu
     nesneyi okuyor. */
  const vm = require('node:vm');
  const T = require('../src/shared/demo-tempo.js');
  for (const bpm of [90, 120, 150]) {
    const win = { performance: { now: () => 1000 } };
    win.window = win;
    const ctx = vm.createContext(win);
    vm.runInContext(read('src/shared/analysis.js'), ctx, { filename: 'analysis.js' });
    vm.runInContext(read('src/visualizer/audio.js'), ctx, { filename: 'audio.js' });
    const a = new win.SVAudio();
    const beat = T.beatOf(bpm);
    const bass = [];
    for (let i = 0; i < SP.FPS * 8; i++) {
      a.ingestFrame(T.frame(i / SP.FPS, bpm));
      a.update(1 / SP.FPS);
      bass.push(a.bass);
    }
    const peaks = [];
    for (let i = SP.FPS + 1; i < bass.length - 1; i++) if (bass[i] > bass[i - 1] && bass[i] >= bass[i + 1] && bass[i] > 0.5) peaks.push(i / SP.FPS);
    const gap = (peaks[peaks.length - 1] - peaks[0]) / (peaks.length - 1);
    assert.ok(Math.abs(gap - beat) < 0.05 * beat, `${bpm} BPM: tepe aralığı ${gap.toFixed(3)} sn, beklenen ${beat.toFixed(3)}`);
    const low = Math.min(...bass.slice(SP.FPS));
    const high = Math.max(...bass.slice(SP.FPS));
    assert.ok(high - low > 0.25, `${bpm} BPM: bas kıpırdamıyor (${low.toFixed(2)}-${high.toFixed(2)})`);
    assert.ok(low < 0.5, `${bpm} BPM: bas vuruş arasında inmiyor (${low.toFixed(2)})`);
  }
});

test('canlı ön izleme geriye yetişmiyor, görünmezken durmuş sayılıyor', () => {
  const src = read('src/web-app/store-preview.js');
  // sekme gizli ya da çerçeve ekran dışındayken çizilmiyor, saat kaldığı kareye taşınıyor
  assert.match(src, /if \(document\.hidden \|\| !onScreen\) \{ start = now - \(i \* 1000\) \/ FPS;/);
  // iki kareden fazla geride kalınca birikmiş kareler hızlı oynatılmıyor
  assert.match(src, /if \(\(now - start\) \/ 1000 - i \/ FPS > 2 \/ FPS\) start = now - \(i \* 1000\) \/ FPS;/);
  assert.match(src, /new IntersectionObserver\(/);
  // canlıda her karede GPU'dan okuma yok; okuma tuvali ayrı
  assert.match(src, /if \(!live\) vctx\.getImageData\(0, 0, 1, 1\);/);
  assert.match(src, /const vctx = view\.getContext\('2d'\);/);
  // "♪ BPM" işareti ilk kare çizilince çıkıyor
  assert.match(src, /if \(!shown\) \{ shown = true; showBadge\(bpm\); \}/);
  assert.strictEqual((src.match(/showBadge\(bpm\);/g) || []).length, 1);
});
