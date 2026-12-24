/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* VURUŞ SAATİ PANELİ. Ortak saatin (shared/beat-clock.js) sahibi panel: ses
   motorunun vuruşları, MIDI saati ve Link burada birleşir. Sonuç tempo motorunu
   (Otomatik VJ, tetikleyiciler, OSC çıkışı), önizlemeyi ve çıkış pencerelerini sürer.

   Pencerelere yalnız çıpa gider: değişince hemen, değişmese de saniyede bir (sonradan
   açılan pencere ve web sayfası da alsın). */
(function () {
  const P = () => window.SVPanel;
  const B = () => window.SVBeatClock;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const NUDGE_MS = 10;
  const HEARTBEAT = 1; // s
  const SOURCE_TEXT = { audio: 'Ses Analizi', link: 'Ableton Link', midi: 'MIDI Saati', dj: 'DJ Ağı', manual: 'Elle' };

  let clock = null;
  let opt = null;
  let sent; // son yollanan ileti (undefined = henüz hiç)
  let sentAt = -99;
  let remote = null; // yedek izlerken birincilin ızgarası
  let lastLock = null;
  let rerenderTimer = 0;
  let paintKey = '';

  const nowSec = () => performance.now() / 1000;
  const wallOf = (sec) => Date.now() - (nowSec() - sec) * 1000;
  function ready() {
    if (!clock) clock = new (B().Clock)();
    return clock;
  }
  const mod = (a, n) => ((a % n) + n) % n;

  /* Tempo motorundan hemen önce, her karede. `watching`: yedek, birincili izliyor;
     vuruşlar birincilin ızgarasından (autovj.js followGrid), burası karışmaz. */
  function frame(tempo, now, cfg, watching) {
    const c = ready();
    const vj = cfg.autovj || {};
    opt = B().options(cfg.tempoSync);
    c.configure({ source: opt.source, range: opt.range, beatsPerBar: vj.beatsPerBar || 4 });
    const range = opt.range;
    tempo.fold = range === B().DEFAULT_RANGE ? null : (b) => B().foldTo(b, range);
    /* BPM kilidi kaydırıcıdan, sahneden ya da telefondan değişti: vurularak kurulan
       ızgara eski tempoda kalmasın. Bilerek kilitlenen ızgara değişmez. */
    const lock = Number(vj.bpmLock) || 0;
    if (lastLock != null && lock !== lastLock && !c.locked) c.release();
    lastLock = lock;

    const g = c.tick(now);
    const mine = tempo.ext && tempo.ext.count != null;
    if (!watching && g && g.source !== 'audio') {
      tempo.follow({ bpm: g.bpm, beatAt: g.beatAt, bar: mod(g.count, g.beatsPerBar), beatsPerBar: g.beatsPerBar, confidence: g.confidence, count: g.count }, now, 0.5);
    } else if (mine) {
      tempo.unfollow();
    }
    broadcast(now, watching);
    paint(now);
  }
  // Motorun kendi duyduğu vuruş: dış kaynak izlenirken de ses ızgarası sıcak kalır
  function heard(tempo, now) {
    if (tempo.heard && tempo.ownBpm > 0) ready().heard(now, tempo.ownBpm, tempo.ownConfidence);
  }

  function wire() {
    return clock && opt ? B().wire(clock.out, wallOf, opt) : null;
  }
  function broadcast(now, watching) {
    if (!window.api || !window.api.sendBeatClock) return;
    const w = watching ? remote : wire();
    if (sent !== undefined && B().sameWire(sent, w, Date.now()) && (!w || now - sentAt < HEARTBEAT)) return;
    sent = w;
    sentAt = now;
    window.api.sendBeatClock(w);
  }
  // Yedek: birincilin ortak saati (beatAt bu makinenin saatine çevrilmiş)
  function follow(w) { remote = B().cleanWire(w); }

  /* Önizleme ve deste için şu anki yer. Çıkışın gecikme telafisi burada uygulanmaz:
     o, projektörün gecikmesi içindir, panelin ekranı için değil. */
  function sample(any) {
    const g = clock && clock.out;
    if (!g || (!any && g.source === 'audio' && !(opt && opt.audioVisuals))) return null;
    return B().sample(g, nowSec());
  }

  function setLock(v) {
    const p = P();
    const cfg = p.cfg();
    cfg.autovj = cfg.autovj || {};
    if ((Number(cfg.autovj.bpmLock) || 0) === v) return;
    cfg.autovj.bpmLock = v;
    lastLock = v;
    p.push(true);
    // Vurma sürerken panel yeniden kurulmasın: basılan düğme yerinden kalkardı
    clearTimeout(rerenderTimer);
    rerenderTimer = setTimeout(() => P().rerender(), 1200);
  }

  /* Düğme, MIDI, OSC, klavye, telefon ve web kumandası aynı yoldan. */
  function act(name, value) {
    const c = ready();
    const t = nowSec();
    let r = false;
    if (name === 'beatTap') {
      const bpm = c.tap(t);
      if (bpm > 0 && c.hold) setLock(Math.round(bpm));
      r = bpm;
    } else if (name === 'beatOne') r = c.one(t);
    else if (name === 'beatBack') r = c.nudge(-NUDGE_MS, t);
    else if (name === 'beatForward') r = c.nudge(NUDGE_MS, t);
    else if (name === 'beatNudge') r = c.nudge(Number(value), t);
    else if (name === 'beatDouble' || name === 'beatHalf') {
      r = c.scale(name === 'beatDouble' ? 2 : 0.5, t);
      if (r && c.hold && lastLock > 0) setLock(Math.round(c.hold.bpm));
    } else if (name === 'beatLock') r = c.lock(typeof value === 'boolean' ? value : undefined, t);
    else if (name === 'beatRelease') { c.release(); setLock(0); r = true; }
    paintKey = '';
    paint(t);
    return r;
  }

  // ---- arayüz ----
  function stateText(s) {
    if (!s.bpm) return s.waiting ? T('Kaynak bekleniyor…') : T('Vuruş bekleniyor…');
    const parts = [T(s.locked ? 'Kilitli' : SOURCE_TEXT[s.source] || 'Elle')];
    if (s.coasting) parts.push(T('kaynak kesildi, sürüyor'));
    if (s.source === 'link') parts.push(T('Eş') + ': ' + s.peers);
    return parts.join(' · ');
  }
  function paint(now) {
    const strips = document.getElementsByClassName('bc-strip');
    if (!strips.length || !clock) return;
    const s = clock.state(now);
    const n = s.at ? s.at.beatsPerBar : clock.beatsPerBar;
    const bpm = s.bpm ? s.bpm.toFixed(1) + ' BPM' : '— BPM';
    const text = stateText(s);
    const key = [strips.length, s.at ? s.at.beat : 0, n, bpm, text, s.locked, s.held].join('|');
    if (key === paintKey) return;
    paintKey = key;
    for (const root of strips) {
      const dots = root.querySelector('.bc-dots');
      while (dots.childNodes.length > n) dots.removeChild(dots.lastChild);
      while (dots.childNodes.length < n) dots.appendChild(document.createElement('i'));
      for (let i = 0; i < n; i++) dots.childNodes[i].className = (s.at && i === s.at.beat - 1 ? 'on' : '') + (i === 0 ? ' one' : '');
      const st = root.querySelector('.bc-state');
      if (st.textContent !== text) st.textContent = text;
      const b = root.querySelector('.bc-bpm');
      if (b && b.textContent !== bpm) b.textContent = bpm;
      const lk = root.querySelector('.bc-lock');
      lk.classList.toggle('act', s.locked);
      lk.setAttribute('aria-pressed', s.locked ? 'true' : 'false');
      root.querySelector('.bc-free').disabled = !s.held && !(lastLock > 0);
    }
  }

  function btn(cls, text, title, action, icon) {
    return P().el('button', {
      class: 'btn small ' + cls, type: 'button', text: text || undefined, icon: icon || undefined,
      title: T(title), 'aria-label': T(title), onclick: () => act(action),
    });
  }
  /* full: dokunma düğmesi ve büyük BPM de içinde (Tempo Eşleme kartı). Otomatik VJ
     kartında ikisi zaten var. */
  function strip(full) {
    const el = P().el;
    paintKey = '';
    const node = el('div', { class: 'bc-strip' + (full ? ' full' : ''), role: 'group', 'aria-label': T('Vuruş Saati') }, [
      el('div', { class: 'bc-head' }, [
        el('span', { class: 'bc-dots', 'aria-hidden': 'true' }),
        full ? el('span', { class: 'bc-bpm', text: '— BPM' }) : null,
        el('span', { class: 'bc-state', text: '' }),
      ].filter(Boolean)),
      el('div', { class: 'bc-row' }, [
        btn('', '', 'Vuruşu 10 ms geri kaydır', 'beatBack', 'minus'),
        btn('', '', 'Vuruşu 10 ms öne kaydır', 'beatForward', 'plus'),
        btn('', '÷2', 'Tempoyu yarıya indir', 'beatHalf'),
        btn('', '×2', 'Tempoyu ikiye katla', 'beatDouble'),
        btn('bc-one', '1', 'Şu an ölçünün ilk vuruşu', 'beatOne'),
      ]),
      el('div', { class: 'bc-row bc-wide' }, [
        full ? btn('bc-tap', 'Tempoya Vur', 'Ritimle birkaç kez basın; ilk basış ölçünün başı olur', 'beatTap', 'hand') : null,
        btn('bc-lock', 'Kilit', 'Tempoyu ve vuruşun yerini dondur: müzik ya da dış kaynak değiştirmesin', 'beatLock', 'lock'),
        btn('bc-free', 'Serbest Bırak', 'Elle verilen tempoyu bırak; seçili kaynağa ya da müziğe dön', 'beatRelease', 'reset'),
      ].filter(Boolean)),
    ]);
    setTimeout(() => { paintKey = ''; paint(nowSec()); }, 0);
    return node;
  }

  function settings(cfg) {
    const p = P();
    const ts = cfg.tempoSync;
    const sel = p.el('select', { onchange: (e) => { ts.range = e.target.value; p.push(true); } });
    Object.keys(B().RANGES).forEach((k) => {
      const o = p.el('option', { value: k, text: k.replace('-', '–') + ' BPM' });
      if (B().options(ts).range === k) o.selected = true;
      sel.appendChild(o);
    });
    const ms = (v) => (v > 0 ? '+' : '') + Math.round(v) + ' ms';
    return [
      p.row(T('BPM Aralığı'), sel),
      p.slider(T('Gecikme Telafisi'), 'tempoSync.offsetMs', { min: -300, max: 300, step: 5, noExtend: true, fmt: ms }),
      ts.source === 'link' ? p.slider(T('Link Ek Telafisi'), 'tempoSync.linkOffsetMs', { min: -300, max: 300, step: 5, noExtend: true, fmt: ms }) : null,
      p.toggle(T('Sesten Bulunan Vuruş Görselleri Sürsün'), 'tempoSync.audioVisuals'),
      p.toggle(T('Klip Destesi Bu Saati İzlesin'), 'tempoSync.deckFollow'),
      p.el('div', { class: 'note', text: T('Kaydırma, ×2, ÷2, 1 ve Kilit yalnız uygulamanın kendi saatini değiştirir; dış kaynağa hiçbir şey yazılmaz. Gecikme telafisinde artı değer görseli öne alır: projektör ya da LED işlemcisi geç gösteriyorsa kullanın.') }),
    ].filter(Boolean);
  }

  window.SVBeatPanel = {
    frame, heard, wire, follow, sample, act, strip, settings,
    external: (source, grid, ttl) => ready().external(source, grid, nowSec(), ttl),
    lost: (source) => ready().lost(source, nowSec()),
    beatsPerBar: () => ready().beatsPerBar,
    state: () => ready().state(nowSec()),
  };
})();
