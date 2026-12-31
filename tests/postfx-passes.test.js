/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('iki geçişli efekt: ekseni kullanır, iz geçmişiyle karışmaz, son geçiş asıl hedefe çizer', () => {
  const sandbox = { window: {}, document: {}, performance, console };
  vm.createContext(sandbox);
  for (const f of ['postfx.js', 'postfx-extra.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/visualizer', f), 'utf8'), sandbox);
  const { EFFECTS, PostFX } = sandbox.window.SVPostFX;
  const two = Object.keys(EFFECTS).filter((k) => EFFECTS[k].passes);
  assert.ok(two.includes('blur'));
  for (const k of Object.keys(EFFECTS)) {
    assert.strictEqual(/uniform vec2 uAxis;/.test(EFFECTS[k].frag), EFFECTS[k].passes === 2, k);
    if (EFFECTS[k].passes) assert.ok(!EFFECTS[k].needsPrev, k + ': iki geçiş iz geçmişine yazamaz');
  }

  // Sahte bağlam: her çizimin hedefi, okuduğu doku ve ekseni
  const log = [];
  const st = { fb: null, tex: null, axis: null };
  const known = {
    FRAMEBUFFER: 'FB', TEXTURE_2D: 'T2',
    bindFramebuffer: (t, fb) => { st.fb = fb; }, bindTexture: (t, x) => { st.tex = x; },
    uniform2f: (l, x, y) => { if (l === 'uAxis') st.axis = [x, y].join(); },
    drawArrays: () => log.push([st.tex, st.fb, st.axis]),
  };
  const gl = new Proxy(known, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const run = (toScreen) => {
    log.length = 0;
    const fx = Object.create(PostFX.prototype);
    Object.assign(fx, { gl, chain: [{ type: 'blur', params: {} }], programs: { blur: { prog: 1, loc: {} } }, _live: [], _hist: new Map(),
      fbo: ['fb0', 'fb1'], tex: ['t0', 't1'], srcTex: 'src', width: 8, height: 8, _beat: 0, _beatAvg: 0,
      _compile: () => true, _u: (e, n) => n, _resolveAlpha: (t) => log.push(['resolve', t]) });
    fx.render({}, null, 0, 0.016, !toScreen);
    return JSON.parse(JSON.stringify(log));
  };
  assert.deepStrictEqual(run(true), [['src', 'fb0', '1,0'], ['t0', null, '0,1']]);
  assert.deepStrictEqual(run(false), [['src', 'fb0', '1,0'], ['t0', 'fb1', '0,1'], ['resolve', 't1']]);
});
