/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sayfadaki yakalanmamış hata ve reddedilen söz (#1290).

   Görselleştirme ve panel sayfasında bir hata çizim döngüsünde yutulabilir:
   bir sonraki kare zaten istenmiş olduğu için döngü sürer, ama görüntü donar
   ya da bozulur ve tanı kaydına hiçbir şey düşmez. Burada `error` ve
   `unhandledrejection` dinlenir, kısa bir kayıt ana sürece gönderilir; ana
   süreç onu kendi hatalarıyla aynı yoldan (fault-guard, main-errors.log,
   panelde kısa uyarı) işler. Ağa hiçbir şey gitmez.

   Çıkış penceresinde ileti kutusu AÇILMAZ: canlı gösteride ekranda kutu
   olmaz. Aynı hata saniyede onlarca kez gelebilir; burada da sınırlanır
   (dakikada en çok `perMinute` kayıt), ana süreç ayrıca aynı iletiyi
   seyrekleştirir. Dinleyici kendisi hiçbir koşulda hata atmaz. */
(function () {
  const api = (function () {
    const MAX_TEXT = 300;
    const MAX_STACK = 4000;

    const clip = (s, n) => {
      const t = s == null ? '' : String(s);
      return t.length > n ? t.slice(0, n) + '…' : t;
    };

    /* Kaydın biçimi: ana süreçteki fault-guard bir Error bekliyor; ad, ileti ve
       yığın yeter. Dosya yolu kullanıcı medyası değil, uygulama sayfası. */
    function serialize(kind, ev) {
      const out = { kind: kind === 'rejection' ? 'rejection' : 'error', name: 'Error', message: '', stack: '', source: '', line: 0, col: 0 };
      try {
        const err = kind === 'rejection' ? ev && ev.reason : ev && ev.error;
        if (err && typeof err === 'object') {
          out.name = clip(err.name || 'Error', 80);
          out.message = clip(err.message != null ? err.message : String(err), MAX_TEXT);
          out.stack = clip(err.stack || '', MAX_STACK);
        } else if (err !== undefined && err !== null) {
          out.message = clip(String(err), MAX_TEXT);
        }
        if (!out.message && ev && ev.message) out.message = clip(ev.message, MAX_TEXT);
        if (!out.message) out.message = kind === 'rejection' ? 'Unhandled promise rejection' : 'Script error';
        if (kind === 'rejection' && out.name === 'Error') out.name = 'UnhandledRejection';
        if (ev && ev.filename) out.source = clip(String(ev.filename).replace(/^.*[\\/](src[\\/])/, '$1'), 200);
        if (ev && ev.lineno) out.line = Number(ev.lineno) || 0;
        if (ev && ev.colno) out.col = Number(ev.colno) || 0;
      } catch { /* yarım kayıt da kayıttır */ }
      return out;
    }

    function install(win, send, opts) {
      const o = opts || {};
      const perMinute = o.perMinute > 0 ? o.perMinute : 20;
      const now = typeof o.now === 'function' ? o.now : Date.now;
      let windowStart = 0;
      let count = 0;
      const page = o.page || (win.location && win.location.pathname ? String(win.location.pathname).split('/').slice(-2).join('/') : '');
      function report(kind, ev) {
        try {
          const t = now();
          if (t - windowStart > 60000) { windowStart = t; count = 0; }
          if (++count > perMinute) return false;
          const rec = serialize(kind, ev);
          rec.page = page;
          send(rec);
          return true;
        } catch {
          return false;
        }
      }
      // Varsayılan davranış (konsola yazma) sürer; preventDefault çağrılmaz
      win.addEventListener('error', (ev) => { if (ev && ev.target && ev.target !== win && !ev.error) return; report('error', ev); });
      win.addEventListener('unhandledrejection', (ev) => { report('rejection', ev); });
      return { report };
    }

    /* Ana süreç tarafı: gelen kaydı fault-guard'ın beklediği Error'a çevirir.
       Bozuk ya da kötü niyetli girdi de güvenle kısaltılır. */
    function toError(rec) {
      const r = rec && typeof rec === 'object' ? rec : {};
      const e = new Error(clip(r.message || 'Renderer error', MAX_TEXT));
      e.name = clip(r.name || 'Error', 80);
      const where = r.source ? ' (' + clip(r.source, 200) + (r.line ? ':' + (Number(r.line) || 0) + (r.col ? ':' + (Number(r.col) || 0) : '') : '') + ')' : '';
      e.stack = clip(r.stack || (e.name + ': ' + e.message + where), MAX_STACK);
      return e;
    }

    return { serialize, install, toError };
  })();

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.SVRendererErrors = api;
    // Sayfada ana süreç köprüsü varsa kendiliğinden kurulur (OBS ve tarayıcı sayfasında yok)
    try {
      const send = window.api && typeof window.api.reportRendererError === 'function' ? window.api.reportRendererError : null;
      if (send && typeof window.addEventListener === 'function') api.install(window, send);
    } catch { /* köprü yok */ }
  }
})();
