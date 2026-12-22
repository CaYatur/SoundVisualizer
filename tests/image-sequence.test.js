'use strict';
// Kare dizisi içe aktarma (#418)
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { EventEmitter } = require('events');
const S = require('../src/main/image-sequence.js');

test('dizi: aynı ön ek ve uzantı, sayıya göre sıralı; boşluklar sayılır', () => {
  const dir = path.join('x', 'kareler');
  const list = ['a_10.png', 'a_2.png', 'A_1.PNG', 'a_3.jpg', 'b_4.png', 'a_11.png', 'not.txt'];
  const s = S.scan(path.join(dir, 'a_2.png'), () => list);
  assert.deepStrictEqual(s.files.map((f) => path.basename(f)), ['A_1.PNG', 'a_2.png', 'a_10.png', 'a_11.png']);
  assert.deepStrictEqual([s.gaps, s.name, s.codec], [7, 'a', 'png']);
  assert.strictEqual(S.scan(path.join(dir, '0001.jpg'), () => ['0001.jpg', '0002.jpg']).name, 'kareler');
  assert.strictEqual(S.scan(path.join(dir, 'kapak.png'), () => list), null);
  assert.strictEqual(S.scan(path.join(dir, 'a1.exr'), () => list), null);
});

test('komut: PNG saydamlığı korunur, JPEG saydamsız; kare hızı sınırlı', () => {
  assert.ok(S.buildArgs('png', 24, 'o.webm').includes('yuva420p'));
  assert.ok(S.buildArgs('mjpeg', 24, 'o.webm').includes('yuv420p'));
  assert.deepStrictEqual([S.cleanFps(0), S.cleanFps('24'), S.cleanFps(999), S.cleanFps(NaN)], [30, 24, 30, 30]);
});

function fakeSpawn(code, onWrite) {
  return () => {
    const c = new EventEmitter();
    c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.stdin = new EventEmitter();
    c.stdin.write = () => { if (onWrite) onWrite(c); return true; };
    c.stdin.end = () => { c.stdout.emit('data', 'frame=2\n'); setImmediate(() => c.emit('close', code)); };
    c.kill = () => c.emit('close', null);
    return c;
  };
}
const seq = { files: [__filename, path.join(__dirname, 'yok.png'), __filename], codec: 'png', gaps: 0, name: 'k' };

test('üretim: okunamayan kare atlanır, ilerleme bildirilir', async () => {
  let writes = 0; const seen = [];
  const r = await S.build({ spawn: fakeSpawn(0, () => { writes++; }), ffmpeg: 'f', seq, fps: 25, out: 'o', onProgress: (p) => seen.push(p) }).promise;
  assert.strictEqual(writes, 2);
  assert.deepStrictEqual([r.fps, seen.length], [25, 1]);
});

test('üretim: hata, iptal ve tek kare ayrı kodlarla biter', async () => {
  await assert.rejects(S.build({ spawn: fakeSpawn(1), ffmpeg: 'f', seq, out: 'o' }).promise, { code: 'failed' });
  const j = S.build({ spawn: fakeSpawn(0, () => j.cancel()), ffmpeg: 'f', seq, out: 'o' });
  await assert.rejects(j.promise, { code: 'cancelled' });
  await assert.rejects(S.build({ spawn: fakeSpawn(0), ffmpeg: 'f', seq: { files: ['a'], codec: 'png' }, out: 'o' }).promise, { code: 'too-few' });
});
