/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Sanal kameranın uygulama tarafı: Electron'un paylaşılan GPU dokusunu kamera
 * boyutunda NV12'ye çevirir, ortak alana (frame-share.h) yazar ve kamerayı
 * kullanıcı bazında kaydeder.
 *
 * Çevirme ana iş parçacığını bekletmez: push() bir iş kuyruğa koyar ve Promise
 * döner; doku ancak o çözülünce bırakılır. Aynı anda tek iş vardır. */
#include "frame-share.h"
#include <d3d11_4.h>
#include <dxgi1_6.h>
#include <sddl.h>
#include <wrl/client.h>
#include <node_api.h>
#include <stdio.h>
#include <string>
#include <vector>

using Microsoft::WRL::ComPtr;

static std::string hrText(const char* what, HRESULT hr) {
  char b[96];
  snprintf(b, sizeof b, "%s:0x%08lX", what, (unsigned long)hr);
  return b;
}

// ------------------------------------------------------------ ortak alan
static HANDLE g_map = nullptr;
static uint8_t* g_base = nullptr;
static uint32_t g_w = 0, g_h = 0;
static bool g_flipX = false, g_flipY = false; // aynalama; yalnız iş yokken (Open) değişir

/* Erişim: yalnız bu kullanıcı ve sistem. Uygulama yönetici olarak açılsa da
   normal yetkideki alıcı okuyabilsin diye açıkça yazılıyor; bütünlük etiketi
   de orta düzey. */
static bool security(SECURITY_ATTRIBUTES& sa) {
  HANDLE tok = nullptr;
  if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &tok)) return false;
  BYTE buf[256]; DWORD n = 0; LPWSTR sid = nullptr;
  const BOOL ok = GetTokenInformation(tok, TokenUser, buf, sizeof buf, &n) && ConvertSidToStringSidW(((TOKEN_USER*)buf)->User.Sid, &sid);
  CloseHandle(tok);
  if (!ok) return false;
  const std::wstring sddl = std::wstring(L"D:P(A;;GA;;;SY)(A;;GA;;;") + sid + L")S:(ML;;NW;;;ME)";
  LocalFree(sid);
  sa.nLength = sizeof sa;
  sa.bInheritHandle = FALSE;
  return !!ConvertStringSecurityDescriptorToSecurityDescriptorW(sddl.c_str(), SDDL_REVISION_1, &sa.lpSecurityDescriptor, nullptr);
}
static void closeShare() {
  if (g_base) {
    svcam::Header* h = (svcam::Header*)g_base;
    if (h->writerPid == GetCurrentProcessId()) { InterlockedExchange64(&h->writerTick, 0); h->writerPid = 0; }
    UnmapViewOfFile(g_base);
  }
  if (g_map) CloseHandle(g_map);
  g_base = nullptr; g_map = nullptr;
}
static std::string openShare(uint32_t w, uint32_t h, uint32_t fps) {
  using namespace svcam;
  if (!sizeOk(w, h)) return "BAD_SIZE";
  if (!g_base) {
    SECURITY_ATTRIBUTES sa = {};
    if (!security(sa)) return hrText("SECURITY", HRESULT_FROM_WIN32(GetLastError()));
    g_map = CreateFileMappingW(INVALID_HANDLE_VALUE, &sa, PAGE_READWRITE, 0, kShareBytes, SVCAM_SHARE_NAME);
    const DWORD err = GetLastError();
    LocalFree(sa.lpSecurityDescriptor);
    if (!g_map) return hrText("MAPPING", HRESULT_FROM_WIN32(err));
    g_base = (uint8_t*)MapViewOfFile(g_map, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, kShareBytes);
    if (!g_base) { const std::string e = hrText("MAP_VIEW", HRESULT_FROM_WIN32(GetLastError())); closeShare(); return e; }
    Header* hd = (Header*)g_base;
    if (hd->magic == kMagic && hd->writerPid && hd->writerPid != GetCurrentProcessId() && fresh(load64(&hd->writerTick))) {
      UnmapViewOfFile(g_base); CloseHandle(g_map); g_base = nullptr; g_map = nullptr;
      return "BUSY";
    }
  }
  Header* hd = (Header*)g_base;
  hd->version = kVersion;
  hd->width = w; hd->height = h; hd->fps = fps < 5 ? 5 : fps > 60 ? 60 : fps;
  hd->writerPid = GetCurrentProcessId();
  MemoryBarrier();
  hd->magic = kMagic;
  InterlockedExchange64(&hd->writerTick, (LONG64)GetTickCount64());
  g_w = w; g_h = h;
  return "";
}
/* Sıradaki yuvanın verisi; commit() numarayı koyar. */
static uint8_t* beginSlot(LONG64& n) {
  svcam::Header* h = (svcam::Header*)g_base;
  n = svcam::load64(&h->seq) + 1;
  if (n < 1) n = 1;
  svcam::Slot& s = h->slots[n % svcam::kSlots];
  InterlockedExchange64(&s.seq, 0);
  MemoryBarrier();
  s.width = g_w; s.height = g_h;
  return svcam::slotData(g_base, (uint32_t)(n % svcam::kSlots));
}
static void commitSlot(LONG64 n) {
  svcam::Header* h = (svcam::Header*)g_base;
  InterlockedExchange64(&h->slots[n % svcam::kSlots].seq, n);
  InterlockedExchange64(&h->seq, n);
  InterlockedExchange64(&h->writerTick, (LONG64)GetTickCount64());
}

/* Bir satırı ters çevirir: Y'de 1, UV'de 2 baytlık (U,V çifti bozulmadan) birimler. */
static void mirrorRow(uint8_t* d, const uint8_t* s, uint32_t w, bool pairs) {
  uint32_t x = 0;
  for (; x + 8 <= w; x += 8) {
    uint64_t v;
    memcpy(&v, s + x, 8);
    v = _byteswap_uint64(v);
    if (pairs) v = ((v & 0x00FF00FF00FF00FFull) << 8) | ((v >> 8) & 0x00FF00FF00FF00FFull);
    memcpy(d + w - x - 8, &v, 8);
  }
  if (pairs) for (; x < w; x += 2) { d[w - x - 2] = s[x]; d[w - x - 1] = s[x + 1]; }
  else for (; x < w; x++) d[w - x - 1] = s[x];
}
/* Kamera boyutundaki NV12 kareyi yuvaya yazar; aynalama burada, böylece GPU ve
   işlemci yolu aynı sonucu verir, sürücünün aynalama desteği gerekmez. */
static void writeFrame(uint8_t* d, const uint8_t* s, uint32_t pitch) {
  for (int part = 0; part < 2; part++) {
    const uint32_t rows = part ? g_h / 2 : g_h, first = part ? g_h : 0;
    for (uint32_t y = 0; y < rows; y++) {
      const uint8_t* from = s + (size_t)(first + y) * pitch;
      uint8_t* to = d + (size_t)(first + (g_flipY ? rows - 1 - y : y)) * g_w;
      if (g_flipX) mirrorRow(to, from, g_w, part == 1); else memcpy(to, from, g_w);
    }
  }
}

// ------------------------------------------------------------ işlemci yolu
/* Tam aralık BGRA/RGBA → sınırlı aralık BT.709 NV12 (kaynak boyutunda). */
static void toNv12(const uint8_t* s, uint32_t w, uint32_t h, uint32_t pitch, bool rgba, uint8_t* d) {
  const int R = rgba ? 0 : 2, B = rgba ? 2 : 0;
  for (uint32_t y = 0; y < h; y++) {
    const uint8_t* p = s + (size_t)y * pitch;
    uint8_t* o = d + (size_t)y * w;
    for (uint32_t x = 0; x < w; x++, p += 4) o[x] = (uint8_t)((11966 * p[R] + 40254 * p[1] + 4064 * p[B] + (16 << 16) + 32768) >> 16);
  }
  uint8_t* c = d + (size_t)w * h;
  for (uint32_t y = 0; y < h; y += 2) {
    const uint8_t *a = s + (size_t)y * pitch, *b = a + pitch;
    for (uint32_t x = 0; x < w; x += 2, a += 8, b += 8) {
      const int r = a[R] + a[R + 4] + b[R] + b[R + 4], g = a[1] + a[5] + b[1] + b[5], bl = a[B] + a[B + 4] + b[B] + b[B + 4];
      *c++ = (uint8_t)((-6596 * r - 22189 * g + 28784 * bl + (128 << 18) + 131072) >> 18);
      *c++ = (uint8_t)((28784 * r - 26145 * g - 2639 * bl + (128 << 18) + 131072) >> 18);
    }
  }
}
static void publishCpu(const uint8_t* s, uint32_t w, uint32_t h, uint32_t pitch, bool rgba) {
  static std::vector<uint8_t> tmp, scaled;
  const bool flip = g_flipX || g_flipY;
  w &= ~1u; h &= ~1u;
  LONG64 n;
  if (!flip && w == g_w && h == g_h) { uint8_t* d = beginSlot(n); toNv12(s, w, h, pitch, rgba, d); commitSlot(n); return; }
  tmp.resize((size_t)w * h * 3 / 2);
  toNv12(s, w, h, pitch, rgba, tmp.data());
  const uint8_t* full = tmp.data();
  if (flip && (w != g_w || h != g_h)) {
    scaled.resize((size_t)g_w * g_h * 3 / 2);
    svcam::scaleNv12(tmp.data(), w, h, scaled.data(), g_w, g_h);
    full = scaled.data();
  }
  uint8_t* d = beginSlot(n);
  if (flip) writeFrame(d, full, g_w); else svcam::scaleNv12(tmp.data(), w, h, d, g_w, g_h);
  commitSlot(n);
}

// ------------------------------------------------------------ GPU yolu
struct Gpu {
  ComPtr<ID3D11Device1> dev;
  ComPtr<ID3D11DeviceContext> ctx;
  ComPtr<ID3D11VideoDevice> vdev;
  ComPtr<ID3D11VideoContext1> vctx;
  ComPtr<ID3D11VideoProcessorEnumerator> en;
  ComPtr<ID3D11VideoProcessor> vp;
  ComPtr<ID3D11Texture2D> out, read, readRgb;
  ComPtr<ID3D11VideoProcessorOutputView> outView;
  uint32_t sw = 0, sh = 0, dw = 0, dh = 0;
  DXGI_FORMAT rgbFormat = DXGI_FORMAT_UNKNOWN;
  bool noVideo = false; // bu bağdaştırıcı NV12'ye çeviremiyor
  void reset() { *this = Gpu(); }
} g_gpu;
static bool g_forceCpu = false;
static const char* g_path = "";

static HRESULT openOn(IDXGIAdapter1* ad, HANDLE h, Gpu& g, ComPtr<ID3D11Texture2D>& tex) {
  ComPtr<ID3D11Device> d;
  const D3D_FEATURE_LEVEL lv[] = { D3D_FEATURE_LEVEL_11_1, D3D_FEATURE_LEVEL_11_0 };
  HRESULT hr = D3D11CreateDevice(ad, D3D_DRIVER_TYPE_UNKNOWN, nullptr, D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT, lv, 2, D3D11_SDK_VERSION, &d, nullptr, &g.ctx);
  if (FAILED(hr)) hr = D3D11CreateDevice(ad, D3D_DRIVER_TYPE_UNKNOWN, nullptr, D3D11_CREATE_DEVICE_BGRA_SUPPORT, lv, 2, D3D11_SDK_VERSION, &d, nullptr, &g.ctx);
  if (SUCCEEDED(hr)) hr = d.As(&g.dev);
  if (SUCCEEDED(hr)) hr = g.dev->OpenSharedResource1(h, IID_PPV_ARGS(&tex));
  return hr;
}
/* Doku yalnız onu üreten ekran kartında açılır (iki kartlı dizüstüler). */
static HRESULT openTexture(HANDLE h, ComPtr<ID3D11Texture2D>& tex) {
  if (g_gpu.dev && SUCCEEDED(g_gpu.dev->OpenSharedResource1(h, IID_PPV_ARGS(&tex)))) return S_OK;
  g_gpu.reset();
  ComPtr<IDXGIFactory1> f;
  HRESULT hr = CreateDXGIFactory1(IID_PPV_ARGS(&f)), last = E_FAIL;
  if (FAILED(hr)) return hr;
  ComPtr<IDXGIAdapter1> ad;
  for (UINT i = 0; f->EnumAdapters1(i, ad.ReleaseAndGetAddressOf()) == S_OK; i++) {
    Gpu g;
    last = openOn(ad.Get(), h, g, tex);
    if (SUCCEEDED(last)) { g_gpu = g; return S_OK; }
    tex.Reset();
  }
  return last;
}
static HRESULT prepareVideo(uint32_t sw, uint32_t sh) {
  Gpu& g = g_gpu;
  if (g.vp && g.sw == sw && g.sh == sh && g.dw == g_w && g.dh == g_h) return S_OK;
  g.vp.Reset(); g.en.Reset(); g.out.Reset(); g.read.Reset(); g.outView.Reset();
  HRESULT hr = g.dev.As(&g.vdev);
  if (SUCCEEDED(hr)) hr = g.ctx.As(&g.vctx);
  if (FAILED(hr)) return hr;
  D3D11_VIDEO_PROCESSOR_CONTENT_DESC c = {};
  c.InputFrameFormat = D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE;
  c.InputFrameRate = c.OutputFrameRate = { 60, 1 };
  c.InputWidth = sw; c.InputHeight = sh; c.OutputWidth = g_w; c.OutputHeight = g_h;
  c.Usage = D3D11_VIDEO_USAGE_PLAYBACK_NORMAL;
  hr = g.vdev->CreateVideoProcessorEnumerator(&c, &g.en);
  UINT flags = 0;
  if (SUCCEEDED(hr)) hr = g.en->CheckVideoProcessorFormat(DXGI_FORMAT_NV12, &flags);
  if (SUCCEEDED(hr) && !(flags & D3D11_VIDEO_PROCESSOR_FORMAT_SUPPORT_OUTPUT)) hr = E_NOTIMPL;
  if (SUCCEEDED(hr)) hr = g.vdev->CreateVideoProcessor(g.en.Get(), 0, &g.vp);
  D3D11_TEXTURE2D_DESC t = {};
  t.Width = g_w; t.Height = g_h; t.MipLevels = t.ArraySize = 1; t.Format = DXGI_FORMAT_NV12; t.SampleDesc.Count = 1;
  t.BindFlags = D3D11_BIND_RENDER_TARGET;
  if (SUCCEEDED(hr)) hr = g.dev->CreateTexture2D(&t, nullptr, &g.out);
  t.BindFlags = 0; t.Usage = D3D11_USAGE_STAGING; t.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
  if (SUCCEEDED(hr)) hr = g.dev->CreateTexture2D(&t, nullptr, &g.read);
  D3D11_VIDEO_PROCESSOR_OUTPUT_VIEW_DESC o = {};
  o.ViewDimension = D3D11_VPOV_DIMENSION_TEXTURE2D;
  if (SUCCEEDED(hr)) hr = g.vdev->CreateVideoProcessorOutputView(g.out.Get(), g.en.Get(), &o, &g.outView);
  if (FAILED(hr)) { g.vp.Reset(); return hr; }
  g.sw = sw; g.sh = sh; g.dw = g_w; g.dh = g_h;
  const svcam::Rect r = svcam::fit(sw, sh, g_w, g_h);
  const RECT src = { 0, 0, (LONG)sw, (LONG)sh }, dst = { (LONG)r.x, (LONG)r.y, (LONG)(r.x + r.w), (LONG)(r.y + r.h) }, all = { 0, 0, (LONG)g_w, (LONG)g_h };
  D3D11_VIDEO_COLOR black = {};
  black.RGBA.A = 1;
  g.vctx->VideoProcessorSetStreamFrameFormat(g.vp.Get(), 0, D3D11_VIDEO_FRAME_FORMAT_PROGRESSIVE);
  g.vctx->VideoProcessorSetStreamSourceRect(g.vp.Get(), 0, TRUE, &src);
  g.vctx->VideoProcessorSetStreamDestRect(g.vp.Get(), 0, TRUE, &dst);
  g.vctx->VideoProcessorSetOutputTargetRect(g.vp.Get(), TRUE, &all);
  g.vctx->VideoProcessorSetOutputBackgroundColor(g.vp.Get(), FALSE, &black);
  g.vctx->VideoProcessorSetStreamAutoProcessingMode(g.vp.Get(), 0, FALSE); // sürücü "iyileştirmesi" yok
  g.vctx->VideoProcessorSetStreamColorSpace1(g.vp.Get(), 0, DXGI_COLOR_SPACE_RGB_FULL_G22_NONE_P709);
  g.vctx->VideoProcessorSetOutputColorSpace1(g.vp.Get(), DXGI_COLOR_SPACE_YCBCR_STUDIO_G22_LEFT_P709);
  return S_OK;
}
static HRESULT viaVideo(ID3D11Texture2D* tex, uint32_t sw, uint32_t sh) {
  Gpu& g = g_gpu;
  HRESULT hr = prepareVideo(sw, sh);
  if (FAILED(hr)) return hr;
  ComPtr<ID3D11VideoProcessorInputView> in;
  D3D11_VIDEO_PROCESSOR_INPUT_VIEW_DESC d = {};
  d.ViewDimension = D3D11_VPIV_DIMENSION_TEXTURE2D;
  hr = g.vdev->CreateVideoProcessorInputView(tex, g.en.Get(), &d, &in);
  if (FAILED(hr)) return hr;
  D3D11_VIDEO_PROCESSOR_STREAM st = {};
  st.Enable = TRUE;
  st.pInputSurface = in.Get();
  hr = g.vctx->VideoProcessorBlt(g.vp.Get(), g.outView.Get(), 0, 1, &st);
  if (FAILED(hr)) return hr;
  g.ctx->CopyResource(g.read.Get(), g.out.Get());
  D3D11_MAPPED_SUBRESOURCE m = {};
  hr = g.ctx->Map(g.read.Get(), 0, D3D11_MAP_READ, 0, &m); // GPU bitene dek bekler: doku ancak ondan sonra bırakılabilir
  if (FAILED(hr)) return hr;
  LONG64 n;
  uint8_t* o = beginSlot(n);
  writeFrame(o, (const uint8_t*)m.pData, m.RowPitch);
  commitSlot(n);
  g.ctx->Unmap(g.read.Get(), 0);
  g_path = "gpu";
  return S_OK;
}
static HRESULT viaCpu(ID3D11Texture2D* tex, const D3D11_TEXTURE2D_DESC& d) {
  Gpu& g = g_gpu;
  D3D11_TEXTURE2D_DESC r = {};
  if (g.readRgb) g.readRgb->GetDesc(&r);
  if (!g.readRgb || r.Width != d.Width || r.Height != d.Height || r.Format != d.Format) {
    D3D11_TEXTURE2D_DESC t = {};
    t.Width = d.Width; t.Height = d.Height; t.MipLevels = t.ArraySize = 1; t.Format = d.Format; t.SampleDesc.Count = 1;
    t.Usage = D3D11_USAGE_STAGING; t.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
    const HRESULT hr = g.dev->CreateTexture2D(&t, nullptr, g.readRgb.ReleaseAndGetAddressOf());
    if (FAILED(hr)) return hr;
  }
  g.ctx->CopyResource(g.readRgb.Get(), tex);
  D3D11_MAPPED_SUBRESOURCE m = {};
  const HRESULT hr = g.ctx->Map(g.readRgb.Get(), 0, D3D11_MAP_READ, 0, &m);
  if (FAILED(hr)) return hr;
  const bool rgba = d.Format == DXGI_FORMAT_R8G8B8A8_UNORM || d.Format == DXGI_FORMAT_R8G8B8A8_UNORM_SRGB || d.Format == DXGI_FORMAT_R8G8B8A8_TYPELESS;
  publishCpu((const uint8_t*)m.pData, d.Width, d.Height, m.RowPitch, rgba);
  g.ctx->Unmap(g.readRgb.Get(), 0);
  g_path = "cpu";
  return S_OK;
}
static std::string pushTexture(HANDLE h) {
  if (!g_base) return "CLOSED";
  ComPtr<ID3D11Texture2D> tex;
  HRESULT hr = openTexture(h, tex);
  if (FAILED(hr)) return hrText("OPEN_TEXTURE", hr);
  D3D11_TEXTURE2D_DESC d = {};
  tex->GetDesc(&d);
  ComPtr<IDXGIKeyedMutex> key;
  tex.As(&key);
  if (key && key->AcquireSync(0, 100) != S_OK) return "TEXTURE_LOCKED";
  hr = E_NOTIMPL;
  if (!g_forceCpu && !g_gpu.noVideo) {
    hr = viaVideo(tex.Get(), d.Width, d.Height);
    if (FAILED(hr) && g_gpu.dev->GetDeviceRemovedReason() == S_OK) g_gpu.noVideo = true;
  }
  if (FAILED(hr) && g_gpu.dev->GetDeviceRemovedReason() == S_OK) hr = viaCpu(tex.Get(), d);
  if (key) key->ReleaseSync(0);
  if (FAILED(hr)) { const std::string e = hrText("CONVERT", hr); g_gpu.reset(); return e; }
  return "";
}

// ------------------------------------------------------------ kayıt (HKCU)
static const wchar_t* kClsidText = L"{7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}";
static const wchar_t* kVideoInput = L"{860BB310-5D01-11D0-BD3B-00A0C911CE86}";
static std::wstring classKey() { return std::wstring(L"Software\\Classes\\CLSID\\") + kClsidText; }
static std::wstring deviceKey() { return std::wstring(L"Software\\Classes\\CLSID\\") + kVideoInput + L"\\Instance\\" + kClsidText; }

static LSTATUS setText(HKEY k, const wchar_t* name, const std::wstring& v) {
  return RegSetValueExW(k, name, 0, REG_SZ, (const BYTE*)v.c_str(), (DWORD)((v.size() + 1) * sizeof(wchar_t)));
}
/* Kategori kaydının sistemce okunan özeti: tek çıkış ucu, video/NV12,
   "kendiliğinden kullanma" önceliği (kameralar böyle kaydedilir). */
static const BYTE kFilterData[] = {
  2,0,0,0, 0,0,0x20,0, 1,0,0,0, 0,0,0,0, '0','p','i','3', 8,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0, 0,0,0,0,
  '0','t','y','3', 0,0,0,0, 0x38,0,0,0, 0x48,0,0,0,
  'v','i','d','s', 0,0, 0x10,0, 0x80,0, 0,0xaa, 0,0x38,0x9b,0x71,
  'N','V','1','2', 0,0, 0x10,0, 0x80,0, 0,0xaa, 0,0x38,0x9b,0x71 };
static LSTATUS registerView(const std::wstring& dll, REGSAM view) {
  HKEY k = nullptr, s = nullptr;
  LSTATUS e = RegCreateKeyExW(HKEY_CURRENT_USER, classKey().c_str(), 0, nullptr, 0, KEY_WRITE | view, nullptr, &k, nullptr);
  if (e) return e;
  e = setText(k, nullptr, SVCAM_NAME);
  if (!e) e = RegCreateKeyExW(k, L"InprocServer32", 0, nullptr, 0, KEY_WRITE | view, nullptr, &s, nullptr);
  if (!e) e = setText(s, nullptr, dll);
  if (!e) e = setText(s, L"ThreadingModel", L"Both");
  if (s) RegCloseKey(s);
  RegCloseKey(k);
  if (e) return e;
  e = RegCreateKeyExW(HKEY_CURRENT_USER, deviceKey().c_str(), 0, nullptr, 0, KEY_WRITE | view, nullptr, &k, nullptr);
  if (e) return e;
  e = setText(k, L"FriendlyName", SVCAM_NAME);
  if (!e) e = setText(k, L"CLSID", kClsidText);
  if (!e) e = RegSetValueExW(k, L"FilterData", 0, REG_BINARY, kFilterData, sizeof kFilterData);
  RegCloseKey(k);
  return e;
}
static LSTATUS deleteView(const std::wstring& path, REGSAM view) {
  HKEY k = nullptr;
  LSTATUS e = RegOpenKeyExW(HKEY_CURRENT_USER, path.c_str(), 0, KEY_READ | KEY_WRITE | DELETE | view, &k);
  if (e == ERROR_FILE_NOT_FOUND || e == ERROR_PATH_NOT_FOUND) return 0;
  if (e) return e;
  e = RegDeleteTreeW(k, nullptr);
  RegCloseKey(k);
  if (!e) e = RegDeleteKeyExW(HKEY_CURRENT_USER, path.c_str(), view, 0);
  return e == ERROR_FILE_NOT_FOUND ? 0 : e;
}
static LSTATUS unregisterAll() {
  LSTATUS first = 0;
  // Önce listeden çıkar, sonra sınıfı sil: arada kalan alıcı yarım kayıt görmesin
  for (const std::wstring& p : { deviceKey(), classKey() })
    for (REGSAM v : { (REGSAM)KEY_WOW64_64KEY, (REGSAM)KEY_WOW64_32KEY }) { const LSTATUS e = deleteView(p, v); if (e && !first) first = e; }
  return first;
}
static std::wstring registeredDll(REGSAM view) {
  HKEY k = nullptr;
  if (RegOpenKeyExW(HKEY_CURRENT_USER, deviceKey().c_str(), 0, KEY_READ | view, &k)) return L"";
  RegCloseKey(k);
  if (RegOpenKeyExW(HKEY_CURRENT_USER, (classKey() + L"\\InprocServer32").c_str(), 0, KEY_READ | view, &k)) return L"";
  wchar_t b[1024]; DWORD n = sizeof b;
  const LSTATUS e = RegGetValueW(k, nullptr, nullptr, RRF_RT_REG_SZ, nullptr, b, &n);
  RegCloseKey(k);
  return e ? L"" : b;
}

// ------------------------------------------------------------ N-API
static napi_value str(napi_env e, const std::string& s) { napi_value v; napi_create_string_utf8(e, s.c_str(), s.size(), &v); return v; }
static napi_value wstr(napi_env e, const std::wstring& s) { napi_value v; napi_create_string_utf16(e, (const char16_t*)s.c_str(), s.size(), &v); return v; }
static napi_value jsBool(napi_env e, bool b) { napi_value v; napi_get_boolean(e, b, &v); return v; }
static void args(napi_env e, napi_callback_info i, napi_value* a, size_t n) { size_t c = n; for (size_t k = 0; k < n; k++) a[k] = nullptr; napi_get_cb_info(e, i, &c, a, nullptr, nullptr); }
static double num(napi_env e, napi_value v) { double d = 0; if (v) napi_get_value_double(e, v, &d); return d; }
static std::wstring wide(napi_env e, napi_value v) {
  size_t n = 0;
  if (!v || napi_get_value_string_utf16(e, v, nullptr, 0, &n) != napi_ok) return L"";
  std::wstring s(n + 1, L'\0');
  napi_get_value_string_utf16(e, v, (char16_t*)&s[0], n + 1, &n);
  s.resize(n);
  return s;
}
static napi_value regResult(napi_env e, LSTATUS s) { return str(e, s ? hrText("REGISTRY", HRESULT_FROM_WIN32(s)) : ""); }

struct Job { napi_async_work work; napi_deferred done; HANDLE h; std::string error; };
static bool g_busy = false;

// open(genişlik, yükseklik, kare hızı, yatay aynala, dikey aynala) → hata metni ('' = tamam)
static napi_value Open(napi_env e, napi_callback_info i) {
  napi_value a[5]; args(e, i, a, 5);
  if (g_busy) return str(e, "IN_FLIGHT");
  bool fx = false, fy = false;
  if (a[3]) napi_get_value_bool(e, a[3], &fx);
  if (a[4]) napi_get_value_bool(e, a[4], &fy);
  g_flipX = fx; g_flipY = fy;
  return str(e, openShare((uint32_t)num(e, a[0]), (uint32_t)num(e, a[1]), (uint32_t)num(e, a[2])));
}
static napi_value Close(napi_env e, napi_callback_info) {
  if (g_busy) return jsBool(e, false);
  closeShare();
  g_gpu.reset();
  return jsBool(e, true);
}
// push(ntHandle) → Promise<hata metni>
static napi_value Push(napi_env e, napi_callback_info i) {
  napi_value a[1], p, name; args(e, i, a, 1);
  Job* j = new Job();
  napi_create_promise(e, &j->done, &p);
  if (g_busy || !g_base) { napi_resolve_deferred(e, j->done, str(e, g_busy ? "IN_FLIGHT" : "CLOSED")); delete j; return p; }
  j->h = (HANDLE)(uintptr_t)num(e, a[0]);
  g_busy = true;
  napi_create_string_utf8(e, "svcam", NAPI_AUTO_LENGTH, &name);
  napi_create_async_work(e, nullptr, name,
    [](napi_env, void* d) { Job* k = (Job*)d; try { k->error = pushTexture(k->h); } catch (...) { k->error = "EXCEPTION"; } },
    [](napi_env env, napi_status, void* d) {
      Job* k = (Job*)d;
      napi_handle_scope s; napi_open_handle_scope(env, &s);
      g_busy = false;
      napi_resolve_deferred(env, k->done, str(env, k->error));
      napi_delete_async_work(env, k->work);
      napi_close_handle_scope(env, s);
      delete k;
    }, j, &j->work);
  napi_queue_async_work(e, j->work);
  return p;
}
// pushBgra(Buffer, genişlik, yükseklik): GPU'suz yol (sınama)
static napi_value PushBgra(napi_env e, napi_callback_info i) {
  napi_value a[3]; args(e, i, a, 3);
  void* d = nullptr; size_t n = 0;
  if (g_busy || !g_base) return str(e, g_busy ? "IN_FLIGHT" : "CLOSED");
  const uint32_t w = (uint32_t)num(e, a[1]), h = (uint32_t)num(e, a[2]);
  if (!a[0] || napi_get_buffer_info(e, a[0], &d, &n) != napi_ok || w < 2 || h < 2 || w > 8192 || h > 8192 || n < (size_t)w * h * 4) return str(e, "BAD_FRAME");
  publishCpu((const uint8_t*)d, w, h, w * 4, false);
  g_path = "cpu";
  return str(e, "");
}
// beat(): uygulama açık işareti; dönüş: kamerayı kullanan var mı
static napi_value Beat(napi_env e, napi_callback_info) {
  if (!g_base) return jsBool(e, false);
  svcam::Header* h = (svcam::Header*)g_base;
  InterlockedExchange64(&h->writerTick, (LONG64)GetTickCount64());
  return jsBool(e, svcam::fresh(svcam::load64(&h->readerTick)));
}
static napi_value Register(napi_env e, napi_callback_info i) {
  napi_value a[2]; args(e, i, a, 2);
  const std::wstring d64 = wide(e, a[0]), d32 = wide(e, a[1]);
  if (d64.empty()) return str(e, "NO_DLL");
  LSTATUS s = registerView(d64, KEY_WOW64_64KEY);
  if (!s && !d32.empty()) s = registerView(d32, KEY_WOW64_32KEY);
  if (s) unregisterAll();
  return regResult(e, s);
}
static napi_value Unregister(napi_env e, napi_callback_info) { return regResult(e, unregisterAll()); }
static napi_value Registered(napi_env e, napi_callback_info) {
  napi_value a; napi_create_array(e, &a);
  napi_set_element(e, a, 0, wstr(e, registeredDll(KEY_WOW64_64KEY)));
  napi_set_element(e, a, 1, wstr(e, registeredDll(KEY_WOW64_32KEY)));
  return a;
}
static napi_value ForceCpu(napi_env e, napi_callback_info i) {
  napi_value a[1]; args(e, i, a, 1);
  if (a[0] && !g_busy) napi_get_value_bool(e, a[0], &g_forceCpu);
  return jsBool(e, g_forceCpu);
}
static napi_value PathName(napi_env e, napi_callback_info) { return str(e, g_path); }

static napi_value Init(napi_env e, napi_value x) {
  const struct { const char* n; napi_callback f; } fs[] = {
    { "open", Open }, { "close", Close }, { "push", Push }, { "pushBgra", PushBgra }, { "beat", Beat },
    { "register", Register }, { "unregister", Unregister }, { "registered", Registered }, { "forceCpu", ForceCpu }, { "path", PathName } };
  for (const auto& f : fs) { napi_value v; napi_create_function(e, f.n, NAPI_AUTO_LENGTH, f.f, nullptr, &v); napi_set_named_property(e, x, f.n, v); }
  return x;
}
NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
