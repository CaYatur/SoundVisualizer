/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* İLK AÇILIŞ: KARŞILAMA VE KISA TUR, Android (#1118). Kural src/shared/onboarding.js'te,
   masaüstüyle aynı; durum ayrı anahtarda (`ui.onboardingMobile`): bilgisayardan alınan bir yedek
   telefonun karşılamasını kapatmasın.

   Karşılama: ses nereden gelsin (şarkı, sistem sesi, mikrofon, örnek ses), tek dokunuş. Görüntü
   telefonda zaten çiziliyor (örnek sesle); seçim yalnız kaynağı değiştirir. "Atla" ve geri tuşu
   her zaman kapatır; atlamak turu da kapatır.

   Tur: ana ekrandaki gerçek denetimler (sahne kartı, Katmanlar, Kitaplık, zaman çizelgesi) ve en
   sonda Ayarlar › PC'ye Bağlan. Arka plan dokunmaya açık; yalnız balon dokunulur. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell) return;
  const S = window.SVShell;
  const { h, icon, A } = S;
  const R = () => window.SVOnboardingRules;
  const KEY = 'onboardingMobile';
  // Telefonun kendi ayarı: hedef PC iken de durum telefonda kalır
  const cfg = () => (A() && A().config.local && A().config.local()) || {};
  const patchLocal = (p) => (A().config.patchLocal ? A().config.patchLocal(p) : A().config.patch(p));
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  let welcomeClose = null;
  let tour = null; // { steps, i, node, ring, bubble, close, timer }

  function setState(patch) {
    if (!A() || !R()) return;
    patchLocal({ ui: R().withState(cfg().ui, KEY, patch) });
  }
  function state() {
    const c = cfg();
    return (R() && R().read(c.ui && c.ui[KEY])) || { welcome: 'pending', tour: 'pending' };
  }

  // ---- karşılama ----
  const TV = !!(window.__SV_ANDROID && window.__SV_ANDROID.tv);
  const CHOICES = [
    { id: 'player', icon: 'music', title: 'Bir şarkı seçin', sub: TV ? 'Bu cihazdaki bir şarkı; en temiz ses, izin gerekmez' : 'Telefondaki bir şarkı; en temiz ses, izin gerekmez' },
    { id: 'capture', icon: TV ? 'monitor' : 'phone', title: TV ? 'Televizyonun sesi' : 'Telefonun sesi', sub: 'Diğer uygulamaların sesi · Android her oturumda onay ister' },
    { id: 'mic', icon: 'mic', title: 'Mikrofon', sub: 'Ortamdaki ses' },
    { id: 'demo', icon: 'wave', title: 'Örnek ses', sub: 'İzin gerekmez; sonra Ses sekmesinden değiştirin' },
  ];

  function showWelcome() {
    if (welcomeClose) return;
    const list = h('div', { class: 'onb-list', role: 'group', 'aria-label': 'Ses kaynağı' }, CHOICES.map((c) => h('button', {
      class: 'source onb-choice', 'data-choice': c.id, onclick: () => pick(c.id),
    }, [
      h('div', { class: 'ic', 'aria-hidden': 'true' }, [icon(c.icon)]),
      h('div', { class: 'row-text' }, [h('div', { class: 'row-title', text: c.title }), h('div', { class: 'row-sub', text: c.sub })]),
    ])));
    const node = h('div', { class: 'dialog-scrim live onb-scrim', role: 'presentation' }, [
      h('div', { class: 'dialog onb-welcome', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'onbTitle' }, [
        h('div', { class: 'dialog-text', id: 'onbTitle', text: 'Ses nereden gelsin?' }),
        h('div', { class: 'row-sub onb-lead', text: 'Bir kaynak seçin; görüntü hemen sese uyar. Daha sonra Ses sekmesinden değiştirebilirsiniz.' }),
        list,
        h('div', { class: 'btn-row' }, [h('button', { class: 'btn ghost', 'data-onb': 'skip', text: 'Atla', onclick: skipAll })]),
      ]),
    ]);
    // Geri tuşu = Atla
    welcomeClose = S.overlay(node, () => { welcomeClose = null; setState({ welcome: 'skipped', tour: 'skipped' }); });
    const first = list.querySelector('button');
    if (first) first.focus();
  }
  function closeWelcome() {
    if (!welcomeClose) return;
    const f = welcomeClose;
    welcomeClose = null;
    f();
  }
  function skipAll() {
    closeWelcome();
    setState({ welcome: 'skipped', tour: 'skipped' });
  }
  async function pick(id) {
    closeWelcome();
    setState({ welcome: 'done' });
    if (id !== 'demo' && window.SVShellAudio) {
      try { await window.SVShellAudio.choose(id); } catch (e) { /* hata Ses sekmesinde yazılıyor */ }
      const st = A() && A().audio.status ? A().audio.status() : null;
      // İzin ya da seçim olmadıysa kısa söyle; tur yine gelir
      if (!st || (st.state !== 'running' && !(id === 'player' && st.source === 'player'))) S.toast('Ses başlatılamadı. Ses sekmesinden yeniden deneyin.');
    }
    const linkPage = !TV && !pcLinked() && window.SVShellPcLink ? await askPc() : false;
    if (linkPage) {
      // PC'ye Bağlan sayfası açık; tur sayfa kapanınca gelir
      S.openPage(window.SVShellPcLink.page());
      afterSheet(() => { if (state().tour === 'pending') startTour(); });
      return;
    }
    if (state().tour === 'pending') setTimeout(startTour, 500);
  }

  /* "Bilgisayarla bağlamak ister misiniz?" (#1118). Evet: PC'ye Bağlan sayfası (PC'deki QR'ı
     okutma). Geri tuşu ve "Şimdi değil" aynı: sonra Ayarlar › PC'ye Bağlan'dan yapılır. */
  function askPc() {
    return new Promise((resolve) => {
      let close = null;
      const done = (v) => { if (close) { const f = close; close = null; f(); } resolve(v); };
      const node = h('div', { class: 'dialog-scrim live onb-scrim', role: 'presentation' }, [
        h('div', { class: 'dialog onb-welcome onb-pc', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'onbPcTitle' }, [
          h('div', { class: 'onb-pc-ic', 'aria-hidden': 'true' }, [icon('monitor')]),
          h('div', { class: 'dialog-text', id: 'onbPcTitle', text: 'Bilgisayarla bağlamak ister misiniz?' }),
          h('div', { class: 'row-sub onb-lead', text: 'Bilgisayarda SoundVisualizer açıksa telefon onun kumandası olur: sahneleri, katmanları ve sesi buradan yönetirsiniz. İki cihaz aynı Wi-Fi ağında olmalı.' }),
          h('div', { class: 'row-sub onb-lead', text: 'Bilgisayarda Kontrol › Telefon Bağlantısı kartını açıp Başlat\'a basın; çıkan QR kodu bir sonraki ekranda okutun.' }),
          h('div', { class: 'btn-row' }, [
            h('button', { class: 'btn ghost', 'data-onb': 'pc-later', text: 'Şimdi değil', onclick: () => done(false) }),
            h('button', { class: 'btn primary', 'data-onb': 'pc-yes', text: 'Evet, bağla', onclick: () => done(true) }),
          ]),
        ]),
      ]);
      close = S.overlay(node, () => { close = null; resolve(false); });
      const yes = node.querySelector('[data-onb="pc-yes"]');
      if (yes) yes.focus();
    });
  }
  // Alttan açılan sayfa kapanınca bir kez (en çok 10 dakika beklenir)
  function afterSheet(fn) {
    let n = 0;
    const t = setInterval(() => {
      const st = S.state();
      if (!st.sheet || ++n > 1200) { clearInterval(t); if (!st.sheet) setTimeout(fn, 300); }
    }, 500);
  }

  // ---- tur ----
  function pcLinked() {
    const st = window.SVShellPcLink && window.SVShellPcLink.state ? window.SVShellPcLink.state() : null;
    return !!(st && st.saved && st.saved.length);
  }
  function steps() {
    const q = (s) => () => document.querySelector('#sv-shell ' + s);
    const list = [
      { title: 'Sahne', text: 'Başlığa dokunup sahneyi adlandırın ve kaydedin. Otomatik VJ görünümü müzikle kendisi değiştirir.', target: q('.scene-card') },
      { title: 'Katmanlar', text: 'Görselleştirici, zemin, MilkDrop, yazı ve logo buradan eklenir ve ayarlanır.', target: q('[data-tab="layers"]') },
      { title: 'Kitaplık', text: 'Hazır şablonlar, MilkDrop presetleri ve kayıtlı sahneleriniz burada.', target: q('[data-tab="library"]') },
      { title: 'Zaman çizelgesi', text: 'Bir şarkının üzerine sahne klipleri dizin; Dışa Aktar ile videoya çevirin.', target: q('[data-tour="timeline"]') },
    ];
    if (pcLinked()) {
      list.push({ title: 'Bilgisayarınız', text: 'Bu telefon bir bilgisayarla eşleşmiş. Üstteki çipten telefonu ya da bilgisayarı hedef seçersiniz.', target: q('.target-chip') });
    } else {
      list.push({
        title: 'PC\'ye bağlanın', text: 'Bilgisayardaki CaYaDev SoundVisualizer\'da Telefon Bağlantısı\'nı açın, sonra burada PC\'ye Bağlan ile QR kodu okutun. Telefon kumanda ve editör olur. İsteğe bağlı.',
        go: () => S.open('settings'), target: q('[data-tour="pclink"]'),
      });
    }
    return list;
  }

  function startTour() {
    if (tour || welcomeClose || !R()) return;
    const ring = h('div', { class: 'onb-ring', 'aria-hidden': 'true' });
    const bubble = h('div', { class: 'onb-bubble', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'onbStepTitle', 'aria-describedby': 'onbStepText' });
    const node = h('div', { class: 'dialog-scrim onb-tour', role: 'presentation' }, [ring, bubble]);
    tour = { steps: steps(), i: 0, node, ring, bubble, close: null, timer: 0 };
    // Geri tuşu = turu atla
    tour.close = S.overlay(node, () => finish('skipped', true));
    tour.timer = setInterval(place, 300);
    show(0);
  }
  function finish(result, removed) {
    if (!tour) return;
    clearInterval(tour.timer);
    if (!removed && tour.close) tour.close();
    tour = null;
    setState({ tour: result });
  }
  function show(i) {
    if (!tour) return;
    tour.i = Math.max(0, Math.min(tour.steps.length - 1, i));
    const st = tour.steps[tour.i];
    if (st.go) { try { st.go(); } catch (e) { /* sayfa açılamadı: not olarak kalır */ } } else if (S.state().sheet) S.close();
    const last = tour.i === tour.steps.length - 1;
    const n = tour.steps.length;
    const dots = h('div', { class: 'onb-dots', role: 'img', 'aria-label': tr('Adım {n} / {m}').replace('{n}', String(tour.i + 1)).replace('{m}', String(n)) },
      tour.steps.map((_, k) => h('i', { class: k === tour.i ? 'on' : '' })));
    tour.bubble.replaceChildren(
      h('div', { class: 'onb-step-title', id: 'onbStepTitle', text: st.title }),
      h('div', { class: 'onb-step-text', id: 'onbStepText', text: st.text }),
      h('div', { class: 'onb-step-foot' }, [
        dots,
        h('div', { class: 'onb-btns' }, [
          h('button', { class: 'btn ghost', 'data-onb': 'skip', text: 'Turu atla', onclick: () => finish('skipped') }),
          tour.i > 0 ? h('button', { class: 'btn ghost', text: 'Önceki', onclick: () => show(tour.i - 1) }) : null,
          h('button', { class: 'btn primary', 'data-onb': 'next', text: last ? 'Bitir' : 'Sonraki', onclick: () => (last ? finish('done') : show(tour.i + 1)) }),
        ]),
      ]),
    );
    requestAnimationFrame(() => requestAnimationFrame(place));
  }
  /* Balon hedefin üstüne ya da altına; hedef görünmüyorsa ekranın ortasında not olarak. */
  function place() {
    if (!tour) return;
    const st = tour.steps[tour.i];
    let t = null;
    try { t = st.target(); } catch (e) { t = null; }
    const host = tour.node.getBoundingClientRect();
    const r = t && t.isConnected ? t.getBoundingClientRect() : null;
    const vw = host.width || window.innerWidth;
    const vh = host.height || window.innerHeight;
    const b = tour.bubble;
    const bh = b.offsetHeight || 160;
    const ok = r && r.width > 2 && r.height > 2 && r.bottom > host.top && r.top < host.top + vh;
    if (!ok) {
      tour.ring.hidden = true;
      b.classList.add('is-note');
      b.style.top = Math.max(16, (vh - bh) / 2) + 'px';
      return;
    }
    b.classList.remove('is-note');
    const ring = tour.ring;
    ring.hidden = false;
    const top = r.top - host.top - 4;
    const left = r.left - host.left - 4;
    ring.style.top = top + 'px';
    ring.style.left = left + 'px';
    ring.style.width = (r.width + 8) + 'px';
    ring.style.height = (r.height + 8) + 'px';
    // Hedef ekranın alt yarısındaysa balon üstte, değilse altta
    const below = top + r.height + 18;
    const above = top - 14 - bh;
    b.style.top = (top + r.height / 2 > vh / 2 ? Math.max(16, above) : Math.min(vh - bh - 16, below)) + 'px';
  }

  // ---- açılış ----
  function boot() {
    if (!R() || !A() || !A().config.firstRun) return;
    const first = A().config.firstRun();
    if (first == null) return; // profil okunamadı: hiçbir şey gösterme, hiçbir şey yazma
    const d = R().decide(cfg().ui, { key: KEY, existing: !first, automation: false });
    if (d.write) patchLocal({ ui: R().withState(cfg().ui, KEY, { welcome: d.welcome, tour: d.tour }) });
    if (!d.show) return;
    if (d.welcome === 'pending') showWelcome();
    else if (d.tour === 'pending') setTimeout(startTour, 600);
  }
  function waitReady(n) {
    if (S.ready()) { setTimeout(boot, 400); return; }
    if (n > 200) return;
    setTimeout(() => waitReady(n + 1), 100);
  }
  if (A() && A().config && A().config.ready) A().config.ready().then(() => waitReady(0), () => {});

  // ---- Ayarlar › İlk açılış ----
  function settingsRows(U) {
    return [
      // Karşılama turla birlikte geri gelir (masaüstündeki gibi); yalnız welcome yazılınca tur hiç gelmiyordu
      U.toggle({ label: 'Karşılamayı bir sonraki açılışta göster', value: state().welcome === 'pending', def: false,
        onChange: (v) => setState(v ? { welcome: 'pending', tour: 'pending' } : { welcome: 'done', tour: 'done' }) }),
      h('div', { class: 'divider flush' }),
      h('button', { class: 'ctl-row nav-row', 'data-onb': 'replay', onclick: () => { setState({ tour: 'pending' }); S.close(); setTimeout(startTour, 250); } }, [
        icon('play'),
        h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: 'Turu yeniden oynat' }), h('div', { class: 'row-sub', text: 'Ana ekrandaki denetimleri kısaca gösterir' })]),
        icon('chevron-right'),
      ]),
    ];
  }

  window.SVShellOnboarding = Object.freeze({ showWelcome, startTour, settingsRows, isOpen: () => !!(welcomeClose || tour), _state: state });
})();
