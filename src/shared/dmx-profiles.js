/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DMX ışık profilleri (#439): bir aygıtın kanallarının sırası.
   Art-Net ve sACN aynı profilden aynı kanal verisini üretir (main/artnet.js buildChannels).
   Profil boşsa eski RGB / RGBW ayarı geçerlidir. "Özel" düzen kullanıcının yazdığı kısaltmalarla
   çalışır: "D R G B S" ya da "R G B 0 0 255"; sayı, o kanalda duran sabit değerdir. */
(function () {
  const PROFILES = [
    { id: 'rgb', label: 'RGB', layout: 'R G B' },
    { id: 'rgbw', label: 'RGBW', layout: 'R G B W' },
    { id: 'rgba', label: 'RGBA (amber)', layout: 'R G B A' },
    { id: 'rgbaw', label: 'RGBAW', layout: 'R G B A W' },
    { id: 'rgbawuv', label: 'RGBAW + UV', layout: 'R G B A W U' },
    { id: 'drgb', label: 'Dimmer + RGB', layout: 'D R G B' },
    { id: 'drgbs', label: 'Dimmer + RGB + Strobe', layout: 'D R G B S' },
    { id: 'dsrgbw', label: 'Dimmer + Strobe + RGBW', layout: 'D S R G B W' },
    { id: 'rgbwds', label: 'RGBW + Dimmer + Strobe', layout: 'R G B W D S' },
    { id: 'dimmer', label: 'Yalnız Dimmer', layout: 'D' },
  ];
  const ROLES = 'RGBWAUDS';
  const MAX = 32;

  // Düzen metni → roller. Tanınmayan parça hata olarak döner, sessizce atılmaz.
  function parse(text) {
    const out = [], bad = [];
    for (const w of String(text || '').toUpperCase().split(/[\s,;]+/).filter(Boolean)) {
      if (/^\d+$/.test(w)) { if (+w <= 255) out.push(+w); else bad.push(w); }
      else if (/^[RGBWAUDS]+$/.test(w)) for (const c of w) out.push(c);
      else bad.push(w);
    }
    return { roles: out.slice(0, MAX), bad, tooLong: out.length > MAX };
  }

  // Ayardan geçerli düzen; profil seçilmemişse null (eski yol)
  function rolesOf(cfg) {
    const id = cfg && cfg.profile;
    if (!id) return null;
    if (id === 'custom') { const r = parse(cfg.profileLayout).roles; return r.length ? r : null; }
    const p = PROFILES.find((x) => x.id === id);
    return p ? parse(p.layout).roles : null;
  }

  /* Bir aygıtın kanal değerleri (0..1). rgb: 0..1 renk, brightness: ana parlaklık.
     Dimmer kanalı varsa ışık şiddeti oradan gider, renk kanalları tam ölçekte kalır:
     kısık ışıkta renk 8 bitin birkaç basamağına sıkışmaz. */
  function values(roles, rgb, brightness, strobe) {
    const dim = roles.indexOf('D') >= 0;
    const color = roles.some((r) => typeof r === 'string' && 'RGBWAU'.indexOf(r) >= 0);
    const peak = Math.max(rgb[0], rgb[1], rgb[2]);
    const k = dim ? (peak > 0 ? 1 / peak : 0) : brightness;
    const r = rgb[0] * k, g = rgb[1] * k, b = rgb[2] * k;
    return roles.map((c) => {
      if (typeof c === 'number') return c / 255;
      switch (c) {
        case 'R': return r;
        case 'G': return g;
        case 'B': return b;
        case 'W': return Math.min(r, g, b);
        case 'A': return Math.max(0, Math.min(r, g / 0.75) - b); // kehribar: sarı-turuncu payı
        case 'U': return Math.max(0, Math.min(b, 1) - Math.max(r * 0.5, g)); // mor-mavi payı
        case 'D': return (color ? peak : 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) * brightness;
        default: return strobe; // S
      }
    });
  }

  const api = { PROFILES, ROLES, MAX, parse, rolesOf, values };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVDmxProfiles = api;
})();
