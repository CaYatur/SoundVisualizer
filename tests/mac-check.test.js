'use strict';
/* Gerçek Mac sınamasının (scripts/mac-check.js) ölçüm hesapları. Betiğin
   kendisi yalnız macOS'ta koşar; buradaki işlevler saf ve her yerde sınanır. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../scripts/mac-check.js');

const SR = 48000;
function tone(freqs, secs, amp = 0.25) {
  const n = Math.round(SR * secs);
  const buf = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (const f of freqs) v += amp * Math.sin((2 * Math.PI * f * i) / SR);
    buf.writeFloatLE(v, i * 8);
    buf.writeFloatLE(v, i * 8 + 4);
  }
  return buf;
}

test('toMono: parçalar örnek ortasında bölünse de doğru birleşir', () => {
  const b = tone([440], 0.1);
  const parts = [b.subarray(0, 13), b.subarray(13, 4001), b.subarray(4001)];
  const m = M.toMono(parts);
  assert.strictEqual(m.frames, 4800);
  assert.strictEqual(m.remainder, 0);
  assert.strictEqual(m.bad, 0);
  assert.ok(Math.abs(m.mono[100] - 0.25 * Math.sin((2 * Math.PI * 440 * 100) / SR)) < 1e-6);
});

test('toMono: yarım örnek ve geçersiz değer sayılır', () => {
  const b = Buffer.concat([tone([440], 0.01), Buffer.alloc(8), Buffer.from([1, 2, 3])]);
  b.writeFloatLE(NaN, b.length - 11);
  const m = M.toMono([b]);
  assert.strictEqual(m.remainder, 3);
  assert.strictEqual(m.bad, 1);
});

test('goertzel: 0.25 genlikli sinüsün gücü ~ (A/2)^2, başka frekansta ~0', () => {
  const m = M.toMono([tone([440], 1)]).mono;
  const p = M.goertzel(m, 440);
  assert.ok(Math.abs(p - 0.015625) < 0.001, String(p));
  assert.ok(M.goertzel(m, 1000) < 1e-6);
});

test('toneVerdict: iki tonun hangisinin baskın olduğunu dB farkıyla söyler', () => {
  const only440 = M.toMono([tone([440], 1)]).mono;
  const both = M.toMono([tone([440, 1000], 1)]).mono;
  const only1000 = M.toMono([tone([1000], 1)]).mono;
  assert.ok(M.toneVerdict(only440, 440, 1000).diffDb > 30);
  assert.ok(Math.abs(M.toneVerdict(both, 440, 1000).diffDb) < 1);
  assert.ok(M.toneVerdict(only1000, 440, 1000).diffDb < -30);
  assert.ok(M.toneVerdict(new Float32Array(48000), 440, 1000).level === 0);
});

test('firstHeard: tonun ilk geldiği parçanın saatini verir', () => {
  const chunks = [
    { t: 1000, data: Buffer.alloc(4800 * 8) },
    { t: 1100, data: Buffer.alloc(4800 * 8) },
    { t: 1200, data: tone([440], 0.1) },
    { t: 1300, data: tone([440], 0.1) },
  ];
  assert.strictEqual(M.firstHeard(chunks, 440), 1200);
  assert.strictEqual(M.firstHeard(chunks.slice(0, 2), 440), null);
});

test('redact: ev klasörü ~ olur, kullanıcı adı gizlenir', () => {
  const s = M.redact('/Users/ayse/SoundVisualizer-check/x ayse', '/Users/ayse', 'ayse');
  assert.strictEqual(s, '~/SoundVisualizer-check/x <user>');
  assert.strictEqual(M.redact(null, '/Users/x', 'x'), '');
});

test('parseArgs: bayraklar', () => {
  assert.deepStrictEqual(M.parseArgs([]), { skipTests: false, skipApp: false, skipSmoke: false, ci: false });
  assert.deepStrictEqual(M.parseArgs(['--skip-tests', '--ci']), { skipTests: true, skipApp: false, skipSmoke: false, ci: true });
});

test('tek satırlık betik: macOS dışı durur, Node 22 sağlaması doğrulanır, bash 3.2 boş argümanı', () => {
  const sh = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'mac-check.sh'), 'utf8');
  assert.match(sh, /uname\)" != "Darwin"/);
  assert.match(sh, /shasum -a 256/);
  assert.match(sh, /\$\{@\+"\$@"\}/);
  assert.match(sh, /raw\.githubusercontent\.com\/CaYatur\/SoundVisualizer\/main\/scripts\/mac-check\.sh \| bash/);
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  assert.strictEqual(pkg.scripts['check:mac'], 'node scripts/mac-check.js');
});
