/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Uygulama kapalıyken kameranın verdiği kare: ortada uygulama logosu.
 * Ölçü ve renkler assets/icon.svg'den (1024 birim). Yazı yok: bazı uygulamalar
 * önizlemeyi aynalı gösteriyor, yazı ters okunurdu. Kare bağlantı kopunca bir
 * kez çizilir. */
#pragma once
#include "frame-share.h"
#include <math.h>

namespace svcam {

struct Rgb { float r, g, b; };
inline float unit01(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
inline void over(Rgb& c, float r, float g, float b, float a) {
  c.r += (r - c.r) * a; c.g += (g - c.g) * a; c.b += (b - c.b) * a;
}
/* Yuvarlak köşeli dikdörtgenin (merkez, yarı boy) kenarına uzaklık. */
inline float roundRect(float x, float y, float cx, float cy, float hw, float hh, float r) {
  const float qx = fabsf(x - cx) - hw + r, qy = fabsf(y - cy) - hh + r;
  const float ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, in = qx > qy ? qx : qy;
  return sqrtf(ox * ox + oy * oy) + (in < 0 ? in : 0) - r;
}
const Rgb kBack = { 6, 9, 16 };
/* px: bir ekran pikselinin logo birimindeki karşılığı (kenar yumuşatma). */
inline Rgb logoAt(float x, float y, float px) {
  Rgb c = kBack;
  const auto cover = [px](float d) { return unit01(0.5f - d / px); };
  const float edge = roundRect(x, y, 512, 512, 448, 448, 224), tile = cover(edge);
  if (tile <= 0) return c;
  Rgb t = { 17, 24, 39 };
  const float cs = 0.9135455f, sn = -0.4067366f; // -24 derece
  const float rx = 512 + (x - 512) * cs + (y - 512) * sn, ry = 512 - (x - 512) * sn + (y - 512) * cs;
  static const float stripes[2] = { 193, 343 };
  for (const float cy : stripes) over(t, 255, 255, 255, 0.06f * cover(roundRect(rx, ry, 512, cy, 632, 43, 43)));
  const float q = sqrtf((x - 512) * (x - 512) + (y - 512) * (y - 512)) / (896 * 0.55f);
  over(t, 220, 39, 39, q < 0.55f ? 0.38f + (0.09f - 0.38f) * q / 0.55f : q < 1 ? 0.09f * (1 - q) / 0.45f : 0);
  static const float bars[5][2] = { { 288, 100 }, { 400, 170 }, { 512, 235 }, { 624, 170 }, { 736, 100 } };
  for (const auto& b : bars) over(t, 220, 39, 39, cover(roundRect(x, y, b[0], 512, 36, b[1], 36)));
  over(t, 255, 255, 255, 0.92f * cover(roundRect(x, y, 512, 512, 36, 26, 26)));
  over(t, 255, 255, 255, 0.06f * unit01(cover(fabsf(edge + 5) - 1)));
  over(c, t.r, t.g, t.b, tile);
  return c;
}
/* Renk matrisi alıcının boyuta göre varsaydığı (wants601). */
inline void drawPlaceholder(uint8_t* d, uint32_t w, uint32_t h) {
  const bool sd = wants601(w, h);
  const float kr = sd ? 0.299f : 0.2126f, kb = sd ? 0.114f : 0.0722f;
  const auto luma = [=](const Rgb& c) { return kr * c.r + (1 - kr - kb) * c.g + kb * c.b; };
  const auto byte8 = [](float v) { return (uint8_t)(v < 0 ? 0 : v > 255 ? 255 : v + 0.5f); };
  const auto Y = [&](const Rgb& c) { return byte8(16 + luma(c) * 219 / 255); };
  const auto U = [&](const Rgb& c) { return byte8(128 + (c.b - luma(c)) / (2 * (1 - kb)) * 224 / 255); };
  const auto V = [&](const Rgb& c) { return byte8(128 + (c.r - luma(c)) / (2 * (1 - kr)) * 224 / 255); };
  fillNv12(d, w, h, Y(kBack), U(kBack), V(kBack));
  const uint32_t side = ((w < h ? w : h) * 2 / 5) & ~3u;
  if (side < 16) return;
  const uint32_t left = ((w - side) / 2) & ~1u, top = ((h - side) / 2) & ~1u;
  const float k = 896.0f / side; // karonun kenar boşluğu çizilmez
  uint8_t* uv = d + (size_t)w * h;
  for (uint32_t y = 0; y < side; y += 2) {
    for (uint32_t x = 0; x < side; x += 2) {
      Rgb sum = { 0, 0, 0 };
      for (uint32_t j = 0; j < 2; j++) for (uint32_t i = 0; i < 2; i++) {
        const Rgb c = logoAt(64 + (x + i + 0.5f) * k, 64 + (y + j + 0.5f) * k, k);
        d[(size_t)(top + y + j) * w + left + x + i] = Y(c);
        sum.r += c.r / 4; sum.g += c.g / 4; sum.b += c.b / 4;
      }
      uint8_t* o = uv + (size_t)((top + y) / 2) * w + left + x;
      o[0] = U(sum); o[1] = V(sum);
    }
  }
}

} // namespace svcam
