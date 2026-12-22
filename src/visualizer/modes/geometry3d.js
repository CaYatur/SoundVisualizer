/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* 3B parametrik geometri motoru (WebGL2).

   formulas.js'teki matematiksel formülleri gerçek perspektifte çizer:
   yüzeyler (küre, simit, Klein şişesi, süperşekil…), uzay eğrileri, düzlem
   eğrileri ve çekici sistemler.

   Tasarım kararları:

   • Üçüncü parti 3B kütüphanesi YOK. Perspektif, bakış ve döndürme matrisleri
     burada, ~60 satırda. Bağımsızlık bilinçli bir tercih; ayrıca tüm boru
     hattı bizim olduğu için ses deformasyonunu doğrudan vertex shader'a
     koyabiliyoruz.

   • Ağ (mesh) BİR KEZ kurulur ve GPU'da kalır. Sese göre bozulma her karede
     CPU'da değil, vertex shader'da spektrum dokusu örneklenerek yapılır —
     96×96'lık bir yüzeyde bile kare başına maliyet sıfıra yakındır.

   • Çekiciler sayısal integrasyonla nokta bulutu üretir; parametre değişince
     yeniden hesaplanır (kapalı formları yoktur). */
(function () {
  const VERT = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec2 aUV;
in vec3 aDir;              // bozulmanın yönü: keskin kenarlı modelde yüzler ayrılmasın diye ortak

uniform mat4 uMVP;
uniform mat3 uNormalMat;
uniform sampler2D uSpectrum;
uniform float uDeform;
uniform float uPointSize;
uniform float uBass;
uniform float uTime;
uniform int uDeformMode;   // 0 normal · 1 ışınsal · 2 dikey · 3 çökme
uniform mat4 uMV;
uniform vec4 uInstP[64];   // kopya: konum, ölçek
uniform vec2 uInstQ[64];   // kopya: dönüş, renk kayması

out vec3 vNormal;
out vec2 vUV;
out float vSpec;
out float vDepth;
out vec3 vView;
flat out float vHue;

void main(){
  float s = texture(uSpectrum, vec2(clamp(aUV.x, 0.0, 1.0), 0.5)).r;
  vec3 p = aPos;
  if (uDeformMode == 0)      p += aDir * s * uDeform;
  else if (uDeformMode == 1) p += normalize(p + vec3(1e-5)) * s * uDeform;
  else if (uDeformMode == 2) p.y += (s - 0.5) * uDeform * 2.0;
  else                       p *= 1.0 - uDeform * 0.5 + s * uDeform;

  vec4 ip = uInstP[gl_InstanceID];
  vec2 iq = uInstQ[gl_InstanceID];
  float cr = cos(iq.x), sr = sin(iq.x);
  mat3 ir = mat3(cr, 0.0, -sr, 0.0, 1.0, 0.0, sr, 0.0, cr);
  p = ir * p * ip.w + ip.xyz;

  vec4 clip = uMVP * vec4(p, 1.0);
  gl_Position = clip;
  gl_PointSize = max(1.0, uPointSize * (1.0 + s * 2.0));
  vNormal = uNormalMat * (ir * aNormal);
  vView = (uMV * vec4(p, 1.0)).xyz;
  vHue = iq.y;
  vUV = aUV;
  vSpec = s;
  vDepth = clamp(clip.z / max(0.0001, clip.w) * 0.5 + 0.5, 0.0, 1.0);
}`;

  const FRAG = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec2 vUV;
in float vSpec;
in float vDepth;
in vec3 vView;
flat in float vHue;
out vec4 outColor;

uniform vec3 uPalette[5];
uniform int uColorMode;   // 0 palet · 1 derinlik · 2 normal · 3 spektrum
uniform float uAlpha;
uniform float uShade;
uniform int uMat;         // 0 klasik · 1 mat · 2 metal · 3 cam · 4 çizgi film · 5 ışıyan
uniform vec3 uLight;      // bakış uzayında ışık yönü
uniform float uSpecPow;
uniform float uRim;
uniform float uReflect;
uniform float uFog;
uniform vec2 uFogZ;       // sisin başladığı uzaklık ve boyu
uniform float uLevel;
uniform bool uPremul;     // ara yüzeye çiziliyor

vec3 pal(float x){
  float f = clamp(x, 0.0, 0.99999) * 4.0;
  int i = int(floor(f));
  return mix(uPalette[i], uPalette[min(i + 1, 4)], f - float(i));
}

/* Üretilmiş ortam (#331): paletten gökyüzü, parlak ufuk, koyu zemin ve iki ışık kutusu.
   Doku yok; yön doğrudan renge çevrilir, sahne rengi değişince yansıma da değişir. */
vec3 env(vec3 d){
  vec3 sky = mix(pal(0.45), pal(0.8), clamp(d.y, 0.0, 1.0)) * (0.35 + 0.35 * d.y);
  vec3 c = mix(pal(0.1) * 0.10, sky, smoothstep(-0.06, 0.06, d.y));
  c += mix(vec3(1.0), pal(0.6), 0.4) * 0.75 * exp(-abs(d.y) * 9.0);
  float a = atan(d.x, d.z);
  c += vec3(1.7) * smoothstep(0.30, 0.22, abs(a - 0.7)) * smoothstep(0.16, 0.24, d.y) * smoothstep(0.82, 0.74, d.y);
  c += mix(vec3(1.0), pal(0.9), 0.5) * 1.1 * smoothstep(0.42, 0.34, abs(a + 1.5)) * smoothstep(0.05, 0.13, d.y) * smoothstep(0.62, 0.54, d.y);
  return c;
}

void main(){
  vec3 n = normalize(vNormal);
  vec3 col;
  if (uColorMode == 1)      col = pal(vDepth);
  else if (uColorMode == 2) col = n * 0.5 + 0.5;
  else if (uColorMode == 3) col = pal(vSpec);
  else                      col = pal(fract(vUV.x + vUV.y * 0.35 + vHue));

  if (uMat > 0) {
    vec3 V = normalize(-vView);
    if (dot(n, V) < 0.0) n = -n;
    vec3 R = reflect(-V, n);
    float nv = clamp(dot(n, V), 0.0, 1.0), nl = dot(n, uLight);
    float fres = pow(1.0 - nv, 4.0);
    float sp = pow(max(dot(n, normalize(uLight + V)), 0.0), uSpecPow) * step(0.0, nl);
    float a = uAlpha;
    vec3 c;
    if (uMat == 1) c = col * (0.20 + 0.90 * clamp(nl * 0.7 + 0.3, 0.0, 1.0)) + env(R) * fres * uReflect * 0.5 + sp * 0.12;
    else if (uMat == 2) {
      vec3 tint = mix(col * 1.15, vec3(1.0), fres * 0.7);
      c = mix(col * (0.12 + 0.55 * max(nl, 0.0)), env(R) * tint * 1.7, uReflect) + sp * mix(col, vec3(1.0), 0.5) * 1.4;
    } else if (uMat == 3) {
      float f = 0.08 + 0.92 * fres;
      c = env(R) * uReflect * 1.3 + col * 0.45 + sp * 1.6;
      a *= clamp(f + sp + 0.16 + dot(env(R), vec3(0.18)) * uReflect, 0.0, 1.0);
    } else if (uMat == 4) {
      float q = floor(clamp(nl * 0.5 + 0.5, 0.0, 0.999) * 4.0) / 3.0;
      c = col * (0.30 + 0.80 * q) + smoothstep(0.45, 0.5, sp) * 0.7;
      c *= smoothstep(0.20, 0.27, nv); // koyu dış çizgi
    } else c = col * (0.60 + uLevel * 0.35 + vSpec * 0.8 + fres * 0.7);
    c += uRim * pow(1.0 - nv, 3.0) * mix(pal(0.9), vec3(1.0), 0.35) * 1.4;
    col = uMat == 5 ? c : c + col * vSpec * 0.25;
    a *= 1.0 - uFog * smoothstep(0.0, 1.0, (-vView.z - uFogZ.x) / uFogZ.y);
    outColor = vec4(min(col, vec3(1.0)) * a, a);
    return;
  }

  // Yumuşak yönlü aydınlatma: yüzey modunda hacim hissi verir, tel kafeste
  // ve noktalarda etkisi uShade ile kısılır.
  float lambert = clamp(dot(n, normalize(vec3(0.4, 0.7, 0.6))), 0.0, 1.0);
  col *= mix(1.0, 0.35 + 0.9 * lambert, uShade);
  col += vSpec * 0.35;

  if (uPremul) {
    float a = uAlpha * (1.0 - uFog * smoothstep(0.0, 1.0, (-vView.z - uFogZ.x) / uFogZ.y));
    outColor = vec4(min(col, vec3(1.0)) * a, a);
  } else outColor = vec4(col, uAlpha);
}`;

  /* Son geçiş (#332): ara yüzeyi tuvale taşır, istenirse alan derinliği uygular.
     Uzaktaki örnek yakındaki keskin yüzeye bulaşmaz: kendi bulanıklığı ortanınkiyle sınırlanır. */
  const POST_VERT = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
  const POST_FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uTex;
uniform sampler2D uDepthTex;
uniform vec2 uSize;
uniform vec2 uClip;   // yakın, uzak
uniform vec2 uFocus;  // odak uzaklığı, bulanıklığın tam açıldığı fark
uniform float uBlur;  // en büyük yarıçap (piksel)
out vec4 outColor;
float dist(ivec2 q){
  float d = texelFetch(uDepthTex, q, 0).r * 2.0 - 1.0;
  return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - d * (uClip.y - uClip.x));
}
float coc(float z){ return uBlur * clamp((abs(z - uFocus.x) - uFocus.y * 0.08) / uFocus.y, 0.0, 1.0); }
void main(){
  ivec2 at = ivec2(gl_FragCoord.xy), top = ivec2(uSize) - 1;
  vec4 c = texelFetch(uTex, at, 0);
  if (uBlur > 0.5) {
    float z0 = dist(at), c0 = coc(z0), w = 1.0;
    for (int i = 1; i < 48; i++) {
      float r = sqrt(float(i) / 48.0) * uBlur, a = float(i) * 2.399963;
      ivec2 q = clamp(at + ivec2(round(vec2(cos(a), sin(a)) * r)), ivec2(0), top);
      float z = dist(q), k = coc(z);
      if (z > z0) k = min(k, c0);
      float m = smoothstep(r - 1.0, r + 1.0, k);
      c += texelFetch(uTex, q, 0) * m;
      w += m;
    }
    c /= w;
  }
  // Tuval çarpılmamış saydamlık bekliyor
  outColor = c.a > 0.001 ? vec4(min(c.rgb / c.a, vec3(1.0)), c.a) : vec4(0.0);
}`;

  // ==========================================================================
  // Küçük matris kitaplığı (sütun-öncelikli, WebGL düzeni)
  // ==========================================================================
  function mat4Identity() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  function multiply(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        o[c * 4 + r] =
          a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      }
    }
    return o;
  }

  function rotationYX(yaw, pitch) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cx = Math.cos(pitch);
    const sx = Math.sin(pitch);
    // R = Rx * Ry
    return new Float32Array([
      cy, sy * sx, -sy * cx, 0,
      0, cx, sx, 0,
      sy, -cy * sx, cy * cx, 0,
      0, 0, 0, 1,
    ]);
  }

  function translation(x, y, z) {
    const m = mat4Identity();
    m[12] = x;
    m[13] = y;
    m[14] = z;
    return m;
  }

  // Döndürme kısmının normal matrisi (üniform ölçek olduğu için 3x3 yeter)
  function normalMat3(m) {
    return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
  }

  // ==========================================================================
  // Ağ üretimi
  // ==========================================================================
  const DEFAULTS = {
    family: 'surface',
    formula: 'torus',
    params: {},
    render: 'wireframe',
    resolution: 72,
    deform: 0.28,
    deformMode: 'normal',
    spin: 0.18,
    tilt: 0.32,
    zoom: 1,
    cameraAudio: 0.12,
    pointSize: 2.5,
    colorMode: 'palette',
    alpha: 1,
    attractorPoints: 20000,
    attractorStep: 0.006,
    material: 'classic',
    lightYaw: 34,
    lightPitch: 44,
    specPower: 40,
    rim: 0.25,
    reflect: 0.8,
    fog: 0,
    dof: 0,
    focus: 0.35,
    copies: 1,
    copyLayout: 'ring',
    copySpread: 1.6,
    copyScale: 0.5,
    copyAudio: 0.6,
    copyTwist: 0,
    copyHue: 0.5,
    model: null,
  };

  const DEFORM_MODES = { normal: 0, radial: 1, vertical: 2, collapse: 3 };
  const COLOR_MODES = { palette: 0, depth: 1, normal: 2, spectrum: 3 };

  const MATERIALS = { classic: 0, matte: 1, metal: 2, glass: 3, toon: 4, emissive: 5 };
  const MAX_COPIES = 64;

  /* Kopyalar (#329): her biri konum, ölçek, dönüş ve renk kayması alır; ölçek tayfın kendi
     payına düşen bandını izler. band(x): 0..1 konumdaki tayf düzeyi. Dönen reach: bütün
     düzenin merkezden en uzak noktası; kamera o kadar geri gider, düzen kareye hep sığar. */
  function copiesOf(g, band) {
    const n = Math.max(1, Math.min(MAX_COPIES, Math.round(Number(g.copies)) || 1));
    const at = new Float32Array(MAX_COPIES * 4), turn = new Float32Array(MAX_COPIES * 2);
    if (n === 1) { at[3] = 1; return { n, at, turn, reach: 1 }; }
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const spread = Math.max(0.1, num(g.copySpread, 1.6)), size = Math.max(0.05, num(g.copyScale, 0.5)), react = Math.max(0, num(g.copyAudio, 0));
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    let reach = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      let x = 0, y = 0, z = 0;
      if (g.copyLayout === 'line') x = (i - (n - 1) / 2) * spread * 0.7;
      else if (g.copyLayout === 'grid') {
        const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
        x = ((i % cols) - (inRow - 1) / 2) * spread * 0.7;
        y = ((rows - 1) / 2 - row) * spread * 0.7;
      } else if (g.copyLayout === 'sphere') { // Fibonacci küresi
        y = 1 - (2 * (i + 0.5)) / n;
        const r = Math.sqrt(1 - y * y), a = i * 2.399963;
        x = Math.cos(a) * r * spread; z = Math.sin(a) * r * spread; y *= spread;
      } else if (g.copyLayout === 'spiral') {
        const a = i * 0.62, r = spread * (0.35 + 0.65 * u);
        x = Math.cos(a) * r; z = Math.sin(a) * r; y = (u - 0.5) * spread * 1.6;
      } else { x = Math.cos(u * Math.PI * 2) * spread; z = Math.sin(u * Math.PI * 2) * spread; }
      const s = size * (1 + react * 1.4 * Math.max(0, Math.min(1, num(band(n > 1 ? i / (n - 1) : 0), 0))));
      at.set([x, y, z, s], i * 4);
      turn[i * 2] = u * num(g.copyTwist, 0) * Math.PI * 2;
      turn[i * 2 + 1] = u * num(g.copyHue, 0);
      // Sesle büyüyen payın üst sınırıyla ölçülür: vuruşta kamera ileri geri gitmesin
      reach = Math.max(reach, Math.hypot(x, y, z) + size * (1 + react * 0.7));
    }
    return { n, at, turn, reach: Math.max(0.3, reach * 0.8) };
  }

  // Toplam köşe sayısı kopyayla çarpılır: ağ, bütçeye sığacak kadar seyrelir
  function budget(g) {
    const n = Math.max(1, Math.min(MAX_COPIES, Math.round(Number(g.copies)) || 1));
    if (n > 1) {
      g.resolution = Math.max(8, Math.min(g.resolution, Math.floor(Math.sqrt(500000 / n))));
      g.attractorPoints = Math.max(500, Math.min(g.attractorPoints, Math.floor(1000000 / n)));
    }
    return g;
  }

  function geomCfg(cfg) {
    const g = (cfg && cfg.geometry) || {};
    const out = Object.assign({}, DEFAULTS, g);
    out.params = g.params || {};
    return out;
  }

  /* Yüzey ağı: (u,v) ızgarası → konum + normal + uv.
     Normaller sonlu farkla hesaplanır; her formül için analitik türev yazmak
     yerine bu, tüm aile için tek seferde doğru sonucu verir. */
  function buildSurface(def, params, n) {
    const N = Math.max(4, Math.min(256, n | 0));
    const verts = (N + 1) * (N + 1);
    const pos = new Float32Array(verts * 3);
    const nor = new Float32Array(verts * 3);
    const uvs = new Float32Array(verts * 2);
    const h = 1 / (N * 4);

    let k = 0;
    for (let j = 0; j <= N; j++) {
      const v = j / N;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const p = def.f(u, v, params);
        pos[k * 3] = p[0];
        pos[k * 3 + 1] = p[1];
        pos[k * 3 + 2] = p[2];
        uvs[k * 2] = u;
        uvs[k * 2 + 1] = v;

        // sonlu fark ile teğetler
        // Son satır ve sütunda geriye doğru: ileri fark orada sıfırdı, kenar bozulmadan geride kalıyordu
        const du = u + h > 1 ? -1 : 1;
        const dv = v + h > 1 ? -1 : 1;
        const pu = def.f(u + h * du, v, params);
        const pv = def.f(u, v + h * dv, params);
        const tu = [(pu[0] - p[0]) * du, (pu[1] - p[1]) * du, (pu[2] - p[2]) * du];
        const tv = [(pv[0] - p[0]) * dv, (pv[1] - p[1]) * dv, (pv[2] - p[2]) * dv];
        let nx = tu[1] * tv[2] - tu[2] * tv[1];
        let ny = tu[2] * tv[0] - tu[0] * tv[2];
        let nz = tu[0] * tv[1] - tu[1] * tv[0];
        const len = Math.hypot(nx, ny, nz) || 1;
        nor[k * 3] = nx / len;
        nor[k * 3 + 1] = ny / len;
        nor[k * 3 + 2] = nz / len;
        k++;
      }
    }

    const triIdx = [];
    const lineIdx = [];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        const b = a + 1;
        const c = a + (N + 1);
        const d = c + 1;
        triIdx.push(a, b, d, a, d, c);
        lineIdx.push(a, b, a, c);
      }
    }
    return {
      pos, nor, uvs,
      tri: new Uint32Array(triIdx),
      line: new Uint32Array(lineIdx),
      count: verts,
    };
  }

  // Eğri ağı: tek bir çizgi şeridi (2B eğriler z=0 düzleminde)
  function buildCurve(def, params, n, is2d) {
    const N = Math.max(8, Math.min(20000, n | 0));
    const pos = new Float32Array(N * 3);
    const nor = new Float32Array(N * 3);
    const uvs = new Float32Array(N * 2);
    const pointwise = !!def.pointwise;

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const p = is2d ? def.f(u, params, pointwise ? i : null, N) : def.f(u, params);
      pos[i * 3] = p[0];
      pos[i * 3 + 1] = is2d ? p[1] : p[1];
      pos[i * 3 + 2] = is2d ? 0 : p[2];
      // Eğrilerde "normal" yok; merkeze göre ışınsal yön kullanılır
      const len = Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) || 1;
      nor[i * 3] = pos[i * 3] / len;
      nor[i * 3 + 1] = pos[i * 3 + 1] / len;
      nor[i * 3 + 2] = pos[i * 3 + 2] / len;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = 0.5;
    }

    const lineIdx = new Uint32Array(Math.max(0, (N - 1) * 2));
    for (let i = 0; i < N - 1; i++) {
      lineIdx[i * 2] = i;
      lineIdx[i * 2 + 1] = i + 1;
    }
    return { pos, nor, uvs, tri: null, line: pointwise ? new Uint32Array(0) : lineIdx, count: N, pointsOnly: pointwise };
  }

  // Çekici nokta bulutu: durum sistemini adım adım ilerletir
  function buildAttractor(def, params, count, dt) {
    const N = Math.max(500, Math.min(200000, count | 0));
    const pos = new Float32Array(N * 3);
    const nor = new Float32Array(N * 3);
    const uvs = new Float32Array(N * 2);

    /* Çerçeveleme ÖLÇÜLEREK yapılır, elle yazılmaz.

       Her çekicinin tanımında bir `scale` ve `center` alanı vardı ve bunlar
       elle giriliyordu. Elle girilen bir çerçeve kaçınılmaz olarak yanlış
       olur: Lorenz'in merkezi [0,0,-25] yazılmıştı, gerçek ağırlık merkezi
       ise [0,0,+26] — işaret ters olduğu için şekil iki katı kaydırılıp
       ekranın kenarına itiliyordu. Chen'in ölçeği ise yörüngesinden kırk kat
       küçüktü.

       Kısa bir ölçüm geçişi bunu kökünden çözer ve her yeni çekici için
       kendiliğinden doğru çalışır: yörünge önce örneklenir, sınır kutusu
       bulunur, sonra şekil birim kutuya oturtulur. Parametre değiştiğinde
       çerçeve de birlikte güncellenir — sabit bir ölçek bunu yapamazdı. */
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const probe = Math.min(N, 6000);
    window.SVFormulas.iterate(def, params, {
      steps: probe, dt, skip: 500,
      onPoint: (q) => {
        for (let k = 0; k < 3; k++) {
          if (q[k] < lo[k]) lo[k] = q[k];
          if (q[k] > hi[k]) hi[k] = q[k];
        }
      },
    });
    const c = [0, 1, 2].map((k) => (isFinite(lo[k]) && isFinite(hi[k]) ? (lo[k] + hi[k]) / 2 : 0));
    let span = 0;
    for (let k = 0; k < 3; k++) {
      const d = hi[k] - lo[k];
      if (isFinite(d) && d > span) span = d;
    }
    // Birim kutunun biraz içine otursun; kenara değen bir şekil kesik görünür
    const scale = span > 1e-6 ? 1.7 / span : (def.scale || 0.05);

    // Kaçan yörünge ortak yineleyicide yakalanır (bkz. formulas.js: iterate)
    window.SVFormulas.iterate(def, params, {
      steps: N, dt, skip: 500,
      onPoint: (q, i) => {
        const x = (q[0] - c[0]) * scale;
        const y = (q[1] - c[1]) * scale;
        const z = (q[2] - c[2]) * scale;
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;
        const len = Math.hypot(x, y, z) || 1;
        nor[i * 3] = x / len;
        nor[i * 3 + 1] = y / len;
        nor[i * 3 + 2] = z / len;
        uvs[i * 2] = i / N;
        uvs[i * 2 + 1] = 0.5;
      },
    });

    const lineIdx = new Uint32Array((N - 1) * 2);
    for (let i = 0; i < N - 1; i++) {
      lineIdx[i * 2] = i;
      lineIdx[i * 2 + 1] = i + 1;
    }
    return { pos, nor, uvs, tri: null, line: lineIdx, count: N };
  }

  /* Katı geometri ailesi.

     Parametrik yüzeyler f(u,v) ile tanımlanıyor; çokyüzlüler, L-sistemler ve
     yinelemeli fonksiyon sistemleri öyle yazılamaz — kapalı bir parametrik
     formları yok. Bu yüzden ayrı bir aile ve doğrudan ağ üreten bir yol.

     Çokyüzlülerde tel kafes AYRI bir ağ olarak geliyor: yüzey çiziminde her
     üçgen kendi köşelerini alıyor (keskin kenarlar için), oysa tel kafes
     paylaşılan köşeler ister. */
  function buildSolid(g) {
    const S = window.SVSolids;
    if (!S) return null;
    const def = S.SOLIDS[g.formula];
    if (!def) return null;
    const params = Object.assign(S.defaults(def), g.params);
    let mesh;
    try { mesh = def.build(params); } catch (e) { return null; }
    if (!mesh) return null;
    if (g.render === 'wireframe' && mesh.wire) {
      return { pos: mesh.wire.pos, nor: mesh.wire.nor, uvs: mesh.wire.uvs, tri: null, line: mesh.wire.line, count: mesh.wire.count };
    }
    return mesh;
  }

  function buildMesh(g) {
    if (g.family === 'solid') return buildSolid(g);
    if (g.family === 'model') return window.SVObjModel ? window.SVObjModel.mesh(g.model) : null;
    const def = window.SVFormulas.get(g.family, g.formula);
    if (!def) return null;
    const params = Object.assign(window.SVFormulas.defaults(def), g.params);
    if (g.family === 'surface') return buildSurface(def, params, g.resolution);
    if (g.family === 'attractor') return buildAttractor(def, params, g.attractorPoints, g.attractorStep);
    if (g.family === 'curve2d') return buildCurve(def, params, Math.max(64, g.resolution * 24), true);
    return buildCurve(def, params, Math.max(64, g.resolution * 24), false);
  }

  // Ağın yeniden kurulmasını gerektiren alanların imzası
  function meshSignature(g) {
    if (g.family === 'model') return 'model|' + ((g.model && g.model.id) || '');
    return [g.family, g.formula, g.resolution, g.attractorPoints, g.attractorStep, JSON.stringify(g.params)].join('|');
  }

  // ==========================================================================
  class Geometry3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.gl3 = document.createElement('canvas');
      this.gl = null;
      this.prog = null;
      this.loc = {};
      this.mesh = null;
      this.sig = '';
      this.buffers = null;
      this.specTex = null;
      this.specBuf = new Uint8Array(512);
      this.spin = 0;
      this._init();
    }

    _init() {
      const gl = this.gl3.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
        depth: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
      if (!gl) return;
      this.gl = gl;

      const v = this._compile(gl.VERTEX_SHADER, VERT);
      const f = v ? this._compile(gl.FRAGMENT_SHADER, FRAG) : null;
      if (!v || !f) return;
      const p = gl.createProgram();
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.bindAttribLocation(p, 1, 'aNormal');
      gl.bindAttribLocation(p, 2, 'aUV');
      gl.bindAttribLocation(p, 3, 'aDir');
      gl.linkProgram(p);
      gl.deleteShader(v);
      gl.deleteShader(f);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
      this.prog = p;

      this.specTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.specTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 512, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(512));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    _compile(kind, src) {
      const gl = this.gl;
      const s = gl.createShader(kind);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('[geometry3d] ' + gl.getShaderInfoLog(s));
        gl.deleteShader(s);
        return null;
      }
      return s;
    }

    _u(name) {
      if (!(name in this.loc)) this.loc[name] = this.gl.getUniformLocation(this.prog, name);
      return this.loc[name];
    }

    // Ara yüzey: çok örnekli çizim + çözülmüş renk ve derinlik dokuları
    _target(W, H) {
      const gl = this.gl;
      if (this.fb && this.fb.w === W && this.fb.h === H) return true;
      if (!this.post && !this._makePost()) return false;
      this._dropTarget();
      const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
      const rb = (fmt) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, W, H); return r; };
      const tex = (fmt, a, b) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, fmt, W, H, 0, a, b, null);
        for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
        for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
        return t;
      };
      const fb = { w: W, h: H, color: rb(gl.RGBA8), depth: rb(gl.DEPTH_COMPONENT24), tex: tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), dtex: tex(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT), draw: gl.createFramebuffer(), read: gl.createFramebuffer() };
      this.fb = fb;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.draw);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, fb.color);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fb.depth);
      let ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.read);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fb.tex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, fb.dtex, 0);
      ok = ok && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) this._dropTarget();
      return ok;
    }

    _dropTarget() {
      const gl = this.gl, f = this.fb;
      this.fb = null;
      if (!f) return;
      gl.deleteFramebuffer(f.draw); gl.deleteFramebuffer(f.read);
      gl.deleteRenderbuffer(f.color); gl.deleteRenderbuffer(f.depth);
      gl.deleteTexture(f.tex); gl.deleteTexture(f.dtex);
    }

    _makePost() {
      const gl = this.gl;
      const v = this._compile(gl.VERTEX_SHADER, POST_VERT), f = this._compile(gl.FRAGMENT_SHADER, POST_FRAG);
      if (!v || !f) return false;
      const p = gl.createProgram();
      gl.attachShader(p, v); gl.attachShader(p, f);
      gl.linkProgram(p);
      gl.deleteShader(v); gl.deleteShader(f);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); return false; }
      const u = {};
      for (const k of ['uTex', 'uDepthTex', 'uSize', 'uClip', 'uFocus', 'uBlur']) u[k] = gl.getUniformLocation(p, k);
      this.post = { p, u };
      return true;
    }

    _present(W, H, near, far, focus, range, blur) {
      const gl = this.gl, { p, u } = this.post;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fb.draw);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb.read);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      if (blur > 0.5) gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.fb.dtex);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fb.tex);
      gl.uniform1i(u.uTex, 0);
      gl.uniform1i(u.uDepthTex, 1);
      gl.uniform2f(u.uSize, W, H);
      gl.uniform2f(u.uClip, near, far);
      gl.uniform2f(u.uFocus, focus, range);
      gl.uniform1f(u.uBlur, blur);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // Yazılan dokular bağlı kalmasın: sonraki kare aynı yüzeye çiziyor
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    _upload(mesh) {
      const gl = this.gl;
      if (this.buffers) {
        for (const b of Object.values(this.buffers)) if (b) gl.deleteBuffer(b);
      }
      const mk = (data, target) => {
        const b = gl.createBuffer();
        gl.bindBuffer(target, b);
        gl.bufferData(target, data, gl.STATIC_DRAW);
        return b;
      };
      this.buffers = {
        pos: mk(mesh.pos, gl.ARRAY_BUFFER),
        nor: mk(mesh.nor, gl.ARRAY_BUFFER),
        uv: mk(mesh.uvs, gl.ARRAY_BUFFER),
        dir: mesh.dir ? mk(mesh.dir, gl.ARRAY_BUFFER) : null,
        tri: mesh.tri && mesh.tri.length ? mk(mesh.tri, gl.ELEMENT_ARRAY_BUFFER) : null,
        line: mesh.line && mesh.line.length ? mk(mesh.line, gl.ELEMENT_ARRAY_BUFFER) : null,
      };
    }

    resize() {}

    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      ctx.clearRect(0, 0, W, H);
      const gl = this.gl;
      if (!gl || !this.prog) return;

      const g = budget(geomCfg(cfg));
      if (this.gl3.width !== W || this.gl3.height !== H) {
        this.gl3.width = W;
        this.gl3.height = H;
      }

      const sig = meshSignature(g);
      if (sig !== this.sig) {
        this.sig = sig;
        this.mesh = buildMesh(g);
        if (this.mesh) this._upload(this.mesh);
      }
      if (!this.mesh || !this.buffers) return;

      // spektrumu GPU'ya ver (deformasyon vertex shader'da yapılır)
      if (audio && audio.getBars) {
        const v = cfg.visualizer || {};
        const bars = audio.getBars(512, v.minFreq || 20, v.maxFreq || 20000, v.spectrum);
        for (let i = 0; i < 512; i++) this.specBuf[i] = Math.min(255, (bars[i] * 255) | 0);
        gl.bindTexture(gl.TEXTURE_2D, this.specTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 1, gl.RED, gl.UNSIGNED_BYTE, this.specBuf);
      }

      const level = audio ? audio.level : 0;
      const bass = audio ? audio.bass : 0;
      this.spin += (dt || 0.016) * g.spin * (1 + level * 1.5);

      const mat = MATERIALS[g.material] || 0;
      const fog = Math.max(0, Math.min(1, Number(g.fog) || 0)), dof = Math.max(0, Math.min(1, Number(g.dof) || 0));
      // Klasik görünüm doğrudan tuvale çizilir; malzeme, sis ve alan derinliği ara yüzeyden geçer
      const via = (mat > 0 || fog > 0 || dof > 0) && this._target(W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, via ? this.fb.draw : null);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.depthMask(true);
      if (via && (mat === MATERIALS.glass || g.alpha < 1 || fog > 0)) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        // Camda arkadaki yüzeyler de görünür
        if (mat === MATERIALS.glass) gl.depthMask(false);
      } else if (g.alpha < 1) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        gl.disable(gl.BLEND);
      }

      const aspect = W / Math.max(1, H);
      const copies = copiesOf(g, (x) => this.specBuf[Math.min(511, Math.floor((0.02 + x * 0.8) * 511))] / 255);
      const reach = copies.reach;
      const dist = (3.2 / Math.max(0.15, g.zoom) - bass * g.cameraAudio * 2) * reach;
      const near = 0.05 * reach, far = 60 * reach;
      const proj = perspective((50 * Math.PI) / 180, aspect, near, far);
      const rot = rotationYX(this.spin, g.tilt + Math.sin(t * 0.23) * 0.12);
      const view = translation(0, 0, -Math.max(0.6, dist));
      const mv = multiply(view, rot);
      const mvp = multiply(proj, mv);
      const eye = Math.max(0.6, dist);

      gl.useProgram(this.prog);
      gl.uniformMatrix4fv(this._u('uMVP'), false, mvp);
      gl.uniformMatrix3fv(this._u('uNormalMat'), false, normalMat3(rot));
      gl.uniform1f(this._u('uDeform'), g.deform);
      gl.uniform1f(this._u('uPointSize'), g.pointSize * (W / 1280));
      gl.uniform1f(this._u('uBass'), bass);
      gl.uniform1f(this._u('uTime'), t);
      gl.uniform1i(this._u('uDeformMode'), DEFORM_MODES[g.deformMode] || 0);
      gl.uniform1i(this._u('uColorMode'), COLOR_MODES[g.colorMode] || 0);
      gl.uniform1f(this._u('uAlpha'), Math.max(0.05, Math.min(1, g.alpha)));
      gl.uniform1f(this._u('uShade'), g.render === 'surface' ? 1 : 0.25);
      gl.uniformMatrix4fv(this._u('uMV'), false, mv);
      gl.uniform4fv(this._u('uInstP[0]'), copies.at);
      gl.uniform2fv(this._u('uInstQ[0]'), copies.turn);
      const ly = ((Number(g.lightYaw) || 0) * Math.PI) / 180, lp = ((Number(g.lightPitch) || 0) * Math.PI) / 180;
      gl.uniform1i(this._u('uMat'), via ? mat : 0);
      gl.uniform3f(this._u('uLight'), Math.sin(ly) * Math.cos(lp), Math.sin(lp), Math.cos(ly) * Math.cos(lp));
      gl.uniform1f(this._u('uSpecPow'), Math.max(1, Number(g.specPower) || 40));
      gl.uniform1f(this._u('uRim'), Math.max(0, Number(g.rim) || 0));
      gl.uniform1f(this._u('uReflect'), Math.max(0, Math.min(1, Number(g.reflect) || 0)));
      gl.uniform1f(this._u('uFog'), via ? fog : 0);
      gl.uniform2f(this._u('uFogZ'), eye - reach, reach * 2);
      gl.uniform1f(this._u('uLevel'), level);
      gl.uniform1i(this._u('uPremul'), via ? 1 : 0);

      const cols = (cfg.background && cfg.background.gradient && cfg.background.gradient.colors) || [];
      const pal = new Float32Array(15);
      for (let i = 0; i < 5; i++) {
        const c = window.SV.hexToRgb01(cols[i] || cols[cols.length - 1] || '#3aa6ff');
        pal[i * 3] = c[0];
        pal[i * 3 + 1] = c[1];
        pal[i * 3 + 2] = c[2];
      }
      gl.uniform3fv(this._u('uPalette[0]') || this._u('uPalette'), pal);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.specTex);
      gl.uniform1i(this._u('uSpectrum'), 0);

      const bind = (buf, loc, size) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      };
      bind(this.buffers.pos, 0, 3);
      bind(this.buffers.nor, 1, 3);
      bind(this.buffers.uv, 2, 2);
      bind(this.buffers.dir || this.buffers.nor, 3, 3);

      const mode = this.mesh.pointsOnly ? 'points' : g.render;
      if (mode === 'surface' && this.buffers.tri) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.tri);
        gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.tri.length, gl.UNSIGNED_INT, 0, copies.n);
      } else if (mode === 'points' || !this.buffers.line) {
        gl.drawArraysInstanced(gl.POINTS, 0, this.mesh.count, copies.n);
      } else {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.line);
        gl.drawElementsInstanced(gl.LINES, this.mesh.line.length, gl.UNSIGNED_INT, 0, copies.n);
      }
      gl.depthMask(true);
      if (via) this._present(W, H, near, far, eye - reach + reach * 2 * Math.max(0, Math.min(1, Number(g.focus) || 0)), reach, dof * 0.028 * Math.min(W, H));

      ctx.drawImage(this.gl3, 0, 0, W, H);
    }

    /* Bağlam kayboldu mu (#594). Sürücü sıfırlanınca ya da GPU süreci
       çökünce bağlam gidiyor ve bu yüzey siyah kalıyordu; sahibi bunu sorup
       yüzeyi yeni bir tuval ve yeni bir bağlamla baştan kuruyor. */
    contextLost() {
      return !!(this.gl && this.gl.isContextLost && this.gl.isContextLost());
    }

    dispose() {
      const gl = this.gl;
      if (!gl) return;
      if (this.buffers) for (const b of Object.values(this.buffers)) if (b) gl.deleteBuffer(b);
      if (this.prog) gl.deleteProgram(this.prog);
      if (this.post) gl.deleteProgram(this.post.p);
      this._dropTarget();
      if (this.specTex) gl.deleteTexture(this.specTex);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      this.gl = null;
    }
  }

  window.SVModes = window.SVModes || {};
  window.SVModes.geometry = Geometry3D;
  window.SVGeometry = { DEFAULTS, DEFORM_MODES, COLOR_MODES, MATERIALS, MAX_COPIES, buildMesh, geomCfg, copiesOf, budget };
})();
