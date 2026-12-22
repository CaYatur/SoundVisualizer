/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Görselleştirici modlarının beşinci bölümü: ışıklı, üç boyutlu GPU sahneleri.

   Sözleşme diğer modlarla aynı: new Mode(canvas) -> draw(audio, cfg, t, dt).
   Çizim gpu-scene.js'te (bu dosyadan ÖNCE yüklenir); burada yalnız gölgelendirici,
   renkler ve 2D yedek var. Çıktı önçarpımlı saydam: arkaplan görünür kalır.
   Gölgelendiriciler bu proje için yazıldı. */
(function () {
  const G = window.SVGenUtil;
  const { tone, rgba } = G;
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

  // Stüdyo ışığı: parlak yüzeylerin yansıttığı çevre. Işık kutuları palet renginde.
  const ENV = `
float a0(vec3 d){ return atan(d.x, d.z) * 0.159; }
vec3 env(vec3 d){
  float up = d.y * 0.5 + 0.5;
  vec3 c = mix(palLoop(a0(d) + 0.6) * 0.16, pal(0.5) * 0.34, up);
  float a = atan(d.x, d.z);
  float strip = smoothstep(0.55, 0.95, sin(a * 2.0 + 0.6)) * smoothstep(-0.35, 0.1, d.y) * smoothstep(0.95, 0.55, d.y);
  c += palLoop(a * 0.159 + 0.1) * strip * 1.7;
  float top = smoothstep(0.62, 0.9, d.y + 0.12 * sin(a * 3.0));
  c += mix(vec3(1.0), pal(0.75), 0.25) * top * 2.0;
  float rim = smoothstep(0.1, 0.0, abs(d.y + 0.28 + 0.06 * sin(a * 2.0)));
  c += pal(1.0) * rim * 0.8;
  return c;
}
`;

  // ---------------------------------------------------------------- KROM DAMLA
  const CHROME = { id: 'chromedrops', maxPx: 480000, frag: ENV + `
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
vec4 ball[6];
float map(vec3 p){
  float d = length(p) - (0.52 + uBass * 0.13);
  for (int i = 0; i < 6; i++) d = smin(d, length(p - ball[i].xyz) - ball[i].w, 0.42);
  float w = sin(p.x * 9.0 + uT * 2.1) * sin(p.y * 8.0 - uT * 1.7) * sin(p.z * 9.0 + uT * 1.3);
  return d + w * (0.006 + uTreble * 0.028);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  for (int i = 0; i < 6; i++) {
    float k = float(i), e = spec(0.04 + k * 0.15);
    float a = k * 1.0472 + uT * (0.35 + 0.07 * k);
    float R = 0.62 + e * 0.42;
    ball[i] = vec4(cos(a) * R, sin(uT * 0.7 + k * 2.4) * (0.34 + e * 0.2), sin(a) * R, 0.15 + e * 0.13);
  }
  vec3 ro = vec3(0, 0, 3.6), rd = normalize(vec3(uv, -1.42));
  float b = dot(ro, rd), cc = dot(ro, ro) - 2.4, disc = b * b - cc;
  if (disc < 0.0) { fragOut = vec4(0); return; }
  float t = -b - sqrt(disc), far = -b + sqrt(disc), px = 1.2 / min(uRes.x, uRes.y), best = 1e3, tb = t;
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t);
    if (d / t < best) { best = d / t; tb = t; }
    if (d < 0.0003 || t > far) break;
    t += d * 0.86;
  }
  // Kenar: en yakın geçişin piksele oranı örtülülük olur (pürüzsüz siluet)
  float cov = clamp(1.0 - best / px, 0.0, 1.0);
  if (cov <= 0.0) { fragOut = vec4(0); return; }
  vec3 p = ro + rd * tb;
  vec2 e = vec2(0.006, -0.006);
  vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  vec3 r = reflect(rd, n);
  float f = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
  float ao = clamp(map(p + n * 0.16) / 0.16, 0.0, 1.0);
  vec3 c = env(r) * mix(mix(vec3(0.92), palLoop(p.x * 0.3 + p.y * 0.25 + 0.4), 0.45), vec3(1.0), f) * (0.4 + 0.6 * ao);
  c += palLoop(n.y * 0.4 + 0.3) * f * (0.7 + uLevel);
  c += pow(max(dot(r, normalize(vec3(-0.5, 0.75, 0.6))), 0.0), 90.0) * 2.0;
  fragOut = vec4(tone(c * 1.15) * cov, cov);
}` };

  // ------------------------------------------------------------- 3B BAR HALKASI
  const RING = { id: 'barring', maxPx: 620000, frag: `
const float N = 48.0;
float hgt(float id){ float x = abs(mod(id + N * 0.5, N) - N * 0.5) / (N * 0.5); return 0.05 + spec(x * 0.94) * 0.95; }
float hOf; float idOf;
float map(vec3 p){
  float a = atan(p.z, p.x), s = 6.2831853 / N, id = floor(a / s + 0.5), d = 1e3;
  // Komşu sütun daha yüksek olabilir: en yakın iki dilime bakılır
  float side = sign(a / s - id);
  for (int j = 0; j < 2; j++) {
    float k = id + (j == 0 ? 0.0 : side), h = hgt(k);
    vec3 q = p; q.xz = rot(k * s) * q.xz; q.x -= 1.25;
    vec3 b = abs(q - vec3(0, h * 0.5, 0)) - vec3(0.12, h * 0.5, 0.044);
    float dd = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.014;
    if (dd < d) { d = dd; hOf = h; idOf = k; }
  }
  return d;
}
vec4 bars(vec3 ro, vec3 rd, float tmax, float px, int steps){
  // Halka silindirinin dışı atlanır
  float A = dot(rd.xz, rd.xz), B = dot(ro.xz, rd.xz), C = dot(ro.xz, ro.xz) - 2.1, D = B * B - A * C;
  if (D < 0.0) return vec4(0);
  float t = max((-B - sqrt(D)) / A, 0.0), far = min((-B + sqrt(D)) / A, tmax), best = 1e3, tb = t;
  for (int i = 0; i < steps; i++) {
    if (t > far) break;
    vec3 p = ro + rd * t;
    if (p.y > 1.25 && rd.y > 0.0) break;
    float d = map(p);
    if (d / t < best) { best = d / t; tb = t; }
    if (d < 0.0002) break;
    t += min(d * 0.9, 0.3);
  }
  float cov = clamp(1.0 - best / px, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0);
  vec3 p = ro + rd * tb;
  vec2 e = vec2(0.002, -0.002);
  vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  map(p);
  float h = hOf, x = abs(mod(idOf + N * 0.5, N) - N * 0.5) / (N * 0.5), y = clamp(p.y / h, 0.0, 1.0);
  vec3 base = pal(x);
  vec3 L = normalize(vec3(-0.4, 0.8, 0.5));
  float dif = max(dot(n, L), 0.0), f = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  float sp = pow(max(dot(reflect(rd, n), L), 0.0), 40.0);
  vec3 c = base * (0.10 + 0.45 * dif) + base * y * y * (0.35 + h * 1.5);
  // Tepe kapağı ışıklı: yükseklik uzaktan okunsun
  c += mix(base, vec3(1), 0.45) * smoothstep(0.5, 0.95, n.y) * (0.5 + h);
  c += f * base * 0.6 + sp * 0.6;
  return vec4(c, 1.0) * cov;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  // Halka kısa kenardan biraz geniş: dikey ve kare çerçevede uzaklaşılır
  uv *= mix(1.24, 1.0, smoothstep(1.0, 1.3, uRes.x / uRes.y));
  vec3 ro = vec3(0, 1.75, 3.75);
  ro.xz = rot(uT * 0.25) * ro.xz;
  vec3 ta = vec3(0, -0.02, 0), w = normalize(ta - ro), u = normalize(cross(w, vec3(0, 1, 0))), v = cross(u, w);
  vec3 rd = normalize(uv.x * u + uv.y * v + 1.45 * w);
  float px = 1.1 / min(uRes.x, uRes.y);
  float tf = rd.y < 0.0 ? -ro.y / rd.y : 1e3;
  vec4 c = bars(ro, rd, tf, px, 72);
  if (c.a < 1.0 && tf < 1e2) {
    vec3 p = ro + rd * tf;
    float r = length(p.xz), a = atan(p.z, p.x), s = 6.2831853 / N, id = floor(a / s + 0.5);
    float h = hgt(id), x = abs(mod(id + N * 0.5, N) - N * 0.5) / (N * 0.5);
    float f = 0.16 + 0.6 * pow(1.0 - abs(rd.y), 3.0);
    vec4 m = bars(p + vec3(0, 0.002, 0), vec3(rd.x, -rd.y, rd.z), 1e2, px * 3.0, 40);
    // Zemin: cilalı yüzeydeki yansıma, sütun dibinden yayılan ışık, ortada bas halkası
    vec3 g = m.rgb * f;
    g += pal(x) * h * h * 0.9 * exp(-pow(abs(r - 1.25) * 3.2, 1.5));
    g += pal(0.1) * uBass * 0.5 * exp(-pow((r - 0.55 - uBass * 0.25) * 9.0, 2.0));
    g *= smoothstep(3.0, 1.4, r);
    float ga = clamp(max(g.r, max(g.g, g.b)), 0.0, 1.0);
    c += vec4(g, ga) * (1.0 - c.a);
  }
  vec3 col = tone(c.rgb * 1.3);
  fragOut = vec4(min(col, vec3(1.0)), clamp(max(c.a, max(col.r, max(col.g, col.b))), 0.0, 1.0));
}` };

  // ------------------------------------------------------------------ MÜCEVHER
  const GEM = { id: 'gemstone', maxPx: 800000, frag: ENV + `
/* Dışbükey kesim: taş, düzlemlerin iç tarafı. Kesişim ve iç yansımalar kesin
   hesaplanıyor (adım adım yürüme yok), yüz kenarları keskin kalıyor. */
const int NP = 57;
vec4 pl[NP];
void add(inout int k, float az, float el, float d){ pl[k++] = vec4(cos(el) * cos(az), sin(el), cos(el) * sin(az), d); }
void cut(float puls){
  int k = 0;
  pl[k++] = vec4(0, 1, 0, 0.40);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    add(k, a, 0.62, 0.86 + puls);
    add(k, a + 0.392699, 0.98, 0.625);
    add(k, a + 0.19, 0.42, 0.945 + puls);
    add(k, a - 0.19, 0.42, 0.945 + puls);
    add(k, a, -0.76, 0.70);
    add(k, a + 0.24, -0.70, 0.745);
    add(k, a - 0.24, -0.70, 0.745);
  }
}
float hitOut(vec3 o, vec3 d, out vec3 n){
  float t = 1e3; n = vec3(0, 1, 0);
  for (int i = 0; i < NP; i++) {
    float dn = dot(d, pl[i].xyz);
    if (dn > 1e-5) { float q = (pl[i].w - dot(o, pl[i].xyz)) / dn; if (q < t) { t = q; n = pl[i].xyz; } }
  }
  return t;
}
float hitIn(vec3 o, vec3 d, out vec3 n, out float tx){
  float t = -1e3; tx = 1e3; n = vec3(0, 1, 0);
  for (int i = 0; i < NP; i++) {
    float dn = dot(d, pl[i].xyz), q = (pl[i].w - dot(o, pl[i].xyz)) / dn;
    if (dn < 0.0) { if (q > t) { t = q; n = pl[i].xyz; } } else tx = min(tx, q);
  }
  return t;
}
vec4 shade(vec2 uv){
  vec3 ro = vec3(0, 0, 4.6), rd = normalize(vec3(uv * (1.0 - uBass * 0.07), -2.05));
  mat2 rx = rot(-0.46 + 0.12 * sin(uT * 0.6)), ry = rot(uT * 0.55);
  ro.yz = rx * ro.yz; rd.yz = rx * rd.yz;
  ro.xz = ry * ro.xz; rd.xz = ry * rd.xz;
  vec3 n; float tx, t = hitIn(ro, rd, n, tx);
  if (t > tx || t < 0.0) return vec4(0);
  vec3 p = ro + rd * t;
  float f = 0.05 + 0.95 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 c = env(reflect(rd, n)) * f * 1.4;
  vec3 d = refract(rd, n, 1.0 / 2.1), o = p, body = vec3(1);
  float path = 0.0;
  for (int i = 0; i < 5; i++) {
    vec3 m; float q = hitOut(o + d * 1e-3, d, m);
    path += q; o += d * (q + 1e-3);
    vec3 outR = refract(d, -m, 2.04), outG = refract(d, -m, 2.10), outB = refract(d, -m, 2.17);
    float tir = dot(outG, outG) < 0.5 ? 1.0 : 0.05 + 0.95 * pow(1.0 - max(dot(outG, m), 0.0), 5.0);
    // Renk dağılımı: üç kanal farklı kırılıp çevrenin ayrı yerine bakar
    vec3 e = vec3(dot(outR, outR) < 0.5 ? 0.0 : env(outR).r, dot(outG, outG) < 0.5 ? 0.0 : env(outG).g, dot(outB, outB) < 0.5 ? 0.0 : env(outB).b);
    c += e * body * (1.0 - tir) * 1.5;
    // Yüzler sırayla bir banda bağlı: müzikte tek tek parlar
    float fid = h31(floor(m * 7.0 + 0.5));
    c += palLoop(fid + 0.1) * spec(fid * 0.9) * body * 0.5;
    body *= tir * mix(vec3(0.97), palLoop(0.2 + path * 0.12) * 0.5 + 0.55, 0.5);
    d = reflect(d, -m);
  }
  c += palLoop(p.y * 0.4 + 0.5) * 0.05;
  return vec4(c, 1.0);
}
void main(){
  cut(uBass * 0.02);
  float m = min(uRes.x, uRes.y);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / m + vec2(0, -0.03);
  if (dot(uv, uv) > 0.36) { fragOut = vec4(0); return; }
  vec4 c = vec4(0);
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 2.094 + 0.3;
    vec4 s = shade(uv + vec2(cos(a), sin(a)) * 0.33 / m);
    c += vec4(tone(s.rgb * 1.15), 1.0) * s.a;
  }
  fragOut = c / 3.0;
}` };

  // ---------------------------------------------------------------- IŞIK İPEĞİ
  const SILK = { id: 'lightsilk', maxPx: 700000, frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float asp = uRes.x / uRes.y, x = uv.x / asp;
  float px = 1.0 / uRes.y, edge = smoothstep(0.52, 0.30, abs(x));
  vec3 c = vec3(0);
  // Üç kumaş; her biri ince ışık tellerinden. Tel konumu tayfın kendi noktasıyla kabarır.
  for (int s = 0; s < 3; s++) {
    float fs = float(s);
    vec3 a = pal(fs * 0.36), b = pal(min(fs * 0.36 + 0.42, 1.0));
    float sw = sin(x * (3.4 + fs) + uT * (0.7 + fs * 0.2) + fs * 2.1) * 0.13 + sin(x * (7.3 - fs) - uT * 0.9 + fs) * 0.05;
    float tw = sin(x * (4.6 + fs * 1.3) - uT * (0.8 - fs * 0.12) + fs * 1.7);
    float e = spec(abs(x) * 1.7);
    for (int i = 0; i < 22; i++) {
      float k = float(i) / 21.0 - 0.5;
      float y = sw + k * tw * (0.10 + 0.34 * uLevel + e * 0.30)
        + sin(x * 11.0 + k * 5.0 + uT * 1.6 + fs) * (0.006 + e * 0.045);
      float d = abs(uv.y - y);
      float w = px * 0.9 + 0.0006;
      float g = w / (d + w);
      c += mix(a, b, k + 0.5) * g * g * (0.30 + 0.5 * abs(k) + e * 0.9);
    }
    float body = exp(-pow(abs(uv.y - sw) / (0.05 + abs(tw) * (0.05 + 0.17 * uLevel + e * 0.15)), 2.0));
    c += mix(a, b, 0.5) * body * (0.05 + e * 0.16);
  }
  c = tone(c * edge * 1.35);
  fragOut = vec4(c, max(c.r, max(c.g, c.b)));
}` };

  function make(spec, speed, push, bounds) {
    return class {
      constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.glow = new window.SVGlow();
        this.s = new window.SVGpuScene.State();
        this.layoutBounds = null;
      }
      resize() {}
      draw(audio, cfg, t, dt) {
        const ctx = this.ctx;
        const W = this.canvas.width;
        const H = this.canvas.height;
        const v = cfg.visualizer || {};
        ctx.clearRect(0, 0, W, H);
        const s = this.s;
        const d = s.step(audio, dt, v.sensitivity || 1, v);
        s.t += d * (speed + s.level * push);
        const time = Number.isFinite(t) ? t : 0;
        for (let i = 0; i < 5; i++) s.color(i, tone(v, cfg, i / 4.001, time));
        const r = window.SVGpuScene.draw(ctx, spec, s, W, H);
        if (r === 'none') this.flat(v, cfg, time, W, H);
        if (bounds) {
          const w = Math.min(1, (Math.min(W, H) * bounds) / W);
          const h = Math.min(1, (Math.min(W, H) * bounds) / H);
          this.layoutBounds = { x: 0.5 - w / 2, y: 0.5 - h / 2, w, h };
        }
        if (r !== 'wait') this.glow.apply(this.canvas, v.glow, 0.7);
      }
      // WebGL2 yoksa: aynı ses ve renklerle sade bir tayf halkası
      flat(v, cfg, time, W, H) {
        const ctx = this.ctx;
        const m = Math.min(W, H);
        const n = 64;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1, m * 0.012);
        for (let i = 0; i < n; i++) {
          const b = this.s.bands[Math.min(i, n - 1 - i) * 2 % n];
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const r0 = m * 0.2;
          const r1 = r0 + m * (0.01 + num(b, 0) * 0.2);
          ctx.strokeStyle = rgba(tone(v, cfg, i / n, time), 0.95);
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0);
          ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1);
          ctx.stroke();
        }
      }
      dispose() {}
    };
  }

  const ChromeDrops = make(CHROME, 0.55, 1.3, 0.95);
  const BarRing = make(RING, 0.5, 0.6, 1.15);
  const Gemstone = make(GEM, 0.55, 0.9, 0.9);
  const LightSilk = make(SILK, 0.6, 1.1, 0);

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, {
    chromedrops: ChromeDrops,
    barring: BarRing,
    gemstone: Gemstone,
    lightsilk: LightSilk,
  });
})();
