/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TV / PROJEKTÖR ÇIKIŞI, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-output.js [--quick] [görüntülerin yazılacağı klasör]
   --quick: ses, tam ekran ve arka plan bölümleri atlanır

   İkinci ekran Android'in "ikincil ekran benzetimi" ile takılıp çıkarılır. TV'nin
   görüntüsüne sayfanın kendi yakalamasından değil PixelCopy resminden bakılır:
   DevTools yakalaması ikinci ekrandaki sayfada bembeyaz dönüyor. */
const fs = require('fs');
const path = require('path');
const D = require('./lib/device');
const sleep = D.sleep;
const quick = process.argv.includes('--quick');
const out = process.argv.slice(2).find((v) => v !== '--quick');
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const plug = (v) => D.adb(['shell', 'settings', 'put', 'global', 'overlay_display_devices', v]);
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await fn()) return true; } catch { /* sayfa yükleniyor */ } await sleep(300); } return false; };
const tv = (pid) => D.connect(pid, null, { output: true, keepOnboarding: true });
const LAYERS = 'JSON.stringify(((window.SVStage.stack().prevCfg || {}).layers || []).map((l) => l.id))';
/* Küçük resimde siyah olmayan nokta oranı */
const LIT = `(async () => { const i = document.getElementById('sv-out-shot'); if (!i || i.hidden || !i.naturalWidth) return -1;
  const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 64, 36);
  const d = g.getImageData(0, 0, 64, 36).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] + d[k + 1] + d[k + 2] > 40) n++; return n / 2304; })()`;

(async () => {
  plug('null');
  let pid = await D.launch();
  const a = await D.connect(pid);
  await sleep(1500);
  const before = await a.evaluate('JSON.stringify(SVAndroid.config.get().layers)');
  check('ekran yokken liste boş', (await a.evaluate('SVAndroid.output.get().displays.length')) === 0);
  plug('1280x720/240');
  check('takılan ekran bildirildi', await until(() => a.evaluate('SVAndroid.output.get().displays.length === 1'), 8000));

  // Geç açılış: çalan parça, gösteri saati ve anlık efekt TV açılmadan ÖNCE verilir
  await a.evaluate(`(() => { SVAndroid.showClock({ epoch: Date.now() - 42000, running: true, playing: true, time: 0, offset: 0, rate: 1 }); return 1; })()`);
  await a.evaluate('SVAndroid.output.open()');
  let b = await tv(pid);
  const ids = await a.evaluate('JSON.stringify(SVAndroid.config.get().layers.map((l) => l.id))');
  check('TV aynı katmanları çiziyor', await until(async () => (await b.evaluate(LAYERS)) === ids, 15000), await b.evaluate(LAYERS));
  check('TV sayfasında arayüz yok', await b.evaluate('!document.getElementById("sv-shell") && !window.SVShell && !window.SVMobileVJ'));
  check('telefon sahneyi bıraktı', await until(() => a.evaluate('SVStage.stack().entries.length === 0'), 8000));
  check('TV ayar yazamaz', /not-allowed/.test(await b.evaluate('__svHost.request("storeWrite", { files: {} }).then(() => "yazdı", (e) => String(e.message))')));
  check('TV görüntüsü telefonda', await until(async () => (await a.evaluate(LIT)) > 0.3, 15000), await a.evaluate(LIT));

  if (!quick) {
  // Değişiklik: kaydırıcı sürükler gibi yama, büyük resimli bir ayarla
  const cost = await a.evaluate(`(async () => {
    const big = 'data:image/png;base64,' + 'A'.repeat(1500000);
    const base = SVAndroid.config.get().images || {};
    const t = performance.now(); let worst = 0;
    for (let i = 0; i < 20; i++) { const s = performance.now(); SVAndroid.config.patch({ images: Object.assign({}, base, { _probe: big, _n: i }) }); worst = Math.max(worst, performance.now() - s); await new Promise((r) => setTimeout(r, 30)); }
    return { ms: Math.round(performance.now() - t), worst: Math.round(worst) }; })()`);
  const nth = 'JSON.stringify([((SVStage.stack().prevCfg || {}).images || {})._n, performance.now() | 0])';
  check('1,5 MB ayarla 20 hızlı değişiklik ulaştı', await until(async () => JSON.parse(await b.evaluate(nth))[0] === 19, 20000), cost);
  await a.evaluate('(() => { const i = Object.assign({}, SVAndroid.config.get().images); delete i._probe; delete i._n; SVAndroid.config.patch({ images: i }); return 1; })()');

  // Çizelge sesi: telefon sayfasında üretilir, TV'ye kare olarak gider
  const energy = '(() => { window.__p = window.__p || (window.api.onNativeAudio((f) => { window.__e = f.time.reduce((x, y) => Math.max(x, Math.abs(y - 128)), 0); }), 1); return window.__e || 0; })()';
  await b.evaluate(energy);
  await a.evaluate(`(async () => { SVAndroid.audio.timeline(true); const s = new Float32Array(2048); for (let i = 0; i < 2048; i++) s[i] = Math.sin(i / 9) * 0.9;
    for (let i = 0; i < 40; i++) { SVAndroid.audio.timelinePcm(s, 48000); await new Promise((r) => setTimeout(r, 25)); } return 1; })()`);
  check('çizelgenin sesi TV\'de', (await b.evaluate(energy)) > 90, await b.evaluate(energy));
  await a.evaluate('(async () => { const s = new Float32Array(4096); for (let i = 0; i < 4; i++) SVAndroid.audio.timelinePcm(s, 48000); return 1; })()');
  await sleep(1500);
  check('çizelge susunca TV demo sese dönmüyor', (await b.evaluate(energy)) < 6, await b.evaluate(energy));
  await a.evaluate('(() => { SVAndroid.audio.timeline(false); return 1; })()');
  check('kaynak bırakılınca ikisi de demo', await until(async () => (await b.evaluate(energy)) > 6, 5000));

  // Tam ekran ve küçük pencere: kabuk gizliyken TV'nin resmi kalır
  await a.evaluate('(() => { SVShell.fullscreen(true); return 1; })()');
  await sleep(800);
  if (out) fs.writeFileSync(path.join(out, 'output-fullscreen.png'), D.screencap());
  check('tam ekranda TV\'nin resmi görünüyor', await a.evaluate('(() => { const r = document.getElementById("sv-out-shot").getBoundingClientRect(); return Math.abs(r.width - innerWidth) < 1 && getComputedStyle(document.getElementById("sv-out-shot")).display !== "none"; })()'));
  await a.evaluate('(() => { SVShell.fullscreen(false); return 1; })()');

  // Uygulama arkada: TV sürer ve telefondan yönetilir
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
  await sleep(15000);
  const t1 = await b.evaluate('__svHost.state.audioFrames');
  await a.evaluate('(() => { SVAndroid.config.patch({ theme: Object.assign({}, SVAndroid.config.get().theme, { _probe: 7 }) }); return 1; })()');
  await sleep(2000);
  const t2 = await b.evaluate('__svHost.state.audioFrames');
  check('arka planda TV akıyor', t2 - t1 > 10 && (await b.evaluate('document.visibilityState')) === 'visible', [t1, t2]);
  check('arka planda değişiklik TV\'ye gidiyor', (await b.evaluate('((SVStage.stack().prevCfg || {}).theme || {})._probe')) === 7);
  D.adb(['shell', 'am', 'start', '-n', D.PKG + '/.MainActivity']);
  await sleep(1500);
  await a.evaluate('(() => { const t = Object.assign({}, SVAndroid.config.get().theme); delete t._probe; SVAndroid.config.patch({ theme: t }); return 1; })()');
  }

  // WebGL sınırı: beş GL katmanlı sahne, çıkış art arda açılıp kapanır
  await a.evaluate(`(() => { window.__was = SVAndroid.config.get().layers; SVAndroid.config.patch({ layers: [1, 2, 3, 4, 5].map(() => SVLayers.makeMilkdropLayer()) }); return 1; })()`);
  await sleep(4000);
  const gl = [];
  for (let i = 0; i < 3; i++) {
    b.close();
    await a.evaluate('SVAndroid.output.close()');
    await sleep(2500);
    gl.push(await a.evaluate('SVAndroid.gl()'));
    await a.evaluate('SVAndroid.output.open()');
    b = await tv(pid);
    await until(() => b.evaluate('SVStage.stack().entries.length === 5'), 15000);
    await sleep(1000);
    gl.push(await b.evaluate('SVAndroid.gl()'));
  }
  /* `lost` sahne bırakılırken bilerek kapatılan bağlamları da sayar (loseContext): telefonda
     her açılışta beşer artar. TV'de hiç, telefonda kullanılan beşinde de kayıp olmamalı. */
  check('beş GL katmanında bağlam kaybı yok', gl.every((g, i) => g.live === 5 && (i % 2 === 0 || g.lost === 0)), gl.map((g) => [g.live, g.lost]));
  await a.evaluate('(() => { SVAndroid.config.patch({ layers: window.__was }); return 1; })()');

  // Telefonun sayfası yeniden yüklenir (dil değişimi): TV'yi yeniden tanır
  await a.evaluate('(() => { setTimeout(() => location.reload(), 50); return 1; })()');
  await sleep(4000);
  check('sayfa yenilenince TV açık kaldı', await until(() => a.evaluate('SVAndroid.output.get().open && SVStage.stack().entries.length === 0'), 10000));
  check('TV sahnesi sürüyor', (await b.evaluate(LAYERS)) === ids);

  // Kablo çekildi
  const logs = b.logs.slice();
  b.close();
  plug('null');
  check('kablo çekilince telefon sahneyi geri aldı', await until(() => a.evaluate('!SVAndroid.output.get().open && SVStage.stack().entries.length > 0'), 10000));
  check('TV\'nin resmi kalktı', await a.evaluate('(() => { const i = document.getElementById("sv-out-shot"); return !i || i.hidden; })()'));
  check('kayıtlı katmanlar aynı', (await a.evaluate('JSON.stringify(SVAndroid.config.get().layers)')) === before);
  const errs = a.logs.concat(logs).filter((l) => !/deprecat|preload/i.test(l));
  check('sayfalarda hata yok', errs.length === 0, errs.slice(0, 6));
  a.close();
  console.log(bad ? bad + ' SORUN' : 'HEPSİ TAMAM');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); try { plug('null'); } catch { /* aygıt yok */ } process.exit(1); });
