/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* EKRANA SABİTLENEN SAHNE (#1179). `display.scenes` = ekran kimliği →
   { scene: kayıtlı sahnenin kimliği, print: ekranın izi }. Listede olmayan ekran canlı
   sahneyi izler; liste boşken hiçbir çıkışa ek ileti gitmez. Sahneyi uygulayan, yayın
   sayfasıyla ortak stream-view.js. Ekran kimliği değişirse iz (display-match.js)
   ekranı yeniden bulur. */
(function () {
  const Match = () => (typeof window !== 'undefined' && window.SVDisplayMatch) || require('./display-match.js');

  function pinsOf(display) {
    const s = display && display.scenes;
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  }

  /* Bağlı ekranlar için sabitler: Map(ekran kimliği → sahne kimliği). */
  function pins(display, displays) {
    const out = new Map();
    const src = pinsOf(display);
    const list = Array.isArray(displays) ? displays.filter(Boolean) : [];
    const lost = [];
    for (const id of Object.keys(src)) {
      const p = src[id];
      if (!p || typeof p !== 'object' || !p.scene) continue;
      const d = list.find((x) => String(x.id) === id);
      if (d) out.set(d.id, String(p.scene));
      else lost.push(p);
    }
    // Kendi kaydı olan ekran, başka bir ekranın kaydını almaz
    for (const p of lost) {
      const d = Match().matchPrint(p.print, list, Array.from(out.keys()));
      if (d) out.set(d.id, String(p.scene));
    }
    return out;
  }

  /* Map(ekran kimliği → { id, name, data }). Silinmiş sahne sabitlenmemiş sayılır. */
  function resolve(cfg, displays) {
    const out = new Map();
    if (!cfg || !Object.keys(pinsOf(cfg.display)).length) return out;
    const scenes = Array.isArray(cfg.scenes) ? cfg.scenes : [];
    for (const [id, key] of pins(cfg.display, displays)) {
      const s = scenes.find((x) => x && x.id === key);
      if (s && s.data) out.set(id, { id: s.id, name: s.name, data: s.data });
    }
    return out;
  }

  /* Panel: sceneId boşsa ekran canlı sahneye döner. Aynı ekranın eski kimlikle
     kalmış kaydı da silinir. */
  function setPin(display, d, sceneId, displays) {
    const src = Object.assign({}, pinsOf(display));
    const list = displays || [d];
    for (const id of Object.keys(src)) {
      if (list.some((x) => x && String(x.id) === id)) continue;
      const hit = src[id] && Match().matchPrint(src[id].print, list, []);
      if (hit && hit.id === d.id) delete src[id];
    }
    if (sceneId) src[String(d.id)] = { scene: String(sceneId), print: Match().printOf(d) };
    else delete src[String(d.id)];
    display.scenes = src;
    return src;
  }

  const api = { pins, resolve, setPin };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVDisplayScenes = api;
})();
