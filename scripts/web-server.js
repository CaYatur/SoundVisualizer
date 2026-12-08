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
   Yönlendirmeler her zaman ziyaretçinin gördüğü önekli adrese yapılır. */
const http = require('http');
const path = require('path');
const { createHandler } = require('./web-express-mount');

function arg(name, env, def) {
  const a = process.argv.find((x) => x.startsWith('--' + name + '='));
  if (a) return a.slice(name.length + 3);
  return process.env[env] || def;
}

function createServer(opts) {
  const prefix = '/' + String(opts.prefix || '/soundvisualizer').replace(/^\/+|\/+$/g, '');
  const handler = createHandler({ dir: opts.dir, prefix });
  const byPrefix = new Map([[prefix, handler]]);   // vekilin bildirdiği önek başına bir işleyici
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
      try { handler(req, res, notFound); } catch (e) { notFound(); }
      return;
    }
    // Vekil öneki kesmiş: yönlendirmeler vekilin bildirdiği öneke (yoksa ayardakine) yapılır
    const pre = /^\/[\w.-]+(\/[\w.-]+)*$/.test(fwd) ? fwd : prefix;
    req.originalUrl = pre + (url.startsWith('/') ? url : '/' + url);
    let h = byPrefix.get(pre);
    if (!h) { h = createHandler({ dir: opts.dir, prefix: pre }); if (byPrefix.size < 16) byPrefix.set(pre, h); }
    try { h(req, res, notFound); } catch (e) { notFound(); }
  });
}

if (require.main === module) {
  const dir = path.resolve(arg('dir', 'SV_WEB_DIR', path.join(__dirname, 'sv-web')));
  const port = Number(arg('port', 'PORT', '3091'));
  const host = arg('host', 'HOST', '127.0.0.1');
  const prefix = arg('prefix', 'SV_WEB_PREFIX', '/soundvisualizer');
  createServer({ dir, prefix }).listen(port, host, () => {
    console.log('SoundVisualizer web: http://' + host + ':' + port + prefix + '/  (klasör: ' + dir + ')');
  });
}

module.exports = { createServer };
