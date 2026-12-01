/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* BİLGİSAYARDAN TELEFONA YAZI TİPİ (#1176; docs/PHONE-LINK.md "Fonts").

   Sahnedeki metin kitaplık yazı tipini kimlikle (`fontId`) ve CSS ailesiyle anar. Dosya PC'nin
   kitaplığında; telefon ailenin yüzlerini bilmeden çizemez, yedek aileye düşer. İki işlem:

     - `font.list`: kitaplığın (ve yedek makinede paket katmanının) yüzleri, yalnız yüz bilgisi:
       kimlik, aile, kalınlık aralığı, eğiklik, boyut, uzantı. Yol gönderilmez.
     - `font.fetch { id, at }`: dosya parça parça (en çok 256 KB, base64), video ile aynı biçim.

   Kurallar: yalnız listedeki kimlik okunur (yol telefondan GELMEZ), yalnız yazı tipi uzantıları,
   en çok 32 MB (kitaplığın kendi sınırı). Dosya parça başına yeniden okunmasın diye son okunan
   yazı tipi kısa süre bellekte kalır. */

const path = require('path');

const CHUNK_MAX = 256 * 1024;
const SIZE_MAX = 32 * 1024 * 1024;
const FONT_EXT = ['.ttf', '.otf', '.woff', '.woff2'];
const KEEP_MS = 20000;
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

function err(code) { return Object.assign(new Error(code), { code }); }
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

function createLinkFonts(opts) {
  const o = opts || {};
  const faces = typeof o.faces === 'function' ? o.faces : () => []; // fontFacesForShow
  const bytes = typeof o.bytes === 'function' ? o.bytes : async () => null; // fontBytesForShow
  const now = typeof o.now === 'function' ? o.now : () => Date.now();
  let cache = null; // { id, buf, at }

  const MIME_EXT = { 'font/ttf': '.ttf', 'font/otf': '.otf', 'font/woff': '.woff', 'font/woff2': '.woff2' };
  const extOf = (f) => {
    if (f && MIME_EXT[f.mime]) return MIME_EXT[f.mime];
    const e = path.extname(String((f && (f.file || f.name)) || '')).toLowerCase();
    return FONT_EXT.indexOf(e) >= 0 ? e : '';
  };

  /* font.list → { items: [{ id, family, style, weight, weightMin, weightMax, italic, variable, size, ext, name }] } */
  function list() {
    const out = [];
    const seen = new Set();
    for (const f of faces() || []) {
      if (!f || typeof f.id !== 'string' || !ID_RE.test(f.id) || seen.has(f.id)) continue;
      seen.add(f.id);
      out.push({
        id: f.id,
        name: String(f.name || '').slice(0, 120),
        family: String(f.family || f.name || f.id).slice(0, 120),
        style: String(f.style || '').slice(0, 60),
        weight: num(f.weight, 400),
        weightMin: num(f.weightMin, num(f.weight, 400)),
        weightMax: num(f.weightMax, num(f.weight, 400)),
        italic: !!f.italic,
        variable: !!f.variable,
        size: Math.max(0, num(f.size, 0)),
        ext: extOf(f),
        // Değişken eksenler (wght, wdth…): telefonun kalınlık ve genişlik seçimi için
        axes: (Array.isArray(f.axes) ? f.axes : []).filter((a) => a && /^[A-Za-z0-9 ]{4}$/.test(String(a.tag || '')))
          .slice(0, 16).map((a) => ({ tag: String(a.tag), min: num(a.min, 0), def: num(a.def, 0), max: num(a.max, 0) })),
      });
    }
    return { items: out };
  }

  async function load(id) {
    const t = now();
    if (cache && cache.id === id && t - cache.at < KEEP_MS) { cache.at = t; return cache.buf; }
    const r = await bytes(id);
    const buf = r && (Buffer.isBuffer(r.buf) ? r.buf : (Buffer.isBuffer(r) ? r : null));
    if (!buf) throw err('no-file');
    cache = { id, buf, at: t };
    return buf;
  }

  /* font.fetch { id, at } → { id, size, at, data, done, ext } */
  async function fetch(args) {
    const a = args || {};
    const id = typeof a.id === 'string' ? a.id : '';
    if (!ID_RE.test(id)) throw err('bad-args');
    const known = list().items.find((f) => f.id === id);
    if (!known) throw err('no-file');
    const buf = await load(id);
    if (!buf.length || buf.length > SIZE_MAX) throw err('too-big');
    const at = Number.isInteger(a.at) && a.at >= 0 ? a.at : 0;
    if (at > buf.length) throw err('bad-args');
    const part = buf.subarray(at, Math.min(buf.length, at + CHUNK_MAX));
    const done = at + part.length >= buf.length;
    if (done && cache && cache.id === id) cache = null;
    return { id, size: buf.length, at, data: part.toString('base64'), done, ext: known.ext };
  }

  return { list, fetch };
}

module.exports = { createLinkFonts, CHUNK_MAX, SIZE_MAX, FONT_EXT };
