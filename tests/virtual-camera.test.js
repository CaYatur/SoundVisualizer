/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sanal kamera (yalnız Windows): başka sistemde ve web sürümünde hiçbir şey
   açılmaz ve kart çizilmez; Windows'ta gizli pencere Spout ile ortaktır. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const EventEmitter = require('events');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const VC_PATH = path.join(ROOT, 'src', 'main', 'virtual-camera.js');
const TS_PATH = path.join(ROOT, 'src', 'main', 'texture-share.js');
const tick = () => new Promise((r) => setImmediate(r));

function withPlatform(p, fn) {
  const d = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { value: p });
  const back = () => Object.defineProperty(process, 'platform', d);
  return Promise.resolve().then(fn).finally(back);
}

/* Gerçek ikili yerine kaydı ve çağrıları tutan sahte eklenti. */
function loadModule(native) {
  const res = fs.mkdtempSync(path.join(os.tmpdir(), 'svcam-'));
  const dir = path.join(res, 'runtime', 'virtual-camera');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['virtual_camera.node', 'svcam64.dll', 'svcam32.dll']) fs.writeFileSync(path.join(dir, f), 'v1 ' + f);
  const orig = Module._load;
  const oldRes = process.resourcesPath;
  process.resourcesPath = res;
  Module._load = function (req, ...rest) { return /virtual_camera\.node$/.test(req) ? native : orig.call(this, req, ...rest); };
  delete require.cache[VC_PATH];
  const VC = require(VC_PATH);
  return {
    VC, res, dir, user: path.join(res, 'user'),
    async done() {
      await VC.stop();
      Module._load = orig;
      process.resourcesPath = oldRes;
      delete require.cache[VC_PATH];
      fs.rmSync(res, { recursive: true, force: true });
    },
  };
}
function fakeNative() {
  const n = {
    calls: [], reg: ['', ''], using: false, openError: '', pushes: [],
    open(w, h, f) { n.calls.push(['open', w, h, f]); return n.openError; },
    close() { n.calls.push(['close']); return true; },
    register(a, b) { n.calls.push(['register']); n.reg = [a, b]; return ''; },
    unregister() { n.calls.push(['unregister']); n.reg = ['', '']; return ''; },
    registered: () => n.reg.slice(),
    beat: () => n.using,
    push: (h) => new Promise((r) => n.pushes.push({ h, done: r })),
  };
  return n;
}
const names = (n) => n.calls.map((c) => c[0]);

for (const p of ['linux', 'darwin']) {
  test('sanal kamera: ' + p + ' üzerinde ayar açık gelse de hiçbir şey açılmaz', () => withPlatform(p, async () => {
    const n = fakeNative();
    const x = loadModule(n);
    try {
      assert.deepStrictEqual(x.VC.available(), { ok: false, reason: 'UNSUPPORTED_PLATFORM' });
      const st = await x.VC.start({ width: 1280, height: 720, fps: 30 }, { userData: x.user });
      assert.strictEqual(st.running, false);
      assert.strictEqual(st.supported, false);
      assert.strictEqual(x.VC.wants(), false);
      await x.VC.stop({ unregister: true });
      assert.deepStrictEqual(n.calls, []);
      assert.strictEqual(fs.existsSync(x.user), false, 'dosya da yazılmaz');
    } finally { await x.done(); }
  }));
}

test('sanal kamera: kare sürerken gelen kapatma, bekleyen açmayı da iptal eder', () => withPlatform('win32', async () => {
  const n = fakeNative();
  n.using = true;
  const x = loadModule(n);
  try {
    await x.VC.start({}, { userData: x.user });
    const sending = x.VC.push(Buffer.alloc(8));
    await tick();
    const closing = x.VC.stop();
    const opening = x.VC.start({}, { userData: x.user });
    const again = x.VC.stop();
    n.pushes.forEach((p) => p.done(''));
    await Promise.all([sending, closing, opening, again]);
    assert.strictEqual(x.VC.status().running, false);
    assert.strictEqual(names(n).filter((c) => c === 'open').length, 1, 'iptal edilen açma çalışmadı');
    assert.strictEqual(names(n).pop(), 'close');
  } finally { await x.done(); }
}));

test('sanal kamera: ayarlar sınırdan geçer', () => {
  const VC = require(VC_PATH);
  const def = { width: 1280, height: 720, fps: 30, flipX: false, flipY: false };
  for (const bad of [null, 'x', {}, { width: 5000, height: 5000, fps: 0 }, { width: 1279, height: 720, fps: NaN }]) assert.deepStrictEqual(VC.normalize(bad), def);
  assert.deepStrictEqual(VC.normalize({ width: '1080', height: '1920', fps: 500, flipX: 'evet', flipY: true }), { width: 1080, height: 1920, fps: 60, flipX: false, flipY: true });
  assert.strictEqual(VC.normalize({ fps: 1 }).fps, 10);
  assert.match(read('src/shared/defaults.js'), /virtualCamera: \{ enabled: false, width: 1280, height: 720, fps: 30, flipX: false, flipY: false \}/);
});

test('sanal kamera: aynalama yeniden kayıt olmadan uygulanır, iki çevirme yolu da onu kullanır', () => withPlatform('win32', async () => {
  const n = fakeNative();
  n.open = (...a) => { n.calls.push(['open'].concat(a)); return ''; };
  const x = loadModule(n);
  try {
    await x.VC.start({}, { userData: x.user });
    await x.VC.start({ flipX: true, flipY: true }, { userData: x.user });
    assert.deepStrictEqual(n.calls.map((c) => c.slice(0, 1).concat(c.slice(4))), [['register'], ['open', false, false], ['open', true, true]]);
  } finally { await x.done(); }
  const cpp = read('native/virtual-camera/addon.cpp');
  assert.match(cpp, /writeFrame\(o, \(const uint8_t\*\)m\.pData, m\.RowPitch\)/, 'GPU yolu');
  assert.match(cpp, /if \(flip\) writeFrame\(d, full, g_w\)/, 'işlemci yolu');
}));

test('sanal kamera: bir kez kaydolur, kapatınca kayıt silinir, uygulama kapanınca durur', () => withPlatform('win32', async () => {
  const n = fakeNative();
  const x = loadModule(n);
  try {
    const st = await x.VC.start({}, { userData: x.user });
    assert.strictEqual(st.running, true);
    assert.deepStrictEqual(names(n), ['register', 'open']);
    // DLL kurulum klasöründen değil kullanıcı verisinden kaydedilir
    assert.ok(n.reg.every((f) => f.startsWith(path.join(x.user, 'virtual-camera')) && fs.existsSync(f)), n.reg.join());
    await x.VC.start({ width: 1920, height: 1080, fps: 60 }, { userData: x.user });
    assert.deepStrictEqual(n.calls[2], ['open', 1920, 1080, 60], 'ayar değişince yeniden kayıt yok');
    await x.VC.stop();
    assert.deepStrictEqual(names(n).slice(3), ['close'], 'kapanışta kayıt durur');
    await x.VC.start({}, { userData: x.user });
    assert.deepStrictEqual(names(n).slice(4), ['open'], 'kayıt yerindeyse yeniden yazılmaz');
    await x.VC.stop({ unregister: true });
    assert.deepStrictEqual(names(n).slice(5), ['close', 'unregister']);
    assert.deepStrictEqual(n.reg, ['', '']);
  } finally { await x.done(); }
}));

test('sanal kamera: yeni sürüm yeni klasöre kurulur, eskisi temizlenir, yabancı klasöre dokunulmaz', () => withPlatform('win32', async () => {
  const x = loadModule(fakeNative());
  try {
    const [a] = x.VC.installFiles(x.user);
    assert.deepStrictEqual(x.VC.installFiles(x.user)[0], a);
    const other = path.join(x.user, 'virtual-camera', 'notlar');
    fs.mkdirSync(other);
    fs.writeFileSync(path.join(x.dir, 'svcam64.dll'), 'v2');
    const [b] = x.VC.installFiles(x.user);
    assert.notStrictEqual(path.dirname(a), path.dirname(b));
    assert.strictEqual(fs.readFileSync(b, 'utf8'), 'v2');
    assert.strictEqual(fs.existsSync(a), false);
    assert.strictEqual(fs.existsSync(other), true);
  } finally { await x.done(); }
}));

test('sanal kamera: hata durumda görünür, atılmaz', () => withPlatform('win32', async () => {
  const n = fakeNative();
  n.openError = 'BUSY';
  const x = loadModule(n);
  try {
    const st = await x.VC.start({}, { userData: x.user });
    assert.strictEqual(st.running, false);
    assert.strictEqual(st.error, 'BUSY');
    n.openError = '';
    assert.strictEqual((await x.VC.start({}, { userData: x.user })).error, null);
  } finally { await x.done(); }
}));

test('sanal kamera: kullanan yokken kare çevrilmez; aynı anda tek kare', () => withPlatform('win32', async () => {
  const n = fakeNative();
  const x = loadModule(n);
  try {
    await x.VC.start({ fps: 30 }, { userData: x.user });
    assert.strictEqual(x.VC.wants(1000), false, 'kullanan yok');
    await x.VC.stop();
    n.using = true;
    const st = await x.VC.start({ fps: 30 }, { userData: x.user });
    assert.strictEqual(st.inUse, true);
    assert.strictEqual(x.VC.wants(1000), true);
    assert.strictEqual(x.VC.wants(1010), false, 'kare hızına göre erken');
    assert.strictEqual(x.VC.wants(1034), true);
    // Titrek 30 fps kaynakta hiçbir kare kaçmaz; 60 fps kaynakta yarısı alınır
    const count = (from, gap, jit) => { let k = 0; for (let i = 1; i <= 300; i++) if (x.VC.wants(from + i * gap + jit[i % jit.length])) k++; return k; };
    assert.ok(count(1e6, 1000 / 30, [0, 6, -6, 3, -5]) >= 298);
    const half = count(2e6, 1000 / 60, [0, 3, -3, 2]);
    assert.ok(half >= 148 && half <= 152, 'half ' + half);
    const p = x.VC.push(7);
    assert.strictEqual(x.VC.wants(2000), false, 'önceki kare sürüyor');
    let closed = false;
    const s = x.VC.stop().then(() => { closed = true; });
    await tick();
    assert.strictEqual(closed, false, 'kapatma süren kareyi bekler');
    n.pushes[0].done('');
    await p; await s;
    assert.strictEqual(names(n).pop(), 'close');
  } finally { await x.done(); }
}));

test('sanal kamera: uygulama kapalıyken görünen logo assets/icon.svg ile aynı ölçü ve renkte', () => {
  const svg = read('assets/icon.svg'), h = read('native/virtual-camera/placeholder.h');
  const bars = [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="72" height="(\d+)" rx="36"\/>/g)].map((m) => [+m[1] + 36, +m[3] / 2]);
  assert.strictEqual(bars.length, 5);
  assert.ok(h.includes('{ ' + bars.map((b) => '{ ' + b.join(', ') + ' }').join(', ') + ' }'), bars.join(' | '));
  const rgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)).join(', ');
  assert.ok(h.includes('over(t, ' + rgb(svg.match(/<g fill="(#\w+)">/)[1]) + ', cover('), 'çubuk rengi');
  assert.ok(h.includes('Rgb t = { ' + rgb(svg.match(/rx="224" fill="(#\w+)"/)[1]) + ' }'), 'karo rengi');
  assert.match(read('native/virtual-camera/camera.cpp'), /svcam::drawPlaceholder\(s->view, f\.w, f\.h\)/);
});

// ---- ortak gizli pencere ------------------------------------------------
function loadShare() {
  const wins = [];
  class Win extends EventEmitter {
    constructor(o) {
      super();
      this.size = [o.width, o.height]; this.dead = false; this.rate = 0;
      this.webContents = Object.assign(new EventEmitter(), {
        setBackgroundThrottling() {}, setFrameRate: (r) => { this.rate = r; }, getFrameRate: () => this.rate,
        startPainting() {}, stopPainting() {}, invalidate() {}, isPainting: () => true,
      });
      wins.push(this);
    }
    getSize() { return this.size.slice(); }
    setSize(w, h) { this.size = [w, h]; }
    isDestroyed() { return this.dead; }
    destroy() { this.dead = true; this.emit('closed'); }
    loadFile() { return Promise.resolve(); }
  }
  const sent = [];
  const bridge = { getPlatform: () => 'spout', listSenders: () => [], TextureSender: class { stop() {} send(h) { sent.push(h); } } };
  const orig = Module._load;
  Module._load = function (req, ...rest) {
    if (req === 'electron') return { BrowserWindow: Win, screen: { getPrimaryDisplay: () => ({ id: 1 }) } };
    if (req === '@napolab/texture-bridge') return bridge;
    return orig.call(this, req, ...rest);
  };
  delete require.cache[TS_PATH];
  const TS = require(TS_PATH);
  return { TS, wins, sent, done() { Module._load = orig; delete require.cache[TS_PATH]; } };
}
function sink(o) {
  const s = Object.assign({ width: 1280, height: 720, fps: 30, using: true, want: true, held: [] }, o);
  s.wants = () => s.want; s.inUse = () => s.using;
  s.push = (h) => new Promise((r) => s.held.push({ h, done: r }));
  return s;
}
function paint(win, log) {
  const handle = Buffer.alloc(8); handle.writeBigUInt64LE(42n);
  win.webContents.emit('paint', { texture: { textureInfo: { pixelFormat: 'bgra', codedSize: { width: 1280, height: 720 }, handle: { ntHandle: handle } }, release: () => log.push('release') } });
}

test('gizli pencere: Spout ve kamera tek pencereyi paylaşır, biri istedikçe yaşar', () => withPlatform('win32', async () => {
  for (const order of ['spout-first', 'camera-first']) {
    const x = loadShare();
    try {
      const cam = sink();
      if (order === 'spout-first') { await x.TS.start({ width: 1920, height: 1080, fps: 60 }); await x.TS.setCamera(cam); } else {
        await x.TS.setCamera(cam);
        assert.deepStrictEqual(x.wins[0].getSize(), [1280, 720]);
        assert.strictEqual(x.wins[0].rate, 30);
        assert.strictEqual(x.TS.status().running, false, 'Spout kapalı görünür');
        await x.TS.start({ width: 1920, height: 1080, fps: 60 });
      }
      assert.strictEqual(x.wins.length, 1);
      assert.deepStrictEqual(x.wins[0].getSize(), [1920, 1080], 'boyut Spout\'unki');
      assert.strictEqual(x.wins[0].rate, 60);
      await x.TS.stop();
      assert.strictEqual(x.wins[0].dead, false, 'kamera sürüyor');
      assert.deepStrictEqual(x.wins[0].getSize(), [1280, 720]);
      assert.strictEqual(x.TS.status().running, false);
      await x.TS.start({ width: 1920, height: 1080, fps: 60 });
      await x.TS.setCamera(null);
      assert.strictEqual(x.wins[0].dead, false, 'Spout sürüyor');
      assert.strictEqual(x.TS.status().running, true);
      await x.TS.stop();
      assert.strictEqual(x.wins[0].dead, true);
      assert.strictEqual(x.TS.window(), null);
    } finally { x.done(); }
  }
}));

test('gizli pencere: kamerayı kullanan yokken yavaşlar', () => withPlatform('win32', async () => {
  const x = loadShare();
  try {
    const cam = sink({ using: false });
    await x.TS.setCamera(cam);
    assert.ok(x.wins[0].rate <= 5, 'boşta ' + x.wins[0].rate);
    cam.using = true; x.TS.applyRate();
    assert.strictEqual(x.wins[0].rate, 30);
    await x.TS.setCamera(null);
  } finally { x.done(); }
}));

test('gizli pencere: doku kamera işini bitirmeden bırakılmaz ve her yolda bir kez bırakılır', () => withPlatform('win32', async () => {
  const x = loadShare();
  try {
    const cam = sink(), log = [];
    await x.TS.setCamera(cam);
    paint(x.wins[0], log);
    await tick();
    assert.deepStrictEqual(log, []);
    assert.strictEqual(cam.held[0].h, 42);
    assert.deepStrictEqual(x.sent, [], 'Spout kapalıyken gönderici kurulmaz');
    cam.held[0].done();
    await tick();
    assert.deepStrictEqual(log, ['release']);
    cam.want = false;
    paint(x.wins[0], log);
    assert.deepStrictEqual(log, ['release', 'release']);
    await x.TS.setCamera(null);
  } finally { x.done(); }
}));

// ---- gizleme ve bağlantılar ---------------------------------------------
test('sanal kamera kartı yalnız Windows masaüstünde; web ve telefonda yok', () => {
  const A = read('src/admin/admin.js');
  const i = A.indexOf("id: 'virtualCamera'");
  assert.ok(i > 0);
  assert.match(A.slice(i, i + 200), /show: isWindows,/);
  assert.match(read('src/web-app/web-host.js'), /virtualCamera: false,/);
  const caps = require('../src/shared/capabilities.js');
  assert.deepStrictEqual(caps.NEEDS.virtualCamera, ['virtualCamera']);
  // Telefon PC'nin kamerasını açamaz: anahtar düzenleme listelerinde yok
  assert.doesNotMatch(read('src/main/link-guard.js'), /virtualCamera/);
  for (const f of fs.readdirSync(path.join(ROOT, 'src', 'mobile'))) if (/\.js$/.test(f)) assert.doesNotMatch(read('src/mobile/' + f), /virtualCamera/, f);
});

test('sanal kamera: ana süreç platformu ve öz testi kendisi denetler; kapanışta ortak pencereden önce söner', () => {
  const M = read('src/main/main.js');
  assert.match(M, /process\.platform !== 'win32' \|\| HW_OFF \|\| BRIDGE_ONLY \|\| quitting\) return null;/);
  for (const fn of ['function closeHelperWindows()', 'function shutdownCleanup()']) {
    const b = M.slice(M.indexOf(fn), M.indexOf('\n}\n', M.indexOf(fn)));
    const a = b.indexOf('stopVirtualCamera()');
    assert.ok(a > 0 && a < b.indexOf('textureShare.stop()'), fn);
  }
});

test('sanal kamera: uygulama kendi kamerasını kaynak olarak açmaz', () => {
  const VC = require(VC_PATH);
  assert.ok(read('src/visualizer/modes/media.js').includes("const OWN_CAMERA = '" + VC.NAME + "'"));
  assert.ok(read('src/admin/scene-panels.js').includes("d.label !== '" + VC.NAME + "'"));
  assert.ok(read('native/virtual-camera/frame-share.h').includes('#define SVCAM_NAME L"' + VC.NAME + '"'));
});

test('sanal kamera: sınıf kimliği kaynakta, kayıtta ve kaldırıcıda aynı', () => {
  const id = '7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4';
  assert.ok(read('native/virtual-camera/addon.cpp').includes(id));
  assert.ok(read('native/virtual-camera/camera.cpp').includes(id));
  assert.match(read('native/virtual-camera/camera.cpp'), /0x7b6f4e1c, 0x3c0b, 0x4c0e, \{ 0x9b, 0x0d, 0x5c, 0x1a, 0x7e, 0x52, 0xd9, 0xa4 \}/);
  assert.strictEqual(read('scripts/installer.nsh').split(id).length - 1, 4, '64 ve 32 bit görünüm, sınıf ve kategori');
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts['dist:win'], /prepare-virtual-camera\.js/);
  assert.match(JSON.stringify(pkg.build.win.extraResources), /svcam32\.dll/);
  assert.doesNotMatch(JSON.stringify([pkg.build.mac, pkg.build.linux, pkg.build.extraResources]), /svcam/);
});
