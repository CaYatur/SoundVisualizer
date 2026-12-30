/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MIDI DENETLEYİCİ, çalışan emülatörde (geliştirme sürümü):
     node android/tools/probe-midi.js [ekran görüntülerinin klasörü]
   Android'in sanal MIDI aygıtı (midi-device/) derlenip kurulur, sonunda kaldırılır. Gerçek USB ve
   Bluetooth denetleyici yerine geçmez. ANDROID_HOME, JAVA_HOME ve Android'in hata ayıklama
   anahtarı (~/.android/debug.keystore) gerekir. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const D = require('./lib/device');
const sleep = D.sleep;
const out = process.argv[2];
const PROBE = 'com.cayadev.midiprobe';
let bad = 0;
const check = (n, ok, d) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + n, d === undefined ? '' : JSON.stringify(d)); };
const until = async (fn, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { try { if (await fn()) return true; } catch { /* sayfa meşgul */ } await sleep(200); } return false; };

function build(dir) {
  const win = process.platform === 'win32';
  const sdk = path.dirname(path.dirname(D.adbPath()));
  const newest = (d) => fs.readdirSync(path.join(sdk, d)).filter((n) => /\d/.test(n)).sort((a, b) => parseFloat(a.replace(/\D*/, '')) - parseFloat(b.replace(/\D*/, ''))).pop();
  const bt = path.join(sdk, 'build-tools', newest('build-tools'));
  const jar = path.join(sdk, 'platforms', newest('platforms'), 'android.jar');
  const src = path.join(__dirname, 'midi-device');
  const java = path.join(process.env.JAVA_HOME || '', 'bin', win ? 'java.exe' : 'java');
  const run = (f, a) => execFileSync(f, a, { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
  const lib = (n, c, a) => run(java, ['-cp', path.join(bt, 'lib', n), c].concat(a));
  run(path.join(bt, 'aapt2'), ['compile', '--dir', path.join(src, 'res'), '-o', 'res.zip']);
  run(path.join(bt, 'aapt2'), ['link', '-o', 'raw.apk', '-I', jar, '--manifest', path.join(src, 'AndroidManifest.xml'), 'res.zip']);
  run(path.join(path.dirname(java), win ? 'javac.exe' : 'javac'), ['-source', '11', '-target', '11', '-nowarn', '-Xlint:-options', '-cp', jar, '-d', 'cls', path.join(src, 'src', 'Device.java'), path.join(src, 'src', 'Send.java')]);
  const cls = path.join(dir, 'cls', 'com', 'cayadev', 'midiprobe');
  lib('d8.jar', 'com.android.tools.r8.D8', ['--release', '--min-api', '29', '--lib', jar, '--output', '.'].concat(fs.readdirSync(cls).map((f) => path.join(cls, f))));
  run(path.join(bt, 'aapt'), ['add', 'raw.apk', 'classes.dex']);
  run(path.join(bt, 'zipalign'), ['-f', '4', 'raw.apk', 'probe.apk']);
  lib('apksigner.jar', 'com.android.apksigner.ApkSignerTool', ['sign', '--ks', path.join(os.homedir(), '.android', 'debug.keystore'), '--ks-pass', 'pass:android', 'probe.apk']);
  return path.join(dir, 'probe.apk');
}
const send = (hex) => { const r = D.adb(['shell', `am broadcast -f 32 -n ${PROBE}/.Send --es hex "${hex}"`]); if (!/tamam/.test(r)) throw new Error('aygıt yollamadı: ' + r); };
const hx = (...b) => b.map((x) => x.toString(16).padStart(2, '0')).join('');
const install = (apk) => D.adb(['install', '-r', apk]);
const remove = () => { try { D.adb(['uninstall', PROBE]); } catch { /* kurulu değil */ } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-midi-'));
  remove();
  install(build(dir));
  let a = await D.connect(await D.launch());
  const ev = (s) => a.evaluate(s);
  await until(() => ev('!!(window.SVShellMidi && SVAndroid.config.get() && SVShell.state().visible !== false)'), 15000);
  const keep = await ev('JSON.stringify({ control: SVAndroid.config.get().control || {}, visualizer: SVAndroid.config.get().visualizer, layers: SVAndroid.config.get().layers, scenes: SVAndroid.config.get().scenes || [], milkdrop: SVAndroid.config.get().milkdrop, _activeSceneId: SVAndroid.config.get()._activeSceneId || null, isBlackout: false })');
  const text = () => ev('document.querySelector("#sv-shell .sheet")?.innerText || ""');
  const tap = (t) => ev(`(() => { const b = [...document.querySelectorAll('#sv-shell button')].filter((x) => x.offsetParent && (x.innerText.trim() === ${JSON.stringify(t)} || x.getAttribute('aria-label') === ${JSON.stringify(t)})).pop(); if (!b) return false; b.click(); return true; })()`);
  const shot = async (n) => { if (out) { await sleep(500); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, n + '.png'), await a.screenshot()); } };
  const G = 'SVAndroid.config.get()';
  try {
    await ev(`SVAndroid.config.patch({ control: Object.assign({}, ${G}.control, { midi: { enabled: false, deviceId: 'yedekten-gelen', mappings: [] } }), isBlackout: false })`);
    await ev('(() => { SVShell.openPage(SVShellMidi.page()); return 1; })()');
    check('aygıt sayfada', await until(async () => /SV Probe|Probe/.test(await text()), 8000), (await text()).slice(0, 160));
    await shot('1-sayfa');

    // Öğrenme: arayüzden, gerçek sinyalle
    const learn = async (group, item, hex) => {
      const n = await ev(`${G}.control.midi.mappings.length`);
      await tap('Eşleme ekle') || await tap('Add mapping'); await sleep(400);
      await ev(`document.querySelector('.choice[data-v="${group}"]').click()`); await sleep(400);
      await ev(`document.querySelector('.choice[data-v="${item}"]').click()`); await sleep(500);
      send(hex);
      const ok = await until(() => ev(`(${G}.control.midi.mappings[${n}] || {}).cc >= 0`), 4000);
      return ok;
    };
    check('kaydırıcı öğrenildi', await learn('Görselleştirici', 'visualizer.glow', hx(0xb0, 7, 10)), await ev(`JSON.stringify(${G}.control.midi)`));
    await shot('2-esleme');
    await ev('SVShell.back()'); await sleep(300);
    check('tuş öğrenildi', await learn('act', 'action:blackout', hx(0x92, 36, 100)));
    await ev('SVShell.back()'); await sleep(300);
    send(hx(0x82, 36, 0));
    await shot('3-liste');

    // Sürme: sayfa kapalıyken de
    await ev('SVShell.close()');
    const glow = `(() => { const c = ${G}; const p = SVLayers.effectivePath(c, 'visualizer.glow'); return [c.visualizer.glow, p.split('.').reduce((o, k) => o[k], c)]; })()`;
    await ev(`(() => { window.__n = 0; window.api.onConfigPatch(() => window.__n++); return 1; })()`);
    send(Array.from({ length: 128 }, (_, i) => hx(0xb0, 7, i)).join(' '));
    check('kaydırıcı sonuna geldi', await until(async () => { const g = await ev(glow); return g[0] === 1 && g[1] === 1; }, 4000), await ev(glow));
    const n = await ev('window.__n');
    check('128 ileti az sayıda ayar yazımı', n > 0 && n < 40, n);
    send(hx(0xb0, 7, 0));
    check('kaydırıcı başa döndü', await until(async () => (await ev(glow))[1] === 0, 3000), await ev(glow));

    const black = () => ev(`!!${G}.isBlackout`);
    send(hx(0x92, 36, 100)); await sleep(500);
    check('tuşa basınca karardı', await black());
    send(hx(0x92, 36, 90)); await sleep(400);
    check('bırakmadan ikinci basış sayılmaz', await black());
    send(hx(0x82, 36, 0) + ' ' + hx(0x92, 36, 100)); await sleep(500);
    check('ikinci basış geri açtı', !(await black()));
    send(hx(0x82, 36, 0));

    // Sonsuz düğme, sahne, anlık efekt, MilkDrop
    await ev(`(() => { const c = ${G}; const mk = (id) => ({ id, name: id, data: JSON.parse(JSON.stringify({ visualizer: c.visualizer, background: c.background, layers: c.layers, layerStack: c.layerStack })) });
      SVAndroid.config.patch({ scenes: [mk('p1'), mk('p2')], control: Object.assign({}, c.control, { midi: Object.assign({}, c.control.midi, { mappings: [
        { id: 'e', kind: 'cc', channel: 0, cc: 20, target: 'visualizer.barCount', relative: 'twos-complement' },
        { id: 's', kind: 'note', channel: 0, cc: 1, target: 'scene:p2' }, { id: 'n', kind: 'note', channel: 0, cc: 2, target: 'action:nextScene' },
        { id: 'f', kind: 'note', channel: 0, cc: 3, target: 'fx:flash' }, { id: 'v', kind: 'note', channel: 0, cc: 4, target: 'action:nextVisualizer' },
        { id: 'x', kind: 'cc', channel: 0, cc: 99, target: 'action:previewTake' }] }) }) }); window.__fx = []; window.api.onMomentaryFx((l) => window.__fx.push(l.join())); return 1; })()`);
    const bars = `(() => { const c = ${G}; return SVLayers.effectivePath(c, 'visualizer.barCount').split('.').reduce((o, k) => o[k], c); })()`;
    await ev(`(() => { const c = JSON.parse(JSON.stringify(${G})); c.visualizer.barCount = 64; SVLayers.setEffective(c, 'visualizer.barCount', 64); SVAndroid.config.patch({ visualizer: c.visualizer, layers: c.layers }); return 1; })()`);
    const b0 = await ev(bars);
    send(Array(10).fill(hx(0xb0, 20, 1)).join(' ')); await until(async () => (await ev(bars)) >= b0 + 10, 4000);
    const b1 = await ev(bars);
    send(Array(10).fill(hx(0xb0, 20, 127)).join(' ')); await until(async () => Math.abs((await ev(bars)) - b0) <= 1, 4000);
    check('sonsuz düğme ileri ve geri', b1 > b0 && Math.abs((await ev(bars)) - b0) <= 1, [b0, b1, await ev(bars)]);
    send(hx(0x90, 1, 100) + ' ' + hx(0x80, 1, 0)); await sleep(700);
    check('sahne tuşu', (await ev(`${G}._activeSceneId`)) === 'p2');
    send(hx(0x90, 2, 100) + ' ' + hx(0x80, 2, 0)); await sleep(700);
    check('sonraki sahne', (await ev(`${G}._activeSceneId`)) === 'p1');
    const type = `SVLayers.currentType(${G}, 'visualizer')`;
    const t0 = await ev(type);
    send(hx(0x90, 4, 100) + ' ' + hx(0x80, 4, 0)); await sleep(900);
    check('sonraki görselleştirici', (await ev(type)) !== t0, [t0, await ev(type)]);
    send(hx(0x90, 3, 100)); await sleep(400); send(hx(0x90, 3, 0)); await sleep(400);
    check('anlık efekt basılı tutulur, bırakınca biter', JSON.stringify(await ev('window.__fx')) === '["flash",""]', await ev('window.__fx'));

    // Çıkar-tak: basılı efekt bırakılır, aygıt geri gelince düğmeler sürer
    send(hx(0x90, 3, 100)); await sleep(300);
    D.adb(['shell', 'pm disable-user --user 0 ' + PROBE]); // kaldırıp kurmak gerçek telefonda her seferinde onay istiyor
    check('aygıt çıkınca efekt bırakıldı', await until(async () => (await ev('window.__fx')).pop() === '', 5000), await ev('window.__fx'));
    D.adb(['shell', 'pm enable ' + PROBE]); await sleep(2500);
    const t1 = await ev(type);
    check('aygıt geri gelince sürüyor', await until(async () => { try { send(hx(0x90, 4, 100) + ' ' + hx(0x80, 4, 0)); } catch { return false; } await sleep(700); return (await ev(type)) !== t1; }, 10000));
    check('sayfada hata yok', !a.logs.some((l) => /error/i.test(String(l.level || l.type || ''))), a.logs.filter((l) => /error/i.test(String(l.level || l.type || ''))).slice(0, 3));
    // MIDI açıkken yeniden açılış: ilk istek boş ya da yanıtsız kalabiliyor
    await ev('SVAndroid.config.flush()');
    for (const n of [1, 2, 3]) {
      a.close();
      a = await D.connect(await D.launch());
      check('açılışta aygıt bulundu ' + n, await until(async () => /Probe/.test(await ev('SVShellMidi.sub()')), 12000), await ev('SVShellMidi.sub()'));
    }
  } finally {
    await ev(`(() => { SVAndroid.config.patch(${keep}); return SVAndroid.config.flush(); })()`).catch(() => {});
    await sleep(600);
    remove();
    fs.rmSync(dir, { recursive: true, force: true });
    a.close();
  }
  console.log(bad ? bad + ' SORUN' : 'HEPSİ TAMAM');
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); remove(); process.exit(1); });
