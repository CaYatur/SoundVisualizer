/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Spout / Syphon paneli.
 *
 * Protokolün adı platforma göre değişiyor (Windows'ta Spout, macOS'ta
 * Syphon) ve kullanıcı hangisini aradığını bilmeli: alıcı uygulamada
 * arayacağı menü öğesinin adı bu.
 *
 * Linux'ta özellik YOK. Ama kartı tümden gizlemiyoruz: burada gizlemek
 * kullanıcıyı olmayan bir ayarı aramaya bırakır. Onun yerine neden
 * olmadığı ve yerine ne kullanılacağı yazılı — Dynamic Lighting'den farkı
 * bu, orada gidilecek bir yer yoktu.
 */
(function () {
  const P = () => window.SVPanel;
  const TO = (typeof window !== 'undefined' && window.SVTextureOutputs) || (typeof require === 'function' ? require('../shared/texture-outputs.js') : null);
  const tr = (x) => (typeof window !== 'undefined' && window.SVI18n ? window.SVI18n.t(x) : x);

  let watching = false;
  /* `supported` ana süreçten gelene dek bilinmiyor (null). Linux'ta özellik
     hiç yok ve bunu sayfa zaten biliyor: açılışta anahtar bir an görünüp
     tıklanabiliyor, durum gelince kart değişiyordu. */
  function initialState() {
    const p = (typeof window !== 'undefined' && window.SV_PLATFORM) || {};
    return { running: false, supported: p.isLinux ? false : null, protocol: '', frames: 0, dropped: 0, error: null, reason: null };
  }
  let state = initialState();
  let senders = [];
  let displays = [];
  let timer = null;
  const tests = new Map(); // kaynak → { busy } | gecikme ölçümünün sonucu

  /* Durum geldiğinde, kart henüz bilinmeyen durumdayken çizildiyse yeniden çiz. */
  /* Kartın biçimini değiştiren alanlar: değişince kart (ekrandaysa) yeniden çizilir. Kare ve
     düşen sayısı sık değişiyor: onlar yerinde yazılır. Eskiden yalnız ilk `supported`
     yanıtı kartı yeniliyordu; çalışma, hata ve kare bilgisi son çizimde donuyordu. */
  const shapeOf = (x) => [x.supported, !!x.running, x.error || '', x.reason || '', x.protocol || '', x.width, x.height, !!x.dropped,
    (x.outputs || []).map((o) => [o.id, !!o.running, o.error || '', o.published || ''].join(':')).join(','), x.published || ''].join('|');
  function setState(s) {
    const was = state.supported;
    const before = shapeOf(state);
    state = s || state;
    if (typeof window === 'undefined') return;
    const onScreen = typeof document !== 'undefined' && document && typeof document.querySelector === 'function' && document.querySelector('.texture-panel');
    const firstAnswer = was == null && state.supported != null;
    if ((firstAnswer || (onScreen && shapeOf(state) !== before)) && window.SVPanel && typeof window.SVPanel.rerender === 'function') {
      try { window.SVPanel.rerender(); } catch { /* panel kapalı */ }
      return;
    }
    if (onScreen) {
      const f = document.querySelector('.texture-panel [data-tex="frames"]');
      if (f) f.textContent = String(state.frames || 0) + ' ';
      const d = document.querySelector('.texture-panel [data-tex="dropped"]');
      if (d) d.textContent = String(state.dropped || 0) + ' ';
      for (const n of document.querySelectorAll('.texture-panel [data-tex-live]')) paintLive(n);
    }
  }

  // Kaynağın durumu: '' ana kaynak, yoksa ekran kimliği
  function statusOf(id) {
    return id ? (state.outputs || []).find((o) => o.id === id) || null : state;
  }

  /* Yayın sürerken kart açıksa sayılar saniyede bir yenilenir; eskiden kare sayısı
     yalnız ayar değişince geliyordu. Kart ekrandan kalkınca durur. */
  function watchLive() {
    if (timer || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
    timer = setInterval(() => {
      if (!document.querySelector('.texture-panel [data-tex-live]')) { clearInterval(timer); timer = null; return; }
      if (document.hidden) return;
      window.api.textureStatus().then(setState).catch(() => {});
    }, 1000);
  }

  const HEALTH = {
    starting: 'İlk kare bekleniyor.',
    still: 'Yeni kare gelmiyor. Sahne duruyorsa bu normaldir; hareketli bir sahnede bilgisayar yetişemiyor demektir.',
    slow: 'Hedefin altında. Sahne bu bilgisayara ağır geliyor ya da kare hızı sınırı açık.',
    ok: 'Yayın akıcı.',
  };

  // Sayılar ayrı düğümlerde: birleşik metin çevrilemez
  function paintLive(node) {
    const st = statusOf(node.getAttribute('data-tex-live'));
    const h = TO.health(st);
    const put = (k, v) => { const n = node.querySelector('[data-k="' + k + '"]'); if (n && n.textContent !== v) n.textContent = v; };
    put('fps', st && st.ageMs != null ? String(Math.round(st.fps)) : '–');
    put('target', '/' + ((st && st.targetFps) || 60) + ' ');
    put('age', st && st.ageMs != null ? String(st.ageMs) + ' ' : '– ');
    put('send', st && st.sendMs != null ? st.sendMs.toFixed(1) + ' ' : '– ');
    const text = HEALTH[h] ? tr(HEALTH[h]) : '';
    put('health', text);
    node.setAttribute('data-health', h);
  }

  function liveNode(id) {
    const el = P().el;
    const num = (k) => el('span', { class: 'st-num', 'data-k': k, text: '–' });
    const item = (label, kids) => el('span', { class: 'tex-stat' }, [el('span', { class: 'tex-stat-lbl', text: label })].concat(kids));
    const node = el('div', { class: 'tex-live', 'data-tex-live': id }, [
      el('div', { class: 'tex-stats' }, [
        item('Kare hızı', [num('fps'), num('target'), el('span', { text: 'fps' })]),
        item('Son kare', [num('age'), el('span', { text: 'ms önce' })]),
        item('Aktarma', [num('send'), el('span', { text: 'ms' })]),
      ]),
      el('div', { class: 'tex-health', 'data-k': 'health', text: '' }),
    ]);
    if (typeof node.querySelector === 'function') paintLive(node);
    return node;
  }

  // Ad başka bir uygulamadaysa alıcıda başka görünür: kullanıcı neyi seçeceğini bilmeli
  function nameNote(st) {
    if (!st || !st.running || !st.published || st.published === st.name) return null;
    const el = P().el;
    return el('div', { class: 'settings-io-note warn' }, [
      el('span', { text: 'Bu adı başka bir uygulama kullanıyor. Kaynak alıcıda şu adla görünür:' }),
      el('span', { text: ' ' }), el('b', { text: st.published }),
    ]);
  }

  const TEST_ERRORS = {
    NOT_RUNNING: 'Kaynak henüz yayında değil.',
    BUSY: 'Ölçüm sürüyor.',
    NO_FRAMES: 'Alıcı hiç kare almadı. Kaynak bozuk: yayını durdurup yeniden başlatın.',
    NO_CHANGE: 'Alıcı kare aldı ama görüntü değişmedi. Bilgisayar şu an yetişemiyor olabilir; biraz sonra yeniden ölçün.',
  };

  function testRow(id) {
    const el = P().el;
    const r = tests.get(id);
    const btn = el('button', { class: 'btn small', type: 'button', text: r && r.busy ? 'Ölçülüyor…' : 'Gecikmeyi Ölç' });
    if (r && r.busy) btn.disabled = true;
    else {
      btn.addEventListener('click', async () => {
        tests.set(id, { busy: true });
        P().rerender();
        let out;
        try { out = await window.api.textureTest(id || null); } catch (e) { out = { ok: false, error: String((e && e.message) || e) }; }
        tests.set(id, out || { ok: false, error: 'NOT_RUNNING' });
        P().rerender();
      });
    }
    const kids = [btn];
    if (r && r.ok) {
      kids.push(el('span', { class: 'tex-test-out', role: 'status' }, [
        el('span', { text: 'Ortanca' }), el('span', { class: 'st-num', text: ' ' + r.medianMs + ' ms' }),
        el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }),
        el('span', { text: 'En uzun' }), el('span', { class: 'st-num', text: ' ' + r.maxMs + ' ms' }),
      ]));
    } else if (r && !r.busy) {
      kids.push(el('span', { class: 'tex-test-out err', role: 'status', text: TEST_ERRORS[r.error] || r.error }));
    }
    return P().row('Gecikme', el('div', { class: 'tex-test' }, kids));
  }

  const SIZES = [[1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]];

  function applyShare() {
    P().push(true);
    return window.api.textureSync().then((s) => { if (s) state = s; }).catch(() => {});
  }

  /* Ekran başına kaynak (#511). Bağlı olmayan ekranın kaynağı da listede kalır ve
     yayını sürer: alıcıdaki seçim, ekran geri takılınca da tutar. */
  function outputCards(t) {
    const el = P().el;
    const outs = t.outputs && typeof t.outputs === 'object' ? t.outputs : (t.outputs = {});
    const names = () => TO.list(t);
    const items = displays.map((d) => ({ id: String(d.id), label: d.label, size: d.size }));
    for (const id of Object.keys(outs)) {
      if (outs[id] && !items.some((x) => x.id === id)) items.push({ id, label: null, size: null });
    }
    return items.map((d) => {
      const o = outs[d.id];
      const input = el('input', {
        type: 'checkbox', 'aria-label': d.label || d.id,
        onchange: (e) => {
          if (e.target.checked) {
            const base = TO.cleanName(t.name, TO.MAIN_NAME) + ' - ' + String(d.label || d.id).replace(/\s*\(.*\)$/, '');
            outs[d.id] = { name: TO.uniqueName(TO.cleanName(base, TO.MAIN_NAME), names().map((x) => x.name)) };
          } else {
            delete outs[d.id];
            tests.delete(d.id);
          }
          applyShare().then(() => P().rerender());
        },
      });
      input.checked = !!o;
      const head = el('div', { class: 'tex-out-head' }, [
        el('div', { class: 'tex-out-title' }, [
          el('b', { text: d.label || 'Bağlı olmayan ekran' }),
          el('span', { class: 'orgb-meta', text: d.size ? d.size.width + '×' + d.size.height : d.id }),
        ]),
        el('label', { class: 'switch' }, [input, el('span', { class: 'track' })]),
      ]);
      if (!o) return el('div', { class: 'tex-out' }, [head]);

      const nameIn = el('input', {
        type: 'text', value: (names().find((x) => x.id === d.id) || {}).name || o.name || '', maxlength: 120,
        onchange: (e) => {
          const others = names().filter((x) => x.id !== d.id).map((x) => x.name);
          o.name = TO.uniqueName(TO.cleanName(e.target.value, TO.cleanName(o.name, TO.MAIN_NAME)), others);
          e.target.value = o.name;
          applyShare();
        },
      });
      const st = statusOf(d.id);
      const sizeSel = el('select', {
        onchange: (e) => {
          const [w, h] = e.target.value.split('x').map(Number);
          if (w && h) { o.width = w; o.height = h; } else { delete o.width; delete o.height; }
          applyShare();
        },
      });
      const own = o.width && o.height ? o.width + 'x' + o.height : '';
      const list = SIZES.slice();
      if (d.size && !list.some((s) => s[0] === d.size.width && s[1] === d.size.height)) list.push([d.size.width, d.size.height]);
      if (own && !list.some((s) => s.join('x') === own)) list.push([o.width, o.height]);
      sizeSel.appendChild(el('option', { value: '', text: 'Ana kaynakla aynı' }));
      for (const [w, h] of list) {
        const opt = el('option', { value: w + 'x' + h, text: w + 'x' + h });
        if (own === w + 'x' + h) opt.selected = true;
        sizeSel.appendChild(opt);
      }
      return el('div', { class: 'tex-out on' }, [
        head,
        P().row('Kaynak Adı', nameIn),
        nameNote(st),
        P().row('Çözünürlük', sizeSel),
        st && st.error ? el('div', { class: 'settings-io-note warn', text: st.error }) : null,
        liveNode(d.id),
        testRow(d.id),
      ]);
    });
  }

  function loadDisplays() {
    if (!window.api.getDisplays) return;
    window.api.getDisplays().then((d) => {
      displays = Array.isArray(d) ? d : [];
      const t = P().cfg().textureShare;
      if (t && t.enabled) P().rerender();
    }).catch(() => {});
  }

  function protocolName() {
    if (state.protocol === 'syphon') return 'Syphon';
    if (state.protocol === 'spout') return 'Spout';
    const p = window.SV_PLATFORM || {};
    if (p.isMac) return 'Syphon';
    if (p.isWindows) return 'Spout';
    return 'Spout / Syphon';
  }

  function panel() {
    const el = P().el;
    const cfg = P().cfg();
    const t = cfg.textureShare;
    const nodes = [];

    if (!watching) {
      watching = true;
      window.api.onTextureStatus((s) => { setState(s); });
      window.api.textureStatus().then((s) => { setState(s); }).catch(() => { setState(Object.assign({}, state, { supported: true })); });
      loadDisplays();
      if (window.api.onDisplaysChanged) window.api.onDisplaysChanged(() => loadDisplays());
    }

    /* Durum bilinmiyorken anahtar çizilmez (tıklanabilir bir anahtar, sonradan
       "bu sistemde yok" kartına dönüşüyordu); durum gelince yeniden çizilir. */
    if (state.supported == null) return el('div', { class: 'texture-panel', 'aria-busy': 'true' }, []);

    /* Bu platformda hiç yoksa: sebebini ve alternatifini söyle, bitir. */
    if (state.supported === false) {
      nodes.push(el('div', {
        class: 'settings-io-note',
        text: 'Spout bir Windows, Syphon bir macOS teknolojisidir; bu sistemde ikisi de yok ve yerleşik bir eşdeğeri bulunmuyor. Görüntüyü başka bir uygulamaya vermek için Çıkış bölümündeki OBS tarayıcı kaynağını kullanın — o her platformda çalışır.',
      }));
      return el('div', { class: 'texture-panel' }, nodes);
    }

    // --- Durum. Sayılar ayrı düğümlerde: birleşik metin çevrilemez. ---
    const st = el('div', { class: 'studio-status ' + (state.running && !state.error ? 'ok' : state.error ? 'err' : '') });
    if (state.running && !state.error) {
      st.appendChild(el('span', { icon: 'check' }));
      st.appendChild(el('span', { text: 'Yayında' }));
      st.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      st.appendChild(el('span', { class: 'st-num', text: state.width + '×' + state.height }));
      st.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      st.appendChild(el('span', { class: 'st-num', 'data-tex': 'frames', text: String(state.frames || 0) + ' ' }));
      st.appendChild(el('span', { text: 'kare' }));
      if (state.dropped) {
        st.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
        st.appendChild(el('span', { class: 'st-num', 'data-tex': 'dropped', text: String(state.dropped) + ' ' }));
        st.appendChild(el('span', { text: 'düşen' }));
      }
    } else if (state.error) {
      st.appendChild(el('span', { icon: 'x' }));
      st.appendChild(el('span', { text: 'Hata' }));
    } else {
      st.appendChild(el('span', { text: 'Kapalı' }));
    }
    nodes.push(P().moduleHead({
      id: 'texture', title: protocolName() + ' Çıkışı', on: !!t.enabled, error: !!state.error, status: st,
      start: 'Paylaşımı Başlat', stop: 'Paylaşımı Durdur',
      toggle: async (next) => {
        t.enabled = next;
        P().push(true);
        try { state = await window.api.textureSync(); } catch {}
        P().rerender();
      },
    }));

    if (!t.enabled) {
      nodes.push(el('div', {
        class: 'settings-io-note',
        text: 'Açıldığında görüntü, aynı bilgisayardaki alıcı uygulamalara GPU üzerinden verilir: Resolume, OBS, TouchDesigner veya başka bir alıcı. Pencere yakalamaya, eklenti kurmaya ve CPU kopyasına gerek yok.',
      }));
      return el('div', { class: 'texture-panel' }, nodes);
    }

    /* Kaynak adı: alıcı uygulamada BU ad görünecek. */
    nodes.push(P().row('Kaynak Adı', el('input', {
      type: 'text',
      value: t.name || 'CaYaDev SoundVisualizer',
      onchange: (e) => {
        t.name = TO.cleanName(e.target.value, TO.MAIN_NAME);
        e.target.value = t.name;
        applyShare().then(() => P().rerender());
      },
    })));

    const renamedNote = nameNote(state);
    if (renamedNote) nodes.push(renamedNote);

    const sizeSel = el('select', {
      onchange: (e) => {
        const [w, h] = e.target.value.split('x').map(Number);
        t.width = w;
        t.height = h;
        P().push(true);
        window.api.textureSync().catch(() => {});
      },
    });
    for (const [w, h] of SIZES) {
      const v = w + 'x' + h;
      const opt = el('option', { value: v, text: v });
      if (Number(t.width) === w && Number(t.height) === h) opt.selected = true;
      sizeSel.appendChild(opt);
    }
    nodes.push(P().row('Çözünürlük', sizeSel));

    nodes.push(P().row('Kare Hızı', el('input', {
      type: 'range', min: 10, max: 60, step: 1, value: t.fps || 60,
      oninput: (e) => { t.fps = Number(e.target.value); P().push(false); },
      onchange: () => { P().push(true); window.api.textureSync().catch(() => {}); },
    })));

    if (cfg.background && cfg.background.transparent) {
      nodes.push(el('div', { class: 'studio-note dim-hint', text: 'Şeffaf arkaplan Spout/Syphon çıkışına uygulanmaz (GPU dokusu alfa taşımıyor). Yerel pencere ve OBS tarayıcı kaynağı şeffaf kalır; bu çıkış sahneyi opak basar.' }));
    }

    nodes.push(liveNode(''));
    nodes.push(testRow(''));
    nodes.push(el('div', { class: 'settings-io-note', text: 'Gecikme ölçümü, bir işaretin çizilmesinden alıcının onu okumasına kadar geçen süredir; alıcı uygulamanın kendi gecikmesi buna eklenir. Ölçerken görüntünün sol üst köşesinde küçük bir kare yanıp söner. Spout ve Syphon kaç alıcının bağlı olduğunu bildirmez.' }));
    watchLive();

    if (displays.length || Object.keys(t.outputs || {}).length) {
      nodes.push(el('div', { class: 'tex-outs' }, [
        el('div', { class: 'tex-outs-title', text: 'Ekran Başına Kaynak' }),
        el('div', { class: 'settings-io-note', text: 'Bir ekranı kendi adıyla ayrıca yayınlar; o ekranın haritalaması ve en boy düzeltmesi uygulanır. Her ek kaynak sahneyi bir kez daha çizer, ekran kartının yükü artar. Ekranda pencere açık olması gerekmez.' }),
      ].concat(outputCards(t))));
    }

    /* Aynı makinedeki kaynaklar: kullanıcının kendi göndericisini alıcı
       tarafta göremediğinde ilk sorduğu şey "gerçekten yayında mı?" */
    const refresh = el('button', { class: 'btn small', type: 'button', text: 'Kaynakları Listele' });
    refresh.addEventListener('click', async () => {
      try { senders = await window.api.textureSenders(); } catch { senders = []; }
      try { state = await window.api.textureStatus(); } catch {}
      P().rerender();
    });
    nodes.push(P().row('Bu Makinedeki Kaynaklar', refresh));

    if (senders.length) {
      const list = el('div', { class: 'orgb-devices' });
      for (const s of senders) {
        const mine = [state].concat(state.outputs || []).some((x) => x.running && (x.published || x.name) === s.name);
        const row = el('div', { class: 'orgb-device' });
        row.appendChild(el('span', { class: 'orgb-name', text: s.name }));
        if (mine) row.appendChild(el('span', { class: 'orgb-meta', text: 'bu uygulama' }));
        list.appendChild(row);
      }
      nodes.push(list);
    }

    nodes.push(el('div', {
      class: 'settings-io-note',
      text: 'Alıcı uygulamada yukarıdaki kaynak adını seçin. Görüntü, ana ekranınızın yapılandırmasıyla üretilir; ekranlarda pencere açık olmasa bile yayın sürer.',
    }));

    return el('div', { class: 'texture-panel' }, nodes);
  }

  const api = { panel, protocolName, _reset: () => { watching = false; state = initialState(); senders = []; displays = []; tests.clear(); if (timer) { clearInterval(timer); timer = null; } } };
  if (typeof window !== 'undefined') window.SVTexturePanel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
