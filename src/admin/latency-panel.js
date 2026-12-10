/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GECİKME TESTİ kartı (Ses kategorisi). Hesap saf modülde
   (src/shared/latency-probe.js); burada akış, düğmeler ve sonuç kutucukları.

   Kendiliğinden hiçbir şey çalışmaz: kullanıcı "Testi Başlat"a basana kadar ne
   ses çalınır ne kare dinlenir. Test bitince önizleme aboneliği panelin
   kendi kuralına döner (SVAdmin.syncPreviewSubscription).

   Kareler görselleştiriciye giden AYNI karelerdir (window.api.onNativeAudio):
   masaüstünde ana süreç, tarayıcıda web-host aynı kareyi panele de yollar. */
(function () {
  const P = () => window.SVPanel;
  const L = () => window.SVLatencyProbe;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  const TRIES = 10;
  const FIRST_FRAME_WAIT = 3000; // yakalama yeni açılıyorsa ilk kare
  const GAP_MS = 380;            // tıklar arası sessizlik (taban ölçümü)
  const BASE_MS = 300;           // eşik için tık öncesi pencere
  const TIMEOUT_MS = 1000;       // bu sürede başlangıç yoksa "algılanmadı"

  let listening = false;
  let frames = [];               // { t, energy, sr }
  let running = false;
  let lastResult = null;
  let lastSourceLabel = '';

  function audioCtor() {
    return typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext || null) : null;
  }
  function isWeb() { return !!(window.SV_CAPS && window.SV_CAPS.web); }

  // Kare dinleyicisi bir kez kurulur; test sürmüyorken hiçbir şey biriktirmez
  function ensureListener() {
    if (listening || !window.api || typeof window.api.onNativeAudio !== 'function') return listening;
    window.api.onNativeAudio((f) => {
      if (!running || !f || !f.freq) return;
      const sr = Number(f.sampleRate) > 0 ? Number(f.sampleRate) : 48000;
      frames.push({ t: performance.now(), energy: L().bandEnergy(f.freq, sr), sr });
      if (frames.length > 2000) frames.splice(0, frames.length - 1500);
    });
    if (typeof window.api.onAudioSourceStatus === 'function') {
      window.api.onAudioSourceStatus((s) => { if (s && s.type === 'started') lastSourceLabel = String(s.device || ''); });
    }
    listening = true;
    return true;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Kare süreleri (rAF): yenileme hızı ve çizim gecikmesi için
  function measureFrames(ms) {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame !== 'function') { resolve(L().frameStats([])); return; }
      const stamps = [];
      const end = performance.now() + ms;
      const step = (ts) => {
        stamps.push(ts);
        if (performance.now() < end) requestAnimationFrame(step);
        else resolve(L().frameStats(stamps));
      };
      requestAnimationFrame(step);
    });
  }

  /* Seçili giriş: kaynak adları ve mikrofon olup olmadığı. Demo ya da boş
     liste tık testine uygun değil (kare sesten değil, sentetik). */
  async function describeSource() {
    const cfg = P().cfg();
    const list = (cfg.audio && Array.isArray(cfg.audio.sources) ? cfg.audio.sources : []).filter((x) => typeof x === 'string' || (x && typeof x === 'object'));
    const names = list.map((x) => (typeof x === 'string' ? x : (x.label || x.match || 'app')));
    let real = names.filter((n) => n !== 'demo');
    /* Tarayıcıda 'default' (sistem çıkışı) yok, örnek sese düşer: gerçek kaynak
       yalnız açık olanlar (mikrofon, paylaşım, dosya). */
    if (isWeb()) {
      const eng = window.SVWebAudioEngine;
      const st = eng && typeof eng.status === 'function' ? eng.status() : null;
      real = st && Array.isArray(st.active) ? st.active.slice() : [];
    }
    let devices = [];
    try { devices = (await window.api.getOutputDevices()) || []; } catch (e) { devices = []; }
    const mic = real.some((n) => devices.some((d) => d && d.name === n && d.kind === 'input'));
    return { names: real, mic, demoOnly: real.length === 0 };
  }

  function restoreSubscription() {
    if (window.SVAdmin && typeof window.SVAdmin.syncPreviewSubscription === 'function') window.SVAdmin.syncPreviewSubscription();
  }

  async function waitFirstFrame() {
    const end = performance.now() + FIRST_FRAME_WAIT;
    while (performance.now() < end) {
      if (frames.length) return true;
      await sleep(30);
    }
    return frames.length > 0;
  }

  // Tek tık: dönen ms (çıkıştan kareye) ya da null (algılanmadı)
  async function oneClick(ctx, buf) {
    await sleep(GAP_MS);
    const now = performance.now();
    const base = frames.filter((f) => f.t >= now - BASE_MS).map((f) => f.energy);
    const thr = L().onsetThreshold(base);
    if (thr == null) return { ms: null, reason: 'frames' };
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const when = ctx.currentTime + 0.06;
    const from = performance.now();
    src.start(when);
    let ts = null;
    try { ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null; } catch (e) { ts = null; }
    const tOut = L().outputTime(when, {
      timestamp: ts, now: performance.now(), currentTime: ctx.currentTime,
      outputLatency: ctx.outputLatency, baseLatency: ctx.baseLatency,
    });
    /* Tık çıkış aygıtına çıkış gecikmesi kadar önce verilir; ondan önceki
       sıçrama tık olamaz (müzik, gürültü). Loopback onu bu anda görebilir. */
    const outMs = ((Number(ctx.outputLatency) || 0) + (Number(ctx.baseLatency) || 0)) * 1000;
    const earliest = Math.max(from, tOut - outMs - 10);
    while (performance.now() < tOut + TIMEOUT_MS) {
      const hit = L().detectOnset(frames, thr, earliest);
      if (hit != null) return { ms: hit - tOut };
      await sleep(5);
    }
    return { ms: null, reason: 'timeout' };
  }

  async function run(view) {
    if (running) return;
    const AC = audioCtor();
    if (!AC || !L()) { view.status(tr('Bu ortamda ses çalınamıyor; tık testi kullanılamaz.'), 'err'); return; }
    if (!ensureListener()) { view.status(tr('Ses kareleri bu ortamda okunamıyor.'), 'err'); return; }
    const source = await describeSource();
    if (source.demoOnly) { view.status(tr('Önce Ses Kaynakları\'ndan gerçek bir kaynak seçin (sistem sesi ya da mikrofon). Örnek ses ile ölçülemez.'), 'warn'); return; }
    running = true;
    frames = [];
    view.busy(true);
    view.status(tr('Ses kareleri bekleniyor…'));
    let ctx = null;
    try {
      if (window.api.subscribePreview) window.api.subscribePreview(true);
      const frameP = measureFrames(1000);
      if (!(await waitFirstFrame())) {
        view.status(tr('Ses karesi gelmiyor. Seçili kaynağın çalıştığını denetleyin.'), 'err');
        return;
      }
      ctx = new AC({ latencyHint: 'interactive' });
      if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { /* kullanıcı hareketi içinde */ } }
      const sr = frames[frames.length - 1].sr;
      const buf = ctx.createBuffer(1, L().makeClick(ctx.sampleRate).length, ctx.sampleRate);
      buf.copyToChannel(L().makeClick(ctx.sampleRate), 0);
      const frame = await frameP;
      const values = [];
      let misses = 0;
      for (let i = 0; i < TRIES; i++) {
        view.status(tr('Tık testi') + ': ' + (i + 1) + '/' + TRIES);
        const r = await oneClick(ctx, buf);
        if (r.ms != null) values.push(r.ms); else misses++;
      }
      const cfg = P().cfg();
      let baseLatency = null;
      if (isWeb()) {
        const eng = window.SVWebAudioEngine;
        const c = eng && typeof eng.context === 'function' ? eng.context() : null;
        baseLatency = c && typeof c.baseLatency === 'number' ? c.baseLatency : null;
      }
      const bd = L().breakdown({
        kind: isWeb() ? 'web' : 'desktop',
        sampleRate: sr,
        smoothing: cfg.audio ? cfg.audio.smoothing : 0,
        frameMs: frame.frameMs,
        baseLatency,
      });
      const outLat = ((Number(ctx.outputLatency) || 0) + (Number(ctx.baseLatency) || 0)) * 1000;
      lastResult = {
        source: source.names.join(' + ') || lastSourceLabel,
        mic: source.mic,
        platform: isWeb() ? 'web' : (navigator.platform || ''),
        sampleRate: sr,
        frame,
        breakdown: bd,
        output: outLat || null,
        click: L().summarize(values),
        tries: TRIES,
        misses,
      };
      view.result(lastResult);
      if (!values.length) {
        const selfExcluded = /hariç|without this app/i.test(lastSourceLabel);
        view.status(tr('Tık algılanamadı. Ses açık mı, doğru çıkış mı seçili?') + ' '
          + (selfExcluded ? tr('Seçili sistem sesi bu uygulamanın sesini hariç tutuyor; tık duyulamaz. Mikrofonla deneyin ya da Ses Kaynakları\'ndaki "Kendi Sesini Sistem Sesinden Hariç Tut" ayarını geçici olarak kapatın.') : ''), 'warn');
      } else if (misses) {
        view.status(tr('Bazı tıklar algılanamadı; sonuç algılananlardan.'), 'warn');
      } else {
        view.status(tr('Test tamamlandı.'), 'ok');
      }
    } catch (e) {
      view.status(tr('Test yarıda kaldı') + ': ' + String((e && e.message) || e), 'err');
    } finally {
      running = false;
      frames = [];
      if (ctx) { try { await ctx.close(); } catch (e) { /* */ } }
      restoreSubscription();
      view.busy(false);
    }
  }

  const fmt = (v) => (v == null || !Number.isFinite(v) ? '–' : (Math.round(v * 10) / 10).toFixed(1) + ' ms');

  function panel() {
    const el = P().el;
    const root = el('div', { class: 'latency-panel' });
    if (!audioCtor()) {
      root.appendChild(el('div', { class: 'studio-note dim-hint', text: tr('Bu ortamda ses çalınamıyor; tık testi kullanılamaz.') }));
      return root;
    }
    const statusEl = el('div', { class: 'studio-note dim-hint', text: tr('Test kapalı. Başlatınca 10 kısa tık çalınır; müziği duraklatıp sesi duyulur bir düzeye getirin.') });
    const startBtn = el('button', { class: 'btn small', type: 'button', icon: 'wave', text: tr('Testi Başlat') });
    const copyBtn = el('button', { class: 'btn small', type: 'button', text: tr('Sonucu Kopyala'), disabled: true });
    const grid = el('div', { class: 'br-grid', style: 'margin-top:10px;' });
    const notes = el('div', { class: 'studio-note dim-hint', style: 'margin-top:8px;' });

    const tile = (label, value, note, tone) => el('div', { class: 'br-tile' + (tone ? ' ' + tone : '') }, [
      el('div', { class: 'br-tile-k', text: label }),
      el('div', { class: 'br-tile-v', text: value }),
      el('div', { class: 'br-tile-n', text: note || '' }),
    ]);

    const view = {
      status(text, kind) {
        statusEl.textContent = text;
        statusEl.style.color = kind === 'err' ? 'var(--danger-text)' : kind === 'warn' ? 'var(--warn-text, var(--warn))' : kind === 'ok' ? 'var(--ok)' : '';
      },
      busy(on) { startBtn.disabled = !!on; },
      result(r) {
        grid.textContent = '';
        const c = r.click;
        grid.appendChild(tile(tr('Tık testi · ortanca'), fmt(c.median), c.n + '/' + r.tries + ' ' + tr('algılandı'), c.n ? 'ok' : 'warn'));
        grid.appendChild(tile(tr('En az'), fmt(c.min)));
        grid.appendChild(tile(tr('En çok'), fmt(c.max)));
        for (const it of r.breakdown.items) grid.appendChild(tile(tr(L().LABELS[it.key] || it.key), fmt(it.ms), it.estimate ? tr('tahmin') : ''));
        grid.appendChild(tile(tr('Toplam (döküm)'), fmt(r.breakdown.total), tr('yakalama + çözümleme + çizim')));
        if (r.output) grid.appendChild(tile(tr('Çıkış gecikmesi (tık)'), fmt(r.output)));
        if (r.frame && r.frame.hz) grid.appendChild(tile(tr('Yenileme hızı'), Math.round(r.frame.hz) + ' Hz', fmt(r.frame.frameMs)));
        const lines = [];
        lines.push(tr('Tık testi, tıkın hoparlörden çıktığı andan görselleştiricinin aynı ses karesini aldığı ana kadar geçen süredir. Yumuşatma ve çizim bunun üstüne eklenir.'));
        if (r.mic) lines.push(tr('Mikrofonla ölçüldü: hoparlörden mikrofona sesin yolu da içinde.'));
        if (!isWeb()) lines.push(tr('Aygıt tamponu yakalama geri çağrısının boyutu; işletim sisteminin paylaşımlı kip tamponu buna eklenebilir ve tık testinde ölçülür.'));
        notes.textContent = lines.join(' ');
        copyBtn.disabled = false;
      },
    };

    startBtn.addEventListener('click', () => { run(view); });
    copyBtn.addEventListener('click', async () => {
      if (!lastResult) return;
      const text = L().formatReport(lastResult, tr);
      let ok = false;
      try { ok = window.api && window.api.copyToClipboard ? await window.api.copyToClipboard(text) : false; } catch (e) { ok = false; }
      if (ok === false && navigator.clipboard) { try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; } }
      if (P().toast) P().toast(ok !== false ? tr('Sonuç panoya kopyalandı.') : tr('Panoya kopyalanamadı.'), ok !== false ? 'ok' : 'err');
    });

    root.appendChild(el('div', { class: 'ctrl', style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [startBtn, copyBtn]));
    root.appendChild(statusEl);
    root.appendChild(grid);
    root.appendChild(notes);
    if (lastResult) view.result(lastResult);
    return root;
  }

  window.SVLatencyPanel = { panel };
})();
