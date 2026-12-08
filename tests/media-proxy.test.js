'use strict';
/* SARMA KOPYASI (#1174; src/main/media-proxy.js). Seyrek anahtar kareli 4K dosyada sarma 180–400 ms
   sürüyordu (docs/BENCHMARKS.md). Kullanıcı isterse aynı çözünürlükte, her saniye anahtar kareli
   kopya yapılır; canlı oynatma onu, dışa aktarma özgün dosyayı okur. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const MP = require('../src/main/media-proxy.js');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

const HEADER = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'a.mp4':
  Duration: 00:01:23.45, start: 0.000000, bitrate: 40000 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 3840x2160 [SAR 1:1 DAR 16:9], 39000 kb/s, 29.97 fps, 29.97 tbr, 30k tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo, fltp, 192 kb/s (default)
[Parsed_showinfo_0 @ 000] n:   0 pts:      0 pts_time:0       duration:1001
[Parsed_showinfo_0 @ 000] n:   1 pts:  250250 pts_time:8.34167 duration:1001
[Parsed_showinfo_0 @ 000] n:   2 pts:  500500 pts_time:16.6833 duration:1001`;

test('ayrıştırma: süre, çözünürlük, kare hızı ve anahtar kare aralığı', () => {
  const h = MP.parseHeader(HEADER);
  assert.deepStrictEqual(h, { duration: 83.45, width: 3840, height: 2160, fps: 29.97 });
  const kf = MP.keyframeTimes(HEADER);
  assert.deepStrictEqual(kf, [0, 8.34167, 16.6833]);
  // İlk 60 sn: son anahtar kareden 60'a kadar olan boşluk da sayılır
  assert.strictEqual(MP.gopOf(kf, h.duration), 43.32);
  assert.strictEqual(MP.gopOf([0, 1, 2, 3], 3.5), 1);
  assert.strictEqual(MP.gopOf([], 5), 5);
  assert.strictEqual(MP.suggest({ height: 2160, gop: 8.3 }), true);
  assert.strictEqual(MP.suggest({ height: 2160, gop: 1 }), false, 'kısa aralık: gerek yok');
  assert.strictEqual(MP.suggest({ height: 1080, gop: 8 }), false, 'düşük çözünürlük: öneri yok');
});

test('üretim komutu: aynı çözünürlük, saniyede bir anahtar kare, ilerleme borudan', () => {
  const a = MP.buildArgs('in.mp4', 'out.part.mp4');
  assert.ok(a.indexOf('-vf') < 0, 'ölçekleme yok: çözünürlük aynı');
  assert.strictEqual(a[a.indexOf('-force_key_frames') + 1], 'expr:gte(t,n_forced*1)');
  assert.strictEqual(a[a.indexOf('-sc_threshold') + 1], '0');
  assert.strictEqual(a[a.indexOf('-crf') + 1], '18');
  assert.strictEqual(a[a.indexOf('-progress') + 1], 'pipe:1');
  assert.deepStrictEqual(a.slice(a.indexOf('-map'), a.indexOf('-map') + 4), ['-map', '0:v:0', '-map', '0:a:0?']);
  assert.strictEqual(a[a.length - 1], 'out.part.mp4');
  assert.strictEqual(MP.progressOf('frame=10\nout_time_us=5000000\nprogress=continue\n', 10), 0.5);
  assert.strictEqual(MP.progressOf('out_time_us=1\n', 0), null);
});

// Sahte ffmpeg: analizde başlık yazar, üretimde son argümana dosya yazar ve ilerleme verir
function fakeSpawn(opts) {
  const o = opts || {};
  const calls = [];
  const spawn = (bin, args) => {
    const ch = new EventEmitter();
    ch.stdout = new EventEmitter();
    ch.stderr = new EventEmitter();
    ch.kill = () => { ch.killed = true; setImmediate(() => ch.emit('close', 255)); };
    calls.push(args);
    setImmediate(() => {
      if (args.indexOf('showinfo') >= 0) { ch.stderr.emit('data', Buffer.from(HEADER)); ch.emit('close', 0); return; }
      if (o.hang) { ch.stdout.emit('data', Buffer.from('out_time_us=10000000\n')); return; }
      ch.stdout.emit('data', Buffer.from('out_time_us=41000000\n'));
      fs.writeFileSync(args[args.length - 1], 'proxy');
      ch.emit('close', o.fail ? 1 : 0);
    });
    return ch;
  };
  return { spawn, calls };
}

test('kopya: .part ile yazılır, bitince hazır; dosya değişince eski kopya kullanılmaz', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svproxy-'));
  const src = path.join(dir, 'clip.mp4');
  fs.writeFileSync(src, 'video-bytes');
  const events = [];
  const f = fakeSpawn();
  const api = MP.createMediaProxy({ dir: path.join(dir, 'px'), ffmpeg: 'ffmpeg', spawn: f.spawn, onEvent: (e) => events.push(e.state + ':' + (e.progress == null ? '' : Math.round(e.progress * 100))) });
  assert.strictEqual(api.status(src).state, 'none');
  assert.strictEqual(api.ready(src), null);
  const info = await api.analyze(src);
  assert.strictEqual(info.suggest, true);
  const r = await api.build(src);
  assert.strictEqual(r.state, 'ready');
  assert.ok(fs.existsSync(r.path) && !fs.existsSync(r.path.replace(/\.mp4$/, '.part.mp4')));
  assert.strictEqual(api.ready(src), r.path);
  assert.strictEqual(api.status(src).state, 'ready');
  assert.deepStrictEqual(events, ['building:0', 'building:49', 'ready:100']);
  const prodArgs = f.calls.find((a) => a.indexOf('-force_key_frames') >= 0);
  assert.ok(prodArgs[prodArgs.length - 1].endsWith('.part.mp4'), 'yarım kopya .part');
  assert.strictEqual(fs.readFileSync(src, 'utf8'), 'video-bytes', 'özgün dosyaya dokunulmaz');
  // Dosya değişti (boyut): eski kopya artık bu dosyanın değil
  fs.writeFileSync(src, 'video-bytes-changed');
  assert.strictEqual(api.ready(src), null);
  assert.deepStrictEqual(api.usage().count, 1);
  assert.strictEqual(api.clear(), 1);
  assert.strictEqual(api.usage().count, 0);
});

test('kopya: aynı anda tek iş; iptal ve hata yarım dosya bırakmaz', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svproxy-'));
  const src = path.join(dir, 'a.mp4');
  fs.writeFileSync(src, 'x');
  const hang = fakeSpawn({ hang: true });
  const api = MP.createMediaProxy({ dir: path.join(dir, 'px'), ffmpeg: 'ffmpeg', spawn: hang.spawn });
  const p = api.build(src);
  await new Promise((r) => setTimeout(r, 30));
  assert.strictEqual(api.status(src).state, 'building');
  await assert.rejects(api.build(src), { code: 'busy' });
  assert.strictEqual(api.cancel(), true);
  assert.deepStrictEqual(await p, { state: 'cancelled' });
  assert.strictEqual(fs.readdirSync(path.join(dir, 'px')).length, 0);
  const bad = MP.createMediaProxy({ dir: path.join(dir, 'px2'), ffmpeg: 'ffmpeg', spawn: fakeSpawn({ fail: true }).spawn });
  await assert.rejects(bad.build(src), { code: 'ffmpeg' });
  assert.strictEqual(fs.readdirSync(path.join(dir, 'px2')).length, 0);
  await assert.rejects(api.build(path.join(dir, 'yok.mp4')), { code: 'no-file' });
});

test('bağlantılar: medya sunucusu kopyayı canlıya verir, dışa aktarmaya vermez; panel bölümü', () => {
  const main = read('src/main/main.js');
  // Kopya yalnız ?p=<anahtar> adresiyle ve anahtar dosyanın şimdiki hâline uyuyorsa; özgün adres özgün
  assert.match(main, /const proxy = pk && !inExport && mediaProxyApi\(\)\.keyOf\(raw\) === pk \? mediaProxyApi\(\)\.ready\(raw\) : null;\n\s+return serveMediaFile\(proxy \|\| raw, request\.headers\.get\('range'\)\);/);
  // Eşlem ayardaki adresten; ayar değişince ve kopya hazır/silinince yayınlanır
  assert.match(main, /for \(const s of linkMediaLib\.videoRefs\(currentConfig \|\| \{\}\)\) \{/);
  assert.match(main, /sendToVisualizers\('media-proxies', map\);/);
  assert.match(main, /noteLyricsFile\(config\);\n\s+scheduleProxyMap\(\);/);
  // Çizici: adrese p eklenir (yalnız uygulama penceresinde), kaynak anahtarında da var
  const media = read('src/visualizer/modes/media.js');
  assert.match(media, /const px = !this\.offline && !http \? proxyKeyOf\(file\) : '';\n\s+return px && \/\^sv-media:\/\.test\(url\) \? url \+ \(url\.indexOf\('\?'\) >= 0 \? '&' : '\?'\) \+ 'p=' \+ px : url;/);
  // dev/android'de anahtarın sonunda telefonun "Yeniden Dene" damgası (cfg.retry) da var
  assert.match(media, /cfg\.loop \? 1 : 0, px(, cfg\.retry \|\| '')?\]\.join\('\|'\);/);
  // Panelden gelen adres yalnız ayardaki ya da kitaplıktaki dosya için
  assert.match(main, /if \(!isConfiguredMedia\(currentConfig, raw, mediaUrl\) && !mediaLibrary\.ownsPath\(mediaLibDir\(\), raw\)\) throw/);
  for (const ch of ['status', 'analyze', 'build', 'cancel', 'remove', 'usage', 'clear']) assert.match(main, new RegExp("ipcMain\\.handle\\('media-proxy:" + ch + "'"));
  assert.match(read('src/admin/timeline-panel.js'), /window\.SVMediaProxyUI\.block\(c\.ref\)/);
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('media-proxy-ui.js') > 0 && html.indexOf('media-proxy-ui.js') < html.indexOf('timeline-panel.js'));
});

// Gerçek ffmpeg (kuruluysa): 4 sn, tek anahtar kareli küçük dosya → kopyada saniyede bir anahtar kare
let ffmpegBin = null;
try { ffmpegBin = require('ffmpeg-static'); if (!ffmpegBin || !fs.existsSync(ffmpegBin)) ffmpegBin = null; } catch { ffmpegBin = null; }
test('gerçek ffmpeg: kopyanın anahtar kare aralığı 1 sn', { skip: !ffmpegBin && 'ffmpeg-static kurulu değil' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svproxy-real-'));
  const src = path.join(dir, 'long-gop.mp4');
  const { spawnSync } = require('child_process');
  const mk = spawnSync(ffmpegBin, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=30:duration=4', '-c:v', 'libx264', '-g', '300', '-pix_fmt', 'yuv420p', src], { windowsHide: true });
  assert.strictEqual(mk.status, 0, String(mk.stderr));
  const api = MP.createMediaProxy({ dir: path.join(dir, 'px'), ffmpeg: ffmpegBin });
  const before = await api.analyze(src);
  assert.ok(before.gop >= 3.9, 'kaynakta tek anahtar kare: ' + before.gop);
  const r = await api.build(src);
  assert.strictEqual(r.state, 'ready');
  const after = MP.createMediaProxy({ dir: path.join(dir, 'px-b'), ffmpeg: ffmpegBin });
  const info = await after.analyze(r.path);
  assert.strictEqual(info.width, 320);
  assert.strictEqual(info.height, 180);
  assert.ok(info.gop <= 1.05, 'kopyada aralık ' + info.gop);
});

test('çizici: açık katmanlar eşlem değişince yeni adresle yeniden kurulur; kapanan kayıttan çıkar', () => {
  const media = read('src/visualizer/modes/media.js');
  assert.match(media, /constructor\(\) \{\n\s+liveLayers\.add\(this\);/);
  assert.match(media, /dispose\(\) \{\n\s+liveLayers\.delete\(this\);/);
  assert.match(media, /if \(\(L\._px \|\| ''\) === proxyKeyOf\(m\.file\)\) continue;\n\s+L\.key = null;/);
  assert.match(media, /const take = \(m\) => \{ window\.SVMediaProxies = m && typeof m === 'object' \? m : \{\}; proxiesChanged\(\); \};/);
  // Anahtar yalnız 24 onaltılık hane (eşlemden gelen başka bir şey adrese eklenmez)
  assert.match(media, /return typeof k === 'string' && \/\^\[0-9a-f\]\{24\}\$\/\.test\(k\) \? k : '';/);
});
