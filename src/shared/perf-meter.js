/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ÇİZİM SÜRESİ ÖLÇERİ (#454, #455): hangi katman, hangi efekt ne kadar sürüyor?

   Yalnız panelde Performans Ölçümü açıkken çalışır: panel birkaç saniyede bir `watch` ile süreyi
   uzatır, panel kapanınca ya da çökünce ölçüm kendiliğinden durur. Kapalıyken çizim yolunda tek
   bir "açık mı" sorusu kalır.

   İki süre ayrı ölçülür:
     cpu  JavaScript'in o aşamada geçirdiği süre (iç aşamalar düşülür: katmanın süresine
          efektinin süresi girmez)
     gpu  EXT_disjoint_timer_query_webgl2 ile kartın süresi. Sonuç birkaç kare sonra gelir. 2B tuvale
          çizen katmanın kart süresi tarayıcıda okunamıyor; orada null kalır. */
(function () {
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const GRAPH = 120;
  const PENDING_MAX = 64; // sonucu gelmeyen sorgu birikmesin

  class Meter {
    constructor(now) {
      this.now = now || clock;
      this.until = 0;
      this.exts = new WeakMap(); // gl → uzantı | null
      this._clear();
      this.graph = [];
      this.pending = [];
    }
    _clear() {
      this.frames = 0; this.span = 0; this.work = 0; this.worst = 0;
      this.stages = new Map();
      this.open = [];
    }
    watch(ms) {
      if (!this.on) { this._clear(); this.graph = []; this.pending = []; }
      this.until = this.now() + (ms || 6000);
    }
    get on() { return this.until > 0 && this.now() < this.until; }

    // Kare başı: iki kare arası (ms). Kare sonu: endFrame
    frame(gap) {
      if (!this.on) return;
      this.open.length = 0;
      this.frames++;
      this.span += gap;
      this.worst = Math.max(this.worst, gap);
      this.graph.push(Math.round(gap * 10) / 10);
      if (this.graph.length > GRAPH) this.graph.splice(0, this.graph.length - GRAPH);
      this.t0 = this.now();
      this._collect();
    }
    endFrame() { if (this.t0) { this.work += this.now() - this.t0; this.t0 = 0; } }

    _stage(kind, id, type) {
      const key = kind + '|' + id;
      let s = this.stages.get(key);
      if (!s) { s = { kind, id, type: type || '', cpu: 0, gpu: 0, gpuN: 0, n: 0 }; this.stages.set(key, s); }
      return s;
    }
    _ext(gl) {
      if (!gl || typeof gl.beginQuery !== 'function') return null;
      if (!this.exts.has(gl)) { let x = null; try { x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); } catch { /* yok */ } this.exts.set(gl, x || null); }
      return this.exts.get(gl);
    }

    begin(kind, id, type, gl) {
      const tm = { s: this._stage(kind, id, type), t: this.now(), inner: 0, q: null, gl: null };
      const ext = this._ext(gl);
      // Aynı bağlamda iç içe süre sorgusu yasak; dıştaki sürüyorsa içteki yalnız cpu ölçer
      if (ext && this.pending.length < PENDING_MAX && !this.open.some((o) => o.gl === gl)) {
        try {
          tm.q = gl.createQuery();
          gl.beginQuery(ext.TIME_ELAPSED_EXT, tm.q);
          tm.gl = gl;
        } catch { tm.q = null; tm.gl = null; }
      }
      this.open.push(tm);
      return tm;
    }
    end(tm) {
      if (!tm) return;
      const i = this.open.lastIndexOf(tm);
      if (i < 0) return;
      this.open.length = i;
      const spent = this.now() - tm.t;
      if (i > 0) this.open[i - 1].inner += spent;
      tm.s.cpu += Math.max(0, spent - tm.inner);
      tm.s.n++;
      if (tm.gl) {
        try { tm.gl.endQuery(this._ext(tm.gl).TIME_ELAPSED_EXT); this.pending.push({ gl: tm.gl, q: tm.q, s: tm.s }); } catch { /* bağlam gitti */ }
      }
    }

    _collect() {
      const keep = [];
      for (const p of this.pending || []) {
        try {
          const ext = this._ext(p.gl);
          if (p.gl.isContextLost && p.gl.isContextLost()) continue;
          if (!p.gl.getQueryParameter(p.q, p.gl.QUERY_RESULT_AVAILABLE)) { keep.push(p); continue; }
          // Kart saat değiştirdiyse sonuç anlamsız
          if (!p.gl.getParameter(ext.GPU_DISJOINT_EXT)) { p.s.gpu += p.gl.getQueryParameter(p.q, p.gl.QUERY_RESULT) / 1e6; p.s.gpuN++; }
          p.gl.deleteQuery(p.q);
        } catch { /* bağlam gitti */ }
      }
      this.pending = keep;
    }

    // Son rapordan bu yana kare başına ortalamalar (ms); sayaçlar sıfırlanır
    report() {
      const n = this.frames;
      if (!n) return null;
      const r = (v) => Math.round(v * 100) / 100;
      const out = {
        fps: r((n * 1000) / Math.max(1, this.span)), frame: r(this.span / n), worst: r(this.worst), work: r(this.work / n),
        graph: this.graph.slice(),
        stages: Array.from(this.stages.values()).filter((s) => s.n || s.gpuN).map((s) => ({
          kind: s.kind, id: s.id, type: s.type, cpu: r(s.cpu / n), gpu: s.gpuN ? r(s.gpu / Math.max(1, Math.min(n, s.gpuN))) : null,
        })),
      };
      const open = this.open;
      this._clear();
      this.open = open;
      return out;
    }
  }

  /* Katmanın WebGL bağlamı (varsa): modlar onu birkaç farklı yerde tutuyor */
  function glOf(e) {
    const m = e && e.mode;
    if (!m) return null;
    const G = typeof window !== 'undefined' ? window.SVGpuScene : null;
    return m.gl || (m.host && m.host.gl) || (G && G.State && m.s instanceof G.State && G.gl ? G.gl() : null) || null;
  }

  /* Raporu yorumlar: bütçe (ms), toplam gpu/cpu, en pahalı efekt ve uyarı.
     period: ekranın ya da kare hızı sınırının süresi. */
  function verdict(rep, period) {
    const sum = (k, kind) => rep.stages.filter((s) => !kind || s.kind === kind).reduce((a, s) => a + (s[k] || 0), 0);
    const cost = (s) => Math.max(s.cpu, s.gpu || 0);
    const fx = rep.stages.filter((s) => s.kind === 'fx').sort((a, b) => cost(b) - cost(a));
    const gpu = sum('gpu'), cpu = Math.max(rep.work, sum('cpu'));
    const fxCost = Math.max(sum('gpu', 'fx'), sum('cpu', 'fx'));
    const budget = period > 0 ? period : 1000 / 60;
    let warn = '';
    if (fx.length && fxCost > budget * 0.6) warn = 'fx';
    else if (gpu > budget * 0.95) warn = 'gpu';
    else if (cpu > budget * 0.95) warn = 'cpu';
    return { budget, gpu, cpu, fxCost, topFx: fx[0] || null, warn };
  }

  const api = { Meter, glOf, verdict, GRAPH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVPerfMeter = api;
})();
