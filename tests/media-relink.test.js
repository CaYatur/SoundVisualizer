'use strict';
/* EKSİK MEDYA, YENİDEN BAĞLAMA VE TOPLAMA (#1178): çizelge ve yazı tipi
 * başvuruları, toplu değiştirme ve geri alma, ad eşleştirme, klasör tarama,
 * kopyalama (çakışan ad, üzerine yazmama, iptal), panel ve IPC bağlantıları. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('../src/shared/preshow-refs.js');
const MC = require('../src/main/media-collect.js');
const mediaUrl = require('../src/shared/media-url.js');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sv-relink-'));

const VID = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'eski', 'klip.mp4'));
const AUD = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'eski', 'parca.wav'));
function show() {
  return {
    media: { source: 'file', file: VID, enabled: true },
    text: { content: 'Merhaba', fontId: 'fnt_a' },
    layers: [
      { kind: 'media', name: 'Arka plan', settings: { media: { source: 'file', file: VID } } },
      { kind: 'text', name: 'Başlık', settings: { text: { fontId: 'fnt_b' } } },
    ],
    scenes: [],
    timeline: {
      id: 'tl1', name: 'Gösteri',
      tracks: [
        { id: 't1', name: 'V1', kind: 'scene', clips: [
          { id: 'c1', type: 'video', ref: VID, start: 12 },
          { id: 'c2', type: 'scene', start: 30, local: { data: { media: { source: 'file', file: VID }, layers: [{ kind: 'media', settings: { media: { source: 'file', file: VID } } }] } } },
        ] },
        { id: 'a', name: 'Otomasyon', kind: 'automation', clips: [{ id: 'x', type: 'video', ref: 'yok-sayılır' }] },
      ],
      audioTracks: [{ id: 'au1', name: 'Müzik', clips: [{ id: 'm1', src: AUD, start: 4 }] }],
      bank: [
        { id: 'tl1', name: 'Gösteri (kayıt)', tracks: [], audioTracks: [] },
        { id: 'tl2', name: 'Yedek', tracks: [], audioTracks: [{ id: 'au', name: 'Ses', clips: [{ id: 'm2', src: mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'eski', 'yedek.mp3')), start: 0 }] }] },
      ],
    },
  };
}

test('çizelge başvuruları: video klibi, ses klibi, klip kopyası ve bankadaki çizelge; otomasyon izi atlanır', () => {
  const refs = R.collect(show(), { all: true });
  const vid = refs.find((r) => r.kind === 'media' && r.id === VID);
  assert.ok(vid, 'video başvurusu');
  const fields = vid.where.map((w) => w.field);
  assert.ok(fields.includes('timeline.video'));
  const tw = vid.where.find((w) => w.field === 'timeline.video');
  assert.deepStrictEqual(tw.timeline, { id: 'tl1', name: 'Gösteri', active: true });
  assert.deepStrictEqual(tw.clip, { id: 'c1', start: 12, track: 'V1' });
  assert.ok(vid.where.some((w) => w.clip && w.clip.id === 'c2'), 'klip kopyasının içindeki video');
  const aud = refs.find((r) => r.kind === 'audio' && r.id === AUD);
  assert.ok(aud && aud.where[0].field === 'timeline.audio' && aud.where[0].clip.track === 'Müzik');
  const bankAud = refs.find((r) => r.kind === 'audio' && r.id !== AUD);
  assert.ok(bankAud && bankAud.where[0].timeline.active === false && bankAud.where[0].timeline.name === 'Yedek');
  // Bankadaki etkin çizelgenin kaydı (aynı kimlik) iki kez sayılmaz
  assert.ok(!refs.some((r) => r.where.some((w) => w.timeline && w.timeline.name === 'Gösteri (kayıt)')));
  assert.ok(!refs.some((r) => r.id === 'yok-sayılır'));
});

test('canlı: etkin çizelgedeki dosya canlı, yalnız bankadaki çizelgede geçen canlı değil', () => {
  const refs = R.collect(show(), { all: true });
  assert.strictEqual(R.live(refs.find((r) => r.id === AUD)), true);
  assert.strictEqual(R.live(refs.find((r) => r.kind === 'audio' && r.id !== AUD)), false);
});

test('yazı tipi başvuruları: kök metin ve katmanın metni', () => {
  const refs = R.collect(show());
  const a = refs.find((r) => r.kind === 'font' && r.id === 'fnt_a');
  const b = refs.find((r) => r.kind === 'font' && r.id === 'fnt_b');
  assert.strictEqual(a.where[0].field, 'text.fontId');
  assert.strictEqual(b.where[0].field, 'settings.text.fontId');
  assert.strictEqual(b.where[0].layer.name, 'Başlık');
  const cfg = show();
  assert.strictEqual(R.replace(cfg, 'font', 'fnt_b', 'fnt_c'), 1);
  assert.strictEqual(cfg.layers[1].settings.text.fontId, 'fnt_c');
  // Kaldırma alanı siler: metin CSS ailesiyle (yedek) çizilir
  R.replace(cfg, 'font', 'fnt_a', null);
  assert.ok(!('fontId' in cfg.text));
});

test('replace çizelgeleri de gezer; replaceMany sırayla uygular, undoMany tersine çevirir', () => {
  const cfg = show();
  const before = JSON.stringify(cfg);
  const NV = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'yeni', 'klip.mp4'));
  const NA = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'yeni', 'parca.wav'));
  const done = R.replaceMany(cfg, [
    { kind: 'media', from: VID, to: NV },
    { kind: 'audio', from: AUD, to: NA },
    { kind: 'audio', from: 'olmayan', to: NA },
    { kind: 'media', from: NV, to: NV },
  ]);
  assert.strictEqual(done.length, 2, 'değişmeyen ve aynı değer kayda girmez');
  assert.strictEqual(cfg.timeline.tracks[0].clips[0].ref, NV);
  // Klip kopyasında katmanın kendi dosyası yazılır (canlı sahnedeki kuralla aynı)
  assert.strictEqual(cfg.timeline.tracks[0].clips[1].local.data.layers[0].settings.media.file, NV);
  assert.strictEqual(cfg.timeline.audioTracks[0].clips[0].src, NA);
  assert.strictEqual(cfg.layers[0].settings.media.file, NV);
  assert.strictEqual(cfg.layers[0].settings.media.fileName, 'klip.mp4');
  assert.strictEqual(done[0].n, 3, 'katman, çizelge klibi, klip kopyasındaki katman');
  const n = R.undoMany(cfg, done);
  assert.strictEqual(n, 4);
  // fileName/libraryId yazımı dışında her şey eski hâline döner
  const back = JSON.parse(JSON.stringify(cfg));
  assert.strictEqual(back.timeline.tracks[0].clips[0].ref, VID);
  assert.strictEqual(back.timeline.audioTracks[0].clips[0].src, AUD);
  assert.strictEqual(back.layers[0].settings.media.file, VID);
  assert.strictEqual(JSON.parse(before).timeline.audioTracks[0].clips[0].src, AUD);
});

test('zincirli değişiklik ters sırayla geri alınır', () => {
  const cfg = show();
  const B = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'b', 'parca.wav'));
  const C = mediaUrl.toMediaUrl(path.join(os.tmpdir(), 'c', 'parca.wav'));
  const done = R.replaceMany(cfg, [{ kind: 'audio', from: AUD, to: B }, { kind: 'audio', from: B, to: C }]);
  assert.strictEqual(cfg.timeline.audioTracks[0].clips[0].src, C);
  R.undoMany(cfg, done);
  assert.strictEqual(cfg.timeline.audioTracks[0].clips[0].src, AUD);
});

test('matchMissing: ad (harf duyarsız, URL kodlu), aynı klasör adı, boyut', () => {
  const cands = [
    { path: path.join('D:', 'arsiv', 'a', 'Klip.MP4'), size: 10 },
    { path: path.join('D:', 'arsiv', 'eski', 'klip.mp4'), size: 20 },
    { path: path.join('D:', 'arsiv', 'b', 'parca.wav'), size: 5 },
  ];
  assert.strictEqual(R.matchMissing(path.join('C:', 'x', 'eski', 'klip.mp4'), cands), cands[1].path);
  assert.strictEqual(R.matchMissing(path.join('C:', 'x', 'baska', 'klip.mp4'), cands, { size: 10 }), cands[0].path);
  assert.strictEqual(R.matchMissing(path.join('C:', 'x', 'parca.wav'), cands), cands[2].path);
  assert.strictEqual(R.matchMissing(path.join('C:', 'x', 'yok.wav'), cands), null);
  assert.strictEqual(R.matchMissing('', cands), null);
  assert.strictEqual(R.baseName('file:///C:/a%20b/S%C3%B6z.mp3?x=1'), 'Söz.mp3');
});

test('uniqueName: çakışan ad numaralanır, büyük/küçük harf duyarsız', () => {
  const taken = new Set(['klip.mp4', 'klip (2).mp4']);
  assert.strictEqual(R.uniqueName('Klip.mp4', taken), 'Klip (3).mp4');
  assert.strictEqual(R.uniqueName('Klip.mp4', taken), 'Klip (4).mp4');
  assert.strictEqual(R.uniqueName('yeni.wav', taken), 'yeni.wav');
  assert.strictEqual(R.uniqueName('README', new Set(['readme'])), 'README (2)');
});

test('report: var olan dosyanın boyutu, eksik dosya, yalnız video ve ses', () => {
  const d = tmp();
  const f = path.join(d, 'var.mp4');
  fs.writeFileSync(f, Buffer.alloc(1234));
  const refs = [
    { kind: 'media', id: 'u1', where: [{}] },
    { kind: 'audio', id: 'u2', where: [{}, {}] },
    { kind: 'logo', id: 'lg', where: [{}] },
  ];
  const map = { u1: f, u2: path.join(d, 'yok.wav') };
  const r = MC.report(refs, (id) => map[id] || '');
  assert.strictEqual(r.length, 2);
  assert.deepStrictEqual([r[0].exists, r[0].size, r[0].name], [true, 1234, 'var.mp4']);
  assert.deepStrictEqual([r[1].exists, r[1].size, r[1].where.length], [false, 0, 2]);
  fs.rmSync(d, { recursive: true, force: true });
});

test('scan: alt klasörler, uzantı süzgeci, gizli klasör, derinlik ve sayı sınırı', async () => {
  const d = tmp();
  fs.mkdirSync(path.join(d, 'a', 'b', 'c'), { recursive: true });
  fs.mkdirSync(path.join(d, '.gizli'));
  fs.writeFileSync(path.join(d, 'kok.mp4'), 'x');
  fs.writeFileSync(path.join(d, 'a', 'b', 'derin.WAV'), 'xy');
  fs.writeFileSync(path.join(d, 'a', 'b', 'c', 'en-derin.mp3'), 'x');
  fs.writeFileSync(path.join(d, 'a', 'not.txt'), 'x');
  fs.writeFileSync(path.join(d, '.gizli', 'saklı.mp4'), 'x');
  const all = await MC.scan(d);
  const names = all.files.map((f) => path.basename(f.path)).sort();
  assert.deepStrictEqual(names, ['derin.WAV', 'en-derin.mp3', 'kok.mp4']);
  assert.strictEqual(all.files.find((f) => f.path.endsWith('derin.WAV')).size, 2);
  assert.strictEqual(all.truncated, false);
  const shallow = await MC.scan(d, { maxDepth: 1 });
  assert.ok(!shallow.files.some((f) => f.path.endsWith('derin.WAV')));
  const few = await MC.scan(d, { maxFiles: 2 });
  assert.strictEqual(few.truncated, true);
  assert.deepStrictEqual(await MC.scan(path.join(d, 'olmayan')), { files: [], truncated: false });
  fs.rmSync(d, { recursive: true, force: true });
});

test('collect: kopyalar, çakışan adı numaralar, var olan dosyanın üzerine yazmaz, ilerleme bildirir', async () => {
  const src = tmp();
  const dest = tmp();
  const a = path.join(src, 'x', 'klip.mp4');
  const b = path.join(src, 'y', 'klip.mp4');
  fs.mkdirSync(path.dirname(a)); fs.mkdirSync(path.dirname(b));
  fs.writeFileSync(a, 'AAAA'); fs.writeFileSync(b, 'BBBBBB');
  fs.writeFileSync(path.join(dest, 'KLIP.mp4'), 'eski');
  const ticks = [];
  const r = await MC.collect([{ id: 'a', path: a, size: 4 }, { id: 'b', path: b, size: 6 }, { id: 'c', path: path.join(src, 'yok.mp4'), size: 0 }], dest, R.uniqueName, (p) => ticks.push(p), { cancelled: false });
  assert.strictEqual(r.cancelled, false);
  assert.strictEqual(r.copied.length, 2);
  assert.strictEqual(r.failed.length, 1, 'okunamayan kaynak hata olarak döner');
  assert.strictEqual(fs.readFileSync(path.join(dest, 'KLIP.mp4'), 'utf8'), 'eski');
  assert.strictEqual(path.basename(r.copied[0].to), 'klip (2).mp4');
  assert.strictEqual(path.basename(r.copied[1].to), 'klip (3).mp4');
  assert.strictEqual(fs.readFileSync(r.copied[1].to, 'utf8'), 'BBBBBB');
  assert.ok(!fs.existsSync(path.join(dest, 'yok.mp4')), 'başarısız kopya iz bırakmaz');
  const last = ticks[ticks.length - 1];
  assert.deepStrictEqual([last.done, last.total, last.bytes, last.totalBytes], [3, 3, 10, 10]);
  fs.rmSync(src, { recursive: true, force: true });
  fs.rmSync(dest, { recursive: true, force: true });
});

test('collect: iptal edilince durur, yarım kopya kalmaz', async () => {
  const src = tmp();
  const dest = tmp();
  const big = path.join(src, 'buyuk.mp4');
  fs.writeFileSync(big, Buffer.alloc(4 * 1024 * 1024));
  const small = path.join(src, 'kucuk.mp4');
  fs.writeFileSync(small, 'x');
  const signal = { cancelled: false };
  const r = await MC.collect([{ id: 'b', path: big, size: 4 * 1024 * 1024 }, { id: 's', path: small, size: 1 }], dest, R.uniqueName, (p) => { if (p.bytes > 0 || p.name === 'buyuk.mp4') signal.cancelled = true; }, signal);
  assert.strictEqual(r.cancelled, true);
  assert.deepStrictEqual(fs.readdirSync(dest), []);
  const pre = await MC.collect([{ id: 's', path: small, size: 1 }], dest, R.uniqueName, null, { cancelled: true });
  assert.deepStrictEqual([pre.cancelled, pre.copied.length], [true, 0]);
  fs.rmSync(src, { recursive: true, force: true });
  fs.rmSync(dest, { recursive: true, force: true });
});

test('bağlantılar: IPC, köprü, panel ve çeviriler', () => {
  const main = read('src/main/main.js');
  for (const ch of ['media:report', 'media:find-in-folder', 'media:collect', 'media:collect-cancel']) {
    assert.ok(main.includes("ipcMain.handle('" + ch + "'"), ch);
  }
  // Panelden yol kabul edilmez: kopyalanacaklar ana süreçte yapılandırmadan
  assert.match(main, /ipcMain\.handle\('media:collect', async \(\) =>/);
  assert.match(main, /r\.kind === 'media' \|\| r\.kind === 'audio'/);
  assert.match(main, /r\.kind === 'font'[\s\S]{0,200}fontKnownForShow\(r\.id\)/);
  const pre = read('src/main/preload-admin.js');
  for (const k of ['mediaReport', 'mediaFindInFolder', 'mediaCollect', 'mediaCollectCancel', 'onMediaCollectProgress']) assert.ok(pre.includes(k + ':'), k);
  const panel = read('src/admin/preshow-panel.js');
  assert.match(panel, /Refs\(\)\.replaceMany\(/);
  assert.match(panel, /Refs\(\)\.undoMany\(/);
  assert.match(panel, /window\.api\.mediaFindInFolder\(\)/);
  assert.match(panel, /window\.api\.pickTimelineAudio/);
  assert.match(panel, /window\.api\.fontLibImport/);
  assert.match(panel, /openReport/);
  // Çizelge panelinin taşıyıcı modeli geçersiz kılınır: sonraki düzenleme eski başvuruyu geri yazmasın
  assert.match(panel, /function afterRefsChanged\(\) \{[\s\S]{0,160}tp\.invalidate\(\)/);
  const i18n = read('src/shared/i18n.js');
  for (const k of ['Medya Raporu', 'Klasörde Ara…', 'Topla…', 'Başvuruları kopyalara çevir', 'Ses dosyası', 'Yazı tipi', 'Bankadaki çizelge']) {
    assert.ok(i18n.includes("'" + k + "':"), k);
  }
  const css = read('src/admin/pages.css');
  assert.match(css, /\.mr-row \{[^}]*grid-template-columns/);
});

test('paket ve tam yedek geri yüklemesi çizelge dosyalarını da eşler (remapMedia)', () => {
  const { remapMedia } = require('../src/main/show-space.js');
  const cfg = {
    media: { source: 'file', file: '/eski/a.mp4' },
    timeline: {
      tracks: [{ clips: [{ type: 'video', ref: '/eski/a.mp4' }, { type: 'scene', ref: '/eski/a.mp4' }] }],
      audioTracks: [{ name: 'src', clips: [{ src: '/eski/b.wav', meta: { src: '/eski/b.wav' } }] }],
      bank: [{ audioTracks: [{ clips: [{ src: '/eski/b.wav' }] }] }],
    },
    lyrics: { src: '/eski/b.wav' },
  };
  const n = remapMedia(cfg, { '/eski/a.mp4': '/yeni/a.mp4', '/eski/b.wav': '/yeni/b.wav' }, { exists: () => false });
  assert.strictEqual(n, 4);
  assert.strictEqual(cfg.media.file, '/yeni/a.mp4');
  assert.strictEqual(cfg.timeline.tracks[0].clips[0].ref, '/yeni/a.mp4');
  assert.strictEqual(cfg.timeline.tracks[0].clips[1].ref, '/eski/a.mp4', 'sahne klibinin ref\'i dosya değil');
  assert.strictEqual(cfg.timeline.audioTracks[0].clips[0].src, '/yeni/b.wav');
  assert.strictEqual(cfg.timeline.audioTracks[0].clips[0].meta.src, '/eski/b.wav', 'yalnız klibin kendi alanı');
  assert.strictEqual(cfg.timeline.bank[0].audioTracks[0].clips[0].src, '/yeni/b.wav');
  assert.strictEqual(cfg.lyrics.src, '/eski/b.wav', 'çizelge dışındaki src alanlarına dokunulmaz');
});
