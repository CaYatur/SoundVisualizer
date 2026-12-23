'use strict';
/* Gecikme testi oturumu (src/main/latency-session.js) ve panelin akışı
   (src/admin/latency-panel.js): test boyunca yakalama testin aygıtına alınır,
   kendi sesini hariç tutma kalkar; her çıkış yolunda (başarı, hata, iptal,
   zaman aşımı, pencere kapanması) ayar olduğu gibi geri gelir. Ayarın kendisi
   hiç değişmez: oturum yalnız bellekte bir kira. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const session = require('../src/main/latency-session.js');
const IA = require('../src/shared/internal-audio.js');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

function fakeTimers() {
  const list = [];
  return {
    setTimer: (fn, ms) => { const t = { fn, ms, off: false }; list.push(t); return t; },
    clearTimer: (t) => { if (t) t.off = true; },
    fire: () => { for (const t of list) if (!t.off) { t.off = true; t.fn(); } },
    list,
  };
}

test('oturum: kira açılır, kapanır, her değişim bir kez bildirilir', () => {
  const calls = [];
  const s = session.create({ onChange: (on) => calls.push(on), ...fakeTimers() });
  assert.strictEqual(s.active(), false);
  assert.strictEqual(s.sources(), null);
  assert.strictEqual(s.acquire(['Speakers']), true);
  assert.deepStrictEqual(s.sources(), ['Speakers']);
  assert.strictEqual(s.acquire(['Speakers']), true); // aynı kaynak: değişim yok
  assert.deepStrictEqual(calls, [true]);
  s.acquire(['USB Mic']); // hoparlörden mikrofona geçiş
  assert.deepStrictEqual(s.sources(), ['USB Mic']);
  assert.deepStrictEqual(calls, [true, true]);
  assert.strictEqual(s.release(), true);
  assert.strictEqual(s.release(), false); // ikinci bırakma zararsız
  assert.strictEqual(s.active(), false);
  assert.strictEqual(s.sources(), null);
  assert.deepStrictEqual(calls, [true, true, false]);
});

test('oturum: geçersiz kaynak kiralamaz, uzun ad kırpılmaz ama reddedilir', () => {
  const s = session.create({ ...fakeTimers() });
  assert.strictEqual(s.acquire([]), false);
  assert.strictEqual(s.acquire(null), false);
  assert.strictEqual(s.acquire([42, '', { kind: 'app' }]), false);
  assert.strictEqual(s.acquire(['x'.repeat(301)]), false);
  assert.strictEqual(s.active(), false);
  assert.deepStrictEqual((s.acquire(['a', 'b']), s.sources()), ['a']);
});

test('oturum: zaman aşımı kirayı kendiliğinden bitirir (panel yanıt vermese de)', () => {
  const t = fakeTimers();
  const calls = [];
  const s = session.create({ maxMs: 5000, onChange: (on) => calls.push(on), ...t });
  s.acquire(['Speakers']);
  assert.strictEqual(t.list[0].ms, 5000);
  t.fire();
  assert.strictEqual(s.active(), false);
  assert.deepStrictEqual(calls, [true, false]);
  // Yeniden kiralayınca önceki sayaç iptal edilir
  s.acquire(['a']); s.acquire(['b']);
  assert.strictEqual(t.list[1].off, true);
  s.release();
  assert.strictEqual(t.list[2].off, true);
});

test('oturum: geri çağrı hata verse de kira tutarlı kalır', () => {
  const s = session.create({ onChange: () => { throw new Error('yakalama kurulamadı'); }, ...fakeTimers() });
  assert.doesNotThrow(() => s.acquire(['a']));
  assert.strictEqual(s.active(), true);
  assert.doesNotThrow(() => s.release());
  assert.strictEqual(s.active(), false);
});

test('hariç tutma planı: oturum sürerken kalkar, bitince ayardaki haline döner', () => {
  const o = { platform: 'win32', enabled: true, hasTimelineAudio: true, available: true, helper: true, selfPid: 42, selfMatch: 'SoundVisualizer.exe' };
  const on = IA.planSelfExclusion(['default'], o);
  assert.strictEqual(on.applied, true);
  const bypass = IA.planSelfExclusion(['default'], Object.assign({}, o, { bypass: true }));
  assert.strictEqual(bypass.applied, false);
  assert.deepStrictEqual(bypass.sources, ['default']); // tüm sistem sesi, gerçek WASAPI loopback
  // Kira bitince aynı girdiyle yeniden hariç tutma
  assert.strictEqual(IA.planSelfExclusion(['default'], Object.assign({}, o, { bypass: false })).applied, true);
  // Ayar fonksiyonu hiç değişmedi
  assert.strictEqual(IA.selfExclusionEnabled({ audio: { excludeSelf: true } }), true);
});

test('ana süreç: kaynak kirası, bırakma yolları, hariç tutma ve ayar', () => {
  const main = read('src/main/main.js');
  assert.match(main, /const testSources = latencySession\.sources\(\);\r?\n  if \(testSources\) return testSources;/);
  assert.match(main, /bypass: latencySession\.active\(\)/);
  assert.match(main, /ipcMain\.handle\('latency:session', async \(e, on, sources\)/);
  assert.match(main, /if \(!fromAdmin\(e\)\) return \{ ok: false, restarted: false, ready: false \};/);
  // Pencere kapanınca, panel yeniden yüklenince / gezinince, kırılma kurtarmasında bırakılır
  assert.match(main, /adminWin\.on\('closed', \(\) => \{[\s\S]{0,200}latencySession\.release\(\)/);
  assert.match(main, /onReload: \(\) => \{ previewSubscribed = false; latencySession\.release\(\); \}/);
  assert.match(main, /dropAppMeters\(\); latencySession\.release\(\);/);
  // Oturum ayarı yazmaz: kodda audio.excludeSelf / audio.sources'a yazan satır yok
  const block = main.slice(main.indexOf("ipcMain.handle('latency:session'"), main.indexOf("ipcMain.handle('clipboard:write'"));
  assert.doesNotMatch(block, /currentConfig\.audio|patchConfig|updateConfig|saveSettings/);
  assert.match(read('src/main/preload-admin.js'), /latencySession: \(on, sources\) => ipcRenderer\.invoke\('latency:session'/);
});

// ---------------------------------------------------------------- panel akışı

function harness(opts) {
  const o = opts || {};
  const sessionLog = [];
  const listeners = [];
  const state = { sinks: [], startedAt: [] };
  let feeder = null;
  const win = {
    SV_CAPS: undefined,
    SVI18n: undefined,
    addEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    api: {
      onNativeAudio: (cb) => listeners.push(cb),
      onAudioSourceStatus() {},
      subscribePreview() {},
      latencyStreamInfo: async () => [{ device: 'USB Mic', bufferFrames: 512, latencyFrames: 480, sampleRate: 48000 }],
      latencySession: async (on, sources) => {
        sessionLog.push([on, Array.from(sources || [])]);
        if (feeder) { clearInterval(feeder); feeder = null; }
        if (on) {
          if (o.failStart) return { ok: true, restarted: true, ready: false };
          const name = sources[0];
          const silent = o.silentMic && name === 'USB Mic';
          let fed = Date.now();
          feeder = setInterval(() => {
            /* Yoğun makinede zamanlayıcı gecikir; gerçek sürücü o arada biriken kareleri de verir.
               Yoksa sessizlik kararı için gereken 10 kare gelmiyordu. */
            const due = silent ? Math.max(1, Math.min(50, Math.floor((Date.now() - fed) / 4))) : 1;
            fed = Date.now();
            const freq = new Uint8Array(1024);
            const time = new Uint8Array(2048).fill(128);
            if (!silent) { freq.fill(5); time[0] = 130; if (state.click && Date.now() >= state.click) freq.fill(200); }
            for (let k = 0; k < due; k++) for (const cb of listeners) cb({ freq, time, sampleRate: 48000, mainAt: Date.now() - 2 });
          }, 4);
          if (feeder.unref) feeder.unref();
        }
        return { ok: true, restarted: !!on, ready: true };
      },
    },
  };
  class FakeAC {
    constructor(opt) {
      this.opt = opt || {};
      this.sampleRate = 48000; this.state = 'running'; this.baseLatency = 0.01; this.outputLatency = 0.02;
      this.sinkId = this.opt.sinkId || '';
      this.destination = {};
      state.sinks.push(this.opt.sinkId || '');
    }
    get currentTime() { return Date.now() / 1000; }
    createBuffer(c, n) { return { copyToChannel() {}, length: n }; }
    createBufferSource() { return { connect() {}, start: (when) => { const at = Date.now() + (when - Date.now() / 1000) * 1000 + 30; state.click = at; state.startedAt.push(when); setTimeout(() => { state.click = 0; }, 140); } }; }
    getOutputTimestamp() { return { contextTime: 0, performanceTime: 0 }; }
    async setSinkId(id) { this.sinkId = id; }
    async resume() {}
    async close() { state.closed = (state.closed || 0) + 1; }
  }
  win.AudioContext = FakeAC;
  win.requestAnimationFrame = (fn) => setTimeout(() => fn(performance.now()), 4);
  win.SVPanel = { cfg: () => ({ audio: { smoothing: 0.5 } }), el: () => ({}), toast() {} };
  win.SVAdmin = { syncPreviewSubscription() { state.resynced = (state.resynced || 0) + 1; } };
  win.navigator = {
    platform: 'Win32',
    mediaDevices: {
      enumerateDevices: async () => [
        { kind: 'audiooutput', deviceId: 'default', label: 'Default - Speakers (Realtek)' },
        { kind: 'audiooutput', deviceId: 'idA', label: 'Speakers (Realtek)' },
        { kind: 'audiooutput', deviceId: 'idB', label: 'LG Monitor (NVIDIA)' },
      ],
    },
  };
  win.window = win;
  const ctx = vm.createContext(Object.assign(win, { performance, setTimeout, clearTimeout, setInterval, clearInterval, Date, console, Float32Array, Uint8Array }));
  vm.runInContext(read('src/shared/latency-probe.js'), ctx);
  vm.runInContext(read('src/admin/latency-panel.js'), ctx);
  const P = win.SVLatencyPanel;
  Object.assign(P._t, { GAP_MS: 5, BASE_MS: 30, TIMEOUT_MS: 150, PREROLL_MS: 350, FIRST_FRAME_WAIT: 600, SOFT_MS: 350, TRIES: 3, CAL_TRIES: 2 });
  const statuses = [];
  const view = { status: (t, k) => statuses.push([t, k]), busy() {}, result: (r) => { view.last = r; } };
  const dev = {
    outputs: [
      { name: 'Speakers (Realtek)', kind: 'output', isDefault: true, loopback: true },
      { name: 'LG Monitor (NVIDIA)', kind: 'output', isDefault: false, loopback: true },
    ],
    inputs: [{ name: 'USB Mic', kind: 'input', isDefault: true }],
  };
  return { P, view, dev, statuses, sessionLog, state };
}

const lastOff = (h) => h.sessionLog[h.sessionLog.length - 1];

test('panel: başarı — seçilen hoparlöre çalar, aynı hoparlörü yakalar, sonunda geri verir', async () => {
  const h = harness();
  await h.P._run(h.view, { mode: 'loopback', output: 'LG Monitor (NVIDIA)', mic: '' }, h.dev);
  // Windows varsayılanı (Speakers) değil, seçilen LG ucu: tık idB'ye, yakalama LG adıyla
  assert.deepStrictEqual(h.state.sinks, ['idB']);
  assert.deepStrictEqual(h.sessionLog[0], [true, ['LG Monitor (NVIDIA)']]);
  assert.ok(!h.sessionLog.some(([on, src]) => on && src.includes('default')));
  assert.deepStrictEqual(lastOff(h), [false, []]);
  assert.ok(h.view.last && h.view.last.click.n >= 1, 'tık algılanmalı');
  assert.ok(h.state.resynced >= 1, 'önizleme aboneliği panele döner');
  assert.strictEqual(h.state.closed, 1);
});

test('panel: varsayılan hoparlör seçiliyse varsayılan uca çalar', async () => {
  const h = harness();
  await h.P._run(h.view, { mode: 'loopback', output: 'Speakers (Realtek)', mic: '' }, h.dev);
  assert.deepStrictEqual(h.state.sinks, ['']);
  assert.deepStrictEqual(h.sessionLog[0], [true, ['Speakers (Realtek)']]);
});

test('panel: hoparlör tarayıcı listesinde yoksa test başlamaz ve oturum açılmaz', async () => {
  const h = harness();
  h.dev.outputs.push({ name: 'Eksik Aygıt', kind: 'output', isDefault: false, loopback: true });
  await h.P._run(h.view, { mode: 'loopback', output: 'Eksik Aygıt', mic: '' }, h.dev);
  assert.deepStrictEqual(h.state.sinks, []); // hiç bağlam açılmadı: varsayılana düşülmedi
  assert.ok(h.statuses.some(([t, k]) => k === 'err' && /bulunamadı/.test(t)));
  assert.deepStrictEqual(lastOff(h), [false, []]); // her durumda geri verilir
});

test('panel: hata — yakalama başlamazsa oturum yine geri verilir', async () => {
  const h = harness({ failStart: true });
  await h.P._run(h.view, { mode: 'loopback', output: 'Speakers (Realtek)', mic: '' }, h.dev);
  assert.ok(h.statuses.some(([t, k]) => k === 'err' && /yarıda kaldı/.test(t)));
  assert.deepStrictEqual(lastOff(h), [false, []]);
  assert.strictEqual(h.state.closed, 1);
});

test('panel: iptal — oturum geri verilir, bağlam kapanır', async () => {
  const h = harness();
  h.P._t.GAP_MS = 60;
  const run = h.P._run(h.view, { mode: 'loopback', output: 'Speakers (Realtek)', mic: '' }, h.dev);
  setTimeout(() => h.P._cancel(), 120);
  await run;
  assert.deepStrictEqual(lastOff(h), [false, []]);
  assert.strictEqual(h.state.closed, 1);
  assert.ok(h.statuses.some(([t]) => /iptal/.test(t)));
});

test('panel: zaman aşımı — tık duyulmazsa mesaj verir, oturum geri verilir', async () => {
  const h = harness();
  h.P._t.TIMEOUT_MS = 40;
  // Tık duyulmuyor: kare akışı enerjiyi hiç yükseltmesin
  const orig = h.state;
  Object.defineProperty(orig, 'click', { get: () => 0, set() {} });
  await h.P._run(h.view, { mode: 'loopback', output: 'Speakers (Realtek)', mic: '' }, h.dev);
  assert.strictEqual(h.view.last.click.n, 0);
  assert.ok(h.statuses.some(([t, k]) => k === 'warn' && /algılanamadı/.test(t)));
  assert.deepStrictEqual(lastOff(h), [false, []]);
});

test('panel: mikrofon kipi — önce hoparlör loopback, sonra mikrofon, giriş tarafı tahmini', async () => {
  const h = harness();
  await h.P._run(h.view, { mode: 'mic', output: 'LG Monitor (NVIDIA)', mic: 'USB Mic' }, h.dev);
  const ons = h.sessionLog.filter(([on]) => on).map(([, s]) => s[0]);
  assert.deepStrictEqual(ons, ['LG Monitor (NVIDIA)', 'USB Mic']);
  assert.deepStrictEqual(h.state.sinks, ['idB']); // tık yine seçilen hoparlörden
  assert.ok(h.view.last.mic);
  assert.ok(h.view.last.loop && h.view.last.loop.n >= 1);
  assert.deepStrictEqual(lastOff(h), [false, []]);
});

test('panel: sessiz mikrofon net mesaj verir, zaman aşımı beklenmez', async () => {
  const h = harness({ silentMic: true });
  await h.P._run(h.view, { mode: 'mic', output: 'Speakers (Realtek)', mic: 'USB Mic' }, h.dev);
  assert.ok(h.statuses.some(([t, k]) => k === 'err' && /sessiz görünüyor/.test(t)));
  assert.strictEqual(h.view.last, undefined);
  assert.deepStrictEqual(lastOff(h), [false, []]);
});

test('panel: yalnız yazılım kipi ses çalmaz, tahmin üretir, oturumu geri verir', async () => {
  const h = harness();
  await h.P._run(h.view, { mode: 'soft', output: '', mic: 'USB Mic' }, h.dev);
  assert.deepStrictEqual(h.state.sinks, []); // hiç ses bağlamı yok
  assert.deepStrictEqual(h.state.startedAt, []);
  const r = h.view.last;
  assert.ok(r.software && r.software.timestamps === false);
  assert.strictEqual(r.software.bufferFrames, 512);
  assert.strictEqual(r.software.latencyFrames, 480);
  assert.ok(r.software.items.some((x) => x.key === 'delivery'));
  assert.deepStrictEqual(lastOff(h), [false, []]);
});

test('panel: aygıt seçilmeden başlamaz', async () => {
  const h = harness();
  await h.P._run(h.view, { mode: 'loopback', output: '', mic: '' }, h.dev);
  await h.P._run(h.view, { mode: 'mic', output: 'Speakers (Realtek)', mic: '' }, h.dev);
  assert.ok(h.statuses.some(([t]) => /bir hoparlör seçin/.test(t)));
  assert.ok(h.statuses.some(([t]) => /bir mikrofon seçin/.test(t)));
  assert.ok(!h.sessionLog.some(([on]) => on));
});

test('kart: Başlat düğmesi seçime bağlı, aygıtlar yalnız test içindir', () => {
  const panel = read('src/admin/latency-panel.js');
  assert.match(panel, /const need = sel\.mode === 'loopback' \? !!sel\.output : sel\.mode === 'mic' \? !!sel\.output && !!sel\.mic : !!sel\.mic;/);
  assert.match(panel, /startBtn\.disabled = running \|\| !need;/);
  // Ayara yazılmaz: yalnız testin kendi yerel kaydı
  assert.doesNotMatch(panel, /patchConfig|updateConfig|setPath/);
  assert.match(panel, /sv-latency-test/);
  // Mikrofon kipinde kulaklık uyarısı ve kablo ipucu
  assert.match(panel, /kulaklıkla çalışmaz/);
  assert.match(panel, /line-out/);
});
