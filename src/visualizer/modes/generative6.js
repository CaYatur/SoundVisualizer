/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Kural ve büyüme modları: yaşam oyunu (#289), dallanan ağaç (#291), kristal büyümesi
   (#292), üçgen ağ (#294), piyano rulosu (#311), neon tüp ızgarası (#312), uçan sözler (#316).

   Sözleşme diğer modlarla aynı: new Mode(canvas) -> draw(audio, cfg, t, dt).
   generative.js'ten (window.SVGenUtil) SONRA yüklenir. Sistemler sabit adımla ilerler,
   rastgelelik tohumlu: dışa aktarım canlıyla aynı, kare hızı sonucu değiştirmez.
   Tuval saydam kalır, altındaki arkaplan görünür. */
(function () {
  const { tone, rgba, rng, onset } = window.SVGenUtil;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (x, d) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const sensOf = (v) => num(v.sensitivity, 1) || 1;
  const loud = (x, sens) => clamp(num(x, 0) * sens, 0, 1.3);
  const stepOf = (dt) => clamp(num(dt, 1 / 60), 0, 0.1);
  const mix = (a, b, k) => [(a[0] + (b[0] - a[0]) * k) | 0, (a[1] + (b[1] - a[1]) * k) | 0, (a[2] + (b[2] - a[2]) * k) | 0];
  const WHITE = [255, 255, 255];

  class Base {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
    }
    resize() {}
    clear() { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); }
    finish(v, k) { this.glow.apply(this.canvas, v.glow, k || 0.8); }
    dispose() {}
  }

  // ---------------------------------------------------------------- YAŞAM OYUNU
  // Kural: [doğuş, hayatta kalma] — komşu sayısının biti
  const bits = (s) => { let m = 0; for (const c of s) m |= 1 << Number(c); return m; };
  const LIFE_RULES = {
    life: [bits('3'), bits('23')],
    highlife: [bits('36'), bits('23')],
    daynight: [bits('3678'), bits('34678')],
    seeds: [bits('2'), 0],
  };
  // Vuruşta ekilen küçük kalıplar: satırlar, 1 = canlı
  const LIFE_STAMPS = [['010', '001', '111'], ['011', '110', '010'], ['0100000', '0001000', '1100111'], ['01111', '10001', '00001', '10010']];
  const LIFE_TONES = 10;

  class LifeGrid extends Base {
    constructor(canvas) {
      super(canvas);
      this.rand = rng(0x11fe);
      this.hit = onset(0.16);
      this.cols = this.rows = 0;
      this.acc = 0;
      this.pop = 0;
      this.shine = 0;
    }
    fit(W, H) {
      const s = Math.min(W, H) / 46;
      const c = clamp(Math.round(W / s), 8, 150), r = clamp(Math.round(H / s), 8, 150);
      if (c === this.cols && r === this.rows) return;
      this.cols = c;
      this.rows = r;
      this.age = new Uint16Array(c * r); // 0 ölü, yoksa kaç kuşaktır canlı
      this.next = new Uint16Array(c * r);
      this.fade = new Float32Array(c * r); // ölen hücrenin sönen izi
      this.rule = '';
    }
    set(x, y) { this.age[((y + this.rows) % this.rows) * this.cols + ((x + this.cols) % this.cols)] = 1; }
    seed(rule, power) {
      const x = (this.rand() * this.cols) | 0, y = (this.rand() * this.rows) | 0;
      if (rule === 'seeds') { this.set(x, y); this.set(x + 1, y); return; }
      if (rule === 'daynight') {
        const R = 4 + power * 7;
        for (let j = -R | 0; j <= R; j++) for (let i = -R | 0; i <= R; i++) if (i * i + j * j < R * R && this.rand() < 0.62) this.set(x + i, y + j);
        return;
      }
      const p = LIFE_STAMPS[(this.rand() * LIFE_STAMPS.length) | 0], fx = this.rand() < 0.5, fy = this.rand() < 0.5;
      p.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '1') this.set(x + (fx ? -i : i), y + (fy ? -j : j)); });
    }
    sow(rule) {
      this.age.fill(0);
      const n = this.cols * this.rows, fill = rule === 'daynight' ? 0.5 : rule === 'seeds' ? 0.02 : 0.2;
      for (let i = 0; i < n; i++) if (this.rand() < fill) this.age[i] = 1;
    }
    evolve(rule) {
      const { cols: C, rows: R, age: a, next: b } = this;
      const [born, stay] = LIFE_RULES[rule];
      let pop = 0;
      for (let y = 0; y < R; y++) {
        const up = ((y + R - 1) % R) * C, at = y * C, dn = ((y + 1) % R) * C;
        for (let x = 0; x < C; x++) {
          const l = (x + C - 1) % C, r = (x + 1) % C;
          const n = (a[up + l] > 0) + (a[up + x] > 0) + (a[up + r] > 0) + (a[at + l] > 0) + (a[at + r] > 0) + (a[dn + l] > 0) + (a[dn + x] > 0) + (a[dn + r] > 0);
          const was = a[at + x], live = ((was ? stay : born) >> n) & 1;
          b[at + x] = live ? Math.min(was + 1, 60000) : 0;
          if (live) pop++; else if (was) this.fade[at + x] = 1;
        }
      }
      this.age = b;
      this.next = a;
      this.pop = pop / (C * R);
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      const rule = Object.prototype.hasOwnProperty.call(LIFE_RULES, v.lifeRule) ? v.lifeRule : 'life';
      this.fit(W, H);
      if (this.rule !== rule) { this.rule = rule; this.sow(rule); }
      const lvl = loud(audio.level, sens), power = this.hit.push(loud(audio.bass, sens), d);
      if (power > 0) {
        const n = 2 + Math.round(power * 5);
        for (let i = 0; i < n; i++) this.seed(rule, power);
        this.shine = Math.max(this.shine, 0.4 + power * 0.6);
      }
      this.acc = Math.min(4, this.acc + d * (5 + lvl * 11));
      while (this.acc >= 1) {
        this.acc -= 1;
        this.evolve(rule);
        // Sönüp giden ya da taşan nüfus yeniden ekilir, ekran boş ya da dolu kalmaz
        if (this.pop < 0.035) for (let i = 0; i < 3; i++) this.seed(rule, 0.4);
        if (rule === 'daynight' && (this.pop < 0.12 || this.pop > 0.88)) this.sow(rule);
      }
      this.shine *= Math.exp(-d * 5);
      this.clear();
      const cw = W / this.cols, ch = H / this.rows, pad = Math.min(cw, ch) * 0.09, melt = Math.exp(-d * 4.5);
      const w = Math.max(0.5, cw - pad * 2), h = Math.max(0.5, ch - pad * 2);
      // Kalabalıkta hücre başına ışık azalır: toplam parlaklık dengede kalır
      const crowd = clamp(1.12 - this.pop * 1.3, 0.55, 1.05);
      const n = this.cols * this.rows;
      for (let k = 0; k < LIFE_TONES; k++) {
        const c = tone(v, cfg, k / (LIFE_TONES - 1), t);
        ctx.fillStyle = rgba(k === 0 ? mix(c, WHITE, 0.55) : mix(c, WHITE, this.shine * 0.35), clamp(crowd * (0.72 + lvl * 0.4), 0, 1));
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const g = this.age[i];
          if (!g || Math.min(LIFE_TONES - 1, (Math.log2(g) * 1.35) | 0) !== k) continue;
          ctx.rect((i % this.cols) * cw + pad, ((i / this.cols) | 0) * ch + pad, w, h);
        }
        ctx.fill();
      }
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = rgba(tone(v, cfg, 0.75, t), 0.09 + k * 0.1);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const f = this.fade[i];
          if (f < 0.03 || this.age[i] || Math.min(3, (f * 4) | 0) !== k) continue;
          ctx.rect((i % this.cols) * cw + pad, ((i / this.cols) | 0) * ch + pad, w, h);
        }
        ctx.fill();
      }
      for (let i = 0; i < n; i++) this.fade[i] *= melt;
      this.finish(v, 0.7);
    }
    dispose() { this.age = this.next = this.fade = null; this.cols = this.rows = 0; }
  }

  // ---------------------------------------------------------------- DALLANAN AĞAÇ
  /* Yeniden yazılan dizgeler (L-sistemi): her kuşakta her harf kuralıyla değişir, sonra
     dizge kaplumbağa komutu olarak okunur. F ilerle, + - dön, [ ] dal aç kapat. */
  const PLANTS = [
    { axiom: 'X', rules: { X: 'F-[[X]+X]+F[+FX]-X', F: 'FF' }, turn: 22.5, gens: 5 },
    { axiom: 'X', rules: { X: 'F[+X][-X]FX', F: 'FF' }, turn: 25.7, gens: 6 },
    { axiom: 'F', rules: { F: 'F[+F]F[-F]F' }, turn: 25.7, gens: 4 },
    { axiom: 'F', rules: { F: 'FF-[-F+F+F]+[+F-F-F]' }, turn: 22.5, gens: 3 },
  ];
  function grow(plant, rand) {
    let s = plant.axiom;
    for (let g = 0; g < plant.gens; g++) {
      let out = '';
      for (const c of s) out += plant.rules[c] || c;
      s = out;
    }
    // Ardışık F tek parça olur; parça: üst parça, dönüş, boy, derinlik, kökten uzaklık
    const seg = [], stack = [];
    let par = -1, turn = 0, depth = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === 'F') {
        let n = 1;
        while (s[i + 1] === 'F') { n++; i++; }
        const from = par < 0 ? 0 : seg[par].far;
        seg.push({ par, turn, len: n, depth, near: from, far: from + n, tip: true, a: 0, x: 0, y: 0, w: 0 });
        if (par >= 0) seg[par].tip = false;
        par = seg.length - 1;
        turn = 0;
      } else if (c === '+' || c === '-') turn += (c === '+' ? 1 : -1) * plant.turn * (0.82 + rand() * 0.36) * Math.PI / 180;
      else if (c === '[') { stack.push(par, turn); depth++; } else if (c === ']') { turn = stack.pop(); par = stack.pop(); depth--; }
    }
    // Kalınlık alt dalların toplamından: gövde kalın, uçlar ince
    for (let i = seg.length - 1; i >= 0; i--) { const q = seg[i]; if (!q.w) q.w = 1; if (q.par >= 0) seg[q.par].w += q.w; }
    let x0 = 0, x1 = 0, y1 = 1, far = 1;
    for (const q of seg) {
      const p = q.par >= 0 ? seg[q.par] : { a: 0, x: 0, y: 0 };
      q.a = p.a + q.turn;
      q.x = p.x + Math.sin(q.a) * q.len;
      q.y = p.y + Math.cos(q.a) * q.len;
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); far = Math.max(far, q.far);
    }
    return { seg, x0, x1, y1, far, widest: Math.sqrt(seg[0].w) };
  }

  class LTree extends Base {
    constructor(canvas) {
      super(canvas);
      this.rand = rng(0x7ee1);
      this.hit = onset(0.14);
      this.kind = 0;
      this.plant();
      this.front = 0.3; // büyüme cephesi: kökten uzaklığın oranı
      this.goal = 0.5;
      this.rest = 0;
      this.fade = 1;
      this.kick = 0;
      this.phase = 0;
    }
    // Ortadaki ağaç ve geniş karede iki yanına daha küçük iki komşu
    plant() { this.grove = [0, 1, 2].map((i) => grow(PLANTS[(this.kind + i) % PLANTS.length], this.rand)); }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      const bass = loud(audio.bass, sens), mid = loud(audio.mid, sens), tre = loud(audio.treble, sens), lvl = loud(audio.level, sens);
      const power = this.hit.push(bass, d);
      if (power > 0) { this.goal = Math.min(1, this.goal + 0.05 + power * 0.1); this.kick = Math.max(this.kick, power); }
      this.kick *= Math.exp(-d * 4);
      this.goal = Math.min(1, this.goal + d * (0.012 + lvl * 0.03));
      this.front += (this.goal - this.front) * (1 - Math.exp(-d * 2.2));
      this.phase += d * (0.7 + mid * 1.4);
      if (this.front > 0.985) this.rest += d * (0.5 + lvl);
      if (this.rest > 7) this.fade -= d / 1.4;
      if (this.fade <= 0) {
        this.kind = (this.kind + 1) % PLANTS.length;
        this.plant();
        this.front = 0.06; this.goal = 0.22; this.rest = 0; this.fade = 1;
      }
      const open = 1 + bass * 0.16 + this.kick * 0.14, tall = 1 + lvl * 0.05;
      const thick = clamp(num(v.lineWidth, 3) / 3, 0.3, 4) * Math.min(W, H) * 0.0105;
      const T = 7;
      const paths = [];
      for (let i = 0; i < T * 4; i++) paths.push([]);
      const tips = [], wideFrame = W > H * 1.3, oy = H * 0.95;
      for (let g = 0; g < (wideFrame ? 3 : 1); g++) {
      const { seg, x0, x1, y1, far, widest } = this.grove[g], size = g ? 0.7 - g * 0.06 : 1;
      const unit = Math.min((H * 0.88 * size) / y1, (W * (wideFrame ? 0.4 : 0.9) * size) / Math.max(1, x1 - x0));
      const ox = W * (g ? (g === 1 ? 0.2 : 0.8) : 0.5) - ((x0 + x1) / 2) * unit;
      const cut = Math.min(1, this.front * (1 + g * 0.05)) * far;
      for (let i = 0; i < seg.length; i++) {
        const q = seg[i], p = q.par >= 0 ? seg[q.par] : null;
        if (q.near >= cut) { q.on = false; continue; }
        q.on = true;
        const k = Math.min(1, (cut - q.near) / q.len), bend = 0.012 + mid * 0.02;
        q.a = (p ? p.a : 0) + q.turn * open + Math.sin(this.phase + q.far * 0.11 + q.depth) * bend * (p ? 1 : 0.3);
        const sx = p ? p.x : ox, sy = p ? p.y : oy;
        q.x = sx + Math.sin(q.a) * q.len * unit * k * tall;
        q.y = sy - Math.cos(q.a) * q.len * unit * k * tall;
        const wi = Math.min(3, (Math.sqrt(q.w) / widest) * 4 | 0);
        paths[Math.min(T - 1, (q.far / far) * T | 0) * 4 + wi].push(sx, sy, q.x, q.y);
        if (q.tip || k < 1) tips.push(q);
      }
      }
      this.clear();
      ctx.save();
      ctx.globalAlpha = clamp(this.fade, 0, 1);
      ctx.lineCap = 'round';
      const WIDTH = [0.16, 0.32, 0.6, 1];
      for (let i = 0; i < paths.length; i++) {
        const p = paths[i];
        if (!p.length) continue;
        ctx.strokeStyle = rgba(mix(tone(v, cfg, (i >> 2) / (T - 1), t), WHITE, this.kick * 0.25), 0.95);
        ctx.lineWidth = Math.max(1, thick * WIDTH[i & 3]);
        ctx.beginPath();
        for (let j = 0; j < p.length; j += 4) { ctx.moveTo(p[j], p[j + 1]); ctx.lineTo(p[j + 2], p[j + 3]); }
        ctx.stroke();
      }
      // Uçlar tizle açan çiçekler
      const r = Math.min(W, H) * (0.0022 + tre * 0.0075 + this.kick * 0.004);
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = rgba(mix(tone(v, cfg, 0.35 + k * 0.3, t), WHITE, 0.4), 0.9);
        ctx.beginPath();
        for (let i = k; i < tips.length; i += 3) { ctx.moveTo(tips[i].x + r, tips[i].y); ctx.arc(tips[i].x, tips[i].y, r * (0.7 + (i % 4) * 0.2), 0, TAU); }
        ctx.fill();
      }
      ctx.restore();
      this.finish(v, 0.7);
    }
    dispose() { this.grove = []; }
  }

  // ---------------------------------------------------------------- KRİSTAL BÜYÜMESİ
  /* Difüzyonla sınırlı kümelenme: rastgele yürüyen tanecik kümeye değince yapışır. Vuruş
     yeni tanecik salar. Mesafe birimi tanecik çapı; ızgara yalnız komşu aramak için. */
  const DLA_R = 104, DLA_G = DLA_R * 2 + 8, DLA_MAX = 5200, DLA_RINGS = 24;
  class Dendrite extends Base {
    constructor(canvas) {
      super(canvas);
      this.rand = rng(0xd1a0);
      this.hit = onset(0.16);
      this.px = new Float32Array(DLA_MAX);
      this.py = new Float32Array(DLA_MAX);
      this.par = new Int16Array(DLA_MAX);
      this.mass = new Uint16Array(DLA_MAX);
      this.grid = new Int16Array(DLA_G * DLA_G);
      this.spin = 0;
      this.flash = 0;
      this.restart();
    }
    restart() {
      this.grid.fill(-1);
      this.n = 0;
      this.R = 1;
      this.due = 0;
      this.fade = 1;
      this.add(0, 0, -1);
      for (let i = 0; i < 260; i++) this.walk();
    }
    add(x, y, parent) {
      const i = this.n++;
      this.px[i] = x; this.py[i] = y; this.par[i] = parent; this.mass[i] = 1;
      this.grid[(Math.floor(y) + DLA_G / 2) * DLA_G + Math.floor(x) + DLA_G / 2] = i;
      this.R = Math.max(this.R, Math.hypot(x, y));
      for (let p = parent, guard = 0; p >= 0 && guard < DLA_MAX; p = this.par[p], guard++) this.mass[p] = Math.min(65535, this.mass[p] + 1);
    }
    walk() {
      const { rand, grid } = this;
      let a = rand() * TAU, x = Math.cos(a) * (this.R + 2), y = Math.sin(a) * (this.R + 2);
      for (let k = 0; k < 3000; k++) {
        const r = Math.hypot(x, y);
        if (r > this.R * 2 + 24) { a = rand() * TAU; x = Math.cos(a) * (this.R + 2); y = Math.sin(a) * (this.R + 2); continue; }
        a = rand() * TAU;
        // Kümeden uzaktayken tek adımda sınıra kadar gider
        const s = r > this.R + 3 ? r - this.R - 1.5 : 1;
        x += Math.cos(a) * s;
        y += Math.sin(a) * s;
        const gx = Math.floor(x) + DLA_G / 2, gy = Math.floor(y) + DLA_G / 2;
        if (gx < 1 || gy < 1 || gx >= DLA_G - 1 || gy >= DLA_G - 1) continue;
        let near = -1, best = 1.21;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const q = grid[(gy + j) * DLA_G + gx + i];
          if (q < 0) continue;
          const e = (this.px[q] - x) ** 2 + (this.py[q] - y) ** 2;
          if (e < best) { best = e; near = q; }
        }
        if (near >= 0) {
          const e = Math.sqrt(best) || 1;
          this.add(this.px[near] + (x - this.px[near]) / e, this.py[near] + (y - this.py[near]) / e, near);
          return;
        }
      }
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      const lvl = loud(audio.level, sens), bass = loud(audio.bass, sens), power = this.hit.push(bass, d);
      if (power > 0) { this.due += 25 + power * 90; this.flash = Math.max(this.flash, power); }
      this.flash *= Math.exp(-d * 4.5);
      this.spin += d * (0.03 + lvl * 0.06);
      this.due += d * (14 + lvl * 110);
      const full = this.n >= DLA_MAX - 1 || this.R >= DLA_R - 2;
      if (full) { this.due = 0; this.fade -= d / 3; if (this.fade <= 0) this.restart(); } else {
        // Kare başına üst sınır: birikim sonraki karelere yayılır, takılma olmaz
        for (let k = 0; k < 60 && this.due >= 1 && this.R < DLA_R - 2 && this.n < DLA_MAX - 1; k++) { this.due -= 1; this.walk(); }
        this.due = Math.min(this.due, 240);
      }
      const lv = audio.getBars(DLA_RINGS, v.minFreq, v.maxFreq, v.spectrum);
      const zoom = (Math.min(W, H) * 0.49) / clamp(this.R * 1.05, 34, DLA_R), px = this.px, py = this.py;
      const base = clamp(num(v.lineWidth, 3) / 3, 0.3, 4) * Math.max(1, zoom * 0.42);
      this.clear();
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(this.spin);
      ctx.scale(zoom, zoom);
      ctx.lineCap = 'round';
      const paths = [];
      for (let i = 0; i < DLA_RINGS * 3; i++) paths.push([]);
      for (let i = 1; i < this.n; i++) {
        const r = Math.min(DLA_RINGS - 1, (Math.hypot(px[i], py[i]) / DLA_R) * DLA_RINGS | 0), m = this.mass[i];
        paths[r * 3 + (m > 140 ? 2 : m > 14 ? 1 : 0)].push(i);
      }
      for (let k = 0; k < paths.length; k++) {
        const p = paths[k];
        if (!p.length) continue;
        const ring = (k / 3) | 0, e = clamp(num(lv[ring], 0) * sens, 0, 1);
        const c = tone(v, cfg, ring / (DLA_RINGS - 1), t);
        ctx.strokeStyle = rgba(mix(c, WHITE, clamp(e * 0.45 + this.flash * 0.25, 0, 0.8)), clamp((0.5 + e * 0.6) * this.fade, 0, 1));
        ctx.lineWidth = (base * [0.75, 1.35, 2.3][k % 3] * (1 + e * 0.9)) / zoom;
        ctx.beginPath();
        for (const i of p) { const q = this.par[i]; ctx.moveTo(px[q], py[q]); ctx.lineTo(px[i], py[i]); }
        ctx.stroke();
      }
      ctx.restore();
      this.finish(v);
    }
  }

  // ---------------------------------------------------------------- ÜÇGEN AĞ
  /* Delaunay üçgenlemesi (Bowyer–Watson): hiçbir noktanın başka üçgenin çevrel çemberine
     girmediği ağ. Topoloji bir kez kurulur; noktalar yerinde salınır, ağ titremez. */
  function delaunay(xs, ys, n) {
    const X = Float64Array.from(xs), Y = Float64Array.from(ys), all = [...X.subarray(0, n)], px = all.concat([-400, 400, 0]), py = [...Y.subarray(0, n)].concat([-400, -400, 600]);
    const circle = (a, b, c) => {
      const ax = px[a], ay = py[a], bx = px[b] - ax, by = py[b] - ay, cx = px[c] - ax, cy = py[c] - ay, D = 2 * (bx * cy - by * cx) || 1e-12;
      const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy, ux = (cy * b2 - by * c2) / D, uy = (bx * c2 - cx * b2) / D;
      return [a, b, c, ax + ux, ay + uy, ux * ux + uy * uy];
    };
    let tri = [circle(n, n + 1, n + 2)];
    for (let i = 0; i < n; i++) {
      const edge = new Map(), keep = [];
      for (const q of tri) {
        if ((px[i] - q[3]) ** 2 + (py[i] - q[4]) ** 2 >= q[5]) { keep.push(q); continue; }
        for (const [a, b] of [[q[0], q[1]], [q[1], q[2]], [q[2], q[0]]]) {
          const k = Math.min(a, b) * 4096 + Math.max(a, b);
          if (edge.has(k)) edge.set(k, null); else edge.set(k, [a, b]);
        }
      }
      for (const e of edge.values()) if (e) keep.push(circle(e[0], e[1], i));
      tri = keep;
    }
    return tri.filter((q) => q[0] < n && q[1] < n && q[2] < n).map((q) => [q[0], q[1], q[2]]);
  }

  class Mesh extends Base {
    constructor(canvas) {
      super(canvas);
      this.hit = onset(0.16);
      this.wave = 9; // merkezden yayılan vuruş halkasının yarıçapı
      this.push = 0;
      this.phase = 0;
      this.key = '';
    }
    fit(W, H) {
      const asp = clamp(W / H, 0.2, 5), key = asp.toFixed(2);
      if (key === this.key) return;
      this.key = key;
      const rand = rng(0xde1a), cell = 2 / 11, c = Math.max(3, Math.round((2 * Math.max(1, asp)) / cell)), r = Math.max(3, Math.round((2 * Math.max(1, 1 / asp)) / cell));
      const X = [], Y = [], hold = [];
      for (let j = 0; j <= r + 2; j++) for (let i = 0; i <= c + 2; i++) {
        // Kenar noktaları kadranın dışında: ağ kenara kadar dolar
        X.push(((i - 1 + 0.5 * (j % 2) + (rand() - 0.5) * 0.7) / c) * 2 - 1);
        Y.push(((j - 1 + (rand() - 0.5) * 0.7) / r) * 2 - 1);
        hold.push(rand() * TAU);
      }
      this.n = X.length;
      this.hx = Float32Array.from(X); this.hy = Float32Array.from(Y); this.ph = Float32Array.from(hold);
      this.x = new Float32Array(this.n); this.y = new Float32Array(this.n); this.z = new Float32Array(this.n);
      // Üçgenleme ekrandaki şekilde yapılır, yoksa geniş ekranda ince üçgenler çıkar
      this.ax = Math.max(1, asp); this.ay = Math.max(1, 1 / asp);
      this.tri = delaunay(X.map((q) => q * this.ax), Y.map((q) => q * this.ay), this.n);
      this.cellX = 1 / c; this.cellY = 1 / r;
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      this.fit(W, H);
      const lv = audio.getBars(32, v.minFreq, v.maxFreq, v.spectrum), lvl = loud(audio.level, sens), power = this.hit.push(loud(audio.bass, sens), d);
      if (power > 0) { this.wave = 0; this.push = power; }
      this.wave += d * 2.4;
      this.phase += d * (0.35 + lvl * 0.5);
      const far = Math.hypot(this.ax, this.ay), m = Math.min(W, H);
      for (let i = 0; i < this.n; i++) {
        const ux = this.hx[i], uy = this.hy[i], rad = Math.hypot(ux * this.ax, uy * this.ay), f = clamp(rad / far, 0, 1) * 31;
        const a = f | 0, b = Math.min(31, a + 1), e = clamp((num(lv[a], 0) + (num(lv[b], 0) - num(lv[a], 0)) * (f - a)) * sens, 0, 1.2);
        const ring = this.push * Math.exp(-((rad - this.wave) ** 2) * 14) * Math.exp(-this.wave * 0.9);
        const q = this.phase + this.ph[i];
        // Yükseklik: bant enerjisi, salınım ve vuruş halkası. Üçgenin ışığı bunun eğiminden
        this.z[i] = e * (0.55 + 0.45 * Math.sin(this.ph[i] * 3.1)) + 0.16 * Math.sin(q * 1.3) + ring;
        const k = 1 + e * 0.05 + ring * 0.08;
        this.x[i] = (0.5 + (ux * k + Math.cos(q) * this.cellX * 0.32) * 0.5) * W;
        this.y[i] = (0.5 + (uy * k + Math.sin(q * 1.2) * this.cellY * 0.32) * 0.5) * H;
      }
      this.clear();
      const { x, y, z } = this, style = ['fill', 'wire', 'both'].includes(v.meshStyle) ? v.meshStyle : 'both';
      ctx.lineJoin = 'round';
      if (style !== 'wire') {
        const lift = m * 0.2;
        for (const q of this.tri) {
          const [a, b, c] = q, e1x = x[b] - x[a], e1y = y[b] - y[a], e1z = (z[b] - z[a]) * lift, e2x = x[c] - x[a], e2y = y[c] - y[a], e2z = (z[c] - z[a]) * lift;
          let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
          const L = Math.hypot(nx, ny, nz) * (nz < 0 ? -1 : 1) || 1;
          const lit = clamp((nx * -0.5 + ny * -0.62 + nz * 0.6) / L, 0, 1), zz = (z[a] + z[b] + z[c]) / 3;
          const gx = (x[a] + x[b] + x[c]) / (3 * W), gy = (y[a] + y[b] + y[c]) / (3 * H);
          const col = tone(v, cfg, clamp(gx * 0.7 + gy * 0.3, 0, 1), t), s = 0.16 + lit * 0.62 + clamp(zz, 0, 1) * 0.35;
          const cc = s < 1 ? [col[0] * s | 0, col[1] * s | 0, col[2] * s | 0] : mix(col, WHITE, clamp(s - 1, 0, 0.7));
          ctx.fillStyle = ctx.strokeStyle = rgba(cc, 1);
          ctx.lineWidth = 1; // komşu yüzlerin arasında saç teli boşluk kalmasın
          ctx.beginPath();
          ctx.moveTo(x[a], y[a]); ctx.lineTo(x[b], y[b]); ctx.lineTo(x[c], y[c]);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      if (style !== 'fill') {
        const wire = style === 'wire', lw = num(v.lineWidth, 3) * m / 1080;
        for (let k = 0; k < 6; k++) {
          ctx.strokeStyle = wire ? rgba(mix(tone(v, cfg, k / 5, t), WHITE, 0.15), 0.35 + k * 0.12) : 'rgba(255,255,255,' + (0.03 + k * 0.07).toFixed(2) + ')';
          ctx.lineWidth = Math.max(0.6, lw * (wire ? 0.5 + k * 0.22 : 0.35 + k * 0.06));
          ctx.beginPath();
          for (const q of this.tri) {
            const zz = (z[q[0]] + z[q[1]] + z[q[2]]) / 3;
            if (Math.min(5, clamp(zz, 0, 1) * 7 | 0) !== k) continue;
            ctx.moveTo(x[q[0]], y[q[0]]); ctx.lineTo(x[q[1]], y[q[1]]); ctx.lineTo(x[q[2]], y[q[2]]); ctx.closePath();
          }
          ctx.stroke();
        }
      }
      this.finish(v, 0.6);
    }
  }

  // ---------------------------------------------------------------- PİYANO RULOSU
  /* Tayftan yarım seslik bantlar, içlerinden tepeler nota sayılır. Derin çözümleme açıksa
     nota sınıfı (kroma) süzgeç olur: üst tınılar ayrı nota gibi çıkmaz. */
  const KEYS = 49, KEY_LOW = 48; // Do3 … Do7 (MIDI 48 … 96)
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  const NOTE_MAX = 400, NOTE_SPAN = 5; // ekranda duran saniye
  const HZ_LOW = 440 * Math.pow(2, (KEY_LOW - 0.5 - 69) / 12), HZ_HIGH = 440 * Math.pow(2, (KEY_LOW + KEYS - 0.5 - 69) / 12);
  class PianoRoll extends Base {
    constructor(canvas) {
      super(canvas);
      this.now = 0;
      this.open = new Int16Array(KEYS).fill(-1); // tuşun açık notası
      this.lit = new Float32Array(KEYS);
      this.quiet = new Float32Array(KEYS); // açık notanın kesintisiz sustuğu süre
      this.key = new Uint8Array(NOTE_MAX);
      this.on = new Float64Array(NOTE_MAX);
      this.off = new Float64Array(NOTE_MAX).fill(-99);
      this.vel = new Float32Array(NOTE_MAX);
      this.head = 0;
      this.x = new Float32Array(KEYS);
      this.val = new Float32Array(KEYS);
      let white = 0;
      for (let i = 0; i < KEYS; i++) { const b = BLACK[(KEY_LOW + i) % 12]; this.x[i] = b ? white : white + 0.5; if (!b) white++; }
      this.white = white;
    }
    listen(audio, v, sens, d) {
      const lv = audio.getBars(KEYS, HZ_LOW, HZ_HIGH, { scale: 'log', attack: 0.01, release: 0.09, smooth: 0, spread: 0 });
      const an = audio.analysis, ch = an && an.chromaSmooth;
      let cm = 0, top = 0;
      if (ch) for (let i = 0; i < 12; i++) cm = Math.max(cm, ch[i]);
      for (let i = 0; i < KEYS; i++) {
        const gate = cm > 1e-4 ? 0.35 + 0.65 * clamp((ch[(KEY_LOW + i) % 12] / cm) * 1.3, 0, 1) : 1;
        this.val[i] = clamp(num(lv[i], 0) * sens, 0, 1.4) * gate;
        top = Math.max(top, this.val[i]);
      }
      const need = Math.max(0.2, top * 0.55);
      for (let i = 0; i < KEYS; i++) {
        const q = this.val[i], peak = q >= (i ? this.val[i - 1] : 0) && q > (i < KEYS - 1 ? this.val[i + 1] : 0);
        const cur = this.open[i];
        if (cur >= 0) {
          // Tek karelik düşüş notayı bölmez; komşu tuş belirgin biçimde baskınsa nota ona geçer
          const beaten = !peak && Math.max(i ? this.val[i - 1] : 0, i < KEYS - 1 ? this.val[i + 1] : 0) > q * 1.25;
          this.quiet[i] = q < need * 0.5 || beaten ? this.quiet[i] + d : 0;
          if (this.quiet[i] === 0) this.off[cur] = this.now;
          if (this.quiet[i] > 0.09) this.open[i] = -1;
          else this.vel[cur] = Math.max(this.vel[cur], Math.min(1, q));
        } else if (peak && q > need && !(i && this.open[i - 1] >= 0 && this.quiet[i - 1] === 0) && !(i < KEYS - 1 && this.open[i + 1] >= 0 && this.quiet[i + 1] === 0)) {
          this.quiet[i] = 0;
          const k = this.head;
          this.head = (k + 1) % NOTE_MAX;
          for (let j = 0; j < KEYS; j++) if (this.open[j] === k) this.open[j] = -1;
          this.key[k] = i; this.on[k] = this.off[k] = this.now; this.vel[k] = Math.min(1, q);
          this.open[i] = k;
        }
      }
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      this.now += d;
      this.listen(audio, v, sens, d);
      this.clear();
      const kh = Math.min(H * 0.16, W * 0.16), top = H - kh, ww = W / this.white, bw = ww * 0.62, speed = top / NOTE_SPAN;
      const color = (i) => tone(v, cfg, Math.floor(i / 12) / 4 + (i % 12) / 60, t);
      const wide = (i) => (BLACK[(KEY_LOW + i) % 12] ? bw : ww * 0.8);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let o = 0; o <= 4; o++) ctx.fillRect(o * 7 * ww, 0, Math.max(1, W * 0.0008), top);
      const g = ctx.createLinearGradient(0, 0, 0, top);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      for (let k = 0; k < NOTE_MAX; k++) {
        const end = this.open[this.key[k]] === k ? this.now : this.off[k];
        const y1 = top - (this.now - end) * speed, y0 = top - (this.now - this.on[k]) * speed;
        if (y1 < 0 || this.on[k] <= 0) continue;
        const i = this.key[k], w = wide(i), x = this.x[i] * ww - w / 2, h = Math.max(w * 0.5, y1 - y0), y = y1 - h;
        const a = clamp((y1 / top) * 1.6, 0, 1), c = color(i);
        ctx.fillStyle = rgba(c, a * (0.45 + this.vel[k] * 0.5));
        const r = Math.min(w * 0.3, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgba(mix(c, WHITE, 0.6), a * 0.5);
        ctx.fillRect(x + w * 0.16, y + r, w * 0.12, Math.max(0, h - r * 2));
      }
      const fall = Math.exp(-d * 9);
      for (let i = 0; i < KEYS; i++) this.lit[i] = this.open[i] >= 0 ? Math.max(this.lit[i], 0.4 + 0.6 * this.vel[this.open[i]]) : this.lit[i] * fall;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < KEYS; i++) {
        const black = BLACK[(KEY_LOW + i) % 12];
        if (black !== pass) continue;
        const w = black ? bw : ww, h = black ? kh * 0.62 : kh, x = this.x[i] * ww - w / 2, e = this.lit[i], gap = Math.max(1, ww * 0.05), c = color(i);
        if (e > 0.02) { // tuşun üstüne vuran ışık
          const lg = ctx.createLinearGradient(0, top - kh, 0, top);
          lg.addColorStop(0, rgba(c, 0)); lg.addColorStop(1, rgba(c, e * 0.55));
          ctx.fillStyle = lg;
          ctx.fillRect(x, top - kh, w, kh);
        }
        ctx.fillStyle = rgba(mix(black ? [18, 19, 26] : [226, 229, 238], c, clamp(e, 0, 0.92)), 1);
        ctx.fillRect(x + (black ? 0 : gap / 2), top, w - (black ? 0 : gap), h);
      }
      ctx.fillStyle = rgba(tone(v, cfg, 0.5, t), 0.9);
      ctx.fillRect(0, top - Math.max(1, H * 0.0025), W, Math.max(1, H * 0.0025));
      this.finish(v, 0.7);
    }
  }

  // ---------------------------------------------------------------- NEON TÜP IZGARASI
  const TUBE_HUES = 9, TUBE_STEPS = 6;
  class TubeGrid extends Base {
    constructor(canvas) {
      super(canvas);
      this.hit = onset(0.15);
      this.key = '';
      this.pattern = 0;
      this.beats = 0;
      this.run = 0;
      this.kick = 0;
    }
    fit(W, H) {
      const asp = clamp(W / H, 0.2, 5), key = asp.toFixed(2);
      if (key === this.key) return;
      this.key = key;
      const c = Math.max(4, Math.round(8 * Math.max(1, asp))), r = Math.max(4, Math.round(8 * Math.max(1, 1 / asp))), rand = rng(0x7be5);
      this.c = c; this.r = r;
      const s = [];
      for (let j = 0; j <= r; j++) for (let i = 0; i < c; i++) s.push([i + 0.5, j, 1, rand()]);
      for (let j = 0; j < r; j++) for (let i = 0; i <= c; i++) s.push([i, j + 0.5, 0, rand()]);
      this.seg = s;
      this.e = new Float32Array(s.length);
    }
    want(q, lv, sens) {
      const [x, y, flat, rnd] = q, { c, r } = this;
      const band = (f) => clamp(num(lv[clamp(f, 0, 0.999) * 32 | 0], 0) * sens, 0, 1.1);
      const cx = Math.abs(x / c - 0.5) * 2, cy = Math.abs(y / r - 0.5) * 2;
      if (this.pattern === 0) { // tayf sütunları ortadan açılır
        const e = band(cx);
        return cy < e * 1.05 ? 0.35 + e * 0.75 : 0;
      }
      if (this.pattern === 1) { // merkezden halkalar
        const rad = Math.max(cx, cy);
        return band(rad) * (0.35 + 0.65 * Math.max(0, Math.cos((rad * 3 - this.run) * TAU)));
      }
      if (this.pattern === 2) { // çapraz akan bantlar
        const k = x / c + y / r * 0.6;
        return band(((k * 1.3) % 1)) * Math.pow(Math.max(0, Math.sin((k * 2.5 - this.run) * TAU)), 2) * 1.35;
      }
      return rnd * 0.72 < band(rnd) * (flat ? 1 : 0.92) ? 0.4 + band(rnd) * 0.7 : 0; // tüp başına bant
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      this.fit(W, H);
      const lv = audio.getBars(32, v.minFreq, v.maxFreq, v.spectrum), lvl = loud(audio.level, sens), power = this.hit.push(loud(audio.bass, sens), d);
      if (power > 0) { this.kick = Math.max(this.kick, power); if (++this.beats % 16 === 0) this.pattern = (this.pattern + 1) % 4; }
      this.kick *= Math.exp(-d * 6);
      this.run += d * (0.25 + lvl * 0.9);
      const up = 1 - Math.exp(-d * 30), down = 1 - Math.exp(-d * 5), n = this.seg.length;
      const B = [];
      for (let i = 0; i < TUBE_HUES * TUBE_STEPS; i++) B.push([]);
      for (let i = 0; i < n; i++) {
        const q = this.seg[i], w = clamp(this.want(q, lv, sens) + this.kick * 0.18, 0, 1);
        this.e[i] += (w - this.e[i]) * (w > this.e[i] ? up : down);
        const hue = Math.min(TUBE_HUES - 1, ((q[0] / this.c) * 0.75 + (q[1] / this.r) * 0.25) * TUBE_HUES | 0);
        B[hue * TUBE_STEPS + Math.min(TUBE_STEPS - 1, this.e[i] * TUBE_STEPS | 0)].push(q);
      }
      this.clear();
      const pad = Math.min(W, H) * 0.05, sx = (W - pad * 2) / this.c, sy = (H - pad * 2) / this.r, len = Math.min(sx, sy) * 0.33, thin = Math.min(sx, sy) * 0.055 * clamp(num(v.lineWidth, 3) / 3, 0.4, 3);
      ctx.lineCap = 'round';
      const lay = (list, width, style) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = Math.max(0.6, width);
        ctx.beginPath();
        for (const q of list) {
          const x = pad + q[0] * sx, y = pad + q[1] * sy;
          if (q[2]) { ctx.moveTo(x - len, y); ctx.lineTo(x + len, y); } else { ctx.moveTo(x, y - len); ctx.lineTo(x, y + len); }
        }
        ctx.stroke();
      };
      const cols = [];
      for (let h = 0; h < TUBE_HUES; h++) cols.push(tone(v, cfg, h / (TUBE_HUES - 1), t));
      // Önce bütün ışımalar, sonra camlar: komşu tüpün ışıması yananın üstüne binmesin
      for (let h = 0; h < TUBE_HUES; h++) for (let k = 1; k < TUBE_STEPS; k++) {
        const list = B[h * TUBE_STEPS + k], e = k / (TUBE_STEPS - 1);
        if (!list.length) continue;
        lay(list, thin * 6, rgba(cols[h], 0.07 * e));
        lay(list, thin * 3.2, rgba(cols[h], 0.2 * e));
      }
      for (let h = 0; h < TUBE_HUES; h++) for (let k = 0; k < TUBE_STEPS; k++) {
        const list = B[h * TUBE_STEPS + k], e = k / (TUBE_STEPS - 1);
        if (!list.length) continue;
        lay(list, thin * 1.5, rgba(cols[h], 0.13 + e * 0.8));
        if (k > 1) lay(list, thin * 0.6, rgba(mix(cols[h], WHITE, 0.45 + e * 0.45), 0.35 + e * 0.65));
      }
      this.finish(v);
    }
  }

  // ---------------------------------------------------------------- UÇAN SÖZLER
  const BURST_MAX = 90;
  class TypeBurst extends Base {
    constructor(canvas) {
      super(canvas);
      this.rand = rng(0x7e47);
      this.hit = onset(0.17);
      this.live = [];
      this.next = 0;
      this.wait = 0;
      this.src = null;
    }
    pieces(v) {
      const text = String(v.burstText == null ? '' : v.burstText).trim().slice(0, 400) || 'BEAT', unit = v.burstUnit === 'letter' ? 'letter' : 'word';
      if (this.src !== unit + text) {
        this.src = unit + text;
        this.list = unit === 'letter' ? Array.from(text.replace(/\s+/g, '')) : text.split(/\s+/);
        this.next = 0;
      }
      return this.list;
    }
    emit(list, power, n) {
      for (let k = 0; k < n; k++) {
        const a = this.rand() * TAU, s = 0.35 + this.rand() * 0.4 + power * 0.5;
        if (this.live.length >= BURST_MAX) this.live.shift();
        this.live.push({
          s: list[this.next++ % list.length], x: Math.cos(a) * 0.05, y: Math.sin(a) * 0.05, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8 - 0.12,
          z: 0.62 + this.rand() * 0.3, vz: 0.35 + power * 0.75, rot: (this.rand() - 0.5) * 0.5, vr: (this.rand() - 0.5) * 1.6, age: 0, life: 1.7 + this.rand() * 0.9, size: 0.55 + power * 0.6, hue: this.rand(),
        });
      }
    }
    draw(audio, cfg, t, dt) {
      const { ctx } = this;
      const W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {}, sens = sensOf(v), d = stepOf(dt);
      const list = this.pieces(v), many = v.burstUnit === 'letter' ? 6 : 2, power = this.hit.push(loud(audio.bass, sens), d);
      this.wait += d;
      if (power > 0) { this.emit(list, power, many + Math.round(power * many)); this.wait = 0; }
      // Vuruşsuz bölümde seyrek ve küçük: ekran bütünüyle boş kalmasın
      if (this.wait > 0.7 || (!this.live.length && this.wait > 0.02)) { this.emit(list, 0.05, 1); this.wait = 0; }
      const m = Math.min(W, H), drag = Math.exp(-d * 0.9);
      this.clear();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 ' + 100 + 'px "Segoe UI", system-ui, sans-serif';
      ctx.lineJoin = 'round';
      const keep = [];
      for (const p of this.live) {
        p.age += d;
        p.vx *= drag; p.vy = p.vy * drag + d * 0.22; p.vz *= drag;
        p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; p.rot += p.vr * d;
        if (p.age < p.life) keep.push(p);
      }
      this.live = keep;
      // Uzaktan yakına sırayla
      for (const p of keep.slice().sort((a, b) => a.z - b.z)) {
        const pop = 1 - Math.exp(-p.age * 16), out = clamp((p.life - p.age) / 0.7, 0, 1), long = Math.max(1, Array.from(p.s).length);
        // Uzun kelime kadrana sığacak kadar küçülür
        const px = Math.min(m * 0.17 * p.size, (W * 0.62) / long) * p.z * (0.4 + pop * 0.6) * (1 + (1 - pop) * 0.5);
        const c = tone(v, cfg, p.hue, t), flash = Math.exp(-p.age * 7);
        ctx.save();
        ctx.translate(W / 2 + p.x * m * p.z, H / 2 + p.y * m * p.z);
        ctx.rotate(p.rot);
        ctx.scale(px / 100, px / 100);
        ctx.globalAlpha = out * clamp(p.z, 0, 1);
        ctx.strokeStyle = rgba([c[0] * 0.25 | 0, c[1] * 0.25 | 0, c[2] * 0.25 | 0], 0.75);
        ctx.lineWidth = 9;
        ctx.strokeText(p.s, 0, 0);
        ctx.fillStyle = rgba(mix(c, WHITE, 0.12 + flash * 0.8), 1);
        ctx.fillText(p.s, 0, 0);
        ctx.restore();
      }
      ctx.restore();
      this.finish(v, 0.7);
    }
    dispose() { this.live = []; }
  }

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, {
    lifegrid: LifeGrid,
    ltree: LTree,
    dendrite: Dendrite,
    trimesh: Mesh,
    pianoroll: PianoRoll,
    tubegrid: TubeGrid,
    typeburst: TypeBurst,
  });
  window.SVDelaunay = delaunay;
})();
