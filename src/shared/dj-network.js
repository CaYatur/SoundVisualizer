/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DJ AĞI: oynatıcı ve mikserlerin yayınladığı vuruş paketleri. Yalnız dinlenir.

   Bağımsız uygulama; herkese açık topluluk belgesinden yazıldı, gerçek aygıtla denenmedi.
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
    constructor() { this.devices = new Map(); this.current = 0; this.grid = null; this.sure = false; this.doubt = -Infinity; }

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
      Object.assign(d, { name: p.name, bpm: p.bpm, beat: p.beat, at: now });
      this.choose(now, want);
      if (this.current !== p.device) return false;
      this._lock(d, now);
      return true;
    }
    // Vuruş paketi yalnız çalarken gelir: iki vuruş atlanınca durmuş sayılır
    _playing(d, now) { return now - d.at < Math.max(1.2, (2.5 * 60) / d.bpm); }
    _forget(now) { for (const [k, d] of this.devices) if (now - d.at > 10) this.devices.delete(k); }

    // Aynı tempoda ve aynı anda mı vuruyorlar
    _together(a, b) {
      if (Math.abs(a.bpm - b.bpm) > 0.06) return false;
      const beat = 60 / b.bpm;
      const off = mod(a.at - b.at + beat / 2, beat) - beat / 2;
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
        this.current = id;
        if (!pick) this.grid = null;
        else if (pick.at !== now) this._lock(pick, pick.at);
      }
      return pick;
    }

    /* Ağdaki gecikme oynaması ızgarayı titretmesin: küçük sapma yumuşatılır, büyüğü
       (atlama, oynatıcı değişimi) hemen alınır. */
    _lock(d, now) {
      const g = this.grid;
      const beat = 60 / d.bpm;
      let at = now;
      let bar = d.beat - 1;
      if (g) {
        const k = Math.round((now - g.beatAt) / beat);
        const err = now - (g.beatAt + k * beat);
        if (g.device === d.device && Math.abs(err) < beat * 0.12) at = now - err * 0.75;
        // Mikser ölçüyü bilmiyor: sayım eldekinden sürer
        if (d.device === MIXER) bar = mod(g.bar + k, BEATS);
      } else if (d.device === MIXER) bar = 0;
      this.grid = { device: d.device, bpm: d.bpm, beatAt: at, bar, beatsPerBar: BEATS, barKnown: d.device !== MIXER };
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
