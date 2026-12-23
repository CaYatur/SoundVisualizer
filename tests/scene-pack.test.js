'use strict';
// Dosyalarıyla sahne paketi (#449)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const B = require('../src/main/full-backup.js');
const Refs = require('../src/shared/preshow-refs.js');
const mediaUrl = require('../src/shared/media-url.js');

test('paket yalnız seçilen sahnelerin dosyalarını taşır; başka makinede yollar yerine oturur', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-spack-'));
  try {
    const at = (...p) => path.join(dir, ...p);
    const put = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return f; };
    const clip = put(at('src', 'klip.mp4'), 'video-A');
    const other = put(at('src', 'baska.mp4'), 'video-B');
    put(at('logos', 'l1.png'), 'L1'); put(at('logos', 'l2.png'), 'L2');
    const scene = (name, video, logo, preset) => ({ id: 'sc_' + name, name, data: {
      layerStack: { enabled: true },
      layers: [{ id: 'a', kind: 'media', enabled: true, settings: { media: { source: 'file', file: mediaUrl.toMediaUrl(video) } } }, { id: 'b', kind: 'visualizer', presetId: preset }],
      logo: { enabled: true, libraryId: logo },
    } });
    const scenes = [scene('Bir', clip, 'l1', 'usr_1'), scene('Iki', other, 'l2', 'usr_2')];
    const src = {
      appVersion: '9.9.9', settings: { scenes, audio: { secret: 1 } }, caseInsensitive: process.platform === 'win32',
      eachPreset: async (fn) => { for (const id of ['usr_1', 'usr_2']) await fn({ id, name: id, engine: 'shader', shader: 'x' }); },
      libraries: [{ key: 'logos', dir: at('logos'), items: [{ id: 'l1', file: 'l1.png' }, { id: 'l2', file: 'l2.png' }] }, { key: 'lyrics', dir: at('lyr'), items: [] }],
      textures: [],
    };
    const only = [scenes[0]];
    const pack = B.sceneSource(src, only, Refs.collect({ scenes: only }, { all: true }), (u) => mediaUrl.fromMediaUrl(u));
    const file = at('bir' + B.SCENE_EXT);
    const w = await B.writeBackup(file, pack);
    assert.deepStrictEqual([w.scenes, w.presets, w.logos, w.videos], [1, 1, 1, 1]);
    // Tam yedek yolu bu dosyayı açmaz: ayarların yerine geçemez
    assert.throws(() => B.inspect(file), /NOT_BACKUP/);
    const info = B.inspect(file, B.SCENE_TYPE);
    assert.deepStrictEqual([info.appVersion, info.list.map((s) => s.name)], ['9.9.9', ['Bir']]);
    const saved = [];
    fs.rmSync(clip);
    const r = await B.restore(file, {
      type: B.SCENE_TYPE, savePresets: async (l) => { saved.push(...l); return l; },
      libraries: { logos: { dir: at('new', 'logos') } }, textureDir: at('new', 'tex'), restoredMediaDir: at('new', 'media'), caseInsensitive: src.caseInsensitive,
    });
    assert.deepStrictEqual(Object.keys(r.settings), ['scenes'], 'pakette ayar yok');
    assert.deepStrictEqual(saved.map((p) => p.id), ['usr_1']);
    assert.strictEqual(fs.readFileSync(at('new', 'logos', 'l1.png'), 'utf8'), 'L1');
    const local = mediaUrl.fromMediaUrl(r.settings.scenes[0].data.layers[0].settings.media.file);
    assert.ok(local.startsWith(at('new', 'media')));
    assert.strictEqual(fs.readFileSync(local, 'utf8'), 'video-A');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
