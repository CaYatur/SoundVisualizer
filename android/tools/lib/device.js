/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* EMÜLATÖR / TELEFON YARDIMCILARI (Faz 0E ölçüm araçları).

   adb ile uygulamayı başlatır, WebView'in DevTools soketini bir TCP kapısına
   yönlendirir ve sayfaya Chrome DevTools Protocol ile bağlanır. Yalnız
   geliştirme sürümünde çalışır: WebView hata ayıklaması orada açık.

   Node 22+ gerekir (yerleşik WebSocket). */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const PKG = 'com.cayadev.visualizer';
const ORIGIN = 'https://appassets.androidplatform.net';

function sdkDir() {
  const cands = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    path.join(os.homedir(), 'Android', 'Sdk'), path.join(os.homedir(), 'Library', 'Android', 'sdk')];
  for (const c of cands) if (c && fs.existsSync(path.join(c, 'platform-tools'))) return c;
  throw new Error('Android SDK bulunamadı (ANDROID_HOME)');
}

function adbPath() {
  return path.join(sdkDir(), 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
}

function adb(args, opts) {
  return execFileSync(adbPath(), args, Object.assign({ encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, opts || {})).trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Uygulamayı (yeniden) başlatır; `page` yalnız geliştirme sürümünde dikkate alınır. */
async function launch(page) {
  /* Android'in tam ekran ilk kullanım uyarısı ekranın üst üçte birini kaplıyor ve
     siyah ekran ölçümünü bozuyordu (her şablon en az %32 aydınlık çıktı). Yalnız
     sınama cihazında: uyarı "görüldü" sayılır. */
  try { adb(['shell', 'settings', 'put', 'secure', 'immersive_mode_confirmations', 'confirmed']); } catch { /* eski sürüm */ }
  adb(['shell', 'am', 'force-stop', PKG]);
  const args = ['shell', 'am', 'start', '-W', '-n', PKG + '/.MainActivity'];
  if (page) args.push('-e', 'page', page);
  adb(args);
  for (let i = 0; i < 50; i++) {
    const pid = pidOf();
    if (pid && devtoolsSocket(pid)) return pid;
    await sleep(200);
  }
  throw new Error('uygulama ya da DevTools soketi açılmadı');
}

function pidOf() {
  try { return adb(['shell', 'pidof', PKG]).split(/\s+/)[0] || null; } catch { return null; }
}

function devtoolsSocket(pid) {
  const unix = adb(['shell', 'cat', '/proc/net/unix']);
  const name = 'webview_devtools_remote_' + pid;
  return unix.includes('@' + name) ? name : null;
}

/** Sayfaya CDP bağlantısı; `evaluate`, `screenshot`, `logs` ve `close` döner.
    `notId`: bu kimlikteki sayfa atlanır (çizim süreci çöktükten sonra ölü hedef
    bir süre listede kalıyor; yeniden kurulan sayfa yeni kimlikle gelir). */
async function connect(pid, notId, opts) {
  const sock = devtoolsSocket(pid || pidOf());
  if (!sock) throw new Error('DevTools soketi yok (geliştirme sürümü mü?)');
  const port = adb(['forward', 'tcp:0', 'localabstract:' + sock]);
  let page = null;
  for (let i = 0; i < 50 && !page; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
      page = list.find((p) => p.type === 'page' && String(p.url).startsWith(ORIGIN) && p.id !== notId && (/[?&]svSolo=(\w+)/.exec(p.url) || [])[1] === (opts || {}).solo && /[?&]svOut=1/.test(p.url) === !!(opts && (opts.output || opts.solo)));
    } catch { /* henüz hazır değil */ }
    if (!page) await sleep(200);
  }
  if (!page) throw new Error('sayfa bulunamadı');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('CDP bağlanamadı')); });
  let id = 0;
  const waiting = new Map();
  const logs = [];
  const handlers = new Map(); // CDP olayı adı → dinleyiciler (ör. Tracing.tracingComplete)
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); return; }
    if (m.method && handlers.has(m.method)) for (const cb of handlers.get(m.method)) cb(m.params);
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
      logs.push(m.params.type + ': ' + m.params.args.map((a) => (a.value !== undefined ? a.value : a.description)).join(' '));
    } else if (m.method === 'Log.entryAdded' && (m.params.entry.level === 'error' || m.params.entry.level === 'warning')) {
      logs.push('browser-' + m.params.entry.level + ': ' + m.params.entry.text + (m.params.entry.url ? ' [' + m.params.entry.url + ']' : ''));
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      logs.push('exception: ' + ((d.exception && d.exception.description) || d.text));
    }
  };
  const call = (method, params) => new Promise((resolve, reject) => {
    const i = ++id;
    waiting.set(i, (m) => (m.error ? reject(new Error(method + ': ' + m.error.message)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await call('Runtime.enable');
  await call('Page.enable');
  // Tarayıcının kendi uyarıları (ör. "Too many active WebGL contexts") burada gelir
  await call('Log.enable');
  /* Karşılama ve tur temiz kurulumda ekranın üstünde açılıyor, yoklamanın dokunuşlarını yutuyordu.
     Kabuk sayfasında "görüldü" yazılır, açıksa Atla'ya basılır (blank ve dışa aktarma sayfasında yok). */
  if (!(opts && opts.keepOnboarding)) await call('Runtime.evaluate', { awaitPromise: true, timeout: 15000, expression: `(async () => {
    for (let i = 0; i < 60 && !(window.SVShell && window.SVShellOnboarding && window.SVShell.state().ready); i++) { if (i === 10 && !window.SVShell) return; await new Promise((r) => setTimeout(r, 100)); }
    const O = window.SVShellOnboarding; const C = window.SVAndroid && window.SVAndroid.config; if (!O || !C) return;
    const st = O._state(); if (st.welcome === 'done' && st.tour === 'done' && !O.isOpen()) return;
    await new Promise((r) => setTimeout(r, 1200));
    for (let i = 0; i < 3 && O.isOpen(); i++) { const b = document.querySelector('#sv-shell [data-onb="skip"], #sv-shell .onb-bubble .btn'); if (b) b.click(); await new Promise((r) => setTimeout(r, 300)); }
    const local = C.local ? C.local() : C.get();
    (C.patchLocal || C.patch)({ ui: window.SVOnboardingRules.withState(local.ui, 'onboardingMobile', { welcome: 'done', tour: 'done' }) });
  })()` });
  return {
    port,
    id: page.id,
    url: page.url,
    logs,
    call,
    /** CDP olayını dinle: on('Tracing.tracingComplete', (params) => …) */
    on(method, cb) { if (!handlers.has(method)) handlers.set(method, []); handlers.get(method).push(cb); },
    async evaluate(expression) {
      const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 120000 });
      if (r.exceptionDetails) throw new Error('sayfada hata: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
      return r.result.value;
    },
    async screenshot(scale) {
      const m = await call('Page.getLayoutMetrics');
      const v = m.cssLayoutViewport || m.layoutViewport;
      const r = await call('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: v.clientWidth, height: v.clientHeight, scale: scale || 0.125 },
      });
      return Buffer.from(r.data, 'base64');
    },
    close() {
      try { ws.close(); } catch { /* kapanıyor */ }
      try { adb(['forward', '--remove', 'tcp:' + port]); } catch { /* yok */ }
    },
  };
}

/** Cihaz ekranının PNG görüntüsü (adb screencap). DevTools ekran görüntüsü WebView'de
    WebGL tuvallerini içermiyor (ölçüldü: her şablon siyah çıktı); bu, kullanıcının
    gördüğünün aynısı. */
function screencap() {
  return execFileSync(adbPath(), ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 });
}

/* BİLDİRİM ERİŞİMİ. Dinleyici hizmeti kapalı kurulur (Play Protect, #1334) ve sistem kapalı
   hizmete erişim vermez; uygulama onu "Erişim ver"e dokunulunca açar. Burada da önce o yol. */
async function allowListener() {
  const page = await connect(await launch());
  try { await page.evaluate("window.SVAndroid.nowPlaying.openAccess().then(() => 1, () => 0)"); await sleep(900); } finally { page.close(); }
  adb(['shell', 'input', 'keyevent', 'KEYCODE_BACK']);
  adb(['shell', 'cmd', 'notification', 'allow_listener', PKG + '/' + PKG + '.media.NowPlayingService']);
  await sleep(500);
}

module.exports = { PKG, ORIGIN, sdkDir, adb, adbPath, launch, pidOf, devtoolsSocket, connect, sleep, screencap, allowListener };
