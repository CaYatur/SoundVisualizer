'use strict';
/* Arayüz denetimi 10.12 (UI-DENETIM-2026-12-10.md): gösteri sırasında yanlış hedefe giden
   tuşlar, sessiz başarısızlıklar ve tehlikeli onaylar. Her madde düzeltildiği yerde sınanır. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf-8').replace(/\r\n/g, '\n');

test('Boşluk: fareyle tıklanmış düğmede karartır, klavye odağında düğmenin kendisi (1.7)', () => {
  const HK = require('../src/shared/hotkeys.js');
  const btn = { tagName: 'BUTTON', getAttribute: () => null };
  assert.strictEqual(HK.panelAllows('blackout', btn), false, 'klavye odağı: düğmeye basar');
  assert.strictEqual(HK.panelAllows('blackout', btn, { pointerFocus: true }), true, 'fare odağı: karartır');
  const role = { tagName: 'DIV', getAttribute: (k) => (k === 'role' ? 'button' : null) };
  assert.strictEqual(HK.panelAllows('blackout', role, { pointerFocus: true }), true);
  // Kaydırıcı ve yazı alanı hiç karartmaz
  const slider = { tagName: 'DIV', getAttribute: (k) => (k === 'role' ? 'slider' : null) };
  assert.strictEqual(HK.panelAllows('blackout', slider, { pointerFocus: true }), false);
  assert.strictEqual(HK.panelAllows('blackout', { tagName: 'INPUT', type: 'text' }, { pointerFocus: true }), false);
  // Panel odağın fareyle geldiğini izliyor ve kısayola veriyor
  const admin = read('src/admin/admin.js');
  assert.match(admin, /const opts = \{ chord, pointerFocus: !spacePressesButton && !!pointerFocusEl && t === pointerFocusEl \};/);
  assert.match(admin, /HK\.panelAllows\(action, t, opts\)/);
  assert.match(admin, /if \(e\.key === 'Tab'\) pointerFocusEl = null;/);
});

test('kısayol listesi: Boşluk istisnaları, Ctrl+F ve görünen banka yazılı (1.7, 1.10, 7.1)', () => {
  const HK = require('../src/shared/hotkeys.js');
  const rows = HK.GROUPS.flatMap((g) => g.keys);
  const space = rows.find((r) => r.keys[0] === 'Boşluk Tuşu');
  assert.match(space.text, /Zaman ve Stüdyo/);
  assert.ok(rows.some((r) => r.keys.join('+') === 'Ctrl+F'), 'Ctrl+F listede');
  assert.match(rows.find((r) => r.keys[0] === 'F1…F12').text, /Görünen bankadaki/);
});

test('Canlı sayfası: değiştiricili Enter ve başkasının kullandığı Enter sahne almaz (1.2, 1.3)', () => {
  const src = read('src/admin/live-shell.js');
  // Bileşim tam eşleşir (shared/hotkeys.js): Ctrl+Shift+Enter Enter değil
  assert.match(src, /if \(e\.defaultPrevented \|\| !HK \|\| HK\.capturing\) return;/);
  assert.match(src, /if \(a === 'liveTake' && cue\) \{ e\.preventDefault\(\); takeCue\(\); \}/);
  const HK = require('../src/shared/hotkeys.js');
  assert.strictEqual(HK.match({ key: 'Enter', ctrlKey: true, shiftKey: true }, {}, 'live'), null);
  assert.strictEqual(HK.match({ key: 'Enter' }, {}, 'live'), 'liveTake');
  const deck = read('src/admin/clipdeck-panel.js');
  assert.match(deck, /if \(down && e\.stopPropagation\) e\.stopPropagation\(\);/);
});

test('Canlı sayfası: F tuşları ve F etiketleri görünen bankayı izler (1.10)', () => {
  const src = read('src/admin/live-shell.js');
  assert.match(src, /scenes\(\)\[bank \* PER_BANK \+ n - 1\]/);
  assert.match(src, /const inBank = i - bank \* PER_BANK;/);
});

test('Canlı sayfası: çift tıklama tıklama sayısından, elle boşaltılan sıra boş kalır (1.4)', () => {
  const src = read('src/admin/live-shell.js');
  assert.ok(!/ondblclick/.test(src), 'yeniden kurulan ızgarada dblclick oluşmuyordu');
  assert.match(src, /if \(e && e\.detail >= 2\) \{ cue = sc\.id; cueHold = null; takeCue\(\); return; \}/);
  // ensureCue, sıra elle boşaltıldıysa canlı sahne değişene dek yeniden doldurmaz
  const at = src.indexOf('function ensureCue()');
  assert.match(src.slice(at, at + 400), /if \(cueHold !== null\) \{\n\s*if \(cueHold === P\(\)\.activeSceneId\(\)\) return;/);
});

test('Canlı sayfası: karartma canlı rozetinde ve monitör başlığında görünür (1.6)', () => {
  const src = read('src/admin/live-shell.js');
  assert.match(src, /P\(\)\.isBlackedOut\(\) \? tr\('Canlı \(karartıldı\)'\) : tr\('Canlı'\)/);
  assert.match(src, /const blackNote = P\(\)\.isBlackedOut\(\) \? tr\('Karartıldı'\) : '';/);
  const pv = read('src/admin/perform-view.js');
  assert.match(pv, /black\.classList\.toggle\('on', on\);/);
});

test('önizleme kipi: Canlı monitörü Program, klip destesi Program sürer, T-bar geçmişi korur (1.1, 1.5)', () => {
  const admin = read('src/admin/admin.js');
  assert.match(admin, /if \(draftOn\(\)\) previewConfig\(true\);/);
  assert.match(admin, /if \(!tbar && H && H\.base && H\.base\(\) === 'draft'\) \{ H\.dropBase\('draft'\); H\.reset\(\); \}/);
  const deck = read('src/admin/clipdeck-panel.js');
  assert.match(deck, /return !inPlaceDepth && p && p\.draftOn && p\.draftOn\(\) && p\.onProgram \? p\.onProgram\(run\) : run\(\);/);
  const pm = read('src/admin/preview-mode.js');
  assert.match(pm, /if \(P\(\)\.saveScene\(\)\) P\(\)\.toast\(tr\('Taslak sahne olarak kaydedildi\.'\), 'ok'\);/);
  assert.match(admin, /asıl sahne değiştirilmedi\.'\), 'ok'\); return null;/);
});

test('yıkıcı onay Vazgeç düğmesine odaklanır (4.1)', () => {
  const admin = read('src/admin/admin.js');
  assert.match(admin, /if \(o\.defaultCancel \|\| \(o\.danger && o\.defaultCancel !== false\)\) cancelBtn\.focus\(\);/);
  assert.match(read('src/admin/clipdeck-panel.js'), /tt\('Deste silinsin mi\?'\) \+ ' ' \+ \(d\.name \|\| d\.id\), \{ danger: true \}/);
  assert.match(read('src/admin/milkdrop-panel.js'), /silinsin mi\?', \{ danger: true \}\)/);
  assert.match(read('src/admin/mapping-panel.js'), /sıfırlansın mı\?', \{ danger: true \}\)/);
  assert.match(read('src/admin/modulation-panel.js'), /Tüm yönlendirmeler silinsin mi\?', \{ danger: true \}\)/);
  // Kitaplıktaki Güncelle önce sorar; telefon ve MCP doğrudan
  assert.match(admin, /onclick: \(\) => confirmUpdateScene\(sc\.id\)/);
  assert.ok(!/onclick: \(\) => actions\.updateScene\(/.test(admin));
});

test('onay ve bildirim tam ekran çizelgenin üstünde; hata bildirimi uzun kalır (7.9, 7.10)', () => {
  const css = read('src/admin/admin.css');
  const z = (sel) => Number((new RegExp(sel + ' \\{[^}]*?z-index: (\\d+)').exec(css) || [])[1]);
  assert.ok(z('\\.ask-backdrop') > 950, 'çizelge tam ekranı 950');
  assert.ok(z('\\.toast') > z('\\.ask-backdrop'));
  const admin = read('src/admin/admin.js');
  assert.match(admin, /const ms = kind === 'err' \? 9000 : kind === 'warn' \? 7000 : 4200;/);
  assert.match(admin, /host\.setAttribute\('aria-live'/);
});

test('zaman çizelgesi: sekme başına geçmiş, uygulamanın onayı, üst düğmeler yığını izler (3.2, 3.3, 4.2)', () => {
  const src = read('src/admin/timeline-panel.js');
  assert.ok(!/window\.confirm\(/.test(src), 'yerel confirm görüntü iş parçacığını kilitliyor');
  assert.match(src, /parkHistory\(cfg\.id\);\n\s*TL\(\)\.switchTimeline\(cfg, it\.id\);/);
  assert.match(src, /resumeHistory\(cfg\.id\);/);
  assert.match(src, /canUndo: \(\) => history_\(\)\.canUndo\(\),/);
  const admin = read('src/admin/admin.js');
  assert.match(admin, /undoBtn\.disabled = !\(T && T\.canUndo \? T\.canUndo\(\) : true\);/);
});

test('Ctrl+Z kaydırıcıda ve onay kutusunda uygulamanın geri almasına gider (3.1)', () => {
  const admin = read('src/admin/admin.js');
  assert.match(admin, /const plain = t && t\.tagName === 'INPUT' && \/\^\(range\|checkbox\|radio\|color\|button\)\$\/i\.test/);
  const tl = read('src/admin/timeline-panel.js');
  assert.match(tl, /if \(isTyping\(tg\) && !undoKeyOnControl\(e\)\) return;/);
  assert.match(tl, /if \(isTyping\(e\.target\) && !undoKeyOnControl\(e\)\) return;/);
});

test('katman kilidi bağlam menüsünde de geçerli (4.5)', () => {
  const store = new Map();
  const cfg = { layers: [
    { id: 'a', kind: 'background', type: 'gradient' },
    { id: 'b', kind: 'visualizer', type: 'bars', locked: true },
    { id: 'c', kind: 'visualizer', type: 'wave' },
  ] };
  const toasts = [];
  const win = { SVPanel: { cfg: () => cfg, apply() {}, toast: (m) => toasts.push(m) } };
  const sandbox = {
    window: win, document: { querySelectorAll: () => [], getElementById: () => null, addEventListener() {} },
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    setTimeout, console, module: { exports: {} },
  };
  vm.createContext(sandbox);
  vm.runInContext(read('src/visualizer/layers.js'), sandbox);
  if (!win.SVLayers) win.SVLayers = sandbox.module.exports.SVLayers || sandbox.module.exports;
  vm.runInContext(read('src/admin/scene-shell.js'), sandbox);
  const A = win.SVSceneShell.layerAct;
  assert.strictEqual(A.move('b', 1), false, 'kilitli katman oynamaz');
  assert.strictEqual(A.move('a', 1), false, 'komşu kilitlinin üstünden geçemez');
  assert.strictEqual(A.move('c', -1), false);
  assert.deepStrictEqual(cfg.layers.map((l) => l.id), ['a', 'b', 'c']);
  assert.ok(toasts.length >= 1, 'neden söylenir');
  // Sürükle-bırak da aradaki kilide bakar
  assert.match(read('src/admin/scene-shell.js'), /if \(list\.slice\(lo, hi \+ 1\)\.some\(\(x\) => x && x\.locked\)\) \{ lockedMoveNote\(\); return; \}/);
});

test('oyun kumandası: öğrenilen eşleme her kola uyduğunu söyler (6.3)', () => {
  const GM = require('../src/shared/gamepad-map.js');
  assert.strictEqual(GM.label({ kind: 'button', index: 3, pad: -1 }), 'Düğme 3 · tüm kollar');
  assert.strictEqual(GM.label({ kind: 'axis', index: 1, pad: -1 }, true), 'Axis 1 · any pad');
  assert.strictEqual(GM.label({ kind: 'button', index: 3, pad: 0 }), 'Düğme 3 · #1');
});

test('öğrenme: MIDI girişleri öğrenirken bağlanır, nota bırakma bitirmez; Art-Net değişime bakar (6.1, 6.2)', () => {
  const src = read('src/admin/control.js');
  assert.match(src, /input\.onmidimessage = map \|\| clk \|\| tc \|\| learnMidi/);
  assert.match(src, /if \(isNote && !\(status === 0x90 && raw > 0\)\) return;/);
  assert.match(src, /if \(surface === 'midi'\) \{ if \(midiAccess\) bindMidiInputs\(\); else if \(learning\) initMidi\(\); \}/);
  assert.match(src, /const pick = moved\.slice\(\)\.sort\(\(x, y\) => y\[1\] - x\[1\]\)\[0\];/);
});

test('sessiz başarısızlıklar artık söyleniyor (2.5, 2.6, 2.7, 6.4)', () => {
  const sp = read('src/admin/scene-panels.js');
  assert.match(sp, /if \(ok\) P\(\)\.toast\('Web katmanı verileri temizlendi\.'\);/);
  assert.match(sp, /prev\.addEventListener\('error'/);
  assert.match(read('src/main/layer-sources.js'), /return !failed;/);
  assert.match(read('src/main/main.js'), /ipcMain\.handle\('sources:web-clear', \(\) => \{\n\s*const hub = ensureLayerSources\(\);/);
  assert.match(read('src/admin/aspect-panel.js'), /if \(both\(scratch\.physW, scratch\.physH\)\)/);
  assert.match(read('src/admin/led-net-panel.js'), /if \(raw === '' \|\| !Number\.isInteger\(v\)\)/);
});

test('kayıt kartı sesin dosyaya girmediğini söylüyor (2.1)', () => {
  const rp = read('src/admin/record-panel.js');
  assert.match(rp, /Dosyaya yalnız görüntü yazılır; ses kayda girmez\./);
  assert.ok(!/o anki sesle birlikte/.test(rp));
  // Kayıt motoru gerçekten yalnız tuval akışı kullanıyor: metin buna uyuyor
  assert.ok(!/addTrack|getAudioTracks/.test(read('src/shared/recorder.js')));
});

test('Android: bilgi kutusu tek düğmeli (7.11)', () => {
  const sh = read('src/mobile/shell.js');
  assert.match(sh, /alert: \(text, okText\) => confirmBox\(text, okText, false, true\),/);
  assert.match(sh, /alertOnly \? \[ok\] :/);
  assert.match(read('src/mobile/shell-layers.js'), /\(S\.alert \|\| S\.confirm\)\(tr\('Dosya açılamadı\.'\)/);
});

test('eklenen arayüz metinlerinin İngilizcesi var', () => {
  const i18n = read('src/shared/i18n.js');
  for (const k of [
    'Canlı (karartıldı)', 'Karartıldı', 'Bu sayfa basit görünümde gizli. Üst çubuktan basit görünümü kapatın.',
    'Kilitli katman yerinden oynamaz; başka bir katman da onun üstünden geçemez. Önce kilidi açın.',
    'Seçili ses şeridi ve içindeki bütün klipler silinecek.', 'Önce iki kutuya da sıfırdan büyük birer sayı girin.',
    'Web katmanı verileri temizlenemedi. Uygulamayı yeniden başlatıp tekrar deneyin.',
    'Aygıtlar yenilenemedi. OpenRGB açık ve SDK sunucusu etkin mi?',
  ]) assert.ok(i18n.includes("'" + k + "':"), 'çeviri yok: ' + k);
});

test('karartma etkin sahne vurgusunu silmez (Canlı rozeti ve otomatik sıra korunur)', () => {
  const admin = read('src/admin/admin.js');
  const at = admin.indexOf('function toggleBlackoutRaw(');
  const body = admin.slice(at, admin.indexOf('\n  }\n', at));
  assert.match(body, /sceneActionInFlight = true;\n\s*try \{ push\(true\); \} finally \{ sceneActionInFlight = inFlight; \}/);
});

test('çizelge: kafaya sahne eklemek tek geri al adımı, klip hedefi geçmişi sıfırlamaz', () => {
  const tl = read('src/admin/timeline-panel.js');
  assert.match(tl, /addClipAt\(trk, snap\(ensureTransport\(\)\.time, false\), \(c\) => \{ c\.type = 'scene'; c\.ref = id; \}\);/);
  assert.match(tl, /if \(hist && before !== null && hist\.current\(\) === before\) \{\n\s*hist\.stack\[hist\.idx\] = TE\(\)\.snapshot\(tlCfg\(\)\);/);
  const tg = read('src/admin/timeline-target.js');
  assert.match(tg, /const loc = keepHistory\(\(\) => \{ C\.dropStaleLocal\(hit\.clip\); return C\.ensureLocal\(cfg, hit\.clip\); \}\);/);
  // absorb'un dayandığı yığın davranışı: başı değiştirilince geri al bir önceki adıma gider
  const TE = require('../src/shared/timeline-edit.js');
  const H = new TE.History(10);
  H.reset('a'); H.push('b');
  H.stack[H.idx] = 'b+local';
  assert.strictEqual(H.undo(), 'a');
  assert.strictEqual(H.redo(), 'b+local');
});

test('Ayarlar: Boşluğun fareyle tıklanan düğmeye basması seçilebilir, varsayılan kapalı', () => {
  const admin = read('src/admin/admin.js');
  assert.match(admin, /let spacePressesButton = localStorage\.getItem\('sv-space-presses-button'\) === '1';/);
  assert.match(admin, /pointerFocus: !spacePressesButton && !!pointerFocusEl && t === pointerFocusEl \}/);
  assert.match(admin, /\{ type: 'spacekey', group: 'Panel'/);
  assert.match(admin, /case 'spacekey':\s*return spaceKeyCtrl\(\);/);
  // Seçenek açıkken panel pointerFocus vermez: eski davranış, düğmeye basar
  const HK = require('../src/shared/hotkeys.js');
  assert.strictEqual(HK.panelAllows('blackout', { tagName: 'BUTTON', getAttribute: () => null }, { pointerFocus: false }), false);
  const i18n = read('src/shared/i18n.js');
  assert.ok(i18n.includes("'Boşluk Tıklanan Düğmeye Bassın':"));
});

test('çizelgenin eylem klipleri önizleme kipinde taslakta kalır; deste Program sürer', () => {
  const tl = read('src/admin/timeline-panel.js');
  assert.match(tl, /if \(dp && dp\.inPlace\) return dp\.inPlace\(\(\) => fireClipNow\(clip, under, cut\)\);/);
  const deck = read('src/admin/clipdeck-panel.js');
  assert.match(deck, /function inPlace\(fn\) \{\n\s*inPlaceDepth\+\+;\n\s*try \{ return fn\(\); \} finally \{ inPlaceDepth--; \}/);
});

test('ses şeridini silmek her yoldan sorar (Del, sağ tık, denetçi)', () => {
  const src = read('src/admin/timeline-audio.js');
  assert.match(src, /\['Şeridi Sil', \(\) => removeTrackAsk\(t\.id\), t\.locked\]/);
  assert.match(src, /btn\('Şeridi Sil', 'Ses şeridini ve kliplerini sil', \(\) => removeTrackAsk\(trk\.id\), 'danger'\)/);
  assert.match(src, /if \(askRemoveTrack\(selTrack\)\) return true;/);
  // removeTrack'i doğrudan çağıran kullanıcı yolu kalmadı (askRemoveTrack ve removeTrackAsk dışında)
  const direct = src.split('\n').filter((l) => /removeTrack\(/.test(l) && !/function removeTrack|removeTrackAsk|askRemoveTrack|if \(ok\) removeTrack|return removeTrack\(selTrack\)|if \(!askRemoveTrack\(id\)\) removeTrack/.test(l));
  assert.deepStrictEqual(direct, []);
});

test('DMX kanalı: 1–512 dışı sayı eski değeri geri getirir ve söyler', () => {
  const src = read('src/admin/control.js');
  assert.match(src, /else if \(n >= 1 && n <= 512 && String\(n\) === raw\) m\.channel = n;/);
  assert.match(src, /P\(\)\.toast\(T\('DMX kanalı 1 ile 512 arasında bir tam sayı olmalı\.'\), 'warn'\);/);
  assert.ok(read('src/shared/i18n.js').includes("'DMX kanalı 1 ile 512 arasında bir tam sayı olmalı.':"));
});

test('çizelge: fareyle tıklayınca odak çerçevesi yok, Tab ile gelince var', () => {
  const css = read('src/admin/admin.css');
  assert.match(css, /\.tl-editor:focus-visible \{ outline: 2px solid var\(--accent2\);/);
  assert.match(css, /\.tl-editor\.tl-mouse:focus-visible \{ outline: none; \}/);
  const tl = read('src/admin/timeline-panel.js');
  assert.match(tl, /editor\.addEventListener\('pointerdown', \(\) => \{ editorByMouse = true; editor\.classList\.add\('tl-mouse'\); \}, true\);/);
  assert.match(tl, /if \(e\.key === 'Tab'\) \{ editorByMouse = false; editor\.classList\.remove\('tl-mouse'\); \}/);
});

test('telefon: sahne güncellemek masaüstündeki gibi sorar; bilgi kutuları tek düğmeli', () => {
  const sc = read('src/mobile/shell-scene.js');
  assert.match(sc, /onclick: \(\) => askUpdate\(sc\)\.then/);
  assert.match(sc, /return S\.confirm\(text, tr\('Güncelle'\), true\)\.then\(\(ok\) => \{ if \(ok\) update\(sc\.id\); return ok; \}\);/);
  // Tamam tek düğmeli bilgi kutusu: iki düğmeli confirm kalmadı
  for (const f of ['src/mobile/shell-library.js', 'src/mobile/shell-timeline-forms.js', 'src/mobile/shell-layers.js', 'src/mobile/shell-nowplaying.js', 'src/mobile/shell-timeline.js']) {
    const left = read(f).split('\n').filter((l) => /[^.(]S\.confirm\([^)]*\)?.*'Tamam'\)/.test(l) && !/S\.alert \|\|/.test(l));
    assert.deepStrictEqual(left, [], f);
  }
});

test('eşleme satırı: hedefi olan eşleme sorulmadan silinmez', () => {
  const src = read('src/admin/control.js');
  assert.match(src, /if \(m\.target && P\(\)\.confirm && !\(await P\(\)\.confirm\(T\('Bu eşleme kaldırılsın mı\? Geri alınamaz\.'\), \{ danger: true, okText: T\('Kaldır'\) \}\)\)\) return;/);
  // Soru sürerken liste değişmiş olabilir: sıra numarası değil, satırın kendisi bulunur
  assert.match(src, /const at = list\.indexOf\(m\);/);
});

test('Canlı sayfası: Kaydet ne kaydettiğini söyler (önizlemede taslak)', () => {
  const src = read('src/admin/live-shell.js');
  assert.match(src, /title: saveTip, onclick: \(\) => \{ P\(\)\.saveScene\(\); paint\(\); \}/);
  assert.ok(read('src/shared/i18n.js').includes("'Önizleme taslağını yeni sahne olarak kaydet (yayındaki görünüm değil)':"));
});
