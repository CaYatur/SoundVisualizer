/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Spout/Syphon kaynaklarının listesi ve ölçüsü (saf; ana süreç ve panel kullanır).

   Ana kaynağın yanında her ekran kendi adıyla ayrıca yayınlanabilir (#511):
   `textureShare.outputs` = ekran kimliği → { name, width, height }. Kimlik,
   haritalamanınkiyle aynı (`mapping.outputs`); ad ayarda durduğu için alıcının
   kayıtlı seçimi yeniden başlatınca da tutar. */
(function () {
  const MAIN_NAME = 'CaYaDev SoundVisualizer';
  const NAME_MAX = 120; // Spout adları 256 bayt; UTF-8'de pay kalsın

  function cleanName(v, fallback) {
    // Denetim karakterleri alıcı listesini bozar
    const s = String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
    return s || fallback;
  }

  /* `taken` içinde olmayan ilk ad: "X", "X 2", "X 3"... Büyük-küçük harf farkı
     ayrı ad sayılmaz (Windows'ta paylaşılan bellek adları harf ayırmaz). */
  function uniqueName(name, taken) {
    const used = (taken || []).map((x) => String(x).toLowerCase());
    if (used.indexOf(name.toLowerCase()) < 0) return name;
    for (let n = 2; ; n++) {
      const tail = ' ' + n;
      const s = name.slice(0, NAME_MAX - tail.length) + tail;
      if (used.indexOf(s.toLowerCase()) < 0) return s;
    }
  }

  const size = (v, d) => { const n = Math.round(Number(v)); return n >= 64 && n <= 8192 ? n : d; };

  /* Yayınlanacak bütün kaynaklar; ilki ana kaynak (id: null). İki kaynak aynı
     adı taşıyamaz: sonraki numara alır. */
  function list(t) {
    const c = t && typeof t === 'object' ? t : {};
    const main = { id: null, name: cleanName(c.name, MAIN_NAME), width: size(c.width, 1920), height: size(c.height, 1080), fps: c.fps };
    const out = [main];
    const outs = c.outputs && typeof c.outputs === 'object' && !Array.isArray(c.outputs) ? c.outputs : {};
    for (const id of Object.keys(outs)) {
      const o = outs[id];
      if (!o || typeof o !== 'object' || !/^\d{1,20}$/.test(id)) continue;
      out.push({
        id,
        name: uniqueName(cleanName(o.name, main.name + ' ' + id), out.map((x) => x.name)),
        width: size(o.width, main.width),
        height: size(o.height, main.height),
        fps: c.fps,
      });
    }
    return out;
  }

  /* Yayının son iki saniyesi: gerçek kare hızı, son karenin yaşı ve kareyi
     göndericiye vermenin süresi. Kare sayacı tek başına yavaşı bozuktan ayırmıyor. */
  const WINDOW_MS = 2000;
  function createMeter() {
    let since = null;
    let last = null;
    let marks = [];
    const trim = (now) => { while (marks.length && marks[0].t < now - WINDOW_MS) marks.shift(); };
    return {
      reset() { since = null; last = null; marks = []; },
      add(now, costMs) {
        if (since === null) since = now;
        last = now;
        marks.push({ t: now, c: costMs });
        trim(now);
      },
      read(now) {
        if (last === null) return { fps: 0, ageMs: null, sendMs: null };
        trim(now);
        const span = Math.max(250, Math.min(WINDOW_MS, now - since));
        const cost = marks.reduce((a, m) => a + m.c, 0);
        return {
          fps: Math.round(marks.length / span * 10000) / 10,
          ageMs: Math.round(now - last),
          sendMs: marks.length ? Math.round(cost / marks.length * 100) / 100 : null,
        };
      },
    };
  }

  /* Yayının durumu: 'off' | 'starting' | 'still' (bir saniyedir yeni kare yok) |
     'slow' (hedefin beşte dördüne ulaşmıyor) | 'ok'. Sahne hiç değişmezse de kare
     gelmez; o yüzden 'still' tek başına hata değildir. */
  function health(st) {
    if (!st || !st.running) return 'off';
    if (st.ageMs == null) return 'starting';
    if (st.ageMs > 1000) return 'still';
    return st.targetFps > 0 && st.fps < st.targetFps * 0.8 ? 'slow' : 'ok';
  }

  /* Kaynağın alıcıda görünen adı. Spout, kayıtlı bir adı ikinci kez verince sona
     `_1` ekliyor. `before`: gönderici kurulmadan önceki liste. Bulunamazsa ''. */
  function publishedName(name, before, now) {
    const had = before || [];
    const list = now || [];
    if (list.indexOf(name) >= 0 && had.indexOf(name) < 0) return name;
    const re = /^_[0-9]+$/;
    return list.find((x) => x.indexOf(name) === 0 && re.test(x.slice(name.length)) && had.indexOf(x) < 0) || '';
  }

  function median(values) {
    const s = values.slice().sort((a, b) => a - b);
    if (!s.length) return null;
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  const api = { MAIN_NAME, cleanName, uniqueName, list, createMeter, health, publishedName, median };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVTextureOutputs = api;
})();
