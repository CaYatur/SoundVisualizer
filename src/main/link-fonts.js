/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* BİLGİSAYARDAN TELEFONA YAZI TİPİ (#1176; docs/PHONE-LINK.md "Fonts").

   Sahnedeki metin kitaplık yazı tipini kimlikle (`fontId`) ve CSS ailesiyle anar. Dosya PC'de;
   telefon ailenin yüzlerini bilmeden çizemez, yedek aileye düşer. İki işlem:

     - `font.list { families? }`: kitaplığın (ve yedek makinede paket katmanının) yüzleri, yalnız
       yüz bilgisi: kimlik, aile, kalınlık aralığı, eğiklik, boyut, uzantı. Yol gönderilmez.
       `families` verilirse, kitaplıkta olmayan o ailelerin PC'ye KURULU (sistem) yüzleri de
       eklenir: metin sistem yazı tipiyle seçildiyse kimliği yoktur, yalnız CSS ailesi vardır.
       Sistem yüzünün kimliği yolundan türetilir (`sys-…`); yalnız .ttf/.otf ve yazı tipinin
       kendi gömme izni kısıtlı (OS/2 fsType 0x0002) değilse.
     - `font.fetch { id, at }`: dosya parça parça (en çok 256 KB, base64), video ile aynı biçim.

   Kurallar: yalnız listedeki kimlik okunur (yol telefondan GELMEZ), yalnız yazı tipi uzantıları,
   en çok 32 MB (kitaplığın kendi sınırı). Dosya parça başına yeniden okunmasın diye son okunan
   yazı tipi kısa süre bellekte kalır. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CHUNK_MAX = 256 * 1024;
const SIZE_MAX = 32 * 1024 * 1024;
const FONT_EXT = ['.ttf', '.otf', '.woff', '.woff2'];
const SYSTEM_EXT = ['.ttf', '.otf']; // .ttc/.otc koleksiyonu FontFace tek dosya olarak açamaz
const FS_RESTRICTED = 0x0002;
const FAMILIES_MAX = 16;
const KEEP_MS = 20000;
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

function err(code) { return Object.assign(new Error(code), { code }); }
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
// toLocaleLowerCase değil: Türkçe yerelde I → ı olur, aile adı eşleşmez
const fold = (s) => String(s || '').trim().toLowerCase();
const sysId = (file) => 'sys-' + crypto.createHash('sha1').update(fold(file)).digest('hex').slice(0, 24);

/* İstenen aileler: en çok 16, boş ve 100 karakterden uzun olan atlanır */
function wantedFamilies(v) {
  const out = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    const f = fold(x);
    if (f && f.length <= 100) out.add(f);
    if (out.size >= FAMILIES_MAX) break;
  }
  return out;
}

function createLinkFonts(opts) {
  const o = opts || {};
  const faces = typeof o.faces === 'function' ? o.faces : () => []; // fontFacesForShow
  const bytes = typeof o.bytes === 'function' ? o.bytes : async () => null; // fontBytesForShow
  const system = typeof o.system === 'function' ? o.system : null; // async → sistem yüzleri (file dahil)
  const now = typeof o.now === 'function' ? o.now : () => Date.now();
  let cache = null; // { id, buf, at }
  const sysFiles = new Map(); // listede verilen sistem kimliği → { file, ext }

  const MIME_EXT = { 'font/ttf': '.ttf', 'font/otf': '.otf', 'font/woff': '.woff', 'font/woff2': '.woff2' };
  const extOf = (f) => {
    if (f && MIME_EXT[f.mime]) return MIME_EXT[f.mime];
    const e = path.extname(String((f && (f.file || f.name)) || '')).toLowerCase();
    return FONT_EXT.indexOf(e) >= 0 ? e : '';
  };

  function item(f, id, size, ext) {
    return {
      id,
      name: String(f.name || '').slice(0, 120),
      family: String(f.family || f.name || id).slice(0, 120),
      style: String(f.style || '').slice(0, 60),
      weight: num(f.weight, 400),
      weightMin: num(f.weightMin, num(f.weight, 400)),
      weightMax: num(f.weightMax, num(f.weight, 400)),
      italic: !!f.italic,
      variable: !!f.variable,
      size: Math.max(0, num(size, 0)),
      ext,
      // Değişken eksenler (wght, wdth…): telefonun kalınlık ve genişlik seçimi için
      axes: (Array.isArray(f.axes) ? f.axes : []).filter((a) => a && /^[A-Za-z0-9 ]{4}$/.test(String(a.tag || '')))
        .slice(0, 16).map((a) => ({ tag: String(a.tag), min: num(a.min, 0), def: num(a.def, 0), max: num(a.max, 0) })),
    };
  }

  function libraryItems() {
    const out = [];
    const seen = new Set();
    for (const f of faces() || []) {
      if (!f || typeof f.id !== 'string' || !ID_RE.test(f.id) || seen.has(f.id)) continue;
      seen.add(f.id);
      out.push(item(f, f.id, f.size, extOf(f)));
    }
    return out;
  }

  /* Kitaplıkta olmayan istenen ailelerin kurulu yüzleri */
  async function systemItems(want, libFamilies) {
    const out = [];
    if (!system || !want.size) return out;
    let all = [];
    try { all = (await system()) || []; } catch { return out; }
    const seen = new Set();
    for (const f of all) {
      if (!f || !f.file || !want.has(fold(f.family)) || libFamilies.has(fold(f.family))) continue;
      const ext = path.extname(String(f.file)).toLowerCase();
      if (SYSTEM_EXT.indexOf(ext) < 0 || (num(f.fsType, 0) & FS_RESTRICTED)) continue;
      const id = sysId(f.file);
      if (seen.has(id)) continue;
      let st = null;
      try { st = await fs.promises.stat(f.file); } catch { continue; }
      if (!st.isFile() || !st.size || st.size > SIZE_MAX) continue;
      seen.add(id);
      sysFiles.set(id, { file: String(f.file), ext });
      out.push(item(Object.assign({}, f, { name: path.basename(String(f.file)) }), id, st.size, ext));
    }
    return out;
  }

  /* font.list { families? } → { items: [{ id, family, style, weight, weightMin, weightMax, italic, variable, size, ext, name, axes }] } */
  async function list(args) {
    const items = libraryItems();
    const want = wantedFamilies(args && args.families);
    const libFamilies = new Set(items.map((f) => fold(f.family)));
    return { items: items.concat(await systemItems(want, libFamilies)) };
  }

  async function load(id) {
    const t = now();
    if (cache && cache.id === id && t - cache.at < KEEP_MS) { cache.at = t; return cache.buf; }
    let buf = null;
    const sys = sysFiles.get(id);
    if (sys) {
      try { buf = await fs.promises.readFile(sys.file); } catch { buf = null; }
    } else {
      const r = await bytes(id);
      buf = r && (Buffer.isBuffer(r.buf) ? r.buf : (Buffer.isBuffer(r) ? r : null));
    }
    if (!buf) throw err('no-file');
    cache = { id, buf, at: t };
    return buf;
  }

  /* font.fetch { id, at } → { id, size, at, data, done, ext } */
  async function fetch(args) {
    const a = args || {};
    const id = typeof a.id === 'string' ? a.id : '';
    if (!ID_RE.test(id)) throw err('bad-args');
    const sys = sysFiles.get(id);
    const known = sys ? { ext: sys.ext } : libraryItems().find((f) => f.id === id);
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

module.exports = { createLinkFonts, CHUNK_MAX, SIZE_MAX, FONT_EXT, SYSTEM_EXT };
