/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Web sürümünü var olan bir Express sunucusunda bir yol altında yayınlar (app.cayadev.com/soundvisualizer/).
   Bağımlılığı yok: bu dosya tek başına sunucuya kopyalanır. CSP ve önbellek kuralları scripts/build-web.js
   ile aynıdır; tests/web-host.test.js ikisinin eşit kaldığını denetler.

   Kullanım (sitenin app.js dosyasında, sıkıştırma ara katmanından ve diğer yollardan ÖNCE):
     const mountSoundVisualizer = require('./sv-web/web-express-mount');
     mountSoundVisualizer(app, { dir: '/srv/sv-web', prefix: '/soundvisualizer' });
   dir: `npm run web:build` çıktısı (dist/web klasörünün içeriği). */
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream');

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' blob: data: https://lrclib.net",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
].join('; ');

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

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain; charset=utf-8',
  '.milk': 'text/plain; charset=utf-8',
};

/* Yalnız Node çekirdeği kullanır (res.setHeader/end, akış); Express'in mount ettiği req.url (önek
   çıkarılmış) ve req.originalUrl ile çalışır. Bulunamayan dosya next() ile sitenin 404'üne gider. */
function createHandler(opts) {
  const root = path.resolve(opts && opts.dir ? opts.dir : 'dist/web');
  const prefix = '/' + String((opts && opts.prefix) || '/soundvisualizer').replace(/^\/+|\/+$/g, '');
  return function svWeb(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const original = req.originalUrl || req.url;
    const [rawPath, query] = String(req.url || '/').split('?');
    let rel;
    try { rel = decodeURIComponent(rawPath || '/'); } catch (e) { res.statusCode = 400; return res.end(); }
    if (rel.includes('\0')) { res.statusCode = 400; return res.end(); }
    if (!rel.startsWith('/')) rel = '/' + rel;
    // Göreli yollar sondaki eğik çizgiye dayanır: /soundvisualizer -> /soundvisualizer/
    if (rel === '/' && String(original).split('?')[0] === prefix) {
      res.statusCode = 301;
      res.setHeader('Location', prefix + '/' + (query ? '?' + query : ''));
      return res.end();
    }
    const file = path.join(root, rel.endsWith('/') ? rel + 'index.html' : rel);
    if (file !== root && !file.startsWith(root + path.sep)) { res.statusCode = 403; return res.end(); }
    if (path.basename(file).startsWith('.') || path.basename(file) === '_headers') return next();
    let st;
    try { st = fs.statSync(file); } catch (e) { return next(); }
    if (st.isDirectory()) {
      res.statusCode = 301;
      res.setHeader('Location', prefix + rel.replace(/\/?$/, '/') + (query ? '?' + query : ''));
      return res.end();
    }

    const ae = String(req.headers['accept-encoding'] || '');
    const enc = /\bbr\b/.test(ae) && fs.existsSync(file + '.br') ? 'br'
      : /\bgzip\b/.test(ae) && fs.existsSync(file + '.gz') ? 'gzip' : '';
    const sendPath = enc ? file + (enc === 'br' ? '.br' : '.gz') : file;
    const sst = enc ? fs.statSync(sendPath) : st;
    const etag = 'W/"' + sst.size.toString(16) + '-' + Math.floor(sst.mtimeMs).toString(16) + (enc ? '-' + enc : '') + '"';

    res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', cacheControlFor(String(original)));
    res.setHeader('Content-Security-Policy', CSP);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', new Date(sst.mtimeMs).toUTCString());
    if (enc) res.setHeader('Content-Encoding', enc);
    const inm = req.headers['if-none-match'];
    if (inm && inm.split(/\s*,\s*/).includes(etag)) { res.statusCode = 304; return res.end(); }
    res.setHeader('Content-Length', sst.size);
    if (req.method === 'HEAD') return res.end();
    // pipeline: ziyaretçi bağlantıyı erken keserse dosya akışı da kapanır (pipe bunu yapmaz; Windows'ta
    // açık kalan tutamaç eski sürüm klasörünün silinmesini engeller)
    pipeline(fs.createReadStream(sendPath), res, (err) => {
      if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE' && !res.headersSent) next(err);
    });
  };
}

/* app: Express uygulaması. Sıkıştırma ara katmanından ve sitenin diğer yollarından önce çağırın. */
function mountSoundVisualizer(app, opts) {
  const prefix = '/' + String((opts && opts.prefix) || '/soundvisualizer').replace(/^\/+|\/+$/g, '');
  const handler = createHandler(opts);
  app.use(prefix, handler);
  return handler;
}

module.exports = mountSoundVisualizer;
module.exports.CSP = CSP;
module.exports.CACHE = CACHE;
module.exports.cacheControlFor = cacheControlFor;
module.exports.createHandler = createHandler;
