/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YETENEK KURALI — desteklenmeyen özellik arayüzden gizlenir.

   Arayüz bir özelliği göstermeden önce "bu ev sahibi (host) bunu yapabiliyor mu?"
   diye sorar. Soru işletim sisteminin ADINA değil YETENEĞE bakar: aynı Windows'ta
   masaüstü uygulaması Windows Dynamic Lighting'i sürer, tarayıcı süremez.

   Ev sahibi `window.SV_CAPS` nesnesini kurar: { midi: true, udp: false, ... }.
   - SV_CAPS yoksa (masaüstü, Android) HER ŞEY desteklenir sayılır: bu dosya
     masaüstünün davranışını değiştirmez.
   - Bir yetenek açıkça `false` ise ona bağlı her şey gizlenir.

   Üç yerde uygulanır:
   1. Ayar kartları (admin.js sectionSchema): NEEDS tablosu, kart kimliğine göre;
      kart içindeki denetimler CONTROL_NEEDS ile (ayar yolu ya da eylem).
   2. Sekme kategorileri: bütün kartları gizli kalan kategori gizlenir.
   3. Durağan HTML: `data-needs="udp multiDisplay"` taşıyan öğeler.

   Kaydedilmiş ayarlara dokunulmaz. Gizlemek yalnız arayüzdür; ayar dosyası
   masaüstüne taşınınca özellik eski haliyle geri gelir. */
(function () {
  /* Kart kimliği → gereken yetenekler (hepsi gerekli). Kimlikler admin.js
     sectionSchema'daki `id` alanları. */
  const NEEDS = {
    // Ses
    audiobridge: ['network'],
    // Işık ve ağ çıkışları
    lighting: ['dynamicLighting'],
    lightingUnavailable: ['desktopApp'],
    lightingGeneral: ['network'],
    openrgb: ['network'],
    artnet: ['network'],
    sacn: ['network'],
    wled: ['network'],
    wledSync: ['network'],
    // Sahne
    dynamicTheme: ['mediaSession'],
    // Çıkış
    mapping: ['multiDisplay'],
    display: ['multiDisplay'],
    stream: ['localServer'],
    textureShare: ['textureShare'],
    virtualCamera: ['virtualCamera'],
    flashGuard: ['desktopApp'],
    audioCable: ['audioCable'],
    export: ['videoExport'],
    record: ['recordSave'],
    // Gösteri
    preshow: ['desktopApp'],
    redundancy: ['network'],
    screensaver: ['desktopApp'],
    clubMode: ['desktopApp'],
    outputLayout: ['desktopApp'],
    recovery: ['desktopApp'],
    lyricsLookup: ['lyricsLookup'],
    // Zaman çizelgesi (ses dosyası çözümlemesi ana süreçte)
    timeline: ['timelineAudio'],
    // Denetim
    midi: ['midi'],
    mtc: ['midi'],
    osc: ['network'],
    oscOut: ['network'],
    mqtt: ['network'],
    artnetIn: ['network'],
    tempoSync: ['network'],
    remotePeers: ['network'],
    phoneLink: ['network'],
    gamepad: ['gamepad'],
    mcp: ['localServer'],
    // Kitaplık ve ayarlar
    backup: ['fileSystem'],
    'settings-updates': ['updates'],
  };

  /* Kart içindeki tek tek denetimler: ayar yolu (`path`) ya da eylem (`action:<ad>`). */
  const CONTROL_NEEDS = {
    'audio.excludeSelf': ['systemAudio'],
    'action:repairAudio': ['desktopApp'],
    // Tarayıcı kaydı (MediaRecorder) kodlayıcı ve hız/kalite dengesi seçemiyor
    'export.encoder': ['nativeEncoder'],
    'export.speed': ['nativeEncoder'],
  };

  function caps() {
    return (typeof window !== 'undefined' && window && window.SV_CAPS) || null;
  }

  // Yetenek desteklenmiyor mu? Yalnız açık `false` gizler.
  function has(name) {
    const c = caps();
    if (!c) return true;
    return c[name] !== false;
  }

  function needsOf(id) {
    return NEEDS[String(id || '')] || null;
  }

  function sectionAllowed(id) {
    const n = needsOf(id);
    return !n || n.every(has);
  }

  function controlAllowed(def) {
    if (!def || !caps()) return true;
    const n = (def.path && CONTROL_NEEDS[def.path]) || (def.action && CONTROL_NEEDS['action:' + def.action]) || null;
    return !n || n.every(has);
  }

  function listAllowed(list) {
    if (!list) return true;
    const names = Array.isArray(list) ? list : String(list).split(/[\s,]+/);
    return names.filter(Boolean).every(has);
  }

  /* `data-needs` taşıyan durağan öğeleri gizler. SV_CAPS yoksa hiçbir şey yapmaz. */
  function applyDom(root) {
    if (!caps() || typeof document === 'undefined') return 0;
    const scope = root || document;
    let n = 0;
    scope.querySelectorAll('[data-needs]').forEach((node) => {
      if (!listAllowed(node.getAttribute('data-needs'))) {
        node.hidden = true;
        node.setAttribute('data-cap-hidden', '');
        n++;
      }
    });
    return n;
  }

  /* Desteklenmeyen yetenekleri listeler (tanı için). */
  function missing() {
    const c = caps();
    if (!c) return [];
    return Object.keys(c).filter((k) => c[k] === false).sort();
  }

  const api = { NEEDS, CONTROL_NEEDS, controlAllowed, has, needsOf, sectionAllowed, listAllowed, applyDom, missing, active: () => !!caps() };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && window) window.SVCaps = api;
})();
