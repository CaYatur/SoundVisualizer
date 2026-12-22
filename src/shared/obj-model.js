/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* WAVEFRONT OBJ (#333): 3B Geometri'nin "Model" ailesi.
   Dosya yolu saklanmaz: ağ sadeleştirilip sıkıştırılarak sahnenin içine konur (3B LUT ile
   aynı yol), böylece çıkış pencereleri, OBS kaplaması, telefon ve dışa aktarma aynı modeli
   dosyasız çizer. Yalnız konum ve yüz okunur; malzeme ve doku kullanılmaz.
   Normaller konumdan hesaplanır: 45°'den keskin kenar keskin kalır, gerisi yumuşar. */
(function () {
  const MAX_TRIS = 16000;
  const MAX_BYTES = 60 * 1024 * 1024;
  const CREASE = Math.cos(Math.PI / 4);

  // OBJ metni → { pos: [x,y,z,...], tri: [a,b,c,...] }
  function parse(text) {
    const pos = [], tri = [];
    const src = String(text || '').replace(/\\\r?\n/g, ' ');
    for (const raw of src.split('\n')) {
      const c = raw.charCodeAt(0);
      if (c === 118 && (raw[1] === ' ' || raw[1] === '\t')) { // v
        const q = raw.trim().split(/\s+/);
        const x = +q[1], y = +q[2], z = +q[3];
        // Bozuk köşe atılmaz: atılsa sonraki yüzlerin numaraları kayar
        pos.push(Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0, Number.isFinite(z) ? z : 0);
      } else if (c === 102 && (raw[1] === ' ' || raw[1] === '\t')) { // f
        const n = pos.length / 3, face = [];
        for (const w of raw.trim().split(/\s+/).slice(1)) {
          const k = parseInt(w, 10); // "12/3/4" → 12
          const i = k < 0 ? n + k : k - 1;
          if (i >= 0 && i < n) face.push(i);
        }
        for (let i = 2; i < face.length; i++) if (face[0] !== face[i - 1] && face[i - 1] !== face[i] && face[0] !== face[i]) tri.push(face[0], face[i - 1], face[i]);
      }
    }
    return { pos, tri };
  }

  // Kullanılan köşeler, birim kutuya oturtulmuş; aynı hücredeki köşeler birleşir
  function weld(m, cells) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const i of m.tri) for (let k = 0; k < 3; k++) { const v = m.pos[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    if (!(span > 0)) return null;
    const map = new Map(), pos = [], cnt = [], at = new Map();
    const put = (i) => {
      if (at.has(i)) return at.get(i);
      const p = [0, 1, 2].map((k) => (m.pos[i * 3 + k] - (lo[k] + hi[k]) / 2) / span * 2);
      const key = p.map((v) => Math.round(v * cells)).join(',');
      let j = map.get(key);
      if (j === undefined) { j = cnt.length; map.set(key, j); pos.push(0, 0, 0); cnt.push(0); }
      for (let k = 0; k < 3; k++) pos[j * 3 + k] += p[k];
      cnt[j]++;
      at.set(i, j);
      return j;
    };
    const tri = [], seen = new Set();
    for (let t = 0; t < m.tri.length; t += 3) {
      const a = put(m.tri[t]), b = put(m.tri[t + 1]), c = put(m.tri[t + 2]);
      if (a === b || b === c || a === c) continue;
      const key = [a, b, c].sort((x, y) => x - y).join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      tri.push(a, b, c);
    }
    for (let j = 0; j < cnt.length; j++) for (let k = 0; k < 3; k++) pos[j * 3 + k] /= cnt[j];
    return { pos, tri };
  }

  // Üçgen sayısı sınırı aşıyorsa sığan en ince ızgarada sadeleştirir
  function simplify(m) {
    let best = weld(m, 16000);
    if (!best) return null;
    const fits = (x) => x.tri.length / 3 <= MAX_TRIS && x.pos.length / 3 < 65536;
    if (fits(best)) return best;
    let lo = 4, hi = 1024;
    best = null;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, x = weld(m, mid);
      if (fits(x)) { best = x; lo = mid + 1; } else hi = mid - 1;
    }
    return best;
  }

  const toB64 = (u8) => {
    if (typeof Buffer !== 'undefined') return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64');
    let s = '';
    for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(s);
  };
  const fromB64 = (s) => {
    if (typeof atob !== 'function') return new Uint8Array(Buffer.from(s, 'base64'));
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };

  /* Dönüş: { ok, model: { id, name, verts, tris, source, data } } ya da { ok:false, error }.
     data: köşeler int16 xyz (±1 = 32767), ardından uint16 yüzler. */
  function pack(text, name) {
    if (String(text || '').length > MAX_BYTES) return { ok: false, error: 'size' };
    const raw = parse(text);
    if (!raw.tri.length) return { ok: false, error: 'empty' };
    const m = simplify(raw);
    if (!m || !m.tri.length) return { ok: false, error: 'flat' };
    const verts = m.pos.length / 3, tris = m.tri.length / 3;
    const buf = new Uint8Array(verts * 6 + tris * 6), dv = new DataView(buf.buffer);
    m.pos.forEach((v, i) => dv.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true));
    m.tri.forEach((v, i) => dv.setUint16(verts * 6 + i * 2, v, true));
    let h = 0x811c9dc5;
    for (const b of buf) h = Math.imul(h ^ b, 16777619) >>> 0;
    return { ok: true, model: { id: 'obj' + h.toString(16), name: String(name || '').slice(0, 80), verts, tris, source: raw.tri.length / 3, data: toB64(buf) } };
  }

  function valid(m) {
    return !!m && Number.isInteger(m.verts) && Number.isInteger(m.tris) && m.verts > 2 && m.verts < 65536 && m.tris > 0 && m.tris <= MAX_TRIS
      && typeof m.data === 'string' && m.data.length === 4 * Math.ceil((m.verts + m.tris) * 2);
  }

  // Paket → geometry3d ağı (köşeler yüz başına ayrı: keskin kenar için)
  function mesh(m) {
    if (!valid(m)) return null;
    let buf;
    try { buf = fromB64(m.data); } catch { return null; }
    if (buf.length !== (m.verts + m.tris) * 6) return null;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), n = m.tris * 3;
    const P = new Float32Array(m.verts * 3), idx = new Uint16Array(n);
    for (let i = 0; i < P.length; i++) P[i] = dv.getInt16(i * 2, true) / 32767;
    for (let i = 0; i < n; i++) { idx[i] = dv.getUint16(m.verts * 6 + i * 2, true); if (idx[i] >= m.verts) return null; }
    const face = new Float32Array(n), area = new Float32Array(m.tris), of = Array.from({ length: m.verts }, () => []);
    for (let t = 0; t < m.tris; t++) {
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      face[t * 3] = x / l; face[t * 3 + 1] = y / l; face[t * 3 + 2] = z / l; area[t] = l;
      for (let k = 0; k < 3; k++) of[idx[t * 3 + k]].push(t);
    }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), dir = new Float32Array(n * 3), uvs = new Float32Array(n * 2), tri = new Uint32Array(n);
    const edge = new Set(), line = [];
    for (let t = 0; t < m.tris; t++) for (let k = 0; k < 3; k++) {
      const i = t * 3 + k, v = idx[i];
      let x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0;
      for (const q of of[v]) {
        dx += face[q * 3] * area[q]; dy += face[q * 3 + 1] * area[q]; dz += face[q * 3 + 2] * area[q];
        if (face[t * 3] * face[q * 3] + face[t * 3 + 1] * face[q * 3 + 1] + face[t * 3 + 2] * face[q * 3 + 2] < CREASE) continue;
        x += face[q * 3] * area[q]; y += face[q * 3 + 1] * area[q]; z += face[q * 3 + 2] * area[q];
      }
      const l = Math.hypot(x, y, z) || 1;
      for (let c = 0; c < 3; c++) pos[i * 3 + c] = P[v * 3 + c];
      nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dir[i * 3] = dx / dl; dir[i * 3 + 1] = dy / dl; dir[i * 3 + 2] = dz / dl;
      // Tayf çevre boyunca aynalı: sağ ve sol yan aynı banda düşer, dikiş izi olmaz
      uvs[i * 2] = Math.abs(Math.atan2(P[v * 3], P[v * 3 + 2])) / Math.PI;
      uvs[i * 2 + 1] = P[v * 3 + 1] * 0.5 + 0.5;
      tri[i] = i;
      const w = idx[t * 3 + ((k + 1) % 3)], key = Math.min(v, w) * 65536 + Math.max(v, w);
      if (!edge.has(key)) { edge.add(key); line.push(i, t * 3 + ((k + 1) % 3)); }
    }
    return { pos, nor, dir, uvs, tri, line: new Uint32Array(line), count: n };
  }

  const api = { parse, pack, mesh, valid, MAX_TRIS, MAX_BYTES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVObjModel = api;
})();
