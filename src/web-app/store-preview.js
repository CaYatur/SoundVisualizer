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
     MilkDrop  → SVModes.milkdrop (src/thumbs/thumbs.js gibi, örnek sesle);
     Studio    → SVStudio.applyPresetToCfg ile kurulan tek katmanlı sahne,
                 SVLayers.LayerStack.composeTo (src/thumbs/mode-thumbs.js gibi).

   Mesajlar (postMessage, yalnız izinli kökenlerden):
     → { sv: 'store-preview', type: 'render', id, preset, want }
         preset: { kind: 'milkdrop', source, textures: [{ name, bytes, type }] }
               | { kind: 'studio', data, index }
         want:   { thumb: true, video: true, seconds: 6 }
     → { sv: 'store-preview', type: 'play', id, preset }   canlı (moderatör / izleyici)
     → { sv: 'store-preview', type: 'stop' }
     ← { sv: 'store-preview', type: 'ready', v: 1, engine }
     ← { sv: 'store-preview', type: 'progress', id, p }
     ← { sv: 'store-preview', type: 'result', id, ok, thumb, video, videoType, frameMs, error }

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
    const job = { type: msg.type, id, seconds, thumb: want.thumb !== false, video: want.video !== false };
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

  const pure = { allowedOrigin, checkJob, fullnessOf, percentile, textureName, W, H, FPS, VERSION };
  if (typeof document === 'undefined' || !document.getElementById) {
    if (typeof module !== 'undefined') module.exports = pure;
    return;
  }

  // ------------------------------------------------------------------ tarayıcı
  const DEMO = window.SVDemoAudio;
  const view = document.getElementById('view');
  view.width = W;
  view.height = H;
  const vctx = view.getContext('2d', { willReadFrequently: true });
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

  // src/thumbs/thumbs.js audioAt ile aynı (MilkDrop'un beklediği biçim)
  function mdAudioAt(i) {
    const t = i / FPS;
    const beat = Math.pow(Math.max(0, 1 - ((t * 2) % 1) * 2.2), 2);
    const end = Math.floor((1 + t) * DEMO.SR);
    const time = new Uint8Array(2048);
    const timeL = new Uint8Array(2048);
    const timeR = new Uint8Array(2048);
    DEMO.fill(end, time, timeL, timeR);
    const freq = new Float32Array(512);
    for (let q = 0; q < 512; q++) {
      const fu = q / 512;
      freq[q] = Math.max(0, Math.min(1, (1 - fu) * (0.35 + 0.5 * beat) + 0.15 * Math.abs(Math.sin(fu * 22 + t * 2.1))));
    }
    return { bass: 0.45 + 0.45 * beat, mid: 0.35 + 0.25 * Math.abs(Math.sin(t * 0.7)), treble: 0.25 + 0.2 * Math.abs(Math.sin(t * 1.3)), timeBytes: time, timeL, timeR, stereo: true, freq };
  }

  // src/thumbs/mode-thumbs.js frameAt ile aynı (katman yığınının ses karesi)
  function stackFrameAt(t) {
    const freq = new Uint8Array(1024);
    const time = new Uint8Array(2048);
    const left = new Uint8Array(2048);
    const right = new Uint8Array(2048);
    DEMO.spectrum(t, freq);
    DEMO.fill(Math.floor(t * DEMO.SR), time, left, right);
    return { freq, time, left, right, sampleRate: 48000 };
  }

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
      async draw(i) {
        mode.draw(mdAudioAt(i), cfg, i / FPS, 1 / FPS);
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
    const audio = new window.SVAudio();
    const stack = new window.SVLayers.LayerStack(stageEl, {});
    stack.resize(W, H);
    stack.setConfig(cfg);
    if (!stack.entries.length || !stack.entries[0].mode) {
      try { stack.dispose(); } catch (e) { /* */ }
      throw new Error('NO_MODE');
    }
    return {
      async draw(i) {
        const t = i / FPS;
        audio.ingestFrame(stackFrameAt(t));
        audio.update(1 / FPS);
        vctx.fillStyle = '#000';
        vctx.fillRect(0, 0, W, H);
        stack.composeTo(vctx, audio, cfg, t, 1 / FPS, false);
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
    const state = { id: job.id, stop() { stopped = true; } };
    current = state;

    const finish = async (error) => {
      if (current === state) current = null;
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
      const out = { type: 'result', id: job.id, ok: ok && (!job.thumb || !!thumb), frameMs, videoType: video ? videoType.split(';')[0] : '', error: error || (ok ? '' : 'NO_CONTEXT') };
      if (thumb) out.thumb = thumb;
      if (video) out.video = video;
      reply(out, [thumb, video].filter(Boolean));
    };

    const step = async (now) => {
      if (stopped) { finish('STOPPED'); return; }
      if (!start) { start = now; if (recorder) recorder.start(); }
      // Sabit adım: geride kalınırsa kare atlanmıyor, ama bir turda en çok 2 kare
      let n = 0;
      while (i < total && (i + 1) / FPS <= (now - start) / 1000 + 1 / FPS && n < 2) {
        const t0 = performance.now();
        try {
          await r.draw(i);
          vctx.getImageData(0, 0, 1, 1);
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
