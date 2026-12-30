/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GPU SAHNELERİ. Işın izleyen modların (generative5.js, backgrounds-gen4.js) ortak çizicisi.

   Sayfa başına TEK WebGL2 bağlamı: Chromium on altıdan fazlasını eskilerden başlayarak
   kapatıyor, katman başına bağlam açılsaydı kalabalık bir sahne kendi katmanlarını
   söndürürdü. Çizim ortak tuvale yapılıyor ve aynı çağrıda drawImage ile katmana basılıyor;
   sahneler kare arası durum tutmuyor, durum (faz, yumuşatılmış ses) modun kendisinde.

   Dönüş: 'ok' çizildi; 'wait' derleniyor; 'none' WebGL2 yok ya da derlenmedi.
   Son ikisinde modun kendi 2D yedeği çiziyor, ekran boş kalmıyor.

   İç çözünürlük piksel sayısıyla sınırlı (spec.maxPx): 4K çıkışta ışın izleme maliyeti
   sabit kalıyor. Çevrimdışı işte (dışa aktarım) sınır dört katı; hız orada önemsiz. */
(function () {
  const BANDS = 64;
  const ROWS = 256; // tayf geçmişi: saniyede HIST_RATE satır, halka tampon
  const HIST_RATE = 30;
  const VERT = '#version 300 es\nin vec2 aPos;\nvoid main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';
  const HEAD = `#version 300 es
precision highp float;
precision highp int;
out vec4 fragOut;
uniform vec2 uRes;
uniform float uT;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uLevel;
uniform float uP[8];
uniform vec3 uPal[5];
uniform sampler2D uSpec;
float spec(float x){ return texture(uSpec, vec2(clamp(x, 0.0, 1.0) * ${((BANDS - 1) / BANDS).toFixed(6)} + ${(0.5 / BANDS).toFixed(6)}, 0.5)).r * 1.3; }
// Geçmiş tayf: yaş, satır cinsinden (0 = şimdi). Son yazılan satırdan ilerisi okunmaz
uniform sampler2D uHist;
uniform float uHead;
float hist(float x, float age){
  float row = min(uHead - min(age, ${(ROWS - 3).toFixed(1)}), floor(uHead));
  return texture(uHist, vec2(clamp(x, 0.0, 1.0) * ${((BANDS - 1) / BANDS).toFixed(6)} + ${(0.5 / BANDS).toFixed(6)}, (row + 0.5) / ${ROWS.toFixed(1)})).r * 1.3;
}
vec3 pal(float x){
  x = clamp(x, 0.0, 1.0) * 4.0;
  int i = int(min(floor(x), 3.0));
  return mix(uPal[i], uPal[i + 1], smoothstep(0.0, 1.0, x - float(i)));
}
// Uçları birleşik palet: dönen ve tekrarlayan yüzeylerde dikiş görünmesin
vec3 palLoop(float x){ return pal(abs(fract(x) * 2.0 - 1.0)); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0, 1);
  return mix(mix(mix(h31(i), h31(i + e.yxx), f.x), mix(h31(i + e.xyx), h31(i + e.yyx), f.x), f.y),
             mix(mix(h31(i + e.xxy), h31(i + e.yxy), f.x), mix(h31(i + e.xyy), h31(i + e.yyy), f.x), f.y), f.z);
}
// Parlak ışık tek kanalda kırpılmasın, rengi koruyarak sıkışsın
vec3 tone(vec3 c){ c = max(c, 0.0); return 1.0 - exp(-c * 1.25); }
// 8 bitte geniş geçişler basamaklanmasın
vec3 dither(vec3 c){ return c + (h21(gl_FragCoord.xy) - 0.5) / 255.0; }
#line 1
`;

  let canvas = null;
  let gl = null;
  let failed = false; // WebGL2 hiç yok
  let lostDraws = 0;
  let specTex = null;
  let histTex = null;
  let gen = 0; // bağlam her kurulduğunda artar: ödünç alan (fluid.js) kaynaklarını yeniler
  let quad = null;
  let progs = new Map();
  const bytes = new Uint8Array(BANDS);

  function setup() {
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    specTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, specTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, BANDS, 1, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    histTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, histTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, BANDS, ROWS, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gen++;
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    progs = new Map();
  }

  function context() {
    if (gl || failed) return gl;
    canvas = document.createElement('canvas');
    const own = canvas;
    canvas.width = 2;
    canvas.height = 2;
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl || typeof gl.createProgram !== 'function') { gl = null; failed = true; return null; }
    // Sürücü sıfırlanırsa bağlam geri istenir; dönene dek modlar 2D yedeğini çizer
    canvas.addEventListener('webglcontextlost', (e) => { if (own !== canvas) return; e.preventDefault(); progs = new Map(); });
    canvas.addEventListener('webglcontextrestored', () => {
      if (own === canvas) { setup(); return; }
      // Yerine yenisi kuruldu: geç dönen bağlam tarayıcının sınırından yer tutmasın
      const c = own.getContext('webgl2');
      const ext = c && c.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    });
    setup();
    return gl;
  }

  // null: derleniyor; false: derlenmedi
  function program(spec) {
    let p = progs.get(spec.id);
    if (!p) {
      p = { job: window.SVGlLink.begin(gl, VERT, HEAD + spec.frag, ['aPos']), prog: null, bad: false, loc: null };
      progs.set(spec.id, p);
    }
    if (p.job) {
      if (window.SVGlLink.canWait(gl) && !window.SVGlLink.ready(gl, p.job)) return null;
      const r = window.SVGlLink.end(gl, p.job);
      p.job = null;
      if (r.ok) {
        p.prog = r.prog;
        p.loc = {};
        for (const u of ['uRes', 'uT', 'uBass', 'uMid', 'uTreble', 'uLevel', 'uP', 'uPal', 'uSpec', 'uHist', 'uHead']) p.loc[u] = gl.getUniformLocation(r.prog, u);
      } else {
        p.bad = true;
        console.warn('[gpu-scene] ' + spec.id + ': ' + r.log);
      }
    }
    return p.bad ? false : p;
  }

  /* spec: { id, frag, maxPx }; s: { t, bass, mid, treble, level, bands, pal(Float32Array 15), p(Float32Array 8) } */
  function draw(ctx, spec, s, W, H) {
    if (!(W > 0 && H > 0) || !context()) return 'none';
    if (gl.isContextLost()) {
      // Tarayıcı bağlamı geri vermediyse (sınır aşımı) bir süre sonra yenisi kurulur
      if (++lostDraws > 180) { gl = null; canvas = null; lostDraws = 0; }
      return 'none';
    }
    lostDraws = 0;
    const p = program(spec);
    if (!p) return p === null ? 'wait' : 'none';
    const cap = (spec.maxPx || 900000) * (window.SVMilkdropSync === true ? 4 : 1);
    const k = Math.min(1, Math.sqrt(cap / (W * H)));
    const w = Math.max(1, Math.round(W * k));
    const h = Math.max(1, Math.round(H * k));
    // Yalnız büyür: farklı boydaki katmanlar tuvali her karede yeniden ayırmasın
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.useProgram(p.prog);
    for (let i = 0; i < BANDS; i++) bytes[i] = Math.max(0, Math.min(255, (s.bands[i] / 1.3) * 255)) | 0;
    gl.bindTexture(gl.TEXTURE_2D, specTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BANDS, 1, gl.RED, gl.UNSIGNED_BYTE, bytes);
    const L = p.loc;
    gl.uniform2f(L.uRes, w, h);
    gl.uniform1f(L.uT, s.t);
    gl.uniform1f(L.uBass, s.bass);
    gl.uniform1f(L.uMid, s.mid);
    gl.uniform1f(L.uTreble, s.treble);
    gl.uniform1f(L.uLevel, s.level);
    gl.uniform1fv(L.uP, s.p);
    gl.uniform3fv(L.uPal, s.pal);
    gl.uniform1i(L.uSpec, 0);
    if (L.uHist && s.hist) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, histTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BANDS, ROWS, gl.RED, gl.UNSIGNED_BYTE, s.hist);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(L.uHist, 1);
      gl.uniform1f(L.uHead, s.head + s.frac);
    }
    // Bekleyen eski hata bu sahneye yazılmasın
    if (!p.drawn) for (let i = 0; i < 4 && gl.getError(); i++);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* Bağlanması başarılı görünen gölgelendirici sürücüde ilk çizimde de düşebiliyor; o zaman
       ortak tuvalde önceki sahnenin resmi durur. İlk çizim bir kez denetlenir. */
    if (!p.drawn) {
      p.drawn = true;
      if (gl.getError()) { p.bad = true; console.warn('[gpu-scene] ' + spec.id + ': çizilemedi ' + (gl.getProgramInfoLog(p.prog) || '')); return 'none'; }
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, W, H);
    return 'ok';
  }

  /* Ortak bağlamı ödünç ver: kendi dokuları ve geçişleri olan modlar (fluid.js) yeni bir
     WebGL bağlamı açmasın. Alan, işi bitince etkin doku birimini 0'a ve çerçeve tamponunu
     tuvale geri bırakır. */
  function borrow(w, h) {
    if (!context() || gl.isContextLost()) return null;
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
    return { gl, canvas, gen, quad };
  }

  const fin = (v) => (Number.isFinite(v) ? v : 0);

  /* Modun taşıdığı durum: yumuşatılmış ses ve birikmiş faz. Hız sesle değişirken faz
     toplanıyor; t * (1 + bas) olsaydı bas düştüğünde sahne geri sıçrardı. */
  class State {
    constructor() {
      this.t = 0; this.bass = 0; this.mid = 0; this.treble = 0; this.level = 0;
      this.bands = new Float32Array(BANDS);
      this.pal = new Float32Array(15);
      this.p = new Float32Array(8);
    }
    step(audio, dt, sens, range) {
      const d = Math.max(0, Math.min(0.05, fin(dt)));
      const up = 1 - Math.exp(-d * 26);
      const down = 1 - Math.exp(-d * 6);
      for (const k of ['bass', 'mid', 'treble', 'level']) {
        const x = Math.max(0, Math.min(1.3, fin(audio[k]) * sens));
        this[k] += (x - this[k]) * (x > this[k] ? up : down);
      }
      const r = range || {};
      const b = audio.getBars ? audio.getBars(BANDS, r.minFreq || 30, r.maxFreq || 14000, r.spectrum) : null;
      for (let i = 0; i < BANDS; i++) {
        const x = Math.max(0, Math.min(1.3, fin(b ? b[i] : 0) * sens));
        this.bands[i] += (x - this.bands[i]) * (x > this.bands[i] ? up : down);
      }
      return d;
    }
    /* Tayf geçmişini ilerlet: satırlar geçen süreye bağlı, kare hızına değil. */
    record(d) {
      if (!this.hist) { this.hist = new Uint8Array(BANDS * ROWS); this.head = 0; this.frac = 0; this.rows = 0; }
      this.frac += d * HIST_RATE;
      while (this.frac >= 1) {
        this.frac -= 1;
        this.head = (this.head + 1) % ROWS;
        this.rows++;
        const at = this.head * BANDS;
        for (let i = 0; i < BANDS; i++) this.hist[at + i] = Math.max(0, Math.min(255, (this.bands[i] / 1.3) * 255)) | 0;
      }
    }
    color(i, c) { this.pal[i * 3] = c[0] / 255; this.pal[i * 3 + 1] = c[1] / 255; this.pal[i * 3 + 2] = c[2] / 255; }
  }

  window.SVGpuScene = { draw, State, BANDS, HIST_RATE, borrow, gl: () => gl };
})();
