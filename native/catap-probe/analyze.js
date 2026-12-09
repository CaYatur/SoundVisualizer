'use strict';
// catap-probe çıktısını (araya serpiştirilmiş float32 stereo) çözümler:
// toplam kare, beklenen kareye oranı, 440 ve 1000 Hz seviyeleri.
// Kullanım: node analyze.js <ham dosya> <hız> <saniye> <etiket>
const fs = require('fs');
const [file, rateArg, secArg, label] = process.argv.slice(2);
const rate = Number(rateArg) || 48000;
const buf = fs.readFileSync(file);
const n = Math.floor(buf.length / 8);
const mono = new Float32Array(n);
for (let i = 0; i < n; i++) mono[i] = (buf.readFloatLE(i * 8) + buf.readFloatLE(i * 8 + 4)) / 2;
function goertzel(x, f) {
  const k = 2 * Math.cos(2 * Math.PI * f / rate);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < x.length; i++) { const s = x[i] + k * s1 - s2; s2 = s1; s1 = s; }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)) / Math.max(1, x.length);
}
// Son 1 saniyeyi değil, ortadaki bölümü ölç (başlangıç ve bitiş geçişleri dışarıda)
const mid = mono.subarray(Math.floor(n * 0.2), Math.floor(n * 0.9));
const a440 = goertzel(mid, 440), a1000 = goertzel(mid, 1000);
const db = (x) => (20 * Math.log10(Math.max(x, 1e-12))).toFixed(1);
let peak = 0;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mono[i]));
const expected = rate * Number(secArg);
console.log(`RESULT ${label}: frames=${n} (${(100 * n / expected).toFixed(0)}% of ${expected}) peak=${peak.toFixed(4)} 440=${db(a440)} dB 1000=${db(a1000)} dB diff440-1000=${(Number(db(a440)) - Number(db(a1000))).toFixed(1)} dB`);
