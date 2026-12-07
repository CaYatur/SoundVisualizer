/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Çizim süreci giden pencereyi geri getirme (#1290).

   Chromium bir pencerenin çizim sürecini kaybedince (`render-process-gone`:
   çökme, bellek yetmedi, sistem öldürdü) pencere açık ama boş kalır. Canlı
   çıkışta bu, uygulama yeniden başlatılana dek siyah ekran demek. Burada aynı
   pencere yeniden yüklenir: yeni pencere açılmaz, ekranda ölü pencerenin
   arkasında ikincisi kalmaz. Sayfa yüklenince ana süreç her zamanki gibi
   güncel yapılandırmayı, saatleri ve durumları gönderir (did-finish-load),
   panel de ayarları diskteki son kayıttan okur.

   WebGL bağlamının kaybı AYRI bir yol: süreç yaşıyor, yalnız GPU bağlamı
   gitti; onu sayfanın kendisi toparlıyor ve buraya hiç gelmiyor.

   SINIR: kısa sürede tekrar tekrar gidiyorsa (bozuk sürücü, sayfayı her
   açılışta çökerten bir ayar) sonsuz döngüye girilmez. `windowMs` içinde
   `limit` kez yeniden yüklendikten sonra bir kez daha giderse durulur ve
   `onGiveUp` bir kez çağrılır; panel açık sözlü bir uyarı gösterir.
   Varsayılan: 60 saniyede 3 deneme. */

const DEFAULT_LIMIT = 3;
const DEFAULT_WINDOW_MS = 60000;
const DEFAULT_DELAY_MS = 250;

/* Düzenli kapanış (pencere kapanırken, uygulama çıkarken) kurtarılmaz. */
const IGNORED_REASONS = new Set(['clean-exit']);

function createRecoveryPolicy(opts) {
  const o = opts || {};
  const limit = o.limit > 0 ? o.limit : DEFAULT_LIMIT;
  const windowMs = o.windowMs > 0 ? o.windowMs : DEFAULT_WINDOW_MS;
  const now = typeof o.now === 'function' ? o.now : Date.now;
  let times = [];
  let gaveUp = false;

  /* Ne yapılacağını söyler: 'ignore' | 'reload' | 'give-up' | 'stopped'. */
  function decide(details) {
    const reason = details && details.reason ? String(details.reason) : '';
    if (IGNORED_REASONS.has(reason)) return 'ignore';
    if (gaveUp) return 'stopped';
    const t = now();
    times = times.filter((x) => t - x < windowMs);
    if (times.length >= limit) {
      gaveUp = true;
      return 'give-up';
    }
    times.push(t);
    return 'reload';
  }

  return {
    decide,
    attempts: () => times.length,
    gaveUp: () => gaveUp,
    // Kullanıcı pencereyi kendisi yeniden açınca sayaç sıfırlanır
    reset: () => { times = []; gaveUp = false; },
    limit,
    windowMs,
  };
}

/* Pencereye bağlar. `win` bir BrowserWindow (ya da sınamada eşdeğeri):
   isDestroyed(), webContents.on(), webContents.reload().
     name        kayıtta görünen ad ('VIS', 'FLOAT', 'ADMIN')
     shouldSkip  true dönerse kurtarma yapılmaz (uygulama kapanıyor)
     onReload    yeniden yüklemeden hemen önce (abonelikleri bırakmak için)
     onGiveUp    sınır aşıldı; bir kez
     log         tek satırlık kayıt
     schedule    gecikmeli çağrı (sınamada eşzamanlı verilebilir) */
function attach(win, opts) {
  const o = opts || {};
  const policy = o.policy || createRecoveryPolicy(o);
  const delay = o.delayMs >= 0 ? o.delayMs : DEFAULT_DELAY_MS;
  const schedule = typeof o.schedule === 'function' ? o.schedule : (fn, ms) => setTimeout(fn, ms);
  const log = typeof o.log === 'function' ? o.log : () => {};
  const name = o.name || 'WIN';
  const alive = () => { try { return !!win && !win.isDestroyed(); } catch { return false; } };

  win.webContents.on('render-process-gone', (_e, details) => {
    const reason = details && details.reason ? details.reason : 'unknown';
    if (!alive()) return;
    if (typeof o.shouldSkip === 'function') {
      let skip = false;
      try { skip = !!o.shouldSkip(); } catch { skip = false; }
      if (skip) return;
    }
    const what = policy.decide(details);
    if (what === 'ignore' || what === 'stopped') return;
    if (what === 'give-up') {
      log('[' + name + '] çizim süreci gitti (' + reason + '); ' + policy.limit + ' denemeden sonra durdu');
      try { if (o.onGiveUp) o.onGiveUp(reason); } catch { /* uyarı gösterilemedi */ }
      return;
    }
    log('[' + name + '] çizim süreci gitti (' + reason + '); yeniden yükleniyor (' + policy.attempts() + '/' + policy.limit + ')');
    try { if (o.onReload) o.onReload(reason); } catch { /* bırakılacak abonelik yok */ }
    schedule(() => {
      if (!alive()) return;
      try { win.webContents.reload(); } catch (err) { log('[' + name + '] yeniden yükleme başarısız: ' + (err && err.message)); }
    }, delay);
  });
  return policy;
}

module.exports = { createRecoveryPolicy, attach, DEFAULT_LIMIT, DEFAULT_WINDOW_MS };
