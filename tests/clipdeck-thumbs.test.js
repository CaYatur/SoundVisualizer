'use strict';
// Klip destesi: yuva önizlemesi (#370), görüntüyü yuvaya kaydetme (#375), çizelgeden ateşleme (#502)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf-8').replace(/\r\n/g, '\n');

function node(tag, props, kids) {
  const n = { tag, props: props || {}, kids: (kids || []).filter(Boolean), cls: new Set(String((props || {}).class || '').split(' ')), attrs: {}, isConnected: true };
  n.classList = { add: (c) => n.cls.add(c) };
  n.appendChild = (k) => { n.kids.push(k); return k; };
  n.setAttribute = (k, v) => { n.attrs[k] = v; };
  n.querySelector = (t) => n.kids.find((k) => k.tag === t) || null;
  return n;
}
function load(over) {
  const cfg = { scenes: [], userPresets: [], clipdeck: { enabled: true, decks: [] } };
  const ran = [];
  global.window = Object.assign({
    SV: { GRADIENT_PRESETS: [{ name: 'Gün', colors: ['#ff0000', '#00ff00'] }] },
    SVPanel: { cfg: () => cfg, el: node, apply() {}, sceneThumbShot: (id) => (id === 'shot' ? 'data:image/webp;x' : '') },
    SVControl: { allTargets: () => [{ action: 'nextScene', label: 'Sonraki' }, { action: 'deckRow:a:0', label: 'Satır 1' }, { path: 'x', label: 'x' }], runAction: (a) => { ran.push(a); return true; } },
    SVClipDeck: require('../src/shared/clipdeck.js'), SVTimeline: require('../src/shared/timeline.js'), api: {},
  }, over);
  new Function('window', 'document', read('src/admin/clipdeck-panel.js'))(global.window, { addEventListener() {} });
  return { DP: global.window.SVClipDeckPanel, cfg, ran };
}
const img = (n) => n && (n.querySelector('img') || { props: {} }).props.src;

test('sahne: ekran karesi, yoksa MilkDrop resmi, yoksa katman modları; renk geçişi her zaman altta', () => {
  const filled = [];
  const { DP, cfg } = load({
    SVSceneShell: { sceneThumb: (sc) => (sc.id === 'md' ? { id: 'p1', url: 'md.jpg' } : sc.id === 'wait' ? { id: 'p2', url: '' } : null) },
    SVLiveShell: { fillModes: (n, sc) => filled.push(sc.data) },
  });
  const data = { background: { type: 'aurora', gradient: { colors: ['#111111', '#222222'] } } };
  cfg.scenes = ['shot', 'md', 'wait', 'plain'].map((id) => ({ id, data }));
  const of = (ref) => DP.slotThumb({ type: 'scene', ref }, 'cd-thumb');
  assert.strictEqual(img(of('shot')), 'data:image/webp;x');
  assert.ok(of('shot').cls.has('pic'));
  assert.strictEqual(img(of('md')), 'md.jpg');
  assert.strictEqual(of('wait').attrs['data-thumb-for'], 'p2');
  assert.match(of('plain').props.style, /linear-gradient/);
  assert.deepStrictEqual(filled, [data]);
  assert.strictEqual(of('silinmiş'), null);
});

test('video karesi bir kez istenir, gelince yerleşir; bozuk yanıt atmaz', async () => {
  let asked = 0;
  const { DP } = load({ api: { timelineVideoStrip: (r) => { asked++; return r === 'bad' ? Promise.reject(new Error('x')) : Promise.resolve({ frames: [{ url: 'a' }, { url: 'b' }, { url: 'c' }] }); } } });
  const first = DP.slotThumb({ type: 'video', ref: 'v.mp4' }, 'cd-thumb');
  assert.strictEqual(img(first), undefined);
  DP.slotThumb({ type: 'video', ref: 'bad' }, 'cd-thumb');
  await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(img(first), 'b');
  assert.strictEqual(img(DP.slotThumb({ type: 'video', ref: 'v.mp4' }, 'cd-thumb')), 'b');
  assert.strictEqual(asked, 2);
});

test('palet ve görsel; boş yuvanın resmi yok; veri olmayan görsel adresi kullanılmaz', () => {
  const { DP } = load();
  assert.match(DP.slotThumb({ type: 'palette', ref: 'Gün' }, 'x').props.style, /#ff0000,#00ff00/);
  assert.strictEqual(img(DP.slotThumb({ type: 'image', ref: 'data:image/png;base64,AA' }, 'x')), 'data:image/png;base64,AA');
  assert.strictEqual(DP.slotThumb({ type: 'image', ref: 'http://x/y.png' }, 'x'), null);
  assert.strictEqual(DP.slotThumb({ type: 'scene', ref: '' }, 'x'), null);
});

test('çizelge eylemi desteyi ateşler; yuva desteyi ateşleyemez', () => {
  const { DP, ran } = load();
  assert.deepStrictEqual(DP.refOptions('action').map((o) => o[0]), ['nextScene']);
  assert.deepStrictEqual(DP.refOptions('timelineAction').map((o) => o[0]), ['nextScene', 'deckRow:a:0']);
  DP.applyRef('action', 'deckRow:a:0', undefined, { deck: true });
  assert.deepStrictEqual(ran, ['deckRow:a:0']);
  DP.applyFaded('action', 'deckRow:a:0', 0);
  assert.deepStrictEqual(ran, ['deckRow:a:0'], 'yuva yolu desteyi ateşlemez');
  assert.match(read('src/admin/timeline-panel.js'), /refOptions\('timelineAction'\)/);
});

test('boş yuva: görüntüyü sahne olarak kaydedip yuvaya koyar; sahne kaydedilemezse yuva boş kalır', () => {
  assert.match(read('src/admin/clipdeck-panel.js'), /const sc = p\.saveScene \? p\.saveScene\(\) : null;\n\s*if \(sc && sc\.id\) save\(\{ type: 'scene', ref: sc\.id/);
  assert.match(read('src/admin/admin.js'), /saveScene: \(\) => actions\.saveScene\(\)/);
});
