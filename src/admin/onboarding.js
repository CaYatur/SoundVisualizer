/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* İLK AÇILIŞ: KARŞILAMA VE KISA TUR, masaüstü panel (#1118). Kural src/shared/onboarding.js'te.

   Karşılama tek iş yapar: ses nereden gelsin, tek tıkla görselleştirme açılsın. Reklam, slogan,
   özellik listesi yok. "Atla" ve Esc her zaman hazır; atlamak hem karşılamayı hem turu kapatır.

   Tur bir pencere değil: arka plan tıklamayı GEÇİRİR (pointer-events: none), yalnız açıklama
   balonu tıklanır. Adımlar gerçek denetimleri gösterir; hedef görünmüyorsa (dar pencere, Basit
   görünüm) balon ekranın altında yerinde bir not olarak durur.

   Karşılama ve tur yalnız bu pencerede; görselleştirici ve yayın çıkışında hiçbir zaman. */
(function () {
  const R = () => window.SVOnboardingRules;
  const P = () => window.SVPanel;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s) || s;
  const KEY = 'onboarding';

  let welcomeNode = null;
  let tour = null; // { steps, i, node, ring, bubble, target, timer }
  let lastFocus = null;

  // ---- durum ----
  function setState(patch) {
    const p = P();
    if (!p) return;
    const c = p.cfg();
    c.ui = R().withState(c.ui, KEY, patch);
    p.push(true);
  }
  function state() {
    const p = P();
    const c = p && p.cfg();
    return (c && R().read(c.ui && c.ui[KEY])) || { welcome: 'pending', tour: 'pending' };
  }

  // ---- karşılama ----
  function el(tag, attrs, kids) { return P().el(tag, attrs, kids); }

  /* Ev sahibi bu yeteneği destekliyor mu (shared/capabilities.js). Kural yüklü değilse ya da
     SV_CAPS yoksa (masaüstü, Android) her şey desteklenir: masaüstü davranışı değişmez.
     Tarayıcı sürümünde sistem sesi ve telefon bağlantısı yok. */
  function can(name) {
    const C = window.SVCaps;
    return !C || typeof C.has !== 'function' || C.has(name);
  }

  /* Kaynak seçenekleri: sistem sesi, (varsa) uygulamalar, (varsa) mikrofon, örnek ses. */
  function choices() {
    const p = P();
    const out = can('systemAudio')
      ? [{ id: 'system', icon: 'speaker', title: 'Bilgisayarın sesi', sub: 'Hoparlörden ya da kulaklıktan çalan her şey', sources: ['default'] }]
      : [];
    const apps = can('appAudio') && p.audioApps ? p.audioApps() : [];
    if (apps.length) out.push({ id: 'app', icon: 'window', title: 'Bir uygulamanın sesi', sub: 'Yalnız seçtiğiniz uygulama dinlenir', apps });
    const mics = (p.audioDevices() || []).filter((d) => d && d.kind === 'input');
    if (mics.length) {
      const mic = mics.find((d) => d.isDefault) || mics[0];
      out.push({ id: 'mic', icon: 'mic', title: 'Mikrofon', sub: mic.name, raw: true, sources: [mic.name] });
    }
    out.push({ id: 'demo', icon: 'wave', title: 'Örnek ses', sub: 'İzin ya da aygıt gerekmez', sources: ['demo'] });
    return out;
  }

  function choiceButton(c, onPick) {
    return el('button', {
      class: 'btn onb-choice', type: 'button', 'data-choice': c.id,
      onclick: () => onPick(c),
    }, [
      el('span', { class: 'onb-choice-ic', 'data-icon': c.icon, 'aria-hidden': 'true' }),
      el('span', { class: 'onb-choice-text' }, [
        el('span', { class: 'onb-choice-title', text: tr(c.title) }),
        el('span', { class: 'onb-choice-sub', text: c.raw ? c.sub : tr(c.sub) }),
      ]),
    ]);
  }

  // Tarayıcı sürümü (src/web-app/web-host.js kuruyor). Masaüstü ve Android'de SV_CAPS yok.
  const isWeb = () => !!(window.SV_CAPS && window.SV_CAPS.web === true);

  /* ---- web karşılaması ----
     Tarayıcıda ses kaynakları başka (dosya, sekme sesi, mikrofon) ve sistem sesi, ışıklar, ağ,
     telefon bağlantısı yok. Karşılama hem ilk sesi seçtirir (web sürümünün kendi ilk açılış ses
     penceresinin yerine) hem de ürünü tanıtıp bilgisayar ve Android uygulamalarını önerir. */
  function webChoices() {
    const caps = window.SV_CAPS || {};
    const out = [{ id: 'file', icon: 'music', title: 'Ses dosyası', sub: 'Bilgisayarınızdan bir şarkı açın; adı, kapağı ve sözleri de gelir' }];
    if (caps.displayAudio) out.push({ id: 'share', icon: 'share', title: 'Sekme sesi', sub: 'Müzik çalan bir sekmeyi sesiyle paylaşın' });
    if (caps.microphone) out.push({ id: 'mic', icon: 'mic', title: 'Mikrofon', sub: 'Ortamdaki sesi dinler; tarayıcı izin ister' });
    out.push({ id: 'demo', icon: 'wave', title: 'Örnek ses', sub: 'İzin ya da dosya gerekmez' });
    return out;
  }

  function appCard(icon, title, text, href, track) {
    return el('a', { class: 'onb-app', href, target: '_blank', rel: 'noopener', 'data-app': track }, [
      el('span', { class: 'onb-app-ic', 'data-icon': icon, 'aria-hidden': 'true' }),
      el('span', { class: 'onb-app-text' }, [
        el('span', { class: 'onb-app-title', text: tr(title) }),
        el('span', { class: 'onb-app-sub', text: tr(text) }),
      ]),
      el('span', { class: 'onb-app-go', 'data-icon': 'arrow-right', 'aria-hidden': 'true' }),
    ]);
  }

  function showWebWelcome() {
    const dock = window.SVWebDock;
    // Web sürümünün kendi ilk açılış ses penceresi bunun yerine geçmesin
    try { window.localStorage.setItem('sv-web:audio-intro', '1'); } catch (e) { /* */ }
    if (dock && dock.close) dock.close();
    const links = R().androidLinks(window.SVI18n && window.SVI18n.locale);
    const list = el('div', { class: 'onb-choices', role: 'group', 'aria-label': tr('Ses kaynağı') });
    webChoices().forEach((c) => list.appendChild(choiceButton(c, (x) => {
      // Tıklamanın içinde: ses bağlamı, izin penceresi ve dosya seçici kullanıcı hareketi ister
      if (dock && dock.pick) dock.pick(x.id);
      closeWelcome();
      setState({ welcome: 'done' });
      if (x.id === 'file' && dock && dock.open) setTimeout(dock.open, 300);
      if (state().tour === 'pending') setTimeout(startTour, x.id === 'file' ? 1500 : 600);
    })));
    const apps = el('div', { class: 'onb-apps' }, [
      el('div', { class: 'onb-apps-title', text: tr('Uygulamalarda daha fazlası') }),
      el('div', { class: 'onb-apps-lead', text: tr('Web sürümü tarayıcının izin verdiği kadarını yapar. Uygulamalar ücretsiz ve açık kaynak.') }),
      el('div', { class: 'onb-apps-row' }, [
        appCard('monitor', 'Bilgisayar uygulaması',
          'Windows, macOS, Linux: sistem ve uygulama sesi, ışıklar, OBS, birden çok ekran, kare atlamayan video.',
          links.product, 'desktop'),
        appCard('phone', 'Android uygulaması',
          'Telefonda görselleştirme; bilgisayardaki uygulamayı telefondan yönetme.',
          links.page, 'android'),
      ]),
    ]);
    const skip = el('button', { class: 'btn ghost', type: 'button', text: tr('Atla'), title: tr('Atla (Esc)'), onclick: skipAll });
    const titleId = 'onbWelcomeTitle';
    welcomeNode = el('div', { class: 'ask-backdrop onb-backdrop' }, [
      el('div', { class: 'ask-panel onb-welcome onb-web', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
        el('div', { class: 'ask-title', id: titleId, text: tr('SoundVisualizer\'a hoş geldiniz') }),
        el('div', { class: 'ask-text', text: tr('Müziğe tepki veren sahneler, katmanlar ve MilkDrop presetleri; kurulum gerekmeden tarayıcıda. Başlamak için sesin nereden geleceğini seçin.') }),
        list,
        apps,
        el('div', { class: 'ask-actions' }, [skip]),
      ]),
    ]);
    lastFocus = document.activeElement;
    document.body.appendChild(welcomeNode);
    document.addEventListener('keydown', onWelcomeKey, true);
    if (window.SVIcons) window.SVIcons.hydrate(welcomeNode);
    const first = list.querySelector('button');
    if (first) first.focus();
  }

  function showWelcome() {
    if (welcomeNode || !document.body) return;
    if (isWeb()) { showWebWelcome(); return; }
    const list = el('div', { class: 'onb-choices', role: 'group', 'aria-label': tr('Ses kaynağı') });
    const pick = (c) => {
      if (c.apps) { showApps(c.apps); return; }
      start(c.sources);
    };
    const showApps = (apps) => {
      list.replaceChildren();
      apps.slice(0, 8).forEach((a) => list.appendChild(choiceButton({
        id: 'app', icon: 'window', title: a.label || a.match, sub: 'Uygulama Sesi',
        sources: [{ kind: 'app', match: a.match, label: a.label }],
      }, (x) => start(x.sources))));
      list.appendChild(el('button', { class: 'btn ghost small onb-back', type: 'button', text: tr('Kaynaklara dön'), onclick: fill }));
      if (window.SVIcons) window.SVIcons.hydrate(list);
      const first = list.querySelector('button');
      if (first) first.focus();
    };
    function fill() {
      list.replaceChildren();
      choices().forEach((c) => list.appendChild(choiceButton(c, pick)));
      if (window.SVIcons) window.SVIcons.hydrate(list);
      const first = list.querySelector('button');
      if (first) first.focus();
    }
    const skip = el('button', { class: 'btn ghost', type: 'button', text: tr('Atla'), title: tr('Atla (Esc)'), onclick: skipAll });
    const titleId = 'onbWelcomeTitle';
    welcomeNode = el('div', { class: 'ask-backdrop onb-backdrop' }, [
      el('div', { class: 'ask-panel onb-welcome', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [
        el('div', { class: 'ask-title', id: titleId, text: tr('Ses nereden gelsin?') }),
        el('div', { class: 'ask-text', text: tr('Bir kaynak seçin; görselleştirme hemen açılır. Daha sonra Ses sayfasından değiştirebilirsiniz.') }),
        list,
        el('div', { class: 'ask-actions' }, [skip]),
      ]),
    ]);
    lastFocus = document.activeElement;
    document.body.appendChild(welcomeNode);
    document.addEventListener('keydown', onWelcomeKey, true);
    fill();
  }

  function closeWelcome() {
    if (!welcomeNode) return;
    welcomeNode.remove();
    welcomeNode = null;
    document.removeEventListener('keydown', onWelcomeKey, true);
    if (lastFocus && lastFocus.isConnected && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }
  function onWelcomeKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); skipAll(); return; }
    // Odak pencerede kalsın (Tab döngüsü)
    if (e.key === 'Tab' && welcomeNode) {
      const f = [...welcomeNode.querySelectorAll('button:not([disabled]), a[href]')];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  // Atla: karşılama da tur da bir daha kendiliğinden açılmaz; ses ve ekran değişmez
  function skipAll() {
    closeWelcome();
    setState({ welcome: 'skipped', tour: 'skipped' });
  }

  async function start(sources) {
    const p = P();
    closeWelcome();
    setState({ welcome: 'done' });
    try {
      p.setAudioSources(sources);
      await p.openVisualizerNow();
    } catch (e) {
      // Aygıt ve izin hataları panelin kendi bandında (diagnosticText) görünür; tur yine sunulur
      console.warn('[onboarding] başlatılamadı: ' + ((e && e.message) || e));
    }
    /* Telefon adımı: yeni profilde eşleşmiş telefon yoksa. Karşılama Ayarlar'dan yeniden
       istendiyse bütün akış (karşılama → telefon → tur) yeniden gösterilir; telefon zaten
       eşleşmişse pencere bunu söyler, başka bir telefon eklenebilir. */
    if (can('network')) {
      const paired = phonePaired() || (await hasPhones());
      if (replay || !paired) await phoneFlow({ paired });
    }
    if (state().tour === 'pending') setTimeout(startTour, 400);
  }
  let replay = false; // karşılama kullanıcının isteğiyle geri geldi (yeni profil değil)

  // ---- telefonu bağla: sor → indir (QR) → eşleştir; hepsi aynı pencerede ----
  // Eşleşmiş telefon var mı (bağlı olmasa da): kayıt ana süreçte, ayarlarda değil
  async function hasPhones() {
    try {
      const a = window.api || {};
      if (!a.phoneLinkStatus) return false;
      const s = await a.phoneLinkStatus();
      return !!(s && Array.isArray(s.devices) && s.devices.length);
    } catch (e) { return false; }
  }
  let phoneNode = null;
  /* Karşılamadan sonra bir kez sorulur; Ayarlar › İlk Açılış'tan yeniden açılabilir. Söz verir:
     pencere kapanınca (Evet ya da Hayır) tur sürer. */
  function phoneFlow(opts) {
    if (phoneNode || !document.body || !P()) return Promise.resolve();
    const paired = !!(opts && opts.paired);
    return new Promise((resolve) => {
      const links = R().androidLinks(window.SVI18n && window.SVI18n.locale);
      const body = el('div', { class: 'onb-phone-body' });
      const actions = el('div', { class: 'ask-actions' });
      const titleId = 'onbPhoneTitle';
      const title = el('div', { class: 'ask-title', id: titleId });
      const panel = el('div', { class: 'ask-panel onb-welcome onb-phone', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, [title, body, actions]);
      phoneNode = el('div', { class: 'ask-backdrop onb-backdrop' }, [panel]);
      const prevFocus = document.activeElement;
      let poll = null;
      let turnedOn = false; // bağlantıyı bu pencere mi açtı
      /* Bağlantıyı bu pencere açtıysa ve telefon eşleşmeden vazgeçildiyse (Önceki, Sonra, Esc) geri
         kapatılır: "sonra" diyen kullanıcının bilgisayarı ağda açık ve görünür kalmasın. */
      const undoLink = async () => {
        if (!turnedOn) return;
        turnedOn = false;
        let paired = false;
        try {
          const a = window.api || {};
          const st = a.phoneLinkStatus ? await a.phoneLinkStatus() : null;
          paired = !!(st && Array.isArray(st.devices) && st.devices.length);
        } catch (e) { paired = false; }
        if (paired) return;
        const p = P();
        const c = p && p.cfg();
        if (!c || !c.phoneLink) return;
        c.phoneLink.enabled = false;
        p.push(true);
        if (window.SVPhoneLinkPanel) setTimeout(window.SVPhoneLinkPanel.refresh, 400);
      };
      // keep: "Bitti" (bağlantı açık kalır); öteki çıkışlar açtığımız bağlantıyı geri alır
      const close = (keep) => {
        if (!phoneNode) return;
        if (keep !== true) undoLink();
        clearInterval(poll);
        phoneNode.remove();
        phoneNode = null;
        document.removeEventListener('keydown', onKey, true);
        if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus();
        resolve();
      };
      const btn = (text, cls, run) => el('button', { class: 'btn ' + cls, type: 'button', text: tr(text), onclick: run });
      const setActions = (list) => { actions.replaceChildren(...list); const last = list[list.length - 1]; if (last) last.focus(); };
      const frame = () => el('div', { class: 'onb-phone-frame', 'aria-hidden': 'true' }, [
        el('img', { src: '../../assets/onboarding/phone-' + links.lang + '.webp', alt: '', width: '540', height: '1200', draggable: 'false' }),
      ]);
      const link = (text, href) => el('a', { class: 'onb-link', href, target: '_blank', rel: 'noopener', text: tr(text) });

      function ask() {
        title.textContent = tr('Android telefonunuzu da bağlamak ister misiniz?');
        body.replaceChildren(el('div', { class: 'onb-phone-row' }, [
          frame(),
          el('div', { class: 'onb-phone-side' }, [
            el('div', { class: 'ask-text', text: tr('Telefon bu bilgisayarın kumandası olur: sahne değiştirir, katmanları düzenler, telefonun sesini görselleştirmeye verir, dosya gönderir.') }),
            el('div', { class: 'ask-text onb-muted', text: tr('Telefonla bilgisayar aynı Wi-Fi ağında olmalı. Bunu sonra Kontrol › Telefon Bağlantısı kartından da yapabilirsiniz.') }),
            paired ? el('div', { class: 'ask-text onb-muted', text: tr('Bu bilgisayarla eşleşmiş bir telefon zaten var. İsterseniz başka bir telefon da ekleyebilirsiniz.') }) : null,
          ].filter(Boolean)),
        ]));
        setActions([btn('Şimdi değil', 'ghost', () => close()), btn('Evet, bağla', 'primary', download)]);
      }

      function download() {
        title.textContent = tr('Uygulamayı telefona kurun');
        const qr = el('div', { class: 'pl-qr onb-qr', role: 'img', 'aria-label': tr('Android uygulamasını indirme QR kodu') });
        // QR siyah-beyaz kalır (okuyucular renkli koddan hoşlanmıyor)
        qr.innerHTML = window.SVQr ? window.SVQr.svg(links.download, { ecc: 'M', label: tr('Android uygulamasını indirme QR kodu') }) : '';
        const steps = el('ol', { class: 'onb-steps' }, [
          'Telefonun kamerasıyla bu QR kodu okutun; indirme başlar.',
          'İnen dosyaya dokunun. Android bilinmeyen kaynaktan kuruluma izin isterse bu kez izin verin.',
          'Kurulum bitince SoundVisualizer\'ı telefonda açın ve aşağıdaki düğmeye basın.',
        ].map((s) => el('li', { text: tr(s) })));
        body.replaceChildren(el('div', { class: 'onb-phone-row' }, [
          el('div', { class: 'onb-qr-box' }, [qr, el('div', { class: 'onb-qr-url', text: links.download.replace(/^https:\/\//, '') })]),
          el('div', { class: 'onb-phone-side' }, [
            steps,
            el('div', { class: 'onb-links' }, [link('Ürün sayfası', links.page), link('GitHub sürümleri', links.releases)]),
          ]),
        ]));
        setActions([btn('Önceki', 'ghost', ask), btn('Sonra', 'ghost', () => close()), btn('Kurdum, bağlan', 'primary', pair)]);
      }

      function pair() {
        title.textContent = tr('Telefonu bağlayın');
        const p = P();
        const c = p.cfg();
        if (!c.phoneLink) c.phoneLink = { enabled: false, discoverable: true };
        if (c.phoneLink.enabled !== true) { c.phoneLink.enabled = true; turnedOn = true; p.push(true); }
        const host = el('div', { class: 'onb-pair' });
        const fill = () => { if (window.SVPhoneLinkPanel) host.replaceChildren(window.SVPhoneLinkPanel.panel({ compact: true })); };
        body.replaceChildren(
          el('div', { class: 'ask-text', text: tr('Telefonda Ayarlar › PC\'ye Bağlan\'ı açın ve buradaki QR kodu okutun. Telefonda çıkan sayıyı burada onaylayın.') }),
          host,
        );
        fill();
        // Bağlantı hizmeti açılınca eşleşme kodu kendiliğinden istenir; "Telefon Ekle"ye basmak gerekmesin
        let tries = 0;
        clearInterval(poll);
        poll = setInterval(() => {
          const a = window.api || {};
          if (++tries > 20 || !phoneNode || !a.phoneLinkNewCode) { clearInterval(poll); return; }
          a.phoneLinkNewCode().then((code) => {
            if (!code) return;
            clearInterval(poll);
            if (window.SVPhoneLinkPanel) window.SVPhoneLinkPanel.refresh();
          }).catch(() => {});
        }, 500);
        setActions([btn('Önceki', 'ghost', () => { undoLink(); download(); }), btn('Sonra', 'ghost', () => close()), btn('Bitti', 'primary', () => close(true))]);
      }

      // Üstte başka bir pencere (eşleşme sayısı onayı) açıksa tuşlar onundur
      const onTop = () => { const all = document.querySelectorAll('.ask-backdrop'); return all[all.length - 1] === phoneNode; };
      function onKey(e) {
        if (!phoneNode || !onTop()) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
        if (e.key === 'Tab') {
          const f = [...phoneNode.querySelectorAll('button:not([disabled]), a[href], input, select')].filter((x) => x.offsetParent !== null);
          if (!f.length) return;
          const i = f.indexOf(document.activeElement);
          if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
        }
      }
      document.body.appendChild(phoneNode);
      document.addEventListener('keydown', onKey, true);
      ask();
    });
  }

  // ---- tur ----
  function phonePaired() {
    const chip = document.getElementById('phoneChip');
    return !!(chip && !chip.hidden);
  }
  function steps() {
    const p = P();
    const list = [
      { id: 'mode', title: 'Görünümü değiştirin', text: 'Raf, seçili katmanın görünümünü değiştirir: görselleştirici, zemin ya da MilkDrop. Bir karta tıklamak yeter.',
        go: () => p.setCategory('scene'), target: () => document.getElementById('svShelf') },
      { id: 'templates', title: 'Hazır şablonlar', text: 'Kitaplık › Hazır Şablonlar, renk ve hareketi tek tıkla değiştirir. Sahneniz bozulmaz; beğenmezseniz geri alın.',
        go: () => p.goToCard('library', 'templates'), target: () => document.querySelector('[data-card="templates"]') },
    ];
    // Tarayıcıda ses kaynağı ve dosya oynatma üst çubuktaki ses düğmesinin penceresinde
    if (isWeb()) {
      list.unshift({ id: 'audio', title: 'Ses kaynağı', text: 'Kaynağı buradan değiştirirsiniz: ses dosyası, sekme sesi, mikrofon ya da örnek ses. Dosya açıkken ileri-geri sarma da bu pencerede.',
        go: () => p.setCategory('scene'), target: () => document.getElementById('audioChip') });
    }
    if (!(p.visualizerOpen && p.visualizerOpen())) {
      list.push(isWeb()
        ? { id: 'open', title: 'Görselleştirmeyi açın', text: 'Bu düğme görselleştirmeyi ayrı bir pencerede açar. Pencereyi projeksiyona ya da ikinci ekrana taşıyıp F11 ile tam ekran yapabilirsiniz.',
          go: null, target: () => document.getElementById('openBtn') }
        : { id: 'open', title: 'Görselleştirmeyi açın', text: 'Bu düğme görselleştirmeyi seçili ekranlarda açar. Ekranları yanındaki menüden seçersiniz.',
          go: null, target: () => document.getElementById('openBtn') });
    }
    // Yayın sunucusu ve telefon bağlantısı yalnız ağ erişimi olan ev sahibinde (tarayıcıda yok)
    if (can('localServer')) {
      list.push({ id: 'stream', title: 'Yayın ve OBS', text: 'Çıktı › Yayın Sunucusu açıkken görüntü OBS\'e tarayıcı kaynağı olarak eklenir.',
        go: () => p.goToCard('output', 'stream'), target: () => document.querySelector('[data-card="stream"]') });
    }
    if (!can('network')) {
      // telefon adımı yok
    } else if (phonePaired()) {
      list.push({ id: 'phone', title: 'Telefon bağlı', text: 'Telefonunuz bu bilgisayara bağlı. Bu simgeye tıklayınca bağlantının ayrıntıları açılır.',
        go: null, target: () => document.getElementById('phoneChip') });
    } else {
      list.push({ id: 'phone', title: 'Telefondan yönetin', text: 'Telefondan yönetmek için burada Başlat\'a basın, sonra Android uygulamasında Ayarlar › PC\'ye Bağlan ile QR kodu okutun. İsteğe bağlı.',
        go: () => p.goToCard('control', 'phoneLink'), target: () => document.querySelector('[data-card="phoneLink"]') });
    }
    list.push({ id: 'settings', title: 'Ayarlar', text: 'Turu buradan yeniden oynatabilir, karşılamayı geri açabilirsiniz. Tema, dil ve boyut aynı sayfada. Üst çubuktaki Basit, az kullanılan denetimleri gizler.',
      go: () => p.goToCard('settings', 'settings-main'),
      target: () => {
        const own = document.querySelector('.onb-settings');
        return (own && (own.closest('.group') || own)) || document.querySelector('[data-card="settings-main"]');
      } });
    return list;
  }

  function startTour() {
    if (tour || welcomeNode || !document.body || !P()) return;
    const s = steps();
    const ring = el('div', { class: 'onb-ring', 'aria-hidden': 'true' });
    const bubble = el('div', { class: 'onb-bubble', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'onbStepTitle', 'aria-describedby': 'onbStepText' });
    const node = el('div', { class: 'onb-tour' }, [ring, bubble]);
    tour = { steps: s, i: 0, node, ring, bubble, target: null, timer: 0 };
    document.body.appendChild(node);
    document.addEventListener('keydown', onTourKey, true);
    window.addEventListener('resize', place);
    tour.timer = setInterval(place, 250); // sayfa kayınca ve kartlar yeniden çizilince
    show(0);
  }

  function endTour(result) {
    if (!tour) return;
    clearInterval(tour.timer);
    tour.node.remove();
    tour = null;
    document.removeEventListener('keydown', onTourKey, true);
    window.removeEventListener('resize', place);
    setState({ tour: result });
  }

  function onTourKey(e) {
    if (e.key !== 'Escape' || !tour) return;
    // Tur hiçbir şeyi kilitlemez: yalnız Esc'i alır, açık bir menü ya da pencere varsa önce o kapanır
    if (document.querySelector('.ask-backdrop:not(.onb-backdrop)')) return;
    e.preventDefault();
    e.stopPropagation();
    endTour('skipped');
  }

  function show(i) {
    if (!tour) return;
    tour.i = Math.max(0, Math.min(tour.steps.length - 1, i));
    const st = tour.steps[tour.i];
    try { if (st.go) st.go(); } catch (e) { console.warn('[onboarding] adım açılamadı: ' + ((e && e.message) || e)); }
    const last = tour.i === tour.steps.length - 1;
    const dots = el('div', { class: 'onb-dots', role: 'img', 'aria-label': tr('Adım {n} / {m}').replace('{n}', String(tour.i + 1)).replace('{m}', String(tour.steps.length)) },
      tour.steps.map((_, k) => el('i', { class: k === tour.i ? 'on' : '' })));
    const back = el('button', { class: 'btn small ghost', type: 'button', text: tr('Önceki'), onclick: () => show(tour.i - 1) });
    back.disabled = tour.i === 0;
    const next = el('button', { class: 'btn small primary', type: 'button', text: tr(last ? 'Bitir' : 'Sonraki'), onclick: () => (last ? endTour('done') : show(tour.i + 1)) });
    const skip = el('button', { class: 'btn small ghost onb-skip', type: 'button', text: tr('Turu atla'), title: tr('Turu atla (Esc)'), onclick: () => endTour('skipped') });
    tour.bubble.replaceChildren(
      el('div', { class: 'onb-step-title', id: 'onbStepTitle', text: tr(st.title) }),
      el('div', { class: 'onb-step-text', id: 'onbStepText', text: tr(st.text) }),
      el('div', { class: 'onb-step-foot' }, [dots, el('div', { class: 'onb-step-btns' }, [skip, back, next])]),
    );
    // Hedef iki kare sonra çiziliyor (goToCard kaydırması)
    tour.target = null;
    requestAnimationFrame(() => requestAnimationFrame(() => { place(); next.focus(); }));
  }

  /* Balonu hedefin yanına koyar; hedef yoksa, gizliyse ya da pencerede yer yoksa ekranın altında
     yerinde not olarak kalır (yanlış yere işaret etmez). */
  function place() {
    if (!tour) return;
    const st = tour.steps[tour.i];
    let t = null;
    try { t = st.target(); } catch (e) { t = null; }
    const r = t && t.isConnected ? t.getBoundingClientRect() : null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const visible = r && r.width > 4 && r.height > 4 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
    const b = tour.bubble;
    const bw = b.offsetWidth || 320;
    const bh = b.offsetHeight || 140;
    const ring = tour.ring;
    if (!visible) {
      ring.hidden = true;
      b.classList.add('is-note');
      b.style.left = Math.max(12, (vw - bw) / 2) + 'px';
      b.style.top = Math.max(12, vh - bh - 16) + 'px';
      return;
    }
    b.classList.remove('is-note');
    ring.hidden = false;
    const pad = 4;
    const top = Math.max(2, r.top - pad);
    const left = Math.max(2, r.left - pad);
    ring.style.left = left + 'px';
    ring.style.top = top + 'px';
    ring.style.width = Math.min(vw - left - 2, r.width + pad * 2) + 'px';
    ring.style.height = Math.min(vh - top - 2, r.height + pad * 2) + 'px';
    /* Sıra: altına, üstüne, sağına, soluna. Hiçbiri sığmazsa (hedef sayfayı dolduran bir kart)
       pencerenin sağ alt köşesi: balon hedefin içeriğini örtmesin. */
    const gap = 10;
    const m = 8;
    const clampX = (x) => Math.min(vw - bw - m, Math.max(m, x));
    const clampY = (y) => Math.min(vh - bh - m, Math.max(m, y));
    let pos = null;
    if (r.bottom + gap + bh <= vh - m) pos = [clampX(r.left), r.bottom + gap];
    else if (r.top - gap - bh >= m) pos = [clampX(r.left), r.top - gap - bh];
    else if (r.right + gap + bw <= vw - m) pos = [r.right + gap, clampY(r.top)];
    else if (r.left - gap - bw >= m) pos = [r.left - gap - bw, clampY(r.top)];
    else pos = [vw - bw - 16, vh - bh - 16];
    b.style.left = Math.max(m, pos[0]) + 'px';
    b.style.top = Math.max(m, pos[1]) + 'px';
  }

  // ---- açılış ----
  /* Panel ayarı yükleyip ilk çizimi yaptıktan sonra bir kez çağrılır. saved: diskteki ayar
     (varsayılanlarla birleştirilmemiş). */
  async function boot(saved) {
    if (!R() || !P() || !window.api || !window.api.onboardingInfo) return;
    let info = null;
    try { info = await window.api.onboardingInfo(); } catch (e) { info = null; }
    if (!info) return;
    const d = R().decide(saved && saved.ui, { key: KEY, existing: !!info.existing, automation: !!info.automation });
    const c = P().cfg();
    if (d.write) { c.ui = R().withState(c.ui, KEY, { welcome: d.welcome, tour: d.tour }); P().push(true); }
    if (!d.show) return;
    // Kayıtta zaten 'pending' duruyorsa karşılama Ayarlar'dan istenmiş (ya da yeni profil ilk seçimden önce kapandı)
    replay = !d.write && !!info.existing;
    if (d.welcome === 'pending') showWelcome();
    else if (d.tour === 'pending') setTimeout(startTour, 600);
  }

  // ---- Ayarlar › Uygulama › İlk Açılış ----
  function settingsControl() {
    const wrap = el('div', { class: 'ctrl onb-settings' });
    const replay = el('button', { class: 'btn small', type: 'button', 'data-icon': 'play', text: tr('Turu Yeniden Oynat'),
      onclick: () => { setState({ tour: 'pending' }); startTour(); } });
    const box = el('input', { type: 'checkbox', 'aria-label': tr('Karşılamayı Bir Sonraki Açılışta Göster') });
    box.checked = state().welcome === 'pending';
    /* Karşılama tek başına değil, bütün ilk açılış akışıyla geri gelir: karşılama, telefon, tur.
       Eskiden yalnız karşılama 'pending' oluyordu; tur 'done' kaldığı için ses seçiminden sonra
       hiçbir şey gelmiyordu. Kapatılınca tur da açılmadan önceki durumuna döner. */
    let tourBefore = null;
    box.addEventListener('change', () => {
      if (box.checked) {
        tourBefore = state().tour;
        setState({ welcome: 'pending', tour: 'pending' });
      } else {
        setState({ welcome: 'done', tour: tourBefore || 'done' });
        tourBefore = null;
      }
    });
    wrap.appendChild(el('div', { class: 'row' }, [
      el('label', { class: 'lbl', text: tr('Karşılamayı Bir Sonraki Açılışta Göster') }),
      el('label', { class: 'switch' }, [box, el('span', { class: 'track' })]),
    ]));
    wrap.appendChild(el('div', { class: 'studio-note dim-hint', text: tr('Ses kaynağını seçip görselleştirmeyi tek tıkla açan ilk ekran. Atlandıktan sonra yalnız buradan geri gelir.') }));
    const phone = can('network')
      ? el('button', { class: 'btn small ghost', type: 'button', 'data-icon': 'phone', text: tr('Telefonu Bağla'), onclick: () => phoneFlow() })
      : null;
    wrap.appendChild(el('div', { class: 'row onb-replay' }, phone ? [replay, phone] : [replay]));
    if (window.SVIcons) window.SVIcons.hydrate(wrap);
    return wrap;
  }

  window.SVOnboarding = {
    boot,
    showWelcome,
    startTour,
    connectPhone: () => (can('network') ? phoneFlow() : Promise.resolve()),
    settingsControl,
    isOpen: () => !!(welcomeNode || tour || phoneNode),
    _steps: () => steps().map((s) => s.id),
  };
})();
