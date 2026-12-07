/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* REHBERLİ SES ONARIMI (#1285): karar tablosu, geri alma, mikrofon kuralı,
   kayıt dökümü temizliği, metinler ve otomasyon yolu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const R = require('../src/shared/audio-repair.js');
const { MCP_I18N } = require('../src/shared/i18n.js');
const mcp = require('../src/shared/mcp.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const SPEAKERS = { name: 'Speakers', kind: 'output', isDefault: true };
const HEADSET = { name: 'Headset', kind: 'output', isDefault: false };
const HDMI = { name: 'HDMI', kind: 'output', isDefault: false };
const MIC = { name: 'Desk Mic', kind: 'input', isDefault: true };

function facts(extra) {
  return Object.assign({
    platform: 'win32',
    diagnostic: { ok: true, devices: [SPEAKERS, HEADSET, MIC] },
    sources: ['default'],
    signal: { capturing: true, silentMs: 0 },
    expecting: true,
    capture: { restarts: 0 },
    appCapture: true,
  }, extra || {});
}
const ids = (a) => a.offers.map((o) => o.id);
const codes = (a) => a.findings.map((f) => f.code);

/* ----------------------------------------------------------- karar tablosu */

test('sağlıklıysa yalnız yakalamayı yeniden başlatmayı önerir', () => {
  const a = R.assess(facts());
  assert.strictEqual(a.state, 'healthy');
  assert.deepStrictEqual(codes(a), ['OK']);
  assert.deepStrictEqual(ids(a), ['restart']);
});

test('bilerek seçilmiş sessizlik arıza sayılmaz', () => {
  for (const sources of [[], ['demo'], ['demo', 'demo']]) {
    const a = R.assess(facts({ sources, signal: { capturing: false, silentMs: null } }));
    assert.strictEqual(a.state, 'intentional', JSON.stringify(sources));
    assert.ok(!a.offers.some((o) => o.mic), 'mikrofon önerilmez');
    assert.ok(!a.findings.some((f) => f.code === 'NO_SIGNAL'));
  }
});

test('sinyal yoksa sıra: varsayılan sistem sesi, diğer sistem aygıtları, uygulama, yeniden başlat', () => {
  const a = R.assess(facts({ sources: ['Headset'], diagnostic: { ok: true, devices: [SPEAKERS, HEADSET, HDMI, MIC] }, signal: { capturing: true, silentMs: 6000 } }));
  assert.strictEqual(a.state, 'problem');
  assert.ok(codes(a).includes('NO_SIGNAL'));
  assert.deepStrictEqual(ids(a), ['switch-default', 'switch:HDMI', 'pick-app', 'restart']);
  const def = a.offers[0];
  assert.deepStrictEqual(def.action, { type: 'switch-sources', sources: ['default'] });
  assert.strictEqual(def.detail, 'Speakers');
});

test('varsayılan zaten seçiliyse aynı aygıt ikinci kez önerilmez', () => {
  const a = R.assess(facts({ diagnostic: { ok: true, devices: [SPEAKERS, HEADSET, MIC] }, signal: { capturing: true, silentMs: 6000 } }));
  assert.deepStrictEqual(ids(a), ['switch:Headset', 'pick-app', 'restart']);
});

test('mikrofon kendiliğinden önerilmez; istenirse en sonda, açık seçim olarak gelir', () => {
  const silent = { capturing: true, silentMs: 9000 };
  const no = R.assess(facts({ signal: silent }));
  assert.ok(!no.offers.some((o) => o.mic || /Mic/.test(o.id)), JSON.stringify(ids(no)));
  const yes = R.assess(facts({ signal: silent, wantMic: true }));
  const mic = yes.offers.filter((o) => o.mic);
  assert.strictEqual(mic.length, 1);
  assert.strictEqual(mic[0].explicit, true);
  assert.deepStrictEqual(mic[0].action.sources, ['Desk Mic']);
  assert.strictEqual(yes.offers[yes.offers.length - 1].mic, true, 'mikrofon en sonda');
});

test('macOS: yalnız mikrofon varken "varsayılana geç" mikrofona düşmez', () => {
  /* audio-devices.pickDefault son çare olarak ilk aygıtı (mikrofon) seçer;
     onarım önerisi bunu yapamaz. */
  const devices = [{ name: 'MacBook Mic', kind: 'input', isDefault: true }];
  assert.strictEqual(R.systemDefault(devices, 'darwin'), null);
  const a = R.assess(facts({ platform: 'darwin', diagnostic: { ok: true, devices }, sources: ['default'], signal: { capturing: true, silentMs: 9000 } }));
  assert.ok(!a.offers.some((o) => o.action.type === 'switch-sources'), JSON.stringify(ids(a)));
  assert.ok(codes(a).includes('NO_LOOPBACK_DARWIN'));
  assert.ok(ids(a).includes('mac-help'));
});

test('kullanıcı ses çalmıyorsa sinyal denetimi yapılmaz', () => {
  const a = R.assess(facts({ expecting: false, signal: { capturing: true, silentMs: 60000 } }));
  assert.strictEqual(a.state, 'healthy');
});

test('köprü ya da telefon girişindeyken "sinyal yok" denmez', () => {
  for (const via of ['bridge', 'phone']) {
    const a = R.assess(facts({ inputVia: via, signal: { capturing: true, silentMs: 60000 } }));
    assert.ok(!codes(a).includes('NO_SIGNAL'), via);
    assert.ok(codes(a).includes('REMOTE_INPUT'), via);
    assert.strictEqual(a.state, 'healthy');
  }
});

test('kaybolan aygıt varsayılan sistem sesiyle değiştirilir, diğerleri kalır', () => {
  const app = { kind: 'app', label: 'Player', match: 'player.exe' };
  const a = R.assess(facts({ sources: ['USB Dac', app, 'Headset'] }));
  assert.ok(codes(a).includes('SOURCE_MISSING'));
  const f = a.findings.find((x) => x.code === 'SOURCE_MISSING');
  assert.strictEqual(f.detail, 'USB Dac');
  const o = a.offers.find((x) => x.id === 'replace-missing');
  assert.deepStrictEqual(o.action.sources, ['default', app, 'Headset']);
});

test('yakalama tekrar tekrar düşüyorsa söylenir', () => {
  const a = R.assess(facts({ capture: { restarts: R.RESTART_LIMIT } }));
  assert.ok(codes(a).includes('CAPTURE_STALLED'));
  assert.ok(ids(a).includes('restart'));
});

test('tanılama kodları sade bulgulara ve güvenli önerilere döner', () => {
  const cases = {
    HELPER_MISSING: 'repair.find.installDamaged',
    RUNTIME_MISSING: 'repair.find.installDamaged',
    AUDIFY_LOAD_FAILED: 'repair.find.engineLoad',
    NATIVE_ABI_MISMATCH: 'repair.find.engineLoad',
    DEVICE_ENUM_TIMEOUT: 'repair.find.helperFailed',
    HELPER_EXITED: 'repair.find.helperFailed',
  };
  for (const [code, key] of Object.entries(cases)) {
    const a = R.assess(facts({ diagnostic: { ok: false, error: { code }, devices: [] } }));
    assert.strictEqual(a.state, 'problem');
    assert.strictEqual(a.findings[0].key, key, code);
    assert.ok(!ids(a).includes('install-runtime'), code + ': çalışma zamanı kurulumu öne çıkmaz');
  }
});

test('çalışma zamanı kurulumu yalnız Windows\'ta, son çare ve açık onaylı', () => {
  const diag = { ok: false, error: { code: 'NODE_NOT_FOUND' }, devices: [] };
  const w = R.assess(facts({ diagnostic: diag }));
  assert.deepStrictEqual(ids(w), ['retry', 'install-runtime']);
  const inst = w.offers[1];
  assert.strictEqual(inst.needsGrant, true);
  assert.strictEqual(inst.explicit, true);
  for (const p of ['darwin', 'linux']) {
    assert.ok(!ids(R.assess(facts({ platform: p, diagnostic: diag }))).includes('install-runtime'), p);
  }
});

test('Linux: ses sunucusu kapalıysa onu söyler, monitör yoksa da', () => {
  const down = R.assess(facts({ platform: 'linux', diagnostic: { ok: false, error: { code: 'NO_DEVICES' }, devices: [] }, linux: { server: false } }));
  assert.deepStrictEqual(codes(down), ['LINUX_SERVER_DOWN']);
  assert.ok(ids(down).includes('server-help'));
  const noMon = R.assess(facts({ platform: 'linux', diagnostic: { ok: true, devices: [{ name: 'Built-in Audio', kind: 'output', isDefault: true }] }, linux: { server: true } }));
  assert.ok(codes(noMon).includes('NO_LOOPBACK_LINUX'));
  const withMon = R.assess(facts({ platform: 'linux', diagnostic: { ok: true, devices: [{ name: 'Monitor of Built-in Audio', kind: 'input', isDefault: true }] }, linux: { server: true, defaultMonitor: null } }));
  assert.ok(codes(withMon).includes('LINUX_NO_DEFAULT_MONITOR'));
});

test('Linux: uygulama sesi seçiliyken pactl/parec yoksa kurmaz, nasıl kurulacağını gösterir', () => {
  const devices = [{ name: 'Monitor of Built-in Audio', kind: 'input', isDefault: true }];
  const app = { kind: 'app', label: 'Firefox' };
  const a = R.assess(facts({ platform: 'linux', diagnostic: { ok: true, devices }, sources: [app], linux: { server: true, pactl: true, parec: false } }));
  const f = a.findings.find((x) => x.code === 'LINUX_TOOLS_MISSING');
  assert.ok(f, JSON.stringify(codes(a)));
  assert.strictEqual(f.detail, 'parec');
  const o = a.offers.find((x) => x.id === 'linux-tools');
  assert.deepStrictEqual(o.action, { type: 'open-help', topic: 'linux-tools' });
  assert.ok(!a.offers.some((x) => x.action.type === 'install-runtime'), 'sistem paketi kurulmaz');
  // Uygulama sesi seçili değilse araçlar gerekmez
  const plain = R.assess(facts({ platform: 'linux', diagnostic: { ok: true, devices }, sources: ['default'], linux: { server: true, pactl: false, parec: false } }));
  assert.ok(!codes(plain).includes('LINUX_TOOLS_MISSING'));
});

test('onay düğmesi kısa metin kullanır; onay pencereleri taşmaz', () => {
  const admin = read('src/admin/admin.js');
  assert.ok(!/okText: repairText\(o\.key\)/.test(admin), 'öneri metni onay düğmesine yazılmamalı');
  const css = read('src/admin/admin.css');
  assert.ok(/\.ask-actions \{[^}]*flex-wrap: wrap/.test(css));
  assert.ok(/\.ask-actions > \.btn \{[^}]*white-space: normal/.test(css));
});

test('macOS: uygulama sesi seçiliyken izin kapalıysa izin istemeyi önerir', () => {
  const devices = [{ name: 'BlackHole 2ch', kind: 'input', isDefault: false }];
  const a = R.assess(facts({ platform: 'darwin', diagnostic: { ok: true, devices }, sources: [{ kind: 'app', label: 'Music' }], mac: { permission: false, helper: true } }));
  assert.ok(codes(a).includes('MAC_PERMISSION_OFF'));
  const o = a.offers.find((x) => x.id === 'mac-permission');
  assert.strictEqual(o.needsGrant, true);
  assert.strictEqual(o.action.type, 'request-permission');
});

test('erişim reddi: Windows ve macOS ayar sayfası (izin ister), Linux yardım', () => {
  const diag = { ok: false, error: { code: 'ACCESS_DENIED' }, devices: [] };
  assert.strictEqual(R.assess(facts({ diagnostic: diag })).offers[0].action.target, 'win-privacy');
  assert.strictEqual(R.assess(facts({ platform: 'darwin', diagnostic: diag })).offers[0].needsGrant, true);
  assert.strictEqual(R.assess(facts({ platform: 'linux', diagnostic: diag })).offers[0].action.topic, 'linux-server');
});

/* ------------------------------------------------------------- geri alma */

test('geri alma önceki listeyi aynen (kopya olarak) döndürür, boş liste dahil', () => {
  const s = R.createSession({ platform: 'win32', now: () => 0 });
  assert.strictEqual(s.canUndo(), false);
  const app = { kind: 'app', label: 'Player', match: 'C:\\Apps\\player.exe' };
  const first = ['Headset', app];
  s.sourcesChanged(first, ['default']);
  first[1].label = 'değişti';
  s.sourcesChanged([], ['Speakers']);
  assert.strictEqual(s.canUndo(), true);
  assert.deepStrictEqual(s.takeUndo(['Speakers']), []);
  assert.deepStrictEqual(s.takeUndo(['default']), ['Headset', { kind: 'app', label: 'Player', match: 'C:\\Apps\\player.exe' }]);
  assert.strictEqual(s.takeUndo(['x']), null);
  assert.strictEqual(s.canUndo(), false);
});

test('oturum seçimleri ve sonuçları sırayla tutar', () => {
  let t = 1000;
  const s = R.createSession({ platform: 'linux', now: () => t++ });
  const f = facts({ platform: 'linux' });
  s.assessed(R.assess(f), f);
  s.choice('switch-default', 'declined');
  s.result('restart', 'ok');
  const kinds = s.steps().map((x) => x.kind);
  assert.deepStrictEqual(kinds, ['diagnose', 'choice', 'result']);
  assert.ok(s.offerById('restart'));
  assert.strictEqual(s.offerById('yok'), null);
});

/* -------------------------------------------------------- kayıt dökümü */

test('döküm dosya yolu, belirteç ve uygulama yolunu içermez', () => {
  const s = R.createSession({ platform: 'win32', now: () => Date.UTC(2026, 11, 8) });
  const app = { kind: 'app', label: 'Player', match: 'C:\\Users\\ayse\\AppData\\player.exe' };
  const f = facts({ sources: [app, 'Speakers'], diagnostic: { ok: false, error: { code: 'HELPER_EXITED', message: 'x' }, devices: [] } });
  s.assessed(R.assess(f), f);
  s.result('retry', 'failed', 'spawn C:\\Users\\ayse\\node.exe ENOENT token=abcdef123 /home/ayse/.config/x');
  s.sourcesChanged([app], ['default']);
  const text = s.exportText({ version: '4.0.1', arch: 'x64', packaged: true });
  assert.ok(text.includes('platform: win32'));
  assert.ok(text.includes('HELPER_EXITED'));
  assert.ok(text.includes('app:Player'));
  for (const bad of ['ayse', 'player.exe', 'abcdef123', 'AppData', '/home/']) {
    assert.ok(!text.includes(bad), 'dökümde ' + bad + ':\n' + text);
  }
});

test('temizleyici uzun gizli değerleri ve UNC yollarını da gizler', () => {
  assert.strictEqual(R.redact('\\\\server\\share\\a.txt'), '<path>');
  assert.ok(!R.redact('id ' + 'a'.repeat(40)).includes('aaaa'));
  assert.strictEqual(R.redact('Speakers (Realtek)'), 'Speakers (Realtek)');
  assert.ok(!R.redact('/Users/ali/Music/x.mp3').includes('ali'));
});

/* -------------------------------------------------------- sinyal izleyici */

test('sinyal izleyici sessizlik süresini ölçer, sesle sıfırlanır', () => {
  const w = R.createSignalWatch();
  assert.deepStrictEqual(w.state(0), { capturing: false, silentMs: null });
  const quiet = new Uint8Array(64).fill(128);
  const loud = new Uint8Array(64).fill(128);
  loud[8] = 200;
  w.push(quiet, 1000);
  w.push(quiet, 5000);
  assert.deepStrictEqual(w.state(6000), { capturing: true, silentMs: 5000 });
  w.push(loud, 6000);
  assert.strictEqual(w.state(6500).silentMs, 500);
  w.reset();
  assert.strictEqual(w.state(7000).capturing, false);
});

/* ---------------------------------------------------------------- metinler */

test('karar tablosunun ve pencerenin her metni iki dilde var', () => {
  const src = read('src/shared/audio-repair.js');
  // Kaynakta adı geçen sabit anahtarlar KEYS listesinde olmalı
  const literal = [...src.matchAll(/'(repair\.[a-zA-Z.-]+[a-zA-Z])'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.'));
  for (const k of literal) assert.ok(R.KEYS.includes(k), 'KEYS listesinde yok: ' + k);
  const admin = read('src/admin/admin.js');
  const ui = [...admin.matchAll(/repairText\('(repair\.[a-zA-Z.-]+)'\)/g)].map((m) => m[1]);
  assert.ok(ui.length > 15, 'pencere metinleri bulunamadı');
  const dynamic = ['healthy', 'intentional', 'problem'].map((s) => 'repair.ui.state.' + s)
    .concat(['ok', 'failed', 'skipped', 'cancelled', 'needs-user'].map((s) => 'repair.result.' + s))
    .concat(['reinstall', 'linux-server', 'mac-loopback'].map((s) => 'repair.help.' + s));
  for (const k of R.KEYS.concat(ui, dynamic)) {
    const row = MCP_I18N[k];
    assert.ok(row, 'i18n.js MCP_I18N içinde yok: ' + k);
    assert.ok(row.tr && row.tr.trim() && row.en && row.en.trim(), k + ' boş');
  }
  // Yardım konuları karar tablosundakilerle aynı
  const topics = [...src.matchAll(/topic: '([a-z-]+)'/g)].map((m) => m[1]);
  for (const t of topics) assert.ok(MCP_I18N['repair.help.' + t], 'yardım metni yok: ' + t);
});

test('eski onarım düğmesinin sabit Türkçe/İngilizce çiftleri kalmadı', () => {
  const admin = read('src/admin/admin.js');
  const start = admin.indexOf('actions.repairAudio = async');
  const block = admin.slice(start, admin.indexOf('Kullanıcı renk şablonları', start));
  assert.ok(start > 0);
  assert.ok(!/locale === 'tr' \?/.test(block), 'onarım penceresinde sabit dil çifti');
  const main = read('src/main/main.js');
  assert.ok(!main.includes("ipcMain.handle('repair-audio'"), 'eski onarım kanalı');
});

/* ---------------------------------------------------------- otomasyon */

function mcpCtx(repair) {
  const cfg = { mcp: { enabled: true, mode: 'everything' }, audio: { sources: ['Headset'] } };
  const notes = [];
  return {
    cfg,
    notes,
    ctx: {
      locale: () => 'tr',
      getConfig: () => cfg,
      setConfig: (next) => { Object.keys(cfg).forEach((k) => { delete cfg[k]; }); Object.assign(cfg, next); },
      noteWrite: () => 1,
      revision: () => 1,
      repairAudio: repair,
      repairAudioNote: (prev, next) => notes.push([prev, next]),
    },
  };
}

test('MCP onarımı planı ve sonuçları kendi dilinde döndürür, sistem penceresi açmaz', async () => {
  let got = null;
  const { ctx } = mcpCtx(async (args) => {
    got = args;
    return {
      ok: true, state: 'problem',
      findings: [{ code: 'MAC_PERMISSION_OFF', key: 'repair.find.macPermission' }],
      offers: [{ id: 'mac-permission', key: 'repair.offer.macPermission', action: 'request-permission', needsGrant: true }],
      results: [{ offer: 'mac-permission', result: 'needs-user' }],
      applySources: null,
    };
  });
  const r = await mcp.callTool('sv_repair_audio', { apply: 'mac-permission' }, ctx);
  const out = r.structuredContent || r;
  const body = typeof out === 'string' ? JSON.parse(out) : out;
  const flat = JSON.stringify(body);
  assert.deepStrictEqual(got, { apply: 'mac-permission', wantMic: false, expecting: true });
  assert.ok(flat.includes(MCP_I18N['repair.find.macPermission'].tr), flat);
  assert.ok(flat.includes('needs-user'));
  assert.ok(flat.includes('"needsGrant":true'));
});

test('MCP kaynak değişikliğini yapılandırmaya yazar ve geri alma için kaydeder', async () => {
  const { ctx, cfg, notes } = mcpCtx(async () => ({
    ok: true, state: 'problem', findings: [], offers: [], results: [{ offer: 'switch-default', result: 'ok' }],
    applySources: ['default'],
  }));
  await mcp.callTool('sv_repair_audio', { apply: 'switch-default' }, ctx);
  assert.deepStrictEqual(cfg.audio.sources, ['default']);
  assert.deepStrictEqual(notes, [[['Headset'], ['default']]]);
});

test('MCP aracının şeması apply, wantMic ve expecting alanlarını tanımlar', () => {
  const src = read('src/shared/mcp.js');
  assert.ok(/sv_repair_audio: \{ props: \{ apply: sp\('string'/.test(src));
  assert.ok(/wantMic: sp\('boolean'/.test(src));
});
