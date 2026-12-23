'use strict';
/* İlk kullanım turu (#905): yeni bir kullanıcının ilk dakikalarında takıldığı yerler.

   - Canlı sayfası sahnesiz geliyordu: ızgara, AL, T-bar ve Otomatik VJ kullanıcı
     sahne kaydedene dek boştu. Boş durumda "Örnek sahneleri ekle".
   - Tek ekranlı bilgisayarda "Görselleştirmeyi Aç" paneli örtüyor; ESC ipucu da
     panelin altında kalıyordu. Aynı ekrandaysa kısa bir not.
   - 1280×720'de ayar etiketleri tek satırda kesiliyordu; artık iki satıra iniyor.
   - Uygulama sesi listesinde bazı süreçler tam yoluyla görünüyordu.
   - Kitaplık'taki renk şablonu notu artık var olmayan "aşağıdaki renklere" yolluyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('ESC notu yalnız çıkış panelle aynı ekrandayken, kilitsiz ve otomasyon dışında', () => {
  const H = require('../src/main/exit-hint.js');
  const h = H.create({ everyMs: 60000 });
  assert.strictEqual(h.wanted(1, 2, 0, {}), false, 'farklı ekran: projektörde seyirci görmesin');
  assert.strictEqual(h.wanted(1, 1, 0, { automation: true }), false, 'öz test ve ekran görüntüsü');
  assert.strictEqual(h.wanted(1, 1, 0, { escLocked: true }), false, 'ESC kilitliyken var olmayan yolu söylemesin');
  assert.strictEqual(h.wanted(null, 1, 0, {}), false, 'ekran bilinmiyor');
  assert.strictEqual(h.wanted(1, 1, 1000, {}), true);
  assert.strictEqual(h.wanted(1, 1, 30000, {}), false, 'pencere yeniden kurulunca tekrar çıkmasın');
  assert.strictEqual(h.wanted(2, 2, 30000, {}), true, 'başka ekranın sayacı ayrı');
  assert.strictEqual(h.wanted(1, 1, 61001, {}), true, 'süre dolunca yine');
});

test('ESC notu sayfa katmanında: tuvale çizilmiyor, açılışta yollanıyor', () => {
  const main = read('src/main/main.js');
  assert.match(main, /require\('\.\/exit-hint'\)\.create\(\)/);
  assert.match(main, /maybeExitHint\(win\);\r?\n  \}\);/, 'çıkış penceresinin did-finish-load sonunda');
  assert.match(main, /'exit-hint', \{ text: trUi\('Panele dönmek için ESC', 'Press ESC to return to the panel'\)/);
  const pre = read('src/main/preload-visualizer.js');
  assert.match(pre, /onExitHint: \(cb\) => ipcRenderer\.on\('exit-hint'/);
  const vis = read('src/visualizer/visualizer.js');
  const block = vis.slice(vis.indexOf('window.api.onExitHint'), vis.indexOf('window.api.onExitHint') + 900);
  assert.match(block, /document\.createElement\('div'\)/);
  assert.doesNotMatch(block, /getContext|fillText|drawImage/, 'not tuvale çizilirse Spout ve dışa aktarıma girer');
  const css = read('src/visualizer/visualizer.css');
  assert.match(css, /#svExitHint \{[^}]*pointer-events: none/);
});

test('örnek sahneler: sekiz farklı ve var olan şablon, boş durumlarda düğme', () => {
  const T = require('../src/shared/templates.js');
  const admin = read('src/admin/admin.js');
  const m = /const STARTER_SCENES = \[([^\]]+)\]/.exec(admin);
  assert.ok(m, 'liste');
  const ids = m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
  assert.strictEqual(ids.length, 8, 'ilk bank (F1–F8)');
  assert.strictEqual(new Set(ids).size, 8);
  for (const id of ids) assert.ok(T.TEMPLATES.some((t) => t.id === id), 'şablon yok: ' + id);
  // Kullanıcının kendi metnine ya da logosuna bağlı şablon olmamalı: ilk açılışta boş görünür
  for (const id of ids) {
    const t = T.TEMPLATES.find((x) => x.id === id);
    assert.ok(!/^(bc|str|evt)-/.test(id), 'kart/yayın şablonu ilk izlenim için uygun değil: ' + id);
    assert.ok(t.name, id);
  }
  // Kullanıcının şablonu uygulayıp kaydetmesiyle aynı yol
  assert.match(admin, /const next = T\.apply\(cfg, tpl, env\);/);
  assert.match(admin, /addStarterScenes: \(\) => actions\.addStarterScenes\(\)/);
  // Üç boş durum da düğmeyi gösteriyor: Zaman listesi, Kitaplık › Sahneler ve Canlı ızgarası
  assert.strictEqual((admin.match(/appendChild\(GB\.empty\(/g) || []).length, 2, 'raf ve Kitaplık listesi');
  assert.match(read('src/admin/scene-group-bar.js'), /if \(!P\(\)\.scenes\(\)\.length\) return el\('div', \{ class: 'scene-empty' \}, \[[\s\S]{0,80}P\(\)\.starterButton\(\)/);
  const live = read('src/admin/live-shell.js');
  assert.match(live, /SVSceneGroupBar\.empty\(/);
});

test('yeni ve değişen metinlerin İngilizcesi var', () => {
  global.window = global.window || {};
  require('../src/shared/i18n.js');
  const I = global.window.SVI18n || global.window.SV_I18N;
  const src = read('src/shared/i18n.js');
  for (const k of [
    'Örnek sahneleri ekle',
    'Hazır şablonlardan sekiz sahne kurar; canlı görüntü değişmez.',
    '{n} örnek sahne eklendi. Canlı sayfasında F1–F8 ile seçip AL ya da T-bar ile geçin.',
    'Henüz şablon yok. Sahne sayfasında arkaplanın renklerini ayarlayın, sonra burada “Mevcut Renkleri Kaydet”e basın.',
  ]) {
    assert.ok(src.includes("'" + k + "':"), 'çeviri yok: ' + k);
  }
  assert.ok(!src.includes('Aşağıdaki renkleri ayarlayıp'), 'eski not kalmamalı');
  assert.ok(!read('src/admin/admin.js').includes('Aşağıdaki renkleri ayarlayıp'));
  assert.ok(I === undefined || typeof I === 'object');
});

test('ayar etiketi sığmazsa iki satıra iniyor, tek satırda kesilmiyor', () => {
  const css = read('src/admin/pages.css');
  const rule = /\.ctrl label\.lbl > \.lbl-t \{([^}]+)\}/.exec(css);
  assert.ok(rule, 'kural');
  assert.match(rule[1], /-webkit-line-clamp: 2/);
  assert.match(rule[1], /white-space: normal/);
  assert.doesNotMatch(rule[1], /white-space: nowrap/);
});

test('uygulama sesi listesinde tam yol değil dosya adı görünür; eşleşme anahtarı değişmez', () => {
  const A = require('../src/shared/app-audio.js');
  const rows = A.candidates([
    { pid: 4, name: 'C:\\Windows\\System32\\cmd.exe', label: 'C:\\Windows\\System32\\cmd.exe', audible: false },
    { pid: 9, name: 'Discord.exe', label: 'Discord', audible: true },
    { pid: 11, name: '/usr/bin/mpv', label: '', audible: true },
  ]);
  const cmd = rows.find((r) => /cmd\.exe$/i.test(r.match));
  assert.strictEqual(cmd.label, 'cmd.exe');
  assert.strictEqual(cmd.match, 'C:\\Windows\\System32\\cmd.exe');
  assert.strictEqual(rows.find((r) => r.match === 'Discord.exe').label, 'Discord');
  assert.strictEqual(rows.find((r) => r.match === '/usr/bin/mpv').label, 'mpv');
});

test('T-bar karışımı tutulurken ızgarada canlı rozeti eski sahnede, gelen sahne sırada', () => {
  const ls = read('src/admin/live-shell.js');
  assert.match(ls, /const mixing = tb\.live && tb\.snap && tb\.snap\.active;/);
  assert.match(ls, /const live = sc\.id === \(mixing \? tb\.snap\.active : P\(\)\.activeSceneId\(\)\);/);
  assert.match(ls, /const armed = mixing \? sc\.id === tb\.id : sc\.id === cue;/);
  // Kartlarda zemin ve görsel resmi üst üste: ikinci resim screen ile karışıyor
  const css = read('src/admin/pages.css');
  assert.match(css, /\.sv-screen \{ mix-blend-mode: screen; \}/);
  assert.match(css, /\.sv-scell \.sv-th img\.sv-mode-img \{ position: absolute; inset: 0; \}/);
});

test('katman satırları ve faderler görselleştirici ve zeminde modun çizilmiş resmini gösteriyor', () => {
  const ss = read('src/admin/scene-shell.js');
  assert.match(ss, /const modeId = \(l\.kind === 'visualizer' \|\| l\.kind === 'background'\) && l\.type && !\/\^\(none\|milkdrop\|custom\)\$\/\.test\(l\.type\)/);
  assert.match(ss, /if \(modeId && !modeThumbUrls\.has\(modeId\)\) queueRowThumb\(modeId, box\);/);
  assert.match(ss, /api\.modeThumbs\(items\)\.then/);
});

test('İngilizce arayüz tek yazım kullanıyor: color (colour değil)', () => {
  const src = read('src/shared/i18n.js');
  assert.doesNotMatch(src, /colour/i, 'arayüzde 156 "color" varken 11 "colour" vardı; aynı kartta ikisi yan yana duruyordu');
});

test('otomasyon şeridinin hedefi İngilizcede Türkçe kalmıyor (tuvale çizilen metin, ui-audit görmüyor)', () => {
  const tp = read('src/admin/timeline-panel.js');
  assert.match(tp, /else tag = \(info\.group \? tt\(info\.group\) \+ ' · ' : ''\) \+ tt\(info\.label\)/);
  assert.match(tp, /tt\(meta\.group\) \+ ' · ' \+ tt\(meta\.label\)/);
  assert.match(tp, /const head = tt\(it\.group\) \+ \(it\.sub \? ' › ' \+ tt\(it\.sub\) : ''\);/);
  global.window = global.window || {};
  require('../src/shared/i18n.js');
  const src = read('src/shared/i18n.js');
  for (const k of ['Ses', 'Duyarlılık']) assert.ok(src.includes("    '" + k + "':"), 'parçanın çevirisi: ' + k);
});

test('Yayın Çıkışı notu var olan Spout çıkışını yok saymıyor', () => {
  const st = read('src/admin/stream.js');
  assert.doesNotMatch(st, /NDI ve Spout çıkışı bu sürümde yok/);
  assert.match(st, /Spout \/ Syphon Çıkışı ayrı bölümde\. NDI çıkışı bu sürümde yok\./);
});

test('preset seçilmemiş MilkDrop katmanı motorun çizdiği varsayılan presetin resmini alıyor', () => {
  global.window = global.window || {};
  window.SVMilkdropBuiltins = [{ id: 'md_first', source: 'x' }, { id: 'md_second', source: 'y' }];
  const mp = read('src/admin/milkdrop-panel.js');
  const body = /function drawnId\(md\) \{([\s\S]*?)\n  \}/.exec(mp);
  assert.ok(body, 'drawnId');
  // eslint-disable-next-line no-new-func
  const drawnId = new Function('md', body[1]);
  assert.strictEqual(drawnId({ presetId: 'md_x' }), 'md_x');
  assert.strictEqual(drawnId({ presetId: '', source: '' }), 'md_first', 'motor kitaplığın ilkini çiziyor (milkdrop.js defaultSource)');
  assert.strictEqual(drawnId({}), 'md_first');
  assert.strictEqual(drawnId({ presetId: '', source: 'per_frame_1=...' }), '', 'yapıştırılmış kaynağın resmi yok');
  assert.match(read('src/visualizer/modes/milkdrop.js'), /return \(Array\.isArray\(L\) && L\[0\] && L\[0\]\.source\) \|\| DEFAULT_PRESET;/);
  const ss = read('src/admin/scene-shell.js');
  assert.match(ss, /const id = md\.drawnId \? md\.drawnId\(src\) : src\.presetId;/);
  // Sırada ekranı geç gelen preset resmini de alıyor, tam kaplayan sınıfla
  assert.match(read('src/admin/live-shell.js'), /pvwFrame\.setAttribute\('data-thumb-class', 'sv-pvw-img'\)/);
  assert.match(ss, /const cls = box\.getAttribute\('data-thumb-class'\);/);
});

test('İngilizce menüde iki ayrı "Audio Analysis" yok', () => {
  const src = read('src/shared/i18n.js');
  assert.match(src, /'Ses Analizi': 'Audio Analysis',/);
  assert.match(src, /'Ses Çözümlemesi': 'Deep Analysis',/);
});

test('ESC notu en çok üç kez: aynalanmış projektörde seyirci hep görmesin', () => {
  const vis = read('src/visualizer/visualizer.js');
  const block = vis.slice(vis.indexOf('window.api.onExitHint'), vis.indexOf('window.api.onExitHint') + 1600);
  assert.match(block, /localStorage\.getItem\('sv-exit-hint-count'\)/);
  assert.match(block, /if \(seen >= 3\) return;/);
  assert.match(block, /try \{ localStorage\.setItem\('sv-exit-hint-count', String\(seen \+ 1\)\); \} catch/);
});

test('kaynak satırındaki not ("6 süreç") soluk değil: her temada karşıtlık eşiği', () => {
  const css = read('src/admin/studio.css');
  const rule = /\n\.source-note \{([^}]+)\}/.exec(css);
  assert.ok(rule, 'kural');
  assert.doesNotMatch(rule[1], /opacity/, 'saydamlık --muted rengini eşiğin altına düşürüyordu (2,66–3,82 < 4,5)');
});

/* İlk açılış karşılaması ve kısa tur (#1118). Kural src/shared/onboarding.js'te; masaüstü ve
   telefon aynısını kullanıyor. */
const OB = require('../src/shared/onboarding.js');

test('karşılama: yeni profil görür, var olan profil hiçbir şey görmez ve "done" yazılır', () => {
  const fresh = OB.decide(null, { key: 'onboarding', existing: false });
  assert.deepStrictEqual([fresh.welcome, fresh.tour, fresh.show, fresh.write], ['pending', 'pending', true, true], 'pending hemen yazılır: seçimsiz kapatılırsa sonraki açılışta yine gelsin');
  // Güncelleme alan kullanıcı: kayıtta anahtar yok, profil var
  const old = OB.decide({ theme: 'dark' }, { key: 'onboarding', existing: true });
  assert.deepStrictEqual([old.welcome, old.tour, old.show, old.write], ['done', 'done', false, true]);
});

test('karşılama: atla ya da bitir bir daha kendiliğinden göstermez', () => {
  for (const st of ['done', 'skipped']) {
    const d = OB.decide({ onboarding: { welcome: st, tour: st } }, { key: 'onboarding', existing: false });
    assert.strictEqual(d.show, false, st);
    assert.strictEqual(d.write, false);
  }
  // Karşılama bitti, tur yarıda kaldı: yalnız tur
  const half = OB.decide({ onboarding: { welcome: 'done', tour: 'pending' } }, { key: 'onboarding', existing: true });
  assert.deepStrictEqual([half.welcome, half.tour, half.show], ['done', 'pending', true]);
});

test('karşılama: otomasyon ne gösterir ne yazar; bozuk kayıt profil kuralına düşer', () => {
  const a = OB.decide(null, { key: 'onboarding', existing: false, automation: true });
  assert.deepStrictEqual([a.show, a.write], [false, false]);
  const bad = OB.decide({ onboarding: { welcome: 'evet' } }, { key: 'onboarding', existing: true });
  assert.deepStrictEqual([bad.show, bad.write], [false, true]);
  // Masaüstü ve telefon ayrı anahtar: PC'den alınan yedek telefonun karşılamasını kapatmaz
  const phone = OB.decide({ onboarding: { welcome: 'done', tour: 'done' } }, { key: 'onboardingMobile', existing: false });
  assert.strictEqual(phone.show, true);
});

test('karşılama: var olan profil ayar, v3 yedeği ya da dolu sahne dosyasıyla tanınır', () => {
  assert.strictEqual(OB.existingDesktop({}), false);
  assert.strictEqual(OB.existingDesktop({ settings: true }), true);
  assert.strictEqual(OB.existingDesktop({ v3Backup: true }), true);
  assert.strictEqual(OB.existingDesktop({ scenesText: '[]' }), false, 'boş sahne listesi yeni profil');
  assert.strictEqual(OB.existingDesktop({ scenesText: '﻿[{"id":"a"}]' }), true);
  assert.strictEqual(OB.existingDesktop({ scenesText: '{bozuk' }), true, 'okunamayan dolu dosya: kullanıcının verisi olabilir');
});

test('karşılama: withState yalnız kendi anahtarını değiştirir, ötekileri korur', () => {
  const ui = OB.withState({ theme: 'neon', onboarding: { welcome: 'pending', tour: 'pending' } }, 'onboarding', { welcome: 'skipped', tour: 'nonsense' });
  assert.deepStrictEqual(ui, { theme: 'neon', onboarding: { welcome: 'skipped', tour: 'pending' } });
});

test('karşılama: varsayılanlarda anahtar yok (güncelleme alan herkes karşılamayı görmesin)', () => {
  const D = read('src/shared/defaults.js');
  assert.doesNotMatch(D, /onboarding/);
});

test('karşılama: ana süreç profili ilk kayıttan ve göçten önce yokluyor, otomasyonda kapalı', () => {
  const main = read('src/main/main.js');
  const probe = main.indexOf('const ONBOARDING_EXISTING');
  assert.ok(probe > 0);
  assert.ok(probe < main.indexOf('function migrateLoaded'), 'v4 göçü settings.v3-backup.json yazıyor; ondan önce bakılmalı');
  assert.ok(probe < main.indexOf('function saveSettings'));
  const h = main.slice(main.indexOf("ipcMain.handle('onboarding-info'"), main.indexOf("ipcMain.handle('onboarding-info'") + 400);
  for (const flag of ['AUTOMATION_RUN', 'BRIDGE_ONLY', 'BRIDGE_HIDDEN_FLAG', 'SV_NO_ONBOARDING']) assert.ok(h.includes(flag), flag);
  assert.match(read('src/main/preload-admin.js'), /onboardingInfo: \(\) => ipcRenderer\.invoke\('onboarding-info'\)/);
});

test('karşılama: panelde yükleniyor, kayıtlı (birleştirilmemiş) ayarla karar veriyor', () => {
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('../shared/onboarding.js') > 0 && html.indexOf('../shared/onboarding.js') < html.indexOf('src="admin.js"'));
  assert.ok(html.indexOf('src="onboarding.js"') > 0 && html.indexOf('src="onboarding.js"') < html.indexOf('src="admin.js"'));
  const admin = read('src/admin/admin.js');
  assert.match(admin, /window\.SVOnboarding\.boot\(saved\)/);
  assert.match(admin, /case 'onboarding':/);
  // Görselleştirici sayfası karşılamayı hiç yüklemez
  assert.doesNotMatch(read('src/visualizer/index.html'), /onboarding/);
});

test('karşılama: atla ve Esc ikisini de kapatır; tur tıklamayı engellemez', () => {
  const src = read('src/admin/onboarding.js');
  assert.match(src, /function skipAll\(\) \{\s*closeWelcome\(\);\s*setState\(\{ welcome: 'skipped', tour: 'skipped' \}\);/);
  assert.match(src, /e\.key === 'Escape'\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); skipAll\(\);/);
  const css = read('src/admin/admin.css');
  assert.match(css, /\.onb-tour \{[^}]*pointer-events: none;/);
  assert.match(css, /\.onb-bubble \{[^}]*pointer-events: auto;/);
});

test('karşılama: tur gerçek denetimleri gösteriyor, telefon adımı dahil', () => {
  const src = read('src/admin/onboarding.js');
  for (const sel of ["getElementById('svShelf')", '[data-card="templates"]', "getElementById('openBtn')", '[data-card="stream"]', '[data-card="phoneLink"]', "getElementById('phoneChip')", '[data-card="settings-main"]']) {
    assert.ok(src.includes(sel), sel);
  }
});

test('karşılama: yeni metinlerin İngilizcesi var', () => {
  const I = read('src/shared/i18n.js');
  const src = read('src/admin/onboarding.js');
  const keys = new Set();
  for (const m of src.matchAll(/(?:tr\(|title: |text: |sub: )'((?:[^'\\]|\\.)+)'/g)) keys.add(m[1]);
  for (const k of keys) {
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(k) || /^[a-z]+$/.test(k)) continue;
    assert.ok(I.includes("'" + k + "':"), 'çeviri yok: ' + k);
  }
});

test('telefonu bağla: indirme adresi, sayfa ve GitHub sürümleri dilden', () => {
  const OB = require('../src/shared/onboarding.js');
  const tr = OB.androidLinks('tr-TR');
  assert.strictEqual(tr.download, 'https://cayadev.com/product/cayadev-soundvisualizer/download/android');
  assert.strictEqual(tr.page, 'https://cayadev.com/product/cayadev-soundvisualizer/tr/android');
  assert.strictEqual(tr.releases, 'https://github.com/CaYatur/SoundVisualizer/releases/latest');
  assert.strictEqual(OB.androidLinks('en').page, 'https://cayadev.com/product/cayadev-soundvisualizer/en/android');
  assert.strictEqual(OB.androidLinks(undefined).lang, 'en');
  // Bağlantılar dışarıda açılır: yalnız https (nav-guard)
  for (const u of [tr.download, tr.page, tr.releases]) assert.match(u, /^https:\/\//);
});

test('telefonu bağla: sor, indir, eşleştir; tur ondan sonra', () => {
  const src = read('src/admin/onboarding.js');
  assert.match(src, /const paired = phonePaired\(\) \|\| \(await hasPhones\(\)\);\s*if \(replay \|\| !paired\) await phoneFlow\(\{ paired \}\);\s*\}\s*if \(state\(\)\.tour === 'pending'\) setTimeout\(startTour, 400\);/);
  assert.match(src, /setActions\(\[btn\('Şimdi değil', 'ghost', \(\) => close\(\)\), btn\('Evet, bağla', 'primary', download\)\]\);/);
  assert.match(src, /window\.SVQr\.svg\(links\.download,/);
  assert.match(src, /c\.phoneLink\.enabled = true; turnedOn = true; p\.push\(true\);/);
  // Vazgeçilirse (Önceki, Sonra, Esc) ve telefon eşleşmediyse açtığımız bağlantı geri kapanır; Bitti açık bırakır
  assert.match(src, /if \(keep !== true\) undoLink\(\);/);
  assert.match(src, /if \(paired\) return;[\s\S]{0,120}c\.phoneLink\.enabled = false;/);
  assert.match(src, /btn\('Bitti', 'primary', \(\) => close\(true\)\)/);
  assert.doesNotMatch(src, /btn\('[^']+', '[^']+', close\)/, 'olay nesnesi keep sayılmasın');
  assert.match(src, /window\.SVPhoneLinkPanel\.panel\(\{ compact: true \}\)/);
  // Kart ve pencere birlikte yenilenir; dar görünümde ses ve ağ ayarları yok
  const pl = read('src/admin/phone-link-panel.js');
  assert.match(pl, /document\.querySelectorAll\('\[data-phone-link\]'\)\.forEach/);
  assert.match(pl, /if \(!compact\) \{\s*nodes\.push\(p\.toggle\(T\('Ağda Görünür Ol'\)/);
  assert.match(src, /assets\/onboarding\/phone-' \+ links\.lang \+ '\.webp'/);
  // Görseller pakette, APK'da değil
  for (const f of ['assets/onboarding/phone-tr.webp', 'assets/onboarding/phone-en.webp']) assert.ok(fs.statSync(path.join(ROOT, f)).size > 10000, f);
  assert.match(read('android/app/build.gradle.kts'), /exclude\("assets\/onboarding\/\*\*"\)/);
  // Eşleşme onayı üstte açıkken Esc onun
  assert.match(src, /if \(!phoneNode \|\| !onTop\(\)\) return;/);
});

test('telefonu bağla: düğme ve adım metinlerinin İngilizcesi var', () => {
  const I = read('src/shared/i18n.js');
  const src = read('src/admin/onboarding.js');
  const keys = new Set();
  for (const m of src.matchAll(/(?:btn\(|link\()'((?:[^'\\]|\\.)+)'/g)) keys.add(m[1]);
  const steps = src.match(/const steps = el\('ol'[\s\S]*?\]\.map/);
  assert.ok(steps);
  for (const m of steps[0].matchAll(/^\s+'((?:[^'\\]|\\.){12,})',$/gm)) keys.add(m[1]);
  assert.ok(keys.size >= 10, String(keys.size));
  for (const k of keys) assert.ok(I.includes("'" + k + "':"), 'çeviri yok: ' + k);
});

test('karşılama yetenek kuralına uyar: tarayıcıda sistem sesi ve telefon bağlantısı sunulmaz', () => {
  const src = read('src/admin/onboarding.js');
  // SV_CAPS yoksa (masaüstü, Android) her şey desteklenir
  assert.match(src, /return !C \|\| typeof C\.has !== 'function' \|\| C\.has\(name\);/);
  assert.match(src, /const out = can\('systemAudio'\)/);
  assert.match(src, /can\('appAudio'\) && p\.audioApps/);
  assert.match(src, /if \(can\('network'\)\) \{\s*const paired = phonePaired\(\)/);
  assert.match(src, /const phone = can\('network'\)/);
  assert.match(src, /connectPhone: \(\) => \(can\('network'\) \? phoneFlow\(\) : Promise\.resolve\(\)\)/);
});

test('web karşılaması: tarayıcı kaynakları, uygulama önerisi, tek ses penceresi', () => {
  const src = read('src/admin/onboarding.js');
  // Yalnız web ev sahibinde (SV_CAPS.web); masaüstü ve Android eski karşılamayı görür
  assert.match(src, /const isWeb = \(\) => !!\(window\.SV_CAPS && window\.SV_CAPS\.web === true\);/);
  assert.match(src, /if \(isWeb\(\)\) \{ showWebWelcome\(\); return; \}/);
  // Kaynak tıklamanın içinde seçilir (ses bağlamı, izin, dosya seçici kullanıcı hareketi ister)
  assert.match(src, /if \(dock && dock\.pick\) dock\.pick\(x\.id\);\s*closeWelcome\(\);/);
  assert.match(src, /caps\.displayAudio\) out\.push\(\{ id: 'share'/);
  assert.match(src, /caps\.microphone\) out\.push\(\{ id: 'mic'/);
  // Bilgisayar ve Android uygulaması önerilir, yeni sekmede
  assert.match(src, /appCard\('monitor', 'Bilgisayar uygulaması'[\s\S]{0,260}links\.product, 'desktop'\)/);
  assert.match(src, /appCard\('phone', 'Android uygulaması'[\s\S]{0,200}links\.page, 'android'\)/);
  assert.match(src, /el\('a', \{ class: 'onb-app', href, target: '_blank', rel: 'noopener'/);
  // Web sürümünün kendi ilk açılış ses penceresi ikinci kez açılmaz
  assert.match(src, /window\.localStorage\.setItem\('sv-web:audio-intro', '1'\)/);
  const ui = read('src/web-app/web-ui.js');
  assert.match(ui, /window\.SVOnboarding && window\.SVOnboarding\.isOpen && window\.SVOnboarding\.isOpen\(\)\) \{ done\(\); return; \}/);
  assert.match(ui, /window\.SVWebDock = \{ status: paint, pick \};/);
  // Tur: web'de ses adımı var, yayın ve telefon adımları yok
  assert.match(src, /if \(isWeb\(\)\) \{\s*list\.unshift\(\{ id: 'audio'/);
  assert.match(src, /if \(can\('localServer'\)\) \{\s*list\.push\(\{ id: 'stream'/);
  assert.match(src, /if \(!can\('network'\)\) \{/);
  const OB = require(path.join(ROOT, 'src/shared/onboarding.js'));
  assert.strictEqual(OB.androidLinks('en').product, 'https://cayadev.com/product/cayadev-soundvisualizer/en');
});

test('web karşılaması: ilk açılış bilgisi tarayıcıda da var, metinlerin İngilizcesi var', () => {
  const host = read('src/web-app/web-host.js');
  assert.match(host, /onboardingInfo: \(\) => Promise\.resolve\(\{ existing: ONB_EXISTING, automation: false \}\)/);
  // Kayıtlı ayar ya da eski ses penceresi görüldüyse kullanıcı yeni değil
  assert.match(host, /const ONB_EXISTING = current != null \|\|/);
  const I = read('src/shared/i18n.js');
  const src = read('src/admin/onboarding.js');
  const block = src.slice(src.indexOf('function webChoices'), src.indexOf('function showWelcome'));
  const keys = new Set();
  for (const m of block.matchAll(/(?:title|sub): '((?:[^'\\]|\\.){4,})'/g)) keys.add(m[1]);
  for (const m of block.matchAll(/tr\('((?:[^'\\]|\\.){4,})'\)/g)) keys.add(m[1]);
  for (const m of block.matchAll(/^\s+'((?:[^'\\]|\\.){20,})',$/gm)) keys.add(m[1]);
  assert.ok(keys.size >= 12, String(keys.size));
  for (const k of keys) assert.ok(I.includes("'" + k + "':"), 'çeviri yok: ' + k);
});

test('karşılamayı yeniden göster: bütün akış geri gelir (karşılama, telefon, tur)', () => {
  const src = read('src/admin/onboarding.js');
  // Ayar anahtarı turu da bekleyen yapar; kapatılınca tur önceki durumuna döner
  assert.match(src, /tourBefore = state\(\)\.tour;\s*setState\(\{ welcome: 'pending', tour: 'pending' \}\);/);
  assert.match(src, /setState\(\{ welcome: 'done', tour: tourBefore \|\| 'done' \}\);/);
  // Kayıtta zaten bekleyen karşılama: istenmiş demek, telefon adımı eşleşmiş telefon olsa da sorulur
  assert.match(src, /replay = !d\.write && !!info\.existing;\s*if \(d\.welcome === 'pending'\) showWelcome\(\);/);
  assert.match(src, /paired \? el\('div', \{ class: 'ask-text onb-muted', text: tr\('Bu bilgisayarla eşleşmiş bir telefon zaten var\./);
  assert.ok(read('src/shared/i18n.js').includes("'Bu bilgisayarla eşleşmiş bir telefon zaten var. İsterseniz başka bir telefon da ekleyebilirsiniz.':"));
  // Android kabuğu da turu birlikte geri getirir
  assert.match(read('src/mobile/shell-onboarding.js'), /setState\(v \? \{ welcome: 'pending', tour: 'pending' \} : \{ welcome: 'done', tour: 'done' \}\)/);
  // Kural: kayıtlı bekleyen durum gösterilir ve yeniden yazılmaz (replay buna dayanıyor)
  const R = require('../src/shared/onboarding.js');
  const d = R.decide({ onboarding: { welcome: 'pending', tour: 'pending' } }, { key: 'onboarding', existing: true });
  assert.deepStrictEqual([d.welcome, d.tour, d.show, d.write], ['pending', 'pending', true, false]);
});
