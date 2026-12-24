/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KULÜP KİPİ: müzik durunca karartma ve şarkı bölümleri. İkisi de varsayılan kapalı.

   SESSİZLİK. Karar her çıkışta kendi aldığı sesten verilir; Link ya da MIDI saati sürse
   de ses yoksa ekran kararır. Ekran koruyucudan ayrı: o dakikalar sonra yavaşça kısar,
   bu bir iki saniyede keser. Eşik, duyarlılık ayarından bağımsız gerçek düzey (dB).

   BÖLÜMLER. Ölçü, basın ve tizin kendi yakın geçmişine oranı; mutlak düzey değil, kısık
   çalan parça da aynı işler.
     groove     bas sürüyor
     breakdown  bas en az dört vuruştur çekilmiş
     build      bas yokken üst frekanslar yükseliyor
     drop       breakdown ya da build'den sonra bas geri geldi (16 vuruş sürer)
   Panel hesaplar, çıkışlara yollar: ekranlar aynı anda aynı bölümde olsun.

   Saf mantık: çizim visualizer.js'te. */
(function () {
  const SECTIONS = ['none', 'groove', 'breakdown', 'build', 'drop'];
  const CALM_FX = ['strobe', 'flash', 'blackhit', 'chop', 'glitch', 'badtv', 'datamosh', 'zoomblur']; // breakdown'da susan efektler
  const LOW_BEATS = 4;
  const DROP_AFTER = 6; // bundan kısa boşluk (dolgu) drop saydırmaz
  const DROP_BEATS = 16;
  const ACCENT_BEATS = 8;
  const ACCENT_MAX_HZ = 2.8; // saniyede üç parlamanın altında kalsın (WCAG 2.3.1)
  const MSG_TTL = 4000; // ms; panel susarsa bölüm etkisi kalkar

  const num = (v, a, b, d) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  const ease = (dt, tau) => 1 - Math.exp(-Math.max(0, dt) / tau);

  function normalize(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const s = r.silence && typeof r.silence === 'object' ? r.silence : {};
    const p = r.sections && typeof r.sections === 'object' ? r.sections : {};
    return {
      silence: { enabled: s.enabled === true, sec: num(s.sec, 0.5, 30, 1.5), db: num(s.db, -85, -30, -72) },
      sections: { enabled: p.enabled === true, calm: p.calm !== false, accent: p.accent !== false, amount: num(p.amount, 0, 1, 0.5) },
    };
  }

  // ---- sessizlik ----
  // En güçlü tayf kutusu, dB. Bayt ölçeği audio.js bandDb ile aynı: 0 = -90, 255 = -18
  function peakDb(freq) {
    let m = 0;
    for (let i = 1; i < freq.length; i++) if (freq[i] > m) m = freq[i];
    return -90 + (m / 255) * 72;
  }
  /* Bölüm ölçüleri, 0..1. Bas genlik ölçeğinde: dB'de bas davulun gelip gitmesi
     ile sürekli bir alt pad arasındaki fark küçük kalıyordu. */
  function measure(freq, binHz) {
    const at = (hz) => Math.max(1, Math.min(freq.length - 1, Math.round(hz / binHz)));
    let low = 0;
    for (let i = at(35); i <= at(130); i++) low = Math.max(low, freq[i]);
    let high = 0;
    const a = at(2000), b = at(10000);
    for (let i = a; i <= b; i++) high += freq[i];
    return { low: low ? Math.pow(10, ((low / 255) * 72 - 72) / 20) : 0, high: high / (b - a + 1) / 255 };
  }
  class Silence {
    constructor() { this.since = null; this.dark = false; }
    /* now: sn. Ses döner dönmez aydınlanır; kararmak için süre dolmalı. */
    update(db, now, cfg) {
      if (!cfg.enabled) { this.since = null; this.dark = false; return false; }
      if (db > cfg.db) { this.since = null; this.dark = false; return false; }
      if (this.since === null || now < this.since) this.since = now;
      this.dark = now - this.since >= cfg.sec;
      return this.dark;
    }
  }

  // ---- bölümler ----
  class Sections {
    constructor() { this.reset(); }
    reset() {
      this.id = 'none';
      this.at = 0; // bölümün başladığı an
      this.low = 0; // basın hızlı tepesi
      this.lowRef = 0; // yakın geçmişteki olağan tepesi
      this.hiFast = 0;
      this.hiSlow = 0;
      this.lowSince = null;
      this.riseFor = 0;
      this.backFor = 0;
      this.heardAt = null;
      this.rise = 0;
    }
    _to(id, now) { if (this.id !== id) { this.id = id; this.at = now; } }
    /* o: { low, high (measure), silent, bpm, now, dt (sn) } */
    update(o) {
      const now = o.now;
      const dt = Math.min(0.25, Math.max(0, o.dt));
      if (o.silent) { if (this.id !== 'none') { this.reset(); this.at = now; } return this.id; }
      if (this.heardAt === null) { this.heardAt = now; this.at = now; }
      const beat = 60 / (o.bpm >= 60 && o.bpm <= 200 ? o.bpm : 120);
      // Davul vuruşları arasındaki boşluk "bas yok" sayılmasın: tepe bir vuruş boyunca tutulur
      this.low = o.low > this.low ? o.low : this.low + (o.low - this.low) * ease(dt, beat * 0.9);
      this.lowRef += (this.low - this.lowRef) * ease(dt, this.low > this.lowRef ? 1.5 : 40);
      this.hiFast += (o.high - this.hiFast) * ease(dt, 0.8);
      this.hiSlow += (o.high - this.hiSlow) * ease(dt, 6);
      if (now - this.heardAt < 4) return this.id; // başvuru düzeyi otursun

      const ratio = this.lowRef > 0.02 ? this.low / this.lowRef : 0;
      const quiet = this.id === 'breakdown' || this.id === 'build';
      let quietFor = 0; // bas ne kadardır yoktu (geri geldiği karede dolu)
      if (ratio < 0.55) {
        if (this.lowSince === null) this.lowSince = now;
        this.backFor = 0;
      } else if (ratio > 0.75) {
        this.backFor += dt;
        /* Bas sürerken her vuruş sayacı sıfırlar. Bas çekilmişken güçlü dönüş hemen sayılır,
           zayıfsa bir vuruş sürmesi beklenir: tek bir alçak nota drop değildir. */
        if (this.lowSince !== null && this.backFor > (quiet && ratio <= 0.92 ? beat : 0.03)) { quietFor = now - this.lowSince; this.lowSince = null; }
      }
      this.rise = Math.max(0, this.hiFast / Math.max(0.02, this.hiSlow) - 1);
      if (this.lowSince === null) this.riseFor = 0;
      else this.riseFor = this.rise > 0.1 ? this.riseFor + dt : Math.max(0, this.riseFor - dt * 2);

      if (quiet && quietFor > 0) this._to(quietFor >= beat * DROP_AFTER ? 'drop' : 'groove', now);
      else if (this.lowSince !== null && now - this.lowSince >= beat * LOW_BEATS) {
        if (this.riseFor > beat * 2) this._to('build', now);
        else if (!quiet || (this.id === 'build' && this.rise < 0.02 && now - this.at > beat * 8)) this._to('breakdown', now);
      } else if (this.id === 'none' && ratio > 0.75) this._to('groove', now);
      else if (this.id === 'drop' && now - this.at >= beat * DROP_BEATS) this._to('groove', now);
      return this.id;
    }
  }

  // ---- çıkıştaki etki ----
  function cleanMessage(m) {
    if (!m || typeof m !== 'object' || !SECTIONS.includes(m.id) || !Number.isFinite(m.at)) return null;
    return { id: m.id, at: m.at, bpm: num(m.bpm, 0, 999, 0), beatAt: Number.isFinite(m.beatAt) ? m.beatAt : 0 };
  }
  /* Drop vurgusu: 0..1, her vuruşta söner. Hızlı parçada iki (ya da dört) vuruşta bir. */
  function accent(m, wall) {
    if (!m || m.id !== 'drop' || !(m.bpm >= 20)) return 0;
    const beatMs = 60000 / m.bpm;
    if (wall < m.at || wall - m.at > beatMs * ACCENT_BEATS) return 0;
    let step = 1;
    while (1000 / (beatMs * step) > ACCENT_MAX_HZ) step *= 2;
    const from = m.beatAt || m.at;
    const k = (wall - from) / (beatMs * step);
    const phase = k - Math.floor(k);
    return Math.exp(-phase * 4) * (1 - (wall - m.at) / (beatMs * ACCENT_BEATS));
  }
  const grade = (a) => ({ id: 'club-accent', type: 'grade', enabled: true, params: { exposure: a * 1.2, contrast: 1 + a * 0.2, saturation: 1 + a * 0.4, hue: 0, temperature: 0 } });
  /* Efekt zinciri: breakdown'da sert efektler çıkar, drop'ta zincirin sonuna vurgu eklenir.
     Drop'tan önceki bölümlerde vurgu etkisiz (0) durur: derlemesi drop anına kalmasın.
     Etki yoksa gelen dizinin kendisi döner. Anlık efekt düğmeleri buradan geçmez.
     m.seenAt: iletinin bu pencereye vardığı an (duvar saati, ms). */
  function chain(postfx, m, cfg, wall) {
    const c = cfg.sections;
    if (!c.enabled || !m || wall - m.seenAt > MSG_TTL) return postfx;
    const list = Array.isArray(postfx) ? postfx : [];
    const calm = m.id === 'breakdown' && c.calm && list.some((f) => f && CALM_FX.includes(f.type));
    const base = calm ? list.filter((f) => !f || !CALM_FX.includes(f.type)) : postfx;
    const warm = c.accent && c.amount > 0 && (m.id === 'breakdown' || m.id === 'build');
    const a = c.accent ? accent(m, wall) * c.amount : 0;
    return warm || a >= 0.01 ? (Array.isArray(base) ? base : []).concat([grade(a)]) : base;
  }

  const api = { SECTIONS, CALM_FX, MSG_TTL, normalize, peakDb, measure, Silence, Sections, cleanMessage, accent, chain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVClubMode = api;
})();
