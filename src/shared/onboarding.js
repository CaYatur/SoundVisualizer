/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* İLK AÇILIŞ: KARŞILAMA VE KISA TUR (#1118). Masaüstü panel ve Android kabuğu aynı kuralı
   kullanır; yalnız arayüzleri ayrı (src/admin/onboarding.js, src/mobile/shell-onboarding.js).

   Durum ayarda, localStorage'da değil: önbellek temizlenince kaybolmasın, yedekle taşınsın.
     masaüstü: ui.onboarding        { welcome, tour }
     telefon : ui.onboardingMobile  { welcome, tour }
   Her biri 'pending' | 'done' | 'skipped'. Atla 'skipped', bitir 'done' yazar; ikisi de bir
   daha kendiliğinden göstermez. Yalnız Ayarlar'daki "Turu yeniden oynat" ve "Karşılamayı bir
   sonraki açılışta göster" geri getirir.

   Varsayılanlarda bu anahtar YOK, bilerek: panel kayıtlı ayarı varsayılanlarla birleştiriyor;
   varsayılanda 'pending' olsaydı güncelleme alan HER kullanıcı karşılamayı görürdü. Kayıtta
   anahtar yoksa karar profilin yeni olup olmadığına göre verilir:
     - yeni profil (ayar dosyası, v3 yedeği ve dolu sahne dosyası yok): göster
     - var olan profil: sessizce 'done' yaz, hiçbir şey gösterme (ne karşılama ne "yenilikler")
   Otomasyon (öz test, ekran görüntüsü, tanılama, köprü, gizli açılış) hiçbirini göstermez ve
   hiçbir şey yazmaz. */
(function () {
  const STATES = ['pending', 'done', 'skipped'];
  const KEY_DESKTOP = 'onboarding';
  const KEY_MOBILE = 'onboardingMobile';

  const valid = (v) => STATES.indexOf(v) >= 0;

  /* Kayıtlı durum: geçerli bir nesneyse { welcome, tour }, değilse null (anahtar hiç yok ya da
     bozuk). Tek alanı bozuk bir kayıt, eksik alan 'done' sayılarak okunur: kullanıcı en az bir
     kez karar vermiş demektir. */
  function read(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (!valid(raw.welcome) && !valid(raw.tour)) return null;
    return { welcome: valid(raw.welcome) ? raw.welcome : 'done', tour: valid(raw.tour) ? raw.tour : 'done' };
  }

  /* Açılıştaki karar.
     savedUi: diskteki ayarın `ui` nesnesi (varsayılanlarla BİRLEŞTİRİLMEMİŞ)
     opts.key: 'onboarding' | 'onboardingMobile'
     opts.existing: profil bu sürümden önce de vardı
     opts.automation: otomasyon / köprü / gizli açılış
     Dönüş: { welcome, tour, write } — write: durum ayara yazılmalı (var olan profil ilk kez). */
  function decide(savedUi, opts) {
    const o = opts || {};
    const key = o.key || KEY_DESKTOP;
    if (o.automation) return { welcome: 'done', tour: 'done', show: false, write: false };
    const ui = savedUi && typeof savedUi === 'object' ? savedUi : null;
    const got = read(ui ? ui[key] : null);
    if (got) return Object.assign(got, { show: got.welcome === 'pending' || got.tour === 'pending', write: false });
    if (o.existing) return { welcome: 'done', tour: 'done', show: false, write: true };
    /* Yeni profilde 'pending' hemen yazılır: panel açılışta settings.json'u zaten yazıyor;
       kullanıcı karşılamada seçim yapmadan uygulamayı kapatırsa bir sonraki açılışta profil
       "var olan" görünür ve karşılama bir daha hiç çıkmazdı (denemede görüldü). */
    return { welcome: 'pending', tour: 'pending', show: true, write: true };
  }

  /* Masaüstü: var olan profil mi? Ana süreç açılışta, ilk kayıttan ÖNCE sorar (v4 göçü
     settings.v3-backup.json'u kendisi yazıyor; ondan sonra sorulursa yeni profil de "var" görünür).
     files: { settings: bool, v3Backup: bool, scenesText: string|null } */
  function existingDesktop(files) {
    const f = files || {};
    if (f.settings || f.v3Backup) return true;
    if (typeof f.scenesText !== 'string' || !f.scenesText.trim()) return false;
    try {
      const v = JSON.parse(f.scenesText.replace(/^﻿/, ''));
      return Array.isArray(v) && v.length > 0;
    } catch (e) {
      // Okunamayan ama dolu bir sahne dosyası: kullanıcının verisi olabilir, sessiz kal
      return true;
    }
  }

  /* Karşılama ya da tur bittiğinde yazılacak `ui` nesnesi (ötekiler korunur). */
  function withState(ui, key, patch) {
    const base = ui && typeof ui === 'object' ? ui : {};
    const cur = read(base[key]) || { welcome: 'pending', tour: 'pending' };
    const next = Object.assign({}, cur);
    if (patch && valid(patch.welcome)) next.welcome = patch.welcome;
    if (patch && valid(patch.tour)) next.tour = patch.tour;
    return Object.assign({}, base, { [key]: next });
  }

  /* Android uygulamasının adresleri (karşılamadaki "telefonu bağla" adımı). QR doğrudan sitedeki
     sayılan indirme adresine gider (APK'ya yönlendirir); sayfa ve GitHub sürümleri PC'de bağlantı. */
  const PRODUCT_URL = 'https://cayadev.com/product/cayadev-soundvisualizer';
  const RELEASES_URL = 'https://github.com/CaYatur/SoundVisualizer/releases/latest';
  function androidLinks(locale) {
    const lang = String(locale || '').toLowerCase().indexOf('tr') === 0 ? 'tr' : 'en';
    return { lang, download: PRODUCT_URL + '/download/android', page: PRODUCT_URL + '/' + lang + '/android', product: PRODUCT_URL + '/' + lang, releases: RELEASES_URL };
  }

  const api = { STATES, KEY_DESKTOP, KEY_MOBILE, read, decide, existingDesktop, withState, androidLinks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVOnboardingRules = api;
})();
