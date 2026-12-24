/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇIKIŞ DÜZEYİNDE FLAŞ SINIRLAYICISI (saf hesap; ekrana src/visualizer/flash-veil.js uygular).

   Ölçüt WCAG 2.2, 2.3.1 "general flash and red flash thresholds": herhangi bir saniyede
   üçten fazla flaş yok. Flaş, bağıl parlaklıkta 0,10 ve üstü bir artış ile azalışın çifti;
   karanlık hâl 0,80 altındaysa sayılır. Alan sınırı ekranın değil, 10 derecelik görüş alanının
   %25'i: 1024x768 bir ekranda 341x256, yani ekranın üçte biri eninde ve boyunda bir pencere.

   YALNIZ KARARTIR. Flaş için artış da azalış da gerekir; bütçe dolunca yeni ARTIŞ
   durdurulursa flaş tamamlanmaz. Böylece önceki kare saklanmaz, görüntü gecikmez. Sayım
   ekranda GÖRÜNEN (karartılmış) parlaklıkta yapılır ve zaman damgasıyla: kare hızından bağımsız.

   Kırmızı ayrı sayılır (doygun kırmızı: R / (R+G+B) >= 0,8) ve bütçesi daha dar.

   Bu bir azaltma önlemidir, tıbbi güvence değildir. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SVFlashGuard = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const COLS = 16;
  const ROWS = 9;
  const GENERAL = { step: 0.10, max: 3, gap: 334, dark: 0.80 };
  // Kırmızı: (R-G-B) * 320 > 20 eşiği; saniyede iki
  const RED = { step: 0.0625, max: 2, gap: 500, dark: Infinity };
  const WINDOW = 1000;
  const HOT = 160;       // alan hesabında "aynı anda" sayılan süre (ms)
  const AREA = 0.25;
  const MARGIN = 0.65;   // karartmanın hedefi eşiğin bu kadarı; karışık içerikli hücrede ekran hesaptan ~0,02 sapıyor
  const FULL = 0.95;     // alan sayımına giren artış: neredeyse tam eşik
  const GAMMA = 2.2;

  const LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const s = i / 255;
    LIN[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  /* RGBA karesini hücre başına ortalama parlaklık, doygun kırmızı ve örtülülüğe indirir.
     Doğrusallaştırma ortalamadan ÖNCE. Saydam yer siyah sayılır. */
  function measure(px, w, h, cols, rows, out, gain) {
    const n = cols * rows;
    const o = out || { lum: new Float32Array(n), red: new Float32Array(n), cover: new Float32Array(n) };
    const g = gain === undefined ? 1 : gain;
    for (let cy = 0; cy < rows; cy++) {
      const y0 = Math.floor((cy * h) / rows);
      const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / rows));
      for (let cx = 0; cx < cols; cx++) {
        const x0 = Math.floor((cx * w) / cols);
        const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / cols));
        let L = 0;
        let R = 0;
        let A = 0;
        let c = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0, i = (y * w + x0) * 4; x < x1; x++, i += 4) {
            const a = px[i + 3] / 255;
            const r = LIN[Math.round(px[i] * a * g)];
            const gr = LIN[Math.round(px[i + 1] * a * g)];
            const b = LIN[Math.round(px[i + 2] * a * g)];
            L += 0.2126 * r + 0.7152 * gr + 0.0722 * b;
            const sum = r + gr + b;
            if (sum > 0 && r / sum >= 0.8) R += r - gr - b;
            A += a;
            c++;
          }
        }
        const k = cy * cols + cx;
        o.lum[k] = L / c;
        o.red[k] = R / c;
        o.cover[k] = A / c;
      }
    }
    return o;
  }

  // Bir işaretin (parlaklık ya da kırmızı) hücre başına tepe/çukur izi
  function track(n, rule) {
    const low = new Float32Array(n).fill(-1);
    const high = new Float32Array(n);
    const up = new Uint8Array(n);
    const times = new Float64Array(n * 3).fill(-1e12); // son üç artış, [0] en yeni
    const strained = new Float64Array(n).fill(-1e12);
    const recent = (i, t) => {
      let c = 0;
      for (let k = 0; k < 3; k++) if (t - times[i * 3 + k] < WINDOW) c++;
      return c;
    };
    return {
      // Bu değer çukurdan sayılacak bir artış mı?
      rises: (i, v, k) => !up[i] && low[i] >= 0 && low[i] < rule.dark && v > low[i] + rule.step * k,
      // Artışı bütçe kaldırmıyor mu?
      spent(i, t) {
        if (recent(i, t) >= rule.max) return true;
        // Bütçe bir kez dolduysa artışlar eşit aralıklı: üç flaş, bekleme, üç flaş olmasın
        return t - strained[i] < WINDOW && t - times[i * 3] < rule.gap;
      },
      // Bütçenin dolmasına bir artış kaldı mı?
      close: (i, t) => recent(i, t) >= rule.max - 1,
      ceiling: (i) => low[i] + rule.step * MARGIN,
      strain(i, t) { strained[i] = t; },
      see(i, v, t) {
        if (low[i] < 0) { low[i] = v; high[i] = v; return; }
        if (up[i]) {
          if (v > high[i]) high[i] = v;
          else if (v <= high[i] - rule.step) { up[i] = 0; low[i] = v; }
        } else if (v < low[i]) low[i] = v;
        else if (v >= low[i] + rule.step) {
          if (low[i] < rule.dark) {
            const k = i * 3;
            times[k + 2] = times[k + 1];
            times[k + 1] = times[k];
            times[k] = t;
          }
          up[i] = 1;
          high[i] = v;
        }
      },
    };
  }

  function create(opts) {
    const cols = (opts && opts.cols) || COLS;
    const rows = (opts && opts.rows) || ROWS;
    const n = cols * rows;
    // 10 derecelik görüş alanı: ekranın üçte biri
    const wx = Math.max(1, Math.round(cols / 3));
    const wy = Math.max(1, Math.round(rows / 3));
    const need = Math.max(1, Math.ceil(wx * wy * AREA));
    const gen = track(n, GENERAL);
    const red = track(n, RED);
    const hot = new Float64Array(n).fill(-1e12);
    const near = new Uint8Array(n);
    const want = new Float32Array(n);
    const alpha = new Float32Array(n);
    let last = -1e12;

    /* m: measure() çıktısı, t: ms. opts.uniform: haritalama gibi, hücrenin ekrandaki yeri ve
       büyüklüğü bilinmiyorsa — alan sınırı aranmaz, karartma bütün ekrana. */
    function step(m, t, o) {
      const uniform = !!(o && o.uniform);
      let any = false;
      for (let i = 0; i < n; i++) {
        want[i] = 0;
        near[i] = 0;
        let g = gen.rises(i, m.lum[i], MARGIN);
        let r = red.rises(i, m.red[i], MARGIN);
        if (!g && !r) continue;
        /* Alan, birlikte parlayan BÜTÜN hücrelerden: bütçeler farklı anlarda dolar. Yalnız bütçesi
           dolanlar sayılsaydı tam ekran flaş her seferinde birkaç hücreden sızardı. Eşiğe
           varmayan kıpırtı alana girmez. */
        if (gen.rises(i, m.lum[i], FULL) || red.rises(i, m.red[i], FULL)) hot[i] = t;
        g = g && gen.spent(i, t);
        r = r && red.spent(i, t);
        if (!g && !r) continue;
        any = true;
        let k = 1;
        if (g) k = Math.min(k, gen.ceiling(i) / m.lum[i]);
        if (r) k = Math.min(k, red.ceiling(i) / m.red[i]);
        want[i] = 1 - Math.pow(Math.max(0, k), 1 / GAMMA);
      }
      if (any && !uniform) {
        for (let y = 0; y + wy <= rows; y++) {
          for (let x = 0; x + wx <= cols; x++) {
            let c = 0;
            for (let j = 0; j < wy; j++) for (let i = 0; i < wx; i++) if (t - hot[(y + j) * cols + x + i] < HOT) c++;
            if (c < need) continue;
            for (let j = 0; j < wy; j++) for (let i = 0; i < wx; i++) near[(y + j) * cols + x + i] = 1;
          }
        }
      }
      let active = false;
      let top = 0;
      if (any) {
        for (let i = 0; i < n; i++) {
          if (!want[i]) continue;
          if (!uniform && !near[i]) { want[i] = 0; continue; }
          active = true;
          if (want[i] > top) top = want[i];
          gen.strain(i, t);
          red.strain(i, t);
        }
      }
      /* Örtü ekrana yumuşatılarak gerilir: komşu hücre açık kalırsa sınırlanan hücrenin kenarı
         yeterince kararmaz. Bu yüzden bir hücre genişletilir. */
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let a = 0;
          if (active) {
            if (uniform) a = top;
            else {
              for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, y + 1); j++) {
                for (let q = Math.max(0, x - 1); q <= Math.min(cols - 1, x + 1); q++) {
                  const w = want[j * cols + q];
                  if (w > a) a = w;
                }
              }
            }
          }
          alpha[i] = a;
          const pass = a > 0 ? Math.pow(1 - a, GAMMA) : 1;
          gen.see(i, m.lum[i] * pass, t);
          red.see(i, m.red[i] * pass, t);
        }
      }
      if (active) last = t;
      return { alpha, active, top };
    }

    /* Bir sonraki flaş engellenebilir mi? Değilse ölçüm birkaç kare gecikebilir (flash-veil.js):
       bütçe dolmadan karartma olmaz, sayım damgayla yapıldığı için gecikme sonucu değiştirmez.
       Sınır ancak bir görüş alanının dörtte birinde aşılır; bütçesi dolmaya yakın hücre ondan
       azsa (tek tek yanıp sönen noktalar) beklemeye gerek yok. */
    function crowded(tr, t) {
      let c = 0;
      for (let i = 0; i < n; i++) c += near[i] = tr.close(i, t) ? 1 : 0;
      if (c < need) return false;
      for (let y = 0; y + wy <= rows; y++) {
        for (let x = 0; x + wx <= cols; x++) {
          c = 0;
          for (let j = 0; j < wy; j++) for (let i = 0; i < wx; i++) c += near[(y + j) * cols + x + i];
          if (c >= need) return true;
        }
      }
      return false;
    }
    const tense = (t) => t - last < WINDOW || crowded(gen, t) || crowded(red, t);

    return { cols, rows, step, tense, engaged: (t) => t - last < WINDOW };
  }

  return { COLS, ROWS, GENERAL, RED, WINDOW, measure, create };
});
