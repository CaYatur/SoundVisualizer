/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DJ AĞI: oynatıcı ve mikserlerin yayınladığı vuruş paketleri. Yalnız dinlenir.

   Bağımsız uygulama; herkese açık topluluk belgesinden yazıldı. Yalnız halka açık bir mikser
   kaydıyla sınandı, gerçek aygıtla denenmedi.
   Alanlar ve bilinmeyenler docs/dj-network-notes.md'de.

   Paket her vuruşta gelir: aygıt numarası, parçanın temposu, hız ayarı ve ölçüdeki
   vuruş (1-4). Hangi oynatıcının "ana" olduğu bu pakette yok; onu yalnız ağa aygıt olarak
   katılanlar öğreniyor. Bu yüzden Otomatik'te mikserin temposuna ve vuruşuna uyan oynatıcı
   seçilir; emin olunamazsa durumda söylenir. Mikserin ölçü sayısına güvenilmez.

   Saf mantık: zaman dışarıdan (saniye), soket src/main/dj-tempo.js'te. */
(function () {
  const PORT = 50001;
  const MAGIC = [0x51, 0x73, 0x70, 0x74, 0x31, 0x57, 0x6d, 0x4a, 0x4f, 0x4c];
  const BEAT = 0x28;
  const SIZE = 0x60;
  const MIXER = 0x21;
  const PITCH_ONE = 0x100000;
  const BEATS = 4;
  const MAX_DEVICES = 16;
  const LATE = 0.35; // sn; bundan geç gelen paket gecikme değil, atlama sayılır

  const mod = (a, n) => ((a % n) + n) % n;
  const u16 = (b, o) => (b[o] << 8) | b[o + 1];
  const u32 = (b, o) => b[o] * 0x1000000 + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]);

  // Uint8Array/Buffer → { device, name, bpm, beat } ya da null
  function parseBeat(b) {
    if (!b || b.length < SIZE) return null;
    for (let i = 0; i < MAGIC.length; i++) if (b[i] !== MAGIC[i]) return null;
    if (b[0x0a] !== BEAT || b[0x20] !== 0 || u16(b, 0x22) !== SIZE - 0x24) return null;
    const device = b[0x21];
    const beat = b[0x5c];
    const track = u16(b, 0x5a);
    const bpm = (track / 100) * (u32(b, 0x54) / PITCH_ONE);
    if (!device || beat < 1 || beat > BEATS || track === 0xffff || !(bpm >= 20 && bpm <= 999)) return null;
    let name = '';
    for (let i = 0x0b; i < 0x1f && b[i]; i++) if (b[i] >= 32 && b[i] < 127) name += String.fromCharCode(b[i]);
    return { device, name: name.trim(), bpm, beat };
  }

  class Tracker {
    constructor() { this.devices = new Map(); this.current = 0; this.grid = null; this.sure = false; this.doubt = -Infinity; this.shift = 0; }

    /* Döner: seçili aygıtın vuruşuysa true (ızgara yenilendi) */
    hear(p, now, want) {
      let d = this.devices.get(p.device);
      const fresh = !d || !this._playing(d, now);
      if (!d) {
        if (this.devices.size >= MAX_DEVICES) this._forget(now);
        if (this.devices.size >= MAX_DEVICES) return false;
        d = { device: p.device };
        this.devices.set(p.device, d);
      }
      if (fresh) d.since = now;
      if (fresh) d.grid = null;
      Object.assign(d, { name: p.name, bpm: p.bpm, beat: p.beat, at: now });
      this._lock(d, now);
      this.choose(now, want);
      return this.current === p.device;
    }
    // Vuruş paketi yalnız çalarken gelir. Wi-Fi'de iki paket üst üste kaybolabiliyor
    _playing(d, now) { return now - d.at < Math.max(1.4, (3.7 * 60) / d.bpm); }
    _forget(now) { for (const [k, d] of this.devices) if (now - d.at > 10) this.devices.delete(k); }

    // Aynı tempoda ve aynı anda mı vuruyorlar
    _together(a, b) {
      if (Math.abs(a.bpm - b.bpm) > 0.06) return false;
      const beat = 60 / b.bpm;
      const off = mod(a.grid.beatAt - b.grid.beatAt + beat / 2, beat) - beat / 2;
      return Math.abs(off) < Math.min(0.06, beat * 0.15);
    }

    choose(now, want) {
      const live = Array.from(this.devices.values()).filter((d) => this._playing(d, now));
      let pick = null;
      this.sure = true;
      if (want && want !== 'auto') pick = live.find((d) => d.device === Number(want)) || null;
      else {
        const mixer = live.find((d) => d.device === MIXER);
        let decks = live.filter((d) => d.device !== MIXER);
        if (mixer && decks.length) {
          const match = decks.filter((d) => this._together(d, mixer));
          // Ana oynatıcı değişirken bir vuruş boyunca hiçbiri uymayabilir: eldeki korunur
          if (match.length) decks = match;
          else if (decks.some((d) => d.device === this.current) && now - (this.missed || (this.missed = now)) < 2) decks = decks.filter((d) => d.device === this.current);
          else decks = [];
          if (match.length) this.missed = 0;
        } else this.missed = 0;
        // Uyum sınırında gidip gelen oynatıcı durumu titretmesin: kuşku en az beş saniye sürer
        if (decks.length > 1) this.doubt = now;
        this.sure = decks.length === 1 && now - this.doubt >= 5;
        pick = decks.find((d) => d.device === this.current) || decks.sort((a, b) => a.since - b.since)[0] || mixer || null;
      }
      const id = pick ? pick.device : 0;
      if (id !== this.current) {
        // Mikser ölçüyü bilmiyor: sayım bırakılan oynatıcınınkinden sürer
        if (pick && pick.device === MIXER) {
          const g = this.grid;
          const was = g ? g.bar + Math.round(((pick.grid.beatAt - g.beatAt) * g.bpm) / 60) : 0;
          this.shift = was - pick.grid.bar;
        }
        this.current = id;
      }
      this.grid = pick ? Object.assign({ device: id, beatsPerBar: BEATS, barKnown: id !== MIXER }, pick.grid) : null;
      if (pick && id === MIXER) this.grid.bar = mod(this.grid.bar + this.shift, BEATS);
      return pick;
    }

    /* Aygıtın ızgarası. Paket vuruştan önce gelemez ama gecikebilir: kablosuz ağ yayın
       paketlerini biriktirip 0,3 saniyelik adımlarla veriyor (gerçek bir kayıtta ölçüldü).
       Bu yüzden erken gelen paket ızgarayı hemen çeker, geç gelen tek başına oynatmaz. */
    _lock(d, now) {
      const bar = d.beat - 1;
      const g = d.grid;
      const beat = 60 / d.bpm;
      if (g) {
        // Aradaki vuruş sayısı paketin kendi sayacından; dörtten uzun ara için en yakın tur
        const step = (beat + 60 / g.bpm) / 2;
        const passed = (now - g.beatAt) / step;
        const k = bar - g.bar + BEATS * Math.round((passed - (bar - g.bar)) / BEATS);
        const due = g.beatAt + k * step;
        const late = now - due;
        if (late > -beat / 2 && late < Math.max(beat / 2, LATE)) {
          g.late.push(late);
          if (g.late.length > 24) g.late.shift();
          const least = Math.min(...g.late);
          const near = g.late.slice(-3);
          // Hep geç: ya son 24 vuruşun en erkeni kadar ya da üç vuruş aynı kadar kaymış
          const moved = near.length === 3 && Math.max(...near) - Math.min(...near) < 0.02 ? Math.min(...near) : 0;
          const by = late < 0 ? late : g.late.length === 24 && least > 0 ? least : moved > beat * 0.12 ? moved : 0;
          d.grid = { bpm: d.bpm, beatAt: due + by, bar, late: g.late.map((x) => x - by) };
          return;
        }
      }
      d.grid = { bpm: d.bpm, beatAt: now, bar, late: [0] };
    }

    state(now, want) {
      const pick = this.choose(now, want);
      return {
        device: pick ? pick.device : 0, bpm: pick ? pick.bpm : 0, sure: this.sure, grid: pick ? this.grid : null,
        devices: Array.from(this.devices.values()).filter((d) => now - d.at < 10).sort((a, b) => a.device - b.device)
          .map((d) => ({ device: d.device, name: d.name, bpm: d.bpm, playing: this._playing(d, now), mixer: d.device === MIXER })),
      };
    }
  }

  const api = { PORT, MIXER, SIZE, MAGIC, parseBeat, Tracker };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVDjNetwork = api;
})();
