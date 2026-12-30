/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Yayın sunucusu — OBS tarayıcı kaynağı + mobil uzaktan kumanda.

   Neden bu yol: OBS'in "Tarayıcı Kaynağı"na verilen sayfa, görselleştiricinin
   AYNI motorunu (visualizer.js ve modes/*) çalıştırır; tek fark ses karelerinin
   Electron IPC yerine WebSocket ile gelmesidir. Böylece pencere yakalamaya,
   ekran kaydına veya native bir OBS eklentisine gerek kalmaz ve OBS'te gerçek
   saydam üst katman elde edilir.

   WebSocket burada elle yazıldı: bağımlılık eklemeden RFC 6455'in ihtiyaç
   duyulan bölümü (maskeleme, parçalı kare birleştirme, ping/pong, kapatma)
   uygulanıyor. İstemciler yalnızca bizim sayfalarımız ve OBS'in Chromium'u.

   Güvenlik:
   - Varsayılan olarak yalnızca 127.0.0.1 dinlenir; "LAN" açıkça açılmalıdır.
   - Jeton (URL ?token= veya başlık) ayrı bir ayardır; LAN açılırken panel jetonsuz
     kullanımın riskini söyler ve onay ister.
   - Statik dosyalar yalnızca uygulamanın src/ dizininden ve beyaz listedeki
     uzantılarla servis edilir; yol normalize edilip dizin dışına çıkış engellenir.
*/

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const net = require('net');
const os = require('os');
const mediaUrl = require('../shared/media-url');
const { leanPreset } = require('../shared/preset-lean');
const StreamView = require('../shared/stream-view.js');
const { isConfiguredMedia, parseRange } = require('./media-file');

const ROOT = path.join(__dirname, '..'); // src/
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_MESSAGE = 256 * 1024; // istemciden gelen tek mesaj üst sınırı

const PROTOCOL = 1; // docs/REMOTE-PROTOCOL.md "Stability"

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.mov': 'video/quicktime',
};

let server = null;
let httpSockets = new Set();
let lastNowPlaying = null;
let state = {
  running: false,
  port: 0,
  host: '127.0.0.1',
  token: '',
  remoteToken: '',
  requireToken: false, // varsayılan: yerel kullanımda token zorunlu değil
  error: null,
};
let clients = new Set();
/* Yedeklilik (#540): birincil makinede yedeğin bağlanacağı eşleşme parolası.
   Boşsa `kind=peer` bağlantısı hiç kabul edilmez. */
let peerSecret = '';
// Yedeğin gönderebileceği iletiler (#540, #541, #812)
const PEER_MESSAGES = ['peer-state', 'peer-inventory', 'peer-resync', 'pkg-request', 'pkg-get', 'peer-beat', 'peer-info', 'ctl', 'ctl-result', 'mon', 'mon-frame', 'handback'];
/* Yalnız yedek için açık sunucu (yayın çıkışı kapalı, makine birincil):
   yayın sayfaları, kumanda ve jetonlar YOK; yalnız `kind=peer` ve /health.
   Kullanıcının açmadığı yayın sayfaları ağa açılmasın. */
let peerOnly = false;
/* Telefon bağlantısı (#1054, docs/PHONE-LINK.md): açıkken sunucu ağı dinler ama "LAN" kapalıysa
   ağdan gelen istekte yalnız /health, `/link` (kind=phone) ve yedek açıktır. Yayın sayfaları,
   kumanda ve dosya yolları yerel kalır. Telefonun yetkisi el sıkışmadan gelir, jetondan değil. */
let linkOpen = false;
let lanOpen = false;
// main.js ayarın kopyasını kirletmemek için bayrağı ayrıca verir (setPhoneLink)
let linkWanted = false;
function setPhoneLink(on) { linkWanted = !!on; }
function isLoopback(addr) {
  const a = String(addr || '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1' || a.startsWith('127.');
}
// Ağdan gelen ve LAN açık değilken: yalnız telefon bağlantısı ve yedek
const lanBlocked = (sock) => !lanOpen && !isLoopback(sock && sock.remoteAddress);
let hooks = {
  getConfig: () => null,
  getPresets: () => [],
  getLocale: () => 'en',
  /* Sayfayı hangi sürüm servis etti? Tanı kartı (#565) gösteriyor: OBS eski
     bir sayfayı önbellekten çiziyorsa ya da yanlış kopyaya bağlıysa ilk
     bakılacak yer. */
  getVersion: () => '',
  onCommand: () => {},
  onClientsChanged: () => {},
};
let lastFrameSent = 0;
let overlayFps = 60;

// ----------------------------------------------------------------------------
// WebSocket kare kodlama/çözme
// ----------------------------------------------------------------------------
function encodeFrame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[1] = 127;
    header.writeUInt32BE(Math.floor(len / 4294967296), 2);
    header.writeUInt32BE(len >>> 0, 6);
  }
  header[0] = 0x80 | opcode; // FIN + opcode
  return Buffer.concat([header, payload]);
}

/* Gelen baytları çözer. Tamamlanan mesajları onMessage'a verir.
   Dönüş: kalan (henüz tamamlanmamış) tampon. */
function decodeFrames(client, onMessage, onClose) {
  let buf = client.buf;
  for (;;) {
    if (buf.length < 2) break;
    const fin = (buf[0] & 0x80) !== 0;
    const opcode = buf[0] & 0x0f;
    const masked = (buf[1] & 0x80) !== 0;
    let len = buf[1] & 0x7f;
    let offset = 2;
    if (len === 126) {
      if (buf.length < 4) break;
      len = buf.readUInt16BE(2);
      offset = 4;
    } else if (len === 127) {
      if (buf.length < 10) break;
      const hi = buf.readUInt32BE(2);
      const lo = buf.readUInt32BE(6);
      len = hi * 4294967296 + lo;
      offset = 10;
    }
    if (len > (client.maxMessage || MAX_MESSAGE)) { onClose(1009, 'message too big'); return Buffer.alloc(0); }
    /* Oturumu kurulmamış telefon (ağdan, kimliksiz): yalnız küçük, tek parça metin ve denetim
       kareleri. İkili kare ve parçalı ileti el sıkışmadan sonra. */
    if (client.preAuth && opcode < 0x8 && (len > 4096 || opcode !== 0x1 || !fin)) { onClose(1008, 'pre-auth'); return Buffer.alloc(0); }
    const maskLen = masked ? 4 : 0;
    if (buf.length < offset + maskLen + len) break;

    let payload = buf.slice(offset + maskLen, offset + maskLen + len);
    if (masked) {
      const mask = buf.slice(offset, offset + 4);
      payload = Buffer.from(payload);
      for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    }
    buf = buf.slice(offset + maskLen + len);

    if (opcode === 0x8) { onClose(1000, 'client close'); return Buffer.alloc(0); }
    if (opcode === 0x9) { // ping -> pong
      try { client.socket.write(encodeFrame(0xa, payload)); } catch { /* kapanmış */ }
      continue;
    }
    if (opcode === 0xa) continue; // pong

    if (opcode === 0x0) {
      // devam karesi
      client.fragments.push(payload);
      client.fragBytes = (client.fragBytes || 0) + payload.length;
      if (client.fragBytes > (client.maxMessage || MAX_MESSAGE)) { client.fragments = []; client.fragBytes = 0; onClose(1009, 'message too big'); return Buffer.alloc(0); }
      if (fin) {
        client.fragBytes = 0;
        onMessage(Buffer.concat(client.fragments), client.fragmentOpcode);
        client.fragments = [];
      }
    } else {
      if (fin) {
        onMessage(payload, opcode);
      } else {
        client.fragmentOpcode = opcode;
        client.fragments = [payload];
      }
    }
  }
  return buf;
}

// ----------------------------------------------------------------------------
// İstemci yönetimi
// ----------------------------------------------------------------------------
function sendTo(client, opcode, payload) {
  if (client.socket.destroyed) return;
  // Geri baskı: yazma tamponu dolduysa ses karesi atlanır (kontrol mesajları
  // yine de sıraya girer). Aksi halde yavaş bir istemci belleği şişirir.
  // Telefonun şifreli kareleri atlanmaz: komut ve yanıt taşırlar
  if (opcode === 0x2 && client.backpressure && client.kind !== 'phone') return;
  try {
    const ok = client.socket.write(encodeFrame(opcode, payload));
    if (!ok) {
      client.backpressure = true;
      client.socket.once('drain', () => { client.backpressure = false; });
    }
  } catch { dropClient(client); }
}

function sendJson(client, obj) {
  sendTo(client, 0x1, Buffer.from(JSON.stringify(obj), 'utf-8'));
}

function dropClient(client) {
  if (!clients.has(client)) return;
  clients.delete(client);
  try { client.socket.destroy(); } catch { /* zaten kapalı */ }
  if (client.kind === 'phone' && typeof hooks.onLinkClose === 'function') hooks.onLinkClose(client);
  hooks.onClientsChanged(clientInfo());
}

function clientInfo() {
  return Array.from(clients).map((c) => ({ kind: c.kind, since: c.since, address: c.address }));
}

/* Yedek makine (`peer`) yayın katmanı değil: ona ses karesi, yapılandırma ya
   da preset listesi gitmez; yalnız kendi iletileri (sendPeers). İzleyici
   sayısına da girmez. */
/* Canlılık iletisi (#815): yayın sayfası ve kumanda yarım saniyede bir
   alır; sayfa 1,5 sn ileti görmezse bağlantıyı ölü sayar ve yedek adrese
   geçer (kablo çekilince soket kapanmaz). Yedek makine almaz. */
let tickTimer = null;
function startTick() {
  if (tickTimer) return;
  tickTimer = setInterval(() => {
    const now = Date.now();
    for (const c of clients) if (c.kind !== 'peer' && c.kind !== 'phone') sendJson(c, { type: 'tick', serverNow: now });
  }, 500);
  if (tickTimer.unref) tickTimer.unref();
}
function stopTick() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }

function sendPeers(obj) {
  // Reddedilen yedeğe yalnız atış: kesilirse kendiliğinden yetki alıyor (#905)
  for (const c of clients) if (c.kind === 'peer' && c.peerAuthed && (!c.peerRefused || obj.type === 'beat')) sendJson(c, obj);
}
function peerCount() {
  let n = 0;
  for (const c of clients) if (c.kind === 'peer' && c.peerAuthed) n++;
  return n;
}
// Eski (açık parolalı) eşleşmeyle bağlı yedek sayısı: gösteri öncesi denetim uyarır
function legacyPeerCount() {
  let n = 0;
  for (const c of clients) if (c.kind === 'peer' && c.peerAuthed && c.peerLegacy) n++;
  return n;
}
function setPeerSecret(secret) {
  peerSecret = typeof secret === 'string' ? secret : '';
  // Parola değiştiyse ya da kalktıysa bağlı yedekler düşürülür
  for (const c of Array.from(clients)) {
    if (c.kind !== 'peer') continue;
    const same = c.peerLegacy ? safeCompare(c.peerToken, peerSecret) : !!peerSecret && c.peerSecretAt === peerSecret;
    if (!same) dropClient(c);
  }
}

/* Kendi sahnesine sabitlenmiş yayın sayfaları (#430): sahne ancak değiştiyse gider. */
function viewSceneMessage(client) {
  const cfg = hooks.getConfig() || {};
  const sc = StreamView.findScene(cfg.scenes, client.viewScene);
  return { type: 'view-scene', scene: sc && sc.data ? { id: sc.id, name: sc.name, data: publicConfig(sc.data) } : null };
}
function syncViews() {
  const sent = new Map();
  for (const c of clients) {
    if (c.kind !== 'overlay' || !c.viewScene) continue;
    if (!sent.has(c.viewScene)) { const m = viewSceneMessage(c); sent.set(c.viewScene, [m, JSON.stringify(m)]); }
    const [msg, key] = sent.get(c.viewScene);
    if (key === c.viewKey) continue;
    c.viewKey = key;
    sendJson(c, msg);
  }
}

function broadcast(obj, kind) {
  if (obj && kind !== 'remote' && (obj.type === 'config' || (obj.type === 'config-patch' && obj.patch && obj.patch.scenes))) syncViews();
  /* serverNow: tarayıcı kendi saatiyle sözü kaydırmasın. Ofset varışta kurulur. */
  if (obj && typeof obj === 'object') obj = Object.assign({ serverNow: Date.now() }, obj);
  if (obj && obj.type === 'config') obj = Object.assign({}, obj, { config: publicConfig(obj.config) });
  else if (obj && obj.type === 'config-patch') obj = Object.assign({}, obj, { patch: publicConfig(obj.patch) });
  else if (obj && obj.type === 'presets') obj = Object.assign({}, obj, { presets: publicPresets(obj.presets) });
  else if (obj && obj.type === 'presets-delta') {
    const d = obj.delta || {};
    obj = Object.assign({}, obj, { delta: { upsert: publicPresets(d.upsert), remove: Array.isArray(d.remove) ? d.remove : [] } });
  }
  for (const c of clients) {
    // Yedek ve telefon yayın istemcisi değil: telefonun iletileri şifreli, kendi yolundan gider
    if (c.kind === 'peer' || c.kind === 'phone') continue;
    if (kind && c.kind !== kind) continue;
    sendJson(c, obj);
  }
}

/* Web istemcilerine giden yapılandırma (#586). MilkDrop doku klasörünün
   YERİNE yolun kısa bir özeti gidiyor: tarayıcının diskteki klasörü
   bilmesine gerek yok — dokuyu ADIYLA bu sunucudan istiyor ve sunucu adı
   kendi klasörüne göre çözüyor. Özet iki şeye yetiyor: klasör seçili mi,
   ve klasör değişti mi (değişince sayfa listeyi yeniden istiyor).
   Kumanda sayfası yapılandırmayı geri yazmıyor (yalnız izinli yollar ve
   sahne kimliği), yani özet gerçek ayara hiç karışmıyor. */
/* WEB İSTEMCİLERİNE GİDEN PRESET LİSTESİ (#574). MilkDrop presetleri
   KAYNAKSIZ gidiyor (`lazy`): 10.347 presetlik bir kütüphane 116 MB ediyordu
   ve her bağlantıda ve her değişimde her istemciye — telefondaki kumandaya
   da — gidiyordu. Kaynak, preset gerçekten çizilecekken kimliğiyle
   isteniyor (`/milkdrop/preset`, jetonun arkasında). */
const publicPreset = leanPreset;

function publicPresets(list) {
  return (Array.isArray(list) ? list : []).map(publicPreset);
}

function publicConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return cfg;
  let out = cfg;
  /* Jetonlar istemciye gitmez: overlay bağlantısını bilen biri kumanda
     jetonunu yapılandırmadan okuyamamalı. Sayfalar jetonu adresten alıyor
     (web-shim.js), yapılandırmadan değil. MCP'de aynı iki alan gizli
     (mcp.js SECRET_PATHS). */
  const st = cfg.stream;
  if (st && typeof st === 'object' && ('token' in st || 'remoteToken' in st || 'fallbackUrls' in st || 'remotePeers' in st)) {
    // Yedek adresler öbür makinenin jetonunu taşır (#815): o da gitmez
    out = Object.assign({}, out, { stream: Object.assign({}, st, { token: '', remoteToken: '', fallbackUrls: '', remotePeers: '' }) });
  }
  // Söz sağlayıcı adresi (#937) anahtar taşıyabilir; web sayfası onu kullanmıyor
  const ll = cfg.lyricsLookup;
  if (ll && typeof ll === 'object' && Array.isArray(ll.providers) && ll.providers.length) {
    out = Object.assign({}, out, { lyricsLookup: Object.assign({}, ll, { providers: [] }) });
  }
  // Yedeklilik eşleşme parolası (#540) web istemcisine gitmez
  const rd = cfg.redundancy;
  if (rd && typeof rd === 'object' && rd.secret) {
    out = Object.assign({}, out, { redundancy: Object.assign({}, rd, { secret: '' }) });
  }
  // MQTT aracı parolası web istemcisine gitmez
  const mq = cfg.mqtt;
  if (mq && typeof mq === 'object' && mq.password) {
    out = Object.assign({}, out, { mqtt: Object.assign({}, mq, { password: '' }) });
  }
  // Ses köprüsünün eşleşme parolası: ağa hiç gitmemeli, iki taraf birbirini onunla doğruluyor
  const br = cfg.bridge;
  if (br && typeof br === 'object' && br.secret) {
    out = Object.assign({}, out, { bridge: Object.assign({}, br, { secret: '' }) });
  }
  const md = cfg.milkdrop;
  if (md && typeof md.textureDir === 'string' && md.textureDir) {
    const tag = 'textures:' + crypto.createHash('sha256').update(md.textureDir).digest('hex').slice(0, 12);
    out = Object.assign({}, out, { milkdrop: Object.assign({}, md, { textureDir: tag }) });
  }
  return out;
}

/* Ses karesi (ikili). Başlık 12 bayt, küçük endian: örnekleme hızı, tayf
   uzunluğu, zaman dizisi uzunluğu. Ardından tayf, mono zaman dizisi ve —
   kare taşıyorsa — sol ile sağ kanal. JSON'a göre ~4 kat küçük ve
   ayrıştırma maliyeti sıfır. */
function encodeAudio(frame) {
  const view = (a) => Buffer.from(a.buffer || a, a.byteOffset || 0, a.length);
  const freq = view(frame.freq);
  const time = view(frame.time);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(frame.sampleRate || 48000, 0);
  head.writeUInt32LE(freq.length, 4);
  head.writeUInt32LE(time.length, 8);
  /* Sol ve sağ kanal (#566) başlık DEĞİŞMEDEN sona ekleniyor, her biri
     mono dizi uzunluğunda. Eski bir sürümün sayfası başlıktaki iki
     uzunluğu okuyup kalanı görmezden geliyor; yeni sayfa kanalları ancak
     ileti o uzunluğu taşıyorsa okuyor. Kanalları olmayan bir kare (eski
     biçim, sentetik kaynak) mono gönderilmeye devam ediyor. */
  const parts = [head, freq, time];
  if (frame.left && frame.right &&
      frame.left.length === time.length && frame.right.length === time.length) {
    parts.push(view(frame.left), view(frame.right));
  }
  return Buffer.concat(parts);
}

function broadcastAudio(frame) {
  if (!clients.size || !frame || !frame.freq) return;
  const now = Date.now();
  const minGap = 1000 / Math.max(1, Math.min(240, overlayFps));
  if (now - lastFrameSent < minGap - 1) return;
  lastFrameSent = now;

  const payload = encodeAudio(frame);
  for (const c of clients) {
    if (c.kind === 'overlay') sendTo(c, 0x2, payload);
  }
}

function broadcastNowPlaying(st) {
  lastNowPlaying = st;
  broadcast({ type: 'now-playing', state: st });
}

/* Kamera karesi uygulamadan yayın katmanına gider. OBS bu kamerayı
   kendi tarayıcısından açmaz. Aynı anda birden fazla pencere akışı
   tutuyorsa kareyi bir tanesi yollar. */
const camClaims = new Map();
const lastCamSent = new Map();

function claimCam(owner, key) {
  /* Kareyi bekleyen bir yayın katmanı yoksa kimse kodlamasın. Pencere
     her 80 ms'de bir JPEG üretip yolluyor, burada atılıyordu (#695). */
  let overlay = false;
  for (const c of clients) if (c.kind === 'overlay') { overlay = true; break; }
  if (!overlay) return false;
  const k = String(key == null ? '' : key).slice(0, 300);
  const now = Date.now();
  const cur = camClaims.get(k);
  if (!cur || cur.owner === owner || now - cur.at > 1000) {
    camClaims.set(k, { owner, at: now });
    return true;
  }
  return false;
}

function touchCam(owner, key) {
  const k = String(key == null ? '' : key).slice(0, 300);
  const cur = camClaims.get(k);
  if (!cur || cur.owner !== owner) return false;
  cur.at = Date.now();
  return true;
}

function releaseCam(owner, key) {
  const k = String(key == null ? '' : key).slice(0, 300);
  const cur = camClaims.get(k);
  if (cur && cur.owner === owner) camClaims.delete(k);
}

function broadcastCam(key, jpeg) {
  if (!Buffer.isBuffer(jpeg) || !jpeg.length || jpeg.length > 700000) return false;
  const k = String(key == null ? '' : key).slice(0, 300);
  const now = Date.now();
  if (now - (lastCamSent.get(k) || 0) < 50) return false;
  let overlay = false;
  for (const c of clients) if (c.kind === 'overlay') overlay = true;
  if (!overlay) return false;
  lastCamSent.set(k, now);
  broadcast({ type: 'cam-frame', key: k, data: jpeg.toString('base64') }, 'overlay');
  return true;
}

function broadcastCamStatus(key, error, ready) {
  const k = String(key == null ? '' : key).slice(0, 300);
  broadcast({
    type: 'cam-status',
    key: k,
    error: String(error || '').slice(0, 400),
    ready: !!ready,
  }, 'overlay');
}

// ----------------------------------------------------------------------------
// Köken denetimi
//
// Tarayıcı WebSocket bağlantısı CORS'a tabi değil. Token Koruması kapalıyken
// (varsayılan) kullanıcının açtığı herhangi bir site bu sunucuya bağlanıp
// kumanda komutu gönderebiliyor, ayarı ve söz kitaplığını okuyabiliyordu
// (#695). Kendi sayfalarımız her zaman aynı kökenden bağlanır; Origin
// başlığı olmayan istemciler (OBS eklentileri, araçlar) etkilenmez.
//
// Origin==Host tek başına DNS yeniden bağlamayı durdurmaz: saldırganın adı
// bu makineye çözülünce ikisi de onun adı olur. Bu yüzden Host da yalnız
// IP, localhost, makinenin adı, tek parçalı ağ adı ya da .local olabilir.
// Kamuya açık bir adla (tünel, ters vekil) erişim bunun bedeli.
// ----------------------------------------------------------------------------
function hostAllowed(hostHeader) {
  const raw = String(hostHeader || '');
  if (!raw) return true;
  let name;
  try { name = new URL('http://' + raw).hostname.toLowerCase(); } catch { return false; }
  if (name.startsWith('[') && name.endsWith(']')) name = name.slice(1, -1);
  if (net.isIP(name)) return true;
  if (name === 'localhost' || name.endsWith('.localhost')) return true;
  if (name.indexOf('.') < 0) return true;
  if (name.endsWith('.local')) return true;
  const own = String(os.hostname() || '').toLowerCase();
  return !!own && (name === own || name.startsWith(own + '.'));
}

function originAllowed(origin, hostHeader) {
  if (!origin) return true;
  let o;
  try { o = new URL(String(origin)); } catch { return false; }
  if (o.protocol !== 'http:' && o.protocol !== 'https:') return false;
  if (o.host.toLowerCase() === String(hostHeader || '').toLowerCase()) return true;
  /* Yedek adres (#815): birincilden yüklenmiş yayın sayfası birincil
     düşünce bu makineye bağlanır; kökeni birincilinkidir. Yalnız ayarda
     yazılı adreslerin kökeni kabul edilir. */
  return fallbackList().some((f) => f.host === o.host.toLowerCase());
}

/* YAYIN SAYFASININ YEDEK ADRESLERİ (#815). `stream.fallbackUrls`: öbür
   makinenin yayın sayfası adresleri (boşluk, virgül ya da satırla ayrık,
   en çok 4), ör. http://192.168.1.21:8722/overlay?token=... Sayfa kendi
   adresine ulaşamazsa sırayla bunlara geçer, ilk adres yeniden açılınca
   ona döner. Jeton adresin içinde: her makinenin kendi jetonu. */
function parseFallbacks(text) {
  const out = [];
  for (const raw of String(text || '').split(/[\s,]+/)) {
    if (!raw || out.length >= 4) continue;
    let u;
    try { u = new URL(raw); } catch { continue; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue;
    out.push({
      host: u.host.toLowerCase(),
      ws: (u.protocol === 'https:' ? 'wss://' : 'ws://') + u.host + '/ws',
      http: u.protocol + '//' + u.host,
      token: u.searchParams.get('token') || '',
    });
  }
  return out;
}
function fallbackList() {
  const cfg = typeof hooks.getConfig === 'function' ? hooks.getConfig() : null;
  return parseFallbacks(cfg && cfg.stream && cfg.stream.fallbackUrls);
}

// ----------------------------------------------------------------------------
// HTTP
// ----------------------------------------------------------------------------
// Bozuk yüzde kodu (%, %zz) hata atıyordu: yakalanmayan istisna panelde hata kutusu açıyor
function decodePart(s) { try { return decodeURIComponent(s); } catch { return ''; } }

function extractCookieToken(cookieHeader, name) {
  if (!cookieHeader) return '';
  const n = name || 'sv_token';
  const match = String(cookieHeader).match(new RegExp('(?:^|;\\s*)' + n + '=([^;]+)'));
  return match ? decodePart(match[1]) : '';
}

function extractRefererToken(referer) {
  if (!referer) return '';
  try {
    const refUrl = new URL(referer);
    return refUrl.searchParams.get('token') || '';
  } catch {
    return '';
  }
}

function safeCompare(given, expected) {
  if (!given || !expected) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function serveStatic(res, urlPath) {
  // /app/... -> src/... (yalnızca beyaz listedeki uzantılar)
  const rel = decodePart(urlPath.replace(/^\/app\//, ''));
  const ext = path.extname(rel).toLowerCase();
  if (!MIME[ext] || ext === '.mp4' || ext === '.webm' || ext === '.mkv' || ext === '.mov') {
    res.writeHead(403).end('forbidden');
    return;
  }
  const full = path.normalize(path.join(ROOT, rel));
  if (!full.startsWith(ROOT + path.sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, {
      'Content-Type': MIME[ext],
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  });
}

// Video dosyasını istemciye aralık (range) destekli servis eder.
// `v` katmanın kendi dosyasıdır. Yoksa eski yol: klasik cfg.media.file.
function serveMedia(req, res, url) {
  const cfg = hooks.getConfig() || {};
  const requested = url && url.searchParams.get('v');
  let local = '';
  if (requested) {
    local = mediaUrl.fromMediaUrl(requested);
    if (!isConfiguredMedia(cfg, local, mediaUrl)) {
      res.writeHead(403).end('forbidden');
      return;
    }
  } else {
    const file = cfg.media && cfg.media.file;
    local = mediaUrl.fromMediaUrl(file || '');
    if (!local) { res.writeHead(404).end('no media'); return; }
  }
  let stat;
  try { stat = fs.statSync(local); } catch { res.writeHead(404).end('not found'); return; }
  const ext = path.extname(local).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const range = req.headers.range;
  /* Katman videoyu aynı kökenden ister; başka sitelere açılmaz. */
  const common = { 'Content-Type': type, 'Accept-Ranges': 'bytes' };
  // Aralık kuralı uygulamanın kendi protokolüyle ortak (media-file.js parseRange)
  const r = parseRange(range, stat.size);
  if (r && r.status === 416) {
    res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end();
    return;
  }
  if (r) {
    const { start, end } = r;
    res.writeHead(206, Object.assign({}, common, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Content-Length': end - start + 1,
    }));
    // Okuma hatası (dosya silindi, kilitli) yakalanmamış istisna olup panelde uyarı açmasın
    fs.createReadStream(local, { start, end }).on('error', () => res.destroy()).pipe(res);
  } else {
    res.writeHead(200, Object.assign({}, common, { 'Content-Length': stat.size }));
    fs.createReadStream(local).on('error', () => res.destroy()).pipe(res);
  }
}

function handleRequest(req, res) {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { res.writeHead(400).end('bad'); return; }
  const p = url.pathname;
  const hdrs = req.headers || {};

  // Başka bir adla gelen istek DNS yeniden bağlama olabilir (bkz. hostAllowed)
  if (!hostAllowed(hdrs.host)) { res.writeHead(403).end('forbidden host'); return; }

  // 1. Health check her zaman açık
  if (p === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, app: 'CaYaDev SoundVisualizer', clients: clients.size }));
    return;
  }
  if (peerOnly || lanBlocked(req.socket)) { res.writeHead(404).end('not found'); return; }

  // 2. Sayfa giriş noktaları: / (overlay) ve /remote
  // Token zorunluluğu kapalıysa doğrulama atlanır; açıksa URL veya başlıktan token beklenir.
  const urlToken = url.searchParams.get('token') || hdrs['x-sv-token'] || '';

  /* Sayfanın kendi çerezi de jeton sayılır. Kumanda "Ana ekrana ekle" ile
     kurulunca bildirimdeki `start_url` (/remote) jetonsuz açılıyor; yer imi de
     çoğu zaman öyle. Yalnız URL'ye bakılınca Token Koruması açıkken ana
     ekrandaki kumanda hep 401 veriyordu. Çerez SameSite=Strict: başka bir
     sitenin çerçevesinde ya da bağlantısında gönderilmez, yani yabancı site
     yine jetonu bilmeden sayfayı açamaz. */
  /* Ama SameSite SİTE bazında, kapı bazında değil: 127.0.0.1 ya da LAN adresinde aynı makinedeki
     başka bir sunucu (geliştirme sunucusu, başka bir uygulamanın web arayüzü) "aynı site" sayılıyor
     ve çerez ona da gidiyor. O sayfa kumandayı çerçeveleyip çerezle açabilirdi. Çerçeve, gömme ve
     nesne yüklemelerinde (Sec-Fetch-Dest) yalnız URL'deki jeton geçer; başlığı yollamayan eski
     tarayıcı ve OBS çerezle açılmaya devam eder. Çerez ayrıca HttpOnly (sendPage). */
  const framed = /^(iframe|frame|embed|object)$/i.test(String(hdrs['sec-fetch-dest'] || ''));
  const pageTokenOk = (expected, cookieName) => !!expected && (safeCompare(urlToken, expected)
    || (!framed && safeCompare(extractCookieToken(hdrs['cookie'], cookieName), expected)));

  if (p === '/' || p === '/overlay' || p === '/overlay.html') {
    const expected = state.token;
    if (state.requireToken && !pageTokenOk(expected, 'sv_token')) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(tokenErrorText(hooks, true));
      return;
    }
    sendPage(res, path.join(ROOT, 'web', 'overlay.html'), state.requireToken ? 'sv_token' : null, state.requireToken ? expected : null);
    return;
  }

  if (p === '/remote' || p === '/remote.html') {
    const cfg = hooks.getConfig();
    if (cfg && cfg.stream && cfg.stream.remote === false) { res.writeHead(404).end('remote disabled'); return; }
    const expected = state.remoteToken || state.token;
    if (state.requireToken && !pageTokenOk(expected, 'sv_remote_token')) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(tokenErrorText(hooks, true));
      return;
    }
    /* Token Koruması kapalıyken kumanda sayfası jetonsuz açılıyor. O hâlde
       kullanıcının ziyaret ettiği herhangi bir site sayfayı görünmez bir
       çerçevede açıp tıklatabilirdi (Karartma, sahne; clickjacking). Çerçeve
       yalnız bu durumda yasak: koruma açıkken yabancı site jetonu bilmiyor
       (401), Home Assistant panosu gibi jetonlu gömmeler çalışmaya devam ediyor.
       Yayın sayfasında düğme yok, o çerçevelenebilir kalıyor.
       Koruma açıkken jeton yalnız çerezden geldiyse yine yasak: Sec-Fetch-Dest yollamayan
       tarayıcıda yukarıdaki çerçeve ayrımı yapılamıyor. */
    sendPage(res, path.join(ROOT, 'web', 'remote.html'), state.requireToken ? 'sv_remote_token' : null, state.requireToken ? expected : null,
      state.requireToken && safeCompare(urlToken, expected) ? null : NO_FRAME);
    return;
  }

  // 3. Alt kaynaklar: /app/... ve /media-file
  // Token zorunluluğu kapalıysa serbestçe servis edilir; açıksa çerez/URL/Referer'dan doğrulama yapılır.
  if (state.requireToken) {
    const cookieOverlay = extractCookieToken(hdrs['cookie'], 'sv_token');
    const cookieRemote = extractCookieToken(hdrs['cookie'], 'sv_remote_token');
    const refererToken = extractRefererToken(hdrs['referer']);
    const candidates = [urlToken, cookieOverlay, cookieRemote, refererToken].filter(Boolean);

    const subresourceOk = candidates.some(
      (t) => (state.token && safeCompare(t, state.token)) || (state.remoteToken && safeCompare(t, state.remoteToken))
    );

    if (!subresourceOk) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(tokenErrorText(hooks, false));
      return;
    }
  }

  if (p === '/media-file') { serveMedia(req, res, url); return; }
  if (p === '/logo-file') { serveLogoFile(res, url.searchParams.get('id') || ''); return; }
  if (p === '/font-list') { serveFontList(res); return; }
  if (p === '/font-file') { serveFontFile(res, url.searchParams.get('id') || ''); return; }
  if (p === '/mode-thumb') { serveModeThumb(res, url.searchParams.get('kind') || '', url.searchParams.get('type') || ''); return; }
  if (p === '/milkdrop/textures') { serveTextureNames(res); return; }
  if (p === '/milkdrop/texture') { serveTexture(res, url.searchParams.get('name') || '', url.searchParams.get('sub') || ''); return; }
  if (p === '/milkdrop/sprite') { serveSprite(res, url.searchParams.get('key') || ''); return; }
  if (p === '/milkdrop/preset') { servePresetSource(res, url.searchParams.get('id') || ''); return; }
  if (p.startsWith('/app/')) { serveStatic(res, p); return; }
  res.writeHead(404).end('not found');
}

/* MILKDROP DOKULARI (#586). Yayın katmanının dosya erişimi yok: preset
   `sampler_clouds` istediğinde görsel buradan geliyor. Uygulama içinde
   dokular IPC'den geliyordu ve web çıkışı onları hiç alamıyordu — preset
   gürültüyle çiziliyordu.

   Adlar ve dosya ana süreçten (kanca). İstemci YOL göndermiyor, yalnız
   bir dosya adı; o ad ana süreçteki aynı güvenli çözümlemeden geçiyor
   (milkdrop-textures.js: yol ayırıcısı, sürücü öneki ve klasör dışı
   reddi) ve yanıt klasörün yolunu içermiyor. İkisi de jeton denetiminin
   ARKASINDA, medya dosyası gibi. */
function serveTextureNames(res) {
  const names = typeof hooks.mdTextureNames === 'function' ? hooks.mdTextureNames() : [];
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify({ names: Array.isArray(names) ? names : [] }));
}

/* MOD KÜÇÜK RESMİ (kumanda). İstemci tür adı yollar; dosyayı ana süreç bulur (kanca).
   Jetonun arkasında; resim içerik anahtarlı olduğu için bir gün önbellekte kalabilir. */
function serveModeThumb(res, kind, type) {
  const file = typeof hooks.modeThumbFile === 'function' ? hooks.modeThumbFile(kind, type) : null;
  if (!file) { res.writeHead(404).end('not found'); return; }
  let st;
  try { st = fs.statSync(file); } catch { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, {
    'Content-Type': 'image/webp',
    'Content-Length': st.size,
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

function serveLogoFile(res, id) {
  const t = typeof hooks.logoFile === 'function' ? hooks.logoFile(id) : null;
  if (!t || !t.file || !t.mime) { res.writeHead(404).end('not found'); return; }
  let st;
  try { st = fs.statSync(t.file); } catch { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, {
    'Content-Type': t.mime,
    'Content-Length': st.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(t.file).on('error', () => res.destroy()).pipe(res);
}

/* YAZI TİPLERİ (#1176). Uygulama pencereleri kitaplık yazı tiplerini sv-font://
   şemasından alıyor; yayın sayfası (OBS tarayıcı kaynağı) HTTP'den açıldığı için
   o şema yok ve metin yedek yazı tipiyle çiziliyordu. Liste yalnız gösterinin
   kullandığı ailelerin yüzleri; dosya kimlikle (yol yok), o listedeki kimliklerle
   sınırlı. İkisi de jetonun ARKASINDA, logo dosyası gibi. */
function serveFontList(res) {
  let list = [];
  try { list = typeof hooks.fontList === 'function' ? hooks.fontList() || [] : []; } catch { list = []; }
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(list));
}

async function serveFontFile(res, id) {
  let entry = null;
  try { entry = typeof hooks.fontBytes === 'function' && id ? await hooks.fontBytes(String(id)) : null; } catch { entry = null; }
  if (!entry || !entry.buf) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, {
    'Content-Type': entry.mime || 'application/octet-stream',
    'Content-Length': entry.buf.length,
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(entry.buf);
}

function serveTexture(res, name, sub) {
  const t = typeof hooks.mdTextureFile === 'function' ? hooks.mdTextureFile(name, sub === 'sprites' ? 'sprites' : '') : null;
  if (!t || !t.file || !t.mime) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, {
    'Content-Type': t.mime,
    'Content-Length': t.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(t.file).on('error', () => res.destroy()).pipe(res);
}

/* MILKDROP SPRITE RESMİ (#577). İstemci bir KİMLİK gönderiyor; kimlik ana
   süreçte, kullanıcının seçtiği milk_img.ini'den çözülüp başlatılmış bir
   resme karşılık geliyor. Yol ne istekte ne yanıtta. Jetonun arkasında. */
function serveSprite(res, key) {
  const t = typeof hooks.mdSpriteFile === 'function' ? hooks.mdSpriteFile(key) : null;
  if (!t || !t.file || !t.mime) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, {
    'Content-Type': t.mime,
    'Content-Length': t.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(t.file).on('error', () => res.destroy()).pipe(res);
}

/* MILKDROP PRESET KAYNAĞI (#574). Listede kaynaksız giden presetin kaynağı,
   kimliğiyle. Kimlik ana süreçteki depoda aranıyor; yalnız MilkDrop
   presetleri. Jetonun arkasında. */
function servePresetSource(res, id) {
  const src = typeof hooks.mdPresetSource === 'function' ? hooks.mdPresetSource(id) : null;
  if (typeof src !== 'string') { res.writeHead(404).end('not found'); return; }
  const body = JSON.stringify({ id, source: src });
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

/* Sayfayı servis ederken uygulamanın dilini enjekte eder ve alt kaynaklar
   için güvenli oturum çerezini tanımlar. */
/* 401 yanıt metni uygulamanın arayüz diline göre. Sayfayı açan kişi çoğu zaman
   aynı kullanıcı; İngilizce arayüzde Türkçe düz metin görünmesin. */
function tokenErrorText(hooks, withHint) {
  const en = !hooks || typeof hooks.getLocale !== 'function' || hooks.getLocale() !== 'tr';
  if (en) return 'Invalid or missing token.' + (withHint ? ' Append ?token=... to the URL.' : '');
  return 'Gecersiz veya eksik jeton.' + (withHint ? ' URL sonuna ?token=... ekleyin.' : '');
}

const NO_FRAME = Object.freeze({ 'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options': 'DENY' });

function sendPage(res, file, cookieName, tokenVal, extraHeaders) {
  fs.readFile(file, 'utf-8', (err, html) => {
    if (err) { res.writeHead(500).end('page missing'); return; }
    const locale = hooks.getLocale() === 'tr' ? 'tr' : 'en';
    // Yedek adresler (#815): yalnız ws adresi ve o makinenin jetonu
    const fb = fallbackList().map((f) => ({ ws: f.ws, http: f.http, token: f.token }));
    const injected = html.replace(
      '<head>',
      '<head>\n    <script>window.__SV_LOCALE=' + JSON.stringify(locale) + ';window.__SV_FALLBACK=' + JSON.stringify(fb).replace(/</g, '\\u003c') + ';</script>'
    );
    const respHeaders = {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    };
    if (cookieName && tokenVal) {
      /* 30 gün: oturum çerezi telefon tarayıcısı kapanınca siliniyor, ana
         ekrandaki kumanda ertesi gün yine jetonsuz kalıyordu. Jeton yenilenince
         eski çerez kendiliğinden geçersiz. */
      respHeaders['Set-Cookie'] = `${cookieName}=${encodeURIComponent(tokenVal)}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Strict`;
    }
    if (extraHeaders) Object.assign(respHeaders, extraHeaders);
    res.writeHead(200, respHeaders);
    res.end(injected);
  });
}

// ----------------------------------------------------------------------------
// Yükseltme (HTTP -> WebSocket)
// ----------------------------------------------------------------------------
function handleUpgrade(req, socket) {
  /* Reddedilen istemci bağlantıyı sert keserse (ECONNRESET) dinleyicisiz
     soket ana süreçte yakalanmamış hata atıyordu: Electron hata kutusu
     açılıyor ve uygulama kutu kapanana dek donuyordu (#695). Kabul edilen
     istemcinin kendi dinleyicisi aşağıda ayrıca kurulur. */
  socket.on('error', () => { /* istemci erken koptu */ });
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { socket.destroy(); return; }
  const hdrs = req.headers || {};
  /* Token Koruması açık olsa da denetlenir: çerez bağlantı noktası
     ayırmıyor, aynı makinedeki başka bir sayfaya da gidiyor. */
  if (!hostAllowed(hdrs.host) || !originAllowed(hdrs.origin, hdrs.host)) {
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    return;
  }
  const askKind = url.searchParams.get('kind');
  if (url.pathname === '/link' || askKind === 'phone') {
    if (!linkOpen) { socket.end('HTTP/1.1 404 Not Found\r\n\r\n'); return; }
    acceptLink(req, socket);
    return;
  }
  const kind = askKind === 'remote' ? 'remote' : askKind === 'peer' ? 'peer' : 'overlay';
  if (kind !== 'peer' && lanBlocked(socket)) { socket.end('HTTP/1.1 404 Not Found\r\n\r\n'); return; }
  const expected = kind === 'remote' ? (state.remoteToken || state.token) : state.token;

  const urlToken = url.searchParams.get('token') || hdrs['x-sv-token'] || '';
  /* Yedek makine: Token Koruması kapalı olsa da HER ZAMAN eşleşme parolası.
     Çerez ve yönlendiren adres sayılmaz: tarayıcı değil, uygulama bağlanır. */
  if (peerOnly && kind !== 'peer') {
    socket.end('HTTP/1.1 404 Not Found\r\n\r\n');
    return;
  }
  /* Eşleşme (#814): `auth=hmac` ile parola URL'de gitmez; bağlantı açılır,
     sınama yollanır, yedek kanıtlayana dek yedek sayılmaz ve ileti almaz.
     Eski sürümün `token=` adresi bir sürüm daha kabul edilir (`legacy`);
     gösteri öncesi denetim uyarır. */
  const peerHmac = kind === 'peer' && url.searchParams.get('auth') === 'hmac';
  if (kind === 'peer' && (!peerSecret || (!peerHmac && !safeCompare(urlToken, peerSecret)))) {
    socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n');
    return;
  }
  const cookieName = kind === 'remote' ? 'sv_remote_token' : 'sv_token';
  const cookieToken = extractCookieToken(hdrs['cookie'], cookieName);
  const refererToken = extractRefererToken(hdrs['referer']);
  const candidates = [urlToken, cookieToken, refererToken].filter(Boolean);

  if (state.requireToken && kind !== 'peer') {
    const ok = expected && candidates.some((t) => safeCompare(t, expected));
    if (!ok) {
      socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n');
      return;
    }
  }

  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return; }

  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' + accept + '\r\n\r\n'
  );
  socket.setNoDelay(true);

  const client = {
    socket,
    kind,
    since: Date.now(),
    viewScene: kind === 'overlay' ? String(url.searchParams.get('scene') || '').slice(0, 200) : '',
    viewKey: '',
    address: socket.remoteAddress || '',
    buf: Buffer.alloc(0),
    fragments: [],
    fragmentOpcode: 0x1,
    backpressure: false,
    peerToken: kind === 'peer' && !peerHmac ? urlToken : '',
    // HMAC'te sınama geçilene dek false: sendPeers ve peerCount onu görmez
    peerAuthed: kind === 'peer' && !peerHmac,
    peerLegacy: kind === 'peer' && !peerHmac,
    peerNonce: peerHmac ? crypto.randomBytes(16).toString('hex') : '',
    peerSecretAt: peerHmac ? peerSecret : '',
  };
  clients.add(client);
  hooks.onClientsChanged(clientInfo());

  if (kind === 'peer') {
    // Yedek: yayın katmanının açılış iletileri yerine kendi anlık görüntüsü
    let authTimer = null;
    if (client.peerAuthed) {
      if (typeof hooks.onPeerOpen === 'function') hooks.onPeerOpen(client);
    } else {
      sendJson(client, { type: 'peer-challenge', nonce: client.peerNonce });
      authTimer = setTimeout(() => { if (!client.peerAuthed) dropClient(client); }, 5000);
    }
    socket.on('data', (chunk) => {
      client.buf = Buffer.concat([client.buf, chunk]);
      client.buf = decodeFrames(client, (payload, opcode) => {
        if (opcode !== 0x1) return;
        let msg;
        try { msg = JSON.parse(payload.toString('utf-8')); } catch { return; }
        if (!client.peerAuthed) {
          const want = crypto.createHmac('sha256', client.peerSecretAt).update('sv-peer|c|' + client.peerNonce).digest('hex');
          if (!msg || msg.type !== 'peer-auth' || !safeCompare(String(msg.mac || ''), want)) { dropClient(client); return; }
          client.peerAuthed = true;
          if (authTimer) { clearTimeout(authTimer); authTimer = null; }
          const mine = crypto.createHmac('sha256', client.peerSecretAt).update('sv-peer|s|' + String(msg.nonce || '')).digest('hex');
          sendJson(client, { type: 'peer-welcome', mac: mine });
          if (typeof hooks.onPeerOpen === 'function') hooks.onPeerOpen(client);
          return;
        }
        /* Yedek kendi hâlini, envanterini ve atışını (#814) bildirir, gösteri
           paketini (#812) ve yeniden eşlemeyi ister. Komutları (ctl) birincil
           yalnız izin listesindeyse ve yetkisi varsa uygular (main.js). */
        if (msg && PEER_MESSAGES.indexOf(msg.type) >= 0 && typeof hooks.onPeerMessage === 'function') hooks.onPeerMessage(msg, client);
      }, () => dropClient(client));
    });
    socket.on('close', () => { if (authTimer) clearTimeout(authTimer); });
    socket.on('error', () => dropClient(client));
    socket.on('close', () => dropClient(client));
    return;
  }

  // açılışta mevcut durum
  sendJson(client, {
    type: 'hello',
    app: 'CaYaDev SoundVisualizer',
    /* Kumanda protokolünün sürümü (docs/REMOTE-PROTOCOL.md). Uyumsuz bir değişiklikte artar;
       dış istemciler (telefon uygulaması, gösteri paneli) bununla uyumluluğu denetler. */
    protocol: PROTOCOL,
    kind: client.kind,
    platform: process.platform,
    serverNow: Date.now(),
    version: typeof hooks.getVersion === 'function' ? String(hooks.getVersion() || '') : '',
  });
  // Yayın katmanı sahne listesini çizmiyor, panel gönderimlerinde de almıyor. Kumanda alıyor.
  const openingConfig = client.kind === 'overlay' && typeof hooks.getRendererConfig === 'function'
    ? hooks.getRendererConfig() : hooks.getConfig();
  if (client.viewScene) {
    const msg = viewSceneMessage(client);
    client.viewKey = JSON.stringify(msg);
    sendJson(client, msg);
  }
  sendJson(client, { type: 'config', config: publicConfig(openingConfig) });
  sendJson(client, { type: 'presets', presets: publicPresets(hooks.getPresets()) });
  const np = (typeof hooks.getNowPlaying === 'function' ? hooks.getNowPlaying() : null) || lastNowPlaying;
  if (np && np.has) {
    sendJson(client, { type: 'now-playing', state: np });
  }
  if (typeof hooks.getLyricsLibrary === 'function') {
    const lyrics = hooks.getLyricsLibrary() || [];
    if (lyrics.length) sendJson(client, { type: 'lyrics-lib', items: lyrics });
  }
  if (typeof hooks.getLyricsClock === 'function') {
    const lyricClock = hooks.getLyricsClock();
    if (lyricClock) sendJson(client, { type: 'lyrics-clock', anchor: lyricClock });
  }
  // Çıkış dondurulmuşken açılan web çıkışı da donuk başlasın (#1168)
  if (client.kind === 'overlay' && typeof hooks.getOutputSafety === 'function') {
    const safety = hooks.getOutputSafety();
    if (safety) sendJson(client, { type: 'output-safety', m: safety });
  }
  // Zaman çizelgesi çıpası: sonradan açılan web çıkışı oynatma kafasını bilsin
  if (client.kind === 'overlay' && typeof hooks.getShowClock === 'function') {
    const showClock = hooks.getShowClock();
    if (showClock) sendJson(client, { type: 'show-clock', anchor: showClock });
  }

  socket.on('data', (chunk) => {
    client.buf = Buffer.concat([client.buf, chunk]);
    client.buf = decodeFrames(
      client,
      (payload, opcode) => {
        if (opcode !== 0x1) return; // yalnızca metin komutları
        let msg;
        try { msg = JSON.parse(payload.toString('utf-8')); } catch { return; }
        if (!msg || typeof msg.type !== 'string') return;
        // Yalnızca mobil kumanda istemcisi komut gönderebilir; overlay asla komut çalıştıramaz
        if (client.kind !== 'remote') return;
        hooks.onCommand(msg, client);
      },
      () => dropClient(client)
    );
  });
  socket.on('error', () => dropClient(client));
  socket.on('close', () => dropClient(client));
}

/* Telefon istemcisi: el sıkışma metin, oturumdan sonra şifreli ikili kareler. Bütün içerik
   main.js'teki bağlantı yöneticisine (phone-link.js) gider; burada yalnız taşıma. */
const MAX_LINK_PHONES = 8;
function acceptLink(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return; }
  let phones = 0;
  for (const c of clients) if (c.kind === 'phone') phones++;
  if (phones >= MAX_LINK_PHONES) { socket.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const client = { socket, kind: 'phone', since: Date.now(), address: socket.remoteAddress || '', buf: Buffer.alloc(0),
    fragments: [], fragmentOpcode: 0x1, backpressure: false, link: null };
  clients.add(client);
  hooks.onClientsChanged(clientInfo());
  if (typeof hooks.onLinkOpen === 'function') hooks.onLinkOpen(client);
  socket.on('data', (chunk) => {
    client.buf = Buffer.concat([client.buf, chunk]);
    client.buf = decodeFrames(client, (payload, opcode) => {
      if (opcode === 0x1 && typeof hooks.onLinkText === 'function') hooks.onLinkText(client, payload.toString('utf-8'));
      else if (opcode === 0x2 && typeof hooks.onLinkBinary === 'function') hooks.onLinkBinary(client, payload);
    }, () => dropClient(client));
  });
  socket.on('error', () => dropClient(client));
  socket.on('close', () => dropClient(client));
  /* Telefon bağlantıyı kapattı (FIN): yükseltilmiş soket yarı açık kalabiliyor, 'close' ancak
     sonraki yazım başarısız olunca geliyordu. O sırada telefon "çevrimiçi" görünüyor, tuttuğu
     anlık efekt kiranın dolmasını bekliyordu. Karşı taraf kapattıysa bağlantı bitmiştir. */
  socket.on('end', () => dropClient(client));
}
function linkSendText(client, text) { if (client && client.kind === 'phone') sendTo(client, 0x1, Buffer.from(text, 'utf-8')); }
function linkSendBinary(client, buf) { if (client && client.kind === 'phone') sendTo(client, 0x2, buf); }
function phoneClients() { return Array.from(clients).filter((c) => c.kind === 'phone'); }

// ----------------------------------------------------------------------------
// Ömür döngüsü
// ----------------------------------------------------------------------------
function start(cfgStream, newHooks) {
  hooks = Object.assign(hooks, newHooks || {});
  const cfg = cfgStream || {};
  const port = Math.max(1024, Math.min(65535, cfg.port | 0 || 8722));
  // Telefon bağlantısı ağı dinlemeyi gerektirir; LAN kapalıysa ağdan yalnız /link açık (lanBlocked)
  // listenHost ve SV_LISTEN_LOOPBACK yalnız sınamada: ağı dinlemeden telefon yolunu denemek için (güvenlik duvarı sormasın)
  const host = cfg.listenHost === '127.0.0.1' || process.env.SV_LISTEN_LOOPBACK === '1' ? '127.0.0.1' : cfg.lan || cfg.phoneLink || linkWanted ? '0.0.0.0' : '127.0.0.1';
  lanOpen = !!cfg.lan;
  linkOpen = !!(cfg.phoneLink || linkWanted);
  if (!linkOpen) for (const c of Array.from(clients)) if (c.kind === 'phone') dropClient(c);
  let token = cfg.token || '';
  let remoteToken = cfg.remoteToken || '';
  const requireToken = !!cfg.requireToken; // varsayılan false
  peerOnly = !!cfg.peerOnly;
  overlayFps = cfg.overlayFps || 60;

  if (!token && cfg.enabled) token = newToken();
  if (!remoteToken && cfg.enabled) remoteToken = newToken();
  while (remoteToken && token && remoteToken === token) {
    remoteToken = newToken();
  }
  cfg.token = token;
  cfg.remoteToken = remoteToken;

  // requireToken değiştiğinde sunucu yeniden başlatılmasına gerek yok;
  // sadece state güncellenerek sonraki isteklerden itibaren etki eder.
  if (
    state.running &&
    state.port === port &&
    state.host === host &&
    state.token === token &&
    state.remoteToken === remoteToken
  ) {
    state.requireToken = requireToken;
    return Promise.resolve(status());
  }

  return stop().then(
    () =>
      new Promise((resolve) => {
        server = http.createServer(handleRequest);
        server.on('connection', (sock) => {
          httpSockets.add(sock);
          sock.on('close', () => httpSockets.delete(sock));
        });
        server.on('upgrade', handleUpgrade);
        server.on('error', (err) => {
          state = {
            running: false,
            port,
            host,
            token,
            remoteToken,
            requireToken,
            error: err.code === 'EADDRINUSE' ? 'PORT_IN_USE' : err.code || err.message,
          };
          server = null;
          resolve(status());
        });
        server.listen(port, host, () => {
          state = { running: true, port, host, token, remoteToken, requireToken, error: null };
          startTick();
          resolve(status());
        });
      })
  );
}

function stop() {
  stopTick();
  return new Promise((resolve) => {
    for (const c of Array.from(clients)) dropClient(c);
    clients = new Set();
    camClaims.clear();
    lastCamSent.clear();
    if (!server) {
      state.running = false;
      resolve();
      return;
    }
    const s = server;
    server = null;
    state.running = false;
    if (typeof s.closeAllConnections === 'function') {
      try { s.closeAllConnections(); } catch {}
    }
    for (const sock of httpSockets) {
      try { sock.destroy(); } catch {}
    }
    httpSockets.clear();
    try { s.close(() => resolve()); } catch { resolve(); }
    setTimeout(resolve, 200); // kapanmayı beklemede takılma
  });
}

function status() {
  return {
    running: state.running,
    port: state.port,
    host: state.host,
    lan: state.host === '0.0.0.0' && lanOpen,
    phoneLink: state.running && linkOpen,
    token: state.token,
    remoteToken: state.remoteToken,
    requireToken: state.requireToken,
    error: state.error,
    clients: clientInfo(),
    urls: urls(),
  };
}

function urls() {
  if (!state.running) return { overlay: '', remote: '' };
  // Telefon bağlantısı yüzünden ağı dinlerken LAN kapalıysa sayfalar ağdan açılmaz: yerel adres
  const base = 'http://' + (state.host === '0.0.0.0' && lanOpen ? lanAddress() : '127.0.0.1') + ':' + state.port;
  // Token zorunlu değilse URL'e ?token= eklenmez; zorunluysa eklenir.
  const qOverlay = (state.requireToken && state.token) ? '?token=' + encodeURIComponent(state.token) : '';
  const qRemote = state.requireToken
    ? (state.remoteToken
        ? '?token=' + encodeURIComponent(state.remoteToken)
        : (state.token ? '?token=' + encodeURIComponent(state.token) : ''))
    : '';
  return {
    overlay: base + '/' + qOverlay,
    remote: base + '/remote' + qRemote,
    local: 'http://127.0.0.1:' + state.port + '/' + qOverlay,
  };
}

function lanAddress() {
  const os = require('os');
  const nets = os.networkInterfaces();
  const candidates = [];
  const VIRTUAL_NAME_REGEX = /vethernet|virtual|vbox|vmware|wsl|hyper-v|tap|tun|docker|tailscale|zerotier/i;

  for (const name of Object.keys(nets)) {
    const isVirtual = VIRTUAL_NAME_REGEX.test(name);
    for (const n of nets[name] || []) {
      if (n.family !== 'IPv4' || n.internal) continue;
      const addr = n.address;
      if (!addr || addr.startsWith('127.') || addr.startsWith('169.254.')) continue;

      let score = 0;
      if (!isVirtual) score += 10;
      if (/wi-fi|wifi|wlan/i.test(name)) score += 8;
      else if (/ethernet|eth|en/i.test(name)) score += 5;

      if (addr.startsWith('192.168.')) score += 4;
      else if (addr.startsWith('10.')) score += 3;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(addr)) score += 2;

      candidates.push({ address: addr, score });
    }
  }

  if (candidates.length) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].address;
  }
  return '127.0.0.1';
}

/** Telefona QR ile verilen adresler: en olası ağ kartı önce, en çok dört. */
function lanAddresses() {
  const nets = require('os').networkInterfaces();
  const VIRTUAL = /vethernet|virtual|vbox|vmware|wsl|hyper-v|tap|tun|docker|tailscale|zerotier/i;
  const list = [];
  for (const name of Object.keys(nets)) {
    for (const n of nets[name] || []) {
      if ((n.family !== 'IPv4' && n.family !== 4) || n.internal) continue;
      if (!n.address || n.address.startsWith('127.') || n.address.startsWith('169.254.')) continue;
      let score = VIRTUAL.test(name) ? 0 : 10;
      if (/wi-fi|wifi|wlan/i.test(name)) score += 8;
      else if (/ethernet|eth|en/i.test(name)) score += 5;
      if (n.address.startsWith('192.168.')) score += 4;
      else if (n.address.startsWith('10.')) score += 3;
      list.push({ a: n.address, score });
    }
  }
  return list.sort((x, y) => y.score - x.score).slice(0, 4).map((x) => x.a);
}

function newToken() {
  return crypto.randomBytes(12).toString('hex');
}

module.exports = {
  PROTOCOL,
  parseFallbacks,
  start,
  stop,
  status,
  broadcast,
  broadcastAudio,
  encodeAudio,
  broadcastNowPlaying,
  claimCam,
  touchCam,
  hostAllowed,
  originAllowed,
  releaseCam,
  broadcastCam,
  broadcastCamStatus,
  newToken,
  lanAddress,
  lanAddresses,
  publicConfig,
  publicPresets,
  // Yedek makine izleyici sayılmaz
  clientCount: () => { let n = 0; for (const c of clients) if (c.kind !== 'peer' && c.kind !== 'phone') n++; return n; },
  setPhoneLink,
  linkSendText,
  linkSendBinary,
  phoneClients,
  dropClient,
  isLoopback,
  // Yalnız sınama: işleyicileri sahte soketle çağırmak için (ağı dinlemeden uzak adres)
  _handlers: { handleRequest: (req, res) => handleRequest(req, res), handleUpgrade: (req, sock) => handleUpgrade(req, sock) },
  sendPeers,
  peerCount,
  legacyPeerCount,
  setPeerSecret,
  sendJson,
  // Ses karesi tüketen istemci sayısı (mobil kumanda sayılmaz)
  remoteCount: () => {
    let n = 0;
    for (const c of clients) if (c.kind === 'remote') n++;
    return n;
  },
  overlayCount: () => {
    let n = 0;
    for (const c of clients) if (c.kind === 'overlay') n++;
    return n;
  },
};
