'use strict';
/* ÇIKIŞ AÇIKKEN ÖNİZLEME VE KULLANILMAYAN ÇÖZÜMLEME (#908).
   Önizleme preview.js'in kendisiyle, sahte panelde koşuyor; sahne çizimleri ve
   ses güncellemeleri ayrı sayılıyor, çünkü asıl kural ikisinin ayrılması:
   Otomatik VJ'nin tempo motoru önizlemenin ses motorunu okuyor. */
global.window = global.window || {};
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf-8');

function panel(power) {
  let now = 700;
  let onTimer = null;
  const win = { performance: { now: () => now }, devicePixelRatio: 1, addEventListener() {} };
  win.window = win;
  const node = () => ({
    style: {}, classList: { toggle() {} },
    getBoundingClientRect: () => ({ width: 320, height: 180 }),
  });
  const nodes = { previewStage: node(), pvStage: node(), pvLogo: node() };
  win.document = { getElementById: (id) => nodes[id] || null, hidden: false };
  let onFrame = null;
  win.requestAnimationFrame = (fn) => { onFrame = fn; return 1; };
  win.setInterval = (fn) => { onTimer = fn; return 1; };
  win.SV = { defaultConfig: () => ({ audio: {}, power: power || {} }), deepMerge: (a, b) => Object.assign({}, a, b) };
  const seen = { scene: 0, audio: 0, sceneDt: 0, modDt: 0 };
  win.SVModulation = {
    Modulator: class {
      update(c, a, t, dt) { seen.modDt += dt; }
      apply(c) { return c; }
      touches() { return false; }
    },
  };
  win.SVSprites = class { constructor() { this.items = []; } setItems() {} };
  win.SVMedia = class { constructor() { this.video = null; } apply() {} };
  win.SVLayers = {
    stackOn: () => false,
    LayerStack: class {
      resize() {} setConfig() {} setPostFX() {} bindMedia() {}
      setSprites() {} setMedia() {}
      draw(a, c, t, dt) { seen.scene++; seen.sceneDt += dt; }
    },
  };
  win.SVAudio = class {
    constructor() { this.analysis = null; }
    applyConfig() {}
    ingestFrame() {}
    update() { seen.audio++; }
  };
  win.SVDemoAudio = { SR: 48000, fill() {}, spectrum(t, out) { return out; } };
  const ctx = vm.createContext(win);
  vm.runInContext(read('src/shared/frame-strain.js'), ctx, { filename: 'frame-strain.js' });
  vm.runInContext(read('src/admin/preview.js'), ctx, { filename: 'preview.js' });
  assert.strictEqual(win.SVPreview.init(), true);
  const run = (seconds, hz) => {
    seen.scene = 0; seen.audio = 0; seen.sceneDt = 0; seen.modDt = 0;
    for (let i = 0; i < seconds * hz; i++) { onFrame(now); now += 1000 / hz; }
    return Object.assign({}, seen);
  };
  // Küçültülmüş pencere: kare saniyede bir, zamanlayıcı normal
  const minimised = (seconds) => {
    Object.assign(seen, { scene: 0, audio: 0, sceneDt: 0, modDt: 0 });
    for (let i = 1; i <= seconds * 40; i++) { now += 25; onTimer(); if (i % 40 === 0) onFrame(now); }
    return Object.assign({}, seen);
  };
  return { win, run, minimised };
}

test('çıkış kapalıyken önizleme 45 kare, ses de 45', () => {
  const { run } = panel();
  run(1, 75);
  const r = run(4, 75);
  assert.ok(Math.abs(r.scene / 4 - 45) < 1, 'kare ' + r.scene / 4);
  assert.strictEqual(r.scene, r.audio);
});

test('çıkış açılınca yalnız çizim seyrekleşiyor, ses 45 Hz\'de kalıyor', () => {
  const { win, run } = panel();
  run(1, 75);
  win.SVPreview.setOutputOpen(true);
  const r = run(4, 75);
  assert.ok(Math.abs(r.scene / 4 - 20) < 1, 'çizim ' + r.scene / 4);
  assert.ok(Math.abs(r.audio / 4 - 45) < 1, 'ses ' + r.audio / 4);
  win.SVPreview.setOutputOpen(false);
  run(1, 75);
  const back = run(4, 75);
  assert.ok(Math.abs(back.scene / 4 - 45) < 1, 'kapanınca dönmedi: ' + back.scene / 4);
});

test('küçültülmüş panel: ses zamanlayıcıyla sürer, sahne çizilmez, dönüşte sıçrama yok', () => {
  const { win, run, minimised } = panel();
  assert.ok(Math.abs(run(2, 75).scene - 90) < 2);
  const r = minimised(4);
  assert.ok(r.audio / 4 > 30, 'ses ' + r.audio / 4);
  assert.ok(r.scene / 4 <= 1, 'çizim ' + r.scene / 4);
  assert.ok(r.sceneDt < 0.5, 'birikmiş süre ' + r.sceneDt);
  win.SVPreview.setPaused(true);
  assert.strictEqual(minimised(1).audio, 0, 'duraklatılan önizleme durur');
});

test('küçültülmüş panel: Otomatik VJ ve çizelge de kareye bağlı kalmaz', () => {
  assert.match(read('src/admin/autovj.js'), /setInterval\(\(\) => \{[\s\S]{0,160}>= 100\) step\(\);\s*\}, 25\);/);
  assert.match(read('src/admin/timeline-panel.js'), /performance\.now\(\) - frameAt > 100\) loopBody\(\);\s*\}, 33\);/);
});

test('çizilmeyen karelerin süresi kaybolmuyor: zarflar yavaşlamıyor', () => {
  const { win, run } = panel();
  win.SVPreview.setOutputOpen(true);
  run(1, 75);
  const r = run(6, 75);
  assert.ok(Math.abs(r.sceneDt - 6) < 0.15, 'sahne süresi ' + r.sceneDt);
  assert.ok(Math.abs(r.modDt - 6) < 0.15, 'modülasyon süresi ' + r.modDt);
});

test('ayar: full çıkış açıkken de akıcı, low çıkış kapalıyken de seyrek', () => {
  const full = panel({ previewRate: 'full' });
  full.win.SVPreview.setOutputOpen(true);
  full.run(1, 75);
  assert.ok(Math.abs(full.run(4, 75).scene / 4 - 45) < 1);
  const low = panel({ previewRate: 'low' });
  low.run(1, 75);
  const r = low.run(4, 75);
  assert.ok(Math.abs(r.scene / 4 - 20) < 1);
  assert.ok(Math.abs(r.audio / 4 - 45) < 1);
});

test('ekranın tam böleni olmayan hızda da hedef tutuyor (60, 144 Hz)', () => {
  for (const hz of [60, 144]) {
    const { win, run } = panel();
    win.SVPreview.setOutputOpen(true);
    run(1, hz);
    const r = run(4, hz);
    assert.ok(Math.abs(r.scene / 4 - 20) < 1.5, hz + ' Hz: ' + r.scene / 4);
  }
});

/* Motor gerçek ses motoru; yalnız bar motorunun aldığı süre kaydediliyor */
function barTimes() {
  const win = { performance: { now: () => 0 }, addEventListener() {} };
  win.window = win;
  const dts = [];
  win.SVSpectrum = {
    normalise: (o) => o,
    BarEngine: class { compute(input, o) { dts.push(o.dt); return new Float32Array(4); } },
  };
  const ctx = vm.createContext(win);
  vm.runInContext(read('src/visualizer/audio.js'), ctx, { filename: 'audio.js' });
  const A = new win.SVAudio();
  A.ready = false;
  return { A, dts };
}

test('barlar seyrek çizilince balistik geçen süreyle yürüyor, ardışık karede değer aynı', () => {
  const { A, dts } = barTimes();
  const step = 1 / 45;
  const bars = () => A.getBars(4, 30, 14000, {});
  A._dt = step;
  A.update(step);
  bars();
  // Ardışık kare: `_dt`nin kendisi, dışa aktarım birebir aynı kalıyor
  A.update(step);
  bars();
  assert.strictEqual(dts[1], A._dt);
  // Üç ses karesinde bir çizim: üç karelik süre
  A.update(step); A.update(step); A.update(step);
  bars();
  assert.ok(Math.abs(dts[2] - 3 * step) < 1e-9, 'süre ' + dts[2]);
  // Uzun boşlukta zıplamıyor
  for (let i = 0; i < 200; i++) A.update(step);
  bars();
  assert.strictEqual(dts[3], 0.25);
});

// ------------------------------------------------------- çözümleme

const A = require('../src/shared/analysis.js');
const M = require('../src/shared/modulation.js');
require('../src/shared/defaults.js');

test('varsayılan ayarda çıkış penceresinde çözümleme gerekmiyor', () => {
  assert.strictEqual(A.neededBy(window.SV.defaultConfig()), false);
  assert.strictEqual(A.neededBy(null), false);
});

test('çözümleme okuyan her modülasyon kaynağı tanınıyor', () => {
  const list = M.catalog(window.SV.defaultConfig()).filter((s) => s.group === 'Çözümleme' || s.group === 'Nota Sınıfı');
  assert.ok(list.length > 20, 'katalog değişti: ' + list.length);
  for (const s of list) {
    assert.strictEqual(A.neededBy({ modulation: { routes: [{ source: s.id, target: 'x' }] } }), true, s.id);
  }
  // Motorun gerçekten ürettiği kaynaklar da
  const an = new A.Analyser({ sampleRate: 48000, fftSize: 2048 });
  for (const k of Object.keys(an.sources())) {
    assert.strictEqual(A.neededBy({ modulation: { routes: [{ source: k }] } }), true, k);
  }
  // Çözümleme okumayanlar açmıyor
  for (const id of ['bass', 'level', 'onset', 'lfo1', 'env1', 'fband1', 'macro1', 'band0', 'random', 'beatPhase', 'const']) {
    assert.strictEqual(A.neededBy({ modulation: { routes: [{ source: id }] } }), false, id);
  }
});

test('zarfın kaynağı da sayılıyor; OSC çıkışı ve iki mod da', () => {
  assert.strictEqual(A.neededBy({ modulation: { envelopes: [{ source: 'anKick' }] } }), true);
  assert.strictEqual(A.neededBy({ oscOut: { enabled: true } }), true);
  assert.strictEqual(A.neededBy({ oscOut: { enabled: true, analysis: false } }), false);
  assert.strictEqual(A.neededBy({ oscOut: { enabled: false } }), false);
  for (const type of ['goniometer', 'chromawheel']) {
    assert.strictEqual(A.neededBy({ visualizer: { type } }), true, type);
    assert.strictEqual(A.neededBy({ visualizer: { type: 'bars' }, layers: [{ kind: 'visualizer', type }] }), true, type);
  }
});

test('modlar içinde çözümleme okuyan başka mod yok', () => {
  // Yeni bir mod okumaya başlarsa `READING_MODES`e girmeli, yoksa donuk çizer
  const dir = path.join(root, 'src/visualizer/modes');
  const readers = [];
  for (const f of fs.readdirSync(dir)) {
    const s = fs.readFileSync(path.join(dir, f), 'utf-8');
    if (/audio\.analysis\b/.test(s)) readers.push(f);
  }
  assert.deepStrictEqual(readers, ['generative.js', 'generative6.js']);
  const gen = read('src/visualizer/modes/generative.js');
  assert.strictEqual(gen.split('audio.analysis').length - 1, 2, 'generative.js yeni okuyucu');
});

test('pencere: her karede ses güncellemeden önce, geçişte açık kalıyor', () => {
  const V = read('src/visualizer/visualizer.js');
  const a = V.indexOf('audio.setAnalysis(analysisWanted || !!stack.trans);');
  assert.ok(a > 0);
  assert.ok(a < V.indexOf('audio.update(dt);', a));
  assert.match(V, /analysisWanted = !window\.SVAnalysis \|\| window\.SVAnalysis\.neededBy\(cfg\);/);
});

test('ayarın çevirisi ve varsayılanı', () => {
  assert.strictEqual(window.SV.defaultConfig().power.previewRate, 'smart');
  const i18n = read('src/shared/i18n.js');
  for (const s of ['Panel Önizlemesi', 'Otomatik (önerilen)', 'Çıkış açıkken seyrek', 'Her zaman akıcı', 'Her zaman seyrek (düşük güç)']) {
    assert.ok(i18n.includes("'" + s + "':"), s);
  }
  assert.match(read('src/admin/admin.js'), /path: 'power\.previewRate'/);
});

/* OTOMATİK (smart): önizleme çıkış gerçekten zorlanınca seyrekleşiyor (shared/frame-strain.js) */
const FS = require('../src/shared/frame-strain.js');

test('ölçer: hedefi tutan çıkış 0, kare kaçıran çıkış oranını veriyor', () => {
  const m = FS.createMeter();
  assert.strictEqual(m.ratio(), null);
  for (let i = 0; i < 200; i++) m.tick(1000 / 60, 0);
  assert.strictEqual(m.ratio(), 0);
  // her üçüncü kare iki yenileme sürüyor
  for (let i = 0; i < 200; i++) m.tick(i % 3 === 0 ? 2000 / 60 : 1000 / 60, 0);
  assert.ok(m.ratio() > 0.2 && m.ratio() < 0.3, 'oran ' + m.ratio());
  // 30 FPS sınırını tutan çıkış (60 Hz ekranda iki yenilemede bir) kare kaçırmış sayılmaz
  const c = FS.createMeter();
  for (let i = 0; i < 200; i++) c.tick(i % 2 ? 1000 / 60 : 2000 / 60, 1000 / 30);
  assert.strictEqual(c.ratio(), 0);
});

test('karar: kısa takılma kısmaz, süren zorlanma kısar, rahatlayınca 30 sn sonra döner', () => {
  const g = FS.createGovernor();
  let t = 0;
  const feed = (ms, ratio, scale) => { const end = t + ms; let r; for (; t < end; t += 33) r = g.update(t, ratio, scale); return r; };
  assert.strictEqual(feed(10000, 0, 1), false);
  assert.strictEqual(feed(2000, 0.3, 1), false, 'tek pencerelik takılma');
  assert.strictEqual(feed(5000, 0, 1), false);
  assert.strictEqual(feed(4000, 0.3, 1), true, 'süren zorlanma');
  assert.strictEqual(feed(20000, 0, 1), true, '30 sn dolmadan dönmez');
  assert.strictEqual(feed(11000, 0, 1), false, 'rahatlayınca döner');
  // Uyarlanır Çözünürlük çıkışı düşürdüyse de zorlanma sayılır
  assert.strictEqual(feed(4000, 0, 0.8), true);
});

test('karar: dönüşün hemen ardından yine zorlanırsa bekleme iki katına çıkıyor', () => {
  const g = FS.createGovernor();
  let t = 0;
  const feed = (ms, ratio) => { const end = t + ms; let r; for (; t < end; t += 33) r = g.update(t, ratio, 1); return r; };
  feed(4000, 0.3);
  assert.strictEqual(g.hold(), FS.HOLD_MS);
  feed(FS.HOLD_MS + 100, 0);
  assert.strictEqual(g.throttled(), false);
  feed(4000, 0.3);
  assert.strictEqual(g.throttled(), true);
  assert.strictEqual(g.hold(), FS.HOLD_MS * 2);
  // uzun süre sorunsuz kaldıktan sonraki zorlanmada bekleme sıfırlanır
  feed(FS.HOLD_MS * 2 + 100, 0);
  feed(120000, 0);
  feed(4000, 0.3);
  assert.strictEqual(g.hold(), FS.HOLD_MS);
});

test('önizleme Otomatik: çıkış rahatken akıcı, zorlanınca seyrek, kapanınca sıfırlanıyor', () => {
  const { win, run } = panel({ previewRate: 'smart' });
  win.SVPreview.setOutputOpen(true);
  run(1, 75);
  assert.ok(Math.abs(run(4, 75).scene / 4 - 45) < 1, 'rahat çıkışta akıcı');
  let t = 0;
  for (; t < 5000; t += 33) win.SVPreview.noteOutputStrain(0.3, 1, t);
  assert.strictEqual(win.SVPreview.previewThrottled(), true);
  run(1, 75);
  const r = run(4, 75);
  assert.ok(Math.abs(r.scene / 4 - 20) < 1, 'zorlanınca seyrek: ' + r.scene / 4);
  assert.ok(Math.abs(r.audio / 4 - 45) < 1, 'ses 45 Hz');
  win.SVPreview.setOutputOpen(false);
  assert.strictEqual(win.SVPreview.previewThrottled(), false);
  win.SVPreview.setOutputOpen(true);
  assert.strictEqual(win.SVPreview.previewThrottled(), false, 'yeniden açılınca akıcı başlar');
});

test('Otomatik zinciri: çıkış ölçer, ana süreç en kötüsünü panele iletiyor, panel önizlemeye veriyor', () => {
  const V = read('src/visualizer/visualizer.js');
  assert.match(V, /strainMeter\.tick\(rafDt, cap > 0 \? 1000 \/ cap : 0\)/);
  assert.match(V, /strain: strainMeter \? strainMeter\.ratio\(\) : null,/);
  const M = read('src/main/main.js');
  assert.ok(M.indexOf('data.outStrain = strain;') < M.indexOf("notifyAdmin('audio-meter', data);"));
  assert.match(read('src/admin/admin.js'), /noteOutputStrain\(d\.outStrain, d\.outScale\)/);
  for (const page of ['src/visualizer/index.html', 'src/admin/index.html']) {
    assert.ok(read(page).includes('<script src="../shared/frame-strain.js"></script>'), page);
  }
});
