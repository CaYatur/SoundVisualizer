/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* macOS TÜM SİSTEM SESİ (#1283): "Varsayılan" sanal aygıt yerine uygulamanın
   ScreenCaptureKit yardımcısının --system kipine çevrilir; sanal aygıt
   yalnız yedek. Burada çalıştıramadığımız platformun kuralları saf
   işlevlerle ve kaynak denetimiyle sınanıyor; Swift derlemesi CI'da
   (mac-helper.yml), gerçek ses ancak bir Mac'te. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const IA = require('../src/shared/internal-audio.js');
const AA = require('../src/shared/app-audio.js');
const D = require('../src/shared/audio-devices.js');
const R = require('../src/shared/audio-repair.js');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const MAC = { platform: 'darwin', helper: true, selfPid: 4242, label: 'System audio (without this app)' };

/* ---------------------------------------------------------------- plan */

test('izin varken "Varsayılan" yerleşik tüm sistem kaynağına çevrilir', () => {
  const p = IA.planNativeSystem(['Desk Mic', 'default'], Object.assign({ code: 'OK' }, MAC));
  assert.strictEqual(p.applied, true, 'kendi sesimiz yakalamada yok');
  assert.strictEqual(p.sources[0], 'Desk Mic', 'öteki kaynaklar yerinde kalır');
  const s = p.sources[1];
  assert.deepStrictEqual(
    { kind: s.kind, system: s.system, self: s.self, mode: s.mode, pid: s.pid, match: s.match },
    { kind: 'app', system: true, self: true, mode: 'exclude', pid: 4242, match: 'system' }
  );
  assert.strictEqual(s.fallback, undefined, 'izin varken yedeğe dönülmez');
});

test('zaman çizelgesi sesi olmasa da uygulanır (Windows planından farkı)', () => {
  const p = IA.planNativeSystem(['default'], Object.assign({ code: 'OK', hasTimelineAudio: false }, MAC));
  assert.strictEqual(p.sources[0].system, true);
});

test('izin yokken kaynak kalır ama sanal aygıta dönme izni taşır', () => {
  const p = IA.planNativeSystem(['default'], Object.assign({ code: 'MAC_NO_PERMISSION' }, MAC));
  assert.strictEqual(p.sources[0].system, true);
  assert.strictEqual(p.sources[0].fallback, 'default');
  assert.strictEqual(p.applied, false, 'yedek sanal aygıt bizim sesimizi taşıyabilir');
});

test('yardımcı yok, eski macOS, başka platform: eski yol sürer', () => {
  const cases = [
    Object.assign({}, MAC, { code: 'OK', helper: false }),
    Object.assign({}, MAC, { code: 'MAC_TOO_OLD' }),
    Object.assign({}, MAC, { code: 'NO_HELPER' }),
    Object.assign({}, MAC, { code: 'OK', platform: 'win32' }),
    Object.assign({}, MAC, { code: 'OK', platform: 'linux' }),
  ];
  for (const o of cases) {
    const p = IA.planNativeSystem(['default'], o);
    assert.deepStrictEqual(p.sources, ['default'], JSON.stringify(o));
    assert.strictEqual(p.applied, false);
  }
});

test('"şu uygulama hariç her şey" seçiliyse ikinci bir tüm sistem akışı açılmaz', () => {
  const ex = { kind: 'app', match: 'Music', mode: 'exclude', label: 'Music' };
  const p = IA.planNativeSystem(['default', ex], Object.assign({ code: 'OK' }, MAC));
  assert.deepStrictEqual(p.sources, ['default', ex]);
  assert.strictEqual(IA.planNativeSystem(['Desk Mic'], Object.assign({ code: 'OK' }, MAC)).applied, false, '"Varsayılan" yoksa dokunulmaz');
});

test('kaynak ayrıştırması sistem bayrağını ve yedeği korur; dahil uygulamalar iki kez sayılmaz', () => {
  const sys = IA.planNativeSystem(['default'], Object.assign({ code: 'MAC_NO_PERMISSION' }, MAC)).sources[0];
  const inc = { kind: 'app', match: 'Music', mode: 'include', label: 'Music' };
  const split = AA.splitSources(['Desk Mic', inc, sys]);
  assert.deepStrictEqual(split.devices, ['Desk Mic']);
  assert.strictEqual(split.apps.length, 1, 'tüm sistem zaten Music\'i taşıyor');
  assert.strictEqual(split.apps[0].system, true);
  assert.strictEqual(split.apps[0].fallback, 'default');
  assert.strictEqual(split.apps[0].pid, 4242);
  // Sıradan bir uygulama kaynağına bayrak sızmaz
  const plain = AA.normalizeApp({ kind: 'app', match: 'Music', fallback: 'default' });
  assert.strictEqual(plain.system, undefined);
  assert.strictEqual(plain.fallback, undefined);
});

/* ----------------------------------------------------------- aygıt yedeği */

test('macOS: sistem sesi istendiğinde mikrofona hiçbir koşulda düşülmez', () => {
  const onlyMic = [{ id: 1, name: 'MacBook Pro Microphone', kind: 'input', isDefault: true }];
  assert.strictEqual(D.pickDefault(onlyMic, 'darwin'), null);
  // Öteki platformlarda eski davranış (ilk aygıt) korunur
  assert.strictEqual(D.pickDefault(onlyMic, 'linux').name, 'MacBook Pro Microphone');
});

test('sanal aygıt önerisi yerleşik yolu anar ve BlackHole\'u yedek olarak sunar', () => {
  const a = D.loopbackAdvice([{ name: 'MacBook Pro Speakers', kind: 'output', isDefault: true }], 'darwin');
  assert.match(a.message, /fallback/i);
  assert.match(a.message, /BlackHole/);
  assert.doesNotMatch(a.message, /cannot capture system audio on its own/);
});

/* ---------------------------------------------------------------- onarım */

function macFacts(mac, devices) {
  return {
    platform: 'darwin',
    diagnostic: { ok: true, devices: devices || [{ name: 'MacBook Pro Speakers', kind: 'output', isDefault: true }, { name: 'MacBook Pro Microphone', kind: 'input', isDefault: true }] },
    sources: ['default'],
    signal: { capturing: true, silentMs: 0 },
    expecting: true,
    capture: { restarts: 0 },
    appCapture: true,
    mac,
  };
}

test('onarım: yerleşik yol varken sanal aygıt kurmak önerilmez', () => {
  const a = R.assess(macFacts({ permission: true, helper: true, nativeSystem: true }));
  const codes = a.findings.map((f) => f.code);
  assert.ok(!codes.includes('NO_LOOPBACK_DARWIN'), codes.join(','));
  assert.ok(!a.offers.some((o) => o.id === 'mac-help'));
});

test('onarım: yerleşik yol izinsizse izin istenir, BlackHole değil', () => {
  const a = R.assess(macFacts({ permission: false, helper: true, nativeSystem: true }));
  const codes = a.findings.map((f) => f.code);
  assert.ok(codes.includes('MAC_PERMISSION_OFF'));
  assert.ok(!codes.includes('NO_LOOPBACK_DARWIN'));
  assert.strictEqual(a.offers.find((o) => o.id === 'mac-permission').action.type, 'request-permission');
});

test('onarım: yerleşik yol yoksa (yardımcı eksik) yedek olarak sanal aygıt yardımı', () => {
  const a = R.assess(macFacts({ permission: undefined, helper: false, nativeSystem: false }));
  assert.ok(a.findings.some((f) => f.code === 'NO_LOOPBACK_DARWIN'));
  assert.ok(a.offers.some((o) => o.id === 'mac-help'));
  const i18n = require('../src/shared/i18n.js').MCP_I18N['repair.help.mac-loopback'];
  assert.match(i18n.en, /fallback/i);
  assert.match(i18n.tr, /[Yy]edek/);
});

/* ------------------------------------------------------- paket ve kaynak */

test('Info.plist sistem sesi kaydı açıklamasını da taşır; mikrofon metni sanal sürücü istemez', () => {
  const info = require('../package.json').build.mac.extendInfo;
  assert.ok(info.NSAudioCaptureUsageDescription && info.NSAudioCaptureUsageDescription.length > 30);
  assert.match(info.NSAudioCaptureUsageDescription, /^CaYaDev SoundVisualizer /);
  assert.doesNotMatch(info.NSMicrophoneUsageDescription, /blackhole|virtual|driver/i);
});

test('Swift yardımcısı --system kipini taşır ve kendini/uygulamayı dışarıda bırakır', () => {
  const sw = read('native/app-audio-helper-mac/AppAudioHelper.swift');
  assert.match(sw, /args\[1\] == "--system"/);
  assert.match(sw, /func captureSystem\(selfPid: pid_t[,)]/);
  assert.match(sw, /SYSTEM-CAPTURE-START/);
  assert.match(sw, /excludingApplications: excluded/);
  assert.match(sw, /cfg\.excludesCurrentProcessAudio = true/);
  assert.match(sw, /PARENT-EXITED/, 'ana süreç kapanınca yardımcı öksüz kalmaz');
  // Yakalama süreci yeniden kurulunca (kaynak değişti) eski akış kapanır
  assert.match(sw, /let startParent = getppid\(\)/);
  assert.match(sw, /if pp != startParent \|\| pp == 1 \{ finish\("PARENT-EXITED orphaned"\) \}/);
  // İzin penceresini kendiliğinden açmaz: yalnız --request açar
  const sys = sw.slice(sw.indexOf('func captureSystem'), sw.indexOf('func runStream'));
  assert.ok(!/CGRequestScreenCaptureAccess/.test(sys));
});

test('Node tarafı: yardımcı --system ile başlar, izin reddi "kapandı" değil hata olarak söylenir', () => {
  const ac = read('src/main/app-capture.js');
  assert.match(ac, /function spawnSystem\(selfPid\)/);
  assert.match(ac, /\['--system'\]/);
  const cap = require('../src/main/app-capture.js');
  assert.strictEqual(typeof cap.spawnSystem, 'function');
  assert.strictEqual(cap.EXIT_PERMISSION, 3);
  if (process.platform !== 'darwin') assert.strictEqual(cap.spawnSystem(1), null);
  const lh = read('src/main/loopback-helper.js');
  assert.match(lh, /appCapture\.spawnSystem\(target\.pid\)/);
  assert.match(lh, /code === appCapture\.EXIT_PERMISSION/);
  assert.match(lh, /app\.system \? 'default'/, 'satır "Varsayılan" anahtarıyla raporlanır');
  assert.match(lh, /a\.system && a\.fallback === 'default'/);
  // Açılamayan tüm sistem yakalaması 2 sn'de bir sessizce dönmez
  assert.match(lh, /appBackoffUntil\[index\] = Date\.now\(\) \+ SYSTEM_RETRY_MS;/);
});

test('satır iletileri Türkçe, İngilizce sözlükte karşılıkları var', () => {
  const lh = read('src/main/loopback-helper.js');
  const dict = read('src/shared/i18n.js');
  const msgs = [];
  const re = /srcState\(app, 'failed', (?:app\.system\s*\?\s*)?'([^']+)'(?:\s*:\s*'([^']+)')?\)/g;
  let m;
  while ((m = re.exec(lh))) { msgs.push(m[1]); if (m[2]) msgs.push(m[2]); }
  assert.ok(msgs.length >= 4, msgs.join(' | '));
  for (const s of msgs) assert.ok(dict.includes("'" + s + "':"), 'İngilizce karşılığı yok: ' + s);
});

test('ana süreç: macOS planı her yakalamada, izin verilince önbellek düşer', () => {
  const m = read('src/main/main.js');
  assert.match(m, /internalAudio\.planNativeSystem\(real,/);
  const req = m.slice(m.indexOf('function requestAppAudioPermission'), m.indexOf("ipcMain.handle('diagnose-audio'"));
  assert.match(req, /appAvailCache = null/);
  assert.match(req, /syncCapture\(\)/);
  assert.match(m, /nativeSystem: !!av && /);
});
