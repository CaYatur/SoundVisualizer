<div align="center">

<img src="assets/icon.svg" alt="CaYaDev SoundVisualizer logosu" width="120" height="120" />

# CaYaDev SoundVisualizer

### Sahip olduğunuz her ekran için ücretsiz, açık kaynak müzik görselleştirici ve VJ yazılımı

Bilgisayarınızda ne çalıyorsa — Spotify, YouTube, bir DAW, bir DJ seti, bir oyun — bir ekranda ya
da on ekranda sese tepki veren görsellere dönüştürür. **60 kendi presetiyle** gerçek bir
**MilkDrop** motoru, **111 görselleştirici modu**, katmanlar ve **47 GPU efekti**, bir **OBS
katmanı**, giriş ve çıkış olarak **Spout / Syphon**, **projeksiyon haritalama**, **RGB aydınlatma**,
canlı gösteriler için **zaman çizelgesi ve klip destesi**, **12 biçimde video dışa aktarma**, bir
**yayın düzeni editörü**, **sıcak yedek** ikinci bir makine ve **MCP üzerinden yapay zekâ
kontrolü**.

**Windows** · **macOS** · **Linux** · **Android** · **[Web](https://app.cayadev.com/soundvisualizer/)** — hesap yok, telemetri yok, MIT lisanslı.
v4.0.2 ile yeni: **111 görselleştirici modu**, sanal kamera, Flaş Güvenliği, sahne grupları ve Android TV — [yenilikler](#v402de-yeni).

[![Son sürüm](https://img.shields.io/github/v/release/CaYatur/SoundVisualizer?label=s%C3%BCr%C3%BCm&color=e11d2a)](https://github.com/CaYatur/SoundVisualizer/releases/latest)
[![İndirme](https://img.shields.io/github/downloads/CaYatur/SoundVisualizer/total?label=indirme)](https://github.com/CaYatur/SoundVisualizer/releases)
[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-e11d2a.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-111997.svg)](#hızlı-başlangıç)
[![Test](https://img.shields.io/badge/test-5734%20geçiyor-2ea043.svg)](#testler)
[![Electron](https://img.shields.io/badge/Electron-44-47848F.svg)](https://www.electronjs.org/)

<a href="https://cayadev.com/product/cayadev-soundvisualizer/download/windows"><img src="https://img.shields.io/badge/%C4%B0ndir-Windows-0a84ff?style=for-the-badge" alt="Windows için indir" /></a>
<a href="https://github.com/CaYatur/SoundVisualizer/releases/latest"><img src="https://img.shields.io/badge/%C4%B0ndir-macOS-1f1f1f?style=for-the-badge&logo=apple&logoColor=white" alt="macOS için indir" /></a>
<a href="https://github.com/CaYatur/SoundVisualizer/releases/latest"><img src="https://img.shields.io/badge/%C4%B0ndir-Linux-f0b400?style=for-the-badge&logo=linux&logoColor=black" alt="Linux için indir" /></a>
<a href="https://cayadev.com/product/cayadev-soundvisualizer/download/android"><img src="https://img.shields.io/badge/%C4%B0ndir-Android-3ddc84?style=for-the-badge&logo=android&logoColor=black" alt="Android için indir" /></a>
<a href="https://app.cayadev.com/soundvisualizer/"><img src="https://img.shields.io/badge/Taray%C4%B1c%C4%B1da-dene-7c3aed?style=for-the-badge" alt="Tarayıcıda dene" /></a>

**[Nasıl kurulur](#kurulum)** ·
**[Kaynaktan çalıştır](#kaynaktan-çalıştırma)** ·
**[Özellikler](#tüm-özellikler-ayrıntısıyla)** ·
**[SSS](#sss)** ·
**[English](README.md)**

<img src="docs/screenshots/hero.webp" alt="CaYaDev SoundVisualizer tanıtım klibi: camgöbeği ve mor degrade üzerinde logonun iki yanında gökkuşağı barlar, en yeni iki CaYaDev MilkDrop preseti (Hologram Globe ve Stained Glass), çok geçişli Mürekkep Akışı shader'ı üstünde Sıvı Spektrum, gece göğü üstünde Korona, 3B Lorenz çekicisi, synthwave ve bir yayın başlık kartı, hepsi müziğe tepki veriyor" width="800" />

</div>

---

<div align="center">

### Sahne sayfası

<img src="docs/screenshots/showcase-scene.webp" alt="Demo bir sahneyle Sahne sayfası: solda katman listesi (Track Info, Spectrum, MilkDrop, Night Sky), ortada Hologram Globe MilkDrop preseti, gökkuşağı tayf barları ve Çalan Parça kartıyla canlı önizleme, sağda MilkDrop katmanının ayarları, altta MilkDrop preset küçük resimleri" width="900" />

Solda katmanlar, ortada canlı önizleme, sağda seçili katmanın ayarları;<br />
altta presetler, görseller, arkaplanlar, şablonlar ve kayıtlı sahneler tek tık uzakta.
[→ Yönetici paneli](#yönetici-paneli)

<sub>v4 arayüzü.</sub>

</div>

---

## Bir bakışta

<div align="center">

| **111** görselleştirici modu | **65** arkaplan | **46** GPU efekti | **18** sahne geçişi |
|:---:|:---:|:---:|:---:|
| **83** hazır sahne | **98** formül + **13** 3B katı cisim | **44** yerleşik GLSL shader | **58** renk paleti |
| **10.347** MilkDrop presetiyle sınandı | Yapay zekâ ajanları için **106** MCP aracı | **17** katman karışım kipi | **2** dil (TR / EN) |
| **12** video dışa aktarma biçimi | **60** CaYaDev MilkDrop preseti | **7** arayüz teması | Çökmede sıcak yedeğe **0,4–0,5 sn**'de geçiş |

</div>

---

## Kullanım alanları

Bunların her biri uygulamanın kendi başına karşıladığı bir iş akışı. Tek ek parça, Stream Deck için
Companion'a kurulan Companion modülü.

<table>
<tr>
<td width="50%" valign="top"><b>Canlı VJ setleri ve kulüp geceleri</b><br />F tuşlarında sahneler, elle karıştırmak için bir T-bar, vuruşa hizalı klip destesi, ölçüde Otomatik VJ, basılı tutulan flaş ve strobe, ve LED geri bildirimli denetleyici haritaları. <a href="#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc">&rarr;&nbsp;Gösteri kontrolü</a></td>
<td width="50%" valign="top"><b>Yayın katmanları</b><br />Eklentisiz, saydam bir OBS tarayıcı kaynağı, albüm kapaklı Çalan Parça kartı, senkron şarkı sözleri, uyarılar ve sohbet için web sayfası katmanı, ve oyunu değil tek bir uygulamanın sesini izleyen görseller. <a href="#çıkışlar-ekranlar-obs-spout-ve-syphon">&rarr;&nbsp;Çıkışlar</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Yayınlarınız için müzik videoları</b><br />Ses dosyasından 4K'ya kadar 12 biçimde kare kare dışa aktarma, logonuz ve parça adıyla müzik videosu düzenleri, başlık ve kapanış kartları, YouTube bölümleri ve küçük resim. <a href="#kayıt-ve-video-dışa-aktarma">&rarr;&nbsp;Dışa aktarma</a></td>
<td width="50%" valign="top"><b>Spotify Canvas, Reels ve Shorts</b><br />Tek tıkla dikey profiller ve son karesi ilk karesine akan kusursuz döngüler; geri besleme ve MilkDrop ile bile. Toplu kuyruk bir sahneyi birçok şarkıya uygular. <a href="#kayıt-ve-video-dışa-aktarma">&rarr;&nbsp;Dışa aktarma</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Şarkı sözü ve karaoke ekranları</b><br />Sözcük zamanlı LRC ve SRT, her sözcüğü izleyen karaoke dolgusu, uzatılan heceler, bir zamanlama düzenleyici, ve Windows'ta çalan parçayı izleyen söz kütüphanesi. <a href="#metin-şarkı-sözü-ve-çalan-parça">&rarr;&nbsp;Şarkı sözü</a></td>
<td width="50%" valign="top"><b>Konser, tiyatro ve zaman kodlu gösteriler</b><br />Otomasyon şeritli zaman çizelgesi, GO ile cue işaretleri, MIDI Zaman Kodu takibi, ışık masasından Art-Net girişi, OSC, ve kapılar açılmadan gösteri öncesi denetim. <a href="#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc">&rarr;&nbsp;Gösteri kontrolü</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Projeksiyon haritalama ve LED duvarlar</b><br />Köşe sabitleme, ağ bükme ve birden çok projektör arasında yumuşak kenar harmanlama; pikselleri kare olmayan LED panolar için basıklık düzeltme. <a href="#sahne-projeksiyon-haritalama-ve-basıklık-düzeltme">&rarr;&nbsp;Sahne</a></td>
<td width="50%" valign="top"><b>LED şeritler ve matrisler</b><br />Keşifli DDP ile WLED, WLED Ses Senkronu, sACN ve Art-Net, yılan dizilimli matris kipi, ve MilkDrop görüntüsünden örneklenen renkler. <a href="#rgb-aydınlatma-dynamic-lighting-openrgb-ve-art-net">&rarr;&nbsp;Işık</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Masa ve oda RGB'si</b><br />Windows Dynamic Lighting ve OpenRGB üzerinden klavyeler, fareler, fanlar ve şeritler; her aygıtta aynı renk kipleriyle. <a href="#rgb-aydınlatma-dynamic-lighting-openrgb-ve-art-net">&rarr;&nbsp;Işık</a></td>
<td width="50%" valign="top"><b>Akıllı ev ve düğme panoları</b><br />Home Assistant keşifli MQTT, Stream Deck için bir Bitfocus Companion modülü, OpenAPI belgeli bir HTTP API ve telefon kumandası. <a href="#mqtt--home-assistant">&rarr;&nbsp;MQTT</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Kararmaması gereken etkinlikler</b><br />Yaklaşık yarım saniyede devralan sıcak yedek ikinci makine, ışıkları yalnız tek makinenin sürmesi, ses köprüsü, ve bütün gösteriyi taşıyan tam yedek. <a href="#gösteri-güvencesi-gösteri-öncesi-denetim-yedeklilik-ve-ses-köprüsü">&rarr;&nbsp;Gösteri güvencesi</a></td>
<td width="50%" valign="top"><b>Lounge, mağaza ve bekleme salonları</b><br />Metnin ve logonun arkasında durmak için yapılmış sakin arkaplanlar, sessizlikten sonra boşta ekran koruyucu, pilde düşük güç kipi, ve uykuya geçmeyen bir ekran. <a href="#güvenilirlik-güç-ve-güncellemeler">&rarr;&nbsp;Güvenilirlik</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Her masaüstünde bir MilkDrop oynatıcı</b><br />.milk ve .milk2 presetler, küçük resimli kütüphane içe aktarma, favoriler ve puanlar, canlı düzenleyici, ve kendi yaptığımız 60 preset; Windows, macOS ve Linux'ta. <a href="#milkdrop">&rarr;&nbsp;MilkDrop</a></td>
<td width="50%" valign="top"><b>Yeşil perde ve video miksajı</b><br />Web kamerası, video dosyaları, bir ekran ya da pencere, ve Spout veya Syphon üzerinden başka uygulamalar katman olarak; renk anahtarı, taşma bastırma ve vuruşa kilitli video döngüleriyle. <a href="#logo-görseller-ve-medya-katmanı">&rarr;&nbsp;Medya katmanı</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Shader taslakları</b><br />Canlı önizlemeli GLSL, çok geçişli tamponlar, Shadertoy ve ISF içe aktarma. Yazdığınız şey bir gösteride kullanılabilen bir katman olur. <a href="#studio--kendi-shaderınızı-yazın">&rarr;&nbsp;Studio</a></td>
<td width="50%" valign="top"><b>Yapay zekâ ajanının kurduğu gösteriler</b><br />108 araçlı bir MCP sunucusu Claude, Codex, Cursor ve başka ajanların gösteriyi okumasını, sahne kurmasını ve çıkışları sürmesini izin düzeyleri ardında sağlar. <a href="#mcp--bir-yapay-zekâ-ajanıyla-kontrol">&rarr;&nbsp;MCP</a></td>
</tr>
</table>

---

## Galeri

<div align="center">

| | |
|:---:|:---:|
| ![MilkDrop preseti Kutup Işığı](docs/screenshots/scene-milkdrop.png) | ![Hyper Tunnel](docs/screenshots/scene-tunnel.png) |
| ![3B Lorenz çekicisi](docs/screenshots/scene-lorenz.png) | ![Plazma](docs/screenshots/scene-plasma.png) |
| ![Synthwave](docs/screenshots/scene-synthwave.png) | ![Klein şişesi](docs/screenshots/scene-klein.png) |
| ![Müzik videosu düzeni: Label Card](docs/screenshots/scene-broadcast-label.png) | ![Albüm kapaklı Çalan Parça](docs/screenshots/scene-nowplaying.png) |

| Hyper Tunnel | 3B çekici |
|:---:|:---:|
| ![Tünel](docs/screenshots/demo-tunnel.gif) | ![Geometri](docs/screenshots/demo-geometry.gif) |
| **Drum & Bass** | **MilkDrop geri beslemesi** |
| ![Drum and bass şablonu](docs/screenshots/demo-dnb.gif) | ![MilkDrop](docs/screenshots/demo-milkdrop.gif) |

</div>

### Klasik görünüşler

Uygulamanın ilk günden beri sunduğu tayf barları, dalgalar ve halkalar — müzikle akan degrade
arkaplanlar üzerinde, hâlâ tek tıkla.

<div align="center">

| Katmanlı sahne | Frekans barları | Çember |
|:---:|:---:|:---:|
| ![Camgöbeği ve mor degrade üzerinde logonun iki yanında gökkuşağı barlar](docs/screenshots/demo-visualizer.gif) | ![Yumuşak degrade üzerinde gökkuşağı frekans barları](docs/screenshots/demo-bars.gif) | ![Logolu dairesel tayf](docs/screenshots/demo-circular.gif) |
| **Aynalı barlar** | **Dalga** | **Gün batımı dalgası** |
| ![Okyanus degradesi üzerinde aynalı barlar](docs/screenshots/demo-mirror.gif) | ![Gece degradesi üzerinde gökkuşağı dalga formu](docs/screenshots/demo-wave.gif) | ![Gün batımı degradesi üzerinde sıcak aynalı dalga](docs/screenshots/demo-sunset.gif) |

</div>

> Bu sayfadaki her görüntü ve klip uygulamanın kendisi tarafından `npm start -- --shots` ile, 120
> BPM'lik sentetik bir sinyalle çiziliyor. Gerçek seste görseller müziği izler.

---

## Uygulamanın içi

<div align="center">

<img src="docs/screenshots/panel-live.png" alt="Canlı sayfası: F1–F8'de sekiz örnek sahne, MilkDrop Flow canlıda, Aurora sırada, T-bar karışımın yarısında" height="330" />
<img src="docs/screenshots/panel-remote.png" alt="Telefon kumandası: telefonda Canlı sayfası; karartma, sahneler ve tempo" height="330" />

**Canlı** — F tuşlarında sahneler, Sırada ve Canlı ekranları, T-bar · **Telefon kumandası** — aynı gösteri Wi-Fi üzerinden

| **Zaman çizelgesi** — ölçüye oturan sahneler, paletler ve otomasyon | **Klip destesi** — vuruşa hizalı ateşleme |
|:---:|:---:|
| [![Sahne, yayın ve palet izleri, otomasyon şeridi ve işaretlerle zaman çizelgesi](docs/screenshots/panel-timeline.png)](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc) | [![Canlı sayfasında adlı satır ve sütunlarıyla klip destesi](docs/screenshots/panel-clipdeck.png)](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc) |
| **Studio** — kendi GLSL shader'ınızı yazın | **MilkDrop editörü** — preset çalışırken değiştirin |
| [![Studio: shader kodu, parametreler ve canlı önizleme](docs/screenshots/panel-studio.png)](#studio--kendi-shaderınızı-yazın) | [![Kare denklemleri ve canlı önizlemeyle MilkDrop preset editörü](docs/screenshots/panel-mdedit.png)](#milkdrop) |
| **Düzen Editörü** — yayın karesini elle kurun | **Kayıt ve dışa aktarma** — 12 biçim, tek tıkla profiller |
| [![Düzen Editörü: güvenli alanlarıyla 16:9 çerçevede önizleme ve öğe listesi](docs/screenshots/panel-layout.png)](#yayın-düzeni-editörü) | [![YouTube, Shorts ve Spotify Canvas profilleriyle kayıt ve dışa aktarma](docs/screenshots/panel-record.png)](#kayıt-ve-video-dışa-aktarma) |

</div>

---

## Telefonunuzda (Android)

**CaYaDev SoundVisualizer Android, Android telefonlar ve tabletler için ücretsiz, açık kaynak bir müzik
görselleştirici uygulamasıdır.** Cihazınızda çalan müziği — Spotify'dan, YouTube Music'ten ya da
başka bir uygulamadan, yerleşik çalardan veya mikrofondan — anında sese tepki veren görsellere
dönüştürür. Masaüstüyle aynı görsel motoru (MilkDrop presetleri, shader'lar, katmanlar ve efektler)
çalıştırır, telefonda müzik videosu yapar, diğer uygulamaların üstünde yüzer ve bilgisayarınızdaki
CaYaDev SoundVisualizer için Wi-Fi kumandası olur.

**Ücretsiz** · **Açık kaynak (MIT)** · **Reklam yok** · **Hesap yok** · **Analiz/izleme yok** ·
**Filigran yok** · **Android 10 ve sonrası, telefon ve tablet**

<div align="center">

<img src="docs/screenshots/android-demo.webp" alt="Android telefonda CaYaDev SoundVisualizer: görseller müziğe tepki verirken Kitaplık'tan Kulüp şablonları seçiliyor" width="230" />
<img src="docs/screenshots/android-scene.webp" alt="Android telefonda müziğe tepki veren Mandala Drop şablonu; ses kaynağı, BPM, Otomatik VJ ve alt sekmeler" width="230" />
<img src="docs/screenshots/android-floating.webp" alt="Yüzen pencere: görselleştirici başka uygulamaları kullanırken Android ana ekranının üstünde kalır" width="230" />

**Tek dokunuşla görünüm seçin** · **Vuruşu izleyen görseller** · **Her uygulamanın üstünde yüzen pencere**

<img src="docs/screenshots/android-library.webp" alt="Android'de Kitaplık: Strobe Wall, Hyper Tunnel, Laser Grid ve Mandala Drop gibi Kulüp, Ambiyans, Yayın ve Müzik Videosu şablonları; MilkDrop, Shader ve Sahneler sekmeleri" width="180" />
<img src="docs/screenshots/android-layers.webp" alt="Android'de Katmanlar: arka plan katmanının üstünde görselleştirici katmanı; görünürlük düğmeleri ve sürükleyerek sıralama" width="180" />
<img src="docs/screenshots/android-audio.webp" alt="Android'de Ses: seviye göstergesi ve dört kaynak (uygulama içi çalar, sistem sesi, çıkış karışımı, mikrofon), Şimdi Çalıyor ve tempo" width="180" />

**Kitaplık** · **Katmanlar** · **Ses kaynakları**

<img src="docs/screenshots/android-tablet-scene.webp" alt="Yatay Android tablette CaYaDev SoundVisualizer: tam genişlikte Hyper Tunnel şablonu ve yan gezinme çubuğu" width="720" />

<img src="docs/screenshots/android-tablet-library.webp" alt="Android tablette Kitaplık: görseller oynarken şablonlar yan panelde açılır" width="355" />
<img src="docs/screenshots/android-tablet-layers.webp" alt="Android tablette Katmanlar: Retro Grid arka planı üstünde görselleştirici, yan panelde düzenleniyor" width="355" />

**Tablette** görseller tüm ekranı kullanır, düzenleyiciler yan panelde açılır.

</div>

### Neden yüklemeli

- **Zaten dinlediğiniz müzikle çalışır.** Şarkılarınızı başka bir çalara taşımanız gerekmez: sistem
  sesi yakalama Spotify'ı, YouTube Music'i, bir oyunu ya da videoyu duyar, görseller anında tepki
  verir.
- **Tek dokunuşla güzel görünür.** Kulüp, ambiyans, yayın ve müzik videosu görünümleri için hazır
  şablonlar ve müzikle sahne değiştiren Otomatik VJ; hiçbir şey öğrenmeden gösteri.
- **İstediğiniz kadar derine iner.** Masaüstüyle aynı katmanlar, MilkDrop presetleri, GLSL
  shader'lar ve GPU efektleri; bilgisayarda yapılan sahneler telefonda da aynı görünür.
- **Yalnız görsel değil, video da yapar.** Bir şarkıyı Reels, Shorts, TikTok ya da YouTube için
  dikey veya yatay MP4 olarak dışa aktarın; kodlama telefonda yapılır.
- **Yolunuza çıkmaz.** Tam ekran, resim içinde resim ya da boyutlanabilen, saydamlaşabilen ve
  dokunuşları geçirebilen yüzen pencere; siz başka uygulamaları kullanırken.
- **Sıradan bir telefonda akıcı çalışır.** Orta sınıf Redmi Note 9 Pro'da (Adreno 618, Android 12)
  ölçüldü: **60 fps, düşen kare yok**; uzun oturumda bellek sabit.
- **Dürüst bir yazılımdır.** MIT lisansıyla ücretsiz ve açık kaynak; reklam, hesap, analiz ve
  uygulama içi satın alma yok.

### Neler yapabilir

**Ses**
- Dört kaynak: **sistem sesi** (diğer uygulamaların çaldığı, Android 10+; Android her oturumda izin
  sorar), **çıkış karışımı** (yakalamayı engelleyen uygulamalar için), **mikrofon** ve kendi
  dosyalarınızdan en temiz ses için **uygulama içi çalar**.
- **Paylaş ile dosya açma** (v4.0.2): başka bir uygulamadan şarkı, resim, video, MilkDrop preseti ya
  da söz gönderin. Şarkı çalar, ötekiler kitaplığa gider.
- Masaüstündeki gibi her katmanı besleyen tek ses çözümlemesi: bantlar, vuruşlar, otomatik **BPM**
  ve **elle tempo**.

**Görseller, katmanlar ve efektler**
- **Katmanları** üst üste koyun: görselleştiriciler (sayısı, stili, yüksekliği, aralığı ve aynası
  ayarlanan barlar ve daha birçok mod), **arka planlar**, **MilkDrop** presetleri, **Studio shader**
  presetleri, **kamera**, **video**, **logo** ve **yazı** katmanları.
- Her katmanda **GPU efektleri**, karışım modları, görünürlük, konum, boyut, döndürme, parlama ve
  anahtar renk (chroma key).
- **Yol üstünde yazı** (yay, çember, dalga), **videoyu geri oynatma** ve canlı kamera kaynakları
  için **kare gecikmesi**.
- Kendi **.milk** MilkDrop presetlerinizi, resimlerinizi, logolarınızı ve videolarınızı
  **Kitaplık**'a ekleyin. İçe aktarma dosyayı uygulamaya kopyalar. Tek bir öğeyi silebilir, ya da
  uzun basıp birkaçını seçerek birlikte silebilirsiniz. Hazır presetler ve bilgisayarda duran presetler silinmez. Logo, video ya da
  resim katmanı eklerken kitaplık ya da yeni bir içe aktarma sorulur. Zaman çizelgesindeki bir logo
  klibi bu kitaplıktaki resmi kullanabilir; bilgisayar yedeğinden gelen logolar da burada görünür.

**Sahneler, şablonlar ve Otomatik VJ**
- Dört grupta **şablonlar**: Kulüp, Ambiyans, Yayın ve Müzik Videosu. Kendi sahnelerinizi şablon
  olarak kaydedin.
- Sahneler arası **geçişler**, beş noktalı paletle **renk temaları**, karartma animasyonu ve
  müzikle sonraki sahneyi seçen **Otomatik VJ**.

**Şimdi Çalıyor ve sözler**
- Müzik uygulamanızda çalan şarkının **adı, kapağı ve konumu** sahnede (bildirim erişimiyle;
  uygulama yalnız çalan parçaya bakar). Aynı kapak Telefon bağlantısıyla bilgisayara da gidebilir.
- **Zamanlı sözler**: açarsanız söz sağlayıcılarından otomatik bulunur, şarkı dosyasında varsa
  oradan okunur ve telefonda önbelleğe alınır. Kendi söz dosyalarınızı da kitaplıkta tutabilirsiniz.

**Görüntüleme**
- **Sahneye dokunma** (v4.0.2): tek parmakla çizin, iki parmakla yakınlaştırıp döndürün, çift dokunuşla sıfırlayın.
- **Android TV** (v4.0.2): aynı uygulama Android TV 10 ve sonrasında, kumandayla.
- **Sahne televizyonda ya da projektörde** (v4.0.2): kabloyla ya da kablosuz bir ekran bağlayın; orada
  yalnız sahne görünür, denetimler telefonda kalır.
- **Ekran koruyucu ve canlı duvar kâğıdı** (v4.0.2): seçtiğiniz sahne telefon şarjdayken ya da ana
  ekranın arkasında çalışır; telefondaki müziğe mikrofon kullanmadan tepki verir.
- **Hızlı erişim** (v4.0.2): Hızlı Ayarlar panelinden ve uygulama simgesine uzun basarak.
- **Tam ekran**, **resim içinde resim** ve görünürlük, dokunuş geçirme, konum kilidi, oran kilidi
  ve üç boyutlu **yüzen pencere**. Pencereye çift dokununca uygulamaya dönülür.
- Yan gezinme çubuğu ve yan panel düzenleyicileriyle **tablet düzeni**.
- Çözünürlük sınırı (720p, 1080p ya da ekran), çizim ölçeği, 30 ya da 60 fps, **pildeyken düşük
  güç modu** ve ekranı açık tutma. Telefon ısınınca çözünürlük ve kare hızı basamak basamak iner,
  soğudukça geri çıkar (v4.0.2, kapatılabilir).

**Video dışa aktarma ve zaman çizelgesi**
- Çözünürlük, kare hızı, kalite, süre ve yön seçerek **MP4 (H.264)** dışa aktarın; şarkı ses
  izi olarak, kodlama telefonda. Dahil edilen çizelgede ses varken şarkı seçici kilitlidir;
  **Başka şarkı kullan** bunu geçersiz kılar, **Karışımı dinle** dışa aktarmadan önce karışımı çalar.
- **Canlı kayıt** (v4.0.2): tek dokunuş sahneyi çalan sesle kaydeder, videoyu galeriye koyar ve
  paylaşmayı önerir. Düğmeler videoda görünmez.
- Şarkı saatine göre sahne değişimleri olan, geri alma ve yinelemeli bir **zaman çizelgesi**;
  dışa aktarımda tam oynadığı gibi.
- Görsel şeritlerin altında, aynı saatte **ses şeritleri**. **Ses ekle** telefondan dosyayı
  uygulamaya kopyalar; klipler dalga biçimiyle görünür, dokunmak seçer, sürüklemek taşır, seçili
  kenardan sürüklemek kırpar. Her şeritte sessiz ve solo var. Klip panelinde kazanç, geçişler,
  sustur, kafada böl ve sil; şerit panelinde ses düzeyi, denge, sessiz, solo ve sil var.
  Bilgisayardan gelen projeler ses yollarını korur. Telefonda olmayan dosya **Yeniden bağla** ile
  listelenir; seçilen dosya o yolu kullanan bütün kliplere bağlanır ve dışa aktarma düşmek yerine
  bunu bekler. Hedef bilgisayarken şeritler görünür, düzenleme bilgisayarda yapılır.

**MIDI denetleyiciler** (v4.0.2)
- USB ya da Bluetooth ile bağlayın: düğmeler, faderlar ve pedler telefonda ayarları, sahneleri,
  eylemleri ve anlık efektleri sürer; hedef bilgisayarsa orada.

**Bilgisayarınız için kumanda (Telefon bağlantısı)**
- Windows, macOS ya da Linux'taki CaYaDev SoundVisualizer ile Wi-Fi üzerinden **QR koduyla** eşleşin;
  her yeni telefon bilgisayarda onaylanır.
- **Canlı sekmesi**: karartma, sahneler, T-bar ve Geç, basılı anlık efektler, klip destesi,
  makrolar, Otomatik VJ ve elle tempo; hepsi bilgisayarın çıkışında.
- Telefondan **bilgisayarın sahnelerini düzenleyin**, bilgisayarın **gerçek çıkışını** görün,
  **telefonun sesini**, çalan parçayı ve kapağı bilgisayara gönderin; çıkışları, ses aygıtlarını,
  kaydı ve ışıkları yönetin. Video, logo, söz, preset ve çizelge sesi de bağlantıdan geçebilir.
- Yalnız yerel ağ, şifreli (ECDH P-256, AES-256-GCM). Bkz.
  [Telefon bağlantısı](#telefon-bağlantısı-android).

**Diğer her şey**
- Sahnelerinizi ve ayarlarınızı **yedekleme ve geri yükleme**, sekiz tema, Türkçe ve İngilizce,
  yeni sürüm çıkınca güncelleme bildirimi.

### Neden güvenebilirsiniz

| | |
|---|---|
| **Fiyat** | Ücretsiz. Reklam, uygulama içi satın alma, abonelik ve dışa aktarımda filigran yok. |
| **Kaynak kod** | MIT lisansıyla açık kaynak, bu depoda. |
| **Hesap ve izleme** | Hesap yok, analiz yok, izleme yok. |
| **İnternet** | Yalnız GitHub'da yeni sürüm denetimi (kapatılabilir), açarsanız söz arama ve yerel ağdaki kendi bilgisayarınızla konuşmak için. |
| **Mikrofon** | Mikrofon kaynağı ve Android'de sistem sesi yakalama için gerekir. Ses canlı çözümlenir ve hiçbir yere yüklenmez. Yalnız sizin başlattığınız canlı kayıtta saklanır. |
| **Ekran yakalama izni** | Android'in sistem sesi yakalamaya izin verme yolu. Yalnız ses kullanılır; ekranın kendisi kaydedilmez. Canlı kayıt, uygulamanın çizdiği sahneyi saklar. |
| **Diğer uygulamaların üzerinde göster** | Yalnız yüzen pencere için. |
| **Bildirim erişimi** | Yalnız çalan parçayı (ad, kapak, konum) okumak için. Bildirimleriniz okunmaz. |
| **Kamera** | Yalnız kamera katmanı eklerseniz ve eşleşme QR kodunu okutmak için. |
| **Yakındaki cihazlar (Bluetooth)** | Yalnız Bluetooth MIDI denetleyici bağlamak için. |
| **Kalite** | Her değişiklikte 5.734 otomatik test; gerçek telefonlarda ve Android emülatöründe denendi. |
| **İndirme** | APK'lar GitHub Sürümler sayfasında SHA-256 sağlamasıyla. Uygulama kendi kendine hiçbir şey kurmaz. |

### Durum

Android uygulaması masaüstüyle birlikte ve aynı sürüm numarasıyla yayınlanır: v4.0.1'den itibaren APK,
[Sürümler](https://github.com/CaYatur/SoundVisualizer/releases/latest) sayfasında masaüstü dosyalarının
yanında, SHA-256 sağlamasıyla durur. Android 10 ya da üstü ve güncel bir Android System WebView gerekir;
uygulama yeni sürüm çıkınca haber verir.

---

## v4'te yeni

- **Tek model ve yeni bir panel.** Her sahne, şablon ve kayıtlı görünüm artık bir katman listesi;
  panel görüntünün çevresine yeniden kuruldu: Sahne, Canlı, Zaman, Stüdyo ve Çıktı sayfaları, yalnız
  seçili katmanın okuduğunu gösteren bir denetçi, bütün sahne için geri al ve yinele, katman
  ayarlarını da bulan arama, <kbd>?</kbd> ile kısayol listesi ve boyutu ayarlanabilen paneller. v3
  ayarları ilk açılışta bir kez, yedeği alınarak dönüştürülüyor. [→ Yönetici paneli](#yönetici-paneli)
- **Görüntü mikseri gibi kurulmuş bir Canlı sayfası.** Adlandırılabilir sahne grupları ve F tuşlarıyla sahne ızgarası, Sırada
  ve Canlı ekranları ve bir **T-bar**: çekerek sıradaki sahneyi elle karıştırın, yarıda bırakıp iki
  sahnenin karışımını istediğiniz kadar tutun, başa döndürüp hiçbir şeyi baştan başlatmadan
  değişikliği geri alın. AL düğmesi aynı geçişi kendi süresinde yapıyor. Çubuk **OSC / Companion**
  üzerinden bir donanım fader'ı da olabiliyor (`show/tbar`). [→ Gösteri denetimi](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc)
- **Uygulamaya benzeyen telefon kumandası.** Beş sayfa — Canlı, Sahneler, Katmanlar, Görünüm ve
  Ses — panelin kendi temasında, kendi jetonuyla Wi-Fi üzerinden. Karartma her sayfada tek dokunuş.
  Kendi kumandasını yazmak isteyen için protokol belgelendi. [→ Çıkışlar](#çıkışlar-ekranlar-obs-spout-ve-syphon)
- **Çok geçişli Studio shader'ları.** Bir shader'ı `//@pass` işaretleriyle A–D tamponlarına ve bir
  görüntü geçişine bölün; tamponlar önceki karelerini saklıyor, 1'in üstündeki değerleri tutuyor ve
  çözünürlük değişiminden etkilenmiyor. Çok tamponlu shader kodu geçiş geçiş yapıştırılabiliyor,
  `PASSES` içeren ISF dosyaları gerçek geçişler olarak geliyor; yerleşik **Mürekkep Akışı** tek
  geçişin yapamadığını gösteriyor. [→ Studio](#studio--kendi-shaderınızı-yazın)
- **Vuruşa göre oynayan video.** Video katmanında hız (0,25–4×), giriş ve çıkış noktaları, 1–32
  vuruşluk **vuruşa kilitli döngü** (bölümü o kadar vuruşa sığdıran hızla) ve her çıkışta canlı sarma yapan konum kaydırıcısı var. Dışa
  aktarım kare kare aynı kalıyor. [→ Medya katmanı](#logo-görseller-ve-medya-katmanı)
- **Uyarlanır çözünürlük.** Ağır bir sahne ekrana yetişemeyince çizim çözünürlüğü biraz iniyor,
  pay olunca geri çıkıyor. Ölçüldü (sekiz katmanlı sahne, 2560×1600, 75 Hz ekran): **kapalı 56,4 fps,
  açık 72,4 fps**. MilkDrop, izler ve parçacıklar basamakta baştan başlamıyor. [→ Güç ve performans](#güvenilirlik-güç-ve-güncellemeler)
- **Çalışırken akıcı kalan panel.** Ayar, opaklık sürüklemek ya da katmanlar arasında gezinmek paneli
  artık takmıyor: yedi katmanlı sahnede kaydırıcı sürüklerken 33,6 → 59,6 fps, opaklık sürüklerken
  37 → 74 fps, bir önceki sürümle karşılaştırıldı.
- **Baştan yazılan Düzen Editörü.** Çalışan geri alma, çoklu seçim, hizalama ve dağıtma, öğe
  listesinden kilitleme ve gizleme, Shift ile tek eksende sürükleme ve F1'de kısayol listesi.
  [→ Düzen editörü](#yayın-düzeni-editörü)
- **Başlamak için daha çok şey.** 71 görselleştirici modu ve 51 arkaplan (19'u yeni), 60 CaYaDev
  MilkDrop preseti (4'ü yeni), 44 yerleşik GLSL shader; her mod seçicide gerçekten çizilmiş bir
  önizleme var.
- **İlk açılışta hazır.** Boş Canlı sayfasındaki tek düğme sekiz örnek sahne kuruyor (F1–F8); siz
  daha hiçbir şey kaydetmeden sahne ızgarası, AL, T-bar ve Otomatik VJ çalışıyor.
- **Kendi başına çalışan MilkDrop katmanları.** Her MilkDrop katmanı kendi presetini tutup kendi
  aralığında, saniye ya da ölçüyle ilerleyebiliyor; ötekiler kendi presetlerinde kalıyor. Her ekran,
  Spout/Syphon ve yedek makine katman başına aynı seçimi gösteriyor. [→ MilkDrop](#milkdrop)
- **Gösteri için zaman çizelgesi.** Sekmelerde birden çok çizelge, klipleri kayıtlı sahnelerinize hiç
  dokunmayan bir **Timeline kullan** anahtarı, siz **GO**'ya basana dek bekleyen cue işaretleri, ve
  gelen **MIDI Zaman Kodu**nu takip.
  [→ Gösteri kontrolü](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc)
- **Medya katmanında yeşil perde ve ekran yakalama.** Taşma bastırmalı ve kenar yumuşatmalı renk
  anahtarı; kaynak olarak bu bilgisayarın bir ekranı ya da penceresi, seçtiğiniz yenileme hızıyla ve
  OBS katmanına aktarılarak. [→ Medya katmanı](#logo-görseller-ve-medya-katmanı)
- **LED şeritler, matrisler ve ışık masaları.** Art-Net'in yanında **sACN** ve **WLED** (keşifli DDP
  ve WLED Ses Senkronu), yılan dizilimli matris kipi, ve bir ışık masasının uygulamayı sürebilmesi
  için **Art-Net girişi**. [→ Işık](#rgb-aydınlatma-dynamic-lighting-openrgb-ve-art-net)
- **Düzeneğin geri kalanına bağlantılar.** Home Assistant keşifli MQTT, OpenAPI belgeli HTTP API,
  bir Bitfocus Companion modülü, APC40 mkII, Launchpad, nanoKONTROL2 ve Push 2 için LED geri
  bildirimli denetleyici haritaları, MIDI saati çıkışı, Ableton Link'ten ya da bir MIDI saatinden
  tempo, ve oyun kumandaları. [→ MQTT](#mqtt--home-assistant)
- **Renk düzeltme ve ölçüm.** Ton Eşleme (ACES / AgX) ve 3B LUT (`.cube`) efektleri, aynı zamanda
  modülasyon kaynağı olan bir LUFS ölçeri (BS.1770), iki adım sıralayıcı, ve 11 yeni görselleştirici
  modu arasında Reaksiyon-Difüzyon. [→ Efektler](#katmanlar-maskeler-ve-efektler)
- **Sözcük sözcük zamanlanan şarkı sözleri.** Her sözcüğün üstünden geçen karaoke dolgusu, uzatılan
  heceler, düzenleyicide zamanlama araçları, ve eklediğiniz bir sağlayıcıdan önce şarkının yanındaki
  dosyaya ve dosyanın kendi etiketlerine bakan isteğe bağlı arama.
  [→ Şarkı sözü](#metin-şarkı-sözü-ve-çalan-parça)
- **Taşınabilen ve toparlanabilen bir gösteri.** Sahneleri ve kullandıkları her dosyayı taşıyan bir
  **tam yedek** (`.svbackup`), bir gösterinin kullanabileceği her videoyu ve MilkDrop dokusunu alan bir
  yedek makine, çökmeden sonra bozuk ayar dosyasını onaran dönen anlık kopyalar, dönebileceğiniz son
  12 oturumun kapanış hâli, ve boşta ekran koruyucu.
- **Varsayılan olarak daha güvenli.** Başka bir site kumanda sayfasını çerçeveye alamıyor, sayfa
  çerezi HttpOnly, ve yayın sunucusu video aralıklarını uygulamanın kendi oynatıcısıyla aynı kurallarla
  yanıtlıyor.

v3.1.7'den bu yana her değişiklik, konusuna göre ve çekme isteğiyle birlikte,
[ROADMAP'in v4.0.0 bölümünde](ROADMAP.md#what-changed-since-v317) (İngilizce) ve
[CHANGELOG.md](CHANGELOG.md) dosyasında.

---

## v4.0.2'de yeni

- **111 görselleştirici modu ve 65 arkaplan**: 34'ü ve 14'ü yeni. Sade göstergelerden (10 bantlı
  ekolayzer, LED halka) ışıklı 3B sahnelere (mücevher, krom damlalar, 3B bar halkası) ve üretken
  parçalara (akışkan boya, Yaşam Oyunu, ferrosıvı). [→ Görselleştiriciler](#görselleştirici-modları-ve-arkaplanlar)
- **Görüntü web kamerası, ses mikrofon olarak** (Windows). Discord ve kamera kabul eden öteki
  uygulamalar için **sanal kamera**, kurulu kablonuz için **Ses Kablosuna Aktar**.
  [→ Çıkışlar](#çıkışlar-ekranlar-obs-spout-ve-syphon)
- **Flaş Güvenliği** her canlı çıkışın son görüntüsünü ölçer ve saniyede üçten fazla yanıp sönen alanı
  kısar. Yeni kurulumda açıktır, var olan kurulumu değiştirmez. [→ Yönetici paneli](#yönetici-paneli)
- **Tek vuruş saati.** MIDI saati, Ableton Link ve vuruşa dokunma artık yalnız BPM'i değil ölçünün
  yerini de veriyor. Link oturumu dinleyebilir ya da oturuma katılabilir; yalnız dinleyen **DJ ağı**
  kaynağı deneyseldir. [→ Gösteri denetimi](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc)
- **Sahne grupları, gösteri listesi ve sahne paketleri.** Her etkinliğin sahnelerini kendi grubunda
  tutun, notlu adımlarla ilerleyin, sahneleri kullandıkları bütün dosyalarla tek `.svscenes`
  dosyasında gönderin.
- **MilkDrop 3 presetleri MilkDrop 3'e çok daha yakın çiziliyor**: karışım desenleriyle `.milk2` çift
  presetleri, 8–17 numaralı dalga kipleri ve presetlere gömülü sprite'lar. [→ MilkDrop](#milkdrop)
- **3B geometri**: OBJ modelleri, malzemeler, yansımalar ve alan derinliği; ve bir katmanı başka bir
  katmanla bükme. [→ 3B geometri](#3b-geometri-ve-formüller)
- **Telefon uygulamasına** Android TV, canlı kayıt, televizyon ya da projektör çıkışı, ekran koruyucu ve
  canlı duvar kâğıdı, MIDI denetleyiciler ve sahneye dokunma geldi. [→ Android](#telefonunuzda-android)
- **Ekran döndürme ve video duvarı** (siz açana kadar kapalı) — dik asılan ekran için çıkışı 90, 180
  ya da 270 derece döndürün; video duvarının çerçeve boşluğunu milimetre olarak girin, çizgiler
  panelden panele kırılmadan geçsin. Bütün duvarı tek sinyal besleyebilir ya da her ekran bir paneli
  alabilir; yerinde ayar için hizalama deseni var. Gerçek bir duvarda henüz denenmedi.
- **Kulüp kipi** (siz açana kadar kapalı) — müzik durduktan 0,5-30 saniye sonra bütün çıkışları
  siyaha keser, ilk sesle geri açar; Ableton Link ya da MIDI saati saymayı sürdürse de. İsterseniz
  şarkının sakin bölümünü, yükselişini ve drop'unu da izler: sakin bölümde sert efektler susar,
  drop'tan sonra görüntü vuruşta parlar. Bölümler bastan bulunur; bası hiç kesilmeyen parçada
  bölüm yoktur.
  [→ Gösteri güvencesi](#gösteri-güvencesi-gösteri-öncesi-denetim-yedeklilik-ve-ses-köprüsü)
- **Windows'un engellediği yerde de açılıyor.** Bazı bilgisayarlarda kurulum klasörü uygulamanın korumalı
  süreçlerine okuma izni vermiyordu ve pencere açılmıyordu; kurulum, taşınabilir sürüm ve uygulama
  artık bu izni veriyor.
- **Daha sağlam ve hızlı**: kayıtlar ve ayarlar başarısız bir yazmada kaybolmuyor, zaman çizelgesi
  sahneleri donmadan başlıyor, panel simge durumundayken gösteri sürüyor ve Bulanıklık efekti küçük bir
  tümleşik GPU'da 1080p'de 35'ten 62 fps'ye çıktı.

Çekme istekleriyle birlikte tam liste [CHANGELOG.md](CHANGELOG.md) dosyasında (İngilizce).

---

## Neden CaYaDev SoundVisualizer

- **Windows'ta Stereo Mix yok, sanal kablo yok.** Sistem sesi doğrudan hoparlörden ya da
  kulaklıktan yakalanıyor (WASAPI loopback), mikrofon ve hat girişleriyle birlikte — ya da **tek bir
  uygulamadan**: görseller Spotify'ı izler, oyunu ve sesli sohbeti duymaz. Uygulama başına yakalama
  Linux'ta da çalışıyor. [→ Ses](#ses-yakalama-ve-çözümleme)
- **Her ekran, tek motor.** Seçtiğiniz her ekranda tam ekran pencere, saydam bir **OBS tarayıcı
  kaynağı**, Resolume, TouchDesigner ve MadMapper için **Spout / Syphon**, ve bir **telefon
  kumandası** — hepsi aynı görüntüyü çiziyor. [→ Çıkışlar](#çıkışlar-ekranlar-obs-spout-ve-syphon)
- **Presetlerinizi gerçekten çalıştıran MilkDrop.** Kare ve piksel denklemleri, warp ağı, GLSL'e
  çevrilen HLSL shader'lar; **10.347 gerçek presetle** ve kare kare bir MilkDrop 2 başvuru
  çizicisiyle ölçüldü. Bütün kütüphaneleri içe aktarın, küçük resimlerle gezin, presetleri canlı
  düzenleyin ya da yenilerini üretin. Kendi yaptığımız **60 CaYaDev preseti** yerleşik geliyor;
  CC BY 4.0 ile her MilkDrop oynatıcısında ücretsiz kullanılabilir. [→ MilkDrop](#milkdrop)
- **Tek bir efekt değil, bir birleştirici.** Sınırsız katman, 17 karışım kipi, maskeler, A/B
  geçiş sürgüsü, katman başına ya da tüm kareye 47 GPU efekti, ve LFO'ları, zarfları ve canlı ses
  çözümlemesini herhangi bir ayara yönlendiren bir modülasyon matrisi.
  [→ Katmanlar](#katmanlar-maskeler-ve-efektler)
- **Başka uygulamaları ve web'i içeri alın.** **Spout / Syphon girişi** TouchDesigner, Resolume, OBS
  ya da bir kamera uygulamasının görüntüsünü GPU üzerinden bir katmana koyar; **web sayfası katmanı**
  uyarıları, sohbeti, bir skor tabelasını ya da saati ekler — yalıtılmış olarak ve her çıkışta.
  [→ Medya katmanı](#logo-görseller-ve-medya-katmanı)
- **Canlı gösteri için yapıldı.** Otomasyon şeritli bir **zaman çizelgesi**, vuruşa hizalı
  ateşlenen bir **klip destesi**, sahneleri ölçüde değiştiren **Otomatik VJ**, tap tempo, **MIDI** ve
  **OSC**. [→ Gösteri kontrolü](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc)
- **Sahneye hazır.** Köşe sabitleme, ağ bükme ve çok projektörlü kurulumlar için yumuşak kenar
  harmanlamalı projeksiyon haritalama; pikselleri kare olmayan LED duvarlar için **basıklık
  düzeltme**. [→ Sahne](#sahne-projeksiyon-haritalama-ve-basıklık-düzeltme)
- **Durmayan bir gösteri.** Kapılar açılmadan önce bir **Gösteri Öncesi Denetim**, ve aynı görüntüyü
  çizen, ana makine çökünce 0,4–0,5 sn'de devralan **sıcak yedek** ikinci bir makine; ışıkları yalnız tek
  makine sürer. Bir **ses köprüsü** ikisini de tek bir yakalamadan besler.
  [→ Gösteri güvencesi](#gösteri-güvencesi-gösteri-öncesi-denetim-yedeklilik-ve-ses-köprüsü)
- **Işıklarınız müziği izler.** **Windows Dynamic Lighting**, her platformda **OpenRGB** ve **Art-Net /
  DMX**, hepsi tek bir çiziciyle — renklerini MilkDrop görüntüsünden bile alabilirler. [→ Aydınlatma](#rgb-aydınlatma-dynamic-lighting-openrgb-ve-art-net)
- **Yayınlarınız için bir video stüdyosu.** Kare kare **12 biçimde çevrimdışı dışa aktarma** —
  H.264 ve H.265 (10 bit dahil), ProRes 422 HQ, alfalı ProRes 4444 ve VP9, DNxHR, GIF, APNG, PNG ya
  da OpenEXR kareleri — H.264, H.265 ve VP9 öncekinden yaklaşık üç kat hızlı, renkler ekrandakiyle aynı. YouTube,
  Reels / Shorts, Instagram, **Spotify Canvas** döngüsü ve Twitch katmanı için tek tıkla profiller,
  toplu kuyruk, **kesintisiz döngüler**, **YouTube bölümleri** ve **küçük resim**, Başlık ve Kapanış
  Kartları, albüm kapaklı **Çalan Parça** kartı ve zamanlı **şarkı sözleri** (LRC / SRT).
  [→ Dışa aktarma](#kayıt-ve-video-dışa-aktarma)
- **Yayın karesini elle kurun.** **Düzen Editörü** çıkışı 16:9, 9:16 ya da 1:1 gösterir: barları,
  logoyu, yazıyı ve Çalan Parça kartını sürükleyin; yaslama, SMPTE / EBU güvenli alanları ve kısa
  video kılavuzlarıyla. Açılış animasyonları, vuruşla logo değiştirme, yayın yazı biçemleri ve
  dosya olarak kaydedilen düzenler. Yerleştirdiğiniz neyse dışa aktarım onu çizer; piksel piksel
  denetlendi. [→ Düzen editörü](#yayın-düzeni-editörü)
- **Yapay zekâya hazır.** 108 araçlı yerel bir **MCP sunucusu**; Claude, Codex, Cursor ve diğer
  ajanlar gösteriyi okur, sahne kurar ve çıkışları yönetir — beş izin düzeyinin ardında, yalnız
  `127.0.0.1` üzerinde. [→ MCP](#mcp--bir-yapay-zekâ-ajanıyla-kontrol)
- **Gizli ve çevrimdışı.** Hesap yok, telemetri yok, bulut yok. Uygulamanın kendiliğinden yaptığı
  tek çağrı GitHub'ın son sürüm denetimi; onu da kapatabilirsiniz.
  [→ Gizlilik](#gizlilik-ve-güvenlik)

---

## Hızlı başlangıç

<a id="kurulum"></a>

### İndir

Son derlemeyi **[Sürümler](https://github.com/CaYatur/SoundVisualizer/releases/latest)** sayfasından alın.
En yeni sürüm v4.0.2. v3.1.7 ya da daha eskisinden geçiyorsanız elle indirin: eski güncelleyici kurulum
dosyasını başlatamıyor. Ayarlar bir kez v4 biçimine dönüşür, eski dosya `settings.v3-backup.json`
olarak saklanır.

| Platform | Dosya | Not |
|---|---|---|
| **Windows 10 / 11** | `…-windows-setup.exe` | Önerilen. Işıklar arka planda da çalışsın diye Dynamic Lighting kimliğini kaydeder ve kendini güncelleyebilir. |
| Windows, taşınabilir | `…-windows-portable.exe` | Kurulum yok. Dynamic Lighting yalnız uygulama odaktayken çalışır. |
| **macOS** (Apple Silicon) | `…-macos-arm64.dmg` / `.zip` | İmzasız — bkz. [macOS'ta ilk açılış](#macosta-ilk-açılış). Sistem sesi yerleşik olarak yakalanır (macOS 13+, Ekran Kaydı izni); BlackHole gibi sanal bir aygıt yalnız yedektir. **Yerleşik yakalama sessiz kalırsa (macOS 27.2.1 olan bir Mac'te görüldü, [#1283](https://github.com/CaYatur/SoundVisualizer/issues/1283)) uygulama Core Audio dinlemesine geçer ve bir kez Sistem Sesi Kaydı izni ister; bu geçiş o fiziksel Mac'te denendi ve çalıştı.** |
| **Linux** (x64) | `…-linux-x86_64.AppImage` / `…-linux-amd64.deb` | PulseAudio ya da PipeWire gerekir. AppImage kendini güncelleyebilir. |
| **Android** 10+ | `…-android.apk` | Telefon ve tablet, [aşağıda](#telefonunuzda-android). Dosyadan kurulur; yeni sürüm çıkınca uygulama haber verir. |

**winget ile (Windows 10 / 11).** Aynı kurulum dosyasını kurar:

```powershell
winget install --id CaYaDev.SoundVisualizer -e
```

Sonradan güncellemek için `winget upgrade --id CaYaDev.SoundVisualizer -e`. Windows bir kez yönetici
izni ister. Yeni sürüm winget'e, Sürümler sayfasında göründükten biraz sonra gelir.

Başka hiçbir şey kurmanız gerekmiyor: ses yardımcısı uygulamanın kendi ikili dosyasıyla çalışıyor.

### Tarayıcıda deneyin

**[app.cayadev.com/soundvisualizer](https://app.cayadev.com/soundvisualizer/)** aynı görsel motoru tarayıcıda, hiçbir şey
kurmadan çalıştırır. Bir ses dosyası açın, bir sekmenin sesini paylaşın ya da mikrofonu kullanın; katman ekleyin, MilkDrop
presetlerini ve şablonları deneyin, kendi preset ve medyanızı içeri aktarın, video dışa aktarın.
Tarayıcı sistem sesini yakalayamaz, başka ekranlarda çıkış penceresi açamaz ve telefona bağlanamaz;
bunlar masaüstü uygulamasında.

### İlk çalıştırma

Yeni bir kurulumda uygulama kısa ve isteğe bağlı bir karşılamayla açılır: sesin nereden geleceğini
seçin (bilgisayarın sesi, bir uygulama, mikrofon ya da örnek ses), görselleştirme tek tıkla açılır.
Sonra Android telefonunuzu bağlamak isteyip istemediğinizi sorar: evet derseniz uygulamayı indiren bir
QR kod, kurulum adımları ve bağlantılar çıkar; kurulumdan sonra telefon aynı pencerede eşleşir.
Ardından ana denetimleri gösteren kısa bir tur gelir. **Atla** ya da **Esc** ikisini de kalıcı olarak
kapatır; **Ayarlar → Uygulama → İlk Açılış** turu yeniden oynatır ya da karşılamayı geri getirir.
Güncelleme alan kurulumlar ikisini de görmez. Telefon uygulamasının da kendi karşılaması ve turu
var; bilgisayarla bağlanmak isteyip istemediğinizi sorar ve **Ayarlar → PC'ye Bağlan**'ı açar.

1. Üstteki **Ekranlar** menüsünden bir ya da **birkaç** ekran, sonra **Ses** altında bir ya da daha
   fazla **ses kaynağı** seçin.
2. **Görselleştirmeyi Aç**'a tıklayın. Görüntü seçili her ekranda tam ekran açılır.
3. Sağdaki her şeyi değiştirin — anında uygulanır ve kendini kaydeder.
4. Ya da hazır bir görünümden başlayın: **Kitaplık → Şablon**'da 83 hazır şablon var.
5. Yayın için **Çıkış → Yayın Çıkışı (OBS / Web)**'nı açın ve adresi bir OBS **Tarayıcı Kaynağı**na yapıştırın.
6. Tüm pencereleri kapatmak için herhangi bir görselleştirme penceresinde **ESC**'ye basın.

Yeni misiniz? **[Kullanım kılavuzu](docs/GUIDE.tr.md)** kurulumdan ilk gösteriye kadar kısa adımlarla
anlatıyor. Daha fazlası için: **[modülasyon tarifleri](docs/MODULATION-COOKBOOK.md)**
kopyalayabileceğiniz yönlendirmeleri, **[shader yazım kılavuzu](docs/SHADER-GUIDE.md)** Stüdyo'da
kendi görselinizi yazmayı anlatıyor (ikisi İngilizce).

### Kaynaktan çalıştırma

**[Node.js](https://nodejs.org/) 20 ya da üstü** (CI 20 ve 22'yi sınıyor) ve Git gerekir.

```bash
git clone https://github.com/CaYatur/SoundVisualizer.git
cd SoundVisualizer
npm install
npm start
```

`npm install`, yerel `audify` ses modülünü Electron için kendiliğinden yeniden derler
(`postinstall`). Ses yardımcısı `INVALID_HELPER_OUTPUT` derse `npm run rebuild:audio`, ardından
`npm run check:runtime` çalıştırın. Sertifikaları bozan bir kurumsal vekil sunucunun arkasındaysanız
`npm install`'dan önce `NODE_OPTIONS=--use-system-ca` verin. DevTools açık geliştirici kipi:
`npm run dev`.

---

## Kimin için

| Siz… | Elde ettiğiniz |
|---|---|
| **Yayıncıysanız** | OBS'e tarayıcı kaynağı olarak saydam bir katman, albüm kapaklı Çalan Parça kartı, şarkı sözleri, uyarılar ve sohbet için bir web sayfası katmanı, ve yayının ortasında sahne değiştirmek için bir telefon kumandası ve Stream Deck modülü (Bitfocus Companion). OBS başka bir bilgisayardayken de çalışır. |
| **VJ ya da sahne sanatçısıysanız** | Canlı sayfasında T-bar, zaman çizelgesi, vuruşa hizalı ateşlenen klip destesi, ölçüde Otomatik VJ, LED geri bildirimli MIDI denetleyici haritaları, OSC, karartma, Resolume ya da TouchDesigner ile iki yönlü Spout/Syphon, ve her projektörde tam ekran çıkış. |
| **Müzik yapımcısı ya da plak şirketiyseniz** | Parçanızdan 12 biçimde kare kare video dışa aktarma, YouTube, Shorts ve Spotify Canvas için tek tıkla profiller, logonuz ve parça adıyla sade müzik videosu düzenleri, onları yerleştirmek için bir düzen editörü, Başlık ve Kapanış Kartları, YouTube bölümleri ve küçük resim, ve canlı çıkış için bir kayıt aracı. |
| **Mekân, etkinlik ya da enstalasyonsanız** | Projeksiyon haritalama, kenar harmanlama, LED duvarlar için basıklık düzeltme, GO ile cue işaretleri ve MIDI Zaman Kodu, ışık masasından Art-Net girişi, gösteri öncesi denetim, sıcak yedek olarak ikinci bir makine, gösterinin tam yedeği, kaza koruması, çökme kurtarma ve gösterinin ortasında asla uyumayan bir ekran. |
| **RGB ya da ortam ışığı meraklısıysanız** | Müzikle sürülen Windows Dynamic Lighting, OpenRGB, WLED, sACN ve Art-Net/DMX; Home Assistant için MQTT; arka plan görselleri için ekran koruyucu tadında bir şablon grubu. |
| **MilkDrop hayranıysanız** | `.milk` ve `.milk2` yükleyen, bütün kütüphaneleri içe aktaran, küçük resim gösteren, favori, puan ve etiket tutan, presetleri düzenleyip üretmenizi sağlayan ve kendi yaptığımız 60 CaYaDev presetiyle gelen bir MilkDrop motoru. |
| **Geliştirici ya da yapay zekâ meraklısıysanız** | Çok geçişli tamponlu, Shadertoy ve ISF içe aktarmalı bir GLSL düzenleyici, 108 araçlı bir MCP sunucusu, OpenAPI belgeli HTTP API, belgelenmiş kumanda protokolü ve yapılandırma, ve satır değil cevap denetleyen 4.500'ü aşkın test. |

---

## Tüm özellikler, ayrıntısıyla

Yukarısı kısa sürümdü. Aşağısı, kategori kategori tam liste.

- [Ses yakalama ve çözümleme](#ses-yakalama-ve-çözümleme)
- [Görselleştirici modları ve arkaplanlar](#görselleştirici-modları-ve-arkaplanlar)
- [MilkDrop](#milkdrop)
- [Katmanlar, maskeler ve efektler](#katmanlar-maskeler-ve-efektler)
- [Modülasyon](#modülasyon)
- [3B geometri ve formüller](#3b-geometri-ve-formüller)
- [Studio — kendi shader'ınızı yazın](#studio--kendi-shaderınızı-yazın)
- [Sahneler, şablonlar, geçişler ve renk](#sahneler-şablonlar-geçişler-ve-renk)
- [Metin, şarkı sözü ve Çalan Parça](#metin-şarkı-sözü-ve-çalan-parça)
- [Logo, görseller ve medya katmanı](#logo-görseller-ve-medya-katmanı)
- [Yayın düzeni editörü](#yayın-düzeni-editörü)
- [Gösteri kontrolü: zaman çizelgesi, klip destesi, Otomatik VJ, MIDI ve OSC](#gösteri-kontrolü-zaman-çizelgesi-klip-destesi-otomatik-vj-midi-ve-osc)
- [Çıkışlar: ekranlar, OBS, Spout ve Syphon](#çıkışlar-ekranlar-obs-spout-ve-syphon)
- [Sahne: projeksiyon haritalama ve basıklık düzeltme](#sahne-projeksiyon-haritalama-ve-basıklık-düzeltme)
- [RGB aydınlatma: Dynamic Lighting, OpenRGB ve Art-Net](#rgb-aydınlatma-dynamic-lighting-openrgb-ve-art-net)
- [Kayıt ve video dışa aktarma](#kayıt-ve-video-dışa-aktarma)
- [MCP — bir yapay zekâ ajanıyla kontrol](#mcp--bir-yapay-zekâ-ajanıyla-kontrol)
- [Yönetici paneli](#yönetici-paneli)
- [Güvenilirlik, güç ve güncellemeler](#güvenilirlik-güç-ve-güncellemeler)
- [Gösteri güvencesi: gösteri öncesi denetim, yedeklilik ve ses köprüsü](#gösteri-güvencesi-gösteri-öncesi-denetim-yedeklilik-ve-ses-köprüsü)
- [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik)

---

### Ses yakalama ve çözümleme

<div align="center">

| Canlı ölçerler | Kroma çemberi |
|:---:|:---:|
| ![Derin çözümleme paneli](docs/screenshots/panel-analysis.png) | ![Kroma çemberi](docs/screenshots/scene-chroma.png) |

</div>

**Kaynaklar**

- **Sistem çıkışı** — hoparlör ya da kulaklık loopback'i. "Stereo Mix" gerekmez.
- **Mikrofonlar ve hat girişleri**, aynı yoldan yakalanır.
- **Tek tek uygulamalar** (Windows) — WASAPI süreç loopback'i. Yalnız seçilen uygulamaları ya da bir
  uygulama *dışındaki* her şeyi yakalayın. Hedefler çalıştırılabilir dosya adıyla saklanır: yeniden
  başlayan bir uygulama kendiliğinden yeniden bağlanır, henüz açılmamış bir uygulama açılınca
  yakalanır. Windows 20348 ya da üstü gerekir. Linux'ta PulseAudio'nun akış başına
  izleyicileri kullanılıyor (pulseaudio-utils'ten `pactl` ve `parec`). macOS 13+'da ScreenCaptureKit
  kullanılıyor ve Ekran Kaydı izni gerekiyor; gerçek bir Mac'te (M2 Pro, macOS 27.2) bir uygulama
  hariç tutulunca onun tonu karışımdan çıktı, öteki uygulamanınki duyuldu.
  Seçicideki her uygulamanın yanında canlı bir seviye göstergesi var; seçmeden önce
  hangisinin ses çıkardığını görürsünüz.
- **Aynı anda birkaç kaynak**, çözümlemeden önce karıştırılır — "Spotify + mikrofon" tek bir seçimdir.
- **Zaman çizelgesi sesi uygulamanın içinde çözümlenir.** Çizelgedeki ses klipleri görsellere
  doğrudan uygulamanın ses grafiğinden gider; yakalama kaynağı seçili olsun olmasın çalışır ve seçili
  kaynağın yerine geçmez, onunla karışır. Duyulan çıkış değişmez; yayın ve kayıt yazılımları sesi
  yine yakalar. Uygulama kendi sesini iki kez duymaz: Windows'ta (yapı 20348+) gösteride çizelge
  sesi varken varsayılan sistem çıkışı *bu uygulama hariç* yakalanır (süreç loopback'i, hariç tutma
  kipi); macOS ve Linux'ta sistem çıkışı (sanal aygıt ya da monitör kaynağı) uygulamanın sesini zaten
  taşıyorsa iç ses üstüne eklenmez. Windows'taki hariç tutma Ayarlar → Ses Kaynakları →
  *Kendi Sesini Sistem Sesinden Hariç Tut* ile kapatılır.
- **Kaynak yoksa donma yok.** Kaynak seçili değilse ya da akış durursa tayf ve dalga son karede
  kalmaz, yarım saniye kadar içinde yumuşakça sessizliğe iner; vuruş ve boşta hareketleri ile
  MilkDrop sürer, ilk karede her şey kaldığı yerden devam eder.
- **İki kanal da görsellere ulaşıyor**. Her kare tek kanallı karışımın yanında sol ve
  sağ kanalı da taşıyor; stereo genişlik, korelasyon ve Gonyometre gerçek stereo görüntüyü ölçüyor.
  v3.1.5'e kadar yakalama yardımcısı iki kanalın ortalamasını alıyordu: genişlik 0'da, korelasyon
  1'de kalıyor, Gonyometre her şarkıda dikey bir çizgi çiziyordu.
- **Kendini toparlıyor**. Yakalama yardımcısı kapanırsa ya da kareleri durursa
  (uykudan dönüş, çıkarılan bir aygıt) yakalama giderek uzayan aralıklarla yeniden kurulur ve panel
  yakalıyormuş gibi yapmak yerine "yeniden bağlanıyor" der. Takılıp çıkan bir aygıt sıkı bir döngüde
  denenmez.
- **Hassasiyet, yumuşatma ve bas vurgusu**, 50/60 Hz şebeke uğultusu koruması, ve genel, bas, orta ve
  tiz için canlı ölçerler.

**Yakalama nasıl çalışıyor.** Yakalama tarayıcı penceresinde değil **ana süreçte** çalışıyor. Bir
yardımcı aygıtı okuyor — Windows'ta WASAPI loopback, macOS'ta CoreAudio, Linux'ta PulseAudio ya da
PipeWire — FFT'yi hesaplıyor ve kareleri her çiziciye gönderiyor.

- **macOS**'ta sistem sesi, uygulamanın yakalama yardımcısı üzerinden işletim sisteminin kendi
  ScreenCaptureKit'iyle yakalanır (macOS 13 ve üstü): sanal sürücü gerekmez, bu uygulamanın kendi sesi
  dışarıda kalır. Ekran Kaydı izni gerekir (Sistem Ayarları › Gizlilik ve Güvenlik › Ekran ve Sistem
  Sesi Kaydı); uygulama yalnız sistem ya da uygulama sesini seçtiğinizde sorar, **Ses Sorununu Çöz**
  izni isteyebilir ya da ayar sayfasını açabilir. **BlackHole** gibi sanal bir aygıt yalnız yerleşik yol
  kullanılamadığında yedektir. Mikrofonlar doğrudan çalışır. Gerçek bir Mac'te (M2 Pro, macOS 27.2)
  denendi: deneme tonu sistem karışımında ve uygulamada duyuldu. O Mac'te ScreenCaptureKit ses
  vermediğinde uygulama Core Audio dinlemesine geçti ve denetimin bütün satırları geçti.
- **Linux**'ta sistem sesi, çıkış aygıtınızın PulseAudio ya da PipeWire **monitor** kaynağıdır. Bu bir
  *giriş* aygıtıdır; uygulama onu loopback olarak işaretler ve varsayılan olarak tercih eder.

**Tayf ölçümü.** Barlar tahmin edilmiyor, ölçülüyor.

- **Frekans ölçeği** — logaritmik, doğrusal, mel ya da bark.
- **Genlik ölçeği** — doğrusal ya da desibel; taban −24 ile −96 dB arasında ayarlanabilir. Sessiz
  ayrıntıyı tabana yapışık değil görünür kılan dB'dir.
- **Balistik** — ayrı yükselme ve bırakma; barlar hızla çıkar, yumuşakça iner. Kare hızından bağımsız.
- **Komşu yayılması** (tepeleri düzleştirmeden genişletir) ve **profil yumuşatma** (simetrik komşu
  ortalaması).
- Oktav başına dB cinsinden **tayf eğimi**, 1 kHz'de nötr; üst uç hep ölü kalmasın diye.
- Bir FFT kutusundan dar bantlar bandın merkez frekansında ara değerlendiriliyor; komşu barlar tek bir
  kutuyu paylaşmak yerine kendi değerlerini okuyor. Motoru 27 test kapsıyor, bar profilinde basamak
  olmadığını doğrulayan bir test dahil.

**Derin çözümleme.** Her ölçümün canlı bir ölçeri var ve her biri modülasyon kaynağı olarak
kullanılabiliyor.

- Sabit-Q kroma vektöründen **müzikal ton ve akor** — FFT kutuları yerine bir Goertzel filtre
  bankası, çünkü 2048 örnekte bas bölgesi kutularla ayrıştırılamıyor — Krumhansl-Schmuckler ton
  profilleri ve akor şablonlarıyla.
- YIN ile **perde izleme**.
- **Harmonik / vurmalı ayrıştırma**, ve kick, snare ve hi-hat için bant başına vuruş algılayıcıları.
- **Tayf tanımlayıcıları** — ağırlık merkezi, rolloff, düzlük, crest.
- **Ses yüksekliği, dinamik, gerçek tepe, stereo genişlik, korelasyon ve orta/yan bantlar.**
- **LUFS ölçeri** (ITU-R BS.1770 / EBU R128): anlık, kısa süreli ve geçitli entegre gürlük; anlık
  gürlük modülasyon kaynağı olarak da kullanılabiliyor. Uygulamanın önizleme karelerini okuduğu için
  sertifikalı değil, izleme amaçlı bir ölçer.
- Sessizlik algılama, otomatik kazanç ve kayan bir tayf geçmişi tamponu.

**Tempo.** BPM bir periyot histogramından tahmin ediliyor (90, 120, 128, 140 ve 174 BPM'lik
sinyallere karşı ±0,5 BPM'e kadar sınandı); tap tempo ve Otomatik VJ, klip destesi ve MilkDrop'un
paylaştığı bir BPM kilidiyle.

---

### Görselleştirici modları ve arkaplanlar

<div align="center">

**111 görselleştirici modunun hepsi**

![Tüm görselleştirici modları](docs/screenshots/modes-visualizer.jpg)

**65 arkaplanın hepsi**

![Tüm arkaplanlar](docs/screenshots/modes-background.jpg)

</div>

Bu iki pafta doğrudan mod kataloğundan üretiliyor; yeni bir mod, ekran görüntüleri bir sonraki
çizilişinde kendiliğinden içlerine giriyor. (Paftalar uluslararası okuyucu için İngilizce adlarla.)
Her görselleştirici her arkaplanın üzerinde durabilir; katmanlarla her birinden istediğiniz kadar
üst üste koyabilirsiniz.

**Görselleştirici modları — 111**

- **Temel** — Barlar · Merkez · Segment (LED ekolayzer) · Nokta Matris · Şehir Silüeti (pencereleri
  yanan binalar) · Kapsül Dalga (ortadan açılan yuvarlak uçlu çubuklar; konuşma ve podcast için) ·
  Sahne Ekolayzeri (perspektifli zeminde barlar ve yansımaları) · Altıgen Tayf (bant başına yanan petek)
  · Renkli Tepeler (üst üste binen çanlar) · Sıvı Tüpler (camın içinde ışıklı sıvı) · Hoparlör (oynayan üç
  koni) · Kaset (dönen makaralar, etikette tayf) · Yatay Barlar · Kenar Barları (üst ve alt kenardan uzanır, orta boş kalır) · 10 Bant Ekolayzer
  (31 Hz – 16 kHz, yazılı) · Ses Kaydı (akan seviye çubukları)
- **Dalga formu** — Dalga (osiloskop) · Şerit (dalga geçmişi) · 3B Dalga (perspektifte yığılmış geçmiş)
  · Stereo Dalga (sol ve sağ kanal) · Çizgi Tayf · Lissajous (XY osiloskop) · Teller (her tel kendi bandıyla titrer) · Arazi (perspektif tel kafes
  manzara) · Sırt Çizgileri · DJ Dalga Formu · Sıvı Tayf (dolgulu, yumuşak eğri ve yansıması) · Nokta
  Dalgası (tayf geçmişini taşıyan perspektifli nokta örtüsü) · Işık İpeği (ince ışık tellerinden üç kumaş) ·
  Sinüs Demeti (uçları incelen eğriler) · Ekran Çerçevesi (kenarı saran, içeri kabaran çizgi; orta boş kalır)
- **Dairesel** — Çember · Dairesel Dalga · LED Halka · Işın · Yaylar (bant başına bir yay) · Fırıldak · Mandala
  (kutupsal gül eğrisi) · Kaleydoskop · Girdap · Helis · Tünel · Küre · Radar Grafiği · Neon Halkalar (bant başına
  bir halka) · Güneş Tacı (saydam çekirdeğin çevresinde aynalı yapraklar) · Sarmal Tayf · 3B Bar
  Halkası (cilalı zeminde ışıklı sütunlar) · Mücevher (ışığı kıran ve renklere ayıran kesme taş) · Krom
  Damla (birleşen sıvı metal) · Nokta Halka · Yarım Halka · Kara Delik (bükülen ışık ve dönen disk) · Plazma
  Küresi · Fraktal Küre
- **Parçacık ve olay** — Parçacık · Havai Fişek (vuruşta patlamalar) · Şimşek (basta dallanan
  yıldırımlar) · Baloncuk · Sıvı Damla (metatoplar) · Dalgalı Izgara (vuruşta yayılan halkalar) ·
  Spektrogram · Konfeti · Vuruş Pedleri · Zıplayan Toplar · Stereo İzler (her bant stereo görüntüdeki
  yerinden fırlar) · Yıldız Sıçraması (basla hızlanan, merkezden çıkan izler) · Yörüngeler (bant başına
  bir yörünge)
- **Üretken sistemler** — Akış Alanı (gürültü alanının yönlendirdiği parçacıklar) · Sürü (tayfın sürdüğü
  boid'ler) · Voronoi · Truchet · Moiré · Dalga Girişimi · İpler (vuruşlarla itilen verlet fiziği) ·
  Galaksi · DNA Sarmalı · İzometrik Şehir · Çekici Alanı (formül kitaplığından iki parametresi sese
  bağlı ayrık haritalar) · Sarkaç Dalgası · Kardioid · Reaksiyon-Difüzyon (küçük bir ızgarada basın
  beslediği mercan gibi büyüme) · Akışkan Boya (bantların ittiği, vuruşların sıçrattığı GPU akışkanı) ·
  Yaşam Oyunu (dört kural, vuruş yeni hücre eker) · Dallanan Ağaç (L-sistemi) · Kristal Büyümesi
  (kümeye yapışan tanecikler) · Üçgen Ağ (tayfın aydınlattığı Delaunay yüzleri)
- **Müzik videosu** — Çizim Yolu (hazır bir şeklin ya da elle çizdiğiniz yolun boyunca bar, diken,
  nokta ya da dalga) · Logo Topu (kenarı bir bantla şişen top, içinde logonuz ya da albüm kapağı) ·
  Işık Şeritleri · Neon Tünel · Diken Tacı · Işıklı Damlalar · Alev (dilleri tayf yükseltir) · Uçan
  Sözler (kelimeleriniz vuruşta uçar) · Neon Tüp Izgarası · Ses Arazisi (sesin son saniyeleri üstünde
  uçuş) · 3B Şelale Tayfı (zaman ve frekans yüzeyi) · Piyano Rulosu · Ferrosıvı (mıknatıslı sıvı)
- **Metin** — Metin / Şarkı Sözü · Çalan Parça
- **Ölçüm** — Osiloskop (XY) · Gonyometre (stereo faz ölçer) · Kroma Çemberi (beşli çember sırasında
  perde sınıfları, algılanan akorun kökü vurgulu) · VU Metre · Seviye Ölçer (PPM)
- **Gelişmiş motorlar** — 3B Geometri · MilkDrop · Geri Besleme (klasik sonsuz tünel görünümü) · Studio
  (kendi GLSL shader'ınız)

Bar sayısı, en düşük ve en yüksek frekans, aralık, yerleşim (alt, orta ya da tam), ayna, çizgi
kalınlığı, genlik, hassasiyet ve parlama, seçili mod için anlamlı olduklarında görünüyor. Renk sahne
paletinden, özel bir renk çiftinden ya da **gökkuşağından** geliyor. Alt kenarın üstünde
bir taban çizgisinde duran barlar aşağı doğru sönen bir **zemin yansıması** bırakabiliyor (güç ve
boy).

**Arkaplanlar — 65**

- **Akışkan** — Akışkan Gradyan (akış, dolanma, yörünge, girdap, bükülme, gren ve ses tonu kaymasıyla
  sese tepki veren bir ağ degradesi) · Mürekkep (aktıkça dönen sıvı lekeler) · Bulutsu (yumuşak gaz
  bulutları) · Dalga Katmanları (sesle kabaran dalga tepeleri) · Kutup Işıkları (dalgalanan perdeler)
  · Lav Lambası · Su Altı · Renk Bulutu (yavaş, büyük renk lekeleri: yazı için sakin bir zemin) · İpek
  · Yanardöner (rengi açıyla değişen parlak kıvrımlar)
- **Geometrik** — Retro Izgara (ufka uzanan perspektif ızgara) · Petek Izgara (merkezden yayılan bir
  dalga ve tayfla yanan hücreler) · Mozaik (frekans bandı başına bir hücre) · Koridor (size doğru
  gelen halkalar ya da çokgenler) · Sarmal · Nabız Halkaları (bas vuruşlarında ek halkalar) · Ağ
  (sürüklenen bağlı düğümler) · Alçak Poligon · Yarım Ton · İzometrik Küpler · Kağıt Katmanları
  (yumuşak gölgeli kesik kağıtlar) · Çapraz Şeritler · Nokta Deseni · Güneş Işınları · Uçuşan
  Şekiller · Hız Çizgileri · Fraktal Geçit (oyulmuş odalarda uçuş) · Oluklu Cam (oluklu camın ardında renkler)
- **Atmosfer** — Yıldız Alanı · Kar / Kor · Işık Parçacıkları (bokeh) · Dijital Yağmur · Şehir
  (pencereleri müzikle yanan paralaks silüet) · Bulutlar · Sahne Işıkları · Ateş Böcekleri · Fırtına ·
  Neon Gün Batımı (suyun üstünde dilimli güneş) · Bulut Denizi (alçak güneşin aydınlattığı hacimli
  bulutlar) · Açık Deniz · Yağmurlu Cam (arkadaki şehir ışıklarını kıran damlalar) · Fiyort (suya yansıyan karlı
  dağlar) · Kutup Gecesi · Sisli Orman · Disko Topu · Stüdyo Fonu (yazı ve logo için yumuşak ışık) · Kum Tepeleri · Gece Göğü (güçlü basta kayan yıldız)
- **Üretken zeminler** — Sıvı Metal · Plazma · Su Yüzeyi · Şeritler · Eşyükselti · Dalga Alanı ·
  Kıvılcım · Kum · Vitray · Devre Kartı · Prizma · Küre Ağı · Tel Tüneli · Petek Nabzı · Ayna Deseni
- **Diğer** — Düz Renk · Studio (kendi yazdığınız GLSL shader)

**Şeffaf arkaplan.** **Arkaplan → Şeffaf Arkaplan**'ı açın; masaüstü görselleştirici penceresinin
arkasından görünür: düz renk boyanmaz, bir arkaplan efektinin karanlık kısımları **Saydamlık Eşiği**
altında saydamlaşır. Saydamlık efekt zincirinden de geçer: bloom ve bulanıklık, pencereyi siyah bir
dikdörtgene çevirmeden boş piksellerin üzerinde parlar.

---

### MilkDrop

<div align="center">

| Küçük resimli preset kitaplığı | Canlı preset düzenleyici |
|:---:|:---:|
| ![MilkDrop paneli](docs/screenshots/panel-milkdrop.png) | ![MilkDrop preset düzenleyici](docs/screenshots/panel-mdedit.png) |

</div>

Bu uygulama için yazılmış bir MilkDrop motoru — projectM'in ya da MilkDrop'un kodunu içermiyor. Preset
dili gerçekten çalışıyor: bir sözcük çözümleyici, bir ayrıştırıcı ve JavaScript kapanışlarına
derleme; `per_frame` ve `per_pixel` denklemleri geri beslemeli bir warp ağını sürüyor; HLSL warp ve
composite shader'ları GLSL'e çevrilip GPU'da çalışıyor.

- **İddia değil, ölçüm.** projectM'in özgün ve cream-of-the-crop paketlerinden 10.347 presetlik bir
  derlemde her preset yükleniyor ve çalışıyor, 16.346 shader aşamasının hepsi derleniyor ve yaklaşık
  %98'i canlı bir görüntü veriyor. Uyum, BeatDrop'un MilkDrop 2 kaynaklarından kurulmuş bir başvuru
  çiziciye karşı kare kare denetleniyor ([`scripts/milkdrop-ref/`](scripts/milkdrop-ref/)). Derleme ve
  çizim oranı araçları da `scripts/` altında; sayılar yeniden üretilebilir.
- **MilkDrop Uyumu anahtarı** MilkDrop 2'nin kendi kurallarını izliyor — derleyicisini, ses zincirini,
  ağ dönüşümünü, varsayılan değerlerini ve sabit işlevli boru hattını. Ayrıntılar bu sayfanın sonundaki
  [MilkDrop motoru notları](#milkdrop-motoru-notları) bölümünde.
- **Uygulama kendi 60 CaYaDev MilkDrop presetiyle geliyor**, böylece motor, siz hiçbir şey içe aktarmadan ne yaptığını
  gösteriyor. Üçüncü taraf preset paketi gelmiyor.
- **CaYaDev MilkDrop Presetleri: 60 shader presetimiz uygulamaya gömülü.** Her birinde warp ve comp shader'ı var.
  Her biri MilkDrop 2'nin kendisiyle karşılaştırıldı, 90 sn kararlılık testinden geçti, 60 ve 144 Hz'te denendi
  ve giriş seviyesi bir tümleşik GPU'da 1080p'de 60 fps'ye ölçüldü. CC BY 4.0 ile her MilkDrop oynatıcısında
  ücretsiz kullanılabilirler: [`presets`](presets/README.md) klasöründen (her birinin görseliyle) ya da
  her sürümdeki zip'ten indirebilirsiniz. MilkDrop 2 asılları
  [`presets/original/md2/cayadev`](presets/original/md2/cayadev), MilkDrop 3 asılları
  [`presets/original/md3/cayadev`](presets/original/md3/cayadev) içindedir; uygulama bu asılları gömer.
  Eski derleyiciler için indirgenmiş kopyalar
  [`presets/compat/md/cayadev`](presets/compat/md/cayadev) altındadır.
- **Bütün bir kütüphaneyi içe aktarın** — bir ZIP paketinden, bir klasörden ya da bu
  bilgisayarı arayarak (Winamp, foobar2000 ve projectM klasörleri, İndirilenler, Masaüstü, Müzik,
  Belgeler). Bir şey kopyalanmadan önce ne ekleneceğini görüyorsunuz; aynıları atlanıyor; dokular da
  geliyor; klasör adları etikete dönüşebiliyor. 9.795 presetlik bir klasör yaklaşık altı saniyede içe
  aktarılıyor.
- **`.milk` ve `.milk2`** — MilkDrop 3'ün çift presetleri iki presetlerinin donmuş bir
  karışımı olarak yükleniyor; *Preset Biçimi* ayarı dosyaları MilkDrop 2 ya da MilkDrop 3 kurallarıyla
  (16 özel dalga ve şekil, `q1`–`q64`) okuyor ya da kendisi seçiyor.
- **Küçük resimler** — *Izgara* düzeninde her preset küçük bir resim olarak görünüyor;
  arka planda bir kez çiziliyor, yalnız preset ya da kullandığı bir doku değişince yeniden çiziliyor.
- **Favoriler, etiketler, puanlar ve yazara göre arama** — `yazar:geiss` Geiss'in
  presetlerini, `#sakin` bir etiketi buluyor; rastgele sıra MilkDrop'un yaptığı gibi puana göre
  ağırlıklanıyor; Önceki ve Sonraki gerçekten gösterilenlerin 64 adımlık geçmişinde yürüyor.
- **Canlı düzenleyici** — kare ve piksel denklemleri, dalgalar, şekiller, warp ve
  composite shader'ları ayrı sekmelerde; yazmayı bıraktıktan bir an sonra değişiklik çalışan görüntüde;
  hatalar presetin kendi satırını gösteriyor. Özgün dosya hiç değişmiyor.
- **Preset üretici ve karışımlar** — dört sürgüden (enerji, sıcaklık, yoğunluk,
  hareket) ve aynı preseti geri getiren bir tohumdan özgün bir preset yazın, ya da elinizdeki
  presetlerin parçalarından bir tane kurun. Üretilen presetler asla çakmıyor.
- **Gösteri kontrolü** — saniyeyle ya da **ölçüde** otomatik geçiş, yüksek anlarda sert
  geçiş, *parça değişince sıradaki preset*, bir kilit, ve MIDI ile OSC'de MilkDrop eylemleri. Her ekran
  aynı tohumla aynı preseti gösteriyor.
- **Kullanıcı dokuları ve sprite'lar** — bir MilkDrop `textures` klasörünü gösterin;
  `milk_img.ini` sprite'larını MilkDrop'un kendi tuşlarıyla ya da bir denetleyiciden başlatın.
- **İzlemesi güvenli** — WCAG 2.3.1'in genel flaş değerinde flaş sınırlama, saniye
  başına tutuluyor, yani 144 Hz bir ekran 30 fps'lik bir ekran kadar güvenli; sistemin *hareketi
  azalt* ayarına uyuluyor.
- **GPU sıfırlamasından sağ çıkıyor** — kaybolan bir WebGL bağlamı aynı tuvalde
  yeniden kuruluyor ve çalışan preset aynı denklem durumu ve saatle kaldığı yerden devam ediyor.

**Geri Besleme** motoru, MilkDrop'un presetsiz akrabası: yakınlaşma, dönüş, bükülme ve sönme
sürgüleri, dört dalga biçimi, ve klasik sonsuz tünel için basla sürülen yakınlaşma ve dönüş.

---

### Katmanlar, maskeler ve efektler

<div align="center">

| Katmanlar | Efekt zinciri |
|:---:|:---:|
| ![Katmanlar paneli](docs/screenshots/panel-layers.png) | ![Efektler paneli](docs/screenshots/panel-effects.png) |

</div>

- **Sınırsız katman**; her birinin kendi kaynağı, karışım kipi, opaklığı, dönüşümü (ölçek, döndürme,
  X/Y, çevirme) ve ses tepkisi (bant, opaklık, ölçek, döndürme) var. Listenin en üstündeki katman
  çıkışta en üstte.
- **17 karışım kipi** — Normal, Ekle, Ekran, Çarp, Bindirme, Koyulaştır, Açıklaştır, Renk Soldurma,
  Renk Yakma, Sert Işık, Yumuşak Işık, Fark, Dışlama, Ton, Doygunluk, Renk, Parlaklık.
- **Maskeler** — başka bir katmandan alfa, artı dikdörtgen, elips, doğrusal ve dairesel degradeler;
  konum, boyut, açı, yumuşatma ve ters çevirmeyle.
- Tek sürgülü **gruplar**, ve eşit güç eğrisinde bir **A/B geçiş sürgüsü**.
- **Solo, sessiz ve kilit** — solo bir katmanı geri alınabilir biçimde yalnız bırakır, sessiz
  ayarlarını kaybetmeden gizler, kilit kazara düzenlemeyi önler.
- Katmanları sahneler arasında kopyalayın, yapıştırın, çoğaltın. Her sahne, şablon ve kayıtlı görünüm
  bir katman listesi; v3 ayarları ilk v4 açılışında bir kez dönüştürülüp `settings.v3-backup.json`
  olarak saklanıyor.
- **Bozuk bir katman artık bütün kareyi götürmüyor**, ve opak bir MilkDrop katmanının
  altında kalan katmanlar hiç çizilmiyor.

**Son işlem — 47 GPU efekti**; sıralanabilir, her birinin kendi opaklığı var, açılıp kapanabilir, hem
katman başına hem de birleştirilmiş görüntüde kullanılabilir. Tek bir katmandaki efekt o katmanın
saydamlığını koruyor; alttaki katmanlar görünür kalıyor.

- **Kompozisyon** — Bloom · Vinyet · İz / Yankı · Kenar Vurgusu · Renk Düzeltme
- **Bulanıklık ve odak** — Bulanıklık (Gauss) · Işınsal Bulanıklık · Yönlü Bulanıklık · Merkezden
  Bulanıklık · Tilt-Shift · Alan Derinliği (Bokeh) · Keskinleştirme · Kabartma
- **Yarım ton ve desen** — Dither (Bayer) · Yarım Ton · ASCII Mozaik · Tarama Çizgisi (Kalem) · Yağlı
  Boya (Kuwahara) · Pikselleştir · Posterize / Ters Çevir · Eşikleme · Solarizasyon
- **Analog ve hasar** — Film Greni · CRT / Tarama Çizgileri · VHS / Analog Bant · Glitch (Dilim Kayması)
  · Datamosh (Blok Kayması) · Bozuk Sinyal · Renk Sapması (Kromatik)
- **Bozulma** — Lens Bozunumu · Burgu · Kutupsal Dönüşüm · Dalga Bozulması · Yarık Tarama ·
  Kaleydoskop · Ayna · Katmandan Bükme (başka bir katmanın parlaklığı görüntüyü iter ya da kırar)
- **Renk ve ışık** — Gradyan Eşleme · Seviyeler ve Eğri · Işık Huzmeleri · Yıldız Süzgeci · Ton
  Eşleme (ACES / AgX) · 3B LUT (.cube)
- **Canlı vuruşlar** — Flaş · Strobe (Canlı sayfasından basılı tutulan anlık efekt olarak da) · Ses Vurgusu · Anlık Karartma.
  Ses Vurgusu ham bandı okur; bant sıçrayınca kısa bir hareket vurgusu vurur (zoom, dönüş, kayma, renk ayrımı). Kararma yalnız vurgu süresi kadar kalır ve iki saniyeyi geçmez. Sessizlik görüntüyü siyah tutmaz. Uyarlama eşiği parçanın kendi yüksekliğine kaydırır. Dinlenen bant, süre ve yumuşaklık efektin üzerindedir. Anlık Karartma bunun yalnız siyah yapan eşidir: vuruşların arasındaki kısa boşlukta anında kararır, ses dönünce açılır. Uzun sessizlikte siyah kalmaz. Hassasiyet ne kadar sığ bir boşluğun kararacağını seçer.

Her efektin her parametresi modülasyon matrisiyle sürülebiliyor.

---

### Modülasyon

<div align="center">

![Modülasyon matrisi](docs/screenshots/panel-modulation.png)

</div>

- **Her kaynaktan her ayara** — yönlendirmeler, güncel ayarların canlı bir ağacından seçilen herhangi
  bir noktalı yapılandırma yoluna gidiyor.
- **Kaynaklar** — bas, orta, tiz, seviye, vuruş zarfı ve vuruş tetiği · sekiz tayf bandı ·
  Hz aralığı ve dB penceresi sizin seçtiğiniz dört serbest bant · LFO'lar ·
  zarf izleyiciler · örnekle-ve-tut · rastgele · vuruş saati · makro düğmeleri · iki **adım
  sıralayıcı** (nota bölümünde 4, 8 ya da 16 adım, kaymalı) · ve her derin çözümleme ölçümü (ton,
  akor, perde, ses yüksekliği ve LUFS, davul bantları, vuruşun başlangıç sertliği…) · her n'inci
  vuruşta, tempoda ya da ölçüde bir adım atan iki **sayaç** · **kamera hareketi**: kamera, ekran ya da video
  katmanında ne kadar hareket olduğu, nerede olduğu ve dokuz bölge. Görüntü yalnız bellekte önceki
  kareyle karşılaştırılır; saklanmaz, hiçbir yere gönderilmez.
- **Dışarıdan tempo** — vuruş saati algılanan tempo yerine bir Ableton Link oturumunu, bir MIDI
  saatini ya da DJ ağını, vuruşun yeriyle birlikte izleyebiliyor.
- **Sekiz LFO biçimi** — sinüs, üçgen, yükselen testere, alçalan testere, kare, darbe, rastgele rampa ve
  gürültü — hızı Hz cinsinden ya da algılanan tempoya kilitli vuruş bölümleriyle (1/16'dan 8 ölçüye),
  artı faz kayması ve darbe genişliği.
- **Yönlendirme başına biçimlendirme** — en az, en çok, miktar, ata ya da ekle, bir eğri (doğrusal, üs,
  S-eğrisi, nicemleme, ters), yumuşatma ve değişim hızı sınırı.
- MIDI öğrenmeye açık **sekiz makro düğmesi**.
- Değerler yazınca-kopyala ile uygulanıyor, modülasyon kayıtlı ayarlarınızı hiç değiştirmiyor; LFO fazı
  çizim saatinden geliyor, çevrimdışı dışa aktarma kareye kadar tam.

---

### 3B geometri ve formüller

<div align="center">

| | |
|:---:|:---:|
| ![Klein şişesi](docs/screenshots/scene-klein.png) | ![Yonca düğüm tüpü](docs/screenshots/scene-knot.png) |
| ![Lorenz çekicisi](docs/screenshots/scene-lorenz.png) | ![Chladni figürü](docs/screenshots/scene-chladni.png) |

![3B geometri paneli](docs/screenshots/panel-geometry.png)

</div>

- **Düzlem eğrileri (30)** — gül eğrileri, lemniskatlar, kardioidler, episikloidler, hiposikloidler,
  spiraller, ruletler, Lissajous figürleri, kelebek ve süper formül eğrileri bunların arasında.
- **Uzay eğrileri (12)** — yonca ve simit düğümleri, Viviani eğrisi, helisler, konik spiraller ve
  benzerleri.
- **Yüzeyler (29)** — simit, Klein şişesi, Möbius şeridi, Boy yüzeyi, Dini yüzeyi, breather, süper
  elipsoid, Gielis süper şekilleri, Chladni figürleri, yonca tüp ve daha fazlası.
- **Garip çekiciler (27)** — Lorenz, Rössler, Chen, Halvorsen, Thomas, Aizawa, Chua, Dadras, Sprott,
  Clifford, de Jong, Hénon ve diğerleri; sürekli ve ayrık.
- **Katı cisimler (13)** — dörtyüzlü, küp, sekizyüzlü, onikiyüzlü, yirmiyüzlü, alt bölme denetimli bir
  jeodezik küre, dört L-sistemi (ağaç, eğrelti, ejderha eğrisi, 3B Hilbert eğrisi) ve üç yinelemeli
  işlev sistemi (Barnsley eğreltisi, Sierpinski dörtyüzlüsü, spiral).
- Tel kafes, nokta ya da gölgeli çizim; çözünürlük, deformasyon, dönme, renk kipi ve her parametrede ses
  bağlama.
- **Kendi modeliniz** — bir Wavefront OBJ dosyası yükleyin. Model sahnenin içinde saklanıyor, büyükse
  16.000 üçgene sadeleştiriliyor; çıkışlar, OBS ve dışa aktarma dosyaya gerek duymadan çiziyor.
- **Malzemeler** — mat, metal, cam, çizgi film ve ışıyan; yönü ayarlanabilen ışık, kenar ışığı ve
  sahnenin kendi renklerinden üretilen bir gökyüzünün yansıması.
- **Kopyalar** — halka, ızgara, çizgi, küre yüzeyi ya da sarmal düzeninde en çok 64; her biri tayfın
  kendi bandıyla büyüyor. Bütün düzen için **uzaklık sisi** ve **alan derinliği**.
- **Kendi matris matematiği** — üçüncü taraf 3B kitaplığı yok. **Çerçeveleme bildirilmiyor,
  ölçülüyor**: bir çekicinin ilk yinelemeleri sınır kutusu için yoklanıyor ve bir test her sistemin
  görüş hacminin içine düştüğünü doğruluyor.

---

### Studio — kendi shader'ınızı yazın

<div align="center">

| Studio | Yerleşik shader'lar |
|:---:|:---:|
| ![Studio](docs/screenshots/panel-studio.png) | ![Su kostikleri](docs/screenshots/scene-caustics.png) |

</div>

- Canlı önizlemeli, hata satırını bildiren ve sürgülerini sizin tanımladığınız bir **GLSL düzenleyici**.
- **Koddan sürgü, hazır parçalar ve kendi düzenleyiciniz** (v4.0.2).
  `uniform float uZoom; // 0..4 = 1.5 Yakınlık` yazınca sürgü çıkıyor; `vec3` renk, `bool` anahtar
  veriyor. **Hazır Kod Ekle**, 21 küçük işlevi (gürültü, uzaklık şekilleri, renk, yumuşatma) gereken
  işlevlerle birlikte ekliyor. **Dosyayı İzle**, başka bir düzenleyici dosyayı kaydettikçe yeniden derliyor.
- Yerel çeviricilerle **Shadertoy ve ISF içe aktarma**. Hiçbir hizmete bağlanılmıyor.
- Shader'lar `sv_resolution`, `sv_time`, `sv_level`, `sv_bass`, `sv_mid`, `sv_treble`, `sv_beat`,
  `sv_spec(x)`, `sv_waveAt(x)`, sahne paleti için `sv_col(x)`, kamera ya da video katmanı (ya da
  **Görüntü Girişi**'nde seçtiğiniz başka bir katman) için `sv_media` alıyor.
- **Çok geçişli shader'lar.** Kodu `//@pass A` … `//@pass D` (sırayla çizilen, önceki karesini
  saklayan tamponlar) ve `//@pass image` ile bölün; `//@common` ortak. Bir geçiş kendinden önce
  çizilen tamponların bu karesini okuyor (`sv_bufA`…`sv_bufD`), `channels=` `iChannel0`–`3`'ü bağlıyor;
  çok tamponlu kod geçiş geçiş yapıştırılabiliyor. Tamponlar GPU izin veriyorsa yarım kayan noktalı
  ve çözünürlük değişiminde korunuyor. ISF `PASSES` gerçek geçişler olarak geliyor.
- **Köşe aşaması.** `//@vertex` bölümü görüntüyü bir ağa çiziyor ve kodun ağın noktalarını sesle,
  derinlikli olarak taşımasını sağlıyor. **+ Köşe Aşaması** değişiklik yapmayan bir başlangıç ekliyor.
- **44 yerleşik shader**, hepsi öz testte gerçek GPU'da derleniyor:
  - **Arkaplanlar (26)** — Bulut Katmanları · Kıvrım Akışı · Lav Lambası · Mürekkep Yayılması · Duman
    Halkaları · Petek Akışı · Bükülmüş Izgara · Truchet Örgü · Moiré Girişimi · Kristal Mağara ·
    Mandelbrot Yakınlaşması · Julia Kümesi · Yanan Gemi · Apollonius Çemberleri · Kaleydoskopik IFS ·
    Menger Süngeri · Mandelbulb · Işık Tüneli · Yıldız Sıçraması · Kutup Perdesi · Sıvı Metal · Neon
    Yağmur · Reaksiyon Deseni · Su Kostikleri · Prizma Işıması · Mürekkep Akışı (iki geçiş)
  - **Görselleştiriciler (12)** — Işıyan Barlar · Spektrum Halkası · Dalga Alanı · Vuruş Patlaması ·
    Parlayan Osiloskop · Frekans Ağı · Nota Çemberi · Parçacık Akışı · Kaleydoskop Spektrum · Nabız
    Izgarası · Sıvı Barlar · İpek Örtü (köşe aşaması)
  - **Altı eski preset** — Plazma Deniz, Frekans Halkaları, Sıvı Metal, Yıldız Geçidi, Dalga Perdesi,
    Bas Küresi
- **MilkDrop Preset Üretici ve Düzenleyici** de burada — bkz. [MilkDrop](#milkdrop).

---

### Sahneler, şablonlar, geçişler ve renk

<div align="center">

| Hazır şablonlar | Sahne geçişleri |
|:---:|:---:|
| ![Hazır şablonlar](docs/screenshots/panel-templates.png) | ![Geçişler](docs/screenshots/panel-transition.png) |

| | |
|:---:|:---:|
| ![Aurora](docs/screenshots/scene-aurora.png) | ![Drum and bass](docs/screenshots/scene-dnb.png) |
| ![Gala](docs/screenshots/scene-gala.png) | ![Vitray](docs/screenshots/scene-stained.png) |

</div>

**Sahneler** bütün görünümü — arkaplan, görselleştirici, katmanlar, efektler, logo, metin,
modülasyon, MilkDrop ve görsel nesneler — bir ad altında saklıyor. Tek tıkla geri yükleyin, güncel
görünümden güncelleyin, JSON olarak dışa ve içe aktarın.

**On grupta 83 hazır şablon.** Tek tık; ses aygıtınız, ekran seçiminiz, yayın ve aydınlatma
ayarlarınız olduğu gibi kalıyor — bir şablonu denemek çalışan bir kurulumu bozmamalı, bunu bir test
doğruluyor.

- *Kulüp (8)* — Strobe Wall, Hyper Tunnel, Laser Grid, Mandala Drop, Strobe Floor, Fireworks, MilkDrop
  Flow, Strange Attractor
- *Ambiyans (9)* — Aurora, Ink in Water, Topography, Underwater, Embers, Liquid Metal, Night Globe,
  Flow Field, Interference
- *Yayın (6)* — Corner Bars, Clean Wave, Ring Meter, Scope Overlay, Lower Third, Studio Meters
- *Müzik Videosu (13)* — Label Card, Artwork Card, Baseline Bars, Amber Room, Minimal White, Quiet
  Frame, Corner Meter, Centre Strip, Wave Card, Cover Ring, Stage Card ve videonun başı ve sonu için öğeleri açılış animasyonuyla gelen Title Card ile End Card. Kapak, parça adı ve sanatçı
  tek bir Çalan Parça katmanından geliyor; kapak her en-boy oranında yazının yanında aynı boşlukla
  duruyor. Panel önizlemesinde parça çalmıyorken kartta yer tutucu yazı görünür.
- *Müzik Arka Planı (6)* — Aurora Backdrop, Flow Backdrop, Nebula Backdrop, MilkDrop Backdrop, Galaxy
  Backdrop, Soft Glow: müzik çalarken arkada sade, kısık bir görselleştirici, önde parça kartı
- *Müzik (6)* — Chroma Wheel, Helix, Silk Ribbons, Strings, Spectrogram, Galaxy
- *Ekran Koruyucu (6)* — Plasma, Stained Glass, Circuit, Wire Tunnel, Dunes, Prism
- *3B Geometri (8)* — Klein Bottle, Lorenz, Supershape, Trefoil Tube, Chladni, Rose Curve, Chua
  Circuit, Möbius
- *Tür (16)* — Techno, House, Drum & Bass, Hip-Hop, Lo-Fi, Synthwave, Rock, Metal, Jazz, Classical,
  Ambient, Pop, Trance, Dubstep, Chiptune, Experimental
- *Etkinlik (5)* — Minimal Line, Corporate, Gala, Festival, Projection Test

**Müzik videosu düzenleri.** Yayın videoları ve resmî kanallar için sade düzenler, kulüp
malzemesinden bilerek ayrı: karenin oranı olarak bar yerleşimi, grensiz düz bir zemin, ve kapak,
parça adı ile sanatçı tek bir kart olarak. Kapak her en-boy oranında yazının yanında aynı boşlukla
duruyor; barlar kartla aynı kenar boşluğunda. Düzen editöründe 9:16 ve 1:1,
kısa video uygulamalarının arayüzünü çizdiği yerleri de taralı kılavuz olarak gösteriyor (üst
çubuk, yan düğmeler, açıklama alanı; kare gönderide profil ızgarasının 3:4 kırpması); yazı ve logo
onların dışında tutulabiliyor. Kılavuzlar videoya girmiyor.

<div align="center">

| | |
|:---:|:---:|
| ![Label Card](docs/screenshots/scene-broadcast-label.png) | ![Minimal White](docs/screenshots/scene-broadcast-minimal.png) |
| ![Baseline Bars](docs/screenshots/scene-broadcast-line.png) | ![Amber Room](docs/screenshots/scene-broadcast-amber.png) |
| ![Cover Ring](docs/screenshots/scene-broadcast-ring.png) | ![Stage Card](docs/screenshots/scene-broadcast-stage.png) |

</div>

**Sahne Üretici.** Bir tariften sahne kuruyor. Bir sinir ağı **değil** ve öyle sunulmuyor: metni
ağırlıklı bir anahtar sözcük sözlüğüyle dört eksene indiriyor ve onlardan deterministik bir üreticiye
tohum veriyor. Tamamen çevrimdışı çalışıyor.

**18 sahne geçişi** — Kesme · Çapraz Geçiş · Erime · Silme · Dairesel Silme · Saat Silme · Ahır Kapısı ·
Jaluzi · Kayan Şeritler · Dama · İris · Parlaklık Silme (giden karenin kendi parlaklığına göre) · Zum
Darbesi · İtme · Kaydırma · Parlama · Glitch · Bulanık Geçiş. Altı yumuşatma eğrisi, saniye ya da
vuruş cinsinden süre, ve kapatma anahtarı. Bir *sahne* değişiminde tetikleniyorlar, sürgüde asla;
bir denetimi sürüklemek geçiş başlatmıyor.

**Renk.** Beş renk noktası, yedi grupta **58 yerleşik palet** (Klasikler, Sıcak, Soğuk, Neon ve Siber,
Karanlık, Aydınlık, Tek Renk Aileleri) ve kendi kayıtlı paletleriniz her arkaplana, Studio'ya ve 3B
motora uygulanıyor. Her görselleştirici paleti izleyebiliyor (*tema* renk kipi).

**Dinamik renk teması (Windows).** Palet çalan parçayı izleyebiliyor: albüm kapağından çıkarılan
renkler, bir uyum biçimi (analog, tümler, üçlü, siberpunk, synthwave, kutup ışığı…), parça adının
havası ya da presetler arasında bir döngü — arkaplana, görselleştiriciye ya da ikisine birden.

---

### Metin, şarkı sözü ve Çalan Parça

<div align="center">

| Çalan Parça | Metin |
|:---:|:---:|
| ![Albüm kapaklı Çalan Parça](docs/screenshots/scene-nowplaying.png) | ![Sese tepki veren metin](docs/screenshots/scene-text.png) |

</div>

**Çalan Parça.** Windows'ta uygulama sistem medya oturumunu (SMTC) okuyor; Spotify'dan, YouTube
Music'ten, bir tarayıcıdan ya da çoğu oynatıcıdan gelen parça ekrana kendiliğinden geliyor: ad,
sanatçı, albüm, geçen ve kalan süre, ilerleme çubuğu ve albüm kapağı. Sürekli görünebiliyor ya da
yalnız parça değişince beliriyor; yedi canlandırma ve *Modern* ile *OG* biçimleriyle. macOS ve
Linux'ta ad, sanatçı ve kapak elle giriliyor. Çalan Parça panel önizlemesinde ve dışa aktarılan
videolarda da görünüyor.

**Çalan Parça ve söz zaman çizelgesi klibini izler.** Çizelgede bir ses klibi çalarken Çalan Parça
ve söz katmanı her platformda en üstteki duyulur klibi izler. Söz, dosyanın yanındaki aynı adlı
`.lrc`/`.srt` dosyasından ya da gömülü etiketten gelir; *Otomatik Söz Bulma* açıksa söz aramasından da.
Söz klibin kendi saatinde çalar (çizelge zamanı eksi klip başı, artı kırpma giriş noktası); canlıda
da dışa aktarmada da. Elle yüklenmiş söz dosyası, *Çalan Parçayı İzle* açılmadıkça korunur. Çizelge
durunca ikisi de sistemin parçasına döner.

**Metin.** Karakter başına tepkili (ölçek, titreme, yükselme) sese duyarlı tipografi · yazı tipi,
kalınlık, boyut, hizalama, konum, opaklık, dış çizgi ve gölge · canlandırma kalıpları · kayan yazı ve
haber bandı · karaoke vurgusu · harfleri yay, çember, dalga ya da formül kitaplığının 30 düzlem
eğrisinden herhangi biri boyunca dizme.

**Şarkı sözleri.**

- İçerikten biçimi algılanan **LRC ve SRT içe aktarma**, gelişmiş LRC sözcük zamanları dahil.
- LRC'ye geri yazan senkron kaymalı bir **zamanlama düzenleyici**.
- Ekranlar açıkken yüklü bir söz dosyası için **oynat, duraklat ve durdur**; bütün ekranlar ve OBS
  katmanı, uygulamanın çalıştığı makineye göre düzeltilen tek bir saati paylaşıyor.
- **Söz Kütüphanesi (Windows)** — her biri sanatçı ve parça adı taşıyan birçok LRC ya
  da SRT dosyası tutun. **Çalan Parçayı İzle**, sistem medya oturumundan şarkıya uyan dosyayı buluyor
  ve sarma ile duraklatmayla birlikte ilerliyor. **Tam Eşleme** ya da küçük yazım farklarına izin veren
  **Kısmen Eşleme**; kütüphanede eşleşme yoksa oynatıcının zamanlı sözleri kullanılıyor. Dosyalar zaman
  damgalarını, sözcük zamanlarını ve etiketleri renklendiren uzun bir düzenleyicide açılıyor;
  kaldırmadan önce soruluyor. Bir arama sağlayıcısı eklemedikçe ağdan hiçbir şey çekilmiyor.
- **Sözcük sözcük karaoke** — sözcük bitiş zamanları (A2 bitiş etiketleri dahil) her sözcüğün
  üstünden, söylendikçe geçen bir dolgu veriyor; çıkışta da dışa aktarmada da. İsteğe bağlı esnetme
  uzatılan ünlüyü tekrarlıyor: uzun bir "yar", "yaaar" okunuyor.
- Düzenleyicide **zamanlama araçları** (Windows, kütüphaneyle birlikte): seçili satırları ±0,1 sn ya
  da ±1 sn kaydırın, söz saatini bir satıra (<kbd>Alt</kbd> + <kbd>Enter</kbd>) ya da bir sözcüğe
  (<kbd>Alt</kbd> + <kbd>.</kbd>) basın.
- **Otomatik arama** (varsayılan kapalı, Windows) — çalan parça için önce ses dosyasının yanındaki
  `.lrc` ya da `.srt`'ye, sonra dosyanın kendi söz etiketlerine (ID3, Vorbis, MP4), sonra yerel
  önbelleğe, en son URL şablonuyla tanımladığınız sağlayıcılara bakıyor. Sağlayıcı listesi boş
  geliyor; siz eklemeden ağa hiçbir şey gitmiyor, yavaş bir sağlayıcı da gösteriyi bekletmiyor.

---

### Logo, görseller ve medya katmanı

- **Logo** — karenin herhangi bir yerine konan, kendiliğinden boyutlanan bir görsel; boyut, opaklık,
  parlama, konum ve ses nabzıyla; hareketli GIF'ler oynuyor. Logo **çalan parçanın albüm kapağını** da
  gösterebiliyor. Şablon uygulamak logonuzu koruyor, yalnız yerleşimini değiştiriyor.
- **Logo ve video kitaplıkları** — içe aktarılan dosyalar uygulamanın kendi klasörüne
  kopyalanıp kimlikle anılıyor; ayar dosyası küçük kalıyor ve taşınan bir özgün dosya sahneyi bozmuyor.
- **Görsel nesneler** — görselleştiricinin önünde ya da arkasında görsel sprite'lar; sayı, boyut,
  sürüklenme, dönme ve ses tepkisiyle.
- **Medya katmanı** — bir web kamerası, video dosyası ya da bu bilgisayarın bir **ekranı veya penceresi**, görselleştiricinin önünde ya da arkasında;
  sığdırma (kapla, sığdır, uzat), ayna, 3–12 dilimli kaleydoskop, ton kayması, doygunluk, karışım kipi,
  opaklık ve sesle sürülen yakınlaşma ve opaklık. Aynı kare Studio shader'larında `sv_media` olarak
  okunabiliyor. Yavaş bir **Ken Burns** yakınlaşma ve kayması (güç ve döngü süresi) ile
  kısa bir **vuruşta nabız** çizim saatine bağlı; dışa aktarım ekrandaki hareketin aynısını gösteriyor.
  Video dosyasında **hız** (0,25–4×), **giriş ve çıkış noktaları**, uygulamanın temposuna kilitli 1–16
  vuruşluk **döngü** ve her çıkışta canlı sarma yapan **konum** kaydırıcısı var; dışa aktarım aynı
  formülü kare kare izliyor. **Renk anahtarı** seçilen bir rengi (yeşil perde) ya da görüntünün karanlık
  veya aydınlık tarafını eşik ve yumuşaklıkla saydam yapıyor; alttaki katman delikten görünüyor.
  **Taşma bastırma** saçta ve kenarda kalan perde rengini kısıyor, 12 piksele kadar **kenar
  yumuşatma** kesimi içe doğru yumuşatıyor. Ekran ve pencere yakalama Windows ve macOS'ta (macOS
  ekran kaydı izni ister) ve Linux'ta bir X11 ekranıyla çalışıyor; X11'siz bir Wayland oturumunda
  bunu söylüyor. **Yenileme hızı** 5, 15, 30 (varsayılan) ya da 60 fps olabiliyor. Web kamerası
  gibi, ekran bağlı bir OBS tarayıcı kaynağına aktarılan karelerle gidiyor (saniyede yaklaşık 12
  kare, uzun kenar 960 piksel); video dışa aktarımında boş kalıyor.
- **Spout / Syphon giriş katmanı** — aynı bilgisayardaki başka bir uygulamanın
  görüntüsü (TouchDesigner, Resolume, OBS, bir kamera uygulaması) katman olarak, GPU üzerinden,
  işlemciye kopyasız. Gönderici listeden seçiliyor; uygulamanın kendi çıkışı listede yok, görüntü
  kendi içine dönemez. Sığdırma, ayna, dikey çevirme, göndericinin saydamlığını koruma ya da atma
  ve gönderici durunca son kareyi tutma. Kartta ya da Düzen Editöründe sürükleyerek yerleştirip
  boyutlandırılıyor. Uygulamadan sonra açılan, yeniden başlayan ya da çöktükten
  sonra adına `_1` eklenerek dönen gönderici yeniden bulunuyor. Windows ve macOS.
- **Web sayfası katmanı** — herhangi bir web sayfası katman olarak: uyarılar,
  sohbet, skor tablosu, saat, pano. Sayfa boyutu, kare hızı, yakınlaştırma, saydam arkaplan, özel
  CSS, kendiliğinden yenileme ve oturum açmak ya da çerez onayını vermek için bir **Etkileşim**
  penceresi. Sayfa kendi korumalı oturumunda çalışıyor: uygulamaya, dosyalarınıza, kameraya ve
  mikrofona erişemiyor; izinler, indirme, açılır pencere ve iletişim kutuları reddediliyor, bu
  bilgisayardaki ve yerel ağdaki adreslere yalnız o adresi kendiniz yazdıysanız ulaşıyor. İki katman
  da her çıkışa gidiyor: ekranlar, panel önizlemesi, Spout/Syphon ve OBS katmanı.
- **Her çıkışta akıcı** — videolar varsayılan olarak işlemciyle çözülüyor; tam
  ekran pencerelerde ve Spout/Syphon akışında tam kare hızında oynuyor. Donanım çözmede Chromium
  orada neredeyse hiç kare üretmiyordu (ölçüldü: saniyede 0,3) ve klip döngü noktasında donuyordu.
  HEVC/H.265 videolar için **Ayarlar → Uygulama → Donanım Video Çözme** gerekiyor (yeniden
  başlatınca geçerli); böyle bir dosya açılmazsa panel bunu söylüyor.

---

### Yayın düzeni editörü

![Düzen Editörü: güvenli alanlarıyla 16:9 çerçevede canlı önizleme, Çalan Parça kartı ve öğe listesi](docs/screenshots/panel-layout.png)

Canlı önizlemenin üstündeki ızgara düğmesi **Düzen Editörünü** açar: aynı önizleme, büyük ve
**16:9, 9:16 ya da 1:1** çerçeveli. İkinci bir çizici değildir; yerleştirdiğiniz neyse ekranlar,
OBS katmanı ve video dışa aktarımı onu çizer.

- **Sürükleyip yerleştirin**: barlar, Çalan Parça kartı, yazı, logo, Spout / Syphon girişi ve web
  sayfası katmanları; son üçü köşe tutamacından ya da <kbd>+</kbd> ve <kbd>−</kbd> ile boyutlanır da.
  Öğeler karenin kenarlarına ve ortasına, güvenli alanlara ve birbirine yaslanır; serbest yerleştirmek
  için <kbd>Alt</kbd>'a basılı tutun. Ok tuşları kaydırır (<kbd>Shift</kbd> ile on kat), sayı
  alanları tam değer alır.
- **Güvenli alanlar** SMPTE ST 2046-1 ve EBU R 95'e göre: %93 hareket, %90 başlık güvenli alanı. 9:16
  ve 1:1'de taralı kılavuzlar kısa video uygulamalarının kendi arayüzünü çizdiği yerleri gösterir;
  videoya hiç girmezler.
- **Açılış animasyonları** — her öğe kendi süresi, gecikmesi ve yumuşatmasıyla belirerek, kayarak,
  yakınlaşarak ya da silinerek gelebilir. *Sırayla Geciktir* öğelere artan gecikmeler verir;
  *Açılışı Oynat* onları canlıda yeniden oynatır.
- **Logo değiştirme** — bir logo katmanı logo kitaplığından seçilen görseller arasında her N
  saniyede, her N ölçüde, bir bas vuruşunda ya da rastgele aralıklarla, geçişle ya da kesmeyle
  döner. Sıra canlıda ve video dışa aktarımında aynıdır.
- **Yayın yazı biçemleri** — yazı katmanları ve Çalan Parça kartı için Sade, Alt Bant, Etiket, Kalın
  Ekran ve İnce. Bir yazı katmanı sabit yazıyı ya da çalan parçanın başlığını ve sanatçısını
  gösterebilir.
- **Şekil katmanı** — alt bant, çerçeve, rozet, ayraç ve işaretçiyi uygulamanın içinde çizin.
  Dikdörtgen (yuvarlak köşeli), daire ve elips, çizgi, ok (dolu ya da açık baş, tek ya da iki uç),
  çokgen ve yıldız; tema paletinden ya da kendi renklerinizle düz, doğrusal ya da dairesel
  degrade dolgu; kenar kalınlığı, çizgi deseni, uç ve birleşim; yumuşak gölge, saydamlık ve
  karışım kipi. Bir katman adlandırılabilen, gizlenebilen ve sıralanabilen bir şekil listesi taşır;
  hazır tasarımlar (alt bant, çerçeve, rozet, ayraç, işaretçi ok) grup olarak gelir. Ctrl ya da
  Shift ile birden çok şekil seçip güvenli alana ya da seçime hizalayın, üç ve fazlasını eşit
  dağıtın, gruplayın ve grubu çözün, çoğaltın, ok tuşlarıyla kaydırın; JSON olarak kopyalayıp başka
  katmana, sahneye ya da kuruluma yapıştırın. Düzen Editöründe şekil katmanı tek kutudur:
  sürükleyince bütün şekiller taşınır, köşesinden çekince birlikte ölçeklenir. Her şekil en çok üç sese tepki taşır (nabız, ölçek, saydamlık, dönüş, salınım,
  titreşim, esneme, yükselme); kaynakları modülasyon motorunun ortak değerleridir: bas, orta, tiz,
  düzey, sekiz spektrum bandı, vuruş algılayıcısı ve kick, trampet, hi-hat tetikleri; hazır
  tepkiler tek tıkla eklenir. Her şeklin her sayısal alanı (konum, boyut, dönüş, saydamlık, köşe,
  kenar, gölge) modülasyon hedefi olarak listelenir. Değişmeyen
  şekil yeniden çizilmez. Eski sürümler katmanı hata vermeden atlar.
- **Kendi yazı tipleriniz** — TTF, OTF, WOFF ya da WOFF2 dosyası içe aktarın (ya da seçiciye
  sürükleyip bırakın). Dosya içeriğinden denetlenir, uygulamanın yazı tipi kitaplığına kopyalanır,
  ikinci kez eklenirse özetinden tanınır. Seçici son kullanılanları, içe aktarılanları,
  bilgisayarda yüklü yazı tiplerini (bir kez okunur, sonra önbellekten) ve genel aileleri listeler;
  her ad kendi yazı tipiyle çizilir, aranabilir. Değişken yazı tiplerinde ağırlık aralığı açılır.
  İçe aktarılan yazı tipi önizlemede, her çıkış penceresinde, video dışa aktarmada (ilk dışa
  aktarılan kare onu bekler) ve OBS tarayıcı kaynağında yüklenir; tam yedekle ve gösteri paketiyle
  yedek makineye taşınır (yalnız gösterinin kullandığı aileler). Başka bilgisayarda olmayan yazı tipi
  sistem yazı tipine düşer, panel bunu söyler; metin hiç boş kalmaz.
- **Dosya olarak düzenler** — bir düzeni dışa aktarıp başka bir kurulumda içe aktarın. Dosya
  yerleşimi ve biçemi taşır; logonuzu, elle yazdığınız parça bilgilerini ya da şarkı sözlerini asla.
- **Piksel piksel denetlendi** — `npm run parity` 23 durumu canlı yoldan ve dışa aktarım yolundan
  birleştirip iki resmi karşılaştırır; ortalamada 0,08 düzey içinde aynıdırlar.

---

### Gösteri kontrolü: zaman çizelgesi, klip destesi, Otomatik VJ, MIDI ve OSC

<div align="center">

| Zaman çizelgesi | Klip destesi |
|:---:|:---:|
| ![Zaman çizelgesi düzenleyicisi](docs/screenshots/panel-timeline.png) | ![Klip destesi](docs/screenshots/panel-clipdeck.png) |

</div>

**Canlı sayfası ve T-bar.** Adlandırılabilir sahne grupları ve F tuşlarıyla sahne ızgarası, Sırada ve Canlı ekranları, Otomatik
VJ, anlık efektler ve katman faderleri tek sayfada. Sırada ekranı sahnenin çıkıştaki son karesini
gösteriyor; hiç canlıya çıkmamış bir sahnede MilkDrop presetinin resmi ya da en üst katmanının
çizilmiş önizlemesi geliyor, bunun için GPU'da ikinci bir motor çalışmıyor. **AL** sıradaki sahneyi kendi geçişiyle canlıya
alıyor; yanındaki **T-bar** sıradaki sahneyi elle karıştırıyor: karışım çubuğu izliyor, yarıda
bırakınca iki sahnenin karışımı kalıyor, öbür uç sahneyi canlıya alıyor, başa döndürmek hiçbir şeyi
baştan başlatmadan değişikliği geri alıyor. Her çıkış, OBS kaplaması ve panel önizlemesi çubuğu
izliyor; `show/tbar` ile bir donanım fader'ı OSC ya da Companion üzerinden çubuğu sürebiliyor. Yeni
kurulumda boş ızgara **Örnek sahneleri ekle** düğmesini gösteriyor: hazır şablonlardan sekiz sahne,
ekrandaki görüntüye dokunmadan.

**Zaman çizelgesi.** Sahneleri ve ayar değişimlerini ölçüye ya da saniyeye hizalı biçimde zamana
yayın; tek bir oynatma kafası bütün ekranları birlikte sürüyor, çevrimdışı dışa aktarma da aynı
gösteriyi oynatıyor.

- Sahne, şablon, palet, video, görsel, shader ve eylem için klip parçaları; herhangi bir ayar için
  eğrili **otomasyon şeritleri**; işaretler ve döngü.
- **Tam bir düzenleyici**: aktarım,
  saat (zaman ve ölçü.vuruş), tempo, yakalama, döngü, izleme ve yakınlaştırmalı bir araç çubuğu; renk,
  sessiz, solo ve kilitli parça başlıkları; oynatma kafasında bölme, çoğaltma, kopyala-yapıştır, dürtme,
  100 adımlık geri alma; kutuyla çoklu seçim; sürüklenebilir döngü ayracı ve işaret bayrakları; klip
  başına geçiş tutamakları; **cetvelde tempo değişimleri**; ayarlanabilir şerit yüksekliği ve tam
  pencere kipi; yalnız düzenleyici odaktayken çalışan klavye kısayolları.
- Sekmelerde **birden çok çizelge**; biri silinmeden pasifleştirilebiliyor. **Timeline kullan**
  çıkışı oynatma kafasındaki çizelgeye geçiriyor: her klip kendi süresi için kendi katmanlarını
  kuruyor, kayıtlı sahnelerinize hiç dokunmuyor; kapatınca çıkış tam bıraktığınız gibi kalıyor.
- **GO ile cue işaretleri** — "Cue: burada bekle" açık bir işaret oynatmayı her ekranda aynı anda
  orada durduruyor; **GO** (ya da <kbd>Enter</kbd>) sonraki cue'ya kadar sürdürüyor. Dışa aktarma
  beklemeleri yok sayıyor.
- **Ses şeritleri** — **Yeni Şerit → Ses Şeridi** görsel parçaların altına aynı başlık sütunu,
  şerit yüksekliği, cetvel ve oynatma kafasıyla bir şerit ekler; ses klibi ya da şeridi seçilince
  ayarları **Seçim** panelinde görünür. **Çalan Parça** katmanı en üstteki ses şeridinin klibinin
  başlığını, sanatçısını ve kapağını gösterir (dosya etiketleri, yoksa dosya adı), canlıda ve dışa
  aktarmada. **Ses Ekle** MP3, WAV, FLAC, OGG, M4A/AAC ya da Opus dosyalarını görsel
  parçaların altına dalga biçimiyle yerleştirir. Ses yalnız denetim panelinden çalar (çıkış
  pencerelerinden asla), oynatma kafasına kilitli, varsayılan ya da seçilen çıkış aygıtında.
  Parçalarda kazanç, denge, sessiz, solo ve seviye ölçer; kliplerde kırpma, kazanç, giriş/çıkış
  geçişi (doğrusal, eşit güç, üstel) ve sessiz var. **Tempoyu Bul** şarkının tamamını çözümleyip
  çizelgenin ızgarasını vuruşlarına oturtur. <kbd>S</kbd> oynatma kafasında böler,
  <kbd>J</kbd> aynı kaynağın iki parçasını birleştirir, <kbd>Shift</kbd>+<kbd>Delete</kbd> boşluğu
  kapatır, <kbd>Alt</kbd>+tık ses noktası ekler (sağ tık siler); **kısma** başka bir parça çalarken
  parçayı kısar (miktar, eşik, saldırı, bırakma ve tutma; ortaya çıkan kazanç eğrisi şeritte
  çizilir, **Otomasyona İşle** onu düzenlenebilir ses noktalarına çevirir). Bir şeritte üst üste
  binen iki klip eşit güçte geçer, şerit ayarları ana çıkışın gürlüğünü LUFS olarak gösterir (kısa
  ve entegre, EBU R128) ve <kbd>Z</kbd> seçime yakınlaştırır. Şeridi **otomasyon yaz** düğmesiyle
  hazırlayıp çizelge çalarken kaydırıcısını oynatın: hareket ses otomasyonuna kaydedilir (duyulan
  düzey kaydırıcının gösterdiği), çeyrek desibel içinde en az noktaya inceltilir ve kaydın öncesi
  ile sonrasındaki eğri korunur. Düzenleme kaynak dosyayı hiç değiştirmez ve her düzenleme tek geri al adımıdır.
  Ses ayrı bir `timeline.audioTracks` listesinde durur; eski sürümler dosyayı görsel çizelgesi
  bozulmadan açar.
- **Video klip sesi** — çizelgedeki bir video klibi kendi sesini çalabilir (klip ayarlarında
  **Klip Sesi**; varsayılan kapalı, eski çizelgeler sessiz kalır). Ses çizelge karışımına girer:
  yalnız denetim panelinden çalar (kaç çıkış penceresi olursa olsun pencereler sessiz), klibin
  kırpma ve hızını perde korunarak izler, kendi kazancı ve solmaları vardır, görselleştiriciyi
  sürer, video konuşurken müziği kısan kısma anahtarı olabilir ve dışa aktarmaya girer. Ses akışı
  olmayan video klip ayarlarında bildirilir ve karışımda atlanır.
- **Mini video düzenleyici** — çizelgedeki video klibinin kendine ait konumu, ölçeği, dönüşü ve
  aynalaması (otomasyon parçasıyla anahtar karelenebilir), doldur / sığdır / esnet kipi, görünür
  alan kırpması, kırpma sonu, döngü aç/kapat (döngü kırpma başına sarar), geri oynatma ve donuk
  karesi var. Klipler kaynağın film şeridini gösterir (arka planda üretilir). Birleştir aynı
  videonun iki parçasını yeniden birleştirir, **Shift**+**Delete** silip boşluğu kapatır; donuk ya
  da geri oynatılan klip bölünürken doğru kareler korunur. Ayarlar medya katmanının kendisine
  gider: önizleme, çıkış pencereleri ve video dışa aktarma aynı görüntüyü verir.
  **Hız rampası**: klibin hızına bağlanan otomasyon şeridi (0–4×, her anahtar eğrisi) hızı
  zamanla değiştirir; klibin kaynaktaki konumu bu eğrinin integralidir, canlı oynatmada ve dışa
  aktarmada aynı yolla hesaplanır, 0'a inen rampa kareyi tutar. Rampalı klibin kendi sesi karışıma
  girmez (zaman germe rampayı izleyemez).
- **Video katmanı sesi** — sahnedeki bir video katmanı da sesini çalabilir (katmanın kaynak
  ayarlarında **Videonun Sesi**, varsayılan kapalı). Video her çıkış penceresinde sessiz oynamaya
  devam eder; ses yalnız bir kez, denetim panelinden çalar ve ilk çıkış penceresindeki videonun
  konumunu izler (çıkış açık değilse önizlemeyi). Ölçülen kayma döngü başına sarmada da 10 ms
  civarı; geri oynatırken susar, görselleştirici bu sese de tepki verir.
- **Video çalarken canlı girişi kısma** — ses ayarlarında bir seçenek: zaman çizelgesi, video klibi
  ya da sesi açık video katmanı çalarken seçili canlı kaynak (mikrofon, sistem sesi, ses köprüsü)
  görselleştiriciye ayarlanan miktarda (varsayılan −18 dB) kısılarak gider; görüntü salondaki sese
  değil videonun sesine uyar. Atak, tutma ve geri dönüş çizelge kısmasıyla aynı anlamdadır. Yalnız
  çözümlemeyi etkiler, kimsenin duyduğu sese dokunmaz; sistem sesi uygulamanın kendi sesini zaten
  taşıyorsa kısma uygulanmaz.
- **Dışa aktarma çizelge sesini kullanır** — **Zaman çizelgesini dahil et** açıkken dışa aktarılan
  çizelgede duyulur ses klibi varsa dışa aktarma panelindeki ses dosyası seçici kilitlenir ve
  "Zaman çizelgesi sesi kullanılıyor: N klip, süre" yazar. Dışa aktarma bu klipleri çalmayla aynı
  karışım tanımıyla (sessiz, solo, geçişler, ses noktaları, kısma) geçici, kayıpsız bir WAV'a
  karıştırır; böylece vuruş analizi ve videonun sesi duyduğunuzla aynı olur. **Başka ses dosyası
  kullan** seçiciyi açar ve o dosya kullanılır; kapatınca çizelge sesine dönülür. **Dışa
  aktarılacak çizelge** varsayılan olarak etkin çizelgedir; kilit bu seçimi, Dahil anahtarını ve
  ses klibi düzenlemelerini beklemeden izler. **Süre** o zaman "Çizelge sesinin süresi" olur.
  Çizelge dahil ama sesi yoksa ve dosya seçilmediyse dosya istenmez: video sessiz ve çizelge
  uzunluğunda çıkar. Çizelge dahil değilse hiçbir şey değişmez. Kuyruktaki her iş kendi seçimini saklar, eksik ses dosyası işi render
  başlamadan adıyla durdurur ve geçici karışım iş bitince, iptal edilince ya da hata verince silinir.
- **Telefonda çizelge sesi (Android)** — telefondaki çizelgede görsel şeritlerin altında aynı zaman
  ekseninde ses şeritleri var: **Ses ekle** telefondan dosya seçer (uygulamaya kopyalanır), klipler
  dalga biçimiyle görünür; dokunmak seçer, sürüklemek taşır, seçili klibin kenarından sürüklemek
  kırpar. Her şeritte sessiz (M) ve solo (S); klip panelinde kazanç, geçişler, sustur, kafada böl ve
  sil, şerit panelinde ses düzeyi, denge, sessiz, solo ve sil var. Ses çizelgenin kafasıyla çalar.
  Dışa aktarma masaüstündeki kurala uyar: dahil edilen çizelgede ses varken şarkı seçici kilitli,
  **Başka şarkı kullan** geçersiz kılar, **Karışımı dinle** karışımı çalar ve dışa aktarma şeritleri
  telefonda karıştırır. Bilgisayardan gelen projeler ses yollarını korur; telefonda olmayan dosya
  **Yeniden bağla** ile listelenir, seçilen dosya o yolu kullanan bütün kliplere bağlanır ve dışa
  aktarma düşmek yerine bunu bekler. Hedef bilgisayarken şeritler görünür, düzenleme ve çalma bilgisayarda.
- **MIDI Zaman Kodu takibi** — çizelge gelen MTC'yi 24, 25, 29,97 drop-frame ve 30 fps'te izliyor;
  01:00:00:00'da başlayan bir gösteri için kaydırma verilebiliyor.

**Klip destesi.** Sahneleri, şablonları, paletleri ve medyayı bir ızgaraya yerleştirip vuruşta ateşleyin.

- Genel bir nicemleme ayarıyla **vuruşa hizalı ateşleme**, **takip eylemleri** (sonraki, rastgele,
  git, döngü, dur) ve süreler.
- **Ateşleme kipleri** — tetik, aç/kapa ve **basılı tut** (basılıyken çalar).
- Sekmeli **birden çok deste**, adlandırılmış satır ve sütunlar, renkler, ilerleme çubukları, sıradaki
  hücrelerde yanıp sönen geri sayım, taşımak ya da kopyalamak için sürükle-bırak, ve ikinci bir ekran
  için **Performans Görünümü**.
- **Klavyeyle çalma** — 1-9 ya da oklar satırı seçer, A-P bir yuvayı ateşler, Enter
  satırı başlatır.
- **Medya ve eylem yuvaları** — video, görsel ve shader yuvaları seçilen bir katmana
  uygulanıyor; eylem yuvaları MIDI ve OSC eşlemeleriyle aynı eylemleri çalıştırıyor.
- Dolu her yuva **içindekinin resmini** gösteriyor: sahne, preset, mod, video karesi ya da palet.
  **Şu Anki Görüntüyü Kaydet** ekrandakini boş bir yuvaya sahne olarak koyuyor.
- Çizelgenin eylem klipleri yuva ve satır ateşleyebiliyor; hazır bir gösteri desteyi de sürüyor.
- Ateşlenen yuvalar **zaman çizelgesine kaydedilebiliyor**; doğaçlanan bir set düzenlenebilir bir
  gösteriye dönüşüyor.

**Gösteri listesi.** Canlı sayfasında adları ve notları olan sıralı adımlar var. Bir adım sahneye
geçiyor, klip satırı başlatıyor, çizelgeyi sürüyor ya da yalnız notunu gösteriyor. Sıradaki adım tek
düğmeyle, tuşla, MIDI pedalıyla, OSC'yle ya da telefon bağlantısıyla geliyor; liste sonda duruyor, başa
sarmıyor, ve kalınan yer uygulama yeniden açılınca korunuyor.

**Tempo ve Otomatik VJ.** Parçanın temposu bulunuyor ve **Otomatik VJ** sahneleri, görselleştirici
modlarını ya da renkleri ölçüye hizalı olarak kendiliğinden değiştiriyor. Hangi sahnelerin, modların
ya da paletlerin döneceğini tam olarak seçin (ya da hepsi için boş bırakın), her görselleştirici
katmanına kendi modunu verin, ve neyin değiştiğini, sıradakini ve bir kaynak boşsa neden hiçbir şey
olamayacağını söyleyen bir durum satırını okuyun.

**Tetikli Eylemler** algılanan bas davulun, trampetin, hi-hat'in ya da genel vuruşun bir eylemi
çalıştırmasını sağlıyor: sonraki mod, sahne, palet, MilkDrop preseti ya da bir klip destesi satırı.
Her kuralın kendi sayısı (1 ile 64'te bir) ve en kısa aralığı var.

**İki Sahne Arası** kayıtlı iki sahnenin sayılarını ve renklerini tek kaydırıcıyla karıştırıyor;
sonuç yeni bir sahne olarak kaydedilebiliyor.

**MIDI.** Bir denetimi öğretin, sonra herhangi bir CC'yi ya da notayı herhangi bir ayara ya da eyleme
eşleyin — MilkDrop'un sonraki, önceki, rastgele, kes, kilit ve puan eylemleri dahil. Modülasyon saati
bir MIDI saatini ya da Ableton Link oturumunu izleyebiliyor ve **temposunu MIDI saati olarak**
(çeyrek nota başına 24 darbe, başlat ve durdur) bir MIDI çıkışına ya da hepsine **yollayabiliyor**.
Varsayılan kapalı; dinlenen aygıt dışarıda bırakılıyor, saat geri yankılanmıyor.

**Ableton Link.** Yerel ağdaki bir oturumun temposunu ve ölçü içindeki yerini izler. *Yalnız dinle*
(varsayılan) ötekilere görünmez; *Oturuma katıl* eş olarak görünür ve oturumun temposunu bir düğmeyle
ayarlayabilir. Windows, macOS ve Linux'ta çalışır. Başlat/durdur eşitlemesi yok; başka tek bir programla
denendi, donanımla denenmedi. Ayrıntı: [docs/link-protocol-notes.md](docs/link-protocol-notes.md).

**DJ ağı (deneysel).** Ağa bağlı DJ oynatıcıların ve mikserlerin yayınladığı vuruş iletilerinden tempoyu ve
ölçü içindeki yeri alır. Uygulama yalnız dinler, hiçbir şey göndermez. Varsayılan kapalı ve gerçek aygıtla
denenmedi: herkese açık belgeden yazıldı ve bir mikserin halka açık
kaydıyla sınandı. Kablolu ağ kullanın. Ayrıntı:
[docs/dj-network-notes.md](docs/dj-network-notes.md).

**LED geri bildirimli denetleyici haritaları.** Akai APC40 mkII, Novation Launchpad Mini MK3, X ve Pro
MK3, Korg nanoKONTROL2 ve Ableton Push 2 için hazır haritalar sizin eşlemelerinizin üstüne yazmadan
bağlama ekliyor; pedlar ve halkalar sürdükleri şeyle birlikte yanıyor. Varsayılan kapalı. Haritalar
her üreticinin protokol belgesine göre yazıldı, burada gerçek donanımda çalıştırılmadı; her birinin
istediği port ve kip için [denetleyici kurulumuna](docs/midi-controllers.md) (İngilizce) bakın.

**Art-Net girişi.** Bir ışık masası uygulamayı sürebiliyor: bir evrenin DMX kanalları herhangi bir
sürgüye ya da eyleme, öğretmeyle eşleniyor. Varsayılan kapalı; başka bir adres seçmedikçe
`127.0.0.1`'de dinliyor ve uygulamanın kendi gönderdiği evreni reddediyor.

**Oyun kumandası.** Xbox, PlayStation ve genel oyun kumandaları, MIDI ile aynı öğretme motoruyla
ayarlara ve eylemlere eşleniyor; uygulamanın bir penceresi odaktayken çalışıyor.

**OSC.** Elle yazılmış bir OSC 1.0 ayrıştırıcılı UDP dinleyici; TouchOSC, Resolume, Ableton ya da QLab
için.

**OSC çıkışı**. Öbür yön. Varsayılan kapalı; başka bir hedef girilene kadar bu
bilgisayara gönderir ve geri besleme olmasın diye kendi OSC girişine göndermez. Ek hedefler satır
satır `host:port` ya da `[ipv6]:port`. Pozitif saat gecikmesi fazı geri alır; hoparlör geç
kalıyorsa ışık onu bekler.

Adresler, değiştirilmedikçe `/cayadev` önekiyle gider. Seviye, bas, mid ve tiz tek bundle içindedir.
Vuruş ve saat bundle'ı ana bilgisayar saatinin OSC zaman etiketini taşır. Dizeler UTF-8'dir.
Seviye, tayf, çözümleme ve vuruşları açık bir çıkış ölçer: bir ekran, yüzen pencere ya da Spout /
Syphon göndericisi. Yalnız kontrol paneli açıkken saat ve gösteri durumu yine gider.

| Adres | Tür | Aralık | Ne zaman |
|---|---|---|---|
| `/level` `/bass` `/mid` `/treble` | float | 0..1 | seçilen hızda, en çok 30 Hz, tek bundle |
| `/spectrum` | 16 float | 0..1 | seviyelerle; 30 Hz–16 kHz logaritmik bant |
| `/hit/kick` `/hit/snare` `/hit/hat` | float | 0..1, sonra 0 | yakalama karesi gelince, ardından kapanış 0 |
| `/silence` | int | 0 ya da 1 | seviye 400 ms boyunca 0,008 altında kalınca |
| `/analysis/centroid` `/rolloff` `/flatness` `/crest` `/flux` `/spread` `/loudness` `/peak` `/dynamics` `/harmonic` `/percussive` `/width` | float | 0..1 | seviyelerle |
| `/analysis/correlation` | float | -1..1 | seviyelerle |
| `/analysis/pitch` | float | Hz | seviyelerle |
| `/analysis/pitch/note` | string | nota | seviyelerle |
| `/analysis/pitch/confidence` `/key/confidence` `/chord/confidence` | float | 0..1 | seviyelerle |
| `/analysis/key` `/chord` | string | ad | seviyelerle |
| `/tempo/bpm` `/tempo/confidence` | float | BPM, 0..1 | 0,01 BPM değişince, yoksa saniyede bir |
| `/tempo/beat` | int int | vuruş 1..N, N | her vuruşta |
| `/tempo/beat/phase` `/tempo/bar/phase` | float | 0..1 | seçilen hızda |
| `/tempo/downbeat` | float | 1, sonra 0 | 1. vuruşta, sonraki saatte 0 |
| `/transport` | string | `playing` ya da `stopped` | önizleme sesi hazırsa ya da değilse |
| `/timeline/playing` | int | 0 ya da 1 | gösteri zaman çizelgesi |
| `/scene` `/visualizer` `/background` `/milkdrop/preset` | string | ad | değişince ve 5 sn'de bir, boş preset dahil |
| `/background/color/1` … `/8` | string | `#rrggbb` | ölçerin renkleri, yoksa tema renkleri |
| `/show/blackout` `/show/autovj` | int | 0 ya da 1 | değişince ve 5 sn'de bir |
| `/show/palette` `/show/transition` `/show/track` | string | ad | değişince ve 5 sn'de bir |
| `/show/brightness` | float | panel değeri | arkaplan parlaklığı |
| `/show/opacity` | float | 0..1 | ana opaklık, 1 tam görüntü |
| `/crossfade` | float | 0..1 | A/B ana karışımı |
| `/audio/sensitivity` ve diğer panel kaydırıcıları | float ya da int | kaydırıcı aralığı | değişince ve 5 sn'de bir |
| `/layer/count` | int | 0..32 | değişince |
| `/layer/N/name` | string | ad | N 1'den başlar |
| `/layer/N/opacity` | float | 0..1 | değişince |
| `/layer/N/enabled` | int | 0 ya da 1 | değişince |
| `/deck/row` `/deck/col` | int | yoksa -1 | en son çalan klip |
| `/deck/active` | string | `satır:sütun` listesi | çalan her hücre |

**OSC girişi**. Aynı önek, ters yön. Varsayılan kapalıdır ve UDP `9000` portunda
IPv4 ile IPv6 dinler; birden çok gönderen yazabilir. Öğrenme modu, ağacın tutmadığı her adreste
durur. Sabit adresteki değer, kaydırıcının kendi aralığıdır. Dizeler UTF-8'dir.

`#bundle` sırayla, tek paket olarak uygulanır. Zaman etiketi yok sayılmaz: 30 saniyeye kadar
ilerideki etiket bekler. Gecikmiş etiket, anlık etiket ve daha uzağı hemen uygulanır. Ayrışmayan
paket düşer.

`/show/opacity` ana opaklıktır (0..1). Görüntüyü siyaha, şeffaf arkaplanda ise saydama yaklaştırır
ve sahne anına yazılmaz.
`/show/brightness` arkaplan parlaklığı olarak kalır. Çıkış, panel kaydırıcıları dahil yazılabilir
adresleri geri yollar; masa fader'ı bunu izler.

OSCQuery ağacı HTTP üzerinden tür, aralık ve güncel değeri sunar. Varsayılan port `17801`'dir.
OSCQuery'nin sabit bir portu yoktur; `9010` kullanılmaz çünkü başka programlar o portun
`localhost` adresini sık tutar. UDP `9000` (giriş) ve `9001` (çıkış) durur. mDNS, IANA portu
`5353`'te kalır. Seçilen HTTP portu `127.0.0.1` üzerinde bu uygulama olarak cevap vermezse sunucu
boş bir porta geçer ve Kontrol sayfası o portu gösterir. `/?HOST_INFO` OSC portunu ve sanal
adaptörleri atlayan bir yerel ağ adresini verir. `_oscjson._tcp` duyurusu, `5353` paylaşılabilirse
orada sorulara da cevap verir. Portu başka bir yığın tutuyorsa duyuru yine gider; sorulara o yığın
cevap verir. Linux ve macOS aynı portları kullanır. UDP `5353` oralarda ayrıcalıklıdır
ve çoğunlukla Avahi ya da mDNSResponder tutar; duyuru başka bir yerel porttan gider,
OSC girişi `9000`'de durur. IPv6 soketi açılmazsa IPv4 dinlemeye devam eder. `/deck/launch` satır ve sütunu iki tam sayı olarak alır; bunlar `/deck/active` ile
aynı sayılardır.

<div align="center">

![Kontrol sayfasında OSC çıkışı](docs/screenshots/panel-control.png)

</div>

**Telefon kumandası.** Panelin kendi tasarımında ve temasında, OBS katmanıyla aynı sunucudan
gelen bir sayfa; telefon, tablet ya da başka bir bilgisayar için. Beş sayfa: **Canlı** (çıkışı aç
ve kapat, karartma, ana opaklık, Otomatik VJ, sahne adımı, A/B geçişi, zaman çizelgesi, MilkDrop
önceki / sonraki / rastgele), **Sahneler** (aranabilir kartlar), **Katmanlar** (katman başına
göster/gizle ve opaklık), **Görünüm** (küçük resimli görselleştirici ve arkaplan modları, renk
şablonları, Studio presetleri) ve **Ses**. Canlı sayfasında, kullanıyorsanız modülasyon makroları,
klip destesi, gösteri listesi ve vuruşa dokunma da var; **Sayfayı Düzenle** kartların sırasını değiştirir
ya da gizler, her telefon kendi yerleşimini saklar. Üstte çalan parça, tempo ve üç bantlı seviye görünür.
Komutlar OSC ve MQTT ile aynı sabit denetim ağacından geçer ve uygulanmadan önce ana süreçte
denetlenir. Kendi denetleyicinizi yazmak için iletiler
[docs/REMOTE-PROTOCOL.md](docs/REMOTE-PROTOCOL.md) sayfasında (İngilizce). **Çoklu Kopya Kumandası**
açıkken bir kopyanın kumandasından gelen komut, listelediğiniz öteki kopyalara da döngü kurmadan
ulaşıyor.

**Karartma** <kbd>Space</kbd> ile ya da herhangi bir denetleyiciden; kendi geçişiyle, kayıtlı sahneye
dokunmadan.

---

### Çıkışlar: ekranlar, OBS, Spout ve Syphon

<div align="center">

![Çıkış sayfası: yayın, Spout ve Syphon, ekranlar ve yüzen pencere](docs/screenshots/panel-output.png)

</div>

**Çoklu ekran.** Seçtiğiniz her ekranda ayrı bir tam ekran pencere. Seçilen ekranlar konum ve boyutla
hatırlanıyor; Windows'un yeniden bağlanınca numarasını değiştirdiği bir monitör yeniden bulunuyor.

**Yüzen pencere**. Opaklık, 16:9 en-boy kilidi, konum kilidi ve **tıklamayı alttaki
pencereye geçirme** seçenekli resim-içinde-resim bir pencere; çalışırken görselleri masaüstünüzün
üstünde tutmak için.

**Yayın çıkışı — OBS ve tarayıcı.** **Çıkış → Yayın Çıkışı**'nı açın; uygulama bir katman sayfası
sunar.

- OBS'e **Tarayıcı Kaynağı** olarak ekleyin. Eklenti yok, gerçek saydamlık.
- Katman masaüstü penceresiyle **aynı motoru** çalıştırıyor; ne görüyorsanız o yayınlanıyor — MilkDrop
  presetleri ve dokuları dahil.
- Ağ üzerinden çalışıyor: görselleştirici bir makinede, OBS başka bir makinede olabilir.
- **Saydamlık uygulamanın kendi anahtarı**; tek bir kaynağı zorlamak için adresine `?transparent=0` ya
  da `?transparent=1` ekleyin.
- **Birden çok kaynak, farklı içerik.** `?scene=Giriş` bir kaynağı kayıtlı bir sahneye (adı ya da
  kimliğiyle) sabitler, canlı sahne değişmeyi sürdürür; `?layers=Logo,Şarkı` yalnız adını verdiğiniz
  katmanları çizer. Sahne adresini panel hazırlıyor.
- **Şarkı sözleri uygulamayı izliyor**; tarayıcı saatini uygulamanın çalıştığı makineye göre düzeltiyor.
- **Bir tanı kartı** — bağlantıyı, yapılandırmayı, ses kare hızını, tuval boyutunu,
  saydamlığı, uygulama sürümünü ve son hatayı görmek için adrese `?debug=1` ekleyin.
- Erişim jetonlarla korunuyor; katmanın ve telefon kumandasının ayrı jetonları var.

**Ekran başına ayrı sahne.** **Çıktı → Ekran** kartında herhangi bir ekrana kayıtlı bir sahne
sabitleyin; ötekiler canlı sahneyi izler. Sabitlenen ekranı zaman çizelgesi, Otomatik VJ ve geçiş kolu
değiştirmez; kendi Spout / Syphon kaynağı da aynı sahneyi gösterir. Karartma ve dondurma bütün
ekranlarda geçerlidir. v4.0.2 ile geldi.

**GPU çıkışı — Spout ve Syphon.** Görüntü aynı makinedeki başka bir uygulamaya GPU üzerinden
verilebiliyor: pencere yakalama yok, CPU kopyası yok.

- Windows'ta **Spout**, macOS'ta **Syphon**. Alıcılar arasında Resolume, OBS, TouchDesigner ve
  MadMapper var — iki protokolden birini konuşan her şey.
- **Kaynak adını**, çözünürlüğü ve kare hızını seçin.
- Kendi gizli penceresinde çiziliyor; hiçbir görselleştirme penceresi açık değilken de akış sürüyor.
- **Ekran başına kaynak.** Her ekran kendi adıyla ayrıca yayınlanabilir; haritalaması ve en boy
  düzeltmesi de uygulanır. İki kaynak aynı adı taşımaz, adlar yeniden başlatınca korunur. Her ek
  kaynak sahneyi bir kez daha çizer.
- **Yavaş mı, bozuk mu.** Panel gerçek kare hızını, son karenin yaşını ve aktarma süresini gösterir.
  **Gecikmeyi Ölç** kendi alıcısını açar ve görüntünün çizilmesinden okunmasına kadar geçen süreyi
  ölçer. İki protokol de kaç alıcının bağlı olduğunu bildirmez.
- Bu ikisi v4.0.2 ile geldi.
- Spout ve Syphon opak kalıyor: paylaşılan bir GPU dokusu göndereni düşürmeden alfa taşıyamıyor.
- **Linux'ta yok**; orada yerleşik bir karşılığı yok. Panel bunu söylüyor ve her yerde çalışan OBS
  tarayıcı kaynağını gösteriyor.

**Ses kablosuna aktarma (Windows).** Görselleştiricinin kullandığı ses (seçili kaynaklar, telefon, ses
köprüsü ve zaman çizelgesi) bilgisayarda kurulu bir sanal ses kablosuna verilebilir; Discord, OBS ya da
ses yazılımı onu mikrofon gibi duyar. v4.0.2 ile geldi.

- Kabloyu **Kurulum → Ses → Ses Kablosuna Aktar** kartından seçin, öbür programda da mikrofon ya da
  giriş olarak kablonun kayıt ucunu seçin. Düzey ve gecikme ayarlanabilir.
- Uygulama kablo içermez ve kurmaz. Kablo bulunamazsa bir düğme bir kablo üreticisinin sayfasını açar;
  kurulan kablo listede kendiliğinden görünür.
- Kablo kaldırılırsa aktarma durur. Ses hiçbir zaman başka bir çıkışa geçmez.
- Yakalanan ses geri dönecekse gönderilmez: kablo Windows'un varsayılan çıkışıysa ya da ses kaynağı
  olarak seçiliyse. Kart nedenini söyler.

**Sanal kamera (Windows).** Görüntü **CaYaDev SoundVisualizer** adlı bir web kamerası olarak
görünür; kamera kabul eden bir uygulama onu arada OBS olmadan gösterebilir. v4.0.2 ile
geldi.

- **Çıktı → Sanal Kamera** kartından açın; çözünürlüğü (yatay, 4:3 ya da dikey) ve kare hızını
  seçin. Yalnız sizin Windows hesabınıza kaydedilir, bu yüzden yönetici izni gerekmez; kapatınca
  kamera listesinden çıkar.
- **Yatay Aynala** ve **Dikey Aynala** yalnız kameraya giden görüntüyü çevirir.
- O sırada açık olan bir uygulama kamerayı listelemek için yeniden başlatılmak isteyebilir. Discord,
  penceresi kapanınca çalışmaya devam eder: saatin yanındaki simgeden çıkın.
- Windows Ayarları'ndaki Kameralar sayfası bu türden kameraları listelemez; bu beklenen bir durum.
- Kamerayı kullanan uygulama yokken gizli penceresi saniyede 2 kareye iner.
- Uygulamayı kamera açıkken kapatırsanız kamera uygulamanın logosunu gösterir; uygulama
  yeniden açılınca görüntü geri gelir.
- Yalnız görüntü taşır; ses ve saydamlık yok. Bir DirectShow kamerasıdır; yalnız yeni Windows
  kamera türünü listeleyen uygulamalar, örneğin bazı Microsoft Store uygulamaları, onu
  göstermeyebilir.
- macOS'ta, Linux'ta ve web sürümünde yok; orada kart gösterilmez.

---

### Sahne: projeksiyon haritalama ve basıklık düzeltme

<div align="center">

![Projeksiyon haritalama](docs/screenshots/panel-mapping.png)

</div>

**Projeksiyon haritalama**

- Gerçek bir homografi olarak **köşe sabitleme**; doku perspektif doğru kalsın diye payda
  `gl_Position.w`'ye yazılıyor.
- Kontrol noktalarından geçen bir Catmull-Rom ızgarasında **ağ bükme**.
- Çok projektörlü kurulumlar için **yumuşak kenar harmanlama**; eğrilerin örtüşmede tam 1'e toplandığı
  sınanıyor.
- **Çıkış başına kırpma, renk düzeltme ve Bézier çokgen maskeleri**; artı hizalama ızgaraları,
  artılar, renk çubukları ve odak halkaları; sürükleme, ok tuşuyla dürtme ve tam sayısal giriş.
- **Mekân düzenleri ve haritalanmış video** (v4.0.2). Bütün ekranların haritalamasını bir
  adla saklayın, sonraki mekânda tek tıkla yükleyin. Video dışa aktarımı aynı haritalamayı hizalama
  deseni olmadan uygulayabiliyor.

**Basıklık düzeltme.** Bir ekranın bildirdiği çözünürlük her zaman fiziksel şekliyle uyuşmuyor.
1920×1080 sürülen ama gerçekte yaklaşık 3:1 olan bir panel — bir sahne LED duvarı, bir bar ekranı,
anamorfik bir projektör, uzatma kipine zorlanmış bir TV — her çemberi elips çiziyor.

- **Kare asla uzatılmıyor.** Sahne, panelin gerçek şekline uyan kare pikselli bir tuvale çiziliyor ve
  çerçeve tamponuna doğrusal olarak sıkıştırılıyor; panelin kendi bozulması sıkıştırmayı geri alıyor.
  Hiçbir şey kırpılmıyor, hiçbir şey kenardan taşmıyor.
- **Tek ayar her şeyi düzeltiyor** — arkaplan, görselleştirici, logo, metin ve sprite'lar birlikte.
- Bir çember, kare ya da ızgarayla **gözle ayarlanıyor**; ya da panel boyutundan, gerçek en-boy
  oranından ya da önceden uzatılmış bir görselin ölçülerinden.
- **Ekran başına ya da tüm ekranlar**; projeksiyon haritalamayla mevcut köşe ayarını kaydırmadan
  birleşiyor; dışa aktarılan videoya, yayına ve web katmanına dokunmuyor.

---

### RGB aydınlatma: Dynamic Lighting, OpenRGB ve Art-Net

**Windows Dynamic Lighting**

- Varsayılan olarak kapalı; yalnız uyumlu aygıtlar algılanınca kullanılabilir.
- Dinamik kipler: görselleştirici renk akışı, bar-tayf eşlemesi, bas/orta/tiz bölgeleri, arkaplan ışık
  eşitlemesi, eşzamanlı vuruş flaşları, frekans dalgacıkları, bar ve arkaplan birleşimi, aygıtlar
  arası renk akışı, gökkuşağı akışı ve eşikle tetiklenen patlamalar.
- Elle kipler: tek renk, aygıt başına renkler, ve donanımın sunduğu yerde LED ya da bölge başına renkler.
- Parlaklık, ses tepkisi, yumuşatma, güncelleme hızı, LED yerleşimi, palet kaynağı, bant başına renk ve
  hassasiyet, flaş eşiği, gücü ve sönümü, dalgacık hızı, yönü ve genişliği, ve renk yayılımı
  ayarlanabiliyor.
- **Seviye dengeleme** kısık parçayla yüksek parçayı aynı aralığa çeker. **Gürültü kapısı** oda
  hışırtısını sessizlik sayar. Vuruş flaşları sesin ne kadar hızlı yükseldiğine bakar; yüksek kalan
  bir bas sonraki vuruşu yutmaz. Bar tayfı **32** logaritmik sütun eşler. Parlaklık kare yasasına
  uyar, kaydırıcının ortası göze de orta gelir.
- Kurulum programı Windows arka plan aydınlatma kimliğini kaydediyor; uygulama odakta değilken de
  ışıklar çalışıyor. Uygulamayı **Dynamic Lighting → Arka plan ışık denetimi**'nde üst sıralara koyun.

**OpenRGB — her yerde RGB.** Çalışan bir **OpenRGB** sunucusuyla kendi protokolü üzerinden (TCP,
varsayılan 6742 portu) Windows, macOS ve Linux'ta konuşuyor — üretici yazılımı yok, sunucu başka bir
makinede olabilir. OpenRGB'nin sunduğu her aygıt, donanımın izin verdiği yerde LED başına, Dynamic
Lighting ile **aynı kipler ve aynı renk matematiğiyle**.

**Art-Net / DMX.** Armatürlere ve ışık masalarına ArtDMX çıkışı; paket düzeni bayt bayt sınanıyor.
Art-Net, sACN ve WLED (DDP) armatürleri bir **matris** olarak da sürebiliyor; sol üstten satır satır:
her sütunun kendi tonu var, alt satır müzik kadar parlak, üstteki satırlar giderek sönüyor. Sütun ve
satır elle verilir ya da armatür sayısından kareye yakın seçilir; **yılan dizilim** anahtarı, zigzag
kablolanmış panolar ve katlanmış şeritler için her ikinci satırı ters çevirir. Art-Net ve sACN'de
**ışık profilleri** de var: RGB, RGBW, kehribar ve UV ışıklar, ayrı dimmer ve strobe kanalları ya da
`D R G B S` gibi elle yazılan kanal sırası. Strobe bas vuruşunda çakabilir.

**sACN (E1.31).** Art-Net ile aynı armatürler ve renk kipleri; evrenin multicast adresine ya da tek bir
makineye, öncelik ve kaynak adıyla.

**WLED / DDP.** Pikseller UDP `4048` üzerinden herhangi bir DDP alıcısına gidiyor, WLED dahil. LED
sayısı, sütun, satır ve gönderim hızı sayı olarak yazılıyor. 128×128 bir matris 16384 LED'dir. Tavan
DDP ofsetinin kendisidir: 1431655765 RGB piksel. Her pakette en çok 480 piksel gider ve gönderim
hızı 1 ile 60 Hz arasında kalır. Renk kaynağı Matris ve MilkDrop kartında canlı görüntü seçiliyken
ızgara o kareyi basar: görüntünün sol üstü sol üst LEDdir, yılan dizilim yalnız kablo sırasını
çevirir. MilkDrop okuması bir kare gecikir, görselleştirici beklemez. Diğer görseller kendi
tuvalinden, en çok 256×256 örnekle okunur.
**Ağda WLED Bul** ve **LED Sayısını Al** ağa yalnız siz bastığınızda
dokunuyor ve okudukları sayı olduğu gibi duruyor. **WLED Ses Senkronu**
seviyeyi, vuruşu ve 16 bandı yayınlıyor; WLED'in kendi sese tepkili efektleri uygulamayı izliyor.

Yedekli bir çiftte Art-Net, sACN ve WLED'i yalnız çıkış yetkisindeki makine gönderiyor.

**Renk kaynakları.** Işıklar arkaplanı, temayı ya da **canlı görüntüyü** (MilkDrop ya da ekrandaki
görsel) izleyebiliyor — saniyede yaklaşık 30 kez soldan sağa sekiz dilime örnekleniyor; soldaki
armatürler ekranın solundaki renkleri alıyor. WLED matrisi aynı seçimle sekiz dilim yerine
görüntünün kendisini ızgaraya basıyor.

---

### Kayıt ve video dışa aktarma

<div align="center">

![Kayıt ve dışa aktarma](docs/screenshots/panel-record.png)

</div>

- **Çevrimdışı video dışa aktarma (ses dosyası → video).** Bir parçayı kare kare çiziyor — ekran kaydı
  değil — 720p, 1080p, 1440p ya da 4K, 30 ya da 60 fps; kalite, CPU ya da GPU kodlayıcı, ilerleme,
  iptal ve GPU'dan CPU'ya geri düşmeyle. Deterministik: aynı iş aynı videoyu veriyor; görsel gerileme
  testlerinin dayandığı özellik bu. Ad, sanatçı, albüm ve kapak dosyadan okunup Çalan Parça'ya ve metin
  katmanlarına veriliyor.
- **On iki dışa aktarma biçimi.** H.264, H.265 ya da 10 bit H.265 MP4, kurgu için ProRes 422 HQ ve
  DNxHR HQ, VP9 WebM, GIF ve APNG döngüleri, PNG ya da doğrusal OpenEXR kare dizileri. ProRes 4444,
  VP9, APNG, PNG ve EXR bindirme için alfa kanalını koruyor. Dikey 1080×1920 ve kare 1080×1080,
  24–60 fps. GPU kodlayıcısı NVIDIA NVENC, AMD AMF, Intel Quick Sync ya da Linux'ta VA-API; hangisi
  bilgisayarınızda deneme kodlamasını geçerse. Linux'ta paketteki FFmpeg'de Intel ve VA-API kodlayıcıları
  yok, bu yüzden GPU kodlayıcıları sisteminizdeki `ffmpeg` ile de deneniyor ve deneme kodlamasını geçerse o
  kullanılıyor. Renkler BT.709 olarak çevrilip etiketleniyor, oynatıcı ekranda
  görüneni gösteriyor. MP4 ve WebM dışa aktarımı v3.1.5'e göre yaklaşık üç kat hızlı: 1080p60
  bir şarkı kendi süresinin yarısında çıkıyor. Süre ses dosyasından, sabit bir süreden, zaman
  çizelgesinden ya da ölçü sayısından alınabiliyor; dosya parça, sahne ve BPM ile adlandırılıp
  etiketleniyor, iptal edilen dışa aktarım yarım dosya bırakmıyor. Tek tıklık profiller YouTube,
  Reels / Shorts, Instagram, Spotify Canvas, alfalı Twitch bindirmesi ve ProRes ana kopyayı kapsıyor; uzun bir
  gösteri tek render'dan zaman çizelgesinin işaretçilerinde, onların adlarını taşıyan dosyalara
  bölünebiliyor. Toplu kuyruk bir sahneyi birçok şarkıya ya da bir şarkıyı birkaç boyuta
  çıkarıyor ve hata veren bir işte durmuyor.
- **Kusursuz döngüler ve Spotify Canvas profili.** Döngü dışa aktarımı süreyi ve
  kısa bir çapraz geçişi çizip sonu başa karıştırıyor; son kare ilk kareye akıyor, geri beslemeli
  ve MilkDrop sahnelerinde de. Döngüler sessiz, aynı iş hep aynı dosyayı veriyor. Spotify Canvas
  profili 1080×1920, 8 saniyelik sessiz bir döngü yapıyor; GIF döngüleri de aynı yolla kapanıyor.
- **Zaman çizelgesi işaretçilerinden YouTube bölümleri.** Tek tıkla video
  açıklaması için "0:00 Giriş" satırları olarak kopyalanıyor ya da dışa aktarım videonun yanına
  yazıyor. YouTube'un kabul etmeyeceği durumu söylüyor: ilk bölüm 0:00'da, en az üç bölüm, her
  biri en az 10 saniye.
- **Ses analizi dosya olarak.** Dışa aktarım uygulamanın şarkıda ölçtüklerini de
  yazabiliyor; "Yalnız Ses Analizi" video çizmeden yazıyor:
  - `<ad> - analysis.json` ve `.csv`: videonun her karesi için bir satır; bantlar, serbest bantlar,
    gürlük, tını, on iki nota sınıfı, akor, tonalite, BPM ve vuruşlar;
  - `<ad> - analysis.mid`: vuruşlar, 10. kanalda kick, snare ve hi-hat, kararlı akorlar nota olarak;
    algılanan tempoda, yani bir DAW'da şarkıyla örtüşüyor.

  N. satır videonun N. karesi; aynı dosya ve aynı kare hızı her zaman aynı dosyaları veriyor. CSV
  virgülle ayrılmış, ondalık ayırıcı nokta: Türkçe Excel'de Veri > Metinden ile açıp virgülü
  seçin. Kusursuz döngüyle birlikte yok, çünkü döngünün çıktısı çizimin ortasından başlıyor.
- **Canlı kayıt zaman çizelgesini izleyebiliyor**: çalma başlayınca başlıyor,
  duraklatma, durdurma ya da sonda bitiyor; taşımayı MIDI, OSC ya da bir yapay zekâ ajanı sürse de.
- Çıkışın göründüğü gibi **canlı kaydı** — canlı ses, modülasyon, geçişler ve efektlerle — MP4 ya da
  WebM'e, tek tuşla.
- Tek geçiş gözle görülür bantlandığı için iki geçişli palet üretimli **GIF dışa aktarma**.
- Bir kısayolla 4×'e kadar **PNG anlık görüntü**.
- **YouTube küçük resmi**: ekrandaki kareden 1280×720 JPEG, YouTube'un 2 MB
  sınırının altında. Açık bir çıkış penceresinden tam çözünürlükte alınıyor (panel önizlemesi
  küçük), ortadan 16:9'a kırpılıyor.
- Yaygın en-boy oranları için **dışa aktarma kalıpları**.

---

### MQTT / Home Assistant

**Kontrol → MQTT / Home Assistant** (varsayılan kapalı) yazdığınız MQTT aracısına bağlanır (düz ya
da TLS, isteğe bağlı kullanıcı adı ve parola). Uygulama karartma, Auto VJ, tempo, çalan parça, sahne,
görselleştirici kipi ve ana opaklığı saklanan (retain) `<kök>/state/…` konularına, çevrimiçi/dışı
durumunu `<kök>/status` konusuna yayınlar. Home Assistant keşfiyle aygıt kendiliğinden görünür.
**Komutları kabul et** açıkken (varsayılan kapalı) `<kök>/set/blackout`, `autovj`, `scene`,
`visualizer` ve `opacity` OSC girişiyle aynı yoldan uygulanır; saklanan komutlar yok sayılır. Aracı
parolası MCP'de ve web istemcilerinde gizlidir, MCP `mqtt.*` yazamaz ve ayar yedeğe aktarılmaz.

### MCP — bir yapay zekâ ajanıyla kontrol

Bir ajan, çalışan uygulamayı **Model Context Protocol** üzerinden sürer. Anahtar **Kontrol**
kartındadır ve varsayılan olarak kapalıdır. Anahtar açıkken uygulama açık kalır. Kurulum
penceresi Claude Desktop, Codex, Cursor, Grok ve Grok Bot için bir stdio komutu verir. Ollama
ayrı bir protokol değildir; MCP konuşan bir istemcinin arkasındaki yerel modeldir ve aynı komutu
kullanır.

> **Node.js gerekir.** stdio komutu `node` çalıştırır; bilgisayarda [Node.js](https://nodejs.org/)
> LTS kurulu ve `PATH` üzerinde olmalıdır. Uygulamanın kendisinin Node.js'e ihtiyacı yoktur. Node.js
> yoksa MCP istemcisi `node`'u başlatamadığını bildirir.

Sunucu JSON-RPC `initialize`, `ping`, `tools/list` ve `tools/call` konuşur. `2024-11-05`,
`2025-03-26` ve `2025-06-18` sürümlerini kabul eder; başka bir sürüm isteğine `2024-11-05` ile
yanıt verir. Sunucu adı `soundvisualizer`. **108 araç** vardır.

İstemci stdio köprüsünü başlatır. Köprü, taşıyıcı jetonla `http://127.0.0.1:<port>/mcp` adresine
yazar. Soket yalnız `127.0.0.1` adresine bağlanır. Port, siz başkasını seçmedikçe **38471**'dir.
**8722** reddedilir; o port yayına aittir. Meşgul port meşgul kalır: sunucu başka porta geçmez,
kart başarısızlığı yazar. Her açılış, uygulama veri klasöründeki `mcp-endpoint.json` dosyasına
yeni bir jeton yazar; yanında köprünün bir kopyası durur. Linux ve macOS'ta bu iki dosyayı yalnız
bu kullanıcı okur. Başka bir makineden gelen bağlantı reddedilir; eksik ya da yanlış jeton da
reddedilir.

`sv_get_config`, çıkış durumu okuması ve `sv_export_json` yayın jetonlarını karartır.
`sv_set_stream`, `token` ve `remoteToken` alanlarını atar.

Her araç parametrelerini türleri, aralıkları ve izin verilen değerleriyle `tools/list` içinde
bildirir. Panelin üretemeyeceği değerler reddedilir ya da panelin aralığına çekilir: -1..1
dışındaki katman konumu, `#rrggbb` olmayan renk, bilinmeyen efekt türü, var olmayan bir ayara
giden modülasyon rotası. `sv_patch_config` bir listeye yalnız var olan bir sıradan yazar
(`layers.0.opacity`) ve yeni üst anahtar oluşturmaz. Yazılan değer yerine geçtiği değerin türünde
olmalı; `layers` altındaki yazım `sv_update_layer` ile aynı denetimden geçer. Aracın tanımadığı
argümanlar yanıtta `ignored` olarak geri söylenir.

**Yanıtlar ve hatalar.** Reddedilen çağrı `{ "ok": false, "error": "…" }` döner; ileti neyin yanlış
olduğunu ve doğru araç başkaysa onun adını söyler. Bir yazma, ayar değiştiyse `changed: true`,
sonuç öncekiyle aynıysa `changed: false` döner (kaydedilmez). Ayar araçları saklanan değerleri geri
verir (`applied`; katman ve efekt araçlarında `visual`). Yalnız tanımadığı argümanlarla çağrılan
bir yazma aracı, aldığı argümanları sayarak reddeder. `params`/`settings` nesne ya da nesne içeren
JSON metni olabilir; başka her şey hatadır. Mantıksal değerler `true`/`false` ya da
`"true"`/`"false"` kabul eder.

**GENEL ve KATMAN efektleri.** Efekt araçlarının açıklaması `GLOBAL:` (tüm çıkışın zinciri,
`postfx`) ya da `LAYER:` (tek katmanın zinciri, `layers[n].postfx`) ile başlar (Türkçe arayüzde de).
`sv_list_effects` ikisini de listeler. `sv_set_layer_settings` `postfx`
kabul etmez; eski sürümlerin yazdığı `settings.postfx` ayarlar yüklenirken silinir ve sonraki MCP
yazması bu katmanları `cleaned` altında bildirir. Tanınmayan argümanlarla çağrılıp hata veren ya da
hiçbir şey değiştirmeyen yazma aracı onları adlandırır ve kabul ettiklerini sayar; `patch` alan
bir araca dışarıda gönderilen alanlar için "patch içine koyun" ipucu verilir.

**Kısa araç listesi.** MCP kartındaki "Kısa araç listesi" açıkken `tools/list` yalnız temel okuma
ve sık düzenleme araçlarını tek cümlelik açıklamalarla döner; küçük bağlamlı yerel modeller için.
Her araç adıyla çağrılabilir. Varsayılan tam listedir.

**HTTP API (OpenAPI).** MCP kartındaki "HTTP API (REST, OpenAPI)" (varsayılan kapalı) aynı
araçları MCP portunda düz HTTP ile açar, yalnız 127.0.0.1: `GET /api/v1/openapi.json` (OpenAPI 3.0,
jeton istemez), `GET /api/v1/tools` ve gövdesi aracın JSON argümanları olan
`POST /api/v1/tools/<ad>`. Çağrılar `Authorization: Bearer <jeton>` ister (MCP jetonu, karttan
kopyalanır, MCP her açıldığında değişir) ve MCP ile aynı kipte çalışır. `Origin` başlığı taşıyan ya
da loopback dışı `Host` ile gelen istekler reddedilir. Reddedilen araç çağrısı `ok:false` ile 400 döner.

**Bitfocus Companion.** `integrations/companion/` sabit OSC ağacına yazan bir Companion modülüdür:
karartma, Auto VJ, sahneler, kipler, opaklık, crossfader, palet, katmanlar, klip destesi, zaman
çizelgesi ve her kaydırıcı yolu. OSC çıkışı Companion'a yöneltilirse karartma, Auto VJ, çalan parça,
BPM ve opaklık değişken ve düğme geri bildirimi olarak görünür. Uygulama paketine girmez.

Beş kip birikir. Anahtar **Okuma** kipinde açılır. Üst kip altındakileri de kapsar. Ajan kendi
iznini yükseltemez: `sv_patch_config` her `mcp.*` yolunu reddeder. Engellenen çağrı gereken kipin
adını söyler ve ajana kipi değiştirmemesini, panele tıklamamasını bildirir.
`sv_list_permissions` ve `mcp_permissions` etkin kipi, araç adı verirseniz o aracın en alt kipini
bildirir.

İzin verilen değişiklik, tıklamayla aynı yoldan kaydolur ve gider. Yönetici paneli, açık
görselleştirici pencereleri ve yayın hepsini alır. Her çağrıdan sonra, başarılı ya da hatalı,
preset klasörü yeniden okunur ve açık pencereler farkı alır.

#### Okuma

Ana anahtar yeter. Bu çağrılar yalnız okur.

- `sv_get_state` gösteriyi döner: etkin preset, sahneler, katmanlar, açık efektler, ekranlar, BPM
  ve seviyeler, çalan parça, katman yığını, yayın durumu, Spout/Syphon durumu ve panel
  önizlemesinin canlı çözümlemesi (önizlemede ses yokken boş).
- `sv_get_visual_state`, `sv_list_layers`, `sv_get_layer` ve `sv_get_layer_stack` katman konumu,
  ayarları ve katman efektlerini döner.
- `sv_get_preview` ekrandaki görüntünün JPEG'ini ekler; genişlik en çok 480 pikseldir. Sırayla
  açık bir görselleştirici penceresine, yüzen pencereye, sonra yönetici panelindeki önizleme
  dikdörtgenine bakar.
- `sv_get_audio` panelin çizdiği aynı sayaçtan seviye, bas, orta, tiz, BPM ve güven döner.
  `sv_get_now_playing` çalan parçayı döner. `sv_list_audio_sources` ayarlı girişleri listeler.
- `sv_list_scenes` ve `sv_get_scene` kayıtlı sahneleri okur. `sv_list_modes` bütün görselleştirici ve
  arkaplan kimliklerini, katman türlerini ve karışım kiplerini listeler; mod ve katman araçları
  listede olmayan kimliği reddeder. `sv_list_effects` genel zinciri, her
  katmanın zincirini ve 40 hazır efekt türünü listeler. `sv_list_presets` kütüphane presetlerini
  (yerleşik MilkDrop presetleri de, `builtin` işaretiyle) ve kullanıcı renk paletlerini listeler. `sv_list_displays` ekranları listeler.
- `sv_get_output_status` hangi görselleştirici pencerelerin açık olduğunu, yayın anahtarını,
  portunu ve LAN bayrağını, Spout/Syphon adını okur. `sv_get_timeline`, `sv_get_clipdeck` ve
  `sv_get_autovj` o panelleri okur. `sv_get_config` bütün yapılandırmayı ya da tek bir noktalı
  yolu okur.
- `sv_lyrics_library` şarkı sözü kitaplığını okur: `list`, `search` (ad, sanatçı, başlık) ya da
  `get` (bir öğenin metni, `maxChars` ile sınırlı). Kitaplığın kendisi gibi yalnız Windows'ta;
  macOS ve Linux'ta bunu söyleyen bir hata döner. Hiçbir şey yazmaz.
- `sv_timeline_inspect` zaman çizelgesinin bütün modelini kırpmadan okur: her parça, klip,
  otomasyon anahtarı ve işaret, tempo haritası, döngü, yakalama ve çizelge bankası. `at` (saniye)
  verilirse o anda çalan klipleri ve otomasyon değerlerini de döndürür.

#### Uygula

Kayıtlı olanı kullanır.

- `sv_apply_scene` kayıtlı bir sahneyi kimlikle, ad tekilse adla yükler. Anlık görüntü arkaplan,
  görselleştirici, katmanlar, gruplar, çapraz geçiş, geometri, efektler, logo, resimler, ortam,
  yazı, modülasyon, geçiş, Studio, MilkDrop ve geri beslemeyi kapsar. Pencere saydamlığı ve görev
  çubuğunu kaplama olduğu gibi kalır.
- `sv_apply_template` hazır bir şablonu kimlik ya da adla uygular. `sv_set_visualizer_type` ve
  `sv_set_background_type` bir katmanı var olan bir mod kimliğine geçirir. Katmanı `layerId`
  seçer; o türden birden çok katman varsa gereklidir. Türü uymayan, kilitli ya da bilinmeyen
  katmanda hiçbir şey değişmez, nedenini söyleyen bir hata döner. Ayarlar'da **Modu Uygun Katmana
  Yönlendir** açıksa eski kural geçerlidir: mod uygun ilk katmana gider. Bir Studio shader'ı
  `custom` türü ve `presetId` ile gösterilir. `sv_set_layer_enabled` bir katmanı gösterir ya da gizler ve yığını
  açar. `sv_set_crossfade` A/B sürgüsünü 0 ile 1 arasına alır.
- `sv_trigger_clip` klip destesinde bir yuvayı satır ve sütunla ateşler. `sv_stop_clips` çalan her
  yuvayı durdurur. Izgara kayıtlı halinde kalır. İkisi de yönetici penceresinin açık olmasını
  ister.
- `sv_set_effect_enabled` ve `sv_set_effect_param` genel zincirde duran bir efekti değiştirir.
  Katman çifti aynı işi tek katmanda yapar. `sv_set_modulation_enabled` modülasyon matrisini açar
  ya da kapatır. `sv_set_macro` var olan bir makro sürgüsünü ayarlar.
- `sv_load_preset` kütüphanedeki ya da yerleşik bir MilkDrop presetini canlı MilkDrop kaynağına
  kopyalar. `layerId` verilirse tek bir MilkDrop katmanını hedefler: Bağımsız katman kendi
  presetini alır, Ortak katmanda ortak seçim değişir. Başka türden, kilitli ya da bilinmeyen
  katmanda hiçbir şey değişmez, nedenini söyleyen bir hata döner. `layerId` yoksa sonuç ortak
  preseti gösteren katmanları sayar; hiçbiri göstermiyorsa uyarır.
  `sv_apply_color_preset` var olan bir kullanıcı ya da hazır paleti arkaplan gradyanına boyar.
  `sv_set_milkdrop_cycle` kütüphanenin ilerleyişini ayarlar: otomatik sonraki, sıra, kaynak,
  etiket, birim, ölçü sayısı, parça ilerleyişi ve sert kesme.

#### Yazma

Oluşturur ve düzenler.

- Sahneler: `sv_create_scene` o anki görünümü yeni bir adla saklar, `sv_update_scene` birinin
  üstüne yazar, `sv_rename_scene` kimliği ya da şimdiki adıyla bulduğu sahneye `newName` adını verir,
  `sv_delete_scene` siler.
- Katmanlar: `sv_add_layer`, `sv_update_layer`, `sv_set_layer_position`, `sv_set_layer_settings`,
  `sv_remove_layer`, `sv_duplicate_layer`, `sv_reorder_layers`. `milkdrop` türüyle `sv_add_layer`
  presetiyle hazır bir MilkDrop katmanı ekler (`presetId` ya da yerleşik bir MilkDrop 3 preseti);
  ortak preseti gösteren başka bir katman varsa yenisi Bağımsız olur. `sv_duplicate_layer` paneldeki
  Çoğalt gibi kaynağın hemen üstüne yeni kimlikli bir kopya koyar; kilitli katman kopyalanabilir,
  kopya da kilitli kalır. Bir katman tür, görselleştirici tipi, preset, opaklık,
  harman, dönüşüm (x, y, ölçek, döndürme, çevirme), ses tepkisi, maske, solo, sessiz, kilit ve
  grup taşır. Katman efektleri efekt araçlarından gider. Katman eklemek ya da göstermek yığını
  açar.
- `sv_set_text` yazı katmanını düzenler; şarkı sözü ya da çalan parça kaynağı buna dahildir.
  `sv_set_logo`, `sv_set_media` ve `sv_set_geometry` o blokları düzenler.
- Efektler: genel zincirde `sv_add_effect` ve `sv_remove_effect`, tek katmanda
  `sv_add_layer_effect` ve `sv_remove_layer_effect`. Hazır türler bloom, chroma, glitch, grain,
  crt, pixelate, kaleido, mirror, grade, vignette, trails, edge, zoomblur, ripple, posterize,
  blur, radialblur, motionblur, tiltshift, dof, sharpen, emboss, dither, halftone, ascii, hatch,
  paint, vhs, datamosh, slitscan, lens, twirl, polar, gradientmap, levels, threshold, solarize,
  godrays, badtv, starfilter ve chop. `sv_add_modulation_route` ve `sv_remove_modulation_route`
  rotaları düzenler.
- Presetler: `sv_save_preset` preset deposuna bir dosya yazar. Türü verilmemiş shader metni Studio
  görselleştiricisi olarak kaydolur (`kind` `visualizer`, `engine` `shader`). Türü verilmemiş
  diğer kayıt MilkDrop'dur. `engine` `shader` ya da `variation` olur; `glsl`, `shadertoy`, `isf`
  ve `frag` `shader` sayılır. `sv_delete_preset` dosyayı siler, olmayan kimliği bildirir. `sv_set_milkdrop_source` MilkDrop
  kaynağını canlı gösteriye yazar. `sv_create_color_preset` iki ile beş `#rrggbb` renkli bir
  kullanıcı paleti saklar; panel gibi beş renk tutar, eksikte son rengi tekrarlar. `sv_delete_color_preset` bir kullanıcı paletini siler.
- Otomatik VJ: `sv_set_autovj` açık, kaynak, aralık, birim, sıra, BPM kilidi, palet kaynağı ve
  katman başına görselleştirici hedeflerini ayarlar.
- Dışa aktarma ve kayıt: `sv_start_export` diskte duran bir ses dosyasını sizin verdiğiniz video
  yoluna çizer. `audioFrom: "timeline"` (`includeTimeline: true` ile) `audioPath` olmadan çizelgenin
  ses kliplerinin karışımını kullanır; `audioFrom: "none"` çizelge uzunluğunda sessiz video verir. `audioPath` veren çağrılar eskisi gibi çalışır. Çözünürlük, saniyede 30 ya da 60 kare, CPU ya da GPU kodlayıcı, hız ve kalite
  dışa aktarma panelindeki seçeneklerdir. `sv_export_analysis` yalnız ses analizini yazar (JSON,
  CSV ve MIDI). `sv_cancel_export` süren aktarmayı durdurur.
  `sv_export_json` sahne listesini ya da bütün ayarları, pencere açmadan, bir yola yazar.
  `sv_save_snapshot` canlı görüntüyü bir yola JPEG olarak yazar. Bu üç araç yalnız uzantısı
  uyan, mutlak ve yerel bir yol kabul eder: video için `.mp4`, ayarlar için `.json`, görüntü için
  `.jpg` ya da `.jpeg`. Ağ yolları, `tcp://` gibi adresler ve uygulamanın kendi klasörleri
  reddedilir. Var olan bir dosyanın üstüne yalnız `overwrite: true` ile yazılır. `sv_record_start` ve `sv_record_stop`
  yönetici kaydedicisini sürer. Durdurmak, Kayıt kartındakiyle aynı kaydetme penceresini açar.
  Kaydedici, yönetici penceresinin açık olmasını ister.

#### Tam

Canlı yüzeyleri açar.

- `sv_open_output` görselleştiriciyi seçilen ekranlarda açar. Bir ekran kimliği vermek seçili
  kümeyi değiştirir. `sv_close_output` görselleştirici pencerelerini kapatır. `sv_set_displays`
  ekranları seçer, pencereleri olduğu gibi bırakır.
- `sv_set_stream` OBS ve tarayıcı yayınını değiştirir. `sv_set_texture_share` Spout ve Syphon'u
  değiştirir. `sv_set_aspect` basıklık düzeltmesini değiştirir. `sv_set_power` kare hızı tavanını,
  çizim ölçeğini ve görselleştirme penceresi açıkken ekranı uyanık tutan `keepAwake` ayarını değiştirir.
- `sv_set_floating` yüzen pencere tercihlerini değiştirir; opaklık ve tıklamayı geçirme buna
  dahildir. `sv_set_floating_open` aynı resim-içinde-resim penceresini açar ya da kapatır.
- `sv_set_window_mode` saydam arkaplanı, saydamlık eşiğini ve görev çubuğunu kaplamayı ayarlar.
- `sv_set_lighting` Windows Dynamic Lighting ayarlarını değiştirir. `sv_set_openrgb` OpenRGB'yi
  değiştirir. `sv_set_artnet` Art-Net'i değiştirir. `sv_set_audio_sources` giriş karışımını
  değiştirir.
- `sv_set_mapping` bir ekranın projeksiyon haritasını yazar: açık, köşeler, kırpma, kenar
  harmanlama, maskeler, ağ, renk ve test deseni; haritalamayı da açar. Yeni bir ağ portu açmaz.
- `sv_timeline_transport` zaman çizelgesini yönetici taşıması üzerinden oynatır, duraklatır,
  durdurur ya da sarar. Yönetici penceresi açık olmalıdır.
- Çizelge düzenleme (`sv_patch_config` ile `timeline.*` yazmakla aynı izin):
  `sv_timeline_edit_track` klip ya da otomasyon parçası ekler, günceller, kaldırır veya taşır;
  `sv_timeline_edit_clip` klip ekler, günceller, kaldırır veya böler (sahne klibi var olan bir
  sahneye bağlanmalı); `sv_timeline_set_keys` otomasyon parçasının anahtarlarını değiştirir;
  `sv_timeline_edit_marker` işaret ekler, taşır, yeniden adlandırır ya da kaldırır;
  `sv_timeline_set_options` tempo, döngü, yakalama, kare hızı, **Timeline kullan** ve çizelge
  anahtarını ayarlar; `sv_timeline_bank` bankadaki çizelgeye geçer, ekler, yeniden adlandırır,
  kaldırır, açar, kapatır ya da taşır. Kilitli parçada yalnız kilit açılabilir. Otomasyon hedefi
  ya geçerli kipin yazabildiği sayısal bir ayar yolu ya da parça/klip opaklığıdır
  (`tl.track.<id>.opacity`, `tl.clip.<id>.opacity`).
- `sv_set_blackout` `on`, `off` ya da `toggle` alır ve kayıtlı sahneyi yerinde bırakır.
  `sv_set_blackout_transition` karartma geçişinin türünü ve süresini ayarlar.
- `sv_set_output_freeze` (`on`, `off`, `toggle`) yapılandırmaya yazmadan her çıkışı son karede
  tutar. `sv_preview_take` önizleme taslağını çıkışlara gönderir (`fade`, `cut` ya da `scene`);
  yalnız panelde önizleme kipi açıkken çalışır.

#### Her şey, ve genel yama

`sv_patch_config` başka herhangi bir noktalı yolu yazar. Kip yola bağlıdır: sahne içeriği,
efektler ve presetler **Yazma** ister; dışa aktarma yolları **Yazma** ister; ekranlar, yayın,
ışık, eşleme, pencereler ve zaman çizelgesi **Tam** ister; `control.*` (MIDI ve OSC bağlamaları)
**Her şey** ister. Daha sıkı bir yolu içeren yol da o kipi ister: anahtarları taşıdığı için
`stream` nesnesinin tamamı **Her şey**, `power`, `audio`, `background` ve `transition`
nesnelerinin tamamı **Tam** ister. Tabloda olmayan bir yol **Her şey** ister. `mcp.*`, `version`,
`__proto__`, `prototype` ve `constructor` yolları reddedilir.

`sv_updates_download` ve `sv_updates_install` uygulamanın bulduğu güncellemeyi indirir ve kurar.
`sv_rotate_stream_token` OBS ya da kumanda anahtarını yeniler. `sv_repair_audio` ses bileşeni
sağlamsa yakalamayı baştan kurar; eksikse bunu söyler, çünkü kurulum kullanıcının onayını ister.
Dördü de **Her şey** ister. Okuma araçları `sv_diagnose_audio` ve `sv_get_analysis` yakalama
tanısını ve canlı çözümlemeyi (ton, akor, perde, gürlük, davul bantları) döner.

---

### Yönetici paneli

<div align="center">

![Yönetici paneli](docs/screenshots/panel-scene.png)

</div>

- **Üstte beş sayfa** — Sahne, Canlı, Zaman, Stüdyo ve Çıktı; dişlinin arkasında Ses, Işık, Gösteri,
  Kontrol, Kitaplık ve Ayarlar (<kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>5</kbd> sayfa değiştirir).
- **Sahne**: katman listesi, büyük önizleme, seçili katmanın denetçisi ve preset, şablon, efekt ve
  modülasyon rafı. **Canlı**: AL düğmeli ve T-bar'lı Sırada ve Canlı monitörleri, F tuşlarında sahne ızgarası,
  katman faderleri ve klip destesi. **Zaman**: önizleme üstte, çizelge altta bütün genişlikte.
  **Çıktı** ve **Stüdyo** bir seferde tek bölüm gösterir.
- Canlı'da **anlık efektler**: düğmeyi basılı tuttuğunuz sürece flaş, strobe, bulanık, kaleydoskop,
  glitch ve negatif. Ayarlarınıza dokunmaz; flaş sınırlaması açıkken strobe saniyede üç flaşı geçmez.
- **Flaş Güvenliği** (Çıktı sayfası) her canlı çıkışın son görüntüsünü ölçer; saniyede üçten fazla yanıp
  sönen bölgeyi kısar, doygun kırmızıda sınır ikidir (WCAG 2.3.1). Yeni kurulumda açıktır; var olan
  kurulumda siz açana dek kapalıdır. Riski azaltır, tıbbi güvence değildir.
- Sahne değişikliklerinde **geri al ve yinele** (<kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd>).
- **Her yerde canlı** — her değişiklik anında çıkış pencerelerine ulaşıyor ve kendini kaydediyor.
- Her sayfanın yanında kendi demo sinyaliyle bir **canlı önizleme**, ses ölçerleri ve kayıtlı sahneler.
- Her kartta ve sayfada **değişti işaretleri**; bölümü ya da bütün sayfayı sıfırlama.
- Her sayfadaki her ayarda, katman ayarları dahil, iki dilde ve insanların yazdığı sözcüklerle
  ("yeşil perde", "projektör") **arama** (<kbd>Ctrl</kbd> + <kbd>K</kbd>).
- Sahne sayfasında **boyutu ayarlanabilen paneller**: rafa ya da bir yan panele yer açmak için
  ayracı sürükleyin. Boyutlar pencereyle orantılı kalır; **Ayarlar → Uygulama → Panel Boyutlarını
  Sıfırla** varsayılana döndürür.
- <kbd>?</kbd> ile **kısayol listesi**, ve üst çubukta seyrek kullanılanları gizleyen **Basit**
  anahtarı.
- **Gelişmiş** anahtarları seyrek kullanılan denetimleri siz isteyene kadar gizliyor; **genişletilmiş
  aralıklar** sürgü sınırlarını 5 katına çıkarıyor.
- Çalışırken değiştirilebilen **Türkçe ve İngilizce**; çevrilmemiş tek bir arayüz metni kalırsa öz test
  başarısız oluyor.
- **Arayüz temaları**: CaYaDev, Karanlık, Aydınlık, Yüksek Karşıtlık, Gece Mavisi, Sepya
  ve Neon; ya da sistemin açık/koyu ayarını izleyen, varsayılan olarak seçili Cihaz varsayılanı. Her temanın karşıtlığı
  sınanıyor: öz test çizdiği her yazıyı ölçüyor.
- **Okunabilirlik**: %90 ile %150 arasında Arayüz Boyutu (<kbd>Ctrl</kbd> +
  <kbd>+</kbd> / <kbd>−</kbd> / <kbd>0</kbd> ile de) ve 11 px'ten küçük yazı yok. Hareketleri Azalt
  paneldeki animasyonları kapatır. Sistem daha fazla karşıtlık isterse Cihaz varsayılanı Yüksek
  Karşıtlık'a geçer; Windows karşıtlık temalarında anahtarlar ve seçimler görünür kalır.

---

### Güvenilirlik, güç ve güncellemeler

- **Kaza koruması** — beklenmedik biçimde kapanan bir görselleştirici penceresi (çökme, Alt+F4) anında
  yeniden açılıyor; *Yanlışlıkla Kapatmayı Önle* gösteri sırasında uygulama kapanmadan önce soruyor;
  isteğe bağlı bir ESC kilidi ve çıkış yolu olarak <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Q</kbd>.
- **Ekranı uyanık tutuyor** — bir görselleştirici penceresi açık ve simge durumunda
  değilken varsayılan olarak açık; Windows, macOS ve Linux'ta. Küçültmek ya da kapatmak denetimi güç
  ayarlarınıza geri veriyor.
- **Her GPU yüzeyi kaybolan bağlamdan dönüyor** — bir sürücü sıfırlaması artık yeniden
  başlatmaya kadar siyah katmanlar bırakmıyor.
- **Ana süreç hataları kapsanıyor** — beklenmedik bir hata, uygulamayı bir hata
  kutusunun ardında dondurmak yerine kaydediliyor ve panelde gösteriliyor.
- **Aynı anda iki kopya** — ikinci kopya zaten çalışanı adıyla söylüyor ve ona geçmeyi
  öneriyor; bir kopya başkasının değiştirdiği ayarların üstüne sessizce asla yazmıyor.
- **Güncellemeler** — *Ayarlar → Güncellemeler* GitHub Sürümlerini denetliyor, notları
  gösteriyor ve bir sürümü atlamanıza izin veriyor. Windows kurulumu ve AppImage yerinde indirip
  kuruyor; boyut ve SHA-256 tam uyuşmadıkça hiçbir şey çalışmıyor. Kapalı, haber ver (varsayılan) ya da
  otomatik.
- **Hakkında** — *Ayarlar → Hakkında* (ya da logoya tıklayın; macOS'ta uygulama menüsündeki About)
  sürümü, kurulum türünü ve derlemeyi (Electron, Chromium, Node, ekran kartı) hata bildirimi için
  kopyalama düğmesiyle gösteriyor; bu kopyanın verilerini bu bilgisayarda nerede tuttuğunu (ayar
  dosyası, presetler, medya kitaplığı, hata kaydı, dışa aktarılan videolar, program klasörü) Aç ve
  Kopyala ile, hangi bağlantı ve çıkışların açık olduğunu, web sürümünü ve Android uygulamasını
  (indirme QR koduyla) ve lisansı listeliyor. Web sürümünde aynı sayfa tarayıcının neleri
  desteklediğini ve sitenin tarayıcıda ne kadar yer kullandığını gösteriyor.
- **Oturum geçmişi** (v4.0.2) — son 12 oturumun kapanış hâli bilgisayarda tutuluyor ve geri
  getirilebiliyor; bıraktığınız hâl önce listeye ekleniyor.
- **Windows'ta açılış yardımı** (v4.0.2) — bir şey uygulamanın açılmasını engellerse uygulama bunu
  söylüyor ve günlük yazıyor; kurulum klasöründeki başlatıcı başka açma yollarını deniyor ve rapor
  hazırlıyor.
- **Oturum kurtarma** — ayarlar dönen anlık kopyalar olarak tutuluyor (iki dakikada bir, son beşi);
  bir çökmeden sonra bozuk ayar dosyası en yeni sağlam kopyadan geri yükleniyor ve panel bunu
  söylüyor.
- **Boşta ekran koruyucu** (varsayılan kapalı) — seçtiğiniz süre kadar ses gelmezse çıkış kararıyor,
  gezinen bir saat ve sizin metniniz görünüyor.
- **Sahne paketleri.** Sahneleri dışa aktarırken kullandıkları dosyalar (videolar, logolar, presetler,
  yazı tipleri, dokular) da tek bir `.svscenes` dosyasına girebiliyor. Başka bilgisayarda içe aktarınca
  her dosya yerine oturur; ayarlarınıza ve diğer sahnelerinize dokunulmaz.
- **Tam yedek ve geri yükleme** — ayarlar, sahneler, renk şablonları ve sahnelerin kullandığı her
  dosya (kullanıcı presetleri, logolar, videolar, sözler, MilkDrop dokuları) tek bir `.svbackup`
  dosyasında, videolar isteğe bağlı. Başka bir bilgisayarda geri yükleme dosyaları yerine koyar ve
  sahneleri onlara bağlar; yedekte olmayan öğeler kalır. Yalnız ayarları taşıyan JSON dosyası da
  duruyor: paletlerin ve sahnelerin kendi dışa aktarımı var ve onun içe aktarmasından sağ çıkıyorlar;
  1.3 ve 2.0 sürümlerinin yazdığı dosyalar tek bir değer kaybetmeden açılıyor.
- **Sahne dışa ve içe aktarma** — tek sahne, seçtikleriniz ya da hepsi; tek dosyada ya da her sahne
  ayrı dosyada. İçe aktarma birden çok dosyayı birlikte alıyor, içlerinden istediğinizi seçtiriyor ve
  aynı adlı sahnede ikisini de tutuyor ya da var olanı değiştiriyor.
- **Güç ve performans** — *Ekranla Eşitle* kare hızı ya da 120, 60 veya 30 FPS sınırı, arkaplan
  çözünürlük ölçeği, sessizlikte duraklatma, imleci gizleme, her zaman üstte, ve görev çubuğunu örtme.
  Düşük güç kipi, her zaman ya da yalnız pildeyken, kare hızını 30 ile sınırlıyor, efektleri kapatıyor,
  MilkDrop ve arkaplan çözünürlüğünü düşürüyor; dışa aktarım ve OBS kaynağı değişmiyor. Çıkış açıkken
  panel önizlemesi daha seyrek çiziyor.
- **Uyarlanır çözünürlük** — ağır bir sahne ekrana yetişemeyince çıkışın çizim çözünürlüğü bir
  basamak (en çok yarıya) iniyor, on sakin saniyeden sonra geri çıkıyor; MilkDrop, izler ve
  parçacıklar basamakta baştan başlamıyor. Ölçüldü (sekiz katmanlı sahne, 2560×1600, 75 Hz ekran):
  kapalı 56,4 fps, açık 72,4 fps. Varsayılan açık, Performans altında kapatılabiliyor; video dışa
  aktarma ve OBS kaynağına hiç uygulanmıyor.
- **Çıkış başına sınır** — her ekranın çıkışına kendi en yüksek çözünürlüğü ve kare hızı verilebiliyor;
  4K projektör ile 1080p izleme ekranı ağır olanın ayarını paylaşmadan yan yana çalışıyor.
- **Performans ölçümü** — Çıktı, Güç / Performans altında: kare hızı, kare bütçesine göre grafik ve her
  katmanın, her efektin işlemci ve ekran kartı süresi; en pahalı efekti adıyla söyleyen bir uyarı.
  Yalnız bölüm açıkken açık çıkışı (yoksa önizlemeyi) ölçüyor. 2B tuvale çizen katmanların ekran
  kartı süresi okunamıyor.

---

### Gösteri güvencesi: gösteri öncesi denetim, yedeklilik ve ses köprüsü

- **Gösteri Öncesi Denetim** (Gösteri kategorisi) — ekranlar, ses, her çıkışın kare
  hızı ve yenileme hızı, sahnenin kullandığı dosyalar (nerede kullanıldığı ve düzeltmesiyle), yedek,
  yetki ve disk; 3 saniyede bir yenilenir.
  - Dosyalara zaman çizelgesinin video ve ses klipleri (bankadaki çizelgelerdekiler de) ve içe
    aktarılan yazı tipleri dahil. **Klasörde Ara…** taşınan dosyaları bir klasörde ve alt
    klasörlerinde adıyla bulur, bütün başvuruları tek seferde yeniden bağlar; geri alınabilir.
  - **Medya Raporu** gösterinin kullandığı her video ve ses dosyasını boyutu, durumu ve nerede
    kullanıldığıyla listeler; **Topla…** hepsini tek klasöre kopyalar (çakışan adlar numaralanır,
    hiçbir dosyanın üzerine yazılmaz, iptal yarım kopyayı siler) ve başvuruları kopyalara çevirebilir.
- **İki makineyle sıcak yedek** — yedek aynı görüntüyü sürekli çizer; birincilin
  süreci ölünce ~0,4–0,5 sn'de, takılır ya da ağ koparsa kayıp eşiğinde (1,5 sn) yetkiyi alır. Ekran
  kararmaz; seyirciye gideni görüntü anahtarlayıcısı seçer.
  - Yedek kendi gösterisini korur: birincilin kopyası ayrı alanda, presetler ve logolar tek tek
    alınır; sürümlü **gösteri paketi** presetleri, logoları, MilkDrop dokularını ve (işaretlerseniz)
    bir sahnenin gösterebileceği her videoyu, kapalı katmanlarınkiler dahil, parça parça, özetle
    denetleyerek, kopunca sürerek ve yerine koymadan önce doğrulayarak kopyalar.
  - Ana sürümü farklı makineler eşleşmeyi reddeder; bir v3 yedeği v4 gösterisini yansıtmaz.
  - **Işık ve OSC'yi yalnız yetkideki makine sürer** (Art-Net, OSC çıkışı, OpenRGB, Dynamic
    Lighting); yeniden açılışta kalan dönemler, çitli açılış, kırmızı **iki yönetici** alarmı,
    korumalı **birincile geri verme** ve öteki makinenin canlı önizlemesiyle iki yönlü kontrol.
  - Her kategorinin üstünde **durum bandı**, devralmada alarm, iki makinenin ölçüleri birlikte
    sayması için vuruş ızgarası eşlemesi ve tarayıcı kaynağı yedeğe geçsin diye **OBS yedek adresi**.
  - İki yönlü HMAC sınamasıyla eşleşme; parola ağa hiç çıkmaz.
- **Ses köprüsü** — bir makine (ya da üçüncü bir aygıt) sesi, çözümlemeyi ve çalan
  parçayı yerel ağdan gönderir; birincil ve yedek aynı sinyali çözümler. Yerel girişe kendiliğinden
  dönüş, ağda bulma, tepsi simgeli yalnız köprü kipi ve ortak saate göre çalınan dinlenebilir ses.
  Köprünün kendi penceresi var: durum, kaynaklar ve ayarlar (ad, parola, port, bu makinenin
  adresleri, oturum açılınca başlatma); köprü kipinden oradan çıkılır, kip değişince yeniden
  başlatma sorulur. Bkz. [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md).

Kurulum rehberi, Windows, macOS ve Linux güvenlik duvarı kuralları, gösteri günü listesi ve ölçülen
sayılar: **[docs/REDUNDANCY.tr.md](docs/REDUNDANCY.tr.md)**. `npm run failover` iki gerçek uygulama
kopyası çalıştırır; devralmayı, çıkış yetkisini, geri vermeyi, ağ kesintisini, askıda kalan
birincili ve iki makinenin yeniden açılışını denetler.

---

### Telefon bağlantısı (Android)

SoundVisualizer Android uygulaması (v4.0.1'den itibaren Sürümler sayfasında) bu bilgisayarı yerel ağdan
yönetebilir. **Ayarlar → Kontrol →
Telefon Bağlantısı**'ndan açın, QR kodla ya da adres ve kodla eşleşin; iki ekranda aynı altı rakam
görünür ve her yeni telefon bilgisayarda onaylanır. Sonra telefonda hedef olarak bilgisayarı seçin:

- **Bütün düzenleyiciler bilgisayarda çalışır**: sahneler, katmanlar, efektler, renkler, metin,
  zaman çizelgesi ve ses şeritleri. Yalnız değişen kısım gider; panel tek yazar kalır, telefon ile panel birbirinin
  yazdığını ezmez. Telefon kendi temasını korur.
- **Canlı sekmesi**: önizleme ve program, T-bar ve Geç, karartma, dokunarak tempo, basılı tutulan
  anlık efektler, klip destesi, makrolar, Otomatik VJ, MilkDrop gezintisi, çizelge taşıması ve
  gösteri kilidi.
- **İki yönlü ses**: telefonun sesi (mikrofon, telefonda çalan müzik, uygulama içi çalar), çalan
  parçası ve kapağıyla birlikte bilgisayarın ses girişi olabilir; telefon susunca yerel girişe
  dönülür. Telefon bilgisayarın görünümünü bilgisayarın sesiyle kendisi çizebilir, bilgisayarın
  gerçek çıkışını gösterebilir ya da ek ekran olabilir.
- **Telefondan PC ayarları**: çıkışlar, ses aygıtı, kayıt, dışa aktarma (şarkı telefondan gider),
  MilkDrop kitaplığı, video, logo, söz, preset, çizelge sesi ve kapak gönderme, ışık ve güç, iki yönlü sahne aktarma.

Yalnız yerel; bulut ya da dış hizmet yok. El sıkışmadan sonraki her şey şifreli (ECDH P-256,
AES-256-GCM). Bağlantıyı açmak yayın sayfalarını ve dosyaları ağa açmaz. Telefonların erişim düzeyi
var (izle, kumanda, düzenleme, tam), bazı şeyleri de hiçbir telefon yapamaz: bilgisayara dosya yolu
yazmak, jeton okumak, bağlantının kendi güvenlik ayarlarını değiştirmek. İletişim kuralı ve güvenlik
modeli: [docs/PHONE-LINK.tr.md](docs/PHONE-LINK.tr.md).

### Gizlilik ve güvenlik

- **Hesap yok, telemetri yok, analiz yok.** Ayarlar kullanıcı klasörünüzde duruyor.
- **Kendiliğinden yaptığı tek ağ çağrısı**: güncelleme denetimi için GitHub'ın son sürüm API'si,
  hiçbir kimlik bilgisi olmadan. Güncellemeleri *Kapalı* yapın, hiç kalmaz.
- **Geri kalan her şey siz açana kadar kapalı.** Her anahtarın açtığı:
  - **MCP**: yalnız `127.0.0.1`, bir taşıyıcı jetonla.
  - **Yayın sunucusu**: varsayılan `127.0.0.1`. *Yerel Ağa Aç* her ağ arayüzünü dinler. *Token
    Koruması* açıkken overlay ve kumanda adreslerinde jeton gerekir; kapalıyken ağdaki, adresi bulan
    her cihaz onları açabilir. İki durumda da sunucu başka kökenlerden gelen sayfaları ve tanımadığı
    ana bilgisayar adlarını reddeder, ve istemcilere giden yapılandırmada jetonlar
    yoktur.
  - **OSC girişi**: her ağ arayüzünde UDP `9000`, IPv4 ve IPv6. Çoğu OSC yazılımı gibi parolası
    yoktur; ağdaki her cihaz eşlenen adreslere gönderebilir.
  - **OSCQuery** (OSC girişiyle birlikte): her ağ arayüzünde HTTP, varsayılan port `17801`. Her
    kökene adres ağacını ve güncel değerleri verir; sahne adları ve çalan parça da buna dahil. Hizmet
    yerel ağda mDNS ile duyurulur (UDP `5353`).
  - **OSC çıkışı**: başka hedef girilmedikçe `127.0.0.1`'e gönderir.
  - **OpenRGB** girdiğiniz SDK sunucusuna bağlanır (varsayılan `127.0.0.1`). **Art-Net** DMX'i
    girdiğiniz adrese gönderir (varsayılan ağın yayın adresi).
  - **Yedeklilik**: yedek, birincilin yayın sunucusuna HMAC sınamasıyla bağlanır; eşleşme parolası
    ağa hiç çıkmaz. İsteğe bağlı Art-Net tanığı UDP `6454`'te dinler.
  - **Ses köprüsü**: TCP `8741` (ses, çözümleme, parça) ve UDP `8742`'de imzalı işaret; ikisi de iki
    yönlü HMAC parolasıyla eşleşir.
  - **HTTP API**: MCP sunucusunda (`127.0.0.1`, aynı jeton ve izin kipi).
  - **MQTT** adını verdiğiniz aracı sunucuya bağlanır; *Komutları kabul et* açık değilse oradan gelen
    komutlar yok sayılır.
  - **sACN** evrenin multicast adresine ya da girdiğiniz makineye gönderir. **WLED** girdiğiniz
    makineye, **WLED Ses Senkronu** `239.0.0.1:11988`'e gönderir; WLED için mDNS araması yalnız
    düğmesine bastığınızda çalışır.
  - **Art-Net girişi** başka bir adres seçmedikçe `127.0.0.1`'de dinler. **Ableton Link** siz
    seçene kadar hiçbir şey göndermez. *Yalnız dinle* bulduğu eşlere yalnız saat sorar; *Oturuma katıl*
    uygulamayı yerel ağda duyurur ve oturumun temposunu yalnız düğmeye basınca değiştirir.
    **DJ ağı** siz seçince UDP 50001'i dinler, hiçbir zaman göndermez.
  - **Çoklu Kopya Kumandası** komutları yalnız listelediğiniz kopyalara iletir.
  - **Söz arama** yalnız eklediğiniz sağlayıcılara sorar; liste boş gelir.
- **Çeviriciler ve üreticiler çevrimdışı çalışıyor** — Shadertoy ve ISF içe aktarma, sahne üretici,
  MilkDrop preset üretici, şarkı sözü dosyaları.
- **Otomasyon kamerayı asla açmıyor.** MilkDrop presetleri `eval` ya da üretilmiş kaynak kod olmadan
  derleniyor; bilinen saldırı dizileri ve bozuk dosyalarla yazılmış enjeksiyon testleri preset
  metninin JavaScript'e ulaşamadığını doğruluyor.

---

## SSS

**Spotify ya da YouTube Music ile çalışan bir Android müzik görselleştirici var mı?**
Evet — CaYaDev SoundVisualizer Android uygulaması diğer uygulamaların çaldığı sesi yakalar (Android 10 ve
sonrası); Spotify'a, YouTube Music'e ya da herhangi bir çalara tepki verir, parçayı ve zamanlı
sözleri gösterir. Ücretsiz ve açık kaynak. Bkz. [Telefonunuzda](#telefonunuzda-android).

**Telefonum bilgisayardaki görselleri yönetebilir mi?**
Evet. Android uygulamasını masaüstü uygulamasıyla Wi-Fi üzerinden QR koduyla eşleştirin; telefon
bilgisayardaki gösteri için canlı kumanda ve editör olur. Bkz.
[Telefon bağlantısı](#telefon-bağlantısı-android).

**Ücretsiz mi?**
Evet. CaYaDev SoundVisualizer MIT lisansıyla açık kaynak. Ücretli katman, hesap ya da filigran yok.

**Stereo Mix ya da sanal ses kablosu gerekiyor mu?**
Windows'ta hayır: sistem sesi doğrudan çıkış aygıtından yakalanıyor. macOS 13 ve üstünde Ekran
Kaydı iznini verince sistem sesi yerleşik olarak yakalanıyor; BlackHole yalnız yedek (mikrofonlar
doğrudan çalışıyor). Linux'ta PulseAudio ya da
PipeWire monitor kaynağı kendiliğinden kullanılıyor.

**Spotify, YouTube, Apple Music ya da bir DAW ile çalışır mı?**
Evet — bilgisayarınız ne çalıyorsa onu görselleştiriyor. Windows'ta yalnız tek bir uygulamayı (örneğin
Spotify'ı) yakalayıp gerisini yok sayabilirsiniz; Çalan Parça parça adını ve kapağı sistem medya
oturumundan okuyor.

**Yeni başlayanlar için ücretsiz VJ yazılımı var mı?**
Evet. CaYaDev SoundVisualizer hazır şablonlar ve Otomatik VJ ile başlayan ücretsiz bir VJ yazılımıdır;
ilk gösteri için kurulum gerekmez. Daha fazlası için Canlı sayfasında F tuşlarında sahneler, T-bar,
vuruşa oturan klip destesi, zaman çizelgesi, MIDI ve OSC var.

**Twitch ya da YouTube canlı yayınına ses görselleştirici nasıl eklenir?**
CaYaDev SoundVisualizer'ı OBS'e tarayıcı kaynağı (saydam katman) olarak ya da Spout/Syphon üzerinden
ekleyin. Bilgisayardaki müziğe tepki verir, parçanın adını ve kapağını gösterebilir.

**YouTube, Shorts ya da Spotify Canvas için müzik görselleştirici videosu nasıl yapılır?**
Şarkıyı açın, bir şablon seçin ve dışa aktarın: tek tıkla profiller YouTube, Shorts ve Spotify
Canvas'ı kapsar; dışa aktarma kare kare çizer, yavaş bilgisayarda bile kare düşürmez.

**Görseller RGB ışıklarımı yönetebilir mi?**
Evet. Windows 11'de Dynamic Lighting klavye, fare ve şeritleri sürer; OpenRGB ve Art-Net de
konuşur, böylece ışıklar ekranla aynı renk ve vuruşları izler.

**OBS katmanı olarak kullanabilir miyim?**
Evet. Yayın Çıkışı'nı açın ve adresi bir Tarayıcı Kaynağı olarak ekleyin. Saydamlık çalışıyor ve OBS
aynı ağdaki başka bir bilgisayarda olabilir. GPU paylaşımı için Spout (Windows) ve Syphon (macOS) da var.

**MilkDrop presetlerimi yükleyebilir mi?**
Evet: tek `.milk` dosyaları, MilkDrop 3 `.milk2` çift presetleri, ZIP paketleri,
klasörler ya da bilgisayarınızda bir arama. Görsel kullanan presetler için uygulamayı bir MilkDrop
`textures` klasörüne yönlendirin. Üçüncü taraf preset paketi gelmiyor; 60 özgün CaYaDev preseti geliyor.

**Bir Winamp ya da projectM eklentisi mi?**
Hayır. WebGL2'de kendi MilkDrop uyumlu motoru olan bağımsız bir uygulama. projectM'i ya da MilkDrop'u
içermiyor.

**Birkaç monitörü ve projektörü destekliyor mu?**
Evet — seçilen her ekranda tam ekran bir pencere, artı projektörler ve LED duvarlar için projeksiyon
haritalama, kenar harmanlama ve basıklık düzeltme.

**Bir parçadan müzik videosu yapabilir miyim?**
Evet. Video Dışa Aktar, güncel sahneyle bir ses dosyasını kare kare videoya, 60 fps'de 4K'ya kadar
çiziyor. Ekran kaydı değil; sonuç bilgisayarınızın hızına bağlı değil.

**Yapay zekâ ajanları kontrol edebilir mi?**
Evet. Kontrol sayfasında MCP'yi açın ve kurulum penceresinin verdiği komutla Claude
Desktop, Codex, Cursor ya da herhangi bir MCP istemcisini bağlayın. Erişim salt okumadan başlıyor.
Komut için bilgisayarda [Node.js](https://nodejs.org/) LTS kurulu olmalı.

**Bilgisayarımı yavaşlatır mı?**
WebGL2 destekli bir GPU gerekiyor. Dizüstü bilgisayarlarda kare hızı sınırını, arkaplan çözünürlük
ölçeğini ve sessizlikte duraklatmayı kullanın; MilkDrop paneli ağ yoğunluğunu ve iç çözünürlüğü
gösteriyor.

**Ekran koruyucu olabilir mi?**
Bir Ekran Koruyucu şablon grubu var ve görseller çalışırken ekran uyanık tutuluyor, ama masaüstü
uygulaması kendini işletim sistemi ekran koruyucusu olarak kaydetmiyor. Android uygulaması v4.0.2'den
itibaren ekran koruyucu ve canlı duvar kâğıdı olabiliyor.

**macOS ve Linux ne kadar destekleniyor?**
İkisi de CI makinelerinde derleniyor ve ses motoru orada yükleniyor. v4.0.1 için macOS sürümü gerçek
bir Mac'te (M2 Pro, macOS 27.2.1, kaynaktan) çalıştırıldı, sistem ve uygulama sesi orada ölçüldü;
kurulu `.dmg` denenmedi. Linux `.deb` paketi Ubuntu 24.04'te sanal makinede çalıştı. Her şey Windows'ta ölçülüyor. Mac ve Linux kullanıcılarından gelecek
raporlar çok değerli.

**Videom tam ekranda ya da Spout'ta donuyor, ya da iPhone videosu oynamıyor.**
Videolar varsayılan olarak işlemciyle çözülüyor; bu, tam ekranda ve Spout/Syphon akışında akıcı
kalmalarını sağlıyor. HEVC/H.265 dosyalar (telefonlarda yaygın) yalnız donanımla
çözülebiliyor: Ayarlar → Uygulama → Donanım Video Çözme'yi açıp uygulamayı yeniden başlatın.

**Verilerim bir yere gönderiliyor mu?**
Hayır. Bkz. [Gizlilik ve güvenlik](#gizlilik-ve-güvenlik).

---

## MilkDrop motoru notları

Motorun uyum çalışması, preset preset ölçülmüş hâliyle. MilkDrop Uyumu varsayılan olarak açık;
kapatmak motorun önceki görünümünü geri getiriyor.

- **Preset dili gerçekten çalışıyor** — sözcük çözümleyici, ayrıştırıcı ve JavaScript kapanışlarına
  derleme. `per_frame` ve `per_pixel` denklemleri gerçek bir warp ağını geri beslemeyle sürüyor.
- **10.347 gerçek preset üzerinde ölçüldü**, projectM'in özgün ve cream-of-the-crop paketlerinden:
  hepsi yükleniyor ve çalışıyor, 10.344'ünde tek bir deyim bile atlanmıyor.
- **`.milk` içe aktarma**, çok dosyalı paketler dahil; derleme hataları dosya dosya bildiriliyor.
- **Uygulama kendi 60 CaYaDev MilkDrop presetiyle geliyor.** Hepsi
  burada yazıldı, yani kendi paketinizi eklemeden de motorun ne yaptığı görünüyor. Otomatik geçişe
  de öteki presetler gibi giriyorlar. Bu sayfadaki görseller onlardan alındı.
- **CaYaDev MilkDrop Presetleri** ([`presets/original`](presets/original), CC BY 4.0) bu gömülü dosyalardır:
  sıfırdan yazılmış shader presetleri. MilkDrop 2 asılları [`presets/original/md2/cayadev`](presets/original/md2/cayadev),
  MilkDrop 3 asılları [`presets/original/md3/cayadev`](presets/original/md3/cayadev) içindedir; uygulama bu asılları gömer.
  Eski oynatıcılar için indirgenmiş kopyalar [`presets/compat/md/cayadev`](presets/compat/md/cayadev) altındadır ve pakete girmez.
  Her birinin geçtiği denetimler klasörün README'sinde; her sürümdeki zip aynı asıl dosyaları taşır.
- **Preset metninden üretilen koda hiçbir şey kopyalanmıyor.** Tanımlayıcılar havuz indekslerine
  dönüşüyor, yani bir preset JavaScript kaçıramaz. Bir enjeksiyon testi bunu doğruluyor.
- **HLSL warp ve composite shader'ları GLSL'e çevrilip GPU'da koşuyor.** Gerçek bir WebGL2
  bağlamında, 10.332 presetlik korpusta ölçüldü: **16.346 shader aşamasının tamamı derleniyor**,
  shader taşıyan 8.485 presetin hepsinde her aşama temiz. Ayrı bir düzenek her preseti gerçekten render edip
  pikselleri okuyor — derlenen bir shader siyah da çizebilir: **yaklaşık %98'i canlı görüntü üretiyor.** Tohumlu kesit bir preset kadar oynayabiliyor: harness geri besleme tamponunu presetler arasında bilerek temizlemiyor, dolayısıyla sınıf eşiğine oturmuş tek bir preset motorda hiçbir şey değişmeden son basamağı kaydırabiliyor.
  İki düzenek de `scripts/` altında, yani sayılar inanılacak değil tekrar üretilecek şey.
- **Görüntü MilkDrop'un kendi değerlerini kullanıyor, yaklaşığını değil.** Her biri korpusu motorun
  gerçekten okuduğu adlarla karşılaştırarak bulundu ve her biri ölçüldü: iki başlık ayarı
  denklemlere hiç ulaşmıyordu (`fZoomExponent` ve `fWaveParam` — presetlerin %66,6'sı ikisinden
  birine dayanıyor); warp ağı dikeyde aynalanmış bir uzayda koşuyordu, yani `dy`, `cy` ve dönme
  yönü tersti (%48,8'i `dy` ya da `cy` kullanıyor); warp titreşimi uydurma sabitlerle çalışıyor,
  `fWarpScale` ve `fWarpAnimSpeed` okunmuyordu (%79,9 ve %44,0); dalga `fWaveSmoothing`'i (%79,0),
  özel dalganın kendi `smoothing`'ini ve `bModWaveAlphaByVolume`'u (%38,9) yok sayıyordu; dış/iç
  kenarlıklar (%37,8) ile merkez karartma (%6,9) ise hiç çizilmiyordu. **MilkDrop Uyumu** anahtarı
  motorun eski görüntüsünü geri veriyor.
- **Ağın dönüşümü MilkDrop'un kendi dönüşümü — MilkDrop 2 kaynağından okundu.** `rad` MilkDrop'ta
  olduğu gibi ölçeklenmemiş, `ang` `(-π, π]` aralığında ve merkez düğümü sabit, en-boy dönüşümün
  başında uygulanıp sonunda geri alınıyor (geniş ekranda daire daire kalıyor), adımlar da MilkDrop
  sırasıyla: ekran ortasında zum, sonra gerdirme, warp, dönme, öteleme. `aspectx` ile `aspecty` yer
  değiştirmişti, yani geniş ekran düzeltmesi yanlış eksene uygulanıyordu. Bulanık kopya kenarında
  karartılıyor (`b1ed`, %68,6'sı istiyor), özel dalgalar MilkDrop genliğinde çiziliyor ve tayf
  isteyen dalga tayfı okuyor (%23,2).
- **Kendi shader'ı olmayan presetler MilkDrop 2'deki gibi görünüyor.** MilkDrop bir presetin warp
  ve birleştirme shader'ını shader metninin varlığından değil dosyanın sürümünden seçiyor, gerisini
  harmanlama geçişlerinden kurulu sabit bir yolla çiziyor. MilkDrop 2'nin kaynağına ve özgün D3D9
  koduna göre denetlendi: orada parlatma `1−(1−c)²`, solarize `2c(1−c)` — motorun kullandığı
  `sqrt(c)` ve `4c(1−c)` değil (10.332 presetlik bir korpusta 410 preset parlatmayı, 83'ü
  solarize'ı açıyor); yankı yönü `(int)x % 4`; yankı açıkken 1'in altındaki gama uygulanmıyor;
  yankıları farklı yöne bakan iki preset geçişte karışırken yankı bir anda dönmüyor, sönüp
  yeniden beliriyor. Sönmesini ya da gamasını yazmayan bir preset 0 yerine MilkDrop'un 0,98 ve
  2,0'ını alıyor, yazmadığı öteki değerler de öyle — MilkDrop'un eksik dalga rengini 0 okuyan
  tuhaflığına kadar; dönme merkezi 0 ise köşede kalıyor. MilkDrop'un denklemlere açmadığı değerler
  (dalga ölçeği ve yumuşatması, sesle sönme, warp hızı ve ölçeği) oradaki gibi dosyadan geliyor, yani
  0 dalga ölçeği dalgayı düzleştiriyor (korpusta 102 preset). Motordan geçirilerek çizildi: her
  durum MilkDrop'un formülüyle 2/255 içinde aynı.
- **Preset dosyaları MilkDrop'un okuduğu gibi okunuyor.** Uyum açıkken anahtarlar büyük/küçük harfe
  duyarlı, iki kez yazılmış bir anahtar MilkDrop'un bulduğu değeri (çoğunlukla ilkini) alıyor,
  numaralı kod ilk eksik numarada bitiyor, tam sayı ayarları kesirlerini atıyor ve denklem satırları
  MilkDrop'un yapıştırdığı gibi, `\\` yorumları dahil, yapışıyor. Korpusta 32 preset farklı
  okunuyor; uyum kapalıyken eski ayrıştırıcı duruyor.
- **Denklemler MilkDrop 2 derleyicisinin kurallarıyla çalışıyor.** Uyum açıkken doğruluk ve eşitlik
  sınamaları onun 0.00001 toleransını kullanıyor, `%` işaretsiz tam sayılarla, `&` ve `|` 64 bit
  tam sayılarla çalışıyor, `megabuf` ve `gmegabuf` indisleri onun yuvarladığı ve sınırladığı gibi
  hesaplanıyor, `rand(n)` gerçel sayı döndürüyor (korpusta 5.361 preset çağırıyor) ve derleyicinin
  `_aboeq` gibi iç adları çalışıyor. Uyum kapalıyken hiçbir şey değişmiyor.
- **Her blok MilkDrop'taki kendi değişkenleriyle çalışıyor.** Uyum açıkken per-pixel kodu ve bir
  dalganın per-point kodu, MilkDrop'un ayrı sanal makineleri gibi kendi değişken alanında koşuyor:
  yalnız MilkDrop'un verdiklerini görüyor (zaman, ses, ağ ölçüsü, q1..q32, dalgada t1..t8), kendi
  değişkenlerini ve `megabuf`ını tutuyor, yazdıkları geri sızmıyor. `reg00`..`reg99` her blokta ve
  presette ortak; şekiller artık init'in oraya bıraktığı rastgele değerleri görüyor. `loop`/`while`
  MilkDrop'taki gibi çağrı başına 1.048.576 turda duruyor.
- **Birleştirme shader'ları MilkDrop'un verdiği ton rengini alıyor.** MilkDrop her birleştirme
  shader'ına `hue_shader` olarak dört köşede yavaşça gezinen renkler veriyor, presetin `fShader`ı
  ne derse desin; `fShader` onları yalnız sabit yolda ölçekliyor. Motor `fShader`ı shader'lara da
  uyguluyordu: korpustaki yaklaşık 950 preset renksiz ya da rengin bir kısmıyla çiziliyordu,
  köşeler de dikeyde aynalanmıştı. Sabit yolda renk artık MilkDrop'un kendi çizim geçişlerinden,
  aralık dışı renklerin sarması dahil, geçiyor.
- **Dokulu şekiller, hareket vektörleri, dönme matrisleri, ağ sıklığı, iç çözünürlük, fare girdisi
  ve preset geçişleri** uygulandı; her sampler adının istediği süzme ve sarma ile okunuyor
  (`sampler_pw_main` noktasal, `sampler_fc_main` süzülmüş+kenetli — presetlerin %22,7'si aynı
  dokuyu iki farklı ön ekle okuyor).
- **Kullanıcı dokuları kendi doku klasörünüzden yükleniyor.** Presetlerin %16,9'u görselini ada
  göre istiyor — `sampler_worms`, `worms.jpg` arıyor. Preset paketleri bu dosyaları getirmiyor;
  MilkDrop › Doku Paketi'ni bir MilkDrop kurulumundaki `textures` klasörüne yöneltin. Klasör
  yoksa preset yine çalışır, o dokunun yerine gürültü kullanılır. Dokular presetin çizildiği her
  yerde yükleniyor: görselleştirici pencereleri, panelin canlı önizlemesi, web çıkışı — görseli
  yayın sunucusundan adıyla, jetonun arkasından alıyor ve sayfaya klasörün yolu değil kısa bir
  özeti gidiyor — ve video dışa aktarımı; dışa aktarım bir sonraki kareyi çizmeden önce dokuyu
  bekliyor, yani aynı iş yine aynı videoyu veriyor.
- **Flaş sınırlama her ekranda aynı.** Varsayılan olarak açık; görüntünün ortalama parlaklığının
  ne kadar hızlı değişebileceğini WCAG 2.3.1'in genel flaş değerinde sınırlıyor: ölçüldüğü kare
  adımında, 30 fps'te, kare başına bağıl parlaklığın 0,10'u. Sınır önceden kare başınaydı, yani
  hızlı bir ekran flaşı daha hızlı geçiriyordu — saniyede üç kez siyahla beyaz arasında gidip
  gelen bir presetle ölçüldü: dönem başına salınım panelin 45 fps'lik önizlemesinde 0,714, 74
  Hz'lik ekranda ise 1,000'dı, flaş hiç kısılmıyordu. Sınır artık saniye başına: önizlemede, 60
  ve 74 Hz'lik pencerelerde, 35 fps'lik pencerede ve web çıkışında aynı biçimde 0,43–0,49.
- **MilkDrop sistemin "hareketi azalt" ayarını izliyor.** İşletim sistemi hareketin azaltılmasını
  istediğinde (Windows'ta Erişilebilirlik › Görsel efektler altında *Animasyon efektleri*
  kapalıyken) flaş sınırlayıcı kapatılmış olsa da açık kalıyor, sesin yükselişinde sert geçiş
  olmuyor ve her değişim 5 saniyede karışıyor. Otomatik geçiş bu uzun geçişle planlıyor, yani
  preset ayarladığınız süre boyunca yine tam görünüyor. Elle *Şimdi kes* yine kesiyor. MilkDrop
  paneli açık olup olmadığını ve nedenini söylüyor; *Hareketi Azalt* iki yönde de geçersiz
  kılıyor: *Her zaman* ya da sistem istese de *Kapalı*. Her ekran kendi sistemine bakıyor — başka
  makinedeki web çıkışı o makineyi izliyor — video dışa aktarımı ise yalnız *Her zaman*'ı izliyor,
  yani bir video onu üreten makineye bağlı değil. Ayarın tarayıcı motorunda taklit edildiği
  yalıtılmış bir kopyada denetlendi; sistemin kendi ayarına dokunulmadı.
- **Kaybolan GPU bağlamı geri geliyor.** Sürücünün sıfırlanması ya da GPU sürecinin çökmesi bütün
  WebGL nesnelerini götürüyor; MilkDrop uygulama yeniden açılana kadar siyah kalıyordu, çünkü kodda
  bunu dinleyen bir yer yoktu. Motor artık kaybı tutuyor: tarayıcıdan bağlamı geri istiyor ve
  geldiğinde programlarını, dokularını ve tamponlarını aynı tuvalde yeniden kuruyor; üç saniyede
  gelmezse — tarayıcı vazgeçmişse ya da bağlam elle kaybettirilmişse — yeni bir tuvalde baştan
  kuruluyor. Çalışan preset iki durumda da yaşıyor: aynı nesne, aynı denklem durumu, aynı saat,
  yani kaldığı yerden sürüyor. Geri gelemeyen tek şey GPU belleğindeki geri besleme tamponunun
  içeriği; görüntü yeniden siyahtan akmaya başlıyor. Chromium'un, GPU süreci çöken bir sayfaya 3B'yi
  kapatma alışkanlığı da kapatıldı: o engel kurtarmanın gidecek yerini bırakmıyordu. GPU öz testi
  çalışan motorda bağlamı iki yoldan da kaybettirip karelerin, piksellerin ve presetin kendi
  durumunun geri geldiğini ölçüyor.
- **Diğer GPU yüzeyleri de dönüyor.** Gerçek bir GPU sıfırlanması bütün bağlamları birden götürüyor;
  gradyan arkaplan, 3B geometri modu, shader modları, efekt zincirleri ve projeksiyon haritalaması
  siyah kalırken MilkDrop'un dönmesi yetmiyordu. Hiçbiri geri besleme ya da birikmiş durum
  taşımıyor; her biri artık bağlamının kaybolduğunu söylüyor ve sahibi aynı ayarlarla yenisini
  kuruyor: katman YERİNDE — aynı sırada, aynı karışım kipi, saydamlık ve z-sırasıyla — yeniden
  kuruluyor, efekt zinciri efektlerini koruyor. Bir yüzey en çok iki saniyede bir yeniden kuruluyor;
  GPU süreci daha kalkmadıysa her karede yeni bir tuval açılmıyor. GPU öz testi çalışan sahnede
  gradyan arkaplanın ve efekt zincirinin bağlamını kaybettirip ikisinin de görüntüyle döndüğünü
  ölçüyor (en parlak örnek 175 ve 206/255, kayıptan öncekiyle aynı).
- **Preset geçişi MilkDrop'un çift boru hattı.** Yeni preset yüklenince eskisi durmuyor: kendi
  nesnesi, kendi derlenmiş shader'ları ve kendi saatiyle yaşamaya devam ediyor ve her karede iki
  presetin de kare ve düğüm denklemleri koşuyor. İki warp ağı düğüm düğüm bir rampa boyunca
  karışıyor — yönlü silme, plazma ya da dairesel, MilkDrop nasıl seçiyorsa öyle rastgele — yani
  ekranın bir bölgesi diğerinden önce dönüyor; aynı rampa iki presetin shader'larının çizildiği
  düğüm alfası oluyor. Geri besleme tamponu ve bulanıklık zinciri **tek**, MilkDrop'ta da öyle.
  Pikselleri hareket ettirmeyen değerler (sönme, dalga ve kenarlık renkleri, blur aralıkları,
  gama) kosinüs eğrisiyle sayısal olarak karışıyor; mantıksal olanlar atlıyor. *Yaklaşık:* iki
  presetin dalga modu farklıysa MilkDrop bir şekli ötekine dönüştürüyor; burada geçiş boyunca yeni
  presetin modu görünüyor.
- **Geçişin maliyeti, ölçülmüş.** İki preseti birden koşturmak neredeyse tam iki katı iş demek, o
  yüzden varsayılanın açık olması ancak arkasında bir sayı varsa savunulabilir. 1280×720'de,
  60 fps'in 16,67 ms'lik bütçesine karşı ortanca kare süresi varsayılan 64'lük ağda
  2,70 ms → 5,20 ms (**bütçenin %31'i**), 32'lik ağda 0,90 → 1,70 ms, en yoğun 96'lık ağda ise
  5,80 → 11,10 ms (%67). Ayrıca *her* preset değişiminin ilk karesi yeni presetin shader'larını
  derliyor: 64'lük ağda sert kesmede 9,10 ms, geçişle 12,10 ms; 96'lık ağda o tek kare
  12,00 → 18,00 ms'ye çıkıp bir kare düşürüyor. Bu yüzden varsayılan 1,7 sn — MilkDrop'un kendi
  `fBlendTimeUser` değeri — ve otomatik preset geçişi varsayılan olarak kapalı, yani geçiş yalnız
  siz istediğinizde koşuyor.
- **Preset değişimi kareyi bekletmiyor.** 900 presette, 1280×720'de ölçüldü: preseti yükleyen kare
  komşularından ortancada 17 ms, en kötü ~119 ms uzundu ve her on değişimden altısı, başka türlü
  tutacak bir kareyi düşürüyordu — bunun onda dokuzu, kare beklerken GPU'nun yeni shader'ları
  derlemesiydi. Sürücü `KHR_parallel_shader_compile` sunuyorsa derleme artık arka planda sürüyor ve
  çalışan preset çizilmeye devam ediyor; değişim — geçiş dahil — yeni programlar hazır olunca,
  ortancada iki üç kare sonra başlıyor. Otomatik geçişte sıradaki preset bir saniye önceden seçilip
  derleniyor, yani değişim yine vaktinde — ölçü kipinde ölçünün başında — geliyor ve diğer ekranlar
  da aynı preseti hazırlıyor. Varsayılan ağda kare düşüren değişimler sert kesmede %61,9'dan
  %4,9'a, geçişte %61,7'den %8,1'e indi. Video dışa aktarımı derlemeyi yine bekliyor; bir presetin
  hangi karede göründüğü makineye bağlı değil.
- **Yeni parça sıradaki preseti getirebilir.** Otomatik geçişin yanında *Parça Değişince* ayarı,
  Şimdi Çalıyor yeni bir parça gördüğünde sıradaki presete geçiyor — seçilen sırayla, rastgele de
  dahil. Zamanlayıcı kapalıyken de çalışıyor, kilit bunu da durduruyor ve seçimi yalnız lider ekran
  yapıyor, yani bütün ekranlar birlikte değişiyor. Uygulama açılırken zaten çalan parça sayılmıyor,
  iki parça arasındaki boşluk da.
- **Favoriler, etiketler ve yazara göre arama.** MilkDrop panelinin listesinde presetleri yıldızla
  işaretleyin, ekrandakini *Favori* ile (bir MIDI ya da OSC eşlemesinden de) ve onlara kendi
  etiketlerinizi verin. Arama adda, yazarda ve etiketlerde. MilkDrop adları çoğunlukla "Yazar -
  Başlık"; `yazar:geiss` (ya da `author:`) Geiss'in presetlerini buluyor, adını anan bir başlığı
  değil, `#sakin` bir etiketi buluyor. *Süz* listeyi favorilere ya da bir etikete, *Yazar* bir
  yazara daraltıyor. *Havuz* otomatik geçişi — zamanlayıcı, sert geçiş ve parça değişimi —
  favorilerle ya da bir etiketle sınırlıyor; Önceki, Sonraki, Rastgele ve liste yine bütün presetlere gidiyor.
  Favori ve etiketler puanlarınızın yanında, ayarlarda duruyor, preset dosyalarında değil; paket
  üçünü de taşıyor: *Görünenleri Paketle* listede görünen presetleri onlarla birlikte yazıyor, paketi
  içe aktarmak onları yeni kopyalara bağlıyor. Yalıtılmış bir kopyada denetlendi: havuz üç favoriye
  ayarlıyken görselleştirici penceresi o üçünde döndü, başka hiçbir presete geçmedi.
- **Büyük preset kütüphaneleri hafif kalıyor.** Her kayıt ya da silme bütün preset dosyalarını
  yeniden okuyor ve bütün listeyi kaynaklarıyla panele, her pencereye ve her web istemcisine
  gönderiyordu. Tam bir MilkDrop kütüphanesinin 10.347 presetiyle (116 MB) tek bir silme uygulamayı
  ~2,4 saniye tutuyordu ve panel 631 MB kullanıyordu. Presetler artık bir kez okunup tutuluyor; bir
  değişiklik yalnız değişeni gönderiyor. Aynı büyüklükte bir kayıt artık 91 ms sürüyor, panel 273 MB
  kullanıyor. MilkDrop presetleri eklenip silindiğinde ekrandaki MilkDrop görüntüsü artık baştan
  başlamıyor. Web istemcileri MilkDrop presetlerini kaynaksız alıyor (2.000 presette ~30 MB yerine
  271 KB) ve web çıkışı bir presetin kaynağını ancak onu çizecekken istiyor.
- **Bütün bir MilkDrop kütüphanesini içe aktarın.** MilkDrop panelindeki *ZIP Paketinden İçe
  Aktar*, *Klasörden İçe Aktar* ve *Makinede Ara* bir kütüphaneyi tek seferde alıyor: iç içe
  klasörler, paketin dokuları ve istenirse paketin kategori klasörleri etiket olarak. Neyin
  ekleneceğini (preset, doku, MB ve neyin atlanacağı: MilkDrop 3'ün `.milk2` çift presetleri, sınırı
  aşan dosyalar, şifreli ZIP girdileri) görüp onaylamadan hiçbir şey kopyalanmıyor. Aynı ad ve
  içerikteki presetler atlanıyor, yani bir paketi iki kez almak bir şey eklemiyor. Dokular
  uygulamanın kendi klasörüne gidiyor ve seçtiğiniz doku klasöründen sonra aranıyor; paketin
  `sampler_worms`'u klasör seçmeden de çalışıyor. Arama bilinen Winamp, foobar2000 ve projectM
  klasörlerine ve İndirilenler, Masaüstü, Müzik, Belgeler'e — sistem onları nerede tutuyorsa —
  bakıyor ve birkaç saniyede duruyor; sayımını bitiremediği bir kütüphane size sorulmadan önce
  baştan taranıyor. Uygulamayla hiçbir preset paketi gelmiyor. Gerçek paketlerle ölçüldü: 9.795
  presetlik bir klasör 1,1 sn'de tarandı, 6,2 sn'de içe aktarıldı; ikinci kez almak hiçbir şey
  eklemedi.
- **Preset küçük resimleri.** MilkDrop panelindeki listenin *Izgara* düzeni var: her preset kendi
  küçük resmiyle görünüyor, yani bir preset görünüşünden bulunabiliyor. Her küçük resim arka planda
  bir kez çiziliyor — presetin ilk iki saniyesi, örnek sesle, siyah bir ekrandan — uygulamanın
  verisinde saklanıyor ve preset ya da kullandığı bir doku değişince yeniden çiziliyor. Yalnız
  kaydırıp baktığınız presetler çiziliyor. Aynı anda MilkDrop çizen bir görselleştirici penceresi
  bunu neredeyse hiç fark etmedi: hiçbir karesi 27 ms'den uzun sürmedi. Bunu yaparken bulundu: başka
  bir MilkDrop penceresi çizerken ve bilgisayar meşgulken, tamponlarını yeni kuran bir MilkDrop
  görüntüsü (yeni bir pencere, yeniden boyutlandırma, küçük resim, video dışa aktarımı) öbür
  pencerenin görüntüsüyle başlayabiliyordu. Tamponlar artık sıfırdan başlıyor.
- **Kendi preset üreticimiz.** *Studio → MilkDrop Preset Üretici* dört kaydırıcıdan — enerji,
  sıcaklık, yoğunluk ve hareket — ve bir tohumdan özgün bir MilkDrop preseti yazıyor. Çevrimdışı
  çalışıyor; kullandığı hareket, dalga, şekil ve shader kalıplarının hepsi bu uygulama için
  yazıldı: 30 karakterden uzun hiçbir satırı 10.332 presetlik bir korpusta geçmiyor. Preset
  kaydedilmeden, önizleme olarak hemen yükleniyor; *Kütüphaneye Kaydet* onu saklıyor. Kaydırıcıyı
  oynatmak tohumu değiştirmiyor: başka bir preset değil, aynı presetin daha enerjik ya da daha sıcak
  renkli hâli geliyor; `72-15-60-88-2n9c` gibi bir kod aynı preseti geri getiriyor. Üretilen
  presette flaş yok: renkleri her ses düzeyinde aralıkta kalıyor, ters çevirme, solarize ve
  parlatma hiç kullanılmıyor. 200 üretilmiş presette sessizlik, örnek ses ve yüksek bir bas
  çizgisiyle ölçüldü: bütün shader'lar derlendi; hiçbiri siyah kalmadı, beyaza doymadı, saniyede
  ikiden çok yanıp sönmedi ya da donmadı.
- **Kütüphaneden karışım.** Aynı kart zaten sahip olduğunuz presetlerin parçalarından bir preset
  kuruyor: görünüm (sönme, yankı, gama, ana dalga), hareket denklemleri, özel dalgalar, özel
  şekiller, warp shader'ı ve birleştirme shader'ı — her biri bütünüyle tek bir presetten, satır
  satır kopyalanarak. *Yeni Karışım* her parçayı MilkDrop panelinin listesinde görünen
  presetlerden rastgele çekiyor, yani oradaki arama ve süzgeç burada da geçerli, ve yalnız o
  parçası olan presetlerden. Tek bir parça yeniden çekilebiliyor ya da altısı birden ekrandaki
  presetten başlayabiliyor; oklar önceki karışımlara dönüyor, *Kütüphaneye Kaydet* birini saklıyor.
  Karışım parçalarını veren presetlerin görünüşünü taşıyor, yani onlardan daha parlak ya da daha
  karanlık çıkabilir. 10.332 presetlik bir korpusta denetlendi: tek presetten kurulan karışım
  presetin kendisi, 5.000 rastgele karışımda da her parça onu veren presetinkiyle birebir aynı.
  300 rastgele karışım motorda koşturuldu; hiçbir shader aşaması düşmedi.
- **Preset düzenleyici.** *Studio → MilkDrop Preset Düzenleyici* ekrandaki preseti açıyor: kare ve
  piksel denklemleri, özel dalgalar ve şekiller, warp ve birleştirme shader'ları ve ana değerler ayrı
  sekmelerde; değişiklik, yazmayı bıraktıktan bir an sonra çalışan görüntüde. Hatalar presetin kendi
  satırını (`per_frame_14`) kendi metniyle gösteriyor, üretilmiş kodu değil; shader'lar yazarken
  derleniyor. Yakınlaşma, bükülme, dönme, sönüm ve yankı kaydırıcıları, presetin denklemleri değeri
  her karede yeniden yazıyorsa bunu söylüyor. Asıl preset hiç değişmiyor: *Yeni Preset Olarak
  Kaydet* sizin sürümünüzü saklıyor ve yalnız değiştirdiğiniz yazılıyor — dosyanın geri kalanı
  baytı baytına aynı.
- **MilkDrop 2 ve MilkDrop 3 kuralları.** *Preset Biçimi* ayarı — Otomatik, MilkDrop 2 ya da
  MilkDrop 3 — presetin kimin dosya kurallarıyla okunacağını seçiyor: MilkDrop 3'ün 16 özel dalgası
  ve şekli ve q1–q64'ü ya da MilkDrop 2'nin dördü ve q1–q32'si. Otomatik, bu uzantıları kullanan
  preseti MilkDrop 3 kurallarıyla okuyor ve panel hangilerini kullandığını söylüyor. MilkDrop 3'ün
  1–6 numaralı sert geçiş kipleri kendi eşik ve gecikmeleriyle seçilebiliyor. `.milk2` çift presetleri,
  iki presetinin donmuş bir karışımı olarak yükleniyor. Yeni dalga biçimleri, yeni geçişleri ve
  shader'da `get_fft` henüz yok: nasıl davrandıklarını tarif eden bir kaynak yok.
- **`milk_img.ini`'den sprite'lar.** MilkDrop 2 gösteri sırasında kendi resimlerinizi görüntünün
  üstüne çiziyor: her biri `milk_img.ini`de bir resim, bir kez çalışan ve her kare çalışan koduyla
  tanımlı ve numarasıyla başlatılıyor. Dosyayı MilkDrop panelinde seçin; panelin listesinden, bir
  MIDI ya da OSC eşlemesinden ya da görselleştirici penceresinde MilkDrop'un kendi tuşlarıyla
  başlatın — K ve iki hane başlatır, SHIFT+K ve iki hane o numarayı siler, DELETE en yeniyi siler.
  Aynı anda 16 tane; beş karışım kipi, renk anahtarı, döşeme, çevirme ve `burn` (sprite resmini
  geri beslemede bırakıyor, presetle akıyor) MilkDrop 2'nin kaynağına göre. Bütün ekranlar aynı
  sprite'ı gösteriyor, `rand` dahil: başlatma kendi tohumunu taşıyor. Üç ekran, web çıkışı, Spout
  ve panel önizlemesiyle yalıtılmış bir kopyada ölçüldü: altısı da yoklama resmini her ölçüm
  noktasında çizdi, `rand` ile konumlanan sprite hepsinde aynı x/y'deydi ve basılan bir sprite'ın
  resmi o öldükten sonra olduğu yerde kaldı. Sprite canlı bir araç; video dışa aktarımına girmiyor.
- **Otomatik geçiş artık geçiyor.** Paneldeki Otomatik Geçiş kaydırıcısı motor geldiğinden beri
  oradaydı ve hiçbir yer onu okumuyordu: iki saniyeye ayarlanınca aynı preset ekranda kalıyordu
  (çalışan uygulamada ölçüldü — dokuz saniye, değişim yok). Artık her *n* saniyede, sırayla ya da
  rastgele geçiyor; rastgelede o an ekrandaki preset hiç seçilmiyor, çünkü aynı presete "geçmek"
  ekranda hiçbir şeyi değiştirmez. Geçişi görselleştirici kendi kare saatiyle yapıyor, yani panel
  kapalıyken ya da örtülüyken de durmuyor; geçilen preset ayar dosyasına yazılmıyor, o dosya her
  değişiklikte baştan yazılıyor. Panelin Yüklü Preset satırı ekrandakini gösteriyor, panel
  önizlemesi de kendi sırasını koşturmak yerine görselleştiriciyi izliyor.
- **Preset zamanlaması MilkDrop 2'ninki.** MilkDrop 2'nin otomatik geçiş çevresinde yaptığı üç
  şey eksikti; artık onun kaynağına göre çalışıyor. Sonraki geçiş, geçiş süresi, aralık ve en fazla
  *n* saniyelik rastgele bir paydan sonra geliyor; pay her presette bir kez çekiliyor (MilkDrop'un
  kendi varsayılanı 16 sn artı 10 sn'ye kadar pay; bizde istenmedikçe pay yok). Kilit otomatik
  geçişi ve sert geçişi durduruyor, açılınca kalan süre kaldığı yerden sayıyor. Sert geçiş de —
  MilkDrop'taki gibi varsayılan kapalı — bas, orta ve tiz, her biri kendi uzun ortalamasına göre,
  birlikte eşiğin üç katını aşınca karışmadan yeni presete geçiyor; eşik her kesimde iki katına
  çıkıp sonra geri iniyor, yani arka arkaya patlamalar arka arkaya kesim yapmıyor. MilkDrop bu
  inişe 60 saniyelik yarı ömür diyor ama katsayısı 2·ln 2, yani fazlalık aslında 30 saniyede yarıya
  iniyor; formül olduğu gibi korundu ki bir preset burada da orada kestiği sıklıkta kessin. Bir
  presetin `progress` değeri de artık MilkDrop'taki anlamında — presetin planlanan ömrünün ne kadarı
  geçti — on saniyelik bir testere dişi değil. Korpusta onu okuyan 23 presetin 10'u geçişten hemen
  önce sönmek için `above(progress, 0.99)` yazıyor ve testere dişi onları on saniyede bir
  söndürüyordu; otomatik geçiş kapalıyken planlanmış bir geçiş yok ve `progress` 0'da kalıyor,
  MilkDrop'ta kilitli bir presette olduğu gibi.
- **Puan ve geçmiş, MilkDrop'un tuttuğu gibi.** Her presetin puanı kendi dosyasında (`fRating`,
  yoksa 3) ve MilkDrop rastgele sırasını bu puanların birikimli dağılımından seçiyor: 1 puanlı bir
  preset 5 puanlının beşte biri sıklıkta geliyor, 0 puanlı ise kendiliğinden hiç gelmiyor. Rastgele
  sıra artık aynı biçimde çalışıyor — MilkDrop'taki gibi varsayılan açık, bir anahtarla — ve panel
  ekrandaki presete sizin verdiğiniz puanı değiştirilebilen yıldızlarla gösteriyor; puan
  vermediğiniz preset boş görünüyor, rastgele sıra ise onu kendi dosyasındaki puanla ağırlıklandırmayı
  sürdürüyor. Verdiğiniz puan presete değil
  ayarlara yazılıyor, çünkü bir preseti kaydetmek bütün kitaplığı kaynaklarıyla birlikte bütün
  pencerelere yeniden gönderiyor. Önceki ve Sonraki artık son tıkladığınız presetten listede adım atmak yerine
  gerçekten gösterilenlerin geçmişinde geziyor; otomatik geçişin ve sert geçişin seçtikleri de
  içinde, geçmiş MilkDrop'un 64 adımını tutuyor. Bir fark bilinçli: geri gidildikten sonra yeni bir
  preset gelirse ileri kısım atılıyor, tarayıcıdaki gibi; MilkDrop'un otomatik geçişi ise onu
  yeniden oynatırdı — burada geçmiş panelde, seçim ise görselleştiricide yapılıyor.
- **MilkDrop MIDI ve OSC'de.** Denetleyiciler uygulamanın geri kalanını sürebiliyordu ama
  MilkDrop'ta hiçbir şeyi değil. Artık yedi MilkDrop eylemi var — sonraki, önceki, rastgele, şimdi
  kes (MilkDrop'un H'si: sıradaki preset, karışmadan), kilit, puan artır ve puan azalt — ve panelin
  kendi kodundan geçiyorlar, yani geçmiş, puan ağırlığı ve kilit denetleyiciden de aynı çalışıyor;
  bir de altı ayar: geçiş süresi, otomatik geçiş aralığı, rastgele pay, sert geçiş eşiği, ağ
  sıklığı ve iç çözünürlük. Son ikisi yalnız panelin kendi değerlerini alıyor: düğmenin yolu eşit
  kovalara bölünüyor, çünkü aradaki her değer ağı ya da çerçeve tamponlarını yeniden kurardı.
- **Preset ölçüde değişiyor.** Otomatik geçiş saniye yerine ölçü sayabiliyor: her *n* ölçüde bir
  preset ölçünün ilk vuruşunda değişiyor ve geçiş süresi tam vuruşa yuvarlanıyor, yani geçiş de
  bir vuruşun üstünde bitiyor (120 BPM'de 1,7 sn üç vuruşa, 1,5 sn'ye iniyor). Tempo panelin değil
  görselleştiricinin kendi sesinden kestiriliyor — panelin döngüsü görselleştirici onu örtünce
  duruyor, otomatik geçişin görselleştiricide koşmasının sebebi de bu — ve BPM kilidi ile tap tempo
  Tempo ve Otomatik VJ'deki ayar; yani uygulamada iki değil tek tempo kilidi var. Tempo
  bulunamazsa geçiş Otomatik VJ'deki gibi zamana düşüyor, ölçü sayısının iki katı saniyede ve en
  az 4 sn'de bir, ve panel bunu söylüyor; bulunduğunda görselleştiricinin BPM'ini ve ölçü sayısını
  gösteriyor.
- **Her ekran aynı preseti gösteriyor.** Otomatik geçiş ya da sert geçiş açıkken her
  görselleştirici penceresi, Spout/Syphon çıkışı ve web çıkışı kendi sırasını koşturuyordu:
  rastgele sırada her ekranda başka bir preset vardı — aynı preset bile farklıydı, çünkü dört
  `rand_preset` sayısı ve geçişin deseni her birinde ayrı çekiliyordu. Artık seçimi tek motor
  yapıyor — ilk görselleştirici penceresi, yoksa Spout/Syphon penceresi, o da yoksa panel
  önizlemesi — ve diğerleri onun seçimini aynı tohumla, yani aynı `rand_preset` ve aynı geçişle
  gösteriyor. Üç pencere, Spout, web çıkışı ve önizlemede, 2 sn'de bir rastgele sırayla ölçüldü:
  altısı 60 örneğin 58'inde aynı presetteydi, kalan ikisi geçiş anına denk geldi; `rand_preset`i
  düz renk olarak çizen presetler piksel piksel aynıydı. Önceden altı yüzey örnek başına ortalama
  5,7 farklı görüntü veriyordu. MilkDrop › Ekranlar › Her ekran kendi seçer ayrı sıraları geri
  getiriyor. Her karede çekilen rastgelelik (`rand_frame`) ekrandan ekrana hâlâ farklı.
- **Işıklar MilkDrop'un renklerini alabiliyor.** Işıklar arkaplanı ya da temayı izleyebiliyordu,
  MilkDrop'un çizdiğini değil. Yeni renk kaynağı MilkDrop görüntüsü (canlı) — Aydınlatma › Renk
  Kaynağı'nda ya da doğrudan MilkDrop panelinde — o anki kareyi saniyede yaklaşık 30 kez okuyor:
  kare 64×16'ya küçültülüp soldan sağa sekiz dilime bölünüyor; her dilimin rengi parlaklıkla
  ağırlıklı, yani koyu arkaplandaki küçük ama parlak bir ayrıntı da sayılıyor; ton korunuyor,
  parlaklığı ışık kipi belirliyor. Dynamic Lighting, OpenRGB ve Art-Net üçü de alıyor; OpenRGB de
  örneklenmiş paleti artık Dynamic Lighting'le aynı biçimde kullanıyor, eskiden ayardaki gradyanı
  çiziyordu. Art-Net üzerinden, solu kırmızı sağı mavi bir görüntüyle ölçüldü: sekiz armatürün ilk
  dördü kırmızı, son dördü mavi; önceden sekizi de yedek rengi gösteriyordu. Pencere örneklemeyle
  75,2 Hz, örneklemesiz 75,0 Hz'te çalıştı.
- **MilkDrop katmanı sahne geçişinde yaşamaya devam ediyor.** Sahne geçişi varış sahnesinin bütün
  katmanlarını sıfırdan kuruyordu; MilkDrop için bu, presetin baştan başlaması, geri besleme izinin
  silinmesi ve otomatik geçişin elle seçilen presete dönmesi demekti. Dinamik renk teması her
  parçada paleti değiştiriyor ve palet sahne değişimi sayılıyor; ikisi açıkken bu her parçada
  oluyordu — MilkDrop'un hiç okumadığı renkler için. Katman artık varış sahnesinde kalıyor, giden
  sahne aynı tuvali bir vekil üzerinden gösteriyor: MilkDrop koşmaya devam ederken çevresindeki
  katmanlar geçiş yapıyor. Çalışan uygulamada, tek koşuda, aynı palet değişimiyle ölçüldü:
  düzeltme yokken elle seçilen presette yeni bir örnek doğdu, düzeltmeyle aynı örnek gösterdiği
  presette kaldı.
- **Presetler müziği MilkDrop'un duyduğu gibi duyuyor.** MilkDrop `bass`, `mid`, `treb` ve `_att`
  sürümlerini kendi zinciriyle hesaplıyor ve presetler o zincirin davranışına göre yazılmış. Biz
  bunları görselleştiricinin bantlarından türetiyorduk — iki kez yumuşatıp altı saniyelik bir
  ortalamaya bölerek — ve aynı sentetik davul parçasıyla ölçüldüğünde `bass` bir kick'ten hemen
  sonra vuruşlar arasındakinden *düşük* çıkıyordu (0,93 kat; MilkDrop 2,45 kat), `_att` değerleri
  vuruşta hiç yükselmiyordu. MilkDrop Uyumu açıkken altısı da artık MilkDrop'un kendi zincirinden
  geliyor: en yeni 576 örnek, Hann pencereli 1024 noktalı FFT ve MilkDrop'un eşitleyicisi, tayfın
  alt yarısında toplanan üç bant, `_att` için hızlı ve asimetrik bir ortalama, bölen olarak da dört
  saniyelik bir ortalama. Bağımsız bir referans uygulamayla 3,2e-6 içinde tutuyor. Bilerek farklı
  iki şey var, ikisi de ölçüldü: ortalamalar sıfırdan değil, içinde ses olan ilk kareden başlıyor
  (katman sessizlikte kurulduysa MilkDrop'un kendi başlangıcı her değeri bir an ~250'ye
  fırlatıyor); ve değerler 30'da kesiliyor — test parçasında müziğin kendisi en çok 11,2'ye,
  sekiz saniyelik bir breakdown'dan sonraki drop 18,6'ya çıkıyor, yani tavan yalnız uzun bir
  sessizlikten dönüşün ilk karelerine değiyor, MilkDrop'un orada 234'e çıktığı yerde. Hassasiyet
  kaydırıcısı değerlerin 1'den ne kadar uzaklaştığını ölçeklemeye devam ediyor: varsayılan 0,7
  MilkDrop'tan %30 az, 1 MilkDrop'un kendisi.
- **Kare değişkenleri her karede sıfırlanıyor, MilkDrop nasıl sıfırlıyorsa.** MilkDrop `per_frame`
  koşmadan önce bütün yerleşik kare değişkenlerini preset dosyasından yeniden yüklüyor ve
  `q1..q32`yi `per_frame_init`in bıraktığı değere döndürüyor. Bizim havuz kalıcıydı: korpusun
  %19,5'inin yazdığı `q1 = q1 + x` her karede aynı sonucu vermek yerine sınırsız büyüyordu. Preset
  yazarının kendi değişkenleri MilkDrop'ta olduğu gibi kalıcı kalmaya devam ediyor.
- **`vol` ve `vol_att`, MilkDrop shader'a ne veriyorsa o — hatasıyla birlikte.** MilkDrop'un shader
  başlığı bunları bass/mid/treb sabitlerinin dördüncü bileşeni yapıyor ve o bileşeni dolduran satır
  `0.3333f * (imm_rel[0], imm_rel[1], imm_rel[2])` diyor — bir virgül işleci, yani değer `treb`in üçte
  biri; motorun verdiği üç bandın ortalaması değil. 96 preset (%0,93) bunları shader'da okuyor ve
  MilkDrop'un değerine göre ayarlandı. Denklemlerde MilkDrop'ta `vol` hiç yok; özel dalga ve şekil de
  yalnız MilkDrop'un onlar için kaydettiği girdileri görüyor: motor `vol`, `vol_att`, ağ boyutu,
  en-boy çifti ve piksel ölçüsünü de her dalga ve şekle kopyalıyordu. Denklemler anahtar açık ve
  kapalı koşturulduğunda 19 preset (%0,18) bir dalgayı ya da şekli farklı çiziyor, hepsi aynı
  sebeple: kare denklemleri `vol`'ü kendi değişkeni olarak atıyor ve bir şekil onu okuyor; MilkDrop o
  şekle kendi sıfırını veriyor. İkisi de MilkDrop Uyumu anahtarına bağlı.
- **Tayf dalgası MilkDrop'un tayfını MilkDrop'un ölçeğinde alıyor.** MilkDrop'taki `0,15` çarpanı
  kendi FFT'sinin ürettiği büyüklüğe göre seçilmiş, yani 0..1'e normalleştirilmiş bir dizi doğru
  biçimi yanlış boyutta çizer. Zincir kaynaktan yeniden kuruldu: ±128 örnek birimi, iki katsayılı
  yumuşatma, 576'lık Hann penceresi, normalleştirilmemiş 1024 noktalı FFT ve
  `-0,02·ln((512-i)/512)` eşitleyicisi; MilkDrop gibi en yeni 576 örnek üzerinde — 2048
  örneklik tamponun en eski 576 örneğini okuyordu, sesin ~30 ms gerisinden. *Yaklaşık:*
  göz–frekans ekseni, çünkü bizim örneklerimiz MilkDrop'un kaynak hızında değil AudioContext
  hızında geliyor.
- **Dalgalar en yeni sesi, iki kanaldan, MilkDrop'un hizaladığı gibi hizalanmış okuyor.**
  Varsayılan dalga ve özel dalgalar 2048 örneklik tamponun en eski 576 örneğini okuyordu, sesin
  ~30 ms gerisinden; sağ kanal yerine aynı tek kanalın 128 örnek ötesi çiziliyordu. MilkDrop Uyumu
  açıkken her kanalın en yeni 576 örneği artık MilkDrop'un hizalamasından geçiyor: pencere önceki
  karenin penceresiyle altı yarılamada kabadan inceye karşılaştırılıyor ve en fazla 95 örnek
  kaydırılıyor; sabit bir ton, pencerenin o kare nereye düştüğüne göre kaymak yerine ekranda
  yerinde duruyor. Çizilen 480 örneğin ötesindeki 96 örnek MilkDrop'taki gibi sıfırlanıyor ve
  varsayılan dalganın nokta sayıları 512'den değil bu 480'den başlıyor. Tayf dalgasının iki
  değeri artık sol ve sağ kanalın tayfı. Korpusun üçte birinde (%33,1) 480'den fazla örnekli bir
  özel dalga var ve MilkDrop'ta bu, dizinin başlangıcının önünden okuyor; okumanın öbür kanala
  düştüğü yer birebir, iki kanalın ötesi sıfır.

---

## Derleme ve dağıtım

```bash
npm run icons
```

```bash
npm run dist:win
```

```bash
npm run dist:mac:arm64
```

```bash
npm run dist:linux
```

| Platform | Çıktı | Derlendiği yer |
|----------|-------|----------------|
| Windows | `CAYADEV Visualizer Setup ….exe` (kurulum), `…-portable.exe` | Windows |
| macOS | `….dmg` ve `….zip` (içinde `.app`) — Apple Silicon | macOS |
| Linux | `….AppImage` ve `….deb` — x64 | Linux |

**Her platform kendi üzerinde derleniyor.** `audify` yerel bir modül ve **çapraz derlenemiyor**:
Windows'ta üretilen bir macOS paketi arayüzü gösterir ama ses yakalamaz. Bu yüzden GitHub Actions iş
akışı macOS'u `macos-latest`, Linux'u `ubuntu-latest` üzerinde derliyor. Windows CI yerine yerelde
derleniyor, çünkü kurulum programı Dynamic Lighting kimliğini kaydediyor ve bunun için CI makinesinde
olmayan bir sertifika gerekiyor — CI'de derlenen bir kurulum farklı bir ürün olurdu.

### macOS'ta ilk açılış

Uygulama **macOS 13 Ventura veya sonrasını** istiyor; Electron 44 macOS 12 desteğini bıraktı.

**macOS paketleri imzasız** ve onaylı değil. macOS imzasız indirmeleri karantinaya alıyor ve *hasarlı,
açılamıyor* diyor; macOS 15 ve sonrasında sağ tıklayıp **Aç**'ı seçmek bunu kaldırmıyor. Uygulamayı
Uygulamalar'a sürükleyin ve bayrağı bir kez kaldırın:

```bash
xattr -dr com.apple.quarantine "/Applications/CaYaDev SoundVisualizer.app"
```

4.0.0'dan mı geliyorsunuz? Mac uygulamasının adı artık **CaYaDev SoundVisualizer**; eski
**CAYADEV Visualizer**'ı Uygulamalar'dan Çöp Sepeti'ne sürükleyin. Ayarlar ve kitaplıklar korunur.

Sonra her seferinde normal açılıyor. Sistem sesini yakalamak için sorulduğunda **Ekran Kaydı** iznini
verin (ya da Sistem Ayarları › Gizlilik ve Güvenlik'ten). **BlackHole** gibi sanal bir aygıt yalnız
yedek olarak gerekir.

**Linux** PulseAudio ya da PipeWire istiyor. `.deb` bağımlılıkları arasında `libpulse0`'ı bildiriyor;
AppImage aynı kitaplığın zaten kurulu olmasını bekliyor. **Varsayılan** seçiliyken uygulama ses
sunucusuna varsayılan çıkışı sorar ve o çıkışın monitörünü dinler; çıkışı değiştirdiğinizde (kulaklık,
HDMI, USB) yakalama onu izler. PipeWire'ın PulseAudio katmanı (`pipewire-pulse`) gerekir. Bu çalışamıyorsa
Ses Sorununu Çöz o makineye uyan nedeni söyler.

### Dosyaları sürüme yükleme

Bir sürümün dosya listesinde her dosyanın yanındaki açıklama `gh release upload dosya#etiket` ile
yazılıyor. Tablo bir betikte duruyor:

```bash
npm run release:assets -- v3.1.3 --dir=<CI çıktılarının indirildiği klasör>
```

Beklenen her dosyayı `dist/` içinde ve `--dir` ile verilen klasörlerde arıyor, hepsi yoksa hiçbir şey
yüklemiyor, ve sonra her etiketin gerçekten yazıldığını doğrulamak için sürümü yeniden okuyor. Ne
yükleneceğini görmek için `--dry-run`, yayımlanmış bir sürümü denetlemek için `--check`, kısmi yükleme
gerçekten isteniyorsa `--partial` ekleyin.

### Ekran görüntülerini yeniden üretme

```bash
npm start -- --shots
```

Bu sayfadaki her paneli, sahneyi, klibi ve mod paftasını sentetik bir sinyalden, İngilizce arayüzle
`docs/screenshots/` altına çiziyor. Gerçek ses yakalamıyor, kamerayı açmıyor, ayarlarınıza yazmıyor, ve
o an ne çalıyorsa onun yerine elle yazılmış parça bilgisi kullanıyor. `--only=<ad>` eşleşen dosyalarla
sınırlıyor (panel sayfaları için `--only=panel-`). Panel sayfaları bir demo şov gösteriyor: sekiz örnek
sahne, zaman çizelgesi, klip destesi, efekt zinciri ve adlı makrolar; telefon kumandası uygulamanın kendi
yayın sunucusundan çekiliyor. En üstteki Sahne sayfası klibinin (`showcase-scene.webp`) kendi demo
sahnesi var; raftaki preset küçük resimleri çizilince panelin boyama akışından kaydediliyor. Panel PNG'leri dither'lı paletle küçültülüyor (boyutun yaklaşık dörtte biri,
ortalama fark 3 seviyenin altında).

---

## Testler

```bash
npm test
```

```bash
npm start -- --smoke
```

**5734 birim testi, hepsi geçiyor.** Satır çalıştırmak için değil, cevap denetlemek için yazıldılar:

_Sayı koşunun toplamıdır (`# tests`). Birkaç test ortama bağlı (git çalışma kopyası, Node 22'nin yerleşik WebSocket'i, electron-builder şeması); bunlar eksikse geçti değil atlandı sayılır. Yani `geçen + atlanan` hep bu sayıya eşittir; atlanan sayısı bir makinede 0, başka birinde 1–4 olabilir._

- **Formüller**, tanımlarından elle türetilmiş değerlerle sınanıyor — Viviani eğrisinin küre üzerinde
  kalması, simidin boru yarıçapı, Chladni'nin m↔n antisimetrisi, her çekicinin sınırlı kalması ve görüş
  hacminin içine düşmesi.
- **Tempo**, bilinen BPM'li sentetik sinyallerle ölçülüyor (90/120/128/140/174 →
  89.8/120.4/127.9/140.0/173.7).
- **Çözümleme**, cevabı bilinen sinyallerle sınanıyor: bilinen bir akor o akor olarak, 220 Hz'lik bir
  ton 220 Hz olarak dönmeli.
- **Art-Net**, ArtDMX başlığına karşı bayt bayt doğrulanıyor.
- **Yapılandırma göçü**, 1.3 ve 2.0 ayar dosyalarını tek bir değer kaybetmeden açıyor.
- **Preset ve paket yükleyicilerinin enjeksiyon ve bozuk girdi testleri**, hiçbir MilkDrop
  presetinin JavaScript kaçıramayacağını doğruluyor.
- **MCP kapsamı**, yeni bir ayar ya da özellik ona uyan bir araç ya da yol kuralı olmadan eklenirse
  başarısız oluyor.

**GPU öz testi** gerçek uygulamayı gerçek bir GPU'da çalıştırıyor. Kayıtlı her görselleştirici modunu
ve arkaplanı çizip her birinin tuvalini kurduğunu ve shader tabanlı modların derlendiğini denetliyor;
her efektin ve her 3B formülün boş olmayan bir görüntü bıraktığını ölçüyor; her yerleşik Studio
shader'ını derliyor; MilkDrop'un, degrade arkaplanın ve efekt zincirinin WebGL bağlamını kaybettirip
geri getiriyor; OBS katmanını gerçek yayın sunucusundan yüklüyor; arayüzü İngilizceye alıp çevrilmemiş
metin arıyor; ve otomasyonun kamerayı asla açmadığını doğruluyor.

CI her çekme isteğinde birim testlerini Windows ve Ubuntu'da, Node 20 ve 22 ile çalıştırıyor.

### Performans ölçümü

```bash
npm run bench
```

Ölçüm her görselleştiricinin, arkaplanın ve efektin kare süresini gerçek görselleştirici sayfasında,
uygulamadaki gibi dikey senkron açıkken ve her seferinde aynı sentetik sesle ölçüyor. Ayarlarınıza ve
ışıklarınıza dokunmuyor. `--soak=<dakika>` dakikada bir kare hızını ve JavaScript belleğini
örnekleyen uzun bir geçiş koşusu ekliyor. Referans dizüstünde (Ryzen 9 8940HX, RTX 5070 Laptop,
75 Hz) 1920×1080'de kullanıcı içeriği olmadan çizen 139 sahnenin 136'sı yenileme hızını (75 Hz'in
%95'i) tutuyor; Wave Field (39 fps), Voronoi (63) ve Wave Interference (71) tutmuyor. 10 dakikalık
geçiş koşusu 73–75 fps'te ve 6–8 MB'lık sabit bellekte kaldı. Nasıl çalıştığı, seçenekleri ve
tabloların tamamı [docs/BENCHMARKS.md](docs/BENCHMARKS.md) dosyasında (İngilizce).

### Canlı ve dışa aktarım eşliği

```bash
npm run parity
```

Canlı pencere katmanları CSS ile birleştiriyor; video dışa aktarımı aynı katmanları tek bir tuvale
basıyor. Eşlik denetimi gerçek görselleştirici sayfasını açıyor ve her durumu sabit bir ses karesi ve
saatle bir kez çiziyor. Ardından aynı katman tuvallerini dışa aktarıcının yolundan birleştiriyor ve
iki görüntüyü piksel piksel karşılaştırıyor. 24 durum var: yayın düzenleri, saydamlık ve dönüşüm, bar zemin yansıması,
bütün karışım kipleri, maske, A/B geçişi ve yarı yolda yakalanan açılış animasyonları.
`--shots=<klasör>` canlı, dışa aktarım ve fark görüntülerini yazıyor.

---

## Proje yapısı

```
src/
  main/        Electron ana süreci: pencereler, ses yakalama, IPC, yayın ve MCP sunucuları
  admin/       Yönetici paneli
  visualizer/  Çıkış penceresi: katman yığını, modlar, efektler
  exporter/    Çevrimdışı, deterministik video dışa aktarma
  shared/      DOM'suz motorlar: tayf, modülasyon, çözümleme, formüller,
               geçişler, bükme, MilkDrop, şablonlar, şarkı sözü, zaman çizelgesi, klip destesi
  web/         OBS katmanı ve telefon kumandası
native/        Ses yardımcıları (uygulama başına yakalama, Dynamic Lighting kimliği)
presets/       CaYaDev MilkDrop Presetleri (.milk, CC BY 4.0); scripts/preset-pack.js gömüyor
scripts/       Derleme, sürüm, performans ölçümü, MilkDrop derlemi ve çizim ölçüm araçları
tests/         `npm test` ile çalışan birim testleri
docs/          Ekran görüntüleri ve ölçüm sonuçları
```

Ortak motorlar DOM'suz, GPU'suz ve ses aygıtsız düz aritmetik; testleri Node'da çalışıyor.

---

## Kısayollar

| Tuş | Eylem |
|-----|-------|
| `Space` | Karartma; tekrar basınca sahne geri gelir (panel ve çıkış penceresi) |
| `Ctrl` + `S` | PNG anlık görüntü (panel ve çıkış penceresi) |
| `Ctrl` + `R` | Kaydı başlat / durdur (panel ve çıkış penceresi) |
| `Ctrl` + `K` | Bütün ayarlarda ara (panel) |
| `Alt` + `1`–`5` | Sayfa değiştir: Sahne, Canlı, Zaman, Stüdyo, Çıktı (panel) |
| `Ctrl` + `Z` / `Ctrl` + `Y` | Geri al / yinele (panel) |
| `Ctrl` + `+` / `-` | Arayüzü büyüt ya da küçült (panel) |
| `?` | Kısayol listesini aç (panel) |
| `F1`–`F12` | Sahneyi sıraya al (Canlı sayfası) |
| `Enter` | Sıradaki sahneyi canlıya al (Canlı sayfası) |
| `ESC` | Bütün görselleştirme pencerelerini kapat |
| `F11` | Tam ekranı aç/kapat (çıkış penceresi) |
| `Ctrl` + `Shift` + `Q` | ESC kilidi açıkken görselleştiriciyi kapat |
| `K` + iki rakam | Bir MilkDrop sprite'ı başlat (çıkış penceresi) |

Aynı liste uygulamanın içinde `?` ile, arama kutusundan ya da Kurulum'un altındaki **Kısayollar**
düğmesinden açılıyor. Panelde `Space` yalnız odak bir denetimde değilken karartıyor; Zaman
sayfasında çizelgenin oynat tuşu olarak kalıyor. Zaman çizelgesi düzenleyicisinin, klip destesinin
ve düzen editörünün kendi kısayolları var; panellerinde listeleniyor. Windows ve Linux'ta
uygulamanın menü çubuğu yok: `Ctrl` + `R` hiçbir pencereyi yeniden yüklemiyor, `Ctrl` + `W`
kapatmıyor.

Bunlar varsayılan tuşlar. **Ayarlar → Uygulama → Kısayollar** her eylemi tuşlarıyla listeliyor:
tuş eklenebiliyor, kaldırılabiliyor ya da eylem varsayılanına döndürülebiliyor. Aynı yerden MIDI,
OSC ve telefonun kullandığı eylemlere de (sonraki preset, sonraki sahne, çıkışı dondur…) tuş
bağlanıyor; bunların varsayılan tuşu yok. Zaman çizelgesinin, düzen editörünün, şekil
düzenleyicinin ve MilkDrop sprite kipinin (varsayılan `K`) tuşları da aynı sayfada. Seçilen tuş aynı yerde başka bir eylemdeyse uygulama
taşımadan önce soruyor. Kurtarmanın son tuşu (varsayılan `Ctrl` + `Shift` + `Q`) kaldırılamıyor.
Tab, denetimlerin içindeki ok tuşları, yazı düzenleme tuşları ve işletim sisteminin yakaladığı
tuşlar orada gerekçeleriyle değiştirilemez olarak listeleniyor.

---

## Yol haritası

[ROADMAP.md](ROADMAP.md) gerçekte neyin yayımlandığını ve planlanan her sürümün ne için olduğunu
kaydediyor — v3.1.0'da Zaman Çizelgesi ve Klip Destesi, v3.1.1'de OpenRGB ve Spout/Syphon'la çapraz
platform derlemeler, v3.1.2'de MilkDrop shader motoru, v3.1.3'te uygulama başına ses yakalama ve
basıklık düzeltme, v3.1.4'te yayın katmanı ve saydamlık düzeltmeleriyle MilkDrop uyumu, v3.1.5'te
MilkDrop kitaplığı ve düzenleyicisi, MCP, OSC girişi ve çıkışı ve uygulama içi güncelleme, v3.1.6'da
müzik videosu araçlarıyla çok daha geniş ve çok daha hızlı video dışa aktarma, yayın düzeni
düzenleyicisi, kare eşitlemeli yedeklilik ve CaYaDev presetleri, v3.1.7'de yarı bellek, çöp toplama
donmalarının kalkması, düşük güç kipi ve MilkDrop katmanı başına preset; v4.0.0 ise çekirdeği ve
arayüzü yeniden kuruyor: [v4'te yeni](#v4te-yeni) altındaki
her şey; v3.1.7'den bu yana her değişiklik yol haritasının
[v4.0.0 bölümünde](ROADMAP.md#what-changed-since-v317). Ardından müzik videosu stüdyosu geliyor. Neyin *yapılmadığının* ve nedeninin dürüst bir listesini
de tutuyor. Her sürümdeki bütün değişiklikler,
konularına göre, [CHANGELOG.md](CHANGELOG.md) dosyasında.

---

## Katkıda bulunmak

Hata bildirimleri, fikirler, çeviriler ve pull request'ler Türkçe ya da İngilizce olarak memnuniyetle
karşılanır. Derleme, test ve değişiklik gönderme adımları [CONTRIBUTING.md](CONTRIBUTING.md) dosyasında.

## Lisans

MIT — bkz. [LICENSE](LICENSE). Telif hakkı (c) 2026 Çağan Turgut ([CaYatur](https://github.com/CaYatur)) — CaYaDev.

<div align="center">

**[cayadev.com](https://cayadev.com)**

<sub>Anahtar sözcükler: müzik görselleştirici · ses görselleştirici · VJ yazılımı · MilkDrop · MilkDrop presetleri · OBS katmanı · Spotify görselleştirici · masaüstü görselleştirici · çoklu monitör · projeksiyon haritalama · Spout · Syphon · WebGL · Electron · MCP · music visualizer · audio visualizer</sub>

</div>
