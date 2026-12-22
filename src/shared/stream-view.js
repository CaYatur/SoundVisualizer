/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YAYIN SAYFASININ KENDİ GÖRÜNÜMÜ (#430): OBS'teki her tarayıcı kaynağı ayrı bir sahne ya da
   katman seçimi isteyebilir.
     ?scene=Ad veya kimlik   → sayfa o kayıtlı sahneye sabitlenir, canlı sahneyi izlemez
     ?layers=Logo,Şarkı Adı  → yalnız adı (ya da kimliği) verilen katmanlar çizilir
   Karartma her görünümde geçerlidir. Sahne sunucudan yalnız değişince gelir (view-scene). */
(function () {
  // İ, I, ı ve i aynı sayılır: adres elle yazılıyor, dil ayarına göre harf değişmesin
  const low = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/\u0307/g, '').replace(/\u0131/g, 'i');

  function parse(params) {
    const layers = String(params.get('layers') || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 32);
    return { scene: String(params.get('scene') || '').trim().slice(0, 200), layers };
  }

  // Önce kimlik, sonra ad (büyük/küçük harf ayrımı yok)
  function findScene(scenes, key) {
    const list = Array.isArray(scenes) ? scenes : [];
    if (!key) return null;
    return list.find((s) => s && s.id === key) || list.find((s) => s && low(s.name) === low(key)) || null;
  }

  /* raw: uygulamanın canlı ayarı. scene: { id, name, data } ya da null.
     env: { keys: SCENE_KEYS, defaults, merge, clone }. raw değişmez. */
  function apply(raw, view, scene, env) {
    if (!raw || raw.isBlackout) return raw;
    let out = raw;
    if (scene && scene.data) {
      out = Object.assign({}, raw);
      const def = env.defaults;
      for (const k of env.keys) {
        const v = scene.data[k];
        if (v === undefined) out[k] = env.clone(def[k]);
        else if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = env.merge(env.clone(def[k] || {}), v);
        else out[k] = v;
      }
      // Saydamlık çıkışın ayarı, sahnenin değil (panelde sahne değişimiyle aynı kural)
      const bg = raw.background || {};
      out.background = Object.assign({}, out.background, { transparent: !!bg.transparent });
      if (bg.transparentKey != null) out.background.transparentKey = bg.transparentKey;
      // Zaman çizelgesi ve canlı sahne sayacı bu sayfayı sürmez
      delete out.timelineComposition;
      if (raw.timeline) out.timeline = Object.assign({}, raw.timeline, { enabled: false, useTimeline: false });
      out._activeSceneId = scene.id;
      out._sceneSeq = 0;
    }
    if (view.layers.length && Array.isArray(out.layers)) {
      const want = new Set(view.layers.map(low));
      out = Object.assign({}, out, { layers: out.layers.map((l) => {
        if (!l) return l;
        const on = l.enabled !== false && (want.has(low(l.id)) || want.has(low(l.name)));
        return on === (l.enabled !== false) ? l : Object.assign({}, l, { enabled: false });
      }) });
    }
    return out;
  }

  const api = { parse, findScene, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVStreamView = api;
})();
