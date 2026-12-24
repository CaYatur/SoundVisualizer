/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ABLETON LINK: ağ katmanı.

   Link eşleri 224.76.78.75:20808 çok noktaya yayın grubuna "_asdp_v\x01"
   başlıklı paketler yollar. Başlıktan sonra: ileti türü (1 bayt; 1 canlı,
   2 yanıt, 3 ayrılış), TTL (1), grup kimliği (2), düğüm kimliği (8), sonra
   anahtar(4) + boy(4, BE) + değer kayıtları. 'tmln' kaydı:
   microsPerBeat(int64) + beatOrigin(int64) + timeOrigin(int64).
     bpm = 60e6 / microsPerBeat

   Burası soket katmanı; paketler shared/link-protocol.js, oturum mantığı
   shared/link-session.js içinde. 'Yalnız dinle' kipinde varlık duyurulmaz, eşlere
   yalnız saat sorulur. 'Oturuma katıl' kipinde duyurulur ama tempo ancak kullanıcı
   düğmeye basınca değiştirilir. */
const dgram = require('dgram');
const os = require('os');
const crypto = require('crypto');
const { performance } = require('perf_hooks');
const L = require('../shared/link-protocol.js');
const Session = require('../shared/link-session.js');

const GROUP = '224.76.78.75';
const PORT = 20808;
const MAGIC = Buffer.from('_asdp_v\x01', 'latin1');

function parsePacket(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < MAGIC.length + 12) return null;
  if (!buf.subarray(0, MAGIC.length).equals(MAGIC)) return null;
  let o = MAGIC.length;
  const type = buf[o];
  o += 4; // tür, ttl, grup kimliği
  const node = buf.subarray(o, o + 8).toString('hex');
  o += 8;
  if (type === 3) return { type, node, bpm: 0 };
  let bpm = 0;
  while (o + 8 <= buf.length) {
    const key = buf.subarray(o, o + 4).toString('latin1');
    const size = buf.readUInt32BE(o + 4);
    o += 8;
    if (o + size > buf.length) break;
    if (key === 'tmln' && size >= 8) {
      const mpb = Number(buf.readBigInt64BE(o));
      if (mpb > 0) bpm = Math.round((60e6 / mpb) * 100) / 100;
    }
    o += size;
  }
  return { type, node, bpm: bpm >= 20 && bpm <= 999 ? bpm : 0 };
}

const newId = () => crypto.randomBytes(8).toString('hex');

/* onState({ mode, bpm, peers, anchor, joined, alone, locked, errorMs, port }) durum
   değişince ve bağlıyken yarım saniyede bir çağrılır. anchor.beatAt duvar saati (ms).

   Her ağ kartının kendi duyuru soketi var: duyuru o karttan çıkar ve o kartın adresini
   taşır, yanıt da ona gelir. Kart takılıp çıkarılınca liste yenilenir. */
function createNode(onState, opts) {
  const o = opts || {};
  const makeSocket = o.createSocket || dgram.createSocket;
  const interfaces = o.interfaces || os.networkInterfaces;
  const now = o.now || (() => performance.now() * 1000);
  const wall = o.wall || (() => Date.now());
  const quantum = () => (o.quantum ? o.quantum() : 4);
  let session = null;
  let rx = null;
  let clock = null;
  let links = new Map(); // ağ adresi -> duyuru soketi
  let timer = null;
  let port = 'off'; // 'off' | 'opening' | 'open' | 'busy'
  let scannedAt = 0;
  let sentAt = 0;
  let key = '';
  let conf = { mode: 'listen', hold: null };

  const quiet = (s) => { try { s.close(); } catch { /* zaten kapalı */ } };
  const send = (sock, buf, to) => { try { sock.send(buf, 0, buf.length, to.port, to.address, () => {}); } catch { /* ağ yok */ } };
  const group = { address: L.GROUP, port: L.PORT };

  function flush() {
    if (!session) return;
    const list = session.out.splice(0);
    const at = clock && clock.bound;
    for (const m of list) {
      if (m.kind === 'ping') { if (at) send(clock.sock, L.encodePing(m.host, m.prev), m.to); continue; }
      if (m.kind === 'pong') { if (at) send(clock.sock, L.encodePong(m.ping, m.session, m.time), m.to); continue; }
      for (const [host, l] of links) {
        if (!l.ready || !at || (m.kind === 'reply' && l !== m.to.via && m.to.via)) continue;
        const buf = L.encodeHello(Object.assign({ clock: { host, port: clock.bound } }, m.message));
        send(l.sock, buf, m.kind === 'reply' ? m.to : group);
        if (m.kind === 'reply') break;
      }
    }
  }
  function onHello(buf, from) {
    const at = now();
    const m = session && L.parseHello(buf);
    if (!m) return;
    session.hello(m, from, at);
    flush();
    report(false);
  }
  function onClock(buf, from) {
    const at = now();
    const m = session && L.parseClock(buf);
    if (!m) return;
    session.clock(m, from, at);
    flush();
  }

  // Duyuruyu, geldiği ağın soketinden yanıtla
  function linkFor(address) {
    const exact = links.get(address);
    if (exact) return exact;
    const n = address.split('.');
    let best = null;
    let score = 0;
    for (const [host, l] of links) {
      const h = host.split('.');
      let k = 0;
      while (k < 4 && h[k] === n[k]) k++;
      if (k > score) { score = k; best = l; }
    }
    return best;
  }
  function scan() {
    const found = new Set();
    const all = interfaces();
    Object.keys(all).forEach((name) => (all[name] || []).forEach((a) => {
      if ((a.family === 'IPv4' || a.family === 4) && found.size < 16) found.add(a.address);
    }));
    for (const [host, l] of links) if (!found.has(host)) { links.delete(host); quiet(l.sock); }
    for (const host of found) {
      if (links.has(host)) continue;
      const l = { sock: makeSocket({ type: 'udp4', reuseAddr: false }), ready: false };
      links.set(host, l);
      l.sock.on('error', () => { if (links.get(host) === l) links.delete(host); quiet(l.sock); });
      l.sock.on('message', (buf, r) => onHello(buf, r ? { address: r.address, port: r.port, via: l } : null));
      try {
        l.sock.bind(0, host, () => {
          try { l.sock.setMulticastInterface(host); l.sock.setMulticastLoopback(true); l.ready = true; } catch { /* kart gitti */ }
        });
      } catch { links.delete(host); }
      try { if (rx && port === 'open') rx.addMembership(L.GROUP, host); } catch { /* bu kartta çok noktaya yayın yok */ }
    }
  }
  function open() {
    if (port !== 'busy') port = 'opening'; // yeniden denerken uyarı yanıp sönmesin
    const s = rx = makeSocket({ type: 'udp4', reuseAddr: true });
    s.on('error', () => { if (rx !== s) return; port = 'busy'; rx = null; quiet(s); report(true); });
    s.on('message', (buf, r) => onHello(buf, r ? { address: r.address, port: r.port, via: linkFor(r.address) } : null));
    try {
      s.bind(L.PORT, () => {
        if (rx !== s) return;
        port = 'open';
        try { s.addMembership(L.GROUP); } catch { /* ağ yok */ }
        for (const host of links.keys()) try { s.addMembership(L.GROUP, host); } catch { /* zaten üye */ }
        report(true);
      });
    } catch { port = 'busy'; rx = null; }
  }
  function openClock() {
    const c = clock = { sock: makeSocket({ type: 'udp4' }), bound: 0 };
    c.sock.on('error', () => { if (clock === c) clock = null; quiet(c.sock); });
    c.sock.on('message', (buf, r) => r && onClock(buf, { address: r.address, port: r.port }));
    try { c.sock.bind(0, () => { c.bound = c.sock.address().port; }); } catch { clock = null; }
  }

  function state() {
    if (!session) return { mode: conf.mode, bpm: 0, peers: 0, anchor: null, joined: false, alone: false, locked: false, errorMs: 0, port };
    const at = now();
    const s = session.state();
    const a = session.anchor(at, quantum());
    return {
      mode: conf.mode, bpm: Math.round(s.bpm * 100) / 100, peers: s.peers, joined: s.joined, alone: s.alone, locked: s.locked,
      errorMs: s.error / 1000, port,
      anchor: a ? Object.assign(a, { beatAt: wall() + (a.beatAt - at) / 1000 }) : null,
    };
  }
  /* `again`: değişmese de yinele. Tempo modulation.bpm'de duruyor ve sahne geri
     çağrılınca üzerine yazılıyor; çıpanın da süresi dolmasın. */
  function report(again) {
    const s = state();
    const k = [s.mode, s.bpm, s.peers, s.joined, s.alone, s.locked, s.port].join();
    if (k === key && !(again && (s.peers || s.alone))) return;
    key = k;
    sentAt = now();
    try { onState(s); } catch { /* panel kapalı */ }
  }
  function beat() {
    const at = now();
    if (at - scannedAt > 5e6) {
      scannedAt = at;
      scan();
      if (!rx) open(); // kapı doluysa boşalınca kendiliğinden bağlanır
      if (!clock) openClock();
    }
    session.tick(at, quantum());
    flush();
    report(at - sentAt > 5e5);
  }

  return {
    start() {
      if (session) return;
      session = Session.create({ node: newId(), newId });
      session.setMode(conf.mode, now());
      session.setHold(conf.hold);
      openClock();
      scan();
      scannedAt = now();
      open();
      timer = setInterval(beat, 50);
      if (timer.unref) timer.unref();
    },
    stop() {
      if (!session) return;
      clearInterval(timer);
      session.stop();
      flush(); // ayrılış iletisi
      session = null;
      const socks = Array.from(links.values()).map((l) => l.sock).concat(rx || [], clock ? clock.sock : []);
      links = new Map();
      rx = clock = timer = null;
      port = 'off';
      key = '';
      // Ayrılış iletisi kuyruktan çıksın
      setTimeout(() => socks.forEach(quiet), 40);
    },
    configure(c) {
      conf = { mode: c.mode === 'join' ? 'join' : 'listen', hold: c.hold || null };
      if (!session) return;
      session.setMode(conf.mode, now());
      session.setHold(conf.hold);
      flush();
      report(false);
    },
    setTempo(bpm) {
      const ok = !!session && session.setTempo(Number(bpm), now());
      if (ok) { flush(); report(true); }
      return ok;
    },
    // Duvar saati (ms) -> oturum mantığının yerel saati (µs)
    localTime: (ms) => now() + (ms - wall()) * 1000,
    running: () => !!session,
    state,
  };
}

// Yalnız tempo ve eş sayısı isteyen eski arayüz
function createListener(onTempo, opts) {
  const o = opts || {};
  let last = { bpm: 0, peers: 0 };
  const node = createNode((s) => {
    const had = last.peers;
    last = { bpm: s.bpm, peers: s.peers };
    if (had || last.peers) onTempo(last);
  }, o);
  return { start: () => node.start(), stop() { node.stop(); last = { bpm: 0, peers: 0 }; }, running: () => node.running(), state: () => Object.assign({}, last) };
}

module.exports = { parsePacket, createNode, createListener, GROUP, PORT, MAGIC };
