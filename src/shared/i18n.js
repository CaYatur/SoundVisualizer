/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Lightweight UI localization. English is the fallback; Turkish is used only
   when the operating-system/browser locale starts with "tr". */
(function () {
  const detected = (typeof navigator !== 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || 'en';
  /* Dil tercihi. Yayın sunucusu tarafından servis edilen sayfalarda (OBS
     katmanı ve mobil kumanda) uygulamanın dili sayfaya window.__SV_LOCALE ile
     enjekte edilir; telefonun kendi dili değil, uygulamanın dili geçerlidir. */
  const injected = typeof window !== 'undefined' ? window.__SV_LOCALE : null;
  const preference = injected || (typeof localStorage !== 'undefined' ? localStorage.getItem('sv-language') : null) || 'auto';
  const locale = preference === 'tr' || preference === 'en'
    ? preference
    : (/^tr(?:-|$)/i.test(detected) ? 'tr' : 'en');

  const EN = {
    'Ses Görselleştirici — Yönetici Paneli': 'Sound Visualizer — Admin Panel',
    'Ses Görselleştirici · Yönetici Paneli': 'Sound Visualizer · Admin Panel',
    'Ses Görselleştirici': 'Sound Visualizer',
    'Gruplar': 'Groups',
    'Modülasyon': 'Modulation',
    'MilkDrop Sırası': 'MilkDrop Queue',
    'dilim': 'slices',
    'Sahne ayarları': 'Scene settings',
    'Katman Ekle': 'Add Layer',
    'Kabarma': 'Swell',
    'Negatif': 'Negative',
    'Bulanık': 'Blur',
    'Flaş': 'Flash',
    'Basılı tutun': 'Press and hold',
    'Anlık Efektler': 'Momentary Effects',
    'Renkleri, geçişi, efektleri ve modülasyonu varsayılana döndürür; katmanlar kalır.': 'Returns colors, transition, effects and modulation to their defaults; layers stay.',
    'Sahne Ayarlarını Sıfırla': 'Reset Scene Settings',
    'İzleme Değeri': 'Monitor Value',
    'Katman adı': 'Layer name',
    'Sıralamak için sürükleyin. Üstteki katman önde görünür.': 'Drag to reorder. The top layer shows in front.',
    'Şuna uygulanır:': 'Applies to:',
    'Ortak MilkDrop presetine uygulanır': 'Applies to the shared MilkDrop preset',
    'Yeni katman olarak eklenir': 'Added as a new layer',
    'Kitaplıkta ara': 'Search the library',
    'Preset kaynağı': 'Preset source',
    'Aynı türdeki presetler şuna uygulanır:': 'Presets of the same kind apply to:',
    'Kendi Presetlerim': 'My Presets',
    'çift tık': 'double-click',
    'Kendi': 'Mine',
    'Studio editöründe aç': 'Open in the Studio editor',
    'Henüz favori yok. Kartın yıldızına tıklayın.': 'No favourites yet. Click the star on a card.',
    'Henüz kendi presetin yok. Studio editöründe yap ya da içe aktar.': 'No presets of your own yet. Make one in the Studio editor or import one.',
    'Sonuç yok.': 'No results.',
    'Kart boyu': 'Card size',
    'Kart boyu (Ctrl + tekerlek)': 'Card size (Ctrl + wheel)',
    'Rafı kapat, sahneyi büyüt': 'Close the shelf, enlarge the scene',
    'Rafı aç': 'Open the shelf',
    'Araçlar': 'Tools',
    'Çıktı': 'Output',
    'Stüdyo': 'Studio',
    'Zaman': 'Time',
    'Basit': 'Simple',
    'Geri al': 'Undo',
    'Yinele': 'Redo',
    'Arayüz teması': 'Interface theme',
    'Sırada': 'Next',
    'AL': 'TAKE',
    'Banka': 'Bank',
    'Ana Efektler': 'Main Effects',
    'Efekt zinciri boş.': 'The effect chain is empty.',
    'Izgaradan bir sahne seçin; AL ile canlıya geçer.': 'Pick a scene from the grid; TAKE puts it live.',
    'Tıkla: sıraya al. Çift tıkla: hemen al.': 'Click: cue. Double click: take now.',
    'Sıradaki sahneyi canlıya al': 'Put the cued scene live',
    'T-bar': 'T-bar',
    'Sürükle: sıradaki sahneyi elle karıştır. Uca varınca canlıya geçer, başa dönünce geri alınır.': 'Drag to mix the cued scene in by hand. At the far end it goes live; back at the start the change is undone.',
    'Karışımı tamamla': 'Complete the mix',
    'Solo: yalnızca solo katmanlar çizilir': 'Solo: only solo layers are drawn',
    'Sessiz: katmanı ayarlarını kaybetmeden gizler': 'Mute: hides the layer and keeps its settings',
    'Kilit: kazara düzenlemeyi engeller': 'Lock: prevents accidental edits',
    'Az kullanılan ayarları gizler; sahne aynı kalır': 'Hides rarely used settings; the scene stays the same',
    'Ses kaynakları': 'Audio sources',
    'Gösteriyi sürün: klip destesi, tempo ve Otomatik VJ.': 'Run the show: clip deck, tempo and Auto VJ.',
    'Parçaya bağlı zaman çizelgesi: sahneler, otomasyon ve işaretler.': 'A timeline tied to the track: scenes, automation and markers.',
    'Sayfalar': 'Pages',
    'Raf': 'Shelf',
    'Denetçi': 'Inspector',
    'Ayarlar': 'Settings',
    'Dil': 'Language',
    'Otomatik (Sistem dili)': 'Automatic (System language)',
    'Türkçe': 'Turkish',
    'Dil değişikliği uygulamayı yeniden yükler.': 'Changing the language reloads the application.',
    'Kapat': 'Close',
    'Ses çıkışı yakalanamadı.': 'Audio output could not be captured.',
    "Farklı bir Çıkış Aygıtı seçmeyi deneyin veya Aygıtları Yenile'ye basın. Aygıt başka bir uygulama tarafından özel (exclusive) modda kullanılıyorsa serbest bırakın.": 'Try selecting a different Output Device or press Refresh Devices. If another application is using the device in exclusive mode, release it there first.',
    'Çıkış Aygıtı': 'Output Device',
    'Otomatik Onar': 'Automatic Repair',
    // Aynı ayar klasörünü kullanan başka kopya ve ayar dosyası çakışması (#564)
    'Uygulamanın başka bir kopyası da çalışıyor.': 'Another copy of the application is running.',
    'İki kopya aynı ayar klasörünü kullanır; birinin kaydettiği ayarlar diğerininkini ezebilir.':
      'Both copies use the same settings folder, so settings saved by one can overwrite the other’s.',
    'kurulu': 'installed',
    'taşınabilir': 'portable',
    'geliştirme': 'development',
    'öz test': 'self-test',
    'ekran görüntüsü aracı': 'screenshot tool',
    'açılış': 'started',
    'Ayar dosyası bu kopyanın dışında değişti.': 'The settings file was changed outside this copy.',
    'Üstüne yazmamak için bu kopya ayarları kaydetmeyi durdurdu.': 'This copy has stopped saving settings so that it does not write over that change.',
    'Diskteki ayarları yükleyebilir ya da bu kopyadaki ayarları kaydedip diskteki değişikliğin üstüne yazabilirsiniz.':
      'You can load the settings from disk, or save this copy’s settings over the change on disk.',
    'Ayar dosyası okunamadı ya da bozuk; bu kopyadaki ayarlar yerinde duruyor.':
      'The settings file could not be read or is damaged; this copy’s settings are unchanged.',
    'Diskteki Ayarları Yükle': 'Load Settings from Disk',
    'Bu Kopyadakileri Kaydet': 'Save This Copy’s Settings',
    'Onarılıyor…': 'Repairing…',
    'Ses bekleniyor…': 'Waiting for audio…',
    'Varsayılanlara Sıfırla': 'Reset to Defaults',
    'Görselleştirme ekranında': 'In the visualizer, press',
    'Klavye kısayolları (?)': 'Keyboard shortcuts (?)',
    'Klavye Kısayolları': 'Keyboard Shortcuts',
    'Kapat (Esc)': 'Close (Esc)',
    'Üst Çubuk': 'Top Bar',
    'Her Yerde': 'Everywhere',
    'Canlı Sayfası': 'Live Page',
    'Çıkış Penceresi': 'Output Window',
    'Boşluk Tuşu': 'Space',
    'Sahneyi karart; tekrar basınca geri gelir': 'Black out the scene; press again to bring it back',
    'Anlık görüntü (PNG) kaydet': 'Save a snapshot (PNG)',
    'Kaydı başlat ya da durdur': 'Start or stop recording',
    'Bütün ayarlarda ara': 'Search every setting',
    'Sayfa değiştir: Sahne, Canlı, Zaman, Stüdyo, Çıktı': 'Switch page: Scene, Live, Time, Studio, Output',
    'Arayüzü büyüt ya da küçült': 'Make the interface larger or smaller',
    'Bu listeyi aç': 'Open this list',
    'Sahneyi sıraya al': 'Cue a scene',
    'Bütün görselleştirme pencerelerini kapat': 'Close every visualization window',
    'Tam ekran ile pencere arasında geç': 'Switch between full screen and a window',
    'Kaza Koruması açıkken kapat': 'Close while Accidental-Close Protection is on',
    'MilkDrop sprite başlat': 'Launch a MilkDrop sprite',
    'Zaman çizelgesi, klip destesi ve düzen editörünün kendi kısayolları var; her biri kendi panelinde listelenir.': 'The timeline, the clip deck and the layout editor have their own shortcuts, each listed in its own panel.',
    'Kayıt sürerken anlık görüntü alınamıyor.': 'A snapshot cannot be taken while recording.',
    'Anlık görüntü alınıyor…': 'Taking a snapshot…',
    'Kayıt durduruldu; dosya yazılıyor.': 'Recording stopped; the file is being written.',
    'Kayıt başladı. Durdurmak için Ctrl+R.': 'Recording started. Press Ctrl+R to stop.',
    'ile çıkış • Ayarlar otomatik kaydedilir': 'to exit • Settings are saved automatically',
    'Görselleştirme ekranında ESC ile çıkış • Ayarlar otomatik kaydedilir': 'Press ESC in the visualizer to exit • Settings are saved automatically',
    'Kendi Şablonlarım': 'My Presets',
    'Henüz şablon yok. Sahne sayfasında arkaplanın renklerini ayarlayın, sonra burada “Mevcut Renkleri Kaydet”e basın.': 'No presets yet. Set the background colors on the Scene page, then press “Save Current Colors” here.',
    'Şablon': 'Preset', 'Uygula': 'Apply', 'Güncelle': 'Update', 'Mevcut renklerle güncelle': 'Update with current colors',
    'Mevcut Renkleri Kaydet': 'Save Current Colors', 'Dışa Aktar': 'Export',
    'Arkaplanı Dışa Aktar': 'Export Background', 'Arkaplanı İçe Aktar': 'Import Background',
    'Arkaplan Ayarları (dosya)': 'Background Settings (file)',
    'Sabit': 'Static', 'Süzülme': 'Float', 'Yörünge': 'Orbit', 'Saçılma (sese)': 'Scatter (audio)', 'Yükselme': 'Rise', 'Düşme': 'Fall',
    'Ekran (parlak)': 'Screen (bright)', 'Toplama (ışıltı)': 'Add (glow)', 'Önde': 'Front', 'Arkada': 'Back',
    'Görsel eklemek için aşağıdaki düğmeyi kullanın. Her görsel için çok sayıda kopya (partikül) sahnede gezinir/saçılır.': 'Use the button below to add an image. Multiple copies (particles) of each image move and scatter across the scene.',
    'Görsel': 'Image', 'Değiştir': 'Replace',
    'Kopya Sayısı': 'Copy Count', 'Boyut Çeşitliliği': 'Size Variation',
    'Yayılma / Alan': 'Spread / Area', 'Ses → Boyut': 'Audio → Size',
    'Ses → Hız': 'Audio → Speed',
    'Sese Göre Hız': 'Audio-Driven Speed',
    'En Düşük Hız': 'Minimum Speed',
    'En Yüksek Hız': 'Maximum Speed',
    'Hız Yumuşatma': 'Speed Smoothing',
    'Sessizken en düşük, bant en güçlüyken en yüksek hızda oynar. Vuruşa kilitli döngü açıkken sabit Hız kullanılır.': 'Plays at the minimum speed in silence and at the maximum when the band peaks. The fixed Speed applies while a beat-locked loop is on.',
    'Üst Üste Binmeyi Engelle': 'Prevent Overlap', 'Minimum Mesafe (boyut çarpanı)': 'Minimum Distance (size multiplier)',
    'Görsel Ekle': 'Add Image', 'Resim / Logo Seç': 'Choose Image / Logo', 'Otomatik Ortala': 'Auto Center',
    'Varsayılan Çıkış (Aktif Hoparlör)': 'Default Output (Active Speaker)', 'Henüz dosya seçilmedi': 'No file selected yet',
    'Ses Dosyası Seç (MP3 / WAV / FLAC)': 'Choose Audio File (MP3 / WAV / FLAC)', 'Videoya Aktar': 'Export Video',
    'Hassasiyet': 'Sensitivity', 'Bas Güçlendirme': 'Bass Boost',
    'Renkler ve Hazır Şablonlar': 'Colors and Built-in Presets',
    'Akışkan gradyan ve palet kullanan arkaplanların renk dizisi ve hazır renk temaları.': 'Color sequence and built-in themes for fluid gradient and palette-driven backgrounds.',
    'Arkaplan (Akışkan Gradyan)': 'Background (Fluid Gradient)', 'Sese tepki veren sisli/akışkan fon. Renkler ve hazır şablonlar.': 'A misty, fluid background that reacts to audio. Includes colors and built-in presets.',
    'Stil': 'Style', 'Yumuşak (Parlamasız)': 'Soft (No Glow)', 'Plazma (Parlamalı)': 'Plasma (Glowing)',
    'Renkler': 'Colors', 'Renkler (5 nokta)': 'Colors (5 points)', 'Akış Hızı': 'Flow Speed', 'Tek Yönlü Kayma': 'Directional Drift', 'Gezinme Alanı': 'Wander Area', 'Dolanma Miktarı': 'Orbit Amount',
    'İç Dönüş (Swirl)': 'Inner Swirl', 'Ölçek (Yoğunluk)': 'Scale (Density)', 'Bozulma (Akışkanlık)': 'Warp (Fluidity)',
    'Ses Tepkisi (Dalgalanma)': 'Audio Reactivity (Waves)', 'Parlaklık (Temel)': 'Base Brightness', 'Ses Patlaması (Parlaklık)': 'Audio Burst (Brightness)',
    'Ses ile Renk Kayması': 'Audio Hue Shift', 'Hat Çizgilerini Gizle': 'Hide Line Artifacts', 'Gren': 'Grain', 'Vinyet': 'Vignette',
    'Sese duyarlı ön efekt. Frekans barları, dalga veya çember.': 'Audio-reactive foreground effect: frequency bars, waveform, or circle.',
    'Merkez Barlar': 'Center Bars', 'Gökkuşağı (Rainbow)': 'Rainbow',
    'Birincil Renk': 'Primary Color', 'İkincil Renk': 'Secondary Color', 'Ayna (Simetri)': 'Mirror (Symmetry)', 'Bar Sayısı': 'Bar Count', 'Tepe Noktaları': 'Peak Caps',
    'Min Frekans (Hz)': 'Min Frequency (Hz)', 'Max Frekans (Hz)': 'Max Frequency (Hz)', 'Parlama (Glow)': 'Glow',
    // Katman paneli
    'Medya Kaynağı': 'Media Source',
    'Web Kamerası': 'Webcam',
    'Videoyu Değiştir': 'Change Video',
    'Kapla': 'Cover',
    'Medya kapalı. Kaynak seçilince açılır.': 'Media is off. Choosing a source turns it on.',
    'Liste çizim sırasının tersinde: en üstteki katman görüntüde de en üstte.': 'The list runs opposite to draw order: the layer at the top is the topmost one in the output.',
    // Katlanan tür seçici
    'Seçili tür': 'Selected type',
    'Tüm türler': 'All types',
    'Listeyi küçült': 'Collapse the list',
    // Müzik videosu şablonları
    'Müzik Videosu': 'Music Video',
    'Label Card': 'Label Card',
    'Title Card': 'Title Card',
    'End Card': 'End Card',
    'Videonun girişi: ortada büyüyerek gelen kapak, altında parça adı ve sanatçı; tabanda ince bir bar çizgisi.': 'Video intro: the cover grows in at the centre with the track title and artist beneath it; a thin line of bars along the bottom.',
    'Videonun kapanışı: üstte serbest bir teşekkür satırı, ortada kapak ve parça bilgisi, tabanda ince barlar.': 'Video outro: a free thank-you line on top, the cover and track details in the middle, thin bars along the bottom.',
    'Kapanış Yazısı': 'Closing Text',
    'Resmî kanal düzeni: geniş bar şeridi, altında kapak ve parça bilgisi.': 'Official channel layout: a wide bar strip with the cover and track details beneath it.',
    'Artwork Card': 'Artwork Card',
    'Büyük kapak solda, parça bilgisi yanında; barlar üstte.': 'A large cover on the left with the track details beside it, bars above.',
    'Baseline Bars': 'Baseline Bars',
    'Parlak bir taban çizgisine oturan barlar, altında büyük başlık.': 'Bars sitting on a bright baseline with a large title below.',
    'Amber Room': 'Amber Room',
    'Koyu tepeden sıcak sarıya inen zemin, ortada bar şeridi.': 'A background fading from dark to warm amber, with a bar strip across the middle.',
    'Minimal White': 'Minimal White',
    'İnce beyaz barlar, koyu ve düz zemin; en sade yayın düzeni.': 'Thin white bars on a plain dark background -- the most restrained layout.',
    'Quiet Frame': 'Quiet Frame',
    'Neredeyse boş kadraj: altta küçük kart, yanında ince barlar.': 'An almost empty frame: a small card along the bottom with thin bars beside it.',
    'Corner Meter': 'Corner Meter',
    'Kart sol altta, barlar sağ altta; ikisi aynı taban çizgisinde.': 'The card bottom-left, the bars bottom-right, both on the same baseline.',
    'Centre Strip': 'Centre Strip',
    'Ortada kapak ve başlık, altında dar bar şeridi; simetrik ve sakin.': 'Cover and title in the centre with a narrow bar strip below -- symmetrical and calm.',
    'Wave Card': 'Wave Card',
    'Ekranı boydan boya geçen yumuşak dalga, altında kapak ve parça bilgisi.': 'A soft wave across the whole screen, with the cover and track details beneath it.',
    'Cover Ring': 'Cover Ring',
    'Ortada yuvarlak kapak, çevresinde dairesel spektrum; altında parça bilgisi.': 'A round cover in the centre ringed by a circular spectrum, track details below.',
    'Stage Card': 'Stage Card',
    'Büyük kapak ve başlık sol yarıda dikeyde ortada, barlar sağ yarıda.': 'A large cover and title centred on the left half, bars on the right half.',
    // Müzik arka planı şablonları
    'Müzik Arka Planı': 'Music Backdrop',
    'Aurora Backdrop': 'Aurora Backdrop',
    'Arkada yavaş kutup ışıkları ve ince dalga; ortada kapak ve parça bilgisi.': 'Slow northern lights and a thin wave behind, the cover and track details in the centre.',
    'Flow Backdrop': 'Flow Backdrop',
    'Arkada sese göre akan ince izler; sol altta kapak ve parça bilgisi.': 'Fine trails flowing with the sound behind, the cover and track details bottom-left.',
    'Nebula Backdrop': 'Nebula Backdrop',
    'Arkada yavaş bulutsu ve sarmal; ortada büyük kapak.': 'A slow nebula and helix behind, a large cover in the centre.',
    'MilkDrop Backdrop': 'MilkDrop Backdrop',
    'Arkada kısık bir MilkDrop akışı; sol altta kapak ve parça bilgisi.': 'A dimmed MilkDrop flow behind, the cover and track details bottom-left.',
    'Galaxy Backdrop': 'Galaxy Backdrop',
    'Arkada dönen yıldız diski; sol altta kapak ve parça bilgisi.': 'A turning star disc behind, the cover and track details bottom-left.',
    'Soft Glow': 'Soft Glow',
    'Arkada sese göre nefes alan yumuşak renk alanı; ortada kapak.': 'A soft color field breathing with the sound behind, the cover in the centre.',
    'Kapak': 'Cover',
    'Zemin': 'Ground', 'Parça Adı': 'Track Title',
    // Bar yerleşimi
    'Bar Yerleşimi': 'Bar Placement',
    'Bar Genişliği': 'Bar Width',
    'Bar Yüksekliği': 'Bar Height',
    'Taban Çizgisi': 'Baseline',
    'Zemin Yansıması': 'Floor Reflection',
    'Ken Burns (Yavaş Yakınlaşma ve Kayma)': 'Ken Burns (Slow Zoom and Pan)',
    'Giriş Noktası': 'In Point',
    'Çıkış Noktası': 'Out Point',
    'sona kadar': 'to the end',
    'Vuruşa Kilitli Döngü': 'Beat-Locked Loop',
    '1 vuruş': '1 beat',
    '2 vuruş': '2 beats',
    '4 vuruş (1 ölçü)': '4 beats (1 bar)',
    '8 vuruş (2 ölçü)': '8 beats (2 bars)',
    '16 vuruş (4 ölçü)': '16 beats (4 bars)',
    'Vuruşa kilitli döngü, bölümü uygulamanın temposuna göre her N vuruşta baştan başlatır; konum kaydırıcısı videoyu canlıda sarar, kaydedilmez.': 'The beat-locked loop restarts the section every N beats of the app tempo; the position slider scrubs the video live and is not saved.',
    'Ken Burns Döngüsü': 'Ken Burns Cycle',
    'Vuruşta Nabız': 'Beat Pulse',
    'Yansıma Boyu': 'Reflection Length',
    'Preset dosyası okunamadı.': 'Could not read the preset file.',
    // Bar biçimi (#879)
    'Bar Stili': 'Bar Style', 'Segmentli (LED)': 'Segmented (LED)', 'Segment Boyu': 'Segment Size',
    'Segment Aralığı': 'Segment Gap', 'Dolgu': 'Fill', 'Dikey Degrade': 'Vertical Gradient',
    'Büyüme Yönü': 'Grow Direction', 'Tepe Bekleme (sn)': 'Peak Hold (s)', 'Tepe Düşüş Hızı': 'Peak Fall Speed',
    'Tepe Rengi': 'Peak Color', 'Tepe Rengi Seç': 'Peak Color Value',
    // Tayf ölçümü
    'Tayf Ölçümü': 'Spectrum Metering',
    'Frekans Ölçeği': 'Frequency Scale', 'Logaritmik (müzikal)': 'Logarithmic (musical)',
    'Mel (algısal)': 'Mel (perceptual)', 'Bark (kritik bant)': 'Bark (critical band)',
    'Genlik Ölçeği': 'Amplitude Scale', 'Desibel (sessiz ayrıntıyı görünür kılar)': 'Decibel (makes quiet detail visible)',
    'dB Tabanı': 'dB Floor', 'Atak (sn)': 'Attack (s)', 'Bırakma (sn)': 'Release (s)',
    'Komşu Yayılımı': 'Neighbour Spread', 'Eğim (dB/oktav)': 'Tilt (dB/octave)',
    'Profil Yumuşatma': 'Profile Smoothing',
    'Bar Boşluğu': 'Bar Gap', 'Yerleşim': 'Position', 'Tam': 'Full', 'Genlik / Dolgu': 'Amplitude / Fill',
    'Logo / Merkez Görsel': 'Logo / Center Image', 'Logo / Resim': 'Logo / Image', 'Merkeze resim yerleştir; otomatik boyutlandırılır ve nabız atar.': 'Place an image in the center; it is automatically sized and pulses with audio.',
    'Logo Göster': 'Show Logo', 'Ses Nabzı': 'Audio Pulse', 'Konum': 'Position',
    'Görsel Nesneler / Partiküller': 'Visual Objects / Particles',
    'Bir veya birden fazla resim ekle; sahnede süzülsün, yörünge çizsin, sese göre saçılsın. Boyut, hız, saydamlık, ışıltı ve katman ayarlanır.': 'Add one or more images and let them float, orbit, or scatter with audio. Size, speed, opacity, glow, and layer are adjustable.',
    'Görsel Nesneleri Etkinleştir': 'Enable Visual Objects',
    'Kare hızı, çözünürlük ölçeği ve enerji ayarları.': 'Frame rate, resolution scale, and power settings.',
    'Kare Hızı (FPS)': 'Frame Rate (FPS)', '30 FPS (Düşük güç)': '30 FPS (Low power)', '60 FPS (Dengeli)': '60 FPS (Balanced)', '60 FPS (Akıcı)': '60 FPS (Smooth)', '120 FPS (Akıcı)': '120 FPS (Smooth)', 'Sınırsız': 'Unlimited',
    'Panel Önizlemesi': 'Panel Preview',
    'Düşük Güç Kipi': 'Low-Power Mode',
    'Pildeyken': 'On battery',
    'Kare hızını 30\'a indirir, efektleri kapatır, MilkDrop ve arka plan çözünürlüğünü düşürür. Dışa aktarımı ve OBS kaynağını etkilemez.': 'Lowers the frame rate to 30, turns effects off, and lowers MilkDrop and background resolution. It does not affect exports or the OBS source.',
    'Ortak': 'Shared',
    'Ortak preset': 'Shared preset',
    'Bu katmanın kendi preseti': 'This layer has its own preset',
    'Warp shader': 'Warp shader',
    'Görselleştirici açıkken uygulamayı kapatmak istediğinizden emin misiniz? Görselleştirici ekranları ve yönetici paneli sonlandırılacak.': 'Are you sure you want to close the application while the visualizer is active? The visualizer screens and the control panel will close.',
    'Bu bir varyasyon presetidir: temel mod': 'This is a variation preset: the base mode',
    've o anki tüm ayarları saklanır.': 'and all of its current settings are saved.',
    'Kod satırı': 'Line',
    'Bağımsız': 'Independent',
    'Seçim Nereye': 'Selection Goes To',
    'Ortak katmanlar': 'Shared layers',
    'Listeden seçilen preset bu katmana gider.': 'A preset chosen from the list goes to this layer.',
    'Kendi Otomatik Geçişi': 'Own Auto Advance',
    'Bu katman kendi aralığıyla geçer; havuz ve sert geçiş ortak ayardan gelir. Bütün ekranlar aynı seçimi gösterir.': 'This layer advances on its own interval; the pool and hard cuts come from the shared settings. Every screen shows the same choice.',
    'Kapalıyken bu presette durur.': 'When off, it stays on this preset.',
    'Bütün ortak katmanlarla aynı preseti gösterir.': 'Shows the same preset as all shared layers.',
    'Sahne sayfasının MilkDrop rafında bu katman için seçin': 'Choose for this layer on the MilkDrop shelf of the Scene page',
    'Çıkış açıkken seyrek (önerilen)': 'Slower while an output is open (recommended)',
    'Her zaman akıcı': 'Always smooth',
    'Her zaman seyrek (düşük güç)': 'Always slower (low power)',
    'Önizleme bütün sahneyi yeniden çizer. Çıkış penceresini etkilemez; yalnız paneldeki küçük görüntünün akıcılığı değişir.': 'The preview redraws the whole scene. This does not affect the output window; it only changes how smooth the small picture in the panel is.',
    'Sessizlikte Duraklat': 'Pause on Silence', 'İmleci Gizle': 'Hide Cursor',
    'Bir ses dosyası seç; yukarıdaki görsel ayarlarla kayıpsız videoya dönüştürülür. Ekran/ses kaydı yapılmaz — her kare birebir render edilir, ses kaynaktan kopyalanır.': 'Choose an audio file and render it to a visually lossless video using the settings above. No screen/audio recording is performed—every frame is rendered directly and audio is copied from the source.',
    'Kodlayıcı (Hız)': 'Encoder (Speed)', 'GPU — NVIDIA NVENC (çok hızlı)': 'GPU — NVIDIA NVENC (very fast)',
    'CPU — libx264 (en uyumlu, yavaş)': 'CPU — libx264 (most compatible, slow)', 'CPU — libx264 (GPU bulunamadı)': 'CPU — libx264 (GPU unavailable)',
    'Kalite': 'Quality', 'Görsel Kayıpsız (en yüksek)': 'Visually Lossless (highest)', 'Yüksek': 'High', 'Dengeli (daha küçük dosya)': 'Balanced (smaller file)',
    'Hız / Kalite Dengesi': 'Speed / Quality Balance', 'Hızlı (en hızlı dışa aktarım)': 'Fast (fastest export)', 'Dengeli (önerilen)': 'Balanced (recommended)', 'Kalite (en yavaş, en iyi sıkıştırma)': 'Quality (slowest, best compression)',
    'Bu şablon silinsin mi?': 'Delete this preset?',
    'Renk Şablonlarını İçe Aktar': 'Import Color Presets', 'İçe aktarılamadı:': 'Import failed:', 'Dosyada şablon bulunamadı.': 'No presets were found in the file.',
    'İçe Aktarılan': 'Imported', 'Arkaplan Ayarlarını İçe Aktar': 'Import Background Settings', 'Geçerli bir arkaplan dosyası değil.': 'This is not a valid background file.',
    'Önce bir ses dosyası seçin.': 'Choose an audio file first.', 'Başlatılamadı': 'Could not start', 'Hazırlanıyor…': 'Preparing…',
    'Zaman çizelgesi sesi kullanılıyor: {n} klip, {d}': 'Using timeline audio: {n} clips, {d}', 'Zaman çizelgesi sesi': 'Timeline audio',
    'Bu klip logo kitaplığındaki resme başvurur.': 'This clip uses an image from the logo library.',
    'Kitaplıkta logo yok. Bilgisayar yedeğinden gelen logolar burada görünür.': 'No logos in the library. Logos from a computer backup appear here.',
    'Başka ses dosyası kullan': 'Use another audio file',
    'Ses dosyası gerekmiyor: video çizelgenin uzunluğunda, sessiz çıkar.': 'No audio file needed: the video is the length of the timeline, without sound.',
    'Çizelge sesinin süresi': 'Length of the timeline audio', 'Zaman çizelgesinin uzunluğu (sessiz)': 'Length of the timeline (silent)',
    'Etkin çizelge': 'Active timeline',
    'Süre (dd:ss ya da sa:dd:ss)': 'Duration (mm:ss or hh:mm:ss)', 'Saniye, dd:ss ya da sa:dd:ss yazın (1 sn – 4 sa).': 'Type seconds, mm:ss or hh:mm:ss (1 s – 4 h).',
    'Geçerli bir süre yazın: 1 sn ile 4:00:00 arası (ör. 90, 1:30, 1:02:05).': 'Type a valid duration between 1 s and 4:00:00 (for example 90, 1:30, 1:02:05).', 'Zaman çizelgesi sesi karıştırılıyor…': 'Mixing the timeline audio…',
    'Çizelgenin sesi kullanılıyor. Başka bir dosya için "Başka ses dosyası kullan"ı açın.': 'The timeline audio is used. Turn on "Use another audio file" to pick a file.',
    'Tüm ayarlar varsayılana dönecek. Emin misiniz?': 'All settings will be reset to defaults. Are you sure?',
    'Kodlanıyor': 'Encoding', 'kareler bitti, video yazılıyor.': 'frames complete, writing video.',
    'bilinmeyen hata': 'unknown error', 'Ses alınamıyor — yönetici panelinden çıkış aygıtı seçin': 'No audio — select an output device in the admin panel',
    'Ses kaynağı seçilmedi — Ses Kaynakları\'ndan bir kaynak seçin': 'No audio source selected — choose one in Audio Sources',
    'Ses alınamıyor — Ses Kaynakları\'ndan bir aygıt seçin': 'No audio — choose a device in Audio Sources',
    'Canlı ses bağlantısı yok — önizleme ses alamıyor. Ses Kaynakları\'ndan bir kaynak seçin.': 'No live audio connection — the preview gets no audio. Choose a source in Audio Sources.',
    'Canlı seçili ama ses gelmiyor — demo sinyaline dönmek için tıklayın': 'Live is selected but no audio arrives — click to switch to the demo signal',
    'Gün Batımı': 'Sunset', 'Okyanus': 'Ocean', 'Gece': 'Night', 'Buz': 'Ice', 'Lav': 'Lava', 'Orman': 'Forest', 'Aurora': 'Aurora',
    'Windows Dynamic Lighting': 'Windows Dynamic Lighting',
    'Uyumlu RGB aygıtlarını görselleştirici renkleriyle senkronize eder. Varsayılan olarak kapalıdır.': 'Synchronizes compatible RGB devices with the visualizer colors. Disabled by default.',
    'Aydınlatma Aygıtlarını Tara': 'Scan Lighting Devices',
    'Aydınlatma Modu': 'Lighting Mode',
    'Görselleştirici ile Senkron': 'Visualizer Sync',
    'Tüm Aygıtlarda Tek Renk': 'Single Color on All Devices',
    'Aygıt Başına Renk': 'Per-Device Color',
    'LED / Bölge Başına Renk': 'Per-LED / Zone Color',
    'LED / bölge': 'LED / zone',
    'Ses Tepkisi': 'Audio Reactivity',
    'Güncelleme Hızı': 'Update Rate',
    'Arka plan Dynamic Lighting kimliği hazır': 'Background Dynamic Lighting identity is ready',
    'Portable sürüm yalnızca CaYaDev SoundVisualizer odaktayken aydınlatmayı kontrol eder.': 'The portable build controls lighting only while CaYaDev SoundVisualizer is focused.',
    'Ön plan kontrol durumu, Dynamic Lighting etkinleştirildiğinde izlenir.': 'Foreground control status is monitored when Dynamic Lighting is enabled.',
    'Not: Portable sürüm yalnızca uygulama odaktayken aydınlatmayı kontrol eder. Başka uygulamalara geçtiğinizde de kontrolün sürmesi gerekiyorsa installer sürümünü kullanın.': 'Note: The portable build controls lighting only while the application is focused. Use the installer build if control must continue after switching to another application.',
    'Arka plan kimliği bulunamadı; ön plan kontrolü kullanılabilir.': 'Background identity was not found; foreground control is still available.',
    'Geliştirme modunda yalnızca ön plan kontrolü kullanılabilir.': 'Only foreground control is available in development mode.',
    'Arka plan Dynamic Lighting kimliği kurulamadı.': 'Background Dynamic Lighting identity could not be installed.',
    'Not: Arka planda kontrolün sürmesi için Windows Dynamic Lighting > Arka plan ışık denetimi bölümünde CaYaDev SoundVisualizer uygulamasını listenin en üstüne taşıyın. Başka bir uygulama yine kontrolü alıyorsa “Ön plandaki uyumlu uygulamalar her zaman aydınlatmayı denetler” seçeneğini kapatın.': 'Note: To keep control in the background, move CaYaDev SoundVisualizer to the top of Windows Dynamic Lighting > Background light control. If another application still takes control, turn off “Compatible apps in the foreground always control lighting.”',
    'Görselleştirici Renk Akışı': 'Visualizer Color Flow',
    'Görselleştiricinin bar renklerini aygıt ve LED’lere yayar.': 'Spreads the visualizer bar colors across devices and LEDs.',
    'Bar Spektrum Eşleme': 'Bar Spectrum Mapping',
    'Her LED’i karşılık gelen frekans barının rengi ve yüksekliğiyle sürer.': 'Drives each LED with the color and height of its matching frequency bar.',
    'Bas · Mid · Tiz Bölgeleri': 'Bass · Mid · Treble Zones',
    'Bas, orta ve tiz frekanslarını ayrı renk bölgelerine böler.': 'Splits bass, mid, and treble frequencies into separate color zones.',
    'Arka Plan Işık Senkronu': 'Background Light Sync',
    'Arka plan gradyanının renk, akış ve ses tepkisini ışıklara taşır.': 'Transfers background gradient colors, motion, and audio response to the lights.',
    'Eşzamanlı Ritim Patlaması': 'Synchronized Beat Flash',
    'Seçilen frekans vuruşunda tüm aygıtları aynı tonda parlatır.': 'Flashes every device in the same tone on the selected frequency beat.',
    'Frekans Dalga / Ripple': 'Frequency Wave / Ripple',
    'Vuruşları LED dizileri boyunca hareket eden renk dalgalarına dönüştürür.': 'Turns beats into color waves moving across LED arrays.',
    'Bar + Arka Plan Füzyonu': 'Bar + Background Fusion',
    'Bar spektrumu ile arka plan ışıklarını aynı anda karıştırır.': 'Blends the bar spectrum and background lighting at the same time.',
    'Aygıtlar Arası Renk Akışı': 'Cross-Device Color Flow',
    'Renkleri tüm aygıt ve LED’ler boyunca kesintisiz dolaştırır.': 'Moves colors continuously across all devices and LEDs.',
    'Genel Parlaklık': 'Master Brightness',
    'Genel Dinamik Ayarlar': 'General Dynamic Settings',
    'LED Yerleşimi': 'LED Layout',
    'Tüm Aygıtlarda Kesintisiz': 'Continuous Across All Devices',
    'Her Aygıtta Baştan Başla': 'Restart on Each Device',
    'Sessizlikte Işık': 'Idle Light Level',
    'Seviye Dengeleme': 'Level Balance',
    'Gürültü Kapısı': 'Noise Gate',
    'Işık Eğrisi': 'Light Curve',
    'Işık eğrisi 1 iken parlaklık sesle doğru orantılıdır (eski yanıt). Yükseldikçe orta seviyeler kararır.':
      'At 1 the light curve is proportional to the sound (the previous response). Higher values darken the middle levels.',
    'Seçilen bant ışığı o frekanstan sürer. Otomatik seçim bas, orta ve tizi eşit tartıp en güçlüsünü izler.':
      'The selected band drives the light from that frequency. Auto weighs bass, mid and treble equally and follows the strongest.',
    'Renk Doygunluğu': 'Color Saturation',
    'Renk Yayılımı': 'Color Spread',
    'Görselleştirici Bar Renkleri': 'Visualizer Bar Colors',
    'Arka Plan Gradyanı': 'Background Gradient',
    'Bas · Mid · Tiz Renkleri': 'Bass · Mid · Treble Colors',
    'Tam Spektrum Gökkuşağı': 'Full-Spectrum Rainbow',
    'Birincil · İkincil Renk': 'Primary · Secondary Colors',
    'MilkDrop Görüntüsü (Canlı)': 'MilkDrop Picture (Live)',
    'Frekans Renkleri ve Hassasiyet': 'Frequency Colors and Sensitivity',
    'Bas Rengi': 'Bass Color', 'Orta Frekans Rengi': 'Mid Color', 'Tiz Rengi': 'Treble Color',
    'Bas Hassasiyeti': 'Bass Sensitivity', 'Orta Frekans Hassasiyeti': 'Mid Sensitivity', 'Tiz Hassasiyeti': 'Treble Sensitivity',
    'Renk Akış Hızı': 'Color Flow Speed', 'Sesle Hızlanma': 'Audio Acceleration',
    'Bar Kontrastı': 'Bar Contrast', 'Bölge Geçiş Yumuşaklığı': 'Zone Blend',
    'Arka Plan Akış Çarpanı': 'Background Flow Multiplier',
    'Vuruş ve Işık Patlaması': 'Beat and Light Flash',
    'Patlamayı Tetikleyen Bant': 'Flash Trigger Band',
    'Orta Frekans': 'Mid', 'Genel Ses Seviyesi': 'Overall Level', 'En Güçlü Frekansı Otomatik Seç': 'Automatically Select Strongest Band',
    'Patlama Eşiği': 'Flash Threshold', 'Patlama Gücü': 'Flash Strength', 'Patlama Sönümleme': 'Flash Decay',
    'Dalga Hareketi': 'Wave Motion', 'Dalga Yönü': 'Wave Direction',
    'İleri': 'Forward', 'Geri': 'Reverse', 'Her Vuruşta Yön Değiştir': 'Alternate Direction on Every Beat',
    'Dalga Hızı': 'Wave Speed', 'Dalga Genişliği': 'Wave Width',
    'Arka Plan Karışım Oranı': 'Background Mix',
    'Aygıtlar Arası Akış Hızı': 'Cross-Device Flow Speed', 'Sesle Akış Hızlanması': 'Audio Flow Acceleration',
    'Rainbow Işık Akışı': 'Rainbow Light Flow',
    'Gökkuşağı renklerini sıralı veya tüm LED’lerde tek ton olarak dolaştırır.': 'Moves rainbow colors sequentially or as one shared tone across all LEDs.',
    'Bant Tepki Profili': 'Band Response Profile',
    'Anlık / Katı': 'Instant / Hard', 'Vuruşlu / Sert': 'Punchy / Hard', 'Yumuşak / Akıcı': 'Smooth / Fluid',
    'Bant Saldırı Hızı': 'Band Attack Speed', 'Bant Bırakma Hızı': 'Band Release Speed',
    'Bant Gürültü Eşiği': 'Band Noise Threshold', 'Bant Sertliği': 'Band Hardness', 'Bant Ayrıştırma': 'Band Separation',
    'Bant LED Deseni': 'Band LED Pattern',
    "LED'lerde Sırayla Bas · Mid · Tiz": 'Alternate Bass · Mid · Treble Across LEDs',
    'Merkezden Aynalı Dağılım': 'Mirrored from the Center',
    "En Güçlü Bant Tüm LED'lerde": 'Strongest Band on All LEDs',
    'Rainbow Ayarları': 'Rainbow Settings', 'Rainbow Dağıtımı': 'Rainbow Distribution',
    "LED'lerde Sıralı Gökkuşağı": 'Sequential Rainbow Across LEDs', "Tüm LED'lerde Aynı Ton": 'Same Tone on All LEDs',
    'Parlaklığa Tepki Veren Ses': 'Audio Source for Brightness', 'En Güçlü Frekans': 'Strongest Frequency',
    'Rainbow Akış Hızı': 'Rainbow Flow Speed', 'Rainbow Renk Yayılımı': 'Rainbow Color Spread',
    'Rainbow Taban Parlaklığı': 'Rainbow Base Brightness', 'Sese Göre Parlaklık Gücü': 'Audio Brightness Strength',
    'Eşik Tetiklemeli Arka Plan Patlaması': 'Threshold-Triggered Background Burst',
    'Yalnızca seçilen ses kaynağı eşiği geçtiğinde arka planın gerçek anlık rengiyle ışık darbesi üretir.': 'Produces a light burst using the real current background color only when the selected audio source crosses the threshold.',
    'Eşik Tetiklemeli Patlama Ayarları': 'Threshold-Triggered Burst Settings',
    'İzlenecek Tek Ses Kaynağı': 'Single Audio Source to Monitor',
    'Eşik Üstü Davranış': 'Above-Threshold Behavior',
    'Yalnızca Darbe / Patlama': 'Pulse / Burst Only',
    'Eşik Üstünde Orantılı Parlama': 'Proportional Glow Above Threshold',
    'Darbe + Orantılı Parlama': 'Pulse + Proportional Glow',
    'Tetikleme Eşiği': 'Trigger Threshold',
    'Eşik Üstü Patlama Gücü': 'Above-Threshold Burst Strength',
    'Eşik Altı Taban Işığı': 'Below-Threshold Base Light',
    'Darbeler Arası Süre (ms)': 'Time Between Bursts (ms)',
    'Arka Plan Renk Eşleme': 'Background Color Mapping',
    'Seçilen Frekans Bölgesinin Rengi': 'Selected Frequency Region Color',
    'Arka Plan Merkez Rengi': 'Background Center Color',
    "Arka Plan Renklerini LED'lere Yay": 'Spread Background Colors Across LEDs',
    'Seçilen kaynak eşik altında kaldığında yalnızca taban ışığı görünür. Eşik aşıldığında, aşma miktarı patlamanın parlaklığını ve beyaz vurgu oranını belirler.': 'Only the base light is shown while the selected source stays below the threshold. Once crossed, the amount above the threshold controls burst brightness and white highlight intensity.',
    'Renk şablonları hariç tüm uygulama ayarlarını tek JSON dosyasında taşıyın.': 'Move all application settings except color presets in a single JSON file.',
    'Ses, görünüm, Dynamic Lighting, performans, logo, görsel nesneler ve video dışa aktarma ayarlarını JSON dosyasına kaydeder. Renk şablonlarınız ve sahneleriniz dosyaya dahil edilmez ve içe aktarma sırasında korunur; onların kendi dışa aktarma düğmeleri vardır.': 'Saves audio, appearance, Dynamic Lighting, performance, logo, visual objects, and video export settings to a JSON file. Your color presets and scenes are excluded and preserved during import; they have their own export buttons.',
    'Mevcut ayarlar yedekteki değerlerle değiştirilecek. Renk şablonlarınız ve sahneleriniz korunacak. Devam edilsin mi?': 'Current settings will be replaced with the values in the backup. Your color presets and scenes will be preserved. Continue?',
    'Ayarlar başarıyla içe aktarıldı. Renk şablonlarınız ve sahneleriniz değiştirilmedi.': 'Settings imported successfully. Your color presets and scenes were left unchanged.',
    'Tüm Ayarları Dışa Aktar': 'Export All Settings', 'Ayarları İçe Aktar': 'Import Settings',
    'Ses, görünüm, Dynamic Lighting, performans, logo, görsel nesneler ve video dışa aktarma ayarlarını JSON dosyasına kaydeder. Kullanıcı renk şablonları dosyaya dahil edilmez ve içe aktarma sırasında korunur.': 'Saves audio, appearance, Dynamic Lighting, performance, logo, visual objects, and video export settings to a JSON file. User color presets are excluded and preserved during import.',
    'Dışa Aktarma Render': 'Export Renderer',

    // ---- Yeni arkaplan modları ----

    // ---- Uygulama içi onay / bildirim ----
    'Emin misiniz?': 'Are you sure?',
    'Vazgeç': 'Cancel',
    'Evet, devam et': 'Yes, continue',
    'Kategoriyi sıfırla': 'Reset category',
    'Hepsini sıfırla': 'Reset everything',
    'İçe aktar': 'Import',
    'Bu kategorideki tüm ayarlar varsayılana dönecek.': 'All settings in this category will return to their defaults.',
    'Tüm ayarlar varsayılana dönecek. Renk şablonlarınız ve sahneleriniz korunur.': 'All settings will return to their defaults. Your color presets and scenes are preserved.',
    'Bu sahne silinecek.': 'This scene will be deleted.',
    'Bu renk şablonu silinecek.': 'This color preset will be deleted.',
    'Bu renk şablonu mevcut renklerle güncellenecek.': 'This color preset will be updated with the current colors.',
    'Mevcut ayarlar yedekteki değerlerle değiştirilecek. Renk şablonlarınız ve sahneleriniz korunacak.': 'Current settings will be replaced with the values in the backup. Your color presets and scenes will be preserved.',
    'Bu ayarı varsayılana döndür': 'Reset this setting to its default',

    // ---- Ayarlar penceresi anahtarları ----
    'Görselleştirmeyi Her Zaman Üstte Tut': 'Keep Visualization Always on Top',
    'Başka bir uygulama öne çıksa bile görselleştirme ekranı üstte kalır.': 'The visualization screen stays on top even when another application comes to the foreground.',
    'Görselleştirme artık her zaman üstte kalacak.': 'The visualization will now stay always on top.',
    'Her zaman üstte kapatıldı.': 'Always on top turned off.',
    'Kaza Koruması': 'Accidental-Close Protection',
    'Görselleştirme penceresi beklenmedik biçimde kapanırsa (çökme, Alt+F4) anında geri açılır. Panelden ya da ESC ile kapatmak her zaman çalışır.': 'If the visualizer window closes unexpectedly (a crash, Alt+F4) it reopens immediately. Closing from the panel or with Esc always works.',
    'ESC ile Kapatmayı Devre Dışı Bırak': 'Disable Closing with Esc',
    'Yalnızca Kaza Koruması açıkken çalışır. Bu haldeyken görselleştirme ancak paneldeki “Kapat” düğmesiyle ya da pencere odaktayken Ctrl+Shift+Q (veya Ctrl+Alt+Shift+Q) ile kapanır.': 'Only applies while Accidental-Close Protection is on. The visualizer then closes only from the panel’s Close button, or with Ctrl+Shift+Q (or Ctrl+Alt+Shift+Q) while the window has focus.',
    'Yalnızca Kaza Koruması açıkken çalışır. Bu haldeyken görselleştirme ancak paneldeki “Kapat” düğmesiyle ya da pencere odaktayken Ctrl+Alt+Shift+Esc ile kapanır.': 'Only applies while Accidental-Close Protection is on. The visualizer then closes only from the panel’s Close button, or with Ctrl+Alt+Shift+Esc while the window has focus.',
    'Kaza koruması açık — kapanan görselleştirme penceresi geri açılır.': 'Accidental-close protection is on — a closed visualizer window will reopen.',
    'Kaza koruması kapatıldı.': 'Accidental-close protection turned off.',
    'ESC artık kapatmıyor. Kapatmak için paneldeki Kapat düğmesini ya da Ctrl+Shift+Q kullanın.': 'Esc no longer closes. Use the panel’s Close button or Ctrl+Shift+Q instead.',
    'ESC artık kapatmıyor. Kapatmak için paneldeki Kapat düğmesini ya da Ctrl+Alt+Shift+Esc kullanın.': 'Esc no longer closes. Use the panel’s Close button or Ctrl+Alt+Shift+Esc instead.',
    'ESC ile kapatma yeniden açık.': 'Closing with Esc is enabled again.',
    'ESC kapatma kapalı. Kapatmak için Kapat düğmesini ya da Ctrl+Shift+Q kullanın.': 'Closing with Esc is off. Use the Close button or Ctrl+Shift+Q.',
    'ESC kapatma kapalı. Kapatmak için Kapat düğmesini ya da Ctrl+Alt+Shift+Esc kullanın.': 'Closing with Esc is off. Use the Close button or Ctrl+Alt+Shift+Esc.',
    'Görselleştirme penceresi beklenmedik biçimde kapandı, kaza koruması geri açtı.': 'The visualizer window closed unexpectedly; accidental-close protection reopened it.',
    'Bir çıkış penceresinin çizim süreci tekrar tekrar kapandı; yeniden yükleme durduruldu. Pencereyi kapatıp yeniden açın.': 'The render process of an output window keeps exiting; reloading has stopped. Close and reopen the window.',
    'Görselleştirme penceresi sürekli kapanıyor; kaza koruması geri açmayı bıraktı.': 'The visualizer window keeps closing; accidental-close protection has stopped reopening it.',
    'Yanlışlıkla Kapatmayı Önle': 'Prevent Accidental Close',
    'Görselleştirici açıkken uygulamanın yanlışlıkla kapatılmasını engeller; çıkışta onay ister.': 'Prevents the application from accidentally closing while the visualizer is active; asks for confirmation before exiting.',
    'Yanlışlıkla kapatma koruması açık — görselleştirici açıkken onay istenir.': 'Accidental-close protection is on — confirmation will be requested while the visualizer is active.',
    'Yanlışlıkla kapatma koruması kapatıldı.': 'Accidental-close protection turned off.',
    'Görselleştirici açıkken uygulamayı kapatmak istediğinizden emin misiniz?': 'Are you sure you want to close the application while the visualizer is active?',
    'Görselleştirici ekranları ve yönetici paneli sonlandırılacak.': 'Visualizer displays and the admin panel will be closed.',
    'Uygulamayı Kapat': 'Close Application',
    'İptal': 'Cancel',
    'Zaman Çizelgesi': 'Timeline',
    'Sahneleri ve ayar değişimlerini zamana yayın. Ölçüye ya da saniyeye hizalı planlayın; oynatma kafası tüm ekranları birlikte sürer.': 'Lay scenes and setting changes out along time. Plan to the bar or to the second; the playhead drives every screen together.',
    'Klip Destesi': 'Clip Deck',
    'Sahneleri, şablonları ve medyayı bir ızgaraya yerleştirip vuruşa hizalı ateşleyin. Sütun başlatmak satırın tamamını sahne gibi çalıştırır.': 'Place scenes, templates and media on a grid and fire them on the beat. Launching a column runs the whole row as a scene.',
    'Zaman Çizelgesini Etkinleştir': 'Enable Timeline',
    'Çizelge adı': 'Timeline name',
    'Bu zaman çizelgesi silinsin mi?': 'Delete this timeline?',
    'Yeni zaman çizelgesi': 'New timeline',
    'Sağ tık: yeniden adlandır / pasifleştir / sil': 'Right-click: rename / disable / delete',
    'pasif (çıkışa/dışa aktarıma uygulanmaz). Sağ tık: menü': 'disabled (not applied to output/export). Right-click: menu',
    'pasif (çıkışa/dışa aktarıma uygulanmaz). Çift tık: adlandır; sağ tık: menü': 'disabled (not applied to output/export). Double-click: rename; right-click: menu',
    'Çift tık: adlandır. Sağ tık: menü': 'Double-click: rename. Right-click: menu',
    'Yeniden adlandır': 'Rename',
    'Pasifleştir (silme)': 'Disable (do not delete)',
    'Etkinleştir': 'Enable',
    'Boş klip': 'Empty clip',
    'Klip içeriği': 'Clip content',
    'Klip kopyası': 'Clip copy',
    'Kaynak bulunamadı': 'Source missing',
    'İçerik': 'Content',
    'Klip kopyası varsa kaynak yerine kullanılır.': 'When present, the clip copy replaces the source.',
    'Dışa aktarılacak çizelge': 'Timeline to export',
    'Dışa aktarım seçilen çizelgenin 0. saniyesinden başlar; boşluklar siyahtır.': 'Export starts at time zero of the selected timeline; gaps are black.',
    'Dışa aktarılacak çizelge bulunamadı; yeniden seçin.': 'The export timeline was not found; select it again.',
    'Seçilen çizelge pasif; dışa aktarmadan önce etkinleştirin.': 'The selected timeline is passive; enable it before exporting.',
    'Seçilen çizelgede kullanılabilir görsel klip yok; çizelgeyi ve kaynakları denetleyin.': 'The selected timeline has no usable visual clips; check the timeline and its sources.',
    'Zaman çizelgesini dahil et': 'Include timeline',
    'Zaman çizelgesi kapalı. Açtığınızda oynatma kafası tüm görselleştirici ekranlarını birlikte sürer.': 'The timeline is off. Turn it on and the playhead drives every visualizer screen together.',
    'Klip Destesini Etkinleştir': 'Enable Clip Deck',
    'Klip destesi kapalı. Açtığınızda vuruş ızgarası sürekli akar ve yuvalar ölçüye hizalı ateşlenir.': 'The clip deck is off. Turn it on and the beat grid runs continuously, firing slots aligned to the bar.',
    'Oynat': 'Play',
    'Duraklat': 'Pause',
    'Durdur ve başa dön': 'Stop and return to start',
    'Önceki işaret': 'Previous marker',
    'Sonraki işaret': 'Next marker',
    'Tempo (BPM)': 'Tempo (BPM)',
    'Yakalama': 'Snapping',
    'Oynatma kafasındaki tempo (BPM)': 'Tempo at the playhead (BPM)',
    // ---- Düzen editörü (#534) ----
    'Düzen Editörü': 'Layout Editor',
    // Düzen editörü (yeniden yazım, #905): hizalama, çoklu seçim, kısayol listesi
    'Sola Hizala': 'Align Left',
    'Yatayda Ortala': 'Center Horizontally',
    'Sağa Hizala': 'Align Right',
    'Üste Hizala': 'Align Top',
    'Dikeyde Ortala': 'Center Vertically',
    'Alta Hizala': 'Align Bottom',
    'Yatayda Eşit Dağıt': 'Distribute Horizontally',
    'Dikeyde Eşit Dağıt': 'Distribute Vertically',
    'Sürükle': 'Drag',
    'Öğeyi taşır; seçili öğelerin hepsi birlikte gider': 'Moves the element; all selected elements move together',
    'Sürüklerken tek eksende tutar': 'Keeps the drag on one axis',
    'Sürüklerken yakalamayı kapatır': 'Turns snapping off while dragging',
    'Shift + Tık': 'Shift + Click',
    'Öğeyi seçime ekler ya da seçimden çıkarır': 'Adds the element to the selection or removes it',
    'Bütün öğeleri seçer': 'Selects every element',
    'Ok Tuşları': 'Arrow Keys',
    'Seçimi kaydırır (Shift: on kat, Ctrl: ince)': 'Nudges the selection (Shift: ten times, Ctrl: fine)',
    'Odaktaki öğeyi büyütür ve küçültür (Shift: on kat)': 'Grows and shrinks the focused element (Shift: ten times)',
    'Odaktaki öğeyi gizler ya da gösterir': 'Hides or shows the focused element',
    'Odaktaki öğeyi kilitler ya da kilidini açar': 'Locks or unlocks the focused element',
    'Geri alır': 'Undoes the last step',
    'Yineler': 'Redoes the undone step',
    'Sürüklemeyi iptal eder; sürükleme yoksa editörü kapatır': 'Cancels the drag; closes the editor when nothing is being dragged',
    'Geçmiş': 'History',
    'Kılavuzlar': 'Guides',
    'tek eksen': 'one axis',
    'yakalama kapalı': 'snapping off',
    'seçime ekle': 'add to selection',
    'kaydır': 'nudge',
    'tüm kısayollar': 'all shortcuts',
    'Öğe seçili değil': 'Nothing selected',
    'öğe seçili': 'elements selected',
    'Tümünü Seç': 'Select All',
    'Birden çok öğe seçili: sürükleme, ok tuşları ve hizalama hepsine uygulanır. Aşağıdaki alanlar son seçilen öğenin.': 'Several elements are selected: dragging, the arrow keys and alignment apply to all of them. The fields below belong to the last one selected.',
    'Katman kilitli; konumu değişmez. Kilidi listedeki düğmeyle açın.': 'The layer is locked; its position does not change. Unlock it with the button in the list.',
    'duzen.json': 'layout.json',
    'Çıktı oranı': 'Output aspect',
    'Güvenli alanlar': 'Safe areas',
    'Platform arayüzü': 'Platform interface',
    'Taralı alanlar 9:16 ve 1:1\'de kısa video uygulamalarının arayüzünün kapladığı yerler; yazı ve logo dışında kalsın. Yalnız kılavuz, videoya girmez.': 'Hatched areas in 9:16 and 1:1 are where short-video apps draw their interface; keep text and logo out of them. Guides only, they are not in the video.',
    'Platform arayüzünün kapladığı alan': 'Area covered by the platform interface',
    'Öğeler': 'Elements',
    'ok tuşlarıyla taşıyın': 'move with the arrow keys',
    'Yatay Merkez': 'Horizontal Centre',
    'Yazı Boyu': 'Text Size',
    'En Büyük Genişlik': 'Maximum Width',
    // ---- Canlı / dışa aktarım eşliği (#539) ----
    'Sahnede kamera katmanı var: kamera canlı bir kaynak, videoda boş kalır. Video dosyası katmanları videoya girer.': 'The scene has a camera layer: a camera is a live source and stays empty in the video. Video file layers are exported.',
    // ---- Açılış animasyonu (#537) ----
    'Açılış Animasyonu': 'Reveal Animation',
    'Açılış Türü': 'Reveal Type',
    'Açılış Süresi (sn)': 'Reveal Duration (s)',
    'Gecikme (sn)': 'Delay (s)',
    'Kayma Mesafesi': 'Slide Distance',
    'Aşağı Kayma': 'Slide Down',
    'Sola Kayma': 'Slide Left',
    'Sağa Kayma': 'Slide Right',
    'Yavaşlayarak': 'Ease Out',
    'Yumuşak Giriş-Çıkış': 'Ease In-Out',
    'Esneyerek': 'Overshoot',
    'Açılışı Oynat': 'Play Reveal',
    'Sırayla Geciktir': 'Stagger',
    'Öğe videonun başında, sahne yüklenince ya da "Açılışı Oynat" ile gelir; aynı sahnede kalan öğe yeniden oynamaz. Yazının ve parça kartının kendi giriş canlandırması içerik değişince oynar; açılış onun üstüne bir kez uygulanır.': 'An element arrives at the start of the video, when the scene loads, or with "Play Reveal"; an element that stays in the same scene does not play again. Text and the now playing card have their own entrance that plays when their content changes; the reveal is applied once on top of it.',
    // ---- Logo değişimi (#535) ----
    'Logo Değişimi': 'Logo Swapping',
    'Değişecek Görseller': 'Images to Swap',
    'Değişecek görseller': 'Images to swap',
    'Değişim Kuralı': 'Swap Rule',
    'Her N saniyede': 'Every N seconds',
    'Her N ölçüde': 'Every N bars',
    'Bas vuruşunda': 'On a bass hit',
    'Rastgele aralıklarla': 'At random intervals',
    'En Kısa (sn)': 'Shortest (s)',
    'En Uzun (sn)': 'Longest (s)',
    'Eşik (0–1)': 'Threshold (0–1)',
    'En Az Ara (sn)': 'Minimum Gap (s)',
    'Geçiş': 'Transition',
    'Logo kitaplığı boş. Yukarıdaki "Kitaplığa Ekle" ile görsel ekleyin.': 'The logo library is empty. Add images with "Add to Library" above.',
    'Değişim için en az iki görsel seçin.': 'Select at least two images to swap.',
    'Tempo: zaman çizelgesi açıksa onun temposu, değilse kilitli tempo; ikisi de yoksa 120 BPM.': 'Tempo: the timeline\'s tempo when it is on, otherwise the locked tempo; 120 BPM if neither is set.',
    'Sıra canlı çıkışta ve video dışa aktarımında aynıdır: süre ve ölçü kuralları saatten, rastgele aralıklar sabit bir tohumdan hesaplanır.': 'The order is the same live and in video export: the seconds and bars rules follow the clock, and random intervals come from a fixed seed.',
    'Biçem': 'Style',
    'Yazı Kaynağı': 'Text Source',
    'Yazı İçeriği': 'Text Content',
    'Sade': 'Clean',
    'Alt Bant': 'Lower Third',
    'Kalın Ekran': 'Bold Screen',
    'İnce': 'Thin',
    'Sabit Yazı': 'Fixed Text',
    'Çalan Parça — Başlık': 'Now Playing — Title',
    'Çalan Parça — Sanatçı': 'Now Playing — Artist',
    'Çalan Parça — Başlık ve Sanatçı': 'Now Playing — Title and Artist',
    'Çalan parça sistemden okunur; okunamazsa Çalan Parça katmanına elle yazılan parça bilgisi çizilir.': 'Now playing is read from the system; if it cannot be read, the track details typed on the Now Playing layer are drawn.',
    'Düzeni Dışa Aktar': 'Export Layout',
    'Düzeni İçe Aktar': 'Import Layout',
    'Dışa aktarılacak öğe yok.': 'There is no element to export.',
    'Bu bir düzen dosyası değil.': 'This is not a layout file.',
    'Dosyadaki öğeler bu sahnede aynı türdeki öğelerin konumunu ve görünüşünü değiştirecek; eksik olanlar eklenecek. Logo görseliniz ve parça bilgileriniz değişmez.': 'The elements in the file will change the position and look of the same kinds of element in this scene, and missing ones will be added. Your logo image and track details stay as they are.',
    'Düzeni Uygula': 'Apply Layout',
    'Düzen uygulandı.': 'Layout applied.',
    'Bu sahnede yerleştirilebilir öğe yok. Barlar, çalan parça kartı, metin ya da logo katmanı ekleyin.': 'This scene has no element to place. Add a bars, now-playing card, text or logo layer.',
    'Bir öğe seçin: önizlemede sürükleyin, ok tuşlarıyla taşıyın (Shift ile on kat) ya da değerleri yazın. Alt basılıyken yakalama kapanır.': 'Select an element: drag it in the preview, move it with the arrow keys (ten times with Shift) or type the values. Holding Alt turns snapping off.',
    'Değerler karenin oranı (0–1). Güvenli alanlar SMPTE ST 2046-1 ve EBU R 95: kesikli çizgi aksiyon (%93), noktalı çizgi başlık (%90).': 'Values are fractions of the frame (0–1). Safe areas follow SMPTE ST 2046-1 and EBU R 95: dashed line action-safe (93%), dotted line title-safe (90%).',
    'Ölçüdeki vuruş sayısı': 'Beats per bar',
    'Cetvel': 'Ruler',
    'Süre ve Ölçü': 'Time and Bars',
    'Yalnızca Süre': 'Time Only',
    'Yalnızca Ölçü': 'Bars Only',
    'Yarım Vuruş': 'Half Beat',
    '1 saniye': '1 second',
    '0,5 saniye': '0.5 seconds',
    'Timeline açık: düzenlemek için tek bir görsel klip seçin. Elle ayarlar korunuyor.': 'Timeline is on: select one visual clip to edit. Manual settings are protected.',
    'Harici değişiklik elle ayarlara uygulandı; Timeline klibi korunuyor.': 'External changes updated manual settings; the Timeline clip is protected.',
    'Klip ayarları kaydedildi; asıl sahne değiştirilmedi.': 'Clip settings saved; the original scene was not changed.',
    'Renkler yalnız bu klibin süresince uygulanır.': 'Colors apply only during this clip.',
    'Timeline kullan': 'Use Timeline',
    'Açık: çıkış oynatma kafasındaki çizelge bileşimini gösterir; düzenlemeler hemen yansır. Kapalı (varsayılan): çizelge çıkışa dokunmaz, elle ayarlarınız aynen geri gelir.':
      'On: the output shows the timeline composition at the playhead and edits apply immediately. Off (default): the timeline never touches the output and your manual settings come back exactly.',
    'Düzenlenen Timeline klibi': 'Editing Timeline clip',
    'Değişiklikler yalnız bu klibe uygulanır; asıl sahne değişmez.': 'Changes apply to this clip only; the original scene is not changed.',
    'Klibin kaynağı bulunamadı; düzenlenemez.': 'The clip source is missing; it cannot be edited.',
    'Bitir': 'Done',
    'Yakalama ızgarası (ölçü/vuruş veya 1 sn / 0,5 sn). Sürüklerken Alt yakalamayı askıya alır; Kapalı serbest yerleştirir. Cetvel biriminden bağımsızdır.':
      'Snap grid (bar/beat or 1 s / 0.5 s). Hold Alt while dragging to suspend snap; Off places freely. Independent of the ruler unit.',
    'Görselleştirici listesi yüklenemedi.': 'Visualizer list could not be loaded.',
    'Arkaplan listesi yüklenemedi.': 'Background list could not be loaded.',

    'Bu klip sahneye başvurur; katmanlar ve efektler Sahne sayfasında düzenlenir.':
      'This clip references a scene; layers and effects are edited on the Scene page.',
    'Bu klip şablona başvurur; şablon içeriği Şablonlar rafında düzenlenir.':
      'This clip references a template; template contents are edited on the Templates shelf.',
    'Bu klip renk şablonuna başvurur; özel renkler Renkler bölümünde tutulur.':
      'This clip references a color preset; custom colors live in the Colors section.',
    'Bu klip görselleştirici kipine başvurur; kip ayarları Sahne katmanlarında düzenlenir.':
      'This clip references a visualizer mode; mode settings are edited on Scene layers.',
    'Bu klip zemin kipine başvurur; kip ayarları Sahne katmanlarında düzenlenir.':
      'This clip references a background mode; mode settings are edited on Scene layers.',
    'Sahneyi aç': 'Open scene',
    'Sahne sayfasına geç ve bu sahneyi uygula': 'Go to the Scene page and apply this scene',
    'Kaynak düzeni': 'Edit source',
    'Kayıtlı sahne': 'Saved scene',
    'Sahne bulunamadı': 'Scene not found',


    'Çeyrek Vuruş': 'Quarter Beat',
    'Döngü Bölgesi': 'Loop Region',
    'Döngü Başı / Sonu': 'Loop Start / End',
    'Kafadan Başlat': 'Start at Playhead',
    'Klip': 'Clip',
    'Otomasyon': 'Automation',
    'Kilitle': 'Lock',
    'Parçayı sil': 'Delete track',
    'Bu parça ve içindeki her şey silinecek.': 'This track and everything on it will be deleted.',
    'Klip Parçası': 'Clip Track',
    'Otomasyon Parçası': 'Automation Track',
    'ör. postfx.0.params.strength': 'e.g. postfx.0.params.strength',
    'Parça': 'Track',
    'Bir klip ya da anahtar kare seçin.': 'Select a clip or a keyframe.',
    'Klip Adı': 'Clip Name',
    'Kaynak Kimliği': 'Source Id',
    'Başlangıç (sn)': 'Start (s)',
    'Süre (sn)': 'Duration (s)',
    'Kırpma Başı (sn)': 'Trim In (s)',
    'Klibi Sil': 'Delete Clip',
    'Kafada Yeni Klip': 'New Clip at Playhead',
    'Zaman (sn)': 'Time (s)',
    'Değer (0..1)': 'Value (0..1)',
    'Segment Eğrisi': 'Segment Curve',
    'Anahtarı Sil': 'Delete Keyframe',
    'Üstel (küp)': 'Exponential (cubic)',
    'İşaret adı': 'Marker name',
    'Bu işarete git': 'Jump to this marker',
    'Kafada İşaret': 'Marker at Playhead',
    'Sözlerden İşaret Üret': 'Create Markers from Lyrics',
    'Önce bir Metin katmanında kaynağı Şarkı Sözü yapıp LRC ya da SRT dosyası yükleyin.': 'First set the source of a Text layer to Lyrics and load an LRC or SRT file.',
    'YouTube Bölümlerini Kopyala': 'Copy YouTube Chapters',
    'İşaretçileri video açıklamasına yapıştırılacak bölüm listesi olarak kopyalar': 'Copies the markers as a chapter list to paste into a video description',
    'Önce zaman çizelgesine işaret ekleyin.': 'Add a marker to the timeline first.',
    'Pano kullanılamadı.': 'The clipboard is not available.',
    'Kopyalandı; YouTube en az üç bölüm istiyor.': 'Copied; YouTube needs at least three chapters.',
    'Kopyalandı; YouTube her bölümün en az 10 saniye sürmesini istiyor.': 'Copied; YouTube needs every chapter to last at least 10 seconds.',
    'YouTube bölüm listesini yanına yaz (.txt)': 'Write a YouTube chapter list next to it (.txt)',
    'Ses analizini yanına yaz (JSON, CSV, MIDI)': 'Write the audio analysis next to it (JSON, CSV, MIDI)',
    'Yalnız Ses Analizi': 'Audio Analysis Only',
    'Video çizmeden yalnız ses analizini yazar: JSON, CSV ve MIDI': 'Writes only the audio analysis, without rendering video: JSON, CSV and MIDI',
    'Ses çözümleniyor…': 'Analysing the audio…',
    'Ses analizi yazıldı (JSON, CSV, MIDI)': 'Audio analysis written (JSON, CSV, MIDI)',
    'Kusursuz döngü (sonu başa bağla, sessiz)': 'Seamless loop (end flows into start, no audio)',
    'Döngü Geçişi': 'Loop Crossfade',
    'Spotify Canvas — 1080×1920 döngü, 8 sn': 'Spotify Canvas — 1080×1920 loop, 8 s',
    'Bu sütunu durdur': 'Stop this column',
    'Satırın tamamını sahne gibi başlat': 'Launch the whole row as a scene',
    'Hepsini Durdur': 'Stop Everything',
    'Izgara Boyutu': 'Grid Size',
    'Deste Etkinliğini Çizelgeye Kaydet': 'Record Deck Activity to the Timeline',
    'Kayıt kapatıldığında ateşlenen yuvalar zaman çizelgesine parça olarak eklenir; doğaçlanan set düzenlenebilir hale gelir.': 'When recording is turned off, the slots that fired are added to the timeline as tracks, turning an improvised set into an editable one.',
    'Niceleme': 'Quantisation',
    'Kapalı (anında)': 'Off (immediate)',
    'Bir Sonraki Kare': 'Next Frame',
    'İki Ölçü': 'Two Bars',
    'Dört Ölçü': 'Four Bars',
    'Tetikleme': 'Trigger',
    'Geçişle': 'Fade',
    'Geçiş Süresi (sn)': 'Fade Time (s)',
    'Geçiş Türü': 'Transition Type',
    'Süre (sn, boş = süresiz)': 'Duration (s, blank = open-ended)',
    'Takip Eylemi': 'Follow Action',
    'Yok (yerinde kal)': 'None (stay put)',
    'Dur': 'Stop',
    'Baştan Çal': 'Loop',
    'Sonraki Yuva': 'Next Slot',
    'Sütunda Rastgele': 'Random in Column',
    'Belirli Yuvaya Git': 'Go to Slot',
    'Yuvayı Boşalt': 'Clear Slot',
    'Satır Adı': 'Row Name',
    // Klip destesi performans yüzeyi (#637)
    'Genel (destenin)': 'Global (the deck’s)',
    'Sütun adı — bir sütunda aynı anda tek yuva çalar': 'Column name — one slot plays per column at a time',
    'tıkla: ateşle · Shift+tıkla: düzenle': 'click: fire · Shift+click: edit',
    'Boş yuva — eklemek için tıklayın': 'Empty slot — click to add',
    'Genel niceleme: "Genel" seçili yuvalar bu ızgaraya hizalı ateşlenir': 'Global quantise: slots set to “Global” fire on this grid',
    'Tam ekran, büyük hedefler, klavyeyle': 'Full screen, large targets, keyboard driven',
    'Ölçü.vuruş': 'Bar.beat',
    'Genel ayar (Geçiş kartı)': 'Global setting (Transition card)',
    'Boş bir yuvaya tıklayıp ekleyin. Dolu yuvaya tıklamak ateşler; düzenlemek için Shift ile ya da sağ tıklayın.': 'Click an empty slot to add one. Clicking a filled slot fires it; Shift-click or right-click to edit.',
    'Boş yuva': 'Empty slot',
    'Bu türde bir yuva oluştur': 'Create a slot of this type',
    'Ateşle': 'Fire',
    'Bu yuvayı nicelemesine göre ateşle': 'Fire this slot on its quantise grid',
    'Sütunu Durdur': 'Stop Column',
    'Bu sütunda çalan yuvayı durdur': 'Stop the slot playing in this column',
    'Yuvayı sil': 'Delete the slot',
    'Rengi türden al': 'Take the color from the type',
    'Takip eylemi süre dolunca çalışır; bu yuvanın süresi yok. Bir süre girin.': 'Follow actions run when the duration ends, and this slot has none. Enter a duration.',
    'Hedef Yuva': 'Target Slot',
    // Klip destesi CD-2: ateşleme kipleri, klavye, birden çok deste (#637)
    'Klavye: 1-9 satır seçer, A-P o satırın yuvasını ateşler, Enter satırı başlatır': 'Keyboard: 1-9 selects a row, A-P fires that row’s slot, Enter launches the row',
    'Bu destede çalan yuva var': 'A slot is playing in this deck',
    'Desteyi göster': 'Show this deck',
    'Yeni deste': 'New deck',
    'Ateşleme Kipi': 'Launch Mode',
    'Tetik (her basış ateşler)': 'Trigger (every press fires)',
    'Aç / Kapa (ikinci basış durdurur)': 'Toggle (a second press stops)',
    'Kapı (basılı tuttukça çalar)': 'Gate (plays while held)',
    'Deste, ızgara ve kayıt': 'Deck, grid and recording',
    'Deste Adı': 'Deck Name',
    'Desteyi Çoğalt': 'Duplicate Deck',
    'Bu destenin kopyası: aynı yuvalar, yeni bir sekmede': 'A copy of this deck: the same slots, in a new tab',
    'Desteyi Sil': 'Delete Deck',
    'Bu desteyi ve yuvalarını sil': 'Delete this deck and its slots',
    'Deste silinsin mi?': 'Delete the deck?',
    // Güncellemeler kartı (#640)
    'Güncellemeler': 'Updates',
    'Yeni sürümleri denetle ve kurulum türüne göre nasıl güncelleneceğini gör.': 'Check for new releases and see how to update this kind of install.',
    'Güncellemeleri Denetle': 'Check for Updates',
    'Açık — yeni sürümü haber ver': 'On — tell me about a new release',
    'Windows kurulumu': 'Windows installer',
    'Windows taşınabilir': 'Windows portable',
    'Linux AppImage': 'Linux AppImage',
    'Linux .deb paketi': 'Linux .deb package',
    'Geliştirme kopyası': 'Development copy',
    'Kurulum dosyasını indirip çalıştırın; ayarlarınız korunur.': 'Download the installer and run it; your settings are kept.',
    'Taşınabilir kopya kendini güncelleyemez: yeni exe dosyasını indirip eskisinin yerine koyun.': 'A portable copy cannot update itself: download the new exe and put it in place of the old one.',
    'Yeni AppImage dosyasını indirip eskisinin yerine koyun ve çalıştırılabilir yapın.': 'Download the new AppImage, put it in place of the old one and make it executable.',
    'Yeni .deb paketini indirip kurun (ör. sudo apt install ./dosya.deb).': 'Download the new .deb package and install it (e.g. sudo apt install ./file.deb).',
    'Uygulama imzasız olduğu için macOS uygulama içi güncellemeye izin vermiyor; yeni dmg dosyasını indirin.': 'The app is not signed, so macOS does not allow in-app updates; download the new dmg.',
    'Geliştirme kopyası: yalnız denetim yapılır; otomatik denetim kapalı.': 'Development copy: checking only; automatic checks are off.',
    'Henüz denetlenmedi.': 'Not checked yet.',
    'Otomatik denetim bu kopyada kapalı; elle denetleyebilirsiniz.': 'Automatic checks are off in this copy; you can check by hand.',
    'Denetleniyor…': 'Checking…',
    'Güncel: en yeni sürüm kurulu.': 'Up to date: the latest release is installed.',
    'Yeni sürüm var (atlandı).': 'A new release is available (skipped).',
    'Yeni sürüm var.': 'A new release is available.',
    'Denetlenemedi. İnternet bağlantısını kontrol edip yeniden deneyin.': 'Could not check. Check the internet connection and try again.',
    'GitHub istek sınırına takıldı. Bir süre sonra yeniden deneyin.': 'GitHub rate limit reached. Try again later.',
    'Son denetim tamamlanamadı; görünen sürüm bir önceki başarılı denetimden.': 'The latest check did not finish; the release shown is from the previous successful check.',
    'Yeni sürüm:': 'New release:',
    'Dil, pencere koruması ve genişletilmiş aralıklar.': 'Language, window protection and extended ranges.',
    'Pencere': 'Window',
    'Dil, pencere koruması, genişletilmiş aralıklar ve güncellemeler.': 'Language, window protection, extended ranges and updates.',
    'Dil, görselleştirici penceresi ve panel davranışı.': 'Language, visualizer window and panel behaviour.',
    'Uygulama': 'Application',
    'Kurulu Sürüm': 'Installed Version',
    'Kurulum Türü': 'Install Type',
    'Şimdi Denetle': 'Check Now',
    'GitHub sürümlerine bir kez sorar': 'Asks GitHub Releases once',
    'En Yeni Sürüm': 'Latest Version',
    'İndir': 'Download',
    'Sürüm Sayfası': 'Release Page',
    'Sürüm notları ve tüm dosyalar': 'Release notes and all files',
    'Bu Sürümü Atla': 'Skip This Version',
    'Bu sürüm için bir daha bildirim gösterme': 'Don’t notify me about this version again',
    'Bu sistem için hazır bir dosya bulunamadı; sürüm sayfasından uygun olanı seçin.': 'No ready file was found for this system; pick the right one on the release page.',
    'Sürüm Notları': 'Release Notes',
    'Denetim yalnız GitHub Releases sayfasına tek bir istektir; kimlik ya da kullanım bilgisi gönderilmez.': 'A check is a single request to GitHub Releases; no identifiers or usage data are sent.',
    // Güncelleme: indir, doğrula, kur (#640)
    'İndiriliyor…': 'Downloading…',
    'İndirildi ve doğrulandı. Windows izin isteyecek, sonra uygulama kapanıp kurulum açılacak.': 'Downloaded and verified. Windows will ask for permission, then the app will close and the installer will open.',
    'Kurulum başlamadı. Windows izin penceresinde Evet demeniz gerekiyor; olmazsa sürüm sayfasından indirin.': 'The installer did not start. Choose Yes in the Windows permission prompt, or download it from the release page.',
    'Yeni sürüm yerine kondu; yeniden başlatınca açılır.': 'The new version is in place; it opens after a restart.',
    'Kur ve Yeniden Başlat': 'Install and Restart',
    'Yeniden Başlat': 'Restart',
    'Uygulama kapanır; yeni sürüm açılır': 'The app closes; the new version opens',
    'Kurulum başlatılamadı; sürüm sayfasından indirin.': 'The installer could not be started; download it from the release page.',
    'İndir ve Kur': 'Download and Install',
    'SHA-256 ile doğrulanır': 'verified with SHA-256',
    'İndirme başarısız:': 'Download failed:',
    'Otomatik — indir ve kapanırken kur': 'Automatic — download, install on exit',
    // Klip destesi CD-3: medya yuvaları (#637)
    'Medya (ana)': 'Media (main)',
    'Görselleştirici (ana)': 'Visualizer (main)',
    'Arkaplan (ana)': 'Background (main)',
    'Nesne': 'Object',
    'Henüz Studio preseti yok. Studio bölümünden bir shader preseti oluşturun.': 'No Studio presets yet. Create a shader preset in the Studio section.',
    'Görsel Seç': 'Choose Image',
    'Tür seçin; sonra kaynağını seçin. Video, görsel ve shader yuvaları bir hedefe uygulanır (ana medya, bir katman ya da bir görsel nesne).': 'Pick a type, then its source. Video, image and shader slots apply to a target (the main media, a layer or an image object).',
    'Eylem, MIDI ve OSC eşlemelerindeki eylemin aynısını çalıştırır. Geçiş ayarları eylemde kullanılmaz.': 'An action runs the same action as a MIDI or OSC mapping. Transition settings do not apply to actions.',
    'Görsel yuvası bir görsel nesnenin resmini değiştirir; henüz nesne yok. Sahne sayfasında Katman Ekle menüsünden Görsel Nesneler ekleyin.': 'An image slot replaces the picture of an image object, and there are none yet. On the Scene page, add Visual Objects from the Add Layer menu.',
    'Bu tür için uygun hedef yok.': 'There is no suitable target for this type.',
    // Arkaplanların kendi ayarları (#638)
    'Damla Sayısı': 'Drop Count',
    'Akışkanlık': 'Fluidity',
    'Bulut Sayısı': 'Cloud Count',
    'Bulut Boyutu': 'Cloud Size',
    'Sürüklenme': 'Drift',
    'Hücre Aralığı': 'Cell Spacing',
    'Merkez Dalgası': 'Centre Wave',
    'Hücre Sayısı': 'Cell Count',
    'Düzensizlik': 'Irregularity',
    'Kenar Kalınlığı': 'Border Width',
    'İlerleme Hızı': 'Travel Speed',
    'Kenar Sayısı (0 = daire)': 'Sides (0 = circle)',
    'Kol Sayısı': 'Arm Count',
    'Tur Sayısı': 'Turns',
    'İncelme': 'Taper',
    'Parçacık Sayısı': 'Particle Count',
    'Bina Sayısı': 'Building Count',
    'Bina Yüksekliği': 'Building Height',
    'Pencere Yoğunluğu': 'Window Density',
    'Gökyüzü Parlaması': 'Sky Glow',
    'Katman Kayması': 'Layer Parallax',
    'Bant Sayısı': 'Band Count',
    'Desen Ölçeği': 'Pattern Scale',
    'Şerit Sayısı': 'Ribbon Count',
    'Şerit Genişliği': 'Ribbon Width',
    'Çizgi Sayısı': 'Line Count',
    'Satır Sayısı': 'Row Count',
    'Yükselme Hızı': 'Rise Speed',
    'Işıma': 'Glow',
    'Tane Boyutu': 'Grain Size',
    'Cam Sayısı': 'Pane Count',
    'Kurşun Çizgi': 'Lead Lines',
    'Hat Sayısı': 'Trace Count',
    'Sinyal Boyutu': 'Signal Size',
    'Hat Kalınlığı': 'Trace Width',
    'Bağlantılar': 'Links',
    'Kenar Sayısı': 'Sides',
    // Yeni modlar ve arkaplanlar, paket 1 (#638)
    'Sırt Çizgileri': 'Ridgelines',
    'Radar Grafiği': 'Radar Chart',
    'Sarkaç Dalgası': 'Pendulum Wave',
    'VU Metre': 'VU Meter',
    'Damla Boyutu': 'Blob Size',
    'Alçak Poligon': 'Low Poly',
    'Kıpırtı': 'Shimmer',
    'Nokta Sıklığı': 'Dot Density',
    'Izgara Açısı': 'Grid Angle',
    'Karşıtlık': 'Contrast',
    'Bulut Örtüsü': 'Cloud Cover',
    'Sahne Işıkları': 'Stage Lights',
    'Hüzme Sayısı': 'Beam Count',
    'Hüzme Genişliği': 'Beam Width',
    'Süpürme': 'Sweep',
    'Konfeti': 'Confetti',
    'Bulutlar': 'Clouds',
    'Yüzey Kabartması': 'Surface Relief',
    // Yeni modlar ve arkaplanlar, paket 2 (#638)
    'DJ Dalga Formu': 'DJ Waveform',
    'Kardioid': 'Cardioid',
    'Vuruş Pedleri': 'Beat Pads',
    'Zıplayan Toplar': 'Bouncing Balls',
    'Stereo İzler': 'Stereo Trails',
    'Seviye Ölçer (PPM)': 'Level Meter (PPM)',
    'Su Altı': 'Underwater',
    'Işık Hüzmesi': 'Light Shafts',
    'Kabarcık Sayısı': 'Bubble Count',
    'İzometrik Küpler': 'Isometric Cubes',
    'Küp Boyutu': 'Cube Size',
    'Ateş Böcekleri': 'Fireflies',
    'Böcek Sayısı': 'Firefly Count',
    'Vuruşla Eşleşme': 'Beat Sync',
    'Fırtına': 'Storm',
    'Şimşek Parlaklığı': 'Lightning Brightness',
    'Ayna Deseni': 'Mirror Pattern',
    'Satır adı': 'Row name',
    'ör. sahne kimliği': 'e.g. scene id',
    'Video': 'Video',
    'Shader': 'Shader',
    'Eylem': 'Action',
    'Takip eylemi zinciri çok hızlı; ateşleme sınırlandı. Klip sürelerini kontrol edin.': 'The follow-action chain is running too fast; firing was capped. Check the clip durations.',
    'Performans Görünümü': 'Performance View',
    'Karart': 'Blackout',
    'Satır seçmek için 1-9, yuva ateşlemek için A-P, satırı başlatmak için Enter, çıkmak için Esc.': '1-9 selects a row, A-P fires a slot, Enter launches the row, Esc leaves.',
    'Renk Şablonu': 'Color Preset',
    '— seçin —': '— select —',
    'dosya yolu ya da kimlik': 'file path or id',
    'Henüz kayıtlı sahne yok. Sahne bölümünden bir sahne kaydedin.': 'No scenes saved yet. Save one from the Scene section.',
    'Henüz renk şablonu yok.': 'No color presets yet.',
    'Bu tür için seçilebilir bir kaynak yok.': 'There is nothing to pick for this type.',
    'Otomatik VJ de sahne değiştiriyor. İkisi aynı anda açıkken sahneyi birbirlerinin elinden alır; birini kapatmanız ya da Otomatik VJ kaynağını Renk Şablonları yapmanız daha öngörülebilir olur.': 'Auto VJ changes scenes too. With both running they take the scene from each other; turning one off, or setting Auto VJ\'s source to Color Presets, is more predictable.',
    'Bu yuvanın kaynağı seçilmemiş. Aşağıdaki Kaynak listesinden bir sahne, şablon ya da renk şablonu seçin.': 'This slot has no source. Pick a scene, template or color preset from the Source list below.',
    'Kaynağı seçilmemiş — tıklayıp seçin': 'No source — click to pick one',
    'Oynatma Kafasını Takip Et': 'Follow the Playhead',
    'Başı Kafaya Al': 'Set Start to Playhead',
    'Sonu Kafaya Al': 'Set End to Playhead',
    // Zaman çizelgesi TL-2: çoklu seçim, döngü ayracı, geçiş tutamacı, tam pencere (#636)
    'Ctrl/Shift+tık': 'Ctrl/Shift+click',
    'Klibi seçime ekle / çıkar': 'Add the clip to / remove it from the selection',
    'Boş şeritte sürükle': 'Drag on an empty lane',
    'Kutu seçimi': 'Box select',
    'Ctrl+A': 'Ctrl+A',
    'Tüm klipleri seç': 'Select all clips',
    'Shift+cetvelde sürükle': 'Shift+drag on the ruler',
    'Döngü bölgesi çiz; ayracın kenarları ve ortası sürüklenir': 'Draw a loop region; drag the brace’s edges or middle',
    'Klibin sol üst köşesi': 'Top-left corner of a clip',
    'Geçiş süresini sürükle': 'Drag the transition length',
    'F / Esc': 'F / Esc',
    'Tam pencere aç / kapat': 'Open / close full window',
    'Tam pencere (F). Esc ile kapanır': 'Full window (F). Esc closes it',
    'klip seçili': 'clips selected',
    'Renk (hepsi)': 'Color (all)',
    'Geçiş (sn, hepsi)': 'Transition (s, all)',
    'Grubu hemen ardına çoğalt (Ctrl+D)': 'Duplicate the group right after itself (Ctrl+D)',
    'Grubu panoya al (Ctrl+C); Ctrl+V kafaya yapıştırır': 'Copy the group (Ctrl+C); Ctrl+V pastes it at the playhead',
    'Seçimi Bırak': 'Clear Selection',
    'Tek seçime dön': 'Back to a single selection',
    'Seçili klipleri sil (Del)': 'Delete the selected clips (Del)',
    'Geçiş (sn, 0 = genel)': 'Transition (s, 0 = global)',
    // Zaman çizelgesi düzenleyicisi (#636)
    '1) “Yeni Şerit” menüsünden “Klip Parçası” ekleyin. 2) Şeride çift tıklayın ya da aynı menüden “Kafada Klip” ile oynatma kafasına klip koyun. 3) Klibe tıklayıp hangi sahneyi çalacağını seçin.': '1) Add a “Clip Track” from the “New Track” menu. 2) Double-click its lane, or use “Clip at Playhead” in the same menu, to place a clip. 3) Click the clip and choose the scene it plays.',
    'Parça boş. Şeride çift tıklayın ya da “Yeni Şerit” menüsünden “Kafada Klip” ile oynatma kafasına klip koyun; sonra klibe tıklayıp sahnesini seçin.': 'This track is empty. Double-click its lane, or use “Clip at Playhead” in the “New Track” menu, then click the clip and choose its scene.',
    'kaynak yok': 'no source',
    'hedef seçilmedi': 'no target',
    'anahtar': 'key',
    'Oynat / duraklat': 'Play / pause',
    'Home / End': 'Home / End',
    'Başa / sona': 'To start / to end',
    'Seçili klibi ya da kafayı bir ızgara adımı kaydır (Alt: bir kare)': 'Move the selected clip, or the playhead, one grid step (Alt: one frame)',
    'Ctrl+Z / Ctrl+Y': 'Ctrl+Z / Ctrl+Y',
    'Geri al / yinele': 'Undo / redo',
    'Ctrl+D': 'Ctrl+D',
    'Çoğalt': 'Duplicate',
    'Oynatma kafasında böl': 'Split at the playhead',
    'Ctrl+C / Ctrl+V': 'Ctrl+C / Ctrl+V',
    'Kopyala / kafaya yapıştır': 'Copy / paste at the playhead',
    'Yakınlaştır / uzaklaştır / hepsini sığdır': 'Zoom in / zoom out / fit all',
    'Kafada işaret': 'Marker at the playhead',
    'Döngü aç / kapat': 'Loop on / off',
    // Kısayol listesi (#957): yeni ve değişen satırlar
    'Geri oynat / dur / ileri oynat (tekrar: 2×, 4×)': 'Play backward / stop / play forward (repeat: 2×, 4×)',
    'Seçili klibi ya da kafayı bir ızgara adımı kaydır (Shift: bir ölçü, Alt: bir kare)': 'Move the selected clip, or the playhead, one grid step (Shift: one bar, Alt: one frame)',
    'Seçili klibi üst / alt klip parçasına taşı': 'Move the selected clip to the clip track above / below',
    'Seçili klibi, anahtarı ya da işareti sil': 'Delete the selected clip, key or marker',
    'Kes / kopyala / kafaya yapıştır': 'Cut / copy / paste at the playhead',
    'Döngü girişi / çıkışı kafada': 'Loop in / out at the playhead',
    'Yakınlaştır / uzaklaştır': 'Zoom in / zoom out',
    'Hepsini sığdır': 'Fit all',
    'Tüm klipleri seç / seçimi bırak': 'Select all clips / clear the selection',
    'Seçili otomasyon şeridinde kaydı aç / kapat': 'Arm / disarm recording on the selected automation lane',
    'Bu listeyi göster': 'Show this list',
    'Klibi yukarı / aşağı sürükle': 'Drag a clip up / down',
    'Başka parçaya taşı; en alta bırakmak yeni parça açar': 'Move it to another track; dropping below the last one adds a new track',
    'Alt+sürükle': 'Alt+drag',
    'Yakalamayı askıya al': 'Suspend snapping',
    'Ctrl+tekerlek / tekerlek': 'Ctrl+wheel / wheel',
    'İmleçte yakınlaştır / zamanda kaydır (Shift: dikey)': 'Zoom at the cursor / scroll in time (Shift: vertical)',
    'Döngü bölgesi çiz': 'Draw a loop region',
    'Sağ tık': 'Right-click',
    'Klip, şerit, parça başlığı, cetvel ve işaret menüleri': 'Menus for clips, lanes, track headers, the ruler and markers',
    'Zaman çizelgesi düzenleyicisi': 'Timeline editor',
    'Sahne, şablon ya da renk klipleri için bir parça': 'A track for scene, template or color clips',
    'Bir ayarı zamana yayan eğri': 'A curve that moves a setting over time',
    'Kafada Klip': 'Clip at Playhead',
    'Oynatma kafasının bulunduğu yere, seçili (ya da ilk) klip parçasına': 'At the playhead, on the selected (or first) clip track',
    'Parça kilitli.': 'The track is locked.',
    'Oynatma kafasına adlandırılmış bir işaret (M)': 'A named marker at the playhead (M)',
    'Oynat / duraklat (Boşluk)': 'Play / pause (Space)',
    'Döngü (L). Bölge yoksa seçili klibin aralığı ya da kafadan dört ölçü': 'Loop (L). With no region yet, uses the selected clip’s range or four bars from the playhead',
    'Oynatırken kafayı takip et': 'Follow the playhead while playing',
    'Geri al (Ctrl+Z)': 'Undo (Ctrl+Z)',
    'Yinele (Ctrl+Y)': 'Redo (Ctrl+Y)',
    'Süre · ölçü.vuruş': 'Time · bar.beat',
    'Yakalama. Sürüklerken Alt tuşu yakalamayı geçici olarak kapatır': 'Snap. Hold Alt while dragging to suspend it',
    'Uzaklaştır (−)': 'Zoom out (−)',
    'Yakınlaştır (+)': 'Zoom in (+)',
    'Hepsini sığdır (0)': 'Fit all (0)',
    'Parçalar': 'Tracks',
    'Parça rengi': 'Track color',
    'Klip parçası': 'Clip track',
    'Otomasyon parçası': 'Automation track',
    'Solo: yalnız solo parçalar çalar': 'Solo: only soloed tracks play',
    'Kilitle: taşınamaz, silinemez': 'Lock: cannot be moved or deleted',
    'Bir klip, anahtar kare ya da parça seçin. Kısayollar için düzenleyiciye tıklayın.': 'Select a clip, keyframe or track. Click the editor to use the shortcuts.',
    'Geçiş (sn)': 'Fade (s)',
    'Rengi parçadan / türden al': 'Take the color from the track / type',
    'Tempo değişimi': 'Tempo change',
    'Oynatma kafasına tempo değişimi': 'Tempo change at the playhead',
    'Bu andan sonraki ölçüler bu tempoyla sayılır. Etiketi cetvelde sürükleyerek de taşıyabilirsiniz.': 'Bars from here on are counted at this tempo. You can also drag the tag on the ruler.',
    'Git': 'Go',
    'Oynatma kafasını buraya al': 'Move the playhead here',
    'Tempo değişimini sil (Del)': 'Delete the tempo change (Del)',
    'Şeritleri alçalt': 'Shorter lanes',
    'Şeritleri yükselt (tam pencerede yer açar)': 'Taller lanes (uses the room in full window)',
    'Oynatma kafasındaki tempo. Tempo değişimleri cetvelde (♩)': 'Tempo at the playhead. Tempo changes are on the ruler (♩)',
    'Görsel klibi bir görsel nesnenin resmini değiştirir; henüz nesne yok. Sahne sayfasında Katman Ekle menüsünden Görsel Nesneler ekleyin.': 'An Image clip replaces the picture of an image object, and there is none yet. On the Scene page, add Visual Objects from the Add Layer menu.',
    'Böl': 'Split',
    'Oynatma kafasında böl (S)': 'Split at the playhead (S)',
    'Oynatma kafası bu klibin içinde değil.': 'The playhead is not inside this clip.',
    'Hemen ardına bir kopya (Ctrl+D)': 'A copy right after it (Ctrl+D)',
    'Kopyala': 'Copy',
    'Panoya (Ctrl+C); Ctrl+V kafaya yapıştırır': 'To the clipboard (Ctrl+C); Ctrl+V pastes at the playhead',
    'Klip kopyalandı. Ctrl+V oynatma kafasına yapıştırır.': 'Clip copied. Ctrl+V pastes it at the playhead.',
    'Sil (Del)': 'Delete (Del)',
    'Parçanın Adı': 'Track Name',
    'Hedef Ayar': 'Target Setting',
    'En Az': 'Minimum',
    'En Çok': 'Maximum',
    'Yukarı': 'Up',
    'Parçayı yukarı taşı': 'Move the track up',
    'Aşağı': 'Down',
    'Parçayı aşağı taşı': 'Move the track down',
    'Bu parçaya, oynatma kafasına': 'On this track, at the playhead',
    'Parçayı Sil': 'Delete Track',
    'Parça ve içindeki her şey': 'The track and everything on it',
    'Klavye kısayolları': 'Keyboard shortcuts',
    'Döngü, işaretler ve cetvel': 'Loop, markers and ruler',
    'İşareti sil': 'Delete marker',
    'Döngü sonu başından büyük olmadığı için döngü çalışmıyor. “Sonu Kafaya Al” ile bir bitiş belirleyin.': 'The loop is not running because its end is not past its start. Use “Set End to Playhead” to give it one.',
    'Windows Dynamic Lighting bu sistemde yok': 'Windows Dynamic Lighting is not available on this system',
    'Ayarlarınızda açık görünüyor ama Windows Dynamic Lighting yalnızca Windows üzerinde çalışır. Bu sistemde RGB aygıtları için OpenRGB veya Art-Net/DMX kullanın.': 'Your settings have it switched on, but Windows Dynamic Lighting only runs on Windows. Use OpenRGB or Art-Net/DMX for RGB devices on this system.',
    'OpenRGB Çıkışı': 'OpenRGB Output',
    'sürülebilir aygıt': 'devices can be driven',
    'yalnız kendi efektini oynatıyor': 'play their own effects only',
    'Bağlanılamadı': 'Could not connect',
    'Bağlanılıyor…': 'Connecting…',
    'OpenRGB çalışmıyor gibi. 1) OpenRGB uygulamasını kurun ve çalıştırın. 2) İçinde Settings > General > Enable SDK Server seçeneğini işaretleyin. 3) Sunucu portu burada yazandan farklıysa aşağıdan düzeltin.': 'OpenRGB does not appear to be running. 1) Install and start the OpenRGB application. 2) Inside it, tick Settings > General > Enable SDK Server. 3) If its port differs from the one below, correct it here.',
    'OpenRGB indirme sayfası': 'OpenRGB download page',
    'Sunucu Adresi': 'Server Address',
    'Aşağıdaki görünüm ayarları Windows Dynamic Lighting ile ortaktır: iki çıkış da aynı rengi üretir.': 'The look settings below are shared with Windows Dynamic Lighting: both outputs produce the same color.',
    'Işık Modu': 'Lighting Mode',
    'Aygıtlar': 'Devices',
    'Aygıtları Yenile': 'Refresh Devices',
    'Ses Sorununu Çöz': 'Fix Sound Problems',
    'Aygıt bulunamadı. OpenRGB içinde aygıtlarınız görünüyor mu?': 'No devices found. Do your devices appear inside OpenRGB itself?',
    'LED': 'LEDs',
    'anlık renk kabul etmiyor': 'does not accept direct color',
    'Ayrı çalışan OpenRGB sunucusuna bağlanır ve RGB aygıtlarını müzikle sürer. Windows, macOS ve Linux.': 'Connects to a separately running OpenRGB server and drives RGB devices with the music. Windows, macOS and Linux.',
    'Alıcı uygulamada yukarıdaki kaynak adını seçin. Görüntü, ana ekranınızın yapılandırmasıyla üretilir; ekranlarda pencere açık olmasa bile yayın sürer.': 'Pick the source name above inside the receiving application. The picture is produced from the configuration of your primary display, and sending continues even with no window open on any screen.',
    'Açıldığında görüntü, aynı bilgisayardaki alıcı uygulamalara GPU üzerinden verilir: Resolume, OBS, TouchDesigner veya başka bir alıcı. Pencere yakalamaya, eklenti kurmaya ve CPU kopyasına gerek yok.': 'Once on, the picture is handed to receiving applications on this computer over the GPU: Resolume, OBS, TouchDesigner or any other receiver. No window capture, no plugin install and no CPU copy.',
    'Spout bir Windows, Syphon bir macOS teknolojisidir; bu sistemde ikisi de yok ve yerleşik bir eşdeğeri bulunmuyor. Görüntüyü başka bir uygulamaya vermek için Çıkış bölümündeki OBS tarayıcı kaynağını kullanın — o her platformda çalışır.': 'Spout is a Windows technology and Syphon a macOS one; neither exists on this system and there is no built-in equivalent. To send the picture to another application, use the OBS browser source under Output — that works on every platform.',
    'bu uygulama': 'this application',
    'Kaynak Adı': 'Source Name',
    'Hata': 'Error',
    'düşen': 'dropped',
    'hata': 'errors',
    'deyim derlendi': 'statements compiled',
    'kare': 'frames',
    'Syphon Çıkışı': 'Syphon Output',
    'Spout Çıkışı': 'Spout Output',
    'Görüntüyü aynı bilgisayardaki başka bir uygulamaya GPU üzerinden verir: Resolume, OBS, TouchDesigner. Pencere yakalama ve eklenti gerekmez.': 'Sends the picture to another application on the same computer over the GPU: Resolume, OBS, TouchDesigner. No window capture and no plugin needed.',
    'Spout / Syphon Çıkışı': 'Spout / Syphon Output',
    'Genişletilmiş Ayar Aralıkları': 'Extended Setting Ranges',
    'Kaydırıcıların üst sınırını 5 katına çıkarır; normalin çok üstünde değerler girebilirsiniz. Aşırı değerler performansı düşürebilir.': 'Raises the upper limit of the sliders 5×, letting you enter values far above the normal range. Extreme values may reduce performance.',
    'Panel Boyutları': 'Panel Sizes',
    'Panel Boyutlarını Sıfırla': 'Reset Panel Sizes',
    'Panel boyutları varsayılana döndü.': 'Panel sizes are back to default.',
    'Sahne sayfasında rafın yüksekliğini ve yan panellerin genişliğini aradaki ayracı sürükleyerek değiştirebilirsiniz; boyutlar pencereyle orantılı büyüyüp küçülür. Ayraca çift tıklamak yalnız onu varsayılana döndürür.': 'On the Scene page, drag the divider between panels to change the shelf height and the width of the side panels; the sizes grow and shrink with the window. Double-click a divider to reset just that one.',
    'Raf yüksekliği': 'Shelf height',
    'Raf yüksekliği (çift tık: varsayılan)': 'Shelf height (double-click: default)',
    'Katmanlar paneli genişliği': 'Layers panel width',
    'Katmanlar paneli genişliği (çift tık: varsayılan)': 'Layers panel width (double-click: default)',
    'Denetçi paneli genişliği': 'Inspector panel width',
    'Denetçi paneli genişliği (çift tık: varsayılan)': 'Inspector panel width (double-click: default)',
    'Genişletilmiş aralıklar açık — kaydırıcılar 5 kat daha yükseğe çıkabilir.': 'Extended ranges on — sliders can now go 5× higher.',
    'Genişletilmiş aralıklar kapatıldı. Mevcut yüksek değerler korunur.': 'Extended ranges turned off. Existing high values are kept.',

    // ---- Bildirimler ----
    'Dışa aktarılacak şablon yok.': 'There are no presets to export.',
    'Dışa aktarılacak sahne yok.': 'There are no scenes to export.',
    'Dosyada sahne bulunamadı.': 'No scenes found in the file.',
    'Bu dosya geçerli bir CaYaDev SoundVisualizer ayar yedeği değil.': 'This file is not a valid CaYaDev SoundVisualizer settings backup.',

    // ---- Ek arkaplan modları ----

    // ---- Arkaplan modlarına özel ayarlar ----
    'Mod Ayarları': 'Mode Settings',
    'Yıldız Sayısı': 'Star Count',
    'Yıldız Boyutu': 'Star Size',
    'Hız İzi': 'Motion Trail',
    'Parıldama': 'Twinkle',
    'Bas İtkisi': 'Bass Push',
    'Ufuk Yüksekliği': 'Horizon Height',
    'Yatay Çizgi Sayısı': 'Horizontal Lines',
    'Dikey Çizgi Sayısı': 'Vertical Lines',
    'Ufuk Parlaması': 'Horizon Glow',
    'Gökyüzü Yoğunluğu': 'Sky Intensity',
    'Spektrum Tepkisi': 'Spectrum Response',
    'Tepe Yüksekliği': 'Crest Height',
    'Dalga Sıklığı': 'Wave Frequency',
    'Işık Sayısı': 'Light Count',
    'Bas Nabzı': 'Bass Pulse',
    'Sütun Sayısı': 'Column Count',
    'Düşme Hızı': 'Fall Speed',
    'İz Uzunluğu': 'Trail Length',
    'Perde Sayısı': 'Curtain Count',
    'Dalgalanma': 'Undulation',
    'Perde Kalınlığı': 'Curtain Thickness',
    'Kenar Yumuşaklığı': 'Edge Softness',
    'Düğüm Sayısı': 'Node Count',
    'Bağlantı Mesafesi': 'Link Distance',
    'Düğüm Boyutu': 'Node Size',
    'Hareket Hızı': 'Movement Speed',
    'Halka Sıklığı': 'Ring Rate',
    'Genişleme Hızı': 'Expansion Speed',
    'Darbede Halka': 'Ring on Beat',

    // ---- Yeni görselleştirici modları ----

    // ---- Kare hızı ----
    'Ekranla Eşitle — en akıcı (önerilen)': 'Match Display — smoothest (recommended)',
    'En fazla 120 FPS': 'Up to 120 FPS',
    'En fazla 60 FPS': 'Up to 60 FPS',
    'En fazla 30 FPS (düşük güç)': 'Up to 30 FPS (low power)',
    'Ekranla Eşitle, her ekran yenilemesinde bir kare çizer; en akıcı sonucu verir. Ekranınızın yenileme hızının tam böleni olmayan bir sınır (75 Hz ekranda 60 gibi) kare aralıklarını eşitsiz yapabilir.': 'Match Display draws one frame per screen refresh, which is the smoothest result. A limit that is not an exact divisor of your refresh rate (such as 60 on a 75 Hz screen) can make frame intervals uneven.',

    // ---- Aydınlatma panelinde çevirisi eksik kalan metinler ----
    'Windows arka plan kontrolünü vermedi (0/3). Dynamic Lighting ayarlarında CaYaDev SoundVisualizer uygulamasını listenin en üstüne taşıyın.': 'Windows did not grant background control (0/3). In Dynamic Lighting settings, move the CaYaDev SoundVisualizer app to the top of the list.',
    'Bütün ışıklara tek sabit renk uygular.': 'Applies a single fixed color to all lights.',
    'Her aydınlatma aygıtına ayrı renk atar.': 'Assigns a separate color to each lighting device.',
    'Her LED veya bölgeyi tek tek ayarlamanızı sağlar.': 'Lets you set each LED or zone individually.',

    // ---- Yeni yönetici paneli düzeni: kategoriler ----
    'Ekranda görünen her şey: arkaplan, görselleştirici, logo ve görsel nesneler.': 'Everything you see on screen: background, visualizer, logo, and visual objects.',
    'Hangi sesin yakalanacağı ve görüntüye nasıl çevrileceği.': 'Which audio is captured and how it is turned into visuals.',
    'Işık': 'Lighting',
    'RGB aygıtlarını ve ışıkları müzikle sürün: OpenRGB, Art-Net / DMX ve Windows\'ta Dynamic Lighting.': 'Drive RGB devices and lights with the music: OpenRGB, Art-Net / DMX and, on Windows, Dynamic Lighting.',
    'Çıkış': 'Output',
    'Görüntünün nereye ve nasıl gideceği: ekran, performans ve video dosyası.': 'Where and how the visuals go out: display, performance, and video file.',
    'Kitaplık': 'Library',
    'Kayıtlı sahneler, renk şablonları ve ayar yedekleri.': 'Saved scenes, color presets, and settings backups.',

    // ---- Arama ----
    'Tüm ayarlarda ara…': 'Search all settings…',

    // ---- Gelişmiş / sıfırlama ----
    'Kategoriyi Sıfırla': 'Reset Category',
    'Shader kodu': 'Shader code',
    'Uniform': 'Uniform',
    'Adım': 'Step',
    'Parametreyi Kaldır': 'Remove Parameter',
    'Tanımı Düzenle': 'Edit Definition',
    'Bir ruh hali yazın': 'Describe a mood',
    'karanlık sinematik uzay': 'dark cinematic space',
    'enerjik neon techno': 'energetic neon techno',
    'sakin orman sabahı': 'calm forest morning',
    'Devamı': 'More',
    'Kısalt': 'Less',
    'Bu kategoriyi varsayılana döndür': 'Reset this category to defaults',
    'Bu bölümdeki ayarlar varsayılana dönecek. Emin misiniz?': 'The settings in this section will return to their defaults. Are you sure?',
    'Bu kategorideki tüm ayarlar varsayılana dönecek. Emin misiniz?': 'All settings in this category will return to their defaults. Are you sure?',

    // ---- Canlı önizleme ----
    'Canlı Önizleme': 'Live Preview',
    'Canlı': 'Live',
    'Demo': 'Demo',
    'Gerçek ses yakalanıyor — demo sinyaline dönmek için tıklayın': 'Capturing real audio — click to switch back to the demo signal',
    'Örnek sinyalle sürülüyor — gerçek sesi yakalamak için tıklayın': 'Driven by a sample signal — click to capture real audio',
    'Önizlemeyi duraklat/başlat': 'Pause/resume preview',
    'Önizlemeyi duraklat': 'Pause preview',
    'Önizlemeyi başlat': 'Resume preview',
    'Ayarları değiştirdikçe burada anında görürsünüz. Ses yokken örnek bir sinyalle sürülür.': 'See every change here instantly. When there is no audio it is driven by a sample signal.',
    'Ses Seviyesi': 'Audio Level',

    // ---- Sahneler ----
    'Arkaplan + görselleştirici + logo + görsel nesneleri tek isim altında saklayın.': 'Store background + visualizer + logo + visual objects under a single name.',
    'Mevcut görünümü yeni sahne olarak kaydet': 'Save the current look as a new scene',
    'Henüz sahne yok. Beğendiğiniz görünümü ayarlayıp “Mevcut Görünümü Kaydet”e basın; daha sonra tek tıkla geri dönersiniz.': 'No scenes yet. Set up a look you like and press “Save Current View”; you can return to it with one click later.',
    'Kaydet': 'Save',
    'Sahne adı:': 'Scene name:',
    'Bu sahne silinsin mi?': 'Delete this scene?',
    'Sahneleri İçe Aktar': 'Import Scenes',

    // ---- Bölüm başlıkları / açıklamaları ----
    'Yakalanan sesin görsele ne kadar sert veya yumuşak yansıyacağı.': 'How hard or soft the captured audio hits the visuals.',
    'Sese tepki veren sisli/akışkan fon veya düz renk.': 'A misty, fluid backdrop that reacts to audio, or a solid color.',
    'Temalar': 'Themes',
    'Renk Şablonlarım': 'My Color Presets',
    'Beğendiğiniz arkaplan renklerini kaydedin; tek tıkla geri yükleyin.': 'Save background colors you like and restore them with one click.',
    'Sese duyarlı ön efekt: frekans barları, dalga veya çember.': 'Audio-reactive foreground effect: frequency bars, wave, or circle.',
    'Sahneye bir resim yerleştirin; sese göre nabız atar.': 'Place an image in the scene; it pulses with the audio.',
    'Resim ekleyin; sahnede süzülsün, yörünge çizsin, sese göre saçılsın.': 'Add images that float, orbit, and scatter across the scene with the audio.',
    'Görselleştirme hangi ekranda tam ekran açılsın? Üst çubuktan da seçebilirsiniz.': 'Which display should the visualization open on, full screen? You can also pick it from the top bar.',
    'Görselleştirme seçili ekranda tam ekran açılır; ESC ile kapanır.': 'The visualization opens full screen on the selected display; press ESC to close it.',
    'Bir ses dosyası seçin; mevcut sahne ayarlarıyla kayıpsız videoya dönüştürülür. Ekran kaydı değildir — her kare birebir render edilir.': 'Choose an audio file; it is turned into a lossless video using the current scene settings. This is not a screen recording — every frame is rendered exactly.',

    // ---- Grup başlıkları ----
    'Hareket': 'Movement',
    'Görünüm': 'Appearance',
    'Bar Biçimi': 'Bar Shape',
    'Frekans Aralığı': 'Frequency Range',
    'Konum ve Işıltı': 'Position & Glow',
    'Davranış': 'Behavior',
    'Kodlama': 'Encoding',

    // ======================= v2.0 — YENİ ARAYÜZLER =======================

    // ---- Kategoriler ----
    'Kontrol': 'Control',
    'Studio': 'Studio',
    'MIDI denetleyicileri ve OSC ile ayarları canlı sürün.': 'Drive settings live from MIDI controllers and OSC.',
    'Kendi görselleştiricini ve arkaplanını yap; içe/dışa aktar.': 'Build your own visualizer and background; import and export them.',
    'Görüntünün nereye ve nasıl gideceği: ekran, yayın, performans ve video dosyası.': 'Where and how the image goes out: display, streaming, performance, and video file.',
    'Gösteri': 'Show',
    'Gösterinin aksamadan sürmesi için: başlamadan önce denetim ve ikinci makineyle sıcak yedek.': 'Keeping the show running: a check before it starts and a hot backup on a second machine.',

    // ---- Üst çubuk / çoklu ekran / karartma ----
    'Ekranlar': 'Displays',
    'Karartmayı Kaldır': 'Undo Blackout',
    'Karartma (Blackout) Geçişi': 'Blackout Transition',
    'Şablonu taşı': 'Reorder preset',
    'Sürükleyerek ya da yukarı/aşağı ok tuşlarıyla taşıyın': 'Drag, or use the up and down arrow keys, to reorder',
    'Taşı': 'Reorder',
    '1920 × 1080 (Full HD)': '1920 × 1080 (Full HD)',
    '1280 × 720 (HD)': '1280 × 720 (HD)',
    '2560 × 1440 (2K)': '2560 × 1440 (2K)',
    '3840 × 2160 (4K)': '3840 × 2160 (4K)',
    '1080 × 1920 (Dikey)': '1080 × 1920 (Portrait)',
    '1080 × 1080 (Kare)': '1080 × 1080 (Square)',
    'Önizleme boyutu': 'Preview size',
    'Kayıt paneldeki canlı önizlemeden alınır ve o anki sesle birlikte ekranda göründüğü gibi kaydedilir — modülasyon, geçişler, efektler dahil. Sahne seçilen çözünürlükte sabit bir tuvale basılır, en-boy oranı korunur. Kaynak önizleme olduğu için büyütmek ayrıntı eklemez; bir ses dosyasının tamamını gerçek yüksek çözünürlükte işlemek için Video Dışa Aktarma kartını kullanın.': 'Recording is taken from the live preview in the panel and captures what is on screen together with the audio of that moment — modulation, transitions and effects included. The scene is drawn onto a fixed canvas at the chosen resolution with its aspect ratio preserved. The source is the preview, so scaling up adds no detail; to render a whole audio file at genuine high resolution, use the Video Export card.',
    'Ekranla Eşitle varsayılandır: kare hızı ekranınızdan otomatik gelir, elle ayarlamak gerekmez. Yenileme hızınızın tam böleni olmayan bir sınır (75 Hz ekranda 60 gibi) kare aralıklarını eşitsiz yapar. Panel önizlemesi ayrıca 45 FPS ile sınırlıdır; akıcılığı görselleştirici penceresinden değerlendirin. Windows\'ta bütün çıkış pencereleri tek hızda çizer: birincil ekranın ve açık çıkışların en yavaşı. 60 Hz bir ekranda da çıkış açıksa 165 Hz ekran da 60 FPS çizer.': 'Match Display is the default: the frame rate comes from your screen automatically, with nothing to set by hand. A limit that is not an exact divisor of your refresh rate (such as 60 on a 75 Hz screen) makes frame intervals uneven. The panel preview is separately capped at 45 FPS, so judge smoothness from the visualizer window. On Windows, every output window draws at one rate: the slowest of the primary display and the open outputs. With an output also open on a 60 Hz screen, a 165 Hz screen draws at 60 FPS too.',
    'Karartma Süresi': 'Blackout Duration',
    'Karartma Animasyonu': 'Blackout Animation',
    'Gökkuşağı': 'Rainbow',
    'Möbius': 'Mobius',
    'Sahneyi karart (tekrar basınca geri gelir)': 'Black out the scene (press again to restore)',
    'Görselleştirmeyi kapat': 'Close the visualizer',
    'Birden fazla ekran seçerseniz görselleştirme hepsinde aynı anda açılır. ESC hepsini kapatır.': 'If you select more than one display, the visualization opens on all of them at once. ESC closes them all.',
    'Seçtiğiniz her ekranda ayrı bir tam ekran görselleştirme açılır. ESC hepsini kapatır.': 'A separate full-screen visualization opens on each display you select. ESC closes them all.',

    // ---- Yeni bölüm başlıkları ----
    'Geri Besleme Motoru': 'Feedback Engine',
    'MilkDrop ailesi: her kare bir öncekini büker, yakınlaştırır ve söndürür. Sonsuz tünel görünümü buradan gelir.': 'The MilkDrop family: each frame warps, zooms, and fades the previous one. This is where the endless-tunnel look comes from.',
    'Web kameranızı veya bir video dosyasını sahneye katman olarak koyun; sese göre nabız atsın.': 'Place your webcam or a video file into the scene as a layer that pulses with the audio.',
    'Yayın Çıkışı (OBS / Web)': 'Streaming Output (OBS / Web)',
    // ---- Yedeklilik (#540) ----
    'Yedeklilik': 'Redundancy',
    'İkinci bir makine aynı gösteriyi sıcak yedekte çizer; birincil düşerse yetkiyi kendiliğinden ya da elle alır.': 'A second machine renders the same show as a hot standby; if the primary fails, it takes over automatically or on command.',
    'Bu Makinenin Rolü': 'This Machine\'s Role',
    'Birincil': 'Primary',
    'Yedek': 'Backup',
    'Eşleşme Parolası': 'Pairing Secret',
    'Yeni Parola': 'New Secret',
    'Birincilin Adresi': 'Primary Address',
    'Birincilin Portu': 'Primary Port',
    'Kalp Atışı (ms)': 'Heartbeat (ms)',
    'Kayıp Eşiği (ms)': 'Loss Threshold (ms)',
    'Devralma': 'Takeover',
    'Kendiliğinden': 'Automatic',
    'Elle': 'Manual',
    'kendiliğinden': 'automatic',
    'elle': 'manual',
    'Yetkiyi Al': 'Take Over',
    'Yetkiyi Bırak': 'Release',
    'Birincile bağlanılıyor': 'Connecting to the primary',
    'Birincili izliyor': 'Following the primary',
    'Birincil yanıt vermiyor: elle devralma bekleniyor': 'The primary is not responding: waiting for a manual takeover',
    'Yetki bu makinede': 'This machine has control',
    'Yedek bağlı': 'Backup connected',
    'Yedek bekleniyor': 'Waiting for the backup',
    'Bu bölüm çizilemedi. Öteki bölümler çalışıyor; ayrıntı geliştirici konsolunda.': 'This section could not be drawn. The other sections still work; details are in the developer console.',
    'Yedek yetkiyi aldı': 'The backup has taken over',
    'Yayın sunucusu açılamadı': 'The streaming server could not start',
    'Eşleşme parolası en az 16 karakter olmalı.': 'The pairing secret must be at least 16 characters.',
    'Birincil farklı ana sürümde, eşleşme yapılmadı. İki makineye aynı ana sürümü kurup uygulamayı yeniden açın.': 'The primary runs a different major version, so the machines did not pair. Install the same major version on both and reopen the app.',
    'Yedek farklı ana sürümde, bağlantı kesildi. İki makineye aynı ana sürümü kurup uygulamayı yeniden açın.': 'The backup runs a different major version, so it was disconnected. Install the same major version on both and reopen the app.',
    'Birincilin adresini yazın.': 'Enter the primary\'s address.',
    'İki makineyle sıcak yedek: yedek aynı sahneyi sürekli çizer, birincil düşerse yetkiyi alır. Ekran kararmaz; hangi çıkışın seyirciye gittiğini görüntü anahtarlayıcısı seçer.': 'A hot standby with two machines: the backup renders the same scene all the time and takes over if the primary fails. The screen does not go black; your video switcher decides which output the audience sees.',
    'Yedek izlerken sahne birincilden gelir; burada yapılan sahne değişikliği birincilin bir sonraki değişikliğiyle ezilir. Yetkiyi alan yedek, birincil geri gelse de "Yetkiyi Bırak" denene kadar yetkide kalır.': 'While the backup follows, the scene comes from the primary; a scene change made here is overwritten by the primary\'s next change. A backup that has taken over keeps control, even when the primary returns, until you press "Release".',
    'Yedek bu bilgisayarın yayın sunucusuna bağlanır. Yedek başka bir bilgisayardaysa Çıkış → Yayın Çıkışı\'nda ağa açmayı etkinleştirin; yedeğe bu bilgisayarın adresini ve yayın portunu yazın.': 'The backup connects to this computer\'s streaming server. If the backup is on another computer, turn on network access under Output → Streaming Output, and enter this computer\'s address and streaming port on the backup.',
    'Bağlantı süresi': 'Connected for',
    'Atış aralığı': 'Heartbeat interval',
    'atış gönderildi': 'beats sent',
    'Son atış': 'Last beat',
    'eşik': 'limit',
    'En uzun boşluk': 'Longest gap',
    'Atış aralığı p95': 'Beat interval p95',
    'Kayıp atış': 'Missed beats',
    'alındı': 'received',
    'örnek': 'samples',
    'Gösteri özeti': 'Show hash',
    'Birincilden gelenler ayrı bir alanda tutulur; bu makinenin kendi sahneleri, presetleri ve logoları değişmez. Rol kapatılınca kendi gösteriniz olduğu gibi geri gelir. Aktarılan yalnız görüntü ve gösteri: sahne, katmanlar, kayıtlı sahneler, zaman çizelgesi, Clip Deck. Ses aygıtı, ekranlar, ağ, ışık ve dışa aktarım ayarları her makinenin kendisinde kalır.': 'What comes from the primary is kept in a separate area; this machine\'s own scenes, presets and logos do not change. Turning the role off brings your own show back as it was. Only the picture and the show are copied: the scene, layers, saved scenes, timeline and Clip Deck. Audio device, displays, network, lighting and export settings stay on each machine.',
    'Çakışan': 'Conflicting',
    'Arşiv': 'Archives',
    'Bu makine gösteriyi yönetmeye başlar: görüntü birincili izlemeyi bırakır ve kararları (sahne, Otomatik VJ, zaman çizelgesi) bu makine verir.': 'This machine starts running the show: the picture stops following the primary, and this machine makes the decisions (scene, Auto VJ, timeline).',
    'Birincil şu an çalışıyor. Yalnız birincil bozulduysa ya da prova için devralın.': 'The primary is running right now. Take over only if the primary has failed, or for a rehearsal.',
    'Bu makine gösteriyi yönetiyor; birincil geri gelse de siz bırakana dek yetkide kalır.': 'This machine is running the show and keeps control until you release it, even if the primary comes back.',
    'Birincil düşerse bu makine kendiliğinden devralır.': 'If the primary fails, this machine takes over by itself.',
    'Birincil düşerse bu makine elle devralmanızı bekler.': 'If the primary fails, this machine waits for you to take over.',
    'Birincilin yerine bu makine gösteriyi yönetir (onay ister)': 'This machine runs the show instead of the primary (asks first)',
    'Yedek, birincilin yayın sunucusuna bağlanır. Parola iki makinede aynı olmalı. Atış aralığı ve kayıp eşiği Gelişmiş görünümde; eşik en az üç atış.': 'The backup connects to the primary\'s streaming server. The secret must be the same on both machines. The heartbeat and the loss limit are in the Advanced view; the limit is at least three beats.',
    'Yetki': 'Authority',
    'fark': 'differences',
    'hedef': 'target',
    'Titreme': 'Jitter',
    'Bu durumda': 'In this state',
    'Yetkide': 'In control',
    'Elle Devral': 'Take Over Manually',
    'Paketteki dosyalar': 'Files in the package',
    'birincilde': 'on the primary',
    'bu makinenin': 'this machine',
    'En uzun gecikme': 'Longest delay',
    'izliyor': 'following',
    'yetkide': 'in control',
    'birincili kaybetti': 'lost the primary',
    'Yetki birincile geri verilir; bu makine birincili yeniden izler ve birincilden taze bir kopya ister.': 'Control goes back to the primary; this machine follows the primary again and asks it for a fresh copy.',
    'Aktarılan yalnız görüntü ve gösteri: sahne, katmanlar, kayıtlı sahneler, zaman çizelgesi, Clip Deck. Ses aygıtı, ekranlar, ağ, ışık ve dışa aktarım ayarları her makinenin kendisinde kalır. Presetleri, logoları ve videoları yedeğe "Birincilden Paket İste" kopyalar; birincilin sahnesi bu kopyalara eşlenir, dosyaların iki makinede aynı yerde olması gerekmez.':
      'Only the picture and the show are copied: the scene, layers, saved scenes, timeline and Clip Deck. Audio device, displays, network, lighting and export settings stay on each machine. "Request Package from Primary" copies presets, logos and videos to the backup, and the primary\'s scene is mapped to those copies, so the files do not need to be in the same place on both machines.',
    // ---- Ses köprüsü (#813) ----
    'Ses Köprüsü': 'Audio Bridge',
    'Bir makinenin yakaladığı ses ağdaki başka makinelere gider; birincil ve yedek aynı sinyali çözümler.': 'The audio one machine captures goes to other machines on the network, so the primary and the backup analyse the same signal.',
    'Ağda bulunan köprüler:': 'Bridges found on the network:',
    'Ağda köprü aranıyor': 'Searching the network for a bridge',
    'Bağlanamadı': 'Could not connect',
    'Bağlı alıcı': 'Connected receivers',
    'Bilgisayarın adı': 'Computer name',
    'Boş: ağda kendiliğinden bulunur': 'Empty: found on the network automatically',
    'Bu Köprüyü Kullan': 'Use This Bridge',
    'Bu adreste çalışan bir köprü yok.': 'No bridge is running at this address.',
    'Eşleşme parolası en az 16 karakter olmalı; köprünün ve alıcının parolası aynı olmalı.': 'The pairing secret must be at least 16 characters, and the bridge and the receiver must use the same one.',
    'Eşleşme parolası tutmuyor.': 'The pairing secret does not match.',
    'Gidiş-dönüş': 'Round trip',
    'Giriş değişimi': 'Input switches',
    'Karenin yaşı': 'Frame age',
    'Kayıp kare': 'Lost frames',
    'Köprü': 'Bridge',
    'Köprü portu kullanımda; başka bir port seçin.': 'The bridge port is in use; choose another port.',
    'Köprü sessiz: yerel giriş kullanılıyor': 'Bridge silent: using the local input',
    'Köprü yakalama yardımcısının analiz karelerini (tayf ve dalga biçimi), kendi çözümlemesini (bantlar, seviye, vuruş, BPM) ve çalan parça bilgisini köprünün saatiyle damgalı gönderir; iki makine aynı sesi aynı sayılarla çözümler. Dinlenebilir ses gönderilmez.': 'The bridge sends the capture helper\'s analysis frames (spectrum and waveform), its own analysis (bands, level, beat, BPM) and the now-playing track, stamped with the bridge\'s clock, so both machines analyse the same audio with the same numbers. Listenable audio is not sent.',
    'Olağan ses girişi': 'Normal audio input',
    'Ses yakalama': 'Audio capture',
    'kapandı; yeniden açılınca kendiliğinden bağlanır': 'closed; reconnects by itself when it opens again',
    'kapandı, bekleniyor': 'closed, waiting',
    'bekleniyor': 'waiting',
    'açılamadı': 'could not open',
    'Bu çıkış, bu makinede yakalanan sesle aynı olabilir: köprünün sesi yeniden yakalanıp yankı yapar. Başka bir çıkış seçin ya da sesi kısık tutun.': 'This output may be the device captured on this machine: the bridge audio would be captured again and echo. Pick another output or keep the volume low.',
    'Ses Köprüsü Ayarlarını Aç': 'Open Audio Bridge Settings',
    'Ses köprüsü Ses kategorisinde, Ses Kaynakları ve Ses Analizi kartlarının altında.': 'The audio bridge is in the Audio category, below the Audio Sources and Audio Analysis cards.',
    'çalıyor': 'playing',
    'duraklatıldı': 'paused',
    'gönderiliyor': 'sending',
    'Çalan parça bilgisi bu sistemde okunamıyor (yalnız Windows: SMTC). Köprü parça bilgisi göndermez; ses ve çözümleme etkilenmez.': 'Now-playing information cannot be read on this system (Windows only: SMTC). The bridge sends no track information; audio and analysis are not affected.',
    'Kaynaklar': 'Sources',
    'Köprünün Kaynakları': 'Bridge Sources',
    'Köprü, burada seçilen kaynakların karışımını gönderir; Ses Kaynakları kartıyla aynı liste.': 'The bridge sends the mix of the sources selected here; it is the same list as the Audio Sources card.',
    'Seçilen kaynakların hepsi tek akışta karıştırılır ve köprü o karışımı gönderir. Değişiklik köprüyü kesmez.': 'All selected sources are mixed into one stream, and the bridge sends that mix. Changing them does not interrupt the bridge.',
    'bulunamadı; öteki kaynaklar sürüyor': 'not found; the other sources keep running',
    'açılamadı; öteki kaynaklar sürüyor': 'could not be opened; the other sources keep running',
    'çalışmıyor; açılınca kendiliğinden bağlanır': 'not running; it connects by itself when it starts',
    'Ağda köprü bulunamadı. Güvenlik duvarı UDP 8742 ve köprü portuna izin vermeli; adresi elle de yazabilirsiniz.': 'No bridge found on the network. The firewall must allow UDP 8742 and the bridge port; you can also type the address.',
    'Durum Penceresi Açılışta Açılmasın': 'Don\'t Open the Status Window at Start',
    'Köprünün Kaynağı': 'Bridge Source',
    'Varsayılan çıkış (sistem sesi)': 'Default output (system audio)',
    'Çıkışlar (loopback)': 'Outputs (loopback)',
    'Girişler': 'Inputs',
    'uygulama': 'app',
    'Ses Kaynakları\'nda birden çok kaynak seçili; köprü hepsini karıştırır. Burada seçince yalnız bu kaynak kalır.': 'Several sources are selected in Audio Sources; the bridge mixes them all. Choosing one here keeps only that source.',
    'Köprünün ağa verdiği ses. Çıkış seçilirse o aygıtın çaldığı ses (loopback), giriş seçilirse mikrofon ya da hat girişi yakalanır. Tek bir uygulamanın sesi için köprü durum penceresini kullanın.': 'The audio the bridge sends. An output captures what that device plays (loopback); an input captures a microphone or line input. For a single app\'s audio, use the bridge status window.',
    'Sistemin varsayılan çıkışı': 'System default output',
    'Kayıtlı çıkış (bulunamadı)': 'Saved output (not found)',
    'Alıcılar': 'Receivers',
    'alıcı bekleniyor': 'waiting for a receiver',
    'Ses dinleyen': 'Listening',
    'Atlanan kare': 'Skipped frames',
    'Çalan': 'Now playing',
    'Zaman damgası': 'Timestamps',
    'ortak saat': 'shared clock',
    'bu makinenin saati': 'this machine\'s clock',
    'Ses tamponu': 'Audio buffer',
    'kesinti': 'dropouts',
    'Seçilen çıkış aygıtı açılamadı; varsayılan çıkış kullanılıyor.': 'The selected output device could not be opened; using the default output.',
    'Yalnız köprü kipinde görüntü çıkışı, ışık ve yayın açılmaz, GPU kullanılmaz; küçük bir durum penceresi ve sistem tepsisi kalır. Olağan uygulamanın yanında çalıştırmak için uygulamayı --bridge ile açın (ayarları ayrı klasörde). --hidden pencereyi açmadan başlatır.': 'In bridge-only mode there is no visual output, lighting or streaming and no GPU use; a small status window and the system tray remain. To run it next to the normal app, start the app with --bridge (settings in a separate folder). --hidden starts it without the window.',
    'Köprüde ve her alıcıda aynı parola, en az 16 karakter. Parola ağa gitmez; iki taraf birbirini doğrular.': 'The same secret on the bridge and every receiver, at least 16 characters. The secret never goes on the network; both sides verify each other.',
    'TCP bu port, keşif UDP 8742. Güvenlik duvarı ikisine de izin vermeli.': 'TCP uses this port, discovery uses UDP 8742. The firewall must allow both.',
    'Köprü susunca kullanılacak giriş: olağan ses girişi ya da ayrı bir aygıt, örneğin mikserin bu makineye giden ayrı çıkışı (split).': 'The input used when the bridge goes silent: the normal audio input or a separate device, such as the mixer\'s split output to this machine.',
    'Köprünün Sesini Bu Makinede Çal': 'Play the Bridge\'s Audio on This Machine',
    'Köprü dinlenebilir sesi de yollar (sıkıştırılmamış PCM, yaklaşık 1,5 Mbit/sn). Ses bu makinenin seçilen çıkışından, tampon kadar gecikmeyle çalar. Görüntü için gerekmez.': 'The bridge also sends listenable audio (uncompressed PCM, about 1.5 Mbit/s). It plays on this machine\'s chosen output, delayed by the buffer. Not needed for the visuals.',
    'Ses düzeyi': 'Volume',
    'Ses Düzeyi': 'Volume',
    'Ses Tamponu (ms)': 'Audio Buffer (ms)',
    'Kısa tampon daha az gecikme, uzun tampon kablosuz ağda daha az kesinti demek.': 'A short buffer means less delay; a long buffer means fewer dropouts on Wi-Fi.',
    'Parola eksik': 'Secret missing',
    'Bu makine (köprü)': 'This machine (bridge)',
    'Alıcı': 'Receiver',
    'Bantlar': 'Bands',
    'B': 'B',
    'O': 'M',
    'T': 'T',
    'Çözümleme yaşı': 'Analysis age',
    'Yardım': 'Help',
    'Bekleniyor': 'Waiting',
    'Durduruldu': 'Stopped',
    'Açılamadı': 'Failed to start',
    'Başlıyor': 'Starting',
    'Köprü Ayarları': 'Bridge Settings',
    'Köprüyü Başlat': 'Start Bridge',
    'Köprüyü Durdur': 'Stop Bridge',
    'Çık': 'Quit',
    'Sistem tepsisi yok: bu pencere köprünün arayüzü; kapatınca köprü de kapanır.': 'No system tray: this window is the bridge\'s interface; closing it also closes the bridge.',
    'Tek Uygulama': 'Single App',
    'Ses aygıtı': 'Audio device',
    'Çıkış seçilirse o aygıtın çaldığı ses (loopback), giriş seçilirse mikrofon ya da hat girişi yakalanır. Değişiklik köprüyü kesmez.': 'An output captures what that device plays (loopback); an input captures a microphone or line input. Changing it does not interrupt the bridge.',
    'Uygulamalar listeleniyor…': 'Listing apps…',
    'Bir uygulama seçin': 'Choose an app',
    'Yalnız seçilen uygulamanın sesi yakalanır. Uygulama kapanırsa açılınca kendiliğinden bağlanır.': 'Only the chosen app\'s audio is captured. If the app closes, capture reconnects when it opens again.',
    'Yakalanıyor': 'Capturing',
    'Yakalama kapalı': 'Capture off',
    'Kare yaşı': 'Frame age',
    'Eşleşme': 'Pairing',
    'doğrulandı': 'verified',
    'Eşleşme parolası tutmuyor': 'Pairing secret does not match',
    'Reddedildi': 'Rejected',
    'Alıcı yok': 'No receivers',
    'Alıcılar bu köprüyü ağda kendiliğinden bulur; aynı eşleşme parolası gerekli.': 'Receivers find this bridge on the network by themselves; they need the same pairing secret.',
    'Eşleşme parolası en az 16 karakter olmalı; Köprü Ayarları\'ndan girin.': 'The pairing secret must be at least 16 characters; enter it in Bridge Settings.',
    'Bu sistemde çalan parça bilgisi okunamıyor.': 'Now-playing information cannot be read on this system.',
    'Çalan parça okunamadı.': 'Now playing could not be read.',
    'Çalan parça yok.': 'Nothing is playing.',
    'Köprü portu açılamadı (izin yok).': 'The bridge port could not be opened (no permission).',
    'Bu Windows sürümü uygulama başına yakalamayı desteklemiyor; aygıt yakalanıyor.': 'This Windows version does not support per-app capture; capturing the device.',
    'Uygulama başına yakalama macOS 13 ve üstünü gerektiriyor; aygıt yakalanıyor.': 'Per-app capture needs macOS 13 or newer; capturing the device.',
    'Uygulama sesini yakalamak için Ekran Kaydı izni gerekiyor; şimdilik aygıt yakalanıyor.': 'Capturing app audio needs the Screen Recording permission; capturing the device for now.',
    'Uygulama ses yardımcısı bu pakette yok; aygıt yakalanıyor.': 'The app audio helper is not in this build; capturing the device.',
    'Uygulama başına yakalama için PipeWire ya da PulseAudio gerekiyor; aygıt yakalanıyor.': 'Per-app capture needs PipeWire or PulseAudio; capturing the device.',
    'Uygulama başına yakalama için pulseaudio-utils (pactl, parec) gerekiyor; aygıt yakalanıyor.': 'Per-app capture needs pulseaudio-utils (pactl, parec); capturing the device.',
    'Ses sunucusuna bağlanılamadı; aygıt yakalanıyor.': 'Could not connect to the sound server; capturing the device.',
    'Bu işletim sisteminde uygulama başına yakalama yok; aygıt yakalanıyor.': 'This operating system has no per-app capture; capturing the device.',
    'Ses köprüden: köprü': 'Audio from the bridge: bridge',
    'bulunamadı': 'not found',
    'Yedek Giriş': 'Fallback Input',
    'BPM': 'BPM',
    'belirsiz': 'uncertain',
    'Bas / Orta / Tiz': 'Bass / Mid / Treble',
    'Vuruş sayısı': 'Beats',
    'Çözümlemenin yaşı': 'Analysis age',
    'Köprünün çözümlemesi:': 'The bridge\'s analysis:',
    'Ses köprüsü sessiz: yedek giriş': 'Audio bridge silent: fallback input',
    'Köprü yanıt vermedi.': 'The bridge did not answer.',
    'Köprüde çalan': 'Playing on the bridge',
    'Köprüden ses bekleniyor': 'Waiting for audio from the bridge',
    'Köprünün adı': 'Bridge name',
    'Köprünün sürümü farklı; iki makinede aynı sürümü kullanın.': 'The bridge runs a different version; use the same version on both machines.',
    'Köprüye bağlanılıyor': 'Connecting to the bridge',
    'Köprüye bağlı': 'Connected to the bridge',
    'Saat farkı': 'Clock offset',
    'Ses köprüden geliyor': 'Audio is coming from the bridge',
    'Yalnız köprü kipinde uygulama görüntü çıkışı, ışık ve yayın açmaz, GPU kullanmaz; sistem tepsisinde durur. Aynı makinede olağan uygulamanın yanında çalıştırmak için uygulamayı --bridge ile açın: ayarlarını ayrı bir klasörde tutar.': 'In bridge-only mode the app opens no visual output, lighting or streaming, uses no GPU and sits in the system tray. To run it next to the normal app on the same machine, start the app with --bridge: it keeps its settings in a separate folder.',
    'Yalnız ses köprüsü kipi: görüntü çıkışı açılmaz': 'Audio bridge only mode: no visual output opens',
    'Yavaş alıcıya atlanan kare': 'Frames skipped for a slow receiver',
    'açık': 'on',
    'kapalı (alıcı yok)': 'off (no receivers)',
    'parola farklı': 'different secret',
    'saat farkı çok büyük': 'clock difference too large',
    'sürüm farklı': 'different version',
    'eşleşmedi': 'not paired',
    'Köprü yayında': 'Bridge is live',
    'Köprü açılamadı': 'The bridge could not start',
    'Bu Makinenin Sesini Köprüye Ver': 'Send This Machine\'s Audio to the Bridge',
    'Ses Girişi: Ağ Köprüsü': 'Audio Input: Network Bridge',
    'Köprü Portu': 'Bridge Port',
    'Köprünün Adı': 'Bridge Name',
    'Köprünün Adresi': 'Bridge Address',
    'Köprü Susarsa Yerel Girişe Dön': 'Fall Back to the Local Input if the Bridge Goes Silent',
    'Yalnız Ses Köprüsü': 'Audio Bridge Only',
    'Ayrı Köprü': 'Separate Bridge',
    'Ses Köprüsünü Ayrı Aç': 'Open Audio Bridge Separately',
    'Bu uygulama açık kalır; yanında yalnız ses köprüsü olarak ayrı bir kopya açılır (ayarları ayrı klasörde, kendi penceresi ve tepsi simgesiyle). Zaten açıksa öne gelir. Başlat menüsündeki Ses Köprüsü kısayolu da aynısını açar.': 'This app stays open; a separate copy opens next to it as an audio bridge only (settings in a separate folder, with its own window and tray icon). If it is already running it comes to the front. The Audio Bridge shortcut in the Start menu opens the same.',
    'Uygulama yalnız ses köprüsü kipinde yeniden açılacak: görüntü, ışık ve yayın kapanır, köprü penceresi ve sistem tepsisi kalır. Köprü kipinden köprü penceresindeki Ayarlar sekmesinden çıkılır.': 'The app will restart in audio bridge only mode: visuals, lighting and streaming turn off; the bridge window and the system tray remain. Leave bridge mode from the Settings tab of the bridge window.',
    'Uygulama olağan kipte yeniden açılacak.': 'The app will restart in normal mode.',
    'Şimdi yeniden başlatılsın mı?': 'Restart now?',
    'Şimdi Yeniden Başlat': 'Restart Now',
    'Sonraki Açılışta': 'At Next Start',
    'Yalnız köprü kipinde görüntü çıkışı, ışık ve yayın açılmaz, GPU kullanılmaz; köprü penceresi ve sistem tepsisi kalır. Olağan uygulamanın yanında ayrıca çalıştırmak için Başlat menüsündeki ya da görev çubuğundaki Ses Köprüsü kısayolunu kullanın (ayarları ayrı klasörde).': 'In bridge only mode there are no visual outputs, lighting or streaming and the GPU is not used; the bridge window and the system tray remain. To run a bridge next to the normal app, use the Audio Bridge shortcut in the Start menu or on the taskbar (it keeps its settings in a separate folder).',
    'Varsayılan Çıkış': 'Default Output',
    'Yakalama yalnız bir alıcı bağlıyken ya da bu pencere açıkken çalışır.': 'Capture runs only while a receiver is connected or this window is open.',
    'Adresler ve parola': 'Addresses and secret',
    'Eşleşme parolası en az 16 karakter olmalı; Ayarlar sekmesinden girin.': 'The pairing secret must be at least 16 characters; enter it in the Settings tab.',
    'Kopyalandı': 'Copied',
    'Gizle': 'Hide',
    'Göster': 'Show',
    'Alıcıların listesinde görünen ad. Boşsa bilgisayarın adı.': 'The name receivers see in their list. Empty uses the computer\'s name.',
    'Yeni parola bağlı alıcıları düşürür; her alıcıya yeni parolayı girmeniz gerekir. Devam edilsin mi?': 'A new secret disconnects the receivers; you will need to enter it on every receiver. Continue?',
    'Eşleşme parolası en az 16 karakter olmalı. Yeni Parola bir tane üretir; alıcıya aynısını girin.': 'The pairing secret must be at least 16 characters. New Secret makes one; enter the same on the receiver.',
    'TCP bu port, keşif UDP 8742. Değişince alıcılar yeniden bağlanır; adres elle yazıldıysa alıcıda da değiştirin.': 'TCP on this port, discovery on UDP 8742. Changing it reconnects the receivers; if a receiver has the address typed in, change it there too.',
    'Bu Makinenin Adresleri': 'This Computer\'s Addresses',
    'sanal bağdaştırıcı': 'virtual adapter',
    'Ağ bağlantısı bulunamadı. Alıcılar bu köprüye ancak aynı ağdan bağlanabilir.': 'No network connection found. Receivers can reach this bridge only on the same network.',
    'Alıcılar köprüyü kendiliğinden bulur. Bulamazsa (UDP engelli, farklı alt ağ) alıcının Köprünün Adresi alanına bu adreslerden birini yazın. Güvenlik duvarı köprü portuna (TCP) ve UDP 8742\'ye izin vermeli.': 'Receivers find the bridge on their own. If one does not (UDP blocked, another subnet), type one of these addresses into its Bridge Address field. The firewall must allow the bridge port (TCP) and UDP 8742.',
    'Açılış': 'Startup',
    'Oturum Açılınca Köprüyü Başlat': 'Start the Bridge at Sign-in',
    'Bilgisayar açılıp oturum açılınca köprü penceresiz başlar; tepsiden açılır.': 'When the computer starts and you sign in, the bridge starts without a window; open it from the tray.',
    'Yalnız kurulu ya da taşınabilir sürümde.': 'Only in the installed or portable build.',
    'Bu sistemde sunulmuyor; köprüyü sistemin başlangıç öğelerine --bridge --hidden ile ekleyin.': 'Not offered on this system; add the app to the system\'s login items with --bridge --hidden.',
    'Sistem tepsisi yokken pencere her zaman açılır.': 'Without a system tray the window always opens.',
    'Köprü tepside başlar; pencere tepsiden açılır.': 'The bridge starts in the tray; open the window from there.',
    'Bu köprü ayrı açıldı (Ses Köprüsü kısayolu ya da --bridge): ayarları kendi klasöründe, olağan uygulamanın yanında çalışabilir.': 'This bridge was opened on its own (the Audio Bridge shortcut or --bridge): it keeps its settings in its own folder and can run next to the normal app.',
    'Uygulama yalnız ses köprüsü kipinde açıldı: görüntü, ışık ve yayın kapalı, GPU kullanılmıyor.': 'The app opened in audio bridge only mode: visuals, lighting and streaming are off and the GPU is not used.',
    'Köprüyü Kapat, Uygulamayı Aç': 'Close Bridge, Open the App',
    'Olağan Kipe Dön': 'Back to Normal Mode',
    'Gelişmiş Ayarlar (Panel)': 'Advanced Settings (Panel)',
    'Ses köprüden': 'Audio from the bridge',
    'Ses köprüsü sessiz: yerel giriş': 'Audio bridge silent: local input',
    'Ses köprüsü bekleniyor': 'Waiting for the audio bridge',
    'Ses köprüsü ayarı eksik': 'Audio bridge setup incomplete',
    'Gösteri Karşılaştırması': 'Show Comparison',
    'Yedekten envanter bekleniyor.': 'Waiting for the backup\'s inventory.',
    'İki makine aynı gösteriyi çalıştırıyor': 'Both machines run the same show',
    'Gösteriler farklı': 'The shows differ',
    'Listede ilk 40 fark gösteriliyor.': 'The list shows the first 40 differences.',
    'Karşılaştır': 'Compare',
    'Farkları Yedeğe Gönder': 'Send Differences to Backup',
    'Yedekte olmayan presetler ve logolar gönderilir; yedek onları kütüphanesine eklemeden ayrı alanda tutar, aynı kimlikli öğesi değişmez. Videolar ve farklı öğeler için yedekte "Birincilden Paket İste"yi kullanın.':
      'Presets and logos the backup does not have are sent; the backup keeps them in a separate area without adding them to its library, and its items with the same ID are not changed. For videos and items that differ, use "Request Package from Primary" on the backup.',
    'Şu öğeler gönderilecek; yedek onları ayrı alanda tutar, aynı kimlikli öğeleri değişmez.':
      'These items will be sent; the backup keeps them in a separate area, and its items with the same ID are not changed.',
    'Yedekte olmayanlar': 'Missing on the backup',
    'Yedekte farklı olanlar': 'Different on the backup',
    'yedeğin kendi sürümü kalır': 'the backup keeps its own version',
    // ---- Yalıtılmış gösteri ve gösteri paketi (#812) ----
    'Birincilin kopyası': 'Primary\'s copy',
    'Bu makinenin gösterisi': 'This machine\'s show',
    'Paket istenmedi': 'No package requested',
    'Paket hazır: içeriği gözden geçirip onaylayın': 'Package ready: review the contents and confirm',
    'Kopyalanıyor': 'Copying',
    'Doğrulanıyor': 'Verifying',
    'Paket doğrulandı ve yerine kondu': 'Package verified and in place',
    'Kopyalama durdu': 'Copying stopped',
    'birincilin preseti bu makinede yok': 'the primary\'s preset is missing on this machine',
    'bu makinedeki preset farklı': 'the preset on this machine is different',
    'Gösteri Verisi': 'Show Data',
    'Devralmada Kullanılacak Gösteri': 'Show to Use on Takeover',
    'Yerel gösteri ayrı tutulamadı; ayrıntı geliştirici konsolunda.': 'The local show could not be kept separate; details are in the developer console.',
    'Şu an çizilen': 'Now rendering',
    'Bu Makinenin Gösterisine Geç': 'Switch to This Machine\'s Show',
    'Birincilin Kopyasına Geç': 'Switch to the Primary\'s Copy',
    'Canlı görüntü bu makinenin kendi gösterisine geçecek.': 'The live picture will switch to this machine\'s own show.',
    'Canlı görüntü birincilin kopyasına geçecek.': 'The live picture will switch to the primary\'s copy.',
    'Geç': 'Switch',
    'Birincilin kayıtlı sahneleri': 'Primary\'s saved scenes',
    'Yerel Gösteriye Aktar': 'Import to Local Show',
    'Birincilden gelenler ayrı bir alanda tutulur; bu makinenin kendi sahneleri, presetleri ve logoları değişmez. Rol kapatılınca kendi gösteriniz olduğu gibi geri gelir.':
      'What comes from the primary is kept in a separate area; this machine\'s own scenes, presets and logos are not changed. When you turn the role off, your own show comes back exactly as it was.',
    'Bu sahne bu makinenin kendi gösterisine kopyalanacak. Aynı kimlikte bir sahne varsa yeni bir kimlik alır; mevcut sahneler değişmez.':
      'This scene will be copied into this machine\'s own show. If a scene with the same ID exists, the copy gets a new ID; existing scenes are not changed.',
    'Aktar': 'Import',
    'Sahne yerel gösteriye aktarıldı.': 'Scene imported to the local show.',
    'Aktarılamadı.': 'Could not import.',
    'Gösteri Paketi': 'Show Package',
    'Kopyalama ilerlemesi': 'Copy progress',
    'Video dosyalarını da kopyala': 'Also copy video files',
    'Kopyalamayı Başlat': 'Start Copying',
    'Birincilin presetleri ve logoları bu makinenin yedeklilik klasörüne kopyalanacak. Hiçbiri kütüphaneye kendiliğinden eklenmez: bu makinede olmayanlar ayrı alanda kalır ve birincilin kopyası çizilirken kullanılır; aynı kimlikli yerel öğeler değişmez.':
      'The primary\'s presets and logos will be copied into this machine\'s redundancy folder. None of them is added to the library on its own: items this machine does not have stay in a separate area and are used while the primary\'s copy is rendering; local items with the same ID are not changed.',
    'Video dosyaları da kopyalanacak:': 'Video files will be copied too:',
    'Birincilden Paket İste': 'Request Package from Primary',
    'Kütüphaneye alınan':
      'Added to library',
    'Aynı': 'Same',
    'Bu makinede aynı kimlikle farklı içerik var; yerel öğe korundu:': 'This machine has different content under the same ID; the local item was kept:',
    'Birincilinkini Kullan': 'Use the Primary\'s',
    'Paket parça parça, her parçanın özetiyle gelir; bağlantı koparsa kaldığı yerden sürer. Doğrulanmadan hiçbir şey yerine geçmez. Video dosyaları yalnız onaylarsanız kopyalanır ve birincilin sahnesi bu kopyalara eşlenir.':
      'The package arrives in chunks, each with its own checksum, and resumes where it stopped if the connection drops. Nothing is put in place before it is verified. Video files are copied only if you confirm, and the primary\'s scene is mapped to those copies.',
    'Bu makinedeki öğe birincilin sürümüyle değiştirilecek:': 'The item on this machine will be replaced by the primary\'s version:',
    'Birincilin sürümü kullanılıyor.': 'Using the primary\'s version.',
    'Değiştirilemedi.': 'Could not replace.',
    'Ayrı alanda': 'In the separate area',
    'Bu makinede yok; ayrı alanda tutuluyor ve birincilin kopyası çizilirken kullanılıyor:': 'Not on this machine; kept in a separate area and used while the primary\'s copy is rendering:',
    'Kütüphaneye Ekle': 'Add to Library',
    'Bu öğe bu makinenin kütüphanesine eklenecek:': 'This item will be added to this machine\'s library:',
    'Kütüphaneye eklendi.': 'Added to the library.',
    'Eklenemedi.': 'Could not add.',
    'İlk 40 öğe gösteriliyor.': 'Showing the first 40 items.',
    'El ile seçildi': 'Picked by hand',
    'Otomatik seçim': 'Auto-pick',
    'Otomatik seçimin denetimi birincilin görselleştirici penceresi açıkken çalışır; el ile seçilen preset sahne kopyasıyla her zaman denetlenir.': 'The auto-pick check runs while the primary\'s visualizer window is open; a preset picked by hand is always checked through the scene copy.',
    'Birincil yanıt vermiyor': 'The primary is not responding',
    'Otomatik devralma elle bırakıştan beri duraklatıldı: elle devralın ya da yeniden kurun': 'Auto takeover is paused since the manual hand-back: take over manually or re-arm it',
    'Otomatik devralma duraklatıldı (elle bırakıldı)': 'Auto takeover paused (handed back manually)',
    'Yetki el ile bırakıldı: birincil yeniden görülene dek otomatik devralma duraklatıldı.': 'Control was released by hand: auto takeover is paused until the primary is seen again.',
    'Otomatik Devralmayı Yeniden Kur': 'Re-arm Auto Takeover',
    'Birincil hâlâ yoksa yedek yetkiyi hemen kendiliğinden alır. Otomatik devralma yeniden kurulsun mu?': 'If the primary is still down, the backup takes control right away. Re-arm auto takeover?',
    'bu makinede zaten var': 'already on this machine',
    'İlk 50 öğe gösteriliyor.': 'Showing the first 50 items.',
    'Bu makineye kopyalanmış videolar': 'Videos copied to this machine',
    'Birincilin sahnesindeki videolar bu makinede yoksa boş görünür; "Birincilden Paket İste" ile "Video dosyalarını da kopyala"yı seçin.': 'Videos in the primary\'s scene show blank if they are not on this machine; use "Request Package from Primary" and tick "Also copy video files".',
    'Geri Yükle': 'Restore',
    'Yerel Gösteri Arşivleri': 'Local Show Archives',
    'Rol her kapatıldığında yerel gösteri burada arşivlenir. Geri yüklemeden önce şu anki gösteri de arşivlenir; işlem geri alınabilir.': 'Each time the role is turned off, the local show is archived here. The current show is archived before a restore, so it can be undone.',
    'Bu makinenin sahneleri, kayıtlı sahneleri, zaman çizelgesi ve Clip Deck\'i bu arşivdekilerle değiştirilecek. Şu anki gösteri önce arşivlenir.': 'This machine\'s scene, saved scenes, timeline and Clip Deck will be replaced with the ones in this archive. The current show is archived first.',
    'Gösteri arşivden geri yüklendi.': 'Show restored from the archive.',
    'Yerel gösteri arşivden geri yüklendi; birincilin kopyası çizilmeye devam ediyor.': 'Local show restored from the archive; the primary\'s copy is still being drawn.',
    'Geri yüklenemedi.': 'Could not restore.',
    'Görüntü birincilden farklı olabilir': 'The picture may differ from the primary',
    'Birincilden paket isteyin: eksik presetler ayrı alandan kullanılır, farklı olanlar listede tek tek seçilir.':
      'Request a package from the primary: missing presets are used from the separate area, and differing ones can be chosen one by one in the list.',
    'Yedeğe Gönder': 'Send to Backup',
    'Yedeğe gönderildi.': 'Sent to the backup.',
    'Gönderilemedi.': 'Could not send.',
    'Ayar': 'Setting',
    'Preset': 'Preset',
    'Video dosyası': 'Video file',
    'MilkDrop dokusu': 'MilkDrop texture',
    'Tam Yedek': 'Full Backup',
    'Yalnız Ayarlar': 'Settings Only',
    'Videoları Dahil Et': 'Include Videos',
    'Tam Yedek Al': 'Create Full Backup',
    'Tam Yedekten Geri Yükle': 'Restore from Full Backup',
    'Ayarları, sahneleri, renk şablonlarını ve sahnelerin kullandığı dosyaları (presetler, logolar, videolar, sözler, MilkDrop dokuları) tek dosyaya yazar. Gösteriden önce saklamak ya da kurulumu başka bir bilgisayara taşımak için bunu kullanın.': 'Writes the settings, scenes, color presets and the files the scenes use (presets, logos, videos, lyrics, MilkDrop textures) to one file. Use it to keep a copy before a show or to move your setup to another computer.',
    'Sahnelerde {n} video var, toplam {s}. Videosuz yedek küçük olur ama başka bir bilgisayarda o videolar eksik kalır.': 'The scenes use {n} videos, {s} in total. A backup without videos is smaller, but those videos will be missing on another computer.',
    'Sahnelerde video dosyası yok.': 'The scenes use no video files.',
    'Ses, görünüm, Dynamic Lighting, performans, logo, görsel nesneler ve video dışa aktarma ayarlarını JSON dosyasına kaydeder. Renk şablonlarınız, sahneleriniz ve kitaplık dosyaları bu dosyaya girmez ve içe aktarma sırasında korunur.': 'Saves the audio, appearance, Dynamic Lighting, performance, logo, visual object and video export settings to a JSON file. Your color presets, scenes and library files are not in this file and are kept when you import it.',
    'Bu dosya bir SoundVisualizer tam yedeği değil.': 'This file is not a SoundVisualizer full backup.',
    'Bu yedek daha yeni bir sürümle alınmış. Önce uygulamayı güncelleyin.': 'This backup was made with a newer version. Update the app first.',
    'Bu makine yedek rolündeyken geri yükleme yapılamaz. Önce Yedeklilik rolünü kapatın.': 'A backup cannot be restored while this machine has the backup role. Turn the Redundancy role off first.',
    'Başka bir yedekleme işi sürüyor.': 'Another backup job is running.',
    'Yedek dosyası yeniden seçilmeli.': 'Choose the backup file again.',
    'Logolar': 'Logos',
    'Sözler': 'Lyrics',
    'MilkDrop dokuları': 'MilkDrop textures',
    'Yazılıyor': 'Writing',
    'İşlem tamamlanamadı': 'The operation did not finish',
    'Tam yedek alınamadı': 'The full backup could not be created',
    '{s} sahne, {p} preset, {l} logo, {v} video, {y} söz, {t} doku · {b}': '{s} scenes, {p} presets, {l} logos, {v} videos, {y} lyrics, {t} textures · {b}',
    'Tam yedek kaydedildi.': 'Full backup saved.',
    '{n} video yedeğe alınmadı.': '{n} videos were left out of the backup.',
    'Yedek: {d}, sürüm {v}.': 'Backup: {d}, version {v}.',
    '{s} sahne, {c} renk şablonu, {p} preset, {l} logo, {v} video, {y} söz, {t} doku.': '{s} scenes, {c} color presets, {p} presets, {l} logos, {v} videos, {y} lyrics, {t} textures.',
    'Bu yedek yalnız şu bölümleri içeriyor: {b}. Yalnız bunlar yedektekiyle değişir, diğer ayarlarınız olduğu gibi kalır. Kitaplıklara yedekteki öğeler eklenir, yedekte olmayan öğeleriniz silinmez.': 'This backup only contains these sections: {b}. Only these are replaced with the ones in the backup; the rest of your settings stay as they are. The items in the backup are added to the libraries, and items that are not in the backup are not deleted.',
    'Ayarlarınız, sahneleriniz ve renk şablonlarınız yedektekiyle değiştirilir. Kitaplıklara yedekteki öğeler eklenir: aynı öğe varsa yedekteki geçerli olur, yedekte olmayan öğeleriniz silinmez.': 'Your settings, scenes and color presets are replaced with the ones in the backup. The items in the backup are added to the libraries: where the same item exists, the one in the backup wins, and items that are not in the backup are not deleted.',
    'Bu yedek videosuz alınmış: {n} video bu bilgisayarda yoksa sahnelerde eksik kalır.': 'This backup was made without videos: {n} videos will be missing from the scenes if they are not on this computer.',
    'Geri yüklenemedi': 'Could not restore',
    'Tam yedek geri yüklendi.': 'Full backup restored.',
    '{n} öğe okunamadı ve atlandı.': '{n} items could not be read and were skipped.',
    'Ayarları, sahneleri ve kullandıkları dosyaları tek dosyada saklayın ya da başka bir bilgisayara taşıyın.': 'Keep the settings, scenes and the files they use in one file, or move them to another computer.',
    'SoundVisualizer Yedeği': 'SoundVisualizer Backup',
    'Uygulama sürümü': 'Application version',
    'yedekte yok': 'missing on the backup',
    'farklı': 'different',
    'yalnız yedekte': 'only on the backup',
    // ---- Gösteri öncesi denetim (#545) ----
    'Gösteri Öncesi Denetim': 'Pre-show Check',
    'Kapılar açılmadan tek bakışta: ekranlar, ses, çıkışların kare hızı, sahnenin dosyaları, yedek ve disk.': 'One look before doors open: displays, audio, output frame rate, the scene\'s files, the backup and disk space.',
    'Düzen hazır': 'The rig is ready',
    'Düzen hazır, uyarılar var': 'The rig is ready, with warnings',
    'Düzen hazır değil': 'The rig is not ready',
    'Ekranlar, ses, çıkışların kare hızı, sahnenin dosyaları, yedek ve disk. Kare hızı ekran kartının payını gösterir: çıkış ekranın yenileme hızını (kare sınırı varsa onu) tutmuyorsa kart yetişmiyordur. Ayrıntısı olan satıra tıklayın.': 'Displays, audio, output frame rate, the scene\'s files, the backup and disk. Frame rate shows the graphics card\'s headroom: if an output does not hold the display\'s refresh rate (or the frame cap, if set), the card is not keeping up. Click a row with details to open it.',
    'Çıkış için seçili ekran bağlı değil': 'A display selected for output is not connected',
    'Ekranlar bağlı': 'Displays connected',
    'Açık çıkış penceresi yok': 'No output window is open',
    'Çıkışlar sessizlikte duraklatılmış': 'Outputs are paused in silence',
    'Bir çıkış hedef kare hızının altında': 'An output is below its target frame rate',
    'Çıkışlar hedef kare hızında': 'Outputs hold their target frame rate',
    'Ses yakalama beklemede: açık çıkış yok': 'Audio capture is idle: no output is open',
    'Ses gelmiyor: seçili aygıt yok ya da yakalama durdu': 'No audio: the selected device is missing or capture stopped',
    'Ses geliyor ama sessiz': 'Audio is arriving but silent',
    'Ses geliyor': 'Audio is arriving',
    'Canlı sahnenin başvurduğu dosyalar eksik': 'Files the live scene refers to are missing',
    'Kayıtlı sahnelerde eksik dosya var': 'Saved scenes refer to missing files',
    'Sahnenin dosyaları yerinde': 'The scene\'s files are in place',
    'Bir çıkış çizmiyor: pencere küçültülmüş, örtülü ya da gizli olabilir': 'An output is not drawing: its window may be minimised, covered or hidden',
    'Çıkışların kare hızı ölçülüyor': 'Measuring the outputs\' frame rate',
    'Windows bütün çıkış pencerelerini tek hızda çiziyor: birincil ekranın ve açık çıkışların en yavaşı': 'Windows draws every output window at one rate: the slowest of the primary display and the open outputs',
    'Hızı en yavaş çıkış belirliyor. Hızlı ekranların kendi hızında çizmesi için o ekrandaki çıkışı kapatın ya da daha hızlı bir ekrana taşıyın.': 'The slowest output sets the rate. For fast displays to draw at their own rate, close the output on that display or move it to a faster one.',
    'Hızı birincil ekran belirliyor. Daha yüksek kare hızı için hızlı ekranı Windows ekran ayarlarında ana ekran yapmayı deneyin.': 'The primary display sets the rate. For a higher frame rate, try making the fast display the main display in Windows display settings.',
    'Hızı belirleyen ekran': 'Display setting the rate',
    'ölçülüyor': 'measuring',
    'sessizlikte duraklatıldı': 'paused in silence',
    'çizmiyor': 'not drawing',
    'Ayrıntılar': 'Details',
    'Ayrıntıları Gizle': 'Hide Details',
    'Studio görselleştiricisi': 'Studio visualizer',
    'Studio arkaplanı': 'Studio background',
    'Katmanın preseti': 'Layer preset',
    'Logo değişim listesi': 'Logo swap list',
    'Canlı sahne': 'Live scene',
    'Dosya diskte var ama okunamıyor: içeriği bozuk ya da geçerli JSON değil.': 'The file is on disk but cannot be read: its content is damaged or not valid JSON.',
    'Preset bu bilgisayarda yok: silinmiş ya da başka bir bilgisayardan gelen sahnede kalmış.': 'The preset is not on this computer: it was deleted, or the scene came from another computer.',
    'Logo kitaplıkta yok: silinmiş ya da başka bir bilgisayardan gelen sahnede kalmış.': 'The logo is not in the library: it was deleted, or the scene came from another computer.',
    'Video dosyası bu yolda yok: taşınmış, silinmiş ya da başka bir diskte.': 'The video file is not at this path: it was moved, deleted or is on another drive.',
    'Dosyayı düzeltin ya da yerine yenisini kaydedin. Başvuruyu kaldırırsanız katman boş kalır.': 'Fix the file or save a new one in its place. If you remove the reference, the layer is left empty.',
    'Preseti içe aktarın ya da Studio\'da yeniden kaydedin. Başvuruyu kaldırırsanız katman boş kalır.': 'Import the preset or save it again in Studio. If you remove the reference, the layer is left empty.',
    'Logoyu kitaplığa yeniden ekleyip sahnede seçin ya da başvuruyu kaldırın.': 'Add the logo to the library again and pick it in the scene, or remove the reference.',
    'Dosya taşındıysa yeni yerini gösterin; bütün başvurular ona çevrilir.': 'If the file was moved, point to its new location; every reference is switched to it.',
    'Dosyayı Bul…': 'Locate File…',
    'Otomasyon yaz: çalarken şerit kaydırıcısının hareketi ses otomasyonuna kaydedilir': 'Write automation: while playing, moving the track fader is recorded into the volume automation',
    'Otomasyon yaz': 'Write automation',
    'Ses otomasyonu kaydedildi:': 'Volume automation recorded:',
    'Video ya da Çizelge Çalarken Canlı Girişi Kıs': 'Duck Live Input While Video or Timeline Plays',
    'Zaman çizelgesi, video klibi ya da sesi açık video katmanı çalarken mikrofon, sistem sesi ya da köprü gibi seçili kaynak görselleştiriciye kısılarak gider; görsel videonun sesine tepki verir. Yalnız çözümlemeyi etkiler, duyulan sese dokunmaz. Sistem sesi bu uygulamanın sesini zaten taşıyorsa kısma uygulanmaz.': 'While the timeline, a video clip or a video layer with sound plays, the selected source (microphone, system sound or bridge) reaches the visualizer turned down, so the picture reacts to the video\'s sound. Only the analysis is affected, not what you hear. No ducking is applied when the system sound already carries this app\'s sound.',
    'Kısma Miktarı': 'Duck Amount',
    'Geri Dönüş Süresi': 'Recovery Time',
    'Ayarlar için listeden tek şekil seçin; araçlar seçimin hepsine uygulanır.': 'Pick a single shape in the list to edit its settings; the tools apply to the whole selection.',
    'Ctrl ya da Shift ile birden çok şekil seçin. Ok tuşları kaydırır; Ctrl+C, Ctrl+V, Ctrl+D, Ctrl+G, Sil.': 'Select several shapes with Ctrl or Shift. Arrow keys nudge; Ctrl+C, Ctrl+V, Ctrl+D, Ctrl+G, Delete.',
    'Dikeyde eşit dağıt (en az 3)': 'Distribute vertically (at least 3)',
    'Yatayda eşit dağıt (en az 3)': 'Distribute horizontally (at least 3)',
    'Gradyan Açısı': 'Gradient Angle',
    'Grubu çöz (Ctrl+Shift+G)': 'Ungroup (Ctrl+Shift+G)',
    'Grupla (Ctrl+G)': 'Group (Ctrl+G)',
    'Grupta': 'Grouped',
    'Gölge Yumuşaklığı': 'Shadow Softness',
    'Güvenli alana göre': 'To the safe area',
    'Seçime göre': 'To the selection',
    'Kopyala (Ctrl+C)': 'Copy (Ctrl+C)',
    'Yapıştır (Ctrl+V)': 'Paste (Ctrl+V)',
    'Çoğalt (Ctrl+D)': 'Duplicate (Ctrl+D)',
    'Panoda şekil yok.': 'No shapes on the clipboard.',
    'Seçilenleri sil': 'Delete selected',
    'Seçili şekil:': 'Selected shapes:',
    'Seçili şekiller': 'Selected shapes',
    'Şekiller kopyalandı:': 'Shapes copied:',
    'Şekiller yapıştırıldı:': 'Shapes pasted:',
    'Lisansın video, yayın ve yedek makinede kullanıma izin verdiğinden emin olun.': 'Make sure the licence allows use in video, streaming and on a backup machine.',
    'Ses dosyası': 'Audio file',
    'Yazı tipi': 'Font',
    'Video klibi': 'Video clip',
    'Metin yazı tipi': 'Text font',
    'Çalan Parça yazı tipi': 'Now Playing font',
    'Ses dosyası bu yolda yok: taşınmış, silinmiş ya da başka bir diskte.': 'The audio file is not at this path: it was moved, deleted or is on another drive.',
    'İçe aktarılan yazı tipi bu bilgisayarın kitaplığında yok; metin yedek yazı tipiyle çiziliyor.': 'The imported font is not in this computer\'s library; the text is drawn with a fallback font.',
    'Dosya taşındıysa yeni yerini gösterin ya da klasörde aratın; bütün başvurular ona çevrilir.': 'If the file was moved, point to its new location or search a folder; every reference is switched to it.',
    'Yazı tipi dosyasını içe aktarın; bütün başvurular ona çevrilir.': 'Import the font file; every reference is switched to it.',
    'Bankadaki çizelge': 'Timeline in bank',
    'Bu ses dosyasının bütün başvuruları seçilen dosyaya çevrilecek:': 'Every reference to this audio file will be switched to the chosen file:',
    'Bu yazı tipi zaten kitaplıkta; yazı tipi seçicisinden seçin.': 'This font is already in the library; pick it in the font picker.',
    'Yazı Tipini İçe Aktar…': 'Import Font…',
    'Klasörde Ara…': 'Search Folder…',
    'Eksik video ve ses dosyalarını seçilen klasörde (alt klasörleriyle) adıyla ara ve bağla': 'Search the chosen folder (and its subfolders) for missing video and audio files by name and relink them',
    'Medya Raporu…': 'Media Report…',
    'Gösterinin kullandığı bütün dosyalar: durum, boyut, nerede; yeniden bağla ve tek klasörde topla': 'Every file the show uses: status, size, where; relink and collect into one folder',
    'Son yeniden bağlama geri alındı.': 'The last relink was undone.',
    'Geri alınacak değişiklik yok.': 'Nothing to undo.',
    'Eksik video ya da ses dosyası yok.': 'No video or audio files are missing.',
    'Seçilen klasörde eşleşen dosya bulunamadı.': 'No matching file was found in the chosen folder.',
    'Klasör çok büyük; daha dar bir klasör seçin.': 'The folder is very large; pick a narrower folder.',
    'Eksik dosyaların bu kadarı klasörde bulundu:': 'Missing files found in the folder:',
    'Bütün başvurular bulunan dosyalara çevrilsin mi?': 'Switch every reference to the files found?',
    'Bağla': 'Relink',
    'Dosyalar yeniden bağlandı:': 'Files relinked:',
    'Medya Raporu penceresinden geri alınabilir.': 'You can undo this from the Media Report window.',
    'eksik': 'missing',
    'Dosya sayısı:': 'Files:',
    'hepsi yerinde': 'all present',
    'kopyalanamayan': 'not copied',
    'Gösteri henüz bir video ya da ses dosyası kullanmıyor.': 'The show does not use any video or audio files yet.',
    'Bul…': 'Locate…',
    'Toplanacak dosya yok (eksik dosyalar kopyalanamaz).': 'There are no files to collect (missing files cannot be copied).',
    'Toplama iptal edildi; yarım kalan kopya silindi.': 'Collecting was cancelled; the partial copy was removed.',
    'Dosyalar klasöre kopyalandı:': 'Files copied to the folder:',
    'başvurular yeni yere çevrildi': 'references switched to the new location',
    'Başvuruları kopyalara çevir': 'Switch references to the copies',
    'Medya Raporu': 'Media Report',
    'Eksik dosyaları seçilen klasörde adıyla ara ve bağla': 'Search the chosen folder for missing files by name and relink them',
    'Son yeniden bağlamayı ya da toplamanın başvuru değişikliğini geri al': 'Undo the last relink, or the reference change made by collecting',
    'Topla…': 'Collect…',
    'Kullanılan bütün video ve ses dosyalarını seçilen klasöre kopyala': 'Copy every video and audio file in use to the chosen folder',
    'Yalnız gösterinin kullandığı dosyalar listelenir ve kopyalanır; kitaplık öğeleri (logo, yazı tipi, kitaplık videoları) uygulamanın klasöründe kalır. Çakışan adlar numaralanır, var olan dosyanın üzerine yazılmaz.': 'Only the files the show uses are listed and copied; library items (logos, fonts, library videos) stay in the app folder. Clashing names are numbered; existing files are never overwritten.',
    'Klasörde Göster': 'Show in Folder',
    'Klasörü Aç': 'Open Folder',
    'Başvuruyu Kaldır': 'Remove Reference',
    'Bu videonun bütün başvuruları seçilen dosyaya çevrilecek:': 'Every reference to this video will be switched to the chosen file:',
    'Bu başvuru bütün sahnelerden kaldırılacak:': 'This reference will be removed from every scene:',
    'Geçtiği yer sayısı:': 'Places where it is used:',
    'Canlı sahnede': 'In the live scene',
    'Yalnız kayıtlı sahnelerde': 'Only in saved scenes',
    'Çevir': 'Switch',
    'Başvurular güncellendi.': 'References updated.',
    'Başvuru kaldırıldı.': 'Reference removed.',
    'Değişecek başvuru bulunamadı.': 'No reference was found to change.',
    'Yedeklilik kapalı': 'Redundancy is off',
    'Yedeklilik ayarı eksik': 'Redundancy settings are incomplete',
    'Yedek bağlı değil': 'The backup is not connected',
    'Yedek bağlı, gösteriler farklı': 'Backup connected, the shows differ',
    'Yedek bağlı, gösteri karşılaştırması bekleniyor': 'Backup connected, waiting for the show comparison',
    'Yedek bağlı, gösteriler aynı': 'Backup connected, the shows match',
    'Yetki bu makinede (yedek)': 'This backup has control',
    'Birincile ulaşılamıyor': 'The primary cannot be reached',
    'Diskte yer az': 'Disk space is low',
    'Diskte yer var': 'Disk space is fine',
    'Yedeklilik · Yetkiyi Al': 'Redundancy · Take Over',
    'Yedeklilik · Yetkiyi Bırak': 'Redundancy · Release',
    'MIDI Denetleyici': 'MIDI Controller',
    'MIDI kumandanızın düğme ve faderlarını istediğiniz ayara bağlayın. Öğren düğmesine basıp denetleyiciyi oynatmanız yeterli.': 'Map the buttons and faders of your MIDI controller to any setting. Just press Learn and move the control.',
    'OSC': 'OSC',
    'OSC Girişi': 'OSC Input',
    'TouchOSC, Resolume, Ableton veya QLab gibi kaynaklardan gelen OSC mesajlarını ayarlara bağlayın.': 'Map OSC messages from sources such as TouchOSC, Resolume, Ableton, or QLab to settings.',
    'Studio — Kendi Görselleştiricin': 'Studio — Your Own Visualizer',
    'Hazır bir modu kendine göre değiştir ya da sıfırdan shader yaz. Shadertoy, ISF ve MilkDrop dosyaları içe aktarılabilir.': 'Tweak a built-in mode to your taste or write a shader from scratch. Shadertoy, ISF, and MilkDrop files can be imported.',
    'Sahne Üretici': 'Scene Generator',
    'Ruh halini yaz, uygulama sana uygun bir sahne kursun. Tamamen çevrimdışı çalışır.': 'Describe a mood and the application builds a matching scene. Runs entirely offline.',
    'Sese duyarlı ön efekt: barlar, dalga, çember, tünel, spektrogram ve daha fazlası.': 'Audio-reactive foreground effect: bars, wave, circle, tunnel, spectrogram, and more.',
    'Sese tepki veren akışkan fon, dalga katmanları, yıldız alanı ve daha fazlası.': 'An audio-reactive fluid backdrop, wave layers, starfield, and more.',

    // ---- Yeni görselleştirici modları ----

    // ---- Yeni arkaplanlar ----

    // ---- Segment grup başlıkları ----
    'Temel': 'Basic', 'Dalga Formu': 'Waveform', 'Dairesel': 'Radial',
    'Parçacık ve Olay': 'Particles & Events', 'Gelişmiş Motorlar': 'Advanced Engines',
    'Akışkan': 'Fluid', 'Geometrik': 'Geometric', 'Atmosfer': 'Atmosphere',

    // ---- Geri besleme ayarları ----
    'Dalga Biçimi': 'Wave Shape', 'Çift': 'Dual',

    // ---- Studio ----
    'yerleşik': 'built-in', 'shader': 'shader', 'varyasyon': 'variation',
    'Ad': 'Name', 'Açıklama': 'Description',
    'Preset adı': 'Preset name',
    'Sahnede Kullan': 'Use In Scene',
    'Henüz Studio preseti yok. Studio sekmesinden bir tane oluşturun.': 'No Studio preset yet. Create one from the Studio tab.',
    'Kodda mainImage(out vec4 fragColor, in vec2 fragCoord) bulunamadı.': 'mainImage(out vec4 fragColor, in vec2 fragCoord) was not found in the code.',
    'ISF gövdesinde void main() bulunamadı.': 'void main() was not found in the ISF body.',
    'Tanınmayan dosya biçimi (svpreset veya svpack bekleniyordu).': 'Unrecognized file format (svpreset or svpack expected).',
    'Dosya okunamadı.': 'The file could not be read.',

    // ---- Yayın çıkışı ----
    'Port': 'Port',
    'dinleniyor': 'listening',
    'Mobil Kumanda': 'Mobile Remote',
    'OBS → Kaynaklar → + → Tarayıcı (Browser).': 'OBS → Sources → + → Browser.',
    'Yayın sayfası yerel ağdaki tüm cihazlara açılacak. Adres, tahmin edilmesi güç bir jeton içerir ve jeton olmadan hiçbir istek kabul edilmez. Genel/paylaşımlı bir ağdaysanız (kafe, otel, konferans) açmayın.': 'The streaming page will be reachable by every device on your local network. The address contains a hard-to-guess token and no request is accepted without it. Do not enable this on a public or shared network (café, hotel, conference).',
    'Erişim Jetonu': 'Access Token',
    'Yeni jeton üretir; eski adresler geçersiz olur': 'Generates a new token; old addresses stop working',

    // ---- Söz bulma, tempo eşleme, kumanda, ekran koruyucu, kurtarma ----
    'Ayarların anlık kopyası uygulama veri klasöründeki recovery/ altına yazılır (son 5 kopya). Uygulama çöktükten sonra ayar dosyası okunamazsa en yeni sağlam kopya kendiliğinden geri yüklenir.': 'A snapshot of the settings is written to recovery/ in the app data folder (last 5 kept). If the settings file cannot be read after a crash, the newest healthy snapshot is restored automatically.',
    'Ayarların düzenli anlık kopyası; çökme sonrası bozuk ayar dosyası kendiliğinden geri gelir.': 'Regular settings snapshots; a corrupt settings file is restored automatically after a crash.',
    'Boşta Ekran Koruyucu': 'Idle Screensaver',
    'Oturum Kurtarma': 'Session Recovery',
    'Bu ortamda Gamepad API kullanılamıyor.': 'The Gamepad API is not available here.',
    'Dosyaya Gömülü Sözler': 'Embedded Lyrics',
    'Her satıra öbür kopyanın uzaktan kumanda adresini (jetonuyla) yapıştırın. Bu kopyanın kumandasından gelen her komut onlara da gider; böylece tek telefon birden çok kopyayı (başka makinedekiler dahil) birlikte sürer. Yayın sunucusu ve kumanda açık olmalı. Döngü olmaz: aktarılan komut bir daha aktarılmaz.': 'Paste the other instances\' remote control addresses (with token), one per line. Every command from this instance\'s remote is forwarded to them, so one phone drives several instances (including on other machines). The stream server and remote must be enabled. No loops: a forwarded command is never forwarded again.',
    'Kopya Aralığı (sn)': 'Snapshot Interval (s)',
    'Kumanda bulunamadı (bir düğmeye basın)': 'No gamepad found (press a button)',
    'Modülasyon saatinin temposunu Ableton Link ağından ya da bir MIDI saatinden alın.': 'Take the modulation clock tempo from an Ableton Link session or a MIDI clock.',
    // Art-Net (DMX) girişi ve MIDI zaman kodu (MTC)
    'Art-Net Girişi': 'Art-Net Input',
    'Işık masasından gelen DMX kanallarıyla sahneleri, faderları ve karartmayı sürün.': 'Drive scenes, faders and blackout with DMX channels from a lighting console.',
    'Art-Net çıkışıyla aynı evren: kapalı': 'Same universe as the Art-Net output: off',
    'Dinleme Adresi': 'Listen Address',
    'Yalnız bu bilgisayar (127.0.0.1)': 'This computer only (127.0.0.1)',
    'Tüm ağ arayüzleri (0.0.0.0)': 'All network interfaces (0.0.0.0)',
    'Son kanal': 'Last channel',
    'DMX kanalı': 'DMX channel',
    'Işık masasının gönderdiği DMX kanallarını ayarlara ve eylemlere bağlar (0–255 → hedef aralığı; eylemler yarının üstüne çıkınca tetiklenir). Varsayılan yalnız bu bilgisayarı dinler; ağdaki bir masa için Tüm ağ arayüzleri seçin. Art-Net çıkışıyla aynı evren seçilemez.': 'Binds DMX channels sent by a lighting console to settings and actions (0–255 → the target range; actions fire when the value rises above half). By default only this computer is listened to; choose All network interfaces for a console on the network. The Art-Net output\'s universe cannot be used.',
    'MIDI Zaman Kodu (MTC)': 'MIDI Time Code (MTC)',
    'Zaman Çizelgesini bir DAW ya da şov denetleyicisinin MIDI zaman koduna kilitleyin.': 'Lock the Timeline to MIDI time code from a DAW or show controller.',
    'Başlangıç Ofseti (sn)': 'Start Offset (s)',
    'Zaman Kodu': 'Time Code',
    'durdu': 'stopped',
    'DAW ya da şov denetleyicisi MTC gönderirken Zaman Çizelgesi aynı konumda oynar, durunca durur, atlayınca atlar. Çizelge zamanı = zaman kodu − ofset (ör. 01:00:00:00 başlayan bir şov için 3600). 24, 25, 29.97 drop-frame ve 30 fps desteklenir.': 'While a DAW or show controller sends MTC, the Timeline plays at the same position, stops when it stops and jumps when it jumps. Timeline time = time code − offset (e.g. 3600 for a show starting at 01:00:00:00). 24, 25, 29.97 drop-frame and 30 fps are supported.',
    'Otomatik Kurtarma Kopyası': 'Automatic Recovery Snapshot',
    'Otomatik Söz Bulma': 'Automatic Lyrics Lookup',
    'Oyun Kumandası': 'Gamepad',
    'Oyun Kumandası Etkin': 'Gamepad Enabled',
    'Saat Aygıtı': 'Clock Device',
    'Saati Göster': 'Show Clock',
    'Sağlayıcı Ekle': 'Add Provider',
    'LRCLIB Ekle': 'Add LRCLIB',
    'LRCLIB hazır şablonunu ekle (isteğe bağlı)': 'Add the optional LRCLIB preset',
    'LRCLIB zaten listede.': 'LRCLIB is already in the list.',
    'LRCLIB eklendi.': 'LRCLIB added.',
    'Sağlayıcı Zaman Aşımı (ms)': 'Provider Timeout (ms)',
    'Sağlayıcı yok: hiçbir ağ isteği yapılmaz.': 'No providers: no network requests are made.',
    'Söz Önbelleğini Temizle': 'Clear Lyrics Cache',
    'Söz önbelleği temizlendi.': 'Lyrics cache cleared.',
    'Ses bu süre boyunca kesik kalınca çıkış kararır, saat ve yazı ekranda yavaşça gezinir (projeksiyon ve LED duvarlarda iz kalmasın). Ses gelince hemen çıkar. Tüm sistemlerde çalışır.': 'When audio stays silent this long the output dims and a clock and text drift slowly across the screen (prevents burn-in on projectors and LED walls). It exits as soon as audio returns. Works on all systems.',
    'Ses uzun süre kesilince çıkışı karartır ve gezinen bir saat gösterir.': 'Dims the output and shows a drifting clock after a long silence.',
    'Söz saati yok: parçayı çalın ya da zaman çizelgesini başlatın.': 'No lyrics clock: play the track or start the timeline.',
    'Sözleri Otomatik Bul': 'Find Lyrics Automatically',
    'Sözlerin JSON yolu (ör. data.lyrics)': 'JSON path to the lyrics (e.g. data.lyrics)',
    'Sıra: şarkının yanındaki .lrc/.srt → dosyaya gömülü sözler (ID3 USLT/SYLT, Vorbis LYRICS, MP4 lyr) → önbellek → sağlayıcılar (yukarıdan aşağı). Adreste {artist}, {title}, {album} ve {duration} kullanılabilir. Sağlayıcı hatası çalmayı asla durdurmaz; sağlayıcı yoksa ağa çıkılmaz. LRCLIB hazır isteğe bağlı bir şablondur; zorunlu değildir.': 'Order: .lrc/.srt next to the track → embedded lyrics (ID3 USLT/SYLT, Vorbis LYRICS, MP4 lyr) → cache → providers (top to bottom). The address can use {artist}, {title}, {album} and {duration}. A provider error never stops playback; with no providers nothing goes to the network. LRCLIB is a ready-made optional template; it is not required.',
    'Tek uzaktan kumandayla birden çok SoundVisualizer kopyasını birlikte sürün.': 'Drive several SoundVisualizer instances with one remote.',
    'Tempo Eşleme': 'Tempo Sync',
    'Tempo Kaynağı': 'Tempo Source',
    'Gelen Tempo': 'Incoming Tempo',
    'Kapalı (ses analizi)': 'Off (audio analysis)',
    'MIDI Saati': 'MIDI Clock',
    'MIDI Saati Gönder': 'Send MIDI Clock',
    'Saat Çıkışı': 'Clock Output',
    'Otomatik (bütün çıkışlar)': 'Automatic (all outputs)',
    'Modülasyon temposunu MIDI saati olarak yollar: çeyrek nota başına 24 darbe, başlat ve durdur. BPM 0 ise iç saat 120 kabul edilir. Varsayılan kapalıdır. Dinlenen aygıt otomatik çıkışta dışarıda bırakılır.': 'Sends the modulation tempo as MIDI clock: 24 pulses per quarter note, plus start and stop. A BPM of 0 uses the internal clock of 120. Off by default. The device being listened to is left out of the automatic output.',
    'Link eşi bekleniyor…': 'Waiting for a Link peer…',
    'Saat bekleniyor…': 'Waiting for clock…',
    'eş': 'peers',
    'Link oturumu yalnızca dinlenir: ağdaki Ableton Live, Traktor ya da Rekordbox temposu modülasyon saatine yazılır; uygulama tempo yayınlamaz. Tüm sistemlerde çalışır; güvenlik duvarı UDP 20808 çok noktaya yayını engellememeli.': 'The Link session is only listened to: the tempo of Ableton Live, Traktor or Rekordbox on the network is written to the modulation clock; the app does not publish a tempo. Works on all systems; the firewall must not block UDP 20808 multicast.',
    'Dış kaynak seçilince modülasyon saatinin BPM değeri ondan gelir. MIDI saati Web MIDI ile okunur (Windows, macOS ve Linux).': 'With an external source the modulation clock BPM comes from it. MIDI clock is read through Web MIDI (Windows, macOS and Linux).',
    'Xbox, PlayStation ve genel USB/Bluetooth kumandalar çalışır (Windows, macOS, Linux). Kumanda yalnızca uygulama pencerelerinden biri öndeyken okunur; bu Chromium sınırıdır.': 'Xbox, PlayStation and generic USB/Bluetooth gamepads work (Windows, macOS, Linux). The gamepad is only read while one of the app windows is focused; this is a Chromium limit.',
    'Xbox, PlayStation ya da genel bir oyun kumandasının düğme ve çubuklarını ayarlara ve eylemlere bağlayın.': 'Map the buttons and sticks of an Xbox, PlayStation or generic gamepad to settings and actions.',
    'Yandaki .lrc / .srt Dosyası': 'Sidecar .lrc / .srt File',
    'Yerel Önbellek': 'Local Cache',
    'bağlı değil': 'not connected',
    'kumanda bağlı': 'gamepad(s) connected',
    'Çalan şarkının sözlerini yandaki dosyadan, dosyanın etiketlerinden ya da tanımladığınız sağlayıcılardan bulun.': 'Find the playing track\'s lyrics from a sidecar file, the file\'s tags or providers you define.',
    'Çoklu Kopya Kumandası': 'Multi-Instance Remote',
    'Telefon Bağlantısı': 'Phone Link',
    'Telefon uygulamasıyla bu bilgisayarı yönetin: sahneler, katmanlar, zaman çizelgesi ve canlı denetim.': 'Run this computer from the phone app: scenes, layers, timeline and live control.',
    'İzle': 'View',
    'Telefon': 'Phone',
    'Doğrulama sayısı': 'Verification number',
    'Telefondaki sayıyla karşılaştırın. Farklıysa reddedin: ağda araya giren biri olabilir. Onaylanan telefon tam erişimle başlar, aşağıdaki listeden değiştirebilirsiniz.': 'Compare it with the number on the phone. If they differ, reject it: someone on the network may be in between. An approved phone starts with full access; you can change that in the list below.',
    'Yeni telefon bağlanmak istiyor': 'A new phone wants to connect',
    'Reddet': 'Reject',
    'Aynı, onayla': 'They match, approve',
    'Cihazı unut': 'Forget device',
    'bu telefon yeniden bağlanmak için baştan eşleşmek zorunda kalır.': 'this phone will have to pair again from scratch to reconnect.',
    'Unut': 'Forget',
    'az önce': 'just now',
    '{n} dk önce': '{n} min ago',
    '{n} sa önce': '{n} h ago',
    '{n} gün önce': '{n} days ago',
    'Telefon Ekle': 'Add Phone',
    'Telefonda: Ayarlar → PC\'ye Bağlan. Eşleşme için QR ya da kod gösterilir.': 'On the phone: Settings → Connect to PC. A QR code or a code is shown for pairing.',
    'Eşleşme QR kodu': 'Pairing QR code',
    '{s} sn sonra yenilenir · tek kullanımlık': 'Renews in {s} s · single use',
    'Telefonda: Ayarlar → PC\'ye Bağlan → QR. Okunmazsa adres ve kodla bağlanın:': "On the phone: Settings → Connect to PC → QR. If it won't scan, connect with the address and code:",
    'Ağ adresi bulunamadı': 'No network address found',
    'Yeni Kod': 'New Code',
    'Henüz eşleşmiş telefon yok.': 'No paired phones yet.',
    'Erişim': 'Access',
    'Çevrimdışı': 'Offline',
    'Kapalı. Ağdan bağlantı kabul edilmez.': 'Off. No connections are accepted from the network.',
    'bağlantı noktası kullanımda': 'port in use',
    '{n} telefon bağlı': '{n} phones connected',
    'Açılıyor…': 'Starting…',
    'Eşleşmiş cihazlar': 'Paired devices',
    'Hepsini Unut': 'Forget All',
    'Bütün telefonlar': 'All phones',
    'Ağda Görünür Ol': 'Visible on the Network',
    'Bağlantı açıkken telefon aynı ağdan bu bilgisayarı yönetebilir. Trafik şifrelidir; yayın sayfaları ve dosyalar bu yüzden ağa açılmaz. Windows ilk açılışta güvenlik duvarı izni sorar: "Özel ağlar"ı seçin. Misafir ağlarında cihazlar birbirini görmeyebilir.': 'While the link is on, a phone on the same network can run this computer. The traffic is encrypted, and the stream pages and files are not opened to the network for it. Windows asks for firewall permission the first time: choose "Private networks". On guest networks devices may not see each other.',
    'Bu sistemde anahtar koruması yok: telefon anahtarları uygulama klasöründe korumasız durur.': 'This system has no key protection: phone keys are stored unprotected in the app folder.',
    'Bağlantı anahtarları okunamadı (sistemin anahtar koruması şu an kullanılamıyor olabilir). Dosyaya dokunulmadı; eşleşmiş telefonlar korunuyor. Uygulamayı yeniden başlatmayı deneyin. Sorun sürerse anahtarları yeniden kurun: bütün telefonlar baştan eşleşir.': 'The link keys could not be read (the system key protection may be unavailable right now). The file was left untouched and paired phones are kept. Try restarting the app. If it persists, rebuild the keys: every phone has to pair again.',
    'Anahtarları Yeniden Kur': 'Rebuild Keys',
    'Telefondan eklendi': 'Added from the phone',
    'Telefon bağlı': 'Phone connected',
    'ses telefondan': 'audio from the phone',
    'Telefondan Yapılan Değişiklikleri Bildir': 'Notify Me of Changes Made from the Phone',
    'Görüntü Gecikmesi': 'Video Delay',
    'Telefon sesi düzeyi': 'Phone audio level',
    'Kayıpsız aktarım': 'Lossless transfer',
    'Gecikme ile eşitle': 'Match the delay',
    'Kayıpsız aktarım paket atmaz. Gecikme biraz artar; kapalıyken hızlı yol durur.': 'Lossless transfer does not drop packets. The delay grows a little; off keeps the fast path.',
    'PC Hoparlöründen de Çal': 'Also Play on the PC Speakers',
    'Basma gücü': 'Velocity',
    'Geri Oynat': 'Play in Reverse',
    'Kare Gecikmesi': 'Frame Delay',
    'Yazı Yolu': 'Text Path',
    'Düz Satır': 'Straight Line',
    'Yay': 'Arc',
    'Yay Açıklığı': 'Arc Spread',
    'Dalga Yüksekliği': 'Wave Height',
    'Yolda Dönüş': 'Spin Along Path',
    'Sırala': 'Sort',
    'Liste sırası': 'List order',
    'Son kullanılan': 'Recently used',
    'Değiştirme Ölçüsü': 'Change Amount',
    'Sahneyi Değiştir': 'Change the Scene',
    'Şu anki sahnenin ayarlarını seçilen ölçüde rastgele oynatır': 'Randomly moves the current scene\'s settings by the chosen amount',
    'Değiştirilecek bir ayar bulunamadı.': 'No setting was found to change.',
    'Arkaplan, görselleştirici, geri besleme ve 3B ayarları aralıkları içinde oynar; renklerin tonu birlikte döner. Mod türü, ses, yazı, logo ve çıkış ayarları değişmez.': 'Background, visualizer, feedback and 3D settings move within their ranges; the colors turn together. The mode type, audio, text, logo and output settings stay.',
    'Notanın basma gücü (hız) değeri belirler; kapalıyken basılı = en yüksek, bırakılmış = en düşük.': 'The note\'s velocity sets the value; when off, pressed = maximum, released = minimum.',
    'Telefon ayarları değiştirdi.': 'The phone changed the settings.',
    'Ses telefondan': 'Audio from the phone',
    'Telefon sessiz: yerel giriş kullanılıyor': 'Phone is quiet: using the local input',
    'Telefondan ses bekleniyor': 'Waiting for audio from the phone',
    'Ses telefondan geliyor': 'Audio is coming from the phone',
    'Telefonun Sesi': 'Phone Audio',
    'Telefonun Sesini Ses Girişi Yap': 'Use the Phone\'s Audio as Input',
    'Hangi telefon': 'Which phone',
    'Gönderen herhangi bir telefon': 'Any phone that sends',
    'Telefon Susunca Yerel Girişe Dön': 'Fall Back to the Local Input When the Phone Is Quiet',
    'Ses kaynağı yok (sessiz)': 'No audio source (silent)',
    'Örnek ses (demo)': 'Sample audio (demo)',
    'Ses girişi telefonda: buradaki kaynaklar yalnız telefon susunca kullanılır. Kapatmak için Ayarlar → Telefon Bağlantısı ya da telefonda Ses → PC\'ye gönder.': 'Audio input is the phone: these sources are used only when the phone goes quiet. Turn it off in Settings → Phone Link or on the phone in Audio → Send to PC.',
    'Ses girişi telefonda: buradaki kaynaklar kullanılmıyor. Kapatmak için Ayarlar → Telefon Bağlantısı ya da telefonda Ses → PC\'ye gönder.': 'Audio input is the phone: these sources are not used. Turn it off in Settings → Phone Link or on the phone in Audio → Send to PC.',
    'Telefonda Ses → "PC\'ye gönder" açılınca telefonun sesi (mikrofon, telefonda çalan müzik ya da uygulama içi çalar) bu bilgisayarın ses girişi olur. Görüntü, ışık ve tempo bu sese tepki verir.': 'When Audio → "Send to PC" is on in the phone, the phone\'s audio (microphone, music playing on the phone or the in-app player) becomes this computer\'s audio input. Visuals, lighting and tempo react to it.',
    'Öbür Kopyalar': 'Other Instances',
    'Önceki oturum beklenmedik biçimde kapandı. Ayarlar sağlam, olduğu gibi açıldı.': 'The previous session ended unexpectedly. Settings were intact and loaded as-is.',
    'Önceki oturum beklenmedik biçimde kapandı. Ayar dosyası okunamadı, varsayılan ayarlarla açıldı.': 'The previous session ended unexpectedly. The settings file could not be read, so the app opened with default settings.',
    'Önceki oturum beklenmedik biçimde kapandı; ayarlar son kurtarma kopyasından geri yüklendi.': 'The previous session ended unexpectedly; settings were restored from the latest recovery snapshot.',
    'ör. Birazdan başlıyoruz': 'e.g. Starting soon',
    'Bekleme (sn)': 'Wait (s)',
    'Ham LRC': 'Raw LRC',
    'Karaoke Dolumu': 'Karaoke Fill',
    'Kelime Kelime': 'Word by Word',
    'Kelime İçinde Akan': 'Flowing Within Word',
    'Uzatılan Heceyi Esnet': 'Stretch Held Syllables',
    'Esneme Eşiği': 'Stretch Threshold',
    'Esneme Miktarı': 'Stretch Amount',
    'Seçili satırları (seçim yoksa tümünü) 0,1 sn öne al': 'Move the selected lines (all if none selected) 0.1 s earlier',
    'Seçili satırları (seçim yoksa tümünü) 0,1 sn geri al': 'Move the selected lines (all if none selected) 0.1 s later',
    'Seçili satırları 1 sn öne al': 'Move the selected lines 1 s earlier',
    'Seçili satırları 1 sn geri al': 'Move the selected lines 1 s later',
    'Satıra Zaman Bas': 'Stamp Line Time',
    'Kelime Zamanı Bas': 'Stamp Word Time',
    'İmlecin satırına o anki söz saatini yazar ve alt satıra geçer (Alt+Enter)': 'Writes the current lyrics clock on the caret line and moves to the next line (Alt+Enter)',
    'İmlece <..> kelime zamanı ekler; kelimeden hemen sonra basılırsa kelimenin bitişi olur (Alt+.)': 'Inserts a <..> word time at the caret; right after a word it becomes the word\'s end (Alt+.)',
    'Sözü Otomatik Bul': 'Find Lyrics Automatically',

    // Söz düzenleyici kaydırma düğmeleri (eksi işareti U+2212)
    '−0.1 sn': '−0.1 s',
    '+0.1 sn': '+0.1 s',
    '−1 sn': '−1 s',
    '+1 sn': '+1 s',
    // ---- Kontrol yüzeyleri ----
    'MIDI Etkin': 'MIDI Enabled', 'OSC Etkin': 'OSC Enabled', 'OSC Girişi Etkin': 'OSC Input Enabled',
    'Aygıt': 'Device', 'Tüm MIDI aygıtları': 'All MIDI devices',
    'MIDI girişi bulundu': 'MIDI input(s) found', 'MIDI girişi bulunamadı': 'No MIDI input found',
    'Bu ortamda Web MIDI kullanılamıyor.': 'Web MIDI is unavailable in this environment.',
    'sinyal bekleniyor…': 'waiting for a signal…', 'mesaj bekleniyor…': 'waiting for a message…',
    'UDP Portu': 'UDP Port',
    // MIDI çıkışı / LED geri bildirimi ve hazır denetleyici haritaları
    'Önce tek bir uygun MIDI/User girişi seçin.': 'Select one suitable MIDI/User input first.',
    'Tek bir uygun MIDI/User çıkışı seçin.': 'Select one suitable MIDI/User output.',
    'Korg CC sahnesini Kontrol Editor ile ayarlayın; sahneye yazılmaz.': 'Configure the Korg CC scene in Kontrol Editor; the app does not write its scene.',
    'Kip komutu yollandı; aygıt onayı veya gerçek donanım testi değildir.': 'Mode command sent; this is not a device acknowledgement or a real-hardware test.',
    'MIDI çıkışına yazılamadı.': 'Could not write to the MIDI output.',
    'SysEx izni verilmedi; aygıt kipi değiştirilmedi.': 'SysEx permission was not granted; the device mode was not changed.',
    'Denetleyiciyi Hazırla': 'Prepare Controller',
    'Normal Kipe Dön': 'Return to Normal Mode',
    'Yalnız seçili aygıtın geçici kipini değiştirir; sahne veya kalıcı ayar yazmaz.': 'Changes only the selected device temporary mode; no scene or persistent settings are written.',
    'Launchpad/Push: Live; APC: Generic. Önceki özel kip geri yüklenmez.': 'Launchpad/Push: Live; APC: Generic. Does not restore a previous custom mode.',
    'LED Geri Bildirimi (MIDI Çıkışı)': 'LED Feedback (MIDI Output)',
    'Değerleri Denetleyiciye Geri Yolla': 'Send Values Back to the Controller',
    'MIDI Çıkışı': 'MIDI Output',
    'Girişle aynı adlı aygıt': 'Device with the same name as the input',
    'Genel eşlemeler CC/nota olarak geri yollanır. Hazır haritalar yalnız belgelenmiş LED ve halkaları sürer; renkler aygıtın paletine göredir. Yalnız değişen değer yollanır.': 'Generic mappings send CC/note feedback. Built-in maps drive only documented LEDs and rings; colors follow the device palette. Only changed values are sent.',
    'Hazır Denetleyici Haritası': 'Built-in Controller Map',
    'Haritayı Uygula': 'Apply Map',
    'eşleme eklendi': 'mappings added',
    'zaten vardı': 'already existed',
    'Tanınan aygıt': 'Recognized device',
    'Harita mevcut eşlemelere eklenir. Launchpad için MIDI, Push 2 için User portunu seçin. Hazırlama düğmesi Programmer/User kipine geçirir (APC: Alternate Ableton). Normal kipe dönüş ayrı düğmedir; otomatik kip değişmez. Korg CC sahnesi kanal 1, fader 0–7, düğüm 16–23, Solo 32–39, Play/Stop 41/42, Marker 61/62, Track 58/59 olmalı; düğmeler anlık 0/127, LED Mode = External. Bunlar fabrika ayarı varsayımı değildir.': 'The map is added to existing mappings. Select the MIDI port for Launchpad and the User port for Push 2. Prepare switches to Programmer/User mode (APC: Alternate Ableton). Returning to normal mode is a separate button; modes never change automatically. Korg CC scene: channel 1; faders 0–7, knobs 16–23, Solo 32–39, Play/Stop 41/42, Marker 61/62, Track 58/59; momentary buttons 0/127, LED Mode = External. These are required assignments, not assumed factory defaults.',
    // OSC çıkışı (#437)
    'OSC Çıkışı': 'OSC Output', 'OSC Çıkışı Etkin': 'OSC Output Enabled',
    'Ses seviyelerini, davul vuruşlarını, tempoyu ve sahne değişimlerini OSC ile başka yazılımlara gönderin: Resolume, TouchDesigner, Max veya bir ışık masası.':
      'Send audio levels, drum hits, tempo and scene changes over OSC to other software: Resolume, TouchDesigner, Max or a lighting desk.',
    'Hedef Port': 'Target Port', 'Seviye Gönderim Hızı (Hz)': 'Level Send Rate (Hz)', 'Adres Öneki': 'Address Prefix',
    'Ses Seviyeleri': 'Audio Levels', 'Davul Vuruşları': 'Drum Hits',
    'Tempo ve Vuruş Saati': 'Tempo and Beat Clock', 'Sahne ve Mod Değişimleri': 'Scene and Mode Changes',
    'Gönderiliyor': 'Sending',
    'Adres bir IPv4, IPv6 ya da ana bilgisayar adı olmalı.': 'The address must be an IPv4 address, an IPv6 address or a host name.',
    'Hız 1–30 arasında bir tam sayı olmalı.': 'The rate must be a whole number from 1 to 30.',
    'Gecikme -2000 ile 2000 ms arasında bir tam sayı olmalı.': 'Latency must be a whole number of milliseconds from -2000 to 2000.',
    'Önek /cayadev gibi olmalı: en çok dört parça, harf, rakam, - ve _.': 'The prefix must look like /cayadev: up to four parts of letters, digits, - and _.',
    'Saat Gecikmesi (ms)': 'Clock Latency (ms)',
    'OSCQuery Portu': 'OSCQuery Port',
    'mDNS': 'mDNS', 'duyuru gidiyor': 'announcing', 'mDNS yok': 'no mDNS',
    'OSCQuery seçilen portta bu makinenin localhost adresine ulaşamıyor. Servis boş bir porta geçti; buradaki port kullanılan porttur.':
      'OSCQuery cannot reach localhost on the selected port. The service moved to a free port; the port shown here is the one in use.',
    'Ana Opaklık': 'Master Opacity',
    'Sabit adres ağacı README dosyasında. Öğrenme duruyor. Çıkışla aynı önek. Paket bütün olarak uygulanır. Gelecek zaman etiketi en çok 30 saniye bekler. OSCQuery HTTP ve mDNS ile duyurulur.':
      'The fixed address tree is in the README. Learn mode stays. It uses the same prefix as output. A packet is applied as a whole. A future time tag waits at most 30 seconds. OSCQuery is served over HTTP and announced with mDNS.',
    'Ek Hedefler': 'Extra Targets',
    'Çözümleme ve Tayf': 'Analysis and Spectrum',
    'Hedef bu bilgisayarın OSC girişi; geri besleme olmasın diye gönderilmiyor. Portu değiştirin.':
      'The target is this computer\'s OSC input, so nothing is sent, to avoid a feedback loop. Change the port.',
    'Seviye, bas, mid ve tiz tek pakette gider. Vuruştan sonra 0 gelir. Saat: BPM, faz (0..1), ölçü fazı, ölçü başı, çalıyor ya da durdu. Ayrıntılı adres ağacı README dosyasında.':
      'Level, bass, mid and treble travel in one packet. A hit is followed by 0. Clock: BPM, phase (0..1), bar phase, downbeat, playing or stopped. The address tree is in the README.',
    'Ek hedefler satır satır: 10.0.0.8:9001 ya da [::1]:9001. Pozitif gecikme saati geri alır; hoparlör geç kalıyorsa ışık onu bekler.':
      'Extra targets, one per line: 10.0.0.8:9001 or [::1]:9001. A positive latency delays the clock, so lights wait for a late speaker.',
    'Seviye, tayf ve vuruşları açık bir çıkış ölçer: ekran, yüzen pencere ya da Spout/Syphon. Yalnız panel açıkken saat ve gösteri durumu gider.':
      'Levels, the spectrum and hits are measured by an open output: a screen, the floating window or Spout/Syphon. With only the panel open, the clock and show state still go out.',
    'OSC gönderen uygulamayı bu bilgisayarın IP adresine ve yukarıdaki porta yöneltin. 0..1 arası değerler doğrudan, 0..127 arası değerler otomatik ölçeklenerek kullanılır.': 'Point the OSC sender at this computer\'s IP address and the port above. Values between 0 and 1 are used directly; values up to 127 are scaled automatically.',
    'Henüz eşleme yok. “Eşleme Ekle” ile başlayın.': 'No mappings yet. Start with "Add Mapping".',
    'Eşleme Ekle': 'Add Mapping', 'Eşlemeyi kaldır': 'Remove mapping',
    'Dinleniyor…': 'Listening…',
    'Bas, sonra denetleyicideki düğmeyi oynat': 'Press this, then move the control on your device',
    'Bas, sonra OSC mesajını gönder': 'Press this, then send the OSC message',

    // ---- Medya katmanı ----
    'Kameranızı veya bir video dosyasını sahneye katman olarak koyar. Kaleydoskop, renk kayması ve sese bağlı yakınlaşma uygulanabilir; Studio shader\'larında sv_media (iChannel3) olarak da okunur.': 'Places your camera or a video file into the scene as a layer. Kaleidoscope, hue shift, and audio-driven zoom can be applied; Studio shaders can also read it as sv_media (iChannel3).',
    'Kamera': 'Camera', 'Varsayılan kamera': 'Default camera', 'Kameraları Yenile': 'Refresh Cameras',
    'Bu katmanın kamerasıdır. İkinci bir medya katmanı başka bir kamerayı aynı anda açar. OBS yayın katmanı kamerayı tarayıcıdan açmaz; görüntü bu uygulamadan gider. Adlar, kameraya izin verilince dolar.':
      'This is this layer\'s camera. A second media layer opens another camera at the same time. The OBS web layer does not open a browser camera; the picture comes from this application. Names fill in after permission is granted.',
    'Video Dosyası': 'Video File', 'Video Seç': 'Choose Video',
    'Ekran Kaynağı': 'Screen Source',
    'Ekran seçin': 'Choose a screen',
    'Açık ekran yok': 'No screen is open',
    'Kayıtlı ekran': 'Saved screen',
    'Ekranları Yenile': 'Refresh Screens',
    'Bir ekran veya pencere seçin.': 'Choose a screen or a window.',
    'Seçilen ekran veya pencere bu katmana çizilir. Görüntü çıkışa, önizlemeye ve bağlı bir yayın sayfasına (OBS) gider. Düşük yenileme hızı yakalama yükünü azaltır. Wayland oturumunda bir X11 ekranı gerekir.':
      'The chosen screen or window is drawn on this layer. The picture goes to the output, the preview and a connected stream page (OBS). A lower refresh rate reduces the capture load. A Wayland session needs an X11 display.',
    'Yenileme Hızı': 'Refresh Rate',
    'Varsayılan (30 fps)': 'Default (30 fps)',
    'Ekran görüntüsü uygulamadan bekleniyor.': 'Waiting for the screen picture from the application.',
    'Bu oturum Wayland ve X11 ekranı yok. Ekran yakalama yalnız X11 ekranında çalışır.':
      'This session is Wayland and there is no X11 display. Screen capture only works on an X11 display.',
    'Ekran kaydı izni verilmedi. Sistem ayarlarından izin verin.':
      'Screen recording permission was denied. Allow it in system settings.',
    'Bu ortamda ekran yakalama çalışmıyor.': 'Screen capture does not work in this environment.',
    'seçildi': 'selected', 'seçilmedi': 'not selected', 'Döngüde Oynat': 'Loop Playback',
    'Sığdırma': 'Fit', 'Doldur': 'Cover', 'Sığdır': 'Contain', 'Ger': 'Stretch',
    'Çarpma': 'Multiply', 'Aynala': 'Mirror',
    'Kaleydoskop Dilimi': 'Kaleidoscope Slices',
    'Renk Anahtarı': 'Color Key',
    'Seçilen Renk': 'Chosen Color',
    'Anahtar Rengi': 'Key Color',
    'Saydam Kalan': 'Transparent Side',
    'Anahtar Eşiği': 'Key Threshold',
    'Anahtar Yumuşaklığı': 'Key Softness',
    'Seçilen renge ya da parlaklığa uyan pikseller saydam olur; alttaki katman delikten görünür. Taşma bastırma, kenarda ve saçta kalan perde rengini kısar; kenar yumuşatma kesimi içe doğru yumuşatır.': 'Pixels that match the chosen color or brightness become transparent, so the layer underneath shows through. Spill suppression reduces the screen color left on edges and hair; edge feather softens the cut inwards.',
    'Renk Taşmasını Bastır': 'Spill Suppression',
    'Anahtar Kenar Yumuşatma': 'Key Edge Feather',
    'Bas → Saydamlık': 'Bass → Opacity',
    'Sahneye bir resim veya GIF yerleştirin; sese göre nabız atar. GIF seçilince oynatma ve ses ayarları açılır.': 'Place an image or GIF on the scene; it pulses with the audio. Choosing a GIF unlocks playback and audio controls.',
    'Ara…': 'Search…',
    'Henüz kitaplıkta görsel yok. Aşağıdan birden fazla resim veya GIF ekleyebilirsiniz.': 'The library is empty. Add multiple images or GIFs below.',
    'Henüz kitaplıkta video yok. Aşağıdan birden fazla video ekleyebilirsiniz.': 'The library is empty. Add multiple videos below.',
    'Kitaplığa Ekle': 'Add to Library',
    'Oynatma Hızı': 'Playback Speed',
    'Döngü': 'Loop',
    'Tekrar': 'Repeat',
    'Gidiş-Dönüş': 'Ping-pong',
    'Bir Kez': 'Once',
    'Ters Oynat': 'Play Reverse',
    'Kenar Yumuşatma': 'Edge Smoothing',
    'Ses Bandı': 'Audio Band',
    'Ses → Parlaklık': 'Audio → Brightness',
    'Ritim Parlaması': 'Beat Flash',
    'Ses → Renk': 'Audio → Hue',
    'Boyut ve köşe': 'Size and corner',
    'Yüzen Pencereyi Aç / Kapat': 'Open / Close Floating Window',
    'Yüzen Pencere Saydamlığı': 'Floating Window Opacity',
    'En-Boy Kilidi (16:9)': 'Aspect Lock (16:9)',
    'Konumu Kilitle': 'Lock Position',
    'Tıklamayı Alt Pencereye Geçir': 'Click-through to Apps Below',
    'Yüzen · Küçük': 'Floating · Small',
    'Yüzen · Orta': 'Floating · Medium',
    'Yüzen · Büyük': 'Floating · Large',
    'Köşe · Sağ Alt': 'Corner · Bottom Right',
    'Köşe · Sağ Üst': 'Corner · Top Right',
    'Köşe · Sol Alt': 'Corner · Bottom Left',
    'Köşe · Sol Üst': 'Corner · Top Left',

    // ---- Sahne üretici ----


    // ---- Yerleşik Studio presetleri (ad + açıklama) ----
    'Plazma Deniz': 'Plasma Sea',
    'Klasik plazma: katmanlı sinüsler basla dalgalanır.': 'Classic plasma: layered sines that swell with the bass.',
    'Frekans Halkaları': 'Frequency Rings',
    'Merkezden yayılan halkalar; her halka bir frekans bandı.': 'Rings spreading from the center; each ring is a frequency band.',
    'Alan bükümlü gürültü; ağır, akışkan metalik yüzey.': 'Domain-warped noise; a heavy, flowing metallic surface.',
    'Yıldız Geçidi': 'Star Gate',
    'Hiper uzay: bas vurdukça hızlanan yıldız akışı.': 'Hyperspace: a star stream that accelerates on every bass hit.',
    'Dalga Perdesi': 'Wave Curtain',
    'Dalga formundan üretilen ışık perdesi — saydam üst katman.': 'A curtain of light built from the waveform — a transparent overlay.',
    'Bas Küresi': 'Bass Orb',
    'Ortada nabız atan enerji küresi — saydam üst katman.': 'A pulsing orb of energy in the middle — a transparent overlay.',

    // ---- Yer tutucular ----
    '/adres/yolu': '/address/path',

    // ======================= v2.1 — MOTORLAR =======================

    // ---- Katmanlar ----
    'Sahneyi üst üste binen katmanlardan kurun: her katmanın kendi kaynağı, karışım modu, saydamlığı, dönüşümü ve sese tepkisi olur.': 'Build the scene from stacked layers: each layer gets its own source, blend mode, opacity, transform, and audio response.',
    'Katman listesi boş. Listeyi oluşturursanız sahne arkaplan ve görselleştirici katmanlarıyla yeniden başlar, üzerine yenilerini ekleyebilirsiniz.': 'The layer list is empty. Create it and the scene starts again with a background and a visualizer layer, then add more on top.',
    'Listeyi arkaplan ve görselleştirici katmanlarına döndürür': 'Returns the list to a background and a visualizer layer',
    'Katman listesi sıfırlanacak. Sahne arkaplan ve görselleştirici katmanlarıyla yeniden başlayacak.': 'The layer list will be reset. The scene will start again with a background and a visualizer layer.',
    'Bu sahnede eski sürümden kalan katmanlar arşivlendi. Arşivdekilere geçerseniz şu anki liste arşive gider; ikisi arasında kayıpsız gidip gelebilirsiniz.': 'This scene has layers from an older version, kept in an archive. Switch to them and the current list goes to the archive, so you can move between the two without losing either.',
    'Arşivdeki Katmanlara Geç': 'Switch to Archived Layers',
    'Katmanı aç/kapat': 'Enable/disable layer',
    'Dönüşüm': 'Transform', 'Sese Tepki': 'Audio Response',
    'Yatay Konum': 'Horizontal Position', 'Dikey Konum': 'Vertical Position',
    'Dikey Hiza': 'Vertical Alignment',
    'Yatay Aynala': 'Mirror Horizontally', 'Dikey Aynala': 'Mirror Vertically',
    'Ses → Saydamlık': 'Audio → Opacity', 'Ses → Ölçek': 'Audio → Scale', 'Ses → Dönüş': 'Audio → Rotation',
    'Henüz Studio preseti yok.': 'No Studio preset yet.',
    'Şarkı Sözü': 'Lyrics',
    'Sanatçı Adı': 'Artist Name',
    // Şablon yer tutucuları (çıkışta, parça bilgisi yokken)
    'SANATÇI ADI': 'ARTIST NAME',
    'PARÇA ADI': 'TRACK TITLE',
    'Gösterilen Alan': 'Displayed Field',
    'Parça ve Sanatçı': 'Track and Artist',

    // Karışım modları
    'Toplama': 'Add', 'Kaplama': 'Overlay',
    'Koyulaştır': 'Darken', 'Açıklaştır': 'Lighten',
    'Renk Soldurma': 'Color Dodge', 'Renk Yakma': 'Color Burn',
    'Sert Işık': 'Hard Light', 'Yumuşak Işık': 'Soft Light',
    'Fark': 'Difference', 'Dışlama': 'Exclusion',
    'Renk Tonu': 'Hue',

    // ---- Efekt zinciri ----
    'Efekt Zinciri': 'Effect Chain',
    'Birleştirilmiş sahneye sırayla uygulanan son-işlem efektleri. Sıra görüntüyü değiştirir; zincir dışa aktarımda da aynen çalışır.': 'Post-processing effects applied in order to the composited scene. The order changes the result, and the chain runs the same way on export.',
    'Efekti aç/kapat': 'Enable/disable effect',
    'Sese Bağla': 'Bind To Audio',
    'Yeni Efekt': 'New Effect', 'Efekt ekle…': 'Add effect…',

    // Efekt adları
    'Bloom (Kompozisyon Parlaması)': 'Bloom (Composition Glow)',
    'Renk Sapması (Kromatik)': 'Chromatic Aberration',
    'Glitch (Dilim Kayması)': 'Glitch (Slice Shift)',
    'Film Greni': 'Film Grain',
    'CRT / Tarama Çizgileri': 'CRT / Scanlines',
    'Pikselleştir': 'Pixelate',
    'Ayna': 'Mirror',
    'İz / Yankı': 'Trails / Echo',
    'Kenar Vurgusu': 'Edge Highlight',
    'Merkezden Bulanıklık': 'Zoom Blur',
    'Dalga Bozulması': 'Ripple Distortion',
    'Posterize / Ters Çevir': 'Posterize / Invert',

    // Efekt parametreleri
    'Eşik': 'Threshold',
    'Merkezden Uzaklık': 'Falloff', 'Dilim Sayısı': 'Slice Count',
    'Tanecik Boyutu': 'Grain Size', 'Çizgi Şiddeti': 'Line Strength',
    'Ekran Eğriliği': 'Screen Curvature',
    'Piksel Boyutu': 'Pixel Size',
    'Biçim (0 yatay · 1 dikey · 2 dörtlü)': 'Mode (0 horizontal · 1 vertical · 2 quad)',
    'Pozlama': 'Exposure',
    'Örnek': 'Samples', 'Kademe': 'Levels',

    // ---- 3B geometri ----
    'Matematiksel formüllerden gerçek perspektifte geometri: yüzeyler, uzay eğrileri ve çekici sistemler.': 'Geometry in true perspective from mathematical formulas: surfaces, space curves, and attractor systems.',
    'Aile': 'Family', 'Formül': 'Formula', 'Çizim': 'Draw',
    'Sese Bağlı Bozulma': 'Audio Deformation', 'Bozulma Kipi': 'Deformation Mode',
    'Renklendirme': 'Coloring', 'Kamera ve Görünüm': 'Camera & Appearance',
    'Çekici Ayarları': 'Attractor Settings', 'Nokta Sayısı': 'Point Count',
    'Yüzey': 'Surface', 'Uzay Eğrisi': 'Space Curve', 'Düzlem Eğrisi': 'Plane Curve', 'Çekici': 'Attractor',
    'Tel Kafes': 'Wireframe',
    'Normal Yönünde': 'Along Normal', 'Işınsal': 'Radial', 'Çökme': 'Collapse',
    'Palet': 'Palette', 'Derinlik': 'Depth', 'Normal': 'Normal',
    'Bu ailede formül yok.': 'No formula in this family.',

    // Formül adları
    'Gül Eğrisi (Rhodonea)': 'Rose Curve (Rhodonea)',
    'Episikloid': 'Epicycloid', 'Hipotrokoid (Spirograf)': 'Hypotrochoid (Spirograph)',
    'Süperformül (Gielis)': 'Superformula (Gielis)', 'Kelebek Eğrisi': 'Butterfly Curve',
    'Lemniskat (Bernoulli)': 'Lemniscate (Bernoulli)', 'Astroid': 'Astroid', 'Kardiyoid': 'Cardioid',
    'Filotaksi (Altın Açı)': 'Phyllotaxis (Golden Angle)', 'Logaritmik Sarmal': 'Logarithmic Spiral',
    'Harmonograf': 'Harmonograph', 'Simit Düğümü': 'Torus Knot', 'Sarmal (Helis)': 'Helix',
    'Viviani Eğrisi': 'Viviani Curve', 'Yonca Düğümü': 'Trefoil Knot',
    'Düzlem': 'Plane', 'Simit (Torus)': 'Torus', 'Klein Şişesi': 'Klein Bottle',
    'Möbius Şeridi': 'Mobius Strip', 'Süperşekil (3B Gielis)': 'Supershape (3D Gielis)',
    'Deniz Kabuğu': 'Seashell', 'Boy Yüzeyi': "Boy's Surface", 'Dini Yüzeyi': 'Dini Surface',
    'Küresel Harmonik': 'Spherical Harmonic', 'Chladni Deseni': 'Chladni Pattern',
    'Dalga Yüzeyi': 'Ripple Surface',
    'Lorenz': 'Lorenz', 'Rössler': 'Rössler', 'Thomas': 'Thomas', 'Aizawa': 'Aizawa',
    'Halvorsen': 'Halvorsen', 'Clifford (Ayrık)': 'Clifford (Discrete)', 'de Jong (Ayrık)': 'de Jong (Discrete)',
    'Boru Kalınlığı': 'Tube Thickness', 'Tur': 'Turns', 'Burulma': 'Twist',
    'Açı (derece)': 'Angle (degrees)', 'Yayılma': 'Spread',
    'Üs': 'Exponent',
    'Enneper Yüzeyi': 'Enneper Surface', 'Katenoid': 'Catenoid', 'Helikoid': 'Helicoid',
    'Roma Yüzeyi (Steiner)': 'Roman Surface (Steiner)', 'Çapraz Başlık': 'Cross-Cap',
    'Hiperboloit (tek kanatlı)': 'Hyperboloid (one-sheeted)', 'Eliptik Paraboloit': 'Elliptic Paraboloid',
    'Maymun Eyeri': 'Monkey Saddle', 'Yumurta Kolisi': 'Egg Carton', 'Sinüs Yüzeyi': 'Sine Surface',
    'Sözde Küre': 'Pseudosphere', 'Kuen Yüzeyi': 'Kuen Surface', 'Breather Yüzeyi': 'Breather Surface',
    'Süperelipsoit': 'Superellipsoid', 'Gielis Süperşekli (3B)': 'Gielis Supershape (3D)',
    'Bükülü Simit': 'Twisted Torus', 'Yonca Boru': 'Trefoil Tube', 'Epitrokoid': 'Epitrochoid',
    'Hiposikloid': 'Hypocycloid', 'Deltoit': 'Deltoid', 'Nefroit': 'Nephroid',
    'Limaçon (Pascal Salyangozu)': 'Limaçon (Pascal Snail)', 'Diocles Sissoidi': 'Cissoid of Diocles',
    'Descartes Yaprağı': 'Folium of Descartes', 'Strofoit': 'Strophoid',
    'Konkoit (Nikomedes)': 'Conchoid (Nicomedes)', 'Kokleoit': 'Cochleoid',
    'Fermat Sarmalı': 'Fermat Spiral', 'Hiperbolik Sarmal': 'Hyperbolic Spiral',
    'Arşimet Sarmalı': 'Archimedean Spiral', 'Lituus': 'Lituus', 'Çember Evolventi': 'Circle Involute',
    'Sikloit': 'Cycloid', 'Trokoit': 'Trochoid', 'Maurer Gülü': 'Maurer Rose',
    'Lissajous Düğümü': 'Lissajous Knot', 'Küresel Sarmal': 'Spherical Spiral',
    'Konik Sarmal': 'Conical Spiral', 'Seiffert Sarmalı': 'Seiffert Spiral',
    'Büyükanne Düğümü': 'Granny Knot', 'Sekiz Düğümü': 'Figure-Eight Knot',
    'Solenoit': 'Solenoid', 'Simit Halkası (p,q)': 'Torus Knot (p,q)',
    'Chua Devresi': 'Chua Circuit', 'Dört Kanat': 'Four-Wing',
    'Rikitake Dinamosu': 'Rikitake Dynamo', 'Langford (Aizawa varyantı)': 'Langford (Aizawa variant)',
    'Duffing Salınıcısı': 'Duffing Oscillator', 'Standart Harita (Chirikov)': 'Standard Map (Chirikov)',
    'Hopalong (Barry Martin)': 'Hopalong (Barry Martin)',
    'Boyun': 'Neck', 'Dönüşler': 'Turns',
    'Boru': 'Tube',

    // ---- Tempo ve otomatik VJ ----
    'Tempo ve Otomatik VJ': 'Tempo & Auto VJ',
    'Parçanın temposunu bulur; sahneleri, modları veya renkleri ölçüye hizalı olarak kendiliğinden değiştirir.': 'Finds the track\'s tempo and switches scenes, modes, or colors by itself, aligned to the bar.',
    'Tempoya Vur': 'Tap Tempo',
    'Ritimle birkaç kez basın; tempo elle sabitlenir': 'Tap a few times in time with the music to lock the tempo manually',
    'BPM Kilidi': 'BPM Lock', 'otomatik': 'automatic',
    'Ölçüdeki Vuruş': 'Beats Per Bar',
    'Tempo, spektral akıdan bulunan vuruşların aralık histogramıyla kestirilir ve 60–180 BPM aralığına katlanır; böylece aynı parça bazen 75 bazen 150 görünmez. Dış bir tempo kaynağına bağlanılmaz — elle vurarak sabitleyebilirsiniz.': 'Tempo is estimated from an interval histogram of beats found via spectral flux, then folded into the 60–180 BPM range so the same track never reads as 75 one moment and 150 the next. No external tempo source is used — you can lock it by tapping.',
    'Otomatik VJ': 'Auto VJ',
    'Neyi Değiştirsin': 'What To Switch',
    'Sahneler': 'Scenes', 'Görselleştiriciler': 'Visualizers', 'Hepsi (sırayla)': 'All (in turn)',
    'Arkaplanlar': 'Backgrounds',
    'Hepsi': 'All',
    'Özel': 'Custom', 'Katılan Türler': 'Included Kinds', 'Adım Kipi': 'Step Mode', 'Hepsi aynı anda': 'All at once',
    'Aralık Birimi': 'Interval Unit', 'Ölçü': 'Bars',
    'Aralık': 'Interval', 'Sıra': 'Order', 'Sırayla': 'Sequential', 'Rastgele': 'Random',
    'Şimdi Değiştir': 'Switch Now',

    // ---- Art-Net / DMX ----
    'Art-Net / DMX Çıkışı': 'Art-Net / DMX Output',
    'Sahne renklerini standart DMX protokolüyle ışık konsollarına ve arayüzlerine yollar.': 'Sends scene colors to lighting consoles and interfaces over the standard DMX protocol.',
    'Art-Net Çıkışı': 'Art-Net Output',
    'Yayında': 'Broadcasting', 'Evren': 'Universe', 'paket': 'packets',
    'Hedef Adres': 'Target Address',
    'Evren (Universe)': 'Universe',
    'Başlangıç Kanalı': 'Start Channel',
    'Aygıt Sayısı': 'Fixture Count',
    'Aygıt Kanalları': 'Fixture Channels',
    'Renk Kaynağı': 'Color Source',
    'Sahne Paleti': 'Scene Palette', 'Frekans Bantları': 'Frequency Bands',
    'Kayan Spektrum': 'Rolling Spectrum', 'Tek Renk': 'Single Color',
    'Matris Sütunu': 'Matrix Columns',
    'Matris Satırı': 'Matrix Rows',
    'Yılan Dizilim (Zigzag Kablolama)': 'Serpentine Layout (Zigzag Wiring)',
    'Şerit her satırın sonunda geri dönüyorsa açın: tek numaralı satırlar sağdan sola sayılır. Kapalıyken her satır soldan başlar.': 'Turn on if the strip doubles back at the end of each row: odd rows are counted right to left. When off, every row starts on the left.',

    // ---- Ağ LED çıkışları: sACN, WLED (DDP), WLED ses senkronu ----
    'sACN (E1.31) Çıkışı': 'sACN (E1.31) Output',
    'Sahne renklerini sACN (E1.31) ile ışık konsollarına ve DMX düğümlerine yollar.': 'Sends scene colors to lighting consoles and DMX nodes over sACN (E1.31).',
    'Sahne renklerini sACN (E1.31) ile ışık konsollarına, DMX düğümlerine ve WLED gibi aygıtlara yollar. Art-Net ile birlikte ya da onun yerine kullanılabilir.': 'Sends scene colors over sACN (E1.31) to lighting consoles, DMX nodes and devices such as WLED. Use it alongside Art-Net or instead of it.',
    'Adres boşsa paket evrenin multicast adresine (239.255.x.x) gider; tek bir düğüm için IP adresini yazın. Kanal düzeni Art-Net ile aynıdır.': 'With no address, packets go to the universe\'s multicast address (239.255.x.x); enter an IP address for a single node. The channel layout is the same as Art-Net.',
    'Boş = multicast': 'Empty = multicast',
    'Öncelik': 'Priority',
    'Adres yok': 'No address',
    'WLED (DDP) Çıkışı': 'WLED (DDP) Output',
    'WLED LED şeritlerini ağ üzerinden DDP ile doğrudan sürer; aygıtı ağda bulabilir.': 'Drives WLED LED strips directly over the network with DDP; can find the device on the network.',
    'DDP (UDP 4048) ile LED şerit ve matris sürer. Adres WLED olmak zorunda değil; WLED aygıtı ağda bulunabilir.': 'Drives an LED strip or matrix over DDP (UDP 4048). The address does not have to be WLED; a WLED device can still be found on the network.',
    'WLED Adresi': 'WLED Address',
    'Ağda WLED Bul': 'Find WLED on Network',
    'Ağda WLED bulunamadı.': 'No WLED found on the network.',
    'LED Sayısını Al': 'Get LED Count',
    'WLED bilgisi alınamadı.': 'Could not read WLED info.',
    'LED Sayısı': 'LED Count',
    'Kullan': 'Use',
    'WLED piksellerini DDP (UDP 4048) ile doğrudan sürer; Art-Net evren ayarı gerekmez. Ağ yalnız "Ağda WLED Bul" ya da "LED Sayısını Al" düğmesine basınca taranır.': 'Drives WLED pixels directly with DDP (UDP 4048); no Art-Net universe setup needed. The network is only scanned when you press "Find WLED on Network" or "Get LED Count".',
    'Pikseller DDP (UDP 4048) ile bu adrese gider; alıcı WLED olmak zorunda değil. LED sayısı, sütun, satır ve gönderim hızı sayı olarak yazılır. Ağ yalnız "Ağda WLED Bul" ya da "LED Sayısını Al" düğmesine basınca taranır. Renk kaynağı Matris ve MilkDrop kartında görüntü seçiliyken ızgara ekrandaki kareyi basar. Değilse sütunlar renk tonu, satırlar ses seviyesidir.': 'Pixels go to this address over DDP (UDP 4048); the receiver does not have to be WLED. LED count, columns, rows and the update rate are typed as numbers. The network is only scanned when you press "Find WLED on Network" or "Get LED Count". With Matrix selected and the picture chosen on the MilkDrop card, the grid shows the frame. Otherwise columns are hue and rows are the level.',
    'WLED Ses Senkronu': 'WLED Audio Sync',
    'Ses analizini WLED Audio Sync paketi olarak ağdaki ses tepkili WLED aygıtlarına yayınlar.': 'Broadcasts the audio analysis as WLED Audio Sync packets to sound-reactive WLED devices on the network.',
    'Ses seviyesini, 16 frekans bandını ve vuruşları WLED Audio Sync (v2) paketi olarak yayınlar. Ses tepkili WLED aygıtında Audio Sync kipini "Receive" yapın; aygıt kendi mikrofonu yerine bu analizi kullanır.': 'Broadcasts the level, 16 frequency bands and beats as WLED Audio Sync (v2) packets. Set Audio Sync to "Receive" on the sound-reactive WLED device; it then uses this analysis instead of its own microphone.',

    // ---- Renk şablonu kitaplığı (58 şablon, 7 grup) ----
    'Klasikler': 'Classics', 'Sıcak': 'Warm', 'Soğuk': 'Cool',
    'Neon ve Siber': 'Neon & Cyber', 'Karanlık': 'Dark', 'Aydınlık': 'Light',
    'Tek Renk Aileleri': 'Monochrome Families',

    'Çöl': 'Desert', 'Sonbahar': 'Autumn', 'Şafak': 'Dawn', 'Kor': 'Embers',
    'Şeftali': 'Peach', 'Altın Saat': 'Golden Hour', 'Bakır': 'Copper',
    'Şarap': 'Wine', 'Mercan': 'Coral', 'Baharat': 'Spice',

    'Derin Deniz': 'Deep Sea', 'Nane': 'Mint', 'Gökyüzü': 'Sky',
    'Kış Sabahı': 'Winter Morning', 'Turkuaz': 'Turquoise', 'Lavanta': 'Lavender',
    'Sis': 'Mist', 'Kuzey Işığı': 'Northern Light', 'Buzul': 'Glacier',

    'Siberpunk': 'Cyberpunk', 'Synthwave': 'Synthwave', 'Vapor': 'Vapor',
    'Asit': 'Acid', 'Ultraviyole': 'Ultraviolet', 'Matris': 'Matrix',
    'Gece Kulübü': 'Nightclub', 'Lazer': 'Laser', 'Hologram': 'Hologram', 'Devre': 'Circuit',

    'Kömür': 'Charcoal', 'Gotik': 'Gothic', 'Uzay Boşluğu': 'Deep Space',
    'Kan Ayı': 'Blood Moon', 'Zift': 'Pitch',

    'Kağıt': 'Paper', 'Bahar': 'Spring', 'Şeker': 'Candy', 'Limonata': 'Lemonade',
    'Deniz Köpüğü': 'Sea Foam', 'Gündüz': 'Daylight',

    'Mono Kırmızı': 'Mono Red', 'Mono Mavi': 'Mono Blue', 'Mono Yeşil': 'Mono Green',
    'Mono Mor': 'Mono Purple', 'Mono Turuncu': 'Mono Orange', 'Gri Tonlama': 'Grayscale',
    // ---- Projeksiyon haritalama ----
    'Projeksiyon Haritalama': 'Projection Mapping',
    'Görüntüyü düz olmayan yüzeylere oturtun: köşe düzeltme, bükme ızgarası, kırpma, kenar harmanlama, ekran başına renk düzeltme, maske ve hizalama desenleri.':
      'Fit the image onto surfaces that are not flat: corner pin, warp mesh, crop, edge blending, per-display color correction, masks and alignment patterns.',
    'Haritalama Etkin': 'Mapping Enabled',
    'Haritalama kapalı: görüntü ekrana olduğu gibi gider ve bu aşamanın ölçülebilir bir maliyeti yoktur.':
      'Mapping is off: the image goes to the screen unchanged, and this stage costs nothing measurable.',
    'Düzenlenen Çıkış': 'Editing Output',
    'Tüm Ekranlar (varsayılan)': 'All Displays (default)',
    'Düzenleme': 'Editing',
    'Köşeler': 'Corners',
    'Bükme Izgarası': 'Warp Mesh',
    'Sol Üst': 'Top Left', 'Sağ Üst': 'Top Right', 'Sağ Alt': 'Bottom Right', 'Sol Alt': 'Bottom Left',
    'Köşeleri Sıfırla': 'Reset Corners',
    'Izgarayı Sıfırla': 'Reset Mesh',
    'Bir noktayı sürükleyin; ok tuşlarıyla ince ayar yapın (Shift ile büyük adım). Eğri kontrol noktalarından geçer, yani nokta nereye giderse görüntü de oraya gider.':
      'Drag a point; fine-tune with the arrow keys (Shift for a larger step). The curve passes through the control points, so the image goes exactly where the point goes.',
    '+ Dörtgen Maske': '+ Rectangle Mask',
    '+ Altıgen Maske': '+ Hexagon Mask',
    'Maskeler görüntünün dışına taşan alanı gizler. Çokgenin içi karartılır.':
      'Masks hide areas the image should not reach. The inside of the polygon is blacked out.',
    'Kenar Harmanlama': 'Edge Blending',
    'Sol': 'Left', 'Sağ': 'Right', 'Üst': 'Top', 'Alt': 'Bottom',
    'Işık Eğrisi (gama)': 'Light Curve (gamma)',
    'İki projektör üst üste bindiğinde her ikisinin de kendi kenarını karartması gerekir. Eğriler toplandığında tam ışık verecek biçimde tasarlandı; gama projektörün ışık eğrisine göre ayarlanır.':
      'Where two projectors overlap, each has to darken its own edge. The curves are designed to sum to full light; the gamma matches the projector\'s own light curve.',
    'Kırpma': 'Crop',
    'Genişlik': 'Width',
    'Kompozisyonun bir bölgesini alıp bu çıkışa yayar. Tek bir sahneyi birden çok yüzeye bölmenin yolu budur.':
      'Takes a region of the composition and fills this output with it. This is how one scene is split across several surfaces.',
    'Renk Düzeltme': 'Color Correction',
    'Kırmızı': 'Red', 'Yeşil': 'Green', 'Mavi': 'Blue',
    'Yan yana duran iki projektörün rengi hiçbir zaman birebir aynı olmaz; bu ayarlar onları eşleştirmek içindir.':
      'Two projectors side by side never match exactly; these controls are for matching them.',
    'Hizalama Deseni': 'Alignment Pattern',
    'Artı ve Çember': 'Cross & Circle',
    'Renk Barları': 'Color Bars',
    'Odak Çemberleri': 'Focus Rings',
    'Bu Çıkışı Sıfırla': 'Reset This Output',
    'Bu çıkışın tüm haritalama ayarları sıfırlansın mı?': 'Reset every mapping setting for this output?',

    // ---- Sahne geçişleri ----
    'Sahne Geçişi': 'Scene Transition',
    'Sahne değiştirirken sert kesme yerine geçiş: çapraz geçiş, silme, iris, zum, glitch ve daha fazlası. İstenirse tamamen kapatılabilir.':
      'A transition instead of a hard cut when the scene changes: crossfade, wipe, iris, zoom, glitch and more. Can be switched off entirely.',
    'Geçişler Etkin': 'Transitions Enabled',
    'Geçişler kapalı: sahne değişimleri anında olur.': 'Transitions are off: scene changes happen instantly.',
    'Geçiş motoru yüklenemedi.': 'The transition engine could not be loaded.',
    'Geçiş yalnızca sahne değiştiğinde çalışır (mod, arkaplan, preset, palet ya da katman yapısı). Kaydırıcı oynatmak geçiş başlatmaz.':
      'A transition only runs when the scene changes (mode, background, preset, palette or layer structure). Moving a slider does not start one.',
    'Vuruş cinsinden süre tempo motorundan okunur; geçiş müziğe oturur.':
      'A duration in beats is read from the tempo engine, so the transition lands with the music.',
    'Geçişi Dene': 'Preview Transition',
    'Hedefi Kaldır': 'Remove Target',
    'Parça opaklığı…': 'Track Opacity…',
    'Hedef öğrenildi': 'Target learned',
    'Öğren: uygulamada bir ayarı oynatın (Esc vazgeçer)': 'Learn: move a control in the app (Esc cancels)',
    'Öğrenmeyi bırak': 'Stop Learning',
    'Kaydet: oynarken ayarın elle değişimini noktalara yazar': 'Record: writes manual changes of the control as points while playing',
    'Öğren: basın, sonra uygulamada bir ayarı oynatın; o ayar hedef olur': 'Learn: press, then move a control in the app; it becomes the target',
    'Üstteki parça önde görünür; alttaki parçaların sahneleri arkasında çalışmaya devam eder. Susturulan parça atlanır, solo varsa yalnız solo parçalar.': 'The top track is in front; scenes on lower tracks keep running behind it. Muted tracks are skipped; with solo, only solo tracks play.',
    'Kaydı durdur': 'Stop Recording',
    'Otomasyon bu ayarı sürüyor: oynarken elle, MIDI ve oyun kolu değerini geçersiz kılar; modülatörler üstüne uygulanır.': 'Automation drives this setting: while playing it overrides manual, MIDI and gamepad values; modulators apply on top.',
    'Bırak: yeni parça': 'Drop: new track',
    'Hedef seçilmedi — başlıktaki arama düğmesi ya da sağ tık › Hedef Seç': 'No target — use the search button in the header or right-click › Pick Target',
    'Hedef bulunamadı': 'Target not found',
    'başka şerit de bu hedefi sürüyor': 'another lane also drives this target',
    'Çift tıkla: nokta ekle · sürükle: taşı · sağ tık: eğri / sil': 'Double-click: add point · drag: move · right-click: curve / delete',
    'Ayar ara…': 'Search settings…',
    'Ayar ara': 'Search settings',
    'Eşleşen ayar yok': 'No matching setting',
    'Hedef seç': 'Pick target',
    'Hedef seç…': 'Pick target…',
    'Hedef Seç': 'Pick Target',
    'Kaydet (öğren): oynarken ayarın elle değişimini noktalara yazar': 'Record (learn): writes manual changes during playback as points',
    'İşaret Adı': 'Marker Name',
    // Cue listesi (GO)
    'GO: bekleyen cue\'dan devam et; oynarken sıradaki işarete atla (Enter)': 'GO: continue from the held cue; while playing, jump to the next marker (Enter)',
    'GO: bekleyen cue\'dan devam (bir işarette "Cue: burada bekle" açıksa)': 'GO: continue from the held cue (when a marker has "Cue: hold here" on)',
    'Sıradaki': 'Next',
    'Son cue': 'Last cue',
    'Cue: burada bekle': 'Cue: hold here',
    'Canlı oynatma bu işarette durur; GO ile devam eder. Dışa aktarım beklemeleri yok sayar.': 'Live playback stops at this marker and continues on GO. Export ignores holds.',
    'Otomasyonun süreceği ayarı ara ve seç': 'Search and pick the setting the automation drives',
    'Kes': 'Cut',
    'Kafada böl': 'Split at playhead',
    'Üst parçaya taşı': 'Move to track above',
    'Alt parçaya taşı': 'Move to track below',
    'Geçişi sahneye bırak': 'Use scene transition',
    'Buraya işaret': 'Marker here',
    'Buraya klip ekle': 'Add clip here',
    'Kafada klip ekle': 'Add clip at playhead',
    'Buraya nokta ekle': 'Add point here',
    'Çift tık': 'Double-click',
    'Parçayı yukarı': 'Move track up',
    'Parçayı aşağı': 'Move track down',
    'Parçayı sil…': 'Delete track…',
    'İşarete git': 'Go to marker',
    'Döngüyü aç': 'Enable loop',
    'Döngüyü kapat': 'Disable loop',
    'Rengi parçadan al': 'Use track color',
    'Noktayı sil': 'Delete point',
    'Noktaları temizle': 'Clear points',
    'Kısayollar': 'Shortcuts',
    'Sesi aç (M kapalı)': 'Unmute',
    'Soloyu kaldır': 'Unsolo',
    'Geçiş süresi…': 'Transition duration…',
    'Geçiş türü:': 'Transition type:',
    'Geçiş eğrisi:': 'Transition ease:',
    'Eğri:': 'Curve:',
    'sahne varsayılanı': 'scene default',
    'Döngü başı burası': 'Loop start here',
    'Döngü sonu burası': 'Loop end here',
    'Kafayı buraya al': 'Move playhead here',
    'Sahne varsayılanını kullan': 'Use scene default',
    'Geçiş Eğrisi': 'Transition Easing',
    'Opaklık (0..1)': 'Opacity (0..1)',
    'Giriş Solması (sn)': 'Fade In (s)',
    'Çıkış Solması (sn)': 'Fade Out (s)',
    'Parça Opaklığı': 'Track Opacity',
    'Klip Opaklığı': 'Clip Opacity',
    'Tut (anlık)': 'Hold (instant)',
    'Yol (gelişmiş)': 'Path (advanced)',
    'Oynarken otomasyon bu ayarın elle, MIDI ya da oyun kolu değerini geçersiz kılar; modülatörler onun üstüne uygulanır. Atla (bypass) ile kapatılır.': 'While playing, automation overrides this setting\'s manual, MIDI or gamepad value; modulators apply on top. Disable with bypass.',
    'Önizle': 'Preview',
    'Önizleme': 'Preview',
    'Geçiş önizlemesi': 'Transition preview',
    'Geçişi yalnız bu küçük önizlemede oynat (çıkışa gitmez)': 'Play the transition only in this small preview (never sent to output)',
    'Önizlemeyi durdur': 'Stop preview',
    'Önizlemeyi sürekli tekrarla': 'Loop the preview',
    'Geçişi ve karartmayı yalnız bu önizlemede oynatır; çıkış değişmez': 'Plays the transition and blackout only in this preview; output is unchanged',
    'Sahneyi kendisiyle değiştirerek geçişi bir kez oynatır': 'Plays the transition once by swapping the scene with itself',
    'Önizleme hazır değil.': 'The preview is not ready.',
    'Süre Birimi': 'Duration Unit',
    'Süre': 'Duration',
    'Hız Eğrisi': 'Easing',
    'Saniye': 'Seconds',
    'Vuruş': 'Beats',
    'Yavaş Başla': 'Ease In',
    'Yavaş Bitir': 'Ease Out',
    'Yavaş Başla ve Bitir': 'Ease In-Out',
    'Ani': 'Snap',

    // Geçiş türleri
    'Kesme': 'Cut',
    'Çapraz Geçiş': 'Crossfade',
    'Erime': 'Dissolve',
    'Silme': 'Wipe',
    'Dairesel Silme': 'Radial Wipe',
    'Saat Silme': 'Clock Wipe',
    'Ahır Kapısı': 'Barn Door',
    'Jaluzi': 'Blinds',
    'Kayan Şeritler': 'Sliding Stripes',
    'Dama': 'Checkerboard',
    'İris': 'Iris',
    'Parlaklık Silme': 'Luma Wipe',
    'Zum Darbesi': 'Zoom Punch',
    'İtme': 'Push',
    'Glitch': 'Glitch',
    'Bulanık Geçiş': 'Blur Transition',
    'Tanecik': 'Grain',
    'Beyazlık': 'Whiteness',
    'Blok': 'Blocks',

    // ---- Üretken arkaplanlar ----
    'Üretken Zeminler': 'Generative Backgrounds',
    'Plazma': 'Plasma',
    'Su Yüzeyi': 'Caustics',
    'Şeritler': 'Ribbons',
    'Eşyükselti': 'Contours',
    'Kıvılcım': 'Embers',
    'Kum': 'Sand',
    'Vitray': 'Stained Glass',
    'Devre Kartı': 'Circuit Board',
    'Prizma': 'Prism',
    'Küre Ağı': 'Globe Mesh',
    'Tel Tüneli': 'Wire Tunnel',
    'Petek Nabzı': 'Hex Pulse',

    // ---- Son-işlem efektleri (ikinci bölüm) ----
    'Bulanıklık (Gauss)': 'Blur (Gaussian)',
    'Işınsal Bulanıklık': 'Radial Blur',
    'Yönlü Bulanıklık': 'Directional Blur',
    'Tilt-Shift': 'Tilt-Shift',
    'Alan Derinliği (Bokeh)': 'Depth of Field (Bokeh)',
    'Keskinleştirme': 'Sharpen',
    'Kabartma': 'Emboss',
    'Dither (Bayer)': 'Dither (Bayer)',
    'Yarım Ton': 'Halftone',
    'ASCII Mozaik': 'ASCII Mosaic',
    'Tarama Çizgisi (Kalem)': 'Cross-Hatch (Pen)',
    'Yağlı Boya (Kuwahara)': 'Oil Paint (Kuwahara)',
    'VHS / Analog Bant': 'VHS / Analogue Tape',
    'Datamosh (Blok Kayması)': 'Datamosh (Block Shift)',
    'Yarık Tarama': 'Slit-Scan',
    'Lens Bozunumu': 'Lens Distortion',
    'Kutupsal Dönüşüm': 'Polar Transform',
    'Gradyan Eşleme': 'Gradient Map',
    'Seviyeler ve Eğri': 'Levels & Curve',
    'Eşikleme': 'Threshold',
    'Solarizasyon': 'Solarize',
    'Işık Huzmeleri': 'God Rays',
    'Bozuk Sinyal': 'Bad Signal',
    'Yıldız Süzgeci': 'Star Filter',
    'Ses Vurgusu': 'Audio Accent',
    'Anlık Karartma': 'Instant Black',
    'Karartma Derinliği': 'Black Depth',
    'Karartma Uyarlaması': 'Black Adapt',
    'Karartma Yumuşaklığı': 'Black Softness',
    'Vuruşların arasındaki kısa boşlukta görüntü anında kararır ve ses dönünce hemen açılır. Süre boşluğun kendisidir; uzun sessizlikte siyah kalmaz. Hassasiyet, ne kadar sığ bir boşluğun kararacağını seçer.': 'In the short hole between hits the picture goes black at once and opens as soon as the sound returns. The length is the hole itself; a long silence does not stay black. Sensitivity chooses how shallow a hole still goes black.',
    'Vurgu Kararması': 'Accent Darkness',
    'Vurgu Hareketi': 'Accent Motion',
    'Vurgu Uyarlaması': 'Accent Adapt',
    'Vurgu Süresi': 'Accent Length',
    'Vurgu Yumuşaklığı': 'Accent Softness',
    'Dinlenen Bant': 'Listened Band',
    'Sese göre kısa hareket vurguları vurur: zoom, dönüş, kayma ve renk ayrımı. Kararma yalnız vuruş anında olur ve seçilen sürede söner; iki saniyeden uzun kalmaz. Sessizlik görüntüyü siyah tutmaz. Hareket 0 ise yalnız kısa kararma kalır.': 'Sound throws short motion accents: zoom, spin, slide and color split. The darkening happens only on the hit and fades within the chosen time; it never holds past two seconds. Silence does not keep the picture black. At motion 0 only the short darkening remains.',
    'Alt Uç': 'Low End',
    'Üst Uç': 'High End',
    'Ağırlık': 'Weight',
    'Beyaz Noktası': 'White Point',
    'Siyah Noktası': 'Black Point',
    'Blok Boyutu': 'Block Size',
    'Bulanıklık': 'Blur',
    'Dönüm Noktası': 'Turn Point',
    'Eksen': 'Axis',
    'Fıçı / Yastık': 'Barrel / Pincushion',
    'Gama': 'Gamma',
    'Gürültü': 'Noise',
    'Hücre': 'Cell',
    'Işık Açısı': 'Light Angle',
    'Kafa Anahtarı': 'Head Switch',
    'Kaydırma': 'Offset',
    'Kaynak X': 'Source X',
    'Kaynak Y': 'Source Y',
    'Kol': 'Points',
    'Nokta Aralığı': 'Dot Pitch',
    'Odak Aralığı': 'Focus Range',
    'Odak Genişliği': 'Focus Width',
    'Odak Konumu': 'Focus Position',
    'Odak Parlaklığı': 'Focus Brightness',
    'Renk Taşması': 'Color Bleed',
    'Salınım': 'Wobble',
    'Senk Kaybı': 'Sync Loss',
    'Tarama Açısı': 'Screen Angle',
    'Uzunluk': 'Length',
    'Yenilenme': 'Refresh',
    'Yön': 'Direction',
    'Yırtılma': 'Tearing',
    'Zaman Derinliği': 'Time Depth',

    // ---- Şablon açıklamaları ----
    'Sert barlar, bloom ve vuruşta parlayan bir duvar.': 'Hard bars, bloom, and a wall that flares on every beat.',
    'Basla nefes alan sonsuz tünel.': 'An endless tunnel that breathes with the bass.',
    'Moiré ızgaraları ve lazer rengi.': 'Moiré grids in laser colors.',
    'Simetrik mandala, vuruşta açılıp kapanır.': 'A symmetric mandala that opens and closes on the beat.',
    'İzometrik şehir; her bant bir kule.': 'An isometric city where every band is a tower.',
    'Her vuruşta havai fişek.': 'Fireworks on every beat.',
    'Klasik MilkDrop akışı, geri beslemeli.': 'Classic MilkDrop flow, with feedback.',
    'Kaotik çekiciler, vuruşta değişir.': 'Strange attractors that change on the beat.',
    'Yavaş kutup ışıkları, sakin dalga.': 'Slow northern lights over a calm wave.',
    'Mürekkep bulutları, çok yavaş.': 'Ink clouds, very slow.',
    'Eşyükselti çizgileri, harita sakinliği.': 'Contour lines, the calm of a map.',
    'Su yüzeyinden kırılan ışık.': 'Light refracted through a water surface.',
    'Yükselen kıvılcımlar.': 'Rising embers.',
    'Akışkan metal bantları.': 'Bands of liquid metal.',
    'Dönen küre ağı.': 'A rotating globe mesh.',
    'Gürültü alanında sürüklenen izler.': 'Trails drifting through a noise field.',
    'Dalga girişimi deseni.': 'A wave interference pattern.',
    'Saydam arkaplan, alt köşe barları.': 'Transparent background, bars in the lower corner.',
    'Saydam, ince dalga çizgisi.': 'Transparent, a thin waveform line.',
    'Saydam dairesel spektrum, avatar çevresi için.': 'A transparent circular spectrum, for framing an avatar.',
    'Saydam osiloskop; fosfor izli.': 'A transparent oscilloscope with phosphor persistence.',
    'Alt şeritte nokta matris.': 'A dot matrix along the lower third.',
    'Gonyometre — stereo görüntü denetimi.': 'Goniometer — for checking the stereo image.',
    'Nota sınıfları ve algılanan akor.': 'Pitch classes and the detected chord.',
    'Çift sarmal, spektrumla açılır.': 'A double helix that opens with the spectrum.',
    'Akan şeritler.': 'Flowing ribbons.',
    'Titreşen teller.': 'Vibrating strings.',
    'Kayan zaman-frekans yüzeyi.': 'A scrolling time-frequency surface.',
    'Dönen yıldız diski.': 'A rotating disc of stars.',
    'Klasik plazma, sonsuz akış.': 'Classic plasma, flowing forever.',
    'Vitray hücreleri.': 'Stained glass cells.',
    'Devre kartında dolaşan sinyaller.': 'Signals travelling across a circuit board.',
    'Tel kafes tünel.': 'A wireframe tunnel.',
    'Yatay kum akışı.': 'Sand flowing sideways.',
    'Işınsal prizma dilimleri.': 'Radial prism slices.',
    'Kendine dönen yüzey.': 'A surface that passes through itself.',
    'Kelebek çekicisi.': 'The butterfly attractor.',
    'Gielis süperşekli.': 'The Gielis supershape.',
    'Yonca düğümü boru.': 'A tube swept along a trefoil knot.',
    'Titreşim düğüm desenleri.': 'Vibration node patterns.',
    'Gül eğrisi.': 'The rose curve.',
    'Çift sarmallı elektronik kaos.': 'Double-scroll electronic chaos.',
    'Tek yüzlü şerit.': 'A one-sided strip.',
    'Sert, tek renk, yüksek kontrast.': 'Hard, single color, high contrast.',
    'Sıcak, yuvarlak, akışkan.': 'Warm, round, fluid.',
    'Hızlı, parçalı, glitchli.': 'Fast, fragmented, glitched.',
    'Kalın barlar, altın tonlar.': 'Thick bars in gold tones.',
    'Yumuşak, taneli, nostaljik.': 'Soft, grainy, nostalgic.',
    'Neon ızgara ve mor gökyüzü.': 'A neon grid under a purple sky.',
    'Sert kenarlar, şimşek.': 'Hard edges and lightning.',
    'Kömür ve kor.': 'Charcoal and embers.',
    'Sıcak, akışkan, akor renkli.': 'Warm, fluid, colored by the chord.',
    'Ağırbaşlı, altın oran.': 'Restrained, in gold.',
    'Neredeyse hareketsiz.': 'Almost motionless.',
    'Parlak, renkli, hareketli.': 'Bright, colorful, busy.',
    'Uzun yükselişler, geniş alan.': 'Long builds, wide space.',
    'Ağır düşüş, blok kayması.': 'Heavy drops, block displacement.',
    'Piksel ve sınırlı palet.': 'Pixels and a limited palette.',
    'Reaksiyon-difüzyon hissi.': 'The feel of reaction-diffusion.',
    'Tek çizgi, beyaz üstü siyah.': 'A single line, white on black.',
    'Sakin mavi, düzenli.': 'Calm blue, orderly.',
    'Altın ve siyah.': 'Gold and black.',
    'Yüksek doygunluk, geniş hareket.': 'High saturation, broad movement.',
    'Hizalama için ızgara ve kontrast.': 'A grid and contrast for alignment.',

    // ---- Katı geometri ----
    'Katı': 'Solid',
    'Dörtyüzlü': 'Tetrahedron',
    'Küp': 'Cube',
    'Sekizyüzlü': 'Octahedron',
    'Onikiyüzlü': 'Dodecahedron',
    'Yirmiyüzlü': 'Icosahedron',
    'Jeodezik Küre': 'Geodesic Sphere',
    'Alt Bölünme': 'Subdivision',
    'L-Sistem Ağaç': 'L-System Tree',
    'L-Sistem Eğrelti': 'L-System Fern',
    'Ejderha Eğrisi': 'Dragon Curve',
    'Hilbert Eğrisi (3B)': 'Hilbert Curve (3D)',
    'Barnsley Eğreltisi': 'Barnsley Fern',
    'Sierpinski Dörtyüzlü': 'Sierpinski Tetrahedron',
    'Sarmal IFS': 'Spiral IFS',
    'Açı': 'Angle',

    // ---- Yerleşik shader kitaplığı ----

    // ---- Hazır şablonlar ----
    'Hazır Şablonlar': 'Built-in Presets',
    'Kullanıma ve türe göre gruplanmış bitmiş sahneler. Tek tıkla uygulanır; ses, ekran, yayın ve aydınlatma ayarlarınıza dokunmaz.':
      'Finished scenes grouped by use and by genre. One click applies them, and your audio, display, streaming and lighting settings are left alone.',
    'Şablon kitaplığı yüklenemedi.': 'The template library could not be loaded.',
    'Tümü': 'All',
    'şablon adı ya da açıklaması': 'template name or description',
    'Aramaya uyan şablon yok.': 'No template matches the search.',
    'Şablon yalnızca sahneyi değiştirir: arkaplan, görselleştirici, palet, efekt zinciri, modülasyon ve geçiş. Ses aygıtı, ekran seçimi, yayın ve aydınlatma ayarlarınız olduğu gibi kalır.':
      'A template only changes the scene: background, visualizer, palette, effect chain, modulation and transition. Your audio device, display selection, streaming and lighting settings stay exactly as they are.',
    'Kulüp': 'Club',
    'Ambiyans': 'Ambient',
    'Yayın': 'Streaming',
    'Müzik': 'Music',
    'Ekran Koruyucu': 'Screensaver',
    'Tür': 'Type',
    'Etkinlik': 'Event',

    // ---- Kayıt ----
    'Kayıt ve Anlık Görüntü': 'Recording & Snapshot',
    'Ekranda göründüğü gibi kaydedin: canlı sesle, modülasyon, geçiş ve efektler dahil. MP4, WebM, GIF ve PNG.':
      'Record exactly what is on screen, with the live audio, including modulation, transitions and effects. MP4, WebM, GIF and PNG.',
    'Kayda Başla': 'Start Recording',
    'Durdur': 'Stop',
    'Kaydediliyor…': 'Saving…',
    'Dosya yazılıyor…': 'Writing file…',
    'Anlık Görüntü': 'Snapshot',
    'Biçim': 'Format',
    'MP4 (H.264)': 'MP4 (H.264)',
    'WebM': 'WebM',
    'GIF': 'GIF',
    'Kare Hızı': 'Frame Rate',
    'Süre Sınırı': 'Time Limit',
    'sınırsız': 'unlimited',
    'Bit Hızı': 'Bit Rate',
    'GIF Kare Hızı': 'GIF Frame Rate',
    'GIF Genişliği': 'GIF Width',
    'Anlık Görüntü Ölçeği': 'Snapshot Scale',
    'GIF iki geçişte üretilir: önce sahneye özel renk paleti çıkarılır, sonra o paletle kodlanır. Tek geçişte sonuç gözle görülür biçimde bantlanır.':
      'The GIF is made in two passes: a palette is derived from the scene, then the encode uses it. A single pass bands visibly.',
    'Kayıt paneldeki canlı önizlemeden alınır ve o anki sesle birlikte ekranda göründüğü gibi kaydedilir — modülasyon, geçişler, efektler dahil. Bir ses dosyasının tamamını yüksek çözünürlükte işlemek için Video Dışa Aktarma kartını kullanın.':
      'Recording is taken from the live preview in the panel and captures what is on screen with the audio playing at that moment — modulation, transitions and effects included. To render a whole audio file at full resolution, use the Video Export card.',
    'Kayıt motoru yok.': 'No recording engine.',
    'Önizleme yüzeyi hazır değil; bir an sonra yeniden deneyin.': 'The preview surface is not ready; try again in a moment.',
    'Önizleme yüzeyi hazır değil.': 'The preview surface is not ready.',
    'Görüntü alınamadı.': 'The image could not be captured.',
    'Kayıt tamamlandı.': 'Recording complete.',
    'Anlık görüntü kaydedildi.': 'Snapshot saved.',
    'Küçük resim kaydedildi.': 'Thumbnail saved.',
    'YouTube Küçük Resmi': 'YouTube Thumbnail',
    'Görünen kareden 1280×720 JPEG, 2 MB altında': '1280×720 JPEG of the frame on screen, under 2 MB',
    'Kaydetme iptal edildi.': 'Saving cancelled.',

    // ---- Katman grupları, maskeler, bayraklar ----
    'A/B Çapraz Geçiş Etkin': 'A/B Crossfade Enabled',
    'A/B Çapraz Geçiş': 'A/B Crossfade',
    'Fader': 'Fader',
    'Fader Eğrisi': 'Fader Curve',
    'Grup': 'Group',
    'Grup ve Fader': 'Group & Fader',
    'grup adı (boş = gruplanmamış)': 'group name (empty = ungrouped)',
    'Henüz grup yok. Bir katman seçip Grup ve Fader bölümünden bir grup adı yazın.':
      'No groups yet. Select a layer and type a group name under Group & Fader.',
    'Fader "A" ve "B" gruplarına atanmış katmanları karşılıklı kısar. Bir katman seçip Grup ve Fader bölümüne A ya da B yazın.':
      'The fader trades off layers assigned to the "A" and "B" groups. Select a layer and put A or B in its Group & Fader section.',
    'Grup faderı katman saydamlığıyla çarpılır; katmanın kendi ayarı korunur.':
      'The group fader multiplies layer opacity; the layer keeps its own setting.',
    'Aynı gruptaki katmanlar Gruplar sekmesindeki tek fader ile birlikte kısılır. Doğrusal bir fader görsel olarak doğrusal davranmaz; üstel eğri gerçek bir kısma hissi verir.':
      'Layers in the same group are driven together by the single fader on the Groups tab. A linear fader does not look linear; the exponential curve gives a real sense of fading.',
    'Grubu sustur': 'Mute group',
    'Solo — yalnızca solo katmanlar çizilir': 'Solo — only soloed layers are drawn',
    'Sessiz — katmanı ayarlarını kaybetmeden gizler': 'Mute — hides the layer without losing its settings',
    'Kilit — kazara düzenlemeyi engeller': 'Lock — prevents accidental edits',
    'Maske': 'Mask',
    'Şekil': 'Shape',
    'Dikdörtgen': 'Rectangle',
    'Elips': 'Ellipse',
    'Doğrusal Gradyan': 'Linear Gradient',
    'Işınsal Gradyan': 'Radial Gradient',
    'Maske için başka katman yok.': 'There is no other layer to use as a mask.',
    'Tersine Çevir': 'Invert',
    'Maske katmanın kendi tuvaline uygulanır; dönüşümle birlikte hareket etmez ve karışım modundan bağımsızdır. Shader tabanlı katmanlarda (Studio, gradyan) 2B maske uygulanamaz.':
      'The mask is applied to the canvas of the layer itself, so it does not move with the transform and is independent of the blend mode. A 2D mask cannot be applied to shader-based layers (Studio, gradient).',
    '— efekt ekle —': '— add effect —',
    'Ekle': 'Add',
    'Bu zincir yalnızca bu katmana uygulanır; sahnenin geneline uygulanan Efekt Zinciri sekmesinden bağımsızdır.':
      'This chain applies to this layer only, independently of the scene-wide Effect Chain tab.',
    'Yapıştır': 'Paste',
    'Katmanı panoya al; başka bir sahnede yapıştırılabilir': 'Copy the layer to the clipboard; it can be pasted into another scene',

    // ---- Metin ve şarkı sözü ----
    'Metin ve Şarkı Sözü': 'Text & Lyrics',
    'Sabit metin, zamanlanmış şarkı sözü (LRC / SRT, karaoke vurgusuyla) ya da çalan parça bilgisi.':
      'Static text, timed lyrics (LRC / SRT with karaoke highlighting), or the currently playing track.',
    'Metin Etkin': 'Text Enabled',
    'Kayan Yazı': 'Marquee',
    'Kayma Hızı': 'Scroll Speed',
    'Uzun Yazıyı Kaydır': 'Scroll Long Text',
    'Kaydırma Hızı': 'Scroll Speed',
    'Yazı bu genişliğe sığmazsa ileri geri kayar. Kayan yazı açıkken o döngü kullanılır.':
      'Text wider than this box scrolls back and forth. When marquee is on, that loop is used instead.',
    'Yazı ekrana ya da bu genişliğe sığmazsa kutu ekranın içinde kalır ve yazı ileri geri kayar. Kayan yazı açıkken o döngü kullanılır.':
      'If the text does not fit the screen or this width, the box stays on screen and the text scrolls back and forth. When marquee is on, that loop is used instead.',
    'Söylenen kısmı boyar. Sabit yazı ve çalan parça bu rengi kullanmaz.':
      'Colors the part being sung. Static text and now playing do not use this color.',
    'Başlık': 'Title',
    'Sanatçı': 'Artist',
    'Dosya': 'File',
    'yüklü dosya yok': 'no file loaded',
    'Söz Dosyası Yükle': 'Load Lyrics File',
    'Temizle': 'Clear',
    'Çalan Parçayı İzle': 'Follow the Playing Track',
    'Eşleme': 'Matching',
    'Tam Eşleme': 'Exact Match',
    'Kısmen Eşleme': 'Partial Match',
    'Söz Kütüphanesi': 'Lyrics Library',
    'Söz Kütüphanesine Ekle': 'Add Lyrics to Library',
    'Çalan Parçayı Yaz': 'Write the Playing Track',
    'Kütüphanede söz yok. LRC veya SRT ekleyin.': 'No lyrics in the library yet. Add an LRC or SRT file.',
    'Söz kütüphanesindeki dosyayla eşleşir ve çalan parçanın süresiyle gider.': 'Matches a file in the lyrics library and follows the playing track position.',
    'Açık ekranlar bu saatle birlikte gider. Durdur başa alır.': 'Open screens follow this clock. Stop returns to the start.',
    'Düzenle': 'Edit',
    'Sözü Düzenle': 'Edit Lyrics',
    'Düzenlemeye dön': 'Back to editing',
    'Düzenleyici kapatılsın mı?': 'Close the editor?',
    'Kaydedilmemiş değişiklikler silinecek.': 'Unsaved changes will be discarded.',
    'Söz kaldırılsın mı?': 'Remove these lyrics?',
    'Bu söz kütüphaneden kaldırılacak. Düzenleyicide yaptığınız değişiklikler de silinir; içe aktardığınız özgün dosya olduğu yerde kalır.': 'These lyrics will be removed from the library, along with any changes made in the editor. The original file you imported stays where it is.',
    'Bu metin kütüphanedeki kopyadır. Kaydetmek bu kopyayı değiştirir; içe aktardığınız özgün dosya olduğu yerde kalır.': 'This is the copy stored in the library. Saving changes that copy. The original file you imported stays where it is.',
    'Söz dosyası okunamadı.': 'The lyrics file could not be read.',
    'Söz kaydedilemedi.': 'The lyrics could not be saved.',
    'Söz boş olamaz.': 'Lyrics cannot be empty.',
    'Söz çok büyük.': 'The lyrics file is too large.',
    'Söz kaydedildi.': 'Lyrics saved.',
    'Düzenleme kullanılamıyor.': 'Editing is unavailable.',
    'Eşleşen söz': 'Matched lyrics',
    'Oynatıcı sözü': 'Player lyrics',
    'Eşleşme yok': 'No match',
    'Parça algılanmadı': 'No track detected',
    'LRC ve SRT desteklenir; biçim dosyanın içeriğinden anlaşılır. Gelişmiş LRC dosyasındaki kelime zamanları varsa karaoke vurgusu kelime kelime ilerler, yoksa satır boyunca düzgün akar.':
      'LRC and SRT are both supported, and the format is detected from the file contents. If enhanced LRC word timings are present the karaoke highlight moves word by word; otherwise it sweeps evenly across the line.',
    'LRC ve SRT desteklenir; biçim dosyanın içeriğinden anlaşılır. Gelişmiş LRC\'deki kelime zamanları varsa karaoke vurgusu kelime kelime ilerler, yoksa satır boyunca düzgün akar.':
      'LRC and SRT are supported; format is detected from file content. If word timings exist in enhanced LRC, karaoke highlighting advances word-by-word, otherwise it flows smoothly across the line.',
    'Sistem': 'System',
    'Serif': 'Serif',
    'Tek Aralıklı': 'Monospace',
    'Ağır Başlık': 'Heavy Display',
    'Yuvarlak': 'Rounded',
    'Kendi Rengim': 'Custom Color',
    'Metin Rengi': 'Text Color',
    'Vurgu Rengi': 'Highlight Color',
    'Renkler sahne paletinden alınır; palet değişince metin de değişir.':
      'Colors come from the scene palette, so changing the palette changes the text too.',
    'Hareket ve Ses': 'Motion & Audio',
    'Giriş': 'Entrance',
    'Giriş Süresi': 'Entrance Duration',
    'Titreşim': 'Jitter',
    'Harf Harf Tepki': 'Per-Character Response',
    'Harf Yükselmesi': 'Character Lift',
    'satır okundu (LRC)': 'lines read (LRC)',


    'Metin': 'Text',
    'Metin / Şarkı Sözü': 'Text / Lyrics',
    'Metin Kaynağı': 'Text Source',
    'Yazı Metni': 'Text Content',
    'Yazı Boyutu': 'Font Size',
    'Örn: Bohemian Rhapsody': 'e.g. Bohemian Rhapsody',
    'Örn: Queen': 'e.g. Queen',
    'Örn: Sanatçı Adı': 'e.g. Artist Name',
    'Örn: Şarkı Başlığı': 'e.g. Song Title',
    'Örn: Şarkı Adı': 'e.g. Song Name',

    // ---- Çalan Parça (Now Playing) ve Şeffaf Arkaplan ----
    'Bilgisayarda çalan parçayı ekrana getirir: ad, sanatçı, geçen ve kalan süre, ilerleme çubuğu. Sürekli görünebilir ya da yalnızca parça değişince canlandırmayla belirir.':
      'Brings the currently playing track to the screen: title, artist, elapsed and remaining time, progress bar. Can stay visible continuously or appear with an animation only on track change.',
    'Şeffaf Arkaplan': 'Transparent Background',
    'Tam Ekran (Görev Çubuğu Dahil)': 'Full Display (Include Taskbar)',
    'Kapalıyken görselleştirici Windows görev çubuğunun dışında kalır (çalışma alanı). Açıkken tüm ekranı — görev çubuğu dahil — kaplar. Yalnızca şeffaf arkaplanda gerekir; opak tam ekran zaten görev çubuğunu örter. Canlı uygulanır; pencere yeniden kurulmaz.':
      'When off, the visualizer stays outside the Windows taskbar (work area). When on, it covers the full display — including the taskbar. Only needed with a transparent background; opaque fullscreen already covers the taskbar. Applies live; windows are not recreated.',
    'Şeffaf arkaplan açık: doku alfa kanalı ile gider. Alıcıda (OBS Spout Kaynağı, Resolume) ön-çarpımlı alfa / şeffaf zemin seçeneğini açın; aksi halde siyah zemin görünür.':
      'Transparent background is on: the texture includes an alpha channel. In the receiver (OBS Spout Source, Resolume) enable premultiplied alpha / transparent background, otherwise you will see a black fill.',
    'Şeffaf arkaplan Spout/Syphon çıkışına uygulanmaz (GPU dokusu alfa taşımıyor). Yerel pencere ve OBS tarayıcı kaynağı şeffaf kalır; bu çıkış sahneyi opak basar.':
      'Transparent background is not applied to Spout/Syphon (the GPU texture cannot carry alpha). The local window and OBS browser source stay transparent; this output paints the scene opaque.',
    'Şeffaf arkaplan açıkken görselleştirici pencerenin arkası görünür: düz renk arkaplan boyanmaz, arkaplan efektlerinin koyu yerleri saydamlaşır. Yayın katmanı (OBS) ve Spout/Syphon aynı ayarı kullanır. Pencere şeffaflığı doğuşta kilitlendiği için açık görselleştirici pencereleri bu anahtarla yeniden kurulur.':
      'When transparent background is on, the desktop behind the visualizer window shows through: a solid color background is not painted, and the dark parts of background effects turn transparent. The streaming overlay (OBS) and Spout/Syphon use the same setting. Window transparency is locked at creation, so open visualizer windows are recreated when you toggle this.',
    'Şeffaf arkaplan bu katmanın koyu yerlerini saydamlar. Görselleştirici penceresi, yayın ve Spout aynı ayarı paylaşır; açık pencereler bu anahtarla yeniden kurulur.':
      'Transparent background keys out this layer’s dark areas. The visualizer window, streaming overlay and Spout share the same setting; open windows are recreated when you toggle this.',
    'Görselleştirici penceresi, yayın katmanı ve Spout/Syphon aynı anahtarı kullanır. Açık bir görselleştirici varsa pencereler bu ayara göre yeniden kurulur.':
      'The visualizer window, streaming overlay and Spout/Syphon share this switch. If a visualizer is open, its windows are recreated to match.',
    'Şeffaf arkaplan uygulama ayarıyla aynıdır: açıksa düz zemin boyanmaz, efektlerin koyu yerleri saydamlaşır; kapalıysa sahne olduğu gibi yayına girer.':
      'Transparent background is the same app setting: when on, a solid fill is not painted and dark parts of effects turn transparent; when off, the scene streams as you see it.',
    'Tek bir kaynak için adrese ?transparent=0 (opak) veya ?transparent=1 (şeffaf) ekleyebilirsiniz; ?fps=30 veya ?scale=0.75 ile o kaynağın yükünü ayrıca düşürebilirsiniz.':
      'For a single source you can add ?transparent=0 (opaque) or ?transparent=1 (transparent) to the address; use ?fps=30 or ?scale=0.75 to reduce that source’s load.',
    'Saydamlık Eşiği': 'Transparency Threshold',
    'Arkaplan efektinin bu parlaklığın altında kalan yerleri masaüstünü gösterir: siyah tamamen saydam, eşiğin üstü tamamen görünür. Canlı uygulanır.':
      'Parts of the background effect darker than this show the desktop: black is fully transparent, anything above the threshold fully visible. Applies live.',
    'Sistemden Oku': 'Read from System',
    'Elle Yaz': 'Manual Entry',
    'Sürekli Görünsün': 'Always Visible',
    'Parça Değişince': 'On Track Change',
    'Hızlı': 'Fast',
    'Yavaş': 'Slow',
    'Modern': 'Modern',
    'OG (Klasik)': 'OG (Classic)',
    'Daktilo': 'Typewriter',
    'Metin Katmanıyla Aynı': 'Same as Text Layer',
    'Doldur (kırp)': 'Fill (crop)',
    'Sığdır (kenar boşluğu)': 'Fit (letterbox)',
    'Esnet': 'Stretch',
    'Konum X': 'Position X',
    'Konum Y': 'Position Y',
    'Dönüş (°)': 'Rotation (°)',
    'Yatay Çevir': 'Flip Horizontally',
    'Kırp: Sol': 'Crop: Left',
    'Kırp: Sağ': 'Crop: Right',
    'Kırp: Üst': 'Crop: Top',
    'Kırp: Alt': 'Crop: Bottom',
    'Kırpma Sonu (sn, 0 = dosya sonu)': 'Out Point (s, 0 = end of file)',
    'Donuk Kare': 'Freeze Frame',
    'Konum, ölçek ve dönüş bir otomasyon parçasıyla anahtar karelenebilir (hedef: bu klibin Konum X/Y, Ölçek, Dönüş). Geri oynatma kare kare sarar; uzun ve seyrek anahtar kareli videolarda ileri oynatmadan daha az akıcıdır.': 'Position, scale and rotation can be keyframed with an automation track (target: Position X/Y, Scale and Rotation of this clip). Reverse playback seeks frame by frame; on long videos with sparse keyframes it is less smooth than forward playback.',
    'Görüntüyü Sıfırla': 'Reset Picture',
    'Dönüşüm, kırpma, sığdırma, döngü ve oynatma ayarlarını varsayılana al': 'Reset transform, crop, fit, loop and playback settings',
    'Aynı videonun hemen ardındaki parçasını bu klibe kat (bölmenin tersi)': 'Merge the next piece of the same video into this clip (the opposite of split)',
    'Birleştirilecek bitişik parça yok (aynı video, aynı hız, kesintisiz).': 'No adjacent piece to join (same video, same speed, continuous).',
    'Sonraki parçayla birleştir': 'Join with Next Piece',
    'Seçili klibi sil ve arkadaki boşluğu kapat': 'Delete the selected clip and close the gap behind it',
    'Klip Konum X': 'Clip Position X',
    'Klip Konum Y': 'Clip Position Y',
    'Klip Ölçeği': 'Clip Scale',
    'Klip Dönüşü': 'Clip Rotation',
    'Klip Hızı (rampa)': 'Clip Speed (ramp)',
    'Videonun Sesi': 'Video Sound',
    'Ses yalnız bu panelden, seçili çıkış aygıtında çalar; çıkış pencereleri sessiz kalır. Konumu ilk çıkış penceresindeki videoyu izler, yoksa önizlemeyi. Görselleştirici bu sese de tepki verir.': 'The sound plays only from this panel, on the selected output device; output windows stay silent. It follows the video in the first output window, or the preview when none is open. The visualizer reacts to this sound too.',
    'Video klip sesi': 'Video clip audio',
    'Video sesi': 'Video audio',
    'Klip Sesi': 'Clip Audio',
    'Ses Kazancı (dB)': 'Audio Gain (dB)',
    'Ses Girişi (sn)': 'Audio Fade In (s)',
    'Ses Çıkışı (sn)': 'Audio Fade Out (s)',
    'Ses yalnız bu panelden çalar; çıkış pencereleri sessiz kalır. Dışa aktarmaya ve görselleştiriciye girer.': 'The audio plays only from this panel; output windows stay silent. It goes into the export and drives the visualizer.',
    'Ses klibin hızında, perde korunarak çalar.': 'The audio follows the clip speed with the pitch preserved.',
    'Bu videoda ses akışı yok; klip sessiz kalır.': 'This video has no audio stream; the clip stays silent.',
    'Nabız (tetikte büyü)': 'Pulse (grow on trigger)',
    'Yatay Esneme': 'Horizontal Stretch',
    'Genel Düzey': 'Overall Level',
    'Hi-hat (tetik)': 'Hi-hat (trigger)',
    'Spektrum 1 (en alçak)': 'Spectrum 1 (lowest)',
    'Spektrum 2': 'Spectrum 2',
    'Spektrum 3': 'Spectrum 3',
    'Spektrum 4': 'Spectrum 4',
    'Spektrum 5': 'Spectrum 5',
    'Spektrum 6': 'Spectrum 6',
    'Spektrum 7': 'Spectrum 7',
    'Spektrum 8 (en tiz)': 'Spectrum 8 (highest)',
    'Bas Davulla Nabız': 'Pulse on Kick',
    'Tizle Titreşim': 'Shake with Treble',
    'Ortayla Esne': 'Stretch with Mid',
    'Bu tepkiyi ekle': 'Add this reaction',
    'Bir şekilde en çok 3 tepki olabilir.': 'A shape can have at most 3 reactions.',
    'Hazır tepkiler': 'Ready-made reactions',
    'Şekil şu an sese tepki vermiyor. Yukarıdan hazır bir tepki seçin ya da "Tepki Ekle" ile kendiniz kurun.': 'The shape does not react to audio yet. Pick a ready-made reaction above or build one with "Add Reaction".',
    'Tepkiyi kaldır': 'Remove reaction',
    'Etki': 'Effect',
    'Tepki Ekle': 'Add Reaction',
    'Kaynaklar modülasyon motorunun ortak değerleridir: aynı vuruş algılayıcısı ve davul tetikleri. Daha ince ayar için Modülasyon matrisinde şeklin alanlarını hedef seçebilirsiniz.': 'Sources are the shared values of the modulation engine: the same beat detector and drum triggers. For finer control, pick the shape fields as targets in the Modulation matrix.',
    'Vurgu': 'Accent',
    'Çerçeve': 'Frame',
    'Rozet': 'Badge',
    'Ayraç': 'Divider',
    'İşaretçi Ok': 'Pointer Arrow',
    'Bir katmanda en çok 64 şekil olabilir.': 'A layer can hold at most 64 shapes.',
    'Henüz şekil yok': 'No shapes yet',
    'Aşağıdaki "Şekil Ekle" ile bir dikdörtgen, daire, ok ya da alt bant gibi hazır bir tasarım ekleyin.': 'Use "Add Shape" below to add a rectangle, circle, arrow or a ready-made design such as a lower third.',
    'Şekil Ekle': 'Add Shape',
    'Temel şekiller': 'Basic shapes',
    'Hazır tasarımlar': 'Ready-made designs',
    'Öne getir': 'Bring forward',
    'Arkaya gönder': 'Send backward',
    'Şekil adı': 'Shape name',
    'Sola hizala': 'Align left',
    'Yatayda ortala': 'Center horizontally',
    'Sağa hizala': 'Align right',
    'Üste hizala': 'Align top',
    'Dikeyde ortala': 'Center vertically',
    'Alta hizala': 'Align bottom',
    'Gölge, bulanıklık sıfırdan büyükken çizilir.': 'The shadow is drawn when the blur is above zero.',
    'Daha ince ayar için Modülasyon matrisinde bu şeklin alanlarını hedef olarak seçebilirsiniz.': 'For finer control, pick this shape\'s fields as targets in the Modulation matrix.',
    'Daire / Elips': 'Circle / Ellipse',
    'Ok': 'Arrow',
    'Çokgen': 'Polygon',
    'Henüz şekil yok. Aşağıdan bir şekil ekleyin.': 'No shapes yet. Add one below.',
    'Şekil ekle': 'Add shape',
    'Öne': 'Forward',
    'Şekli bir öne al': 'Bring the shape forward',
    'Arkaya': 'Backward',
    'Şekli bir arkaya al': 'Send the shape backward',
    'Görünür': 'Visible',
    'Ok Başı': 'Arrowhead',
    'Dolu Üçgen': 'Filled Triangle',
    'Baş Boyu': 'Head Size',
    'İki Uçta': 'Both Ends',
    'Tema': 'Theme',
    'Doğrusal Degrade': 'Linear Gradient',
    'Dairesel Degrade': 'Radial Gradient',
    'Dolgu Rengi': 'Fill Color',
    'Dolgu Rengi (Özel)': 'Fill Color (Custom)',
    'İkinci Renk': 'Second Color',
    'İkinci Renk (Özel)': 'Second Color (Custom)',
    'Degrade Açısı': 'Gradient Angle',
    'Kenar Rengi': 'Stroke Color',
    'Kenar Rengi (Özel)': 'Stroke Color (Custom)',
    'Renk (Özel)': 'Color (Custom)',
    'Çizgi Deseni': 'Line Pattern',
    'Kesik': 'Dashed',
    'Noktalı': 'Dotted',
    'Kesik-Nokta': 'Dash-Dot',
    'Uç': 'Cap',
    'Birleşim': 'Join',
    'Sivri': 'Miter',
    'Gölge Yatay': 'Shadow X',
    'Gölge Dikey': 'Shadow Y',
    'Gölge Rengi': 'Shadow Color',
    'Gölge Saydamlığı': 'Shadow Opacity',
    'Bindirme': 'Overlay',
    'Basla Büyü': 'Scale with Bass',
    'Düzeyle Parla': 'Glow with Level',
    'Tepki Miktarı': 'Reaction Amount',
    'İçe aktarılan yazı tipi': 'Imported font',
    'Değişken': 'Variable',
    'stil': 'styles',
    'Yazı tipi ara': 'Search fonts',
    'İçe Aktar…': 'Import…',
    'TTF, OTF, WOFF ya da WOFF2 dosyası ekle (sürükleyip bırakmak da olur)': 'Add a TTF, OTF, WOFF or WOFF2 file (drag and drop works too)',
    'Sistem yazı tiplerini yeniden tara': 'Scan the system fonts again',
    'Yazı tipleri': 'Fonts',
    'Son kullanılanlar': 'Recent',
    'İçe aktarılan': 'Imported',
    'Eşleşen yok': 'No matches',
    'Henüz yok. "İçe Aktar…" ile ya da dosyayı buraya bırakarak ekleyin.': 'None yet. Add one with "Import…" or by dropping a file here.',
    'Sistem yazı tipleri okunuyor…': 'Reading system fonts…',
    'Kitaplıktan kaldır': 'Remove from library',
    'geçerli sahne': 'current scene',
    'Bu yazı tipi kullanılıyor:': 'This font is in use:',
    'Kaldırırsanız metin yedek yazı tipiyle çizilir.': 'If you remove it, the text is drawn with the fallback font.',
    'Yol': 'Path', 'grup': 'group',
    'Sarma Kopyası': 'Seek Copy', 'Kopyayı Oluştur': 'Create Copy', 'Kopyayı Kaldır': 'Remove Copy', 'Dosya inceleniyor…': 'Inspecting the file…',
    'Aynı çözünürlükte, her saniye anahtar kareli bir kopya. Varken canlı oynatma ve sarma onu kullanır; dışa aktarma her zaman özgün dosyayı okur. Özgün dosya değişmez.': 'A copy at the same resolution with a keyframe every second. While it exists, live playback and seeking use it; export always reads the original file. The original file is not changed.',
    'Anahtar kare aralığı (en uzun)': 'Keyframe interval (longest)',
    'Kopya hazır; canlı oynatma onu kullanıyor.': 'The copy is ready; live playback uses it.',
    'Kopya hazırlanıyor:': 'Preparing the copy:',
    'Kopya yapılamadı.': 'The copy could not be made.',
    'Kopya iptal edildi.': 'The copy was cancelled.',
    'Anahtar kareler seyrek: sarma yavaş olabilir, kopya önerilir.': 'Keyframes are sparse: seeking may be slow, a copy is recommended.',
    'Sarma için kopya gerekmiyor.': 'No copy is needed for seeking.',
    'Başka bir kopya hazırlanıyor; bitince yeniden deneyin.': 'Another copy is being prepared; try again when it finishes.',
    'Dosya incelenemedi.': 'The file could not be inspected.',
    'Çok Dar (%50)': 'Ultra Condensed (50%)', 'Daha Dar (%62,5)': 'Extra Condensed (62.5%)', 'Dar (%75)': 'Condensed (75%)',
    'Biraz Dar (%87,5)': 'Semi Condensed (87.5%)', 'Normal (%100)': 'Normal (100%)', 'Biraz Geniş (%112,5)': 'Semi Expanded (112.5%)',
    'Geniş (%125)': 'Expanded (125%)', 'Daha Geniş (%150)': 'Extra Expanded (150%)', 'Çok Geniş (%200)': 'Ultra Expanded (200%)',
    'Yazı tipi kitaplıktan kaldırılacak.': 'The font will be removed from the library.',
    'Yazı tipi kaldırılsın mı?': 'Remove font?',
    'yazı tipi eklendi': 'fonts added',
    'yazı tipi': 'fonts',
    'zaten kitaplıkta': 'already in the library',
    'Yazı tipini değiştir': 'Change font',
    'İçe aktarılan yazı tipi bu bilgisayarda yok; yedek yazı tipiyle çiziliyor. Dosyayı yeniden içe aktarın ya da başka bir yazı tipi seçin.': 'The imported font is not on this computer; the fallback font is used. Import the file again or choose another font.',
    'Bu yazı tipi bu bilgisayarda yüklü değil; yedek yazı tipiyle çiziliyor.': 'This font is not installed on this computer; the fallback font is used.',
    'yazı tipi dosyası değil (TTF, OTF, WOFF, WOFF2)': 'not a font file (TTF, OTF, WOFF, WOFF2)',
    'dosya boş ya da 32 MB sınırını aşıyor': 'the file is empty or larger than 32 MB',
    'dosya okunamadı': 'the file could not be read',
    'eklenemedi': 'could not be added',
    'Yazı Tipi İçe Aktar': 'Import Fonts',
    'Sistemden okunamıyor': 'Cannot read from system',
    'Sistemden okuma yalnızca Windows’ta çalışıyor': 'System reading is only supported on Windows',
    'Şu anda bir şey çalmıyor': 'Nothing is currently playing',
    '(adsız)': '(untitled)',
    'okunuyor…': 'reading…',
    'Bilgi işletim sisteminin medya oturumundan okunur; Spotify, YouTube Music, tarayıcı ve çoğu oynatıcı desteklenir. Okunan bilgi bu bilgisayardan dışarı çıkmaz.':
      'Information is read from the operating system media session; Spotify, YouTube Music, browsers, and most media players are supported. Read data never leaves this machine.',
    'Albüm': 'Album',
    'Görünürlük': 'Visibility',
    'Ne Zaman': 'When',
    'Sabit durmak yerine yalnızca yeni parçaya geçince belirir, bir süre kalır ve söner.':
      'Instead of staying static, appears only when advancing to a new track, stays for a duration, then fades out.',
    'Ekranda Kalma': 'Hold Duration',
    'Gösterilecek Alanlar': 'Fields to Display',
    'Oynatıcı Adı': 'Player App Name',
    'Geçen Süre': 'Elapsed Time',
    'Kalan Süre': 'Remaining Time',
    'Toplam Süre': 'Total Duration',
    'İlerleme Çubuğu': 'Progress Bar',
    'Parça ve Sanatçı Tek Satırda': 'Track and Artist on One Line',
    'Ayırıcı': 'Separator',
    'Süre Ayırıcı': 'Time Separator',
    'Her alan tek tek kapatılabilir: yalnızca parça adı, yalnızca süre ya da yalnızca çubuk gösterilebilir.':
      'Each field can be toggled individually: show only the track name, only the time, or only the progress bar.',
    'Parça adı, sanatçı ve albüm tek tek kapatılabilir.':
      'Track title, artist, and album can each be turned off.',
    'Yazı ve Yerleşim': 'Typography & Layout',
    'Kalıp': 'Preset Style',
    'Büyük Harf': 'Uppercase',
    'Satır Aralığı': 'Line Gap',
    'En Fazla Genişlik': 'Maximum Width',
    'Uzun Adları Kaydır': 'Scroll Long Titles',
    'Bölme Sayısı': 'Segment Count',
    'kesintisiz': 'continuous',
    'Yazıyla Arası': 'Gap from Text',
    'Zemin Koyuluğu': 'Background Darkness',
    'Kendi Renklerim': 'Custom Colors',
    'İkincil Yazı': 'Secondary Text',
    'Çubuk': 'Progress Bar',
    'Etkin': 'Enabled',
    'Canlı Medya': 'Live Media',
    'Yedek Başlık': 'Fallback Title',
    'Yedek Sanatçı': 'Fallback Artist',
    'Yedek Parça Adı': 'Fallback Track Title',
    'Sistemden Otomatik Doldur': 'Auto Fill from System',
    'Yalnızca Windows': 'Windows Only',
    'Bu özellik şu anda yalnızca Windows (SMTC) üzerinde desteklenmektedir.':
      'This feature is currently only supported on Windows (SMTC).',
    'Sistem medya oturumunu (SMTC) otomatik okuma şu anda yalnızca Windows’ta desteklenmektedir. Başlık ve sanatçı bilgilerini aşağıdan elle girebilirsiniz.':
      'Automatic reading of the system media session (SMTC) is currently only supported on Windows. You can manually enter title and artist details below.',
    'Sistem medya oturumundan (Spotify, YouTube vb.) çalan parça otomatik okunur. Çalmadığında aşağıdaki yedek bilgiler gösterilir.':
      'The playing track is automatically read from the system media session (Spotify, YouTube, etc.). When nothing is playing, the fallback details below are shown.',
    'Sistem medya oturumundan (Spotify, YouTube, tarayıcı vb.) çalan parça otomatik okunur. Çalan bir şey olmadığında yukarıdaki yedek bilgiler gösterilir.':
      'The playing track is automatically read from the system media session (Spotify, YouTube, browser, etc.). When nothing is playing, the fallback details above are shown.',
    'Sistemde çalan aktif parça bulunamadı.': 'No active playing track found on the system.',
    'Sistemde şarkı yokken gösterilecek başlık': 'Title to display when no song is playing on the system',
    'Sistemde şarkı yokken gösterilecek sanatçı': 'Artist to display when no song is playing on the system',
    'Şu an sistemde çalan parçanın başlık ve sanatçısını aşağıdaki yedek kutularına yazar.':
      'Writes the title and artist of the currently playing track into the fallback boxes below.',
    'Çalan parçanın adını ve sanatçısını aşağıdaki yedek kutularına aktarır.':
      'Transfers the title and artist of the playing track to the fallback boxes below.',
    'Çalan parça bilgileri yedek alanlara aktarıldı.': 'Playing track details transferred to fallback fields.',
    'Resim Kaynağı': 'Image Source',
    'Yalnızca çalan şarkının albüm kapağı/resmi gösterilir. Şarkı sözü / çalan parça sistemi aktifken şarkı çalınca otomatik devreye girer.':
      'Only the album cover/artwork of the playing track is shown. Automatically activates when a song plays while the lyrics / now-playing system is active.',
    'Yatay Konum (X)': 'Horizontal Position (X)',
    'Dikey Konum (Y)': 'Vertical Position (Y)',
    'Çalan Şarkıyı Alanlara Doldur': 'Fill Fields with Playing Track',
    'Çalan Şarkıyı Doldur (': 'Fill Playing Track (',
    'Çalan Şarkıyı Alanlara Doldur (': 'Fill Fields with Playing Track (',
    'Renkler sahne paletinden alınır; palet değişince yazı da değişir.':
      'Colors come from the scene palette, so changing the palette changes the text too.',
    'Şu anda sistemde çalan parça yok (yedek kullanılır)':
      'No track currently playing on system (using fallback)',
    'Şu anda sistemde çalan parça algılanmadı (yedek kullanılır)':
      'No track currently detected on system (using fallback)',
    'Otomatik (Şarkı resmi varsa göster, yoksa özel)':
      'Auto (Show track artwork if available, otherwise custom)',
    'Özel Resim (Yalnızca seçilen dosya)':
      'Custom Image (Selected file only)',
    'Sadece Çalan Şarkı Resmi':
      'Track Artwork Only',
    'Logo Seç': 'Choose Logo',
    'Logoyu Değiştir': 'Change Logo',
    'Çalan Şarkı Kapağı': 'Playing Track Artwork',
    'Özel resim modu: Şarkı çalsa dahi her zaman bu özel görsel gösterilir.':
      'Custom image mode: This custom image is always shown even if a track is playing.',
    'Yalnızca çalan şarkının albüm kapağı/resmi gösterilir. Şarkı sözü / çalan parça sistemi aktifken parça çalınca otomatik devreye girer.':
      'Only the album cover/artwork of the playing track is shown. Automatically activates when a song plays while the lyrics / now-playing system is active.',
    'Arka plan kontrol durumu, Dynamic Lighting etkinleştirildiğinde izlenir.':
      'Background control status is monitored when Dynamic Lighting is enabled.',
    'Renk Çeşitliliği': 'Color Variety',
    'Sıfırla': 'Reset',
    'Yüklendi.': 'Loaded.',
    'Medya': 'Media',
    'Studio Preset': 'Studio Preset',
    'Çıkışı': 'Output',
    'Ekranla Eşitle': 'Sync to Display',
    'CaYaDev SoundVisualizer Ayarlarını İçe Aktar': 'Import CaYaDev SoundVisualizer Settings',
    'Ayarlar dışa aktarılamadı:': 'Could not export settings:',
    'Ayarlar içe aktarılamadı:': 'Could not import settings:',
    'Panel başlatılamadı': 'Could not initialize panel',
    'Uygulamayı yeniden başlatın. Sorun sürerse aşağıdaki ayrıntıyı bildirin.':
      'Restart the application. If the issue persists, report the details below.',
    'Varsayılandan farklı': 'Modified from default',
    'Ses aygıtları tanılanıyor…': 'Diagnosing audio devices…',
    'Ses aygıtı algılanamadı.': 'Audio device could not be detected.',
    'Ses aygıtı algılama zaman aşımına uğradı. Windows Ses hizmetini ve bağlı aygıtları kontrol edin.':
      'Audio device detection timed out. Check Windows Audio service and connected devices.',
    'Ses aygıtı algılama zaman aşımına uğradı. PulseAudio veya PipeWire servisini ve bağlı aygıtları kontrol edin.':
      'Audio device detection timed out. Check the PulseAudio or PipeWire service and connected devices.',
    'Ses aygıtı algılama zaman aşımına uğradı. macOS Ses ayarlarını ve bağlı aygıtları kontrol edin.':
      'Audio device detection timed out. Check macOS Sound settings and connected devices.',
    'Etkin ses aygıtı bulunamadı. Windows Ses ayarlarını kontrol edin ve aygıtı yeniden bağlayın.':
      'No active audio device found. Check Windows Audio settings and reconnect the device.',
    'Etkin ses aygıtı bulunamadı. PulseAudio veya PipeWire çalışıyor mu ve bir monitor kaynağı görünüyor mu kontrol edin.':
      'No active audio device found. Check that PulseAudio or PipeWire is running and a monitor source is available.',
    'Etkin ses aygıtı bulunamadı. macOS Ses ayarlarını kontrol edin ve aygıtı yeniden bağlayın.':
      'No active audio device found. Check macOS Sound settings and reconnect the device.',
    'Windows ses sistemine erişimi engelledi. Ses gizlilik/güvenlik ayarlarını kontrol edip uygulamayı yeniden başlatın.':
      'Windows blocked access to audio system. Check audio privacy/security settings and restart the application.',
    'Ses alt sistemine erişim engellendi. PulseAudio/PipeWire izinlerini kontrol edip uygulamayı yeniden başlatın.':
      'Access to the audio subsystem was denied. Check PulseAudio/PipeWire permissions and restart the application.',
    'macOS ses alt sistemine erişimi engelledi. Ses ve Gizlilik ayarlarını kontrol edip uygulamayı yeniden başlatın.':
      'macOS blocked access to the audio subsystem. Check Sound and Privacy settings and restart the application.',
    'Ses yardımcı dosyaları kurulumda eksik. Uygulamayı yeniden kurun veya onarın.':
      'Audio helper files missing from installation. Reinstall or repair the application.',
    'Ses yardımcı süreci başlatılamadı.': 'Could not start audio helper process.',
    'Ses yardımcı süreci beklenmedik şekilde kapandı.': 'Audio helper process exited unexpectedly.',
    'Ses yardımcı süreci geçersiz veri döndürdü.': 'Audio helper process returned invalid data.',
    'Native ses modülü eksik. Uygulamayı yeniden kurun veya onarın.':
      'Native audio module missing. Reinstall or repair the application.',
    'Native ses modülü bu Node.js sürümüyle uyumsuz. Node.js LTS ve uygulamayı yeniden kurun.':
      'Native audio module incompatible with this Node.js version. Install Node.js LTS and reinstall the application.',
    'Node.js bulunamadı. Node.js LTS kurun veya PATH ayarını onarın.':
      'Node.js not found. Install Node.js LTS or fix PATH environment variable.',
    'Otomatik onarım başlatılamadı': 'Automatic repair could not start',
    'Otomatik yeniden deneme başarısız oldu.': 'Automatic retry failed.',
    'Bu hata için güvenli otomatik kurulum yok; yukarıdaki öneriyi uygulayın.':
      'No safe automatic installation for this error; apply the suggestion above.',
    'Ses aygıtı tanılaması başarısız': 'Audio device diagnosis failed',
    'Her LED, görselleştiricide aynı konuma denk gelen barın renk ve yüksekliğini kullanır. Bas solda, tiz sağda ilerler.':
      'Each LED uses the color and height of the corresponding bar in the visualizer. Bass on left, treble on right.',
    // #695 denetimi: İngilizce arayüzde Türkçe kalan metinler
    'Her LED, görselleştiricide aynı konuma denk gelen barın renk ve yüksekliğini izler.':
      'Each LED follows the color and height of the bar at the same position in the visualizer.',
    'Görüntü süreci kapandı. Dışa aktarma durduruldu.': 'The render process closed. Export was stopped.',
    'Dinamik renk teması yalnızca Windows’ta kullanılabilir.': 'The dynamic color theme is only available on Windows.',
    'pencere köprüsü yok': 'window bridge missing',
    'Üstte': 'Top',
    // Ana süreçten gelen hata metinleri (dışa aktarma, kayıt, medya oturumu)
    'PNG verisi geçersiz': 'Invalid PNG data',
    'Zaten bir dışa aktarma sürüyor.': 'An export is already running.',
    'Ses dosyası bulunamadı.': 'Audio file not found.',
    'Çıktı yolu seçilmedi.': 'No output path was chosen.',
    'Render penceresi yüklenemedi.': 'The render window could not be loaded.',
    'medya oturumu yanıt vermedi': 'the media session did not respond',
    'medya oturumu açılamadı': 'the media session could not be opened',
    'LED dizisinin ilk kısmı bas, ortası mid ve son kısmı tiz frekanslarına ayrılır.':
      'The first part of the LED array is assigned to bass, middle to mid, and end to treble frequencies.',
    'Arka planın seçili renk şablonu, akış hızı ve ses tepkisi aynı anda ışıklara taşınır.':
      'The background’s selected color preset, flow speed, and audio response are transferred to lights simultaneously.',
    'Anında Kes (Animasyonsuz)': 'Instant Cut (No Animation)',
    'Sönümleme (Yumuşak Karart)': 'Crossfade (Smooth Blackout)',
    'Görüntü kaydediliyor…': 'Recording video…',
    'Kaydetme API\'si hazır değil.': 'Recording API is not ready.',
    'Kayıt başlatılamadı:': 'Could not start recording:',
    'Yüzey hazırlanıyor…': 'Preparing surface…',
    'arkaplan katmanları': 'background layers',
    'ön katmanlar': 'foreground layers',
    'deste kararsız çalışıyor': 'deck is unstable',
    'parça zaman çizelgesine eklendi.': 'track added to timeline.',
    'yuvanın kaynağı seçilmemiş; onlar atlanacak.': 'slot source not selected; they will be skipped.',
    'dosya atlandı': 'files skipped',
    'tanesinde derleme uyarısı var)': 'have compilation warnings)',
    'aynı vuruşta': 'on the same beat',
    'işaret üretildi.': 'markers generated.',
    'İşaret': 'Marker',
    '· karaoke zamanlı': '· karaoke timed',
    'karaoke zamanlı': 'karaoke timed',
    'Görsel Nesneler (arka)': 'Visual Objects (back)',
    'Görsel Nesneler (ön)': 'Visual Objects (front)',
    'Halka Sayısı': 'Ring Count',
    'Halka Kalınlığı': 'Ring Thickness',
    'Akış': 'Flow',
    '4:5 (Gönderi)': '4:5 (Post)',
    'Sessiz': 'Muted',
    'Sustur': 'Mute',
    'Preset çok büyük (512 KB üstü).': 'Preset is too large (over 512 KB).',
    'Kamera erişimi bu ortamda kullanılamıyor.': 'Camera access is not available in this environment.',
    'Bu kamera başka bir uygulama tarafından kullanılıyor.': 'This camera is in use by another application.',
    'Kamera izni verilmedi. Sistem ayarlarından izin verin.': 'Camera permission was denied. Allow it in system settings.',
    'Seçilen kamera bulunamadı. Listeden başka bir kamera seçin.': 'The selected camera was not found. Choose another camera from the list.',
    'Kamera açılışı yarıda kesildi. Yeniden deneyin.': 'The camera start was interrupted. Try again.',
    'Kamera açılamadı.': 'The camera could not be opened.',
    'Video dosyası bulunamadı.': 'Video file not found.',
    'Kamera görüntüsü uygulamadan bekleniyor.': 'Waiting for the camera picture from the application.',
    'Kayıtlı kamera': 'Saved camera',
    'Kodlayıcı borusu kapandı. Dışa aktarma durduruldu.': 'The encoder pipe closed. Export was stopped.',
    'WebGL2 kullanılamıyor. Sürücü güncellemesi gerekebilir.': 'WebGL2 unavailable. Driver update may be required.',
    'WebGL2 kullanılamıyor': 'WebGL2 unavailable',
    'WebGL yok / desteklenmiyor: gradyan düz renge düştü':
      'WebGL missing / unsupported: gradient fell back to solid color',
    'bilinmeyen derleme hatası': 'unknown compile error',
    'bağlama hatası': 'link error',
    'Derleme hatası': 'Compilation error',
    'shader hatası': 'shader error',
    'link hatası': 'link error',
    'yazılamadı': 'could not be written',
    'Sürüklerken Alt tuşu yakalamayı geçici olarak kapatır. Tekerlek kaydırır, Ctrl+tekerlek yakınlaştırır.':
      'Holding Alt while dragging temporarily disables snapping. Wheel scrolls, Ctrl+wheel zooms.',

    // ---- MilkDrop motoru ----
    'Yüklü Preset': 'Loaded Preset',
    'Yerleşik varsayılan': 'Built-in default',
    'Adsız': 'Untitled',
    'Derleme': 'Compilation',
    '.milk Dosyaları Ekle': 'Add .milk Files',
    'Okunuyor…': 'Reading…',
    'Varsayılana Dön': 'Back to Default',
    'İçe aktarma kullanılamıyor.': 'Import is not available.',
    'Dosya eklenemedi: biçim desteklenmiyor, dosya boş ya da çok büyük.': 'The file was not added: the format is not supported, or the file is empty or too large.',
    'Seçilen dosya kitaplıkta zaten var; yeniden eklenmedi.': 'The chosen file is already in the library; it was not added again.',
    'Ara': 'Search',
    'preset adı': 'preset name',
    'Aramaya uyan preset yok.': 'No preset matches the search.',
    'Preset listesi yüklenemedi. Bir MilkDrop paketindeki .milk dosyalarını ekleyebilirsiniz; hepsi bir kerede seçilebilir.':
      'The preset list could not be loaded. You can add the .milk files from a MilkDrop pack — they can all be selected at once.',
    /* 'yerleşik' anahtarı Studio bölümünde zaten var (aynı nesne). */
    'CAYADEV presetleri': 'CAYADEV presets',
    /* Yerleşik MilkDrop presetlerinin adları: listede ve "Yüklü Preset"
       satırında görünüyorlar. */
    'Kutup Işığı': 'Aurora',
    'Erimiş Altın': 'Molten Gold',
    'Dingin Halkalar': 'Still Rings',
    'Sonsuz Tünel': 'Endless Tunnel',
    'Nabız Örgüsü': 'Pulse Weave',
    'Önceki': 'Previous',
    'Sonraki': 'Next',
    'Otomatik Geçiş': 'Auto Advance',
    'Geçiş Sırası': 'Advance Order',
    'Otomatik geçiş görselleştiricinin kendi saatiyle çalışır: panel kapalıyken ya da görselleştirici paneli örterken de durmaz. Geçilen preset ayarlara yazılmaz; Yüklü Preset satırı o an ekranda olanı gösterir. Rastgele sırada o an çizilen preset hiç seçilmez. Her geçişin süresi yukarıdaki Preset Geçişi ayarından gelir.':
      'Auto advance runs on the visualizer\'s own clock: it keeps going while the panel is closed or covered by the visualizer. The preset it moves to is not written to the settings; the Loaded Preset row shows what is on screen right now. In random order the preset currently showing is never picked. Each transition takes as long as the Preset Transition setting above.',
    'kapalı': 'off',
    'sn': 's',
    /* MilkDrop 2'nin zamanlaması (#568): kilit, rastgele pay, sert geçiş. */
    'Kilitli': 'Locked',
    'Otomatik geçişi ve sert geçişi durdurur; elle seçim çalışır':
      'Stops auto advance and hard cuts; choosing a preset by hand still works',
    'Rastgele Pay': 'Random Spread',
    'Sert Geçiş': 'Hard Cut',
    'MilkDrop 2 (ses yükselişi)': 'MilkDrop 2 (loudness jump)',
    // MilkDrop 3 biçimi ve sert geçiş kipleri (#567)
    'Preset Biçimi': 'Preset Format',
    'Otomatik': 'Automatic',
    'MilkDrop 3 kuralları 16 özel dalga ve şekil yuvası ve q1–q64 demek; MilkDrop 2 dörder yuva ve q1–q32. Otomatik her preseti yüklenirken inceler: 5. ve sonraki yuvaları, q33–q64\'ü ya da shader\'da get_fft ve mouse kullanıyorsa MilkDrop 3 kurallarıyla okur. MilkDrop 3\'ün .milk2 çift presetleri okunuyor: iki preset dosyanın deseni ve noktasında karışık çizilir (sprite bölümleri henüz yok). 8 yeni basit dalga biçimi, yeni geçişleri ve shader\'daki get_fft henüz yok: hiçbir yerde tarif edilmiyorlar.':
      'MilkDrop 3 rules mean 16 custom wave and shape slots and q1–q64; MilkDrop 2 has four slots each and q1–q32. Automatic inspects each preset as it loads and reads it with MilkDrop 3 rules if it uses the 5th and later slots, q33–q64, or get_fft and mouse in a shader. MilkDrop 3’s .milk2 double presets are read: the two presets are drawn mixed with the file’s pattern and at the file’s point (sprite sections are not yet supported). The 8 new simple waveforms, new transitions and get_fft in shaders are not here yet: nothing describes them.',
    'Seçili preset MilkDrop 3 uzantısı kullanıyor': 'The selected preset uses MilkDrop 3 extensions',
    '5.–16. dalga/şekil yuvası': '5th–16th wave/shape slot',
    '5. yuva (MilkDrop 2 yok sayar)': '5th slot (MilkDrop 2 ignores it)',
    'dalga kipi 8 ve üstü (MilkDrop 2 kalanı alır)': 'wave mode 8 and above (MilkDrop 2 takes the remainder)',
    'shader\'da get_fft': 'get_fft in a shader',
    'shader\'da mouse': 'mouse in a shader',
    'MilkDrop 3 · 1: bas > 1,5, en az 0,2 sn': 'MilkDrop 3 · 1: bass > 1.5, at least 0.2 s',
    'MilkDrop 3 · 2: tiz > 2,9, en az 0,5 sn': 'MilkDrop 3 · 2: treble > 2.9, at least 0.5 s',
    'MilkDrop 3 · 3: tiz > 2,9, en az 1 sn': 'MilkDrop 3 · 3: treble > 2.9, at least 1 s',
    'MilkDrop 3 · 4: tiz > 2,9, en az 3 sn; tiz > 8 hemen': 'MilkDrop 3 · 4: treble > 2.9, at least 3 s; treble > 8 at once',
    'MilkDrop 3 · 5: tiz > 2,9, en az 5 sn': 'MilkDrop 3 · 5: treble > 2.9, at least 5 s',
    'MilkDrop 3 · 6: bas > 1,5': 'MilkDrop 3 · 6: bass > 1.5',
    'MilkDrop 3\'ün kipleri: bas ya da tiz, kendi uzun ortalamasına göre, eşiği aşınca ve son geçişten bu yana en az o kadar süre geçtiyse karışmadan yeni presete geçilir. Eşik ve gecikmeler MilkDrop 3\'ün açıklamasından. 6. kipin çok yüksek basta belirli bir preseti yüklemesi ve 7. kipin efekt eklemesi tarif edilmediği için yok.':
      'MilkDrop 3’s modes: when bass or treble, each against its own long average, crosses the threshold and at least that long has passed since the last change, the next preset loads without a blend. Thresholds and delays come from MilkDrop 3’s own description. Mode 6 loading a particular preset on very loud bass and mode 7 adding an effect are not here, as neither is described.',
    'Sert Geçiş Eşiği': 'Hard Cut Threshold',
    'Eşik Toparlanması': 'Threshold Recovery',
    'Bas, orta ve tiz, her biri kendi uzun ortalamasına göre, birlikte eşiğin üç katını aşınca karışmadan yeni presete geçilir. Eşik her kesimde iki katına çıkar ve sonra tabanına döner: arka arkaya patlamalar arka arkaya kesim yapmaz. Kural ve varsayılanlar MilkDrop 2\'nin (2,5 ve 60 sn); oradaki gibi, toparlanma süresi sonunda eşiğin fazlası dörtte bire iner.':
      'When bass, mid and treble, each against its own long average, together exceed three times the threshold, the preset changes with no blend. The threshold doubles on every cut and then returns to its base, so a run of bursts does not become a run of cuts. The rule and the defaults are MilkDrop 2\'s (2.5 and 60 s); as there, the threshold\'s excess falls to a quarter by the end of the recovery time.',
    'Zamanlama MilkDrop 2\'ninki: aralık, geçiş bittikten sonra sayılmaya başlar ve rastgele pay her presette bir kez çekilir. Kilit otomatik geçişi ve sert geçişi durdurur; açılınca kalan süre kaldığı yerden sayar.':
      'The timing is MilkDrop 2\'s: the interval starts counting once the transition has finished, and the random spread is drawn once per preset. The lock stops auto advance and hard cuts; when released, the remaining time carries on from where it stopped.',
    /* Ölçüye bağlı geçiş (#571) */
    'Ölçü sayacı görselleştirici açıkken burada görünür.': 'The bar counter shows here while the visualizer is open.',
    'Tempo bulunamadı: ölçüler sayılamıyor, geçiş zamana düştü.': 'No tempo found: bars cannot be counted, so changes fall back to time.',
    'Ölçü kipinde tempo görselleştiricinin kendi sesinden kestirilir; BPM kilidi ve tap tempo Tempo ve Otomatik VJ bölümündeki ayardır. Geçiş ölçünün ilk vuruşunda başlar ve süresi en yakın tam vuruşa yuvarlanır, yani bir vuruşun üstünde biter. Tempo bulunamazsa ölçü sayısının iki katı saniyede, en az 4 saniyede bir geçilir.':
      'In bars the tempo is estimated from the visualizer\'s own audio; the BPM lock and tap tempo are the setting in Tempo & Auto VJ. A change starts on the first beat of a bar and its transition is rounded to whole beats, so it ends on a beat. With no tempo found, the preset changes every twice as many seconds as bars, and at least every 4 seconds.',
    /* Puan ve geçmiş (#569) */
    'Puan': 'Rating',
    'Puana Göre': 'By Rating',
    'Açık (MilkDrop gibi)': 'On (as in MilkDrop)',
    'Kapalı (eşit olasılık)': 'Off (equal chance)',
    /* Işık renkleri MilkDrop'tan (#589) */
    'Işık Renkleri': 'Light Colors',
    'Işık ayarındaki kaynak': 'Source set in Lighting',
    'MilkDrop görüntüsü (canlı)': 'MilkDrop picture (live)',
    'MilkDrop görüntüsü seçiliyken ışıklar rengini o anki kareden alır. Şerit ve sahne ışıkları görüntüyü soldan sağa sekiz dilime böler; her dilimin parlak yerlerinin rengi saniyede yaklaşık 30 kez okunur ve ışıkların sırası dilimlerin sırasını izler. WLED (DDP) renk kaynağı Matris ise görüntünün kendisi sütun ve satır ızgarasına basılır: sol üst köşe sol üst LEDdir, yılan dizilim kablo sırasını çevirir. MilkDrop okuması bir kare gecikir, böylece görselleştirici beklemez. Diğer görseller kendi tuvalinden matris boyutunda okunur. Sahnede görsel yoksa arkaplan renklerine dönülür. Dynamic Lighting, OpenRGB, Art-Net, sACN ve WLED bu kaynağı kullanır.':
      'With the MilkDrop picture selected, the lights take their color from the current frame. Strips and stage lights cut the picture into eight slices from left to right; the bright parts of each slice are read about 30 times a second and the lights follow that order. When the WLED (DDP) color source is Matrix, the picture itself is placed on the columns and rows: the top left corner is the top left LED, and serpentine only changes the wiring order. The MilkDrop read is one frame late, so the visualizer does not wait. Other visuals are read from their own canvas at the matrix size. With no visual in the scene it falls back to the background colors. Dynamic Lighting, OpenRGB, Art-Net, sACN and WLED all use this source.',
    'Işık çıkışı kapalı: Işık sayfasından Dynamic Lighting, OpenRGB, Art-Net, sACN ya da WLED (DDP) çıkışını açın.':
      'No light output is on: turn on Dynamic Lighting, OpenRGB, Art-Net, sACN or WLED (DDP) on the Lighting page.',
    /* Her ekranda aynı preset (#585) */
    'Hepsinde aynı preset': 'Same preset on all',
    'Her ekran kendi seçer': 'Each display picks its own',
    'Hepsinde aynı presette seçimi ilk görselleştirici penceresi yapar — yoksa Spout/Syphon penceresi, o da yoksa bu önizleme — ve diğer pencereler, Spout/Syphon ve web çıkışı aynı preseti aynı geçişle gösterir. Her ekran kendi seçerse otomatik geçiş ve sert geçiş her ekranda ayrı çalışır; rastgele sırada her ekran başka bir preset gösterir. Önizleme her iki durumda da ilk pencereyi izler.':
      'With the same preset on all, the first visualizer window makes the pick — or the Spout/Syphon window if there is none, or this preview if neither is open — and the other windows, Spout/Syphon and the web output show the same preset with the same transition. If each display picks its own, auto advance and hard cuts run separately on each; in random order every display shows a different preset. Either way the preview follows the first window.',
    'Yıldızlar yalnız sizin verdiğiniz puanı gösterir; puan vermediğiniz preset boş görünür ve rastgele sırada kendi dosyasındaki fRating değeriyle (yoksa 3) seçilir. Rastgele sırada presetler puanlarıyla orantılı olasılıkla gelir ve 0 puanlı preset hiç gelmez — MilkDrop 2\'nin kuralı. Verdiğiniz puan ayarlara yazılır, preset dosyasına dokunulmaz. Önceki ve Sonraki ekranda gösterilenlerin geçmişinde gezer; otomatik geçişin seçtikleri de o geçmişte.':
      'The stars show only the rating you gave; a preset you have not rated looks empty and, in random order, is picked by the fRating value in its own file (or 3). In random order a preset comes up in proportion to its rating, and a preset rated 0 never comes up — MilkDrop 2\'s rule. The rating you give is written to the settings; the preset file is not touched. Previous and Next walk the history of what was shown, including what auto advance picked.',
    'MilkDrop preset dosyalarını (.milk) yükleyin. Denklem blokları gerçekten çalıştırılır: per_frame ve per_pixel hareketi, warp ağı ve geri besleme.':
      'Load MilkDrop preset files (.milk). The equation blocks really run: per_frame and per_pixel motion, the warp mesh and feedback.',
    'Denklem blokları (per_frame, per_pixel) ve MilkDrop 2 presetlerinin HLSL warp/composite shaderları gerçekten çalıştırılır: 10.332 presetlik bir korpustaki 16.346 shader aşamasının hepsi derleniyor. Şekiller, dalgalar, blur zinciri ve hareket vektörleri çizilir; preset dosyalarıyla gelmeyen kullanıcı dokuları, doku paketi seçilmediyse gürültüyle ikame edilir.':
      'The equation blocks (per_frame, per_pixel) and the HLSL warp/composite shaders of MilkDrop 2 presets really run: all 16,346 shader stages in a 10,332-preset corpus compile. Shapes, waves, the blur chain and motion vectors are drawn; user textures, which preset files do not ship, are substituted with noise unless a texture pack is chosen.',
    'Ağ Sıklığı': 'Mesh Density',
    '24x18 (en hızlı)': '24x18 (fastest)',
    '32x24 (MilkDrop varsayılanı)': '32x24 (MilkDrop default)',
    '48x36': '48x36',
    '64x48 (önerilen)': '64x48 (recommended)',
    '96x72': '96x72',
    '128x96 (en pürüzsüz)': '128x96 (smoothest)',
    'İç Çözünürlük': 'Internal Resolution',
    '0,75x (düşük güçlü makine)': '0.75x (low-powered machine)',
    '1x (tuval boyutu)': '1x (canvas size)',
    '1,5x': '1.5x',
    '2x (en keskin)': '2x (sharpest)',
    'İç çözünürlüğün maliyeti çarpanın karesi kadar artar: 2x seçildiğinde dört katı piksel işlenir. Ağ sıklığının maliyeti doğrusaldır ama her düğümde preset denklemleri yeniden koşar.': 'The cost of the internal resolution grows with the square of the factor: at 2x, four times the pixels are processed. The mesh density costs linearly, but the preset equations run again at every node.',
    'Preset Geçişi': 'Preset Transition',
    'Kapalı (sert kesme)': 'Off (hard cut)',
    '0,4 saniye': '0.4 seconds',
    '0,8 saniye': '0.8 seconds',
    '1,5 saniye': '1.5 seconds',
    '3 saniye': '3 seconds',
    '1,7 saniye (MilkDrop)': '1.7 seconds (MilkDrop)',
    '2,7 saniye (MilkDrop otomatik)': '2.7 seconds (MilkDrop automatic)',
    '5 saniye': '5 seconds',
    'Geçişte iki preset de çalışır: kare denklemleri, warp ağları ve shader\'ları aynı anda koşar ve ekranın farklı yerleri farklı zamanda yeni presete döner. Maliyeti neredeyse tam iki katı: 1280×720\'de ve varsayılan 64\'lük ağda kare süresi 2,7 ms\'den 5,2 ms\'ye çıkıyor, yani 60 fps bütçesinin %31\'i. En yoğun ağda (96) bu oran %67 oluyor.': 'Both presets run during a transition: their frame equations, warp meshes and shaders all run at once, and different parts of the screen turn over to the new preset at different times. It costs close to exactly twice as much: at 1280x720 with the default mesh of 64 the frame goes from 2.7 ms to 5.2 ms, which is 31% of a 60 fps budget. At the densest mesh (96) it is 67%.',
    // ---- Çizgi çizimi ----
    'Çizgi Çizimi': 'Line Rendering',
    'Yumuşatılmış (çözünürlükle ölçekli)': 'Anti-aliased (scales with resolution)',
    'Yumuşatılmış (gerçek kalınlık)': 'Anti-aliased (true width)',
    'MilkDrop (kaydırmalı kalınlaştırma)': 'MilkDrop (fattened by offset redraws)',
    'Hareket Vektörleri': 'Motion Vectors',
    'Presetin istediği yön (düzeltilmiş)': 'As the preset asks (corrected)',
    'MilkDrop\'taki gibi aynalı': 'Mirrored, as in MilkDrop',
    'MilkDrop Uyumu kapalıyken geçerli değil: motorun eski yaklaşımı kendi vektörlerini çizer.': 'Has no effect while MilkDrop Fidelity is off: the engine\'s older approach draws its own vectors.',
    'MilkDrop 2 vektörlerin yönünü ekranın dikey aynasından okur: bir presetin üst yarıda istediği hareketi alt yarıda gösterir. Düzeltilmiş hâl presetin yazdığını çizer; aynalı hâl MilkDrop\'un kendisinde görülen görüntüyü verir.': 'MilkDrop 2 reads each vector\'s direction from the vertically mirrored row, so motion a preset asks for in the top half shows in the bottom half. Corrected draws what the preset says; Mirrored gives the picture MilkDrop itself shows.',
    // ---- Flaş sınırlama ----
    'Flaş Sınırlama': 'Flash Limiting',
    'Açık (nöbet riskini kes)': 'On (cut seizure risk)',
    'Kapalı (ham görüntü)': 'Off (raw output)',
    'Ölçüt WCAG 2.3.1\'in genel flaş tanımı: bağıl parlaklıkta 0,10\'dan büyük ve saniyede üçten fazla değişim. Ölçüldü: presetlerin %90\'ı bu eşiğin altında kalıyor ve hiç etkilenmiyor; sınırlama yalnızca kalan %10\'da devreye giriyor ve orada da kesme değil oranlama yapıyor — eşiği on kat aşan bir flaş onda bir geçiyor. Sınır kare başına değil saniye başına tutuluyor: 30 fps\'te kare başına 0,10, 60 Hz\'lik ekranda 0,05 — yenileme hızı yüksek bir ekranda da aynı sıkılıkta.': 'The criterion is WCAG 2.3.1\'s general flash: a change in relative luminance greater than 0.10, more than three times a second. Measured: 90% of presets stay under that threshold and are untouched; the limiting engages only on the remaining 10%, and even there it scales rather than clips — a flash ten times over the threshold gets through at a tenth. The limit is held per second, not per frame: 0.10 per frame at 30 fps, 0.05 on a 60 Hz display — just as strict on a high-refresh screen.',
    // ---- MilkDrop uyumu ----
    'MilkDrop Uyumu': 'MilkDrop Fidelity',
    'Açık (MilkDrop değerleri)': 'On (MilkDrop values)',
    'Kapalı (motorun eski yaklaşımı)': 'Off (the engine’s earlier approximation)',
    'Açıkken motor MilkDrop\'un kendi değerlerini kullanır: gürültü dokularının kafes ölçekleri, gerçekten üç boyutlu hacim gürültüsü, ekran boyunca değişen renk kayması, doğru bulanıklık ölçeği ve kenar karartması, ağın MilkDrop sırasıyla kurulan dönüşümü (dikey yön, en-boy, yarıçap ve açı), warp titreşiminin kendi ölçeği ve hızı, dalga yumuşatma, sese göre dalga saydamlığı, özel dalgaların gerçek genliği ve tayf kaynağı, dış/iç kenarlıklar ve merkez karartma. Kapalı hâl motorun daha önceki yaklaşık değerlerini geri verir; presetler iki durumda da çalışır, yalnız görüntü farklıdır.': 'When on, the engine uses MilkDrop’s own values: the lattice scales of the noise textures, volume noise that really is three-dimensional, the hue shift that varies across the screen, the correct blur scale and edge darkening, the mesh transform built in MilkDrop’s own order (vertical direction, aspect, radius and angle), the warp ripple’s own scale and speed, waveform smoothing, volume-driven waveform alpha, the real amplitude and spectrum source of custom waves, the outer and inner borders, and the centre darkening. Off restores the engine’s earlier approximate values; presets run either way, only the picture differs.',
    // ---- Doku paketi (#560 madde 2) ----
    'Doku Paketi': 'Texture Pack',
    'Doku Klasörü Seç': 'Choose Texture Folder',
    // ('Kaldır' aşağıda zaten var — sözlükte her anahtar bir kez yazılır)
    'Doku klasörü seçimi kullanılamıyor.': 'Choosing a texture folder is not available.',
    'Seçilmedi — presetin kendi dokusu yerine gürültü kullanılıyor':
      'Not chosen — noise is used in place of the preset’s own texture',
    'Bu klasörde görsel dosyası yok': 'There are no image files in this folder',
    'görsel bulundu': 'images found',
    'MilkDrop presetleri dokularını ada göre ister: sampler_worms yazan bir preset klasörde worms.jpg arar. Bu görseller preset paketleriyle gelmez; MilkDrop kurulumunuzdaki textures klasörünü gösterin. Klasör seçilmezse preset yine çalışır, yalnız o dokunun yerine gürültü kullanılır.':
      'MilkDrop presets ask for their textures by name: a preset writing sampler_worms looks for worms.jpg in the folder. Preset packs do not ship these images; point this at the textures folder of your MilkDrop installation. Without a folder the preset still runs, only that texture is replaced with noise.',
    // ---- Sprite'lar (#577) ----
    'Sprite Dosyası': 'Sprite File',
    'milk_img.ini Seç': 'Choose milk_img.ini',
    'Yenile': 'Refresh',
    'Seçilmedi': 'Not chosen',
    'sprite tanımlı': 'sprites defined',
    'Başlat': 'Launch',
    'Bu numaranın hepsini sil': 'Remove every sprite with this number',
    'En Yeniyi Sil': 'Remove Newest',
    'En Eskiyi Sil': 'Remove Oldest',
    'Hepsini Sil': 'Remove All',
    'Sprite dosyası seçimi kullanılamıyor.': 'Choosing a sprite file is not available.',
    'Sprite dosyası seçilmedi': 'No sprite file chosen',
    'milk_img.ini okunamadı': 'milk_img.ini could not be read',
    'Dosya çok büyük': 'The file is too large',
    'Numara 00 ile 99 arasında olmalı': 'The number must be between 00 and 99',
    'Bu numara milk_img.ini içinde tanımlı değil': 'This number is not defined in milk_img.ini',
    'img= satırı boş': 'The img= line is empty',
    'Resim yolu kabul edilmiyor: tam yolda sürücü yazılmalı, ya da yol ini dosyasının klasörüne göre olmalı':
      'Image path not accepted: a full path needs its drive letter, otherwise the path is relative to the ini file’s folder',
    'Desteklenmeyen resim biçimi (JPG, PNG, BMP, GIF, WebP)': 'Unsupported image format (JPG, PNG, BMP, GIF, WebP)',
    'Resim bulunamadı': 'Image not found',
    'Sprite başlatılamadı': 'The sprite could not be launched',
    'Sprite, MilkDrop görüntüsünün üstüne çizilen ve kendi koduyla hareket eden bir resimdir. MilkDrop\'un milk_img.ini dosyasını seçin; resim yolları o dosyanın klasörüne göredir. Görselleştirici penceresinde MilkDrop\'un tuşları da çalışır: K ve iki hane başlatır, SHIFT+K ve iki hane o numaranın hepsini siler, sprite kipinde DELETE en yeniyi, SHIFT+DELETE en eskiyi siler, CTRL+K hepsini siler. Bütün ekranlar aynı sprite\'ı gösterir; video dışa aktarımına girmez.':
      'A sprite is an image drawn over the MilkDrop picture and moved by its own code. Choose MilkDrop’s milk_img.ini file; image paths are relative to that file’s folder. MilkDrop’s keys work in the visualizer window too: K and two digits launch, SHIFT+K and two digits remove every sprite with that number, and in sprite mode DELETE removes the newest, SHIFT+DELETE the oldest, CTRL+K all of them. Every screen shows the same sprite; sprites are not part of video export.',
    'MilkDrop · Sprite: En Yeniyi Sil': 'MilkDrop · Sprite: Remove Newest',
    'MilkDrop · Sprite: En Eskiyi Sil': 'MilkDrop · Sprite: Remove Oldest',
    'MilkDrop · Sprite: Hepsini Sil': 'MilkDrop · Sprite: Remove All',
    // ---- Parça değişince (#582) — "Parça Değişince" yukarıda zaten var ----
    'Bir şey yapma': 'Do nothing',
    'Sıradaki presete geç': 'Go to the next preset',
    // ---- Hareketi azalt (#581) ----
    'Hareketi Azalt': 'Reduce Motion',
    'Sistemi izle': 'Follow the system',
    'Her zaman': 'Always',
    'Kapalı (sistem istese de)': 'Off (even if the system asks)',
    'Açık — bu ayarla': 'On — by this setting',
    'Açık — işletim sistemi hareketin azaltılmasını istiyor': 'On — the operating system asks for reduced motion',
    'Kapalı — sistem istiyor ama geçersiz kılındı': 'Off — the system asks for it, overridden here',
    'Kapalı — işletim sistemi istemiyor': 'Off — the operating system does not ask for it',
    'Flaş sınırlayıcı açık kalıyor, sesin yükselişinde sert geçiş olmuyor ve geçişler 5 saniye sürüyor. Elle "şimdi kes" yine keser. Video dışa aktarımında sistemin ayarı değil yalnız bu ayar ("Her zaman") geçerli.':
      'The flash limiter stays on, there are no hard cuts on a rise in the sound, and transitions last 5 seconds. A manual "cut now" still cuts. Video export follows this setting ("Always") only, not the system’s.',
    // ---- Favoriler, etiketler, yazar, havuz ve paket (#576) ----
    'Favori': 'Favourite',
    'Favorilere Ekle': 'Add to Favourites',
    'Etiketler': 'Tags',
    'virgülle ayırın: sakin, dans': 'comma-separated: calm, dance',
    'Bu presetten çıkar': 'Remove from this preset',
    'Bu presete ekle': 'Add to this preset',
    'ad, yazar ya da #etiket': 'name, author or #tag',
    'Süz': 'Show',
    'Favoriler': 'Favourites',
    'Yazar': 'Author',
    'Tüm yazarlar': 'All authors',
    'Favorilerden çıkar': 'Remove from favourites',
    'Favorilere ekle': 'Add to favourites',
    'Havuz': 'Pool',
    'Tüm presetler': 'All presets',
    'Havuz yalnız otomatik geçişi sınırlar: zamanlayıcı, sert geçiş ve parça değişimi yalnız bunlardan seçer. Önceki, Sonraki, Rastgele ve listeden seçim bütün presetlere gider.':
      'The pool limits auto advance only: the timer, hard cuts and track changes pick from it alone. Previous, Next, Random and picking from the list reach every preset.',
    'Havuzda tek preset var; otomatik geçiş bekliyor. Favori ekleyin ya da etiketleyin.':
      'The pool holds one preset; auto advance is waiting. Add favourites or tag presets.',
    'Havuzda preset yok; otomatik geçiş bekliyor. Favori ekleyin ya da etiketleyin.':
      'The pool is empty; auto advance is waiting. Add favourites or tag presets.',
    'Görünenleri Paketle': 'Pack What Is Shown',
    'Listede görünen kendi presetlerinizi favori, etiket ve puanlarıyla tek dosyaya yazar':
      'Writes your own presets shown in the list to one file, with their favourites, tags and ratings',
    'Paket İçe Aktar': 'Import Pack',
    'Bir .svpack paketini favori, etiket ve puanlarıyla ekler': 'Adds a .svpack pack with its favourites, tags and ratings',
    'Dışa aktarma kullanılamıyor.': 'Export is not available.',
    'Listede dışa aktarılacak kendi presetiniz yok.': 'The list shows none of your own presets to export.',
    'preset pakete yazıldı.': 'presets written to the pack.',
    'Paket okunamadı (.svpack ya da .svpreset bekleniyordu).': 'The pack could not be read (.svpack or .svpreset expected).',
    'preset içe aktarıldı.': 'presets imported.',
    // ---- Kütüphane içe aktarımı: ZIP, klasör, makinede arama (#574) ----
    'ZIP Paketinden İçe Aktar': 'Import from ZIP Pack',
    'Klasörden İçe Aktar': 'Import from Folder',
    'Makinede Ara': 'Search This Computer',
    'Bilinen kurulum klasörlerinde ve Masaüstü, İndirilenler, Belgeler, Müzik klasörlerinde MilkDrop kütüphanesi arar':
      'Looks for MilkDrop libraries in the usual install folders and in Desktop, Downloads, Documents and Music',
    'Klasör Adları': 'Folder Names',
    'Etiket yap': 'Make tags',
    'Etiket yapma': 'Don’t make tags',
    'Bulunan Kütüphaneler': 'Libraries Found',
    'İçe Aktar': 'Import',
    'Taranıyor…': 'Scanning…',
    'Makinede aranıyor…': 'Searching this computer…',
    'İçe aktarılıyor…': 'Importing…',
    'Okunuyor: {a}/{b}': 'Reading: {a}/{b}',
    'Kaydediliyor: {a}/{b}': 'Saving: {a}/{b}',
    'Dokular: {a}/{b}': 'Textures: {a}/{b}',
    '“{label}”: {p} preset, {t} doku, {mb} MB.': '“{label}”: {p} presets, {t} textures, {mb} MB.',
    '{n} .milk2 dosyası (MilkDrop 3 çift preseti) desteklenmiyor, atlanacak.':
      '{n} .milk2 files (MilkDrop 3 double presets) are not supported and will be skipped.',
    '{n} dosya boyut sınırını aşıyor, atlanacak.': '{n} files exceed the size limit and will be skipped.',
    '{n} şifreli ya da desteklenmeyen ZIP girdisi atlanacak.': '{n} encrypted or unsupported ZIP entries will be skipped.',
    'Tarama yarıda kesildi: çok fazla dosya var; bulunanlar alınır.': 'The scan stopped early: too many files; what was found will be imported.',
    '{n} klasör adı etiket olacak.': '{n} folder names will become tags.',
    'Aynı ad ve içerikteki presetler atlanır; dosyalar uygulamanın klasörüne kopyalanır. Devam edilsin mi?':
      'Presets with the same name and content are skipped; files are copied into the app’s own folder. Continue?',
    '{a} preset eklendi, {d} tekrar atlandı.': '{a} presets added, {d} duplicates skipped.',
    '{f} preset okunamadı ya da kaydedilemedi.': '{f} presets could not be read or saved.',
    '{c} doku kopyalandı.': '{c} textures copied.',
    '{s} doku zaten vardı.': '{s} textures were already there.',
    '{k} doku adı var olan başka bir dokuyla çakıştı; var olan kaldı.':
      '{k} texture names clashed with a different existing texture; the existing one was kept.',
    '{n} .milk2 dosyası atlandı (MilkDrop 3 çift preseti).': '{n} .milk2 files were skipped (MilkDrop 3 double presets).',
    'Bu kaynakta MilkDrop preseti yok.': 'There are no MilkDrop presets in this source.',
    'ZIP okunamadı: bozuk ya da ZIP değil.': 'The ZIP could not be read: it is damaged or not a ZIP.',
    'ZIP çok fazla girdi içeriyor.': 'The ZIP has too many entries.',
    'Kaynak çok büyük (2 GB üstü).': 'The source is too large (over 2 GB).',
    'Bu tarama artık geçerli değil; yeniden tarayın.': 'This scan is no longer valid; scan again.',
    'İçe aktarılamadı.': 'Could not import.',
    'Bilinen kurulum klasörlerinde ve Masaüstü, İndirilenler, Belgeler, Müzik klasörlerinde MilkDrop kütüphanesi bulunamadı.':
      'No MilkDrop library was found in the usual install folders or in Desktop, Downloads, Documents and Music.',
    '{p} preset · {t} doku · {mb} MB': '{p} presets · {t} textures · {mb} MB',
    '{p}+ preset · {t}+ doku · {mb}+ MB': '{p}+ presets · {t}+ textures · {mb}+ MB',
    'sayılmadı': 'not counted',
    'Aramanın süresi bazı kütüphaneleri saymaya yetmedi (+ ya da “sayılmadı”); içe aktarmadan önce tamamı taranır.':
      'The search ran out of time before it could count some libraries (+ or “not counted”); they are scanned in full before importing.',
    'Arama süre sınırına ulaştı, bazı klasörlere bakılamadı. Kütüphaneniz listede yoksa “Klasörden İçe Aktar” ile seçin.':
      'The search reached its time limit and some folders were not checked. If your library is not listed, choose it with “Import from Folder”.',
    'Presetlerin yanındaki {n} görselden yalnız presetlerin istediği kopyalanır.': 'Of the {n} images next to the presets, only the ones the presets ask for are copied.',
    // ---- Küçük resimler (#575) ----
    'Düzen': 'Layout',
    'Liste': 'List',
    'Sahne düzeni': 'Scene layout',
    // 'Izgara' → 'Grid' aşağıda arkaplan adlarıyla zaten var
    'Küçük resim hazırlanıyor…': 'Preparing thumbnail…',
    'Küçük resim çizilemedi': 'The thumbnail could not be drawn',
    'Küçük resim, presetin ilk iki saniyesi: örnek sesle, siyah bir ekrandan başlanarak çiziliyor. Her preset bir kez çiziliyor ve saklanıyor; preset değişince yeniden çiziliyor.':
      'A thumbnail shows the first two seconds of a preset, drawn with the demo sound from a black screen. Each preset is drawn once and kept, and drawn again when it changes.',
    'ZIP paketi, bir klasör ya da makinede bulunan bir kütüphane: önce ne ekleneceği gösterilir, onaylamadan hiçbir şey kopyalanmaz. İç içe klasörler ve dokular dahil; aynı ad ve içerikteki presetler atlanır. Dokular uygulamanın kendi klasörüne gider ve seçtiğiniz doku klasöründen sonra aranır. Uygulamayla hiçbir preset paketi gelmez. .milk2 (MilkDrop 3 çift preseti) dosyaları da eklenir.':
      'A ZIP pack, a folder or a library found on this computer: what will be added is shown first, and nothing is copied until you confirm. Nested folders and textures are included; presets with the same name and content are skipped. Textures go into the app’s own folder and are looked up after the texture folder you chose. No preset pack ships with the app. .milk2 (MilkDrop 3 double preset) files are added too.',
    'Önce ne ekleneceği gösterilir; onaylamadan kopyalanmaz.': 'What will be added is shown first; nothing is copied until you confirm.',
    'Sil': 'Delete',
    
    
    // ---- Yüzen PiP + pencere geometri kilidi ----
    'Yüzen pencere (PiP)': 'Floating window (PiP)',
    'Pencereyi dışarıdan kapatınca bu anahtar anında kapanır.': 'If you close the window elsewhere, this switch turns off right away.',
    'Ekrandan bağımsız küçük görselleştirici. Pencereyi dışarıdan kapatınca bu anahtar anında kapanır.': 'A small visualizer independent of the displays. If you close the window elsewhere, this switch turns off right away.',
    'Konum ve boyutu kilitle': 'Lock position and size',
    'Kilidi aç': 'Unlock',
    // ---- Genel Işık Ayarları (ortak görünüm + backend etiketleri) ----
    'Genel Işık Ayarları': 'General Light Settings',
    'Mod, renk ve ses tepkisi — Windows Dynamic Lighting ve OpenRGB ortak görünümü. Yalnız birinde geçerli ayarlarda o çıkışın adı yazar. Art-Net kendi kartındaki ayarları kullanır.': 'Mode, color and audio response — the shared view of Windows Dynamic Lighting and OpenRGB. A setting that applies to only one of them names it. Art-Net uses the settings on its own card.',
    'Bu ayarlar Windows Dynamic Lighting ve OpenRGB çıkışlarının ortak görünümüdür. Art-Net kendi kartındaki ayarları kullanır. Bir çıkışı açmadan da burada düzenleyebilirsiniz.': 'These settings are the shared look for Windows Dynamic Lighting and OpenRGB. Art-Net uses the settings on its own card. You can edit them here even before turning an output on.',
    'Mod, renk ve ses tepkisi — OpenRGB çıkışı. Art-Net kendi kartındaki ayarları kullanır.': 'Mode, color and audio response — the OpenRGB output. Art-Net uses the settings on its own card.',
    'Bu ayarlar OpenRGB çıkışının görünümüdür. Art-Net kendi kartındaki ayarları kullanır. Bir çıkışı açmadan da burada düzenleyebilirsiniz.': 'These settings are the look of the OpenRGB output. Art-Net uses the settings on its own card. You can edit them here even before turning an output on.',
    'Kayıtlı aydınlatma modu bu sistemde yok. Listeden OpenRGB\'nin sürebildiği bir mod seçin.': 'The saved lighting mode is not available on this system. Pick a mode from the list that OpenRGB can drive.',
    'Ortak görünüm ayarları (mod, parlaklık, ses tepkisi, renkler) aşağıda Genel Işık Ayarları kartındadır. Bu kartta yalnız Windows aygıtlarına özel renk boyama vardır.': 'Shared look settings (mode, brightness, audio response, colors) are in the General Light Settings card below. This card only has color painting that is specific to Windows devices.',
    'Statik modlar (tek renk, aygıt başına, LED başına) yalnız Windows Dynamic Lighting ile çalışır. OpenRGB sesi izleyen dinamik modları sürer. Aygıt/LED renk boyası Windows Dynamic Lighting kartındadır.': 'Static modes (single color, per device, per LED) work only with Windows Dynamic Lighting. OpenRGB drives the dynamic modes that follow the audio. Device/LED color painting is on the Windows Dynamic Lighting card.',
    'OpenRGB parlaklığı OpenRGB kartındaki Parlaklık kaydırıcısındadır; buradaki değer Windows Dynamic Lighting içindir.': 'OpenRGB brightness is the Brightness slider on the OpenRGB card; the value here is for Windows Dynamic Lighting.',
    'OpenRGB kare hızı OpenRGB kartındaki Güncelleme Hızı kaydırıcısındadır.': 'OpenRGB frame rate is the Update Rate slider on the OpenRGB card.',
// ---- MilkDrop preset üretici (#579) ----
    // 'Enerji', 'Sıcaklık', 'Yoğunluk', 'Hareket', 'sakin', 'soğuk', 'sıcak', 'Tünel', 'Girdap', 'Yok',
    // 'Durum', 'Shader', '🎲 Karıştır' ve 'Kaydediliyor…' başka yerlerde zaten var
    'MilkDrop Preset Üretici': 'MilkDrop Preset Generator',
    'Enerji, sıcaklık, yoğunluk ve hareketten özgün bir MilkDrop preseti yazar ya da kütüphanenizdeki presetlerin parçalarını karıştırır. Tamamen çevrimdışı; beğendiğinizi kütüphaneye kaydedin.':
      'Writes an original MilkDrop preset from energy, warmth, density and motion, or mixes parts of the presets in your library. Fully offline; save the ones you like to the library.',
    'coşkun': 'energetic',
    'seyrek': 'sparse',
    'yoğun': 'dense',
    'yavaş': 'slow',
    'hızlı': 'fast',
    'Halkalar': 'Rings',
    'Akıntı': 'Current',
    'Çiçek': 'Bloom',
    'Nefes': 'Breath',
    'Birleştirme': 'Composite',
    'Warp ve birleştirme': 'Warp and composite',
    'MilkDrop paneli kullanılamıyor.': 'The MilkDrop panel is not available.',
    'Kod okunamadı. Biçim: enerji-sıcaklık-yoğunluk-hareket-tohum': 'Could not read the code. Format: energy-warmth-density-motion-seed',
    'Kaydetme kullanılamıyor.': 'Saving is not available.',
    'Üretici': 'Generator',
    'Preset kütüphaneye kaydedildi.': 'Preset saved to the library.',
    'Kaydedilemedi.': 'Could not save.',
    'Üretici yüklenemedi.': 'The generator could not be loaded.',
    'ör. 50-50-50-50-k3x9ab': 'e.g. 50-50-50-50-k3x9ab',
    'Kod': 'Code',
    'Preset Üret': 'Generate Preset',
    'Kaydırıcılardaki eksenlerle üretir ve yükler': 'Generates and loads a preset from the slider axes',
    'Aynı eksenler, başka bir tohum': 'Same axes, another seed',
    'Kütüphaneye Kaydet': 'Save to Library',
    'Dalgalar': 'Waves',
    'Şekiller': 'Shapes',
    'Son Üretilen': 'Last Generated',
    'Kütüphanede': 'In the library',
    'Önizleme — kaydedilmedi': 'Preview — not saved',
    // Kütüphaneden karışım (#579); 'Görünüm', 'Yok' ve '◀'/'▶' zaten var
    'Kütüphaneden Karışım': 'Mash-up from Your Library',
    'Yeni Karışım': 'New Mash-up',
    'Her parçayı listede görünen presetlerden rastgele çeker': 'Draws every part at random from the presets shown in the list',
    'Ekrandakinden Başla': 'Use On-Screen Preset',
    'Altı parçanın hepsini ekrandaki presetten alır; sonra tek tek değiştirin': 'Takes all six parts from the preset on screen; then change them one by one',
    'Bu parçayı yeniden çek': 'Draw this part again',
    'Önceki karışım': 'Previous mash-up',
    'Sonraki karışım': 'Next mash-up',
    'Son Karışım': 'Last Mash-up',
    'Listede preset yok.': 'The list has no presets.',
    'Listede bu parçası olan başka preset yok.': 'No other preset in the list has this part.',
    'Önce MilkDrop listesinden bir preset seçin.': 'Choose a preset from the MilkDrop list first.',
    'Parçalar MilkDrop panelinin listesinde görünen presetlerden çekilir; arama ve süzgeç burada da geçerli. Her parça bütünüyle tek bir presetten gelir ve satırları olduğu gibi kopyalanır. Bir presetin shader\'ı başka bir presetin denklemlerine göre yazılmış olabilir, yani sonuç şaşırtabilir. Warp ve birleştirme bazen "yok" çıkar: o zaman görünümün kendi yankısı ve gaması çalışır. Oklar önceki karışımlara döner.':
      'Parts are drawn from the presets shown in the MilkDrop panel’s list; its search and filter apply here too. Each part comes whole from one preset and its lines are copied as they are. A preset’s shader may have been written for another preset’s equations, so the result can surprise you. Warp and composite sometimes come out as “none”: then the look’s own echo and gamma run. The arrows go back to earlier mash-ups.',
    'Tamamen bu bilgisayarda çalışır, hiçbir servise bağlanmaz. Kaydırıcıyı bırakınca aynı tohumla yeniden üretilir; zar düğmesi başka bir tohum dener. Kod eksenleri ve tohumu taşır: aynı kod her zaman aynı preseti verir. Önizleme kütüphaneye yazılmaz; puan, favori ve etiket kaydettikten sonra açılır. Hareket, dalga, şekil ve shader kalıpları bu uygulamada yazıldı, hiçbir preset paketinden alınmadı.':
      'Runs entirely on this computer and connects to no service. Releasing a slider generates again with the same seed; the dice button tries another seed. The code carries the axes and the seed: the same code always gives the same preset. A preview is not written to the library; rating, favorite and tags open once you save it. The motion, wave, shape and shader patterns were written in this app, not taken from any preset pack.',
    // ---- MilkDrop preset düzenleyici (#578) ----
    // 'Dalgalar', 'Şekiller', 'Birleştirme', 'Metin', 'Dalga', 'Şekil', 'Ad', 'Durum', 'Kaydediliyor…',
    // '✓ Kütüphanede', 'Önizleme — kaydedilmedi' ve kaydetme uyarıları yukarıda
    'MilkDrop Preset Düzenleyici': 'MilkDrop Preset Editor',
    'Ekrandaki MilkDrop presetinin denklemlerini, dalgalarını, şekillerini ve shader\'larını düzenleyin; sonuç çalışan görüntüde hemen görünür. Hatalar presetin kendi satırını gösterir. Asıl preset hiç değişmez.':
      'Edit the equations, waves, shapes and shaders of the MilkDrop preset on screen; the result shows at once in the running picture. Errors point at the preset’s own line. The original preset never changes.',
    'Her Kare': 'Per Frame',
    'Piksel': 'Pixel',
    'Değerler': 'Values',
    'Başlangıç (init)': 'Start (init)',
    'Her kare (per_frame)': 'Every frame (per_frame)',
    'Her nokta (per_point)': 'Every point (per_point)',
    'Kare denklemleri': 'Frame equations',
    'Piksel denklemleri': 'Pixel equations',
    'Birleştirme shader': 'Composite shader',
    'Yakınlaşma (zoom)': 'Zoom',
    'Bükülme (warp)': 'Warp',
    'Dönme (rot)': 'Rotation (rot)',
    'Sönüm (decay)': 'Decay',
    'Yankı yakınlaşması': 'Echo zoom',
    'Yankı saydamlığı': 'Echo alpha',
    'düzenlendi': 'edited',
    'Çevrilemedi': 'Could not be translated',
    'Desteklenmiyor': 'Not supported',
    'Shader derlenmedi': 'The shader did not compile',
    'Parantez kapanmamış': 'Unclosed parenthesis',
    'Fazladan kapanan parantez': 'Extra closing parenthesis',
    'Bilinmeyen işlev': 'Unknown function',
    'Bu blokta hata var: MilkDrop bloğu bütünüyle atlar, hiçbir satırı çalışmaz.':
      'This block has an error: MilkDrop skips the whole block, none of its lines run.',
    'Ayrıştırılamadı': 'Could not be parsed',
    'Hata yok': 'No errors',
    'satır': 'line',
    'Hatalar': 'Errors',
    'Bu presetin sürüm satırı bu aşamanın shader\'ını kullanmıyor: MilkDrop metni yok sayıyor ve sabit yolu çiziyor. Kullanmak için dosyanın MILKDROP_PRESET_VERSION ve PSVERSION satırlarını Metin sekmesinden düzeltin.':
      'This preset’s version line does not use this stage’s shader: MilkDrop ignores the text and draws the fixed path. To use it, fix the file’s MILKDROP_PRESET_VERSION and PSVERSION lines in the Text tab.',
    'dosyada yok': 'not in the file',
    'Presetin denklemleri bu değeri her karede kendisinden yeniden hesaplıyor; kaydırıcı hesabın başladığı değeri değiştirir.':
      'The preset’s equations recompute this value from itself every frame; the slider changes the value the calculation starts from.',
    'Presetin denklemleri bu değeri her karede baştan yazıyor; kaydırıcının görüntüye etkisi olmaz.':
      'The preset’s equations overwrite this value every frame; the slider has no effect on the picture.',
    'Presetin metni': 'Preset text',
    'Presetin bütün metni. Burada yapılan değişiklik öteki sekmelere de geçer.':
      'The preset’s whole text. Changes made here carry over to the other tabs.',
    'Dalganın rengi, nokta sayısı ve açık/kapalı hâli dosyadaki wavecode satırlarında; Metin sekmesinden değiştirilebilir.':
      'A wave’s color, point count and on/off state are in the file’s wavecode lines; change them in the Text tab.',
    'Şeklin kenar sayısı, konumu ve renkleri dosyadaki shapecode satırlarında; Metin sekmesinden değiştirilebilir.':
      'A shape’s side count, position and colors are in the file’s shapecode lines; change them in the Text tab.',
    'Düzenleyici': 'Editor',
    'Preset kütüphaneye kaydedildi. Asıl preset değişmedi.': 'Preset saved to the library. The original preset is unchanged.',
    'Düzenleyici yüklenemedi.': 'The editor could not be loaded.',
    'Ekrandakini Düzenle': 'Edit the Preset on Screen',
    'Ekrandaki MilkDrop presetini açar: denklemler, dalgalar, şekiller ve shader\'lar düzenlenir, sonuç çalışan görüntüde hemen görünür. Asıl preset hiç değişmez; beğendiğinizi yeni bir preset olarak kaydedin.':
      'Opens the MilkDrop preset on screen: edit its equations, waves, shapes and shaders, and the result shows at once in the running picture. The original preset never changes; save what you like as a new preset.',
    'Düzenlenen': 'Editing',
    'Kaydedileni Güncelle': 'Update the Saved Copy',
    'Yeni Preset Olarak Kaydet': 'Save as a New Preset',
    'Yeni Kopya': 'New Copy',
    'Baştan': 'Start Over',
    'Bütün değişiklikleri geri alır': 'Undoes every change',
    'Düzenleyiciyi kapatır; kaydedilmediyse asıl preset geri gelir': 'Closes the editor; if nothing was saved, the original preset comes back',
    'Değişiklik yazmayı bıraktıktan kısa süre sonra çalışan presete uygulanır. Düzenlerken otomatik geçiş duraklar. MilkDrop satırları araya bir şey koymadan birleştirir: deyimleri ; ile bitirin.':
      'A change reaches the running preset shortly after you stop typing. Automatic switching pauses while you edit. MilkDrop joins lines with nothing in between: end each statement with ;.',


    'MilkDrop': 'MilkDrop',
    'MilkDrop Presetleri': 'MilkDrop Presets',
    'MilkDrop motoru başlatılamadı': 'The MilkDrop engine could not start',

    // ---- Üretken görselleştirici modları ----
    'Üretken Sistemler': 'Generative Systems',
    'Ölçüm': 'Metering',
    'Akış Alanı': 'Flow Field',
    'Sürü': 'Flock',
    'Voronoi': 'Voronoi',
    'Truchet': 'Truchet',
    'Moiré': 'Moiré',
    'Dalga Girişimi': 'Wave Interference',
    'İpler': 'Ropes',
    'Galaksi': 'Galaxy',
    'DNA Sarmalı': 'DNA Helix',
    'İzometrik Şehir': 'Isometric City',
    'Çekici Alanı': 'Attractor Field',
    'Osiloskop (XY)': 'Oscilloscope (XY)',
    'Gonyometre': 'Goniometer',
    'Kroma Çemberi': 'Chroma Wheel',

    // ---- Ses çözümlemesi ----
    'Sinyalden çıkarılan canlı ölçümler: tonalite, akor, perde, gürlük, tını, armonik/vurmalı dengesi ve nota sınıfı dağılımı. Hepsi modülasyon matrisinde kaynak olarak kullanılabilir.':
      'Live measurements taken from the signal: key, chord, pitch, loudness, timbre, harmonic/percussive balance and pitch-class distribution. Every one of them is available as a modulation source.',
    'Nota C': 'Note C', 'Nota C#': 'Note C#', 'Nota D': 'Note D', 'Nota D#': 'Note D#',
    'Nota E': 'Note E', 'Nota F': 'Note F', 'Nota F#': 'Note F#', 'Nota G': 'Note G',
    'Nota G#': 'Note G#', 'Nota A': 'Note A', 'Nota A#': 'Note A#', 'Nota B': 'Note B',
    // LUFS ölçeri (BS.1770)
    'Yaklaşık LUFS': 'Approximate LUFS',
    'Önizleme sesinden yaklaşık ölçüm; yayın/mastering ölçeri yerine geçmez.': 'Approximate preview-audio measurement; not a substitute for a broadcast/mastering meter.',
    'Gürlük (LUFS)': 'Loudness (LUFS)',
    'Anlık (M)': 'Momentary (M)',
    'Kısa Süreli (S)': 'Short-term (S)',
    'Entegre (I)': 'Integrated (I)',
    'Anlık Gürlük': 'Momentary Loudness',
    'Entegreyi Sıfırla': 'Reset Integrated',
    'Akıllı Sessizlik Filtresi': 'Smart Silence Filter',
    // Kendi sesi (#1213)
    'Kendi Sesini Sistem Sesinden Hariç Tut': 'Exclude the App\'s Own Audio from System Audio',
    'Zaman çizelgesi sesi görselleştiriciye doğrudan uygulamanın içinden gider ve seçili kaynakla karışır. Açıkken Windows\'ta sistem sesi bu uygulama hariç yakalanır, böylece aynı ses iki kez sayılmaz. Diğer platformlarda sistem sesi zaten bu sesi taşıyorsa ikinci kez eklenmez. Yayın ve kayıt yazılımları uygulamanın sesini her durumda duyar.':
      'Timeline audio goes to the visualizer directly from inside the app and is mixed with the selected source. When on, Windows captures system audio without this app, so the same sound is not counted twice. On other platforms it is not added again when system audio already carries it. Streaming and recording software always hears the app\'s audio.',
    '50/60 Hz donanım uğultusu ve boşta dip gürültüsünü filtreler': 'Filters 50/60 Hz hardware hum and idle noise floor',
    'Donanım dip gürültüsü / şebeke uğultusu algılandı (50/60 Hz). Düzeltmeli moda geçmek için Akıllı Sessizlik Filtresini açabilirsiniz.':
      'Hardware noise floor / mains hum detected (50/60 Hz). You can enable the Smart Silence Filter to switch to corrected mode.',
    'Filtreyi Aç': 'Enable Filter',
    'Akıllı Sessizlik Filtresi etkinleştirildi.': 'Smart Silence Filter enabled.',
    'Sessizlik Filtresi': 'Silence Filter',
    'MilkDrop, Ses Analizi kartındaki genel ayarları (Hassasiyet, Yumuşatma, Bas Vurgusu, Akıllı Sessizlik Filtresi) kullanmaz. Bu filtre açıkken ses eşiğin altında bekleme süresi kadar kalırsa MilkDrop tam sessizlik görür.':
      'MilkDrop does not use the general settings in the Audio Analysis card (Sensitivity, Smoothing, Bass Boost, Smart Silence Filter). With this filter on, if the audio stays below the threshold for the hold time, MilkDrop receives full silence.',
    'Filtre Eşiği': 'Filter Threshold',
    'Bu RMS düzeyinin altındaki ses MilkDrop için dip gürültüsü sayılır.': 'Audio below this RMS level counts as background noise for MilkDrop.',
    'Bekleme': 'Hold',
    'Filtrenin kapanmadan önce beklediği süre (saniye). Ses eşiği aşınca hemen açılır.': 'How long the filter waits before closing (seconds). It opens as soon as the audio crosses the threshold.',
    'Kazanç': 'Gain',
    "Yalnız MilkDrop'a giden sesin genliği. 1 = değişmez.": 'Amplitude of the audio sent to MilkDrop only. 1 = unchanged.',
    'MilkDrop Ses Girişi': 'MilkDrop Audio Input',
    'Yalnızca MilkDrop presetlerini etkiler.': 'Affects MilkDrop presets only.',
    "Yalnız MilkDrop'a giden sesin kareler arası yumuşatması. 0 = değişmez.": 'Frame-to-frame smoothing of the audio sent to MilkDrop only. 0 = unchanged.',
    'Açıkken 50/60 Hz donanım uğultusu ve boşta dip gürültüsü sessizlik sayılır. Temiz stüdyo donanımında ham analiz için kapatılabilir (müzikte kayıp olmaz; yalnızca çok kısık saf test sinyallerinde etkilidir).':
      'When enabled, 50/60 Hz hardware hum and idle noise floor are treated as silence. Can be disabled for raw analysis on clean studio hardware (no loss in music; only affects ultra-quiet pure test signals).',
    'Buradaki her ölçüm modülasyon matrisinde kaynak olarak kullanılabilir. Sahne sese tepki vermiyorsa önce buraya bakın: sinyal geliyor mu, tek kanal mı, sessizlik eşiğinin altında mı? Akıllı Sessizlik Filtresi müzikte hiçbir kayba yol açmaz (yalnızca 115 Hz altı aşırı kısık saf test sinyalleri hariç). Temiz stüdyo donanımlarında ham analiz için filtre kapatılabilir.':
      'Every measurement here can be used as a source in the modulation matrix. If a scene does not react to audio, check here first: is signal coming through, single channel, or below silence threshold? Smart Silence Filter causes no loss in music (except ultra-quiet pure test signals below 115 Hz). Can be disabled for raw analysis on clean studio hardware.',

    // ---- Modülasyon matrisi ----
    'Modülasyon Matrisi': 'Modulation Matrix',
    'Herhangi bir kaynağı (bas, LFO, zarf, makro, rastgele, tempo) herhangi bir sayısal ayara bağlayın. Kaydedilen ayarlar değişmez; modülasyon yalnızca çizim anında uygulanır ve dışa aktarımda da birebir çalışır.':
      'Connect any source (bass, LFO, envelope, macro, random, tempo) to any numeric setting. Your saved settings are never altered — modulation is applied at draw time only, and works identically on export.',
    'Bölüm': 'Division',
    'Hız (Hz)': 'Rate (Hz)',
    'Faz': 'Phase',

    // Kaynak grupları ve adları
    'Vuruş Zarfı': 'Beat Envelope',
    'Vuruş (tetik)': 'Beat (trigger)',
    'Spektrum': 'Spectrum',
    'Bant 1': 'Band 1', 'Bant 2': 'Band 2', 'Bant 3': 'Band 3', 'Bant 4': 'Band 4',
    'Bant 5': 'Band 5', 'Bant 6': 'Band 6', 'Bant 7': 'Band 7', 'Bant 8': 'Band 8',
    'Zarf 1': 'Envelope 1', 'Zarf 2': 'Envelope 2',
    'Makro 1': 'Macro 1', 'Makro 2': 'Macro 2', 'Makro 3': 'Macro 3', 'Makro 4': 'Macro 4',
    'Makro 5': 'Macro 5', 'Makro 6': 'Macro 6', 'Makro 7': 'Macro 7', 'Makro 8': 'Macro 8',

    // Dalga biçimleri

    // Eğriler ve kipler
    'Yumuşak': 'Eased',

    // Hedef katalogu grupları ve alan adları

    // ---- Mobil uzaktan kumanda (yayın sunucusunun servis ettiği sayfa) ----
    'CaYaDev SoundVisualizer — Uzaktan Kumanda': 'CaYaDev SoundVisualizer — Remote Control',
    'CaYaDev SoundVisualizer — Yayın Katmanı': 'CaYaDev SoundVisualizer — Streaming Overlay',
    'DEV Kumanda': 'DEV Remote',
    'Bağlanıyor…': 'Connecting…',
    'Bağlı': 'Connected',
    'CaYaDev SoundVisualizer ile bağlantı yok — uygulama açık mı?': 'No connection to CaYaDev SoundVisualizer — is the application running?',
    // Yayın katmanı tanı kartı, ?debug=1 (#565) — sayılar ayrı düğümde
    'Yayın katmanı tanılaması': 'Overlay diagnostics',
    'Bağlantı': 'Connection',
    'Yapılandırma': 'Configuration',
    'Sayfa çizimi': 'Page rendering',
    'Sürüm': 'Version',
    'Son hata': 'Last error',
    'bağlı': 'connected',
    'bağlanıyor': 'connecting',
    'bağlantı yok': 'not connected',
    'bağlantı hatası': 'connection error',
    'deneme': 'attempts',
    'geldi': 'received',
    'gelmedi': 'not received',
    'sn önce': 's ago',
    'dk önce': 'min ago',
    'kare/sn': 'frames/s',
    'son kare': 'last frame',
    'ses karesi gelmedi': 'no audio frames yet',
    'uygulama ayarı': 'app setting',
    'karartma': 'blackout',
    'yüklenemedi': 'failed to load',
    'Görselleştirme': 'Visualization',
    'Aç': 'Open',
    'Renk Şablonları': 'Color Presets',
    'Studio Presetleri': 'Studio Presets',
    'Önceki sahne': 'Previous scene', 'Sonraki sahne': 'Next scene',
    'Önceki şablon': 'Previous preset', 'Sonraki şablon': 'Next preset',
    'Önceki preset': 'Previous preset', 'Sonraki preset': 'Next preset',
    'sahne yok': 'no scenes', 'şablon': 'preset', 'preset': 'preset',
    'Kayıtlı sahne yok.': 'No saved scenes.',
    'Kayıtlı sahne yok. Bilgisayardaki panelden sahne kaydedin.': 'No saved scenes. Save one from the panel on your computer.',
    'Özel renkler': 'Custom colors', 'şablona uymuyor': 'no preset match',

    // Kumandadaki kısa mod adları
    'Nokta': 'Dots', 'Silüet': 'Skyline', 'Kutup': 'Polar', 'Helis': 'Helix',
    'Yıldız': 'Starfield', 'Bokeh': 'Bokeh', 'Yağmur': 'Rain',
    'Petek': 'Hex', 'Düz': 'Solid', 'Izgara': 'Grid', 'Gradyan': 'Gradient',
    'Kar': 'Snow',
    'Merkez': 'Center', 'Segment': 'Blocks', 'Nokta Matris': 'Dot Matrix', 'Işın': 'Starburst',
    'Nesneler': 'Objects',

    // ---- Studio Shader Presets & Parameter Labels ----
    'Bulut Katmanları': 'Cloud Layers',
    'Mürekkep Akışı': 'Ink Flow',
    'Kalıcılık': 'Persistence',
    'Çok geçişli: mürekkep bir akış alanında sürükleniyor, spektrumun üç bandı yeni renk bırakıyor.': 'Multi-pass: ink drifts through a flow field while three bands of the spectrum lay down new color.',
    'Katmanlı fbm gürültüsü; bas alt katmanları şişirir.': 'Layered FBM noise; bass swells lower layers.',
    'Kıvrım Akışı': 'Curl Flow',
    'Curl gürültüsünde sürüklenen çizgiler.': 'Lines drifting through curl noise.',
    'Lav Lambası': 'Lava Lamp',
    'Yavaş yükselen metabol damlalar.': 'Slowly rising metaball blobs.',
    'Mürekkep Yayılması': 'Ink Diffusion',
    'Suya damlayan mürekkep; vuruşta yeni damla.': 'Ink dropping into water; new drop on beat.',
    'Duman Halkaları': 'Smoke Rings',
    'Kameraya doğru akan halkalar.': 'Rings flowing toward the camera.',
    'Petek Akışı': 'Hex Flow',
    'Altıgen ızgara; her hücre bir frekans bandına bağlı.': 'Hexagonal grid; each cell bound to a frequency band.',
    'Bükülmüş Izgara': 'Warped Grid',
    'Perspektif ızgara; bas yüzeyi büker.': 'Perspective grid; bass warps the surface.',
    'Truchet Örgü': 'Truchet Weave',
    'Vuruşta yön değiştiren çeyrek yaylar.': 'Quarter arcs reversing direction on beat.',
    'Moiré Girişimi': 'Moiré Interference',
    'Hafifçe farklı açılarda üst üste binen ızgaralar.': 'Grids overlapping at slightly different angles.',
    'Kristal Mağara': 'Crystal Cave',
    'Voronoi hücreleri, kristal kenarlarıyla.': 'Voronoi cells with crystalline edges.',
    'Mandelbrot Yakınlaşması': 'Mandelbrot Zoom',
    'Sonsuz yakınlaşan kaçış-zamanı fraktalı.': 'Infinitely zooming escape-time fractal.',
    'Julia Kümesi': 'Julia Set',
    'Tiz sesle şekil değiştiren Julia kümesi.': 'Julia set morphing with high frequencies.',
    'Yanan Gemi': 'Burning Ship',
    'Mandelbrot ailesinin mutlak değerli akrabası.': 'Absolute-value relative of the Mandelbrot family.',
    'Apollonius Çemberleri': 'Apollonian Circles',
    'Yinelemeli olarak paketlenmiş çemberler.': 'Recursively packed circles.',
    'Kaleydoskopik IFS': 'Kaleidoscopic IFS',
    'Katlanan uzay; her katlama simetriyi artırır.': 'Folding space; each fold increases symmetry.',
    'Menger Süngeri': 'Menger Sponge',
    'Işın yürüyüşüyle çizilen üç boyutlu fraktal.': '3D fractal rendered with ray marching.',
    'Mandelbulb': 'Mandelbulb',
    'Üç boyutlu fraktal; kuvveti sese bağlı.': '3D fractal; power responds to audio.',
    'Işık Tüneli': 'Light Tunnel',
    'Kutupsal tünel; duvar dokusu spektrumdan.': 'Polar tunnel; wall texture driven by spectrum.',
    'Yıldız Sıçraması': 'Star Warp',
    'Işık hızına geçen yıldız alanı.': 'Starfield jumping to lightspeed.',
    'Kutup Perdesi': 'Aurora Curtain',
    'Dikey perdeler halinde akan ışık.': 'Light flowing in vertical curtains.',
    'Sıvı Metal': 'Liquid Metal',
    'Metal Bantlar': 'Metal Bands',
    // Studio: Sahnede Kullan ve kaydedilmemiş değişiklik
    'Kaydet ve Uygula': 'Save and Apply',
    'Değişiklikleri At': 'Discard Changes',
    'Shader derlenmiyor; sahneye uygulanmadı. Önce hatayı düzeltin.': 'The shader does not compile, so it was not applied. Fix the error first.',
    'Sahnede kullanmak için önce kaydedilmesi gerekiyor. Değişiklikler kaydedilecek.': 'It has to be saved before it can be used on the scene. Your changes will be saved.',
    'Sahnede kullanmak için önce kaydedilmesi gerekiyor. Yerleşik preset değişmez; kendi kopyan kaydedilir.': 'It has to be saved before it can be used on the scene. The built-in preset stays as it is; your own copy is saved.',
    'Eşyükselti bantlarıyla metalik yüzey.': 'Metallic surface with contour bands.',
    'Neon Yağmur': 'Neon Rain',
    'Düşen ışık çizgileri.': 'Falling streaks of light.',
    'Reaksiyon Deseni': 'Reaction Pattern',
    'Gray-Scott görünümlü organik desen.': 'Gray-Scott style organic pattern.',
    'Su Kostikleri': 'Water Caustics',
    'Su yüzeyinden kırılan ışık çizgileri.': 'Rays of light refracting through water surface.',
    'Prizma Işıması': 'Prism Radiance',
    'Işınsal prizma dilimleri; her dilim bir bant.': 'Radial prism slices; each slice a frequency band.',
    'Işıyan Barlar': 'Glowing Bars',
    'Spektrum barları, yumuşak parlamayla.': 'Spectrum bars with soft glow.',
    'Spektrum Halkası': 'Spectrum Ring',
    'Dairesel spektrum; yarıçap frekansa göre.': 'Circular spectrum; radius responds to frequency.',
    'Dalga Alanı': 'Wave Field',
    'Dalga formunun kendisinden üretilen yüzey.': 'Surface generated from the waveform itself.',
    'Vuruş Patlaması': 'Beat Burst',
    'Her vuruşta dışa açılan halka.': 'Ring expanding outward on every beat.',
    'Parlayan Osiloskop': 'Glowing Oscilloscope',
    'Dalga formu, fosfor parlamasıyla.': 'Waveform with phosphor glow.',
    'Frekans Ağı': 'Frequency Mesh',
    'Perspektifte kayan spektrum ağı.': 'Spectrum mesh scrolling in perspective.',
    'Nota Çemberi': 'Note Ring',
    'On iki dilim; her dilim bir nota sınıfı bölgesi.': 'Twelve slices; each slice a pitch class zone.',
    'Parçacık Akışı': 'Particle Flow',
    'Gürültü alanında sürüklenen ışık noktaları.': 'Points of light drifting in noise field.',
    'Kaleydoskop Spektrum': 'Kaleidoscope Spectrum',
    'Tek dilime çizilen spektrum, N kez aynalanır.': 'Spectrum drawn on a single slice, mirrored N times.',
    'Nabız Izgarası': 'Pulse Grid',
    'Hücre ızgarası; her hücre bir bant.': 'Cell grid; each cell a frequency band.',
    'Sıvı Barlar': 'Liquid Bars',
    'Barlar arası yumuşak geçişle akışkan tepe çizgisi.': 'Fluid peak line with smooth interpolation between bars.',

    // Parametre etiketleri
    'Yarıçap': 'Radius',
    'İç Yarıçap': 'Inner Radius',
    'Dış Yarıçap': 'Outer Radius',
    'Genlik': 'Amplitude',
    'Keskinlik': 'Sharpness',
    'Çizgi Sıklığı': 'Line Frequency',
    'Damla': 'Drop',
    'Yumuşaklık': 'Softness',
    'Kontrast': 'Contrast',
    'Halka': 'Ring',
    'Hücre Boyutu': 'Cell Size',
    'Çizgi': 'Line',
    'Bükülme': 'Warp',
    'Karo': 'Tile',
    'Değişim': 'Change',
    'Sıklık': 'Frequency',
    'Açı Farkı': 'Angle Offset',
    'Dönme': 'Rotation',
    'Kenar': 'Edge',
    'Yakınlaşma Hızı': 'Zoom Speed',
    'Yineleme': 'Iterations',
    'Merkez X': 'Center X',
    'Merkez Y': 'Center Y',
    'Ses Etkisi': 'Audio Influence',
    'Katlama': 'Folds',
    'Yakınlık': 'Proximity',
    'Kuvvet': 'Power',
    'Burgu': 'Twist',
    'Yoğunluk': 'Density',
    'Uzama': 'Stretch',
    'Yükseklik': 'Height',
    'Bant': 'Band',
    'Sütun': 'Column',
    'Kuyruk': 'Tail',
    'Dilim': 'Slice',
    'Sönüm': 'Damping',
    'Bar': 'Bar',
    'Kayma': 'Shift',
    'Yuvarlaklık': 'Roundness',
    'Zamanlama': 'Timing',
    'Sönme': 'Decay',
    'İç Dönüş': 'Swirl',
    'Yatay Kayma': 'Horizontal Shift',
    'Dikey Kayma': 'Vertical Shift',
    'Dalga Genliği': 'Wave Amplitude',
    'Dalga Kalınlığı': 'Wave Thickness',
    'Bas → Yakınlaşma': 'Bass → Zoom',
    'Bas → Dönüş': 'Bass → Rotate',
    'Kaydırıcı': 'Slider',
    'Anahtar': 'Toggle',
    'Renk': 'Color',
    'adım': 'step',
    'varsayılan': 'default',
    'Etiket': 'Label',
    'uAd': 'uName',
    'Kısa açıklama (isteğe bağlı)': 'Short description (optional)',
    'Soldan bir preset seç ya da yeni bir tane oluştur.': 'Select a preset from the left or create a new one.',
    'Varyasyon: şu anki görünümü isimlendirip saklar, kod gerektirmez. Shader: sıfırdan kendi efektini yazarsın.': 'Variation: names and saves the current look, no code required. Shader: write your own effect from scratch.',

    // Modülasyon Matrisi Kökleri ve Grupları
    'Görselleştirici': 'Visualizer',
    'Arkaplan': 'Background',
    'Arka Plan': 'Background',
    '3B Geometri': '3D Geometry',
    'Görsel Nesneler': 'Visual Objects',
    'Kromatik Sapma': 'Chromatic Aberration',
    'Aydınlatma': 'Lighting',
    'Ses': 'Audio',
    'Logo': 'Logo',
    'Zarf': 'Envelope',
    'Makro': 'Macro',
    'Çözümleme': 'Analysis',
    'Nota Sınıfı': 'Pitch Class',
    'Diğer': 'Other',
    'Tempo': 'Tempo',

    // Modülasyon ve Alan Etiketleri
    'Parlama': 'Glow',
    'Saydamlık': 'Opacity',
    'Kalınlık': 'Thickness',
    'Boşluk': 'Gap',
    'Duyarlılık': 'Sensitivity',
    'Çizgi Kalınlığı': 'Line Width',
    'Yumuşatma': 'Smoothing',
    'Hız': 'Speed',
    'Parlaklık': 'Brightness',
    'Tepki': 'Reaction',
    'Ölçek': 'Scale',
    'Dönüş': 'Rotation',
    'Dönüş Hızı': 'Spin Speed',
    'Eğim': 'Tilt',
    'Yakınlaşma': 'Zoom',
    'Bozulma': 'Deformation',
    'Nokta Boyutu': 'Point Size',
    'Çözünürlük': 'Resolution',
    'Bas → Kamera': 'Bass → Camera',
    'Nabız': 'Pulse',
    'Yatay': 'Horizontal',
    'Dikey': 'Vertical',
    'Bas Vurgusu': 'Bass Boost',
    'Şiddet': 'Intensity',
    'Miktar': 'Amount',
    'Boyut': 'Size',
    'İntegrasyon Adımı': 'Integration Step',
    'Renk Kayması': 'Hue Shift',
    'Doygunluk': 'Saturation',
    'Karışım': 'Blend',
    // Ton eşleme ve 3B LUT efektleri
    'Ton Eşleme (ACES / AgX)': 'Tonemap (ACES / AgX)',
    'Pozlama (EV)': 'Exposure (EV)',
    'Eğri (0 ACES · 1 AgX · 2 Reinhard)': 'Curve (0 ACES · 1 AgX · 2 Reinhard)',
    '3B LUT (.cube)': '3D LUT (.cube)',
    'LUT Dosyası': 'LUT File',
    '.cube Yükle': 'Load .cube',
    'LUT yüklenmedi: görüntü değişmez': 'No LUT loaded: the image is unchanged',
    'LUT okunamadı': 'Could not read the LUT',
    'Dosya boş.': 'The file is empty.',
    'Dosya çok büyük.': 'The file is too large.',
    'LUT_3D_SIZE satırı bulunamadı.': 'No LUT_3D_SIZE line found.',
    'LUT boyutu desteklenmiyor.': 'This LUT size is not supported.',
    '1B LUT desteklenmiyor; 3B .cube dosyası seçin.': '1D LUTs are not supported; pick a 3D .cube file.',
    'Veri satırı okunamadı.': 'A data line could not be read.',
    'Dosyada beklenenden fazla satır var.': 'The file has more rows than expected.',
    'Dosyada beklenenden az satır var.': 'The file has fewer rows than expected.',
    'DOMAIN_MIN/MAX satırı okunamadı.': 'The DOMAIN_MIN/MAX line could not be read.',
    'Yalnız 0..1 giriş aralıklı LUT desteklenir.': 'Only LUTs with a 0..1 input range are supported.',

    // Modülasyon Paneli Arayüzü
    '+ Yönlendirme Ekle': '+ Add Route',
    'Hepsini Temizle': 'Clear All',
    'Tüm yönlendirmeler silinsin mi?': 'Delete all routings?',
    'Modülasyon Etkin': 'Modulation Enabled',
    'Makrolar': 'Macros',
    'LFO (4)': 'LFOs (4)',
    'Zarf Takipçileri (2)': 'Envelope Followers (2)',
    'Serbest Bantlar (4)': 'Custom Bands (4)',
    'Serbest Bant': 'Custom Band',
    'Serbest Bant 1': 'Custom Band 1', 'Serbest Bant 2': 'Custom Band 2',
    'Serbest Bant 3': 'Custom Band 3', 'Serbest Bant 4': 'Custom Band 4',
    'Alt Frekans': 'Low Frequency',
    'Üst Frekans': 'High Frequency',
    'Taban (0)': 'Floor (0)',
    'Tavan (1)': 'Ceiling (1)',
    'Bir frekans aralığı ve dB penceresi seçin: alt sınırda kaynak 0, üst sınırda 1 olur. Yönlendirmelerde "Serbest Bant" grubundan seçilir.': 'Pick a frequency range and a dB window: the source is 0 at the floor and 1 at the ceiling. Routes find it in the "Custom Band" group.',
    'Rastgele Üreteç': 'Random Generator',
    'Adım Sıralayıcı (2)': 'Step Sequencers (2)',
    'Sıralayıcı': 'Sequencer',
    'Sıralayıcı 1': 'Sequencer 1', 'Sıralayıcı 2': 'Sequencer 2',
    'Adımlar': 'Steps',
    'Adım Sayısı': 'Step Count',
    'Kayarak Geçiş': 'Glide',
    'Adımları Sıfırla': 'Clear Steps',
    'Tempoya kilitli adım dizisi. Her adımın yüksekliği o adımdaki değerdir (0..1). Yönlendirmelerde "Sıralayıcı" grubundan seçilir.': 'A tempo-locked step pattern. Each step\'s height is its value (0..1). Routes find it in the "Sequencer" group.',
    'Kaynak Bant': 'Source Band',
    'Atak': 'Attack',
    'Bırakma': 'Release',
    'Tempoya Kilitle': 'Sync to Tempo',
    'Darbe Genişliği': 'Pulse Width',
    'Çift Kutuplu (-1..1)': 'Bipolar (-1..1)',
    'Bir makroyu birden çok yönlendirmeye bağlayın: tek düğme sahnenin tamamını sürer.': 'Connect a macro to multiple routes: a single knob drives the entire scene.',
    'Henüz yönlendirme yok. "Yönlendirme Ekle" ile bası bir efekt parametresine ya da bir LFO\'yu kameraya bağlayın.': 'No routing yet. Connect bass to an effect parameter or an LFO to camera using "Add Route".',
    'Sinüs': 'Sine',
    'Üçgen': 'Triangle',
    'Testere ↑': 'Saw ↑',
    'Testere ↓': 'Saw ↓',
    'Kare': 'Square',
    'Darbe': 'Pulse',
    'Rastgele (basamaklı)': 'Random (stepped)',
    'Rastgele (yumuşak)': 'Random (smooth)',
    'Doğrusal': 'Linear',
    'Üstel': 'Exponential',
    'Üstel (güçlü)': 'Exponential (strong)',
    'Logaritmik': 'Logarithmic',
    'S Eğrisi': 'S-Curve',
    'Mutlak': 'Absolute',
    'Değeri Belirle': 'Set Value',
    'Üstüne Ekle': 'Add',
    'Çarp': 'Multiply',
    'Genel': 'Overall',
    'Bas': 'Bass',
    'Orta': 'Mid',
    'Tiz': 'Treble',
    'Alt Sınır': 'Min',
    'Üst Sınır': 'Max',
    'Basamak': 'Steps',
    'Ters Çevir': 'Invert',
    'sürekli': 'continuous',
    'yok': 'none',
    'Hedef': 'Target',
    'Kaynak': 'Source',
    'Eğri': 'Curve',
    'Kip': 'Mode',
    'Anlık': 'Live',
    '— hedef seçin —': '— pick a target —',
    'Akor Kökü': 'Chord Root',
    'Tonalite Güveni': 'Key Confidence',
    'Tepe Faktörü': 'Crest Factor',
    'Tayf Yayılımı': 'Spectral Spread',
    'Bas Davul (tetik)': 'Bass Drum (trigger)',
    'Trampet (tetik)': 'Snare (trigger)',
    'Hi-Hat (tetik)': 'Hi-Hat (trigger)',
    'Zaman (testere)': 'Time (saw)',
    'Vuruş Fazı': 'Beat Phase',
    'Ölçü Fazı': 'Bar Phase',
    'Sabit (1.0)': 'Constant (1.0)',

    // Ses Çözümleme Paneli (Audio Analysis)
    'Müzikal': 'Musical',
    'Tonalite': 'Key',
    'Akor': 'Chord',
    'Perde': 'Pitch',
    'Akor Güveni': 'Chord Confidence',
    'Seviye': 'Level',
    'Gürlük': 'Loudness',
    'Tepe': 'Peak',
    'Dinamik': 'Dynamics',
    'Durum': 'Status',
    'sessiz': 'silent',
    'sinyal var': 'signal present',
    'Tını': 'Timbre',
    'Tayf Merkezi': 'Spectral Centroid',
    'Tayf Düzlüğü': 'Spectral Flatness',
    'Yuvarlanma': 'Spectral Rolloff',
    'Tayf Akısı': 'Spectral Flux',
    'Yapı': 'Structure',
    'Armonik Oran': 'Harmonic Ratio',
    'Vurmalı Oran': 'Percussive Ratio',
    'Stereo Genişlik': 'Stereo Width',
    'Stereo Korelasyon': 'Stereo Correlation',
    'Davul': 'Drums',
    'Bas Davul': 'Bass Drum',
    'Trampet': 'Snare',
    'Hi-Hat': 'Hi-Hat',
    'Nota Sınıfları': 'Pitch Classes',
    'Buradaki her ölçüm modülasyon matrisinde kaynak olarak kullanılabilir. Sahne sese tepki vermiyorsa önce buraya bakın: sinyal geliyor mu, tek kanal mı, sessizlik eşiğinin altında mı?': 'Every metric here can be used as a source in the modulation matrix. If the scene does not react to audio, check here first: is signal coming in, single channel, or below silence threshold?',

    // Harici Kontrol (MIDI / OSC)
    'Öğren': 'Learn',
    'Ses · Hassasiyet': 'Audio · Sensitivity',
    'Ses · Yumuşatma': 'Audio · Smoothing',
    'Ses · Bas Vurgusu': 'Audio · Bass Boost',
    'Görselleştirici · Hassasiyet': 'Visualizer · Sensitivity',
    'Görselleştirici · Parlama': 'Visualizer · Glow',
    'Görselleştirici · Bar Sayısı': 'Visualizer · Bar Count',
    'Görselleştirici · Bar Boşluğu': 'Visualizer · Bar Gap',
    'Görselleştirici · Çizgi Kalınlığı': 'Visualizer · Line Width',
    'Görselleştirici · Genlik': 'Visualizer · Amplitude',
    'Görselleştirici · Yükseklik': 'Visualizer · Height',
    'Arkaplan · Akış Hızı': 'Background · Flow Speed',
    'Arkaplan · Ses Tepkisi': 'Background · Audio Reactivity',
    'Arkaplan · Parlaklık': 'Background · Brightness',
    'Arkaplan · Renk Kayması': 'Background · Hue Shift',
    'Arkaplan · Vinyet': 'Background · Vignette',
    'Logo · Saydamlık': 'Logo · Opacity',
    'Logo · Boyut': 'Logo · Size',
    'Geri Besleme · Yakınlaşma': 'Feedback · Zoom',
    'Geri Besleme · Sönme': 'Feedback · Decay',
    'Geri Besleme · Bükülme': 'Feedback · Warp',
    'Geri Besleme · Dönüş': 'Feedback · Rotation',
    'Medya · Saydamlık': 'Media · Opacity',
    'Medya · Kaleydoskop': 'Media · Kaleidoscope',
    'Eylem · Sonraki Görselleştirici': 'Action · Next Visualizer',
    'Eylem · Önceki Görselleştirici': 'Action · Previous Visualizer',
    'Eylem · Sonraki Arkaplan': 'Action · Next Background',
    'Eylem · Sonraki Sahne': 'Action · Next Scene',
    'Eylem · Sonraki Renk Şablonu': 'Action · Next Color Preset',
    'Eylem · Karart (aç/kapa)': 'Action · Blackout (toggle)',
    'Çizelge · Oynat': 'Timeline · Play',
    'Çizelge · Duraklat': 'Timeline · Pause',
    'Çizelge · Durdur ve Başa Dön': 'Timeline · Stop and Rewind',
    'Çizelge · Sonraki İşaret': 'Timeline · Next Marker',
    'Çizelge · Önceki İşaret': 'Timeline · Previous Marker',
    'Deste · Hepsini Durdur': 'Deck · Stop All',
    /* MilkDrop denetleyici hedefleri (#570) */
    'MilkDrop · Geçiş Süresi': 'MilkDrop · Preset Transition',
    'MilkDrop · Otomatik Geçiş': 'MilkDrop · Auto Advance',
    'MilkDrop · Rastgele Pay': 'MilkDrop · Random Spread',
    'MilkDrop · Sert Geçiş Eşiği': 'MilkDrop · Hard Cut Threshold',
    'MilkDrop · Ağ Sıklığı': 'MilkDrop · Mesh Density',
    'MilkDrop · İç Çözünürlük': 'MilkDrop · Internal Resolution',
    'MilkDrop · Sonraki Preset': 'MilkDrop · Next Preset',
    'MilkDrop · Önceki Preset': 'MilkDrop · Previous Preset',
    'MilkDrop · Rastgele Preset': 'MilkDrop · Random Preset',
    'MilkDrop · Şimdi Kes (geçişsiz)': 'MilkDrop · Cut Now (no blend)',
    'MilkDrop · Kilit (aç/kapa)': 'MilkDrop · Lock (toggle)',
    'MilkDrop · Puanı Artır': 'MilkDrop · Rating Up',
    'MilkDrop · Puanı Azalt': 'MilkDrop · Rating Down',
    'MilkDrop · Favori (aç/kapa)': 'MilkDrop · Favourite (on/off)',

    // Sahne Panelleri, Aydınlatma ve Arayüz
    'Zincir boşken sahne doğrudan kompozit edilir; hiçbir ek maliyet yoktur. Efekt eklediğinizde sahne tek yüzeye birleştirilip GPU\'da işlenir ve efektler dışa aktarımda da aynı sırayla uygulanır.': 'When chain is empty, scene is directly composited with no overhead. When you add effects, scene is rendered to a single surface on the GPU and effects are applied in the same order during export.',
    'Katı geometri ağı bir kez kurulup GPU\'da kalır; sese bağlı bozulma vertex shader\'da yapılır. Nokta bulutu üreten şekillerde (IFS) çizim kipi otomatik olarak nokta olur.': 'Solid geometry mesh is built once and stays on the GPU; audio-driven deformation is computed in the vertex shader. Shapes generating point clouds (IFS) automatically use points drawing mode.',
    'Sahne renklerini standart DMX protokolüyle (Art-Net) ışık konsollarına, DMX arayüzlerine ve QLC+ gibi yazılımlara yollar. Windows Dynamic Lighting\'in yerine geçmez; o tüketici aygıtlarını, bu sahne ışıklarını sürer.': 'Sends scene colors via standard DMX protocol (Art-Net) to lighting consoles, DMX interfaces, and software like QLC+. Does not replace Windows Dynamic Lighting; that drives consumer devices, this drives stage fixtures.',
    'Varsayılan hedef yayın adresidir; ağdaki tüm Art-Net düğümleri paketi alır. Tek bir arayüze göndermek isterseniz onun IP adresini yazın. DMX 44 Hz üstünü zaten taşımaz, bu yüzden gönderim hızı orada sınırlıdır.': 'Default destination is broadcast address; all Art-Net nodes on network receive packet. If you want to send to a single interface, enter its IP address. DMX does not carry above 44 Hz, so transmission rate is limited there.',
    'Yukarı taşı': 'Move up',
    'Aşağı taşı': 'Move down',
    'Kaldır': 'Remove',
    'Gönderim Hızı': 'Send Rate',
    'Gönderim Hızı (Hz)': 'Update Rate (Hz)',
    'Kaynakları Listele': 'List Sources',
    'Bu Makinedeki Kaynaklar': 'Sources on This Machine',
    'Gelişmiş ayarlar': 'Advanced settings',
    'Gelişmiş ayarları göster': 'Show advanced settings',
    'Gelişmiş ayarları gizle': 'Hide advanced settings',
    'Birden çok katmanı tek fader ile yönetin; "A" ve "B" grupları arasında eşit güç eğrisiyle çapraz geçiş yapın.': 'Manage multiple layers with a single fader; crossfade between "A" and "B" groups with an equal-power curve.',
    'OBS ve benzeri programlara "Tarayıcı Kaynağı" olarak eklenebilen bir sayfa yayınlar; telefondan uzaktan kumanda da buradan açılır.': 'Serves a page that can be added as a "Browser Source" in OBS and similar programs; smartphone remote control is also launched here.',
    'Henüz görsel nesne eklenmedi. Aşağıdaki düğmeyle bir görsel seçin.': 'No image objects added yet. Select an image using the button below.',
    'Otomatik mod: Çalan şarkının kapağı varsa gösterilir; parça çalmıyorsa veya kapağı yoksa bu özel resim gösterilir.': 'Auto mode: Displayed if playing track has cover art; if nothing is playing or no cover art, this custom image is shown.',
    'Özel Logo Görseli': 'Custom Logo Image',
    'Şarkı Resmini Göster': 'Show Track Artwork',
    'Şarkı bilgileri alanlara yazıldı.': 'Track information filled into fields.',
    'Otomatik Ortala (50%)': 'Auto Center (50%)',
    'Bu Windows sürümünde Dynamic Lighting desteklenmiyor.': 'Dynamic Lighting is not supported on this Windows version.',
    'Uyumlu Dynamic Lighting aygıtı bulunamadı.': 'No compatible Dynamic Lighting devices found.',
    'Windows Dynamic Lighting Etkin': 'Windows Dynamic Lighting Enabled',
    'Windows Dynamic Lighting Ayarları': 'Windows Dynamic Lighting Settings',
    'Ekran seçilmedi': 'No display selected',
    'Önce görselleştirmenin açılacağı ekranı seçin.': 'Choose a display for the visualizer first.',
    'Ekran': 'Display',
    // Karışım kipi "Ekran" (screen blend), ekran/monitör değil. Anahtarın sonundaki
    // görünmez U+200B iki anlamı ayırıyor; Türkçede ikisi de "Ekran" görünür.
    'Ekran\u200B': 'Screen',
    'Açık': 'On',
    'Kapalı': 'Off',
    'ızgara izleniyor': 'following the grid',
    'Faz farkı p95': 'Phase error p95',
    'kendi algısı': 'own detection',
    'Birincilin temposu': 'Primary\'s tempo',
    'Alarmda Ses Çal': 'Play a Sound on Alarm',
    'Kopyalanmış Videoları Kaldır': 'Remove Copied Videos',
    'Bu makineye kopyalanan videolar silinecek; presetler ve logolar kalır. Birincilin kopyası çizilirken bu videolar boş görünür.': 'The videos copied to this machine will be deleted; presets and logos stay. While the primary\'s copy is rendering, these videos will show as empty.',
    'Videolar kaldırıldı:': 'Videos removed:',
    'kullanımda, sonra silinecek': 'in use, will be deleted later',
    'Kaldırılamadı.': 'Could not remove.',
    'Yedek, birincilin yayın sunucusuna bağlanır. Parola iki makinede aynı olmalı. Atış aralığı ve kayıp eşiği Gelişmiş görünümde; eşik en az üç atış. Yedek adres: OBS sayfası bu makineye ulaşamazsa öbür makinenin yayın sayfasına geçer; iki makineye de birbirinin adresini (jetonuyla) yazın.': 'The backup connects to the primary\'s streaming server. The secret must be the same on both machines. The heartbeat and the loss limit are in the Advanced view; the limit is at least three beats. Fallback address: if the OBS page cannot reach this machine it moves to the other machine\'s streaming page; enter each machine\'s address (with its token) on the other.',
    'Yedek bu bilgisayarın yayın sunucusuna bağlanır. Yedek başka bir bilgisayardaysa Çıkış → Yayın Çıkışı\'nda ağa açmayı etkinleştirin; yedeğe bu bilgisayarın adresini ve yayın portunu yazın. Yedek adres: OBS sayfası bu makineye ulaşamazsa öbür makinenin yayın sayfasına geçer; iki makineye de birbirinin adresini (jetonuyla) yazın.': 'The backup connects to this computer\'s streaming server. If the backup is on another computer, turn on network access under Output → Streaming Output, and enter this computer\'s address and streaming port on the backup. Fallback address: if the OBS page cannot reach this machine it moves to the other machine\'s streaming page; enter each machine\'s address (with its token) on the other.',
    'İzlerken Birincilin Vuruşunu Kullan': 'Use the Primary\'s Beat While Following',
    'Yayın Sayfasının Yedek Adresleri': 'Streaming Page Fallback Addresses',
    'Yedekliliği Aç': 'Open Redundancy',
    'Tamam': 'OK',
    'Yetki yedekte': 'The backup holds authority',
    'Yetkide değil': 'Not in control',
    'yetki yok': 'no authority',
    'Öteki makinede': 'Other machine',
    'Bu makinede': 'This machine',
    'Birincil en az 5 sn kesintisiz atıyor': 'The primary has been beating for at least 5 s',
    'Gösteriler aynı': 'The shows match',
    'Saat eşlendi (en az 20 örnek)': 'Clock synced (at least 20 samples)',
    'İki makinede aynı uygulama sürümü': 'Same app version on both machines',
    'dönem': 'term',
    'İki yönetici: iki makine de yetkide.': 'Two masters: both machines hold authority.',
    'Ağda aynı Art-Net evrenine başka bir makine de gönderiyor.': 'Another machine is also sending to the same Art-Net universe on the network.',
    'Öteki makine de yetkiyi kendinde görüyor.': 'The other machine also believes it holds authority.',
    'Birinde yetkiyi bırakın ya da birincile geri verin.': 'Release authority on one of them, or hand it back to the primary.',
    'Birincil, yedeğin yetkide olup olmadığını bekliyor; ışık ve OSC çıkışı o zamana dek kapalı.': 'The primary is waiting to see whether the backup holds authority; lighting and OSC output stay off until then.',
    'Yetki yedekte: bu makinenin ışık ve OSC çıkışı kapalı, Otomatik VJ ve zaman çizelgesi karar vermiyor.': 'The backup holds authority: this machine\'s lighting and OSC output are off, and Auto VJ and the timeline make no decisions.',
    'Geçiş Anı': 'Switch Moment',
    'Sonraki sahne değişiminde': 'At the next scene change',
    'Karartmada': 'At a blackout',
    'Hemen': 'Now',
    'Geri verme kuruldu: seçilen anda yetki birincile geçecek.': 'Hand-back armed: authority goes to the primary at the chosen moment.',
    'Geri Vermeyi İptal Et': 'Cancel Hand-Back',
    'Birincile Geri Ver': 'Hand Back to Primary',
    'Geri verme kuruldu.': 'Hand-back armed.',
    'Geri verilemez:': 'Cannot hand back:',
    'Çıkış Yetkisi': 'Output Authority',
    'Art-Net, OSC çıkışı, OpenRGB ve Dynamic Lighting varsayılan olarak yalnız yetkideki makineden gider: iki makine aynı ışığı sürmez. "Her zaman" seçilen çıkış iki makinede de çalışır. Görüntü, Spout/Syphon ve yayın sayfası her zaman çalışır; seyirciye hangisinin gideceğini görüntü anahtarlayıcısı seçer.': 'By default Art-Net, OSC output, OpenRGB and Dynamic Lighting are sent only by the machine holding authority, so two machines never drive the same lights. An output set to "Always" runs on both machines. The picture, Spout/Syphon and the streaming page always run; your video switcher decides which one the audience sees.',
    'Yalnız yetkiyle': 'Only with authority',
    'gönderiyor': 'sending',
    'Son kareyi tut': 'Hold the last frame',
    'Bir kez karart': 'Send one black frame',
    'Yetki Gidince Art-Net': 'Art-Net When Authority Leaves',
    'Art-Net tanığı: aynı evrene başka bir kaynak gönderiyorsa uyar': 'Art-Net witness: warn if another source sends to the same universe',
    'Art-Net tanığı açılamadı: 6454 başka bir uygulamada.': 'The Art-Net witness could not start: port 6454 is used by another app.',
    'İki yönetici': 'Two masters',
    'Yedek Makine': 'Backup Machine',
    'Birincil Makine': 'Primary Machine',
    'Öteki makinenin önizlemesi': 'Preview of the other machine',
    'Önizleme: öteki makinede görselleştirici penceresi açık olmalı.': 'Preview: a visualizer window must be open on the other machine.',
    'Kare hızı': 'Frame rate',
    'Ses seviyesi': 'Audio level',
    'Açık çıkış': 'Outputs on',
    'Sonraki Sahne': 'Next Scene',
    'Sonraki Görselleştirici': 'Next Visualizer',
    'Çizelge Oynat': 'Timeline Play',
    'Çizelge Duraklat': 'Timeline Pause',
    'Komut yetkideki makinede uygulanır: yetki buradaysa burada, değilse öteki makineye gönderilir.': 'Commands run on the machine that holds authority: here if it is here, otherwise they are sent to the other machine.',
    'Bu makinede uygulandı.': 'Applied on this machine.',
    'Öteki makinede uygulandı.': 'Applied on the other machine.',
    'Öteki makine yanıt vermedi.': 'The other machine did not answer.',
    'Yetki öteki makinede değil; komut uygulanmadı.': 'The other machine does not hold authority; the command was not applied.',
    'Komut gönderilemedi.': 'The command could not be sent.',
    'İki yönetici: iki makine de yetkide': 'Two masters: both machines hold authority',
    'Birincil yedeğin durumunu bekliyor; ışık ve OSC çıkışı kapalı': 'The primary is waiting for the backup\'s state; lighting and OSC output are off',
    'Yetki yedekte; bu makinenin ışık ve OSC çıkışı kapalı': 'The backup holds authority; this machine\'s lighting and OSC output are off',
    'Eski eşleşme: parola ağda açık gidiyor; iki makineyi de güncelleyin': 'Old pairing: the secret travels in clear text; update both machines',
    'İki makine aynı Art-Net evrenine her zaman gönderiyor': 'Both machines always send to the same Art-Net universe',
    'Yedeğin Art-Net hedefi birincilinkinden farklı': 'The backup\'s Art-Net target differs from the primary\'s',
    'Birincilin sahneleri': 'Primary scenes',
    'Yerel sahneler': 'Local scenes',
    'Videolar': 'Videos',
    'tamam': 'passed',
    'uyarı': 'warnings',
    'Ekranları Uygula': 'Apply Displays',
    'Görselleştirmeyi Aç': 'Open Visualizer',
    'Yakalanıyor: çıkış': 'Capturing: output',
    'Sistem sesi yakalanamıyor': 'System audio cannot be captured',
    'Bu sistemde sistem sesini veren bir aygıt bulunamadı.': 'No audio output device found on this system.',
    'Ses yakalanamadı': 'Could not capture audio',
    'Görselleştirme Açıkken Ekranı Uyanık Tut': 'Keep the Display Awake While Visualizing',
    'Görselleştirme penceresi açıkken ekranın kararması ve uykuya geçmesi engellenir. Pencere kapanınca ya da simge durumuna küçültülünce güç ayarlarınız yeniden geçerli olur.': 'While a visualizer window is open, the display does not dim or go to sleep. When the window is closed or minimised, your power settings apply again.',
    'Donanım Video Çözme': 'Hardware Video Decoding',
    'Medya katmanındaki videolar varsayılan olarak işlemciyle çözülür; tam ekranda ve Spout/Syphon çıkışında akıcı kalırlar. HEVC/H.265 videolar (ör. telefon kayıtları) için ya da zayıf bir işlemcide 4K için açın; o zaman tam ekran ve Spout çıkışında video donabilir. Değişiklik uygulama yeniden başlatılınca geçerli olur.': 'Media layer videos are decoded on the CPU by default, so they stay smooth in full screen and in the Spout/Syphon output. Turn this on for HEVC/H.265 videos (such as phone recordings) or for 4K on a weak CPU; video may then freeze in full screen and in the Spout output. The change applies after the app restarts.',
    "Bu video biçimi oynatılamıyor. HEVC/H.265 ise Ayarlar → Uygulama → Donanım Video Çözme'yi açıp uygulamayı yeniden başlatın.": 'This video format cannot be played. If it is HEVC/H.265, turn on Settings → Application → Hardware Video Decoding and restart the app.',
    'Beklenmedik bir hata oldu; uygulama çalışmaya devam ediyor.': 'An unexpected error occurred; the app keeps running.',
    'Ses yakalama durdu, yeniden bağlanıyor…': 'Audio capture stopped, reconnecting…',
    'Çıkış aygıtı yakalanamadı.': 'Could not capture output device.',
    'Seçili ses aygıtı bulunamadı. Takıldığında yakalama kendiliğinden başlar.': 'The selected audio device was not found. Capture starts by itself when it is plugged in.',
    'İptal edildi.': 'Cancelled.',
    'Video katmanının karesi okunamadı: dosya açılamadı ya da çözülemedi. Video her çalıştırmada aynı çıkmayacağı için dışa aktarım durduruldu.': 'A frame of the video layer could not be read: the file could not be opened or decoded. The export was stopped because the video would not come out the same on every run.',
    'MilkDrop dokusu 20 saniyede yüklenmedi. Video her çalıştırmada aynı çıkmayacağı için dışa aktarım durduruldu.': 'A MilkDrop texture did not load within 20 seconds. The export was stopped because the video would not come out the same on every run.',
    'Shadertoy kodundan içe aktarıldı.': 'Imported from Shadertoy code.',
    'ISF dosyasından içe aktarıldı.': 'Imported from ISF file.',
    '.milk dosyasından içe aktarılan geri besleme ayarları.': 'Feedback settings imported from .milk file.',
    'MilkDrop dosyasının sabit parametreleri geri besleme motoruna çevrildi; per-frame denklemleri desteklenmiyor.': 'The fixed parameters of the MilkDrop file were converted to the feedback engine; per-frame equations are not supported.',
    'İçe aktarıldı, ama shader derlenmiyor. Hata editörde gösteriliyor.': 'Imported, but the shader does not compile. The error is shown in the editor.',
    'iChannel0 = spektrum, iChannel1 = dalga formu, iChannel2 = önceki kare, iChannel3 = medya katmanı olarak bağlandı.': 'iChannel0 = spectrum, iChannel1 = waveform, iChannel2 = previous frame, iChannel3 = media layer.',
    'Çok geçişli (PASSES) ISF shader\'ı tek geçişe indirgendi; sonuç farklı görünebilir.': 'The multi-pass (PASSES) ISF shader was reduced to a single pass; the result may look different.',
    'Çok geçişli ISF shader\'ı: hedefler sırayla A, B, C, D tamponlarına bağlandı.': 'Multi-pass ISF shader: its targets were bound to buffers A, B, C and D in order.',
    '// Çok geçiş: //@pass A … //@pass D tamponlar, //@pass image ekran; sv_bufA…sv_bufD': '// Multi-pass: //@pass A … //@pass D are buffers, //@pass image is the screen; sv_bufA…sv_bufD',
    'Geçiş adı A, B, C, D ya da image olmalı.': 'A pass name must be A, B, C, D or image.',
    'Aynı geçiş iki kez tanımlanmış.': 'The same pass is defined twice.',
    'Bilinmeyen kanal; kullanılabilenler: spectrum, wave, prev, media, A, B, C, D.': 'Unknown channel; available: spectrum, wave, prev, media, A, B, C, D.',
    'Görüntü geçişi yok: //@pass image bölümü ekleyin.': 'No image pass: add a //@pass image section.',

    // Sahne Üretici (SceneGen)
    'Tamamen bu bilgisayarda çalışır — hiçbir servise bağlanmaz. Yazdığınız metin enerji, sıcaklık, aydınlık ve doku eksenlerine çevrilir; sahne bu eksenlerden tohumlanmış deterministik bir üreticiyle kurulur. Beğendiğinizi sağdaki Sahneler bölümünden kaydedin.': 'Runs entirely on this computer — connects to no external service. Your text is translated into energy, temperature, brightness and texture axes; the scene is built with a deterministic generator seeded from these axes. Save the ones you like in the Scenes section on the right.',
    'Enerji': 'Energy',
    'Sıcaklık': 'Temperature',
    'Ton': 'Tone',
    'Doku': 'Texture',
    'dengeli': 'balanced',
    'yüksek': 'high',
    'sakin': 'calm',
    'soğuk': 'cool',
    'sıcak': 'warm',
    'aydınlık': 'bright',
    'karanlık': 'dark',
    'geometrik': 'geometric',
    'organik': 'organic',
    'Akışkan Gradyan': 'Fluid Gradient',
    'Mürekkep': 'Ink',
    'Bulutsu': 'Nebula',
    'Kutup Işıkları': 'Northern Lights',
    'Retro Izgara': 'Retro Grid',
    'Petek Izgara': 'Honeycomb Grid',
    'Mozaik': 'Mosaic',
    'Koridor': 'Corridor',
    'Sarmal': 'Spiral',
    'Nabız Halkaları': 'Pulse Rings',
    'Ağ': 'Network',
    'Yıldız Alanı': 'Starfield',
    'Kar / Kor': 'Snow / Embers',
    'Işık Parçacıkları': 'Light Particles',
    'Dijital Yağmur': 'Digital Rain',
    'Şehir': 'City',
    'Düz Renk': 'Solid Color',
    'Barlar': 'Bars',
    'Dalga': 'Wave',
    'Şerit': 'Ribbon',
    '3B Dalga': '3D Wave',
    'Lissajous': 'Lissajous',
    'Teller': 'Strings',
    'Arazi': 'Terrain',
    'Çember': 'Circle',
    'Dairesel Dalga': 'Radial Wave',
    'Yaylar': 'Arcs',
    'Fırıldak': 'Pinwheel',
    'Mandala': 'Mandala',
    'Kaleydoskop': 'Kaleidoscope',
    'Girdap': 'Vortex',
    'Tünel': 'Tunnel',
    'Küre': 'Orb',
    'Parçacık': 'Particle',
    'Havai Fişek': 'Fireworks',
    'Şimşek': 'Lightning',
    'Baloncuk': 'Bubbles',
    'Sıvı Damla': 'Liquid Drop',
    'Dalgalı Izgara': 'Ripple Grid',
    'Şehir Silüeti': 'City Skyline',
    'Spektrogram': 'Spectrogram',
    'Geri Besleme': 'Feedback',

    // Tipografi & Metin Paneli
    'Yazı': 'Typography',
    'Yazı Tipi': 'Font',
    'Hizalama': 'Alignment',
    'Yazı Saydamlığı': 'Text Opacity',
    'Çubuk Kalınlığı': 'Bar Thickness',
    'Kontur': 'Outline',
    'Gölge': 'Shadow',
    'Senkron Kayması': 'Sync Offset',
    'Karaoke Vurgusu': 'Karaoke Highlight',
    'Sabit Metin': 'Static Text',
    'Şarkı Sözü (LRC / SRT)': 'Lyrics (LRC / SRT)',
    'Çalan Parça': 'Now Playing',
    'Yok': 'None',
    'Belirme': 'Fade',
    'Yukarı Kayma': 'Slide Up',
    'Yana Kayma': 'Slide Left',
    'Büyüme': 'Zoom',
    'Sola': 'Left',
    'Ortaya': 'Center',
    'Sağa': 'Right',

    // Stüdyo İşlemleri ve Varsayılan Adlar
    'Yeni Arkaplan': 'New Background',
    'Yeni Görselleştirici': 'New Visualizer',
    'Arkaplan Varyasyonum': 'My Background Variation',
    'Görselleştiricim': 'My Visualizer',
    // Yeni shader şablonunun başlık yorumu (satır satır)
    '// Kendi görselleştiricin.': '// Your own visualizer.',
    '// Kullanabileceklerin:': '// What you can use:',
    '//   sv_spec(x)   -> 0..1 konumundaki spektrum değeri': '//   sv_spec(x)   -> spectrum value at position 0..1',
    '//   sv_waveAt(x) -> dalga formu (-1..1)': '//   sv_waveAt(x) -> waveform (-1..1)',
    '//   sv_col(x)    -> senin 5 renkli paletinden renk': '//   sv_col(x)    -> a color from your 5-color palette',
    '//   sv_prev      -> bir önceki kare (geri besleme), sv_media -> kamera/video': '//   sv_prev      -> the previous frame (feedback), sv_media -> camera/video',
    '// Aşağıya kendi kaydırıcılarını da ekleyebilirsin (Parametreler bölümü).': '// You can add your own sliders below too (Parameters section).',
    'Dışa aktarılacak preset yok.': 'No presets to export.',
    'CAYADEV Preset Paketi': 'CAYADEV Preset Pack',
    'Dosyaya yazıldı.': 'Written to file.',
    'Dosya çok büyük (2 MB üstü).': 'File too large (over 2 MB).',
    'JSON çözümlenemedi.': 'JSON could not be parsed.',
    'İçe aktarıldı.': 'Imported.',
    'Seçilen dosya açılabilen bir resim değil.': 'The selected file is not an image that can be opened.',
    'Üstteki katman kilitli': 'The layer above is locked',
    'görselleştirici katmanları kilitli': 'visualizer layers are locked',
    'Alttaki katman kilitli': 'The layer below is locked',
    'Zaten en üstte': 'Already at the top',
    'Zaten en altta': 'Already at the bottom',
    'Port {lo}–65535 arasında bir tam sayı olmalı.': 'The port must be a whole number from {lo} to 65535.',
    '{n} boş preset dosyası atlanacak.': '{n} empty preset files will be skipped.',
    '{n} boş preset dosyası atlandı.': '{n} empty preset files were skipped.',
    '{n} dosya MilkDrop preseti değil; atlandı.': '{n} files are not MilkDrop presets and were skipped.',
    'Bu katmanın Studio preseti silinmiş; katman boş çiziliyor. Listeden başka bir preset seçin.': "This layer's Studio preset was deleted, so the layer draws nothing. Pick another preset from the list.",
    'WebGL2 kullanılamıyor.': 'WebGL2 unavailable.',
    'Derlendi.': 'Compiled.',
    'Deste': 'Deck',
    'Satır': 'Row',
    'Yuva': 'Slot',

    // Katmanlar & Sahneler
    'Katman': 'Layer',
    // Oyun kumandası analog eşleme
    'Göreli (artımlı)': 'Relative (incremental)',
    'Tam eksen': 'Full axis',
    'Yalnız + yön': '+ direction only',
    'Yalnız − yön': '− direction only',
    'Eksen aralığı': 'Axis range',
    'Ölü bölge': 'Deadzone',
    'Tepki eğrisi': 'Response curve',
    'Ters çevir': 'Invert',
    'Hız (aralık/sn)': 'Rate (range/s)',
    'Canlı eksen değerleri': 'Live axis values',
    // Katman satırı sağ tık menüsü
    'Yeniden Adlandır': 'Rename',
    'Solo': 'Solo',
    'Soloyu Kapat': 'Unsolo',
    'Sesi Aç': 'Unmute',
    'Kilidi Aç': 'Unlock',
    'Öne Taşı': 'Bring Forward',
    'Arkaya Taşı': 'Send Backward',
    'kopya': 'copy',
    'Katmanlar': 'Layers',
    '{n} Katman': '{n} Layers',
    'Dosyaya': 'To a File',
    'Video Dışa Aktar': 'Video Export',
    'Yayın Sunucusu': 'Stream Server',
    'Yayını Başlat': 'Start Streaming',
    'Yayını Durdur': 'Stop Streaming',
    'Paylaşımı Başlat': 'Start Sharing',
    'Paylaşımı Durdur': 'Stop Sharing',
    'Bağlan': 'Connect',
    'Bağlantıyı Kes': 'Disconnect',
    'Dinlemeyi Başlat': 'Start Listening',
    'Dinlemeyi Durdur': 'Stop Listening',
    'Göndermeyi Başlat': 'Start Sending',
    // MQTT / Home Assistant
    'MQTT / Home Assistant': 'MQTT / Home Assistant',
    'Gösteri durumunu bir MQTT aracısına yayınlayın; Home Assistant aygıtı kendiliğinden bulur. İsterseniz karartma, sahne ve opaklık komutlarını da alın.':
      'Publish the show state to an MQTT broker; Home Assistant finds the device on its own. Optionally accept blackout, scene and opacity commands too.',
    'Aracı adresi yok': 'No broker address',
    'Aracı Adresi': 'Broker Address',
    'TLS (şifreli bağlantı)': 'TLS (encrypted connection)',
    'Kullanıcı Adı': 'Username',
    'Parola': 'Password',
    'Konu Kökü': 'Base Topic',
    'Home Assistant keşfi': 'Home Assistant discovery',
    'Keşif Öneki': 'Discovery Prefix',
    'Komutları kabul et': 'Accept commands',
    'Durum (karartma, Auto VJ, tempo, çalan parça, sahne, kip, opaklık) <kök>/state/… konularına yayınlanır. "Komutları kabul et" açıkken <kök>/set/blackout, autovj, scene, visualizer ve opacity dinlenir ve OSC girişiyle aynı yoldan uygulanır. Aracıdaki herkes sahneyi değiştirebileceği için yalnız güvendiğiniz bir aracıda açın.':
      'The state (blackout, Auto VJ, tempo, now playing, scene, mode, opacity) is published to <base>/state/… topics. With "Accept commands" on, <base>/set/blackout, autovj, scene, visualizer and opacity are read and applied the same way as OSC input. Anyone on the broker can then change the show, so turn it on only on a broker you trust.',
    'Göndermeyi Durdur': 'Stop Sending',
    'Işığı Başlat': 'Start Lighting',
    'Işığı Durdur': 'Stop Lighting',
    'Uyarlama': 'Fitting',
    'Albüm Kapağından Renk': 'Colors from Album Art',
    'Önizlemenin en-boy oranı': 'Preview aspect ratio',
    'Güvenli alan': 'Safe area',
    'Tam ekran önizleme': 'Fullscreen preview',
    'Efekt Ekle': 'Add Effect',
    'Hazır Tema': 'Color Preset',
    'Preset Üretici': 'Preset Generator',
    'Girdi': 'Input',
    'Görüntü': 'Picture',
    'Ek Çıktılar': 'Extra Outputs',
    'Yeni Şerit': 'New Track',
    'Elle verilen tempoyu bırak, müzikten bulsun': 'Drop the manual tempo and detect it from the music',
    'Oynatma kafasına ekle': 'Add at playhead',
    'Otomatik VJ\'yi Başlat': 'Start Auto VJ',
    'Tempo güveni': 'Tempo confidence',
    'Presetler': 'Presets',
    'Çıkışa Bağlı': 'Linked to Output',
    'Çıkışa Bağla': 'Link to Output',
    'Çizelge çıkıştaki sahneleri sürüyor. Ayırmak için basın.': 'The timeline is driving the scenes on the output. Press to unlink.',
    'Oynatma kafası tüm görselleştirici ekranlarını birlikte sürsün.': 'Let the playhead drive every visualizer screen together.',
    'Seçim': 'Selection',
    'Dinliyor': 'Listening',
    'Gönderiyor': 'Sending',
    'Uygulanıyor': 'Applied',
    'Vuruş ızgarası akıyor': 'Beat grid running',
    'Düzeltmeyi Uygula': 'Apply Correction',
    'Düzeltmeyi Kaldır': 'Remove Correction',
    'Haritalamayı Uygula': 'Apply Mapping',
    'Haritalamayı Kaldır': 'Remove Mapping',
    'Desteyi Başlat': 'Start Deck',
    'Desteyi Durdur': 'Stop Deck',
    'Kendi ayarların': 'Your own settings',
    'katman': 'layer',
    'katmanlar': 'layers',
    '1 Katman': '1 Layer',
    '2 Katman': '2 Layers',
    'Katman Sayısı': 'Layer Count',
    'Katman Aralığı': 'Layer Spacing',
    'Katman kopyalandı.': 'Layer copied.',
    'Katman kilitli. Düzenlemek için kilidi açın.': 'Layer locked. Unlock to edit.',
    'Katman Efektleri': 'Layer Effects',
    // Katman satırı (#622)
    'Tümünü Aç': 'Expand All', 'Tümünü Kapat': 'Collapse All',
    'Ayarları göster': 'Show settings', 'Ayarları gizle': 'Hide settings',
    'Kaynak Katman': 'Source Layer',
    'Arka Katman': 'Back Layer',
    'Ön Katman': 'Front Layer',
    'Başka Katman': 'Other Layer',
    'Dalga Katmanları': 'Wave Layers',
    'Katman Listesini Oluştur': 'Create the Layer List',
    'Katmanları Sıfırla': 'Reset Layers',
    'Katman Grupları ve A/B': 'Layer Groups and A/B',
    'Medya Katmanı': 'Media Layer',
    'Kayıtlı sahne yok. “Kaydet” ile mevcut görünümü saklayın.': 'No saved scenes. Save the current view with "Save".',
    'Örnek sahneleri ekle': 'Add example scenes',
    'Hazır şablonlardan sekiz sahne kurar; canlı görüntü değişmez.': 'Builds eight scenes from the ready-made templates; the live picture does not change.',
    '{n} örnek sahne eklendi. Canlı sayfasında F1–F8 ile seçip AL ya da T-bar ile geçin.': '{n} example scenes added. On the Live page pick one with F1–F8, then switch with TAKE or the T-bar.',
    'Sahne': 'Scene',
    'Sahne adı': 'Scene name',
    'Sahneyi taşı': 'Move scene',
    'Bu sahneyi uygula': 'Apply this scene',
    'Mevcut görünümle güncelle': 'Update with current view',
    'Mevcut Görünümü Kaydet': 'Save Current View',
    'Kategoriler': 'Categories',
    'çıkış': 'output',
    'Eşleşen ayar bulunamadı.': 'No matching settings found.',

    // Stüdyo Detayları
    'Sıfırdan GLSL shader': 'GLSL shader from scratch',
    'Şu anki görünümü preset olarak sakla': 'Save current view as preset',
    'Shadertoy / ISF / MilkDrop / .svpreset / .svpack': 'Shadertoy / ISF / MilkDrop / .svpreset / .svpack',
    'Tüm kendi presetlerini tek dosyada paylaş': 'Share all your presets in a single file',
    'Preset klasörünü aç': 'Open presets folder',
    'Varyasyon': 'Variation',
    'Paket Dışa Aktar': 'Export Pack',
    'Klasör': 'Folder',
    'Varyasyon güncel görünümle tazelendi.': 'Variation updated with current view.',
    'Bu yerleşik bir preset. Kaydettiğinde kendi kopyan oluşturulur; orijinali korunur.': 'This is a built-in preset. Saving creates your own copy; the original is preserved.',
    'Şu Anki Görünümle Güncelle': 'Update with Current View',
    'Temel Mod': 'Base Mode',
    'Parametreler': 'Parameters',
    'Shader Kodu (GLSL)': 'Shader Code (GLSL)',
    'Parametre Ekle': 'Add Parameter',
    'Parametreyi kaldır': 'Remove parameter',
    'canlı': 'live',
    'Derlendi': 'Compiled',
    'Studio Preseti': 'Studio Preset',
    'Henüz yok.': 'None yet.',
    'Shader içinde uniform olarak tanımladığın kaydırıcıları buraya ekle. Ad (ör. uSpeed) GLSL kodundakiyle tam aynı olmalı.': 'Add sliders here that you define as uniforms in the shader. The name (e.g. uSpeed) must exactly match the GLSL code.',
    'void mainImage(out vec4 fragColor, in vec2 fragCoord) fonksiyonunu yazın. sv_... değişkenleri ses ve zamanı taşır.': 'Write the void mainImage(out vec4 fragColor, in vec2 fragCoord) function. sv_... variables carry audio and time.',

    // Arama & Navigasyon
    'Ses Analizi': 'Audio Analysis',
    'Ses Kaynakları': 'Audio Sources',
    // "Ses Analizi" de Audio Analysis; aynı menüde iki aynı ad olmasın (README: Deep analysis)
    'Ses Çözümlemesi': 'Deep Analysis',
    'Aktif Kaynaklar': 'Active Sources',
    'Art-Net / DMX Output': 'Art-Net / DMX Output',
    'Güç / Performans': 'Power / Performance',
    'Arkaplan Çözünürlüğü': 'Background Resolution',
    'Ayarları Yedekle / Geri Yükle': 'Back Up / Restore Settings',
    'Video Dışa Aktar (MP3 → Video)': 'Video Export (MP3 → Video)',
    /* Dışa aktarma biçimleri (#521); export-formats.js etiketleriyle aynı */
    'Dikey — 1080×1920 (Reels / Shorts)': 'Vertical — 1080×1920 (Reels / Shorts)',
    /* Dışa aktarma profilleri (#522); export-formats.js etiketleriyle aynı */
    'İşaretçilerden bölümlere ayır': 'Split into chapters at the markers',
    'Hazır Profil': 'Preset Profile',
    /* Arayüz teması (#770). Karanlık ve Aydınlık palet gruplarından. */
    'Dil, arayüz teması, pencere koruması, genişletilmiş aralıklar ve güncellemeler.': 'Language, interface theme, window protection, extended ranges and updates.',
    'Arayüz Teması': 'Interface Theme',
    'Cihaz varsayılanı': 'Device default',
    'Yüksek Karşıtlık': 'High Contrast',
    'Gece Mavisi': 'Midnight',
    'Sepya': 'Sepia',
    'Cihazınız şu an {0} kullanıyor; değişince panel de değişir. Sistemde yüksek karşıtlık açılırsa panel Yüksek Karşıtlık temasına geçer.': 'Your device is using {0} right now; the panel follows it when it changes. If high contrast is turned on in the system, the panel switches to the High Contrast theme.',
    'Cihazınız daha fazla karşıtlık istiyor; panel Yüksek Karşıtlık temasını kullanıyor.': 'Your device asks for more contrast; the panel is using the High Contrast theme.',
    // Erişilebilirlik
    'Erişilebilirlik': 'Accessibility',
    'Arayüz Boyutu': 'Interface Size',
    '%90': '90%', '%100': '100%', '%110': '110%', '%125': '125%', '%150': '150%',
    'Paneldeki yazıları ve denetimleri birlikte büyütür. Klavyede Ctrl + ve Ctrl − ile değişir, Ctrl 0 ile %100 olur. Görselleştirme ve dışa aktarılan video etkilenmez.': 'Makes the text and controls in the panel larger together. Ctrl + and Ctrl − change it from the keyboard, and Ctrl 0 sets it back to 100%. The visualization and exported video are not affected.',
    'Hareketleri Azalt': 'Reduce Motion',
    'Paneldeki kayma, solma ve yanıp sönme efektlerini kapatır. İşletim sisteminde animasyonlar kapalıysa bunlar zaten kapalıdır. Görselleştirme etkilenmez.': 'Turns off sliding, fading and blinking effects in the panel. If animations are turned off in the operating system, these are already off. The visualization is not affected.',
    'Yalnız paneli değiştirir; görselleştirici çıktısı, yayın katmanı ve kendi renkleriniz etkilenmez.': 'Changes the panel only; the visualizer output, the stream overlay and your own colors are not affected.',
    /* İki render kipi (#530) */
    'Zaman çizelgesini izle (çalınca başla, durunca bitir)': 'Follow the timeline (start on play, stop on stop)',
    'Gerçek zamanlı kip: ekranda göründüğü gibi, canlı sesle kaydedin; modülasyon, geçiş ve efektler dahil. Zaman çizelgesini izleyebilir. MP4, WebM, GIF ve PNG.': 'Realtime mode: record what is on screen with the live audio, including modulation, transitions and effects. It can follow the timeline. MP4, WebM, GIF and PNG.',
    'Çevrimdışı kip: bir ses dosyası seçin, sahne kare kare ve olabildiğince hızlı çizilir. Ekran kaydı değildir; aynı iş her seferinde aynı videoyu verir.': 'Offline mode: choose an audio file and the scene is drawn frame by frame, as fast as possible. It is not a screen recording; the same job gives the same video every time.',
    /* Dışa aktarma kuyruğu (#526) */
    'Kuyruğa Ekle': 'Add to Queue', 'Birden Çok Ses Ekle': 'Add Several Audio Files',
    'Kuyruğu Başlat': 'Start Queue', 'Kuyruğu Durdur': 'Stop Queue', 'Bitenleri Temizle': 'Clear Finished',
    'Bekliyor': 'Waiting', 'Çalışıyor': 'Running', 'Bitti': 'Done', 'İptal edildi': 'Cancelled',
    'Yeniden Dene': 'Retry', 'Kuyruk boş.': 'The queue is empty.', 'Dışa Aktarma Kuyruğu': 'Export Queue',
    'Bazı işler eklenemedi (en çok 200 iş, geçerli bir yol gerekir).': 'Some jobs could not be added (at most 200 jobs, and each needs a valid path).',
    'Her iş eklendiği andaki sahneyi ve ayarları kullanır; biri hata verse de sonraki çalışır. Bir sahneyi birden çok şarkıya ya da bir şarkıyı birden çok çözünürlüğe aynı klasöre çıkarmak için.': 'Each job uses the scene and settings from the moment it was added; if one fails, the next still runs. Use it to render one scene across several songs, or one song at several resolutions, into the same folder.', 'Instagram kare — 1080×1080': 'Instagram square — 1080×1080',
    'Twitch / OBS bindirme — WebM alfa': 'Twitch / OBS overlay — WebM alpha',
    'Ana kopya 4K — ProRes 422 HQ': 'Master 4K — ProRes 422 HQ', 'GIF döngü — 720p': 'GIF loop — 720p',
    'Ses dosyasının süresi': 'Length of the audio file', 'Sabit süre': 'Fixed length',
    'Zaman çizelgesinin uzunluğu': 'Length of the timeline', 'Ölçü sayısı (BPM\'den)': 'Number of bars (from the BPM)',
    'Süre (saniye)': 'Duration (seconds)', 'Zaman çizelgesi': 'Timeline',
    'Kare — 1080×1080': 'Square — 1080×1080',
    '24 FPS (sinema)': '24 FPS (cinema)',
    '25 FPS (PAL)': '25 FPS (PAL)',
    '30 FPS': '30 FPS',
    '50 FPS': '50 FPS',
    '(GPU bulunamadı)': '(no GPU found)',
    '(çok hızlı)': '(very fast)',
    '(en uyumlu, yavaş)': '(most compatible, slow)',
    'MP4 — H.264 (her yerde oynar)': 'MP4 — H.264 (plays everywhere)',
    'MP4 — H.265/HEVC (yarı boyut)': 'MP4 — H.265/HEVC (half the size)',
    'MP4 — H.265 10 bit (daha az bantlanma)': 'MP4 — H.265 10-bit (less banding)',
    'MOV — ProRes 422 HQ (kurgu için)': 'MOV — ProRes 422 HQ (for editing)',
    'MOV — ProRes 4444 + alfa (bindirme)': 'MOV — ProRes 4444 + alpha (overlay)',
    'MOV — DNxHR HQ (kurgu için)': 'MOV — DNxHR HQ (for editing)',
    'WebM — VP9': 'WebM — VP9',
    'WebM — VP9 + alfa (bindirme)': 'WebM — VP9 + alpha (overlay)',
    'GIF — kısa döngü': 'GIF — short loop',
    'APNG — kısa döngü, alfa': 'APNG — short loop, alpha',
    'PNG kare dizisi (kayıpsız, alfa)': 'PNG frame sequence (lossless, alpha)',
    'OpenEXR kare dizisi (doğrusal, alfa)': 'OpenEXR frame sequence (linear, alpha)',
    'Gelişmiş': 'Advanced',
    'Kırmızı nokta ve rakamlar, varsayılandan farklı ayarları gösterir.': 'Red dots and numbers show settings that differ from defaults.',
    'Varsayılandan farklı ayar sayısı': 'Number of settings differing from defaults',
    'Bu bölümü varsayılana döndür': 'Reset this section to defaults',
    'Bu bölümdeki ayarlar varsayılana dönecek.': 'Settings in this section will return to defaults.',
    'Bölümü sıfırla': 'Reset section',
    'Sahne Üret': 'Generate Scene',
    'Karıştır': 'Shuffle',
    'Aynı ruh hali, farklı yorum': 'Same mood, different interpretation',
    'Sahne kuruldu.': 'Scene generated.',

    // Yayın çıkışı paneli (OBS / web overlay / mobil kumanda)
    'Yayın Sunucusunu Aç': 'Enable Stream Server',
    'Ağa açık': 'Open to network',
    'Yalnızca bu bilgisayar': 'This computer only',
    'bağlı istemci': 'connected client',
    'istemci yok': 'no clients',
    'OBS Tarayıcı Kaynağı': 'OBS Browser Source',
    'bu adresi OBS\'e yapıştırın': 'paste this address into OBS',
    'telefondan açın': 'open on your phone',
    'OBS kurulumu': 'OBS setup',
    'URL alanına yukarıdaki adresi yapıştırın.': 'Paste the address above into the URL field.',
    'Genişlik/Yükseklik: sahne çözünürlüğünüzle aynı (ör. 1920 × 1080).': 'Width/Height: match your scene resolution (e.g. 1920 × 1080).',
    '“Kaynak görünür değilken kapat” seçeneğini KAPALI bırakın; yoksa sahne değişince yeniden bağlanır.': 'Leave “Shutdown source when not visible” OFF; otherwise it reconnects when the scene changes.',
    'Saydam arkaplan açıksa görselleştirici doğrudan üst katman olur; kapatırsanız arkaplan da yayına girer.': 'With a transparent background, the visualizer is directly an overlay; turn it off to include the background in the stream.',
    'Adresin sonuna ?transparent=0 eklerseniz o kaynak arkaplanı da gösterir; ?fps=30 veya ?scale=0.75 ile o kaynağın yükünü ayrıca düşürebilirsiniz.': 'Add ?transparent=0 to the address to show the background too; use ?fps=30 or ?scale=0.75 to reduce that source’s load.',
    'Saydam Arkaplan (üst katman)': 'Transparent Background (overlay)',
    'Mobil Uzaktan Kumanda': 'Mobile Remote Control',
    'Yerel Ağa Aç (telefon erişebilsin)': 'Open to Local Network (allow phone access)',
    'Token Koruması': 'Token Protection',
    'Açık: URL\'de ?token= zorunlu.': 'On: ?token= is required in the URL.',
    'Kapalı: adresler token olmadan açılır (yerel kullanım için önerilir).': 'Off: addresses open without a token (recommended for local use).',
    'Görselleştirici Jetonu (OBS / Web)': 'Visualizer Token (OBS / Web)',
    'Yeni Jeton': 'New Token',
    'Görselleştirici için yeni jeton üretir; eski OBS adresi geçersiz olur': 'Generates a new visualizer token; the old OBS address becomes invalid',
    'Mobil Kumanda Jetonu': 'Mobile Remote Token',
    'Mobil kumanda için yeni jeton üretir; eski kumanda adresi geçersiz olur': 'Generates a new mobile remote token; the old remote address becomes invalid',
    'Tarayıcı Kaynağı Kare Hızı': 'Browser Source Frame Rate',
    'Tarayıcı Kaynağı Çözünürlük Ölçeği': 'Browser Source Resolution Scale',
    'Kumanda': 'Remote',
    'Uyarlanır Çözünürlük': 'Adaptive Resolution',
    'Uyarlanır Çözünürlük açıkken sahne hedef kare hızına yetişemezse çizim çözünürlüğü basamak basamak düşer, en çok En Düşük Çözünürlük kadar; sahne hafifleyince geri yükselir. Hedef, Kare Hızı (FPS) ayarı bir sınırsa o, Ekranla Eşitle\'de ekranın yenileme hızıdır. Takılma yerine hafif bir yumuşama görürsünüz. Video dışa aktarımı etkilenmez.': 'With Adaptive Resolution on, when the scene cannot keep up with the target frame rate the drawing resolution drops one step at a time, down to the Lowest Resolution at most, and rises again when the scene gets lighter. The target is the Frame Rate (FPS) limit if one is set, and the display refresh rate under Match Display. You see a slight softening instead of stutter. Video export is not affected.',
    'En Düşük Çözünürlük': 'Lowest Resolution',
    // Yeni görselleştirici modları ve arkaplanlar (#905)
    'Kapsül Dalga': 'Capsule Wave',
    'Reaksiyon-Difüzyon': 'Reaction-Diffusion',
    'Sahne Ekolayzeri': 'Stage Equalizer',
    'Altıgen Tayf': 'Hex Spectrum',
    'Çizim Yolu': 'Drawn Path',
    'Logo Topu': 'Logo Orb',
    'Ortası': 'Center Image',
    'Boş': 'Empty',
    'Tepe Sayısı': 'Peak Count',
    'Tepe Keskinliği': 'Peak Sharpness',
    'Halka Rengi': 'Ring Color',
    'Disk Rengi': 'Disc Color',
    'Disk Opaklığı': 'Disc Opacity',
    'Logo Boyutu': 'Logo Size',
    'Tepki Aralığı': 'Reacts To',
    'Özel Aralık (Tayf Ölçümü)': 'Custom Range (Spectrum Measurement)',
    'Yankı': 'Echo',
    'Yankı Katmanı': 'Echo Layers',
    'Renk Moduna Göre': 'By Color Mode',
    'Disk Renginde Gölge': 'Disc-Colored Shadow',
    'Çalan parçanın albüm kapağı diski doldurur; parça yokken disk boş kalır.': 'The playing track’s album art fills the disc; with no track playing the disc stays empty.',
    'Işık Şeritleri': 'Light Strips',
    'Işıklı Damlalar': 'Lit Blobs',
    'Neon Tünel': 'Neon Tunnel',
    'Diken Tacı': 'Spike Crown',
    'Yamuk': 'Trapezoid',
    'Elmas': 'Diamond',
    'Altıgen': 'Hexagon',
    'Kalp': 'Heart',
    'Dalga Çizgisi': 'Wavy Line',
    'Özel Çizim': 'Custom Drawing',
    'Dışarı': 'Outward',
    'İçeri': 'Inward',
    'İki Yan': 'Both Sides',
    'Öğe': 'Element',
    'Diken': 'Spike',
    'Bar Boyu': 'Bar Length',
    'Döndür': 'Rotate',
    'Sürekli Dönüş': 'Continuous Spin',
    'Yol Çizgisi': 'Path Line',
    'Köşe Yumuşatma': 'Corner Smoothing',
    'Tayfı Aynala': 'Mirror Spectrum',
    'Serbest Çiz': 'Freehand',
    'Yol düzenleyici': 'Path editor',
    'Yolu Aç': 'Open Path',
    'Yolu Kapat': 'Close Path',
    'Basılı tutup şekli çizin; başa dönerseniz şekil kapanır.': 'Hold and draw the shape; return to the start to close it.',
    'Noktayı sürükleyin (Shift: ızgaraya yapışır), kenara tıklayıp nokta ekleyin, çift tık ya da sağ tıkla silin. Çentikler barların çıkacağı yanı gösterir.': 'Drag a point (Shift snaps to the grid), click an edge to add a point, double-click or right-click to delete. The ticks show the side the bars grow from.',
    'Sıvı Tayf': 'Liquid Spectrum',
    'Nokta Dalgası': 'Dot Wave',
    'Neon Halkalar': 'Neon Rings',
    'Güneş Tacı': 'Corona',
    'Sarmal Tayf': 'Spiral Spectrum',
    'Yörüngeler': 'Orbitals',
    'Renk Bulutu': 'Color Cloud',
    'İpek': 'Silk',
    'Kağıt Katmanları': 'Paper Layers',
    'Çapraz Şeritler': 'Diagonal Stripes',
    'Nokta Deseni': 'Dot Pattern',
    'Neon Gün Batımı': 'Neon Sunset',
    'Kum Tepeleri': 'Dunes',
    'Gece Göğü': 'Night Sky',
    'Leke Sayısı': 'Blob Count',
    'Leke Boyutu': 'Blob Size',
    'Kıvrım Sayısı': 'Fold Count',
    'Parlaklık Vurgusu': 'Sheen',
    'Kabartı': 'Relief',
    'Güneş Boyutu': 'Sun Size',
    'Dağ Yüksekliği': 'Mountain Height',
    'Pus': 'Haze',
    'Göz Kırpma': 'Twinkle',
    'Samanyolu': 'Milky Way',
    'Kayan Yıldız': 'Shooting Stars',
    // Uzaktan kumanda (yeniden tasarım, #443)
    'Çalan parça yok': 'Nothing is playing',
    'Sahneleri ve presetleri müziğe göre değiştirir': 'Changes scenes and presets with the music',
    'A / B Geçişi': 'A / B Crossfade',
    'Bu sahnede katman yok. Katmanları bilgisayardaki panelden ekleyin.': 'This scene has no layers. Add layers from the panel on the computer.',
    'Rastgele preset': 'Random preset',
    'Sahne ara': 'Search scenes',
    'kayıtlı': 'saved',
    'Katmanı göster': 'Show layer',
    'Opaklık': 'Opacity',
    'oynuyor': 'playing',
    'Bağlı İstemciler': 'Connected Clients',
    'Yayın sayfası masaüstü penceresiyle aynı motoru çalıştırır; ayrı bir render yoktur, bu yüzden iki görüntü asla birbirinden ayrışmaz. OBS için tarayıcı kaynağı eklenti kurmadan çalışır; GPU dokusu paylaşmak için Spout / Syphon Çıkışı ayrı bölümde. NDI çıkışı bu sürümde yok.': 'The stream page uses the same engine as the desktop window; there is no separate render, so the two views never diverge. The OBS browser source works without a plugin; to share the GPU texture, use Spout / Syphon Output in its own section. NDI output is not available in this version.',
    'Bu port başka bir uygulama tarafından kullanılıyor. Başka bir port deneyin.': 'This port is already in use by another application. Try another port.',
    'Bu portu açma izni yok. 1024 üstü bir port deneyin.': 'Permission to open this port was denied. Try a port above 1024.',
    'Ağ adresi kullanılamıyor.': 'The network address is unavailable.',
    'Kopyalandı.': 'Copied.',
    'Kopyalanamadı.': 'Could not copy.',
    'Yayın sayfası yerel ağdaki tüm cihazlara açılacak. Adresler, tahmin edilmesi güç iki ayrı güvenlik jetonu içerir. Genel/paylaşımlı bir ağdaysanız (kafe, otel, konferans) açmayın.': 'The stream page will be opened to all devices on the local network. The addresses contain two separate, hard-to-guess security tokens. Do not enable this on a public/shared network (café, hotel, conference).',
    'Yayın sayfası yerel ağdaki tüm cihazlara açılacak. Token Koruması kapalı olduğundan URL bilinen herkes erişebilir — güvenilir bir ev/ofis ağı dışında kullanmayın.': 'The stream page will be opened to all devices on the local network. Because Token Protection is off, anyone who knows the URL can access it — use this only on a trusted home/office network.',
    'Ağa aç': 'Open to network',

    // Dinamik Renk Teması (Windows SMTC)
    'Dinamik Renk Teması (Windows)': 'Dynamic Color Theme (Windows)',
    'Çalan şarkının albüm kapağına veya şarkı geçişlerine göre renk temasını otomatik değiştirin.': 'Automatically adapt the color theme based on album artwork or track changes.',
    'Yalnızca Windows Desteklenir': 'Windows Only Supported',
    'Dinamik renk teması modu, Windows Medya Taşıma Denetimleri (SMTC) oturumundan gelen çalan parça ve albüm kapağı verileriyle çalışır. Bu platformda kullanılamaz.': 'Dynamic color theme mode operates with track and album artwork data from the Windows System Media Transport Controls (SMTC) session. It is not available on this platform.',
    'Albüm kapağı algılandı': 'Album artwork detected',
    'Albüm kapağı yok (parça bilgisi mevcut)': 'No album artwork (track info available)',
    'Windows Medya Oturumu Hazır': 'Windows Media Session Ready',
    'Müzik çaldığında (Spotify, Apple Music, YouTube vb.) renkler otomatik güncellenir.': 'Colors update automatically when music plays (Spotify, Apple Music, YouTube, etc.).',
    'Çalan Parça Kapağı': 'Playing Track Artwork',
    'Dinamik Renk Temasını Etkinleştir': 'Enable Dynamic Color Theme',
    'Şarkı değiştiğinde veya yeni kapak geldiğinde renkleri otomatik uyarla.': 'Automatically adapt colors when a track changes or new artwork arrives.',
    'Çalışma Modu': 'Operation Mode',
    'Albüm Kapağı (Yoksa Rastgele)': 'Album Artwork (Random Fallback)',
    'Yalnızca Albüm Kapağı': 'Album Artwork Only',
    'Rastgele Renk Teması (Stüdyo Üreticisi)': 'Random Color Theme (Studio Generator)',
    'Parça Adı & Ruh Hali Analizi': 'Track Title & Mood Analysis',
    'Hazır Şablon Döngüsü': 'Preset Cycle',
    'Hazır Şablon Rastgele': 'Random Preset',
    'Çalan şarkının albüm kapağı varsa renklerini çıkarıp miksler; kapak yoksa stüdyo armonisiyle rastgele bir renk teması üretir.': 'Extracts and mixes colors from the playing track\'s album artwork if available; generates a random harmonic studio theme if no artwork.',
    'Yalnızca çalan şarkının albüm kapağındaki renkleri çıkarır ve miksler. Kapak yoksa mevcut renkleri korur.': 'Extracts and mixes colors strictly from the playing track\'s album artwork. Keeps current colors if no artwork.',
    'Her şarkı değişiminde stüdyo renk teorisi ve armonik yayılımla (analogous, cyberpunk, sunset vb.) sıfırdan yepyeni 5 renkli bir palet üretir.': 'Generates a brand new 5-color palette from scratch on every track change using studio color harmony (analogous, cyberpunk, sunset, etc.).',
    'Şarkı ve sanatçı adındaki anahtar kelimeleri ve duyguyu analiz ederek parçanın hissine özel renk paleti kurar.': 'Analyzes keywords and emotion in track title and artist name to construct a color palette tailored to the track.',
    'Her yeni şarkıda uygulamadaki yerleşik hazır renk şablonlarını sırayla uygular.': 'Sequentially applies built-in color presets with each new song.',
    'Her yeni şarkıda yerleşik hazır renk şablonlarından rastgele birini seçip uygular.': 'Randomly selects and applies one of the built-in color presets with each new song.',
    'Renklerin Uygulanacağı Alanlar': 'Target Color Destinations',
    'Arkaplan 5 Noktalı Gradyan Paletine Uygula': 'Apply to Background 5-Point Gradient Palette',
    'Görselleştirici Ana ve İkincil Renklerine Uygula': 'Apply to Visualizer Primary and Secondary Colors',
    'Aktif Renk Paleti': 'Active Color Palette',
    'Mevcut Aktif Renk Paleti': 'Current Active Color Palette',
    'Şimdi Test Et / Renkleri Uygula': 'Test Now / Apply Colors',
    'Uygulanacak renk teması bulunamadı.': 'No applicable color theme found.',
    /* Anahtar KIRPILMIŞ tutulmalı. Arama normalize() ile yapılıyor, yani
       sondaki boşluk zaten kırpılıyor; ama karşılığın sonundaki boşluk
       korunup çağıranın kendi boşluğuna EKLENİYOR ve çift boşluk çıkıyordu
       ("Dynamic color theme applied:  Album Art"). */
    // ---- Otomatik VJ ----
    'Hazır': 'Built-in',
    'Kendi Yaptıklarım': 'My Own',
    'Tüm Görselleştirici Katmanları': 'All Visualizer Layers',
    'Yalnızca İlki': 'Only the First',
    'Şablon Kaynağı': 'Preset Source',
    'Hangi Katmanlar': 'Which Layers',
    'Otomatik VJ kapalı.': 'Auto VJ is off.',
    'Kayıtlı sahne yok. Canlı sayfasında “Örnek sahneleri ekle”ye basın, “Kaydet” ile kendi sahnenizi saklayın ya da başka bir kaynak seçin.':
      'No saved scenes. Press “Add example scenes” on the Live page, save your own with “Save”, or pick a different source.',
    'Seçilen kaynakta renk şablonu yok.': 'The selected source has no color presets.',
    'Bu kaynakta değiştirilecek bir şey yok.': 'There is nothing to switch in this source.',
    'Son değişim': 'Last change',
    'Son deneme başarısız': 'Last attempt failed',
    'sıradaki': 'next',
    'ölçü': 'bars',
    'atlanan': 'skipped',
    'Hangileri': 'Which ones',
    'hepsi': 'all',
    'Hiçbiri seçili değilse hepsi kullanılır.': 'If none are ticked, all of them are used.',
    'Hepsini Seç': 'Select All',
    'Seçimi Temizle': 'Clear Selection',

    // ---- Basıklık (piksel en boy oranı) düzeltme ----
    'Basıklık Düzeltme': 'Aspect Correction',
    'Ekranın bildirdiği çözünürlük fiziksel şekliyle uyuşmuyorsa daireler elips, logo ve yazılar basık çıkar. Tek ayarla arkaplan, görselleştirici, logo ve yazıların hepsi birden düzelir; kırpma ya da siyah bant oluşmaz.':
      'When a display’s reported resolution does not match its physical shape, circles come out as ellipses and logos and text look squashed. One setting corrects the background, visualizer, logo and text together, with no cropping and no black bars.',
    'Basıklık Düzeltme Etkin': 'Aspect Correction On',
    'Düzeltme kapalı: görüntü ekrana olduğu gibi gider ve bu aşamanın ölçülebilir bir maliyeti yoktur.':
      'Correction is off: the image goes to the display untouched and this stage has no measurable cost.',
    'Düzeltilen Çıkış': 'Corrected Output',
    'Önce elle gerdiğiniz görselleri özgün hâlleriyle değiştirin. O dosyalar telafiyi zaten içerdiği için bir kez daha düzeltilir ve ters yöne bozulur.':
      'First replace any images you stretched by hand with their originals. Those files already carry the compensation, so they would be corrected a second time and end up distorted the other way.',
    'Ölçüyü aldıktan sonra o görseli özgün hâliyle değiştirmeyi unutmayın.':
      'Once you have the measurement, remember to swap that image back to its original.',
    'Deseni açın ve düzeltilen ekrana bakın; daire yuvarlak görünene kadar kaydırıcıyı oynatın. Ölçü almanız gerekmez.':
      'Turn on a pattern and look at the corrected display; move the slider until the circle looks round. You do not need to measure anything.',
    'Kalibrasyon Deseni': 'Calibration Pattern',
    'Daire': 'Circle',
    'Izgara ve Daire': 'Grid and Circle',
    'Piksel Oranı': 'Pixel Ratio',
    'düzeltme yok': 'no correction',
    'içerik dikey gerilir': 'content is stretched vertically',
    'içerik yatay gerilir': 'content is stretched horizontally',
    '− İnce': '− Fine',
    '+ İnce': '+ Fine',
    'Çözünürlük Bütçesi': 'Resolution Budget',
    'Kalite — çözünürlük kaybı yok': 'Quality — no resolution lost',
    'Dengeli — piksel sayısı değişmez': 'Balanced — same pixel count',
    'Performans — en az piksel': 'Performance — fewest pixels',
    'Piksel tavanına ulaşıldı: düzeltme doğru kalır ama görüntü bir miktar yumuşar. Çözünürlük bütçesini düşürmek burada kayıp getirmez.':
      'The pixel ceiling was reached: the correction stays accurate but the image softens a little. Lowering the resolution budget costs nothing here.',
    'Ölçüyü biliyorsanız doğrudan girebilirsiniz; kaydırıcıya dokunmanız gerekmez.':
      'If you know the measurement you can enter it directly; you do not have to touch the slider.',
    'Panel Ölçüsü (en × boy)': 'Panel Size (width × height)',
    'Gerçek En Boy Oranı': 'True Aspect Ratio',
    'Elle Gerdiğiniz Görselin Ölçüsü': 'Size of the Image You Stretched by Hand',
    'genişlik': 'width',
    'yükseklik': 'height',
    'Düzeltme yalnızca bu ekrandaki görselleştirici penceresine uygulanır. Dışa aktarılan video, yayın ve web kaplaması düzeltilmez: onlar başka ekranlarda izlenir ve orada düzeltme bozukluk olurdu.':
      'The correction applies only to the visualizer window on this display. Exported video, the stream and the web overlay are left alone: they are watched on other screens, where the correction would itself be the distortion.',

    // ---- Uygulama başına ses yakalama ----
    'Uygulama Sesi': 'Application Audio',
    'Uygulama Kipi': 'Application Mode',
    'Yalnızca Seçilenler': 'Selected Only',
    'Seçilen Hariç': 'Except Selected',
    'çalışmıyor': 'not running',
    'Anlık ses seviyesi': 'Live audio level',
    'Birden fazla kaynak seçilip karıştırılabilir: sistem sesi, mikrofon ve tek tek uygulamalar.':
      'Several sources can be selected and mixed: system audio, microphone and individual applications.',
    'Şu anda ses çalan bir uygulama yok. Bir şey çaldırıp Aygıtları Yenile’ye basın.':
      'No application is playing audio right now. Start something and press Refresh Devices.',
    'Seçilen uygulama hariç sistemdeki her şey dinlenir. Bu kipte tek uygulama seçilebilir.':
      'Everything on the system is captured except the selected application. Only one application can be selected in this mode.',
    'Uygulama başına ses yakalama kullanılamıyor.': 'Per-application audio capture is unavailable.',
    'Ses yakalama yardımcısı bulunamadı; bu paket .NET olmadan derlenmiş olabilir.':
      'The audio capture helper was not found; this build may have been made without .NET.',
    'Ses yakalama yardımcısı bulunamadı; bu paket Swift yardımcısı olmadan derlenmiş olabilir.':
      'The audio capture helper was not found; this build may have been made without the Swift helper.',
    'Uygulama sesini dinlemek için Ekran Kaydı izni gerekiyor: Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı.':
      'Listening to an application needs the Screen Recording permission: System Settings › Privacy & Security › Screen & System Audio Recording.',
    'Sistem sesini yakalamak için Ekran Kaydı izni gerekiyor: Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem Sesi Kaydı.':
      'Capturing system audio needs the Screen Recording permission: System Settings › Privacy & Security › Screen & System Audio Recording.',
    'Sistem sesi yakalanamadı; yeniden deneniyor.':
      'System audio could not be captured; retrying.',
    'Ekran Kaydı İzni İste': 'Request Screen Recording Permission',
    'Ses sunucusuna bağlanılamadı; PulseAudio ya da pipewire-pulse çalışıyor mu?':
      'Could not connect to the sound server; is PulseAudio or pipewire-pulse running?',
    'Uygulama başına ses yakalama macOS 13 ve üstünü gerektiriyor (ScreenCaptureKit).':
      'Per-application audio capture requires macOS 13 or newer (ScreenCaptureKit).',
    'Uygulama başına ses yakalama için PipeWire ya da PulseAudio gerekiyor.':
      'Per-application audio capture requires PipeWire or PulseAudio.',
    'Bu işletim sisteminde uygulama başına ses yakalama yok.':
      'This operating system has no per-application audio capture.',
    'Dinamik renk teması uygulandı:': 'Dynamic color theme applied:',
    'Albüm Kapağı': 'Album Artwork',
    'Kapağı Göster': 'Show Cover',
    'Albüm Kapağı (Bindirme)': 'Album Cover (Overlay)',
    'Kapak Boyutu': 'Cover Size',
    'Yazı Aralığı': 'Gap from Text',
    'Köşe Yuvarlaklığı': 'Corner Roundness',
    'Kapak Konumu': 'Cover Position',
    'Kapak Sığdırma': 'Cover Fit',
    'Doğal oran': 'Natural aspect',
    'Kareye ger': 'Stretch to square',
    'Kareye kapla': 'Crop to square',
    'Kareye sığdır': 'Fit inside square',
    'Kapak Bas Nabzı': 'Cover Bass Pulse',
    'Köşe / Oval': 'Corner / Oval',
    'Otomatik (Üstte)': 'Auto (Top)',
    'Solda': 'Left',
    'Sağda': 'Right',
    'Çalan parçanın albüm kapağını yazının yanına yerleştirir. Kapak yoksa bindirme çizilmez. Varsayılan kapalıdır.':
      'Places the playing track\'s album cover beside the text. If no cover is available, nothing is drawn. Off by default.',
    'Çalan parçanın albüm kapağını yazının yanına veya üstüne yerleştirir. Boyut ekranın kısa kenarına göredir. Kapak yoksa bindirme çizilmez. Varsayılan kapalıdır.':
      'Places the playing track\'s album cover beside or above the text. Size follows the short side of the screen. If no cover is available, nothing is drawn. Off by default.',
    'Kapak Kaynağı': 'Cover Source',
    'Otomatik (Sistem)': 'Automatic (System)',
    'Elle Yükle': 'Upload Image',
    'Kapak Seç': 'Choose Cover',
    'Kapağı Değiştir': 'Change Cover',
    'Kapağı Kaldır': 'Remove Cover',
    'Windows’ta kapak çalan parçadan otomatik gelir. İsterseniz kendi resminizi de yükleyebilirsiniz; otomatik kapak yoksa o resim kullanılır.':
      'On Windows the cover comes from the playing track. You can also upload your own image; it is used when the track has no artwork.',
    'Bu platformda albüm kapağı otomatik okunamaz. Gösterilecek resmi elle yükleyin.':
      'Album artwork cannot be read automatically on this platform. Upload the image you want to show.',
    'Elle yüklenen resim yazının yanında gösterilir.':
      'The image you upload is shown beside the text.',
    'Elle yazılan parça adı ve sanatçı ekrana gelir. Albüm kapağı elle yüklenir. Süre ve ilerleme çubuğu sistemden okunduğu için bu platformda yoktur.':
      'The title and artist you type are shown. Album artwork is uploaded by hand. Elapsed time and the progress bar are absent here because they are read from the system.',
    'WebGL2 yok. Görüntü kartı sürücüsünü güncelleyin. Sürücü WebGL2 vermezse MilkDrop bu ekranda çalışmaz.':
      'WebGL2 is missing. Update your graphics driver. If the driver does not provide WebGL2, MilkDrop cannot run on this display.',

    'Rastgele Armoni': 'Random Harmony',
    'Ruh Hali': 'Mood',
    'Kapak Görseli': 'Cover Artwork',
    'Başarılı': 'Success',

    // İkon seti (#665): ikonla birlikte gelen yeni yazılar
    'Sol üst köşe': 'Top-left corner',
    'Sağ üst köşe': 'Top-right corner',
    'Sol alt köşe': 'Bottom-left corner',
    'Sağ alt köşe': 'Bottom-right corner',
    'geçiş': 'fade',
    'Yayın katmanı': 'Overlay',

    // Görselleştirici Renk Modları
    'Renk Modu': 'Color Mode',
    'Sabit Renk': 'Fixed Color',
    'Renk Teması': 'Color Theme',
    // MCP control card
    'MCP': 'MCP',
    'Kurulum': 'Setup',
    'Efekt': 'Effect',
    'Var olanı uygula': 'Apply what already exists',
    'Oluştur ve düzenle': 'Create and edit',
    'Dışa aktarma': 'Export',
    'Karartma': 'Blackout',
    'MCP kapalı.': 'MCP is off.',
    'stdio dinleniyor.': 'Listening on stdio.',
    'MCP açılıyor…': 'MCP is starting…',
    'MCP kurulumu': 'MCP setup',
    'Hepsi aynı stdio sunucusuna bağlanır. Ağ portu yalnız 127.0.0.1. Ollama ayrı bir protokol değildir.': 'All of them connect to the same stdio server. The socket is 127.0.0.1 only. Ollama is not a separate protocol.',
    'Ajan sahneleri, katmanları, efektleri, presetleri, çıkışı ve karartmayı bu karttaki izinlerle sürer. Okuma (BPM, durum, önizleme) anahtar açılınca serbesttir. Yazma grupları varsayılan kapalıdır.': 'An agent drives scenes, layers, effects, presets, output, and blackout with the switches on this card. Reads (BPM, state, preview) are available when the master switch is on. Write groups stay off by default.',
    'Ajan bu karttaki kiple sürer. Kapalı başlar; açılınca okuma. Her şey kipi tek tık ve varsayılan değil.': 'An agent drives the app through the mode on this card. It starts off; when on, the mode is read. Everything is one click and is not the default.',
    'MCP açıkken bu uygulamayı açık tutun.': 'Keep this app open while MCP is enabled.',
    'Windows’ta %APPDATA%\\Claude\\claude_desktop_config.json dosyasına mcpServers bloğunu ekleyin.': 'On Windows, add the mcpServers block to %APPDATA%\\Claude\\claude_desktop_config.json.',
    'macOS’ta ~/Library/Application Support/Claude/claude_desktop_config.json dosyasına mcpServers bloğunu ekleyin.': 'On macOS, add the mcpServers block to ~/Library/Application Support/Claude/claude_desktop_config.json.',
    'Linux’ta ~/.config/Claude/claude_desktop_config.json dosyasına mcpServers bloğunu ekleyin.': 'On Linux, add the mcpServers block to ~/.config/Claude/claude_desktop_config.json.',
    'Claude Desktop’u tamamen kapatıp yeniden açın.': 'Quit Claude Desktop completely and open it again.',
    'Tablo %USERPROFILE%\\.codex\\config.toml dosyasına eklenir. codex mcp add de aynı yere yazar.': 'Add the table to %USERPROFILE%\\.codex\\config.toml. codex mcp add writes to that same file.',
    'Tablo ~/.codex/config.toml dosyasına eklenir. codex mcp add de aynı yere yazar.': 'Add the table to ~/.codex/config.toml. codex mcp add writes to that same file.',
    'Yeni bir Codex oturumu açın.': 'Open a new Codex session.',
    'Proje için .cursor/mcp.json, genel için %USERPROFILE%\\.cursor\\mcp.json kullanın.': 'Use .cursor/mcp.json for this project, or %USERPROFILE%\\.cursor\\mcp.json for every project.',
    'Proje için .cursor/mcp.json, genel için ~/.cursor/mcp.json kullanın.': 'Use .cursor/mcp.json for this project, or ~/.cursor/mcp.json for every project.',
    'Cursor MCP listesini yenileyin.': 'Reload the Cursor MCP list.',
    'Grok için yayınlanmış tek bir MCP ayar dosyası yok.': 'Grok does not publish one MCP settings file path.',
    'Stdio kabul eden istemcide aşağıdaki komutu kullanın.': 'If the client accepts stdio MCP, use the command below.',
    'mcpServers JSON’unu o istemcinin MCP listesine yapıştırın.': 'Paste the mcpServers JSON into that client\'s MCP list.',
    'Grok Bot yerel bir mcp.json yolu yayınlamıyor.': 'Grok Bot does not publish a local mcp.json path.',
    'Aynı stdio komutunu MCP sunucusu olarak ekleyin.': 'Add the same stdio command as an MCP server.',
    'Aşağıdaki mcpServers bloğu geçerlidir. Ayrı bir protokol yok.': 'The mcpServers block below is the one to use. There is no separate protocol.',
    'Ollama ayrı bir MCP protokolü değildir. Ücretsiz yerel model, aynı MCP sunucusuna bağlanan bir istemcidir.': 'Ollama is not a separate MCP protocol. The free local-model path is a client that connects to this same MCP server.',
    'Ollama’yı kurun, bir model çekin ve yerelde ollama serve çalışsın.': 'Install Ollama, pull a model, and run ollama serve locally.',
    'MCP konuşan istemcide modeli Ollama’ya yöneltin ve bu stdio sunucusunu ekleyin.': 'In an MCP-capable client, point the model at Ollama and add this stdio server.',
    'Aşağıdaki blok bu sunucudur.': 'The block below is this server.',
    // Dış kaynak katmanları: Spout/Syphon girişi ve web sayfası
    'Spout Girişi': 'Spout Input',
    'Syphon Girişi': 'Syphon Input',
    'Web Sayfası': 'Web Page',
    'Spout Göndericisi': 'Spout Sender',
    'Syphon Göndericisi': 'Syphon Sender',
    'Gönderici seçin': 'Choose a sender',
    'Açık gönderici yok': 'No senders running',
    '(şu an yok)': '(not running)',
    'Göndericileri Yenile': 'Refresh Senders',
    'Spout/Syphon bu kurulumda yüklenemedi; giriş katmanı çalışmaz.': 'Spout/Syphon could not be loaded in this installation; the input layer will not work.',
    'Spout ve Syphon yalnız Windows ve macOS\'ta var. Bu sistemde giriş katmanı çalışmaz.': 'Spout and Syphon exist only on Windows and macOS. The input layer does not work on this system.',
    'Bu, uygulamanın kendi Spout/Syphon çıkışı: görüntü kendi içine döner (geri besleme).': 'This is the app\'s own Spout/Syphon output: the picture feeds back into itself.',
    'Uygulamanın kendi çıkışı listede yok: kendi görüntüsünü giriş olarak almak geri besleme döngüsü kurar.': 'The app\'s own output is left out of the list: taking its own picture as input would create a feedback loop.',
    'Dikey Çevir': 'Flip Vertically',
    'Saydamlığı Koru': 'Keep Transparency',
    'Göndericinin saydamlık kanalını kullan. Görüntü hiç görünmüyorsa kapalı bırakın.': 'Use the sender\'s alpha channel. Leave it off if the picture does not show at all.',
    'Kesilince Son Kareyi Tut': 'Hold Last Frame When Lost',
    'Aynı bilgisayarda çalışan bir uygulamanın görüntüsünü katman olarak gösterir (TouchDesigner, Resolume, OBS, kamera uygulamaları). Görüntü ekrana, panel önizlemesine, Spout/Syphon çıkışına ve OBS yayın sayfasına gider. Gönderici kapanırsa katman yeniden açılmasını bekler.': 'Shows the picture of another app on this computer as a layer (TouchDesigner, Resolume, OBS, camera apps). It goes to the screens, the panel preview, the Spout/Syphon output and the OBS stream page. If the sender closes, the layer waits for it to come back.',
    'Web Adresi': 'Web Address',
    'Bir web adresi yazın (https://…).': 'Type a web address (https://…).',
    'Yerel adres: bu katman yalnız bu kökene erişebilir.': 'Local address: this layer can reach only this origin.',
    'Adres geçersiz.': 'The address is not valid.',
    'Adres çok uzun.': 'The address is too long.',
    'Yalnız http ve https adresleri açılır.': 'Only http and https addresses open.',
    'Adreste kullanıcı adı ve parola olamaz; sayfaya Sayfayla Etkileşim penceresinden girin.': 'The address cannot hold a user name and password; sign in through the Interact with Page window.',
    'Yerel ağ adresi engellendi.': 'Local network address blocked.',
    'Uygulamanın kendi servisi web katmanında açılamaz.': 'The app\'s own services cannot open in a web layer.',
    'Sayfayla Etkileşim': 'Interact with Page',
    'Sayfayı ayrı bir pencerede açar: oturum açın, çerez onayını verin, sayfada gezinin. Pencere kapanınca katman yenilenir.': 'Opens the page in its own window: sign in, answer the cookie prompt, move around the page. The layer reloads when the window closes.',
    'Sayfa Boyutu': 'Page Size',
    '1080 × 1920 (dikey)': '1080 × 1920 (portrait)',
    '720 × 1280 (dikey)': '720 × 1280 (portrait)',
    'Saydam Arkaplan': 'Transparent Background',
    'Sayfanın kendi arkaplanı yoksa altındaki katmanlar görünür (uyarı ve sohbet kutuları için).': 'If the page has no background of its own, the layers below show through (for alerts and chat boxes).',
    'Sayfanın Sesini Çal': 'Play the Page\'s Sound',
    'Ses varsayılan çıkış aygıtından çalar. O aygıt yakalanıyorsa görselleştirici sayfanın sesine de tepki verir.': 'The sound plays on the default output device. If that device is being captured, the visualizer reacts to the page sound too.',
    'Kendiliğinden Yenile': 'Reload Automatically',
    'Her dakika': 'Every minute',
    '5 dakikada bir': 'Every 5 minutes',
    '15 dakikada bir': 'Every 15 minutes',
    'Saatte bir': 'Every hour',
    'Özel CSS': 'Custom CSS',
    'Sayfaya eklenir; sayfa her yüklendiğinde yeniden uygulanır. Arkaplanı gizlemek ya da bir öğeyi saklamak için.': 'Added to the page and applied again on every load. For hiding the background or an element.',
    'Güvenlik ve Veriler': 'Security and Data',
    'Sayfa uygulamadan ayrı, korumalı bir oturumda açılır: uygulamaya, dosyalarınıza, kameraya ve mikrofona erişemez; indirme, açılır pencere ve bildirim engellenir. Bu bilgisayardaki ve yerel ağdaki adreslere yalnız o adresi kendiniz yazdıysanız ulaşır. Çerezler ve oturum açma bilgileri bütün web katmanlarında ortaktır.': 'The page opens in its own protected session, apart from the app: it cannot reach the app, your files, the camera or the microphone; downloads, pop-ups and notifications are blocked. It reaches addresses on this computer and the local network only if you typed that address yourself. Cookies and sign-ins are shared by all web layers.',
    'Web Katmanı Verilerini Temizle': 'Clear Web Layer Data',
    'Bütün web katmanlarının çerezlerini, oturumlarını ve önbelleğini siler.': 'Deletes the cookies, sign-ins and cache of every web layer.',
    'Bütün web katmanlarının çerezleri, oturum açma bilgileri ve önbelleği silinecek; sayfalar yeniden yüklenecek.': 'The cookies, sign-ins and cache of every web layer will be deleted and the pages reloaded.',
    'Web katmanı verileri temizlendi.': 'Web layer data cleared.',
    'Katman kapalı.': 'Layer is off.',
    '+ ve − ile boyutlandırın': 'resize with + and −',
    'Boyutlandırmak için sürükleyin': 'Drag to resize',
    'Döndürmek için sürükleyin (Shift: 15° adım)': 'Drag to rotate (Shift: 15° steps)',
    'Boyut: kutunun sağ alt köşesinden sürükleyin ya da kutu seçiliyken + ve − tuşlarına basın (Shift ile on kat).': 'Size: drag the box by its bottom-right corner, or press + and − while it is selected (ten times with Shift).',
    'Başlatılıyor…': 'Starting…',
    'Gönderici seçilmedi.': 'No sender selected.',
    'Adres girilmedi.': 'No address entered.',
    'bit eşlem yolu': 'bitmap path',
    'Gönderici bekleniyor.': 'Waiting for the sender.',
    'Yükleniyor…': 'Loading…',
    'Sayfa çöktü, yeniden açılıyor.': 'The page crashed; reopening.',
    'Sayfa tekrar tekrar çöktü. Yeniden Yükle ile deneyin.': 'The page keeps crashing. Try Reload.',
    'Sayfa yanıt vermiyor.': 'The page is not responding.',
    'Bu sistemde Spout/Syphon yok.': 'This system has no Spout/Syphon.',
    'Spout/Syphon bileşeni yüklenemedi.': 'The Spout/Syphon component could not be loaded.',
    'Sayfa açılamadı.': 'The page could not open.',
    'Hata:': 'Error:',
    'duraklatıldı (katman kapalı, sessiz ya da başka katman solo)': 'paused (layer off, muted or another layer soloed)',
    'istek engellendi': 'requests blocked',
    'etkileşim penceresi açık': 'interaction window open',
    'Yüklendi': 'Loaded',
    'Spout/Syphon Girişi': 'Spout/Syphon Input',
    'Konum ve Boyut': 'Position and Size',
    'Tam Kare': 'Full Frame',
    'Ortaya al ve bütün kareyi kaplasın': 'Center it and fill the whole frame',
    'Düzen Editöründe kutuyu sürükleyerek de yerleştirebilirsiniz.': 'You can also place the box by dragging it in the Layout Editor.',
    'Sahnede Spout/Syphon girişi ya da web sayfası katmanı var: bunlar canlı kaynaklar, videoya çizim anındaki görüntüyle girer. Dışa aktarım gerçek zamandan hızlı ya da yavaş çizdiği için hareketleri videonun hızıyla eşleşmez; durağan bir sayfa ya da görüntü sorunsuzdur.': 'The scene has a Spout/Syphon input or web page layer: these are live sources and enter the video with the picture at drawing time. Export draws faster or slower than real time, so their motion does not match the video speed; a still page or picture is fine.',
    'Kusursuz döngü açık: Spout/Syphon girişi ve web sayfası katmanları canlı kaynaklar, saatleriyle akar ve sonu başa bağlanmaz. Bu yüzden dışa aktarım başlarken o anki görüntüleri dondurur; video boyunca aynı kare çizilir. Zamanlayıcı gibi hareket eden bir sayfa videoda durağan kalır.': 'Seamless loop is on: Spout/Syphon input and web page layers are live sources that run on their own clock and do not join end to start. So the export freezes their current picture when it starts, and the same frame is drawn for the whole video. A page that moves, such as a timer, stays still in the video.',
    'Gönderici bekleniyor:': 'Waiting for sender:',
    'Gönderici seçilmedi': 'No sender selected',
    'Sayfa yükleniyor…': 'Loading page…',
    'Adres girilmedi': 'No address entered',

    // ---- İngilizce arayüzde Türkçe kalan metinler (v3.1.6) ----
    // Web katmanı ayarları
    'Yeniden Yükle': 'Reload',
    'Yakınlaştırma': 'Zoom',
    // Formül parametre etiketleri (Yumurta Kolisi, Bükülü Simit, Solenoit, Lissajous)
    'X Frekansı': 'X Frequency', 'Y Frekansı': 'Y Frequency',
    'Ana Yarıçap': 'Major Radius', 'Büküm': 'Twist',
    'Ana Dönüş': 'Major Turns', 'İnce Dönüş': 'Minor Turns', 'İnce Yarıçap': 'Minor Radius',
    'Faz x': 'Phase x', 'Faz y': 'Phase y',
    // Uzaktan kumanda sayfası: adsız kullanıcı paleti
    'Şablonum': 'My Template',
    // Yerleşik MilkDrop preset açıklamaları (CaYaDev paketi olmayan beşi)
    'Akışkan bir bulutsu: warp ağı basla açılıp kapanıyor, halka dalga ortada bir çekirdek besliyor.':
      'A fluid nebula: the warp mesh opens and closes with the bass while a ring wave feeds a core in the middle.',
    'Abartılı olan: hızlı warp, kalın çokgenler ve hareket vektörleri; sıcak alanın üstünde soğuk şimşekler.':
      'The over-the-top one: fast warp, thick polygons and motion vectors, with cold lightning over a hot field.',
    'Yavaş ve sade: siyah üstünde nefes alan birkaç halka, noktalarla çizilen tek bir dalga.':
      'Slow and minimal: a few rings breathing on black and a single wave drawn with dots.',
    'Klasik MilkDrop akışı: yarıçapa göre üslenen zum, dönen halkalar ve uçta parlayan bir çekirdek.':
      'The classic MilkDrop flow: radius-based exponential zoom, spinning rings and a glowing core at the end.',
    'Grafik olan: vuruşla zıplayan kareler, iki tayf dalgası ve hareket vektörlerinin dokuduğu örgü.':
      'The graphic one: squares bouncing on the beat, two spectrum waves and a weave knitted from motion vectors.',
    // Kayıt ve dışa aktarma hata metinleri
    '1:1 (Kare)': '1:1 (Square)', '21:9 (Sinemaskop)': '21:9 (Cinemascope)', '4:3 (Klasik)': '4:3 (Classic)',
    'zaten kaydediyor': 'already recording',
    'tuval akışı desteklenmiyor': 'canvas capture is not supported',
    'MediaRecorder yok': 'MediaRecorder is not available',
    'GPU renk dönüştürücüsü kurulamadı (WebGL2).': 'Could not set up the GPU color converter (WebGL2).',
    'YUV hedefi kurulamadı': 'Could not set up the YUV target',
    // Görselleştirici başlatma hataları
    'WebGL2 yok': 'WebGL2 is not available',
    'WebGL desteklenmiyor': 'WebGL is not supported',
    'motor yok': 'engine not available',
    // Mod hedefi ve raf kilidi
    'Seçili katman bu rafa uymuyor': 'The selected layer doesn\'t fit this shelf',
    'Uygun rafa geç': 'Go to the matching shelf',
    'Seçimi kaldır': 'Clear selection',
    'Katmanı MilkDrop\'a çevir': 'Convert layer to MilkDrop',
    'Katmanı Studio\'ya çevir': 'Convert layer to Studio',
    'Studio presetleri yalnız Studio katmanına uygulanır.': 'Studio presets only apply to a Studio layer.',
    'Seçili katman kilitli; önce kilidini açın.': 'The selected layer is locked; unlock it first.',
    'Zemin modları yalnız arkaplan katmanına uygulanır.': 'Background modes only apply to a background layer.',
    'MilkDrop presetleri yalnız MilkDrop katmanına uygulanır.': 'MilkDrop presets only apply to a MilkDrop layer.',
    'Görsel modları yalnız görselleştirici katmanına uygulanır.': 'Visual modes only apply to a visualizer layer.',
    'Modu Uygun Katmana Yönlendir': 'Redirect Modes to a Matching Layer',
    'Sahne Düzenleme': 'Scene Editing',
    'Kapalıyken bir mod yalnız seçili katmana uygulanır; seçili katman o türden değilse raf kilitli görünür ve hiçbir katman değişmez. Açıkken eski davranış geri gelir: mod, seçimden bağımsız olarak o türün en üstteki katmanına uygulanır. MCP araçları da bu ayara uyar.': 'When off, a mode is only applied to the selected layer; if the selected layer is a different kind, the shelf shows as locked and no layer changes. When on, the old behavior returns: the mode goes to the topmost layer of that kind, whatever is selected. MCP tools follow this setting too.',
    // Gelişmiş motor katmanı
    'Renk ve biçim bu motorun kendi ayarlarından gelir (aşağıdaki motor kartı).': 'Color and shape come from this engine\'s own settings (engine card below).',
    // Düzen editörü: görünüm, çerçeve dışı, gizli öğeler
    'Çevreyi Göster': 'Show Surroundings',
    'Çerçeve alanı doldurur': 'The frame fills the area',
    'Çerçeveyi küçültür; dışarı taşan öğeler de görünür': 'Shrinks the frame so elements outside it are visible too',
    'Çerçeve dışında': 'Outside the frame',
    'çerçeve dışında': 'outside the frame',
    'gizli': 'hidden',
    'çizilmiyor': 'not drawn',
    'kilitli': 'locked',
    'Bu katman şu an çizilmiyor (gizli, sessiz ya da solo dışında); kutusu ayarlarından hesaplandı.': 'This layer isn\'t being drawn right now (hidden, muted or outside solo); its box is computed from its settings.',
    'Çerçeveye Getir': 'Bring Into Frame',
    'Çerçeveye Sığdır': 'Fit Frame',
    // MilkDrop seçim koruması
    'Seçili katman bulunamadı.': 'The selected layer was not found.',
    // Önizleme / Program (#1167)
    'Bir sonraki vuruşta gönder': 'Send on the next beat',
    'Boşalt': 'Clear',
    'Dondur': 'Freeze',
    'Geri Al': 'Undo',
    'Geçiş süresi (sn)': 'Transition time (s)',
    'Program: seyircinin gördüğü': 'Program: what the audience sees',
    'Program\'dan Kopyala': 'Copy From Program',
    'Program\'ı karart': 'Black out Program',
    'Sahne Olarak Kaydet': 'Save As Scene',
    'Çapraz geçiş': 'Crossfade',
    'Canlıyı koru': 'Keep live',
    'Giriş geçişi (sn)': 'Fade in (s)',
    'Kaynak girişi (sn)': 'Source in (s)',
    'Kazanç (dB)': 'Gain (dB)',
    'Kısma: anahtar şerit': 'Ducking: key lane',
    'Oynatma kafasına ses dosyası (MP3, WAV, FLAC, OGG, M4A, Opus)': 'Audio file at the playhead (MP3, WAV, FLAC, OGG, M4A, Opus)',
    'Ses Dosyası Ekle': 'Add Audio File',
    'Ses klibi': 'Audio clip',
    'Ses şeridi': 'Audio lane',
    'Ses şeridi yok. Yeni Şerit → Ses Şeridi ya da + ile dosya ekleyin.': 'No audio lanes. Use New Track → Audio Lane or + to add a file.',
    'Ses şeridini ve kliplerini sil': 'Delete the audio lane and its clips',
    'Sil ve boşluğu kapat': 'Delete and close the gap',
    'Çıkış geçişi (sn)': 'Fade out (s)',
    'Şeridi Sil': 'Delete Lane',
    'Ses Şeridi': 'Audio Lane',
    'Ses klipleri için bir şerit': 'A lane for audio clips',
    'Ana çıkış seviyesi (kırmızı: kırpılma; sıfırlamak için tıklayın)': 'Master output level (red: clipping; click to reset)',
    'Başlangıç': 'Start',
    'Birleştir': 'Join',
    'Birleştirilecek bitişik parça yok (aynı kaynak, aynı kesim noktası).': 'No adjacent piece to join (same source, same cut point).',
    'Denge (sol/sağ)': 'Balance (left/right)',
    'Desteklenmeyen ya da okunamayan dosya:': 'Unsupported or unreadable file:',
    'Dosya bulunamadı': 'File not found',
    'Eşit güç': 'Equal power',
    'Geçiş eğrisi': 'Fade curve',
    'Giriş geçişi': 'Fade in',
    'Kazanç dB': 'Gain dB',
    'Kıs:': 'Duck:',
    'Kısma miktarı (dB)': 'Ducking amount (dB)',
    'Kısma eşiği (dB)': 'Ducking threshold (dB)',
    'Saldırı (ms)': 'Attack (ms)',
    'Bırakma (ms)': 'Release (ms)',
    'Tutma (ms)': 'Hold (ms)',
    'Otomasyona İşle': 'Bake to Automation',
    'Kısma eğrisini bu şeridin ses otomasyonuna yaz ve kısmayı kaldır (sonra elle düzeltilebilir)': 'Write the ducking curve into the volume automation of this lane and remove ducking (you can edit it afterwards)',
    'Anahtar şeridin dalga verisi henüz hazır değil; birkaç saniye sonra yeniden deneyin.': 'The waveform of the key lane is not ready yet; try again in a few seconds.',
    'Ana çıkışın gürlüğü (EBU R128). Sıfırlamak için tıklayın.': 'Loudness of the main output (EBU R128). Click to reset.',
    'Kısa': 'Short-term',
    'Entegre': 'Integrated',
    'Seçime yakınlaştır': 'Zoom to selection',
    'Seçili ses klibini sil ve arkadaki boşluğu kapat': 'Delete the selected audio clip and close the gap behind it',
    'Kısma yok': 'No ducking',
    'Kısma: seçilen parça çalınca bu parça kısılır': 'Ducking: this track is lowered while the chosen track plays',
    'Parça adı': 'Track name',
    'Parça kazancı (dB)': 'Track gain (dB)',
    'Parça seviyesi': 'Track level',
    'Ses Ekle': 'Add Audio',
    'Ses Parçası': 'Audio Track',
    'Ses dosyası ekle (MP3, WAV, FLAC, OGG, M4A, Opus)': 'Add audio files (MP3, WAV, FLAC, OGG, M4A, Opus)',
    'Ses parçası yok. Ses Ekle ile dosya ekleyin.': 'No audio tracks. Use Add Audio to add files.',
    'Ses çıkış aygıtı': 'Audio output device',
    'Seçilen ses aygıtı bulunamadı; varsayılan aygıt kullanılıyor.': 'The chosen audio device was not found; using the default device.',
    'Seçili klibi aynı kaynaktan bitişik sonraki klibe ekle (J)': 'Join the selected clip with the adjacent next clip of the same source (J)',
    'Seçili klibi sil (Delete; Shift+Delete boşluğu kapatır)': 'Delete the selected clip (Delete; Shift+Delete closes the gap)',
    'Varsayılan çıkış': 'Default output',
    'Yeni ses parçası': 'New audio track',
    'Zaman çizelgesi ses parçaları': 'Timeline audio tracks',
    'Ana çıkış': 'Master output',
    'Giriş ve çıkış solmasını kaldır': 'Remove the fade in and fade out',
    'Kilitle: klipler seçilmez, taşınmaz, kırpılmaz, silinmez': 'Lock: clips cannot be selected, moved, trimmed or deleted',
    'Ses Şeridi Ekle': 'Add Audio Lane',
    'Ses Şeridini Sil': 'Delete Audio Lane',
    'Ses şeridi yok.': 'No audio lanes.',
    'Seçili (yoksa son) ses şeridini ve kliplerini sil; kilitli şerit silinmez': 'Delete the selected (or last) audio lane and its clips; a locked lane is not deleted',
    'Seçili klibi aynı kaynaktan bitişik sonraki klibe ekle': 'Join the selected clip with the adjacent next clip of the same source',
    'Solmaları Sıfırla': 'Reset Fades',
    'Yeni ses şeridi': 'New audio lane',
    'Şerit kilitli; önce kilidi açın.': 'The lane is locked; unlock it first.',
    'Şerit ses düzeyi': 'Lane volume',
    'Sürükleyin: görsel ve ses alanının boyu; çift tık sıfırlar': 'Drag to size the video and audio areas; double-click resets',
    'Çıkış geçişi': 'Fade out',
    'Kaynak girişi': 'Source in',
    'Canlı sayfasında yayına yapılan fader, solo, sessiz ve efekt değişiklikleri Sahneye Gönder\'de korunur': 'Fader, solo, mute and effect changes made to program on the Live page are kept on Take',
    'Geri al: son çalışılan alan (sahne, zaman çizelgesi ya da önizleme taslağı)': 'Undo: the area you last worked in (scene, timeline or preview draft)',
    'Önizleme kipinde taslağı sahneye gönder': 'In preview mode, take the draft to program',
    'Önizleme taslağı': 'Preview draft',
    'Timeline klibi': 'Timeline clip',
    'Eylem · Önizlemeyi Sahneye Gönder': 'Action · Take Preview to Program',
    'Eylem · Çıkışı Dondur (aç/kapa)': 'Action · Freeze Output (toggle)',
    'PC\'deki önizleme taslağını yayına gönder': 'Send the PC\'s preview draft to the outputs',
    'Çıkışta son kareyi tut (aç/kapa)': 'Hold the last frame on the outputs (toggle)',
    'Sahnenin geçişi': 'Scene\'s transition',
    'Sahneye Gönder': 'Take',
    'Son gönderimi geri al': 'Revert the last take',
    'Taslak sahne olarak kaydedildi.': 'The draft was saved as a scene.',
    'Taslağı kayıtlı sahnelere ekle; Canlı sayfasından çağrılabilir': 'Add the draft to the saved scenes; it can be recalled from the Live page',
    'Taslağı yayına gönder (Ctrl+Shift+Enter)': 'Send the draft to the output (Ctrl+Shift+Enter)',
    'Taslağı yayındaki görünüme döndür': 'Reset the draft to what is on air',
    'Taslağın sahnesini boşalt (aygıt ve ağ ayarları kalır)': 'Clear the draft\'s scene (device and network settings stay)',
    'Tempo bilinmiyor; hemen gönderildi.': 'Tempo unknown; sent immediately.',
    'Uygulamanın çaldığı sesi kapat': 'Mute the audio the app plays',
    'Vuruşta': 'On beat',
    'Çıkış kapalı': 'Output closed',
    'Çıkışta son kareyi tut': 'Hold the last frame on the output',
    'ÖNİZLEME — yayında değil': 'PREVIEW — not on air',
    'Önceki oturumdan kalan bir önizleme taslağı bulundu. Geri yüklensin mi?': 'A preview draft from the previous session was found. Restore it?',
    'Önizleme Taslağı': 'Preview Draft',
    'Önizleme modu': 'Preview mode',
    'Önizleme modu: düzenlemeler yayına gitmeden hazırlanır': 'Preview mode: prepare edits before they go on air',
    'Önizleme modundan çık': 'Leave preview mode',
    'Önizlemeden Çık': 'Leave Preview',
    'Önizlemeden çıkılsın mı? Sahneye gönderilmemiş taslak değişiklikleri atılır.': 'Leave preview? Draft changes that were not taken to the output are discarded.',
  };


  function normalize(value) { return String(value).replace(/\s+/g, ' ').trim(); }
  const EN_NORMALIZED = Object.fromEntries(
    Object.entries(EN).map(([key, translated]) => [normalize(key), translated])
  );

  function translate(value) {
    if (locale === 'tr' || value == null) return String(value == null ? '' : value);
    const raw = String(value);
    const compact = normalize(raw);
    const translated = EN_NORMALIZED[compact];
    if (translated) {
      const leading = raw.match(/^\s*/)?.[0] || '';
      const trailing = raw.match(/\s*$/)?.[0] || '';
      return `${leading}${translated}${trailing}`;
    }

    /* Birleşik etiketler.

       Katman ve efekt başlıkları çalışma anında parçalardan kuruluyor:
       "Görselleştirici · Barlar", "＋ Görsel Nesneler", "1. Eşikleme".
       Bütün birleşimleri sözlüğe yazmak kombinatoryal olurdu; onun yerine
       ayırıcıdan bölünüp parçalar ayrı ayrı çevriliyor. Sözlükte tam
       karşılığı olan bir metin buraya hiç gelmez, yukarıda yakalanır. */
    /* CaYaDev paketinin açıklamaları (#825): İngilizcesi pack.json'dan gömülü
       paketle geliyor, burada yinelenmiyor. Paket dosyası bu dosyadan sonra
       yüklendiği için çağrı anında okunuyor. */
    const pack = typeof window !== 'undefined' && window.SVMilkdropPack;
    if (Array.isArray(pack)) {
      const hit = pack.find((p) => p.description && p.description.tr === raw.trim());
      if (hit) return hit.description.en;
    }

    const seg = raw.match(/^(.+?) · (.+)$/);
    if (seg) return translate(seg[1]) + ' · ' + translate(seg[2]);
    const breadcrumb = raw.match(/^(.+?)\s+›\s+(.+)$/);
    if (breadcrumb) return translate(breadcrumb[1]) + ' › ' + translate(breadcrumb[2]);
    const arrow = raw.match(/^(.+?)\s+→\s+(.+)$/);
    if (arrow) return translate(arrow[1]) + ' → ' + translate(arrow[2]);
    const layersMatch = raw.match(/^(\d+)\s+Katman$/);
    if (layersMatch) return `${layersMatch[1]} ${Number(layersMatch[1]) === 1 ? 'Layer' : 'Layers'}`;
    const layerMatch = raw.match(/^Katman\s+(\d+)$/);
    if (layerMatch) return `Layer ${layerMatch[1]}`;
    const sceneMatch = raw.match(/^Sahne\s+(\d+)$/);
    if (sceneMatch) return `Scene ${sceneMatch[1]}`;
    const plus = raw.match(/^(\+)\s*(.+)$/);
    if (plus) return plus[1] + ' ' + translate(plus[2]);
    const numbered = raw.match(/^(\d+)\.\s+(.+)$/);
    if (numbered) return numbered[1] + '. ' + translate(numbered[2]);
    return raw
      /* Hata: öneki tek başına değişince gövde Türkçe kalıyordu. Gövde
         yeniden çevrilir; kamera ve dışa aktarma cümleleri de burada,
         alttaki genel "çıkış" değişiminden önce yakalanır. */
      .replace(/^Hata:\s*([\s\S]*)$/, (_, err) => (err ? ('Error: ' + translate(err)) : 'Error:'))
      .replace(/^Video açılamadı:\s*([\s\S]*)$/, (_, rest) => 'Could not open the video' + (rest ? ': ' + rest : '.'))
      .replace(/^Video dosyası bulunamadı:\s*([\s\S]*)$/, (_, name) => 'Video file not found' + (name ? ': ' + name : '.'))
      .replace(/^Kamera açılamadı:\s*([\s\S]*)$/, (_, rest) => 'Could not open the camera' + (rest ? ': ' + rest : '.'))
      .replace(/^ffmpeg çıkış kodu (\d+)([\s\S]*)$/, (_, code, rest) => 'ffmpeg exit code ' + code + rest)
      /* Ana süreç hata metinleri: önek Türkçe, gövde sistem iletisi */
      .replace(/^geçici dosya yazılamadı: /, 'Could not write the temporary file: ')
      .replace(/^ffmpeg başlatılamadı: /, 'Could not start ffmpeg: ')
      .replace(/^ffmpeg hatası: /, 'ffmpeg error: ')
      .replace(/^Ses dosyası okunamadı: /, 'Could not read the audio file: ')
      .replace(/^Render penceresi yüklenemedi: /, 'The render window could not be loaded: ')
      .replace(/^ses yardımcısı başlatılamadı: /, 'Could not start the audio helper: ')
      .replace(/^ses yardımcısı çalıştırılamadı \(([\s\S]*)\)$/, 'Could not run the audio helper ($1)')
      .replace(/Ekran (\d+)( \(Birincil\))?/g, (_, n, p) => `Display ${n}${p ? ' (Primary)' : ''}`)
      .replace(/^(\d+) süreç$/g, (_, n) => n + (Number(n) === 1 ? ' process' : ' processes'))
      /* Basıklık panelinin maliyet satırı. Satırın TAMAMI için tek kural
         yazılamaz: yukarıdaki ' · ' ayırıcı kuralı metni parçalara bölüp
         her parçayı ayrı ayrı buraya gönderiyor, dolayısıyla bütün satırı
         eşleyen bir desen hiçbir zaman denenmez. Parça başına kural. */
      /* Otomatik VJ aralik kaydiricisinin degeri. Kaydirici yalnizca
         Otomatik VJ ACIKKEN ciziliyor, bu yuzden duman testinin taramasi
         onu hic gormemisti ve kural bugune kadar eksik kalmisti. */
      .replace(/^(\d+) ölçü$/g, (_, n) => n + (Number(n) === 1 ? ' bar' : ' bars'))
      .replace(/^ekran (\d+)×(\d+)$/g, 'screen $1×$2')
      .replace(/^çizim (\d+)×(\d+)$/g, 'drawing $1×$2')
      .replace(/^([\d.]+) kat piksel$/g, '$1× the pixels')
      .replace(/^Uygulama başına ses yakalama Windows yapı (\d+) ve üstünü gerektiriyor; bu bilgisayarda yapı (\d+)\.$/g,
        'Per-application audio capture requires Windows build $1 or newer; this computer has build $2.')
      // ISF içe aktarma notu (#759): giriş adı dosyadan geliyor
      .replace(/^"(.+)" görsel girişi medya katmanına bağlandı\.$/, '"$1" image input is bound to the media layer.')
      // ISF ses girişleri (#404)
      .replace(/^"(.+)" dalga formu girişi uygulamanın sesine bağlandı \(değer \.r kanalında\)\.$/, '"$1" waveform input is bound to the app\'s audio (value in the .r channel).')
      .replace(/^"(.+)" spektrum girişi uygulamanın sesine bağlandı \(değer \.r kanalında\)\.$/, '"$1" spectrum input is bound to the app\'s audio (value in the .r channel).')
      .replace(/^Uygulama başına ses yakalama için ([a-z, ]+) gerekiyor; pulseaudio-utils paketini kurun\.$/g,
        'Per-application audio capture needs $1; install the pulseaudio-utils package.')
      .replace(/Şablonum (\d+)/g, 'My Preset $1')
      .replace(/Görsel (\d+)/g, 'Image $1')
      .replace(/(\d+) uyumlu aydınlatma aygıtı bulundu/g, '$1 compatible lighting device(s) found')
      .replace(/Portable sürüm yalnızca uygulama odaktayken kontrol eder \((\d+)\/(\d+)\)\./g, 'The portable build controls lighting only while the application is focused ($1/$2).')
      .replace(/LED \/ bölge/g, 'LED / zone')
      .replace(/Yakalanıyor: /g, 'Capturing: ')
      .replace(/çıkış/g, 'output')
      .replace(/^Tamamlandı/g, 'Completed')
      .replace(/WebGL başlatılamadı:/g, 'WebGL could not be initialized:')
      .replace(/Shader hatası:/g, 'Shader error:')
      .replace(/Program hatası:/g, 'Program error:')
      .replace(/İçe aktarılamadı:/g, 'Import failed:')
      .replace(/Kodlanıyor \(([^)]+)\)… kareler bitti, video yazılıyor\./g, 'Encoding ($1)… frames complete, writing video.')
      .replace(/^Ekran (\d+) ekran seçili$/g, '$1 displays selected')
      .replace(/^(\d+) ekran seçili$/g, '$1 displays selected')
      .replace(/^(\d+) ekranda açık$/g, 'Open on $1 displays')
      .replace(/^“(.+)” kaydedildi\.$/g, '"$1" saved.')
      .replace(/^“(.+)” sahneye uygulandı\.$/g, '"$1" applied to the scene.')
      // Studio silme onayı: preset sahnelerde ya da şimdiki görünümde kullanılıyorsa
      .replace(/^“(.+)” kalıcı olarak silinecek\. Bu sahnelerde kullanılıyor: (.+)\. O sahnelerde bu görsel boş kalır\.( Şu anki görünümde de kullanılıyor\.)?$/g,
        (_, name, list, live) => `"${name}" will be permanently deleted. Used in these scenes: ${list}. Those scenes will show nothing in its place.` + (live ? ' It is also in use right now.' : ''))
      .replace(/^“(.+)” kalıcı olarak silinecek\. Şu anki görünümde de kullanılıyor\.$/g, '"$1" will be permanently deleted. It is in use right now.')
      // Studio içe aktarma: derlenmeyen dosya uyarısı ve dönüştürme notları
      .replace(/^İçe aktarıldı(, ama shader derlenmiyor\. Hata editörde gösteriliyor)?\.(?: ([\s\S]+))?$/, (_, broken, note) =>
        'Imported' + (broken ? ', but the shader does not compile. The error is shown in the editor' : '') + '.' + (note ? ' ' + translate(note) : ''))
      .replace(/^Geçersiz renk içeren şablon atlandı: (\d+)$/, 'Presets with invalid colors skipped: $1')
      .replace(/^“(.+)” üzerindeki kaydedilmemiş değişiklikler kaybolacak\.$/g, 'Unsaved changes to "$1" will be lost.')
      .replace(/^“(.+)” kaydedildi, ama shader derlenmiyor\.$/g, '"$1" saved, but the shader does not compile.')
      .replace(/^“(.+)” kalıcı olarak silinecek\.$/g, '"$1" will be permanently deleted.')
      .replace(/^(\d+) preset içe aktarıldı\.$/g, (m, n) => n + ' preset' + (Number(n) === 1 ? '' : 's') + ' imported.')
      .replace(/^Kamera (\d+)$/g, 'Camera $1')
      .replace(/^Parametre (\d+)$/g, 'Parameter $1')
      .replace(/^Satır (\d+): /g, 'Line $1: ')
      .replace(/^Satır (\d+)$/g, 'Row $1')
      .replace(/^Deste · Satır (\d+)$/g, 'Deck · Row $1')
      .replace(/^Deste · (.+)$/g, (m, rest) => `Deck · ${translate(rest)}`)
       .replace(/^(.+) kopyalandı\.$/g, (m, label) => `${translate(label)} copied.`)
      .replace(/^Kaydedilemedi: /g, 'Could not save: ')
      .replace(/^MIDI erişimi reddedildi: /g, 'MIDI access denied: ')
      .replace(/^(\d+) FPS$/g, '$1 FPS')
      .replace(/^Bulunan ekran hızı: (.+)$/g, 'Detected screen refresh rate: $1')
      .replace(/^(.*) \(kopya\)$/, (m, base) => (EN_NORMALIZED[normalize(base)] || base) + ' (copy)')
      .replace(/^(\d+) kayıtlı$/g, '$1 saved')
      .replace(/^(\d+) (sahne|şablon|preset|dilim|[Kk]atman)$/g, (m, n, word) => {
        const w = word.toLowerCase();
        const one = { sahne: 'scene', 'şablon': 'preset', preset: 'preset', dilim: 'slice', katman: 'layer' }[w];
        return n + ' ' + (w === 'katman' ? (Number(n) === 1 ? 'Layer' : 'Layers') : (one + (Number(n) === 1 ? '' : 's')));
      })
      .replace(/^Sahne (\d+)$/g, 'Scene $1')
      .replace(/^Katman (\d+)$/g, 'Layer $1')
      .replace(/^Katman (\d+) · (.+)$/g, (m, n, rest) => `Layer ${n} · ${translate(rest)}`)
      .replace(/^(\d+) preset\(s\) imported\.$/g, (m, n) =>
        n + ' preset' + (Number(n) === 1 ? '' : 's') + ' imported.')
      // Dynamic Lighting kontrol durumu (sayı içerdiği için sözlükle eşleşmez)
      .replace(/Windows (\d+)\/(\d+) aygıt için kontrol verdi/g, 'Windows granted control for $1/$2 device(s)')
      .replace(/Windows arka plan kontrolünü vermedi \((\d+)\/(\d+)\)\. Dynamic Lighting ayarlarında CaYaDev SoundVisualizer uygulamasını listenin en üstüne taşıyın\./g, 'Windows did not grant background control ($1/$2). Move CaYaDev SoundVisualizer to the top of the list in Dynamic Lighting settings.')
      .replace(/^CC (\d+)( · k(\d+))?$/g, (m, cc, _s, ch) => 'CC ' + cc + (ch ? ' · ch' + ch : ''))
      .replace(/^Nota (\d+)( · k(\d+))?$/g, (m, n, _s, ch) => 'Note ' + n + (ch ? ' · ch' + ch : ''))
      // MIDI sinyal çipi: "Nota 60 · kanal 1 → 100" (' · ' ve ' → ' parçalara bölünüp gelir)
      .replace(/^kanal (\d+)$/g, 'channel $1')
      // Yüzde seçenekleri ("%125"): Türkçe yazım yüzdeyi öne koyar
      .replace(/^%(\d+(?:[.,]\d+)?)$/g, '$1%')
      // Sese bağlı efekt kaydırıcısı: "Miktar ← ses"
      .replace(/^(.+) ← ses$/g, (m, label) => `${translate(label)} ← audio`)
      // Resim listesi köşe yuvarlama kaydırıcısı: "Köşe / Oval (Resim adı)"
      .replace(/^Köşe \/ Oval \((.+)\)$/g, (m, name) => `Corner / Oval (${name})`)
      .replace(/^Kayıt çok kısa: kare yazılamadı \((\d+) bayt\)\. En az bir saniye kaydedin\.$/g,
        'Recording too short: no frames were written ($1 bytes). Record at least one second.')
      // MilkDrop yerleşik içe aktarma bildirimi
      .replace(/^(\d+) preset eklendi(?: \((\d+) tanesinde derleme uyarısı var\))?(?: — (\d+) dosya atlandı)?$/g,
        (m, n, bad, skipped) => n + ' preset' + (Number(n) === 1 ? '' : 's') + ' added'
          + (bad ? ' (' + bad + ' with compile warnings)' : '')
          + (skipped ? ' — ' + skipped + ' file' + (Number(skipped) === 1 ? '' : 's') + ' skipped' : ''))
      // MilkDrop denklem tanıları (yazım hatası kutusu)
      .replace(/^derleme: (.+)$/g, (m, rest) => 'compile: ' + translate(rest))
      .replace(/^(\d+) deyim atlandı: (.+)$/g, '$1 statements skipped: $2')
      .replace(/^beklenmeyen '(.*)'( \(satır (\d+)\))?$/g, (m, tok, _l, line) =>
        "unexpected '" + (tok === 'son' ? 'end' : tok === 'dosya sonu' ? 'end of file' : tok) + "'"
          + (line ? ' (line ' + line + ')' : ''))
      .replace(/^'(.*)' bekleniyordu, bulunan '(.*)'$/g, (m, want, got) => `expected '${want}', found '${got === 'son' ? 'end' : got}'`)
      .replace(/^'(.*)' bekleniyordu \(satır (\d+), bulunan '(.*)'\)$/g, (m, want, line, got) =>
        `expected '${want}' (line ${line}, found '${got === 'son' ? 'end' : got}')`)
      .replace(/^'loop' için ',' bekleniyordu \(satır (\d+)\)$/g, "expected ',' for 'loop' (line $1)")
      .replace(/^bilinmeyen fonksiyon '(.*)' \(satır (\d+)\)$/g, "unknown function '$1' (line $2)")
      .replace(/^'(.*)' (\d+) argüman ister, (\d+) verildi(?: \(satır (\d+)\))?$/g, (m, fn, want, got, line) =>
        `'${fn}' takes ${want} argument${Number(want) === 1 ? '' : 's'}, ${got} given` + (line ? ` (line ${line})` : ''))
      // "tanı — hatalı denklem parçası": yalnız tanı kısmı çevrilir, denklem aynen kalır
      .replace(/^((?:beklenmeyen|bilinmeyen) .+?|'.*?' (?:bekleniyordu|\d+ argüman).+?) — (.+)$/g,
        (m, diag, part) => translate(diag) + ' — ' + part)
      .replace(/^(wave|shape) (\d+): (.+)$/g, (m, kind, n, rest) => kind + ' ' + n + ': ' + translate(rest))
      // Çalan parça dinamik metinleri
      .replace(/^([−+-]?[\d.]+) sn$/g, '$1 s')
      .replace(/^(\d+) bölme$/g, '$1 segments')
      .replace(/^Sistemden okunamıyor — (.+)$/, (m, why) => 'Cannot read from system — ' + translate(why))
      .replace(/^Çalan Şarkıyı Alanlara Doldur \((.+)\)$/g, 'Fill Fields with Playing Track ($1)')
      .replace(/^Çalan Şarkıyı Doldur \((.+)\)$/g, 'Fill Playing Track ($1)')
      // MilkDrop list count
      .replace(/^(\d+) presetten ilk (\d+) gösteriliyor; aramayı daraltın\.$/g, 'Showing first $2 of $1 presets; narrow your search.')
      // Metin ve söz satır/format çıktıları
      .replace(/^(\d+) satır$/g, '$1 lines')
      .replace(/^(\d+) satır okundu( \([^)]+\))?$/g, '$1 lines read$2')
      .replace(/^(\d+) satır · (.+)$/g, (m, n, rest) => `${n} lines · ${translate(rest)}`)
      // Vuruş ve tempo
      .replace(/^([\d.]+) vuruş$/g, '$1 beats')
      // Zaman çizelgesi parça ve işaretleri
      .replace(/^Parça (\d+)$/g, 'Track $1')
      .replace(/^İşaret (\d+)$/g, 'Marker $1')
      .replace(/^(\d+) işaret üretildi\.$/g, '$1 markers generated.')
      .replace(/^(\d+) bölüm kopyalandı\.$/g, '$1 chapters copied.')
      // Dışa aktarım ve protokol çıkışları
      .replace(/^(.+) Çıkışı$/g, (m, p) => `${translate(p)} Output`)
      .replace(/^[“"](.+)[”"] silinsin mi\?$/g, (_, name) => `Delete "${translate(name)}"?`)
      .replace(/^[“"](.+)[”"] uygulandı\.$/g, (_, name) => `"${translate(name)}" applied.`)
      .replace(/^[“"](.+)[”"] sahneye uygulandı\.$/g, (_, name) => `"${translate(name)}" applied to scene.`)
      .replace(/^[“"](.+)[”"] kalıcı olarak silinecek\.$/g, (_, name) => `"${translate(name)}" will be permanently deleted.`)
      .replace(/^Bu bir varyasyon presetidir: temel mod [“"](.+)[”"] ve o anki tüm ayarları saklanır\. ?$/g,
        (_, base) => `This is a variation preset: base mode "${translate(base)}" and all current settings are saved.`)
      .replace(/^Başlatılamadı: (.+)$/g, (_, err) => `Could not start: ${translate(err)}`)
      .replace(/^Kayıt başlatılamadı: (.+)$/g, (_, err) => `Could not start recording: ${translate(err)}`)
      .replace(/^Kaydedilemedi: (.+)$/g, (_, err) => `Could not save: ${translate(err)}`)
      .replace(/^Ayarlar dışa aktarılamadı: (.+)$/g, (_, err) => `Could not export settings: ${translate(err)}`)
      .replace(/^Ayarlar içe aktarılamadı: (.+)$/g, (_, err) => `Could not import settings: ${translate(err)}`)
      .replace(/^Panel başlatılamadı: (.+)$/g, (_, err) => `Could not initialize panel: ${translate(err)}`)
      .replace(/^Görüntü kaydedildi: (.+)$/g, 'Image saved: $1')
      .replace(/^Kaydedildi: (.+)$/g, 'Saved: $1')
      .replace(/^Kayıt çok kısa: kare yazılamadı \((.+)\)$/g, 'Recording too short: frame could not be written ($1)')
      .replace(/^(\d+) ekran seçili$/g, '$1 displays selected')
      .replace(/^(\d+) ekranda açık$/g, 'Open on $1 displays')
      .replace(/^(\d+) uyumlu aydınlatma aygıtı bulundu$/g, '$1 compatible lighting device(s) found')
      .replace(/^(\d+) ses aygıtı bulundu$/g, '$1 audio device(s) found')
      .replace(/^(\d+) preset içe aktarıldı\.$/g, '$1 presets imported.')
      .replace(/^Yakalanıyor: (.+)$/g, (m, dev) => `Capturing: ${translate(dev)}`)
      .replace(/^Ses köprüden: (.+)$/g, (m, n) => `Audio from the bridge: ${n === 'köprü' ? 'bridge' : n}`)
      .replace(/^Kodlanıyor \((.+)\)… kareler bitti, video yazılıyor\.$/g, 'Encoding ($1)… frames finished, writing video.')
      .replace(/^Render ediliyor \[(.+)\]… %(\d+)  \((\d+) \/ (\d+) kare\)$/g, 'Rendering [$1]… $2% ($3 / $4 frames)')
      // Dışa aktarımın kalan süresi (#532): "kalan 1:05"
      .replace(/^kalan (\d+(?::\d\d){1,2})$/, '$1 left')
      .replace(/^Tamamlandı \((.+)\) → (.+)$/g, 'Completed ($1) → $2')
      .replace(/^Ses çözümleniyor… %(\d+)  \((\d+) \/ (\d+) kare\)$/g, 'Analysing the audio… $1% ($2 / $3 frames)')
      .replace(/^Tamamlandı \((.+)\)$/g, 'Completed ($1)')
      .replace(/^Şablonum (\d+)$/g, 'My Template $1')
      .replace(/^Portable sürüm yalnızca uygulama odaktayken kontrol eder \((\d+)\/(\d+)\)\.$/g, 'Portable version only controls while app is in focus ($1/$2).')
      ;
  }

  function translateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const next = translate(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    for (const attr of ['title', 'placeholder', 'aria-label', 'label']) {
      if (!node.hasAttribute(attr)) continue;
      const current = node.getAttribute(attr);
      const next = translate(current);
      if (next !== current) node.setAttribute(attr, next);
    }
    for (const child of node.childNodes) translateNode(child);
  }


  const MCP_I18N = {
  "mcp.mode.read.word": {
    "tr": "okuma",
    "en": "read"
  },
  "mcp.mode.apply.word": {
    "tr": "uygula",
    "en": "apply"
  },
  "mcp.mode.write.word": {
    "tr": "yaz",
    "en": "write"
  },
  "mcp.mode.full.word": {
    "tr": "tam",
    "en": "full"
  },
  "mcp.mode.everything.word": {
    "tr": "her şey",
    "en": "everything"
  },
  "mcp.mode.read.label": {
    "tr": "Okuma",
    "en": "Read"
  },
  "mcp.mode.apply.label": {
    "tr": "Uygula",
    "en": "Apply"
  },
  "mcp.mode.write.label": {
    "tr": "Yazma",
    "en": "Write"
  },
  "mcp.mode.full.label": {
    "tr": "Tam",
    "en": "Full"
  },
  "mcp.mode.everything.label": {
    "tr": "Her şey",
    "en": "Everything"
  },
  "mcp.mode.read.hint": {
    "tr": "Her şeyi görür (preset, efekt, ekran, durum) ama hiçbir şeyi değiştirmez.",
    "en": "Sees everything (preset, effects, screens, state) and changes nothing."
  },
  "mcp.mode.apply.hint": {
    "tr": "Var olanı da uygular; oluşturamaz ve düzenleyemez.",
    "en": "Can also apply what already exists, and cannot create or edit."
  },
  "mcp.mode.write.hint": {
    "tr": "Oluşturur ve düzenler (Otomatik VJ dahil); ışık, eşleme, pencere, zaman çizelgesi sarma/durdurma, Spout ve yayın ağı/jetonu kapalı kalır.",
    "en": "Can create and edit, including Auto VJ; lighting, mapping, windows, timeline seek/stop, Spout, and stream LAN/token stay off."
  },
  "mcp.mode.full.hint": {
    "tr": "Işık, eşleme, pencere, zaman çizelgesi, Spout ve yayın dahil normal gösteri kontrolleri; güncelleme kurma ve ses onarımı yok.",
    "en": "Normal show controls, including those live surfaces; no app-update install and no audio repair."
  },
  "mcp.mode.everything.hint": {
    "tr": "Bunların tümü, artı güncelleme, ses onarımı ve jeton döndürme.",
    "en": "All of that, plus updates, audio repair, and token rotation."
  },
  "mcp.mode.read.unlocks": {
    "tr": "Her şeyi görür (preset, efekt, ekran, durum) ama hiçbir şeyi değiştirmez.",
    "en": "Sees everything (preset, effects, screens, state) and changes nothing."
  },
  "mcp.mode.apply.unlocks": {
    "tr": "Var olanı da uygular; oluşturamaz ve düzenleyemez.",
    "en": "Can also apply what already exists, and cannot create or edit."
  },
  "mcp.mode.write.unlocks": {
    "tr": "Oluşturur ve düzenler (Otomatik VJ dahil); ışık, eşleme, pencere, zaman çizelgesi sarma/durdurma, Spout ve yayın ağı/jetonu kapalı kalır.",
    "en": "Can create and edit, including Auto VJ; lighting, mapping, windows, timeline seek/stop, Spout, and stream LAN/token stay off."
  },
  "mcp.mode.full.unlocks": {
    "tr": "Işık, eşleme, pencere, zaman çizelgesi, Spout ve yayın dahil normal gösteri kontrolleri; güncelleme kurma ve ses onarımı yok.",
    "en": "Normal show controls, including those live surfaces; no app-update install and no audio repair."
  },
  "mcp.mode.everything.unlocks": {
    "tr": "Bunların tümü, artı güncelleme, ses onarımı ve jeton döndürme.",
    "en": "All of that, plus updates, audio repair, and token rotation."
  },
  "mcp.err.mode": {
    "tr": "Bu iş için MCP modu «{mode}» gerekir. Modu sen değiştirme. Yönetici panelini tıklama. Kullanıcıya söyle ve dur.",
    "en": "This needs MCP mode «{mode}». Do not change the mode yourself. Do not click the admin UI. Tell the user and stop."
  },
  "mcp.err.disabled": {
    "tr": "MCP kapalı. Bu iş için MCP modu «{mode}» gerekir. Modu sen değiştirme. Yönetici panelini tıklama. Kullanıcıya söyle ve dur.",
    "en": "MCP is off. This needs MCP mode «{mode}». Do not change the mode yourself. Do not click the admin UI. Tell the user and stop."
  },
  "mcp.err.mcp": {
    "tr": "MCP izinlerini sen değiştiremezsin. Modu sen değiştirme. Yönetici panelini tıklama. Kullanıcıya söyle ve dur.",
    "en": "You cannot change MCP permissions. Do not change the mode yourself. Do not click the admin UI. Tell the user and stop."
  },
  "mcp.err.token": {
    "tr": "Jeton döndürmek Her şey kipini ister. sv_rotate_stream_token kullanın.",
    "en": "Rotating a token needs Everything. Use sv_rotate_stream_token."
  },
  "mcp.err.unavailable": {
    "tr": "Bu işlem bu süreçte yok.",
    "en": "This action is not available in this process."
  },
  "mcp.perm.read": {
    "tr": "İzin: MCP açıkken okuma.",
    "en": "Permission: read while MCP is on."
  },
  "mcp.perm.routed": {
    "tr": "İzin: yola göre, kip merdivenine bağlı.",
    "en": "Permission: depends on the path and the mode ladder."
  },
  "mcp.perm.needs": {
    "tr": "İzin: {mode} veya üstü.",
    "en": "Permission: {mode} or higher."
  },
  "mcp.perm.handsOff": {
    "tr": "Modu sen değiştirme. Yönetici panelini tıklama. Gerekli kipin adını kullanıcıya söyle ve dur.",
    "en": "Do not change the mode yourself. Do not click the admin UI. Tell the user the minimum mode name and stop."
  },
  "mcp.card.note": {
    "tr": "Beş kip birikir. Anahtar kapalıyken ajan hiçbir şey yapamaz. Açılınca varsayılan kip okumadır. Her şey tek tık ve varsayılan seçili değildir.",
    "en": "Five modes stack. While the master switch is off the agent can do nothing. When it is on, the default mode is read. Everything is one click and is not selected by default."
  },
  "mcp.card.off": {
    "tr": "MCP kapalı.",
    "en": "MCP is off."
  },
  "mcp.card.listening": {
    "tr": "stdio dinleniyor.",
    "en": "Listening on stdio."
  },
  "mcp.card.starting": {
    "tr": "MCP açılıyor…",
    "en": "MCP is starting…"
  },
  "mcp.profile.compact": {
    "tr": "Kısa araç listesi (küçük yerel modeller için)",
    "en": "Compact tool list (for small local models)"
  },
  "mcp.profile.hint": {
    "tr": "Yalnız temel okuma ve sık düzenleme araçlarını kısa açıklamalarla listeler. Diğer araçlar adıyla çağrılabilir.",
    "en": "Lists only core read and common edit tools with short descriptions. Other tools can still be called by name."
  },
  "mcp.http.toggle": {
    "tr": "HTTP API (REST, OpenAPI)",
    "en": "HTTP API (REST, OpenAPI)"
  },
  "mcp.http.hint": {
    "tr": "Aynı araçları /api/v1 altında düz HTTP ile açar. Yalnız bu bilgisayardan (127.0.0.1) erişilir, MCP jetonu ve seçili izin kipi geçerlidir. Jeton MCP her açıldığında değişir.",
    "en": "Exposes the same tools as plain HTTP under /api/v1. Reachable only from this computer (127.0.0.1); the MCP token and the selected permission mode apply. The token changes each time MCP starts."
  },
  "mcp.http.copyUrl": {
    "tr": "OpenAPI adresini kopyala",
    "en": "Copy OpenAPI URL"
  },
  "mcp.http.copyToken": {
    "tr": "Jetonu kopyala",
    "en": "Copy token"
  },
  "mcp.card.setup": {
    "tr": "Kurulum",
    "en": "Setup"
  },
  "mcp.card.copy": {
    "tr": "Kopyala",
    "en": "Copy"
  },
  "mcp.card.copied": {
    "tr": "Kopyalandı.",
    "en": "Copied."
  },
  "mcp.card.copyFail": {
    "tr": "Kopyalanamadı.",
    "en": "Could not copy."
  },
  "mcp.card.close": {
    "tr": "Kapat",
    "en": "Close"
  },
  "mcp.card.master": {
    "tr": "MCP",
    "en": "MCP"
  },
  "mcp.setup.note": {
    "tr": "Hepsi aynı stdio sunucusuna bağlanır. Ağ portu yalnız 127.0.0.1. Ollama ayrı bir protokol değildir.",
    "en": "They all connect to the same stdio server. The network port is only 127.0.0.1. Ollama is not a separate protocol."
  },
  "mcp.setup.title": {
    "tr": "MCP kurulumu",
    "en": "MCP setup"
  },
  "mcp.setup.keepOpen": {
    "tr": "MCP açıkken bu uygulamayı açık tutun.",
    "en": "Keep this app open while MCP is enabled."
  },
  "mcp.setup.claude.file": {
    "tr": "Windows’ta %APPDATA%\\Claude\\claude_desktop_config.json dosyasına mcpServers bloğunu ekleyin.",
    "en": "Add the mcpServers block to %APPDATA%\\Claude\\claude_desktop_config.json on Windows."
  },
  "mcp.setup.claude.restart": {
    "tr": "Claude Desktop’u tamamen kapatıp yeniden açın.",
    "en": "Quit Claude Desktop completely and open it again."
  },
  "mcp.setup.codex.file": {
    "tr": "Tablo %USERPROFILE%\\.codex\\config.toml dosyasına eklenir. codex mcp add de aynı yere yazar.",
    "en": "The table goes in %USERPROFILE%\\.codex\\config.toml. codex mcp add writes there too."
  },
  "mcp.setup.codex.session": {
    "tr": "Yeni bir Codex oturumu açın.",
    "en": "Open a new Codex session."
  },
  "mcp.setup.cursor.file": {
    "tr": "Proje için .cursor/mcp.json, genel için %USERPROFILE%\\.cursor\\mcp.json kullanın.",
    "en": "Use .cursor/mcp.json for this project, or %USERPROFILE%\\.cursor\\mcp.json for every project."
  },
  "mcp.setup.cursor.reload": {
    "tr": "Cursor MCP listesini yenileyin.",
    "en": "Reload the Cursor MCP list."
  },
  "mcp.setup.grok.none": {
    "tr": "Grok için yayınlanmış tek bir MCP ayar dosyası yok.",
    "en": "Grok does not publish one MCP settings file path."
  },
  "mcp.setup.grok.stdio": {
    "tr": "Stdio kabul eden istemcide aşağıdaki komutu kullanın.",
    "en": "If the client accepts stdio MCP, use the command below."
  },
  "mcp.setup.grok.paste": {
    "tr": "mcpServers JSON’unu o istemcinin MCP listesine yapıştırın.",
    "en": "Paste the mcpServers JSON into that client's MCP list."
  },
  "mcp.setup.grokbot.none": {
    "tr": "Grok Bot yerel bir mcp.json yolu yayınlamıyor.",
    "en": "Grok Bot does not publish a local mcp.json path."
  },
  "mcp.setup.grokbot.add": {
    "tr": "Aynı stdio komutunu MCP sunucusu olarak ekleyin.",
    "en": "Add the same stdio command as an MCP server."
  },
  "mcp.setup.grokbot.block": {
    "tr": "Aşağıdaki mcpServers bloğu geçerlidir. Ayrı bir protokol yok.",
    "en": "The mcpServers block below is the one to use. There is no separate protocol."
  },
  "mcp.setup.ollama.same": {
    "tr": "Ollama ayrı bir MCP protokolü değildir. Ücretsiz yerel model, aynı MCP sunucusuna bağlanan bir istemcidir.",
    "en": "Ollama is not a separate MCP protocol. The free local-model path is a client that connects to this same MCP server."
  },
  "mcp.setup.ollama.install": {
    "tr": "Ollama’yı kurun, bir model çekin ve yerelde ollama serve çalışsın.",
    "en": "Install Ollama, pull a model, and run ollama serve locally."
  },
  "mcp.setup.ollama.point": {
    "tr": "MCP konuşan istemcide modeli Ollama’ya yöneltin ve bu stdio sunucusunu ekleyin.",
    "en": "In an MCP-capable client, point the model at Ollama and add this stdio server."
  },
  "mcp.setup.ollama.block": {
    "tr": "Aşağıdaki blok bu sunucudur.",
    "en": "The block below is this server."
  },
  "mcp.tool.sv_get_state": {
    "tr": "Gösteri durumunu okur: sahne, katmanlar, efektler, karartma, izinler ve ses. Salt okunur.",
    "en": "Read show state: scene, layers, effects, blackout, permissions, and audio. Read-only."
  },
  "mcp.tool.sv_get_visual_state": {
    "tr": "Canlı görsel durumu okur: katman konumları, ayarlar, katman efektleri, genel efektler, etkin sahne. Salt okunur.",
    "en": "Read live visual state: layer positions, settings, per-layer effects, global effects, active scene. Read-only."
  },
  "mcp.tool.sv_get_preview": {
    "tr": "Görsel durumu ve açık bir pencere varsa canlı tuvalin küçük JPEG görüntüsünü okur. Salt okunur. Düzenlemeler arasında kullanın.",
    "en": "Read visual state plus a small JPEG of the live canvas when a window is open. Read-only. Use it between edits."
  },
  "mcp.tool.sv_get_audio": {
    "tr": "BPM ile seviye, bas, orta ve tiz değerlerini okur. Salt okunur.",
    "en": "Read BPM and level/bass/mid/treble. Read-only."
  },
  "mcp.tool.sv_get_now_playing": {
    "tr": "Çalan parçayı okur. Kapak görseli yalnızca includeArtwork: true ile gelir. Salt okunur.",
    "en": "Read the current track. Cover art only with includeArtwork: true. Read-only."
  },
  "mcp.tool.sv_list_scenes": {
    "tr": "Kayıtlı sahneleri listeler. Salt okunur.",
    "en": "List saved scenes. Read-only."
  },
  "mcp.tool.sv_get_scene": {
    "tr": "Kayıtlı bir sahneyi okur. Salt okunur.",
    "en": "Read one saved scene. Read-only."
  },
  "mcp.tool.sv_list_layers": {
    "tr": "Katmanları konum, ayar ve efektleriyle listeler. Salt okunur.",
    "en": "List layers with position, settings, and effects. Read-only."
  },
  "mcp.tool.sv_get_layer": {
    "tr": "Bir katmanı okur. Salt okunur.",
    "en": "Read one layer. Read-only."
  },
  "mcp.tool.sv_list_effects": {
    "tr": "Genel ve katman efektlerini ve hazır tür kataloğunu listeler. Salt okunur.",
    "en": "List global and per-layer effects plus the built-in type catalog. Read-only."
  },
  "mcp.tool.sv_list_modes": {
    "tr": "Bütün görselleştirici ve arkaplan mod kimliklerini, katman türlerini ve karışım kiplerini listeler. Salt okunur.",
    "en": "List every visualizer and background mode id, the layer kinds and blend modes. Read-only."
  },
  "mcp.tool.sv_list_presets": {
    "tr": "Kitaplık presetlerini ve kullanıcı renk presetlerini listeler. Salt okunur.",
    "en": "List library presets and user color presets. Read-only."
  },
  "mcp.tool.sv_list_displays": {
    "tr": "Ekranları listeler. Salt okunur.",
    "en": "List displays. Read-only."
  },
  "mcp.tool.sv_get_output_status": {
    "tr": "Görselleştirici ve yayın durumunu okur. Salt okunur. Yayın jetonları dahil değildir.",
    "en": "Read visualizer and stream status. Read-only. Stream tokens are not included."
  },
  "mcp.tool.sv_get_config": {
    "tr": "Yapılandırmayı veya noktalı bir yolu okur. Yayın jetonları gizlenir. Salt okunur.",
    "en": "Read config or one dotted path. Stream tokens are redacted. Read-only."
  },
  "mcp.tool.sv_list_permissions": {
    "tr": "Geçerli MCP kipini ve bir aracın en düşük kipini bildirir. Modu sen değiştirme. Yönetici panelini tıklama. Kullanıcıya söyle ve dur.",
    "en": "Report the current MCP mode and the minimum mode a tool needs. Do not change the mode yourself. Do not click the admin UI. Tell the user and stop."
  },
  "mcp.tool.sv_get_timeline": {
    "tr": "Zaman çizelgesi verisini okur. Salt okunur.",
    "en": "Read timeline data. Read-only."
  },
  "mcp.tool.sv_get_clipdeck": {
    "tr": "Klip destesi yuvalarını okur. Salt okunur.",
    "en": "Read clip deck slots. Read-only."
  },
  "mcp.tool.sv_get_autovj": {
    "tr": "Otomatik VJ ayarlarını okur. Salt okunur.",
    "en": "Read Auto VJ settings. Read-only."
  },
  "mcp.tool.sv_apply_scene": {
    "tr": "Var olan bir sahneye kimlik veya adla geçer. Sahne içeriğini oluşturmaz veya düzenlemez.",
    "en": "Switch to an existing scene by id or name. Does not create or edit scene contents."
  },
  "mcp.tool.sv_set_visualizer_type": {
    "tr": "Bir görselleştirici katmanını var olan bir kip kimliğine alır. Katmanı layerId seçer; birden çok görselleştirici katmanı varken layerId gerekir. Türü uymayan ya da kilitli katmanda hiçbir şey değişmez, açık bir hata döner.",
    "en": "Switch a visualizer layer to an existing mode id. layerId picks the layer and is required when there are several visualizer layers. A layer of the wrong kind or a locked layer is left unchanged and a clear error is returned."
  },
  "mcp.tool.sv_set_background_type": {
    "tr": "Bir arkaplan katmanını var olan bir kip kimliğine alır. Katmanı layerId seçer; birden çok arkaplan katmanı varken layerId gerekir. Türü uymayan ya da kilitli katmanda hiçbir şey değişmez, açık bir hata döner.",
    "en": "Switch a background layer to an existing mode id. layerId picks the layer and is required when there are several background layers. A layer of the wrong kind or a locked layer is left unchanged and a clear error is returned."
  },
  "mcp.tool.sv_set_layer_enabled": {
    "tr": "Var olan bir katmanı gösterir veya gizler ve katman yığınını açar. Katman içeriğini değiştirmez.",
    "en": "Show or hide an existing layer and turn the layer stack on. Does not change layer contents."
  },
  "mcp.tool.sv_set_crossfade": {
    "tr": "Var olan A/B geçiş sürgüsünü oynatır (0 ile 1 arası).",
    "en": "Move the existing A/B crossfader (0..1)."
  },
  "mcp.tool.sv_apply_template": {
    "tr": "Var olan yerleşik bir şablonu kimliğiyle uygular.",
    "en": "Apply an existing built-in template by id."
  },
  "mcp.tool.sv_timeline_inspect": {
    "tr": "Zaman çizelgesinin tüm modelini okur: her parça, klip, otomasyon anahtarı ve işaret (kırpılmadan), tempo, döngü, yakalama ve çizelge bankası. \"at\" (saniye) verilirse o anda çalan klipleri ve otomasyon değerlerini de bildirir. Salt okunur.",
    "en": "Read the whole timeline model: every track, clip, automation key and marker (no truncation), tempo, loop, snap and the timeline bank. With \"at\" (seconds) also reports the clips playing and the automation values at that time. Read-only."
  },
  "mcp.tool.sv_timeline_edit_track": {
    "tr": "Zaman çizelgesine parça ekler, parçayı günceller, kaldırır ya da taşır. Klip parçaları klip taşır; otomasyon parçaları tek bir sayısal hedefi anahtarlarla sürer (sv_timeline_set_keys). Kilitli parçada yalnız kilit açılabilir.",
    "en": "Add, update, remove or move a timeline track. Clip tracks hold clips; automation tracks drive one numeric target with keys (sv_timeline_set_keys). Locked tracks only accept unlocking."
  },
  "mcp.tool.sv_timeline_edit_clip": {
    "tr": "Bir klip parçasına klip ekler, klibi günceller, kaldırır ya da böler. Süreler saniye. Sahne klibi var olan bir sahne kimliğine bağlanmalı. Kilitli parça değişmez.",
    "en": "Add, update, remove or split a clip on a timeline clip track. Times are seconds. Scene clips must reference an existing scene id. Locked tracks are not changed."
  },
  "mcp.tool.sv_timeline_set_keys": {
    "tr": "Bir otomasyon parçasının anahtarlarını değiştirir. Her anahtar {t: saniye, v: parça aralığının 0..1'i, curve}. Temizlemek için boş liste verin.",
    "en": "Replace the keys of an automation track. Each key is {t: seconds, v: 0..1 of the track range, curve}. Pass an empty list to clear."
  },
  "mcp.tool.sv_timeline_edit_marker": {
    "tr": "Zaman çizelgesine işaret ekler, işareti günceller ya da kaldırır. İşaretler dışa aktarımda bölüm olur.",
    "en": "Add, update or remove a timeline marker (cue). Markers also become export chapters."
  },
  "mcp.tool.sv_timeline_set_options": {
    "tr": "Çizelge seçeneklerini ayarlar: tempo (baştaki BPM ve ölçü vuruşu ya da tam tempo haritası), döngü aralığı, yakalama, kare hızı, \"Timeline kullan\" (çıkış çizelgeyi izler) ve çizelgenin açık/kapalı anahtarı. Yalnız verilen alanlar değişir.",
    "en": "Set timeline options: tempo (bpm and beats per bar at the start, or a full tempo map), loop range, snap, fps, \"Use Timeline\" (the output follows the timeline) and the timeline on/off switch. Only the given fields change."
  },
  "mcp.tool.sv_timeline_bank": {
    "tr": "Çizelge bankasını (çizelgenin üstündeki sekmeler) yönetir: çizelgeye geçer, ekler, yeniden adlandırır, kaldırır, açar/kapatır ya da taşır.",
    "en": "Manage the timeline bank (the tabs above the timeline): switch to, add, rename, remove, enable/disable or move a timeline."
  },
  "mcp.tool.sv_timeline_transport": {
    "tr": "Var olan zaman çizelgesini yönetici taşımasıyla oynatır, duraklatır, durdurur veya sarar.",
    "en": "Play, pause, stop, or seek the existing timeline via the admin transport."
  },
  "mcp.tool.sv_trigger_clip": {
    "tr": "Var olan bir klip destesi yuvasını ateşler. Izgarayı düzenlemez.",
    "en": "Fire an existing clip-deck slot. Does not edit the grid."
  },
  "mcp.tool.sv_stop_clips": {
    "tr": "Klip destesindeki bütün çalan yuvaları durdurur. Izgarayı düzenlemez.",
    "en": "Stop every playing clip-deck slot. Does not edit the grid."
  },
  "mcp.tool.sv_set_autovj": {
    "tr": "Otomatik VJ'yi açar veya kapatır ve var olan sahne, kip veya paletlerde nasıl ilerleyeceğini seçer.",
    "en": "Turn Auto VJ on or off and choose how it walks existing scenes, modes, or palettes."
  },
  "mcp.tool.sv_create_scene": {
    "tr": "Geçerli görsellerden bir sahne oluşturur. Yazarlık.",
    "en": "Create a scene from the current visuals. Authoring."
  },
  "mcp.tool.sv_update_scene": {
    "tr": "Var olan bir sahnenin üzerine geçerli görselleri yazar. Yazarlık.",
    "en": "Overwrite an existing scene with the current visuals. Authoring."
  },
  "mcp.tool.sv_rename_scene": {
    "tr": "Bir sahneyi yeniden adlandırır. Sahne id ya da şimdiki adıyla (name) bulunur, yeni ad newName. Eski id + name biçimi de çalışır. Yazarlık.",
    "en": "Rename a scene. Find it by id or by its current name, give the new name as newName. The old form id + name still works. Authoring."
  },
  "mcp.tool.sv_delete_scene": {
    "tr": "Bir sahneyi siler. Yazarlık.",
    "en": "Delete a scene. Authoring."
  },
  "mcp.tool.sv_add_layer": {
    "tr": "Bir katman ekler ve katman yığınını açar. milkdrop türü presetiyle hazır bir MilkDrop katmanı ekler (presetId ya da yerleşik varsayılan). Yazarlık.",
    "en": "Add a layer and turn the layer stack on. type milkdrop adds a ready MilkDrop layer with a preset (presetId or a built-in default). Authoring."
  },
  "mcp.tool.sv_update_layer": {
    "tr": "Katmanın adını, türünü, opaklığını, karışımını, dönüşümünü veya ayarlarını değiştirir. Efekt eklemez. Yazarlık.",
    "en": "Change layer name, type, opacity, blend, transform, or settings. Does not add effects. Authoring."
  },
  "mcp.tool.sv_set_layer_position": {
    "tr": "Katmanın x, y, ölçek ve dönüşünü ayarlar. Yazarlık.",
    "en": "Set layer x, y, scale, and rotate. Authoring."
  },
  "mcp.tool.sv_set_layer_settings": {
    "tr": "Var olan bir katmanın ayarlarını birleştirir. Efektler için değil: sv_add_layer_effect / sv_set_layer_effect_param. Yazarlık.",
    "en": "Merge settings on an existing layer. Not for effects: use sv_add_layer_effect / sv_set_layer_effect_param. Authoring."
  },
  "mcp.tool.sv_remove_layer": {
    "tr": "Bir katmanı kaldırır. Yazarlık.",
    "en": "Remove a layer. Authoring."
  },
  "mcp.tool.sv_duplicate_layer": {
    "tr": "Bir katmanı yeni kimlikle hemen üstüne çoğaltır (paneldeki Çoğalt düğmesi gibi). Kilitli katman da kopyalanabilir; kopya kilidi korur. Yazarlık.",
    "en": "Duplicate a layer right above it with a new id (like the panel Duplicate button). Locked layers can be copied; the copy keeps the lock. Authoring."
  },
  "mcp.tool.sv_lyrics_library": {
    "tr": "Söz kütüphanesini okur (yalnız Windows): list, search (query ad, sanatçı ve başlıkta aranır) ya da get (id, metni döndürür). Yalnız okuma.",
    "en": "Read the lyrics library (Windows only): action list, search (query matches name, artist, title) or get (id, returns the text). Read-only."
  },
  "mcp.tool.sv_reorder_layers": {
    "tr": "Katmanları kimlik listesine göre sıralar. Yazarlık.",
    "en": "Reorder layers by id list. Authoring."
  },
  "mcp.tool.sv_set_text": {
    "tr": "Yazı katmanını düzenler. Söz veya çalan parça kaynağı da buna dahildir. Yazarlık.",
    "en": "Edit the text overlay, including a lyrics or now-playing source. Authoring."
  },
  "mcp.tool.sv_set_logo": {
    "tr": "Logo ayarlarını düzenler. Yazarlık.",
    "en": "Edit logo settings. Authoring."
  },
  "mcp.tool.sv_set_media": {
    "tr": "Medya katmanı ayarlarını düzenler. Yazarlık.",
    "en": "Edit media-layer settings. Authoring."
  },
  "mcp.tool.sv_set_geometry": {
    "tr": "Geometri ayarlarını düzenler. Yazarlık.",
    "en": "Edit geometry settings. Authoring."
  },
  "mcp.tool.sv_set_effect_enabled": {
    "tr": "GLOBAL: Genel zincirdeki (postfx) bir efekti açar veya kapatır. Katman efekti için sv_set_layer_effect_enabled; ikisini de sv_list_effects listeler.",
    "en": "GLOBAL: Turn an effect on the global chain (postfx) on or off. For a layer effect use sv_set_layer_effect_enabled; sv_list_effects lists both."
  },
  "mcp.tool.sv_set_effect_param": {
    "tr": "GLOBAL: Genel zincirdeki (postfx) bir efektin parametrelerini değiştirir. Katman efekti için sv_set_layer_effect_param; ikisini de sv_list_effects listeler.",
    "en": "GLOBAL: Change parameters of an effect on the global chain (postfx). For a layer effect use sv_set_layer_effect_param; sv_list_effects lists both."
  },
  "mcp.tool.sv_set_layer_effect_enabled": {
    "tr": "LAYER: Bir katmanın zincirindeki (layers[n].postfx) efekti açar veya kapatır. Genel efekt için sv_set_effect_enabled; ikisini de sv_list_effects listeler.",
    "en": "LAYER: Turn an effect on a layer's chain (layers[n].postfx) on or off. For a global effect use sv_set_effect_enabled; sv_list_effects lists both."
  },
  "mcp.tool.sv_set_layer_effect_param": {
    "tr": "LAYER: Bir katmanın zincirindeki (layers[n].postfx) efektin parametrelerini değiştirir. Genel efekt için sv_set_effect_param; ikisini de sv_list_effects listeler.",
    "en": "LAYER: Change parameters of an effect on a layer's chain (layers[n].postfx). For a global effect use sv_set_effect_param; sv_list_effects lists both."
  },
  "mcp.tool.sv_set_modulation_enabled": {
    "tr": "Yolları düzenlemeden modülasyon matrisini açar veya kapatır.",
    "en": "Turn the modulation matrix on or off without editing routes."
  },
  "mcp.tool.sv_set_macro": {
    "tr": "Var olan bir makro sürgüsünü ayarlar.",
    "en": "Set an existing macro fader."
  },
  "mcp.tool.sv_add_effect": {
    "tr": "GLOBAL: Genel zincire (postfx) efekt ekler; tüm çıkışa uygulanır. Tek katman için sv_add_layer_effect. Yazarlık.",
    "en": "GLOBAL: Add an effect to the global chain (postfx), applied to the whole output. For one layer use sv_add_layer_effect. Authoring."
  },
  "mcp.tool.sv_remove_effect": {
    "tr": "GLOBAL: Genel zincirden (postfx) efekt kaldırır. Katman efekti için sv_remove_layer_effect. Yazarlık.",
    "en": "GLOBAL: Remove an effect from the global chain (postfx). For a layer effect use sv_remove_layer_effect. Authoring."
  },
  "mcp.tool.sv_add_layer_effect": {
    "tr": "LAYER: Tek bir katmanın kendi zincirine (layers[n].postfx) efekt ekler. Tüm çıkış için sv_add_effect. Yazarlık.",
    "en": "LAYER: Add an effect to one layer's own chain (layers[n].postfx). For the whole output use sv_add_effect. Authoring."
  },
  "mcp.tool.sv_remove_layer_effect": {
    "tr": "LAYER: Bir katmanın zincirinden (layers[n].postfx) efekt kaldırır. Genel efekt için sv_remove_effect. Yazarlık.",
    "en": "LAYER: Remove an effect from a layer's chain (layers[n].postfx). For a global effect use sv_remove_effect. Authoring."
  },
  "mcp.tool.sv_add_modulation_route": {
    "tr": "Bir modülasyon yolu ekler. Yazarlık.",
    "en": "Add a modulation route. Authoring."
  },
  "mcp.tool.sv_remove_modulation_route": {
    "tr": "Bir modülasyon yolunu kaldırır. Yazarlık.",
    "en": "Remove a modulation route. Authoring."
  },
  "mcp.tool.sv_load_preset": {
    "tr": "Var olan bir MilkDrop kitaplık presetini yükler. layerId yoksa ortak MilkDrop seçimi olur; layerId tek bir MilkDrop katmanını hedefler, başka türden ya da kilitli katmanı reddeder. Yeni bir preset dosyası yazmaz.",
    "en": "Load an existing MilkDrop library preset. Without layerId it becomes the shared MilkDrop pick; layerId targets one MilkDrop layer and refuses other or locked layers. Does not write a new preset file."
  },
  "mcp.tool.sv_apply_color_preset": {
    "tr": "Var olan bir kullanıcı veya yerleşik renk presetini uygular. Yenisini oluşturmaz.",
    "en": "Apply an existing user or built-in color preset. Does not create one."
  },
  "mcp.tool.sv_set_milkdrop_cycle": {
    "tr": "Var olan MilkDrop kitaplığının nasıl ilerleyeceğini değiştirir. Preset kaynağı yazmaz.",
    "en": "Change how the existing MilkDrop library advances. Does not write preset source."
  },
  "mcp.tool.sv_save_preset": {
    "tr": "Uygulama preset deposuna bir preset dosyası yazar. Yazarlık.",
    "en": "Write a preset file in the app preset store. Authoring."
  },
  "mcp.tool.sv_delete_preset": {
    "tr": "Bir preset dosyasını siler. Yazarlık.",
    "en": "Delete a preset file. Authoring."
  },
  "mcp.tool.sv_set_milkdrop_source": {
    "tr": "MilkDrop kaynağını canlı yapılandırmaya yazar. Yazarlık. Var olan bir kimliği yüklemek sv_load_preset aracıdır.",
    "en": "Write MilkDrop source into the live config. Authoring. Loading an existing id is sv_load_preset."
  },
  "mcp.tool.sv_create_color_preset": {
    "tr": "Bir kullanıcı renk preseti kaydeder. Yazarlık.",
    "en": "Save a user color preset. Authoring."
  },
  "mcp.tool.sv_delete_color_preset": {
    "tr": "Bir kullanıcı renk presetini siler. Yazarlık.",
    "en": "Delete a user color preset. Authoring."
  },
  "mcp.tool.sv_open_output": {
    "tr": "Görselleştiriciyi seçilen ekranlarda açar.",
    "en": "Open the visualizer on the selected displays."
  },
  "mcp.tool.sv_close_output": {
    "tr": "Görselleştirici pencerelerini kapatır.",
    "en": "Close visualizer windows."
  },
  "mcp.tool.sv_set_displays": {
    "tr": "Ekranları açmadan seçer.",
    "en": "Choose displays without opening them."
  },
  "mcp.tool.sv_set_stream": {
    "tr": "OBS ve web yayın ayarlarını değiştirir. Jeton alanları burada yok sayılır.",
    "en": "Change OBS/web stream settings. Token fields are ignored here."
  },
  "mcp.tool.sv_set_texture_share": {
    "tr": "Spout veya Syphon ayarlarını değiştirir.",
    "en": "Change Spout/Syphon settings."
  },
  "mcp.tool.sv_set_aspect": {
    "tr": "En-boy ayarlarını değiştirir.",
    "en": "Change aspect settings."
  },
  "mcp.tool.sv_set_floating": {
    "tr": "Yüzen pencere tercihlerini değiştirir.",
    "en": "Change floating window preferences."
  },
  "mcp.tool.sv_set_floating_open": {
    "tr": "Yüzen pencereyi (PiP) açar veya kapatır. Ekran menüsündeki anahtarla aynı pencere. Saydamlık ve tıklama geçişini değiştirmez.",
    "en": "Open or close the floating PiP window. Same window as the display-menu switch. Does not change opacity or click-through."
  },
  "mcp.tool.sv_set_power": {
    "tr": "Kare hızı sınırını, çizim ölçeğini, ekranın uyanık kalıp kalmayacağını (keepAwake) ve videonun donanımla çözülüp çözülmeyeceğini (hwVideoDecode, yeniden başlatınca) değiştirir.",
    "en": "Change fps cap, render scale, whether the display stays awake (keepAwake) and whether video is decoded in hardware (hwVideoDecode, applies after a restart)."
  },
  "mcp.tool.sv_set_lighting": {
    "tr": "Windows Dinamik Aydınlatma ayarlarını değiştirir.",
    "en": "Change Windows Dynamic Lighting settings."
  },
  "mcp.tool.sv_set_openrgb": {
    "tr": "OpenRGB ayarlarını değiştirir.",
    "en": "Change OpenRGB settings."
  },
  "mcp.tool.sv_set_artnet": {
    "tr": "Art-Net ve DMX ayarlarını değiştirir.",
    "en": "Change Art-Net/DMX settings."
  },
  "mcp.tool.sv_set_window_mode": {
    "tr": "Saydam arkaplanı ve görev çubuğunu örtme ayarını değiştirir.",
    "en": "Set transparent background and taskbar cover."
  },
  "mcp.tool.sv_start_export": {
    "tr": "Çevrimdışı video dışa aktarmayı başlatır. outputPath gerekir; audioFrom timeline (çizelgedeki ses kliplerinin karışımı) değilse audioPath da gerekir. format kabı ve kodeki seçer; outputPath o biçimin uzantısıyla bitmeli. Kare dizisi, outputPath adıyla açılan yeni bir klasöre yazılır.",
    "en": "Start an offline video export. Requires outputPath, plus audioPath unless audioFrom is timeline (a mixdown of the timeline audio clips). format picks the container and codec; outputPath must end with the extension of that format. A frame sequence writes into a new folder named after outputPath."
  },
  "mcp.tool.sv_export_analysis": {
    "tr": "Bir ses dosyasının analizini video çizmeden yazar: <ad>.json ve .csv (kare başına bir satır: bantlar, serbest bantlar, gürlük, tını, nota sınıfları, akor, tonalite, BPM, vuruşlar) ve <ad>.mid (vuruşlar, kick/snare/hi-hat, akorlar). Bir dışa aktarma işi olarak çalışır; sv_cancel_export durdurur.",
    "en": "Write the audio analysis of a file without rendering video: <name>.json and .csv (one row per frame: bands, custom bands, loudness, timbre, pitch classes, chord, key, BPM, beats) and <name>.mid (beats, kick/snare/hat, chords). Runs as an export job; sv_cancel_export stops it."
  },
  "mcp.tool.sv_cancel_export": {
    "tr": "Süren çevrimdışı dışa aktarmayı iptal eder.",
    "en": "Cancel the running offline export."
  },
  "mcp.tool.sv_export_json": {
    "tr": "Sahneleri veya tüm yapılandırma JSON dosyasını verilen yola yazar. Kayıt penceresi açmaz. Yayın jetonları yazılmaz; var olan dosyanın üstüne yalnız overwrite:true ile yazar.",
    "en": "Write scenes or full config JSON to an explicit path. No save dialog. Stream tokens are not written; an existing file is replaced only with overwrite:true."
  },
  "mcp.tool.sv_save_snapshot": {
    "tr": "Canlı tuvali bir dosyaya yakalar. Kaydetmeden önizleme için sv_get_preview kullanılır.",
    "en": "Capture the live canvas to a file. Reading a preview without saving is sv_get_preview."
  },
  "mcp.tool.sv_record_start": {
    "tr": "Yönetici panelindeki canlı kaydı başlatır.",
    "en": "Start the admin live recorder."
  },
  "mcp.tool.sv_record_stop": {
    "tr": "Canlı kaydı durdurur. Uygulama ardından Kayıt kartındaki gibi kayıt yerini sorar.",
    "en": "Stop the live recorder. The app then asks where to save, same as the Record card."
  },
  "mcp.tool.sv_set_blackout": {
    "tr": "Gösteriyi karartır veya geri açar. state on, off veya toggle olabilir. Sahne verisi durur.",
    "en": "Black out or restore the show. state is on, off, or toggle. Scene data stays intact."
  },
  "mcp.tool.sv_preview_take": {
    "tr": "Yalnız önizleme kipinde: hazırlanan taslağı çıkışlara gönderir. mode fade (varsayılan), cut veya scene (taslağın kendi geçişi) olabilir.",
    "en": "Preview mode only: send the staged draft to the outputs. mode is fade (default), cut, or scene (the draft's own transition)."
  },
  "mcp.tool.sv_set_output_freeze": {
    "tr": "Çıkışları son karede dondurur veya çözer. state on, off veya toggle olabilir. Yapılandırmaya bir şey yazılmaz.",
    "en": "Freeze or unfreeze the outputs on their last frame. state is on, off, or toggle. Nothing is written to the config."
  },
  "mcp.tool.sv_set_blackout_transition": {
    "tr": "Karartma geçişinin türünü ve süresini ayarlar.",
    "en": "Set the blackout transition type and duration."
  },
  "mcp.tool.sv_patch_config": {
    "tr": "Başka bir yapılandırma yolunu yazar. İzin yola bağlıdır. Bilinen bir kaydırıcıdaki sayı, genişletilmiş aralık dahil panelin verebildiğinin içinde kalmalıdır. MCP izinlerini değiştiremez.",
    "en": "Set any other config path. Permission follows the path. A number on a known slider must stay inside what the panel allows, extended ranges included. Cannot change mcp permissions."
  },
  "mcp.tool.mcp_permissions": {
    "tr": "Geçerli MCP kipini ve bir aracın en düşük kipini bildirir. Modu sen değiştirme. Yönetici panelini tıklama. Kullanıcıya söyle ve dur.",
    "en": "Report the current MCP mode and the minimum mode a tool needs. Do not change the mode yourself. Do not click the admin UI. Tell the user and stop."
  },
  "mcp.tool.sv_get_layer_stack": {
    "tr": "Etkin katman yığınını okur. Salt okunur.",
    "en": "Read the active layer stack. Read-only."
  },
  "mcp.tool.sv_list_audio_sources": {
    "tr": "Ayarlanmış ses girişi kaynaklarını listeler. Salt okunur.",
    "en": "List configured audio input sources. Read-only."
  },
  "mcp.tool.sv_get_analysis": {
    "tr": "Canlı çözümleme ölçümlerini okur: tonalite, akor, gürlük, perde ve bantlar. Vuruş eşiği vermez.",
    "en": "Read live analysis metrics: key, chord, loudness, pitch, bands. Does not expose onset thresholds."
  },
  "mcp.tool.sv_diagnose_audio": {
    "tr": "Ses yakalama tanısını okur. Aygıt onarmaz.",
    "en": "Read the audio capture diagnosis. Does not repair devices."
  },
  "mcp.tool.sv_set_audio_sources": {
    "tr": "Ses girişi karışımını değiştirir. Aygıt onarmaz.",
    "en": "Replace the audio input mix. Does not repair devices."
  },
  "mcp.tool.sv_set_mapping": {
    "tr": "Bir ekran için projeksiyon eşlemesini ayarlar: açma, köşeler, kırpma, kenar karışımı ve maskeler. Yeni bir ağ bağı açmaz.",
    "en": "Set projection mapping for one display: enable, corners, crop, edge blend, masks. Does not open a new network bind."
  },
  "mcp.tool.sv_repair_audio": {
    "tr": "Sesi denetler; onarım planını (bulgular, öneriler) ve sonuçları döndürür. Her şey kipini ister. Sistem penceresi açmaz; kullanıcı adımı isteyen öneriler needs-user döner. İsteğe bağlı apply: çalıştırılacak öneri. Mikrofon yalnız wantMic ile önerilir, burada uygulanmaz.",
    "en": "Diagnose audio and return the repair plan (findings, offers) and results. Requires Everything. Never opens a system dialog; offers that need the user come back as needs-user. Optional apply: an offer id to run. Microphones are suggested only with wantMic and are never applied here."
  },
  "mcp.tool.sv_rotate_stream_token": {
    "tr": "OBS veya uzaktan kumanda yayın jetonunu döndürür. Her şey kipini ister. Bağlantı adresini değiştirmez.",
    "en": "Rotate the OBS or remote stream token. Requires Everything. Does not change the bind address."
  },
  "mcp.tool.sv_updates_download": {
    "tr": "Uygulama güncellemesini indirir. Her şey kipini ister.",
    "en": "Download an application update. Requires Everything."
  },
  "mcp.tool.sv_updates_install": {
    "tr": "İndirilen uygulama güncellemesini kurar ve yeniden başlatır. Her şey kipini ister.",
    "en": "Install a downloaded application update and restart. Requires Everything."
  },
  "mcp.setup.prompt": {
    "tr": "SoundVisualizer MCP kurulumunu yap. HTTP http://127.0.0.1:{port}/mcp, yalnız bu bilgisayar. Stdio komutu: {command}. Sunucuyu etkinleştir ve tools/list ile doğrula.",
    "en": "Set up SoundVisualizer MCP. HTTP http://127.0.0.1:{port}/mcp, this computer only. Stdio command: {command}. Enable the server and confirm with tools/list."
  },
  "mcp.setup.path.claude": {
    "tr": "%APPDATA%\\Claude\\claude_desktop_config.json içindeki mcpServers",
    "en": "mcpServers in %APPDATA%\\Claude\\claude_desktop_config.json"
  },
  "mcp.setup.path.codex": {
    "tr": "%USERPROFILE%\\.codex\\config.toml içindeki mcp_servers",
    "en": "mcp_servers in %USERPROFILE%\\.codex\\config.toml"
  },
  "mcp.setup.path.cursor": {
    "tr": ".cursor/mcp.json veya %USERPROFILE%\\.cursor\\mcp.json",
    "en": ".cursor/mcp.json or %USERPROFILE%\\.cursor\\mcp.json"
  },
  "mcp.setup.path.grok": {
    "tr": "yayınlanmış tek dosya yok; istemcinin MCP listesi",
    "en": "no single published file; the client MCP list"
  },
  "mcp.setup.path.grokbot": {
    "tr": "yerel mcp.json yolu yok; istemcinin MCP sunucu listesi",
    "en": "no local mcp.json path; the client MCP server list"
  },
  "mcp.setup.path.ollama": {
    "tr": "modeli Ollama olan MCP istemcisinin aynı stdio sunucusu, ayrı protokol yok",
    "en": "the same stdio server on the MCP client whose model is Ollama, not a separate protocol"
  },
  "mcp.setup.easy": {
    "tr": "En kolay yol: bu istemi ajan sohbetine yapıştırın. Ajan kurulumu kendisi yapar.",
    "en": "Easiest path: paste this prompt into the agent chat. The agent does the setup."
  },
  "mcp.setup.manual": {
    "tr": "Elle kurulum",
    "en": "Manual setup"
  },
  "mcp.setup.http": {
    "tr": "HTTP uç noktası {url}. Yalnız bu bilgisayar. Port meşgulse başka porta kendiliğinden geçilmez.",
    "en": "HTTP endpoint {url}. This computer only. If that port is busy, the app does not switch ports by itself."
  },
  "mcp.card.failed": {
    "tr": "Dinleyici başlamadı.",
    "en": "Listener failed to start."
  },
  "mcp.port.label": {
    "tr": "Port",
    "en": "Port"
  },
  "mcp.port.apply": {
    "tr": "Bu portu onayla",
    "en": "Confirm this port"
  },
  "mcp.port.invalid": {
    "tr": "Port 1 ile 65535 arasında olmalı ve 8722 olamaz.",
    "en": "The port must be from 1 to 65535 and cannot be 8722."
  },
  "mcp.port.busy": {
    "tr": "{port} kullanımda. MCP başka bir porta geçmedi. Farklı bir port yazıp onaylayın.",
    "en": "{port} is in use. MCP did not switch ports. Enter a different port and confirm."
  },
  "mcp.port.confirm": {
    "tr": "MCP 127.0.0.1:{port} adresine bağlansın mı? Başka porta kendiliğinden geçmez.",
    "en": "Bind MCP on 127.0.0.1:{port}? It will not switch to another port by itself."
  },
  "mcp.card.copyPrompt": {
    "tr": "Kurulum istemini kopyala",
    "en": "Copy setup prompt"
  },
  "repair.find.installDamaged": {
    "tr": "Uygulamanın ses bileşeni eksik görünüyor. Kurulum bozulmuş olabilir.",
    "en": "Part of the app that handles sound looks missing. The installation may be damaged."
  },
  "repair.find.engineLoad": {
    "tr": "Ses bileşeni bu bilgisayarda açılamadı.",
    "en": "The app's sound component could not start on this computer."
  },
  "repair.find.runtimeMissing": {
    "tr": "Ses bileşenini çalıştıracak çalışma zamanı bulunamadı.",
    "en": "The runtime that runs the sound component could not be found."
  },
  "repair.find.accessDenied.win32": {
    "tr": "Windows ses erişimini engelliyor.",
    "en": "Windows is blocking access to sound."
  },
  "repair.find.accessDenied.darwin": {
    "tr": "macOS ses erişimine izin vermiyor.",
    "en": "macOS is not allowing access to sound."
  },
  "repair.find.accessDenied.linux": {
    "tr": "Ses sunucusu erişimi reddetti.",
    "en": "The audio server refused access."
  },
  "repair.find.serverDown": {
    "tr": "Ses sunucusu (PulseAudio ya da PipeWire) çalışmıyor gibi görünüyor.",
    "en": "The audio server (PulseAudio or PipeWire) does not appear to be running."
  },
  "repair.find.noDevices.win32": {
    "tr": "Hiç ses aygıtı bulunamadı.",
    "en": "No sound devices were found."
  },
  "repair.find.noDevices.darwin": {
    "tr": "Hiç ses aygıtı bulunamadı.",
    "en": "No sound devices were found."
  },
  "repair.find.noDevices.linux": {
    "tr": "Hiç ses aygıtı bulunamadı.",
    "en": "No sound devices were found."
  },
  "repair.find.helperFailed": {
    "tr": "Ses aygıtları denetlenirken bir sorun çıktı.",
    "en": "Something went wrong while checking the sound devices."
  },
  "repair.find.intentionalSilence": {
    "tr": "Şu anda hiçbir ses kaynağı seçili değil; bu bilerek seçilmiş bir durum.",
    "en": "No sound source is selected right now; this was chosen on purpose."
  },
  "repair.find.remoteInput.bridge": {
    "tr": "Ses şu anda ses köprüsünden geliyor, bu bilgisayarın kendi sesinden değil.",
    "en": "Sound is coming from the audio bridge right now, not from this computer."
  },
  "repair.find.remoteInput.phone": {
    "tr": "Ses şu anda telefondan geliyor, bu bilgisayarın kendi sesinden değil.",
    "en": "Sound is coming from the phone right now, not from this computer."
  },
  "repair.find.noSystemSource.win32": {
    "tr": "Sistem sesini verecek bir çıkış aygıtı bulunamadı.",
    "en": "No output device was found to take the system sound from."
  },
  "repair.find.noSystemSource.darwin": {
    "tr": "macOS sistem sesini kendiliğinden vermiyor. Sistem sesi için sanal bir ses aygıtı gerekiyor.",
    "en": "macOS does not hand over system sound on its own. A virtual audio device is needed for system sound."
  },
  "repair.find.noSystemSource.linux": {
    "tr": "Sistem sesini verecek bir monitör kaynağı bulunamadı.",
    "en": "No monitor source was found to take the system sound from."
  },
  "repair.find.noDefaultMonitor": {
    "tr": "Varsayılan çıkışın monitör kaynağı bulunamadı.",
    "en": "The monitor source of the default output could not be found."
  },
  "repair.find.macPermission": {
    "tr": "Ses kaydı izni kapalı.",
    "en": "Sound recording permission is off."
  },
  "repair.find.macHelper": {
    "tr": "Uygulama sesi yardımcısı pakette bulunamadı.",
    "en": "The app audio helper was not found in the package."
  },
  "repair.find.sourceMissing": {
    "tr": "Seçili ses aygıtı artık bağlı değil.",
    "en": "The selected sound device is no longer connected."
  },
  "repair.find.captureStalled": {
    "tr": "Ses yakalama tekrar tekrar durdu ve yeniden başlayamadı.",
    "en": "Sound capture keeps stopping and could not restart."
  },
  "repair.find.noSignal": {
    "tr": "Kaynak açık ama birkaç saniyedir hiç ses gelmiyor.",
    "en": "The source is open but no sound has arrived for a few seconds."
  },
  "repair.find.healthy": {
    "tr": "Ses tarafında bir sorun görünmüyor.",
    "en": "Nothing looks wrong with the sound."
  },
  "repair.offer.reinstall": {
    "tr": "Uygulamayı yeniden kurmayı nasıl yapacağımı göster",
    "en": "Show me how to reinstall the app"
  },
  "repair.offer.retry": {
    "tr": "Yeniden dene",
    "en": "Try again"
  },
  "repair.offer.installRuntime": {
    "tr": "Eksik çalışma zamanını kur (son çare, yönetici onayı isteyebilir)",
    "en": "Install the missing runtime (last resort, may ask for administrator approval)"
  },
  "repair.offer.openPrivacy.win32": {
    "tr": "Windows gizlilik ayarlarını aç",
    "en": "Open Windows privacy settings"
  },
  "repair.offer.openPrivacy.darwin": {
    "tr": "Sistem Ayarları'nı aç, izin vereyim",
    "en": "Open System Settings so I can allow it"
  },
  "repair.offer.serverHelp": {
    "tr": "Ses sunucusunu nasıl başlatacağımı göster",
    "en": "Show me how to start the audio server"
  },
  "repair.offer.openSound.win32": {
    "tr": "Windows ses ayarlarını aç",
    "en": "Open Windows sound settings"
  },
  "repair.offer.openSound.darwin": {
    "tr": "macOS ses ayarlarını aç",
    "en": "Open macOS sound settings"
  },
  "repair.offer.restart": {
    "tr": "Ses yakalamayı yeniden başlat",
    "en": "Restart sound capture"
  },
  "repair.offer.switchDefault": {
    "tr": "Varsayılan sistem sesine geç",
    "en": "Switch to the default system sound"
  },
  "repair.offer.switchDevice": {
    "tr": "Bu sistem sesi aygıtına geç",
    "en": "Switch to this system sound device"
  },
  "repair.offer.pickApp": {
    "tr": "Belirli bir uygulamanın sesini seç",
    "en": "Pick a specific app's sound"
  },
  "repair.offer.switchMic": {
    "tr": "Bu mikrofona geç",
    "en": "Switch to this microphone"
  },
  "repair.offer.macLoopbackHelp": {
    "tr": "Sistem sesini nasıl alacağımı göster",
    "en": "Show me how to get system sound"
  },
  "repair.offer.macPermission": {
    "tr": "İzin iste ya da Sistem Ayarları'nı aç",
    "en": "Ask for permission or open System Settings"
  },
  "repair.offer.replaceMissing": {
    "tr": "Kaybolan aygıt yerine varsayılan sistem sesini kullan",
    "en": "Use the default system sound instead of the missing device"
  },
  "repair.ui.title": {
    "tr": "Ses Onarımı",
    "en": "Sound Repair"
  },
  "repair.ui.checking": {
    "tr": "Ses denetleniyor…",
    "en": "Checking the sound…"
  },
  "repair.ui.state.healthy": {
    "tr": "Her şey yolunda görünüyor",
    "en": "Everything looks fine"
  },
  "repair.ui.state.intentional": {
    "tr": "Ses kaynağı bilerek kapalı",
    "en": "Sound source is off on purpose"
  },
  "repair.ui.state.problem": {
    "tr": "Bir sorun bulundu",
    "en": "A problem was found"
  },
  "repair.ui.offers": {
    "tr": "Ne yapmamı istersiniz?",
    "en": "What would you like me to do?"
  },
  "repair.ui.tried": {
    "tr": "Denenenler",
    "en": "What was tried"
  },
  "repair.ui.triedNone": {
    "tr": "Henüz bir şey denenmedi.",
    "en": "Nothing has been tried yet."
  },
  "repair.ui.expecting": {
    "tr": "Şu anda bilgisayarda ses çalıyor",
    "en": "Sound is playing on the computer right now"
  },
  "repair.ui.wantMic": {
    "tr": "Mikrofonları da öner",
    "en": "Suggest microphones too"
  },
  "repair.ui.micNote": {
    "tr": "Mikrofon yalnız siz seçerseniz kullanılır; ortam sesini dinler, bilgisayarın sesini değil.",
    "en": "A microphone is used only if you choose it; it hears the room, not the computer's sound."
  },
  "repair.ui.recheck": {
    "tr": "Yeniden denetle",
    "en": "Check again"
  },
  "repair.ui.undo": {
    "tr": "Son kaynak değişikliğini geri al",
    "en": "Undo the last source change"
  },
  "repair.ui.copyLog": {
    "tr": "Kaydı kopyala",
    "en": "Copy log"
  },
  "repair.ui.saveLog": {
    "tr": "Kaydı dosyaya kaydet",
    "en": "Save log to a file"
  },
  "repair.ui.logNote": {
    "tr": "Kayıt hata raporuna eklenebilir; dosya yolu, belirteç ya da ses içermez.",
    "en": "You can attach the log to a bug report; it contains no file paths, tokens or audio."
  },
  "repair.ui.details": {
    "tr": "Ayrıntılar",
    "en": "Details"
  },
  "repair.ui.close": {
    "tr": "Kapat",
    "en": "Close"
  },
  "repair.ui.copied": {
    "tr": "Onarım kaydı panoya kopyalandı.",
    "en": "Repair log copied to the clipboard."
  },
  "repair.ui.saved": {
    "tr": "Onarım kaydı kaydedildi.",
    "en": "Repair log saved."
  },
  "repair.ui.undone": {
    "tr": "Önceki ses kaynağına dönüldü.",
    "en": "Returned to the previous sound source."
  },
  "repair.ui.switched": {
    "tr": "Ses kaynağı değiştirildi. Beğenmezseniz geri alabilirsiniz.",
    "en": "Sound source changed. You can undo it if you don't like it."
  },
  "repair.ui.needsUser": {
    "tr": "Bu adımı sizin tamamlamanız gerekiyor. Bitince \"Yeniden denetle\"ye basın.",
    "en": "This step needs you to finish it. Press \"Check again\" when done."
  },
  "repair.ui.confirmInstall": {
    "tr": "Uygulama Windows Paket Yöneticisi ile resmi Node.js LTS paketini kuracak. Yönetici onayı istenebilir. Devam edilsin mi?",
    "en": "The app will install the official Node.js LTS package with Windows Package Manager. Administrator approval may be requested. Continue?"
  },
  "repair.ui.confirmMic": {
    "tr": "Mikrofon bilgisayarın sesini değil, ortamdaki sesi dinler. Yine de bu mikrofona geçilsin mi?",
    "en": "A microphone hears the room, not the computer's sound. Switch to this microphone anyway?"
  },
  "repair.ui.confirmSwitch": {
    "tr": "Kaydedilmiş ses kaynağı değişecek. Devam edilsin mi?",
    "en": "The saved sound source will change. Continue?"
  },
  "repair.result.ok": {
    "tr": "tamam",
    "en": "done"
  },
  "repair.result.failed": {
    "tr": "olmadı",
    "en": "failed"
  },
  "repair.result.skipped": {
    "tr": "atlandı",
    "en": "skipped"
  },
  "repair.result.cancelled": {
    "tr": "vazgeçildi",
    "en": "cancelled"
  },
  "repair.result.needs-user": {
    "tr": "sizi bekliyor",
    "en": "waiting for you"
  },
  "repair.help.reinstall": {
    "tr": "Uygulamayı kapatın, sürümler sayfasından son kurulum dosyasını indirip üzerine kurun. Ayarlarınız korunur.",
    "en": "Close the app, download the latest installer from the releases page and install over the current copy. Your settings are kept."
  },
  "repair.help.linux-server": {
    "tr": "Bir uçbirimde \"systemctl --user restart pipewire pipewire-pulse\" (PipeWire) ya da \"pulseaudio --start\" (PulseAudio) çalıştırın, sonra \"Yeniden denetle\"ye basın.",
    "en": "In a terminal run \"systemctl --user restart pipewire pipewire-pulse\" (PipeWire) or \"pulseaudio --start\" (PulseAudio), then press \"Check again\"."
  },
  "repair.help.mac-loopback": {
    "tr": "macOS'un kendi sistem sesi yakalaması burada kullanılamıyor (macOS 13 ve uygulamanın yakalama yardımcısı gerekir; yardımcı eksikse uygulamayı yeniden kurun). Yedek olarak BlackHole gibi ücretsiz bir sanal ses aygıtı kurun, macOS çıkışını ona yönlendirin ve burada onu seçin.",
    "en": "macOS's own system audio capture is not available here (it needs macOS 13 and the app's capture helper; reinstall the app if the helper is missing). As a fallback, install a free virtual audio device such as BlackHole, route the macOS output through it and select it here."
  },
  "repair.ui.apply": {
    "tr": "Evet, uygula",
    "en": "Yes, apply"
  },
  "repair.find.linuxTools": {
    "tr": "Uygulama sesini yakalamak için gereken ses araçları kurulu değil.",
    "en": "The audio tools needed to capture an app's sound are not installed."
  },
  "repair.offer.linuxTools": {
    "tr": "Eksik araçları nasıl kuracağımı göster",
    "en": "Show me how to install the missing tools"
  },
  "repair.help.linux-tools": {
    "tr": "Uygulama kendisi sistem paketi kurmaz. Bir uçbirimde dağıtımınıza uygun komutu çalıştırın, sonra \"Yeniden denetle\"ye basın. Debian/Ubuntu: sudo apt install pulseaudio-utils · Fedora: sudo dnf install pulseaudio-utils · Arch: sudo pacman -S libpulse",
    "en": "The app does not install system packages itself. In a terminal run the command for your distribution, then press \"Check again\". Debian/Ubuntu: sudo apt install pulseaudio-utils · Fedora: sudo dnf install pulseaudio-utils · Arch: sudo pacman -S libpulse"
  },
  "repair.find.linux.noPulseLayer": {
    "tr": "PipeWire çalışıyor ama PulseAudio katmanı yok; bu yüzden sistem sesi görünmüyor.",
    "en": "PipeWire is running without its PulseAudio layer, so system sound is not visible."
  },
  "repair.find.linux.alsaOnly": {
    "tr": "Bu sistemde PulseAudio ya da PipeWire yok; çıkışın sesini dinlemenin bir yolu yok.",
    "en": "This system has no PulseAudio or PipeWire, so there is no way to listen to the output."
  },
  "repair.find.linux.noDefaultSink": {
    "tr": "Ses sunucusunda varsayılan çıkış seçili değil.",
    "en": "The audio server has no default output selected."
  },
  "repair.find.linux.notVisible": {
    "tr": "Ses sunucusunda varsayılan çıkışın monitörü var ama uygulama onu göremiyor.",
    "en": "The audio server has a monitor for the default output, but the app cannot see it."
  },
  "repair.offer.linuxPulseHelp": {
    "tr": "PulseAudio katmanını nasıl kuracağımı göster",
    "en": "Show me how to install the PulseAudio layer"
  },
  "repair.offer.pickSource": {
    "tr": "Ses kaynağını elle seçeyim",
    "en": "Let me pick the sound source by hand"
  },
  "repair.offer.linuxLibHelp": {
    "tr": "Eksik kütüphaneyi nasıl kuracağımı göster",
    "en": "Show me how to install the missing library"
  },
  "repair.help.linux-pulse-layer": {
    "tr": "Bir uçbirimde dağıtımınıza uygun komutu çalıştırın, oturumu yeniden açın ve \"Yeniden denetle\"ye basın. Debian/Ubuntu: sudo apt install pipewire-pulse · Fedora: sudo dnf install pipewire-pulseaudio · Arch: sudo pacman -S pipewire-pulse",
    "en": "In a terminal run the command for your distribution, log in again and press \"Check again\". Debian/Ubuntu: sudo apt install pipewire-pulse · Fedora: sudo dnf install pipewire-pulseaudio · Arch: sudo pacman -S pipewire-pulse"
  },
  "repair.help.linux-client-lib": {
    "tr": "Uygulama ses sunucusuyla sistemin PulseAudio istemci kütüphanesi üzerinden konuşur; AppImage bu kütüphaneyi içermez. Debian/Ubuntu: sudo apt install libpulse0 · Fedora: sudo dnf install pulseaudio-libs · Arch: sudo pacman -S libpulse. Sonra uygulamayı yeniden başlatın.",
    "en": "The app talks to the audio server through the system PulseAudio client library; the AppImage does not include it. Debian/Ubuntu: sudo apt install libpulse0 · Fedora: sudo dnf install pulseaudio-libs · Arch: sudo pacman -S libpulse. Then restart the app."
  }
};
  function mcpText(key, loc) {
    const row = MCP_I18N[key];
    const use = loc === 'tr' || loc === 'en' ? loc : locale;
    if (!row) return key;
    return use === 'tr' ? row.tr : row.en;
  }
  if (typeof document === 'undefined' || !document.documentElement) {
    if (typeof module !== 'undefined' && module.exports) module.exports = { mcpText: mcpText, MCP_I18N: MCP_I18N };
    // Motor Worker'ı: belge yok ama metin katmanları çevrilmiş yazı çiziyor
    if (typeof WorkerGlobalScope !== 'undefined') self.SVI18n = { locale, t: translate };
    return;
  }

  document.documentElement.lang = locale;
  window.SVI18n = { locale, t: translate, mcpText: function (key, loc) { return mcpText(key, loc || locale); } };

  const nativeAlert = window.alert.bind(window);
  const nativeConfirm = window.confirm.bind(window);
  window.alert = (message) => nativeAlert(translate(message));
  window.confirm = (message) => nativeConfirm(translate(message));

  const start = () => {
    document.title = translate(document.title);
    translateNode(document.body);
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') translateNode(mutation.target);
        else {
          for (const node of mutation.addedNodes) translateNode(node);
          if (mutation.type === 'attributes') translateNode(mutation.target);
        }
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label', 'label'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
