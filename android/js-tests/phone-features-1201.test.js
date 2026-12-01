/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* TELEFONDA #1173–#1177 ÖZELLİKLERİ. Masaüstünde eklenenler telefonun motorunda çalışıyordu ama
   telefon arayüzü açmıyordu: hız rampası ve klip dönüşümü hedefleri, ses otomasyonu kaydı,
   canlı girişi kısma (PC ayarı), şekil katmanı düzenleyicisi ve PC'nin yazı tipleri. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');

test('çizelge: video klibinin konum, ölçek, dönüş ve hız rampası hedefleri masaüstüyle aynı', () => {
  const desk = /\['x', 'Klip Konum X', -1, 1\], \['y', 'Klip Konum Y', -1, 1\], \['scale', 'Klip Ölçeği', 0\.1, 4\], \['rotate', 'Klip Dönüşü', -180, 180\], \['speed', 'Klip Hızı \(rampa\)', 0, 4\]/;
  assert.match(read('src/admin/timeline-panel.js'), desk);
  const phone = read('src/mobile/shell-timeline-forms.js');
  for (const row of ["['x', 'Klip Konum X', -1, 1]", "['y', 'Klip Konum Y', -1, 1]", "['scale', 'Klip Ölçeği', 0.1, 4]", "['rotate', 'Klip Dönüşü', -180, 180]", "['speed', 'Klip Hızı (rampa)', 0, 4]"]) {
    assert.ok(phone.includes(row), row);
  }
  assert.match(phone, /if \(cl\.type === 'video'\) \{\n\s+for \(const \[k, lab, mn, mx\] of VIDEO_CLIP_TARGETS\) out\.push\(\{ path: 'tl\.clip\.' \+ cl\.id \+ '\.' \+ k/);
});

test('ses şeridi: otomasyon yaz masaüstüyle aynı birleştirme; canlıda şerit düzeltme kazancı', () => {
  const s = read('src/mobile/shell-timeline-audio.js');
  assert.match(s, /TA\(\)\.mergeRecorded\(pass\.orig, pass\.samples, pass\.t0, end, 0\.25\)/);
  assert.match(s, /recPass\.samples\.push\(\{ t: now, db: v - recPass\.gain \}\)/);
  // Canlı çalma şeridin düzeltme kazancından geçer; çevrimdışı karışım doğrudan
  assert.match(s, /out\.connect\(live && s\.trackId \? trimNode\(c, s\.trackId\) : mixBus\(c\)\)/);
  assert.match(s, /live\.nodes\.push\(schedule\(c, e\.buf, s, at0, true\)\)/);
  assert.match(s, /for \(const s of d\.sources\) \{ const b = bufs\.get\(s\.src\)\.buf; if \(b\) schedule\(oc, b, s, 0\); \}/);
  // Kayıt bitince kazanç değişmez, tek yazım
  assert.match(s, /x\.volume = pts; x\.gain = pass\.gain;/);
  assert.match(s, /U\.toggle\(\{ label: 'Otomasyon yaz'/);
  assert.match(s, /'Otomasyonu temizle'/);
});

test('canlı girişi kısma: PC Ayarları masaüstünün aralıklarıyla audio.duckInput yazar', () => {
  const desk = read('src/admin/admin.js');
  assert.match(desk, /path: 'audio\.duckInput\.amount', label: 'Kısma Miktarı', min: -40, max: 0, step: 1/);
  assert.match(desk, /path: 'audio\.duckInput\.release', label: 'Geri Dönüş Süresi', min: 0\.05, max: 3, step: 0\.05/);
  const s = read('src/mobile/shell-pcmanage.js');
  assert.match(s, /label: 'Kısma Miktarı', min: -40, max: 0, step: 1/);
  assert.match(s, /label: 'Geri Dönüş Süresi', min: 0\.05, max: 3, step: 0\.05/);
  assert.match(s, /A\(\)\.config\.patch\(\{ audio: Object\.assign\(\{\}, now\.audio \|\| \{\}, \{ duckInput: cur \}\) \}\)/);
  // Varsayılanlar ortak ayarla aynı
  global.window = global.window || {};
  require('../../src/shared/defaults.js');
  const d = global.window.SV.defaultConfig().audio.duckInput;
  assert.match(s, new RegExp('const DUCK = \\{ enabled: false, amount: ' + d.amount + ', attack: ' + d.attack + ', release: ' + d.release + ', hold: ' + d.hold + ' \\}'));
});

test('şekil düzenleyicisi: masaüstündeki alanlar, hazır tasarımlar ve tepkiler telefonda da', () => {
  const desk = read('src/admin/scene-panels.js');
  const start = desk.indexOf('function shapeKids(');
  const body = desk.slice(start, desk.indexOf('function layerOwnSettings(', start));
  const labels = new Set();
  for (const m of body.matchAll(/mini(?:Slider|Select|Toggle|Segment)\('([^']+)'/g)) labels.add(m[1]);
  assert.ok(labels.size >= 20, 'masaüstü alanları bulundu: ' + labels.size);
  const phone = read('src/mobile/shell-shapes.js');
  for (const l of labels) assert.ok(phone.includes("'" + l + "'"), 'telefonda eksik alan: ' + l);
  for (const name of ['Alt Bant', 'Çerçeve', 'Rozet', 'Ayraç', 'İşaretçi Ok', 'Vuruşta Nabız', 'Bas Davulla Nabız', 'Ortayla Esne']) assert.ok(phone.includes("'" + name + "'"), name);
  const layers = read('src/mobile/shell-layers.js');
  assert.match(layers, /l\.type === 'shape' && window\.SVShellShapes/);
  assert.match(layers, /\['shape', 'Şekil'\]/);
  assert.match(layers, /id === 'text' \|\| id === 'shape'/);
  const kt = read('android/app/src/main/java/com/cayadev/visualizer/web/WebShell.kt');
  assert.ok(kt.indexOf('web/src/mobile/shell-shapes.js') > 0 && kt.indexOf('web/src/mobile/shell-shapes.js') < kt.indexOf('web/src/mobile/shell-layers.js'));
});

test('şekil düzenleyicisi: hazır tasarım şekilleri geçerli ve çok şekilliler tek grupta', () => {
  const SH = require('../../src/shared/shapes.js');
  const sandbox = { window: { SVShapes: SH, SVShell: { h: () => ({}), icon: () => ({}) }, SVShellUI: {} }, document: {} };
  vm.createContext(sandbox);
  vm.runInContext(read('src/mobile/shell-shapes.js'), sandbox);
  const API = sandbox.window.SVShellShapes;
  // Dizi başka bağlamdan (vm): içerikle karşılaştırılır
  assert.strictEqual(JSON.stringify(API.DESIGNS.map((d) => d.id)), JSON.stringify(['lowerthird', 'frame', 'badge', 'divider', 'pointer']));
  const lt = API.designItems('lowerthird');
  assert.strictEqual(lt.length, 2);
  assert.ok(lt[0].group && lt[0].group === lt[1].group, 'alt bant tek grup');
  assert.match(lt[0].group, /^[A-Za-z0-9_-]{1,40}$/);
  assert.deepStrictEqual(SH.normalizeShape(lt[0], 0).group, lt[0].group, 'grup kimliği modelden geçer');
  assert.strictEqual(API.designItems('divider')[0].group || '', '', 'tek şekil grupsuz');
  // Düzenleyici çağrısı: isReactive bir liste alır (tek şekil verilince düzenleyici açılmıyordu)
  assert.match(read('src/mobile/shell-shapes.js'), /K\.isReactive\(\[n\]\)/);
  const basic = API.designItems('basic');
  assert.strictEqual(basic.length, 1);
  assert.strictEqual(basic[0].type, 'rect');
});

test('yazı tipleri: telefon PC\'den indirir, motor /font-list ve /font-file\'dan okur', () => {
  const host = read('src/mobile/android-host.js');
  assert.match(host, /request\('linkRequest', \{ op: 'font\.list', args: missingFams\.length \? \{ families: missingFams \} : \{\} \}\)/);
  // PC'ye kurulu (kimliksiz) yazı tipi aileyle istenir; yalnız her `font` dizisinin ilk ailesi
  assert.match(host, /const usedFams = FR\.usedFamilies \? Array\.from\(FR\.usedFamilies\(drawn \|\| \{\}\)\) : \[\];/);
  assert.match(host, /pcFonts\.failed\['family:' \+ x\] = 'missing'/);
  assert.match(host, /request\('linkFontFetch', \{ face: f \}\)/);
  assert.match(host, /request\('fontMetaSet', \{ id: it\.id, meta: meta \|\| metaFromName\(it\.name, it\.id\) \}\)/);
  // Yedekten geri yüklemede yazı tipleri ayar bölümleriyle gelir
  assert.match(host, /\.concat\(\['settings', 'scenes', 'timeline'\]\.some\(\(k\) => on\.has\(k\)\) \? \['fonts'\] : \[\]\)/);
  const serve = read('android/app/src/main/java/com/cayadev/visualizer/web/FontServe.kt');
  assert.match(serve, /"\/font-list" ->/);
  assert.match(serve, /"\/font-file" ->/);
  assert.match(read('android/app/src/main/java/com/cayadev/visualizer/web/WebShell.kt'), /FontServe\.serve\(appContext, request\)/);
  assert.match(read('android/app/src/main/java/com/cayadev/visualizer/link/LinkFonts.kt'), /PcLink\.request\("font\.fetch"/);
  const req = read('android/app/src/main/java/com/cayadev/visualizer/AppRequests.kt');
  for (const n of ['linkFontFetch', 'fontLibList', 'fontMetaSet']) assert.match(req, new RegExp('"' + n + '" ->'));
  assert.match(read('android/app/src/main/java/com/cayadev/visualizer/store/BackupReader.kt'), /libs\/\(logos\|media\|lyrics\|fonts\)/);
  // Sayfanın ve OBS'nin yolu aynı (font-runtime.js)
  assert.match(read('src/shared/font-runtime.js'), /const LIST_URL = HTTP \? '\/font-list'/);
  // PC işlemleri bağlantıda
  assert.match(read('src/main/phone-link.js'), /'font\.list': 'view', 'font\.fetch': 'view'/);
});

test('çeviri: bu turun telefon metinleri İngilizcede', () => {
  const i18n = read('src/shared/i18n.js');
  const keys = ['Otomasyon yaz', 'Otomasyonu temizle', 'Ses otomasyonu', 'Öne Getir', 'Arkaya Gönder', 'Gruptan çıkar', 'Şekil silinsin mi?',
    'Klip Hızı (rampa)', 'Video ya da Çizelge Çalarken Canlı Girişi Kıs',
    'Zaman çizelgesi ya da video çalarken bilgisayarın canlı girişi görselleştiriciye kısılarak gider. Yalnız çözümlemeyi etkiler, duyulan sese dokunmaz.'];
  for (const k of keys) assert.ok(i18n.includes("'" + k + "':"), k);
});

test('yazı tipi genişliği: telefon eksenleri saklar ve metin düzenleyicisinde seçtirir', () => {
  const st = read('android/app/src/main/java/com/cayadev/visualizer/store/FontStore.kt');
  assert.match(st, /\.put\("axes", it\.optJSONArray\("axes"\) \?: JSONArray\(\)\)/);
  assert.match(st, /\.put\("axes", cleanAxes\(src\.optJSONArray\("axes"\)\)\)/);
  assert.match(read('src/mobile/android-host.js'), /axes: Array\.isArray\(f\.axes\) \? f\.axes : \[\] \};/);
  const tx = read('src/mobile/shell-text.js');
  assert.match(tx, /out\.push\(U\.select\(\{ label: 'Genişlik', options: STRETCH_LABELS\.filter\(\(\[w\]\) => words\.indexOf\(w\) >= 0\)/);
  // Masaüstüyle aynı seçenekler
  const desk = read('src/admin/scene-panels.js');
  const pick = (s) => (/const STRETCH_LABELS = (\[[\s\S]*?\]\]);/.exec(s) || [])[1];
  assert.ok(pick(tx) && pick(tx) === pick(desk), 'seçenekler masaüstüyle aynı');
});
