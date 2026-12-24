'use strict';
/* Ortak vuruş saati (shared/beat-clock.js) ve ona beslenen kaynaklar. Eski kullanıcının
 * davranışı da burada kilitli: dış saat yokken modülasyon ve tempo motoru eskisi gibi. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const B = require('../src/shared/beat-clock.js');
const MC = require('../src/shared/midi-clock.js');
const { Tempo, octaveFold } = require('../src/shared/tempo.js');
const { Modulator } = require('../src/shared/modulation.js');
const CD = require('../src/shared/clipdeck.js');
const osc = require('../src/shared/osc-tree.js');

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' ' + a + ' ~ ' + b);
const opts = (o) => Object.assign({ source: 'off', range: '60-180', beatsPerBar: 4 }, o);
function midiClock() { const c = new B.Clock(); c.configure(opts({ source: 'midi' })); return c; }
const pos = (c, t) => B.positionAt(c.tick(t), t);

test('varsayılan ayarlar eski davranış: her yeni özellik kapalı', () => {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  const o = B.options(global.window.SV.defaultConfig().tempoSync);
  assert.deepStrictEqual(o, { source: 'off', range: '60-180', offsetMs: 0, linkOffsetMs: 0, audioVisuals: false, deckFollow: false });
  // Sesten bulunan ızgara görsellere gitmez
  assert.strictEqual(B.wire({ bpm: 120, beatAt: 1, count: 0, beatsPerBar: 4, source: 'audio' }, (x) => x, o), null);
  // Eski ayar dosyası (yeni anahtarlar yok) ve bozuk değerler
  assert.deepStrictEqual(B.options({ source: 'link', midiDevice: 'all' }), Object.assign({}, o, { source: 'link' }));
  assert.deepStrictEqual(B.options({ range: '__proto__', offsetMs: 'x' }), o);
});

test('60–180 aralığında katlama eski motorla birebir aynı', () => {
  for (let b = 10; b < 1000; b += 0.37) assert.strictEqual(B.foldTo(b, '60-180'), octaveFold(b), String(b));
});

test('bir oktavdan dar aralık: karşılığı yoksa orana göre yakın aday', () => {
  assert.strictEqual(B.foldTo(87, '140-185'), 174);
  assert.strictEqual(B.foldTo(200, '120-200'), 200);
  assert.strictEqual(B.foldTo(100, '140-185'), 200); // 200, 185'e; 100, 140'tan daha yakın
  assert.strictEqual(B.foldTo(130, '140-185'), 130);
  assert.strictEqual(B.foldTo(0, '140-185'), 0);
});

test('örnekleme: vuruş, ölçü ve gecikme telafisi', () => {
  const g = { bpm: 120, beatAt: 10, count: 8, beatsPerBar: 4 };
  const a = B.sample(g, 10.75, 0);
  assert.strictEqual(a.beat, 2);
  near(a.beatPhase, 0.5, 1e-9);
  near(a.barPhase, 1.5 / 4, 1e-9);
  near(B.sample(g, 10.75, 100).beats - a.beats, 0.2, 1e-9, 'artı değer öne alır');
  // beatAt'ten öncesi de geçerli
  assert.strictEqual(B.sample(g, 9.9, 0).beat, 4);
});

test('dış kaynak: çıpa yenilenince yer sıçramaz, sayaç kesintisiz', () => {
  const c = midiClock();
  c.external('midi', { bpm: 120, beatAt: 1, bar: 0, beatsPerBar: 4 }, 1, 1);
  const p0 = pos(c, 1.2);
  // 6 vuruş sonra yeni çıpa: ölçüdeki yeri 2
  c.external('midi', { bpm: 120, beatAt: 4, bar: 2, beatsPerBar: 4 }, 4, 1);
  near(pos(c, 4.2) - p0, 6, 1e-6);
  // Seçili olmayan kaynağın iletisi sayılmaz
  c.external('link', { bpm: 90, beatAt: 4, bar: 0, beatsPerBar: 4 }, 4, 1);
  near(c.tick(4.3).bpm, 120, 1e-9);
});

test('kaynak kesilince önce sürer, sonra sese ölçü kaymadan döner', () => {
  const c = midiClock();
  for (let t = 0; t <= 8; t += 0.5) c.heard(t, 120, 0.8); // ses ızgarası sıcak
  c.external('midi', { bpm: 120, beatAt: 100, bar: 0, beatsPerBar: 4 }, 100, 0.5);
  for (let t = 92; t <= 106; t += 0.5) c.heard(t, 120, 0.8);
  assert.strictEqual(c.tick(100.2).coasting, false);
  const s = c.tick(103);
  assert.strictEqual(s.source, 'midi');
  assert.strictEqual(s.coasting, true);
  const before = pos(c, 104.4);
  const after = c.tick(104.6); // 0,5 sn + 8 vuruş doldu
  assert.strictEqual(after.source, 'audio');
  near(B.positionAt(after, 104.6) - before, 0.4, 0.05 + 1e-6, 'sayaç yakın kalır');
  const again = pos(c, 105);
  near(again - B.positionAt(after, 104.6), 0.8, 0.05);
});

test('ses ızgarası: ara vuruşlar fazı bozmaz, kayan vuruşa yeniden oturur', () => {
  const g = new B.AudioGrid();
  for (let i = 0; i < 40; i++) {
    g.beat(i * 0.5 + (i % 3) * 0.008, 120, 0.7, 4);
    g.beat(i * 0.5 + 0.25, 120, 0.7, 4); // sekizlikler
  }
  const p = B.positionAt(g.g, 20);
  near(p - Math.round(p), 0, 0.03);
  for (let i = 0; i < 20; i++) g.beat(20.2 + i * 0.5, 120, 0.7, 4);
  const q = B.positionAt(g.g, 20.2 + 19 * 0.5);
  near(q - Math.round(q), 0, 0.03, 'yeni yere oturdu');
  assert.strictEqual(g.grid(60), null, 'müzik durunca ızgara iddiası yok');
});

test('vurma: ilk vuruş ölçü başı, tempo bütün vuruşlardan', () => {
  const c = new B.Clock();
  c.configure(opts());
  const jit = [0, 0.012, -0.01, 0.008, -0.006, 0.01, -0.012, 0.004, 0];
  jit.forEach((j, i) => c.tap(50 + (i * 60) / 128 + j));
  const g = c.tick(54);
  assert.strictEqual(g.source, 'manual');
  near(g.bpm, 128, 0.7);
  const s = B.sample(g, 50 + (8 * 60) / 128, 0); // dokuzuncu vuruş: ölçü başı
  near(((s.beats % 4) + 4 + 2) % 4 - 2, 0, 0.05);
  // Uzun ara yeni seri
  c.tap(60);
  near(c.tick(60).bpm, 128, 0.7, 'tek vuruş tempoyu bozmaz');
});

test('vurulan ızgara müziğe oturur, kilitliyken oturmaz', () => {
  const run = (lock) => {
    const c = new B.Clock();
    c.configure(opts());
    for (let i = 0; i < 6; i++) c.tap(i * (60 / 127.4)); // gerçek tempo 128
    if (lock) c.lock(true, 3);
    for (let t = 0; t < 120; t += 60 / 128) c.heard(t, 128, 0.8);
    const p = pos(c, 120 - (120 % (60 / 128)));
    return { err: Math.abs(p - Math.round(p)), bpm: c.tick(120).bpm };
  };
  const free = run(false);
  near(free.err, 0, 0.05);
  near(free.bpm, 128, 0.1);
  near(run(true).bpm, 127.4, 1e-6);
});

test('dış kaynağın üstünde kaydırma, ×2, ÷2 ve "1" kaynağa dokunmaz', () => {
  const c = midiClock();
  const feed = (t) => c.external('midi', { bpm: 120, beatAt: Math.floor(t * 2) / 2, bar: Math.floor(t * 2) % 4, beatsPerBar: 4 }, t, 1);
  feed(10);
  const p = pos(c, 10.1);
  c.nudge(50, 10.1);
  near(pos(c, 10.1) - p, 0.1, 1e-9);
  c.nudge(-50, 10.1);
  assert.ok(c.scale(2, 10.1));
  near(c.tick(10.1).bpm, 240, 1e-9);
  feed(11);
  near(c.tick(11).bpm, 240, 1e-9, 'yeni çıpada da sürer');
  // Ölçü başı ölçü başında kalır: kaynağın 12. saniyesi ölçü başı
  feed(12);
  near(((pos(c, 12) % 4) + 4) % 4, 0, 1e-6);
  c.scale(0.5, 12);
  feed(12.5);
  c.one(12.52); // ikinci vuruşun 20 ms sonrası: faz kaynağınki kalır
  near(((pos(c, 12.5) % 4) + 4) % 4, 0, 1e-6);
  assert.strictEqual(c.tick(12.52).source, 'midi');
  assert.strictEqual(c.scale(100, 12.52), false);
});

test('kilit: kaynak değişse de tempo ve faz donar, bırakınca kaynağa döner', () => {
  const c = midiClock();
  c.external('midi', { bpm: 120, beatAt: 10, bar: 0, beatsPerBar: 4 }, 10, 2);
  assert.strictEqual(c.lock(null, 10.1), true);
  c.external('midi', { bpm: 140, beatAt: 11, bar: 2, beatsPerBar: 4 }, 11, 2);
  near(c.tick(11).bpm, 120, 1e-9);
  assert.strictEqual(c.state(11).locked, true);
  c.lock(null, 11.1);
  near(c.tick(11.1).bpm, 140, 1e-9);
  // Söylenecek ızgara yokken kilit yok
  const e = new B.Clock();
  e.configure(opts());
  assert.strictEqual(e.lock(true, 1), false);
  assert.strictEqual(e.one(1), false);
});

test('MIDI saati: başlattan sonraki ilk darbe birinci vuruş', () => {
  const c = MC.create();
  const iv = 60000 / (120 * 24);
  c.message(0xfa, 0);
  c.message(0xf8, 0);
  assert.strictEqual(c.phase(), 0);
  for (let i = 1; i <= 24 * 5; i++) c.message(0xf8, i * iv + (i % 2 ? 1.5 : -1.5)); // USB titremesi
  const g = c.grid(24 * 5 * iv, 4);
  near(g.bpm, 120, 0.2);
  assert.strictEqual(g.bar, 1);
  near(g.beatAt, 2500, 2);
});

test('MIDI saati: başlat görülmediyse yer iddia edilmez; sürdür ve şarkı konumu', () => {
  const iv = 60000 / (120 * 24);
  const a = MC.create();
  for (let i = 0; i < 60; i++) a.message(0xf8, i * iv);
  assert.strictEqual(a.bpm(59 * iv), 120, 'BPM eskisi gibi');
  assert.strictEqual(a.grid(59 * iv, 4), null);
  a.message(0xfb, 60 * iv); // konum bilinmeden sürdür
  for (let i = 60; i < 100; i++) a.message(0xf8, i * iv);
  assert.strictEqual(a.grid(99 * iv, 4), null);

  const b = MC.create();
  b.message(0xf2, 0, 8, 0); // 8 onaltılık = iki vuruş ileri
  b.message(0xfb, 0);
  for (let i = 0; i <= 24; i++) b.message(0xf8, i * iv);
  assert.strictEqual(b.grid(24 * iv, 4).bar, 3);
  b.message(0xfc, 25 * iv);
  assert.strictEqual(b.grid(25 * iv, 4), null);
  for (let i = 25; i < 60; i++) b.message(0xf8, i * iv); // durmuşken gelen darbeler
  b.message(0xfb, 60 * iv);
  for (let i = 60; i < 84; i++) b.message(0xf8, i * iv);
  assert.strictEqual(b.grid(83 * iv, 4).bar, 0, 'durulan yerden: bir vuruş sonra yeni ölçü');
});

test('modülasyon: beats yoksa eskisiyle aynı, varsa tempoya bağlı kaynaklar vuruştan', () => {
  const cfg = { modulation: { bpm: 100, lfos: [{ shape: 'saw', sync: true, division: '1/4' }, { shape: 'saw', sync: false, rate: 0.7 }], random: { sync: true, division: '1/4' } } };
  const at = (t, clock) => { const m = new Modulator(); m.update(cfg, null, t, 0.016, clock); return m.values; };
  const free = at(7.3);
  const old = at(7.3, { bpm: 100, beatPhase: 0.2, barPhase: 0.3 });
  assert.strictEqual(old.lfo1, free.lfo1);
  assert.strictEqual(old.seq1, free.seq1);
  assert.strictEqual(old.random, free.random);
  const beat = (t, b) => at(t, { bpm: 128, beats: b, beatPhase: b % 1, barPhase: (b % 4) / 4 });
  near(beat(3, 5.25).lfo1, beat(99, 5.25).lfo1, 1e-6, 'aynı vuruş yeri aynı değer');
  assert.notStrictEqual(beat(3, 5.25).lfo2, beat(3.4, 5.25).lfo2); // serbest LFO zamandan
});

test('tempo motoru ortak saati izler: vuruş bir kez, bırakınca ölçü sürer', () => {
  const audio = { ready: true, getBars: () => new Float32Array(96) };
  const T = new Tempo();
  const g = { bpm: 120, beatAt: 0, bar: 0, beatsPerBar: 4, confidence: 1, count: 100 };
  let fired = 0;
  let t = 0;
  const step = (until, grid) => { for (; t < until; t += 1 / 60) { T.follow(grid, t, 0.5); if (T.update(audio, t, 1 / 60)) fired++; } };
  step(2.05, g);
  assert.strictEqual(fired, 4);
  assert.strictEqual(T.barPosition, 0);
  // Izgara 30 ms geri kayar: aynı vuruş ikinci kez ateşlenmez
  step(2.3, Object.assign({}, g, { beatAt: 0.03 }));
  assert.strictEqual(fired, 4);
  // Çıpa yeniden kurulsa da (başka beatAt, aynı yer) sayım sürer
  step(4.05, Object.assign({}, g, { beatAt: 2, count: 104 }));
  assert.strictEqual(fired, 8);
  T.unfollow();
  assert.strictEqual(T.beatCount % 4, 0);
});

test('klip destesi: canlı saat verilirse ölçü çizgisi onun', () => {
  global.window.SVTimeline = global.window.SVTimeline || require('../src/shared/timeline.js');
  const map = global.window.SVTimeline.makeTempoMap([{ t: 0, bpm: 120 }]);
  near(CD.nextGridTime(map, 5.1, 'bar'), 6, 1e-6);
  map.live = { at: 5.1, beats: 9.5, bpm: 120, beatsPerBar: 4 };
  near(CD.nextGridTime(map, 5.1, 'bar'), 5.1 + 1.25, 1e-6);
  near(CD.nextGridTime(map, 5.1, 'beat'), 5.1 + 0.25, 1e-6);
  assert.strictEqual(CD.nextGridTime(map, 5.1, 'off'), 5.1);
});

test('pencere iletisi: gidiş dönüş aynı yer, bozuk ileti atılır, bayatlayan bırakılır', () => {
  const o = B.options({ source: 'link', offsetMs: 40, linkOffsetMs: -10 });
  const g = { bpm: 127.93, beatAt: 5, count: 17, beatsPerBar: 4, source: 'link', confidence: 1, peers: 2 };
  const wallOf = (s) => 1.7e12 + s * 1000;
  const w = B.cleanWire(B.wire(g, wallOf, o));
  assert.strictEqual(w.offsetMs, 30);
  near(B.sampleWire(w, wallOf(7)).beats, B.sample(g, 7, 30).beats, 1e-3);
  assert.ok(B.sameWire(w, Object.assign({}, w, { beatAt: w.beatAt + 60000 / g.bpm, count: 18 }), wallOf(7)));
  assert.ok(!B.sameWire(w, Object.assign({}, w, { beatAt: w.beatAt + 3 }), wallOf(7)));
  for (const bad of [null, 'x', {}, { bpm: 0, beatAt: 1, count: 1 }, { bpm: 120, beatAt: NaN, count: 1 }, { bpm: 120, beatAt: 1, count: 1.5 }]) assert.strictEqual(B.cleanWire(bad), null);
  w.seenAt = 1000;
  assert.strictEqual(B.sampleWire(w, 12000), null);
});

test('OSC: vuruş saati adresleri', () => {
  const cmd = (a, v) => osc.plan([{ address: osc.prefixOf({}) + '/' + a, args: [v] }], {}).steps[0] || null;
  assert.deepStrictEqual(cmd('tempo/one', 1), { kind: 'op', op: 'beat', action: 'beatOne' });
  assert.strictEqual(cmd('tempo/one', 0), null, 'düğme bırakışı ikinci kez basmaz');
  assert.deepStrictEqual(cmd('tempo/lock', 0), { kind: 'op', op: 'beat', action: 'beatLock', value: false });
  assert.deepStrictEqual(cmd('tempo/nudge', -9999), { kind: 'op', op: 'beat', action: 'beatNudge', value: -250 });
  assert.strictEqual(cmd('tempo/nudge', 'x'), null);
});

test('eylemler her yüzeyde: kısayol, MIDI/OSC hedefi, telefon ve web izin listesi', () => {
  const RC = require('../src/main/remote-commands.js');
  const HK = require('../src/shared/hotkeys.js');
  const src = fs.readFileSync(path.join(__dirname, '../src/admin/control.js'), 'utf8');
  for (const id of ['beatTap', 'beatOne', 'beatBack', 'beatForward', 'beatDouble', 'beatHalf', 'beatLock', 'beatRelease']) {
    assert.ok(RC.actionAllowed(id), id);
    assert.ok(HK.ACTIONS.some((a) => a.id === id), id);
    assert.ok(src.includes("{ action: '" + id + "'"), id);
  }
});
