/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SES KABLOSUNA AKTARMA: saf kurallar (aygıt adı, eşleştirme, döngü). Uygulama kablo kurmaz;
   bilgisayarda kurulu bir sanal ses kablosuna çalar. Kablo adları Windows'ta "X (Sürücü adı)"
   biçimindedir ve kablonun iki ucu farklı addadır ("CABLE Input (…)" / "CABLE Output (…)"):
   aynı kablo olduğunu sürücü adı söyler. */
(function () {
  const CABLE_RE = /vb-?audio|vb-?cable|voicemeeter|virtual (audio )?cable|sanal ses kablo|audio cable|\bcable (input|in|output|out)\b|blackhole|synchronous audio router|\bvac\b|voicemod/i;
  /* Ses değiştirici: "Dummy Output (Voicemod)" çıkışına çalınan ses "Mikrofon (Voicemod)" ucundan
     çıkar (ölçüldü). Kablo gibi çalışır ama kullanıcının sohbet mikrofonudur: kendiliğinden seçilmez. */
  const CHAT_MIC_RE = /voicemod/i;
  const LATENCY = { min: 40, max: 500, def: 80 };

  // Chromium USB aygıtlarının sonuna "(046d:0ab5)" ekler; Windows'un kendi adında yok
  function clean(label) {
    return String(label || '').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').replace(/^Monitor of /i, '').replace(/\s+/g, ' ').trim();
  }
  const low = (s) => clean(s).toLowerCase();
  function isCable(label) { return CABLE_RE.test(clean(label)); }
  function isChatMic(label) { return CHAT_MIC_RE.test(clean(label)); }
  /* "Hoparlör (2- Realtek(R) Audio)" -> "realtek(r) audio". İlk açılan ayraçtan son kapanana. */
  function driverOf(label) {
    const s = clean(label);
    const a = s.indexOf('(');
    const b = s.lastIndexOf(')');
    if (a < 0 || b <= a) return '';
    return s.slice(a + 1, b).replace(/^\d+-\s*/, '').trim().toLowerCase();
  }
  /* Kaynak bu çıkışın sesini geri verir mi? Aynı ad ya da kablonun öbür ucu. */
  function sameDevice(output, source) {
    if (!output || !source) return false;
    if (low(output) === low(source)) return true;
    if (!isCable(output)) return false;
    const d = driverOf(output);
    return !!d && d === driverOf(source);
  }

  function normalize(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const vol = Number(r.volume);
    const lat = Number(r.latencyMs);
    return {
      enabled: r.enabled === true,
      device: typeof r.device === 'string' ? r.device.slice(0, 300) : '',
      deviceLabel: typeof r.deviceLabel === 'string' ? r.deviceLabel.slice(0, 200) : '',
      volume: r.volume != null && Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 1,
      latencyMs: r.latencyMs != null && Number.isFinite(lat) ? Math.round(Math.max(LATENCY.min, Math.min(LATENCY.max, lat))) : LATENCY.def,
    };
  }

  /* Seçilen çıkış listede mi? Önce kimlik, yoksa ad (sürücü yeniden kurulunca kimlik değişir).
     Bulunmazsa null: başka bir çıkışa ASLA düşülmez, ses hoparlöre gitmesin. */
  function resolve(list, device, label) {
    const all = (list || []).filter((d) => d && d.id && d.id !== 'default' && d.id !== 'communications');
    if (!device) return null;
    const byId = all.find((d) => d.id === device);
    if (byId) return byId;
    if (!label) return null;
    const same = all.filter((d) => low(d.label) === low(label));
    return same.length === 1 ? same[0] : null;
  }
  /* Sistemin varsayılan çıkışı: "Varsayılan - Hoparlör (…)" satırının gerçek aygıtı. */
  function defaultOutput(list) {
    const all = (list || []).filter(Boolean);
    const def = all.find((d) => d.id === 'default');
    if (!def) return null;
    const text = low(def.label);
    const real = all.filter((d) => d.id !== 'default' && d.id !== 'communications' && d.label);
    return real.find((d) => text.endsWith(low(d.label))) || null;
  }

  /* Yakalanan ses kabloya gidebilir mi? '' = evet; yoksa neden.
     'default': varsayılan çıkış kablonun kendisi (sistem sesi zaten orada, geri verilirse döner).
     'source' : seçili kaynak kablonun bir ucu.
     'exclude': "şu uygulama dışında her şey" kaynağı bizim kabloya çaldığımızı da yakalar
                (kendimizi hariç tutan sistem sesi, `self`, sorun değil).
     'unknown': varsayılan çıkış henüz bilinmiyor; bilinene kadar susulur. */
  function captureBlock(o) {
    const sources = Array.isArray(o.sources) ? o.sources : [];
    for (const s of sources) {
      if (s && typeof s === 'object' && s.mode === 'exclude' && s.self !== true) return 'exclude';
      if (typeof s !== 'string' || s === 'demo') continue;
      if (s === 'default') {
        if (!o.defaultLabel) return 'unknown';
        if (sameDevice(o.output, o.defaultLabel)) return 'default';
      } else if (sameDevice(o.output, s)) return 'source';
    }
    return '';
  }
  /* Çizelgenin sesi: yakalama onu zaten taşıyorsa iki kez gitmesin; kendisi kabloda çalıyorsa da. */
  function timelineBlock(o) {
    if (o.carried) return 'carried';
    if (o.sink ? o.sink === o.device : (o.defaultLabel && sameDevice(o.output, o.defaultLabel))) return 'default';
    return '';
  }

  const api = { LATENCY, clean, isCable, isChatMic, driverOf, sameDevice, normalize, resolve, defaultOutput, captureBlock, timelineBlock };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.SVCableAudio = api;
})();
