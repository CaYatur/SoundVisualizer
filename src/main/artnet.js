/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Art-Net (DMX over Ethernet) çıkışı.

   Sahne renklerini profesyonel ışık dünyasının standart protokolüyle yayar:
   herhangi bir Art-Net düğümü, DMX arayüzü ya da yazılım konsolu (QLC+,
   Resolume, grandMA) bu paketleri doğrudan alır.

   Windows Dynamic Lighting'in tamamlayıcısıdır, yerine geçmez: o klavye/fare
   gibi tüketici aygıtlarını, bu sahne ışıklarını sürer.

   ArtDMX paketi (OpCode 0x5000) 18 baytlık sabit bir başlık + kanal
   verisinden oluşur; UDP üzerinden 6454 portuna gider. Bağımlılık gerekmez,
   protokolün ihtiyaç duyulan kısmı burada. */

const dgram = require('dgram');
const Profiles = require('../shared/dmx-profiles.js');

const ART_PORT = 6454;
const OPCODE_DMX = 0x5000;
const PROTOCOL_VERSION = 14;

let socket = null;
let sequence = 1; // 0 = "sıra kullanılmıyor", hiç gönderilmez
let state = { running: false, error: null, host: '', universe: 0, packets: 0, lastSend: 0 };
let lastSendAt = 0;

// Sahne renklerinden DMX kanal verisi üretir
function buildChannels(cfg, frame) {
  const a = cfg || {};
  const fixtures = Math.max(1, Math.min(170, a.fixtures | 0 || 8));
  const roles = Profiles.rolesOf(a);
  const perFixture = roles ? roles.length : a.channelsPerFixture === 4 ? 4 : 3;
  const strobe = roles ? strobeValue(a, frame) : 0;
  const brightness = Math.max(0, Math.min(1, a.brightness == null ? 1 : a.brightness));
  const start = Math.max(1, Math.min(512, a.startChannel | 0 || 1));
  const total = Math.min(512, start - 1 + fixtures * perFixture);
  const data = Buffer.alloc(total < 2 ? 2 : total % 2 ? total + 1 : total);

  for (let i = 0; i < fixtures; i++) {
    const rgb = colorAt(a, frame, i, fixtures);
    const r = rgb[0];
    const g = rgb[1];
    const b = rgb[2];

    const base = start - 1 + i * perFixture;
    if (base + perFixture > data.length) break;
    if (roles) {
      Profiles.values(roles, rgb, brightness, strobe).forEach((v, k) => { data[base + k] = clamp255(v * 255); });
      continue;
    }
    data[base] = clamp255(r * 255 * brightness);
    data[base + 1] = clamp255(g * 255 * brightness);
    data[base + 2] = clamp255(b * 255 * brightness);
    if (perFixture === 4) {
      // RGBW: beyaz kanal, üç rengin en küçüğünden türetilir
      data[base + 3] = clamp255(Math.min(r, g, b) * 255 * brightness);
    }
  }
  return data;
}

/* Strobe kanalı: 0 = kapalı. "Yalnız güçlü basta" seçiliyken bas eşiği geçmezse 0. */
function strobeValue(cfg, frame) {
  const s = Math.max(0, Math.min(1, Number(cfg.strobe) || 0));
  return cfg.strobeOnBass && !(frame && frame.bass > 0.6) ? 0 : s;
}

/* Tek bir aygıtın rengi (0..1 RGB). `f`: aygıtın şeritteki yeri (0..1).
   Matris kipi buraya girmez; ızgara rengi colorAt içindedir. Şerit
   kiplerinde üç ağ çıkışı da bu işlevi paylaşır. */
function fixtureColor(cfg, frame, f) {
  const a = cfg || {};
  const level = frame && frame.level ? frame.level : 0;
  const bass = frame && frame.bass ? frame.bass : 0;
  const mid = frame && frame.mid ? frame.mid : 0;
  const treble = frame && frame.treble ? frame.treble : 0;
  const colors = (frame && frame.backgroundColors) || [];
  if (a.mode === 'bands') {
    // Aygıtlar bas → orta → tiz boyunca dağılır
    const band = f < 0.34 ? bass : f < 0.67 ? mid : treble;
    return hsvToRgb(f * 300, 0.9, Math.min(1, band * 1.4));
  }
  if (a.mode === 'single') {
    const rgb = hexToRgb(a.color || '#ff2020');
    const k = Math.min(1, level * 1.6);
    return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
  }
  if (a.mode === 'spectrum') {
    const hue = (f * 360 + (frame && frame.time ? frame.time * 30 : 0)) % 360;
    return hsvToRgb(hue, 0.95, Math.min(1, 0.25 + level * 1.5));
  }
  // 'palette': görselleştiricinin o anki arkaplan renkleri
  const hex = colors.length ? colors[Math.floor(f * (colors.length - 1))] : '#3aa6ff';
  const rgb = hexToRgb(hex);
  const k = Math.min(1, 0.2 + level * 1.5);
  return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
}

/* 1 ve üzeri tam sayıysa o değer, değilse 0 (ölçü ayarı yok sayılır). */
function wholeCount(v) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 ? v : 0;
}

/* Izgara ölçüleri. Sütun ve satır ayarı tam sayı ve en az 1 ise onlar
   geçerlidir; değilse aygıt sayısından yakına kare seçilir
   (sütun = ceil(sqrt(n)), satır = ceil(n / sütun)). */
function matrixGrid(count, cfg) {
  const n = Math.max(1, count | 0);
  const a = cfg || {};
  const cols = wholeCount(a.matrixCols) || Math.ceil(Math.sqrt(n));
  const rows = wholeCount(a.matrixRows) || Math.ceil(n / cols);
  return { cols, rows };
}

/* Satır öncelikli hücre. index 0 sol üst; satır aşağı doğru artar.
   Yılan dizilimde (serpentine) şerit her satırın sonunda geri döner: tek numaralı satırlar
   sağdan sola kablolanmıştır, o satırlarda sütun ters çevrilir. Hazır LED panoların ve katlanmış
   şeritlerin çoğu böyledir; düz dizilimle sürülünce her ikinci satır aynalanmış görünür. */
function matrixCell(index, cols, serpentine) {
  const width = (cols | 0) >= 1 ? cols | 0 : 1;
  const c = index % width;
  const r = (index - c) / width;
  return { c: serpentine && r % 2 === 1 ? width - 1 - c : c, r };
}

/* Hücre rengi: ton sütundan (0..cols-1), parlaklık ses seviyesinden.
   Alt satır seviye kadar parlaktır; üst satırlar orantılı solar.
   index, aygıt sayısının dışındaysa okunmaz. */
function matrixColor(cfg, frame, index, count) {
  const n = count | 0;
  const i = index | 0;
  if (i < 0 || i >= n) return [0, 0, 0];
  const grid = matrixGrid(n, cfg);
  const cell = matrixCell(i, grid.cols, !!(cfg && cfg.matrixSerpentine));
  const row = cell.r >= grid.rows ? grid.rows - 1 : cell.r;
  let level = frame && typeof frame.level === 'number' ? frame.level : 0;
  if (!isFinite(level) || level < 0) level = 0;
  else if (level > 1) level = 1;
  const hue = (cell.c / grid.cols) * 360;
  const v = level * ((row + 1) / grid.rows);
  return hsvToRgb(hue, 1, v);
}

/* Ekran görüntüsü, görsel hücrede. Yılan dizilim kablo sırasını çevirir,
   karenin sol üstü sol üstte kalır. Örnek ızgaradan küçükse en yakın hücre.
   Piksel yoksa null: çağıran sentetik matrise düşer. */
function matrixPictureColor(cfg, frame, index, count) {
  if (!cfg || !cfg.matrixPicture || !frame) return null;
  const pix = frame.matrixPixels;
  const sw = frame.matrixSampleCols | 0;
  const sh = frame.matrixSampleRows | 0;
  if (!pix || sw < 1 || sh < 1 || pix.length < sw * sh * 3) return null;
  const n = count | 0;
  const i = index | 0;
  if (i < 0 || i >= n) return [0, 0, 0];
  const grid = matrixGrid(n, cfg);
  const cell = matrixCell(i, grid.cols, !!cfg.matrixSerpentine);
  if (cell.r < 0 || cell.c < 0 || cell.r >= grid.rows || cell.c >= grid.cols) return [0, 0, 0];
  const x = Math.min(sw - 1, Math.floor((cell.c * sw) / grid.cols));
  const y = Math.min(sh - 1, Math.floor((cell.r * sh) / grid.rows));
  const o = (y * sw + x) * 3;
  return [pix[o] / 255, pix[o + 1] / 255, pix[o + 2] / 255];
}

/* Ağ çıkışlarının ortak rengi. Matris değilse şerit yolu (fixtureColor)
   birebir aynıdır; parlaklık ve RGBW bu işlevin dışında uygulanır.
   Görüntü yalnız DDP `matrixPicture` dediğinde kullanılır. Art-Net ve sACN
   aynı kareyi görse de sentetik ızgarada kalır. */
function colorAt(cfg, frame, index, count) {
  const n = count | 0;
  if (cfg && cfg.mode === 'matrix') {
    const pic = matrixPictureColor(cfg, frame, index, n);
    if (pic) return pic;
    return matrixColor(cfg, frame, index, n);
  }
  const f = n > 1 ? index / (n - 1) : 0;
  return fixtureColor(cfg, frame, f);
}

function clamp255(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(s, 16);
  if (!isFinite(n)) return [0, 0, 0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs((((h / 60) % 2) + 2) % 2 - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  const seg = Math.floor(((h % 360) + 360) % 360 / 60);
  if (seg === 0) { r = c; g = x; }
  else if (seg === 1) { r = x; g = c; }
  else if (seg === 2) { g = c; b = x; }
  else if (seg === 3) { g = x; b = c; }
  else if (seg === 4) { r = x; b = c; }
  else { r = c; b = x; }
  return [r + m, g + m, b + m];
}

function buildPacket(cfg, data) {
  const universe = Math.max(0, Math.min(32767, cfg.universe | 0));
  const header = Buffer.alloc(18);
  header.write('Art-Net\0', 0, 'ascii');
  header.writeUInt16LE(OPCODE_DMX, 8);
  header.writeUInt16BE(PROTOCOL_VERSION, 10);
  header.writeUInt8(sequence, 12);
  header.writeUInt8(0, 13); // physical
  header.writeUInt8(universe & 0xff, 14); // SubUni
  header.writeUInt8((universe >> 8) & 0x7f, 15); // Net
  header.writeUInt16BE(data.length, 16);
  sequence = (sequence + 1) % 256;
  if (sequence === 0) sequence = 1; // 0 = "sıra kullanılmıyor"
  return Buffer.concat([header, data]);
}

function start(cfg) {
  const a = cfg || {};
  if (!a.enabled) return stop().then(() => status());
  if (socket) {
    state.host = a.host || '255.255.255.255';
    state.universe = a.universe | 0;
    return Promise.resolve(status());
  }
  return new Promise((resolve) => {
    socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    socket.on('error', (err) => {
      state.error = err.code || err.message;
      state.running = false;
      try { socket.close(); } catch { /* zaten kapalı */ }
      socket = null;
      resolve(status());
    });
    socket.bind(() => {
      try {
        // Yayın (broadcast) adresi Art-Net'in olağan kullanımıdır
        socket.setBroadcast(true);
      } catch { /* bazı ortamlarda izin yok; tek adrese göndermeye devam */ }
      state = {
        running: true,
        error: null,
        host: a.host || '255.255.255.255',
        universe: a.universe | 0,
        packets: 0,
        lastSend: 0,
      };
      resolve(status());
    });
  });
}

function stop() {
  return new Promise((resolve) => {
    state.running = false;
    if (!socket) { resolve(); return; }
    const s = socket;
    socket = null;
    try { s.close(() => resolve()); } catch { resolve(); }
    setTimeout(resolve, 200);
  });
}

/* Ses/renk karesini DMX'e çevirip yollar. Kare hızı ayardan sınırlanır:
   DMX 44 Hz'in üstünü zaten taşıyamaz ve ağı gereksiz doldurmanın anlamı yok. */
function send(cfg, frame) {
  if (!socket || !state.running || !cfg || !cfg.enabled) return;
  const now = Date.now();
  const minGap = 1000 / Math.max(1, Math.min(44, cfg.fps | 0 || 30));
  if (now - lastSendAt < minGap - 1) return;
  lastSendAt = now;

  const data = buildChannels(cfg, frame);
  const packet = buildPacket(cfg, data);
  const host = cfg.host || '255.255.255.255';
  const port = cfg.port | 0 || ART_PORT;
  try {
    socket.send(packet, port, host, (err) => {
      if (err) state.error = err.code || err.message;
      else {
        state.packets++;
        state.lastSend = now;
      }
    });
  } catch (err) {
    state.error = err.message;
  }
}

function status() {
  return Object.assign({}, state);
}

/* Yetki gidince (#814, `artnetOnLoss: 'zero'`): bir kez bütün kanalları
   sıfır kare. Varsayılan 'hold': hiç yollanmaz, düğüm son kareyi tutar
   (ışıklar yanıp sönmez). */
function sendZero(cfg) {
  if (!socket || !state.running || !cfg || !cfg.enabled) return false;
  const n = buildChannels(cfg, {}).length || 3;
  const packet = buildPacket(cfg, Buffer.alloc(n));
  try { socket.send(packet, cfg.port | 0 || ART_PORT, cfg.host || '255.255.255.255', () => {}); } catch { return false; }
  return true;
}

/* ArtDmx paketini çözer: Art-Net kimliği, işlem kodu ve evren. Değilse null. */
function parseDmx(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 18) return null;
  if (buf.toString('ascii', 0, 8) !== 'Art-Net\0') return null;
  if (buf.readUInt16LE(8) !== OPCODE_DMX) return null;
  return { universe: buf[14] | ((buf[15] & 0x7f) << 8), length: buf.readUInt16BE(16) };
}

/* ART-NET TANIĞI (#814). İki makine birbirini göremiyorsa (ağ bölündü) ikisi
   de yetkiyi kendinde sanır. Bu dinleyici 6454'te, aynı evrene BAŞKA bir
   adresten gelen ArtDmx'i görür: öteki makine hâlâ gönderiyordur. Yalnız
   ipucu: düğüme tek adrese (unicast) giden kare buraya hiç gelmez. Bağlantı
   noktası başka bir Art-Net uygulamasındaysa (ışık masası) sessizce açılmaz.
   `own`: bu makinenin adresleri (kendi yayınımız sayılmaz). */
function createWitness(opts) {
  const o = Object.assign({ port: ART_PORT, windowMs: 2000 }, opts || {});
  const seen = new Map(); // adres -> son görülme
  let sock = null;
  const st = { listening: false, error: '' };
  const own = () => new Set(typeof o.own === 'function' ? o.own() : (o.own || []));
  return {
    start() {
      if (sock) return;
      sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      sock.on('error', (e) => { st.listening = false; st.error = (e && e.code) || 'error'; try { sock.close(); } catch { /* */ } sock = null; });
      sock.on('message', (buf, rinfo) => {
        const p = parseDmx(buf);
        if (!p || p.universe !== ((typeof o.universe === 'function' ? o.universe() : o.universe) | 0)) return;
        if (own().has(rinfo.address)) return;
        seen.set(rinfo.address, Date.now());
        if (o.onForeign) o.onForeign(rinfo.address);
      });
      try { sock.bind(o.port, () => { st.listening = true; st.error = ''; }); } catch (e) { st.error = (e && e.code) || 'error'; }
    },
    stop() {
      if (sock) { try { sock.close(); } catch { /* */ } sock = null; }
      st.listening = false;
      seen.clear();
    },
    // Son `windowMs` içinde görülen yabancı kaynaklar
    foreign(now) {
      const t = now || Date.now();
      const out = [];
      for (const [a, at] of seen) if (t - at <= o.windowMs) out.push(a); else seen.delete(a);
      return out;
    },
    status() { return Object.assign({}, st); },
  };
}

module.exports = { start, stop, send, sendZero, status, buildChannels, fixtureColor, colorAt, matrixGrid, matrixCell, clamp255, buildPacket, parseDmx, createWitness, ART_PORT };
