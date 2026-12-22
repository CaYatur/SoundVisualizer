/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KAMERA HAREKETİ (#423): ilk medya katmanının (kamera, ekran, video) kareleri arasındaki fark.
   Çıktılar 0..1: genel hareket, hareketin ağırlık merkezi (x soldan sağa, y yukarıdan aşağı) ve
   3×3 bölgenin hareketi. Görüntü yalnız 32×24 gri kareye küçültülüp karşılaştırılır; saklanmaz,
   hiçbir yere gönderilmez. Ölçüm ancak bir yönlendirme ya da zarf bu kaynakları kullanıyorsa yapılır. */
(function () {
  const W = 32, H = 24, GAP = 1 / 30;
  const NOISE = 14; // kamera gürültüsü: bu kadar gri fark hareket sayılmaz
  const IDS = ['mvLevel', 'mvX', 'mvY'].concat(Array.from({ length: 9 }, (_, i) => 'mvZone' + (i + 1)));

  // İki gri kare → { level, x, y, zones }; hareket yoksa x ve y null
  function compare(prev, cur) {
    let sum = 0, sx = 0, sy = 0;
    const zones = new Float32Array(9);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, e = Math.max(0, Math.abs(cur[i] - prev[i]) - NOISE) / (255 - NOISE);
      if (!e) continue;
      sum += e; sx += e * (x + 0.5); sy += e * (y + 0.5);
      zones[Math.floor((y * 3) / H) * 3 + Math.floor((x * 3) / W)] += e;
    }
    // Karekök: el sallama gibi küçük hareket de görünür bir değer verir
    const lift = (mean) => Math.min(1, Math.sqrt(mean) * 2.2);
    return {
      level: lift(sum / (W * H)),
      x: sum > 0.05 ? sx / sum / W : null,
      y: sum > 0.05 ? sy / sum / H : null,
      zones: Array.from(zones, (z) => lift(z / ((W * H) / 9))),
    };
  }

  function wanted(m) {
    if (!m || m.enabled === false) return false;
    const is = (s) => IDS.includes(s);
    return (Array.isArray(m.routes) && m.routes.some((r) => r && r.enabled !== false && is(r.source)))
      || (Array.isArray(m.envelopes) && m.envelopes.some((e) => e && is(e.band)));
  }

  class Meter {
    constructor() { this.reset(); }
    reset() {
      this.prev = null; this.wait = 0;
      this.out = { mvLevel: 0, mvX: 0.5, mvY: 0.5 };
      for (let i = 1; i < 10; i++) this.out['mvZone' + i] = 0;
      this.goal = null;
    }

    _grab(pic) {
      const w = pic && (pic.videoWidth || pic.width), h = pic && (pic.videoHeight || pic.height);
      if (!(w > 1 && h > 1) || (pic.readyState != null && pic.readyState < 2)) return null;
      if (!this.ctx) {
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        this.ctx = c.getContext('2d', { willReadFrequently: true });
      }
      try {
        this.ctx.drawImage(pic, 0, 0, W, H);
        const d = this.ctx.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
        for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
        return g;
      } catch { return null; } // başka kökenden gelen görüntü okunamaz
    }

    /* Kare başına bir kez. Kaynak kendi hızında yenilenir (kamera 30, ekran 60 fps): aynı kareyi
       ikinci kez okumak hareketi sıfır gösterirdi, onun için değerler yumuşayarak iner. */
    step(pic, dt) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = GAP;
        const cur = this._grab(pic);
        this.goal = cur && this.prev ? compare(this.prev, cur) : null;
        this.prev = cur;
      }
      const g = this.goal, o = this.out;
      const ease = (k, v, up, down) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt / (v > o[k] ? up : down))); };
      ease('mvLevel', g ? g.level : 0, 0.04, 0.3);
      if (g && g.x != null) { ease('mvX', g.x, 0.12, 0.12); ease('mvY', g.y, 0.12, 0.12); }
      for (let i = 0; i < 9; i++) ease('mvZone' + (i + 1), g ? g.zones[i] : 0, 0.04, 0.3);
      return o;
    }
  }

  const api = { Meter, compare, wanted, IDS, W, H };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVMotion = api;
})();
