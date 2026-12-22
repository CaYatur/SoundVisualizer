/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* AKIŞKAN BOYA (#295): sıkıştırılamaz akışkan, GPU'da. Hız alanı kendini taşır, sonra
   basınç çözülüp ıraksaması atılır; boya bu alanla sürüklenir. Bantlar beş kaynağı iter,
   vuruş boya patlatır.

   Yeni bir WebGL bağlamı açmaz: gpu-scene.js'in ortak bağlamını ödünç alır, dokuları
   kendisi açar ve dispose() siler. Bağlam yenilenirse (gen) dokular yeniden kurulur.
   Benzetim sabit adımla (1/60 sn) ilerler: dışa aktarım canlıyla aynı. */
(function () {
  const { tone, rgba, rng, onset } = window.SVGenUtil;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (x, d) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const FIXED = 1 / 60;
  const SOURCES = 5;
  const SPLATS = 8;
  const PRESSURE = 18;
  const VERT = '#version 300 es\nin vec2 aPos;\nout vec2 uv;\nvoid main(){ uv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }';
  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nin vec2 uv;\nout vec4 o;\nuniform sampler2D uA, uB;\nuniform vec2 uTx;\nuniform float uK, uAsp;\n';
  /* Hız birimi: kısa kenarın oranı / saniye. uTx = 1/doku boyu; uAsp = en/boy. */
  const PASS = {
    advect: 'uniform vec2 uScale; void main(){ o = texture(uA, uv - uK * texture(uB, uv).xy * uScale); }',
    // Kaynaklar: konum+yarıçap, değer. uK sönüm çarpanı
    splat: `uniform vec4 uP[${SPLATS}]; uniform vec4 uV[${SPLATS}]; uniform int uN;
void main(){
  vec4 c = texture(uA, uv) * uK;
  for (int i = 0; i < uN; i++) { vec2 d = (uv - uP[i].xy) * vec2(max(uAsp, 1.0), max(1.0 / uAsp, 1.0)); c += uV[i] * exp(-dot(d, d) / uP[i].z); }
  o = c;
}`,
    // Girdap güçlendirme: ince dönüşler sayısal sönümle kaybolmasın
    curl: `float w(vec2 p){ return texture(uA, p + vec2(uTx.x, 0)).y - texture(uA, p - vec2(uTx.x, 0)).y - texture(uA, p + vec2(0, uTx.y)).x + texture(uA, p - vec2(0, uTx.y)).x; }
void main(){
  vec2 v = texture(uA, uv).xy;
  vec2 g = vec2(abs(w(uv + vec2(uTx.x, 0))) - abs(w(uv - vec2(uTx.x, 0))), abs(w(uv + vec2(0, uTx.y))) - abs(w(uv - vec2(0, uTx.y))));
  g /= length(g) + 1e-4;
  v += uK * w(uv) * vec2(g.y, -g.x);
  o = vec4(clamp(v, -4.0, 4.0), 0, 1);
}`,
    diverge: 'void main(){ vec2 e = vec2(uTx.x, 0), f = vec2(0, uTx.y); float l = texture(uA, uv - e).x, r = texture(uA, uv + e).x, b = texture(uA, uv - f).y, t = texture(uA, uv + f).y; vec2 c = texture(uA, uv).xy; if (uv.x < uTx.x) l = -c.x; if (uv.x > 1.0 - uTx.x) r = -c.x; if (uv.y < uTx.y) b = -c.y; if (uv.y > 1.0 - uTx.y) t = -c.y; o = vec4(0.5 * (r - l + t - b), 0, 0, 1); }',
    jacobi: 'void main(){ vec2 e = vec2(uTx.x, 0), f = vec2(0, uTx.y); o = vec4((texture(uA, uv - e).x + texture(uA, uv + e).x + texture(uA, uv - f).x + texture(uA, uv + f).x - texture(uB, uv).x) * 0.25, 0, 0, 1); }',
    project: 'void main(){ vec2 e = vec2(uTx.x, 0), f = vec2(0, uTx.y); o = vec4(texture(uA, uv).xy - 0.5 * vec2(texture(uB, uv + e).x - texture(uB, uv - e).x, texture(uB, uv + f).x - texture(uB, uv - f).x), 0, 1); }',
    // Boyanın kalınlığı eğim gibi aydınlatılır: yağlı, kabarık görünür
    show: `void main(){
  vec3 c = max(texture(uA, uv).rgb, 0.0);
  vec2 e = uTx * 1.5;
  float dx = length(texture(uA, uv + vec2(e.x, 0)).rgb) - length(texture(uA, uv - vec2(e.x, 0)).rgb);
  float dy = length(texture(uA, uv + vec2(0, e.y)).rgb) - length(texture(uA, uv - vec2(0, e.y)).rgb);
  vec3 n = normalize(vec3(-dx, -dy, 0.32));
  float l = dot(n, normalize(vec3(-0.45, 0.6, 0.66))), s = pow(max(dot(reflect(vec3(0, 0, -1), n), normalize(vec3(-0.4, 0.55, 0.73))), 0.0), 26.0);
  float m = max(c.r, max(c.g, c.b));
  // Renk tonu korunarak sıkışır: üst üste binen boya beyaza dönmesin
  float k = m * (0.62 + 0.55 * l);
  c *= (1.0 - exp(-k * 1.7)) / max(m, 1e-4);
  c += s * smoothstep(0.05, 0.6, m) * 0.40;
  float a = clamp(max(1.0 - exp(-m * 3.2), max(c.r, max(c.g, c.b))), 0.0, 1.0);
  o = vec4(min(c, a), a);
}`,
  };

  // Bağlam başına bir kez derlenen geçişler; gen değişince yeniden
  let kit = null;
  function getKit(b) {
    if (kit && kit.gl === b.gl && kit.gen === b.gen) return kit;
    const gl = b.gl;
    kit = { gl, gen: b.gen, ok: false, p: {} };
    // Kayan noktalı hedefe çizim: yoksa benzetim yapılamaz, mod yedeğini çizer
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return kit;
    for (const id of Object.keys(PASS)) {
      const r = window.SVGlLink.end(gl, window.SVGlLink.begin(gl, VERT, HEAD + PASS[id], ['aPos']));
      if (!r.ok) { console.warn('[fluid] ' + id + ': ' + r.log); return kit; }
      const l = {};
      for (const u of ['uA', 'uB', 'uTx', 'uK', 'uAsp', 'uScale', 'uP', 'uV', 'uN']) l[u] = gl.getUniformLocation(r.prog, u);
      kit.p[id] = { prog: r.prog, l };
    }
    kit.ok = true;
    return kit;
  }

  class Fluid {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.glow = new window.SVGlow();
      this.s = new window.SVGpuScene.State();
      this.rand = rng(0xf1d0);
      this.hit = onset(0.17);
      this.acc = 0;
      this.clock = 0;
      this.tex = null;
      this.pos = new Float32Array(SPLATS * 4);
      this.vel = new Float32Array(SPLATS * 4);
      this.dye = new Float32Array(SPLATS * 4);
      this.burst = 0;
    }
    resize() {}
    target(gl, w, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f, w, h, ok };
    }
    free() {
      const x = this.tex;
      this.tex = null;
      if (!x || x.gl.isContextLost()) return;
      for (const q of x.all) { x.gl.deleteTexture(q.t); x.gl.deleteFramebuffer(q.f); }
    }
    // Doku boyu yalnız en boy oranına bağlı: uyarlanır çözünürlük benzetimi sıfırlamaz
    fit(b, asp) {
      const key = b.gen + ':' + asp.toFixed(2);
      if (this.tex && this.tex.gl === b.gl && this.tex.key === key) return this.tex.ok;
      this.free();
      const gl = b.gl, size = (n) => [Math.max(8, Math.round(n * Math.max(1, asp))), Math.max(8, Math.round(n * Math.max(1, 1 / asp)))];
      const [sw, sh] = size(144), [dw, dh] = size(420), all = [];
      const mk = (w, h) => { const q = this.target(gl, w, h); all.push(q); return q; };
      const x = { gl, key, all, v: [mk(sw, sh), mk(sw, sh)], p: [mk(sw, sh), mk(sw, sh)], d: mk(sw, sh), c: [mk(dw, dh), mk(dw, dh)] };
      x.ok = all.every((q) => q.ok);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.tex = x;
      return x.ok;
    }
    run(k, id, out, a, b, uK, set) {
      const gl = k.gl, { prog, l } = k.p[id];
      gl.useProgram(prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null);
      if (out) gl.viewport(0, 0, out.w, out.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, a.t);
      gl.uniform1i(l.uA, 0);
      if (l.uB && b) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.uniform1i(l.uB, 1); }
      if (l.uTx) gl.uniform2f(l.uTx, 1 / a.w, 1 / a.h);
      if (l.uK) gl.uniform1f(l.uK, uK);
      if (l.uAsp) gl.uniform1f(l.uAsp, this.asp);
      if (set) set(gl, l);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* Kaynaklar: her bant kendi yörüngesinde; hızı yörüngenin teğeti artı ses. */
    emit(pal) {
      const { s, pos, vel, dye } = this, ax = Math.max(1, this.asp), ay = Math.max(1, 1 / this.asp);
      let n = 0;
      const put = (x, y, r, vx, vy, c, a) => {
        const i = n++ * 4;
        pos[i] = x; pos[i + 1] = y; pos[i + 2] = r;
        vel[i] = vx; vel[i + 1] = vy;
        dye[i] = c[0] / 255 * a; dye[i + 1] = c[1] / 255 * a; dye[i + 2] = c[2] / 255 * a;
      };
      for (let i = 0; i < SOURCES; i++) {
        const e = clamp(s.bands[3 + i * 13] * 0.75 + s.level * 0.25, 0, 1.2), w = 0.45 + i * 0.13, q = this.clock * w + i * 1.257;
        const x = 0.5 + Math.cos(q) * (0.16 + 0.05 * i), y = 0.5 + Math.sin(q * 1.31 + i) * (0.15 + 0.045 * i);
        const a = Math.atan2(Math.cos(q * 1.31 + i) * 1.31, -Math.sin(q)) + Math.sin(this.clock * 0.9 + i * 2.1) * 0.9, f = 0.012 + e * 0.17;
        put(x, y, 0.0012 + e * 0.0022, Math.cos(a) * f, Math.sin(a) * f, pal[i], 0.02 + e * 0.16);
      }
      if (this.burst > 0) {
        // Patlama: ters yönlü iki itiş, ortasında boya
        const x = 0.5 + (this.rand() - 0.5) * 0.62, y = 0.5 + (this.rand() - 0.5) * 0.62, a = this.rand() * TAU, g = 0.05 / ax, h = 0.05 / ay, f = 0.5 + this.burst * 0.9, c = pal[(this.rand() * SOURCES) | 0];
        put(x + Math.cos(a) * g, y + Math.sin(a) * h, 0.004, Math.cos(a) * f, Math.sin(a) * f, c, 0.45 * this.burst + 0.15);
        put(x - Math.cos(a) * g, y - Math.sin(a) * h, 0.004, -Math.cos(a) * f, -Math.sin(a) * f, pal[(this.rand() * SOURCES) | 0], 0.45 * this.burst + 0.15);
        this.burst = 0;
      }
      return n;
    }
    tick(k, pal) {
      const x = this.tex, n = this.emit(pal);
      this.clock += FIXED * (0.55 + this.s.level * 0.8);
      const splat = (vals) => (gl, l) => { gl.uniform1i(l.uN, n); gl.uniform4fv(l.uP, this.pos); gl.uniform4fv(l.uV, vals); };
      const scale = (gl, l) => gl.uniform2f(l.uScale, 1 / Math.max(1, this.asp), 1 / Math.max(1, 1 / this.asp));
      this.run(k, 'advect', x.v[1], x.v[0], x.v[0], FIXED, scale);
      this.run(k, 'splat', x.v[0], x.v[1], null, 0.9945, splat(this.vel));
      this.run(k, 'curl', x.v[1], x.v[0], null, 0.16);
      this.run(k, 'diverge', x.d, x.v[1], null, 0);
      for (let i = 0; i < PRESSURE; i++) { this.run(k, 'jacobi', x.p[1], x.p[0], x.d, 0); x.p.reverse(); }
      this.run(k, 'project', x.v[0], x.v[1], x.p[0], 0);
      this.run(k, 'advect', x.c[1], x.c[0], x.v[0], FIXED, scale);
      this.run(k, 'splat', x.c[0], x.c[1], null, 0.994, splat(this.dye));
    }
    draw(audio, cfg, t, dt) {
      const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height, v = cfg.visualizer || {};
      ctx.clearRect(0, 0, W, H);
      if (!(W > 0 && H > 0)) return;
      const d = this.s.step(audio, dt, num(v.sensitivity, 1) || 1, v), time = num(t, 0);
      this.burst = Math.max(this.burst, this.hit.push(this.s.bass, d));
      this.asp = clamp(W / H, 0.2, 5);
      const pal = [];
      for (let i = 0; i < SOURCES; i++) pal.push(tone(v, cfg, i / (SOURCES - 1 + 0.001), time));
      const cap = window.SVMilkdropSync === true ? 3200000 : 900000, q = Math.min(1, Math.sqrt(cap / (W * H))), w = Math.max(1, Math.round(W * q)), h = Math.max(1, Math.round(H * q));
      const b = window.SVGpuScene.borrow(w, h), k = b && getKit(b);
      if (!k || !k.ok || !this.fit(b, this.asp)) { this.flat(v, cfg, time, W, H); this.glow.apply(this.canvas, v.glow, 0.7); return; }
      this.acc = Math.min(0.1, this.acc + d);
      // 144 Hz'de bazı kareler adımsız geçer, 30 Hz'de kare başına iki adım
      while (this.acc >= FIXED - 1e-6) { this.acc -= FIXED; this.tick(k, pal); }
      const gl = b.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      this.run(k, 'show', null, this.tex.c[0], null, 0);
      gl.activeTexture(gl.TEXTURE0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(b.canvas, 0, b.canvas.height - h, w, h, 0, 0, W, H);
      this.glow.apply(this.canvas, v.glow, 0.5);
    }
    // GPU benzetimi kurulamazsa: bant başına yumuşak ışık lekeleri
    flat(v, cfg, time, W, H) {
      const ctx = this.ctx, m = Math.min(W, H);
      for (let i = 0; i < SOURCES; i++) {
        const e = clamp(this.s.bands[3 + i * 13], 0, 1), a = time * (0.3 + i * 0.07) + i * 1.257, r = m * (0.16 + e * 0.26);
        const x = W * (0.5 + Math.cos(a) * 0.24), y = H * (0.5 + Math.sin(a * 1.3) * 0.22), c = tone(v, cfg, i / SOURCES, time), g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(c, 0.55 + e * 0.4));
        g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    dispose() { this.free(); }
  }

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, { fluid: Fluid });
})();
