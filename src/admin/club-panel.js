/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KULÜP KİPİ KARTI (Kurulum > Gösteri): sessizlikte karartma ve şarkı bölümleri.
   Bölümü burası hesaplar (hesap: shared/club-mode.js) ve çıkışlara yollar. Kendi
   zamanlayıcısı var: küçültülmüş panelde rAF saniyede bire düşüyor. */
(function () {
  const C = () => window.SVClubMode;
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const NAMES = { none: 'Müzik yok', groove: 'Akan bölüm', breakdown: 'Sakin bölüm', build: 'Yükseliş', drop: 'Drop' };
  const HEARTBEAT = 1000; // ms; çıkışlar MSG_TTL sonunda bölümü unutur
  let sections = null;
  let silence = null;
  let last = 0;
  let sent = null;
  let sentAt = 0;
  let section = { id: 'none', at: 0 };
  let level = -90; // çıkışların duyduğu ses, dB
  let cut = null; // çıkışlardaki kesme kuralının panelin sesindeki eşi: yalnız durum yazısı için
  let dark = false;
  let paintedAt = 0;

  // Çıkışın vuruş yeri: ortak saat varsa o, yoksa panelin tempo motoru
  function grid() {
    const w = window.SVBeatPanel && window.SVBeatPanel.wire ? window.SVBeatPanel.wire() : null;
    if (w) return { bpm: w.bpm, beatAt: w.beatAt - (w.offsetMs || 0) };
    const t = window.SVAutoVJ && window.SVAutoVJ.tempoOf ? window.SVAutoVJ.tempoOf() : null;
    return t && t.bpm > 0 ? { bpm: t.bpm, beatAt: t.lastBeat > 0 ? Date.now() - (performance.now() - t.lastBeat * 1000) : 0 } : { bpm: 0, beatAt: 0 };
  }

  // Çıkış yokken ses de gelmez: "karanlık" denmesin
  let viewers = 0;
  let wanted = false;
  function outputOpen() {
    const c = P().cfg();
    return viewers > 0 || !!(P().visualizerOpen && P().visualizerOpen()) || !!(c.textureShare && c.textureShare.enabled) || !!(c.virtualCamera && c.virtualCamera.enabled);
  }

  function send(m, force) {
    if (!window.api || !window.api.sendClubSection) return;
    const now = Date.now();
    if (!force && sent && sent.id === m.id && now - sentAt < HEARTBEAT) return;
    sent = m;
    sentAt = now;
    window.api.sendClubSection(m);
  }

  function tick() {
    if (!C() || !P() || !P().cfg()) return;
    const cfg = C().normalize(P().cfg().clubMode);
    const now = performance.now() / 1000;
    const dt = now - last;
    last = now;
    const audio = window.SVPreview && window.SVPreview.audioEngine ? window.SVPreview.audioEngine() : null;
    const want = (cfg.sections.enabled || cfg.silence.enabled) && outputOpen();
    if (want !== wanted) {
      wanted = want;
      if (window.SVAdmin && window.SVAdmin.syncPreviewSubscription) window.SVAdmin.syncPreviewSubscription();
    }
    const hear = audio && window.SVPreview.outputFreq && want;
    const freq = hear ? window.SVPreview.outputFreq() : null;
    level = freq ? C().peakDb(freq) : -90;
    if (!cut) cut = new (C().Silence)();
    dark = cut.update(level, now, cfg.silence) && want;
    if (cfg.sections.enabled && hear) {
      if (!sections) { sections = new (C().Sections)(); silence = new (C().Silence)(); }
      const g = grid();
      const quiet = silence.update(level, now, { enabled: true, sec: 1.5, db: cfg.silence.db });
      const m = freq ? C().measure(freq, audio.binHz) : { low: 0, high: 0 };
      const id = sections.update({ low: m.low, high: m.high, silent: quiet, bpm: g.bpm, now, dt });
      if (id !== section.id) section = { id, at: Date.now() };
      send({ id: section.id, at: section.at, bpm: g.bpm, beatAt: g.beatAt });
    } else if (sections) {
      sections = null;
      section = { id: 'none', at: Date.now() };
      send({ id: 'none', at: section.at, bpm: 0, beatAt: 0 }, true);
    }
    if (now - paintedAt > 0.25) { paintedAt = now; paint(cfg); }
  }

  function paint(cfg) {
    const put = (id, text) => { const n = document.getElementById(id); if (n && n.textContent !== text) n.textContent = text; };
    put('clubLevel', Math.round(level) + ' dB');
    put('clubDark', T(!cfg.silence.enabled ? 'Kapalı' : !outputOpen() ? 'Açık çıkış yok' : dark ? 'Müzik yok, çıkışlar karanlık' : 'Müzik var'));
    put('clubSection', T(cfg.sections.enabled ? NAMES[section.id] : 'Kapalı'));
    const n = document.getElementById('clubLive');
    if (n) n.hidden = !dark;
  }

  const row = (label, id) => P().row(T(label), P().el('span', { id, class: 'link-state club-state', text: '' }));
  function panel() {
    const p = P();
    const el = p.el;
    const cfg = p.cfg();
    cfg.clubMode = C().normalize(cfg.clubMode);
    const c = cfg.clubMode;
    const note = (text) => el('div', { class: 'studio-note dim-hint', text: T(text) });
    const nodes = [
      p.toggle(T('Müzik Durunca Çıkışları Karart'), 'clubMode.silence.enabled', { rebuild: true }),
      ...(c.silence.enabled ? [
        p.slider(T('Bekleme (sn)'), 'clubMode.silence.sec', { min: 0.5, max: 30, step: 0.5, noExtend: true }),
        p.slider(T('Sessizlik Eşiği (dB)'), 'clubMode.silence.db', { min: -85, max: -30, step: 1, noExtend: true }),
        row('Şu Anki Ses', 'clubLevel'),
        row('Durum', 'clubDark'),
      ] : []),
      note('Süre dolunca bütün çıkışlar kesilir, ses gelince aynı anda açılır. Karar sesten verilir: Ableton Link ya da MIDI saati sürse de ses yoksa ekran kararır. Boşta Ekran Koruyucu ayrı çalışır. Işık aygıtları (DMX, LED), kayıt ve dışa aktarılan video etkilenmez.'),
      p.toggle(T('Şarkı Bölümlerini İzle'), 'clubMode.sections.enabled', { rebuild: true }),
      ...(c.sections.enabled ? [
        row('Şarkı Bölümü', 'clubSection'),
        p.toggle(T('Sakin Bölümde Sert Efektleri Kapat'), 'clubMode.sections.calm'),
        p.toggle(T('Drop Vurgusu'), 'clubMode.sections.accent', { rebuild: true }),
        ...(c.sections.accent ? [p.slider(T('Vurgu Gücü'), 'clubMode.sections.amount', { min: 0.1, max: 1, step: 0.05, percent: true })] : []),
      ] : []),
      note('Bas çekilince sakin bölüm, bas yokken tizler yükselince yükseliş, bas geri gelince drop sayılır. Sakin bölümde strobe, flaş, glitch ve benzeri görüntü efektleri susar, yükselişte geri gelir; drop\'ta görüntü birkaç vuruş parlar. Bası hiç kesilmeyen parçada bölüm bulunmaz.'),
    ];
    setTimeout(() => paint(c), 0);
    return el('div', { class: 'control-panel' }, nodes);
  }

  // Canlı sayfası: karanlığın nedeni görünsün
  function liveNote() {
    const el = P().el;
    return el('button', {
      id: 'clubLive', class: 'flash-off', type: 'button', hidden: !dark, title: 'Kulüp Kipi ayarını aç', onclick: () => P().goToCard('show', 'clubMode'),
    }, [el('span', { icon: 'moon' }), el('span', { text: 'Müzik yok, çıkışlar karanlık' })]);
  }

  window.addEventListener('load', () => {
    const list = (l) => { viewers = Array.isArray(l) ? l.filter((x) => x && x.kind === 'overlay').length : 0; };
    const count = (s) => list(s && s.clients);
    if (window.api && window.api.onStreamStatus) window.api.onStreamStatus(count);
    if (window.api && window.api.onStreamClients) window.api.onStreamClients(list);
    if (window.api && window.api.streamStatus) Promise.resolve(window.api.streamStatus()).then(count).catch(() => {});
    setInterval(() => { try { tick(); } catch (e) { console.warn('[kulüp]', e && e.message); } }, 33);
  });
  window.SVClubPanel = { panel, liveNote, wantsAudio: () => wanted, section: () => section.id };
})();
