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

  // Tarayıcının hata adı (DOMException) iki dilde
  function errText(name) {
    const map = {
      NotAllowedError: ['izin verilmedi', 'permission denied'],
      NotFoundError: ['aygıt bulunamadı', 'no device found'],
      NotReadableError: ['aygıt başka bir uygulamada', 'device is in use'],
      AbortError: ['iptal edildi', 'cancelled'],
      NotSupportedError: ['bu tarayıcıda yok', 'not supported in this browser'],
      SecurityError: ['güvenli bağlantı gerekiyor', 'needs a secure connection'],
    };
    const m = map[String(name)];
    return m ? L(m[0], m[1]) : L('hata', 'error') + ' (' + String(name) + ')';
  }

  function icon(name) {
    const I = window.SVIcons;
    return I && I.has && I.has(name) ? I.el(name) : null;
  }

  /* Çubuk Ses Kaynakları kartının kısayolu: seçim ayara (audio.sources) yazılıyor, kart,
     önizleme ve çıkış penceresi aynı kaynağa geçiyor. Kartta yapılan seçim de çubuğa yansıyor. */
  function buildDock() {
    const A = window.SVWebAudioEngine;
    const S = window.SVWebAudio && window.SVWebAudio.SOURCES;
    if (!A || !S) return null;
    const caps = window.SV_CAPS || {};
    const REAL = { mic: S.mic, share: S.share, file: S.file };
    const label = h('span', { class: 'svw-state', text: L('Örnek ses', 'Demo sound') });
    const dot = h('span', { class: 'svw-dot', 'aria-hidden': 'true' });
    const fileInput = h('input', { type: 'file', accept: 'audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac,.opus', hidden: '' });
    const btns = {};

    // Seçim: tek kaynak. Kullanıcı hareketi içinde motor hemen açılıyor (izin penceresi), ayar da yazılıyor.
    function choose(id) {
      const list = id === 'demo' ? ['demo'] : [REAL[id]];
      A.unlock();
      A.setSources(list);
      const H = window.SVAudioSourcesHost;
      if (H && H.set) H.set(list);
      paint(A.status());
    }
    function btn(id, iconName, text, title, onClick) {
      const b = h('button', { type: 'button', class: 'svw-btn', 'data-src': id, title, 'aria-pressed': 'false', on: { click: onClick } },
        [icon(iconName), h('span', { text })]);
      btns[id] = b;
      return b;
    }
    let fileLoaded = false;
    const play = h('button', { type: 'button', class: 'svw-btn svw-icon svw-play', title: L('Oynat / duraklat', 'Play / pause'), 'aria-label': L('Oynat / duraklat', 'Play / pause'), on: { click: () => {
      const el = A.element();
      if (el.paused) el.play().catch(() => {}); else el.pause();
      setTimeout(paintPlay, 50);
    } } });
    function paintPlay() {
      const el = A.element && A.element();
      const I = window.SVIcons;
      const name = el && !el.paused ? 'pause' : 'play';
      if (I && I.set) I.set(play, name, ''); else play.textContent = name === 'pause' ? '❚❚' : '▶';
    }
    /* Dosya oynatımı: geri / ileri sarma, konum çubuğu, süre. Ses öğesi analiz düğümüne
       bağlı olduğu için sarılan yer hem duyuluyor hem görselleştiriciye gidiyor. */
    const fmtT = (sec) => {
      if (!isFinite(sec) || sec < 0) sec = 0;
      const m = Math.floor(sec / 60);
      const ss = Math.floor(sec % 60);
      return m + ':' + (ss < 10 ? '0' : '') + ss;
    };
    const tNow = h('span', { class: 'svw-time', text: '0:00' });
    const tDur = h('span', { class: 'svw-time', text: '0:00' });
    const seek = h('input', { type: 'range', class: 'svw-seek', min: '0', max: '1000', step: '1', value: '0', 'aria-label': L('Konum', 'Position') });
    let seeking = false;
    function elem() { return A.element && A.element(); }
    /* Bazı dosyalarda (akış olarak yazılmış webm/ogg/opus, başlıksız mp3) tarayıcı süreyi
       bilmiyor: duration = Infinity. Çubuk hep 0'da kalıyor, elle sarınca tarayıcı süreyi
       öğrenince boyanıyordu. Süre bilinmiyorsa dosya çözülüp uzunluğu buradan alınıyor. */
    let knownDur = 0;
    let curFile = null;
    function dur() {
      const el = elem();
      if (el && isFinite(el.duration) && el.duration > 0) return el.duration;
      return knownDur;
    }
    function resolveDuration() {
      const el = elem();
      const f = curFile;
      if (!el || !f || (isFinite(el.duration) && el.duration > 0) || knownDur) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx || !f.arrayBuffer || f.size > 400 * 1024 * 1024) return;
      f.arrayBuffer().then((ab) => {
        const ctx = new Ctx();
        return ctx.decodeAudioData(ab).then((b) => { try { ctx.close(); } catch (e) { /* */ } return b.duration; },
          (e) => { try { ctx.close(); } catch (e2) { /* */ } throw e; });
      }).then((d) => { if (f === curFile && d > 0) { knownDur = d; paintTime(); } }).catch(() => {});
    }
    function jump(delta) {
      const el = elem();
      const d = dur();
      if (!el || !d) return;
      el.currentTime = Math.max(0, Math.min(d - 0.05, el.currentTime + delta));
      paintTime();
    }
    const back = h('button', { type: 'button', class: 'svw-btn svw-icon', title: L('10 sn geri', 'Back 10 s'), 'aria-label': L('10 sn geri', 'Back 10 s'), on: { click: () => jump(-10) } }, [icon('back10')]);
    const fwd = h('button', { type: 'button', class: 'svw-btn svw-icon', title: L('10 sn ileri', 'Forward 10 s'), 'aria-label': L('10 sn ileri', 'Forward 10 s'), on: { click: () => jump(10) } }, [icon('fwd10')]);
    /* Sürükleme ve tıklama sesi hemen o yere götürüyor; çubuk, dolu kısım, süre ve ses aynı
       değerden boyanıyor. Eskiden ses yalnız "change" ile sarılıyordu: bırakma çubuğun dışında
       olunca ya da klavyeyle değiştirince "seeking" açık kalıyor, mavi düğme ile ses ayrışıyordu. */
    function seekTo(frac) {
      const el = elem();
      const d = dur();
      if (!el || !d) return;
      el.currentTime = Math.max(0, Math.min(d - 0.05, frac * d));
    }
    seek.addEventListener('pointerdown', () => { seeking = true; });
    seek.addEventListener('input', () => {
      seekTo(Number(seek.value) / 1000);
      const d = dur();
      if (d) tNow.textContent = fmtT((Number(seek.value) / 1000) * d);
      paintFill();
    });
    const endSeek = () => { if (!seeking) return; seeking = false; paintTime(); };
    seek.addEventListener('change', endSeek);
    window.addEventListener('pointerup', endSeek, true);
    window.addEventListener('pointercancel', endSeek, true);
    seek.addEventListener('blur', endSeek);
    /* Sağ tık, sürükle-bırak ya da pencere dışı bırakma "pointerup" getirmeyebilir: "seeking"
       açık kalırsa çalarken çubuk hiç ilerlemiyordu. Düğme basılı değilse hemen bırak. */
    window.addEventListener('pointermove', (ev) => { if (seeking && ev.buttons === 0) endSeek(); }, true);
    ['lostpointercapture', 'contextmenu', 'dragend'].forEach((n) => seek.addEventListener(n, endSeek));
    window.addEventListener('blur', endSeek);
    function paintFill() {
      const f = Number(seek.value) / 1000;
      seek.style.setProperty('--svw-f', String(f));
      /* Görünen dolgu çubuğun kendi zemini değil, uygulamanın kaydırıcı izi
         (pages.css ::-webkit-slider-runnable-track). O iz --p yüzdesini kullanıyor
         ve --p yalnız kullanıcının "input" olayında yazılıyor. Çalarken değer
         koddan değişince mavi kısım yerinde kalıyordu. */
      seek.style.setProperty('--p', (Math.round(f * 10000) / 100) + '%');
    }
    function paintTime() {
      const el = elem();
      if (!el) return;
      const d = dur();
      tDur.textContent = d ? fmtT(d) : '–:––';
      if (!seeking) {
        tNow.textContent = fmtT(el.currentTime);
        seek.value = String(d ? Math.min(1000, Math.round((el.currentTime / d) * 1000)) : 0);
        paintFill();
      }
    }
    // timeupdate saniyede ~4 kez geliyor: çalarken düğme kare kare ilerlesin
    let raf = 0;
    function loop() {
      raf = 0;
      const el = elem();
      if (!el || el.paused || transport.hidden) return;
      paintTime();
      raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    const transport = h('div', { class: 'svw-transport', hidden: '' }, [
      h('div', { class: 'svw-seekrow' }, [tNow, seek, tDur]),
      h('div', { class: 'svw-btnrow' }, [back, play, fwd]),
    ]);
    let wired = null;
    function wireElement() {
      const el = elem();
      if (!el || wired === el) return;
      wired = el;
      ['timeupdate', 'durationchange', 'loadedmetadata', 'seeked'].forEach((e) => el.addEventListener(e, paintTime));
      ['loadedmetadata', 'durationchange', 'playing'].forEach((e) => el.addEventListener(e, resolveDuration));
      ['play', 'pause', 'ended'].forEach((e) => el.addEventListener(e, paintPlay));
      ['play', 'playing', 'seeked'].forEach((e) => el.addEventListener(e, kick));
    }
    document.addEventListener('keydown', (ev) => {
      if (transport.hidden || ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && ev.target !== seek) return;
      if (ev.target && ev.target.isContentEditable) return;
      if (ev.altKey && ev.key === 'ArrowLeft') { jump(-5); ev.preventDefault(); }
      else if (ev.altKey && ev.key === 'ArrowRight') { jump(5); ev.preventDefault(); }
    });

    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      A.loadFile(f);
      curFile = f;
      knownDur = 0;
      // Dosyanın etiketi (ad, sanatçı, kapak, gömülü söz) Çalan Parça'ya (web-host.js)
      if (window.SVWebNowFile) window.SVWebNowFile(f);
      wireElement();
      choose('file');
      fileLoaded = true;
      transport.hidden = false;
      setTimeout(() => { paintPlay(); paintTime(); }, 100);
      setTimeout(resolveDuration, 800);
      kick();
    });
    /* Yedek: olaylar kaçsa da (sekme arka planda, öğe değişti) çalarken çubuk 4 kez/sn yenilenir */
    setInterval(() => {
      const el = elem();
      if (transport.hidden || !el) return;
      if (el !== wired) wireElement();
      if (!el.paused) paintTime();
    }, 250);

    const seg = h('div', { class: 'svw-seg', role: 'group', 'aria-label': L('Ses kaynağı', 'Audio source') }, [
      btn('demo', 'wave', L('Örnek ses', 'Demo'), L('Örnek ses (120 BPM, sessiz)', 'Demo signal (120 BPM, silent)'), () => choose('demo')),
      caps.microphone ? btn('mic', 'mic', L('Mikrofon', 'Microphone'), L('Mikrofonu dinle', 'Listen to the microphone'), () => choose('mic')) : null,
      caps.displayAudio ? btn('share', 'share', L('Sekme sesi', 'Tab audio'), L('Bir sekmenin ya da ekranın sesini paylaş (Chrome/Edge: “Sekme sesini paylaş”)', 'Share a tab or screen with its audio (Chrome/Edge: “Share tab audio”)'), () => choose('share')) : null,
      btn('file', 'music', L('Ses dosyası', 'Audio file'), L('Bilgisayarından bir müzik dosyası seç', 'Pick a music file from this computer'), () => { A.unlock(); fileInput.click(); }),
    ]);
    const head = h('div', { class: 'svw-head' }, [icon('speaker'), h('span', { class: 'svw-title', text: L('Ses', 'Audio') }), dot, label]);
    const dock = h('div', { class: 'svw-dock', role: 'region', 'aria-label': L('Tarayıcı ses kaynağı', 'Browser audio source') }, [head, seg, transport, fileInput]);

    function paint(st) {
      const active = (st && st.active) || [];
      const errs = (st && st.errors) || {};
      const cur = active.includes(S.file) ? 'file' : active.includes(S.share) ? 'share' : active.includes(S.mic) ? 'mic' : 'demo';
      Object.entries(btns).forEach(([id, b]) => { b.classList.toggle('on', id === cur); b.setAttribute('aria-pressed', id === cur ? 'true' : 'false'); });
      dock.classList.toggle('live', cur !== 'demo');
      const err = Object.keys(errs)[0];
      dock.classList.toggle('err', !!err);
      if (err) label.textContent = L('Açılamadı: ', 'Could not open: ') + errText(errs[err]);
      else if (cur === 'file') label.textContent = (st.file && st.file.name) || L('Dosya', 'File');
      else if (cur === 'mic') label.textContent = L('Mikrofon dinleniyor', 'Listening to the microphone');
      else if (cur === 'share') label.textContent = L('Paylaşılan ses', 'Shared audio');
      else label.textContent = L('Örnek ses', 'Demo sound');
      label.title = label.textContent;
      // Dosya yalnız seçiliyken oynatılıyor: başka kaynağa geçince çubuk gizlenir, dosya bekler
      transport.hidden = !(fileLoaded && cur === 'file');
      if (!transport.hidden) { paintPlay(); paintTime(); }
    }
    /* Karşılama ekranı (src/admin/onboarding.js) kaynağı buradan seçer: kullanıcının tıklaması
       içinde çağrılmalı (ses bağlamı, izin penceresi ve dosya seçici hareket ister). */
    function pick(id) {
      if (id === 'file') { A.unlock(); fileInput.click(); return; }
      if (id === 'mic' || id === 'share' || id === 'demo') choose(id);
    }
    window.SVWebDock = { status: paint, pick };
    paint(A.status());
    return dock;
  }

  /* Ses paneli üst çubuktaki ses düğmesinin (#audioChip) açılır penceresi. Sol altta sabit
     dururken dar pencerede sıkışıyor, zaman çizelgesinin şerit başlıklarını ve kitaplığı
     örtüyordu. Düğme masaüstünde Ses ayarlarını açıyor; burada önce bu paneli açıyor,
     panelin altındaki "Ses ayarları" bağlantısı eski yere götürüyor. */
  function attachDock(dock) {
    const chip = document.getElementById('audioChip');
    dock.classList.add('svw-pop');
    dock.hidden = true;
    document.body.appendChild(dock);
    if (!chip) { dock.hidden = false; dock.classList.remove('svw-pop'); return; }
    let pass = false;
    const more = h('button', { type: 'button', class: 'svw-more', on: { click: () => { close(); pass = true; chip.click(); pass = false; } } },
      [icon('sliders'), h('span', { text: L('Ses ayarları', 'Audio settings') })]);
    dock.appendChild(more);
    function place() {
      const r = chip.getBoundingClientRect();
      dock.style.left = Math.max(8, Math.round(r.left)) + 'px';
      dock.style.top = Math.round(r.bottom + 8) + 'px';
    }
    function open() { place(); dock.hidden = false; chip.setAttribute('aria-expanded', 'true'); }
    function close() { dock.hidden = true; chip.setAttribute('aria-expanded', 'false'); }
    chip.setAttribute('aria-haspopup', 'dialog');
    chip.setAttribute('aria-expanded', 'false');
    chip.addEventListener('click', (ev) => {
      if (pass) return;
      ev.stopImmediatePropagation();
      if (dock.hidden) open(); else close();
    }, true);
    document.addEventListener('pointerdown', (ev) => {
      if (dock.hidden || dock.contains(ev.target) || chip.contains(ev.target)) return;
      close();
    }, true);
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !dock.hidden) { close(); chip.focus(); } });
    window.addEventListener('resize', () => { if (!dock.hidden) place(); });
    window.SVWebDock.open = open;
    window.SVWebDock.close = close;

    /* İlk açılış: üst çubuktaki ses düğmesinin bir panel açtığını bilmeyen kişi bulamıyordu.
       Bu tarayıcıda ilk kez açılınca panel kendiliğinden açılır ve kısa bir not gösterir;
       "gösterildi" işareti yazılır, sonraki açılışlarda zorlanmaz. Düğme yeniden açar. */
    const SEEN = 'sv-web:audio-intro';
    let seen = false;
    try { seen = window.localStorage.getItem(SEEN) === '1'; } catch (e) { seen = true; }
    if (!seen) {
      const hint = h('p', { class: 'svw-hint', text: L(
        'Başlamak için bir ses kaynağı seçin ya da bir ses dosyası açın. Bu paneli üstteki ses düğmesinden yeniden açabilirsiniz.',
        'Pick an audio source or open an audio file to start. You can reopen this panel from the audio button at the top.') });
      dock.insertBefore(hint, dock.querySelector('.svw-seg'));
      const done = () => { hint.remove(); };
      try { window.localStorage.setItem(SEEN, '1'); } catch (e) { /* işaret yazılamazsa her açılışta çıkmasın diye aşağıda da açılmaz */ seen = true; }
      if (!seen) {
        // Karşılama ekranı açıksa ses seçimi zaten orada: ikinci bir pencere açılmaz
        setTimeout(() => {
          if (window.SVOnboarding && window.SVOnboarding.isOpen && window.SVOnboarding.isOpen()) { done(); return; }
          place(); open(); chip.classList.add('svw-nudge');
        }, 700);
        chip.addEventListener('click', () => chip.classList.remove('svw-nudge'), true);
        // Kapandıktan sonra not kaybolur; panel normal hâline döner
        new MutationObserver(() => { if (dock.hidden) { done(); chip.classList.remove('svw-nudge'); } }).observe(dock, { attributes: true, attributeFilter: ['hidden'] });
      }
    }
  }

  ready(() => {
    document.documentElement.classList.add('sv-web');
    if (window.SVCaps) {
      window.SVCaps.applyDom(document);
      // Sonradan çizilen öğeler (kartlar) için de
      /* Bir karede tek tarama: ölçü yazıları ve önizleme her karede DOM'a dokunuyor, her
         değişiklikte bütün belgeyi taramak boşa iş. Yalnız öğe eklenince ve karede bir kez. */
      let capsQueued = false;
      new MutationObserver((list) => {
        if (capsQueued || !list.some((m) => m.addedNodes && m.addedNodes.length)) return;
        capsQueued = true;
        requestAnimationFrame(() => { capsQueued = false; window.SVCaps.applyDom(document); });
      }).observe(document.body, { childList: true, subtree: true });
    }
    if (window.SVWebHost.page === 'admin') {
      const dock = buildDock();
      if (dock) attachDock(dock);
    }
  });
})();
