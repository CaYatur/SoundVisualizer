/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* DJ ağı (Vuruş Saati kartının içinde): durum, oynatıcı seçimi ve ağ ipuçları.
   Vuruşu ortak saate (SVBeatPanel) buradan verir. Soket main/dj-tempo.js'te. */
(function () {
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n ? window.SVI18n.t(s) : s);
  const WAIT_HINT = 8000; // ms; bu kadar vuruş gelmezse ağ ipucu gösterilir

  let st = { bpm: 0, peers: 0, devices: [] };
  let since = 0;
  let shape = '';
  const settings = () => ((P().cfg() || {}).tempoSync) || {};
  const playerOf = (ts) => { const n = Number(ts.djPlayer); return n >= 1 && n <= 255 ? n : 'auto'; };

  function update(next) {
    const had = !!st.anchor;
    st = Object.assign({}, st, next);
    if (st.peers) since = 0;
    else if (!since) since = Date.now();
    const B = window.SVBeatPanel;
    if (B && settings().source === 'dj') {
      const a = st.anchor;
      if (a) {
        B.external('dj', {
          bpm: a.bpm, beatAt: performance.now() / 1000 - (Date.now() - a.beatAt) / 1000, bar: a.bar, beatsPerBar: a.beatsPerBar,
          peers: st.peers, confidence: st.sure ? 1 : 0.6,
        }, 2);
      } else if (had) B.lost('dj');
    }
    paint();
  }

  const label = (d) => (d.mixer ? T('Mikser') : T('Oynatıcı') + ' ' + d.device) + (d.name ? ' · ' + d.name : '');
  function text() {
    if (st.port === 'busy') return T('Bağlanamadı');
    if (!st.device) return T((st.devices || []).length ? 'Çalan oynatıcı yok' : 'Oynatıcı bekleniyor…');
    const d = st.devices.find((x) => x.device === st.device);
    return (d ? label(d) : '') + ' · ' + st.bpm.toFixed(1) + ' BPM';
  }
  const waiting = () => !(st.devices || []).length && since > 0 && Date.now() - since > WAIT_HINT;
  const unsure = () => !!st.device && !st.sure && playerOf(settings()) === 'auto';
  const noBar = () => !!(st.anchor && !st.anchor.barKnown);
  function hint() {
    if (waiting()) return 'Vuruş gelmiyorsa: bilgisayar oynatıcılarla aynı ağda olmalı, güvenlik duvarı UDP 50001 kapısına izin vermeli ve parçanın vuruş ızgarası çıkarılmış olmalı.';
    if (noBar()) return 'Tempo mikserden geliyor; mikser ölçünün başını bilmez. Gerekirse “1” düğmesiyle düzeltin.';
    if (unsure()) return 'Birden çok oynatıcı çalıyor ve hangisinin ana olduğu kesin değil. Ölçü başı kayarsa oynatıcıyı elle seçin.';
    return '';
  }
  /* Yalnız oynatıcı listesi ve kapı durumu kartı yeniden kurar. İpucu yerinde değişir:
     iki oynatıcı vuruşta birleşip ayrılırken sürüklenen kaydırıcı elden kaçmasın. */
  const shapeOf = () => JSON.stringify([st.port === 'busy', (st.devices || []).map((d) => [d.device, d.name])]);
  function paint() {
    const chip = document.getElementById('tempoSyncState');
    if (!chip || settings().source !== 'dj') return;
    // Oynatıcı listesi açıkken panel yeniden kurulmaz
    if (shape && shape !== shapeOf() && !(document.activeElement && document.activeElement.id === 'djPlayer')) {
      shape = shapeOf();
      P().rerender();
      return;
    }
    chip.textContent = text();
    const h = document.getElementById('djHint');
    if (h) { const t = hint(); h.textContent = t ? T(t) : ''; h.hidden = !t || st.port === 'busy'; }
  }

  function nodes(cfg) {
    const p = P();
    const el = p.el;
    const ts = cfg.tempoSync;
    if (!since && !st.peers) since = Date.now();
    shape = shapeOf();
    const want = playerOf(ts);
    const sel = el('select', { id: 'djPlayer', onchange: (e) => { ts.djPlayer = e.target.value; e.target.blur(); p.push(true); p.rerender(); } });
    const list = [['auto', T('Otomatik')]];
    const seen = (st.devices || []).slice();
    // Oynatıcılar henüz duyulmadan da seçilebilsin
    for (let i = 1; i <= 4; i++) if (!seen.some((d) => d.device === i)) seen.push({ device: i });
    if (want !== 'auto' && !seen.some((d) => d.device === want)) seen.push({ device: want });
    seen.sort((a, b) => a.device - b.device).forEach((d) => list.push([String(d.device), label(d)]));
    list.forEach(([v, t]) => {
      const o = el('option', { value: v, text: t });
      if (String(want) === v) o.selected = true;
      sel.appendChild(o);
    });
    const out = [
      p.row(T('Oynatıcı'), sel),
      el('div', { class: 'ctrl' }, [el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: T('Durum') }), el('span', { id: 'tempoSyncState', class: 'link-state', text: text() }),
      ])]),
    ];
    if (st.port === 'busy') out.push(el('div', { class: 'studio-status err', role: 'alert', text: T('UDP 50001 kapısını başka bir program tek başına kullanıyor. O program kapanınca kendiliğinden bağlanılır.') }));
    const h = el('div', { id: 'djHint', class: 'note', role: 'status', text: hint() ? T(hint()) : '' });
    h.hidden = !hint() || st.port === 'busy';
    out.push(h);
    out.push(el('div', { class: 'note', role: 'note', text: T('Deneysel: gerçek DJ aygıtıyla denenmedi. Kablolu ağ kullanın: Wi-Fi vuruş paketlerini geciktirir. Uygulama yalnız dinler, ağa hiçbir şey göndermez ve aygıtlara görünmez.') }));
    return out;
  }

  setInterval(() => { if (P() && P().cfg && P().cfg() && settings().source === 'dj' && waiting()) paint(); }, 1000);

  window.SVDjPanel = { nodes, update, reset: () => { st = { bpm: 0, peers: 0, devices: [] }; since = 0; }, state: () => st };
})();
