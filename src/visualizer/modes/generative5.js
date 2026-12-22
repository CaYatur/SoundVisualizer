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

  // ---------------------------------------------------------------- KARA DELİK
  /* Işın, deliğin çekimiyle bükülerek yürür: diskin arkası üstten ve alttan görünür, ince
     ışık halkası kendiliğinden çıkar. Ufkun içi opak siyah, geri kalanı saydam. */
  const HOLE = { id: 'blackhole', maxPx: 420000, frag: `
const float R0 = 2.1, R1 = 5.6;
vec4 disk(vec3 p, vec3 rd){
  float r = length(p.xz), a = atan(p.z, p.x), x = (r - R0) / (R1 - R0);
  // Dış kenar tayfla kabarır; iki yarı aynalı, dikiş yok
  float e = spec(abs(a) / 3.14159265 * 0.9), lim = 0.70 + e * 0.42;
  if (x < 0.0 || x > lim) return vec4(0);
  // İçerisi hızlı döner. Sarılma sonsuza gitmesin: iki kısa döngü birbirine karışır
  float sum = 0.0, w = 5.5 / pow(r, 1.5);
  for (int k = 0; k < 2; k++) {
    float ph = fract(uT * 0.16 + float(k) * 0.5), an = a + w * ph * 6.0;
    vec3 q = vec3(cos(an) * r * 0.9, sin(an) * r * 0.9, r * 3.4 + float(k) * 7.0);
    float n = noise3(q * vec3(1.0, 1.0, 1.5)) * 0.62 + noise3(q * vec3(2.6, 2.6, 3.4) + 4.0) * 0.38;
    sum += n * (1.0 - abs(ph * 2.0 - 1.0));
  }
  float band = spec(0.02 + x * 0.85), streak = smoothstep(0.22, 0.80, sum);
  float dens = streak * smoothstep(0.0, 0.07, x) * smoothstep(lim, lim * 0.55, x);
  // Bize doğru dönen yan daha parlak
  vec3 vel = normalize(vec3(-p.z, 0.0, p.x));
  float beam = pow(1.0 + 0.42 * dot(vel, -rd), 3.0);
  vec3 c = mix(mix(vec3(1.0, 0.96, 0.9), pal(0.9), smoothstep(-0.05, 0.14, x)), pal(clamp(0.72 - x * 0.75, 0.0, 1.0)), smoothstep(0.08, 0.55, x));
  c *= (0.32 + 1.35 * band + uBass * 0.35) * beam * (1.25 - x * 0.45);
  return vec4(c * dens, clamp(dens * 1.15, 0.0, 0.96));
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  // Disk kısa kenardan geniş: dikey ve kare çerçevede uzaklaşılır
  uv = rot(0.20) * uv * mix(1.42, 1.0, smoothstep(1.0, 1.4, uRes.x / uRes.y));
  vec3 ro = vec3(0, 2.7 + 0.6 * sin(uT * 0.21), 15.0), w = normalize(-ro), u = normalize(cross(w, vec3(0, 1, 0))), v = cross(u, w);
  vec3 d = normalize(uv.x * u + uv.y * v + 1.62 * w), p = ro;
  float b0 = dot(ro, d), D = b0 * b0 - dot(ro, ro) + 64.0;
  if (D < 0.0) { fragOut = vec4(0); return; }
  p += d * (-b0 - sqrt(D));
  vec3 hv = cross(p, d); float h2 = dot(hv, hv), near = 1e3;
  vec3 c = vec3(0); float a = 0.0;
  for (int i = 0; i < 120; i++) {
    float r = length(p);
    near = min(near, r);
    if (r < 1.0) { a = 1.0; break; }
    if (r > 8.2 || a > 0.985) break;
    float st = clamp(0.10 * r, 0.05, 0.55);
    if (abs(p.y) < st && r < 6.5) st = min(st, max(abs(p.y) * 0.8, 0.10));
    d += -1.5 * h2 * p / pow(r, 5.0) * st;
    vec3 q = p + d * st;
    if (p.y * q.y < 0.0) {
      vec3 m = mix(p, q, p.y / (p.y - q.y));
      vec4 s = disk(m, normalize(d));
      c += (1.0 - a) * s.rgb; a += (1.0 - a) * s.a;
    }
    p = q;
  }
  // Ufka sıyıran ışık: ince parlak halka ve çevresindeki pus
  if (near > 1.0) {
    float ring = exp(-pow((near - 1.50) * 9.0, 2.0));
    c += (1.0 - a) * mix(vec3(1), pal(0.9), 0.5) * ring * (0.35 + uTreble * 0.9 + uLevel * 0.3);
    c += (1.0 - a) * pal(0.6) * exp(-near * 0.85) * (0.14 + uBass * 0.35);
  }
  c = tone(c * 1.25);
  fragOut = vec4(c, clamp(max(a, max(c.r, max(c.g, c.b))), 0.0, 1.0));
}` };

  // ------------------------------------------------------------- PLAZMA KÜRESİ
  const PLASMA = { id: 'plasmaball', maxPx: 700000, frag: `
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  const float R = 0.43;
  float r = length(uv), px = 1.0 / min(uRes.x, uRes.y);
  if (r > 0.5) { fragOut = vec4(0); return; }
  float inside = smoothstep(R + px, R - px, r);
  vec3 c = vec3(0);
  for (int i = 0; i < 11; i++) {
    float k = float(i), e = spec(0.02 + k * 0.085);
    // Küre yüzeyinde ağır ağır gezen uç nokta
    float az = k * 2.39996 + uT * (0.22 + 0.05 * sin(k * 3.1)) + 0.5 * sin(uT * 0.5 + k * 1.7);
    float el = (fract(k * 0.618 + 0.1) - 0.5) * 1.5 + 0.30 * sin(uT * 0.37 + k * 2.3);
    vec2 tip = vec2(cos(el) * cos(az), sin(el));
    // Bize bakan kollar tek noktaya büzülmesin
    tip *= R * 0.985 * max(1.0, 0.55 / max(length(tip), 1e-3));
    float front = 0.62 + 0.38 * cos(el) * sin(az), len = max(length(tip), 1e-3);
    vec2 d = tip / len, n = vec2(-d.y, d.x);
    float s = dot(uv, d) / len, q = dot(uv, n);
    // Cama değdiği yerde küçük parlama
    float t2 = dot(uv - tip, uv - tip);
    vec3 col = mix(pal(0.85), pal(0.18 + 0.6 * fract(k * 0.37)), smoothstep(0.1, 0.8, clamp(s, 0.0, 1.0)));
    c += col * exp(-t2 * 900.0) * (0.22 + e) * front * 0.75;
    if (s < 0.0 || s > 1.05) continue;
    float env = smoothstep(0.08, 0.45, s) * smoothstep(1.04, 0.75, s);
    float bend = (noise2(vec2(s * 3.0 - uT * 1.1, k * 9.1 + uT * 0.7)) - 0.5) * 0.17
               + (noise2(vec2(s * 9.0 - uT * 2.6, k * 5.3 + uT * 1.9)) - 0.5) * 0.055;
    float amp = (0.42 + e * 1.45) * front;
    float w = (0.0012 + 0.0022 * e) * (1.15 - 0.5 * s);
    float cut = smoothstep(0.03, 0.12, s) * smoothstep(1.03, 0.97, s);
    float dd = abs(q - bend * env * (0.35 + len / R)), g = w / (dd + w * 0.55);
    c += (col * g * 0.55 + vec3(1.0) * pow(g, 3.0) * 0.16) * amp * cut;
    // Yan kol: ana koldan ayrılıp aynı uca varır
    float b2 = bend + (noise2(vec2(s * 5.0 + 3.0 - uT * 1.7, k * 3.7 - uT)) - 0.5) * 0.20 * smoothstep(0.35, 0.8, s);
    float g2 = w * 0.6 / (abs(q - b2 * env * (0.35 + len / R)) + w * 0.6);
    c += col * g2 * amp * cut * smoothstep(0.35, 0.55, s) * 0.42;
  }
  // Merkez elektrot
  float core = 0.052 + uBass * 0.014;
  c += mix(vec3(1), pal(0.9), 0.35) * exp(-max(r - core, 0.0) * 30.0) * (0.35 + uBass * 0.9);
  c += pal(0.5) * exp(-r * 6.0) * (0.10 + uLevel * 0.35);
  float ball = smoothstep(core + px, core - px, r);
  vec3 bn = vec3(uv / core, sqrt(max(1.0 - dot(uv, uv) / (core * core), 0.0)));
  c = mix(c, pal(0.4) * 0.20 + pal(0.9) * (0.3 + uBass) * pow(1.0 - bn.z, 1.5) + pow(max(dot(bn, normalize(vec3(-0.4, 0.6, 0.7))), 0.0), 20.0) * 0.8, ball);
  // Cam: kenarda ince parıltı ve iki pencere yansıması
  float x = r / R, fr = pow(clamp(x, 0.0, 1.0), 9.0);
  vec3 glass = mix(pal(0.35), pal(0.8), 0.5 + 0.5 * uv.y / R) * fr * (0.45 + uLevel * 0.5);
  vec2 h = uv / R - vec2(-0.42, 0.52); h = rot(0.68) * h;
  glass += vec3(0.9) * 0.20 * smoothstep(1.0, 0.0, length(h * vec2(2.6, 7.5)));
  h = uv / R - vec2(0.50, -0.58); h = rot(0.72) * h;
  glass += pal(0.7) * 0.16 * smoothstep(1.0, 0.0, length(h * vec2(3.0, 9.0)));
  c = (c + glass) * inside;
  // Dışarı taşan ışık
  c += (1.0 - inside) * pal(0.6) * exp(-(r - R) * 42.0) * (0.10 + uLevel * 0.30);
  c = tone(c * 1.35);
  float al = max(max(c.r, max(c.g, c.b)), inside * 0.14);
  fragOut = vec4(c * smoothstep(0.5, 0.47, r), al * smoothstep(0.5, 0.47, r));
}` };

  // --------------------------------------------------------------------- ALEV
  // Tayfın her noktası kendi alev dilini yükseltir; kıvılcımlar tizle artar
  const FLAME = { id: 'flame', maxPx: 700000, frag: `
float turb(vec2 p){
  float s = 0.0, a = 0.55;
  for (int i = 0; i < 4; i++) { s += a * noise2(p); p = rot(0.5) * p * 2.07 + 3.1; a *= 0.5; }
  return s;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes.y;
  float asp = uRes.x / uRes.y, x = uv.x / asp, y = uv.y;
  // Bas ortada, iki yana tiz
  float m = abs(x - 0.5) * 2.0;
  float e = spec(m * 0.92) * 0.6 + (spec(m * 0.92 - 0.04) + spec(m * 0.92 + 0.04)) * 0.2;
  float hgt = 0.10 + e * 0.62 * smoothstep(1.06, 0.80, m) + uBass * 0.05;
  float up = uT * 1.5;
  vec2 q = vec2(uv.x * 4.2, y * 2.1 - up);
  // Yükseldikçe daha çok savrulur
  q.x += (turb(q * 0.8 + 9.0) - 0.5) * 2.6 * (0.25 + y * 1.5);
  float n = turb(q), n2 = turb(q * vec2(2.3, 1.7) + vec2(4.0, -up * 0.9));
  float v = y / hgt;
  // Kopan diller dilden çok uzaklaşmasın: savrulma payı yükseklikle sınırsız büyümez
  float vv = min(v, 1.35), f = 1.0 - v + (n - 0.5) * 1.9 * (0.35 + vv * 0.75) + (n2 - 0.5) * 0.6 * vv - smoothstep(1.0, 1.8, v) * 0.8;
  float body = smoothstep(0.02, 0.62, f);
  float heat = clamp(f * 0.95 - 0.08 + (1.0 - v) * 0.22, 0.0, 1.35);
  vec3 c = pal(0.05) * smoothstep(0.0, 0.25, heat);
  c = mix(c, pal(0.45) * 1.15, smoothstep(0.12, 0.45, heat));
  c = mix(c, pal(0.8) * 1.35, smoothstep(0.45, 0.95, heat));
  c = mix(c, vec3(1.0, 0.96, 0.88) * 2.0, smoothstep(1.12, 1.45, heat));
  c *= body * (0.8 + e * 0.5) * (0.62 + 0.75 * n2);
  float a = body * (0.55 + 0.45 * smoothstep(0.1, 0.5, heat));
  // Kıvılcımlar: hücre başına bir tane, yukarı süzülür
  for (int k = 0; k < 3; k++) {
    float fk = float(k), g = 9.0 + fk * 5.0;
    vec2 p = vec2(uv.x + 0.02 * sin(y * 9.0 + uT * 1.3 + fk * 2.0), y - uT * (0.30 + fk * 0.10)) * g, id = floor(p);
    float r = h21(id + fk * 31.0), life = smoothstep(0.95, 0.15, y);
    vec2 d = fract(p) - 0.5 - (vec2(h21(id + 3.0), h21(id + 7.0)) - 0.5) * 0.7;
    float on = step(1.0 - 0.10 - uTreble * 0.28 - uBass * 0.10, r);
    float s = on * exp(-dot(d * vec2(1.0, 0.55), d) * (420.0 - fk * 60.0)) * life * (0.5 + 0.5 * sin(uT * 9.0 + r * 80.0));
    c += pal(0.55 + 0.4 * r) * s * 2.2;
  }
  // Tabandan yayılan sıcaklık
  c += pal(0.4) * exp(-y * 5.5) * (0.06 + uBass * 0.22) * smoothstep(1.1, 0.5, m);
  c = tone(c * 1.2);
  fragOut = vec4(c, clamp(max(a * smoothstep(0.0, 0.2, heat), max(c.r, max(c.g, c.b))), 0.0, 1.0));
}` };

  // ------------------------------------------------------------- FRAKTAL KÜRE
  const BULB = { id: 'fractalorb', maxPx: 320000, frag: ENV + `
float PW; vec3 trap;
float map(vec3 p){
  vec3 z = p; float dr = 1.0, r = length(z);
  trap = vec3(1e3);
  for (int i = 0; i < 6; i++) {
    if (r > 1.6) break;
    float th = acos(clamp(z.y / r, -1.0, 1.0)) * PW + uT * 0.22, ph = atan(z.z, z.x) * PW, zr = pow(r, PW - 1.0);
    dr = zr * PW * dr + 1.0;
    z = zr * r * vec3(sin(th) * cos(ph), cos(th), sin(ph) * sin(th)) + p;
    r = length(z);
    trap = min(trap, vec3(r, abs(z.y), abs(z.x)));
  }
  return 0.5 * log(max(r, 1e-4)) * r / dr;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  // Kuvvet basla gevşer, tizle sıklaşır: yüzey müzikle açılıp kapanır
  PW = 7.0 + 1.1 * sin(uT * 0.23) - uBass * 0.9 + uTreble * 0.5;
  vec3 ro = vec3(0, 0.0, 3.35), rd = normalize(vec3(uv * (1.0 - uBass * 0.05), -1.24));
  mat2 rx = rot(-0.42 + 0.25 * sin(uT * 0.31)), ry = rot(uT * 0.34);
  ro.yz = rx * ro.yz; rd.yz = rx * rd.yz; ro.xz = ry * ro.xz; rd.xz = ry * rd.xz;
  float b = dot(ro, rd), D = b * b - dot(ro, ro) + 1.55;
  if (D < 0.0) { fragOut = vec4(0); return; }
  float t = -b - sqrt(D), far = -b + sqrt(D), px = 1.3 / min(uRes.x, uRes.y), best = 1e3, tb = t, steps = 0.0;
  for (int i = 0; i < 84; i++) {
    float d = map(ro + rd * t);
    if (d / t < best) { best = d / t; tb = t; }
    if (d < px * t * 0.35 || t > far) break;
    t += d * 0.92; steps += 1.0;
  }
  float cov = clamp(1.35 - best / px, 0.0, 1.0);
  // Yüzeye sürtünen ışın: ince parlak hale
  vec3 halo = pal(0.7) * exp(-best * 38.0) * (0.10 + uLevel * 0.45) * smoothstep(0.0, 0.5, D);
  if (cov <= 0.0) { vec3 h = tone(halo); fragOut = vec4(h, max(h.r, max(h.g, h.b))); return; }
  vec3 p = ro + rd * tb;
  float e = max(px * tb * 0.7, 0.0009);
  vec2 k = vec2(e, -e);
  vec3 n = normalize(k.xyy * map(p + k.xyy) + k.yyx * map(p + k.yyx) + k.yxy * map(p + k.yxy) + k.xxx * map(p + k.xxx));
  map(p);
  vec3 tr = trap;
  float ao = clamp(pow(clamp(1.0 - steps / 84.0, 0.0, 1.0), 1.6) * 1.15, 0.0, 1.0) * clamp(tr.x * 1.5, 0.15, 1.0);
  vec3 L = normalize(vec3(-0.5, 0.7, 0.55)); L.xz = ry * L.xz;
  float dif = max(dot(n, L), 0.0), f = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  vec3 base = mix(pal(clamp(tr.y * 1.4, 0.0, 1.0)), pal(clamp(1.0 - tr.z * 1.2, 0.0, 1.0)), 0.45);
  base = mix(base, palLoop(length(p) * 1.1 + 0.2), 0.45);
  vec3 c = base * (0.16 + 1.15 * dif) * ao;
  c += env(reflect(rd, n)) * (0.10 + 0.5 * f) * ao;
  // Çatlaklardan sızan ışık: derinlik katmanı kendi bandında yanar
  float deep = smoothstep(0.62, 0.18, tr.x);
  c += palLoop(tr.x * 0.9 + 0.15) * deep * (0.15 + spec(clamp(tr.y * 1.3, 0.0, 0.95)) * 1.9);
  c += pow(max(dot(reflect(rd, n), L), 0.0), 30.0) * 0.55 * ao;
  c = tone(c * 1.25);
  fragOut = vec4(c * cov, cov);
}` };

  // -------------------------------------------------------------- SIVI TÜPLER
  // Cam tüpler; her bant kendi tüpündeki ışıklı sıvıyı yükseltir
  const TUBES = { id: 'liquidtubes', maxPx: 900000, frag: `
void main(){
  vec2 uv = gl_FragCoord.xy / uRes.y;
  float asp = uRes.x / uRes.y, px = 1.0 / uRes.y;
  float N = clamp(floor(asp * 15.0), 9.0, 34.0);
  float pad = 0.05 * min(asp, 1.0), W = asp - pad * 2.0, slot = W / N;
  float gx = (uv.x - pad) / slot, id = floor(gx);
  float hw = slot * 0.37, cx = pad + (id + 0.5) * slot, x = uv.x - cx;
  const float Y0 = 0.17, Y1 = 0.90;
  vec3 c = vec3(0); float a = 0.0;
  float refl = 1.0, y = uv.y;
  // Tabanın altı: cilalı zeminde soluk yansıma
  if (y < Y0 - 0.012) { refl = 0.34 * smoothstep(0.0, Y0, y); y = 2.0 * (Y0 - 0.012) - y; }
  if (id >= 0.0 && id < N && refl > 0.0) {
    float f = (id + 0.5) / N, e = clamp(spec(f * 0.95) * 0.92, 0.0, 1.0);
    vec3 col = pal(f), hot = mix(col, vec3(1), 0.55);
    // Yuvarlak uçlu tüpün işaretli uzaklığı
    vec2 q = vec2(x, y - clamp(y, Y0 + hw, Y1 - hw));
    float d = length(q) - hw, cov = clamp(0.5 - d / px, 0.0, 1.0);
    float nx = clamp(x / hw, -1.0, 1.0), nz = sqrt(max(1.0 - nx * nx, 0.0));
    float in1 = clamp(0.5 - (d + hw * 0.16) / px, 0.0, 1.0);
    float top = Y0 + hw * 0.5 + (Y1 - Y0 - hw * 1.7) * (0.03 + 0.97 * e);
    top += sin(x / hw * 2.2 + uT * 5.0 + id * 1.7) * hw * 0.10 * (0.3 + e);
    // Cam gövde
    c += (col * 0.10 + vec3(0.05)) * cov * (0.5 + 0.9 * pow(1.0 - nz, 2.0));
    a = max(a, cov * 0.16);
    // Sıvı: silindir gölgesi, yüzeye doğru aydınlanır
    float liq = in1 * clamp(0.5 - (y - top) / px, 0.0, 1.0);
    float k = clamp((y - Y0) / max(top - Y0, 1e-3), 0.0, 1.0);
    vec3 L = col * (0.30 + 0.75 * nz) * (0.45 + 0.85 * k * k) * (0.8 + e * 0.7);
    // Yükselen kabarcıklar
    for (int j = 0; j < 2; j++) {
      float fj = float(j), g = slot * (0.62 + 0.35 * fj);
      float yy = (y - uT * (0.10 + 0.05 * fj + 0.04 * h11(id + fj * 9.0))) / g, iy = floor(yy);
      float r = h21(vec2(id + fj * 51.0, iy)), R = 0.05 + 0.10 * r;
      vec2 b = vec2(x / g - (r - 0.5) * 0.55 - 0.04 * sin(uT * 3.0 + r * 30.0), fract(yy) - 0.5);
      float bl = length(b);
      if (r > 0.35) L += hot * smoothstep(R, R * 0.75, bl) * (0.10 + 0.55 * smoothstep(R * 0.45, R * 0.95, bl)) * nz;
    }
    c = mix(c, L, liq); a = max(a, liq);
    // Sıvı yüzeyindeki parlak dudak ve üstüne düşen ışık
    c += hot * exp(-pow((y - top) / (hw * 0.13), 2.0)) * in1 * (0.55 + e * 0.9);
    c += col * in1 * exp(-max(y - top, 0.0) / (hw * 1.1)) * step(top, y) * 0.38;
    // Camın kenarı ve dikey parlamalar
    c += mix(col, vec3(1), 0.35) * cov * smoothstep(0.20, 0.0, abs(d + hw * 0.07) / hw) * 0.34;
    float ey = smoothstep(Y0 + hw * 0.7, Y0 + hw * 1.6, y) * smoothstep(Y1 - hw * 0.7, Y1 - hw * 1.6, y);
    c += vec3(1) * cov * ey * (0.40 * smoothstep(0.13, 0.0, abs(nx + 0.52)) + 0.12 * smoothstep(0.09, 0.0, abs(nx - 0.62)));
    // Dışa taşan ışıma
    c += col * (1.0 - cov) * exp(-max(d, 0.0) / (slot * 0.28)) * e * 0.34 * step(y, top + slot);
    c *= refl; a *= refl;
    if (refl < 1.0) c *= 0.8;
  }
  c = tone(c * 1.35);
  fragOut = vec4(c, clamp(max(a, max(c.r, max(c.g, c.b))), 0.0, 1.0));
}` };

  // ---------------------------------------------------------------- SES ARAZİSİ (#306)
  /* Yükseklik alanı, tayfın geçmişi: ufukta beliren ses kameraya doğru akar. Ortada vadi. */
  const SCAPE = { id: 'soundscape', maxPx: 420000, frag: `
const float FAR = 11.0;
float ground(vec2 q){
  float side = abs(q.x) / 5.2, age = (FAR - q.y) * 19.0;
  // Üç satırın ortalaması: satır araları kırık çizgi gibi görünmesin
  float f = pow(clamp(side, 0.0, 1.0), 1.15);
  age = max(age, 0.0);
  float e = hist(f, age) * 0.4 + (hist(f, age + 2.0) + hist(f, max(age - 2.0, 0.0))) * 0.3;
  float w = q.y + uP[0];
  float rough = noise2(vec2(q.x * 1.7, w * 1.7)) * 0.62 + noise2(vec2(q.x * 4.3 + 9.0, w * 4.3)) * 0.26;
  float valley = smoothstep(0.02, 0.24, side);
  return valley * (rough * 0.42 + e * (0.65 + rough * 1.25)) + 0.03 * rough;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - vec2(0.5, 0.60) * uRes) / min(uRes.x, uRes.y);
  vec3 ro = vec3(sin(uT * 0.23) * 0.22, 0.86 + 0.05 * sin(uT * 0.4), 0.0);
  uv *= rot(sin(uT * 0.19) * 0.035);
  vec3 rd = normalize(vec3(uv.x, uv.y - 0.05, 0.92));
  float t = 0.25, best = 1e3, tb = 0.0, px = 1.4 / min(uRes.x, uRes.y);
  bool hit = false;
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    if (p.z > FAR || p.y > 2.6) break;
    float d = p.y - ground(p.xz);
    if (d / t < best) { best = d / t; tb = t; }
    if (d < 0.0012 * t) { hit = true; break; }
    t += clamp(d * 0.42, 0.012, 0.5);
  }
  float cov = hit ? 1.0 : clamp(1.0 - best / px, 0.0, 1.0);
  // Ufuk ışığı: arkaplanın üstüne hafif biner
  float hy = uv.y - 0.05;
  vec3 sky = mix(pal(0.85), pal(0.5), smoothstep(0.0, 0.3, hy)) * exp(-abs(hy) * 9.0) * (0.30 + uBass * 0.55);
  vec3 c = vec3(0);
  float a = 0.0;
  if (cov > 0.0) {
    vec3 p = ro + rd * (hit ? t : tb);
    float h = ground(p.xz), e = 0.012 + 0.004 * p.z;
    vec3 n = normalize(vec3(h - ground(p.xz + vec2(e, 0)), e, h - ground(p.xz + vec2(0, e))));
    vec3 base = pal(clamp(abs(p.x) / 5.2 * 0.75 + h * 0.18, 0.0, 1.0));
    float sun = max(dot(n, normalize(vec3(-0.35, 0.55, -0.6))), 0.0), back = max(dot(n, normalize(vec3(0.1, 0.35, 0.9))), 0.0);
    c = base * (0.05 + 0.42 * sun) + pal(0.85) * back * (0.25 + uBass * 0.55);
    // Işıklı ağ: uzakta kalınlaşıp sönmesin diye çizgi genişliği uzaklıkla büyür
    vec2 g = vec2(p.x * 3.2, (p.z + uP[0]) * 3.2), w = vec2(0.02 + 0.014 * p.z);
    vec2 l = smoothstep(w * 1.6, w * 0.4, abs(fract(g) - 0.5) * 1.0);
    float net = max(l.x, l.y) * exp(-p.z * 0.16);
    c += base * net * (0.35 + smoothstep(0.1, 1.2, h) * 1.4 + uLevel * 0.4);
    c += mix(base, vec3(1), 0.4) * smoothstep(0.85, 1.7, h) * 0.45;
    float fog = smoothstep(FAR * 0.42, FAR * 0.97, p.z);
    c = mix(c, sky * 1.1, fog);
    a = cov * (1.0 - smoothstep(FAR * 0.82, FAR, p.z));
  }
  c = tone(c * 1.9) * a + sky * (1.0 - a);
  fragOut = vec4(dither(c), clamp(max(a, max(c.r, max(c.g, c.b))), 0.0, 1.0));
}` };

  // ---------------------------------------------------------------- ŞELALE TAYFI (#309)
  /* Zaman–frekans yüzeyi: en yeni tayf önde dolu bir kesit, geçmişi arkaya akar. */
  const FALL = { id: 'waterfall3d', maxPx: 460000, frag: `
const float WX = 1.55, WZ = 2.1;
float surf(vec2 q){ return hist(q.x / (2.0 * WX) + 0.5, (q.y + WZ * 0.5) / WZ * uP[0]) * 0.72; }
void main(){
  float S = min(uRes.x, uRes.y * 1.62);
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / S;
  float yaw = sin(uT * 0.21) * 0.16;
  vec3 ro = vec3(0.0, 1.85, -3.95);
  vec3 f = normalize(vec3(0.0, 0.12, 0.0) - ro), r = normalize(cross(vec3(0, 1, 0), f)), u = cross(f, r);
  vec3 rd = normalize(f * 1.02 + r * uv.x + u * uv.y);
  ro.xz *= rot(yaw); rd.xz *= rot(yaw);
  // Kutuyla kesişim: yüzey yalnız burada
  vec3 lo = vec3(-WX, -0.03, -WZ * 0.5), hi = vec3(WX, 0.98, WZ * 0.5);
  vec3 ta = (lo - ro) / rd, tb = (hi - ro) / rd, mn = min(ta, tb), mx = max(ta, tb);
  float t0 = max(mn.x, max(mn.y, mn.z)), t1 = min(mx.x, min(mx.y, mx.z));
  if (t0 >= t1) { fragOut = vec4(0); return; }
  float t = t0 + 1e-4, best = 1e3, tn = t0, px = 1.2 / S;
  bool hit = false;
  for (int i = 0; i < 110 && t < t1; i++) {
    vec3 p = ro + rd * t;
    float d = p.y - surf(p.xz);
    if (d / t < best) { best = d / t; tn = t; }
    if (d < 0.0009) { hit = true; break; }
    t += clamp(d * 0.4, 0.004, 0.09);
  }
  vec3 c = vec3(0);
  float a = 0.0;
  float cov = hit ? 1.0 : clamp(1.0 - best / px, 0.0, 1.0);
  if (cov > 0.0) {
    vec3 p = ro + rd * (hit ? t : tn);
    float back = (p.z + WZ * 0.5) / WZ, e = surf(p.xz) / 0.72;
    vec3 base = pal(clamp(pow(e, 0.8) * 1.02, 0.0, 1.0));
    bool front = hit && p.z < lo.z + 0.004;
    if (front) {
      // Ön kesit: yukarı doğru parlayan dolgu
      float k = clamp((p.y + 0.03) / max(surf(p.xz) + 0.03, 0.02), 0.0, 1.0);
      c = pal(clamp(p.y / 0.72, 0.0, 1.0)) * (0.10 + 0.55 * k * k);
      a = 0.55 + 0.45 * k;
      c += mix(base, vec3(1), 0.5) * smoothstep(0.045, 0.0, surf(p.xz) - p.y) * 1.2;
    } else {
      vec2 q = vec2(0.012, 0.0);
      float h = surf(p.xz);
      vec3 n = normalize(vec3(h - surf(p.xz + q.xy), q.x, h - surf(p.xz + q.yx)));
      float l = max(dot(n, normalize(vec3(-0.5, 0.75, -0.45))), 0.0);
      float sp = pow(max(dot(reflect(rd, n), normalize(vec3(0.3, 0.7, 0.6))), 0.0), 24.0);
      c = base * (0.22 + 0.62 * l + e * 0.75) + vec3(1) * sp * 0.22 * (0.3 + e);
      // Zaman çizgileri yüzeyle birlikte akar, frekans çizgileri durur
      float row = (back * uP[0] - uP[1]) / 6.0, w = 0.07 + back * 0.10;
      float tl = smoothstep(w * 1.6, w * 0.5, abs(fract(row) - 0.5));
      float fl = smoothstep(0.05, 0.018, abs(fract((p.x / (2.0 * WX) + 0.5) * 16.0 + 0.5) - 0.5));
      c += mix(base, vec3(1), 0.25) * tl * (0.10 + e * 0.75) + base * fl * 0.10;
      c *= mix(1.0, 0.45, back);
      a = 1.0;
    }
    a *= cov * (1.0 - smoothstep(0.78, 1.0, back)) * smoothstep(0.0, 0.02, WX - abs(p.x));
  }
  c = tone(c * 1.7) * a;
  fragOut = vec4(c, a);
}` };

  // ---------------------------------------------------------------- FERROSIVI (#315)
  /* Mıknatıslı sıvı: küre yüzeyinde yirmi yüzlünün simetrisine oturan dikenler. Yön temel
     bölgeye katlanır, üç köşe yönüne açısal uzaklık bütün dikenleri verir. */
  const FERRO = { id: 'ferrofluid', maxPx: 340000, frag: ENV + `
const vec3 NC = vec3(-0.5, -0.809017, 0.309017);
vec3 fold(vec3 p){
  for (int i = 0; i < 5; i++) { p.xy = abs(p.xy); p -= 2.0 * min(0.0, dot(p, NC)) * NC; }
  return p;
}
float cone(vec3 n, vec3 v, float k){ float a = acos(clamp(dot(n, v), -1.0, 1.0)); return exp(-k * sqrt(a * a + 0.0012)); }
float radius(vec3 n){
  // Tayf yumuşatılır: bant basamakları yüzeye geçerse yansıma yırtılıyor
  float u = 0.08 + 0.56 * (0.5 + 0.5 * sin(n.y * 2.6 + n.x * 1.7 + uT * 0.5)), e = 0.0;
  for (int i = -3; i <= 3; i++) e += spec(u + float(i) * 0.024) * (4.0 - abs(float(i))) / 16.0;
  float pull = 0.5 + 0.5 * sin(dot(n, vec3(1.3, 2.1, -1.7)) * 2.0 - uT * 1.3);
  float h = 0.10 + uBass * 0.26 + e * 0.62 * (0.45 + 0.55 * pull);
  vec3 q = fold(n);
  float s = cone(q, normalize(vec3(0, 0, 1)), 7.5) + 0.85 * cone(q, normalize(vec3(0.309017, 0, 0.5)), 8.5) + 0.75 * cone(q, normalize(vec3(0, 0.309017, 0.809017)), 9.0);
  return 0.70 + uLevel * 0.07 + h * s + 0.012 * sin(n.x * 11.0 + uT * 2.0) * sin(n.y * 9.0 - uT * 1.6) * (1.0 + uTreble * 2.0);
}
mat3 R;
float map(vec3 p){ vec3 q = R * p; float l = length(q); return l - radius(q / max(l, 1e-4)); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  float a = uT * 0.34, b = 0.5 + 0.3 * sin(uT * 0.21), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  R = mat3(ca, 0, -sa, 0, 1, 0, sa, 0, ca) * mat3(1, 0, 0, 0, cb, sb, 0, -sb, cb);
  vec3 ro = vec3(0, 0, 4.4), rd = normalize(vec3(uv, -1.42));
  float bb = dot(ro, rd), disc = bb * bb - dot(ro, ro) + 2.4;
  if (disc < 0.0) { fragOut = vec4(0); return; }
  float t = -bb - sqrt(disc), far = -bb + sqrt(disc), px = 1.3 / min(uRes.x, uRes.y), best = 1e3, tb = t;
  for (int i = 0; i < 92; i++) {
    float d = map(ro + rd * t);
    if (d / t < best) { best = d / t; tb = t; }
    if (d < 0.0006 || t > far) break;
    t += d * 0.40;
  }
  float cov = clamp(1.0 - best / px, 0.0, 1.0);
  if (cov <= 0.0) { fragOut = vec4(0); return; }
  vec3 p = ro + rd * tb;
  vec2 e = vec2(0.01, -0.01);
  vec3 n = normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
  vec3 r = reflect(rd, n);
  float f = pow(1.0 - max(dot(n, -rd), 0.0), 3.0), l = length(p), tip = smoothstep(0.75, 1.35, l);
  float ao = smoothstep(0.62, 1.02, l) * 0.75 + 0.25;
  // Siyah sıvı: gövde koyu, bütün görüntü yansımada; uçlara doğru renk toplanır
  vec3 c = env(r) * (0.46 + 0.75 * f) * ao;
  c += palLoop(l * 0.55 + n.y * 0.2) * (tip * (0.45 + uLevel * 0.7) + f * 0.6) * ao;
  c += pow(max(dot(r, normalize(vec3(-0.45, 0.8, 0.5))), 0.0), 60.0) * 1.6;
  c += pow(max(dot(r, normalize(vec3(0.7, 0.1, 0.6))), 0.0), 40.0) * pal(0.9) * 1.1;
  fragOut = vec4(tone(c * 1.35) * cov, cov);
}` };

  function make(spec, speed, push, bounds, prep) {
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
        if (prep) prep(s, d, v);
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
  const BlackHole = make(HOLE, 0.5, 0.9, 1.1);
  const PlasmaBall = make(PLASMA, 0.7, 1.4, 0.96);
  const Flame = make(FLAME, 0.55, 0.7, 0);
  const FractalOrb = make(BULB, 0.55, 0.9, 0.95);
  const LiquidTubes = make(TUBES, 0.6, 0.7, 0);

  const RATE = () => window.SVGpuScene.HIST_RATE;
  // Arazi yol çizgisi satırlarla aynı hızda akar: 19 satır = 1 birim
  const Soundscape = make(SCAPE, 0.7, 0.5, 0, (s, d) => { s.record(d); s.p[0] = (s.rows + s.frac) / 19; });
  const Waterfall3D = make(FALL, 0.6, 0.3, 0, (s, d, v) => {
    s.record(d);
    s.p[0] = Math.max(1, Math.min(8, num(v.waterDepth, 4))) * RATE();
    s.p[1] = (s.rows + s.frac) % 6;
  });
  const Ferrofluid = make(FERRO, 0.6, 1.1, 0.96);

  window.SVModes = window.SVModes || {};
  Object.assign(window.SVModes, {
    chromedrops: ChromeDrops,
    barring: BarRing,
    gemstone: Gemstone,
    lightsilk: LightSilk,
    blackhole: BlackHole,
    plasmaball: PlasmaBall,
    flame: Flame,
    fractalorb: FractalOrb,
    liquidtubes: LiquidTubes,
    soundscape: Soundscape,
    waterfall3d: Waterfall3D,
    ferrofluid: Ferrofluid,
  });
})();
