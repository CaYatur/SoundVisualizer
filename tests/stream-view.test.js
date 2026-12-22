'use strict';
// Yayın sayfasının kendi görünümü (#430): ?scene= ve ?layers=
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const crypto = require('crypto');

global.window = global.window || {};
require('../src/shared/defaults.js');
const Schema = require('../src/shared/schema.js');
const V = require('../src/shared/stream-view.js');
const S = require('../src/main/stream-server.js');
const SV = global.window.SV;
const env = { keys: Schema.SCENE_KEYS, defaults: SV.defaultConfig(), merge: SV.deepMerge, clone: SV.clone };
const view = (q) => V.parse(new URLSearchParams(q));

// Yalnız metin ileti okuyan küçük istemci: Node 20'de genel WebSocket yok
function connect(port, query, onText) {
  return new Promise((ok, no) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/ws?' + query, headers: {
      Connection: 'Upgrade', Upgrade: 'websocket',
      'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'), 'Sec-WebSocket-Version': '13',
    } });
    req.on('error', no);
    req.on('response', (r) => { r.resume(); no(new Error('HTTP ' + r.statusCode)); });
    req.on('upgrade', (res, socket, head) => {
      let buf = head;
      const pump = () => {
        while (buf.length >= 2) {
          let len = buf[1] & 0x7f, off = 2;
          if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
          if (buf.length < off + len) return;
          const op = buf[0] & 0x0f, text = buf.subarray(off, off + len).toString('utf8');
          buf = buf.subarray(off + len);
          if (op === 1) onText(text);
        }
      };
      socket.on('error', () => {});
      socket.on('data', (d) => { buf = Buffer.concat([buf, d]); pump(); });
      ok({ close: () => socket.destroy() });
      pump();
    });
  });
}

test('sahne kimlikle ya da adla bulunur; Türkçe büyük harf fark etmez', () => {
  const list = [{ id: 'a', name: 'GİRİŞ' }, { id: 'b', name: 'Işık' }, { id: 'GİRİŞ', name: 'x' }];
  assert.strictEqual(V.findScene(list, 'b').id, 'b');
  assert.strictEqual(V.findScene(list, 'giriş').id, 'a');
  assert.strictEqual(V.findScene(list, 'IŞIK').id, 'b');
  assert.strictEqual(V.findScene(list, 'yok'), null);
  assert.strictEqual(V.findScene(null, 'a'), null);
});

test('sabit sahne: kendi ayarını alır, eksik bölüm varsayılana döner, saydamlık çıkışta kalır', () => {
  const raw = SV.deepMerge(SV.defaultConfig(), { visualizer: { type: 'orb' }, background: { transparent: true }, geometry: { copies: 9 }, timeline: { enabled: true, useTimeline: true }, timelineComposition: {} });
  const before = JSON.stringify(raw);
  const out = V.apply(raw, view('scene=a'), { id: 'a', data: { visualizer: { type: 'bars' }, background: { transparent: false } } }, env);
  assert.strictEqual(out.visualizer.type, 'bars');
  assert.strictEqual(out.background.transparent, true);
  assert.strictEqual(out.geometry.copies, 1);
  assert.strictEqual(out.timeline.useTimeline, false);
  assert.ok(!out.timelineComposition);
  assert.strictEqual(JSON.stringify(raw), before, 'canlı ayar değişmez');
});

test('katman süzgeci: adla ya da kimlikle, kapalı katman açılmaz', () => {
  const raw = { layers: [{ id: '1', name: 'Logo' }, { id: '2', name: 'Şarkı' }, { id: '3', name: 'Gizli', enabled: false }, { id: '4', name: 'Zemin' }] };
  const out = V.apply(raw, view('layers=logo,%202%20,gizli'), null, env);
  assert.deepStrictEqual(out.layers.map((l) => l.enabled !== false), [true, true, false, false]);
  assert.strictEqual(V.apply(raw, view(''), null, env), raw);
});

test('karartma sabit sahneyi de karartır', () => {
  const raw = { isBlackout: true, layers: [] };
  assert.strictEqual(V.apply(raw, view('scene=a&layers=x'), { data: { visualizer: {} } }, env), raw);
});

test('sunucu: sahne açılış ayarından önce gelir, yalnız değişince yeniden gider, sırlar gitmez', async () => {
  const cfg = { stream: {}, milkdrop: {}, scenes: [{ id: 'a', name: 'Bir', data: { visualizer: { type: 'bars' }, milkdrop: { textureDir: 'C:/gizli' } } }] };
  const st = await S.start({ port: 0, enabled: true, token: 't', remoteToken: 'r', overlay: true, requireToken: false }, {
    getConfig: () => cfg, getRendererConfig: () => ({ visualizer: { type: 'orb' } }), getPresets: () => [], onClientsChanged() {}, getLocale: () => 'tr',
  });
  const got = { pinned: [], live: [] };
  const socks = [];
  const open = async (q, to) => {
    let ready;
    const first = new Promise((r) => { ready = r; });
    socks.push(await connect(st.port, 'kind=overlay' + q, (text) => { const m = JSON.parse(text); if (/config|view/.test(m.type)) to.push(m); if (m.type === 'presets') ready(); }));
    await first;
  };
  try {
    await open('&scene=bir', got.pinned);
    await open('', got.live);
    assert.deepStrictEqual(got.pinned.map((m) => m.type), ['view-scene', 'config']);
    assert.strictEqual(got.pinned[0].scene.data.visualizer.type, 'bars');
    assert.ok(!JSON.stringify(got.pinned).includes('gizli'));
    assert.deepStrictEqual(got.live.map((m) => m.type), ['config']);
    S.broadcast({ type: 'config', config: {} }, 'overlay');
    cfg.scenes[0].data.visualizer.type = 'orb';
    S.broadcast({ type: 'config', config: {} }, 'overlay');
    cfg.scenes = [];
    S.broadcast({ type: 'config', config: {} }, 'overlay');
    await new Promise((r) => setTimeout(r, 150));
    const v = got.pinned.filter((m) => m.type === 'view-scene');
    assert.deepStrictEqual(v.map((m) => m.scene && m.scene.data.visualizer.type), ['bars', 'orb', null]);
    assert.ok(!got.live.some((m) => m.type === 'view-scene'));
  } finally { socks.forEach((s) => s.close()); await S.stop(); }
});
