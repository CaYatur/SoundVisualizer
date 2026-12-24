/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KLAVYE KISAYOLLARI: tek kayıt, kullanıcının değiştirdikleri ve kısayol listesi.

   Belgelerde yıllardır üç kısayol yazıyordu (Boşluk: karart, Ctrl+S: anlık görüntü, Ctrl+R:
   kayıt) ama hiçbiri kodda yoktu; Ctrl+R ise Electron'un varsayılan menüsü yüzünden paneli ve
   çıkış penceresini YENİDEN YÜKLÜYORDU. Burası tek tanım: ana süreç çıkış penceresinde,
   panel kendi penceresinde aynı işlevle eşleştirir; kısayol penceresi ve Ayarlar'daki
   Kısayollar bölümü de aynı listeyi gösterir.

   Tuş bileşimi metin olarak tutuluyor: "Ctrl+Alt+Shift+Tuş". Ctrl, macOS'ta Cmd'yi de
   kapsıyor (eski davranış). Tuş adları: harf büyük harfle, rakam, F1–F24, Space, Enter,
   Escape, Tab, Backspace, Delete, Home, End, PageUp, PageDown, ArrowLeft…, Plus (+),
   Minus (-) ve öbür noktalama işaretleri kendisiyle. Noktalama işareti Shift'i zaten
   taşıyor ("?" ABD düzeninde Shift+/, Türkçe Q'da Shift+*): o tuşlarda Shift yazılmıyor,
   yoksa aynı karakter düzene göre iki ayrı bileşim olurdu.

   Kullanıcının değiştirdikleri `cfg.hotkeys` içinde: { eylem: [bileşimler] }. Kayıt yoksa
   varsayılan geçerli; boş liste o eylemin tuşunun kaldırıldığı demek.

   match(input, overrides, scope): Electron'un before-input-event girdisi ya da DOM
   KeyboardEvent'i -> eylem kimliği | null. scope verilmezse 'all' (panel ve çıkış penceresi). */
(function () {
  const MOD_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta', 'AltGraph', 'OS', 'CapsLock', 'NumLock',
    'ScrollLock', 'Fn', 'FnLock', 'Hyper', 'Super', 'Symbol', 'SymbolLock', 'Dead', 'Unidentified', 'Process']);
  // Sayı tuş takımı: NumLock kapalıyken `key` Insert/End… oluyor; anlam konumda
  const NUMPAD = {
    Numpad0: '0', Numpad1: '1', Numpad2: '2', Numpad3: '3', Numpad4: '4', Numpad5: '5', Numpad6: '6',
    Numpad7: '7', Numpad8: '8', Numpad9: '9', NumpadAdd: 'Plus', NumpadSubtract: 'Minus',
    NumpadMultiply: '*', NumpadDivide: '/', NumpadDecimal: '.', NumpadEnter: 'Enter',
  };
  const NAMED = new Set(['Space', 'Enter', 'Escape', 'Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End',
    'PageUp', 'PageDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Plus', 'Minus', 'ContextMenu',
    'Pause', 'PrintScreen', 'MediaPlayPause', 'MediaTrackNext', 'MediaTrackPrevious', 'MediaStop',
    'AudioVolumeMute', 'AudioVolumeUp', 'AudioVolumeDown']);
  const ALIAS = { ' ': 'Space', Spacebar: 'Space', space: 'Space', Esc: 'Escape', '+': 'Plus', '-': 'Minus',
    Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown', Del: 'Delete', Return: 'Enter' };
  const LETTER = /^[\p{L}\p{N}]$/u;
  // Elle yazılmış ayar dosyasında "escape", "arrowleft" de geçsin
  const NAMED_LC = new Map([...NAMED].map((k) => [k.toLowerCase(), k]));

  function normKey(k) {
    let key = String(k == null ? '' : k);
    if (!key || MOD_KEYS.has(key)) return '';
    if (ALIAS[key]) return ALIAS[key];
    if (/^space$/i.test(key)) return 'Space';
    if (/^f([1-9]|1\d|2[0-4])$/i.test(key)) return key.toUpperCase();
    if (key.length === 1 || [...key].length === 1) {
      /* Türkçe İ, Shift+i'nin karakteri: I ile aynı tuş sayılıyor (ı ve i de I'ya iner,
         yerel ayardan bağımsız toUpperCase). Tek karaktere inmeyen büyük harf (ß) kendisi kalır. */
      if (key === 'İ') return 'I';
      const u = key.toUpperCase();
      return [...u].length === 1 ? u : key;
    }
    if (NAMED.has(key)) return key;
    return NAMED_LC.get(key.toLowerCase()) || ALIAS[key.charAt(0).toUpperCase() + key.slice(1).toLowerCase()] || '';
  }

  /* Bir tuş olayından bileşim metni. Yalnız değiştirici tuş basılıysa null. */
  function chordOf(input) {
    const i = input || {};
    const ctrl = !!(i.control || i.ctrlKey || i.meta || i.metaKey);
    const alt = !!(i.alt || i.altKey);
    const shift = !!(i.shift || i.shiftKey);
    const code = String(i.code || '');
    let key;
    if (NUMPAD[code]) key = NUMPAD[code];
    // macOS'ta Option harfleri başka karaktere çeviriyor (Option+1 = ¡): Alt'lı bileşimde konum
    else if (alt && /^Key[A-Z]$/.test(code)) key = code.slice(3);
    else if (alt && /^Digit\d$/.test(code)) key = code.slice(5);
    else key = normKey(i.key);
    if (!key) return null;
    // Plus ve Minus da noktalama: Türkçe Q'da + Shift+4, ABD'de Shift+=
    const keepShift = shift && key !== 'Plus' && key !== 'Minus' && (key.length > 1 || LETTER.test(key));
    return (ctrl ? 'Ctrl+' : '') + (alt ? 'Alt+' : '') + (keepShift ? 'Shift+' : '') + key;
  }

  /* Metinden bileşim (Ayarlar'dan gelen ya da elle yazılmış). Geçersizse null. */
  function parseChord(s) {
    const str = String(s == null ? '' : s).trim();
    if (!str || str.length > 40) return null;
    const parts = str.split('+');
    let key = parts.pop();
    // "Ctrl++" gibi yazım: son parça boşsa tuş artı işaretidir
    if (key === '' && parts.length && parts[parts.length - 1] === '') { parts.pop(); key = '+'; }
    const mods = { ctrl: false, alt: false, shift: false };
    for (const p of parts) {
      const m = p.trim().toLowerCase();
      if (m === 'ctrl' || m === 'control' || m === 'cmd' || m === 'command' || m === 'meta') mods.ctrl = true;
      else if (m === 'alt' || m === 'option') mods.alt = true;
      else if (m === 'shift') mods.shift = true;
      else return null;
    }
    return chordOf({ key: normKey(key.trim() || key) || null, control: mods.ctrl, alt: mods.alt, shift: mods.shift });
  }

  /* Değiştirici yok (Shift'li harf de yazı sayılır) ve işlev tuşu değil: yazı alanında tuş
     o alanın kalır; Zaman ve Stüdyo sayfalarında o sayfanın düzenleyicisine. */
  function isPlain(chord) {
    const c = String(chord || '');
    if (/(^|\+)(Ctrl|Alt)\+/.test(c)) return false;
    return !/(^|\+)F\d+$/.test(c);
  }

  /* Odaklanılmış denetimin kendi kullandığı tuşlar: düğme Boşluk ve Enter'la basar,
     kaydırıcı, sekme ve liste oklarla, Home/End ve sayfa tuşlarıyla gezer. */
  const CONTROL_KEYS = /^(Shift\+)?(Space|Enter|Escape|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Home|End|PageUp|PageDown)$/;
  function isControlKey(chord) {
    return CONTROL_KEYS.test(String(chord || ''));
  }

  /* Ayarlar'da atanamayan bileşimler ve gerekçeleri. */
  const RESERVED = {
    Tab: 'Klavyeyle gezinme: odak sıradaki denetime geçer.',
    'Shift+Tab': 'Klavyeyle gezinme: odak önceki denetime geçer.',
    'Alt+Tab': 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.',
    'Alt+F4': 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.',
    'Ctrl+Alt+Delete': 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.',
    'Ctrl+Shift+Escape': 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.',
    'Ctrl+Escape': 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.',
  };

  /* KAYIT. scope: 'all' panel ve çıkış penceresi; 'panel' yalnız panel; 'live' panelin Canlı
     sayfası; 'output' yalnız çıkış penceresi. `series`: kısayol listesinde varsayılandayken
     tek satırda toplanan eylemler. `min`: en az bu kadar bileşim kalmalı (kurtarma). */
  const PAGE_NAMES = ['Sahne', 'Canlı', 'Zaman', 'Stüdyo', 'Çıktı'];
  /* Atanabilir eylemler: MIDI, OSC ve telefonla aynı uygulama (admin/control.js TARGETS).
     Varsayılan tuşları yok; kullanıcı Ayarlar'dan bağlar. Karartma ve önizleme gönderimi
     kendi satırlarında. */
  const CONTROL_ACTIONS = [
    ['nextVisualizer', 'Eylem · Sonraki Görselleştirici'],
    ['prevVisualizer', 'Eylem · Önceki Görselleştirici'],
    ['nextBackground', 'Eylem · Sonraki Arkaplan'],
    ['nextScene', 'Eylem · Sonraki Sahne'],
    ['nextPalette', 'Eylem · Sonraki Renk Şablonu'],
    ['setlistNext', 'Gösteri Listesi · Sonraki Adım'],
    ['setlistPrev', 'Gösteri Listesi · Önceki Adım'],
    ['outputFreeze', 'Eylem · Çıkışı Dondur (aç/kapa)'],
    ['tlPlay', 'Çizelge · Oynat'],
    ['tlPause', 'Çizelge · Duraklat'],
    ['tlStop', 'Çizelge · Durdur ve Başa Dön'],
    ['tlNextMarker', 'Çizelge · Sonraki İşaret'],
    ['tlPrevMarker', 'Çizelge · Önceki İşaret'],
    ['deckStopAll', 'Deste · Hepsini Durdur'],
    ['beatTap', 'Vuruş · Tempoya Vur'],
    ['beatOne', 'Vuruş · Ölçü Başı (1)'],
    ['beatBack', 'Vuruş · Geri Kaydır'],
    ['beatForward', 'Vuruş · İleri Kaydır'],
    ['beatDouble', 'Vuruş · Tempo ×2'],
    ['beatHalf', 'Vuruş · Tempo ÷2'],
    ['beatLock', 'Vuruş · Kilit (aç/kapa)'],
    ['beatRelease', 'Vuruş · Müziğe Bırak'],
    ['redTakeover', 'Yedeklilik · Yetkiyi Al'],
    ['redRelease', 'Yedeklilik · Yetkiyi Bırak'],
    ['mdNext', 'MilkDrop · Sonraki Preset'],
    ['mdPrev', 'MilkDrop · Önceki Preset'],
    ['mdRandom', 'MilkDrop · Rastgele Preset'],
    ['mdCut', 'MilkDrop · Şimdi Kes (geçişsiz)'],
    ['mdLock', 'MilkDrop · Kilit (aç/kapa)'],
    ['mdRateUp', 'MilkDrop · Puanı Artır'],
    ['mdRateDown', 'MilkDrop · Puanı Azalt'],
    ['mdFavorite', 'MilkDrop · Favori (aç/kapa)'],
    ['mdSpriteNewest', 'MilkDrop · Sprite: En Yeniyi Sil'],
    ['mdSpriteOldest', 'MilkDrop · Sprite: En Eskiyi Sil'],
    ['mdSpriteAll', 'MilkDrop · Sprite: Hepsini Sil'],
  ];
  const ACTIONS = [
    { id: 'blackout', group: 'Her Yerde', scope: 'all', keys: ['Space'],
      text: 'Sahneyi karart; tekrar basınca geri gelir. Zaman ve Stüdyo sayfalarında çalışmaz; klavyeyle odaklanılmış düğmede o düğmeye basar. Fareyle tıklanan düğmeye basması Ayarlar, Panel bölümünden açılabilir.',
      // Ayarlar satırındaki kısa ad (uzun metin kısayol listesinde)
      label: 'Sahneyi karart ya da geri getir' },
    { id: 'snapshot', group: 'Her Yerde', scope: 'all', keys: ['Ctrl+S'], text: 'Anlık görüntü (PNG) kaydet' },
    { id: 'record', group: 'Her Yerde', scope: 'all', keys: ['Ctrl+R'], text: 'Kaydı başlat ya da durdur' },
    { id: 'searchAll', group: 'Panel', scope: 'panel', keys: ['Ctrl+K'], text: 'Bütün ayarlarda ara' },
    { id: 'search', group: 'Panel', scope: 'panel', keys: ['Ctrl+F'], text: 'Ara: fare ya da odak raftaysa rafta, değilse bütün ayarlarda' },
  ].concat(PAGE_NAMES.map((name, i) => ({
    id: 'page' + (i + 1), group: 'Panel', scope: 'panel', keys: ['Alt+' + (i + 1)], text: 'Sayfaya git: ' + name,
    series: { id: 'page', keys: ['Alt', '1…5'], text: 'Sayfa değiştir: Sahne, Canlı, Zaman, Stüdyo, Çıktı' },
  }))).concat([
    { id: 'undo', group: 'Panel', scope: 'panel', keys: ['Ctrl+Z'], text: 'Geri al: son çalışılan alan (sahne, zaman çizelgesi ya da önizleme taslağı)' },
    { id: 'redo', group: 'Panel', scope: 'panel', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'], text: 'Yinele' },
    { id: 'zoomIn', group: 'Panel', scope: 'panel', keys: ['Ctrl+Plus', 'Ctrl+='], text: 'Arayüzü büyüt' },
    { id: 'zoomOut', group: 'Panel', scope: 'panel', keys: ['Ctrl+Minus', 'Ctrl+_'], text: 'Arayüzü küçült' },
    { id: 'zoomReset', group: 'Panel', scope: 'panel', keys: ['Ctrl+0'], text: 'Arayüz boyutunu varsayılana döndür' },
    { id: 'help', group: 'Panel', scope: 'panel', keys: ['?'], text: 'Bu listeyi aç' },
  ]).concat(Array.from({ length: 12 }, (_, i) => ({
    id: 'liveCue' + (i + 1), group: 'Canlı Sayfası', scope: 'live', keys: ['F' + (i + 1)],
    text: 'Görünen bankadaki sahneyi sıraya al', n: i + 1,
    series: { id: 'liveCue', keys: ['F1…F12'], text: 'Görünen bankadaki sahneyi sıraya al' },
  }))).concat([
    { id: 'liveTake', group: 'Canlı Sayfası', scope: 'live', keys: ['Enter'], text: 'Sıradaki sahneyi canlıya al' },
    { id: 'previewTake', group: 'Canlı Sayfası', scope: 'panel', keys: ['Ctrl+Shift+Enter'], text: 'Önizleme kipinde taslağı sahneye gönder' },
    { id: 'closeOutput', group: 'Çıkış Penceresi', scope: 'output', keys: ['Escape'], text: 'Bütün görselleştirme pencerelerini kapat' },
    { id: 'fullscreen', group: 'Çıkış Penceresi', scope: 'output', keys: ['F11'], text: 'Tam ekran ile pencere arasında geç' },
    { id: 'rescue', group: 'Çıkış Penceresi', scope: 'output', min: 1,
      keys: ['Ctrl+Shift+Q', 'Ctrl+Alt+Shift+Q', 'Ctrl+Shift+Backspace', 'Ctrl+Alt+Shift+Escape'],
      text: 'Kaza Koruması açıkken kapat' },
    /* MilkDrop sprite tuşları (çıkış penceresi, shared/milkdrop-sprites.js spriteKey):
       kipi açan tuşlar değişir; kipin içindeki rakamlar, *, Delete ve Esc MilkDrop'un dili. */
    { id: 'mdSpriteLaunchMode', group: 'Çıkış Penceresi', scope: 'output', keys: ['K'], text: 'MilkDrop sprite başlatma kipi (ardından iki rakam)' },
    { id: 'mdSpriteKillMode', group: 'Çıkış Penceresi', scope: 'output', keys: ['Shift+K'], text: 'MilkDrop sprite silme kipi (ardından iki rakam)' },
    { id: 'mdSpriteClear', group: 'Çıkış Penceresi', scope: 'output', keys: ['Ctrl+K'], text: 'Ekrandaki bütün MilkDrop sprite görsellerini sil' },
  ]).concat(CONTROL_ACTIONS.map(([id, text]) => ({ id, group: 'Atanabilir Eylemler', scope: 'all', keys: [], text }))).concat([
    /* ZAMAN ÇİZELGESİ (admin/timeline-panel.js onEditorKey, ses klipleri timeline-audio.js key).
       Düzenleyicinin kendi tuşları: Zaman sayfasında panel kısayollarından önce gelir, çakışma
       yalnız kendi içinde aranır. Tab (işaretler arası) ve Esc (tam pencere, seçim) sabit. */
    { id: 'tlTogglePlay', keys: ['Space'], text: 'Oynat / duraklat' },
    { id: 'tlGo', keys: ['Enter'], text: 'GO: bekleyen cue\'dan devam (bir işarette "Cue: burada bekle" açıksa)' },
    { id: 'tlShuttleBack', keys: ['J'], text: 'Geri oynat (tekrar: 2×, 4×)' },
    { id: 'tlShuttleStop', keys: ['K'], text: 'Oynatmayı durdur' },
    { id: 'tlShuttleFwd', keys: ['L'], text: 'İleri oynat (tekrar: 2×, 4×)' },
    { id: 'tlLoop', keys: ['Shift+L'], text: 'Döngü aç / kapat' },
    { id: 'tlStart', keys: ['Home'], text: 'Başa git' },
    { id: 'tlEnd', keys: ['End'], text: 'Sona git' },
    { id: 'tlNudgeLeft', keys: ['ArrowLeft'], text: 'Seçili klibi ya da kafayı bir ızgara adımı sola kaydır' },
    { id: 'tlNudgeRight', keys: ['ArrowRight'], text: 'Seçili klibi ya da kafayı bir ızgara adımı sağa kaydır' },
    { id: 'tlBarLeft', keys: ['Shift+ArrowLeft'], text: 'Bir ölçü sola kaydır' },
    { id: 'tlBarRight', keys: ['Shift+ArrowRight'], text: 'Bir ölçü sağa kaydır' },
    { id: 'tlFrameLeft', keys: ['Alt+ArrowLeft'], text: 'Seçili klibi bir kare sola kaydır; klip seçili değilse önceki işarete git' },
    { id: 'tlFrameRight', keys: ['Alt+ArrowRight'], text: 'Seçili klibi bir kare sağa kaydır; klip seçili değilse sonraki işarete git' },
    { id: 'tlTrackUp', keys: ['ArrowUp'], text: 'Seçili klibi üst klip parçasına taşı' },
    { id: 'tlTrackDown', keys: ['ArrowDown'], text: 'Seçili klibi alt klip parçasına taşı' },
    { id: 'tlDelete', keys: ['Delete', 'Backspace'], text: 'Seçili klibi, anahtarı ya da işareti sil' },
    { id: 'tlRippleDelete', keys: ['Shift+Delete', 'Shift+Backspace'], text: 'Seçili klibi sil ve arkadaki boşluğu kapat' },
    { id: 'tlCut', keys: ['Ctrl+X'], text: 'Kes' },
    { id: 'tlCopy', keys: ['Ctrl+C'], text: 'Kopyala' },
    { id: 'tlPaste', keys: ['Ctrl+V'], text: 'Kafaya yapıştır' },
    { id: 'tlDuplicate', keys: ['Ctrl+D'], text: 'Çoğalt' },
    { id: 'tlSplit', keys: ['S', 'Ctrl+K'], text: 'Oynatma kafasında böl' },
    { id: 'tlUndo', keys: ['Ctrl+Z'], text: 'Geri al' },
    { id: 'tlRedo', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'], text: 'Yinele' },
    { id: 'tlMarker', keys: ['M'], text: 'Kafada işaret' },
    { id: 'tlLoopIn', keys: ['I'], text: 'Döngü girişi kafada' },
    { id: 'tlLoopOut', keys: ['O'], text: 'Döngü çıkışı kafada' },
    { id: 'tlZoomIn', keys: ['Plus', '='], text: 'Yakınlaştır' },
    { id: 'tlZoomOut', keys: ['Minus', '_'], text: 'Uzaklaştır' },
    { id: 'tlFit', keys: ['0', 'Shift+Z'], text: 'Hepsini sığdır' },
    { id: 'tlZoomSel', keys: ['Z'], text: 'Seçime yakınlaştır' },
    { id: 'tlSelectAll', keys: ['Ctrl+A'], text: 'Tüm klipleri seç' },
    { id: 'tlRecord', keys: ['R'], text: 'Seçili otomasyon şeridinde kaydı aç / kapat' },
    { id: 'tlFull', keys: ['F'], text: 'Tam pencere aç / kapat' },
    { id: 'tlHelp', keys: ['?'], text: 'Bu listeyi göster' },
  ].map((a) => Object.assign({ group: 'Zaman Çizelgesi', scope: 'timeline' }, a))).concat([
    /* DÜZEN EDİTÖRÜ (admin/layout-editor.js). Kipli pencere: tuşları yalnız kendisinde.
       Ok tuşları (seçimi kaydırır), Tab ve Esc sabit. */
    { id: 'leSelectAll', keys: ['Ctrl+A'], text: 'Bütün öğeleri seçer' },
    { id: 'leGrow', keys: ['Plus', '='], text: 'Odaktaki öğeyi büyütür (Shift: on kat)' },
    { id: 'leShrink', keys: ['Minus', '_'], text: 'Odaktaki öğeyi küçültür (Shift: on kat)' },
    { id: 'leHide', keys: ['H'], text: 'Odaktaki öğeyi gizler ya da gösterir' },
    { id: 'leLock', keys: ['L'], text: 'Odaktaki öğeyi kilitler ya da kilidini açar' },
    { id: 'leUndo', keys: ['Ctrl+Z'], text: 'Geri alır' },
    { id: 'leRedo', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'], text: 'Yineler' },
    { id: 'leKeys', keys: ['F1'], text: 'Kısayol listesini açar ya da kapatır' },
  ].map((a) => Object.assign({ group: 'Düzen Editörü', scope: 'layout' }, a))).concat([
    /* ŞEKİL DÜZENLEYİCİ (admin/scene-panels.js şekil listesi). Liste odaktayken; ok tuşları
       seçimi kaydırır ve sabit. */
    { id: 'shDelete', keys: ['Delete', 'Backspace'], text: 'Seçili şekilleri siler' },
    { id: 'shCopy', keys: ['Ctrl+C'], text: 'Seçili şekilleri kopyalar' },
    { id: 'shPaste', keys: ['Ctrl+V'], text: 'Şekilleri yapıştırır' },
    { id: 'shDuplicate', keys: ['Ctrl+D'], text: 'Seçili şekilleri çoğaltır' },
    { id: 'shGroup', keys: ['Ctrl+G'], text: 'Seçili şekilleri gruplar' },
    { id: 'shUngroup', keys: ['Ctrl+Shift+G'], text: 'Grubu çözer' },
    { id: 'shSelectAll', keys: ['Ctrl+A'], text: 'Bütün şekilleri seçer' },
  ].map((a) => Object.assign({ group: 'Şekil Düzenleyici', scope: 'shape' }, a)));
  const BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));
  /* Düzenleyici kapsamları (timeline, layout) yalnız kendileriyle kesişir: odak oradayken
     kendi tuşları önce gelir (Zaman sayfasında Ctrl+K bölmektir, aramak değil). */
  const OVERLAP = {
    all: ['all', 'panel', 'live', 'output'],
    panel: ['all', 'panel', 'live'],
    live: ['all', 'panel', 'live'],
    output: ['all', 'output'],
    timeline: ['timeline'],
    layout: ['layout'],
    shape: ['shape'],
  };
  const EDITOR_SCOPES = new Set(['timeline', 'layout', 'shape']);
  const MAX_CHORDS = 6;

  /* Kullanıcı kaydını temizle: bilinmeyen eylem, geçersiz bileşim, yinelenen, ayrılmış ve
     varsayılanla aynı liste atılır. `min`li eylemde az kalan liste varsayılana döner. */
  function clean(ov) {
    const out = {};
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) return out;
    for (const id of Object.keys(ov)) {
      const a = BY_ID.get(id);
      if (!a || !Array.isArray(ov[id])) continue;
      const seen = [];
      for (const s of ov[id]) {
        const c = parseChord(s);
        if (c && !RESERVED[c] && seen.indexOf(c) < 0 && seen.length < MAX_CHORDS) seen.push(c);
      }
      if (a.min && seen.length < a.min) continue;
      if (seen.join('|') === a.keys.join('|')) continue;
      out[id] = seen;
    }
    return out;
  }

  function keysOf(id, ov) {
    const a = BY_ID.get(id);
    if (!a) return [];
    if (ov && Array.isArray(ov[id])) {
      const c = clean({ [id]: ov[id] });
      return c[id] ? c[id] : a.keys.slice();
    }
    return a.keys.slice();
  }

  /* Bileşime bağlı eylem: verilen kapsamda. Kullanıcı kaydında birden çok eylem aynı
     bileşimi taşıyorsa (Ayarlar izin vermez, dosya elle yazılmış olabilir) listedeki ilk. */
  function find(chord, ov, scope) {
    if (!chord) return null;
    const sc = scope || 'all';
    for (const a of ACTIONS) {
      if (a.scope !== sc) continue;
      if (keysOf(a.id, ov).indexOf(chord) >= 0) return a.id;
    }
    return null;
  }

  function match(input, ov, scope) {
    return find(chordOf(input), ov, scope);
  }

  // Olay bu eylemin bileşimlerinden biri mi
  function is(input, ov, id) {
    const c = chordOf(input);
    return !!c && keysOf(id, ov).indexOf(c) >= 0;
  }

  /* Bileşimi kesişen kapsamda zaten kullanan eylem (Ayarlar'daki çakışma uyarısı). */
  function owner(chord, ov, id) {
    const a = BY_ID.get(id);
    const scopes = OVERLAP[a ? a.scope : 'all'];
    for (const b of ACTIONS) {
      if (b.id === id || scopes.indexOf(b.scope) < 0) continue;
      if (keysOf(b.id, ov).indexOf(chord) >= 0) return b.id;
    }
    return null;
  }

  /* Kayıtta kesişen kapsamda aynı bileşimi taşıyan eylem çiftleri. */
  function conflicts(ov) {
    const out = [];
    for (let i = 0; i < ACTIONS.length; i++) {
      for (let j = i + 1; j < ACTIONS.length; j++) {
        const a = ACTIONS[i], b = ACTIONS[j];
        if (OVERLAP[a.scope].indexOf(b.scope) < 0) continue;
        const kb = keysOf(b.id, ov);
        for (const c of keysOf(a.id, ov)) if (kb.indexOf(c) >= 0) out.push({ chord: c, ids: [a.id, b.id] });
      }
    }
    return out;
  }

  /* Kaydı değiştiren saf yardımcılar: yeni kayıt döner (girdiye dokunmaz). */
  function setKeys(ov, id, list) {
    const next = Object.assign({}, clean(ov));
    next[id] = list.slice();
    return clean(next);
  }
  function addChord(ov, id, chord) {
    const c = parseChord(chord);
    if (!c || RESERVED[c] || !BY_ID.has(id)) return clean(ov);
    const cur = keysOf(id, ov);
    if (cur.indexOf(c) >= 0) return clean(ov);
    return setKeys(ov, id, cur.concat([c]));
  }
  function removeChord(ov, id, chord) {
    const a = BY_ID.get(id);
    const cur = keysOf(id, ov);
    if (!a || (a.min && cur.length <= a.min)) return clean(ov);
    return setKeys(ov, id, cur.filter((c) => c !== chord));
  }
  function resetAction(ov, id) {
    const next = Object.assign({}, clean(ov));
    delete next[id];
    return next;
  }

  /* Ekranda: tuş parçaları (Türkçe anahtar; arayüz çevirir). macOS'ta Ctrl Cmd, Alt Option. */
  const KEY_LABEL = { Space: 'Boşluk Tuşu', Escape: 'Esc', Plus: '+', Minus: '−', ArrowLeft: '←',
    ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
  function parts(chord, mac) {
    const c = String(chord || '');
    if (!c) return [];
    const p = c.split('+');
    const key = p.pop();
    return p.map((m) => (mac && m === 'Ctrl' ? 'Cmd' : mac && m === 'Alt' ? 'Option' : m)).concat([KEY_LABEL[key] || key]);
  }
  /* Yalnız sözcük olan tuş adı çevrilir. "Alt", "End", "Home" çeviriye verilmez: sözlükte
     "Alt" Türkçe sözcük olarak "Bottom" karşılığını taşıyor. */
  function keyText(k, t) {
    return k === 'Boşluk Tuşu' && typeof t === 'function' ? t(k) : k;
  }
  function label(chord, mac, t) {
    const p = parts(chord, mac).map((k) => keyText(k, t));
    return p.join(p[p.length - 1] === '+' ? ' + ' : '+');
  }
  // Etkin ilk bileşim (bildirimlerde: "Durdurmak için Ctrl+R")
  function primary(id, ov, mac, t) {
    const k = keysOf(id, ov);
    return k.length ? label(k[0], mac, t) : '';
  }

  /* Kısayol listesi: { title, keys: [{ keys, alts, text, n }] }. Seri, bütün üyeleri
     varsayılandayken tek satır. Atanabilir eylemlerden yalnız bağlı olanlar görünür. */
  function groups(ov, mac) {
    const out = [];
    const byTitle = new Map();
    const seriesDone = new Set();
    const isDefault = (a) => keysOf(a.id, ov).join('|') === a.keys.join('|');
    for (const a of ACTIONS) {
      if (EDITOR_SCOPES.has(a.scope)) continue; // kendi panellerinde listeleniyor
      const keys = keysOf(a.id, ov);
      if (!keys.length) continue;
      let g = byTitle.get(a.group);
      if (!g) { g = { title: a.group, keys: [] }; byTitle.set(a.group, g); out.push(g); }
      if (a.series) {
        const members = ACTIONS.filter((b) => b.series && b.series.id === a.series.id);
        if (members.every(isDefault)) {
          if (!seriesDone.has(a.series.id)) {
            seriesDone.add(a.series.id);
            g.keys.push({ keys: a.series.keys.map((k) => (mac && k === 'Alt' ? 'Option' : k)), alts: [], text: a.series.text });
          }
          continue;
        }
      }
      g.keys.push({ keys: parts(keys[0], mac), alts: keys.slice(1).map((k) => parts(k, mac)), text: a.text, n: a.n || 0 });
    }
    return out;
  }

  /* Bir kapsamın satırları (düzenleyicilerin kendi listesi): tuşlar ' / ' ile, metin
     Türkçe anahtar. Tuşu kaldırılmış eylem listede yok. */
  function rows(scope, ov, mac, t) {
    const out = [];
    for (const a of ACTIONS) {
      if (a.scope !== scope) continue;
      const keys = keysOf(a.id, ov);
      if (keys.length) out.push([keys.map((c) => label(c, mac, t)).join(' / '), a.text, a.id]);
    }
    return out;
  }

  /* Ayarlar'da gösterilen, değiştirilemeyen tuşlar ve gerekçeleri. */
  const FIXED = [
    { keys: 'Tab, Shift+Tab', text: 'Klavyeyle gezinme: odak sıradaki ya da önceki denetime geçer.' },
    { keys: 'Ok tuşları, Home, End, Enter, Boşluk, Esc', text: 'Menüde, iletişim kutusunda, kaydırıcıda ve ad alanında erişilebilirlik için standart klavye davranışı; ekran okuyucular buna güvenir.' },
    { keys: 'Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A, Ctrl+Z', text: 'Yazı alanının içinde işletim sisteminin metin düzenleme davranışı.' },
    { keys: 'Alt+F4, Alt+Tab, Ctrl+Alt+Delete, Ctrl+Shift+Esc', text: 'İşletim sistemi bu tuşları uygulamaya ulaşmadan yakalar.' },
    { keys: '0…9, *, Delete', text: 'MilkDrop sprite kipinin içindeki tuşlar (iki rakam, rakamları temizle, sprite sil); MilkDrop\'un kendi tuş dili.' },
    { keys: 'Tab, Esc', text: 'Zaman çizelgesinde Tab işaretler arasında gezer, Esc tam pencereden çıkar ya da seçimi bırakır; düzen editöründe Tab pencerenin içinde döner, Esc sürüklemeyi iptal eder ya da editörü kapatır.' },
    { keys: 'Ok tuşları (düzen editörü)', text: 'Seçimi kaydırır; Shift on kat, Ctrl ince adım.' },
    { keys: 'Ok tuşları ve Enter (klip destesi)', text: 'Destenin ızgarasında gezinme ve satırı başlatma; ızgaranın kendi klavye düzeni.' },
    { keys: 'Ok tuşları (şekil düzenleyici)', text: 'Seçili şekilleri kaydırır; Shift büyük adım.' },
    { keys: '1…9, A…P, Enter, Esc (performans görünümü)', text: 'Satır ve yuva tuşları ızgaranın yerleşimini izler (soldan sağa, yukarıdan aşağı); ızgaranın kendi klavye düzeni.' },
  ];

  function fromEvent(e) {
    return { key: e.key, control: !!e.ctrlKey, meta: !!e.metaKey, alt: !!e.altKey, shift: !!e.shiftKey };
  }

  /* Panelde odak bir denetimdeyken Boşluk o denetimindir (düğmeye basar, kutuyu işaretler,
     yazı alanına boşluk yazar); denetimin kendi tuşları (isControlKey) için de aynısı.
     Öbür bileşimler yalnız yazı alanlarında bırakılır. opts.chord verilmezse karartma
     Boşluk, öbür eylemler Ctrl'li sayılır (eski çağrılar). */
  function panelAllows(action, target, opts) {
    const t = target || {};
    const tag = String(t.tagName || '').toUpperCase();
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!t.isContentEditable;
    const chord = opts && opts.chord ? opts.chord : action === 'blackout' ? 'Space' : 'Ctrl+S';
    if (!isControlKey(chord)) {
      // Kaydırıcı ve onay kutusu yazı alanı değil: orada da çalışsın
      const type = String(t.type || '').toLowerCase();
      if (tag === 'INPUT' && (type === 'range' || type === 'checkbox' || type === 'radio' || type === 'color')) return true;
      return !typing;
    }
    if (typing) return false;
    const role = typeof t.getAttribute === 'function' ? String(t.getAttribute('role') || '') : '';
    /* Fareyle tıklanmış düğme odağı tutuyor: Boşluk o düğmeye yeniden basardı (Canlı
       sayfasında AL'e tıkladıktan sonra Boşluk karartmak yerine sıradaki sahneyi alıyordu).
       Panel odağın fareyle geldiğini izler (opts.pointerFocus); öyleyse Boşluk karartır.
       Klavyeyle gezen kullanıcı için Boşluk düğmenin kendisi kalır. */
    const buttonish = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY'
      || role === 'button' || role === 'tab' || role === 'option' || role === 'menuitem' || role === 'switch';
    if (buttonish) return !!(opts && opts.pointerFocus);
    if (role === 'slider') return false;
    if (typeof t.closest === 'function' && t.closest('[tabindex], .code-editor, [contenteditable]')) return false;
    return true;
  }

  const GROUPS = groups({}, false);
  const MORE = 'Zaman çizelgesi ve düzen editörünün kendi kısayolları kendi panellerinde listelenir; hepsi Ayarlar, Kısayollar bölümünden değiştirilebilir.';

  const api = {
    ACTIONS, CONTROL_ACTIONS, RESERVED, FIXED, PAGE_NAMES, OVERLAP,
    chordOf, parseChord, isPlain, isControlKey, clean, keysOf, find, match, is, owner, conflicts,
    setKeys, addChord, removeChord, resetAction, parts, keyText, label, primary, groups, rows,
    fromEvent, panelAllows, GROUPS, MORE,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVHotkeys = api;
})();
