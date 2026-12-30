/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* MilkDrop motoru — warp ağı, preset shader'ları, blur zinciri ve birleştirme.

   src/shared/milkdrop.js preset DİLİNİ çalıştırıyor, src/shared/milkdrop-shader.js
   preset SHADER'LARINI GLSL'e çeviriyor; burada ikisi gerçek piksellere
   dönüşüyor.

   MilkDrop'un kare sırası — sıra önemli, başka bir sırada aynı preset
   bambaşka görünür:

     1. `per_frame` bir kez koşar: kare geneli hareket (zoom, rot, warp, dx...).
     2. `per_pixel` warp ağının HER DÜĞÜMÜNDE koşar; düğümün bir önceki
        kareden nereyi örnekleyeceği çıkar.
     3. WARP GEÇİŞİ: önceki kare bu bozuk ağdan geçirilir. Preset bir warp
        shader'ı taşıyorsa renk oradan gelir; taşımıyorsa sabit yol yalnızca
        karartma (decay) uygular.
     4. Dalga formu ve çizimler bu tamponun üstüne gider.
     5. BLUR ZİNCİRİ: tampondan üç kademe bulanık kopya üretilir.
     6. COMP GEÇİŞİ: tam ekran. Preset comp shader'ı varsa son görüntüyü o
        belirler; yoksa sabit yol gama, parlaklık ve video echo uygular.

   Görüntünün "akması" 3. adımdaki geri beslemeden geliyor: her kare bir
   öncekinin hafif bozulmuş hali ve bozulma birikiyor. Bu yüzden iki doku
   arasında gidip geliniyor (ping-pong) — bir dokudan okurken aynı dokuya
   yazmak tanımsız davranıştır.

   NEDEN BLUR ZİNCİRİ AYRI BİR MASRAF: korpusun %71,3'ü `GetBlur1..3`
   çağırıyor. Bunlar fonksiyon değil, ayrı ayrı bulanıklaştırılmış DOKULAR.
   Bağlanmadıklarında shader hatasız derleniyor ama siyah örnekliyor —
   yani preset "çalışıyor" görünüp bambaşka bir görüntü veriyor. */
(function () {
  /* MilkDrop presetlerinin yazildigi referans kare hizi. decay gibi kare
     basina uygulanan sayilar buna gore olcekleniyor. */
  const REF_FPS = 30;

  /* Warp ağının sıklığı. MilkDrop'un varsayılanı 32x24, "yüksek kalite"
     ayarı 48x36. Ağ seyrek olduğunda bozulma düğümler arasında doğrusal
     interpolasyonla dolduruluyor ve kıvrımlı warp'larda köşeli görünüyor.
     64x48 bunu gözle görülür biçimde düzeltiyor; maliyeti per_pixel'in
     düğüm sayısı kadar artması. */
  const MESH_X_DEFAULT = 64;
  const MESH_Y_DEFAULT = 48;
  // MilkDrop'un hiç atanmayan `m_fRandStart[4]`ı (ton renginin fazı, #580)
  const HUE_RAND_START = [0, 0, 0, 0];
  /* Ayardan gelebilecek ag sıklıkları. MilkDrop'un kendi listesi de
     boyle: en-boy 4:3 sabit, yalnız yogunluk degisiyor. */
  const MESH_STEPS = [24, 32, 48, 64, 96, 128];
  /* düğüm başına: aPos(2) aUV(2) aUVOrig(2) aRad(1) aAng(1) aBlend(1)
     `aBlend` preset geçişinin düğüm başına alfası; geçiş yokken 1. */
  const VSTRIDE = 9;

  /* PRESET GEÇİŞİNİN ÜST SINIRI. MilkDrop'un kendi varsayılanları 1,7 sn
     (kullanıcı değiştirdiğinde) ve 2,7 sn (kendi kendine geçtiğinde); ini
     dosyasından daha uzunu da verilebiliyor. 5 sn hem o aralığı kapsıyor
     hem de geçiş boyunca İKİ presetin denklemleri koştuğu için ödenen
     bedeli sınırlıyor. */
  const BLEND_MAX = 5;

  // Gürültü dokularının pikselleri, [eski, uyumlu] — sayfa başına bir kez (`_buildNoise`)
  const NOISE_PIXELS = [null, null];

  /* BAĞLAM KAYBI (#572). Sürücü sıfırlanınca ya da GPU süreci çökünce
     WebGL bağlamı gidiyor; tarayıcı onu ancak sayfa `webglcontextlost`
     olayını geri çevirirse (preventDefault) geri vermeyi deniyor. Bu süre
     içinde geri gelmezse — tarayıcı vazgeçtiyse ya da kayıp elle
     istendiyse — yeni bir tuvalde yeni bir bağlam kuruluyor. Yeni bağlam da
     alınamıyorsa (GPU süreci henüz kalkmadı) ikinci süre aralıklarla
     yeniden deneniyor; her karede denemek her karede bir tuval demek olurdu. */
  const RESTORE_WAIT_MS = 3000;
  const CONTEXT_RETRY_MS = 2000;
  /* Otomatik geçişte sıradaki preset değişime bu kadar kala seçilip arka
     planda derleniyor (#573). Ölçüldü: 900 presetin arka planda derlemesi
     medyanda 2-3 kare, en uzunu 39 kare (~0,65 sn) sürdü; bir saniye
     neredeyse hepsine değişimden önce bitme payı veriyor. */
  const PREFETCH_S = 1;
  /* Sprite başlatması resmini en fazla bu kadar bekliyor (#577); gelmezse
     düşüyor. Resim ana süreçten IPC ya da yayın sunucusuyla geliyor ve
     16 MB'a kadar olabiliyor. */
  const SPRITE_WAIT_MS = 5000;
  /* Motorun kurduğu tekil GL nesnelerinin adları: kayıptan sonra
     `_forgetGL` bunları unutuyor. tests/milkdrop-context-loss.test.js
     listeyi motorun kaynakta GERÇEKTEN kurduklarıyla karşılaştırıyor —
     yeni bir nesne eklenip buraya yazılmazsa kayıptan sonra ölü bağlamın
     nesnesiyle çizilir ve ekran sessizce eksik kalırdı. */
  /* AYGIT SABİTLERİ bir kez soruluyor (#777). `getParameter` eşzamanlı bir
     gidiş-dönüş; anizotropi her doku için ayrı soruluyordu ve katman
     kurulumunda ~19 ms bekletiyordu. Değerler aynı süreçteki bütün
     bağlamlarda aynı GPU'nun değerleri. */
  const DEVICE = { maxAniso: 0, units: 0 };
  function maxAniso(gl, aniso) {
    if (!DEVICE.maxAniso) DEVICE.maxAniso = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
    return DEVICE.maxAniso;
  }

  const GL_NAMES = [
    'vao', 'vbo', 'ibo', 'decayVbo', 'quadVao', 'quadVbo', 'lineVao', 'lineVbo', 'aaVao', 'aaVbo',
    'shapeTexVao', 'shapeTexVbo', 'spriteVao', 'spriteVbo',
    'warpFixed', 'compFixed', 'blurProg', 'lineProg', 'aaProg', 'shapeTexProg', 'flashProg', 'spriteProg',
  ];

  /* GEÇİŞTE SAYISAL OLARAK KARIŞTIRILAN kare değişkenleri.

     MilkDrop geçişte iki presetin per_frame'ini de koşturuyor, sonra
     PİKSEL HAREKETİNİ ETKİLEMEYEN her değişkeni kosinüs eğrisiyle
     karıştırıp yeni presetin havuzuna yazıyor. Hareketi etkileyenler
     (zoom, rot, cx, dx, sx, warp...) burada YOK: onlar iki ayrı UV ağı
     üretiyor ve karışım ağ düzeyinde oluyor — sayıları karıştırmak
     bambaşka bir hareket verirdi.

     Liste MilkDrop'un kendi gövdesinden alındı (`RunPerFrameEquations`).
     Havuzdaki adları bizimkiler: blur aralıkları b1n/b1x, kenar karartma
     b1ed. */
  const BLEND_LERP = [
    'decay', 'wave_a', 'wave_r', 'wave_g', 'wave_b', 'wave_x', 'wave_y',
    'wave_mystery',
    'ob_size', 'ob_r', 'ob_g', 'ob_b', 'ob_a',
    'ib_size', 'ib_r', 'ib_g', 'ib_b', 'ib_a',
    'mv_x', 'mv_y', 'mv_dx', 'mv_dy', 'mv_l', 'mv_r', 'mv_g', 'mv_b', 'mv_a',
    'echo_zoom', 'echo_alpha', 'gamma',
    'b1n', 'b2n', 'b3n', 'b1x', 'b2x', 'b3x', 'b1ed',
  ];

  /* GEÇİŞTE ATLAYAN değişkenler: mantıksal ya da tam sayı oldukları için
     ara değerleri anlamsız. Yarı yolda (`snap`) eskiden yeniye geçiyorlar.
     `wave_mode` MilkDrop'ta listede hiç yok — ne karışıyor ne atlıyor,
     doğrudan yeni presetinki geçerli. */
  const BLEND_SNAP = [
    'echo_orient', 'wave_usedots', 'wave_thick', 'wave_additive',
    'wave_brighten', 'darken_center', 'wrap', 'invert', 'brighten',
    'darken', 'solarize',
    // Eksen başına sarma kipleri de `wrap` gibi atlıyor (#1342)
    'x_wrap_mode', 'y_wrap_mode', 'x_echo_wrap', 'y_echo_wrap',
  ];

  /* Ağ vertex shader'ı. Konumlar layout(location=) ile sabitlendi: aynı VAO
     hem sabit yolun hem de presetin derlenmiş warp programının altında
     kullanılıyor ve öznitelik konumları programdan programa kaymamalı. */
  const MESH_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in vec2 aUVOrig;
layout(location=3) in float aRad;
layout(location=4) in float aAng;
layout(location=5) in float aBlend;
out vec2 vUV;
out vec2 vUVOrig;
out float vRad;
out float vAng;
out float vBlend;
void main(){
  /* İÇ TAMPONLAR MilkDrop'un (D3D) YÖNÜNDE: satır 0 görüntünün ÜSTÜ
     (#580). Ağ düğümleri GL düzeninde kuruluyor (üst düğüm y = +1, v ≈ 1);
     burada TEK KEZ çevriliyor: üst düğüm satır 0'a yazıyor ve v ≈ 0'dan
     okuyor. Böylece presetin gördüğü uv MilkDrop'unkiyle aynı sayı (üstte
     0), şekil ve dalgalar MilkDrop'un kendi formülüyle (y·−2+1) doğru yere
     düşüyor. Referans çizicide (BeatDrop'tan derlenen MilkDrop 2) ölçüldü. */
  vUV = vec2(aUV.x, 1.0 - aUV.y);
  vUVOrig = vec2(aUVOrig.x, 1.0 - aUVOrig.y);
  vRad = aRad;
  vAng = aAng;
  vBlend = aBlend;
  gl_Position = vec4(aPos.x, -aPos.y, 0.0, 1.0);
}`;

  /* BIRLESTIRME AGI (#560, madde 4).

     Birlestirme gecisi eskiden tek bir tam ekran ucgeniydi. Preset gecisi
     icin ekranin FARKLI YERLERINDE farkli bir karisim orani gerekiyor ve
     tek ucgende dugum basina degisen bir deger tasinamiyor.

     Ag WARP AGININ TA KENDISI: ayni VAO, ayni tampon, ayni dizin — yeni
     bir tampon yok. Fark yalnizca hangi ozniteligin ne anlama geldigi:
     burada konum icin bozulmamis koordinat (`aUVOrig`) kullaniliyor, yani
     ekran uzayinda duz bir izgara. MilkDrop da birlestirmeyi 32x24'luk bir
     izgara uzerinde ciziyor ve gecis alfasini warp agindan iki dogrusal
     ara degerle okuyor; ayni agi kullanmak o ara degerlemeyi tumden
     gereksiz kiliyor — alfa zaten dugumun kendisinde. */
  const COMP_MESH_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=2) in vec2 aUVOrig;
layout(location=5) in float aBlend;
out vec2 vUV;
out float vBlend;
void main(){
  /* Ekrana çizim: konum GL düzeninde kalıyor, okuma MilkDrop yönündeki
     iç tampondan — ekranın üstü v = 0 (MilkDrop'un birleştirme ağı gibi). */
  vUV = vec2(aUVOrig.x, 1.0 - aUVOrig.y);
  vBlend = aBlend;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  /* Sabit warp yolunun köşe shader'ı: ağınki artı kanal başına sönüm
     (#1342, MilkDrop 1.05 beta; konum 6). Preset warp programları ortak
     MESH_VERT'i kullanmaya devam ediyor. */
  const WARP_FIXED_VERT = MESH_VERT
    .replace('out vec2 vUV;', 'layout(location=6) in vec3 aDecay;\nout vec3 vDecay;\nout vec2 vUV;')
    .replace('vBlend = aBlend;', 'vBlend = aBlend;\n  vDecay = aDecay;');

  // Sabit warp yolu: preset shader taşımıyorsa (MD1 presetleri) yalnızca karartma
  const WARP_FIXED_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
in vec2 vUVOrig;
in float vRad;
in float vAng;
in float vBlend;
in vec3 vDecay;
out vec4 outColor;
uniform sampler2D uPrev;
uniform float uDecay;
uniform float uQuant;   // 255: MilkDrop'un 8 bit yuvarlaması (uyum açık), 0: yok
/* 1: kanal başına sönüm düğümden (vDecay, ham), kare hızı düzeltmesi
   burada üs olarak; 0: tekli uDecay (eski yol, aynı sayılar). */
uniform float uDecayVtx;
uniform float uDecayExp;
void main(){
  vec3 d = uDecayVtx > 0.5 ? pow(max(vDecay, vec3(0.0)), vec3(uDecayExp)) : vec3(uDecay);
  vec3 c = texture(uPrev, vUV).rgb * d;
  /* MilkDrop'un shader'sız warp'ı da 8 bit tampona yazıyor: x0,9 sönme
     4/255'te duruyor (ölçüldü, #752). Preset shader'ındaki aynı kural. */
  if (uQuant > 0.0) c = floor(clamp(c, 0.0, 1.0) * uQuant + 0.5) / uQuant;
  outColor = vec4(c, vBlend);
}`;

  const QUAD_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUV;
void main(){
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  /* FLAŞ SINIRLAMA — nöbet riski taşıyan yanıp sönmeyi kesmek.

     MilkDrop'ta yok; bilinçli bir ekleme. Korpusta
     "Definitly Not For The Epileptic" ve "Seizure-Inducing ... RMX" gibi
     adlar var; yazarları ne yaptıklarını biliyor, izleyen herkes bilmiyor.

     ÖLÇÜT WCAG 2.3.1'in "genel flaş" tanımı: BAĞIL PARLAKLIKTA (BT.709)
     saniyede üçten fazla ve 0,10'dan büyük değişim. Eşiği tahminle değil
     ölçerek seçtik — 70 presetlik tohumlu kesitte kare arası en büyük
     ortalama parlaklık sıçraması:

         %71,4'ü 0,02 altında      %90,0'ı 0,10 ALTINDA
         %4,3'ü 0,10-0,20          %5,8'i 0,20 üstünde
         %7,1'i saniyede 3+ kez 0,10'u aşıyor  <- hedef bunlar

     Yani 0,10 eşiği presetlerin onda dokuzuna hiç dokunmuyor; devreye
     yalnızca bir standardın "riskli" dediği yerde giriyor. Varsayılanın
     açık olma sebebi bu: bedeli neredeyse yok, kazancı erişilebilirlik.

     NASIL: gösterilecek karenin ORTALAMA parlaklığının bir öncekine göre
     değişimi eşiği aşarsa, kare bir öncekine doğru harmanlanıyor —
     `k = eşik / değişim`. Değişim eşiğin altındaysa `k = 1`, yani görüntü
     bit birebir aynı geçiyor. Kırpma değil ORANLAMA: eşiği ikiye katlayan
     bir flaş yarı yarıya, on kat aşan bir flaş onda bir geçiyor.

     Ortalama dokunun MIPMAP zincirinin en küçük kademesinden okunuyor:
     donanımın kendi kutu süzgeci, yani gerçek ortalama. Küçük bir kopyaya
     tek geçişte indirmek daha ucuz görünüyor ama doğrusal süzme yalnız
     2x2 ortalıyor, yani 1024 dağınık örnek — ortalamayı yüzde birkaç
     gürültüyle veriyor ve eşiğin etrafında sınırlayıcıyı yanlış
     tetikleyebiliyor. Tam boy mipmap tam ekran dolgunun üçte biri kadar;
     zaten yalnızca özellik açıkken üretiliyor. */
  const FLASH_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uCur;
uniform sampler2D uPrev;
uniform float uThresh;
in vec2 vUV;
out vec4 outColor;
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
void main(){
  vec3 cur = texture(uCur, vUV).rgb;
  vec3 prv = texture(uPrev, vUV).rgb;
  /* En küçük mipmap kademesi = bütün karenin ortalaması. Kademe numarası
     bilerek fazla büyük: GLSL onu var olan en küçüğe kenetliyor, yani
     küçük kopyanın boyutu değişse de bu satır doğru kalıyor. */
  float mCur = lum(textureLod(uCur, vec2(0.5), 24.0).rgb);
  float mPrv = lum(textureLod(uPrev, vec2(0.5), 24.0).rgb);
  float d = abs(mCur - mPrv);
  float k = d > uThresh ? uThresh / d : 1.0;
  outColor = vec4(mix(prv, cur, k), 1.0);
}`;

  /* Sabit birleştirme yolu. MilkDrop'ta fGammaAdj bir ÜS değil ÇARPAN:
     preset yazarları 1.6 gibi değerleri görüntüyü parlatmak için koyuyor.
     Eskiden burada pow(c, 1/gamma) vardı; parlatıyordu ama eğrisi başkaydı
     ve koyu tonları presetin istemediği kadar açıyordu. */
  const COMP_FIXED_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
in float vBlend;
out vec4 outColor;
uniform sampler2D uSrc;
uniform float uGamma;      // eski biçim
uniform float uEchoAlpha;  // eski biçimde yankının payı; MilkDrop biçiminde yalnız "yankı var"
uniform float uEchoZoom;
uniform int uEchoOrient;
uniform vec4 uFx;          // brighten, darken, solarize, invert
uniform float uFxMd2;      // 1: MilkDrop 2'nin sabit yolunun biçimleri (#580)
/* MilkDrop biçimi: iki katmanın köşe ağırlıkları, köşe sırası EKRANDA
   alt-sol, alt-sağ, üst-sol, üst-sağ. Her biri o katmanın çizimlerinin köşe
   renklerinin toplamı — gama, pay ve ton rengi içinde (M.fixedCompWeights). */
uniform vec3 uWMain[4];
uniform vec3 uWEcho[4];
/* Yankı katmanının eksen başına sarması (#1342, MilkDrop 1.05 beta):
   -1 yok (katman dokunun kendi adreslemesiyle), 0 kenetle, 1 tekrarla,
   2 aynala. Yalnız ikinci (yakınlaştırılmış) katmana. */
uniform ivec2 uEchoWrap;
float echoAxis(float x, int m) {
  if (m == 0) return clamp(x, 0.0, 1.0);
  if (m == 1) return fract(x);
  if (m == 2) { float t = mod(x, 2.0); return t > 1.0 ? 2.0 - t : t; }
  return x;
}
/* MilkDrop'un dörtgeni İKİ ÜÇGEN (şerit v0 v1 v2 v3): ortak kenar
   alt-sağdan üst-sola. Köşe rengi her üçgenin içinde doğrusal, çift
   doğrusal değil — ortada dört köşenin değil 1 ile 2'nin ortalaması.
   v0 ile v1 EKRANIN ALTI (#580): kırpma y'leri +1 ama doku koordinatları
   tv = 1, yani görüntünün alt satırı (milkdropfs.cpp:4154-4155); çizim
   dönüşümü y'yi çeviriyor. Referans çizicide ölçüldü. */
vec3 quad(vec3 w[4]) {
  // Köşe ağırlıkları ekran konumuna göre, y ekranın altında 1 (vUV.y)
  float x = vUV.x, y = vUV.y;
  if (y >= x) return (y - x) * w[0] + x * w[1] + (1.0 - y) * w[2];
  return y * w[1] + (1.0 - x) * w[2] + (x - y) * w[3];
}
vec2 echoUV() {
  vec2 e = (vUV - 0.5) / max(0.001, uEchoZoom) + 0.5;
  if (uEchoOrient == 1 || uEchoOrient == 3) e.x = 1.0 - e.x;
  if (uEchoOrient == 2 || uEchoOrient == 3) e.y = 1.0 - e.y;
  return vec2(echoAxis(e.x, uEchoWrap.x), echoAxis(e.y, uEchoWrap.y));
}
void main(){
  vec3 c;
  if (uFxMd2 > 0.5) {
    /* MilkDrop 2: görüntü köşe rengiyle çarpılarak birkaç kez çiziliyor ve
       toplanıyor (milkdropfs.cpp:3907-4003). Gama, yankının payı ve dört
       köşe rengi (fShader) ağırlıkların içinde, çizim başına bayta
       sarılmış olarak. */
    c = texture(uSrc, vUV).rgb * quad(uWMain);
    if (uEchoAlpha > 0.001) c += texture(uSrc, echoUV()).rgb * quad(uWEcho);
  } else {
    c = texture(uSrc, vUV).rgb;
    if (uEchoAlpha > 0.001) c = mix(c, texture(uSrc, echoUV()).rgb, uEchoAlpha);
    c *= uGamma;
  }
  c = clamp(c, 0.0, 1.0);
  /* MilkDrop'un MD1 donemi sabit efektleri. Bunlar shader'dan onceki
     surumlerden kalma ama eski presetlerin cogu hala kullaniyor; yoklugunda
     o presetler yazarinin istedigi kontrasti hic gostermiyordu.

     MilkDrop 2'NIN SABIT YOLU bunlari beyaz bir dortgenin HARMANLAMA
     gecisleriyle yapiyor (milkdropfs.cpp:4010-4080, BeatDrop'un D3D9
     hali 4200-4285 ile ayni): parlatma once ters cevirip kareliyor ve
     yine ceviriyor, yani 1-(1-c)^2 — karekok DEGIL, o shader yolunun
     bicimi; solarize d(1-d) sonra kendisini ekliyor, yani 2c(1-c) — 4c(1-c)
     degil. Kararti c^2 ve ters cevirme 1-c iki yolda da ayni. Sabit yol
     shader'i olmayan presetlerin hepsi: korpusta 2.128, parlatma 410'unda,
     solarize 83'unde acik. Uyum kapaliyken eski bicim. */
  if (uFx.x > 0.5) c = uFxMd2 > 0.5 ? 1.0 - (1.0 - c) * (1.0 - c) : sqrt(c);
  if (uFx.y > 0.5) c = c * c;
  if (uFx.z > 0.5) c = uFxMd2 > 0.5 ? 2.0 * c * (1.0 - c) : c * (1.0 - c) * 4.0;
  if (uFx.w > 0.5) c = 1.0 - c;
  outColor = vec4(clamp(c, 0.0, 1.0), vBlend);
}`;

  // Ayrılabilir Gauss: yatay ve dikey iki geçiş, doğrusal örneklemeli 5 vuruş
  /* BULANIKLIK CEKIRDEGI ARTIK UNIFORM.

     Once burada sabit bes tapli dar bir Gauss vardi. MilkDrop'un cekirdegi
     hem daha genis hem de yatay/dikey gecislerde FARKLI: yatay dort cift
     tap, dikey iki cift. Cekirdegi uniform'a tasimak iki seyi birden
     cozuyor — gecise gore farkli tap kullanabiliyoruz ve "MilkDrop uyumu"
     anahtari shader'i degil yalnizca DEGERLERI degistiriyor.

     `uScale`/`uBias` presetin b1n/b1x araligini dokuya sigdiriyor; okurken
     `GetBlurN` ayni araligi geri aciyor. Uyum acikken MilkDrop gibi yatay
     gecise uygulaniyor ve iki gecis de 0..1'e doyuyor (`uSat`, #580);
     kapaliyken eski yol: dikey gecise, kirpmadan. */
  const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uStep;
uniform vec4 uW;         // dort cift tapin agirligi
uniform vec4 uD;         // dort cift tapin uzakligi (kaynak teksel)
uniform float uCenter;   // merkez tapin agirligi (MilkDrop'ta 0)
uniform float uNorm;     // toplami 1'e getiren bolen
uniform float uScale;
uniform float uBias;
uniform vec3 uEdge;      // kenar karartma: (1-b1ed, b1ed, 5.0); kapaliyken (1,0,5)
uniform float uSat;      // 1: sonuc [0,1]'e doyuyor (MilkDrop'un 8 bit hedefi, #580)
void main(){
  /* KAYNAK HER ZAMAN TEMEL SEVIYEDEN (textureLod 0). Bir onceki kademenin
     \`out\` dokusu mipmapli ve mipmap kademeler bittikten SONRA uretiliyor:
     kucultulerek okununca GECEN KARENIN mipmap'i geliyordu, yani blur2 bir,
     blur3 iki kare geriden geliyordu (#752 kalite turu; olculdu: preset
     basinda blur2 1., blur3 2. karede bos, MilkDrop'ta dolu). MilkDrop
     kademeleri mipmapsiz, bilinear okuyor. */
  vec3 c = textureLod(uSrc, vUV, 0.0).rgb * uCenter;
  for (int i = 0; i < 4; i++) {
    vec2 o = uStep * uD[i];
    c += (textureLod(uSrc, vUV + o, 0.0).rgb + textureLod(uSrc, vUV - o, 0.0).rgb) * uW[i];
  }
  /* KENAR KARARTMA. Bulaniklik kenarda kendi disindan ornek almak
     zorunda ve orada kenetlenmis teksel duruyor: kenar cizgisi
     oldugundan parlak cikiyor ve bir kare parlar. MilkDrop kenara olan
     uzakligin KAREKOKUYLE soneen bir carpan uyguluyor — karekok
     karartmayi kenara sikistiriyor, dogrusal bir egri butun kareyi
     karartirdi. uEdge.z (5,0) karartmanin ne kadar ice girdigini
     belirliyor: t*5 birden buyukse carpan 1 kaliyor. */
  float e = min(min(vUV.x, vUV.y), 1.0 - max(vUV.x, vUV.y));
  e = sqrt(max(e, 0.0));
  e = uEdge.x + uEdge.y * clamp(e * uEdge.z, 0.0, 1.0);
  vec3 r = (c * uNorm * uScale + uBias) * e;
  outColor = vec4(uSat > 0.5 ? clamp(r, 0.0, 1.0) : r, 1.0);
}`;

  /* MilkDrop'un sekiz agirlikli simetrik cekirdegi, cift cift toplanmis.

     Neden cift: iki komsu teksel tek bir dogrusal-suzulmus okumayla
     alinabiliyor; uzaklik agirlik oraniyla kayiyor. Sekiz agirlik dort
     okumaya iniyor, sonuc ayni.

     Yatay gecis dort cifti de kullaniyor, dikey iki cifti — MilkDrop'ta da
     oyle. Ikisinin boleni ayni sayiya cikiyor (0,5/18,3 = 1/36,6); bu bir
     rastlanti degil, ayni agirlik toplaminin iki farkli gruplanmasi. */
  const BLUR_KERNEL = (() => {
    const w = [4.0, 3.8, 3.5, 2.9, 1.9, 1.2, 0.7, 0.3];
    const pair = (a, b) => w[a] + w[b];
    const hW = [pair(0, 1), pair(2, 3), pair(4, 5), pair(6, 7)];
    const hD = [
      0 + (2 * w[1]) / hW[0],
      2 + (2 * w[3]) / hW[1],
      4 + (2 * w[5]) / hW[2],
      6 + (2 * w[7]) / hW[3],
    ];
    const v1 = w[0] + w[1] + w[2] + w[3];
    const v2 = w[4] + w[5] + w[6] + w[7];
    return {
      h: {
        w: hW, d: hD, center: 0,
        norm: 0.5 / (hW[0] + hW[1] + hW[2] + hW[3]),
      },
      v: {
        w: [v1, v2, 0, 0],
        d: [0 + (2 * (w[2] + w[3])) / v1, 2 + (2 * (w[6] + w[7])) / v2, 0, 0],
        center: 0,
        norm: 1 / ((v1 + v2) * 2),
      },
      /* Motorun onceki dar Gauss'u, ayni bicimde yazilmis. Anahtar
         kapaliyken iki gecis de bunu kullaniyor — eskiden de oyleydi. */
      legacy: {
        w: [0.3162162162, 0.0702702703, 0, 0],
        d: [1.3846153846, 3.2307692308, 0, 0],
        center: 0.2270270270,
        norm: 1,
      },
    };
  })();

  /* Bulanik kademelerin boyut oranlari. Her kademede yatay ve dikey gecis
     AYRI boyuta yaziyor: ilk kademede yatay yariya, dikey ceyrege iniyor.
     Bizde ikisi de yariydi, yani ilk kademe MilkDrop'un iki kati coz-
     unurlukte kaliyordu ve "bulanik" kopya yeterince bulanik degildi. */
  const BLUR_RATIOS = [[0.5, 0.25], [0.125, 0.125], [0.0625, 0.0625]];
  const BLUR_RATIOS_LEGACY = [[0.5, 0.5], [0.25, 0.25], [0.125, 0.125]];

  /* DALGA YUMUŞATMA — MilkDrop'un `SmoothWave`i (milkdropfs.cpp:2341).

     Çizmeden hemen önce dalgayı bir kez daha örnekliyor: ardışık her nokta
     çiftinin ARASINA bir nokta koyuyor, yani nokta sayısı ikiye katlanıyor.
     Ara noktanın yeri dört komşunun ağırlıklı ortalaması:

         (-0,15 · p[i-1] + 1,15 · p[i] + 1,15 · p[i+1] - 0,15 · p[i+2]) / 2

     Ağırlıklar toplamı 2, bölen de o. UÇLARDAKİ NEGATİF KATSAYILAR ÖNEMLİ:
     bu bir ortalama değil, hafif keskinleştiren bir interpolasyon —
     Catmull-Rom'un yaptığı gibi eğrinin virajını koruyor. Düz ortalama
     (0, 0,5, 0,5, 0) alsaydık dalga yumuşarken sönerdi.

     Motorda hiç yoktu: dalgaları presetin verdiği ham noktalarla
     çiziyorduk, bu yüzden kırık çizgi gibi görünüyorlardı. Korpusta 11.884
     etkin özel dalga bloğunun 7.798'i (%65,6) ve varsayılan dalga çizen
     4.654 preset (%45,0) etkileniyor.

     Uçlar KOPYALANIYOR, uzatılmıyor: `i_below` ilk noktada 0'da,
     `i_above2` son noktada n-1'de kilitleniyor. Kapalı bir çemberde bile
     MilkDrop sarmıyor — dalga modu 0'ın kendi harmanlaması o işi zaten
     yapıyor.

     Renk interpole EDİLMİYOR: ara nokta soldaki komşunun rengini aynen
     alıyor (`COPY_COLOR(vo[j+1], vi[i])`). Renk zaten nokta başına
     değişiyorsa bu bir kademe yaratıyor, ama MilkDrop'un yaptığı bu.

     `src` ve `dst` AYRI diziler olmalı — okuma ileriye bakıyor. */
  const SMOOTH_C = [-0.15, 1.15, 1.15, -0.15];
  /* 512 ham nokta -> 2*(512-1)+1 = 1023. Bölünmüş dalgada (mod 6-7) iki
     parça ayrı ayrı yumuşatılıyor ve toplam daha KÜÇÜK oluyor, yani bu
     sınır her durumu kapsıyor. */
  const SMOOTH_MAX = 1023;
  const SMOOTH_INV = 1 / (SMOOTH_C[0] + SMOOTH_C[1] + SMOOTH_C[2] + SMOOTH_C[3]);
  const VSTRIDE_LINE = 6;   // x, y, r, g, b, a
  /* Açılı dalga çizgisinin iki ucunu ekranın ±1,1'ine kırpar, yerinde
     (milkdropfs.cpp:2937-2986). Kip 6/7 ve MilkDrop 3'ün 8–11. kipleri
     aynı çizgiyi kuruyor. ±1,1 bilerek: çift çizgide kanallar
     ayrıldığında dalga erken bitmesin. */
  function clipWaveLine(exs, eys) {
    for (let i = 0; i < 2; i++) {
      const o = 1 - i;
      for (let j = 0; j < 4; j++) {
        let t = 0, clip = false;
        if (j === 0 && exs[i] > 1.1) { t = (1.1 - exs[o]) / (exs[i] - exs[o]); clip = true; }
        else if (j === 1 && exs[i] < -1.1) { t = (-1.1 - exs[o]) / (exs[i] - exs[o]); clip = true; }
        else if (j === 2 && eys[i] > 1.1) { t = (1.1 - eys[o]) / (eys[i] - eys[o]); clip = true; }
        else if (j === 3 && eys[i] < -1.1) { t = (-1.1 - eys[o]) / (eys[i] - eys[o]); clip = true; }
        if (clip) {
          const ddx = exs[i] - exs[o], ddy = eys[i] - eys[o];
          exs[i] = exs[o] + ddx * t;
          eys[i] = eys[o] + ddy * t;
        }
      }
    }
  }

  function smoothWave(src, n, dst, srcOff, dstOff) {
    const S = VSTRIDE_LINE;
    const so = (srcOff || 0) * S, dof = (dstOff || 0) * S;
    if (n < 2) {
      for (let k = 0; k < n * S; k++) dst[dof + k] = src[so + k];
      return n;
    }
    const c1 = SMOOTH_C[0], c2 = SMOOTH_C[1], c3 = SMOOTH_C[2], c4 = SMOOTH_C[3];
    let j = 0, iBelow = 0;
    for (let i = 0; i < n - 1; i++) {
      const iAbove = i + 1;
      const iAbove2 = Math.min(n - 1, i + 2);
      const a = so + iBelow * S, b = so + i * S;
      const c = so + iAbove * S, e = so + iAbove2 * S;
      const o = dof + j * S;
      // Nokta i olduğu gibi
      for (let k = 0; k < S; k++) dst[o + k] = src[b + k];
      // Araya konan nokta: yer ağırlıklı, renk soldaki komşudan
      dst[o + S] = (c1 * src[a] + c2 * src[b] + c3 * src[c] + c4 * src[e]) * SMOOTH_INV;
      dst[o + S + 1] = (c1 * src[a + 1] + c2 * src[b + 1] +
        c3 * src[c + 1] + c4 * src[e + 1]) * SMOOTH_INV;
      for (let k = 2; k < S; k++) dst[o + S + k] = src[b + k];
      iBelow = i;
      j += 2;
    }
    const last = so + (n - 1) * S, o = dof + j * S;
    for (let k = 0; k < S; k++) dst[o + k] = src[last + k];
    return j + 1;
  }

  /* NOKTA BOYU (#580). `gl_PointSize` yazılmazsa WebGL'de nokta boyu
     tanımsız; Windows'ta (ANGLE) noktalar hiç çıkmıyordu — nokta kipindeki
     dalgalar görünmüyordu. Boy MilkDrop'un kuralıyla çağırandan geliyor
     (`_strip`), alt sınır 1. */
  const LINE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aCol;
uniform float uPointSize;
out vec4 vCol;
void main(){
  vCol = aCol;
  gl_Position = vec4(aPos, 0.0, 1.0);
  gl_PointSize = max(1.0, uPointSize);
}`;

  const LINE_FRAG = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 outColor;
void main(){ outColor = vCol; }`;

  /* KENAR YUMUŞATMALI ÇİZGİ.

     `gl.LINE_STRIP` her sürücüde tek teksellik ve tırtıklı çiziyor;
     `lineWidth` WebGL'de çoğu sürücüde 1'e sabit. Motor bu yüzden çizgiyi
     kaydırılmış kopyalarıyla kalınlaştırıyordu — kalınlık oluyor ama kenar
     hâlâ merdiven, ve toplamalı karışımda her kopya bir kat daha ışık
     bırakıyor.

     Buradaki yol çizgiyi ŞERİT olarak çiziyor: her noktadan iki yana
     yarı-genişlik kadar açılmış bir üçgen şeridi, ve parça gölgelendirici
     merkez çizgiye olan uzaklığa göre kapsama hesaplıyor. Kenar bir teksel
     içinde sönüyor, yani gerçek kenar yumuşatma — çoklu örnekleme
     gerektirmeden, hedef tampon çok örneklemeli olmadığı için.

     `vSide` şeridin karşısında -1..+1. Uzaklık `|vSide| * uExt` teksel;
     kapsama `uHalf - uzaklık + 0,5` ile 0..1'e kenetleniyor.

     ŞERİT YARI GENİŞLİKTEN BİR TEKSEL DAHA GENİŞ (`uExt = uHalf + 1`) ve
     bu zorunlu: tam yarı genişlikte bitseydi kapsama kenarda 0,5'te sert
     kesilirdi — hem yumuşama olmazdı hem de bırakılan ışık eksik kalırdı.
     Bir teksellik pay yumuşamaya yer açıyor ve kapsamanın integralini tam
     `2 * uHalf` yapıyor, ki ışık koruma hesabı buna dayanıyor.

     Yarı genişlik 0,5'in altına inemiyor: inseydi çizgi tamamen
     kaybolurdu, oysa MilkDrop'un tek tekselllik çizgisi de en az bir
     teksel bırakıyor.

     `uGain` IŞIK KORUMA çarpanı. Eski yol N kez çizip N kat ışık
     bırakıyordu; şerit ise genişliği kadar bırakıyor. İkisini eşitlemek
     için gölgelendirici alfayı `N / genişlik` ile çarpıyor. Bu olmadan
     dalga taşıyan her preset gözle görülür biçimde sönerdi.

     Toplamalı karışımda alfa 1'i AŞABİLİYOR ve aşmalı: hedef yarı kayan
     nokta, `SRC_ALPHA, ONE` de kenetlemiyor. Saydam karışımda ise 1'i
     aşan alfa `ONE_MINUS_SRC_ALPHA`yı negatife düşürüp altındaki
     görüntüyü çıkarırdı, o yüzden orada kenetleniyor — `uMax` bu iki
     durumu ayırıyor. */
  /* Işık koruma katsayısının ölçülmüş düzeltmesi. Gerekçesi ve ölçüm
     sayıları `_aaStrip` içinde, kullanıldığı yerde. */
  const AA_TRIM = 0.86;
  /* Uyum açıkken `smooth` çizginin MilkDrop'un izini birebir çizdiği en
     büyük tampon genişliği; üstünde iz oranla genişliyor (`_aaSetup`). */
  const MD_LINE_REF = 1024;

  /* Flaş eşiği: WCAG 2.3.1'in "genel flaş" ölçütü, bağıl parlaklıkta 0,10.
     Ölçüm ve gerekçe FLASH_FRAG'in yanında. */
  const FLASH_THRESH = 0.10;

  /* EŞİK ZAMANA BAĞLI, KAREYE DEĞİL (#588). 0,10 kare arası değişim
     olarak ölçüldü ve korpus aracı kareleri 1/30 sn adımla çiziyor
     (scripts/milkdrop-render-rate.js), yani ölçülen şey saniyede 3,0'lık
     bir parlaklık değişim hızı. Kare başına sabit bir eşik ise saniyede
     0,10 x fps demek: ekranın yenileme hızı arttıkça sınırlama gevşiyordu.

     Ölçüldü, saniyede 3 kez tam siyah-beyaz geçen bir presetle: dönem
     başına salınım önizlemede (45 fps) 0,714 iken 74 Hz'lik pencerede
     1,000'dı — flaş hiç kısılmadan geçiyordu; 60 Hz'de 0,980, web
     çıkışında 0,918. Eşik artık kare süresiyle orantılı: 30 fps'te yine
     0,10, 74 Hz'te 0,04. Daha yavaş karelerde 0,10'u AŞMIYOR — yavaş
     ekranda sınırlama gevşemiyor, olsa olsa sıkılaşıyor. */
  const FLASH_RATE = FLASH_THRESH * 30;

  // Bu karenin eşiği: kare süresiyle orantılı, 0,10'u aşmıyor.
  function flashThreshold(step) {
    return Math.min(FLASH_THRESH, FLASH_RATE * (step > 0 ? step : 1 / 60));
  }

  /* PRESET TOHUMU (#585). Aynı preset iki pencerede iki ayrı görüntü
     veriyordu: `rand_preset`in dört sayısı ve geçiş deseni (yön, plazma,
     daire) her pencerede `Math.random`dan çekiliyordu. Artık ikisi de
     preset değişiminin TOHUMUNDAN türüyor. Otomatik geçişte tohumu lider
     seçiyor ve izleyenlere seçimle birlikte gidiyor; elle seçimde tohum
     seçimin kendisinden (ayar herkeste aynı), yani yine aynı.

     Üreteç xorshift32, gürültü dokularınınkiyle aynı aile. Sıfır tohum
     sıfırda takılır; o yüzden sabit bir değere çevriliyor. İlk birkaç çıktı
     tohuma yakın olduğundan atılıyor. */
  function seededRandom(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    const next = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return (s >>> 8) / 16777216;
    };
    for (let i = 0; i < 4; i++) next();
    return next;
  }

  /* Işık rengi (#589): tonu ve doygunluğu koruyup en parlak kanalı tama
     çekiyor. Işığın parlaklığını ışık kipi sesle belirliyor; görüntünün
     koyu olması rengini söndürmemeli. Neredeyse siyah dilim siyah kalıyor:
     gürültünün tonunu parlatmak renk uydurmak olurdu. */
  function vividHex(r, g, b) {
    const m = Math.max(r, g, b);
    if (!(m >= 8)) return '#000000';
    const k = 255 / m;
    const h = (v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0');
    return '#' + h(r) + h(g) + h(b);
  }

  /* Küçültülmüş kareyi (RGBA, w x h) soldan sağa `cols` dilime böler; dilimin
     rengi parlaklığın KARESİYLE ağırlıklı ortalama (bkz. sampleColors).
     Satır sırası önemsiz — GL okuması alttan üste, 2B okuma üstten alta. */
  function colorSlices(d, w, h, cols) {
    const out = new Array(cols);
    for (let k = 0; k < cols; k++) {
      const x0 = Math.floor((k * w) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((k + 1) * w) / cols));
      let r = 0, g = 0, b = 0, wsum = 0;
      for (let y = 0; y < h; y++) {
        for (let px = x0; px < x1; px++) {
          const o = (y * w + px) * 4;
          const m = Math.max(d[o], d[o + 1], d[o + 2]);
          const wt = m * m;
          r += d[o] * wt; g += d[o + 1] * wt; b += d[o + 2] * wt; wsum += wt;
        }
      }
      out[k] = wsum > 0 ? vividHex(r / wsum, g / wsum, b / wsum) : '#000000';
    }
    return out;
  }

  /* RGBA karesini alan ortalamasıyla `W x H`ye indirir. GL okuması mip
     seviyesinden geliyor (ör. 1080p'de 120x67); ışık renginin eşiği ve
     ağırlığı 64x16'lık küçültmeye göre ayarlı, daha ince ızgara karanlık
     karedeki küçük ayrıntıyı eşiğin üstüne çıkarıp ışığı değiştirirdi. */
  function boxResample(d, w, h, W, H) {
    const out = new Uint8Array(W * H * 4);
    for (let ty = 0; ty < H; ty++) {
      const y0 = Math.floor((ty * h) / H);
      const y1 = Math.max(y0 + 1, Math.floor(((ty + 1) * h) / H));
      for (let tx = 0; tx < W; tx++) {
        const x0 = Math.floor((tx * w) / W);
        const x1 = Math.max(x0 + 1, Math.floor(((tx + 1) * w) / W));
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const o = (y * w + x) * 4;
            r += d[o]; g += d[o + 1]; b += d[o + 2]; n++;
          }
        }
        const o = (ty * W + tx) * 4;
        out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255;
      }
    }
    return out;
  }

  // Dizgeden 32 bitlik tohum (FNV-1a): elle seçimin tohumu.
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /* SIFIR DOLU TAMPON (#575'te bulundu). Yeni bir hedef dokusu SIFIRLA
     ayrılıyor; ardından gelen `clear`e güvenilmiyor. Ölçüldü: aynı GPU'da
     başka bir MilkDrop bağlamı çizerken ve işlemci meşgulken, yeni ayrılan
     geri besleme tamponu temizlenmiş olmasına rağmen o bağlamın görüntüsünü
     taşıyabiliyordu — görselleştirici penceresinin çizdiği preset, küçük
     resmi siyah olması gereken bir presete sızdı (24 çizimde 13). Geri
     besleme bu kalıntıyı büyütüp sürdürüyor. Sıfırla ayırınca aynı koşulda
     24'te 0. Veri yükleme çizim durumundan (makas, maske, görünüm)
     etkilenmiyor; temizleme etkileniyor.

     Tampon hiç yazılmıyor, yani örnekler arasında paylaşılabiliyor; en
     büyük hedefe göre büyüyor (1920x1080'de 8 MB). Pencere boyutu
     sürüklenirken her boyutta yeniden ayırmak çöp üretirdi. */
  let zeroBuf = new ArrayBuffer(0);
  function zeroPixels(gl, w, h, format, type) {
    const comps = format === gl.RGB ? 3 : 4;
    const n = w * h;
    let bytes;
    let make;
    if (type === gl.UNSIGNED_INT_2_10_10_10_REV) { bytes = n * 4; make = (b) => new Uint32Array(b, 0, n); }
    else if (type === gl.HALF_FLOAT) { bytes = n * comps * 2; make = (b) => new Uint16Array(b, 0, n * comps); }
    else if (type === gl.FLOAT) { bytes = n * comps * 4; make = (b) => new Float32Array(b, 0, n * comps); }
    else { bytes = n * comps; make = (b) => new Uint8Array(b, 0, n * comps); }
    if (zeroBuf.byteLength < bytes) zeroBuf = new ArrayBuffer(bytes);
    return make(zeroBuf);
  }

  const AALINE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in float aSide;
layout(location=2) in vec4 aCol;
out float vSide;
out vec4 vCol;
void main(){
  vSide = aSide;
  vCol = aCol;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const AALINE_FRAG = `#version 300 es
precision highp float;
uniform float uHalf;
uniform float uExt;
uniform float uGain;
uniform float uMax;
in float vSide;
in vec4 vCol;
out vec4 outColor;
void main(){
  float d = abs(vSide) * uExt;
  float cov = clamp(uHalf - d + 0.5, 0.0, 1.0);
  float a = vCol.a * cov * uGain;
  outColor = vec4(vCol.rgb, clamp(a, 0.0, uMax));
}`;

  /* DOKULU ŞEKİLLER (shapecode_N_textured=1).

     Presetlerin %40,3'ü kullanıyor ve %12,1'inde şekil ekranı kaplayacak
     kadar büyük. Dokusuz çizmek bu şekilleri DÜZ RENK bir dörtgene
     çeviriyordu: rengi çoğunlukla beyaz olduğu için ekran bembeyaz
     kalıyordu ve ölçümde "patlamış" sınıfının tamamı buydu.

     MilkDrop şekli önceki karenin üstünde bir PENCERE gibi kullanıyor:
     merkez dokunun ortasına, yarıçap da tex_zoom'a göre ölçeklenmiş bir
     yarıçapa denk geliyor; tex_ang örneklemeyi döndürüyor. Sonuç şeklin
     kendi rengiyle çarpılıyor. */
  /* PRESET GECISI (#560, madde 4) — MilkDrop'un CIFT BORU HATTI.

     Preset degistiginde eski preset olmuyor: nesnesi, derlenmis warp ve
     birlestirme shader'lari ve kendi saati gecis boyunca yasiyor. Her
     karede IKI presetin de per_frame'i ve per_vertex'i kosuyor, iki UV
     agi cikiyor ve o agi dugum basina bir rampayla karistiriliyor. Ayni
     rampa dugumun ALFASI oluyor; iki presetin shader'lari ayni hedefe
     ust uste, o alfayla ciziliyor.

     ONEMLI OLAN NE DEGIL: ikinci bir geri besleme tamponu ve ikinci bir
     bulaniklik zinciri. Buradaki eski not "cift boru hatti iki hedef
     cifti ve iki blur zinciri demek" diyordu — kaynak bunun tersini
     soyluyor, MilkDrop'ta tampon TEK. Gecisde iki olan sey denklemler ve
     shader'lar.

     Eskiden burada donmus bir kare vardi: onceki presetin son goruntusu
     bir dokuya alinip ustune soluyordu. Kisa gecislerde ayirt edilmiyordu
     ama uzun gecislerde eski goruntu duruyordu, cunku gercekten duruyordu.

     Uc ayri egri var: sayisal degiskenler kosinus, ag ve alfa HAM
     ilerleme, sekil/dalga alfa carpani da ham ilerleme. */
  const SHAPE_TEX_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in vec2 aUV;
out vec4 vCol;
out vec2 vUV;
void main(){
  vCol = aCol;
  vUV = aUV;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const SHAPE_TEX_FRAG = `#version 300 es
precision highp float;
in vec4 vCol;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uSrc;
/* Doku merkezi ve eksen başına sarma (#1342, MilkDrop 1.05 beta). Yalnız
   merkez kaydırılmışsa açık (uTexOn): önce eksenin sarması (0 kenet,
   1 tekrar, 2 ayna), sonra yakalanan görüntünün sarmalı kaydırılması.
   Kapalıyken eski satırın aynısı. */
uniform float uTexOn;
uniform vec2 uTexOff;
uniform ivec2 uTexWrap;
float texAxis(float x, int m) {
  if (m == 0) return clamp(x, 0.0, 1.0);
  if (m == 2) { float t = mod(x, 2.0); return t > 1.0 ? 2.0 - t : t; }
  return x;
}
void main(){
  vec2 uv = vUV;
  if (uTexOn > 0.5) uv = fract(vec2(texAxis(uv.x, uTexWrap.x), texAxis(uv.y, uTexWrap.y)) + uTexOff);
  outColor = texture(uSrc, uv) * vCol;
}`;

  /* SPRITE'LAR (#577, shared/milkdrop-sprites.js). Dört köşe tek renkte:
     renk ve karışım kipi tek tip değişkenle geliyor. Renk = doku × köşe
     rengi; alfa kip 4'te dokunun alfası × köşe alfası, diğerlerinde
     yalnız köşe alfası — MilkDrop kip 0'da dokunun alfasını yok sayıyor. */
  const SPRITE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aUV;
uniform float uYSign;
out vec2 vUV;
void main(){
  vUV = aUV;
  // Ekrana +1, MilkDrop yönündeki iç tampona (burn) −1 (#580)
  gl_Position = vec4(aPos.x, aPos.y * uYSign, 0.0, 1.0);
}`;

  const SPRITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec4 uCol;
uniform float uTexAlpha;
// MilkDrop 3'ün gömülü sprite kipleri 5..10 (#1342); formüller milkdrop-sprites.js spriteColor'da
uniform int uShape;
void main(){
  vec4 t = texture(uTex, vUV);
  vec3 k = t.rgb * uCol.rgb;
  float f = mix(1.0, t.a, uTexAlpha) * uCol.a;
  if (uShape == 5) outColor = vec4(mix(vec3(1.0), k, f), 1.0);
  else if (uShape == 6) outColor = vec4(mix(vec3(1.0), 1.0 - k, f), 1.0);
  else if (uShape == 7) outColor = vec4((1.0 - k) * f, f);
  else if (uShape == 8) outColor = vec4(0.0, 0.0, 0.0, f);
  else if (uShape == 9) outColor = vec4(mix(vec3(1.0), clamp(t.rgb + uCol.rgb - 0.5, 0.0, 1.0), f), 1.0);
  else if (uShape == 10) outColor = vec4(2.0 * k * f, 1.0);
  else outColor = vec4(k, f);
}`;

  /* Presetin shader'ına verilen değişkenler. Tek yerde duruyor çünkü hem
     konum önbelleği hem yükleme bu listeden türüyor; ikiye bölmek birinde
     unutulan bir adın sessizce sıfır kalmasına yol açardı. */
  /* PRESETİN GERÇEKTEN OKUDUĞU EN YÜKSEK BLUR KADEMESİ.

     MilkDrop bulanık kopyaların hepsini üretmiyor; yalnızca o karede bir
     shader'ın bağladığı en yüksek kademeye kadar gidiyor:

         int passes = std::min(NUM_BLUR_TEX, m_nHighestBlurTexUsedThisFrame * 2);

     (milkdropfs.cpp:1410. Kademe başına iki geçiş var — yatay ve dikey —
     `*2` oradan geliyor. Sayaç bir shader blur dokusu bağladığında
     yükseliyor (3695) ve `BlurPasses()` sonunda sıfırlanıyor (1568).)

     Biz üç kademenin altı geçişini her karede koşuyorduk. Korpusun
     %28,7'si hiç `GetBlur` okumuyor, yani onlarda altı geçişin altısı da
     boşa gidiyor; toplamda 62.082 geçişin 29.168'i (%47,0) gereksiz.

     ARAMA PRESETİN KENDİ METNİNDE, çevrilmiş GLSL'de değil: `GetBlur1..3`
     yardımcıları her zaman ön hazırlıkta duruyor, yani çıktıda
     `sampler_blur1` her preset için görünürdü ve eleme hiç devreye
     girmezdi. Doku adının kendisi de aranıyor çünkü preset `GetBlurN`
     yerine dokuyu doğrudan örnekleyebiliyor.

     KADEME KASKAT: 3'ü okuyan bir preset 1 ve 2'yi de üretmek zorunda,
     çünkü her kademe bir öncekinden türüyor. Bu yüzden dönen sayı EN
     YÜKSEK kademe ve o kademeye kadar hepsi üretiliyor — MilkDrop'un
     `highest * 2`si de tam olarak bunu söylüyor.

     ÖN EKLİ AD DA SAYILIYOR (`sampler_pw_blur3`): çeviri onu kanonik
     `sampler_blur3`e indirgiyor, yani doku gerçekten okunuyor. Korpusta
     hiç örneği yok ama kaçırmanın bedeli üretilmemiş bir kademeyi
     örneklemek, yani siyah — sessiz ve bulunması zor bir hata. */
  const BLUR_REF = /(?:getblur|sampler_(?:(?:fw|pw|fc|pc)_)?blur)([123])/gi;
  function blurLevelOf(text) {
    if (!text) return 0;
    let hi = 0, m;
    BLUR_REF.lastIndex = 0;
    while ((m = BLUR_REF.exec(text)) !== null) {
      const lv = +m[1];
      if (lv > hi) hi = lv;
    }
    return hi;
  }

  const SAMPLER_UNITS = [
    ['sampler_main', 0],
    ['sampler_blur1', 1],
    ['sampler_blur2', 2],
    ['sampler_blur3', 3],
    ['sampler_noise_lq', 4],
    ['sampler_noise_lq_lite', 5],
    ['sampler_noise_mq', 6],
    ['sampler_noise_hq', 7],
    ['sampler_noisevol_lq', 8],
    ['sampler_noisevol_hq', 9],
  ];

  /* Doku listesinin dönemi: ana süreç liste değişti derse (yedekte
     birincilin paketindeki dokular) her örnek listeyi yeniden ister. Ayar
     anahtarı (klasör + sayaç) değişmeden de. */
  let texEpoch = 0;
  if (typeof window !== 'undefined' && window.api && window.api.onMilkdropTexturesChanged) {
    window.api.onMilkdropTexturesChanged(() => { texEpoch++; });
  }

  class MilkdropMode {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      /* Sahne geçişinde yeniden KURULMA (layers.js beginTransition). Bu bir
         simülasyon: geri besleme izi, çalışan preset ve otomatik geçiş
         sayacı yeni bir örnekte sıfırdan başlar. */
      this.keepAcrossTransitions = true;
      this.gl2 = document.createElement('canvas');
      this.gl = null;
      this.preset = null;
      this.presetKey = '';
      this.error = '';
      this.shaderNote = '';
      this.time = 0;
      this.frameNo = 0;
      this.presetTime = 0;
      this._pix = {};
      /* Bağlam kaybı (#572): null = bağlam sağlam; aksi hâlde kaybın anı
         ve tarayıcının onu geri verip vermediği. */
      this._lost = null;
      /* Arka planda derlenen preset (#573): { key, job } — değişim bekliyor;
         `early` ise otomatik geçişin sıradakisi, önceden hazırlanıyor. */
      this._pending = null;
      // Son opak karenin tuval boyutu; `covers()` bakıyor
      this._coverW = 0;
      this._coverH = 0;
      /* Sprite'lar (#577): ilk komutta kuruluyor. Komutlar sayfanın ortak
         kuyruğundan (`SVMdSpriteQueue`); motor KURULDUĞU andan sonrakileri
         uyguluyor — sahne değişiminde yeniden kurulan bir motor eski
         başlatmaları baştan oynatmasın. Dokular resim kimliğine göre. */
      this.sprites = null;
      this._spriteTex = new Map();
      this._spriteSeq = (typeof window !== 'undefined' && window.SVMdSpriteSeq) || 0;
      this._spriteWait = []; // sırası gelmiş ama resmini bekleyen komutlar
      this._spriteIn = null;
      this.meshX = MESH_X_DEFAULT;
      this.meshY = MESH_Y_DEFAULT;
      /* Fare durumu (#560, madde 5). MilkDrop denklemlere mouse_x/mouse_y
         (0..1) ve mouse_down veriyor; preset yazarları etkilesimli sahneler
         icin kullanıyor. Korpustaki hazır presetlerin HICBIRI okumuyor,
         yani buradan gorunur bir kazanc gelmiyor; deger, kullanıcının KENDI
         yazdıgı presetlerde. */
      /* BeatDrop'un eklentileri için (#1342): imleç tuvalin içinde mi, son
         tıklamanın yeri (y aşağı) ve tıklamadan sonra kalan kare sayısı. */
      this.mouse = { x: 0.5, y: 0.5, down: 0, inside: 0, lastX: 0, lastY: 0, click: 0 };
      // Ctrl+ok tuşları (BeatDrop): Ctrl ile basılınca 1, ok bırakılınca 0
      this.ctrlKeys = { lt: 0, rt: 0, up: 0, dn: 0 };
      /* Duvar saati; sınamalar sabit bir tarih verebilsin diye değiştirilebilir. */
      this.clock = null;
      this._mouseBound = false;
      /* PRESET GECISI. Eski preset kendi nesnesi, kendi shader'ları ve
         kendi saatiyle geçiş boyunca YAŞAMAYA devam ediyor; geri besleme
         tamponu ise TEK — MilkDrop'ta da öyle. */
      this.oldPreset = null;
      this.oldWarpPreset = null;
      this.oldCompPreset = null;
      this.oldRandPreset = null;
      this.oldTime = 0;
      this.oldPresetTime = 0;
      this.blendProg = 0;
      this.blendDur = 0;
      this.blendA = null;
      this.blendC = null;
      this.blendDirty = false;
    }

    /* Dinleyiciler TUVALE baglanıyor, pencereye degil: gorsellestirici
       tuvali tam ekran da olsa bir katman icinde de olabiliyor ve pencere
       koordinatı ikinci durumda yanlıs olurdu. */
    _bindMouse() {
      if (this._mouseBound || !this.canvas || !this.canvas.addEventListener) return;
      this._mouseBound = true;
      const c = this.canvas;
      const at = (e) => {
        const r = c.getBoundingClientRect ? c.getBoundingClientRect() : null;
        if (!r || !r.width || !r.height) return;
        this.mouse.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        /* MilkDrop'un ekran koordinatında y ASAGI artıyor; tarayıcının da
           oyle, bu yuzden cevirme yok. */
        this.mouse.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      };
      const m = this.mouse;
      c.addEventListener('mousemove', (e) => { at(e); m.inside = 1; });
      c.addEventListener('mousedown', (e) => {
        at(e);
        m.inside = 1;
        m.down = 1;
        // BeatDrop: tıklamanın yeri saklanıyor, iki kare "tıklandı"
        m.lastX = m.x;
        m.lastY = m.y;
        m.click = 2;
      });
      c.addEventListener('mouseup', () => { m.down = 0; });
      c.addEventListener('mouseleave', () => { m.down = 0; m.inside = 0; });
      /* Ctrl+ok tuşları pencereden; hiçbir varsayılan davranış
         engellenmiyor, yalnız basılı durum izleniyor. */
      const w = typeof window !== 'undefined' && window.addEventListener ? window : null;
      if (w) {
        const KEY = { ArrowLeft: 'lt', ArrowRight: 'rt', ArrowUp: 'up', ArrowDown: 'dn' };
        const K = this.ctrlKeys;
        w.addEventListener('keydown', (e) => { const k = KEY[e.key]; if (k && e.ctrlKey) K[k] = 1; });
        w.addEventListener('keyup', (e) => { const k = KEY[e.key]; if (k) K[k] = 0; });
        w.addEventListener('blur', () => { K.lt = 0; K.rt = 0; K.up = 0; K.dn = 0; });
      }
    }

    /* DUVAR SAATİ (BeatDrop eklentisi): yerel saat, kare başına bir kez.
       Hafta günü 1 = pazartesi … 7 = pazar; toplam saniye günün başından,
       milisaniye dahil. */
    _clockNow() {
      if (this._clockFrame === this.frameNo && this._clockVal) return this._clockVal;
      const d = this.clock ? this.clock() : new Date();
      const c = this._clockVal || (this._clockVal = {});
      c.year = d.getFullYear();
      c.month = d.getMonth() + 1;
      c.day = d.getDate();
      c.weekday = d.getDay() === 0 ? 7 : d.getDay();
      c.hour = d.getHours();
      c.minute = d.getMinutes();
      c.second = d.getSeconds();
      c.milliseconds = d.getMilliseconds();
      c.totalseconds = c.hour * 3600 + c.minute * 60 + c.second + c.milliseconds * 0.001;
      this._clockFrame = this.frameNo;
      return c;
    }

    /* Denklemlere giden BeatDrop girdileri (EXT_IN). Preset yalnız okuyup
       yazmadığı adları alıyor (`Preset.extIn`). `mousey` y YUKARI; imleç
       tuvalin dışındaysa konum -1. Bizim eski `mouse_x/_y/_down`ımız
       ayrı, aynen kalıyor. */
    _extInputs() {
      const c = this._clockNow();
      const m = this.mouse, K = this.ctrlKeys;
      const e = this._ext || (this._ext = {});
      for (const k in c) e[k] = c[k];
      e.mousex = m.inside ? m.x : -1;
      e.mousey = m.inside ? 1 - m.y : -1;
      e.mousedown = m.down ? 1 : 0;
      e.mouseclick = m.click > 0 ? 1 : 0;
      e.ctrllt = K.lt; e.ctrlrt = K.rt; e.ctrlup = K.up; e.ctrldn = K.dn;
      return e;
    }

    /* Shader'ın `mouse` vektörü, BeatDrop'un anlamıyla: xy konum (y aşağı,
       uv gibi; dışarıdaysa -1), z son tıklamanın x'i (tuş basılıyken artı,
       değilse eksi), w son tıklamanın y'si (tıklamadan sonraki iki kare
       artı, sonra eksi). */
    _mouseUniform() {
      const m = this.mouse;
      const v = this._mouseVec || (this._mouseVec = new Float32Array(4));
      v[0] = m.inside ? m.x : -1;
      v[1] = m.inside ? m.y : -1;
      v[2] = m.down ? m.lastX : -m.lastX;
      v[3] = m.click > 0 ? m.lastY : -m.lastY;
      return v;
    }

    /* Ag sıklıgı ayardan geliyor. Degistiginde koseler, indis tamponu ve
       vertex dizisi YENIDEN kurulmalı: hepsinin boyutu ag sayısından
       tureniyor ve eskisini kullanmaya devam etmek diziyi tasırırdı. */
    _applyMesh(cfg) {
      const want = (cfg && cfg.milkdrop && cfg.milkdrop.mesh) || MESH_X_DEFAULT;
      let mx = MESH_STEPS.indexOf(Math.round(want)) >= 0 ? Math.round(want) : MESH_X_DEFAULT;
      const my = Math.max(4, Math.round(mx * 0.75));
      if (mx === this.meshX && my === this.meshY) return false;
      this.meshX = mx;
      this.meshY = my;
      if (this.gl && this.vao) {
        const gl = this.gl;
        gl.deleteVertexArray(this.vao);
        gl.deleteBuffer(this.vbo);
        gl.deleteBuffer(this.ibo);
        if (this.decayVbo) gl.deleteBuffer(this.decayVbo);
        this.vao = null;
        this._buildMesh();
      }
      return true;
    }

    resize() {}

    // ----------------------------------------------------------------- GL
    _compile(type, src) {
      const gl = this.gl;
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(o) || 'shader';
        gl.deleteShader(o);
        return { ok: false, log };
      }
      return { ok: true, sh: o };
    }

    _link(vs, fs) {
      const gl = this.gl;
      const a = this._compile(gl.VERTEX_SHADER, vs);
      if (!a.ok) return { ok: false, log: a.log };
      const b = this._compile(gl.FRAGMENT_SHADER, fs);
      if (!b.ok) { gl.deleteShader(a.sh); return { ok: false, log: b.log }; }
      const p = gl.createProgram();
      gl.attachShader(p, a.sh);
      gl.attachShader(p, b.sh);
      gl.linkProgram(p);
      gl.deleteShader(a.sh);
      gl.deleteShader(b.sh);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(p) || 'link';
        gl.deleteProgram(p);
        return { ok: false, log };
      }
      return { ok: true, prog: p };
    }

    /* PRESET DERLEMESİ ÜÇ ADIMDA (#573): başlat, hazır mı, bitir.

       Ölçüldü (scripts/milkdrop-switch-cost.js, 900 preset, 1280x720):
       preset değişim karesi komşu kareden medyanda 17 ms, en kötü ~119 ms
       uzun ve değişimlerin %60'ı yalnız bu yüzden bir kare düşürüyordu;
       karenin 14-15 ms'si GL derleme ve bağlama. `_link` durumu hemen
       SORDUĞU için çizim iş parçacığı derleme bitene kadar bekliyordu.

       `KHR_parallel_shader_compile` varken derleme arka planda sürüyor;
       durum sorulmadıkça beklenmiyor. `_linkReady` beklemeden bakıyor,
       `_linkEnd` sonucu ancak hazır olunca alıyor. Uzantı yoksa `_linkReady`
       hep true ve `_linkEnd` eski `_link` gibi bekliyor — davranış aynı. */
    _linkBegin(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, vsSrc);
      gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fsSrc);
      gl.compileShader(fs);
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      return { p, vs, fs };
    }

    _linkReady(h) {
      const ext = this._parallel;
      return !ext || this.gl.getProgramParameter(h.p, ext.COMPLETION_STATUS_KHR) === true;
    }

    _linkEnd(h) {
      const gl = this.gl;
      const ok = gl.getProgramParameter(h.p, gl.LINK_STATUS);
      let log = '';
      if (!ok) {
        // Önce shader'ların kendi günlükleri: bağlama hatası çoğu zaman onlardan
        if (!gl.getShaderParameter(h.vs, gl.COMPILE_STATUS)) log = gl.getShaderInfoLog(h.vs) || 'shader';
        else if (!gl.getShaderParameter(h.fs, gl.COMPILE_STATUS)) log = gl.getShaderInfoLog(h.fs) || 'shader';
        else log = gl.getProgramInfoLog(h.p) || 'link';
      }
      gl.deleteShader(h.vs);
      gl.deleteShader(h.fs);
      if (!ok) { gl.deleteProgram(h.p); return { ok: false, log }; }
      return { ok: true, prog: h.p };
    }

    /* BAĞLAM KAYBI (#572).

       Sürücü sıfırlanması, GPU sürecinin çökmesi ya da uzun bir gecede bir
       GPU takılması bağlamı götürüyor: bütün programlar, dokular ve
       tamponlar onunla gidiyor. Hiçbir şey dinlenmiyordu ve katman
       uygulama yeniden açılana kadar siyah kalıyordu.

       Dinleyiciler bağlamın SAHİBİ olan ekran dışı tuvalde (`gl2`), görünür
       2D tuvalde değil. `preventDefault` şart: onsuz tarayıcı bağlamı hiç
       geri vermiyor ve `webglcontextrestored` hiç gelmiyor.

       KENDİ BIRAKTIĞIMIZ bağlam sayılmıyor: `dispose` bağlamı bilerek
       kaybettiriyor (Chromium'un etkin bağlam sınırı); o kayıp geri
       istenseydi atılmış bir örnek dirilirdi.

       Terk edilmiş bir tuvalin bağlamı sonradan geri gelirse (yeni tuvale
       geçildikten sonra tarayıcı eskisini de geri verdiyse) hemen
       bırakılıyor: yoksa kimsenin çizmediği bir bağlam etkin sayılmaya
       devam eder ve sınırı canlı katmanların aleyhine doldururdu. */
    _watchContext(canvas, gl) {
      if (!canvas || !canvas.addEventListener) return;
      canvas.addEventListener('webglcontextlost', (e) => {
        if (this._disposed || canvas !== this.gl2) return;
        if (e && e.preventDefault) e.preventDefault();
        if (!this._lost) this._lost = { at: performance.now(), restored: false };
      });
      canvas.addEventListener('webglcontextrestored', () => {
        if (this._disposed || canvas !== this.gl2) {
          const ext = gl.getExtension('WEBGL_lose_context');
          if (ext) ext.loseContext();
          return;
        }
        if (this._lost) this._lost.restored = true;
      });
    }

    /* Kare başında: bağlam sağlamsa true. Kaybolduysa tarayıcı geri
       verdiğinde AYNI tuvalde, vermezse süre dolunca YENİ bir tuvalde
       baştan kuruluyor. Beklerken hiçbir şey çizilmiyor: görünür tuvalde
       son kare kalıyor ve presetin saati duruyor — geri geldiğinde kaldığı
       yerden sürüyor. */
    _recover() {
      const gl = this.gl;
      /* Olay kaçtıysa bağlamın kendisi söylüyor. Bu yolda preventDefault
         çağrılmamış olabilir, yani tarayıcı geri vermeyecek: süre dolunca
         yeni tuvale geçiliyor. */
      if (!this._lost && gl && gl.isContextLost && gl.isContextLost()) {
        this._lost = { at: performance.now(), restored: false };
      }
      const L = this._lost;
      if (!L) return true;
      if (L.restored && gl && !gl.isContextLost()) {
        this._forgetGL();
        this._lost = null;
        this.recoveries = (this.recoveries || 0) + 1;
        this.recoveredBy = 'restored';
        return true;
      }
      if (performance.now() - L.at < RESTORE_WAIT_MS) return false;
      this._forgetGL();
      this.gl = null;
      this.gl2 = document.createElement('canvas');
      this._lost = null;
      this.recoveries = (this.recoveries || 0) + 1;
      this.recoveredBy = 'new-canvas';
      return true;
    }

    /* Kaybolan bağlamın nesneleri geçersiz: silmeye gerek yok, silmeye
       çalışmak da bir şey yapmıyor. Adlar unutuluyor ki `_initGL` ve tembel
       kurucular (hedefler, flaş, gürültü, kullanıcı dokuları, preset
       shader'ları) hepsini yeni bağlamda baştan kursun.

       JS TARAFI OLDUĞU GİBİ KALIYOR: preset nesnesi, denklem havuzu (q
       değişkenleri, presetin kendi tuttuğu durum), saat, otomatik geçiş
       sayacı. Geri besleme tamponunun İÇERİĞİ ise GPU belleğindeydi ve
       gitti; preset siyah bir tampondan yeniden akmaya başlıyor. Yalnız
       var olan görüntüyü süzen presetler (dokulu şekiller, kenar bulan comp)
       bir süre karanlık kalabilir — bu bir onarım değil, kayıptan kurtulma.

       Yarım kalan bir preset geçişi TAMAMLANMIŞ sayılıyor: eski presetin
       shader'larını yeniden derlemek yerine yeni preset doğrudan sürüyor. */
    _forgetGL() {
      for (const k of GL_NAMES) this[k] = null;
      this.targets = null;
      // Doku yakalama yuvaları (#1342) bağlamla birlikte gitti
      this._caps = null;
      this._backCap = null;
      this.blur = null;
      this.flash = null;
      this.noise = null;
      this.samplers = null;
      this.userTex = {};
      this._fftTex = null;
      this.warpPreset = null;
      this.compPreset = null;
      this.oldPreset = null;
      this.oldWarpPreset = null;
      this.oldCompPreset = null;
      this.oldRandPreset = null;
      this.blendProg = 0;
      this._fmt = null;
      this._staticFail = false;
      this._shadersLost = true;
      // Arka planda derlenen preset ölü bağlamdaydı: istek yeniden başlıyor
      this._pending = null;
      this._parallel = null;
      // Yarım kalan sabit derleme de ölü bağlamdaydı
      this._staticJobs = null;
      /* Sprite dokuları da gitti; sprite'ların KENDİSİ (kodları, değişkenleri,
         saatleri) kalıyor, dokular bir sonraki karede yeniden isteniyor.
         Resmini bekleyen başlatmaların süresi yeni bağlamda baştan
         başlıyor: kayıptan önceki saatle hemen düşerlerdi. */
      this._spriteTex = new Map();
      this.locSprite = null;
      if (this._spriteWait) for (const w of this._spriteWait) w.at = 0;
      // Işık rengi okumasının dokusu, tamponu ve çiti de ölü bağlamdaydı (#621)
      this._rb = null;
    }

    _initGL(W, H) {
      /* "MilkDrop uyumlu" anahtari. Varsayilan ACIK; bilinmiyorsa (olcum
         harness'i gibi cagiranlarda) yine acik sayiliyor, cunku dogru olan
         o. Kapali hal motorun onceki yaklasik degerlerini geri veriyor. */
      const acc = this._wantAcc !== false;
      if (!this.gl) {
        this.gl2.width = W;
        this.gl2.height = H;
        const gl = this.gl2.getContext('webgl2', {
          alpha: false, antialias: false, preserveDrawingBuffer: true,
        });
        if (!gl) {
          this.error = 'WebGL2 yok. Görüntü kartı sürücüsünü güncelleyin. Sürücü WebGL2 vermezse MilkDrop bu ekranda çalışmaz.';
          this._noCtxAt = performance.now();
          return false;
        }
        this.gl = gl;
        this._noCtxAt = 0;
        this._watchContext(this.gl2, gl);
      }
      /* SABİT KAYNAKLAR: ilk kurulumda ve bağlam geri geldikten sonra
         (#572) — `_forgetGL` adları unutuyor, burası yeniden kuruyor.
         Derlenemeyen sabit bir shader her karede yeniden denenmiyor. */
      if (!this.warpFixed) {
        if (this._staticFail) return false;
        const gl = this.gl;
        /* Arka planda derleme (#573). Burada, çünkü bağlam geri geldiğinde
           uzantı yeniden istenmeli: kayıptan önceki nesne geçersiz. */
        this._parallel = gl.getExtension('KHR_parallel_shader_compile') || null;
        /* SABİT PROGRAMLAR DA ARKA PLANDA (#777). Katman kurulurken yedi
           programın durumu hemen soruluyordu; ilk soru bağlamın GPU
           sürecinde hazır olmasını da bekliyordu. Ölçüldü (1920x1080,
           MilkDrop'a geçiş): uzun kare ılıkta 53-67 ms, soğukta 133 ms;
           bunun ~13 ms'si derleme beklemesi, ~13-24 ms'si ilk eşzamanlı
           sorgu. Şimdi derleme başlatılıyor ve hazır olana kadar katman
           çizmiyor (birkaç kare). Uzantı yoksa ya da çevrimdışı işte
           (`SVMilkdropSync`, dışa aktarım) eskisi gibi bekleniyor: bir
           videonun ilk karesi derleme hızına kalamaz. */
        const later = !!this._parallel && !(typeof window !== 'undefined' && window.SVMilkdropSync === true);
        if (!this._staticJobs) {
          this._staticJobs = {
            warp: this._linkBegin(WARP_FIXED_VERT, WARP_FIXED_FRAG),
            comp: this._linkBegin(COMP_MESH_VERT, COMP_FIXED_FRAG),
            blur: this._linkBegin(QUAD_VERT, BLUR_FRAG),
            line: this._linkBegin(LINE_VERT, LINE_FRAG),
            aal: this._linkBegin(AALINE_VERT, AALINE_FRAG),
            fls: this._linkBegin(QUAD_VERT, FLASH_FRAG),
            shtex: this._linkBegin(SHAPE_TEX_VERT, SHAPE_TEX_FRAG),
          };
        }
        const jobs = this._staticJobs;
        if (later && !Object.keys(jobs).every((k) => this._linkReady(jobs[k]))) return 'pending';
        this._staticJobs = null;
        const warp = this._linkEnd(jobs.warp);
        const comp = this._linkEnd(jobs.comp);
        const blur = this._linkEnd(jobs.blur);
        const line = this._linkEnd(jobs.line);
        const aal = this._linkEnd(jobs.aal);
        const fls = this._linkEnd(jobs.fls);
        if (fls.ok) {
          this.flashProg = fls.prog;
          this.locFlash = {
            uCur: gl.getUniformLocation(fls.prog, 'uCur'),
            uPrev: gl.getUniformLocation(fls.prog, 'uPrev'),
            uThresh: gl.getUniformLocation(fls.prog, 'uThresh'),
          };
        }
        const shtex = this._linkEnd(jobs.shtex);
        if (!warp.ok || !comp.ok || !blur.ok || !line.ok || !aal.ok || !shtex.ok) {
          this.error = (warp.log || comp.log || blur.log || line.log ||
                        aal.log || shtex.log || 'shader');
          this._staticFail = true;
          return false;
        }
        this.aaProg = aal.prog;
        this.locAA = {
          uHalf: gl.getUniformLocation(aal.prog, 'uHalf'),
          uExt: gl.getUniformLocation(aal.prog, 'uExt'),
          uGain: gl.getUniformLocation(aal.prog, 'uGain'),
          uMax: gl.getUniformLocation(aal.prog, 'uMax'),
        };
        this.shapeTexProg = shtex.prog;
        this.locShapeTexSrc = gl.getUniformLocation(shtex.prog, 'uSrc');
        this.locShapeTex = {
          on: gl.getUniformLocation(shtex.prog, 'uTexOn'),
          off: gl.getUniformLocation(shtex.prog, 'uTexOff'),
          wrap: gl.getUniformLocation(shtex.prog, 'uTexWrap'),
        };
        this.warpFixed = warp.prog;
        this.compFixed = comp.prog;
        this.blurProg = blur.prog;
        this.lineProg = line.prog;
        this.locLine = { uPointSize: gl.getUniformLocation(line.prog, 'uPointSize') };

        this.locWarpFixed = {
          uPrev: gl.getUniformLocation(this.warpFixed, 'uPrev'),
          uDecay: gl.getUniformLocation(this.warpFixed, 'uDecay'),
          uDecayVtx: gl.getUniformLocation(this.warpFixed, 'uDecayVtx'),
          uDecayExp: gl.getUniformLocation(this.warpFixed, 'uDecayExp'),
          uQuant: gl.getUniformLocation(this.warpFixed, 'uQuant'),
        };
        this.locComp = {
          uSrc: gl.getUniformLocation(this.compFixed, 'uSrc'),
          uGamma: gl.getUniformLocation(this.compFixed, 'uGamma'),
          uEchoAlpha: gl.getUniformLocation(this.compFixed, 'uEchoAlpha'),
          uEchoZoom: gl.getUniformLocation(this.compFixed, 'uEchoZoom'),
          uEchoOrient: gl.getUniformLocation(this.compFixed, 'uEchoOrient'),
          uEchoWrap: gl.getUniformLocation(this.compFixed, 'uEchoWrap'),
          uFx: gl.getUniformLocation(this.compFixed, 'uFx'),
          uFxMd2: gl.getUniformLocation(this.compFixed, 'uFxMd2'),
          uWMain: gl.getUniformLocation(this.compFixed, 'uWMain[0]'),
          uWEcho: gl.getUniformLocation(this.compFixed, 'uWEcho[0]'),
        };
        this.locBlur = {
          uSrc: gl.getUniformLocation(this.blurProg, 'uSrc'),
          uStep: gl.getUniformLocation(this.blurProg, 'uStep'),
          uW: gl.getUniformLocation(this.blurProg, 'uW'),
          uD: gl.getUniformLocation(this.blurProg, 'uD'),
          uCenter: gl.getUniformLocation(this.blurProg, 'uCenter'),
          uNorm: gl.getUniformLocation(this.blurProg, 'uNorm'),
          uScale: gl.getUniformLocation(this.blurProg, 'uScale'),
          uBias: gl.getUniformLocation(this.blurProg, 'uBias'),
          uEdge: gl.getUniformLocation(this.blurProg, 'uEdge'),
          uSat: gl.getUniformLocation(this.blurProg, 'uSat'),
        };

        this._buildMesh();
        this._buildQuad();
        this._buildLine();
        this._buildNoise(acc);
        this._buildSamplers();
      }

      const gl = this.gl;
      /* BOYUT DEĞİŞİNCE GERİ BESLEME TAŞINIR (#453). Uyarlanır çözünürlük çıkışın boyutunu
         basamak basamak değiştiriyor; hedefler yeniden kurulunca preset sıfırdan, simsiyah bir
         kareden başlıyordu (ölçüldü: basamak karesinde ortalama parlaklık 13'ten 7'ye). Eski iki
         hedef yeni boyuta doğrusal süzgeçle kopyalanıyor; bulanık kademeler her kare zaten
         yeniden üretiliyor. */
      let carry = null;
      if (this.gl2.width !== W || this.gl2.height !== H) {
        if (this.targets && this.gl2.width > 1) {
          carry = { targets: this.targets, cur: this.cur };
          this.targets = null;
        }
        /* Flaş sınırlayıcının "önceki gösterilen kare"si de taşınıyor (#905). Siyah kurulunca
           sınırlayıcı basamaktan sonraki kareyi siyahtan parlağa ani sıçrama sanıp kısıyordu.
           Ölçüldü (MilkDrop, sınırlama açık, varsayılan): basamaktan önce ortalama parlaklık 68,
           sonraki kareler 10, 20, 31, 51, 62, 75 — anlık düşüşte uyarlanır çözünürlük basamak
           inince ekran beş kare kararıp geri geliyordu. Sınırlama kapalıyken 72 → 72. */
        if (this.flash && this.flash.prev && this.gl2.width > 1) {
          if (this._flashCarry) { gl.deleteTexture(this._flashCarry.tex); gl.deleteFramebuffer(this._flashCarry.fb); }
          this._flashCarry = this.flash.prev;
          this.flash.prev = null;
        }
        this.gl2.width = W;
        this.gl2.height = H;
        this._disposeTargets();
      }
      /* Anahtar degistiyse bulanik kademelerin BOYUTU degisiyor; boyut
         degisimi hedefleri yeniden kurmayi gerektiriyor. */
      if (this.blur && this._blurAcc !== acc) this._disposeTargets();
      if (!this.targets) {
        this.targets = [this._makeTarget(W, H), this._makeTarget(W, H)];
        this.cur = 0;
        if (carry) {
          for (let i = 0; i < 2; i++) this._carryTarget(carry.targets[i], this.targets[i]);
          this.cur = carry.cur;
          carry = null;
        }
        /* Blur kademeleri giderek küçülüyor: MilkDrop'ta da öyle. Küçültmek
           hem ucuz hem de tek geçişle daha geniş bir bulanıklık veriyor.

           Yatay ve dikey geçiş AYRI boyuta yazıyor (`tmp` yatayın, `out`
           dikeyin hedefi). İlk kademede yatay yarıya, dikey çeyreğe
           iniyor; eşit tutmak o kademeyi MilkDrop'un iki katı çözünürlükte
           bırakıyordu.

           Boyutlar 16'nın (x) ve 4'ün (y) katına yuvarlanıyor: MilkDrop'un
           kendi hizalaması. Anahtar kapalıyken oranlar eski üç yarılamaya
           dönüyor — hizalama ikisinde de var, birkaç pikselden ibaret. */
        this.blur = [];
        const ratios = acc ? BLUR_RATIOS : BLUR_RATIOS_LEGACY;
        const bsize = (r) => {
          const x = Math.floor((Math.max(W * r, 16) + 3) / 16) * 16;
          const y = Math.floor((Math.max(H * r, 16) + 3) / 4) * 4;
          return [x, y];
        };
        for (let i = 0; i < 3; i++) {
          const hs = bsize(ratios[i][0]);
          const vs = bsize(ratios[i][1]);
          this.blur.push({
            w: vs[0], h: vs[1],           // presetin gördüğü kademe boyutu
            hw: hs[0], hh: hs[1],
            tmp: this._makeTarget(hs[0], hs[1]),
            out: this._makeTarget(vs[0], vs[1]),
          });
        }
        this._blurAcc = acc;
        /* MIPMAP + ANIZOTROPIK SUZME bulanik kademelerde. Preset bu
           dokulari kendi warp agina yayarak okuyor; tek kademeli bir doku
           uzaklasan yuzeylerde cizirdiyor. Mipmap her karede yeniden
           uretiliyor (`_buildBlur` sonunda), yoksa doku EKSIK kalir ve
           siyah okunur — bu yuzden bayrak ile birlikte gidiyor. */
        const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
        this._blurMip = true;
        for (const b of this.blur) {
          gl.bindTexture(gl.TEXTURE_2D, b.out.tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          if (aniso) {
            gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT,
              maxAniso(gl, aniso));
          }
          gl.generateMipmap(gl.TEXTURE_2D);
        }
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      return true;
    }

    /* Geri besleme tamponunun biçimi.

       8 bit tamsayı bu döngüde yetmiyor: her kare bir öncekini okuyup
       yeniden yazıyor, yani niceleme hatası KARE BAŞINA birikiyor. decay
       0,97 gibi bir değerde 8 bitlik bir adım birkaç karede yutuluyor ve
       koyu tonlarda gözle görülür şeritler kalıyor. Yarım kayan nokta bunu
       tümden ortadan kaldırıyor. Eklenti yoksa 8 bite düşülüyor —
       görüntü eskisi kadar iyi olur, daha kötü değil. */
    /* GERİ BESLEME TAMPONUNUN FORMATI — ve neden KAYAN NOKTA DEĞİL.

       MilkDrop'un tamponu 8 bit tamsayı, yani her yazım [0,1] aralığına
       KENETLENİYOR. Bütün motoru bunun üstüne kurulu: blur zinciri
       aralığı ölçek/bias ile [0,1]'e sığdırıp `GetBlurN` ile geri açıyor,
       `decay` her karede o kenetlenmiş değeri çarpıyor.

       Biz RGBA16F kullanıyorduk — daha az bantlanma için. Ama yarı kayan
       nokta KENETLEMİYOR ve toplamalı karışımla çizilen şekiller sınırsız
       birikiyor. Ölçtük: geri besleme tamponunun ham değerleri 40 karede
       65504'e, yani yarı kayan noktanın tavanına çıkıyordu
       (`Stahlregen & Geiss - Witchcraft`, `EVET - Daydreamer`). Ondan
       sonra `sampler_main` okuyan her shader astronomik sayılarla
       çalışıyor ve preset patlıyor. Aşamaları teker teker kapatarak
       bulundu: kaynak ŞEKİL çizimi, şekilleri kapatınca en büyük değer
       1,0'a iniyor.

       RGB10_A2 normalize edilmiş: MilkDrop gibi kenetliyor, ama kanal
       başına 8 değil 10 bit veriyor — yani MilkDrop'un dört katı
       hassasiyet. Bantlanma gerekçesi karşılanıyor, kenetleme semantiği
       geri geliyor.

       ALFA 2 BİT ve bu sorun değil: karışım işlevlerimiz kaynak alfasını
       kullanıyor (`SRC_ALPHA`), hedefinkini değil. Tamponun alfa kanalını
       okuyan bir yer yok.

       Sürücü RGB10_A2'yi çerçeve tamponu olarak kabul etmezse RGBA8'e
       düşülüyor — MilkDrop'un kendi derinliği, yani en kötü durum onunla
       eşitlenmek. */
    _colorFormat() {
      if (this._fmt) return this._fmt;
      const gl = this.gl;
      this._fmt = this._fmtWorks(gl.RGB10_A2, gl.UNSIGNED_INT_2_10_10_10_REV)
        ? { internal: gl.RGB10_A2, type: gl.UNSIGNED_INT_2_10_10_10_REV }
        : { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE };
      return this._fmt;
    }

    /* Format gerçekten çizilebilir mi. Yalnızca `texImage2D` başarılı diye
       varsaymak yetmiyor: doku oluşuyor ama çerçeve tamponu eksik kalıyor
       ve ekran sessizce siyah çıkıyor. */
    _fmtWorks(internal, type) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, gl.RGBA, type, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
        && gl.getError() === gl.NO_ERROR;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
      return ok;
    }

    _makeTarget(w, h, fmt) {
      const gl = this.gl;
      const f = fmt || this._colorFormat();
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      /* Sıfırla ayrılıyor, `null` değil (bkz. `zeroPixels`). Hizalama 1:
         RGB satırı 4'ün katı olmayabilir. */
      const format = f.format || gl.RGBA;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, format, f.type, zeroPixels(gl, w, h, format, f.type));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fb, w, h };
    }

    _buildMesh() {
      const gl = this.gl;
      const n = this.meshX + 1;
      this.vao = gl.createVertexArray();
      this.vbo = gl.createBuffer();
      this.ibo = gl.createBuffer();
      this.verts = new Float32Array(n * (this.meshY + 1) * VSTRIDE);
      // Yeni ağ boş: hareket vektörleri onu ancak bir kare kurulduktan sonra okuyabilir
      this._meshBuilt = false;
      const idx = new Uint32Array(this.meshX * this.meshY * 6);
      let k = 0;
      for (let j = 0; j < this.meshY; j++) {
        for (let i = 0; i < this.meshX; i++) {
          const a = j * n + i;
          idx[k++] = a; idx[k++] = a + 1; idx[k++] = a + n;
          idx[k++] = a + 1; idx[k++] = a + n + 1; idx[k++] = a + n;
        }
      }
      this.indexCount = idx.length;
      const S = VSTRIDE * 4;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.verts, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, S, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, S, 16);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, S, 24);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, S, 28);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 1, gl.FLOAT, false, S, 32);
      /* Kanal başına sönüm (#1342): ayrı tampon, yalnız bir preset kullanınca
         açılıyor (`_decayPlan`). Kapalıyken öznitelik dizisi kapalı ve hiçbir
         şey yüklenmiyor; sabit warp tekli `uDecay`yi kullanıyor. */
      this.decayVerts = new Float32Array(n * (this.meshY + 1) * 3);
      this.decayVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.decayVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.decayVerts, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(6, 3, gl.FLOAT, false, 12, 0);
      gl.disableVertexAttribArray(6);
      this._decayOn = false;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }

    _buildQuad() {
      const gl = this.gl;
      this.quadVao = gl.createVertexArray();
      this.quadVbo = gl.createBuffer();
      const d = new Float32Array([-1, -1, 3, -1, -1, 3]);   // tek büyük üçgen
      gl.bindVertexArray(this.quadVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
      gl.bindVertexArray(null);
    }

    _buildLine() {
      const gl = this.gl;
      this.lineVao = gl.createVertexArray();
      this.lineVbo = gl.createBuffer();
      this.lineData = new Float32Array(512 * 6);
      /* YUMUŞATILMIŞ ÇIKTI AYRI DİZİDE ve İKİ KAT BÜYÜK: `smoothWave` her
         çiftin arasına bir nokta koyduğu için 512 nokta 1023'e çıkıyor.
         Kaynak ve hedefin ayrı olması zorunlu — okuma iki nokta ileriye
         bakıyor, yerinde yazsaydık henüz okunmamış noktaları ezerdi. */
      this.waveData = new Float32Array(SMOOTH_MAX * 6);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      /* VBO en BÜYÜK olasılığa göre ayrılıyor. `lineData`ya göre ayırmak
         sessiz bir hata olurdu: kapasitesini aşan bir `bufferSubData`
         sürücüye göre ya hiç yazmıyor ya INVALID_VALUE veriyor, ikisinde de
         ekranda yalnızca KISA bir dalga görünüyor — hata gibi görünmüyor. */
      gl.bufferData(gl.ARRAY_BUFFER, this.waveData, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
      gl.bindVertexArray(null);

      /* KENAR YUMUŞATMALI ŞERİT için AYRI tampon: nokta başına İKİ tepe
         (iki yana açılmış), tepe başına pos(2) side(1) col(4) = 7 kayan
         nokta. En kötü durum yumuşatılmış kapalı bir eğri: SMOOTH_MAX
         nokta artı şeridi kapatmak için bir nokta daha. */
      this.aaVao = gl.createVertexArray();
      this.aaVbo = gl.createBuffer();
      this.aaData = new Float32Array((SMOOTH_MAX + 1) * 2 * 7);
      gl.bindVertexArray(this.aaVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.aaVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.aaData, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 28, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
      gl.bindVertexArray(null);

      /* Dokulu sekiller icin AYRI tampon: dugum basina pos(2) col(4) uv(2).
         Ayni tamponu paylasmak adim genisligini degistirmeyi gerektirirdi ve
         her sekil turunde yeniden bildirim yapmak gerekirdi. */
      this.shapeTexVao = gl.createVertexArray();
      this.shapeTexVbo = gl.createBuffer();
      this.shapeTexData = new Float32Array(512 * 8);
      gl.bindVertexArray(this.shapeTexVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shapeTexVbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.shapeTexData, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      gl.bindVertexArray(null);
    }

    /* Gürültü dokuları. Presetlerin %61'i istiyor.

       BİLEREK YAKLAŞIK: MilkDrop kendi kurulumuyla belirli gürültü resimleri
       dağıtıyor; onlar bizde yok ve dağıtamayız. Burada tohumlu bir üreteçle
       aynı ÖLÇEKTE ve aynı yapıda dokular üretiliyor. Deseni birebir aynı
       değil, ama bağlanmamış (siyah) bir dokudan çok daha yakın — ve tohum
       sabit olduğu için her açılışta aynı sonucu veriyor. */
    _buildNoise(accurate) {
      const gl = this.gl;
      this._dropNoise();
      let seed = 0x9e3779b9;
      const rnd = () => {
        seed ^= seed << 13; seed >>>= 0;
        seed ^= seed >> 17;
        seed ^= seed << 5; seed >>>= 0;
        return (seed >>> 8) / 16777216;
      };

      /* Tek eksende kafes noktalarının ARASINI dolduruyor.

         `step` doldurulacak eksende bir tekselin indeks adımı, `n` o
         eksendeki teksel sayısı, `lines` ise eksene dik kalan her hattın
         başlangıç indeksi. Üç eksen aynı gövdeyi çağırıyor: eksen başına
         kopyalamak, aynı hatayı üç yerde düzeltmek demek olurdu.

         Doğrusal değil KÜBİK ara değer: doğrusal olan kafes noktalarında
         türevi kırar ve büyütülmüş gürültüde o kırıklar ızgara deseni
         olarak görünür. */
      const interpAxis = (px, step, n, zoom, lines) => {
        const row = new Float32Array(n * 4);
        for (const start of lines) {
          /* Hat önce kopyalanıyor: yerinde yazarken kaynak kafes noktaları
             bozulmasaydı bile, doldurulan teksel bir sonraki ara değerin
             girdisi olurdu. */
          for (let i = 0; i < n; i++) {
            for (let c = 0; c < 4; c++) row[i * 4 + c] = px[(start + i * step) * 4 + c] / 255;
          }
          for (let i = 0; i < n; i++) {
            const f = i % zoom;
            if (f === 0) continue;
            const g = i - f;                       // alttaki kafes noktası
            const t = f / zoom;
            for (let c = 0; c < 4; c++) {
              const y0 = row[((g - zoom + n) % n) * 4 + c];
              const y1 = row[(g % n) * 4 + c];
              const y2 = row[((g + zoom) % n) * 4 + c];
              const y3 = row[((g + zoom * 2) % n) * 4 + c];
              const a0 = y3 - y2 - y0 + y1;
              const a1 = y0 - y1 - a0;
              const a2 = y2 - y0;
              const v = ((a0 * t + a1) * t + a2) * t + y1;
              px[(start + i * step) * 4 + c] = (v < 0 ? 0 : (v > 1 ? 1 : v)) * 255;
            }
          }
        }
      };

      /* Kafes gürültüsü: `zoom` teksellik aralıklarla rastgele noktalar,
         araları kübik ara değerle. `zoom=1` saf rastgele demek.

         Değer aralığı MilkDrop'un kendi aralığı: yakınlaştırılmış
         dokularda 216, diğerinde 256, ve üstüne aralığın yarısı ekleniyor.
         Toplam 255'i aşabiliyor ve bayta yazılırken sarıyor — bu bir
         gözden kaçma değil, MilkDrop'un davranışı; presetler o dağılıma
         göre yazılmış. */
      const lattice = (nx, ny, nz, zoom) => {
        const px = new Uint8Array(nx * ny * nz * 4);
        const range = zoom > 1 ? 216 : 256;
        const half = range >> 1;
        for (let i = 0; i < px.length; i++) px[i] = Math.floor(rnd() * range) + half;
        if (zoom > 1) {
          const lines = [];
          // X: kafes y ve z hatları boyunca
          for (let z = 0; z < nz; z += zoom) {
            for (let y = 0; y < ny; y += zoom) lines.push((z * ny + y) * nx);
          }
          interpAxis(px, 1, nx, zoom, lines);
          // Y: kafes z dilimlerinde, artık dolu olan her x sütunu boyunca
          lines.length = 0;
          for (let z = 0; z < nz; z += zoom) {
            for (let x = 0; x < nx; x++) lines.push(z * ny * nx + x);
          }
          interpAxis(px, nx, ny, zoom, lines);
          if (nz > 1) {
            lines.length = 0;
            for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) lines.push(y * nx + x);
            interpAxis(px, nx * ny, nz, zoom, lines);
          }
        }
        return px;
      };

      /* ESKİ üretici — "MilkDrop uyumlu" kapalıyken. Düzgün dağılmış
         rastgelelik, `smooth` ise 3x3 komşu ortalaması. Kafes yapısı yok,
         bu yüzden mq ve hq birbirinin AYNISI oluyordu; anahtarın kapalı
         hâli o günkü görüntüyü geri veriyor. */
      const boxed = (nx, ny, nz, smooth) => {
        const px = new Uint8Array(nx * ny * nz * 4);
        for (let i = 0; i < px.length; i++) px[i] = Math.floor(rnd() * 256);
        if (!smooth) return px;
        const src = px.slice();
        const at = (x, y, z) => (((z + nz) % nz * ny + (y + ny) % ny) * nx + (x + nx) % nx) * 4;
        for (let z = 0; z < nz; z++) {
          for (let y = 0; y < ny; y++) {
            for (let x = 0; x < nx; x++) {
              for (let c = 0; c < 4; c++) {
                let s = 0, n = 0;
                for (let dz = (nz > 1 ? -1 : 0); dz <= (nz > 1 ? 1 : 0); dz++) {
                  for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                      s += src[at(x + dx, y + dy, z + dz) + c];
                      n++;
                    }
                  }
                }
                px[((z * ny + y) * nx + x) * 4 + c] = s / n;
              }
            }
          }
        }
        return px;
      };

      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      const upload = (size, depth, px) => {
        const tex = gl.createTexture();
        const tgt = depth > 1 ? gl.TEXTURE_3D : gl.TEXTURE_2D;
        gl.bindTexture(tgt, tex);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        if (depth > 1) {
          gl.texImage3D(tgt, 0, gl.RGBA8, size, size, depth, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
        } else {
          gl.texImage2D(tgt, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
        }
        /* MIPMAP + ANİZOTROPİK SÜZME (#560, madde 1). Gürültü dokuları
           uzaklaşan bir ağın üstüne düşürüldüğünde teksel başına birden çok
           örnek gerekiyor; mipmap olmadan uzak bölgeler cızırdıyor. Maliyet
           yalnızca kuruluşta: dokular bir kez üretiliyor. */
        gl.generateMipmap(tgt);
        gl.texParameteri(tgt, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(tgt, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        // Gürültü dokuları TEKRARLI örnekleniyor; kenara kenetlemek presetin
        // deseninde görünür bir sınır bırakırdı
        gl.texParameteri(tgt, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(tgt, gl.TEXTURE_WRAP_T, gl.REPEAT);
        if (depth > 1) gl.texParameteri(tgt, gl.TEXTURE_WRAP_R, gl.REPEAT);
        if (aniso) {
          gl.texParameterf(tgt, aniso.TEXTURE_MAX_ANISOTROPY_EXT,
            maxAniso(gl, aniso));
        }
        gl.bindTexture(tgt, null);
        return { tex, size, target: tgt };
      };

      /* Ölçekler MilkDrop'un kendi ölçekleri. Önceden mq ile hq AYNI
         parametrelerle üretiliyordu; iki ayrı doku isteyen preset ikisinden
         de aynı deseni alıyordu. */
      const two = (size, zoom, smooth) => (accurate ? lattice(size, size, 1, zoom) : boxed(size, size, 1, smooth));
      /* Hacim gürültüsü her iki kipte de GERÇEK 3B: anahtar değerleri
         değiştiriyor, yapıyı değil. Eskiden 64x64 iki boyutluydu ve
         `tex3D` z'yi atıyordu. */
      const three = (size, zoom, smooth) => (accurate ? lattice(size, size, size, zoom) : boxed(size, size, size, smooth));

      /* PİKSELLER BİR KEZ ÜRETİLİYOR (#621, genel hız). Üretici her
         çağrıda aynı tohumdan başlıyor, yani çıktı her MilkDrop örneğinde
         aynı; ama her katman kuruluşunda (Otomatik VJ MilkDrop'a her
         dönüşünde) JS'te baştan üretiliyordu: kuruluş karesinin ~45 ms'si
         (ölçüldü, 130 ms'lik karede). Sayfa başına bir kez üretilip
         saklanıyor; GPU'ya yükleme her bağlamda yine yapılıyor. Sıra
         eskisiyle aynı — üretecin akışı ona bağlı. */
      const slot = accurate ? 1 : 0;
      const px = NOISE_PIXELS[slot] || (NOISE_PIXELS[slot] = {
        lq: two(256, 1, false),
        lqLite: two(32, 1, false),
        mq: two(256, 4, true),
        hq: two(256, 8, true),
        volLq: three(32, 1, false),
        volHq: three(32, 4, true),
      });
      this.noise = {
        lq: upload(256, 1, px.lq),
        lqLite: upload(32, 1, px.lqLite),
        mq: upload(256, 1, px.mq),
        hq: upload(256, 1, px.hq),
        volLq: upload(32, 32, px.volLq),
        volHq: upload(32, 32, px.volHq),
      };
      this._noiseAcc = !!accurate;
    }

    _dropNoise() {
      const gl = this.gl;
      if (!this.noise || !gl) { this.noise = null; return; }
      for (const k in this.noise) {
        const n = this.noise[k];
        if (n && n.tex) gl.deleteTexture(n.tex);
      }
      this.noise = null;
    }

    /* Süzme/sarma türevleri için sampler NESNELERİ.

       Neden doku parametresi değil: aynı doku (çoğunlukla `sampler_main`)
       aynı karede hem noktasal hem süzülmüş okunmak isteniyor. Doku
       nesnesinin kendi `texParameteri` durumu tek; iki farklı okuma için
       iki farklı doku kopyası gerekirdi. Sampler nesnesi BİRİME bağlanıyor,
       yani tek doku iki birimden iki ayrı ayarla okunabiliyor.

       DİKKAT: birime bağlı bir sampler nesnesi o birimde dokunun kendi
       parametrelerini EZER. Bu yüzden 0. birime hiç bağlanmıyor —
       `_bindMain` orada sarmayı presetin `wrap` ayarından kuruyor ve
       sessizce ölürdü. */
    _buildSamplers() {
      const gl = this.gl;
      const make = (filter, wrap) => {
        const s = gl.createSampler();
        const f = filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
        const w = wrap === 'clamp' ? gl.CLAMP_TO_EDGE : gl.REPEAT;
        gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f);
        gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f);
        gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, w);
        gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, w);
        return s;
      };
      this.samplers = {
        'linear|repeat': make('linear', 'repeat'),
        'linear|clamp': make('linear', 'clamp'),
        'nearest|repeat': make('nearest', 'repeat'),
        'nearest|clamp': make('nearest', 'clamp'),
      };
      /* Ayrılabilir birim aralığı. 0–9 yerleşiklerin sabit birimleri.
         Ölçüm: bir preset en fazla altı türev istiyor, yani 10–15 yetiyor
         ve WebGL2'nin asgari garantisi olan 16'ya tam oturuyor. Sınır yine
         de sürücüden soruluyor — asgariden düşük bir sürücü olamaz ama
         yüksek olan varsa fazlası kullanılır. */
      if (!DEVICE.units) DEVICE.units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) || 16;
      this.unitMax = Math.min(32, DEVICE.units);
    }

    /* Flaş sınırlama geçişi. Sırası:

       1. Ham kareyi 32x32'ye indir ve mipmap üret — en küçük kademe bütün
          karenin ortalaması.
       2. Sınırlayıcıyı EKRANA çiz: ham kare, bir önceki gösterilen kare,
          ve iki ortalama.
       3. Ekranı `prev`e kopyala — bir sonraki karenin karşılaştıracağı şey
          HAM kare değil GÖSTERİLEN kare olmalı, yoksa yanıp sönen bir
          preset her karede yeniden yarı yolda kalır ve sınırlama hiç
          yakınsamaz.
       4. Ortalama kopyalarını takasla.

       `copyTexSubImage2D` tam boy bir kopya ama GPU içinde kalıyor;
       alternatifi ekrana çizmeden önce bir ara dokuya çizip sonra ekrana
       bir daha çizmek olurdu, yani bir tam ekran çizim daha. */
    _flashPass(gl, fl, GW, GH, step) {
      const L = this.locFlash;
      // 1. bu karenin ortalaması için mipmap zinciri
      gl.bindTexture(gl.TEXTURE_2D, fl.raw.tex);
      gl.generateMipmap(gl.TEXTURE_2D);

      // 2. sınırlayıcı, doğrudan ekrana
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, GW, GH);
      gl.disable(gl.BLEND);
      gl.useProgram(this.flashProg);
      gl.bindVertexArray(this.quadVao);
      gl.uniform1i(L.uCur, 0);
      gl.uniform1i(L.uPrev, 1);
      gl.uniform1f(L.uThresh, flashThreshold(step));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fl.raw.tex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, fl.prev.tex);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);

      /* 3. GÖSTERİLEN kareyi sakla — ham kareyi değil. Karşılaştırma
         ekrandaki değişimi ölçmeli; ham kareyle karşılaştırsaydık yanıp
         sönen bir preset her karede aynı sıçramayı yeniden üretir,
         sınırlama hiç yakınsamaz ve ekran yarı genlikte sönmeye devam
         ederdi. Bununla ise dizi bir öncekinin üstüne biniyor ve genlik
         gerçekten eşiğe iniyor. */
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fl.prev.tex);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, GW, GH);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    /* Flaş sınırlama hedefleri, İSTENDİĞİNDE kuruluyor.

       Kapalıyken tek bir doku bile ayrılmıyor: 1920x1080'de üç tam boy
       hedef 25 MB eder ve özelliği kullanmayan biri onu ödememeli.

       `lum` kopyaları 32x32: aranan sayı tek bir ortalama, tam boy mipmap
       üretmek kare başına gerçek bir dolgu maliyeti olurdu. İkisi
       değişmeli kullanılıyor — biri bu karenin ortalaması, diğeri bir
       öncekinin. */
    _ensureFlash(W, H) {
      const gl = this.gl;
      if (this.flash && this.flash.w === W && this.flash.h === H) return this.flash;
      if (this.flash) {
        const kill = (t) => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
        kill(this.flash.raw); kill(this.flash.prev);
      }
      /* İkisi de RGB8, geri besleme formatı DEĞİL — ve ALFASIZ.

         `prev` ekrandan `copyTexSubImage2D` ile dolduruluyor. Bağlam
         `alpha: false` ile kuruluyor, yani varsayılan çerçeve tamponunun
         alfa kanalı YOK; kaynakta olmayan bir bileşeni hedefe kopyalamak
         INVALID_OPERATION. Ölçtük: RGBA8 hedefte her karede GL hatası 1282,
         RGB8'de temiz. `raw` da aynı formatta ki ikisi aynı hassasiyette
         karşılaştırılsın. Burada 8 bit yeterli: bunlar geri beslemeye
         girmiyor, doğrudan ekrana gidiyor. */
      const disp = { internal: gl.RGB8, format: gl.RGB, type: gl.UNSIGNED_BYTE };
      this.flash = {
        w: W, h: H,
        raw: this._makeTarget(W, H, disp),
        prev: this._makeTarget(W, H, disp),
      };
      // Boyut değişiminden kalan önceki kare (bkz. _initGL): ikisi de RGB8, doğrudan kopyalanıyor
      if (this._flashCarry) {
        this._carryTarget(this._flashCarry, this.flash.prev);
        this._flashCarry = null;
      }
      /* MIPMAP SÜZME ŞART: ortalama en küçük kademeden okunuyor ve
         `_makeTarget` dokuları düz LINEAR bırakıyor. Öyle kalsalardı
         `textureLod` 0. kademeyi verirdi ve "ortalama" tek bir teksel
         olurdu — sınırlayıcı tamamen yanlış bir sayıya bakardı.

         Zincir burada bir kez üretiliyor ki ilk karede `prev`in mipmapı
         eksik kalmasın; eksik zincirli bir doku her örneklemede tanımsız
         okunuyor. */
      for (const t of [this.flash.raw, this.flash.prev]) {
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      return this.flash;
    }

    // Eski hedefin içeriği yeni boyuttakine, doğrusal süzgeçle; eski hedef silinir
    _carryTarget(src, dst) {
      const gl = this.gl;
      if (!src) return;
      try {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src.fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fb);
        gl.blitFramebuffer(0, 0, src.w, src.h, 0, 0, dst.w, dst.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      } catch (e) { /* biçim uymazsa hedef boş başlar: eski davranış */ }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      gl.deleteTexture(src.tex);
      gl.deleteFramebuffer(src.fb);
    }
    _disposeTargets() {
      const gl = this.gl;
      if (!gl) return;
      const kill = (t) => { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); } };
      if (this.targets) { this.targets.forEach(kill); this.targets = null; }
      // Doku yakalama yuvaları ve arka çizim kopyası boyuta bağlı (#1342)
      if (this._caps) { this._caps.forEach((c) => c && kill(c.held)); this._caps = null; }
      kill(this._backCap);
      this._backCap = null;
      if (this.blur) { this.blur.forEach((b) => { kill(b.out); kill(b.tmp); }); this.blur = null; }
      if (this.flash) {
        kill(this.flash.raw); kill(this.flash.prev);
        this.flash = null;
      }
    }

    // ------------------------------------------------------------- preset
    /* OTOMATİK GEÇİŞ. Kurallar `shared/milkdrop-cycle.js`te ve sınanabilir;
       burada yalnızca listeyi ve saati vermek var.

       Seçim AYARA YAZILMIYOR. Yazsaydı her geçiş bir yapılandırma gönderimi,
       her gönderim de settings.json'ın senkron yeniden yazımı olurdu —
       `.milk` kaynağıyla birlikte, iki saniyede bir. Ayardaki preset
       kullanıcının en son ELLE seçtiği olarak kalıyor; motor o an neyi
       çizdiğini `presetName()` ile söylüyor ve panel onu gösteriyor. */
    /* ÖLÇÜ (#571): vuruş bilgisi yalnız aralık birimi ölçüyken. Tempo
       görselleştiricinin KENDİ sesinden kestiriliyor: Otomatik VJ'ninki
       panelde ve panelin döngüsü görselleştirici onu örtünce duruyor —
       otomatik geçişin motor tarafında olmasının sebebi de buydu
       (shared/milkdrop-cycle.js). Saat motorun adımı: çevrimdışı dışa
       aktarımda ölçüler video zamanında sayılıyor.

       BPM kilidi ve ölçüdeki vuruş sayısı Otomatik VJ'nin ayarından
       (`autovj.bpmLock`, `autovj.beatsPerBar`) — bilerek: uygulamanın tek
       tempo kilidi o, tap tempo da oraya yazıyor. Ekranda iki ayrı BPM
       kilidi olması iki ayrı tempo demek olurdu. */
    _beat(audio, cfg, step) {
      const md = cfg.milkdrop || {};
      const TM = typeof window !== 'undefined' && window.SVTempo;
      if (md.autoNextUnit !== 'bars' || !TM || !TM.Tempo) { this._tempo = null; return null; }
      if (!this._tempo) { this._tempo = new TM.Tempo(); this._tempoT = 0; }
      const tp = this._tempo;
      const av = cfg.autovj || {};
      const bpb = Math.round(Number(av.beatsPerBar));
      tp.beatsPerBar = bpb >= 1 && bpb <= 16 ? bpb : 4;
      const lock = Math.round(Number(av.bpmLock)) || 0;
      if (lock > 0) { if (tp.locked !== lock) tp.setLock(lock); } else if (tp.locked) tp.setLock(0);
      this._tempoT += step;
      tp.update(audio, this._tempoT, step);
      return { bpm: tp.bpm || 0, onBar: tp.onBar(), beatsPerBar: tp.beatsPerBar };
    }

    _autoCycle(cfg, step, audio) {
      const C = typeof window !== 'undefined' && window.SVMilkdropCycle;
      const PR = typeof window !== 'undefined' && window.SVPresets;
      if (!C || !PR || !PR.byKind) return;
      if (!this.cycle) this.cycle = new C.Cycle();
      /* Liste YALNIZ gerektiğinde kuruluyor: `byKind` her çağrıda tüm
         presetleri kopyalayıp süzüyor ve tek bir MilkDrop paketi yüzlerce
         preset getiriyor. Otomatik geçiş kapalıyken — varsayılan bu — her
         kare boşuna yüzlerce öğelik bir dizi kurulurdu. */
      const listOf = () => PR.byKind('milkdrop');
      /* Parça değişti mi (#582) — izlerken de soruluyor: izleyen bir motor
         sonradan lider olunca çoktan geçmiş bir değişimi tetiklemesin. */
      const trackNew = this._trackChanged();
      /* LİDERİ İZLEMEK. Her ekran ayrı sayaç koştursaydı rastgele sırada
         farklı presetler gösterirdi ve panel hangisinin canlı olduğunu
         söyleyemezdi. Seçimi TEK bir motor yapıyor: ilk görselleştirici
         penceresi, o yoksa Spout/Syphon penceresi, o da yoksa panel
         önizlemesi. Seçimi ~30 Hz ölçer mesajıyla ana sürece gidiyor ve
         oradan diğer pencerelere, Spout/Syphon'a ve web çıkışına
         `SVMdFollow` olarak dağılıyor (#585); önizleme her durumda izliyor.
         "Her ekran kendi seçer" açıkken ana süreç dağıtmıyor.

         Mesaj kesilince izleyen kendi sayacına dönüyor ve o ana kadar
         izlediği presetten devam ediyor. Lider kapandığında bu yüzden
         sıçrama yok: yeni lider eskisinin son seçimini, aynı tohumla,
         gösteriyor. Dışa aktarıcıda bu değişken hiç yazılmıyor.

         `base` eşleşmesi şart: elle seçimden hemen sonra yolda eski bir
         mesaj olabilir. Onu izlemek yeni preseti eskisine geri harmanlar,
         bir sonraki mesaj da tekrar yeniye — ekranda iki geçiş üst üste.
         Yalnız AYNI elle seçimin üstünde yapılmış bir seçim izleniyor. */
      /* Kendi preseti olan katman (#909) ortak seçimi izlemez: seçimini aynı kimlikte
         yapmış olsa bile ortak katmanların seçimi ona geçmesin. Kendi geçişi
         (`ownAuto`, #905) açık değilse presetinde durur. Açıksa aşağıdaki yolun aynısı:
         listeyi kendi ayarıyla süzer, ekranlar arasında kendi payını izler. */
      const own = !!(cfg.milkdrop && cfg.milkdrop.independent === true);
      if (own && cfg.milkdrop.ownAuto !== true) {
        this.autoPick = null;
        this._ownFollow = false;
        return;
      }
      this._ownFollow = own;
      const FOLLOW_MS = 1500;
      const msg = typeof window !== 'undefined' && window.SVMdFollow;
      const F = own ? this._layerFollow(msg) : msg;
      if (F && F.base === (this._manualKey || '') && (performance.now() - msg.at) < FOLLOW_MS) {
        this.cycle.reset();
        /* Liderin önceden derlediği sıradakini izleyen de hazırlıyor (#573);
           liste yalnız sıradaki DEĞİŞİNCE aranıyor. */
        if (F.next && F.next !== this._nextSeen && this._compileAsync()) {
          this._nextSeen = F.next;
          const n = listOf().find((x) => x && x.id === F.next);
          if (n) this._prefetch(n);
        }
        if (!F.id) { this.autoPick = null; return; }
        if (this.autoPick && this.autoPick.id === F.id) return;
        const f = listOf().find((x) => x && x.id === F.id);
        /* Sert geçişi önizleme de karışmadan yapıyor: görselleştirici kesip
           önizleme harmanlasaydı ikisi bir saniye boyunca farklı görünürdü. */
        if (f) {
          this.autoPick = {
            // Web çıkışında kaynak listede yok (#574): `_ensurePreset` istiyor
            id: f.id, name: f.name || '', source: f.source || '', lazy: !!f.lazy && !f.source, cut: !!F.cut,
            blend: typeof F.blend === 'number' ? F.blend : null,
            // Liderin tohumu: aynı rand_preset ve aynı geçiş deseni (#585)
            seed: Number.isInteger(F.seed) ? F.seed : null,
          };
        }
        return;
      }
      /* AYNI PENCEREDEKİ ORTAK KATMANLAR tek seçim gösterir: her biri ayrı sayaç koştursaydı
         "ortak" dediğimiz katmanlar farklı presetlere dağılırdı. İlk ortak katman seçiyor,
         yığın ötekilere onu veriyor (`LayerStack._linkShared`). Tohum da aynı. */
      const peer = !own && this.sharedLeader;
      if (peer) {
        this.cycle.reset();
        const a = peer.autoPick;
        if (!a) { this.autoPick = null; return; }
        if (!this.autoPick || this.autoPick.id !== a.id || this.autoPick.seed !== a.seed) this.autoPick = Object.assign({}, a);
        return;
      }
      /* Liste zamanlayıcı ya da sert geçiş açıksa kuruluyor; ikisi de
         kapalıyken her kare yüzlerce öğelik bir dizi kurmanın anlamı yok. */
      const md = this._cycleMd(cfg);
      const o = C.normalize(md);
      const beat = this._beat(audio, cfg, step);
      this._barsOf = o.bars;
      /* HAVUZ (#576): otomatik geçiş yalnız favorilerden ya da bir etiketten
         seçebiliyor. Süzgeç listenin kurulduğu yerde, yani zamanlayıcı, sert
         geçiş, parça değişimi ve önceden derleme aynı havuzu görüyor. Havuz
         boşsa ya da tek presetse döngü bunu kendi nedeniyle söylüyor (EMPTY,
         ALONE). Puanlar ve favoriler sahnenin değil gösterinin (bkz.
         `_cycleMd`). */
      const lib = cfg.milkdropLibrary || {};
      const LB = typeof window !== 'undefined' && window.SVMilkdropLibrary;
      const poolList = () => (LB ? LB.pool(listOf(), md, lib) : listOf());
      const list = o.seconds > 0 || o.bars > 0 || o.hardCut !== 'off' ? poolList() : [];
      const cur = this.autoPick ? this.autoPick.id : ((cfg.milkdrop && cfg.milkdrop.presetId) || '');
      /* Sert geçiş bir ÖNCEKİ karenin bantlarına bakıyor: bu karenin analizi
         preset yüklendikten sonra yapılıyor. MilkDrop'ta da kesim, analizden
         sonraki yüklemede — yani bir kare sonra — ekrana geliyor. */
      let p = this.cycle.step(step, md, list, cur, this._rel, lib.ratings, beat);
      /* PARÇA DEĞİŞİNCE (#582) sıradaki preset. Yalnız LİDER seçiyor —
         izleyenler yukarıda liderin seçimine geçti; her ekran kendi başına
         geçseydi #585'in "her ekranda aynı preset"i bozulurdu. Liste
         zamanlayıcı kapalıyken kurulmamış olabilir; yalnız o an kuruluyor. */
      if (!p && trackNew && o.onTrack) p = this.cycle.onTrack(md, list.length ? list : poolList(), cur, lib.ratings);
      /* SIRADAKİNİ ÖNCEDEN DERLE (#573). Değişime bir saniye kala döngü
         sıradaki seçimi yapıyor ve motor onun shader'larını arka planda
         derliyor; vakti gelince derleme bitmiş oluyor ve değişim — ölçü
         kipinde vuruşun üstünde — beklemeden geliyor. Yalnız sert geçiş
         açıksa kalan süre sıfır sayılıyor: sıradaki hep hazır tutuluyor,
         kesim beklemeden geliyor. */
      if (!p && list.length > 1 && this._compileAsync() && this.cycle.remaining(md) < PREFETCH_S) {
        const u = this.cycle.upcoming(md, list, cur, lib.ratings);
        if (u) this._prefetch(u);
      }
      if (p) {
        this.autoPick = {
          id: p.id, name: p.name || '', source: p.source || '', lazy: !!p.lazy && !p.source, cut: this.cycle.cut,
          blend: this.cycle.blend,
          /* Bu seçimin tohumu (#585). Seçimle birlikte izleyenlere gidiyor;
             döngünün kendi rastgele akışından çekilmiyor, sıra seçimi
             bundan etkilenmesin. */
          seed: (Math.random() * 4294967296) >>> 0,
        };
      }
    }

    /* Bu katmanın izleme mesajındaki payı (#905). Mesajın zamanı ortak: tek mesajda geliyor. */
    _layerFollow(msg) {
      return (msg && msg.layers && this.layerId && msg.layers[this.layerId]) || null;
    }

    /* HAREKETİ AZALT (#581). İşletim sistemi hareketin azaltılmasını
       istediğinde (`prefers-reduced-motion: reduce`; Windows'ta
       Erişilebilirlik › Görsel efektler › Animasyon efektleri kapalı) flaş
       sınırlayıcı açık kalıyor, sesin yükselişinde sert geçiş olmuyor ve
       geçişler uzun sürüyor. `milkdropControl.reduceMotion`:
         'system' — sistemi izle (varsayılan)
         'on'     — sistem istemese de azalt
         'off'    — sistem istese de azaltma (geçersiz kılma)
       'system' dışa aktarımda ve ölçüm betiklerinde (`SVMilkdropSync`)
       uygulanmıyor: bir video, onu üreten makinenin erişilebilirlik ayarına
       bağlı olmamalı. 'on' kullanıcının seçimi, orada da geçerli. */
    _reducedMotion(cfg) {
      const mode = cfg && cfg.milkdropControl && cfg.milkdropControl.reduceMotion;
      if (mode === 'off') return false;
      if (mode === 'on') return true;
      if (typeof window === 'undefined' || window.SVMilkdropSync === true) return false;
      if (this._rmq === undefined) {
        this._rmq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      }
      return !!(this._rmq && this._rmq.matches);
    }

    /* DÖNGÜNÜN GÖRDÜĞÜ AYAR. Kilit ve puanlar sahnenin değil gösterinin:
       `milkdrop` bloğunda değil, yanındaki iki blokta (defaults.js). Kilit
       döngüye `md`nin parçası gibi veriliyor. Hareket azaltılırken (#581)
       sesin yükselişinde kesme yok ve döngü motorun uzun geçişiyle
       planlıyor: presetin ömrü geçişle başlıyor (MilkDrop), ekranda tam
       görünme süresi ayardaki kadar kalsın, `progress` de aynı plana göre
       1'e varsın. Ayarın kendisine yazılmıyor; nesne yalnız gerektiğinde
       kopyalanıyor. */
    _cycleMd(cfg) {
      const ctl = cfg.milkdropControl || {};
      let md = ctl.locked === true ? Object.assign({}, cfg.milkdrop, { locked: true }) : cfg.milkdrop;
      if (this._reduced) md = Object.assign({}, md, { hardCut: 'off', blendTime: BLEND_MAX });
      return md;
    }

    /* ÇALAN PARÇA (#582): yeni bir parça başladı mı. Kimlik başlık, sanatçı
       ve albüm. İlk görülen parça değişim sayılmıyor (uygulama açılırken
       zaten çalan parça); boş durum da — iki parça arasındaki boşluk yeni
       parça değil, ve aynı parça boşluktan sonra sürerse değişim yok.
       Dışa aktarıcıda Şimdi Çalıyor yok: hiç tetiklenmiyor. */
    _trackChanged() {
      const st = typeof window !== 'undefined' && window.SVNowLive && window.SVNowLive.state;
      const key = st && st.has && st.title ? [st.title, st.artist || '', st.album || ''].join('\n') : '';
      if (!key) return false;
      const prev = this._trackKey;
      this._trackKey = key;
      return prev !== undefined && prev !== key;
    }

    /* O an çizilen preset. `id: null` = otomatik geçiş bir şey seçmemiş,
       ayardaki (elle seçilen) preset çiziliyor. `base` hangi elle seçimin
       üstünde olduğumuz — önizleme bununla bayat mesajı ayırt ediyor.
       `bars` ölçü kipinin durumu; panel ölçü sayacını buradan gösteriyor,
       kendi tempo kestiriminden değil — iki ayrı kestirim iki ayrı BPM
       söylerdi. */
    livePreset() {
      const a = this.autoPick;
      const tp = this._tempo;
      return {
        id: a ? a.id : null, name: a ? (a.name || '') : null, base: this._manualKey || '',
        cut: !!(a && a.cut),
        blend: a && typeof a.blend === 'number' ? a.blend : null,
        seed: a && Number.isInteger(a.seed) ? a.seed : null,
        // Önceden derlenen sıradaki (#573): izleyenler de onu hazırlıyor
        next: this._pending && this._pending.early ? this._pending.id : null,
        /* Bu seçimin geçişinin başladığı an (#812, duvar saati ms). İzleyen
           geç başladıysa geçişini buna göre öne alıyor. Seçim değişti ama
           geçiş henüz başlamadıysa (derleniyor) null. */
        startedAt: a && this._blendStart && this._blendStart.id === a.id ? this._blendStart.at : null,
        bars: tp && this.cycle ? {
          bpm: Math.round(tp.bpm || 0), count: this.cycle.barCount, of: this._barsOf || 0,
          noTempo: this.cycle.reason === 'NOTEMPO',
        } : null,
      };
    }

    /* GEÇİŞİ LİDERE HİZALAMA (#812). İzleyen pencere ya da yedek makine
       değişimi liderden geç alır (ağ, derleme); geçişi kendi başladığı
       andan saysa lider bittiğinde o hâlâ yarıdadır ve iki ekran aynı anda
       farklı karışım gösterir. Lider geçişin başladığı anı (`startedAt`,
       yedekte birincilin saatinden yerel saate çevrilmiş) yolluyor; burada
       ilerleme yalnız İLERİ alınıyor — geri sarmak görüntüyü zıplatırdı.
       Bir geçişte bir kez: sonraki kareler kendi saatiyle ilerliyor.
       Lider kendine mesaj almadığı için onda hiçbir şey değişmiyor. */
    _alignBlend(now) {
      const b = this._blendStart;
      if (!b || b.aligned || !b.id) return false;
      const msg = typeof window !== 'undefined' && window.SVMdFollow;
      const F = this._ownFollow ? this._layerFollow(msg) : msg;
      if (!F || F.id !== b.id || !Number.isFinite(F.startedAt)) return false;
      b.aligned = true;
      const dur = Math.max(1e-3, this.blendDur);
      // Saat farkı ölçülemediyse (gelecekte bir an) ya da çok eskiyse dokunulmuyor
      const lag = (now - F.startedAt) / 1000;
      if (!(lag > 0) || lag > dur + 5) return false;
      const want = Math.min(0.999, lag / dur);
      if (want <= this.blendProg) return false;
      this.blendProg = want;
      return true;
    }

    _ensurePreset(cfg) {
      const c = cfg.milkdrop || {};
      /* ELLE SEÇİM OTOMATİĞİ EZER. Kullanıcı listeden bir preset seçtiğinde
         ayardaki kimlik değişiyor; o an otomatik seçim bırakılıyor ve sayaç
         sıfırlanıyor, yoksa seçtiği preset bir sonraki tik'e kadar bile
         durmayabilirdi.
         Anahtar uzunluğa ek olarak kaynağın özetini de taşır: aynı
         uzunlukta yeni bir metin (MCP kaydı) ekranda yenilensin. Tohum
         hâlâ kimlik ve uzunluktan gelir; özet değişince rastgelelik
         sıçramasın. */
      const MD = window.SVMilkdrop;
      const tagOf = (slot, text) => {
        const t = text || '';
        const srcKey = slot + 'Src';
        const tagKey = slot + 'Tag';
        if (this[srcKey] === t) return this[tagKey];
        this[srcKey] = t;
        this[tagKey] = (MD && MD.sourceTag) ? MD.sourceTag(t) : String(t.length);
        return this[tagKey];
      };
      const man = (c.presetId || '') + '|' + (c.source || '').length;
      if (man !== this._manualKey) {
        this._manualKey = man;
        this.autoPick = null;
        if (this.cycle) this.cycle.reset();
      }
      const a = this.autoPick;
      /* KAYNAĞI YOLDA OLAN SEÇİM (#574, web çıkışı): liste MilkDrop
         presetlerini kaynaksız taşıyor; kaynak kimlikle isteniyor ve gelene
         kadar ekrandaki preset (ve süren geçiş) çizilmeye devam ediyor. */
      if (a && a.lazy) {
        const s = this._lazySource(a.id);
        if (s === null) return;
        // Alınamadı (silinmiş, sunucu yok): varsayılana düşmek yerine seçim bırakılıyor
        if (!s) { this.autoPick = null; return; }
        a.source = s;
        a.lazy = false;
      }
      const baseKey = a
        ? (a.id + '|' + (a.source || '').length + '#' + tagOf('a', a.source))
        : (man + '#' + tagOf('m', c.source));
      /* MILKDROP 3 ÇİFT PRESETİ (.milk2, #567): iki aşamada yükleniyor.
         1. aşama birinci preseti sert geçişle kuruyor; 2. aşama ikinciye
         GEÇİŞ başlatıyor ve geçiş dosyanın söylediği yerde donduruluyor.
         Böylece iki presetin derlenmesi, iki saat ve düğüm başına karışım
         olağan geçişin aynı yolundan geçiyor. İkinci aşama birincinin
         shader'ları hazır olunca (bir sonraki kare) başlıyor. */
      const rawSrc = (a ? a.source : c.source) || defaultSource();
      const dbl = MD && MD.parseMilk2 ? MD.parseMilk2(rawSrc) : null;
      if (dbl) {
        const d = this._double;
        if (!d || d.key !== baseKey) this._double = { key: baseKey, stage: 1, info: dbl };
        else if (d.stage === 1 && this.presetKey === baseKey + '#1' && this.preset && !this._pending) d.stage = 2;
      } else {
        this._double = null;
      }
      const stage = dbl ? this._double.stage : 0;
      const key = stage === 1 ? baseKey + '#1' : baseKey;
      if (key === this.presetKey && this.preset) {
        /* Derlenirken seçim geri alındıysa yarım iş atılıyor (#573). Önceden
           derlenen SIRADAKİ ise kalıyor: o, değişimi bekliyor. */
        if (this._pending && !this._pending.early) { this._dropJob(this._pending.job); this._pending = null; }
        return;
      }
      /* GECIS yalnız GERCEK bir degisimde baslıyor: ilk yuklemede onceki
         preset diye bir sey yok.

         Onceki preset ve onun DERLENMIS shader'ları eski yuvaya taşınıyor;
         eski programlar geçiş boyunca yaşıyor ve ancak `_dropOld` onları
         siliyor. Taşıma yeni preset kurulmadan ONCE olmalı — sonra
         olsaydı eski preset kaybolurdu.

         YENI YUVA HEMEN BOSALTILIYOR ve bu şart: iki alan AYNI nesneyi
         gösteriyor, `_buildPresetShaders` ise ilk iş olarak
         `_releasePresetProgs()` çağırıp `this.warpPreset.prog`u siliyor.
         Boşaltmasaydık geçişin ta başında eski presetin programları
         silinirdi; `useProgram` silinmiş bir programda INVALID_OPERATION
         verip HİÇBİR ŞEY bağlamıyor, yani eski presetin çizimi o an
         bağlı olan başka bir programla yapılırdı. Ekranda eski presetin
         rengi yine görünürdü — ama shader'ından değil, geri besleme
         tamponunda kalan izden. */
      /* Sert geçiş karışmaz: MilkDrop onu `LoadRandomPreset(0.0f)` ile
         yüklüyor (milkdropfs.cpp:891). Elle "şimdi kes" de (#570): panel
         yeni seçimin kimliğini `milkdropControl.cutTo`ya yazıyor. */
      const cutTo = cfg.milkdropControl && cfg.milkdropControl.cutTo;
      /* Hareketi azaltan bir izleyici (#581; ör. başka makinedeki web
         çıkışı) liderin sert geçişini de karıştırarak gösteriyor. */
      const cutNow = a ? (a.cut && !this._reduced) : (!!cutTo && cutTo === c.presetId);
      /* Ölçü kipinde döngü süreyi tam vuruşa yuvarlıyor (#571); o seçimde
         ayardaki süre değil o kullanılıyor. */
      const want = a && typeof a.blend === 'number' ? a.blend : +c.blendTime || 0;
      /* Hareket azaltılırken (#581) geçiş UZUN: motorun sınırı. Elle
         "şimdi kes" açık bir komut, o kalıyor; kendiliğinden sert geçiş
         döngüde zaten kapalı. */
      const bt = stage === 1 ? 0 : stage === 2 ? 1
        : cutNow ? 0 : (this._reduced ? BLEND_MAX : Math.max(0, Math.min(BLEND_MAX, want)));
      /* Değişimin tohumu (#585): otomatik seçimde seçenin (lider pencere ya
         da izlenen) verdiği, elle seçimde seçimin kendisinden. */
      const seedIdent = a ? (a.id + '|' + (a.source || '').length) : ((c.presetId || '') + '|' + (c.source || '').length);
      const seed = a && Number.isInteger(a.seed) ? a.seed >>> 0 : hashSeed(stage === 1 ? seedIdent + '#1' : seedIdent);
      const src = stage ? this._double.info.presets[stage - 1] : rawSrc;
      /* YENİ PRESET HAZIR OLANA KADAR ESKİSİ SÜRÜYOR (#573).

         Derleme arka planda başlatılıyor ve bu kare bitiyor: ekranda
         çalışan preset (ve varsa süren geçiş) çizilmeye devam ediyor.
         Değişim — geçişin başlaması dahil — ancak iki aşamanın programı
         da hazır olduğunda yapılıyor; yani geçiş yarım derlenmiş bir
         presetle değil, hazır bir presetle başlıyor. Bekleme birkaç kare.

         SENKRON KALAN DURUMLAR: ilk yükleme (gösterilecek başka bir şey
         yok, beklemek boş bir ekran demek), uzantının olmadığı sürücüler
         ve çevrimdışı işler (`SVMilkdropSync`): dışa aktarımda bir presetin
         hangi karede göründüğü derlemenin hızına kalamaz, aynı iş aynı
         videoyu vermeli; ölçüm betikleri de önceki koşularla
         karşılaştırılabilir kalmalı. */
      let job = null;
      if (this._compileAsync()) {
        const P = this._pending;
        if (!P || P.key !== key) {
          if (P) this._dropJob(P.job);
          this._pending = { key, job: this._beginStages(src) };
          return;
        }
        /* Önceden derlenmiş sıradaki artık bir değişimin işi: bir sonraki
           önceden derleme onu atmamalı. */
        P.early = false;
        if (!this._stagesReady(P.job)) return;
        job = P.job;
        this._pending = null;
      }
      this._dropOld();
      this._embSwitch(baseKey, rawSrc, bt);
      if (this.presetKey && this.preset && bt > 0) {
        this.oldPreset = this.preset;
        this.oldWarpPreset = this.warpPreset;
        this.oldCompPreset = this.compPreset;
        this.warpPreset = null;
        this.compPreset = null;
        this.oldRandPreset = this.randPreset;
        this.oldTime = this.time;
        this.oldPresetTime = this.presetTime;
        this.blendProg = 0;
        this.blendDur = bt;
        this.blendDirty = true;
        // Geçiş deseni aynı tohumun ayrı bir akışından
        this._blendSeed = (seed ^ 0x85ebca6b) >>> 0;
        /* Geçişin başladığı an (#812): lider bunu izleyenlere duyurur,
           izleyen (öteki pencere ya da yedek makine) geç başladıysa
           ilerlemesini o ana göre öne alır. */
        this._blendStart = { id: a ? a.id : '', at: Date.now(), aligned: false };
      } else {
        this._blendStart = null;
      }
      /* Çift presetin ikinci aşaması: geçiş hiç bitmiyor, karışım dosyanın
         noktasında duruyor ve desen dosyadan. Başka bir preset gelince
         (stage 0) ikisi de kalkıyor. */
      if (stage === 2 && this.oldPreset) {
        this.blendFrozen = this._double.info.progress;
        this.blendProg = this.blendFrozen;
        this._blendForced = this._double.info;
        this.blendDirty = true;
      } else if (stage !== 2) {
        this.blendFrozen = null;
        this._blendForced = null;
      }
      this.presetKey = key;
      const M = window.SVMilkdrop;
      if (!M) { this.error = 'motor yok'; this.preset = null; this._dropJob(job); return; }
      /* Kaynak saklanıyor: bağlam kaybından sonra (#572) shader'lar ondan
         yeniden derleniyor, preset nesnesine dokunmadan. */
      this._presetSrc = src;
      /* Dosya uyum anahtarına göre okunuyor (#580): açıkken MilkDrop'un
         okuyuşuyla (`readMilk`), kapalıyken eski ayrıştırıcıyla. Varsayılana
         bırakılmıyor — Preset'in varsayılanı açık. */
      this.preset = new M.Preset(src, { seed: 1234, accurate: this._wantAcc !== false, format: this._wantFmt });
      this.error = this.preset.errors.join(' | ');
      this.frameNo = 0;
      this.presetTime = 0;
      /* MilkDrop'ta rand_preset float4: preset basina sabit DORT rastgele
         sayi. Uc tutmak `rand_preset.w` okuyan presetlerde derlemeyi
         dusuruyordu ("vector field selection out of range"). Sayılar
         değişimin tohumundan: aynı seçim her ekranda aynı dört sayı. */
      const R = seededRandom(seed);
      this.randPreset = [R(), R(), R(), R()];
      this._buildPresetShaders(src, job);
    }

    /* Arka planda derleme yalnız: uzantı var, ekranda sürdürülecek bir
       preset var ve iş çevrimdışı değil (bkz. `_ensurePreset`). */
    _compileAsync() {
      if (!this._parallel || !this.gl || !this.preset || !this.presetKey) return false;
      return !(typeof window !== 'undefined' && window.SVMilkdropSync === true);
    }

    /* Sıradaki presetin derlemesini ÖNCEDEN başlatır (#573). Süren bir
       değişimin derlemesine dokunulmuyor; ekrandaki presete de. Değişim
       gelince `_ensurePreset` bu işi hazır bulup kullanıyor, başka bir
       preset gelirse iş atılıyor. */
    /* KAYNAK GEREKTİĞİNDE (#574). Web çıkışında MilkDrop presetleri listede
       kaynaksız (yayın sunucusu `publicPresets`): 10.347 presetlik bir
       kütüphane her istemciye her değişimde 116 MB gidiyordu. Kaynak
       kimliğiyle isteniyor ve gelince listedeki kayda yazılıyor — bir daha
       istenmiyor. Dönüş: kaynak; istek yoldaysa null; alınamadıysa ''. */
    _lazySource(id) {
      const S = typeof window !== 'undefined' && window.SVPresets;
      const p = S && typeof S.get === 'function' ? S.get(id) : null;
      if (p && typeof p.source === 'string' && p.source) return p.source;
      const api = typeof window !== 'undefined' && window.api;
      if (!api || typeof api.milkdropPresetSource !== 'function') {
        /* Kaynaksız preset ama isteyecek köprü yok. Bugün yalnız web çıkışı
           kaynaksız liste alıyor; bir gün başka bir sayfa alırsa seçim
           sessizce bırakılmasın, konsolda bir kez görünsün. */
        if (!this._srcWarned) {
          this._srcWarned = true;
          if (typeof console !== 'undefined' && console.warn) console.warn('[milkdrop] kaynaksız preset, kaynak köprüsü yok: ' + id);
        }
        return '';
      }
      /* Metin listeye YAZILMIYOR: Otomatik VJ saatlerce dönünce bütün
         kütüphane yeniden belleğe dolardı (#906). Önbellekte son birkaç
         metin; anahtarda değişim zamanı var, kaydedilen preset yeniden
         isteniyor. */
      const box = this._srcReq || (this._srcReq = new Map());
      const key = id + '@' + ((p && p.updatedAt) || 0);
      const r = box.get(key);
      if (r) return r.done ? r.source : null;
      const rec = { done: false, source: '' };
      box.set(key, rec);
      if (box.size > 6) box.delete(box.keys().next().value);
      Promise.resolve(api.milkdropPresetSource(id)).then((s) => {
        rec.done = true;
        rec.source = typeof s === 'string' ? s : '';
      }, () => { rec.done = true; });
      return null;
    }

    _prefetch(p) {
      /* Web çıkışında kaynak listede yok (#574): önceden derlemenin ilk işi
         kaynağı istemek; derleme kaynak gelince bir sonraki fırsatta. */
      if (p.lazy && !p.source) {
        const s = this._lazySource(p.id);
        if (s === null) return;
        p = Object.assign({}, p, { source: s });
      }
      const text = p.source || '';
      let tag = this._preTag;
      if (this._preSrc !== text) {
        const MD = window.SVMilkdrop;
        this._preSrc = text;
        tag = this._preTag = (MD && MD.sourceTag) ? MD.sourceTag(text) : String(text.length);
      }
      const key = p.id + '|' + text.length + '#' + tag;
      if (key === this.presetKey) return;
      const P = this._pending;
      if (P && (!P.early || P.key === key)) return;
      if (P) this._dropJob(P.job);
      this._pending = { key, id: p.id, early: true, job: this._beginStages(p.source || '') };
    }

    /* Geçişi bitirir ve eski presetin programlarını serbest bırakır.
       Programlar burada siliniyor, `_buildPresetShaders`ta değil: orası
       yalnız YENİ yuvaya bakıyor ve eski yuva geçiş boyunca çiziliyor. */
    /* Uyum anahtarı dosyanın hangi kuralla OKUNDUĞUNU da seçiyor (#580):
       açıkken MilkDrop'un okuyuşu, kapalıyken eski ayrıştırıcı. Okuyuş
       preset kurulurken yapılıyor (`readAcc`). Anahtar çevrildiğinde iki
       okuyuş bu dosyada ayrışıyorsa preset yeniden kuruluyor — denklem
       durumu baştan başlıyor, sürüyorsa geçiş bırakılıyor ve aşamalar da
       yeniden kuruluyor; ayrışmıyorsa yalnız işareti güncelleniyor. Önceden
       kurulmuş bir preset de burada yakalanıyor. Dönüş: yeniden kuruldu mu. */
    /* BİÇİM (#567) de burada: MilkDrop 2 / 3 ayarı değişip bu presetin
       okunduğu kural (yuva ve q sayısı) değişiyorsa preset yeniden
       kuruluyor; değişmiyorsa (Otomatikte MD2 sayılan bir preset MD2
       ayarına geçince) yerinde kalıyor. */
    _syncReading() {
      const wantAcc = this._wantAcc !== false;
      if (!this._presetSrc || !this.preset) return false;
      const M = window.SVMilkdrop;
      const fmt = this._wantFmt || 'auto';
      // Her karede çağrılıyor: ayar ve okuyuş aynıysa metin taranmıyor
      if (this.preset.readAcc === wantAcc && this.preset.format === fmt) return false;
      const fmtMoved = !!M.isMd3 && M.isMd3(fmt, this._presetSrc) !== !!this.preset.md3;
      if (this.preset.readAcc === wantAcc && !fmtMoved) { this.preset.format = fmt; return false; }
      if (fmtMoved || (this.preset.readAcc !== wantAcc && M.readingsDiffer && M.readingsDiffer(this._presetSrc))) {
        this._dropOld();
        this.preset = new M.Preset(this._presetSrc, { seed: 1234, accurate: wantAcc, format: fmt });
        this.error = this.preset.errors.join(' | ');
        this._stagesAcc = null;
        return true;
      }
      this.preset.readAcc = wantAcc;
      return false;
    }

    _dropOld() {
      const gl = this.gl;
      if (gl) {
        if (this.oldWarpPreset && this.oldWarpPreset.prog) gl.deleteProgram(this.oldWarpPreset.prog);
        if (this.oldCompPreset && this.oldCompPreset.prog) gl.deleteProgram(this.oldCompPreset.prog);
      }
      this.oldPreset = null;
      this.oldWarpPreset = null;
      this.oldCompPreset = null;
      this.oldRandPreset = null;
      this.blendProg = 0;
    }

    /* Presetin warp/comp shader'larını çevirip derler.

       Derlenmeyen bir aşama SABİT YOLA düşüyor, preset tümden reddedilmiyor:
       comp'u derlenmeyen bir preset warp'ıyla hâlâ doğru akıyor. Sebep
       `shaderNote`ta duruyor, çünkü sessizce sabit yola düşmek "çalışıyor"
       görünüp bambaşka bir görüntü vermek demek. */
    _buildPresetShaders(src, job) {
      const gl = this.gl;
      const T = window.SVMilkdropShader;
      this._releasePresetProgs();
      this.warpPreset = null;
      this.compPreset = null;
      this.shaderNote = '';
      this._shadersLost = false;
      // Aşamaları seçen kural uyum anahtarına bağlı (#580): değişince yeniden kurulur
      this._stagesAcc = job ? job.acc : this._wantAcc !== false;
      if (!gl || !T || !this.preset) { this._dropJob(job); return; }
      /* Arka planda hazırlanmış iş varsa o, yoksa şimdi başlatılıp hemen
         bitiriliyor — eski senkron yol, aynı adımlarla. */
      const j = job || this._beginStages(src);
      this._stagesAcc = j.acc;
      const notes = [];
      this.warpPreset = this._finishStage(j.warp, notes);
      this.compPreset = this._finishStage(j.comp, notes);
      this.shaderNote = notes.join(' | ');
    }

    /* İki aşamayı ÇEVİRİR ve derlemelerini BAŞLATIR, sonucu beklemez.
       Çeviri hatası derlemeye hiç gitmiyor; notu aşamada taşınıyor ki
       `shaderNote` eskisiyle aynı sırada kurulsun (önce warp, sonra comp). */
    _beginStages(src) {
      const T = window.SVMilkdropShader;
      const M = window.SVMilkdrop;
      /* Uyum açıkken aşamayı MilkDrop'un kuralı seçiyor: SÜRÜM, metin değil
         (shared/milkdrop.js `stagePlan`, #580). Sürümü 0 olan aşamanın
         metni okunmuyor; sürümü olup metni olmayan aşamaya MilkDrop'un
         yüklemede yazdığı, dosyadaki değerleri gömülü shader veriliyor.
         Kapalıyken eski kural: metin varsa shader. `acc` işte taşınıyor ki
         anahtar değişince aşamalar yeniden kurulsun. */
      const acc = this._wantAcc !== false;
      const job = { warp: null, comp: null, acc };
      if (!this.gl || !T || !M) return job;
      // Aşamalar da presetin okunduğu kuralla okunuyor (#580)
      const parsed = M.readMilk ? M.readMilk(src, acc) : M.parseMilk(src);
      let fl = parsed;
      if (acc && M.stagePlan) {
        const plan = M.stagePlan(parsed);
        const text = (stage, own) => (plan[stage] === 'shader' ? own
          : plan[stage] === 'generated' ? (stage === 'warp' ? M.genWarpText(parsed.params) : M.genCompText(parsed.params))
            : '');
        fl = { warpShader: text('warp', parsed.warpShader), compShader: text('comp', parsed.compShader) };
      }
      const begin = (text, stage) => {
        if (!text || !text.trim()) return null;
        let r;
        try { r = T.translate(text, { stage, acc }); } catch (e) { return { note: stage + ': çeviri hatası' }; }
        if (r.empty) return null;
        if (r.hard.length) return { note: stage + ': ' + r.hard.join(', ') };
        return { stage, text, r, h: this._linkBegin(stage === 'warp' ? MESH_VERT : COMP_MESH_VERT, r.glsl) };
      };
      job.warp = begin(fl.warpShader, 'warp');
      job.comp = begin(fl.compShader, 'comp');
      return job;
    }

    _stagesReady(job) {
      const ok = (st) => !st || !st.h || this._linkReady(st.h);
      return ok(job.warp) && ok(job.comp);
    }

    /* Derlemenin sonucunu alır. Derlenmeyen aşama SABİT YOLA düşüyor,
       preset tümden reddedilmiyor (bkz. `_buildPresetShaders`). */
    _finishStage(st, notes) {
      if (!st) return null;
      if (st.note) { notes.push(st.note); return null; }
      const lk = this._linkEnd(st.h);
      st.h = null;
      if (!lk.ok) { notes.push(st.stage + ': derlenmedi'); return null; }
      const r = st.r;
      // Presetin KENDİ metni, çevrilmiş GLSL değil (bkz. BLUR_REF)
      const text = st.text;
      if (r.soft.length) notes.push(st.stage + ': ' + r.soft.length + ' doku yaklaşık');
      const plan = this._assignUnits(r.samplerPlan);
      return {
        prog: lk.prog,
        locs: this._presetLocs(lk.prog, plan, r.rotUniforms, r.texSizeNames),
        plan,
        rot: r.rotUniforms || [],
        blurLevel: blurLevelOf(text),
        // MilkDrop 3'ün tayf dokusunu okuyor mu (#1342): doku yalnız o zaman güncelleniyor
        usesFft: plan.some((p) => p.canon === 'sampler_fft'),
        // BeatDrop'un dalga dokusu (`get_wave*`), aynı kural
        usesWave: plan.some((p) => p.canon === 'sampler_wave'),
      };
    }

    /* Kullanılmayacak bir işin programlarını siler: derleme sürerken seçim
       değişti, geri alındı ya da örnek atıldı. */
    _dropJob(job) {
      const gl = this.gl;
      if (!job || !gl) return;
      for (const st of [job.warp, job.comp]) {
        if (!st || !st.h) continue;
        gl.deleteShader(st.h.vs);
        gl.deleteShader(st.h.fs);
        gl.deleteProgram(st.h.p);
        st.h = null;
      }
    }

    /* GEÇİŞİN KOSİNÜS EĞRİSİ (MilkDrop: CosineInterp).

       Doğrusal bir ilerleme geçişin başında ve sonunda bir sıçrama
       bırakıyor; kosinüs eğrisi iki uçta da türevi sıfırlıyor, yani geçiş
       başlarken ve biterken yumuşuyor.

       ÜÇ AYRI EĞRİ var ve karıştırılmamaları gerekiyor: sayısal
       değişkenler bu eğriyi, ağın UV/alfa karışımı HAM ilerlemeyi, şekil
       ve dalgaların alfa çarpanı da yine ham ilerlemeyi kullanıyor.
       MilkDrop'ta da böyle. */
    _cosMix() {
      return 0.5 - 0.5 * Math.cos(Math.PI * this.blendProg);
    }

    /* Piksel hareketini ETKİLEMEYEN kare değişkenlerini karıştırır ve
       yeni presetin havuzuna yazar. MilkDrop birebir bunu yapıyor; havuza
       yazmak güvenli, çünkü her kare başında yerleşik adlar dosyadaki
       değerlerine geri dönüyor.

       Mantıksal olanlar karışmıyor, ATLIYOR. Atlama noktası normalde
       0,5 ama yalnız BİR TARAFIN birleştirme shader'ı varsa kayıyor:
       shader'ı olan taraf o mantıksal etkileri zaten kendi içinde
       uyguluyor, o yüzden sabit yolun anahtarları geçişin tamamı boyunca
       diğer tarafta kalmalı. */
    _blendScalars() {
      const P = this.preset, O = this.oldPreset;
      if (!P || !O) return;
      const mix = this._cosMix();
      const inv = 1 - mix;
      for (const k of BLEND_LERP) P.set(k, mix * P.get(k) + inv * O.get(k));
      if (mix < this._snapPoint()) for (const k of BLEND_SNAP) P.set(k, O.get(k));
    }

    /* Mantıksal değişkenlerin geçişte atladığı nokta (milkdropfs.cpp
       667-721, `m_fSnapPoint`): normalde 0,5; yalnız bir tarafın
       birleştirme shader'ı varsa -0,01 ya da 1,01 — shader'ı olan taraf o
       etkileri kendi içinde uyguluyor. */
    _snapPoint() {
      const newComp = !!this.compPreset;
      const oldComp = !!this.oldCompPreset;
      if (oldComp && !newComp) return -0.01;
      if (!oldComp && newComp) return 1.01;
      return 0.5;
    }

    /* SABİT BİRLEŞTİRMENİN GİRDİLERİ, MilkDrop 2'nin kuralıyla (#580;
       milkdropfs.cpp:3885-4010, BeatDrop 4064-4175 aynı):
       - gama ve yankı yakınlaşması dosyada yoksa MilkDrop'un varsayılanı
         2,0 (CState::Default); bizde 1'e düşüyordu, yani gamasız bir
         preset yarı parlaklıkta çıkıyordu (varsayılan artık kare başı
         tabanında, shared/milkdrop.js MD2_PF_DEFAULTS);
       - yön `(int)echo_orient % 4` (shared/milkdrop.js `echoFlipBits`);
       - gama ham dönüyor: görüntüyü üst üste toplayarak çizen geçişler ve
         yankıyla birlikte 1'in altında uygulanmaması köşe ağırlıklarında
         (shared/milkdrop.js `fixedCompWeights`);
       - GEÇİŞTE iki tarafta da yankı varsa (saydamlık 0,01'in üstünde) ve
         yönleri farklıysa, yankı atlama noktasına kadar ESKİ yönle
         sönüyor, sonra yeni yönle yeniden beliriyor — yön bir anda
         dönmüyor. Karşılaştırılan DOSYADAKİ değerler; MilkDrop da onlara
         bakıyor, denklemlerin yazdığına değil. Yeni tarafın saydamlığı
         geçiş boyunca KARIŞAN dosya değeri (`m_fVideoEchoAlpha.eval`),
         eski tarafınki geçiş başındaki değer: yeni presette yankı kapalı
         olsa da karışan değer 0,01'i aşıyor ve eski yankı yine sönerek
         gidiyor (#580'in ilk hâlinde yeni presetin ham değerine
         bakılıyordu ve yankı bir anda dönüyordu). */
    _fixedCompInputs(Pp) {
      const M = window.SVMilkdrop;
      /* Gama ve yakınlaşma havuzdan: dosyanın yazmadığı adda MilkDrop'un
         varsayılanı kare başında zaten orada (shared/milkdrop.js
         MD2_PF_DEFAULTS), geçişte karışan da o değer. */
      let alpha = Pp.get('echo_alpha') || 0;
      const zoom = Pp.get('echo_zoom');
      let orient = M.echoFlipBits(Pp.get('echo_orient'));
      const O = this.oldPreset;
      if (O && this.blendProg < 1) {
        const na = this._fileVal('fvideoechoalpha', 0);
        const oa = this._fileOf(O, 'fvideoechoalpha', 0);
        const no = Math.trunc(this._fileOf(Pp, 'nvideoechoorientation', 0));
        const oo = Math.trunc(this._fileOf(O, 'nvideoechoorientation', 0));
        if (na > 0.01 && oa > 0.01 && no !== oo) {
          const ci = this._cosMix();
          if (this.blendProg < this._snapPoint()) {
            // Eski yön dosyadaki tam sayı, `% 4` görmeden
            orient = (oo % 2 !== 0 ? 1 : 0) | (oo >= 2 ? 2 : 0);
            alpha *= 1 - 2 * ci;
          } else {
            alpha *= 2 * ci - 1;
          }
        }
      }
      return { alpha, zoom, orient, gamma: Pp.get('gamma') };
    }

    /* DOSYADAN OKUNAN, KARE DEĞİŞKENİ OLMAYAN ayarlar — `fShader`,
       `fWaveScale`, `fWaveSmoothing`, `fModWaveAlphaStart/End`,
       `fWarpScale`, `fWarpAnimSpeed`, `bModWaveAlphaByVolume`. MilkDrop
       bunları denklemlere açmıyor: kodun aynı adla yazdığı değer bir
       kullanıcı değişkeni olarak kalıyor. `key` dosyanın küçük harfli
       anahtarı; yazılmamışsa `dflt`, yani MilkDrop'un varsayılanı. 0 da
       bir değer: burada `|| 1` yok.

       `_fileOf` tek presetinkini veriyor. `_fileVal` geçişte eski ve yeni
       presetin değeri arasında DOĞRUSAL, ham ilerlemeyle karışanı —
       MilkDrop'un karışabilen sayıları böyle (`CBlendableFloat::eval`,
       state.cpp:1933-1953), kosinüs eğrisi yok. Karışmayanlar
       (`fWarpAnimSpeed`, mantıksal ayarlar) geçişin başından yeni
       presetin: MilkDrop onları anında değiştiriyor (state.cpp
       StartBlendFrom). */
    _fileOf(P, key, dflt) {
      const v = P && P.file && P.file.params ? P.file.params[key] : undefined;
      return typeof v === 'number' && isFinite(v) ? v : dflt;
    }

    _fileVal(key, dflt) {
      const cur = this._fileOf(this.preset, key, dflt);
      const O = this.oldPreset;
      if (!O || !(this.blendProg < 1)) return cur;
      const p = Math.max(0, Math.min(1, this.blendProg));
      return this._fileOf(O, key, dflt) * (1 - p) + cur * p;
    }

    /* MilkDrop'un dönme matrisleri: rot_s/d/f/vf/uf/rand 1..4.

       MilkDrop bunları `float4x3` veriyor — üç satır bir dönme matrisi,
       dördüncü satır rastgele bir öteleme. Presetler neredeyse yalnız
       satır olarak okuyor (`rot_d1[1].x`), yani yumuşak değişen bir
       rastgele sayı kaynağı olarak kullanıyorlar.

       Sınıf adı DÖNME HIZINI söylüyor: s sabit, d yavaş sürükleniyor,
       f/vf/uf gittikçe hızlanıyor, rand her karede yeniden rastgele.
       Hızlar MilkDrop kaynağından ölçülmedi, sınıf adının anlattığı
       büyüklük sırasına göre seçildi — bu yüzden çeviri bunu `soft` notu
       olarak bildiriyor.

       Tohum PRESET BAŞINA sabit: aynı preset her açılışta aynı matrisleri
       görsün diye. Kare başına yeniden rastgeleleyen tek sınıf `rand`. */
    _rotRows(name) {
      if (!this._rotBuf) this._rotBuf = new Map();
      let buf = this._rotBuf.get(name);
      if (!buf) { buf = new Float32Array(12); this._rotBuf.set(name, buf); }

      const cls = /^rot_([a-z]+)[1-4]$/.exec(name);
      const kind = cls ? cls[1] : 'd';
      const SPEED = { s: 0, d: 0.07, f: 0.4, vf: 1.1, uf: 2.7, rand: 0 };
      const speed = SPEED[kind] !== undefined ? SPEED[kind] : 0.07;

      /* Ad + preset tohumundan türeyen sabit bir başlangıç açısı üçlüsü.
         Rastgeleliğin ADA bağlı olması gerekiyor: rot_d1 ile rot_d2 aynı
         değerleri verirse presetin iki ayrı rastgele kaynağı tek kaynağa
         düşer ve desen tekrar eder. */
      let h = (this.randPreset && this.randPreset[0] ? this.randPreset[0] * 4096 : 1) | 0;
      for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
      const frac = (x) => x - Math.floor(x);
      const seed = (k) => frac(Math.abs(Math.sin(h * 0.0001 + k * 12.9898)) * 43758.5453);

      const t = kind === 'rand' ? Math.random() * 1000 : this.time * speed;
      const ax = seed(1) * 6.2831853 + t;
      const ay = seed(2) * 6.2831853 + t * 0.83;
      const az = seed(3) * 6.2831853 + t * 1.17;

      const cx = Math.cos(ax), sx = Math.sin(ax);
      const cy = Math.cos(ay), sy = Math.sin(ay);
      const cz = Math.cos(az), sz = Math.sin(az);
      // Z * Y * X sırasıyla birleşik dönme; satır satır yazılıyor.
      buf[0] = cy * cz;
      buf[1] = cz * sx * sy - cx * sz;
      buf[2] = cx * cz * sy + sx * sz;
      buf[3] = cy * sz;
      buf[4] = cx * cz + sx * sy * sz;
      buf[5] = -cz * sx + cx * sy * sz;
      buf[6] = -sy;
      buf[7] = cy * sx;
      buf[8] = cx * cy;
      // Dördüncü satır: MilkDrop'ta öteleme, presetler rastgele sayı diye okuyor.
      buf[9] = seed(4);
      buf[10] = seed(5);
      buf[11] = seed(6);
      return buf;
    }

    /* Plandaki her yazıma bir doku birimi verir.

       Türevler 10'dan başlıyor. Birim biterse KANONİK birime düşülüyor —
       yani eski davranış: doku doğru, süzme yaklaşık. Bağlanmamış bırakmak
       olmaz: bağlanmamış bir sampler 0. birimi (`sampler_main`) okur,
       derlenir, makul bir şey çizer ve hata vermez. */
    _assignUnits(plan) {
      const canonUnit = {};
      for (const s of SAMPLER_UNITS) canonUnit[s[0]] = s[1];
      let next = SAMPLER_UNITS.length;
      const max = this.unitMax || 16;
      return (plan || []).map((p) => {
        let unit;
        if (next < max) unit = next++;
        // Kullanıcı dokusunun kanonik karşılığı yok: gürültü birimine düşüyor.
        else unit = canonUnit[p.canon] !== undefined ? canonUnit[p.canon] : 4;
        return { name: p.name, canon: p.canon, filter: p.filter, wrap: p.wrap, user: p.user, unit };
      });
    }

    _presetLocs(prog, plan, rot, texSizes) {
      const gl = this.gl;
      const L = {};
      const u = (n) => gl.getUniformLocation(prog, n);
      for (const s of SAMPLER_UNITS) L[s[0]] = u(s[0]);
      /* Konum listesi ile bağlama listesi AYNI liste. Ayrı tutulsaydı
         birinde unutulan bir yazım 0. birimi okuyup sessizce yanlış
         çizerdi. */
      L._plan = (plan || []).map((p) => ({ p, loc: u(p.name) }));
      // Kullanıcı dokusu boyutları (`texsize_worms` gibi)
      L._texSize = (texSizes || []).map((n) => ({ name: n, loc: u(n) }));
      /* Dizi uniformunun konumu ILK ELEMANIN adiyla alinir. */
      L._rot = (rot || []).map((n) => ({ name: n, loc: u(n + '[0]') }));
      // Dort kose rengi; `hue_shader` artik uniform degil, bunlardan hesaplaniyor.
      L.hue_corner = u('hue_corner[0]');
      for (const n of [
        'texsize', 'aspect', 'texsize_noise_lq', 'texsize_noise_mq', 'texsize_noise_hq',
        'texsize_noise_lq_lite', 'texsize_noisevol_lq', 'texsize_noisevol_hq',
        'time', 'fps', 'frame', 'progress',
        'bass', 'mid', 'treb', 'vol', 'bass_att', 'mid_att', 'treb_att', 'vol_att',
        'rand_frame', 'rand_preset', 'roam_cos', 'roam_sin', 'slow_roam_cos', 'slow_roam_sin',
        'blur1_min', 'blur1_max', 'blur2_min', 'blur2_max', 'blur3_min', 'blur3_max',
        'blur1_scale', 'blur2_scale', 'blur3_scale',
        '_qa', '_qb', '_qc', '_qd', '_qe', '_qf', '_qg', '_qh',
        '_qi', '_qj', '_qk', '_ql', '_qm', '_qn', '_qo', '_qp',
        'sv_fft_hz', 'mouse', 'sysTime', 'sysDate',
      ]) L[n] = u(n);
      return L;
    }

    /* DÖRT KÖŞE RENGİ. MilkDrop her kare dört köşeye ayrı fazlarla bir renk
       hesaplıyor — sabit yolda (milkdropfs.cpp:3857-3884) ve shader'lı
       yolda (4122-4140) aynı formül — ve rengi beyaza doğru `amt` oranıyla
       karıştırıyor. Oranı ÇAĞIRAN veriyor, çünkü iki yol ayrı:
       - shader'lı yol HER ZAMAN 1: MilkDrop "shader kullanıyor mu
         bilmiyoruz" diye `hue_shader`a tam rengi veriyor (4122, BeatDrop
         4318); `fShader` yalnız kendi yazdığı birleştirme metninde çarpan.
         52c7391 (#560) oranı buraya da uyguluyordu ve `fShader`ı 0 olan
         914 preset rengini kaybediyordu (#580);
       - sabit yol: presetin DOSYADAKİ `fShader`ı, geçişte doğrusal karışan
         (`_fileVal`); 0,001'in altındaysa renk hiç hesaplanmıyor, köşeler
         beyaz kalıyor.
       Oran kenetlenmiyor: 1'in üstünde renk 0,5'in altına, eksiye iniyor ve
       sabit yolda COLOR_NORM onu sarıyor (M.fixedCompWeights).
       Dizideki sıra yalnız köşenin NUMARASI; ekrandaki yerini iki yol
       kendisi veriyor ve MilkDrop'ta da ayrı: sabit yolun dörtgeninde 0
       alt-sol, shader'ın `hueAt`inde 0 üst-sağ. Uyum kapalıyken motorun
       eski tek rengi.

       RASTGELE FAZ YOK (#580). Formüldeki `m_fRandStart[]` MilkDrop'ta hiç
       atanmıyor: birincil kaynakta onu dolduracak `Randomize()` bile yok,
       BeatDrop'ta tanımlı ama hiç çağrılmıyor; küresel `CPlugin`te dört
       sayı da 0. Renkler yalnız oturumun saatine bağlı. Burada presetin
       rastgele sayıları faz olarak ekleniyordu: renk MilkDrop'unkini hiç
       tutmuyordu ve 0..1 aralığı döngünün yalnız bir radyanını geziyordu.
       Referans çizicide (BeatDrop'tan derlenen MilkDrop 2) ölçüldü. */
    _hueCorners(amt, t) {
      const accurate = this._wantAcc !== false;
      const rs = HUE_RAND_START;
      const hc = this._hueBuf || (this._hueBuf = new Float32Array(12));
      for (let i = 0; i < 4; i++) {
        let r, g, b;
        if (accurate && !(amt > 0.001)) {
          r = 1; g = 1; b = 1;
        } else if (accurate) {
          const k = i;
          r = 0.6 + 0.3 * Math.sin(t * 30 * 0.0143 + 3 + k * 21 + rs[3]);
          g = 0.6 + 0.3 * Math.sin(t * 30 * 0.0107 + 1 + k * 13 + rs[1]);
          b = 0.6 + 0.3 * Math.sin(t * 30 * 0.0129 + 6 + k * 9 + rs[2]);
          const mx = Math.max(r, g, b) || 1;
          r = 0.5 + 0.5 * (r / mx);
          g = 0.5 + 0.5 * (g / mx);
          b = 0.5 + 0.5 * (b / mx);
          r = r * amt + (1 - amt);
          g = g * amt + (1 - amt);
          b = b * amt + (1 - amt);
        } else {
          r = 0.5 + 0.5 * Math.sin(t * 0.31);
          g = 0.5 + 0.5 * Math.sin(t * 0.31 + 2.09);
          b = 0.5 + 0.5 * Math.sin(t * 0.31 + 4.19);
        }
        hc[i * 3] = r; hc[i * 3 + 1] = g; hc[i * 3 + 2] = b;
      }
      return hc;
    }

    _releasePresetProgs() {
      const gl = this.gl;
      if (!gl) return;
      if (this.warpPreset && this.warpPreset.prog) gl.deleteProgram(this.warpPreset.prog);
      if (this.compPreset && this.compPreset.prog) gl.deleteProgram(this.compPreset.prog);
    }

    /* Presetin shader'ına bütün MilkDrop değişkenlerini yükler.

       Kullanılmayan uniform'un konumu null geliyor ve gl.uniform* null'da
       sessizce hiçbir şey yapmıyor; bu yüzden hangi presetin neyi kullandığını
       aramaya gerek yok. */
    _setPresetUniforms(L, ctx) {
      const gl = this.gl;
      // "MilkDrop uyumu" anahtari; asagida yalnizca DEGERLERI seciyor.
      const accurate = this._wantAcc !== false;
      for (const s of SAMPLER_UNITS) if (L[s[0]]) gl.uniform1i(L[s[0]], s[1]);
      // `get_fft_hz` için 1 / Nyquist (#1342); dokunun ekseni 0..Nyquist
      if (L.sv_fft_hz) gl.uniform1f(L.sv_fft_hz, 2 / (this._fftRate || 48000));
      // BeatDrop'un imleci ve duvar saati (#1342); okumayan presette konum null
      if (L.mouse) gl.uniform4fv(L.mouse, this._mouseUniform());
      if (L.sysTime || L.sysDate) {
        const c = this._clockNow();
        if (L.sysTime) gl.uniform4f(L.sysTime, c.hour, c.minute, c.second, c.totalseconds);
        if (L.sysDate) gl.uniform4f(L.sysDate, c.year, c.month, c.day, c.weekday);
      }
      /* Süzme türevleri ve kullanıcı dokuları kendi birimlerini alıyor.
         Bu döngü `_bindTextures`taki döngüyle AYNI listeyi geziyor: bir
         yazımın konumu ayarlanıp dokusu bağlanmasaydı (ya da tersi) o
         sampler 0. birimi okur, derlenir ve sessizce yanlış çizerdi. */
      for (const e of L._plan) if (e.loc) gl.uniform1i(e.loc, e.p.unit);
      /* Kullanıcı dokusunun boyutu. Presetin kendi `float4 texsize_x;`
         satırı çeviride siliniyor; kalsaydı burada yazdığımız değeri
         gölgeleyen, sıfır kalan bir global olurdu. */
      for (const e of (L._texSize || [])) {
        if (!e.loc) continue;
        const s = this._texSizeFor(e.name);
        gl.uniform4f(e.loc, s[0], s[1], s[2], s[3]);
      }
      /* Dönme matrisleri: her biri dört vec3 satır. */
      for (const r of (L._rot || [])) {
        if (r.loc) gl.uniform3fv(r.loc, this._rotRows(r.name));
      }

      const set4 = (n, a, b, c, d) => { if (L[n]) gl.uniform4f(L[n], a, b, c, d); };
      const set3 = (n, a, b, c) => { if (L[n]) gl.uniform3f(L[n], a, b, c); };
      const set1 = (n, a) => { if (L[n]) gl.uniform1f(L[n], a); };

      set4('texsize', ctx.w, ctx.h, 1 / ctx.w, 1 / ctx.h);
      /* `aspect.xy` MilkDrop'un İÇ çifti (≤ 1), `.zw` tersleri. Denklem
         dilindeki `aspectx` bunun tersi olduğu için ikisini aynı sanmak
         shader'da hem takas hem ters çevirme yapıyordu. */
      set4('aspect', ctx.aspX, ctx.aspY, 1 / ctx.aspX, 1 / ctx.aspY);
      const nz = (o, n) => set4(n, o.size, o.size, 1 / o.size, 1 / o.size);
      nz(this.noise.lq, 'texsize_noise_lq');
      nz(this.noise.mq, 'texsize_noise_mq');
      nz(this.noise.hq, 'texsize_noise_hq');
      nz(this.noise.lqLite, 'texsize_noise_lq_lite');
      nz(this.noise.volLq, 'texsize_noisevol_lq');
      nz(this.noise.volHq, 'texsize_noisevol_hq');

      /* SHADER ZAMANI denklem zamanindan FARKLI.

         Denklem dilinde `time` uygulamanin acilisindan beri geciyor ve
         oyle kaliyor. Shader'da ise MilkDrop presetin basindan beri geceni
         veriyor ve 10.000'de sariyor. Motor ikisine de uygulama zamanini
         veriyordu.

         Iki sonucu var. Birincisi faz: `sin(time)` yazan bir preset
         MilkDrop'ta her acilista ayni yerden basliyor, bizde uygulamanin
         kac saattir acik oldugune bagli bir yerden. Ikincisi kesinlik:
         shader'daki `float` buyuk sayilarda cozunurluk kaybediyor, bir gun
         acik kalmis bir kurulumda animasyon basamakli hale geliyordu.
         Sarma tam da bunun icin var. */
      /* Saat CTX'ten geliyor, `this`ten degil: gecis sirasinda eski
         presetin shader'i da ciziliyor ve onun saati kendi baslangicindan
         sayiyor. `this.presetTime` kullanmak eski presetin fazini yeni
         presetin yasina baglardi. */
      const pTime = ctx.presetTime;
      const P = ctx.P || this.preset;
      const rand = ctx.rand || this.randPreset || [0, 0, 0, 0];
      const shTime = accurate
        ? pTime - Math.floor(pTime / 10000) * 10000
        : ctx.time;
      set1('time', shTime);
      set1('fps', ctx.fps);
      set1('frame', ctx.frame);
      set1('progress', ctx.progress);
      set1('bass', ctx.bass); set1('mid', ctx.mid); set1('treb', ctx.treb);
      set1('bass_att', ctx.bass_att); set1('mid_att', ctx.mid_att); set1('treb_att', ctx.treb_att);
      set1('vol', ctx.vol); set1('vol_att', ctx.vol_att);
      set4('rand_frame', Math.random(), Math.random(), Math.random(), Math.random());
      set4('rand_preset', rand[0], rand[1], rand[2], rand[3]);

      /* roam/hue: MilkDrop bunları kendi iç gezinme salınımlarından üretiyor.
         Buradaki karşılıkları aynı KARAKTERDE (yavaş, ilişkisiz dört faz)
         ama birebir aynı değil. */
      const t = ctx.time;
      /* ROAM. Dort bilesen dort AYRI hizda dolasiyor ve presetler bu hiz
         farkina gore yaziyor: `roam_cos.x` yavas bir salinim, `.w` hizli
         bir titresim. Bizde frekanslar 0,3/0,7/1,1/1,5 idi — birbirine
         cok yakin, yani dordu de neredeyse ayni sayiyi veriyordu ve
         "yavas ile hizliyi karistir" diye yazilmis presetler duz cikiyordu.

         Aralik da yanlisti: MilkDrop 0..1 veriyor, biz -1..1. Isareti
         degisen bir carpan presetin yonunu tersine cevirebiliyordu. */
      /* Frekanslar ve FAZLAR MilkDrop'un kendi sayıları. Önceki turda
         bunlar shader başlığındaki YORUM satırından alınmıştı ("~0.3,
         ~1.3, ~5, ~20") — yaklaşık değerler, üstelik faz hiç yoktu.
         Fazsız dört bileşen t=0'da dördü birden 1 veriyor; MilkDrop'ta
         dördü ayrı yerden başlıyor ve presetler bu farkla yazılmış. */
      const RO = accurate ? [0.329, 1.293, 5.070, 20.051] : [0.3, 0.7, 1.1, 1.5];
      const ROP = accurate ? [1.2, 3.9, 2.5, 5.4] : [0, 0, 0, 0];
      const SRO = accurate ? [0.0050, 0.0085, 0.0133, 0.0217] : [0.05, 0.09, 0.13, 0.17];
      const SROP = accurate ? [2.7, 5.3, 4.5, 3.8] : [0, 0, 0, 0];
      const half = (f) => (accurate ? 0.5 + 0.5 * f : f);
      const rc = (i) => half(Math.cos(t * RO[i] + ROP[i]));
      const rs = (i) => half(Math.sin(t * RO[i] + ROP[i]));
      const sc = (i) => half(Math.cos(t * SRO[i] + SROP[i]));
      const ss = (i) => half(Math.sin(t * SRO[i] + SROP[i]));
      set4('roam_cos', rc(0), rc(1), rc(2), rc(3));
      set4('roam_sin', rs(0), rs(1), rs(2), rs(3));
      set4('slow_roam_cos', sc(0), sc(1), sc(2), sc(3));
      set4('slow_roam_sin', ss(0), ss(1), ss(2), ss(3));

      /* HUE_SHADER dort kose rengi. Ekran boyunca degisiyor; eskiden tek
         renkti ve `ret *= hue_shader` yazan preset butun ekrani ayni tonda
         boyuyordu. Kose basina ayri faz (i*21, i*13, i*9) koseleri
         birbirinden ayiriyor, en buyuk bilesene bolme ise rengi doyuruyor
         — bolmezsek dordu de gri-beyaza yaklasirdi.

         Anahtar KAPALIYKEN dort koseye de AYNI renk gidiyor: yapi ayni
         kaliyor (yine dort kose, yine ayni shader), yalnizca degerler
         motorun eski tek-renk davranisini veriyor.

         Oran HER ZAMAN 1, presetin `fShader`ı ne olursa olsun: MilkDrop
         shader'a tam rengi veriyor ve kullanıp kullanmamayı shader'a
         bırakıyor (milkdropfs.cpp:4122). Geçişte de hesaplanıyor. */
      if (L.hue_corner) gl.uniform3fv(L.hue_corner, this._hueCorners(1, t));

      /* Presetin kendisi bu uniform'ları okuyabiliyor (`b1n`/`b1x` olarak
         yazıp shader'da `blur1_min` diye geri okuyor; korpusta altı preset
         böyle yapıyor). Preset yazmadıysa MilkDrop'un varsayılanları
         zaten 0 ve 1.

         `blurN_scale` GetBlurN'in geri açma çarpanı. Uyum AÇIKKEN yazan
         geçiş değeri aralığa sıkıştırıyor, burada aynı aralık geri
         açılıyor — gidiş dönüş birim, kazanç RGBA8'in tam çözünürlüğünün
         dar bir aralıkta kullanılması. KAPALIYKEN yazan geçiş ham değer
         bırakıyor ve motorun eski `* max + min` okuması korunuyor. */
      const bkey = ['', 'b1', 'b2', 'b3'];
      for (let i = 1; i <= 3; i++) {
        const mn = P.get(bkey[i] + 'n');
        const mx = P.get(bkey[i] + 'x');
        const lo = isFinite(mn) ? mn : 0;
        const hi = isFinite(mx) ? mx : 1;
        set3('blur' + i + '_min', lo, lo, lo);
        set3('blur' + i + '_max', hi, hi, hi);
        const sc = accurate ? hi - lo : hi;
        set3('blur' + i + '_scale', sc, sc, sc);
      }

      const q = (i) => P.get('q' + i) || 0;
      const packs = ['_qa', '_qb', '_qc', '_qd', '_qe', '_qf', '_qg', '_qh',
        '_qi', '_qj', '_qk', '_ql', '_qm', '_qn', '_qo', '_qp']; // son sekizi MilkDrop 3 (q33–q64)
      for (let p = 0; p < 16; p++) {
        if (p > 7 && !L[packs[p]]) continue;
        set4(packs[p], q(p * 4 + 1), q(p * 4 + 2), q(p * 4 + 3), q(p * 4 + 4));
      }
    }

    /* Warp geçişinin kaynak dokusunu presetin `wrap` ayarına göre bağlar.

       MilkDrop'ta bu varsayılan olarak AÇIK ve presetlerin çoğu açık
       kullanıyor: kenardan çıkan görüntü karşı kenardan geri giriyor.
       Kapalı bıraktığımızda içerik ekrandan akıp gidiyor, geriye tek sıra
       piksel bulaşması kalıyor ve preset birkaç saniyede "bitmiş" gibi
       görünüyordu — kullanıcının bildirdiği hata buydu. */
    /* `snap`: `wrap` hangi eşikle karşılaştırılıyor. Sabit warp yolunda
       MilkDrop geçişin atlama noktasını kullanıyor (milkdropfs.cpp:1785):
       yalnız eski presetin birleştirme shader'ı varsa −0,01 (hep sarıyor),
       yalnız yeninin varsa 1,01 (hiç sarmıyor). Geçiş yokken 0,5. */
    _bindMain(tex, snap, axes) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const t = typeof snap === 'number' ? snap : 0.5;
      const w = this.preset && this.preset.get('wrap') > t ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      /* `axes`: eksen başına sarma kipi (#1342) — -1 eski kural `w`, öbürleri
         kendi kipi. Geçişte atlama noktasından önce eski presetinki
         (BLEND_SNAP). */
      const ws = axes && this.preset ? this._glWrap(this.preset.get('x_wrap_mode'), w) : w;
      const wt = axes && this.preset ? this._glWrap(this.preset.get('y_wrap_mode'), w) : w;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, ws);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wt);
    }

    // Sarma kipinden GL adresleme kipi; null (eski kural) `legacy`yi bırakır
    _glWrap(v, legacy) {
      const gl = this.gl;
      const m = window.SVMilkdrop.wrapAxis(v);
      return m === null ? legacy : m === 'repeat' ? gl.REPEAT : m === 'mirror' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    }

    /* KULLANICI DOKULARI (#560 madde 2).

       Preset kendi görselini ADA göre istiyor: `sampler_worms` doku
       klasöründe `worms.jpg` arıyor. Preset paketleri o görselleri
       getirmiyor (korpusta tek bir resim dosyası yok), kullanıcının kendi
       MilkDrop kurulumundaki `textures` klasörünü göstermesi gerekiyor.

       Yükleme ASENKRON ve çizim döngüsü bekleyemez: doku gelene kadar
       gürültü bağlı kalıyor, geldiğinde sessizce yerine geçiyor. Dosya yoksa
       gürültüde kalıyor — eski davranış. Bu önemli: sert başarısızlık,
       bugün yanlış-ama-çalışan 1.748 preseti siyaha çevirirdi. */
    _ensureTextureLib(cfg) {
      const dir = (cfg.milkdrop && cfg.milkdrop.textureDir) || '';
      /* İçe aktarılan paketlerin dokuları (#574) uygulamanın kendi
         klasöründe; her içe aktarım sayacı artırıyor ve liste yeniden
         isteniyor. Klasör seçilmemiş olsa da o dokular kullanılıyor. */
      const rev = (cfg.milkdropLibrary && +cfg.milkdropLibrary.textureRev) || 0;
      const key = dir + '#' + rev + '#' + texEpoch;
      if (key === this._texDir) return;
      this._texDir = key;
      this._texNames = [];
      /* Jeton her klasör değişiminde artıyor: uçuşta olan istekler geri
         döndüğünde artık geçersiz oldukları buradan anlaşılıyor. Klasörü
         değiştirip eskisinden gelen bir görselin yerleşmesi sessiz bir
         karışıklık olurdu. */
      const token = (this._texToken = (this._texToken || 0) + 1);
      this._dropUserTextures();
      this._texWanted = null;
      this._texListing = false;
      const api = typeof window !== 'undefined' ? window.api : null;
      if ((!dir && !rev && !texEpoch) || !api || !api.milkdropTextures) return;
      this._texListing = true;
      this._texBusy(1);
      Promise.resolve(api.milkdropTextures()).then((r) => {
        // Klasör bu arada değiştiyse gelen liste eskimiştir.
        if (token !== this._texToken) return;
        this._texNames = (r && Array.isArray(r.names)) ? r.names : [];
        /* Liste gelmeden çizilen kareler "dosya yok" diye önbelleğe null
           yazmış olabilir; o kayıtlar artık yanlış. Temizlenmezse doku
           klasörü seçilmiş olmasına rağmen preset gürültüde kalırdı. */
        this._dropUserTextures();
        this._texListing = false;
        /* Liste beklenirken istenen dokular HEMEN isteniyor, bir sonraki
           kareyi beklemeden. Ölçüldü: dışa aktarımın ilk İKİ karesi
           gürültüydü (biri liste, biri dosya için); şimdi yalnız ilki.
           Dosya isteği sayacı liste düşmeden artırıyor, yani bekleyen
           dışa aktarıcı dosya gelene kadar bekliyor. */
        const want = this._texWanted;
        this._texWanted = null;
        if (want) for (const b of want) this._userTexture('sampler_' + b);
      }).catch(() => {}).then(() => {
        if (token === this._texToken) this._texListing = false;
        this._texBusy(-1);
      });
    }

    /* UÇUŞTAKİ DOKU İSTEKLERİ (#586). Canlı pencere beklemiyor: doku
       gelene kadar gürültü çiziyor. Dışa aktarıcı ise bekleyebilir ve
       beklemeli — söz verdiği şey "aynı iş, bit bazında aynı video" ve
       dokunun hangi karede yerleştiği diskin hızına kalırsa o söz bozulur.
       Sayaç liste isteğini de sayıyor: liste gelmeden dosya adı
       çözülemiyor. Her istek başarıyla da başarısızlıkla da BİR KEZ
       düşüyor; bekleyen kalırsa dışa aktarım takılırdı. */
    _texBusy(d) {
      this._texLoads = Math.max(0, (this._texLoads || 0) + d);
      if (this._texLoads === 0 && this._texWait) {
        const w = this._texWait;
        this._texWait = null;
        for (const f of w) f();
      }
    }

    texturesPending() {
      return this._texLoads || 0;
    }

    whenTexturesSettled() {
      if (!this._texLoads) return Promise.resolve();
      return new Promise((res) => { (this._texWait || (this._texWait = [])).push(res); });
    }

    _dropUserTextures() {
      const gl = this.gl;
      if (this.userTex && gl) {
        for (const k in this.userTex) {
          const t = this.userTex[k];
          if (t && t.tex) gl.deleteTexture(t.tex);
        }
      }
      this.userTex = {};
    }

    /* Preset adını klasördeki dosyaya eşler. MilkDrop uzantı yazmıyor ve
       büyük/küçük harf ayırmıyor. */
    _texFileFor(base) {
      const want = String(base || '').toLowerCase();
      for (const f of (this._texNames || [])) {
        const dot = f.lastIndexOf('.');
        if ((dot < 0 ? f : f.slice(0, dot)).toLowerCase() === want) return f;
      }
      return '';
    }

    /* `sampler_rand00` … `rand15`: MilkDrop bunları klasörden RASTGELE
       seçilmiş bir dokuya bağlıyor. Ölçüldü: korpusta 242 preset kullanıyor.

       Seçim preset ve yuva başına belirleniyor, kare başına değil — kare
       başına seçmek her karede başka bir görsel demek olurdu. Adın son
       ekleri MilkDrop'ta uygunluk süzgeci (`rand00_smalltiled` yalnız
       `smalltiled` ile başlayanlardan seçer); o da uygulanıyor. */
    _randomTextureFor(slot) {
      const names = this._texNames || [];
      if (!names.length) return '';
      const m = /^rand(\d\d)(?:_(.+))?$/.exec(slot);
      if (!m) return '';
      const pref = (m[2] || '').toLowerCase();
      const pool = pref
        ? names.filter((f) => f.toLowerCase().startsWith(pref))
        : names.slice();
      if (!pool.length) return '';
      /* Tohum preset kimliği + yuva numarası: aynı preset her açılışta aynı
         dokuyu alıyor, farklı yuvalar farklı doku. */
      let h = 2166136261;
      const key = (this.presetKey || '') + '|' + slot;
      for (let i = 0; i < key.length; i++) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return pool[h % pool.length];
    }

    /* Kullanıcı dokusunu ister ve önbelleğe koyar. Dönen değer O ANKİ
       durum: doku hazırsa kendisi, değilse null (çağıran gürültüye düşer). */
    _userTexture(canon) {
      const base = canon.slice('sampler_'.length);
      if (!this.userTex) this.userTex = {};
      const hit = this.userTex[base];
      if (hit !== undefined) return hit;
      this.userTex[base] = null;              // istek gönderildi, bekliyor
      const api = typeof window !== 'undefined' ? window.api : null;
      if (!api || !api.milkdropTexture) return null;
      /* Önce ADI birebir eşleşen dosya, sonra rastgele yuva. Sıra bilinçli:
         klasörde gerçekten `rand00.png` diye bir dosya varsa o kazanıyor,
         yuva rastgele seçim yapmıyor. Açık dosya, örtük seçimi yenmeli. */
      const file = this._texFileFor(base) || this._randomTextureFor(base);
      if (!file) {
        // Liste henüz gelmediyse ad çözülemiyor; liste gelince istenecek.
        if (this._texListing) (this._texWanted || (this._texWanted = new Set())).add(base);
        return null;
      }
      const token = this._texToken;
      this._texBusy(1);
      let open = true;
      const settle = () => { if (open) { open = false; this._texBusy(-1); } };
      Promise.resolve(api.milkdropTexture(file)).then((r) => {
        /* Uygulama içinde görsel IPC'den data: adresi olarak geliyor; web
           çıkışında yayın sunucusundaki bir adres (aynı köken, tuval
           kirlenmiyor). İkisi de görselin kaynağı olabiliyor. */
        const src = r && (r.url || r.dataUrl);
        if (!src || token !== this._texToken || !this.gl) { settle(); return; }
        const img = new Image();
        img.onload = () => {
          try { this._placeUserTexture(base, img, token); } finally { settle(); }
        };
        img.onerror = settle;
        img.src = src;
      }).catch(settle);
      return null;
    }

    /* Gelen görseli GPU'ya yükler ve önbelleğe koyar. */
    _placeUserTexture(base, img, token) {
      const gl = this.gl;
      if (!gl || token !== this._texToken) return;
      /* Bağlam kaybolmuşken yükleme yapılmıyor (#572): kaybolmuş bağlamda
         `createTexture` null döner ve önbelleğe "bu doku yok" diye geçerdi;
         yeniden istenmediği için preset doku yerine siyah okurdu. */
      if (gl.isContextLost && gl.isContextLost()) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      /* Doku nesnesinin kendi parametreleri: süzme/sarma zaten birime
         bağlı sampler nesnesinden geliyor, bunlar yalnız makul bir
         başlangıç. */
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.bindTexture(gl.TEXTURE_2D, null);
      /* Aynı doku için ikinci bir istek uçuşta olabilir: önbellek
         liste geldiğinde temizleniyor ve bekleyen bir istek "gelmedi"
         kaydını silinmiş buluyor. İkincisi kazanırsa birincinin
         dokusu haritadan düşer ama GPU'da kalırdı. */
      if (this.userTex[base] && this.userTex[base].tex) { gl.deleteTexture(tex); return; }
      this.userTex[base] = { tex, w: img.naturalWidth, h: img.naturalHeight };
    }

    /* Kanonik sampler adından o adın okuduğu dokuya. Kullanıcı dokusunun
       dosyası henüz yoksa gürültüye düşüyor — çeviri bunu `soft` notu
       olarak zaten bildiriyor. */
    _texFor(canon, mainTex) {
      switch (canon) {
        case 'sampler_main': return mainTex;
        case 'sampler_blur1': return this.blur[0].out.tex;
        case 'sampler_blur2': return this.blur[1].out.tex;
        case 'sampler_blur3': return this.blur[2].out.tex;
        case 'sampler_noise_lq': return this.noise.lq.tex;
        case 'sampler_noise_lq_lite': return this.noise.lqLite.tex;
        case 'sampler_noise_mq': return this.noise.mq.tex;
        case 'sampler_noise_hq': return this.noise.hq.tex;
        case 'sampler_noisevol_lq': return this.noise.volLq.tex;
        case 'sampler_noisevol_hq': return this.noise.volHq.tex;
        case 'sampler_fft': return this._fftTexture();
        case 'sampler_wave': return this._waveTexture();
        default: {
          const u = this._userTexture(canon);
          return u ? u.tex : this.noise.lq.tex;
        }
      }
    }

    /* Kanonik adın doku HEDEFİ. Hacim gürültüsü 3B, gerisi 2B. Yanlış
       hedefe bağlamak sessizce çalışıyor gibi görünüp o birimde boş doku
       okuturdu — hata değil, siyah. */
    _targetFor(canon) {
      const gl = this.gl;
      return (canon === 'sampler_noisevol_lq' || canon === 'sampler_noisevol_hq')
        ? gl.TEXTURE_3D : gl.TEXTURE_2D;
    }

    /* MILKDROP 3'ÜN TAYF DOKUSU (#1342): 512 x 2, tek kanal, süzülmüş ve
       kenetli (sampler nesnesi planda `linear|clamp`). 0. satır değer
       (`get_fft`, v = 0,25), 1. satır tepe tutma (`get_fft_peak`, v = 0,75).
       İçerik `SVMilkdropAudio.MilkdropFft`ten; ölçüm ve model orada. Bağlam
       kaybında `_forgetGL` düşürüyor, ilk istekte yeniden kuruluyor. */
    _fftTexture() {
      if (this._fftTex) return this._fftTex;
      const n = (window.SVMilkdropAudio && window.SVMilkdropAudio.FFT_TEX) || 512;
      this._fftTex = this._audioTexture(n, 0);
      return this._fftTex;
    }

    /* BEATDROP'UN DALGA DOKUSU (`get_wave*`, #1342): 480 x 2, 0. satır sol,
       1. satır sağ kanal; bayt = örnek x 128 + 128, sessizlik 128. */
    _waveTexture() {
      if (this._waveTex) return this._waveTex;
      this._waveTex = this._audioTexture(480, 128);
      return this._waveTex;
    }

    // İki satırlık, tek kanallı, süzülmüş ve kenetli bayt dokusu
    _audioTexture(n, fill) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, 2, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(2 * n).fill(fill));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      return tex;
    }

    /* Kare başına bir kez, yalnız çalışan ya da geçişte çıkan preset
       `get_wave*` okuyorsa. Uyum açıkken dalga kiplerinin kullandığı
       hizalanmış 480 örnek; kapalıyken (hizalama yok) kanalların en yeni
       480 ham baytı. */
    _updateWave(audio) {
      const used = (s) => !!(s && s.usesWave);
      if (!used(this.warpPreset) && !used(this.compPreset) &&
        !used(this.oldWarpPreset) && !used(this.oldCompPreset)) return;
      if (!this.gl) return;
      const N = 480;
      const b = this._waveBytes || (this._waveBytes = new Uint8Array(2 * N));
      const W = this._waves;
      if (W) {
        for (let i = 0; i < N; i++) {
          const l = Math.round(W.left[i] + 128), r = Math.round(W.right[i] + 128);
          b[i] = l < 0 ? 0 : l > 255 ? 255 : l;
          b[N + i] = r < 0 ? 0 : r > 255 ? 255 : r;
        }
      } else {
        const tb = audio && audio.timeBytes;
        const fillRow = (src, off) => {
          const n = src ? src.length : 0;
          for (let i = 0; i < N; i++) b[off + i] = n >= N ? src[n - N + i] : 128;
        };
        fillRow((audio && audio.timeL) || tb, 0);
        fillRow((audio && audio.timeR) || tb, N);
      }
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this._waveTexture());
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 2, gl.RED, gl.UNSIGNED_BYTE, b);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    /* Kare başına bir kez, yalnız çalışan ya da geçişte çıkan preset
       `get_fft` okuyorsa: MilkDrop 2 presetleri bu işi hiç ödemiyor. Yükseliş
       ve sönüm ÇALIŞAN presetin `FFTAttack`/`FFTDecay`ından (yazmıyorsa
       MilkDrop 3'ün ölçülen varsayılanları). Örnekler sol kanalın ham
       baytları; MilkDrop 2'nin tayfı da sol kanaldan. */
    _updateFft(audio, dt) {
      const used = (s) => !!(s && s.usesFft);
      if (!used(this.warpPreset) && !used(this.compPreset) &&
        !used(this.oldWarpPreset) && !used(this.oldCompPreset)) return;
      const S = window.SVMilkdropAudio;
      if (!S || !S.MilkdropFft || !this.gl) return;
      if (!this._fft) this._fft = new S.MilkdropFft();
      const P = this.preset;
      this._fft.update(audio && (audio.timeL || audio.timeBytes), dt,
        this._fileOf(P, 'fftattack', undefined), this._fileOf(P, 'fftdecay', undefined));
      this._fftRate = (audio && audio.sampleRate) || 48000;
      const gl = this.gl;
      const tex = this._fftTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this._fft.bytes.length, 2, gl.RED, gl.UNSIGNED_BYTE, this._fft.rows);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }

    /* `texsize_<ad>` için (genişlik, yükseklik, 1/g, 1/y). Preset bunu
       okuyup dokuyu teksel hassasiyetinde adresliyor; GERÇEKTEN bağlı olan
       dokunun boyutu verilmeli. Gürültüye düşülmüşse gürültünün boyutu
       doğru cevaptır — görselin boyutunu vermek presetin var olmayan
       tekselleri adreslemesine yol açardı. */
    _texSizeFor(name) {
      const base = name.slice('texsize_'.length);
      const u = this.userTex ? this.userTex[base] : null;
      const w = (u && u.w) ? u.w : this.noise.lq.size;
      const h = (u && u.h) ? u.h : this.noise.lq.size;
      return [w, h, 1 / w, 1 / h];
    }

    _bindTextures(mainTex, L) {
      const gl = this.gl;
      const bind = (unit, tex, target) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(target || gl.TEXTURE_2D, tex);
      };
      /* PRESET SHADER'INDA `sampler_main` HER ZAMAN SARIYOR (#752 kalite
         turu). MilkDrop sampler'ın sarmasını ADINDAN kuruyor: önek yoksa
         süzülmüş ve sarmalı (plugin.cpp:3445-3446, `fc_`/`pc_` kenetliyor),
         `bTexWrap` yalnız shader'sız warp'ta okunuyor (milkdropfs.cpp:2217).
         Biz shader'da da `wrap`a bakıyorduk: ekran dışına taşan uv kenara
         yapışıp sürükleniyordu. Ölçüldü (960x720, `bTexWrap=0`, warp'ta
         kayan, comp'ta uzaklaşan sentetik preset): MilkDrop sarıyor,
         `fw_main` ile birebir aynı. Korpusta shader'lı ve `bTexWrap=0`
         3.325 preset var (%34). */
      if (this._wantAcc !== false) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, mainTex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      } else {
        this._bindMain(mainTex);
      }
      bind(1, this.blur[0].out.tex);
      bind(2, this.blur[1].out.tex);
      bind(3, this.blur[2].out.tex);
      bind(4, this.noise.lq.tex);
      bind(5, this.noise.lqLite.tex);
      bind(6, this.noise.mq.tex);
      bind(7, this.noise.hq.tex);
      bind(8, this.noise.volLq.tex, gl.TEXTURE_3D);
      bind(9, this.noise.volHq.tex, gl.TEXTURE_3D);

      /* Süzme türevleri ve kullanıcı dokuları. Sampler nesnesi BİRİME
         bağlı ve bağlı kaldığı sürece o birimdeki her dokuyu etkiliyor;
         bu yüzden ayrılabilir aralık her karede önce TEMİZLENİYOR. Bir
         önceki presetten kalan bağ, yeni presetin aynı birimi başka bir
         ayarla kullanmasında sessizce yanlış örnekleme verirdi. */
      const plan = (L && L._plan) || [];
      for (let unit = SAMPLER_UNITS.length; unit < (this.unitMax || 16); unit++) {
        gl.bindSampler(unit, null);
        /* Iki hedef de birakiliyor. Bir onceki preset bu birime hacim
           gurultusu bagladiysa ve simdi ayni birim iki boyutlu okunuyorsa,
           eski 3B bag birimde asili kalirdi. */
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindTexture(gl.TEXTURE_3D, null);
      }
      for (const e of plan) {
        // Kanonik birime düşmüş türevde sampler nesnesi bağlanmıyor: o birim
        // yerleşiğin kendi birimi ve orada ezmek diğer okumayı bozardı.
        if (e.p.unit < SAMPLER_UNITS.length) continue;
        bind(e.p.unit, this._texFor(e.p.canon, mainTex), this._targetFor(e.p.canon));
        gl.bindSampler(e.p.unit, this.samplers[e.p.filter + '|' + e.p.wrap] || null);
      }
      gl.activeTexture(gl.TEXTURE0);
    }

    // ----------------------------------------------------------------- çiz
    draw(audio, cfg, t, dt) {
      if (this._disposed) return;
      /* MilkDrop'a özel kapı/kazanç/yumuşatma (Ses Analizi › MilkDrop, #957).
         Varsayılanda nötr: ses nesnesi aynen geçer. */
      if (window.SVMilkdropAudio && window.SVMilkdropAudio.MilkdropInput) {
        if (!this._mdIn) this._mdIn = new window.SVMilkdropAudio.MilkdropInput();
        audio = this._mdIn.update(audio, cfg && cfg.audio && cfg.audio.milkdrop, dt);
      }
      const W = this.canvas.width;
      const H = this.canvas.height;
      /* Geri besleme yüzeyi TUVAL BOYUTUNDA.

         Kaynağa bakarak doğrulandı: MilkDrop'un iç doku boyutu ayarı
         varsayılan olarak -1, yani "otomatik = pencereyle aynı". Önce yarı
         çözünürlük kullanıyorduk (her kenarı bulanıklaştırıyor ve bulanıklık
         geri besleme döngüsünde birikiyordu), sonra sabit 1024 denedim —
         ikisi de MilkDrop'un yaptığı şey değil.

         Üst sınır yalnızca başarım için: per_pixel ağı ve altı ek render
         hedefi çözünürlükle pahalılaşıyor. */
      const cap = (cfg.milkdrop && cfg.milkdrop.maxSize) || 1920;
      /* IC COZUNURLUK CARPANI (#560, madde 1). 1'in ustunde once buyuk
         render edilip tuvale kuculterek yazılıyor; kenarlar ve ince sekiller
         1440p/4K ekranlarda belirginlesiyor. Maliyet carpanın KARESI kadar,
         bu yuzden ust sınır maxSize'da kalıyor: carpan buyuk bir ekranda
         sınırı asarsa asagıdaki sc zaten geri kısıyor. */
      const rs = Math.max(0.5, Math.min(2, +(cfg.milkdrop && cfg.milkdrop.renderScale) || 1));
      const RW = W * rs;
      const RH = H * rs;
      const sc = Math.min(1, cap / Math.max(1, Math.max(RW, RH)));
      const GW = Math.max(64, Math.round(RW * sc));
      const GH = Math.max(64, Math.round(RH * sc));
      this._applyMesh(cfg);
      this._bindMouse();
      this._wantAcc = !(cfg.milkdrop && cfg.milkdrop.accurate === false);
      // MilkDrop 2 / 3 biçimi (#567): uyumdan ayrı eksen
      this._wantFmt = (cfg.milkdrop && cfg.milkdrop.format) || 'auto';
      /* ÇİZGİ ÇİZİMİ. `smooth` kenar yumuşatmalı ve eski yolun bıraktığı
         ışığı koruyor; `thin` gerçek kalınlık, ışık koruması yok;
         `milkdrop` MilkDrop'un kendi kaydırmalı kalınlaştırması, kuralı
         çağıranın `md` planında (geçiş sayısı MilkDrop'taki gibi).
         Tanınmayan değer varsayılana düşüyor — ayardaki bir yazım hatası
         çizgileri yok etmemeli. */
      const ls = cfg.milkdrop && cfg.milkdrop.lineStyle;
      this._lineStyle = (ls === 'thin' || ls === 'milkdrop') ? ls : 'smooth';
      /* HAREKET VEKTÖRÜ YÖNÜ (#750). Varsayılan presetin istediği alan.
         'mirrored' MilkDrop 2'nin kendi hatasını yeniden üretiyor: yazarlar
         vektörlerini yıllarca o aynalı alana bakarak ayarladı. */
      this._mvMirror = !!(cfg.milkdrop && cfg.milkdrop.motionVectors === 'mirrored');
      /* Flaş sınırlama VARSAYILAN AÇIK. Ölçtük: presetlerin %90'ı eşiğin
         altında kalıyor ve hiç etkilenmiyor; devreye yalnızca WCAG'in
         riskli dediği %7,1'de giriyor. Kapatmak isteyen ayardan kapatıyor.
         Hareket azaltılırken (#581) kapatılamıyor. */
      this._reduced = this._reducedMotion(cfg);
      this._flashLimit = this._reduced || !(cfg.milkdrop && cfg.milkdrop.flashLimit === false);
      // Presetlerin gömülü sprite'ları (#1342) varsayılan açık
      this._embOff = !!(cfg.milkdrop && cfg.milkdrop.presetSprites === false);
      /* Bağlam kaybı (#572): geri gelmesini beklerken çizilmiyor, görünür
         tuvalde son kare kalıyor. Hiç bağlam alınamadıysa (GPU süreci daha
         kalkmadıysa) deneme aralıklarla, her karede değil. */
      if (!this._recover()) return;
      if (!this.gl && this._noCtxAt) {
        if (performance.now() - this._noCtxAt < CONTEXT_RETRY_MS) { this._fallback(W, H); return; }
        this.gl2 = document.createElement('canvas');
        this._noCtxAt = 0;
      }
      const init = this._initGL(GW, GH);
      // Sabit programlar arka planda derleniyor: hazır olana kadar çizim yok
      if (init === 'pending') return;
      if (!init) { this._fallback(W, H); return; }
      /* Anahtar cizim sirasinda degistiyse gurultu dokulari yeniden
         uretiliyor: uretecin PARAMETRELERI degisti, dokular degismedi. */
      if (this.noise && this._noiseAcc !== this._wantAcc) this._buildNoise(this._wantAcc);
      this._ensureTextureLib(cfg);
      const step = Math.min(0.05, dt || 0.016);
      /* Otomatik geçiş `_ensurePreset`ten ÖNCE: seçimi o kare yapılan
         preset aynı karede yüklensin, yoksa geçiş bir kare gecikirdi. */
      this._autoCycle(cfg, step, audio);
      this._ensurePreset(cfg);
      if (!this.preset) { this._fallback(W, H); return; }
      /* Bağlam geri geldiyse (#572) çalışan presetin shader'ları yeni
         bağlamda yeniden derleniyor. Preset NESNESİ aynı kalıyor: denklem
         havuzu, q değişkenleri ve saat kaybın olduğu yerden sürüyor.
         Preset bu arada zaten değiştiyse `_buildPresetShaders` bayrağı
         orada düşürüyor ve burada ikinci kez derlenmiyor. */
      this._syncReading();
      /* Uyum anahtarı çevrildiyse de: aşamaları hangi kuralın seçtiği ona
         bağlı (#580). */
      if ((this._shadersLost || this._stagesAcc !== (this._wantAcc !== false)) && this._presetSrc) {
        this._buildPresetShaders(this._presetSrc);
      }
      /* Uyum anahtarı alt blokların hangi kare değişkenlerini gördüğünü de
         seçiyor (shared/milkdrop.js, SHARED_LEGACY). Her kare yazılıyor:
         anahtar çizim sürerken değişebiliyor ve geçişteki eski preset de
         aynı kurala uymalı. */
      this.preset.accurate = this._wantAcc !== false;
      if (this.oldPreset) this.oldPreset.accurate = this.preset.accurate;

      const gl = this.gl;
      this.time += step;
      this.presetTime += step;
      this.frameNo++;

      /* Karenin dalga verisi BURADA hazırlanıyor, bantlardan önce:
         MilkDrop'un kare sırası önce hizalama, sonra ses çözümlemesi
         (pluginshell.cpp:833-835 → plugin.cpp:3401). Bantlar hizalanmış
         kanaldan okuduğu için sıra önemli. */
      this._frameWaves(audio);
      /* `sound(a, b)` (#1342) bu karenin tayfını okuyor; tayf yalnız biri
         çağırınca ve kare başına bir kez (`_frameSpectrum`). Kaynak modül
         düzeyinde: her çizici kendi karesinin başında kendininkini veriyor. */
      this._soundAudio = audio;
      window.SVMilkdrop.setSound(this._soundFn || (this._soundFn = () => this._frameSpectrum(this._soundAudio)));

      /* MilkDrop bantları MUTLAK genlik olarak değil, uzun dönem ortalamaya
         ORAN olarak bekliyor: 1,0 "her zamanki düzey" demek.

         "MilkDrop uyumu" açıkken oranlar MilkDrop'un KENDİ zincirinden
         geliyor (`MilkdropBands`: hizalanmış dalga biçimi, kendi FFT'si,
         kendi bantları ve ortalamaları). Kapalıyken ya da zaman verisi
         yoksa eski yol: görselleştiricinin bantları `MilkdropAudio` ile
         orana çevriliyor. Kullanılmayan yolun durumu atılıyor; anahtar
         yeniden açılınca dakikalar önceki ortalamalarla değil, yeniden
         tohumlanarak başlasın.

         BANTLAR SOL KANALI OKUYOR: MilkDrop kendi çözümlemesini
         `fWaveform[0]` üzerinden yapıyor (plugin.cpp:6875-6884), yani
         hizalandıktan SONRAKİ sol kanal. Burada iki kanalın ortalaması
         ve hizalanmamış hâli okunuyordu. Hizalayıcı yoksa (eski kaynak)
         bayt dizisi yolu duruyor. */
      const MDA = window.SVMilkdropAudio;
      const tbA = audio.timeBytes;
      let a;
      if (this._wantAcc !== false && tbA && tbA.length >= MDA.SPEC_IN) {
        this._audioNorm = null;
        if (!this._bands) this._bands = new MDA.MilkdropBands();
        a = this._bands.update(step, this._waves ? this._waves.left : tbA);
      } else {
        this._bands = null;
        if (!this._audioNorm) this._audioNorm = new MDA.MilkdropAudio();
        a = this._audioNorm.update(step, {
          bass: audio.bass, mid: audio.mid, treb: audio.treble,
        });
      }
      /* Sert geçişin baktığı değerler DUYARLILIKTAN ÖNCE: MilkDrop koşulu
         `imm_rel` ile kuruyor (milkdropfs.cpp:888), yani presetlerin gördüğü
         ham oranla. Duyarlılık kaydırıcısı eşiği sessizce değiştirmemeli;
         eşiğin kendi ayarı var. */
      this._rel = { bass: a.bass, mid: a.mid, treb: a.treb };

      /* Duyarlılık oranı doğrudan ÇARPAMAZ: girdiyi ölçeklemek ortalamayı da
         ölçekler ve oran değişmeden kalır. Bunun yerine normalden SAPMA
         büyütülüyor, böylece 1,0 = normal sözleşmesi bozulmuyor.
         Varsayılan 0,7'de MilkDrop'un sapmaları %30 küçük çıkıyor;
         MilkDrop'un kendi tepkisi 1'de. */
      const sens = (cfg.visualizer && cfg.visualizer.sensitivity) || 1;
      const gain = (r) => Math.max(0, 1 + (r - 1) * sens);
      const bass = gain(a.bass), mid = gain(a.mid), treb = gain(a.treb);
      const bassA = gain(a.bass_att), midA = gain(a.mid_att), trebA = gain(a.treb_att);

      /* EN-BOY. MilkDrop bunu İKİ AYRI biçimde tutuyor ve ikisi de lazım.

         İçeride kullandığı çift her zaman 1 ya da altında: geniş ekranda
         `aspX = 1`, `aspY = H/W`. Ağın koordinatları, `rad` ve `ang` bu
         çiftle hesaplanıyor. Shader'a giden `aspect` de bu çift artı
         tersleri (`.zw`).

         Denklem dilindeki `aspectx`/`aspecty` ise bunların TERSİ — MilkDrop
         kaynağında `var_pf_aspectx = m_fInvAspectX` diye yazıyor. Yani
         geniş ekranda preset `aspectx = 1`, `aspecty = W/H` görüyor.

         Bizde ikisi YER DEĞİŞTİRMİŞTİ: büyük olan sayı `aspectx`e
         veriliyordu. Ters değil, takas — `aspectx * x` yazan bir preset
         düzeltmeyi yanlış eksene uyguluyordu. Korpusta %11,2'si denklemde,
         %25,7'si shader'da en-boy okuyor. */
      const aspX = GH > GW ? GW / GH : 1;
      const aspY = GW > GH ? GH / GW : 1;
      this._aspX = aspX; this._aspY = aspY;
      const accAsp = this._wantAcc !== false;
      const aspectx = accAsp ? 1 / aspX : (GW >= GH ? GW / GH : 1);
      const aspecty = accAsp ? 1 / aspY : (GW >= GH ? 1 : GH / GW);

      /* `progress` MilkDrop 2'deki anlamıyla: presetin PLANLANAN ömrünün ne
         kadarı geçti (shared/milkdrop-cycle.js). Geçişte eski preset de
         AYNI değeri görüyor: MilkDrop iki durumu eklentinin tek
         başlangıç/bitiş çiftiyle besliyor (milkdropfs.cpp:476, 3710).
         Uyum kapalıyken eski yer tutucu. Korpusta 23 preset denklemde
         okuyor; 10'u "geçişten önceki son %1'de söndür" için
         (`above(progress, 0.99)`), ki yer tutucu bunu on saniyede bir
         tetikliyordu. */
      const accProg = this._wantAcc !== false;
      const progress = accProg
        ? (this.cycle ? this.cycle.progress(this._cycleMd(cfg)) : 0)
        : (this.presetTime * 0.1) % 1;
      const fpsNow = 1 / Math.max(1e-3, step);
      const inputs = {
        time: this.time,
        frame: this.frameNo,
        fps: fpsNow,
        bass, mid, treb,
        bass_att: bassA, mid_att: midA, treb_att: trebA,
        progress,
        meshx: this.meshX, meshy: this.meshY,
        mouse_x: this.mouse.x, mouse_y: this.mouse.y, mouse_down: this.mouse.down,
        aspectx, aspecty,
        /* pixelsx/pixelsy: çıkışın piksel ölçüsü. Havuzda yoktu, yani
           okuyan preset sıfır görüyordu — bir piksele bölmek isteyen
           satır sonsuza gidiyordu. Korpusta 178 preset (%1,7) okuyor. */
        pixelsx: GW, pixelsy: GH,
      };
      const wantsExt = (pr) => !!(pr && pr.extIn && pr.extIn.length);
      const ext = wantsExt(this.preset) || wantsExt(this.oldPreset) ? this._extInputs() : null;
      this.preset.frame(inputs, ext);
      const base = this.preset.captureBase();

      /* GEÇİŞ: eski presetin kare denklemleri de koşuyor. Kendi zamanı ve
         kendi ilerlemesiyle — MilkDrop da iki durumu ayrı saatlerle
         besliyor. Sonra hareket ETMEYEN değişkenler karıştırılıp yeni
         presetin havuzuna yazılıyor; hareket edenler ağ düzeyinde
         karışıyor. */
      if (this.oldPreset) {
        this.oldTime += step;
        this.oldPresetTime += step;
        if (this.blendFrozen != null) this.blendProg = this.blendFrozen;
        else {
          this.blendProg += step / Math.max(1e-3, this.blendDur);
          this._alignBlend(Date.now());
        }
        if (this.blendProg >= 1) {
          this._dropOld();
        } else {
          const oi = Object.assign({}, inputs, {
            time: this.oldTime,
            progress: accProg ? progress : (this.oldPresetTime * 0.1) % 1,
          });
          this.oldPreset.frame(oi, ext);
          this.oldPreset.captureBase();
          this._blendScalars();
        }
      }

      /* Sprite'ların okunur değişkenleri (#577): presetle aynı bantlar ve
         kare hızı. `progress` ise presetin ömrü DEĞİL, geçişin ilerlemesi —
         MilkDrop sprite'a harmanın ilerlemesini veriyor (belge "presetin
         ilerlemesi" diyor; kaynak geçerli). Harman yokken 1: MilkDrop son
         değeri, 1'in biraz üstünü tutuyor. */
      // Tıklama iki kare görünüyor (BeatDrop)
      if (this.mouse.click > 0) this.mouse.click--;
      this._spriteIn = {
        time: this.time, frame: this.frameNo, fps: fpsNow,
        progress: this.oldPreset ? this.blendProg : 1,
        bass, mid, treb, bass_att: bassA, mid_att: midA, treb_att: trebA,
      };

      const src = this.targets[this.cur];
      const dst = this.targets[1 - this.cur];
      this.cur = 1 - this.cur;

      /* HAREKET VEKTÖRLERİ WARP'IN KAYNAĞINA, warp'tan ÖNCE (#752).
         MilkDrop onları VS0'a, yani warp'ın okuyacağı önceki kareye
         çiziyor (milkdropfs.cpp:950-965) ve ağı ANCAK SONRA bu kare için
         yeniden hesaplıyor (`ComputeGridAlphaValues`, 1006). Yani vektörler
         bir önceki karenin ağını okuyor; warp'tan bir kez geçip `decay` kadar
         sönüyor, şekil ve dalgaların altında kalıyor, blur ve dokulu
         şekiller de onları görüyor. Motor onları warp'tan sonra doğrudan
         karenin üstüne çiziyordu: ölçüldü, `decay = 0` olan bir presette
         MilkDrop hiç vektör göstermezken motor 4136 piksel çiziyordu. İlk
         karede ağ henüz yok; o kare atlanıyor. */
      if (this._wantAcc !== false) {
        if (this._meshBuilt) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, src.fb);
          gl.viewport(0, 0, GW, GH);
          this._drawMotionVectors(gl, GW, GH);
        }
      }

      this._buildWarpMesh();
      this._meshBuilt = true;

      const ctx = {
        w: GW, h: GH, aspectx, aspecty, aspX, aspY,
        time: this.time, fps: fpsNow, frame: this.frameNo,
        progress,
        presetTime: this.presetTime, P: this.preset, rand: this.randPreset,
        bass, mid, treb, bass_att: bassA, mid_att: midA, treb_att: trebA,
        /* SHADER'DAKİ `vol` ve `vol_att`. include.fx:62 ve :66 bunları
           `_c3.w` ve `_c4.w` diye tanımlıyor; milkdropfs.cpp:3732-3733 o
           bileşeni şöyle dolduruyor:
               0.3333f * (mdsound.imm_rel[0], mdsound.imm_rel[1], mdsound.imm_rel[2])
           Parantezin içi bir VİRGÜL İŞLECİ ve yalnız son terimi veriyor: yani
           MilkDrop'ta shader `vol`ü 0,3333 × treb, `vol_att`ı 0,3333 ×
           treb_att — üç bandın ortalaması değil. Bir hata, ama presetler bu
           değere göre yazılıp ayarlandı: korpusta 96 preset (%0,93) shader'da
           `vol` ya da `vol_att` okuyor. Uyum açıkken birebir o; kapalıyken
           eski ortalama. Denklem dilinde `vol` MilkDrop'ta hiç yok — orada
           yazarın kendi değişkeni. */
        vol: this._wantAcc !== false ? 0.3333 * treb : (bass + mid + treb) / 3,
        vol_att: this._wantAcc !== false ? 0.3333 * trebA : (bassA + midA + trebA) / 3,
      };
      const oldCtx = this.oldPreset ? Object.assign({}, ctx, {
        time: this.oldTime,
        progress: accProg ? progress : (this.oldPresetTime * 0.1) % 1,
        presetTime: this.oldPresetTime,
        P: this.oldPreset,
        rand: this.oldRandPreset || this.randPreset,
      }) : null;

      this._updateFft(audio, step);
      this._updateWave(audio);

      /* --- 2b. ARKA ÇİZİM (#1342): `bDrawBack` şekil ve dalgaları önceki
         kareye, hareket vektörlerinden sonra, warp'tan önce. */
      if (this._wantAcc !== false) this._drawBack(gl, src, audio, GW, GH, oldCtx);

      // --- 3. WARP GEÇİŞİ
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.verts);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, GW, GH);
      gl.disable(gl.BLEND);
      /* GECISTE IKI CIZIM: once eski preset MAT, sonra yeni preset dugum
         alfasiyla ustune. Sonuc `eski*(1-a) + yeni*a`.

         MilkDrop'un dort durumlu dali burada da aynen var ve iki durumda
         IKINCI CIZIM HIC YOK: ikisinin de warp shader'i yoksa karisim
         zaten agin UV'lerinde olup bitiyor, ustune ikinci bir mat cizim
         yapmak sadece israf olurdu. */
      const bothFixed = !this.warpPreset && (!oldCtx || !this.oldWarpPreset);
      if (oldCtx && !bothFixed) {
        this._drawWarpPass(gl, src, this.oldWarpPreset, oldCtx, step);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._drawWarpPass(gl, src, this.warpPreset, ctx, step);
        gl.disable(gl.BLEND);
      } else {
        this._drawWarpPass(gl, src, this.warpPreset, ctx, step);
      }

      /* --- 4. BLUR ZİNCİRİ: kaynağı `src`, yani ÖNCEKİ karenin tamamlanmış
         görüntüsü — warp'ın üstüne o karede çizilmiş şekiller, dalgalar ve
         kenarlıklar dâhil.

         MilkDrop `BlurPasses()`i warp'tan sonra çağırıyor ama kaynak olarak
         warp'ın ÇIKTISINI değil GİRDİSİNİ veriyor; kendi yorumu da bunu
         söylüyor (milkdropfs.cpp:1479-1481):
             // Note: Warped blit just rendered from VS0 to VS1.
             SetTexture(0, (i == 0) ? m_lpVS[0] : m_lpBlur[i - 1]);
         Tamponlar kare SONUNDA takas ediliyor (1149-1151), dolayısıyla
         `m_lpVS[0]` bir önceki karenin son hâli. Bizde `this.cur` her
         karede dönüyor, yani `src` tam olarak o tampon — dokulu şekillerin
         beslendiği kaynağın (`_shapeSrcTex`) aynısı.

         Daha önce `dst.tex` veriyorduk: içerik aynı şekilleri taşıyor ama
         bir kez FAZLA warp'lanmış oluyordu. Sonucu, güçlü zoom ya da dönüş
         taşıyan presetlerde bloom'un yerinde durmayıp akış boyunca
         sürüklenmesi ve decay kadar sönmesiydi. Korpusun %71,3'ü GetBlur
         okuduğu için etki geniş.

         Konum değişmiyor ve değişmemeli: warp geçişi bu satırdan ÖNCE
         olduğu için warp shader'ı bir önceki karede üretilmiş bulanık
         dokuları örnekliyor, comp shader'ı ise bu karede üretilenleri.
         MilkDrop'ta da gecikme aynen böyle (1021 warp, 1058 blur, 1099
         comp).

         KAÇ KADEME: yalnızca yaşayan shader'ların okuduğu kadar. MilkDrop
         sayacı warp'ın BU kareki, comp'un BİR ÖNCEKİ kareki kullanımının
         birleşimini taşıyor; tek preset koşarken ikisi aynı preset olduğu
         için bu `max(warp, comp)` demek. Geçişte dört aşama da yaşıyor,
         hepsi hesaba katılıyor. */
      this._buildBlur(src.tex, this._blurNeed());

      /* --- 5. Çizimler, warp'ın üstüne. MilkDrop'un sırası: önce şekiller,
         sonra custom dalgalar, en son varsayılan dalga formu. Sıra görünür:
         toplamalı bir şekil kendinden sonra çizilen dalgayı yıkamaz. */
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, GW, GH);
      /* Dalga örnekleri kare başına BİR KEZ, çizimlerden önce: özel
         dalgalar geçişte iki preset için iki kez çiziliyor. Hizalamanın
         kendisi karenin başında, bantlardan önce ilerletildi. */
      /* Ölçek ve yumuşatma uyum açıkken DOSYADAN, geçişte doğrusal karışarak
         (milkdropfs.cpp:909-912): MilkDrop onları denklemlere açmıyor ve
         yazılmamışsa 1 ile 0,75 kullanıyor. Havuzdan okumak yumuşatmayı
         yazmayan dosyada 0 veriyordu. */
      const accW = this._wantAcc !== false;
      this._waveSamples(audio,
        accW ? this._fileVal('fwavescale', 1) : this.preset.get('wave_scale'),
        accW ? this._fileVal('fwavesmoothing', 0.75) : this.preset.get('wave_smoothing'));
      /* Dokulu şekiller ÖNCEKİ kareyi örnekliyor. Şu an yazdığımız hedefi
         okumak tanımsız davranış: aynı dokudan okurken aynı dokuya yazmak
         sürücüye göre değişen çöp verir. MilkDrop da şekli sampler_main
         üzerinden, yani warp'a girdi olan kareden besliyor. */
      this._shapeSrcTex = src.tex;
      /* MilkDrop 3'ün gömülü sprite'ları (#1342): kod karede bir kez, sonra
         katmanına göre — 0 şekillerden önce, 1 şekillerden, 2 özel
         dalgalardan, 3 ana dalgadan sonra; 4 en üstte (_drawSprites). */
      this._embStep();
      this._drawEmbLayer(gl, 0, dst, GW, GH);
      /* ŞEKİLLER ve DALGALAR geçişte İKİ presetten de çiziliyor, alfaları
         ilerlemeyle ölçeklenerek: yeni preset `ilerleme`, eski preset
         `1 - ilerleme`. MilkDrop'ta da `alpha_mult` tam olarak bu ve HAM
         ilerlemeyi kullanıyor, kosinüs eğrisini değil.

         Sıra eski-önce: geçişin sonunda yeni presetin şekilleri üstte
         kalıyor. */
      if (oldCtx) {
        this._drawShapes(gl, GW, GH, this.oldPreset, 1 - this.blendProg);
      }
      this._drawShapes(gl, GW, GH, this.preset, oldCtx ? this.blendProg : 1);
      this._drawEmbLayer(gl, 1, dst, GW, GH);
      // Bütün şekiller bütün dalgalardan önce: yeni presetin şekli giden dalgayı örtmesin
      if (oldCtx) this._drawCustomWaves(gl, audio, this.oldPreset, 1 - this.blendProg);
      this._drawCustomWaves(gl, audio, this.preset, oldCtx ? this.blendProg : 1);
      this._drawEmbLayer(gl, 2, dst, GW, GH);
      /* VARSAYILAN DALGA geçişte de TEK kez çiziliyor ve bu MilkDrop'un
         kendi davranışı: rengi, alfası, konumu ve gizemi zaten
         karıştırılmış değerler, `wave_mode` ise karışmıyor.

         BİLEREK EKSİK: MilkDrop iki presetin dalga MODU farklıysa iki
         şekli düğüm düğüm birbirine dönüştürüyor (`its = 2`, v2'yi v1'in
         nokta sayısına yeniden örnekleyip konumları karıştırıyor). Onu
         yapmıyoruz — modlar farklıysa geçiş boyunca yeni presetin modu
         görünüyor. Ölçüsü: yalnız iki presetin dalga modu farklıysa ve
         yalnız geçiş süresince. */
      this._frameAudio = audio;
      this._drawWaveModes(gl, GW, GH);
      this._drawEmbLayer(gl, 3, dst, GW, GH);
      // Uyum kapalıyken eski sıra: çizimlerden sonra, birleştirmeden önce.
      if (this._wantAcc === false) this._drawMotionVectors(gl, GW, GH);
      /* Merkez karartma ve kenarlıklar EN SON: MilkDrop'ta da sıra bu.
         Daha önce çizilseler dalga ve şekiller üstlerini kapatırdı. */
      this._drawDarkenCenter(gl, GW, GH);
      this._drawBorders(gl);
      // Doku yakalama yuvaları karenin bitmiş görüntüsüyle (#1342)
      if (this._wantAcc !== false) this._captureEnd(src, dst);

      /* --- 6. COMP GEÇİŞİ.

         Flaş sınırlama KAPALIYKEN doğrudan ekrana; açıkken bir ara dokuya,
         çünkü sınırlayıcı kareyi bir önceki kareyle karşılaştırmak zorunda
         ve ekranı okuyamaz. Kapalı hâlde tek bir ek geçiş, tek bir ek
         doku yok — özelliği kullanmayan onu ödemiyor. */
      const fl = (this._flashLimit && this.flashProg) ? this._ensureFlash(GW, GH) : null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fl ? fl.raw.fb : null);
      gl.viewport(0, 0, GW, GH);
      gl.disable(gl.BLEND);
      /* Warp'takinin aynısı: ikisinin de birleştirme shader'ı yoksa tek
         çizim yetiyor, çünkü sabit yolun bütün girdileri (gamma, eko,
         parlatma anahtarları) zaten karıştırılmış değerler. */
      const compBothFixed = !this.compPreset && (!oldCtx || !this.oldCompPreset);
      if (oldCtx && !compBothFixed) {
        this._drawCompPass(gl, dst, this.oldCompPreset, oldCtx, src);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._drawCompPass(gl, dst, this.compPreset, ctx, src);
        gl.disable(gl.BLEND);
      } else {
        this._drawCompPass(gl, dst, this.compPreset, ctx, src);
      }

      /* SPRITE'LAR (#577) birleştirilmiş görüntünün ÜSTÜNE — MilkDrop'ta
         karenin son çizimi. Flaş sınırlayıcıdan ÖNCE: yanıp sönen bir
         sprite da sınırlamadan geçsin (#588). `burn` açık olanlar ayrıca
         `dst`e, yani bir sonraki karenin warp kaynağına basılıyor. */
      this._drawSprites(gl, dst, fl ? fl.raw.fb : null, GW, GH);

      if (fl) this._flashPass(gl, fl, GW, GH, step);

      const c = this.ctx;
      c.clearRect(0, 0, W, H);
      c.imageSmoothingEnabled = true;
      c.drawImage(this.gl2, 0, 0, W, H);
      this._coverW = W;
      this._coverH = H;
    }

    /* Katman yığını soruyor (#560, madde 8): son kare tuvalin tamamını
       opak kapladı mı? Kapladıysa alttaki katmanları çizmek boşuna.
       Kopyalanan bağlam `alpha: false`, yani başarılı her kare opak.
       Tuval o kareden sonra yeniden boyutlandıysa boş (tuval boyutu
       yazılınca temizleniyor); motor kurulamadıysa `_fallback` yarı
       saydam bir yazı bırakıyor. İkisinde de örtmüyor. */
    covers() {
      const c = this.canvas;
      return !this._disposed && !!c && c.width > 0 && this._coverW === c.width && this._coverH === c.height;
    }

    /* Tek bir warp çizimi. Presetin shader'ı varsa onunla, yoksa sabit
       yolla — geçişte bu ikisi karışık da olabiliyor (eski presetin
       shader'ı var, yeninin yok gibi) ve MilkDrop'ta da öyle.

       Ağ tamponu ÇAĞIRAN tarafından yüklendi: iki çizim de aynı düğümleri
       kullanıyor, çünkü UV'ler zaten karıştırılmış hâlde duruyor. */
    _drawWarpPass(gl, src, prog, ctx, step) {
      if (prog) {
        gl.useProgram(prog.prog);
        this._bindTextures(src.tex, prog.locs);
        this._setPresetUniforms(prog.locs, ctx);
      } else {
        gl.useProgram(this.warpFixed);
        /* Geçişte sarma eşiği atlama noktası (#580), uyum kapalıyken 0,5.
           Eksen başına sarma (#1342) yalnız bu yolda ve uyum açıkken: MilkDrop
           1.05 beta onu shader'sız warp'ın örnekleyicisine uyguluyor. */
        const axes = this._wantAcc !== false;
        this._bindMain(src.tex, this.oldPreset && axes ? this._snapPoint() : 0.5, axes);
        gl.uniform1i(this.locWarpFixed.uPrev, 0);
        gl.uniform1f(this.locWarpFixed.uQuant, this._wantAcc !== false ? 255 : 0);
        /* `decay` artik dosyadaki fDecay ile eslesiyor. Eskiden bulunamayip
           0,98'e dusuyordu; 0,5 yazan bir preset sonmek yerine birikiyordu.

           KARE HIZI DUZELTMESI: MilkDrop decay'i kare BASINA uyguluyor ve
           kare hizina gore duzeltmiyor. Presetler de o donemin ~30 fps'inde
           yazilmis. 60 fps'te ayni sayiyi kullanmak saniyede iki kat sondurup
           goruntuyu presetin istediginden cok daha karanlik birakiyor —
           olcerek gorduk. Ussu kare suresiyle olceklemek, saniyedeki sonme
           miktarini kare hizindan bagimsiz kiliyor.

           GECISTE decay HER ZAMAN yeni presetin havuzundan okunuyor: orada
           duran deger zaten iki presetin karisimi (MilkDrop da tek bir
           karistirilmis decay kullaniyor). */
        /* `decay` de COLOR_NORM'dan geçiyor (milkdropfs.cpp:1795) — bir
           tepe rengi olarak taşındığı için. Kenetlemiyor, SARIYOR:
           `decay = 50,95` yazan `Syst3mFailur - satanic ring V2`
           MilkDrop'ta 0,753 alıyor, 1,0 değil. Biz 1'e kenetliyorduk, yani
           o preset hiç sönmüyordu. Korpusta 36 preset (%0,3) böyle. */
        const decay = window.SVMilkdrop.colorNorm(this.preset.get('decay'));
        /* SIFIR GEÇERLİ BİR DEĞER: "iz bırakma" demek. Burada
           `decay > 0 ? decay : 0.98` vardı ve sıfırı "bulunamadı" sayıp
           ağır bir ize çeviriyordu. Havuzun `has`i ikisini ayırıyor:
           korpusta decay'i HİÇ yazmayan 1 preset var (varsayılan 0,98 onun
           hakkı), sonunda sıfıra inen 225 preset (%2,17) var ve onlar
           istemedikleri izi alıyordu. */
        const yazdi = this.preset.pool.has('decay');
        const raw = yazdi ? Math.max(0, Math.min(1, decay)) : 0.98;
        const fps = 1 / Math.max(1e-3, step);
        gl.uniform1f(this.locWarpFixed.uDecay, Math.pow(raw, REF_FPS / Math.max(1, fps)));
        /* Kanal başına sönüm (#1342): düğüm tamponu, kare hızı düzeltmesi
           shader'da aynı üsle. Kapalıyken öznitelik dizisi kapalı. */
        gl.uniform1f(this.locWarpFixed.uDecayVtx, this._decayOn ? 1 : 0);
        gl.uniform1f(this.locWarpFixed.uDecayExp, REF_FPS / Math.max(1, fps));
        gl.bindVertexArray(this.vao);
        if (this._decayOn) {
          gl.bindBuffer(gl.ARRAY_BUFFER, this.decayVbo);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.decayVerts);
          gl.enableVertexAttribArray(6);
        } else {
          gl.disableVertexAttribArray(6);
        }
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
        gl.disableVertexAttribArray(6);
        gl.bindVertexArray(null);
        // Eksen başına sarma dokunun kendi durumu: sonraki okuyuculara sızmasın
        if (axes) this._bindMain(src.tex, this.oldPreset ? this._snapPoint() : 0.5);
        return;
      }
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
    }

    /* Tek bir birleştirme çizimi. Tam ekran üçgeni yerine WARP AĞI
       kullanılıyor: geçişin karışım oranı düğüm başına değişiyor ve tek
       üçgende taşınamaz. Geçiş yokken bütün düğümlerin alfası 1, yani
       sonuç eskisiyle birebir aynı — sadece üç köşe yerine ağ kadar
       üçgen çiziliyor. */
    /* COMP SHADER'I `sampler_main` olarak ÖNCEKİ KAREYİ okuyor (#560).
       MilkDrop her preset shader'ında `main`i `TEX_VS`e bağlıyor
       (plugin.cpp:2415-2418) ve `TEX_VS` her zaman `m_lpVS[0]`
       (milkdropfs.cpp:3678-3679). Comp çalışırken `m_lpVS[0]` hâlâ warp'ın
       girdisi, yani bir önceki karenin tamamlanmış görüntüsü; tamponlar kare
       SONUNDA takas ediliyor (1149-1151). Blur zinciri de aynı tampondan
       (1481), yani comp'ta `main` ile `GetBlur` AYNI kareyi gösteriyor.
       Shader'sız comp ise `m_lpVS[1]`i, bu kareyi gösteriyor (3803).

       Motor comp shader'ına `dst`i, bu kareyi veriyordu: blur bir önceki
       kareden geldiği için ana görüntüyle blur arasında bir karelik kayma
       vardı. Hızlı hareket eden şekillerde parıltı geride kalıyor, `main -
       blur` ile kenar bulan presetlerde kalın, renkli kenarlar çıkıyordu.
       Ölçüldü (sabit hızla kayan beyaz daire, comp'ta kırmızı = main, yeşil
       = blur1): MilkDrop'ta iki kanal üst üste, bizde yeşil bir kare geride.
       Uyum kapalıyken eski davranış (bu kare) duruyor. */
    _drawCompPass(gl, dst, prog, ctx, src) {
      if (prog) {
        gl.useProgram(prog.prog);
        this._bindTextures(this._wantAcc !== false && src ? src.tex : dst.tex, prog.locs);
        this._setPresetUniforms(prog.locs, ctx);
      } else {
        gl.useProgram(this.compFixed);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, dst.tex);
        gl.uniform1i(this.locComp.uSrc, 0);
        /* Sabit yolun girdileri geçişte de YENİ presetin havuzundan
           geliyor; oradaki değerler `_blendScalars` tarafından zaten
           karıştırılmış ya da atlatılmış durumda. */
        const Pp = this.preset;
        const acc = this._wantAcc !== false;
        if (acc) {
          const f = this._fixedCompInputs(Pp);
          /* Dört köşe rengi de burada: MilkDrop tam ekran dörtgenini bu
             renklerle çiziyor (milkdropfs.cpp:3857-3884, 3940-3946).
             Korpusta comp shader'ı olmayan 2.128 presetin 631'i sıfırdan
             büyük bir `fShader` yazıyor. Oran DOSYADAN, geçişte doğrusal
             karışarak; renk dizisi paylaşılan tampon, hemen ağırlıklara
             dönüşüyor (çizim başına COLOR_NORM, M.fixedCompWeights). */
          const shade = this._hueCorners(this._fileVal('fshader', 0), this.time);
          const w = window.SVMilkdrop.fixedCompWeights(f.gamma, f.alpha, shade,
            this._compW || (this._compW = { main: new Float32Array(12), echo: new Float32Array(12) }));
          gl.uniform3fv(this.locComp.uWMain, w.main);
          gl.uniform3fv(this.locComp.uWEcho, w.echo);
          gl.uniform1f(this.locComp.uEchoAlpha, w.echoOn ? 1 : 0);
          gl.uniform1f(this.locComp.uEchoZoom, f.zoom);
          gl.uniform1i(this.locComp.uEchoOrient, f.orient);
          const ew = (v) => { const m = window.SVMilkdrop.wrapAxis(v); return m === null ? -1 : m === 'repeat' ? 1 : m === 'mirror' ? 2 : 0; };
          gl.uniform2i(this.locComp.uEchoWrap, ew(Pp.get('x_echo_wrap')), ew(Pp.get('y_echo_wrap')));
        } else {
          const gamma = Pp.get('gamma') || 1;
          gl.uniform1f(this.locComp.uGamma, gamma > 0 ? gamma : 1);
          gl.uniform1f(this.locComp.uEchoAlpha, Pp.get('echo_alpha') || 0);
          gl.uniform1f(this.locComp.uEchoZoom, Pp.get('echo_zoom') || 1);
          gl.uniform1i(this.locComp.uEchoOrient, Math.round(Pp.get('echo_orient') || 0));
          gl.uniform2i(this.locComp.uEchoWrap, -1, -1);
        }
        gl.uniform4f(this.locComp.uFx,
          Pp.get('brighten') ? 1 : 0, Pp.get('darken') ? 1 : 0,
          Pp.get('solarize') ? 1 : 0, Pp.get('invert') ? 1 : 0);
        if (this.locComp.uFxMd2) gl.uniform1f(this.locComp.uFxMd2, acc ? 1 : 0);
      }
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
    }

    /* HAREKET VEKTÖRLERİ (nMotionVectorsX/Y + mv_*).

       MilkDrop warp alanını gösteren küçük çizgilerden bir ızgara çiziyor:
       her ızgara noktasından, o noktanın önceki kareden ÖRNEKLEDİĞİ yere
       doğru bir çizgi. Akışı görünür kılan bu çizgiler bazı presetlerin
       görsel imzası.

       Korpusta presetlerin %92'sinde ızgara açık, ama görünürlüğü `mv_a`
       belirliyor: %8,6'sı dosyada sıfırdan büyük alfa yazıyor, %5,7'si de
       per_frame içinde açıp kapıyor. Motorda hiç çizilmiyorlardı.

       Sıra: çizimlerden SONRA, birleştirmeden ÖNCE — MilkDrop'ta da öyle,
       yani vektörler geri besleme tamponuna giriyor ve sonraki karelerde
       akıp sönüyorlar. Birleştirmeden sonra çizmek onları geri beslemenin
       dışında bırakır ve iz bırakmadan yanıp sönerlerdi. */
    /* bDarkenCenter — ekranın TAM ORTASINI hafifçe karartır.

       Korpusta 711 preset (%6,9) açık bırakıyor ve motor bunu hiç
       okumuyordu. İşi küçük ama belirli: merkeze doğru yakınlaşan
       presetlerde görüntü ortada birikip beyaza doyuyor, bu karartma o
       birikmeyi geri alıyor. Açık olan presetlerde eksikliği "orta nokta
       fazla parlak" diye görünür.

       Biçim MilkDrop'un kendi biçimi: yarım boyu 0,05 olan bir baklava,
       merkezde alfa 3/32 siyah, dört köşesinde alfa 0. Yani sert bir
       leke değil, merkezden dışa sönen bir gölge. En-boy düzeltmesi X'e
       uygulanıyor ki geniş ekranda yamulmasın. */
    _drawDarkenCenter(gl, GW, GH) {
      const P = this.preset;
      if (!P || this._wantAcc === false) return;
      if (!(P.get('darken_center') > 0)) return;
      const aspY = GW > GH ? GH / GW : 1;
      const h = 0.05;
      const d = this.lineData;
      // merkez + dört köşe + ilk köşeye dönüş = altı düğümlü yelpaze
      const pts = [[0, 0], [-h * aspY, 0], [0, -h], [h * aspY, 0], [0, h], [-h * aspY, 0]];
      for (let i = 0; i < pts.length; i++) {
        const k = i * 6;
        d[k] = pts[i][0]; d[k + 1] = pts[i][1];
        d[k + 2] = 0; d[k + 3] = 0; d[k + 4] = 0;
        d[k + 5] = i === 0 ? 3 / 32 : 0;
      }
      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      this._blend(gl, false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, pts.length * 6);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, pts.length);
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }

    /* DIŞ ve İÇ KENARLIK — `ob_*` ve `ib_*`.

       Presetlerin %99,7'si bu değerleri dosyasında taşıyor; 3.100'ü
       (%30,0) görünür bir dış, 1.575'i (%15,2) görünür bir iç kenarlık
       istiyor, per_frame'den sürenlerle birlikte 3.906 preset (%37,8).
       Motor hiç çizmiyordu.

       Halka DÖRT YAMUK olarak çiziliyor, tek bir büyük dikdörtgenin
       üstüne küçüğü değil: köşelerde gönye kesimli, yani saydam bir
       kenarlıkta hiçbir yer iki kez harmanlanmıyor.

       İç kenarlık dıştakinin BİTTİĞİ yerden başlıyor: ikisi de kenardan
       ölçseydi iç kenarlık dışın altına gizlenirdi.

       Kalınlık her eksende ekranın kendi oranı — MilkDrop da böyle. Geniş
       ekranda yan şeritler üst/alttakinden fiziksel olarak daha kalın
       görünür; en-boy düzeltmesi eklemek burada MilkDrop'tan ayrılmak
       olurdu. */
    _drawBorders(gl) {
      const P = this.preset;
      if (!P || this._wantAcc === false) return;
      /* Kenarlık rengi de COLOR_NORM'dan geçiyor (milkdropfs.cpp:3245-3248):
         kenetleme değil, 256'ya göre sarma. */
      const cn = window.SVMilkdrop.colorNorm;
      /* MilkDrop'un geometrisi (milkdropfs.cpp:3226-3284, #580): şerit
         kırpma uzayında `1 − kalınlık`tan `1`e (iç kenarlık dışınkinin
         içinden: `1 − ob − ib`den `1 − ob`ye), dört kenarda gönye kesimli
         dört yamuk; kalınlıklar sınırlanmıyor ve eşik HAM saydamlıkta
         (a > 0,001, renk sarmasından önce). Önceki çizim kalınlığı 0..1'e
         kısıyor, eksi kalınlığı atlıyor ve eşiği sarılmış saydamlığa
         uyguluyordu: korpusu 30 kare koşturunca per_frame'in ürettiği
         değerlerle 31 presette dış, 13'ünde iç kenarlık eksi kalınlıkla
         (içte eksi kalınlık dış şeridin üstüne binen görünür bir şerit),
         29'unda eşik farkı, 7'sinde 1'i aşan kalınlık (şeritler ortada üst
         üste biniyor) çıkıyordu. */
      const rings = window.SVMilkdrop.borderRings(+P.get('ob_size'), +P.get('ib_size'), +P.get('ob_a'), +P.get('ib_a'));
      let used = false;
      const d = this.lineData;
      for (const r of rings) {
        const c = r.ring === 0
          ? [cn(P.get('ob_r')), cn(P.get('ob_g')), cn(P.get('ob_b')), cn(P.get('ob_a'))]
          : [cn(P.get('ib_r')), cn(P.get('ib_g')), cn(P.get('ib_b')), cn(P.get('ib_a'))];
        let n = 0;
        for (const [x, y] of r.verts) {
          const k = n * 6;
          d[k] = x; d[k + 1] = y;
          d[k + 2] = c[0]; d[k + 3] = c[1]; d[k + 4] = c[2]; d[k + 5] = c[3];
          n++;
        }
        if (!used) {
          gl.useProgram(this.lineProg);
          gl.bindVertexArray(this.lineVao);
          this._blend(gl, false);
          used = true;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 6);
        gl.drawArrays(gl.TRIANGLES, 0, n);
      }
      if (used) {
        gl.bindVertexArray(null);
        gl.disable(gl.BLEND);
      }
    }

    _drawMotionVectors(gl, GW, GH) {
      const P = this.preset;
      if (!P) return;
      const a = +P.get('mv_a');
      if (!isFinite(a) || a <= 0.002) return;
      const acc = this._wantAcc !== false;
      const rawX = +P.get('mv_x'), rawY = +P.get('mv_y');
      /* SAYI KESİLİYOR ve KESİRLİ KISIM ARALIĞA GİRİYOR (milkdropfs.cpp:
         1187-1192): `mv_x = 12,5` on iki sütun demek, ama sütunlar
         yarım aralık kaydırılmış bir ızgaraya oturuyor. Üst sınırlar da
         ayrı: X'te 64, Y'de 48. Motor yuvarlıyor ve ikisini de 64'te
         kesiyordu. */
      let NX = acc ? Math.trunc(rawX) : Math.round(rawX);
      let NY = acc ? Math.trunc(rawY) : Math.round(rawY);
      let fdx = acc ? rawX - NX : 0;
      let fdy = acc ? rawY - NY : 0;
      if (NX > 64) { NX = 64; fdx = 0; }
      if (NY > (acc ? 48 : 64)) { NY = acc ? 48 : 64; fdy = 0; }
      if (!(NX >= 1) || !(NY >= 1)) return;
      if (!(fdx >= 0)) fdx = 0; else if (fdx > 1) fdx = 1;
      if (!(fdy >= 0)) fdy = 0; else if (fdy > 1) fdy = 1;
      // En kısa iz bir teksel (milkdropfs.cpp:1225): duran bir alanda bile görünür
      const minLen = 1 / Math.max(1, GW);
      const len = +P.get('mv_l');
      const dx0 = +P.get('mv_dx') || 0;
      const dy0 = +P.get('mv_dy') || 0;
      /* milkdropfs.cpp:1235-1238 — hareket vektörünün dört kanalı da
         COLOR_NORM'dan geçiyor. */
      const cn = window.SVMilkdrop.colorNorm;
      const r = cn(P.get('mv_r')), g = cn(P.get('mv_g')), b = cn(P.get('mv_b'));
      const al = cn(a);
      const L = isFinite(len) ? len : 1;

      const v = this.verts;
      const n = this.meshX + 1;
      /* Izgara noktasındaki warp'ı ağdan iki doğrusal ara değerle okuyor.
         En yakın düğümü almak, ağdan seyrek ızgaralarda vektörleri
         basamaklı gösteriyor. */
      const sampleUV = (x, y, out) => {
        const fx = Math.max(0, Math.min(this.meshX, x * this.meshX));
        const fy = Math.max(0, Math.min(this.meshY, y * this.meshY));
        const i0 = Math.min(this.meshX - 1, Math.floor(fx));
        const j0 = Math.min(this.meshY - 1, Math.floor(fy));
        const tx = fx - i0, ty = fy - j0;
        const o00 = (j0 * n + i0) * VSTRIDE;
        const o10 = (j0 * n + i0 + 1) * VSTRIDE;
        const o01 = ((j0 + 1) * n + i0) * VSTRIDE;
        const o11 = ((j0 + 1) * n + i0 + 1) * VSTRIDE;
        const mix = (p, q, t) => p + (q - p) * t;
        out[0] = mix(mix(v[o00 + 2], v[o10 + 2], tx), mix(v[o01 + 2], v[o11 + 2], tx), ty);
        out[1] = mix(mix(v[o00 + 3], v[o10 + 3], tx), mix(v[o01 + 3], v[o11 + 3], tx), ty);
      };

      const d = this.lineData;
      const uv = this._mvUV || (this._mvUV = [0, 0]);
      let count = 0;
      const push = (x, y) => {
        const k = count * 6;
        d[k] = x * 2 - 1;
        d[k + 1] = this._toClipY(y);
        d[k + 2] = r; d[k + 3] = g; d[k + 4] = b; d[k + 5] = al;
        count++;
      };

      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      this._blend(gl, false);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      /* Tampon dolunca BOŞALTILIYOR, kesilmiyor: 64x48'lik bir ızgara 3072
         vektör demek ve çizgi tamponu 512 düğümlük. Kesmek ızgaranın
         yalnızca üst şeridini çizerdi. */
      const flush = () => {
        if (count < 2) { count = 0; return; }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, count * 6);
        /* UYUM AÇIKKEN MILKDROP'UN İZİ, çizgi biçimi ne olursa olsun (#752).
           MilkDrop vektörleri KALINLAŞTIRMIYOR (milkdropfs.cpp:1314, tek bir
           LINELIST çizimi) ve tamponu pencere boyunda: `nTexSize` varsayılanı
           -1, yani "pencere kadar" (BeatDrop plugin.cpp:949, MilkDrop 2.25
           plugin.cpp:498). Bir teksel orada da bir piksel. Eski `smooth`
           şişirmesi çizgiyi 1440 genişlikte 4,5 teksele çıkarıyordu; vektörler
           artık warp'ın kaynağına çizildiği için o ışık geri beslemeye de
           giriyor. Artık `smooth` ve `thin` biçiminde şerit MilkDrop'un
           iziyle ve ışığıyla çiziyor (`_aaSetup`); bir teksellik durgun izi
           de basıyor (16x12 izde 418 piksel, MilkDrop'ta 365; düz
           `gl.LINES` 166). `milkdrop` biçimi ham, tek geçişli çizgi. Ölçüldü (1440x896, düzeltilmiş MilkDrop'a kaba
           fark): dörtlü alan eski `smooth`ta 6,78, şimdi 1,53; negatif
           kaydırılmış ızgara 2,47 -> 0,29. Korpusta 884 preset (%8,6)
           hareket vektörü çiziyor. */
        this._strip(gl, gl.LINES, d, count, -1, GW, GH, 1, { its: 1 });
        count = 0;
      };
      for (let j = 0; j < NY; j++) {
        /* IZGARA MilkDrop'un ızgarası: (j + 0,25) / (NY + kesir + 0,25 - 1)
           (milkdropfs.cpp:1244, 1256). Ekranın bir kenarından ötekine
           uzanıyor; motorunki hücre ortalarına oturuyordu, yani alan yarım
           hücre içeri çekilmiş ve aralıkları başka çıkıyordu.

           DİKEY YÖN: MilkDrop'un 2B izdüşümü y'yi çeviriyor
           (support.cpp:179, `D3DXMatrixOrthoLH(.., 2, -2, ..)`), yani `fy`
           ekranda YUKARIDAN AŞAĞI. Bizim çizim y'miz `_toClipY` yüzünden
           AŞAĞIDAN YUKARI (şekil ve dalga y'si gibi): `1 - fy` ikisini
           eşliyor. Ölçüldü: satırlar MilkDrop'unkilerle aynı piksellerde. */
        const fy = acc ? (j + 0.25) / (NY + fdy + 0.25 - 1) - dy0 : 0;
        if (acc && !(fy > 0.0001 && fy < 0.9999)) continue;
        const y = acc ? 1 - fy : (j + 0.5) / NY + dy0;
        for (let i = 0; i < NX; i++) {
          const fx = acc ? (i + 0.25) / (NX + fdx + 0.25 - 1) + dx0 : 0;
          if (acc && !(fx > 0.0001 && fx < 0.9999)) continue;
          const x = acc ? fx : (i + 0.5) / NX + dx0;
          if (!acc && (x < 0 || x > 1 || y < 0 || y > 1)) continue;
          /* MİLKDROP'TAKİ GİBİ AYNALI (#750, seçenek). MilkDrop vektörü
             ekrandaki yerine çiziyor ama `ReversePropagatePoint`'i ağın
             aynalanmış satırında (`1 - y`) okuyor ve dikey farkı ters
             uyguluyor (milkdropfs.cpp ~1537; BeatDrop bunu 14.10'da
             düzeltti). Konum aynı, yalnız yön başka satırdan geliyor. */
          const mir = acc && this._mvMirror;
          const ys = mir ? 1 - y : y;
          sampleUV(x, ys, uv);
          if (!isFinite(uv[0]) || !isFinite(uv[1])) continue;
          let ex, ey;
          if (acc) {
            /* VEKTÖR NOKTADAN, O NOKTANIN İÇERİĞİNİN GELDİĞİ YERE doğru
               (milkdropfs.cpp:1265-1289): MilkDrop ters yayılım noktasını
               alıp aradaki farkı `mv_l` ile ölçekliyor ve bir tekselden
               kısaysa uzatıyor. Motor farkın AYNASINI çiziyordu, yani
               bütün alan ters yöne bakıyordu. Aynayı MilkDrop'un kendisi de
               denemiş ve KAPATMIŞ: milkdropfs.cpp:1266 satırındaki
               `//fx2 = fx*2 - fx2;` tam olarak motorun çizdiği şeydi.

               YARIM TEKSEL (#752). MilkDrop ağın `tu`/`tv`sine D3D9'un piksel
               merkezi kuralı için yarım teksel ekliyor (milkdropfs.cpp:1838-
               1839). Görüntü kaymıyor, ama `ReversePropagatePoint` o yarım
               tekseli yer değiştirme diye okuyor: hareketsiz alanda bile her
               vektör `mv_l` ile büyüyen bir çapraz çizgi. `mv_l = 5`'te 2,5
               teksel; korpusta `mv_l`yi binlere çıkaran presetler bu çizgiyi
               ekranı kesen ışınlara çeviriyor ("Sensual Enjoyment": 1500 +
               1000·bass). Bizim GL ağımızda ofset yok, burada ekleniyor.
               İşaret ölçüldü (#750 yamalı MilkDrop, 960x720): sağa ve ekranda
               aşağı; `mv_l = 200` sentetik alanda kaba fark 1,56 -> 0,36, ters
               dikey işaretle 2,56. */
            let ddx = (uv[0] + 0.5 / GW - x) * L;
            let ddy = (uv[1] - 0.5 / GH - ys) * L;
            const len = Math.sqrt(ddx * ddx + ddy * ddy);
            if (len > minLen) {
              // olduğu gibi
            } else if (len > 1e-8) {
              const k = minLen / len;
              ddx *= k; ddy *= k;
            } else {
              /* Hiç hareket yoksa MilkDrop sağ-AŞAĞI bir teksel çiziyor:
                 `dy = min_len`, ve onun `fy`si ekranda yukarıdan aşağı
                 (yukarıdaki DİKEY YÖN notu). Bizim y aşağıdan yukarı,
                 yani işaret ters. Ölçüldü: izi geçici olarak 40 teksele
                 uzatınca ekranda (24,73)'ten (63,97)'ye, sağa ve aşağı
                 gidiyor; MilkDrop'un tek teksellik izinin soluk ikinci
                 pikseli de altta. */
              ddx = minLen; ddy = mir ? minLen : -minLen;
            }
            // Aynalı kipte dikey fark ters uygulanıyor; durgun iz yine sağ-aşağı
            ex = x + ddx; ey = mir ? y - ddy : y + ddy;
          } else {
            ex = x + (x - uv[0]) * L;
            ey = y + (y - uv[1]) * L;
          }
          if (!isFinite(ex) || !isFinite(ey)) continue;
          if (count + 2 > 512) flush();
          push(x, y);
          push(ex, ey);
        }
      }
      flush();
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }

    /* Warp ağı: her düğümde per_pixel koşuyor ve düğümün önceki kareden
       nereyi örnekleyeceği çıkıyor. */
    /* MilkDrop'un DİKEY EKSENİ ile bizimki ters.

       MilkDrop düğüm dönüşümünü v ekseni YUKARIDAN AŞAĞI akan bir uzayda
       yapıyor: `y = 0` ekranın üstü. Bizim doku eksenimiz OpenGL'in kendi
       eksenidir, `v = 0` altta. İki uzay da kendi içinde tutarlı olduğu
       için hiçbir hata çıkmıyordu — yalnız `dy`, `cy` ve dönme yönü
       aynadan bakıyordu.

       ÖLÇÜLDÜ: merkezde sabit bir şekil, `dy = +0,02`, başka hiçbir
       hareket yok. Motorumuzda izin ağırlık merkezi 0,294'e (yukarı),
       `dy = -0,02` ile 0,602'ye (aşağı) gidiyordu. MilkDrop'un cebri
       tersini söylüyor: örnek noktası `v -= dy` ile kayıyor ve v yukarıdan
       aşağı olduğu için pozitif `dy` görüntüyü AŞAĞI taşır.

       Korpusta presetlerin %48,8'i `dy` ya da `cy` kullanıyor, %49,5'i de
       sıfırdan farklı bir `rot` yazıyor — ayna dönmenin yönünü de çeviriyor.

       Düzeltme iki SINIRDA duruyor: denklemlere giren `y` ve dokuya çıkan
       `v`. Aradaki dönüşüm olduğu gibi kalıyor, çünkü MilkDrop uzayına
       geçtikten sonra zaten doğru uzayda çalışıyor. Şekiller, dalgalar ve
       hareket vektörleri bu eksende ZATEN doğruydu (`_toClipY`); ters olan
       yalnız ağdı. */
    /* Ağı KURAR — geçiş varsa iki kez.

       MilkDrop geçiş sırasında per_vertex denklemlerini İKİ PRESET için de
       koşturuyor, iki UV ağı üretiyor ve o ağları düğüm başına karıştırıyor
       (`ComputeGridAlphaValues`). Karışım oranı düğümün kendi rampasından
       geliyor: `mix2 = a * ilerleme + c`, 0..1'e kenetli. Aynı oran düğümün
       ALFASI olarak da yazılıyor ve iki presetin shader'ları o alfayla üst
       üste çiziliyor.

       Bu yüzden ikinci bir geri besleme tamponu ya da ikinci bir bulanıklık
       zinciri YOK: MilkDrop'ta da tek tampon var. Geçişte iki olan şey
       denklemler ve shader'lar, hedefler değil. */
    _buildWarpMesh() {
      this._decayPlan();
      this._warpMeshPass(this.preset, this.time, 0);
      if (this.oldPreset) {
        this._ensureBlendPattern();
        this._warpMeshPass(this.oldPreset, this.oldTime, 1);
      }
    }

    _warpMeshPass(P, clock, rep) {
      const n = this.meshX + 1;
      const v = this.verts;
      const acc = this._wantAcc !== false;
      const bA = this.blendA, bC = this.blendC;
      const prog = this.blendProg;

      /* WARP TITRESIMI — MilkDrop'un kendi katsayilari.

         Burada dort sabit vardi (5, 3, 4, 2) ve preset dosyasindaki iki
         ayar hic okunmuyordu. MilkDrop'ta desenin frekanslari SABIT
         DEGIL: dordu de kendi hizlarinda salinan kosinuslerle suruluyor,
         yani desen zamanla kendini yeniden dokuyor. Sabit katsayilarla
         cikan sey duran tek bir dalga desenidir.

         `fWarpScale` desenin BOYUTUNU verir (tersiyle carpiliyor: buyuk
         olcek = seyrek dalga), `fWarpAnimSpeed` de zamanini. Korpusta
         8.265 preset (%79,9) varsayilandan farkli bir olcek, 4.556'si
         (%44,0) farkli bir hiz yaziyor — yani ikisi de istisna degil,
         kural.

         Sifira bolme korunuyor: `fWarpScale = 0` yazan bir preset var
         olabilir ve sonsuz bir frekans butun agi katlardi.

         İKİ DEĞER DE DOSYADAN ve YENİ presetten, geçişte eski presetin ağı
         için de (#580): MilkDrop frekansları karede bir kez, yeni durumdan
         hesaplıyor ve iki ağa da uyguluyor (milkdropfs.cpp:1591-1597). Hız
         karışmıyor (düz bir sayı), ölçek doğrusal karışıyor. 0 bir hız:
         korpusta 4 preset `fWarpAnimSpeed=0` yazıyor ve deseni durduruyor;
         `|| 1` onu yine oynatıyordu. */
      const wSpeed = acc ? this._fileOf(this.preset, 'fwarpanimspeed', 1) : 1;
      const wScaleRaw = acc ? this._fileVal('fwarpscale', 1) : 1;
      const wScale = Math.abs(wScaleRaw) < 1e-4 ? 1e-4 : wScaleRaw;
      const warpTime = clock * wSpeed;
      const wsi = 1 / wScale;
      const wf0 = 11.68 + 4.0 * Math.cos(warpTime * 1.413 + 10);
      const wf1 = 8.77 + 3.0 * Math.cos(warpTime * 1.113 + 7);
      const wf2 = 10.54 + 3.0 * Math.cos(warpTime * 1.233 + 3);
      const wf3 = 11.49 + 4.0 * Math.cos(warpTime * 0.933 + 5);
      /* Kanal başına sönüm (#1342): bu geçişin presetinin sabit warp'ı varsa
         düğüm başına çözülmüş değer. Yeni presetin geçişi yazıyor, eskininki
         ikisi de sabitse düğümün karışım oranıyla üstüne karışıyor, yalnız
         eskisi sabitse onun değeri kalıyor. */
      const dvOn = this._decayOn && (rep === 0 ? this._dvNew : this._dvOld);
      const dv = this.decayVerts;
      const dTmp = this._dTmp || (this._dTmp = [0, 0, 0]);
      /* Kanalı 0 olanın yedeği tekli sönüm: sabit yolun `uDecay`i gibi YENİ
         presetin havuzundan, geçişte zaten karışmış değer. */
      const dScalar = dvOn ? this._scalarDecay(this.preset) : 0;
      const dBase = dvOn ? P._base : null;
      const M = window.SVMilkdrop;
      for (let j = 0; j <= this.meshY; j++) {
        for (let i = 0; i <= this.meshX; i++) {
          const u = i / this.meshX;
          const w = j / this.meshY;
          const cx0 = u * 2 - 1;
          const cy0 = w * 2 - 1;
          let rad, ang, su, sv, fv;
          let pd = null;

          if (acc) {
            /* MilkDrop'un düğüm dönüşümü, kendi sırasıyla.

               `rad` ÖLÇEKLENMİYOR: MilkDrop'ta köşede 1'i aşıyor (kare
               ekranda √2'ye kadar). Bizde 0,7071 ile çarpılıp 1'e
               kenetleniyordu, yani `pow(zoom, pow(zoomexp, rad*2-1))`
               üssünün üst yarısı hiç kullanılmıyordu — zumun kenara doğru
               açılması olduğundan zayıf kalıyordu. `ang` de (-π, π]
               aralığında kalıyor; 0..2π'ye kaydırmak `ang`i tamsayı
               olmayan bir çarpanla kullanan presetleri kaydırıyordu.
               Tam merkezdeki düğüm 0 sabitleniyor, yoksa atan2 orada
               ızgara sıklığına göre rastgele bir yön veriyor.

               EN-BOY dönüşümün İÇİNDE: başta uygulanıp sonunda geri
               alınıyor. Aradaki adımlar (gerdirme, warp, dönme, öteleme)
               bu yüzden kare bir uzayda çalışıyor ve geniş ekranda daire
               daire kalıyor. Motorda en-boy ağa hiç girmiyordu.

               SIRA da farklıydı: zum merkez etrafında değil EKRAN
               ORTASINDA, ardından gerdirme, warp, dönme, öteleme.
               Motorda zum ile dönme yer değiştirmiş, warp da en sona
               atılmıştı — `rot` ve `cx/cy` birlikte kullanan presetlerde
               sonuç bambaşka çıkıyordu.

               Dikey çevirme artık formülün kendisinde (`-y`), ayrı bir
               `1 - w` adımı YOK; ikisi birden olsaydı çevirme iki kez
               uygulanır ve görüntü baş aşağı dönerdi. */
            const ax = this._aspX || 1;
            const ay = this._aspY || 1;
            rad = Math.sqrt(cx0 * cx0 * ax * ax + cy0 * cy0 * ay * ay);
            ang = (i === (this.meshX >> 1) && j === (this.meshY >> 1))
              ? 0 : Math.atan2(cy0 * ay, cx0 * ax);

            const p = P.pixel(cx0 * 0.5 * ax + 0.5, cy0 * -0.5 * ay + 0.5,
              rad, ang, this._pix);
            pd = p;

            const zoomExp = p.zoomexp === 0 ? 1 : p.zoomexp;
            const zoom = p.zoom === 0 ? 1 : p.zoom;
            const z = Math.pow(zoom, Math.pow(zoomExp, rad * 2 - 1)) || 1;
            const zi = 1 / z;
            const cx = p.cx;
            const cy = p.cy;
            su = cx0 * ax * 0.5 * zi + 0.5;
            sv = cy0 * -ay * 0.5 * zi + 0.5;

            const sx = p.sx === 0 ? 1 : p.sx;
            const sy = p.sy === 0 ? 1 : p.sy;
            su = (su - cx) / sx + cx;
            sv = (sv - cy) / sy + cy;

            const wr = p.warp * 0.0035;
            if (wr !== 0) {
              su += wr * Math.sin(warpTime * 0.333 + wsi * (cx0 * wf0 - cy0 * wf3));
              sv += wr * Math.cos(warpTime * 0.375 - wsi * (cx0 * wf2 + cy0 * wf1));
              su += wr * Math.cos(warpTime * 0.753 - wsi * (cx0 * wf1 - cy0 * wf2));
              sv += wr * Math.sin(warpTime * 0.825 + wsi * (cx0 * wf0 + cy0 * wf3));
            }

            const du = su - cx;
            const dv = sv - cy;
            const ca = Math.cos(p.rot);
            const sa = Math.sin(p.rot);
            su = du * ca - dv * sa + cx;
            sv = du * sa + dv * ca + cy;

            su -= p.dx;
            sv -= p.dy;

            // en-boyu geri al
            su = (su - 0.5) / ax + 0.5;
            sv = (sv - 0.5) / ay + 0.5;

            // MilkDrop'un v ekseni yukarıdan aşağı, bizimki aşağıdan yukarı
            fv = 1 - sv;
          } else {
            /* Motorun eski yaklaşımı — anahtar kapalıyken satır satır
               eskisi. Yeni yola bakarak "sadeleştirmek" iki yolu
               birbirine yaklaştırır ve anahtarın anlamını götürür. */
            rad = Math.min(1, Math.hypot(cx0, cy0) * 0.7071);
            ang = Math.atan2(cy0, cx0);
            if (ang < 0) ang += Math.PI * 2;
            const p = P.pixel(u, w, rad, ang, this._pix);
            const zoomExp = p.zoomexp === 0 ? 1 : p.zoomexp;
            const zoom = p.zoom === 0 ? 1 : p.zoom;
            const z = Math.pow(zoom, Math.pow(zoomExp, rad * 2 - 1)) || 1;
            const cx = p.cx;
            const cy = p.cy;
            su = (u - cx) / z + cx;
            sv = (w - cy) / z + cy;
            const ca = Math.cos(p.rot);
            const sa = Math.sin(p.rot);
            const du = su - cx;
            const dv = sv - cy;
            su = du * ca - dv * sa + cx;
            sv = du * sa + dv * ca + cy;
            const sx = p.sx === 0 ? 1 : p.sx;
            const sy = p.sy === 0 ? 1 : p.sy;
            su = (su - cx) / sx + cx;
            sv = (sv - cy) / sy + cy;
            su -= p.dx;
            sv -= p.dy;
            const wr = p.warp * 0.0035;
            if (wr !== 0) {
              su += wr * Math.sin(warpTime * 0.333 + cx0 * 5 + cy0 * 3);
              sv += wr * Math.cos(warpTime * 0.375 - cx0 * 3 + cy0 * 5);
              su += wr * Math.cos(warpTime * 0.753 - cx0 * 4 - cy0 * 2);
              sv += wr * Math.sin(warpTime * 0.825 + cx0 * 2 - cy0 * 4);
            }
            fv = sv;
          }

          const nv = j * n + i;
          const o = nv * VSTRIDE;
          const su2 = isFinite(su) ? su : u;
          const fv2 = isFinite(fv) ? fv : w;
          if (rep === 0) {
            v[o] = cx0;
            v[o + 1] = cy0;
            v[o + 2] = su2;
            v[o + 3] = fv2;
            v[o + 4] = u;
            v[o + 5] = w;
            v[o + 6] = rad;
            v[o + 7] = ang;
            v[o + 8] = 1;
          } else {
            /* İkinci geçiş ESKİ preseti hesaplıyor ve YENİNİN üstüne
               karıştırıyor. `mix2` 0 iken düğüm tümüyle eski presetin
               ağında, 1 iken yeninin; rampanın eğimini ve kaymasını
               `blendA`/`blendC` veriyor, yani geçişin deseni.

               rad/ang karıştırılmıyor: ikisi de düğümün GEOMETRİSİ,
               presetten bağımsız. MilkDrop da onları bir kez hesaplayıp
               iki geçişte de aynısını kullanıyor. */
            let m2 = bA[nv] * prog + bC[nv];
            m2 = m2 < 0 ? 0 : m2 > 1 ? 1 : m2;
            v[o + 2] = v[o + 2] * m2 + su2 * (1 - m2);
            v[o + 3] = v[o + 3] * m2 + fv2 * (1 - m2);
            v[o + 8] = m2;
          }
          if (dvOn) {
            const src = P.pvDecay && pd ? pd : dBase;
            M.channelDecay(dScalar, src.decay_r, src.decay_g, src.decay_b, dTmp);
            const od = nv * 3;
            if (rep === 0 || !this._dvNew) {
              dv[od] = dTmp[0]; dv[od + 1] = dTmp[1]; dv[od + 2] = dTmp[2];
            } else {
              const m2 = v[o + 8];
              dv[od] = dv[od] * m2 + dTmp[0] * (1 - m2);
              dv[od + 1] = dv[od + 1] * m2 + dTmp[1] * (1 - m2);
              dv[od + 2] = dv[od + 2] * m2 + dTmp[2] * (1 - m2);
            }
          }
        }
      }
    }

    /* Tekli sönüm, sabit warp'ın kullandığı biçimde: renk sarması
       (colorNorm), yazılmadıysa 0,98, sonra 0..1. */
    _scalarDecay(X) {
      const d = window.SVMilkdrop.colorNorm(X.get('decay'));
      return X.pool.has('decay') ? Math.max(0, Math.min(1, d)) : 0.98;
    }

    /* KANAL BAŞINA SÖNÜM PLANI (#1342, MilkDrop 1.05 beta). Yalnız uyum
       açıkken ve sabit warp yolundaki bir preset kanal değeri yazıyorsa
       (dosya, kare ya da düğüm denklemi) düğüm tamponu açılıyor. Öbür
       bütün presetler tekli `uDecay` yolunda kalıyor — sayılar aynı. */
    _decayPlan() {
      const M = window.SVMilkdrop;
      const acc = this._wantAcc !== false;
      const uses = (X) => !!X && (!!X.pvDecay || !M.decayIsScalar(X.get('decay_r'), X.get('decay_g'), X.get('decay_b')));
      this._dvNew = !this.warpPreset;
      this._dvOld = !!this.oldPreset && !this.oldWarpPreset;
      this._decayOn = acc && !!this.decayVerts
        && ((this._dvNew && uses(this.preset)) || (this._dvOld && uses(this.oldPreset)));
    }

    /* GEÇİŞ DESENİ (MilkDrop: RandomizeBlendPattern).

       Geçiş her yerde aynı anda olmuyor: ekranın bir bölgesi diğerinden
       önce yeni presete dönüyor ve MilkDrop'un geçişini tanınır kılan şey
       bu. Düğüm başına iki sayı tutuluyor — eğim `a` ve kayma `c` — ve
       karışım `a * ilerleme + c` olarak çıkıyor.

       Üç desen var ve DÖRDÜNCÜSÜ (her yerde aynı anda) MilkDrop'ta
       BİLEREK seçilemez: kaynaktaki not, tekdüze bir karışımın iki
       shader'ı da her pikselde koşturduğu için yarı hızda olduğunu
       söylüyor. `1 + rastgele%3` yazması bu yüzden.

       `band` desenin GEÇİŞ BÖLGESİNİN genişliği: küçük olursa keskin bir
       sınır, büyük olursa yumuşak bir geçiş. */
    _ensureBlendPattern() {
      const n = (this.meshX + 1) * (this.meshY + 1);
      if (!this.blendDirty && this.blendA && this.blendA.length === n) return;
      this.blendDirty = false;
      if (!this.blendA || this.blendA.length !== n) {
        this.blendA = new Float32Array(n);
        this.blendC = new Float32Array(n);
      }
      const A = this.blendA, C = this.blendC;
      const gx = this.meshX, gy = this.meshY;
      const ax = this._aspX || 1, ay = this._aspY || 1;
      /* Desen değişimin tohumundan (#585): her ekranda aynı geçiş. Ağ
         boyutu değişip desen geçişin ortasında yeniden kurulursa da aynı
         desen çıkıyor. */
      /* Çift presette (#567) desen dosyadan. MilkDrop 3'ün bilinen adları
         `md3BlendPattern`da; bilinmeyen bir adda eski eşleme kalıyor:
         side/wipe = yönlü silme, radial/circle = dairesel, gerisi plazma,
         ilk parametreler dosyanın rastgele sayılarından sırayla. */
      const F = this._blendForced;
      /* MilkDrop 3'ün kendi desenleri (#1342): ölçülen 30 desen paylaşılan
         modülde. Tanınmayan bir ad aşağıdaki MilkDrop 2 yoluna düşüyor. */
      const MD = window.SVMilkdrop;
      if (F && MD && MD.md3BlendPattern && MD.md3BlendPattern(F, gx, gy, ax, ay, A, C)) return;
      const seeded = seededRandom(this._blendSeed || 1);
      let fi = 0;
      const R = F ? () => (fi < F.random.length ? F.random[fi++] : seeded()) : seeded;
      const FORCED = { side: 1, wipe: 1, plasma: 2, radial: 3, circle: 3, zoom: 3 };
      const type = F ? (FORCED[F.pattern] || 2) : 1 + Math.floor(R() * 3);
      if (type === 1) {
        // Yönlü silme: rastgele bir açıda ilerleyen bir bant
        const ang = R() * 6.28;
        const vx = Math.cos(ang), vy = Math.sin(ang);
        const band = 0.1 + 0.2 * R();
        const inv = 1 / band;
        let k = 0;
        for (let y = 0; y <= gy; y++) {
          const fy = (y / gy) * ay;
          for (let x = 0; x <= gx; x++) {
            const fx = (x / gx) * ax;
            let t = (fx - 0.5) * vx + (fy - 0.5) * vy + 0.5;
            t = (t - 0.5) / Math.SQRT2 + 0.5;
            A[k] = inv * (1 + band);
            C[k] = -inv + inv * t;
            k++;
          }
        }
      } else if (type === 2) {
        // Plazma: orta nokta yer değiştirmesiyle üretilen düzensiz bir alan
        const band = 0.12 + 0.13 * R();
        const inv = 1 / band;
        C.fill(0);
        C[0] = R();
        C[gx] = R();
        C[gy * (gx + 1)] = R();
        C[gy * (gx + 1) + gx] = R();
        this._genPlasma(0, gx, 0, gy, 0.25, R);
        let mn = C[0], mx = C[0];
        for (let i = 0; i < n; i++) { if (C[i] < mn) mn = C[i]; if (C[i] > mx) mx = C[i]; }
        const mul = mx > mn ? 1 / (mx - mn) : 1;
        for (let i = 0; i < n; i++) {
          const t = (C[i] - mn) * mul;
          A[i] = inv * (1 + band);
          C[i] = -inv + inv * t;
        }
      } else {
        // Dairesel: içten dışa ya da dıştan içe
        const band = 0.02 + 0.14 * R() + 0.34 * R();
        const inv = 1 / band;
        const dir = F ? F.direction : (R() < 0.5 ? -1 : 1);
        let k = 0;
        for (let y = 0; y <= gy; y++) {
          const dy = (y / gy - 0.5) * ay;
          for (let x = 0; x <= gx; x++) {
            const dx = (x / gx - 0.5) * ax;
            let t = Math.sqrt(dx * dx + dy * dy) * 1.41421;
            if (dir === -1) t = 1 - t;
            A[k] = inv * (1 + band);
            C[k] = -inv + inv * t;
            k++;
          }
        }
      }
    }

    /* Elmas-kare (orta nokta yer değiştirmesi). Köşelerden başlayıp her
       adımda ikiye bölüyor ve orta noktalara azalan genlikte gürültü
       ekliyor; MilkDrop'un plazma geçişinin kaynağı bu. */
    _genPlasma(x0, x1, y0, y1, dt, R) {
      const C = this.blendC;
      const n = this.meshX + 1;
      const ax = this._aspX || 1, ay = this._aspY || 1;
      const midx = (x0 + x1) >> 1, midy = (y0 + y1) >> 1;
      let t00 = C[y0 * n + x0], t01 = C[y0 * n + x1];
      let t10 = C[y1 * n + x0], t11 = C[y1 * n + x1];
      const jit = (m) => (R() * 2 - 1) * dt * m;
      if (y1 - y0 >= 2) {
        if (x0 === 0) C[midy * n + x0] = 0.5 * (t00 + t10) + jit(ay);
        C[midy * n + x1] = 0.5 * (t01 + t11) + jit(ay);
      }
      if (x1 - x0 >= 2) {
        if (y0 === 0) C[y0 * n + midx] = 0.5 * (t00 + t01) + jit(ax);
        C[y1 * n + midx] = 0.5 * (t10 + t11) + jit(ax);
      }
      if (y1 - y0 >= 2 && x1 - x0 >= 2) {
        t00 = C[midy * n + x0];
        t01 = C[midy * n + x1];
        t10 = C[y0 * n + midx];
        t11 = C[y1 * n + midx];
        C[midy * n + midx] = 0.25 * (t00 + t01 + t10 + t11) + jit(1);
        const d = dt * 0.5;
        this._genPlasma(x0, midx, y0, midy, d, R);
        this._genPlasma(midx, x1, y0, midy, d, R);
        this._genPlasma(x0, midx, midy, y1, d, R);
        this._genPlasma(midx, x1, midy, y1, d, R);
      }
    }

    /* Üç kademe bulanık kopya. Her kademe bir öncekinin yarısı boyutunda ve
       yatay+dikey iki geçişten geçiyor: ayrılabilir Gauss iki geçişte
       tek geçişli bir çekirdeğin karesi kadar iş yapıyor. */
    /* Kademe basina yaz-oku olcegi.

       MilkDrop bulanik kopyayi presetin b1n/b1x araligina sikistirarak
       sakliyor: 8 bitlik dokunun tamami dar bir aralikta kullaniliyor.
       Ikinci ve ucuncu kademenin araligi BIR ONCEKI kademenin araligina
       gore veriliyor, cunku girdisi zaten sikistirilmis olan o doku.

       Sifira bolme korunuyor: b1n ile b1x'i esit yazan bir preset var
       olabilir ve sonsuz bir olcek butun kareyi beyaza cevirirdi. */
    _blurScaleBias(acc) {
      const out = [[1, 0], [1, 0], [1, 0]];
      if (!acc || !this.preset) return out;
      const key = ['b1', 'b2', 'b3'];
      const mn = [], mx = [];
      for (let i = 0; i < 3; i++) {
        const a = this.preset.get(key[i] + 'n');
        const b = this.preset.get(key[i] + 'x');
        mn.push(isFinite(a) ? a : 0);
        mx.push(isFinite(b) ? b : 1);
      }
      const safe = (d) => (Math.abs(d) < 1e-6 ? 1e-6 : d);
      let sc = 1 / safe(mx[0] - mn[0]);
      out[0] = [sc, -mn[0] * sc];
      for (let i = 1; i < 3; i++) {
        const span = safe(mx[i - 1] - mn[i - 1]);
        const lo = (mn[i] - mn[i - 1]) / span;
        const hi = (mx[i] - mn[i - 1]) / span;
        sc = 1 / safe(hi - lo);
        out[i] = [sc, -lo * sc];
      }
      return out;
    }

    /* Bu karede üretilmesi gereken kademe sayısı. Geçiş sırasında eski
       presetin aşamaları da çiziyor, onlar da sayılıyor. */
    _blurNeed() {
      const lv = (p) => (p && p.blurLevel) || 0;
      return Math.max(lv(this.warpPreset), lv(this.compPreset),
        lv(this.oldWarpPreset), lv(this.oldCompPreset));
    }

    _buildBlur(srcTex, need) {
      const gl = this.gl;
      const acc = this._wantAcc !== false;
      /* `need` verilmediyse hepsi — çağıranı unutmak sessizce YANLIŞ
         görüntü değil, yalnızca eski maliyet demek. */
      const levels = typeof need === 'number'
        ? Math.max(0, Math.min(this.blur.length, need)) : this.blur.length;
      // Dokulu şekiller bu karede kenetli mi okuyacak (`_drawShapes`)
      this._blurRan = acc && levels > 0;
      if (levels === 0) return;
      gl.useProgram(this.blurProg);
      gl.uniform1i(this.locBlur.uSrc, 0);
      gl.bindVertexArray(this.quadVao);
      gl.activeTexture(gl.TEXTURE0);
      /* KAYNAK KENETLİ OKUNUYOR (#752 kalite turu). MilkDrop bulanıklık
         geçişlerinde sarmayı açıkça CLAMP kuruyor (milkdropfs.cpp,
         `BlurPasses`). Bizde ilk kademenin kaynağı kare tamponu ve onun
         sarması en son kim bağladıysa onunki: preset shader'ı `sampler_main`
         için REPEAT kuruyor. Sarmalı okunursa kenardaki bulanıklık karşı
         kenarın ışığını alıyordu. Sampler nesnesi dokunun kendi ayarını
         ezer ve bu çizimden sonra kaldırılıyor. */
      const clampS = acc && this.samplers ? this.samplers['linear|clamp'] : null;
      if (clampS) gl.bindSampler(0, clampS);
      const L = this.locBlur;
      const setK = (k) => {
        gl.uniform4f(L.uW, k.w[0], k.w[1], k.w[2], k.w[3]);
        gl.uniform4f(L.uD, k.d[0], k.d[1], k.d[2], k.d[3]);
        gl.uniform1f(L.uCenter, k.center);
        gl.uniform1f(L.uNorm, k.norm);
      };
      const setSB = (sc, bi) => {
        gl.uniform1f(L.uScale, sc);
        gl.uniform1f(L.uBias, bi);
      };
      /* Karartma YALNIZ ILK dikey gecise uygulaniyor — MilkDrop kaynagi
         bunu ayrica not ediyor: her kademede tekrarlanirsa cok bulanik
         kademelerin ust ve sol kenarinda kalin siyah cizgiler cikiyor.
         Korpusta 7.094 preset (%68,6) sifirdan buyuk bir deger yaziyor,
         1.544'u de (%14,9) hic yazmayip varsayilan 0,25'i aliyor. */
      const ed = acc ? Math.max(0, Math.min(1,
        this.preset ? (this.preset.get('b1ed') || 0) : 0)) : 0;
      const setEdge = (on) => {
        if (!L.uEdge) return;
        if (on) gl.uniform3f(L.uEdge, 1 - ed, ed, 5.0);
        else gl.uniform3f(L.uEdge, 1, 0, 5.0);
      };
      const sb = this._blurScaleBias(acc);
      const kH = acc ? BLUR_KERNEL.h : BLUR_KERNEL.legacy;
      const kV = acc ? BLUR_KERNEL.v : BLUR_KERNEL.legacy;
      /* Tap uzakliklari KAYNAK dokunun tekseli cinsinden. Yatay ve dikey
         hedefler artik farkli boyutta oldugu icin adim hedefe gore
         hesaplanamaz: hedefin tekseliyle carpmak cekirdegi kademe basina
         sessizce genisletir ya da daraltirdi. */
      const t0 = this.targets ? this.targets[0] : null;
      let input = srcTex;
      let iw = (t0 && t0.w) || 1;
      for (let i = 0; i < levels; i++) {
        const b = this.blur[i];
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.tmp.fb);
        gl.viewport(0, 0, b.hw, b.hh);
        gl.bindTexture(gl.TEXTURE_2D, input);
        gl.uniform2f(L.uStep, 1 / iw, 0);
        setK(kH);
        /* ÖLÇEK YATAY GEÇİŞTE ve iki geçiş de DOYUYOR (#580). MilkDrop
           kademenin min/max'ını yatay geçişte uyguluyor (blur1_ps.fx) ve
           sonucu 8 bitlik bir hedefe yazıyor: aralığın dışındaki parlaklık
           dikey bulanıklıktan ÖNCE 0..1'e kırpılıyor. Bizim hedeflerimiz
           yarım kayan noktalı; kırpma gölgelendiricide. Aralığı daraltan
           (b1n > 0 ya da b1x < 1 …) ve bulanıklık okuyan 246 korpus presetinde
           parlak kenarların bulanık kopyası bu yüzden fazla yayılıyordu.
           Uyum kapalıyken eski yol: ölçek dikeyde, kırpma yok. */
        setSB(acc ? sb[i][0] : 1, acc ? sb[i][1] : 0);
        if (L.uSat) gl.uniform1f(L.uSat, acc ? 1 : 0);
        setEdge(false);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        gl.bindFramebuffer(gl.FRAMEBUFFER, b.out.fb);
        gl.viewport(0, 0, b.w, b.h);
        gl.bindTexture(gl.TEXTURE_2D, b.tmp.tex);
        gl.uniform2f(L.uStep, 0, 1 / b.hh);
        setK(kV);
        setSB(acc ? 1 : sb[i][0], acc ? 0 : sb[i][1]);
        setEdge(i === 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        input = b.out.tex;
        iw = b.w;
      }
      if (clampS) gl.bindSampler(0, null);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      /* MIPMAP (#560, madde 1). Cerceve tamponu birakildiktan SONRA
         uretiliyor: doku hala bagli bir hedefe iliskiliyken mipmap
         uretmek surucu basina degisen bir gri alan. Yalnizca `out`
         kademeleri — presetin okudugu dokular onlar; `tmp` ara sonuc ve
         yalnizca tam cozunurlukte bir kez okunuyor. */
      if (this._blurMip) {
        // Üretilmeyen kademenin mipmapı da gereksiz: kimse okumuyor.
        for (let i = 0; i < levels; i++) {
          gl.bindTexture(gl.TEXTURE_2D, this.blur[i].out.tex);
          gl.generateMipmap(gl.TEXTURE_2D);
        }
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
    }

    /* MilkDrop'un kendi formülü (milkdropfs.cpp:2300, 2613: y·−2+1). İç
       tampon MilkDrop yönünde (satır 0 = görüntünün üstü, #580), yani −1
       üst: şekil ve dalganın y'si belgedeki gibi 0 altta, 1 üstte çıkıyor.
       Önce tampon GL yönündeydi ve bu formül her şekli, her dalgayı dikeyde
       aynalıyordu; referans çizicide ölçüldü. */
    _toClipY(y) { return 1 - 2 * y; }

    /* Kenarı yumuşatılmış çizgi (`smooth`, `thin`) MilkDrop'un iziyle ve
       ışığıyla mı çiziliyor: uyum açıkken evet (#752). Kapalıyken eski
       kalibrasyonlar aynen duruyor. `milkdrop` biçimi ham çizim, buraya
       hiç gelmiyor. */
    _mdLight() { return this._wantAcc !== false && this._lineStyle !== 'milkdrop'; }

    _blend(gl, additive) {
      /* Kenar yumuşatmalı yol alfa tavanını buna göre seçiyor: toplamalı
         karışımda 1 aşılabilir, saydam karışımda aşılamaz. */
      this._aaAdditive = !!additive;
      gl.enable(gl.BLEND);
      if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    /* Custom şekiller. Referans preset paketinde %48'i bunları kullanıyor.

       Her şekil bir üçgen yelpazesi: merkez rengi (r,g,b,a), kenar rengi
       (r2,g2,b2,a2). Bu iki renk MilkDrop'ta bilerek ayrı — çoğu preset
       merkezi opak, kenarı saydam bırakıp yumuşak bir leke elde ediyor.
       İkisini eşitlemek şekilleri düz disklere çevirirdi. */
    /* `P` hangi presetin şekilleri, `am` de alfa çarpanı: geçiş sırasında
       iki presetin şekilleri de çiziliyor ve hangisinin ne kadar
       görüneceğini bu çarpan söylüyor (MilkDrop: `alpha_mult`). Geçiş
       yokken 1, yani çarpan görünmez. */
    /* `back`: MilkDrop 1.05 beta'nın arka çizimi (#1342) — yalnız
       `bDrawBack` olan şekiller, önceki kareye ve warp'tan önce. Ön çizim
       (back yok) onları atlıyor. Uyum kapalıyken arka çizim yok ve bütün
       şekiller her zamanki gibi önde. */
    _drawShapes(gl, GW, GH, preset, am, back) {
      const P = preset || this.preset;
      if (!P || !P.shapes || !P.shapes.length) return;
      const aMul = typeof am === 'number' ? Math.max(0, Math.min(1, am)) : 1;
      if (aMul <= 0.002) return;
      const d = this.lineData;
      /* En-boy düzeltmesi X'E uygulanıyor, Y'ye değil — MilkDrop da öyle.
         Y'yi büyütmek de çemberi çember yapar ama yarıçapın anlamını
         değiştirir: MilkDrop'ta `rad` ekran YÜKSEKLİĞİNİN oranı, ve
         presetler değerlerini ona göre seçmiş. Y'den ölçeklersek geniş
         ekranda bütün şekiller olduğundan büyük çıkıyor. */
      const aspY = GW > GH ? GH / GW : 1;
      /* MilkDrop çokgeni çeyrek tur döndürerek başlatıyor. Dört kenarlı bir
         şekil bu yüzden kare değil BAKLAVA görünür; kaldırırsak düşük
         kenarlı bütün şekiller 45 derece dönmüş olur. */
      const ANG0 = Math.PI * 0.25;
      const acc = this._wantAcc !== false;
      const out = this._shapeOut || (this._shapeOut = {});
      const cn = window.SVMilkdrop.colorNorm;
      const c1 = this._shapeC1 || (this._shapeC1 = [0, 0, 0, 0]);
      const c2 = this._shapeC2 || (this._shapeC2 = [0, 0, 0, 0]);
      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      const incoming = P === this.preset;
      this._shapeLegacy = null;
      for (const s of P.shapes) {
        if (!s.enabled) continue;
        if (acc ? !!s.drawBack !== !!back : back) continue;
        for (let inst = 0; inst < s.instances; inst++) {
          const o = P.shapeFrame(s, inst, out);
          if (!o) continue;
          const rad = +o.rad;
          if (!isFinite(rad) || rad <= 0) continue;
          const cxp = +o.x * 2 - 1;
          const cyp = this._toClipY(+o.y);
          if (!isFinite(cxp) || !isFinite(cyp)) continue;
          const ang0 = +o.ang || 0;
          /* KENAR SAYISI, DOKU ve TOPLAMALI ÇİZİM per_frame'den sonra
             okunuyor (milkdropfs.cpp:2171-2173, 2176, 2205): üçü de
             girdi-çıktı değişken. Motor üçünü de dosyadan alıyordu, yani
             kare kare değiştiren presetler ilk değerde donuyordu. MilkDrop
             kenar sayısını `(int)` ile kesip 3..100'e kenetliyor. */
          let n = s.sides;
          let textured = s.textured;
          let additive = s.additive;
          if (acc) {
            n = Math.trunc(+o.sides);
            if (!(n >= 3)) n = 3; else if (n > 100) n = 100;
            const tx = Math.trunc(+o.textured), ad = Math.trunc(+o.additive);
            textured = isFinite(tx) && tx !== 0;
            additive = isFinite(ad) && ad !== 0;
          }
          /* milkdropfs.cpp:2185-2192. `alpha_mult` COLOR_NORM'un İÇİNDE:
             önce çarpılıyor, sonra 8 bite iniyor. Dışında yapmak geçiş
             sırasında başka bir alfa verirdi. */
          c1[0] = cn(o.r); c1[1] = cn(o.g); c1[2] = cn(o.b); c1[3] = cn((+o.a || 0) * aMul);
          c2[0] = cn(o.r2); c2[1] = cn(o.g2); c2[2] = cn(o.b2); c2[3] = cn((+o.a2 || 0) * aMul);

          if (textured) {
            /* DOKULU: şekil, önceki karenin üstünde bir pencere. Merkez
               dokunun ortasına oturuyor, kenar noktaları tex_zoom'a göre
               ölçekli bir yarıçapa; tex_ang örneklemeyi döndürüyor. Renk
               dokuyla ÇARPILIYOR, onun yerine geçmiyor. */
            const td = this.shapeTexData;
            const tz = Math.abs(+o.tex_zoom) > 1e-4 ? +o.tex_zoom : 1;
            const ta = +o.tex_ang || 0;
            td[0] = cxp; td[1] = cyp;
            td[2] = c1[0]; td[3] = c1[1]; td[4] = c1[2]; td[5] = c1[3];
            td[6] = 0.5; td[7] = 0.5;
            /* DOKU PENCERESİ ŞEKLİN AÇISINI TAŞIMIYOR ve X'te en-boy
               düzeltmesi var (milkdropfs.cpp:2198-2200):
                 tu = 0,5 + 0,5·cos(t·2π + tex_ang + π/4) / tex_zoom · aspectY
                 tv = 0,5 + 0,5·sin(t·2π + tex_ang + π/4) / tex_zoom
               Motor açıyı (`ang`) doku açısına da ekliyordu: şekil dönünce
               örneklediği görüntü de dönüyordu, MilkDrop'ta ise şekil döner
               ama pencere yerinde kalır. Korpusun %64,1'i dokulu şekil
               çiziyor; bunların 4.981 bloğu (3.388 preset, %32,8) sıfırdan
               farklı bir açı kullanıyor ya da açıyı kare kare yazıyor.
               En-boy düzeltmesi de yoktu: 16:9'da pencere olması
               gerekenden 1/0,5625 kat genişti. */
            for (let i = 0; i <= n; i++) {
              const th = ang0 + ANG0 + (i / n) * Math.PI * 2;
              const tth = acc ? ANG0 + (i / n) * Math.PI * 2 + ta : th + ta;
              const k = (i + 1) * 8;
              td[k] = cxp + Math.cos(th) * rad * aspY;
              td[k + 1] = cyp + Math.sin(th) * rad;
              td[k + 2] = c2[0]; td[k + 3] = c2[1]; td[k + 4] = c2[2]; td[k + 5] = c2[3];
              /* İç tampon MilkDrop yönünde (satır 0 üstte, #580): konum da
                 doku da MilkDrop'un kendi formülü, işaret çevirmesi yok. */
              td[k + 6] = 0.5 + 0.5 * Math.cos(tth) / tz * (acc ? aspY : 1);
              td[k + 7] = 0.5 + 0.5 * Math.sin(tth) / tz;
            }
            /* DOKU YAKALAMA (#1342, MilkDrop 1.05 beta): yuva şeklin
               numarası; örnek bir önceki karenin sonundaki duruma göre
               (`_shapeCapture`). Arka çizimde yakalama yoksa dolgu yok. */
            const cap = acc ? this._shapeCapture(s.index || 0, o, incoming, back) : null;
            this._blend(gl, additive);
            gl.useProgram(this.shapeTexProg);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this._shapeSrcTex);
            /* SARMA, MilkDrop'ta o anda 0. aşamada ne kaldıysa (#752 kalite
               turu). Şekiller bulanıklıktan sonra çiziliyor ve `BlurPasses`
               0. aşamayı CLAMP'e çevirip geri almıyor: bulanıklık koştuysa
               dokulu şekil kenetli okuyor. Koşmadıysa warp'ın bıraktığı
               ayar kalıyor — dokunun kendi ayarı da tam olarak o. */
            if (this._blurRan) {
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            }
            const special = cap !== false && this._shapeTexState(gl, cap, o);
            gl.uniform1i(this.locShapeTexSrc, 0);
            if (cap !== false) {
              gl.bindVertexArray(this.shapeTexVao);
              gl.bindBuffer(gl.ARRAY_BUFFER, this.shapeTexVbo);
              gl.bufferSubData(gl.ARRAY_BUFFER, 0, td, 0, (n + 2) * 8);
              gl.drawArrays(gl.TRIANGLE_FAN, 0, n + 2);
            }
            if (special) this._shapeTexRestore(gl);
            // Kenar çizgisi düz renk: programa geri dönülüyor.
            gl.useProgram(this.lineProg);
            gl.bindVertexArray(this.lineVao);
          } else {
            // merkez + n kenar noktası + kapanış = yelpaze
            d[0] = cxp; d[1] = cyp;
            d[2] = c1[0]; d[3] = c1[1]; d[4] = c1[2]; d[5] = c1[3];
            for (let i = 0; i <= n; i++) {
              const th = ang0 + ANG0 + (i / n) * Math.PI * 2;
              const k = (i + 1) * 6;
              d[k] = cxp + Math.cos(th) * rad * aspY;
              d[k + 1] = cyp + Math.sin(th) * rad;
              d[k + 2] = c2[0]; d[k + 3] = c2[1]; d[k + 4] = c2[2]; d[k + 5] = c2[3];
            }
            this._blend(gl, additive);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, (n + 2) * 6);
            gl.drawArrays(gl.TRIANGLE_FAN, 0, n + 2);
          }

          // Kenar çizgisi: MilkDrop border_* renkleriyle ayrı bir geçiş
          const ba = cn((+o.border_a || 0) * aMul);   // milkdropfs.cpp:2235-2238
          if (ba > 0.002) {
            for (let i = 0; i < n; i++) {
              const th = ang0 + ANG0 + (i / n) * Math.PI * 2;
              const k = i * 6;
              d[k] = cxp + Math.cos(th) * rad * aspY;
              d[k + 1] = cyp + Math.sin(th) * rad;
              d[k + 2] = cn(o.border_r); d[k + 3] = cn(o.border_g);
              d[k + 4] = cn(o.border_b); d[k + 5] = ba;
            }
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 6);
            /* KENARLIK ARTIK ŞİŞİRİLİYOR. MilkDrop kenarlığı da dalga gibi
               kalınlaştırıyor (milkdropfs.cpp:2247-2259): `its = thick ? 4 : 1`
               ve dört çizim bir teksellik 2x2 karenin köşelerine kayıyor,
               yani doğrusal kalınlık iki katı — çarpan 4 değil 2.

               Bizde `thick` motora hiç ulaşmıyordu: kenarlık her zaman tek
               çizim, üstelik çözünürlük telafisi de yoktu. 1920 genişlikte
               MilkDrop'un 512'lik tamponunda bir teksel olan çizgi bizde
               dörtte bir kalınlıkta çiziliyordu. Korpusta 2.961 şekil bloğu
               (1.821 preset, %17,6) kenarlık çiziyor; bunların 425'i
               (309 preset, %3,0) `thickOutline` da istiyor. */
            /* MilkDrop biçiminde: kalınsa dört geçiş (milkdropfs.cpp:2371). */
            this._strip(gl, gl.LINE_LOOP, d, n, -1, GW, GH, o.thick ? 2 : 1,
              { its: o.thick ? 4 : 1 });
          }
        }
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }

    /* DOKU YAKALAMA YUVASI (#1342, MilkDrop 1.05 beta). Yuva şeklin
       numarasına ait ve iki preset (geçişte) aynı yuvayı paylaşıyor.

       Kayıt: bu karede kullanıldı; örneklerden biri `tex_capture` 0 dışı
       yazdıysa kare sonunda yenileniyor; merkez gelen presetinki (yoksa
       çıkanınki).

       Örnek, BİR ÖNCEKİ karenin sonundaki duruma göre:
       - 'live': yakalama o karenin bitmiş görüntüsü — yani `src` — ve o
         karede kaydedilen merkez. Kopya yok: kaydırma shader'da.
       - 'held': tutulan anlık görüntü kendi merkeziyle.
       - henüz yok: önde eski dokulu şeklin aynısı (bu örneğin merkezi);
         arkada çizilecek bir şey yok, `false`.
       Arka çizimde canlı yakalama `src`in kopyası (`_backCap`): şekil
       içine çizdiği dokuyu okuyamaz. */
    _shapeCapture(i, o, incoming, back) {
      const S = this._caps || (this._caps = []);
      const c = S[i] || (S[i] = { state: 'none', cx: 0.5, cy: 0.5, held: null, hcx: 0.5, hcy: 0.5,
        used: false, update: false, ncx: 0.5, ncy: 0.5, cur: false });
      const ox = isFinite(o.tex_cx) ? +o.tex_cx : 0.5;
      const oy = isFinite(o.tex_cy) ? +o.tex_cy : 0.5;
      c.used = true;
      if (+o.tex_capture !== 0) c.update = true;
      if (incoming || !c.cur) {
        c.ncx = ox; c.ncy = oy;
        if (incoming) c.cur = true;
      }
      // Örnek başına çağrılıyor (1024'e kadar): tek karalama nesnesi
      const r = this._capOut || (this._capOut = { tex: null, cx: 0.5, cy: 0.5, own: false });
      if (c.state === 'held' && c.held) return this._capSet(r, c.held.tex, c.hcx, c.hcy, true);
      if (c.state === 'live') {
        if (back) return this._backCap ? this._capSet(r, this._backCap.tex, c.cx, c.cy, true) : false;
        return this._capSet(r, this._shapeSrcTex, c.cx, c.cy, false);
      }
      if (back) return false;
      return this._capSet(r, this._shapeSrcTex, ox, oy, false);
    }
    _capSet(r, tex, cx, cy, own) {
      r.tex = tex; r.cx = cx; r.cy = cy; r.own = own;
      return r;
    }

    /* Dokulu şeklin örnekleme durumu. Merkez 0,5 ve sarma kipi -1 olan
       şekil önceki karenin kendisini eski ayarla okuyor — hiçbir şey
       değişmiyor. Aksi hâlde: -1 olan eksen o anki adreslemeyi alıyor
       (bulanıklıktan sonra kenet, yoksa warp'ın bıraktığı); merkez
       kaydırılmışsa sarma shader'da, donanım tekrarlı (dikişte süzme
       karşı kenardan gelsin). Önceki kareyi değiştirdiyse true. */
    _shapeTexState(gl, cap, o) {
      const L = this.locShapeTex;
      const ox = cap ? cap.cx - 0.5 : 0, oy = cap ? cap.cy - 0.5 : 0;
      const shift = ox !== 0 || oy !== 0;
      const M = window.SVMilkdrop;
      if (!cap || (!cap.own && !shift && M.wrapAxis(o.x_wrap_mode) === null && M.wrapAxis(o.y_wrap_mode) === null)) {
        gl.uniform1f(L.on, 0);
        return false;
      }
      const lg = this._shapeLegacy || (this._shapeLegacy = [
        gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S), gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T)]);
      const ws = this._glWrap(o.x_wrap_mode, lg[0]);
      const wt = this._glWrap(o.y_wrap_mode, lg[1]);
      if (cap.own) gl.bindTexture(gl.TEXTURE_2D, cap.tex);
      if (shift) {
        const md = (w) => (w === gl.REPEAT ? 1 : w === gl.MIRRORED_REPEAT ? 2 : 0);
        gl.uniform1f(L.on, 1);
        gl.uniform2f(L.off, ox, oy);
        gl.uniform2i(L.wrap, md(ws), md(wt));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      } else {
        gl.uniform1f(L.on, 0);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, ws);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wt);
      }
      return !cap.own;
    }

    // Önceki karenin adreslemesi geri: sonraki şekiller ve dokunun öbür okuyucuları için
    _shapeTexRestore(gl) {
      const lg = this._shapeLegacy;
      if (!lg) return;
      gl.bindTexture(gl.TEXTURE_2D, this._shapeSrcTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, lg[0]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, lg[1]);
    }

    // Bir hedefin tam kopyası (aynı biçim ve boyut); `t` uyuyorsa yeniden kullanılıyor
    _copyInto(t, from) {
      const gl = this.gl;
      if (t && (t.w !== from.w || t.h !== from.h)) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); t = null; }
      if (!t) t = this._makeTarget(from.w, from.h);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fb);
      gl.blitFramebuffer(0, 0, from.w, from.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return t;
    }

    /* KARE SONU YAKALAMA (#1342). Bu karede kullanılmayan yuva bırakılıyor.
       Yenilenen yuva bir sonraki karede bu karenin görüntüsünü bu karenin
       merkeziyle okuyacak ('live'). Tutulan yuvanın anlık görüntüsü yoksa
       ya da yeni tutulduysa şimdi alınıyor: canlıydıysa son yakalama
       önceki karenin sonu (`src`, kendi merkeziyle), hiç yoksa bu kare.
       Geçişin ortasında tutulan yuvalar bir kez bu kareden yenileniyor. */
    _captureEnd(src, dst) {
      const S = this._caps;
      if (!S) return;
      const gl = this.gl;
      const mid = !!this.oldPreset && (this._capProg || 0) < 0.5 && this.blendProg >= 0.5;
      this._capProg = this.oldPreset ? this.blendProg : 0;
      for (let i = 0; i < S.length; i++) {
        const c = S[i];
        if (!c) continue;
        if (!c.used) {
          if (c.held) { gl.deleteTexture(c.held.tex); gl.deleteFramebuffer(c.held.fb); }
          S[i] = null;
          continue;
        }
        if (c.update) {
          c.state = 'live';
          c.cx = c.ncx; c.cy = c.ncy;
        } else if (c.state !== 'held' || mid) {
          const prev = c.state === 'live' && !mid;
          c.held = this._copyInto(c.held, prev ? src : dst);
          c.hcx = prev ? c.cx : c.ncx;
          c.hcy = prev ? c.cy : c.ncy;
          c.state = 'held';
        }
        c.used = false; c.update = false; c.cur = false;
      }
    }

    // Arkaya çizilecek bir şekil ya da dalga var mı (#1342)
    _backItems(P) {
      if (!P) return 0;
      const sh = (P.shapes || []).some((s) => s.enabled && s.drawBack);
      const wv = (P.waves || []).some((w) => w.enabled && w.drawBack);
      return (sh ? 1 : 0) | (wv ? 2 : 0);
    }

    /* ARKA ÇİZİM (#1342, MilkDrop 1.05 beta). `bDrawBack` olan şekil ve
       dalgalar önceki kareye — warp'ın girdisine — hareket vektörlerinden
       sonra, warp'tan önce: aynı karede warp ve sönümden geçip iz
       bırakıyorlar. Sıra önde olduğu gibi: önce şekiller, sonra dalgalar;
       geçişte önce eski preset, ikisi de aynı alfa çarpanıyla. */
    _drawBack(gl, src, audio, GW, GH, oldCtx) {
      const O = oldCtx ? this.oldPreset : null;
      const need = this._backItems(this.preset) | this._backItems(O);
      if (!need) return;
      // Dokulu arka şekil içine çizdiği kareyi okuyamaz: önce kopyası
      if (need & 1) this._backCap = this._copyInto(this._backCap, src);
      gl.bindFramebuffer(gl.FRAMEBUFFER, src.fb);
      gl.viewport(0, 0, GW, GH);
      if (need & 2) this._waveSamples(audio, this._fileVal('fwavescale', 1), this._fileVal('fwavesmoothing', 0.75));
      this._shapeSrcTex = src.tex;
      if (O) this._drawShapes(gl, GW, GH, O, 1 - this.blendProg, true);
      this._drawShapes(gl, GW, GH, this.preset, O ? this.blendProg : 1, true);
      if (O) this._drawCustomWaves(gl, audio, O, 1 - this.blendProg, true);
      this._drawCustomWaves(gl, audio, this.preset, O ? this.blendProg : 1, true);
    }

    /* Custom dalgalar. Referans pakette %32'si kullanıyor.

       Her nokta için per_point koşuyor ve x/y/renk oradan geliyor; yani
       bunlar "dalga formu" değil, presetin ses verisiyle çizdiği serbest
       eğriler. Sabit bir çizgi çizmek bu presetlerin tamamını kaybettiriyordu. */
    /* `P` ve `am`: şekillerdeki gibi — geçişte iki presetin dalgaları da
       çiziliyor ve alfa çarpanı hangisinin ne kadar göründüğünü veriyor. */
    _drawCustomWaves(gl, audio, preset, am, back) {
      const P = preset || this.preset;
      if (!P || !P.waves || !P.waves.length) return;
      const tb = audio.timeBytes;
      if (!tb || tb.length < 8) return;
      const aMul = typeof am === 'number' ? Math.max(0, Math.min(1, am)) : 1;
      if (aMul <= 0.002) return;
      const d = this.lineData;
      const out = this._waveOut || (this._waveOut = {});
      const cn = window.SVMilkdrop.colorNorm;
      /* Tayf KARE BASINA BIR KEZ ve KANAL BASINA. Bir presette birden
         fazla tayf dalgasi olabiliyor ve geciste iki presetin dalgalari
         ciziliyor; her biri icin 1024 noktali FFT kosturmak bedava degil.
         Hic tayf dalgasi yoksa hic hesaplanmiyor.

         MilkDrop'ta `value1` sol kanalin, `value2` sag kanalin tayfi, ve
         ikisi de HIZALANMAMIS ornekten (hizalama tayftan sonra koşuyor,
         pluginshell.cpp:834-835). `MilkdropSpectrum` en yeni 576 ornegi
         kendisi okuyor, yani kanalin ham bayt dizisi tam o. */
      const spec = this._wantAcc !== false && P.waves.some((w) => w.enabled && w.spectrum)
        ? this._frameSpectrum(audio) : null;
      this._specData = spec;
      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      /* EN-BOY (#580). MilkDrop özel dalganın noktasını en-boyun TERSİYLE
         çarpıyor (milkdropfs.cpp:2612-2613):
             v[j].x = (x*2-1) * m_fInvAspectX;  v[j].y = (y*-2+1) * m_fInvAspectY;
         Geniş ekranda x olduğu gibi, y W/H kadar uzuyor — 4:3'te 4/3, 16:9'da
         1,78. Bizde çarpan yoktu: dalga MilkDrop'takinden basıktı. Referans
         çizicide 960x720'de ölçüldü (genlik tam 4/3 kat). */
      const acc = this._wantAcc !== false;
      const invX = acc ? 1 / (this._aspX || 1) : 1;
      const invY = acc ? 1 / (this._aspY || 1) : 1;
      for (const w of P.waves) {
        // Arka çizim (#1342): `bDrawBack` dalgalar yalnız warp'tan önce
        if (acc ? !!w.drawBack !== !!back : back) continue;
        if (!P.waveFrame(w)) continue;
        /* Nokta sayısı per_frame'den SONRA okunuyor: preset onu sesle
           oynatabiliyor. `waveFrame` değeri kırpıp `frameSamples`a koyuyor.
           Eşik MilkDrop'unki: normalde 2, nokta kipinde 1 — tek nokta bir
           çizgi kuramaz ama bir nokta kurar. */
        const N = w.frameSamples;
        if (N < (w.useDots ? 1 : 2)) continue;
        this._customWaveSamples(tb, N, w, audio, P);
        const cw1 = this._cw1, cw2 = this._cw2;
        let count = 0;
        for (let i = 0; i < N; i++) {
          const sample = N > 1 ? i / (N - 1) : 0;
          const o = P.wavePoint(w, sample, cw1[i], cw2[i], out);
          const x = +o.x, y = +o.y;
          if (!isFinite(x) || !isFinite(y)) continue;
          const k = count * 6;
          d[k] = (x * 2 - 1) * invX;
          d[k + 1] = this._toClipY(y) * invY;
          /* milkdropfs.cpp:2487-2490 — nokta başına COLOR_NORM, ve
             `alpha_mult` yine içeride. */
          d[k + 2] = cn(o.r); d[k + 3] = cn(o.g); d[k + 4] = cn(o.b);
          d[k + 5] = cn((+o.a || 0) * aMul);
          count++;
        }
        /* Sonlu olmayan noktalar elendikten SONRA da eşik aynı kalmalı:
           çizgi iki nokta ister, nokta kipi bir. */
        if (count < (w.useDots ? 1 : 2)) continue;
        /* YUMUŞATMA, nokta kipi HARİÇ. Varsayılan dalganın aksine burada
           MilkDrop koşula bağlıyor (milkdropfs.cpp:2508):
               if (!pState->m_wave[i].bUseDots)
                   nSamples = SmoothWave(v, nSamples, v3);
           Mantıklı: nokta kipinde ara noktalar çizgiyi yumuşatmaz, sadece
           iki katı nokta basar. Korpusta 11.884 etkin dalga bloğunun
           4.086'sı nokta kipinde. */
        let vd = d, vn = count;
        if (this._wantAcc !== false && !w.useDots) {
          vd = this.waveData;
          vn = smoothWave(d, count, vd, 0, 0);
        }
        this._blend(gl, w.additive);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, vd, 0, vn * 6);
        const gw = this.gl2.width, gh = this.gl2.height;
        /* MilkDrop'un kuralı (milkdropfs.cpp:2650-2654): nokta boyu tampon
           1024 ve üstündeyse 2, değilse 1, kalınsa +1; dört geçiş yalnız
           kalın ÇİZGİDE. */
        this._strip(gl, w.useDots ? gl.POINTS : gl.LINE_STRIP, vd, vn, -1,
          gw, gh, w.thick ? 2 : 1, {
            its: (w.thick && !w.useDots) ? 4 : 1,
            pt: (gw >= 1024 ? 2 : 1) + (w.thick ? 1 : 0),
          });
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }

    /* Özel dalganın kendi örnekleri — KENDİ yumuşatmasıyla.

       Her özel dalga bloğunun `smoothing` değişkeni var ve varsayılanı 0,5,
       yani preset hiç yazmasa bile yumuşatma İSTENİYOR. Motor bu değeri
       ayrıştırıyor ama hiç kullanmıyordu: özel dalgaların hepsi ham örnekle
       çiziliyordu. Korpusta presetlerin %32'si özel dalga kullanıyor.

       Filtre kare dalganın filtresinden FARKLI ve bu bilinçli: karışım
       oranı `sqrt(smoothing * 0,98)` ve iki geçiş var — önce ileri, sonra
       geri. Çift geçiş faz kaymasını götürüyor, yani eğri kaymadan
       yumuşuyor. Tek geçiş kullanmak eğriyi bir uçtan öbürüne kaydırırdı.

       Ölçek yumuşatmadan SONRA uygulanıyor; önce uygulansaydı sonuç aynı
       olurdu ama MilkDrop'un sırası bu ve sayılar burada kayan noktada
       tutuluyor.

       value1/value2 MilkDrop'ta sol ve sağ kanal, ve "MilkDrop uyumu"
       açıkken burada da öyle: hizalanmış iki kanal (`SVMilkdropAudio.
       MilkdropWaves`), tayf dalgasında iki kanalın ayrı tayfı. Kapalıyken
       eski yol: tek kanalın `sep` kadar kaydırılmış iki okuması. */
    _customWaveSamples(tb, N, w, audio, preset) {
      const WP = preset || this.preset;
      if (!this._cw1 || this._cw1.length < N) {
        this._cw1 = new Float32Array(Math.max(512, N));
        this._cw2 = new Float32Array(Math.max(512, N));
      }
      const a = this._cw1, b = this._cw2;
      const acc = this._wantAcc !== false;
      /* `spectrum = 1` yazan dalga TAYFI istiyor, dalga bicimini degil.
         Korpusta 2.398 preset (%23,2) en az bir tayf dalgasi tasiyor.

         Tayf artik MilkDrop'un KENDI boru hattindan geliyor
         (`SVMilkdropAudio.MilkdropSpectrum`): ayni ±128 birimi, ayni Hann
         penceresi, ayni normallestirilmemis 1024 noktali FFT, ayni esitleyici.
         Eskiden gorsellestiricinin 0..1'e normallestirilmis `freq` dizisi
         veriliyordu: KAYNAK dogruydu ama OLCEK degildi, yani dalga dogru
         bicimde yanlis buyuklukte ciziliyordu — `0,15 * scaling * wave_scale`
         carpani MilkDrop'takinden bambaska bir sey uretiyordu.

         Tayf yoksa (olcum ortami, ses acilmamis) zaman verisine dusuluyor. */
      const fq = acc && w.spectrum && this._specData ? this._specData : null;
      const n = tb.length;

      /* INDISLEME MilkDrop'un indislemesi, ve iki yolda FARKLI.

         Tayfta: iki kanal da SIFIRDAN basliyor (`j0 = j1 = 0`) ve adim
         `t = (512 - sep) / N` — yani `sep` kanallari kaydirmiyor,
         gozler arasi ADIMI degistiriyor.

         Dalga biciminde: N ornek ARKA ARKAYA okunuyor, 480 orneklik
         tamponun ortasindan, iki kanal `sep/2` kadar ters yone kaydirilmis.
         Motor bunun yerine butun tamponu (2048 ornek) N'e sikistiriyordu:
         64 ornekli bir dalgada bu 32:1 seyreltme demek, yani ekranda
         gorunen sey dalganin kendisi degil ortusme gurultusu.

         Uyum acikken dalga bicimi `MilkdropWaves.custom`dan geliyor:
         hizalanmis iki kanal, C'nin tam sayi bolmesi ve dizinin disi
         MilkDrop'taki komsulukla. N = 512 icin okuma -16'dan basliyor —
         korpusun %33,1'inde en az bir boyle dalga var. Eski yol baslangici
         0'a kirpiyor (N = 512'de dalga 16 ornek kayik) ve dizinin disini
         2048'lik tamponun obur ucundan okuyor. */
      const SPEC_BINS = 512;
      const WAVE_MAX = 480; // NUM_WAVEFORM_SAMPLES
      if (fq) {
        const step = (SPEC_BINS - w.sep) / Math.max(1, N);
        for (let i = 0; i < N; i++) {
          const k = Math.min(SPEC_BINS - 1, Math.max(0, Math.floor(i * step)));
          a[i] = fq.left[k];
          b[i] = fq.right[k];
        }
      } else if (acc && this._waves) {
        this._waves.custom(N, w.sep, a, b);
      } else {
        const mid = Math.max(0, Math.floor((WAVE_MAX - N) / 2));
        const j0 = mid - (w.sep >> 1);
        const j1 = mid + (w.sep >> 1);
        for (let i = 0; i < N; i++) {
          a[i] = tb[(((i + j0) % n) + n) % n] - 128;
          b[i] = tb[(((i + j1) % n) + n) % n] - 128;
        }
      }
      let sm = acc && isFinite(w.smoothing) ? w.smoothing : 0;
      if (sm < 0) sm = 0; else if (sm > 1) sm = 1;
      if (sm > 0) {
        const m1 = Math.sqrt(sm * 0.98);
        const m2 = 1 - m1;
        for (let i = 1; i < N; i++) {
          a[i] = a[i] * m2 + a[i - 1] * m1;
          b[i] = b[i] * m2 + b[i - 1] * m1;
        }
        for (let i = N - 2; i >= 0; i--) {
          a[i] = a[i] * m2 + a[i + 1] * m1;
          b[i] = b[i] * m2 + b[i + 1] * m1;
        }
      }
      /* GENLIK. MilkDrop: `(tayf ? 0,15 : 0,004) * scaling * wave_scale`,
         ornekler ±128 biriminde. Motor bir ara 1 kullaniyordu — ozel
         dalgalarin hepsi olmasi gerekenin iki kati buyuklukteydi ve
         `wave_scale` onlara hic ulasmiyordu. Artik iki yol da MilkDrop'un
         carpanini KENDI biriminde kullaniyor.

         `wave_scale` dalganın KENDİ presetinin dosyasından, karışmadan
         (`pState->m_fWaveScale.eval(-1)`, milkdropfs.cpp:2429); 0 dalgayı
         düzleştiriyor. `|| 1` 102 presette 0'ı 1'e çeviriyordu (#580). */
      const ws = acc ? this._fileOf(WP, 'fwavescale', 1) : 1;
      const sc = acc ? (fq ? 0.15 : 0.004) * w.scaling * ws : w.scaling / 128;
      for (let i = 0; i < N; i++) { a[i] *= sc; b[i] *= sc; }
    }


    /* MilkDrop'un dalga örnekleri: iki kanal, kabaca -1..1, wave_scale ile
       ölçekli. Diziler 576 örnek ama çizim için geçerli olan 480'i
       (NUM_WAVEFORM_SAMPLES, defines.h:152): hizalama pencereyi en fazla
       95 örnek kaydırıp kuyruğu sıfırlıyor. Modlar ileriye bakabiliyor
       (`fL[i+32]` gibi) ve MilkDrop'ta da sıfırlanan kuyruğa uzanıyor.

       "MilkDrop uyumu" açıkken iki kanal gerçek sol ve sağ kanal, en yeni
       576 örnek, MilkDrop'un hizalamasıyla (`SVMilkdropAudio.MilkdropWaves`).
       Mono bir kaynakta iki kanal aynı ve 2, 3 ve 5 numaralı Lissajous
       modları bir köşegen çiziyor — MilkDrop'ta da öyle.

       Kapalıyken eski yol: tek kanalın 2048'lik tamponun başından okunan
       örnekleri, sağ kanal yerine aynı dizinin 128 örnek ötesi. */
    /* `bModWaveAlphaByVolume`: dalganın saydamlığını SESİN ŞİDDETİ sürüyor.

       Korpusta 4.027 preset (%38,9) açık bırakıyor ve motor bunu hiç
       okumuyordu — o presetlerde dalga sessizken de aynı parlaklıkta
       duruyor, yani müzikle bağı kopuyordu.

       Ses ölçüsü havuzdaki `bass/mid/treb` ortalaması, `vol` DEĞİL:
       presetlerin %37,9'u `vol`ü kendi denklemlerinde başka bir şey için
       yeniden yazıyor ve o değer buraya girseydi alfa preset yazarının
       hesabına göre değil, rastgele oynardı.

       Aralık ters yazılmış olabiliyor (başlangıç > bitiş); bölme sıfıra
       düşerse alfa sonsuz olur, o yüzden aralık korunuyor. */
    /* MILKDROP 3'ÜN BASİT DALGALARI, KİP 8–15 (#1342). Yalnız MilkDrop 3
       kurallarında (kip 16'ya göre kalan). Tarif BeatDrop v1.5'in açık
       kodundan (BSD-3) kendi sözlerimizle çıkarıldı; 13–15 orada MilkDrop
       3'ün yazarına atfediliyor. Ortak çizim yolu (yumuşatma, nokta, kalın,
       toplamalı, y çevirme) 0–7 ile aynı.

       8–11 kip 6/7'nin açılı çizgisini kuruyor (uçlar ±3, ±1,1'e kırpılmış,
       sapma parçanın kendi dikinde):
         8  tayf çizgisi: 256 nokta, sapma 0,1*ln(iki kanalın iki gözü / 2)
         9  büyük dalga: kip 6, sapma (L+R)/2 dört kat
         10 X: −0,75 ve +0,75 radyan (+3,15*gizem) iki çizgi, sol ve sağ
         11 iki dikey çizgi, x'te ∓0,45, sol ve sağ
       12–15 yörünge biçimleri:
         12 eğik sarmal: kenetli alfa x açısına da giriyor (öyle yazılmış)
         13 yıldız: kip 0'ın çemberi, harmanlama bölgesi n/rad kadar uzun;
            karışım 1'i aşıp salındığı için kollar çıkıyor
         14 çiçek: konum eksiyle giriyor (cos π ile çarpılmış)
         15 kement: tan(zaman/açı) ekranı boydan boya kat ediyor; x'te en-boy
            ve konum yok (öyle yazılmış)
       BeatDrop'un kendi iki kipi de (16, 17; MilkDrop 3'te yok) aynı yoldan:
         16 üçgen: çemberin açısı üç kenara bölünüyor, yarıçap kenarın
            dikine olan uzaklıktan (köşede sıfıra bölmesin diye en az 0,02),
            ±2'ye kenetli; harman yokken kapanıyor
         17 havai fişek: (1 - gizem) saniyede bir patlama, yeri patlamanın
            sırasından, hızla açılıp yavaş sönüyor; 256 nokta, sesin bas ve
            orta oranıyla büyüyor. BeatDrop sönümü nokta döngüsünün içinde
            256 kez çarpıyor (alfa ~sönüm^256, patlamanın ilk çeyreğinden
            sonra görünmüyor); kodun kendi notu "patlama yaşlandıkça sön"
            diyor, biz bir kez çarpıyoruz.
       Geçerli örneklerin dışına taşan okumalar (13/14'ün ikinci okuması)
       0 sayılıyor. Sonuç `this._wv`: nokta sayısı, kırılma noktası ve
       alfanın çarpanı. */
    _md3WaveMode(mode, c) {
      const { L, R, put, d, SAMPLES, acc, GW, posX, posY, myst, aspX, aspY } = c;
      const out = this._wv || (this._wv = { n: 0, breakAt: -1, alphaMul: 1 });
      out.breakAt = -1;
      out.alphaMul = 1;
      const time = this.time;
      const at = (a, j) => (j < a.length ? a[j] : 0);
      if (mode <= 11) {
        let half = SAMPLES / 2;
        if (acc) {
          const cap = Math.trunc(GW / 3);
          if (half > cap) half = cap;
        }
        // Açılı çizginin başı, adımı ve dikinin yönü
        const seg = (ang, cnt) => {
          const dx = Math.cos(ang), dy = Math.sin(ang);
          const cx = posX * Math.cos(ang + 1.57), cy = posX * Math.sin(ang + 1.57);
          const exs = [cx - dx * 3, cx + dx * 3];
          const eys = [cy - dy * 3, cy + dy * 3];
          clipWaveLine(exs, eys);
          const sx = (exs[1] - exs[0]) / cnt, sy = (eys[1] - eys[0]) / cnt;
          const a2 = Math.atan2(sy, sx);
          return { x: exs[0], y: eys[0], sx, sy, px: Math.cos(a2 + 1.57), py: Math.sin(a2 + 1.57) };
        };
        const line = (g, base, cnt, shiftX, disp) => {
          for (let i = 0; i < cnt; i++) {
            const f = disp(i);
            put(base + i, g.x + shiftX + g.sx * i + g.px * f, g.y + g.sy * i + g.py * f);
          }
        };
        if (mode === 8) {
          const cnt = 256;
          const sp = this._frameSpectrum(this._frameAudio);
          line(seg(1.57 * myst, cnt), 0, cnt, 0, (i) => {
            if (!sp) return 0;
            const v = (sp.left[i * 2] + sp.left[i * 2 + 1] + sp.right[i * 2] + sp.right[i * 2 + 1]) * 0.5;
            // ln(0) eksi sonsuz: tek nokta bütün şeridi bozmasın
            return 0.1 * Math.log(v > 1e-6 ? v : 1e-6);
          });
          out.n = cnt;
        } else if (mode === 9) {
          const off = Math.trunc((SAMPLES - half) / 2);
          line(seg(1.57 * myst, half), 0, half, 0, (i) => (L[i + off] + R[i + off]) * 0.5);
          out.n = half;
        } else {
          const gA = mode === 10 ? seg(-0.75 + 3.15 * myst, half) : seg(1.57, half);
          const gB = mode === 10 ? seg(0.75 + 3.15 * myst, half) : gA;
          const sh = mode === 11 ? 0.45 : 0;
          line(gA, 0, half, -sh, (i) => 0.35 * L[i]);
          line(gB, half, half, sh, (i) => 0.35 * R[i]);
          out.breakAt = half;
          out.n = half * 2;
        }
        return;
      }
      const n = SAMPLES / 2;
      if (mode === 16) {
        const inv = 1 / n, spin = time * 0.2;
        for (let i = 0; i < n; i++) {
          const p = i * inv;
          const ang = p * 6.28 + spin;
          let e = Math.cos(ang - ((Math.floor(p * 3) + 0.5) / 3 * 6.28 + spin));
          if (Math.abs(e) < 0.02) e = e < 0 ? -0.02 : 0.02;
          let rad = (0.7 + e * (L[i] + R[i]) * 0.5 + myst) / (2 * e);
          rad = rad > 2 ? 2 : rad < -2 ? -2 : rad;
          put(i, rad * Math.cos(ang) * aspY + posX, rad * Math.sin(ang) * aspX + posY);
        }
        if (this.oldPreset) { out.n = n; return; }
        put(n, d[0], d[1]);
        out.n = n + 1;
        return;
      }
      if (mode === 17) {
        const cnt = 256;
        const period = 1 - myst + 0.001;
        const phase = (time % period) / period;
        const seed = Math.trunc(time / period) * 10;
        const frac = (v) => v - Math.floor(v);
        // Patlamanın yeri; tohum hep 10'un katı olduğundan merkeze çekme dalı hiç tutmuyor
        const bx = frac(seed * 0.1345) * 2 - 1, by = frac(seed * 0.2783) * 2 - 1;
        const size = Math.min(1, phase * 4);
        const rel = this._rel || { bass: this.preset.get('bass') || 0, mid: this.preset.get('mid') || 0 };
        const boost = 1 + ((rel.bass || 0) + (rel.mid || 0));
        for (let i = 0; i < cnt; i++) {
          const ang = i / cnt * 6.283185;
          const j = (i * 3) % 480;
          const dist = size * (0.7 + 0.3 * ((seed + i * 0.1) % 1)) * (0.5 + 0.25 * (at(L, j) + at(R, j))) * boost;
          const sw = time * 3 + ang;
          const x = bx + Math.cos(ang) * dist + Math.cos(sw) * size * 0.1;
          const y = by + Math.sin(ang) * dist + Math.sin(sw) * size * 0.1;
          put(i, x * aspY + posX, y * aspX + posY);
        }
        out.n = cnt;
        out.alphaMul = 1 - Math.pow(phase, 3);
        return;
      }
      if (mode === 12) {
        for (let i = 0; i < n; i++) {
          const rad = 0.63 + 0.23 * R[i] + myst;
          const ang = 0.9 * L[i + 32] + 3.3 * time;
          put(i, rad * Math.cos(ang + c.alphaF) * aspY + posX, rad * Math.sin(ang) * aspX + posY);
        }
        out.n = n;
        return;
      }
      if (mode === 15) {
        for (let i = 0; i < n; i++) {
          let ang = 0.5 * (L[i + 32] + R[i + 32]) * 1.57 + 2 * time;
          // Sıfırda tan sonsuza gidiyor; tek nokta şeridi bozmasın
          if (Math.abs(ang) < 0.001) ang = ang < 0 ? -0.001 : 0.001;
          const t = time / ang;
          put(i, Math.cos(time) / 2 + Math.cos(ang * 2 + Math.tan(t)),
            Math.sin(time) * 2 * Math.sin(ang * 3.14) * aspX / 2.8 + posY);
        }
        out.n = n;
        return;
      }
      // 13 yıldız, 14 çiçek
      const off = (SAMPLES - n) / 2;
      const inv = 1 / (n - 1);
      const star = mode === 13;
      const k = star ? 0.4 : 0.7;
      const mono = (j) => (at(L, j) + at(R, j)) * 0.5;
      for (let i = 0; i < n; i++) {
        let rad = 0.7 + k * mono(i + off) + myst;
        const ang = i * inv * 6.28 + time * 0.2;
        if (i < n / rad) {
          let mix = i / (n * 0.1);
          if (star) {
            mix = 0.5 - 0.5 * Math.cos(mix * 3.1416);
            const rad2 = 0.5 + 0.4 * mono(i + n + off) + myst;
            rad = rad2 * (1 - mix) + rad * mix;
          } else {
            mix = 0.7 - 0.7 * Math.cos(mix * 3.1416);
            const rad2 = 0.7 + 0.7 * mono(i + n + off) + myst;
            rad = rad2 * (1 - mix) + rad * (mix * 2) / 8;
          }
        }
        if (star) put(i, rad * Math.cos(ang) * aspY + posX, rad * Math.sin(ang) * aspX + posY);
        else put(i, rad * Math.cos(ang * 3.1416) * aspY / 1.5 - posX, rad * Math.sin(ang - time / 3) * aspX / 1.5 - posY);
      }
      put(n, d[0], d[1]);
      out.n = n + 1;
    }

    /* KİPİN KENDİ ALFASI. MilkDrop bunu doku boyutuna bakan bir switch
       ile seçiyor: kip 2 ve 5 çarpıyor (milkdropfs.cpp:2750-2757 ve
       2864-2871), kip 3 ATIYOR (2775-2782), kip 1 sabit 1,25 ile çarpıyor
       (2728).

       SWITCH ARALIĞA ÇEVRİLDİ — bilerek sapma. MilkDrop 2'nin
       varsayılanında doku boyutu pencerenin kendi genişliği
       (plugin.cpp:1283-1295), yani yalnız 256/512/1024/2048'e bakan switch
       gerçek bir pencerede hiç tutmuyor: kaynağın "alfa sabit ve SOLUK"
       diye tarif ettiği kip 2 (2749) tam opak çiziliyor. Dal, MilkDrop 2
       tam boy dokuya geçerken ölmüş. Aralığa çevirince tarifteki niyet
       geri geliyor. 2048'in üstü için projectM'in değerleri alındı
       (Waveform.cpp, MaximizeColors).

       Kip 3'te çarpma değil ATAMA var: o 392 preset (%3,8) için wave_a'nın
       hükmü kalmıyor, MilkDrop'ta da kalmıyor. Tizle çarpan `treble_rel`
       ORANIN kendisi değil, ham bant toplamı (milkdropfs.cpp:2650:
       `mdsound.imm[2]`); bantlar MilkDrop'un zincirinden gelmiyorsa
       (zaman verisi yok) presetin gördüğü orana düşülüyor. */
    _waveModeAlpha(a, mode, GW) {
      // MilkDrop 3'ün 12. ve 15. kipleri de 1. kip gibi 1,25 ile çarpıyor
      if (mode === 1 || mode === 12 || mode === 15) return a * 1.25;
      if (mode === 2 || mode === 5) {
        return a * (GW <= 256 ? 0.07 : GW <= 512 ? 0.09 : GW <= 1024 ? 0.11 : GW <= 2048 ? 0.13 : 0.15);
      }
      if (mode === 3) {
        const base = GW <= 256 ? 0.075 : GW <= 512 ? 0.15 : GW <= 1024 ? 0.22 : GW <= 2048 ? 0.33 : 0.44;
        const t = this._bands ? this._bands.imm[2] : (this.preset.get('treb') || 0);
        return base * 1.3 * t * t;
      }
      return a;
    }

    /* Ses yüksekliğiyle sönen dalga. Anahtar ve aralık DOSYADAN (#580):
       MilkDrop üçünü de denklemlere açmıyor; aralık yazılmamışsa 0,75 ile
       0,95 ve geçişte doğrusal karışıyor, anahtar geçişin başından yeni
       presetin (milkdropfs.cpp:2693-2694, state.cpp:570-572). Havuzdan
       okumak eksik aralığı 0 yapıyordu. */
    _waveVolAlpha(a) {
      let alpha = isFinite(a) ? a : 1;
      const P = this.preset;
      if (this._wantAcc !== false && P && this._fileOf(P, 'bmodwavealphabyvolume', 0) !== 0) {
        const vol = ((P.get('bass') || 0) + (P.get('mid') || 0) + (P.get('treb') || 0)) / 3;
        const a0 = this._fileVal('fmodwavealphastart', 0.75);
        const a1 = this._fileVal('fmodwavealphaend', 0.95);
        const d = a1 - a0;
        if (Math.abs(d) > 1e-6) alpha *= (vol - a0) / d;
      }
      return Math.max(0, Math.min(1, isFinite(alpha) ? alpha : 1));
    }

    /* Karenin tayfı, kare başına ve kanal başına EN ÇOK bir kez (bkz.
       _drawCustomWaves): tayf dalgaları ve MilkDrop 3'ün 8. dalga kipi aynı
       çifti okuyor. Zaman verisi yoksa null. */
    _frameSpectrum(audio) {
      const tb = audio && audio.timeBytes;
      const S = window.SVMilkdropAudio;
      if (!tb || tb.length < 8 || !S || !S.MilkdropSpectrum) return null;
      if (!this._specL) {
        this._specL = new S.MilkdropSpectrum();
        this._specR = new S.MilkdropSpectrum();
        this._specPair = { left: this._specL.out, right: this._specR.out };
      }
      if (this._specStale) {
        this._specL.update(audio.timeL || tb);
        this._specR.update(audio.timeR || tb);
        this._specStale = false;
      }
      return this._specPair;
    }

    /* Karenin dalga verisi, kare başına bir kez: "MilkDrop uyumu" açıkken
       iki kanalın en yeni 576 örneği hizalanıyor; kanal verisi yoksa
       (eski bir kaynak) iki kanal da tek kanaldan. Kapalıyken ya da zaman
       verisi yokken durum atılıyor — anahtar yeniden açıldığında hizalama
       dakikalar önceki bir pencereyle değil sıfırdan başlasın. Tayf da
       yeni karede bir kez yeniden hesaplanacak. */
    _frameWaves(audio) {
      this._specStale = true;
      const tb = audio.timeBytes;
      if (this._wantAcc === false || !tb || tb.length < 8) {
        this._waves = null;
        return;
      }
      if (!this._waves) this._waves = new window.SVMilkdropAudio.MilkdropWaves();
      this._waves.update(audio.timeL || tb, audio.timeR || tb);
    }

    /* Ses örneklerini dalga biçimine hazırlar.

       `fWaveSmoothing` burada uygulanıyor ve UYGULANMIYORDU: örnek dizisi
       olduğu gibi çiziliyordu. Korpusta 8.171 preset (%79,0) sıfırdan
       büyük bir yumuşatma yazıyor, 4.007'si (%38,7) 0,75 ve üstü — yani
       yumuşatma istisna değil, presetlerin çoğunun beklediği normal hâl.
       Uygulanmayınca dalga olması gerekenden çok daha dişli çıkıyor ve
       yüksek yumuşatma isteyen presetlerde ince bir kıvrım yerine gürültü
       görünüyordu.

       Filtre TEK KUTUPLU ve TEK YÖNLÜ: her örnek bir öncekinin
       yumuşatılmış hâliyle karışıyor. Simetrik (ileri+geri) bir filtre
       daha "doğru" görünürdü ama MilkDrop'unki bu değil ve fark gözle
       görülüyor: tek yönlü filtre dalgayı hafifçe SAĞA kaydırıyor.

       Ölçek de karışıma giriyor (`s * (1 - sm)`), yoksa yumuşatma arttıkça
       genlik büyürdü. */
    _waveSamples(audio, scale, smoothing) {
      const tb = audio.timeBytes;
      if (!tb || tb.length < 8) return false;
      if (!this._fL) { this._fL = new Float32Array(576); this._fR = new Float32Array(576); }
      const L = this._fL, R = this._fR;
      const n = tb.length;
      /* Uyum açıkken 0 da bir ölçek: dalga düzleşiyor, MilkDrop'ta olduğu
         gibi (korpusta 102 preset `fWaveScale=0` yazıyor). Eski yol 0'ı
         "yok" sayıp 1'e çeviriyordu. */
      const s = isFinite(scale) && (scale !== 0 || this._wantAcc !== false) ? scale : 1;
      let sm = this._wantAcc !== false && isFinite(smoothing) ? smoothing : 0;
      if (sm < 0) sm = 0; else if (sm > 1) sm = 1;
      // Uyum açıkken hizalanmış iki kanal, aynı süzgeçle
      if (this._wantAcc !== false && this._waves) return this._waves.scaled(s, sm, L, R);
      const raw = (k) => (tb[k % n] - 128) / 128;
      const s2 = s * (1 - sm);
      L[0] = raw(0) * s;
      R[0] = raw(128) * s;
      for (let i = 1; i < 576; i++) {
        L[i] = raw(i) * s2 + L[i - 1] * sm;
        R[i] = raw(i + 128) * s2 + R[i - 1] * sm;
      }
      return true;
    }

    /* MilkDrop'un varsayılan dalga formu — SEKİZ ayrı biçim.

       Eskiden burada tek bir düz yatay çizgi vardı ve her preset onu
       çiziyordu. Oysa `nWaveMode` presetin en görünür ayarlarından biri:
       0 bir çember, 1 dönen bir yumak, 2/3 Lissajous, 4 yumuşatılmış yatay
       çizgi, 5 döndürülmüş sekiz, 6/7 açılı çift çizgi. Tek biçim çizmek,
       presetlerin çoğunu yazarının çizdiğinden bambaşka gösteriyordu.

       Formüller BeatDrop/MilkDrop2'nin DrawWave'inden alındı; sabitler
       (0.4, 0.53, 1.57, 2.3 ...) oradaki değerlerin aynısı — yuvarlarsak
       biçim gözle görülür şekilde kayıyor. */
    _drawWaveModes(gl, GW, GH) {
      const P = this.preset;
      const cl = window.SVMilkdrop.clampColor;
      /* KİP NUMARASI KESİLİYOR, yuvarlanmıyor: MilkDrop `(int)` ile kesip
         8'e göre kalan alıyor (milkdropfs.cpp:2653). Eksi bir numara C'de
         hiçbir case'e düşmüyor — MilkDrop o karede sıfırlanmış tepe
         noktalarını, yani ekranın ortasında bir noktayı çiziyor; biz hiç
         çizmiyoruz. Dosyada eksi ya da kesirli numara yazan preset yok,
         ama 50 preset (%0,5) kipi kare kare hesaplıyor. */
      const acc = this._wantAcc !== false;
      /* MilkDrop 3 kurallarında 18 kip (#1342): 8–15 MilkDrop 3'ün yeni basit
         dalgaları, 16–17 BeatDrop'unkiler (MilkDrop 3'ün kendisi 16'ya göre
         kalan alıyor; 16/17 yazan preset yok).
         MilkDrop 2 kuralında yine `% 8` — o dönemin 5 presetinin yazdığı
         8, yazarlarının gördüğü gibi 0'a dönüyor. */
      const NW = P.md3 ? 18 : 8;
      let mode;
      if (acc) {
        const t = Math.trunc(P.get('wave_mode')) % NW;
        if (!(t >= 0)) return;
        mode = t;
      } else {
        mode = ((Math.round(P.get('wave_mode')) % NW) + NW) % NW;
      }
      /* ALFA SIRASI MilkDrop'ta: wave_a → KİPİN ÇARPANI → sesle değiştirme
         → [0,1] kenetleme (her case'in sonunda, örn. 2697-2698). Motor
         önce kenetleyip kipin çarpanını sonra uyguluyordu; wave_a 1'in
         üstünde olan 2.054 presette (%19,9) çarpan kenetlenmiş 1'e binip
         sonucu yarıya indiriyordu: wave_a = 2 ve kip 2 için MilkDrop 0,18,
         motor 0,09. */
      let alpha = P.get('wave_a');
      if (acc) alpha = this._waveModeAlpha(alpha, mode, GW);
      alpha = this._waveVolAlpha(alpha);
      if (alpha <= 0.002) return;
      // Kip 12 kenetli alfayı açının içinde de kullanıyor (8 bite inmeden)
      const alphaF = alpha;

      const L = this._fL, R = this._fR;
      const d = this.lineData;
      const posX = (P.get('wave_x') || 0) * 2 - 1;
      /* wave_y'de ÇEVİRME YOK. Şekillerde var (`y*-2+1`), dalgada yok —
         MilkDrop kaynağı bunu "orijinalinde tersti, öyle bırakıyoruz" diye
         işaretliyor. İkisini aynı sanmak dalgayı ekranın yanlış yarısına
         koyuyor. Bütün noktaların y'si çizimden hemen önce ters çevriliyor
         (aşağıda, MilkDrop'un sırası). */
      const posY = (P.get('wave_y') || 0) * 2 - 1;
      let myst = P.get('wave_mystery') || 0;
      if ((mode === 0 || mode === 1 || mode === 4) && (myst < -1 || myst > 1)) {
        myst = myst * 0.5 + 0.5;
        myst -= Math.floor(myst);
        myst = Math.abs(myst) * 2 - 1;
      }
      // MilkDrop: kısa kenar 1, uzun kenar oranla küçültülür
      const aspX = GH > GW ? GW / GH : 1;
      const aspY = GW > GH ? GH / GW : 1;

      /* VARSAYILAN DALGA renk yolunda bir istisna var: MilkDrop burada
         COLOR_NORM'dan ÖNCE ayrıca KENETLİYOR (milkdropfs.cpp:2623-2628),
         yani rengi sarmıyor — şekil ve özel dalgada sarıyor. Sıra:
         kenetle, parlat, sonra 8 bite indir. Alfa da kenetli: her kip
         kendi dalının sonunda [0,1]'e çekiyor (örn. 2697-2698), yani
         COLOR_NORM'a hiç 1'in üstünde bir değer gitmiyor. */
      let cr = cl(P.get('wave_r')), cg = cl(P.get('wave_g')), cb = cl(P.get('wave_b'));
      // wave_brighten: en parlak kanalı 1'e çekip rengi doyurur
      if (P.get('wave_brighten')) {
        const mx = Math.max(cr, cg, cb);
        if (mx > 0.01) { cr /= mx; cg /= mx; cb /= mx; }
      }
      /* 8 bitlik tepe rengi, parlatmadan SONRA. Alfa kenetlenmediği için
         burada gerçekten sarabiliyor: `wave_a = 1,5` yazan bir preset
         MilkDrop'ta yarı saydam çiziliyor, bizde opak çiziliyordu. */
      const cn = window.SVMilkdrop.colorNorm;
      cr = cn(cr); cg = cn(cg); cb = cn(cb);
      alpha = cn(alpha);
      /* Uyum kapalıyken eski sıra duruyor: kipin çarpanı kenetlemeden ve
         8 bite inmeden SONRA. */
      if (!acc) {
        if (mode === 1 || mode === 12 || mode === 15) alpha = Math.min(1, alpha * 1.25);
        else if (mode === 2) alpha = Math.min(1, alpha * 0.09);
        else if (mode === 3) alpha = Math.min(1, alpha * 1.3);
      }

      /* Nokta sayısının çıkış noktası geçerli örnek sayısı: MilkDrop'ta
         480 (`nVerts = NUM_WAVEFORM_SAMPLES`, milkdropfs.cpp:2666). Motor
         512 kullanıyordu; hizalama kuyruğu sıfırladığından beri bu,
         Lissajous modlarında fazladan 32 noktanın merkeze çökmesi demek.
         Kapalıyken eski sayı. */
      const SAMPLES = acc ? 480 : 512;
      let n = SAMPLES;
      let off = 0;
      let breakAt = -1;
      const put = (i, x, y) => {
        const k = i * 6;
        d[k] = x; d[k + 1] = y;
        d[k + 2] = cr; d[k + 3] = cg; d[k + 4] = cb; d[k + 5] = alpha;
      };

      if (mode === 0) {
        n = SAMPLES / 2;
        off = (SAMPLES - n) / 2;
        const inv = 1 / (n - 1);
        /* ÇEMBER SAĞ KANALI okuyor (milkdropfs.cpp:2702 ve 2709: `fR`).
           Motor iki kanalın ortalamasını alıyordu — stereo bir kayıtta
           ortalama iki kanalın ortak yanını bırakıp farkını siliyor.
           Uyum kapalıyken eski hâli. */
        for (let i = 0; i < n; i++) {
          let rad = 0.5 + 0.4 * (acc ? R[i + off] : (L[i + off] + R[i + off]) * 0.5) + myst;
          const ang = i * inv * 6.28 + this.time * 0.2;
          // İlk %10 ikinci okumaya harmanlanıyor: çember kapanırken sıçramasın
          if (i < n / 10) {
            let mix = i / (n * 0.1);
            mix = 0.5 - 0.5 * Math.cos(mix * 3.1416);
            const j = i + n + off;
            const rad2 = 0.5 + 0.4 * (acc ? R[j] : (L[j] + R[j]) * 0.5) + myst;
            rad = rad2 * (1 - mix) + rad * mix;
          }
          put(i, rad * Math.cos(ang) * aspY + posX, rad * Math.sin(ang) * aspX + posY);
        }
        put(n, d[0], d[1]);
        n++;
      } else if (mode === 1) {
        n = SAMPLES / 2;
        for (let i = 0; i < n; i++) {
          const rad = 0.53 + 0.43 * R[i] + myst;
          const ang = L[i + 32] * 1.57 + this.time * 2.3;
          put(i, rad * Math.cos(ang) * aspY + posX, rad * Math.sin(ang) * aspX + posY);
        }
      } else if (mode === 2 || mode === 3) {
        // İkisi de aynı noktaları çiziyor; ayrıldıkları yer alfa (_waveModeAlpha)
        for (let i = 0; i < n; i++) {
          put(i, R[i] * aspY + posX, L[i + 32] * aspX + posY);
        }
      } else if (mode === 4) {
        off = 0;
        /* NOKTA SAYISI render genişliğinin ÜÇTE BİRİYLE sınırlı
           (milkdropfs.cpp:2742-2743) ve okuma geçerli örneklerin
           ORTASINDAN başlıyor (2745). Motor her zaman 480 noktayı dizinin
           BAŞINDAN okuyordu: dar bir pencerede MilkDrop'un çizdiğinden çok
           daha sık bir çizgi, ve hep dalganın ilk yarısı. Sınır geniş
           ekranda ısırmıyor: 1440 pikselde üçte bir zaten 480. */
        if (acc) {
          const cap = Math.trunc(GW / 3);
          if (n > cap) n = cap;
          off = Math.trunc((SAMPLES - n) / 2);
        }
        const w1 = 0.45 + 0.5 * (myst * 0.5 + 0.5);
        const w2 = 1 - w1;
        const inv = 1 / n;
        let px1 = 0, py1 = 0, px2 = 0, py2 = 0;
        for (let i = 0; i < n; i++) {
          let x = -1 + 2 * (i * inv) + posX + R[i + 25 + off] * 0.44;
          /* Y SOL kanaldan (milkdropfs.cpp:2748: `fL[i + sample_offset]`);
             motor iki kanalı ortalıyordu. X zaten sağ kanaldan okuyordu,
             yani iki kanal bu kipte ayrı iki eksene düşüyor. */
          let y = (acc ? L[i + off] : 0.5 * (L[i] + R[i])) * 0.47 + posY;
          // Kendi geçmişine bakan yumuşatma: çizgiyi akıcı bir şeride çeviriyor
          if (i > 1) {
            x = x * w2 + w1 * (px1 * 2 - px2);
            y = y * w2 + w1 * (py1 * 2 - py2);
          }
          put(i, x, y);
          px2 = px1; py2 = py1; px1 = x; py1 = y;
        }
      } else if (mode === 5) {
        const c = Math.cos(this.time * 0.3);
        const s = Math.sin(this.time * 0.3);
        for (let i = 0; i < n; i++) {
          const x0 = R[i] * L[i + 32] + L[i] * R[i + 32];
          const y0 = R[i] * R[i] - L[i + 32] * L[i + 32];
          put(i, (x0 * c - y0 * s) * aspY + posX, (x0 * s + y0 * c) * aspX + posY);
        }
      } else if (mode >= 8) {
        this._md3WaveMode(mode, {
          L, R, put, d, SAMPLES, acc, GW, posX, posY, myst, aspX, aspY, alphaF,
        });
        n = this._wv.n;
        breakAt = this._wv.breakAt;
        alpha *= this._wv.alphaMul;
      } else {
        /* 6 ve 7: açılı çizgi. MilkDrop'ta 6 TEK çizgi ve yalnız sol
           kanaldan (milkdropfs.cpp:2995-3001), 7 ise iki çizgi ve
           aralarındaki mesafe wave_y'den (3013-3030). Motor ikisini de
           çift çiziyordu: 6 yazan 753 preset (%7,3) sağ kanaldan ikinci
           bir çizgi ve aralarında bir açıklık görüyordu. Uyum kapalıyken
           eski hâli. */
        const two = mode === 7 || !acc;
        let half = SAMPLES / 2;
        /* Burada da genişliğin üçte biri sınır (milkdropfs.cpp:2907-2908)
           ve okuma ortadan (2913). */
        if (acc) {
          const cap = Math.trunc(GW / 3);
          if (half > cap) half = cap;
        }
        off = Math.trunc((SAMPLES - half) / 2);
        const ang = 1.57 * myst;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const cx = posX * Math.cos(ang + 1.57), cy = posX * Math.sin(ang + 1.57);
        const exs = [cx - dx * 3, cx + dx * 3];
        const eys = [cy - dy * 3, cy + dy * 3];
        /* ÇİZGİ EKRANA KIRPILIYOR ve noktalar kalan parçaya yayılıyor
           (milkdropfs.cpp:2937-2986). Motor her zaman ±3 uzunluğunda bir
           çizgiye yayıyordu: noktaların çoğu ekranın dışında kalıyor,
           görünen kısım MilkDrop'takinin üçte biri kadar nokta ile
           çiziliyordu. Sınır bilerek ±1,1: çift çizgide kanallar
           ayrıldığında dalga erken bitmesin. */
        if (acc) clipWaveLine(exs, eys);
        const ex = exs[0], ey = eys[0];
        const stepX = acc ? (exs[1] - exs[0]) / half : (dx * 6) / half;
        const stepY = acc ? (eys[1] - eys[0]) / half : (dy * 6) / half;
        // Dikey yön kırpılmış parçanın kendi yönünden (milkdropfs.cpp:2990-2992)
        let pdx = -dy, pdy = dx;
        if (acc) {
          const ang2 = Math.atan2(stepY, stepX);
          pdx = Math.cos(ang2 + 1.57);
          pdy = Math.sin(ang2 + 1.57);
        }
        // Tek çizgide ayırma yok: MilkDrop `sep`i yalnız çift çizgide hesaplıyor
        const sep = two ? Math.pow(posY * 0.5 + 0.5, 2) : 0;
        for (let i = 0; i < half; i++) {
          const f = 0.25 * L[i + off] + sep;
          put(i, ex + stepX * i + pdx * f, ey + stepY * i + pdy * f);
        }
        n = half;
        if (two) {
          for (let i = 0; i < half; i++) {
            const f = 0.25 * R[i + off] - sep;
            put(half + i, ex + stepX * i + pdx * f, ey + stepY * i + pdy * f);
          }
          breakAt = half;
          n = half * 2;
        }
      }

      if (n < 2) return;
      /* Renk/alfa yukarıda değişmiş olabilir; tepe verisine yeniden yaz.
         Sıra kırmızı, yeşil, mavi. Birincil kaynağın D3D11 çatalı burada
         yeşile `cb`, maviye `cg` yazıyor (milkdropfs.cpp:3101-3102), ama
         aktardığı D3D9 kodu `D3DCOLOR_RGBA_01(cr, cg, cb, alpha1)` diyor;
         yer değiştirme aktarımda girmiş, MilkDrop 2'de yok. */
      /* Y'LER TERS ÇEVRİLİYOR — MilkDrop da burada çeviriyor, "VMS öncesi
         MilkDrop'la tutarlı kalmak için" (milkdropfs.cpp:3223-3230, BeatDrop
         D3D9). İç tampon MilkDrop yönüne geçene kadar (#580) bu çevirme
         yoktu ve tamponun kendi aynalaması onu telafi ediyordu; referans
         çizicide dalga kipi 7 ile ölçüldü. Yumuşatma doğrusal, sırası fark
         etmiyor. */
      for (let i = 0; i < n; i++) {
        const k = i * 6;
        d[k + 1] = -d[k + 1];
        d[k + 2] = cr; d[k + 3] = cg; d[k + 4] = cb; d[k + 5] = alpha;
      }

      /* YUMUŞATMA. Varsayılan dalgada MilkDrop bunu KOŞULSUZ yapıyor —
         kaynakta `if (1)` yazıyor (milkdropfs.cpp:3117) — yani nokta
         kipinde bile, ki o zaman iki kat nokta çiziliyor.

         Bölünmüş dalga (mod 6 ve 7) iki parçayı AYRI AYRI yumuşatıyor;
         tek parça sayılsaydı iki şeridin arasına ekranı boydan boya kesen
         bir çizgi girerdi. Yeni kırılma noktası 2*(eski-1)+1, 2*eski
         değil. */
      let vd = d, vn = n, vbreak = breakAt;
      if (this._wantAcc !== false) {
        vd = this.waveData;
        if (breakAt > 0) {
          vbreak = smoothWave(d, breakAt, vd, 0, 0);
          vn = vbreak + smoothWave(d, n - breakAt, vd, breakAt, vbreak);
        } else {
          vn = smoothWave(d, n, vd, 0, 0);
        }
      }

      this._blend(gl, !!P.get('wave_additive'));
      gl.useProgram(this.lineProg);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vd, 0, vn * 6);
      const kind = P.get('wave_usedots') ? gl.POINTS : gl.LINE_STRIP;
      /* MilkDrop'un kuralı (milkdropfs.cpp:3259): kalın ya da nokta kipinde,
         tampon 512 ve üstündeyse dört geçiş; nokta boyu 1. */
      const thickW = !!P.get('wave_thick');
      this._strip(gl, kind, vd, vn, vbreak, GW, GH, thickW ? 2 : 1, {
        its: ((thickW || !!P.get('wave_usedots')) && GW >= 512) ? 4 : 1,
        pt: 1,
      });
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }

    /* Bir şeridi çizer; gerekirse kaydırılmış kopyalarıyla kalınlaştırır.

       İKİ AYRI SEBEPLE KALINLAŞTIRMA VAR:

       1) `wave_thick` — presetin kendi isteği. MilkDrop da çizgiyi bir texel
          kaydırıp tekrar çiziyor, çünkü gerçek kalın çizgi yok (WebGL'de de
          `lineWidth` çoğu sürücüde 1'e sabit).

       2) ÇÖZÜNÜRLÜK TELAFİSİ. Çizgiler bir texel kalınlığında, yani iç tampon
          büyüdükçe aynı çizgi oransal olarak daha az alan kaplıyor ve geri
          beslemeye daha az ışık bırakıyor. Ölçtük: tampon 320'den 1024'e
          çıkınca aynı presetin parlaklığı yirmide bire indi. Preset yazarı
          ağırlığı o dönemin ~512'lik tamponuna göre seçmiş; ağırlığı tampon
          boyutuyla orantılı tutmak, presetin amacını her çözünürlükte
          koruyor. Bilinçli bir sapma: MilkDrop bunu yapmıyor, ama MilkDrop
          da tamponu sabit tutuyordu. */
    /* ÇİZGİ AĞIRLIĞI — eski yolun kaç kez çizdiği.

       Tek bir yerde duruyor çünkü hem eski yol bunu kullanıyor hem de
       kenar yumuşatmalı yolun ışık koruma çarpanı buna göre hesaplanıyor.
       İkisi ayrışırsa AA açıkken presetlerin parlaklığı sessizce kayar. */
    _lineDraws(GW, thickMul) {
      /* Referans 320: presetlerin yazıldığı dönemin tipik iç tamponu bu
         genişlikteydi ve çizgi ağırlığı ona göre seçilmiş. */
      const weight = Math.max(1, Math.min(5, Math.round(GW / 320) * (thickMul || 1)));
      // Eski yol: bir asıl çizim + en fazla altı kaydırılmış kopya.
      const n = 1 + Math.min(6, Math.max(0, (weight - 1) * 3));
      /* ÇAKIŞMA DÜZELTMESİ. Çizim SAYISI bırakılan ışığın iyi bir vekili
         değil: kaydırılmış kopyalar birbirinin üstüne biniyor ve ışık
         doğrusal artmıyor. Kaydırma listesi dolduğunda (yedi çizim) sapma
         ölçülebilir hâle geliyor.

         ÖLÇÜLDÜ (512x384, decay=0, shader yok): ağırlık 2'den 4'e çıkınca
         ÇİZİM oranı 7/4 = 1,75, IŞIK oranı ise dalga modu 0/1/2/4/7'de
         1,58 / 1,58 / 1,76 / 1,53 / 1,59 ve şekil kenarlığında 1,41 —
         ortalama 1,58. Vekili düzeltmeden şerit o kadar fazla ışık
         bırakıyordu: aynı ölçümde dalga +16,0 / +33,7 / -9,6 / +19,0 /
         +17,1 yüzde sapıyordu.

         Katsayı 1,58/1,75 = 0,90. YALNIZCA liste dolduğunda uygulanıyor,
         yani `AA_TRIM`in kalibre edildiği ağırlık 2 durumu bit birebir
         aynı kalıyor. Sapma sıfırlanmıyor ve sıfırlanamaz — gerekçesi
         `_aaSetup` içinde: kayma segment SAYISINA bağlı, tek bir çarpanla
         kapatılamaz. Mod 1 ve 2 bu yüzden hâlâ uçta. */
      return n >= 7 ? n * 0.90 : n;
    }

    /* ŞERİT GEOMETRİSİ. Poli-çizgiyi iki yana açıp üçgen şeridine çevirir.

       Açılma TEKSEL uzayında yapılıyor, kırpma uzayında değil: kırpma
       uzayında sabit bir açılma en-boy oranı yüzünden yatay ve dikeyde
       farklı kalınlık verirdi — dikey çizgiler ince, yataylar kalın.

       BİRLEŞİM NOKTALARI GÖNYE (miter): her düğümde iki komşu segmentin
       normalleri toplanıp normalleniyor ve `1/cos(yarı açı)` ile
       uzatılıyor. Böylece şerit kesintisiz kalıyor ve segmentler ÜST ÜSTE
       BİNMİYOR — binseydi toplamalı karışımda birleşim noktaları iki kat
       parlak birer nokta olurdu, ki eski yolun görünür kusurlarından
       biriydi.

       GÖNYE SINIRI 4: keskin dönüşlerde `1/cos` sonsuza gidiyor ve şerit
       ekranın dışına fırlıyor. Sınırı aşınca düğümün kendi segment
       normaline düşülüyor; birleşimde küçük bir çentik kalıyor ama
       geometri sınırlı kalıyor. */
    _ribbon(d, n, closed, extPx, GW, GH, lenCorr) {
      const out = this.aaData;
      const sx = GW * 0.5, sy = GH * 0.5;
      const N = closed ? n + 1 : n;
      let w = 0;
      let pdx = 0, pdy = 0, hasPrev = false;
      for (let k = 0; k < N; k++) {
        const i = k % n;
        const px = d[i * 6] * sx, py = d[i * 6 + 1] * sy;
        // Bu düğümden SONRAKİ segmentin yönü
        let dx = 0, dy = 0;
        const j = closed ? (i + 1) % n : i + 1;
        if (closed || i + 1 < n) {
          dx = d[j * 6] * sx - px; dy = d[j * 6 + 1] * sy - py;
          const L = Math.sqrt(dx * dx + dy * dy);
          if (L > 1e-9) { dx /= L; dy /= L; } else { dx = pdx; dy = pdy; }
        } else { dx = pdx; dy = pdy; }
        if (!hasPrev) { pdx = dx; pdy = dy; hasPrev = true; }
        /* Gönye: iki normalin ortalaması. Normal = yönün dik çevrimi. */
        let mx = -(pdy + dy), my = (pdx + dx);
        const ml = Math.sqrt(mx * mx + my * my);
        let scale = 1;
        if (ml > 1e-9) {
          mx /= ml; my /= ml;
          const c = mx * -dy + my * dx;      // gönyenin segment normaline izdüşümü
          scale = Math.abs(c) > 0.25 ? 1 / c : 0;
        }
        if (!scale) { mx = -dy; my = dx; scale = 1; }   // gönye sınırı: düz normal
        const ox = mx * extPx * scale, oy = my * extPx * scale;
        /* UZUNLUK TELAFİSİ — eski yolla aynı ışığı bırakmak için.

           `gl.LINE_STRIP` elmas-çıkış kuralıyla tarıyor: bir segment için
           BASKIN eksende bir piksel basıyor, yani 45 derecelik bir çizgi
           birim uzunluk başına 1/√2 piksel alıyor. Şerit ise gerçek
           uzunluğu kaplıyor. Telafi olmadan çapraz ağırlıklı bir dalga
           %41'e kadar parlıyordu; ölçüldü, `Benski - Atom Smasher` tek
           başına 0,884'ten 1,000'e çıkmıştı.

           `max(|dx|, |dy|)` yön birimken tam olarak o oranı veriyor.
           Düğüm iki segmentin ortak noktası olduğu için ikisinin ortalaması
           alınıyor. `ince` kipte telafi YOK: orada amaç eski yolu taklit
           etmek değil, fiziksel olarak doğru çizgi. */
        let corr = 1;
        if (lenCorr) {
          corr = 0.5 * (Math.max(Math.abs(pdx), Math.abs(pdy)) +
                        Math.max(Math.abs(dx), Math.abs(dy)));
        }
        for (const side of [-1, 1]) {
          const o = w * 7;
          out[o] = (px + ox * side) / sx;
          out[o + 1] = (py + oy * side) / sy;
          out[o + 2] = side;
          out[o + 3] = d[i * 6 + 2]; out[o + 4] = d[i * 6 + 3];
          out[o + 5] = d[i * 6 + 4]; out[o + 6] = d[i * 6 + 5] * corr;
          w++;
        }
        pdx = dx; pdy = dy;
      }
      return w;
    }

    /* Şeridin GENİŞLİĞİ, KAZANCI ve tek seferlik GL kurulumu.

       Şerit yolu iki yerden çağrılıyor — bağlı çizgi (dalga, şekil
       kenarlığı) ve bağımsız parçalar (hareket vektörleri) — ve ikisinin de
       AYNI kalibrasyonu kullanması gerekiyor. İki yere kopyalanmış bir
       genişlik hesabı, biri güncellenip öteki unutulduğunda sessizce iki
       farklı kalınlık çizerdi. */
    _aaSetup(gl, GW, thickMul, md) {
      let half, gain;
      if (this._mdLight()) {
        /* MILKDROP'UN İZİ, KENARI YUMUŞAK (#752). MilkDrop bir çizgiyi ya
           tek geçişte bir teksel çiziyor ya da dört geçişte bir teksellik
           2x2 bloğa kaydırarak (milkdropfs.cpp:2371, 2654, 3259): iz 1 ya da
           2 teksel. Şerit o izi çiziyor ve her geçişin bıraktığı ışığı
           bırakıyor — kapsanan piksel çizginin kendi alfasını alıyor,
           ışık koruma çarpanı yok.

           Eski kalibrasyon eski yolun kaydırmalı kopyalarını hedefliyordu
           ve MilkDrop'un 2-5 katı ışık bırakıyordu; doyma sınırındaki geri
           besleme döngüleri geç karelerde patlıyordu (De-Orbit: parlaklık
           0,24, MilkDrop'ta 0,03).

           ÇÖZÜNÜRLÜK: `MD_LINE_REF` genişliğe kadar iz MilkDrop'unki;
           üstünde oranla genişliyor, piksel başına ışık aynı kalıyor. Görüntü
           o genişlikte çizilmiş MilkDrop görüntüsünün büyütülmüş hâli: 4K'da
           çizgi presetin yazıldığı tampondaki oranını koruyor, geri besleme
           dinamiği değişmiyor. */
        const foot = md && md.its >= 4 ? 2 : 1;
        /* Ölçek yalnız `smooth`ta. `thin` "gerçek kalınlık": her çözünürlükte
           MilkDrop'un pencere boyu tampondaki izi. */
        const sc = this._lineStyle === 'smooth' ? Math.max(1, GW / MD_LINE_REF) : 1;
        half = 0.5 * foot * sc;
        gain = AA_TRIM * ((md && md.its) || 1) / foot;
      } else {
        const draws = this._lineDraws(GW, thickMul);
        /* GENİŞLİK: 320'lik referansta bir teksel, yukarısında oranla. Eski
           yolun kademeli ağırlığından farklı olarak sürekli — 640'ta 2, 1024'te
           3,2, 1920'de 6 teksel. Görünen kalınlık çözünürlükten bağımsız
           kalıyor, ki presetin amacı buydu.

           `ince` kipinde referans 512: MilkDrop'un kendi çizgisi o boyuttaki
           tamponda bir tekseldi, yani bu GERÇEK kalınlık. Işık koruma yok,
           dolayısıyla dalga taşıyan presetler sönükleşiyor — kullanıcı bunu
           bilerek seçiyor. */
        const ref = this._lineStyle === 'thin' ? 512 : 320;
        const wPx = Math.max(1, (GW / ref) * (thickMul || 1));
        half = Math.max(0.5, wPx * 0.5);
        /* IŞIK KORUMA: şerit `2*half` teksel boyunca ışık bırakıyor, eski yol
           `draws` kez bir teksel. Oran ikisini eşitliyor. İnce kipte 1.

           AA_TRIM ÖLÇÜLMÜŞ BİR KALİBRASYON, türetilmiş değil. Kâğıt üstünde
           oran yeterli olmalıydı; ölçünce şerit tutarlı biçimde daha fazla
           ışık bıraktı. Sebebi `gl.LINE_STRIP`in tarama kuralı: her segmentin
           yalnızca baskın eksende piksel basıyor ve segment sonlarını
           düşürüyor, yani GL'nin çizdiği "uzunluk" gerçek uzunluktan kısa.
           Segment başına bir etki olduğu için tek bir sayıyla tam
           kapatılamıyor.

           Ölçüm (512x384, `decay=0`, shader yok — yani yalnızca o karenin
           bıraktığı ışık, döngünün kazancı karışmadan; dalga modu 0/1/2/4/7):
           katsayısız +19,3 / +22,0 / +3,0 / +18,8 / +20,6 yüzde;
           0,86 ile   +3,9 / +12,2 / -9,3 / +3,4 / +4,8.
           Tam sıfır olmuyor ve olamaz: sapma segment SAYISINA bağlı, tek bir
           çarpanla kapatılamaz. Mod 2 en kısa çizgiyi çiziyor, GL'nin segment
           başına fazladan pikseli orada oransal olarak ağır basıyor. */
        gain = this._lineStyle === 'thin' ? 1 : AA_TRIM * draws / (2 * half);
      }
      const L = this.locAA;
      gl.useProgram(this.aaProg);
      /* Şerit yarı genişlikten BİR TEKSEL daha geniş: yumuşama oraya
         sığınıyor ve kapsamanın integrali tam `2 * half` oluyor, ki ışık
         koruma hesabı buna dayanıyor. */
      const ext = half + 1;
      gl.uniform1f(L.uHalf, half);
      gl.uniform1f(L.uExt, ext);
      gl.uniform1f(L.uGain, gain);
      /* Toplamalı karışımda alfa 1'i aşabiliyor; saydam karışımda aşarsa
         `ONE_MINUS_SRC_ALPHA` negatife düşüp altındaki görüntüyü çıkarır. */
      gl.uniform1f(L.uMax, this._aaAdditive ? 64 : 1);
      gl.bindVertexArray(this.aaVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.aaVbo);
      return ext;
    }

    /* Kenar yumuşatmalı çizim. `d` şerit verisi, `n` nokta sayısı. */
    _aaStrip(gl, d, n, breakAt, GW, GH, thickMul, closed, md) {
      if (n < 2) return;
      const ext = this._aaSetup(gl, GW, thickMul, md);
      const draw1 = (off, cnt) => {
        if (cnt < 2) return;
        const v = this._ribbon(d.subarray(off * 6, (off + cnt) * 6), cnt,
          closed, ext, GW, GH, this._lineStyle !== 'thin' || this._mdLight());
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.aaData, 0, v * 7);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, v);
      };
      /* GÖRÜNMEZ PARÇADA KALEM KALDIRILIYOR. İki ucu da saydam (alfa ~0)
         bir parça ekrana hiçbir şey bırakmıyor, ama şeritte kalırsa
         komşu düğümlerin gönyesini ve uzunluk telafisini o parçanın
         yönüyle hesaplatıyor: tek dalgaya paketlenmiş birden çok eğride
         (MilkDrop 2'nin dört dalga sınırı için) her eğrinin başında
         kalınlaşmış, parlak bir "kanca" çıkıyordu. Şerit orada bölünüyor;
         görünen hiçbir piksel kaybolmuyor. Kapalı şeritte (şekil
         kenarlığı) bölme yok. */
      const AMIN = 1e-4;
      const seg = (off, cnt) => {
        if (closed || cnt < 2) { draw1(off, cnt); return; }
        let st = off;
        const end = off + cnt;
        for (let i = off; i + 1 < end; i++) {
          if (d[i * 6 + 5] <= AMIN && d[(i + 1) * 6 + 5] <= AMIN) {
            draw1(st, i + 1 - st);
            st = i + 1;
          }
        }
        draw1(st, end - st);
      };
      if (breakAt > 0) { seg(0, breakAt); seg(breakAt, n - breakAt); }
      else seg(0, n);
      gl.bindVertexArray(null);
    }

    /* BAĞIMSIZ PARÇALAR (hareket vektörleri). `gl.LINES` gibi: her iki nokta
       kendi çizgisi, aralarında süreklilik yok.

       Hepsi TEK bir üçgen şeridinde çiziliyor, parça başına bir çizim
       çağrısıyla değil: 64x48'lik bir ızgara 3072 vektör demek ve o kadar
       çizim çağrısı kareyi tek başına yerdi. Parçalar arasına DEJENERE
       bağlantı konuyor — sıfır alanlı üçgen hiç parça üretmiyor, dolayısıyla
       aradaki `side` değeri hiç örneklenmiyor. */
    _aaSegments(gl, d, n, GW, GH, thickMul, md) {
      if (n < 2) return;
      const ext = this._aaSetup(gl, GW, thickMul, md);
      const out = this.aaData;
      const sx = GW * 0.5, sy = GH * 0.5;
      const lenCorr = this._lineStyle !== 'thin' || this._mdLight();
      let w = 0;
      /* Tampon sınırı: parça başına en çok altı tepe (dört köşe + iki
         dejenere). Sığmayan parça çizilmiyor değil, o noktada boşaltılıyor. */
      const kapasite = Math.floor(out.length / 7);
      const bosalt = () => {
        if (w >= 4) {
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, w * 7);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, w);
        }
        w = 0;
      };
      const yaz = (px, py, side, o, corr) => {
        const k = w * 7;
        out[k] = px / sx; out[k + 1] = py / sy; out[k + 2] = side;
        out[k + 3] = d[o + 2]; out[k + 4] = d[o + 3];
        out[k + 5] = d[o + 4]; out[k + 6] = d[o + 5] * corr;
        w++;
      };
      for (let i = 0; i + 1 < n; i += 2) {
        if (w + 6 > kapasite) bosalt();
        const a = i * 6, b = (i + 1) * 6;
        const x0 = d[a] * sx, y0 = d[a + 1] * sy;
        const x1 = d[b] * sx, y1 = d[b + 1] * sy;
        let dx = x1 - x0, dy = y1 - y0;
        const L = Math.sqrt(dx * dx + dy * dy);
        if (L < 1e-9) continue;                    // sıfır uzunluk: çizilecek bir şey yok
        dx /= L; dy /= L;
        const ox = -dy * ext, oy = dx * ext;
        /* Uzunluk telafisi şeritteki ile aynı gerekçeyle: `gl.LINES` de
           elmas-çıkış kuralıyla tarıyor, yani çapraz bir parça birim uzunluk
           başına 1/√2 piksel alıyor. */
        const corr = lenCorr ? Math.max(Math.abs(dx), Math.abs(dy)) : 1;
        /* DEJENERE BAĞLANTI: bir öncekinin son tepesi ile yeninin ilk tepesi
           birer kez daha yazılıyor. İkisi ekleniyor, biri değil — tek tepe
           sarım yönünü ters çevirir ve sonraki parça arkaya bakan üçgenlere
           dönerdi. Önceki tepe olduğu gibi kopyalanıyor: üçgen sıfır alanlı
           olduğu için rengi zaten örneklenmiyor, ama kopyalamak "hangi renk
           doğru" sorusunu tümden ortadan kaldırıyor. */
        if (w > 0) {
          const k = (w - 1) * 7;
          for (let c = 0; c < 7; c++) out[w * 7 + c] = out[k + c];
          w++;
          yaz(x0 - ox, y0 - oy, -1, a, corr);
        }
        yaz(x0 - ox, y0 - oy, -1, a, corr);
        yaz(x0 + ox, y0 + oy, 1, a, corr);
        yaz(x1 - ox, y1 - oy, -1, b, corr);
        yaz(x1 + ox, y1 + oy, 1, b, corr);
      }
      bosalt();
      gl.bindVertexArray(null);
    }

    /* MILKDROP'UN GEÇİŞLERİ. `its` kez çiziliyor; her geçiş bir öncekinin
       üstüne bir teksel kaydırıyor — önce x, sonra y, sonra x geri, yani
       2x2'lik bir blok (milkdropfs.cpp:2376-2381, 2659-2664, 3263-3270).
       `d` sonunda geri alınıyor: çağıran tamponu yeniden kullanıyor. */
    _mdPasses(gl, d, n, its, GW, GH, draw) {
      draw();
      if (!(its > 1)) return;
      const ix = 2 / GW, iy = 2 / GH;
      const step = [[ix, 0], [0, iy], [-ix, 0]];
      let tx = 0, ty = 0;
      for (let it = 1; it < Math.min(4, its); it++) {
        const sx = step[it - 1][0], sy = step[it - 1][1];
        for (let i = 0; i < n; i++) { d[i * 6] += sx; d[i * 6 + 1] += sy; }
        tx += sx; ty += sy;
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 6);
        draw();
      }
      for (let i = 0; i < n; i++) { d[i * 6] -= tx; d[i * 6 + 1] -= ty; }
    }

    /* `md`: MilkDrop'un bu çizim için kuralı — `its` geçiş sayısı, `pt`
       nokta boyu (teksel). Noktalar HER biçimde bu kuralla çiziliyor:
       noktada kenar yumuşatacak bir şey yok, MilkDrop'un eşikleri (512,
       1024) boyu tamponla zaten büyütüyor. Çizgiler yalnız `milkdrop`
       biçiminde; ötekiler kendi kalınlık hesabını kullanıyor. */
    _strip(gl, kind, d, n, breakAt, GW, GH, thickMul, md) {
      /* KENAR YUMUŞATMALI YOL yalnızca ÇİZGİ için. Nokta kipinde şerit
         diye bir şey yok; noktalar eski yoldan çiziliyor. */
      /* KENAR YUMUŞATMALI YOL artık üç çizgi biçiminde de: dalga şeridi,
         şekil kenarlığı (kapalı şerit) ve hareket vektörleri (bağımsız
         parçalar). Aynı `lineStyle` ayarı üçünü birden sürüyor — biri
         yumuşak öteki tırtıklı çizilseydi ayar yarım kalırdı. Uyum açıkken
         `smooth` ve `thin` MilkDrop'un iziyle ve ışığıyla çiziyor
         (`_mdLight`, #752). */
      const aa = this._lineStyle !== 'milkdrop' && this.aaProg;
      if (aa && kind === gl.LINES) {
        this._aaSegments(gl, d, n, GW, GH, thickMul, md);
        gl.useProgram(this.lineProg);
        gl.bindVertexArray(this.lineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
        return;
      }
      if (aa && (kind === gl.LINE_STRIP || kind === gl.LINE_LOOP)) {
        this._aaStrip(gl, d, n, breakAt, GW, GH, thickMul, kind === gl.LINE_LOOP, md);
        /* Çağıran `lineProg`/`lineVao`yu bağlı bırakmıştı; AA yolu ikisini
           de değiştirdi. Sıradaki çizim kendi programını bağlamazsa yanlış
           gölgelendiriciyle çizerdi. */
        gl.useProgram(this.lineProg);
        gl.bindVertexArray(this.lineVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.lineVbo);
        return;
      }
      const draw = () => {
        if (breakAt > 0) {
          gl.drawArrays(kind, 0, breakAt);
          gl.drawArrays(kind, breakAt, n - breakAt);
        } else {
          gl.drawArrays(kind, 0, n);
        }
      };
      const its = (md && md.its) || 1;
      if (kind === gl.POINTS) {
        if (this.locLine) gl.uniform1f(this.locLine.uPointSize, (md && md.pt) || 1);
        this._mdPasses(gl, d, n, its, GW, GH, draw);
        return;
      }
      if (this._lineStyle === 'milkdrop' && md) {
        this._mdPasses(gl, d, n, its, GW, GH, draw);
        return;
      }
      draw();
      /* ŞİŞİRME çizgi biçimlerinin hepsinde: dalga şeridi (LINE_STRIP),
         şekil kenarlığı (LINE_LOOP) ve hareket vektörleri (LINES). MilkDrop
         üçünü de kendi tamponunda bir teksel çiziyor ve bizim tamponumuz
         çok daha büyük — telafi edilmezse üçü de oranla incelip sönükleşir.
         Nokta kipi (POINTS) dışarıda: orada çizgi yok. */
      if (kind !== gl.LINE_STRIP && kind !== gl.LINE_LOOP && kind !== gl.LINES) return;
      /* Referans 320: presetlerin yazıldığı dönemin tipik iç tamponu bu
         genişlikteydi ve çizgi ağırlığı ona göre seçilmiş. 512'yi referans
         alınca 640'lık bir tamponda telafi hiç devreye girmiyor ve preset
         gözle görülür biçimde sönük kalıyordu — parlaklık izinde ölçtük. */
      const weight = Math.max(1, Math.min(5, Math.round(GW / 320) * (thickMul || 1)));
      if (weight < 2) return;
      const ox = 2 / GW, oy = 2 / GH;
      const offsets = [[ox, 0], [0, oy], [ox, oy], [-ox, 0], [0, -oy], [-ox, -oy]];
      for (let k = 0; k < Math.min(offsets.length, (weight - 1) * 3); k++) {
        const sx = offsets[k][0], sy = offsets[k][1];
        for (let i = 0; i < n; i++) { d[i * 6] += sx; d[i * 6 + 1] += sy; }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 6);
        draw();
        for (let i = 0; i < n; i++) { d[i * 6] -= sx; d[i * 6 + 1] -= sy; }
      }
    }


    // ------------------------------------------------------------ sprite'lar
    /* SPRITE KOMUTLARI (#577). Ana süreç panelden, denetleyiciden ya da
       görselleştirici penceresinin tuşlarından gelen başlatma/silme
       komutunu HER motora yolluyor (pencereler, Spout/Syphon, web çıkışı,
       panel önizlemesi); sayfa onları sırayla `SVMdSpriteQueue`a koyuyor.
       Her ekran aynı komutları aynı sırayla uyguluyor ve başlatma tohumu
       komutla geldiği için sprite'ın `rand`ı her ekranda aynı (#585).
       Dışa aktarıcı komut almıyor: canlı sprite gösterinin anlık bir
       parçası, işin değil — MilkDrop'ta da elle başlatılıyor. */
    /* BAŞLATMA RESİM HAZIR OLUNCA. MilkDrop resmi başlatırken eşzamanlı
       yüklüyor: sprite ömrünün tamamını resmiyle geçiriyor. Burada resim
       eşzamansız geliyor; sprite hemen başlasaydı ilk kareleri resimsiz
       geçerdi ve kısa ömürlü bir sprite (ör. sekiz karede ölüp izini
       bırakan) hiç görünmezdi — ölçüldü, öyle oldu. Başlatma resim gelene
       kadar bekliyor ve sprite'ın saati o kareden başlıyor.

       Komutlar SIRAYLA: bekleyen bir başlatmanın arkasındaki silme de
       bekliyor, yoksa "başlat, sonra hepsini sil" tersine uygulanırdı ve
       yuva sırası ekranlar arasında ayrışırdı. Resim yüklenemezse ya da
       SPRITE_WAIT_MS içinde gelmezse başlatma düşüyor — MilkDrop'ta da
       resmi açılamayan sprite başlamıyor. */
    _takeSpriteCommands() {
      const q = typeof window !== 'undefined' && window.SVMdSpriteQueue;
      if (q && q.length) {
        for (const c of q) {
          if (!c || !(c.id > this._spriteSeq)) continue;
          this._spriteSeq = c.id;
          this._spriteWait.push({ c, at: 0 });
        }
      }
      while (this._spriteWait.length) {
        const w = this._spriteWait[0];
        const c = w.c;
        if (c.op === 'launch' && c.def) {
          if (!this._spriteTexFor(c.key, c.def.colorkey)) {
            const rec = this._spriteTex.get(c.key);
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (!w.at) w.at = now;
            if (rec && !rec.failed && now - w.at < SPRITE_WAIT_MS) break;
            this._spriteWait.shift();
            continue;
          }
        }
        this._spriteWait.shift();
        this._spriteCommand(c);
      }
    }

    _spriteCommand(c) {
      const S = typeof window !== 'undefined' && window.SVMilkdropSprites;
      const M = typeof window !== 'undefined' && window.SVMilkdrop;
      if (!S || !M) return;
      if (!this.sprites) this.sprites = new S.SpriteSet(M);
      this.sprites.setAccurate(this._wantAcc !== false);
      if (c.op === 'launch' && c.def) {
        this.sprites.launch(c.def, { seed: c.seed, time: this.time, frame: this.frameNo, key: c.key });
      } else if (c.op === 'kill') this.sprites.killNum(c.num);
      else if (c.op === 'newest') this.sprites.killNewest();
      else if (c.op === 'oldest') this.sprites.killOldest();
      else if (c.op === 'all') this.sprites.killAll();
    }

    /* Sprite dokusu, resim kimliğine göre. İlk istekte ana süreçten
       (uygulamada IPC'den data adresi, web çıkışında yayın sunucusundan
       bir adres) isteniyor ve gelene kadar null. Sprite'ın KODU yine her
       kare çalışıyor — yalnız çizim bekliyor; böylece sprite'ın durumu
       resmin hangi karede geldiğine bağlı kalmıyor ve ekranlar ayrışmıyor.
       Aynı resmi kullanan sprite'lar tek dokuyu paylaşıyor; renk anahtarı
       dokuyu İLK yükleyen sprite'ınki (MilkDrop'ta da öyle). */
    _spriteTexFor(key, colorkey) {
      let t = this._spriteTex.get(key);
      if (t) return t.tex ? t : null;
      t = { tex: null, w: 0, h: 0, failed: false };
      this._spriteTex.set(key, t);
      const api = typeof window !== 'undefined' ? window.api : null;
      /* Gömülü sprite (#1342): `emb:<klasör>/<ad>`. Resim doku klasöründe
         aranıyor — önce `sprites` alt klasörü (MilkDrop 3'ün düzeni), sonra
         klasörün kendisi; bulunmazsa sprite sessizce çizilmiyor. */
      if (key.startsWith('emb:')) {
        const body = key.slice(4);
        const cut = body.indexOf('/');
        const img = body.slice(cut + 1);
        const tries = body.slice(0, cut) === 'sprites' ? [[img, 'sprites'], [img, '']] : [[img, ''], [img, 'sprites']];
        if (!api || !api.milkdropTexture) { t.failed = true; return null; }
        let i = 0;
        const next = () => {
          if (i >= tries.length || this._spriteTex.get(key) !== t || !this.gl) { t.failed = true; return; }
          const [name, sub] = tries[i++];
          Promise.resolve(sub ? api.milkdropTexture(name, sub) : api.milkdropTexture(name)).then((r) => {
            const src = r && (r.url || r.dataUrl);
            if (!src) { next(); return; }
            const im = new Image();
            im.onload = () => this._placeSpriteTexture(key, t, im, colorkey);
            im.onerror = next;
            im.src = src;
          }).catch(next);
        };
        next();
        return null;
      }
      if (!api || !api.milkdropSpriteImage) { t.failed = true; return null; }
      Promise.resolve(api.milkdropSpriteImage(key)).then((r) => {
        const src = r && (r.url || r.dataUrl);
        if (!src || this._spriteTex.get(key) !== t || !this.gl) { t.failed = true; return; }
        const img = new Image();
        img.onload = () => this._placeSpriteTexture(key, t, img, colorkey);
        img.onerror = () => { t.failed = true; };
        img.src = src;
      }).catch(() => { t.failed = true; });
      return null;
    }

    /* Renk anahtarı piksellere uygulanıyor, yani resim önce bir 2D tuvale
       çiziliyor. MilkDrop resmi 2048x2048'e kadar kabul ediyordu; büyüğü
       oranı korunarak o sınıra küçültülüyor. Mipmap: sprite çoğu zaman
       küçültülerek çiziliyor ve süzülmeden kırpılmış görünürdü. Sarma
       TEKRAR — `repeatx/y` dokuyu döşüyor. */
    _placeSpriteTexture(key, t, img, colorkey) {
      const gl = this.gl;
      if (!gl || (gl.isContextLost && gl.isContextLost()) || this._spriteTex.get(key) !== t) return;
      const S = window.SVMilkdropSprites;
      const k = Math.min(1, 2048 / Math.max(1, img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k));
      const h = Math.max(1, Math.round(img.naturalHeight * k));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, w, h);
      const data = x.getImageData(0, 0, w, h);
      S.applyColorKey(data.data, colorkey >>> 0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data.data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.bindTexture(gl.TEXTURE_2D, null);
      t.tex = tex;
      t.w = w;
      t.h = h;
    }

    /* Hiçbir sprite'ın kullanmadığı doku hemen bırakılıyor — MilkDrop da
       resmin son örneği gidince dokuyu siliyor. Sonraki başlatma resmi
       yeniden, kendi renk anahtarıyla yüklüyor. */
    _releaseSpriteTex() {
      if (!this._spriteTex.size) return;
      const used = new Set();
      if (this.sprites) for (const s of this.sprites.slots) if (s) used.add(s.key);
      for (const E of [this._emb, this._embOld]) {
        if (E && E.set) for (const s of E.set.slots) if (s) used.add(s.key);
      }
      // Başlamayı bekleyenlerin resmi de: bırakılsaydı hiç hazır olmazdı
      for (const w of this._spriteWait) if (w.c.op === 'launch') used.add(w.c.key);
      for (const [key, t] of this._spriteTex) {
        if (used.has(key)) continue;
        if (t.tex && this.gl) this.gl.deleteTexture(t.tex);
        this._spriteTex.delete(key);
      }
    }

    _ensureSpriteGL(gl) {
      if (this.spriteProg) return true;
      if (this._spriteFail) return false;
      const p = this._link(SPRITE_VERT, SPRITE_FRAG);
      if (!p.ok) { this._spriteFail = true; return false; }
      this.spriteProg = p.prog;
      this.locSprite = {
        uTex: gl.getUniformLocation(p.prog, 'uTex'),
        uCol: gl.getUniformLocation(p.prog, 'uCol'),
        uTexAlpha: gl.getUniformLocation(p.prog, 'uTexAlpha'),
        uYSign: gl.getUniformLocation(p.prog, 'uYSign'),
        uShape: gl.getUniformLocation(p.prog, 'uShape'),
      };
      this.spriteVao = gl.createVertexArray();
      this.spriteVbo = gl.createBuffer();
      gl.bindVertexArray(this.spriteVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteVbo);
      gl.bufferData(gl.ARRAY_BUFFER, 16 * 4, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      gl.bindVertexArray(null);
      return true;
    }

    /* Bir kare sprite. Önce komutlar, sonra her sprite'ın kodu (yuva
       sırasıyla), sonra çizim: `burn` açıksa önce geri beslemeye, sonra
       görüntüye — MilkDrop'un sırası. Hedeflerin alfa kanalına dokunulmuyor
       (renk maskesi): karışım kiplerinin alfası yalnız karışımı belirliyor. */
    _drawSprites(gl, dst, outFb, GW, GH) {
      this._takeSpriteCommands();
      const top = this._embLists ? this._embLists[4] : null;
      if ((!this.sprites || !this.sprites.count()) && !(top && top.length)) { this._releaseSpriteTex(); return; }
      let list = top && top.length ? top : [];
      if (this.sprites && this.sprites.count()) {
        this.sprites.setAccurate(this._wantAcc !== false);
        list = list.concat(this.sprites.step(this._spriteIn || {}));
      }
      this._spriteList(gl, list, dst, outFb, GW, GH, 1);
      this._releaseSpriteTex();
    }

    /* MILKDROP 3'ÜN GÖMÜLÜ SPRITE'LARI (#1342, shared/milkdrop-sprites.js
       parseEmbedded). Preset dosyasının taşıdığı sprite'lar dosyaya bağlı:
       dosya yüklenince başlıyor, başka dosyaya geçilince bitiyor; .milk2'nin
       iki aşaması aynı dosya. Geçişte eskiler söner, yeniler belirir —
       geçiş süresince, KENDİ saatleriyle (.milk2'nin karışımı donuk
       durduğundan presetin geçiş ilerlemesi kullanılamıyor). Sert geçişte
       hemen. Ayarda kapatılabiliyor (MilkDrop 3 onları G tuşuna dek
       engelliyor; burada presetin istediği çiziliyor). */
    _embSwitch(key, text, bt) {
      if (this._emb && this._emb.key === key) return;
      const S = window.SVMilkdropSprites;
      const now = this._spriteIn ? this._spriteIn.time : this.time;
      const old = this._emb;
      this._embOld = old && old.set && bt > 0 ? { key: old.key, set: old.set, t0: now, dur: bt } : null;
      this._emb = { key, set: null, t0: now, dur: old ? bt : 0 };
      const defs = S && S.parseEmbedded ? S.parseEmbedded(text) : [];
      if (!defs.length || !window.SVMilkdrop) return;
      const set = new S.SpriteSet(window.SVMilkdrop);
      set.setAccurate(this._wantAcc !== false);
      const frame = this._spriteIn ? this._spriteIn.frame : this.frameNo;
      defs.forEach((d, i) => set.launch(d, {
        seed: hashSeed(key + '#sprite' + i), time: now, frame,
        key: 'emb:' + d.folder + '/' + d.img,
      }));
      this._emb.set = set;
    }

    /* Karede bir kez: gömülü sprite'ların kodu ve katmanlara dağıtım.
       Ağırlık (geçişte sönme/belirme) alfaya çarpılıyor. */
    _embStep() {
      this._embLists = null;
      if (this._embOff) return;
      const inp = this._spriteIn || {};
      const now = Number(inp.time) || 0;
      const ramp = (E) => (E.dur > 0 ? Math.max(0, Math.min(1, (now - E.t0) / E.dur)) : 1);
      if (this._embOld && ramp(this._embOld) >= 1) this._embOld = null;
      const parts = [[this._embOld, (E) => 1 - ramp(E)], [this._emb, ramp]];
      for (const [E, wOf] of parts) {
        if (!E || !E.set || !E.set.count()) continue;
        const w = wOf(E);
        E.set.setAccurate(this._wantAcc !== false);
        for (const d of E.set.step(inp)) {
          /* Geçişteki solma `a`dan ayrı da taşınıyor: 5, 6, 9 ve 10 numaralı
             kipler presetin `a`sını yok sayıyor (MilkDrop 3'te ölçüldü),
             ama sprite yine de geçişte sönmeli (bkz. spriteColor). */
          d.fade = w;
          if (w < 1) d.a *= w;
          if (!this._embLists) this._embLists = [[], [], [], [], []];
          this._embLists[d.layer >= 0 && d.layer < 5 ? d.layer : 4].push(d);
        }
      }
    }

    /* Derin katmanlar (0..3) yapılmakta olan kareye: geri beslemenin
       parçası, ayrıca basılmıyor. Ardından hedef ve görünüm yerinde. */
    _drawEmbLayer(gl, layer, dst, GW, GH) {
      const list = this._embLists ? this._embLists[layer] : null;
      if (!list || !list.length || !dst) return;
      this._spriteList(gl, list, null, dst.fb, GW, GH, -1);
    }

    /* Bir çizim listesi. `burnDst`: `burn` açıklar ayrıca oraya basılıyor
       (yalnız üst katman); `outFb`/`ySign`: asıl hedef ve yönü. */
    _spriteList(gl, list, burnDst, outFb, GW, GH, ySign) {
      const S = window.SVMilkdropSprites;
      if (list.length && this._ensureSpriteGL(gl)) {
        const L = this.locSprite;
        gl.useProgram(this.spriteProg);
        gl.bindVertexArray(this.spriteVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteVbo);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindSampler(0, null);
        gl.uniform1i(L.uTex, 0);
        gl.colorMask(true, true, true, false);
        const blend = (b) => {
          gl.blendEquation(gl.FUNC_ADD);
          if (!b) { gl.disable(gl.BLEND); return; }
          gl.enable(gl.BLEND);
          if (b === 'add') gl.blendFunc(gl.ONE, gl.ONE);
          else if (b === 'srccolor') gl.blendFunc(gl.SRC_COLOR, gl.ONE_MINUS_SRC_COLOR);
          else if (b === 'mul') gl.blendFunc(gl.DST_COLOR, gl.ZERO);
          else if (b === 'premul') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        };
        for (const d of list) {
          const t = this._spriteTexFor(d.key, d.colorkey);
          if (!t) continue;
          const c = S.spriteColor(d, window.SVMilkdrop);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.spriteQuad(d, t.w, t.h, GW, GH));
          gl.bindTexture(gl.TEXTURE_2D, t.tex);
          gl.uniform4f(L.uCol, c.color[0], c.color[1], c.color[2], c.color[3]);
          gl.uniform1f(L.uTexAlpha, c.texAlpha ? 1 : 0);
          gl.uniform1i(L.uShape, c.shape || 0);
          blend(c.blend);
          if (d.burn && burnDst) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, burnDst.fb);
            gl.viewport(0, 0, GW, GH);
            gl.uniform1f(L.uYSign, -1);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER, outFb);
          gl.viewport(0, 0, GW, GH);
          gl.uniform1f(L.uYSign, ySign);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.disable(gl.BLEND);
        gl.blendEquation(gl.FUNC_ADD);
        gl.colorMask(true, true, true, true);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindVertexArray(null);
        // Sonraki çizim (flaş sınırlayıcı ya da karenin geri kalanı) aynı hedefte bekliyor
        gl.bindFramebuffer(gl.FRAMEBUFFER, outFb);
        gl.viewport(0, 0, GW, GH);
      }
    }

    /* Panelin ve tanının gördüğü: çalışan sprite'ların numaraları, yuva
       sırasıyla. */
    spritesLive() {
      return this.sprites ? this.sprites.slots.filter(Boolean).map((s) => s.num) : [];
    }

    // Motor kurulamazsa sahne boş kalmasın
    _fallback(W, H) {
      this._coverW = 0;
      const c = this.ctx;
      c.clearRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.font = Math.round(Math.min(W, H) * 0.03) + 'px system-ui, sans-serif';
      c.textAlign = 'center';
      const rawMsg = this.error || 'MilkDrop motoru başlatılamadı';
      const msg = (window.SVI18n && window.SVI18n.t) ? window.SVI18n.t(rawMsg) : rawMsg;
      const maxW = Math.max(40, W * 0.86);
      const words = String(msg).split(/\s+/);
      const lines = [];
      let line = '';
      words.forEach((w) => {
        const next = line ? (line + ' ' + w) : w;
        if (line && c.measureText(next).width > maxW) {
          lines.push(line);
          line = w;
        } else line = next;
      });
      if (line) lines.push(line);
      const lh = Math.round(Math.min(W, H) * 0.042);
      let y = H / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((ln) => { c.fillText(ln, W / 2, y); y += lh; });
    }

    /* `monitor` — presetin kendi hata ayıklama probu.

       Preset dili kare başına yazılabilen bir `monitor` değişkeni
       tanımlıyor; render girdisi DEĞİL, yalnızca yazarın bakması için.
       Motor değeri havuzda tutuyordu ama hiçbir yere çıkarmıyordu, yani
       korpustaki 4.489 presetin (%43,4) o satırları ölüydü.

       Preset yoksa ya da `monitor` hiç yazılmamışsa `null` dönüyor —
       0 dönmek "preset sıfır yazdı" ile "kimse yazmadı"yı aynı gösterirdi
       ve panelde ikisi çok farklı şeyler. */
    /* IŞIKLARA MILKDROP RENKLERİ (#589). Işıklar arkaplanın ya da temanın
       renklerini alabiliyordu ama MilkDrop'unkini değil: arkaplan paleti
       yalnız arkaplan katmanlarından okunuyor.

       Çizilen kare 64x16'ya küçültülüyor (tarayıcının kutu süzgeci, gerçek
       ortalama) ve soldan sağa `n` dilime bölünüyor. Dilimin rengi
       parlaklığın KARESİYLE ağırlıklı ortalama: koyu bir arkaplanın
       üstündeki küçük ama parlak ayrıntı düz ortalamada griye boğulurdu.
       Geri okunan 64x16 piksel — tam kare değil — ve yalnız ışık bu kaynağı
       istediğinde, ~30 Hz ölçer mesajında.

       İKİ TUVAL (#575'te bulundu). Küçültme GPU'daki tuvalde, okuma sık
       okumaya ayrılmış ikinci 64x16 tuvalden. Tek tuvalde `getImageData`
       her ~33 ms'de GPU'dan geri okuyordu ve Chromium "willReadFrequently"
       uyarısı veriyordu (öz test uyarıyı hata sayıyor). Tek tuvali sık
       okumaya ayırmak ise tam boy kareyi — 1080p'de ~8 MB — her seferinde
       işlemciye çekerdi. Böyle geri okunan yalnız küçük kare, 4 KB.

       GERİ OKUMA BEKLETMİYOR (#621). Küçük kare bile olsa GPU tuvalinden
       işlemci tuvaline kopya, GPU'nun o karenin BÜTÜN işini bitirmesini
       bekliyordu: OpenRGB açık ve kaynak MilkDrop iken görselleştiricinin
       ana iş parçacığı zamanının ~%16'sını bu beklemede geçiriyordu (1,5
       sn'lik profilde 248 ms). 2B tuvalin eşzamansız okuması yok
       (`createImageBitmap` denendi: okuma yine `getImageData`'da bekledi).
       Okuma artık motorun kendi WebGL2 bağlamında (`_gpuColors`): kare bir
       dokuya kopyalanıp mipmap'i üretiliyor (GPU'da gerçek kutu ortalaması),
       genişliği en az 64 olan mip seviyesi bir piksel tamponuna isteniyor ve
       bir çit konuyor; veri çit geçildikten sonraki çağrıda alınıyor. Işık
       bir önceki okumanın — ~33 ms eski — renklerini görüyor. İlk çağrı ve
       WebGL2'siz ortam eski yoldan, eşzamanlı. */
    sampleColors(n) {
      const src = this.canvas;
      if (!src || !src.width || !src.height || typeof document === 'undefined') return [];
      const cols = Math.max(1, Math.min(16, Math.round(n) || 8));
      if (!this._colorData || !this._gpuColors()) this._cpuColors();
      if (!this._colorData) return [];
      return colorSlices(this._colorData, this._colorW, this._colorH, cols);
    }

    // Eski yol: 2B tuvalde 64x16'ya küçültüp eşzamanlı geri okuma
    _cpuColors() {
      const SW = 64, SH = 16;
      const small = () => {
        const c = document.createElement('canvas');
        c.width = SW;
        c.height = SH;
        return c;
      };
      if (!this._colorCanvas) this._colorCanvas = small();
      if (!this._colorRead) this._colorRead = small();
      const x = this._colorCanvas.getContext('2d');
      const xr = this._colorRead.getContext('2d', { willReadFrequently: true });
      if (!x || !xr) return;
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.clearRect(0, 0, SW, SH);
      x.drawImage(this.canvas, 0, 0, SW, SH);
      xr.clearRect(0, 0, SW, SH);
      xr.drawImage(this._colorCanvas, 0, 0);
      this._colorData = xr.getImageData(0, 0, SW, SH).data;
      this._colorW = SW;
      this._colorH = SH;
    }

    /* Bekletmeyen okuma. Dönüş: bu yol kullanılabiliyor mu (kullanılamıyorsa
       çağıran eski yola düşer). Bekleyen okuma bittiyse veriyi alır, bitmediyse
       dokunmaz; bekleyen yoksa yenisini başlatır. GL durumunun değiştirdiği
       her bağı geri koyar — motor geçişlerini kendi bağlarıyla kuruyor ama
       buradan dönen bir bağ bir sonraki çizimi bozmamalı. */
    _gpuColors() {
      const gl = this.gl;
      const cv = this.gl2;
      if (!gl || !cv || !cv.width || !cv.height || typeof gl.fenceSync !== 'function') return false;
      if (gl.isContextLost && gl.isContextLost()) return false;
      const rb = this._rb || (this._rb = { tex: null, fbo: null, pbo: null, sync: null, W: 0, H: 0, L: 0, w: 0, h: 0 });
      if (rb.sync) {
        if (gl.getSyncParameter(rb.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return true;
        const out = new Uint8Array(rb.w * rb.h * 4);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rb.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteSync(rb.sync);
        rb.sync = null;
        gl.deleteBuffer(rb.pbo);
        rb.pbo = null;
        this._colorData = boxResample(out, rb.w, rb.h, 64, 16);
        this._colorW = 64;
        this._colorH = 16;
        return true;
      }
      const W = cv.width, H = cv.height;
      if (!rb.tex || rb.W !== W || rb.H !== H) {
        if (rb.tex) gl.deleteTexture(rb.tex);
        // Genişlik en az 64, yükseklik en az 1 kalsın
        const L = Math.max(0, Math.floor(Math.log2(Math.max(1, W / 64))));
        rb.L = Math.min(L, Math.floor(Math.log2(H)));
        rb.W = W; rb.H = H;
        rb.w = Math.max(1, W >> rb.L);
        rb.h = Math.max(1, H >> rb.L);
        rb.tex = gl.createTexture();
        const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
        gl.bindTexture(gl.TEXTURE_2D, rb.tex);
        // Bağlam `alpha: false`: çerçeve RGB, kopyanın biçimi de RGB olmalı
        gl.texStorage2D(gl.TEXTURE_2D, rb.L + 1, gl.RGB8, W, H);
        gl.bindTexture(gl.TEXTURE_2D, prevTex);
        if (!rb.fbo) rb.fbo = gl.createFramebuffer();
      }
      /* HER OKUMAYA YENİ TAMPON. Aynı tampona yeniden yazmak Chromium'un
         "READ-usage buffer was written, then fenced, but written again before
         being read back" uyarısını her okumada veriyordu (çit geçildikten sonra
         okunsa da — getSyncParameter ve clientWaitSync ikisi de denendi, 20
         okumada 19 uyarı); öz test konsol uyarısını hata sayıyor. Okunduktan
         sonra silinen yeni tamponla 0 uyarı. */
      rb.pbo = gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rb.pbo);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, rb.w * rb.h * 4, gl.STREAM_READ);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
      const prevRead = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, rb.tex);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, W, H);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindTexture(gl.TEXTURE_2D, prevTex);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rb.fbo);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rb.tex, rb.L);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rb.pbo);
      gl.readPixels(0, 0, rb.w, rb.h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prevRead);
      rb.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      return true;
    }

    _dropReadback() {
      const gl = this.gl;
      const rb = this._rb;
      this._rb = null;
      if (!gl || !rb) return;
      if (rb.sync) gl.deleteSync(rb.sync);
      if (rb.tex) gl.deleteTexture(rb.tex);
      if (rb.fbo) gl.deleteFramebuffer(rb.fbo);
      if (rb.pbo) gl.deleteBuffer(rb.pbo);
    }

    monitorValue() {
      const P = this.preset;
      if (!P || !P.pool.has('monitor')) return null;
      const v = P.get('monitor');
      return typeof v === 'number' && isFinite(v) ? v : null;
    }

    dispose() {
      /* İLK İŞ: aşağıdaki `loseContext` bir `webglcontextlost` olayı
         doğuruyor ve dinleyici (#572) onu bir sürücü kaybı sanmamalı —
         yoksa atılmış bir örnek kendini yeniden kurmaya çalışırdı. */
      this._disposed = true;
      /* Uçuştaki doku istekleri geçersiz; onları bekleyen (dışa aktarıcı)
         takılmasın diye sayaç burada sıfırlanıyor. */
      this._texToken = (this._texToken || 0) + 1;
      this._texLoads = 0;
      this._texBusy(0);
      this._disposeTargets();
      this._flashCarry = null; // bağlamla birlikte gidiyor
      this._dropReadback();
      const gl = this.gl;
      if (gl) {
        if (this._pending) { this._dropJob(this._pending.job); this._pending = null; }
        this._releasePresetProgs();
        this._dropOld();
        if (this.vbo) gl.deleteBuffer(this.vbo);
        if (this.ibo) gl.deleteBuffer(this.ibo);
        if (this.decayVbo) gl.deleteBuffer(this.decayVbo);
        if (this.vao) gl.deleteVertexArray(this.vao);
        if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
        if (this.quadVao) gl.deleteVertexArray(this.quadVao);
        if (this.lineVbo) gl.deleteBuffer(this.lineVbo);
        if (this.lineVao) gl.deleteVertexArray(this.lineVao);
        if (this.aaVao) gl.deleteVertexArray(this.aaVao);
        if (this.aaVbo) gl.deleteBuffer(this.aaVbo);
        // Bunlar listede yoktu: dokulu şekil tamponu ve flaş sınırlama programı
        if (this.shapeTexVao) gl.deleteVertexArray(this.shapeTexVao);
        if (this.shapeTexVbo) gl.deleteBuffer(this.shapeTexVbo);
        if (this.flashProg) gl.deleteProgram(this.flashProg);
        if (this.warpFixed) gl.deleteProgram(this.warpFixed);
        if (this.compFixed) gl.deleteProgram(this.compFixed);
        if (this.blurProg) gl.deleteProgram(this.blurProg);
        if (this.lineProg) gl.deleteProgram(this.lineProg);
        if (this.aaProg) gl.deleteProgram(this.aaProg);
        if (this.shapeTexProg) gl.deleteProgram(this.shapeTexProg);
        // Sprite'lar (#577)
        if (this.spriteVao) gl.deleteVertexArray(this.spriteVao);
        if (this.spriteVbo) gl.deleteBuffer(this.spriteVbo);
        if (this.spriteProg) gl.deleteProgram(this.spriteProg);
        for (const t of this._spriteTex.values()) if (t.tex) gl.deleteTexture(t.tex);
        this._spriteTex.clear();
        this._dropUserTextures();
        if (this.samplers) for (const k in this.samplers) gl.deleteSampler(this.samplers[k]);
        if (this.noise) for (const k in this.noise) gl.deleteTexture(this.noise[k].tex);
        if (this._fftTex) gl.deleteTexture(this._fftTex);
        this._fftTex = null;
        if (this._waveTex) gl.deleteTexture(this._waveTex);
        this._waveTex = null;
        /* BAĞLAMIN KENDİSİ. Nesneleri tek tek silmek bağlamı bırakmıyor:
           tarayıcı onu ancak tuval çöp toplandığında bırakıyor ve o ana
           kadar ETKİN sayıyor. Chromium etkin bağlam sayısı sınırı aşılınca
           en eski bağlamı kaybettiriyor — atılmış bir MilkDrop'unkini değil,
           hâlâ çizen bir katmanın ya da efekt zincirinin bağlamını.
           Ölçüldü: canlı bir bağlam açıkken katman 40 kez kurulup atıldı;
           16. atımda "Too many active WebGL contexts" uyarısı geldi ve canlı
           bağlam kayboldu. Otomatik VJ her sahne değişiminde bunu yapıyor.
           Diğer GPU modları (gradient, geometry, shaderhost, postfx) bağlamı
           zaten böyle bırakıyor. */
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
      this.gl = null;
      this.preset = null;
      /* Atılan örnek bir daha çizmiyor: `_initGL` aynı tuvalden bağlam
         isteseydi kaybedilmiş bağlamı geri alır ve sessizce siyah çizerdi. */
      this._disposed = true;
    }
  }

  /* Hiçbir preset seçilmemişken çizilen preset: yerleşik kitaplığın ilki
     (Kutup Işığı, shared/presets-milkdrop.js). Aşağıdaki asgari preset
     yalnız o modül yüklenmemişse devreye giriyor — motorun her durumda bir
     şey çizmesi gerekiyor, ve modülü yüklemeyen bir sayfa olabilir. */
  const defaultSource = () => {
    const L = typeof window !== 'undefined' && window.SVMilkdropBuiltins;
    return (Array.isArray(L) && L[0] && L[0].source) || DEFAULT_PRESET;
  };

  /* Asgari yedek preset.

     Kendi yazdığımız bir preset: dil özelliklerinin çoğunu kullanıyor
     (per_frame, per_pixel, q değişkenleri, ses girdileri) ve motor doğru
     çalıştığında akan bir tünel üretiyor. */
  const DEFAULT_PRESET = [
    'decay=0.972',
    'fGammaAdj=1.020',
    'wave_r=0.95',
    'wave_g=0.45',
    'wave_b=0.85',
    'wave_a=0.16',
    'per_frame_1=q1 = bass_att;',
    'per_frame_2=q2 = treb_att;',
    'per_frame_3=zoom = 1.018 + 0.012*sin(time*0.61) + q1*0.014;',
    'per_frame_4=rot = 0.040 + 0.014*sin(time*0.31) + q2*0.014;',
    'per_frame_5=warp = 0.55 + q1*0.80;',
    'per_frame_6=cx = 0.5 + 0.04*sin(time*0.23);',
    'per_frame_7=cy = 0.5 + 0.04*cos(time*0.19);',
    'per_frame_8=wave_r = 0.55 + 0.45*sin(time*0.70);',
    'per_frame_9=wave_g = 0.55 + 0.45*sin(time*0.70 + 2.09);',
    'per_frame_10=wave_b = 0.55 + 0.45*sin(time*0.70 + 4.19);',
    'per_pixel_1=zoom = zoom + 0.030*sin(rad*7.0 - time*1.7);',
    'per_pixel_2=rot = rot + 0.045*sin(ang*3.0 + time*0.5)*rad;',
    'per_pixel_3=dx = 0.0016*cos(ang*5.0 + time*0.9);',
    'per_pixel_4=dy = 0.0016*sin(ang*4.0 - time*0.7);',
  ].join('\n');

  window.SVModes = window.SVModes || {};
  window.SVModes.milkdrop = MilkdropMode;
  window.SVMilkdropDefault = DEFAULT_PRESET;
})();
