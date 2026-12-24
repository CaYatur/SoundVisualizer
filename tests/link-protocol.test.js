/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Ableton Link paketleri ve oturum mantığı.
   Bağımsız uygulama; ağ yakalamaları ve herkese açık kavram belgelerinden yazıldı.
   Paket örnekleri docs/link-protocol-notes.md içindeki yakalamalardan. */
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/shared/link-protocol.js');
const S = require('../src/shared/link-session.js');

const id = (n) => Buffer.from(n, 'latin1').toString('hex');
const tl = (bpm, beat0, time0) => ({ mpb: Math.round(60e6 / bpm), beat0: beat0 || 0, time0: time0 || 0 });

/* Sanal ağ: her düğümün saati ayrı başlar. Gecikme µs; iletiler sırayla dağıtılır. */
function lan(delay) {
  let t = 0;
  let queue = [];
  const nodes = [];
  let seq = 0;
  const add = (name, o) => {
    const n = Object.assign({ name, skew: 0, quantum: 4, port: 1000 + nodes.length, on: true, sent: [] }, o);
    let k = 0;
    n.now = () => t + n.skew;
    n.s = S.create({ node: n.id || id((name + '-------').slice(0, 8)), newId: () => id((name + ++k + '------').slice(0, 8)) });
    if (n.mode) n.s.setMode(n.mode, n.now());
    nodes.push(n);
    return n;
  };
  const post = (to, fn) => queue.push({ at: t + delay() , seq: seq++, to, fn });
  const flush = (n) => {
    for (const m of n.s.out.splice(0)) {
      n.sent.push(m.kind);
      const from = { address: n.name, port: n.port };
      const peer = (a) => nodes.find((x) => x.on && x.name === a.address && x.port === a.port);
      if (m.kind === 'ping' || m.kind === 'pong') {
        const buf = m.kind === 'ping' ? L.encodePing(m.host, m.prev) : L.encodePong(m.ping, m.session, m.time);
        const to = nodes.find((x) => x.port === m.to.port);
        if (to && to.on) post(to, () => to.s.clock(L.parseClock(buf), from, to.now()));
        continue;
      }
      const buf = L.encodeHello(Object.assign({ clock: { host: '127.0.0.1', port: n.port } }, m.message));
      const deliver = (x) => post(x, () => { x.s.hello(L.parseHello(buf), from, x.now()); });
      if (m.kind === 'reply') { const x = peer(m.to); if (x) deliver(x); } else nodes.forEach((x) => { if (x !== n && x.on) deliver(x); });
    }
  };
  // Saat yanıtı adresi 127.0.0.1 taşır; sanal ağda ad ile eşle
  const run = (ms) => {
    const end = t + ms * 1000;
    let tickAt = t;
    while (t < end) {
      queue.sort((a, b) => a.at - b.at || a.seq - b.seq);
      const next = Math.min(tickAt, queue.length ? queue[0].at : Infinity, end);
      t = next;
      if (t >= end) break;
      if (queue.length && queue[0].at <= t) { const q = queue.shift(); if (q.to.on) { q.fn(); flush(q.to); } continue; }
      nodes.forEach((n) => { if (n.on) { n.s.tick(n.now(), n.quantum); flush(n); } });
      tickAt = t + 50e3;
    }
  };
  // Aynı gerçek anda iki düğümün ölçü içindeki yeri
  const bar = (n) => { const a = n.s.anchor(n.now(), n.quantum); return a && a.bar + ((n.now() - a.beatAt) * a.bpm) / 60e6; };
  return { add, run, bar, now: () => t, nodes };
}
let rnd = 7;
const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
const steady = () => 200;
const jitter = () => 200 + rand() * 1500 + (rand() < 0.1 ? 15000 : 0);
const near = (a, b, n, eps) => { const d = ((((a - b + n / 2) % n) + n) % n) - n / 2; return Math.abs(d) < eps; };
// Tempoyu elinde tutan eş (öbür programların yerine)
const founder = (net, name, bpm, o) => {
  const n = net.add(name, Object.assign({ mode: 'join' }, o));
  n.s.setHold({ bpm, beatAt: n.now(), beat: 0 });
  return n;
};
/* sanal ağda adres hep 127.0.0.1 */
const fix = (net) => { net.nodes.forEach((n) => { n.name = '127.0.0.1'; }); return net; };

test('yakalamadaki paket: alanlar okunuyor, yeniden kodlanınca aynı baytlar', () => {
  // c3.pcapng kare 613: "n%/F&c1u" düğümü "A[x^BysJ" oturumunda, 121 BPM
  const m = {
    type: 1, node: id('n%/F&c1u'), session: id('A[x^BysJ'),
    timeline: { mpb: 495868, beat0: 1126, time0: -857 }, clock: { host: '127.0.0.1', port: 55027 },
  };
  const buf = L.encodeHello(m);
  assert.strictEqual(buf.length, 20 + 32 + 16 + 25 + 14);
  assert.strictEqual(buf.toString('latin1', 0, 8), '_asdp_v\x01');
  const p = L.parseHello(buf);
  assert.deepStrictEqual({ type: p.type, node: p.node, session: p.session, timeline: p.timeline, clock: p.clock }, m);
  assert.strictEqual(p.ttl, 5);
  const bye = L.encodeHello({ type: 3, node: m.node });
  assert.strictEqual(bye.length, 20);
  assert.strictEqual(L.parseHello(bye).ttl, 0);
});

test('saat sorusu ve yanıtı: soru kayıtları geri taşınıyor', () => {
  const ping = L.parseClock(L.encodePing(658101344587, 12036351));
  assert.strictEqual(ping.host, 658101344587);
  assert.strictEqual(ping.prev, 12036351);
  const pong = L.parseClock(L.encodePong(ping, id('A[x^BysJ'), 12036548));
  assert.deepStrictEqual([pong.type, pong.session, pong.time, pong.host, pong.prev], [2, id('A[x^BysJ'), 12036548, 658101344587, 12036351]);
});

test('bozuk, kesik ve rastgele paketler hata fırlatmıyor', () => {
  const good = [
    L.encodeHello({ type: 1, node: id('abcdefgh'), session: id('abcdefgh'), timeline: tl(120), clock: { host: '10.0.0.1', port: 5 } }),
    L.encodePing(1, 2), L.encodePong(L.parseClock(L.encodePing(1)), id('abcdefgh'), 3),
  ];
  const s = S.create({ node: id('zzzzzzzz'), newId: () => id('yyyyyyyy') });
  s.setMode('join', 0);
  const feed = (b) => { s.hello(L.parseHello(b), { address: '10.0.0.1', port: 5 }, 1); s.clock(L.parseClock(b), { address: '10.0.0.1', port: 5 }, 1); };
  for (const g of good) {
    for (let n = 0; n <= g.length; n++) feed(g.subarray(0, n));
    for (let k = 0; k < 4000; k++) { const b = Buffer.from(g); for (let j = 0; j < 3; j++) b[(rand() * b.length) | 0] = (rand() * 256) | 0; feed(b); }
  }
  [null, undefined, 'metin', Buffer.alloc(0)].forEach((x) => { assert.strictEqual(L.parseHello(x), null); assert.strictEqual(L.parseClock(x), null); });
  // Boyu paketin dışına taşan kayıt
  const long = Buffer.from(good[0]);
  long.writeUInt32BE(0xfffffff0, 24);
  assert.strictEqual(L.parseHello(long), null);
});

test('yalnız dinle: tempo ve vuruşun yeri bulunuyor, ağda görünülmüyor', () => {
  const net = lan(jitter);
  const a = founder(net, 'A', 121, { skew: 5e9 });
  const sv = net.add('SV', { mode: 'listen', skew: -3e8 });
  fix(net);
  net.run(4000);
  assert.strictEqual(sv.s.state().peers, 1);
  assert.strictEqual(Math.round(sv.s.state().bpm * 10) / 10, 121);
  assert.ok(near(net.bar(a), net.bar(sv), 4, 0.004), net.bar(a) + ' ' + net.bar(sv)); // 2 ms
  assert.strictEqual(a.s.state().peers, 0, 'öbür eş bizi görmüyor');
  assert.deepStrictEqual([...new Set(sv.sent)], ['ping'], 'yalnız saat sorusu gitti');
  assert.strictEqual(sv.s.setTempo(99, sv.now()), false);
});

test('oturuma katıl: eş görünüyor, iki tarafın ölçüsü aynı; ölçü uzunluğu farklı olabilir', () => {
  const net = lan(jitter);
  const a = founder(net, 'A', 128, { skew: 1e9 });
  const sv = net.add('SV', { mode: 'join', quantum: 3 });
  fix(net);
  net.run(4000);
  assert.strictEqual(a.s.state().peers, 1);
  assert.strictEqual(sv.s.state().joined, true);
  const raw = a.s.anchor(a.now(), 12); // 12'lik ölçü: 3'e ve 4'e bölünür
  const beat = raw.bar + ((a.now() - raw.beatAt) * raw.bpm) / 60e6;
  assert.ok(near(beat, net.bar(sv), 3, 0.004));
});

test('oturum temposu yalnız setTempo ile değişiyor, vuruşun yeri sıçramıyor', () => {
  const net = lan(steady);
  const a = founder(net, 'A', 120, { skew: 7e8 });
  const sv = net.add('SV', { mode: 'join' });
  fix(net);
  net.run(3000);
  sv.s.setHold({ bpm: 170, beatAt: sv.now(), beat: 0 }); // eş varken tutma isteği etkisiz
  net.run(2000);
  assert.strictEqual(Math.round(a.s.state().bpm), 120);
  const before = net.bar(a);
  assert.strictEqual(sv.s.setTempo(100, sv.now()), true);
  net.run(50);
  assert.strictEqual(Math.round(a.s.state().bpm), 100);
  assert.ok(near(net.bar(a), before + (0.05 * 100) / 60, 4, 0.01));
  [19, 1000, NaN].forEach((v) => assert.strictEqual(sv.s.setTempo(v, sv.now()), false));
});

test('çizelge yalnız başlangıç vuruşu büyükse geçerli', () => {
  const s = S.create({ node: id('zzzzzzzz'), newId: () => '' });
  const say = (t) => s.hello({ type: 1, ttl: 5, node: id('aaaaaaaa'), session: id('aaaaaaaa'), timeline: t, clock: null }, null, 0);
  say(tl(120, 1293, -619));
  say(tl(100, 11323038, 5660254));
  assert.strictEqual(Math.round(s.tempo()), 100);
  say(tl(90, 5642419, 7651883)); // daha geç ama başlangıcı küçük
  say(tl(70, 11104511, 11649058));
  assert.strictEqual(Math.round(s.tempo()), 100);
});

test('birleşme: 500 ms\'den yaşlı oturum kazanır, yaş yakınsa küçük kimlik', () => {
  const at = (sid, ms) => ({ id: sid, offset: ms * 1000 });
  assert.strictEqual(S.wins(at('ff', 510), at('01', 0)), true);
  assert.strictEqual(S.wins(at('ff', 490), at('01', 0)), false);
  assert.strictEqual(S.wins(at('01', -490), at('ff', 0)), true);
  assert.strictEqual(S.wins(at('01', -510), at('ff', 0)), false);
  // Ayrı kurulmuş iki oturum karşılaşınca ikisi de aynı kararı verir
  const net = lan(jitter);
  const a = founder(net, 'A', 100, { skew: 4e9 });
  const b = founder(net, 'B', 150, { on: false });
  const sv = net.add('SV', { mode: 'join' });
  fix(net);
  net.run(4000);
  b.on = true;
  a.on = false; // birbirlerini görmeden
  net.run(9000);
  a.on = true;
  net.run(9000);
  const got = net.nodes.map((n) => n.s.state().session);
  assert.strictEqual(new Set(got).size, 1, got.join());
  assert.ok(near(net.bar(a), net.bar(sv), 4, 0.01) && near(net.bar(b), net.bar(sv), 4, 0.01));
});

test('ayrılan ve habersiz kaybolan eş düşüyor; yalnız kalınca susuluyor', () => {
  const net = lan(steady);
  const a = founder(net, 'A', 120, {});
  const sv = net.add('SV', { mode: 'join' });
  fix(net);
  net.run(3000);
  a.on = false; // elektrik gitti
  net.run(4500);
  assert.strictEqual(sv.s.state().peers, 1);
  net.run(1500);
  assert.strictEqual(sv.s.state().peers, 0);
  assert.strictEqual(sv.s.anchor(sv.now(), 4), null);
  sv.sent.length = 0;
  net.run(2000);
  assert.deepStrictEqual(sv.sent, [], 'boş oturum yayımlanmıyor');
});

test('boş oturumu tut: müziği izler, gelen eş bizim ölçümüze oturur, sonra tempo bizden değişmez', () => {
  const net = lan(jitter);
  const sv = net.add('SV', { mode: 'join' });
  sv.s.setHold({ bpm: 126, beatAt: sv.now(), beat: 0 });
  const b = net.add('B', { mode: 'join', skew: 9e8, on: false });
  fix(net);
  net.run(3000);
  assert.strictEqual(sv.s.state().alone, true);
  sv.s.setHold({ bpm: 128, beatAt: sv.now(), beat: 40.25 });
  net.run(500);
  assert.ok(near(net.bar(sv), 40.25 + (0.5 * 128) / 60, 4, 0.05));
  b.on = true;
  net.run(3000);
  assert.strictEqual(Math.round(b.s.state().bpm), 128);
  assert.ok(near(net.bar(b), net.bar(sv), 4, 0.006));
  sv.s.setHold({ bpm: 90, beatAt: sv.now(), beat: 0 });
  net.run(1000);
  assert.strictEqual(Math.round(b.s.state().bpm), 128);
});

test('tutulan oturumda ses saati baştan başlarsa izleyen yine uyuyor', () => {
  const net = lan(jitter);
  const a = founder(net, 'A', 126, {});
  a.s.setHold({ bpm: 126, beatAt: a.now(), beat: 900 });
  const sv = net.add('SV', { mode: 'listen', skew: 4e8 });
  fix(net);
  net.run(4000);
  a.s.setHold({ bpm: 98, beatAt: a.now(), beat: 1.5 }); // vuruş sayısı küçüldü
  const t = net.now();
  net.run(3000);
  const want = 1.5 + ((net.now() - t) * 98) / 60e6;
  assert.strictEqual(Math.round(sv.s.state().bpm), 98);
  assert.ok(near(net.bar(a), want, 4, 0.05), net.bar(a) + ' / ' + want);
  assert.ok(near(net.bar(sv), want, 4, 0.05), net.bar(sv) + ' / ' + want);
});

test('katılırken dinlemeye geçince ötekiler hemen görür, vuruş sürer', () => {
  const net = lan(steady);
  const a = founder(net, 'A', 120, { skew: 6e8 });
  const sv = net.add('SV', { mode: 'join' });
  fix(net);
  net.run(3000);
  assert.strictEqual(a.s.state().peers, 1);
  sv.s.setMode('listen', sv.now());
  net.run(100);
  assert.strictEqual(a.s.state().peers, 0);
  assert.ok(near(net.bar(a), net.bar(sv), 4, 0.004));
  assert.strictEqual(sv.s.state().joined, false);
});

test('saat sorusu yanıtsız kalırsa tempo yine gelir, vuruş yeri uydurulmaz', () => {
  const s = S.create({ node: id('zzzzzzzz'), newId: () => '' });
  for (let t = 0; t < 6e6; t += 50e3) {
    if (t % 250e3 === 0) s.hello({ type: 1, ttl: 5, node: id('aaaaaaaa'), session: id('aaaaaaaa'), timeline: tl(140), clock: { host: '10.0.0.9', port: 9 } }, null, t);
    s.tick(t, 4);
  }
  assert.strictEqual(Math.round(s.tempo()), 140);
  assert.strictEqual(s.anchor(6e6, 4), null);
  assert.ok(s.out.filter((m) => m.kind === 'ping').length < 30, 'yanıtsız adrese soru yağdırılmıyor');
});
