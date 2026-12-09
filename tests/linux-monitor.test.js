/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* LINUX VARSAYILAN ÇIKIŞ MONİTÖRÜ (#1284): pactl çıktısı ayrıştırma,
   varsayılan sink → monitör çözümü, ad kalıbı yedeği, AppImage kütüphane
   yolu kuralı, makineye uyan neden. Gerçek PulseAudio ile sınama
   scripts/linux-audio-ci.js'te (CI). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const M = require('../src/shared/linux-monitor.js');
const R = require('../src/shared/audio-repair.js');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const SOURCES = `Source #51
	State: SUSPENDED
	Name: alsa_output.pci-0000_00_1f.3.analog-stereo.monitor
	Description: Monitor of Built-in Audio Analog Stereo
	Driver: module-alsa-card.c
	Monitor of Sink: alsa_output.pci-0000_00_1f.3.analog-stereo
	Properties:
		device.description = "Monitor of Built-in Audio Analog Stereo"
		device.class = "monitor"

Source #52
	State: RUNNING
	Name: bluez_output.AA_BB.1.monitor
	Description: Monitor of Kulaklık
	Monitor of Sink: bluez_output.AA_BB.1
	Properties:
		device.description = "Monitor of Kulaklık"

Source #53
	State: SUSPENDED
	Name: alsa_input.pci-0000_00_1f.3.analog-stereo
	Description: Built-in Audio Analog Stereo
	Monitor of Sink: n/a
	Properties:
		device.description = "Built-in Audio Analog Stereo"
`;

const DEVICES = [
  { name: 'Built-in Audio Analog Stereo', kind: 'output', isDefault: true },
  { name: 'Monitor of Built-in Audio Analog Stereo', kind: 'input', isDefault: false },
  { name: 'Monitor of Kulaklık', kind: 'input', isDefault: false },
  { name: 'Built-in Audio Analog Stereo', kind: 'input', isDefault: true },
];
const TOOLS = { pactl: true, parec: true, pipewire: true };

test('pactl list sources ayrıştırılıyor: ad, açıklama, hangi sink\'in monitörü', () => {
  const s = M.parseSources(SOURCES);
  assert.strictEqual(s.length, 3);
  assert.deepStrictEqual(s[1], { name: 'bluez_output.AA_BB.1.monitor', description: 'Monitor of Kulaklık', monitorOf: 'bluez_output.AA_BB.1' });
  assert.strictEqual(s[2].monitorOf, null, 'mikrofon monitör değil');
});

test('ses modülünün okuduğu özellik, üst satırdaki açıklamadan önce gelir', () => {
  const s = M.parseSources('Source #1\n\tName: x.monitor\n\tDescription: Eski Ad\n\tMonitor of Sink: x\n\tProperties:\n\t\tdevice.description = "Yeni \\"Ad\\""\n');
  assert.strictEqual(s[0].description, 'Yeni "Ad"');
});

test('varsayılan sink iki biçimden okunur', () => {
  assert.strictEqual(M.parseDefaultSink('bluez_output.AA_BB.1\n'), 'bluez_output.AA_BB.1');
  assert.strictEqual(M.parseDefaultSink('Server Name: PulseAudio (on PipeWire 1.0.5)\nDefault Sink: alsa_output.x\nDefault Source: y\n'), 'alsa_output.x');
  assert.strictEqual(M.parseDefaultSink(''), null);
  assert.strictEqual(M.parseDefaultSink('Server Name: x\n'), null);
});

test('birden çok monitör varken varsayılan çıkışınki seçilir, ad sırası değil', () => {
  const sources = M.parseSources(SOURCES);
  const r = M.resolve({ tools: TOOLS, server: true, defaultSink: 'bluez_output.AA_BB.1', sources, devices: DEVICES });
  assert.strictEqual(r.code, 'OK');
  assert.strictEqual(r.device.name, 'Monitor of Kulaklık');
  const other = M.resolve({ tools: TOOLS, server: true, defaultSink: 'alsa_output.pci-0000_00_1f.3.analog-stereo', sources, devices: DEVICES });
  assert.strictEqual(other.device.name, 'Monitor of Built-in Audio Analog Stereo');
});

test('eşleme yalnız giriş aygıtlarında: aynı adlı çıkış ya da mikrofon seçilmez', () => {
  const r = M.matchDevice({ name: 'z.monitor', description: 'Built-in Audio Analog Stereo' }, DEVICES);
  assert.strictEqual(r.kind, 'input');
  // Monitör açıklaması listede yoksa mikrofona düşmez
  assert.strictEqual(M.matchDevice({ name: 'q.monitor', description: 'Monitor of HDMI' }, DEVICES), null);
});

test('makineye uyan neden', () => {
  const sources = M.parseSources(SOURCES);
  assert.strictEqual(M.resolve({ tools: TOOLS, server: false }).code, 'SERVER_DOWN');
  assert.strictEqual(M.resolve({ tools: TOOLS, server: true, defaultSink: null, sources, devices: DEVICES }).code, 'NO_DEFAULT_SINK');
  assert.strictEqual(M.resolve({ tools: TOOLS, server: true, defaultSink: 'hdmi', sources, devices: DEVICES }).code, 'MONITOR_MISSING');
  const hidden = M.resolve({ tools: TOOLS, server: true, defaultSink: 'bluez_output.AA_BB.1', sources, devices: [DEVICES[0]] });
  assert.strictEqual(hidden.code, 'MONITOR_NOT_VISIBLE');
  assert.strictEqual(hidden.monitor.name, 'bluez_output.AA_BB.1.monitor');
  // İzleyici aygıt listesini bilmez: eşlemeyi yardımcı yapar
  assert.strictEqual(M.resolve({ tools: TOOLS, server: true, defaultSink: 'bluez_output.AA_BB.1', sources }).code, 'OK');
});

test('pactl yoksa ad kalıbı yedeği; PipeWire katmansız ve yalnız ALSA ayrı söylenir', () => {
  const byName = M.resolve({ tools: { pactl: false, pipewire: true }, devices: DEVICES });
  assert.strictEqual(byName.code, 'NAME_ONLY');
  assert.ok(/^Monitor of/.test(byName.device.name));
  assert.strictEqual(M.resolve({ tools: { pactl: false, pipewire: true }, devices: [DEVICES[0]] }).code, 'NO_PULSE_LAYER');
  assert.strictEqual(M.resolve({ tools: { pactl: false, pipewire: false }, devices: [DEVICES[0]] }).code, 'ALSA_ONLY');
  assert.strictEqual(M.resolve({ tools: {}, devices: [] }).code, 'NO_SERVER');
});

test('her neden için yönlendiren bir metin var; OK ve NAME_ONLY için yok', () => {
  for (const code of ['SERVER_DOWN', 'NO_DEFAULT_SINK', 'MONITOR_MISSING', 'MONITOR_NOT_VISIBLE', 'NO_PULSE_LAYER', 'ALSA_ONLY', 'NO_SERVER']) {
    const a = M.adviceFor(code);
    assert.ok(a && a.code === 'LINUX_' + code && a.message.length > 30, code);
    assert.ok(!/no monitor source was found/i.test(a.message), code + ': genel metin değil');
  }
  assert.strictEqual(M.adviceFor('OK'), null);
  assert.strictEqual(M.adviceFor('NAME_ONLY'), null);
});

test('AppImage: paketin kütüphane yolu miras alınmaz, sistemin yolları kalır', () => {
  const env = M.systemEnv({ APPDIR: '/tmp/.mount_SVxyz', LD_LIBRARY_PATH: '/tmp/.mount_SVxyz/usr/lib:/opt/x/lib::/tmp/.mount_SVxyz/lib', HOME: '/home/u' }, { LC_ALL: 'C' });
  assert.strictEqual(env.LD_LIBRARY_PATH, '/opt/x/lib');
  assert.strictEqual(env.LC_ALL, 'C');
  assert.strictEqual(env.HOME, '/home/u');
  const only = M.systemEnv({ APPDIR: '/a', LD_LIBRARY_PATH: '/a/usr/lib' });
  assert.ok(!('LD_LIBRARY_PATH' in only), 'yalnız paketin yolu varsa değişken kalkar');
  const plain = M.systemEnv({ LD_LIBRARY_PATH: '/a/usr/lib' });
  assert.strictEqual(plain.LD_LIBRARY_PATH, '/a/usr/lib', '.deb ve geliştirme: dokunulmaz');
});

test('aynı kural uygulama başına yakalamada, aygıt listesinde ve sistem sesinde kullanılıyor', () => {
  assert.ok(/linux-monitor\.js'\)\.systemEnv\(process\.env, L\.C_LOCALE_ENV\)/.test(read('src/main/app-capture-linux.js')));
  const na = read('src/main/native-audio.js');
  assert.ok(/function baseEnv\(\)[\s\S]*systemEnv\(process\.env\)/.test(na));
  assert.ok(/function selfRunner\(\) \{\s*const env = Object\.assign\(baseEnv\(\)/.test(na));
  assert.ok(/function externalRunner\(\) \{\s*const env = baseEnv\(\)/.test(na));
  assert.ok(/M\.systemEnv\(process\.env, C_LOCALE\)/.test(read('src/main/linux-default-sink.js')));
});

test('yalnız varsayılanı değiştirebilecek olaylar yeniden çözümü tetikler', () => {
  assert.ok(M.isRelevantEvent("Event 'change' on server #0"));
  assert.ok(M.isRelevantEvent("Event 'new' on sink #61"));
  assert.ok(M.isRelevantEvent("Event 'remove' on source #62"));
  assert.ok(!M.isRelevantEvent("Event 'change' on sink-input #120"));
  assert.ok(!M.isRelevantEvent("Event 'new' on client #9"));
});

test('yardımcı "Varsayılan"ı ipucuyla çözer, ipucu yoksa eski yola düşer', () => {
  const h = read('src/main/loopback-helper.js');
  assert.ok(/if \(name === 'default'\) return hintedDefault\(\) \|\| devices\.pickDefault\(all\);/.test(h));
  assert.ok(/const generic = hintedDefault\(\) \? null : devices\.loopbackAdvice\(all\);/.test(h));
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.build.asarUnpack.includes('src/shared/linux-monitor.js'), 'yardımcı asar dışından require ediyor');
});

test('ana süreç: "Varsayılan" dinlenirken çıkış değişince yakalama yeniden kurulur, seçili aygıta dokunulmaz', () => {
  const m = read('src/main/main.js');
  const fn = m.slice(m.indexOf('function followLinuxDefault()'), m.indexOf('function followLinuxDefault()') + 600);
  assert.ok(/lastCaptureSource\.includes\('default'\)/.test(fn));
  assert.ok(/nativeAudio\.stopCapture\(\);\s*lastCaptureSource = null;\s*syncCapture\(\);/.test(fn));
  assert.ok(/Object\.assign\(linuxCaptureOpts\(\), lastCapturePcm/.test(m));
});

/* ---------------------------------------------------- onarım penceresi */

const linuxFacts = (linux, devices) => ({
  platform: 'linux',
  diagnostic: { ok: true, devices: devices || [{ name: 'Built-in Audio Analog Stereo', kind: 'output', isDefault: true }] },
  sources: ['default'],
  signal: { capturing: false, silentMs: null },
  linux: Object.assign({ server: true, pactl: true, parec: true }, linux),
});

test('onarım: Linux nedenleri genel "monitör yok" yerine söylenir', () => {
  const cases = {
    NO_PULSE_LAYER: 'LINUX_NO_PULSE_LAYER',
    ALSA_ONLY: 'LINUX_ALSA_ONLY',
    NO_DEFAULT_SINK: 'LINUX_NO_DEFAULT_SINK',
    MONITOR_MISSING: 'LINUX_MONITOR_MISSING',
    SERVER_DOWN: 'LINUX_SERVER_DOWN',
  };
  for (const [setup, code] of Object.entries(cases)) {
    const a = R.assess(linuxFacts({ setupCode: setup }));
    assert.ok(a.findings.some((f) => f.code === code), setup + ' → ' + JSON.stringify(a.findings));
    assert.ok(!a.findings.some((f) => f.code === 'NO_LOOPBACK_LINUX'), setup);
  }
  const hidden = R.assess(linuxFacts({ setupCode: 'OK', monitor: { name: 'x.monitor', description: 'Monitor of X' }, defaultMonitor: null }));
  assert.ok(hidden.findings.some((f) => f.code === 'LINUX_MONITOR_NOT_VISIBLE'));
  assert.ok(hidden.offers.some((o) => o.action.topic === 'linux-client-lib'));
});

test('onarım: monitör görünür ama varsayılanınki değilse de söylenir', () => {
  const devices = [{ name: 'Monitor of HDMI', kind: 'input', isDefault: false }];
  const a = R.assess(linuxFacts({ setupCode: 'OK', monitor: { name: 'b.monitor', description: 'Monitor of Kulaklık' }, defaultMonitor: null }, devices));
  assert.ok(a.findings.some((f) => f.code === 'LINUX_MONITOR_NOT_VISIBLE'), JSON.stringify(a.findings));
  const ok = R.assess(linuxFacts({ setupCode: 'OK', monitor: { name: 'h.monitor', description: 'Monitor of HDMI' }, defaultMonitor: 'Monitor of HDMI' }, devices));
  assert.strictEqual(ok.state, 'healthy');
});

/* Ses modülünün Pulse arka ucunun gerçek listesi (Ubuntu 24.04, PipeWire
   1.0.5, sanal makinede ölçüldü): her çıkış bir kez, adı sunucudaki
   açıklamayla birebir değil, giriş kanalları o çıkışın monitörü. Ayrı
   "Monitor of …" girişi yok. */
const PULSE_DEVICES = [
  { id: 129, name: 'Built-in Audio', kind: 'output', channels: 2, inputChannels: 2, api: 'pulse', isDefault: true },
  { id: 130, name: 'SV_B', kind: 'output', channels: 2, inputChannels: 2, api: 'pulse', isDefault: false },
];

test('Pulse arka ucu: varsayılan çıkışın kendisi monitör olarak eşleşir', () => {
  const sources = M.parseSources(SOURCES);
  const mon = M.monitorOfSink('alsa_output.pci-0000_00_1f.3.analog-stereo', sources);
  assert.strictEqual(M.matchDevice(mon, PULSE_DEVICES).name, 'Built-in Audio');
  const r = M.resolve({ tools: TOOLS, server: true, defaultSink: 'alsa_output.pci-0000_00_1f.3.analog-stereo', sources, devices: PULSE_DEVICES });
  assert.strictEqual(r.code, 'OK', 'monitör görünüyor; "görünmüyor" uyarısı yanlış olur');
  assert.strictEqual(r.device.id, 129);
});

test('Pulse arka ucu: varsayılan değişince işaretli çıkış seçilir', () => {
  const moved = PULSE_DEVICES.map((d) => Object.assign({}, d, { isDefault: d.name === 'SV_B' }));
  assert.strictEqual(M.matchDevice({ name: 'SV_B.monitor', description: 'Monitor of SV_B' }, moved).name, 'SV_B');
});

test('pactl yokken de Pulse arka ucunun monitörü görülür: PipeWire katmansız denmez', () => {
  const r = M.resolve({ tools: { pactl: false, pipewire: true }, devices: PULSE_DEVICES });
  assert.strictEqual(r.code, 'NAME_ONLY');
  assert.strictEqual(r.device.name, 'Built-in Audio');
});

test('ALSA arka ucunun çıkışı monitör sayılmaz (giriş olarak mikrofonu verir)', () => {
  const alsa = [{ id: 129, name: 'Default ALSA Device', kind: 'output', channels: 64, inputChannels: 64, api: 'alsa', isDefault: true }];
  assert.strictEqual(M.matchDevice({ name: 'x.monitor', description: 'Monitor of X' }, alsa), null);
  assert.strictEqual(M.resolve({ tools: { pactl: false, pipewire: true }, devices: alsa }).code, 'NO_PULSE_LAYER');
});
