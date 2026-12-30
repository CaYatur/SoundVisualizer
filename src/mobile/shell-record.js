/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* CANLI KAYIT (android record/LiveRecord.kt): ekrandaki sahne, çalan sesle birlikte, o an videoya.
   Dışa Aktar sayfasının en üstündeki karttan başlar; boy, kare hızı ve kalite o sayfanın seçimleri.
   Kayıtta arayüz görünmez. Sürerken üst bilgide süreyi gösteren kırmızı çip; dokununca biter. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon, A } = S;
  const O = () => (A() && A().output) || null;
  const REASON = {
    busy: 'TV çıkışı açıkken kayıt yapılamıyor. Önce onu kapatın.',
    space: 'Telefonda yeterli boş yer yok.',
    encoder: 'Telefonun video kodlayıcısı açılamadı. Daha düşük bir çözünürlük deneyin.',
    save: 'Kayıt galeriye yazılamadı.',
  };
  let chip = null;
  let time = null;
  let timer = 0;
  let t0 = 0;
  let starting = false;

  const rec = () => { const o = O() && O().get(); return (o && o.rec) || null; };
  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  /* Ses olmadan kayıt: demo sinyali gerçek ses değil, çıkış karışımı da yalnız dalga verir. */
  function silent() {
    const st = A().audio.status() || {};
    if (st.state === 'running') return st.source === 'visualizer';
    const p = A().player && A().player.state ? A().player.state() : null;
    return !(p && p.playing);
  }

  function paint() {
    const r = rec();
    const hud = document.querySelector('#sv-shell .hud');
    if (!hud) return;
    if (!chip) {
      time = h('span', { class: 'mono' });
      chip = h('button', { class: 'chip glass live rec-chip', hidden: true, 'aria-label': 'Kaydı bitir', title: 'Kaydı bitir', onclick: stop }, [icon('stop'), time]);
      hud.insertBefore(chip, hud.querySelector('.bpm-chip'));
    }
    hud.classList.toggle('rec-on', !!r);
    chip.hidden = !r;
    clearInterval(timer);
    timer = 0;
    if (!r) { t0 = 0; return; }
    if (r.ready) t0 = Date.now() - r.ms;
    const write = () => { const t = t0 ? clock(Date.now() - t0) : '…'; if (time.textContent !== t) time.textContent = t; };
    write();
    if (r.ready) timer = setInterval(write, 250);
  }

  /** o: { width, height, fps, bitrate, name } (Dışa Aktar sayfasının seçimleri) */
  function start(o) {
    if (starting || rec()) return;
    starting = true;
    O().record(o).then(() => { S.close(); }, (e) => {
      S.alert(REASON[String((e && e.message) || e)] || 'Kayıt başlatılamadı.');
    }).then(() => { starting = false; });
  }
  let stopping = false;
  function stop() {
    if (stopping || !rec()) return;
    stopping = true;
    S.toast('Kayıt durduruldu; dosya yazılıyor.');
    O().stopRecord().catch(() => { stopping = false; });
  }

  function card(options) {
    if (!O() || !O().record) return null;
    const on = !!rec();
    return U.card([
      h('div', { class: 'ctl-row' }, [
        h('div', { class: 'row-text' }, [
          h('div', { class: 'row-title small', text: 'Canlı kayıt' }),
          h('div', { class: 'row-sub', text: silent() ? 'Şu an ses kaynağı yok ya da sesi kaydedilemiyor: video sessiz olur.' : 'Sahneyi çalan sesle birlikte kaydeder. Düğmeler videoda görünmez.' }),
        ]),
        h('button', { class: 'btn' + (on ? '' : ' primary'), onclick: () => (on ? stop() : start(options())) }, [icon(on ? 'stop' : 'record'), h('span', { text: on ? 'Bitir' : 'Kaydet' })]),
      ]),
    ]);
  }

  if (O() && O().record) {
    O().onChange(paint);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(paint, 0), { once: true });
    else setTimeout(paint, 0);
    O().onRecorded((r) => {
      stopping = false;
      if (!r || r.error) { S.alert(REASON[r && r.error] || 'Kayıt yapılamadı.'); return; }
      const why = r.why === 'space' ? 'Yer azaldığı için kayıt bitirildi; buraya kadarı galeriye kaydedildi.'
        : r.why ? 'Kayıt kendiliğinden durdu; buraya kadarı galeriye kaydedildi.' : 'Kayıt galeriye kaydedildi.';
      S.confirm(why, 'Paylaş').then((yes) => { if (yes) O().shareRecord(r.uri).catch(() => {}); });
    });
  }

  window.SVShellRecord = Object.freeze({ card, active: () => !!rec(), stop });
})();
