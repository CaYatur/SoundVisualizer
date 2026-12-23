/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Hakkında (Ayarlar › Hakkında; sol üstteki logo ve macOS "About" menüsü de açar).

   Masaüstünde: sürüm, kurulum türü, derleme (Electron, Chromium, Node), bu makinedeki
   veri yolları (Aç / Kopyala), açık özellikler, diğer uygulamalar ve lisans.
   Yolları ana süreç verir (src/main/about-info.js); klasör anahtarla açılır.

   Tarayıcıda (web sürümü): dosya yolu yok; yerine tarayıcı, derleme eki ve sitenin bu
   tarayıcıdaki depolaması. Masaüstüne özgü özellikler zaten gizli (SV_CAPS), satırları da
   görünür bölümlerden kurulduğu için kendiliğinden düşer. Diğer uygulamalarda masaüstü
   uygulaması önerilir.

   Görseller uygulamayla gelir (assets/about/, ürün sayfasının kendi görüntüleri): internet
   yokken de görünür. Bağlantılar sistem tarayıcısında açılır (nav-guard.js). */
(function () {
  const P = () => window.SVPanel;
  const tt = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const APP_NAME = 'CaYaDev SoundVisualizer';
  const REPO_URL = 'https://github.com/CaYatur/SoundVisualizer';
  const WEB_URL = 'https://app.cayadev.com/soundvisualizer/';
  const SITE_URL = 'https://cayadev.com';
  const GALLERY = [
    ['neontunnel', 'Neon Tünel'],
    ['lorenz', 'Lorenz Çekicisi'],
    ['synthwave', 'Synthwave'],
    ['chladni', 'Chladni Desenleri'],
    ['logoorb', 'Logo Küresi'],
    ['spikecrown', 'Dikenli Taç'],
  ];
  /* Özellik satırları: [kategori, bölüm, ayar açık mı]. Ad bölümün kendi başlığından gelir;
     bölüm bu kopyada görünmüyorsa (platform, tarayıcı) satır da yok. */
  const FEATURES = [
    ['output', 'stream', (c) => !!(c.stream && c.stream.enabled)],
    ['output', 'textureShare', (c) => !!(c.textureShare && c.textureShare.enabled)],
    ['output', 'virtualCamera', (c) => !!(c.virtualCamera && c.virtualCamera.enabled)],
    ['audio', 'audioCable', (c) => !!(c.audioCable && c.audioCable.enabled)],
    ['control', 'phoneLink', (c) => !!(c.phoneLink && c.phoneLink.enabled === true)],
    ['control', 'midi', (c) => !!(c.control && c.control.midi && c.control.midi.enabled)],
    ['control', 'osc', (c) => !!(c.control && c.control.osc && c.control.osc.enabled)],
    ['control', 'oscOut', (c) => !!(c.oscOut && c.oscOut.enabled)],
    ['control', 'mqtt', (c) => !!(c.mqtt && c.mqtt.enabled)],
    ['control', 'mcp', (c) => !!(c.mcp && c.mcp.enabled)],
    ['lighting', 'lighting', (c) => !!(c.lighting && c.lighting.enabled)],
    ['lighting', 'openrgb', (c) => !!(c.openrgb && c.openrgb.enabled)],
    ['lighting', 'artnet', (c) => !!(c.artnet && c.artnet.enabled)],
    ['lighting', 'sacn', (c) => !!(c.sacn && c.sacn.enabled)],
    ['lighting', 'wled', (c) => !!(c.wled && c.wled.enabled)],
    ['show', 'redundancy', (c) => !!(c.redundancy && c.redundancy.role && c.redundancy.role !== 'off')],
  ];
  const KIND_LABELS = {
    nsis: 'Windows kurulumu',
    portable: 'Windows taşınabilir',
    appimage: 'Linux AppImage',
    deb: 'Linux .deb paketi',
    mac: 'macOS',
    dev: 'Geliştirme kopyası',
    web: 'Web sürümü',
  };
  const OS_LABELS = { win32: 'Windows', darwin: 'macOS', linux: 'Linux', android: 'Android', ios: 'iOS' };

  let info = null;
  let loading = null;
  let gpu = null;
  let webgl2 = false;
  let caps = null;

  const isWeb = () => !!(window.SV_PLATFORM && window.SV_PLATFORM.isWeb);
  const lang = () => (window.SVI18n && window.SVI18n.locale === 'en' ? 'en' : 'tr');
  const links = () => (window.SVOnboardingRules && window.SVOnboardingRules.androidLinks
    ? window.SVOnboardingRules.androidLinks(lang())
    : { download: '', page: '', product: SITE_URL, releases: REPO_URL + '/releases/latest' });

  function icon(name, cls) {
    if (!window.SVIcons) return document.createElement('span');
    return window.SVIcons.el(name, cls || '');
  }

  /* GPU adı: tarayıcının verdiği kadarıyla (hata raporu için). Bağlam hemen bırakılır. */
  function gpuName() {
    if (gpu !== null) return gpu;
    gpu = '';
    try {
      const cv = document.createElement('canvas');
      const gl2 = cv.getContext('webgl2');
      webgl2 = !!gl2;
      const gl = gl2 || cv.getContext('webgl');
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    } catch (e) { gpu = ''; }
    // ANGLE sarmalayıcısı: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x...) Direct3D11 ...)"
    const m = /^ANGLE \(([^,]+),\s*(.+?)(?:\s*\(0x[0-9a-f]+\))?(?:\s+Direct3D.*|\s+OpenGL.*|\s+Metal.*|,.*)?\)$/i.exec(gpu);
    if (m) gpu = m[2].trim();
    gpu = gpu.replace(/\s*\(0x[0-9a-f]+\)/gi, '').trim();
    return gpu;
  }

  function fmtBytes(n) {
    const v = Number(n) || 0;
    if (v >= 1073741824) return (v / 1073741824).toFixed(1) + ' GB';
    if (v >= 1048576) return (v / 1048576).toFixed(1) + ' MB';
    if (v >= 1024) return Math.round(v / 1024) + ' KB';
    return v + ' B';
  }

  function load() {
    if (loading) return loading;
    const api = window.api;
    loading = (api && typeof api.aboutInfo === 'function' ? Promise.resolve(api.aboutInfo()) : Promise.resolve(null))
      .then((i) => { info = i || {}; refresh(); })
      .catch(() => { info = {}; refresh(); });
    return loading;
  }

  function refresh() {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.about-panel').forEach((old) => {
      if (old.isConnected) old.replaceWith(buildPanel());
    });
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch {
      return false;
    }
  }

  /* Masaüstünde pano ana süreçte biter (söz). Tarayıcı izni ya da eski yol
     yetmezse gizli alan; o da olmazsa sessiz kalınmaz. */
  async function copy(text) {
    const value = text == null ? '' : String(text);
    const done = () => { if (P() && P().toast) P().toast(tt('Kopyalandı'), 'ok'); };
    const fail = () => { if (P() && P().toast) P().toast(tt('Kopyalanamadı.'), 'err'); };
    try {
      const fn = window.api && window.api.copyToClipboard;
      if (typeof fn === 'function') {
        const r = fn(value);
        const ok = r && typeof r.then === 'function' ? await r : r;
        if (ok) return done();
      }
    } catch { /* sıradaki yol */ }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(value); return done(); } catch { /* sıradaki yol */ }
    }
    if (fallbackCopy(value)) return done();
    fail();
  }

  function extLink(href, kids, cls, title) {
    const a = P().el('a', { class: cls || '', href, target: '_blank', rel: 'noopener', title: title || undefined }, kids);
    return a;
  }

  function btn(iconName, text, title, fn, cls) {
    const b = P().el('button', { class: 'btn small' + (cls ? ' ' + cls : ''), type: 'button', icon: iconName, text, title: title || undefined });
    b.addEventListener('click', fn);
    return b;
  }

  function card(title, kids, cls) {
    const el = P().el;
    return el('section', { class: 'about-card' + (cls ? ' ' + cls : '') }, [
      el('h3', { class: 'about-card-title', text: title }),
    ].concat(kids));
  }

  function kv(label, value, mono) {
    const el = P().el;
    return el('div', { class: 'about-kv' }, [
      el('span', { class: 'about-k', text: label }),
      el('span', { class: 'about-v' + (mono ? ' mono' : ''), text: value || '—', title: value || undefined }),
    ]);
  }

  /* Hata raporuna yapıştırılacak düz metin: çevrilmez, hep aynı biçim. */
  function reportText(i) {
    const lines = [APP_NAME + ' ' + (i.version ? 'v' + i.version : '')];
    lines.push('Install: ' + (i.kind || '?') + (i.packaged === false ? ' (unpacked)' : ''));
    if (i.kind === 'web') {
      lines.push('Browser: ' + (i.browser || '?') + ' on ' + (OS_LABELS[i.browserOs] || i.browserOs || '?'));
      if (i.build) lines.push('Build: ' + i.build);
    } else {
      lines.push('OS: ' + (OS_LABELS[i.platform] || i.platform || '?') + ' ' + (i.osRelease || '') + ' ' + (i.arch || ''));
      lines.push('Electron ' + (i.electron || '?') + ', Chromium ' + (i.chrome || '?') + ', Node ' + (i.node || '?'));
    }
    const g = gpuName();
    if (g) lines.push('GPU: ' + g);
    return lines.join('\n').replace(/[ \t]+\n/g, '\n').trim();
  }

  function hero(i) {
    const el = P().el;
    const web = i.kind === 'web';
    const ver = i.version ? 'v' + i.version : '';
    const L = links();
    const acts = [];
    if (!web) acts.push(btn('download', 'Güncellemeleri Denetle', '', () => P().goToCard('settings', 'settings-updates')));
    const notes = i.version && i.packaged && !web ? REPO_URL + '/releases/tag/v' + i.version : REPO_URL + '/releases/latest';
    if (i.version) acts.push(extLink(notes, [icon('file', 'svi-lead'), document.createTextNode(tt('Sürüm Notları'))], 'btn small'));
    acts.push(extLink(REPO_URL, [icon('code', 'svi-lead'), document.createTextNode('GitHub')], 'btn small'));
    acts.push(extLink(L.product || SITE_URL, [icon('globe', 'svi-lead'), document.createTextNode(tt('Ürün Sayfası'))], 'btn small primary'));
    return el('div', { class: 'about-hero' }, [
      el('img', { class: 'about-logo', src: '../../assets/icon.svg', alt: '', width: '72', height: '72', draggable: 'false' }),
      el('div', { class: 'about-hero-text' }, [
        el('div', { class: 'about-name-row' }, [
          el('h2', { class: 'about-name', text: APP_NAME }),
          ver ? el('span', { class: 'about-ver', text: ver }) : null,
          el('span', { class: 'about-kind', text: KIND_LABELS[i.kind] || i.kind || '' }),
        ]),
        el('p', { class: 'about-tag', text: 'Müziğe tepki veren sahneler, katmanlar ve MilkDrop presetleri; sahne, ışık ve yayın için. Ücretsiz ve açık kaynak.' }),
        el('div', { class: 'about-actions' }, acts),
      ]),
    ]);
  }

  /* Katalogdaki modun adı (mod seçicide aranan ad); katalogda olmayan sahneler kendi adıyla. */
  function shotName(id, name) {
    const C = window.SVModeCatalog;
    const m = C && C.get ? (C.get('visualizer', id) || C.get('background', id)) : null;
    return m && m.label ? m.label : name;
  }

  function gallery() {
    const el = P().el;
    const L = links();
    return el('div', { class: 'about-gallery', role: 'list' }, GALLERY.map(([id, name]) => el('figure', { class: 'about-shot', role: 'listitem' }, [
      el('img', { src: '../../assets/about/' + id + '.webp', alt: '', width: '480', height: '270', loading: 'lazy', draggable: 'false' }),
      el('figcaption', { text: shotName(id, name) }),
    ])).concat([
      extLink(L.product || SITE_URL, [
        el('span', { class: 'about-more-t', text: 'Daha fazlası ürün sayfasında' }),
        icon('arrow-right'),
      ], 'about-more', tt('Ürün Sayfası')),
    ]));
  }

  function buildCard(i) {
    const rows = [];
    const web = i.kind === 'web';
    rows.push(kv('Sürüm', i.version ? 'v' + i.version : '—'));
    rows.push(kv('Kurulum Türü', KIND_LABELS[i.kind] || i.kind || '—'));
    if (web) {
      rows.push(kv('Tarayıcı', i.browser || '—'));
      rows.push(kv('Sistem', OS_LABELS[i.browserOs] || i.browserOs || '—'));
      rows.push(kv('Derleme Eki', i.build || '—', true));
    } else {
      rows.push(kv('Sistem', [OS_LABELS[i.platform] || i.platform, i.osRelease, i.arch].filter(Boolean).join(' ')));
      rows.push(kv('Electron', i.electron, true));
      rows.push(kv('Chromium', i.chrome, true));
      rows.push(kv('Node.js', i.node, true));
    }
    rows.push(kv('Ekran Kartı', gpuName() || '—'));
    rows.push(P().el('div', { class: 'about-card-foot' }, [
      btn('copy', 'Bilgileri Kopyala', 'Hata bildirirken yapıştırın: sürüm, sistem ve ekran kartı', () => copy(reportText(i))),
    ]));
    return card('Bu Kopya', rows);
  }

  /* Web sürümü: bu tarayıcının sunduğu yetenekler. Ayar satırları yerine bunlar gösterilir;
     tarayıcı bir şeyi vermiyorsa masaüstü uygulamasının farkı burada görünür. */
  const BROWSER_CAPS = [
    ['WebGL 2', () => { gpuName(); return webgl2; }],
    ['Mikrofon ve ses girişi', () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)],
    ['Sekme ya da ekran sesi', () => !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)],
    ['MIDI denetleyici', () => typeof navigator.requestMIDIAccess === 'function'],
    ['Video kaydı', () => typeof window.MediaRecorder === 'function'],
    ['Ekranı uyanık tutma', () => !!navigator.wakeLock],
    ['Tam ekran', () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled)],
  ];

  function browserCard() {
    const el = P().el;
    if (!caps) {
      caps = BROWSER_CAPS.map(([name, test]) => {
        let yes = false;
        try { yes = !!test(); } catch (e) { yes = false; }
        return [name, yes];
      });
    }
    const rows = caps.map(([name, yes]) => {
      return el('div', { class: 'about-feat static' + (yes ? ' on' : '') }, [
        el('span', { class: 'about-dot', 'aria-hidden': 'true' }),
        el('span', { class: 'about-feat-name', text: name }),
        el('span', { class: 'about-feat-state', text: yes ? 'Destekleniyor' : 'Desteklenmiyor' }),
      ]);
    });
    return card('Bu Tarayıcıda', [
      el('div', { class: 'about-note', text: 'Web sürümü tarayıcının izin verdiği kadarını yapar. Sistem ve uygulama sesi, ışıklar, OBS, Spout / Syphon ve kare kare video dışa aktarma bilgisayar uygulamasında.' }),
      el('div', { class: 'about-feats' }, rows),
    ]);
  }

  function featuresCard(i) {
    if (i && i.kind === 'web') return browserCard();
    const el = P().el;
    const p = P();
    const c = (p.cfg && p.cfg()) || {};
    const rows = [];
    for (const [cat, id, on] of FEATURES) {
      const ids = p.sectionsOf ? p.sectionsOf(cat) : [];
      if (!ids || ids.indexOf(id) < 0) continue;
      const title = sectionTitle(id);
      const yes = !!on(c);
      const b = el('button', { class: 'about-feat' + (yes ? ' on' : ''), type: 'button', title: tt('Ayarına git') }, [
        el('span', { class: 'about-dot', 'aria-hidden': 'true' }),
        el('span', { class: 'about-feat-name', text: title }),
        el('span', { class: 'about-feat-state', text: yes ? 'Açık' : 'Kapalı' }),
        icon('chevron-right', 'about-feat-go'),
      ]);
      b.addEventListener('click', () => p.goToCard(cat, id));
      rows.push(b);
    }
    if (!rows.length) rows.push(el('div', { class: 'about-note', text: 'Bu sürümde ek bağlantı özelliği yok.' }));
    return card('Özellik Durumu', [
      el('div', { class: 'about-note', text: 'Bağlantılar ve çıkışlar. Ayarına gitmek için tıklayın.' }),
      el('div', { class: 'about-feats' }, rows),
    ]);
  }

  /* Bölüm başlığı: Ayarlar aramasının kullandığı başlıklarla aynı (sözlükte karşılıkları var). */
  const TITLES = {
    stream: 'Yayın Çıkışı (OBS / Web)',
    textureShare: 'Spout / Syphon Çıkışı',
    virtualCamera: 'Sanal Kamera',
    audioCable: 'Ses Kablosuna Aktar',
    phoneLink: 'Telefon Bağlantısı',
    midi: 'MIDI Denetleyici',
    osc: 'OSC Girişi',
    oscOut: 'OSC Çıkışı',
    mqtt: 'MQTT / Home Assistant',
    mcp: 'MCP',
    lighting: 'Windows Dynamic Lighting',
    openrgb: 'OpenRGB',
    artnet: 'Art-Net / DMX Çıkışı',
    sacn: 'sACN (E1.31) Çıkışı',
    wled: 'WLED (DDP) Çıkışı',
    redundancy: 'Yedeklilik',
  };
  function sectionTitle(id) { return TITLES[id] || id; }

  function pathsCard(i) {
    const el = P().el;
    if (i.kind === 'web') {
      const s = i.storage;
      const rows = [
        el('div', { class: 'about-note', text: 'Web sürümü dosya klasörü kullanmaz: ayarlar, sahneler, presetler ve içe aktarılan dosyalar bu tarayıcının site verisinde durur. Tarayıcı verisini silmek bunları da siler; taşımak için Kitaplık › Ayarları Yedekle kullanın.' }),
      ];
      if (s) {
        rows.push(kv('Kullanılan Alan', fmtBytes(s.usage) + (s.quota ? ' / ' + fmtBytes(s.quota) : '')));
        rows.push(kv('Kalıcı Depolama', s.persisted ? 'Açık' : 'Kapalı'));
      }
      rows.push(el('div', { class: 'about-card-foot' }, [
        btn('save', 'Ayarları Yedekle', '', () => P().goToCard('library', 'backup')),
      ]));
      return card('Veriler Nerede', rows);
    }
    const list = Array.isArray(i.paths) ? i.paths : [];
    const canReveal = !!(window.api && typeof window.api.aboutReveal === 'function');
    const rows = list.map((p) => el('div', { class: 'about-path' }, [
      el('div', { class: 'about-path-text' }, [
        el('span', { class: 'about-k', text: p.label }),
        el('span', { class: 'about-v mono', text: p.path, title: p.path }),
      ]),
      el('div', { class: 'about-path-acts' }, [
        canReveal ? btn('folder-open', '', tt(p.kind === 'file' ? 'Klasörde göster' : 'Klasörü aç'), async () => {
          const ok = await window.api.aboutReveal(p.key);
          if (!ok && P().toast) P().toast(tt('Klasör açılamadı'), 'warn');
        }, 'ghost icon-only') : null,
        btn('copy', '', tt('Yolu kopyala'), () => copy(p.path), 'ghost icon-only'),
      ]),
    ]));
    if (!rows.length) rows.push(el('div', { class: 'about-note', text: 'Yollar okunamadı.' }));
    return card('Veri ve Kayıt Yolları', [
      el('div', { class: 'about-note', text: 'Bu bilgisayarda uygulamanın yazdığı yerler. Yedek ve taşıma için Kitaplık › Ayarları Yedekle daha güvenli.' }),
      el('div', { class: 'about-paths' }, rows),
    ], 'about-wide');
  }

  function appCard(iconName, title, text, href, extra) {
    const el = P().el;
    return extLink(href, [
      el('span', { class: 'about-app-ic' }, [icon(iconName)]),
      el('span', { class: 'about-app-text' }, [
        el('span', { class: 'about-app-title', text: title }),
        el('span', { class: 'about-app-sub', text }),
        extra || null,
      ]),
      icon('arrow-right', 'about-app-go'),
    ], 'about-app');
  }

  function appsCard(i) {
    const el = P().el;
    const L = links();
    const web = i.kind === 'web';
    const items = [];
    if (web) {
      items.push(appCard('monitor', 'Bilgisayar uygulaması',
        'Windows, macOS, Linux: sistem ve uygulama sesi, ışıklar, OBS, birden çok ekran, kare atlamayan video.', L.product || SITE_URL));
    } else {
      items.push(appCard('globe', 'Web sürümü',
        'Kurulum gerekmeden tarayıcıda: sahneleri başka bir bilgisayarda göstermek ya da hızlıca denemek için.', WEB_URL,
        el('span', { class: 'about-app-url', text: WEB_URL.replace(/^https:\/\//, '').replace(/\/$/, '') })));
    }
    items.push(appCard('phone', 'Android uygulaması',
      'Telefonda görselleştirme; bilgisayardaki uygulamayı telefondan yönetme.', L.page || L.product || SITE_URL));
    const qr = L.download && window.SVQr
      ? el('div', { class: 'about-qr' }, [
        el('div', { class: 'pl-qr about-qr-code', role: 'img', 'aria-label': tt('Android uygulamasını indirme QR kodu'), html: window.SVQr.svg(L.download, { ecc: 'M', label: tt('Android uygulamasını indirme QR kodu') }) }),
        el('div', { class: 'about-qr-text' }, [
          el('div', { class: 'about-app-title', text: 'Telefona indirin' }),
          el('div', { class: 'about-app-sub', text: 'Telefonun kamerasıyla okutun; Android uygulamasının indirmesi başlar.' }),
        ]),
      ])
      : null;
    return card('Diğer Uygulamalar', [
      el('div', { class: 'about-apps' }, items),
      qr,
    ]);
  }

  function licenseCard(i) {
    const el = P().el;
    const web = i.kind === 'web';
    const parts = [
      ['Electron', 'MIT'],
      web ? null : ['FFmpeg (ffmpeg-static)', 'GPL-3.0 veya sonrası; ayrı program olarak çalışır'],
      web ? null : ['audify (Opus, RtAudio)', 'MIT, BSD'],
      ['Geist, Geist Mono', 'SIL Open Font License 1.1'],
      ['CaYaDev MilkDrop presetleri', 'CC BY 4.0'],
    ].filter(Boolean);
    return card('Lisans', [
      el('p', { class: 'about-lic' }, [
        el('strong', { text: 'MIT Lisansı' }),
        // Kişi adı çevrilmez; data-user-text çeviriciyi ve öz testin taramasını durdurur
        el('span', { 'data-user-text': '', text: ' · Copyright (c) 2026 Çağan Turgut (CaYatur), CaYaDev' }),
      ]),
      el('div', { class: 'about-note', text: 'Kaynak kodu açık: kullanabilir, değiştirebilir ve dağıtabilirsiniz. İçe aktardığınız presetlerin lisansı yazarlarına aittir.' }),
      el('div', { class: 'about-parts' }, parts.map(([n, l]) => kv(n, l))),
      el('div', { class: 'about-card-foot' }, [
        extLink(REPO_URL + '/blob/main/LICENSE', [icon('file', 'svi-lead'), document.createTextNode(tt('Lisans Metni'))], 'btn small ghost'),
        extLink(REPO_URL + '/issues', [icon('warning', 'svi-lead'), document.createTextNode(tt('Hata Bildir'))], 'btn small ghost'),
        extLink(SITE_URL, [icon('globe', 'svi-lead'), document.createTextNode('cayadev.com')], 'btn small ghost'),
      ]),
    ]);
  }

  function buildPanel() {
    const el = P().el;
    const i = info || { kind: isWeb() ? 'web' : '', version: '' };
    const root = el('div', { class: 'about-panel' + (info ? '' : ' loading') });
    root.appendChild(hero(i));
    root.appendChild(gallery());
    root.appendChild(el('div', { class: 'about-grid' }, [buildCard(i), featuresCard(i)]));
    root.appendChild(pathsCard(i));
    root.appendChild(el('div', { class: 'about-grid' }, [appsCard(i), licenseCard(i)]));
    if (!info) load();
    return root;
  }

  function panel() { return buildPanel(); }

  /* Ayarlar › Hakkında'yı aç (logo, macOS menüsü). */
  function open() {
    const p = P();
    if (p && p.goToCard) p.goToCard('settings', 'settings-about');
  }

  function init() {
    if (window.api && typeof window.api.onOpenAbout === 'function') window.api.onOpenAbout(open);
    // Sol üstteki logo Hakkında'yı açar
    const brand = document.querySelector('.topbar .brand');
    if (brand && !brand.hasAttribute('data-about')) {
      brand.setAttribute('data-about', '');
      brand.setAttribute('role', 'button');
      brand.setAttribute('tabindex', '0');
      brand.setAttribute('aria-label', tt('Hakkında'));
      brand.setAttribute('title', tt('Hakkında'));
      brand.addEventListener('click', open);
      /* Fareyle tıklama odağı logoya taşımaz: odak logoda kalsaydı Boşluk karartmak yerine
         Hakkında sayfasını açardı (Chromium, tabindex taşıyan öğede fare odağını da :focus-visible sayıyor).
         Klavyeyle (Tab) gelen odakta Enter ve Boşluk açar. */
      brand.addEventListener('mousedown', (e) => e.preventDefault());
      brand.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    }
  }

  window.SVAboutPanel = { panel, open, reportText, _info: () => info };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})();
