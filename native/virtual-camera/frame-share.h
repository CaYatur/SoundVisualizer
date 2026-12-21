/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Sanal kameranın kare alanı. Yazan: uygulama (addon.cpp). Okuyan: kamerayı
 * açan uygulamanın içine yüklenen kaynak (camera.cpp), 32 ya da 64 bit.
 *
 * Düzen SABİT: adlandırılmış bellek, onu açık tutan son süreçle birlikte ölür;
 * uygulama kapanıp açılınca (ya da yeni sürümüyle) aynı alana dönebilir. Alan
 * boyları değişecekse adın sonundaki sürüm de değişmeli.
 *
 * Okuyan başlıktaki hiçbir sayıya güvenmez: yuva adresi sabitlerden
 * hesaplanır, boyutlar sınırdan geçer.
 *
 * Yarım kare: her yuvanın kendi sıra numarası var. Yazan önce 0 yazar, kareyi
 * kopyalar, sonra numarayı koyar; okuyan kopyadan önce ve sonra karşılaştırır. */
#pragma once
#include <windows.h>
#include <stdint.h>
#include <string.h>

#define SVCAM_SHARE_NAME L"Local\\CaYaDevSoundVisualizerCamera.v1"
#define SVCAM_NAME L"CaYaDev SoundVisualizer"

namespace svcam {

const uint32_t kMagic = 0x4D435653; // "SVCM"
const uint32_t kVersion = 1;
const uint32_t kSlots = 3;
const uint32_t kMinSide = 64;
const uint32_t kMaxSide = 1920;
const uint32_t kMaxPixels = 1920 * 1088;
const uint32_t kSlotBytes = kMaxPixels * 3 / 2; // NV12
const uint32_t kHeaderBytes = 4096;
const uint32_t kShareBytes = kHeaderBytes + kSlots * kSlotBytes;
const uint64_t kAliveMs = 2000;

#pragma pack(push, 8)
struct Slot {
  volatile LONG64 seq; // 0: yazılıyor ya da boş
  uint32_t width;
  uint32_t height;
};
struct Header {
  uint32_t magic;
  uint32_t version;
  uint32_t width;   // uygulamanın seçtiği boyut (kareden önce de bilinir)
  uint32_t height;
  uint32_t fps;
  uint32_t writerPid;
  volatile LONG64 seq;        // son tamamlanan kare; yuvası seq % kSlots
  volatile LONG64 writerTick; // GetTickCount64
  volatile LONG64 readerTick;
  Slot slots[kSlots];
};
#pragma pack(pop)
static_assert(sizeof(Slot) == 16, "slot layout");
static_assert(sizeof(Header) == 48 + 16 * kSlots, "header layout");

inline LONG64 load64(volatile LONG64* p) { return InterlockedCompareExchange64(p, 0, 0); }
inline bool sizeOk(uint32_t w, uint32_t h) {
  return w >= kMinSide && h >= kMinSide && w <= kMaxSide && h <= kMaxSide && !(w & 1) && !(h & 1) && w * h <= kMaxPixels;
}
inline bool fresh(LONG64 tick) {
  const LONG64 age = (LONG64)GetTickCount64() - tick;
  return tick > 0 && age >= -1000 && age < (LONG64)kAliveMs;
}
inline uint8_t* slotData(void* base, uint32_t i) { return (uint8_t*)base + kHeaderBytes + (size_t)i * kSlotBytes; }

/* İki tarafın da kullandığı kare işleri: NV12, sınırlı aralık. */
inline void fillNv12(uint8_t* d, uint32_t w, uint32_t h, uint8_t y, uint8_t u, uint8_t v) {
  memset(d, y, (size_t)w * h);
  uint8_t* c = d + (size_t)w * h;
  for (size_t i = 0, n = (size_t)w * h / 4; i < n; i++) { c[i * 2] = u; c[i * 2 + 1] = v; }
}
struct Rect { uint32_t x, y, w, h; };
/* Oranı bozmadan sığdırır; kenarlar çift sayı (4:2:0). */
inline Rect fit(uint32_t sw, uint32_t sh, uint32_t dw, uint32_t dh) {
  Rect r;
  if ((uint64_t)sw * dh >= (uint64_t)sh * dw) { r.w = dw; r.h = (uint32_t)((uint64_t)dw * sh / sw); }
  else { r.h = dh; r.w = (uint32_t)((uint64_t)dh * sw / sh); }
  // Bir-iki piksellik yuvarlama şerit olarak görünmesin
  if (dw - r.w <= 2) r.w = dw;
  if (dh - r.h <= 2) r.h = dh;
  r.w &= ~1u; r.h &= ~1u;
  if (r.w < 2) r.w = 2;
  if (r.h < 2) r.h = 2;
  r.x = ((dw - r.w) / 2) & ~1u;
  r.y = ((dh - r.h) / 2) & ~1u;
  return r;
}
/* step: örnek başına bayt (Y: 1, UV: 2). Çift doğrusal, 16.8 sabit nokta. */
inline void scalePlane(const uint8_t* s, uint32_t sw, uint32_t sh, uint32_t sstride,
                       uint8_t* d, uint32_t dw, uint32_t dh, uint32_t dstride, uint32_t step) {
  const uint64_t fx = ((uint64_t)sw << 16) / dw, fy = ((uint64_t)sh << 16) / dh;
  for (uint32_t y = 0; y < dh; y++) {
    int64_t py = (int64_t)(fy * y + fy / 2) - 32768; if (py < 0) py = 0;
    uint32_t y0 = (uint32_t)(py >> 16); if (y0 >= sh) y0 = sh - 1;
    const uint32_t y1 = y0 + 1 < sh ? y0 + 1 : y0, wy = (uint32_t)(py >> 8) & 255;
    const uint8_t *a = s + (size_t)y0 * sstride, *b = s + (size_t)y1 * sstride;
    uint8_t* o = d + (size_t)y * dstride;
    for (uint32_t x = 0; x < dw; x++) {
      int64_t px = (int64_t)(fx * x + fx / 2) - 32768; if (px < 0) px = 0;
      uint32_t x0 = (uint32_t)(px >> 16); if (x0 >= sw) x0 = sw - 1;
      const uint32_t x1 = x0 + 1 < sw ? x0 + 1 : x0, wx = (uint32_t)(px >> 8) & 255;
      for (uint32_t c = 0; c < step; c++) {
        const uint32_t t = a[x0 * step + c] * (256 - wx) + a[x1 * step + c] * wx;
        const uint32_t u = b[x0 * step + c] * (256 - wx) + b[x1 * step + c] * wx;
        o[x * step + c] = (uint8_t)((t * (256 - wy) + u * wy + 32768) >> 16);
      }
    }
  }
}
inline void scaleNv12(const uint8_t* s, uint32_t sw, uint32_t sh, uint8_t* d, uint32_t dw, uint32_t dh) {
  if (sw == dw && sh == dh) { memcpy(d, s, (size_t)sw * sh * 3 / 2); return; }
  const Rect r = fit(sw, sh, dw, dh);
  if (r.w != dw || r.h != dh) fillNv12(d, dw, dh, 16, 128, 128);
  scalePlane(s, sw, sh, sw, d + (size_t)r.y * dw + r.x, r.w, r.h, dw, 1);
  scalePlane(s + (size_t)sw * sh, sw / 2, sh / 2, sw, d + (size_t)dw * dh + (size_t)(r.y / 2) * dw + r.x, r.w / 2, r.h / 2, dw, 2);
}

/* Ortak alandaki kare BT.709'dur. Kamera biçimlerinde renk matrisi bilgisi yok:
   alıcılar boyuta bakıp tahmin ediyor. Chromium'da ölçüldü (21.12.2026):
   1280x720 ve altı BT.601, 1920x1080 BT.709 sayılıyor; yanlış matriste kırmızı
   255 yerine 233 geliyordu. */
inline bool wants601(uint32_t w, uint32_t h) { return w * h <= 1280 * 720; }
inline uint8_t clip(int v) { return (uint8_t)(v < 0 ? 0 : v > 255 ? 255 : v); }
inline void to601(uint8_t* d, uint32_t w, uint32_t h) {
  uint8_t* c = d + (size_t)w * h;
  for (uint32_t y = 0; y < h; y += 2, c += w) {
    uint8_t *a = d + (size_t)y * w, *b = a + w;
    for (uint32_t x = 0; x < w; x += 2) {
      const int u = c[x] - 128, v = c[x + 1] - 128;
      if (!(u | v)) continue;
      const int k = (6657 * u + 12850 * v + 32768) >> 16;
      a[x] = clip(a[x] + k); a[x + 1] = clip(a[x + 1] + k); b[x] = clip(b[x] + k); b[x + 1] = clip(b[x + 1] + k);
      c[x] = clip(128 + ((64871 * u - 7252 * v + 32768) >> 16));
      c[x + 1] = clip(128 + ((-4748 * u + 64448 * v + 32768) >> 16));
    }
  }
}

} // namespace svcam
