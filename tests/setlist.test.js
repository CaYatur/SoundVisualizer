'use strict';
// Gösteri listesi (#371): sıralı adımlar, tek tuşla ilerleme
const test = require('node:test');
const assert = require('node:assert');
global.window = {};
require('../src/shared/defaults.js');
const { defaultConfig } = global.window.SV;

function load() {
  const cfg = Object.assign(defaultConfig(), { scenes: [{ id: 's1' }, { id: 's2' }] });
  const log = [];
  global.localStorage = { d: {}, getItem(k) { return this.d[k] || null; }, setItem(k, v) { this.d[k] = v; } };
  global.window = {
    SVPanel: { cfg: () => cfg, scenes: () => cfg.scenes, applyScene: (id) => log.push('scene ' + id), toast: () => log.push('uyarı') },
    SVControl: { runAction: (a) => { log.push(a); } },
  };
  delete require.cache[require.resolve('../src/admin/setlist-panel.js')];
  require('../src/admin/setlist-panel.js');
  return { cfg, log, S: global.window.SVSetlist };
}
test.after(() => { delete global.window; delete global.localStorage; });

test('varsayılan boş; boş listede ilerlemek zararsız', () => {
  const { cfg, log, S } = load();
  assert.deepStrictEqual(cfg.setlist, { items: [] });
  assert.strictEqual(S.step(1), true);
  assert.deepStrictEqual(log, []);
});

test('sırayla ilerler, uçlarda durur, not adımı bir şey çalıştırmaz', () => {
  const { cfg, log, S } = load();
  cfg.setlist.items = [{ id: 'a', action: 'scene:s1' }, { id: 'b', action: '' }, { id: 'c', action: 'nextPalette' }];
  assert.strictEqual(S.step(-1), true);
  assert.strictEqual(S.index(), -1);
  assert.strictEqual(S.step(1), true);
  assert.strictEqual(S.step(1), true);
  assert.strictEqual(S.step(1), undefined, 'yapılandırmayı çağıran gönderir');
  S.step(1);
  assert.deepStrictEqual([S.index(), log], [2, ['scene s1', 'nextPalette']]);
});

test('silinmiş sahne uyarır ama listeyi durdurmaz; sıra değişse de yer kimlikle bulunur', () => {
  const { cfg, log, S } = load();
  cfg.setlist.items = [{ id: 'a', action: 'scene:yok' }, { id: 'b', action: 'scene:s2' }];
  assert.strictEqual(S.step(1), true);
  cfg.setlist.items.reverse();
  assert.strictEqual(S.index(), 1);
  S.step(-1);
  assert.deepStrictEqual(log, ['uyarı', 'scene s2']);
});

test('yedek makineye geçer, telefon ve kısayol komutlarında var', () => {
  assert.ok(require('../src/shared/show-keys.js').SHOW.includes('setlist'));
  assert.ok(require('../src/main/remote-commands.js').actionAllowed('setlistNext'));
  assert.ok(!require('../src/shared/trigger-actions.js').allowed('setlistNext'), 'vuruşla ilerlemez');
});
