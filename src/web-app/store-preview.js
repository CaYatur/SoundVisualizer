/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PRESET MAĞAZASI ÖN İZLEME SAYFASI (yalnız tarayıcı sürümü).

   cayadev.com'daki preset mağazası kullanıcıdan yalnız KOD alıyor (.milk, .milk2,
   .svpreset, .svpack); görsel yüklenmiyor. Küçük resim ve kısa video bu sayfada,
   uygulamanın KENDİ motoruyla çiziliyor: sayfa src/thumbs/modes.html'in betik
   listesiyle derleniyor (scripts/build-web.js), yani motor kopyalanmıyor. Motor
   değişince bir sonraki web derlemesinde ön izleme de onunla değişiyor.

   Çizim yolları masaüstündekilerle aynı:
     MilkDrop  → SVModes.milkdrop;
     Studio    → SVStudio.applyPresetToCfg ile kurulan tek katmanlı sahne,
                 SVLayers.LayerStack.composeTo (src/thumbs/mode-thumbs.js gibi).

   SESSİZ DEMO RİTİM: ses çalınmıyor (AudioContext yok), ama iki yol da müzik
   çalıyormuş gibi tepki veriyor. Sinyal src/shared/demo-audio.js'in örnek şarkısı
   (kick, trampet, sekizlik hi-hat, bas hattı, ped; zaman verisi, iki kanal ve tayf
   aynı ızgaradan), src/shared/demo-tempo.js ile istenen BPM'de. Her karede uygulamanın KENDİ ses
   girişine veriliyor: SVAudio.ingestFrame + update (src/visualizer/audio.js), yani
   bas/orta/tiz bantları, vuruş ve yumuşatma uygulamadakiyle aynı hesaplanıyor.
   MilkDrop da Studio da bu SVAudio nesnesini okuyor. Küçük resim, video ve canlı
   ön izleme aynı sinyali görüyor (t = i / 30, deterministik). Tempo `bpm` ile
   seçiliyor (60-180, varsayılan 120); çerçevenin köşesinde vuruşla yanıp sönen
   küçük bir "♪ 120 BPM" işareti var — DOM'da, tuvale çizilmiyor, yani küçük resme
   ve videoya girmiyor.

   Mesajlar (postMessage, yalnız izinli kökenlerden):
     → { sv: 'store-preview', type: 'render', id, preset, want, bpm? }
         preset: { kind: 'milkdrop', source, textures: [{ name, bytes, type }] }
               | { kind: 'studio', data, index }
         want:   { thumb: true, video: true, seconds: 6 }
     → { sv: 'store-preview', type: 'play', id, preset, bpm? }   canlı (moderatör / izleyici)
     → { sv: 'store-preview', type: 'stop' }
     ← { sv: 'store-preview', type: 'ready', v: 1, engine }
     ← { sv: 'store-preview', type: 'progress', id, p }
     ← { sv: 'store-preview', type: 'result', id, ok, thumb, video, videoType, frameMs, bpm, error }

   Preset JavaScript çalıştırmıyor: MilkDrop denklemleri kapanışa derleniyor
   (eval yok), Studio shader'ı GPU'da, varyasyon yalnız ayar. Sayfanın CSP'si
   ağı aynı kökene kapatıyor. */
(function () {
  const W = 640;
  const H = 360;
  const FPS = 30;
  const MAX_SECONDS = 10;
  const MAX_SOURCE = 450 * 1024;
  const MAX_TEXTURES = 32;
  const MAX_TEXTURE_BYTES = 8 * 1024 * 1024;
  const VERSION = 1;
  // Sessiz demo ritmin temposu: src/shared/demo-tempo.js (tarayıcıda window.SVDemoTempo)
  const TEMPO = typeof module !== 'undefined' && module.exports
    ? require('../shared/demo-tempo.js')
    : window.SVDemoTempo;
  const bpmOf = TEMPO.bpmOf;

  /* İzinli ana sayfalar. Ön izlemeyi isteyen sayfa sonucu alıyor; başka bir site bu
     sayfayı çerçeveye koysa da iş vermesi kabul edilmiyor. Yerel geliştirme için
     localhost ve 127.0.0.1 (her bağlantı noktası). */
  const ALLOWED = ['https://cayadev.com', 'https://www.cayadev.com'];
  function allowedOrigin(origin) {
    const o = String(origin || '');
    if (ALLOWED.indexOf(o) >= 0) return true;
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(o);
  }

  function textureName(n) {
    const s = String(n || '');
    return /^[A-Za-z0-9 _.\-()]{1,120}\.(png|jpe?g|webp|gif|bmp|tga|dds)$/i.test(s) && s.indexOf('..') < 0 ? s : '';
  }

  /* Gelen iş doğrulanıyor; geçersizse neden. Saf: testler tarayıcısız çağırıyor. */
  function checkJob(msg) {
    if (!msg || typeof msg !== 'object' || msg.sv !== 'store-preview') return { ok: false, error: 'NOT_OURS' };
    if (msg.type === 'stop') return { ok: true, job: { type: 'stop' } };
    if (msg.type !== 'render' && msg.type !== 'play') return { ok: false, error: 'BAD_TYPE' };
    const id = String(msg.id || '').slice(0, 64);
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return { ok: false, error: 'BAD_ID' };
    const p = msg.preset;
    if (!p || typeof p !== 'object') return { ok: false, error: 'NO_PRESET' };
    const want = msg.want && typeof msg.want === 'object' ? msg.want : {};
    const seconds = Math.max(2, Math.min(MAX_SECONDS, Number(want.seconds) || 6));
    const job = { type: msg.type, id, seconds, thumb: want.thumb !== false, video: want.video !== false, bpm: bpmOf(msg.bpm != null ? msg.bpm : want.bpm) };
    if (p.kind === 'milkdrop') {
      if (typeof p.source !== 'string' || !p.source.trim()) return { ok: false, error: 'NO_SOURCE' };
      if (p.source.length > MAX_SOURCE) return { ok: false, error: 'TOO_BIG' };
      const tex = Array.isArray(p.textures) ? p.textures : [];
      if (tex.length > MAX_TEXTURES) return { ok: false, error: 'TOO_MANY_TEXTURES' };
      const textures = [];
      for (const t of tex) {
        const name = textureName(t && t.name);
        const bytes = t && t.bytes;
        const len = bytes && (bytes.byteLength != null ? bytes.byteLength : bytes.length);
        if (!name || !len || len > MAX_TEXTURE_BYTES) return { ok: false, error: 'BAD_TEXTURE' };
        textures.push({ name, bytes, type: String((t && t.type) || '') });
      }
      job.preset = { kind: 'milkdrop', source: p.source, textures };
      return { ok: true, job };
    }
    if (p.kind === 'studio') {
      const d = p.data;
      if (!d || typeof d !== 'object') return { ok: false, error: 'NO_DATA' };
      job.preset = { kind: 'studio', data: d, index: Math.max(0, Number(p.index) | 0) };
      return { ok: true, job };
    }
    return { ok: false, error: 'BAD_KIND' };
  }

  /* Bir karenin "doluluğu" (mode-thumbs.js ile aynı ölçü): yanan piksel oranı, beyaza
     doymuş piksel iki kat düşülüyor. Küçük resim en dolu kareden. */
  function fullnessOf(data) {
    let lit = 0;
    let blown = 0;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      if (y > 18) lit++;
      if (y > 245) blown++;
    }
    return (lit - 2 * blown) / (data.length / 4 || 1);
  }

  function percentile(list, q) {
    if (!list.length) return 0;
    const s = list.slice().sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(q * s.length))];
  }

  const pure = { allowedOrigin, checkJob, bpmOf, fullnessOf, percentile, textureName, W, H, FPS, VERSION };
  if (typeof document === 'undefined' || !document.getElementById) {
    if (typeof module !== 'undefined') module.exports = pure;
    return;
  }

  // ------------------------------------------------------------------ tarayıcı
  const view = document.getElementById('view');
  view.width = W;
  view.height = H;
  // GPU'da kalan tuval: WebGL karesi her karede buraya kopyalanıyor; willReadFrequently
  // tuvali işlemciye taşır ve kopyayı yavaşlatır. Okuma yalnız küçük `probe` tuvalinde.
  const vctx = view.getContext('2d');
  const work = document.getElementById('work');
  const stageEl = document.getElementById('stage');
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 36;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  const shot = document.createElement('canvas');
  shot.width = W;
  shot.height = H;
  let current = null; // { id, stop() }
  let textureUrls = [];

  function seedRandom(seed) {
    let x = (seed >>> 0) || 1;
    Math.random = function () {
      x = (x * 1103515245 + 12345) % 2147483648;
      return x / 2147483648;
    };
  }
  function hashOf(s) {
    let h = 2166136261;
    const str = String(s || '');
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  }

  /* Vuruş işareti: çerçevenin köşesinde "♪ 120 BPM", nokta her vuruşta yanıyor.
     Yalnız DOM; tuvale çizilmediği için küçük resme ve videoya girmiyor. */
  const badge = document.createElement('div');
  badge.setAttribute('aria-hidden', 'true');
  Object.assign(badge.style, {
    position: 'fixed', left: '10px', bottom: '10px', zIndex: '2', display: 'none',
    alignItems: 'center', gap: '6px', padding: '3px 9px 3px 7px', borderRadius: '999px',
    background: 'rgba(0,0,0,0.55)', color: '#fff', font: '600 11px/1.4 system-ui, sans-serif',
    letterSpacing: '0.02em', pointerEvents: 'none', userSelect: 'none',
  });
  const dot = document.createElement('span');
  Object.assign(dot.style, { width: '7px', height: '7px', borderRadius: '50%', background: '#ff5ca8', display: 'inline-block' });
  const badgeText = document.createElement('span');
  badge.append(dot, badgeText);
  (document.body || document.documentElement).appendChild(badge);
  function showBadge(bpm) {
    badgeText.textContent = '\u266A ' + bpm + ' BPM';
    badge.style.display = 'flex';
  }
  function pulseBadge(t, bpm) {
    const ph = TEMPO.phase(t, bpm);
    const v = Math.pow(1 - ph, 3);
    dot.style.opacity = String(0.35 + 0.65 * v);
    dot.style.transform = 'scale(' + (0.8 + 0.5 * v).toFixed(3) + ')';
  }
  function hideBadge() { badge.style.display = 'none'; }

  function dropTextures() {
    for (const u of textureUrls) { try { URL.revokeObjectURL(u.url); } catch (e) { /* */ } }
    textureUrls = [];
  }

  /* MilkDrop dokuları: preset paketiyle gelen görseller, motorun doku yüzeyine
     (window.api.milkdropTextures / milkdropTexture) blob adresi olarak veriliyor. */
  function useTextures(list) {
    dropTextures();
    textureUrls = list.map((t) => ({ name: t.name, url: URL.createObjectURL(new Blob([t.bytes], { type: t.type || 'application/octet-stream' })) }));
    window.api = {
      milkdropTextures: () => Promise.resolve({ names: textureUrls.map((t) => t.name) }),
      milkdropTexture: (name) => {
        const hit = textureUrls.find((t) => t.name.toLowerCase() === String(name || '').toLowerCase());
        return Promise.resolve(hit ? { url: hit.url } : null);
      },
    };
  }

  /* Bir çizici: her karede draw(i) görüntüyü `view`e basar. */
  function milkdropRenderer(preset, key) {
    useTextures(preset.textures);
    window.SVMilkdropSync = true;
    window.SVMilkdrop.resetGlobals();
    work.width = W;
    work.height = H;
    const mode = new window.SVModes.milkdrop(work);
    const cfg = {
      milkdrop: { presetId: 'store:' + key, source: preset.source, blendTime: 0, textureDir: preset.textures.length ? 'store' : '', accurate: true },
      milkdropLibrary: { textureRev: preset.textures.length ? 1 : 0 },
      visualizer: { sensitivity: 1 },
    };
    return {
      async draw(i, audio) {
        mode.draw(audio, cfg, i / FPS, 1 / FPS);
        // Doku istendiyse gelene kadar bekleniyor (en çok 3 sn), yoksa gürültüyle kalır
        if (mode.texturesPending()) {
          let timer = null;
          await Promise.race([mode.whenTexturesSettled(), new Promise((r) => { timer = setTimeout(r, 3000); })]);
          clearTimeout(timer);
        }
        vctx.drawImage(work, 0, 0, W, H);
      },
      ok() {
        const gl = mode.gl;
        return !!(gl && !(gl.isContextLost && gl.isContextLost()) && !mode._lost && mode.preset);
      },
      dispose() { try { mode.dispose(); } catch (e) { /* */ } dropTextures(); },
    };
  }

  function studioPresetOf(data, index) {
    const P = window.SVPresets;
    const r = P.readImported(data);
    if (!r || !r.ok || !r.presets.length) throw new Error('BAD_STUDIO');
    return r.presets[Math.min(index, r.presets.length - 1)];
  }

  function studioRenderer(preset) {
    const SV = window.SV;
    const p = studioPresetOf(preset.data, preset.index);
    window.SVPresets.setSession([p]);
    const cfg = SV.deepMerge(SV.defaultConfig(), {});
    cfg.layers = [];
    cfg.postfx = [];
    if (cfg.images) cfg.images.enabled = false;
    if (cfg.logo) cfg.logo.enabled = false;
    if (cfg.timeline) cfg.timeline.enabled = false;
    // Uygulamanın kendi kuralı: Studio'nun "sahneye uygula"sı (src/admin/studio.js)
    window.SVStudio.applyPresetToCfg(cfg, p);
    const stack = new window.SVLayers.LayerStack(stageEl, {});
    stack.resize(W, H);
    stack.setConfig(cfg);
    if (!stack.entries.length || !stack.entries[0].mode) {
      try { stack.dispose(); } catch (e) { /* */ }
      throw new Error('NO_MODE');
    }
    /* Modülasyon: uygulamadaki gibi (src/visualizer/visualizer.js) her karede
       yönlendirmeler ve LFO'lar işletiliyor; vuruşa bağlı LFO'lar örnek sesin
       temposuyla (bpm) aynı evrede dönüyor. */
    const M = window.SVModulation;
    const modulator = M && M.Modulator ? new M.Modulator() : null;
    return {
      async draw(i, audio, bpm) {
        const t = i / FPS;
        const dt = 1 / FPS;
        let use = cfg;
        if (modulator) {
          const beats = (t * bpm) / 60;
          modulator.update(cfg, audio, t, dt, { bpm, beatPhase: beats - Math.floor(beats), barPhase: beats / 4 - Math.floor(beats / 4) });
          use = modulator.apply(cfg, dt);
          if (modulator.touches('postfx')) stack.setPostFX(use.postfx);
        }
        vctx.fillStyle = '#000';
        vctx.fillRect(0, 0, W, H);
        stack.composeTo(vctx, audio, use, t, dt, false);
      },
      ok: () => true,
      dispose() {
        try { stack.dispose(); } catch (e) { /* */ }
        stageEl.replaceChildren();
        window.SVPresets.setSession([]);
      },
      name: p.name,
    };
  }

  function fullnessNow() {
    pctx.fillStyle = '#000';
    pctx.fillRect(0, 0, probe.width, probe.height);
    pctx.drawImage(view, 0, 0, probe.width, probe.height);
    return fullnessOf(pctx.getImageData(0, 0, probe.width, probe.height).data);
  }

  function pickVideoType() {
    if (typeof MediaRecorder === 'undefined' || !view.captureStream) return '';
    const list = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (const t of list) if (MediaRecorder.isTypeSupported(t)) return t;
    return '';
  }

  function post(target, origin, msg, transfer) {
    try { target.postMessage(Object.assign({ sv: 'store-preview' }, msg), origin, transfer || []); } catch (e) { /* çerçeve kapandı */ }
  }

  /* Gerçek zamanlı çizim: video kaydı tuvalin akışından, kare indisi sabit adımla
     (t = i / 30): aynı preset aynı ses eğrisini görüyor. */
  function run(job, reply) {
    if (current) current.stop();
    const key = hashOf(job.preset.kind === 'milkdrop' ? job.preset.source : JSON.stringify(job.preset.data)) >>> 0;
    seedRandom(key);
    let r = null;
    try {
      r = job.preset.kind === 'milkdrop' ? milkdropRenderer(job.preset, key.toString(16)) : studioRenderer(job.preset);
    } catch (e) {
      reply({ type: 'result', id: job.id, ok: false, error: String((e && e.message) || e) });
      return;
    }
    const live = job.type === 'play';
    const bpm = bpmOf(job.bpm);
    // Uygulamanın kendi ses girişi: iki çizici de bu nesneyi okuyor
    const audio = new window.SVAudio();
    const total = live ? Infinity : Math.round(job.seconds * FPS);
    const videoType = !live && job.video ? pickVideoType() : '';
    let recorder = null;
    const chunks = [];
    if (videoType) {
      recorder = new MediaRecorder(view.captureStream(FPS), { mimeType: videoType, videoBitsPerSecond: 1200000 });
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    }
    let stopped = false;
    let best = -Infinity;
    const times = [];
    let i = 0;
    let start = 0;
    let shown = false;
    /* Canlı oynatmada görünmeyen çerçeve çizilmiyor: sekme gizliyken tarayıcı
       zaten kare vermiyor, sayfada kaydırılıp ekran dışına çıkınca da duruyor.
       Kayıt (küçük resim / video) işleri durmuyor, onlar gerçek zamanlı. */
    let onScreen = true;
    let io = null;
    if (live && typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((list) => { for (const e of list) onScreen = e.isIntersecting; });
      io.observe(view);
    }
    const state = { id: job.id, stop() { stopped = true; } };
    current = state;

    const finish = async (error) => {
      if (io) { io.disconnect(); io = null; }
      if (current === state) { current = null; hideBadge(); }
      const ok = !error && r.ok();
      let video = null;
      if (recorder && recorder.state !== 'inactive') {
        await new Promise((res) => { recorder.onstop = res; recorder.stop(); });
        if (ok && chunks.length) video = await new Blob(chunks, { type: videoType.split(';')[0] }).arrayBuffer();
      }
      r.dispose();
      if (live) return;
      let thumb = null;
      if (ok && job.thumb) {
        const blob = await new Promise((res) => shot.toBlob(res, 'image/webp', 0.85));
        thumb = blob ? await blob.arrayBuffer() : null;
      }
      const frameMs = { avg: times.length ? +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2) : 0, p95: +percentile(times, 0.95).toFixed(2), frames: times.length };
      const out = { type: 'result', id: job.id, ok: ok && (!job.thumb || !!thumb), frameMs, bpm, videoType: video ? videoType.split(';')[0] : '', error: error || (ok ? '' : 'NO_CONTEXT') };
      if (thumb) out.thumb = thumb;
      if (video) out.video = video;
      reply(out, [thumb, video].filter(Boolean));
    };

    const step = async (now) => {
      if (stopped) { finish('STOPPED'); return; }
      if (!start) { start = now; if (recorder) recorder.start(); }
      if (live) {
        /* Canlıda saat geriye yetişmeye çalışmıyor: sekmeye dönünce, ekrana
           geri gelince ya da yavaş bir kareden sonra kaldığı kareden aynı hızla
           sürüyor (önceden birikmiş kareler iki katı hızla oynatılıyordu). */
        if (document.hidden || !onScreen) { start = now - (i * 1000) / FPS; requestAnimationFrame(step); return; }
        if ((now - start) / 1000 - i / FPS > 2 / FPS) start = now - (i * 1000) / FPS;
      }
      // Sabit adım: geride kalınırsa kare atlanmıyor, ama bir turda en çok 2 kare
      let n = 0;
      while (i < total && (i + 1) / FPS <= (now - start) / 1000 + 1 / FPS && n < 2) {
        const t0 = performance.now();
        try {
          const t = i / FPS;
          audio.ingestFrame(TEMPO.frame(t, bpm));
          audio.update(1 / FPS);
          pulseBadge(t, bpm);
          await r.draw(i, audio, bpm);
          // Kayıtta kare süresi ölçülüyor: GPU işi bitene kadar beklenir. Canlıda gerek yok (bekleme takılma yapar).
          if (!live) vctx.getImageData(0, 0, 1, 1);
          // İşaret ilk kare çizildikten sonra çıkıyor: motor çalışmıyorsa "120 BPM" yazmıyor
          if (!shown) { shown = true; showBadge(bpm); }
        } catch (e) {
          finish(String((e && e.message) || e));
          return;
        }
        times.push(performance.now() - t0);
        i++;
        n++;
        // Küçük resim: ilk saniyeden sonra her 5 karede bir ölçülüp en dolu kare saklanıyor
        if (!live && job.thumb && i >= FPS && (i % 5 === 0 || i === total)) {
          const s = fullnessNow();
          if (s > best) { best = s; shot.getContext('2d').drawImage(view, 0, 0); }
        }
        if (!live && i % FPS === 0) reply({ type: 'progress', id: job.id, p: +(i / total).toFixed(2) });
      }
      if (i >= total) { finish(''); return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !allowedOrigin(e.origin)) return;
    const c = checkJob(e.data);
    const reply = (msg, transfer) => post(e.source, e.origin, msg, transfer);
    if (!c.ok) {
      if (c.error !== 'NOT_OURS') reply({ type: 'result', id: String((e.data && e.data.id) || ''), ok: false, error: c.error });
      return;
    }
    if (c.job.type === 'stop') { if (current) current.stop(); return; }
    run(c.job, reply);
  });

  window.SVStorePreview = pure;
  if (window.parent && window.parent !== window) {
    // Köken bilinmeden "hazırım" yalnız izinli kökenlere duyuruluyor
    for (const o of ALLOWED) post(window.parent, o, { type: 'ready', v: VERSION, engine: 'soundvisualizer' });
    try {
      const ref = document.referrer ? new URL(document.referrer).origin : '';
      if (ref && allowedOrigin(ref) && ALLOWED.indexOf(ref) < 0) post(window.parent, ref, { type: 'ready', v: VERSION, engine: 'soundvisualizer' });
    } catch (e) { /* */ }
  }
})();
