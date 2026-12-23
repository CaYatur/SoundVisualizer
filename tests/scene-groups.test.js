'use strict';
/* Sahne grupları (src/shared/scene-groups.js) ve onlara bağlı yollar: adlar, taşıma, sıra,
   ayar içe aktarma/sıfırlama listeleri, "Sonraki Sahne" ve Otomatik VJ. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const G = require('../src/shared/scene-groups.js');
const IO = require('../src/admin/scene-io.js');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8').replace(/\r\n/g, '\n');
const sc = (id, group) => (group ? { id, name: id, group, data: {} } : { id, name: id, data: {} });
const ids = (l) => l.map((s) => s.id).join('');
const sample = () => ({
  sceneGroups: [{ id: 'x', name: 'Etkinlik 1' }, { id: 'y', name: 'Etkinlik 2' }],
  scenes: [sc('a'), sc('b', 'y'), sc('c', 'x'), sc('d', 'y'), sc('e', 'silinmis')],
});

test('eski ayar: tek örtük grup, bütün sahneler onda, hiçbir şey yazılmaz', () => {
  const cfg = { scenes: [sc('a'), sc('b')] };
  const before = JSON.stringify(cfg);
  assert.deepStrictEqual(G.list(cfg), [{ id: G.FIRST, name: '' }]);
  assert.strictEqual(ids(G.scenesOf(cfg, 'yok')), 'ab');
  assert.strictEqual(JSON.stringify(cfg), before);
  assert.deepStrictEqual(G.list({ sceneGroups: 'bozuk' }).length, 1);
  assert.deepStrictEqual(G.list({ sceneGroups: [null, { id: 'q' }, { id: 'q', name: 'iki' }] }), [{ id: 'q', name: '' }]);
});

test('grupsuz ve silinmiş gruptaki sahne ilk grupta', () => {
  const cfg = sample();
  assert.strictEqual(ids(G.scenesOf(cfg, 'x')), 'ace');
  assert.strictEqual(ids(G.scenesOf(cfg, 'y')), 'bd');
});

test('ekleme ve ad: örtük grup ilk yazımda kaydedilir, boş ad yazılmaz', () => {
  const cfg = { scenes: [sc('a')] };
  assert.ok(G.add(cfg, 'n', '  Etkinlik   2 '));
  assert.deepStrictEqual(cfg.sceneGroups, [{ id: G.FIRST, name: '' }, { id: 'n', name: 'Etkinlik 2' }]);
  assert.strictEqual(G.add(cfg, 'n', 'yine'), false);
  assert.ok(G.rename(cfg, G.FIRST, 'Etkinlik 1'));
  assert.strictEqual(G.rename(cfg, 'n', '   '), false);
  assert.strictEqual(ids(G.scenesOf(cfg, G.FIRST)), 'a');
});

test('B grubunda sıralamak A grubunun yerlerine dokunmaz', () => {
  const cfg = sample();
  const [b, d] = G.scenesOf(cfg, 'y');
  assert.ok(G.reorder(cfg, 'y', [d, b]));
  assert.strictEqual(ids(cfg.scenes), 'adcbe');
  // Eksik ya da yinelenen sıra yazılmaz: sahne kaybolmasın
  assert.strictEqual(G.reorder(cfg, 'y', [d]), false);
  assert.strictEqual(G.reorder(cfg, 'y', [d, d]), false);
  assert.strictEqual(ids(cfg.scenes), 'adcbe');
});

test('grupların sırası değişince sahneler ve harften gelen ad yerinde kalır', () => {
  const cfg = sample();
  cfg.sceneGroups[0].name = '';
  assert.ok(G.order(cfg, ['y', 'x'], () => 'Grup A'));
  assert.deepStrictEqual(cfg.sceneGroups.map((g) => g.name), ['Etkinlik 2', 'Grup A']);
  assert.strictEqual(ids(G.scenesOf(cfg, 'x')), 'ace');
  assert.strictEqual(ids(G.scenesOf(cfg, 'y')), 'bd');
  assert.strictEqual(G.order(cfg, ['y'], null), false);
  assert.strictEqual(G.order(cfg, ['y', 'x'], null), false);
});

test('grup silinince sahneleri komşuya geçer; son grup silinemez', () => {
  let cfg = sample();
  assert.strictEqual(G.remove(cfg, 'x'), 'y');
  assert.strictEqual(cfg.scenes.length, 5);
  assert.strictEqual(G.scenesOf(cfg, 'y').length, 5);
  assert.strictEqual(G.remove(cfg, 'y'), '');
  cfg = sample();
  assert.strictEqual(G.remove(cfg, 'y'), 'x');
  assert.strictEqual(G.scenesOf(cfg, 'x').length, 5);
});

test('taşıma yalnız yeri değişenleri sayar', () => {
  const cfg = sample();
  assert.strictEqual(G.assign(cfg, ['a', 'b'], 'y'), 1);
  assert.strictEqual(ids(G.scenesOf(cfg, 'y')), 'abd');
  assert.strictEqual(G.assign(cfg, ['a'], 'yok'), 0);
});

test('içe aktarma "değiştir": öbür gruptaki aynı adlı sahne değişmez', () => {
  const list = [{ id: 'a', name: 'Giriş', group: 'x', data: { v: 1 } }, { id: 'b', name: 'Giriş', group: 'y', data: { v: 2 } }];
  const r = IO.merge(list, [{ name: 'Giriş', data: { v: 9 } }], { mode: 'replace', uid: () => 'n', now: 1, fallbackName: '-', inScope: (s) => s.group === 'y' });
  assert.deepStrictEqual(r.list.map((s) => [s.data.v, s.group]), [[1, 'x'], [9, 'y']]);
});

test('grup adları sahnelerin gittiği her yere gider', () => {
  assert.ok(require('../src/shared/program-draft.js').SHARED_KEYS.includes('sceneGroups'));
  assert.ok(require('../src/shared/show-keys.js').SHOW.includes('sceneGroups'));
  const B = require('../src/shared/backup-sections.js');
  assert.deepStrictEqual(B.pickSettings({ sceneGroups: [1], ui: {} }, ['scenes']), { sceneGroups: [1] });
  const A = read('src/admin/admin.js');
  assert.match(A, /USER_CONTENT_KEYS = \['userPresets', 'scenes', 'sceneGroups'\]/);
  assert.match(A, /cfg\.sceneGroups = keep\.sceneGroups \|\| \[\];/);
  assert.match(A, /cfg\.scenes = scenes;\n\s+cfg\.sceneGroups = sceneGroups;/);
});

test('Sonraki Sahne seçili grubun içinde döner, grup değişince baştan başlar', () => {
  const had = global.window;
  global.window = had || {}; // defaults.js pencereye yazıyor
  const cfg = sample();
  let grp = 'x';
  let active = 'c';
  const applied = [];
  global.window = Object.assign({}, had, {
    SV: require('../src/shared/defaults.js'),
    SVPanel: { cfg: () => cfg, groupScenes: () => G.scenesOf(cfg, grp), sceneGroup: () => grp, activeSceneId: () => active, applyScene: (id) => { applied.push(id); active = id; } },
  });
  try {
    const file = require.resolve('../src/admin/control.js');
    delete require.cache[file];
    require(file);
    const run = () => global.window.SVControl.runAction('nextScene', cfg);
    // İlk basış, canlı sahne başka gruptayken: grubun ilk sahnesi atlanmaz
    grp = 'y';
    run(); run(); run();
    assert.deepStrictEqual(applied, ['b', 'd', 'b']);
    grp = 'x';
    active = 'c';
    run(); run();
    assert.deepStrictEqual(applied.slice(3), ['e', 'a']);
    grp = 'y';
    run();
    assert.deepStrictEqual(applied.slice(5), ['b']);
  } finally { global.window = had; }
});

test('telefondan grup düzenleme: PC panelinde aynı kurallarla uygulanır, sahneler durur', async () => {
  const had = global.window;
  const cfg = { sceneGroups: [{ id: 'x', name: 'A' }, { id: 'y', name: 'B' }], scenes: [{ id: 'a' }, { id: 'b', group: 'y' }] };
  let pushed = 0;
  let painted = 0;
  global.window = Object.assign({}, had, {
    addEventListener() {},
    SVSceneGroups: G,
    SVSceneGroupBar: { nameById: (id) => G.list(cfg).find((g) => g.id === id).name },
    SVPanel: { cfg: () => cfg, scenes: () => cfg.scenes, pushSceneList: () => { pushed++; }, refreshSceneViews: () => { painted++; } },
  });
  try {
    const file = require.resolve('../src/admin/link-live.js');
    delete require.cache[file];
    require(file);
    const run = (a) => global.window.SVLinkLive.run('sceneGroups', a);
    assert.deepStrictEqual(await run({ action: 'add', id: 'z', name: 'Etkinlik 3', ids: [] }), { ok: true });
    assert.strictEqual((await run({ action: 'rename', id: 'y', name: 'Etkinlik 2', ids: [] })).ok, true);
    assert.strictEqual((await run({ action: 'assign', id: 'z', ids: ['a'] })).ok, true);
    assert.strictEqual((await run({ action: 'order', id: '', ids: ['z', 'y', 'x'] })).ok, true);
    assert.deepStrictEqual(cfg.sceneGroups.map((g) => g.name), ['Etkinlik 3', 'Etkinlik 2', 'A']);
    assert.strictEqual((await run({ action: 'remove', id: 'z', ids: [] })).ok, true);
    assert.deepStrictEqual(cfg.scenes.map((s) => [s.id, s.group]), [['a', 'y'], ['b', 'y']]);
    assert.deepStrictEqual([pushed, painted], [5, 5]);
    // Bilinmeyen grup, eksik sıra ve bilinmeyen iş hiçbir şey yazmaz
    for (const a of [{ action: 'rename', id: 'yok', name: 'n' }, { action: 'order', ids: ['x'] }, { action: 'assign', id: 'yok', ids: ['a'] }, { action: 'sil' }]) {
      assert.strictEqual((await run(a)).ok, false);
    }
    assert.strictEqual(pushed, 5);
  } finally { global.window = had; }
  assert.strictEqual(require('../src/main/phone-link.js').OPS['scene.groups'], 'edit');
});
