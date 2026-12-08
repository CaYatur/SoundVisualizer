/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICIDA ZAMAN ÇİZELGESİ SESİ. Masaüstünde ana süreç dosyayı diskte bulup ffmpeg ile
   tepe zarfını çıkarıyor. Tarayıcıda:
     - seçilen dosya IndexedDB'de saklanıyor (sayfa yenilenince klip kaybolmasın),
       klibin `src`'i bir blob adresi; açılışta eski adres yeni adresle değiştiriliyor;
     - süre ve tepe zarfı Web Audio ile (decodeAudioData), masaüstüyle aynı biçim:
       { rate: 100, dur, data: Float32Array (0..1, mono) }. */
(function () {
  if (typeof window === 'undefined') return;
  const DB = 'sv-web-media';
  const STORE = 'files';
  const MAP_KEY = 'sv-web:tl-media'; // blob adresi -> kayıt kimliği
  const PEAK_RATE = 100;
  const peaks = new Map(); // adres -> sonuç
  let dbP = null;

  function db() {
    if (dbP) return dbP;
    dbP = new Promise((resolve) => {
      try {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbP;
  }
  function tx(mode, fn) {
    return db().then((d) => new Promise((resolve) => {
      if (!d) return resolve(null);
      try {
        const t = d.transaction(STORE, mode);
        const req = fn(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : true);
        t.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    }));
  }
  function readMap() {
    try { return JSON.parse(localStorage.getItem(MAP_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeMap(m) {
    try { localStorage.setItem(MAP_KEY, JSON.stringify(m)); } catch (e) { /* kota: bu oturumluk */ }
  }

  let ctx = null;
  function audioCtx() {
    if (ctx) return ctx;
    const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    // Çözme için örnekleme hızı önemli değil; tek kanal, kısa bir bağlam yeter
    ctx = AC ? new AC(1, 1, 44100) : null;
    return ctx;
  }
  function envelope(buf) {
    const per = Math.max(1, Math.round(buf.sampleRate / PEAK_RATE));
    const n = Math.ceil(buf.length / per);
    const out = new Float32Array(n);
    const chans = [];
    for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
    for (let i = 0; i < n; i++) {
      let m = 0;
      const end = Math.min(buf.length, (i + 1) * per);
      for (let j = i * per; j < end; j += 4) {
        let v = 0;
        for (const ch of chans) v += ch[j];
        v = Math.abs(v / chans.length);
        if (v > m) m = v;
      }
      out[i] = Math.min(1, m);
    }
    return { rate: PEAK_RATE, data: out, dur: buf.duration };
  }
  async function analyse(url, blob) {
    const c = audioCtx();
    if (!c) return null;
    try {
      const buf = await c.decodeAudioData(await blob.arrayBuffer());
      const p = envelope(buf);
      peaks.set(url, p);
      return p;
    } catch (e) { return null; }
  }

  async function adopt(file) {
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const url = URL.createObjectURL(file);
    const p = await analyse(url, file);
    if (!p || !(p.dur > 0)) { URL.revokeObjectURL(url); return { name: file.name, error: true }; }
    await tx('readwrite', (s) => s.put({ name: file.name, type: file.type, blob: file }, id));
    const m = readMap();
    m[url] = id;
    writeMap(m);
    return { url, name: file.name, dur: p.dur };
  }

  /* Ayardaki eski blob adreslerini (önceki oturum) bu oturumun adresleriyle değiştirir. */
  async function restore(cfg) {
    const m = readMap();
    const olds = new Set();
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (typeof v === 'string') { if (v.indexOf('blob:') === 0 && m[v]) olds.add(v); }
        else if (v && typeof v === 'object') walk(v);
      }
    })(cfg);
    if (!olds.size) return cfg;
    const swap = {};
    const next = {};
    for (const old of olds) {
      const id = m[old];
      const rec = await tx('readonly', (s) => s.get(id));
      if (!rec || !rec.blob) continue;
      const url = URL.createObjectURL(rec.blob);
      swap[old] = url;
      next[url] = id;
      analyse(url, rec.blob);
    }
    // Kullanılmayan eski adresler haritadan düşüyor (kayıt kalıyor: geri al)
    writeMap(Object.assign({}, next, Object.fromEntries(Object.entries(m).filter(([k]) => !olds.has(k)))));
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (typeof v === 'string') { if (swap[v]) o[k] = swap[v]; }
        else if (v && typeof v === 'object') walk(v);
      }
    })(cfg);
    return cfg;
  }

  window.SVWebTimeline = {
    pick: async (pickFiles) => {
      const files = await pickFiles('audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus', true);
      const out = [];
      for (const f of files) out.push(await adopt(f));
      return out;
    },
    peaks: async (src) => {
      const k = String(src || '');
      if (peaks.has(k)) return peaks.get(k);
      const id = readMap()[k];
      if (!id) return null;
      const rec = await tx('readonly', (s) => s.get(id));
      return rec && rec.blob ? analyse(k, rec.blob) : null;
    },
    restore,
  };
})();
