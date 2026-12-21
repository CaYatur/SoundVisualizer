/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Spout (Windows) ve Syphon (macOS) çıkışı.
 *
 * Görüntüyü aynı makinedeki başka bir uygulamaya GPU üzerinden verir:
 * Resolume, OBS, TouchDesigner ya da herhangi bir Spout/Syphon alıcısı.
 * Pencere yakalama yok, eklenti kurulumu yok, CPU kopyası yok.
 *
 * Nasıl: gizli bir offscreen pencere görselleştirici sayfasını yükler ve
 * Electron'un `paint` olayı her karede paylaşılan GPU dokusunu verir.
 * Ölçüldü — Electron 43.5.1'de 60 fps, karelerin tamamında doku.
 *
 * Neden ayrı bir pencere: gerçek görselleştirici pencereleri kullanıcının
 * ekranlarına ait ve kapatılabilir. Spout çıkışının, hiçbir ekranda pencere
 * açık olmasa bile çalışması gerekiyor.
 *
 * Aynı pencere sanal kameraya da görüntü verir (setCamera): ikisi birden
 * açıkken sahne iki kez çizilmez. Pencere, ikisinden biri istedikçe yaşar;
 * boyutu Spout açıksa Spout'unki, değilse kameranınkidir (kamera kendi
 * boyutuna ekran kartında küçültür).
 *
 * Linux'ta YOKTUR. Spout bir Windows, Syphon bir macOS teknolojisi;
 * texture-bridge'in Linux ikilisi yok ve Linux'ta yerleşik bir eşdeğeri de
 * yok. Orada modül hiç yüklenmez ve arayüz seçeneği hiç göstermez —
 * çalışmayan bir anahtar sunmaktansa hiç sunmamak.
 */

const path = require('path');
const { BrowserWindow, screen } = require('electron');
const ST = require('../shared/shared-texture.js');

/* Native modül yalnız Windows ve macOS'ta var. require'ı KORUMALI ve TEMBEL
   yapmak şart: Linux derlemesinde üst düzey bir require uygulamayı açılışta
   çökertirdi. */
let bridge = null;
let bridgeError = null;
let bridgeTried = false;

function loadBridge() {
  if (bridgeTried) return bridge;
  bridgeTried = true;
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    bridgeError = 'UNSUPPORTED_PLATFORM';
    return null;
  }
  try {
    bridge = require('@napolab/texture-bridge');
  } catch (e) {
    /* İkili eksikse (prebuild inmemişse) bu bir arıza değil, o kurulumda
       özellik yok demektir. Sebebi saklanır ki arayüz söyleyebilsin. */
    bridgeError = 'NATIVE_MISSING';
    bridge = null;
  }
  return bridge;
}

const DEFAULTS = { name: 'CaYaDev SoundVisualizer', width: 1920, height: 1080, fps: 60 };

let win = null;
let sender = null;
let senderSize = { width: 0, height: 0 };
let wanted = false;
/* { width, height, fps, wants(), push(ntHandle) → Promise, inUse() } ya da null */
let camera = null;
let spoutFps = 60;
const CAMERA_IDLE_FPS = 2; // kamerayı kullanan yokken

let state = {
  running: false,
  supported: null,     // loadBridge sonucuna göre doldurulur
  protocol: '',        // 'spout' | 'syphon'
  name: '',
  width: 0,
  height: 0,
  frames: 0,
  dropped: 0,
  error: null,
  reason: null,        // desteklenmiyorsa NEDEN
};

function snapshot() {
  return Object.assign({}, state);
}

/* Bu platformda Spout/Syphon mümkün mü? */
function available() {
  const b = loadBridge();
  if (!b) {
    return {
      ok: false,
      reason: bridgeError,
      protocol: '',
    };
  }
  let protocol = '';
  try {
    protocol = b.getPlatform();
  } catch {}
  return { ok: true, reason: null, protocol };
}

function ensureSender(width, height, name) {
  if (sender && senderSize.width === width && senderSize.height === height && state.name === name) {
    return sender;
  }
  /* Gönderici adı ve boyutu kuruluşta sabitleniyor; değişince yenisi
     gerekiyor. Eskisini bırakmamak, alıcıda hayalet bir kaynak bırakır. */
  destroySender();
  const b = loadBridge();
  if (!b) return null;
  sender = new b.TextureSender(name, width, height);
  senderSize = { width, height };
  state = Object.assign({}, state, { name, width, height });
  return sender;
}

function destroySender() {
  if (!sender) return;
  try { sender.stop(); } catch {}
  sender = null;
  senderSize = { width: 0, height: 0 };
}

/* Bir paint olayını göndericiye aktarır.
   Doku HER YOLDA serbest bırakılmalı: bırakılmayan her kare bir GPU
   kaynağı sızdırır ve birkaç dakikada belleği tüketir.

   Şeffaf arkaplan Spout/Syphon'da YOK: GPU paylaşılan doku alfaı alıcıda
   siyah basıyor, CPU bitmap yolu da yayını düşürüyordu. Şeffaflık yalnız
   yerel pencere ve OBS tarayıcı kaynağında çalışır. */
function onPaint(e) {
  const tex = e && e.texture;
  if (!tex) return;
  let held = null; // kamera dokuyu işini bitirene kadar tutar
  try {
    held = paintCamera(tex);
    if (!wanted) return;
    const ti = tex.textureInfo || {};
    if (!ST.formatSupported(ti.pixelFormat)) {
      state = Object.assign({}, state, { dropped: state.dropped + 1, error: 'UNSUPPORTED_FORMAT:' + ti.pixelFormat });
      return;
    }
    const h = ST.extractHandle(ti);
    if (h.error) {
      state = Object.assign({}, state, { dropped: state.dropped + 1, error: h.error });
      return;
    }
    const s = ensureSender(h.width, h.height, state.name || DEFAULTS.name);
    if (!s) return;
    if (h.kind === 'iosurface') s.sendSurface(h.surface, h.width, h.height);
    else s.send(h.ntHandle, h.width, h.height);
    state = Object.assign({}, state, { frames: state.frames + 1, error: null });
  } catch (err) {
    state = Object.assign({}, state, { dropped: state.dropped + 1, error: err.message });
  } finally {
    const release = () => { try { tex.release(); } catch {} };
    if (held) held.then(release, release);
    else release();
  }
}

function paintCamera(tex) {
  if (!camera || !camera.wants()) return null;
  const ti = tex.textureInfo || {};
  if (!ST.formatSupported(ti.pixelFormat)) return null;
  const h = ST.extractHandle(ti);
  return h.error || h.kind !== 'nt' ? null : camera.push(h.ntHandle);
}

/* Pencerenin kare hızı: açık çıkışların en hızlısı. */
function frameRate() {
  const cam = camera ? (camera.inUse() ? camera.fps : CAMERA_IDLE_FPS) : 0;
  return Math.max(1, Math.min(60, Math.max(wanted ? spoutFps : 0, cam)));
}
function applyRate() {
  if (!win || win.isDestroyed()) return;
  const r = frameRate();
  try { if (win.webContents.getFrameRate() !== r) win.webContents.setFrameRate(r); } catch {}
}

/* Pencere boyutunu istenene çeker. Pencere kurulurken işletim sistemi onu
   ekranın çalışma alanına kırpıyor (Windows'ta 1920x1080 istenince görev
   çubuğu kadar kısa: 1920x1032; 4K'da daha da küçük) ve offscreen paint o
   boyutta geliyor, gönderici de yanlış boyutta kuruluyor. Kurulduktan sonra
   `setSize` kırpmaya takılmaz; boyut zaten doğruysa dokunulmaz. Dönüş: boyut
   değişti mi (gönderici yeniden kurulmalı). */
function fitSize(w, width, height) {
  try {
    if (!w || w.isDestroyed()) return false;
    const [cw, ch] = w.getSize();
    if (cw === width && ch === height) return false;
    w.setSize(width, height);
    return true;
  } catch { return false; }
}

function start(cfg, hooks) {
  const c = Object.assign({}, DEFAULTS, cfg || {});
  const hks = hooks || {};
  const av = available();
  if (!av.ok) {
    state = Object.assign({}, state, {
      running: false, supported: false, reason: av.reason, protocol: '',
    });
    return Promise.resolve(snapshot());
  }

  const targetW = Math.max(64, Number(c.width) || DEFAULTS.width);
  const targetH = Math.max(64, Number(c.height) || DEFAULTS.height);

  wanted = true;
  spoutFps = Math.max(1, Math.min(60, Number(c.fps) || 60));
  state = Object.assign({}, state, {
    supported: true, protocol: av.protocol, reason: null,
    name: c.name || DEFAULTS.name, width: targetW, height: targetH, frames: 0, dropped: 0, error: null, running: true,
  });
  return openWindow(targetW, targetH, hks).then(() => snapshot());
}

/* Pencereyi açar ya da yeni boyuta ve hıza getirir. */
function openWindow(targetW, targetH, hks) {
  if (win && !win.isDestroyed()) {
    if (fitSize(win, targetW, targetH)) destroySender();
    try {
      win.webContents.setBackgroundThrottling(false);
      win.webContents.setFrameRate(frameRate());
      if (typeof win.webContents.startPainting === 'function' && (!win.webContents.isPainting || !win.webContents.isPainting())) {
        win.webContents.startPainting();
      }
    } catch {}
    if (typeof hks.onReady === 'function') {
      try { hks.onReady(win); } catch {}
    }
    return Promise.resolve();
  }

  /* Görselleştirici sayfası ekran kimliğine göre projeksiyon haritalaması
     okuyor. Ana ekranınki veriliyor: en tahmin edilebilir davranış,
     "ana ekranda gördüğünüz" demek. */
  let displayId = 0;
  try { displayId = screen.getPrimaryDisplay().id; } catch {}

  win = new BrowserWindow({
    show: false,
    width: targetW,
    height: targetH,
    enableLargerThanScreen: true,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload-visualizer.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      offscreen: { useSharedTexture: true },
      additionalArguments: ['--sv-display-id=' + displayId],
    },
  });

  fitSize(win, targetW, targetH);
  win.webContents.on('paint', onPaint);
  win.on('closed', () => {
    win = null;
    destroySender();
    state = Object.assign({}, state, { running: false });
  });
  try { win.webContents.setBackgroundThrottling(false); } catch {}
  win.webContents.setFrameRate(frameRate());
  if (typeof win.webContents.startPainting === 'function') {
    try { win.webContents.startPainting(); } catch {}
  }

  const w = win;
  w.webContents.on('did-finish-load', () => {
    if (win !== w) return;
    // Yüklenirken öteki çıkış açılıp boyutu değiştirmiş olabilir
    const [nowW, nowH] = windowSize();
    if (fitSize(win, nowW, nowH)) destroySender();
    if (typeof win.webContents.startPainting === 'function') {
      try { win.webContents.startPainting(); } catch {}
    }
    if (typeof hks.onReady === 'function') {
      try { hks.onReady(win); } catch {}
    }
    try { win.webContents.invalidate(); } catch {}
  });

  const p = win.loadFile(path.join(__dirname, '..', 'visualizer', 'index.html'));
  return p.catch((e) => {
    if (wanted) state = Object.assign({}, state, { error: e.message });
  });
}

function windowSize() {
  if (wanted || !camera) return [state.width || DEFAULTS.width, state.height || DEFAULTS.height];
  return [camera.width, camera.height];
}

/* Sanal kamera çıkışını bağlar (virtual-camera.js) ya da `null` ile söker. */
function setCamera(sink, hooks) {
  camera = sink || null;
  if (camera) return openWindow(...windowSize(), hooks || {});
  if (!wanted) return stop().then(() => {});
  applyRate();
  return Promise.resolve();
}

function stop() {
  wanted = false;
  destroySender();
  if (camera && win && !win.isDestroyed()) {
    // Pencere kameraya hizmet etmeyi sürdürür
    fitSize(win, camera.width, camera.height);
    applyRate();
  } else if (win && !win.isDestroyed()) {
    try {
      if (typeof win.webContents.stopPainting === 'function') win.webContents.stopPainting();
    } catch {}
    /* Dinleyici pencere yok olana kadar kalır. Erken sökülürse son paint'in
       dokusu serbest bırakılmaz; Electron o dokuyu çöp toplayınca kare
       havuzu tıkanır ve bir sonraki yayın donar. */
    const dying = win;
    win = null;
    dying.destroy();
  } else {
    win = null;
  }
  state = Object.assign({}, state, { running: false, frames: 0, dropped: 0, error: null });
  return Promise.resolve(snapshot());
}

/* Ana süreç yapılandırma ve ses karelerini buraya da yollasın diye. */
function window_() {
  return win && !win.isDestroyed() ? win : null;
}

function status() {
  if (state.supported === null) {
    const av = available();
    state = Object.assign({}, state, { supported: av.ok, protocol: av.protocol, reason: av.reason });
  }
  return snapshot();
}

/* Aynı makinedeki diğer gönderenler. Giriş katmanı layer-sources.js'te. */
function listSenders() {
  const b = loadBridge();
  if (!b) return [];
  try { return b.listSenders(); } catch { return []; }
}

module.exports = { start, stop, setCamera, applyRate, status, available, listSenders, window: window_, DEFAULTS, bridge: loadBridge, _fitSize: fitSize };
