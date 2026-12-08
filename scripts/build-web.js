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
const OUT = outArg ? path.resolve(outArg.slice(6)) : path.join(ROOT, 'dist', 'web');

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

const INDEX = `<!DOCTYPE html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="refresh" content="0; url=app/admin/index.html" />
    <title>CaYaDev SoundVisualizer — Web</title>
  </head>
  <body>
    <p><a href="app/admin/index.html">CaYaDev SoundVisualizer — Web sürümünü aç</a></p>
  </body>
</html>
`;

function build() {
  fs.rmSync(OUT, { recursive: true, force: true });
  const app = path.join(OUT, 'app');
  for (const d of DIRS) copyDir(path.join(ROOT, 'src', d), path.join(app, d));
  copyDir(path.join(ROOT, 'assets', 'mode-thumbs'), path.join(OUT, 'assets', 'mode-thumbs'));
  // Yerleşik presetlerin resimleri (CC BY 4.0, presets/LICENSE.md)
  const prev = path.join(ROOT, 'presets', 'previews');
  const thumbs = fs.existsSync(prev) ? fs.readdirSync(prev).filter((f) => f.endsWith('.jpg')) : [];
  fs.mkdirSync(path.join(OUT, 'thumbs'), { recursive: true });
  thumbs.forEach((f) => fs.copyFileSync(path.join(prev, f), path.join(OUT, 'thumbs', f)));
  fs.writeFileSync(path.join(app, 'web-app', 'web-thumbs.js'), "'use strict';\n/* ÜRETİLDİ: scripts/build-web.js */\nwindow.SV_WEB_THUMBS = "
    + JSON.stringify(thumbs.map((f) => f.replace(/\.jpg$/, ''))) + ';\n');
  fs.writeFileSync(path.join(app, 'web-app', 'web-mode-thumbs.js'), "'use strict';\n/* ÜRETİLDİ: scripts/build-web.js */\nwindow.SV_WEB_MODE_THUMBS = "
    + JSON.stringify(modeThumbMap()) + ';\n');
  const thumbsPage = path.join(app, 'thumbs', 'index.html');
  fs.writeFileSync(thumbsPage, transformThumbsPage(fs.readFileSync(thumbsPage, 'utf8')));
  for (const page of ['admin', 'visualizer']) {
    const file = path.join(app, page, 'index.html');
    fs.writeFileSync(file, transformPage(fs.readFileSync(file, 'utf8'), page));
  }
  fs.writeFileSync(path.join(OUT, 'index.html'), INDEX);
  fs.writeFileSync(path.join(OUT, '_headers'), `/*\n  Content-Security-Policy: ${CSP}\n`);
  return OUT;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};

function serve(dir, port) {
  const http = require('http');
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(dir, p));
    if (file !== dir && !file.startsWith(dir + path.sep)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  server.listen(port, '127.0.0.1', () => console.log(`Web sürümü: http://localhost:${port}/`));
  return server;
}

if (require.main === module) {
  const dir = build();
  console.log('Üretildi: ' + path.relative(ROOT, dir));
  if (args.includes('--serve')) {
    const portArg = args.find((a) => a.startsWith('--port='));
    serve(dir, portArg ? Number(portArg.slice(7)) : 8790);
  }
}

module.exports = { transformPage, transformThumbsPage, modeThumbMap, CSP, HEAD_SCRIPTS, build, serve };
