/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* DJ ağı. Paketler docs/dj-network-notes.md'deki tabloya göre kuruldu; gerçek aygıt kaydı yok. */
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
