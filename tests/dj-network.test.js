/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* DJ ağı. Paketler docs/dj-network-notes.md'deki tabloya göre kuruldu; WIFI zamanlaması gerçek kayıttan. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const dgram = require('node:dgram');
const D = require('../src/shared/dj-network.js');
const { createListener } = require('../src/main/dj-tempo.js');
const { fixture, packet } = require('./helpers/dj-packets.js');

test('vuruş paketi: elle yazılmış baytlardan aygıt, tempo ve ölçü yeri', () => {
  // 128.00 BPM, hız +%5 (0x0010cccd), oynatıcı 2, üçüncü vuruş
  const hex = '5173707431576d4a4f4c28' + Buffer.from('DECK').toString('hex').padEnd(40, '0') + '01' + '00' + '02' + '003c'
    + '000001d5000003aa000001d5000007530000092800000ea6' + 'ff'.repeat(24) + '0010cccd' + '0000' + '3200' + '03' + '0000' + '02';
  const b = Buffer.from(hex, 'hex');
  assert.strictEqual(b.length, D.SIZE);
  const p = D.parseBeat(b);
  assert.deepStrictEqual([p.device, p.name, p.beat], [2, 'DECK', 3]);
  assert.ok(Math.abs(p.bpm - 134.4) < 0.001, String(p.bpm));
  assert.deepStrictEqual(D.parseBeat(new Uint8Array(b)), p);
  assert.deepStrictEqual(D.parseBeat(packet({ device: 2, name: 'DECK', bpm: 128, speed: 1.05, beat: 3 })), p, 'test üreticisi aynı paketi kuruyor');
});

test('vuruş paketi: bozuk, kısa ve başka türden paketler yok sayılır', () => {
  const good = packet({ device: 1, bpm: 120, beat: 1 });
  assert.ok(D.parseBeat(good));
  const broken = (at, v) => { const b = Buffer.from(good); b[at] = v; return D.parseBeat(b); };
  assert.strictEqual(D.parseBeat(good.subarray(0, 95)), null);
  assert.strictEqual(D.parseBeat(null), null);
  assert.strictEqual(broken(0, 0), null, 'başlık');
  assert.strictEqual(broken(0x0a, 0x0b), null, 'tür');
  assert.strictEqual(broken(0x23, 0x10), null, 'boy');
  assert.strictEqual(broken(0x5c, 0), null, 'vuruş 0');
  assert.strictEqual(broken(0x5c, 5), null, 'vuruş 5');
  assert.strictEqual(broken(0x21, 0), null, 'aygıt 0');
  assert.strictEqual(D.parseBeat(packet({ device: 1, bpm: 655.35, beat: 1 })), null, 'temposu bilinmeyen');
  assert.strictEqual(D.parseBeat(packet({ device: 1, bpm: 120, speed: 0, beat: 1 })), null, 'durmuş plak');
});

// Bir oynatıcının vuruşları: [an (sn), paket]
function deck(device, bpm, from, to, o) {
  const opt = Object.assign({ first: 1, jitter: 0 }, o);
  const out = [];
  for (let i = 0; from + (i * 60) / bpm < to; i++) {
    const j = opt.jitter ? opt.jitter * Math.abs(Math.sin(i * 12.9898)) : 0;
    out.push([from + (i * 60) / bpm + j, D.parseBeat(packet({ device, bpm, beat: ((opt.first - 1 + i) % 4) + 1 }))]);
  }
  return out;
}
const play = (t, want, ...lists) => lists.flat().sort((a, b) => a[0] - b[0]).forEach(([at, p]) => t.hear(p, at, want));

test('tek oynatıcı: vuruş ve ölçü yeri izlenir, ağ oynaması yumuşar, durunca biter', () => {
  const t = new D.Tracker();
  play(t, 'auto', deck(3, 126, 10, 30, { first: 2, jitter: 0.012 }));
  const s = t.state(30, 'auto');
  assert.strictEqual(s.device, 3);
  assert.strictEqual(s.sure, true);
  const beats = (s.grid.beatAt - 10) / (60 / 126);
  assert.ok(Math.abs(beats - Math.round(beats)) * (60 / 126) < 0.012, 'gecikme oynaması ızgarayı taşımadı');
  assert.strictEqual(s.grid.bar, (1 + Math.round(beats)) % 4);
  const end = t.state(33, 'auto');
  assert.deepStrictEqual([end.device, end.bpm, end.grid], [0, 0, null]);
  assert.strictEqual(end.devices[0].playing, false);
});

/* Gerçek bir mikserin 120 BPM'lik paketleri, kablosuz ağda kaydedilmiş: bir öncekinden bu yana
   geçen ms ve ölçüdeki vuruş. Halka açık bir kayıttan yalnız bu sayılar alındı (docs/dj-network-notes.md). */
const WIFI = `0:2 614:3 322:4 599:1 614:2 307:3 615:4 308:1 613:2 615:3 326:4 598:1 614:2 308:3 611:4 308:1 614:2 615:3
  922:1 616:2 306:3 615:4 309:1 614:2 613:3 306:4 615:1 616:2 304:3 617:4 305:1 619:2 609:3 308:4 616:1 613:2 307:3
  613:4 308:1 617:2 611:3 311:4 614:1 613:2 309:3 614:4 305:1 615:2 612:3 308:4 617:1 612:2 228:3 694:4 617:1 305:2
  617:3 919:1 614:2 309:3 615:4 612:1 308:2 617:3 306:4 615:1 615:2 308:3 611:4 614:1 312:2 616:3 303:4 613:1 615:2
  314:3 607:4 324:1 1213:3 921:1 924:3 613:4 613:1 308:2 616:3 305:4 617:1 611:2 308:3 614:4 614:1 311:2 614:3 920:1
  613:2 307:3 614:4 614:1 307:2 617:3 612:4 307:1`.split(/\s+/).map((x) => x.split(':').map(Number));

test('gerçek zamanlama: geciken ve kaybolan paketlerde ızgara sıçramaz', () => {
  const t = new D.Tracker();
  let at = 100;
  let ref = null;
  let worst = 0;
  WIFI.forEach(([gap, beat], i) => {
    at += gap / 1000;
    t.hear(D.parseBeat(packet({ device: D.MIXER, bpm: 120, beat })), at, 'auto');
    const g = t.state(at, 'auto').grid;
    assert.ok(g && g.beatAt <= at + 1e-9, 'vuruş paketten sonra olamaz');
    if (i >= 8) {
      const beats = (g.beatAt - ref.beatAt) / 0.5;
      worst = Math.max(worst, Math.abs(beats - Math.round(beats)) * 500);
      assert.strictEqual(g.bar, (ref.bar + Math.round(beats)) % 4, 'ölçü sayımı, paket ' + i);
    }
    ref = g;
  });
  assert.ok(worst < 30, 'bir vuruşta en çok ' + worst.toFixed(1) + ' ms oynadı');
});

test('gerçekten geriye alınan parça birkaç vuruşta izlenir, ileri atlayan hemen', () => {
  const t = new D.Tracker();
  play(t, 'auto', deck(1, 120, 0, 10), deck(1, 120, 10.2, 14));
  const back = t.state(14, 'auto').grid.beatAt;
  assert.ok(Math.abs((((back - 10.2) * 2) % 1 + 1.5) % 1 - 0.5) < 0.01, 'geç ' + back);
  play(t, 'auto', [deck(1, 120, 14.05, 14.1, { first: 1 })[0]]);
  assert.ok(Math.abs(t.state(14.06, 'auto').grid.beatAt - 14.05) < 0.001);
});

test('Otomatik: mikserle aynı vuran oynatıcı seçilir, geçişte öbürüne geçer', () => {
  const t = new D.Tracker();
  // 1. oynatıcı ana; 2. başka tempoda sırada. 20. saniyede mikser 2'ye geçer.
  const a = deck(1, 120, 0, 22);
  const b = deck(2, 128, 5.1, 40, { first: 3 });
  const mix = deck(D.MIXER, 120, 0.004, 20).concat(deck(D.MIXER, 128, b.find(([at]) => at > 20)[0] + 0.004, 40));
  const all = a.concat(b, mix).sort((x, y) => x[0] - y[0]);
  let t1 = 0;
  for (const [at, p] of all) {
    t.hear(p, at, 'auto');
    if (at > 1 && at < 20) assert.strictEqual(t.current, 1, 'an ' + at);
    if (!t1 && t.current === 2) t1 = at;
    assert.notStrictEqual(at > 1 ? t.current : 1, D.MIXER, 'oynatıcı varken mikser seçilmez, an ' + at);
  }
  assert.ok(t1 >= 20 && t1 < 22.5, 'geçiş ' + t1);
  const s = t.state(40, 'auto');
  assert.deepStrictEqual([s.device, s.sure, s.grid.barKnown], [2, true, true]);
});

test('Otomatik: mikser yoksa seçim kesin sayılmaz, elle seçim uyulur', () => {
  const t = new D.Tracker();
  play(t, 'auto', deck(1, 120, 0, 10), deck(4, 120, 3.2, 10));
  assert.deepStrictEqual([t.state(10, 'auto').device, t.state(10, 'auto').sure], [1, false]);
  const s = t.state(10, 4);
  assert.deepStrictEqual([s.device, s.sure], [4, true]);
  assert.strictEqual(t.state(10, 2).device, 0, 'seçilen oynatıcı çalmıyor');
});

test('Otomatik: uyum sınırında salınan ikinci oynatıcı durumu titretmez', () => {
  const t = new D.Tracker();
  const b = deck(2, 120, 0.04, 20).map(([at, p], i) => [at + (i % 2 ? 0.04 : 0), p]);
  const all = deck(1, 120, 0, 30).concat(deck(D.MIXER, 120, 0, 30), b).sort((x, y) => x[0] - y[0]);
  let flips = 0;
  let last = null;
  for (const [at, p] of all) {
    t.hear(p, at, 'auto');
    if (at < 2) continue;
    if (last !== null && t.sure !== last) flips++;
    last = t.sure;
    assert.strictEqual(t.current, 1);
  }
  assert.deepStrictEqual([flips, last], [1, true], 'yalnız ikincisi durduktan sonra kesinleşir');
});

test('yalnız mikser: tempo gelir, ölçü oynatıcının bıraktığı yerden sürer', () => {
  const t = new D.Tracker();
  play(t, 'auto', deck(1, 120, 0, 4.1, { first: 3 }), deck(D.MIXER, 120, 4.5, 20, { first: 1 }));
  const s = t.state(20, 'auto');
  assert.deepStrictEqual([s.device, s.grid.barKnown], [D.MIXER, false]);
  // Oynatıcı 0. saniyede üçüncü vuruştaydı
  assert.strictEqual(s.grid.bar, (2 + Math.round(s.grid.beatAt / 0.5)) % 4);
});

test('yabancı paket yağmuru aygıt listesini büyütmez', () => {
  const t = new D.Tracker();
  for (let i = 1; i <= 255; i++) t.hear(D.parseBeat(packet({ device: i, bpm: 120, beat: 1 })), 1 + i / 1000, 'auto');
  assert.ok(t.devices.size <= 16);
});

test('kayıt oynatma: gerçek UDP soketinden geçer, dinleyici hiçbir şey yollamaz', async () => {
  const frames = fixture();
  const sent = [];
  const states = [];
  let sock = null;
  const node = createListener((s) => states.push(s), {
    port: 0,
    createSocket: (o) => {
      sock = dgram.createSocket(o);
      const send = sock.send.bind(sock);
      sock.send = (...a) => { sent.push(a); return send(...a); };
      return sock;
    },
  });
  node.start();
  const tx = dgram.createSocket('udp4');
  try {
    await new Promise((r) => (function wait() { if (node.state().port === 'open') r(); else setTimeout(wait, 5); })());
    const port = sock.address().port;
    assert.notStrictEqual(port, D.PORT, 'test asıl kapıyı kullanmasın');
    const t0 = Date.now();
    for (const f of frames) {
      const d = f.ms - (Date.now() - t0);
      if (d > 0) await new Promise((r) => setTimeout(r, d));
      tx.send(f.data, port, '127.0.0.1');
    }
    await new Promise((r) => setTimeout(r, 60));
    const s = node.state();
    assert.strictEqual(s.device, 2);
    assert.strictEqual(s.bpm, 180);
    assert.deepStrictEqual(s.devices.map((d) => [d.device, d.name, d.mixer]), [[2, 'PLAYER', false], [33, 'MIXER', true]]);
    assert.strictEqual(s.anchor.bar, frames.filter((f) => f.device === 2).pop().beat - 1);
    assert.ok(Math.abs(Date.now() - s.anchor.beatAt) < 400);
    assert.ok(states.length >= 3);
    assert.strictEqual(sent.length, 0);
  } finally { tx.close(); node.stop(); }
  assert.strictEqual(node.state().port, 'off');
});

test('panel: seçilen oynatıcı durunca saat hemen bırakılır, not değişince kart yeniden kurulmaz', () => {
  const calls = [];
  const els = { tempoSyncState: {}, djHint: {} };
  const window = {
    SVBeatPanel: { external: (s, g) => calls.push(['ext', s, g.bar]), lost: (s) => calls.push(['lost', s]) },
    SVPanel: { cfg: () => ({ tempoSync: { source: 'dj', djPlayer: '1' } }), rerender: () => calls.push(['rerender']) },
  };
  const src = fs.readFileSync(path.join(__dirname, '../src/admin/dj-panel.js'), 'utf8');
  new Function('window', 'document', 'setInterval', src)(window, { getElementById: (id) => els[id] || null, activeElement: null }, () => 0);
  const devices = [{ device: 1, name: 'A' }, { device: 33, name: 'M', mixer: true }];
  const on = { port: 'open', bpm: 120, peers: 2, device: 1, sure: true, devices, anchor: { bpm: 120, beatAt: Date.now(), bar: 2, beatsPerBar: 4, barKnown: true } };
  window.SVDjPanel.update(on);
  window.SVDjPanel.update(Object.assign({}, on, { sure: false }));
  // Mikser yayına devam ediyor, seçilen oynatıcı durdu
  window.SVDjPanel.update({ port: 'open', bpm: 0, peers: 1, device: 0, sure: true, devices, anchor: null });
  window.SVDjPanel.update({ port: 'open', bpm: 0, peers: 1, device: 0, sure: true, devices, anchor: null });
  assert.deepStrictEqual(calls, [['ext', 'dj', 2], ['ext', 'dj', 2], ['lost', 'dj']]);
  assert.strictEqual(els.tempoSyncState.textContent, 'Çalan oynatıcı yok');
});

test('kapı doluysa durum söyler; kaynakta gönderme çağrısı yok', () => {
  const { EventEmitter } = require('node:events');
  const states = [];
  const node = createListener((s) => states.push(s.port), {
    createSocket: () => Object.assign(new EventEmitter(), { bind() { this.emit('error', new Error('EADDRINUSE')); }, close() {} }),
  });
  node.start();
  node.stop();
  assert.ok(states.includes('busy'));
  const src = fs.readFileSync(path.join(__dirname, '../src/main/dj-tempo.js'), 'utf8');
  assert.doesNotMatch(src, /\.send\(|setBroadcast|addMembership/);
});
