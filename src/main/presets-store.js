/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Studio preset deposu (ana süreç).

   Presetler userData/presets/ altında her biri kendi dosyasında tutulur —
   ayar dosyasında DEĞİL. Sebep: settings.json her yapılandırma gönderiminde
   (yani her kaydırıcı hareketinde) baştan yazılıyor; shader kaynağını oraya
   koymak dosyayı gereksiz büyütür ve her sürüklemede kilobaytlarca metni
   yeniden diske yazardı.

   Dosya adı preset kimliğinden türetilir ve dizin dışına çıkamaz.

   ÖNBELLEK (#574). Önceden her `list()` klasördeki bütün dosyaları okuyup
   ayrıştırıyordu ve her kayıt `list()` çağırıyordu. Ölçüldü (10.347 MilkDrop
   preseti, 116 MB): `list()` 3,8 sn, tek bir kaydın turu ana süreci ~2,4 sn
   kilitliyordu. Şimdi dosyalar bir kez okunuyor — açılışta arka planda
   (`warm`) — ve kayıt ile silme önbelleği yerinde güncelliyor. `list()` her
   çağrıda klasörün yalnız ADLARINA bakıyor (10 bin adda milisaniyeler): elle
   eklenen ya da silinen dosya yine görünüyor. İçeriği değişen dosya, izleyen
   `syncDisk` çağrısında (dosya izleyicisi ya da MCP turu) yeniden okunuyor;
   açık pencereler yeniden başlatılmadan listeyi alır.

   METİN ÖNBELLEKTE DURMUYOR (#905). Pencerelere giden liste metinsizdi (#906) ama ana süreç
   10 bin presetin metnini hep tutuyordu. Şimdi `list()` metinsiz kayıt dönüyor (`lazy`,
   preset-lean.js); `get()` metni dosyasından okuyor ve son kullanılan birkaçını tutuyor.
   Bütün metinleri gerçekten isteyen seyrek işler (dışa aktarım, içe aktarımda tekrar denetimi,
   küçük resim temizliği, envanter) `listFull` ya da `eachFull` kullanıyor. */

const fs = require('fs');
const path = require('path');
const { writeFileSafe } = require('./safe-write.js');
const { app } = require('electron');
const { leanPreset } = require('../shared/preset-lean.js');

const MAX_PRESET_BYTES = 512 * 1024; // tek preset üst sınırı (shader metni)
const WRITE_BATCH = 50; // toplu kayıtta aynı anda yazılan dosya
const READ_BATCH = 64; // arka planda aynı anda okunan dosya
const FULL_KEEP = 32; // metniyle tutulan son preset

let root = null; // test kancası: `setDir`
/* Kimlik: zaman + SÜREÇ İÇİ SAYAÇ + rastgele. Önce yalnız zaman ve
   0..65535 arası bir sayıydı; aynı milisaniyede üretilen iki kimlik
   1/65536 olasılıkla aynı çıkıyordu. Binlerce presetlik bir içe
   aktarımda bu kesinliğe yakın: bir preset ötekinin üstüne yazılıyordu
   (CI'da paket içe aktarım testi tam olarak buna düştü). Sayaç aynı
   süreçte tekrarı imkânsız kılıyor, rastgele parça süreçler arasında. */
let idSeq = 0;

function dir() {
  const d = root || path.join(app.getPath('userData'), 'presets');
  try { fs.mkdirSync(d, { recursive: true }); } catch { /* zaten var */ }
  return d;
}

// Kimlikten güvenli dosya adı: yalnızca harf/rakam/alt çizgi/tire.
// Dışarıdan gelen bir kimliğin ".." ile dizin dışına çıkmasını engeller.
function safeName(id) {
  const s = String(id || '').replace(/[^A-Za-z0-9_-]/g, '');
  return s ? s.slice(0, 80) : null;
}

function fileFor(id) {
  const n = safeName(id);
  return n ? path.join(dir(), n + '.json') : null;
}

/* Sıra: son değişen önce, eşitlikte kimlik. Sayfalardaki liste
   (shared/presets.js `compare`) aynı kuralla sıralanıyor; değişiklik yayını
   uygulanınca iki taraf aynı sırada kalıyor. */
function compare(a, b) {
  const d = (Number(b && b.updatedAt) || 0) - (Number(a && a.updatedAt) || 0);
  if (d) return d;
  const x = String(a && a.id);
  const y = String(b && b.id);
  return x < y ? -1 : x > y ? 1 : 0;
}

let byFile = null; // dosya adı → metinsiz preset
const fullByFile = new Map(); // dosya adı → metniyle preset, en son kullanılan sonda
let sorted = null; // sıralı liste; değişince null
let warming = null;
/* Arka plan okuması sürerken silinenler: okuma, silmeden ÖNCE aldığı ad
   listesinden bir önbellek kuruyor ve silineni geri getirebilirdi. */
const droppedWhileWarming = new Set();
/* Arka plan okuması sürerken kaydedilenler: remember() önbellek henüz
   yokken dönüyordu, warm() ise okumanın başındaki ad listesini yazıyordu.
   Dosya diskte kalıyor, açık pencereler yeniden başlatılana kadar
   görmüyordu. */
const savedWhileWarming = new Map();
/* Dosya damgası: mtime + boyut. Kendi kayıtlarımız yazınca damgayı işler;
   dışarıdan değişen dosya ancak o zaman yeniden okunur. Bütün klasörü her
   turda stat'lamak 10 bin presette ana süreci tutuyordu. */
const stamps = new Map();
/* `list()` yeni ya da silinen adı önbelleğe alır ama bunu kimse yayınlamazsa
   diğer pencereler eski listede kalır. Değişiklik burada birikir; `syncDisk`
   onu alıp temizler. */
let queuedUpsert = [];
let queuedRemove = [];
let watchTimer = null;
let watcher = null;
const watchHints = new Set();

function names() {
  try { return fs.readdirSync(dir()).filter((f) => f.endsWith('.json')); } catch { return []; }
}

function parse(raw) {
  try {
    /* BOM'lu dosya (PowerShell, Notepad): JSON.parse ilk karakterde düşüyor,
       preset diskte durduğu hâlde "yok" sayılıyordu. */
    const p = JSON.parse(String(raw).replace(/^\uFEFF/, ''));
    return p && typeof p === 'object' && p.id ? p : null;
  } catch { return null; } // bozuk dosya atlanıyor
}

function readOne(name) {
  try { return parse(fs.readFileSync(path.join(dir(), name), 'utf-8')); } catch { return null; }
}

function ensure() {
  if (byFile) return;
  const map = new Map();
  for (const n of names()) {
    const p = readOne(n);
    if (p) map.set(n, leanPreset(p));
  }
  byFile = map;
  sorted = null;
}

/* Açılışta arka planda okuma: ilk `presets:list` isteği binlerce dosyayı
   eşzamanlı okuyup ana süreci tutmasın. Bu arada eşzamanlı bir `ensure()`
   (ör. açılışta bir kayıt) yüklemeyi bitirdiyse onunki kalıyor. */
function warm() {
  if (byFile) return Promise.resolve();
  if (warming) return warming;
  warming = (async () => {
    const map = new Map();
    const ns = names();
    const d = dir();
    for (let i = 0; i < ns.length; i += READ_BATCH) {
      await Promise.all(ns.slice(i, i + READ_BATCH).map(async (n) => {
        try {
          const p = parse(await fs.promises.readFile(path.join(d, n), 'utf-8'));
          if (p) map.set(n, leanPreset(p));
        } catch { /* okunamayan dosya atlanıyor */ }
      }));
    }
    for (const pair of savedWhileWarming) map.set(pair[0], pair[1]);
    savedWhileWarming.clear();
    for (const n of droppedWhileWarming) map.delete(n);
    droppedWhileWarming.clear();
    if (!byFile) { byFile = map; sorted = null; }
    else {
      for (const pair of map) if (!byFile.has(pair[0])) byFile.set(pair[0], pair[1]);
      sorted = null;
    }
  })();
  return warming;
}

// Klasörle eşitle: yeni adlar okunuyor, kaybolanlar düşüyor.
// Bulunan fark yayın kuyruğuna da yazılır (`syncDisk`).
function rescan() {
  const now = names();
  const seen = new Set(now);
  let changed = false;
  for (const n of now) {
    if (byFile.has(n)) continue;
    const p = readOne(n);
    if (p) {
      byFile.set(n, leanPreset(p));
      noteStamp(path.join(dir(), n));
      queueUpsert(p);
      changed = true;
    }
  }
  for (const n of Array.from(byFile.keys())) {
    if (!seen.has(n)) {
      const old = byFile.get(n);
      byFile.delete(n);
      fullByFile.delete(n);
      stamps.delete(n);
      if (old && old.id) queueRemove(old.id);
      changed = true;
    }
  }
  if (changed) sorted = null;
}

/* İzleyicinin verdiği adlar: içerik değişmişse yeniden oku. Adı olmayan
   bir olay bütün klasörü stat'lamaz; yeni ve silinen adları `rescan` görür. */
function refreshHints(hints) {
  const folder = dir();
  for (const hint of hints || []) {
    const n = path.basename(String(hint || ''));
    if (!n || !n.endsWith('.json')) continue;
    const file = path.join(folder, n);
    let stamp = '';
    try {
      const st = fs.statSync(file);
      stamp = st.mtimeMs + ':' + st.size;
    } catch {
      continue;
    }
    if (!byFile.has(n)) continue;
    if (stamps.get(n) === stamp) continue;
    const p = readOne(n);
    stamps.set(n, stamp);
    if (!p) continue;
    byFile.set(n, leanPreset(p));
    fullByFile.delete(n);
    sorted = null;
    queueUpsert(p);
  }
}

function takeQueued() {
  const upsert = [];
  const seen = new Set();
  for (let i = queuedUpsert.length - 1; i >= 0; i--) {
    const p = queuedUpsert[i];
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    upsert.push(p);
  }
  upsert.reverse();
  const remove = [];
  const dropped = new Set();
  for (const id of queuedRemove) {
    if (seen.has(id) || dropped.has(id)) continue;
    dropped.add(id);
    remove.push(id);
  }
  queuedUpsert = [];
  queuedRemove = [];
  return { upsert, remove };
}

/* Açık pencerelere gidecek fark. `hints` izleyicinin gördüğü dosya adları. */
function syncDisk(hints) {
  ensure();
  rescan();
  if (hints && hints.length) refreshHints(hints);
  return takeQueued();
}

function watch(onChange) {
  if (watcher || typeof onChange !== 'function') return;
  let folder;
  try { folder = dir(); } catch { return; }
  try {
    watcher = fs.watch(folder, { persistent: false }, (event, filename) => {
      if (filename) watchHints.add(String(filename));
      if (watchTimer) clearTimeout(watchTimer);
      watchTimer = setTimeout(() => {
        watchTimer = null;
        const hints = Array.from(watchHints);
        watchHints.clear();
        try {
          const delta = syncDisk(hints);
          if (delta.upsert.length || delta.remove.length) onChange(delta);
        } catch { /* klasör kaybolduysa bir sonraki tur dener */ }
      }, 80);
    });
  } catch { watcher = null; }
}

function closeWatch() {
  if (watchTimer) clearTimeout(watchTimer);
  watchTimer = null;
  watchHints.clear();
  if (watcher) {
    try { watcher.close(); } catch { /* zaten kapalı */ }
    watcher = null;
  }
}

function list() {
  ensure();
  rescan();
  if (!sorted) sorted = Array.from(byFile.values()).sort(compare);
  return sorted.slice();
}

function keepFull(name, p) {
  fullByFile.delete(name);
  fullByFile.set(name, p);
  if (fullByFile.size > FULL_KEEP) fullByFile.delete(fullByFile.keys().next().value);
}

/* Tek preset, metniyle. Önbellekte yoksa dosyasına bakılıyor: arka plan okuması
   sürerken kaydedilen preset okumanın ad listesinde yok, `list()` onu
   klasör eşitlemesiyle buluyor, `get()` de dosyadan. */
function get(id) {
  const n = safeName(id);
  if (!n) return null;
  ensure();
  const name = n + '.json';
  const lean = byFile.get(name);
  if (lean && !lean.lazy) return lean;
  const held = fullByFile.get(name);
  if (held) { keepFull(name, held); return held; }
  if (!lean && !fs.existsSync(path.join(dir(), name))) return null;
  const p = readOne(name);
  if (!p) return null;
  if (!lean) { byFile.set(name, leanPreset(p)); sorted = null; }
  keepFull(name, p);
  return p;
}

/* Preset var mı. Metne bakan yok; listede olan için dosya okunmuyor. */
function has(id) {
  const n = safeName(id);
  if (!n) return false;
  ensure();
  return byFile.has(n + '.json') || !!get(id);
}

/* `get`in ana süreci beklemeyen eşi: kullanıcı işine bağlı, seri okumalar için (preset değişimi,
   küçük resim listesi). Tek dosya kısa ama panel 200 kimliği birden isteyebiliyor. */
async function getAsync(id) {
  const n = safeName(id);
  if (!n) return null;
  await warm();
  ensure();
  const name = n + '.json';
  const lean = byFile.get(name);
  if (lean && !lean.lazy) return lean;
  const held = fullByFile.get(name);
  if (held) { keepFull(name, held); return held; }
  let p = null;
  try { p = parse(await fs.promises.readFile(path.join(dir(), name), 'utf-8')); } catch { return null; }
  if (!p) return null;
  if (!byFile.has(name)) { byFile.set(name, leanPreset(p)); sorted = null; }
  keepFull(name, p);
  return p;
}

/* Bütün presetler metinleriyle, listeyle aynı sırada ve parça parça: kütüphane boyunca
   metin bellekte birikmiyor. `fn` her preset için çağrılıyor; preset okunamadıysa atlanıyor. */
async function eachFull(fn) {
  const all = list();
  const d = dir();
  for (let i = 0; i < all.length; i += READ_BATCH) {
    const part = all.slice(i, i + READ_BATCH);
    const read = await Promise.all(part.map(async (lean) => {
      if (!lean.lazy) return lean;
      const held = fullByFile.get(safeName(lean.id) + '.json');
      if (held) return held;
      try { return parse(await fs.promises.readFile(path.join(d, safeName(lean.id) + '.json'), 'utf-8')); } catch { return null; }
    }));
    for (const p of read) if (p) await fn(p);
  }
}

/* Listenin metinli kopyası. Bellekte 116 MB demek: yalnız o iş sürerken gerekirse. */
async function listFull() {
  const out = [];
  await eachFull((p) => { out.push(p); });
  return out;
}

/* Kaydın hazırlığı: doğrulama, kimlik ve zaman damgası. `stamp` verilirse
   o (toplu kayıtta paketin kendi sırası korunsun diye), yoksa şimdi. */
function prepare(preset, stamp) {
  if (!preset || typeof preset !== 'object') return { ok: false, error: 'INVALID' };
  const p = Object.assign({}, preset);
  p.builtin = false;
  if (!p.id) {
    idSeq = (idSeq + 1) % 0x7fffffff;
    p.id = 'usr_' + Date.now().toString(36) + '_' + idSeq.toString(36) + Math.floor(Math.random() * 65536).toString(36);
  }
  p.updatedAt = typeof stamp === 'number' ? stamp : Date.now();
  if (!p.createdAt) p.createdAt = p.updatedAt;
  const file = fileFor(p.id);
  if (!file) return { ok: false, error: 'BAD_ID' };
  const json = JSON.stringify(p, null, 2);
  if (Buffer.byteLength(json, 'utf-8') > MAX_PRESET_BYTES) {
    return { ok: false, error: 'TOO_LARGE' };
  }
  return { ok: true, p, file, json };
}

function noteStamp(file) {
  try {
    const st = fs.statSync(file);
    stamps.set(path.basename(file), st.mtimeMs + ':' + st.size);
  } catch { /* dosya yok: sonraki tur silme olarak görür */ }
}

function remember(file, p) {
  const name = path.basename(file);
  noteStamp(file);
  fullByFile.delete(name);
  const lean = leanPreset(p);
  if (!byFile) { savedWhileWarming.set(name, lean); return; }
  byFile.set(name, lean);
  sorted = null;
}

function queueUpsert(p) {
  if (p && p.id) queuedUpsert.push(p);
}
function queueRemove(id) {
  if (id) queuedRemove.push(String(id));
}

function save(preset) {
  const r = prepare(preset);
  if (!r.ok) return r;
  try {
    writeFileSafe(r.file, r.json, { flush: true });
    remember(r.file, r.p);
    return { ok: true, preset: r.p };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function remove(id) {
  const file = fileFor(id);
  if (!file) return { ok: false, error: 'BAD_ID' };
  try {
    fs.unlinkSync(file);
    const base = path.basename(file);
    fullByFile.delete(base);
    if (byFile) { byFile.delete(base); sorted = null; }
    else if (warming) { droppedWhileWarming.add(base); savedWhileWarming.delete(base); }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// Birden çok preseti tek seferde ekler (eşzamanlı; küçük listeler için)
function saveMany(presets) {
  const saved = [];
  for (const p of presets || []) {
    const r = save(p);
    if (r.ok) saved.push(r.preset);
  }
  return saved;
}

/* BÜYÜK İÇE AKTARIM (#574). Dosyalar parça parça ve aralarda beklenerek
   yazılıyor; ana süreç o arada başka işlere (ses, ışık, IPC) dönebiliyor.
   Ölçüldü: 10.347 preset eşzamanlı yazımla ana süreci 7,3 sn tutuyordu.
   Sıra paketin kendi sırası: ilk preset en yeni damgayı alıyor ve listede
   önce geliyor. `onProgress(bitti, toplam)` her parçadan sonra. */
async function saveManyAsync(presets, onProgress) {
  const all = Array.isArray(presets) ? presets : [];
  const saved = [];
  const base = Date.now();
  for (let i = 0; i < all.length; i += WRITE_BATCH) {
    const part = all.slice(i, i + WRITE_BATCH);
    const rs = await Promise.all(part.map(async (preset, k) => {
      const r = prepare(preset, base - (i + k));
      if (!r.ok) return null;
      try {
        await fs.promises.writeFile(r.file, r.json, 'utf-8');
        remember(r.file, r.p);
        return r.p;
      } catch { return null; }
    }));
    for (const p of rs) if (p) saved.push(p);
    if (typeof onProgress === 'function') onProgress(Math.min(all.length, i + WRITE_BATCH), all.length);
    await new Promise((res) => setImmediate(res));
  }
  return saved;
}

// Test kancası: depoyu başka bir klasöre yönelt ve önbelleği boşalt
function setDir(d) {
  closeWatch();
  root = d || null;
  byFile = null;
  fullByFile.clear();
  sorted = null;
  warming = null;
  droppedWhileWarming.clear();
  savedWhileWarming.clear();
  stamps.clear();
  queuedUpsert = [];
  queuedRemove = [];
}

module.exports = {
  list, listFull, eachFull, get, getAsync, has, save, saveMany, saveManyAsync, remove, dir, warm, compare, setDir,
  syncDisk, watch,
};
