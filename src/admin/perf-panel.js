/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PERFORMANS ÖLÇÜMÜ (#454, #455): açık çıkışın kare süresi, her katmanın ve efektin payı.
   Ölçüm yalnız bu bölüm açık ve görünürken yapılır (shared/perf-meter.js). Çıkış kapalıyken
   panel önizlemesi ölçülür. Birden çok çıkış varsa seçilir. Sayılar yerinde yazılır, kart
   yeniden kurulmaz. */
(function () {
  const P = () => window.SVPanel;
  const T = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const M = () => window.SVPerfMeter;
  const reports = new Map(); // çıkış kimliği → { at, msg }
  let pick = '', ui = null, timer = null, wired = false;

  const ms = (v) => (v == null ? '—' : v.toFixed(2) + ' ms');
  const KIND = { analysis: 'Ses çözümlemesi', fxin: 'Efekt girişi', mapping: 'Haritalama' };

  function nameOf(s) {
    if (s.kind === 'fx') { const d = window.SVPostFX && window.SVPostFX.EFFECTS[s.type]; return d ? T(d.label) : s.type; }
    if (s.kind !== 'layer') return T(KIND[s.kind] || s.kind);
    const l = (P().cfg().layers || []).find((x) => x && String(x.id) === s.id);
    const SP = window.SVScenePanels;
    if (l) return T(l.name || '') || (SP && SP.layerSummary ? SP.layerSummary(l) : l.type);
    return T('Katman') + ' · ' + s.type.split(':').pop();
  }

  function sources() {
    const now = Date.now(), out = [];
    for (const [id, r] of reports) { if (now - r.at > 3000) reports.delete(id); else if (id !== 'preview') out.push(id); }
    return out.sort();
  }

  // Ekranın ya da kare hızı sınırının süresi; ekran hızı ölçülen en kısa aralıklardan
  function periodOf(m) {
    const g = m.rep.graph.filter((x) => x > 2).sort((a, b) => a - b);
    const seen = g.length > 10 ? g[Math.floor(g.length * 0.25)] : 1000 / 60;
    return Math.max(m.cap > 0 ? 1000 / m.cap : 0, Math.min(seen, 1000 / 24));
  }

  function drawGraph(c, graph, budget) {
    const W = Math.max(2, Math.round(c.clientWidth * (window.devicePixelRatio || 1))), H = Math.round(64 * (window.devicePixelRatio || 1));
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const g = c.getContext('2d'), css = getComputedStyle(c), top = budget * 3, n = M().GRAPH;
    g.clearRect(0, 0, W, H);
    const bw = W / n;
    graph.forEach((v, i) => {
      const h = Math.max(1, Math.min(1, v / top) * H);
      g.fillStyle = v > budget * 1.6 ? css.getPropertyValue('--warn') : css.getPropertyValue('--accent');
      g.fillRect(W - (graph.length - i) * bw, H - h, Math.max(1, bw - 1), h);
    });
    g.fillStyle = css.getPropertyValue('--muted2');
    g.fillRect(0, Math.round(H - H / 3), W, 1);
  }

  function paint() {
    if (!ui) return;
    const list = sources();
    const id = list.includes(pick) ? pick : list[0] || (reports.has('preview') ? 'preview' : '');
    const key = list.join('|');
    if (ui.pick.dataset.key !== key) {
      ui.pick.dataset.key = key;
      ui.pick.replaceChildren(...list.map((d) => P().el('option', { value: d, text: d ? T('Ekran') + ' ' + d : T('Çıkış') })));
      ui.pickRow.style.display = list.length > 1 ? '' : 'none';
    }
    if (list.length > 1) ui.pick.value = id;
    const r = reports.get(id);
    ui.body.style.display = r ? '' : 'none';
    ui.wait.style.display = r ? 'none' : '';
    if (!r) return;
    const m = r.msg, rep = m.rep, v = M().verdict(rep, periodOf(m));
    ui.src.textContent = (id === 'preview' ? T('Panel önizlemesi') : T('Çıkış')) + ' · ' + m.w + ' × ' + m.h;
    ui.fps.textContent = rep.fps.toFixed(0);
    ui.frame.textContent = ms(rep.frame);
    ui.worst.textContent = ms(rep.worst);
    ui.work.textContent = ms(rep.work);
    ui.gpu.textContent = rep.stages.some((s) => s.gpu != null) ? ms(v.gpu) : '—';
    ui.budget.textContent = ms(v.budget);
    drawGraph(ui.graph, rep.graph, v.budget);
    const warn = v.warn === 'fx' ? T('Efektler kare süresinin büyük bölümünü kullanıyor. En pahalısı:') + ' ' + nameOf(v.topFx)
      : v.warn === 'gpu' ? T('Ekran kartı kare süresini dolduruyor. Çözünürlüğü düşürün ya da en üstteki katmanı hafifletin.')
        : v.warn === 'cpu' ? T('İşlemci kare süresini dolduruyor. En üstteki satırı hafifletin.') : '';
    ui.warn.textContent = warn;
    ui.warn.style.display = warn ? '' : 'none';
    const rows = rep.stages.map((s) => ({ s, cost: Math.max(s.cpu, s.gpu || 0) })).sort((a, b) => b.cost - a.cost).slice(0, 14);
    ui.rows.replaceChildren(...rows.map(({ s, cost }) => P().el('div', { class: 'pm-row' }, [
      P().el('span', { class: 'pm-row-name', text: nameOf(s), title: nameOf(s) }),
      P().el('span', { class: 'pm-row-bar' }, [P().el('i', { style: 'width:' + Math.min(100, (cost / v.budget) * 100).toFixed(1) + '%' })]),
      P().el('span', { class: 'pm-row-num', text: ms(s.cpu) }),
      P().el('span', { class: 'pm-row-num', text: ms(s.gpu) }),
    ])));
  }

  let ticks = 0;
  function tick() {
    if (!ui || !ui.host.isConnected) { stop(); return; }
    if (document.hidden || !ui.host.offsetParent) return; // kapalı bölümde ölçüm yok
    const out = sources().length > 0;
    if (ticks++ % 4 === 0) {
      if (window.api && window.api.perfWatch) window.api.perfWatch();
      if (!out && window.SVPreview && window.SVPreview.perfWatch) window.SVPreview.perfWatch();
    }
    if (!out && window.SVPreview && window.SVPreview.perfReport) {
      const r = window.SVPreview.perfReport();
      if (r) reports.set('preview', { at: Date.now(), msg: r });
    }
    paint();
  }
  function stop() { clearInterval(timer); timer = null; }
  function start() { if (!timer) { ticks = 0; timer = setInterval(tick, 500); } setTimeout(tick, 0); }

  function panel() {
    const el = P().el;
    if (!wired && window.api && window.api.onVisualizerMessage) {
      wired = true;
      window.api.onVisualizerMessage((m) => { if (m && m.type === 'perf' && m.rep) reports.set(String(m.disp || ''), { at: Date.now(), msg: m }); });
    }
    const stat = (label, key) => { const v = el('span', { class: 'pm-stat-v', text: '—' }); ui[key] = v; return el('div', { class: 'pm-stat' }, [v, el('span', { class: 'pm-stat-l', text: label })]); };
    const host = el('div', { class: 'ctrl pm-panel' });
    ui = { host };
    ui.pick = el('select', { class: 'p-in', 'aria-label': 'Ölçülen Çıkış', onchange: () => { pick = ui.pick.value; paint(); } });
    ui.pickRow = P().row('Ölçülen Çıkış', ui.pick);
    ui.pickRow.style.display = 'none';
    ui.src = el('span', { class: 'dim-hint', 'data-no-i18n': '' });
    ui.graph = el('canvas', { class: 'pm-graph', role: 'img', 'aria-label': 'Son karelerin süresi; çizgi kare bütçesidir' });
    ui.warn = el('div', { class: 'settings-io-note warn', 'data-no-i18n': '' });
    ui.rows = el('div', { class: 'pm-rows', 'data-no-i18n': '' });
    ui.wait = el('div', { class: 'studio-note', text: 'Ölçüm bekleniyor. Çıkış ya da önizleme çizmiyorsa süre gelmez.' });
    ui.body = el('div', { class: 'pm-body' }, [
      ui.src,
      el('div', { class: 'pm-stats' }, [stat('Kare/sn', 'fps'), stat('Kare aralığı', 'frame'), stat('En uzun', 'worst'), stat('Çizim (CPU)', 'work'), stat('Ekran kartı (GPU)', 'gpu'), stat('Kare bütçesi', 'budget')]),
      ui.graph, ui.warn,
      el('div', { class: 'pm-row pm-row-head' }, [el('span', { text: 'Aşama' }), el('span'), el('span', { class: 'pm-row-num', text: 'CPU' }), el('span', { class: 'pm-row-num', text: 'GPU' })]),
      ui.rows,
      el('div', { class: 'dim-hint', text: 'Ölçüm yalnız bu bölüm açıkken yapılır. 2B tuvale çizen katmanların ekran kartı süresi okunamaz ve — görünür. Süreler kare başına ortalamadır.' }),
    ]);
    ui.body.style.display = 'none';
    host.append(ui.pickRow, ui.wait, ui.body);
    start();
    return host;
  }
  const section = () => window.SVScenePanels.foldable('Performans Ölçümü', () => [panel()]);

  window.SVPerfPanel = { panel: section, _reports: reports, _tick: tick };
})();
