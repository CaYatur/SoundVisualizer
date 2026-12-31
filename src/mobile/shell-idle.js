/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* EKRAN KORUYUCU VE CANLI DUVAR KÂĞIDI ayarları (Görüntüleme sayfasından). İkisini de Android
   açar; burada hangi sahnenin, nasıl çizileceği seçilir (`power.idle`, src/mobile/solo.js).
   Seçimler telefonundur, hedef bilgisayar olsa da. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI || !window.SVSolo) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon, A } = S;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const TV = !!(window.__SV_ANDROID && window.__SV_ANDROID.tv); // televizyonda duvar kâğıdı yok
  const own = () => (A() && A().config.local()) || {};
  const get = (kind) => window.SVSolo.options(own(), kind);
  function put(kind, p) {
    const power = own().power || {};
    const idle = Object.assign({}, power.idle);
    idle[kind] = Object.assign({}, idle[kind], p);
    A().config.patchLocal({ power: Object.assign({}, power, { idle }) });
  }
  const scenes = () => (Array.isArray(own().scenes) ? own().scenes.filter((s) => s && s.id) : []);
  function sceneName(kind) {
    const id = get(kind).scene;
    const sc = id && scenes().find((s) => s.id === id);
    return sc ? sc.name || '' : tr('Uygulamadaki son sahne');
  }
  function row(title, sub, on, onChange) {
    return h('div', { class: 'ctl-row' }, [
      h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: title }), sub ? h('div', { class: 'row-sub', text: sub }) : null].filter(Boolean)),
      h('button', { class: 'toggle', role: 'switch', 'aria-label': title, 'aria-checked': on ? 'true' : 'false', onclick: () => onChange(!on) }),
    ]);
  }

  const KIND = {
    dream: {
      title: 'Ekran koruyucu', open: () => A().idle.dream(), button: 'Android\'in ekran koruyucu ayarı',
      intro: 'Telefon şarjda ya da yuvadayken sahne ekranda kalır. Açılan ekranda CaYaDev SoundVisualizer\'ı ve ne zaman başlayacağını seçin.',
      fail: 'Bu telefonda ekran koruyucu ayarı bulunamadı. Bazı üreticiler onu kaldırıyor.',
    },
    wall: {
      title: 'Canlı duvar kâğıdı', open: () => A().idle.wall(), button: 'Duvar kâğıdı yap',
      intro: 'Sahne ana ekranın arkasında çizilir. Görünmediğinde ve pil tasarrufunda durur; yine de durağan bir resimden daha çok pil harcar.',
      fail: 'Bu telefonda canlı duvar kâğıdı seçme ekranı bulunamadı.',
    },
  };
  /* Xiaomi: pencere izni yoksa ekran koruyucu sessizce açılmıyor. İzin ekranından dönünce yeniden bakılır. */
  function gateCard(body) {
    const slot = h('div', { hidden: 'hidden' });
    body.appendChild(slot);
    const look = () => A().idle.gate().then((r) => {
      const st = (r && r.state) || 'ok';
      slot.hidden = st === 'ok';
      slot.replaceChildren();
      if (st === 'ok') return;
      slot.appendChild(U.card([
        h('div', { class: 'row-title small', text: 'Xiaomi için iki izin gerekiyor' }),
        h('div', { class: 'row-sub', text: 'Ekran koruyucunun görünmesi için "Diğer izinler" bölümünden şu ikisini açın: "Kilit ekranında göster" ve "Arka planda çalışırken açılır pencere göster".' }),
        h('button', { class: 'btn', text: 'İzin ekranını aç', onclick: () => { A().idle.permission().catch(() => {}); } }),
      ]));
    }, () => {});
    const back = () => {
      if (!slot.isConnected) { document.removeEventListener('visibilitychange', back); return; }
      if (document.visibilityState === 'visible') look();
    };
    document.addEventListener('visibilitychange', back);
    look();
  }
  function page(kind) {
    const K = KIND[kind];
    return {
      size: 'tall',
      title: K.title,
      render(body, ctx) {
        const o = get(kind);
        body.appendChild(h('div', { class: 'row-sub', text: K.intro }));
        body.appendChild(h('button', { class: 'btn primary', onclick: () => {
          // Android bizim hizmetimizi hemen açar: seçimler önce dosyaya
          A().config.flush().then(K.open).catch(() => { S.alert(K.fail); });
        } }, [icon(kind === 'dream' ? 'gear' : 'image'), h('span', { text: K.button })]));
        if (kind === 'dream') gateCard(body);
        body.appendChild(U.card([
          h('button', { class: 'ctl-row nav-row', onclick: () => {
            S.choose('Sahne', [['', tr('Uygulamadaki son sahne')]].concat(scenes().map((s) => [s.id, s.name || ''])), o.scene).then((v) => { if (v != null) { put(kind, { scene: v }); ctx.refresh(); } });
          } }, [icon('layers'), h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: 'Sahne' }), h('div', { class: 'row-sub', text: sceneName(kind) })]), icon('chevron-right')]),
          h('div', { class: 'divider flush' }),
          U.seg({ label: 'Kare sınırı', options: [['15', '15'], ['20', '20'], ['30', '30']], value: String(o.fps), def: String(window.SVSolo.DEF[kind].fps), onChange: (v) => put(kind, { fps: +v }) }),
          row('Çalan sese tepki ver', 'Uygulamaya ses izni verildiyse telefonda çalan müzikle hareket eder. Medya sesi kapalıyken tepki vermez. Mikrofon kullanılmaz.', o.sound !== false, (v) => { put(kind, { sound: v }); ctx.refresh(); }),
        ]));
        if (kind === 'dream') {
          body.appendChild(U.card([
            row('Saat', '', o.clock !== false, (v) => { put(kind, { clock: v }); ctx.refresh(); }),
            row('Çalan parça', 'Bildirim erişimi verildiyse başka uygulamalarda çalanı da gösterir.', o.song !== false, (v) => { put(kind, { song: v }); ctx.refresh(); }),
            row('Karanlık oda', 'Ekranın ışığını kısar.', o.dim === true, (v) => { put(kind, { dim: v }); ctx.refresh(); }),
          ]));
        }
      },
      onConfig(ctx) { ctx.refresh(); },
    };
  }

  function card(ctx) {
    if (!A() || !A().idle) return null;
    const nav = (kind, ic) => h('button', { class: 'ctl-row nav-row', onclick: () => ctx.push(page(kind)) }, [
      icon(ic), h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: KIND[kind].title }), h('div', { class: 'row-sub', text: sceneName(kind) })]), icon('chevron-right'),
    ]);
    return h('div', { class: 'card nav-card' }, [nav('dream', 'moon')].concat(TV ? [] : [h('div', { class: 'divider flush' }), nav('wall', 'image')]));
  }
  window.SVShellIdle = Object.freeze({ card, page });
})();
