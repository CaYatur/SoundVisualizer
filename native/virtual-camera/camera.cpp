/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
/* Sanal kamera: DirectShow video yakalama kaynağı (Windows 10 ve 11).
 *
 * Bu DLL uygulamamıza değil, kamerayı AÇAN uygulamaya yüklenir (Zoom, Discord,
 * Teams, tarayıcı, OBS). O yüzden: hiçbir çağrı beklemez, istisna sızdırmaz,
 * çalışma kitaplığı içine gömülüdür (başka DLL istemez) ve uygulama kapalıyken
 * hata değil bekleme karesi verir.
 *
 * Kayıt burada değil: uygulama kullanıcı bazında (HKCU) yapar, yönetici izni
 * gerekmez (src/main/virtual-camera.js).
 *
 * Kareler frame-share.h'deki ortak alandan NV12 gelir; alıcının seçtiği boyut
 * ve biçime burada çevrilir. */
#include "frame-share.h"
#include <dshow.h>
#include <ks.h>
#include <ksmedia.h>
#include <atomic>
#include <new>

// {7B6F4E1C-3C0B-4C0E-9B0D-5C1A7E52D9A4}
static const CLSID kClsid = { 0x7b6f4e1c, 0x3c0b, 0x4c0e, { 0x9b, 0x0d, 0x5c, 0x1a, 0x7e, 0x52, 0xd9, 0xa4 } };
static const GUID kNv12 = { 0x3231564e, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
static const GUID kI420 = { 0x30323449, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };
static const GUID kYuy2 = { 0x32595559, 0x0000, 0x0010, { 0x80, 0x00, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71 } };

static std::atomic<long> g_objects{ 0 };
static const REFERENCE_TIME kSecond = 10000000;
static const REFERENCE_TIME kFastest = kSecond / 60;
static const REFERENCE_TIME kSlowest = kSecond / 5;

struct Lock {
  CRITICAL_SECTION& c;
  explicit Lock(CRITICAL_SECTION& x) : c(x) { EnterCriticalSection(&c); }
  ~Lock() { LeaveCriticalSection(&c); }
};
template <class T> static void drop(T*& p) { if (p) { T* t = p; p = nullptr; t->Release(); } }

// ---------------------------------------------------------------- biçimler
enum Pixel { PX_NV12, PX_I420, PX_YUY2, PX_COUNT };
static const GUID* const kSubtypes[PX_COUNT] = { &kNv12, &kI420, &kYuy2 };
static const DWORD kFourcc[PX_COUNT] = { 0x3231564e, 0x30323449, 0x32595559 };

struct Format {
  uint32_t w = 1280, h = 720;
  Pixel px = PX_NV12;
  REFERENCE_TIME frame = kSecond / 30;
  uint32_t bytes() const { return px == PX_YUY2 ? w * h * 2 : w * h * 3 / 2; }
};

static void freeType(AM_MEDIA_TYPE& t) {
  if (t.pbFormat) CoTaskMemFree(t.pbFormat);
  if (t.pUnk) t.pUnk->Release();
  memset(&t, 0, sizeof t);
}
static void deleteType(AM_MEDIA_TYPE* t) { if (t) { freeType(*t); CoTaskMemFree(t); } }
static HRESULT copyType(AM_MEDIA_TYPE& d, const AM_MEDIA_TYPE& s) {
  d = s;
  d.pbFormat = nullptr;
  if (s.cbFormat && s.pbFormat) {
    d.pbFormat = (BYTE*)CoTaskMemAlloc(s.cbFormat);
    if (!d.pbFormat) { memset(&d, 0, sizeof d); return E_OUTOFMEMORY; }
    memcpy(d.pbFormat, s.pbFormat, s.cbFormat);
  } else d.cbFormat = 0;
  if (d.pUnk) d.pUnk->AddRef();
  return S_OK;
}
static HRESULT fillType(AM_MEDIA_TYPE& t, const Format& f) {
  memset(&t, 0, sizeof t);
  VIDEOINFOHEADER* v = (VIDEOINFOHEADER*)CoTaskMemAlloc(sizeof(VIDEOINFOHEADER));
  if (!v) return E_OUTOFMEMORY;
  memset(v, 0, sizeof *v);
  SetRect(&v->rcSource, 0, 0, (int)f.w, (int)f.h);
  v->rcTarget = v->rcSource;
  v->AvgTimePerFrame = f.frame;
  const uint64_t rate = (uint64_t)f.bytes() * 8 * (uint64_t)kSecond / (uint64_t)f.frame;
  v->dwBitRate = rate > 0xffffffffull ? 0xffffffffu : (DWORD)rate;
  v->bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
  v->bmiHeader.biWidth = (LONG)f.w;
  v->bmiHeader.biHeight = (LONG)f.h;
  v->bmiHeader.biPlanes = 1;
  v->bmiHeader.biBitCount = f.px == PX_YUY2 ? 16 : 12;
  v->bmiHeader.biCompression = kFourcc[f.px];
  v->bmiHeader.biSizeImage = f.bytes();
  t.majortype = MEDIATYPE_Video;
  t.subtype = *kSubtypes[f.px];
  t.bFixedSizeSamples = TRUE;
  t.lSampleSize = f.bytes();
  t.formattype = FORMAT_VideoInfo;
  t.cbFormat = sizeof(VIDEOINFOHEADER);
  t.pbFormat = (BYTE*)v;
  return S_OK;
}
/* Alıcının verdiği tür: boyutlar sınırdan geçer. */
static bool readType(const AM_MEDIA_TYPE* t, Format& out) {
  if (!t || t->majortype != MEDIATYPE_Video || t->formattype != FORMAT_VideoInfo) return false;
  if (!t->pbFormat || t->cbFormat < sizeof(VIDEOINFOHEADER)) return false;
  Format f;
  int px = 0;
  while (px < PX_COUNT && t->subtype != *kSubtypes[px]) px++;
  if (px == PX_COUNT) return false;
  f.px = (Pixel)px;
  const VIDEOINFOHEADER* v = (const VIDEOINFOHEADER*)t->pbFormat;
  const LONG w = v->bmiHeader.biWidth, h = v->bmiHeader.biHeight;
  if (w <= 0 || h == 0 || h == LONG_MIN) return false;
  f.w = (uint32_t)w;
  f.h = (uint32_t)(h < 0 ? -h : h);
  if (!svcam::sizeOk(f.w, f.h)) return false;
  REFERENCE_TIME a = v->AvgTimePerFrame;
  if (a <= 0) a = kSecond / 30;
  f.frame = a < kFastest ? kFastest : a > kSlowest ? kSlowest : a;
  out = f;
  return true;
}

// ------------------------------------------------------------ ortak alan
class Share {
  HANDLE map = nullptr;
  uint8_t* base = nullptr;
  bool writable = false;
  uint64_t nextTry = 0;
 public:
  ~Share() { close(); }
  void close() {
    if (base) UnmapViewOfFile(base);
    if (map) CloseHandle(map);
    base = nullptr; map = nullptr;
  }
  bool open() {
    if (base) return true;
    const uint64_t now = GetTickCount64();
    if (now < nextTry) return false;
    nextTry = now + 250;
    writable = true;
    map = OpenFileMappingW(FILE_MAP_READ | FILE_MAP_WRITE, FALSE, SVCAM_SHARE_NAME);
    // Kısıtlı bir alıcı yazamaz: görüntüyü yine alır, yalnız "kullanılıyor" bilgisini veremez
    if (!map) { writable = false; map = OpenFileMappingW(FILE_MAP_READ, FALSE, SVCAM_SHARE_NAME); }
    if (!map) return false;
    base = (uint8_t*)MapViewOfFile(map, writable ? FILE_MAP_READ | FILE_MAP_WRITE : FILE_MAP_READ, 0, 0, svcam::kShareBytes);
    if (!base) { close(); return false; }
    const svcam::Header* h = (const svcam::Header*)base;
    if (h->magic != svcam::kMagic || h->version != svcam::kVersion) { close(); return false; }
    return true;
  }
  /* Salt okunur görünümde kilitli okuma (InterlockedCompareExchange) yazma
     sayılır ve çöker: 64 bitte düz okuma zaten bölünmez; 32 bitte iki okuma
     karşılaştırılır. */
  static LONG64 peek(const volatile LONG64* p) {
#ifdef _WIN64
    return *p;
#else
    for (;;) {
      const volatile LONG* q = (const volatile LONG*)p;
      const LONG hi = q[1]; MemoryBarrier();
      const LONG lo = q[0]; MemoryBarrier();
      if (hi == q[1]) return ((LONG64)hi << 32) | (ULONG)lo;
    }
#endif
  }
  bool wanted(uint32_t& w, uint32_t& h, uint32_t& fps) {
    if (!open()) return false;
    const svcam::Header* hd = (const svcam::Header*)base;
    if (!svcam::fresh(peek(&hd->writerTick))) return false;
    w = hd->width; h = hd->height; fps = hd->fps;
    return svcam::sizeOk(w, h) && fps >= 5 && fps <= 60;
  }
  /* 0: uygulama yok ya da kare yok, 1: yeni kare kopyalandı, 2: kare aynı */
  int read(uint8_t* dst, uint32_t& w, uint32_t& h, LONG64& last) {
    if (!open()) return 0;
    svcam::Header* hd = (svcam::Header*)base;
    if (writable) InterlockedExchange64(&hd->readerTick, (LONG64)GetTickCount64());
    if (!svcam::fresh(peek(&hd->writerTick))) return 0;
    for (int tries = 0; tries < 4; tries++) {
      const LONG64 n = peek(&hd->seq);
      if (n <= 0) return 0;
      if (n == last) return 2;
      const uint32_t i = (uint32_t)(n % svcam::kSlots);
      if (peek(&hd->slots[i].seq) != n) continue;
      MemoryBarrier();
      const uint32_t sw = hd->slots[i].width, sh = hd->slots[i].height;
      if (!svcam::sizeOk(sw, sh)) return 0;
      memcpy(dst, svcam::slotData(base, i), (size_t)sw * sh * 3 / 2);
      MemoryBarrier();
      if (peek(&hd->slots[i].seq) != n) continue;
      w = sw; h = sh; last = n;
      return 1;
    }
    return 2;
  }
};

/* Uygulama kapalıyken: koyu zemin, ortada duran beş çubuk. */
static void placeholder(uint8_t* d, uint32_t w, uint32_t h) {
  svcam::fillNv12(d, w, h, 24, 132, 126);
  const uint32_t unit = (h < w ? h : w) / 24;
  if (unit < 2) return;
  static const uint32_t tall[5] = { 3, 6, 9, 6, 3 };
  const uint32_t left = (w - unit * 9) / 2;
  for (uint32_t i = 0; i < 5; i++) {
    const uint32_t bh = tall[i] * unit & ~1u, x = (left + i * unit * 2) & ~1u, y = ((h - bh) / 2) & ~1u, bw = unit & ~1u;
    for (uint32_t r = y; r < y + bh; r++) memset(d + (size_t)r * w + x, 96, bw);
    for (uint32_t r = y / 2; r < (y + bh) / 2; r++) {
      uint8_t* c = d + (size_t)w * h + (size_t)r * w + x;
      for (uint32_t k = 0; k + 1 < bw; k += 2) { c[k] = 170; c[k + 1] = 130; }
    }
  }
}
/* stride: alıcının satır boyu (piksel). */
static void writeOut(const uint8_t* s, const Format& f, uint8_t* d, uint32_t stride) {
  const uint32_t w = f.w, h = f.h;
  const uint8_t* uv = s + (size_t)w * h;
  if (f.px == PX_YUY2) {
    for (uint32_t y = 0; y < h; y++) {
      const uint8_t *a = s + (size_t)y * w, *c = uv + (size_t)(y / 2) * w;
      uint8_t* o = d + (size_t)y * stride * 2;
      for (uint32_t x = 0; x < w; x += 2) { o[0] = a[x]; o[1] = c[x]; o[2] = a[x + 1]; o[3] = c[x + 1]; o += 4; }
    }
    return;
  }
  for (uint32_t y = 0; y < h; y++) memcpy(d + (size_t)y * stride, s + (size_t)y * w, w);
  uint8_t* o = d + (size_t)stride * h;
  if (f.px == PX_NV12) {
    for (uint32_t y = 0; y < h / 2; y++) memcpy(o + (size_t)y * stride, uv + (size_t)y * w, w);
    return;
  }
  uint8_t* v = o + (size_t)(stride / 2) * (h / 2);
  for (uint32_t y = 0; y < h / 2; y++) {
    const uint8_t* c = uv + (size_t)y * w;
    uint8_t *u1 = o + (size_t)y * (stride / 2), *v1 = v + (size_t)y * (stride / 2);
    for (uint32_t x = 0; x < w / 2; x++) { u1[x] = c[x * 2]; v1[x] = c[x * 2 + 1]; }
  }
}

// ---------------------------------------------------------------- nesneler
class Camera;

/* Çıkış ucu. Sayaç süzgecinkidir: uç, süzgeçten uzun yaşamaz. */
class Pin final : public IPin, public IAMStreamConfig, public IKsPropertySet {
 public:
  explicit Pin(Camera* c) : cam(c) { memset(&current, 0, sizeof current); }
  ~Pin() { freeType(current); }
  STDMETHODIMP QueryInterface(REFIID iid, void** out) override;
  STDMETHODIMP_(ULONG) AddRef() override;
  STDMETHODIMP_(ULONG) Release() override;
  // IPin
  STDMETHODIMP Connect(IPin* peer, const AM_MEDIA_TYPE* want) override;
  STDMETHODIMP ReceiveConnection(IPin*, const AM_MEDIA_TYPE*) override { return E_UNEXPECTED; }
  STDMETHODIMP Disconnect() override;
  STDMETHODIMP ConnectedTo(IPin** p) override;
  STDMETHODIMP ConnectionMediaType(AM_MEDIA_TYPE* t) override;
  STDMETHODIMP QueryPinInfo(PIN_INFO* i) override;
  STDMETHODIMP QueryDirection(PIN_DIRECTION* d) override { if (!d) return E_POINTER; *d = PINDIR_OUTPUT; return S_OK; }
  STDMETHODIMP QueryId(LPWSTR* id) override;
  STDMETHODIMP QueryAccept(const AM_MEDIA_TYPE* t) override { Format f; return readType(t, f) ? S_OK : S_FALSE; }
  STDMETHODIMP EnumMediaTypes(IEnumMediaTypes** e) override;
  STDMETHODIMP QueryInternalConnections(IPin**, ULONG*) override { return E_NOTIMPL; }
  STDMETHODIMP EndOfStream() override { return E_UNEXPECTED; }
  STDMETHODIMP BeginFlush() override { return E_UNEXPECTED; }
  STDMETHODIMP EndFlush() override { return E_UNEXPECTED; }
  STDMETHODIMP NewSegment(REFERENCE_TIME, REFERENCE_TIME, double) override { return E_UNEXPECTED; }
  // IAMStreamConfig
  STDMETHODIMP SetFormat(AM_MEDIA_TYPE* t) override;
  STDMETHODIMP GetFormat(AM_MEDIA_TYPE** t) override;
  STDMETHODIMP GetNumberOfCapabilities(int* n, int* size) override;
  STDMETHODIMP GetStreamCaps(int i, AM_MEDIA_TYPE** t, BYTE* caps) override;
  // IKsPropertySet: ucun bir YAKALAMA ucu olduğunu söyler
  STDMETHODIMP Set(REFGUID, DWORD, LPVOID, DWORD, LPVOID, DWORD) override { return E_NOTIMPL; }
  STDMETHODIMP Get(REFGUID set, DWORD id, LPVOID, DWORD, LPVOID data, DWORD size, DWORD* got) override {
    if (set != AMPROPSETID_Pin) return E_PROP_SET_UNSUPPORTED;
    if (id != AMPROPERTY_PIN_CATEGORY) return E_PROP_ID_UNSUPPORTED;
    if (!data && !got) return E_POINTER;
    if (got) *got = sizeof(GUID);
    if (!data) return S_OK;
    if (size < sizeof(GUID)) return E_UNEXPECTED;
    *(GUID*)data = PIN_CATEGORY_CAPTURE;
    return S_OK;
  }
  STDMETHODIMP QuerySupported(REFGUID set, DWORD id, DWORD* s) override {
    if (set != AMPROPSETID_Pin) return E_PROP_SET_UNSUPPORTED;
    if (id != AMPROPERTY_PIN_CATEGORY) return E_PROP_ID_UNSUPPORTED;
    if (s) *s = KSPROPERTY_SUPPORT_GET;
    return S_OK;
  }

  HRESULT tryConnect(IPin* peer, const AM_MEDIA_TYPE& t);
  HRESULT agreeAllocator(const Format& f);
  void unlink();
  bool preferred(int i, Format& f); // i. önerilen biçim
  HRESULT start();
  void stop();

  Camera* cam;
  IPin* peer = nullptr;
  IMemInputPin* sink = nullptr;
  IMemAllocator* alloc = nullptr;
  AM_MEDIA_TYPE current;
  Format format;
  bool chosen = false; // SetFormat çağrıldı
  Format picked;
  HANDLE thread = nullptr;
  HANDLE quit = nullptr;
};

class Camera final : public IBaseFilter {
 public:
  Camera() : pin(this) { g_objects++; InitializeCriticalSection(&cs); InitializeCriticalSection(&ctl); }
  ~Camera() { pin.stop(); pin.unlink(); drop(clock); DeleteCriticalSection(&cs); DeleteCriticalSection(&ctl); g_objects--; }
  STDMETHODIMP QueryInterface(REFIID iid, void** out) override {
    if (!out) return E_POINTER;
    if (iid == IID_IUnknown || iid == IID_IPersist || iid == IID_IMediaFilter || iid == IID_IBaseFilter) {
      *out = static_cast<IBaseFilter*>(this); AddRef(); return S_OK;
    }
    *out = nullptr;
    return E_NOINTERFACE;
  }
  STDMETHODIMP_(ULONG) AddRef() override { return (ULONG)++refs; }
  STDMETHODIMP_(ULONG) Release() override { const long n = --refs; if (!n) delete this; return (ULONG)n; }
  STDMETHODIMP GetClassID(CLSID* c) override { if (!c) return E_POINTER; *c = kClsid; return S_OK; }

  /* ctl: durum geçişlerini sıraya koyar. cs akış iş parçacığınca da alınıyor;
     Stop iş parçacığını beklerken cs tutulmaz. */
  STDMETHODIMP Stop() override {
    Lock c(ctl);
    pin.stop();
    Lock l(cs);
    state = State_Stopped;
    return S_OK;
  }
  STDMETHODIMP Pause() override {
    Lock c(ctl);
    Lock l(cs);
    if (state == State_Stopped) { const HRESULT hr = pin.start(); if (FAILED(hr)) return hr; }
    running = false;
    state = State_Paused;
    return S_OK;
  }
  STDMETHODIMP Run(REFERENCE_TIME t) override {
    Lock c(ctl);
    Lock l(cs);
    if (state == State_Stopped) { const HRESULT hr = pin.start(); if (FAILED(hr)) return hr; }
    t0 = t;
    running = true;
    state = State_Running;
    return S_OK;
  }
  STDMETHODIMP GetState(DWORD, FILTER_STATE* s) override {
    if (!s) return E_POINTER;
    Lock l(cs);
    *s = state;
    return state == State_Paused ? VFW_S_CANT_CUE : S_OK; // canlı kaynak: duraklatılmışken kare yok
  }
  STDMETHODIMP SetSyncSource(IReferenceClock* c) override {
    Lock l(cs);
    if (c) c->AddRef();
    drop(clock);
    clock = c;
    return S_OK;
  }
  STDMETHODIMP GetSyncSource(IReferenceClock** c) override {
    if (!c) return E_POINTER;
    Lock l(cs);
    *c = clock;
    if (clock) clock->AddRef();
    return S_OK;
  }
  STDMETHODIMP EnumPins(IEnumPins** e) override;
  STDMETHODIMP FindPin(LPCWSTR id, IPin** p) override {
    if (!p) return E_POINTER;
    *p = nullptr;
    if (!id || wcscmp(id, L"Capture")) return VFW_E_NOT_FOUND;
    *p = &pin; pin.AddRef();
    return S_OK;
  }
  STDMETHODIMP QueryFilterInfo(FILTER_INFO* i) override {
    if (!i) return E_POINTER;
    Lock l(cs);
    wcscpy_s(i->achName, name);
    i->pGraph = graph; // sayaç tutulmuyor: grafik süzgeci zaten tutuyor (DirectShow kuralı)
    if (graph) graph->AddRef();
    return S_OK;
  }
  STDMETHODIMP JoinFilterGraph(IFilterGraph* g, LPCWSTR n) override {
    Lock l(cs);
    graph = g;
    wcsncpy_s(name, n ? n : L"", _TRUNCATE);
    return S_OK;
  }
  STDMETHODIMP QueryVendorInfo(LPWSTR*) override { return E_NOTIMPL; }

  std::atomic<long> refs{ 1 };
  CRITICAL_SECTION cs, ctl;
  FILTER_STATE state = State_Stopped;
  bool running = false;
  REFERENCE_TIME t0 = 0;
  IReferenceClock* clock = nullptr;
  IFilterGraph* graph = nullptr;
  WCHAR name[128] = L"";
  Pin pin;
};

// ---------------------------------------------------------------- sayıcılar
class PinList final : public IEnumPins {
  std::atomic<long> refs{ 1 };
  Camera* cam;
  ULONG at;
 public:
  PinList(Camera* c, ULONG a) : cam(c), at(a) { cam->AddRef(); g_objects++; }
  ~PinList() { cam->Release(); g_objects--; }
  STDMETHODIMP QueryInterface(REFIID iid, void** o) override {
    if (!o) return E_POINTER;
    if (iid == IID_IUnknown || iid == IID_IEnumPins) { *o = this; AddRef(); return S_OK; }
    *o = nullptr; return E_NOINTERFACE;
  }
  STDMETHODIMP_(ULONG) AddRef() override { return (ULONG)++refs; }
  STDMETHODIMP_(ULONG) Release() override { const long n = --refs; if (!n) delete this; return (ULONG)n; }
  STDMETHODIMP Next(ULONG n, IPin** p, ULONG* got) override {
    if (!p || (n > 1 && !got)) return E_POINTER;
    ULONG k = 0;
    if (n && at == 0) { p[0] = &cam->pin; cam->pin.AddRef(); at = 1; k = 1; }
    if (got) *got = k;
    return k == n ? S_OK : S_FALSE;
  }
  STDMETHODIMP Skip(ULONG n) override { if (n > 1 - at) { at = 1; return S_FALSE; } at += n; return S_OK; }
  STDMETHODIMP Reset() override { at = 0; return S_OK; }
  STDMETHODIMP Clone(IEnumPins** e) override { if (!e) return E_POINTER; *e = new (std::nothrow) PinList(cam, at); return *e ? S_OK : E_OUTOFMEMORY; }
};
class TypeList final : public IEnumMediaTypes {
  std::atomic<long> refs{ 1 };
  Pin* pin;
  int at;
 public:
  TypeList(Pin* p, int a) : pin(p), at(a) { pin->AddRef(); g_objects++; }
  ~TypeList() { pin->Release(); g_objects--; }
  STDMETHODIMP QueryInterface(REFIID iid, void** o) override {
    if (!o) return E_POINTER;
    if (iid == IID_IUnknown || iid == IID_IEnumMediaTypes) { *o = this; AddRef(); return S_OK; }
    *o = nullptr; return E_NOINTERFACE;
  }
  STDMETHODIMP_(ULONG) AddRef() override { return (ULONG)++refs; }
  STDMETHODIMP_(ULONG) Release() override { const long n = --refs; if (!n) delete this; return (ULONG)n; }
  STDMETHODIMP Next(ULONG n, AM_MEDIA_TYPE** t, ULONG* got) override {
    if (!t || (n > 1 && !got)) return E_POINTER;
    ULONG k = 0;
    Format f;
    while (k < n && pin->preferred(at, f)) {
      AM_MEDIA_TYPE* m = (AM_MEDIA_TYPE*)CoTaskMemAlloc(sizeof(AM_MEDIA_TYPE));
      if (!m) break;
      if (FAILED(fillType(*m, f))) { CoTaskMemFree(m); break; }
      t[k++] = m;
      at++;
    }
    if (got) *got = k;
    return k == n ? S_OK : S_FALSE;
  }
  STDMETHODIMP Skip(ULONG n) override { Format f; while (n && pin->preferred(at, f)) { at++; n--; } return n ? S_FALSE : S_OK; }
  STDMETHODIMP Reset() override { at = 0; return S_OK; }
  STDMETHODIMP Clone(IEnumMediaTypes** e) override { if (!e) return E_POINTER; *e = new (std::nothrow) TypeList(pin, at); return *e ? S_OK : E_OUTOFMEMORY; }
};
STDMETHODIMP Camera::EnumPins(IEnumPins** e) {
  if (!e) return E_POINTER;
  *e = new (std::nothrow) PinList(this, 0);
  return *e ? S_OK : E_OUTOFMEMORY;
}

// ---------------------------------------------------------------- uç
STDMETHODIMP Pin::QueryInterface(REFIID iid, void** out) {
  if (!out) return E_POINTER;
  if (iid == IID_IUnknown || iid == IID_IPin) *out = static_cast<IPin*>(this);
  else if (iid == IID_IAMStreamConfig) *out = static_cast<IAMStreamConfig*>(this);
  else if (iid == IID_IKsPropertySet) *out = static_cast<IKsPropertySet*>(this);
  else { *out = nullptr; return E_NOINTERFACE; }
  AddRef();
  return S_OK;
}
STDMETHODIMP_(ULONG) Pin::AddRef() { return cam->AddRef(); }
STDMETHODIMP_(ULONG) Pin::Release() { return cam->Release(); }

/* Önerilen biçimler: 0..2 uygulamadaki boyut (uygulama kapalıysa 1280x720),
   sonrası sabit boyutlar. Liste, uygulama açılıp kapanınca KISALMAZ: alıcılar
   sırayı saklıyor. */
static const uint32_t kSizes[][2] = { { 1280, 720 }, { 1920, 1080 }, { 960, 540 }, { 640, 360 }, { 640, 480 }, { 1080, 1920 }, { 720, 1280 } };
static const int kSizeCount = 1 + (int)(sizeof kSizes / sizeof kSizes[0]);
static const int kCapCount = kSizeCount * PX_COUNT;
static Format capAt(int i) {
  Format f;
  const int s = i / PX_COUNT;
  uint32_t fps = 30, w = 0, h = 0, rate = 0;
  Share sh;
  if (sh.wanted(w, h, rate)) fps = rate; else { w = kSizes[0][0]; h = kSizes[0][1]; }
  if (s > 0) { w = kSizes[s - 1][0]; h = kSizes[s - 1][1]; }
  f.w = w; f.h = h; f.px = (Pixel)(i % PX_COUNT); f.frame = kSecond / fps;
  return f;
}
bool Pin::preferred(int i, Format& f) {
  if (i < 0) return false;
  Lock l(cam->cs);
  if (chosen) { if (i == 0) { f = picked; return true; } i--; }
  if (i >= kCapCount) return false;
  f = capAt(i);
  return true;
}

HRESULT Pin::agreeAllocator(const Format& f) {
  ALLOCATOR_PROPERTIES req, got;
  memset(&req, 0, sizeof req);
  sink->GetAllocatorRequirements(&req);
  if (req.cbAlign < 1) req.cbAlign = 1;
  if (req.cBuffers < 3) req.cBuffers = 3;
  if (req.cBuffers > 16) req.cBuffers = 16;
  if (req.cbBuffer < (long)f.bytes()) req.cbBuffer = (long)f.bytes();
  for (int own = 0; own < 2; own++) {
    IMemAllocator* a = nullptr;
    HRESULT hr = own ? CoCreateInstance(CLSID_MemoryAllocator, nullptr, CLSCTX_INPROC_SERVER, IID_IMemAllocator, (void**)&a)
                     : sink->GetAllocator(&a);
    if (FAILED(hr) || !a) continue;
    ALLOCATOR_PROPERTIES r = req;
    hr = a->SetProperties(&r, &got);
    if (SUCCEEDED(hr) && got.cbBuffer >= (long)f.bytes() && got.cBuffers > 0) hr = sink->NotifyAllocator(a, FALSE);
    else if (SUCCEEDED(hr)) hr = E_FAIL;
    if (SUCCEEDED(hr)) { alloc = a; return S_OK; }
    a->Release();
  }
  return VFW_E_NO_ALLOCATOR;
}
HRESULT Pin::tryConnect(IPin* p, const AM_MEDIA_TYPE& t) {
  Format f;
  if (!readType(&t, f)) return VFW_E_TYPE_NOT_ACCEPTED;
  HRESULT hr = p->ReceiveConnection(this, &t);
  if (FAILED(hr)) return hr;
  peer = p; peer->AddRef();
  hr = p->QueryInterface(IID_IMemInputPin, (void**)&sink);
  if (SUCCEEDED(hr)) hr = agreeAllocator(f);
  if (SUCCEEDED(hr)) { freeType(current); hr = copyType(current, t); }
  if (FAILED(hr)) { p->Disconnect(); unlink(); return hr; }
  format = f;
  return S_OK;
}
static bool partialMatch(const AM_MEDIA_TYPE* want, const AM_MEDIA_TYPE& t) {
  if (!want) return true;
  return (want->majortype == GUID_NULL || want->majortype == t.majortype)
      && (want->subtype == GUID_NULL || want->subtype == t.subtype)
      && (want->formattype == GUID_NULL || want->formattype == t.formattype);
}
STDMETHODIMP Pin::Connect(IPin* p, const AM_MEDIA_TYPE* want) {
  if (!p) return E_POINTER;
  Lock l(cam->cs);
  if (peer) return VFW_E_ALREADY_CONNECTED;
  if (cam->state != State_Stopped) return VFW_E_NOT_STOPPED;
  PIN_DIRECTION d;
  if (FAILED(p->QueryDirection(&d)) || d != PINDIR_INPUT) return VFW_E_INVALID_DIRECTION;
  // Tam tanımlı tür verildiyse yalnız o denenir
  if (want && want->majortype != GUID_NULL && want->formattype != GUID_NULL && want->pbFormat) return tryConnect(p, *want);
  Format f;
  for (int i = 0; preferred(i, f); i++) {
    AM_MEDIA_TYPE t;
    if (FAILED(fillType(t, f))) return E_OUTOFMEMORY;
    const HRESULT hr = partialMatch(want, t) ? tryConnect(p, t) : VFW_E_TYPE_NOT_ACCEPTED;
    freeType(t);
    if (SUCCEEDED(hr)) return S_OK;
    if (hr == VFW_E_NO_TRANSPORT || hr == E_NOINTERFACE) return hr;
  }
  // Alıcının kendi önerdiği türler
  IEnumMediaTypes* e = nullptr;
  if (SUCCEEDED(p->EnumMediaTypes(&e)) && e) {
    AM_MEDIA_TYPE* t = nullptr;
    while (e->Next(1, &t, nullptr) == S_OK) {
      const HRESULT hr = partialMatch(want, *t) ? tryConnect(p, *t) : VFW_E_TYPE_NOT_ACCEPTED;
      deleteType(t);
      if (SUCCEEDED(hr)) { e->Release(); return S_OK; }
    }
    e->Release();
  }
  return VFW_E_NO_ACCEPTABLE_TYPES;
}
void Pin::unlink() {
  drop(alloc);
  drop(sink);
  drop(peer);
  freeType(current);
}
STDMETHODIMP Pin::Disconnect() {
  Lock l(cam->cs);
  if (cam->state != State_Stopped) return VFW_E_NOT_STOPPED;
  if (!peer) return S_FALSE;
  unlink();
  return S_OK;
}
STDMETHODIMP Pin::ConnectedTo(IPin** p) {
  if (!p) return E_POINTER;
  Lock l(cam->cs);
  *p = peer;
  if (!peer) return VFW_E_NOT_CONNECTED;
  peer->AddRef();
  return S_OK;
}
STDMETHODIMP Pin::ConnectionMediaType(AM_MEDIA_TYPE* t) {
  if (!t) return E_POINTER;
  Lock l(cam->cs);
  if (!peer) { memset(t, 0, sizeof *t); return VFW_E_NOT_CONNECTED; }
  return copyType(*t, current);
}
STDMETHODIMP Pin::QueryPinInfo(PIN_INFO* i) {
  if (!i) return E_POINTER;
  i->pFilter = cam; cam->AddRef();
  i->dir = PINDIR_OUTPUT;
  wcscpy_s(i->achName, L"Capture");
  return S_OK;
}
STDMETHODIMP Pin::QueryId(LPWSTR* id) {
  if (!id) return E_POINTER;
  *id = (LPWSTR)CoTaskMemAlloc(sizeof L"Capture");
  if (!*id) return E_OUTOFMEMORY;
  memcpy(*id, L"Capture", sizeof L"Capture");
  return S_OK;
}
STDMETHODIMP Pin::EnumMediaTypes(IEnumMediaTypes** e) {
  if (!e) return E_POINTER;
  *e = new (std::nothrow) TypeList(this, 0);
  return *e ? S_OK : E_OUTOFMEMORY;
}
STDMETHODIMP Pin::SetFormat(AM_MEDIA_TYPE* t) {
  Lock l(cam->cs);
  if (cam->state != State_Stopped) return VFW_E_NOT_STOPPED;
  if (!t) { chosen = false; return S_OK; } // varsayılana dön
  Format f;
  if (!readType(t, f)) return VFW_E_INVALIDMEDIATYPE;
  if (peer) {
    /* Bağlıyken biçim değişimi: aynı alıcıyla yeniden bağlanılır; olmazsa eski
       bağlantı geri kurulur. */
    IPin* p = peer; p->AddRef();
    AM_MEDIA_TYPE old, now;
    HRESULT hr = copyType(old, current);
    if (SUCCEEDED(hr)) hr = fillType(now, f);
    else memset(&now, 0, sizeof now);
    if (SUCCEEDED(hr)) {
      p->Disconnect();
      unlink();
      hr = tryConnect(p, now);
      if (FAILED(hr)) { tryConnect(p, old); hr = VFW_E_INVALIDMEDIATYPE; }
      freeType(now);
    }
    freeType(old);
    p->Release();
    if (FAILED(hr)) return hr;
  }
  picked = f;
  chosen = true;
  return S_OK;
}
STDMETHODIMP Pin::GetFormat(AM_MEDIA_TYPE** out) {
  if (!out) return E_POINTER;
  Lock l(cam->cs);
  AM_MEDIA_TYPE* t = (AM_MEDIA_TYPE*)CoTaskMemAlloc(sizeof(AM_MEDIA_TYPE));
  *out = t;
  if (!t) return E_OUTOFMEMORY;
  Format f = format;
  if (!peer) preferred(0, f);
  const HRESULT hr = fillType(*t, f);
  if (FAILED(hr)) { CoTaskMemFree(t); *out = nullptr; }
  return hr;
}
STDMETHODIMP Pin::GetNumberOfCapabilities(int* n, int* size) {
  if (!n || !size) return E_POINTER;
  *n = kCapCount;
  *size = sizeof(VIDEO_STREAM_CONFIG_CAPS);
  return S_OK;
}
STDMETHODIMP Pin::GetStreamCaps(int i, AM_MEDIA_TYPE** out, BYTE* caps) {
  if (!out || !caps) return E_POINTER;
  *out = nullptr;
  if (i < 0) return E_INVALIDARG;
  if (i >= kCapCount) return S_FALSE;
  const Format f = capAt(i);
  AM_MEDIA_TYPE* t = (AM_MEDIA_TYPE*)CoTaskMemAlloc(sizeof(AM_MEDIA_TYPE));
  if (!t) return E_OUTOFMEMORY;
  const HRESULT hr = fillType(*t, f);
  if (FAILED(hr)) { CoTaskMemFree(t); return hr; }
  VIDEO_STREAM_CONFIG_CAPS* c = (VIDEO_STREAM_CONFIG_CAPS*)caps;
  memset(c, 0, sizeof *c);
  const SIZE s = { (LONG)f.w, (LONG)f.h };
  c->guid = FORMAT_VideoInfo;
  c->InputSize = c->MinCroppingSize = c->MaxCroppingSize = c->MinOutputSize = c->MaxOutputSize = s;
  c->CropGranularityX = c->CropGranularityY = c->CropAlignX = c->CropAlignY = 2;
  c->OutputGranularityX = c->OutputGranularityY = 2;
  c->MinFrameInterval = kFastest;
  c->MaxFrameInterval = kSlowest;
  c->MinBitsPerSecond = (LONG)(f.bytes() * 8 * 5);
  const uint64_t top = (uint64_t)f.bytes() * 8 * 60;
  c->MaxBitsPerSecond = top > 0x7fffffff ? 0x7fffffff : (LONG)top;
  *out = t;
  return S_OK;
}

// ---------------------------------------------------------------- akış
struct Stream {
  IMemInputPin* sink;
  IMemAllocator* alloc;
  Camera* cam; // sayaçsız: süzgeç durmadan yok olmaz, dururken iş parçacığını bekler
  HANDLE quit;
  Format f;
  uint8_t *src, *view; // ortak alandan kopya; alıcının boyutunda NV12
  ~Stream() {
    if (sink) sink->Release();
    if (alloc) alloc->Release();
    if (src) VirtualFree(src, 0, MEM_RELEASE);
    if (view) VirtualFree(view, 0, MEM_RELEASE);
  }
};
static DWORD WINAPI streamMain(void* arg) {
  Stream* s = (Stream*)arg;
  CoInitializeEx(nullptr, COINIT_MULTITHREADED);
  {
    Share share;
    LONG64 last = 0;
    uint32_t sw = 0, sh = 0;
    bool live = false, shown = false;
    REFERENCE_TIME prev = -1;
    LARGE_INTEGER hz, start, now;
    QueryPerformanceFrequency(&hz);
    QueryPerformanceCounter(&start);
    HANDLE timer = CreateWaitableTimerExW(nullptr, nullptr, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS);
    if (!timer) timer = CreateWaitableTimerW(nullptr, FALSE, nullptr);
    Format f = s->f;
    uint32_t stride = f.w;
    for (uint64_t n = 0;; n++) {
      // --- sıradaki kare anı ---
      QueryPerformanceCounter(&now);
      LONGLONG at = (LONGLONG)(n * (uint64_t)f.frame);
      const LONGLONG el = (LONGLONG)((double)(now.QuadPart - start.QuadPart) * 1e7 / (double)hz.QuadPart);
      if (el - at > kSecond / 2) { n = (uint64_t)(el / f.frame); at = (LONGLONG)(n * (uint64_t)f.frame); } // geri kalındı: yetişmeye çalışma
      DWORD w;
      if (at > el && timer) {
        LARGE_INTEGER due; due.QuadPart = el - at;
        SetWaitableTimer(timer, &due, 0, nullptr, nullptr, FALSE);
        HANDLE hs[2] = { s->quit, timer };
        w = WaitForMultipleObjects(2, hs, FALSE, 1000);
      } else w = WaitForSingleObject(s->quit, at > el ? (DWORD)((at - el) / 10000) : 0);
      if (w == WAIT_OBJECT_0) break;

      // --- görüntü: alıcı beklerken de "kullanılıyor" işareti gider ---
      const int got = share.read(s->src, sw, sh, last);
      if (got == 1) { svcam::scaleNv12(s->src, sw, sh, s->view, f.w, f.h); if (svcam::wants601(f.w, f.h)) svcam::to601(s->view, f.w, f.h); live = shown = true; }
      else if (got == 0 && (live || !shown)) { placeholder(s->view, f.w, f.h); live = false; shown = true; last = 0; }

      bool run; REFERENCE_TIME t0; IReferenceClock* clock;
      {
        Lock l(s->cam->cs);
        run = s->cam->running; t0 = s->cam->t0; clock = s->cam->clock;
        if (clock) clock->AddRef();
      }
      if (!run) { if (clock) clock->Release(); continue; }
      REFERENCE_TIME t = 0;
      if (clock) { clock->GetTime(&t); clock->Release(); t -= t0; }
      else { QueryPerformanceCounter(&now); t = (REFERENCE_TIME)((double)(now.QuadPart - start.QuadPart) * 1e7 / (double)hz.QuadPart); }
      if (t < 0) t = 0;
      if (t <= prev) t = prev + 1;

      IMediaSample* m = nullptr;
      HRESULT hr = s->alloc->GetBuffer(&m, nullptr, nullptr, AM_GBF_NOWAIT);
      if (hr == VFW_E_TIMEOUT) continue; // alıcı yetişemiyor: kare atla
      if (FAILED(hr) || !m) break;       // durduruluyor
      /* Alıcı (ör. ekrana çizen) tampon satırını genişletebilir. */
      AM_MEDIA_TYPE* nt = nullptr;
      if (m->GetMediaType(&nt) == S_OK && nt) {
        Format x;
        if (readType(nt, x) && x.px == f.px) {
          const RECT r = ((VIDEOINFOHEADER*)nt->pbFormat)->rcTarget;
          const uint32_t rw = r.right - r.left > 0 ? (uint32_t)(r.right - r.left) : x.w;
          if (rw == f.w && x.h == f.h && x.w >= f.w) stride = x.w;
        }
        deleteType(nt);
      }
      BYTE* out = nullptr;
      const uint32_t need = f.px == PX_YUY2 ? stride * f.h * 2 : stride * f.h * 3 / 2;
      if (SUCCEEDED(m->GetPointer(&out)) && out && (uint32_t)m->GetSize() >= need) {
        writeOut(s->view, f, out, stride);
        REFERENCE_TIME a = t, b = t + f.frame;
        m->SetTime(&a, &b);
        m->SetMediaTime(nullptr, nullptr);
        m->SetActualDataLength((long)need);
        m->SetSyncPoint(TRUE);
        m->SetPreroll(FALSE);
        m->SetDiscontinuity(prev < 0);
        prev = t;
        hr = s->sink->Receive(m);
      }
      m->Release();
      if (hr != S_OK) break; // alıcı akışı bıraktı
    }
    if (timer) CloseHandle(timer);
  }
  delete s;
  CoUninitialize();
  return 0;
}
HRESULT Pin::start() {
  if (!peer || !sink || !alloc) return S_OK; // bağlı değil: süzgeç yine de çalışır sayılır
  stop();
  HRESULT hr = alloc->Commit();
  if (FAILED(hr)) return hr;
  quit = CreateEventW(nullptr, TRUE, FALSE, nullptr);
  Stream* s = new (std::nothrow) Stream();
  if (s) {
    s->sink = sink; sink->AddRef();
    s->alloc = alloc; alloc->AddRef();
    s->cam = cam; s->quit = quit; s->f = format;
    s->src = (uint8_t*)VirtualAlloc(nullptr, svcam::kSlotBytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
    s->view = (uint8_t*)VirtualAlloc(nullptr, svcam::kSlotBytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
  }
  if (s && quit && s->src && s->view) thread = CreateThread(nullptr, 0, streamMain, s, 0, nullptr);
  if (!thread) {
    delete s;
    if (quit) { CloseHandle(quit); quit = nullptr; }
    alloc->Decommit();
    return E_OUTOFMEMORY;
  }
  return S_OK;
}
/* Kilit TUTULMADAN çağrılır (start içinden çağrıldığında iş parçacığı yoktur):
   iş parçacığı süzgecin kilidini alıyor. */
void Pin::stop() {
  if (!thread) return;
  SetEvent(quit);
  if (alloc) alloc->Decommit();
  WaitForSingleObject(thread, INFINITE);
  CloseHandle(thread); thread = nullptr;
  CloseHandle(quit); quit = nullptr;
}

// ---------------------------------------------------------------- COM girişi
class Factory final : public IClassFactory {
 public:
  STDMETHODIMP QueryInterface(REFIID iid, void** o) override {
    if (!o) return E_POINTER;
    if (iid == IID_IUnknown || iid == IID_IClassFactory) { *o = this; return S_OK; }
    *o = nullptr; return E_NOINTERFACE;
  }
  STDMETHODIMP_(ULONG) AddRef() override { return 2; }
  STDMETHODIMP_(ULONG) Release() override { return 1; }
  STDMETHODIMP CreateInstance(IUnknown* outer, REFIID iid, void** o) override {
    if (!o) return E_POINTER;
    *o = nullptr;
    if (outer) return CLASS_E_NOAGGREGATION;
    Camera* c = new (std::nothrow) Camera();
    if (!c) return E_OUTOFMEMORY;
    const HRESULT hr = c->QueryInterface(iid, o);
    c->Release();
    return hr;
  }
  STDMETHODIMP LockServer(BOOL on) override { if (on) g_objects++; else g_objects--; return S_OK; }
};
static Factory g_factory;

STDAPI DllGetClassObject(REFCLSID c, REFIID iid, void** o) {
  if (!o) return E_POINTER;
  *o = nullptr;
  return c == kClsid ? g_factory.QueryInterface(iid, o) : CLASS_E_CLASSNOTAVAILABLE;
}
STDAPI DllCanUnloadNow() { return g_objects.load() == 0 ? S_OK : S_FALSE; }
BOOL WINAPI DllMain(HINSTANCE h, DWORD why, LPVOID) {
  if (why == DLL_PROCESS_ATTACH) DisableThreadLibraryCalls(h);
  return TRUE;
}
