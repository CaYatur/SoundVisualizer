/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GECİKME TESTİ OTURUMU (src/admin/latency-panel.js).

   Test sürerken yakalama, testin kendi seçtiği aygıta alınır (hoparlörün
   loopback'i ya da mikrofon) ve kendi sesini hariç tutma geçici olarak
   kalkar: Windows'ta sistem sesi kendi sürecimiz hariç yakalanırken tık da
   hariç kalır, hiç algılanmazdı.

   Ayara DOKUNULMAZ. Oturum yalnız bellekte bir kira: ayardaki kaynak listesi
   (audio.sources) ve audio.excludeSelf olduğu gibi duruyor, yakalama planı
   kira yokken zaten ayardan kurulur. Bu yüzden her çıkış yolu (başarı, hata,
   iptal, pencere kapanması, zaman aşımı) aynı release() ile geri dönüyor ve
   yarım kalan bir test kullanıcının ayarını değiştirmiş olamaz.

   Kira kendiliğinden biter (maxMs): panel yanıt vermese bile yakalama
   sonsuza kadar testin aygıtında kalmaz. */
function create(opts) {
  const o = opts || {};
  const maxMs = o.maxMs > 0 ? o.maxMs : 120000;
  const setT = o.setTimer || setTimeout;
  const clearT = o.clearTimer || clearTimeout;
  const onChange = typeof o.onChange === 'function' ? o.onChange : () => {};
  let on = false;
  let list = null;
  let timer = null;

  const key = () => (on ? JSON.stringify(list) : '');

  function change(nextOn, nextList) {
    const before = key();
    on = nextOn;
    list = nextOn ? nextList : null;
    if (key() === before) return false;
    try { onChange(on); } catch (e) { /* geri çağrı kirayı bozmasın */ }
    return true;
  }

  function release() {
    if (timer) { clearT(timer); timer = null; }
    return change(false, null);
  }

  /* sources: testin yakalayacağı aygıt adları (en az bir metin). Kira açıkken
     yeniden çağrılırsa kaynak değişir (hoparlör geçişinden mikrofona). */
  function acquire(sources) {
    const next = (Array.isArray(sources) ? sources : [])
      .filter((s) => typeof s === 'string' && s.length > 0 && s.length <= 300)
      .slice(0, 1);
    if (!next.length) return false;
    if (timer) clearT(timer);
    timer = setT(() => { timer = null; change(false, null); }, maxMs);
    if (timer && typeof timer.unref === 'function') timer.unref();
    change(true, next);
    return true;
  }

  return { acquire, release, active: () => on, sources: () => (on ? list.slice() : null) };
}

module.exports = { create };
