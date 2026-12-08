/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Web sürümünü kendi portunda yayınlayan bağımsız sunucu: önüne bir ters vekil (app.cayadev.com/<slug>)
   konduğunda kullanılır. Bağımlılığı yok; yanında web-express-mount.js durur.

     node web-server.js --dir=./sv-web --port=3091 --prefix=/soundvisualizer
     (ortam değişkenleri de olur: SV_WEB_DIR, PORT, SV_WEB_PREFIX, HOST)

   Vekil adresi iki türlü iletebilir; ikisi de çalışır:
     - önekle:   /soundvisualizer/app/admin/index.html
     - öneksiz:  /app/admin/index.html   (vekil slug'ı kesiyorsa)
   Yönlendirmeler her zaman ziyaretçinin gördüğü önekli adrese yapılır.

   --dir bir sürüm klasörü de olabilir (build-web.js --release-dir): içinde `current` dosyası varsa
   onun gösterdiği alt klasör yayınlanır ve dosya en geç 2 saniyede bir yeniden okunur. Yeni sürüm
   yeniden başlatmasız yayına girer; işaretçi bozuksa son geçerli sürüm sunulmaya devam eder. */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { createHandler } = require('./web-express-mount');

function arg(name, env, def) {
  const a = process.argv.find((x) => x.startsWith('--' + name + '='));
  if (a) return a.slice(name.length + 3);
  return process.env[env] || def;
}

const RELEASE_NAME = /^[0-9a-f]{10}$/;

/* Yayınlanacak kök: düz klasör ya da sürüm klasöründe `current` işaretçisinin gösterdiği alt klasör. */
function rootResolver(dir, intervalMs) {
  const base = path.resolve(dir);
  let root = base;
  let checked = 0;
  const read = () => {
    try {
      const v = fs.readFileSync(path.join(base, 'current'), 'utf8').trim();
      if (RELEASE_NAME.test(v) && fs.existsSync(path.join(base, v, 'index.html'))) root = path.join(base, v);
    } catch (e) { /* işaretçi yok (düz klasör) ya da yazılıyor: son geçerli kök kalır */ }
  };
  read();
  return () => {
    const now = Date.now();
    if (now - checked >= intervalMs) { checked = now; read(); }
    return root;
  };
}

function createServer(opts) {
  const prefix = '/' + String(opts.prefix || '/soundvisualizer').replace(/^\/+|\/+$/g, '');
  const rootOf = rootResolver(opts.dir, opts.pollMs != null ? opts.pollMs : 2000);
  const handlers = new Map();   // kök + önek başına bir işleyici (vekilin bildirdiği önek, sürüm klasörü)
  const handlerFor = (pre) => {
    const root = rootOf();
    const key = root + '\n' + pre;
    let h = handlers.get(key);
    if (!h) {
      if (handlers.size >= 32) handlers.clear();
      h = createHandler({ dir: root, prefix: pre });
      handlers.set(key, h);
    }
    return h;
  };
  return http.createServer((req, res) => {
    const notFound = () => { if (!res.headersSent) { res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); } res.end('Not found'); };
    // app.cayadev.com vekili: bu başlığı gören vekil gövdeyi yeniden yazmaz, sıkıştırmayı ve ETag'i olduğu gibi geçirir
    res.setHeader('X-CaYaDev-Proxy-Aware', '1');
    const url = String(req.url || '/');
    const p = url.split('?')[0];
    const fwd = String(req.headers['x-forwarded-prefix'] || '').replace(/\/+$/, '');
    if (p === prefix || p.startsWith(prefix + '/')) {
      req.originalUrl = url;
      req.url = url.slice(prefix.length) || '/';   // önekli iletim (ya da vekilsiz doğrudan erişim)
      try { handlerFor(prefix)(req, res, notFound); } catch (e) { notFound(); }
      return;
    }
    // Vekil öneki kesmiş: yönlendirmeler vekilin bildirdiği öneke (yoksa ayardakine) yapılır
    const pre = /^\/[\w.-]+(\/[\w.-]+)*$/.test(fwd) ? fwd : prefix;
    req.originalUrl = pre + (url.startsWith('/') ? url : '/' + url);
    try { handlerFor(pre)(req, res, notFound); } catch (e) { notFound(); }
  });
}

if (require.main === module) {
  const dir = path.resolve(arg('dir', 'SV_WEB_DIR', path.join(__dirname, 'sv-web')));
  const port = Number(arg('port', 'PORT', '3091'));
  const host = arg('host', 'HOST', '127.0.0.1');
  const prefix = arg('prefix', 'SV_WEB_PREFIX', '/soundvisualizer');
  createServer({ dir, prefix }).listen(port, host, () => {
    const cur = fs.existsSync(path.join(dir, 'current')) ? ' (sürüm klasörü, current izleniyor)' : '';
    console.log('SoundVisualizer web: http://' + host + ':' + port + prefix + '/  (klasör: ' + dir + cur + ')');
  });
}

module.exports = { createServer, rootResolver };
