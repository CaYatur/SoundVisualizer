/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ KİTAPLIĞI VE SİSTEM YAZI TİPLERİ (#1176).

   İçe aktarılan TTF/OTF/WOFF/WOFF2 dosyaları logo ve video kitaplığıyla aynı
   motorla (createLibrary) userData/font-library altına kopyalanır: kimlikle
   okunur, aynı dosya ikinci kez eklenmez (parmak izi), yedek ve gösteri
   paketi kimliği korur. Sahne `text.fontId` ile başvurur; `text.font` CSS aile
   dizisi olarak kalır (eski sürüm aileyi okur, yoksa yedek yığına düşer).

   Sistem yazı tipleri yalnız OKUNUR: işletim sisteminin yazı tipi klasörleri
   taranır, her dosyanın yalnız ad/OS2/fvar tabloları okunur. Dosya içeriği
   hiçbir yere gönderilmez. Sonuç yol + boyut + değişme zamanıyla önbelleğe
   yazılır; ikinci tarama yalnız değişen dosyaları okur. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const zlib = require('zlib');
const { createLibrary } = require('./logo-library');
const M = require('../shared/font-meta.js');

const lib = createLibrary({
  sniff: (head, size) => !!M.validate(head, size).ok,
  ext: M.IMPORT_EXT,
  mime: { '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2' },
  maxBytes: M.MAX_BYTES,
  idPrefix: 'font',
  kindOf: () => 'font',
});

const OPTS = {
  inflate: (b) => zlib.inflateSync(b, { maxOutputLength: 8 * 1024 * 1024 }),
  brotli: (b) => zlib.brotliDecompressSync(b, { maxOutputLength: 64 * 1024 * 1024 }),
};

function fileReader(file) {
  const fd = fs.openSync(file, 'r');
  const size = fs.fstatSync(fd).size;
  const read = (o, n) => {
    const len = Math.max(0, Math.min(n, size - o));
    const b = Buffer.alloc(len);
    if (len) fs.readSync(fd, b, 0, len, o);
    return b;
  };
  return { fd, size, read };
}

/* Bir dosyanın yüzleri; okunamazsa []. */
function facesOfFile(file) {
  let r = null;
  try {
    r = fileReader(file);
    return M.faces({ read: r.read, size: r.size }, OPTS);
  } catch {
    return [];
  } finally {
    if (r) try { fs.closeSync(r.fd); } catch { /* kapalı */ }
  }
}

// Kitaplık öğesinin yüz bilgisi: dosya ve boyutla önbellekte
const metaCache = new Map();
function libraryFace(dir, id) {
  const info = lib.fileInfo(dir, id);
  if (!info || !info.file) return null;
  const key = info.file + '|' + info.size;
  if (metaCache.has(key)) return metaCache.get(key);
  const f = facesOfFile(info.file)[0] || null;
  metaCache.set(key, f);
  return f;
}

/* Kitaplık listesi yüz bilgisiyle. Ad tablosu okunamazsa dosya adı aile olur. */
function listFonts(dir) {
  return lib.list(dir).map((it) => {
    const f = libraryFace(dir, it.id);
    return Object.assign({}, it, {
      family: (f && f.family) || it.name || it.id,
      style: (f && f.style) || '',
      full: (f && f.full) || '',
      weight: f ? f.weight : 400,
      weightMin: f ? f.weightMin : 400,
      weightMax: f ? f.weightMax : 400,
      italic: !!(f && f.italic),
      variable: !!(f && f.variable),
      axes: f ? f.axes : [],
      source: 'library',
    });
  });
}

/* İşletim sisteminin yazı tipi klasörleri (yalnız okunur). */
function systemFontDirs(platform, env, home) {
  const e = env || {};
  const h = home || '';
  if (platform === 'win32') {
    const win = e.WINDIR || e.SystemRoot || 'C:\\Windows';
    const out = [path.win32.join(win, 'Fonts')];
    if (e.LOCALAPPDATA) out.push(path.win32.join(e.LOCALAPPDATA, 'Microsoft', 'Windows', 'Fonts'));
    return out;
  }
  if (platform === 'darwin') {
    return ['/System/Library/Fonts', '/System/Library/Fonts/Supplemental', '/Library/Fonts', h ? path.posix.join(h, 'Library', 'Fonts') : ''].filter(Boolean);
  }
  const out = ['/usr/share/fonts', '/usr/local/share/fonts'];
  if (h) out.push(path.posix.join(h, '.fonts'), path.posix.join(h, '.local', 'share', 'fonts'));
  if (e.XDG_DATA_HOME) out.push(path.posix.join(e.XDG_DATA_HOME, 'fonts'));
  return out;
}

async function walk(dir, depth, out, limit) {
  if (depth < 0 || out.length >= limit) return;
  let ents;
  try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const d of ents) {
    if (out.length >= limit) return;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) await walk(p, depth - 1, out, limit);
    else if (d.isFile() && M.SYSTEM_EXT.indexOf(M.extOf(d.name)) >= 0) out.push(p);
  }
}

let sysMem = null; // { at, faces }
let sysRun = null;

/* Sistem yazı tiplerini tara. cachePath: önbellek dosyası (JSON). Olay
   döngüsü her 8 dosyada bir serbest bırakılır. Ölçülen (docs/BENCHMARKS.md):
   1.098 yüzde ilk tarama ~340 ms, önbellek dosyasından ~155 ms. Döner: { faces, files, ms } */
async function scanSystemFonts(opts) {
  const o = opts || {};
  if (sysMem && !o.refresh) return sysMem;
  if (sysRun) return sysRun;
  sysRun = (async () => {
    const t0 = Date.now();
    let cache = {};
    if (o.cachePath && !o.refresh) {
      // v2: yüzde fsType ve eksenler de var; eski önbellek bir kez yeniden okunur
      try { const j = JSON.parse(await fs.promises.readFile(o.cachePath, 'utf8')); cache = (j && j.v === 2 && j.files) || {}; } catch { cache = {}; }
    }
    const dirs = o.dirs || systemFontDirs(process.platform, process.env, os.homedir());
    const files = [];
    for (const d of dirs) await walk(d, 4, files, 6000);
    const next = {};
    const faces = [];
    let i = 0;
    for (const file of files) {
      let st;
      try { st = await fs.promises.stat(file); } catch { continue; }
      const key = st.size + ':' + Math.round(st.mtimeMs);
      let fc = cache[file] && cache[file].k === key ? cache[file].f : null;
      if (!fc) fc = facesOfFile(file).map((f) => ({ family: f.family, style: f.style, weight: f.weight, weightMin: f.weightMin, weightMax: f.weightMax, italic: f.italic, variable: f.variable, axes: f.axes || [], fsType: f.fsType || 0 }));
      next[file] = { k: key, f: fc };
      // Yol ana süreçte kalır (telefona gidecek dosyayı bulmak için); arayüze gönderilmez (main.js)
      for (const f of fc) if (f && f.family) faces.push(Object.assign({ source: 'system', file }, f));
      if (++i % 8 === 0) await new Promise((r) => setImmediate(r));
    }
    if (o.cachePath) {
      try { await fs.promises.writeFile(o.cachePath, JSON.stringify({ v: 2, files: next }), 'utf8'); } catch { /* yazılamadı: bir dahaki sefere yeniden okunur */ }
    }
    sysMem = { faces, files: files.length, ms: Date.now() - t0, at: Date.now() };
    return sysMem;
  })();
  try { return await sysRun; } finally { sysRun = null; }
}

/* Sahnelerin kullandığı yazı tipi kimlikleri (silme uyarısı, yedek). Her
   `fontId` alanı sayılır: metin, Çalan Parça, katman ayarları, sahneler,
   çizelge klip kopyaları. Derinlik sınırlı; döngüye karşı görülenler atlanır. */
function usedFontIds(root, out) {
  const ids = out || new Set();
  const seen = new Set();
  const visit = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 14 || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { for (const x of v) visit(x, depth + 1); return; }
    for (const k of Object.keys(v)) {
      const x = v[k];
      if (k === 'fontId' && typeof x === 'string' && x) ids.add(x);
      else if (x && typeof x === 'object') visit(x, depth + 1);
    }
  };
  visit(root, 0);
  return ids;
}

module.exports = Object.assign({}, lib, {
  listFonts,
  libraryFace,
  facesOfFile,
  systemFontDirs,
  scanSystemFonts,
  usedFontIds,
  _resetSystemCache: () => { sysMem = null; },
});
