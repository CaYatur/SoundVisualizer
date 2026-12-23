/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PC BAĞLIYKEN MENÜLER VE EŞİTLEME. Önce eşleşme: probe-pclink.js --cdp=9341 --port=8741 --pair-only
   (masaüstünün yalıtılmış koşusu orada anlatılıyor). Sonra:
     node android/tools/probe-pcmenus.js --cdp=9341
   Telefonun kendi ayarı PC'ye yazılmıyor mu, PC'de değişen ayar açık sayfaya geliyor mu,
   dışarıdan gelen yenileme yazıyı ve kamerayı kesmiyor mu, telefonun kitaplığındaki video ve
   resim PC'de açılıyor mu. PC'nin ayarları sonda geri konur. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const D = require('./lib/device');
const CDP = (process.argv.find((x) => x.startsWith('--cdp=')) || '--cdp=9341').split('=')[1];
const sleep = D.sleep;
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, ok || d === undefined ? '' : JSON.stringify(d)); };

async function desktop() {
  const list = await (await fetch('http://127.0.0.1:' + CDP + '/json/list')).json();
  const ws = new WebSocket(list.find((x) => /admin\/index\.html/.test(x.url)).webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const ev = (expr) => new Promise((res) => {
    const my = ++id;
    const on = (e) => { const m = JSON.parse(e.data); if (m.id === my) { ws.removeEventListener('message', on); res(m.result && m.result.result ? m.result.result.value : null); } };
    ws.addEventListener('message', on);
    ws.send(JSON.stringify({ id: my, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
  });
  return { ev, close: () => ws.close() };
}

// Telefonun video kitaplığına tek deneme videosu (öbür kayıtlar kalır)
function seedVideo() {
  const FF = require(path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-pcm-'));
  const v = path.join(dir, 'v.mp4');
  execFileSync(FF, ['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=2', '-pix_fmt', 'yuv420p', v]);
  let items = [];
  try { items = JSON.parse(D.adb(['shell', `run-as ${D.PKG} cat files/media/lib-media/manifest.json`])).items || []; } catch { /* kitaplık henüz yok */ }
  items = items.filter((x) => x.id !== 'vid_probe1').concat([{ id: 'vid_probe1', name: 'Probe Clip', file: 'vid_probe1.mp4', mime: 'video/mp4', kind: 'video' }]);
  const m = path.join(dir, 'm.json');
  fs.writeFileSync(m, JSON.stringify({ items }));
  D.adb(['push', v, '/data/local/tmp/sv-v.mp4']);
  D.adb(['push', m, '/data/local/tmp/sv-m.json']);
  D.adb(['shell', `run-as ${D.PKG} sh -c 'mkdir -p files/media/lib-media && cp /data/local/tmp/sv-v.mp4 files/media/lib-media/vid_probe1.mp4 && cp /data/local/tmp/sv-m.json files/media/lib-media/manifest.json'`]);
  fs.rmSync(dir, { recursive: true, force: true });
}

(async () => {
  seedVideo();
  const pc = await desktop();
  const page = await D.connect(await D.launch());
  const ev = (x) => page.evaluate(x);
  const until = async (fn, ms) => { for (let i = 0; i < ms / 250; i++) { if (await fn()) return true; await sleep(250); } return false; };
  const pcCfg = (k) => pc.ev(`JSON.stringify(window.SVPanel.cfg()[${JSON.stringify(k)}])`).then((s) => JSON.parse(s || 'null'));
  const pcSet = (js) => pc.ev(`(() => { const c = window.SVPanel.cfg(); ${js}; window.SVPanel.push(true); return 1; })()`);
  // Etiketi verilen satırın denetimindeki değer
  const row = (t) => `[...document.querySelectorAll('#sv-shell .ctl-row')].find((x) => window.SVI18n.t(${JSON.stringify(t)}) === (x.querySelector('.ctl-label') || {}).textContent)`;
  const val = (t) => ev(`(() => { const r = ${row(t)}; if (!r) return null; const b = r.querySelector('.select-btn') || r.querySelector('.toggle'); return b ? (b.dataset.v || b.getAttribute('aria-checked')) : r.querySelector('input').value; })()`);
  const openPage = async (what) => { await ev(`window.SVShell.close(); window.SVShell.${what}; 1`); await sleep(1200); };
  const keep = {};
  try {
    check('bağlı', await until(async () => (await ev('window.SVAndroid.target.get().state')) === 'connected', 15000));
    await ev("window.SVAndroid.target.set('pc').then(() => 1)");
    await sleep(1200);
    for (const k of ['layers', 'power', 'lighting', 'phoneLink', 'master']) keep[k] = await pcCfg(k);

    // ---- Telefonun performansı telefonda kalır
    const local = await ev('JSON.stringify(window.SVAndroid.config.local().power)');
    await openPage("open('settings')");
    await ev("[...document.querySelectorAll('#sv-shell .seg button')].find((b) => b.dataset.v === '60').click(); 1");
    await sleep(1000);
    const fps = [(await pcCfg('power')).fpsCap, await ev('window.SVAndroid.config.local().power.fpsCap')];
    check('Ayarlar > Kare sınırı telefonu değiştirir, PC aynı', fps[0] === keep.power.fpsCap && fps[1] === 60, fps);
    await ev(`window.SVAndroid.config.patchLocal({ power: ${local} }); 1`);

    // ---- PC Ayarları: PC'de değişen değer açık sayfaya gelir, telefondaki seçim kalır
    await openPage('openPage(window.SVShellPcManage.page())');
    await sleep(1000);
    await ev(`${row('Çözünürlük')}.querySelector('.select-btn').click(); 1`);
    await sleep(500);
    await ev("document.querySelector('#sv-shell .choice[data-v=\"720p\"]').click(); 1");
    await sleep(300);
    await pcSet('c.power = Object.assign({}, c.power, { fpsCap: 30 })');
    check("PC'de değişen kare sınırı açık sayfada görünür", await until(async () => (await val('Kare sınırı')) === '30', 4000), await val('Kare sınırı'));
    check('dışa aktarma çözünürlüğü yenilemede kalır', (await val('Çözünürlük')) === '720p', await val('Çözünürlük'));
    await pc.ev('window.api.toggleFloating()');
    check("PC'de açılan yüzen pencere telefonda görünür", await until(async () => (await val('Yüzen pencere')) === 'true', 6000));
    await pc.ev('window.api.toggleFloating()');

    // ---- PC'ye Bağlan: bağlantı olayı yazıyı ve kamerayı kesmez; sekme değişince kamera kapanır
    const poke = "window.SVAndroid.link.setAuto(window.SVShellPcLink.state().saved[0].id, true).then(() => 1)";
    await openPage('openPage(window.SVShellPcLink.page())');
    await ev("[...document.querySelectorAll('#sv-shell .link-add .btn')][1].click(); 1");
    await sleep(500);
    await ev("window.__f = document.querySelectorAll('#sv-shell input.field')[2]; window.__f.focus(); 1");
    await ev(poke);
    await sleep(700);
    check('kod alanı bağlantı olayında yerinde kalır', await ev('window.__f.isConnected && document.activeElement === window.__f'));
    await openPage('openPage(window.SVShellPcLink.page())');
    await ev("[...document.querySelectorAll('#sv-shell .link-add .btn')][0].click(); 1");
    const cam = "((document.querySelector('#sv-shell video.link-cam') || {}).srcObject || null)";
    if (await until(() => ev(`!!${cam}`), 6000)) {
      await ev(`window.__v = document.querySelector('#sv-shell video.link-cam'); window.__t = window.__v.srcObject.getTracks()[0]; 1`);
      await ev(poke);
      await sleep(700);
      check('QR kamerası bağlantı olayında yeniden başlamaz', await ev("window.__v.isConnected && window.__t.readyState === 'live'"));
      await ev("document.querySelector('#sv-shell .nav [data-tab=audio]').click(); 1");
      check('sekme değişince kamera kapanır', await until(() => ev("window.__t.readyState === 'ended'"), 2000));
    } else check('QR kamerası açılır', false);

    // ---- Kaydırıcı sürüklemesi tek geri alma adımı
    const u0 = await ev('window.SVAndroid.target.get().undo');
    // Sayfanın içinde: CDP gidiş-dönüşü emülatörde 350 ms'yi (sürüklemenin bitti sayıldığı ara) aşabiliyor
    await ev("(async () => { for (let i = 0; i < 8; i++) { window.SVAndroid.config.patch({ master: 0.9 - i * 0.05 }); await new Promise((r) => setTimeout(r, 40)); } return 1; })()");
    await sleep(900);
    const u1 = await ev('window.SVAndroid.target.get().undo');
    check('kaydırıcı sürüklemesi tek geri alma adımı', u1 === u0 + 1 || (u0 === 20 && u1 === 20), [u0, u1]);
    await ev('window.SVAndroid.pc.undo(); 1');
    check('geri al PC değerini döndürür', await until(async () => (await pcCfg('master')) === keep.master, 3000), await pcCfg('master'));

    // ---- PC'deki ses girişi ayarı Ses sayfasına gelir
    await ev('window.SVAndroid.pc.audioSend(true).then(() => 1)');
    await sleep(1000);
    await openPage("open('audio')");
    await pcSet('c.phoneLink.audioIn = Object.assign({}, c.phoneLink.audioIn, { delayMs: 200 })');
    check("PC'de değişen gecikme telefonda görünür", await until(async () => (await val('Görüntü Gecikmesi')) === '200', 12000), await val('Görüntü Gecikmesi'));
    await ev('window.SVAndroid.pc.audioIn({ delayMs: 0 }).then(() => window.SVAndroid.pc.audioSend(false)).then(() => 1)');

    // ---- Telefonun kitaplığındaki video ve resim PC'de açılır
    await ev("(async () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = 'hsl(' + (Date.now() % 360) + ',80%,50%)'; x.fillRect(0, 0, 64, 64); await window.SVAndroid.libraries.importImage({ name: 'Probe Picture', dataUrl: c.toDataURL('image/png') }); return 1; })()");
    await openPage("open('library')");
    await ev("[...document.querySelectorAll('#sv-shell .tabs button, #sv-shell .pills .pill')].find((b) => /^(Medya|Media)$/.test(b.textContent.trim())).click(); 1");
    const n0 = keep.layers.length;
    const last = async () => { const l = (await pcCfg('layers')) || []; return l.length > n0 ? l[l.length - 1] : null; };
    await until(() => ev("[...document.querySelectorAll('#sv-shell .vrow .nav-row')].some((b) => /Probe Clip/.test(b.textContent))"), 6000);
    await ev("[...document.querySelectorAll('#sv-shell .vrow .nav-row')].find((b) => /Probe Clip/.test(b.textContent)).click(); 1");
    await until(async () => !!(await last()), 10000);
    const m = ((await last()) || { settings: {} }).settings.media || {};
    check("telefondaki video PC'nin kendi dosyasıyla gelir", /^sv-media:/.test(m.file || '') && !!m.libraryId, { file: m.file, id: m.libraryId });
    const play = await ev("(() => { const l = window.SVAndroid.config.playable(window.SVAndroid.config.get()).layers.filter((x) => x.kind === 'media').pop(); return l ? l.settings.media.file : ''; })()");
    check('dışa aktarma aynı videoyu telefondaki kopyadan okur', /appassets/.test(play), play);
    await ev("[...document.querySelectorAll('#sv-shell .tile .tile-main')].filter((b) => /Probe Picture/.test(b.textContent)).pop().click(); 1");
    let g = {};
    await until(async () => { g = ((await last()) || { settings: {} }).settings.logo || {}; return !!g.libraryId; }, 10000);
    check("telefondaki resim PC'nin logo kitaplığından gelir", !!g.libraryId && !g.src, { id: g.libraryId, src: String(g.src).slice(0, 60) });
    const lib = await ev(`window.SVAndroid.pc.request('library.logo', { id: ${JSON.stringify(g.libraryId || '')} }).then((r) => !!(r && r.ok && r.result.b64))`);
    check('resim PC kitaplığında duruyor', lib);
    // Aynı resmi yeniden eklemek: PC'de zaten olan dosya hata sayılmaz, aynı kimlik kullanılır
    const again = await ev("window.SVAndroid.libraries.list('images').then((l) => window.SVAndroid.pc.request('library.list', { kind: 'logo', limit: 200 }).then(async (a) => { const x = l.find((i) => i.name === 'Probe Picture'); const id = await window.SVAndroid.pc.sendLibrary('logo', { lib: 'images', id: x.id, name: x.name }); const b = await window.SVAndroid.pc.request('library.list', { kind: 'logo', limit: 200 }); return { id, before: a.result.total, after: b.result.total }; })).catch((e) => ({ err: String(e.message) }))");
    check('PC kitaplığında olan resim yeniden gönderilince çoğalmaz', !!again.id && again.after - again.before <= 1, again);
    const errs = page.logs.filter((l) => /exception|uncaught/i.test(l));
    check('sayfada hata yok', !errs.length, errs.slice(0, 5));
  } finally {
    if (keep.layers) await pc.ev(`(() => { Object.assign(window.SVPanel.cfg(), ${JSON.stringify(keep)}); window.SVPanel.push(true); return 1; })()`);
    // Hedef saklanıyor: PC'de kalırsa sonraki yoklamalar PC'nin ayarını okur
    try { await ev("window.SVShell.close(); window.SVAndroid.target.set('phone').then(() => 1)"); } catch { /* sayfa gitti */ }
    page.close();
    pc.close();
  }
  console.log(bad ? 'SONUÇ: ' + bad + ' hata' : 'SONUÇ: hepsi geçti');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
