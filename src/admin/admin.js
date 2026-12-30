/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Yönetici paneli mantığı: şema tabanlı kontrol üretimi, ekran yönetimi,
   canlı seviye göstergesi ve görselleştiriciye anlık yapılandırma gönderimi. */
(function () {
  let cfg = window.SV.defaultConfig();
  let displays = [];
  let selectedDisplayIds = []; // görselleştirmenin açılacağı ekranlar (çoklu)
  let visOpen = false;
  let floatingOpen = false; // yüzen PiP açık mı (visualizer-status.floating)
  let audioDevices = [];
  let audioApps = [];              // o an ses oturumu olan uygulamalar
  let appAudioStatus = null;       // özellik bu makinede kullanılabilir mi
  /* Seçicideki canlı ölçerler (#516): uygulama adı (baseName) -> çubuk.
     Her çizimde yeniden kurulur; akış yalnız çubuklar sayfadayken açık. */
  const appMeterEls = new Map();
  let appMetersOn = false;
  let appMetersBroken = false;     // yardımcı akışı veremedi: simgelerle yetin
  let appMeterRaf = 0;             // düşüş döngüsünün karesi
  let lightingInfo = { ok: true, supported: false, devices: [] };
  let lightingAvailability = { ok: true, devices: [], availableCount: 0, totalCount: 0 };
  let lightingIdentity = { portable: false, packaged: false, hasIdentity: false, canInstall: false };
  let pushTimer = null;

  // Arayüz durumu (yapılandırmaya değil, yerel depolamaya yazılır)
  let activeCategory = localStorage.getItem('sv-category') || 'scene';
  // Basit görünüm: aynı sahnenin sade hali, ayar taşımıyor
  let simpleOn = localStorage.getItem('sv-simple') === '1';
  let advancedOn = localStorage.getItem('sv-advanced') === '1';
  let activeSceneId = null;
  let sceneActionInFlight = false; // sahne uygula/kaydet sırasındaki push'lar vurguyu silmesin
  // Önizlemenin gerçek sesi yakalaması kullanıcı isteğine bağlıdır (varsayılan: demo)
  let previewWantsLive = localStorage.getItem('sv-preview-live') === '1';
  // Önizleme rozeti (setupPreview kurar) ve Canlı'ya geçince bağlantı denetimi
  let paintPreviewPill = () => {};
  let previewLiveCheck = 0;
  const PREVIEW_LIVE_WAIT = 1500;
  let previewReady = false;
  // Genişletilmiş aralıklar: kaydırıcıların üst sınırını 5 katına çıkarır
  let extendedRange = localStorage.getItem('sv-extended-range') === '1';
  /* Boşluk tuşu fareyle tıklanmış düğmede o düğmeye bassın mı (eski davranış).
     Varsayılan kapalı: Boşluk her yerde karartır, yalnız klavyeyle gelinen düğmede basar. */
  let spacePressesButton = localStorage.getItem('sv-space-presses-button') === '1';

  // Etkin sahne vurgusunu kaldır (tam yeniden çizim gerektirmez)
  function clearActiveScene() {
    activeSceneId = null;
    document
      .querySelectorAll('#sceneList .scene-item.active, .up-item.active')
      .forEach((n) => n.classList.remove('active'));
  }

  // Video dışa aktarma durumu
  let exportAudioPath = null;
  let exportKind = 'video'; // süren iş: 'video' ya da yalnız 'analysis'
  let exportAudioName = '';
  /* Çizelge sesi varken seçici kilitli (#1172); "Başka ses dosyası kullan"
     açılınca seçilen dosya kullanılır. Oturumluk; ayara yazılmaz. */
  let exportAudioOverride = false;
  let exporting = false;
  let exportPct = 0;
  let exportStatusText = '';
  let exportStatusCls = '';
  let exportStatusIcon = '';
  /* Bu makinede çalışan dışa aktarma biçimleri ve kodlayıcıları (#521).
     Ana süreç her kodlayıcıyı deneme kodlamasıyla ölçüp bildiriyor. */
  let exportCaps = null;

  const $ = (id) => document.getElementById(id);
  // Mod listeleri tek kaynaktan (shared/mode-catalog.js, #638)
  const MC = () => window.SVModeCatalog;

  /* Ekran yenileme hızı. "Ekranla Eşitle" seçildiğinde hızın nereden
     geldiği görünmüyordu; kullanıcı ayarın işe yarayıp yaramadığını
     anlayamıyordu. Bulunan hız hem seçeneğe hem de nota yazılıyor. */
  function refreshRates() {
    const ids = selectedDisplayIds && selectedDisplayIds.length ? selectedDisplayIds : null;
    const use = ids ? displays.filter((d) => ids.includes(Number(d.id))) : displays;
    const list = (use.length ? use : displays).map((d) => d.refreshRate).filter((r) => r > 0);
    return Array.from(new Set(list)).sort((a, b) => a - b);
  }
  function refreshNote() {
    const r = refreshRates();
    if (!r.length) return '';
    return 'Bulunan ekran hızı: ' + r.join(' Hz, ') + ' Hz.';
  }

  // --------------------------------------------------------------------------
  // Yapılandırma gönderimi (debounce)
  // --------------------------------------------------------------------------
  /* render() işaretleri zaten yeni çizdi: aynı anda gelen push ikinci kez taramasın. */
  let marksFresh = false;
  /* Son tam gönderimin çıkış metni (push(true) karşılaştırması). Kaydırıcı yaması ya da
     başka bir yoldan tam gönderim bilinmeyen duruma döndürür (null). */
  let lastOutSig = null;
  let pendingOutSig = null;
  // Önizleme/Program taslağı (#1167); mod kapalıyken hiç devreye girmez
  const draft = window.SVProgramDraftCore ? window.SVProgramDraftCore.create() : null;
  let draftProgramDirty = false;
  let draftSaveTimer = 0;
  let prevTakeCfg = null;
  let prevTakeScene = null;
  let programSceneId = null; // önizleme kipinde Program'ın etkin sahnesi
  const DRAFT_CUE = '__draft__'; // T-bar: önizleme kipinde sıradaki "sahne" taslağın kendisi
  // Taslağın imzası (önizleme modu): önizleme taslak değişince yeniden kurulsun
  function draftSig() {
    const o = draftView();
    let s = '';
    for (const k of Object.keys(o).sort()) s += k + '\u0001' + JSON.stringify(o[k]) + '\u0002';
    return s;
  }
  function outputSig() {
    const o = outputConfig();
    let s = '';
    for (const k of Object.keys(o).sort()) s += k + '\u0001' + JSON.stringify(o[k]) + '\u0002';
    return s;
  }
  /* Önizleme de aynı kuralla: yapılandırması değişmediyse yeniden kurulmuyor. setConfig
     önizlemenin çizelge bileşimini sıfırlıyor ve modları yeniden kuruyordu; her sayfa
     çiziminde (klip seçimi dahil) önizleme bir an siyaha düşüyordu. `force`: kaydırıcı
     yaması gibi sık ve gerçekten değişen çağrılar, karşılaştırmanın maliyetine girmesin. */
  let lastPreviewSig = null;
  function previewConfig(force) {
    if (!window.SVPreview) return;
    if (force) {
      lastPreviewSig = null;
    } else {
      const sig = previewShowsDraft() ? draftSig() : outputSig();
      if (sig === lastPreviewSig) return;
      lastPreviewSig = sig;
    }
    sendStats.preview++;
    window.SVPreview.setConfig(previewTarget());
  }
  function push(immediate) {
    // Dışa aktarma ses kilidi (#1172): ses klibi düzenlemesi de etiketi hemen günceller
    if (typeof refreshExportAudio === 'function') refreshExportAudio();
    /* Timeline klip düzenleme oturumu: panellerin değişikliği klibin yerel
       kopyasına yazılır (kaynak sahne ve elle ayar ayrı kalır). */
    if (window.SVTimelineTarget) window.SVTimelineTarget.sync(cfg);
    if (window.SVLayers && window.SVLayers.ensureStack) window.SVLayers.ensureStack(cfg);
    // Kitaplık yazı tipleri (#1176): önizleme belgesine kaydet (kimlikler değişmediyse iş yok)
    if (window.SVFontRuntime) window.SVFontRuntime.sync(cfg);
    // Önizleme modu: karartma Program'a ait, taslağa uygulanmaz; kitaplık iki tarafta ortak
    if (draftOn()) draftAfterEdit();
    if (isBlackedOut() && !draftOn()) {
      cfg.isBlackout = true;
      cfg.background = Object.assign({}, cfg.background, { type: 'solid', solidColor: '#000000' });
      cfg.visualizer = Object.assign({}, cfg.visualizer, { type: 'none' });
      if (cfg.images) cfg.images.enabled = false;
      if (cfg.media) cfg.media.enabled = false;
      if (cfg.logo) cfg.logo.enabled = false;
      if (cfg.text) cfg.text.enabled = false;
      if (Array.isArray(cfg.layers)) {
        cfg.layers = cfg.layers.map((l) => Object.assign({}, l, { enabled: false }));
      }
    } else {
      cfg.isBlackout = false;
    }
    /* ÇIKIŞ DEĞİŞMEDİYSE GÖNDERME. Çizelgede klip seçmek (tık, kement, sürüklemenin
       başı) klip düzenleme oturumunu açıp kapatıyor ve push(true) çağırıyordu. Çıkışa
       giden yapılandırma (outputConfig, oturumsuz hali) aynı kalsa da önizleme ve açık
       çıkış pencereleri tam yapılandırmayı yeniden kuruyordu: canlı gösteride ekran bir
       kare siyaha düşüyor, görselleştirici animasyonu baştan başlıyordu. Tam gönderimde
       çıkış metni son gönderilenle aynıysa hiçbir şey gitmiyor; seçim yalnız arayüz durumu. */
    if (immediate) {
      const sig = outputSig();
      if (sig === lastOutSig) {
        /* Önizleme modunda çıkış (Program) değişmez ama taslak değişmiş olabilir:
           katman göster/gizle, solo, rafta mod/preset değişimi push(true) ile geliyor.
           Erken dönüş önizlemeyi atlıyordu; taslak bir sonraki ilgisiz çizime dek eski
           kalıyordu ("bazen çalışıyor"). Taslak imzası değiştiyse önizleme hemen kurulur. */
        if (draftOn()) previewConfig();
        if (!marksFresh) refreshModifiedMarks();
        return;
      }
      pendingOutSig = sig;
    } else {
      lastOutSig = null;
    }
    // Görünüm sahneden uzaklaştıysa "etkin sahne" vurgusu yanıltıcı olur, kaldır
    if (activeSceneId && !sceneActionInFlight) clearActiveScene();
    // Her yapılandırma değişikliği paneldeki canlı önizlemeye de yansır
    previewConfig(!immediate);
    // "Varsayılandan farklı" noktaları ve sayaçları anında güncelle
    // (kategori değiştirip dönmeyi beklemeden)
    if (!marksFresh) refreshModifiedMarks();
    if (immediate) {
      if (pushTimer) clearTimeout(pushTimer);
      pushTimer = null;
      sendFullConfig();
      return;
    }
    if (pushTimer) return;
    pushTimer = setTimeout(() => {
      pushTimer = null;
      sendConfigPatch();
    }, 55);
  }

  /* AYAR GÖNDERİMİ (#695).

     Gerçek bir ayar ~640 KB: 22 sahne ~330 KB, MilkDrop etiketleri
     ~290 KB. Kaydırıcı sürüklenirken bütün yapılandırma saniyede ~18 kez
     gidiyordu; panelde her gönderim ~15 ms, ana süreç her açık pencereye
     ve yayına yeniden kopyalıyordu. Ölçüldü: sürüklerken ana sürecin
     yanıtı 0,3 ms'den 14–19 ms'ye (p95 34–42 ms) çıkıyor, Spout penceresi
     kare kaçırıyordu.

     Şimdi push(false) yalnız değişen üst düzey anahtarları yollar. Ağır
     anahtarlar karşılaştırılmaz ve yamaya girmez; sürükleme bittikten
     FULL_AFTER_MS sonra bütün yapılandırma bir kez daha gider, yani bir
     yerin yanlışlıkla kaçırdığı değişiklik de en geç orada yetişir.
     push(true), anahtar kaybolması, karartma ve dış yapılandırmadan sonraki
     ilk gönderim her zaman tamdır. */
  const HEAVY_KEYS = { scenes: 1, milkdropLibrary: 1, userPresets: 1 };
  const FULL_AFTER_MS = 700;
  let sentSig = null;
  let fullTimer = null;

  /* Önizleme modu (#1167): taslak açıkken çıkışa, ana sürece ve ayar dosyasına Program
     kopyası gider. Mod kapalıyken `draft.persistent(x)` x'in kendisi: davranış aynı. */
  function draftOn() { return !!(draft && draft.active()); }
  function draftView() { return window.SVTimelineTarget ? window.SVTimelineTarget.persistent(cfg) : cfg; }
  function outputConfig() { const base = draftView(); return draft ? draft.persistent(base) : base; }
  /* Panel önizlemesinin göstereceği: mod açıkken taslak, değilse çıkışla aynı. Canlı sayfasında
     önizleme "Canlı" monitörünün içinde duruyor ve o sayfanın denetimleri Program'ı sürüyor:
     orada her zaman Program (seyircinin gördüğü). Eskiden "Canlı" yazan monitör taslağı çiziyordu. */
  function previewShowsDraft() { return draftOn() && activeCategory !== 'live'; }
  function previewTarget() { return previewShowsDraft() ? draftView() : outputConfig(); }
  function lightSig() {
    const cfg = outputConfig();
    const m = new Map();
    for (const k of Object.keys(cfg)) {
      if (!HEAVY_KEYS[k]) m.set(k, JSON.stringify(cfg[k]));
    }
    return m;
  }

  /* Ağır anahtarlar da değişmedikçe gitmiyor (#905): ayarın 650 KB'ının 627 KB'ı bunlar.
     Metin karşılaştırması pahalı değil (~3 ms), kopyalama iki süreçte birden (~14 ms). */
  let heavySent = null;
  function fullPayload() {
    const cfg = outputConfig();
    if (!window.api.patchConfig) return cfg;
    const now = {};
    for (const k of Object.keys(HEAVY_KEYS)) now[k] = JSON.stringify(cfg[k]);
    const keep = heavySent ? Object.keys(now).filter((k) => now[k] !== undefined && now[k] === heavySent[k]) : [];
    heavySent = now;
    if (!keep.length) return cfg;
    const out = Object.assign({}, cfg);
    for (const k of keep) delete out[k];
    out.__keep = keep;
    return out;
  }

  // Gönderim sayaçları: canlı gösteri güvenliği denetimi (seçim çıkışa bir şey yollamamalı)
  const sendStats = { full: 0, patch: 0, preview: 0 };
  function sendFullConfig() {
    sendStats.full++;
    draftProgramDirty = false;
    lastOutSig = pendingOutSig;
    pendingOutSig = null;
    if (window.SVUndoHistory && !(window.SVTimelineTarget && window.SVTimelineTarget.manualWriting()) && !(draft && draft.armed() && !draft.active())) window.SVUndoHistory.note();
    if (fullTimer) { clearTimeout(fullTimer); fullTimer = null; }
    window.api.updateConfig(fullPayload());
    sentSig = window.api.patchConfig ? lightSig() : null;
  }

  function sendConfigPatch() {
    lastOutSig = null;
    if (!window.api.patchConfig || !sentSig || isBlackedOut()) { sendFullConfig(); return; }
    const sig = lightSig();
    for (const k of sentSig.keys()) {
      if (!sig.has(k)) { sendFullConfig(); return; }
    }
    const persisted = outputConfig();
    const patch = {};
    let n = 0;
    for (const [k, v] of sig) {
      if (sentSig.get(k) !== v) { patch[k] = persisted[k]; n++; }
    }
    sentSig = sig;
    if (n) { sendStats.patch++; window.api.patchConfig(patch); }
    /* Önizleme modu: taslak düzenlemesi çıkışa hiçbir şey göndermemeli (tam gönderim dahil). */
    if (draftOn() && !n && !draftProgramDirty) return;
    if (fullTimer) clearTimeout(fullTimer);
    fullTimer = setTimeout(() => { fullTimer = null; sendFullConfig(); }, FULL_AFTER_MS);
  }

  /* Pencere kapanırken bekleyen tam gönderim kaybolmasın. */
  function flushConfig() {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; sendFullConfig(); return; }
    if (fullTimer) sendFullConfig();
  }

  function getPath(o, p) {
    return p.split('.').reduce((x, k) => (x == null ? x : x[k]), o);
  }
  function setPath(o, p, v) {
    const ks = p.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]];
    x[ks[ks.length - 1]] = v;
  }

  // --------------------------------------------------------------------------
  // Uygulama içi onay ve bildirim
  //
  // window.confirm / window.alert renderer iş parçacığını tamamen kilitler:
  // canlı önizleme durur, panel donar ve çok ekranlı kurulumlarda sistem
  // penceresi başka bir ekranda ya da pencerenin arkasında açılabildiği için
  // kullanıcı "uygulama çöktü, işlem de yapılmadı" durumuyla karşılaşır.
  // Bu yüzden onay ve bildirimler panelin kendi içinde, bloke etmeden gösterilir.
  // --------------------------------------------------------------------------
  function svConfirm(message, opts) {
    return new Promise((resolve) => {
      const o = opts || {};
      const close = (value) => {
        document.removeEventListener('keydown', onKey, true);
        backdrop.remove();
        resolve(value);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); close(false); }
        else if (e.key === 'Enter') {
          e.preventDefault();
          if (document.activeElement === cancelBtn) close(false);
          else close(true);
        }
      };

      const okBtn = el('button', {
        class: 'btn ' + (o.danger ? 'danger' : 'primary'),
        type: 'button',
        text: o.okText || tr('Evet, devam et'),
        onclick: () => close(true),
      });
      const cancelBtn = el('button', {
        class: 'btn ghost', type: 'button', text: o.cancelText || tr('Vazgeç'), onclick: () => close(false),
      });

      const backdrop = el('div', { class: 'ask-backdrop' }, [
        el('div', { class: 'ask-panel', role: 'dialog', 'aria-modal': 'true' }, [
          el('div', { class: 'ask-title', text: o.title || tr('Emin misiniz?') }),
          el('div', { class: 'ask-text', text: message }),
          el('div', { class: 'ask-actions' }, [cancelBtn, okBtn]),
        ]),
      ]);
      backdrop.addEventListener('mousedown', (e) => {
        if (e.target === backdrop) close(false);
      });
      document.body.appendChild(backdrop);
      document.addEventListener('keydown', onKey, true);
      /* Yıkıcı onayda (silme, sıfırlama, üzerine yazma) odak Vazgeç'te: alışkanlıkla basılan
         Enter işi yapmasın. Bilinçli olarak Tamam'a odaklanmak isteyen defaultCancel: false verir. */
      if (o.defaultCancel || (o.danger && o.defaultCancel !== false)) cancelBtn.focus();
      else okBtn.focus();
    });
  }

  let toastTimer = null;
  /* Seçilen dosya gerçekten açılan bir resim mi? Dosya seçici yalnız
     uzantıya bakıyor: ".png" adlı bir metin dosyası logo, kapak ya da
     görsel nesne olarak kaydediliyor, ekranda boş kalıyordu ve hiçbir uyarı
     çıkmıyordu. Tarayıcıya çözdürülür; açılmazsa bildirim verilir. */
  function imageOk(dataUrl) {
    return new Promise((resolve) => {
      const done = (ok) => {
        if (!ok) svToast(tr('Seçilen dosya açılabilen bir resim değil.'), 'err');
        resolve(ok);
      };
      /* Önek denetlenmez: işletim sistemi uzantıyı tanımayınca (bazı
         Linux kurulumlarında .webp/.bmp) gerçek resim de
         data:application/octet-stream olarak geliyor; tarayıcı yine çözer. */
      if (typeof dataUrl !== 'string' || !/^data:/.test(dataUrl)) { done(false); return; }
      const im = new Image();
      im.onload = () => done(true);
      im.onerror = () => done(false);
      im.src = dataUrl;
    });
  }

  function svToast(message, kind) {
    let host = $('toast');
    if (!host) {
      host = el('div', { class: 'toast hidden', id: 'toast' });
      document.body.appendChild(host);
    }
    // Ekran okuyucu bildirimi duysun; hata ve uyarı hemen okunur
    host.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    host.setAttribute('aria-live', kind === 'err' || kind === 'warn' ? 'assertive' : 'polite');
    // Messages from the main process and modules are Turkish source text
    host.textContent = window.SVI18n && window.SVI18n.t ? window.SVI18n.t(String(message)) : message;
    host.className = 'toast' + (kind ? ' ' + kind : '');
    if (toastTimer) clearTimeout(toastTimer);
    /* Hata ve uyarı daha uzun kalır (okumaya vakit); üzerine gelinirken kapanmaz.
       Eskiden her tür 4,2 sn'de gidiyordu. */
    const ms = kind === 'err' ? 9000 : kind === 'warn' ? 7000 : 4200;
    const hide = () => {
      if (host.matches && host.matches(':hover')) { toastTimer = setTimeout(hide, 1200); return; }
      host.classList.add('hidden');
    };
    toastTimer = setTimeout(hide, ms);
  }

  // --------------------------------------------------------------------------
  // DOM yardımcısı
  // --------------------------------------------------------------------------
  /* Değer değil VARLIK taşıyan öznitelikler (bkz. el()) */
  const BOOL_ATTRS = {
    disabled: 1, checked: 1, selected: 1, readonly: 1, multiple: 1,
    hidden: 1, required: 1, open: 1, autofocus: 1, novalidate: 1,
  };

  /* ERİŞİLEBİLİR ADLAR (#777). Ayar satırı `.ctrl` içinde bir `label.lbl`
     ve bir denetim, ama etiket denetime bağlı değildi: Chromium'un
     erişilebilirlik ağacında 139 denetimin (54 kaydırıcı, 53 anahtar, 21
     liste…) adı boştu ve ekran okuyucu yalnız "kaydırıcı" diyordu. Etiketin
     YALNIZ METNİ bir span'e alınıyor (içindeki "varsayılana döndür" düğmesi
     adın parçası olmasın) ve aynı satırdaki adsız denetimler ona
     `aria-labelledby` ile bağlanıyor. Metin düğümü taşınıyor, değişmiyor:
     çeviri onu yine buluyor ve ad dil değişince kendiliğinden güncel.
     Etiketi olmayan satırda grubun başlığı (`.group-label`) kullanılıyor.
     Paneller sonradan da çizildiği için bir gözlemci çalıştırıyor. */
  let labelSeq = 0;
  function hasName(c) {
    if (c.getAttribute('aria-label') || c.getAttribute('aria-labelledby') || c.getAttribute('title')) return true;
    const ls = c.labels;
    if (ls) for (let i = 0; i < ls.length; i++) if (ls[i].textContent.trim()) return true;
    return false;
  }
  function labelTextOf(lbl) {
    let t = lbl.querySelector(':scope > .lbl-t');
    // Dar sütunda etiket üç noktayla kısalır (#957); tam adı ipucunda kalsın
    if (t) { tipLabel(t); return t; }
    const kids = Array.from(lbl.childNodes).filter((n) => !(n.nodeType === 1 && /^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(n.tagName)));
    if (!kids.some((n) => (n.textContent || '').trim())) return null;
    t = document.createElement('span');
    t.className = 'lbl-t';
    lbl.insertBefore(t, kids[0]);
    kids.forEach((n) => t.appendChild(n));
    tipLabel(t);
    return t;
  }
  function tipLabel(t) {
    const lbl = t.parentElement;
    const txt = (t.textContent || '').trim();
    if (txt && lbl && !lbl.getAttribute('title') && !t.getAttribute('title')) t.setAttribute('title', txt);
  }
  /* Liste kutusu: Chromium aria-labelledby hedefini adsız bırakabiliyor.
     Ad aria-label olur (çeviri bu özniteliği de günceller). labelledby
     durursa o kazanır ve boş ad aria-label'ı ezer. */
  function applyCaption(x, t) {
    const name = ((t && t.textContent) || '').replace(/\s+/g, ' ').trim();
    if (!name) return;
    if (x.tagName === 'SELECT') {
      x.removeAttribute('aria-labelledby');
      x.setAttribute('aria-label', name);
      return;
    }
    if (!t.id) t.id = 'svlbl-' + (++labelSeq);
    x.setAttribute('aria-labelledby', t.id);
  }
  function linkLabels(root) {
    root.querySelectorAll('.ctrl').forEach((c) => {
      const ctls = Array.from(c.querySelectorAll('input:not([type=hidden]), select, textarea'))
        .filter((x) => x.closest('.ctrl') === c && !hasName(x));
      if (!ctls.length) return;
      const lbl = c.querySelector(':scope > label.lbl, :scope > .row > label.lbl');
      let t = lbl ? labelTextOf(lbl) : null;
      if (!t) {
        const prev = c.previousElementSibling;
        if (prev && prev.classList.contains('group-label') && prev.textContent.trim()) t = prev;
      }
      if (!t) return;
      ctls.forEach((x) => applyCaption(x, t));
    });
    root.querySelectorAll('select.p-in').forEach((x) => {
      if (hasName(x)) return;
      const wrap = x.closest('label');
      const cap = wrap ? labelTextOf(wrap) : null;
      if (cap && !cap.contains(x)) applyCaption(x, cap);
    });
  }
  /* Gözlemci geri çağrısı zaten toplu (mikro görev). requestAnimationFrame
     KULLANILMIYOR: arka plandaki ya da küçültülmüş pencerede hiç çalışmıyor
     ve adlar pencere görünene kadar boş kalıyordu. Bağlayıcının kendi
     değişiklikleri gözlemciyi bir kez daha tetikler; ikinci tur bir şey
     bulamaz ve durur. */
  if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
    let busy = false;
    new MutationObserver(() => {
      if (busy) return;
      busy = true;
      try { linkLabels(document); } finally { busy = false; }
    }).observe(document.body, { childList: true, subtree: true });
  }

  function el(tag, props, kids) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'class') e.className = props[k];
        else if (k === 'icon') continue;
        else if (k === 'html') e.innerHTML = props[k];
        else if (k === 'text') e.textContent = props[k];
        else if (k.startsWith('on') && typeof props[k] === 'function')
          e.addEventListener(k.slice(2), props[k]);
        /* Mantıksal öznitelikler: HTML'de VARLIKLARI belirleyicidir, değerleri
           değil. setAttribute('disabled', false) öğeyi disabled="false" yapar
           ve düğmeyi KAPATIR. Kayıt/Anlık Görüntü düğmeleri ile MilkDrop içe
           aktarma düğmesi tam bu yüzden hep pasif kalıyordu. */
        else if (BOOL_ATTRS[k]) {
          if (props[k]) e.setAttribute(k, '');
          else e.removeAttribute(k);
        /* <textarea> değerini öznitelikten ALMAZ (içeriği metin düğümüdür): value özniteliği
           yazılınca kutu boş kalıyordu. Metin katmanının "Yazı Metni" kutusu kayan yazı ya da
           kaydırma açılıp kart yeniden çizilince, başka katmana geçip dönünce boş görünüyordu;
           yazı ayarda duruyor, ekranda çiziliyordu. Değer özelliğe yazılır. */
        } else if (k === 'value' && tag === 'textarea') {
          e.value = props[k] == null ? '' : String(props[k]);
          e.defaultValue = e.value;
        // Tanımsız öznitelik yazılmaz: title="undefined" fare üstünde görünüyordu
        } else if (props[k] !== undefined) e.setAttribute(k, props[k]);
      }
    }
    /* İkon (#665): yazıdan ÖNCE, ayrı bir öğe olarak. Yazı kendi metin
       düğümünde kalıyor, çeviri o düğümü tam metin olarak eşliyor. */
    if (props && props.icon && window.SVIcons) {
      const txt = e.textContent;
      e.insertBefore(window.SVIcons.el(props.icon, txt ? 'svi-lead' : ''), e.firstChild);
      e.dataset.icon = props.icon;
    }
    (kids || []).forEach((c) => c && e.appendChild(c));
    if (tag === 'input' && props && props.type === 'range') queueMicrotask(() => paintRange(e));
    return e;
  }

  /* Kaydırıcının dolgusu: tarayıcıda izin parçası için özellik yok, yüzde değişkende. */
  function paintRange(r) {
    const min = Number(r.min) || 0;
    const max = r.max === '' ? 100 : Number(r.max);
    r.style.setProperty('--p', (max > min ? ((Number(r.value) - min) / (max - min)) * 100 : 0) + '%');
  }
  document.addEventListener('input', (e) => { if (e.target && e.target.type === 'range') paintRange(e.target); }, true);

  /* Sürükle-bırak ile sıralama.

     Sürüklenebilir olan SATIR değil, satırdaki tutamak. Sahne ve şablon
     satırlarında ad yazmak için metin kutuları var; draggable bir
     kapsayıcı Chromium'da o kutularda metin seçmeyi engelliyor.

     Tutamak aynı zamanda bir düğme: odaklanıp yukarı/aşağı ok tuşlarıyla
     da taşınabiliyor. Sürükle-bırak yalnızca fare ile çalışır ve tek yol
     olarak bırakılırsa klavyeyle sıralama hiç mümkün olmaz.

     Olaylar tek tek satırlara değil KAPSAYICIYA bağlanır; listeler her
     çizimde baştan kurulduğu için satır başına dinleyici bağlamak
     birikirdi. Kapsayıcı yeniden kullanılıyorsa ikinci kez bağlanmaz. */
  function dragHandle(title) {
    const h = el('button', {
      class: 'drag-handle', type: 'button', draggable: 'true',
      title: title || 'Sürükleyerek ya da yukarı/aşağı ok tuşlarıyla taşıyın',
      'aria-label': title || 'Taşı',
      icon: 'grip',
    });
    return h;
  }

  function sortableList(host, arr, itemSel, apply) {
    if (!host || host._svSortable) return;
    host._svSortable = true;
    let from = -1;

    const rows = () => Array.from(host.querySelectorAll(itemSel));
    const clearMarks = () => rows().forEach((r) => {
      r.classList.remove('drop-before', 'drop-after', 'dragging');
    });
    const rowAt = (t) => (t && t.closest ? t.closest(itemSel) : null);

    // Diziyi taşı; to, öğe ÇIKARILMADAN önceki hedef konumdur
    const move = (fromIdx, to) => {
      const list = arr();
      if (fromIdx < 0 || fromIdx >= list.length) return false;
      let t = to;
      const item = list[fromIdx];
      list.splice(fromIdx, 1);
      if (t > fromIdx) t--;
      t = Math.max(0, Math.min(list.length, t));
      if (t === fromIdx) { list.splice(fromIdx, 0, item); return false; }
      list.splice(t, 0, item);
      return true;
    };

    host.addEventListener('dragstart', (e) => {
      const h = e.target && e.target.closest ? e.target.closest('.drag-handle') : null;
      if (!h) { e.preventDefault(); return; }
      const row = rowAt(h);
      from = rows().indexOf(row);
      if (from < 0) return;
      row.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', String(from)); } catch { /* bazı tarayıcılar */ }
        if (e.dataTransfer.setDragImage) e.dataTransfer.setDragImage(row, 24, 16);
      }
    });

    host.addEventListener('dragover', (e) => {
      if (from < 0) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const row = rowAt(e.target);
      rows().forEach((r) => r.classList.remove('drop-before', 'drop-after'));
      if (!row) return;
      const b = row.getBoundingClientRect();
      row.classList.add(e.clientY < b.top + b.height / 2 ? 'drop-before' : 'drop-after');
    });

    host.addEventListener('drop', (e) => {
      if (from < 0) return;
      e.preventDefault();
      const row = rowAt(e.target);
      let to = arr().length;
      if (row) {
        to = rows().indexOf(row);
        const b = row.getBoundingClientRect();
        if (e.clientY >= b.top + b.height / 2) to++;
      }
      const moved = move(from, to);
      from = -1;
      clearMarks();
      if (moved) apply();
    });

    host.addEventListener('dragend', () => { from = -1; clearMarks(); });

    // Klavye: tutamak odaktayken yukarı/aşağı
    host.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const h = e.target && e.target.closest ? e.target.closest('.drag-handle') : null;
      if (!h) return;
      const i = rows().indexOf(rowAt(h));
      if (i < 0) return;
      e.preventDefault();
      const to = e.key === 'ArrowUp' ? i - 1 : i + 2; // +2: kendi yerinden sonraki komşunun ardı
      if (move(i, to)) {
        apply();
        // Yeniden çizimden sonra aynı öğenin tutamağına odağı geri ver
        const ni = e.key === 'ArrowUp' ? i - 1 : i + 1;
        requestAnimationFrame(() => {
          const r = rows()[ni];
          const nh = r && r.querySelector('.drag-handle');
          if (nh) nh.focus();
        });
      }
    });
  }

  function fmtVal(def, v) {
    if (def.fmt) return def.fmt(v);
    if (def.step && def.step >= 1) return String(Math.round(v));
    if (def.percent) return Math.round(v * 100) + '%';
    return (+v).toFixed(2);
  }

  // --------------------------------------------------------------------------
  // Panel API'si
  //
  // Studio, yayın, kontrol yüzeyi ve sahne üretici panelleri ayrı dosyalarda
  // duruyor (admin.js zaten büyük). Hepsi aynı yapılandırma nesnesini ve aynı
  // gönderim mantığını kullanmak zorunda; bu yüzden ortak yüzey burada tek
  // yerden veriliyor. Panel dosyaları admin.js'ten ÖNCE yüklenir ama API'yi
  // ancak çizim anında kullanır.
  // --------------------------------------------------------------------------
  /* Port alanı: tam sayı ve aralıkta değilse eski değer kalır, bildirim
     çıkar. Eskiden parseInt "1e3"ü 1, "70000"i 65535 yapıyor ya da boş
     değeri sessizce varsayılana çeviriyordu. `input` geçersizde eski
     değere döner. */
  function portValue(input, current, min) {
    const lo = min || 1;
    const n = Number(String(input.value).trim());
    if (String(input.value).trim() !== '' && Number.isInteger(n) && n >= lo && n <= 65535) return n;
    svToast(tr('Port {lo}–65535 arasında bir tam sayı olmalı.').replace('{lo}', String(lo)), 'err');
    input.value = String(current);
    return null;
  }

  window.SVPanel = {
    el,
    goToCard: (c, s) => goToCard(c, s),
    cfg: () => cfg,
    // Ses aygıtı listesi (ses köprüsünün yedek girişi, #813)
    audioDevices: () => audioDevices.slice(),
    /* İlk açılış karşılaması (#1118). Uygulama listesi yalnız uygulama başına yakalama
       kullanılabiliyorsa dolu; kaynak seçimi Ses Kaynakları kartındakiyle aynı yoldan gider. */
    audioApps: () => (window.SVAppAudio && !(appAudioStatus && appAudioStatus.available === false) ? window.SVAppAudio.candidates(audioApps) : []),
    setAudioSources: (arr) => {
      const list = Array.isArray(arr) ? arr.slice() : ['default'];
      setPath(cfg, 'audio.sources', list);
      if (list.every((s) => s === 'demo')) setPreviewLive(false, false);
      else wantPreviewLive();
      push(true);
      render();
    },
    openVisualizerNow: () => openVisualizerNow(),
    visualizerOpen: () => visOpen,
    // Ses Kaynakları kartının kendisi (ses köprüsü kartı, #813)
    audioSources: () => el('div', { class: 'br-sources' }, [buildControl(audioSourcesDef()), buildControl(AUDIO_REFRESH_DEF)]),
    portValue,
    push,
    rerender: () => { if (window.SVSceneShell) window.SVSceneShell.invalidateShelf(); render(); },
    // "Gelişmiş" görünüm açık mı (yedeklilik: atış aralığı ve eşik)
    advanced: () => advancedOn,
    // Bir bölüme git (yedeklilik durum bandı, #815)
    jumpTo: (e) => jumpTo(Object.assign({ path: null, advanced: false }, e)),
    /* Tek Ayarlar: üst sağ dişli ve sol ray aynı kategoriye gider. */
    openSettings: () => setCategory('settings'),
    setCategory: (id) => setCategory(id),
    setSection: (id) => setSection(id),
    sliderMax: (def) => sliderMax(def),
    resetCategory: (id) => resetCategory(id),
    scenes: () => ensureScenes(),
    activeSceneId: () => activeSceneId,
    sceneGradient: (s) => sceneGradient(s),
    sceneSummary: (s) => sceneSummary(s),
    saveScene: () => actions.saveScene(),
    // Telefon bağlantısı (src/admin/link-live.js): panelin kendi sahne işlemleri, onay sormadan
    updateScene: (id) => actions.updateScene(id),
    renameScene: (id, name) => actions.renameScene(id, name),
    addStarterScenes: () => actions.addStarterScenes(),
    starterButton: () => starterButton(),
    sceneThumbShot: (id) => sceneThumbShot(id),
    sectionsOf: (cat) => sectionSchema().filter((x) => x.category === cat && (!x.show || x.show())).map((x) => x.id),
    renderScenes: (o) => renderScenes(o),
    // Sahne grupları (scene-group-bar.js): tek seçim, bütün sahne listeleri
    sceneGroup: () => window.SVSceneGroupBar.current(),
    groupScenes: () => window.SVSceneGroupBar.scenes(),
    refreshSceneViews: () => { render(); renderScenes(); },
    pushSceneList: () => pushSceneList(),
    sortableList: (h, a, s, f) => sortableList(h, a, s, f),
    dragHandle: (title) => dragHandle(title),
    confirm: (m, o) => svConfirm(m, o),
    _sendStats: () => Object.assign({}, sendStats),
    // Önizleme kipinde Canlı sayfası Program'ın sahnesini görür
    activeSceneId: () => (draftOn() && activeCategory === 'live' ? programSceneId : activeSceneId),
    draftCue: DRAFT_CUE,
    programView: () => programView(),
    programEdit: (fn, now, key) => programEdit(fn, now, key),
    liveKeepCount: () => liveKeep.size,
    /* Tek kartı çizer (Sahne sayfasının denetçisi ve rafı). Çizilemiyorsa ya da o anda
       gösterilmiyorsa null. `part`: MilkDrop kartının rafa ya da denetçiye giden parçası. */
    sectionCard: (id, opts) => {
      const sec = sectionSchema().find((x) => x.id === id);
      const o = opts || {};
      if (!sec || (!o.always && sec.show && !sec.show())) return null;
      const MP = window.SVMilkdropPanel;
      if (o.part && MP && MP.setPart) MP.setPart(o.part);
      compactPresets = !!o.compact;
      try {
        return buildCard(sec);
      } catch (e) {
        console.error('Bölüm çizilemedi:', id, e);
        return brokenCard(sec);
      } finally {
        compactPresets = false;
        if (o.part && MP && MP.setPart) MP.setPart('');
      }
    },
    isBlackedOut: () => isBlackedOut(),
    toggleBlackout,
    // Yeniden çiz ve ardından gönder. Paneller çizim sırasında bağımlı
    // alanları düzeltebildiği için sıra bu şekilde olmalı.
    apply: applyAll,
    toast: svToast,
    confirm: svConfirm,
    imageOk,
    /* Kitaplık içe aktarmasının sonucu (ana süreç importResult). Yinelenen
       ya da eklenemeyen seçim artık sessiz kalmıyor. */
    importNote: (r) => {
      if (!r || r.canceled) return;
      // Tek bildirim kutusu var: eklenemeyen dosya daha önemli
      if (r.failed > 0) svToast(tr('Dosya eklenemedi: biçim desteklenmiyor, dosya boş ya da çok büyük.'), 'warn');
      else if (r.duplicates > 0) svToast(tr('Seçilen dosya kitaplıkta zaten var; yeniden eklenmedi.'), 'warn');
    },
    /* Görselleştirici tür etiketleri, TEK kaynaktan: bölüm şemasındaki tür
       seçicisi. Otomatik VJ paneli bunları kendi listesinde tekrar etseydi
       yeni bir tür eklenince iki liste sessizce ayrışırdı. */
    visualizerLabels: () => {
      const out = {};
      const secs = sectionSchema();
      for (const sec of secs) {
        for (const c of (sec.controls || [])) {
          if (c && c.path === 'visualizer.type' && Array.isArray(c.options)) {
            for (const o of c.options) if (o && o.value) out[o.value] = o.label;
          }
        }
      }
      return out;
    },
    /* Sahne uygulama TEK yerde. Otomatik VJ ve klip destesi kendi
       kopyalarını taşıyordu ve kopyalar eksikti: karartma koruması, görsel
       normalleştirme ve katman yığını eşitlemesi yalnızca buradaydı.
       Karartma açıkken kopyanın sahneyi doğrudan yazması, sahnedeki
       karartmayı kaldırırdı. */
    /* Önizleme modunda Canlı sayfası Program'ı sürer; diğer sayfalar taslağı (#1169). */
    pushList: () => pushSceneList(), // yalnız liste değişti: etkin sahnenin işareti silinmez
    applyScene: (id, opts) => (draftOn() && activeCategory === 'live' ? onProgram(() => actions.applyScene(id, opts)) : actions.applyScene(id, opts)),
    // Önizleme / Program (#1167)
    draftOn: () => draftOn(),
    draftArmed: () => !!(draft && draft.armed()),
    onProgram: (fn) => onProgram(fn),
    draftBegin: () => draftBegin(),
    draftEnd: () => draftEnd(),
    draftTake: (mode, seconds) => draftTake(mode, seconds),
    draftRevert: () => draftRevert(),
    draftCanRevert: () => !!(draftOn() && prevTakeCfg),
    draftClearScene: () => draftClearScene(),
    draftFromProgram: () => draftFromProgram(),
    draftRestore: () => draftRestore(),
    draftHasSaved: () => draftHasSaved(),
    draftDiscardSaved: () => draftDiscardSaved(),
    outputSafety: (o) => outputSafety(o),
    outputSafetyState: () => ({ freeze: !!(draft && draft.frozen()), mute: !!(draft && draft.muted()) }),
    tbarStart: (id) => actions.tbarStart(id),
    tbarRestore: (snap) => actions.tbarRestore(snap),
    /* Sahne uygulaması push sırasında vurguyu silmesin diye açılan bayrak. */
    releaseSceneAction: () => { sceneActionInFlight = false; },
    get: (p) => getPath(cfg, p),
    set: (p, v) => setPath(cfg, p, v),
    syncToggles: (p, v) => syncToggleInputs(p, v),

    /* MODÜL BAŞLIĞI. Arka planda çalışan bir şey için aç-kapa anahtarı yerine durum ve eylem:
       "Yayında · 2 istemci  [Durdur]". `status` durum satırının düğümü, `toggle(açılsın mı)` eylem.
       Ayarın yeri (cfg) ve davranışı değişmiyor: MCP, OSC ve sahneler aynı alanı okuyup yazıyor. */
    clampNotes,
    moduleHead(o) {
      const on = !!o.on;
      const act = el('button', {
        class: 'btn ' + (on ? 'ghost' : 'primary') + ' sv-module-act', type: 'button', icon: on ? 'stop' : 'play',
        text: tr(on ? (o.stop || 'Durdur') : (o.start || 'Başlat')), disabled: !!o.disabled,
        'data-module': o.id || '', 'aria-pressed': on ? 'true' : 'false',
        onclick: (e) => {
          e.currentTarget.disabled = true;
          Promise.resolve(o.toggle(!on)).finally(() => { if (e.currentTarget) e.currentTarget.disabled = false; });
        },
      });
      return el('div', { class: 'sv-module' + (on ? ' on' : '') + (o.error ? ' err' : '') }, [
        el('span', { class: 'sv-led' }),
        el('div', { class: 'sv-module-txt' }, [el('b', { text: tr(o.title) }), o.status || null]),
        act,
      ]);
    },
    // Sık kullanılan satır üreticileri — panellerin görünümü kartlarla aynı kalsın
    row(labelText, node) {
      return el('div', { class: 'ctrl' }, [
        el('div', { class: 'row' }, [el('label', { class: 'lbl', text: labelText }), node]),
      ]);
    },
    slider(labelText, path, opts) {
      const o = opts || {};
      return sliderCtrl({
        label: labelText, path,
        min: o.min == null ? 0 : o.min,
        max: o.max == null ? 1 : o.max,
        step: o.step == null ? 0.01 : o.step,
        percent: o.percent, fmt: o.fmt, noExtend: o.noExtend,
      });
    },
    toggle(labelText, path, opts) {
      const o = opts || {};
      return toggleCtrl({ label: labelText, path, rebuild: o.rebuild });
    },
    select(labelText, path, options, opts) {
      const o = opts || {};
      return selectCtrl({ label: labelText, path, options, rebuild: o.rebuild });
    },
    segment(labelText, path, options, opts) {
      const o = opts || {};
      return segmentCtrl({ label: labelText, path, options, rebuild: o.rebuild, onChange: o.onChange });
    },
    color(labelText, path) {
      return colorCtrl({ label: labelText, path });
    },

    /* Sahne/şablon eylemleri. Dışarıya AÇILIYOR çünkü zaman çizelgesi ve
       klip destesi de sahne uygulamak zorunda; kendi kopyalarını yazsalardı
       karartma durumu, etkin sahne kimliği ve görsel normalleştirmesi
       ellerinden kaçardı (Otomatik VJ’de olduğu gibi). */
    actions: () => actions,
    lightingModes: () => MODE_OPTIONS,
    /* Özel paneller (Genel Işık vb.) tek ayar sıfırlama / rozet için */
    isModified: (p) => isModified(p),
    resetPath: (p) => resetPath(p),
    defaultAt: (p) => defaultAt(p),
    revealInList,
  };

  /* Listenin etkin satırını YALNIZ o listenin içinde görünür yapar.
     `scrollIntoView` bütün ata kaydırıcıları da oynatıyordu: preset listesi
     bir kez kaydırıldıktan sonra katman kartındaki her değişiklik paneli
     yeniden çiziyor, sayfa da etkin MilkDrop presetine atlıyordu (ölçüm:
     bölüm kaydırması 1135 → 3517 px, tek bir "Sessiz" tıklamasıyla). */
  function revealInList(list, node) {
    if (!list || !node || !list.getBoundingClientRect || !node.getBoundingClientRect) return;
    const box = list.getBoundingClientRect();
    const r = node.getBoundingClientRect();
    if (r.top < box.top) list.scrollTop += r.top - box.top;
    else if (r.bottom > box.bottom) list.scrollTop += Math.min(r.bottom - box.bottom, r.top - box.top);
  }


  // --------------------------------------------------------------------------
  // Kontrol üreticileri
  // --------------------------------------------------------------------------
  function buildControl(def) {
    switch (def.type) {
      case 'slider':
        return sliderCtrl(def);
      case 'toggle':
        return toggleCtrl(def);
      case 'color':
        return colorCtrl(def);
      case 'segment':
        return segmentCtrl(def);
      case 'select':
        return selectCtrl(def);
      case 'colors':
        return colorsCtrl(def);
      case 'presets':
        return presetsCtrl(def);
      case 'userpresets':
        return userPresetsCtrl(def);
      case 'bgio':
        return bgIoCtrl(def);
      case 'settingsio':
        return settingsIoCtrl(def);
      case 'floatingtoggle':
        return floatingToggleCtrl(def);
      case 'floatingtools':
        return floatingToolsCtrl(def);
      case 'button':
        return buttonCtrl(def);
      case 'multisource':
        return multisourceCtrl(def);
      case 'audiofile':
        return audioFileCtrl(def);
      case 'durationinput':
        return durationInputCtrl(def);
      case 'exportpanel':
        return exportPanelCtrl(def);
      case 'exportqueue':
        return exportQueueCtrl(def);
      case 'lightingpanel':
        return lightingPanelCtrl(def);
      case 'lightinggeneralpanel':
        return window.SVLightingGeneral ? window.SVLightingGeneral.panel() : null;
      case 'dynamictheme':
        return dynamicThemeCtrl(def);
      case 'streampanel':
        return window.SVStream ? window.SVStream.panel() : null;
      case 'redundancypanel':
        return window.SVRedundancyPanel ? window.SVRedundancyPanel.panel() : null;
      case 'sectionlink': {
        const b = el('button', { class: 'btn small', type: 'button', icon: 'wave', text: tr(def.text) });
        b.addEventListener('click', () => goToCard(def.category, def.section));
        return el('div', { class: 'ctrl' }, [b, def.hint ? el('div', { class: 'studio-note dim-hint', text: tr(def.hint), style: 'margin-top:4px;' }) : null]);
      }
      case 'bridgepanel':
        return window.SVBridgePanel ? window.SVBridgePanel.panel() : null;
      case 'latencypanel':
        return window.SVLatencyPanel ? window.SVLatencyPanel.panel() : null;
      case 'preshowpanel':
        return window.SVPreshowPanel ? window.SVPreshowPanel.panel() : null;
      case 'studiopanel':
        return window.SVStudio ? window.SVStudio.panel() : null;
      case 'clubpanel':
        return window.SVClubPanel ? window.SVClubPanel.panel() : null;
      case 'extraspanel':
        return window.SVExtrasPanel ? window.SVExtrasPanel.panel(def.kind) : null;
      case 'controlpanel':
        return window.SVControl ? window.SVControl.panel(def.surface) : null;
      case 'mcppanel':
        return window.SVMcpPanel ? window.SVMcpPanel.panel() : null;
      case 'onboarding':
        return window.SVOnboarding ? window.SVOnboarding.settingsControl() : null;
      case 'phonelinkpanel':
        return window.SVPhoneLinkPanel ? window.SVPhoneLinkPanel.panel() : null;
      case 'scenegen':
        return window.SVSceneGen ? window.SVSceneGen.panel() : null;
      case 'layerspanel':
        return window.SVScenePanels ? window.SVScenePanels.layersPanel() : null;
      case 'effectspanel':
        return window.SVScenePanels ? window.SVScenePanels.effectsPanel() : null;
      case 'geometrypanel':
        return window.SVScenePanels ? window.SVScenePanels.geometryPanel() : null;
      case 'artnetpanel':
        return window.SVScenePanels ? window.SVScenePanels.artnetPanel() : null;
      case 'mqttpanel':
        return window.SVMqttPanel ? window.SVMqttPanel.panel() : null;
      case 'lednetpanel': {
        const L = window.SVLedNetPanel;
        if (!L) return null;
        return def.kind === 'wled' ? L.wledPanel() : def.kind === 'wledSync' ? L.wledSyncPanel() : L.sacnPanel();
      }
      case 'openrgbpanel':
        return window.SVOpenRGBPanel ? window.SVOpenRGBPanel.panel() : null;
      case 'texturepanel':
        return window.SVTexturePanel ? window.SVTexturePanel.panel() : null;
      case 'vcampanel':
        return window.SVVirtualCameraPanel ? window.SVVirtualCameraPanel.panel() : null;
      case 'flashpanel':
        return window.SVFlashGuardPanel ? window.SVFlashGuardPanel.panel() : null;
      case 'cablepanel':
        return window.SVCablePanel ? window.SVCablePanel.panel() : null;
      case 'autovjpanel':
        return window.SVAutoVJ ? window.SVAutoVJ.panel() : null;
      case 'timelinepanel':
        return window.SVTimelinePanel ? window.SVTimelinePanel.panel() : null;
      case 'clipdeckpanel':
        return window.SVClipDeckPanel ? window.SVClipDeckPanel.panel() : null;
      case 'modulationpanel':
        return window.SVModulationPanel ? window.SVModulationPanel.panel() : null;
      case 'analysispanel':
        return window.SVAnalysisPanel ? window.SVAnalysisPanel.panel() : null;
      case 'transitionpanel':
        return window.SVTransitionPanel ? window.SVTransitionPanel.panel() : null;
      case 'outputlimits':
        return window.SVOutputLimits ? window.SVOutputLimits.panel() : null;
      case 'perfpanel':
        return window.SVPerfPanel ? window.SVPerfPanel.panel() : null;
      case 'outputlayoutpanel':
        return window.SVOutputLayoutPanel ? window.SVOutputLayoutPanel.panel() : null;
      case 'aspectpanel':
        return window.SVAspectPanel ? window.SVAspectPanel.panel() : null;
      case 'mappingpanel':
        return window.SVMappingPanel ? window.SVMappingPanel.panel() : null;
      case 'milkdroppanel':
        return window.SVMilkdropPanel ? window.SVMilkdropPanel.panel() : null;
      case 'mdgenpanel':
        return window.SVMdGenPanel ? window.SVMdGenPanel.panel() : null;
      case 'mdeditpanel':
        return window.SVMdEditPanel ? window.SVMdEditPanel.panel() : null;
      case 'recordpanel':
        return window.SVRecordPanel ? window.SVRecordPanel.panel() : null;
      case 'templatepanel':
        return window.SVTemplatePanel ? window.SVTemplatePanel.panel() : null;
      case 'updatespanel':
        return window.SVUpdatesPanel ? window.SVUpdatesPanel.panel() : null;
      case 'aboutpanel':
        return window.SVAboutPanel ? window.SVAboutPanel.panel() : null;
      case 'language':
        return languageCtrl();
      case 'uitheme':
        return uiThemeCtrl();
      case 'extendedrange':
        return extendedRangeCtrl();
      case 'spacekey':
        return spaceKeyCtrl();
      case 'hotkeys':
        return window.SVHotkeysPanel ? window.SVHotkeysPanel.panel() : null;
      case 'panelsizes':
        return panelSizesCtrl();
      case 'grouppanel':
        return window.SVGroupPanel ? window.SVGroupPanel.panel() : null;
      case 'note': {
        // Metin işlev olabilir: içerik çizim anında hesaplanır (ör. ekran hızı)
        const note = el('div', {
          class: 'ctrl settings-io-note' + (def.warn ? ' warn' : ''),
          text: typeof def.text === 'function' ? def.text() : def.text,
        });
        if (def.attrs) {
          for (const k in def.attrs) note.setAttribute(k, def.attrs[k]);
        }
        /* İsteğe bağlı dış bağlantı (yalnız https): { text, href } ya da href işlev.
           Yeni sekmede açılır; masaüstünde pencere açma koruyucusu dış tarayıcıya verir. */
        const href = def.link ? (typeof def.link.href === 'function' ? def.link.href() : def.link.href) : '';
        if (href && /^https:\/\//.test(href)) {
          note.appendChild(document.createTextNode(' '));
          note.appendChild(el('a', { href, target: '_blank', rel: 'noopener', class: 'note-link', text: def.link.text }));
        }
        return note;
      }
      case 'scenes':
        return scenesCtrl(def);
      case 'displaypicker':
        return displayPickerCtrl(def);
      default:
        return null;
    }
  }

  const actions = {};

  function buttonCtrl(def) {
    const btn = el('button', {
      class: 'btn ghost small',
      icon: def.icon,
      text: def.label,
      onclick: () => {
        if (def.action && actions[def.action]) actions[def.action]();
      },
    });
    btn.style.marginTop = '2px';
    return el('div', { class: 'ctrl' }, [btn]);
  }

  // Genişletilmiş aralık açıkken üst sınır şemanın dediği kadar büyür
  function sliderMax(def) {
    return extendedRange ? window.SVSchema.extendedMax(def) : def.max;
  }

  function sliderCtrl(def) {
    /* Aralığın tek kaynağı şema (#905): hangi panelden gelirse gelsin bir yol
       şemadaysa kendi sınırları değil şemanınkiler geçerli. */
    const known = window.SVSchema.rangeFor(def.path);
    if (known && known.min !== undefined) {
      def.min = known.min;
      def.max = known.max;
      def.noExtend = !!known.noExtend;
    }
    const valSpan = el('span', { class: 'val' });
    const setText = (v) => (valSpan.textContent = fmtVal(def, v));
    /* nullable: değer null iken ayar "moda bırakılmış" demektir ve
       kaydırıcı o modun kendi varsayılanını gösterir. Bar yerleşimi
       böyle: dokunulmadığı sürece eski davranış aynen sürer, kaydırıcıya
       dokunulduğu anda somut bir değere geçer. */
    const raw = getPath(cfg, def.path);
    const cur = raw == null && def.nullable != null ? def.nullable : raw;
    setText(cur);
    const max = sliderMax(def);
    const input = el('input', {
      type: 'range',
      min: def.min,
      // Kayıtlı değer sınırın üstündeyse (aralık sonradan kapatıldıysa)
      // kaydırıcı onu kırpmasın
      max: Math.max(max, typeof cur === 'number' ? cur : max),
      step: def.step,
      value: cur,
      oninput: (e) => {
        const v = parseFloat(e.target.value);
        setPath(cfg, def.path, v);
        setText(v);
        push(false);
      },
    });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: def.label }), valSpan]),
      input,
    ]);
  }

  function syncToggleInputs(path, val) {
    document.querySelectorAll(`input[type="checkbox"][data-path="${path}"]`).forEach((box) => {
      if (box.checked !== !!val) box.checked = !!val;
    });
  }

  function toggleCtrl(def) {
    const input = el('input', {
      type: 'checkbox',
      'data-path': def.path,
      onchange: (e) => {
        const val = e.target.checked;
        setPath(cfg, def.path, val);
        if (def.path === 'audio.humGuard') {
          const prev = window.SVPreview;
          const eng = prev && prev.audioEngine && prev.audioEngine();
          if (eng) {
            if (eng.cfg) eng.cfg.humGuard = val;
            if (eng.analysis) eng.analysis.humGuard = val;
          }
        }
        syncToggleInputs(def.path, val);
        // Sıra önemli: render() panel gövdelerinin bağımlı alanları
        // normalleştirmesine izin verir, push() sonuçta oluşan tutarlı
        // yapılandırmayı gönderir.
        if (def.rebuild) render();
        push(true);
      },
    });
    input.checked = !!getPath(cfg, def.path);
    const rowChildren = [
      el('label', { class: 'lbl', text: tr(def.label) }),
      el('label', { class: 'switch' }, [input, el('span', { class: 'track' })]),
    ];
    const ctrlChildren = [el('div', { class: 'row' }, rowChildren)];
    if (def.hint) {
      ctrlChildren.push(el('div', { class: 'studio-note dim-hint', text: tr(def.hint), style: 'margin-top:4px;' }));
    }
    return el('div', { class: 'ctrl' }, ctrlChildren);
  }

  function colorCtrl(def) {
    const input = el('input', {
      type: 'color',
      value: getPath(cfg, def.path),
      oninput: (e) => {
        setPath(cfg, def.path, e.target.value);
        push(false);
      },
    });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: def.label }), input]),
    ]);
  }

  function segmentCtrl(def) {
    let cur = getPath(cfg, def.path);
    if (def.path === 'visualizer.colorMode' && !cur) {
      cur = cfg.visualizer && cfg.visualizer.rainbow ? 'rainbow' : 'custom';
    }
    const seg = el('div', { class: 'segment' });

    def.options.forEach((o) => {
      // { group: 'Başlık' } girdileri seçenek değil, ayırıcı başlıktır
      if (o.group) { seg.appendChild(el('div', { class: 'seg-group', text: tr(o.group) })); return; }
      const b = el('button', {
        class: cur === o.value ? 'active' : '',
        icon: o.icon,
        text: tr(o.label),
        onclick: () => {
          setPath(cfg, def.path, o.value);
          if (def.path === 'visualizer.colorMode' && cfg.visualizer) {
            cfg.visualizer.rainbow = (o.value === 'rainbow');
            /* Görselleştiricinin kendisi metin ya da çalan parçaysa onun
               kendi kipi de aynı olsun: çizici önce o kipi okuyor. */
            if (cfg.nowplaying && cfg.visualizer.type === 'nowplaying') {
              cfg.nowplaying.useCustomColor = (o.value === 'custom');
              cfg.nowplaying.colorMode = o.value;
            }
            if (cfg.text && cfg.visualizer.type === 'text') {
              cfg.text.useCustomColor = (o.value === 'custom');
              cfg.text.colorMode = o.value;
            }
          }
          /* Seçili görünümü hemen güncelle. rebuild/onChange olmadan
             (Otomatik VJ "Hangi Katmanlar" / "Sıra") panel yeniden
             çizilene kadar eski active sınıfı kalıyordu. */
          for (const sib of seg.querySelectorAll('button')) sib.classList.remove('active');
          b.classList.add('active');
          /* Değeri yazdıktan SONRA, yeniden çizimden ÖNCE: çağıran taraf
             yeni değere göre kendi durumunu düzeltebilsin (Otomatik VJ
             zamanlayıcısını sıfırlamak gibi). */
          if (typeof def.onChange === 'function') def.onChange(o.value);
          if (def.rebuild) render();
          push(true);
        },
      });
      seg.appendChild(b);
    });

    return el('div', { class: 'ctrl' }, [
      el('label', { class: 'lbl', text: tr(def.label) }),
      seg,
      def.hint ? el('div', { class: 'studio-note dim-hint', text: tr(def.hint), style: 'margin-top:4px;' }) : null,
    ]);
  }

  function selectCtrl(def) {
    /* `value`/`onChange`: ayarda kendi alanı olmayan, başka alanlardan
       türeyen seçimler için (dışa aktarma profili). */
    const cur = typeof def.value === 'function' ? def.value() : getPath(cfg, def.path);
    const opts = typeof def.options === 'function' ? def.options() : def.options;
    const sel = el('select', {
      onchange: (e) => {
        let v = e.target.value;
        if (def.numeric) v = parseFloat(v);
        if (typeof def.onChange === 'function') def.onChange(v);
        else setPath(cfg, def.path, v);
        if (def.rebuild) render();
        push(true);
      },
    });
    let found = false;
    opts.forEach((o) => {
      const opt = el('option', { value: o.value, text: o.label });
      if (String(o.value) === String(cur)) {
        opt.selected = true;
        found = true;
      }
      sel.appendChild(opt);
    });
    /* Kayıtlı değer bu bağlamda geçerli değilse (GIF'te 60 FPS, yalnız CPU
       kodlayıcısı olan bir biçimde "gpu") kutu GERÇEKTE uygulanacak olanı
       gösterir; ayar silinmez, başka biçime dönülünce yine geçerli olur. */
    if (!found && typeof def.fallback === 'function') {
      const fb = def.fallback(cur, opts);
      for (const opt of sel.options) {
        if (String(opt.value) === String(fb)) { opt.selected = true; found = true; }
      }
    }
    if (!found && cur != null) {
      const opt = el('option', { value: cur, text: String(cur) });
      opt.selected = true;
      sel.appendChild(opt);
    }
    /* Görünüş sınıfta: satır içi kenarlık `select:focus`u eziyor ve
       klavye odağı görünmüyordu (#777). */
    sel.classList.add('sel-ctrl');
    return el('div', { class: 'ctrl' }, [el('label', { class: 'lbl', text: def.label }), sel]);
  }

  function colorsCtrl(def) {
    const arr = getPath(cfg, def.path);
    const list = el('div', { class: 'colorlist' });
    for (let i = 0; i < 5; i++) {
      const input = el('input', {
        type: 'color',
        value: arr[i] || '#000000',
        oninput: (e) => {
          if (window.SVTemplatePanel && window.SVTemplatePanel.clearLastApplied) {
            window.SVTemplatePanel.clearLastApplied();
          }
          arr[i] = e.target.value;
          push(false);
        },
      });
      list.appendChild(input);
    }
    return el('div', { class: 'ctrl' }, [
      el('label', { class: 'lbl', text: def.label }),
      list,
    ]);
  }

  function presetsCtrl(def) {
    const grid = el('div', { class: 'presets' });
    const current = (cfg.background.gradient.colors || []).map((c) => String(c).toLowerCase()).join(',');
    if (compactPresets) {
      const sel = el('select', {
        onchange: (e) => {
          const p = window.SV.GRADIENT_PRESETS[Number(e.target.value)];
          if (!p) return;
          if (window.SVTemplatePanel && window.SVTemplatePanel.clearLastApplied) {
            window.SVTemplatePanel.clearLastApplied();
          }
          cfg.background.gradient.colors = p.colors.slice();
          push(true);
          render();
        },
      });
      sel.appendChild(el('option', { value: '', text: tr('Özel') }));
      let host = sel;
      window.SV.GRADIENT_PRESETS.forEach((p, i) => {
        if (p.group) { host = el('optgroup', { label: tr(p.group) }); sel.appendChild(host); }
        const on = p.colors.map((c) => String(c).toLowerCase()).join(',') === current;
        const o = el('option', { value: String(i), text: tr(p.name) });
        if (on) { o.selected = true; sel.value = String(i); }
        host.appendChild(o);
      });
      return el('div', { class: 'ctrl' }, [el('div', { class: 'row' }, [el('label', { class: 'lbl', text: tr('Hazır Tema') }), sel])]);
    }
    window.SV.GRADIENT_PRESETS.forEach((p) => {
      // 'group' taşıyan girdi aynı zamanda bir şablondur; başlık onun önüne gelir
      if (p.group) grid.appendChild(el('div', { class: 'preset-group', text: p.group }));
      const swatch = el('div', { class: 'swatch' });
      swatch.style.background = `linear-gradient(90deg, ${p.colors.join(',')})`;
      const active = p.colors.map((c) => String(c).toLowerCase()).join(',') === current;
      const card = el('div', { class: 'preset' + (active ? ' active' : ''), onclick: () => {
        if (window.SVTemplatePanel && window.SVTemplatePanel.clearLastApplied) {
          window.SVTemplatePanel.clearLastApplied();
        }
        cfg.background.gradient.colors = p.colors.slice();
        push(true);
        render();
      } }, [swatch, el('div', { class: 'name', text: p.name })]);
      grid.appendChild(card);
    });
    return el('div', { class: 'ctrl' }, [
      el('label', { class: 'lbl', text: 'Hazır Şablonlar' }),
      grid,
    ]);
  }

  // --- Kullanıcı renk şablonları (kaydet/yeniden adlandır/güncelle/sil + içe/dışa) ---
  function userPresetsCtrl() {
    if (!Array.isArray(cfg.userPresets)) cfg.userPresets = [];
    const wrap = el('div', { class: 'ctrl' });
    wrap.appendChild(el('label', { class: 'lbl', text: 'Kendi Şablonlarım' }));

    const list = el('div', { class: 'user-presets' });
    if (!cfg.userPresets.length) {
      list.appendChild(el('div', { class: 'up-empty', text: 'Henüz şablon yok. Sahne sayfasında arkaplanın renklerini ayarlayın, sonra burada “Mevcut Renkleri Kaydet”e basın.' }));
    }
    cfg.userPresets.forEach((p) => {
      const swatch = el('div', { class: 'up-swatch' });
      swatch.style.background = `linear-gradient(90deg, ${(p.colors || []).join(',')})`;
      swatch.title = 'Uygula';
      swatch.addEventListener('click', () => actions.applyUserPreset(p.id));

      const nameInput = el('input', {
        type: 'text', class: 'up-name', value: p.name || 'Şablon',
        onchange: (e) => { p.name = e.target.value.trim() || 'Şablon'; push(true); },
      });

      const applyBtn = el('button', { class: 'btn ghost small', text: 'Uygula', onclick: () => actions.applyUserPreset(p.id) });
      const updateBtn = el('button', { class: 'btn ghost small', icon: 'refresh', text: 'Güncelle', title: 'Mevcut renklerle güncelle', onclick: () => actions.updateUserPreset(p.id) });
      const delBtn = el('button', { class: 'btn ghost small danger', icon: 'trash', title: 'Sil', onclick: () => actions.deleteUserPreset(p.id) });

      const row = el('div', { class: 'up-item' }, [
        dragHandle('Şablonu taşı'),
        swatch,
        el('div', { class: 'up-main' }, [nameInput, el('div', { class: 'up-actions' }, [applyBtn, updateBtn, delBtn])]),
      ]);
      list.appendChild(row);
    });
    // Sıralama sürükle-bırak ya da ok tuşlarıyla
    sortableList(list, () => cfg.userPresets, '.up-item', () => { push(true); render(); });
    wrap.appendChild(list);

    const saveBtn = el('button', { class: 'btn ghost small', icon: 'save', text: 'Mevcut Renkleri Kaydet', onclick: () => actions.saveCurrentPreset() });
    const expBtn = el('button', { class: 'btn ghost small', icon: 'export', text: 'Dışa Aktar', onclick: () => actions.exportPresets() });
    const impBtn = el('button', { class: 'btn ghost small', icon: 'import', text: 'İçe Aktar', onclick: () => actions.importPresets() });
    const bar = el('div', { class: 'up-toolbar' }, [saveBtn, expBtn, impBtn]);
    wrap.appendChild(bar);
    return wrap;
  }

  // --- Arkaplan ayarlarını içe/dışa aktarma ---
  function bgIoCtrl() {
    const expBtn = el('button', { class: 'btn ghost small', icon: 'export', text: 'Arkaplanı Dışa Aktar', onclick: () => actions.exportBackground() });
    const impBtn = el('button', { class: 'btn ghost small', icon: 'import', text: 'Arkaplanı İçe Aktar', onclick: () => actions.importBackground() });
    return el('div', { class: 'ctrl' }, [
      el('label', { class: 'lbl', text: 'Arkaplan Ayarları (dosya)' }),
      el('div', { class: 'up-toolbar' }, [expBtn, impBtn]),
    ]);
  }

  // --- Dil seçici (eski modal Ayarlar penceresinden) ---
  function languageCtrl() {
    const saved = localStorage.getItem('sv-language') || 'auto';
    const sel = el('select', {
      onchange: async (e) => {
        const value = e.target.value;
        const R = window.SVRecordPanel;
        if (R && !(await R.mayReload())) { sel.value = localStorage.getItem('sv-language') || 'auto'; return; }
        if (value === 'auto') localStorage.removeItem('sv-language');
        else localStorage.setItem('sv-language', value);
        window.location.reload();
      },
    });
    [
      ['auto', 'Otomatik (Sistem dili)'],
      ['tr', 'Türkçe'],
      ['en', 'English'],
    ].forEach(([v, t]) => {
      const o = el('option', { value: v, text: tr(t) });
      if (v === (['auto', 'tr', 'en'].includes(saved) ? saved : 'auto')) o.selected = true;
      sel.appendChild(o);
    });
    /* Group header already says Dil — avoid a second Dil label. */
    return el('div', { class: 'ctrl' }, [
      sel,
      el('div', { class: 'studio-note dim-hint', text: tr('Dil değişikliği uygulamayı yeniden yükler.'), style: 'margin-top:4px;' }),
    ]);
  }

  // --- Arayüz teması (#770) ---
  /* Kartlar temanın kendi renkleriyle küçük bir panel çizer: zemin, kart,
     yazı, vurgu. Renkler src/shared/ui-themes.js tablosundan; bu dosyada
     renk yazılmaz. Seçim hemen uygulanır ve ayar dosyasına gider. */
  /* Arayüz temasının TEK yazma yolu (#957): başlıktaki tema menüsü yalnız
     SVUiTheme.set() çağırıyordu; cfg.ui.theme eski kalınca bir sonraki
     çizimde syncUiTheme() (ör. Ayarlar açılınca) eski temayı geri yüklüyordu.
     Artık ikisi de buradan: ayara yazar, uygular, kaydeder. */
  function commitUiTheme(id, render) {
    if (!window.SVUiTheme) return;
    const nid = window.SVUiThemes ? window.SVUiThemes.normalizeId(id) : id;
    if (!cfg.ui || typeof cfg.ui !== 'object') cfg.ui = {};
    cfg.ui.theme = nid;
    window.SVUiTheme.set(nid);
    if (render !== false) { push(true); scheduleRender(); }
  }
  function uiThemeCtrl() {
    const UT = window.SVUiThemes;
    if (!UT || !window.SVUiTheme) return null;
    const current = () => UT.normalizeId(cfg.ui && cfg.ui.theme);
    const prefersDark = () => !(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches);
    const opts = [];
    const pick = (id) => {
      commitUiTheme(id, false);
      opts.forEach((o) => {
        const on = o.dataset.theme === id;
        o.classList.toggle('active', on);
        o.setAttribute('aria-checked', on ? 'true' : 'false');
        o.tabIndex = on ? 0 : -1;
      });
      push(true);
      scheduleRender();
    };
    const preview = (t) => {
      const k = t.tokens;
      const box = el('span', { class: 'ui-theme-preview', 'aria-hidden': 'true' });
      box.style.background = k['--bg'];
      box.style.borderColor = k['--line2'];
      const card = el('span', { class: 'ui-theme-card' });
      card.style.background = k['--card'];
      card.style.borderColor = k['--line'];
      const l1 = el('span', { class: 'ui-theme-line' });
      l1.style.background = k['--text'];
      const l2 = el('span', { class: 'ui-theme-line short' });
      l2.style.background = k['--muted2'];
      const btn = el('span', { class: 'ui-theme-btn' });
      btn.style.background = 'linear-gradient(135deg, ' + k['--accent'] + ', ' + k['--accent-grad'] + ')';
      card.append(l1, l2, btn);
      box.appendChild(card);
      return box;
    };
    const grid = el('div', { class: 'ui-theme-grid', role: 'radiogroup', 'aria-label': tr('Arayüz Teması') });
    UT.CHOICES.forEach((c) => {
      const isSystem = c.id === UT.SYSTEM_ID;
      let swatch;
      if (isSystem) {
        // Cihazın şu an çözdüğü tema (#957): koyu → Karanlık, açık → Aydınlık, karşıtlık → Yüksek Karşıtlık
        const mc = !!(window.SVUiTheme.moreContrast && window.SVUiTheme.moreContrast());
        swatch = preview(UT.resolve(UT.SYSTEM_ID, prefersDark(), mc));
        swatch.setAttribute('data-resolved', UT.resolve(UT.SYSTEM_ID, prefersDark(), mc).id);
      } else {
        swatch = preview(UT.byId(c.id));
      }
      const label = el('span', { class: 'ui-theme-name', text: tr(c.name) });
      const o = el('button', {
        type: 'button', class: 'ui-theme-opt', role: 'radio',
        'data-theme': c.id,
        onclick: () => {
          // Fareyle tıklanınca da odak karta gelsin (bazı platformlarda düğme odak almaz)
          o.focus({ preventScroll: true });
          pick(c.id);
        },
      }, [swatch, label]);
      opts.push(o);
      grid.appendChild(o);
    });
    // Ok tuşlarıyla gezinme (radyo grubu davranışı)
    grid.addEventListener('keydown', (e) => {
      const i = opts.findIndex((o) => o.dataset.theme === current());
      let j = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % opts.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + opts.length) % opts.length;
      if (j < 0) return;
      e.preventDefault();
      pick(opts[j].dataset.theme);
      opts[j].focus();
    });
    const sel = current();
    opts.forEach((o) => {
      const on = o.dataset.theme === sel;
      o.classList.toggle('active', on);
      o.setAttribute('aria-checked', on ? 'true' : 'false');
      o.tabIndex = on ? 0 : -1;
    });
    const sysNote = sel !== UT.SYSTEM_ID
      ? tr('Yalnız paneli değiştirir; görselleştirici çıktısı, yayın katmanı ve kendi renkleriniz etkilenmez.')
      : window.SVUiTheme.moreContrast()
        ? tr('Cihazınız daha fazla karşıtlık istiyor; panel Yüksek Karşıtlık temasını kullanıyor.')
        : tr('Cihazınız şu an {0} kullanıyor; değişince panel de değişir. Sistemde yüksek karşıtlık açılırsa panel Yüksek Karşıtlık temasına geçer.').replace('{0}', window.SVUiTheme.current() ? tr(window.SVUiTheme.current().name) : tr(prefersDark() ? 'Karanlık' : 'Aydınlık'));
    return el('div', { class: 'ctrl' }, [
      grid,
      el('div', { class: 'studio-note dim-hint', text: sysNote, style: 'margin-top:6px;' }),
    ]);
  }

  // --- Genişletilmiş aralıklar (localStorage; cfg yolu yok) ---
  function extendedRangeCtrl() {
    const input = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        extendedRange = e.target.checked;
        localStorage.setItem('sv-extended-range', extendedRange ? '1' : '0');
        render();
      },
    });
    input.checked = !!extendedRange;
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: tr('Genişletilmiş Ayar Aralıkları') }),
        el('label', { class: 'switch' }, [input, el('span', { class: 'track' })]),
      ]),
      el('div', {
        class: 'studio-note dim-hint',
        text: tr('Kaydırıcıların üst sınırını 5 katına çıkarır; normalin çok üstünde değerler girebilirsiniz. Aşırı değerler performansı düşürebilir.'),
        style: 'margin-top:4px;',
      }),
    ]);
  }

  // --- Boşluk tuşu ve fareyle tıklanan düğme (localStorage; cfg yolu yok) ---
  function spaceKeyCtrl() {
    const input = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        spacePressesButton = e.target.checked;
        localStorage.setItem('sv-space-presses-button', spacePressesButton ? '1' : '0');
      },
    });
    input.checked = !!spacePressesButton;
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: tr('Boşluk Tıklanan Düğmeye Bassın') }),
        el('label', { class: 'switch' }, [input, el('span', { class: 'track' })]),
      ]),
      el('div', {
        class: 'studio-note dim-hint',
        text: tr('Kapalıyken Boşluk, fareyle bir düğmeye tıkladıktan sonra da sahneyi karartır. Açıkken o düğmeye yeniden basar (eski davranış). Klavyeyle (Tab) gelinen düğmede Boşluk her zaman düğmeye basar.'),
        style: 'margin-top:4px;',
      }),
    ]);
  }

  // --- Panel boyutları (panel-splits.js; localStorage, cfg yolu yok) ---
  function panelSizesCtrl() {
    const S = window.SVPanelSplits;
    if (!S) return null;
    const btn = el('button', {
      class: 'btn small', type: 'button', icon: 'reset', text: tr('Panel Boyutlarını Sıfırla'),
      onclick: () => {
        S.reset();
        svToast(tr('Panel boyutları varsayılana döndü.'));
      },
    });
    const sync = () => { btn.disabled = !S.customized(); };
    sync();
    const off = S.onChange(() => { if (!btn.isConnected) { off(); return; } sync(); });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: tr('Panel Boyutları') }),
        btn,
      ]),
      el('div', {
        class: 'studio-note dim-hint',
        text: tr('Sahne sayfasında rafın yüksekliğini ve yan panellerin genişliğini aradaki ayracı sürükleyerek değiştirebilirsiniz; boyutlar pencereyle orantılı büyüyüp küçülür. Ayraca çift tıklamak yalnız onu varsayılana döndürür.'),
        style: 'margin-top:4px;',
      }),
    ]);
  }

  // --- Tam yedek + yalnız ayarlar ---
  function backupBytes(n) {
    const v = Number(n) || 0;
    if (v >= 1024 * 1024 * 1024) return (v / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    if (v >= 1024 * 1024) return (v / (1024 * 1024)).toFixed(v >= 100 * 1024 * 1024 ? 0 : 1) + ' MB';
    return Math.max(1, Math.round(v / 1024)) + ' KB';
  }
  function settingsIoCtrl() {
    /* Tam yedek (full-backup.js): ayarlar, sahneler, renk şablonları ve
       sahnelerin kullandığı dosyalar tek arşivde. Videolar büyük olabilir;
       boyutları önceden yazılır, seçim bu bilgisayarda hatırlanır. */
    let withVideos = true;
    try { withVideos = localStorage.getItem('sv-backup-videos') !== '0'; } catch (e) { /* depolama yok */ }
    const vidInput = el('input', {
      type: 'checkbox',
      onchange: (e) => {
        try { localStorage.setItem('sv-backup-videos', e.target.checked ? '1' : '0'); } catch (err) { /* depolama yok */ }
      },
    });
    vidInput.checked = withVideos;
    const vidInfo = el('div', { class: 'studio-note dim-hint', style: 'margin-top:4px;' });
    const status = el('div', { class: 'settings-io-note backup-status', 'aria-live': 'polite' });
    const fullBtn = el('button', { class: 'btn small', icon: 'save', text: 'Tam Yedek Al', onclick: () => actions.exportFullBackup(vidInput.checked, status) });
    const restBtn = el('button', { class: 'btn ghost small', icon: 'import', text: 'Tam Yedekten Geri Yükle', onclick: () => actions.restoreFullBackup(status) });
    if (window.api && window.api.backupPlan) {
      window.api.backupPlan().then((p) => {
        if (!p || !p.ok) return;
        vidInfo.textContent = p.videos
          ? tr('Sahnelerde {n} video var, toplam {s}. Videosuz yedek küçük olur ama başka bir bilgisayarda o videolar eksik kalır.')
            .replace('{n}', String(p.videos)).replace('{s}', backupBytes(p.videoBytes))
          : tr('Sahnelerde video dosyası yok.');
      }).catch(() => {});
    }
    const expBtn = el('button', { class: 'btn ghost small', icon: 'export', text: 'Tüm Ayarları Dışa Aktar', onclick: () => actions.exportAllSettings() });
    const impBtn = el('button', { class: 'btn ghost small', icon: 'import', text: 'Ayarları İçe Aktar', onclick: () => actions.importAllSettings() });
    return el('div', { class: 'ctrl settings-io-panel' }, [
      el('div', { class: 'lbl backup-head', text: 'Tam Yedek' }),
      el('div', { class: 'settings-io-note', text: 'Ayarları, sahneleri, renk şablonlarını ve sahnelerin kullandığı dosyaları (presetler, logolar, videolar, sözler, MilkDrop dokuları) tek dosyaya yazar. Gösteriden önce saklamak ya da kurulumu başka bir bilgisayara taşımak için bunu kullanın.' }),
      el('div', { class: 'row', style: 'margin-top:8px;' }, [
        el('label', { class: 'lbl', text: 'Videoları Dahil Et' }),
        el('label', { class: 'switch' }, [vidInput, el('span', { class: 'track' })]),
      ]),
      vidInfo,
      el('div', { class: 'up-toolbar' }, [fullBtn, restBtn]),
      status,
      el('div', { class: 'lbl backup-head', text: 'Yalnız Ayarlar', style: 'margin-top:14px;' }),
      el('div', { class: 'settings-io-note', text: 'Ses, görünüm, Dynamic Lighting, performans, logo, görsel nesneler ve video dışa aktarma ayarlarını JSON dosyasına kaydeder. Renk şablonlarınız, sahneleriniz ve kitaplık dosyaları bu dosyaya girmez ve içe aktarma sırasında korunur.' }),
      el('div', { class: 'up-toolbar' }, [expBtn, impBtn]),
      sessionHistoryBox(),
    ]);
  }

  /* OTURUM GEÇMİŞİ (#452): önceki oturumların bittiği hâl. Liste ana süreçten gelir
     (session-recovery.js); dönmeden önce şu anki hâl de listeye eklenir. */
  function sessionHistoryBox() {
    const caps = window.SV_PLATFORM || {};
    if (!window.api || !window.api.sessionHistory || caps.isWeb || caps.isAndroid) return null;
    const list = el('div', { class: 'hist-list' }, [el('div', { class: 'studio-note dim-hint', text: 'Henüz önceki bir oturum yok. Uygulama her açıldığında bir önceki oturumun son hâli buraya eklenir.' })]);
    window.api.sessionHistory().then((items) => {
      if (!items || !items.length) return;
      list.replaceChildren(...items.map((h) => el('div', { class: 'hist-row' }, [
        el('div', { class: 'hist-main', 'data-no-i18n': '' }, [
          el('span', { class: 'hist-at', text: h.at ? new Date(h.at).toLocaleString() : '?' }),
          el('span', { class: 'dim-hint', text: [h.name ? tr(h.name) : '', h.scenes + ' ' + tr('Sahne'), h.layers + ' ' + tr('Katman')].filter(Boolean).join(' · ') }),
        ]),
        el('button', { class: 'btn ghost small', type: 'button', icon: 'undo', text: 'Bu Oturuma Dön', onclick: () => actions.restoreSession(h) }),
      ])));
    }).catch(() => {});
    return el('div', {}, [
      el('div', { class: 'lbl backup-head', text: 'Oturum Geçmişi', style: 'margin-top:14px;' }),
      el('div', { class: 'settings-io-note', text: 'Son 12 oturumun kapanıştaki hâli bu bilgisayarda saklanır: ayarlar, sahneler ve zaman çizelgesi. Kurtarma kopyaları kapalıysa yeni kayıt eklenmez.' }),
      list,
    ]);
  }

  // --- Sahneler (tüm görünümün anlık görüntüsü) ---
  // Bir sahne yalnızca "görünüm" alanlarını taşır; ses aygıtı, ekran, performans
  // ve dışa aktarma ayarları sahneden bağımsızdır.
  const SCENE_KEYS = window.SVSchema.SCENE_KEYS;

  /* Küçük resim bir renk şeridi: sahnenin arkaplan renkleri, gerçek bir
     kare değil. Yığın açıkken ekranı ilk görünen arkaplan KATMANI çiziyor;
     eskiden genel arkaplan okunuyordu ve farklı katmanlı sahneler aynı
     şeridi alıyordu. */
  function sceneBackground(data) {
    const L = window.SVLayers;
    if (data && L && L.firstLayerIndex && L.layerConfig) {
      const i = L.firstLayerIndex(data, 'background');
      if (i >= 0) {
        try { return L.layerConfig(data, data.layers[i]).background; } catch (e) { /* eksik sahne verisi */ }
      }
    }
    return data && data.background;
  }

  /* Çok koyu renkler kartta simsiyah görünüyordu: tonu koruyup açıklığı
     okunur bir tabana çekiyoruz. Çözülemeyen renk olduğu gibi kalıyor. */
  function visibleSwatch(c) {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c || '').trim());
    if (!m) return c;
    const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
    const rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const mx = Math.max(...rgb), mn = Math.min(...rgb), l = (mx + mn) / 2;
    const MIN_L = 0.16;
    if (l >= MIN_L) return c;
    // Gri tonlarda (doygunluk yok) eşit kaldırma; renkli tonlarda oranı koruyarak
    const lift = mx > 0 ? MIN_L * 2 / (mx + mn || 1e-6) : 0;
    const out = mx > 0 ? rgb.map((v) => Math.min(1, v * lift)) : rgb.map(() => MIN_L);
    return '#' + out.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }

  function sceneGradient(scene) {
    const bg = sceneBackground(scene && scene.data);
    if (!bg) return 'linear-gradient(135deg,#2a1f2e,#161013)';
    if (bg.type === 'solid') return visibleSwatch(bg.solidColor || '#08080f');
    const cols = (bg.gradient && bg.gradient.colors) || [];
    if (!cols.length) return 'linear-gradient(135deg,#2a1f2e,#161013)';
    return 'linear-gradient(135deg,' + cols.map(visibleSwatch).join(',') + ')';
  }

  function sceneSummary(scene) {
    const d = (scene && scene.data) || {};
    const parts = [];
    if (d.layerStack && d.layerStack.enabled && Array.isArray(d.layers) && d.layers.length) {
      const n = d.layers.length;
      parts.push(n === 1 ? '1 ' + tr('Katman') : tr('{n} Katman').replace('{n}', String(n)));
    } else {
      const type = (d.visualizer && d.visualizer.type) || 'none';
      parts.push(MC().label('visualizer', type));
    }
    if (d.logo && d.logo.enabled) parts.push('Logo');
    if (d.images && d.images.enabled && (d.images.items || []).length) parts.push('Nesneler');
    if (d.media && d.media.enabled) parts.push('Medya');
    if (d.text && d.text.enabled && d.text.content) parts.push('Metin');
    return parts.map(tr).join(' · ');
  }

  function scenesCtrl() {
    ensureScenes();
    const GB = window.SVSceneGroupBar;
    const group = GB.current();
    const shown = GB.scenes();
    const list = el('div', { class: 'user-presets' });
    if (!shown.length) list.appendChild(GB.empty('Henüz sahne yok. Beğendiğiniz görünümü ayarlayıp “Mevcut Görünümü Kaydet”e basın; daha sonra tek tıkla geri dönersiniz.'));
    shown.forEach((sc) => {
      const swatch = el('div', {
        class: 'up-swatch',
        title: 'Bu sahneyi uygula',
        style: 'background:' + sceneGradient(sc),
        onclick: () => actions.applyScene(sc.id),
      });
      const name = el('input', {
        class: 'up-name', type: 'text', value: tr(sc.name || 'Sahne'), title: tr('Sahne adı'),
      });
      name.addEventListener('change', () => actions.renameScene(sc.id, name.value));
      const applyBtn = el('button', { class: 'btn small', text: 'Uygula', onclick: () => actions.applyScene(sc.id) });
      const updBtn = el('button', { class: 'btn ghost small', icon: 'refresh', text: 'Güncelle', title: 'Mevcut görünümle güncelle', onclick: () => confirmUpdateScene(sc.id) });
      const expBtn = el('button', { class: 'btn ghost small', icon: 'export', title: 'Bu sahneyi dışa aktar', 'aria-label': 'Bu sahneyi dışa aktar', onclick: () => actions.exportScenes([sc.id]) });
      const moveBtn = GB.many() ? el('button', { class: 'btn ghost small', icon: 'folder', title: 'Gruba taşı', 'aria-label': 'Gruba taşı', onclick: (e) => GB.moveMenu(e.currentTarget, sc.id) }) : null;
      const delBtn = el('button', { class: 'btn ghost small danger', icon: 'trash', title: 'Sil', onclick: () => actions.deleteScene(sc.id) });
      list.appendChild(
        el('div', { class: 'up-item' + (sc.id === activeSceneId ? ' active' : '') }, [
          dragHandle('Sahneyi taşı'),
          swatch,
          el('div', { class: 'up-main' }, [
            name,
            el('div', { class: 'scene-meta', text: sceneSummary(sc) }),
            el('div', { class: 'up-actions' }, [applyBtn, updBtn, expBtn, moveBtn, delBtn].filter(Boolean)),
          ]),
        ])
      );
    });
    // Kitaplıktaki sahne listesi de dock'taki gibi sıralanabilir
    sortableList(list, () => shown, '.up-item', () => { window.SVSceneGroups.reorder(cfg, group, shown); pushSceneList(); render(); renderScenes(); });

    const toolbar = el('div', { class: 'up-toolbar' }, [
      el('button', { class: 'btn small', icon: 'save', text: 'Mevcut Görünümü Kaydet', onclick: () => actions.saveScene() }),
      el('button', { class: 'btn ghost small', icon: 'export', text: 'Dışa Aktar', onclick: () => actions.exportScenes() }),
      el('button', { class: 'btn ghost small', icon: 'import', text: 'İçe Aktar', onclick: () => actions.importScenes() }),
    ]);

    return el('div', { class: 'ctrl' }, [GB.bar(), list, toolbar]);
  }

  /* Ekrana sabitlenen sahne (#1179): seçilen ekran kayıtlı bir sahneyi gösterir, ötekiler
     canlı sahneyi izler. Tek ekranda anlamı yok; kayıtlı sabit varsa yine görünür. */
  function displaySceneCtrl() {
    const D = window.SVDisplayScenes;
    if (!D) return null;
    const scenes = (cfg.scenes || []).filter((s) => s && s.id && s.data);
    const pins = D.pins(cfg.display, displays);
    if (!pins.size && (displays.length < 2 || !scenes.length)) return null;
    const box = el('div', { class: 'disp-scenes' }, [
      el('div', { class: 'disp-scenes-title', text: 'Ekrana Sahne Sabitle' }),
    ]);
    displays.forEach((d) => {
      const cur = pins.get(d.id) || '';
      const known = scenes.some((s) => s.id === cur);
      const sel = el('select', {
        'aria-label': d.label,
        onchange: (e) => {
          cfg.display = cfg.display || {};
          D.setPin(cfg.display, d, e.target.value, displays);
          push(true);
          render();
        },
      }, [el('option', { value: '', text: 'Canlı sahneyi izle' })]);
      scenes.forEach((s) => sel.appendChild(el('option', { value: s.id, text: s.name || s.id })));
      sel.value = known ? cur : '';
      box.appendChild(el('div', { class: 'row' }, [el('label', { class: 'lbl', text: d.label }), sel]));
      if (cur && !known) box.appendChild(el('div', { class: 'settings-io-note warn', text: 'Bu ekrana sabitlenen sahne silinmiş; ekran canlı sahneyi izliyor.' }));
    });
    box.appendChild(el('div', { class: 'settings-io-note', text: 'Sabitlenen ekran, canlı sahne değişse de seçtiğiniz kayıtlı sahnede kalır; sahneyi güncellerseniz ekran da güncellenir. Karartma ve dondurma bütün ekranlarda geçerlidir. Zaman çizelgesi, Otomatik VJ ve geçiş kolu sabitlenen ekranı değiştirmez.' }));
    return box;
  }

  // --- Ekran seçici (üst çubuktakiyle aynı listeyi kart içinde gösterir) ---
  function displayPickerCtrl() {
    const wrap = el('div', { class: 'ctrl' });
    const list = el('div', { class: 'source-list' });
    displays.forEach((d) => {
      const box = el('input', {
        type: 'checkbox',
        onchange: (e) => {
          if (e.target.checked) {
            if (selectedDisplayIds.indexOf(d.id) === -1) selectedDisplayIds.push(d.id);
          } else {
            selectedDisplayIds = selectedDisplayIds.filter((x) => x !== d.id);
          }
          // Kullanıcının seçimi: bütün kutular kalkarsa boş liste boş kalır
          cfg.display = cfg.display || {};
          cfg.display.chosen = true;
          syncSelectedDisplays();
          push(false);
          renderDisplays();
          render();
          if (visOpen) window.api.openVisualizer(selectedDisplayIds);
        },
      });
      box.checked = selectedDisplayIds.indexOf(d.id) >= 0;
      const row = el('label', { class: 'source-item' }, [
        box,
        el('span', { class: 'source-icon', icon: 'monitor' }),
        el('span', { class: 'source-name', text: `${d.label} — ${d.size.width}×${d.size.height}` }),
      ]);
      list.appendChild(row);
    });
    wrap.appendChild(list);
    const pinCtl = displaySceneCtrl();
    if (pinCtl) wrap.appendChild(pinCtl);
    wrap.appendChild(
      el('div', { class: 'settings-io-note', style: 'margin-top:10px', text: 'Seçtiğiniz her ekranda ayrı bir tam ekran görselleştirme açılır. ESC hepsini kapatır.' })
    );
    return wrap;
  }

  // --- Ek görsel nesneler / partiküller yöneticisi ---




  /* Çalan parça kapağı: Windows'ta otomatik kapağın yedeği, diğer platformlarda tek kaynak. */

  function isGifLogo(lg) {
    if (!lg) return false;
    if (window.SVGif && window.SVGif.isAnimatedLogo) return window.SVGif.isAnimatedLogo(lg, lg.src);
    return lg.kind === 'gif' || /^data:image\/gif/i.test(lg.src || '') || /\.gif(?:$|\?)/i.test(lg.src || '');
  }



  function updateFloatingToggles() {
    document.querySelectorAll('[data-sv-floating-toggle]').forEach((box) => {
      box.checked = !!floatingOpen;
    });
  }

  function floatingToggleCtrl() {
    const box = el('input', {
      type: 'checkbox',
      onchange: async (e) => {
        const want = !!e.target.checked;
        if (want === floatingOpen) return;
        try {
          const r = await window.api.toggleFloating();
          floatingOpen = !!(r && r.open);
        } catch {
          floatingOpen = false;
        }
        updateFloatingToggles();
        /* Boyut/köşe araçları yalnızca açıkken anlamlı; kartı tazele. */
        render();
      },
    });
    box.checked = !!floatingOpen;
    box.setAttribute('data-sv-floating-toggle', '1');
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [
        el('label', { class: 'lbl', text: 'Yüzen pencere (PiP)' }),
        el('label', { class: 'switch' }, [box, el('span', { class: 'track' })]),
      ]),
      el('div', {
        class: 'settings-io-note',
        style: 'margin-top:6px',
        text: 'Ekrandan bağımsız küçük görselleştirici. Pencereyi dışarıdan kapatınca bu anahtar anında kapanır.',
      }),
    ]);
  }

  function floatingToolsCtrl() {
    const chip = (label, fn, icon, title) => el('button', {
      class: 'btn ghost small',
      type: 'button',
      text: icon ? '' : label,
      icon,
      title,
      onclick: fn,
    });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'lbl', text: tr('Boyut ve köşe') }),
      el('div', { class: 'float-tools' }, [
        chip('S', () => actions.floatingSizeS()),
        chip('M', () => actions.floatingSizeM()),
        chip('L', () => actions.floatingSizeL()),
      ]),
      el('div', { class: 'float-tools' }, [
        chip('', () => actions.floatingSnapTl(), 'corner-tl', 'Sol üst köşe'),
        chip('', () => actions.floatingSnapTr(), 'corner-tr', 'Sağ üst köşe'),
        chip('', () => actions.floatingSnapBl(), 'corner-bl', 'Sol alt köşe'),
        chip('', () => actions.floatingSnapBr(), 'corner-br', 'Sağ alt köşe'),
      ]),
    ]);
  }

  /* Ses Kaynakları kartının denetimleri; ses köprüsünün kartı da aynısını
     gösteriyor (#813): köprü bu kaynakların karışımını gönderir. */
  function phoneAudioIn() {
    const pl = cfg && cfg.phoneLink;
    return (pl && pl.audioIn && typeof pl.audioIn === 'object') ? pl.audioIn : {};
  }
  function audioSourcesDef() {
    return {
      type: 'multisource',
      path: 'audio.sources',
      label: 'Aktif Kaynaklar',
      devices: () => audioDevices,
      apps: () => (window.SVAppAudio ? window.SVAppAudio.candidates(audioApps) : []),
      appStatus: () => appAudioStatus,
    };
  }
  const AUDIO_REFRESH_DEF = { type: 'button', icon: 'refresh', label: 'Aygıtları Yenile', action: 'refreshDevices' };
  // Rehberli onarım (#1285): bant yalnız tanılama düşünce çıkıyor; ses gelmiyorsa da buradan
  const AUDIO_REPAIR_DEF = { type: 'button', icon: 'check-circle', label: 'Ses Sorununu Çöz', action: 'repairAudio' };

  /* Ev sahibinin kendi ses seçicisi (tarayıcı sürümündeki alt çubuk) Ses Kaynakları
     kartıyla aynı yoldan yazar: ayar, kart, önizleme rozeti ve çıkış birlikte değişir.
     Masaüstünde çağıran yok. */
  window.SVAudioSourcesHost = {
    get: () => { const v = cfg && getPath(cfg, 'audio.sources'); return Array.isArray(v) ? v.slice() : []; },
    set: (arr) => {
      if (!cfg || !Array.isArray(arr)) return;
      setPath(cfg, 'audio.sources', arr.slice());
      wantPreviewLive();
      push(true);
      render();
    },
  };

  /* Ses Kaynakları seçicisi ortak parçada (audio-sources.js): ses
     köprüsünün durum penceresi de aynısını çiziyor (#813). */
  function multisourceCtrl(def) {
    return window.SVAudioSources.control(def, {
      el,
      tr,
      get: () => getPath(cfg, def.path),
      set: (arr) => { setPath(cfg, def.path, arr); wantPreviewLive(); push(true); render(); },
      appMeter,
      /* Önceki çizimin seviyeleri yeni çubuklara taşınsın diye eski harita
         appMeter içinde okunuyor; bu çizimde olmayan uygulamalar düşüyor. */
      keepMeters: (keep) => { for (const k of Array.from(appMeterEls.keys())) if (!keep.has(k)) appMeterEls.delete(k); },
      requestPermission: () => actions.requestAppAudioPermission(),
    });
  }

  /* Uygulama satırının canlı ölçeri (#516). Simge yerinde kalıyor:
     ölçer akışı gelmezse (eski yardımcı, Windows dışı) satır eskisi gibi
     sesli / sessiz simgesiyle okunur. */
  function appMeter(match) {
    const AA = window.SVAppAudio;
    if (appMetersBroken || !window.api || !window.api.appAudioMeters) return null;
    const fill = el('i');
    const key = AA.baseName(match);
    const prev = appMeterEls.get(key);
    const level = prev ? prev.level : 0;
    fill.style.transform = 'scaleX(' + level.toFixed(3) + ')';
    appMeterEls.set(key, { fill, level, target: prev ? prev.target : 0, at: 0 });
    if (level > 0) stepAppMeters(); // yeni çubuk düşüşe kaldığı yerden devam etsin
    return el('span', { class: 'source-meter', title: 'Anlık ses seviyesi', 'aria-hidden': 'true' }, [fill]);
  }


  // --- Video dışa aktarma: ses dosyası seçici ---
  /* Dışa aktarılacak çizelgenin duyulur sesi (#1172): { clips, duration, name }
     ya da null. Ana süreçteki kuralın aynısı: çizelge dahil, seçilen çizelge
     etkin ve en az bir duyulur ses klibi var. */
  function exportTimelineAudio() {
    const e = cfg.export || {};
    const A = window.SVTimelineAudioCore;
    if (e.includeTimeline !== true || !A || !window.SVTimeline || !window.SVTimeline.listTimelineBank) return null;
    const id = exportTimelineId();
    let sel = null;
    try { sel = window.SVTimeline.listTimelineBank(cfg.timeline || {}).find((x) => x && x.id === id) || null; } catch { sel = null; }
    // Video klip sesi de çizelge sesidir (#1175)
    const all = A.allTracks ? A.allTracks(sel) : sel.audioTracks;
    if (!sel || sel.itemEnabled === false || !A.hasAudio(all)) return null;
    return Object.assign(A.exportAudioSummary(all), { name: sel.name || '' });
  }
  // Dışa aktarılacak çizelge: seçilmediyse ('') etkin çizelge
  function exportTimelineId() {
    const e = cfg.export || {};
    return e.timelineId || (cfg.timeline && cfg.timeline.id) || '';
  }
  /* Bu işin ses kaynağı: 'timeline' (kilitli seçici), 'file' ya da 'none'
     (çizelge dahil, çizelgede ses yok, dosya da seçilmedi: sessiz video,
     çizelgenin uzunluğunda). Geçersiz kılma açıkken dosya istenir. */
  function exportAudioFrom() {
    if (exportTimelineAudio() && !exportAudioOverride) return 'timeline';
    const inc = !!(cfg.export && cfg.export.includeTimeline === true);
    if (inc && !exportAudioOverride && !exportAudioPath) return 'none';
    return 'file';
  }
  function exportTimelineName() {
    const id = exportTimelineId();
    try {
      const hit = window.SVTimeline.listTimelineBank(cfg.timeline || {}).find((x) => x && x.id === id);
      return (hit && hit.name) || '';
    } catch { return ''; }
  }
  /* Kilit ve not, seçim/anahtar değişince ve ses klibi düzenlenince
     beklemeden yeniden çizilir (panel açıksa). */
  let exportAudioPaint = null;
  function refreshExportAudio() {
    if (exportAudioPaint) exportAudioPaint();
  }

  /* Sabit süre: kaydırıcı (küp ölçek, 1 sn .. 4 sa) ve elle yazılan alan
     (ss, dd:ss, sa:dd:ss) iki yönlü eş. Geçersiz ya da sınır dışı yazım
     kaydedilmez; alan kırmızı olur ve sınır ipucu gösterilir. */
  function durationInputCtrl(def) {
    const FX = window.SVExportFormats;
    const MAX = FX ? FX.MAX_SECONDS : 14400;
    const cur = () => Math.max(1, Math.min(MAX, Math.round(Number(getPath(cfg, def.path)) || 30)));
    const valSpan = el('span', { class: 'val', text: fmtClock(cur()) });
    const field = el('input', {
      type: 'text', class: 'export-duration-input', inputmode: 'numeric', spellcheck: 'false',
      value: fmtClock(cur()), 'aria-label': tr('Süre (dd:ss ya da sa:dd:ss)'),
      title: tr('Saniye, dd:ss ya da sa:dd:ss yazın (1 sn – 4 sa).'),
    });
    const slider = el('input', {
      type: 'range', min: 0, max: FX ? FX.SLIDER_STEPS : 1000, step: 1,
      value: FX ? FX.secondsToSlider(cur()) : 0,
    });
    const hint = el('div', { class: 'studio-note dim-hint export-duration-hint', text: '' });
    const set = (sec, from) => {
      setPath(cfg, def.path, sec);
      valSpan.textContent = fmtClock(sec);
      if (from !== 'field') field.value = fmtClock(sec);
      if (from !== 'slider' && FX) slider.value = FX.secondsToSlider(sec);
      field.classList.remove('bad');
      hint.textContent = '';
    };
    slider.addEventListener('input', () => {
      if (!FX) return;
      set(FX.sliderToSeconds(Number(slider.value)), 'slider');
      push(false);
    });
    const commit = (final) => {
      const sec = FX ? FX.parseClock(field.value) : Number(field.value);
      if (sec == null || !(sec >= 1) || sec > MAX) {
        field.classList.add('bad');
        hint.textContent = tr('Geçerli bir süre yazın: 1 sn ile 4:00:00 arası (ör. 90, 1:30, 1:02:05).');
        if (final) { field.value = fmtClock(cur()); field.classList.remove('bad'); hint.textContent = ''; }
        return;
      }
      set(sec, final ? 'commit' : 'field');
      push(!!final);
    };
    field.addEventListener('input', () => commit(false));
    field.addEventListener('change', () => commit(true));
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); field.blur(); } });
    return el('div', { class: 'ctrl' }, [
      el('div', { class: 'row' }, [el('label', { class: 'lbl', text: def.label }), valSpan]),
      el('div', { class: 'export-duration-row' }, [slider, field]),
      hint,
    ]);
  }

  function audioFileCtrl() {
    const wrap = el('div', { class: 'ctrl export-audio-src' });
    let lastSig = null;
    const paint = (force) => {
      if (!wrap.isConnected && lastSig !== null) { if (exportAudioPaint === paint) exportAudioPaint = null; return; }
      const tla = exportTimelineAudio();
      const locked = !!tla && !exportAudioOverride;
      const from = exportAudioFrom();
      const sig = JSON.stringify([tla, from, exportAudioOverride, exportAudioName]);
      if (!force && sig === lastSig) return;
      lastSig = sig;
      wrap.innerHTML = '';
      const name = el('div', {
        class: 'export-filename' + (locked ? ' locked' : ''),
        id: 'exportAudioName',
        text: locked
          ? tr('Zaman çizelgesi sesi kullanılıyor: {n} klip, {d}').replace('{n}', String(tla.clips)).replace('{d}', fmtClock(tla.duration))
          : (exportAudioName || 'Henüz dosya seçilmedi'),
      });
      const btn = el('label', { class: 'filebtn' + (locked ? ' disabled' : ''), icon: 'music', text: 'Ses Dosyası Seç (MP3 / WAV / FLAC)' });
      if (locked) {
        btn.setAttribute('aria-disabled', 'true');
        btn.title = tr('Çizelgenin sesi kullanılıyor. Başka bir dosya için "Başka ses dosyası kullan"ı açın.');
      }
      btn.addEventListener('click', async () => {
        if (exporting || exportAudioFrom() === 'timeline') return;
        const p = await window.api.pickExportAudio();
        if (p) {
          exportAudioPath = p;
          exportAudioName = p.split(/[\\/]/).pop();
          name.textContent = exportAudioName;
          paint(true);
        }
      });
      const kids = [btn, name];
      // Çizelge dahil, sesi yok, dosya yok: dosya istenmez, video sessiz çıkar
      if (from === 'none') {
        name.textContent = tr('Ses dosyası gerekmiyor: video çizelgenin uzunluğunda, sessiz çıkar.');
      }
      if (tla) {
        // Geçersiz kılma: dosya seçilir ve çizelge sesi videoya girmez; kapatınca çizelge sesi geri gelir
        const box = el('input', { type: 'checkbox', id: 'exportAudioOverride' });
        box.checked = exportAudioOverride;
        box.addEventListener('change', () => { exportAudioOverride = box.checked; paint(true); });
        kids.push(el('label', { class: 'export-audio-override' }, [box, el('span', { text: 'Başka ses dosyası kullan' })]));
      }
      for (const k of kids) wrap.appendChild(k);
    };
    paint(true);
    exportAudioPaint = paint;
    return wrap;
  }

  // --- Video dışa aktarma kuyruğu (#526) ---
  /* Kuyruk ana süreçte; panel yalnız durumu çiziyor ve komut gönderiyor.
     Liste kendi kutusunda yeniden çiziliyor, kartın geri kalanı değil. */
  let exportQueueSt = { running: false, items: [] };
  let exportQueueDir = '';
  let exportByQueue = false; // panelin "çalışıyor" hâlini kuyruk mu açtı
  const QUEUE_STATUS = {
    waiting: ['Bekliyor', ''], running: ['Çalışıyor', 'play'], done: ['Bitti', 'check'],
    error: ['Hata', 'warning'], cancelled: ['İptal edildi', 'stop'],
  };

  /* Kuyruk işinin önerilen adı: "Parça - Sahne - 1080p.mp4". Çözünürlük
     adda: aynı şarkı üç çözünürlükte aynı klasöre gidebilsin. */
  function queueItemName(audioPath, fmt) {
    const FX = window.SVExportFormats;
    const title = String(audioPath || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
    const e = cfg.export || {};
    const base = FX ? FX.outputName({ title, scene: activeSceneName() }, '') : title;
    const name = base + ' - ' + (e.resolution || '1080p');
    return (FX ? FX.sanitizeFileName(name, 'export') : name) + '.' + (fmt ? fmt.ext : 'mp4');
  }

  function queueItemOpts() {
    const e = cfg.export || {};
    const dur = exportDuration();
    const fmt = exportFormat();
    return {
      format: fmt ? fmt.id : 'mp4-h264',
      resolution: e.resolution, fps: e.fps, quality: e.quality, encoder: e.encoder, speed: e.speed,
      duration: { mode: dur.mode, seconds: dur.seconds, bars: dur.bars, bpm: dur.bpm },
      chapters: !!e.chapters && (!fmt || fmt.kind === 'video'),
      chapterList: !!e.chapterList && (!fmt || fmt.kind === 'video'),
      loop: !!e.loop && !e.chapters && (!fmt || fmt.kind !== 'sequence'), loopCrossfade: e.loopCrossfade,
      analysis: !!e.analysis,
      includeTimeline: e.includeTimeline === true,
      timelineId: e.timelineId || (cfg.timeline && cfg.timeline.id),
      sceneName: activeSceneName(),
    };
  }

  const TIMELINE_AUDIO = '\u0000timeline'; // kuyruk listesinde "çizelge sesi" işareti
  async function queueAddFiles(files) {
    if (!files || !files.length) return;
    const dir = await window.api.pickExportFolder(exportQueueDir || undefined);
    if (!dir) return;
    exportQueueDir = dir;
    push(true); // eklenen işler sahnenin şu anki hâlini dondursun
    const fmt = exportFormat();
    const sep = dir.indexOf('\\') >= 0 ? '\\' : '/';
    /* Her iş kendi ses kararını taşır (#1172): dosya listesi 'file', kilitli
       seçiciyle eklenen tek iş 'timeline' (adı çizelgeden). */
    const items = files.map((a) => {
      const fromTl = a === TIMELINE_AUDIO;
      // Çizelge işi: sesi varsa 'timeline', yoksa sessiz 'none'
      const from = fromTl ? exportAudioFrom() : 'file';
      const tla = fromTl ? exportTimelineAudio() : null;
      const title = fromTl ? ((tla && tla.name) || exportTimelineName() || tr('Zaman çizelgesi sesi')) : a;
      return {
        audioPath: fromTl ? null : a, audioFrom: from,
        outputPath: dir.replace(/[\\/]+$/, '') + sep + queueItemName(title, fmt),
        opts: Object.assign(queueItemOpts(), { audioFrom: from }),
      };
    });
    const r = await window.api.exportQueueAdd(items);
    if (r && r.added && r.added.length < items.length) {
      P().toast(tr('Bazı işler eklenemedi (en çok 200 iş, geçerli bir yol gerekir).'), 'warn');
    }
  }

  function renderExportQueue() {
    const box = $('exportQueueList');
    if (!box) return;
    box.innerHTML = '';
    const st = exportQueueSt || { items: [] };
    if (!st.items.length) {
      box.appendChild(el('div', { class: 'studio-note dim-hint', text: 'Kuyruk boş.' }));
    }
    for (const it of st.items) {
      const [label, icon] = QUEUE_STATUS[it.status] || [it.status, ''];
      const meta = [it.format, it.resolution, it.fps ? it.fps + ' fps' : '', it.audioName].filter(Boolean).join(' · ');
      const actions = [];
      if (it.status === 'error' || it.status === 'cancelled') {
        actions.push(el('button', { class: 'btn ghost small', type: 'button', icon: 'refresh', text: 'Yeniden Dene',
          onclick: () => window.api.exportQueueRetry(it.id) }));
      }
      if (it.status !== 'running') {
        actions.push(el('button', { class: 'btn ghost small', type: 'button', icon: 'trash', text: 'Kaldır',
          onclick: () => window.api.exportQueueRemove(it.id) }));
      }
      const row = el('div', { class: 'export-queue-row q-' + it.status, title: it.message || it.output || it.outputPath }, [
        el('div', { class: 'q-main' }, [
          el('div', { class: 'q-name', text: it.name }),
          el('div', { class: 'q-meta', text: meta }),
        ]),
        el('div', { class: 'q-status', icon, text: label }),
        el('div', { class: 'q-actions' }, actions),
      ]);
      box.appendChild(row);
    }
    const run = $('exportQueueRun');
    if (run) {
      const waiting = st.items.some((x) => x.status === 'waiting');
      if (window.SVIcons) window.SVIcons.set(run, st.running ? 'stop' : 'play', st.running ? 'Kuyruğu Durdur' : 'Kuyruğu Başlat');
      run.className = 'btn ' + (st.running ? 'danger' : 'primary') + ' small';
      run.disabled = !st.running && !waiting;
    }
  }

  function exportQueueCtrl() {
    const add = el('button', {
      class: 'btn ghost small', type: 'button', icon: 'plus', text: 'Kuyruğa Ekle',
      onclick: async () => {
        if (exportAudioFrom() !== 'file') { await queueAddFiles([TIMELINE_AUDIO]); return; }
        if (!exportAudioPath) { setExportStatus('Önce bir ses dosyası seçin.', 'err'); return; }
        await queueAddFiles([exportAudioPath]);
      },
    });
    const addMany = el('button', {
      class: 'btn ghost small', type: 'button', icon: 'music', text: 'Birden Çok Ses Ekle',
      onclick: async () => queueAddFiles(await window.api.pickExportAudioMulti()),
    });
    const run = el('button', {
      class: 'btn primary small', type: 'button', id: 'exportQueueRun', icon: 'play', text: 'Kuyruğu Başlat',
      onclick: async () => {
        if (exportQueueSt.running) { await window.api.exportQueueStop(); return; }
        push(true);
        const r = await window.api.exportQueueStart();
        if (r && r.ok === false && r.error && r.error !== 'running') setExportStatus(r.error, 'err', 'warning');
      },
    });
    const clear = el('button', {
      class: 'btn ghost small', type: 'button', icon: 'check-circle', text: 'Bitenleri Temizle',
      onclick: () => window.api.exportQueueClear(),
    });
    const list = el('div', { class: 'export-queue', id: 'exportQueueList' });
    const box = el('div', { class: 'ctrl sv-queue-box' }, [
      el('div', { class: 'sv-chead' }, [
        el('h3', { class: 'sv-grow', text: tr('Dışa Aktarma Kuyruğu') }),
        el('button', { class: 'sv-info', type: 'button', icon: 'info', 'aria-label': tr('Her iş eklendiği andaki sahneyi ve ayarları kullanır; biri hata verse de sonraki çalışır. Bir sahneyi birden çok şarkıya ya da bir şarkıyı birden çok çözünürlüğe aynı klasöre çıkarmak için.') }),
        el('div', { class: 'sv-queue-acts' }, [clear, addMany, add, run]),
      ]),
      list,
    ]);
    setTimeout(renderExportQueue, 0);
    return box;
  }

  // --- Video dışa aktarma: çalıştır düğmesi + ilerleme ---
  function exportPanelCtrl() {
    const runBtn = el('button', {
      class: 'btn primary', id: 'exportRunBtn', icon: 'clapper', text: 'Videoya Aktar',
      onclick: () => actions.runExport(),
    });
    // Yalnız süren işi iptal eder; kuyrukta bekleyenler sürer ("Kuyruğu Durdur" hepsini durdurur)
    const cancelBtn = el('button', {
      class: 'btn ghost small', id: 'exportCancelBtn', icon: 'stop', text: 'İptal',
      title: 'Süren dışa aktarmayı iptal et. Kuyrukta bekleyen işler sırayla sürer; hepsini durdurmak için Kuyruğu Durdur.',
      onclick: () => { setExportStatus('İptal ediliyor…'); window.api.cancelExport(); },
    });
    cancelBtn.style.display = exporting ? 'inline-flex' : 'none';
    cancelBtn.style.marginLeft = '8px';
    runBtn.disabled = exporting;
    const anBtn = el('button', {
      class: 'btn ghost', id: 'exportAnalysisBtn', icon: 'wave', text: 'Yalnız Ses Analizi',
      title: 'Video çizmeden yalnız ses analizini yazar: JSON, CSV ve MIDI',
      onclick: () => actions.runAnalysisExport(),
    });
    anBtn.style.marginLeft = '8px';
    anBtn.disabled = exporting;

    const fill = el('i', { id: 'exportProgressFill' });
    fill.style.width = (exporting ? exportPct : 0) + '%';
    const bar = el('div', { class: 'export-progress', id: 'exportProgressBar' }, [fill]);
    bar.style.display = exporting ? 'block' : 'none';

    const status = el('div', { class: 'export-status', id: 'exportStatus' });
    if (exportStatusText) {
      status.className = 'export-status' + (exportStatusCls ? ' ' + exportStatusCls : '');
      if (window.SVIcons) window.SVIcons.set(status, exportStatusIcon || '', exportStatusText);
      else status.textContent = exportStatusText;
    }

    return el('div', { class: 'sv-export-run' }, [
      el('div', { class: 'row' }, [runBtn, cancelBtn, anBtn]),
      bar,
      status,
    ]);
  }

  // --------------------------------------------------------------------------
  const actions_moduleHead = (o) => window.SVPanel.moduleHead(o);
  function lightingPanelCtrl() {
    const lighting = cfg.lighting || (cfg.lighting = window.SV.defaultConfig().lighting);
    const devices = Array.isArray(lightingInfo.devices) ? lightingInfo.devices : [];
    const available = !!lightingInfo.supported && devices.length > 0;
    const apply = (rebuild = false) => {
      push(rebuild);
      if (rebuild) render();
    };

    const statusText = !lightingInfo.supported
      ? 'Bu Windows sürümünde Dynamic Lighting desteklenmiyor.'
      : available
        ? ''
        : 'Uyumlu Dynamic Lighting aygıtı bulunamadı.';
    const resolvedStatusText = available ? devices.length + ' uyumlu aydınlatma aygıtı bulundu' : statusText;
    const status = el('div', { class: available ? 'lighting-status ok' : 'lighting-status', icon: available ? 'check' : '', text: resolvedStatusText });

    const enabledRow = actions_moduleHead({
      id: 'lighting', title: 'Dynamic Lighting', on: available && !!lighting.enabled, disabled: !available, status,
      start: 'Işığı Başlat', stop: 'Işığı Durdur',
      toggle: (next) => { lighting.enabled = available && next; apply(true); },
    });

    const refreshBtn = el('button', {
      class: 'btn ghost small',
      icon: 'refresh', text: 'Aydınlatma Aygıtlarını Tara',
      onclick: async () => {
        lightingInfo = await window.api.scanLighting();
        if (!lightingInfo.devices?.length) lighting.enabled = false;
        push(true);
        render();
      },
    });

    const identityText = lightingIdentity.portable
      ? 'Portable sürüm yalnızca CaYaDev SoundVisualizer odaktayken aydınlatmayı kontrol eder.'
      : lightingIdentity.hasIdentity
        ? 'Arka plan Dynamic Lighting kimliği hazır'
        : lightingIdentity.packaged
          ? 'Arka plan kimliği bulunamadı; ön plan kontrolü kullanılabilir.'
          : 'Geliştirme modunda yalnızca ön plan kontrolü kullanılabilir.';
    const identityStatus = el('div', {
      class: !lightingIdentity.portable && lightingIdentity.hasIdentity ? 'lighting-status ok' : 'lighting-status',
      icon: !lightingIdentity.portable && lightingIdentity.hasIdentity ? 'check' : '',
      text: identityText,
    });

    const controlTotal = Number(lightingAvailability.totalCount) || devices.length;
    const controlAvailable = Number(lightingAvailability.availableCount) || 0;
    const controlGranted = controlTotal > 0 && controlAvailable === controlTotal;
    const controlText = !lighting.enabled
      ? (lightingIdentity.portable
        ? 'Ön plan kontrol durumu, Dynamic Lighting etkinleştirildiğinde izlenir.'
        : 'Arka plan kontrol durumu, Dynamic Lighting etkinleştirildiğinde izlenir.')
      : controlGranted
        ? 'Windows ' + controlAvailable + '/' + controlTotal + ' aygıt için kontrol verdi'
        : lightingIdentity.portable
          ? 'Portable sürüm yalnızca uygulama odaktayken kontrol eder (' + controlAvailable + '/' + controlTotal + ').'
          : 'Windows arka plan kontrolünü vermedi (' + controlAvailable + '/' + controlTotal + '). Dynamic Lighting ayarlarında CaYaDev SoundVisualizer uygulamasını listenin en üstüne taşıyın.';
    const controlStatus = el('div', {
      class: lighting.enabled && controlGranted ? 'lighting-status ok' : 'lighting-status',
      icon: !lighting.enabled ? '' : (controlGranted ? 'check' : 'warning'),
      text: controlText,
    });

    const settingsBtn = el('button', {
      class: 'btn ghost small',
      icon: 'gear', text: 'Windows Dynamic Lighting Ayarları',
      onclick: () => window.api.openDynamicLightingSettings(),
    });
    const priorityNote = el('div', {
      class: 'lighting-priority-note',
      text: lightingIdentity.portable
        ? 'Not: Portable sürüm yalnızca uygulama odaktayken aydınlatmayı kontrol eder. Başka uygulamalara geçtiğinizde de kontrolün sürmesi gerekiyorsa installer sürümünü kullanın.'
        : 'Not: Arka planda kontrolün sürmesi için Windows Dynamic Lighting > Arka plan ışık denetimi bölümünde CaYaDev SoundVisualizer uygulamasını listenin en üstüne taşıyın. Başka bir uygulama yine kontrolü alıyorsa “Ön plandaki uyumlu uygulamalar her zaman aydınlatmayı denetler” seçeneğini kapatın.',
    });

    const children = [
      enabledRow,
      status,
      identityStatus,
      controlStatus,
      priorityNote,
      el('div', { class: 'ctrl lighting-actions' }, [refreshBtn, settingsBtn]),
    ];
    if (!available || !lighting.enabled) return el('div', { class: 'lighting-panel' }, children);

    /* Görünüm ayarları (mod, renk, tepki…) her zaman erişilebilir Genel Işık
       Ayarları kartında. Burada yalnız Windows Dynamic Lighting'e özgü
       aygıt/LED boyama kalır — OpenRGB bunları süremez. */
    children.push(el('div', {
      class: 'lighting-mode-help',
      text: 'Ortak görünüm ayarları (mod, parlaklık, ses tepkisi, renkler) aşağıda Genel Işık Ayarları kartındadır. Bu kartta yalnız Windows aygıtlarına özel renk boyama vardır.',
    }));

    const staticMode = ['single-color', 'per-device', 'per-led'].includes(lighting.mode);
    if (lighting.mode === 'single-color') {
      const input = el('input', {
        type: 'color', value: lighting.color,
        oninput: (e) => { lighting.color = e.target.value; apply(false); },
      });
      children.push(el('div', { class: 'ctrl' }, [
        el('div', { class: 'row' }, [
          el('label', { class: 'lbl', text: 'Tek Renk' }),
          input,
        ]),
        el('div', { class: 'lighting-backends' }, [
          el('span', { class: 'lighting-backend-tag', text: 'Windows Dynamic Lighting' }),
        ]),
      ]));
    }

    if (lighting.mode === 'per-device') {
      devices.forEach((device) => {
        const input = el('input', {
          type: 'color',
          value: lighting.deviceColors?.[device.id] || lighting.color,
          oninput: (e) => {
            lighting.deviceColors = lighting.deviceColors || {};
            lighting.deviceColors[device.id] = e.target.value;
            apply(false);
          },
        });
        children.push(el('div', { class: 'ctrl lighting-device' }, [
          el('div', { class: 'row' }, [
            el('label', { class: 'lbl', text: device.name + ' — ' + device.lampCount + ' LED' }), input,
          ]),
          el('div', { class: 'lighting-backends' }, [
            el('span', { class: 'lighting-backend-tag', text: 'Windows Dynamic Lighting' }),
          ]),
        ]));
      });
    } else if (lighting.mode === 'per-led') {
      lighting.deviceLedColors = lighting.deviceLedColors || {};
      devices.forEach((device) => {
        const stored = lighting.deviceLedColors[device.id] || [];
        const grid = el('div', { class: 'lighting-led-grid' });
        for (let index = 0; index < device.lampCount; index++) {
          const input = el('input', {
            type: 'color',
            title: device.name + ' — LED ' + (index + 1),
            value: stored[index] || lighting.deviceColors?.[device.id] || lighting.color,
            oninput: (e) => {
              const colors = lighting.deviceLedColors[device.id] || [];
              colors[index] = e.target.value;
              lighting.deviceLedColors[device.id] = colors;
              apply(false);
            },
          });
          grid.appendChild(el('label', { class: 'lighting-led', title: 'LED ' + (index + 1) }, [
            el('span', { text: String(index + 1) }), input,
          ]));
        }
        children.push(el('div', { class: 'ctrl lighting-device' }, [
          el('label', { class: 'lbl', text: device.name + ' — ' + device.lampCount + ' LED / bölge' }),
          grid,
          el('div', { class: 'lighting-backends' }, [
            el('span', { class: 'lighting-backend-tag', text: 'Windows Dynamic Lighting' }),
          ]),
        ]));
      });
    } else if (!staticMode) {
      children.push(el('div', {
        class: 'lighting-devices',
        text: devices.map((device) => device.name + ' (' + device.lampCount + ' LED)').join(' · '),
      }));
    }

    return el('div', { class: 'lighting-panel' }, children);
  }


  // --- Dinamik / Olay Temelli Renk Teması Kontrolü (Windows SMTC) ---
  let lastDynamicTrackKey = '';
  let lastDynamicArtwork = '';
  let dynamicArtworkWaitTimer = null;
  let pendingDynamicTrackState = null;

  function clearDynamicArtworkTimer() {
    if (dynamicArtworkWaitTimer) {
      clearTimeout(dynamicArtworkWaitTimer);
      dynamicArtworkWaitTimer = null;
    }
    pendingDynamicTrackState = null;
  }

  function syncDynamicThemePreview(st) {
    if (typeof document === 'undefined') return;
    const live = (st && st.has) ? st : ((window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has) ? window.SVNowLive.state : null);
    const panel = document.querySelector('.dynamic-theme-panel');
    if (!panel) return;
    const statusRow = panel.querySelector('.dynamic-theme-status-row');
    if (!statusRow) return;
    const statusInfo = panel.querySelector('.dynamic-theme-status-info');
    if (statusInfo) {
      statusInfo.innerHTML = '';
      if (live && live.title) {
        statusInfo.appendChild(el('div', { class: 'np-live', style: 'font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;', icon: 'music', text: `${live.title} — ${live.artist || ''}` }));
        statusInfo.appendChild(el('div', { class: 'dim-hint', style: 'margin-top: 2px;', icon: live.artwork ? 'image' : 'info', text: live.artwork ? tr('Albüm kapağı algılandı') : tr('Albüm kapağı yok (parça bilgisi mevcut)') }));
      } else {
        statusInfo.appendChild(el('div', { style: 'font-weight: 600;', icon: 'music', text: tr('Windows Medya Oturumu Hazır') }));
        statusInfo.appendChild(el('div', { class: 'dim-hint', style: 'margin-top: 2px;', text: tr('Müzik çaldığında (Spotify, Apple Music, YouTube vb.) renkler otomatik güncellenir.') }));
      }
    }
    let artThumb = statusRow.querySelector('.dynamic-theme-art-thumb');
    if (live && live.artwork) {
      if (!artThumb) {
        artThumb = el('img', {
          class: 'dynamic-theme-art-thumb',
          src: live.artwork,
          style: 'width: 42px; height: 42px; border-radius: 7px; object-fit: cover; border: 1px solid var(--line); flex-shrink: 0;',
          title: tr('Çalan Parça Kapağı'),
        });
        statusRow.appendChild(artThumb);
      } else {
        artThumb.src = live.artwork;
      }
    } else if (artThumb) {
      artThumb.remove();
    }
  }

  function applyResolvedTheme(res, isManual) {
    if (!res || !res.colors || !res.colors.length) return;
    const dt = cfg.dynamicTheme || {};

    if (dt.applyToBackground !== false && cfg.background && cfg.background.gradient) {
      cfg.background.gradient.colors = res.colors.slice(0, 5);
      /* sync live theme into background layers */
      if (cfg.layerStack && cfg.layerStack.enabled && Array.isArray(cfg.layers)) {
        cfg.layers.forEach((ly) => {
          if (!ly || ly.kind !== 'background') return;
          const bg = (ly.settings = ly.settings || {}).background = (ly.settings.background || {});
          const mode = bg.colorMode || cfg.background.colorMode || 'theme';
          if (mode !== 'theme') return;
          bg.colorMode = 'theme';
          bg.gradient = bg.gradient || {};
          bg.gradient.colors = res.colors.slice(0, 5);
        });
      }
    }
    if (dt.applyToVisualizer !== false && cfg.visualizer) {
      const visMode = cfg.visualizer.colorMode || (cfg.visualizer.rainbow ? 'rainbow' : 'custom');
      /* Sabit renk (custom) ya da gökkuşağı seçiliyken şarkı kapağı/dinamik tema
         görselleştirici rengini ezmemeli; yalnız renk teması (theme) modundaysa güncellenir. */
      if (visMode === 'theme') {
        cfg.visualizer.color = res.color || res.colors[2] || '#3aa6ff';
        cfg.visualizer.color2 = res.color2 || res.colors[4] || '#d24bff';
      }
      /* sync live theme into visualizer layers */
      if (cfg.layerStack && cfg.layerStack.enabled && Array.isArray(cfg.layers)) {
        cfg.layers.forEach((ly) => {
          if (!ly || ly.kind !== 'visualizer') return;
          const vs = (ly.settings = ly.settings || {}).visualizer = (ly.settings.visualizer || {});
          const mode = vs.colorMode || (vs.rainbow !== undefined ? (vs.rainbow ? 'rainbow' : 'custom') : (cfg.visualizer.colorMode || 'theme'));
          if (mode !== 'theme') return;
          vs.color = res.color || res.colors[2] || '#3aa6ff';
          vs.color2 = res.color2 || res.colors[4] || '#d24bff';
        });
        /* Yığında ilk görselleştirici katmanının kipi 'theme' ise setEffective ile de senkronize tut */
        if (window.SVLayers && window.SVLayers.setEffective) {
          const firstIdx = window.SVLayers.firstLayerIndex ? window.SVLayers.firstLayerIndex(cfg, 'visualizer') : -1;
          const firstLy = firstIdx >= 0 ? cfg.layers[firstIdx] : null;
          const firstVs = firstLy && firstLy.settings && firstLy.settings.visualizer;
          const firstMode = (firstVs && (firstVs.colorMode || (firstVs.rainbow !== undefined ? (firstVs.rainbow ? 'rainbow' : 'custom') : null))) || cfg.visualizer.colorMode || 'theme';
          if (firstMode === 'theme') {
            window.SVLayers.setEffective(cfg, 'visualizer.color', cfg.visualizer.color);
            window.SVLayers.setEffective(cfg, 'visualizer.color2', cfg.visualizer.color2);
          }
        }
      }
    }
    if (res.nextCycleIdx !== undefined) {
      dt._cycleIdx = res.nextCycleIdx;
    }
    push(true);

    if (isManual) {
      render();
    } else {
      const bar = document.querySelector('.dynamic-theme-swatch');
      if (bar) {
        bar.style.background = `linear-gradient(90deg, ${res.colors.slice(0, 5).join(',')})`;
      }
      if (typeof syncDynamicThemePreview === 'function') {
        syncDynamicThemePreview(window.SVNowLive && window.SVNowLive.state);
      }
    }
  }

  function resolveAndApplyDynamicTheme(st, expectedTrackKey) {
    if (!window.SV || !window.SV.AdaptiveTheme) return;
    const presets = (window.SV.GRADIENT_PRESETS || []).concat(cfg.userPresets || []);

    window.SV.AdaptiveTheme.resolveDynamicTheme(st, cfg.dynamicTheme, presets, (res) => {
      // Asenkron görsel çözümlemesi sırasında başka şarkıya geçildiyse eski şarkının renklerini uygulama
      if (expectedTrackKey && expectedTrackKey !== lastDynamicTrackKey) return;
      if (res && res.colors) {
        applyResolvedTheme(res, false);
      }
    });
  }

  function applyDynamicThemeNow() {
    clearDynamicArtworkTimer();
    if (!window.SV_PLATFORM || !window.SV_PLATFORM.isWindows) {
      svToast(tr('Dinamik renk teması yalnızca Windows’ta kullanılabilir.'), 'warn');
      return;
    }
    if (!window.SV || !window.SV.AdaptiveTheme) return;
    const dt = cfg.dynamicTheme;
    if (!dt) return;
    const live = (window.SVNowLive && window.SVNowLive.state) ? window.SVNowLive.state : null;
    const presets = (window.SV.GRADIENT_PRESETS || []).concat(cfg.userPresets || []);

    window.SV.AdaptiveTheme.resolveDynamicTheme(live, dt, presets, (res) => {
      if (!res || !res.colors) {
        svToast(tr('Uygulanacak renk teması bulunamadı.'), 'warn');
        return;
      }
      applyResolvedTheme(res, true);
      const modeLabel = res.modeUsed === 'artwork' ? tr('Albüm Kapağı') : (res.style || res.track || tr('Başarılı'));
      svToast(tr('Dinamik renk teması uygulandı: ') + modeLabel, 'ok');
    });
  }

  function handleDynamicThemeTrackUpdate(st) {
    if (st && st.has && typeof syncDynamicThemePreview === 'function') {
      syncDynamicThemePreview(st);
    }
    if (!cfg.dynamicTheme || !cfg.dynamicTheme.enabled) return;
    if (!window.SV_PLATFORM || !window.SV_PLATFORM.isWindows) return;
    if (!st || !st.has) return;

    const title = (st.title || '').trim();
    // Şarkı geçiş aralığında başlık boş/geçici gelebilir; önceki renkleri aynen koru
    if (!title) return;

    const trackKey = `${title}|${(st.artist || '').trim()}|${(st.album || '').trim()}`;
    const hasArtwork = !!(st.artwork && typeof st.artwork === 'string' && st.artwork.length > 20);
    const artworkKey = hasArtwork
      ? (st.artwork.length > 256 ? `${st.artwork.length}:${st.artwork.slice(0, 40)}:${st.artwork.slice(-120)}` : st.artwork)
      : '';

    const mode = (cfg.dynamicTheme && cfg.dynamicTheme.mode) || 'artworkOrRandom';
    const usesArtwork = (mode === 'artwork' || mode === 'artworkOrRandom');

    const isTrackChange = (trackKey !== lastDynamicTrackKey && trackKey !== '||');
    const isNewArtwork = hasArtwork && (artworkKey !== lastDynamicArtwork);

    if (!isTrackChange && !isNewArtwork) return;

    if (isTrackChange) {
      lastDynamicTrackKey = trackKey;
      lastDynamicArtwork = ''; // Yeni parça için kapak anahtarını sıfırla, kapak geldiğinde hemen tanınsın
      clearDynamicArtworkTimer();

      if (usesArtwork) {
        if (hasArtwork) {
          lastDynamicArtwork = artworkKey;
          resolveAndApplyDynamicTheme(st, trackKey);
        } else {
          // Şarkı geçiş aralığı: Kapak henüz SMTC'den yüklenmemiş.
          // Bu bekleme süresince önceki şarkının renkleri AYNEN KORUNUR (farklı/rastgele renkler araya girmez).
          pendingDynamicTrackState = st;
          dynamicArtworkWaitTimer = setTimeout(() => {
            dynamicArtworkWaitTimer = null;
            // Bekleme süresi dolduğunda hâlâ kapak gelmemişse (kapağı olmayan parça) fallback devreye girer
            if (pendingDynamicTrackState && pendingDynamicTrackState === st) {
              if (mode === 'artworkOrRandom') {
                resolveAndApplyDynamicTheme(pendingDynamicTrackState, trackKey);
              }
              pendingDynamicTrackState = null;
            }
          }, 2500);
        }
        return;
      }

      // Kapağa dayanmayan modlar (random, energyMood, presetRandom, presetCycle):
      // Şarkı değiştiğinde yalnızca bir kez çözülür
      resolveAndApplyDynamicTheme(st, trackKey);
      return;
    }

    if (isNewArtwork) {
      if (!usesArtwork) return;
      lastDynamicArtwork = artworkKey;
      clearDynamicArtworkTimer();
      resolveAndApplyDynamicTheme(st, trackKey);
      return;
    }
  }

  function dynamicThemeCtrl() {
    if (!cfg.dynamicTheme) {
      cfg.dynamicTheme = {
        enabled: false,
        mode: 'artworkOrRandom',
        applyToBackground: true,
        applyToVisualizer: true,
      };
    }
    const dt = cfg.dynamicTheme;
    const isWindows = !!(window.SV_PLATFORM && window.SV_PLATFORM.isWindows);

    const wrap = el('div', { class: 'dynamic-theme-panel' });

    if (!isWindows) {
      const banner = el('div', { class: 'studio-note' }, [
        el('div', { style: 'font-weight: 600; color: var(--accent);', text: tr('Yalnızca Windows Desteklenir') }),
        el('div', { class: 'dim-hint', style: 'margin-top: 4px;', text: tr('Dinamik renk teması modu, Windows Medya Taşıma Denetimleri (SMTC) oturumundan gelen çalan parça ve albüm kapağı verileriyle çalışır. Bu platformda kullanılamaz.') }),
      ]);
      wrap.appendChild(banner);
      return el('div', { class: 'ctrl' }, [wrap]);
    }

    // 1. Canlı Şarkı Durum Başlığı
    const live = (window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has) ? window.SVNowLive.state : null;
    const statusRow = el('div', { class: 'studio-note dynamic-theme-status-row', style: 'display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px;' });
    const statusInfo = el('div', { class: 'dynamic-theme-status-info', style: 'flex: 1; min-width: 0;' });
    if (live && live.title) {
      /* `np-live`: içerik ÇALAN PARÇANIN adı, yani çeviri yüzeyi değil.
         Sınıf olmadan i18n taraması bunu "çevrilmemiş Türkçe" sayıyor ve
         Türkçe bir şarkı çalarken sürüm kapısı düşüyordu — kapının sonucu
         o an ne dinlendiğine bağlı olamaz. */
      statusInfo.appendChild(el('div', { class: 'np-live', style: 'font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;', icon: 'music', text: `${live.title} — ${live.artist || ''}` }));
      statusInfo.appendChild(el('div', { class: 'dim-hint', style: 'margin-top: 2px;', icon: live.artwork ? 'image' : 'info', text: live.artwork ? tr('Albüm kapağı algılandı') : tr('Albüm kapağı yok (parça bilgisi mevcut)') }));
    } else {
      statusInfo.appendChild(el('div', { style: 'font-weight: 600;', icon: 'music', text: tr('Windows Medya Oturumu Hazır') }));
      statusInfo.appendChild(el('div', { class: 'dim-hint', style: 'margin-top: 2px;', text: tr('Müzik çaldığında (Spotify, Apple Music, YouTube vb.) renkler otomatik güncellenir.') }));
    }
    statusRow.appendChild(statusInfo);

    if (live && live.artwork) {
      const artThumb = el('img', {
        class: 'dynamic-theme-art-thumb',
        src: live.artwork,
        style: 'width: 42px; height: 42px; border-radius: 7px; object-fit: cover; border: 1px solid var(--line); flex-shrink: 0;',
        title: tr('Çalan Parça Kapağı'),
      });
      statusRow.appendChild(artThumb);
    }
    // 2. Ana Etkinleştirme Switch'i (Uygulamanın standart switch bileşeni)
    const mainSwitchInput = el('input', {
      type: 'checkbox',
      checked: !!dt.enabled,
      onchange: (e) => {
        dt.enabled = e.target.checked;
        if (!dt.enabled) clearDynamicArtworkTimer();
        push(true);
        render();
      },
    });
    const mainSwitch = el('label', { class: 'switch' }, [mainSwitchInput, el('span', { class: 'track' })]);
    const mainRow = el('div', { class: 'row' }, [
      el('label', { class: 'lbl', text: tr('Dinamik Renk Temasını Etkinleştir') }),
      mainSwitch,
    ]);
    const mainLabel = mainRow.querySelector('label.lbl');
    if (mainLabel) mainLabel.appendChild(el('button', { class: 'sv-info', type: 'button', icon: 'info', 'aria-label': tr('Şarkı değiştiğinde veya yeni kapak geldiğinde renkleri otomatik uyarla.') }));
    wrap.appendChild(el('div', { class: 'ctrl' }, [mainRow]));
    if (dt.enabled) wrap.appendChild(statusRow);

    if (dt.enabled) {
      const sub = el('div', { class: 'subctrls' });

      // 3. Çalışma Modu Seçimi
      const MODES = [
        ['artworkOrRandom', tr('Albüm Kapağı (Yoksa Rastgele)')],
        ['artwork', tr('Yalnızca Albüm Kapağı')],
        ['random', tr('Rastgele Renk Teması (Stüdyo Üreticisi)')],
        ['energyMood', tr('Parça Adı & Ruh Hali Analizi')],
        ['presetCycle', tr('Hazır Şablon Döngüsü')],
        ['presetRandom', tr('Hazır Şablon Rastgele')],
      ];

      const sel = el('select', {
        onchange: (e) => {
          dt.mode = e.target.value;
          push(true);
          render();
        },
      });
      MODES.forEach(([val, lbl]) => {
        const opt = el('option', { value: val, text: lbl });
        if (dt.mode === val) opt.selected = true;
        sel.appendChild(opt);
      });

      const MODE_DESCS = {
        artworkOrRandom: tr('Çalan şarkının albüm kapağı varsa renklerini çıkarıp miksler; kapak yoksa stüdyo armonisiyle rastgele bir renk teması üretir.'),
        artwork: tr('Yalnızca çalan şarkının albüm kapağındaki renkleri çıkarır ve miksler. Kapak yoksa mevcut renkleri korur.'),
        random: tr('Her şarkı değişiminde stüdyo renk teorisi ve armonik yayılımla (analogous, cyberpunk, sunset vb.) sıfırdan yepyeni 5 renkli bir palet üretir.'),
        energyMood: tr('Şarkı ve sanatçı adındaki anahtar kelimeleri ve duyguyu analiz ederek parçanın hissine özel renk paleti kurar.'),
        presetCycle: tr('Her yeni şarkıda uygulamadaki yerleşik hazır renk şablonlarını sırayla uygular.'),
        presetRandom: tr('Her yeni şarkıda yerleşik hazır renk şablonlarından rastgele birini seçip uygular.'),
      };

      const modeCtrl = el('div', { class: 'ctrl' }, [
        el('label', { class: 'lbl', text: tr('Çalışma Modu') }),
        sel,
        el('div', { class: 'dim-hint', style: 'margin-top: 5px;', text: MODE_DESCS[dt.mode] || '' }),
      ]);
      sub.appendChild(modeCtrl);

      // 4. Uygulama Hedefleri Switch'leri (Check-box yerine tam uyumlu switch)
      const makeSwitchControl = (label, isChecked, onToggle) => {
        const input = el('input', {
          type: 'checkbox',
          checked: !!isChecked,
          onchange: (e) => onToggle(e.target.checked),
        });
        const sw = el('label', { class: 'switch' }, [input, el('span', { class: 'track' })]);
        const row = el('div', { class: 'row' }, [
          el('label', { class: 'lbl', text: label }),
          sw,
        ]);
        return el('div', { class: 'ctrl' }, [row]);
      };

      sub.appendChild(makeSwitchControl(
        tr('Arkaplan 5 Noktalı Gradyan Paletine Uygula'),
        dt.applyToBackground !== false,
        (val) => { dt.applyToBackground = val; push(true); }
      ));

      sub.appendChild(makeSwitchControl(
        tr('Görselleştirici Ana ve İkincil Renklerine Uygula'),
        dt.applyToVisualizer !== false,
        (val) => { dt.applyToVisualizer = val; push(true); }
      ));

      // 5. Canlı Renk Paleti ve Test Butonu
      const currentColors = cfg.background && cfg.background.gradient && cfg.background.gradient.colors
        ? cfg.background.gradient.colors
        : ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'];

      const swatchBar = el('div', {
        class: 'swatch dynamic-theme-swatch',
        style: `height: 28px; border-radius: 8px; background: linear-gradient(90deg, ${currentColors.join(',')}); border: 1px solid var(--line); margin-top: 6px;`,
        title: tr('Mevcut Aktif Renk Paleti'),
      });

      const testBtn = el('button', {
        class: 'btn',
        type: 'button',
        style: 'width: 100%; justify-content: center; margin-top: 8px;',
        icon: 'bolt', text: tr('Şimdi Test Et / Renkleri Uygula'),
        onclick: () => {
          applyDynamicThemeNow();
        },
      });

      const swatchCtrl = el('div', { class: 'ctrl' }, [
        el('label', { class: 'lbl', text: tr('Aktif Renk Paleti') }),
        swatchBar,
        testBtn,
      ]);
      sub.appendChild(swatchCtrl);

      wrap.appendChild(sub);
    }

    return wrap;
  }

  // Kategoriler — sol raydaki üst düzey gruplar
  // --------------------------------------------------------------------------
  const CATEGORIES = [
    {
      id: 'scene', icon: 'layers', title: 'Sahne',
      desc: 'Ekranda görünen her şey: arkaplan, görselleştirici, logo ve görsel nesneler.',
    },
    {
      id: 'live', icon: 'broadcast', title: 'Canlı',
      desc: 'Gösteriyi sürün: klip destesi, tempo ve Otomatik VJ.',
    },
    {
      id: 'time', icon: 'timeline', title: 'Zaman', adv: true,
      desc: 'Parçaya bağlı zaman çizelgesi: sahneler, otomasyon ve işaretler.',
    },
    {
      id: 'studio', icon: 'code', title: 'Stüdyo', adv: true,
      desc: 'Kendi görselleştiricini ve arkaplanını yap; içe/dışa aktar.',
    },
    {
      id: 'output', icon: 'upload', title: 'Çıktı',
      desc: 'Görüntünün nereye ve nasıl gideceği: ekran, yayın, performans ve video dosyası.',
    },
    {
      id: 'audio', setup: true, icon: 'speaker', title: 'Ses',
      desc: 'Hangi sesin yakalanacağı ve görüntüye nasıl çevrileceği.',
    },
    {
      id: 'lighting', setup: true, icon: 'bulb', title: 'Işık',
      desc: 'RGB aygıtlarını ve ışıkları müzikle sürün: OpenRGB, Art-Net / DMX ve Windows\'ta Dynamic Lighting.',
    },
    {
      id: 'show', setup: true, icon: 'check-circle', title: 'Gösteri',
      desc: 'Gösterinin aksamadan sürmesi için: başlamadan önce denetim ve ikinci makineyle sıcak yedek.',
    },
    {
      id: 'control', setup: true, icon: 'sliders', title: 'Kontrol',
      desc: 'MIDI denetleyicileri ve OSC ile ayarları canlı sürün.',
    },
    {
      id: 'library', setup: true, icon: 'library', title: 'Kitaplık',
      desc: 'Kayıtlı sahneler, renk şablonları ve ayar yedekleri.',
    },
    {
      id: 'settings', setup: true, icon: 'gear', title: 'Ayarlar',
      desc: 'Dil, arayüz teması, pencere koruması, genişletilmiş aralıklar ve güncellemeler.',
    },
  ];

  /* Arkaplan modlarına özel ayarlar: katalogdaki `settings` listesi (#638).
     Her mod kendi ayar bloğunu (background.<mod>) taşır; yalnızca o mod
     seçiliyken görünür. Eskiden liste burada elle tutuluyordu ve otuz
     arkaplanın yirmi ikisinin ayarı motorda olduğu hâlde panelde yoktu. */
  function bgModeControls() {
    const out = [];
    MC().BACKGROUNDS.forEach(({ id: mode }) => {
      MC().settingsOf('background', mode).forEach(([key, label, min, max, step, percent]) => {
        out.push({
          type: 'slider',
          path: 'background.' + mode + '.' + key,
          label,
          min, max, step,
          percent: !!percent,
          show: () => cfg.background.type === mode,
          group: 'Mod Ayarları',
        });
      });
    });
    return out;
  }

  // Bölüm şeması
  // Her kontrol isteğe bağlı olarak şunları taşır:
  //   group    — kart içindeki alt başlık
  //   advanced — "Gelişmiş" kapalıyken gizlenir (yeni ayarların varsayılanı)
  // --------------------------------------------------------------------------
  /* Yetenek kuralı (shared/capabilities.js): ev sahibinin desteklemediği
     kartlar şemadan tamamen çıkar — gezinme, arama ve sıfırlama onları görmez.
     SV_CAPS yoksa (masaüstü) liste aynen döner. */
  function sectionSchema() {
    const all = sectionSchemaAll();
    const C = window.SVCaps;
    return C && C.active() ? all.filter((s) => C.sectionAllowed(s.id)) : all;
  }
  /* Bütün kartları yetenek yüzünden gizlenen sekme kategorisi de gizlenir.
     Hiç şema kartı olmayan kategoriler (kendi sayfası olanlar) etkilenmez. */
  function categoryCapHidden(catId) {
    const C = window.SVCaps;
    if (!C || !C.active()) return false;
    const own = sectionSchemaAll().filter((s) => s.category === catId);
    return own.length > 0 && own.every((s) => !C.sectionAllowed(s.id));
  }

  function sectionSchemaAll() {
    const v = cfg.visualizer;
    /* Kendi ayar kartı olan motor (MilkDrop, 3B geometri, geri besleme)
       kullanımdayken kartı görünür. Motorlar ayarlarını sahneden okuyor
       (cfg.milkdrop / cfg.geometry / cfg.feedback), katmandan değil; yığın
       açıkken kart gizlenince katmandaki geometrinin ailesi ve formülü
       hiçbir yerden seçilemiyordu.
         bu türde en az bir görselleştirici katmanı. */
    const engineInUse = (type) => (cfg.layers || []).some((l) => l && l.kind === 'visualizer' && l.type === type);
    const isGradient = () => cfg.background.type === 'gradient';
    // Renk paleti gradyan dışındaki 2D arkaplan modlarında da kullanılır
    const usesPalette = () => cfg.background.type !== 'solid';
    /* K1: WebGL gradient ctor failed → silent 2D solid. Informational only. */
    const isGradientWebGLFallback = () => !!(
      window.SVLayers
      && typeof window.SVLayers.isGradientWebGLFallback === 'function'
      && window.SVLayers.isGradientWebGLFallback()
    );
    // Frekans bandı okuyan ön modlar (bar sayısı / frekans aralığı anlamlı)
    const isBandMode = () => MC().is('visualizer', v.type, 'bands');
    // Bar benzeri geometriye sahip modlar (aralarındaki boşluk anlamlı)
    const hasGap = () => MC().is('visualizer', v.type, 'gap');
    // Dalga formu çizen modlar (çizgi kalınlığı / genlik anlamlı)
    const isWaveMode = () => MC().is('visualizer', v.type, 'wave');
    return [
      {
        id: 'sources',
        category: 'audio',
        icon: 'mic',
        title: 'Ses Kaynakları',
        desc: 'Birden fazla kaynak seçilip karıştırılabilir: sistem sesi, mikrofon ve tek tek uygulamalar.',
        controls: [
          {
            /* Telefonun sesi giriş olarak açıkken (PC bağlantısı B4) bu kaynaklar ya yedek ya da
               hiç kullanılmıyor; kullanıcı burada seçtiğinin neden duyulmadığını görsün. */
            type: 'note', warn: true,
            text: () => (phoneAudioIn().fallback !== false
              ? 'Ses girişi telefonda: buradaki kaynaklar yalnız telefon susunca kullanılır. Kapatmak için Ayarlar → Telefon Bağlantısı ya da telefonda Ses → PC\'ye gönder.'
              : 'Ses girişi telefonda: buradaki kaynaklar kullanılmıyor. Kapatmak için Ayarlar → Telefon Bağlantısı ya da telefonda Ses → PC\'ye gönder.'),
            show: () => phoneAudioIn().enabled === true,
          },
          audioSourcesDef(),
          AUDIO_REFRESH_DEF,
          AUDIO_REPAIR_DEF,
          {
            /* Kendi sesi (#1213): zaman çizelgesi sesi her zaman grafikten
               çözümlenir; bu anahtar yalnız sistem sesinin kendi sürecimiz
               hariç yakalanmasını açar/kapatır (Windows). */
            type: 'toggle',
            path: 'audio.excludeSelf',
            label: 'Kendi Sesini Sistem Sesinden Hariç Tut',
            hint: 'Zaman çizelgesi sesi görselleştiriciye doğrudan uygulamanın içinden gider ve seçili kaynakla karışır. Açıkken Windows\'ta sistem sesi bu uygulama hariç yakalanır, böylece aynı ses iki kez sayılmaz. Diğer platformlarda sistem sesi zaten bu sesi taşıyorsa ikinci kez eklenmez. Yayın ve kayıt yazılımları uygulamanın sesini her durumda duyar.',
          },
          {
            /* Canlı girişi kısma (#1175): çizelge, video klibi ya da video katmanı
               sesi çalarken görselleştiricinin duyduğu dış kaynak kısılır. */
            type: 'toggle',
            path: 'audio.duckInput.enabled',
            label: 'Video ya da Çizelge Çalarken Canlı Girişi Kıs',
            rebuild: true,
            hint: 'Zaman çizelgesi, video klibi ya da sesi açık video katmanı çalarken mikrofon, sistem sesi ya da köprü gibi seçili kaynak görselleştiriciye kısılarak gider; görsel videonun sesine tepki verir. Yalnız çözümlemeyi etkiler, duyulan sese dokunmaz. Sistem sesi bu uygulamanın sesini zaten taşıyorsa kısma uygulanmaz.',
          },
          {
            type: 'slider', path: 'audio.duckInput.amount', label: 'Kısma Miktarı', min: -40, max: 0, step: 1,
            fmt: (v) => Math.round(v) + ' dB',
            show: () => !!(cfg.audio && cfg.audio.duckInput && cfg.audio.duckInput.enabled),
          },
          {
            type: 'slider', path: 'audio.duckInput.release', label: 'Geri Dönüş Süresi', min: 0.05, max: 3, step: 0.05,
            fmt: (v) => (+v).toFixed(2) + ' sn',
            show: () => !!(cfg.audio && cfg.audio.duckInput && cfg.audio.duckInput.enabled),
          },
        ],
      },
      {
        id: 'analysis',
        category: 'audio',
        icon: 'chart-line',
        title: 'Ses Analizi',
        desc: 'Yakalanan sesin görsele ne kadar sert veya yumuşak yansıyacağı.',
        controls: [
          { type: 'slider', path: 'audio.sensitivity', label: 'Hassasiyet', step: 0.05 },
          { type: 'slider', path: 'audio.smoothing', label: 'Yumuşatma', step: 0.01, percent: true },
          { type: 'slider', path: 'audio.bassBoost', label: 'Bas Vurgusu', step: 0.05 },
          {
            type: 'toggle',
            path: 'audio.humGuard',
            label: 'Akıllı Sessizlik Filtresi',
            hint: 'Açıkken 50/60 Hz donanım uğultusu ve boşta dip gürültüsü sessizlik sayılır. Temiz stüdyo donanımında ham analiz için kapatılabilir (müzikte kayıp olmaz; yalnızca çok kısık saf test sinyallerinde etkilidir).',
          },
        ],
      },
      {
        /* Gecikme testi: yakalama, çözümleme ve çizim gecikmesinin dökümü ve
           uçtan uca tık testi (src/admin/latency-panel.js). Kart yalnız bir
           düğme taşır; basılana kadar hiçbir şey çalışmaz. */
        id: 'latency',
        category: 'audio',
        icon: 'metronome',
        wide: true,
        title: 'Gecikme Testi',
        desc: 'Sesin görüntüye kaç milisaniyede yansıdığını ölçer: aygıt tamponu, çözümleme, çizim ve uçtan uca tık testi.',
        keywords: ['gecikme', 'latency', 'tık testi', 'click test', 'wasapi', 'mikrofon gecikmesi', 'senkron', 'sync', 'ms'],
        controls: [{ type: 'latencypanel' }],
      },
      {
        /* MilkDrop Ses Girişi (#957): Ses Analizi'nin hemen altında ayrı kart.
           MilkDrop kendi ham ses yolunu kullanır, genel analiz ayarlarından
           etkilenmez; kapı, kazanç ve yumuşatma burada. Varsayılanlar nötr. */
        id: 'mdaudio',
        category: 'audio',
        icon: 'wave',
        title: 'MilkDrop Ses Girişi',
        desc: 'Yalnızca MilkDrop presetlerini etkiler.',
        controls: [
          {
            type: 'toggle', path: 'audio.milkdrop.gate', label: 'Sessizlik Filtresi',
            hint: 'MilkDrop, Ses Analizi kartındaki genel ayarları (Hassasiyet, Yumuşatma, Bas Vurgusu, Akıllı Sessizlik Filtresi) kullanmaz. Bu filtre açıkken ses eşiğin altında bekleme süresi kadar kalırsa MilkDrop tam sessizlik görür.',
          },
          { type: 'slider', path: 'audio.milkdrop.gateThreshold', label: 'Filtre Eşiği', min: 0, max: 0.2, step: 0.005, hint: 'Bu RMS düzeyinin altındaki ses MilkDrop için dip gürültüsü sayılır.' },
          { type: 'slider', path: 'audio.milkdrop.gateHold', label: 'Bekleme', min: 0, max: 3, step: 0.05, hint: 'Filtrenin kapanmadan önce beklediği süre (saniye). Ses eşiği aşınca hemen açılır.' },
          { type: 'slider', path: 'audio.milkdrop.gain', label: 'Kazanç', min: 0, max: 4, step: 0.05, hint: 'Yalnız MilkDrop\'a giden sesin genliği. 1 = değişmez.' },
          { type: 'slider', path: 'audio.milkdrop.smoothing', label: 'Yumuşatma', min: 0, max: 0.95, step: 0.01, percent: true, hint: 'Yalnız MilkDrop\'a giden sesin kareler arası yumuşatması. 0 = değişmez.' },
        ],
      },
      {
        /* Ses kategorisinde, Ses Kaynakları ve Ses Analizi'nin altında (#813): köprü
           bir ses girişi. Ayarlar'dan bağlantı, aramada 'köprü'/'bridge'. */
        id: 'audiobridge',
        category: 'audio',
        icon: 'wave',
        wide: true,
        title: 'Ses Köprüsü',
        desc: 'Bir makinenin yakaladığı ses ağdaki başka makinelere gider; birincil ve yedek aynı sinyali çözümler.',
        keywords: ['köprü', 'ağ köprüsü', 'ağdan ses', 'alıcı', 'gönderici', 'bridge', 'network bridge', 'receiver', 'sender'],
        controls: [{ type: 'bridgepanel' }],
      },
      {
        /* Yalnız Windows (sanal kamera gibi): başka sistemde ve web'de kart yok. */
        id: 'audioCable',
        category: 'audio',
        icon: 'wave',
        wide: true,
        show: isWindows,
        title: 'Ses Kablosuna Aktar',
        desc: 'Görselleştiricinin kullandığı sesi kurulu bir sanal ses kablosuna verir: Discord, OBS ya da ses yazılımı onu mikrofon gibi dinler.',
        roots: ['audioCable'],
        controls: [{ type: 'cablepanel' }],
      },
      {
        id: 'lighting',
        category: 'lighting',
        icon: 'bulb',
        wide: true,
        /* Yalnız Windows: LampArray bir Windows API'si. Diğer
           platformlarda kart hiç çizilmez — devre dışı bir kart
           göstermek her açılışta gürültü olurdu. */
        show: isWindows,
        title: 'Windows Dynamic Lighting',
        desc: 'Uyumlu RGB aygıtlarını görselleştirici renkleriyle senkronize eder. Varsayılan olarak kapalıdır.',
        roots: [],
        controls: [{ type: 'lightingpanel' }],
      },
      {
        id: 'colorPresets',
        category: 'scene',
        icon: 'palette',
        wide: true,
        title: 'Renk Teması',
        desc: 'Akışkan gradyan ve palet kullanan arkaplanların renk dizisi ve hazır renk temaları.',
        /* Theme/preset strip: always visible (show => true).
           usesPalette helper stays for Background card speed/reactivity
           sliders only; do not gate this strip — other features still
           read the palette when background is solid. */
        show: () => true,
        controls: [
          { type: 'colors', path: 'background.gradient.colors', label: 'Renkler (5 nokta)' },
          { type: 'presets' },
        ],
      },
      {
        id: 'palettes',
        category: 'library',
        icon: 'palette',
        title: 'Renk Şablonlarım',
        desc: 'Beğendiğiniz arkaplan renklerini kaydedin; tek tıkla geri yükleyin.',
        controls: [
          { type: 'userpresets' },
          { type: 'bgio' },
        ],
      },
      {
        id: 'layers',
        /* layers dizisi yaprak kalır: bölüm/kategori sıfırlaması tüm yığını
           fabrika varsayılanına (boş []) döndürür — kullanıcının eklediği
           katmanlar kalkar, sevkiyat varsayılan yığını gelir. layerStack /
           layerGroups / crossfade kategori düzeyi kontrollerdir. Katman
           içi ayarlar genişletilmez (Layers’a özgü). */
        roots: ['layers', 'layerStack', 'layerGroups', 'crossfade'],
        category: 'scene',
        icon: 'layers',
        wide: true,
        title: 'Katmanlar',
        desc: 'Sahneyi üst üste binen katmanlardan kurun: her katmanın kendi kaynağı, karışım modu, saydamlığı, dönüşümü ve sese tepkisi olur.',
        controls: [{ type: 'layerspanel' }],
      },
      {
        id: 'templates',
        /* Badge/reset must cover every SCENE_KEYS field apply() touches.
           Partial roots left modulation/layers/geometry dirty and — with
           layerStack on — syncStackState re-cleared classic visualizer to
           'none' after a partial reset, so the badge bounced back alone. */
        roots: window.SVTemplates ? window.SVTemplates.SCENE_KEYS.slice() : [],
        /* Same preserves as templates.apply / resetScene — user setup, not scene. */
        rootOmit: [
          'background.transparent', 'background.transparentKey', 'background.coverTaskbar',
          'logo.src', 'logo.libraryId', 'logo.kind', 'logo.source', 'logo.enabled',
        ],
        /* Kartın "değiştirildi" rozeti ve sıfırla düğmesi BİLİNÇLİ OLARAK gizli
           (09.10, kullanıcı kararı). Rozetin geri dönme hatası f577c01'de
           düzeldi ve ölçüldü (6 şablon, katman yığını açık/kapalı). Gizli
           kalmasının nedeni anlam: bu sıfırlama "şablonu geri al" değil,
           bütün sahneyi fabrika ayarına döndürüyor. Kullanıcının kendi
           katmanları ve efektleri, hiç şablon uygulanmadan da rozet açtırıyor
           ve sıfırla hepsini siliyor (6 katman → 0). Yerine düşünülen:
           yalnız şablon uygulandıktan sonra görünen "son şablonu geri al". */
        hideCardReset: true,
        category: 'library',
        icon: 'sparkles',
        wide: true,
        title: 'Hazır Şablonlar',
        desc: 'Kullanıma ve türe göre gruplanmış bitmiş sahneler. Tek tıkla uygulanır; ses, ekran, yayın ve aydınlatma ayarlarınıza dokunmaz.',
        controls: [{ type: 'templatepanel' }],
      },
      {
        id: 'record',
        roots: ['recording'],
        category: 'output',
        icon: 'record',
        title: 'Kayıt ve Anlık Görüntü',
        desc: 'Gerçek zamanlı kip: ekranda göründüğü gibi, canlı sesle kaydedin; modülasyon, geçiş ve efektler dahil. Zaman çizelgesini izleyebilir. MP4, WebM, GIF ve PNG.',
        controls: [{ type: 'recordpanel' }],
      },
      {
        /* Haritalamadan ÖNCE geliyor ve sırası kasıtlı: önce panelin piksel
           geometrisi düzeltilir, sonra görüntü yüzeye oturtulur. Ters sırada
           kullanıcı köşeleri basık bir görüntüye göre hizalar ve düzeltmeyi
           sonradan açınca hizalamayı baştan yapması gerekirdi. */
        id: 'aspect',
        roots: ['aspect'],
        category: 'output',
        icon: 'ellipse',
        title: 'Basıklık Düzeltme',
        desc: 'Ekranın bildirdiği çözünürlük fiziksel şekliyle uyuşmuyorsa daireler elips, logo ve yazılar basık çıkar. Tek ayarla arkaplan, görselleştirici, logo ve yazıların hepsi birden düzelir; kırpma ya da siyah bant oluşmaz.',
        controls: [{ type: 'aspectpanel' }],
      },
      {
        id: 'outputLayout',
        roots: ['outputLayout'],
        category: 'output',
        icon: 'grid',
        wide: true,
        title: 'Döndürme ve Video Duvarı',
        desc: 'Dik asılan ekranı döndürün; yan yana panellerde çerçevenin örttüğü kısmı hesaba katıp görüntüyü duvar boyunca kırılmadan yayın.',
        controls: [{ type: 'outputlayoutpanel' }],
      },
      {
        id: 'mapping',
        roots: ['mapping'],
        category: 'output',
        icon: 'warp',
        wide: true,
        title: 'Projeksiyon Haritalama',
        desc: 'Görüntüyü düz olmayan yüzeylere oturtun: köşe düzeltme, bükme ızgarası, kırpma, kenar harmanlama, ekran başına renk düzeltme, maske ve hizalama desenleri.',
        controls: [{ type: 'mappingpanel' }],
      },
      {
        id: 'deepanalysis',
        roots: [],
        category: 'audio',
        icon: 'chart-bar',
        wide: true,
        title: 'Ses Çözümlemesi',
        desc: 'Sinyalden çıkarılan canlı ölçümler: tonalite, akor, perde, gürlük, tını, armonik/vurmalı dengesi ve nota sınıfı dağılımı. Hepsi modülasyon matrisinde kaynak olarak kullanılabilir.',
        controls: [{ type: 'analysispanel' }],
      },
      {
        id: 'dynamicTheme',
        roots: ['dynamicTheme'],
        category: 'scene',
        icon: 'disco',
        wide: true,
        title: 'Albüm Kapağından Renk',
        desc: 'Çalan şarkının albüm kapağına veya şarkı geçişlerine göre renk temasını otomatik değiştirin.',
        show: () => !!(window.SV_PLATFORM && window.SV_PLATFORM.isWindows),
        controls: [{ type: 'dynamictheme' }],
      },
      {
        id: 'milkdrop',
        roots: ['milkdrop'],
        category: 'scene',
        icon: 'drop',
        wide: true,
        title: 'MilkDrop Presetleri',
        desc: 'MilkDrop preset dosyalarını (.milk) yükleyin. Denklem blokları gerçekten çalıştırılır: per_frame ve per_pixel hareketi, warp ağı ve geri besleme.',
        controls: [{ type: 'milkdroppanel' }],
        show: () => engineInUse('milkdrop'),
      },
      {
        id: 'transition',
        roots: ['transition'],
        category: 'scene',
        icon: 'swap',
        title: 'Sahne Geçişi',
        desc: 'Sahne değiştirirken sert kesme yerine geçiş: çapraz geçiş, silme, iris, zum, glitch ve daha fazlası. İstenirse tamamen kapatılabilir.',
        controls: [{ type: 'transitionpanel' }],
      },
      {
        id: 'modulation',
        roots: ['modulation'],
        category: 'scene',
        icon: 'wave',
        wide: true,
        title: 'Modülasyon Matrisi',
        desc: 'Herhangi bir kaynağı (bas, LFO, zarf, makro, rastgele, tempo) herhangi bir sayısal ayara bağlayın. Kaydedilen ayarlar değişmez; modülasyon yalnızca çizim anında uygulanır ve dışa aktarımda da birebir çalışır.',
        controls: [{ type: 'modulationpanel' }],
      },
      {
        id: 'groups',
        roots: ['layerGroups'],
        category: 'scene',
        icon: 'copy',
        title: 'Katman Grupları ve A/B',
        desc: 'Birden çok katmanı tek fader ile yönetin; "A" ve "B" grupları arasında eşit güç eğrisiyle çapraz geçiş yapın.',
        controls: [{ type: 'grouppanel' }],
      },
      {
        id: 'effects',
        roots: ['postfx'],
        category: 'scene',
        icon: 'sparkle',
        wide: true,
        title: 'Efekt Zinciri',
        desc: 'Birleştirilmiş sahneye sırayla uygulanan son-işlem efektleri. Sıra görüntüyü değiştirir; zincir dışa aktarımda da aynen çalışır.',
        controls: [{ type: 'effectspanel' }],
      },
      {
        id: 'geometry',
        roots: ['geometry'],
        category: 'scene',
        icon: 'cube',
        title: '3B Geometri',
        desc: 'Matematiksel formüllerden gerçek perspektifte geometri: yüzeyler, uzay eğrileri ve çekici sistemler.',
        show: () => engineInUse('geometry'),
        controls: [{ type: 'geometrypanel' }],
      },
      {
        id: 'feedbackengine',
        roots: ['feedback'],
        category: 'scene',
        icon: 'infinity',
        title: 'Geri Besleme Motoru',
        desc: 'MilkDrop ailesi: her kare bir öncekini büker, yakınlaştırır ve söndürür. Sonsuz tünel görünümü buradan gelir.',
        show: () => engineInUse('feedback'),
        controls: [
          {
            type: 'segment', path: 'feedback.waveMode', label: 'Dalga Biçimi',
            options: [
              { value: 'line', label: 'Çizgi' },
              { value: 'dual', label: 'Çift' },
              { value: 'circle', label: 'Çember' },
              { value: 'spectrum', label: 'Spektrum' },
            ],
          },
          { type: 'slider', path: 'feedback.zoom', label: 'Yakınlaşma', step: 0.001, fmt: (x) => (+x).toFixed(3) },
          { type: 'slider', path: 'feedback.decay', label: 'Sönme', step: 0.001, fmt: (x) => (+x).toFixed(3) },
          { type: 'slider', path: 'feedback.warp', label: 'Bükülme', step: 0.02 },
          { type: 'slider', path: 'feedback.rotate', label: 'Dönüş', step: 0.01, group: 'Hareket', advanced: true },
          { type: 'slider', path: 'feedback.swirl', label: 'İç Dönüş', step: 0.02, group: 'Hareket', advanced: true },
          { type: 'slider', path: 'feedback.dx', label: 'Yatay Kayma', step: 0.001, group: 'Hareket', advanced: true, fmt: (x) => (+x).toFixed(3) },
          { type: 'slider', path: 'feedback.dy', label: 'Dikey Kayma', step: 0.001, group: 'Hareket', advanced: true, fmt: (x) => (+x).toFixed(3) },
          { type: 'slider', path: 'feedback.waveAmp', label: 'Dalga Genliği', step: 0.02, group: 'Dalga', advanced: true },
          { type: 'slider', path: 'feedback.waveThickness', label: 'Dalga Kalınlığı', step: 0.02, group: 'Dalga', advanced: true },
          { type: 'slider', path: 'feedback.sharpen', label: 'Keskinlik', step: 0.02, percent: true, group: 'Dalga', advanced: true },
          { type: 'slider', path: 'feedback.bassZoom', label: 'Bas → Yakınlaşma', step: 0.005, group: 'Sese Tepki', advanced: true },
          { type: 'slider', path: 'feedback.bassRotate', label: 'Bas → Dönüş', step: 0.005, group: 'Sese Tepki', advanced: true },
        ],
      },
      {
        id: 'stream',
        category: 'output',
        icon: 'broadcast',
        wide: true,
        title: 'Yayın Çıkışı (OBS / Web)',
        desc: 'OBS ve benzeri programlara "Tarayıcı Kaynağı" olarak eklenebilen bir sayfa yayınlar; telefondan uzaktan kumanda da buradan açılır.',
        controls: [{ type: 'streampanel' }],
      },
      {
        id: 'preshow',
        category: 'show',
        icon: 'check',
        wide: true,
        title: 'Gösteri Öncesi Denetim',
        desc: 'Kapılar açılmadan tek bakışta: ekranlar, ses, çıkışların kare hızı, sahnenin dosyaları, yedek ve disk.',
        controls: [{ type: 'preshowpanel' }],
      },
      {
        id: 'redundancy',
        category: 'show',
        icon: 'copy',
        wide: true,
        title: 'Yedeklilik',
        desc: 'İkinci bir makine aynı gösteriyi sıcak yedekte çizer; birincil düşerse yetkiyi kendiliğinden ya da elle alır.',
        controls: [{ type: 'redundancypanel' }],
      },
      {
        id: 'timeline',
        category: 'time',
        icon: 'timeline',
        wide: true,
        title: 'Zaman Çizelgesi',
        desc: 'Sahneleri ve ayar değişimlerini zamana yayın. Ölçüye ya da saniyeye hizalı planlayın; oynatma kafası tüm ekranları birlikte sürer.',
        controls: [{ type: 'timelinepanel' }],
      },
      {
        id: 'clipdeck',
        category: 'live',
        icon: 'grid',
        wide: true,
        title: 'Klip Destesi',
        desc: 'Sahneleri, şablonları ve medyayı bir ızgaraya yerleştirip vuruşa hizalı ateşleyin. Sütun başlatmak satırın tamamını sahne gibi çalıştırır.',
        controls: [{ type: 'clipdeckpanel' }],
      },
      {
        id: 'tempo',
        category: 'live',
        icon: 'drum',
        title: 'Tempo ve Otomatik VJ',
        desc: 'Parçanın temposunu bulur; sahneleri, modları veya renkleri ölçüye hizalı olarak kendiliğinden değiştirir.',
        controls: [{ type: 'autovjpanel' }],
      },
      {
        /* Kullanıcı Windows'ta yaptığı ayarı buraya taşıdıysa
           lighting.enabled açık gelir ama hiçbir şey olmaz. Sessiz
           kalmak yerine nedenini söyle. */
        id: 'lightingUnavailable',
        category: 'lighting',
        icon: 'bulb',
        wide: true,
        show: () => !isWindows() && !!(cfg.lighting && cfg.lighting.enabled),
        title: 'Windows Dynamic Lighting bu sistemde yok',
        desc: 'Ayarlarınızda açık görünüyor ama Windows Dynamic Lighting yalnızca Windows üzerinde çalışır. Bu sistemde RGB aygıtları için OpenRGB veya Art-Net/DMX kullanın.',
        controls: [],
      },
      {
        /* Spout (Windows) / Syphon (macOS): goruntuyu ayni makinedeki
           baska bir uygulamaya GPU uzerinden verir. Linux'ta yok, ama
           kart yine cizilir: orada NEDEN olmadigini ve yerine ne
           kullanilacagini soylemek, olmayan bir ayari aratmaktan iyidir. */
        id: 'textureShare',
        category: 'output',
        icon: 'tv',
        wide: true,
        title: 'Spout / Syphon Çıkışı',
        desc: 'Görüntüyü aynı bilgisayardaki başka bir uygulamaya GPU üzerinden verir: Resolume, OBS, TouchDesigner. Pencere yakalama ve eklenti gerekmez.',
        controls: [{ type: 'texturepanel' }],
      },
      {
        /* Yalnız Windows: başka sistemde kart da liste satırı da yok. */
        id: 'virtualCamera',
        category: 'output',
        icon: 'camera',
        wide: true,
        show: isWindows,
        title: 'Sanal Kamera',
        desc: 'Görüntüyü bir web kamerası gibi sunar: Zoom, Discord, Teams, OBS ve tarayıcılarda kamera olarak seçilir.',
        roots: ['virtualCamera'],
        controls: [{ type: 'vcampanel' }],
      },
      {
        // Ayarı cfg'de değil (src/main/flash-setting.js): sahne, yedek ve sıfırlama değiştiremez
        id: 'flashGuard',
        category: 'output',
        icon: 'eye',
        wide: true,
        title: 'Flaş Güvenliği',
        desc: 'Bütün canlı çıkışlarda hızlı flaş ve strobe\'u saniyede üçle sınırlar.',
        controls: [{ type: 'flashpanel' }],
      },
      {
        /* Windows'ta Dynamic Lighting'in YERINE degil YANINA: LampArray
           yalniz Windows'un tanidigi aygitlari surer, OpenRGB cok daha
           fazlasini. macOS ve Linux'ta RGB'nin tek yolu budur. */
        id: 'openrgb',
        category: 'lighting',
        icon: 'rainbow',
        wide: true,
        title: 'OpenRGB',
        desc: 'Ayrı çalışan OpenRGB sunucusuna bağlanır ve RGB aygıtlarını müzikle sürer. Windows, macOS ve Linux.',
        roots: ['openrgb'],
        controls: [{ type: 'openrgbpanel' }],
      },
      {
        id: 'artnet',
        category: 'lighting',
        icon: 'sliders',
        title: 'Art-Net / DMX Çıkışı',
        desc: 'Sahne renklerini standart DMX protokolüyle ışık konsollarına ve arayüzlerine yollar.',
        roots: ['artnet'],
        controls: [{ type: 'artnetpanel' }],
      },
      {
        id: 'sacn',
        category: 'lighting',
        icon: 'sliders',
        title: 'sACN (E1.31) Çıkışı',
        desc: 'Sahne renklerini sACN (E1.31) ile ışık konsollarına ve DMX düğümlerine yollar.',
        roots: ['sacn'],
        controls: [{ type: 'lednetpanel', kind: 'sacn' }],
      },
      {
        id: 'wled',
        category: 'lighting',
        icon: 'rainbow',
        title: 'WLED (DDP) Çıkışı',
        desc: 'DDP (UDP 4048) ile LED şerit ve matris sürer. Adres WLED olmak zorunda değil; WLED aygıtı ağda bulunabilir.',
        roots: ['wled'],
        controls: [{ type: 'lednetpanel', kind: 'wled' }],
      },
      {
        id: 'wledSync',
        category: 'lighting',
        icon: 'share',
        title: 'WLED Ses Senkronu',
        desc: 'Ses analizini WLED Audio Sync paketi olarak ağdaki ses tepkili WLED aygıtlarına yayınlar.',
        roots: ['wledSync'],
        controls: [{ type: 'lednetpanel', kind: 'wledSync' }],
      },
      {
        /* Ortak görünüm: WDL kapalı veya OpenRGB tek başına açıkken de
           erişilsin diye kategorinin EN ALTINDA, belirgin başlıkla. */
        id: 'lightingGeneral',
        category: 'lighting',
        icon: 'sliders',
        wide: true,
        title: 'Genel Işık Ayarları',
        desc: isWindows()
          ? 'Mod, renk ve ses tepkisi — Windows Dynamic Lighting ve OpenRGB ortak görünümü. Yalnız birinde geçerli ayarlarda o çıkışın adı yazar. Art-Net kendi kartındaki ayarları kullanır.'
          : 'Mod, renk ve ses tepkisi — OpenRGB çıkışı. Art-Net kendi kartındaki ayarları kullanır.',
        roots: ['lighting'],
        rootOmit: ['lighting.enabled', 'lighting.deviceColors', 'lighting.deviceLedColors'],
        controls: [{ type: 'lightinggeneralpanel' }],
      },
      {
        id: 'midi',
        category: 'control',
        icon: 'keys',
        wide: true,
        title: 'MIDI Denetleyici',
        desc: 'MIDI kumandanızın düğme ve faderlarını istediğiniz ayara bağlayın. Öğren düğmesine basıp denetleyiciyi oynatmanız yeterli.',
        controls: [{ type: 'controlpanel', surface: 'midi' }],
      },
      {
        id: 'osc',
        category: 'control',
        icon: 'share',
        wide: true,
        title: 'OSC Girişi',
        desc: 'TouchOSC, Resolume, Ableton veya QLab gibi kaynaklardan gelen OSC mesajlarını ayarlara bağlayın.',
        controls: [{ type: 'controlpanel', surface: 'osc' }],
      },
      {
        id: 'oscOut',
        category: 'control',
        icon: 'share',
        wide: true,
        title: 'OSC Çıkışı',
        desc: 'Ses seviyelerini, davul vuruşlarını, tempoyu ve sahne değişimlerini OSC ile başka yazılımlara gönderin: Resolume, TouchDesigner, Max veya bir ışık masası.',
        roots: ['oscOut'],
        controls: [{ type: 'controlpanel', surface: 'oscout' }],
      },
      {
        id: 'mqtt',
        category: 'control',
        icon: 'share',
        title: 'MQTT / Home Assistant',
        desc: 'Gösteri durumunu bir MQTT aracısına yayınlayın; Home Assistant aygıtı kendiliğinden bulur. İsterseniz karartma, sahne ve opaklık komutlarını da alın.',
        roots: ['mqtt'],
        controls: [{ type: 'mqttpanel' }],
      },
      {
        id: 'gamepad',
        category: 'control',
        icon: 'keys',
        wide: true,
        title: 'Oyun Kumandası',
        desc: 'Xbox, PlayStation ya da genel bir oyun kumandasının düğme ve çubuklarını ayarlara ve eylemlere bağlayın.',
        controls: [{ type: 'controlpanel', surface: 'gamepad' }],
      },
      {
        id: 'tempoSync',
        category: 'control',
        icon: 'timeline',
        wide: true,
        title: 'Vuruş Saati ve Tempo Eşleme',
        desc: 'Tempoyu ve vuruşun yerini müzikten, MIDI saatinden, Ableton Link ya da DJ oynatıcı ağından alın; canlıda elle düzeltin.',
        roots: ['tempoSync'],
        controls: [{ type: 'controlpanel', surface: 'tempo' }],
      },
      {
        id: 'artnetIn',
        category: 'control',
        icon: 'sliders',
        wide: true,
        title: 'Art-Net Girişi',
        desc: 'Işık masasından gelen DMX kanallarıyla sahneleri, faderları ve karartmayı sürün.',
        controls: [{ type: 'controlpanel', surface: 'artnetin' }],
      },
      {
        id: 'mtc',
        category: 'control',
        icon: 'timeline',
        wide: true,
        title: 'MIDI Zaman Kodu (MTC)',
        desc: 'Zaman Çizelgesini bir DAW ya da şov denetleyicisinin MIDI zaman koduna kilitleyin.',
        controls: [{ type: 'controlpanel', surface: 'mtc' }],
      },
      {
        id: 'remotePeers',
        category: 'control',
        icon: 'share',
        wide: true,
        title: 'Çoklu Kopya Kumandası',
        desc: 'Tek uzaktan kumandayla birden çok SoundVisualizer kopyasını birlikte sürün.',
        controls: [{ type: 'extraspanel', kind: 'peers' }],
      },
      {
        id: 'phoneLink',
        category: 'control',
        icon: 'phone',
        wide: true,
        title: 'Telefon Bağlantısı',
        desc: 'Telefon uygulamasıyla bu bilgisayarı yönetin: sahneler, katmanlar, zaman çizelgesi ve canlı denetim.',
        /* Kök yok: bu makinenin bağlantı ayarı varsayılanlarda değil (kalıcı anahtarlar ayrı
           dosyada) ve kategori "sıfırla"sı eşleşmiş telefonlara dokunmamalı. */
        roots: [],
        controls: [{ type: 'phonelinkpanel' }],
      },
      {
        id: 'screensaver',
        category: 'show',
        icon: 'check',
        wide: true,
        title: 'Boşta Ekran Koruyucu',
        desc: 'Ses uzun süre kesilince çıkışı karartır ve gezinen bir saat gösterir.',
        roots: ['screensaver'],
        controls: [{ type: 'extraspanel', kind: 'screensaver' }],
      },
      {
        id: 'clubMode',
        category: 'show',
        icon: 'moon',
        wide: true,
        title: 'Kulüp Kipi',
        desc: 'Müzik durunca çıkışları keser; şarkının sakin bölümünü, yükselişini ve drop\'unu izler.',
        roots: ['clubMode'],
        controls: [{ type: 'clubpanel' }],
      },
      {
        id: 'recovery',
        category: 'show',
        icon: 'copy',
        wide: true,
        title: 'Oturum Kurtarma',
        desc: 'Ayarların düzenli anlık kopyası; çökme sonrası bozuk ayar dosyası kendiliğinden geri gelir.',
        roots: ['recovery'],
        controls: [{ type: 'extraspanel', kind: 'recovery' }],
      },
      {
        id: 'lyricsLookup',
        category: 'show',
        icon: 'share',
        wide: true,
        title: 'Otomatik Söz Bulma',
        desc: 'Çalan şarkının sözlerini yandaki dosyadan, dosyanın etiketlerinden ya da tanımladığınız sağlayıcılardan bulun.',
        roots: ['lyricsLookup'],
        controls: [{ type: 'extraspanel', kind: 'lyricsLookup' }],
      },
      {
        id: 'mcp',
        category: 'control',
        icon: 'sliders',
        wide: true,
        title: 'MCP',
        desc: 'Ajan bu karttaki kiple sürer. Kapalı başlar; açılınca okuma. Her şey kipi tek tık ve varsayılan değil.',
        controls: [{ type: 'mcppanel' }],
      },
      {
        id: 'studio',
        category: 'studio',
        icon: 'flask',
        wide: true,
        title: 'Studio — Kendi Görselleştiricin',
        desc: 'Hazır bir modu kendine göre değiştir ya da sıfırdan shader yaz. Shadertoy, ISF ve MilkDrop dosyaları içe aktarılabilir.',
        controls: [{ type: 'studiopanel' }],
      },
      {
        id: 'scenegen',
        roots: [],
        category: 'studio',
        icon: 'dice',
        title: 'Sahne Üretici',
        desc: 'Ruh halini yaz, uygulama sana uygun bir sahne kursun. Tamamen çevrimdışı çalışır.',
        controls: [{ type: 'scenegen' }],
      },
      {
        id: 'mdgen',
        roots: [],
        category: 'studio',
        icon: 'dna',
        title: 'MilkDrop Preset Üretici',
        desc: 'Enerji, sıcaklık, yoğunluk ve hareketten özgün bir MilkDrop preseti yazar ya da kütüphanenizdeki presetlerin parçalarını karıştırır. Tamamen çevrimdışı; beğendiğinizi kütüphaneye kaydedin.',
        controls: [{ type: 'mdgenpanel' }],
      },
      {
        id: 'mdedit',
        roots: [],
        category: 'studio',
        icon: 'pencil',
        wide: true,
        title: 'MilkDrop Preset Düzenleyici',
        desc: 'Ekrandaki MilkDrop presetinin denklemlerini, dalgalarını, şekillerini ve shader\'larını düzenleyin; sonuç çalışan görüntüde hemen görünür. Hatalar presetin kendi satırını gösterir. Asıl preset hiç değişmez.',
        controls: [{ type: 'mdeditpanel' }],
      },
      {
        id: 'display',
        category: 'output',
        icon: 'monitor',
        title: 'Ekran',
        desc: 'Görselleştirme hangi ekranda tam ekran açılsın? Üst çubuktan da seçebilirsiniz.',
        controls: [
          { type: 'displaypicker' },
          { type: 'floatingtoggle' },
          { type: 'slider', path: 'floating.opacity', label: 'Yüzen Pencere Saydamlığı', step: 0.01, percent: true },
          { type: 'toggle', path: 'floating.aspectLock', label: 'En-Boy Kilidi (16:9)' },
          { type: 'toggle', path: 'floating.locked', label: 'Konumu Kilitle' },
          { type: 'toggle', path: 'floating.clickThrough', label: 'Tıklamayı Alt Pencereye Geçir' },
          { type: 'floatingtools' },
        ],
      },
      {
        id: 'power',
        category: 'output',
        icon: 'bolt',
        title: 'Güç / Performans',
        desc: 'Kare hızı, çözünürlük ölçeği ve enerji ayarları.',
        controls: [
          {
            type: 'select', path: 'power.fpsCap', label: 'Kare Hızı (FPS)', numeric: true,
            options: [
              { value: 0, label: 'Ekranla Eşitle — en akıcı (önerilen)' },
              { value: 120, label: 'En fazla 120 FPS' },
              { value: 60, label: 'En fazla 60 FPS' },
              { value: 30, label: 'En fazla 30 FPS (düşük güç)' },
            ],
          },
          {
            type: 'select', path: 'power.lowPower', label: 'Düşük Güç Kipi',
            hint: 'Kare hızını 30\'a indirir, efektleri kapatır, MilkDrop ve arka plan çözünürlüğünü düşürür. Dışa aktarımı ve OBS kaynağını etkilemez.',
            options: [
              { value: 'off', label: 'Kapalı' },
              { value: 'battery', label: 'Pildeyken' },
              { value: 'on', label: 'Her zaman' },
            ],
          },
          {
            type: 'select', path: 'power.previewRate', label: 'Panel Önizlemesi',
            hint: 'Önizleme bütün sahneyi yeniden çizer. Çıkış penceresini etkilemez; yalnız paneldeki küçük görüntünün akıcılığı değişir. Otomatik önizlemeyi akıcı tutar, yalnız çıkış kare kaçırmaya başlarsa seyreğe geçer ve çıkış rahatlayınca geri döner.',
            options: [
              { value: 'smart', label: 'Otomatik (önerilen)' },
              { value: 'auto', label: 'Çıkış açıkken seyrek' },
              { value: 'full', label: 'Her zaman akıcı' },
              { value: 'low', label: 'Her zaman seyrek (düşük güç)' },
            ],
          },
          {
            type: 'note',
            text: 'Ekranla Eşitle varsayılandır: kare hızı ekranınızdan otomatik gelir, elle ayarlamak gerekmez. Yenileme hızınızın tam böleni olmayan bir sınır (75 Hz ekranda 60 gibi) kare aralıklarını eşitsiz yapar. Panel önizlemesi ayrıca 45 FPS ile sınırlıdır; akıcılığı görselleştirici penceresinden değerlendirin. Windows\'ta bütün çıkış pencereleri tek hızda çizer: birincil ekranın ve açık çıkışların en yavaşı. 60 Hz bir ekranda da çıkış açıksa 165 Hz ekran da 60 FPS çizer.',
          },
          {
            // Bulunan hız ayrı not: sözlükte kalıp olarak çevrilir
            type: 'note',
            text: () => refreshNote(),
            show: () => refreshRates().length > 0,
          },
          { type: 'slider', path: 'power.renderScale', label: 'Arkaplan Çözünürlüğü', step: 0.05, percent: true },
          { type: 'toggle', path: 'power.adaptiveScale', label: 'Uyarlanır Çözünürlük', rebuild: true },
          {
            type: 'slider', path: 'power.adaptiveFloor', label: 'En Düşük Çözünürlük', step: 0.05, percent: true,
            show: () => cfg.power.adaptiveScale !== false,
          },
          {
            type: 'note',
            text: 'Uyarlanır Çözünürlük açıkken sahne hedef kare hızına yetişemezse çizim çözünürlüğü basamak basamak düşer, en çok En Düşük Çözünürlük kadar; sahne hafifleyince geri yükselir. Hedef, Kare Hızı (FPS) ayarı bir sınırsa o, Ekranla Eşitle\'de ekranın yenileme hızıdır. Takılma yerine hafif bir yumuşama görürsünüz. Video dışa aktarımı etkilenmez.',
          },
          { type: 'toggle', path: 'power.pauseOnSilence', label: 'Sessizlikte Duraklat', group: 'Davranış', advanced: true },
          { type: 'toggle', path: 'power.hideCursor', label: 'İmleci Gizle', group: 'Davranış', advanced: true },
          { type: 'outputlimits' },
          { type: 'perfpanel' },
        ],
      },
      {
        id: 'scenes',
        category: 'library',
        icon: 'clapper',
        title: 'Sahneler',
        desc: 'Arkaplan + görselleştirici + logo + görsel nesneleri tek isim altında saklayın.',
        controls: [{ type: 'scenes' }],
      },
      {
        id: 'backup',
        category: 'library',
        icon: 'save',
        title: 'Ayarları Yedekle / Geri Yükle',
        desc: 'Ayarları, sahneleri ve kullandıkları dosyaları tek dosyada saklayın ya da başka bir bilgisayara taşıyın.',
        controls: [{ type: 'settingsio' }],
      },
      {
        /* Uygulama: Dil / Pencere / Panel. Güncellemeler ayrı tam genişlik
           kartta (settings-updates). Footer indirme modalı kaldırıldı. */
        id: 'settings-main',
        category: 'settings',
        wide: true,
        icon: 'gear',
        title: 'Uygulama',
        desc: '',
        roots: ['ui.theme', 'ui.scale', 'ui.reduceMotion', 'ui.modeTargetAuto', 'power.alwaysOnTop', 'power.keepAwake', 'power.hwVideoDecode', 'power.protect', 'power.protectNoEscape', 'power.confirmClose'],
        keywords: ['erişilebilirlik', 'okunabilirlik', 'yazı boyutu', 'büyüt', 'yakınlaştır', 'karşıtlık', 'kontrast', 'tema',
          'accessibility', 'readability', 'text size', 'font size', 'zoom', 'contrast', 'theme',
          'panel boyutu', 'raf yüksekliği', 'ayraç', 'panel size', 'shelf height', 'splitter', 'resize'],
        controls: [
          { type: 'language', group: 'Dil' },
          { type: 'uitheme', group: 'Arayüz Teması' },
          {
            /* Panelin yakınlaştırması (src/shared/ui-scale.js); ana süreç
               uygular. Seçenekler ui-scale STEPS ile aynı. */
            type: 'segment', path: 'ui.scale', label: 'Arayüz Boyutu',
            group: 'Erişilebilirlik',
            keywords: ['yazı boyutu', 'büyüt', 'küçült', 'yakınlaştır', 'zoom', 'text size', 'font size', 'bigger text'],
            options: [
              { value: 0.9, label: '%90' }, { value: 1, label: '%100' }, { value: 1.1, label: '%110' },
              { value: 1.25, label: '%125' }, { value: 1.5, label: '%150' },
            ],
            hint: 'Paneldeki yazıları ve denetimleri birlikte büyütür. Klavyede Ctrl + ve Ctrl − ile değişir, Ctrl 0 ile %100 olur. Görselleştirme ve dışa aktarılan video etkilenmez.',
          },
          {
            // rebuild: işaret render() içindeki syncUiTheme'de uygulanıyor
            type: 'toggle', path: 'ui.reduceMotion', label: 'Hareketleri Azalt', rebuild: true,
            group: 'Erişilebilirlik',
            keywords: ['animasyon', 'hareket', 'animation', 'motion'],
            hint: 'Paneldeki kayma, solma ve yanıp sönme efektlerini kapatır. İşletim sisteminde animasyonlar kapalıysa bunlar zaten kapalıdır. Görselleştirme etkilenmez.',
          },
          {
            /* Kapalı (varsayılan): Görsel / Zemin / MilkDrop rafı yalnız seçili
               katmana uygular, uymayan raf kilitli görünür. Açık: eski davranış,
               mod uygun ilk katmana yönlenir (layers.js modeTarget). */
            type: 'toggle', path: 'ui.modeTargetAuto', label: 'Modu Uygun Katmana Yönlendir', rebuild: true,
            group: 'Sahne Düzenleme',
            keywords: ['katman', 'mod', 'hedef', 'kilit', 'layer', 'mode', 'target', 'lock', 'redirect'],
            hint: 'Kapalıyken bir mod yalnız seçili katmana uygulanır; seçili katman o türden değilse raf kilitli görünür ve hiçbir katman değişmez. Açıkken eski davranış geri gelir: mod, seçimden bağımsız olarak o türün en üstteki katmanına uygulanır. MCP araçları da bu ayara uyar.',
          },
          {
            type: 'toggle', path: 'power.alwaysOnTop', label: 'Görselleştirmeyi Her Zaman Üstte Tut',
            group: 'Pencere',
            hint: 'Başka bir uygulama öne çıksa bile görselleştirme ekranı üstte kalır.',
          },
          {
            type: 'toggle', path: 'power.keepAwake', label: 'Görselleştirme Açıkken Ekranı Uyanık Tut',
            group: 'Pencere',
            hint: 'Görselleştirme penceresi açıkken ekranın kararması ve uykuya geçmesi engellenir. Pencere kapanınca ya da simge durumuna küçültülünce güç ayarlarınız yeniden geçerli olur.',
          },
          {
            /* Varsayılan kapalı: donanımla çözülen video tam ekran pencerede ve
               Spout/Syphon çıkışında kare üretmiyordu (bkz. src/main/video-decode.js). */
            type: 'toggle', path: 'power.hwVideoDecode', label: 'Donanım Video Çözme',
            group: 'Pencere',
            hint: 'Medya katmanındaki videolar varsayılan olarak işlemciyle çözülür; tam ekranda ve Spout/Syphon çıkışında akıcı kalırlar. HEVC/H.265 videolar (ör. telefon kayıtları) için ya da zayıf bir işlemcide 4K için açın; o zaman tam ekran ve Spout çıkışında video donabilir. Değişiklik uygulama yeniden başlatılınca geçerli olur.',
          },
          {
            type: 'toggle', path: 'power.protect', label: 'Kaza Koruması', rebuild: true,
            group: 'Pencere',
            hint: 'Görselleştirme penceresi beklenmedik biçimde kapanırsa (çökme, Alt+F4) anında geri açılır. Panelden ya da ESC ile kapatmak her zaman çalışır.',
          },
          {
            type: 'toggle', path: 'power.protectNoEscape', label: 'ESC ile Kapatmayı Devre Dışı Bırak',
            group: 'Pencere',
            show: () => !!(cfg.power && cfg.power.protect),
            hint: 'Yalnızca Kaza Koruması açıkken çalışır. Bu haldeyken görselleştirme ancak paneldeki “Kapat” düğmesiyle ya da pencere odaktayken kurtarma tuşuyla (varsayılan Ctrl+Shift+Q; Ayarlar, Kısayollar bölümünden değiştirilebilir) kapanır.',
          },
          {
            type: 'toggle', path: 'power.confirmClose', label: 'Yanlışlıkla Kapatmayı Önle',
            group: 'Pencere',
            hint: 'Görselleştirici açıkken uygulamanın yanlışlıkla kapatılmasını engeller; çıkışta onay ister.',
          },
          { type: 'extendedrange', group: 'Panel' },
          { type: 'spacekey', group: 'Panel', keywords: ['boşluk', 'karart', 'kısayol', 'düğme', 'space', 'blackout', 'shortcut', 'button'] },
          // Bütün kısayolların tuşları: gör, değiştir, kaldır (src/admin/hotkeys-panel.js)
          { type: 'hotkeys', group: 'Kısayollar', keywords: ['kısayol', 'tuş', 'klavye', 'atama', 'ata', 'değiştir', 'kaldır', 'shortcut', 'hotkey', 'key', 'keyboard', 'binding', 'rebind'] },
          // Ayraçla değişen raf yüksekliği ve yan panel genişlikleri (panel-splits.js)
          { type: 'panelsizes', group: 'Panel' },
          // Karşılamayı yeniden göster ve turu oynat (#1118, src/admin/onboarding.js)
          { type: 'onboarding', group: 'İlk Açılış', keywords: ['karşılama', 'tur', 'rehber', 'ilk açılış', 'welcome', 'tour', 'first run', 'guide'] },
          { type: 'sectionlink', group: 'Ses Köprüsü', category: 'audio', section: 'Ses Köprüsü', text: 'Ses Köprüsü Ayarlarını Aç',
            hint: 'Ses köprüsü Ses kategorisinde, Ses Kaynakları ve Ses Analizi kartlarının altında.' },
        ],
      },
      {
        id: 'settings-updates',
        category: 'settings',
        wide: true,
        icon: 'download',
        title: 'Güncellemeler',
        desc: 'Yeni sürümleri denetle ve kurulum türüne göre nasıl güncelleneceğini gör.',
        roots: ['updates.mode'],
        controls: [
          {
            type: 'select', path: 'updates.mode', label: 'Güncellemeleri Denetle',
            options: [
              { value: 'notify', label: 'Açık — yeni sürümü haber ver' },
              { value: 'auto', label: 'Otomatik — indir ve kapanırken kur' },
              { value: 'off', label: 'Kapalı' },
            ],
          },
          { type: 'updatespanel' },
        ],
      },
      {
        /* Hakkında: sürüm, derleme, veri yolları, özellik durumu, diğer uygulamalar,
           lisans (src/admin/about-panel.js). Sol üstteki logo ve macOS "About" da açar. */
        id: 'settings-about',
        category: 'settings',
        wide: true,
        icon: 'info',
        title: 'Hakkında',
        desc: 'Sürüm ve derleme bilgisi, verilerin bu bilgisayardaki yeri, açık özellikler, diğer uygulamalar ve lisans.',
        roots: [],
        controls: [{ type: 'aboutpanel' }],
      },
      {
        id: 'export',
        category: 'output',
        icon: 'film',
        wide: true,
        title: 'Video Dışa Aktar',
        /* Tarayıcıda (SV_CAPS.realtimeExport) iş önizlemeden gerçek zamanlı kaydediliyor:
           masaüstünün "kare kare, ekran kaydı değil" sözü orada doğru değil. */
        desc: realtimeExport()
          ? 'Tarayıcı kaydı: sahne çalarken gerçek zamanlı kaydedilir. Bilgisayar yetişemezse kare atlanabilir; uzun ve yüksek çözünürlüklü işler için masaüstü uygulaması daha uygun.'
          : 'Çevrimdışı kip: bir ses dosyası seçin, sahne kare kare ve olabildiğince hızlı çizilir. Ekran kaydı değildir; aynı iş her seferinde aynı videoyu verir.',
        controls: [
          { type: 'audiofile' },
          {
            type: 'note', top: true,
            text: 'Masaüstü uygulaması sahneyi kare kare çizer: kare atlamaz, bilgisayarın hızına bağlı değildir, 4K ve 60 FPS işleri güvenle bitirir; donanım kodlayıcıları, PNG / EXR kare dizileri ve ProRes gibi biçimler de oradadır.',
            link: { text: 'Masaüstü uygulamasını indir', href: () => (window.SVWebHost && window.SVWebHost.productUrl ? window.SVWebHost.productUrl() : '') },
            show: () => realtimeExport(),
          },
          {
            /* Hazır profil (#522): ayarların kendisinden türüyor, ayrı bir
               alanı yok. Seçmek alanları dolduruyor; bir alan elle
               değişince "Özel"e dönüyor. */
            type: 'select', path: 'export.profile', label: 'Hazır Profil', rebuild: true,
            // Çıktı listesi aynı seçimi yapıyor; yalnız bütün kartların tarandığı öz testte kart içinde
            show: () => !!(window.api && window.api.allSections),
            value: () => (window.SVExportFormats ? window.SVExportFormats.matchProfile(cfg.export) : 'custom'),
            options: () => exportProfileOptions(),
            onChange: (id) => {
              const FX = window.SVExportFormats;
              if (!FX || id === 'custom') return;
              cfg.export = FX.applyProfile(cfg.export, id);
            },
          },
          {
            type: 'select', path: 'export.format', label: 'Biçim', rebuild: true,
            options: () => exportFormatOptions(),
          },
          {
            /* Kamera canlı bir kaynak (#539): dışa aktarım çevrimdışı
               çiziyor, kamera katmanı videoda boş kalır. Video dosyası
               katmanı kare saatine sarılarak çizilir. */
            type: 'note', warn: true,
            text: 'Sahnede kamera katmanı var: kamera canlı bir kaynak, videoda boş kalır. Video dosyası katmanları videoya girer.',
            show: () => sceneHasCamera(),
          },
          {
            /* Spout/Syphon girişi ve web sayfası da canlı: dışa aktarıcı o
               anki kareyi çizer, ama video kendi saatiyle çizildiği için
               kaynağın hızı videoyla eşleşmez. */
            type: 'note', warn: true,
            text: 'Sahnede Spout/Syphon girişi ya da web sayfası katmanı var: bunlar canlı kaynaklar, videoya çizim anındaki görüntüyle girer. Dışa aktarım gerçek zamandan hızlı ya da yavaş çizdiği için hareketleri videonun hızıyla eşleşmez; durağan bir sayfa ya da görüntü sorunsuzdur.',
            show: () => sceneHasLiveSource() && !exportLoopOn(),
          },
          {
            /* Kusursuz döngüde canlı kaynak dondurulur: kendi saatiyle akan
               bir sayfa (zamanlayıcı gibi) sonu başa bağlanmaz. */
            type: 'note', warn: true,
            text: 'Kusursuz döngü açık: Spout/Syphon girişi ve web sayfası katmanları canlı kaynaklar, saatleriyle akar ve sonu başa bağlanmaz. Bu yüzden dışa aktarım başlarken o anki görüntüleri dondurur; video boyunca aynı kare çizilir. Zamanlayıcı gibi hareket eden bir sayfa videoda durağan kalır.',
            show: () => sceneHasLiveSource() && exportLoopOn(),
          },
          {
            type: 'select', path: 'export.duration.mode', label: 'Süre', rebuild: true,
            // "Ses" kaynağa göre adlanır (#1172): çizelge sesi ya da sessiz çizelge
            options: () => [
              { value: 'audio', label: exportAudioFrom() === 'timeline' ? 'Çizelge sesinin süresi' : exportAudioFrom() === 'none' ? 'Zaman çizelgesinin uzunluğu (sessiz)' : 'Ses dosyasının süresi' },
              { value: 'seconds', label: 'Sabit süre' },
              { value: 'timeline', label: 'Zaman çizelgesinin uzunluğu' },
              { value: 'bars', label: 'Ölçü sayısı (BPM\'den)' },
            ],
          },
          {
            // Kaydırıcı + elle süre alanı (dd:ss, sa:dd:ss), 1 sn .. 4 sa
            type: 'durationinput', path: 'export.duration.seconds', label: 'Süre',
            show: () => exportDuration().mode === 'seconds',
          },
          {
            type: 'slider', path: 'export.duration.bars', label: 'Ölçü',
            min: 1, max: 512, step: 1,
            show: () => exportDuration().mode === 'bars',
          },
          {
            type: 'slider', path: 'export.duration.bpm', label: 'BPM',
            min: 0, max: 300, step: 1, fmt: (v) => (Math.round(v) > 0 ? String(Math.round(v)) : 'Zaman çizelgesi'),
            show: () => exportDuration().mode === 'bars',
          },
          {
            /* Zaman çizelgesini dışa aktarıma uygula: sahne klipleri + otomasyon.
               Varsayılan kapalı; canlı moddan bağımsız. Döngüsüz boşluk/bitiş siyahtır. */
            type: 'toggle', path: 'export.includeTimeline', label: 'Zaman çizelgesini dahil et', rebuild: true,
            hint: 'Dışa aktarım seçilen çizelgenin 0. saniyesinden başlar; boşluklar siyahtır.',
          },
          {
            /* Varsayılan etkin çizelge ('' = hangi sekme etkinse); seçim değişince
               ses kilidi ve Süre adı hemen yeniden çizilir (rebuild). */
            type: 'select', path: 'export.timelineId', label: 'Dışa aktarılacak çizelge', rebuild: true,
            show: () => cfg.export && cfg.export.includeTimeline === true,
            value: () => (cfg.export && cfg.export.timelineId) || '',
            options: () => {
              const items = window.SVTimeline.listTimelineBank(cfg.timeline || {}).map((x) => ({ value: x.id, label: x.name || x.id }));
              items.unshift({ value: '', label: tr('Etkin çizelge') + ' (' + ((cfg.timeline && cfg.timeline.name) || '-') + ')' });
              const id = cfg.export && cfg.export.timelineId;
              if (id && !items.some((x) => x.value === id)) items.push({ value: id, label: tr('Kaynak bulunamadı') + ': ' + id });
              return items;
            },
          },
          {
            /* Bölümler (#527): tek render, zaman çizelgesi işaretçilerinde
               kesilip işaretçi adlarıyla bir klasöre. Yalnız video biçimleri. */
            type: 'toggle', path: 'export.chapters', label: 'İşaretçilerden bölümlere ayır',
            show: () => { const f = exportFormat(); return !f || f.kind === 'video'; },
          },
          {
            /* YouTube bölüm listesi (#837): işaretçiler "0:00 Başlangıç"
               satırları olarak videonun yanına bir .txt'ye. */
            type: 'toggle', path: 'export.chapterList', label: 'YouTube bölüm listesini yanına yaz (.txt)',
            show: () => { const f = exportFormat(); return !f || f.kind === 'video'; },
          },
          {
            /* Kusursuz döngü (#840): son, başa çapraz geçişle bağlanır; ses
               eklenmez. Kare dizisinde ve bölümlemede yok. */
            type: 'toggle', path: 'export.loop', label: 'Kusursuz döngü (sonu başa bağla, sessiz)', rebuild: true,
            show: () => { const f = exportFormat(); return (!f || f.kind !== 'sequence') && !cfg.export.chapters; },
          },
          {
            /* Ses analizi videonun yanına: kare başına ölçümler (JSON, CSV),
               vuruş, davul ve akorlar (MIDI). Satırlar videonun kareleri;
               döngüde çıktı başka kareden başladığı için orada yok. */
            type: 'toggle', path: 'export.analysis', label: 'Ses analizini yanına yaz (JSON, CSV, MIDI)',
            show: () => { const f = exportFormat(); return !(cfg.export.loop && (!f || f.kind !== 'sequence') && !cfg.export.chapters); },
          },
          {
            type: 'slider', path: 'export.loopCrossfade', label: 'Döngü Geçişi', step: 0.1,
            fmt: (v) => (+v).toFixed(1) + ' sn',
            show: () => { const f = exportFormat(); return !!cfg.export.loop && (!f || f.kind !== 'sequence') && !cfg.export.chapters; },
          },
          {
            type: 'select', path: 'export.resolution', label: 'Çözünürlük', rebuild: true, // profil seçimi güncellensin (#522)
            options: [
              { value: '720p', label: '720p — 1280×720' },
              { value: '1080p', label: '1080p — 1920×1080 (Full HD)' },
              { value: '1440p', label: '1440p — 2560×1440 (2K)' },
              { value: '2160p', label: '2160p — 3840×2160 (4K)' },
              { value: '1080x1920', label: 'Dikey — 1080×1920 (Reels / Shorts)' },
              { value: '1080x1080', label: 'Kare — 1080×1080' },
            ],
          },
          {
            /* Haritalama videoya (#386): yalnız kayıtlı bir çıkış düzeni varken görünür. */
            type: 'select', path: 'export.mapping', label: 'Haritalamayı Uygula',
            hint: 'Projektöre giden bükme, kırpma, kenar harmanlama ve maskeler videoya da işlenir. Hizalama deseni yazılmaz.',
            show: () => !!(cfg.export && cfg.export.mapping) || Object.keys((cfg.mapping && cfg.mapping.outputs) || {}).length > 0,
            options: () => (window.SVMappingPanel ? window.SVMappingPanel.exportTargets(cfg) : [{ value: '', label: 'Haritalama Yok' }]),
          },
          {
            type: 'select', path: 'export.fps', label: 'Kare Hızı (FPS)', numeric: true, rebuild: true,
            options: () => {
              const f = exportFormat();
              const max = f && f.fpsMax ? f.fpsMax : 60;
              return [
                { value: 24, label: '24 FPS (sinema)' },
                { value: 25, label: '25 FPS (PAL)' },
                { value: 30, label: '30 FPS' },
                { value: 50, label: '50 FPS' },
                { value: 60, label: '60 FPS (Akıcı)' },
              ].filter((o) => o.value <= max);
            },
            // Biçimin sınırının üstündeki değer sınıra iner (ana süreç de öyle yapar)
            fallback: (cur, opts) => opts.reduce((a, o) => (o.value <= Number(cur) ? o.value : a), opts[0].value),
          },
          {
            type: 'select', path: 'export.encoder', label: 'Kodlayıcı (Hız)',
            group: 'Kodlama', advanced: true,
            options: () => exportEncoderOptions(),
            // GPU kodlayıcısı olmayan biçimde iş CPU'da koşar
            fallback: () => 'cpu',
          },
          {
            type: 'select', path: 'export.quality', label: 'Kalite', rebuild: true,
            group: 'Kodlama', advanced: true,
            /* Tarayıcı kaydı yalnız bit hızı seçebiliyor ve kare atlayabiliyor: "kayıpsız"
               demek yanlış olur. Değer aynı kalır, kayıtlı ayar iki ortamda da geçerli. */
            options: () => [
              { value: 'visually-lossless', label: realtimeExport() ? 'En Yüksek Bit Hızı' : 'Görsel Kayıpsız (en yüksek)' },
              { value: 'high', label: 'Yüksek' },
              { value: 'balanced', label: 'Dengeli (daha küçük dosya)' },
            ],
          },
          {
            type: 'select', path: 'export.speed', label: 'Hız / Kalite Dengesi',
            group: 'Kodlama', advanced: true,
            options: [
              { value: 'fast', label: 'Hızlı (en hızlı dışa aktarım)' },
              { value: 'balanced', label: 'Dengeli (önerilen)' },
              { value: 'quality', label: 'Kalite (en yavaş, en iyi sıkıştırma)' },
            ],
          },
          { type: 'exportpanel', tail: true },
          { type: 'exportqueue', tail: true },
        ],
      },
    ].map(groupExport);
  }

  /* Dışa aktarma formu: ne giriyor, ne çıkıyor, nasıl kodlanıyor, yanına ne yazılıyor. */
  const EXPORT_GROUPS = [
    ['Girdi', ['export.duration.mode', 'export.duration.seconds', 'export.duration.bars', 'export.duration.bpm', 'export.includeTimeline', 'export.timelineId']],
    ['Görüntü', ['export.profile', 'export.format', 'export.resolution', 'export.fps', 'export.mapping']],
    ['Kodlama', ['export.encoder', 'export.quality', 'export.speed']],
    ['Ek Çıktılar', ['export.chapters', 'export.chapterList', 'export.loop', 'export.loopCrossfade', 'export.analysis']],
  ];
  function groupExport(sec) {
    if (sec.id !== 'export') return sec;
    const rank = (d) => {
      if (d.tail) return 99;
      if (d.top) return -1;
      if (d.type === 'audiofile') return 0;
      if (d.type === 'note') return 1.5;
      const i = EXPORT_GROUPS.findIndex((g) => g[1].includes(d.path));
      return i < 0 ? 98 : i;
    };
    const controls = sec.controls.map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([d]) => {
      if (d.tail) return d;
      const r = rank(d);
      const name = d.type === 'audiofile' || d.top ? 'Girdi' : d.type === 'note' ? 'Görüntü' : (EXPORT_GROUPS[r] || [])[0];
      const out = Object.assign({}, d, { group: name });
      delete out.advanced;
      return out;
    });
    return Object.assign({}, sec, { controls });
  }

  /* Dışa aktarım gerçek zamanlı mı (tarayıcı sürümü, web-host.js SV_CAPS.realtimeExport).
     Masaüstünde SV_CAPS yok: kare kare çevrimdışı çizim. */
  function realtimeExport() {
    return !!(window.SV_CAPS && window.SV_CAPS.realtimeExport === true);
  }

  /* Profiller: yalnız biçimi bu makinede çalışanlar. */
  function exportProfileOptions() {
    const FX = window.SVExportFormats;
    if (!FX) return [{ value: 'custom', label: 'Özel' }];
    const list = (exportCaps && exportCaps.formats) || [];
    const ok = (fid) => !list.length || list.some((f) => f.id === fid && f.available);
    return [{ value: 'custom', label: 'Özel' }]
      .concat(FX.PROFILES.filter((p) => ok(p.set.format)).map((p) => ({ value: p.id, label: p.label[0] })));
  }

  /* Süre kaynağı (#523); eski kayıtlarda alan yok. */
  function exportDuration() {
    const e = cfg.export || (cfg.export = {});
    if (!e.duration || typeof e.duration !== 'object') e.duration = { mode: 'audio', seconds: 30, bars: 16, bpm: 0 };
    return e.duration;
  }
  // 75 -> "1:15", 3725 -> "1:02:05"
  function fmtClock(sec) {
    const t = Math.max(0, Math.round(Number(sec) || 0));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = String(t % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s;
  }
  /* Dosya adı ve içine yazılan meta veri için o anki sahne (#528). */
  function activeSceneName() {
    const id = activeSceneId || cfg._activeSceneId;
    const sc = id && Array.isArray(cfg.scenes) ? cfg.scenes.find((x) => x && x.id === id) : null;
    return sc && sc.name ? String(sc.name) : '';
  }

  /* Sahnede açık bir kamera katmanı var mı (#539): yığında medya katmanı
     ya da katmansız kipte medya bölümü, kaynağı dosya değilse. */
  function sceneHasCamera() {
    const L = window.SVLayers;
    const cam = (m) => !!(m && m.source !== 'file');
    return Array.isArray(cfg.layers) && cfg.layers.some((l) => l && l.kind === 'media' && l.enabled !== false && !l.muted
      && cam(Object.assign({}, cfg.media || {}, (l.settings && l.settings.media) || {})));
  }

  // Kusursuz döngü bu biçimde ve bölümlemesiz gerçekten uygulanıyor mu
  function exportLoopOn() {
    const f = exportFormat();
    return !!(cfg.export && cfg.export.loop) && (!f || f.kind !== 'sequence') && !(cfg.export && cfg.export.chapters);
  }

  // Sahnede açık bir Spout/Syphon girişi ya da web sayfası katmanı var mı
  function sceneHasLiveSource() {
    const S = window.SVSourceLayers;
    return !!(S && S.wanted(cfg).some((w) => w.active));
  }

  /* Seçili biçimin ana süreçten gelen tanımı; liste henüz gelmediyse null. */
  function exportFormat() {
    const id = (cfg.export && cfg.export.format) || 'mp4-h264';
    const list = (exportCaps && exportCaps.formats) || [];
    return list.find((f) => f.id === id) || null;
  }

  /* Biçim listesi bu makinede ÇALIŞANLARDAN oluşur. Liste gelmeden (ya da
     yoklama başarısızsa) yalnız MP4 sunulur; eski davranış. */
  function exportFormatOptions() {
    const list = ((exportCaps && exportCaps.formats) || []).filter((f) => f.available);
    if (!list.length) return [{ value: 'mp4-h264', label: 'MP4 — H.264 (her yerde oynar)' }];
    return list.map((f) => ({ value: f.id, label: f.label[0] }));
  }

  /* Kodlayıcı seçimi GPU/CPU olarak kalır; GPU satırı bu biçim için bu
     makinede çalışan donanım kodlayıcılarını adıyla söyler. */
  function exportEncoderOptions() {
    const f = exportFormat();
    const gpus = f ? f.encoders.filter((e) => e.gpu) : [];
    const cpu = f ? f.encoders.find((e) => !e.gpu) : null;
    const cpuLabel = cpu ? cpu.label : 'CPU';
    if (!gpus.length) {
      // GPU kodlayıcısı olan bir biçimde yokluğu söylenir; ProRes gibi yalnız CPU olanlarda değil
      return [{ value: 'cpu', label: f && f.gpuCapable ? cpuLabel + ' ' + tr('(GPU bulunamadı)') : cpuLabel }];
    }
    return [
      { value: 'gpu', label: 'GPU — ' + gpus.map((e) => e.label).join(' / ') + ' ' + tr('(çok hızlı)') },
      { value: 'cpu', label: cpuLabel + ' ' + tr('(en uyumlu, yavaş)') },
    ];
  }

  // --------------------------------------------------------------------------
  // "Varsayılandan farklı" tespiti
  // --------------------------------------------------------------------------
  /* Bu makinede kullanılamayan seçenekler açılışta zorlanır: Windows
     dışında sistemden çalan parça/kapak/logo okunamaz, dinamik tema ve söz
     takibi çalışmaz. Aynı düzeltme varsayılanlara
     da uygulanır (platformDefaults): yoksa temiz kurulumda Sahne 3, Çıkış 1
     "değiştirildi" rozeti çıkıyordu ve "Kategoriyi Sıfırla" sonrası değer
     yeniden zorlanınca rozet geri geliyordu. Değişiklik olduysa true. */
  function platformAdjust(c) {
    /* Kodlayıcı tercihi ZORLANMIYOR (#521): GPU kodlayıcısı yoksa ana
       süreç işi CPU'da koşuyor, seçim kutusu da bunu gösteriyor. Eskiden
       kayıtlı "gpu" açılışta "cpu"ya yazılıyordu ve bunun için panel her
       açılışta kodlayıcı yoklamasının bitmesini bekliyordu. */
    let platformTouched = false;
    if (!(window.SV_PLATFORM && window.SV_PLATFORM.isWindows)) {
      if (c.dynamicTheme && c.dynamicTheme.enabled) {
        c.dynamicTheme.enabled = false;
        platformTouched = true;
      }
      /* Web sürümü çalan parçayı içe aktarılan dosyanın etiketinden alıyor (SV_CAPS.nowPlayingFeed,
         yalnız web-host.js kuruyor): kayıtlı "sistemden" seçimleri ve söz takibi olduğu gibi kalıyor.
         Logo katmanının şarkı resmi de aynı beslemeden geliyor, o da olduğu gibi kalıyor. */
      const feed = !!(window.SV_CAPS && window.SV_CAPS.nowPlayingFeed === true);
      if (c.nowplaying && !feed) {
        if (c.nowplaying.source === 'system') { c.nowplaying.source = 'manual'; platformTouched = true; }
        if (c.nowplaying.coverSource !== 'manual') { c.nowplaying.coverSource = 'manual'; platformTouched = true; }
      }
      if (!feed && c.logo && c.logo.source && c.logo.source !== 'manual') {
        c.logo.source = 'manual';
        platformTouched = true;
      }
      if (!feed && c.text && c.text.nowSource === 'system') {
        c.text.nowSource = 'manual';
        platformTouched = true;
      }
      if (!feed && c.text && c.text.lyricsFollow) {
        c.text.lyricsFollow = false;
        platformTouched = true;
      }
      if (Array.isArray(c.layers)) {
        c.layers.forEach((l) => {
          if (!l || !l.settings) return;
          if (!feed && (l.kind === 'logo' || l.type === 'logoorb') && l.settings.logo && l.settings.logo.source && l.settings.logo.source !== 'manual') {
            l.settings.logo.source = 'manual';
            platformTouched = true;
          }
          if (!feed && l.settings.nowplaying && l.settings.nowplaying.coverSource !== 'manual') {
            l.settings.nowplaying.coverSource = 'manual';
            platformTouched = true;
          }
          const lt = l.settings.text;
          if (!feed && lt && lt.nowSource === 'system') { lt.nowSource = 'manual'; platformTouched = true; }
          if (!feed && lt && lt.lyricsFollow) { lt.lyricsFollow = false; platformTouched = true; }
        });
      }
    }
    return platformTouched;
  }
  let platformDefaults = null;
  function effectiveDefaults() {
    if (!platformDefaults) {
      platformDefaults = window.SV.clone(window.SV.DEFAULT_CONFIG);
      platformAdjust(platformDefaults);
      // Yeni kurulumun açılış hâliyle aynı olsun: katmanlar kartı rozet göstermesin
      if (window.SVLayers && window.SVLayers.ensureStack) window.SVLayers.ensureStack(platformDefaults);
    }
    return platformDefaults;
  }

  function defaultAt(path) {
    return getPath(effectiveDefaults(), path);
  }

  function isModified(path) {
    if (!path) return false;
    const cur = getPath(cfg, path);
    const def = defaultAt(path);
    if (def === undefined) return false;
    if (typeof cur === 'object' || typeof def === 'object') {
      return JSON.stringify(cur) !== JSON.stringify(def);
    }
    return cur !== def;
  }

  // Bir bölümdeki (kart) tüm ayar yolları — görünürlük koşullarından bağımsız
  /* Bir bölümün dokunduğu yapılandırma yolları.

     Bildirimsel kontroller yollarını kendileri taşıyor. Özel paneller
     (modülasyon, geçiş, haritalama, MilkDrop, kayıt, şablon, metin, 3B
     geometri, derin çözümleme, gruplar) kontrollerini kendi modüllerinde
     kuruyor ve buraya hiçbir yol bildirmiyorlardı; yol olmayınca da başlıkta
     ne değişiklik rozeti ne sıfırlama düğmesi çıkıyordu. Artık her bölüm
     kendi köklerini `roots` ile bildiriyor. */
  /* Kök bir düz nesneyse yaprak yollarına aç: roots: ['lighting'] tek
     birim sayılmasın, her değişen ayar rozette ayrı sayılsın. Dizi ve
     boş/harita nesneleri yaprak kalır. rootOmit ile kartta olmayan alanlar
     (WDL anahtarı, aygıt boyası) Genel Işık sayımından düşülür. */
  function expandRoot(rootPath) {
    const def = defaultAt(rootPath);
    if (def === undefined) return [];
    if (def === null || typeof def !== 'object') return [rootPath];
    if (Array.isArray(def)) return [rootPath];
    const keys = Object.keys(def);
    if (!keys.length) return [rootPath];
    const out = [];
    keys.forEach((k) => {
      const child = rootPath + '.' + k;
      const v = def[k];
      if (v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0) {
        expandRoot(child).forEach((p) => out.push(p));
      } else {
        out.push(child);
      }
    });
    return out;
  }

  function sectionPaths(sec) {
    const out = [];
    const omit = new Set(sec.rootOmit || []);
    const add = (p) => {
      if (!p || omit.has(p) || out.indexOf(p) >= 0) return;
      if (defaultAt(p) === undefined) return;
      out.push(p);
    };
    (sec.controls || []).forEach((c) => {
      if (c.path) add(c.path);
    });
    (sec.roots || []).forEach((r) => {
      expandRoot(r).forEach(add);
    });
    return out;
  }

  function sectionShowsResetChrome(sec) {
    /* hideCardReset: Hazır Şablonlar kartının rozeti ve sıfırla düğmesi
       gizli; neden şablonlar bölümünün tanımında. */
    return !(sec && sec.hideCardReset);
  }

  function countModified(paths) {
    return paths.filter(isModified).length;
  }

  function categoryModifiedCount(catId) {
    let n = 0;
    sectionSchema().forEach((sec) => {
      if (sec.category !== catId) return;
      if (sec.show && !sec.show()) return;
      if (!sectionShowsResetChrome(sec)) return;
      n += countModified(sectionPaths(sec));
    });
    return n;
  }

  // --------------------------------------------------------------------------
  // Sol kategori rayı
  // --------------------------------------------------------------------------
  /* SEKMELER VE AĞAÇ YALNIZ DEĞİŞİNCE KURULUYOR (#905). renderNav her push'ta (ayar işaretleri)
     çağrılıyor. Sayfa sekmeleri üst çubukta: her seferinde baştan kurulmaları üst çubuğu
     sığdırma ölçümünü tetikliyordu (topbar-fit, düzey başına bir zorunlu yerleşim). Ölçüldü:
     opaklık sürüklerken 6 sn'lik panel profilinde 2 sn bu ölçümde. İçerik imzası aynıysa
     dokunulmuyor. */
  let navTabsSig = '';
  let navRailSig = '';
  function renderNav() {
    const tabs = $('pageTabs');
    const tabCats = CATEGORIES.filter((c) => !c.setup && !categoryCapHidden(c.id));
    const tabsSig = activeCategory + '|' + tabCats.map((c) => c.id + ':' + tr(c.title) + ':' + tr(c.desc) + ':' + (c.adv ? 1 : 0)).join('|');
    if (tabs && (tabsSig !== navTabsSig || tabs.childElementCount !== tabCats.length)) {
      navTabsSig = tabsSig;
      tabs.replaceChildren(...tabCats.map((cat) => {
        return el('button', {
          class: 'nav-item' + (cat.id === activeCategory ? ' on' : '') + (cat.adv ? ' sv-adv' : ''), type: 'button', role: 'tab',
          // Otomasyon kartı/kategoriyi sıraya göre değil kimliğe göre bulsun
          'data-cat': cat.id, title: tr(cat.desc), onclick: () => setCategory(cat.id),
        }, [el('span', { icon: cat.icon }), el('span', { class: 'nav-label', text: tr(cat.title) })]);
      }));
    }
    const serviceRunning = (id) => {
      const c = cfg.control || {};
      if (id === 'lighting') return !!(cfg.lighting && cfg.lighting.enabled);
      if (id === 'openrgb') return !!(cfg.openrgb && cfg.openrgb.enabled);
      if (id === 'artnet') return !!(cfg.artnet && cfg.artnet.enabled);
      if (id === 'sacn') return !!(cfg.sacn && cfg.sacn.enabled);
      if (id === 'wled') return !!(cfg.wled && cfg.wled.enabled);
      if (id === 'wledSync') return !!(cfg.wledSync && cfg.wledSync.enabled);
      if (id === 'midi') return !!(c.midi && c.midi.enabled);
      if (id === 'osc') return !!(c.osc && c.osc.enabled);
      if (id === 'oscOut') return !!(c.oscOut && c.oscOut.enabled);
      if (id === 'gamepad') return !!(c.gamepad && c.gamepad.enabled);
      if (id === 'artnetIn') return !!(c.artnet && c.artnet.enabled);
      if (id === 'mtc') return !!(c.mtc && c.mtc.enabled);
      if (id === 'mcp') return !!(cfg.mcp && cfg.mcp.enabled);
      if (id === 'mqtt') return !!(cfg.mqtt && cfg.mqtt.enabled);
      return false;
    };
    // Kurulum ağacı yalnız o sayfada görünüyor; başka sayfada şemayı boşuna kurmuyor
    if (pageOf(activeCategory) !== 'setup' && !(window.api && window.api.allSections)) { navRailSig = ''; return; }
    const rail = $('navRail');
    // Önce model: ağaçta görünen her şey (ad, açık mı, çalışıyor mu, rozet); imza aynıysa dokunma
    const schema = sectionSchema();
    const model = [];
    CATEGORIES.filter((c) => c.setup).forEach((cat) => {
      const secs = schema.filter((s) => s.category === cat.id && (!s.show || s.show()));
      if (!secs.length) return;
      const open = cat.id === activeCategory;
      const counts = secs.map((s) => (sectionShowsResetChrome(s) ? countModified(sectionPaths(s)) : 0));
      const running = secs.map((s) => serviceRunning(s.id));
      model.push({ cat, secs, open, counts, running, total: counts.reduce((a, n) => a + n, 0), want: open ? selectedSection(cat.id) : '' });
    });
    const railSig = tr('Kurulum') + '|' + model.map((m) => [m.cat.id, tr(m.cat.title), m.open ? 1 : 0, m.total, m.want,
      m.secs.map((s, i) => s.id + ':' + tr(s.title) + ':' + m.counts[i] + ':' + (m.running[i] ? 1 : 0)).join(',')].join(';')).join('|');
    if (railSig === navRailSig && rail.childElementCount) return;
    navRailSig = railSig;
    const top = rail.scrollTop;
    rail.innerHTML = '';
    rail.appendChild(el('div', { class: 'sv-tree-head', text: tr('Kurulum') }));
    model.forEach(({ cat, secs, open, counts, total }) => {
      rail.appendChild(el('button', { class: 'sv-tree-group' + (open ? ' open' : ''), type: 'button', 'data-cat': cat.id, title: tr(cat.desc), 'aria-expanded': open ? 'true' : 'false', onclick: () => setCategory(cat.id) }, [
        el('span', { icon: cat.icon }), el('span', { class: 'sv-tree-name', text: tr(cat.title) }),
        !open && secs.some((s) => serviceRunning(s.id)) ? el('span', { class: 'sv-led on', title: tr('Çalışıyor') }) : null,
        !open && total > 0 ? el('span', { class: 'sv-badge', text: String(total), title: tr('Varsayılandan farklı ayar sayısı') }) : null,
        el('span', { class: 'sv-caret', icon: 'chevron-down' }),
      ]));
      // Öz test bütün bölümleri sırayla geziyor: orada ağaç açık kalıyor
      if (!open && !(window.api && window.api.allSections)) return;
      const want = open ? (secs.find((s) => s.id === selectedSection(cat.id)) || secs[0]) : null;
      secs.forEach((s, i) => {
        const n = counts[i];
        rail.appendChild(el('button', {
          class: 'nav-item sv-tree-item' + (s === want ? ' on' : ''), type: 'button', 'data-cat': cat.id, 'data-sec': s.id,
          title: tr(s.desc || cat.desc), onclick: () => setSection(s.id),
        }, [el('span', { class: 'nav-label', text: tr(s.title) }),
          serviceRunning(s.id) ? el('span', { class: 'sv-led on', title: tr('Çalışıyor') }) : null,
          n > 0 ? el('span', { class: 'sv-badge', text: String(n), title: tr('Varsayılandan farklı ayar sayısı') }) : null]));
      });
      if (total > 0) rail.appendChild(categoryResetRow(cat.id));
    });
    rail.scrollTop = top;
  }

  /* Üst çubuk ve görüntü üstündeki canlı değerler: ~30 Hz mesajla. */
  let hudBeatIdx = 0;
  let hudBass = 0;
  function paintLiveHud(d) {
    const pct = (v) => Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 100) + '%';
    for (const id of ['chipL', 'hudL']) { const n = $(id); if (n) n.style.setProperty('--v', pct(d.level)); }
    for (const id of ['chipB', 'hudB']) { const n = $(id); if (n) n.style.setProperty('--v', pct(d.bass)); }
    const f = $('hudFps');
    /* fps alanı olmayan ölçü iletisi (web sürümünde sesten gelen seviye) yazıyı silmesin: önizlemenin
       kendi sayacı (scene-shell hudTick) yarım saniyede bir yazıyor, ikisi sırayla yazınca fps bir
       görünüp bir kayboluyordu. */
    if (f && 'fps' in d) { const t = Number.isFinite(d.fps) ? Math.round(d.fps) + ' fps' : ''; if (f.textContent !== t) f.textContent = t; }
    const tp = window.SVAutoVJ && window.SVAutoVJ.tempoOf ? window.SVAutoVJ.tempoOf() : null;
    const bpm = tp && tp.bpm;
    const b = $('hudBpm');
    if (b) { const t = bpm ? Math.round(bpm) + ' BPM' : ''; if (b.textContent !== t) b.textContent = t; }
    const bass = Number(d.bass) || 0;
    if (bass > 0.6 && hudBass <= 0.6) {
      hudBeatIdx = (hudBeatIdx + 1) % 4;
      const dots = $('hudBeat');
      if (dots) for (let i = 0; i < dots.children.length; i++) dots.children[i].classList.toggle('on', i === hudBeatIdx);
    }
    hudBass = bass;
  }

  // Sayfa: üst kapsüldeki kategori ya da Kurulum altındakiler
  function pageOf(id) {
    const cat = CATEGORIES.find((c) => c.id === id);
    return cat && cat.setup ? 'setup' : id;
  }

  function setCategory(id) {
    if (activeCategory === id) return;
    saveCategoryScroll(activeCategory);
    activeCategory = id;
    localStorage.setItem('sv-category', id);
    pendingCategoryScrollId = id;
    render();
    // Önizleme kipinde Canlı sayfası Program'ı, diğerleri taslağı gösterir: sayfa değişince yenile
    if (draftOn()) previewConfig(true);
    if (window.SVUndoScope) window.SVUndoScope.paint(); // geri al kapsamı sayfayla değişir (#1170)
  }

  // --------------------------------------------------------------------------
  // Render — yalnızca seçili kategorinin kartları
  // --------------------------------------------------------------------------
  /* Per-category #sections scroll while Admin is open (not persisted to disk). */
  const categoryScrollById = new Map();
  let pendingCategoryScrollId = null;

  /* Odak, silinecek bir kontrolün üstündeyken tarayıcı kaydırmayı başa
     alır ve bir sonraki karede eski yerine döner. Kullanıcı o gidiş-gelişi
     görür. Odak, çocuklar silinmeden kaydırıcıda kalır. */
  function holdSectionsFocus(root) {
    const ae = document.activeElement;
    if (!ae || ae === root || !root.contains(ae)) return;
    try { root.focus({ preventScroll: true }); } catch (e) { /* odak verilemez */ }
  }

  let sectionsScrollWant = 0;
  /* Son etkileşilen kutu. Kullanıcı başka yere kaydırınca görüşün
     dışındaysa artık onu değil, ekranda duran kartı izleriz. */
  let pinnedNode = null;

  function nudgeScroll(root, el, beforeTop) {
    if (!root || beforeTop == null || !el || !el.getBoundingClientRect) return;
    const d = el.getBoundingClientRect().top - beforeTop;
    if (d > 0.5 || d < -0.5) root.scrollTop += d;
  }

  function inScrollerView(root, el) {
    if (!root.getBoundingClientRect || !el.getBoundingClientRect) return true;
    const view = root.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return r.bottom > view.top + 1 && r.top < view.bottom - 1;
  }

  function topVisibleNode(root) {
    if (!root.querySelectorAll || !root.getBoundingClientRect) return null;
    const view = root.getBoundingClientRect();
    const nodes = root.querySelectorAll('.card, .layer');
    let best = null;
    let bestTop = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.getBoundingClientRect) continue;
      const r = n.getBoundingClientRect();
      if (r.bottom <= view.top + 1 || r.top >= view.bottom - 1) continue;
      if (r.top < bestTop) { bestTop = r.top; best = n; }
    }
    return best;
  }

  /* Son dokunulan öğe (fare ya da klavye). Odak her zaman ona geçmiyor:
     anahtar etiketi, segment düğmesi veya bir sekme tıklanınca
     document.activeElement panelin dışında kalabiliyor. Yeniden çizimde
     tıklanan kutuyu yerinde tutan bilgi buradan gelir (#695). */
  let lastTouch = null;
  function noteTouch(e) { lastTouch = e && e.target; }

  /* Kullanıcının o an etkileştiği kutu: önce odak, yoksa son dokunuş.
     inView: görüşün dışında kalan kutu izlenmez (kayma düzeltmesi için).
     Yeniden çizimde görüş dışındaki kutu da tutulabilir; ekranla arası
     aynı kalır. */
  function touchedBox(root, inView) {
    if (!root || !root.contains) return null;
    const ok = (box) => box && (!inView || inScrollerView(root, box));
    const ae = document.activeElement;
    if (ae && ae !== root && root.contains(ae)) {
      const box = anchorBoxOf(ae);
      if (ok(box)) return box;
    }
    if (lastTouch && lastTouch.isConnected !== false && root.contains(lastTouch)) {
      const box = anchorBoxOf(lastTouch);
      if (ok(box)) return box;
    }
    return null;
  }

  /* Etkileşim yoksa (arka plandan gelen yeniden çizim) ekranın üstünde
     tamamen görünen ilk kutu tutulur; sayfa olduğu yerde kalır. */
  function topVisibleBox(root) {
    if (!root.querySelectorAll || !root.getBoundingClientRect) return null;
    const view = root.getBoundingClientRect();
    const nodes = root.querySelectorAll('.ctrl, .layer-tab, .fold-head, .layer-name');
    for (let i = 0; i < nodes.length; i++) {
      const r = nodes[i].getBoundingClientRect();
      if (r.height > 0 && r.top >= view.top && r.top < view.bottom - 1) return nodes[i];
    }
    return null;
  }

  /* İzlenen kutu: odaktaki ya da son dokunulan kontrol, yoksa az önceki
     etkileşim, o da görüşten çıktıysa ekranın üstünde duran kart. */
  function pinElement(root) {
    if (!root) return null;
    const touched = touchedBox(root, true);
    if (touched) return touched;
    if (pinnedNode && pinnedNode.isConnected !== false && root.contains && root.contains(pinnedNode)
      && inScrollerView(root, pinnedNode)) return pinnedNode;
    return topVisibleNode(root);
  }

  /* Sıfırlama düğmesi gizlenince tarayıcı odaklı öğeyi kaybedip
     kaydırmayı başa alır. Odak önce kutunun içindeki alana verilir. */
  function parkResetFocus(root) {
    const ae = document.activeElement;
    if (!ae || !ae.classList || !ae.classList.contains('ctrl-reset') || !root.contains(ae)) return;
    const ctrl = ae.closest ? ae.closest('.ctrl') : null;
    const stay = ctrl && ctrl.querySelector ? ctrl.querySelector('input, select, textarea') : null;
    try { (stay || root).focus({ preventScroll: true }); } catch (e) { /* odak verilemez */ }
  }

  function applySectionsScroll(root, prevScroll) {
    if (!root || !root.isConnected) return;
    const want = prevScroll == null ? sectionsScrollWant : prevScroll;
    const max = Math.max(0, root.scrollHeight - root.clientHeight);
    const next = Math.min(want, max);
    if (root.scrollTop !== next) root.scrollTop = next;
  }

  function saveCategoryScroll(catId) {
    const root = $('sections');
    if (!root || !catId) return;
    categoryScrollById.set(catId, root.scrollTop);
  }

  /* Etiket metninin kendisi. Sıfırlama düğmesi etiketin içinde; onun
     metni eşleşmeyi kaçırıp katman başlığına zıplatıyordu. */
  function boxLabel(node) {
    if (!node) return '';
    const lbl = (node.classList && node.classList.contains('ctrl') && node.querySelector)
      ? node.querySelector('.lbl') : null;
    const src = lbl || node;
    let text = '';
    const kids = src.childNodes ? [...src.childNodes] : [];
    for (const n of kids) {
      if (n.nodeType === 3) text += n.nodeValue || '';
    }
    if (!text.trim() && src.querySelector) {
      const spans = src.querySelectorAll ? src.querySelectorAll('span') : [];
      for (const s of spans) {
        if (s.classList && s.classList.contains('fold-caret')) continue;
        if (s.textContent) { text = s.textContent; break; }
      }
    }
    if (!text.trim() && src.textContent) text = src.textContent;
    return text.replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function anchorBoxOf(el) {
    if (!el || !el.closest) return null;
    return el.closest('.ctrl, .layer-tab, .fold-head, .layer-name');
  }

  function layerOf(el) {
    return (el && el.closest) ? el.closest('.layer') : null;
  }

  function tabKeyOf(node) {
    if (!node || !node.classList) return '';
    if (node.classList.contains('layer-tab')) return node.getAttribute('data-k') || '';
    const pane = node.closest ? node.closest('.layer-pane') : null;
    if (!pane || !pane.parentElement || !pane.parentElement.querySelector) return '';
    const active = pane.parentElement.querySelector('.layer-tab.active');
    return active ? (active.getAttribute('data-k') || '') : '';
  }

  function foldKeyOf(node) {
    if (!node || !node.classList) return '';
    const fold = node.classList.contains('fold-head')
      ? node.parentElement
      : (node.closest ? node.closest('.fold') : null);
    if (!fold || !fold.querySelector) return '';
    const head = fold.querySelector('.fold-head') || node;
    const stable = head.getAttribute && (head.getAttribute('data-anchor') || head.getAttribute('data-path'));
    return stable || boxLabel(head);
  }

  function anchorIdentity(box) {
    const kind = box.classList.contains('layer-tab') ? 'tab'
      : box.classList.contains('fold-head') ? 'fold'
      : box.classList.contains('layer-name') ? 'name' : 'ctrl';
    /* Görünen yazı çeviriden sonra değişir. Eşleşme yol ya da kaynak
       etiketindedir; yoksa ekrandaki metne düşülür. */
    const stable = box.getAttribute && (box.getAttribute('data-path') || box.getAttribute('data-anchor'));
    const label = stable || boxLabel(box);
    return {
      kind,
      label,
      tabKey: tabKeyOf(box),
      fold: kind === 'fold' ? label : foldKeyOf(box),
    };
  }

  function sameIdentity(a, b) {
    return a.kind === b.kind && a.label === b.label && a.tabKey === b.tabKey && a.fold === b.fold;
  }

  /* Etkileşilen kutunun ekrandaki yeri. Kaydırıcı veya seçim kutusu
     etiketin altında; etikete hizalamak her tıklamada sayfayı kaydırıyordu.
     Aynı yazı birden fazla kutuda geçebiliyor (gövde ve sekme). Sekme,
     katlanır başlık ve sıra onları ayırır. */
  function sectionAnchor(root) {
    if (!root) return null;
    const box = touchedBox(root) || topVisibleBox(root);
    if (!box || !box.classList || !box.getBoundingClientRect) return null;
    const id = anchorIdentity(box);
    if (!id.label) return null;
    const layer = layerOf(box);
    const nameEl = layer && layer.querySelector ? layer.querySelector('.layer-name b') : null;
    const layerId = layer && layer.getAttribute ? (layer.getAttribute('data-id') || '') : '';
    const host = layer || root;
    const boxes = host.querySelectorAll ? [...host.querySelectorAll('.ctrl, .layer-tab, .fold-head, .layer-name')] : [];
    let nth = 0;
    for (const n of boxes) {
      if (n === box) break;
      if (n.classList && sameIdentity(anchorIdentity(n), id)) nth++;
    }
    return {
      layerId,
      layer: nameEl && nameEl.textContent ? nameEl.textContent : '',
      kind: id.kind,
      label: id.label,
      tabKey: id.tabKey,
      fold: id.fold,
      nth,
      top: box.getBoundingClientRect().top,
    };
  }

  function findAnchorNode(root, anchor) {
    if (!anchor || !anchor.label || !root.querySelectorAll) return null;
    let host = root;
    if (anchor.layerId) {
      host = null;
      const layers = root.querySelectorAll('.layer');
      for (let i = 0; i < layers.length; i++) {
        const n = layers[i];
        if (n.getAttribute && n.getAttribute('data-id') === anchor.layerId) { host = n; break; }
      }
      if (!host) return null;
    } else if (anchor.layer) {
      host = null;
      for (const n of root.querySelectorAll('.layer')) {
        const b = n.querySelector && n.querySelector('.layer-name b');
        if (b && b.textContent === anchor.layer) { host = n; break; }
      }
      if (!host) return null;
    }
    const boxes = [...host.querySelectorAll('.ctrl, .layer-tab, .fold-head, .layer-name')];
    const hits = [];
    for (const n of boxes) {
      if (!n.classList) continue;
      const id = anchorIdentity(n);
      if (sameIdentity(id, anchor)) hits.push(n);
    }
    if (hits.length) return hits[Math.min(anchor.nth || 0, hits.length - 1)];
    if (anchor.tabKey) {
      for (const n of host.querySelectorAll('.layer-tab')) {
        if (n.getAttribute && n.getAttribute('data-k') === anchor.tabKey) return n;
      }
    }
    if (anchor.fold) {
      for (const n of host.querySelectorAll('.fold-head')) {
        if (boxLabel(n) === anchor.fold) return n;
      }
    }
    if (anchor.layer && host.querySelector) return host.querySelector('.layer-name');
    return null;
  }

  /* Tek hedef. Önce eski pikseli yazıp sonra kutuyu aramak, aradaki
     konumu bir kare gösteriyordu. */
  function anchoredScroll(root, anchor, prevScroll) {
    const max = Math.max(0, root.scrollHeight - root.clientHeight);
    const found = anchor ? findAnchorNode(root, anchor) : null;
    if (!found || !found.getBoundingClientRect) return Math.min(Math.max(0, prevScroll || 0), max);
    const next = root.scrollTop + (found.getBoundingClientRect().top - anchor.top);
    return Math.min(Math.max(0, next), max);
  }

  /* Açık alt sekmenin kendi kaydırması. Sayfa yeniden kurulunca sıfırlanırsa
     kontrol yukarı ışınlanır. Katman kimliği, aynı adlı ikinci katmanı ayırır. */
  function captureLayerPaneScroll(root) {
    const map = new Map();
    if (!root || !root.querySelectorAll) return map;
    const panes = root.querySelectorAll('.layer-pane.open');
    for (let i = 0; i < panes.length; i++) {
      const pane = panes[i];
      const layer = pane.closest ? pane.closest('.layer') : null;
      const id = layer && layer.getAttribute ? layer.getAttribute('data-id') : '';
      if (id) map.set(id, pane.scrollTop || 0);
    }
    return map;
  }

  function restoreLayerPaneScroll(root, map) {
    if (!root || !map || !map.size || !root.querySelectorAll) return;
    const panes = root.querySelectorAll('.layer-pane.open');
    for (let i = 0; i < panes.length; i++) {
      const pane = panes[i];
      const layer = pane.closest ? pane.closest('.layer') : null;
      const id = layer && layer.getAttribute ? layer.getAttribute('data-id') : '';
      if (!id || !map.has(id)) continue;
      const max = Math.max(0, (pane.scrollHeight || 0) - (pane.clientHeight || 0));
      const next = Math.min(map.get(id), max);
      if (pane.scrollTop !== next) pane.scrollTop = next;
    }
  }

  /* Arka plandan gelen yeniden çizim (MCP, preset değişikliği, söz
     kitaplığı, ışık aygıtları, uzaktan kumanda).

     Bunlar doğrudan render() çağırıyordu: kullanıcı bir kaydırıcıyı
     sürüklerken bile bütün kategori baştan kuruluyor, kaydırıcı imlecin
     altından sökülüyordu. Şimdi:
       - yalnız ilgili kategori açıksa çizilir (cats verilmişse); başka
         kategoriye geçince zaten baştan çizilir,
       - aynı karedeki istekler tek çizime iner,
       - fare paneldeyken basılıysa bırakılana kadar beklenir. */
  /* Preset listesini gösteren kategoriler: MilkDrop ve özel mod seçici
     (Sahne), Studio, Kitaplık, Clip Deck ve Otomatik VJ (Kontrol). */
  const PRESET_CATS = ['scene', 'studio', 'library', 'control'];
  const MCP_PRESET_POLL_MS = 3000;
  let renderWanted = false;
  let renderRaf = 0;
  let pointerHeld = false;
  /* Açılır liste ya da renk seçici açılınca pointerup sayfaya hiç
     gelmeyebilir; basılı bayrağı takılı kalırsa arka plan çizimleri bir
     sonraki tıklamaya kadar bekler. change/focusout da bırakır, en geç
     HOLD_MAX_MS sonra bayrak kendiliğinden düşer. */
  const HOLD_MAX_MS = 8000;
  let holdTimer = 0;
  function holdPointer() {
    pointerHeld = true;
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = setTimeout(releasePointer, HOLD_MAX_MS);
  }
  function scheduleRender(cats) {
    if (Array.isArray(cats) && cats.indexOf(activeCategory) < 0) return;
    renderWanted = true;
    if (pointerHeld || renderRaf) return;
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0;
      if (!renderWanted || pointerHeld) return;
      renderWanted = false;
      render();
      /* Paneller çizerken cfg'yi tamamlayabiliyor (katman listesi gibi);
         önizleme son hâli görsün. */
      previewConfig();
    });
  }
  function releasePointer() {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = 0; }
    if (!pointerHeld) return;
    pointerHeld = false;
    if (renderWanted) scheduleRender();
  }

  /* Ayardaki tema her çizimde uygulanır: MCP, yedekten dönüş ve sıfırlama
     cfg'yi değiştirip render() çağırıyor (#770). */
  function syncUiTheme() {
    if (!window.SVUiTheme || !window.SVUiThemes) return;
    const id = window.SVUiThemes.normalizeId(cfg && cfg.ui && cfg.ui.theme);
    if (window.SVUiTheme.choice() !== id) window.SVUiTheme.set(id);
    window.SVUiTheme.setReduceMotion(!!(cfg && cfg.ui && cfg.ui.reduceMotion === true));
  }
  /* "Cihaz varsayılanı" seçiliyken sistem açık/koyu değişince Ayarlar'daki
     "cihazınız şu an …" notu da güncellensin. */
  if (window.SVUiTheme) {
    window.SVUiTheme.onChange(() => { if (activeCategory === 'settings') scheduleRender(); });
  }

  let compactPresets = false;
  /* render() de önizlemeye yapılandırma veriyor, push da: ikisi bir arada 11 ms'lik birleştirmeyi iki
     kez yapıyordu. */
  let previewFromPush = false;
  function noteTimelineLiveEdit() {
    try {
      const tp = window.SVTimelinePanel;
      if (tp && typeof tp.noteLiveEdit === 'function') tp.noteLiveEdit();
    } catch (_) { /* yoksay */ }
  }

  function applyAll() {
    previewFromPush = true;
    try { render(); } finally { previewFromPush = false; }
    marksFresh = true;
    try { push(true); } finally { marksFresh = false; }
    /* Katman / şablon / MilkDrop elle düzenlemesi: çizelge klibi üstüne
       yazmasın (önizleme ile açık çıkış bir geride kalmasın). */
    noteTimelineLiveEdit();
  }
  function render() {
    renderWanted = false;
    syncUiTheme();
    if (window.SVTimelineTarget) setTimeout(() => window.SVTimelineTarget.refresh(), 0);
    const page = pageOf(activeCategory);
    document.body.setAttribute('data-page', page);
    // Ayarlar sayfasında boş grup gizleme kapalı (kullanıcı isteği, #957): kendi başlıklarıyla kalır
    document.body.toggleAttribute('data-sv-keep-groups', activeCategory === 'settings');
    document.body.classList.toggle('sv-simple-on', simpleOn);
    if (window.SVSceneShell) window.SVSceneShell.placeStage(page);
    /* Görünmeyen sayfanın kartları belgede kalmasın: aynı kimlikler iki kez olur, durum satırları
       ve canlı adlar eski kopyaya yazılırdı. */
    if (page !== 'live' && $('svLive')) $('svLive').replaceChildren();
    if (page !== 'scene') for (const id of ['svLayers', 'svInspector', 'svShelf']) { if ($(id)) $(id).replaceChildren(); }
    if ((page === 'scene' || page === 'live') && $('sections')) $('sections').replaceChildren();
    if ((page === 'scene' || page === 'live') && window.SVSceneShell) {
      if (!previewFromPush) previewConfig();
      renderNav();
      if (page === 'scene') window.SVSceneShell.paint();
      else if (window.SVLiveShell) window.SVLiveShell.paint();
      return;
    }
    const root = $('sections');
    const paneScroll = captureLayerPaneScroll(root);
    /* Kategori değişirken eski sayfanın kutusu yeni sayfada aranmaz: aynı
       adlı bir kontrol başka kategoride de olabilir. Orada kayıtlı konum
       geçerli. */
    const switching = pendingCategoryScrollId === activeCategory;
    const anchor = switching ? null : sectionAnchor(root);
    let prevScroll;
    if (switching) {
      prevScroll = categoryScrollById.has(activeCategory)
        ? categoryScrollById.get(activeCategory)
        : 0;
      pendingCategoryScrollId = null;
    } else {
      prevScroll = root.scrollTop;
    }
    /* Tema kartı odaktayken yeniden çizim kartı siler; odak kaybolup ok
       tuşları işlemez olurdu. Hangi kart olduğunu not et, çizimden sonra
       yeni karta geri ver. */
    const aeTheme = document.activeElement;
    const themeFocus = aeTheme && aeTheme !== root && root.contains(aeTheme) && aeTheme.classList
      && aeTheme.classList.contains('ui-theme-opt') ? aeTheme.dataset.theme : null;
    holdSectionsFocus(root);
    if (!previewFromPush) previewConfig();
    root.innerHTML = '';

    const cat = CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[0];
    $('catTitle').textContent = tr(cat.title);
    $('catDesc').textContent = tr(cat.desc);

    const sections = sectionSchema().filter((s) => s.category === cat.id && (!s.show || s.show()));
    const shown = paintSectionNav(cat, sections);
    root.classList.toggle('single', shown.length === 1 || shown.every((s) => s.wide));
    if ($('svOutBelow')) $('svOutBelow').replaceChildren();
    /* Tek bölümlü sayfada başlık bölümün kendisi; kartta ikinci kez yazılmıyor. */
    const single = SECTION_PAGES[cat.id] && shown.length === 1 && !(window.api && window.api.allSections);
    document.body.toggleAttribute('data-single', !!single);
    document.body.toggleAttribute('data-wide', !!(single && WIDE_SECTIONS.includes(shown[0].id)));
    document.body.toggleAttribute('data-gen', !!(single && GEN_SECTIONS.includes(shown[0].id)));
    if (single) {
      document.body.setAttribute('data-sec', shown[0].id);
      $('catTitle').textContent = tr(shown[0].title);
      $('catDesc').textContent = tr(shown[0].desc || cat.desc);
    } else {
      document.body.removeAttribute('data-sec');
    }
    if (window.SVSceneShell) window.SVSceneShell.placeStage(page);

    // Sıfırlanacak bir şey yoksa (ör. Kitaplık) düğme boşuna durmasın
    const resettable = sections.some((s) => sectionShowsResetChrome(s) && countModified(sectionPaths(s)) > 0);
    $('catResetBtn').classList.toggle('hidden', !resettable || !!single);

    /* Bir bölümün hatası yalnız o kartı düşürür: eskiden döngü kesiliyor,
       altındaki bölümler ve düzen hiç çizilmiyordu. */
    shown.forEach((sec) => {
      let card;
      try {
        card = buildCard(sec);
      } catch (e) {
        console.error('Bölüm çizilemedi:', sec.id, e);
        card = brokenCard(sec);
      }
      if (card) root.appendChild(card);
    });

    /* Çıktı'da kuyruk önizlemenin altında: kartın değil işin kendisine ait, form uzayınca da görünüyor. */
    if (page === 'output' && $('svOutBelow')) {
      const q = root.querySelector('.sv-queue-box');
      if (q) $('svOutBelow').appendChild(el('section', { class: 'sv-card sv-queue-card' }, [q]));
    }
    /* Tek bölümlü sayfada kartın sıfırlama rozeti sayfa başlığında: formun üstünde ayrı satır tutmuyor. */
    const headActs = $('svHeadActs');
    if (headActs) {
      headActs.replaceChildren();
      const acts = single && (page === 'setup' || page === 'output') ? root.querySelector('.card > .card-head .ch-actions') : null;
      if (acts) headActs.appendChild(acts);
    }
    document.body.toggleAttribute('data-roomy', !!single && page === 'setup' && root.querySelectorAll('.card > .group').length > 1);
    clampNotes(root);
    renderNav();
    /* Konum bu görevde, boy ölçülüp ızgara oturduktan sonra yazılır.
       Sonraki karede ikinci bir atama, kullanıcının gördüğü gidiş-gelişti. */
    sectionsScrollWant = prevScroll;
    layoutCards(root);
    restoreLayerPaneScroll(root, paneScroll);
    void root.offsetHeight;
    const widthBeforeScroll = root.clientWidth;
    applySectionsScroll(root, anchoredScroll(root, anchor, prevScroll));
    if (root.clientWidth !== widthBeforeScroll) {
      layoutCards(root, root._svCards);
      applySectionsScroll(root, anchoredScroll(root, anchor, prevScroll));
    }
    sectionsScrollWant = root.scrollTop;
    pinnedNode = anchor ? findAnchorNode(root, anchor) : null;
    if (themeFocus) {
      const back = Array.from(root.querySelectorAll('.ui-theme-opt')).find((o) => o.dataset.theme === themeFocus);
      if (back) { try { back.focus({ preventScroll: true }); } catch (e) { /* odak verilemez */ } }
    }
    syncAppMeters(); // seçici sayfaya girdi ya da çıktı (#516)
  }

  /* SAYFA İÇİ BÖLÜMLER (#905). Çıktı'da solda liste, Stüdyo'da üstte sekme. Yalnız seçili kart
     çiziliyor: uzun kaydırma kalkıyor, gizli kartların zamanlayıcıları da çalışmıyor. Öz test
     bütün kartları tek sayfada tarıyor (`allSections`). */
  const SECTION_PAGES = {
    output: ['display', 'stream', 'textureShare', 'virtualCamera', 'record', 'export', 'flashGuard', 'outputLayout', 'mapping', 'aspect', 'power'],
    studio: ['studio', 'mdedit', 'scenegen', 'mdgen'],
    // Kurulum: bölümler ağaçta, şema sırasıyla
    audio: [], lighting: [], show: [], control: [], library: [], settings: [],
  };
  const STUDIO_TABS = { studio: 'Shader', mdedit: 'MilkDrop', scenegen: 'Sahne Üretici', mdgen: 'Preset Üretici' };
  // Kendi düzenleyicisi olan bölümler: önizleme yerine bütün genişliği kullanıyor
  const WIDE_SECTIONS = ['mapping', 'aspect'];
  /* Sonucu önizlemede görülen üreticiler: önizleme ortada büyük duruyor. */
  const GEN_SECTIONS = ['scenegen', 'mdgen'];
  const sectionKey = (catId) => 'sv-section-' + catId;
  function selectedSection(catId) {
    try { return localStorage.getItem(sectionKey(catId)); } catch { return null; }
  }
  function setSection(id) {
    const sec = sectionSchema().find((s) => s.id === id);
    if (!sec || !SECTION_PAGES[sec.category]) return;
    try { localStorage.setItem(sectionKey(sec.category), id); } catch { /* yalnız kolaylık */ }
    categoryScrollById.set(sec.category, 0);
    pendingCategoryScrollId = sec.category;
    if (sec.category === activeCategory) render();
    else setCategory(sec.category);
  }
  function paintSectionNav(cat, sections) {
    const host = $('svSecNav');
    const order = SECTION_PAGES[cat.id];
    if (!host) return sections;
    if (!order || (window.api && window.api.allSections)) {
      host.replaceChildren();
      return sections;
    }
    const rank = (s) => { const i = order.indexOf(s.id); return i < 0 ? order.length : i; };
    const sorted = sections.slice().sort((a, b) => rank(a) - rank(b));
    const want = selectedSection(cat.id);
    const sel = sorted.find((s) => s.id === want) || sorted[0];
    if (cat.setup) {
      host.replaceChildren();
      return sel ? [sel] : [];
    }
    if (cat.id === 'output') {
      paintOutputNav(host, sorted, sel);
      return sel ? [sel] : [];
    }
    host.replaceChildren(...sorted.map((s) => {
      const n = sectionShowsResetChrome(s) ? countModified(sectionPaths(s)) : 0;
      return el('button', {
        class: 'sv-secbtn' + (s === sel ? ' on' : ''), type: 'button', 'data-sec': s.id, icon: s.icon, text: tr(STUDIO_TABS[s.id] || s.title), title: tr(s.title),
        onclick: () => setSection(s.id),
      }, n ? [el('span', { class: 'sv-secmark', text: String(n) })] : []);
    }));
    return sel ? [sel] : [];
  }

  /* ÇIKTI LİSTESİ: görüntü nereye gidiyor? Canlı çıkışlar ve dosya profilleri aynı listede; profil
     seçmek ayarları dolduruyor, bir alan elle değişince liste "Özel"i gösteriyor. */
  const OUTPUT_GROUPS = [
    ['Canlı', ['display', 'stream', 'textureShare', 'virtualCamera', 'record']],
    ['Uyarlama', ['flashGuard', 'outputLayout', 'mapping', 'aspect', 'power']],
  ];
  function outputRunning(id) {
    if (id === 'stream') return !!(cfg.stream && cfg.stream.enabled);
    if (id === 'textureShare') return !!(cfg.textureShare && cfg.textureShare.enabled);
    if (id === 'virtualCamera') return !!(cfg.virtualCamera && cfg.virtualCamera.enabled);
    if (id === 'flashGuard') return !!(window.SVFlashGuardPanel && window.SVFlashGuardPanel.isOn());
    if (id === 'mapping') return !!(cfg.mapping && cfg.mapping.enabled);
    if (id === 'outputLayout') return !!(cfg.outputLayout && ((cfg.outputLayout.wall && cfg.outputLayout.wall.enabled) || Object.values(cfg.outputLayout.rotate || {}).some((v) => Number(v))));
    return false;
  }
  function destRow(text, sub, ico, on, onclick, attrs, running) {
    return el('button', Object.assign({ class: 'sv-dest' + (on ? ' on' : ''), type: 'button', title: text, onclick }, attrs), [
      el('span', { class: 'sv-dest-ico' }, [ico]),
      el('span', { class: 'sv-dest-txt' }, [el('b', { text }), sub ? el('small', { text: sub }) : null]),
      running ? el('span', { class: 'sv-led on', title: tr('Çalışıyor') }) : null,
    ]);
  }
  function ratioGlyph(res) {
    const FX = window.SVExportFormats;
    const r = FX && FX.RESOLUTIONS ? FX.RESOLUTIONS[res] : null;
    const w = r ? r[0] : 16;
    const h = r ? r[1] : 9;
    const s = 22 / Math.max(w, h);
    const g = el('span', { class: 'sv-dest-ratio' });
    g.style.width = Math.round(w * s) + 'px';
    g.style.height = Math.round(h * s) + 'px';
    return g;
  }
  function paintOutputNav(host, sorted, sel) {
    const FX = window.SVExportFormats;
    const nodes = [];
    const rowFor = (s) => destRow(tr(s.title), '', el('span', { icon: s.icon }), s === sel, () => setSection(s.id), { 'data-sec': s.id }, outputRunning(s.id));
    const byId = (id) => sorted.find((s) => s.id === id);
    nodes.push(el('div', { class: 'sv-dest-group', text: tr('Canlı') }));
    OUTPUT_GROUPS[0][1].map(byId).filter(Boolean).forEach((s) => nodes.push(rowFor(s)));
    const exp = byId('export');
    if (exp && FX) {
      nodes.push(el('div', { class: 'sv-dest-group', text: tr('Dosyaya') }));
      const cur = FX.matchProfile(cfg.export);
      const lang = window.SVI18n && window.SVI18n.locale === 'en' ? 1 : 0;
      exportProfileOptions().forEach((o) => {
        const p = FX.profile(o.value);
        const on = exp === sel && cur === o.value;
        const go = () => {
          if (p) cfg.export = FX.applyProfile(cfg.export, o.value);
          setSection('export');
          if (p) { render(); push(true); }
        };
        const fmt = p ? FX.format(p.set.format) : null;
        const sub = p
          ? [(p.set.resolution || '').replace(/^(\d+x\d+)$/, (m) => m.replace('x', '×')), p.set.fps + ' fps', fmt ? String(fmt.label[lang] || fmt.label[0]).split(' ')[0] : ''].filter(Boolean).join(' · ')
          : tr('Kendi ayarların');
        nodes.push(destRow(p ? String(p.label[lang]).split(' — ')[0] : tr(o.label), sub, p ? ratioGlyph(p.set.resolution) : el('span', { icon: 'sliders' }), on, go, { 'data-sec': p ? undefined : 'export', 'data-profile': o.value }));
      });
    }
    nodes.push(el('div', { class: 'sv-dest-group', text: tr('Uyarlama') }));
    OUTPUT_GROUPS[1][1].map(byId).filter(Boolean).forEach((s) => nodes.push(rowFor(s)));
    if (sorted.some((s) => sectionShowsResetChrome(s) && countModified(sectionPaths(s)) > 0)) nodes.push(categoryResetRow('output'));
    host.replaceChildren(...nodes);
  }

  /* KART DÜZENİ (#622, #695).

     İlk düzen kartları satır satır diziyordu; kısa kartın altında büyük
     boşluk kalıyordu. #622 bunu 4 px satırlı bir masonry ızgarasıyla
     çözdü, ama o ızgarada kartın yeri boyundan hesaplanıyordu: bir kart
     açılıp kapanınca sonraki kartlar başka sütuna geçiyordu (bir katlanır
     başlık, öbür sütundaki kartı 916 px oynatıyordu). Küçülme bir sonraki
     tam çizime kadar uygulanmadığı için boşluk birden kapanıyordu.

     Şimdi kartlar sütunlara yerleştirilir ve sütunda kalır:
       - geniş kart kendi satırıdır;
       - aradaki yarım kartlar bir şerittir. Şeritte sütun sayısı pencereye
         göre hesaplanır, kart sayısından fazla olmaz (tek kart tam
         genişlik, iki kart yarım yarım);
       - kart sıraya göre o an en kısa sütuna konur ve bu sütun kategori
         ve sütun sayısı aynı kaldıkça hatırlanır. Kart büyüyüp küçülünce
         yalnız aynı sütunda altındaki kartlar kayar.
     Sütun sayısı değişince (pencere boyu) düzen yeniden kurulur. */
  const MIN_COL = 330; // px — eski ızgaranın minmax(330px, 1fr) değeri
  const COL_GAP = 14; // px — admin.css .sections / .sec-band gap
  const columnPlans = new Map(); // "kategori|sütun" -> Map(kart -> sütun)
  let sectionsRO = null;
  let sectionsCols = 0;

  function columnCount(root) {
    if (root.classList.contains('single')) return 1;
    const cs = getComputedStyle(root);
    const avail = root.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    return Math.max(1, Math.floor((avail + COL_GAP) / (MIN_COL + COL_GAP)));
  }

  function buildBand(cards, n, plan) {
    const cols = Math.max(1, Math.min(n, cards.length));
    const band = el('div', { class: 'sec-band' });
    band.style.setProperty('--cols', String(cols));
    const colEls = [];
    for (let i = 0; i < cols; i++) {
      const c = el('div', { class: 'sec-col' });
      colEls.push(c);
      band.appendChild(c);
    }
    return { band, colEls, cols, cards, plan };
  }

  /* Şerit sayfadayken doldurulur: en kısa sütun ölçülerek bulunur. */
  function fillBand(b) {
    for (const card of b.cards) {
      const id = card.getAttribute('data-card') || '';
      let col = b.plan.has(id) ? b.plan.get(id) : -1;
      if (!(col >= 0 && col < b.cols)) {
        col = 0;
        let best = Infinity;
        for (let i = 0; i < b.cols; i++) {
          const h = b.colEls[i].offsetHeight;
          if (h < best - 0.5) { best = h; col = i; }
        }
        b.plan.set(id, col);
      }
      b.colEls[col].appendChild(card);
    }
  }

  function layoutCards(root, given) {
    const cards = given || [...root.children].filter((c) => c.classList && c.classList.contains('card'));
    root._svCards = cards;
    const n = columnCount(root);
    sectionsCols = n;
    const key = activeCategory + '|' + n;
    if (!columnPlans.has(key)) columnPlans.set(key, new Map());
    const plan = columnPlans.get(key);
    root.textContent = '';
    const bands = [];
    let run = [];
    const flush = () => {
      if (!run.length) return;
      const b = buildBand(run, n, plan);
      root.appendChild(b.band);
      bands.push(b);
      run = [];
    };
    for (const c of cards) {
      if (n === 1 || c.classList.contains('wide')) { flush(); root.appendChild(c); }
      else run.push(c);
    }
    flush();
    bands.forEach(fillBand);
    watchSectionsWidth(root);
  }

  /* Sütun sayısı değişince aynı kart düğümleriyle düzeni yeniden kur.
     Ekranda duran kutu yerinde kalır. */
  function watchSectionsWidth(root) {
    if (sectionsRO || !window.ResizeObserver) return;
    sectionsRO = new ResizeObserver(() => {
      if (!root.isConnected || !root._svCards) return;
      if (columnCount(root) === sectionsCols) return;
      const pin = pinElement(root);
      const before = pin && pin.getBoundingClientRect ? pin.getBoundingClientRect().top : null;
      layoutCards(root, root._svCards);
      if (pin && pin.isConnected) nudgeScroll(root, pin, before);
    });
    sectionsRO.observe(root);
  }

  // Tek bir kart: başlık + gruplanmış kontroller (+ gelişmiş)
  function brokenCard(sec) {
    return el('div', { class: 'card' + (sec.wide ? ' wide' : ''), 'data-card': sec.id }, [
      el('div', { class: 'card-head' }, [
        el('span', { class: 'ico', icon: sec.icon }),
        el('div', { class: 'ch-main' }, [el('h3', { text: tr(sec.title) })]),
      ]),
      el('div', { class: 'studio-status err', role: 'alert' }, [
        el('span', { icon: 'x' }),
        el('span', { text: tr('Bu bölüm çizilemedi. Öteki bölümler çalışıyor; ayrıntı geliştirici konsolunda.') }),
      ]),
    ]);
  }

  function buildCard(sec) {
    const visible = sec.controls.filter((def) => (!def.show || def.show()) && (!window.SVCaps || window.SVCaps.controlAllowed(def)));
    // tail: eylem panelleri (ör. dışa aktarma düğmesi) en sona, gelişmiş bloğun
    // da altına yerleşir — ayarların "başlat" düğmesinden sonra gelmemesi için
    const basics = visible.filter((d) => !d.advanced && !d.tail);
    const advanced = visible.filter((d) => d.advanced && !d.tail);
    const tail = visible.filter((d) => d.tail);
    const showAdvanced = advancedOn;

    const modCount = sectionShowsResetChrome(sec) ? countModified(sectionPaths(sec)) : 0;
    const head = el('div', { class: 'card-head' }, [
      el('span', { class: 'ico', icon: sec.icon }),
      el('div', { class: 'ch-main' }, [
        el('h3', { text: tr(sec.title) }),
        sec.desc ? el('div', { class: 'desc', text: tr(sec.desc) }) : null,
      ]),
      el('div', { class: 'ch-actions' }, [
        modCount > 0
          ? el('span', { class: 'chip-mod', text: String(modCount), title: tr('Varsayılandan farklı ayar sayısı') })
          : null,
        modCount > 0
          ? el('button', {
              class: 'icon-btn small',
              type: 'button',
              icon: 'reset',
              title: tr('Bu bölümü varsayılana döndür'),
              onclick: () => resetSection(sec),
            })
          : null,
      ]),
    ]);

    const card = el('div', { class: 'card' + (sec.wide ? ' wide' : ''), 'data-card': sec.id }, [head]);
    appendGrouped(card, basics);

    if (advanced.length) {
      if (showAdvanced) {
        appendGrouped(card, advanced, true);
      } else {
        card.appendChild(
          el('button', {
            class: 'adv-summary',
            type: 'button',
            title: 'Gelişmiş ayarları göster',
            onclick: () => setAdvanced(true),
            html:
              '<span class="caret"></span><span>Gelişmiş ayarlar</span>' +
              '<span class="count">' + advanced.length + '</span>',
          })
        );
      }
    }
    if (tail.length) appendGrouped(card, tail);
    return card;
  }

  // Kontrolleri "group" alanına göre alt başlıklar altında ekle
  function appendGrouped(card, defs, isAdvanced) {
    if (!defs.length) return;
    let currentGroup = null;
    let host = null;

    /* Grup başlığı açılıp kapanıyor; seçim makinede kalıyor. */
    const openGroup = (name) => {
      const key = 'sv-closed:' + (card.getAttribute('data-card') || '') + ':' + (name || '');
      /* Ayarlar sayfasında alt gruplar katlanmaz (kullanıcı isteği, #957): başlık düz bir
         bölüm etiketi, ok yok, tıklanmaz, içerik hep görünür. */
      if (activeCategory === 'settings') {
        const wrap = el('div', { class: 'group' });
        if (name) wrap.appendChild(el('div', { class: 'group-label static', role: 'heading', 'aria-level': '3' }, [el('span', { class: 'sv-grow', text: name })]));
        card.appendChild(wrap);
        return wrap;
      }
      let shut = false;
      try { shut = !!name && localStorage.getItem(key) === '1'; } catch { /* yalnız kolaylık */ }
      const wrap = el('div', { class: 'group' + (shut ? ' closed' : '') });
      if (name) {
        wrap.appendChild(el('button', {
          class: 'group-label', type: 'button', 'aria-expanded': shut ? 'false' : 'true',
          onclick: (e) => {
            const closed = wrap.classList.toggle('closed');
            e.currentTarget.setAttribute('aria-expanded', closed ? 'false' : 'true');
            try { if (closed) localStorage.setItem(key, '1'); else localStorage.removeItem(key); } catch { /* yalnız kolaylık */ }
          },
        }, [el('span', { class: 'sv-grow', text: name }), el('span', { class: 'sv-caret', icon: 'chevron-down' })]));
      }
      card.appendChild(wrap);
      return wrap;
    };

    defs.forEach((def, i) => {
      const group = def.group || null;
      if (i === 0 || group !== currentGroup) {
        currentGroup = group;
        // Gelişmiş bloğun ilk grubu adsızsa "Gelişmiş" başlığını taşısın
        const label = group || (isAdvanced && i === 0 ? 'Gelişmiş' : null);
        host = openGroup(label);
      }
      const c = buildControl(def);
      if (!c) return;
      tuckHint(c);
      if (def.label) c.setAttribute('data-anchor', String(def.label).slice(0, 80));
      if (def.path) {
        c.setAttribute('data-path', def.path);
        if (isModified(def.path)) c.classList.add('modified');
        // Tek ayarı geri alma: bölümün tamamını sıfırlamaya gerek kalmasın
        const lbl = c.querySelector('label.lbl');
        if (lbl && defaultAt(def.path) !== undefined) {
          lbl.appendChild(
            el('button', {
              class: 'ctrl-reset',
              type: 'button',
              icon: 'reset',
              title: 'Bu ayarı varsayılana döndür',
              onclick: (e) => {
                e.preventDefault();
                resetPath(def.path);
              },
            })
          );
        }
      }
      host.appendChild(c);
    });
  }

  /* Boş grup başlıkları (#957): görünür denetimi kalmayan grup (Gelişmiş kapalı, arama süzgeci,
     koşula bağlı gizlenen satırlar) başlığıyla birlikte gizlenir; içerik görünür olunca geri gelir.
     Her bölüm için ayrı kod yok: DOM değişince bir sonraki karede bütün gruplar yeniden ölçülür. */
  function groupHasContent(g) {
    const shut = g.classList.contains('closed');
    const was = g.classList.contains('sv-empty');
    // Kapalı grubun çocukları CSS ile gizli: ölçüm için bir anlığına aç (boyama olmadan)
    if (shut) g.classList.remove('closed');
    if (was) g.classList.remove('sv-empty');
    let any = false;
    for (const c of g.children) {
      if (c.classList.contains('group-label')) continue;
      if (c.hidden || !c.getClientRects().length) continue;
      any = true; break;
    }
    if (shut) g.classList.add('closed');
    if (was) g.classList.add('sv-empty');
    return any;
  }
  function syncEmptyGroups(root) {
    (root || document).querySelectorAll('.group:has(> .group-label)').forEach((g) => {
      // Vazgeçme: [data-sv-keep-groups] içindeki gruplar hiç gizlenmez (Ayarlar sayfası)
      const empty = g.closest('[data-sv-keep-groups]') ? false : !groupHasContent(g);
      if (g.classList.contains('sv-empty') !== empty) g.classList.toggle('sv-empty', empty);
    });
  }
  (function watchEmptyGroups() {
    if (typeof MutationObserver !== 'function' || window.SVEmptyGroups) return;
    let raf = 0;
    const run = () => { raf = 0; syncEmptyGroups(document); };
    new MutationObserver((list) => {
      // Kendi sınıf değişimlerimiz yeniden tetiklemesin
      if (list.every((m) => m.type === 'attributes' && m.target.classList && m.target.classList.contains('group'))) return;
      if (!raf) raf = requestAnimationFrame(run);
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
    window.SVEmptyGroups = { sync: syncEmptyGroups, hasContent: groupHasContent };
  })();

  /* Satırın altındaki açıklama ipucuna geçiyor: formlar kısa kalıyor, açıklama ⓘ'de. Canlı güncellenen
     (kimlikli) ya da içinde düğme olan notlar yerinde. */
  /* Kategorinin tamamını sıfırlama: ağacın içinde, kategorinin altında. Başlıktaki #catResetBtn de
     aynı işi yapar (resetCategory(activeCategory)); bölüm sıfırlama kartın kendi menüsünde. */
  function categoryResetRow(catId) {
    return el('button', { class: 'sv-nav-reset', type: 'button', icon: 'reset', text: tr('Kategoriyi Sıfırla'), title: tr('Bu kategoriyi varsayılana döndür'), onclick: () => resetCategory(catId) });
  }

  /* Uzun açıklama iki satırda kalıyor, gerisi isteğe bağlı: form yazı duvarına dönmesin. */
  function clampNotes(root) {
    const added = [];
    root.querySelectorAll('.studio-note:not(.sv-clamp):not(.sv-fit)').forEach((n) => {
      if (n.id || n.children.length || n.textContent.length < 100) return;
      n.classList.add('sv-clamp');
      const more = el('button', { class: 'sv-more', type: 'button', text: tr('Devamı'), onclick: () => {
        more.textContent = tr(n.classList.toggle('open') ? 'Kısalt' : 'Devamı');
      } });
      n.after(more);
      added.push([n, more]);
    });
    // Sığan not iki satırda bitiyor: düğme boşuna durmasın
    if (added.length) requestAnimationFrame(() => added.forEach(([n, more]) => {
      if (n.isConnected && n.scrollHeight <= n.clientHeight + 1) { n.classList.replace('sv-clamp', 'sv-fit'); more.remove(); }
    }));
  }

  function tuckHint(ctrl) {
    const lbl = ctrl.querySelector(':scope > .row > label.lbl, :scope > label.lbl');
    if (!lbl) return;
    ctrl.querySelectorAll(':scope > .studio-note.dim-hint').forEach((n) => {
      if (n.id || n.children.length) return;
      /* Bir başlığın hemen altındaki not o başlığın İÇERİĞİ (boş durum, "kullanılamıyor"):
         katlanırsa başlık altı boş kalır ve sebep başka bir etiketin ipucuna gömülür.
         Ses Kaynakları'nda "Uygulama Sesi" böyle boş görünüyordu. */
      const prev = n.previousElementSibling;
      if (prev && prev !== lbl && prev.matches && prev.matches('label.lbl')) return;
      const text = n.textContent;
      if (!text) return;
      lbl.appendChild(el('button', { class: 'sv-info', type: 'button', icon: 'info', 'aria-label': tr(text) }));
      n.remove();
    });
  }
  /* İpucu tek öğe ve sabit konumlu: kartların taşma sınırı onu kesmesin. Fare ve klavyeyle açılıyor. */
  let tipNode = null;
  function showTip(btn) {
    if (!tipNode) { tipNode = el('div', { class: 'sv-tip', role: 'tooltip' }); document.body.appendChild(tipNode); }
    tipNode.textContent = btn.getAttribute('aria-label');
    tipNode.style.display = 'block';
    const r = btn.getBoundingClientRect();
    const t = tipNode.getBoundingClientRect();
    tipNode.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + 'px';
    tipNode.style.top = (r.bottom + 8 + t.height > innerHeight ? r.top - t.height - 8 : r.bottom + 8) + 'px';
  }
  function hideTip() { if (tipNode) tipNode.style.display = 'none'; }
  document.addEventListener('pointerover', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('.sv-info') : null;
    if (b) showTip(b); else hideTip();
  });
  document.addEventListener('focusin', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('sv-info')) showTip(e.target);
  });
  document.addEventListener('focusout', hideTip);

  // Tek bir ayarı varsayılana döndür (onay istemez — geri alması kolay)
  function resetPath(path) {
    const dv = defaultAt(path);
    if (dv === undefined) return;
    setPath(cfg, path, window.SV.clone(dv));
    /* Yeniden çizim, sıfırlama düğmesi hâlâ odaktayken konumu okur.
       push önce çalışırsa düğme gizlenir ve kaydırma başa döner. */
    render();
    push(true);
  }

  // "Varsayılandan farklı" göstergelerini yeniden çizmeden tazele.
  // Kaydırıcı sürüklenirken kart yeniden kurulamaz (odak ve sürükleme kopar),
  // bu yüzden yalnızca noktalar ve sayaçlar güncellenir.
  function refreshModifiedMarks() {
    // Sahne ve Canlı sayfalarında kartlar kendi kaplarında
    const page = document.body ? document.body.getAttribute('data-page') : '';
    const root = page === 'scene' ? $('svScene') : page === 'live' ? $('svLive') : $('sections');
    if (!root) return;
    /* ÖNCE HESAP, SONRA YAZMA (#905). Eskiden her push'ta önce sabitleme öğesinin konumu okunuyor,
       rozet metinleri aynı değerle yeniden yazılıyor, konum yeniden okunuyordu: kaydırıcı
       sürüklerken her olayda iki zorunlu yerleşim. Ölçüldü (7 katmanlı sahne, opaklık sürüklerken
       6 sn'lik panel profili): 1,7 sn bu işte, panel 11 fps. Şimdi önce neyin değişeceği yalnız
       sınıf ve metin okunarak bulunuyor; değişen yoksa (sürüklemenin neredeyse tamamı) yerleşim
       hiç okunmuyor. */
    const writes = [];
    /* Otomasyonla sürülen ayar işaretli (#957): kırmızı kaydırıcı ve öncelik
       ipucu. Çalan otomasyon elle/MIDI/oyun kolu değerini ezer. */
    const autoP = window.SVTimelinePanel && window.SVTimelinePanel.automatedPaths ? window.SVTimelinePanel.automatedPaths() : null;
    const autoTip = tr('Otomasyon bu ayarı sürüyor: oynarken elle, MIDI ve oyun kolu değerini geçersiz kılar; modülatörler üstüne uygulanır.');
    root.querySelectorAll('.ctrl[data-path]').forEach((node) => {
      const path = node.getAttribute('data-path');
      const mod = isModified(path);
      if (node.classList.contains('modified') !== mod) writes.push(() => node.classList.toggle('modified', mod));
      const on = !!(autoP && autoP.has(path));
      if (node.classList.contains('sv-automated') !== on) writes.push(() => node.classList.toggle('sv-automated', on));
      if (on && node.title !== autoTip) writes.push(() => { node.title = autoTip; });
      else if (!on && node.title === autoTip) writes.push(() => { node.title = ''; });
    });
    /* Layer-internal (attachDefault) controls: no config path; get/defVal
       live on _svSyncModified. Path-based refresh does not touch them;
       this keeps per-control reset visibility instant on change. Their toggles
       write only when the state changes (classList.toggle with force). */
    root.querySelectorAll('.ctrl[data-sv-local-def]').forEach((node) => {
      if (typeof node._svSyncModified === 'function') node._svSyncModified();
    });

    const sections = sectionSchema().filter((s) => s.category === activeCategory && (!s.show || s.show()));
    /* Kartlar sütunlarda; belge sırası bölüm sırası değil. Kart kimliğiyle bulunur. */
    const cardOf = {};
    root.querySelectorAll('.card[data-card]').forEach((c) => { cardOf[c.getAttribute('data-card')] = c; });
    sections.forEach((sec) => {
      const card = cardOf[sec.id];
      if (!card) return;
      const n = sectionShowsResetChrome(sec) ? countModified(sectionPaths(sec)) : 0;
      let chip = card.querySelector('.chip-mod');
      const acts = card.querySelector('.ch-actions') || ($('svHeadActs') && document.body.hasAttribute('data-single') ? $('svHeadActs').querySelector('.ch-actions') : null);
      if (acts && !chip) chip = acts.querySelector('.chip-mod');
      if (n > 0 && !chip && acts) {
        // Kart sıfırdan değişikliğe geçtiyse rozet ve sıfırlama düğmesi belirir
        writes.push(() => {
          acts.appendChild(el('span', { class: 'chip-mod', title: 'Varsayılandan farklı ayar sayısı', text: String(n) }));
          acts.appendChild(
            el('button', {
              class: 'icon-btn small', type: 'button', icon: 'reset',
              title: 'Bu bölümü varsayılana döndür',
              onclick: () => resetSection(sec),
            })
          );
        });
        return;
      }
      if (chip) {
        if (chip.textContent !== String(n)) writes.push(() => { chip.textContent = String(n); });
        if (chip.classList.contains('hidden') !== (n === 0)) writes.push(() => chip.classList.toggle('hidden', n === 0));
        const btn = acts && acts.querySelector('.icon-btn');
        if (btn && btn.classList.contains('hidden') !== (n === 0)) writes.push(() => btn.classList.toggle('hidden', n === 0));
      }
    });

    renderNav();
    const resettable = sections.some((s) => sectionShowsResetChrome(s) && countModified(sectionPaths(s)) > 0);
    const catBtn = $('catResetBtn');
    const catHide = !resettable || document.body.hasAttribute('data-single');
    if (catBtn && catBtn.classList.contains('hidden') !== catHide) writes.push(() => catBtn.classList.toggle('hidden', catHide));
    if (!writes.length) return;
    parkResetFocus(root);
    const pin = pinElement(root);
    const before = pin && pin.getBoundingClientRect ? pin.getBoundingClientRect().top : null;
    for (const w of writes) w();
    nudgeScroll(root, pin, before);
  }

  function setAdvanced(on) {
    advancedOn = !!on;
    localStorage.setItem('sv-advanced', advancedOn ? '1' : '0');
    const box = $('advToggle');
    if (box) box.checked = advancedOn;
    render();
  }

  async function resetSection(sec) {
    if (sec && sec.hideCardReset) return;
    const paths = sectionPaths(sec);
    if (!paths.length) return;
    const ok = await svConfirm('Bu bölümdeki ayarlar varsayılana dönecek.', { danger: true, okText: 'Bölümü sıfırla' });
    if (!ok) return;
    /* Ready Templates: whole-object SCENE_KEYS restore (not leaf setPath).
       Leaf reset missed array/object identity and left layerStack on, so
       the next syncStackState re-dirtied visualizer.type back to 'none'. */
    if (sec.id === 'templates' && window.SVTemplates && typeof window.SVTemplates.resetScene === 'function') {
      window.SVTemplates.resetScene(cfg, {
        defaultConfig: window.SV.defaultConfig,
        clone: window.SV.clone,
      });
      if (window.SVTemplatePanel && typeof window.SVTemplatePanel.clearLastApplied === 'function') {
        window.SVTemplatePanel.clearLastApplied();
      }
    } else {
      // Bu makinenin varsayılanı (platformAdjust); rozet aynı değere bakıyor
      const defaults = effectiveDefaults();
      paths.forEach((p) => {
        const dv = getPath(defaults, p);
        if (dv !== undefined) setPath(cfg, p, window.SV.clone(dv));
      });
    }
    render();
    push(true);
  }

  // --------------------------------------------------------------------------
  // Arama — tüm kategorilerdeki her ayarı tek kutudan bulmak için.
  // Yeni ayarlar şemaya eklendiğinde otomatik olarak aranabilir olur; arayüzün
  // büyüdükçe karmaşıklaşmamasının asıl nedeni budur.
  // --------------------------------------------------------------------------
  function tr(s) {
    return (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s) || s;
  }

  /* Platform. Tarayıcı bağlamında process yok; preload veriyor.
     Yedek olarak Windows varsayılır: bu dosya yalnız uygulamanın
     içinde koşar ve tarihsel olarak tek platform Windows idi. */
  const PLATFORM = (typeof window !== 'undefined' && window.SV_PLATFORM) ||
    { os: 'win32', isWindows: true, isMac: false, isLinux: false };
  const isWindows = () => !!PLATFORM.isWindows;

  /* Işık modlarının TEK listesi. OpenRGB paneli de bunu kullanır; iki ayrı
     liste olsaydı aynı mod iki kartta iki farklı adla görünürdü. */
  const MODE_OPTIONS = [
    { value: 'visualizer-sync', label: 'Görselleştirici Renk Akışı', desc: 'Görselleştiricinin bar renklerini aygıt ve LED’lere yayar.' },
    { value: 'spectrum-bars', label: 'Bar Spektrum Eşleme', desc: 'Her LED’i karşılık gelen frekans barının rengi ve yüksekliğiyle sürer.' },
    { value: 'band-zones', label: 'Bas · Mid · Tiz Bölgeleri', desc: 'Bas, orta ve tiz frekanslarını ayrı renk bölgelerine böler.' },
    { value: 'background-sync', label: 'Arka Plan Işık Senkronu', desc: 'Arka plan gradyanının renk, akış ve ses tepkisini ışıklara taşır.' },
    { value: 'beat-pulse', label: 'Eşzamanlı Ritim Patlaması', desc: 'Seçilen frekans vuruşunda tüm aygıtları aynı tonda parlatır.' },
    { value: 'ripple', label: 'Frekans Dalga / Ripple', desc: 'Vuruşları LED dizileri boyunca hareket eden renk dalgalarına dönüştürür.' },
    { value: 'ambient-fusion', label: 'Bar + Arka Plan Füzyonu', desc: 'Bar spektrumu ile arka plan ışıklarını aynı anda karıştırır.' },
    { value: 'device-flow', label: 'Aygıtlar Arası Renk Akışı', desc: 'Renkleri tüm aygıt ve LED’ler boyunca kesintisiz dolaştırır.' },
    { value: 'rainbow', label: 'Rainbow Işık Akışı', desc: 'Gökkuşağı renklerini sıralı veya tüm LED’lerde tek ton olarak dolaştırır.' },
    { value: 'threshold-background-burst', label: 'Eşik Tetiklemeli Arka Plan Patlaması', desc: 'Yalnızca seçilen ses kaynağı eşiği geçtiğinde arka planın gerçek anlık rengiyle ışık darbesi üretir.' },
    { value: 'single-color', label: 'Tüm Aygıtlarda Tek Renk', desc: 'Bütün ışıklara tek sabit renk uygular.' },
    { value: 'per-device', label: 'Aygıt Başına Renk', desc: 'Her aydınlatma aygıtına ayrı renk atar.' },
    { value: 'per-led', label: 'LED / Bölge Başına Renk', desc: 'Her LED veya bölgeyi tek tek ayarlamanızı sağlar.' },
  ];

  function buildSearchIndex() {
    const out = [];
    sectionSchema().forEach((sec) => {
      const cat = CATEGORIES.find((c) => c.id === sec.category);
      if (!cat) return;
      /* Gizli bölüm aranabilir OLMAMALI: bulunup tıklanınca hiçbir yere
         gitmeyen bir sonuç, hiç çıkmamasından kötüdür. */
      if (sec.show && !sec.show()) return;
      out.push({
        kind: 'section',
        icon: sec.icon,
        label: sec.title,
        category: sec.category,
        categoryTitle: cat.title,
        section: sec.title,
        sectionId: sec.id,
        path: null,
        advanced: false,
        keywords: (sec.keywords || []).concat(ALIASES.sections[sec.id] || []),
      });
      sec.controls.forEach((def) => {
        if (!def.label || !def.path) return;
        out.push({
          kind: 'control',
          icon: sec.icon,
          label: def.label,
          category: sec.category,
          categoryTitle: cat.title,
          section: sec.title,
          sectionId: sec.id,
          path: def.path,
          advanced: !!def.advanced,
          keywords: def.keywords || [],
        });
      });
    });
    return out.concat(layerSearchEntries(), shelfSearchEntries(), actionSearchEntries());
  }

  /* Eş anlamlılar (search-aliases.js): bölümlere, katman ayarlarına ve ayar olmayan eylemlere
     insanların yazdığı sözcükler. Dosya yüklenmediyse arama eskisi gibi yalnız adlarla çalışır. */
  const ALIASES = window.SVSearchAliases || { sections: {}, labels: {}, actions: [] };
  function actionSearchEntries() {
    return (ALIASES.actions || []).map((a) => ({
      kind: 'action', icon: a.icon, label: a.label, category: null, categoryTitle: a.category, section: a.section,
      sectionId: null, path: null, advanced: false, keywords: a.keywords || [], run: a.run,
    }));
  }
  function runSearchAction(name) {
    if (name === 'shortcuts') { if (window.SVShortcutsHelp) window.SVShortcutsHelp.open(); return; }
    const btn = name === 'blackout-button' ? $('blackoutBtn') : name === 'open-button' ? $('openBtn') : null;
    if (!btn) return;
    // Düğmeye basılmaz: kullanıcı yerini görsün, basıp basmamak onun kararı
    btn.focus();
    btn.classList.remove('flash');
    void btn.offsetWidth;
    btn.classList.add('flash');
    setTimeout(() => btn.classList.remove('flash'), 1800);
  }

  /* Efekt ve mod adları ayar değil, rafta duruyor: "bloom" yazan kullanıcı "bulunamadı" görmesin.
     Sonuç ilgili rafı açıyor; görsel ve zemin rafında aramayı da o ada göre süzüyor. */
  function shelfSearchEntries() {
    const out = [];
    const FX = window.SVPostFX;
    const entry = (label, section, shelf, filter) => ({
      kind: 'control', icon: 'layers', label, category: 'scene', categoryTitle: 'Sahne', section,
      sectionId: null, path: null, advanced: false, keywords: [], shelf, filter,
    });
    if (FX && FX.EFFECT_IDS) FX.EFFECT_IDS.forEach((id) => { const d = FX.EFFECTS[id]; if (d) out.push(entry(d.label, 'Efekt Zinciri', 'effects', '')); });
    const MC = window.SVModeCatalog;
    if (MC) {
      (MC.VISUALIZERS || []).forEach((m) => { if (m.label) out.push(entry(m.label, 'Görselleştirici', 'vis', m.label)); });
      (MC.BACKGROUNDS || []).forEach((m) => { if (m.label) out.push(entry(m.label, 'Arkaplan', 'bg', m.label)); });
    }
    return out;
  }

  /* Sahnedeki ayarlar katman denetçisinde: kart tanımlarında yoklar, her türün sekmeleri okunuyor
     (türe göre bir kez). Sahnede olmayan türün ayarı da bulunsun: sonuç o katmanı ekler. */
  const layerFieldsByType = new Map();
  const SEARCH_ADD_KINDS = [
    ['visualizer', 'bars'], ['background', 'gradient'], ['media', 'back'], ['sprites', 'back'], ['logo', 'back'],
    ['nowplaying', 'nowplaying'], ['visualizer', 'text'],
  ];
  function layerFieldsOf(layer) {
    const key = layer.kind + '|' + layer.type;
    if (!layerFieldsByType.has(key)) layerFieldsByType.set(key, window.SVScenePanels.layerFields(layer));
    return layerFieldsByType.get(key);
  }
  function layerSearchEntries() {
    const SP = window.SVScenePanels;
    const SL = window.SVLayers;
    if (!SP || !SP.layerFields || !SL || !cfg) return [];
    const taken = new Set();
    const out = [];
    const add = (fields, fill) => {
      fields.forEach((f) => {
        if (taken.has(f.label)) return;
        taken.add(f.label);
        out.push(Object.assign({
          kind: 'control', icon: 'layers', label: f.label, category: 'scene', categoryTitle: 'Sahne',
          sectionId: null, path: null, anchor: f.label, tab: f.tab, advanced: f.advanced, keywords: ALIASES.labels[f.label] || [],
        }, fill));
      });
    };
    (cfg.layers || []).slice().reverse().forEach((l) => {
      if (!l || !l.id) return;
      add(layerFieldsOf(l), { section: l.name || SP.layerSummary(l), layerId: l.id });
    });
    SEARCH_ADD_KINDS.forEach(([kind, type]) => {
      const kindLabel = (SP.LAYER_KIND_LABELS.find((k) => k[0] === kind) || [])[1] || kind;
      const name = type === 'text' ? 'Metin' : kind === 'visualizer' ? 'Barlar' : kindLabel;
      const addLayer = { kind, type, name };
      const made = SL.normalizeLayer(Object.assign({}, addLayer));
      add(layerFieldsOf(made), { section: 'Katman Ekle · ' + name, addLayer });
    });
    return out;
  }

  /* Eşleştirme shared/text-fold.js ile: büyük/küçük harf, Türkçe I/ı ve aksan farkı yok. Önceden
     `toLocaleLowerCase('tr')` "MIDI"yi "mıdı" yapıyor, "midi" yazan hiçbir şey bulamıyordu.
     Üç harf ve altındaki sorgu yalnız sözcük başında aranır: "ndi" "Kendi"yi, "lut" "Bulutsu"yu
     bulmasın. Uzun sorguda sözcük ortası da geçerli ama sözcük başının arkasında sıralanır. */
  const foldCache = new Map();
  function foldOf(s) {
    if (!s) return '';
    let f = foldCache.get(s);
    if (f === undefined) {
      if (foldCache.size > 6000) foldCache.clear();
      f = window.SVText.fold(s);
      foldCache.set(s, f);
    }
    return f;
  }
  function searchEntries(query) {
    const T = window.SVText;
    const q = T.fold(query);
    if (!q) return [];
    const strict = q.length <= 3;
    const score = (e) => {
      // Hem Türkçe anahtar hem de görüntülenen çeviri üzerinde eşleşme aranır
      const hay = [e.label, tr(e.label), e.section, tr(e.section), e.categoryTitle, tr(e.categoryTitle)].concat(e.keywords || []);
      let best = -1;
      hay.forEach((h, i) => {
        const m = T.find(foldOf(h), q);
        if (!m || (strict && !m.start)) return;
        // Etiket eşleşmesi bölüm/kategori eşleşmesinden değerli, baştan eşleşme daha da değerli
        // Anahtar sözcükler (6+) bölüm adı kadar değerli
        const weight = i < 2 ? 0 : i < 4 || i >= 6 ? 40 : 80;
        // Tam eşleşen ad ya da eş anlamlı ("dil", "midi") en üste çıkar
        const s = foldOf(h) === q ? (i < 2 ? 0 : 1) : weight + (m.start ? 0 : 20) + Math.min(m.at, 19) + 2;
        if (best < 0 || s < best) best = s;
      });
      return best;
    };
    return buildSearchIndex()
      .map((e) => ({ e, s: score(e) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => a.s - b.s || a.e.label.length - b.e.label.length)
      .slice(0, 40)
      .map((x) => x.e);
  }

  function renderSearchResults(query) {
    const box = $('searchResults');
    if (!box) return;
    const items = searchEntries(query);
    box.innerHTML = '';
    if (!query.trim()) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    if (!items.length) {
      box.appendChild(el('div', { class: 'sr-empty', text: tr('Eşleşen ayar bulunamadı.') }));
      return;
    }
    items.forEach((e, i) => {
      box.appendChild(
        el('button', { class: 'sr-item' + (i === 0 ? ' active' : ''), type: 'button', onclick: () => jumpTo(e) }, [
          el('span', { class: 'sr-ico', icon: e.icon }),
          el('span', { class: 'sr-main' }, [
            el('div', { class: 'sr-label', text: tr(e.label) }),
            el('div', { class: 'sr-path', text: tr(e.categoryTitle) + ' › ' + tr(e.section) }),
          ]),
          e.advanced ? el('span', { class: 'sr-tag', text: tr('Gelişmiş') }) : null,
        ])
      );
    });
  }

  // Arama sonucuna git: kategoriyi aç, gerekirse gelişmişi göster, kontrolü vurgula
  function jumpTo(entry) {
    const input = $('searchInput');
    if (input) input.value = '';
    $('searchResults').classList.add('hidden');
    if (entry.run) { runSearchAction(entry.run); return; }

    if (entry.advanced && !advancedOn) {
      advancedOn = true;
      localStorage.setItem('sv-advanced', '1');
      const box = $('advToggle');
      if (box) box.checked = true;
    }
    if (entry.category !== activeCategory) {
      saveCategoryScroll(activeCategory);
      pendingCategoryScrollId = entry.category;
    }
    activeCategory = entry.category;
    localStorage.setItem('sv-category', activeCategory);
    /* Bölüm adıyla gelen bağlantı (#957, ör. Ayarlar › 'Ses Köprüsü Ayarlarını Aç'): kimliği
       şemadan çöz. Bölüm sayfalı kategoride (Ses, Çıktı…) yalnız seçili kart çiziliyor; kimlik
       yazılmazsa sayfa açılıyor ama hedef kart hiç çizilmiyordu. */
    if (!entry.sectionId && entry.section && SECTION_PAGES[entry.category]) {
      const hit = sectionSchema().find((x) => x.category === entry.category && (x.title === entry.section || tr(x.title) === entry.section || tr(x.title) === tr(entry.section)));
      if (hit) entry = Object.assign({}, entry, { sectionId: hit.id });
    }
    if (entry.sectionId && SECTION_PAGES[entry.category]) {
      try { localStorage.setItem(sectionKey(entry.category), entry.sectionId); } catch { /* yalnız kolaylık */ }
    }
    if (entry.shelf && window.SVSceneShell) {
      render();
      window.SVSceneShell.setShelf(entry.shelf, entry.filter ? tr(entry.filter) : '');
      return;
    }
    if (entry.anchor) {
      // Gelişmiş sekmeyi basit görünüm gizliyor
      if (entry.advanced && simpleOn) {
        simpleOn = false;
        localStorage.setItem('sv-simple', '0');
        const box = $('simpleToggle');
        if (box) box.checked = false;
      }
      let id = entry.layerId;
      if (entry.addLayer) {
        const made = window.SVLayers.normalizeLayer(Object.assign({}, entry.addLayer));
        cfg.layers.push(made);
        id = made.id;
      }
      window.SVScenePanels.openLayerTab(id, entry.tab);
      window.SVSceneShell.select(id, true);
      if (entry.addLayer) push(true);
    } else if (entry.category === 'scene' && window.SVSceneShell) window.SVSceneShell.reveal(entry.sectionId);
    render();

    // Çizimden sonra (iki kare: kategori kaydırma geri yüklemesi önce bitsin)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const root = entry.category === 'scene' ? $('svScene') : entry.category === 'live' ? $('svLive') : $('sections');
      let target = null;
      if (entry.path) target = root.querySelector('[data-path="' + entry.path + '"]');
      if (entry.anchor) target = [...root.querySelectorAll('#svInspector [data-anchor]')].find((x) => x.getAttribute('data-anchor') === entry.anchor);
      if (!target) {
        // Bölüm başlığına git
        const cards = Array.from(root.querySelectorAll('.card'));
        const card = cards.find((c) => {
          const h = c.querySelector('h3');
          return h && (h.textContent === entry.section || h.textContent === tr(entry.section));
        });
        target = card;
      }
      if (!target) return;
      // Kapalı bir grubun içindeyse aç (katlanır gruplar)
      for (let g = target.closest('.group.closed'); g; g = g.parentElement && g.parentElement.closest('.group.closed')) {
        g.classList.remove('closed');
        const lb = g.querySelector(':scope > .group-label');
        if (lb) lb.setAttribute('aria-expanded', 'true');
      }
      target.scrollIntoView({ block: entry.path ? 'center' : 'start', behavior: 'smooth' });
      target.classList.remove('flash');
      void target.offsetWidth; // animasyonu yeniden tetikle
      target.classList.add('flash');
      setTimeout(() => target.classList.remove('flash'), 1800);
    }));
  }
  /* Genel "karta git" (#957): kategoriye geç, kartı çiz, görünür yap ve kısa vurgula. */
  function goToCard(category, section) {
    const sec = sectionSchema().find((x) => x.id === section);
    jumpTo(sec ? { category: sec.category, sectionId: sec.id, section: sec.title, path: null, advanced: false } : { category, section, path: null, advanced: false });
  }

  async function resetCategory(catId) {
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    const ok = await svConfirm('Bu kategorideki tüm ayarlar varsayılana dönecek.', { danger: true, okText: 'Kategoriyi sıfırla' });
    if (!ok) return;
    const defaults = effectiveDefaults();
    sectionSchema()
      .filter((s) => s.category === catId && (!s.show || s.show()))
      .forEach((sec) => {
        if (!sectionShowsResetChrome(sec)) return;
        sectionPaths(sec).forEach((p) => {
          const dv = getPath(defaults, p);
          if (dv !== undefined) setPath(cfg, p, window.SV.clone(dv));
        });
      });
    push(true);
    render();
  }

  // --------------------------------------------------------------------------
  // Ekranlar
  // --------------------------------------------------------------------------
  /* Çoklu ekran seçimi.

     Görselleştirme artık seçilen HER ekranda ayrı bir pencerede açılır. Üst
     çubuktaki düğme seçimin özetini gösterir, açılan menüde onay kutuları var.
     cfg.display.ids listeyi tutar; cfg.display.id eski sürümlerle uyum için
     ilk ekranı yansıtmayı sürdürür. */
  function syncSelectedDisplays() {
    cfg.display = cfg.display || {};
    // Artık bağlı olmayan ekranları ayıkla. Boş liste boş kalır:
    // kullanıcı bütün kutuları kaldırdığında bir ekran geri seçilmez.
    selectedDisplayIds = selectedDisplayIds.filter((id) => displays.some((d) => d.id === id));
    cfg.display.ids = selectedDisplayIds.slice();
    cfg.display.id = selectedDisplayIds[0] != null ? selectedDisplayIds[0] : null;
    /* Kimlik kalıcı değil; ekranın izi kimlik değişince onu yeniden bulur. */
    if (window.SVDisplayMatch) cfg.display.prints = window.SVDisplayMatch.prints(selectedDisplayIds, displays);
  }

  /* Kayıtlı seçimi bağlı ekranlara oturtur (shared/display-match.js).
     Liste kayıttakinden farklı çıktıysa true döner; çağıran kaydetmeli. */
  function adoptDisplaySelection(saved) {
    if (window.SVDisplayMatch) {
      const r = window.SVDisplayMatch.resolve(saved, displays);
      selectedDisplayIds = r.ids.slice();
      return r.changed;
    }
    const ids = saved && Array.isArray(saved.ids) && saved.ids.length
      ? saved.ids
      : (saved && saved.id != null ? [saved.id] : []);
    selectedDisplayIds = ids.map(Number);
    return false;
  }

  /* Karşılamanın tek tıkla açılışı (#1118): "Görselleştirmeyi Aç" düğmesinin yolu. Seçili ekran
     yoksa birincil ekran seçilir (düğme bu durumda menüyü açıp bekliyor; karşılamada sorulacak
     kimse yok). */
  async function openVisualizerNow() {
    if (!selectedDisplayIds.length) {
      const prim = displays.find((d) => d && d.isPrimary) || displays[0];
      if (!prim) return false;
      selectedDisplayIds = [prim.id];
      syncSelectedDisplays();
      renderDisplays();
    }
    await window.api.openVisualizer(selectedDisplayIds);
    push(true);
    return true;
  }

  function displaySummary() {
    if (!selectedDisplayIds.length) return 'Ekran seçilmedi';
    if (selectedDisplayIds.length === 1) {
      const d = displays.find((x) => x.id === selectedDisplayIds[0]);
      return d ? d.label : 'Ekran';
    }
    return selectedDisplayIds.length + ' ekran seçili';
  }

  function renderDisplays() {
    syncSelectedDisplays();
    const btn = $('displayBtn');
    const menu = $('displayMenu');
    if (!btn || !menu) return;

    btn.textContent = displaySummary();
    btn.title = selectedDisplayIds
      .map((id) => (displays.find((d) => d.id === id) || {}).label)
      .filter(Boolean)
      .join(', ');

    menu.innerHTML = '';
    displays.forEach((d) => {
      const box = el('input', {
        type: 'checkbox',
        onchange: (e) => {
          if (e.target.checked) {
            if (selectedDisplayIds.indexOf(d.id) === -1) selectedDisplayIds.push(d.id);
          } else {
            selectedDisplayIds = selectedDisplayIds.filter((x) => x !== d.id);
          }
          // Kullanıcının seçimi: bütün kutular kalkarsa boş liste boş kalır
          cfg.display = cfg.display || {};
          cfg.display.chosen = true;
          syncSelectedDisplays();
          push(false);
          renderDisplays();
          render(); // Çıkış kategorisindeki ekran listesi de tazelensin
          // Görselleştirme açıkken seçim değişirse pencereler anında uysun
          if (visOpen) window.api.openVisualizer(selectedDisplayIds);
        },
      });
      box.checked = selectedDisplayIds.indexOf(d.id) >= 0;
      menu.appendChild(
        el('label', {}, [
          box,
          el('span', { text: d.label }),
          el('span', { class: 'dm-sub', text: d.size.width + '×' + d.size.height }),
        ])
      );
    });
    menu.appendChild(
      el('div', {
        class: 'dm-note',
        text: 'Birden fazla ekran seçerseniz görselleştirme hepsinde aynı anda açılır. ESC hepsini kapatır.',
      })
    );

    const pipSep = el('div', { class: 'dm-sep' });
    menu.appendChild(pipSep);
    const pipBox = el('input', {
      type: 'checkbox',
      onchange: async (e) => {
        e.stopPropagation();
        const want = !!e.target.checked;
        if (want === floatingOpen) return;
        try {
          const r = await window.api.toggleFloating();
          floatingOpen = !!(r && r.open);
        } catch { floatingOpen = false; }
        updateFloatingToggles();
        render();
      },
    });
    pipBox.checked = !!floatingOpen;
    pipBox.setAttribute('data-sv-floating-toggle', '1');
    /* Menü dış tıklanınca kapanmasın diye mousedown durdur. */
    const pipRow = el('label', { class: 'dm-pip' }, [
      pipBox,
      el('span', { text: 'Yüzen pencere (PiP)' }),
    ]);
    pipRow.addEventListener('click', (e) => e.stopPropagation());
    menu.appendChild(pipRow);

  }

  // Menüyü düğmenin altına, sağ kenarı düğmeyle hizalı ve pencere içinde kalacak şekilde yerleştir
  function placeDisplayMenu(btn, menu) {
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const w = Math.min(menu.offsetWidth || 360, vw - 24);
    const right = Math.max(12, Math.min(vw - r.right, vw - w - 12));
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.right = Math.round(right) + 'px';
  }

  // Menüyü aç/kapat ve dışarı tıklayınca kapat
  function setupDisplayMenu() {
    const btn = $('displayBtn');
    const menu = $('displayMenu');
    if (!btn || !menu) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('hidden') === false;
      btn.setAttribute('aria-expanded', String(open));
      if (open) placeDisplayMenu(btn, menu);
    });
    document.addEventListener('click', (e) => {
      if (menu.classList.contains('hidden')) return;
      if (menu.contains(e.target) || btn.contains(e.target)) return;
      menu.classList.add('hidden');
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  // --------------------------------------------------------------------------
  // Karartma — yayın sırasındaki "panik" düğmesi
  //
  // Görselleştirmeyi KAPATMAZ: arkaplanı düz siyaha, ön efekti kapalıya alır ve
  // önceki görünümü hatırlar. Tekrar basınca aynen geri gelir.
  // --------------------------------------------------------------------------
  let blackoutSaved = null;

  function isBlackedOut() {
    return !!blackoutSaved;
  }

  /* Karartma her zaman Program'a anında uygulanır (#1168); önizleme modu kapalıyken aynı yol. */
  function toggleBlackout(opts) {
    if (!draftOn()) return toggleBlackoutRaw(opts);
    onProgram(() => toggleBlackoutRaw(opts));
    if (!(opts && opts.quiet)) render();
    return undefined;
  }
  function toggleBlackoutRaw(opts) {
    const btn = $('blackoutBtn');
    if (blackoutSaved) {
      cfg.background = blackoutSaved.bg;
      cfg.visualizer = blackoutSaved.vis;
      cfg.images = blackoutSaved.images;
      cfg.media = blackoutSaved.media;
      cfg.logo = blackoutSaved.logo;
      cfg.text = blackoutSaved.text;
      cfg.layerStack = blackoutSaved.layerStack;
      cfg.layers = blackoutSaved.layers;
      blackoutSaved = null;
    } else {
      blackoutSaved = {
        bg: JSON.parse(JSON.stringify(cfg.background || {})),
        vis: JSON.parse(JSON.stringify(cfg.visualizer || {})),
        images: JSON.parse(JSON.stringify(cfg.images || {})),
        media: JSON.parse(JSON.stringify(cfg.media || {})),
        logo: JSON.parse(JSON.stringify(cfg.logo || {})),
        text: JSON.parse(JSON.stringify(cfg.text || {})),
        layerStack: JSON.parse(JSON.stringify(cfg.layerStack || {})),
        layers: JSON.parse(JSON.stringify(cfg.layers || [])),
      };
      cfg.background = Object.assign({}, cfg.background, { type: 'solid', solidColor: '#000000' });
      cfg.visualizer = Object.assign({}, cfg.visualizer, { type: 'none' });
      if (cfg.images) cfg.images.enabled = false;
      if (cfg.media) cfg.media.enabled = false;
      if (cfg.logo) cfg.logo.enabled = false;
      if (cfg.text) cfg.text.enabled = false;
      if (Array.isArray(cfg.layers)) {
        cfg.layers = cfg.layers.map((l) => Object.assign({}, l, { enabled: false }));
      }
    }
    if (btn) {
      btn.classList.toggle('on', !!blackoutSaved);
      window.SVIcons.set(btn, blackoutSaved ? 'sun' : 'moon', blackoutSaved ? 'Karartmayı Kaldır' : 'Karart');
    }
    window.SVShow = window.SVShow || {};
    window.SVShow.blackout = !!blackoutSaved;
    /* OSC paketi adımları sırayla yazar, ağa bir kez gider. */
    if (opts && opts.quiet) return;
    /* Karartma bir düzenleme değil: etkin sahne vurgusu kalır. Eskiden push() bunu "görünüm
       sahneden uzaklaştı" sayıp etkin sahneyi siliyordu; karartma kalkınca Canlı ızgarasında
       canlı rozeti dönmüyor, otomatik sıra listenin başına atlıyordu. */
    const inFlight = sceneActionInFlight;
    sceneActionInFlight = true;
    try { push(true); } finally { sceneActionInFlight = inFlight; }
    render();
  }

  // --------------------------------------------------------------------------
  // Önizleme / Program (#1167, #1168, #1169)
  //
  // Mod açıkken paneller taslağı (cfg) düzenler; çıkışa Program kopyası gider.
  // "Sahneye Gönder" taslağın tamamını Program yapar. Karartma, dondurma ve
  // sessiz anında Program'a uygulanır. Mod kapalıyken bu bölümün hiçbir yolu çalışmaz.
  // --------------------------------------------------------------------------
  const DRAFT_STORE = 'sv-draft';
  const SHARED = window.SVProgramDraftCore ? window.SVProgramDraftCore.SHARED_KEYS : [];
  function replaceCfg(src) { window.SVProgramDraftCore.replaceInPlace(cfg, src); }

  // Taslak düzenlemesinden sonra: kitaplık Program'a, taslak kurtarma kaydına
  function draftAfterEdit() {
    if (draft.syncShared(cfg)) { draftProgramDirty = true; lastOutSig = null; }
    // Taslak düzenlemesi çıkışa gitmiyor; geri al adımı burada not edilir (#1170)
    if (window.SVUndoHistory && !(window.SVTimelineTarget && window.SVTimelineTarget.manualWriting())) window.SVUndoHistory.note();
    if (draftSaveTimer) clearTimeout(draftSaveTimer);
    draftSaveTimer = setTimeout(saveDraftNow, 800);
  }
  function saveDraftNow() {
    draftSaveTimer = 0;
    if (!draft || !draft.armed()) return;
    try {
      const view = Object.assign({}, draftView());
      // Kitaplık iki tarafta ortak ve büyük: kurtarma kaydına girmez
      for (const k of SHARED) delete view[k];
      localStorage.setItem(DRAFT_STORE, JSON.stringify({ at: Date.now(), cfg: view }));
    } catch { /* kota dolu: kurtarma kaydı olmadan sürer */ }
  }

  /* Program üzerinde çalış: cfg geçici olarak Program olur; gönderimler bu sırada biter. */
  function onProgram(fn) {
    if (!draftOn()) return fn();
    let r;
    /* Etkin sahne kimliği yapılandırmada değil panelde: Program işleri Program'ın
       kimliğini görür, iş bitince taslağınki geri konur (#1170 sızıntı düzeltmesi). */
    const mine = activeSceneId;
    activeSceneId = programSceneId;
    try {
      draft.withProgram(cfg, () => {
        r = fn();
        flushConfig();
      });
    } finally {
      programSceneId = activeSceneId;
      activeSceneId = mine;
    }
    previewConfig(true);
    return r;
  }
  /* Program'a canlı düzenleme (Canlı sayfası faderleri): sık çağrı kare başına birleşir. */
  const programEdits = [];
  let programEditRaf = 0;
  /* Canlı sayfasında yalnız Program'a yapılan fader/solo/sessiz/efekt değişiklikleri.
     Sahneye Gönder taslağın tamamını gönderir; bu değişiklikler seçiliyse (varsayılan açık)
     gönderilen görünüme ve taslağa yeniden uygulanır, yani gönderim onları ezmez. */
  const liveKeep = new Map();
  const keepLiveOn = () => { try { return localStorage.getItem('sv-pvw-keeplive') !== '0'; } catch { return true; } };
  function programEdit(fn, now, key) {
    if (!draftOn()) { fn(cfg); push(!!now); return; }
    if (key) { liveKeep.delete(key); liveKeep.set(key, fn); }
    programEdits.push(fn);
    const run = () => {
      programEditRaf = 0;
      const list = programEdits.splice(0);
      if (!list.length || !draftOn()) return;
      onProgram(() => { list.forEach((f) => f(cfg)); push(true); });
    };
    if (now) { if (programEditRaf) cancelAnimationFrame(programEditRaf); run(); return; }
    if (!programEditRaf) programEditRaf = requestAnimationFrame(run);
  }
  function programView() { return draftOn() ? draft.program() : cfg; }

  function draftBegin() {
    if (!draft || draft.armed()) return false;
    flushConfig();
    programSceneId = activeSceneId;
    // Geri al (#1170): taslağın kendi yığını; sahne yığını kapanınca olduğu gibi döner
    const begin = () => draft.begin(outputConfig());
    if (window.SVUndoHistory && window.SVUndoHistory.setBase) window.SVUndoHistory.setBase('draft', begin);
    else begin();
    prevTakeCfg = null;
    lastPreviewSig = null;
    saveDraftNow();
    previewConfig(true);
    render();
    return true;
  }
  /* Çık: taslak atılır, panel Program'a döner. Dondurma/sessiz kalkar. */
  function draftEnd() {
    if (!draft || !draft.armed()) return false;
    if (window.SVTimelineTarget && window.SVTimelineTarget.active()) window.SVTimelineTarget.clear();
    if (draft.frozen() || draft.muted()) outputSafety({ freeze: false, mute: false });
    const leave = () => { replaceCfg(draft.end()); activeSceneId = programSceneId; };
    const H = window.SVUndoHistory;
    if (H && H.setBase) { H.setBase('', leave); H.dropBase('draft'); } else leave();
    liveKeep.clear();
    prevTakeCfg = null;
    prevTakeScene = null;
    try { localStorage.removeItem(DRAFT_STORE); } catch { /* yok */ }
    lastOutSig = null;
    previewConfig(true);
    render();
    return true;
  }
  /* Boş taslak: sahne alanları varsayılana döner, aygıt/ağ ayarları yerinde kalır. */
  function draftClearScene() {
    if (!draftOn()) return;
    const def = window.SV.DEFAULT_CONFIG;
    SCENE_KEYS.forEach((k) => { if (def[k] !== undefined) cfg[k] = window.SV.clone(def[k]); });
    applyAll();
  }
  function draftFromProgram() {
    if (!draftOn()) return;
    const shared = {};
    for (const k of SHARED) shared[k] = cfg[k];
    replaceCfg(draft.program());
    for (const k of SHARED) if (shared[k] !== undefined) cfg[k] = shared[k];
    applyAll();
  }
  /* SAHNEYE GÖNDER. mode: 'cut' | 'fade' | 'scene' (taslağın kendi geçişi). Karartılmışken
     gönderilen taslak karartmanın arkasına yazılır; karartma kalkınca o görünür. */
  function draftTake(mode, seconds, opts) {
    if (!draftOn()) return false;
    const tbar = !!(opts && opts.tbar);
    const view = window.SV.clone(draftView());
    const own = window.SV.clone(view.transition);
    const blacked = isBlackedOut();
    const over = window.SVProgramDraftCore.transitionFor(mode, own, seconds);
    const draftScene = activeSceneId;
    let seq = 0;
    const keep = keepLiveOn() ? Array.from(liveKeep.values()) : [];
    liveKeep.clear();
    onProgram(() => {
      prevTakeCfg = window.SV.clone(cfg);
      prevTakeScene = activeSceneId;
      /* Sahne sayacı: yalnız ayarı değişen taslakta da çıkış geçiş yapsın (imza değişir);
         T-bar'ın sürebileceği bir geçiş olmalı. */
      seq = ((cfg._sceneSeq | 0) + 1) % 1000000000;
      programReplace(view);
      if (keep.length) keep.forEach((f) => { try { f(cfg); } catch { /* katman artık yok */ } });
      cfg._sceneSeq = seq;
      cfg.transition = over;
      activeSceneId = draftScene;
      if (blacked) { blackoutSaved = null; toggleBlackoutRaw({ quiet: true }); }
      lastOutSig = null;
      push(true);
      // T-bar: geçişi çubuk sürüyor; Program'ın kalıcı geçişi taslağınki (gönderilmez)
      if (tbar && own) cfg.transition = window.SV.clone(own);
    });
    cfg._sceneSeq = seq; // taslak sayacı Program'la aynı: sonraki gönderim yine artırır
    // Korunan canlı değişiklikler taslağa da yazılır: taslak gönderilen görünümle aynı kalsın
    if (keep.length) { keep.forEach((f) => { try { f(cfg); } catch { /* katman artık yok */ } }); push(true); }
    // Geri al (#1170): gönderilen taslağın geçmişi kapanır; gönderimin kendisi "Geri Al" ile döner
    /* T-bar gönderimi çubuk başa dönünce geri alınabilir (draftTbarRestore): taslağın geçmişi
       korunur. Eskiden çubuğu %0,5 oynatmak bile taslağın adım adım geri alma geçmişini siliyordu. */
    const H = window.SVUndoHistory;
    if (!tbar && H && H.base && H.base() === 'draft') { H.dropBase('draft'); H.reset(); }
    // Seçilen geçiş yalnız bu gönderim içindi: bitince Program taslağın geçişine döner
    if (!tbar && mode !== 'scene' && own) {
      const wait = (mode === 'fade' ? Math.max(0.05, Number(seconds) || 1) : 0) * 1000 + 400;
      setTimeout(() => {
        if (!draftOn()) return;
        onProgram(() => {
          if (JSON.stringify(cfg.transition) !== JSON.stringify(over)) return;
          cfg.transition = window.SV.clone(own);
          push(true);
        });
      }, wait);
    }
    render();
    return true;
  }
  /* Program'ı başka bir kopyayla değiştir; kitaplık (ortak) olduğu gibi kalır. */
  function programReplace(src) {
    const shared = {};
    for (const k of SHARED) shared[k] = cfg[k];
    replaceCfg(src);
    for (const k of SHARED) { if (shared[k] !== undefined) cfg[k] = shared[k]; else delete cfg[k]; }
  }
  /* T-bar önizleme kipinde (#1168 açığı): sıradaki sahne yerine taslak karışır. Çubuk
     başlayınca taslak geçişle gönderilir, çubuk geçişi sürer; başa dönerse Program geri gelir.
     Sahnenin geçişi kesme ise çubuğun sürebileceği çapraz geçiş kullanılır. */
  function draftTbarStart() {
    if (!draftOn() || isBlackedOut()) return null;
    const t = draftView().transition || {};
    const snap = { draft: true, active: programSceneId, prev: prevTakeCfg, prevScene: prevTakeScene };
    if (!draftTake(t.enabled !== false && t.type && t.type !== 'cut' ? 'scene' : 'fade', 1, { tbar: true })) return null;
    snap.program = prevTakeCfg;
    snap.programScene = prevTakeScene;
    return snap;
  }
  function draftTbarRestore(snap) {
    if (!snap || !snap.program || !draftOn()) return;
    onProgram(() => { programReplace(snap.program); activeSceneId = snap.programScene; push(true); });
    prevTakeCfg = snap.prev;
    prevTakeScene = snap.prevScene;
  }
  function draftRevert() {
    if (!draftOn() || !prevTakeCfg) return false;
    const back = prevTakeCfg;
    const backScene = prevTakeScene;
    prevTakeCfg = null;
    prevTakeScene = null;
    onProgram(() => { programReplace(back); activeSceneId = backScene; lastOutSig = null; push(true); });
    render();
    return true;
  }
  /* Çıkış güvenliği: yapılandırmaya yazılmaz, çıkış pencerelerine anında gider. */
  function outputSafety(o) {
    if (!draft) return;
    if (o && typeof o.freeze === 'boolean') draft.setFrozen(o.freeze);
    if (o && typeof o.mute === 'boolean') draft.setMuted(o.mute);
    if (window.api.sendOutputSafety) window.api.sendOutputSafety({ freeze: draft.frozen(), mute: draft.muted() });
  }
  /* Çöküşten kalan taslak: mod yeniden açılınca geri yüklenir. */
  function draftRestore() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(DRAFT_STORE) || 'null'); } catch { saved = null; }
    if (!saved || !saved.cfg || typeof saved.cfg !== 'object') return false;
    if (!draft.armed()) draftBegin();
    const shared = {};
    for (const k of SHARED) shared[k] = cfg[k];
    replaceCfg(window.SV.deepMerge(window.SV.defaultConfig(), saved.cfg));
    for (const k of SHARED) if (shared[k] !== undefined) cfg[k] = shared[k];
    applyAll();
    return true;
  }
  function draftDiscardSaved() { try { localStorage.removeItem(DRAFT_STORE); } catch { /* yok */ } }
  function draftHasSaved() { try { return !!localStorage.getItem(DRAFT_STORE); } catch { return false; } }

  // --------------------------------------------------------------------------
  // Durum
  // --------------------------------------------------------------------------
    function setStatus(open, displayIds, floating) {
    visOpen = open;
    if (window.SVPreview) window.SVPreview.setOutputOpen(open);
    if (typeof floating === 'boolean') floatingOpen = floating;
    const n = Array.isArray(displayIds) ? displayIds.length : open ? 1 : 0;
    $('statusDot').className = 'dot ' + (open ? 'on' : 'off');
    $('statusText').textContent = open ? (n > 1 ? n + ' ekranda açık' : 'Açık') : 'Kapalı';
    // Dar pencerede yazı gizli, yalnız nokta görünür; durum ipucunda
    if ($('statusBox')) $('statusBox').title = tr($('statusText').textContent);
    // Seçim değişmişse açıkken de yeniden uygulanabilsin
    $('openBtn').disabled = false;
    $('closeBtn').disabled = !open;
    window.SVIcons.set($('openBtn'), 'play', open ? 'Ekranları Uygula' : 'Görselleştirmeyi Aç');
    // Görselleştirici açıkken yakalama zaten sürüyor; önizleme kareleri bedava
    syncPreviewSubscription();
    updateFloatingToggles();
  }

  /* audioUiKind tracks how the Ses Seviyesi status was last set:
     idle (waiting / diagnosing), capture (source started or levels flowing),
     devices (enumerate success), err (capture/diagnose failure).
     Capture may already be running before the admin window subscribes to
     audio-source-status, so meters can move while the label still says
     "Ses bekleniyor…". Levels refresh promotes idle/devices -> capture. */
  let audioUiKind = 'idle';
  let audioCaptureDevice = null;
  let audioCaptureFromStatus = false; // true after onAudioSourceStatus started
  /* Yeniden denemede aynı hata tekrar gelir; kapatılan başlık her denemede
     yeniden açılmasın. Yakalama başlayınca sıfırlanır. */
  let audioErrShown = null;

  function setAudioState(text, cls, icon) {
    const a = $('audioState');
    window.SVIcons.set(a, icon || '', text);
    const chipName = $('audioChipName');
    if (chipName) { chipName.textContent = text; chipName.parentNode.title = text; }
    a.title = text; // kısaltılan uzun aygıt adları için tam metin
    a.className = 'audio-state' + (cls ? ' ' + cls : '');
  }

  /* Mirror loopback-helper resolveDevice + CAPTURE-START naming:
     'default' -> pickDefault device name; apps -> label; else device name.
     Joined with ' + ' so the status matches onAudioSourceStatus started. */
  function pickDefaultDeviceName() {
    const all = audioDevices || [];
    const d =
      all.find((x) => x.loopback && x.isDefault) ||
      all.find((x) => x.loopback) ||
      all.find((x) => x.kind === 'output' && x.isDefault) ||
      all.find((x) => x.kind === 'output') ||
      all.find((x) => x.isDefault) ||
      all[0] ||
      null;
    return d && d.name ? d.name : null;
  }

  function selectedAudioSources() {
    const audio = cfg && cfg.audio;
    if (audio && Array.isArray(audio.sources)) return audio.sources;
    if (audio && audio.source) return [audio.source];
    return ['default'];
  }

  /* Boş liste ve yalnız örnek ses yakalama değildir. Geç gelen kare veya
     "started" çipi yeniden "Yakalanıyor" yapmasın. */
  function captureLabelHeld() {
    const list = selectedAudioSources();
    return list.length === 0 || list.every((s) => s === 'demo');
  }

  function resolveSelectedCaptureLabel() {
    const sources = selectedAudioSources();
    const AA = window.SVAppAudio;
    const names = [];
    const seen = new Set();
    for (const s of sources) {
      let name = null;
      if (s === 'demo') continue;
      if (AA && AA.isAppSource(s)) name = s.label || s.match || null;
      // Sistem çıkışını yakalayamayan ev sahibinde (tarayıcı) 'default' örnek sese düşer
      else if (s === 'default') name = window.SVCaps && !window.SVCaps.has('systemAudio') ? null : pickDefaultDeviceName();
      else if (s != null && s !== '') name = String(s);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      names.push(name);
    }
    return names.length ? names.join(' + ') : null;
  }

  // Sistem çıkışını yakalayamayan ev sahibinde (tarayıcı) seçili canlı kaynak yoksa örnek ses çalar
  function fallbackCaptureLabel() {
    return window.SVCaps && !window.SVCaps.has('systemAudio') ? 'örnek ses' : 'çıkış';
  }

  function markAudioCapturing(device) {
    if (device) audioCaptureDevice = device;
    const label = audioCaptureDevice || resolveSelectedCaptureLabel() || fallbackCaptureLabel();
    audioCaptureDevice = label;
    audioCaptureFromStatus = true;
    audioUiKind = 'capture';
    setAudioState('Yakalanıyor: ' + label, 'ok', 'record');
  }

  /* Promote waiting/device-list status when live meters show signal.
     Resolves the selected Ses Kaynakları label so we do not need a
     re-select (started event) just to learn the device name. */
  function ensureAudioListeningFromLevels(d) {
    if (captureLabelHeld()) return;
    if (!d || audioUiKind === 'err') return;
    if (audioCaptureFromStatus && audioUiKind === 'capture') return;
    const signal = Math.max(+d.level || 0, +d.bass || 0, +d.mid || 0, +d.treble || 0);
    if (!(signal > 0.015)) return;
    const label = resolveSelectedCaptureLabel() || audioCaptureDevice;
    if (audioUiKind === 'capture' && audioCaptureDevice && audioCaptureDevice === label) return;
    audioCaptureDevice = label;
    audioUiKind = 'capture';
    if (label) setAudioState('Yakalanıyor: ' + label, 'ok', 'record');
    else setAudioState('Yakalanıyor: ' + (resolveSelectedCaptureLabel() || fallbackCaptureLabel()), 'ok', 'record');
  }

  /* Ölçek olarak yazılıyor, genişlik değil (bkz. admin.css .meter .bar i,
     #621). Aynı değer yeniden yazılmıyor: stil bildirimi her yazımda
     değişmiş sayılıyor. */
  function setMeter(id, v) {
    const s = 'scaleX(' + Math.min(1, Math.max(0, v || 0)).toFixed(3) + ')';
    const e = $(id);
    if (e && e.style.transform !== s) e.style.transform = s;
  }

  // --------------------------------------------------------------------------
  // Ses aygıtı tanılama / otomatik kurtarma
  // --------------------------------------------------------------------------
  function diagnosticText(result) {
    const code = result?.error?.code || 'UNKNOWN';
    const english = result?.error?.message || 'Audio device detection failed.';
    if (window.SVI18n?.locale !== 'tr') {
      return `${english} [${code}]${result?.retried ? ' Automatic retry was unsuccessful.' : ''}`;
    }
    /* Platforma gore TR metin: Windows Ses ayarlari Linux'ta yaniltir.
       loopbackAdvice / noDevicesMessage ile ayni yonlendirme. */
    const tr = {
      NODE_NOT_FOUND: 'Node.js bulunamadı. Node.js LTS kurun veya PATH ayarınızı onarın.',
      HELPER_MISSING: 'Ses yardımcı dosyaları kurulumda eksik. Uygulamayı yeniden kurun veya onarın.',
      AUDIFY_MISSING: 'Native ses modülü eksik. Uygulamayı yeniden kurun veya onarın.',
      NATIVE_ABI_MISMATCH: 'Native ses modülü bu Node.js sürümüyle uyumsuz. Node.js LTS ve uygulamayı yeniden kurun.',
      ACCESS_DENIED: PLATFORM.isLinux
        ? 'Ses alt sistemine erişim engellendi. PulseAudio/PipeWire izinlerini kontrol edip uygulamayı yeniden başlatın.'
        : PLATFORM.isMac
          ? 'macOS ses alt sistemine erişimi engelledi. Ses ve Gizlilik ayarlarını kontrol edip uygulamayı yeniden başlatın.'
          : 'Windows ses sistemine erişimi engelledi. Ses gizlilik/güvenlik ayarlarını kontrol edip uygulamayı yeniden başlatın.',
      DEVICE_ENUM_TIMEOUT: PLATFORM.isLinux
        ? 'Ses aygıtı algılama zaman aşımına uğradı. PulseAudio veya PipeWire servisini ve bağlı aygıtları kontrol edin.'
        : PLATFORM.isMac
          ? 'Ses aygıtı algılama zaman aşımına uğradı. macOS Ses ayarlarını ve bağlı aygıtları kontrol edin.'
          : 'Ses aygıtı algılama zaman aşımına uğradı. Windows Ses hizmetini ve bağlı aygıtları kontrol edin.',
      NO_DEVICES: PLATFORM.isLinux
        ? 'Etkin ses aygıtı bulunamadı. PulseAudio veya PipeWire çalışıyor mu ve bir monitor kaynağı görünüyor mu kontrol edin.'
        : PLATFORM.isMac
          ? 'Etkin ses aygıtı bulunamadı. macOS Ses ayarlarını kontrol edin ve aygıtı yeniden bağlayın.'
          : 'Etkin ses aygıtı bulunamadı. Windows Ses ayarlarını kontrol edin ve aygıtı yeniden bağlayın.',
      INVALID_HELPER_OUTPUT: 'Ses yardımcı süreci geçersiz veri döndürdü.',
      HELPER_EXITED: 'Ses yardımcı süreci beklenmedik şekilde kapandı.',
      PROCESS_START_FAILED: 'Ses yardımcı süreci başlatılamadı.',
      UNKNOWN: 'Ses aygıtı algılanamadı.'
    };
    return `${tr[code] || english} [${code}]${result?.retried ? ' Otomatik yeniden deneme başarısız oldu.' : ''}`;
  }

  function applyAudioDiagnostic(result, showSuccess = false) {
    audioDevices = result?.devices || [];
    if (result?.ok) {
      // Keep an active capture label; enumerate success must not hide it.
      // A held label (no source, or sample audio only) stays as the status
      // handler set it. The device list above is still stored.
      if (captureLabelHeld()) {
        $('banner').classList.add('hidden');
        return;
      }
      if (showSuccess && audioUiKind !== 'capture') {
        audioUiKind = 'devices';
        setAudioState(`${audioDevices.length} ses aygıtı bulundu`, 'ok', 'check');
      } else if (audioUiKind === 'capture' && !audioCaptureFromStatus) {
        // Device list just refreshed — resolve default -> real name for status.
        const label = resolveSelectedCaptureLabel();
        if (label && label !== audioCaptureDevice) {
          audioCaptureDevice = label;
          setAudioState('Yakalanıyor: ' + label, 'ok', 'record');
        }
      }
      $('banner').classList.add('hidden');
      return;
    }
    audioUiKind = 'err';
    setAudioState('Ses aygıtı tanılaması başarısız', 'err', 'warning');
    $('bannerDetail').textContent = diagnosticText(result);
    $('banner').classList.remove('hidden');
  }

  /* BAŞKA KOPYA VE AYAR ÇAKIŞMASI (#564).

     Ana süreç iki şey bildiriyor: aynı ayar klasörünü kullanan diğer kopyalar
     (kayıt defteri) ve settings.json'ın bu kopyanın dışında değiştiği
     (dosya bekçisi). İkisi ayrı bant, çünkü biri bilgi, öteki karar istiyor.

     Kopya satırı parçalı kuruluyor: "kurulu", "açılış" gibi sabit sözcükler
     ayrı düğümde, sürüm ve yol ayrı düğümde — sözlük tam dizeyle eşleştiği
     için birleşik bir metin hiç çevrilmezdi. */
  const COPY_KIND = { installed: 'kurulu', portable: 'taşınabilir', dev: 'geliştirme' };
  const COPY_ROLE = { selftest: 'öz test', screenshots: 'ekran görüntüsü aracı' };
  let copiesDismissed = '';
  let lastInstanceStatus = null;

  function copiesKey(list) {
    return (list || []).map((o) => o.pid + ':' + o.startedAt).sort().join(',');
  }

  function renderInstanceStatus(st) {
    lastInstanceStatus = st || null;
    const others = st && Array.isArray(st.others) ? st.others : [];
    const list = $('copiesList');
    if (list) {
      list.textContent = '';
      for (const o of others) {
        const at = new Date(o.startedAt || Date.now());
        const hhmm = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
        list.appendChild(el('li', null, [
          el('span', { text: COPY_ROLE[o.role] || COPY_KIND[o.kind] || String(o.kind || '') }),
          el('span', { text: ' · ' }),
          el('span', { class: 'copy-ver', text: 'v' + (o.version || '?') }),
          el('span', { text: ' · ' }),
          el('span', { text: 'açılış' }),
          el('span', { class: 'copy-time', text: ' ' + hhmm }),
          o.exe ? el('div', { class: 'copy-path', text: o.exe }) : null,
        ]));
      }
    }
    /* Kapatılan uyarı, kopya kümesi DEĞİŞİNCE geri gelir: yeni açılan bir
       kopya eski bir "kapat" ile gizlenmemeli. */
    const key = copiesKey(others);
    if (!others.length) copiesDismissed = '';
    $('copiesBanner').classList.toggle('hidden', !others.length || key === copiesDismissed);
    const conflict = !!(st && st.conflict);
    $('conflictBanner').classList.toggle('hidden', !conflict);
    if (!conflict) $('conflictError').classList.add('hidden');
  }

  function initInstanceBanners() {
    if (!window.api.instanceStatus) return;
    window.api.onInstanceStatus(renderInstanceStatus);
    window.api.instanceStatus().then(renderInstanceStatus).catch(() => {});
    $('copiesClose').addEventListener('click', () => {
      copiesDismissed = copiesKey(lastInstanceStatus && lastInstanceStatus.others);
      $('copiesBanner').classList.add('hidden');
    });
    const resolve = async (choice) => {
      const buttons = [$('conflictLoadBtn'), $('conflictKeepBtn')];
      buttons.forEach((b) => { b.disabled = true; });
      try {
        const r = await window.api.resolveSettingsConflict(choice);
        $('conflictError').classList.toggle('hidden', !!(r && r.ok));
      } catch {
        $('conflictError').classList.remove('hidden');
      } finally {
        buttons.forEach((b) => { b.disabled = false; });
      }
    };
    $('conflictLoadBtn').addEventListener('click', () => resolve('load'));
    $('conflictKeepBtn').addEventListener('click', () => resolve('keep'));
  }

  /* Uygulama listesi ANLIK: hangi uygulamanın ses oturumu olduğu sürekli
     değişiyor, önbelleğe almak yanıltıcı olurdu. */
  async function refreshAudioApps() {
    if (!window.api || !window.api.listAudioApps) return;
    try {
      audioApps = (await window.api.listAudioApps()) || [];
      if (window.api.appAudioStatus) appAudioStatus = await window.api.appAudioStatus();
    } catch (_) { audioApps = []; }
  }

  /* Canlı ölçer akışına abonelik (#516). Akış yalnız en az bir çubuk
     sayfada ve görünürken açık; başka kategoriye geçince, panel gizlenince
     ya da yardımcı akışı veremeyince bırakılır. Ana süreç ayrıca pencere
     küçültülünce durduruyor. Değişmedikçe IPC gönderilmiyor. */
  function syncAppMeters() {
    if (!window.api || !window.api.appAudioMeters) return;
    let present = false;
    for (const m of appMeterEls.values()) {
      if (m.fill.isConnected && m.fill.getClientRects().length) { present = true; break; }
    }
    const want = present && !document.hidden && !appMetersBroken;
    if (want === appMetersOn) return;
    appMetersOn = want;
    window.api.appAudioMeters(want);
    if (!want) {
      // Akış durdu: çubuklar son değerde donmasın
      for (const m of appMeterEls.values()) {
        m.level = 0;
        m.target = 0;
        m.at = 0;
        m.fill.style.transform = 'scaleX(0)';
      }
    }
  }

  /* Seviyeler doğrudan çubuklara yazılıyor, panel yeniden çizilmeden:
     saniyede ~15 kez çizim odakları ve kaydırmayı bozardı (onAudioMeter
     ile aynı gerekçe). Doluluk dB ölçeğinde, düşüş yavaş. */
  function applyAppLevels(payload) {
    if (!payload) return;
    if (payload.available === false) {
      if (appMetersBroken) return;
      appMetersBroken = true;
      syncAppMeters();
      for (const m of appMeterEls.values()) {
        const box = m.fill.parentNode;
        if (box && box.parentNode) box.parentNode.removeChild(box);
      }
      appMeterEls.clear();
      return;
    }
    if (!appMetersOn) return;
    const AA = window.SVAppAudio;
    const levels = payload.levels || {};
    for (const [key, m] of appMeterEls) m.target = AA.meterFraction(levels[key] || 0);
    stepAppMeters();
  }

  /* Düşüş kare kare yürütülüyor, paket gelince değil: yardımcı yalnız
     değişince (en az saniyede bir) yazıyor, son ses kesilince tek bir
     sıfır satırı gelir ve çubuk yarı yolda bir saniye asılı kalırdı.
     Döngü yalnız akış açıkken ve dolu bir çubuk varken döner; sessizlik
     bedava. */
  function stepAppMeters() {
    if (appMeterRaf) return;
    appMeterRaf = requestAnimationFrame(() => {
      appMeterRaf = 0;
      if (!appMetersOn) return;
      const AA = window.SVAppAudio;
      const t = performance.now();
      let moving = false;
      for (const m of appMeterEls.values()) {
        const target = m.target || 0;
        const dt = m.at ? Math.min(t - m.at, 250) : 0;
        m.at = t;
        m.level = AA.meterBallistics(m.level, target, dt);
        const tf = 'scaleX(' + m.level.toFixed(3) + ')';
        // Sessiz satırlar her karede yeniden yazılmasın
        if (m.fill.style.transform !== tf) m.fill.style.transform = tf;
        if (m.level > target) moving = true;
      }
      if (moving) stepAppMeters();
      // Döngü durunca saat de dursun: sonraki ilk kare birikmiş süreyle sıçramasın
      else for (const m of appMeterEls.values()) m.at = 0;
    });
  }

  /* macOS Ekran Kaydı izni. İzin verildiyse liste hemen yenilenir; macOS
     bazen uygulama yeniden başlatılana kadar izni görmüyor, o durumda
     durum satırı yine sebebi söyler. */
  actions.requestAppAudioPermission = async () => {
    if (!window.api || !window.api.requestAppAudioPermission) return;
    try { await window.api.requestAppAudioPermission(); } catch (_) { /* köprü yok */ }
    await refreshAudioApps();
    render();
  };

  actions.toggleFloating = async () => {
    if (!window.api || !window.api.toggleFloating) return;
    try { await window.api.toggleFloating(); } catch { /* köprü yok */ }
  };
  actions.floatingSizeS = () => { if (window.api && window.api.floatingSize) window.api.floatingSize('s'); };
  actions.floatingSizeM = () => { if (window.api && window.api.floatingSize) window.api.floatingSize('m'); };
  actions.floatingSizeL = () => { if (window.api && window.api.floatingSize) window.api.floatingSize('l'); };
  actions.floatingSnapBr = () => { if (window.api && window.api.floatingSnap) window.api.floatingSnap('br'); };
  actions.floatingSnapTr = () => { if (window.api && window.api.floatingSnap) window.api.floatingSnap('tr'); };
  actions.floatingSnapBl = () => { if (window.api && window.api.floatingSnap) window.api.floatingSnap('bl'); };
  actions.floatingSnapTl = () => { if (window.api && window.api.floatingSnap) window.api.floatingSnap('tl'); };

  actions.refreshDevices = async () => {
    // Do not clobber an active capture status while re-enumerating devices
    // (started handler may call refresh when a device name is missing).
    // Empty sources and sample-audio are not capture either: a refresh must
    // not replace "No audio source (silent)" with the device-count line.
    if (!captureLabelHeld() && audioUiKind !== 'capture') {
      audioUiKind = 'idle';
      setAudioState(window.SVI18n?.locale === 'tr' ? 'Ses aygıtları tanılanıyor…' : 'Diagnosing audio devices…');
    }
    const result = await window.api.diagnoseAudio();
    applyAudioDiagnostic(result, true);
    await refreshAudioApps();
    render();
  };

  /* REHBERLİ SES ONARIMI (#1285).

     Karar src/shared/audio-repair.js'te, ölçüm ana süreçte; bu pencere
     bulguyu sade bir dille söyler, her değişikliği sorar, denenenleri
     listeler ve son kaynak değişikliğini geri alabilir. Ses kaynağını panel
     değiştirir (yapılandırmanın sahibi panel). Metinler i18n.js'teki
     "repair.*" anahtarlarından gelir. */
  const repairText = (key) => (window.SVI18n && window.SVI18n.mcpText ? window.SVI18n.mcpText(key) : key);
  let repairOpen = false;

  actions.repairAudio = async () => {
    if (repairOpen || !window.api || !window.api.audioRepairAssess) return;
    repairOpen = true;
    const api = window.api;
    const st = { assessment: null, steps: [], canUndo: false, wantMic: false, expecting: true, busy: false, help: '', needsUser: false };
    const labels = new Map(); // öneri kimliği → görünen metin (denenenler listesi için)

    const body = el('div', { class: 'repair-body', 'aria-live': 'polite' });
    const undoBtn = el('button', { class: 'btn ghost small', type: 'button', text: repairText('repair.ui.undo'), onclick: () => undo() });
    const recheckBtn = el('button', { class: 'btn ghost small', type: 'button', text: repairText('repair.ui.recheck'), onclick: () => assess(false) });
    const copyBtn = el('button', { class: 'btn ghost small', type: 'button', text: repairText('repair.ui.copyLog'), onclick: () => exportLog('copy') });
    const saveBtn = el('button', { class: 'btn ghost small', type: 'button', text: repairText('repair.ui.saveLog'), onclick: () => exportLog('save') });
    const closeBtn = el('button', { class: 'btn primary small', type: 'button', text: repairText('repair.ui.close'), onclick: () => close() });

    /* Üstte bir onay penceresi açıksa Escape onu kapatır, bunu değil. */
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelectorAll('.ask-backdrop');
      if (open[open.length - 1] !== backdrop) return;
      e.preventDefault();
      close();
    };
    const backdrop = el('div', { class: 'ask-backdrop' }, [
      el('div', { class: 'ask-panel repair-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': repairText('repair.ui.title') }, [
        el('div', { class: 'ask-title', text: repairText('repair.ui.title') }),
        body,
        el('div', { class: 'repair-log-note', text: repairText('repair.ui.logNote') }),
        el('div', { class: 'ask-actions repair-actions' }, [undoBtn, copyBtn, saveBtn, el('span', { class: 'repair-gap' }), recheckBtn, closeBtn]),
      ]),
    ]);

    function close() {
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
      repairOpen = false;
      // Bant ve durum satırı son hali göstersin
      actions.refreshDevices().catch(() => {});
    }

    function apply(r) {
      if (!r) return;
      if (Array.isArray(r.steps)) st.steps = r.steps;
      if (typeof r.canUndo === 'boolean') st.canUndo = r.canUndo;
    }

    function offerLabel(o) {
      return repairText(o.key) + (o.detail ? ': ' + o.detail : '');
    }

    function draw() {
      body.textContent = '';
      undoBtn.disabled = st.busy || !st.canUndo;
      recheckBtn.disabled = st.busy;
      const a = st.assessment;
      if (!a) {
        body.appendChild(el('div', { class: 'repair-state', text: repairText('repair.ui.checking') }));
        return;
      }
      body.appendChild(el('div', {
        class: 'repair-state is-' + a.state,
        icon: a.state === 'problem' ? 'warning' : 'check-circle',
        text: repairText('repair.ui.state.' + a.state),
      }));
      const fl = el('ul', { class: 'repair-findings' });
      for (const f of a.findings) {
        fl.appendChild(el('li', null, [
          el('span', { text: repairText(f.key) }),
          f.detail ? el('span', { class: 'repair-detail', text: ' ' + f.detail }) : null,
        ].filter(Boolean)));
      }
      body.appendChild(fl);

      const opts = el('div', { class: 'repair-opts' }, [
        el('label', { class: 'repair-check' }, [
          el('input', { type: 'checkbox', checked: st.expecting, onchange: (e) => { st.expecting = e.target.checked; assess(false); } }),
          el('span', { text: repairText('repair.ui.expecting') }),
        ]),
        el('label', { class: 'repair-check' }, [
          el('input', { type: 'checkbox', checked: st.wantMic, onchange: (e) => { st.wantMic = e.target.checked; assess(false); } }),
          el('span', { text: repairText('repair.ui.wantMic') }),
        ]),
      ]);
      body.appendChild(opts);
      if (st.wantMic) body.appendChild(el('div', { class: 'repair-note', text: repairText('repair.ui.micNote') }));

      if (a.offers.length) {
        body.appendChild(el('div', { class: 'repair-sub', text: repairText('repair.ui.offers') }));
        const ol = el('div', { class: 'repair-offers' });
        for (const o of a.offers) {
          labels.set(o.id, offerLabel(o));
          ol.appendChild(el('button', {
            class: 'btn small repair-offer' + (o.mic ? ' is-mic' : '') + (o.needsGrant ? ' is-grant' : ''),
            type: 'button',
            disabled: st.busy,
            onclick: () => runOffer(o),
          }, [
            el('span', { text: repairText(o.key) }),
            o.detail ? el('span', { class: 'repair-detail', text: o.detail }) : null,
          ].filter(Boolean)));
        }
        body.appendChild(ol);
      }
      if (st.help) body.appendChild(el('div', { class: 'repair-help', text: repairText(st.help) }));
      if (st.needsUser) body.appendChild(el('div', { class: 'repair-note', text: repairText('repair.ui.needsUser') }));

      body.appendChild(el('div', { class: 'repair-sub', text: repairText('repair.ui.tried') }));
      const tried = st.steps.filter((s) => s.kind === 'result' || s.kind === 'undo' || (s.kind === 'choice' && s.choice !== 'accepted'));
      if (!tried.length) body.appendChild(el('div', { class: 'repair-note', text: repairText('repair.ui.triedNone') }));
      else {
        const tl = el('ul', { class: 'repair-tried' });
        for (const s of tried.slice(-12)) {
          if (s.kind === 'undo') { tl.appendChild(el('li', { text: repairText('repair.ui.undone') })); continue; }
          const res = s.kind === 'result' ? s.result : (s.choice === 'declined' ? 'skipped' : 'cancelled');
          tl.appendChild(el('li', null, [
            el('span', { text: labels.get(s.offer) || s.offer }),
            el('span', { class: 'repair-result is-' + res, text: repairText('repair.result.' + res) }),
          ]));
        }
        body.appendChild(tl);
      }

      const codes = a.findings.map((f) => f.code).join(', ');
      body.appendChild(el('details', { class: 'repair-codes' }, [
        el('summary', { text: repairText('repair.ui.details') }),
        el('code', { text: codes }),
      ]));
    }

    async function assess(fresh) {
      st.busy = true;
      draw();
      try {
        const r = await api.audioRepairAssess({ fresh: !!fresh, wantMic: st.wantMic, expecting: st.expecting });
        if (r) { st.assessment = r.assessment; apply(r); }
      } catch (_) { /* köprü yok */ }
      st.busy = false;
      if (backdrop.isConnected) draw();
    }

    async function note(n) {
      try { apply(await api.audioRepairNote(n)); } catch (_) { /* köprü yok */ }
    }

    function setSources(list) {
      setPath(cfg, 'audio.sources', list.slice());
      wantPreviewLive();
      push(true);
      render();
    }

    async function runOffer(o) {
      if (st.busy) return;
      const act = o.action || {};
      st.help = '';
      st.needsUser = false;
      if (act.type === 'switch-sources') {
        const ok = await svConfirm(repairText(o.mic ? 'repair.ui.confirmMic' : 'repair.ui.confirmSwitch') + (o.detail ? '\n\n' + o.detail : ''), {
          title: repairText('repair.ui.title'), okText: repairText('repair.ui.apply'), defaultCancel: o.mic,
        });
        if (!ok) { await note({ kind: 'choice', offer: o.id, choice: 'declined' }); draw(); return; }
        const prev = JSON.parse(JSON.stringify(selectedAudioSources()));
        setSources(act.sources);
        await note({ kind: 'choice', offer: o.id, choice: 'accepted' });
        await note({ kind: 'sources', prev, next: act.sources });
        await note({ kind: 'result', offer: o.id, result: 'ok' });
        svToast(repairText('repair.ui.switched'));
        await assess(false);
        return;
      }
      if (act.type === 'open-picker') {
        await note({ kind: 'choice', offer: o.id, choice: 'accepted' });
        await note({ kind: 'result', offer: o.id, result: 'needs-user' });
        close();
        goToCard('audio', 'sources');
        return;
      }
      if (act.type === 'open-help') {
        st.help = 'repair.help.' + act.topic;
        await note({ kind: 'choice', offer: o.id, choice: 'accepted' });
        await note({ kind: 'result', offer: o.id, result: 'needs-user' });
        draw();
        return;
      }
      if (act.type === 'install-runtime') {
        const ok = await svConfirm(repairText('repair.ui.confirmInstall'), { title: repairText('repair.ui.title'), okText: repairText('repair.ui.apply'), danger: true, defaultCancel: true });
        if (!ok) { await note({ kind: 'choice', offer: o.id, choice: 'declined' }); draw(); return; }
      }
      st.busy = true;
      draw();
      let r = null;
      try { r = await api.audioRepairRun(o.id); } catch (_) { r = null; }
      apply(r);
      st.busy = false;
      st.needsUser = !!r && r.result === 'needs-user';
      await assess(false);
    }

    async function undo() {
      if (st.busy || !st.canUndo) return;
      let r = null;
      try { r = await api.audioRepairUndo(JSON.parse(JSON.stringify(selectedAudioSources()))); } catch (_) { r = null; }
      apply(r);
      if (r && Array.isArray(r.sources)) {
        setSources(r.sources);
        svToast(repairText('repair.ui.undone'));
      }
      await assess(false);
    }

    async function exportLog(mode) {
      let r = null;
      try { r = await api.audioRepairLog(mode); } catch (_) { r = null; }
      if (r && r.ok) svToast(repairText(mode === 'copy' ? 'repair.ui.copied' : 'repair.ui.saved'));
    }

    document.body.appendChild(backdrop);
    document.addEventListener('keydown', onKey, true);
    closeBtn.focus();
    draw();
    await assess(true);
  };

  // --------------------------------------------------------------------------
  // Kullanıcı renk şablonları
  // --------------------------------------------------------------------------
  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function ensurePresets() {
    if (!Array.isArray(cfg.userPresets)) cfg.userPresets = [];
    return cfg.userPresets;
  }

  actions.saveCurrentPreset = () => {
    const arr = ensurePresets();
    const colors = (cfg.background.gradient.colors || []).slice(0, 5);
    while (colors.length < 5) colors.push(colors[colors.length - 1] || '#000000');
    arr.push({ id: uid('up_'), name: 'Şablonum ' + (arr.length + 1), colors });
    push(true);
    render();
  };
  actions.applyUserPreset = (id) => {
    const p = ensurePresets().find((x) => x.id === id);
    if (!p) return;
    if (window.SVTemplatePanel && window.SVTemplatePanel.clearLastApplied) {
      window.SVTemplatePanel.clearLastApplied();
    }
    cfg.background.gradient.colors = (p.colors || []).slice();
    push(true);
    render();
  };
  actions.updateUserPreset = async (id) => {
    const p = ensurePresets().find((x) => x.id === id);
    if (!p) return;
    if (!(await svConfirm('Bu renk şablonu mevcut renklerle güncellenecek.', { danger: true, okText: 'Güncelle' }))) return;
    p.colors = (cfg.background.gradient.colors || []).slice(0, 5);
    push(true);
    render();
  };
  actions.deleteUserPreset = async (id) => {
    if (!(await svConfirm('Bu renk şablonu silinecek.', { danger: true, okText: 'Sil' }))) return;
    cfg.userPresets = ensurePresets().filter((x) => x.id !== id);
    push(true);
    render();
  };
  actions.exportPresets = async () => {
    const arr = ensurePresets();
    if (!arr.length) { svToast('Dışa aktarılacak şablon yok.', 'warn'); return; }
    await window.api.exportJson('renk-sablonlari.json', { type: 'sv-presets', version: 1, presets: arr });
  };
  actions.importPresets = async () => {
    const r = await window.api.importJson('Renk Şablonlarını İçe Aktar');
    if (!r || !r.ok) { if (r && r.error) svToast('İçe aktarılamadı: ' + r.error, 'err'); return; }
    const incoming = Array.isArray(r.data) ? r.data : (r.data && r.data.presets) || [];
    if (!Array.isArray(incoming) || !incoming.length) { svToast('Dosyada şablon bulunamadı.', 'warn'); return; }
    const arr = ensurePresets();
    /* Renkler panelin yazdığı biçimde olmalı (#rrggbb; #rgb açılır).
       Eskiden "#zzzzzz", "red", 123 içe aktarılıyor, kart boş görünüyor,
       uygulanınca gradyan gri gürültüye dönüyordu. Geçersiz rengi olan
       şablon atlanır ve sayısı bildirilir. */
    const hex = (c) => {
      const s = typeof c === 'string' ? c.trim() : '';
      if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
      if (/^#[0-9a-f]{3}$/i.test(s)) return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
      return null;
    };
    let skipped = 0;
    let added = 0;
    incoming.forEach((p) => {
      const raw = p && Array.isArray(p.colors) ? p.colors.slice(0, 5) : [];
      const colors = raw.map(hex);
      if (!colors.length || colors.some((c) => !c)) { skipped++; return; }
      while (colors.length < 5) colors.push(colors[colors.length - 1]);
      arr.push({ id: uid('up_'), name: ((p && p.name) || 'İçe Aktarılan').toString(), colors });
      added++;
    });
    if (skipped) svToast('Geçersiz renk içeren şablon atlandı: ' + skipped, added ? 'warn' : 'err');
    push(true);
    render();
  };

  // --------------------------------------------------------------------------
  // Canlı önizleme kurulumu
  // --------------------------------------------------------------------------
  function setupPreview() {
    if (!window.SVPreview) return;
    const pill = $('previewSource');

    /* Rozet SEÇİMİ gösterir (Canlı / Demo), gelen sesi değil. Eskiden gelen sesi
       gösteriyor, tıklama ise gizli bir tercihi çeviriyordu: görselleştirici açıkken
       kareler zaten geldiği için "Canlı"ya tıklamak Demo'ya geçmiyordu; tercih zaten
       açıkken "Demo"ya tıklamak onu kapatıyordu, rozet yine Demo kalıyordu. */
    const setPill = (live) => {
      if (!pill) return;
      pill.textContent = previewWantsLive ? 'Canlı' : 'Demo';
      pill.title = !previewWantsLive
        ? 'Örnek sinyalle sürülüyor — gerçek sesi yakalamak için tıklayın'
        : live
          ? 'Gerçek ses yakalanıyor — demo sinyaline dönmek için tıklayın'
          : 'Canlı seçili ama ses gelmiyor — demo sinyaline dönmek için tıklayın';
      pill.classList.toggle('live', previewWantsLive && live);
      // Gerçek ses kesildiğinde çubuklar donmuş değerde kalmasın
      if (!live && !visOpen) ['mLevel', 'mBass', 'mMid', 'mTreble'].forEach((id) => setMeter(id, 0));
    };

    const ok = window.SVPreview.init({ onSourceChange: setPill });
    if (!ok) return; // önizleme kurulamadı: kare de istemeyiz (bkz. syncPreviewSubscription)
    previewReady = true;
    paintPreviewPill = () => setPill(window.SVPreview.isLive());
    if (window.SVPreview.setDemo) window.SVPreview.setDemo(!previewWantsLive);
    setPill(false);
    window.SVPreview.setConfig(previewTarget());

    if (window.api.onNativeAudio) window.api.onNativeAudio((f) => window.SVPreview.ingest(f));

    // Gerçek ses yakalaması yalnızca istendiğinde başlar. Görselleştirici zaten
    // açıkken yakalama sürdüğü için kareler bedavaya gelir; bu durumda otomatik
    // olarak açılır.
    syncPreviewSubscription();

    if (pill) {
      pill.style.cursor = 'pointer';
      pill.addEventListener('click', () => setPreviewLive(!previewWantsLive, true));
    }

    // Görselleştirici kapalıyken ana süreçten 'audio-meter' gelmez; önizleme
    // gerçek ses alıyorsa seviye çubuklarını onun çözümleyicisinden besle.
    // (Demo sinyalinde çubuklar kasten boş kalır — gerçek ses yok demektir.)
    setInterval(() => {
      if (visOpen || !window.SVPreview.isLive() || window.SVPreview.isPaused()) return;
      const l = window.SVPreview.getLevels();
      if (!l) return;
      setMeter('mLevel', l.level);
      setMeter('mBass', l.bass);
      setMeter('mMid', l.mid);
      setMeter('mTreble', l.treble);
      ensureAudioListeningFromLevels(l);
    }, 50);

    // Düzen editörü (#534): önizlemeyi büyük bir pencerede düzenler
    const layBtn = $('layoutEditBtn');
    if (layBtn) layBtn.addEventListener('click', () => { if (window.SVLayoutEditor) window.SVLayoutEditor.open(layBtn); });

    const btn = $('previewToggle');
    const stage = $('previewStage');
    // Duraklat/sürdür tek yerden (#957): araç çubuğu düğmesi, ortadaki sürdür düğmesi ve Boşluk aynı durumu kullanır
    let resume = null;
    function setPreviewPaused(next) {
      window.SVPreview.setPaused(next);
      if (btn) {
        window.SVIcons.set(btn, next ? 'play' : 'pause', '');
        btn.title = next ? 'Önizlemeyi başlat' : 'Önizlemeyi duraklat';
        btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      }
      if (stage) {
        if (!resume) {
          resume = el('button', { type: 'button', class: 'sv-resume', title: 'Önizlemeyi başlat', 'aria-label': 'Önizlemeyi başlat' });
          window.SVIcons.set(resume, 'play', '');
          resume.addEventListener('click', (e) => { e.stopPropagation(); setPreviewPaused(false); });
        }
        if (resume.parentNode !== stage) stage.appendChild(resume);
        resume.hidden = !next;
        if (next) resume.focus({ preventScroll: true });
      }
      syncPreviewSubscription();
    }
    if (btn) btn.addEventListener('click', () => setPreviewPaused(!window.SVPreview.isPaused()));
    if (stage) {
      // Duraklatılmış önizlemenin herhangi bir yerine tıklamak sürdürür; üstteki katmanlar tıklamayı yutmasın diye yakalama evresinde
      stage.addEventListener('click', (e) => {
        if (!window.SVPreview.isPaused() || e.target.closest('#svStageTools, #previewTools')) return;
        e.stopPropagation(); e.preventDefault(); setPreviewPaused(false);
      }, true);
      stage.addEventListener('keydown', (e) => {
        if (e.code === 'Space' && window.SVPreview.isPaused()) { e.preventDefault(); setPreviewPaused(false); }
      });
    }
    window.SVAdmin = window.SVAdmin || {};
    window.SVAdmin.setPreviewPaused = setPreviewPaused;
  }

  // Panelin ana süreçten ses karesi isteyip istemediğini güncelle
  /* Ses kaynağı seçen kullanıcı o sesi görmek istiyor. Önizleme örnek sinyalde ("Demo")
     başlıyor ve gerçek sese ancak rozete tıklanınca geçiyordu: kaynak seçilip hiçbir şeyin
     değişmediği görülüyordu. Seçim rozete tıklamakla aynı sayılır; rozet yine geri alır. */
  function wantPreviewLive() {
    if (previewWantsLive) return;
    setPreviewLive(true, false);
  }
  /* Önizlemenin sesi: Canlı (ana süreçten gelen kareler) ya da Demo (örnek sinyal).
     Seçim her zaman uygulanır. Canlı'ya geçilip hiç ses bağlantısı yoksa (kare gelmiyor,
     sessiz kare de yok) uyarılır; bağlı ama sessizse uyarı yok. */
  function setPreviewLive(on, warn) {
    previewWantsLive = !!on;
    localStorage.setItem('sv-preview-live', previewWantsLive ? '1' : '0');
    if (window.SVPreview && window.SVPreview.setDemo) window.SVPreview.setDemo(!previewWantsLive);
    syncPreviewSubscription();
    paintPreviewPill();
    clearTimeout(previewLiveCheck);
    if (!previewWantsLive || !warn) return;
    previewLiveCheck = setTimeout(() => {
      paintPreviewPill();
      const SP = window.SVPreview;
      if (!previewWantsLive || !SP || !SP.hasConnection || SP.hasConnection(PREVIEW_LIVE_WAIT)) return;
      svToast('Canlı ses bağlantısı yok — önizleme ses alamıyor. Ses Kaynakları\'ndan bir kaynak seçin.', 'warn');
    }, PREVIEW_LIVE_WAIT + 200);
  }

  function syncPreviewSubscription() {
    if (!window.api.subscribePreview || !window.SVPreview) return;
    // Önizleme kurulamadıysa kare istemeyiz; aksi halde ana süreç kimsenin
    // dinlemediği bir yakalama başlatır
    if (!previewReady) {
      window.api.subscribePreview(false);
      return;
    }
    const paused = window.SVPreview.isPaused();
    const hasAnalysis = !!document.querySelector('.an-panel');
    // Kulüp kipi önizleme duraklatılsa da çıkışların sesini dinler
    const club = !!(window.SVClubPanel && window.SVClubPanel.wantsAudio());
    window.api.subscribePreview(club || (!paused && (previewWantsLive || visOpen || hasAnalysis)));
  }
  window.SVAdmin = window.SVAdmin || {};
  window.SVAdmin.syncPreviewSubscription = syncPreviewSubscription;

  // --------------------------------------------------------------------------
  // Arama kutusu kurulumu
  // --------------------------------------------------------------------------
  function setupSearch() {
    const input = $('searchInput');
    const box = $('searchResults');
    if (!input || !box) return;

    input.addEventListener('input', () => renderSearchResults(input.value));
    input.addEventListener('focus', () => {
      if (input.value.trim()) renderSearchResults(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        input.value = '';
        box.classList.add('hidden');
        input.blur();
        return;
      }
      const items = Array.from(box.querySelectorAll('.sr-item'));
      if (!items.length) return;
      const idx = items.findIndex((x) => x.classList.contains('active'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = e.key === 'ArrowDown'
          ? Math.min(items.length - 1, idx + 1)
          : Math.max(0, idx - 1);
        items.forEach((x) => x.classList.remove('active'));
        items[next].classList.add('active');
        items[next].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        (items[idx < 0 ? 0 : idx] || items[0]).click();
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.topsearch')) box.classList.add('hidden');
    });
    /* Dar başlıkta yalnız ikon kalıyor (#957): kutunun neresine tıklanırsa tıklansın
       girdi odaklansın; önceden ikon tıklamayı alıyor, görünmez girdi 0 px kalıyordu. */
    const wrap = input.closest('.topsearch');
    if (wrap) {
      wrap.setAttribute('role', 'search');
      /* Odakta 260 px'e büyüme yalnız yer varsa: sayfa kapsülüyle arada boşluk kalmalı.
         Yoksa ya da yalnız ikon kaldıysa girdi düğmeye bağlı açılır kutuda açılır. */
      const room = () => {
        const bar = wrap.closest('.topbar');
        const pages = bar && bar.querySelector('.sv-pages');
        if (!pages || bar.classList.contains('tb-fit2')) return 0;
        return Math.floor(wrap.getBoundingClientRect().right - pages.getBoundingClientRect().right - 8);
      };
      const decide = () => {
        const w = Math.min(260, room());
        // En az 180 px yazma alanı yoksa açılır kutu
        const pop = w < 180;
        wrap.classList.toggle('ts-pop', pop);
        if (pop) wrap.style.removeProperty('--ts-open'); else wrap.style.setProperty('--ts-open', w + 'px');
      };
      input.addEventListener('focus', decide);
      window.addEventListener('resize', () => { if (document.activeElement === input) decide(); });
      wrap.addEventListener('mousedown', (e) => {
        if (e.target === input || e.target.closest('.search-results')) return;
        e.preventDefault();
        input.focus();
        if (input.value.trim()) renderSearchResults(input.value);
      });
    }
    document.addEventListener('keydown', (e) => {
      const HK = window.SVHotkeys;
      if (!HK || HK.capturing) return;
      const a = HK.match(e, cfg.hotkeys, 'panel');
      // Arama tuşu kod düzenleyicide ve metin kutusunda o kutunun kendi aramasına kalır
      if (a === 'searchAll' || (a === 'search' && !(e.target && e.target.closest && e.target.closest('.code-editor, textarea')))) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });
  }

  // --------------------------------------------------------------------------
  // Sahneler — tüm görünümün adlandırılmış anlık görüntüsü
  // --------------------------------------------------------------------------
  function ensureScenes() {
    if (!Array.isArray(cfg.scenes)) cfg.scenes = [];
    return cfg.scenes;
  }

  function snapshotScene() {
    const data = {};
    SCENE_KEYS.forEach((k) => {
      if (cfg[k] !== undefined) data[k] = window.SV.clone(cfg[k]);
    });
    // Çizelgenin arkaya eklediği alt parça katmanları sahneye kaydedilmez (#957)
    if (Array.isArray(data.layers)) data.layers = data.layers.filter((l) => !(l && l.tlUnder));
    return data;
  }

  actions.saveScene = () => {
    if (window.SVTimelineTarget && window.SVTimelineTarget.active()) {
      push(true); svToast(tr('Klip ayarları kaydedildi; asıl sahne değiştirilmedi.'), 'ok'); return null;
    }
    const arr = ensureScenes();
    // Electron window.prompt'u uygulamaz (çağrı sessizce undefined döner), bu
    // yüzden sahne varsayılan adla oluşturulur ve ad alanı düzenlemeye açılır.
    // Aradan sahne silindiyse sayı doludur: ilk boş numara
    const names = new Set(arr.map((s) => String((s && s.name) || '').trim()));
    let no = arr.length + 1;
    while (names.has(tr('Sahne ') + no)) no++;
    const name = tr('Sahne ') + no;
    const scene = { id: uid('sc_'), name, createdAt: Date.now(), group: window.SVSceneGroupBar.current(), data: snapshotScene() };
    arr.push(scene);
    sceneActionInFlight = true;
    activeSceneId = scene.id;
    push(true);
    sceneActionInFlight = false;
    render();
    renderScenes();
    // Adı hemen yazabilmek için yeni sahnenin ad alanını seç
    requestAnimationFrame(() => {
      const list = $('sceneList');
      const item = list && list.querySelector('.scene-item.active .scene-name');
      if (item) {
        item.focus();
        item.select();
      }
    });
    return scene;
  };

  /* İLK AÇILIŞTA ÖRNEK SAHNELER. Yeni kullanıcının hiç kayıtlı sahnesi yok: Canlı sayfasının
     ızgarası, F tuşları, AL, T-bar ve Otomatik VJ (sahne kaynağı) kullanıcı kendisi sahne
     kaydedene dek boş kalıyordu. Boş durumdaki düğme hazır şablonlardan sekiz sahne kurar;
     her biri, kullanıcının şablonu Kitaplık'ta uygulayıp "Kaydet"e basmasıyla AYNI yoldan
     (SVTemplates.apply + syncStackState) üretilir, ama canlı görüntüye dokunulmaz. Birbirine
     benzemeyen sekiz şablon: ilk bank (F1–F8) dolar. Logo ve şeffaflık kullanıcının kendi
     ayarı olarak korunur (apply bunu zaten yapıyor). */
  const STARTER_SCENES = ['club-milkdrop', 'club-tunnel', 'amb-aurora', 'mus-galaxy', 'club-fireworks', 'gen-synthwave', 'scr-stained', 'geo-lorenz'];
  actions.addStarterScenes = () => {
    const T = window.SVTemplates;
    if (!T || !Array.isArray(T.TEMPLATES)) return 0;
    const arr = ensureScenes();
    const env = { defaultConfig: window.SV.defaultConfig, deepMerge: window.SV.deepMerge, clone: window.SV.clone };
    const have = new Set(arr.map((s) => s && s.starter).filter(Boolean));
    const now = Date.now();
    let n = 0;
    for (const id of STARTER_SCENES) {
      if (have.has(id)) continue;
      const tpl = T.TEMPLATES.find((x) => x.id === id);
      if (!tpl) continue;
      const next = T.apply(cfg, tpl, env);
      if (next.layerStack && next.layerStack.enabled && window.SVLayers && window.SVLayers.syncStackState) {
        window.SVLayers.syncStackState(next);
      }
      const data = {};
      SCENE_KEYS.forEach((k) => { if (next[k] !== undefined) data[k] = window.SV.clone(next[k]); });
      if (Array.isArray(data.layers)) data.layers = data.layers.filter((l) => !(l && l.tlUnder));
      arr.push({ id: uid('sc_'), name: tpl.name, createdAt: now + n, starter: id, group: window.SVSceneGroupBar.current(), data });
      n++;
    }
    if (!n) return 0;
    push(true);
    render();
    renderScenes();
    svToast(tr('{n} örnek sahne eklendi. Canlı sayfasında F1–F8 ile seçip AL ya da T-bar ile geçin.').replace('{n}', String(n)), 'ok');
    return n;
  };
  // Boş sahne listelerinin ortak düğmesi (Canlı ızgarası, Zaman ve Kitaplık listesi)
  function starterButton() {
    return el('button', {
      class: 'btn small primary sv-starter', type: 'button', icon: 'sparkles',
      text: tr('Örnek sahneleri ekle'),
      title: tr('Hazır şablonlardan sekiz sahne kurar; canlı görüntü değişmez.'),
      onclick: () => actions.addStarterScenes(),
    });
  }

  /* Sahnenin küçük resmi: sahne uygulanınca ya da kaydedilince önizlemeden. Makineye özgü kolaylık,
     ayar dosyasına girmiyor: tarayıcı deposunda, sahne başına ~10 KB. */
  const SCENE_THUMB = 'sv-scene-thumb:';
  /* Resim yalnız sahnenin kendisi ekrandayken: geçiş sürerken önizleme iki sahnenin
     karışımını (ve varış sahnesinin efektlerini) gösteriyor. 1,4 sn sonra çekilen kare
     2,5 sn'lik bir geçişin ortasına düşüyordu; T-bar tutulup geri alınınca da geri alınan
     sahnenin resmi olarak eski sahnenin karesi kaydediliyordu ve Sıradaki monitörü onu
     gösteriyordu. Sahne artık etkin değilse çekilmiyor; geçiş sürüyorsa bitene dek bekleniyor. */
  function grabSceneThumb(id, tries) {
    setTimeout(() => {
      if (!window.SVPreview || !window.SVPreview.nextFrame) return;
      if (activeSceneId !== id) return;
      const st = window.SVPreview.stack ? window.SVPreview.stack() : null;
      if (st && st.trans) {
        if ((tries || 0) < 40) grabSceneThumb(id, (tries || 0) + 1);
        return;
      }
      window.SVPreview.nextFrame(() => {
        if (activeSceneId !== id) return;
        const stage = $('pvStage');
        const list = stage ? stage.querySelectorAll('canvas') : [];
        if (!list.length || isBlackedOut()) return;
        const c = document.createElement('canvas');
        c.width = 240;
        c.height = 135;
        const g = c.getContext('2d');
        list.forEach((n) => { if (n.width && n.height && n.style.display !== 'none') { try { g.drawImage(n, 0, 0, c.width, c.height); } catch { /* henüz çizilmedi */ } } });
        try { localStorage.setItem(SCENE_THUMB + id, c.toDataURL('image/webp', 0.7)); } catch { /* depo dolu: renk özeti kalır */ }
      });
    }, tries ? 400 : 1400);
  }
  function sceneThumbShot(id) {
    try { return localStorage.getItem(SCENE_THUMB + id) || ''; } catch { return ''; }
  }
  /* Bir sahnenin katman listesi, uygulamadan (bileşim için, #957) */
  const underCache = new Map();
  function sceneLayersOf(id) {
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc || !sc.data) return null;
    const hit = underCache.get(id);
    if (hit && hit.data === sc.data) return hit.layers;
    const def = window.SV.DEFAULT_CONFIG;
    const tmp = {};
    SCENE_KEYS.forEach((k) => {
      const v = sc.data[k] !== undefined ? sc.data[k] : def[k];
      if (v !== undefined) tmp[k] = window.SV.clone(v);
    });
    if (window.SVLayers && window.SVLayers.syncStackState) window.SVLayers.syncStackState(tmp);
    const layers = (Array.isArray(tmp.layers) ? tmp.layers : []).filter((l) => l && !l.tlUnder);
    underCache.set(id, { data: sc.data, layers });
    return layers;
  }

  actions.applyScene = (id, opts) => {
    // data: kayıtlı olmayan görünüm (iki sahnenin arası, #448); etkin sahne işareti kalkar
    const given = opts && opts.data ? { data: opts.data } : null;
    const sc = given || ensureScenes().find((x) => x.id === id);
    if (!sc || !sc.data) return;
    // Önizleme kipinde Program'a uygulanan sahnenin küçük resmi önizlemeden (taslak) alınmaz
    if (!given && !(draft && draft.armed() && !draft.active())) grabSceneThumb(id);
    /* Yuvanın geçişi yalnız bu gönderim için. Görüntü sahne anahtarlarından
       ÖNCE alınır: sahnede geçiş yoksa anahtarlar varsayılanı (0.7 sn)
       yazar ve sonraki görüntü kullanıcının süresini kaybederdi. */
    let keepTransition = null;
    if (opts && opts.transition && cfg.transition) {
      keepTransition = window.SV.clone(cfg.transition);
    }
    const def = window.SV.DEFAULT_CONFIG;
    // Karartma Program'ın: taslağa uygulanan sahne karartma kaydına değil taslağa yazılır
    const blacked = isBlackedOut() && !draftOn();
    const keepTransparent = !!(cfg.background && cfg.background.transparent);
    const keepKey = cfg.background && cfg.background.transparentKey;
    const keepCover = cfg.background && cfg.background.coverTaskbar;
    SCENE_KEYS.forEach((k) => {
      let val;
      if (sc.data[k] === undefined) {
        val = def[k] !== undefined ? window.SV.clone(def[k]) : undefined;
      } else if (Array.isArray(sc.data[k])) {
        val = sc.data[k].map((item) => window.SV.clone(item));
      } else if (sc.data[k] && typeof sc.data[k] === 'object') {
        val = window.SV.deepMerge(window.SV.clone(def[k] || {}), window.SV.clone(sc.data[k]));
      } else {
        val = sc.data[k];
      }
      if (blacked && blackoutSaved) {
        if (k === 'background') blackoutSaved.bg = val;
        else if (k === 'visualizer') blackoutSaved.vis = val;
        else blackoutSaved[k] = val;
      } else {
        cfg[k] = val;
      }
    });
    if (blacked && blackoutSaved) {
      if (blackoutSaved.images && Array.isArray(blackoutSaved.images.items)) {
        blackoutSaved.images.items = blackoutSaved.images.items.map((it) => window.SV.normalizeImageItem(it));
      }
    } else {
      if (cfg.images && Array.isArray(cfg.images.items)) {
        cfg.images.items = cfg.images.items.map((it) => window.SV.normalizeImageItem(it));
      }
    }
    if (window.SVLayers && window.SVLayers.syncStackState) {
      window.SVLayers.syncStackState(cfg);
    }
    /* Çizelge bileşimi (#957): alt parçalardaki sahnelerin katmanları bu
       sahnenin ARKASINA eklenir (en alttaki önce). Katman kimlikleri parçaya
       göre ayrışır; opaklık parça opaklığıyla çarpılır. Kilitli ve işaretli
       (tlUnder): sahne kaydına girmez, düzenlenmez. */
    if (opts && Array.isArray(opts.under) && opts.under.length && Array.isArray(cfg.layers)) {
      const back = [];
      for (const u of opts.under) {
        const ls = sceneLayersOf(u.id);
        const op = u.opacity == null ? 1 : Math.max(0, Math.min(1, Number(u.opacity) || 0));
        if (!ls || op <= 0) continue;
        for (const l of ls) {
          const c = window.SV.clone(l);
          c.id = String(c.id || 'ly') + '@' + (u.track || u.id);
          c.opacity = (c.opacity == null ? 1 : c.opacity) * op;
          c.locked = true;
          c.tlUnder = true;
          back.push(c);
        }
      }
      cfg.layers = back.concat(cfg.layers.filter((l) => !(l && l.tlUnder)));
    }
    /* Üstteki klibin opaklığı (#957): öndeki sahnenin kendi katmanları bu
       oranla biner, arkadaki parçaların katmanları görünür. Önce hiç
       uygulanmıyordu: üst klibi %30'a indirmek alttakini göstermiyordu. */
    const topOp = opts && Array.isArray(opts.under) && opts.under.topOpacity != null ? Math.max(0, Math.min(1, Number(opts.under.topOpacity))) : 1;
    if (topOp < 1 && Array.isArray(cfg.layers)) {
      cfg.layers = cfg.layers.map((l) => {
        if (!l || l.tlUnder) return l;
        const c = window.SV.clone(l);
        c.opacity = (c.opacity == null ? 1 : c.opacity) * topOp;
        return c;
      });
    }
    /* Şeffaf arkaplan çıkış ayarıdır; sahne görünümünü değiştirmek onu
       kapatıp pencereyi yeniden kurdurmamalı. */
    if (cfg.background) {
      cfg.background.transparent = keepTransparent;
      if (keepKey != null) cfg.background.transparentKey = keepKey;
      if (keepCover != null) cfg.background.coverTaskbar = !!keepCover;
    }
    /* Geçiş ÜSTÜNE YAZMA (klip/yuva geçişi): görselleştirici geçişi sahnenin
       İLK gönderiminde başlatıyor. Önce sahne kendi geçişiyle gönderiliyor,
       klibin süresi ancak sonraki gönderimde yazılıyordu — geçiş hiç
       yavaşlamıyordu. Süre burada, gönderimden ÖNCE ve saniye cinsinden. */
    /* Üstüne yazma YALNIZ bu gönderim için: gönderimden sonra kullanıcının
       geçişi geri konuyor. Önce kalıcıydı; klibin geçişi sahnenin genel
       geçişine sızıyor, sahne güncellenince ona kaydediliyordu. Görüntü
       yukarıda, sahne anahtarlarından önce alındı. */
    if (opts && opts.transition && cfg.transition) {
      const ot = opts.transition;
      if (ot.type === 'cut') cfg.transition.enabled = false;
      else if (ot.duration > 0 || ot.type || ot.ease) {
        cfg.transition.enabled = true;
        if (ot.duration > 0) {
          cfg.transition.duration = ot.duration;
          cfg.transition.unit = 'seconds';
        }
        if (ot.type) cfg.transition.type = ot.type;
        if (ot.ease) cfg.transition.ease = ot.ease;
      }
    }
    const restoreTransition = () => { if (keepTransition) { cfg.transition = keepTransition; keepTransition = null; } };
    /* SAHNE SAYACI (#905). Çıkış sahne değişimini katman yapısından anlıyor (sceneSignature):
       aynı katmanlı, yalnız rengi ya da ayarı farklı iki sahne arasında geçiş olmuyor, kesme
       yapılıyordu. Elle sahne değişiminde (AL, ızgara, F tuşları, Otomatik VJ, deste, kumanda)
       sayaç artıyor ve imzaya giriyor. Zaman çizelgesi (light) kendi geçişini yönetiyor,
       saymıyor: canlı ve dışa aktarım aynı kalıyor. Etkin sahneyi yeniden uygulamak da saymıyor:
       ayarları geri alır, motorları yeniden kurmaz. */
    if (!given && !(opts && opts.light) && cfg._activeSceneId !== id) cfg._sceneSeq = ((cfg._sceneSeq | 0) + 1) % 1000000000;
    sceneActionInFlight = true;
    activeSceneId = id;
    cfg._activeSceneId = id;
    /* quiet: vurgunun bu gönderimde silinmemesi için bayrak açık kalır.
       Çağıran push'tan sonra releaseSceneAction ile kapatır. */
    if (opts && opts.quiet) return; // çağıran gönderiyor; üstüne yazma o gönderimde geçerli
    push(!(opts && opts.dragging));
    restoreTransition();
    sceneActionInFlight = false;
    /* Elle sahne seçimi (light değil): çizelge aynı klipteyken eski sahneyi
       yeniden ateşlemesin — aksi halde önizleme yeni, açık çıkış eski kalır. */
    if (!(opts && opts.light)) noteTimelineLiveEdit();
    /* Zaman çizelgesi klibi ateşlerken (light) Zaman sayfası baştan
       kurulmuyor: render() çizelge panelini de söküp yeniden kuruyordu,
       oynatırken ya da sürüklerken çizelge her klip sınırında bir an
       kayboluyordu. Diğer sayfalarda görünen ayarlar eskimesin diye
       orada yine tam çizim yapılıyor. */
    if (opts && opts.light && activeCategory === 'time') {
      renderScenes({ selectionOnly: true });
      return;
    }
    // T-bar: çubuk tutulurken sayfa yeniden kurulmuyor; kurulsa sürükleme kopardı
    if (opts && opts.noRender) return;
    render();
    renderScenes({ selectionOnly: true });
  };

  /* T-BAR (#905). Canlı sayfasındaki çubuk sıradaki sahneyi elle karıştırıyor.
     Başlarken sahne her zamanki yoldan uygulanıyor (karartma koruması, katman eşitlemesi,
     çizelge notu aynı); yalnız bu gönderimde geçiş açık ve kesme değil, çünkü çubuğun
     sürebileceği bir geçiş olmalı. Dönen kayıtla çubuk başa dönerse eski görünüm, geçiş ayarı
     ve etkin sahne geri yazılıyor; çıkışlar giden sahneyi zaten geri almış oluyor
     (LayerStack.cancelTransition), aynı imzalı görünüm yeni geçiş başlatmıyor. */
  actions.tbarStart = (id) => {
    if (id === DRAFT_CUE) return draftTbarStart();
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc || !sc.data || isBlackedOut()) return null;
    const snap = { data: snapshotScene(), active: activeSceneId, activeCfg: cfg._activeSceneId, seq: cfg._sceneSeq, transition: window.SV.clone(cfg.transition) };
    const t = cfg.transition || {};
    actions.applyScene(id, { transition: { type: t.type && t.type !== 'cut' ? t.type : 'crossfade', duration: 1 }, noRender: true });
    return snap;
  };
  actions.tbarRestore = (snap) => {
    if (snap && snap.draft) { draftTbarRestore(snap); return; }
    if (!snap || !snap.data) return;
    SCENE_KEYS.forEach((k) => {
      if (snap.data[k] !== undefined) cfg[k] = window.SV.clone(snap.data[k]);
      else delete cfg[k];
    });
    if (snap.transition) cfg.transition = window.SV.clone(snap.transition);
    if (window.SVLayers && window.SVLayers.syncStackState) window.SVLayers.syncStackState(cfg);
    // Sayaç da geri: çıkış giden sahnenin imzasına döndü, aynı görünüm yeni geçiş başlatmasın
    if (snap.seq === undefined) delete cfg._sceneSeq;
    else cfg._sceneSeq = snap.seq;
    sceneActionInFlight = true;
    activeSceneId = snap.active || null;
    cfg._activeSceneId = snap.activeCfg;
    push(true);
    sceneActionInFlight = false;
    render();
    renderScenes({ selectionOnly: true });
  };

  /* Kitaplıktaki "Güncelle" düğmeleri: kayıtlı sahnenin üzerine yazmak geri alınamıyor (sahne
     listesi geri alma yığınında değil), önce sorulur. Telefon ve MCP doğrudan actions.updateScene. */
  async function confirmUpdateScene(id) {
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc) return;
    const ok = await svConfirm(tr('Bu sahnenin kayıtlı görünümü şu anki görünümle değiştirilecek. Bu işlem geri alınamaz.') + '\n\n' + tr(sc.name || 'Sahne'), {
      title: tr('Sahneyi Güncelle'), okText: tr('Güncelle'), danger: true,
    });
    if (ok) actions.updateScene(id);
  }

  actions.updateScene = (id) => {
    if (window.SVTimelineTarget && window.SVTimelineTarget.active()) {
      push(true); svToast(tr('Klip ayarları kaydedildi; asıl sahne değiştirilmedi.'), 'ok'); return;
    }
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc) return;
    sc.data = snapshotScene();
    sceneActionInFlight = true;
    activeSceneId = id;
    cfg._activeSceneId = id;
    push(true);
    sceneActionInFlight = false;
    render();
    renderScenes();
  };

  actions.renameScene = (id, name) => {
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc) return;
    sc.name = (name || '').trim() || sc.name;
    sceneActionInFlight = true; // yalnızca ad değişti, görünüm aynı kaldı
    push(true);
    sceneActionInFlight = false;
    renderScenes();
    // Kitaplık kategorisindeki sahne kartı da aynı adı göstermeli
    if (activeCategory === 'library') render();
  };

  actions.deleteScene = async (id) => {
    const sc = ensureScenes().find((x) => x.id === id);
    if (!sc) return;
    if (!(await svConfirm(tr('Bu sahne silinecek.') + '\n\n' + tr(sc.name || 'Sahne'), { danger: true, okText: 'Sil' }))) return;
    cfg.scenes = ensureScenes().filter((x) => x.id !== id);
    // push() görünüm aynıysa erken dönüyor; işaret burada silinir
    if (activeSceneId === id) clearActiveScene();
    if (cfg._activeSceneId === id) cfg._activeSceneId = null;
    pushSceneList();
    render();
    renderScenes();
  };

  /* Yalnız sahne listesi değişti (silme, içe aktarma): ekrandaki görünüm aynı, etkin
     sahnenin işareti silinmez. */
  function pushSceneList() {
    const was = sceneActionInFlight;
    sceneActionInFlight = true;
    try { push(true); } finally { sceneActionInFlight = was; }
  }

  /* Taşıma pencereleri scene-io.js'te. `ids` verilirse yalnız o sahneler (satırdaki düğme). */
  const sceneIoHost = () => ({
    el, scenes: ensureScenes, toast: svToast, uid: () => uid('sc_'), summary: sceneSummary, swatch: sceneGradient,
    migrate: (data) => window.SVMigrateV4.migrateScene(data),
    // Dışa aktarmada seçili grup işaretli gelir; içe aktarma yalnız o grubun aynı adlısını değiştirir
    preselect: inShownGroup, inScope: inShownGroup,
  });
  const inShownGroup = (s) => window.SVSceneGroups.groupOf(cfg, s) === window.SVSceneGroupBar.current();
  actions.exportScenes = async (ids) => {
    const arr = ensureScenes().filter((s) => !Array.isArray(ids) || ids.includes(s.id));
    if (!arr.length) { svToast('Dışa aktarılacak sahne yok.', 'warn'); return; }
    await window.SVSceneIO.runExport(arr, sceneIoHost());
  };

  actions.importScenes = async () => {
    const list = await window.SVSceneIO.runImport(sceneIoHost());
    if (!list) return;
    // Yeni gelenler seçili gruba (merge sahneyi alanlarıyla yeniden kuruyor)
    const old = new Set(ensureScenes().map((s) => s && s.id));
    list.forEach((s) => { if (s && !old.has(s.id)) s.group = window.SVSceneGroupBar.current(); });
    const now = (a) => { const s = a.find((x) => x.id === activeSceneId); return s ? s.data : null; };
    const same = now(ensureScenes()) === now(list);
    cfg.scenes = list;
    if (!same) clearActiveScene();
    pushSceneList();
    render();
    renderScenes();
  };

  // Sağ dock'taki sahne listesi
  /* #sceneList kaydırması: raf yeniden bağlanınca veya innerHTML temizlenince
     tarayıcı scrollTop'u 0'a çeker. selectionOnly yetmezdi çünkü üst kabuk
     (paintShelf) listeyi söküp setTimeout(renderScenes) ile tam kuruyordu.
     Modül düzeyinde son konum + rAF ile geri yazılır. */
  let sceneListScroll = 0;
  let sceneListGroup = '';
  let sceneListShown = []; // listede görünen (seçili gruptaki) sahneler; sıralama bunun üstünde
  function bindSceneListScroll(host) {
    if (!host || host.dataset.svSceneScrollBound) return;
    host.dataset.svSceneScrollBound = '1';
    host.addEventListener('scroll', () => { sceneListScroll = host.scrollTop; }, { passive: true });
  }
  function restoreSceneListScroll(host, want) {
    if (!host || !(want > 0)) return;
    const apply = () => {
      if (!host.isConnected) return;
      if (host.scrollTop !== want) host.scrollTop = want;
      sceneListScroll = host.scrollTop;
    };
    apply();
    requestAnimationFrame(() => { apply(); requestAnimationFrame(apply); });
  }
  function renderScenes(opts) {
    const host = $('sceneList');
    if (!host) return;
    bindSceneListScroll(host);
    const o = opts || {};
    const GB = window.SVSceneGroupBar;
    const group = GB.current();
    const arr = GB.scenes();
    const gbHost = $('sceneGroupBar');
    if (gbHost) GB.mount(gbHost);
    // Başka grup başka liste: kaydırma baştan
    if (group !== sceneListGroup) { sceneListGroup = group; sceneListScroll = 0; host.scrollTop = 0; }
    /* Seçim göstergesi: kimlik listesi aynıysa yalnız .active güncelle —
       kaydırma sıfırlanmasın (MilkDrop preset ızgarasıyla aynı yaklaşım). */
    if (o.selectionOnly) {
      const items = host.querySelectorAll('.scene-item[data-scene-id]');
      if (items.length && items.length === arr.length) {
        let same = true;
        for (let i = 0; i < items.length; i++) {
          if (!arr[i] || items[i].getAttribute('data-scene-id') !== arr[i].id) { same = false; break; }
        }
        if (same) {
          items.forEach((n) => {
            n.classList.toggle('active', n.getAttribute('data-scene-id') === activeSceneId);
          });
          sceneListScroll = host.scrollTop;
          return;
        }
      }
    }
    /* Liste yeniden kurulurken kaydırma yerinde kalsın. */
    const keepScroll = Math.max(host.scrollTop || 0, sceneListScroll || 0);
    host.innerHTML = '';
    // Sıralama sürükle-bırak ya da ok tuşlarıyla; sıra kullanıcının
    sceneListShown = arr;
    sortableList(host, () => sceneListShown, '.scene-item', () => { window.SVSceneGroups.reorder(cfg, sceneListGroup, sceneListShown); pushSceneList(); renderScenes(); });
    // Düzen kullanıcının seçimi (ayarda); varsayılan tek sütun liste: canlı gösteride sıra belirsiz olmasın
    cfg.ui = cfg.ui || {};
    const view = cfg.ui.sceneView === 'grid' ? 'grid' : 'list';
    host.classList.toggle('is-grid', view === 'grid');
    host.classList.toggle('is-list', view !== 'grid');
    const dock = $('dockScenes');
    const head = dock && dock.querySelector('.dock-head');
    if (head) {
      let tg = head.querySelector('.scene-view');
      if (!tg) {
        tg = el('div', { class: 'scene-view', role: 'group', 'aria-label': tr('Sahne düzeni') });
        head.insertBefore(tg, head.querySelector('#sceneSaveBtn'));
      }
      tg.replaceChildren(...[['list', 'list', 'Liste'], ['grid', 'grid', 'Izgara']].map(([v, ic, lb]) => el('button', {
        class: 'icon-btn small' + (view === v ? ' on' : ''), type: 'button', icon: ic, title: tr(lb), 'aria-label': tr(lb), 'aria-pressed': String(view === v),
        onclick: () => { if (cfg.ui.sceneView === v) return; cfg.ui.sceneView = v; pushSceneList(); renderScenes(); },
      })));
    }
    if (!arr.length) {
      host.appendChild(GB.empty('Kayıtlı sahne yok. “Kaydet” ile mevcut görünümü saklayın.'));
      return;
    }
    arr.forEach((sc, i) => {
      const thumb = el('div', {
        class: 'scene-thumb',
        title: tr('Bu sahneyi uygula'),
        onclick: () => actions.applyScene(sc.id),
      });
      window.SVLiveShell.sceneArt(thumb, sc);
      const name = el('input', { class: 'scene-name', type: 'text', value: tr(sc.name || 'Sahne'), title: tr('Sahne adı') });
      name.addEventListener('change', () => actions.renameScene(sc.id, name.value));
      host.appendChild(
        el('div', { class: 'scene-item' + (sc.id === activeSceneId ? ' active' : ''), 'data-scene-id': sc.id }, [
          dragHandle(tr('Sahneyi taşı')),
          // Sıra numarası: ızgarada da hangi sahnenin kaçıncı olduğu açık
          el('span', { class: 'scene-num', text: String(i + 1), title: tr('Sıra') + ' ' + (i + 1) }),
          thumb,
          el('div', { class: 'scene-main' }, [name, el('div', { class: 'scene-meta', text: sceneSummary(sc) })]),
          el('div', { class: 'scene-acts' }, [
            el('button', { class: 'icon-btn small', type: 'button', icon: 'refresh', title: tr('Mevcut görünümle güncelle'), onclick: () => confirmUpdateScene(sc.id) }),
            el('button', { class: 'icon-btn small', type: 'button', icon: 'export', title: tr('Bu sahneyi dışa aktar'), 'aria-label': tr('Bu sahneyi dışa aktar'), onclick: () => actions.exportScenes([sc.id]) }),
            GB.many() ? el('button', { class: 'icon-btn small', type: 'button', icon: 'folder', title: tr('Gruba taşı'), 'aria-label': tr('Gruba taşı'), onclick: (e) => GB.moveMenu(e.currentTarget, sc.id) }) : null,
            el('button', { class: 'icon-btn small', type: 'button', icon: 'trash', title: tr('Sil'), onclick: () => actions.deleteScene(sc.id) }),
            el('button', { class: 'icon-btn small sv-tl-add', type: 'button', icon: 'plus', title: tr('Oynatma kafasına ekle'), 'aria-label': tr('Oynatma kafasına ekle'),
              onclick: (e) => { e.stopPropagation(); if (window.SVTimelinePanel) window.SVTimelinePanel.addSceneAtHead(sc.id); } }),
          ].filter(Boolean)),
        ])
      );
    });
    restoreSceneListScroll(host, keepScroll);
  }

  // --------------------------------------------------------------------------
  // Tüm ayarları içe/dışa aktarma
  // Kullanıcının kendi içeriği (renk şablonları ve sahneler) yedeğe DAHİL EDİLMEZ
  // ve içe aktarma sırasında korunur; ikisinin de kendi dışa aktarımı var.
  // --------------------------------------------------------------------------
  const USER_CONTENT_KEYS = ['userPresets', 'scenes', 'sceneGroups'];

  function cloneWithoutUserContent(value) {
    const cloned = JSON.parse(JSON.stringify(value || {}));
    USER_CONTENT_KEYS.forEach((k) => delete cloned[k]);
    return cloned;
  }

  actions.exportAllSettings = async () => {
    const settings = cloneWithoutUserContent(cfg);
    settings.display = settings.display || {};
    settings.display.ids = selectedDisplayIds.slice();
    settings.display.id = selectedDisplayIds[0] != null ? selectedDisplayIds[0] : null;
    const result = await window.api.exportJson('cayadev-visualizer-ayarlari.json', {
      type: 'cayadev-visualizer-settings',
      version: 1,
      exportedAt: new Date().toISOString(),
      excludes: USER_CONTENT_KEYS.slice(),
      settings,
    });
    if (result && result.error) svToast('Ayarlar dışa aktarılamadı: ' + result.error, 'err');
  };

  actions.importAllSettings = async () => {
    const result = await window.api.importJson('CaYaDev SoundVisualizer Ayarlarını İçe Aktar');
    if (!result || !result.ok) {
      if (result && result.error) svToast('Ayarlar içe aktarılamadı: ' + result.error, 'err');
      return;
    }
    const payload = result.data;
    const incoming = payload && payload.type === 'cayadev-visualizer-settings' ? payload.settings : null;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
      svToast('Bu dosya geçerli bir CaYaDev SoundVisualizer ayar yedeği değil.', 'err');
      return;
    }
    const proceed = await svConfirm('Mevcut ayarlar yedekteki değerlerle değiştirilecek. Renk şablonlarınız ve sahneleriniz korunacak.', { okText: 'İçe aktar', danger: true });
    if (!proceed) return;

    // Kullanıcı içeriğini yedekten bağımsız olarak koru
    adoptImportedSettings(cloneWithoutUserContent(incoming), {
      userPresets: Array.isArray(cfg.userPresets) ? cfg.userPresets : [],
      scenes: Array.isArray(cfg.scenes) ? cfg.scenes : [],
      sceneGroups: Array.isArray(cfg.sceneGroups) ? cfg.sceneGroups : [],
    });
    svToast('Ayarlar başarıyla içe aktarıldı. Renk şablonlarınız ve sahneleriniz değiştirilmedi.', 'ok');
  };

  /* Yedekten gelen yapılandırmayı uygular. `keep`: yedekten bağımsız korunan
     kullanıcı içeriği (yalnız ayarlar); tam yedekte yok, sahneler yedekten. */
  function adoptImportedSettings(incoming, keep) {
    window.SVMigrateV4.migrate(incoming);
    /* Telefon bağlantısı bu makinenin ayarı: başka bir bilgisayarın yedeği ya da ayar dosyası
       ağa dinleyici açmasın, buradaki açık bağlantıyı da kapatmasın (#1054). */
    if (incoming && typeof incoming === 'object') {
      if (cfg && cfg.phoneLink) incoming.phoneLink = JSON.parse(JSON.stringify(cfg.phoneLink));
      else delete incoming.phoneLink;
      // Ses kablosu da öyle: gelen dosya bu bilgisayarın sesini başka programlara açmasın
      if (cfg && cfg.audioCable) incoming.audioCable = JSON.parse(JSON.stringify(cfg.audioCable));
      else delete incoming.audioCable;
    }
    const imported = window.SV.deepMerge(window.SV.defaultConfig(), incoming);
    cfg = window.SVTimelineTarget ? window.SVTimelineTarget.adoptIncoming(imported, cfg) : imported;
    window.SVLayers.ensureStack(cfg);
    // Başka makineden gelen yedek bu makinede çalışmayan kaynak taşıyabilir
    platformAdjust(cfg);
    if (keep) {
      cfg.userPresets = keep.userPresets;
      cfg.scenes = keep.scenes;
      cfg.sceneGroups = keep.sceneGroups || [];
    }
    if (cfg.images && Array.isArray(cfg.images.items)) {
      cfg.images.items = cfg.images.items.map((item) => window.SV.normalizeImageItem(item));
    }
    adoptDisplaySelection(cfg.display);
    renderDisplays();
    push(true);
    render();
    renderScenes();
  }

  // --------------------------------------------------------------------------
  // Tam yedek (full-backup.js)
  // --------------------------------------------------------------------------
  const BACKUP_ERRORS = {
    NOT_BACKUP: 'Bu dosya bir SoundVisualizer tam yedeği değil.',
    FORMAT: 'Bu yedek daha yeni bir sürümle alınmış. Önce uygulamayı güncelleyin.',
    REDUNDANCY_ROLE: 'Bu makine yedek rolündeyken geri yükleme yapılamaz. Önce Yedeklilik rolünü kapatın.',
    BUSY: 'Başka bir yedekleme işi sürüyor.',
    NO_FILE: 'Yedek dosyası yeniden seçilmeli.',
  };
  const BACKUP_PHASES = {
    presets: 'Presetler', logos: 'Logolar', media: 'Videolar', lyrics: 'Sözler', textures: 'MilkDrop dokuları', settings: 'Ayarlar',
  };
  let backupStatusEl = null;
  if (window.api && window.api.onBackupProgress) {
    window.api.onBackupProgress((p) => {
      if (!backupStatusEl || !backupStatusEl.isConnected || !p || p.phase === 'done') return;
      const pct = p.total > 0 ? Math.min(100, Math.floor((p.done / p.total) * 100)) : 0;
      backupStatusEl.textContent = tr(BACKUP_PHASES[p.phase] || 'Yazılıyor') + ' · %' + pct
        + (p.total > 0 ? ' · ' + backupBytes(p.done) + ' / ' + backupBytes(p.total) : '');
    });
  }
  const backupError = (code) => (BACKUP_ERRORS[code] ? tr(BACKUP_ERRORS[code]) : tr('İşlem tamamlanamadı') + ': ' + String(code || '?'));

  actions.exportFullBackup = async (includeVideos, statusEl) => {
    backupStatusEl = statusEl || null;
    if (statusEl) statusEl.textContent = '';
    const r = await window.api.backupExport({ includeVideos: !!includeVideos });
    if (!r || r.canceled) { if (statusEl) statusEl.textContent = ''; return; }
    if (!r.ok) {
      if (statusEl) statusEl.textContent = '';
      svToast(tr('Tam yedek alınamadı') + ': ' + backupError(r.error), 'err');
      return;
    }
    const line = tr('{s} sahne, {p} preset, {l} logo, {v} video, {y} söz, {t} doku · {b}')
      .replace('{s}', String(r.scenes)).replace('{p}', String(r.presets)).replace('{l}', String(r.logos))
      .replace('{v}', String(r.videos)).replace('{y}', String(r.lyrics)).replace('{t}', String(r.textures)).replace('{b}', backupBytes(r.bytes));
    if (statusEl) statusEl.textContent = line + (r.fonts > 0 ? ' · ' + r.fonts + ' ' + tr('yazı tipi') : '');
    svToast(tr('Tam yedek kaydedildi.') + (r.videosLeftOut ? ' ' + tr('{n} video yedeğe alınmadı.').replace('{n}', String(r.videosLeftOut)) : ''), 'ok');
  };

  actions.restoreSession = async (h) => {
    const when = h.at ? new Date(h.at).toLocaleString() : '?';
    const ok = await svConfirm(tr('Ayarlarınız, sahneleriniz ve zaman çizelgeniz şu oturumun kapandığı hâle döner:') + ' ' + when + '\n\n' + tr('Şu anki hâliniz de listeye eklenir; istediğiniz zaman geri dönebilirsiniz.'), { okText: tr('Bu Oturuma Dön'), title: tr('Oturum Geçmişi') });
    if (!ok) return;
    const r = await window.api.sessionHistoryGet(h.id);
    if (!r || !r.ok) { svToast(tr('Geri yüklenemedi') + (r && r.error ? ': ' + backupError(r.error) : ''), 'err'); return; }
    adoptImportedSettings(r.settings, null);
    svToast(tr('Oturum geri yüklendi.'), 'ok');
  };

  actions.restoreFullBackup = async (statusEl) => {
    backupStatusEl = statusEl || null;
    const o = await window.api.backupOpen();
    if (!o || o.canceled) return;
    if (!o.ok) { svToast(backupError(o.error), 'err'); return; }
    const sm = o.summary || {};
    const when = sm.createdAt ? new Date(sm.createdAt) : null;
    /* Telefonun bölüm bölüm yedeği: yalnız taşıdığı bölümler değişir. Bütün ayar bölümleri ve
       presetler seçildiyse tam yedek gibi davranır (mergeSettings aynı kuralı uygular). */
    const BS = window.SVBackupSections;
    const secs = Array.isArray(sm.sections) && BS ? sm.sections : null;
    const partial = !!secs && !(BS.CONFIG_SECTIONS.every((x) => secs.indexOf(x) >= 0) && secs.indexOf('presets') >= 0);
    const SEC_NAMES = { settings: 'Ayarlar', scenes: 'Sahneler', colors: 'Renk şablonları', timeline: 'Zaman çizelgesi', presets: 'Presetler', logos: 'Logolar', lyrics: 'Sözler', videos: 'Videolar', textures: 'Dokular' };
    const parts = [
      tr('Yedek: {d}, sürüm {v}.').replace('{d}', when && !isNaN(when) ? when.toLocaleString() : '?').replace('{v}', sm.appVersion || '?'),
      tr('{s} sahne, {c} renk şablonu, {p} preset, {l} logo, {v} video, {y} söz, {t} doku.')
        .replace('{s}', String(sm.scenes || 0)).replace('{c}', String(sm.colorPresets || 0)).replace('{p}', String(sm.presets || 0))
        .replace('{l}', String(sm.logos || 0)).replace('{v}', String(sm.videos || 0)).replace('{y}', String(sm.lyrics || 0)).replace('{t}', String(sm.textures || 0)),
      partial
        ? tr('Bu yedek yalnız şu bölümleri içeriyor: {b}. Yalnız bunlar yedektekiyle değişir, diğer ayarlarınız olduğu gibi kalır. Kitaplıklara yedekteki öğeler eklenir, yedekte olmayan öğeleriniz silinmez.')
          .replace('{b}', secs.map((x) => tr(SEC_NAMES[x] || x)).join(', '))
        : tr('Ayarlarınız, sahneleriniz ve renk şablonlarınız yedektekiyle değiştirilir. Kitaplıklara yedekteki öğeler eklenir: aynı öğe varsa yedekteki geçerli olur, yedekte olmayan öğeleriniz silinmez.'),
    ];
    if (sm.videosLeftOut) parts.push(tr('Bu yedek videosuz alınmış: {n} video bu bilgisayarda yoksa sahnelerde eksik kalır.').replace('{n}', String(sm.videosLeftOut)));
    const ok = await svConfirm(parts.join(' '), { okText: tr('Geri Yükle'), title: tr('Tam Yedekten Geri Yükle'), danger: true });
    if (!ok) return;
    if (statusEl) statusEl.textContent = '';
    const r = await window.api.backupRestore(o.token);
    if (!r || !r.ok) {
      if (statusEl) statusEl.textContent = '';
      svToast(tr('Geri yüklenemedi') + ': ' + backupError(r && r.error), 'err');
      return;
    }
    let incoming = r.settings && typeof r.settings === 'object' ? r.settings : {};
    /* Göç birleştirmeden ÖNCE: birleşik ayar buradaki sürüm damgasını taşıyor, eski yedeğin
       sahneleri çevrilmeden kalırdı. */
    if (partial) window.SVMigrateV4.migrate(incoming);
    if (partial) incoming = BS.mergeSettings(JSON.parse(JSON.stringify(cfg)), incoming, secs, true);
    // Dokular uygulamanın klasörüne yazıldı: pencereler listeyi yeniden istesin
    if (r.counts && r.counts.textures) {
      incoming.milkdropLibrary = incoming.milkdropLibrary && typeof incoming.milkdropLibrary === 'object' ? incoming.milkdropLibrary : {};
      incoming.milkdropLibrary.textureRev = Math.max(+incoming.milkdropLibrary.textureRev || 0, +((cfg.milkdropLibrary || {}).textureRev) || 0) + 1;
    }
    adoptImportedSettings(incoming, null);
    if (statusEl) statusEl.textContent = '';
    svToast(tr('Tam yedek geri yüklendi.') + (r.counts && r.counts.skipped ? ' ' + tr('{n} öğe okunamadı ve atlandı.').replace('{n}', String(r.counts.skipped)) : ''), 'ok');
  };

  // --------------------------------------------------------------------------
  // Arkaplan ayarları içe/dışa aktarma
  // --------------------------------------------------------------------------
  actions.exportBackground = async () => {
    await window.api.exportJson('arkaplan-ayarlari.json', { type: 'sv-background', version: 1, background: cfg.background });
  };
  actions.importBackground = async () => {
    const r = await window.api.importJson('Arkaplan Ayarlarını İçe Aktar');
    if (!r || !r.ok) { if (r && r.error) svToast('İçe aktarılamadı: ' + r.error, 'err'); return; }
    const bg = r.data && (r.data.background || (r.data.type && r.data.gradient ? r.data : null));
    if (!bg) { svToast('Geçerli bir arkaplan dosyası değil.', 'err'); return; }
    const def = window.SV.defaultConfig().background;
    cfg.background = window.SV.deepMerge(def, bg);
    push(true);
    render();
  };

  // --------------------------------------------------------------------------
  // Ek görsel nesneler
  // --------------------------------------------------------------------------
  function pickImageFile(cb) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => { if (await imageOk(reader.result)) cb(reader.result); };
      reader.readAsDataURL(file);
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 1000);
  }
  function ensureImages() {
    if (!cfg.images) cfg.images = { enabled: false, items: [] };
    if (!Array.isArray(cfg.images.items)) cfg.images.items = [];
    return cfg.images;
  }

  actions.addImage = () => {
    pickImageFile((dataUrl) => {
      const imgs = ensureImages();
      const item = window.SV.imageItem({ src: dataUrl, name: 'Görsel ' + (imgs.items.length + 1) });
      imgs.items.push(item);
      imgs.enabled = true;
      push(true);
      render();
    });
  };
  actions.replaceImage = (id) => {
    pickImageFile((dataUrl) => {
      const imgs = ensureImages();
      const it = imgs.items.find((x) => x.id === id);
      if (!it) return;
      it.src = dataUrl;
      push(true);
      render();
    });
  };
  actions.removeImage = (id) => {
    const imgs = ensureImages();
    imgs.items = imgs.items.filter((x) => x.id !== id);
    push(true);
    render();
  };

  // --------------------------------------------------------------------------
  // Video dışa aktarma
  // --------------------------------------------------------------------------
  function setExportStatus(text, cls, icon) {
    exportStatusText = text || '';
    exportStatusCls = cls || '';
    exportStatusIcon = icon || '';
    const s = $('exportStatus');
    if (!s) return;
    window.SVIcons.set(s, exportStatusIcon, exportStatusText);
    s.className = 'export-status' + (exportStatusCls ? ' ' + exportStatusCls : '');
  }

  function setExportUI(active) {
    const run = $('exportRunBtn');
    const cancel = $('exportCancelBtn');
    const bar = $('exportProgressBar');
    const fill = $('exportProgressFill');
    if (run) run.disabled = active;
    if ($('exportAnalysisBtn')) $('exportAnalysisBtn').disabled = active;
    if (cancel) cancel.style.display = active ? 'inline-flex' : 'none';
    if (bar) bar.style.display = active ? 'block' : 'none';
    if (!active) exportPct = 0;
    if (fill) fill.style.width = (active ? exportPct : 0) + '%';
  }

  actions.runExport = async () => {
    if (exporting) return;
    // Ses kaynağı (#1172): çizelgede ses varsa ve geçersiz kılınmadıysa çizelge sesi
    const tla = exportTimelineAudio();
    const audioFrom = exportAudioFrom();
    if (audioFrom === 'file' && !exportAudioPath) {
      setExportStatus('Önce bir ses dosyası seçin.', 'err');
      return;
    }
    const base = audioFrom !== 'file'
      ? ((tla && tla.name) || exportTimelineName() || tr('Zaman çizelgesi sesi'))
      : (exportAudioName || 'gorsellestirme').replace(/\.[^.]+$/, '');
    const fmt = exportFormat();
    const fmtId = fmt ? fmt.id : 'mp4-h264';
    const dur = exportDuration();
    const sceneName = activeSceneName();
    /* Varsayılan ad: "Parça - Sahne - 128 BPM" (#528); kullanıcı değiştirebilir */
    const FX = window.SVExportFormats;
    const suggested = FX
      ? FX.outputName({ title: base, scene: sceneName, bpm: dur.mode === 'bars' ? dur.bpm : 0 }, fmt ? fmt.ext : 'mp4')
      : base + '.' + (fmt ? fmt.ext : 'mp4');
    const outputPath = await window.api.pickExportOutput(suggested, fmtId);
    if (!outputPath) return;

    push(true); // en güncel görsel ayarları ana sürece gönder

    // Karışım işin ilk aşaması: başlamadan önce birkaç saniye sürebilir
    // Düğmeler hemen geçer: hazırlık sürerken de iptal edilebilsin, ikinci iş başlamasın
    exporting = true;
    setExportUI(true);
    setExportStatus(audioFrom === 'timeline' ? 'Zaman çizelgesi sesi karıştırılıyor…' : 'Hazırlanıyor…');
    const r = await window.api.startExport({
      audioFrom,
      audioPath: audioFrom === 'file' ? exportAudioPath : undefined,
      outputPath,
      format: fmtId,
      duration: { mode: dur.mode, seconds: dur.seconds, bars: dur.bars, bpm: dur.bpm },
      chapters: !!(cfg.export && cfg.export.chapters) && (!fmt || fmt.kind === 'video'),
      chapterList: !!(cfg.export && cfg.export.chapterList) && (!fmt || fmt.kind === 'video'),
      loop: !!(cfg.export && cfg.export.loop) && !(cfg.export && cfg.export.chapters) && (!fmt || fmt.kind !== 'sequence'),
      loopCrossfade: cfg.export && cfg.export.loopCrossfade,
      analysis: !!(cfg.export && cfg.export.analysis),
      includeTimeline: !!(cfg.export && cfg.export.includeTimeline === true),
      timelineId: (cfg.export && cfg.export.timelineId) || (cfg.timeline && cfg.timeline.id),
      sceneName,
      resolution: cfg.export.resolution,
      fps: cfg.export.fps,
      quality: cfg.export.quality,
      encoder: cfg.export.encoder,
      speed: cfg.export.speed,
    });
    if (!r || !r.ok) {
      exporting = false;
      setExportUI(false);
      if (r && r.cancelled) setExportStatus('İptal edildi.');
      else setExportStatus((r && r.error) || 'Başlatılamadı', 'err', 'warning');
    }
  };

  /* Yalnız ses analizi: seçili ses dosyası, dışa aktarmanın kare hızıyla.
     Dosyalar seçilen adla: "<ad>.json", yanına aynı adla .csv ve .mid. */
  actions.runAnalysisExport = async () => {
    if (exporting) return;
    /* Analiz yalnız seçilen dosyayı çözümler; video aktarımı gibi çizelge sesini karıştırmaz.
       Çizelge sesi kullanılırken bu açıkça söylenir (eskiden yalnız "ses dosyası seçin" deniyordu). */
    const fromTimeline = exportAudioFrom() !== 'file';
    if (!exportAudioPath) {
      setExportStatus(fromTimeline
        ? 'Yalnız ses analizi bir ses dosyası ister; zaman çizelgesi sesi bu işte kullanılmaz. Bir ses dosyası seçin.'
        : 'Önce bir ses dosyası seçin.', 'err');
      return;
    }
    const base = (exportAudioName || 'ses').replace(/\.[^.]+$/, '');
    const FX = window.SVExportFormats;
    const outputPath = await window.api.pickAnalysisOutput(FX ? FX.sanitizeFileName(base, 'ses') : base);
    if (!outputPath) return;
    push(true);
    const r = await window.api.startAnalysisExport({ audioPath: exportAudioPath, outputPath, fps: cfg.export.fps });
    if (!r || !r.ok) {
      setExportStatus((r && r.error) || 'Başlatılamadı', 'err', 'warning');
      return;
    }
    exporting = true;
    setExportUI(true);
    setExportStatus(fromTimeline ? 'Seçili ses dosyası çözümleniyor (zaman çizelgesi sesi değil)…' : 'Ses çözümleniyor…');
  };

  async function init() {
    // Durağan HTML'deki ikonlar (üst çubuk, bantlar, dock): ayarları beklemeden
    if (window.SVIcons) window.SVIcons.hydrate(document);
    /* Seçili arayüz dilini ana sürece EN BAŞTA bildir (diyaloglar, ekran
       adları, yayın sayfaları). Ekran listesi bundan önce istenince dil
       değiştikten sonra adlar eski dilde kalıyordu ("Display 1 (Primary)"). */
    try { window.api.setUiLanguage(window.SVI18n.locale); } catch { /* i18n yok */ }
    const saved = await window.api.getSettings();
    if (saved) cfg = window.SV.deepMerge(window.SV.defaultConfig(), saved);
    // Yarım kalmış Timeline klip düzenleme oturumu: elle ayarı geri koy
    if (window.SVTimelineTarget) { window.SVTimelineTarget.recover(cfg); window.SVTimelineTarget.modeChanged(!!(cfg.timeline && cfg.timeline.useTimeline)); }
    window.SVLayers.ensureStack(cfg);
    if (window.SVLayers && window.SVLayers.syncStackState) {
      window.SVLayers.syncStackState(cfg);
    }

    // Eski/eksik görsel nesneleri varsayılan alanlarla tamamla
    if (cfg.images && Array.isArray(cfg.images.items)) {
      cfg.images.items = cfg.images.items.map((it) => window.SV.normalizeImageItem(it));
    }
    if (!Array.isArray(cfg.userPresets)) cfg.userPresets = [];
    if (!Array.isArray(cfg.scenes)) cfg.scenes = [];

    displays = await window.api.getDisplays();
    /* Eski kayıtlar tek kimlik tutuyordu, yeni kimlik kalıcı değil; ikisini
       de eşleştirici çözer. İlk açılışta birincil ekran seçilir. */
    const displayFixed = adoptDisplaySelection(cfg.display);
    const audioDiagnostic = await window.api.diagnoseAudio();
    audioDevices = audioDiagnostic?.devices || [];
    // Prefetch capture label from selected sources so meter promote has a name.
    audioCaptureDevice = resolveSelectedCaptureLabel();
    await refreshAudioApps();
    try {
      lightingIdentity = await window.api.getLightingIdentityStatus();
    } catch {
      lightingIdentity = { portable: false, packaged: false, hasIdentity: false, canInstall: false };
    }
    try {
      lightingInfo = await window.api.scanLighting();
    } catch {
      lightingInfo = { ok: false, supported: false, devices: [] };
    }
    try {
      lightingAvailability = await window.api.getLightingAvailability();
    } catch {
      lightingAvailability = { ok: false, devices: [], availableCount: 0, totalCount: lightingInfo.devices?.length || 0 };
    }
    if (!lightingInfo.devices?.length && cfg.lighting) {
      cfg.lighting.enabled = false;
    }

    // GPU (NVENC) kodlayıcı var mı? Yoksa CPU'ya zorla.
    // Çalma kafasını izleyen kayıt (#530) kart açılmadan da çalışsın
    if (window.SVRecordPanel && cfg.recording && cfg.recording.followTimeline) window.SVRecordPanel.ensureFollow(true);
    /* Biçim listesi açılışı BEKLETMİYOR: kodlayıcı yoklaması (GPU'lar sırayla)
       birkaç saniye sürebiliyor. Kart gelene kadar yalnız MP4'ü gösterir,
       liste gelince yeniden çizilir. */
    window.api.exportCapabilities().then((c) => {
      exportCaps = c || null;
      if (activeCategory === 'output') render();
    }).catch(() => { exportCaps = null; });
    platformDefaults = null;

    // Arayüz durumunu geri yükle
    const advBox = $('advToggle');
    if (advBox) advBox.checked = advancedOn;
    if (!CATEGORIES.some((c) => c.id === activeCategory) || categoryCapHidden(activeCategory)) activeCategory = CATEGORIES[0].id;
    if (platformAdjust(cfg)) push(true);


    // Studio presetleri (kullanıcının kendi shader/varyasyon tasarımları).
    // render() bunlara bakacağı için ÇİZİMDEN ÖNCE yüklenmeli.
    /* Liste isteği sürerken gelen kayıtlar kaybolmasın. Dinleyici
       cevaptan sonra kurulursa yayın düşer, setUser eski listeyi yazar
       ve preset yeniden başlatılana kadar arayüzde görünmez. */
    let presetsReady = false;
    const earlyPresetDeltas = [];
    let presetGen = 0;
    let presetCatchBusy = false;
    const onPresetDelta = (d) => {
      if (!presetsReady) { earlyPresetDeltas.push(d); return; }
      if (d && d.gen) presetGen = Math.max(presetGen, Number(d.gen) || 0);
      const S = window.SVPresets;
      const ups = (d && Array.isArray(d.upsert)) ? d.upsert : [];
      const studio = ups.some((p) => p && p.kind !== 'milkdrop') ||
        (d && Array.isArray(d.remove) ? d.remove : []).some((id) => {
          const p = S && S.get ? S.get(id) : null;
          return !!p && p.kind !== 'milkdrop';
        });
      /* Seçili MilkDrop kaynağı dosyada değiştiyse panelin kopyası da
         değişsin. Yayın bunu ayara yazıyor; burada da tutmak, aradaki
         kaydırıcının eski metni geri göndermesini keser. */
      if (cfg && cfg.milkdrop) {
        for (let i = 0; i < ups.length; i++) {
          const p = ups[i];
          if (p && p.kind === 'milkdrop' && p.id === cfg.milkdrop.presetId && typeof p.source === 'string' && p.source !== cfg.milkdrop.source) {
            cfg.milkdrop = Object.assign({}, cfg.milkdrop, { source: p.source, name: p.name || cfg.milkdrop.name });
            break;
          }
        }
      }
      if (S && S.applyDelta) S.applyDelta(d);
      scheduleRender(PRESET_CATS);
      if (studio && window.SVPreview && window.SVPreview.notePresets) window.SVPreview.notePresets();
      else if (window.SVPreview) window.SVPreview.setConfig(previewTarget());
    };
    async function catchPresets() {
      if (!window.api.presetsSince || presetCatchBusy) return;
      presetCatchBusy = true;
      try {
        const page = await window.api.presetsSince(presetGen);
        if (!page) return;
        const nextGen = Number(page.gen) || 0;
        if (page.reset || page.bulk) {
          presetGen = nextGen;
          window.SVPresets.setUser(await window.api.listPresets());
          scheduleRender(PRESET_CATS);
          if (window.SVPreview && window.SVPreview.notePresets) window.SVPreview.notePresets();
          else if (window.SVPreview) window.SVPreview.setConfig(previewTarget());
          return;
        }
        presetGen = nextGen;
        const up = page.upsert || [];
        const rm = page.remove || [];
        if (!up.length && !rm.length) return;
        onPresetDelta({ upsert: up, remove: rm, gen: nextGen });
      } catch { /* ana süreç kapandıysa bir sonraki tur dener */ }
      finally { presetCatchBusy = false; }
    }
    if (window.api.onPresetsDelta) window.api.onPresetsDelta(onPresetDelta);
    let headGen = 0;
    try {
      if (window.api.presetsHead) {
        const head = await window.api.presetsHead();
        headGen = head && Number(head.gen) || 0;
      }
    } catch { headGen = 0; }
    try {
      window.SVPresets.setUser(await window.api.listPresets());
    } catch { /* preset yoksa yerleşiklerle devam */ }
    presetsReady = true;
    let maxEarly = 0;
    for (let i = 0; i < earlyPresetDeltas.length; i++) {
      const d = earlyPresetDeltas[i];
      if (d && d.gen) maxEarly = Math.max(maxEarly, Number(d.gen) || 0);
      onPresetDelta(d);
    }
    try {
      if (window.api.presetsSince) {
        const page = await window.api.presetsSince(headGen);
        if (page) {
          presetGen = Math.max(maxEarly, Number(page.gen) || 0);
          if (page.reset || page.bulk) {
            try { window.SVPresets.setUser(await window.api.listPresets()); } catch { /* liste yok */ }
            render();
            if (window.SVPreview && window.SVPreview.notePresets) window.SVPreview.notePresets();
          } else if ((page.upsert && page.upsert.length) || (page.remove && page.remove.length)) {
            onPresetDelta({ upsert: page.upsert || [], remove: page.remove || [], gen: page.gen });
          }
        }
      }
    } catch { /* yakalama yoksa yayın yeter */ }
    presetGen = Math.max(presetGen, maxEarly);
    /* Yedek yoklama. Ana süreç her MCP isteğinden sonra ve dosya izleyicisi
       bir değişiklik görünce farkı zaten yayınlıyor; bu yalnız kaçan bir
       yayını yakalar. 400 ms'de bir, 10 bin presetlik klasörün adlarını
       ana süreçte baştan okutuyordu (#695). */
    setInterval(() => {
      if (cfg && cfg.mcp && cfg.mcp.enabled && !document.hidden) catchPresets();
    }, MCP_PRESET_POLL_MS);
    window.addEventListener('focus', () => { catchPresets(); });
    window.api.onPresets((list) => {
      window.SVPresets.setUser(list);
      scheduleRender(PRESET_CATS);
      if (window.SVPreview && window.SVPreview.notePresets) window.SVPreview.notePresets();
      else if (window.SVPreview) window.SVPreview.setConfig(previewTarget());
    });

    // Uzaktan kumandadan (telefon / OBS sayfası) gelen değişiklik: panelin
    // kendi kopyası tazelenir ve geri gönderilmez — yoksa sonsuz döngü olur.
    function acceptExternalConfig(incoming) {
      /* Önizleme modu: MCP, telefon ve uzak istemciler Program'ı değiştirir; taslak yerinde kalır. */
      if (draftOn()) {
        draft.adoptProgram(window.SV.deepMerge(window.SV.defaultConfig(), incoming));
        // Kitaplık ortak: dışarıda kaydedilen sahne taslağa da gelsin, sonraki eşitleme silmesin
        for (const k of SHARED) { const v = draft.program()[k]; if (v !== undefined) cfg[k] = window.SV.clone(v); }
        sentSig = null;
        lastOutSig = null;
        heavySent = null;
        renderScenes();
        return;
      }
      const nextCfg = window.SV.deepMerge(window.SV.defaultConfig(), incoming);
      cfg = window.SVTimelineTarget ? window.SVTimelineTarget.adoptIncoming(nextCfg, cfg) : nextCfg;
      window.SVLayers.ensureStack(cfg);
      // Ana süreç yeni bir yapılandırmada; sonraki gönderim tam olsun
      sentSig = null;
      lastOutSig = null;
      heavySent = null;
      /* MCP ve telefon aynı yapılandırmayı yollar. Ekran seçimi ayrı bir
         değişkende duruyordu; render() cfg'yi çizse de menü eski kutuyu
         işaretli bırakıyordu. Tıklamadaki gibi seçimi ve sahne vurgusunu
         gelen duruma çek, sonra aynı çizimi çalıştır. */
      if (cfg.display && displays.length) {
        adoptDisplaySelection(cfg.display);
        renderDisplays();
      }
      if (Object.prototype.hasOwnProperty.call(cfg, '_activeSceneId')) {
        activeSceneId = cfg._activeSceneId || null;
      }
      const blackBtn = $('blackoutBtn');
      if (blackBtn) blackBtn.classList.toggle('on', !!(cfg && cfg.isBlackout) || isBlackedOut());
      scheduleRender();
      renderScenes();
      /* render() önizlemeyi katman paneli cfg'yi düzeltmeden önce kuruyor.
         Panel açılıp kapanmadan çıkış ve önizleme aynı cfg'yi görsün. */
      previewConfig();
      /* Timeline-follow recording turned on/off by MCP or another client
         must take effect now, not only when the Output card renders. */
      if (window.SVRecordPanel && window.SVRecordPanel.ensureFollow) {
        window.SVRecordPanel.ensureFollow(!!(cfg.recording && cfg.recording.followTimeline));
      }
    }
    window.SVPanel._acceptExternalConfig = acceptExternalConfig;
    window.api.onExternalConfig(acceptExternalConfig);

    // Aynı ayar klasörünü kullanan başka kopyalar ve ayar çakışması (#564)
    initInstanceBanners();

    // Kontrol yüzeyleri (MIDI / OSC)
    if (window.SVControl) window.SVControl.init();
    if (window.SVExtrasPanel) window.SVExtrasPanel.checkRecovery();
    // Tempo motoru ve otomatik VJ döngüsü
    if (window.SVAutoVJ) window.SVAutoVJ.init();
    if (window.SVAspectPanel) window.SVAspectPanel.init();
    if (window.SVMappingPanel) window.SVMappingPanel.init();
    if (window.SVMilkdropPanel) window.SVMilkdropPanel.init();
    // Yayın sunucusu durumu
    if (window.SVStream) window.SVStream.init();
    if (window.SVRedundancyPanel) window.SVRedundancyPanel.init();
    if (window.SVBridgePanel) window.SVBridgePanel.init();
    // Köprü penceresinin / tepsinin "Köprü Ayarlarını Aç"ı doğrudan karta götürür
    if (window.api.onGoto) window.api.onGoto((d) => { if (d && d.category && d.section) jumpTo({ category: d.category, section: d.section, path: null, advanced: false }); });
    // Kamera listesi (medya katmanı için)

    const sectionsEl = $('sections');
    if (sectionsEl) {
      sectionsEl.addEventListener('pointerdown', (e) => { noteTouch(e); holdPointer(); }, true);
      sectionsEl.addEventListener('keydown', noteTouch, true);
      sectionsEl.addEventListener('change', releasePointer, true);
      sectionsEl.addEventListener('focusout', releasePointer, true);
    }
    window.addEventListener('beforeunload', flushConfig);
    window.addEventListener('pointerup', releasePointer, true);
    window.addEventListener('pointercancel', releasePointer, true);
    window.addEventListener('blur', releasePointer);

    renderDisplays();
    render();
    renderScenes();
    // Eşleştirilen ya da ilk kez seçilen ekran kayda geçsin
    if (displayFixed) push(true);
    setupPreview();
    setupSearch();
    applyAudioDiagnostic(audioDiagnostic, false);

    visOpen = await window.api.visualizerIsOpen();
    setStatus(visOpen);
    /* İlk açılış karşılaması ve tur (#1118): panel çizildikten ve ses kaynakları
       okunduktan sonra. Karar diskteki ayarla (varsayılanlarla birleştirilmemiş). */
    if (window.SVOnboarding) window.SVOnboarding.boot(saved).catch((e) => console.warn('[onboarding]', e));

    let lastLightingAvailabilityKey = `${lightingAvailability.availableCount || 0}/${lightingAvailability.totalCount || 0}`;
    const refreshLightingAvailability = async () => {
      if (!cfg.lighting?.enabled) return;
      try {
        const next = await window.api.getLightingAvailability();
        const key = `${next.availableCount || 0}/${next.totalCount || 0}`;
        lightingAvailability = next;
        if (key !== lastLightingAvailabilityKey) {
          lastLightingAvailabilityKey = key;
          scheduleRender(['lighting']);
        }
      } catch {}
    };
    setInterval(refreshLightingAvailability, 1500);
    window.addEventListener('focus', refreshLightingAvailability);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refreshLightingAvailability();
    });

    // Olaylar
    setupDisplayMenu();
    $('openBtn').addEventListener('click', async (e) => {
      /* Seçim boşken açılacak ekran yok. Sessiz kalmak yerine menüyü aç.
         Belgeye ulaşan tıklama menüyü hemen geri kapatırdı. */
      if (!selectedDisplayIds.length) {
        e.stopPropagation();
        const menu = $('displayMenu');
        if (menu) menu.classList.remove('hidden');
        const dBtn = $('displayBtn');
        if (dBtn) dBtn.setAttribute('aria-expanded', 'true');
        svToast(tr('Önce görselleştirmenin açılacağı ekranı seçin.'), 'warn');
        return;
      }
      await window.api.openVisualizer(selectedDisplayIds);
      push(true); // en güncel yapılandırmayı gönder
    });
    $('closeBtn').addEventListener('click', () => window.api.closeVisualizer());
    $('blackoutBtn').addEventListener('click', toggleBlackout);
    $('resetBtn').addEventListener('click', async () => {
      if (!(await svConfirm('Tüm ayarlar varsayılana dönecek. Renk şablonlarınız ve sahneleriniz korunur.', { danger: true, okText: 'Hepsini sıfırla' }))) return;
      const sources = cfg.audio.sources ? cfg.audio.sources.slice() : ['default'];
      // Kullanıcı içeriği (renk şablonları ve sahneler) sıfırlamada korunur
      const presets = Array.isArray(cfg.userPresets) ? cfg.userPresets.slice() : [];
      const scenes = Array.isArray(cfg.scenes) ? cfg.scenes.slice() : [];
      const sceneGroups = Array.isArray(cfg.sceneGroups) ? cfg.sceneGroups.slice() : [];
      // Okunabilirlik için seçilmiş tema, boyut ve hareket ayarı sıfırlamada kalır (#770)
      const uiPrefs = cfg.ui && typeof cfg.ui === 'object' ? Object.assign({}, cfg.ui) : null;
      cfg = window.SV.defaultConfig();
      window.SVLayers.ensureStack(cfg);
      platformAdjust(cfg);
      cfg.audio.sources = sources;
      cfg.userPresets = presets;
      cfg.scenes = scenes;
      cfg.sceneGroups = sceneGroups;
      if (uiPrefs) cfg.ui = Object.assign({}, cfg.ui, uiPrefs);
      activeSceneId = null;
      push(true);
      render();
      renderScenes();
    });

    /* Üst sağ dişli → tek Ayarlar kategorisi (modal yok). */
    const settingsBtn = $('settingsBtn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        const cur = CATEGORIES.find((c) => c.id === activeCategory);
        if (!cur || !cur.setup) setCategory('settings');
      });
    }
    const chip = $('audioChip');
    if (chip) chip.addEventListener('click', () => setCategory('audio'));
    const undoBtn = $('undoBtn');
    const redoBtn = $('redoBtn');
    /* GERİ AL KAPSAMLARI (#1170). Ctrl+Z ve düğme kullanıcının en son çalıştığı alana gider:
       Zaman sayfasında zaman çizelgesi, önizleme kipinde taslak (yapılandırmanın tamamı,
       kitaplık hariç; Program'a hiç dokunmaz), Timeline klibi düzenlenirken o klip, yoksa sahne.
       Kip kapalıyken sahne kapsamı eskisi gibi yalnız sahne anahtarlarını tutar. */
    const undoKeys = () => (draftOn() ? Object.keys(cfg).filter((k) => SHARED.indexOf(k) < 0) : SCENE_KEYS);
    const timelineUndo = () => activeCategory === 'time' && window.SVTimelinePanel && typeof window.SVTimelinePanel.undo === 'function';
    const undoHistory = window.SVUndo.create({
      get keys() { return undoKeys(); },
      get: (k) => cfg[k],
      set: (k, v) => { if (v === undefined) delete cfg[k]; else cfg[k] = v; },
      apply: applyAll,
      changed: () => { undoBtn.disabled = !undoHistory.canUndo(); redoBtn.disabled = !undoHistory.canRedo(); paintUndo(); },
    });
    function undoScopeName() {
      if (timelineUndo()) return tr('Zaman çizelgesi');
      if (draftOn()) return tr('Önizleme taslağı');
      if (window.SVTimelineTarget && window.SVTimelineTarget.active && window.SVTimelineTarget.active()) return tr('Timeline klibi');
      return tr('Sahne');
    }
    // Düğme ipucu: kapsam, son adımın değişen alanları ve son birkaç adım (salt okunur geçmiş)
    function paintUndo() {
      const scope = undoScopeName();
      const tl = timelineUndo();
      const names = (ks) => (ks && ks.length ? ks.slice(0, 3).join(', ') + (ks.length > 3 ? '…' : '') : '');
      const list = (st) => (st.length > 1 ? '\n' + st.slice(1).map((ks, i) => (i + 2) + '. ' + (names(ks) || '—')).join('\n') : '');
      const us = tl ? [] : undoHistory.steps(5);
      const rs = tl ? [] : undoHistory.redoSteps(5);
      const HK = window.SVHotkeys;
      const keyOf = (id) => { const k = HK ? HK.primary(id, cfg.hotkeys, PLATFORM.isMac, tr) : ''; return k ? ' (' + k + ')' : ''; };
      undoBtn.title = tr('Geri al') + ' · ' + scope + (us[0] && us[0].length ? ': ' + names(us[0]) : '') + keyOf('undo') + list(us);
      redoBtn.title = tr('Yinele') + ' · ' + scope + (rs[0] && rs[0].length ? ': ' + names(rs[0]) : '') + keyOf('redo') + list(rs);
      undoBtn.dataset.scope = scope;
      redoBtn.dataset.scope = scope;
      if (tl) {
        // Zaman sayfasında düğmeler çizelgenin kendi yığınını izler (boşken kapalı)
        const T = window.SVTimelinePanel;
        undoBtn.disabled = !(T && T.canUndo ? T.canUndo() : true);
        redoBtn.disabled = !(T && T.canRedo ? T.canRedo() : true);
      }
    }
    window.SVUndoHistory = undoHistory;
    window.SVUndoScope = { name: undoScopeName, paint: paintUndo };
    undoHistory.note();
    const undo = () => (timelineUndo() ? window.SVTimelinePanel.undo() : undoHistory.undo());
    const redo = () => (timelineUndo() ? window.SVTimelinePanel.redo() : undoHistory.redo());
    // Sayfa değişince kapsam değişir (Zaman sayfası ↔ sahne): ipucu fareyle gelince tazelenir
    undoBtn.addEventListener('pointerenter', paintUndo);
    redoBtn.addEventListener('pointerenter', paintUndo);
    undoBtn.addEventListener('click', undo);
    redoBtn.addEventListener('click', redo);
    document.addEventListener('keydown', (e) => {
      const HK = window.SVHotkeys;
      if (!HK || HK.capturing) return;
      const a = HK.match(e, cfg.hotkeys, 'panel');
      // Sayfa tuşları (varsayılan Alt + 1..5): kapsüldeki sırayla
      const page = /^page([1-5])$/.exec(a || '');
      if (page) {
        /* Numara sabit (kısayol listesindeki sıra): basit görünüm gizli sayfaları atlayıp
           numaraları kaydırmasın. Gizli sayfanın numarası bildirim verir. */
        const tops = CATEGORIES.filter((c) => !c.setup && !categoryCapHidden(c.id));
        const c = tops[Number(page[1]) - 1];
        if (!c) return;
        e.preventDefault();
        if (simpleOn && c.adv) { svToast(tr('Bu sayfa basit görünümde gizli. Üst çubuktan basit görünümü kapatın.'), 'warn'); return; }
        setCategory(c.id);
        return;
      }
      if ((a !== 'undo' && a !== 'redo') || activeCategory === 'time') return;
      const t = e.target;
      /* Yazı alanında tarayıcının kendi geri alması kalır. Kaydırıcı, onay kutusu ve renk
         seçicinin kendi geri alması yok: orada uygulamanınki çalışsın. */
      const plain = t && t.tagName === 'INPUT' && /^(range|checkbox|radio|color|button)$/i.test(String(t.type || ''));
      if (t && !plain && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      if (a === 'undo') undo(); else redo();
    });
    const simple = $('simpleToggle');
    if (simple) {
      simple.checked = simpleOn;
      simple.addEventListener('change', (e) => {
        simpleOn = !!e.target.checked;
        localStorage.setItem('sv-simple', simpleOn ? '1' : '0');
        // Basit görünümde olmayan sayfada kalınmasın
        const cur = CATEGORIES.find((c) => c.id === activeCategory);
        if (simpleOn && cur && cur.adv) setCategory('scene'); else render();
      });
    }
    const themeBtn = $('themeBtn');
    if (themeBtn && window.SVUiTheme) {
      themeBtn.addEventListener('click', (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const T = window.SVUiTheme;
        const UT = window.SVUiThemes;
        const now = T.choice();
        const menu = el('div', { class: 'sv-menu' }, [el('div', { class: 'sv-mh', text: tr('Arayüz teması') })]
          .concat(UT.CHOICES.map((c) => {
            const name = c.name || (UT.byId(c.id) || {}).name || c.id;
            return el('button', {
              class: c.id === now ? 'on' : '', type: 'button', 'data-theme': c.id, text: tr(name),
              onclick: () => { commitUiTheme(c.id); menu.remove(); },
            });
          })));
        window.SVSceneShell.placeMenu(menu, r.right - 216, r.bottom + 6);
      });
    }

    // Gelişmiş ayarlar anahtarı + kategori sıfırlama
    $('advToggle').addEventListener('change', (e) => setAdvanced(e.target.checked));
    $('catResetBtn').addEventListener('click', () => resetCategory(activeCategory));

    // Sağ dock'taki sahne düğmeleri
    $('sceneSaveBtn').addEventListener('click', () => actions.saveScene());
    $('sceneExportBtn').addEventListener('click', () => actions.exportScenes());
    $('sceneImportBtn').addEventListener('click', () => actions.importScenes());

    /* Ana süreçte yakalanmamış hata: uygulama durmadı, kullanıcı yine de
       bilsin (bkz. src/main/fault-guard.js). Aynı ileti sık gelmez. */
    if (window.api.onMainFault) {
      window.api.onMainFault((info) => {
        const what = info && info.message ? ' ' + info.message : '';
        svToast(tr('Beklenmedik bir hata oldu; uygulama çalışmaya devam ediyor.') + what, 'warn');
      });
    }
    /* GÖSTERİ KISAYOLLARI (shared/hotkeys.js): Boşluk karartır, Ctrl+S anlık görüntü alır,
       Ctrl+R kaydı başlatır ya da durdurur. Çıkış penceresinde basılanı ana süreç buraya yollar;
       panelde basılan aynı işleve gelir. Zaman sayfasında Boşluk çizelgenin oynat tuşu. */
    const runHotkey = (action) => {
      const R = window.SVRecordPanel;
      const HK = window.SVHotkeys;
      if (action === 'blackout') { toggleBlackout(); return; }
      /* Kullanıcının tuşa bağladığı eylemler (Ayarlar, Kısayollar): MIDI, OSC ve telefonla
         aynı uygulama. true dönen eylem sahneyi kendisi uygulayıp gönderdi. */
      if (HK && HK.CONTROL_ACTIONS.some((c) => c[0] === action)) {
        const C = window.SVControl;
        if (C && typeof C.runAction === 'function' && C.runAction(action, cfg) !== true) applyAll();
        return;
      }
      if (!R) return;
      if (action === 'snapshot') {
        if (R.isRecording()) { svToast(tr('Kayıt sürerken anlık görüntü alınamıyor.'), 'warn'); return; }
        svToast(tr('Anlık görüntü alınıyor…'), 'ok');
        R.snap(cfg, false);
      } else if (action === 'record') {
        if (R.isRecording()) { R.stop(); svToast(tr('Kayıt durduruldu; dosya yazılıyor.'), 'ok'); }
        else {
          R.start(cfg);
          // Etkin tuş: Ayarlar'dan değişmiş ya da kaldırılmış olabilir
          const key = HK ? HK.primary('record', cfg.hotkeys, PLATFORM.isMac, tr) : 'Ctrl+R';
          svToast(key ? tr('Kayıt başladı. Durdurmak için {k}.').replace('{k}', key) : tr('Kayıt başladı.'), 'ok');
        }
      }
    };
    if (window.api.onHotkey) window.api.onHotkey(runHotkey);
    const keysBtn = $('keysBtn');
    if (keysBtn) keysBtn.addEventListener('click', () => { if (window.SVShortcutsHelp) window.SVShortcutsHelp.open(); });
    /* Odak fareyle mi geldi? Fareyle tıklanmış düğmede Boşluk karartır (hotkeys.panelAllows);
       Tab ya da başka bir yolla gelen odakta düğmenin kendisi kalır. */
    let pointerFocusEl = null;
    document.addEventListener('pointerdown', (e) => { pointerFocusEl = e.target && e.target.closest ? e.target.closest('button, a, summary, [role]') : null; }, true);
    document.addEventListener('focusin', (e) => {
      if (!pointerFocusEl || e.target === pointerFocusEl) return;
      // Fareyle tıklanan öğenin içindeki ya da kendisi değilse odak başka yoldan geldi
      pointerFocusEl = null;
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Tab') pointerFocusEl = null; }, true);
    document.addEventListener('keydown', (e) => {
      const HK = window.SVHotkeys;
      if (!HK || HK.capturing || e.defaultPrevented) return;
      if (document.querySelector('.ask-backdrop')) return;
      const t = e.target;
      const chord = HK.chordOf(e);
      if (!chord) return;
      /* Ctrl ya da Alt kullanmayan tuşlar Zaman ve Stüdyo sayfalarında o sayfanın
         düzenleyicisine kalır (Boşluk orada oynat tuşu). */
      const pageOwns = HK.isPlain(chord) && (activeCategory === 'time' || activeCategory === 'studio');
      const opts = { chord, pointerFocus: !spacePressesButton && !!pointerFocusEl && t === pointerFocusEl };
      // Kısayol listesi (Zaman sayfasının kendi listesi var)
      if (HK.find(chord, cfg.hotkeys, 'panel') === 'help' && activeCategory !== 'time' && !pageOwns && HK.panelAllows('help', t, opts)) {
        e.preventDefault();
        if (window.SVShortcutsHelp) window.SVShortcutsHelp.open();
        return;
      }
      const action = HK.find(chord, cfg.hotkeys, 'all');
      if (!action || pageOwns || !HK.panelAllows(action, t, opts)) return;
      e.preventDefault();
      if (!e.repeat) runHotkey(action);
    });
    // Telefondan gelen eylemler paneldeki gerçek uygulamayı çağırır
    if (window.api.onRemoteAction) {
      window.api.onRemoteAction((action) => {
        if (action === 'blackout') { toggleBlackout(); return; }
        /* Adlı eylemler (ana süreç izinli listeden geçirdi): kısayol ve MIDI ile aynı uygulama.
           true dönen eylem sahneyi kendisi uygulayıp gönderdi. */
        const C = window.SVControl;
        if (C && typeof C.runAction === 'function' && typeof action === 'string') {
          if (C.runAction(action, cfg) !== true) applyAll();
        }
      });
    }
    /* Kaza koruması geri bildirimi. ESC engellendiğinde kullanıcı tuşa
       basıp hiçbir şey olmadığını görüyor; ne yapması gerektiğini
       söylemezsek uygulamayı çökmüş sanır. */
    if (window.api.onProtectionBlocked) {
      window.api.onProtectionBlocked(() => {
        const HK = window.SVHotkeys;
        const key = HK ? HK.primary('rescue', cfg.hotkeys, PLATFORM.isMac, tr) : 'Ctrl+Shift+Q';
        svToast(tr('Kapatma tuşu kapalı (Kaza Koruması). Kapatmak için Kapat düğmesini ya da {k} kullanın.').replace('{k}', key), 'warn');
      });
    }
    if (window.api.onProtectionRecovered) {
      window.api.onProtectionRecovered((id) => {
        svToast(tr('Görselleştirme penceresi beklenmedik biçimde kapandı, kaza koruması geri açtı.'), 'ok');
        // Kaza koruması pencereyi geri açtığında butonları derhal aktif et ve durumu sorgula
        if (window.api.getVisualizerStatus) {
          window.api.getVisualizerStatus().then((d) => {
            if (d && typeof d.open === 'boolean') setStatus(d.open, d.displayIds);
          }).catch(() => setStatus(true, id != null ? [id] : null));
        } else {
          setStatus(true, id != null ? [id] : null);
        }
      });
    }
    /* Çıkış penceresinin çizim süreci kısa sürede tekrar tekrar gitti; yeniden yükleme durdu (#1290) */
    if (window.api.onRenderGaveUp) {
      window.api.onRenderGaveUp(() => {
        svToast(tr('Bir çıkış penceresinin çizim süreci tekrar tekrar kapandı; yeniden yükleme durduruldu. Pencereyi kapatıp yeniden açın.'), 'err');
      });
    }
    if (window.api.onProtectionGaveUp) {
      window.api.onProtectionGaveUp(() => {
        svToast(tr('Görselleştirme penceresi sürekli kapanıyor; kaza koruması geri açmayı bıraktı.'), 'err');
      });
    }
    if (window.api.onRequestConfirmClose) {
      window.api.onRequestConfirmClose(async () => {
        if (document.querySelector('.ask-backdrop')) return;
        const confirmed = await svConfirm(
          tr('Görselleştirici açıkken uygulamayı kapatmak istediğinizden emin misiniz? Görselleştirici ekranları ve yönetici paneli sonlandırılacak.'),
          {
            title: tr('Uygulamayı Kapat'),
            okText: tr('Uygulamayı Kapat'),
            cancelText: tr('İptal'),
            danger: true,
            defaultCancel: true,
          }
        );
        if (confirmed && window.api.confirmCloseApproved) {
          window.api.confirmCloseApproved();
        }
      });
    }
    if (window.api.onNowPlaying) {
      window.api.onNowPlaying((st) => {
        window.SVNowLive = window.SVNowLive || { state: null };
        window.SVNowLive.state = st;
        if (typeof syncDynamicThemePreview === 'function') syncDynamicThemePreview(st);
        handleDynamicThemeTrackUpdate(st);
      });
    }
    if (window.SVLyricsClock && window.SVLyricsClock.install) window.SVLyricsClock.install(window.api);
    if (window.SVLyricsSync && window.SVLyricsSync.installLibrary) {
      window.SVLyricsSync.installLibrary(window.api, () => {
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
        if (document.getElementById('sections')) scheduleRender(['scene', 'library']);
      });
    }
    window.api.onVisualizerStatus((d) => setStatus(d.open, d.displayIds, d.floating));

    /* K1 admin notice: refresh when preview stack flips WebGL→solid fallback. */
    let fallbackUiRaf = 0;
    window.addEventListener('sv-gradient-webgl-fallback', () => {
      if (fallbackUiRaf) return;
      fallbackUiRaf = requestAnimationFrame(() => {
        fallbackUiRaf = 0;
        const want = !!(window.SVLayers
          && typeof window.SVLayers.isGradientWebGLFallback === 'function'
          && window.SVLayers.isGradientWebGLFallback());
        const has = !!document.querySelector('[data-sv-webgl-fallback-note]');
        if (want !== has) scheduleRender(['scene']);
      });
    });

    // Farklı kontrol sistemi (Heartbeat / Durum Güvencesi):
    // Kaza korumasıyla pencere geri açıldığında, çökme anında veya IPC gecikmelerinde
    // buton durumunun ve görselleştirici durumunun gerçekle %100 uyuşmasını garanti eder.
    const syncVisualizerStatusFromMain = async () => {
      if (!window.api || !window.api.getVisualizerStatus) return;
      try {
        const st = await window.api.getVisualizerStatus();
        if (st && typeof st.open === 'boolean') {
          const closeBtn = $('closeBtn');
          const isMismatched = (st.open !== visOpen) || (closeBtn && closeBtn.disabled === st.open);
          if (isMismatched) {
            setStatus(st.open, st.displayIds, st.floating);
          }
        }
      } catch {}
    };

    setInterval(() => {
      if (!document.hidden) syncVisualizerStatusFromMain();
    }, 1000);

    window.addEventListener('focus', syncVisualizerStatusFromMain);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncVisualizerStatusFromMain();
    });
    window.api.onDisplaysChanged((list) => {
      displays = list;
      /* Ekran yeniden takılınca kimliği değişebilir; seçim izle bulunur. */
      const moved = adoptDisplaySelection(cfg.display);
      renderDisplays();
      if (moved) push(true);
    });
    if (window.api.onAppAudioLevels) {
      window.api.onAppAudioLevels(applyAppLevels);
      document.addEventListener('visibilitychange', syncAppMeters);
      /* Çizim dışında da görünürlük değişebiliyor (üstte açılan bir görünüm
         bölümleri gizleyebilir); ucuz bir yoklama aboneliği doğru tutar. */
      setInterval(syncAppMeters, 1000);
    }
    window.api.onAudioMeter((d) => {
      // Panel önizlemesi Otomatik: çıkış zorlanıyorsa seyreğe geçer (shared/frame-strain.js)
      if (window.SVPreview && window.SVPreview.noteOutputStrain) window.SVPreview.noteOutputStrain(d.outStrain, d.outScale);
      /* MilkDrop `monitor` değeri doğrudan DOM'a yazılıyor, paneli yeniden
         çizerek değil: panel her karede yeniden çizilseydi ayar
         alanlarındaki odak ve imleç konumu kaybolurdu. */
      window.SVMdMonitor = d.mdMonitor;
      const mv = document.getElementById('mdMonitorVal');
      if (mv) {
        const txt = (d.mdMonitor === null || d.mdMonitor === undefined)
          ? '—' : Number(d.mdMonitor).toFixed(4);
        // Aynı metni yeniden yazmak düğümü söküp takıyor ve yerleşimi bozuyor
        if (mv.textContent !== txt) mv.textContent = txt;
      }
      /* Otomatik geçişin o an çizdiği preset. Seçim ayara yazılmıyor
         (shared/milkdrop-cycle.js): panel ekranda ne olduğunu, önizleme de
         neyi izleyeceğini yalnız buradan öğrenebiliyor. Alan yoksa MilkDrop
         çizilmiyor ve izlenecek bir şey yok. */
      window.SVMdFollow = d.mdPreset ? Object.assign({ at: performance.now(), layers: d.mdLayers || null }, d.mdPreset)
        : (d.mdLayers ? { at: performance.now(), id: null, base: '', layers: d.mdLayers } : null);
      /* Gösterilen preset geçmişe ve puan yıldızlarına da gidiyor (#569):
         "geri" otomatik geçişin seçtiğine de dönebilsin. Mesaj
         requestAnimationFrame'e bağlı değil; görselleştirici paneli örtse
         de geliyor. */
      if (window.SVMilkdropPanel && window.SVMilkdropPanel.noteLive) {
        window.SVMilkdropPanel.noteLive(d.mdPreset);
      }
      /* Kendi geçişi olan katmanın kartındaki ad (#905). Mesaj yoksa ya da katman ayardaki
         presetteyse kaydedilen ad. Düğme yalnız bu katmanlar varken aranıyor. */
      if (d.mdLayers) {
        const t = window.SVI18n && window.SVI18n.t ? window.SVI18n.t : (s) => s;
        for (const id of Object.keys(d.mdLayers)) {
          const b = document.querySelector('[data-md-layer="' + CSS.escape(id) + '"]');
          if (!b) continue;
          const p = d.mdLayers[id];
          const nm = p && p.id ? (p.name ? t(p.name) : t('Adsız')) : b.getAttribute('data-cfg');
          if (nm !== null && b.textContent !== nm) b.textContent = nm;
        }
      }
      const lv = document.getElementById('mdLiveName');
      if (lv) {
        const adsiz = window.SVI18n && window.SVI18n.t ? window.SVI18n.t('Adsız') : 'Adsız';
        const nm = d.mdPreset && d.mdPreset.id ? (d.mdPreset.name || adsiz) : lv.getAttribute('data-cfg');
        if (nm !== null && lv.textContent !== nm) lv.textContent = nm;
      }
      paintLiveHud(d);
      setMeter('mLevel', d.level);
      setMeter('mBass', d.bass);
      setMeter('mMid', d.mid);
      setMeter('mTreble', d.treble);
      ensureAudioListeningFromLevels(d);
    });
    window.api.onAudioSourceStatus((s) => {
      if (captureLabelHeld() && (s.type === 'started' || s.type === 'exited' || s.type === 'error' || s.type === 'no-loopback')) return;
      if (s.type === 'started') {
        markAudioCapturing(s.device || 'çıkış');
        audioErrShown = null;
        $('banner').classList.add('hidden');
        // başlatılan aygıtlardan herhangi biri listede yoksa listeyi tazele
        if (s.device) {
          const devNames = s.device.split(' + ');
          const anyMissing = devNames.some((n) => n !== 'default' && !audioDevices.some((d) => d.name === n));
          if (anyMissing) actions.refreshDevices();
        }
      } else if (s.type === 'bridge') {
        /* Ses girişi köprüde (#813): etiket yerel aygıtta kalmasın */
        audioCaptureDevice = null;
        audioCaptureFromStatus = true;
        audioUiKind = 'capture';
        audioErrShown = null;
        setAudioState('Ses köprüden: ' + (s.name || 'köprü'), 'ok', 'wave');
      } else if (s.type === 'bridge-lost') {
        audioCaptureDevice = null;
        audioCaptureFromStatus = false;
        audioUiKind = 'idle';
        setAudioState(s.state === 'fallback' ? 'Köprü sessiz: yerel giriş kullanılıyor' : 'Köprüden ses bekleniyor', 'warn', 'warning');
      } else if (s.type === 'none') {
        // Ses Kaynakları'nda hiçbiri seçili değil: bilerek sessiz
        audioCaptureDevice = null;
        audioCaptureFromStatus = true;
        audioUiKind = 'idle';
        audioErrShown = null;
        setAudioState(tr('Ses kaynağı yok (sessiz)'), 'warn', 'speaker');
      } else if (s.type === 'timeline') {
        /* Yakalama yokken çizelge sesi görüntüyü sürüyor. "Kaynak yok" o sırada yanlış. */
        audioCaptureDevice = null;
        audioCaptureFromStatus = true;
        audioUiKind = 'capture';
        audioErrShown = null;
        setAudioState(tr('Zaman çizelgesi sesi'), 'ok', 'wave');
      } else if (s.type === 'demo') {
        audioCaptureDevice = null;
        audioCaptureFromStatus = true;
        audioUiKind = 'capture';
        audioErrShown = null;
        setAudioState(tr('Örnek ses (demo)'), 'ok', 'wave');
      } else if (s.type === 'phone') {
        /* Ses girişi telefonda (PC bağlantısı B4) */
        audioCaptureDevice = null;
        audioCaptureFromStatus = true;
        audioUiKind = 'capture';
        audioErrShown = null;
        setAudioState(tr('Ses telefondan') + (s.name ? ': ' + s.name : ''), 'ok', 'phone');
      } else if (s.type === 'phone-lost') {
        audioCaptureDevice = null;
        audioCaptureFromStatus = false;
        audioUiKind = 'idle';
        setAudioState(s.state === 'fallback' ? 'Telefon sessiz: yerel giriş kullanılıyor' : 'Telefondan ses bekleniyor', 'warn', 'warning');
      } else if (s.type === 'no-loopback') {
        /* Bu platformda sistem sesini veren bir aygıt yok. Hata değil,
           eksik bir kurulum. macOS'ta sistem sesi uygulamanın kendi
           yardımcısından gelir (#1283); bu ileti yalnız o kullanılamıyorsa
           gelir ve yedek olarak BlackHole gibi sanal bir aygıt önerir.
           Sessiz kalmak, kullanıcının neden hiçbir şey görmediğini
           anlamaması demek olurdu. */
        audioUiKind = 'err';
        setAudioState('Sistem sesi yakalanamıyor', 'err', 'warning');
        $('bannerDetail').textContent = s.message || 'Bu sistemde sistem sesini veren bir aygıt bulunamadı.';
        $('banner').classList.remove('hidden');
      } else if (s.type === 'error') {
        audioUiKind = 'err';
        setAudioState('Ses yakalanamadı', 'err', 'warning');
        const msg = s.message || 'Çıkış aygıtı yakalanamadı.';
        if (msg !== audioErrShown) {
          audioErrShown = msg;
          $('bannerDetail').textContent = msg;
          $('banner').classList.remove('hidden');
        }
      } else if (s.type === 'exited') {
        /* Yardımcı beklenmedik biçimde kapandı; ana süreç yeniden kuruyor.
           "started" gelince durum kendiliğinden düzelir. Hemen önce bir hata
           geldiyse onun etiketi kalır: neden orada yazıyor. */
        if (audioUiKind === 'err') return;
        audioUiKind = 'idle';
        audioCaptureFromStatus = false;
        setAudioState('Ses yakalama durdu, yeniden bağlanıyor…', 'warn', 'warning');
      }
    });

    $('repairAudioBtn').addEventListener('click', actions.repairAudio);
    $('bannerClose').addEventListener('click', () => $('banner').classList.add('hidden'));

    // Video dışa aktarma olayları
    let exportEnc = '';
    window.api.onExportProgress((d) => {
      if (d.phase === 'start') {
        exportEnc = d.encoderLabel || (d.encoder === 'gpu' ? 'GPU' : 'CPU');
        exportKind = d.kind || 'video';
        return;
      }
      if (d.phase === 'encode') {
        exportPct = 100;
        const fill = $('exportProgressFill');
        if (fill) fill.style.width = '100%';
        setExportStatus('Kodlanıyor (' + exportEnc + ')… kareler bitti, video yazılıyor.');
        return;
      }
      const pct = d.total ? Math.round((d.done / d.total) * 100) : 0;
      exportPct = pct;
      const fill = $('exportProgressFill');
      if (fill) fill.style.width = pct + '%';
      /* Hız ve kalan süre (#532) ' · ' ile ekleniyor: çevirici satırı bu
         ayırıcıdan bölüp parçaları ayrı çeviriyor. */
      let line = exportKind === 'analysis'
        ? 'Ses çözümleniyor… %' + pct + '  (' + d.done + ' / ' + d.total + ' kare)'
        : 'Render ediliyor [' + exportEnc + ']… %' + pct + '  (' + d.done + ' / ' + d.total + ' kare)';
      if (d.fps > 0) line += ' · ' + (d.fps >= 10 ? Math.round(d.fps) : d.fps) + ' fps';
      if (d.eta != null) line += ' · kalan ' + fmtClock(d.eta);
      setExportStatus(line);
    });
    // Kuyruk durumu (#526): liste kendi kutusunda tazeleniyor
    try { exportQueueSt = (await window.api.exportQueueState()) || exportQueueSt; } catch { /* eski ana süreç */ }
    if (window.api.onExportQueue) {
      window.api.onExportQueue((d) => {
        exportQueueSt = d || { running: false, items: [] };
        /* Kuyruk koşarken ilerleme çubuğu ve İptal (o anki işi iptal eder)
           görünür. Kuyruk bitince açtığı durumu kapatıyor: son işin bitiş
           olayından SONRA gelen bildirim düğmeyi kilitli bırakıyordu. */
        if (exportQueueSt.running && !exporting) { exporting = true; exportByQueue = true; setExportUI(true); }
        else if (!exportQueueSt.running && exportByQueue) { exporting = false; exportByQueue = false; setExportUI(false); }
        renderExportQueue();
      });
    }
    window.api.onExportDone((d) => {
      exporting = false;
      setExportUI(false);
      if (d.status === 'done' && d.kind === 'analysis') {
        setExportStatus('Ses analizi yazıldı (JSON, CSV, MIDI) → ' + d.output, 'ok', 'check-circle');
      } else if (d.status === 'done') {
        const enc = d.encoderLabel || (d.encoder === 'gpu' ? 'GPU' : 'CPU');
        // Video hazır ama yan dosya yazılamadıysa ileti onu söylüyor
        if (d.message) setExportStatus('Tamamlandı (' + enc + ') → ' + d.output + ' · ' + d.message, 'err', 'warning');
        else setExportStatus('Tamamlandı (' + enc + ') → ' + d.output, 'ok', 'check-circle');
      } else if (d.status === 'cancelled') {
        setExportStatus('İptal edildi.');
      } else {
        setExportStatus('Hata: ' + (d.message || 'bilinmeyen hata'), 'err', 'warning');
      }
    });

    // Açılışta ana sürece de gönder (kalıcılık + senkron)
    push(true);
  }

  // Başlatma sırasında bir hata olursa panel boş kalmasın: nedeni ekranda göster
  function showFatal(err) {
    const msg = (err && (err.stack || err.message)) || String(err);
    console.error('[admin] init failed', err);
    const root = $('sections');
    if (!root) return;
    root.innerHTML = '';
    root.classList.add('single');
    const card = el('div', { class: 'card wide' }, [
      el('div', { class: 'card-head' }, [
        el('span', { class: 'ico', icon: 'warning' }),
        el('div', { class: 'ch-main' }, [
          el('h3', { text: 'Panel başlatılamadı' }),
          el('div', { class: 'desc', text: 'Uygulamayı yeniden başlatın. Sorun sürerse aşağıdaki ayrıntıyı bildirin.' }),
        ]),
      ]),
    ]);
    const pre = el('div', { class: 'settings-io-note' });
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.userSelect = 'text';
    pre.textContent = msg;
    card.appendChild(pre);
    root.appendChild(card);
  }

  /* Öz test için küçük bir denetim yüzeyi.

     Yalnızca ölçüm yapar, hiçbir şeyi değiştirmez. Buradaki tek amaç,
     bölümlerin bildirdiği yapılandırma köklerinin gerçekten varsayılanlarda
     karşılığı olduğunu doğrulamak: yanlış yazılmış bir kök sessizce yok
     sayılır ve o bölümün sıfırlama düğmesi hiç görünmezdi. */
  window.SVAdminDebug = {
    checkSectionRoots() {
      const bad = [];
      let withRoots = 0;
      let resettable = 0;
      sectionSchema().forEach((sec) => {
        if (sec.roots && sec.roots.length) {
          withRoots++;
          sec.roots.forEach((r) => {
            if (defaultAt(r) === undefined) bad.push(sec.id + '.' + r);
          });
        }
        if (sectionPaths(sec).length) resettable++;
      });
      return { bad, withRoots, resettable };
    },

    /* Mantıksal öznitelik denetimi.

       el() bir zamanlar setAttribute('disabled', false) çağırıyordu; HTML'de
       bu özniteliğin VARLIĞI belirleyici olduğu için düğme disabled="false"
       ile KAPALI doğuyordu. Kayıt, Anlık Görüntü ve MilkDrop içe aktarma
       düğmeleri hiç çalışmadı. Öz test bunu gerçek DOM'da doğruluyor. */
    checkBoolAttrs() {
      const off = el('button', { disabled: false, text: 'x' });
      const on = el('button', { disabled: true, text: 'x' });
      const box = el('input', { type: 'checkbox', checked: false });
      return {
        offDisabled: off.disabled,   // false olmalı
        onDisabled: on.disabled,     // true olmalı
        boxChecked: box.checked,     // false olmalı
        offHasAttr: off.hasAttribute('disabled'),
      };
    },
  };

  init().catch(showFatal);
})();
