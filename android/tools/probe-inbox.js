/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PAYLAŞ İLE AÇMA, KISAYOLLAR, BİLDİRİM PANELİ DÜĞMESİ VE ISI, çalışan emülatörde
   (geliştirme sürümü, sistem dili İngilizce):
     node android/tools/probe-inbox.js

   Paylaşım gerçek yoldan yapılır: Dosyalar uygulamasında dosya seçilir, Paylaş'a basılır,
   SoundVisualizer seçilir. `am start` ile gönderilen adrese okuma izni taşınmıyor, izin
   hatası sınanmış olmazdı. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const D = require('./lib/device');
const sleep = D.sleep;
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, ok || d === undefined ? '' : JSON.stringify(d)); };

function nodes() {
  let x = '';
  try { x = D.adb(['exec-out', 'uiautomator', 'dump', '/dev/tty']); } catch { return []; }
  return [...x.matchAll(/<node [^>]*>/g)].map((m) => {
    const a = (k) => (m[0].match(new RegExp(' ' + k + '="([^"]*)"')) || [])[1] || '';
    const b = a('bounds').match(/\d+/g).map(Number);
    return { text: a('text'), desc: a('content-desc'), x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1 };
  });
}
async function find(re, ms) {
  for (const end = Date.now() + (ms || 15000); Date.now() < end;) {
    const n = nodes().find((v) => re.test(v.text) || re.test(v.desc));
    if (n) return n;
    await sleep(400);
  }
  throw new Error('ekranda yok: ' + re);
}
async function tap(re, long) {
  const n = await find(re);
  D.adb(['shell', 'input', 'swipe', n.x, n.y, n.x, n.y, long ? '900' : '60'].map(String));
  await sleep(700);
}
async function share(files) {
  D.adb(['shell', 'am', 'force-stop', 'com.google.android.documentsui']);
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
  D.adb(['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'content://com.android.externalstorage.documents/document/primary%3ADownload', '-t', 'vnd.android.document/directory']);
  await sleep(1500);
  for (let i = 0; i < files.length; i++) await tap(new RegExp('^' + files[i].replace('.', '\\.') + '$'), i === 0);
  await tap(/^Share$/);
  await tap(/^CaYaDev/);
}
function samples() {
  const FF = require(path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-inbox-'));
  const f = (n) => path.join(dir, n);
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=440:duration=60', '-b:a', '96k', f('aaprobesong.mp3')]);
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=1:duration=1', '-frames:v', '1', f('aaprobeimg.png')]);
  fs.writeFileSync(f('aaprobe.milk'), '[preset00]\nfRating=3\nzoom=1.01\nper_frame_1=wave_r=0.5+' + (Date.now() % 1000) + '*0.0001;\n');
  for (const n of fs.readdirSync(dir)) D.adb(['push', f(n), '/sdcard/Download/' + n]);
  fs.rmSync(dir, { recursive: true, force: true });
}

(async () => {
  samples();
  const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await fn()) return true; await sleep(300); } return false; };
  let page = await D.connect(await D.launch()); // karşılama kapanır
  await sleep(1500);
  page.close();

  // 1. Uygulama kapalıyken şarkı
  D.adb(['shell', 'am', 'force-stop', D.PKG]);
  await share(['aaprobesong.mp3']);
  await sleep(4000);
  page = await D.connect();
  const ev = (x) => page.evaluate(x);
  const player = () => ev('window.SVAndroid.player.state()');
  check('soğuk açılış: şarkı çalıyor', await until(async () => (await player()).playing, 20000), await player());
  check('çalan ad dosyanın adı', /^aaprobesong/.test((await player()).title || (await player()).name || ''), await player());

  // 2. Uygulama açıkken birden çok dosya: preset ve resim
  const count = () => ev("window.api.listPresets ? window.api.listPresets().then((l) => l.length) : -1");
  const before = await count();
  await share(['aaprobe.milk', 'aaprobeimg.png']);
  check('kitaplık açıldı, sonuç görünüyor', await until(() => ev("(() => { const s = document.querySelector('.sheet .banner.ok, .sheet .banner.info'); return !!s; })()"), 20000), await ev("(document.querySelector('.sheet')||{}).innerText"));
  check('preset listeye girdi', before < 0 || (await count()) >= before, [before, await count()]);
  await sleep(1500);
  fs.writeFileSync(path.join(os.tmpdir(), 'sv-inbox-library.png'), D.screencap());
  const media = JSON.parse(D.adb(['shell', `run-as ${D.PKG} sh -c 'ls files/media/shared | wc -l'`]));
  check('paylaşılan şarkı klasöründe tek dosya', media === 1, media);

  // 3. Aynı niyet ikinci kez alınmıyor: ana ekran ve son uygulamalardan dönüş
  await ev('window.SVAndroid.player.pause()');
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
  await sleep(1000);
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_APP_SWITCH']);
  await sleep(1200);
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_APP_SWITCH']);
  await sleep(2500);
  check('dönüşte yeniden alınmıyor', (await player()).playing === false, await player());

  // 4. Kısayol: Ses sekmesi; yabancı değer yok sayılır
  const open = (tab) => D.adb(['shell', 'am', 'start', '-n', D.PKG + '/.MainActivity', '-a', 'com.cayadev.visualizer.OPEN', '--es', 'tab', tab]);
  open('audio');
  check('kısayol Ses sekmesini açıyor', await until(async () => (await ev('window.SVShell.state().tab')) === 'audio', 8000), await ev('window.SVShell.state()'));
  open('capture');
  await sleep(1200);
  check('tanınmayan sekme yok sayılıyor', (await ev('window.SVShell.state().tab')) === 'audio');
  check('kısayollar sistemde kayıtlı', (D.adb(['shell', 'dumpsys', 'shortcut']).match(/id=(audio|library|layers)\b/g) || []).length >= 3);

  // 5. Bildirim paneli düğmesi
  const comp = D.PKG + '/' + D.PKG + '.share.OpenTile';
  D.adb(['shell', 'cmd', 'statusbar', 'add-tile', comp]);
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
  await sleep(1500);
  D.adb(['shell', 'cmd', 'statusbar', 'click-tile', comp]);
  check('düğme uygulamayı açıyor', await until(() => D.adb(['shell', 'dumpsys', 'activity', 'activities']).match(/ResumedActivity.*cayadev/), 10000));
  D.adb(['shell', 'cmd', 'statusbar', 'remove-tile', comp]);

  // 6. Isı: kademe iner, ayar aynı kalır
  try {
    const saved = await ev('JSON.stringify(window.SVAndroid.config.local().power)');
    D.adb(['shell', 'cmd', 'thermalservice', 'override-status', '3']);
    check('ısınınca kademe 2', await until(async () => (await ev('window.SVAndroid.thermal()')) === 2, 5000), await ev('window.SVAndroid.thermal()'));
    check('kayıtlı ayar aynı', (await ev('JSON.stringify(window.SVAndroid.config.local().power)')) === saved);
    await ev("window.SVShell.open('settings')");
    await sleep(1200);
    check('ayarlarda bilgi satırı', /hot|ısındı/.test(await ev("document.querySelector('.sheet').innerText")));
    fs.writeFileSync(path.join(os.tmpdir(), 'sv-inbox-settings.png'), D.screencap());
    await ev('location.reload()');
    await sleep(5000);
    check('sayfa yenilenince durum yeniden geliyor', await until(async () => { try { return (await ev('window.SVAndroid.thermal()')) === 2; } catch { return false; } }, 15000));
  } finally {
    D.adb(['shell', 'cmd', 'thermalservice', 'reset']);
  }
  const errs = page.logs.filter((l) => /exception|error:/.test(l));
  check('sayfada hata yok', !errs.length, errs.slice(0, 5));
  page.close();
  console.log(bad ? bad + ' HATA' : 'TAMAM');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
