'use strict';
/* Hakkında sayfası (Ayarlar › Hakkında): ana süreç verisi, klasör açma kuralı, macOS menüsü,
   web sürümü ve çeviri. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const A = require('../src/main/about-info.js');

const fakeApp = (over) => Object.assign({
  getPath: (k) => ({ userData: path.join('U', 'sv'), videos: path.join('U', 'Videos') })[k],
  getVersion: () => '9.9.9',
  isPackaged: true,
}, over);

test('veri yolları bu kopyanın klasörlerinden; ayar dosyası ve hata kaydı dosya olarak açılır', () => {
  const list = A.paths(fakeApp(), { presetsDir: path.join('P', 'presets'), execPath: path.join('X', 'app', 'sv.exe'), env: {} });
  const by = Object.fromEntries(list.map((x) => [x.key, x]));
  assert.deepStrictEqual(list.map((x) => x.key), ['userData', 'settings', 'presets', 'media', 'errors', 'export', 'program']);
  assert.strictEqual(by.userData.path, path.join('U', 'sv'));
  assert.strictEqual(by.settings.path, path.join('U', 'sv', 'settings.json'));
  assert.strictEqual(by.settings.kind, 'file');
  assert.strictEqual(by.errors.kind, 'file');
  assert.strictEqual(by.presets.path, path.join('P', 'presets'));
  assert.strictEqual(by.export.path, path.join('U', 'Videos', 'SoundVisualizer'));
  assert.strictEqual(by.program.path, path.join('X', 'app'));
  // Videolar klasörü yoksa satır düşer, sayfa bozulmaz
  const noVideos = A.paths(fakeApp({ getPath: (k) => { if (k === 'videos') throw new Error('x'); return 'U'; } }), {});
  assert.ok(!noVideos.some((x) => x.key === 'export'));
});

test('program yeri: taşınabilir kopya, AppImage ve macOS paketi geçici ya da iç klasörü göstermez', () => {
  // Taşınabilir Windows kopyası %TEMP% altına açılır; asıl klasör ortam değişkeninde
  assert.deepStrictEqual(A.programLocation('C:\\Users\\u\\AppData\\Local\\Temp\\2abc\\sv.exe', { PORTABLE_EXECUTABLE_DIR: 'D:\\Araclar' }, 'win32'),
    { path: 'D:\\Araclar', kind: 'dir' });
  // AppImage /tmp/.mount_* altına bağlanır; dosyanın kendisi seçili gösterilir
  assert.deepStrictEqual(A.programLocation('/tmp/.mount_abc/soundvisualizer', { APPIMAGE: '/home/u/Apps/sv.AppImage' }, 'linux'),
    { path: '/home/u/Apps/sv.AppImage', kind: 'file' });
  // macOS: paketin içi değil, .app Finder'da seçili
  assert.deepStrictEqual(A.programLocation('/Applications/CaYaDev SoundVisualizer.app/Contents/MacOS/CaYaDev SoundVisualizer', {}, 'darwin'),
    { path: '/Applications/CaYaDev SoundVisualizer.app', kind: 'file' });
  assert.deepStrictEqual(A.programLocation('C:\\Program Files\\CAYADEV Visualizer\\CAYADEV Visualizer.exe', {}, 'win32'),
    { path: 'C:\\Program Files\\CAYADEV Visualizer', kind: 'dir' });
  assert.deepStrictEqual(A.programLocation('/opt/sv/soundvisualizer', {}, 'linux'), { path: '/opt/sv', kind: 'dir' });
});

test('sürüm ve derleme bilgisi', () => {
  const i = A.info(fakeApp(), { kind: 'nsis', platform: 'win32', arch: 'x64', osRelease: '10.0', versions: { electron: '44', chrome: '152', node: '24', v8: '15' } });
  assert.strictEqual(i.version, '9.9.9');
  assert.strictEqual(i.kind, 'nsis');
  assert.deepStrictEqual([i.electron, i.chrome, i.node, i.platform, i.arch], ['44', '152', '24', 'win32', 'x64']);
  assert.ok(Array.isArray(i.paths) && i.paths.length >= 6);
});

test('klasör yalnız listedeki anahtarla açılır; olmayan yol en yakın var olan üst klasöre gider', () => {
  const list = A.paths(fakeApp(), {});
  const has = (set) => (p) => set.has(p);
  assert.strictEqual(A.revealTarget(list, '../../etc', () => true), null);
  assert.strictEqual(A.revealTarget(list, 'C:\\Windows', () => true), null);
  const settings = path.join('U', 'sv', 'settings.json');
  assert.deepStrictEqual(A.revealTarget(list, 'settings', has(new Set([settings]))), { path: settings, file: true });
  // Dosya yok: klasörü açılır
  assert.deepStrictEqual(A.revealTarget(list, 'errors', has(new Set([path.join('U', 'sv')]))), { path: path.join('U', 'sv'), file: false });
  // Dışa aktarım klasörü henüz yok: Videolar açılır
  assert.deepStrictEqual(A.revealTarget(list, 'export', has(new Set([path.join('U', 'Videos')]))), { path: path.join('U', 'Videos'), file: false });
  assert.strictEqual(A.revealTarget(list, 'export', () => false), null);
});

test('ana süreç: bilgi ve klasör açma yalnız panelden, yol panelden alınmaz', () => {
  const main = read('src/main/main.js');
  assert.match(main, /ipcMain\.handle\('about:info', \(e\) => \(fromAdmin\(e\) \? aboutInfo\.info\(app, aboutOpts\(\)\) : null\)\);/);
  assert.match(main, /ipcMain\.handle\('about:reveal', \(e, key\) => \{\s*if \(!fromAdmin\(e\)\) return false;\s*const t = aboutInfo\.revealTarget\(aboutInfo\.paths\(app, aboutOpts\(\)\), String\(key \|\| ''\)/);
  const pre = read('src/main/preload-admin.js');
  assert.ok(pre.includes("aboutInfo: () => ipcRenderer.invoke('about:info'),"));
  assert.ok(pre.includes("aboutReveal: (key) => ipcRenderer.invoke('about:reveal', String(key || '')),"));
  assert.ok(pre.includes("onOpenAbout: (cb) => ipcRenderer.on('open-about', () => cb()),"));
});

test('macOS "About" panelin Hakkında sayfasını açar; kanca yoksa sistemin penceresi kalır', () => {
  const MENU = require('../src/main/app-menu.js');
  let opened = 0;
  const withHook = MENU.template('darwin', false, { onAbout: () => { opened++; } })[0].submenu[0];
  assert.strictEqual(withHook.role, undefined);
  assert.strictEqual(withHook.label, 'About CaYaDev SoundVisualizer');
  withHook.click();
  assert.strictEqual(opened, 1);
  const plain = MENU.template('darwin', false)[0].submenu[0];
  assert.strictEqual(plain.role, 'about');
  assert.match(read('src/main/main.js'), /onAbout: \(\) => \{[\s\S]{0,260}adminWin\.webContents\.send\('open-about'\);/);
});

test('bilgileri kopyala panoyu ana süreçte yazar ve başarısızlığı söyler', () => {
  const panel = read('src/admin/about-panel.js');
  assert.match(panel, /async function copy\(text\)/);
  assert.match(panel, /typeof r\.then === 'function' \? await r : r/);
  assert.match(panel, /execCommand\('copy'\)/);
  assert.match(panel, /tt\('Kopyalanamadı\.'\)/);
  const pre = read('src/main/preload-admin.js');
  assert.match(pre, /copyToClipboard: \(text\) => ipcRenderer\.invoke\('clipboard:write', String\(text == null \? '' : text\)\)/);
  assert.ok(!pre.includes('clipboard.writeText'));
  const main = read('src/main/main.js');
  assert.match(main, /ipcMain\.handle\('clipboard:write', async \(e, text\) => \{[\s\S]{0,280}await require\('electron'\)\.clipboard\.writeText\(text\)/);
  assert.match(main, /if \(!fromAdmin\(e\) \|\| typeof text !== 'string' \|\| text\.length > 256000\) return false;/);
});

test('panel: Ayarlar bölümü, logo ve sayfa betiği', () => {
  const admin = read('src/admin/admin.js');
  assert.match(admin, /id: 'settings-about',\s*category: 'settings',/);
  assert.match(admin, /case 'aboutpanel':\s*return window\.SVAboutPanel \? window\.SVAboutPanel\.panel\(\) : null;/);
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('<script src="about-panel.js"></script>') > 0);
  assert.ok(html.indexOf('<script src="about-panel.js"></script>') < html.indexOf('<script src="admin.js"></script>'));
  const panel = read('src/admin/about-panel.js');
  assert.match(panel, /querySelector\('\.topbar \.brand'\)/);
  assert.match(panel, /goToCard\('settings', 'settings-about'\)/);
  assert.ok(read('src/admin/search-aliases.js').includes("'settings-about': ["));
  /* Fareyle tıklama odağı logoya taşımaz: Boşluk karartmaya devam eder (varsayılan ayar) */
  assert.match(panel, /brand\.addEventListener\('mousedown', \(e\) => e\.preventDefault\(\)\);/);
  /* Web: yetenekler bir kez ölçülür; WebGL denemesi GPU yoklamasının bağlamını kullanır ve bırakır */
  assert.match(panel, /if \(!caps\) \{\s*caps = BROWSER_CAPS\.map/);
  assert.match(panel, /\['WebGL 2', \(\) => \{ gpuName\(\); return webgl2; \}\]/);
  assert.equal((panel.match(/getContext\('webgl2'\)/g) || []).length, 1);
  assert.match(panel, /WEBGL_lose_context/);
  // Görseller uygulamayla gelir (internet yokken de görünür)
  for (const m of panel.matchAll(/\['([a-z]+)', '[^']+'\],/g)) {
    if (m.index > panel.indexOf('const FEATURES')) break;
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'about', m[1] + '.webp')), m[1]);
  }
});

test('web sürümü: aynı yüzey, yol yerine tarayıcı depolaması; sürüm derlemede yazılır', () => {
  const host = read('src/web-app/web-host.js');
  assert.match(host, / aboutInfo aboutReveal onOpenAbout'\)\.split\(' '\);/);
  assert.match(host, /const APP_VERSION = '__SV_APP_VERSION__';/);
  assert.match(host, /aboutInfo: async \(\) => \{[\s\S]{0,300}kind: 'web'[\s\S]{0,200}paths: \[\]/);
  assert.match(host, /aboutReveal: \(\) => Promise\.resolve\(false\),/);
  const build = read('scripts/build-web.js');
  assert.ok(build.includes(`split("'__SV_APP_VERSION__'")`));
  assert.ok(build.includes("copyDir(path.join(ROOT, 'assets', 'about'), path.join(OUT, 'assets', 'about'))"));
});

test('Hakkında sayfasındaki her Türkçe metnin İngilizcesi var', () => {
  const src = read('src/shared/i18n.js');
  const doc = { documentElement: { lang: '' }, readyState: 'complete', title: '', body: {}, addEventListener: () => {} };
  const win = {
    navigator: { languages: ['en-US'], language: 'en-US' }, localStorage: { getItem: () => 'en', setItem: () => {} },
    alert: () => {}, confirm: () => {}, document: doc, MutationObserver: function () { this.observe = () => {}; }, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
  };
  win.window = win;
  vm.runInContext(src, vm.createContext(win), { filename: 'i18n.js' });
  const I = win.SVI18n;
  const TR = /[çğıöşüÇĞİÖŞÜ]/;
  const panel = read('src/admin/about-panel.js').split('\n').filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join('\n');
  const strings = new Set();
  for (const m of panel.matchAll(/'((?:[^'\\]|\\.)*)'/g)) {
    const s = m[1];
    if (TR.test(s) && !/Çağan Turgut/.test(s)) strings.add(s);
  }
  for (const s of ['Kullanıcı Verisi', 'Ayar Dosyası', 'Kayıtlı Presetler', 'Medya Kitaplığı', 'Hata Kaydı', 'Dışa Aktarılan Videolar', 'Program Klasörü']) strings.add(s);
  assert.ok(strings.size > 40, String(strings.size));
  const left = [...strings].filter((s) => TR.test(I.t(s)));
  assert.deepStrictEqual(left, []);
});

test('paketli öz testin taramaları: telif satırı kullanıcı metni, gecikme seçicilerinin adı var', () => {
  // Öz test İngilizce arayüzde Türkçe harf arar ve adsız denetim sayar (v4.0.1 paketinde ikisi de düştü)
  const about = read('src/admin/about-panel.js');
  assert.match(about, /el\('span', \{ 'data-user-text': '', text: ' · Copyright \(c\) 2026 Çağan Turgut/);
  assert.doesNotMatch(about, /createTextNode\(' · Copyright/);
  const lat = read('src/admin/latency-panel.js');
  assert.match(lat, /const row = \(label, ctl\) => \{ ctl\.setAttribute\('aria-label', label\);/);
});
