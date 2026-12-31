/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNEDE DOKUNMA, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-touch.js [görüntülerin yazılacağı klasör]
   Parmaklar DevTools'un dokunma girdisiyle verilir (iki parmak `adb input` ile olmuyor).
   İkincil ekran benzetimi takılıp çıkarılır. */
const fs = require('fs');
const path = require('path');
const D = require('./lib/device');
const { sleep } = D;
const out = process.argv[2];
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const plug = (v) => D.adb(['shell', 'settings', 'put', 'global', 'overlay_display_devices', v]);
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await fn()) return true; } catch { /* sayfa yükleniyor */ } await sleep(200); } return false; };
const shot = (n) => { if (out) fs.writeFileSync(path.join(out, n + '.png'), D.screencap()); };

(async () => {
  plug('null');
  const pid = await D.launch();
  const a = await D.connect(pid);
  await until(() => a.evaluate('SVShell.state().ready'), 20000);
  const { w, h } = await a.evaluate('({ w: innerWidth, h: innerHeight })');
  const touch = (type, pts, at) => a.call('Input.dispatchTouchEvent', { type, timestamp: at, touchPoints: pts.map((p, i) => ({ x: p[0] * w, y: p[1] * h, id: i })) });
  // Damgalı: yavaş emülatörde iki dokunuşun arası uzayıp çift dokunuş sayılmıyordu
  const tap = async (x, y, at) => { await touch('touchStart', [[x, y]], at); await touch('touchEnd', [], at && at + 0.03); };
  const view = () => a.evaluate('SVShellTouch.view()');
  const css = (pg) => (pg || a).evaluate('document.getElementById("stage").style.transform');
  const ink = (pg) => (pg || a).evaluate('(() => { const c = document.getElementById("sv-touch"); if (!c) return 0; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()');
  const draw = async (hold) => { await touch('touchStart', [[0.2, 0.35]]); for (let i = 1; i <= 24; i++) { await touch('touchMove', [[0.2 + i * 0.025, 0.35 + Math.sin(i / 4) * 0.08]]); await sleep(12); } if (hold) await hold(); await touch('touchEnd', []); };
  const pinch = async () => { await touch('touchStart', [[0.4, 0.4]]); await touch('touchStart', [[0.4, 0.4], [0.6, 0.4]]); for (let i = 1; i <= 12; i++) await touch('touchMove', [[0.4 - i * 0.012, 0.4 - i * 0.008], [0.6 + i * 0.012, 0.4 + i * 0.008]]); await touch('touchEnd', []); await sleep(500); };

  await draw(async () => { check('tek parmak çizgi çiziyor', (await ink()) > 500, await ink());
    check('hâlesi renkli', await a.evaluate('(() => { const c = document.getElementById("sv-touch"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 60 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) n++; return n > 200; })()'));
    shot('touch-draw');
  });

  check('çizgi sönüp tuval kalkıyor', await until(async () => !(await a.evaluate('!!document.getElementById("sv-touch")')), 5000));
  check('çizim görünümü değiştirmedi', (await css()) === '');

  await pinch();
  const v = await view();
  check('iki parmak yakınlaştırıp döndürüyor', v.s > 1.5 && Math.abs(v.a) > 0.1, v);
  check('sahneye uygulandı', /rotate/.test(await css()), await css());
  check('sıfırlama düğmesi göründü', await a.evaluate('!document.querySelector(".view-chip").hidden'));
  shot('touch-pinch');
  const s0t = Date.now() / 1000;
  await tap(0.5, 0.4, s0t); await tap(0.5, 0.4, s0t + 0.15);
  check('çift dokunuş sıfırlıyor', await until(async () => (await css()) === '', 2000), await css());
  check('düğme gizlendi', await a.evaluate('document.querySelector(".view-chip").hidden'));

  const full = () => a.evaluate('SVShell.state().fullscreen');
  await a.evaluate('(() => { SVShell.fullscreen(true); return 1; })()');
  await draw(); await pinch();
  check('tam ekranda çizim ve iki parmak çıkarmıyor', await full());
  shot('touch-fullscreen');
  await tap(0.5, 0.4);
  check('kısa dokunuş tam ekrandan çıkarıyor', !(await full()));

  await a.evaluate('(() => { SVShell.open("settings"); return 1; })()');
  await sleep(700);
  const s0 = JSON.stringify(await view());
  const box = await a.evaluate('(() => { const r = document.querySelector("#sv-shell .sheet").getBoundingClientRect(); return { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }; })()');
  await touch('touchStart', [[box.x, box.y]]); for (let i = 1; i < 8; i++) await touch('touchMove', [[box.x, box.y - i * 0.02]]); await touch('touchEnd', []);
  check('sayfayı kaydırmak çizmiyor', (await ink()) === 0 && JSON.stringify(await view()) === s0);
  await a.evaluate('(() => { SVShell.close(); return 1; })()');

  // TV: açılınca eğik görünüm, sonra çizgi de orada
  plug('1280x720/240');
  await until(() => a.evaluate('SVAndroid.output.get().displays.length === 1'), 10000);
  await a.evaluate('SVAndroid.output.open()');
  const b = await D.connect(pid, null, { output: true, keepOnboarding: true });
  check('TV görünümü aldı', await until(async () => /rotate/.test(await css(b)), 20000), await css(b));
  await draw(async () => check('TV çizgiyi çiziyor', await until(async () => (await ink(b)) > 300, 1500), await ink(b)));
  check('telefonda ikinci kez çizilmiyor', (await ink()) === 0);
  await a.evaluate('SVAndroid.output.close()');
  plug('null');
  check('TV kapanınca görünüm telefonda sürüyor', /rotate/.test(await css()));

  await a.evaluate('(() => { SVShellTouch.enable(false); return 1; })()');
  check('kapatınca görünüm sıfırlanıyor', await until(async () => (await css()) === '', 3000));
  await draw(async () => check('kapalıyken çizmiyor', (await ink()) === 0));
  await a.evaluate('(() => { SVShellTouch.enable(true); return 1; })()');
  check('sayfada hata yok', !a.logs.some((l) => /exception/.test(l)), a.logs.filter((l) => /exception/.test(l)).slice(0, 3));
  console.log(bad ? 'SONUÇ: ' + bad + ' hata' : 'SONUÇ: temiz');
  process.exit(bad ? 1 : 0);
})().catch((e) => { try { plug('null'); } catch { /* cihaz yok */ } console.error(String((e && e.stack) || e)); process.exit(1); });
