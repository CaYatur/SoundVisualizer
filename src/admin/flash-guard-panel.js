/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* FLAŞ GÜVENLİĞİ KARTI (Çıktı). Çıkışların en üstündeki sınırlayıcıyı açıp kapatır.
   Değer gösteri ayarında değil, ana süreçteki ayrı dosyada (src/main/flash-setting.js):
   buradan başka hiçbir yer değiştiremez. Kapalıyken kart ve Canlı sayfası uyarır. */
(function () {
  const P = () => window.SVPanel;
  let state = null; // { on, told }
  let asked = false;
  const outputs = new Map(); // ekran -> çıkışın bildirdiği durum

  const redraw = () => {
    if (typeof document === 'undefined' || !P() || !document.querySelector('.flash-panel, .flash-off, .sv-moment')) return;
    try { P().rerender(); } catch { /* panel kapalı */ }
  };
  function load() {
    if (asked || !window.api || !window.api.flashGuardGet) return;
    asked = true;
    window.api.flashGuardGet().then((s) => {
      if (!s || typeof s.on !== 'boolean') return;
      state = s;
      redraw();
      if (!s.on && !s.told) tell();
    }).catch(() => { asked = false; });
    if (window.api.onVisualizerMessage) {
      window.api.onVisualizerMessage((m) => {
        if (!m || m.type !== 'flash-guard') return;
        outputs.set(String(m.disp || ''), String(m.state || ''));
        if (document.querySelector('.flash-panel')) redraw();
      });
    }
  }
  // Güncellenen profilde sınırlayıcı kapalı kalır; var olduğu bir kez söylenir
  function tell() {
    const O = window.SVOnboarding;
    if (document.hidden || (O && O.isOpen && O.isOpen())) { setTimeout(tell, 4000); return; }
    P().toast('Yeni: Flaş Güvenliği, çıkışlarda hızlı yanıp sönmeyi sınırlar. Sizin ayarınız değişmedi, kapalı. Çıktı sayfasından açabilirsiniz.', 'warn');
    window.api.flashGuardTold();
    state = Object.assign({}, state, { told: true });
  }
  async function set(on) {
    if (!on) {
      const ok = await P().confirm('Çıkışlarda hızlı flaş ve strobe sınırlanmayacak. Işığa duyarlı izleyiciler için risklidir.', {
        title: 'Flaş sınırlayıcısı kapatılsın mı?', okText: 'Kapat', danger: true, defaultCancel: true,
      });
      if (!ok) { redraw(); return; }
    }
    const s = await window.api.flashGuardSet(on);
    if (!s) return;
    state = s;
    if (s.saved === false) P().toast('Ayar diske yazılamadı; uygulama kapanınca kaybolur.', 'err');
    redraw();
  }

  const isOff = () => { load(); return !!state && !state.on; };

  function panel() {
    load();
    const el = P().el;
    if (!state) return el('div', { class: 'flash-panel', 'aria-busy': 'true' });
    const live = Array.from(outputs.values());
    const failed = state.on && live.indexOf('failed') >= 0;
    const busy = state.on && !failed && live.indexOf('active') >= 0;
    const st = el('div', { class: 'studio-status ' + (failed ? 'err' : state.on ? 'ok' : '') }, [
      el('span', { icon: failed ? 'x' : state.on ? 'check' : 'warning' }),
      el('span', { text: failed ? 'Ölçülemiyor' : busy ? 'Şu an sınırlıyor' : state.on ? 'Açık' : 'Kapalı' }),
    ]);
    const nodes = [P().moduleHead({
      id: 'flashguard', title: 'Flaş Sınırlayıcısı', on: state.on, error: failed, status: st,
      start: 'Aç', stop: 'Kapat', toggle: set,
    })];
    if (!state.on) nodes.push(el('div', { class: 'studio-note', role: 'note', text: 'Kapalı: saniyede üçten fazla flaş, strobe ve hızlı parlama çıkışlara olduğu gibi gider.' }));
    if (failed) nodes.push(el('div', { class: 'studio-note', role: 'alert', text: 'Bir çıkışın görüntüsü ölçülemedi, bu yüzden orada sınırlama yok. Görselleştirmeyi kapatıp yeniden açın.' }));
    nodes.push(el('div', { class: 'settings-io-note', text: 'Her çıkışın son görüntüsünü ölçer. Ekranın bir bölgesi saniyede üçten fazla yanıp sönerse o bölgeyi kısar; doygun kırmızıda sınır saniyede ikidir. Ekranlar, OBS, Spout/Syphon ve sanal kamera kapsanır. Ölçüt: WCAG 2.3.1.' }));
    nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Riski azaltır, tıbbi güvence değildir. Panel önizlemesi, dışa aktarılan video, kayıt ve ışık aygıtları (DMX, LED) kapsam dışıdır. Sahne ve yedek bu ayarı değiştirmez.' }));
    return el('div', { class: 'flash-panel' }, nodes);
  }

  // Canlı sayfasındaki Anlık Efektler kartı: kapalıyken görünür uyarı
  function liveNote() {
    if (!isOff()) return null;
    const el = P().el;
    return el('button', {
      class: 'flash-off', type: 'button', title: 'Flaş Güvenliği ayarını aç', onclick: () => P().goToCard('output', 'flashGuard'),
    }, [el('span', { icon: 'warning' }), el('span', { text: 'Flaş sınırlayıcısı kapalı' })]);
  }

  // Bildirim karta hiç bakılmasa da çıksın
  window.addEventListener('load', () => setTimeout(load, 3000));
  window.SVFlashGuardPanel = { panel, liveNote, load, isOn: () => !!(state && state.on) };
})();
