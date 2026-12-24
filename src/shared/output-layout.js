/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇIKIŞ YERLEŞİMİ: ekranı döndürme ve video duvarı. İkisi de varsayılan kapalı.

   DÖNDÜRME. Dikey asılan ama bilgisayara yatay görünen ekranlar için. Sahne dik
   tuvalde çizilir, sayfa döner; kırpma ve germe yok.

   VİDEO DUVARI. Paneller arasındaki çerçeve görüntünün bir kısmını örter. Duvar,
   çerçeveler dahil milimetre olarak tek düzlem sayılır: sahne bütün düzleme çizilir,
   çerçeveye düşen şerit hiçbir panele gönderilmez. Böylece bir panelden ötekine geçen
   çizgi kırılmaz. İki kurulum:
     'all'   bu çıkış bütün duvarı besler (duvar denetleyicisi, LED işlemcisi)
     'c,r'   bu çıkış tek panel (her panel ayrı ekran); sütun ve satır 0'dan
     'none'  bu çıkış duvarda değil

   Yalnız fiziksel ekran çıkışlarına uygulanır; OBS sayfası, paylaşılan doku, kayıt ve
   dışa aktarım tam sahneyi alır. Saf matematik; çizim visualizer.js'te. */
(function () {
  const MAX_GRID = 8;
  const MAX_SIDE = 8192; // piksel; daha büyüğü her ekran kartında yok
  const MAX_PIXELS = { balanced: 3840 * 2160, sharp: 3840 * 2160 * 2 };

  const num = (v, a, b, d) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  function normWall(raw) {
    const w = obj(raw);
    return {
      enabled: w.enabled === true,
      cols: Math.round(num(w.cols, 1, MAX_GRID, 2)),
      rows: Math.round(num(w.rows, 1, MAX_GRID, 2)),
      // Tek panelin GÖRÜNEN alanı ve iki görünen alan arasındaki boşluk, mm
      w: num(w.w, 10, 20000, 1210),
      h: num(w.h, 10, 20000, 680),
      gapX: num(w.gapX, 0, 1000, 0),
      gapY: num(w.gapY, 0, 1000, 0),
      quality: w.quality === 'sharp' ? 'sharp' : 'balanced',
      pattern: w.pattern === true,
    };
  }
  function normCell(v, wall) {
    if (v === 'none') return 'none';
    const m = /^(\d+),(\d+)$/.exec(String(v));
    return m && +m[1] < wall.cols && +m[2] < wall.rows ? m[1] + ',' + m[2] : 'all';
  }
  function own(map, id) {
    const m = obj(map);
    return id != null && Object.prototype.hasOwnProperty.call(m, id) ? m[id] : m.default;
  }

  function rotationOf(root, id) {
    const r = Number(own(obj(root).rotate, id));
    return r === 90 || r === 180 || r === 270 ? r : 0;
  }
  // Çıkışın gördüğü duvar: { wall, cell } ya da null
  function wallOf(root, id) {
    const wall = normWall(obj(root).wall);
    if (!wall.enabled) return null;
    const cell = normCell(own(obj(root).cells, id), wall);
    return cell === 'none' ? null : { wall, cell };
  }

  function plane(wall) {
    return { w: wall.cols * wall.w + (wall.cols - 1) * wall.gapX, h: wall.rows * wall.h + (wall.rows - 1) * wall.gapY };
  }

  /* Çizilecek parçalar, hepsi 0..1: s düzlemdeki kaynak, d çıkıştaki yer */
  function parts(on) {
    const { wall, cell } = on;
    const p = plane(wall);
    const src = (c, r) => ({ sx: (c * (wall.w + wall.gapX)) / p.w, sy: (r * (wall.h + wall.gapY)) / p.h, sw: wall.w / p.w, sh: wall.h / p.h });
    if (cell !== 'all') {
      const [c, r] = cell.split(',').map(Number);
      return [Object.assign(src(c, r), { dx: 0, dy: 0, dw: 1, dh: 1 })];
    }
    const out = [];
    for (let r = 0; r < wall.rows; r++) {
      for (let c = 0; c < wall.cols; c++) out.push(Object.assign(src(c, r), { dx: c / wall.cols, dy: r / wall.rows, dw: 1 / wall.cols, dh: 1 / wall.rows }));
    }
    return out;
  }

  /* Sahnenin çizileceği tuval: düzlemin oranında, kare pikselli, panelin çözünürlüğünden
     az olmayacak kadar; tavanı aşarsa oran korunarak küçülür. */
  function renderSize(fw, fh, on) {
    const { wall, cell } = on;
    const p = plane(wall);
    const seenW = cell === 'all' ? wall.cols * wall.w : wall.w;
    const seenH = cell === 'all' ? wall.rows * wall.h : wall.h;
    const ppm = Math.max(fw / seenW, fh / seenH);
    let w = p.w * ppm;
    let h = p.h * ppm;
    const k = Math.min(1, Math.sqrt(MAX_PIXELS[wall.quality] / (w * h)), MAX_SIDE / w, MAX_SIDE / h);
    w = Math.max(2, Math.round(w * k));
    h = Math.max(2, Math.round(h * k));
    return { w, h, cost: (w * h) / (fw * fh), detail: k };
  }

  const api = { MAX_GRID, normWall, normCell, rotationOf, wallOf, plane, parts, renderSize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVOutputLayout = api;
})();
