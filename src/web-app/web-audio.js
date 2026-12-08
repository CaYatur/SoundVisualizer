/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TARAYICI SES GİRİŞİ — masaüstü ses karesinin tarayıcıdaki karşılığı.

   Masaüstünde kareyi yakalama yardımcısı kuruyor (src/main/loopback-helper.js),
   Android'de src/mobile/audio-input.js. Burada kaynak tarayıcının verdiği ses:
   örnek ses (demo), mikrofon, sekme/ekran paylaşımı sesi ya da seçilen ses dosyası.
   Tayf AYNI hesapla kuruluyor (src/shared/audio-spectrum.js): bir sahne tarayıcıda
   da masaüstündeki sayıları görür.

   Kare biçimi masaüstüyle aynı: { freq: 1024 bayt, time/left/right: 2048 bayt
   (128 merkez), sampleRate }. */
(function () {
  const FFT_SIZE = 2048;
  const BINS = FFT_SIZE / 2;

  // Kaynak adları cfg.audio.sources içinde saklanır (masaüstünde aygıt adı olduğu gibi)
  const SOURCES = Object.freeze({
    demo: 'demo',
    mic: 'Mikrofon (tarayıcı)',
    share: 'Sekme / ekran sesi (paylaşım)',
    file: 'Ses dosyası (bu bilgisayardan)',
  });

  function devices() {
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    const out = [];
    if (md && typeof md.getUserMedia === 'function') {
      out.push({ id: 'web-mic', name: SOURCES.mic, kind: 'input', channels: 2, isDefault: true, sampleRate: 48000 });
    }
    if (md && typeof md.getDisplayMedia === 'function') {
      out.push({ id: 'web-share', name: SOURCES.share, kind: 'output', channels: 2, isDefault: false, sampleRate: 48000 });
    }
    out.push({ id: 'web-file', name: SOURCES.file, kind: 'output', channels: 2, isDefault: false, sampleRate: 48000 });
    return out;
  }

  function create(onFrame, hooks) {
    const H = hooks || {};
    const SPEC = window.SVAudioSpectrum;
    const DEMO = window.SVDemoAudio;
    const spectrum = SPEC.create();
    const frame = {
      freq: new Uint8Array(BINS),
      time: new Uint8Array(FFT_SIZE),
      left: new Uint8Array(FFT_SIZE),
      right: new Uint8Array(FFT_SIZE),
      sampleRate: 48000,
    };
    const mono = new Float32Array(FFT_SIZE);
    const fl = new Float32Array(FFT_SIZE);
    const fr = new Float32Array(FFT_SIZE);

    let ctx = null;
    let mix = null;
    let anL = null;
    let anR = null;
    const live = new Map(); // ad -> { node, stream, stop }
    let wanted = [];
    let fromCfg = [];
    const forced = new Set(); // web panelinden (dock) açılan kaynaklar, ayardan bağımsız
    let timer = null;
    let demoPos = 0;
    let demoLast = 0;
    const status = { active: [], errors: {}, file: null };
    let audioEl = null;
    let fileUrl = null;

    function ensureCtx() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC({ latencyHint: 'interactive' });
      mix = ctx.createGain();
      // Mono kaynak iki kanala da yayılsın (bölücünün sağ çıkışı sessiz kalmasın)
      mix.channelCount = 2;
      mix.channelCountMode = 'explicit';
      mix.channelInterpretation = 'speakers';
      const split = ctx.createChannelSplitter(2);
      anL = ctx.createAnalyser();
      anR = ctx.createAnalyser();
      anL.fftSize = FFT_SIZE;
      anR.fftSize = FFT_SIZE;
      anL.smoothingTimeConstant = 0;
      anR.smoothingTimeConstant = 0;
      mix.connect(split);
      split.connect(anL, 0);
      split.connect(anR, 1);
      return ctx;
    }

    function report() {
      status.active = Array.from(live.keys());
      if (typeof H.onStatus === 'function') H.onStatus(Object.assign({}, status));
    }

    function fail(name, err) {
      status.errors[name] = String((err && (err.name || err.message)) || err || 'error');
      report();
    }

    async function startMic() {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
      const node = ctx.createMediaStreamSource(s);
      node.connect(mix);
      return { node, stop: () => { try { node.disconnect(); } catch (e) { /* */ } s.getTracks().forEach((t) => t.stop()); } };
    }

    async function startShare() {
      const s = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include',
      });
      s.getVideoTracks().forEach((t) => { t.enabled = false; });
      if (!s.getAudioTracks().length) {
        s.getTracks().forEach((t) => t.stop());
        throw new Error('NoAudioTrack');
      }
      const node = ctx.createMediaStreamSource(s);
      node.connect(mix);
      s.getAudioTracks()[0].addEventListener('ended', () => { drop(SOURCES.share); });
      return { node, stop: () => { try { node.disconnect(); } catch (e) { /* */ } s.getTracks().forEach((t) => t.stop()); } };
    }

    function ensureAudioEl() {
      if (audioEl) return audioEl;
      audioEl = new Audio();
      audioEl.loop = true;
      audioEl.preload = 'auto';
      return audioEl;
    }

    let fileNode = null;
    async function startFile() {
      const el = ensureAudioEl();
      if (!fileNode) {
        fileNode = ctx.createMediaElementSource(el);
        // Dosya sesi duyulsun: analize ve hoparlöre
        fileNode.connect(ctx.destination);
      }
      fileNode.connect(mix);
      if (el.src) { try { await el.play(); } catch (e) { /* kullanıcı oynatır */ } }
      return { node: fileNode, stop: () => { try { fileNode.disconnect(mix); } catch (e) { /* */ } try { el.pause(); } catch (e) { /* */ } } };
    }

    /* Bir dosyayı yükler (kullanıcı seçti). Dosya kaynağı seçili değilse seçili yapmak
       ev sahibinin işi (ayar), burada yalnız çalınır. */
    function loadFile(file) {
      if (!file) return;
      const el = ensureAudioEl();
      if (fileUrl) { try { URL.revokeObjectURL(fileUrl); } catch (e) { /* */ } }
      fileUrl = URL.createObjectURL(file);
      el.src = fileUrl;
      status.file = { name: file.name, size: file.size };
      ensureCtx();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (live.has(SOURCES.file)) el.play().catch(() => {});
      report();
    }

    function drop(name) {
      const s = live.get(name);
      if (s) { try { s.stop(); } catch (e) { /* */ } }
      live.delete(name);
      report();
    }

    async function add(name) {
      if (live.has(name) || !ensureCtx()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      live.set(name, { stop() {} }); // aynı kaynağı iki kez açma
      try {
        let s = null;
        if (name === SOURCES.mic) s = await startMic();
        else if (name === SOURCES.share) s = await startShare();
        else if (name === SOURCES.file) s = await startFile();
        if (!s) { live.delete(name); return; }
        if (!wanted.includes(name)) { s.stop(); live.delete(name); return; }
        delete status.errors[name];
        live.set(name, s);
        report();
      } catch (err) {
        live.delete(name);
        fail(name, err);
      }
    }

    function realOf(list) {
      return list.filter((n) => n === SOURCES.mic || n === SOURCES.share || n === SOURCES.file);
    }

    /* Ayardaki kaynak listesi. Masaüstündeki gibi: gerçek kaynak varsa o kazanır,
       yoksa örnek ses. 'default' (sistem çıkışı) tarayıcıda yok: örnek sese düşer. */
    function setSources(list) {
      fromCfg = Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
      wanted = Array.from(new Set(fromCfg.concat(Array.from(forced))));
      const real = realOf(wanted);
      for (const name of Array.from(live.keys())) if (!real.includes(name)) drop(name);
      real.forEach((n) => { add(n); });
      report();
    }

    function useDemo() {
      if (live.size) return false;
      return true; // gerçek kaynak yokken görseller hep canlı kalsın (masaüstü demosu gibi)
    }

    function tickDemo(now) {
      const sr = 48000;
      const dt = demoLast ? Math.min(0.1, (now - demoLast) / 1000) : 1 / 60;
      demoLast = now;
      demoPos += Math.round(sr * dt);
      const n = FFT_SIZE;
      for (let k = 0; k < n; k++) {
        const j = demoPos - (n - 1) + k;
        const m = DEMO.sampleAt(j);
        const d = DEMO.sideAt(j);
        mono[k] = m;
        fl[k] = m + d;
        fr[k] = m - d;
      }
      frame.sampleRate = sr;
    }

    function tickLive() {
      anL.getFloatTimeDomainData(fl);
      anR.getFloatTimeDomainData(fr);
      for (let k = 0; k < FFT_SIZE; k++) mono[k] = (fl[k] + fr[k]) * 0.5;
      frame.sampleRate = ctx.sampleRate;
    }

    function tick() {
      const now = performance.now();
      if (useDemo() || !anL) tickDemo(now);
      else { demoLast = 0; tickLive(); }
      spectrum.spectrum(mono, frame.freq, 0);
      SPEC.timeBytes(mono, frame.time, 0);
      SPEC.timeBytes(fl, frame.left, 0);
      SPEC.timeBytes(fr, frame.right, 0);
      onFrame(frame);
    }

    function start() {
      if (timer) return;
      timer = setInterval(tick, 1000 / 60);
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }

    // Tarayıcılar sesi ancak bir kullanıcı hareketinden sonra açar
    function unlock() {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    }

    /* Ayardan bağımsız aç/kapa (web paneli). Kullanıcı hareketi içinde çağrılmalı. */
    function force(name, onOff) {
      if (onOff) forced.add(name); else forced.delete(name);
      setSources(fromCfg);
    }

    return {
      start, stop, setSources, force, forced: () => Array.from(forced), loadFile, unlock, status: () => Object.assign({}, status, { active: Array.from(live.keys()) }),
      element: () => ensureAudioEl(),
      // Dışa aktarma bu bağlamı kayda katmaz ve susturmaz (web-host.js)
      context: () => ctx,
    };
  }

  const api = { SOURCES, devices, create, FFT_SIZE, BINS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && window) window.SVWebAudio = api;
})();
