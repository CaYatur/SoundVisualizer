/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MIDI DENETLEYİCİ (Ayarlar → MIDI denetleyici). USB girişini WebView'in kendi Web MIDI'si
   okuyor; Bluetooth aygıtını uygulama açar (midi/BleMidi.kt), sonra o da aynı listede görünür.

   Ayarlar telefonundur (`control.midi`, masaüstüyle aynı biçim), hedef bilgisayar olsa da.
   Sürülen şey ise HEDEFTİR: hedef bilgisayarken düğmeler oradaki ayarı ve eylemi çalıştırır. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI || !window.SVMidiMap) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const M = window.SVMidiMap;
  const { h, icon, A } = S;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const cfg = () => (A() && A().config.get()) || {};
  const onPc = () => !!(A() && A().target && A().target.get().target === 'pc');
  const own = () => {
    const c = (A() && A().config.local()) || {};
    const m = (c.control && c.control.midi) || {};
    return { enabled: !!m.enabled, deviceId: m.deviceId || 'all', mappings: Array.isArray(m.mappings) ? m.mappings : [], raw: m };
  };
  function save(p) {
    const c = (A().config.local() || {}).control || {};
    A().config.patchLocal({ control: Object.assign({}, c, { midi: Object.assign({}, c.midi, p) }) });
  }
  const saveMap = (id, p) => save({ mappings: own().mappings.map((m) => (m && m.id === id ? Object.assign({}, m, p) : m)) });

  // ---- Hedefler ----
  const SL = () => (window.SVSchema && window.SVSchema.SLIDERS) || [];
  const slider = (path) => SL().find((s) => s.path === path) || null;
  const ACTIONS = [
    ['action:nextScene', 'Sonraki Sahne'], ['action:nextVisualizer', 'Sonraki Görselleştirici'], ['action:prevVisualizer', 'Önceki Görselleştirici'],
    ['action:nextBackground', 'Sonraki Arkaplan'], ['action:nextPalette', 'Sonraki Renk Şablonu'], ['action:blackout', 'Karartma'],
    ['action:autovj', 'Otomatik VJ'], ['action:beatTap', 'Dokunarak tempo'],
    ['action:mdNext', 'MilkDrop: Sonraki'], ['action:mdPrev', 'MilkDrop: Önceki'], ['action:mdRandom', 'MilkDrop: Rastgele'],
    ['action:tlPlay', 'Zaman Çizelgesi: Oynat'], ['action:tlPause', 'Zaman Çizelgesi: Duraklat'], ['action:tlStop', 'Zaman Çizelgesi: Durdur'],
    ['action:tlNextMarker', 'Zaman Çizelgesi: Sonraki İşaret'], ['action:tlPrevMarker', 'Zaman Çizelgesi: Önceki İşaret'],
  ];
  const FX = [['fx:flash', 'Flaş'], ['fx:strobe', 'Strobe'], ['fx:blur', 'Bulanık'], ['fx:kaleido', 'Kaleydoskop'], ['fx:glitch', 'Glitch'], ['fx:negative', 'Negatif']];
  const sceneList = () => (Array.isArray(cfg().scenes) ? cfg().scenes.filter((s) => s && s.id) : []);
  function nameOf(key) {
    const k = String(key || '');
    const hit = ACTIONS.concat(FX).find((x) => x[0] === k);
    if (hit) return tr(hit[1]);
    if (k.slice(0, 6) === 'scene:') {
      const sc = sceneList().find((s) => 'scene:' + s.id === k);
      return tr('Sahne') + ': ' + (sc ? sc.name || '' : '—');
    }
    const s = slider(k);
    // Masaüstünden gelen ve telefonda karşılığı olmayan eşleme silinmez, öyle yazılır
    return s ? tr(s.label) : tr('Telefonda yok') + ' (' + k.replace(/^action:/, '') + ')';
  }
  async function pickTarget(value) {
    const groups = [['act', 'Eylemler'], ['fx', 'Anlık efektler (basılı tutarak)']];
    if (sceneList().length) groups.push(['scene', 'Sahneler']);
    for (const s of SL()) { const g = s.label.split(' · ')[0]; if (!groups.some((x) => x[0] === g)) groups.push([g, g]); }
    const g = await S.choose('Neyi sürsün?', groups.map(([v, t]) => [v, tr(t)]), '');
    if (g == null) return null;
    const list = g === 'act' ? ACTIONS.map(([v, t]) => [v, tr(t)])
      : g === 'fx' ? FX.map(([v, t]) => [v, tr(t)])
        : g === 'scene' ? sceneList().map((s) => ['scene:' + s.id, s.name || ''])
          : SL().filter((s) => s.label.split(' · ')[0] === g).map((s) => [s.path, tr(s.label).split(' · ').slice(1).join(' · ') || tr(s.label)]);
    return S.choose('Neyi sürsün?', list, value);
  }

  // ---- Uygulama: ayar yazma ----
  const keysOf = (p) => p.split('.');
  function at(o, p) { let x = o; for (const k of keysOf(p)) x = x == null ? undefined : x[k]; return x; }
  const eff = (c, p) => (window.SVLayers && window.SVLayers.effectivePath ? window.SVLayers.effectivePath(c, p) : p);
  // Yol boyunca kopyalar, gerisini paylaşır: ayarın tamamı saniyede yirmi kez kopyalanmaz
  function withPath(o, keys, v) {
    if (!keys.length) return v;
    const copy = Array.isArray(o) ? o.slice() : Object.assign({}, o);
    copy[keys[0]] = withPath(copy[keys[0]], keys.slice(1), v);
    return copy;
  }
  const pending = new Map();
  let timer = 0;
  function flush() {
    timer = 0;
    if (!pending.size) return;
    let c = cfg();
    const patch = {};
    for (const [path, v] of pending) {
      for (const p of new Set([path, eff(c, path)])) {
        if (at(c, p) === v) continue;
        c = withPath(c, keysOf(p), v);
        const root = keysOf(p)[0];
        patch[root] = c[root];
      }
    }
    pending.clear();
    if (Object.keys(patch).length) S.quiet(() => A().config.patch(patch));
  }
  function put(path, v) {
    pending.set(path, v);
    if (!timer) timer = setTimeout(flush, 40);
  }

  // ---- Uygulama: eylemler ----
  let complained = 0;
  function ask(op, args) {
    return A().pc.request(op, args).then((r) => {
      if (r && r.ok) return;
      const t = Date.now();
      if (t - complained < 5000) return;
      complained = t;
      S.toast(S.pcErrText(r && r.error) || 'Bilgisayar bu işlemi kabul etmedi.');
    }, () => {});
  }
  const fx = new Set();
  function hold(id, on) {
    if (on) fx.add(id); else fx.delete(id);
    if (onPc()) { if (window.SVShellLive) window.SVShellLive.hold(id, on); } else A().momentary(Array.from(fx));
  }
  function act(key) {
    if (key.slice(0, 6) === 'scene:') { S.recallScene(key.slice(6)); return; }
    const id = key.slice(7);
    if (id === 'autovj') {
      const on = !(cfg().autovj && cfg().autovj.enabled);
      if (onPc()) ask('autovj.toggle', { on }); else A().config.patch({ autovj: Object.assign({}, cfg().autovj, { enabled: on }) });
      return;
    }
    if (onPc()) {
      if (id === 'blackout') ask('blackout', { on: !(A().pc.live() || {}).blackout });
      else ask('run', { id });
      return;
    }
    if (id === 'beatTap') { if (window.SVMobileVJ) window.SVMobileVJ.tap(); return; }
    if (id.slice(0, 2) === 'md') { if (window.SVShellLibrary) window.SVShellLibrary.mdStep(id === 'mdNext' ? 1 : id === 'mdPrev' ? -1 : 0); return; }
    if (window.SVShellTimeline) window.SVShellTimeline.run(id);
  }
  const engine = M.create({
    target: slider,
    read: (p) => (pending.has(p) ? pending.get(p) : at(cfg(), eff(cfg(), p))),
    value: put,
    act,
    hold,
  });

  // ---- Aygıtlar ----
  let access = null;
  let error = '';
  let last = '';
  let learning = ''; // öğrenilen eşlemenin kimliği
  let watching = false; // MIDI sayfası açık: aygıt listesi ve son sinyal
  let bt = null; // { supported, on, devices: [{ address, name, open }] }
  let lastEl = null;
  const inputs = () => (access ? Array.from(access.inputs.values()).filter((i) => i.state !== 'disconnected') : []);

  function onMessage(ev, port) {
    const e = M.parse(ev.data);
    if (!e) return;
    if (watching) { last = M.label(e); if (lastEl) lastEl.textContent = tr(last.split(' ')[0]) + last.slice(last.indexOf(' ')); }
    const m = own();
    if (learning) {
      if (e.kind === 'note' && !e.on) return; // bırakma öğrenmeyi bitirmez
      const id = learning;
      learning = '';
      saveMap(id, { kind: e.kind, channel: e.channel, cc: e.num });
      sync();
      S.softRefresh();
      return;
    }
    if (!m.enabled) return;
    const known = inputs().map((i) => i.id);
    if (!M.accepts(m.deviceId, port, known)) return;
    engine.feed(e, m.mappings, port, known);
  }
  function bind() {
    if (!access) return;
    const need = own().enabled || learning || watching;
    for (const i of access.inputs.values()) i.onmidimessage = need ? (ev) => onMessage(ev, i.id) : null;
  }
  let opening = null;
  function open() {
    if (access || opening) return opening || Promise.resolve();
    if (!navigator.requestMIDIAccess) { error = 'old'; return Promise.resolve(); }
    opening = navigator.requestMIDIAccess().then((a) => {
      access = a;
      error = '';
      a.onstatechange = () => { engine.release(own().mappings); bind(); if (watching) S.softRefresh(page); };
    }, () => { error = 'denied'; }).then(() => { opening = null; });
    return opening;
  }
  let btOpen = false;
  function sync() {
    const on = own().enabled;
    if (!on && !watching && !learning) { engine.release(own().mappings); bind(); if (btOpen) { btOpen = false; A().midiBt.close().catch(() => {}); } return Promise.resolve(); }
    if (on || watching) { btOpen = true; A().midiBt.open().then((s) => { bt = s; if (watching) S.softRefresh(page); }, () => {}); }
    return open().then(() => { bind(); });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { engine.release(own().mappings); return; }
    if (own().enabled) sync(); // uyuyan Bluetooth aygıtı geri gelmiş olabilir
  });
  /* Tuş basılıyken hedef değişti: efekt, basıldığı yerde bırakılır; yoksa orada takılı kalırdı. */
  let wasPc = onPc();
  if (A() && A().target) A().target.onChange(() => {
    if (onPc() === wasPc) return;
    wasPc = !wasPc;
    if (!fx.size) return;
    if (wasPc) A().momentary([]);
    else if (window.SVShellLive) fx.forEach((id) => window.SVShellLive.hold(id, false));
    fx.clear();
    engine.release([]);
  });
  if (A() && A().midiBt) {
    A().midiBt.onChange((s) => { bt = s; if (watching) S.softRefresh(page); });
    A().config.ready().then(() => { if (own().enabled) sync(); });
  }

  // ---- Sayfalar ----
  const BT_ERR = {
    'permission-denied': 'Bluetooth izni verilmedi. İzin olmadan Bluetooth denetleyici bağlanamaz.',
    'bt-off': 'Bluetooth kapalı. Telefonun ayarlarından açıp yeniden deneyin.',
    'no-device': 'Yakında Bluetooth MIDI denetleyici bulunamadı. Denetleyicinin açık ve eşleşmeye hazır olduğundan emin olun.',
  };
  function addBt() {
    A().midiBt.add().then((s) => { bt = s; S.softRefresh(page); }, (e) => {
      const code = String((e && e.message) || e);
      if (code !== 'cancelled') S.alert(BT_ERR[code] || 'Bluetooth denetleyici eklenemedi.');
    });
  }
  function signal(m) {
    if (!(m.cc >= 0)) return tr('Atanmadı');
    return tr(m.kind === 'note' ? 'Nota' : 'CC') + ' ' + m.cc + ' · ' + tr('Kanal') + ' ' + (m.channel || tr('tümü'));
  }
  async function add(ctx) {
    const target = await pickTarget('');
    if (target == null) return;
    const id = 'm' + Date.now().toString(36);
    save({ enabled: true, mappings: own().mappings.concat({ id, kind: 'cc', channel: 0, cc: -1, target }) });
    learning = id;
    sync();
    ctx.push(editPage(id));
  }
  function switchRow(title, sub, on, onChange) {
    return h('div', { class: 'ctl-row' }, [
      h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: title }), sub ? h('div', { class: 'row-sub', text: sub }) : null].filter(Boolean)),
      h('button', { class: 'toggle', role: 'switch', 'aria-label': title, 'aria-checked': on ? 'true' : 'false', onclick: () => onChange(!on) }),
    ]);
  }

  function editPage(id) {
    return {
      size: 'tall',
      title: 'Eşleme',
      render(body, ctx) {
        const m = own().mappings.find((x) => x && x.id === id);
        if (!m) { body.appendChild(h('div', { class: 'hint', text: 'Bu eşleme silinmiş.' })); return; }
        const t = slider(m.target);
        const wait = learning === id;
        body.appendChild(U.card([
          h('button', { class: 'ctl-row nav-row', onclick: () => { pickTarget(m.target).then((v) => { if (v != null) { saveMap(id, { target: v, min: undefined, max: undefined }); ctx.refresh(); } }); } }, [
            icon('sliders'),
            h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: nameOf(m.target) }), h('div', { class: 'row-sub', text: 'Sürülen ayar ya da eylem' })]),
            icon('chevron-right'),
          ]),
          h('div', { class: 'divider flush' }),
          h('div', { class: 'ctl-row' }, [
            h('div', { class: 'row-text' }, [
              h('div', { class: 'row-title small', text: wait ? 'Bekleniyor…' : signal(m) }),
              h('div', { class: 'row-sub', text: wait ? 'Denetleyicide bir düğmeye basın, çevirin ya da kaydırın.' : 'Denetleyicideki düğme' }),
            ]),
            h('button', { class: 'btn' + (wait ? '' : ' primary'), text: wait ? 'Vazgeç' : 'Öğren', onclick: () => { learning = wait ? '' : id; sync(); ctx.refresh(); } }),
          ]),
        ]));
        const rows = [];
        if (t && !t.steps) {
          const step = t.int ? 1 : 0.01;
          rows.push(U.slider({ label: 'En az', min: t.min, max: t.max, step, value: m.min == null ? t.min : m.min, def: t.min, onChange: (v) => saveMap(id, { min: v }) }));
          rows.push(U.slider({ label: 'En çok', min: t.min, max: t.max, step, value: m.max == null ? t.max : m.max, def: t.max, onChange: (v) => saveMap(id, { max: v }) }));
        }
        if (t && m.kind === 'note') rows.push(switchRow('Basma gücü', 'Değer, tuşa ne kadar sert basıldığına göre değişir.', m.velocity === true, (v) => { saveMap(id, { velocity: v }); ctx.refresh(); }));
        if (t && m.kind !== 'note') rows.push(switchRow('Sonsuz düğme', 'Ucu olmayan, adım yollayan düğmeler için.', m.relative === 'twos-complement', (v) => { saveMap(id, { relative: v ? 'twos-complement' : undefined }); ctx.refresh(); }));
        if (rows.length) body.appendChild(U.card(rows));
        body.appendChild(h('button', { class: 'btn danger', onclick: () => { save({ mappings: own().mappings.filter((x) => !x || x.id !== id) }); ctx.pop(); } }, [icon('trash'), h('span', { text: 'Eşlemeyi sil' })]));
      },
      onConfig(ctx) { ctx.refresh(); },
      onLeave() { if (learning === id) { learning = ''; sync(); } },
    };
  }

  const page = {
    size: 'tall',
    title: 'MIDI denetleyici',
    render(body, ctx) {
      if (!watching) { watching = true; sync().then(() => S.softRefresh(page)); }
      const m = own();
      const list = inputs();
      const rows = [switchRow('MIDI denetleyiciyi kullan', onPc() ? 'Hedef bilgisayar: düğmeler oradaki sahneyi yönetir.' : 'USB kablosuyla ya da Bluetooth ile bağlanan denetleyici sahneyi yönetir.', m.enabled, (v) => { save({ enabled: v }); sync(); ctx.refresh(); })];
      if (error) rows.push(h('div', { class: 'hint', text: error === 'old' ? 'Android System WebView bu özelliği desteklemiyor. Play Store\'dan güncelleyin.' : 'Android MIDI erişimini açmadı.' }));
      else if (!list.length) rows.push(h('div', { class: 'hint', text: 'Takılı denetleyici yok. USB için telefona uygun bir OTG adaptörü gerekebilir.' }));
      else if (list.length === 1) rows.push(h('div', { class: 'ctl-row' }, [icon('check'), h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: list[0].name || 'MIDI' })])]));
      else {
        const has = list.some((i) => i.id === m.deviceId);
        rows.push(U.select({ label: 'Aygıt', options: [['all', 'Hepsi']].concat(list.map((i) => [i.id, i.name || 'MIDI'])), value: has ? m.deviceId : 'all', onChange: (v) => save({ deviceId: v }) }));
      }
      if (list.length) {
        lastEl = h('span', { class: 'mono', text: last || '—' });
        rows.push(U.row('Son sinyal', [lastEl]));
      }
      body.appendChild(U.card(rows));

      if (bt && bt.supported) {
        body.appendChild(h('div', { class: 'section-label', text: 'Bluetooth' }));
        body.appendChild(U.card((bt.devices || []).map((d) => h('div', { class: 'ctl-row' }, [
          h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: d.name || d.address }), h('div', { class: 'row-sub', text: d.open ? 'Bağlı' : 'Bağlı değil. Açık ve yakında olunca bağlanır.' })]),
          h('button', { class: 'btn', text: 'Kaldır', onclick: () => { A().midiBt.remove(d.address).then((s) => { bt = s; ctx.refresh(); }, () => {}); } }),
        ])).concat(h('div', { class: 'ctl-row' }, [
          h('div', { class: 'row-text' }, [h('div', { class: 'row-sub', text: 'Yakındaki denetleyicileri Android\'in kendi penceresi gösterir.' })]),
          h('button', { class: 'btn', text: 'Ekle', onclick: addBt }),
        ]))));
      }

      body.appendChild(h('div', { class: 'section-label', text: 'Eşlemeler' }));
      if (m.mappings.length) {
        const items = [];
        m.mappings.forEach((x, i) => {
          if (!x) return;
          if (i) items.push(h('div', { class: 'divider flush' }));
          items.push(h('button', { class: 'ctl-row nav-row', onclick: () => ctx.push(editPage(x.id)) }, [
            icon(x.kind === 'note' ? 'keys' : 'sliders'),
            h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: nameOf(x.target) }), h('div', { class: 'row-sub', text: signal(x) })]),
            icon('chevron-right'),
          ]));
        });
        body.appendChild(h('div', { class: 'card nav-card' }, items));
      }
      body.appendChild(h('button', { class: 'btn primary', onclick: () => add(ctx) }, [icon('plus'), h('span', { text: 'Eşleme ekle' })]));
    },
    onConfig(ctx) { ctx.refresh(); },
    onLeave() { watching = false; lastEl = null; sync(); },
  };

  function sub() {
    const m = own();
    if (!m.enabled) return tr('Düğme ve kaydırıcılarla sahneyi yönetin');
    const list = inputs();
    return list.length ? list.map((i) => i.name || 'MIDI').join(', ') : tr('Takılı denetleyici yok');
  }
  window.SVShellMidi = Object.freeze({ page: () => page, sub, _feed: (bytes, port) => onMessage({ data: bytes }, port || 'test'), _flush: flush });
})();
