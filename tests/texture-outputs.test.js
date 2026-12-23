'use strict';
/* Spout/Syphon: ekran başına kaynaklar (#511) ve yayın ölçüsü (#513). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const Module = require('module');
const EventEmitter = require('events');
const TO = require('../src/shared/texture-outputs.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('kaynak listesi: ek kaynak yoksa yalnız ana kaynak; varsayılan ayar bugünkü gibi', () => {
  global.window = global.window || {};
  require('../src/shared/defaults.js');
  const t = (window.SV || window.SVDefaults).defaultConfig().textureShare;
  assert.deepStrictEqual(t.outputs, {});
  assert.deepStrictEqual(TO.list(t), [{ id: null, name: 'CaYaDev SoundVisualizer', width: 1920, height: 1080, fps: 60 }]);
  assert.strictEqual(TO.list(null).length, 1);
  assert.strictEqual(TO.list({ outputs: { x: { name: 'a' }, 5: null, 6: 'y' } }).length, 1, 'geçersiz girişler atlanır');
});

test('iki kaynak aynı adı taşıyamaz; boyut verilmemişse ana kaynağınki', () => {
  const l = TO.list({ name: 'Sahne', width: 1280, height: 720, outputs: { 11: { name: 'sahne' }, 22: { name: 'Sahne', width: 3840, height: 2160 }, 33: { name: 'Yan\n Ekran ' } } });
  assert.deepStrictEqual(l.map((x) => x.name), ['Sahne', 'sahne 2', 'Sahne 3', 'Yan Ekran']);
  assert.deepStrictEqual([l[1].width, l[1].height, l[2].width, l[2].height], [1280, 720, 3840, 2160]);
  const long = 'x'.repeat(200);
  const two = TO.list({ name: long, outputs: { 1: { name: long } } }).map((x) => x.name);
  assert.ok(two[0] !== two[1] && two.every((n) => n.length <= 120));
});

test('ölçü: gerçek hız, son karenin yaşı ve durum', () => {
  const m = TO.createMeter();
  assert.deepStrictEqual(m.read(5), { fps: 0, ageMs: null, sendMs: null });
  for (let i = 0; i < 300; i++) m.add(i * 1000 / 60, 0.5);
  const at = 299 * 1000 / 60;
  const r = m.read(at + 5);
  assert.ok(Math.abs(r.fps - 60) < 1.5, String(r.fps));
  assert.deepStrictEqual([r.ageMs, r.sendMs], [5, 0.5]);
  assert.strictEqual(m.read(at + 3000).fps, 0, 'duran yayın eski hızı göstermez');
  const st = (o) => Object.assign({ running: true, targetFps: 60, fps: 60, ageMs: 10 }, o);
  assert.strictEqual(TO.health(st()), 'ok');
  assert.strictEqual(TO.health(st({ fps: 12 })), 'slow', '60 istenip 12 gelen yayın sağlam görünmez');
  assert.strictEqual(TO.health(st({ ageMs: 1500 })), 'still');
  assert.strictEqual(TO.health(st({ ageMs: null })), 'starting');
  assert.strictEqual(TO.health(st({ running: false })), 'off');
});

// ------------------------------------------------------------------ gönderici
function load(opts) {
  const o = opts || {};
  const wins = [];
  const senders = [];
  const registry = new Map(); // ad → son kare
  const taken = new Set(o.taken || []); // başka uygulamanın ya da çöken eski sürecin kaydı
  let mark = null; // sayfadaki işaretin rengi
  class FakeWin extends EventEmitter {
    constructor(w) {
      super();
      this.opts = w;
      this.size = [w.width, w.height];
      this.dead = false;
      this.webContents = Object.assign(new EventEmitter(), {
        setBackgroundThrottling() {}, setFrameRate() {}, startPainting() {}, stopPainting() {}, invalidate() {}, isPainting: () => true,
        executeJavaScript: async (code) => {
          if (/createElement/.test(code)) mark = 0;
          else if (/\.remove\(\)/.test(code)) mark = null;
          else {
            // Renk çizimle birlikte görünür: önceki turdan kalan çizim yeni rengi erken göstermesin
            const next = /#fff/.test(code) ? 255 : 0;
            setTimeout(() => { mark = next; if (!o.frozen) this.paint(); }, 12);
          }
          return Date.now();
        },
      });
      wins.push(this);
    }
    paint() {
      this.webContents.emit('paint', { texture: { release() {}, textureInfo: { pixelFormat: 'bgra', codedSize: { width: this.size[0], height: this.size[1] }, handle: 4660 } } });
    }
    getSize() { return this.size.slice(); }
    setSize(w, h) { this.size = [w, h]; }
    isDestroyed() { return this.dead; }
    destroy() { this.dead = true; this.emit('closed'); }
    loadFile() { return Promise.resolve(); }
  }
  class TextureSender {
    constructor(name, w, h) { this.name = taken.has(name) ? name + '_1' : name; this.w = w; this.h = h; this.live = true; senders.push(this); }
    send() { if (!o.broken) registry.set(this.name, { v: mark || 0, w: this.w, h: this.h, fresh: true }); }
    stop() { this.live = false; }
  }
  class TextureReceiver {
    constructor(name) { this.name = name; }
    hasNewFrame() { const f = registry.get(this.name); return !!(f && f.fresh); }
    receiveFrame() { const f = registry.get(this.name); f.fresh = false; return { data: Buffer.alloc(f.w * f.h * 4, f.v), width: f.w, height: f.h }; }
    stop() {}
  }
  const bridge = { getPlatform: () => 'spout', TextureSender, TextureReceiver, listSenders: () => {
    for (const n of taken) if (n !== o.other) taken.delete(n); // ölü kayıtlar düşer
    return [...taken].map((name) => ({ name })).concat(senders.filter((s) => s.live).map((s) => ({ name: s.name })));
  } };
  const orig = Module._load;
  Module._load = function (req, ...rest) {
    if (req === 'electron') return { BrowserWindow: FakeWin, screen: { getPrimaryDisplay: () => ({ id: 1 }) } };
    if (req === '@napolab/texture-bridge') return bridge;
    return orig.call(this, req, ...rest);
  };
  const desc = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: 'win32' });
  const file = require.resolve('../src/main/texture-share.js');
  delete require.cache[file];
  const TS = require(file);
  return { TS, wins, senders, restore() { Module._load = orig; Object.defineProperty(process, 'platform', desc); delete require.cache[file]; } };
}

const SHARE = { name: 'Ana', width: 320, height: 180, fps: 60, outputs: { 7: { name: 'Sol' }, 9: { name: 'Sağ', width: 640, height: 360 } } };

test('ekran başına kaynak: her biri kendi penceresi, adı ve ekranıyla; değişmeyene dokunulmaz', async () => {
  const x = load();
  try {
    const l = TO.list(SHARE);
    await x.TS.start(l[0]);
    await x.TS.syncOutputs(l.slice(1));
    assert.strictEqual(x.TS.windows().length, 3);
    assert.deepStrictEqual(x.wins.map((w) => w.opts.webPreferences.additionalArguments[0]), ['--sv-display-id=1', '--sv-display-id=7', '--sv-display-id=9']);
    x.wins.forEach((w) => w.paint());
    assert.deepStrictEqual(x.TS.listSenders().map((s) => s.name), ['Ana', 'Sol', 'Sağ']);
    const st = x.TS.status();
    assert.deepStrictEqual(st.outputs.map((s) => [s.id, s.name, s.frames, s.width]), [['7', 'Sol', 1, 320], ['9', 'Sağ', 1, 640]]);
    assert.strictEqual(x.TS.window(), x.wins[0], 'ana pencere (sanal kamera) değişmez');

    await x.TS.syncOutputs(l.slice(1));
    assert.strictEqual(x.wins.length, 3);
    await x.TS.syncOutputs(l.slice(2));
    assert.deepStrictEqual(x.wins.map((w) => w.dead), [false, true, false], 'yalnız kaldırılan kapanır');
    await x.TS.stop();
    assert.ok(x.wins.every((w) => w.dead), 'durdurunca hepsi kapanır');
    assert.strictEqual(x.TS.listSenders().length, 0);
    assert.deepStrictEqual(x.TS.windows(), []);
  } finally { x.restore(); }
});

test('asılı kalan ya da başkasının adı: ilki onarılır, ikincisi söylenir', async () => {
  const run = async (o) => {
    const x = load(o);
    try {
      await x.TS.start({ name: 'Ana', width: 64, height: 64, fps: 60 });
      for (let i = 0; i < 4; i++) x.wins[0].paint();
      return [x.TS.status().name, x.TS.status().published, x.senders.length];
    } finally { x.restore(); }
  };
  assert.deepStrictEqual(await run({ taken: ['Ana'] }), ['Ana', 'Ana', 1], 'çöken sürecin kaydı');
  assert.deepStrictEqual(await run({ taken: ['Ana'], other: 'Ana' }), ['Ana', 'Ana_1', 1], 'adı kullanan başka uygulama');
  assert.strictEqual(TO.publishedName('Ana', ['Ana_1'], ['Ana_1', 'Ana_2', 'Anahtar']), 'Ana_2');
  assert.strictEqual(TO.publishedName('Ana', [], ['Anahtar_1']), '');
});

test('gecikme ölçümü: alıcının okuduğu kareden; bozuk ve donmuş yayın ayrı söylenir', async () => {
  const run = async (o) => {
    const x = load(o);
    try {
      assert.strictEqual((await x.TS.testDelivery()).error, 'NOT_RUNNING');
      await x.TS.start({ name: 'Ana', width: 64, height: 64, fps: 60 });
      x.wins[0].paint();
      const both = await Promise.all([x.TS.testDelivery(), x.TS.testDelivery()]);
      assert.strictEqual(both[1].error, 'BUSY');
      await x.TS.stop();
      return both[0];
    } finally { x.restore(); }
  };
  const ok = await run();
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.samples, 10);
  assert.ok(ok.medianMs >= 8 && ok.medianMs < 400, String(ok.medianMs));
  assert.strictEqual((await run({ broken: true })).error, 'NO_FRAMES');
  const x = load();
  try { assert.strictEqual((await x.TS.testDelivery('99')).ok, false); } finally { x.restore(); }
  await wait(0);
});

test('ana süreç: yapılandırma, ses ve MilkDrop iletileri bütün kaynaklara; ölçer tek pencereden', () => {
  const M = read('src/main/main.js');
  const body = (n) => new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}').exec(M)[0];
  for (const fn of ['sendToVisualizers', 'relayMdFollow', 'sendSpriteCommand']) assert.match(body(fn), /for \(const ts of textureShare\.windows\(\)\)|for \(const ts of shares\)/, fn);
  assert.match(body('meterWindow'), /return wins\.find\(followsProgram\) \|\| textureShare\.window\(\) \|\| wins\[0\] \|\| null;/);
  assert.match(M, /return textureOutputs\.list\(t\)\.map\(\(x\) => x\.name\)/, 'kendi kaynakları giriş katmanında dış kaynak sayılmaz');
  assert.match(body('syncTextureShare'), /st\.running && textureShareKey === key \? textureShare\.syncOutputs\(wanted\.slice\(1\), hooks\) : null/);
});

test('yayın sürerken değişen ad hemen yeni göndericiyle yayınlanır, eskisi kalkar', async () => {
  const x = load();
  try {
    await x.TS.start({ name: 'Ana', width: 64, height: 64, fps: 60 });
    x.wins[0].paint();
    await x.TS.start({ name: 'Yeni', width: 64, height: 64, fps: 60 });
    x.wins[0].paint();
    x.wins[0].paint();
    assert.deepStrictEqual(x.TS.listSenders().map((s) => s.name), ['Yeni']);
    assert.strictEqual(x.TS.status().published, 'Yeni');
    assert.strictEqual(x.senders.length, 2, 'aynı adla yeniden kurulmaz');
  } finally { x.restore(); }
});
