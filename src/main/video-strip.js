/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* VİDEO KLİBİ FİLM ŞERİDİ (#1174). Zaman çizelgesindeki video klibinin gövdesine çizilen
   küçük kareler: paketlenmiş ffmpeg dosyadan eşit aralıklı, kısa kenarı 54 px JPEG kareler
   çıkarır (MJPEG akışı, SOI/EOI işaretleriyle bölünür). Kare sayısı süreye göre 8..60.
   Yol + boyut + değişme zamanıyla önbellekte; aynı dosya için bekleyen iş paylaşılır.
   Arayüz donmaz (ayrı süreç), dosya içeriği hiçbir yere gönderilmez. */
const fs = require('fs');
const { spawn } = require('child_process');

const HEIGHT = 54;
const MIN_FRAMES = 8;
const MAX_FRAMES = 60;
const cache = new Map();
const pending = new Map();

function keyOf(file) {
  const st = fs.statSync(file);
  return file + '|' + st.size + '|' + st.mtimeMs;
}

// ffmpeg'in akış listesinden süre (sn); okunamazsa 0
function durationOf(ff, file) {
  return new Promise((resolve) => {
    let err = '';
    let p;
    try { p = spawn(ff, ['-hide_banner', '-i', file], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }); } catch { return resolve(0); }
    p.stderr.on('data', (d) => { if (err.length < 20000) err += d.toString(); });
    p.on('error', () => resolve(0));
    p.on('close', () => resolve(parseDuration(err)));
  });
}
function parseDuration(text) {
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(String(text || ''));
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

/* MJPEG akışını tek tek JPEG'lere böler (FFD8 … FFD9). Kalan yarım kare döner. */
function splitJpegs(buf, out) {
  let i = 0;
  let start = -1;
  while (i < buf.length - 1) {
    if (start < 0) {
      if (buf[i] === 0xff && buf[i + 1] === 0xd8) { start = i; i += 2; continue; }
    } else if (buf[i] === 0xff && buf[i + 1] === 0xd9) {
      out.push(buf.subarray(start, i + 2));
      start = -1;
      i += 2;
      continue;
    }
    i++;
  }
  return start >= 0 ? buf.subarray(start) : Buffer.alloc(0);
}

function frameCount(dur) {
  return Math.max(MIN_FRAMES, Math.min(MAX_FRAMES, Math.round(dur)));
}

/* Döner { dur, frames: [{ t, url }] } ya da null (video okunamadı). */
function strip(ff, file) {
  let key;
  try { key = keyOf(file); } catch { return Promise.resolve(null); }
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (pending.has(key)) return pending.get(key);
  const job = (async () => {
    const dur = await durationOf(ff, file);
    if (!(dur > 0)) return null;
    const n = frameCount(dur);
    const rate = n / dur;
    const jpegs = [];
    await new Promise((resolve) => {
      let carry = Buffer.alloc(0);
      let p;
      try {
        p = spawn(ff, ['-hide_banner', '-v', 'error', '-i', file, '-an', '-vf', 'fps=' + rate.toFixed(6) + ',scale=-2:' + HEIGHT,
          '-frames:v', String(n), '-f', 'image2pipe', '-vcodec', 'mjpeg', '-q:v', '6', '-'], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch { return resolve(); }
      p.stdout.on('data', (d) => { carry = splitJpegs(carry.length ? Buffer.concat([carry, d]) : d, jpegs); });
      p.on('error', () => resolve());
      p.on('close', () => resolve());
    });
    if (!jpegs.length) return null;
    // fps süzgeci kareyi aralığın ortasından alır: kare i ≈ (i + 0,5) / rate
    const frames = jpegs.map((b, i) => ({ t: Math.min(dur, (i + 0.5) / rate), url: 'data:image/jpeg;base64,' + b.toString('base64') }));
    const res = { dur, frames };
    if (cache.size > 32) cache.delete(cache.keys().next().value);
    cache.set(key, res);
    return res;
  })().finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

module.exports = { strip, splitJpegs, parseDuration, frameCount, HEIGHT };
