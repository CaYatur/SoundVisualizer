/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SES KABLOSUNA AKTARMA (yalnız Windows). Görselleştiricinin kullandığı ses (yakalanan kaynaklar,
   telefon, ses köprüsü, zaman çizelgesi) bilgisayarda kurulu bir sanal ses kablosuna çalınır; öbür
   program kablonun kayıt ucunu dinler. Uygulama sürücü kurmaz, indirmez: kart yalnız yönlendirir.
   Ses gizli bir pencerede çalınır (src/cable-audio); kurallar src/shared/cable-audio.js. */
const rules = require('../shared/cable-audio.js');

const HELP_URL = 'https://vb-audio.com/Cable/';

/* d: { platform, blocked, createWindow() -> BrowserWindow, sources(), carried(), timelineSink(), onStatus(st), onWanted() } */
function createCable(d) {
  let cfg = rules.normalize(null);
  let win = null;
  let ready = false;
  let closed = false;
  let sent = '';
  let outputs = [];
  let player = null;
  let notified = '';
  const supported = d.platform === 'win32';

  const wanted = () => supported && !d.blocked && !closed && cfg.enabled && !!cfg.device;
  const alive = () => !!win && !win.isDestroyed();
  const defaultLabel = () => { const o = rules.defaultOutput(outputs); return o ? o.label : ''; };
  // Gerçekte açık olan çıkışın adı; kayıtlı ad eski olabilir (aygıt yeniden adlandırılmış)
  const outputLabel = () => (player && player.state === 'open' && player.label) || cfg.deviceLabel;
  const block = () => rules.captureBlock({ output: outputLabel(), sources: d.sources(), defaultLabel: defaultLabel() });

  function status() {
    const on = wanted();
    const p = on ? player : null;
    return {
      supported, enabled: cfg.enabled, active: on, state: on ? ((p && p.state) || 'opening') : 'off',
      error: (p && p.error) || '', label: outputLabel(), block: on ? block() : '', defaultLabel: defaultLabel(),
      peak: (p && p.peak) || 0, bufferedMs: p ? p.bufferedMs : null, outputLatencyMs: p ? p.outputLatencyMs : null,
      underruns: (p && p.underruns) || 0, dropped: (p && p.dropped) || 0, chunks: (p && p.chunks) || 0,
    };
  }
  function notify() {
    const s = status();
    const sig = JSON.stringify(s);
    if (sig === notified) return;
    notified = sig;
    d.onStatus(s);
  }
  function sendCfg() {
    if (!alive() || !ready) return;
    const m = { device: cfg.device, deviceLabel: cfg.deviceLabel, volume: cfg.volume, latencyMs: cfg.latencyMs };
    const sig = JSON.stringify(m);
    if (sig === sent) return;
    sent = sig;
    win.webContents.send('cable-audio:config', m);
  }
  function drop() {
    const w = win;
    win = null;
    ready = false;
    sent = '';
    player = null;
    if (w && !w.isDestroyed()) w.destroy();
  }
  function sync(raw) {
    const was = wanted();
    if (raw !== undefined) cfg = rules.normalize(raw);
    if (!wanted()) drop();
    else {
      if (!alive()) {
        const w = d.createWindow();
        win = w;
        ready = false;
        sent = '';
        w.on('closed', () => { if (win === w) { win = null; ready = false; player = null; } });
        // Çizim süreci çökerse yeniden kurulur
        w.webContents.on('render-process-gone', () => {
          if (win !== w) return;
          drop();
          setTimeout(() => sync(), 1000);
        });
      }
      sendCfg();
    }
    if (was !== wanted()) d.onWanted();
    notify();
  }
  function play(src, buf, sampleRate, channels) {
    if (!alive() || !ready || !player || player.state !== 'open' || !buf || !buf.length) return false;
    win.webContents.send('cable-audio:pcm', { src, data: buf, sampleRate: sampleRate || 48000, channels: channels === 1 ? 1 : 2 });
    return true;
  }
  const num = (v) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null);
  const mine = (sender) => alive() && sender === win.webContents;

  return {
    sync,
    status,
    wanted,
    close() { closed = true; sync(); },
    // Bu makinenin yakaladığı ses: döngü olacaksa gitmez
    capture(buf, sr, ch) { return wanted() && !block() ? play('capture', buf, sr, ch) : false; },
    // Telefon ya da ses köprüsü: ses dışarıdan geliyor
    remote(buf, sr, ch) { return wanted() ? play('remote', buf, sr, ch) : false; },
    timeline(buf, sr) {
      if (!wanted()) return false;
      const why = rules.timelineBlock({ carried: d.carried() && !block(), sink: d.timelineSink(), device: cfg.device, output: outputLabel(), defaultLabel: defaultLabel() });
      return why ? false : play('timeline', buf, sr, 2);
    },
    onReady(sender) { if (!mine(sender)) return; ready = true; sent = ''; sendCfg(); },
    onOutputs(sender, list) {
      if (!mine(sender) || !Array.isArray(list)) return;
      outputs = list.slice(0, 60).map((o) => ({ id: String((o && o.id) || '').slice(0, 300), label: String((o && o.label) || '').slice(0, 200) }));
      notify();
    },
    onPlayer(sender, st) {
      if (!mine(sender) || !st || typeof st !== 'object') return;
      player = {
        state: String(st.state || '').slice(0, 20), error: String(st.error || '').slice(0, 120), label: String(st.label || '').slice(0, 200),
        peak: Math.min(1, num(st.peak) || 0), bufferedMs: num(st.bufferedMs), outputLatencyMs: num(st.outputLatencyMs),
        underruns: num(st.underruns) || 0, dropped: num(st.dropped) || 0, chunks: num(st.chunks) || 0,
      };
      notify();
    },
  };
}

module.exports = { createCable, HELP_URL };
