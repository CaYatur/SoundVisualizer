/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GECİKME TESTİ kartı (Ses kategorisi). Hesap saf modülde
   (src/shared/latency-probe.js); burada aygıt seçimi, akış, düğmeler ve
   sonuç kutucukları.

   Kendiliğinden hiçbir şey çalışmaz: kullanıcı aygıtları seçip "Testi Başlat"a
   basana kadar ne ses çalınır ne kare dinlenir.

   Aygıtlar SADECE bu test içindir. Masaüstünde test boyunca ana süreç
   yakalamayı seçilen aygıta alır (latency:session, main/latency-session.js);
   ayardaki kaynaklar ve "kendi sesini hariç tut" olduğu gibi kalır, test
   bitince (başarı, hata, iptal, pencere kapanması) yakalama ayardaki haline
   döner.

   Üç kip:
     loopback  tık seçilen HOPARLÖRDEN çalınır, aynı hoparlörün loopback'inden
               yakalanır. Çıkışı Windows varsayılanına bırakmayız: tık
               seçilen uca (AudioContext sinkId) gider, yakalama o ucun adıyla
               açılır, hiçbir aşamada varsayılana düşülmez.
     mic       tık seçilen hoparlörden çalınır, seçilen MİKROFONDAN yakalanır
               (havadan gidiş-geliş). Önce hoparlörün loopback'iyle çıkış kısmı
               ölçülür, giriş tarafı farktan tahmin edilir.
     soft      ses çalmadan: yakalama akışının bildirdiği tampon ve gecikme.
   Tarayıcıda (web) aygıt seçimi yok: mevcut açık kaynak ölçülür. */
(function () {
  const P = () => window.SVPanel;
  const L = () => window.SVLatencyProbe;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  /* Süreler tek nesnede: sınama kısaltabilir (_t). Gerçek kullanımda sabit. */
  const T = {
    TRIES: 10,
    CAL_TRIES: 5,           // mikrofon kipinde hoparlör (loopback) ön ölçümü
    FIRST_FRAME_WAIT: 3000, // yakalama yeni açılıyorsa ilk kare
    GAP_MS: 380,            // tıklar arası sessizlik (taban ölçümü)
    BASE_MS: 300,           // eşik için tık öncesi pencere
    TIMEOUT_MS: 1000,       // bu sürede başlangıç yoksa "algılanmadı"
    PREROLL_MS: 800,        // mikrofon sessiz mi diye bakılan süre
    SOFT_MS: 1500,          // yalnız yazılım kipinde kare toplama süresi
  };
  const STORE_KEY = 'sv-latency-test';

  let listening = false;
  let frames = [];               // { t, energy, sr, silent, delivery }
  let running = false;
  let cancelled = false;
  let lastResult = null;
  let lastSourceLabel = '';

  function audioCtor() {
    return typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext || null) : null;
  }
  function isWeb() { return !!(window.SV_CAPS && window.SV_CAPS.web); }
  const hasSession = () => !!(window.api && typeof window.api.latencySession === 'function');

  // Son seçim: yalnız bu test için, ayarlara yazılmaz
  function loadSel() {
    try {
      const j = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}');
      return { mode: ['loopback', 'mic', 'soft'].includes(j.mode) ? j.mode : 'loopback', output: String(j.output || ''), mic: String(j.mic || '') };
    } catch (e) { return { mode: 'loopback', output: '', mic: '' }; }
  }
  function saveSel(sel) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(sel)); } catch (e) { /* kalıcı depo yok */ }
  }

  // Kare dinleyicisi bir kez kurulur; test sürmüyorken hiçbir şey biriktirmez
  function ensureListener() {
    if (listening || !window.api || typeof window.api.onNativeAudio !== 'function') return listening;
    window.api.onNativeAudio((f) => {
      if (!running || !f || !f.freq) return;
      const sr = Number(f.sampleRate) > 0 ? Number(f.sampleRate) : 48000;
      frames.push({
        t: performance.now(), energy: L().bandEnergy(f.freq, sr), sr,
        silent: L().isSilentFrame(f.freq, f.time),
        delivery: Number(f.mainAt) > 0 ? Date.now() - Number(f.mainAt) : null,
      });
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

  function restoreSubscription() {
    if (window.SVAdmin && typeof window.SVAdmin.syncPreviewSubscription === 'function') window.SVAdmin.syncPreviewSubscription();
  }

  async function waitFirstFrame() {
    const end = performance.now() + T.FIRST_FRAME_WAIT;
    while (performance.now() < end) {
      if (cancelled) return false;
      if (frames.length) return true;
      await sleep(30);
    }
    return frames.length > 0;
  }

  /* Test oturumu: yakalamayı seçilen aygıta alır, yenisi başlayana kadar
     bekler (ilk tıktan önce: yeniden kurma süresi ölçüme karışmaz). */
  async function captureTo(name) {
    const r = await window.api.latencySession(true, [name]);
    frames = [];
    if (!r || !r.ok) throw new Error(tr('Yakalama seçilen aygıta alınamadı.'));
    if (!r.ready) throw new Error(tr('Seçilen aygıttan yakalama başlamadı. Aygıt kullanılabilir mi?'));
  }
  async function endSession() {
    try { if (hasSession()) await window.api.latencySession(false, []); } catch (e) { /* ana süreç kiranın süresini zaten bitirir */ }
  }

  /* Seçilen hoparlöre bağlı ses bağlamı. Tık Windows varsayılanına değil
     bu uca gider; tarayıcıdaki karşılığı bulunamazsa test BAŞLAMAZ (yanlış
     aygıttan çalan tık hiç algılanmazdı). */
  async function openContext(out) {
    const AC = audioCtor();
    let sinkId = '';
    if (out && !isWeb()) {
      let list = [];
      try { list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput'); } catch (e) { list = []; }
      sinkId = L().matchSink(out.name, !!out.isDefault, list);
      if (sinkId == null) throw new Error(tr('Seçilen hoparlör tarayıcının aygıt listesinde bulunamadı; tık doğru aygıttan çalınamaz.') + ' (' + out.name + ')');
    }
    const ctx = sinkId ? new AC({ latencyHint: 'interactive', sinkId }) : new AC({ latencyHint: 'interactive' });
    // Bağlam seçilen uca açılmadıysa bir kez daha dene; olmadıysa test başlamaz
    if (sinkId && typeof ctx.sinkId === 'string' && ctx.sinkId !== sinkId) {
      try { await ctx.setSinkId(sinkId); } catch (e) { /* aşağıda doğrulanır */ }
      if (ctx.sinkId !== sinkId) {
        try { await ctx.close(); } catch (e) { /* */ }
        throw new Error(tr('Tık seçilen hoparlöre yönlendirilemedi.') + ' (' + out.name + ')');
      }
    }
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { /* kullanıcı hareketi içinde */ } }
    return ctx;
  }

  // Tek tık: dönen ms (çıkıştan kareye) ya da null (algılanmadı)
  async function oneClick(ctx, buf) {
    await sleep(T.GAP_MS);
    const now = performance.now();
    const base = frames.filter((f) => f.t >= now - T.BASE_MS).map((f) => f.energy);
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
    while (performance.now() < tOut + T.TIMEOUT_MS) {
      if (cancelled) return { ms: null, reason: 'cancel' };
      const hit = L().detectOnset(frames, thr, earliest);
      if (hit != null) return { ms: hit - tOut };
      await sleep(5);
    }
    return { ms: null, reason: 'timeout' };
  }

  async function clickPass(ctx, buf, n, view, label) {
    const values = [];
    let misses = 0;
    for (let i = 0; i < n; i++) {
      if (cancelled) break;
      view.status(label + ': ' + (i + 1) + '/' + n);
      const r = await oneClick(ctx, buf);
      if (r.ms != null) values.push(r.ms); else if (r.reason !== 'cancel') misses++;
    }
    return { values, misses };
  }

  function makeBuf(ctx) {
    const click = L().makeClick(ctx.sampleRate);
    const buf = ctx.createBuffer(1, click.length, ctx.sampleRate);
    buf.copyToChannel(click, 0);
    return buf;
  }

  // Masaüstü aygıt listesi: { outputs, inputs }
  async function listDevices() {
    let all = [];
    try { all = (await window.api.getOutputDevices()) || []; } catch (e) { all = []; }
    return {
      outputs: all.filter((d) => d && d.kind === 'output' && d.name),
      inputs: all.filter((d) => d && d.kind === 'input' && d.name && !d.loopback),
    };
  }

  function baseResult(extra) {
    return Object.assign({ platform: isWeb() ? 'web' : (navigator.platform || ''), tries: T.TRIES }, extra);
  }

  async function runDesktop(view, sel, dev) {
    const out = dev.outputs.find((d) => d.name === sel.output) || null;
    const mic = dev.inputs.find((d) => d.name === sel.mic) || null;
    if (sel.mode !== 'soft' && !out) { view.status(tr('Önce bir hoparlör seçin.'), 'warn'); return; }
    if (sel.mode !== 'loopback' && !mic) { view.status(tr('Önce bir mikrofon seçin.'), 'warn'); return; }
    if (sel.mode === 'loopback' && !out.loopback) { view.status(tr('Bu hoparlörün sesi bu sistemde yakalanamıyor (loopback yok). Mikrofon kipini deneyin.'), 'err'); return; }
    ensureListener();
    if (window.api.subscribePreview) window.api.subscribePreview(true);
    const frameP = measureFrames(1000);
    view.status(tr('Ses kareleri bekleniyor…'));

    if (sel.mode === 'soft') {
      await captureTo(mic.name);
      if (!(await waitFirstFrame())) throw new Error(tr('Ses karesi gelmiyor. Seçili kaynağın çalıştığını denetleyin.'));
      await sleep(T.SOFT_MS);
      if (L().isSilentInput(frames)) { view.status(tr('Mikrofon sessiz görünüyor (tüm örnekler sıfır): mikrofon kapalı olabilir ya da Windows Gizlilik ayarlarında (Ayarlar → Gizlilik → Mikrofon) uygulamalara erişim kapalı olabilir.'), 'err'); return; }
      let infos = [];
      try { infos = (await window.api.latencyStreamInfo()) || []; } catch (e) { infos = []; }
      const info = infos.find((x) => x.device === mic.name) || infos[0] || null;
      const delivery = L().median(frames.map((f) => f.delivery).filter((v) => v != null));
      const soft = L().softwareEstimate({
        sampleRate: info && info.sampleRate, bufferFrames: info && info.bufferFrames, latencyFrames: info && info.latencyFrames, deliveryMs: delivery,
      });
      const frame = await frameP;
      lastResult = baseResult({ source: mic.name, mic: true, sampleRate: soft.sampleRate, frame, software: soft, soft: true });
      view.result(lastResult);
      view.status(tr('Tahmin hazır. Ses çalınmadı; mikrofon donanımı (ADC) hariç.'), 'ok');
      return;
    }

    const ctx = await openContext(out);
    try {
      const buf = makeBuf(ctx);
      let loop = null;
      let values = [];
      let misses = 0;
      let source = out.name;
      if (sel.mode === 'mic') {
        // Önce hoparlörün kendi çıkış kısmı: loopback ile (varsa)
        if (out.loopback) {
          await captureTo(out.name);
          if (await waitFirstFrame()) {
            const cal = await clickPass(ctx, buf, T.CAL_TRIES, view, tr('Hoparlör ön ölçümü'));
            loop = L().summarize(cal.values);
          }
        }
        if (cancelled) return;
        await captureTo(mic.name);
        if (!(await waitFirstFrame())) throw new Error(tr('Ses karesi gelmiyor. Seçili kaynağın çalıştığını denetleyin.'));
        await sleep(T.PREROLL_MS);
        if (L().isSilentInput(frames)) { view.status(tr('Mikrofon sessiz görünüyor (tüm örnekler sıfır): mikrofon kapalı olabilir ya da Windows Gizlilik ayarlarında (Ayarlar → Gizlilik → Mikrofon) uygulamalara erişim kapalı olabilir.'), 'err'); return; }
        source = mic.name;
      } else {
        await captureTo(out.name);
        if (!(await waitFirstFrame())) throw new Error(tr('Ses karesi gelmiyor. Seçili kaynağın çalıştığını denetleyin.'));
      }
      const pass = await clickPass(ctx, buf, T.TRIES, view, tr('Tık testi'));
      values = pass.values; misses = pass.misses;
      if (cancelled) { view.status(tr('Test iptal edildi.'), 'warn'); return; }
      const frame = await frameP;
      const cfg = P().cfg();
      const sr = frames.length ? frames[frames.length - 1].sr : ctx.sampleRate;
      const bd = L().breakdown({ kind: 'desktop', sampleRate: sr, smoothing: cfg.audio ? cfg.audio.smoothing : 0, frameMs: frame.frameMs });
      const outLat = ((Number(ctx.outputLatency) || 0) + (Number(ctx.baseLatency) || 0)) * 1000;
      const click = L().summarize(values);
      lastResult = baseResult({
        source, mic: sel.mode === 'mic', sampleRate: sr, frame, breakdown: bd, output: outLat || null,
        click, misses, loop,
        inputEstimate: sel.mode === 'mic' && loop ? L().estimateInputSide(click.median, loop.median) : null,
      });
      view.result(lastResult);
      if (!values.length) {
        view.status(sel.mode === 'mic'
          ? tr('Tık mikrofonda duyulmadı. Hoparlörün sesini açın ve mikrofonu hoparlöre yaklaştırın; kulaklıkla çalışmaz.')
          : tr('Tık algılanamadı. Ses açık mı, doğru çıkış mı seçili?'), 'warn');
      } else if (misses) {
        view.status(tr('Bazı tıklar algılanamadı; sonuç algılananlardan.'), 'warn');
      } else {
        view.status(tr('Test tamamlandı.'), 'ok');
      }
    } finally {
      try { await ctx.close(); } catch (e) { /* */ }
    }
  }

  // Tarayıcı: aygıt seçimi yok, açık olan kaynak ölçülür (önceki davranış)
  async function runWeb(view) {
    const eng = window.SVWebAudioEngine;
    const st = eng && typeof eng.status === 'function' ? eng.status() : null;
    const active = st && Array.isArray(st.active) ? st.active.slice() : [];
    if (!active.length) { view.status(tr('Önce Ses Kaynakları\'ndan gerçek bir kaynak seçin (sistem sesi ya da mikrofon). Örnek ses ile ölçülemez.'), 'warn'); return; }
    ensureListener();
    if (window.api.subscribePreview) window.api.subscribePreview(true);
    const frameP = measureFrames(1000);
    view.status(tr('Ses kareleri bekleniyor…'));
    if (!(await waitFirstFrame())) throw new Error(tr('Ses karesi gelmiyor. Seçili kaynağın çalıştığını denetleyin.'));
    const ctx = await openContext(null);
    try {
      const buf = makeBuf(ctx);
      const sr = frames[frames.length - 1].sr;
      const pass = await clickPass(ctx, buf, T.TRIES, view, tr('Tık testi'));
      const frame = await frameP;
      const c = eng && typeof eng.context === 'function' ? eng.context() : null;
      const bd = L().breakdown({
        kind: 'web', sampleRate: sr, smoothing: (P().cfg().audio || {}).smoothing, frameMs: frame.frameMs,
        baseLatency: c && typeof c.baseLatency === 'number' ? c.baseLatency : null,
      });
      const outLat = ((Number(ctx.outputLatency) || 0) + (Number(ctx.baseLatency) || 0)) * 1000;
      lastResult = baseResult({ source: active.join(' + '), mic: active.some((n) => /mikrofon|microphone/i.test(n)), sampleRate: sr, frame, breakdown: bd, output: outLat || null, click: L().summarize(pass.values), misses: pass.misses });
      view.result(lastResult);
      if (!pass.values.length) view.status(tr('Tık algılanamadı. Ses açık mı, doğru çıkış mı seçili?'), 'warn');
      else if (pass.misses) view.status(tr('Bazı tıklar algılanamadı; sonuç algılananlardan.'), 'warn');
      else view.status(tr('Test tamamlandı.'), 'ok');
    } finally {
      try { await ctx.close(); } catch (e) { /* */ }
    }
  }

  async function run(view, sel, dev) {
    if (running) return;
    if (!audioCtor() || !L()) { view.status(tr('Bu ortamda ses çalınamıyor; tık testi kullanılamaz.'), 'err'); return; }
    if (!ensureListener()) { view.status(tr('Ses kareleri bu ortamda okunamıyor.'), 'err'); return; }
    running = true;
    cancelled = false;
    frames = [];
    view.busy(true);
    try {
      if (isWeb() || !hasSession()) await runWeb(view);
      else await runDesktop(view, sel, dev);
    } catch (e) {
      view.status(tr('Test yarıda kaldı') + ': ' + String((e && e.message) || e), 'err');
    } finally {
      /* Her çıkış yolunda (başarı, hata, iptal) yakalama ayardaki haline döner. */
      running = false;
      frames = [];
      await endSession();
      restoreSubscription();
      view.busy(false);
    }
  }

  // Panel kapanırken ya da yeniden yüklenirken oturum geri verilir (ana süreç de ayrıca bırakır)
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => { cancelled = true; endSession(); });
  }

  const fmt = (v) => (v == null || !Number.isFinite(v) ? '–' : (Math.round(v * 10) / 10).toFixed(1) + ' ms');

  function panel() {
    const el = P().el;
    const root = el('div', { class: 'latency-panel' });
    if (!audioCtor()) {
      root.appendChild(el('div', { class: 'studio-note dim-hint', text: tr('Bu ortamda ses çalınamıyor; tık testi kullanılamaz.') }));
      return root;
    }
    const web = isWeb() || !hasSession();
    const sel = loadSel();
    let dev = { outputs: [], inputs: [] };

    const statusEl = el('div', { class: 'studio-note dim-hint', text: tr('Test kapalı. Başlatınca 10 kısa tık çalınır; müziği duraklatıp sesi duyulur bir düzeye getirin.') });
    const startBtn = el('button', { class: 'btn small', type: 'button', icon: 'wave', text: tr('Testi Başlat') });
    const cancelBtn = el('button', { class: 'btn small', type: 'button', text: tr('İptal'), style: 'display:none;' });
    const copyBtn = el('button', { class: 'btn small', type: 'button', text: tr('Sonucu Kopyala'), disabled: true });
    const refreshBtn = el('button', { class: 'btn small', type: 'button', icon: 'refresh', text: tr('Aygıtları Yenile') });
    const grid = el('div', { class: 'br-grid', style: 'margin-top:10px;' });
    const notes = el('div', { class: 'studio-note dim-hint', style: 'margin-top:8px;' });
    const warn = el('div', { class: 'studio-note', style: 'margin-top:8px;color:var(--warn-text, var(--warn));' });

    const modeSel = el('select', { class: 'p-in wide' }, [
      el('option', { value: 'loopback', text: tr('Hoparlör (loopback): çıkıştan çalınıp aynı çıkıştan yakalanır') }),
      el('option', { value: 'mic', text: tr('Mikrofon: hoparlörden çalınıp mikrofondan yakalanır (havadan)') }),
      el('option', { value: 'soft', text: tr('Mikrofon, yalnız yazılım tahmini (ses çalmaz)') }),
    ]);
    const outSel = el('select', { class: 'p-in wide' });
    const micSel = el('select', { class: 'p-in wide' });
    // Etiket seçiciye bağlı değil; ekran okuyucu ve öz testin erişilebilirlik taraması adı buradan alır
    const row = (label, ctl) => { ctl.setAttribute('aria-label', label); return el('div', { class: 'ctrl' }, [el('label', { class: 'p-lbl', text: label }), ctl]); };
    const outRow = row(tr('Hoparlör (çıkış aygıtı)'), outSel);
    const micRow = row(tr('Mikrofon (giriş aygıtı)'), micSel);
    const modeRow = row(tr('Ölçüm türü'), modeSel);

    function fill(select, list, current, filterFn) {
      select.textContent = '';
      select.appendChild(el('option', { value: '', text: tr('Seçin…') }));
      for (const d of list) {
        if (filterFn && !filterFn(d)) continue;
        select.appendChild(el('option', { value: d.name, text: d.name + (d.isDefault ? ' (' + tr('varsayılan') + ')' : '') }));
      }
      select.value = list.some((d) => d.name === current && (!filterFn || filterFn(d))) ? current : '';
    }

    function sync() {
      sel.mode = modeSel.value;
      sel.output = outSel.value;
      sel.mic = micSel.value;
      outRow.style.display = sel.mode === 'soft' ? 'none' : '';
      micRow.style.display = sel.mode === 'loopback' ? 'none' : '';
      // Loopback kipinde yalnız sistem sesini verebilen çıkışlar
      fill(outSel, dev.outputs, sel.output, sel.mode === 'loopback' ? (d) => d.loopback : null);
      sel.output = outSel.value;
      warn.textContent = sel.mode === 'mic'
        ? tr('Mikrofon kipinde mikrofon hoparlörü havadan duymalı: kulaklıkla çalışmaz. Kulaklık-mikrofon takımında kulaklığın hoparlörünü mikrofona dayayın. Daha temiz sonuç için çıkış (line-out) ile giriş (line-in ya da mic-in) arasına kablo takın.')
        : sel.mode === 'soft'
          ? tr('Bu kip ses çalmaz: yakalama akışının bildirdiği tampon ve gecikmeden bir ALT SINIR tahmini verir. Mikrofon donanımı (ADC) ve sürücünün gizli tamponu dahil değildir.')
          : '';
      warn.style.display = warn.textContent ? '' : 'none';
      const need = sel.mode === 'loopback' ? !!sel.output : sel.mode === 'mic' ? !!sel.output && !!sel.mic : !!sel.mic;
      startBtn.disabled = running || !need;
      saveSel(sel);
    }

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
      busy(on) {
        cancelBtn.style.display = on ? '' : 'none';
        modeSel.disabled = outSel.disabled = micSel.disabled = refreshBtn.disabled = !!on;
        if (on) startBtn.disabled = true; else if (web) startBtn.disabled = false; else sync();
      },
      result(r) {
        grid.textContent = '';
        if (r.click) {
          const c = r.click;
          grid.appendChild(tile(r.mic ? tr('Hoparlör → mikrofon · ortanca') : tr('Tık testi · ortanca'), fmt(c.median), c.n + '/' + r.tries + ' ' + tr('algılandı'), c.n ? 'ok' : 'warn'));
          grid.appendChild(tile(tr('En az'), fmt(c.min)));
          grid.appendChild(tile(tr('En çok'), fmt(c.max)));
        }
        if (r.loop && r.loop.n) grid.appendChild(tile(tr('Hoparlör (loopback) ortanca'), fmt(r.loop.median), r.loop.n + ' ' + tr('algılandı')));
        if (r.inputEstimate != null) grid.appendChild(tile(tr('Giriş tarafı (tahmin)'), fmt(r.inputEstimate), tr('mikrofon + havadaki yol'), 'ok'));
        const bd = r.breakdown || r.software;
        if (bd) for (const it of bd.items) grid.appendChild(tile(tr(L().LABELS[it.key] || it.key), fmt(it.ms), it.estimate ? tr('tahmin') : ''));
        if (r.software) grid.appendChild(tile(tr('Toplam (tahmin)'), fmt(r.software.total), tr('mikrofon donanımı (ADC) hariç')));
        else if (r.breakdown) grid.appendChild(tile(tr('Toplam (döküm)'), fmt(r.breakdown.total), tr('yakalama + çözümleme + çizim')));
        if (r.output) grid.appendChild(tile(tr('Çıkış gecikmesi (tık)'), fmt(r.output)));
        if (r.frame && r.frame.hz) grid.appendChild(tile(tr('Yenileme hızı'), Math.round(r.frame.hz) + ' Hz', fmt(r.frame.frameMs)));
        const lines = [];
        if (r.software) {
          lines.push(tr('Yalnız yazılım tahmini: RtAudio\'nun bildirdiği akış gecikmesi ve tampon boyutundan hesaplandı. Yakalama zaman damgası (QPC) bu ses modülünden alınamıyor.'));
        } else {
          lines.push(tr('Tık testi, tıkın hoparlörden çıktığı andan görselleştiricinin aynı ses karesini aldığı ana kadar geçen süredir. Yumuşatma ve çizim bunun üstüne eklenir.'));
          if (r.mic) lines.push(tr('Mikrofonla ölçüldü: hoparlörden mikrofona sesin yolu da içinde.'));
          if (!isWeb()) lines.push(tr('Aygıt tamponu yakalama geri çağrısının boyutu; işletim sisteminin paylaşımlı kip tamponu buna eklenebilir ve tık testinde ölçülür.'));
        }
        notes.textContent = lines.join(' ');
        copyBtn.disabled = false;
      },
    };

    async function loadDevices() {
      if (web) return;
      dev = await listDevices();
      fill(micSel, dev.inputs, sel.mic);
      sel.mic = micSel.value;
      sync();
    }

    if (web) {
      modeRow.style.display = outRow.style.display = micRow.style.display = refreshBtn.style.display = 'none';
      warn.style.display = 'none';
    } else {
      modeSel.value = sel.mode;
      modeSel.addEventListener('change', sync);
      outSel.addEventListener('change', sync);
      micSel.addEventListener('change', sync);
      refreshBtn.addEventListener('click', () => { loadDevices(); });
      startBtn.disabled = true;
      loadDevices();
    }

    startBtn.addEventListener('click', () => { run(view, sel, dev); });
    cancelBtn.addEventListener('click', () => { cancelled = true; });
    copyBtn.addEventListener('click', async () => {
      if (!lastResult) return;
      const text = L().formatReport(lastResult, tr);
      let ok = false;
      try { ok = window.api && window.api.copyToClipboard ? await window.api.copyToClipboard(text) : false; } catch (e) { ok = false; }
      if (ok === false && navigator.clipboard) { try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { ok = false; } }
      if (P().toast) P().toast(ok !== false ? tr('Sonuç panoya kopyalandı.') : tr('Panoya kopyalanamadı.'), ok !== false ? 'ok' : 'err');
    });

    root.appendChild(modeRow);
    root.appendChild(outRow);
    root.appendChild(micRow);
    root.appendChild(warn);
    root.appendChild(el('div', { class: 'ctrl', style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [startBtn, cancelBtn, copyBtn, refreshBtn]));
    root.appendChild(statusEl);
    root.appendChild(grid);
    root.appendChild(notes);
    if (lastResult) view.result(lastResult);
    if (web) startBtn.disabled = false;
    return root;
  }

  /* Sınama için: iç akışı doğrudan sürmek ve süreleri kısaltmak. */
  window.SVLatencyPanel = { panel, _run: run, _cancel: () => { cancelled = true; }, _t: T, _frames: () => frames };
})();
