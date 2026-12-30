/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SES KARESİNİN İKİLİ BİÇİMİ — yakalama yardımcısı ile ana süreç arasında.

   Yardımcı (loopback-helper.js) ayrı bir süreçte çalışıp kareleri stdout'a
   yazıyor, ana süreç (native-audio.js) okuyor. İkisi sabitleri ve yerleşimi
   buradan alıyor: biri değişip öbürü değişmeseydi kareler sessizce kayardı.

   Yerleşim (7174 bayt):
     0..1     işaret 0xAA 0x55
     2..5     örnekleme hızı, UInt32LE
     6        tayf baytları: 1024, dB ölçekli, 0..255
     1030     MONO zaman baytları: 2048, 128 merkezli, sol ve sağın ortalaması
     3078     SOL kanal: 2048
     5126     SAĞ kanal: 2048

   İKİ KANAL NEDEN (#566). Yardımcı işletim sisteminin verdiği iki kanalı
   halka tampona yazmadan ÖNCE ortalıyordu; ikinci kanalı atan bizdik.
   analysis.js stereo genişliğini ve korelasyonu hesaplayabiliyor ama hiç
   beslenmiyordu, gonyometre her şarkıda dikey bir çizgi çiziyordu.

   Mono dizi AYNEN kalıyor ve eskisi gibi hesaplanıyor: bugün onu okuyan her
   şey (bantlar, tayf, MilkDrop, dışa aktarım) aynı sayıları görüyor. İki
   kanal onun yanına ekleniyor. */

const spectrumLib = require('../shared/audio-spectrum.js');

const FFT_SIZE = spectrumLib.FFT_SIZE; // 2048
const BINS = spectrumLib.BINS; // 1024
const MARKER0 = 0xaa;
const MARKER1 = 0x55;
const OFFSET = Object.freeze({
  sampleRate: 2,
  freq: 6,
  time: 6 + BINS,
  left: 6 + BINS + FFT_SIZE,
  right: 6 + BINS + 2 * FFT_SIZE,
});
const FRAME_BYTES = 6 + BINS + 3 * FFT_SIZE;

/* Kaynak halka tamponları ortak modülde (src/shared/audio-spectrum.js, #1054):
   Android sayfası kareyi aynı halkayla kuruyor. */
const SourceRings = spectrumLib.SourceRings;

/* Kaynakların hızı farklıysa (44,1 kHz kulaklık + 48 kHz mikrofon) halkalardaki aynı sıra aynı
   zamana ve tayfta aynı frekansa denk gelmiyordu. Karışımın hızına doğrusal ara değerle
   çevrilir; parça sınırında önceki örnek saklanır. Hız aynıysa null: çağıran çevirmez. */
function createResampler(from, to, nCh) {
  if (!(from > 0) || !(to > 0) || from === to) return null;
  const ch = Math.max(1, nCh | 0);
  const step = from / to;
  const last = new Float32Array(ch);
  let pos = 1; // 0: önceki parçanın son örneği, 1: bu parçanın ilki
  return (f) => {
    const n = (f.length / ch) | 0;
    if (!n) return new Float32Array(0);
    const count = Math.max(0, Math.floor((n - pos) / step) + 1);
    const out = new Float32Array(count * ch);
    for (let i = 0; i < count; i++) {
      const p = pos + i * step;
      const k = Math.floor(p);
      const t = p - k;
      for (let c = 0; c < ch; c++) {
        const a = k > 0 ? f[(k - 1) * ch + c] : last[c];
        const b = k < n ? f[k * ch + c] : a;
        out[i * ch + c] = a + (b - a) * t;
      }
    }
    pos += count * step - n;
    for (let c = 0; c < ch; c++) last[c] = f[(n - 1) * ch + c];
    return out;
  };
}

/* Kaynakları karıştırır. Normalleştirme KARIŞTIRILAN kaynak sayısına göre
   (1/√n) ve bir kez hesaplanıyor; toplama sırası kaynak sırası — eski
   yoldaki mono karışımın birebir aynısı. */
function mixSources(out, sources, norm) {
  const count = sources.length;
  const k = typeof norm === 'number' ? norm : 1 / Math.sqrt(Math.max(1, count));
  const M = out.mono, L = out.left, R = out.right;
  for (let i = 0; i < FFT_SIZE; i++) {
    let m = 0, l = 0, r = 0;
    for (let s = 0; s < count; s++) {
      const src = sources[s];
      m += src.mono[i];
      l += src.left[i];
      r += src.right[i];
    }
    M[i] = m * k;
    L[i] = l * k;
    R[i] = r * k;
  }
}

/* -1..1 örnekleri 128 merkezli baytlara yazar. Kırpma ve yuvarlama eski
   yolunki: NaN olduğu gibi geçer ve 0 baytına düşer. */
function writeTime(buf, offset, ring) {
  // Hesap dışa aktarım ve Android ile ortak (#1054)
  spectrumLib.timeBytes(ring, buf, offset);
}

/* Bir karenin baytlarından okuyucuya giden nesne. Her dizi KOPYA: kaynak
   tampon bir sonraki kare için yeniden kullanılıyor. */
function parseFrame(frame) {
  const part = (at, n) => Uint8Array.prototype.slice.call(frame, at, at + n);
  return {
    sampleRate: frame.readUInt32LE(OFFSET.sampleRate),
    freq: part(OFFSET.freq, BINS),
    time: part(OFFSET.time, FFT_SIZE),
    left: part(OFFSET.left, FFT_SIZE),
    right: part(OFFSET.right, FFT_SIZE),
  };
}

/* `parseFrame`ın tersi: okuyucuya giden nesneden ikili kare. Ses köprüsü
   (#813) kareyi ağa bu baytlarla koyuyor; alıcı aynı `parseFrame` ile
   açıyor. Eksik ya da kısa dizi sıfırla doldurulur (128 = sessiz zaman). */
function encodeFrame(f) {
  const buf = Buffer.alloc(FRAME_BYTES);
  buf[0] = MARKER0;
  buf[1] = MARKER1;
  buf.writeUInt32LE((f && f.sampleRate) >>> 0, OFFSET.sampleRate);
  const put = (src, at, n, fill) => {
    if (fill) buf.fill(fill, at, at + n);
    if (src && src.length) buf.set(src.length > n ? src.subarray(0, n) : src, at);
  };
  put(f && f.freq, OFFSET.freq, BINS, 0);
  put(f && f.time, OFFSET.time, FFT_SIZE, 128);
  put(f && (f.left || f.time), OFFSET.left, FFT_SIZE, 128);
  put(f && (f.right || f.time), OFFSET.right, FFT_SIZE, 128);
  return buf;
}

/* DİNLENEBİLİR SES (#813, ses köprüsü). Yardımcı istenirse analiz
   karelerinin arasına ham PCM paketleri de yazar; aynı boru, ayrı işaret:
     [0xAA][0x56][u32 LE örnekleme hızı][u8 kanal][u16 LE örnek sayısı][s16 LE]
   Ayrı bir boru (fd 3) Windows'ta da çalışırdı ama tek boru sırayı korur ve
   yardımcının geri basıncı (backpressure) ikisi için aynı. */
const PCM_MARKER1 = 0x56;
const PCM_HEAD = 2 + 4 + 1 + 2;
const PCM_MAX_SAMPLES = 8192;

// float32 araya serpiştirilmiş (1 ya da 2+ kanal) -> s16 LE stereo
function floatToS16Stereo(f, nCh) {
  const ch = Math.max(1, nCh | 0);
  const n = Math.min((f.length / ch) | 0, PCM_MAX_SAMPLES);
  const out = Buffer.allocUnsafe(n * 4);
  for (let i = 0; i < n; i++) {
    let l = f[i * ch];
    let r = ch > 1 ? f[i * ch + 1] : l;
    l = l > 1 ? 1 : l < -1 ? -1 : (l || 0);
    r = r > 1 ? 1 : r < -1 ? -1 : (r || 0);
    out.writeInt16LE(Math.round(l * 32767), i * 4);
    out.writeInt16LE(Math.round(r * 32767), i * 4 + 2);
  }
  return out;
}
// float32 LE stereo bayt dizisi (uygulama yakalaması) -> s16 LE stereo
function stereoLEToS16(buf, frames) {
  const n = Math.min(frames, PCM_MAX_SAMPLES);
  const out = Buffer.allocUnsafe(n * 4);
  for (let i = 0; i < n * 2; i++) {
    let v = buf.readFloatLE(i * 4);
    v = v > 1 ? 1 : v < -1 ? -1 : (v || 0);
    out.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  return out;
}
function encodePcm(sampleRate, s16stereo) {
  const samples = (s16stereo.length / 4) | 0;
  const buf = Buffer.allocUnsafe(PCM_HEAD + samples * 4);
  buf[0] = MARKER0;
  buf[1] = PCM_MARKER1;
  buf.writeUInt32LE(sampleRate >>> 0, 2);
  buf[6] = 2;
  buf.writeUInt16LE(samples, 7);
  s16stereo.copy(buf, PCM_HEAD, 0, samples * 4);
  return buf;
}

/* Yardımcının akışından kareleri ve PCM paketlerini ayıklar; artan baytları
   döndürür. Hiza kayarsa iki işaretten birini arar. */
function splitHelperStream(acc, onFrame, onPcm) {
  let a = acc;
  for (;;) {
    if (a.length < 2) return a;
    if (a[0] !== MARKER0 || (a[1] !== MARKER1 && a[1] !== PCM_MARKER1)) {
      let k = 1;
      while (k < a.length - 1 && !(a[k] === MARKER0 && (a[k + 1] === MARKER1 || a[k + 1] === PCM_MARKER1))) k++;
      a = a.subarray(k);
      continue;
    }
    if (a[1] === MARKER1) {
      if (a.length < FRAME_BYTES) return a;
      const frame = parseFrame(a.subarray(0, FRAME_BYTES));
      a = a.subarray(FRAME_BYTES);
      if (onFrame) onFrame(frame);
      continue;
    }
    if (a.length < PCM_HEAD) return a;
    const samples = a.readUInt16LE(7);
    const ch = a[6];
    if (ch !== 2 || samples > PCM_MAX_SAMPLES) { a = a.subarray(1); continue; }
    const len = PCM_HEAD + samples * 4;
    if (a.length < len) return a;
    const sr = a.readUInt32LE(2);
    const data = Buffer.from(a.subarray(PCM_HEAD, len));
    a = a.subarray(len);
    if (onPcm && samples) onPcm(data, sr, 2);
  }
}

module.exports = {
  FFT_SIZE, BINS, MARKER0, MARKER1, OFFSET, FRAME_BYTES,
  SourceRings, createResampler, mixSources, writeTime, parseFrame, encodeFrame,
  PCM_MARKER1, PCM_HEAD, PCM_MAX_SAMPLES, floatToS16Stereo, stereoLEToS16, encodePcm, splitHelperStream,
};
