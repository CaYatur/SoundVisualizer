/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ABLETON LINK OTURUMU: eş tablosu, saat farkı, ortak vuruş.

   Bağımsız uygulama; ağ yakalamaları ve herkese açık kavram belgelerinden yazıldı.
   Kuralların kanıtı (yakalama ve kare numarası) docs/link-protocol-notes.md içinde.

   Saf mantık: soket yok, saat dışarıdan (µs, geri gitmeyen yerel saat). Gönderilecek
   paketler `out` dizisine yazılır, soket katmanı (main/link-tempo.js) boşaltır.

   Oturumun kendi saati var. Yerel saatle farkı eşlere sorularak ölçülür:
     oturum saati = yerel saat + fark
     vuruş = beat0 + (oturum saati - time0) / mpb
   Ölçü başı, bu sayının ölçü uzunluğuna bölümünden kalan 0 olduğu yerdir.

   İKİ KİP. 'listen': eşlere yalnız saat sorulur, varlık duyurulmaz; ötekiler bizi
   görmez. 'join': var olan oturuma katılınır ve duyurulur. Yalnızken oturum
   KURULMAZ: açık unutulan uygulama, sonradan gelen bir müzisyene temposunu
   dayatmasın. İstisnası `hold` (kullanıcı ayarı). */
const L = require('./link-protocol.js');

const ANNOUNCE = 250e3; // µs
const PEER_MAX = 64;
const OLDER = 500e3; // bu kadardan fazla yaşlı oturum kazanır; yakınsa küçük kimlik
const SAMPLES = 40;
const PING_WAIT = 60e3;
const PING_TRIES = 6;
const RETRY = 2e6;
const REFRESH = 8e6;
const QUIET = 1.5e6; // boş oturum kurmadan önce ağ bu kadar dinlenir
const MICRO = 1e6;

const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const mod = (a, n) => ((a % n) + n) % n;
const beatAt = (tl, time) => tl.beat0 / MICRO + (time - tl.time0) / tl.mpb;
const timeAt = (tl, beat) => tl.time0 + (beat - tl.beat0 / MICRO) * tl.mpb;

/* Farkı ölçülmüş iki oturumdan hangisi kalır. Fark büyüdükçe oturum yaşlıdır. */
function wins(a, b) {
  const older = a.offset - b.offset;
  if (Math.abs(older) > OLDER) return older > 0;
  return a.id < b.id;
}

/* Gidiş dönüşü en kısa olan örnekler en az yanıltır: en iyi dörtte birin ortancası. */
function estimate(samples) {
  const best = samples.slice().sort((a, b) => a.rtt - b.rtt).slice(0, Math.max(3, samples.length >> 2));
  const offset = median(best.map((s) => s.offset));
  const spread = Math.max(...best.map((s) => Math.abs(s.offset - offset)));
  return { offset, error: best[0].rtt / 2 + spread };
}

function create(opts) {
  const node = opts.node; // 16 haneli kimlik
  const newId = opts.newId;
  const peers = new Map();
  const sessions = new Map(); // kimlik -> { id, timeline, offset, error, measuredAt, retryAt }
  const out = [];
  let mode = 'listen';
  let hold = null; // yalnızken tutulacak { bpm, beatAt (yerel µs), beat }
  let current = '';
  let own = ''; // kendi kurduğumuz oturum
  let self = node;
  let measuring = null;
  let announcedAt = -Infinity;
  let visible = false; // duyurduk mu (ayrılışta haber verilecek mi)
  let quietAt = null; // eşsiz kalınan an

  const live = (id) => { for (const p of peers.values()) if (p.session === id) return true; return false; };
  const cur = () => sessions.get(current) || null;
  const ready = (s) => !!s && s.offset !== null;

  function sessionOf(id) {
    let s = sessions.get(id);
    if (!s) sessions.set(id, s = { id, timeline: null, offset: null, error: 0, measuredAt: 0, retryAt: -Infinity });
    return s;
  }
  // Oturumun çizelgesi yalnız başlangıç vuruşu daha büyük olanla değişir
  function merge(s, tl) {
    if (!tl || (s.timeline && tl.beat0 <= s.timeline.beat0)) return false;
    s.timeline = tl;
    return true;
  }

  function hello(m, from, now) {
    if (!m || m.node === self) return;
    if (m.type === L.BYE) { drop(m.node, now); return; }
    if (!m.timeline) return;
    const sid = m.session || m.node; // oturum kaydı yoksa eşin kendisi
    let p = peers.get(m.node);
    if (!p) {
      if (peers.size >= PEER_MAX) return;
      peers.set(m.node, p = { node: m.node, session: '', clocks: new Map(), until: 0 });
    }
    p.until = now + Math.max(1, Math.min(30, m.ttl)) * 1e6 + ANNOUNCE;
    if (m.clock) {
      p.clocks.set(m.clock.host + ':' + m.clock.port, { host: m.clock.host, port: m.clock.port, seen: now });
      if (p.clocks.size > 8) p.clocks.delete(p.clocks.keys().next().value);
    }
    const left = p.session;
    p.session = sid;
    const s = sessionOf(sid);
    if (merge(s, m.timeline) && s.id === current && visible) announce(now);
    if (left && left !== sid) forget(left);
    // Duyuru bize sorulmuş sayılır: yanıt, duyurunun geldiği kapıya. Eş her ağ
    // kartından ayrı duyuruyor; tur başına bir yanıt yeter.
    if (m.type === L.ALIVE && from && canAnnounce() && !(now - p.repliedAt < ANNOUNCE / 2)) { p.repliedAt = now; out.push({ kind: 'reply', to: from, message: message(L.REPLY) }); }
    choose(now);
  }
  function drop(id, now) {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id);
    forget(p.session);
    choose(now);
  }
  // Eşi kalmayan oturum unutulur (kendi kurduğumuz ayrı)
  function forget(id) {
    if (id === own || live(id)) return;
    sessions.delete(id);
    if (measuring && measuring.id === id) measuring = null;
  }

  /* Hangi oturumdayız. Şimdiki oturum yaşadıkça yalnız daha güçlüsüne geçilir. */
  function choose(now) {
    let best = sessions.has(current) && (current === own || live(current)) && ready(cur()) ? cur() : null;
    for (const s of sessions.values()) {
      if (s === best || !ready(s) || !s.timeline || (s.id !== own && !live(s.id))) continue;
      if (!best || wins(s, best)) best = s;
    }
    const id = best ? best.id : '';
    if (id === current) return;
    current = id;
    if (own && current !== own) { sessions.delete(own); own = ''; }
    if (current) announce(now);
    else leave();
  }

  // ---- saat ölçümü ----
  function endpoint(id, skip) {
    let best = null;
    for (const p of peers.values()) {
      if (p.session !== id) continue;
      for (const [k, c] of p.clocks) if (!skip.has(k) && (!best || c.seen > best.c.seen + 1e6)) best = { k, c };
    }
    return best;
  }
  function begin(s, now, skip) {
    const e = endpoint(s.id, skip);
    if (!e) { s.retryAt = now + RETRY; return; }
    measuring = { id: s.id, to: e.c, key: e.k, skip, samples: [], tries: 0, odd: 0, sentAt: 0, sent: 0, prev: null };
    ping(now);
  }
  function ping(now) {
    const q = measuring;
    q.sentAt = now;
    q.sent = Math.round(now);
    q.tries++;
    out.push({ kind: 'ping', to: { address: q.to.host, port: q.to.port }, host: q.sent, prev: q.prev });
  }
  function pong(m, from, now) {
    const q = measuring;
    if (!q || m.host !== q.sent || !from || from.port !== q.to.port || from.address !== q.to.host) return;
    const rtt = now - q.sentAt;
    if (rtt < 0) return;
    // Oturum değiştiren eşin yanıtı eski oturumun saati değildir
    if (m.session === q.id) q.samples.push({ rtt, offset: m.time - (q.sent + now) / 2 });
    q.prev = m.time;
    q.tries = 0;
    if (q.samples.length >= SAMPLES || (m.session !== q.id && ++q.odd > 3)) finish(now);
    else ping(now);
  }
  function finish(now) {
    const q = measuring;
    measuring = null;
    const s = sessions.get(q.id);
    if (!s) return;
    if (q.samples.length < 5) {
      // Bu adres yanıt vermiyor (güvenlik duvarı, öbür ağ kartı): sıradakini dene
      q.skip.add(q.key);
      begin(s, now, q.skip);
      return;
    }
    const e = estimate(q.samples);
    /* Yenilenen ölçüm küçük sapmayı yavaşça izler (iki saatin hızı milyonda birkaç on
       ayrılır); büyük fark eşin saatinin değiştiği anlamına gelir, olduğu gibi alınır. */
    s.offset = s.offset === null || Math.abs(e.offset - s.offset) > 5000 ? e.offset : s.offset + (e.offset - s.offset) * 0.4;
    s.error = e.error;
    s.measuredAt = now;
    choose(now);
  }
  // Başkasının sorusu: yalnız oturumdaysak yanıtlanır, oturumun saatiyle
  function asked(m, from, now) {
    if (mode !== 'join' || !ready(cur()) || !from || m.raw.length > 256) return;
    out.push({ kind: 'pong', to: from, ping: m, session: current, time: Math.round(now + cur().offset) });
  }
  function clock(m, from, now) {
    if (!m) return;
    if (m.type === L.PING) asked(m, from, now);
    else pong(m, from, now);
  }

  // ---- duyuru ----
  const canAnnounce = () => mode === 'join' && ready(cur()) && !!cur().timeline;
  const message = (type) => ({ type, node: self, session: current, timeline: cur().timeline });
  function announce(now) {
    if (!canAnnounce()) return;
    announcedAt = now;
    visible = true;
    out.push({ kind: 'announce', message: message(L.ALIVE) });
  }
  function leave() {
    if (visible) out.push({ kind: 'bye', message: { type: L.BYE, node: self } });
    visible = false;
    announcedAt = -Infinity;
  }

  // ---- boş oturum ----
  function found(now) {
    /* Her kuruluşta yeni kimlik: ötekiler eski oturumu ölçülmüş diye hatırlar. */
    self = newId();
    own = current = self;
    const beat = hold.beat + ((now - hold.beatAt) * hold.bpm) / 60e6;
    sessions.set(own, {
      id: own, offset: -now, error: 0, measuredAt: now, retryAt: 0,
      timeline: { mpb: Math.round(60e6 / hold.bpm), beat0: Math.round(beat * MICRO), time0: 0 },
    });
    announce(now);
  }
  /* Yalnızken müziği izle. Vuruş yeri ya da tempo belirgin kaymadıkça dokunulmaz.
     Ölçü tutsun diye çizelge ileri alınır, geri alınan çizelgeyi ötekiler yok sayar. */
  function keep(now, quantum) {
    const s = cur();
    const time = now + s.offset;
    const want = hold.beat + ((now - hold.beatAt) * hold.bpm) / 60e6;
    const have = beatAt(s.timeline, time);
    const err = mod(want - have + quantum / 2, quantum) - quantum / 2;
    if (Math.abs(err) < 0.04 && Math.abs(60e6 / s.timeline.mpb - hold.bpm) < 0.05) return;
    retime(s, hold.bpm, have + err, time, quantum);
    announce(now);
  }
  function retime(s, bpm, beat, time, step) {
    const mpb = Math.round(60e6 / bpm);
    let b = beat;
    while (Math.round(b * MICRO) <= s.timeline.beat0) b += step;
    s.timeline = { mpb, beat0: Math.round(b * MICRO), time0: Math.round(time) };
  }

  function tick(now, quantum) {
    for (const p of Array.from(peers.values())) {
      if (now > p.until) drop(p.node, now);
      else for (const [k, c] of p.clocks) if (now - c.seen > 3e6 && p.clocks.size > 1) p.clocks.delete(k);
    }
    if (measuring && now - measuring.sentAt > PING_WAIT) {
      if (measuring.tries >= PING_TRIES) finish(now);
      else ping(now);
    }
    if (!measuring) {
      for (const s of sessions.values()) {
        if (s.id === own || now < s.retryAt || (ready(s) && now - s.measuredAt < REFRESH)) continue;
        begin(s, now, new Set());
        if (measuring) break;
      }
    }
    if (peers.size) quietAt = null;
    else if (quietAt === null) quietAt = now;
    if (mode === 'join' && hold && !peers.size) {
      if (!current) { if (now - quietAt > QUIET) found(now); }
      else if (current === own) keep(now, quantum || 4);
    } else if (own && !peers.size) {
      sessions.delete(own);
      own = '';
      current = '';
      leave();
    }
    if (now - announcedAt >= ANNOUNCE) announce(now);
  }

  /* Şu anki vuruş çıpası (yerel saat): son vuruşun anı ve ölçüdeki sırası. */
  function anchor(now, quantum) {
    const s = cur();
    if (!ready(s) || !s.timeline) return null;
    const n = Math.max(1, Math.round(quantum) || 4);
    const beat = Math.floor(beatAt(s.timeline, now + s.offset));
    return { bpm: 60e6 / s.timeline.mpb, beatAt: timeAt(s.timeline, beat) - s.offset, bar: mod(beat, n), beatsPerBar: n };
  }
  // Saat ölçülemese de tempo bilinir (vuruşun yeri bilinmez)
  function tempo() {
    const s = cur() && cur().timeline ? cur() : Array.from(sessions.values()).find((x) => x.timeline && live(x.id));
    return s ? 60e6 / s.timeline.mpb : 0;
  }
  function setTempo(bpm, now) {
    const s = cur();
    if (!canAnnounce() || !(bpm >= L.MIN_BPM && bpm <= L.MAX_BPM)) return false;
    const time = now + s.offset;
    const beat = beatAt(s.timeline, time);
    /* Başlangıcı büyütmek gerekiyorsa vuruşun yeri bozulmadan ileri bir an seçilir */
    const b0 = Math.max(Math.round(beat * MICRO), s.timeline.beat0 + 1);
    const mpb = Math.round(60e6 / bpm);
    s.timeline = { mpb, beat0: b0, time0: Math.round(time + (b0 / MICRO - beat) * mpb) };
    announce(now);
    return true;
  }

  return {
    hello, clock, tick, anchor, tempo, setTempo, out,
    setMode(v, now) {
      const next = v === 'join' ? 'join' : 'listen';
      if (next === mode) return;
      mode = next;
      if (mode === 'listen') {
        leave();
        if (own) { sessions.delete(own); if (current === own) current = ''; own = ''; choose(now); }
      } else announce(now);
    },
    setHold(v) { hold = v && v.bpm >= L.MIN_BPM && v.bpm <= L.MAX_BPM ? v : null; },
    stop() { leave(); peers.clear(); sessions.clear(); current = own = ''; measuring = quietAt = null; },
    state() {
      const s = cur();
      return {
        peers: peers.size, bpm: tempo(), session: current, joined: visible, alone: current !== '' && current === own,
        locked: ready(s), error: s ? s.error : 0,
      };
    },
  };
}

module.exports = { create, estimate, wins, beatAt, timeAt, ANNOUNCE, OLDER };
