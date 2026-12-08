/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* WEB: içe aktarılan ses dosyasının etiketleri ve şarkı sözü.

   Masaüstü etiketi ve kapağı ffmpeg ile okuyor (src/shared/audio-tags.js), sözü
   src/main/lyrics-lookup.js buluyor. Tarayıcıda ffmpeg yok; aynı bilgiler dosyanın
   kendisinden okunuyor:
     ID3v2 (MP3): TIT2 TPE1/TPE2 TALB, APIC kapak, USLT/SYLT söz (src/shared/id3-lyrics.js)
     FLAC ve Ogg (Vorbis, Opus): Vorbis yorumları, PICTURE / METADATA_BLOCK_PICTURE kapak
     MP4/M4A: ilst ©nam ©ART aART ©alb ©lyr covr
   Etikette olmayan alan boş kalıyor; yalnız başlık, masaüstündeki gibi dosya adına düşüyor.

   Söz arama masaüstündeki sırayla: gömülü söz, yerel önbellek, kullanıcının açtığı
   sağlayıcılar. Yan dosya (şarkının yanındaki .lrc) tarayıcıdan okunamıyor; kullanıcı
   sözü Söz Kitaplığı'na kendisi ekliyor. Sağlayıcı listesi varsayılan boş, arama kapalı:
   kullanıcı açmadan sayfa ağa çıkmıyor. Sayfanın güvenlik kuralı yalnız LRCLIB'e izin
   veriyor (scripts/build-web.js CSP); başka kökteki şablon tarayıcıda engelleniyor. */
(function () {
  const MAX_TAG = 24 * 1024 * 1024;
  const ART_MAX = 512;

  const latin1 = (b, s, e) => { let o = ''; for (let i = s; i < e; i++) o += String.fromCharCode(b[i]); return o; };
  const utf8 = (b) => new TextDecoder('utf-8').decode(b);
  const u32be = (b, i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const u32le = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const syncsafe = (b, i) => ((b[i] & 0x7f) << 21) | ((b[i + 1] & 0x7f) << 14) | ((b[i + 2] & 0x7f) << 7) | (b[i + 3] & 0x7f);
  async function bytes(blob, from, to) { return new Uint8Array(await blob.slice(from, to).arrayBuffer()); }

  function decodeText(b, enc) {
    if (!b.length) return '';
    try {
      if (enc === 0) return latin1(b, 0, b.length);
      if (enc === 3) return utf8(b);
      let le = true;
      let s = b;
      if (enc === 2) le = false;
      if (s.length >= 2 && s[0] === 0xff && s[1] === 0xfe) { le = true; s = s.subarray(2); }
      else if (s.length >= 2 && s[0] === 0xfe && s[1] === 0xff) { le = false; s = s.subarray(2); }
      return new TextDecoder(le ? 'utf-16le' : 'utf-16be').decode(s.subarray(0, s.length - (s.length % 2)));
    } catch (e) { return ''; }
  }
  // Sonlandırıcıya kadar (UTF-16'da çift sıfır)
  function term(b, pos, enc) {
    const wide = enc === 1 || enc === 2;
    let i = pos;
    if (wide) { while (i + 1 < b.length && !(b[i] === 0 && b[i + 1] === 0)) i += 2; return { end: i, next: Math.min(b.length, i + 2) }; }
    while (i < b.length && b[i] !== 0) i++;
    return { end: i, next: Math.min(b.length, i + 1) };
  }
  const clean = (s) => String(s || '').replace(/\u0000+/g, ' ').trim();

  // ---------------------------------------------------------------- ID3v2
  function parseId3(b) {
    const out = {};
    if (b.length < 10 || latin1(b, 0, 3) !== 'ID3') return out;
    const ver = b[3];
    const end = Math.min(b.length, 10 + syncsafe(b, 6));
    let pos = 10;
    if (ver >= 3 && (b[5] & 0x40)) pos += ver === 4 ? syncsafe(b, 10) : u32be(b, 10) + 4;
    const idLen = ver === 2 ? 3 : 4;
    const hdr = ver === 2 ? 6 : 10;
    const MAP = ver === 2 ? { TT2: 'title', TP1: 'artist', TP2: 'albumArtist', TAL: 'album' } : { TIT2: 'title', TPE1: 'artist', TPE2: 'albumArtist', TALB: 'album' };
    let cover = null;
    while (pos + hdr <= end) {
      const id = latin1(b, pos, pos + idLen);
      if (!/^[A-Z0-9]+$/.test(id)) break;
      const size = ver === 2 ? (b[pos + 3] << 16) | (b[pos + 4] << 8) | b[pos + 5] : ver === 4 ? syncsafe(b, pos + 4) : u32be(b, pos + 4);
      const body = b.subarray(pos + hdr, Math.min(end, pos + hdr + size));
      pos += hdr + size;
      if (size <= 0 || !body.length) continue;
      try {
        if (MAP[id] && !out[MAP[id]]) out[MAP[id]] = clean(decodeText(body.subarray(1), body[0]).split('\u0000')[0]);
        else if (id === 'TXXX' && !out.txxxLyrics) {
          // ffmpeg ve bazı etiketçiler sözü TXXX:LYRICS (ya da lyrics-eng) diye yazıyor
          const d = term(body, 1, body[0]);
          if (/^(synced|unsynced)?lyrics([-_].*)?$/i.test(decodeText(body.subarray(1, d.end), body[0]).trim())) {
            out.txxxLyrics = decodeText(body.subarray(d.next), body[0]).replace(/\u0000+$/, '').trim();
          }
        } else if (id === 'APIC' || id === 'PIC') {
          const enc = body[0];
          let p = 1;
          let mime;
          if (id === 'PIC') { mime = 'image/' + latin1(body, 1, 4).toLowerCase().replace('jpg', 'jpeg'); p = 4; }
          else { const m = term(body, 1, 0); mime = latin1(body, 1, m.end) || 'image/jpeg'; p = m.next; }
          const type = body[p];
          const d = term(body, p + 1, enc);
          const data = body.subarray(d.next);
          // Ön kapak (3) varsa o, yoksa ilk resim
          if (data.length > 32 && (!cover || (type === 3 && cover.type !== 3))) cover = { mime: /^image\//.test(mime) ? mime : 'image/' + mime, data, type };
        }
      } catch (e) { /* bozuk çerçeve atlanır */ }
    }
    if (cover) out.cover = cover;
    const L = window.SVId3Lyrics;
    const e = L && L.embedded ? L.embedded(b, out.txxxLyrics || '') : null;
    if (e && e.text) out.lyrics = e.text;
    return out;
  }

  // ---------------------------------------------------------------- Vorbis yorumları ve PICTURE
  function parsePicture(b) {
    let p = 4;
    const ml = u32be(b, p); p += 4;
    const mime = latin1(b, p, p + ml); p += ml;
    const dl = u32be(b, p); p += 4 + dl + 16;
    const len = u32be(b, p); p += 4;
    const data = b.subarray(p, p + len);
    return data.length > 32 ? { mime: mime || 'image/jpeg', data, type: u32be(b, 0) } : null;
  }
  function parseVorbis(b, out) {
    let p = 0;
    const vl = u32le(b, p); p += 4 + vl;
    const n = u32le(b, p); p += 4;
    const bag = {};
    for (let i = 0; i < n && p + 4 <= b.length; i++) {
      const l = u32le(b, p); p += 4;
      const s = b.subarray(p, p + l); p += l;
      const eq = s.indexOf(0x3d);
      if (eq <= 0) continue;
      const k = latin1(s, 0, eq).toUpperCase();
      if (k === 'METADATA_BLOCK_PICTURE') {
        try {
          const bin = atob(latin1(s, eq + 1, s.length));
          const u = new Uint8Array(bin.length);
          for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
          const pic = parsePicture(u);
          if (pic && (!out.cover || (pic.type === 3 && out.cover.type !== 3))) out.cover = pic;
        } catch (e) { /* bozuk resim */ }
        continue;
      }
      if (bag[k] == null) bag[k] = utf8(s.subarray(eq + 1));
    }
    out.title = out.title || clean(bag.TITLE);
    out.artist = out.artist || clean(bag.ARTIST);
    out.albumArtist = out.albumArtist || clean(bag.ALBUMARTIST || bag['ALBUM ARTIST']);
    out.album = out.album || clean(bag.ALBUM);
    const ly = bag.SYNCEDLYRICS || bag.LYRICS || bag.UNSYNCEDLYRICS || '';
    if (ly.trim() && !out.lyrics) out.lyrics = ly.trim();
  }
  async function parseFlac(blob) {
    const out = {};
    let pos = 4;
    for (let k = 0; k < 64; k++) {
      const h = await bytes(blob, pos, pos + 4);
      if (h.length < 4) break;
      const last = h[0] & 0x80;
      const type = h[0] & 0x7f;
      const len = (h[1] << 16) | (h[2] << 8) | h[3];
      if (type === 4 || type === 6) {
        const b = await bytes(blob, pos + 4, pos + 4 + Math.min(len, MAX_TAG));
        if (type === 4) parseVorbis(b, out);
        else { const pic = parsePicture(b); if (pic && (!out.cover || (pic.type === 3 && out.cover.type !== 3))) out.cover = pic; }
      }
      pos += 4 + len;
      if (last) break;
    }
    return out;
  }
  // Ogg: ikinci paket (yorum başlığı) sayfalara bölünmüş olabilir, segmentlerden birleştiriliyor
  async function parseOgg(blob) {
    const out = {};
    const b = await bytes(blob, 0, Math.min(blob.size, MAX_TAG));
    let pos = 0;
    let serial = null;
    let pkt = [];
    let idx = 0;
    while (pos + 27 <= b.length && latin1(b, pos, pos + 4) === 'OggS') {
      const ser = u32le(b, pos + 14);
      const nseg = b[pos + 26];
      const lace = b.subarray(pos + 27, pos + 27 + nseg);
      let dp = pos + 27 + nseg;
      const mine = serial == null || ser === serial;
      if (serial == null) serial = ser;
      for (let i = 0; i < nseg; i++) {
        const seg = b.subarray(dp, dp + lace[i]);
        dp += lace[i];
        if (!mine) continue;
        if (idx === 1) pkt.push(seg);
        if (lace[i] < 255) {
          if (idx === 1) {
            const total = pkt.reduce((a, s) => a + s.length, 0);
            const all = new Uint8Array(total);
            let o = 0;
            for (const s of pkt) { all.set(s, o); o += s.length; }
            if (latin1(all, 1, 7) === 'vorbis') parseVorbis(all.subarray(7), out);
            else if (latin1(all, 0, 8) === 'OpusTags') parseVorbis(all.subarray(8), out);
            return out;
          }
          idx++;
        }
      }
      pos = dp;
    }
    return out;
  }

  // ---------------------------------------------------------------- MP4
  async function parseMp4(blob) {
    const out = {};
    let pos = 0;
    let moov = null;
    for (let k = 0; k < 64 && pos + 8 <= blob.size; k++) {
      const h = await bytes(blob, pos, pos + 16);
      let size = u32be(h, 0);
      const type = latin1(h, 4, 8);
      if (size === 1) size = u32be(h, 8) * 4294967296 + u32be(h, 12);
      else if (size === 0) size = blob.size - pos;
      if (size < 8) break;
      if (type === 'moov') { moov = await bytes(blob, pos + 8, pos + Math.min(size, MAX_TAG)); break; }
      pos += size;
    }
    if (!moov) return out;
    const kids = (b, from, to, cb) => {
      let p = from;
      while (p + 8 <= to) {
        const s = u32be(b, p);
        if (s < 8 || p + s > to) break;
        cb(latin1(b, p + 4, p + 8), p + 8, p + s);
        p += s;
      }
    };
    const find = (b, from, to, path) => {
      if (!path.length) return [from, to];
      let hit = null;
      kids(b, from, to, (t, s, e) => { if (!hit && t === path[0]) hit = [s, e]; });
      if (!hit) return null;
      if (path[0] === 'meta') hit[0] += 4;
      return find(b, hit[0], hit[1], path.slice(1));
    };
    const ilst = find(moov, 0, moov.length, ['udta', 'meta', 'ilst']);
    if (!ilst) return out;
    const NAMES = { '\u00a9nam': 'title', '\u00a9ART': 'artist', aART: 'albumArtist', '\u00a9alb': 'album', '\u00a9lyr': 'lyrics' };
    kids(moov, ilst[0], ilst[1], (t, s, e) => {
      kids(moov, s, e, (dt, ds, de) => {
        if (dt !== 'data') return;
        const kind = u32be(moov, ds) & 0xffffff;
        const val = moov.subarray(ds + 8, de);
        if (t === 'covr' && !out.cover && val.length > 32) out.cover = { mime: kind === 14 ? 'image/png' : 'image/jpeg', data: val, type: 3 };
        else if (NAMES[t] && !out[NAMES[t]]) out[NAMES[t]] = NAMES[t] === 'lyrics' ? utf8(val).trim() : clean(utf8(val));
      });
    });
    return out;
  }

  // ---------------------------------------------------------------- kapak
  // Masaüstündeki shrinkDataArt gibi: büyük kapak 512 px JPEG'e küçülüyor (mesajlar ve kayıt hafif kalsın)
  async function artUrl(cover) {
    if (!cover) return '';
    const blob = new Blob([cover.data], { type: cover.mime });
    try {
      const bmp = await createImageBitmap(blob);
      const k = Math.min(1, ART_MAX / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close && bmp.close();
      return c.toDataURL('image/jpeg', 0.86);
    } catch (e) {
      return '';
    }
  }

  const stem = (name) => String(name || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
  /* Dönen: { title, artist, album, artwork, lyrics, tagged }. tagged: dosyada etiket var mıydı */
  async function readTags(blob, name) {
    let t = {};
    try {
      const head = await bytes(blob, 0, 12);
      const sig = latin1(head, 0, 4);
      if (latin1(head, 0, 3) === 'ID3') {
        const size = 10 + syncsafe(head, 6);
        t = parseId3(await bytes(blob, 0, Math.min(size, MAX_TAG)));
        // ID3'ün ardından FLAC da gelebilir
        if (!t.title && latin1(await bytes(blob, size, size + 4), 0, 4) === 'fLaC') t = await parseFlac(blob.slice(size));
      } else if (sig === 'fLaC') t = await parseFlac(blob);
      else if (sig === 'OggS') t = await parseOgg(blob);
      else if (latin1(head, 4, 8) === 'ftyp') t = await parseMp4(blob);
    } catch (e) { t = {}; }
    const tagged = !!(t.title || t.artist || t.album || t.cover || t.lyrics);
    return {
      title: t.title || stem(name || blob.name),
      artist: t.artist || t.albumArtist || '',
      album: t.album || '',
      artwork: await artUrl(t.cover),
      lyrics: t.lyrics || '',
      tagged,
    };
  }

  // ---------------------------------------------------------------- söz kitaplığı ve arama
  const LIB_KEY = 'sv-web:lyrics-lib';
  const CACHE_KEY = 'sv-web:lyrics-cache';
  const MAX_LYRICS = 1024 * 1024;
  function loadJson(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function saveJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  const libItems = () => { const l = loadJson(LIB_KEY, []); return Array.isArray(l) ? l : []; };
  const pub = (it) => ({ id: it.id, name: it.name || '', artist: it.artist || '', title: it.title || '', size: it.size || 0, createdAt: it.createdAt || 0 });
  const library = {
    list: () => libItems().map(pub),
    snapshot: () => libItems().map((it) => ({ id: it.id, name: it.name || '', artist: it.artist || '', title: it.title || '', text: it.text })),
    read: (id) => { const it = libItems().find((x) => x.id === id); return it ? { id: it.id, name: it.name || '', artist: it.artist || '', title: it.title || '', text: it.text } : null; },
    remove: (id) => { saveJson(LIB_KEY, libItems().filter((x) => x.id !== id)); return { ok: true }; },
    update: (id, p) => {
      const items = libItems();
      const it = items.find((x) => x.id === id);
      if (!it) return { ok: false, error: 'MISSING' };
      if (p && p.artist != null) it.artist = String(p.artist).slice(0, 200);
      if (p && p.title != null) it.title = String(p.title).slice(0, 200);
      if (p && p.text != null) {
        const body = String(p.text).replace(/^\uFEFF/, '');
        if (!body || body.length > MAX_LYRICS) return { ok: false, error: 'SIZE' };
        it.text = body;
        it.size = body.length;
      }
      return saveJson(LIB_KEY, items) ? { ok: true, item: pub(it) } : { ok: false, error: 'WRITE' };
    },
    async importFiles(files) {
      const items = libItems();
      const added = [];
      let duplicates = 0;
      let failed = 0;
      for (const f of files) {
        if (!/\.(lrc|srt|txt)$/i.test(f.name) || f.size <= 0 || f.size > MAX_LYRICS) { failed++; continue; }
        const text = (await f.text()).replace(/^\uFEFF/, '');
        if (!text.trim() || text.indexOf('\0') >= 0) { failed++; continue; }
        if (items.some((x) => x.text === text)) { duplicates++; continue; }
        const S = window.SVLyricsSync;
        const meta = S && S.guessMeta ? S.guessMeta(text, f.name) : { artist: '', title: stem(f.name) };
        const it = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: f.name, artist: meta.artist || '', title: meta.title || '', size: text.length, createdAt: Date.now(), text };
        items.push(it);
        added.push(pub(it));
      }
      if (added.length && !saveJson(LIB_KEY, items)) return { ok: false, added: [], duplicates, failed: failed + added.length };
      return { ok: added.length > 0, added, duplicates, failed };
    },
  };

  const norm = (s) => String(s || '').trim().toLowerCase();
  const cacheKey = (m) => (norm(m.title) ? [norm(m.artist), norm(m.title), norm(m.album)].join('\u0001') : '');
  const cache = {
    read: (m) => { const k = cacheKey(m); const c = loadJson(CACHE_KEY, {}); return k && c[k] ? c[k] : ''; },
    write: (m, text) => {
      const k = cacheKey(m);
      if (!k) return;
      const c = loadJson(CACHE_KEY, {});
      c[k] = text;
      const keys = Object.keys(c);
      while (keys.length > 40) delete c[keys.shift()];
      saveJson(CACHE_KEY, c);
    },
    clear: () => { const n = Object.keys(loadJson(CACHE_KEY, {})).length; try { localStorage.removeItem(CACHE_KEY); } catch (e) { /* */ } return n; },
  };

  function fill(url, m) {
    const v = { artist: m.artist || '', title: m.title || '', album: m.album || '', duration: m.duration > 0 ? String(Math.round(m.duration)) : '' };
    return String(url).replace(/\{(\w+)\}/g, (a, k) => encodeURIComponent(v[k] != null ? v[k] : ''));
  }
  function pickPath(o, p) {
    let cur = o;
    if (!p) return cur;
    for (const k of String(p).split('.')) { if (cur == null) return undefined; cur = cur[/^\d+$/.test(k) && Array.isArray(cur) ? Number(k) : k]; }
    return cur;
  }
  const plausible = (t) => typeof t === 'string' && t.trim().length > 0 && t.length <= MAX_LYRICS && !/^\s*(?:<(?:!doctype|html|\?xml|head|body)\b|\{)/i.test(t);
  async function fetchProvider(p, m, timeoutMs) {
    const url = fill(p.url, m);
    if (!/^https:\/\//i.test(url)) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const pull = async (u, accept) => {
      const r = await fetch(u, { signal: ctrl.signal, headers: { Accept: accept }, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) return '';
      const t = await r.text();
      return t.length > MAX_LYRICS ? '' : t;
    };
    try {
      const body = await pull(url, p.format === 'json' ? 'application/json' : 'text/plain').catch(() => '');
      if (body) {
        if (p.format === 'json') {
          try { const v = pickPath(JSON.parse(body), p.path); if (plausible(v)) return v; } catch (e) { /* */ }
        } else if (plausible(body)) return body;
      }
      // LRCLIB: tam sorgu boşsa aynı kökte arama (masaüstündeki catalogSearch)
      if (!/\/api\/get\?/i.test(p.url)) return null;
      const q = [m.artist, m.title].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 180);
      const raw = await pull(String(p.url).split(/\/api\/get\?/i)[0] + '/api/search?q=' + encodeURIComponent(q), 'application/json').catch(() => '');
      if (!raw) return null;
      const S = window.SVLyricsSync;
      const hit = S && S.pickProviderHit ? S.pickProviderHit(m, JSON.parse(raw)) : null;
      return plausible(hit) ? hit : null;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  /* Masaüstündeki lookup sırası. cfg: ayardaki lyricsLookup. tags.lyrics: dosyaya gömülü söz.
     Kapalıyken yalnız gömülü söz (masaüstünde çizelge klibinin gömülü sözü de her zaman okunuyor). */
  async function lookup(meta, tags, cfg) {
    const c = cfg || {};
    const timed = (s) => /\[\d{1,3}:\d{1,2}/.test(s) || /-->/.test(s);
    if (c.embedded !== false && tags && plausible(tags.lyrics)) return { text: tags.lyrics, source: 'embedded', timed: timed(tags.lyrics) };
    if (c.enabled !== true || !meta || !meta.title) return null;
    if (c.cache !== false) { const t = cache.read(meta); if (t) return { text: t, source: 'cache' }; }
    const t = Number(c.timeoutMs);
    const timeoutMs = isFinite(t) && t >= 500 ? Math.min(20000, t) : 4000;
    for (const p of (Array.isArray(c.providers) ? c.providers : []).slice(0, 8)) {
      if (!p || p.enabled === false || typeof p.url !== 'string') continue;
      const text = await fetchProvider(p, meta, timeoutMs);
      if (text) {
        if (c.cache !== false) cache.write(meta, text);
        return { text, source: 'provider', provider: p.name || p.url };
      }
    }
    return null;
  }

  window.SVWebMediaInfo = { readTags, lookup, library, cache, _parse: { parseId3, parseVorbis, parsePicture } };
})();
