/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Video dosyalarını Range destekleyerek servis eden yardımcı.

   Ana süreçten ayrı bir dosyada, çünkü aralık hesabı testin gerçekten
   çalıştırabildiği tek yer burası; main.js Electron olmadan yüklenemez. */
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const MEDIA_MIME = {
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime',
  '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.avi': 'video/x-msvideo',
  // Zaman çizelgesi ses klipleri (#1171): yönetim panelinde çalınır
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg',
  '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac',
};

/* Tuval crossOrigin=anonymous ile okur. Aralık başlığı JS'e kapalı kalırsa
   moov'u sonda olan MP4 hiç başlamaz; bu yüzden hepsi açıkça listelenir. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Range',
  'Access-Control-Expose-Headers': 'Accept-Ranges, Content-Length, Content-Range, Content-Type',
};
function withCors(headers) {
  return Object.assign({}, CORS, headers || {});
}

/* Range başlığı → sunulacak aralık. Uygulamanın kendi protokolü ve yayın
   sunucusu AYNI kuralı kullanır; yayın sunucusunun eski kopyası "bytes=-500"
   isteğine dosyanın sonu yerine başını veriyordu, dosya boyunu aşan bitişte
   yanlış Content-Length yollayıp istemciyi bekletiyordu, ters aralıkta ise
   fs.createReadStream eşzamanlı hata atıyordu (yanıt hiç gitmiyordu).

   Dönen:
     null                      aralık yok ya da anlaşılmadı: dosyanın tamamı (200)
     { status: 416 }           karşılanamaz: başlangıç dosyanın dışında ya da ters
     { status: 206, start, end }  bitiş dahil, dosya boyuna kırpılmış

   Tek aralık desteklenir; çoklu aralık ("0-1,5-6") RFC 9110'a uygun biçimde
   yok sayılır ve dosyanın tamamı gider. */
function parseRange(header, size) {
  if (header == null || header === '') return null;
  const m = /^\s*bytes\s*=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(String(header));
  if (!m || (m[1] === '' && m[2] === '')) return null;
  const total = Math.max(0, Math.floor(Number(size) || 0));
  let start;
  let end;
  if (m[1] === '') {
    // "bytes=-500": son 500 bayt
    const len = parseInt(m[2], 10);
    if (!(len > 0) || total === 0) return { status: 416 };
    start = Math.max(0, total - len);
    end = total - 1;
  } else {
    start = parseInt(m[1], 10);
    end = m[2] === '' ? total - 1 : parseInt(m[2], 10);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return { status: 416 };
    if (start >= total || start > end) return { status: 416 };
    end = Math.min(end, total - 1);
  }
  return { status: 206, start, end };
}

/* Video dosyasını Range destekleyerek servis eder.

   Range şart: <video> öğesi konum değiştirmek için parça isteği yapar ve
   dizini (moov atomu) sonda olan MP4'ler için ilk oynatma bile buna bağlıdır.
   Aralıksız 200 dönen bir kaynakta böyle dosyalar hiç başlamaz. */
/* Yalnız video uzantıları sunulur; dosya seçici ve medya kitaplığı da
   yalnız bunları kabul ediyor. Ayardaki `media.file` başka bir dosyayı
   gösterse de (ör. MCP ile /etc/passwd) içeriği sayfaya verilmez. */
function serveMediaFile(file, rangeHeader) {
  if (!MEDIA_MIME[path.extname(String(file)).toLowerCase()]) {
    return new Response('unsupported media type', { status: 415, headers: withCors() });
  }
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return new Response('not found', { status: 404, headers: withCors() });
  }
  const type = MEDIA_MIME[path.extname(file).toLowerCase()];
  const size = stat.size;
  const toWeb = (s) => Readable.toWeb(s);

  const r = parseRange(rangeHeader, size);
  if (r && r.status === 416) {
    return new Response('range not satisfiable', {
      status: 416,
      headers: withCors({ 'Content-Range': 'bytes */' + size }),
    });
  }
  if (r) {
    const { start, end } = r;
    return new Response(toWeb(fs.createReadStream(file, { start, end })), {
      status: 206,
      headers: withCors({
        'Content-Type': type,
        'Content-Length': String(end - start + 1),
        'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
        'Accept-Ranges': 'bytes',
      }),
    });
  }

  return new Response(toWeb(fs.createReadStream(file)), {
    status: 200,
    headers: withCors({
      'Content-Type': type,
      'Content-Length': String(size),
      'Accept-Ranges': 'bytes',
    }),
  });
}

/* Klasik karttaki tek dosya yetmez. Katman yığınındaki her medya
   dosyası da seçilmiş sayılır. Listede olmayan yol açılmaz. */
function configuredMediaPaths(cfg, fromMediaUrl) {
  const from = fromMediaUrl || ((s) => String(s || ''));
  const out = [];
  const add = (f) => {
    const p = from(f || '');
    if (p) out.push(p);
  };
  // Bir görünümün (canlı, kayıtlı sahne, klip kopyası) dosyaları
  const look = (d) => {
    if (!d || typeof d !== 'object') return;
    if (d.media) add(d.media.file);
    for (const l of Array.isArray(d.layers) ? d.layers : []) {
      const m = l && l.settings && l.settings.media;
      if (m) add(m.file);
    }
  };
  look(cfg);
  /* Kayıtlı sahneler: çizelgedeki sahne klibi ve geçişler sahneyi canlıya uygulamadan
     çizer; yalnız canlı katmanlara bakılınca o videolar siyah kalıyordu. */
  for (const s of cfg && Array.isArray(cfg.scenes) ? cfg.scenes : []) look(s && s.data);
  /* Çizelge ses klipleri (#1171) ve görsel parçalardaki video klipleri (#1175: klip sesi
     paneldeki ses öğesiyle çalar, sesi ve dalga biçimi bu yoldan okunur). Etkin çizelge
     ve bankadaki diğer çizelgeler: dışa aktarma bankadan bir çizelge seçebilir. */
  const tls = [];
  if (cfg && cfg.timeline && typeof cfg.timeline === 'object') {
    tls.push(cfg.timeline);
    if (Array.isArray(cfg.timeline.bank)) for (const b of cfg.timeline.bank) if (b && typeof b === 'object') tls.push(b);
  }
  for (const tl of tls) {
    for (const t of Array.isArray(tl.audioTracks) ? tl.audioTracks : []) for (const c of (t && Array.isArray(t.clips) ? t.clips : [])) if (c) add(c.src);
    for (const t of Array.isArray(tl.tracks) ? tl.tracks : []) {
      for (const c of (t && Array.isArray(t.clips) ? t.clips : [])) {
        if (c && c.type === 'video' && typeof c.ref === 'string') add(c.ref);
        if (c && c.local) look(c.local.data);
      }
    }
  }
  return out;
}

function isConfiguredMedia(cfg, raw, urlApi) {
  if (!raw || !urlApi) return false;
  let want;
  try { want = path.resolve(raw); } catch { return false; }
  for (const p of configuredMediaPaths(cfg, urlApi.fromMediaUrl)) {
    let abs;
    try { abs = path.resolve(p); } catch { continue; }
    if (urlApi.samePath(want, abs)) return true;
  }
  return false;
}

module.exports = { serveMediaFile, parseRange, MEDIA_MIME, configuredMediaPaths, isConfiguredMedia };
