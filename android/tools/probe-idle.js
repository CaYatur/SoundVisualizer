/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* EKRAN KORUYUCU VE CANLI DUVAR KÂĞIDI, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-idle.js dream|wall|wall-app [görüntülerin klasörü]
   İkisi de uygulama hiç açılmadan başlatılır. Ses ve çalan parça için android/tonegen kurulu
   olmalı. Android'in ekran koruyucu ayarları sonunda eski hâline döner; duvar kâğıdı sınama
   cihazında kalır (Android başka uygulamanın onu geri almasına izin vermiyor). */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const D = require('./lib/device');
const { adb, sleep } = D;
const kind = process.argv[2] === 'dream' ? 'dream' : 'wall';
const out = process.argv[3];
const TONE = D.PKG + '.tonegen';
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const sh = (s) => adb(['shell', s]);
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await fn()) return true; } catch { /* henüz yok */ } await sleep(400); } return false; };
const shot = (n) => { if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, kind + '-' + n + '.png'), D.screencap()); } };
const page = (pid) => D.connect(pid, null, { solo: kind, keepOnboarding: true });
const services = (n) => sh(`dumpsys activity services ${D.PKG}`).includes(n);
const COUNT = '(() => { if (!window.__c) { window.__c = 1; const f = () => { window.__c++; requestAnimationFrame(f); }; f(); } return window.__c; })()';
// Sınama sesinin sağ kanalı 3500 Hz: demo sinyalinde böyle bir tepe yok
const LISTEN = `new Promise((r) => { const max = []; window.api.onNativeAudio((f) => { const k = Math.round(3500 / (f.sampleRate / 2048)); const a = Array.from(f.freq); max.push(Math.max(...a.slice(k - 3, k + 4)) - Math.max(a[k - 25], a[k + 25])); }); setTimeout(() => r(Math.max(0, ...max.slice(-20))), 2500); })`;

async function common(p) {
  await until(() => p.evaluate('!!(window.SVStage && SVStage.stack() && SVStage.stack().entries.length)'), 15000);
  const st = await p.evaluate('({ shell: !!document.getElementById("sv-shell"), cap: SVStage.stack().prevCfg.power.fpsCap, cam: SVStage.stack().prevCfg.layers.some((l) => l.settings && l.settings.media && l.settings.media.source !== "file"), black: !!SVStage.stack().prevCfg.isBlackout, layers: SVStage.stack().prevCfg.layers.length })');
  check('sahne çiziliyor: arayüz, karartma ve kamera yok', !st.shell && !st.black && !st.cam && st.layers > 0, st);
  check('kare sınırı', st.cap === (kind === 'dream' ? 30 : 20), st.cap);
  const w = await p.evaluate('window.__svHost.request ? window.__svHost.request("storeWrite", { files: { "settings.json": "{}" } }).then(() => "yazdı", (e) => e.message) : "yok"');
  check('ayar dosyasına yazamaz', w !== 'yazdı', w);
  check('bilgisayar bağlantısı ve yakalama başlamadı', !services('AudioService'));
}
async function sound(p) {
  const quiet = await p.evaluate(LISTEN);
  sh(`am start -n ${TONE}/.ToneActivity -e mode allow -e seconds 12`);
  if (kind === 'wall') { await sleep(1500); sh('input keyevent KEYCODE_HOME'); }
  await sleep(1500);
  const loud = await p.evaluate(LISTEN);
  check('çalan sesi duyuyor (sınama sesi önce ve sonra)', loud > 30 && loud > quiet + 15, [quiet, loud]);
}
/* Ham ekran görüntüsü: sağ kenarda ve altta düz siyah kalmamalı (sahnenin zemini siyah değilse). */
function filled() {
  // Telefonda sıkıştırılır: 10 MB ham aktarım zayıf kabloda USB'yi düşürüyor
  const b = require('zlib').gunzipSync(execFileSync(D.adbPath(), ['exec-out', 'screencap | gzip -1'], { maxBuffer: 1 << 27 }));
  const [w, h] = [b.readUInt32LE(0), b.readUInt32LE(4)];
  const lit = (x, y) => { const o = b.length - w * h * 4 + (y * w + x) * 4; return b[o] + b[o + 1] + b[o + 2] > 12; };
  // Koyu kenarlı sahnede tek nokta yetmez: sağdaki ve alttaki şeritte ışıklı bir yer aranır
  const any = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) if (lit(x, y)) return true; return false; };
  return any(Math.round(w * 0.9), w, Math.round(h * 0.3), Math.round(h * 0.6)) && any(0, w, Math.round(h * 0.75), h);
}
/* Süreci öldürür. Android 12'de run-as buna izin vermiyor: aynı APK üstüne kurulur (güncelleme gibi). */
function die(pid) {
  try { sh(`run-as ${D.PKG} kill -9 ${pid}`); } catch { sh(`f=$(pm path ${D.PKG} | head -1 | cut -d: -f2); cat "$f" | pm install -r -S $(stat -c %s "$f")`); }
}
const stats = async (p, ms) => { const a = await p.evaluate(COUNT); await sleep(ms); return (await p.evaluate(COUNT)) - a; };

async function dream() {
  await D.allowListener();
  const keep = ['secure screensaver_components', 'secure screensaver_enabled', 'secure screensaver_activate_on_sleep', 'system screen_off_timeout', 'global stay_on_while_plugged_in'].map((k) => [k, sh('settings get ' + k)]);
  try {
    sh('input keyevent KEYCODE_WAKEUP; input keyevent KEYCODE_HOME');
    sh(`am start -n ${TONE}/.ToneActivity -e mode allow -e seconds 40; am broadcast -n ${TONE}/.SessionReceiver -e id a -e state play -e title 'Gece Parcasi'`);
    await sleep(700);
    adb(['shell', 'am', 'force-stop', D.PKG]);
    sh(`settings put secure screensaver_components ${D.PKG}/.idle.SceneDream; settings put secure screensaver_enabled 1; settings put secure screensaver_activate_on_sleep 1; settings put global stay_on_while_plugged_in 0; settings put system screen_off_timeout 1000`);
    check('soğuk süreçte açıldı', await until(() => sh('dumpsys power | grep mWakefulness=').includes('Dreaming') && D.devtoolsSocket(D.pidOf()), 40000));
    const p = await page();
    await common(p);
    const box = () => p.evaluate('(document.getElementById("sv-solo") || {}).innerText || ""');
    // Xiaomi bildirim dinleyicisini zorla durdurmadan ~10 sn sonra bağlıyor
    const t1 = Date.now(), song = await until(async () => /\d:\d\d[\s\S]*Gece Parcasi/.test(await box()), 20000);
    check('saat ve çalan parça', song, `${await box()} · ${Date.now() - t1} ms`);
    const loud = await p.evaluate(LISTEN);
    check('çalan sesi duyuyor', loud > 30, loud);
    shot('1');
    p.close();
    // Dokununca kapanır, kaynaklar bırakılır; uygulama sonra sorunsuz açılır
    sh('settings put system screen_off_timeout 600000; input tap 500 1500');
    const t2 = Date.now(), awake = await until(() => sh('dumpsys power | grep mWakefulness=').includes('Awake'), 12000);
    check('dokununca kapandı', awake, `${Date.now() - t2} ms`);
    sh(`am start -n ${D.PKG}/.MainActivity`);
    let a = null;
    check('uygulama aynı süreçte açıldı', await until(async () => { a = await D.connect(null, null, { keepOnboarding: true }); return a.evaluate('!!(window.SVShell && SVShell.state().ready)'); }, 20000));
    check('uygulamanın dinleyicileri kuruldu (çalan parça)', await until(() => a.evaluate('((SVAndroid.nowPlaying.system() || {}).title || "") === "Gece Parcasi"'), 6000));
    a.close();
  } finally {
    for (const [k, v] of keep) sh(v === 'null' ? 'settings delete ' + k : `settings put ${k} ${v}`);
    sh(`input keyevent KEYCODE_WAKEUP; am broadcast -n ${TONE}/.SessionReceiver -e id a -e state release`);
  }
}

async function wall() {
  const mine = () => sh('dumpsys wallpaper').includes(D.PKG + '/.idle.SceneWallpaper') || sh('dumpsys wallpaper').includes('idle.SceneWallpaper');
  const tap = (re) => { sh('uiautomator dump /sdcard/sv-ui.xml >/dev/null'); const m = re.exec(sh('cat /sdcard/sv-ui.xml')); if (!m) return false; sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); return true; };
  if (!mine()) {
    adb(['shell', 'am', 'force-stop', D.PKG]);
    sh(`am start -a android.service.wallpaper.CHANGE_LIVE_WALLPAPER --ecn android.service.wallpaper.extra.LIVE_WALLPAPER_COMPONENT ${D.PKG}/.idle.SceneWallpaper`);
    check('soğuk süreçte önizleme', await until(() => D.devtoolsSocket(D.pidOf()), 12000));
    await sleep(4000);
    shot('0-onizleme');
    check('duvar kâğıdı yapıldı', await until(() => tap(/text="(?:Set wallpaper|Duvar kağıdını ayarla)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/), 8000));
    await sleep(1200);
    await until(() => tap(/text="(?:Home screen|Ana ekran)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/), 4000);
    await sleep(1500);
  } else {
    // Süreç ölünce Android hizmeti kendisi yeniden başlatır (yeniden açılıştaki gibi, Activity yok)
    const pid = D.pidOf();
    if (pid) die(pid);
    check('süreç ölünce kendiliğinden döndü', await until(() => D.pidOf() && D.pidOf() !== pid && D.devtoolsSocket(D.pidOf()), 25000));
  }
  sh('input keyevent KEYCODE_HOME');
  check('etkin duvar kâğıdı biziz', await until(mine, 5000));
  const p = await page();
  await common(p);
  await sleep(1500);
  shot('1-ana-ekran');
  check('sahne ekranı dolduruyor', filled());
  await sound(p);
  const run = await stats(p, 2000);
  sh('am start -a android.settings.SETTINGS');
  await sleep(2500);
  const hidden = await stats(p, 2000);
  check('görünmezken durdu', run > 5 && hidden <= 1, [run, hidden]);
  sh('input keyevent KEYCODE_HOME');
  await sleep(1500);
  check('görününce sürdü', (await stats(p, 2000)) > 5);
  // Gerçek telefonda kablo koparsa ayar öyle kalmasın: telefon 40 sn sonra kendisi geri alır
  sh('(sleep 40; settings put global low_power 0; cmd battery reset) >/dev/null 2>&1 </dev/null &');
  sh('cmd battery unplug; settings put global low_power 1');
  try {
    await sleep(9000);
    check('pil tasarrufunda durdu', (await stats(p, 1500)) <= 1);
  } finally { sh('settings put global low_power 0; cmd battery reset'); }
  check('tasarruf bitince sürdü', await until(async () => (await stats(p, 1000)) > 2, 6000));
  // Isı: uygulama hiç açılmadan da duyulur (720p'nin ölçeği 0,67; ısınınca iner)
  const scale = () => p.evaluate('SVStage.stack().prevCfg.power.renderScale');
  const cool = await scale();
  sh('cmd thermalservice override-status 3');
  try { check('ısınınca çözünürlük iniyor (uygulama açılmadan)', await until(async () => (await scale()) < cool - 0.1, 6000), [cool, await scale()]); } finally { sh('cmd thermalservice reset'); }
  p.close();
}

/* Duvar kâğıdı ile uygulama aynı süreçte (önce `wall` koşmuş olmalı) */
async function wallApp() {
  // Uygulama aynı süreçte: önde iken duvar kâğıdı durur; değişen sahne dönünce görünür
  sh(`am start -n ${D.PKG}/.MainActivity`);
  let a = null;
  check('uygulama açıldı', await until(async () => { a = await D.connect(null, null, { keepOnboarding: true }); return a.evaluate('!!(window.SVShell && SVShell.state().ready)'); }, 20000));
  const tv = await a.evaluate('window.__svHost.request("outputState").then((r) => r.displays.map((d) => d.name))');
  check('duvar kâğıdının sanal ekranı TV listesinde yok', !tv.includes('SoundVisualizer'), tv);
  const mark = 'k' + Date.now();
  await a.evaluate(`(() => { const c = SVAndroid.config.get(); SVAndroid.config.patch({ probeMark: ${JSON.stringify(mark)} }); return 1; })()`);
  sh('input keyevent KEYCODE_HOME');
  const q = await page();
  check('uygulamadaki değişiklik duvar kâğıdında', await until(() => q.evaluate(`SVStage.stack().prevCfg.probeMark === ${JSON.stringify(mark)}`), 9000));
  const f = await stats(q, 2000);
  check('uygulamadan ana ekrana dönünce çiziyor', f > 5, f);
  // Seçilen sahne ve kare sınırı
  const sc = await a.evaluate('(() => { const c = SVAndroid.config.get(); const id = c.scenes && c.scenes[0] && c.scenes[0].id; window.__idle = (c.power || {}).idle; if (id) { SVAndroid.config.patchLocal({ power: Object.assign({}, c.power, { idle: { wall: { scene: id, fps: 15 } } }) }); return SVAndroid.config.flush().then(() => ({ id, layers: ((c.scenes[0].data || {}).layers || []).map((l) => l.id) })); } return null; })()');
  if (sc) {
    sh('am start -a android.settings.SETTINGS'); await sleep(1500); sh('input keyevent KEYCODE_HOME');
    const same = () => q.evaluate('[SVStage.stack().prevCfg._activeSceneId, SVStage.stack().prevCfg.power.fpsCap, SVStage.stack().prevCfg.layers.map((l) => l.id).join()]');
    check('seçilen sahne ve kare sınırı', await until(async () => { const r = await same(); return r[0] === sc.id && r[1] === 15 && (!sc.layers.length || r[2] === sc.layers.join()); }, 8000), [sc, await same()]);
    await a.evaluate('(() => { const c = SVAndroid.config.get(); SVAndroid.config.patchLocal({ power: Object.assign({}, c.power, { idle: window.__idle }) }); return SVAndroid.config.flush(); })()');
  } else check('sınama için kayıtlı sahne var', false);
  await a.evaluate('(() => { const c = Object.assign({}, SVAndroid.config.get()); delete c.probeMark; SVAndroid.config.set(c); return SVAndroid.config.flush(); })()');
  check('sayfada hata yok', !q.logs.some((l) => /^(error|exception)/.test(l)), q.logs.slice(0, 4));
  a.close();
  q.close();
  // Gizliyken ölen süreç: Android hizmeti geri getirir, sayfa görünmeden çizmez
  sh('am start -a android.settings.SETTINGS');
  await sleep(1500);
  const old = D.pidOf();
  die(old);
  if (await until(() => D.pidOf() && D.pidOf() !== old && D.devtoolsSocket(D.pidOf()), 15000)) {
    await sleep(3000);
    const r = await page();
    const n = await stats(r, 2000);
    check('gizliyken kurulan sayfa çizmiyor', n <= 1, n);
    sh('input keyevent KEYCODE_HOME');
    await sleep(2000);
    check('görününce çiziyor', (await stats(r, 2000)) > 5);
    r.close();
  } else {
    sh('input keyevent KEYCODE_HOME');
    check('gizliyken ölen süreç görününce geri geldi', await until(() => D.devtoolsSocket(D.pidOf()), 15000));
  }
}

/* Medya sesi 0 iken Android çıkış dalgasını boş veriyor: sınama süresince kısık ses, sonra eski düzey. */
const volume = (n) => { try { return +(/volume is (\d+)/.exec(sh('cmd media_session volume --stream 3 ' + (n == null ? '--get' : '--set ' + n))) || [])[1]; } catch { return NaN; } };
const vol = volume();
if (vol === 0) volume(3);
process.on('exit', () => { if (vol === 0) volume(0); });
(process.argv[2] === 'wall-app' ? wallApp() : kind === 'wall' ? wall() : dream()).then(() => { console.log(bad ? bad + ' SORUN' : 'HEPSİ TAMAM'); process.exit(bad ? 1 : 0); }, (e) => { console.error(e); process.exit(1); });
