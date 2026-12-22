/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* İKİ SAHNE ARASI (#448): iki sahnenin arasındaki görünüm.
   - Sayılar ve renkler (#rrggbb) orantılı ilerler; açma/kapama, tür, metin ve dosya gibi
     sayı olmayan alanlar tam ortada değişir.
   - Katman, efekt ve öğe listeleri: aynı kimlik, yoksa aynı tür sırayla eşleşir. Eşi
     olmayan öğe ortada gelir ya da gider.
   - p = 0 birinci sahnenin, p = 1 ikincinin birebir kendisi. */
(function () {
  const HEX = /^#[0-9a-f]{6}$/i;
  /* Ayarın adım sayan tam sayı olduğu şemadan; şemada yoksa adından. Hız gibi tam sayı
     girilmiş ondalıklı ayarlar yuvarlanırsa sıçrayarak ilerlerdi. */
  const COUNTS = /(count|cols|rows|sides|segments|steps|size|resolution|points|index|seed|octaves|copies)$/i;
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  function mixHex(a, b, p) {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    let out = 0;
    for (const s of [16, 8, 0]) out = out * 256 + Math.round(((x >> s) & 255) * (1 - p) + ((y >> s) & 255) * p);
    return '#' + out.toString(16).padStart(6, '0');
  }
  function whole(path, a, b, schema) {
    if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
    const rel = path.replace(/^layers\.settings\./, '');
    const row = schema && schema.rangeFor ? schema.rangeFor(rel) : null;
    return row ? !!row.int || Array.isArray(row.steps) : COUNTS.test(rel);
  }
  const kindOf = (o) => [o.kind, o.type, o.presetId, o.source, o.target].join('|');

  function list(a, b, p, path, schema) {
    const lead = p < 0.5 ? a : b, other = p < 0.5 ? b : a;
    if (!lead.every(isObj) || !other.every(isObj)) {
      return a.length === b.length ? a.map((v, i) => mix(v, b[i], p, path, schema)) : clone(lead);
    }
    const free = new Set(other);
    const pair = new Map();
    const take = (x, test) => { for (const y of free) if (test(y)) { free.delete(y); pair.set(x, y); return; } };
    for (const x of lead) if (x.id != null) take(x, (y) => y.id === x.id && kindOf(y) === kindOf(x));
    for (const x of lead) if (!pair.has(x)) take(x, (y) => kindOf(y) === kindOf(x));
    return lead.map((x) => {
      const y = pair.get(x);
      if (!y) return clone(x);
      const m = p < 0.5 ? mix(x, y, p, path, schema) : mix(y, x, p, path, schema);
      // Kimlik iki yarıda da öndeki sahneninki: grup ve bağlar onu gösteriyor
      if (x.id === undefined) delete m.id; else m.id = x.id;
      return m;
    });
  }

  function mix(a, b, p, path, schema) {
    if (typeof a === 'number' && typeof b === 'number') {
      const v = a + (b - a) * p;
      return whole(path, a, b, schema) ? Math.round(v) : v;
    }
    if (typeof a === 'string' && typeof b === 'string' && HEX.test(a) && HEX.test(b)) return mixHex(a, b, p);
    if (Array.isArray(a) && Array.isArray(b)) return list(a, b, p, path, schema);
    if (isObj(a) && isObj(b)) {
      const out = {};
      const lead = p < 0.5 ? a : b;
      for (const k of new Set(Object.keys(a).concat(Object.keys(b)))) {
        const both = Object.prototype.hasOwnProperty.call(a, k) && Object.prototype.hasOwnProperty.call(b, k);
        if (both) out[k] = mix(a[k], b[k], p, path ? path + '.' + k : k, schema);
        else if (Object.prototype.hasOwnProperty.call(lead, k)) out[k] = clone(lead[k]);
      }
      return out;
    }
    return clone(p < 0.5 ? a : b);
  }

  function morph(a, b, p, schema) {
    const u = Math.max(0, Math.min(1, Number(p) || 0));
    if (u === 0 || u === 1) return clone(u ? b : a);
    return mix(a, b, u, '', schema);
  }

  const api = { morph };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVSceneMorph = api;
})();
