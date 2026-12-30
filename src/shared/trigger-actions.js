/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TETİKLİ EYLEMLER (#268): vuruş, bas davul, trampet ya da hi-hat algılanınca tek seferlik
   bir eylem (sonraki sahne, renk şablonu, klip...). Burada yalnız karar var; eylemi panel
   çalıştırır (src/admin/trigger-actions.js), çünkü sahne ve klip listeleri orada yaşıyor.

   Eylem listesi bilerek dar: karartma, dondurma, yayına gönderme ve yedeklilik eylemleri
   vuruşla tetiklenirse gösteriyi bozar (karartma flaş olur), listeye hiç girmez. */
(function () {
  const SOURCES = ['onset', 'kick', 'snare', 'hat'];
  const ALLOWED = ['nextVisualizer', 'prevVisualizer', 'nextBackground', 'nextScene', 'nextPalette', 'mdNext', 'mdPrev', 'mdRandom', 'mdCut'];
  const PREFIXES = ['deckSlot:', 'deckRow:'];
  const MAX = 12;
  const GAP_MIN = 0.25; // sn: en hızlı ritimde bile saniyede dört değişimden fazlası olmasın
  const GAP_MAX = 30;
  const EVERY_MAX = 64;
  const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

  const allowed = (a) => typeof a === 'string' && (ALLOWED.includes(a) || PREFIXES.some((p) => a.startsWith(p)));

  function normalize(r) {
    const x = r && typeof r === 'object' ? r : {};
    return {
      id: String(x.id || ''),
      enabled: x.enabled !== false,
      source: SOURCES.includes(x.source) ? x.source : 'kick',
      every: Math.round(clamp(x.every, 1, EVERY_MAX, 4)),
      gap: clamp(x.gap, GAP_MIN, GAP_MAX, 1),
      action: allowed(x.action) ? x.action : '',
    };
  }

  class Engine {
    constructor(Onset) {
      const make = (o) => new Onset(o);
      // Davul bantlarının eşikleri analysis.js ile aynı
      this.det = {
        onset: make({ refractory: 0.1 }),
        kick: make({ refractory: 0.09, floor: 0.3, gate: 0.008 }),
        snare: make({ refractory: 0.09, floor: 0.3, gate: 0.008 }),
        hat: make({ refractory: 0.045, floor: 0.3, gate: 0.008 }),
      };
      this.time = 0;
      this.hits = { onset: 0, kick: 0, snare: 0, hat: 0 };
      this.state = new Map();
    }
    /* levels: { onset, kick, snare, hat } 0..1, dt: son YENİ ses karesinden bu yana sn.
       hold: eylem çıkmaz ve sayaç birikmez, algılayıcılar ısınmış kalır. */
    step(rules, levels, dt, hold) {
      this.time += dt;
      for (const s of SOURCES) this.hits[s] = this.det[s].push(levels[s], dt);
      const out = [], seen = new Set();
      for (const raw of (Array.isArray(rules) ? rules : []).slice(0, MAX)) {
        const r = normalize(raw);
        let key = r.id + '|' + r.source;
        while (seen.has(key)) key += '|'; // elle yazılan ayarda aynı kimlik: sayaçlar yine ayrı
        seen.add(key);
        let st = this.state.get(key);
        if (!st) this.state.set(key, (st = { n: 0, last: -1e9 }));
        if (hold || !r.enabled || !r.action) { st.n = 0; continue; }
        if (!(this.hits[r.source] > 0)) continue;
        st.n++;
        if (st.n < r.every || this.time - st.last < r.gap) continue;
        st.n = 0;
        st.last = this.time;
        out.push({ id: r.id, action: r.action });
      }
      for (const k of [...this.state.keys()]) if (!seen.has(k)) this.state.delete(k);
      return out;
    }
  }

  const api = { Engine, normalize, allowed, SOURCES, ALLOWED, MAX, GAP_MIN, GAP_MAX, EVERY_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVTriggerActions = api;
})();
