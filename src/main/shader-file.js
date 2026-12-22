/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Studio shader'ını dışarıdaki dosyadan izleme (#408). Tek dosya izlenir.

   fs.watch değil fs.watchFile: çoğu düzenleyici dosyayı yenisiyle DEĞİŞTİREREK kaydediyor,
   fs.watch eski dosyada kalıp susuyor. Yoklama yola bakar, ağ sürücüsünde de çalışır.
   Yarım yazılmış dosya: boyut ve değişim zamanı iki okuma arasında oynadıysa bir tur beklenir. */
const fs = require('fs');
const path = require('path');

const MAX = 2 * 1024 * 1024;
const EVERY_MS = 300;

function createWatcher({ send, interval }) {
  let file = null;
  let last = null;
  let missing = false;
  let timer = null;

  function readNow(p) {
    const a = fs.statSync(p);
    if (!a.isFile()) throw new Error('NOT_A_FILE');
    if (a.size > MAX) throw new Error('FILE_TOO_LARGE');
    const text = fs.readFileSync(p, 'utf-8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const b = fs.statSync(p);
    return { text, settled: a.mtimeMs === b.mtimeMs && a.size === b.size };
  }

  function check() {
    timer = null;
    if (!file) return;
    let r;
    try { r = readNow(file); } catch (err) {
      if (!missing) { missing = true; send({ error: err.message }); }
      return;
    }
    if (!r.settled) { timer = setTimeout(check, 60); return; }
    if (r.text === last && !missing) return;
    missing = false;
    last = r.text;
    send({ text: r.text });
  }

  function stop() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (file) fs.unwatchFile(file, check);
    file = null;
    last = null;
    missing = false;
  }

  /* text verilirse önce dosyaya yazılır. Dönüş: { ok, name, text } ya da { ok:false, error } */
  function start(p, text) {
    stop();
    try {
      if (typeof text === 'string') fs.writeFileSync(p, text, 'utf-8');
      last = readNow(p).text;
    } catch (err) {
      last = null;
      return { ok: false, error: err.message };
    }
    file = p;
    fs.watchFile(p, { interval: interval || EVERY_MS, persistent: false }, check);
    return { ok: true, name: path.basename(p), text: last };
  }

  return { start, stop, check, watching: () => file };
}

module.exports = { createWatcher, MAX };
