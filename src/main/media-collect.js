/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* EKSİK MEDYA VE TOPLAMA (#1178) — ana süreç yardımcıları (Electron yok, sınanabilir).

   report:  gösterinin kullandığı her dosyanın durumu (var / yok, boyut) ve yeri.
   scan:    bir klasörü (alt klasörleriyle, sınırlı derinlik ve sayı) gezip medya
            dosyalarını listeler; eşleştirme shared/preshow-refs.js matchMissing.
   collect: kullanılan dosyaları seçilen klasöre kopyalar; çakışan ad "ad (2).uzantı";
            ilerleme bayt cinsinden; iptal edilince yarım kopya silinir. Yalnız var
            olan dosyalar; kitaplık öğeleri (logo, yazı tipi) zaten uygulamanın
            klasöründe, kopyalanmaz. */
const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream/promises');

// Yazma akışının dosya tutamacı kapanana dek bekle (açılamadıysa hemen)
function closed(s) {
  return new Promise((resolve) => {
    // destroyed && fd == null "açılıyor" da olabilir: yalnız closed'a güven
    if (!s || s.closed) { resolve(); return; }
    s.once('close', resolve);
    setTimeout(resolve, 2000);
  });
}

const MEDIA_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v', '.mkv', '.avi', '.mp3', '.wav', '.flac', '.ogg', '.oga', '.opus', '.m4a', '.aac', '.png', '.jpg', '.jpeg', '.gif', '.webp']);

/* refs: preshow-refs collect çıktısı; toPath(id) dosya yolu ya da ''. */
function report(refs, toPath) {
  const out = [];
  for (const r of refs || []) {
    if (r.kind !== 'media' && r.kind !== 'audio') continue;
    const p = toPath(r.id) || '';
    let size = -1;
    if (p) { try { const st = fs.statSync(p); if (st.isFile()) size = st.size; } catch { size = -1; } }
    out.push({ kind: r.kind, id: r.id, path: p, name: p ? path.basename(p) : String(r.id), exists: size >= 0, size: size >= 0 ? size : 0, where: r.where });
  }
  return out;
}

/* Klasörde medya dosyaları: [{ path, size }]. Derinlik ve sayı sınırlı: yanlışlıkla
   bir diskin kökü seçilse de takılmaz. Gizli klasörler ve node_modules atlanır. */
async function scan(dir, opts) {
  const o = opts || {};
  const maxDepth = o.maxDepth == null ? 8 : o.maxDepth;
  const maxFiles = o.maxFiles == null ? 50000 : o.maxFiles;
  const out = [];
  let seen = 0;
  async function walk(d, depth) {
    if (depth > maxDepth || seen >= maxFiles) return;
    let ents;
    try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (seen >= maxFiles) return;
      seen++;
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === '$RECYCLE.BIN') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) await walk(p, depth + 1);
      else if (e.isFile() && MEDIA_EXT.has(path.extname(e.name).toLowerCase())) {
        let size = 0;
        try { size = (await fs.promises.stat(p)).size; } catch { /* okunamadı */ }
        out.push({ path: p, size });
      }
    }
  }
  await walk(dir, 0);
  return { files: out, truncated: seen >= maxFiles };
}

/* Kopyalama işi. items: [{ id, path, size }] (var olan dosyalar), dest klasör.
   uniqueName: shared/preshow-refs.js (çakışma). onProgress({ done, total, bytes,
   totalBytes, name }). signal: { cancelled } — dosya arasında ve akış sırasında
   bakılır. Dönen: { ok, cancelled, copied: [{ id, from, to }], failed: [{ id, error }] } */
async function collect(items, dest, uniqueName, onProgress, signal) {
  const list = (items || []).filter((x) => x && x.path);
  const totalBytes = list.reduce((n, x) => n + (x.size || 0), 0);
  const taken = new Set();
  try { for (const n of fs.readdirSync(dest)) taken.add(n.toLowerCase()); } catch { /* yeni klasör */ }
  const copied = [];
  const failed = [];
  let bytes = 0;
  const tick = (name) => { if (typeof onProgress === 'function') onProgress({ done: copied.length + failed.length, total: list.length, bytes, totalBytes, name }); };
  fs.mkdirSync(dest, { recursive: true });
  for (const it of list) {
    if (signal && signal.cancelled) return { ok: false, cancelled: true, copied, failed };
    const name = uniqueName(path.basename(it.path), taken);
    const to = path.join(dest, name);
    tick(name);
    /* pipeline hata ya da iptalde İKİ ucu da kapatır. Eskiden pipe() okuma
       hatasında yazma akışını açık bırakıyordu: Windows'ta açık tutamaç yarım
       kopyanın silinmesini engelliyordu (CI windows/node 20'de görüldü). */
    const rs = fs.createReadStream(it.path);
    const ws = fs.createWriteStream(to, { flags: 'wx' });
    rs.on('data', (chunk) => {
      bytes += chunk.length;
      if (signal && signal.cancelled) rs.destroy(new Error('cancelled'));
    });
    try {
      await pipeline(rs, ws);
      copied.push({ id: it.id, from: it.path, to });
    } catch (e) {
      await closed(ws);
      try { fs.rmSync(to, { force: true }); } catch { /* yok */ }
      if (signal && signal.cancelled) return { ok: false, cancelled: true, copied, failed };
      failed.push({ id: it.id, error: String((e && e.message) || e) });
    }
    tick(name);
  }
  return { ok: failed.length === 0, cancelled: false, copied, failed };
}

module.exports = { report, scan, collect, MEDIA_EXT };
