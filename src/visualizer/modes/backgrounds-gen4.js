/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Arkaplanların altıncı bölümü: ışıklı GPU manzaraları. backgrounds.js ile aynı sözleşme:
     draw(ctx, audio, cfg, t, W, H, dt), palette(cfg)
   Çizim gpu-scene.js'te. Ayarlar katalogda, varsayılanları defaults.js'te; mset()
   yedekleri aynı olmak ZORUNDA (tests/mode-catalog.test.js). uP sırası çağrıda yazılı.
   Gölgelendiriciler bu proje için yazıldı. */
(function () {
  const U = window.SVBgUtil;
  const { lerpColor, gset, mset, vignette, basePalette } = U;

  // -------------------------------------------------------------- BULUT DENİZİ
  // uP: örtü, kabarma, güneş, yumuşaklık
  const CLOUDSEA = { id: 'cloudsea', maxPx: 200000, frag: `
float dens(vec3 p, int oct){
  float top = 0.25 + uP[1] * 0.75;
  float y = p.y;
  if (y > top + 0.25 || y < -1.6) return 0.0;
  vec3 q = p * 0.62 + vec3(uT * 0.10, 0.0, uT * 0.34);
  float a = 0.52, s = 0.0;
  // İlk katman kütleyi, sonrakiler karnabahar kenarını verir (katlanmış gürültü)
  for (int i = 0; i < oct; i++) {
    float n = noise3(q);
    s += a * (i == 0 ? n : 1.0 - abs(n * 2.0 - 1.0) * 1.15);
    q = q * 2.27 + vec3(1.7, 9.2 + uT * 0.05, 3.1); a *= 0.46;
  }
  return clamp((s - 0.80 + uP[0] * 0.36 - y / top * 0.36) * mix(7.0, 2.6, uP[3]), 0.0, 1.0);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(0, 1.35, 0), rd = normalize(vec3(uv.x, uv.y - 0.13, 1.25));
  vec3 L = normalize(vec3(0.28, 0.17, 1.0));
  float sd = max(dot(rd, L), 0.0), h = clamp(rd.y * 1.7 + 0.12, 0.0, 1.0);
  float glow = uP[2] * (1.0 + uBass * 0.5);
  vec3 warm = mix(pal(0.85), vec3(1.0, 0.92, 0.82), 0.45), hazeC = mix(pal(0.62), pal(0.9), 0.5);
  vec3 sky = mix(hazeC * 0.85, pal(0.08) * 0.42, pow(h, 0.55));
  sky += warm * (pow(sd, 9.0) * 0.38 + pow(sd, 90.0) * 0.5) * glow;
  sky += vec3(1.0, 0.96, 0.9) * smoothstep(0.9988, 0.9994, sd) * 1.6 * glow;
  vec3 c = vec3(0); float T = 1.0;
  // Yalnız bulut katmanının içi yürünür; başlangıç piksele göre kaydırılır (şerit izi kalmaz)
  float t0 = rd.y < 0.0 ? max((1.25 - ro.y) / rd.y, 0.0) : 0.0;
  if (rd.y < 0.02) {
    float t = t0 + fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * (0.02 + t0 * 0.015);
    float was = 0.0;
    for (int i = 0; i < 84; i++) {
      if (T < 0.02 || t > 24.0) break;
      vec3 p = ro + rd * t;
      if (p.y < -1.7) break;
      float d = dens(p, 4), st = 0.05 + t * 0.030;
      // Boşluktan buluta uzun adımla girildiyse yarı yol geri: kenar basamaklanmasın
      if (d > 0.01 && was == 0.0 && t > t0 + st) { t -= st * 0.85; p = ro + rd * t; d = dens(p, 4); was = 1.0; }
      if (d > 0.01) {
        float sh = dens(p + L * 0.35, 3) + dens(p + L * 0.9 + vec3(0, 0.25, 0), 2) * 0.8;
        float lit = exp(-sh * 2.1);
        vec3 a = mix(pal(0.15) * 0.30, pal(0.5) * 0.55, clamp(p.y + 0.9, 0.0, 1.0));
        vec3 col = a + warm * lit * (0.75 + pow(sd, 6.0) * 0.9) * glow;
        // Alttan gelen müzik ışığı: bulutun derinliği vuruşta aydınlanır
        col += pal(noise2(p.xz * 0.35 + 3.0)) * uBass * uP[4] * 0.55 * smoothstep(0.35, -0.9, p.y);
        col = mix(col, sky, 1.0 - exp(-t * 0.055));
        float k = 1.0 - exp(-d * st * 6.5);
        c += T * k * col; T *= 1.0 - k;
      }
      t += st * (d > 0.01 ? 1.0 : 1.7);
      if (d <= 0.01) was = 0.0;
    }
  }
  c += T * sky;
  fragOut = vec4(dither(tone(c * 1.25) * uP[5]), 1.0);
}` };

  // ---------------------------------------------------------------- AÇIK DENİZ
  // uP: dalga boyu, sıklık, güneş yüksekliği, parıltı
  const SEA = { id: 'opensea', maxPx: 700000, frag: `
float wave(vec2 p, int n){
  float a = 1.0, s = 0.0, w = 0.0, f = 0.55 * uP[1];
  vec2 d = vec2(0.8, 0.6);
  p += 0.35 * vec2(noise2(p * 0.23), noise2(p.yx * 0.21 + 7.0));
  for (int i = 0; i < n; i++) {
    float x = dot(p, d) * f + uT * (0.8 + 0.42 * sqrt(f));
    float v = exp(sin(x) - 1.0);
    // Her katman bir öncekinin eğimiyle kayar: tepeler sivrilip çukurlar yayılır
    p -= d * v * cos(x) * a * 0.32 / f * 0.55;
    s += v * a; w += a;
    a *= 0.76; f *= 1.31; d = mat2(-0.4, 0.917, -0.917, -0.4) * d;
  }
  return s / w;
}
vec3 skyc(vec3 d, vec3 L){
  float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, L), 0.0);
  vec3 c = mix(mix(pal(0.95), pal(0.7), 0.4) * 0.95, pal(0.12) * 0.36, pow(h, 0.42));
  c += pal(0.55) * 0.18 * exp(-abs(h - 0.22) * 9.0);
  vec2 q = d.xz / (h + 0.16);
  float cl = noise2(q * vec2(0.8, 2.4) + uT * 0.03) * 0.6 + noise2(q * vec2(1.9, 5.6) - uT * 0.02) * 0.4;
  c = mix(c, mix(pal(0.85), vec3(1.0, 0.9, 0.8), 0.3) * 0.9, smoothstep(0.52, 0.86, cl) * 0.45 * smoothstep(0.02, 0.2, h));
  c += mix(pal(1.0), vec3(1.0, 0.85, 0.65), 0.6) * (pow(s, 7.0) * 0.35 + pow(s, 60.0) * 0.5) * (1.0 + uBass * uP[4] * 0.4);
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float amp = 0.62 * uP[0] * (1.0 + uBass * uP[4] * 0.35);
  vec3 ro = vec3(0, 1.75, uT * 0.6), rd = normalize(vec3(uv.x, uv.y - 0.06, 1.15));
  vec3 L = normalize(vec3(-0.18, uP[2] * 0.42 + 0.03, 1.0));
  vec3 sun = mix(pal(1.0), vec3(1.0, 0.88, 0.7), 0.65);
  vec3 c = skyc(rd, L) + sun * 2.6 * smoothstep(0.9990, 0.9994, dot(rd, L));
  if (rd.y < -0.003) {
    float t0 = (amp - ro.y) / rd.y, t1 = -ro.y / rd.y, t = max(t0, 0.0);
    float p0 = t;
    for (int i = 0; i < 26; i++) {
      vec3 p = ro + rd * t;
      float d = p.y - wave(p.xz, 7) * amp;
      if (d < 0.002 * t || t > t1) break;
      p0 = t; t += max(d * 0.72, 0.012 * t * 0.3);
    }
    t = min(t, t1);
    vec3 p = ro + rd * t;
    float e = max(0.012, t * 2.2 / uRes.y);
    int n = t > 22.0 ? 9 : 16;
    float w0 = wave(p.xz, n);
    vec3 nn = normalize(vec3(-(wave(p.xz + vec2(e, 0), n) - w0) * amp / e, 1.0, -(wave(p.xz + vec2(0, e), n) - w0) * amp / e));
    // Uzakta dalga pikselden küçük: normal düzleşir, karıncalanma olmaz
    nn = normalize(mix(nn, vec3(0, 1, 0), clamp(sqrt(t) * 0.085, 0.0, 0.9)));
    vec3 r = reflect(rd, nn); r.y = abs(r.y);
    float f = 0.03 + 0.97 * pow(1.0 - max(dot(nn, -rd), 0.0), 5.0);
    vec3 deep = pal(0.05) * 0.10 + pal(0.4) * 0.05;
    vec3 s = deep + pal(0.42) * 0.42 * pow(w0, 2.0) * (0.35 + 0.65 * max(dot(rd, L), 0.0));
    s = mix(s, skyc(r, L), f);
    s += sun * uP[3] * (pow(max(dot(r, L), 0.0), 260.0) * 3.0 + pow(max(dot(r, L), 0.0), 28.0) * 0.22) * (1.0 + uTreble);
    c = mix(s, skyc(normalize(vec3(rd.x, 0.01, rd.z)), L), 1.0 - exp(-t * t * 0.00035));
  }
  fragOut = vec4(dither(tone(c * 1.3) * uP[5]), 1.0);
}` };

  // ---------------------------------------------------------------- YANARDÖNER
  // uP: ölçek, kıvrım, film (renk sıklığı), parlaklık vurgusu
  const IRIS = { id: 'iridescent', maxPx: 700000, frag: `
float field(vec2 p){
  float a = 1.0, s = 0.0;
  for (int i = 0; i < 5; i++) {
    p += uP[1] * 0.55 * vec2(sin(p.y * 1.35 + uT * 0.40 + float(i) * 1.9), cos(p.x * 1.25 - uT * 0.33 + float(i) * 2.7));
    s += a * sin(p.x * 0.9 + p.y * 0.7 + float(i));
    p = rot(0.72) * p * 1.28; a *= 0.62;
  }
  return s;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
  vec2 p = uv * 1.75 / uP[0] + 3.0;
  float e = 0.012, h = field(p), hx = field(p + vec2(e, 0)), hy = field(p + vec2(0, e));
  vec3 n = normalize(vec3(-(hx - h) / e, -(hy - h) / e, 1.9 - uBass * uP[4] * 0.5));
  vec3 V = vec3(0, 0, 1), L = normalize(vec3(-0.55, 0.65, 0.62)), L2 = normalize(vec3(0.7, -0.35, 0.5));
  float nv = clamp(n.z, 0.0, 1.0), f = pow(1.0 - nv, 2.2);
  // İnce film: renk, bakış açısı ve kalınlıkla paletin üzerinde kayar
  float film = (h * 0.16 + (1.0 - nv) * 1.15) * uP[2] + uT * 0.035;
  vec3 a = palLoop(film), b = palLoop(film * 1.6 + 0.33);
  vec3 c = a * (0.30 + 0.85 * max(dot(n, L), 0.0)) + b * f * 0.95 + mix(a, b, 0.5) * 0.10;
  float s1 = max(dot(reflect(-L, n), V), 0.0), s2 = max(dot(reflect(-L2, n), V), 0.0);
  c += (mix(a, vec3(1), 0.75) * (pow(s1, 60.0) * 1.3 + pow(s1, 7.0) * 0.42) + b * pow(s2, 24.0) * 0.6) * uP[3];
  c *= 0.62 + 0.38 * smoothstep(-1.7, 1.5, h);
  c += a * uBass * uP[4] * 0.12;
  fragOut = vec4(dither(tone(c * 1.2) * uP[5]), 1.0);
}` };

  // -------------------------------------------------------------- YAĞMURLU CAM
  // uP: yağmur, damla boyu, ışık sayısı, bulanıklık
  const RAIN = { id: 'rainglass', maxPx: 700000, frag: `
// Camın arkasındaki şehir ışıkları: odak dışı yuvarlak lekeler. bl = leke yarıçapı çarpanı
vec3 city(vec2 p, float bl){
  vec3 c = mix(pal(0.05) * 0.07, pal(0.3) * 0.20, smoothstep(0.55, -0.35, p.y));
  for (int k = 0; k < 3; k++) {
    float fk = float(k), g = 3.2 + fk * 1.7;
    vec2 q = p * g + vec2(uT * (0.05 + fk * 0.03) * (k == 1 ? -1.0 : 1.0), fk * 4.3), id = floor(q);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = id + vec2(x, y);
      float r1 = h21(o + fk * 17.0), r2 = h21(o + 41.0 + fk * 5.0), r3 = h21(o + 83.0);
      if (r1 > uP[2] * 0.62 * smoothstep(0.62, 0.05, (o.y - fk * 4.3) / g + 0.12)) continue;
      float R = (0.24 + r2 * 0.30) * bl, d = length(q - o - 0.5 - (vec2(r2, r3) - 0.5) * 0.5);
      float disc = smoothstep(R, R * 0.80, d) * (0.72 + 0.42 * smoothstep(R * 0.4, R * 0.92, d));
      float e = 0.32 + spec(r3 * 0.85) * 1.25;
      c += mix(palLoop(r2 + 0.13 * fk), vec3(1.0, 0.9, 0.75), 0.18) * disc * e * (0.75 - fk * 0.13) / max(bl * bl, 0.35);
    }
  }
  return c;
}
/* Damla: xy yüzey eğimi (ışığı kırar), z örtü. Sabit damlacıklar ve iz bırakarak kayan
   iri damlalar; hepsi hücre kimliğinden, durum tutulmuyor. */
vec3 drops(vec2 p){
  vec3 o = vec3(0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (8.0 + 6.0 * float(k)) / uP[1], id = floor(q);
    float a = h21(id + 9.0 * float(k)), b = h21(id + 31.0);
    vec2 d = fract(q) - 0.5 - (vec2(a, b) - 0.5) * 0.55;
    float life = fract(uT * 0.10 * (0.4 + b) + a), R = (0.07 + 0.19 * fract(a * 7.3) * fract(b * 3.7)) * smoothstep(1.0, 0.75, life) * smoothstep(0.0, 0.05, life);
    float l = length(d);
    if (a < 0.42 * uP[0] && l < R) o += vec3(d / R * sqrt(l / R), smoothstep(R, R * 0.8, l));
  }
  for (int k = 0; k < 2; k++) {
    vec2 g = vec2(5.0 + 3.0 * float(k), 1.15 + 0.5 * float(k)) / uP[1], q = p * g;
    float col = floor(q.x), rc = h11(col + 57.0 * float(k) + 3.0);
    float sp = 0.45 + rc * 0.5;
    q.y += uT * sp * 0.75 + rc * 13.0;
    vec2 id = vec2(col, floor(q.y)), f = fract(q) - 0.5;
    float r = h21(id + 71.0 * float(k));
    if (r > 0.55 * uP[0]) continue;
    // Damla durup birden kayar: hücre içi konum yumuşak bir testere
    float s = fract(uT * sp * 0.5 + r), y = -0.36 + 0.7 * smoothstep(0.0, 0.62, s) * (1.0 - smoothstep(0.62, 1.0, s));
    float wob = (r - 0.27) * 0.8 + 0.09 * sin(p.y * 9.0 + r * 40.0) * (0.5 + 0.5 * sin(p.y * 23.0 + r * 9.0));
    vec2 d = (vec2(f.x - wob, f.y - y)) / g * 9.0 / 1.0;
    float R = 0.20 + 0.10 * r, l = length(d * vec2(1.0, d.y > 0.0 ? 0.78 : 1.0));
    if (l < R) o += vec3(d / R * sqrt(l / R), smoothstep(R, R * 0.8, l));
    // İz: damlanın üstünde silinmiş ince şerit ve kalan boncuklar
    float up = f.y - y, tr = smoothstep(0.0, 0.05, up) * smoothstep(0.55, 0.0, up);
    float wx = abs(f.x - wob) / g.x * 9.0;
    o.z += 0.6 * tr * smoothstep(0.14, 0.03, wx);
    vec2 bd = vec2((f.x - wob) / g.x * 9.0, (fract(p.y * 13.0 + r * 5.0) - 0.5) * 9.0 / 13.0);
    float br = 0.11 * tr * tr, bl2 = length(bd);
    if (bl2 < br) o += vec3(bd / br, smoothstep(br, br * 0.7, bl2));
  }
  return o;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 d = drops(uv);
  float wet = clamp(d.z, 0.0, 1.0);
  vec3 fog = city(uv, 1.15 + uP[3] * 0.85) * 0.80 + pal(0.35) * 0.035;
  vec3 c = fog;
  if (wet > 0.0) {
    // Damlanın içi mercek: arka plan ters ve net görünür
    vec2 k = clamp(d.xy, -1.0, 1.0);
    vec3 in1 = city(uv * vec2(1.0, 0.7) - k * 0.20, 0.95) * 1.15 + pal(0.4) * 0.10;
    in1 *= 1.1 - 0.72 * pow(length(k), 4.0) + 0.35 * -k.y;
    in1 += vec3(0.9) * pow(max(1.0 - length(k - vec2(-0.38, 0.45)) * 2.6, 0.0), 2.0) * 0.5 * step(0.001, dot(k, k));
    c = mix(fog, in1, wet);
  }
  c *= 1.0 + uBass * uP[4] * 0.30;
  fragOut = vec4(dither(tone(c * 1.35) * uP[5]), 1.0);
}` };

  // -------------------------------------------------------------------- FİYORT
  // uP: dağ yüksekliği, pus, güneş, su dalgası
  const FJORD = { id: 'fjord', maxPx: 260000, frag: `
float hills(vec2 p, int oct){
  // Ortası su: kamera hep vadinin içinden geçer
  float side = p.x + 1.6 * sin(p.y * 0.11) + 0.7 * sin(p.y * 0.27 + 1.0);
  float v = smoothstep(1.3, 7.5, abs(side));
  vec2 q = p * 0.23; float s = 0.0, a = 0.5, last = 1.0;
  for (int i = 0; i < oct; i++) {
    float n = 1.0 - abs(noise2(q) * 2.0 - 1.0);
    n *= n * last; last = clamp(n * 1.6, 0.0, 1.0);
    s += n * a; a *= 0.48; q = rot(0.6) * q * 2.05 + 5.3;
  }
  return v * (0.5 + s * 6.6) * uP[0] - 0.35;
}
vec3 skyc(vec3 d, vec3 L){
  float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, L), 0.0);
  vec3 c = mix(mix(pal(0.9), vec3(1.0, 0.9, 0.8), 0.25) * 0.85, pal(0.15) * 0.42, pow(h, 0.5));
  vec2 q = d.xz / (h + 0.18);
  float cl = noise2(q * vec2(0.7, 2.0) + uT * 0.02) * 0.6 + noise2(q * vec2(1.7, 4.6) - uT * 0.015) * 0.4;
  c = mix(c, mix(pal(0.75), vec3(1.0, 0.93, 0.86), 0.45), smoothstep(0.5, 0.85, cl) * 0.42 * smoothstep(0.02, 0.22, h));
  return c + mix(pal(1.0), vec3(1.0, 0.88, 0.7), 0.6) * uP[2] * (pow(s, 6.0) * 0.32 + pow(s, 70.0) * 0.5 + smoothstep(0.9985, 0.9992, s) * 1.6) * (1.0 + uBass * uP[4] * 0.35);
}
// Araziye çarpma uzaklığı; ıskalarsa -1
float march(vec3 ro, vec3 rd, float t, int n){
  float was = t; bool hit = false;
  for (int i = 0; i < n; i++) {
    vec3 p = ro + rd * t;
    float d = p.y - hills(p.xz, 4);
    if (d < 0.0) { hit = true; break; }
    if (t > 46.0 || (rd.y > 0.0 && p.y > 7.6 * uP[0])) return -1.0;
    was = t; t += clamp(d * 0.42, 0.04 + t * 0.008, 2.4);
  }
  if (!hit) return t > 30.0 ? -1.0 : t;
  // Son adımın içinde ikiye bölerek ara: yamaçta basamak izi kalmaz
  for (int j = 0; j < 6; j++) { float m = (was + t) * 0.5; vec3 q = ro + rd * m; if (q.y < hills(q.xz, 4)) t = m; else was = m; }
  return t;
}
vec3 land(vec3 ro, vec3 rd, float t, vec3 L, vec3 sky, int oct){
  vec3 p = ro + rd * t; float e = 0.012 + t * 0.0035;
  float h = hills(p.xz, oct);
  vec3 n = normalize(vec3(h - hills(p.xz + vec2(e, 0), oct), e, h - hills(p.xz + vec2(0, e), oct)));
  float g = noise2(p.xz * 5.0) * 0.5 + noise2(p.xz * 13.0) * 0.5;
  vec3 rock = mix(pal(0.2) * 0.26, pal(0.45) * 0.34, g);
  // Kar: yüksekte ve düz yerde tutar
  float snow = smoothstep(0.30, 0.62, n.y + (p.y / max(uP[0], 0.1) - 2.4) * 0.16 + (g - 0.5) * 0.25);
  vec3 a = mix(rock, vec3(0.82, 0.88, 0.96) * 0.85 + pal(0.6) * 0.12, snow);
  float dif = max(dot(n, L), 0.0), up = 0.5 + 0.5 * n.y;
  vec3 c = a * (mix(pal(1.0), vec3(1.0, 0.9, 0.76), 0.55) * dif * 1.5 * (0.4 + 0.6 * uP[2]) + pal(0.35) * up * 0.42 + 0.05);
  float f = 1.0 - exp(-pow(t * (0.018 + uP[1] * 0.055), 1.35));
  // Vadi pusu: suya yakın yerde yoğun, basla parlar
  f = max(f, uP[1] * 0.55 * exp(-max(p.y, 0.0) * 1.9) * smoothstep(1.0, 12.0, t));
  return mix(c, sky + pal(0.8) * uBass * uP[4] * 0.10, clamp(f, 0.0, 1.0));
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float z = uT * 0.42;
  vec3 ro = vec3(-1.6 * sin(z * 0.11) - 0.7 * sin(z * 0.27 + 1.0), 0.62, z);
  float ax = -1.6 * sin((z + 7.0) * 0.11) - 0.7 * sin((z + 7.0) * 0.27 + 1.0);
  vec3 w = normalize(vec3(ax - ro.x, 0.42, 7.0)), u = normalize(cross(vec3(0, 1, 0), w)), v = cross(w, u);
  vec3 rd = normalize(uv.x * u + uv.y * v + 1.05 * w), L = normalize(vec3(-0.34, 0.24, 0.9));
  vec3 hz = skyc(normalize(vec3(rd.x, 0.05, rd.z)), L), c = vec3(0.0), k = vec3(1.0);
  // İki tur: göz ışını, sonra suya vurduysa yansıması. Aynı kod iki kez açılmasın diye döngüde
  for (int i = 0; i < 2; i++) {
    float tw = i == 0 && rd.y < -0.001 ? -ro.y / rd.y : 1e3;
    float t = march(ro, rd, i == 0 ? 0.3 : 0.15, i == 0 ? 90 : 48);
    if (t > 0.0 && t < tw) { c += k * land(ro, rd, t, L, hz, 6 - i * 2); break; }
    if (tw > 60.0) { c += k * skyc(rd, L); break; }
    vec3 p = ro + rd * tw;
    float r1 = uP[3] * 0.055 / (1.0 + tw * 0.10);
    vec2 q = p.xz * vec2(3.0, 5.5);
    vec3 n = normalize(vec3((noise2(q + uT * 0.8) + noise2(q * 2.3 - uT * 1.1) - 1.0) * r1, 1.0, (noise2(q.yx + 9.0 - uT * 0.7) + noise2(q.yx * 2.1 + uT) - 1.0) * r1));
    float f = 0.10 + 0.90 * pow(1.0 - max(dot(n, -rd), 0.0), 3.5), fog = (1.0 - exp(-tw * 0.03)) * (0.3 + uP[1] * 0.6);
    c += hz * fog + pal(0.08) * 0.12 * (1.0 - f) * (1.0 - fog);
    k = vec3(f * (1.0 - fog));
    rd = reflect(rd, n); rd.y = max(rd.y, 0.01); rd = normalize(rd);
    ro = p + vec3(0.0, 0.02, 0.0);
  }
  fragOut = vec4(dither(tone(c * 1.35) * uP[5]), 1.0);
}` };

  // -------------------------------------------------------------- KUTUP GECESİ
  // uP: ışık gücü, perde kıvrımı, yıldız, göl yansıması
  const POLAR = { id: 'polarnight', maxPx: 260000, frag: `
float curtain(vec2 p){
  p += uP[1] * vec2(noise2(p * 0.55 + uT * 0.05), noise2(p.yx * 0.5 - uT * 0.04 + 4.0)) * 1.9;
  float n = noise2(p * vec2(0.85, 0.34) + uT * 0.03) * 0.7 + noise2(p * vec2(2.1, 0.7) - uT * 0.06 + 7.0) * 0.3;
  return pow(1.0 - abs(n * 2.0 - 1.0), 7.0);
}
vec3 aurora(vec3 d, int n){
  vec3 c = vec3(0); float was = 0.0;
  float j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  for (int i = 0; i < n; i++) {
    float f = (float(i) + j) / float(n);
    // Katman yüksekliği arttıkça perde solar ve rengi döner
    float h = 0.85 + f * f * 2.1, t = h / (d.y + 0.10);
    vec2 p = d.xz * t;
    float a = curtain(p) * smoothstep(0.0, 0.05, f) * exp(-f * 2.5);
    was = mix(was, a, 0.55);
    float e = 0.55 + spec(fract(p.x * 0.16 + 0.5) * 0.8) * 0.9 + uBass * uP[4] * 0.35;
    c += pal(clamp(0.38 + f * 0.85, 0.0, 1.0)) * was * e;
  }
  return c * (30.0 / float(n)) * 0.135 * uP[0] * smoothstep(0.0, 0.16, d.y);
}
vec3 stars(vec3 d){
  vec3 c = vec3(0);
  vec2 q = vec2(atan(d.x, d.z) * 34.0, d.y * 38.0);
  for (int k = 0; k < 2; k++) {
    vec2 id = floor(q), f = fract(q) - 0.5;
    float r = h21(id + float(k) * 19.0);
    vec2 o = (vec2(h21(id + 5.0), h21(id + 11.0)) - 0.5) * 0.7;
    float s = step(1.0 - 0.20 * uP[2], r) * exp(-dot(f - o, f - o) * (420.0 - 160.0 * float(k)));
    c += s * (0.55 + 0.45 * sin(uT * 2.0 + r * 90.0)) * mix(vec3(1), pal(r), 0.25);
    q = q * 1.9 + 7.0;
  }
  return c * 1.2;
}
vec3 sky(vec3 d, int n){
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(pal(0.35) * 0.16 + pal(0.6) * 0.05, pal(0.05) * 0.05, pow(h, 0.45));
  return c + stars(d) * smoothstep(0.02, 0.22, h) + aurora(d, n);
}
// Uzak karlı sırtlar; x: yön, dönen: sırtın yüksekliği
float ridge(float x, float k){ return (0.035 + 0.075 * noise2(vec2(x * (2.2 + k), k * 7.0)) + 0.035 * noise2(vec2(x * 7.0, k * 3.0 + 2.0)) + 0.012 * noise2(vec2(x * 24.0, k))) * (1.35 - k * 0.38); }
vec3 scene(vec3 d, int n){
  vec3 c = sky(vec3(d.x, max(d.y, 0.002), d.z), n);
  float x = d.x / max(d.z, 0.2), y = d.y / max(d.z, 0.2);
  vec3 lit = pal(0.42) * (0.10 + uLevel * 0.10 * uP[4]) * uP[0];
  for (int k = 0; k < 3; k++) {
    float fk = float(k), h = ridge(x + fk * 3.7, fk);
    float e = 0.003, sl = (ridge(x + fk * 3.7 + 0.07, fk) - h) * 16.0;
    vec3 m = mix(pal(0.2) * 0.05, vec3(0.55, 0.66, 0.80) * 0.13 + lit, clamp(0.35 + sl * 0.5 + (y / h) * 0.35, 0.0, 1.0)) * (0.42 + 0.29 * (2.0 - fk));
    m += pal(0.45) * 0.05 * (1.0 - y / h) * uP[0];
    c = mix(c, m, smoothstep(h + e, h - e, y));
  }
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 d = normalize(vec3(uv.x, uv.y + 0.21, 0.95));
  vec3 c;
  if (d.y >= 0.0) c = scene(d, 34);
  else {
    // Donmuş göl: yansıma aşağıya doğru uzar ve bulanır
    float t = 0.35 / -d.y; vec2 p = d.xz * t;
    float w = (noise2(p * vec2(9.0, 3.0) + uT * 0.25) - 0.5) * 0.05 + (noise2(p * vec2(26.0, 8.0) - uT * 0.3) - 0.5) * 0.02;
    vec3 r = normalize(vec3(d.x + w * 0.6, -d.y + abs(w) * 0.9, d.z));
    float f = 0.25 + 0.75 * pow(1.0 + d.y, 3.0);
    c = pal(0.1) * 0.03 + scene(r, 16) * f * uP[3];
    float crack = pow(1.0 - abs(noise2(p * 2.2) * 2.0 - 1.0), 26.0) + pow(1.0 - abs(noise2(p * 5.3 + 8.0) * 2.0 - 1.0), 34.0) * 0.5;
    c += (pal(0.5) * 0.10 + vec3(0.03)) * crack * smoothstep(9.0, 1.0, t) * (0.6 + uLevel);
  }
  fragOut = vec4(dither(tone(c * 1.5) * uP[5]), 1.0);
}` };

  // ------------------------------------------------------------- SİSLİ ORMAN
  // uP: ağaç sıklığı, sis, ay, ışık hüzmesi
  const FOREST = { id: 'mistforest', maxPx: 800000, frag: `
// Çam: katmanlı dallar, uçlara doğru sivrilen gövde. p.y 0 kök, 1 tepe
float pine(vec2 p, float r, float px){
  float y = clamp(p.y, 0.0, 1.0);
  float tier = fract(y * (6.0 + floor(r * 4.0)) + 0.15);
  float w = (1.0 - y) * 0.215 * (0.62 + 0.38 * (1.0 - tier)) + 0.004;
  w *= 1.0 + 0.30 * (noise2(vec2(p.y * 46.0 + r * 60.0, p.x > 0.0 ? 3.0 : 8.0)) - 0.5);
  float trunk = 0.012 * (1.2 - y);
  float d = p.y < 0.10 ? abs(p.x) - trunk : abs(p.x) - w;
  return smoothstep(px, -px, d) * step(p.y, 1.0);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes.y; float asp = uRes.x / uRes.y;
  vec2 mo = vec2(asp * 0.62, 0.70);
  float md = length(uv - mo), glow = uP[2] * (1.0 + uBass * uP[4] * 0.45);
  vec3 lit = mix(pal(0.85), vec3(1.0, 0.97, 0.92), 0.45);
  vec3 fogC = mix(pal(0.45), pal(0.7), uv.y) * 0.62;
  vec3 c = mix(fogC * 0.9, pal(0.12) * 0.40, smoothstep(0.25, 1.0, uv.y));
  c += lit * glow * (exp(-md * 3.6) * 0.42 + exp(-md * 10.0) * 0.35);
  float disc = smoothstep(0.072, 0.069, md);
  c = mix(c, lit * (0.95 + 0.25 * noise2((uv - mo) * 34.0)) * (0.55 + 0.6 * glow), disc * min(uP[2] * 1.6, 1.0));
  const float LN = 7.0;
  // Aydan inen hüzmeler: açı yerine birim yön, dikiş görünmez
  vec2 q = (uv - mo) / max(md, 1e-3);
  float ray = smoothstep(0.15, 0.62, noise3(vec3(q * 3.2, uT * 0.10)) * noise3(vec3(q * 7.5, uT * 0.16 + 5.0)) * 2.0);
  vec3 beams = lit * ray * uP[3] * glow * exp(-md * 1.7) * smoothstep(0.05, 0.40, md) * (0.12 + uMid * 0.07);
  for (int k = 0; k < 7; k++) {
    float f = float(k) / (LN - 1.0), sc = mix(0.16, 0.95, f * f * 0.75 + f * 0.25);
    float x = uv.x + uT * 0.012 * (0.25 + f * 2.2) + f * 13.7;
    float ground = mix(0.40, -0.06, pow(f, 0.8)) + (noise2(vec2(x * 1.6 / sc * 0.35, f * 9.0)) - 0.5) * 0.10 * (0.5 + sc);
    // Uzak katman sisin rengine karışır
    vec3 col = mix(fogC * (0.75 + 0.2 * uP[1]), pal(0.08) * 0.035, pow(f, mix(0.35, 0.95, uP[1])));
    col += lit * glow * exp(-md * 3.0) * 0.20 * (1.0 - f);
    float px = 1.2 / uRes.y / sc, m = smoothstep(px * sc, -px * sc, uv.y - ground);
    float cell = mix(0.30, 0.13, uP[0]) * sc;
    float id0 = floor(x / cell);
    for (int j = -1; j <= 1; j++) {
      float id = id0 + float(j), r = h11(id * 1.37 + f * 91.0), r2 = h11(id * 2.11 + f * 37.0);
      if (r2 > 0.55 + uP[0] * 0.45) continue;
      float tall = sc * (0.42 + 0.42 * r), cx = (id + 0.5 + (r2 - 0.5) * 0.7) * cell;
      float gy = mix(0.40, -0.06, pow(f, 0.8)) + (noise2(vec2(cx * 1.6 / sc * 0.35, f * 9.0)) - 0.5) * 0.10 * (0.5 + sc);
      // Alt dallar zemine oturur: gövde payı kadar aşağı iner, ağaç havada durmaz
      vec2 p = vec2(x - cx, uv.y - gy) / tall + vec2(0.0, 0.11);
      p.x += p.y * p.y * 0.012 * sin(uT * 0.9 + r * 20.0) * (1.0 + uLevel);
      m = max(m, pine(p, r, 1.2 / uRes.y / tall));
    }
    c = mix(c, col, clamp(m, 0.0, 1.0));
    if (k < 5) c += beams * (0.35 + 0.25 * float(k)) * 0.8;
    // Ağaçların arasında sürüklenen sis şeridi
    float n = noise2(vec2(uv.x * 1.9 + uT * 0.05 * (1.0 + f), uv.y * 5.0 + f * 11.0)) * 0.65 + noise2(vec2(uv.x * 4.7 - uT * 0.04, uv.y * 11.0 + f * 5.0)) * 0.35;
    float band = exp(-pow((uv.y - ground - 0.02) / (0.10 + 0.10 * sc), 2.0));
    c = mix(c, fogC * 1.1 + lit * glow * exp(-md * 2.4) * 0.35 + pal(0.6) * uBass * uP[4] * 0.10, clamp(band * smoothstep(0.25, 0.85, n) * uP[1] * (1.0 - f * 0.55), 0.0, 0.92));
  }
  fragOut = vec4(dither(tone(c * 1.35) * uP[5]), 1.0);
}` };

  // ------------------------------------------------------------ FRAKTAL GEÇİT
  // uP: hız (çağıranda), ayrıntı, ışık, sis
  const HALL = { id: 'fractalhall', maxPx: 300000, frag: `
vec3 orb;
float map(vec3 p){
  // Tekrarlayan salon: içi oyulmuş küpler, her katta daha ince
  vec3 q = abs(mod(p, 4.0) - 2.0);
  float s = 0.5, d = -1e3; orb = vec3(1e3);
  float n = 1.0 + floor(uP[1] * 2.99);
  for (float i = 0.0; i < 4.0; i++) {
    if (i > n) break;
    vec3 a = mod(q * s, 2.0) - 1.0;
    s *= 3.0;
    vec3 r = abs(1.0 - 3.0 * abs(a));
    float m = min(max(r.x, r.y), min(max(r.y, r.z), max(r.z, r.x)));
    d = max(d, (m - 1.0) / s);
    orb = min(orb, vec3(length(a), abs(a.x), i));
  }
  return d;
}
vec3 nrm(vec3 p, float e){ vec2 k = vec2(e, -e); return normalize(k.xyy * map(p + k.xyy) + k.yyx * map(p + k.yyx) + k.yxy * map(p + k.yxy) + k.xxx * map(p + k.xxx) + 1e-7); }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  // Salon 4 birimde bir yinelenir: konum sarılır, saatler sonra kayan nokta duyarlığı düşmez
  vec3 ro = vec3(2.0, 2.0, mod(uT * 0.55, 4.0));
  ro.xy += 0.20 * vec2(sin(uT * 0.23), cos(uT * 0.31));
  vec3 rd = normalize(vec3(uv, 0.80));
  rd.xy = rot(0.35 * sin(uT * 0.11)) * rd.xy;
  rd.xz = rot(0.22 * sin(uT * 0.17)) * rd.xz; rd.yz = rot(0.14 * sin(uT * 0.13 + 1.0)) * rd.yz;
  float t = 0.05, st = 0.0; vec3 gl = vec3(0);
  for (int i = 0; i < 96; i++) {
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d < 0.0006 * (1.0 + t * 2.0) || t > 15.0) break;
    // Derinlikte ilerleyen ışık halkaları: her biri kendi bandında
    float z = p.z - ro.z, k = fract(z * 0.25 - uT * 0.12), e = spec(fract(floor(z * 0.25 - uT * 0.12) * 0.37) * 0.8);
    gl += pal(fract(floor(z * 0.25 - uT * 0.12) * 0.31 + 0.2)) * exp(-pow((k - 0.5) * 16.0, 2.0)) * min(d, 0.2) * (0.25 + e * 1.8) / (1.0 + t * 0.35);
    t += d * 0.95; st += 1.0;
  }
  vec3 fogC = mix(pal(0.7), pal(0.25), smoothstep(-0.4, 0.5, uv.y)) * (0.22 + uBass * uP[4] * 0.20) * uP[2];
  vec3 c = fogC;
  if (t < 15.0) {
    vec3 p = ro + rd * t; map(p); vec3 o = orb;
    vec3 n = nrm(p, 0.0012 * (1.0 + t)), wide = nrm(p, 0.022 + 0.008 * t);
    float ao = clamp(1.0 - st / 96.0, 0.0, 1.0); ao *= ao;
    vec3 lp = vec3(2.0, 2.0, ro.z + 2.6 + sin(uT * 0.4)), l = lp - p; float ll = length(l); l /= ll;
    vec3 base = mix(pal(0.15), pal(0.55), clamp(o.x * 0.8, 0.0, 1.0)) * 0.55 + 0.05;
    c = base * (max(dot(n, l), 0.0) * 2.4 / (1.0 + ll * ll * 0.35) * mix(vec3(1), pal(0.85), 0.4) + 0.34 * (0.6 + 0.4 * n.y)) * (0.35 + 0.65 * ao) * uP[2];
    c += pow(max(dot(reflect(rd, n), l), 0.0), 24.0) * 0.8 / (1.0 + ll * 0.6) * uP[2];
    // Kenar çizgileri ışıklı: geniş ve dar normal yalnız dudaklarda ayrışır
    float edge = max(smoothstep(0.04, 0.30, 1.0 - dot(n, wide)), smoothstep(0.98, 0.86, max(abs(n.x), max(abs(n.y), abs(n.z))))) / (1.0 + t * 0.12);
    c += pal(clamp(0.95 - o.x * 0.6, 0.0, 1.0)) * edge * (0.12 + spec(fract(p.z * 0.25)) * 1.15 + uBass * uP[4] * 0.4) * uP[2];
    c = mix(c, fogC, 1.0 - exp(-t * t * (0.006 + uP[3] * 0.035)));
  }
  c += gl * uP[2] * 1.1;
  fragOut = vec4(dither(tone(c * 1.5) * uP[5]), 1.0);
}` };

  // -------------------------------------------------------------- OLUKLU CAM
  // uP: oluk sayısı, kırılma, yumuşaklık, gren
  const FLUTED = { id: 'flutedglass', maxPx: 900000, frag: `
vec3 behind(vec2 p){
  vec3 c = pal(0.05) * 0.16; float w = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i), e = spec(0.03 + k * 0.15);
    vec2 o = vec2(sin(uT * (0.21 + k * 0.035) + k * 2.1) * 0.75, cos(uT * (0.17 + k * 0.045) + k * 1.3) * 0.42);
    float R = (0.24 + 0.05 * sin(k * 3.0) + e * 0.13) , d = length((p - o) * vec2(0.85, 1.0));
    float g = mix(smoothstep(R * 1.08, R * 0.82, d), exp(-d * d / (R * R) * 1.35), uP[2]);
    c = mix(c, pal(k / 5.0) * (0.85 + e * 0.75), clamp(g, 0.0, 1.0) * 0.9);
  }
  return c;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float n = uP[0] / 1.7778, x = uv.x * n + 0.5, id = floor(x), f = fract(x) - 0.5;
  // Her oluk yarım silindir mercek: arkadakini yatayda sıkıştırıp ters çevirir
  float nz = sqrt(max(1.0 - f * f * 3.4, 0.0)), sl = f * 2.0;
  float bend = uP[1] * (1.0 + uBass * uP[4] * 0.35);
  vec2 p = uv + vec2(-sl * bend * 0.17 + sin(id * 1.7) * 0.012 * bend, 0.0);
  vec3 c = vec3(behind(p + vec2(0.006 * bend * sl, 0)).r, behind(p).g, behind(p - vec2(0.006 * bend * sl, 0)).b);
  float edge = smoothstep(0.36, 0.5, abs(f));
  c *= mix(1.0, 0.70 + 0.30 * nz, 0.9);
  c *= 1.0 - edge * 0.42;
  // Oluğun sol yamacında uzun, soluk parlama
  c += mix(vec3(1), pal(0.8), 0.4) * (exp(-pow((f + 0.30) * 13.0, 2.0)) * 0.13 + exp(-pow((f - 0.34) * 20.0, 2.0)) * 0.06) * (0.6 + uLevel * 0.7) * (0.7 + 0.5 * uv.y);
  c += (h21(gl_FragCoord.xy + floor(uT * 12.0) * 3.7) - 0.5) * uP[3] * 0.16;
  fragOut = vec4(dither(tone(c * 1.25) * uP[5]), 1.0);
}` };

  // -------------------------------------------------------------- DİSKO TOPU
  // uP: top boyu, ışık sıklığı, hüzme, ışık gücü
  const DISCO = { id: 'discoball', maxPx: 600000, frag: `
vec3 cellCol(vec2 id){ float r = h21(id + 3.0); return mix(palLoop(r + 0.1), vec3(1.0, 0.97, 0.92), step(0.72, fract(r * 7.7)) * 0.7) * (0.35 + spec(fract(r * 3.3) * 0.85) * 1.35); }
// Toptan çıkan ışının yönündeki leke; d topun çevresinde döner
vec3 spots(vec3 d, float soft){
  float n = floor(uP[1]), el = asin(clamp(d.y, -1.0, 1.0)), row = floor(el / 3.14159 * n), ce = cos((row + 0.5) / n * 3.14159);
  float m = max(floor(n * 2.0 * ce), 3.0), az = (atan(d.x, d.z) + uT * 0.30) / 6.2831853 * m;
  vec2 f = vec2(fract(az), fract(el / 3.14159 * n)) - 0.5, id = vec2(mod(floor(az), m), row);
  float on = step(0.30, h21(id + 17.0));
  f += (vec2(h21(id + 5.0), h21(id + 9.0)) - 0.5) * 0.28;
  float q = max(abs(f.x), abs(f.y)) * 0.55 + length(f) * 0.45;
  return cellCol(id) * on * smoothstep(0.24 + soft, 0.24 - soft - 0.02, q);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 rd = normalize(vec3(uv.x, uv.y, 1.05));
  vec3 bc = vec3(0, 0.62, 3.0); float R = 0.44 * uP[0], bass = uBass * uP[4];
  // Oda: arka duvar, yanlar, tavan ve zemin
  vec3 room = vec3(3.4, 1.7, 6.2), inv = 1.0 / rd, tt = max(-room * inv, room * inv);
  float t = min(tt.x, min(tt.y, tt.z));
  vec3 p = rd * t, n = t == tt.x ? vec3(-sign(rd.x), 0.0, 0.0) : t == tt.y ? vec3(0.0, -sign(rd.y), 0.0) : vec3(0.0, 0.0, -1.0);
  vec3 l = p - bc; float ll = length(l); vec3 ld = l / ll;
  float att = 1.0 / (1.0 + ll * ll * 0.045), soft = 0.05 + ll * 0.008;
  vec3 wall = mix(pal(0.15), pal(0.4), 0.5 + 0.5 * p.y / room.y) * 0.075;
  wall *= 0.8 + 0.2 * noise2(p.xy * 2.0 + p.z);
  vec3 c = wall * (1.0 + bass * 1.2) + spots(ld, soft) * att * max(dot(n, -ld), 0.0) * uP[3] * (1.5 + bass * 0.9);
  // Parlak zemin duvardaki lekeleri yansıtır
  if (n.y > 0.5) {
    vec3 r = reflect(rd, normalize(vec3((noise2(p.xz * 6.0) - 0.5) * 0.05, 1.0, 0.0))), iv = 1.0 / r;
    vec3 u2 = max((-room - p) * iv, (room - p) * iv); float s = min(u2.x, min(u2.y, u2.z));
    vec3 q = p + r * s, m = q - bc;
    c += spots(normalize(m), 0.12) * uP[3] * 0.35 / (1.0 + dot(m, m) * 0.05);
    vec3 bo = p - bc; float bb = dot(bo, r), dd = bb * bb - dot(bo, bo) + R * R;
    if (dd > 0.0) c += pal(0.6) * 0.22;
  }
  // Havada görünen hüzmeler: ekranda topun merkezinden yayılır
  vec2 sc = bc.xy / bc.z * 1.05; vec2 dv = uv - sc; float rr = length(dv), an = atan(dv.y, dv.x);
  float b1 = pow(noise2(vec2(an * 5.0 + uT * 0.30, 2.0)), 3.0) + pow(noise2(vec2(an * 11.0 - uT * 0.42, 9.0)), 4.0) * 0.9;
  c += palLoop(an * 0.159 + 0.2) * b1 * uP[2] * exp(-rr * 1.5) * (0.45 + uLevel * 1.0 + bass * 0.5);
  // Top: karolar ayrı ayrı yansıtır
  float b = dot(rd, bc), D = b * b - dot(bc, bc) + R * R, ed = (sqrt(max(dot(bc, bc) - b * b, 0.0)) - R) / (b / uRes.y);
  float cov = clamp(0.5 - ed, 0.0, 1.0);
  if (cov > 0.0) {
    vec3 h = rd * (b - sqrt(max(D, 0.0))) - bc, nn = normalize(h);
    float el = asin(clamp(nn.y, -1.0, 1.0)), N = 22.0, row = floor(el / 3.14159 * N), ce = cos((row + 0.5) / N * 3.14159), M = max(floor(N * 2.0 * ce), 4.0);
    float az = (atan(nn.x, nn.z) + uT * 0.30) / 6.2831853 * M;
    vec2 f = vec2(fract(az), fract(el / 3.14159 * N)) - 0.5, id = vec2(mod(floor(az), M), row);
    float a2 = (floor(az) + 0.5) / M * 6.2831853 - uT * 0.30, e2 = (row + 0.5) / N * 3.14159;
    vec3 fn = normalize(vec3(sin(a2) * cos(e2), sin(e2), cos(a2) * cos(e2)) + (vec3(h21(id), h21(id + 4.0), h21(id + 8.0)) - 0.5) * 0.12);
    vec3 r = reflect(rd, fn);
    float s1 = pow(max(dot(r, normalize(vec3(-0.6, 0.5, -0.6))), 0.0), 9.0), s2 = pow(max(dot(r, normalize(vec3(0.75, -0.1, -0.6))), 0.0), 7.0);
    vec3 k = mix(pal(0.1), pal(0.5), r.y * 0.5 + 0.5) * 0.26 + vec3(0.05);
    k += mix(vec3(1), pal(0.9), 0.3) * s1 * 1.9 + pal(0.65) * s2 * 1.3;
    float r3 = h21(id + 40.0);
    k += cellCol(id) * step(0.80, r3) * (0.4 + 0.6 * sin(uT * 2.2 + r3 * 60.0)) * 0.9;
    k *= smoothstep(0.5, 0.42, max(abs(f.x), abs(f.y)));
    k *= 0.45 + 0.55 * max(-dot(nn, rd), 0.0);
    c = mix(c, k * (1.0 + bass * 0.5), cov);
  }
  // Askı teli
  c = mix(c, vec3(0.02), smoothstep(1.2, 0.4, abs(uv.x - sc.x) * uRes.y) * step(sc.y + R / bc.z, uv.y) * 0.8);
  c += pal(0.7) * exp(-max(rr - R / bc.z, 0.0) * 8.0) * (1.0 - cov) * (0.10 + bass * 0.18);
  fragOut = vec4(dither(tone(c * 1.45) * uP[5]), 1.0);
}` };

  function render(self, spec, ctx, audio, cfg, W, H, dt, g, speed, p, push) {
    const s = self.s || (self.s = new window.SVGpuScene.State());
    const d = s.step(audio, dt, g.react, null);
    s.t += d * g.speed * speed * (1 + s.level * 0.6);
    for (let i = 0; i < 5; i++) s.color(i, lerpColor(cfg, i / 4.001));
    for (let i = 0; i < 4; i++) s.p[i] = p[i];
    s.p[4] = push;
    s.p[5] = g.bright;
    if (window.SVGpuScene.draw(ctx, spec, s, W, H) !== 'ok') {
      // WebGL2 yok ya da ilk karelerde derleniyor: aynı renklerde sade geçiş
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      for (let i = 0; i < 5; i++) {
        const c = lerpColor(cfg, i / 4.001);
        const k = Math.min(1, (0.35 + 0.1 * i) * g.bright);
        gr.addColorStop(i / 4, 'rgb(' + ((c[0] * k) | 0) + ',' + ((c[1] * k) | 0) + ',' + ((c[2] * k) | 0) + ')');
      }
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }
    vignette(ctx, W, H, g.vignette);
  }

  class CloudSea {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'cloudsea', { cover: 0.6, height: 0.6, sun: 1, softness: 0.4, bassPush: 1 });
      render(this, CLOUDSEA, ctx, audio, cfg, W, H, dt, gset(cfg), 1.4, [m.cover, m.height, m.sun, m.softness], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class OpenSea {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'opensea', { height: 1, frequency: 1, sun: 0.35, sparkle: 1, bassPush: 1 });
      render(this, SEA, ctx, audio, cfg, W, H, dt, gset(cfg), 2, [m.height, m.frequency, m.sun, m.sparkle], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class Iridescent {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'iridescent', { scale: 1, folds: 1, film: 1, sheen: 1, bassPush: 1 });
      render(this, IRIS, ctx, audio, cfg, W, H, dt, gset(cfg), 1.5, [m.scale, m.folds, m.film, m.sheen], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class RainGlass {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'rainglass', { rain: 1, size: 1, lights: 1, blur: 0.5, bassPush: 1 });
      render(this, RAIN, ctx, audio, cfg, W, H, dt, gset(cfg), 1.6, [m.rain, m.size, m.lights, m.blur], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }

  class Fjord {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'fjord', { height: 1, haze: 0.5, sun: 1, ripple: 1, bassPush: 1 });
      render(this, FJORD, ctx, audio, cfg, W, H, dt, gset(cfg), 1.8, [m.height, m.haze, m.sun, m.ripple], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class PolarNight {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'polarnight', { light: 1, folds: 1, stars: 1, reflect: 0.8, bassPush: 1 });
      render(this, POLAR, ctx, audio, cfg, W, H, dt, gset(cfg), 1.8, [m.light, m.folds, m.stars, m.reflect], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class MistForest {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'mistforest', { trees: 0.6, mist: 0.6, moon: 1, rays: 0.6, bassPush: 1 });
      render(this, FOREST, ctx, audio, cfg, W, H, dt, gset(cfg), 2, [m.trees, m.mist, m.moon, m.rays], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class FractalHall {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'fractalhall', { speed: 1, detail: 0.6, light: 1, haze: 0.3, bassPush: 1 });
      render(this, HALL, ctx, audio, cfg, W, H, dt, gset(cfg), 1.4 * m.speed, [0, m.detail, m.light, m.haze], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class FlutedGlass {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'flutedglass', { flutes: 26, refract: 1, softness: 0.5, grain: 0.2, bassPush: 1 });
      render(this, FLUTED, ctx, audio, cfg, W, H, dt, gset(cfg), 1.8, [m.flutes, m.refract, m.softness, m.grain], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  class DiscoBall {
    draw(ctx, audio, cfg, t, W, H, dt) {
      const m = mset(cfg, 'discoball', { size: 1, spots: 13, beams: 0.6, light: 1, bassPush: 1 });
      render(this, DISCO, ctx, audio, cfg, W, H, dt, gset(cfg), 1.6, [m.size, m.spots, m.beams, m.light], m.bassPush);
    }
    palette(cfg) { return basePalette(cfg); }
  }
  Object.assign(window.SVBackgrounds, {
    cloudsea: CloudSea,
    opensea: OpenSea,
    iridescent: Iridescent,
    rainglass: RainGlass,
    fjord: Fjord,
    polarnight: PolarNight,
    mistforest: MistForest,
    fractalhall: FractalHall,
    flutedglass: FlutedGlass,
    discoball: DiscoBall,
  });
})();
