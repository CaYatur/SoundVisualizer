/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ABLETON LINK PAKETLERİ: ayrıştırma ve kodlama.

   Bağımsız uygulama; ağ yakalamaları ve herkese açık kavram belgelerinden yazıldı.
   Her alanın hangi yakalamada görüldüğü docs/link-protocol-notes.md içinde.

   Saf mantık, soket yok. Bozuk ya da tanınmayan paket null döner, hata fırlatmaz.
   Zamanlar mikrosaniye. 2^53 µs 285 yıl eder; Number yeterli. */
const GROUP = '224.76.78.75';
const PORT = 20808;
const HELLO = Buffer.from('_asdp_v\x01', 'latin1'); // varlık iletileri
const CLOCK = Buffer.from('_link_v\x01', 'latin1'); // saat ölçümü
const ALIVE = 1;
const REPLY = 2;
const BYE = 3;
const PING = 1;
const PONG = 2;
const TTL = 5; // sn; varlık iletisinin geçerlilik süresi
const MIN_BPM = 20;
const MAX_BPM = 999;

const startsWith = (buf, head) => buf.length >= head.length && buf.compare(head, 0, head.length, 0, head.length) === 0;
const int = (buf, o) => Number(buf.readBigInt64BE(o));

// anahtar(4) + boy(4, BE) + değer kayıtları; boyu taşan kayıt paketi geçersiz kılar
function records(buf, from) {
  const out = new Map();
  let o = from;
  while (o + 8 <= buf.length) {
    const key = buf.toString('latin1', o, o + 4);
    const size = buf.readUInt32BE(o + 4);
    o += 8;
    if (size > buf.length - o) return null;
    out.set(key, buf.subarray(o, o + size));
    o += size;
  }
  return o === buf.length ? out : null;
}
function record(key, value) {
  const head = Buffer.alloc(8);
  head.write(key, 0, 4, 'latin1');
  head.writeUInt32BE(value.length, 4);
  return Buffer.concat([head, value]);
}
function ints(values) {
  const b = Buffer.alloc(values.length * 8);
  values.forEach((v, i) => b.writeBigInt64BE(BigInt(Math.round(v)), i * 8));
  return b;
}

/* Zaman çizelgesi: vuruş = (beat0 + (t - time0) / mpb), mikro vuruş ve oturum µs'i.
   mpb: bir vuruşun mikrosaniyesi. */
function readTimeline(v) {
  if (!v || v.length !== 24) return null;
  const mpb = int(v, 0);
  const bpm = 60e6 / mpb;
  if (!(mpb > 0) || !(bpm >= MIN_BPM - 0.01 && bpm <= MAX_BPM + 0.5)) return null;
  const beat0 = int(v, 8);
  const time0 = int(v, 16);
  if (!Number.isSafeInteger(beat0) || !Number.isSafeInteger(time0)) return null;
  return { mpb, beat0, time0 };
}

function parseHello(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 20 || !startsWith(buf, HELLO)) return null;
  const type = buf[8];
  if (type !== ALIVE && type !== REPLY && type !== BYE) return null;
  const msg = { type, ttl: buf[9], group: buf.readUInt16BE(10), node: buf.toString('hex', 12, 20) };
  if (type === BYE) return msg;
  const r = records(buf, 20);
  if (!r) return null;
  msg.timeline = readTimeline(r.get('tmln'));
  const s = r.get('sess');
  msg.session = s && s.length === 8 ? s.toString('hex') : '';
  const e = r.get('mep4');
  msg.clock = e && e.length === 6 && e.readUInt16BE(4) > 0 ? { host: Array.from(e.subarray(0, 4)).join('.'), port: e.readUInt16BE(4) } : null;
  return msg;
}

// m: { type, node, session, timeline, clock: {host, port} }
function encodeHello(m) {
  const head = Buffer.alloc(20);
  HELLO.copy(head);
  head[8] = m.type;
  head[9] = m.type === BYE ? 0 : TTL;
  Buffer.from(m.node, 'hex').copy(head, 12);
  if (m.type === BYE) return head;
  const ep = Buffer.alloc(6);
  m.clock.host.split('.').forEach((v, i) => { ep[i] = Number(v); });
  ep.writeUInt16BE(m.clock.port, 4);
  return Buffer.concat([
    head,
    record('tmln', ints([m.timeline.mpb, m.timeline.beat0, m.timeline.time0])),
    record('sess', Buffer.from(m.session, 'hex')),
    record('stst', Buffer.alloc(17)), // başlat/durdur bilgisi: yakalamalarda hep sıfır
    record('mep4', ep),
  ]);
}

const TIME = (r, key) => { const v = r.get(key); return v && v.length === 8 ? int(v, 0) : null; };
function parseClock(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 9 || !startsWith(buf, CLOCK)) return null;
  const type = buf[8];
  if (type !== PING && type !== PONG) return null;
  const r = records(buf, 9);
  if (!r) return null;
  const host = TIME(r, '__ht');
  if (host === null) return null;
  const msg = { type, host, prev: TIME(r, '_pgt') };
  if (type === PONG) {
    const s = r.get('sess');
    msg.session = s && s.length === 8 ? s.toString('hex') : '';
    msg.time = TIME(r, '__gt');
    if (msg.time === null || !msg.session) return null;
  } else msg.raw = buf.subarray(9);
  return msg;
}
function encodePing(host, prev) {
  const head = Buffer.concat([CLOCK, Buffer.from([PING])]);
  return Buffer.concat([head, record('__ht', ints([host])), prev == null ? Buffer.alloc(0) : record('_pgt', ints([prev]))]);
}
// Yanıt, sorunun kayıtlarını olduğu gibi geri taşır
function encodePong(ping, session, time) {
  const head = Buffer.concat([CLOCK, Buffer.from([PONG])]);
  return Buffer.concat([head, record('sess', Buffer.from(session, 'hex')), record('__gt', ints([time])), ping.raw]);
}

module.exports = {
  GROUP, PORT, HELLO, CLOCK, ALIVE, REPLY, BYE, PING, PONG, TTL, MIN_BPM, MAX_BPM,
  parseHello, encodeHello, parseClock, encodePing, encodePong,
};
