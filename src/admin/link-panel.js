/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ABLETON LINK: panel tarafı. Ağ ve oturum ana süreçte (main/link-tempo.js); burası
   gelen durumu yazar, vuruş çıpasını ortak saate verir ve yalnız kullanıcı düğmeye
   basınca oturumun temposunu değiştirir. */
(function () {
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const WAIT_HINT = 8000; // ms; bu kadar eşsiz kalınırsa ağ ipuçları gösterilir

  let st = { bpm: 0, peers: 0 };
  let since = 0; // eşsiz kalınan an
  let shape = '';
  let wanted = 0; // kullanıcının yazdığı tempo

  const nowSec = () => performance.now() / 1000;
  const settings = () => ((P().cfg() || {}).tempoSync) || {};

  function hold() {
    const ts = settings();
    if (!window.api || !window.api.linkHoldTempo || ts.linkMode !== 'join' || !ts.linkHold || st.peers) return;
    // Yalnız uygulamanın kendi duyduğu ya da elle verilen tempo; Link'in kendisi değil
    const s = window.SVBeatPanel ? window.SVBeatPanel.state() : null;
    const ok = s && s.at && s.bpm > 0 && (s.source === 'audio' || s.source === 'manual') && (s.source === 'manual' || s.confidence >= 0.3);
    if (!ok) return; // müzik sustu: oturum son temposunda kalır
    window.api.linkHoldTempo({ bpm: Math.round(s.bpm * 10) / 10, beat: s.at.beats, beatAt: Date.now() });
  }

  /* Ana süreçten gelen durum. Eş varken ve saat ölçülmüşken vuruşun yeri de verilir. */
  function update(next) {
    const had = st.peers;
    st = Object.assign({}, st, next);
    if (st.peers) since = 0;
    else if (!since) since = Date.now();
    const B = window.SVBeatPanel;
    if (B && settings().source === 'link') {
      const a = st.anchor;
      if (st.peers && a) {
        B.external('link', {
          bpm: a.bpm, beatAt: nowSec() - (Date.now() - a.beatAt) / 1000, bar: a.bar, beatsPerBar: a.beatsPerBar,
          peers: st.peers, confidence: st.errorMs > 10 ? 0.6 : 1,
        }, 2);
      } else if (had && !st.peers) B.lost('link');
    }
    hold();
    paint();
  }

  function text() {
    if (st.port === 'busy') return T('Bağlanamadı');
    const bpm = st.bpm ? st.bpm.toFixed(1) + ' BPM' : '';
    if (!st.peers) return st.alone ? T('Eş yok, oturum tutuluyor') + ' · ' + bpm : T('Link eşi bekleniyor…');
    return [T(st.joined ? 'Oturumda' : 'Dinleniyor'), T('Eş') + ': ' + st.peers, bpm].filter(Boolean).join(' · ');
  }
  function quality() {
    if (!st.peers) return '—';
    if (!st.locked) return T('Ölçülemiyor');
    const ms = Math.max(0.1, Number(st.errorMs) || 0);
    return '±' + ms.toFixed(1) + ' ms · ' + T(ms < 2 ? 'iyi' : ms < 10 ? 'orta' : 'zayıf');
  }
  const waiting = () => !st.peers && since > 0 && Date.now() - since > WAIT_HINT;
  const shapeOf = () => [st.port === 'busy', !!st.peers, !!st.joined, !!st.locked, waiting()].join();
  function paint() {
    const chip = document.getElementById('tempoSyncState');
    if (!chip || settings().source !== 'link') return;
    // Yazı alanı kullanılırken panel yeniden kurulmaz
    if (shape && shape !== shapeOf() && !(document.activeElement && document.activeElement.id === 'linkBpm')) {
      shape = shapeOf();
      P().rerender();
      return;
    }
    chip.textContent = text();
    const q = document.getElementById('linkQuality');
    if (q) q.textContent = quality();
  }

  function networkHint() {
    const os = window.SV_PLATFORM && window.SV_PLATFORM.os;
    if (os === 'darwin') return 'Eş görünmüyorsa: Sistem Ayarları > Gizlilik ve Güvenlik > Yerel Ağ bölümünde uygulamaya izin verin. Aygıtlar aynı ağda olmalı.';
    if (os === 'win32') return 'Eş görünmüyorsa: iki aygıt da aynı ağda olmalı ve Windows güvenlik duvarı uygulamaya özel ağda izin vermeli (UDP 20808). Misafir Wi-Fi ağları çoğu zaman aygıtları birbirinden ayırır.';
    return 'Eş görünmüyorsa: iki aygıt da aynı ağda olmalı ve güvenlik duvarı UDP 20808 çok noktaya yayınını engellememeli.';
  }

  async function sendTempo(input) {
    const v = Number(input.value);
    if (!(v >= 20 && v <= 999)) { P().toast(T('Tempo 20 ile 999 BPM arasında olmalı.'), 'warn'); return; }
    const ok = await window.api.linkSetTempo(v);
    P().toast(ok ? T('Oturumun temposu değiştirildi.') : T('Tempo gönderilemedi: oturuma henüz katılınmadı.'), ok ? 'ok' : 'warn');
  }

  function nodes(cfg) {
    const p = P();
    const el = p.el;
    const ts = cfg.tempoSync;
    if (!since && !st.peers) since = Date.now();
    shape = shapeOf();
    const join = ts.linkMode === 'join';
    const mode = el('select', { onchange: (e) => { ts.linkMode = e.target.value; p.push(true); p.rerender(); } });
    [['listen', 'Yalnız dinle'], ['join', 'Oturuma katıl']].forEach(([v, t]) => {
      const o = el('option', { value: v, text: T(t) });
      if ((join ? 'join' : 'listen') === v) o.selected = true;
      mode.appendChild(o);
    });
    const line = (label, id, value) => el('div', { class: 'ctrl' }, [el('div', { class: 'row' }, [
      el('label', { class: 'lbl', text: T(label) }), el('span', { id, class: 'link-state', text: value }),
    ])]);
    const out = [p.row(T('Katılım'), mode), line('Durum', 'tempoSyncState', text()), line('Saat Farkı', 'linkQuality', quality())];
    if (st.port === 'busy') out.push(el('div', { class: 'studio-status err', role: 'alert', text: T('UDP 20808 kapısını başka bir program tek başına kullanıyor. O program kapanınca kendiliğinden bağlanılır.') }));
    else if (waiting()) out.push(el('div', { class: 'note', role: 'note', text: T(networkHint()) }));
    else if (st.peers && !st.locked) out.push(el('div', { class: 'note', role: 'note', text: T('Tempo geliyor ama eş saat sorusunu yanıtlamıyor; vuruşun yeri bilinmiyor. Güvenlik duvarı uygulamaya gelen UDP yanıtlarını kesiyor olabilir.') }));
    if (join) {
      const s = window.SVBeatPanel ? window.SVBeatPanel.state() : null;
      const input = el('input', {
        id: 'linkBpm', class: 'p-in p-num', type: 'number', min: '20', max: '999', step: '0.1', 'aria-label': T('Oturum temposu (BPM)'),
        value: wanted || Math.round((st.bpm || (s && s.bpm) || 120) * 10) / 10,
        oninput: (e) => { wanted = Number(e.target.value) || 0; },
        onkeydown: (e) => { if (e.key === 'Enter') sendTempo(input); },
      });
      const go = el('button', { class: 'btn', type: 'button', text: T('Oturum Temposunu Ayarla'), onclick: () => sendTempo(input) });
      go.disabled = !st.joined || !st.peers; // yalnızken tempo müzikten gelir
      out.push(el('div', { class: 'link-tempo' }, [input, go]));
      out.push(p.toggle(T('Boş Oturumu Müziğin Temposunda Tut'), 'tempoSync.linkHold'));
    }
    out.push(el('div', { class: 'note', text: T(join
      ? 'Uygulama oturumda bir eş olarak görünür. Sesten bulunan ya da vurularak verilen tempo oturuma kendiliğinden yazılmaz; yalnız düğmeye basınca, oturumdaki herkes için değişir. Boş oturum seçeneği yalnız eş yokken çalışır. Başlat/durdur eşitlemesi yok.'
      : 'Oturumun temposu ve vuruşun yeri izlenir; uygulama ağda görünmez ve hiçbir şey değiştirmez. Ölçü uzunluğu, Canlı sayfasındaki Ölçüdeki Vuruş değeridir.') }));
    return out;
  }

  // Yalnızken müzik izlensin; durum iletisi eş yokken seyrek gelir
  setInterval(() => { if (P() && P().cfg && P().cfg() && settings().source === 'link') { hold(); if (waiting()) paint(); } }, 1000);

  window.SVLinkPanel = { nodes, update, reset: () => { st = { bpm: 0, peers: 0 }; since = 0; wanted = 0; }, state: () => st };
})();
