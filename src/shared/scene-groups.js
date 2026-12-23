/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNE GRUPLARI. Her etkinliğin sahneleri kendi grubunda. `cfg.scenes` düz liste olarak kalır
   (çizelge, klip destesi, telefon ve MCP sahneyi kimliğiyle buluyor); grup sahnenin isteğe bağlı
   `group` alanı, adlar `cfg.sceneGroups` ([{ id, name }]). Grubu olmayan ya da silinmiş bir grubu
   gösteren sahne İLK gruptadır: eski ayarlar göç istemez, başka yoldan gelen sahne kaybolmaz.
   Saf modül: testler tarayıcısız çağırıyor. Adı boş grup arayüzde "Grup A", "Grup B" görünür. */
(function () {
  const FIRST = 'g1';
  const NAME_MAX = 40;
  const arr = (v) => (Array.isArray(v) ? v : []);
  const cleanName = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

  /** Gruplar; hiç yoksa tek örtük grup. Bozuk ve yinelenen kayıtlar elenir. */
  function list(cfg) {
    const seen = new Set();
    const out = [];
    for (const g of arr(cfg && cfg.sceneGroups)) {
      const id = g && typeof g.id === 'string' ? g.id : '';
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, name: cleanName(g.name) });
    }
    return out.length ? out : [{ id: FIRST, name: '' }];
  }
  /** Sahnenin grubu (kimlik). */
  function groupOf(cfg, scene, groups) {
    const gs = groups || list(cfg);
    const id = scene && scene.group;
    return gs.some((g) => g.id === id) ? id : gs[0].id;
  }
  /** Seçili grubun geçerli kimliği (silinmişse ilk grup). */
  function valid(cfg, id) {
    const gs = list(cfg);
    return gs.some((g) => g.id === id) ? id : gs[0].id;
  }
  /** Bir grubun sahneleri, listedeki sırayla. */
  function scenesOf(cfg, id) {
    const gs = list(cfg);
    const want = gs.some((g) => g.id === id) ? id : gs[0].id;
    return arr(cfg && cfg.scenes).filter((s) => s && groupOf(cfg, s, gs) === want);
  }
  const letter = (i) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));

  /* Yazan işlevler cfg'yi yerinde değiştirir; örtük ilk grup ilk yazımda kaydedilir. */
  function add(cfg, id, name) {
    const gs = list(cfg);
    if (!id || gs.some((g) => g.id === id)) return false;
    cfg.sceneGroups = gs.concat([{ id, name: cleanName(name) }]);
    return true;
  }
  function rename(cfg, id, name) {
    const gs = list(cfg);
    const g = gs.find((x) => x.id === id);
    const n = cleanName(name);
    if (!g || !n || g.name === n) return false;
    g.name = n;
    cfg.sceneGroups = gs;
    return true;
  }
  /** Silinen grubun sahnelerinin gideceği komşu grup; son grup silinemez (''). */
  function heir(cfg, id) {
    const gs = list(cfg);
    const i = gs.findIndex((g) => g.id === id);
    return i < 0 || gs.length < 2 ? '' : gs[i ? i - 1 : 1].id;
  }
  function remove(cfg, id) {
    const to = heir(cfg, id);
    if (!to) return '';
    const mine = scenesOf(cfg, id);
    cfg.sceneGroups = list(cfg).filter((g) => g.id !== id);
    mine.forEach((s) => { s.group = to; });
    return to;
  }
  /* Grupların sırası. İlk grup değişebilir: grubu yazılı olmayan sahneler önce bugünkü gruplarına
     bağlanır, adı harften gelen grubun adı da yazılır; yoksa sıra değişince ikisi de kayardı. */
  function order(cfg, ids, nameOf) {
    const gs = list(cfg);
    const next = arr(ids).map((id) => gs.find((g) => g.id === id)).filter(Boolean);
    if (next.length !== gs.length || new Set(next).size !== gs.length || next.every((g, i) => g === gs[i])) return false;
    for (const s of arr(cfg.scenes)) if (s) s.group = groupOf(cfg, s, gs);
    for (const g of gs) if (!g.name && nameOf) g.name = cleanName(nameOf(g.id));
    cfg.sceneGroups = next;
    return true;
  }
  /** Sahneleri gruba taşır; dönen: yeri değişen sahne sayısı. */
  function assign(cfg, ids, id) {
    const gs = list(cfg);
    if (!gs.some((g) => g.id === id)) return 0;
    const want = new Set(ids || []);
    let n = 0;
    for (const s of arr(cfg.scenes)) {
      if (!s || !want.has(s.id) || groupOf(cfg, s, gs) === id) continue;
      s.group = id;
      n++;
    }
    return n;
  }
  /* Grubun yeni sırası düz listeye, o sahnelerin DURDUĞU yerlere yazılır: öbür grupların
     sırası ve yerleri değişmez. */
  function reorder(cfg, id, ordered) {
    const mine = new Set(scenesOf(cfg, id));
    const next = arr(ordered).filter((s) => mine.has(s));
    if (next.length !== mine.size || new Set(next).size !== mine.size) return false;
    let k = 0;
    cfg.scenes = arr(cfg.scenes).map((s) => (mine.has(s) ? next[k++] : s));
    return true;
  }

  const api = { FIRST, NAME_MAX, cleanName, list, groupOf, valid, scenesOf, letter, add, rename, heir, remove, order, assign, reorder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVSceneGroups = api;
})();
