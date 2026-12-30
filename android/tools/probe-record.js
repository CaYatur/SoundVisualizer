/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* CANLI KAYIT, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-record.js [klasör]

   Saniyede bir bip çalan bir dosya uygulamanın çalarında açılır (emülatör sessiz açılır,
   ses yalnız dosyada). Kayıt düğmelerden sürülür; çıkan MP4'ün izleri, süresi ve biplerin
   aralığı ffmpeg ile ölçülür. Klasör verilirse video ve ekran görüntüsü oraya yazılır. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const FF = require(path.join(__dirname, '..', '..', 'node_modules', 'ffmpeg-static'));
const D = require('./lib/device');
const sleep = D.sleep;
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const dir = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'sv-rec-'));
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { const v = await fn(); if (v) return v; await sleep(250); } return null; };
const REC = 'SVAndroid.output.get().rec';
const click = (label) => `(() => { const b = [...document.querySelectorAll('#sv-shell button')].find((x) => x.textContent.trim() === SVI18n.t(${JSON.stringify(label)}) && !x.disabled); if (!b) return false; b.click(); return true; })()`;

function measure(name) {
  const f = path.join(dir, name);
  const run = (a) => spawnSync(FF, a, { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr;
  const info = run(['-hide_banner', '-i', f]);
  const sil = [...run(['-i', f, '-vn', '-af', 'silencedetect=noise=-35dB:d=0.3', '-f', 'null', '-']).matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const fr = [...run(['-i', f, '-an', '-vf', 'showinfo', '-f', 'null', '-']).matchAll(/pts_time:([\d.]+)/g)].map((m) => +m[1]);
  const dur = /Duration: (\d+):(\d+):([\d.]+)/.exec(info);
  // Dosya sessizken biterse son satır bip değil, dosyanın sonu
  const sec = dur ? +dur[1] * 3600 + +dur[2] * 60 + +dur[3] : 0;
  return { video: /Video: h264/.test(info), size: (/, (\d{3,}x\d{3,})/.exec(info) || [])[1], audio: /Audio: aac/.test(info), sec, beeps: sil.filter((t) => !sec || sec - t > 0.15), frames: fr.length, first: fr[0], last: fr[fr.length - 1] };
}

(async () => {
  const wav = path.join(os.tmpdir(), 'sv-beep.wav');
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='if(lt(mod(t,1),0.15),0.6*sin(2*PI*600*t),0)|if(lt(mod(t,1),0.15),0.6*sin(2*PI*600*t),0)':s=44100:d=90", wav]);
  D.adb(['push', wav, '/data/local/tmp/sv-beep.wav']);
  D.adb(['shell', 'run-as', D.PKG, 'sh', '-c', '"mkdir -p files/media && cp /data/local/tmp/sv-beep.wav files/media/sv-beep.wav"']);

  const a = await D.connect(await D.launch());
  await sleep(1500);
  await a.evaluate('(() => { window.__d = null; SVAndroid.output.onRecorded((v) => { window.__d = v; }); return 1; })()');
  await a.evaluate('SVAndroid.player.open("sv-beep.wav", true)');
  check('çalar çalıyor', await until(() => a.evaluate('SVAndroid.player.state().playing'), 8000));

  await a.evaluate('(() => { SVShell.openPage(SVShellExport.page()); return 1; })()');
  await sleep(600);
  if (process.argv[2]) fs.writeFileSync(path.join(dir, 'record-page.png'), D.screencap());
  check('Kaydet düğmesi', await a.evaluate(click('Kaydet')));
  check('kayıt başladı', await until(() => a.evaluate(`!!(${REC} && ${REC}.ready)`), 15000));
  await sleep(3000);
  check('süre çipi görünüyor', /^\d+:\d\d$/.test(await a.evaluate('(() => { const c = document.querySelector(".rec-chip"); return c && c.offsetWidth >= 48 && !c.hidden ? c.textContent : ""; })()')));
  if (process.argv[2]) fs.writeFileSync(path.join(dir, 'record-live.png'), D.screencap());
  check('kayıtta TV açılamıyor', await a.evaluate('SVAndroid.output.open(0).then(() => false, () => true)'));
  // Kayıt sürerken sahne değişir, sonra çalar iki saniye durur
  await a.evaluate('(() => { SVAndroid.config.patch({ _probe: 1 }); return 1; })()');
  await a.evaluate('SVAndroid.player.pause()');
  await sleep(2500);
  await a.evaluate('SVAndroid.player.play()');
  D.adb(['shell', 'input', 'keyevent', 'KEYCODE_HOME']);
  await sleep(12000);
  D.adb(['shell', 'am', 'start', '-n', D.PKG + '/.MainActivity']);
  await sleep(1500);
  const ms = await a.evaluate(`${REC}.ms`);
  const t = Date.now();
  check('çipe basınca biter', await a.evaluate('(() => { const c = document.querySelector(".rec-chip"); if (!c || c.hidden) return false; c.click(); return true; })()'));
  const d = await until(() => a.evaluate('window.__d'), 20000);
  check('galeriye yazıldı', !!(d && d.uri && !d.error), Object.assign({ yazma: Date.now() - t, durum: ms }, d));
  check('sonuç penceresi', await a.evaluate('!!document.querySelector("#sv-shell .dialog")'));
  check('sahne telefona döndü', await until(() => a.evaluate('!SVAndroid.output.get().open && SVStage.stack().entries.length > 0'), 8000));
  if (d && d.name) {
    const remote = '/sdcard/Movies/SoundVisualizer/' + d.name;
    D.adb(['pull', remote, path.join(dir, 'record.mp4')]);
    const m = measure('record.mp4');
    const gaps = m.beeps.slice(1).map((x, i) => Math.round((x - m.beeps[i]) * 100) / 100);
    check('MP4: H.264 + AAC, istenen boy', m.video && m.audio && m.size === '1280x720', m.size);
    check('süre tutuyor', Math.abs(m.sec - d.ms / 1000) < 0.6 && m.first === 0, [m.sec, d.ms, m.frames]);
    const long = gaps.filter((g) => g > 1.5);
    // Duraklamadan sonraki ilk bip: çaların konumu yeniden otururken 0,1 sn kayabilir
    const after = gaps.findIndex((g) => g > 1.5) + 1;
    check('duraklama tek boşluk, öteki bipler saniyede bir', long.length === 1 && long[0] > 2.4 && gaps.every((g, i) => g > 1.5 || Math.abs(g - 1) < (i === after ? 0.13 : 0.06)), gaps);
    D.adb(['shell', 'content', 'delete', '--uri', d.uri]); // yalnız bu yoklamanın kaydı
  }
  const errs = a.logs.filter((l) => !/deprecat|preload/i.test(l));
  check('sayfada hata yok', errs.length === 0, errs.slice(0, 5));
  a.close();
  console.log(bad ? bad + ' SORUN' : 'HEPSİ TAMAM');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
