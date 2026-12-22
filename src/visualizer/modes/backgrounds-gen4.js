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

  Object.assign(window.SVBackgrounds, {
    cloudsea: CloudSea,
    opensea: OpenSea,
    iridescent: Iridescent,
    rainglass: RainGlass,
  });
})();
