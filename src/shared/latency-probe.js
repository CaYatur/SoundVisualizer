/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GECİKME TESTİ — saf hesap (panel: src/admin/latency-panel.js).

   İki ölçüm var:
   1. Döküm: yakalama tamponu, çözümleme (FFT penceresi, kare aralığı,
      yumuşatma) ve çizim (kare süresi) gecikmesi, akışın gerçek ayarlarından.
   2. Tık testi: çıkıştan kısa bir tık çalınır, görselleştiricinin aldığı
      AYNI ses karelerinde (tayf baytları) başlangıcı aranır; tıkın çıkış
      zamanından karenin gelişine geçen süre ölçülür.

   Burada DOM yok, Web Audio yok: testler Node'da koşar. */
(function () {
  /* Masaüstü yakalama yardımcısının sabitleri (src/main/loopback-helper.js):
     geri çağrı başına 512 örnek, kareler 14 ms'de bir. Sınama ikisinin
     yardımcıyla aynı kaldığını denetler. */
  const DESKTOP_BUFFER_FRAMES = 512;
  const DESKTOP_HOP_MS = 14;
  // Tarayıcı ses girişi (src/web-app/web-audio.js) kareyi saniyede 60 kez kurar
  const WEB_HOP_MS = 1000 / 60;
  const FFT_SIZE = 2048;
  // Tayf baytlarının dB ölçeği (loopback-helper.js MIN_DB/MAX_DB): 72 dB → 255
  const BYTES_PER_DB = 255 / 72;

  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

  /* Kısa, geniş bantlı tık: üstel sönen gürültü (tohumlu, her seferinde aynı).
     Geniş bant: müzik çalarken de tiz bantta belirgin bir sıçrama verir. */
  function makeClick(sampleRate, opts) {
    const o = opts || {};
    const sr = num(sampleRate) && sampleRate > 0 ? sampleRate : 48000;
    const ms = num(o.ms) && o.ms > 0 ? o.ms : 6;
    const gain = num(o.gain) != null ? Math.max(0, Math.min(1, o.gain)) : 0.8;
    const n = Math.max(8, Math.round(sr * ms / 1000));
    const out = new Float32Array(n);
    let seed = 0x9e3779b9;
    for (let i = 0; i < n; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 4294967296 * 2 - 1;
      out[i] = white * gain * Math.exp(-5 * i / n);
    }
    return out;
  }

  /* Tayf baytlarının (0..255, 1024 kutu) [loHz, hiHz] bandındaki ortalaması.
     Varsayılan bant tiz: bas ağırlıklı müzik tık başlangıcını örtmesin. */
  function bandEnergy(freq, sampleRate, loHz, hiHz) {
    if (!freq || !freq.length) return 0;
    const sr = num(sampleRate) && sampleRate > 0 ? sampleRate : 48000;
    const binHz = sr / (freq.length * 2);
    const lo = Math.max(0, Math.floor((num(loHz) != null ? loHz : 1500) / binHz));
    const hi = Math.min(freq.length - 1, Math.ceil((num(hiHz) != null ? hiHz : 8000) / binHz));
    if (hi < lo) return 0;
    let sum = 0;
    for (let i = lo; i <= hi; i++) sum += freq[i];
    return sum / (hi - lo + 1);
  }

  function median(values) {
    const a = (values || []).filter((v) => num(v) != null).slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /* Başlangıç eşiği: sessiz (tık öncesi) karelerin ortancası + gürültü payı.
     Pay en az minRise bayt (varsayılan 24 ≈ 7 dB) ya da k × ortanca mutlak sapma. */
  function onsetThreshold(baseline, opts) {
    const o = opts || {};
    const minRise = num(o.minRise) != null ? o.minRise : 24;
    const k = num(o.k) != null ? o.k : 4;
    const med = median(baseline);
    if (med == null) return null;
    const mad = median(baseline.map((v) => Math.abs(v - med))) || 0;
    return Math.min(254, med + Math.max(minRise, k * mad));
  }

  /* Kare dizisinde ilk başlangıç. frames: [{ t, energy }] (t: ms, geliş zamanı).
     from: bu zamandan önceki kareler sayılmaz (önceki tık, tık öncesi). Dönen
     ilk eşiği aşan karenin zamanı ya da null. */
  function detectOnset(frames, threshold, from) {
    if (num(threshold) == null || !Array.isArray(frames)) return null;
    const t0 = num(from) != null ? from : -Infinity;
    for (const f of frames) {
      if (!f || num(f.t) == null || f.t < t0) continue;
      if (f.energy > threshold) return f.t;
    }
    return null;
  }

  /* Tıkın hoparlörden çıkış zamanı (performance.now() ölçeğinde). Web Audio
     getOutputTimestamp çıkış aygıtının o an çaldığı bağlam zamanını ve
     karşılığı olan saati verir; yoksa (ya da henüz sıfırsa) şimdiki zaman +
     planlanan süre + çıkış gecikmesi. */
  function outputTime(when, info) {
    const i = info || {};
    const ts = i.timestamp;
    if (ts && num(ts.performanceTime) && ts.performanceTime > 0 && num(ts.contextTime) != null) {
      return ts.performanceTime + (when - ts.contextTime) * 1000;
    }
    const lat = (num(i.outputLatency) || 0) + (num(i.baseLatency) || 0);
    return (num(i.now) || 0) + (when - (num(i.currentTime) || 0)) * 1000 + lat * 1000;
  }

  // Yumuşatma (f = s·f + (1−s)·v, her karede) basamağın yarısına kaç ms'de varır
  function smoothingDelayMs(smoothing, frameMs) {
    const s = num(smoothing);
    const fm = num(frameMs) && frameMs > 0 ? frameMs : 1000 / 60;
    if (s == null || s <= 0) return 0;
    const sm = Math.min(0.95, s);
    return (Math.log(0.5) / Math.log(sm)) * fm;
  }

  /* Gecikme dökümü. in:
       kind: 'desktop' | 'web'
       sampleRate, bufferFrames, hopMs, fftSize, smoothing (0..0.95)
       frameMs: ölçülen kare süresi (rAF ortancası)
       baseLatency, trackLatency: saniye (tarayıcı akışı)
     Dönen: { items: [{ key, group, ms, estimate }], total, capture, analysis, render } */
  function breakdown(input) {
    const i = input || {};
    const sr = num(i.sampleRate) && i.sampleRate > 0 ? i.sampleRate : 48000;
    const web = i.kind === 'web';
    const fft = num(i.fftSize) && i.fftSize > 0 ? i.fftSize : FFT_SIZE;
    const hop = num(i.hopMs) && i.hopMs > 0 ? i.hopMs : (web ? WEB_HOP_MS : DESKTOP_HOP_MS);
    const frameMs = num(i.frameMs) && i.frameMs > 0 ? i.frameMs : 1000 / 60;
    const items = [];
    if (web) {
      items.push({ key: 'contextBuffer', group: 'capture', ms: (num(i.baseLatency) || 0) * 1000, estimate: num(i.baseLatency) == null });
      if (num(i.trackLatency) != null) items.push({ key: 'trackLatency', group: 'capture', ms: i.trackLatency * 1000, estimate: false });
    } else {
      const bf = num(i.bufferFrames) && i.bufferFrames > 0 ? i.bufferFrames : DESKTOP_BUFFER_FRAMES;
      items.push({ key: 'deviceBuffer', group: 'capture', ms: bf / sr * 1000, estimate: false });
    }
    // Hann pencereli FFT'nin ağırlık merkezi pencerenin ortası: olay ortalama yarım pencere geç görünür
    items.push({ key: 'fftWindow', group: 'analysis', ms: fft / sr * 1000 / 2, estimate: false });
    // Kare aralığı: olay ortalama yarım aralık bekler
    items.push({ key: 'hop', group: 'analysis', ms: hop / 2, estimate: false });
    items.push({ key: 'smoothing', group: 'analysis', ms: smoothingDelayMs(i.smoothing, frameMs), estimate: false });
    // Çizim: bir sonraki kareye ortalama yarım kare + kare ekrana çıkana kadar bir kare
    items.push({ key: 'render', group: 'render', ms: frameMs * 1.5, estimate: true });
    const sum = (g) => items.filter((x) => !g || x.group === g).reduce((a, x) => a + x.ms, 0);
    return { items, capture: sum('capture'), analysis: sum('analysis'), render: sum('render'), total: sum() };
  }

  /* Çıkış aygıtının tarayıcıdaki karşılığı (AudioContext sinkId). Yakalama
     yardımcısı WASAPI/Pulse adını, tarayıcı kendi etiketini verir: aynı
     aygıt, biraz farklı yazılmış olabilir ("Default - " ön eki, parantez).
     Varsayılan aygıt '' (varsayılan çıkış). Dönen: deviceId, '' ya da null
     (eşleşmedi: tık yanlış aygıttan çıkardı, test başlamamalı). */
  function normLabel(x) {
    return String(x || '').toLowerCase().replace(/^(default|varsayılan|communications|iletişim)\s*[-–]\s*/, '').replace(/\s+/g, ' ').trim();
  }
  function matchSink(name, isDefault, outputs) {
    if (isDefault) return '';
    const want = normLabel(name);
    if (!want) return null;
    const list = (outputs || []).filter((d) => d && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const hit = list.find((d) => normLabel(d.label) === want)
      || list.find((d) => normLabel(d.label).includes(want) || want.includes(normLabel(d.label)) && normLabel(d.label).length > 3);
    return hit ? hit.deviceId : null;
  }

  /* Karenin tamamen sıfır olup olmadığı: tayf baytları 0 ve zaman baytları
     128 (sessizlik). Gerçek bir mikrofon en kötü ihtimalle dip gürültüsü
     verir; hepsi sıfırsa mikrofon kapalı ya da gizlilik ayarıyla engelli. */
  function isSilentFrame(freq, time) {
    if (!freq || !time) return false;
    for (let i = 0; i < freq.length; i++) if (freq[i] !== 0) return false;
    for (let i = 0; i < time.length; i++) if (time[i] !== 128) return false;
    return true;
  }
  // Kare listesinde (silent bayraklı) yeterince kare var ve neredeyse hepsi sessiz mi
  function isSilentInput(frames, minFrames) {
    const list = frames || [];
    const need = num(minFrames) != null ? minFrames : 10;
    if (list.length < need) return false;
    const silent = list.filter((f) => f && f.silent).length;
    return silent / list.length >= 0.98;
  }

  /* Mikrofon turunda giriş tarafı: hoparlör-mikrofon toplamından, aynı
     hoparlörün loopback ile ölçülen çıkış kısmı çıkarılır. Kalan giriş
     aygıtı + havadaki yol (yaklaşık 3 ms/m). Negatifse (ölçüm gürültüsü)
     güvenilir değil: null. */
  function estimateInputSide(micMs, loopMs) {
    if (num(micMs) == null || num(loopMs) == null) return null;
    const d = micMs - loopMs;
    return d >= 0 ? d : null;
  }

  /* Yalnız yazılım tahmini (ses çalmadan). RtAudio'nun bildirdiği akış
     gecikmesi ve tampon boyutundan; yakalama zaman damgası (QPC) audify'dan
     çıkmıyor, o yüzden ölçülmez, bildirimden hesaplanır. Mikrofon donanımı
     (ADC) ve sürücünün gizli tamponu İÇERMEZ: tahmin alt sınırdır.
       bufferFrames    yardımcının açtığı akışın gerçek tampon boyutu
       latencyFrames   RtAudio getStreamLatency (örnek)
       deliveryMs      ana süreç → panel kare iletim süresi (ölçülen ortanca)
     Tampon ve akış gecikmesi aynı tamponu anlatabilir: ikisinin BÜYÜĞÜ
     alınır, toplanmaz. */
  function softwareEstimate(i) {
    const o = i || {};
    const sr = num(o.sampleRate) && o.sampleRate > 0 ? o.sampleRate : 48000;
    const buf = num(o.bufferFrames) && o.bufferFrames > 0 ? o.bufferFrames : DESKTOP_BUFFER_FRAMES;
    const lat = num(o.latencyFrames) && o.latencyFrames > 0 ? o.latencyFrames : 0;
    const items = [
      { key: 'streamLatency', group: 'capture', ms: Math.max(buf, lat) / sr * 1000, estimate: lat === 0 },
      { key: 'fftWindow', group: 'analysis', ms: (num(o.fftSize) || FFT_SIZE) / sr * 1000 / 2, estimate: false },
      { key: 'hop', group: 'analysis', ms: (num(o.hopMs) || DESKTOP_HOP_MS) / 2, estimate: false },
    ];
    if (num(o.deliveryMs) != null) items.push({ key: 'delivery', group: 'analysis', ms: Math.max(0, o.deliveryMs), estimate: false });
    const total = items.reduce((a, x) => a + x.ms, 0);
    return { items, total, bufferFrames: buf, latencyFrames: lat, sampleRate: sr, timestamps: false };
  }

  function summarize(values) {
    const a = (values || []).filter((v) => num(v) != null).slice().sort((x, y) => x - y);
    if (!a.length) return { n: 0, min: null, median: null, max: null, mean: null };
    const mean = a.reduce((s, v) => s + v, 0) / a.length;
    return { n: a.length, min: a[0], median: median(a), max: a[a.length - 1], mean };
  }

  /* Kare süresi ortancası ve yenileme hızı (rAF zaman damgalarından). */
  function frameStats(stamps) {
    const d = [];
    for (let i = 1; i < (stamps || []).length; i++) {
      const v = stamps[i] - stamps[i - 1];
      if (v > 0 && v < 250) d.push(v);
    }
    const m = median(d);
    return { frameMs: m, hz: m ? 1000 / m : null, samples: d.length };
  }

  const fmt = (v) => (num(v) == null ? '–' : (Math.round(v * 10) / 10).toFixed(1) + ' ms');

  /* Hata bildirimi için düz metin. t: çeviri işlevi (yoksa olduğu gibi). */
  function formatReport(r, t) {
    const tr = typeof t === 'function' ? t : (s) => s;
    const lines = ['CaYaDev SoundVisualizer — ' + tr('Gecikme testi')];
    if (r.source) lines.push(tr('Kaynak') + ': ' + r.source + (r.mic ? ' (' + tr('mikrofon') + ')' : ''));
    if (r.platform) lines.push(tr('Platform') + ': ' + r.platform);
    if (r.sampleRate) lines.push(tr('Örnekleme hızı') + ': ' + r.sampleRate + ' Hz');
    if (r.frame && r.frame.hz) lines.push(tr('Yenileme hızı') + ': ' + Math.round(r.frame.hz) + ' Hz');
    if (r.breakdown) {
      lines.push('');
      for (const it of r.breakdown.items) lines.push('  ' + tr(LABELS[it.key] || it.key) + ': ' + fmt(it.ms) + (it.estimate ? ' (' + tr('tahmin') + ')' : ''));
      lines.push('  ' + tr('Toplam (döküm)') + ': ' + fmt(r.breakdown.total));
    }
    if (r.output != null) lines.push('  ' + tr('Çıkış gecikmesi (tık)') + ': ' + fmt(r.output));
    if (r.software) {
      lines.push('');
      lines.push(tr('Yalnız yazılım tahmini (ses çalmadan)') + ' — ' + tr('mikrofon donanımı (ADC) hariç'));
      for (const it of r.software.items) lines.push('  ' + tr(LABELS[it.key] || it.key) + ': ' + fmt(it.ms) + (it.estimate ? ' (' + tr('tahmin') + ')' : ''));
      lines.push('  ' + tr('Toplam (tahmin)') + ': ' + fmt(r.software.total));
      lines.push('  ' + tr('Tampon') + ': ' + r.software.bufferFrames + ' ' + tr('örnek') + (r.software.latencyFrames ? ', ' + tr('akış gecikmesi') + ' ' + r.software.latencyFrames + ' ' + tr('örnek') : ''));
      lines.push('  ' + tr('Yakalama zaman damgası alınamadı; süre bildirilen gecikme ve tampon boyutundan hesaplandı.'));
    }
    if (r.loop && r.loop.n) lines.push('  ' + tr('Hoparlör (loopback) ortanca') + ': ' + fmt(r.loop.median));
    if (r.inputEstimate != null) lines.push('  ' + tr('Giriş tarafı (tahmin)') + ': ' + fmt(r.inputEstimate));
    if (r.click) {
      lines.push('');
      const c = r.click;
      lines.push(tr('Tık testi') + ': ' + c.n + '/' + (r.tries || c.n) + ' ' + tr('algılandı'));
      if (c.n) lines.push('  min ' + fmt(c.min) + ' · ' + tr('ortanca') + ' ' + fmt(c.median) + ' · max ' + fmt(c.max));
      if (c.n && r.breakdown) lines.push('  ' + tr('Görüntüye kadar (tahmin)') + ': ' + fmt(c.median + r.breakdown.items.filter((x) => x.key === 'smoothing' || x.key === 'render').reduce((a, x) => a + x.ms, 0)));
      if (r.mic) lines.push('  ' + tr('Mikrofonla ölçüldü: hoparlörden mikrofona sesin yolu da içinde.'));
      if (r.mic && r.click && r.click.n) lines.push('  ' + tr('Hoparlör → mikrofon toplamı') + ': ' + fmt(r.click.median));
    }
    return lines.join('\n');
  }

  // Döküm satırlarının Türkçe etiketleri (panel ve rapor ortak; çeviri i18n.js)
  const LABELS = {
    deviceBuffer: 'Aygıt tamponu',
    contextBuffer: 'Ses bağlamı tamponu',
    trackLatency: 'Akış gecikmesi',
    fftWindow: 'FFT penceresi',
    hop: 'Kare aralığı',
    smoothing: 'Yumuşatma',
    render: 'Çizim ve ekran',
    streamLatency: 'Akış gecikmesi (RtAudio)',
    delivery: 'Kare iletimi (ana süreç → panel)',
  };

  const api = {
    DESKTOP_BUFFER_FRAMES, DESKTOP_HOP_MS, WEB_HOP_MS, FFT_SIZE, BYTES_PER_DB, LABELS,
    makeClick, bandEnergy, median, onsetThreshold, detectOnset, outputTime,
    smoothingDelayMs, breakdown, summarize, frameStats, formatReport,
    matchSink, isSilentFrame, isSilentInput, estimateInputSide, softwareEstimate,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined' && window) window.SVLatencyProbe = api;
})();
