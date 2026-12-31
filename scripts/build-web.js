/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICI SÜRÜMÜ — durağan site üretir (dist/web).

   Panel (src/admin) ve görselleştirici (src/visualizer) OLDUĞU GİBİ kopyalanır;
   sayfalara yalnız web ev sahibi (src/web-app/web-host.js) motorun betiklerinden
   ÖNCE eklenir, Electron'a özgü CSP tarayıcınınkiyle değişir. Kaynak kodda
   tarayıcıya özel kopya yok: masaüstü değişince web de onunla gelir.

   Kullanım:
     node scripts/build-web.js            dist/web üretir
     node scripts/build-web.js --serve    üretir ve http://localhost:8790 adresinde sunar
     node scripts/build-web.js --out=DİZİN

   Çıktı herhangi bir durağan sunucuda çalışır (HTTPS ya da localhost: mikrofon ve
   ekran paylaşımı güvenli bağlam ister). file:// ile açılmaz. */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const outArg = args.find((a) => a.startsWith('--out='));
const OUT_DEFAULT = outArg ? path.resolve(outArg.slice(6)) : path.join(ROOT, 'dist', 'web');

/* Tarayıcı sayfalarının CSP'si. Betikler yalnız aynı kökenden (eval yok:
   MilkDrop denklemleri kapanışa derleniyor, src/shared/milkdrop.js). Panelin
   satır içi stilleri ve ses dosyası için blob: gerekiyor. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  // Söz sağlayıcısı: yalnız LRCLIB (ayarda kullanıcı ekleyip açmadan istek gitmez)
  "connect-src 'self' blob: data: https://lrclib.net",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

const DIRS = ['admin', 'visualizer', 'shared', 'web-app', 'thumbs'];
// Web host'tan ÖNCE yüklenmesi gerekenler (host sesi bunlarla kuruyor)
const HEAD_SCRIPTS = ['../web-app/web-thumbs.js', '../web-app/web-mode-thumbs.js', '../web-app/web-md-thumbs.js', '../web-app/web-timeline.js', '../shared/id3-lyrics.js', '../web-app/web-media-info.js', '../shared/audio-spectrum.js', '../shared/demo-audio.js', '../web-app/web-audio.js', '../web-app/web-host.js'];

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.') || /\.gen\./.test(e.name) || e.name === '_spike.html') continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

/* MilkDrop küçük resim çizicisi (src/thumbs): masaüstünde gizli pencere, tarayıcıda
   panelin gizli çerçevesi. Yalnız CSP ve köprü (web-thumbs-bridge.js) değişiyor. */
function transformThumbsPage(html) {
  let out = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
  if (out === html) throw new Error('thumbs: CSP satırı bulunamadı');
  const firstScript = out.indexOf('<script ');
  if (firstScript < 0) throw new Error('thumbs: betik yok');
  return out.slice(0, firstScript) + '<script src="../web-app/web-thumbs-bridge.js"></script>\n    ' + out.slice(firstScript);
}

/* PRESET MAĞAZASI ÖN İZLEME SAYFASI (src/web-app/store-preview.js). Ayrı bir betik listesi
   tutulmuyor: sayfa Görsel / Zemin küçük resim çizicisinin (src/thumbs/modes.html) listesinden
   üretiliyor; yalnız son betik (mode-thumbs.js) Studio'nun uygulama kuralı (src/admin/studio.js)
   , örnek sesin temposu (src/shared/demo-tempo.js) ve ön izleme betiğiyle değişiyor. Motor değişince ön izleme de bir sonraki derlemede onunla gelir. */
const STORE_PREVIEW_BODY = '<!-- Preset mağazası ön izlemesi: src/web-app/store-preview.js -->\n    <div id="stage" hidden></div>\n    <canvas id="work" hidden></canvas>\n    <canvas id="view" aria-label="Preset preview"></canvas>';
function storePreviewPage(modesHtml) {
  let out = modesHtml.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
  if (out === modesHtml) throw new Error('store-preview: CSP satırı bulunamadı');
  out = out.replace(/<title>[^<]*<\/title>/, '<title>SoundVisualizer Preset Preview</title>');
  out = out.replace(/<style>[\s\S]*?<\/style>/, '<style>\n      html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }\n      #view { display: block; width: 100%; height: 100%; object-fit: contain; }\n    </style>');
  const body = /(?:<!--(?:(?!-->)[^])*-->\s*)?<div id="stage"><\/div>\s*<canvas id="comp"><\/canvas>/;
  if (!body.test(out)) throw new Error('store-preview: sahne öğeleri bulunamadı');
  out = out.replace(body, STORE_PREVIEW_BODY);
  const last = '<script src="mode-thumbs.js"></script>';
  if (out.indexOf(last) < 0) throw new Error('store-preview: mode-thumbs.js satırı bulunamadı');
  out = out.replace(last, '<script src="../admin/studio.js"></script>\n    <script src="../shared/demo-tempo.js"></script>\n    <script src="../web-app/store-preview.js"></script>');
  out = out.replace('</head>', '  <meta name="robots" content="noindex" />\n  </head>');
  return out;
}

/* Görsel / Zemin küçük resimlerinin anahtarları: masaüstündeki hesapla (src/main/mode-thumbs.js),
   yalnız uygulamayla gelen dosyası olanlar. { 'vis:bars': '<anahtar>' } */
function modeThumbMap() {
  const vm = require('vm');
  const M = require('../src/main/mode-thumbs');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src', 'shared', 'mode-catalog.js'), 'utf8'), sandbox);
  const C = sandbox.window.SVModeCatalog;
  const ctx = M.context(ROOT);
  const map = {};
  for (const [kind, list] of [['vis', C.VISUALIZERS], ['bg', C.BACKGROUNDS]]) {
    for (const e of list || []) {
      if (!e || e.id === 'none') continue;
      const key = M.keyOf(ctx, kind, e.id);
      if (key && fs.existsSync(path.join(ROOT, M.SHIPPED_DIR, key + '.webp'))) map[kind + ':' + e.id] = key;
    }
  }
  return map;
}

/* Sayfayı web'e çevirir. Saf metin dönüşümü: test bunu dosyaya yazmadan dener. */
function transformPage(html, page) {
  let out = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
  if (out === html) throw new Error(page + ': CSP satırı bulunamadı');
  const firstScript = out.indexOf('<script ');
  if (firstScript < 0) throw new Error(page + ': betik yok');
  const lineStart = out.lastIndexOf('\n', firstScript) + 1;
  const indent = out.slice(lineStart, firstScript);
  const inject = '<!-- Tarayıcı sürümü: window.api ve SV_CAPS (src/web-app/web-host.js) -->\n'
    + HEAD_SCRIPTS.map((s) => indent + `<script src="${s}"></script>`).join('\n') + '\n' + indent;
  out = out.slice(0, firstScript) + inject + out.slice(firstScript);
  out = out.replace('</head>', '  <link rel="stylesheet" href="../web-app/web.css" />\n  </head>');
  const tail = (page === 'admin' && !/capabilities\.js/.test(out) ? '    <script src="../shared/capabilities.js"></script>\n' : '')
    + '    <script src="../web-app/web-ui.js"></script>\n  </body>';
  out = out.replace(/\s*<\/body>/, '\n' + tail);
  return out;
}

/* YAYIN İÇİN İYİLEŞTİRME. Sitede (cayadev.com altında bir yol ya da ayrı bir alt alan adı)
   sunucunun işi yalnız dosya göndermek; yük bu dosyaların sayısı ve boyutu.

   1. Paket: sayfanın art arda gelen betikleri tek dosyada birleşir (panel 200+ istek yerine
      2-3). Yalnız ARA DA HTML OLMAYAN betikler birleşir: gövdenin başında ve sonunda duran
      betikler yerlerinde kalır, çalışma sırası ve DOM'un hazır olup olmadığı değişmez. Dosya adı
      içeriğin özetini taşır (bundle.<özet>.js): sınırsız önbelleklenir, sürüm değişince adı da
      değişir. Dönüştürme yok, kaynak aynen (scripts/bundle-pages.js ile aynı kural: hepsi
      'use strict', uzak betik yok).
   2. Kalan yerel betik ve stiller ?v=<yapı özeti> alır: yeni sürümde eski önbellek kullanılmaz.
   3. Metin dosyalarının .br ve .gz kopyaları üretilir: sunucu sıkıştırmayı her istekte yapmaz.
   4. Önbellek kuralları: _headers (Cloudflare Pages, Netlify) ve docs/web/HOST.md'deki Express
      örneği aynı tabloyu (CACHE_RULES) kullanır.
   Yollar göreli: kök (web.cayadev.com/) ya da alt yol (cayadev.com/web/) fark etmez. */
const SCRIPT_LINE = /^[ \t]*<script src="([^"]+)"><\/script>[ \t]*$/;
const NEUTRAL_LINE = /^[ \t]*(<!--.*-->)?[ \t]*$/;

function shortHash(buf) {
  return require('crypto').createHash('sha256').update(buf).digest('hex').slice(0, 10);
}

function bundlePage(html, pageDir) {
  const lines = html.split('\n');
  const out = [];
  const bundles = [];
  let run = null; // { indent, srcs, neutral: [] }
  const flush = () => {
    if (!run) return;
    if (run.srcs.length < 2) {
      // Tek betik: birleştirecek bir şey yok, satır aynen kalır
      out.push(...run.raw);
    } else {
      const parts = run.srcs.map((src) => {
        if (/^(https?:)?\/\//.test(src)) throw new Error('uzak betik pakete giremez: ' + src);
        const code = fs.readFileSync(path.join(pageDir, src.split('?')[0]), 'utf8');
        if (!/^\s*(\/\*[\s\S]*?\*\/\s*)*(['"])use strict\2/.test(code)) throw new Error('use strict yok: ' + src);
        // Her dosya kendi satırında başlasın; sondaki yorum ya da noktalı virgülsüz ifade sonrakine karışmasın
        return '/* ' + src + ' */\n' + code.replace(/\s*$/, '') + '\n;\n';
      });
      const code = parts.join('');
      const name = 'bundle.' + shortHash(code) + '.js';
      fs.writeFileSync(path.join(pageDir, name), code);
      bundles.push({ name, files: run.srcs.length, bytes: Buffer.byteLength(code) });
      out.push(run.indent + '<script src="' + name + '"></script>');
      // Arada kalan açıklama satırları paketin ardından (içerik değil, yalnız okunurluk)
      out.push(...run.neutral);
    }
    run = null;
  };
  for (const line of lines) {
    const m = line.replace(/\r$/, '').match(SCRIPT_LINE);
    if (m) {
      if (!run) run = { indent: line.match(/^[ \t]*/)[0], srcs: [], neutral: [], raw: [] };
      run.srcs.push(m[1]);
      run.raw.push(line);
      continue;
    }
    if (run && NEUTRAL_LINE.test(line.replace(/\r$/, ''))) {
      run.neutral.push(line);
      run.raw.push(line);
      continue;
    }
    flush();
    out.push(line);
  }
  flush();
  return { html: out.join('\n'), bundles };
}

/* Paket dışında kalan yerel betik ve stillere sürüm eki. */
function versionAssets(html, ver) {
  return html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")([^"?#]+\.(?:js|css))(")/g, (whole, a, url, b) => {
    if (/^(https?:)?\/\//.test(url) || /(^|\/)bundle\.[0-9a-f]{10}\.js$/.test(url)) return whole;
    return a + url + '?v=' + ver + b;
  });
}

/* Önbellek kuralları. HTML her açılışta yeniden sorulur (304 ile ucuz); adı özet taşıyan
   paket bir yıl; ?v= ekli betik ve stiller bir gün (+ arka planda yenileme); resimler bir hafta. */
const CACHE = {
  immutable: 'public, max-age=31536000, immutable',
  html: 'no-cache',
  code: 'public, max-age=86400, stale-while-revalidate=604800',
  asset: 'public, max-age=604800',
};

function cacheControlFor(urlPath) {
  const p = String(urlPath || '/').split('?')[0];
  const base = p.slice(p.lastIndexOf('/') + 1);
  if (/^bundle\.[0-9a-f]{10}\.js$/.test(base)) return CACHE.immutable;
  if (!base || /\.html$/.test(base)) return CACHE.html;
  if (/\.(js|css)$/.test(base)) return CACHE.code;
  return CACHE.asset;
}

function headersFile() {
  // Cloudflare Pages / Netlify biçimi; ilk eşleşen değil, eşleşenlerin hepsi birleşir: kalıplar ayrık tutuldu
  return [
    '/*',
    '  Content-Security-Policy: ' + CSP,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '/app/*/bundle.*',
    '  Cache-Control: ' + CACHE.immutable,
    '/*.html',
    '  Cache-Control: ' + CACHE.html,
    '/',
    '  Cache-Control: ' + CACHE.html,
    '/thumbs/*',
    '  Cache-Control: ' + CACHE.asset,
    '/assets/*',
    '  Cache-Control: ' + CACHE.asset,
    '',
  ].join('\n');
}

const COMPRESSIBLE = /\.(js|css|html|json|svg|txt|map)$/;

/* .br ve .gz kopyaları. Sunucu Accept-Encoding'e göre hazır dosyayı gönderir (bkz. serve). */
function precompress(dir) {
  const zlib = require('zlib');
  let raw = 0;
  let br = 0;
  let gz = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { walk(f); continue; }
      if (!COMPRESSIBLE.test(e.name)) continue;
      const data = fs.readFileSync(f);
      if (data.length < 1024) continue;
      const b = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
      const g = zlib.gzipSync(data, { level: 9 });
      fs.writeFileSync(f + '.br', b);
      fs.writeFileSync(f + '.gz', g);
      raw += data.length;
      br += b.length;
      gz += g.length;
    }
  };
  walk(dir);
  return { raw, br, gz };
}

const ICON_LINK = (up) => `<link rel="icon" href="${up}assets/icon.svg" type="image/svg+xml" />`;

const PUBLIC_URL = 'https://app.cayadev.com/soundvisualizer/';

/* KÖK SAYFA = UYGULAMA. Eskiden kök kısa bir karşılama sayfasıydı ve anında
   app/admin/index.html adresine yönleniyordu (meta refresh 0). Arama motorları bu
   yönlendirmeyi izleyip hedefi değerlendiriyor, hedefteki noindex de kökü dizinden
   çıkarıyordu. Şimdi kök, panelin (app/admin/index.html) aynısını sunar:
   - <base href="app/admin/"> göreli yolları panelin klasörüne bağlar; yollar göreli
     olduğu için kök ya da alt yol fark etmez (adres / ile bitmeli, sunucu eksik /
     için zaten / ile biten adrese yönlendiriyor).
   - Sayfa dizine açık: noindex yok, canonical yayın adresi, açıklama ve paylaşım kartı.
   - Başlık arama sonucu için: panelin "Yönetici Paneli" başlığı sitenin yönetim
     girişi gibi okunur. Sözlükte olmadığı için dil değişince de aynı kalır.
   app/admin/index.html yerinde kalır (eski bağlantılar, yer imleri) ve noindex taşır. */
function rootPage(adminHtml) {
  let out = adminHtml;
  const head = /<head>\r?\n/;
  if (!head.test(out)) throw new Error('kök: <head> bulunamadı');
  out = out.replace(head, (m) => m + '    <base href="app/admin/" />\n');
  const title = /<title>[^<]*<\/title>/;
  if (!title.test(out)) throw new Error('kök: başlık bulunamadı');
  out = out.replace(title, '<title>CaYaDev SoundVisualizer: Free Online Music Visualizer</title>');
  const noindex = /[ \t]*<meta name="robots" content="noindex" \/>\r?\n/;
  if (!noindex.test(out)) throw new Error('kök: panelin noindex satırı bulunamadı');
  out = out.replace(noindex, '');
  const desc = INDEX.match(/<meta name="description" content="[^"]*" \/>/)[0];
  const seo = '  <meta name="robots" content="index, follow" />\n    ' + desc + '\n    <link rel="canonical" href="' + PUBLIC_URL + '" />\n  </head>';
  if (!out.includes('</head>')) throw new Error('kök: </head> bulunamadı');
  return out.replace('</head>', seo);
}

const INDEX = `<!DOCTYPE html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="Free online music visualizer: play a song, a browser tab or your microphone and see it react. MilkDrop presets, layers and video recording. No install, no account." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="CaYaDev" />
    <meta property="og:title" content="CaYaDev SoundVisualizer" />
    <meta property="og:description" content="Free online music visualizer: play a song, a browser tab or your microphone and see it react. MilkDrop presets, layers and video recording. No install, no account." />
    <meta property="og:url" content="https://app.cayadev.com/soundvisualizer/" />
    <meta property="og:image" content="https://app.cayadev.com/soundvisualizer/assets/og-cover.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="CaYaDev SoundVisualizer: a synthwave sun over a neon grid" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="CaYaDev SoundVisualizer" />
    <meta name="twitter:description" content="Free online music visualizer: play a song, a browser tab or your microphone and see it react. MilkDrop presets, layers and video recording. No install, no account." />
    <meta name="twitter:image" content="https://app.cayadev.com/soundvisualizer/assets/og-cover.png" />
    <meta name="twitter:image:alt" content="CaYaDev SoundVisualizer: a synthwave sun over a neon grid" />
    <meta http-equiv="refresh" content="0; url=app/admin/index.html" />
    <link rel="icon" href="assets/icon.svg" type="image/svg+xml" />
    <title>CaYaDev SoundVisualizer — Web</title>
    <style>
      html, body { height: 100%; margin: 0; }
      body { display: flex; align-items: center; justify-content: center; background: #0b0910; color: #9aa3b5;
        font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      main { display: flex; flex-direction: column; align-items: center; gap: 18px; }
      img { width: 72px; height: 72px; animation: sv-pulse 1.6s ease-in-out infinite; }
      a { color: inherit; text-decoration: none; letter-spacing: .02em; }
      @keyframes sv-pulse { 0%, 100% { opacity: .55; transform: scale(.96); } 50% { opacity: 1; transform: scale(1); } }
      @media (prefers-reduced-motion: reduce) { img { animation: none; } }
    </style>
  </head>
  <body>
    <!-- Uygulamaya geçerken bir an görünen sayfa: sade, uygulamanın koyu zemininde -->
    <main>
      <img src="assets/icon.svg" alt="" />
      <a href="app/admin/index.html">CaYaDev SoundVisualizer</a>
    </main>
  </body>
</html>
`;

function build(outDir) {
  const OUT = outDir ? path.resolve(outDir) : OUT_DEFAULT;
  fs.rmSync(OUT, { recursive: true, force: true });
  const app = path.join(OUT, 'app');
  for (const d of DIRS) copyDir(path.join(ROOT, 'src', d), path.join(app, d));
  // Hakkında sayfasının sürümü (src/web-app/web-host.js APP_VERSION)
  const hostFile = path.join(app, 'web-app', 'web-host.js');
  if (fs.existsSync(hostFile)) {
    fs.writeFileSync(hostFile, fs.readFileSync(hostFile, 'utf8').split("'__SV_APP_VERSION__'").join(JSON.stringify(require('../package.json').version).replace(/"/g, "'")));
  }
  // Hakkında sayfasının tanıtım görselleri (src/admin/about-panel.js, ../../assets/about/)
  if (fs.existsSync(path.join(ROOT, 'assets', 'about'))) copyDir(path.join(ROOT, 'assets', 'about'), path.join(OUT, 'assets', 'about'));
  copyDir(path.join(ROOT, 'assets', 'mode-thumbs'), path.join(OUT, 'assets', 'mode-thumbs'));
  // Sekme simgesi: sayfalar gösteriyor, tarayıcı sitenin kökündeki /favicon.ico'yu sormuyor
  fs.copyFileSync(path.join(ROOT, 'assets', 'icon.svg'), path.join(OUT, 'assets', 'icon.svg'));
  // Paylaşım kartı görseli (Open Graph / X): bağlantı önizlemelerinde görünür
  fs.copyFileSync(path.join(ROOT, 'assets', 'og-cover.png'), path.join(OUT, 'assets', 'og-cover.png'));
  // Karşılama ekranının telefon görselleri (src/admin/onboarding.js, ../../assets/onboarding/)
  if (fs.existsSync(path.join(ROOT, 'assets', 'onboarding'))) copyDir(path.join(ROOT, 'assets', 'onboarding'), path.join(OUT, 'assets', 'onboarding'));
  // Yerleşik presetlerin resimleri (CC BY 4.0, presets/LICENSE.md)
  const prev = path.join(ROOT, 'presets', 'previews');
  const thumbs = fs.existsSync(prev) ? fs.readdirSync(prev).filter((f) => f.endsWith('.jpg')) : [];
  fs.mkdirSync(path.join(OUT, 'thumbs'), { recursive: true });
  thumbs.forEach((f) => fs.copyFileSync(path.join(prev, f), path.join(OUT, 'thumbs', f)));
  fs.writeFileSync(path.join(app, 'web-app', 'web-thumbs.js'), "'use strict';\n/* ÜRETİLDİ: scripts/build-web.js */\nwindow.SV_WEB_THUMBS = "
    + JSON.stringify(thumbs.map((f) => f.replace(/\.jpg$/, ''))) + ';\n');
  fs.writeFileSync(path.join(app, 'web-app', 'web-mode-thumbs.js'), "'use strict';\n/* ÜRETİLDİ: scripts/build-web.js */\nwindow.SV_WEB_MODE_THUMBS = "
    + JSON.stringify(modeThumbMap()) + ';\n');
  // Kök adres uygulamanın kendisini sunar (aşağıda rootPage); paylaşım kartı
  // etiketleri app/admin/index.html adresine de eklenir.
  const ogStart = INDEX.indexOf('    <meta property="og:type"');
  const ogEnd = INDEX.indexOf('    <meta http-equiv="refresh"');
  const OG_TAGS = INDEX.slice(ogStart, ogEnd);
  const thumbsPage = path.join(app, 'thumbs', 'index.html');
  // Küçük resim çizicisi panelin gizli çerçevesi: arama sonucunda çıkmasın
  fs.writeFileSync(thumbsPage, transformThumbsPage(fs.readFileSync(thumbsPage, 'utf8')).replace('</head>', '  <meta name="robots" content="noindex" />\n    ' + ICON_LINK('../../') + '\n  </head>'));
  // Preset mağazası ön izlemesi (cayadev.com çerçevesinde açılır): app/thumbs/store-preview.html
  const storePage = path.join(app, 'thumbs', 'store-preview.html');
  {
    let html = storePreviewPage(fs.readFileSync(path.join(ROOT, 'src', 'thumbs', 'modes.html'), 'utf8'));
    if (!args.includes('--no-bundle')) {
      const r = bundlePage(html, path.join(app, 'thumbs'));
      html = r.html;
      report.bundles['store-preview'] = r.bundles;
    }
    fs.writeFileSync(storePage, html);
  }
  const pages = ['admin', 'visualizer'];
  for (const page of pages) {
    const file = path.join(app, page, 'index.html');
    let html = transformPage(fs.readFileSync(file, 'utf8'), page);
    if (page === 'admin') html = html.replace('\n  </head>', '\n' + OG_TAGS.trimEnd() + '\n  </head>');
    // app/ altındaki sayfalar arama sonucunda çıkmasın: panel kökte de sunuluyor
    // (index.html, dizine açık), görselleştirici ise ayrı açılan çıkış penceresi
    html = html.replace('</head>', '  <meta name="robots" content="noindex" />\n    ' + ICON_LINK('../../') + '\n  </head>');
    if (!args.includes('--no-bundle')) {
      const r = bundlePage(html, path.join(app, page));
      html = r.html;
      report.bundles[page] = r.bundles;
    }
    fs.writeFileSync(file, html);
  }
  // Sürüm eki: uygulamanın bütün betik ve stillerinin özeti (paketler dahil)
  const h = require('crypto').createHash('sha256');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((e) => {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f); else if (/\.(js|css)$/.test(e.name)) h.update(fs.readFileSync(f));
  });
  walk(app);
  report.version = h.digest('hex').slice(0, 10);
  for (const file of [path.join(app, 'thumbs', 'index.html'), storePage].concat(pages.map((p) => path.join(app, p, 'index.html')))) {
    fs.writeFileSync(file, versionAssets(fs.readFileSync(file, 'utf8'), report.version));
  }
  fs.writeFileSync(path.join(OUT, 'index.html'), rootPage(fs.readFileSync(path.join(app, 'admin', 'index.html'), 'utf8')));
  fs.writeFileSync(path.join(OUT, '_headers'), headersFile());
  if (!args.includes('--no-compress')) report.compressed = precompress(OUT);
  return OUT;
}
const report = { bundles: {}, version: '', compressed: null };

/* Sürümlü yayın (--release-dir=DIR): derleme DIR/.building-* klasörüne yapılır, bitince DIR/<sürüm>
   adını alır ve DIR/current dosyası o sürümü gösterir. scripts/web-server.js bu işaretçiyi izler: yeni
   sürüme geçiş yeniden başlatmasız ve yarım kopya görünmeden olur; açık dosyası olan klasör hiç
   yeniden adlandırılmaz (Windows). Yayındaki sürümün yanında geri dönüş için en fazla `keep` eski
   sürüm kalır (varsayılan 2); yalnız sürüm adı biçimindeki klasörler silinir. */
const RELEASE_NAME = /^[0-9a-f]{10}$/;
function readCurrent(dir) {
  try {
    const v = fs.readFileSync(path.join(dir, 'current'), 'utf8').trim();
    return RELEASE_NAME.test(v) && fs.existsSync(path.join(dir, v)) ? v : null;
  } catch (e) { return null; }
}
function setCurrent(dir, version) {
  const tmp = path.join(dir, 'current.' + process.pid + '.tmp');
  fs.writeFileSync(tmp, version + '\n');
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, path.join(dir, 'current')); return; } catch (e) {
      if (i >= 20) { fs.rmSync(tmp, { force: true }); throw e; }
      const until = Date.now() + 50; while (Date.now() < until) { /* okuyan bırakana dek kısa bekle */ }
    }
  }
}
function pruneReleases(dir, keep) {
  const cur = readCurrent(dir);
  const list = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && RELEASE_NAME.test(e.name) && e.name !== cur)
    .map((e) => ({ name: e.name, t: fs.statSync(path.join(dir, e.name)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  const removed = [];
  for (const r of list.slice(Math.max(1, keep))) {
    try { fs.rmSync(path.join(dir, r.name), { recursive: true, force: true }); removed.push(r.name); } catch (e) { /* açık dosya: sonraki yayında */ }
  }
  // Yarıda kalmış eski derlemeler (bir saatten eski)
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || !e.name.startsWith('.building-')) continue;
    const f = path.join(dir, e.name);
    try { if (Date.now() - fs.statSync(f).mtimeMs > 3600e3) fs.rmSync(f, { recursive: true, force: true }); } catch (err) { /* */ }
  }
  return removed;
}
function releaseBuild(dir, opts) {
  const root = path.resolve(dir);
  fs.mkdirSync(root, { recursive: true });
  const tmp = path.join(root, '.building-' + process.pid + '-' + Date.now());
  build(tmp);
  const version = report.version;
  const target = path.join(root, version);
  if (fs.existsSync(target)) fs.rmSync(tmp, { recursive: true, force: true });   // aynı içerik zaten yayında
  else fs.renameSync(tmp, target);
  const previous = readCurrent(root);
  setCurrent(root, version);
  const removed = pruneReleases(root, opts && opts.keep != null ? opts.keep : 2);
  return { dir: target, version, previous, changed: previous !== version, removed };
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};

/* Yerel sunucu, yayındaki gibi davranır: önbellek başlıkları, hazır .br/.gz, alt yol.
   prefix: '/web/' gibi; sitede cayadev.com/web/ altında yayını dener. */
function serve(dir, port, prefix) {
  const http = require('http');
  const pre = prefix ? ('/' + String(prefix).replace(/^\/+|\/+$/g, '') + '/') : '/';
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (pre !== '/' && p === pre.slice(0, -1)) { res.writeHead(301, { Location: pre }); res.end(); return; }
    if (!p.startsWith(pre)) { res.writeHead(404); res.end('not found'); return; }
    p = '/' + p.slice(pre.length);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(dir, p));
    if (file !== dir && !file.startsWith(dir + path.sep)) { res.writeHead(403); res.end(); return; }
    const ae = String(req.headers['accept-encoding'] || '');
    const variants = [];
    if (/\bbr\b/.test(ae)) variants.push(['.br', 'br']);
    if (/\bgzip\b/.test(ae)) variants.push(['.gz', 'gzip']);
    const send = (i) => {
      const v = variants[i];
      fs.readFile(v ? file + v[0] : file, (err, data) => {
        if (err && v) { send(i + 1); return; }
        if (err) { res.writeHead(404); res.end('not found'); return; }
        const head = {
          'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
          'Content-Security-Policy': CSP,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': cacheControlFor(p),
          Vary: 'Accept-Encoding',
        };
        if (v) head['Content-Encoding'] = v[1];
        res.writeHead(200, head);
        res.end(data);
      });
    };
    send(0);
  });
  server.listen(port, '127.0.0.1', () => console.log(`Web sürümü: http://localhost:${port}${pre}`));
  return server;
}

if (require.main === module) {
  const relArg = args.find((a) => a.startsWith('--release-dir='));
  const keepArg = args.find((a) => a.startsWith('--keep='));
  const rel = relArg ? releaseBuild(relArg.slice(14), { keep: keepArg ? Math.max(1, Number(keepArg.slice(7)) || 2) : 2 }) : null;
  const dir = rel ? rel.dir : build();
  console.log('Üretildi: ' + path.relative(ROOT, dir) + ' (sürüm ' + report.version + ')');
  if (rel) console.log(rel.changed ? '  yayında: ' + rel.version + (rel.previous ? ' (önceki ' + rel.previous + ')' : '') : '  yayındaki sürümle aynı: ' + rel.version);
  for (const [page, list] of Object.entries(report.bundles)) {
    for (const b of list) console.log('  ' + page + '/' + b.name + ': ' + b.files + ' betik, ' + Math.round(b.bytes / 1024) + ' KB');
  }
  if (report.compressed) {
    const c = report.compressed;
    console.log('  metin dosyaları ' + Math.round(c.raw / 1024) + ' KB → br ' + Math.round(c.br / 1024) + ' KB, gzip ' + Math.round(c.gz / 1024) + ' KB');
  }
  if (args.includes('--serve')) {
    const portArg = args.find((a) => a.startsWith('--port='));
    const preArg = args.find((a) => a.startsWith('--prefix='));
    serve(dir, portArg ? Number(portArg.slice(7)) : 8790, preArg ? preArg.slice(9) : '');
  }
}

module.exports = { rootPage, releaseBuild, readCurrent, pruneReleases, transformPage, transformThumbsPage, storePreviewPage, modeThumbMap, bundlePage, versionAssets, cacheControlFor, headersFile, precompress, CSP, CACHE, HEAD_SCRIPTS, build, serve };
