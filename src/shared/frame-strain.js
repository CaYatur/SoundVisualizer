/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇIKIŞ ZORLANIYOR MU (Panel Önizlemesi: Otomatik).

   Panel önizlemesi sahneyi bir kez daha çizer; çıkış penceresiyle aynı GPU'yu paylaşır. Önizlemeyi
   çıkış açılır açılmaz seyrekleştirmek çoğu makinede gereksiz: çıkış zaten hedefini tutuyorsa
   önizlemenin akıcılığından vazgeçmenin karşılığı yok. "Otomatik" yalnız çıkış gerçekten
   zorlandığında seyreğe geçer.

   İki parça, ikisi de saf (pencere, tuval, saat yok):

   meter     Çıkış penceresinde. Her animasyon karesinin aralığını alır, iki saniyelik pencerelerde
             kaçan karelerin oranını verir. Kural Uyarlanır Çözünürlük ile aynı (adaptive-scale.js):
             yenileme süresi en kısa aralıklardan öğrenilir, kare hızı sınırı varsa hedef o sınırdır,
             aralık hedefin 1,6 katını aşarsa kare kaçmış sayılır.

   governor  Panelde. Çıkışların bildirdiği oran ve Uyarlanır Çözünürlük ölçeğiyle karar verir:
             - Zorlanma: kaçan kare oranı %12'yi aşıyor ya da çıkış çözünürlüğünü düşürmüş.
             - Seyreğe geçiş: zorlanma 3,5 sn kesintisiz sürmeli (iki ölçüm penceresi); tek bir
               takılma (sahne değişimi, dosya yükleme) önizlemeyi kısmaz.
             - Akıcıya dönüş: çıkış 30 sn kesintisiz rahat (%5 altı) kalmalı. Dönüşün hemen ardından
               yine zorlanırsa bu bekleme iki katına çıkar (en çok 10 dk): önizleme sınırdaki bir
               sahnede birkaç saniyede bir gidip gelmez. Uzun süre sorun çıkmazsa bekleme sıfırlanır. */
(function () {
  const WINDOW_MS = 2000;
  const MISS_FACTOR = 1.6;
  const STRAIN = 0.12;
  const CALM = 0.05;
  const ENTER_MS = 3500;
  const HOLD_MS = 30000;
  const HOLD_MAX = 600000;
  const RELAPSE_MS = 20000;

  function createMeter() {
    let period = 0;
    let acc = 0;
    let frames = 0;
    let missed = 0;
    let ratio = null; // ilk pencere bitene dek ölçüm yok

    /* dt: iki animasyon karesi arası (ms); minPeriod: kare hızı sınırının aralığı (yoksa 0).
       Dönen: son biten pencerenin kaçan kare oranı (0..1) ya da null. */
    function tick(dt, minPeriod) {
      if (!(dt > 2) || dt > 500) return ratio; // gizli pencere, uyuyan sekme
      period = period ? Math.min(dt, period * 1.0005) : dt;
      const want = Math.max(period, minPeriod > 0 ? minPeriod : 0);
      acc += dt;
      frames++;
      if (dt > want * MISS_FACTOR) missed += Math.max(1, Math.round(dt / want) - 1);
      if (acc >= WINDOW_MS) {
        ratio = Math.round((missed / Math.max(1, frames + missed)) * 1000) / 1000;
        acc = 0; frames = 0; missed = 0;
      }
      return ratio;
    }
    function reset() { period = 0; acc = 0; frames = 0; missed = 0; ratio = null; }
    return { tick, reset, ratio: () => ratio };
  }

  function createGovernor() {
    let throttled = false;
    let state = '';
    let since = 0;
    let hold = HOLD_MS;
    let releasedAt = -Infinity;

    /* now: ms; ratio: çıkışların en kötü kaçan kare oranı (null: ölçüm yok);
       scale: Uyarlanır Çözünürlük ölçeklerinin en küçüğü (1: düşürülmemiş). Dönen: seyrek mi. */
    function update(now, ratio, scale) {
      const strained = (ratio != null && ratio > STRAIN) || (scale > 0 && scale < 0.999);
      const calm = !strained && (ratio == null || ratio <= CALM);
      const s = strained ? 'strained' : calm ? 'calm' : 'mixed';
      if (s !== state) { state = s; since = now; }
      if (!throttled) {
        if (s === 'strained' && now - since >= ENTER_MS) {
          throttled = true;
          // Akıcıya dönülür dönülmez yine zorlandı: bu sahne akıcı önizlemeyi taşımıyor
          hold = now - releasedAt <= RELAPSE_MS + ENTER_MS ? Math.min(HOLD_MAX, hold * 2) : HOLD_MS;
        }
      } else if (s === 'calm' && now - since >= hold) {
        throttled = false;
        releasedAt = now;
        state = '';
      }
      return throttled;
    }
    function reset() { throttled = false; state = ''; since = 0; hold = HOLD_MS; releasedAt = -Infinity; }
    return { update, reset, throttled: () => throttled, hold: () => hold };
  }

  const api = { createMeter, createGovernor, WINDOW_MS, STRAIN, CALM, ENTER_MS, HOLD_MS, HOLD_MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVFrameStrain = api;
})();
