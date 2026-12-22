/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Yayın çıkışı paneli — OBS tarayıcı kaynağı ve mobil uzaktan kumanda.

   Sunucunun kendisi ana süreçtedir (main/stream-server.js). Burada yalnızca
   ayarlar, adresler ve bağlı istemciler gösterilir. */
(function () {
  const P = () => window.SVPanel;
  let status = { running: false, port: 0, urls: {}, clients: [], error: null, lan: false };
  let started = false;

  const ERRORS = {
    PORT_IN_USE: 'Bu port başka bir uygulama tarafından kullanılıyor. Başka bir port deneyin.',
    EACCES: 'Bu portu açma izni yok. 1024 üstü bir port deneyin.',
    EADDRNOTAVAIL: 'Ağ adresi kullanılamıyor.',
  };

  async function sync() {
    status = await window.api.streamSync();
    P().rerender();
  }

  async function copy(text, label) {
    try {
      const fn = window.api && window.api.copyToClipboard;
      if (typeof fn === 'function') {
        const r = fn(text);
        const ok = r && typeof r.then === 'function' ? await r : r;
        if (ok) { P().toast(label + ' kopyalandı.', 'ok'); return; }
      }
    } catch { /* sıradaki yol */ }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(text); P().toast(label + ' kopyalandı.', 'ok'); return; } catch { /* sıradaki yol */ }
    }
    fallbackCopy(text, label);
  }

  function fallbackCopy(text, label) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) {
        P().toast(label + ' kopyalandı.', 'ok');
        return;
      }
    } catch {}
    P().toast('Kopyalanamadı.', 'err');
  }

  function urlRow(label, url, hint) {
    const el = P().el;
    if (!url) return null;
    const field = el('input', { class: 'p-in wide url-field', type: 'text', value: url, readonly: 'readonly' });
    field.addEventListener('focus', () => field.select());
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: label }),
        el('span', { class: 'dim-hint', text: hint || '' }),
      ]),
      el('div', { class: 'url-row' }, [
        field,
        el('button', { class: 'btn small', type: 'button', icon: 'copy', text: 'Kopyala', onclick: () => copy(url, label) }),
      ]),
    ]);
  }

  /* Sahneye sabit adres (#430): her OBS kaynağı kendi sahnesini gösterebilir. */
  let pinned = '';
  function sceneUrlRows(base) {
    const el = P().el;
    const scenes = (P().cfg().scenes || []).filter((x) => x && x.id && x.data);
    if (!base || !scenes.length) return [];
    if (!scenes.some((x) => x.id === pinned)) pinned = '';
    const sel = el('select', { class: 'p-in', 'aria-label': 'Sahneye Sabit Adres', onchange: (e) => { pinned = e.target.value; P().rerender(); } });
    sel.appendChild(el('option', { value: '', text: 'Canlı görüntü' }));
    for (const x of scenes) {
      const o = el('option', { value: x.id, text: x.name || x.id, 'data-no-i18n': '' });
      if (x.id === pinned) o.selected = true;
      sel.appendChild(o);
    }
    const out = [P().row('Sahneye Sabit Adres', sel)];
    if (pinned) {
      const u = new URL(base);
      u.searchParams.set('scene', pinned);
      out.push(urlRow('Bu Sahnenin Adresi', u.toString(), 'canlı sahne değişse de bu sahne kalır'));
    }
    return out;
  }

  function panel() {
    const el = P().el;
    const cfg = P().cfg();
    const s = cfg.stream;
    const nodes = [];

    // --- durum ---
    // Parçalar ayrı düğümlerde: çeviri sözlüğü tam metin eşleştirdiği için
    // sayı içeren birleşik bir cümle hiçbir zaman çevrilemezdi.
    const statusBox = el('div', { class: 'studio-status ' + (status.running ? 'ok' : status.error ? 'err' : '') });
    if (status.running) {
      statusBox.appendChild(el('span', { icon: 'check' }));
      statusBox.appendChild(el('span', { text: status.lan ? 'Ağa açık' : 'Yalnızca bu bilgisayar' }));
      statusBox.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      statusBox.appendChild(el('span', { text: 'Port' }));
      statusBox.appendChild(el('span', { class: 'st-num', text: ' ' + status.port }));
      statusBox.appendChild(el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' }));
      if (status.clients.length) {
        statusBox.appendChild(el('span', { class: 'st-num', text: status.clients.length + ' ' }));
        statusBox.appendChild(el('span', { text: 'bağlı istemci' }));
      } else {
        statusBox.appendChild(el('span', { text: 'istemci yok' }));
      }
    } else if (status.error) {
      statusBox.appendChild(el('span', { icon: 'x' }));
      statusBox.appendChild(el('span', { text: ERRORS[status.error] || status.error }));
    } else {
      statusBox.appendChild(el('span', { text: 'Kapalı' }));
    }
    nodes.push(P().moduleHead({
      id: 'stream', title: 'Yayın Sunucusu', on: !!s.enabled, error: !!status.error, status: statusBox,
      start: 'Yayını Başlat', stop: 'Yayını Durdur',
      toggle: async (next) => {
        s.enabled = next;
        if (s.enabled) {
          if (!s.token) s.token = await window.api.streamNewToken();
          if (!s.remoteToken || s.remoteToken === s.token) s.remoteToken = await window.api.streamNewToken();
        }
        P().push(true);
        await sync();
      },
    }));

    if (s.enabled) {
      // --- adresler ---
      const u = status.urls || {};
      nodes.push(urlRow('OBS Tarayıcı Kaynağı', u.overlay, 'bu adresi OBS\'e yapıştırın'));
      nodes.push(...sceneUrlRows(u.overlay));
      if (s.remote) nodes.push(urlRow('Mobil Kumanda', u.remote, 'telefondan açın'));

      nodes.push(
        el('div', { class: 'obs-help' }, [
          el('div', { class: 'obs-help-title', text: 'OBS kurulumu' }),
          el('ol', {}, [
            el('li', { text: 'OBS → Kaynaklar → + → Tarayıcı (Browser).' }),
            el('li', { text: 'URL alanına yukarıdaki adresi yapıştırın.' }),
            el('li', { text: 'Genişlik/Yükseklik: sahne çözünürlüğünüzle aynı (ör. 1920 × 1080).' }),
            el('li', { text: '“Kaynak görünür değilken kapat” seçeneğini KAPALI bırakın; yoksa sahne değişince yeniden bağlanır.' }),
            el('li', { text: 'Şeffaf arkaplan uygulama ayarıyla aynıdır: açıksa düz zemin boyanmaz, efektlerin koyu yerleri saydamlaşır; kapalıysa sahne olduğu gibi yayına girer.' }),
          ]),
          el('div', { class: 'dim-hint', text: 'Tek bir kaynak için adrese ?transparent=0 (opak) veya ?transparent=1 (şeffaf) ekleyebilirsiniz; ?fps=30 veya ?scale=0.75 ile o kaynağın yükünü ayrıca düşürebilirsiniz.' }),
          el('div', { class: 'dim-hint', text: 'Birden çok kaynak farklı içerik gösterebilir: ?scene= ile bir sahneye sabitleyin, ?layers=Logo,Şarkı ile yalnız adı verilen katmanları çizin. Adreste zaten ? varsa & ile ekleyin.' }),
        ])
      );

    }

    // --- ayarlar: sunucu kapalıyken de görünüyor, önceden ayarlanabilsin ---
    nodes.push(
      P().row(
        'Port',
        el('input', {
          class: 'p-in p-num', type: 'number', min: '1024', max: '65535', value: s.port,
          onchange: async (e) => {
            const port = P().portValue(e.target, s.port, 1024);
            if (port == null) return;
            s.port = port;
            P().push(true);
            await sync();
          },
        })
      )
    );

    const transparent = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        const on = e.target.checked;
        cfg.background = cfg.background || {};
        cfg.background.transparent = on;
        s.transparent = on;
        (cfg.layers || []).forEach((l) => {
          if (l && l.kind === 'background') {
            l.settings = l.settings || {};
            l.settings.background = Object.assign({}, l.settings.background || {}, { transparent: on });
          }
        });
        P().push(true);
      },
    });
    transparent.checked = !!(cfg.background && cfg.background.transparent);
    nodes.push(P().row('Şeffaf Arkaplan', el('label', { class: 'switch' }, [transparent, el('span', { class: 'track' })])));
    nodes.push(el('div', { class: 'dim-hint', style: 'margin-top:-8px', text: 'Görselleştirici penceresi, yayın katmanı ve Spout/Syphon aynı anahtarı kullanır. Açık bir görselleştirici varsa pencereler bu ayara göre yeniden kurulur.' }));

    const remote = el('input', {
      type: 'checkbox',
      onchange: async (e) => {
        s.remote = e.target.checked;
        if (s.remote && (!s.remoteToken || s.remoteToken === s.token)) {
          s.remoteToken = await window.api.streamNewToken();
        }
        P().push(true);
        await sync();
      },
    });
    remote.checked = !!s.remote;
    nodes.push(P().row('Mobil Uzaktan Kumanda', el('label', { class: 'switch' }, [remote, el('span', { class: 'track' })])));

    const lan = el('input', {
      type: 'checkbox',
      onchange: async (e) => {
        if (e.target.checked) {
          const lanMsg = s.requireToken
            ? 'Yayın sayfası yerel ağdaki tüm cihazlara açılacak. Adresler, tahmin edilmesi güç iki ayrı güvenlik jetonu içerir. Genel/paylaşımlı bir ağdaysanız (kafe, otel, konferans) açmayın.'
            : 'Yayın sayfası yerel ağdaki tüm cihazlara açılacak. Token Koruması kapalı olduğundan URL bilinen herkes erişebilir — güvenilir bir ev/ofis ağı dışında kullanmayın.';
          const ok = await P().confirm(lanMsg, { okText: 'Ağa aç' });
          if (!ok) { e.target.checked = false; return; }
          if (!s.token) s.token = await window.api.streamNewToken();
          if (!s.remoteToken || s.remoteToken === s.token) s.remoteToken = await window.api.streamNewToken();
        }
        s.lan = e.target.checked;
        P().push(true);
        await sync();
      },
    });
    lan.checked = !!s.lan;
    nodes.push(P().row('Yerel Ağa Aç (telefon erişebilsin)', el('label', { class: 'switch' }, [lan, el('span', { class: 'track' })])));

    // --- token koruması ---
    const tokenProtection = el('input', {
      type: 'checkbox',
      onchange: async (e) => {
        s.requireToken = e.target.checked;
        if (s.requireToken) {
          // Token koruma açıldığında tokenlar yoksa üret
          if (!s.token) s.token = await window.api.streamNewToken();
          if (!s.remoteToken || s.remoteToken === s.token) s.remoteToken = await window.api.streamNewToken();
        }
        P().push(true);
        await sync();
      },
    });
    tokenProtection.checked = !!s.requireToken;
    nodes.push(P().row(
      'Token Koruması',
      el('label', { class: 'switch' }, [tokenProtection, el('span', { class: 'track' })])
    ));
    nodes.push(el('div', { class: 'dim-hint', style: 'margin-top:-8px', text: s.requireToken ? 'Açık: URL\'de ?token= zorunlu.' : 'Kapalı: adresler token olmadan açılır (yerel kullanım için önerilir).' }));

    if (s.requireToken) {
      nodes.push(
        el('div', { class: 'ctrl' }, [
          el('div', { class: 'row' }, [
            el('label', { class: 'lbl', text: 'Görselleştirici Jetonu (OBS / Web)' }),
            el('button', {
              class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Yeni Jeton',
              title: 'Görselleştirici için yeni jeton üretir; eski OBS adresi geçersiz olur',
              onclick: async () => {
                s.token = await window.api.streamNewToken();
                while (s.token === s.remoteToken) s.token = await window.api.streamNewToken();
                P().push(true);
                await sync();
              },
            }),
          ]),
          el('input', { class: 'p-in wide', type: 'text', value: s.token || '', readonly: 'readonly' }),
        ])
      );

      if (s.remote) {
        nodes.push(
          el('div', { class: 'ctrl' }, [
            el('div', { class: 'row' }, [
              el('label', { class: 'lbl', text: 'Mobil Kumanda Jetonu' }),
              el('button', {
                class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Yeni Jeton',
                title: 'Mobil kumanda için yeni jeton üretir; eski kumanda adresi geçersiz olur',
                onclick: async () => {
                  s.remoteToken = await window.api.streamNewToken();
                  while (s.remoteToken === s.token) s.remoteToken = await window.api.streamNewToken();
                  P().push(true);
                  await sync();
                },
              }),
            ]),
            el('input', { class: 'p-in wide', type: 'text', value: s.remoteToken || '', readonly: 'readonly' }),
          ])
        );
      }
    }

    nodes.push(P().slider('Tarayıcı Kaynağı Kare Hızı', 'stream.overlayFps', { step: 1, fmt: (v) => Math.round(v) + ' FPS' }));
    nodes.push(P().slider('Tarayıcı Kaynağı Çözünürlük Ölçeği', 'stream.quality', { step: 0.05, percent: true }));

    // --- bağlı istemciler ---
    if (status.clients && status.clients.length) {
      const list = el('div', { class: 'client-list' });
      status.clients.forEach((c) => {
        list.appendChild(
          el('div', { class: 'client-row' }, [
            el('span', { class: 'client-kind', icon: c.kind === 'remote' ? 'phone' : 'tv', text: c.kind === 'remote' ? 'Kumanda' : 'Yayın katmanı' }),
            el('span', { class: 'client-addr', text: (c.address || '').replace('::ffff:', '') }),
          ])
        );
      });
      nodes.push(el('div', { class: 'studio-group', text: 'Bağlı İstemciler' }));
      nodes.push(list);
    }

    nodes.push(
      el('div', { class: 'studio-note' }, [
        el('span', { text: 'Yayın sayfası masaüstü penceresiyle aynı motoru çalıştırır; ayrı bir render yoktur, bu yüzden iki görüntü asla birbirinden ayrışmaz. OBS için tarayıcı kaynağı eklenti kurmadan çalışır; GPU dokusu paylaşmak için Spout / Syphon Çıkışı ayrı bölümde. NDI çıkışı bu sürümde yok.' }),
      ])
    );

    return el('div', { class: 'stream-panel' }, nodes);
  }

  async function init() {
    if (started) return;
    started = true;
    /* Yayın kartı ekrandaysa durum ve istemci değişince yenilenir. Eskiden durum saklanıp
       çizilmiyordu; istemci listesi de yalnız zaten varsa yenileniyordu, ilk istemci hiç
       görünmüyordu. */
    const sig = (s) => JSON.stringify([s && s.running, s && s.port, s && s.error, ((s && s.clients) || []).map((c) => [c.kind, c.address])]);
    const refresh = (before) => { if (sig(status) !== before && document.querySelector('.stream-panel')) P().rerender(); };
    window.api.onStreamStatus((s) => { const before = sig(status); status = s || status; refresh(before); });
    window.api.onStreamClients((clients) => {
      const before = sig(status);
      status.clients = clients;
      refresh(before);
    });
    try { status = await window.api.streamStatus(); } catch { /* sunucu kapalı */ }
  }

  window.SVStream = { panel, init };
})();
