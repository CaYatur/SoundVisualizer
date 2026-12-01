/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SARMA KOPYASI BÖLÜMÜ (#1174; ana süreç src/main/media-proxy.js). Video klibinin denetçisinde:
   dosyanın çözünürlüğü ve anahtar kare aralığı, seyrekse öneri; kopyayı yap, iptal et, kaldır.
   Kopya varken canlı oynatma onu kullanır (sv-media), dışa aktarma özgün dosyayı. İlerleme ana
   süreçten olayla gelir; bölüm DOM'dan çıkınca dinleyici bırakılır. */
(function () {
  if (typeof window === 'undefined') return;
  const tr = (s) => (window.SVI18n && typeof window.SVI18n.t === 'function' ? window.SVI18n.t(s) : s);
  const num = (v, d) => {
    const en = !!(window.SVI18n && window.SVI18n.locale === 'en');
    const s = Number(v).toFixed(d);
    return en ? s : s.replace('.', ',');
  };
  const mb = (n) => num((Number(n) || 0) / 1048576, 1) + ' MB';

  function block(url) {
    const api = window.api;
    const P = window.SVPanel;
    const el = P && P.el;
    if (!el || !api || !api.mediaProxyStatus || !/^sv-media:/.test(String(url || ''))) return null;
    const info = el('div', { class: 'ctrl settings-io-note mp-info', text: tr('Dosya inceleniyor…') });
    const prog = el('progress', { class: 'mp-prog', max: '1', value: '0' });
    prog.hidden = true;
    const make = el('button', { class: 'btn small', type: 'button', icon: 'video', text: tr('Kopyayı Oluştur') });
    const stop = el('button', { class: 'btn small', type: 'button', icon: 'x', text: tr('İptal') });
    const drop = el('button', { class: 'btn small ghost', type: 'button', icon: 'trash', text: tr('Kopyayı Kaldır') });
    const row = el('div', { class: 'mp-row' }, [make, stop, drop]);
    const box = el('div', { class: 'mp-box', 'data-url': url }, [
      el('div', { class: 'tl-insp-sub', text: tr('Sarma Kopyası') }), info, prog, row,
      el('div', { class: 'ctrl settings-io-note', text: tr('Aynı çözünürlükte, her saniye anahtar kareli bir kopya. Varken canlı oynatma ve sarma onu kullanır; dışa aktarma her zaman özgün dosyayı okur. Özgün dosya değişmez.') }),
    ]);
    let analysis = null;
    let state = 'none';
    const paint = (st) => {
      state = st.state || state;
      const building = state === 'building';
      make.hidden = state !== 'none' && state !== 'error' && state !== 'cancelled';
      stop.hidden = !building;
      drop.hidden = state !== 'ready';
      prog.hidden = !building;
      if (building && Number.isFinite(st.progress)) prog.value = String(st.progress);
      const parts = [];
      if (analysis) {
        parts.push(analysis.width + '×' + analysis.height + (analysis.fps ? ' · ' + num(analysis.fps, 0) + ' fps' : ''));
        parts.push(tr('Anahtar kare aralığı (en uzun)') + ': ' + num(analysis.gop, 1) + ' ' + tr('sn'));
      }
      if (state === 'ready') parts.push(tr('Kopya hazır; canlı oynatma onu kullanıyor.') + (st.size ? ' (' + mb(st.size) + ')' : ''));
      else if (building) parts.push(tr('Kopya hazırlanıyor:') + ' %' + Math.round((Number(st.progress) || 0) * 100));
      else if (state === 'error') parts.push(tr('Kopya yapılamadı.'));
      else if (state === 'cancelled') parts.push(tr('Kopya iptal edildi.'));
      else if (analysis && analysis.suggest) parts.push(tr('Anahtar kareler seyrek: sarma yavaş olabilir, kopya önerilir.'));
      else if (analysis) parts.push(tr('Sarma için kopya gerekmiyor.'));
      info.textContent = parts.join(' · ');
      info.classList.toggle('mp-suggest', !!(analysis && analysis.suggest && state === 'none'));
    };
    const refresh = () => api.mediaProxyStatus(url).then((r) => { if (r && r.ok) paint(r); });
    make.addEventListener('click', () => {
      paint({ state: 'building', progress: 0 });
      api.mediaProxyBuild(url).then((r) => {
        if (r && r.ok) paint({ state: r.state === 'cancelled' ? 'cancelled' : 'ready' });
        else paint({ state: r && r.error === 'busy' ? 'none' : 'error' });
        refresh();
        if (r && r.error === 'busy' && P.toast) P.toast(tr('Başka bir kopya hazırlanıyor; bitince yeniden deneyin.'), 'warn');
      });
    });
    stop.addEventListener('click', () => { api.mediaProxyCancel(); });
    drop.addEventListener('click', () => { api.mediaProxyRemove(url).then(() => { paint({ state: 'none' }); refresh(); }); });
    // İlerleme olayı: bölüm sayfadan çıkınca dinleyici kalkar
    const off = api.onMediaProxy ? api.onMediaProxy((e) => {
      if (!box.isConnected) { if (off) off(); return; }
      if (e && e.url === url) paint(e);
    }) : null;
    paint({ state: 'none' });
    refresh();
    api.mediaProxyAnalyze(url).then((r) => { if (r && r.ok) { analysis = r; paint({}); } else { info.textContent = tr('Dosya incelenemedi.'); } });
    return box;
  }

  window.SVMediaProxyUI = { block };
})();
