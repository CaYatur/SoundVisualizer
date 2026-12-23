/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Görselleştiricinin sesini seçilen çıkışa çalar. Kaynak başına ayrı zamanlayıcı: yakalama ve
   zaman çizelgesi aynı anda gelir, biri ötekinin tamponunu kaydırmasın; karışım burada olur. */
(function () {
  const B = window.cableAudio;
  const core = window.SVBridgePlayerCore;
  const rules = window.SVCableAudio;
  const CC = window.SVCableCore;
  if (!B || !core || !rules || !CC) return;
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const master = ctx.createGain(); // kullanıcının düzeyi
  const gate = ctx.createGain(); // yalnız seçilen çıkış onaylıyken açık
  gate.gain.value = 0;
  master.connect(gate);
  gate.connect(ctx.destination);
  const scheds = new Map();
  let latency = rules.LATENCY.def / 1000;
  let peak = 0;
  let inputRate = 0;

  const binder = CC.createBinder({
    rules,
    setSink: async (id) => {
      if (typeof ctx.setSinkId !== 'function') throw Object.assign(new Error('unsupported'), { name: 'unsupported' });
      await ctx.setSinkId(id);
      if (ctx.state === 'suspended') await ctx.resume();
      for (const s of scheds.values()) s.reset();
    },
    mute: (on) => {
      gate.gain.cancelScheduledValues(ctx.currentTime);
      gate.gain.value = on ? 0 : 1;
      if (on) peak = 0;
    },
  });
  ctx.addEventListener('error', () => { binder.lost().then(report); });

  B.onConfig((c) => {
    if (!c) return;
    const n = rules.normalize(c);
    master.gain.value = n.volume;
    latency = n.latencyMs / 1000;
    for (const s of scheds.values()) s.setLatency(latency);
    binder.want(n.device, n.deviceLabel).then(report);
  });

  B.onPcm((m) => {
    if (!m || !m.data || !m.sampleRate || !binder.status().open) return;
    const chans = core.deinterleave(m.data, m.channels || 2);
    const n = chans[0].length;
    if (!n) return;
    inputRate = m.sampleRate;
    const key = String(m.src || '');
    let sched = scheds.get(key);
    if (!sched) { sched = core.createScheduler({ latency }); sched.setLatency(latency); scheds.set(key, sched); }
    const at = sched.place(ctx.currentTime, n / m.sampleRate);
    if (at == null) return;
    for (let i = 0; i < n; i += 16) { const v = Math.abs(chans[0][i]); if (v > peak) peak = v; }
    const buf = ctx.createBuffer(chans.length, n, m.sampleRate);
    chans.forEach((d, i) => buf.copyToChannel(d, i));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(master);
    src.start(at);
  });

  async function listOutputs() {
    let list = [];
    try {
      list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput').map((d) => ({ id: d.deviceId, label: d.label }));
    } catch { list = []; }
    B.outputs(list);
    await binder.devices(list);
    report();
  }
  function report() {
    const s = binder.status();
    let chunks = 0;
    let underruns = 0;
    let dropped = 0;
    let buffered = 0;
    for (const x of scheds.values()) {
      const t = x.status();
      chunks += t.chunks;
      underruns += t.underruns;
      dropped += t.dropped;
      buffered = Math.max(buffered, x.buffered(ctx.currentTime));
    }
    B.status({
      state: s.state, error: s.error, label: s.label, chunks, underruns, dropped, peak,
      bufferedMs: buffered * 1000, rate: ctx.sampleRate, inputRate,
      outputLatencyMs: Number.isFinite(ctx.outputLatency) ? ctx.outputLatency * 1000 : null,
    });
    peak = 0;
  }
  if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', listOutputs);
  listOutputs();
  /* Olaya tek başına güvenilmez: varsayılan çıkış kabloya çevrilirse döngü denetimi bunu hemen
     bilmeli; başka programın tuttuğu çıkış da burada yeniden denenir. */
  setInterval(listOutputs, 2500);
  setInterval(report, 500);
  B.ready();
})();
