/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ANDROID TV: kumanda, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-tv.js [görüntülerin yazılacağı klasör]
   TV görüntüsü kurulu değilse telefon emülatörü 1920x1080 yatay ekrana ve TV düzenine
   (`--ez forceTv true`) alınır, sonunda eski hâline döner. Tuşlar kumandanın tuşlarıdır. */
const fs = require('fs');
const path = require('path');
const D = require('./lib/device');
const { sleep, adb } = D;
const out = process.argv[2];
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await fn()) return true; } catch { /* sayfa yükleniyor */ } await sleep(200); } return false; };
const shot = (n) => { if (out) fs.writeFileSync(path.join(out, n + '.png'), D.screencap()); };
const KEY = { up: 19, down: 20, left: 21, right: 22, ok: 23, back: 4 };
const isTv = /leanback/.test(adb(['shell', 'pm', 'list', 'features']));
const restore = () => { if (!isTv) { adb(['shell', 'wm', 'size', 'reset']); adb(['shell', 'wm', 'density', 'reset']); } };

(async () => {
  if (!isTv) { adb(['shell', 'wm', 'size', '1920x1080']); adb(['shell', 'wm', 'density', '320']); }
  adb(['shell', 'am', 'force-stop', D.PKG]);
  check('TV başlatıcısı uygulamayı görüyor', adb(['shell', 'cmd', 'package', 'query-activities', '--brief', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LEANBACK_LAUNCHER']).includes(D.PKG));
  adb(['shell', 'am', 'start', '-W', '-n', D.PKG + '/.MainActivity', '--ez', 'forceTv', 'true']);
  const a = await D.connect(D.pidOf());
  await until(() => a.evaluate('SVShell.state().ready && document.getElementById("sv-shell").classList.contains("keys")'), 25000);
  const key = async (k, n) => { for (let i = 0; i < (n || 1); i++) { adb(['shell', 'input', 'keyevent', String(KEY[k])]); await sleep(120); } };
  const at = () => a.evaluate('(() => { const e = document.activeElement; if (!e || e === document.body) return null; const r = e.getBoundingClientRect(); return { t: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30), tag: e.tagName, type: e.type || "", tab: e.dataset.tab || "", sheet: !!e.closest(".sheet"), seen: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 }; })()');
  const st = () => a.evaluate('SVShell.state()');

  const f0 = await at();
  check('açılışta odak var', !!f0, f0);
  const pad = await a.evaluate('(() => { const r = document.querySelector("#sv-shell .nav").getBoundingClientRect(); const h = document.querySelector("#sv-shell .hud").getBoundingClientRect(); return [Math.round(r.left), Math.round(h.top), Math.round(innerWidth - h.right)]; })()');
  check('kenar payı bırakılmış', pad[0] >= 48 && pad[1] >= 27 && pad[2] >= 48, pad);
  shot('tv-home');

  // Sol raydan her sekmeye
  await key('left', 6);
  check('sola gidince gezinme rayı', !!(await at()).tab, await at());
  await a.evaluate('(() => { document.querySelector(\'#sv-shell .nav [data-tab="scene"]\').focus(); return 1; })()');
  for (const id of ['layers', 'library', 'audio', 'settings']) {
    await key('down');
    check('aşağı: ' + id, (await at()).tab === id, await at());
  }
  await key('ok');
  check('Tamam sayfayı açıyor, odak içine giriyor', await until(async () => (await st()).sheet && (await at() || {}).sheet, 4000), await at());
  shot('tv-settings');
  // Uzun sayfanın sonuna kadar: odak hep görünür yerde
  let hidden = 0;
  const seen = new Set();
  for (let i = 0; i < 22; i++) { await key('down'); const f = await at(); if (f) { seen.add(f.t); if (!f.seen || !f.sheet) hidden++; } else hidden++; }
  check('sayfada aşağı gezinirken odak görünür ve içeride', hidden === 0 && seen.size > 6, { hidden, seen: seen.size });
  await key('back');
  check('geri sayfayı kapatıyor', await until(async () => !(await st()).sheet, 3000));
  check('odak sayfayı açan düğmeye döndü', await until(async () => ((await at()) || {}).tab === 'settings', 2000), await at());

  // Kitaplık: bir şablon uygula
  await a.evaluate('(() => { document.querySelector(\'#sv-shell .nav [data-tab="library"]\').focus(); return 1; })()');
  await key('ok');
  await until(async () => ((await at()) || {}).sheet, 5000);
  await key('down', 3);
  shot('tv-library');
  const layers = 'JSON.stringify(SVAndroid.config.get().layers)';
  const l0 = await a.evaluate(layers);
  await key('ok');
  check('kitaplıktan seçim sahneyi değiştirdi', await until(async () => (await a.evaluate(layers)) !== l0, 4000), await at());
  check('seçimden sonra odak kaybolmadı', await until(async () => ((await at()) || {}).sheet, 2000), await at());
  for (let i = 0; i < 4 && (await st()).sheet; i++) { await key('back'); await sleep(300); }

  // Katmanlar: sıralama ve kaydırıcı
  await a.evaluate('(() => { document.querySelector(\'#sv-shell .nav [data-tab="layers"]\').focus(); return 1; })()');
  await key('ok');
  await until(async () => ((await at()) || {}).sheet, 5000);
  const ids = 'JSON.stringify(SVAndroid.config.get().layers.map((l) => l.id))';
  const i0 = await a.evaluate(ids);
  await a.evaluate('(() => { const g = document.querySelector("#sv-shell .grip"); g.tabIndex = -1; g.focus(); return 1; })()');
  await key('ok'); await key('down'); await sleep(300); await key('ok');
  check('tutamaçla sıralama', (await a.evaluate(ids)) !== i0 || JSON.parse(i0).length < 2, JSON.parse(i0).length);
  await a.evaluate('(() => { document.querySelector("#sv-shell .sheet .row button").focus(); return 1; })()');
  await key('ok'); await sleep(700);
  const range = await a.evaluate('(() => { const r = [...document.querySelectorAll("#sv-shell .sheet input[type=range]")].find((e) => e.offsetParent); if (!r) return null; r.focus(); return r.value; })()');
  if (range !== null) {
    await key('left', 2);
    check('kaydırıcı sola gidiyor', await a.evaluate(`document.activeElement.type === 'range' && document.activeElement.value !== '${range}'`), range);
  }
  shot('tv-layer');
  for (let i = 0; i < 5 && (await st()).sheet; i++) { await key('back'); await sleep(300); }

  // Karşılama: kutunun içinde gezinilir, ilk seçenek odakta
  await a.evaluate('(() => { const c = SVAndroid.config.local(); SVAndroid.config.patchLocal({ ui: SVOnboardingRules.withState(c.ui, "onboardingMobile", { welcome: "pending", tour: "pending" }) }); return 1; })()');
  await sleep(1500);
  await a.evaluate('(() => { location.reload(); return 1; })()');
  await sleep(2500);
  check('karşılama açıldı, ilk seçenek odakta', await until(() => a.evaluate('!!(document.activeElement && document.activeElement.dataset.choice)'), 15000), await at());
  shot('tv-welcome');
  await key('down', 4);
  check('odak kutunun dışına çıkmıyor', await a.evaluate('!!document.activeElement.closest(".onb-scrim")'), await at());
  await a.evaluate('(() => { document.querySelector(\'[data-choice="demo"]\').focus(); return 1; })()');
  await key('ok');
  check('tur başladı, odak balonda', await until(() => a.evaluate('!!(document.activeElement && document.activeElement.closest(".onb-tour"))'), 6000), await at());
  shot('tv-tour');
  for (let i = 0; i < 10 && await a.evaluate('SVShellOnboarding.isOpen()'); i++) { await key('ok'); await sleep(350); }
  check('tur kumandayla bitiyor', !(await a.evaluate('SVShellOnboarding.isOpen()')));
  for (let i = 0; i < 4 && (await st()).sheet; i++) { await key('back'); await sleep(300); }

  // Gizlenme ve geri gelme
  check('15 saniyede denetimler gizleniyor', await until(async () => (await st()).fullscreen, 20000));
  const l1 = await a.evaluate(layers);
  await key('ok');
  check('ilk tuş yalnız denetimleri getiriyor', !(await st()).fullscreen && !(await st()).sheet && (await a.evaluate(layers)) === l1);
  check('odak geri geldi', !!(await at()), await at());
  await key('back');
  await sleep(1200);
  check('geri tuşu uygulamadan çıkıyor', !/com\.cayadev\.visualizer\/\.MainActivity/.test((adb(['shell', 'dumpsys', 'activity', 'activities']).match(/ResumedActivity.*/) || [''])[0]));
  check('sayfada hata yok', !a.logs.some((l) => /exception/.test(l)), a.logs.filter((l) => /exception/.test(l)).slice(0, 3));
  restore();
  console.log(bad ? 'SONUÇ: ' + bad + ' hata' : 'SONUÇ: temiz');
  process.exit(bad ? 1 : 0);
})().catch((e) => { try { restore(); } catch { /* cihaz yok */ } console.error(String((e && e.stack) || e)); process.exit(1); });
