/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* WEB PANELİ: tarayıcı sürümüne özgü küçük ses çubuğu ve yetenek kuralının
   durağan HTML'e uygulanması. Panelin kendisi değişmiyor; bu çubuk yalnız
   tarayıcıda var (masaüstünde yüklenmez).

   Çubuk: örnek ses / mikrofon / sekme sesi / ses dosyası. Ayardaki ses kaynaklarından
   bağımsız çalışır; panelin Ses → Ses Kaynakları kartı da aynı kaynakları listeler. */
(function () {
  if (typeof window === 'undefined' || !window.SVWebHost) return;

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
    else fn();
  }

  function h(tag, attrs, kids) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'text') n.textContent = v;
      else if (k === 'on') Object.entries(v).forEach(([e, f]) => n.addEventListener(e, f));
      else n.setAttribute(k, v);
    });
    (kids || []).forEach((c) => c && n.appendChild(c));
    return n;
  }

  /* Çubuk metni panelin diliyle: çeviri sözlüğü yalnız bilinen Türkçe metinleri
     değiştirdiği için ("Örnek" → "Samples") burada iki dil doğrudan veriliyor. */
  function L(tr, en) {
    const loc = window.SVI18n && window.SVI18n.locale;
    return loc && !/^tr/i.test(String(loc)) ? en : tr;
  }

  function buildDock() {
    const A = window.SVWebAudioEngine;
    const S = window.SVWebAudio && window.SVWebAudio.SOURCES;
    if (!A || !S) return null;
    const caps = window.SV_CAPS || {};
    const label = h('span', { class: 'svw-state', text: L('Örnek ses', 'Demo sound') });
    const fileInput = h('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus', hidden: '' });
    const btns = {};
    function btn(id, text, title, onClick) {
      const b = h('button', { type: 'button', class: 'svw-btn', 'data-src': id, title, text, on: { click: onClick } });
      btns[id] = b;
      return b;
    }
    function setOnly(name) {
      [S.mic, S.share, S.file].forEach((n) => A.force(n, n === name));
    }
    const play = h('button', { type: 'button', class: 'svw-btn svw-play', title: L('Oynat / duraklat', 'Play / pause'), text: '⏯', hidden: '' , on: { click: () => {
      const el = A.element();
      if (el.paused) el.play().catch(() => {}); else el.pause();
    } } });
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      A.loadFile(f);
      setOnly(S.file);
      play.hidden = false;
    });
    const kids = [
      h('span', { class: 'svw-title', text: 'Web' }),
      btn('demo', L('Örnek ses', 'Demo'), L('Örnek ses (120 BPM, sessiz)', 'Demo signal (120 BPM, silent)'), () => { setOnly(null); }),
    ];
    if (caps.microphone) kids.push(btn('mic', L('Mikrofon', 'Microphone'), L('Mikrofonu dinle', 'Listen to the microphone'), () => { A.unlock(); setOnly(S.mic); }));
    if (caps.displayAudio) kids.push(btn('share', L('Sekme sesi', 'Tab audio'), L('Bir sekmenin ya da ekranın sesini paylaş (Chrome/Edge: “Sekme sesini paylaş”)', 'Share a tab or screen with its audio (Chrome/Edge: “Share tab audio”)'), () => { A.unlock(); setOnly(S.share); }));
    kids.push(btn('file', L('Ses dosyası', 'Audio file'), L('Bilgisayarından bir müzik dosyası seç', 'Pick a music file from this computer'), () => { A.unlock(); fileInput.click(); }));
    kids.push(play, label, fileInput);
    const dock = h('div', { class: 'svw-dock', role: 'group', 'aria-label': L('Tarayıcı ses kaynağı', 'Browser audio source') }, kids);
    function paint(st) {
      const active = (st && st.active) || [];
      const errs = (st && st.errors) || {};
      const cur = active.includes(S.file) ? 'file' : active.includes(S.share) ? 'share' : active.includes(S.mic) ? 'mic' : 'demo';
      Object.entries(btns).forEach(([id, b]) => b.classList.toggle('on', id === cur));
      const err = Object.keys(errs)[0];
      if (err) label.textContent = L('Açılamadı: ', 'Could not open: ') + errs[err];
      else if (cur === 'file') label.textContent = (st.file && st.file.name) || L('Dosya', 'File');
      else if (cur === 'mic') label.textContent = L('Mikrofon dinleniyor', 'Listening to the microphone');
      else if (cur === 'share') label.textContent = L('Paylaşılan ses', 'Shared audio');
      else label.textContent = L('Örnek ses', 'Demo sound');
    }
    window.SVWebDock = { status: paint };
    paint(A.status());
    return dock;
  }

  ready(() => {
    document.documentElement.classList.add('sv-web');
    if (window.SVCaps) {
      window.SVCaps.applyDom(document);
      // Sonradan çizilen öğeler (kartlar) için de
      new MutationObserver(() => window.SVCaps.applyDom(document)).observe(document.body, { childList: true, subtree: true });
    }
    if (window.SVWebHost.page === 'admin') {
      const dock = buildDock();
      if (dock) document.body.appendChild(dock);
    }
  });
})();
