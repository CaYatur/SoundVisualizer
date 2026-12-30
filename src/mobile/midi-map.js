/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TELEFONDA MIDI: gelen baytlar → ayar değeri ya da eylem. DOM ve ağ yok, sınanabilir
   (android/js-tests/midi-map.test.js). Eşleme biçimi masaüstününki (`control.midi.mappings`):
     { id, kind: 'cc'|'note', channel, cc, target, min, max, velocity, relative, deviceId }
   target: ayar yolu ('visualizer.glow'), 'action:nextScene', 'scene:<id>' ya da 'fx:flash'
   (son ikisi yalnız telefonda). */
(function () {
  /** Bayt akışını iletilere böler (USB'de "running status" ve yarım ileti gelebilir). */
  function framer() {
    let st = 0; // geçerli durum baytı; SysEx içinde 0
    let data = [];
    return (bytes) => {
      const out = [];
      for (const b of bytes || []) {
        if (b >= 0xf8) continue; // saat iletileri araya girer, akışı bozmaz
        if (b & 0x80) { st = b < 0xf0 ? b : 0; data = []; continue; }
        if (!st) continue;
        data.push(b);
        const need = (st & 0xf0) === 0xc0 || (st & 0xf0) === 0xd0 ? 1 : 2;
        if (data.length === need) { out.push([st].concat(data)); data = []; }
      }
      return out;
    };
  }

  /** Tek ileti → { kind, channel, num, raw, on } ya da null (saat, SysEx, perde…). */
  function parse(d) {
    if (!d || d.length < 3) return null;
    const st = d[0] & 0xf0;
    if (st !== 0xb0 && st !== 0x90 && st !== 0x80) return null;
    const note = st !== 0xb0;
    return { kind: note ? 'note' : 'cc', channel: (d[0] & 0x0f) + 1, num: d[1], raw: d[2], on: note ? st === 0x90 && d[2] > 0 : d[2] >= 64 };
  }
  const label = (e) => (e.kind === 'cc' ? 'CC ' : 'Nota ') + e.num + ' · ' + e.channel;

  /** Denetleyicinin 0..1 konumunun ayardaki karşılığı (masaüstünde control.js mappedValue). */
  function valueFor(t, m, u01) {
    const u = Math.max(0, Math.min(1, Number(u01) || 0));
    if (Array.isArray(t.steps) && t.steps.length) return t.steps[Math.min(t.steps.length - 1, Math.floor(u * t.steps.length))];
    const lo = m && m.min != null ? +m.min : t.min;
    const hi = m && m.max != null ? +m.max : t.max;
    const v = lo + (hi - lo) * u;
    return t.int ? Math.round(v) : v;
  }
  /** Tersi: ayarın şimdiki değeri düğmenin neresinde (sonsuz düğme buradan yürür). */
  function posOf(t, m, v) {
    if (Array.isArray(t.steps) && t.steps.length) return Math.max(0, t.steps.indexOf(v)) / t.steps.length + 0.5 / t.steps.length;
    const lo = m && m.min != null ? +m.min : t.min;
    const hi = m && m.max != null ? +m.max : t.max;
    return hi === lo ? 0 : Math.max(0, Math.min(1, ((Number(v) || 0) - lo) / (hi - lo)));
  }

  /* Yedekten gelen aygıt kimliği bu telefonda yok: o eşleme bütün aygıtları dinler. */
  function accepts(want, id, known) { return !want || want === 'all' || want === id || known.indexOf(want) < 0; }

  /**
   * o: { target(key) → { min, max, … } ya da null, read(path) → değer,
   *      value(path, v), act(key), hold(key, basılı) }
   * Eylem yalnız yükselirken, bir kez: kaydırıcı yarının üstünde gezinirken tekrarlanmaz.
   */
  function create(o) {
    const up = new Set(); // şu an "basılı" sayılan eşlemeler
    const pos = new Map(); // sonsuz düğmenin yuvarlanmamış yeri
    function one(m, e) {
      const key = String(m.target || '');
      if (/^(action|scene|fx):/.test(key)) {
        const was = up.has(m.id);
        if (e.on === was) return;
        if (e.on) up.add(m.id); else up.delete(m.id);
        if (key.slice(0, 3) === 'fx:') o.hold(key.slice(3), e.on);
        else if (e.on) o.act(key);
        return;
      }
      const t = o.target(key);
      if (!t) return;
      let u;
      if (e.kind === 'cc' && m.relative === 'twos-complement') {
        const step = e.raw < 64 ? e.raw : e.raw - 128;
        if (!step) return;
        /* Tam sayı ve kademeli ayarda her tık yuvarlanınca düğme yerinde sayardı: yer ayrı
           tutulur, ayar başka yerden değiştiyse oradan devam edilir. */
        const now = o.read(key);
        const p = pos.get(m.id);
        const from = p && p.v === now ? p.u : posOf(t, m, now);
        u = Math.max(0, Math.min(1, from + step / 127));
        const v = valueFor(t, m, u);
        pos.set(m.id, { u, v });
        o.value(key, v);
        return;
      }
      if (e.kind === 'note') u = !e.on ? 0 : m.velocity === true ? e.raw / 127 : 1;
      else u = e.raw / 127;
      o.value(key, valueFor(t, m, u));
    }
    return {
      /** Bir ileti. known: takılı aygıtların kimlikleri. */
      feed(e, maps, port, known) {
        for (const m of maps || []) {
          if (!m || m.kind !== e.kind || m.cc !== e.num) continue;
          if (m.channel && m.channel !== e.channel) continue;
          if (port && !accepts(m.deviceId, port, known || [])) continue;
          one(m, e);
        }
      },
      /** Aygıt çıktı ya da MIDI kapandı: basılı kalan efekt bırakılır. */
      release(maps) {
        for (const m of maps || []) if (m && up.has(m.id) && String(m.target).slice(0, 3) === 'fx:') o.hold(String(m.target).slice(3), false);
        up.clear();
        pos.clear();
      },
    };
  }

  const api = { framer, parse, label, valueFor, posOf, accepts, create };
  if (typeof window !== 'undefined') window.SVMidiMap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
