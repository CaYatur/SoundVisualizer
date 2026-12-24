/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ORTAK VURUŞ SAATİ.

   Bütün tempo kaynakları (ses analizi, MIDI saati, Ableton Link) aynı biçimi
   üretir: ÇIPA. Çıpa kare başına faz değil, "şu anda şu vuruştaydık" bilgisidir:
     { bpm, beatAt, count, beatsPerBar, source, confidence, peers }
   beatAt anında vuruş sayacı tam olarak `count`; count % beatsPerBar === 0 ölçü
   başıdır. Her pencere kendi karesinde yerini buradan hesaplar, kare başına
   ileti gitmez.

   Sayaç kaynak değişince de sürer: yeni kaynağın ölçüsü bozulmadan, eskisine en
   yakın değere (ölçünün katı kadar) kaydırılır. Klip ve sahne sayaçları sıçramaz.

   Elle düzeltmeler (vur, kaydır, ×2, ÷2, "1", kilit) yalnız uygulamanın kendi
   saatini değiştirir, dış kaynağa hiçbir şey yazılmaz. Dış kaynak varken onun
   üstüne bir dönüşüm olarak biner (yer = ham × çarpan + kayma); yokken elle
   tutulan bir ızgara kurar. Ayara yazılmaz, uygulama kapanınca unutulur.

   Saf mantık: zaman (saniye) dışarıdan verilir. */
(function () {
  const RANGES = Object.freeze({ '60-180': [60, 180], '80-160': [80, 160], '120-200': [120, 200], '140-185': [140, 185] });
  const DEFAULT_RANGE = '60-180';
  const MIN_BPM = 20;
  const MAX_BPM = 999;
  const TAP_GAP = 2; // s; daha uzun ara yeni bir vuruş serisi başlatır
  const TAP_MAX = 16;
  const COAST_BEATS = 8; // dış kaynak kesilince ızgara bu kadar vuruş kendi başına sürer

  const okBpm = (b) => Number.isFinite(b) && b >= MIN_BPM && b <= MAX_BPM;
  const mod = (a, n) => ((a % n) + n) % n;
  const bars = (n) => Math.max(1, Math.min(16, Math.round(Number(n)) || 4));

  function options(ts) {
    const o = ts && typeof ts === 'object' ? ts : {};
    const ms = (v) => Math.max(-500, Math.min(500, Number(v) || 0));
    return {
      source: ['link', 'midi', 'dj'].indexOf(o.source) >= 0 ? o.source : 'off',
      range: Object.prototype.hasOwnProperty.call(RANGES, o.range) ? o.range : DEFAULT_RANGE,
      offsetMs: ms(o.offsetMs),
      linkOffsetMs: ms(o.linkOffsetMs),
      audioVisuals: o.audioVisuals === true,
      deckFollow: o.deckFollow === true,
    };
  }
  // Link'in kendi telafisi genel telafinin üstüne eklenir
  function offsetFor(opt, source) { return opt.offsetMs + (source === 'link' ? opt.linkOffsetMs : 0); }

  // ---- ızgara hesabı ----
  function positionAt(g, t) { return g.count + ((t - g.beatAt) * g.bpm) / 60; }
  function timeOf(g, pos) { return g.beatAt + ((pos - g.count) * 60) / g.bpm; }

  /* Çizim penceresinin saati. `t` ile `beatAt` aynı saatte olmalı; `offsetMs`
     artıysa görsel o kadar öne alınır (projektör ya da LED işlemci gecikmesi). */
  function sample(g, t, offsetMs) {
    if (!g || !okBpm(g.bpm) || !Number.isFinite(g.beatAt) || !Number.isFinite(g.count)) return null;
    const n = bars(g.beatsPerBar);
    const beats = positionAt(g, t + (Number(offsetMs) || 0) / 1000);
    const beat = Math.floor(beats);
    const inBar = mod(beats, n);
    return { bpm: g.bpm, beats, beatPhase: beats - beat, beat: Math.floor(inBar) + 1, bar: Math.floor(beats / n), barPhase: inBar / n, beatsPerBar: n };
  }

  /* Tempoyu seçilen aralığa katlar. Aralık bir oktavdan darsa (120–200, 140–185)
     bazı tempoların aralık içinde karşılığı yoktur: 100 → 200 dışarıda, 100 dışarıda.
     O zaman iki adaydan oran olarak aralığa yakın olan alınır; değer uydurulmaz. */
  function foldTo(bpm, range) {
    if (!Number.isFinite(bpm) || bpm <= 0) return 0;
    const [lo, hi] = RANGES[range] || RANGES[DEFAULT_RANGE];
    let v = bpm;
    for (let i = 0; i < 8 && v < lo; i++) v *= 2;
    for (let i = 0; i < 8 && v > hi; i++) v /= 2;
    if (v >= lo) return v;
    return Math.log(lo / v) <= Math.log((v * 2) / hi) ? v : v * 2;
  }

  /* SES IZGARASI. Akıdan bulunan vuruşlar düzensizdir (ara vuruşlar, kaçanlar);
     olduğu gibi kullanılsa faz titrer. Burada vuruşa yavaşça oturan bir ızgara
     tutulur: yakındaki vuruş ızgarayı biraz çeker, uzaktaki sayılmaz, sürekli
     uzaktakiler gelirse ızgara yeniden kurulur. */
  class AudioGrid {
    constructor() { this.g = null; this.miss = 0; this.last = -999; }
    reset() { this.g = null; this.miss = 0; }
    beat(t, bpm, confidence, beatsPerBar) {
      if (!okBpm(bpm)) return;
      this.last = t;
      const n = bars(beatsPerBar);
      const g = this.g;
      if (!g) { this.g = { bpm, beatAt: t, count: 0, beatsPerBar: n, source: 'audio', confidence }; this.miss = 0; return; }
      const pos = positionAt(g, t);
      const near = Math.round(pos);
      const err = pos - near; // vuruş cinsinden
      const at = timeOf(g, near);
      const period = 60 / bpm;
      const close = Math.abs(err) < 0.18;
      this.miss = close ? 0 : this.miss + 1;
      const relock = this.miss >= 8;
      if (relock) this.miss = 0;
      const pull = relock ? 1 : close ? 0.2 : 0;
      this.g = { bpm, beatAt: at + err * pull * period, count: near, beatsPerBar: n, source: 'audio', confidence };
    }
    // Müzik durunca (dört saniye vuruş yok) ses artık bir ızgara iddia etmez
    grid(t, minConfidence) {
      return this.g && t - this.last < 4 && this.g.confidence >= (minConfidence == null ? 0.05 : minConfidence) ? this.g : null;
    }
  }

  /* ELLE KURULAN IZGARA müziğin vuruşlarına yavaşça oturur: yarım BPM'lik bir vurma
     hatası bir dakikada yarım vuruş kaydırırdı. Tempo da çok az düzelir, kurulduğu
     değerin %3'ünden uzağa gitmez. Kilitliyken bu yapılmaz. */
  function settle(g, t, home) {
    const pos = positionAt(g, t);
    const near = Math.round(pos);
    const err = pos - near;
    if (Math.abs(err) >= 0.18) return g;
    const bpm = Math.max(home * 0.97, Math.min(home * 1.03, g.bpm * (1 - 0.01 * err)));
    return Object.assign({}, g, { bpm, beatAt: timeOf(g, near) + (err * 0.15 * 60) / g.bpm, count: near });
  }

  /* VURMA. Aralıkların ortalaması yalnız ilk ve son vuruşa bakar; doğru oturtma
     bütün vuruşları kullanır ve son vuruşun el titremesini fazdan ayıklar. */
  class Tapper {
    constructor() { this.taps = []; this.n = 0; }
    reset() { this.taps = []; this.n = 0; }
    tap(t) {
      if (this.taps.length && t - this.taps[this.taps.length - 1] > TAP_GAP) this.reset();
      this.taps.push(t);
      this.n++;
      if (this.taps.length > TAP_MAX) this.taps.shift();
      const k = this.taps.length;
      if (k < 2) return null;
      const mx = (k - 1) / 2;
      const my = this.taps.reduce((s, v) => s + v, 0) / k;
      let a = 0;
      let b = 0;
      this.taps.forEach((v, i) => { a += (i - mx) * (v - my); b += (i - mx) * (i - mx); });
      const period = a / b;
      if (!(period > 0.12 && period < TAP_GAP)) return null;
      // index: serideki kaçıncı vuruş (0 = ilk vuruş = ölçü başı)
      return { bpm: 60 / period, at: my + mx * period, index: this.n - 1 };
    }
  }

  class Clock {
    constructor() {
      this.audio = new AudioGrid();
      this.tapper = new Tapper();
      this.beatsPerBar = 4;
      this.range = DEFAULT_RANGE;
      this.source = 'off'; // kullanıcının seçtiği dış kaynak
      this.ext = null; // { g: ham ızgara (kesintisiz sayaçlı), until }
      this.mul = 1; // dış ızgaranın üstündeki dönüşüm: yer = ham * mul + off
      this.off = 0;
      this.hold = null; // elle tutulan ızgara
      this.home = 0; // elle kurulan tempo (oturma sınırı)
      this.locked = false;
      this.out = null; // son verilen ızgara
    }

    configure(o) {
      if (o.source !== this.source) {
        this.source = o.source;
        this.ext = null;
        this.mul = 1;
        this.off = 0;
        this.release();
      }
      this.range = o.range;
      this.beatsPerBar = bars(o.beatsPerBar);
    }

    /* Dış kaynağın yeni çıpası. grid.bar: beatAt anındaki vuruşun ölçüdeki yeri
       (0 = ölçü başı). `ttl` saniye içinde yenilenmezse kaynak kesilmiş sayılır. */
    external(source, grid, now, ttl) {
      if (source !== this.source) return;
      if (!grid || !okBpm(grid.bpm) || !Number.isFinite(grid.beatAt)) return;
      const n = bars(grid.beatsPerBar || this.beatsPerBar);
      const raw = { bpm: grid.bpm, beatAt: grid.beatAt, count: 0, beatsPerBar: n, source, confidence: grid.confidence == null ? 1 : grid.confidence, peers: grid.peers || 0 };
      const bar = mod(Math.round(grid.bar || 0), n);
      const from = this.ext ? this.ext.g : null;
      // Önceki sayaca göre beklenen yer; ilk çıpada verilen son ızgaradan
      const want = from ? positionAt(from, raw.beatAt) : this.out ? (positionAt(this.out, raw.beatAt) - this.off) / this.mul : bar;
      raw.count = bar + Math.round((want - bar) / n) * n;
      this.ext = { g: raw, until: now + (ttl || 2) };
    }
    // Akıdan vuruş duyuldu (tempo.js `heard`)
    heard(t, bpm, confidence) {
      this.audio.beat(t, bpm, confidence, this.beatsPerBar);
      if (this.hold && !this.locked) this.hold = settle(this.hold, t, this.home);
    }
    // Kaynak "kesildim" dedi (MIDI durdur, son eş ayrıldı): süre dolmuş sayılır
    lost(source, now) { if (this.ext && source === this.source) this.ext.until = Math.min(this.ext.until, now); }

    _external(now) {
      const e = this.ext;
      if (!e) return null;
      const g = e.g;
      if (now >= e.until + (COAST_BEATS * 60) / g.bpm) { this.ext = null; return null; }
      const pos = positionAt(g, now) * this.mul + this.off;
      const bpm = g.bpm * this.mul;
      const count = Math.floor(pos);
      return {
        bpm, beatAt: now - ((pos - count) * 60) / bpm, count, beatsPerBar: g.beatsPerBar, source: g.source,
        confidence: now < e.until ? g.confidence : g.confidence * 0.5, peers: g.peers, coasting: now >= e.until,
      };
    }

    // Verilen ızgarayı son verilenin sayacına en yakın ölçüye taşır
    _continue(g, now) {
      if (!this.out || !g) return g;
      const n = bars(g.beatsPerBar);
      const d = Math.round((positionAt(this.out, now) - positionAt(g, now)) / n) * n;
      return d ? Object.assign({}, g, { count: g.count + d }) : g;
    }

    /* Bu andaki ızgara ya da null (söylenecek bir şey yok). */
    tick(now) {
      let g = this.hold || this._external(now);
      if (!g) {
        const a = this.audio.grid(now);
        if (a) {
          // Ses ızgarasının sayacı kalıcı kaydırılır: her karede yeniden seçilmesin
          if (!this.out || this.out.source !== 'audio') this.audio.g = this._continue(a, now);
          g = this.audio.g;
        }
      }
      this.out = g || null;
      return this.out;
    }

    // ---- elle düzeltme ----
    _manual(g, now) {
      this.hold = Object.assign({}, g, { source: 'manual', confidence: 1, peers: 0, beatsPerBar: this.beatsPerBar });
      delete this.hold.coasting;
      this.home = this.hold.bpm;
      this.out = this.hold;
      return this.tick(now);
    }
    _live(now) { return this.tick(now); }
    get onExternal() { return !!this.ext && !this.hold; }

    tap(now) {
      const r = this.tapper.tap(now);
      if (this.onExternal) { // tempo dış kaynağın; vurulan an ölçü başı olur
        if (this.tapper.n === 1) this.one(now);
        return this.out ? this.out.bpm : 0;
      }
      if (!r) return 0;
      const bpm = foldTo(r.bpm, this.range);
      if (!okBpm(bpm)) return 0;
      const n = this.beatsPerBar;
      const pos = (r.index * bpm) / r.bpm; // serinin ilk vuruşu ölçü başı
      const count = Math.floor(pos);
      const g = { bpm, beatAt: r.at - ((pos - count) * 60) / bpm, count, beatsPerBar: n };
      this._manual(this._continue(g, now), now);
      return bpm;
    }

    /* "1": şu an ölçü başı. Dış kaynağın fazı güvenilir, yalnız hangi vuruşun ilk
       olduğu değişir; ses ve elle ızgarada faz da bu ana oturur. */
    one(now) {
      const g = this._live(now);
      if (!g) return false;
      const n = bars(g.beatsPerBar);
      if (this.onExternal) {
        const near = Math.round(positionAt(g, now));
        this.off += Math.round(near / n) * n - near;
        this.tick(now);
        return true;
      }
      const pos = positionAt(g, now);
      this._manual({ bpm: g.bpm, beatAt: now, count: Math.round(pos / n) * n }, now);
      return true;
    }

    // Artı değer vuruşu öne alır
    nudge(ms, now) {
      const g = this._live(now);
      if (!g || !Number.isFinite(ms)) return false;
      if (this.onExternal) this.off += (ms / 1000) * (g.bpm / 60);
      else this._manual(Object.assign({}, g, { beatAt: g.beatAt - ms / 1000 }), now);
      this.tick(now);
      return true;
    }

    // ×2 / ÷2: bulunulan ölçünün başı yerinde kalır
    scale(f, now) {
      const g = this._live(now);
      if (!g || !(f > 0) || !okBpm(g.bpm * f)) return false;
      if (this.onExternal && (this.mul * f > 4 || this.mul * f < 0.25)) return false;
      const n = bars(g.beatsPerBar);
      const pos = positionAt(g, now);
      const start = Math.floor(pos / n) * n;
      if (this.onExternal) {
        const raw = (start - this.off) / this.mul;
        this.mul *= f;
        this.off = start - raw * this.mul;
      } else {
        this._manual(Object.assign({}, g, { bpm: g.bpm * f, beatAt: timeOf(g, start), count: start }), now);
      }
      this.tick(now);
      return true;
    }

    // Kilit: tempo ve faz olduğu yerde donar; dış kaynak da sesi de izlemez
    lock(on, now) {
      const want = on == null ? !this.locked : !!on;
      if (!want) { this.release(); return false; }
      const g = this._live(now);
      if (!g) return this.locked;
      this._manual(g, now);
      this.locked = true;
      return true;
    }

    // Elle tutulanı bırak: seçili kaynağa ya da müziğe dön
    release() {
      this.hold = null;
      this.locked = false;
      this.tapper.reset();
    }

    state(now) {
      const g = this.out;
      return {
        source: g ? g.source : 'none', bpm: g ? g.bpm : 0, confidence: g ? g.confidence : 0, peers: g ? g.peers || 0 : 0,
        coasting: !!(g && g.coasting), held: !!this.hold, locked: this.locked, mul: this.mul,
        waiting: this.source !== 'off' && !this.ext, at: g ? sample(g, now) : null,
      };
    }
  }

  /* Pencerelere giden ileti: beatAt duvar saatine çevrilir (ms). Görsel yalnız
     dış kaynağı ve elle tutulanı izler; sesten bulunan vuruş ayar açıksa. */
  function wire(g, wallOf, opt) {
    if (!g || (g.source === 'audio' && !opt.audioVisuals)) return null;
    return {
      bpm: g.bpm, beatAt: wallOf(g.beatAt), count: g.count, beatsPerBar: bars(g.beatsPerBar), source: g.source,
      confidence: Number(g.confidence) || 0, peers: g.peers || 0, offsetMs: offsetFor(opt, g.source),
    };
  }
  // İki ileti aynı ızgarayı mı anlatıyor (yarım milisaniye altı fark yollanmaz)
  function sameWire(a, b, at) {
    if (!a || !b) return a === b;
    if (a.source !== b.source || a.beatsPerBar !== b.beatsPerBar || a.offsetMs !== b.offsetMs || Math.abs(a.bpm - b.bpm) > 1e-4) return false;
    const pa = a.count + ((at - a.beatAt) / 60000) * a.bpm;
    const pb = b.count + ((at - b.beatAt) / 60000) * b.bpm;
    return Math.abs(pa - pb) * (60000 / a.bpm) < 0.5;
  }
  /* Ana süreç ve web sayfası gelen iletiye güvenmez */
  function cleanWire(w) {
    if (!w || typeof w !== 'object') return null;
    const bpm = Number(w.bpm);
    const beatAt = Number(w.beatAt);
    const count = Number(w.count);
    if (!okBpm(bpm) || !Number.isFinite(beatAt) || !Number.isSafeInteger(count)) return null;
    return {
      bpm, beatAt, count, beatsPerBar: bars(w.beatsPerBar), source: ['link', 'midi', 'dj', 'manual', 'audio'].indexOf(w.source) >= 0 ? w.source : 'manual',
      confidence: Math.max(0, Math.min(1, Number(w.confidence) || 0)), peers: Math.max(0, Math.min(999, w.peers | 0)),
      offsetMs: Math.max(-1000, Math.min(1000, Number(w.offsetMs) || 0)),
    };
  }
  /* Çizim penceresi: iletinin ızgarası, `wallMs` anında. Panel saniyede bir
     yeniler; on saniye ses çıkmazsa eski davranışa dönülür. */
  function sampleWire(w, wallMs) {
    if (!w || (Number.isFinite(w.seenAt) && wallMs - w.seenAt > 10000)) return null;
    return sample({ bpm: w.bpm, beatAt: w.beatAt / 1000, count: w.count, beatsPerBar: w.beatsPerBar }, wallMs / 1000, w.offsetMs);
  }

  const api = {
    Clock, AudioGrid, Tapper, RANGES, DEFAULT_RANGE, COAST_BEATS, options, offsetFor, positionAt, timeOf, sample, foldTo,
    wire, sameWire, cleanWire, sampleWire,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVBeatClock = api;
})();
