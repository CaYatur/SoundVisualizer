'use strict';
// Oturum geçmişi (#452): son 12 oturumun kapanış hâli
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const SR = require('../src/main/session-recovery.js');

test('her açılışta önceki oturumun son kopyası geçmişe girer; en çok 12 kalır', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-hist-'));
  try {
    let clock = Date.UTC(2026, 0, 1, 10);
    const open = () => SR.create({ dir, keep: 5, now: () => clock });
    const first = open();
    assert.strictEqual(await first.archive(), false, 'ilk açılış');
    assert.deepStrictEqual(await first.history(), []);
    for (let i = 0; i < 14; i++) {
      const r = open();
      r.begin();
      await r.archive();
      clock += 3600e3;
      r.end({ n: i, layers: [{}, {}], scenes: [{ id: 's', name: 'Giriş' }], _activeSceneId: 's' });
      clock += 1000;
    }
    const last = open();
    await last.archive();
    assert.strictEqual(await last.archive(), false, 'aynı kopya iki kez girmez');
    const list = await last.history();
    assert.strictEqual(list.length, 12);
    assert.deepStrictEqual([list[0].at, list[0].name, list[0].layers, list[0].scenes], [clock - 1000, 'Giriş', 2, 1]);
    assert.strictEqual((await last.historyConfig(list[0].id)).n, 13);
    clock += 5000;
    await last.keep({ n: 'şimdi' });
    const after = await last.history();
    assert.deepStrictEqual([after.length, (await last.historyConfig(after[0].id)).n], [12, 'şimdi']);
    // Panelden gelen kimlik klasör dışına çıkamaz; bozuk kopya listelenmez
    assert.strictEqual(await last.historyConfig('../running.json'), null);
    fs.writeFileSync(path.join(dir, 'history', after[1].id), '{bozuk');
    assert.strictEqual((await last.history()).length, 11);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('yazılamayan kurtarma kopyası sonraki aralıkta yeniden denenir', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-hist-'));
  const real = fs.promises.rename;
  let fail = true;
  let tries = 0;
  fs.promises.rename = (...a) => { tries++; return fail ? Promise.reject(Object.assign(new Error('EPERM'), { code: 'EPERM' })) : real(...a); };
  const settle = async (n) => { for (let i = 0; i < 100 && tries < n; i++) await new Promise((r) => setTimeout(r, 5)); await new Promise((r) => setTimeout(r, 40)); };
  const r = SR.create({ dir, keep: 5, now: () => Date.now() });
  try {
    r.start(() => ({ n: 1 }), 15);
    r.touch();
    t.mock.timers.tick(15000);
    await settle(1);
    assert.strictEqual(r.latest(), null);
    fail = false;
    t.mock.timers.tick(15000);
    await settle(2);
    assert.strictEqual(r.latest().config.n, 1);
    t.mock.timers.tick(15000);
    await settle(3);
    assert.strictEqual(tries, 2, 'yazılan kopya yinelenmez');
  } finally { r.stop(); fs.promises.rename = real; fs.rmSync(dir, { recursive: true, force: true }); }
});
