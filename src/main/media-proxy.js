/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SARMA KOPYASI (#1174, docs/BENCHMARKS.md "Video seek latency (4K)").

   Kamera ve web dosyalarında anahtar kare çoğu kez 4–10 saniyede bir: sarma bir önceki anahtar
   kareden kod çözdüğü için 4K'da ilk kare 180–400 ms sürüyor (ölçüldü). Kullanıcı isterse dosyanın
   AYNI çözünürlükte, her saniye anahtar kareli bir kopyası yapılır (H.264, CRF 18, ses AAC). Kopya
   varken medya sunucusu (sv-media) canlı oynatmaya kaynak yerine kopyayı verir; önizleme, çıkış
   pencereleri ve yayın sayfası değişmeden yararlanır. Dışa aktarma her zaman özgün dosyayı okur.

   Kurallar: özgün dosyaya hiç yazılmaz; kopya kullanıcı klasöründe `media-proxies/` altında, adı
   kaynağın yolu + boyutu + değişme zamanının özeti (dosya değişince eski kopya kullanılmaz); yarım
   kopya `.part` adıyla yazılır, bitince adlandırılır; aynı anda tek üretim. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const VERSION = 1; // kopya biçimi değişirse eski kopyalar kullanılmaz
const KEY_SECONDS = 1;
const ANALYZE_SECONDS = 60;
// Bu aralıktan seyrek anahtar karede ve bu yükseklikten büyük dosyada kopya önerilir
const SUGGEST_GOP = 2;
const SUGGEST_HEIGHT = 1440;

function err(code) { return Object.assign(new Error(code), { code }); }

/* ffmpeg -i çıktısından süre, çözünürlük ve kare hızı */
function parseHeader(text) {
  const s = String(text || '');
  const out = { duration: 0, width: 0, height: 0, fps: 0 };
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s);
  if (d) out.duration = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]);
  const v = /Stream #\d+:\d+[^\n]*Video:[^\n]*?\b(\d{2,5})x(\d{2,5})\b[^\n]*/.exec(s);
  if (v) {
    out.width = Number(v[1]);
    out.height = Number(v[2]);
    const f = /(\d+(?:\.\d+)?)\s*fps/.exec(v[0]) || /(\d+(?:\.\d+)?)\s*tbr/.exec(v[0]);
    if (f) out.fps = Number(f[1]);
  }
  return out;
}

/* showinfo satırlarından anahtar kare zamanları (yalnız anahtar kareler çözülürken) */
function keyframeTimes(text) {
  const out = [];
  const re = /pts_time:\s*(-?\d+(?:\.\d+)?)/g;
  let m;
  while ((m = re.exec(String(text || '')))) out.push(Number(m[1]));
  return out;
}

/* Anahtar kareler arası en büyük aralık (ilk ANALYZE_SECONDS sn); tek kare ise süre */
function gopOf(times, duration) {
  const t = times.filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
  if (!t.length) return duration > 0 ? duration : 0;
  const end = duration > 0 ? Math.min(duration, ANALYZE_SECONDS) : t[t.length - 1];
  let gap = 0;
  for (let i = 1; i < t.length; i++) gap = Math.max(gap, t[i] - t[i - 1]);
  gap = Math.max(gap, end - t[t.length - 1]);
  return Math.round(gap * 100) / 100;
}

function suggest(info) {
  return !!(info && info.height >= SUGGEST_HEIGHT && info.gop >= SUGGEST_GOP);
}

/* Üretim komutu: aynı çözünürlük, saniyede bir anahtar kare (zamana bağlı, kare hızından
   bağımsız), sahne kesiminde ek anahtar kare yok (aralık sabit), hızlı başlangıç. */
function buildArgs(src, out) {
  return [
    '-hide_banner', '-nostdin', '-y',
    '-i', src,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-force_key_frames', 'expr:gte(t,n_forced*' + KEY_SECONDS + ')', '-sc_threshold', '0',
    '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart',
    '-progress', 'pipe:1', '-nostats',
    out,
  ];
}

/* -progress satırlarından ilerleme 0..1 */
function progressOf(chunk, duration) {
  const m = /out_time_(?:us|ms)=(\d+)/g;
  let last = null;
  let x;
  while ((x = m.exec(String(chunk || '')))) last = Number(x[1]);
  if (last == null || !(duration > 0)) return null;
  return Math.max(0, Math.min(1, last / 1e6 / duration));
}

function createMediaProxy(opts) {
  const o = opts || {};
  const dir = typeof o.dir === 'function' ? o.dir : () => o.dir;
  const ffmpeg = typeof o.ffmpeg === 'function' ? o.ffmpeg : () => o.ffmpeg;
  const spawn = o.spawn || require('child_process').spawn;
  const fsx = o.fs || fs;
  const onEvent = typeof o.onEvent === 'function' ? o.onEvent : () => {};
  let job = null; // { src, out, part, child, progress, cancelled }
  const infoCache = new Map(); // anahtar → analiz

  function keyOf(src) {
    let st;
    try { st = fsx.statSync(src); } catch { return null; }
    if (!st.isFile()) return null;
    const h = crypto.createHash('sha1').update(VERSION + '|' + path.resolve(src).toLowerCase() + '|' + st.size + '|' + Math.round(st.mtimeMs)).digest('hex').slice(0, 24);
    return h;
  }
  function proxyPathOf(src) {
    const k = keyOf(src);
    return k ? path.join(dir(), k + '.mp4') : null;
  }
  /* Hazır kopyanın yolu ya da null (yarım kopya sayılmaz) */
  function ready(src) {
    const p = proxyPathOf(src);
    if (!p) return null;
    try { return fsx.statSync(p).size > 0 ? p : null; } catch { return null; }
  }
  function status(src) {
    const p = proxyPathOf(src);
    if (!p) return { state: 'missing' };
    if (job && job.src === path.resolve(src)) return { state: 'building', progress: job.progress };
    const r = ready(src);
    if (r) { let size = 0; try { size = fsx.statSync(r).size; } catch { /* yok */ } return { state: 'ready', size }; }
    return { state: 'none' };
  }

  function run(args, collect) {
    return new Promise((resolve) => {
      let text = '';
      let child;
      try { child = spawn(ffmpeg(), args, { windowsHide: true }); } catch { resolve({ code: -1, text: '' }); return; }
      if (collect) collect(child);
      child.stderr && child.stderr.on('data', (b) => { if (text.length < 4e6) text += b.toString(); });
      child.on('error', () => resolve({ code: -1, text }));
      child.on('close', (code) => resolve({ code, text }));
    });
  }

  /* Çözünürlük, süre ve anahtar kare aralığı (yalnız anahtar kareler çözülür: hızlı) */
  async function analyze(src) {
    const k = keyOf(src);
    if (!k) throw err('no-file');
    if (infoCache.has(k)) return infoCache.get(k);
    const r = await run(['-hide_banner', '-nostdin', '-skip_frame', 'nokey', '-t', String(ANALYZE_SECONDS), '-i', src, '-map', '0:v:0', '-vf', 'showinfo', '-an', '-f', 'null', '-']);
    const head = parseHeader(r.text);
    if (!head.width) throw err('no-video');
    const info = Object.assign(head, { gop: gopOf(keyframeTimes(r.text), head.duration) });
    info.suggest = suggest(info);
    infoCache.set(k, info);
    return info;
  }

  async function build(src) {
    if (job) throw err('busy');
    const abs = path.resolve(src);
    const out = proxyPathOf(abs);
    if (!out) throw err('no-file');
    if (ready(abs)) return { state: 'ready', path: out };
    fsx.mkdirSync(dir(), { recursive: true });
    const part = out.replace(/\.mp4$/, '.part.mp4');
    let duration = 0;
    try { duration = (await analyze(abs)).duration; } catch { duration = 0; }
    job = { src: abs, out, part, child: null, progress: 0, cancelled: false };
    const me = job;
    onEvent({ src: abs, state: 'building', progress: 0 });
    const r = await run(buildArgs(abs, part), (child) => {
      me.child = child;
      child.stdout && child.stdout.on('data', (b) => {
        const p = progressOf(b.toString(), duration);
        if (p == null || p - me.progress < 0.01) return;
        me.progress = p;
        onEvent({ src: abs, state: 'building', progress: p });
      });
    });
    job = null;
    if (me.cancelled || r.code !== 0) {
      try { fsx.unlinkSync(part); } catch { /* yok */ }
      const state = me.cancelled ? 'cancelled' : 'error';
      onEvent({ src: abs, state });
      if (me.cancelled) return { state };
      throw err('ffmpeg');
    }
    try { fsx.renameSync(part, out); } catch { try { fsx.unlinkSync(part); } catch { /* yok */ } throw err('write'); }
    onEvent({ src: abs, state: 'ready', progress: 1 });
    return { state: 'ready', path: out };
  }

  function cancel() {
    if (!job) return false;
    job.cancelled = true;
    try { if (job.child) job.child.kill(); } catch { /* bitti */ }
    return true;
  }

  function remove(src) {
    const p = proxyPathOf(src);
    if (!p) return false;
    try { fsx.unlinkSync(p); return true; } catch { return false; }
  }

  /* Klasördeki kopyalar: adet ve toplam boyut (silme için) */
  function usage() {
    let n = 0;
    let bytes = 0;
    try {
      for (const f of fsx.readdirSync(dir())) {
        if (!/^[0-9a-f]{24}\.mp4$/.test(f)) continue;
        try { bytes += fsx.statSync(path.join(dir(), f)).size; n++; } catch { /* silinmiş */ }
      }
    } catch { /* klasör yok */ }
    return { count: n, bytes };
  }
  function clear() {
    let n = 0;
    try {
      for (const f of fsx.readdirSync(dir())) {
        if (!/^[0-9a-f]{24}(\.part)?\.mp4$/.test(f)) continue;
        if (job && path.join(dir(), f) === job.part) continue;
        try { fsx.unlinkSync(path.join(dir(), f)); n++; } catch { /* kilitli */ }
      }
    } catch { /* klasör yok */ }
    return n;
  }

  return { keyOf, proxyPathOf, ready, status, analyze, build, cancel, remove, usage, clear, busy: () => !!job };
}

module.exports = { createMediaProxy, parseHeader, keyframeTimes, gopOf, suggest, buildArgs, progressOf, KEY_SECONDS, SUGGEST_GOP, SUGGEST_HEIGHT };
