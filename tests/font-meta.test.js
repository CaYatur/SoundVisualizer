/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAZI TİPİ BİLGİSİ (#1176): imza ve boyut denetimi, ad / OS/2 / fvar okuma
   (TTF, OTF, TTC, WOFF, WOFF2), CSS aile dizisi, aile gruplama ve ağırlık
   çözümü. Yazı tipi dosyası depoya girmez: baytlar testte üretilir. */
const test = require('node:test');
const assert = require('node:assert');
const zlib = require('node:zlib');
const M = require('../src/shared/font-meta.js');

const be16 = (v) => { const b = Buffer.alloc(2); b.writeUInt16BE(v & 0xffff); return b; };
const be32 = (v) => { const b = Buffer.alloc(4); b.writeUInt32BE(v >>> 0); return b; };
const fixed = (v) => { const b = Buffer.alloc(4); b.writeInt32BE(Math.round(v * 65536)); return b; };
const utf16 = (s) => { const b = Buffer.alloc(s.length * 2); for (let i = 0; i < s.length; i++) b.writeUInt16BE(s.charCodeAt(i), i * 2); return b; };

function nameTable(names) {
  // names: [[platform, encoding, language, nameId, text]]
  const strs = names.map((n) => (n[0] === 1 ? Buffer.from(n[4], 'latin1') : utf16(n[4])));
  const header = 6 + names.length * 12;
  const recs = [];
  let off = 0;
  names.forEach((n, i) => {
    recs.push(be16(n[0]), be16(n[1]), be16(n[2]), be16(n[3]), be16(strs[i].length), be16(off));
    off += strs[i].length;
  });
  return Buffer.concat([be16(0), be16(names.length), be16(header), ...recs, ...strs]);
}
function os2(weight, italic) {
  const b = Buffer.alloc(78);
  b.writeUInt16BE(weight, 4);
  b.writeUInt16BE(italic ? 1 : 0x40, 62);
  return b;
}
function fvar(axes) {
  const head = Buffer.concat([be16(1), be16(0), be16(16), be16(2), be16(axes.length), be16(20), be16(0), be16(0)]);
  return Buffer.concat([head, ...axes.map((a) => Buffer.concat([Buffer.from(a[0], 'latin1'), fixed(a[1]), fixed(a[2]), fixed(a[3]), be16(0), be16(256)]))]);
}
function sfnt(tables, version) {
  const tags = Object.keys(tables).sort();
  const n = tags.length;
  let off = 12 + n * 16;
  const dir = [];
  const data = [];
  for (const t of tags) {
    const body = tables[t];
    const pad = Buffer.alloc((4 - (body.length % 4)) % 4);
    dir.push(Buffer.from(t, 'latin1'), be32(0), be32(off), be32(body.length));
    data.push(body, pad);
    off += body.length + pad.length;
  }
  return Buffer.concat([version || be32(0x00010000), be16(n), be16(0), be16(0), be16(0), ...dir, ...data]);
}
function font(o) {
  const t = {
    name: nameTable([
      [3, 1, 0x0409, 1, o.legacy || o.family],
      [3, 1, 0x0409, 2, o.style || 'Regular'],
      [3, 1, 0x0409, 4, o.family + ' ' + (o.style || 'Regular')],
      ...(o.typo ? [[3, 1, 0x0409, 16, o.typo]] : []),
      [3, 1, 0x041f, 1, 'TURKCE ' + o.family],
    ]),
    'OS/2': os2(o.weight || 400, !!o.italic),
  };
  if (o.axes) t.fvar = fvar(o.axes);
  return sfnt(t, o.otf ? Buffer.from('OTTO', 'latin1') : undefined);
}
function woff(src, compress) {
  const n = src.readUInt16BE(4);
  const dir = [];
  const data = [];
  let off = 44 + n * 20;
  for (let i = 0; i < n; i++) {
    const r = 12 + i * 16;
    const t = src.subarray(r, r + 4);
    const o = src.readUInt32BE(r + 8);
    const len = src.readUInt32BE(r + 12);
    const raw = src.subarray(o, o + len);
    const body = compress ? zlib.deflateSync(raw) : raw;
    const use = body.length < raw.length ? body : raw;
    const pad = Buffer.alloc((4 - (use.length % 4)) % 4);
    dir.push(t, be32(off), be32(use.length), be32(len), be32(0));
    data.push(use, pad);
    off += use.length + pad.length;
  }
  const head = Buffer.concat([Buffer.from('wOFF', 'latin1'), be32(0x00010000), be32(off), be16(n), be16(0), be32(src.length), be16(1), be16(0), be32(0), be32(0), be32(0), be32(0), be32(0)]);
  return Buffer.concat([head, ...dir, ...data]);
}
function b128(v) {
  const out = [];
  let x = v;
  const parts = [];
  do { parts.unshift(x & 0x7f); x = Math.floor(x / 128); } while (x > 0);
  parts.forEach((p, i) => out.push(i < parts.length - 1 ? p | 0x80 : p));
  return Buffer.from(out);
}
function woff2(src) {
  const known = { 'name': 5, 'OS/2': 6, 'fvar': 47 };
  const n = src.readUInt16BE(4);
  const dir = [];
  const raws = [];
  for (let i = 0; i < n; i++) {
    const r = 12 + i * 16;
    const t = src.toString('latin1', r, r + 4);
    const o = src.readUInt32BE(r + 8);
    const len = src.readUInt32BE(r + 12);
    dir.push(Buffer.from([known[t]]), b128(len));
    raws.push(src.subarray(o, o + len));
  }
  const comp = zlib.brotliCompressSync(Buffer.concat(raws));
  const head = Buffer.concat([Buffer.from('wOF2', 'latin1'), be32(0x00010000), be32(0), be16(n), be16(0), be32(src.length), be32(comp.length), be16(1), be16(0), be32(0), be32(0), be32(0), be32(0), be32(0)]);
  return Buffer.concat([head, ...dir, comp]);
}
function ttc(fonts) {
  // Her yüz kendi sfnt'iyle; ofsetler mutlak olsun diye tablo ofsetleri kaydırılır
  const head = 12 + fonts.length * 4;
  let at = head;
  const offs = [];
  const parts = [];
  for (const f of fonts) {
    const copy = Buffer.from(f);
    const n = copy.readUInt16BE(4);
    for (let i = 0; i < n; i++) copy.writeUInt32BE(copy.readUInt32BE(12 + i * 16 + 8) + at, 12 + i * 16 + 8);
    offs.push(be32(at));
    parts.push(copy);
    at += copy.length;
  }
  return Buffer.concat([Buffer.from('ttcf', 'latin1'), be32(0x00010000), be32(fonts.length), ...offs, ...parts]);
}
const opts = { inflate: (b) => zlib.inflateSync(b), brotli: (b) => zlib.brotliDecompressSync(b) };

test('imza: biçim içerikten, uzantıdan değil; boyut ve koleksiyon reddi', () => {
  const ttf = font({ family: 'Brand' });
  assert.strictEqual(M.kindOf(ttf), 'ttf');
  assert.strictEqual(M.kindOf(font({ family: 'B', otf: true })), 'otf');
  assert.strictEqual(M.kindOf(woff(ttf)), 'woff');
  assert.strictEqual(M.kindOf(woff2(ttf)), 'woff2');
  assert.deepStrictEqual(M.validate(ttf, ttf.length, 'brand.ttf'), { ok: true, kind: 'ttf' });
  // Uzantısı .otf olan TTF kabul (içerik doğru)
  assert.strictEqual(M.validate(ttf, ttf.length, 'brand.otf').ok, true);
  assert.strictEqual(M.validate(Buffer.from('%PDF-1.7 xxxxxx'), 20, 'brand.ttf').error, 'NOT_FONT');
  assert.strictEqual(M.validate(ttf, M.MAX_BYTES + 1, 'big.ttf').error, 'TOO_BIG');
  assert.strictEqual(M.validate(ttf, 4, 'a.ttf').error, 'EMPTY');
  assert.strictEqual(M.validate(ttc([ttf]), 400, 'a.ttc').error, 'COLLECTION');
  assert.strictEqual(M.validate(ttf, ttf.length, 'brand.exe').error, 'BAD_EXT');
});

test('ad tablosu: tipografik aile önce, İngilizce Windows kaydı yerel dilden önce', () => {
  const [f] = M.faces(font({ family: 'Brand Sans', legacy: 'Brand Sans Semibold', typo: 'Brand Sans', style: 'Semibold', weight: 600 }));
  assert.strictEqual(f.family, 'Brand Sans');
  assert.strictEqual(f.style, 'Semibold');
  assert.strictEqual(f.weight, 600);
  assert.strictEqual(f.italic, false);
  assert.strictEqual(f.variable, false);
  const [g] = M.faces(font({ family: 'Serif X', style: 'Bold Italic', weight: 700, italic: true }));
  assert.strictEqual(g.family, 'Serif X');
  assert.strictEqual(g.italic, true);
});

test('değişken yazı tipi: wght ekseni ağırlık aralığını verir', () => {
  const [f] = M.faces(font({ family: 'Var', axes: [['wght', 100, 400, 900], ['wdth', 75, 100, 125]] }));
  assert.strictEqual(f.variable, true);
  assert.strictEqual(f.weightMin, 100);
  assert.strictEqual(f.weightMax, 900);
  assert.deepStrictEqual(f.axes.map((a) => a.tag), ['wght', 'wdth']);
  assert.strictEqual(f.axes[1].max, 125);
});

test('WOFF (sıkışık ve sıkışmamış), WOFF2 ve OTF aynı bilgiyi verir', () => {
  const src = font({ family: 'Web Font', style: 'Light', weight: 300, axes: [['wght', 300, 300, 800]] });
  const want = M.faces(src)[0];
  for (const b of [woff(src, true), woff(src, false), woff2(src)]) {
    const [f] = M.faces(b, opts);
    assert.deepStrictEqual(f, want);
  }
  // Açıcı verilmezse sıkışık tablo okunamaz: boş liste, istisna yok
  assert.deepStrictEqual(M.faces(woff(src, true)), []);
  assert.deepStrictEqual(M.faces(woff2(src)), []);
});

test('TTC: her yüz ayrı; okuyucu yalnız istenen aralıkları okur', () => {
  const a = font({ family: 'Coll', style: 'Regular' });
  const b = font({ family: 'Coll', style: 'Bold', weight: 700 });
  const buf = ttc([a, b]);
  let read = 0;
  const reader = { size: buf.length, read: (o, n) => { read += Math.min(n, buf.length - o); return buf.subarray(o, o + n); } };
  const list = M.faces(reader);
  assert.deepStrictEqual(list.map((f) => f.style), ['Regular', 'Bold']);
  assert.ok(read <= buf.length);
});

test('bozuk veri: kesik dosya, yanlış ofset ve boş girdi istisna atmaz', () => {
  const src = font({ family: 'Cut' });
  for (let n = 0; n < src.length; n += 7) assert.ok(Array.isArray(M.faces(src.subarray(0, n), opts)));
  const bad = Buffer.from(src);
  bad.writeUInt32BE(0xfffffff0, 12 + 8);
  assert.ok(Array.isArray(M.faces(bad)));
  assert.deepStrictEqual(M.faces(null), []);
  assert.deepStrictEqual(M.faces(Buffer.from('wOF2' + 'x'.repeat(60), 'latin1'), opts), []);
});

test('CSS aile dizisi: tırnak, yedek yığın ve ilk aile', () => {
  assert.strictEqual(M.cssFamily('Brand Sans'), '"Brand Sans", ' + M.FALLBACK);
  assert.strictEqual(M.cssFamily('serif'), 'serif');
  assert.strictEqual(M.cssFamily(''), M.FALLBACK);
  assert.strictEqual(M.cssFamily('Kötü"Ad\\'), '"KötüAd", ' + M.FALLBACK);
  assert.strictEqual(M.primaryFamily('"Brand Sans", system-ui, sans-serif'), 'Brand Sans');
  assert.strictEqual(M.primaryFamily('Georgia, "Times New Roman", serif'), 'Georgia');
  assert.strictEqual(M.primaryFamily('system-ui, -apple-system, Segoe UI, Roboto, sans-serif'), '');
  assert.strictEqual(M.primaryFamily(''), '');
});

test('aile gruplama ve ağırlık çözümü', () => {
  const faces = [
    { family: 'B', weight: 700, weightMin: 700, weightMax: 700, italic: false },
    { family: 'b', weight: 400, weightMin: 400, weightMax: 400, italic: false },
    { family: 'B', weight: 400, weightMin: 400, weightMax: 400, italic: true },
    { family: 'A', weight: 400, weightMin: 400, weightMax: 400, italic: false },
  ];
  const g = M.groupFamilies(faces);
  assert.deepStrictEqual(g.map((x) => x.family), ['A', 'B']);
  assert.deepStrictEqual(g[1].faces.map((f) => f.weight + (f.italic ? 'i' : '')), ['400', '400i', '700']);
  const fb = g[1].faces;
  assert.strictEqual(M.pickFace(fb, 800).weight, 700);
  assert.strictEqual(M.pickFace(fb, 300).weight, 400);
  assert.strictEqual(M.pickFace(fb, 400, true).italic, true);
  const v = [{ weight: 400, weightMin: 100, weightMax: 900, italic: false }];
  assert.strictEqual(M.pickFace(v, 650), v[0]);
  assert.strictEqual(M.pickFace([], 400), null);
});
