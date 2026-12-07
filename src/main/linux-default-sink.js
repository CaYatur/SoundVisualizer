/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* LINUX: VARSAYILAN ÇIKIŞI İZLE (#1284).

   Ses sunucusuna varsayılan çıkışı ve onun monitörünü sorar; "pactl
   subscribe" olaylarında (ve olay kaçarsa seyrek bir yoklamayla) yeniden
   sorar. Monitör değişince onChange çağrılır; ana süreç "Varsayılan" seçili
   yakalamayı yeni monitöre taşır. Karar src/shared/linux-monitor.js'te.

   pactl yoksa hiçbir şey çalıştırılmaz; ses modülü monitörü kendi listesinde
   görüyorsa sistem sesi yine ad kalıbıyla çalışır. */
const { spawn, execFile, spawnSync } = require('child_process');
const M = require('../shared/linux-monitor.js');

const C_LOCALE = { LC_ALL: 'C', LANG: 'C', LANGUAGE: '' };
const POLL_MS = 5000;        // olay kaçarsa yedek yoklama
const DEBOUNCE_MS = 300;     // ses düzeyi değişikliği gibi olay yağmurunu topla
const RESUB_MS = 3000;       // "pactl subscribe" düşerse yeniden aç

function env() {
  return M.systemEnv(process.env, C_LOCALE);
}

function has(cmd) {
  try {
    return spawnSync('sh', ['-c', 'command -v "$0"', cmd], { encoding: 'utf-8', timeout: 2000, env: env() }).status === 0;
  } catch { return false; }
}

function run(args, timeout) {
  return new Promise((resolve) => {
    try {
      execFile('pactl', args, { env: env(), timeout: timeout || 3000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
        resolve(err ? null : String(stdout || ''));
      });
    } catch { resolve(null); }
  });
}

/* Bir kez ölç: araçlar, sunucu, varsayılan sink, kaynaklar. */
async function measure(tools) {
  const t = tools || { pactl: has('pactl'), parec: has('parec'), pipewire: has('pw-cli') || has('pipewire') };
  if (!t.pactl) return M.resolve({ tools: t });
  const info = await run(['info']);
  if (info == null) return M.resolve({ tools: t, server: false });
  let sink = await run(['get-default-sink']);
  sink = sink == null ? M.parseDefaultSink(info) : M.parseDefaultSink(sink);
  const sources = M.parseSources(await run(['list', 'sources'], 5000));
  return Object.assign(M.resolve({ tools: t, server: true, defaultSink: sink, sources }), { tools: t });
}

function keyOf(r) {
  return r ? [r.code, r.sink || '', r.monitor ? r.monitor.name : ''].join('|') : '';
}

function createWatcher(opts) {
  const o = opts || {};
  const onChange = typeof o.onChange === 'function' ? o.onChange : () => {};
  const log = typeof o.log === 'function' ? o.log : () => {};
  let tools = null;
  let last = null;
  let lastKey = '';
  let sub = null;
  let pollTimer = null;
  let debounce = null;
  let resubTimer = null;
  let stopped = true;
  let busy = null;

  async function refresh() {
    if (busy) return busy;
    busy = (async () => {
      try {
        if (!tools) tools = { pactl: has('pactl'), parec: has('parec'), pipewire: has('pw-cli') || has('pipewire') };
        const r = await measure(tools);
        const k = keyOf(r);
        last = r;
        if (k !== lastKey) {
          const prev = lastKey;
          lastKey = k;
          log('default output ' + (prev || '(none)') + ' -> ' + k);
          if (!stopped) onChange(r);
        }
      } catch (e) {
        log('measure failed: ' + (e && e.message));
      } finally {
        busy = null;
      }
    })();
    return busy;
  }

  function subscribe() {
    if (stopped || !tools || !tools.pactl) return;
    try {
      sub = spawn('pactl', ['subscribe'], { env: env(), stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { sub = null; return; }
    let buf = '';
    sub.stdout.on('data', (d) => {
      buf += String(d);
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        if (!M.isRelevantEvent(line)) continue;
        clearTimeout(debounce);
        debounce = setTimeout(() => { refresh(); }, DEBOUNCE_MS);
      }
    });
    const again = () => {
      sub = null;
      if (stopped) return;
      clearTimeout(resubTimer);
      resubTimer = setTimeout(subscribe, RESUB_MS);
      if (resubTimer.unref) resubTimer.unref();
    };
    sub.on('exit', again);
    sub.on('error', again);
  }

  return {
    async start() {
      if (!stopped) return last;
      stopped = false;
      await refresh();
      subscribe();
      pollTimer = setInterval(() => { refresh(); }, o.pollMs || POLL_MS);
      if (pollTimer.unref) pollTimer.unref();
      return last;
    },
    stop() {
      stopped = true;
      clearInterval(pollTimer);
      clearTimeout(debounce);
      clearTimeout(resubTimer);
      if (sub) { try { sub.kill(); } catch { /* bitti */ } sub = null; }
    },
    refresh,
    current() { return last; },
    /* Yakalama yardımcısına verilecek ipucu: monitörün açıklaması ve adı. */
    hint() {
      return last && last.monitor ? { description: last.monitor.description, name: last.monitor.name } : null;
    },
  };
}

module.exports = { createWatcher, measure, keyOf, POLL_MS };
