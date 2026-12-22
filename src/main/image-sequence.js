/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KARE DİZİSİ (#418): numaralı PNG ya da JPEG kareleri tek bir videoya çevirir.
   Video kitaplığa girer ve sahnede sıradan bir video olur; böylece sarma, hız, zaman çizelgesi,
   dışa aktarma ve yayın sayfası ayrı bir yol gerektirmeden çalışır. PNG'nin saydamlığı korunur
   (VP9, yuva420p). Kareler ffmpeg'e sırayla borudan verilir: aradaki eksik numaralar sorun
   çıkarmaz ve dosya adı komut satırına girmez. Özgün karelere dokunulmaz. */
const fs = require('fs');
const path = require('path');

const EXT = { '.png': 'png', '.jpg': 'mjpeg', '.jpeg': 'mjpeg' };
const MAX_FRAMES = 20000;

// Seçilen kareden dizinin tamamı: aynı ön ek ve uzantı, sayıya göre sıralı
function scan(file, readdir) {
  const m = /^(.*?)(\d+)(\.[a-z]+)$/i.exec(path.basename(String(file || '')));
  if (!m || !EXT[m[3].toLowerCase()]) return null;
  const pre = m[1].toLowerCase(), ext = m[3].toLowerCase(), dir = path.dirname(file);
  const found = [];
  for (const n of (readdir || fs.readdirSync)(dir)) {
    const k = /^(.*?)(\d+)(\.[a-z]+)$/i.exec(n);
    if (k && k[1].toLowerCase() === pre && k[3].toLowerCase() === ext) found.push([Number(k[2]), n]);
  }
  found.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  let gaps = 0;
  for (let i = 1; i < found.length; i++) gaps += Math.max(0, found[i][0] - found[i - 1][0] - 1);
  const name = m[1].replace(/[\s._-]+$/, '') || path.basename(dir) || 'Kareler';
  return { files: found.map((f) => path.join(dir, f[1])), codec: EXT[ext], gaps, name };
}

const cleanFps = (v) => { const n = Number(v); return n >= 1 && n <= 120 ? Math.round(n * 1000) / 1000 : 30; };

function buildArgs(codec, fps, out) {
  const alpha = codec === 'png';
  return ['-hide_banner', '-nostdin', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', codec, '-i', 'pipe:0',
    // VP9 4:2:0 çift boyut ister; tek satır ya da sütun saydam eklenir
    '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2:0:0:color=black@0', '-an',
    '-c:v', 'libvpx-vp9', '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p', '-crf', '18', '-b:v', '0', '-auto-alt-ref', '0',
    '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-g', String(Math.max(1, Math.round(fps))),
    '-progress', 'pipe:1', '-nostats', out];
}

function fail(code) { return Object.assign(new Error(code), { code }); }

/* { promise, cancel }. onProgress(0..1) */
function build(o) {
  const spawn = o.spawn || require('child_process').spawn;
  const fps = cleanFps(o.fps), total = o.seq.files.length;
  let child = null, cancelled = false;
  const promise = (async () => {
    if (total < 2) throw fail('too-few');
    if (total > MAX_FRAMES) throw fail('too-many');
    child = spawn(o.ffmpeg, buildArgs(o.seq.codec, fps, o.out), { windowsHide: true });
    let log = '';
    child.stderr.on('data', (d) => { log = (log + d).slice(-4000); });
    child.stdout.on('data', (d) => {
      const all = String(d).match(/frame=\s*(\d+)/g);
      if (all && o.onProgress) o.onProgress(Math.min(1, Number(all[all.length - 1].replace(/\D/g, '')) / total));
    });
    const closed = new Promise((ok) => { child.on('close', (code) => ok(code)); child.on('error', () => ok(-1)); });
    child.stdin.on('error', () => { /* ffmpeg erken kapandı: sonuç kodu anlatıyor */ });
    let over = false;
    closed.then(() => { over = true; });
    for (const f of o.seq.files) {
      if (cancelled || over) break;
      let b;
      try { b = await fs.promises.readFile(f); } catch { continue; } // okunamayan kare atlanır
      if (!child.stdin.write(b)) await Promise.race([new Promise((ok) => child.stdin.once('drain', ok)), closed]);
    }
    try { child.stdin.end(); } catch { /* kapalı */ }
    const code = await closed;
    if (cancelled) throw fail('cancelled');
    if (code !== 0) throw Object.assign(fail('failed'), { log });
    return { out: o.out, frames: total, fps, gaps: o.seq.gaps };
  })();
  return { promise, cancel() { cancelled = true; try { if (child) child.kill(); } catch { /* bitti */ } } };
}

module.exports = { scan, build, buildArgs, cleanFps, MAX_FRAMES };
