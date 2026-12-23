/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SES KABLOSUNA AKTARMA kartı (yalnız Windows). İş ana süreçte (main/audio-cable.js). Uygulama
   kablo kurmaz ve indirmez: kurulu kablolar listelenir, yoksa üreticinin sayfasına yönlendirilir.
   Yeni kurulan kablo aygıt listesi değişince kendiliğinden görünür. */
(function () {
  const P = () => window.SVPanel;
  const R = () => window.SVCableAudio;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  let watching = false;
  let outputs = null;
  let status = { supported: null, state: 'off', block: '' };

  const BLOCK_TEXT = {
    default: 'Windows\'un varsayılan çıkışı bu kablo. Sistem sesi zaten kabloya gidiyor; yankı olmasın diye yeniden aktarılmıyor. Varsayılan çıkışı hoparlör ya da kulaklık yapın.',
    source: 'Ses Kaynakları\'nda bu kablonun kendisi seçili. Yankı olmasın diye o ses kabloya geri verilmiyor. Başka bir kaynak seçin.',
    exclude: 'Ses Kaynakları\'nda bir uygulama dışındaki bütün sesler seçili; kabloya giden ses de buna girer. Yankı olmasın diye aktarılmıyor. Varsayılan sistem sesini ya da tek bir uygulamayı seçin.',
  };
  function stateText(s) {
    if (s.state === 'open' && s.block === 'unknown') return 'Bağlanıyor';
    if (s.state === 'open') return s.block ? 'Yakalanan ses aktarılmıyor' : 'Aktarılıyor';
    if (s.state === 'missing') return 'Kablo bulunamadı';
    if (s.state === 'error') return 'Kablo açılamadı';
    if (s.state === 'opening') return 'Bağlanıyor';
    return 'Kapalı';
  }
  const shapeOf = (s) => [s.supported, s.active, s.state, s.error, s.block, s.label].join('|');
  function shown() { return typeof document !== 'undefined' && document.querySelector('.cable-panel'); }
  function redraw() {
    const box = shown();
    // Kaydırıcı sürüklenirken ya da liste açıkken kart yeniden çizilmez
    if (!box || box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
    try { P().rerender(); } catch { /* panel kapalı */ }
  }
  function setStatus(s) {
    if (!s) return;
    const before = shapeOf(status);
    status = s;
    if (shapeOf(status) !== before) {
      const box = shown();
      const st = box && box.querySelector('.cable-state');
      if (st) st.textContent = tr(stateText(status));
      redraw();
    }
    paintMeter();
  }
  function paintMeter() {
    const box = shown();
    const bar = box && box.querySelector('.cable-meter > i');
    if (!bar) return;
    const db = status.peak > 0 ? 20 * Math.log10(status.peak) : -60;
    bar.style.width = Math.max(0, Math.min(100, ((db + 60) / 60) * 100)).toFixed(0) + '%';
    const lat = box.querySelector('.cable-latency');
    const ms = status.bufferedMs == null || status.state !== 'open' ? null : Math.round(status.bufferedMs + (status.outputLatencyMs || 0));
    if (lat) lat.textContent = ms == null ? '' : ms + ' ms';
  }
  async function scan() {
    let list = [];
    try { list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput').map((d) => ({ id: d.deviceId, label: d.label })); } catch { list = []; }
    const sig = JSON.stringify(list);
    if (outputs && JSON.stringify(outputs) === sig) return;
    outputs = list;
    redraw();
  }
  function watch() {
    if (watching) return;
    watching = true;
    window.api.onAudioCableStatus(setStatus);
    window.api.audioCableStatus().then(setStatus).catch(() => {});
    if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', scan);
    scan();
  }

  function panel() {
    const el = P().el;
    const c = P().cfg();
    if (!c.audioCable || typeof c.audioCable !== 'object') c.audioCable = {};
    const v = c.audioCable;
    const n = R().normalize(v);
    watch();
    const real = (outputs || []).filter((d) => d.id && d.id !== 'default' && d.id !== 'communications');
    const cables = real.filter((d) => R().isCable(d.label));
    const others = real.filter((d) => !R().isCable(d.label));
    const apply = () => { P().push(true); P().rerender(); };
    const choose = (d) => { v.device = d ? d.id : ''; v.deviceLabel = d ? d.label : ''; };
    const nodes = [];

    const err = status.state === 'missing' || status.state === 'error';
    const st = el('div', { class: 'studio-status ' + (status.state === 'open' && !status.block ? 'ok' : err ? 'err' : '') }, [el('span', { class: 'cable-state', text: tr(stateText(status)) })]);
    nodes.push(P().moduleHead({
      id: 'audioCable', title: 'Ses Kablosuna Aktar', on: n.enabled, error: err, status: st,
      start: 'Aktarmayı Aç', stop: 'Aktarmayı Kapat',
      toggle: (next) => {
        // Tek kablo varsa seçim istemeden o kullanılır
        const plain = cables.filter((d) => !R().isChatMic(d.label));
        if (next && !v.device && plain.length === 1) choose(plain[0]);
        v.enabled = !!next;
        apply();
      },
    }));

    const hit = R().resolve(real, n.device, n.deviceLabel);
    if (outputs && !cables.length && !hit) {
      nodes.push(el('div', { class: 'studio-note', text: 'Bu bilgisayarda sanal ses kablosu bulunamadı. Uygulama kablo kurmaz; ücretsiz bir kabloyu üreticisinin sayfasından kendiniz kurabilirsiniz. Kurulan kablo burada kendiliğinden görünür (bazıları bilgisayarı yeniden başlatmak ister).' }));
    }
    const help = el('button', { class: 'btn small', type: 'button', icon: 'globe', text: 'Ses kablosu nasıl kurulur' });
    help.addEventListener('click', () => { window.api.audioCableHelp(); });

    const sel = el('select', { class: 'p-in', 'aria-label': 'Ses Kablosu' });
    sel.appendChild(el('option', { value: '', text: tr('Seçin') }));
    const add = (title, list) => {
      if (!list.length) return;
      const g = el('optgroup', { label: tr(title) });
      list.forEach((d) => g.appendChild(el('option', { value: d.id, text: R().clean(d.label) || d.id.slice(0, 8), 'data-user-text': '' })));
      sel.appendChild(g);
    };
    add('Ses kabloları', cables);
    add('Diğer çıkışlar', others);
    if (n.device && !hit) sel.appendChild(el('option', { value: n.device, text: (n.deviceLabel || '') + ' (' + tr('bulunamadı') + ')', 'data-user-text': '' }));
    sel.value = hit ? hit.id : n.device;
    sel.addEventListener('change', () => { choose(real.find((d) => d.id === sel.value) || null); sel.blur(); apply(); });
    nodes.push(P().row('Ses Kablosu', sel));

    if (n.enabled && !n.device) nodes.push(el('div', { class: 'studio-note', text: 'Aktarmanın başlaması için bir ses kablosu seçin.' }));
    if (hit && !R().isCable(hit.label)) nodes.push(el('div', { class: 'studio-note', text: 'Seçilen çıkış bir ses kablosu gibi görünmüyor: ses oradan duyulur.' }));
    if (hit && R().isChatMic(hit.label)) nodes.push(el('div', { class: 'studio-note', text: 'Bu, Voicemod\'un mikrofonudur: giden sesi Voicemod mikrofonunu kullanan herkes duyar (oyun ve Discord sohbeti dahil).' }));
    if (n.enabled && BLOCK_TEXT[status.block]) nodes.push(el('div', { class: 'studio-note', text: BLOCK_TEXT[status.block] }));
    if (n.enabled && status.state === 'missing') nodes.push(el('div', { class: 'studio-note', text: 'Seçilen kablo şu an yok. Ses başka bir çıkışa verilmez; kablo geri gelince aktarma sürer.' }));
    if (n.enabled && status.state === 'error') nodes.push(el('div', { class: 'studio-note', text: 'Windows bu çıkışı açmadı. Başka bir program onu tek başına kullanıyor olabilir.' }));

    if (n.device) {
      const range = (label, value, min, max, step, show, set) => {
        const out = el('span', { class: 'val', text: show(value) });
        const inp = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value), 'aria-label': label });
        inp.addEventListener('input', () => { out.textContent = show(Number(inp.value)); });
        inp.addEventListener('change', () => { set(Number(inp.value)); P().push(true); });
        return P().row(label, el('div', { class: 'cable-range' }, [inp, out]));
      };
      nodes.push(range('Düzey', n.volume, 0, 1, 0.01, (x) => Math.round(x * 100) + '%', (x) => { v.volume = x; }));
      nodes.push(range('Gecikme', n.latencyMs, R().LATENCY.min, R().LATENCY.max, 10, (x) => x + ' ms', (x) => { v.latencyMs = x; }));
      if (n.enabled) {
        nodes.push(P().row('Giden Ses', el('div', { class: 'cable-range' }, [
          el('div', { class: 'cable-meter', role: 'presentation' }, [el('i', {})]), el('span', { class: 'val cable-latency' }),
        ])));
      }
    }
    nodes.push(el('div', { class: 'btn-row' }, [help]));
    nodes.push(el('div', {
      class: 'settings-io-note',
      text: 'Görselleştiricinin kullandığı ses (Ses Kaynakları\'nda seçilenler, telefon, ses köprüsü ve zaman çizelgesi) kabloya gider. Öbür programda mikrofon ya da giriş olarak kablonun kayıt ucunu seçin. Demo ses aktarılmaz.',
    }));
    const box = el('div', { class: 'cable-panel' }, nodes);
    setTimeout(paintMeter, 0);
    return box;
  }

  const api = { panel, stateText, BLOCK_TEXT };
  if (typeof window !== 'undefined') window.SVCablePanel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
