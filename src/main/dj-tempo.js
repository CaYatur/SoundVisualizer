/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DJ AĞI, soket katmanı: yayınlanan vuruş paketlerini dinler, ağa HİÇBİR ŞEY yollamaz.
   Paket ve seçim shared/dj-network.js'te. Kapı doluysa beş saniyede bir yeniden denenir. */
const dgram = require('dgram');
const { performance } = require('perf_hooks');
const D = require('../shared/dj-network.js');

const RETRY = 5000;
const MIN_GAP = 0.1; // sn; bozuk bir aygıt paneli boğmasın

function createListener(onState, opts) {
  const o = opts || {};
  const makeSocket = o.createSocket || dgram.createSocket;
  const now = o.now || (() => performance.now() / 1000);
  const wall = o.wall || (() => Date.now());
  const port = o.port == null ? D.PORT : o.port;
  let sock = null;
  let timer = null;
  let gate = 'off'; // 'off' | 'opening' | 'open' | 'busy'
  let triedAt = 0;
  let player = 'auto';
  let track = new D.Tracker();
  let key = '';
  let sentAt = -1;

  const quiet = (s) => { try { s.close(); } catch { /* zaten kapalı */ } };

  function state() {
    const t = now();
    const s = track.state(t, player);
    const g = s.grid;
    return {
      port: gate, bpm: Math.round(s.bpm * 100) / 100, peers: s.devices.filter((d) => d.playing).length, device: s.device, sure: s.sure,
      devices: s.devices.map((d) => Object.assign({}, d, { bpm: Math.round(d.bpm * 10) / 10 })),
      anchor: g ? { bpm: g.bpm, beatAt: wall() - (t - g.beatAt) * 1000, bar: g.bar, beatsPerBar: g.beatsPerBar, barKnown: g.barKnown } : null,
    };
  }
  function report(beat) {
    const t = now();
    const s = state();
    const k = JSON.stringify([s.port, s.device, s.sure, s.devices]);
    if (k === key && !(beat && t - sentAt >= MIN_GAP)) return;
    key = k;
    sentAt = t;
    try { onState(s); } catch { /* panel kapalı */ }
  }

  function open() {
    triedAt = Date.now();
    if (gate !== 'busy') gate = 'opening';
    let s;
    try { s = makeSocket({ type: 'udp4', reuseAddr: true }); } catch { gate = 'busy'; return; }
    sock = s;
    s.on('error', () => { if (sock !== s) return; sock = null; quiet(s); gate = 'busy'; report(false); });
    s.on('message', (buf) => {
      const p = D.parseBeat(buf);
      if (p && sock === s) report(track.hear(p, now(), player));
    });
    try { s.bind(port, () => { if (sock === s) { gate = 'open'; report(false); } }); } catch { sock = null; gate = 'busy'; }
  }
  function tick() {
    if (!sock && Date.now() - triedAt >= RETRY) open();
    report(false);
  }

  return {
    start() { if (timer) return; open(); timer = setInterval(tick, 250); if (timer.unref) timer.unref(); report(false); },
    stop() {
      clearInterval(timer);
      timer = null;
      const s = sock;
      sock = null;
      if (s) quiet(s);
      gate = 'off';
      track = new D.Tracker();
      key = '';
    },
    // 'auto' ya da aygıt numarası
    setPlayer(v) { const n = Number(v); player = n >= 1 && n <= 255 ? n : 'auto'; if (timer) report(true); },
    state,
    running: () => !!timer,
  };
}

module.exports = { createListener };
