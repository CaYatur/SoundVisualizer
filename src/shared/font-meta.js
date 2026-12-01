/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ BİLGİSİ (#1176) — saf çözümleyici, DOM ve dosya sistemi yok.

   Bir yazı tipi dosyasının imzasını denetler ve ad tablosundan aile, stil ve
   tam adı, OS/2 tablosundan ağırlığı ve eğikliği, fvar tablosundan değişken
   eksenleri okur. Kapsam:
     - TTF / OTF (sfnt): doğrudan.
     - TTC (koleksiyon): her yüz ayrı (yalnız sistem listesi; içe aktarma kabul etmez).
     - WOFF: tablolar zlib ile sıkışık olabilir; `opts.inflate(buf)` verilir.
     - WOFF2: tablo akışı Brotli; `opts.brotli(buf)` verilir. Koleksiyon
       (ttcf) WOFF2 okunmaz, dosya adı kullanılır.
   Okuma bir `reader(offset, length) → Uint8Array` üzerinden yapılır: sistem
   taramasında 20 MB'lık bir yazı tipinin yalnız birkaç kilobaytı okunur.
   Bozuk ya da eksik veri istisna atmaz; null ya da boş yüz listesi döner. */
(function () {
  const MAX_BYTES = 32 * 1024 * 1024;
  const IMPORT_EXT = ['.ttf', '.otf', '.woff', '.woff2'];
  const SYSTEM_EXT = ['.ttf', '.otf', '.ttc', '.otc'];
  const GENERIC = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', '-apple-system'];

  // WOFF2 bilinen tablo etiketleri (dizin bayrağının alt 6 biti)
  const W2_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];

  const u16 = (b, o) => (o + 2 <= b.length ? (b[o] << 8) | b[o + 1] : 0);
  const u32 = (b, o) => (o + 4 <= b.length ? ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3] : 0);
  const i32 = (b, o) => (o + 4 <= b.length ? (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3] : 0);
  const tag = (b, o) => String.fromCharCode(b[o] || 0, b[o + 1] || 0, b[o + 2] || 0, b[o + 3] || 0);
  const fixed = (b, o) => Math.round((i32(b, o) / 65536) * 1000) / 1000;

  /* İlk dört bayttan biçim. Uzantıya güvenilmez (yeniden adlandırılmış dosya). */
  function kindOf(head) {
    const b = head || [];
    if (b.length < 4) return '';
    const t = tag(b, 0);
    if (u32(b, 0) === 0x00010000 || t === 'true') return 'ttf';
    if (t === 'OTTO') return 'otf';
    if (t === 'wOFF') return 'woff';
    if (t === 'wOF2') return 'woff2';
    if (t === 'ttcf') return 'ttc';
    return '';
  }

  /* İçe aktarma denetimi: imza, boyut, uzantı. Döner { ok, kind } ya da { error }. */
  function validate(head, size, name) {
    const n = Number(size);
    if (!(n > 12)) return { error: 'EMPTY' };
    if (n > MAX_BYTES) return { error: 'TOO_BIG', max: MAX_BYTES };
    const k = kindOf(head);
    if (!k) return { error: 'NOT_FONT' };
    if (k === 'ttc') return { error: 'COLLECTION' };
    const ext = extOf(name);
    if (ext && IMPORT_EXT.indexOf(ext) < 0) return { error: 'BAD_EXT' };
    return { ok: true, kind: k };
  }

  function extOf(name) {
    const m = /(\.[a-z0-9]+)$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  }

  function utf16be(b, o, len) {
    let s = '';
    for (let i = 0; i + 1 < len; i += 2) s += String.fromCharCode(u16(b, o + i));
    return s;
  }
  function latin1(b, o, len) {
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(b[o + i] || 0);
    return s;
  }
  const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);

  /* Ad tablosu: Windows/Unicode İngilizce önce, sonra her Windows/Unicode dili, sonra Mac Roman. */
  function parseName(b) {
    if (!b || b.length < 6) return {};
    const count = u16(b, 2);
    const strOff = u16(b, 4);
    const best = {};
    for (let i = 0; i < count; i++) {
      const r = 6 + i * 12;
      if (r + 12 > b.length) break;
      const pid = u16(b, r);
      const eid = u16(b, r + 2);
      const lang = u16(b, r + 4);
      const nid = u16(b, r + 6);
      const len = u16(b, r + 8);
      const off = strOff + u16(b, r + 10);
      if ([1, 2, 4, 16, 17].indexOf(nid) < 0 || off + len > b.length) continue;
      let rank = 0;
      let text = '';
      if (pid === 3 && (eid === 1 || eid === 10)) { rank = lang === 0x0409 ? 4 : 3; text = utf16be(b, off, len); }
      else if (pid === 0) { rank = 3; text = utf16be(b, off, len); }
      else if (pid === 1 && eid === 0) { rank = lang === 0 ? 2 : 1; text = latin1(b, off, len); }
      else continue;
      text = clean(text);
      if (!text) continue;
      if (!best[nid] || best[nid].rank < rank) best[nid] = { rank, text };
    }
    const get = (id) => (best[id] ? best[id].text : '');
    return { family: get(16) || get(1), style: get(17) || get(2), full: get(4) };
  }

  function parseOS2(b) {
    if (!b || b.length < 64) return {};
    const w = u16(b, 4);
    const sel = u16(b, 62);
    // fsType: yazı tipinin kendi bildirdiği gömme izni (0x0002 = kısıtlı lisans)
    return { weight: w >= 1 && w <= 1000 ? w : 0, italic: !!(sel & 1) || !!(sel & 0x200), fsType: u16(b, 8) };
  }

  function parseFvar(b) {
    if (!b || b.length < 16) return [];
    const axesAt = u16(b, 4);
    const n = Math.min(16, u16(b, 8));
    const size = u16(b, 10) || 20;
    const out = [];
    for (let i = 0; i < n; i++) {
      const o = axesAt + i * size;
      if (o + 20 > b.length) break;
      out.push({ tag: tag(b, o), min: fixed(b, o + 4), def: fixed(b, o + 8), max: fixed(b, o + 12) });
    }
    return out;
  }

  /* Yüz kaydı: aile, stil, tam ad, ağırlık (100..900; değişken yazı tipinde
     eksen aralığı), eğiklik, eksenler. */
  function makeFace(tables) {
    const nm = parseName(tables.name);
    const os = parseOS2(tables['OS/2']);
    const axes = parseFvar(tables.fvar);
    const wght = axes.find((a) => a.tag === 'wght') || null;
    const styleLow = String(nm.style || '').toLowerCase();
    let weight = os.weight || 0;
    if (!weight) weight = /bold/.test(styleLow) ? 700 : /light/.test(styleLow) ? 300 : 400;
    return {
      family: nm.family || '',
      style: nm.style || '',
      full: nm.full || '',
      weight,
      weightMin: wght ? Math.max(1, Math.round(wght.min)) : weight,
      weightMax: wght ? Math.min(1000, Math.round(wght.max)) : weight,
      italic: os.italic === true || /italic|oblique/.test(styleLow),
      variable: axes.length > 0,
      axes,
      fsType: os.fsType || 0,
    };
  }

  // Okuyucu: (offset, length) → Uint8Array (eksik okumada kısa dizi)
  function bytesReader(buf) {
    return (o, n) => (o >= 0 && o < buf.length ? buf.subarray(o, Math.min(buf.length, o + n)) : new Uint8Array(0));
  }

  const WANT = ['name', 'OS/2', 'fvar'];

  function sfntFace(read, base) {
    const head = read(base, 12);
    if (head.length < 12) return null;
    const n = Math.min(512, u16(head, 4));
    const dir = read(base + 12, n * 16);
    const tables = {};
    for (let i = 0; i < n; i++) {
      const r = i * 16;
      if (r + 16 > dir.length) break;
      const t = tag(dir, r);
      if (WANT.indexOf(t) < 0) continue;
      const off = u32(dir, r + 8);
      const len = Math.min(u32(dir, r + 12), 4 * 1024 * 1024);
      tables[t] = read(off, len);
    }
    if (!tables.name) return null;
    return makeFace(tables);
  }

  function woffFace(read, opts) {
    const h = read(0, 44);
    const n = Math.min(512, u16(h, 12));
    const dir = read(44, n * 20);
    const tables = {};
    for (let i = 0; i < n; i++) {
      const r = i * 20;
      if (r + 20 > dir.length) break;
      const t = tag(dir, r);
      if (WANT.indexOf(t) < 0) continue;
      const off = u32(dir, r + 4);
      const comp = u32(dir, r + 8);
      const orig = u32(dir, r + 12);
      if (orig > 4 * 1024 * 1024) continue;
      const raw = read(off, comp);
      if (comp < orig) {
        if (!opts || typeof opts.inflate !== 'function') continue;
        try { tables[t] = opts.inflate(raw); } catch { continue; }
      } else tables[t] = raw;
    }
    return tables.name ? makeFace(tables) : null;
  }

  // WOFF2 UIntBase128 (en çok 5 bayt, baştaki sıfır yasak)
  function base128(b, pos) {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      if (pos.i >= b.length) return -1;
      const x = b[pos.i++];
      if (i === 0 && x === 0x80) return -1;
      if (v & 0xfe000000) return -1;
      v = (v * 128) + (x & 0x7f);
      if (!(x & 0x80)) return v;
    }
    return -1;
  }

  function woff2Face(buf, opts) {
    if (!opts || typeof opts.brotli !== 'function' || buf.length < 48) return null;
    if (tag(buf, 4) === 'ttcf') return null;
    const n = Math.min(512, u16(buf, 12));
    const compLen = u32(buf, 20);
    const pos = { i: 48 };
    const dir = [];
    for (let k = 0; k < n; k++) {
      if (pos.i >= buf.length) return null;
      const flags = buf[pos.i++];
      let t;
      if ((flags & 0x3f) === 0x3f) { t = tag(buf, pos.i); pos.i += 4; } else t = W2_TAGS[flags & 0x3f];
      const ver = (flags >> 6) & 3;
      const orig = base128(buf, pos);
      if (orig < 0) return null;
      let len = orig;
      const transformed = (t === 'glyf' || t === 'loca') ? ver === 0 : ver !== 0;
      if (transformed) { len = base128(buf, pos); if (len < 0) return null; }
      dir.push({ t, len });
    }
    let data;
    try { data = opts.brotli(buf.subarray(pos.i, pos.i + compLen)); } catch { return null; }
    if (!data) return null;
    const tables = {};
    let at = 0;
    for (const d of dir) {
      if (WANT.indexOf(d.t) >= 0 && at + d.len <= data.length) tables[d.t] = data.subarray(at, at + d.len);
      at += d.len;
    }
    return tables.name ? makeFace(tables) : null;
  }

  /* Bir dosyanın yüzleri. `src`: bayt dizisi ya da { read(o, n), size }.
     Döner: [yüz, …] (TTC'de birden çok), okunamazsa []. */
  function faces(src, opts) {
    let read;
    let whole = null;
    if (src && typeof src.read === 'function') read = src.read;
    else if (src && typeof src.length === 'number') { whole = src; read = bytesReader(src); }
    else return [];
    try {
      const k = kindOf(read(0, 4));
      if (k === 'ttf' || k === 'otf') { const f = sfntFace(read, 0); return f ? [f] : []; }
      if (k === 'woff') { const f = woffFace(read, opts); return f ? [f] : []; }
      if (k === 'woff2') {
        const all = whole || (src.size > 0 && src.size <= MAX_BYTES ? read(0, src.size) : null);
        const f = all ? woff2Face(all, opts) : null;
        return f ? [f] : [];
      }
      if (k === 'ttc') {
        const h = read(0, 12);
        const num = Math.min(64, u32(h, 8));
        const offs = read(12, num * 4);
        const out = [];
        for (let i = 0; i < num; i++) {
          const f = sfntFace(read, u32(offs, i * 4));
          if (f) out.push(f);
        }
        return out;
      }
    } catch { /* bozuk dosya */ }
    return [];
  }

  /* CSS aile dizisi: içe aktarılan / sistem ailesi tırnaklı, ardından yedek yığın. */
  const FALLBACK = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  function quoteFamily(f) {
    return '"' + String(f || '').replace(/["\\]/g, '').replace(/[\u0000-\u001f]/g, '').slice(0, 100) + '"';
  }
  function cssFamily(family, fallback) {
    const f = String(family || '').trim();
    if (!f) return fallback || FALLBACK;
    if (GENERIC.indexOf(f.toLowerCase()) >= 0) return f;
    return quoteFamily(f) + ', ' + (fallback || FALLBACK);
  }
  /* CSS dizisinin ilk ailesi (tırnaksız); genel aile ise '' */
  function primaryFamily(css) {
    const s = String(css || '').trim();
    if (!s) return '';
    let first;
    const m = /^\s*(["'])(.*?)\1/.exec(s);
    if (m) first = m[2];
    else first = s.split(',')[0].trim();
    return GENERIC.indexOf(first.toLowerCase()) >= 0 ? '' : first;
  }

  /* Yüzleri aileye göre gruplar (seçici): [{ family, faces: [...] }] ada göre sıralı. */
  function groupFamilies(list) {
    const map = new Map();
    for (const f of list || []) {
      if (!f || !f.family) continue;
      const key = f.family.toLowerCase();
      let g = map.get(key);
      if (!g) { g = { family: f.family, faces: [] }; map.set(key, g); }
      g.faces.push(f);
    }
    const out = Array.from(map.values());
    for (const g of out) g.faces.sort((a, b) => (a.weight - b.weight) || (Number(a.italic) - Number(b.italic)));
    out.sort((a, b) => a.family.localeCompare(b.family, 'en', { sensitivity: 'base' }));
    return out;
  }

  /* Ağırlık çözümü: istenen ağırlığa en yakın yüz (CSS yazı tipi eşleme kuralının
     sadeleşmiş hali: 400 altı aşağı, 500 üstü yukarı öncelikli). Değişken yüz
     aralığı kapsıyorsa o yüz. */
  function pickFace(faces, weight, italic) {
    const w = Number(weight) || 400;
    const list = (faces || []).filter((f) => !!f);
    if (!list.length) return null;
    const pool = list.filter((f) => !!f.italic === !!italic);
    const use = pool.length ? pool : list;
    const cover = use.find((f) => f.weightMin <= w && w <= f.weightMax);
    if (cover) return cover;
    let best = null;
    let score = Infinity;
    for (const f of use) {
      const d = f.weight - w;
      // Aynı uzaklıkta 400 altında hafif, üstünde ağır yüz öne geçer
      const s = Math.abs(d) * 2 + ((w < 450 ? d > 0 : d < 0) ? 1 : 0);
      if (s < score) { score = s; best = f; }
    }
    return best;
  }

  /* GENİŞLİK EKSENİ (wdth, #1176). Kanvas genişliği yalnız CSS anahtar sözcükleriyle seçer
     (ctx.fontStretch); her sözcüğün yüzdesi CSS Fonts'taki gibi. Değişken yazı tipinin wdth
     ekseni FontFace'e `stretch: "min% max%"` olarak bildirilir; aralık dışındaki sözcük en
     yakın uca oturur (tarayıcı eşlemesi), seçicide yalnız aralıktakiler gösterilir. */
  const STRETCH = [['ultra-condensed', 50], ['extra-condensed', 62.5], ['condensed', 75], ['semi-condensed', 87.5], ['normal', 100],
    ['semi-expanded', 112.5], ['expanded', 125], ['extra-expanded', 150], ['ultra-expanded', 200]];
  const STRETCH_WORDS = STRETCH.map((s) => s[0]);
  /* Yüzün wdth aralığı [en az, en çok] yüzde; eksen yoksa ya da tek değerliyse null */
  function stretchRange(face) {
    const ax = face && Array.isArray(face.axes) ? face.axes.find((a) => a && a.tag === 'wdth') : null;
    if (!ax) return null;
    const lo = Math.max(25, Math.min(400, Number(ax.min)));
    const hi = Math.max(25, Math.min(400, Number(ax.max)));
    return Number.isFinite(lo) && Number.isFinite(hi) && hi > lo ? [lo, hi] : null;
  }
  /* Aralıktaki anahtar sözcükler (normal her zaman var) */
  function stretchWords(range) {
    if (!range) return ['normal'];
    return STRETCH.filter(([w, p]) => w === 'normal' || (p >= range[0] - 1e-6 && p <= range[1] + 1e-6)).map((s) => s[0]);
  }
  /* Ayardaki değer → geçerli anahtar sözcük */
  const stretchWord = (v) => (STRETCH_WORDS.indexOf(v) >= 0 ? v : 'normal');

  const api = { MAX_BYTES, IMPORT_EXT, SYSTEM_EXT, GENERIC, FALLBACK, STRETCH, kindOf, validate, extOf, faces, parseName, parseOS2, parseFvar, cssFamily, primaryFamily, quoteFamily, groupFamilies, pickFace, stretchRange, stretchWords, stretchWord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVFontMeta = api;
})();
