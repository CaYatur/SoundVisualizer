/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Studio'nun kod yardımcıları (saf, DOM'suz):

   1. Koddaki `uniform` satırlarından kaydırıcı (#406).
        uniform float uSpeed;              → 0..1, varsayılan 0,5
        uniform float uSpeed; // 0..4 = 1.5 / 0.1 Hız
        uniform vec3  uTint;  // = #ff8800 Renk
        uniform bool  uInvert; // = true Ters
      Yorumdaki sıra: aralık, = varsayılan, / adım, etiket. Hepsi isteğe bağlı.
      Bildirimi kodda tutan kullanıcı içindir; önsöz aynı adı yeniden bildirdiği için
      çizici (shaderhost.js) denetimi olan bildirimleri derlemeden önce boşlukla örter.

   2. Hazır GLSL parçaları (#407). Hepsi bu proje için yazıldı. Bir parçanın gerektirdiği
      parçalar kendiliğinden eklenir, kodda zaten olan işlev ikinci kez eklenmez. */
(function () {
  const TYPE = { float: 'slider', vec3: 'color', bool: 'toggle' };
  const NUM = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)';

  // Yorumlar boşluğa çevrilir; uzunluk ve satır sonları aynı kalır, konumlar kaymaz
  function maskComments(src) {
    return String(src || '').replace(/\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
  }

  /* Bizim beslediğimiz ya da çözümleyicinin tanımadığı adlar denetim olmaz:
     sv_*, gl_* ve Shadertoy'un iTime, iResolution, iChannel0 gibi adları. */
  const reserved = (name) => /^(sv_|gl_|i[A-Z])/.test(name);

  /* Bildirimler: { start, end, type, names: [{ name, init }], note }.
     `start..end` noktalı virgül dahil bildirimin yeri, `note` aynı satırdaki // yorumu. */
  function declarations(src) {
    const text = String(src || '');
    if (text.indexOf('uniform') < 0) return [];
    const masked = maskComments(text);
    const out = [];
    const re = /\buniform\s+(?:(?:lowp|mediump|highp)\s+)?(float|vec3|bool)\s+([^;{}]*);/g;
    let m;
    while ((m = re.exec(masked))) {
      const names = [];
      let ok = true;
      // vec3(1., 0., 0.) içindeki virgül ad ayırmaz
      for (const part of m[2].split(/,(?![^(]*\))/)) {
        const q = /^\s*([A-Za-z_]\w*)\s*(?:=\s*([\s\S]+?))?\s*$/.exec(part);
        if (!q || reserved(q[1])) { ok = false; break; }
        names.push({ name: q[1], init: (q[2] || '').trim() });
      }
      if (!ok || !names.length) continue;
      const end = m.index + m[0].length;
      const nl = text.indexOf('\n', end);
      const rest = text.slice(end, nl < 0 ? text.length : nl);
      const c = /^[ \t]*\/\/(.*)$/.exec(rest.replace(/\r$/, ''));
      out.push({ start: m.index, end, type: m[1], names, note: c ? c[1].trim() : '' });
    }
    return out;
  }

  /* Denetimi olan bildirimleri boşlukla örter; satır numaraları (hata satırı) değişmez.
     Aynı bildirimde denetimi olmayan bir ad da varsa dokunulmaz. */
  function blankDeclared(src, controls) {
    const text = String(src || '');
    const types = new Map((controls || []).map((c) => [c.name, c.type || 'slider']));
    if (!types.size) return text;
    let out = '';
    let at = 0;
    for (const d of declarations(text)) {
      if (!d.names.every((n) => types.get(n.name) === TYPE[d.type])) continue;
      out += text.slice(at, d.start) + text.slice(d.start, d.end).replace(/[^\n]/g, ' ');
      at = d.end;
    }
    return at ? out + text.slice(at) : text;
  }

  const hex2 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
  function colorOf(text) {
    const s = String(text || '').trim();
    let m = /^#([0-9a-f]{6})\b/i.exec(s);
    if (m) return '#' + m[1].toLowerCase();
    m = new RegExp('^vec3\\s*\\(\\s*(' + NUM + ')\\s*(?:,\\s*(' + NUM + ')\\s*,\\s*(' + NUM + ')\\s*)?\\)').exec(s);
    if (m) return '#' + hex2(+m[1]) + hex2(+(m[2] == null ? m[1] : m[2])) + hex2(+(m[3] == null ? m[1] : m[3]));
    return null;
  }

  // uFogDepth → Fog Depth
  const pretty = (name) => {
    const s = name.replace(/^u_?(?=[A-Z])/, '').replace(/_+/g, ' ').replace(/([a-z\d])([A-Z])/g, '$1 $2').trim();
    return s ? s[0].toUpperCase() + s.slice(1) : name;
  };

  const tidy = (v) => Math.round(v * 1e6) / 1e6;

  // Tek bir bildirimin denetim tanımı
  function controlOf(type, name, init, note) {
    let rest = String(note || '');
    const eat = (re) => { const m = re.exec(rest); if (m) rest = (rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length)).trim(); return m; };
    const c = { name, label: '', type: TYPE[type] };
    if (type === 'float') {
      const r = eat(new RegExp('(' + NUM + ')\\s*\\.\\.\\s*(' + NUM + ')'));
      const d = eat(new RegExp('=\\s*(' + NUM + ')'));
      const st = eat(new RegExp('/\\s*(' + NUM + ')'));
      const given = d ? parseFloat(d[1]) : new RegExp('^' + NUM + 'f?$').test(init) ? parseFloat(init) : null;
      let min = 0;
      let max = 1;
      if (r) { min = Math.min(+r[1], +r[2]); max = Math.max(+r[1], +r[2]); if (min === max) max = min + 1; }
      else if (given != null) { if (given < 0) min = given * 2; if (given > 1) max = given * 2; }
      c.min = tidy(min);
      c.max = tidy(max);
      const step = st ? Math.abs(+st[1]) : 0;
      c.step = step > 0 ? step : tidy(Math.pow(10, Math.floor(Math.log10(max - min)) - 2));
      c.default = given != null ? tidy(Math.max(min, Math.min(max, given))) : tidy((min + max) / 2);
    } else if (type === 'vec3') {
      const d = eat(/=\s*#[0-9a-f]{6}\b/i);
      c.default = (d && colorOf(d[0].replace(/^=\s*/, ''))) || colorOf(init) || '#3aa6ff';
    } else {
      const d = eat(/=\s*(true|false)\b/i);
      c.default = d ? /true/i.test(d[1]) : init === 'true';
    }
    c.label = rest.replace(/\s+/g, ' ').slice(0, 40) || pretty(name);
    // Bildirimin izi: değişmediyse kullanıcının panelde yaptığı ayara dokunulmaz
    c.decl = [type, init, note].join('|');
    return c;
  }

  /* Koddaki bildirimlerle denetim listesini eşler. Dönüş: { controls, changed }.
     - Yeni bildirim denetim ekler; silinen bildirimin denetimi de gider.
     - Elle eklenen denetim (decl'siz) kodda bildirilmedikçe olduğu gibi kalır.
     - Bildirim değişmediyse panelde ayarlanan aralık, etiket ve değer korunur. */
  function syncControls(src, controls) {
    const list = Array.isArray(controls) ? controls : [];
    const found = new Map();
    for (const d of declarations(src)) for (const n of d.names) if (!found.has(n.name)) found.set(n.name, controlOf(d.type, n.name, n.init, d.note));
    let changed = false;
    const out = [];
    for (const c of list) {
      const f = found.get(c.name);
      found.delete(c.name);
      if (!f) {
        if (c.decl != null) { changed = true; continue; }
        out.push(c);
      } else if (c.decl === f.decl) {
        out.push(c);
      } else if (c.decl == null && (c.type || 'slider') === f.type) {
        // Elle eklenmiş denetim artık kodda da bildirilmiş: ayarları kalsın
        out.push(Object.assign({}, c, { decl: f.decl }));
        changed = true;
      } else {
        out.push(f);
        changed = true;
      }
    }
    for (const f of found.values()) { out.push(f); changed = true; }
    return { controls: out, changed };
  }

  // ------------------------------------------------------------ hazır parçalar
  // name: işlev adı (kodda varsa eklenmez), needs: önce gereken parçalar
  const SNIPPETS = [
    { id: 'hash21', group: 'Rastgele ve Gürültü', label: 'Rastgele Sayı', code: `// Noktadan 0..1 rastgele sayı
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n * 2246822519u) / 4294967295.0;
}` },
    { id: 'hash22', group: 'Rastgele ve Gürültü', label: 'Rastgele Nokta', needs: ['hash21'], code: `// Noktadan rastgele vec2 (0..1)
vec2 hash22(vec2 p) {
  return vec2(hash21(p), hash21(p + vec2(127.0, 311.0)));
}` },
    { id: 'valueNoise', group: 'Rastgele ve Gürültü', label: 'Yumuşak Gürültü', needs: ['hash21'], code: `// Yumuşak gürültü (0..1)
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}` },
    { id: 'fbm', group: 'Rastgele ve Gürültü', label: 'Bulutsu Gürültü (fbm)', needs: ['valueNoise'], code: `// Katmanlı gürültü: bulut, duman, arazi (0..1)
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * valueNoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    amp *= 0.5;
  }
  return sum / 0.96875;
}` },
    { id: 'cellNoise', group: 'Rastgele ve Gürültü', label: 'Hücre Gürültüsü', needs: ['hash22'], code: `// Hücreler: x en yakın noktaya, y hücre kenarına uzaklık
vec2 cellNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  float a = 8.0, b = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    float d = length(g + hash22(i + g) - f);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return vec2(a, b - a);
}` },
    { id: 'rot2', group: 'Uzay', label: 'Döndürme', code: `// uv = rot2(açı) * uv;
mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}` },
    { id: 'toPolar', group: 'Uzay', label: 'Kutupsal Koordinat', code: `// x: açı (0..1), y: merkeze uzaklık
vec2 toPolar(vec2 uv) {
  return vec2(atan(uv.y, uv.x) / 6.2831853 + 0.5, length(uv));
}` },
    { id: 'foldMirror', group: 'Uzay', label: 'Kaleydoskop Katlaması', code: `// Merkezi uv = 0 olan n dilimli ayna
vec2 foldMirror(vec2 uv, float n) {
  float w = 6.2831853 / max(n, 1.0);
  float a = abs(mod(atan(uv.y, uv.x) + w * 0.5, w) - w * 0.5);
  return length(uv) * vec2(cos(a), sin(a));
}` },
    { id: 'sdCircle', group: 'Şekiller (uzaklık)', label: 'Çember', code: `// Uzaklık: içeride eksi, kenarda 0
float sdCircle(vec2 p, float r) {
  return length(p) - r;
}` },
    { id: 'sdRect', group: 'Şekiller (uzaklık)', label: 'Yuvarlak Köşeli Kutu', code: `// halfSize: yarı en ve boy, r: köşe yarıçapı
float sdRect(vec2 p, vec2 halfSize, float r) {
  vec2 q = abs(p) - halfSize + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}` },
    { id: 'sdSegment', group: 'Şekiller (uzaklık)', label: 'Çizgi Parçası', code: `// a ile b arasındaki çizgiye uzaklık
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 d = b - a;
  return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-6), 0.0, 1.0));
}` },
    { id: 'sdPolygon', group: 'Şekiller (uzaklık)', label: 'Düzgün Çokgen', code: `// n kenarlı çokgen, r: kenara uzaklık
float sdPolygon(vec2 p, float r, float n) {
  float w = 6.2831853 / max(n, 3.0);
  float a = atan(p.x, p.y);
  return cos(floor(0.5 + a / w) * w - a) * length(p) - r;
}` },
    { id: 'smoothUnion', group: 'Şekiller (uzaklık)', label: 'Yumuşak Birleşim', code: `// İki uzaklığı eritir; k: erime payı
float smoothUnion(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-5);
  return min(a, b) - h * h * k * 0.25;
}` },
    { id: 'fillShape', group: 'Şekiller (uzaklık)', label: 'Şekli Boya (kenarı yumuşak)', code: `// Uzaklıktan 0..1 dolgu, kenarı bir piksel yumuşak
float fillShape(float d) {
  return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0);
}` },
    { id: 'glowLine', group: 'Şekiller (uzaklık)', label: 'Işıklı Çizgi', code: `// Uzaklığın çevresinde parlama; w: çizgi kalınlığı
float glowLine(float d, float w) {
  return min(w / max(abs(d), 1e-4), 1.0) + exp(-abs(d) / max(w * 6.0, 1e-4)) * 0.35;
}` },
    { id: 'hsv2rgb', group: 'Renk', label: 'HSV → RGB', code: `// x: ton, y: doygunluk, z: parlaklık (hepsi 0..1)
vec3 hsv2rgb(vec3 c) {
  vec3 k = clamp(abs(fract(c.x + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
  return c.z * mix(vec3(1.0), k, c.y);
}` },
    { id: 'luma', group: 'Renk', label: 'Parlaklık (luma)', code: `float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}` },
    { id: 'softTone', group: 'Renk', label: 'Yumuşak Ton (parlak renkleri bastır)', code: `// 1'in üstündeki parlaklığı patlatmadan sıkıştırır
vec3 softTone(vec3 c) {
  c = max(c, 0.0);
  return c * (1.0 + c * 0.15) / (1.0 + c * 0.75);
}` },
    { id: 'easeInOut', group: 'Hareket', label: 'Yumuşak Geçiş (ease)', code: `// Başta ve sonda yavaş, ortada hızlı (0..1)
float easeInOut(float x) {
  x = clamp(x, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
}` },
    { id: 'pulse', group: 'Hareket', label: 'Vuruş Dalgası', code: `// Merkezden yayılan halka; age: 0..1
float pulse(float dist, float age, float width) {
  float d = (dist - age) / max(width, 1e-3);
  return exp(-d * d) * (1.0 - clamp(age, 0.0, 1.0));
}` },
    { id: 'bandAvg', group: 'Ses', label: 'Bant Ortalaması', code: `// Spektrumun a..b (0..1) aralığının ortalaması
float bandAvg(float a, float b) {
  float s = 0.0;
  for (int i = 0; i < 8; i++) s += sv_spec(mix(a, b, (float(i) + 0.5) / 8.0));
  return s / 8.0;
}` },
  ];
  const BY_ID = new Map(SNIPPETS.map((s) => [s.id, s]));

  const defined = (masked, id) => new RegExp('\\b(?:float|vec2|vec3|vec4|mat2)\\s+' + id + '\\s*\\(').test(masked);

  /* Parçayı ve gerekenlerini ekler. Yer: ilk //@pass işaretinden, yoksa mainImage'dan
     önceki satır (hemen üstündeki yorumlar mainImage ile kalır).
     Dönüş: { text, at, start, end, added } — at ekleme noktası, start..end eklenen kod. */
  function insertSnippet(src, id, tr) {
    const text = String(src || '');
    const masked = maskComments(text);
    const added = [];
    const visit = (k) => {
      const s = BY_ID.get(k);
      if (!s || added.includes(k) || defined(masked, k)) return;
      (s.needs || []).forEach(visit);
      added.push(k);
    };
    visit(id);
    if (!added.length) return { text, at: 0, start: 0, end: 0, added };
    const T = tr || ((x) => x);
    const block = added.map((k) => BY_ID.get(k).code.replace(/^\/\/ (.*)$/gm, (m, c) => '// ' + T(c))).join('\n\n') + '\n\n';
    const mark = /^[ \t]*\/\/@pass\b/im.exec(text);
    let at;
    if (mark) at = mark.index;
    else {
      const main = /\bvoid\s+mainImage\s*\(/.exec(masked);
      at = main ? masked.lastIndexOf('\n', main.index) + 1 : text.length;
      while (at > 0) {
        const prev = text.lastIndexOf('\n', at - 2) + 1;
        if (!/^[ \t]*\/\//.test(text.slice(prev, at))) break;
        at = prev;
      }
    }
    const lead = at > 0 && text[at - 1] !== '\n' ? '\n\n' : '';
    return { text: text.slice(0, at) + lead + block + text.slice(at), at, start: at + lead.length, end: at + lead.length + block.length - 2, added };
  }

  const api = { maskComments, declarations, blankDeclared, controlOf, syncControls, SNIPPETS, insertSnippet };
  if (typeof window !== 'undefined') window.SVShaderLib = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
