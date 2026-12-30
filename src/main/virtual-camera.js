/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sanal kamera (yalnız Windows 10 ve 11).
 *
 * Görüntüyü Zoom, Discord, Teams, tarayıcı ve OBS'in kamera listesine koyar.
 * Üç parça var:
 *   - bu modül: kurulum, kayıt, durum;
 *   - virtual_camera.node: GPU dokusunu NV12'ye çevirip ortak alana yazar;
 *   - svcam64/32.dll: kamerayı AÇAN uygulamaya yüklenen DirectShow kaynağı.
 *
 * YÖNETİCİ İZNİ YOK: kayıt kullanıcı bazında (HKCU). DLL kurulum klasöründen
 * değil, kullanıcı verisindeki içerik özetli bir klasörden kaydedilir:
 * taşınabilir sürüm her açılışta geçici klasöre açılıyor, kurulu sürümde de
 * kamerayı kullanan uygulama dosyayı kilitleyip güncellemeyi durdururdu.
 *
 * Kapatınca kayıt silinir ve kamera listeden çıkar. Uygulama kapanınca kayıt
 * durur: alıcının kamera seçimi bozulmaz, bekleme karesi görünür.
 *
 * Görüntüyü texture-share.js'in gizli penceresi üretir. Kamerayı kullanan
 * yokken kare çevrilmez ve pencere saniyede birkaç kareye iner. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NAME = 'CaYaDev SoundVisualizer';
const DEFAULTS = Object.freeze({ width: 1280, height: 720, fps: 30, flipX: false, flipY: false });
const SIZES = Object.freeze([[1280, 720], [1920, 1080], [640, 360], [640, 480], [720, 1280], [1080, 1920]]);
const BEAT_MS = 500;
const DLLS = ['svcam64.dll', 'svcam32.dll'];

let addon = null;
let addonError = null;
let tried = false;
let timer = null;
let busy = null;
let due = 0; // sıradaki karenin anı (ms)
let onChange = null;
let state = blank();

function blank() {
  return { running: false, supported: null, reason: null, inUse: false, name: NAME, width: 0, height: 0, fps: 0, frames: 0, dropped: 0, error: null };
}

/* Ayarlar içe aktarmadan, telefondan ya da eski dosyadan gelebilir. */
function normalize(c) {
  const v = c && typeof c === 'object' ? c : {};
  const w = Number(v.width), h = Number(v.height);
  const ok = SIZES.some((s) => s[0] === w && s[1] === h);
  const fps = Math.round(Number(v.fps));
  return {
    width: ok ? w : DEFAULTS.width,
    height: ok ? h : DEFAULTS.height,
    fps: Number.isFinite(fps) && fps > 0 ? Math.max(10, Math.min(60, fps)) : DEFAULTS.fps,
    flipX: v.flipX === true,
    flipY: v.flipY === true,
  };
}

function findFile(name) {
  const list = [
    path.join(process.resourcesPath || '', 'runtime', 'virtual-camera', name),
    path.join(__dirname, '..', '..', 'native', 'virtual-camera', 'build', 'Release', name),
  ];
  return list.find((f) => fs.existsSync(f)) || null;
}

function load() {
  if (tried) return addon;
  tried = true;
  if (process.platform !== 'win32') { addonError = 'UNSUPPORTED_PLATFORM'; return null; }
  const file = findFile('virtual_camera.node');
  if (!file || !findFile(DLLS[0])) { addonError = 'NATIVE_MISSING'; return null; }
  try { addon = require(file); } catch { addonError = 'NATIVE_MISSING'; addon = null; }
  return addon;
}

function available() {
  return load() ? { ok: true, reason: null } : { ok: false, reason: addonError };
}

/* DLL'leri içerik özetli klasöre koyar; yolları döndürür. */
function installFiles(userData) {
  const src = DLLS.map(findFile);
  const data = src.map((f) => (f ? fs.readFileSync(f) : null));
  const hash = crypto.createHash('sha256');
  for (const d of data) if (d) hash.update(d);
  const base = path.join(userData, 'virtual-camera');
  const id = hash.digest('hex').slice(0, 16);
  const dir = path.join(base, id);
  fs.mkdirSync(dir, { recursive: true });
  const out = data.map((d, i) => {
    if (!d) return '';
    const to = path.join(dir, DLLS[i]);
    let same = false;
    try { same = fs.readFileSync(to).equals(d); } catch { /* yok */ }
    if (!same) {
      const tmp = to + '.' + process.pid + '.tmp';
      fs.writeFileSync(tmp, d);
      fs.renameSync(tmp, to);
    }
    return to;
  });
  // Eski sürümün klasörleri: kullanan varsa dosya kilitlidir, sonraki açılışa kalır
  try {
    for (const n of fs.readdirSync(base)) {
      if (n !== id && /^[0-9a-f]{16}$/.test(n)) { try { fs.rmSync(path.join(base, n), { recursive: true }); } catch { /* kilitli */ } }
    }
  } catch { /* okunamadı */ }
  return out;
}

function set(patch) {
  const before = JSON.stringify([state.running, state.inUse, state.error, state.supported, state.reason]);
  state = Object.assign({}, state, patch);
  if (onChange && JSON.stringify([state.running, state.inUse, state.error, state.supported, state.reason]) !== before) {
    try { onChange(status()); } catch { /* panel kapalı */ }
  }
}

function beat() {
  if (!addon || !state.running) return;
  set({ inUse: !!addon.beat() });
}

let turn = 0; // son istek kazanır: start beklerken gelen stop kamerayı açık bırakmasın

/* Açar ya da ayarı değiştirir. Hata atmaz; sonuç durumdadır. */
async function start(cfg, opts) {
  const o = opts || {};
  if (o.onChange) onChange = o.onChange;
  const av = available();
  if (!av.ok) { set({ running: false, supported: false, reason: av.reason }); return status(); }
  const my = ++turn;
  if (busy) await busy;
  if (my !== turn) return status();
  const c = normalize(cfg);
  if (!state.running) {
    try {
      const [d64, d32] = installFiles(o.userData);
      const now = addon.registered();
      const err = now[0] === d64 && now[1] === d32 ? '' : addon.register(d64, d32);
      if (err) { set({ supported: true, error: err }); return status(); }
    } catch (e) { set({ supported: true, error: 'INSTALL:' + (e.code || e.message) }); return status(); }
  }
  const err = addon.open(c.width, c.height, c.fps, c.flipX, c.flipY);
  if (err) { set({ supported: true, running: false, error: err }); return status(); }
  set(Object.assign({ running: true, supported: true, reason: null, error: null, frames: state.running ? state.frames : 0, dropped: 0 }, c));
  if (!timer) { timer = setInterval(beat, BEAT_MS); if (timer.unref) timer.unref(); }
  beat();
  return status();
}

/* unregister: kullanıcı özelliği kapattı; kamera listeden çıkar. */
async function stop(opts) {
  const drop = !!(opts && opts.unregister);
  turn++;
  if (timer) { clearInterval(timer); timer = null; }
  const was = state.running;
  set({ running: false, inUse: false, error: null, frames: 0, dropped: 0 });
  if (!was && !drop) return status();
  if (busy) await busy;
  // Beklerken yeniden açıldıysa ona dokunma
  if (state.running || !load()) return status();
  addon.close();
  if (drop) {
    const now = addon.registered();
    if (now[0] || now[1]) { const err = addon.unregister(); if (err) set({ error: err }); }
  }
  return status();
}

/* Bu kare çevrilsin mi? Kullanan yoksa, önceki kare sürüyorsa ya da kare
   hızına göre erkense hayır. */
function wants(now) {
  if (!state.running || !state.inUse || busy) return false;
  const t = now === undefined ? Date.now() : now;
  /* Sabit takvim: pencerenin kareleri birkaç ms oynuyor; "son kareden beri"
     ölçütü erken geleni atlayıp hızı 30'dan 26'ya düşürüyordu (ölçüldü). */
  const step = 1000 / state.fps;
  if (t < due - step / 4) return false;
  due = t - due > step ? t + step : due + step; // geri kalındıysa yetişmeye çalışma
  return true;
}

/* Paylaşılan doku tanıtıcısını kameraya yazar. Çözülene kadar doku
   BIRAKILMAMALI (texture-share.js onPaint). */
function push(ntHandle) {
  const p = addon.push(ntHandle).then((err) => {
    if (busy === p) busy = null;
    if (err) set({ dropped: state.dropped + 1, error: state.running ? err : null });
    else set({ frames: state.frames + 1, error: null });
  }, (e) => { if (busy === p) busy = null; set({ dropped: state.dropped + 1, error: String(e && e.message) }); });
  busy = p;
  return p;
}

function status() {
  if (state.supported === null) {
    const av = available();
    state = Object.assign({}, state, { supported: av.ok, reason: av.reason });
  }
  return Object.assign({}, state);
}

module.exports = { start, stop, status, available, wants, push, normalize, installFiles, NAME, DEFAULTS, SIZES };
