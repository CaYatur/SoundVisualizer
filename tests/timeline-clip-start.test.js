/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Klip başında takılma: her klip kendi WebGL efekt motorunu açıp efektlerini o karede derliyordu
   (telefon emülatöründe 1–2 sn). Biten klibin motoru yenisine kalır, yaklaşan klibin efektleri
   önden derlenir. Devredilen motorun görüntüsü gerçek WebGL'de ayrıca karşılaştırıldı. */
const test = require('node:test');
const assert = require('node:assert');

class FakeFx {
  constructor() { FakeFx.made.push(this); this.chain = []; this.canvas = { width: 1, height: 1 }; this.asked = []; this.left = 0; }
  setChain(c) { this.chain = c; }
  recycle() { this.chain = []; this.recycled = (this.recycled || 0) + 1; return !this.lost; }
  warm(types) { this.asked.push(types); return this.left-- > 0; }
  dispose() { this.disposed = true; }
}
globalThis.window = Object.assign(globalThis.window || globalThis, { SVPostFX: { PostFX: FakeFx } });
require('../src/shared/defaults.js');
require('../src/shared/schema.js');
require('../src/visualizer/layers.js');
const TL = require('../src/shared/timeline.js');
const TC = require('../src/shared/timeline-compose.js');
const { Renderer } = require('../src/visualizer/timeline-render.js');
const { LayerStack } = window.SVLayers;

const env = { canvas: () => ({}), compositor: () => ({}), stack: () => new LayerStack(null) };
const unit = (id, fx) => ({ id, opacity: 1, localTime: 0, layers: [], cfg: { layers: [], layerStack: { enabled: true }, postfx: fx.map((type) => ({ type })), transition: { enabled: false } } });
const made = () => { FakeFx.made = []; };

test('biten klibin efekt motoru sonraki klibe kalır, çizelge kapanınca kapanır', () => {
  made();
  const r = new Renderer(env);
  r.prepare({ time: 1, units: [unit('a', ['bloom'])] });
  r.prepare({ time: 5, units: [unit('b', ['grain'])] });
  assert.strictEqual(FakeFx.made.length, 1);
  assert.deepStrictEqual(FakeFx.made[0].chain.map((f) => f.type), ['grain']);
  assert.strictEqual(typeof FakeFx.made[0].layerPicture, 'function', 'katman okuma yeni sahneye bağlı');
  // Geri sarma da yığını kurar, motoru değil
  r.prepare({ time: 1, units: [unit('a', ['bloom'])] });
  assert.strictEqual(FakeFx.made.length, 1);
  r.dispose();
  assert.ok(FakeFx.made[0].disposed);
});

test('kesişen kliplerde ayrı motor; en çok iki motor bekler, bağlamı giden bekletilmez', () => {
  made();
  const r = new Renderer(env);
  r.prepare({ time: 1, units: ['a', 'b', 'c'].map((id) => unit(id, ['bloom'])) });
  assert.strictEqual(FakeFx.made.length, 3);
  FakeFx.made[0].lost = true;
  r.prepare({ time: 2, units: [] });
  assert.deepStrictEqual(FakeFx.made.map((f) => !!f.disposed), [true, false, false]);
  assert.strictEqual(r.fxPool.length, 2);
  r.prepare({ time: 3, units: ['d', 'e', 'f'].map((id) => unit(id, ['bloom'])) });
  r.prepare({ time: 4, units: [] });
  assert.strictEqual(r.fxPool.length, 2);
  assert.strictEqual(FakeFx.made.filter((f) => f.disposed).length, 2);
});

test('sahne kapanınca katman efekti motoru da kapanır', () => {
  made();
  const s = new LayerStack(null);
  s.layerFx = s._newFx();
  s.dispose();
  assert.ok(FakeFx.made[0].disposed);
  assert.strictEqual(s.layerFx, null);
});

const scene = (id, fx) => ({ id, name: id, data: { layers: [{ id: id + 'v', kind: 'visualizer', type: 'bars', enabled: true, postfx: [{ type: 'glitch' }] }], layerStack: { enabled: true }, postfx: fx.map((type) => ({ type })) } });
function show(clips) {
  return { scenes: [scene('s1', ['bloom']), scene('s2', ['grain'])], timeline: Object.assign(TL.makeTimeline({ tracks: [{ id: 't', clips }] }), { useTimeline: true }) };
}

test('yaklaşan klip üç saniye önce, klip başına bir kez bildirilir', () => {
  const cfg = show([{ id: 'c1', type: 'scene', ref: 's1', start: 0, dur: 10 }, { id: 'c2', type: 'scene', ref: 's2', start: 10, dur: 10 }]);
  const st = {};
  const seen = [];
  for (let t = 0; t < 12; t += 0.1) {
    TC.live(cfg, t, st);
    const a = TC.ahead(cfg, t, st, 1);
    if (a) seen.push([Math.round(t * 10) / 10, a.units.map((u) => u.id), a.units[0].cfg.postfx.map((f) => f.type), a.overlap]);
  }
  assert.strictEqual(seen.length, 1);
  assert.ok(seen[0][0] >= 7 && seen[0][0] <= 7.6, String(seen[0][0]));
  assert.deepStrictEqual(seen[0].slice(1), [['c2'], ['grain'], false]);
  // Geri oynatırken ve mod kapalıyken yok
  assert.strictEqual(TC.ahead(cfg, 8, st, -1), null);
  assert.strictEqual(TC.ahead(cfg, 8, {}, 1), null);
});

test('hızlı oynatmada daha uzağa bakar', () => {
  const cfg = show([{ id: 'c1', type: 'scene', ref: 's1', start: 0, dur: 10 }, { id: 'c2', type: 'scene', ref: 's2', start: 10, dur: 10 }]);
  const st = {};
  TC.live(cfg, 4.5, st);
  assert.strictEqual(TC.ahead(cfg, 4.5, st, 1), null);
  assert.deepStrictEqual(TC.ahead(cfg, 4.5, st, 2).units.map((u) => u.id), ['c2']);
});

test('önden derleme şimdiki motorda, klipler kesişiyorsa yedek motorda; adımlar aralıklı', () => {
  made();
  const r = new Renderer(env);
  r.prepare({ time: 1, units: [unit('a', ['bloom'])] });
  const next = unit('b', ['grain']);
  next.layers = [{ postfx: [{ type: 'glitch' }, { type: 'bloom', enabled: false }] }];
  FakeFx.made[0].left = 1;
  r.warm({ units: [next], overlap: false });
  r.warmStep(1000);
  r.warmStep(1050); // 150 ms dolmadı
  assert.deepStrictEqual(FakeFx.made[0].asked, [['grain', 'glitch']]);
  r.warmStep(1200);
  r.warmStep(1400); // iş kalmadı
  assert.strictEqual(FakeFx.made[0].asked.length, 2);
  r.warm({ units: [next], overlap: true });
  r.warmStep(2000);
  r.warmStep(2200);
  assert.strictEqual(FakeFx.made.length, 2);
  assert.deepStrictEqual(FakeFx.made[1].asked, [['grain', 'glitch']]);
  // Efektsiz klip için motor açılmaz
  r.warm({ units: [unit('c', [])], overlap: true });
  assert.strictEqual(r.warming, null);
});
