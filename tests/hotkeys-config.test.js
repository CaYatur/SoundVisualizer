'use strict';
/* DEĞİŞTİRİLEBİLİR KISAYOLLAR (Ayarlar, Kısayollar).
 *
 * Kayıt shared/hotkeys.js'te; kullanıcının değiştirdikleri cfg.hotkeys içinde. Önce
 * gerileme ağı: kayıt boşken her eski tuş bugün tetiklediği eylemi tetiklemeli.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const HK = require('../src/shared/hotkeys.js');
const U = require('../src/shared/ui-scale.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf-8').replace(/\r\n/g, '\n');

test('kayıt boşken eski tuşlar aynı eylemi tetikler', () => {
  const rows = [
    // [girdi, kapsam, eylem]
    [{ key: ' ' }, 'all', 'blackout'],
    [{ key: 's', control: true }, 'all', 'snapshot'],
    [{ key: 'S', meta: true }, 'all', 'snapshot'],
    [{ key: 'r', ctrlKey: true }, 'all', 'record'],
    [{ key: 'k', ctrlKey: true }, 'panel', 'searchAll'],
    [{ key: 'f', ctrlKey: true }, 'panel', 'search'],
    [{ key: 'z', ctrlKey: true }, 'panel', 'undo'],
    [{ key: 'y', ctrlKey: true }, 'panel', 'redo'],
    [{ key: 'Z', ctrlKey: true, shiftKey: true }, 'panel', 'redo'],
    [{ key: '?', shiftKey: true }, 'panel', 'help'],
    [{ key: 'Enter', ctrlKey: true, shiftKey: true }, 'panel', 'previewTake'],
    [{ key: 'Enter', metaKey: true, shiftKey: true }, 'panel', 'previewTake'],
    [{ key: 'Enter' }, 'live', 'liveTake'],
    [{ key: 'Escape' }, 'output', 'closeOutput'],
    [{ key: 'F11' }, 'output', 'fullscreen'],
    [{ key: 'q', control: true, shift: true }, 'output', 'rescue'],
    [{ key: 'Q', control: true, shift: true, alt: true }, 'output', 'rescue'],
    [{ key: 'Backspace', control: true, shift: true }, 'output', 'rescue'],
    [{ key: 'Escape', control: true, shift: true, alt: true }, 'output', 'rescue'],
  ];
  for (let i = 1; i <= 5; i++) rows.push([{ key: String(i), altKey: true, code: 'Digit' + i }, 'panel', 'page' + i]);
  for (let i = 1; i <= 12; i++) rows.push([{ key: 'F' + i }, 'live', 'liveCue' + i]);
  for (const [input, scope, want] of rows) assert.strictEqual(HK.match(input, {}, scope), want, JSON.stringify(input));
  // Eskiden de tetiklemeyenler
  for (const [input, scope] of [
    [{ key: 'r' }, 'all'], [{ key: ' ', shift: true }, 'all'], [{ key: 'r', control: true, alt: true }, 'all'],
    [{ key: 'F11', shift: true }, 'output'], [{ key: 'Escape', shift: true }, 'output'],
    [{ key: 'F3', shiftKey: true }, 'live'], [{ key: 'Enter', altKey: true }, 'live'], [{ key: '6', altKey: true, code: 'Digit6' }, 'panel'],
  ]) assert.strictEqual(HK.match(input, {}, scope), null, JSON.stringify(input));
});

test('yakınlaştırma tuşları ui-scale zoomKey ile aynı karar', () => {
  const dirOf = (i) => {
    if (!i || i.type !== 'keyDown') return null;
    const a = HK.match(i, {}, 'panel');
    return a === 'zoomIn' ? 1 : a === 'zoomOut' ? -1 : a === 'zoomReset' ? 0 : null;
  };
  const keys = [['+'], ['=', 'Equal'], ['+', 'NumpadAdd'], ['-'], ['-', 'NumpadSubtract'], ['0'], ['0', 'Numpad0'],
    ['Insert', 'Numpad0'], ['-', 'Equal'], ['*', 'Minus'], ['+', 'Digit4'], ['_', 'Minus'], ['k'], ['1']];
  for (const [key, code] of keys) {
    for (const mods of [{ control: true }, { meta: true }, { control: true, shift: true }, { control: true, alt: true }, {}]) {
      const i = Object.assign({ type: 'keyDown', key, code }, mods);
      // zoomKey Shift'i yok sayıyor, harf ve rakamda biz saymıyoruz: yalnız noktalamada karşılaştır
      if (mods.shift && (/^[0-9a-z]$/i.test(key) || /^Numpad\d$/.test(code || ''))) continue;
      assert.strictEqual(dirOf(i), U.zoomKey(i), JSON.stringify(i));
    }
  }
  assert.strictEqual(dirOf({ type: 'keyUp', key: '+', control: true }), null);
});

test('bileşim: düzenden bağımsız tuş adları', () => {
  assert.strictEqual(HK.chordOf({ key: ' ' }), 'Space');
  assert.strictEqual(HK.chordOf({ key: 'Shift' }), null, 'yalnız değiştirici');
  assert.strictEqual(HK.chordOf({ key: 'Control', ctrlKey: true }), null);
  assert.strictEqual(HK.chordOf({ key: '?', shiftKey: true }), '?', 'noktalama Shift taşır');
  assert.strictEqual(HK.chordOf({ key: '+', shiftKey: true, code: 'Digit4' }), 'Plus', 'Türkçe Q Shift+4');
  assert.strictEqual(HK.chordOf({ key: 'L', shiftKey: true }), 'Shift+L', 'harfte Shift kalır');
  assert.strictEqual(HK.chordOf({ key: 'ş', ctrlKey: true }), 'Ctrl+Ş');
  assert.strictEqual(HK.chordOf({ key: 'İ', shiftKey: true }), 'Shift+I', 'Türkçe Shift+i');
  assert.strictEqual(HK.chordOf({ key: '¡', altKey: true, code: 'Digit1' }), 'Alt+1', 'macOS Option+1');
  assert.strictEqual(HK.chordOf({ key: 'å', altKey: true, code: 'KeyA' }), 'Alt+A');
  assert.strictEqual(HK.chordOf({ key: 'End', code: 'Numpad1' }), '1', 'NumLock kapalı');
  assert.strictEqual(HK.parseChord('cmd+shift+q'), 'Ctrl+Shift+Q');
  assert.strictEqual(HK.parseChord('Ctrl++'), 'Ctrl+Plus');
  assert.strictEqual(HK.parseChord('Shift+Ctrl+Alt+escape'), 'Ctrl+Alt+Shift+Escape');
  assert.strictEqual(HK.parseChord('Ctrl+Hyper+A'), null);
  assert.strictEqual(HK.parseChord(''), null);
  assert.strictEqual(HK.label('Ctrl+Plus'), 'Ctrl + +');
  assert.strictEqual(HK.label('Ctrl+Alt+Shift+Q', true), 'Cmd+Option+Shift+Q');
  assert.strictEqual(HK.keyText('Boşluk Tuşu', () => 'Space'), 'Space');
  assert.deepStrictEqual(HK.parts('Space'), ['Boşluk Tuşu']);
  // Tuş adları çeviriye verilmez: sözlükte "Alt" Türkçe sözcük ("Bottom")
  const en = (s) => ({ Alt: 'Bottom', End: 'Finish', 'Boşluk Tuşu': 'Space' }[s] || s);
  assert.strictEqual(HK.label('Alt+Space', false, en), 'Alt+Space');
  assert.strictEqual(HK.label('Ctrl+End', false, en), 'Ctrl+End');
  for (const f of ['src/admin/hotkeys-panel.js', 'src/admin/shortcuts-help.js']) assert.ok(!/el\('kbd', \{ text: tr\(k\) \}\)/.test(read(f)), f);
});

test('kullanıcı kaydı: değiştir, kaldır, varsayılana dön', () => {
  let ov = HK.addChord({}, 'blackout', 'Ctrl+B');
  assert.deepStrictEqual(ov, { blackout: ['Space', 'Ctrl+B'] });
  ov = HK.removeChord(ov, 'blackout', 'Space');
  assert.deepStrictEqual(ov, { blackout: ['Ctrl+B'] });
  assert.strictEqual(HK.match({ key: ' ' }, ov), null, 'eski tuş artık karartmıyor');
  assert.strictEqual(HK.match({ key: 'b', ctrlKey: true }, ov), 'blackout');
  // Kaldırılan tuş: boş liste
  ov = HK.removeChord(ov, 'snapshot', 'Ctrl+S');
  assert.deepStrictEqual(ov.snapshot, []);
  assert.strictEqual(HK.match({ key: 's', ctrlKey: true }, ov), null);
  assert.strictEqual(HK.primary('snapshot', ov), '');
  ov = HK.resetAction(ov, 'snapshot');
  assert.strictEqual(HK.match({ key: 's', ctrlKey: true }, ov), 'snapshot');
  // Bağlanan eylem tuşu
  ov = HK.addChord(ov, 'mdNext', 'Ctrl+Alt+N');
  assert.strictEqual(HK.match({ key: 'n', ctrlKey: true, altKey: true, code: 'KeyN' }, ov), 'mdNext');
  assert.strictEqual(HK.primary('record', ov), 'Ctrl+R');
});

test('temizleme: bilinmeyen, geçersiz, ayrılmış, yinelenen ve varsayılanla aynı atılır', () => {
  assert.deepStrictEqual(HK.clean({
    blackout: ['Ctrl+B', 'ctrl+b', 'Tab', 'Alt+F4', 'Nope+X'],
    snapshot: ['Ctrl+S'],
    zz: ['A'],
    record: 'Ctrl+R',
  }), { blackout: ['Ctrl+B'] });
  assert.deepStrictEqual(HK.clean(null), {});
  assert.deepStrictEqual(HK.clean([]), {});
  // Kurtarmanın son tuşu kaldırılamaz; boş liste dosyada olsa da varsayılan geçerli
  let ov = HK.setKeys({}, 'rescue', ['Ctrl+Shift+Q']);
  assert.deepStrictEqual(HK.removeChord(ov, 'rescue', 'Ctrl+Shift+Q'), ov);
  assert.deepStrictEqual(HK.keysOf('rescue', { rescue: [] }), HK.ACTIONS.find((a) => a.id === 'rescue').keys);
  ov = HK.addChord({}, 'search', 'Tab');
  assert.deepStrictEqual(ov, {}, 'Tab atanamaz');
});

test('çakışma: yalnız aynı yerde çalışan eylemler arasında', () => {
  assert.deepStrictEqual(HK.conflicts({}), [], 'varsayılanlar çakışmıyor');
  // Panel ve çıkış penceresi ayrı yer: Ctrl+F hem aramada hem kurtarmada olabilir
  assert.strictEqual(HK.owner('Ctrl+F', {}, 'rescue'), null);
  // Her yerde çalışan eylem paneldekiyle çakışır
  assert.strictEqual(HK.owner('Ctrl+K', {}, 'blackout'), 'searchAll');
  assert.strictEqual(HK.owner('Escape', {}, 'snapshot'), 'closeOutput');
  assert.strictEqual(HK.owner('F1', {}, 'mdNext'), 'liveCue1');
  const ov = HK.addChord({}, 'mdNext', 'Ctrl+K');
  assert.deepStrictEqual(HK.conflicts(ov), [
    { chord: 'Ctrl+K', ids: ['searchAll', 'mdNext'] },
    { chord: 'Ctrl+K', ids: ['mdSpriteClear', 'mdNext'] },
  ]);
  // Düzenleyiciler yalnız kendi içinde: zaman çizelgesinin Ctrl+K'si aramayla çakışmaz
  assert.strictEqual(HK.owner('Ctrl+K', {}, 'tlUndo'), 'tlSplit');
  assert.strictEqual(HK.owner('Ctrl+K', {}, 'leUndo'), null);
  assert.strictEqual(HK.owner('Ctrl+F', {}, 'tlUndo'), null);
  assert.strictEqual(HK.owner('Ctrl+A', {}, 'shCopy'), 'shSelectAll');
});

test('düzenleyici kısayolları: kayıt boşken eski tuşlar aynı eylemi tetikler', () => {
  const rows = [
    // Zaman çizelgesi (timeline-panel onEditorKey, timeline-audio key)
    [{ key: ' ' }, 'timeline', 'tlTogglePlay'], [{ key: 'Enter' }, 'timeline', 'tlGo'],
    [{ key: 'j' }, 'timeline', 'tlShuttleBack'], [{ key: 'k' }, 'timeline', 'tlShuttleStop'], [{ key: 'l' }, 'timeline', 'tlShuttleFwd'],
    [{ key: 'L', shiftKey: true }, 'timeline', 'tlLoop'], [{ key: 'Home' }, 'timeline', 'tlStart'], [{ key: 'End' }, 'timeline', 'tlEnd'],
    [{ key: 'z', ctrlKey: true }, 'timeline', 'tlUndo'], [{ key: 'y', ctrlKey: true }, 'timeline', 'tlRedo'], [{ key: 'Z', ctrlKey: true, shiftKey: true }, 'timeline', 'tlRedo'],
    [{ key: 'd', ctrlKey: true }, 'timeline', 'tlDuplicate'], [{ key: 'c', metaKey: true }, 'timeline', 'tlCopy'], [{ key: 'x', ctrlKey: true }, 'timeline', 'tlCut'], [{ key: 'v', ctrlKey: true }, 'timeline', 'tlPaste'],
    [{ key: 's' }, 'timeline', 'tlSplit'], [{ key: 'k', ctrlKey: true }, 'timeline', 'tlSplit'],
    [{ key: 'Delete' }, 'timeline', 'tlDelete'], [{ key: 'Backspace' }, 'timeline', 'tlDelete'], [{ key: 'Delete', shiftKey: true }, 'timeline', 'tlRippleDelete'],
    [{ key: 'ArrowLeft' }, 'timeline', 'tlNudgeLeft'], [{ key: 'ArrowRight' }, 'timeline', 'tlNudgeRight'],
    [{ key: 'ArrowLeft', shiftKey: true }, 'timeline', 'tlBarLeft'], [{ key: 'ArrowRight', altKey: true }, 'timeline', 'tlFrameRight'],
    [{ key: 'ArrowUp' }, 'timeline', 'tlTrackUp'], [{ key: 'ArrowDown' }, 'timeline', 'tlTrackDown'],
    [{ key: '+', shiftKey: true }, 'timeline', 'tlZoomIn'], [{ key: '=' }, 'timeline', 'tlZoomIn'], [{ key: '-' }, 'timeline', 'tlZoomOut'], [{ key: '_', shiftKey: true }, 'timeline', 'tlZoomOut'],
    [{ key: '0' }, 'timeline', 'tlFit'], [{ key: 'Z', shiftKey: true }, 'timeline', 'tlFit'], [{ key: 'z' }, 'timeline', 'tlZoomSel'],
    [{ key: 'm' }, 'timeline', 'tlMarker'], [{ key: 'i' }, 'timeline', 'tlLoopIn'], [{ key: 'o' }, 'timeline', 'tlLoopOut'],
    [{ key: 'a', ctrlKey: true }, 'timeline', 'tlSelectAll'], [{ key: 'r' }, 'timeline', 'tlRecord'], [{ key: 'f' }, 'timeline', 'tlFull'], [{ key: '?', shiftKey: true }, 'timeline', 'tlHelp'],
    // Düzen editörü
    [{ key: 'F1' }, 'layout', 'leKeys'], [{ key: 'a', ctrlKey: true }, 'layout', 'leSelectAll'], [{ key: 'z', ctrlKey: true }, 'layout', 'leUndo'],
    [{ key: 'y', ctrlKey: true }, 'layout', 'leRedo'], [{ key: 'Z', ctrlKey: true, shiftKey: true }, 'layout', 'leRedo'],
    [{ key: '+', shiftKey: true }, 'layout', 'leGrow'], [{ key: '=' }, 'layout', 'leGrow'], [{ key: '-' }, 'layout', 'leShrink'], [{ key: '_', shiftKey: true }, 'layout', 'leShrink'],
    [{ key: 'h' }, 'layout', 'leHide'], [{ key: 'l' }, 'layout', 'leLock'],
    // Şekil listesi
    [{ key: 'Delete' }, 'shape', 'shDelete'], [{ key: 'Backspace' }, 'shape', 'shDelete'], [{ key: 'c', ctrlKey: true }, 'shape', 'shCopy'],
    [{ key: 'v', ctrlKey: true }, 'shape', 'shPaste'], [{ key: 'D', ctrlKey: true }, 'shape', 'shDuplicate'], [{ key: 'g', ctrlKey: true }, 'shape', 'shGroup'],
    [{ key: 'G', ctrlKey: true, shiftKey: true }, 'shape', 'shUngroup'], [{ key: 'a', ctrlKey: true }, 'shape', 'shSelectAll'],
    // MilkDrop sprite kipi (çıkış penceresi)
    [{ key: 'k' }, 'output', 'mdSpriteLaunchMode'], [{ key: 'K', shiftKey: true }, 'output', 'mdSpriteKillMode'], [{ key: 'k', ctrlKey: true }, 'output', 'mdSpriteClear'],
  ];
  for (const [input, scope, want] of rows) assert.strictEqual(HK.match(input, {}, scope), want, scope + ' ' + JSON.stringify(input));
  // Düzenleyici tuşları panelde ve başka düzenleyicide çalışmaz
  assert.strictEqual(HK.match({ key: 'm' }, {}, 'panel'), null);
  assert.strictEqual(HK.match({ key: 'h' }, {}, 'timeline'), null);
  assert.strictEqual(HK.match({ key: 'k' }, {}, 'panel'), null);
  // Değiştirilen tuş eskisinin yerine geçer; kaldırılan tuş çalışmaz
  const ov = HK.setKeys(HK.setKeys({}, 'tlSplit', ['B']), 'leHide', []);
  assert.strictEqual(HK.match({ key: 'b' }, ov, 'timeline'), 'tlSplit');
  assert.strictEqual(HK.match({ key: 's' }, ov, 'timeline'), null);
  assert.strictEqual(HK.match({ key: 'h' }, ov, 'layout'), null);
  // Düzenleyici listeleri etkin tuşları gösterir; ? penceresi onları ayrıca listelemez
  const rowsTl = HK.rows('timeline', ov, false, (x) => x);
  assert.ok(rowsTl.some((r) => r[2] === 'tlSplit' && r[0] === 'B'));
  assert.ok(!HK.rows('layout', ov, false, (x) => x).some((r) => r[2] === 'leHide'));
  assert.ok(!HK.groups({}, false).some((g) => /Zaman Çizelgesi|Düzen Editörü|Şekil Düzenleyici/.test(g.title)));
});

test('sprite kipi atanan tuşla açılır, kipin içinde rakam rakamdır', () => {
  const S = require('../src/shared/milkdrop-sprites.js');
  const go = (st, e, ov) => S.spriteKey(st, { key: e.key, shift: !!e.shiftKey, ctrl: !!e.ctrlKey, act: HK.match(e, ov, 'output') });
  let r = go({}, { key: 'k' }, {});
  assert.deepStrictEqual(r.st, { mode: 'launch', digits: '' });
  r = go(r.st, { key: '0' }, {});
  r = go(r.st, { key: '7' }, {});
  assert.deepStrictEqual(r.cmd, { op: 'launch', num: '07' });
  const ov = HK.setKeys({}, 'mdSpriteLaunchMode', ['5']);
  assert.strictEqual(go({}, { key: 'k' }, ov).used, false, 'eski tuş artık kip açmıyor');
  r = go({}, { key: '5' }, ov);
  assert.strictEqual(r.st.mode, 'launch');
  r = go(r.st, { key: '5' }, ov);
  assert.strictEqual(r.st.digits, '5', 'kipin içinde 5 rakamdır, kipi yeniden açmaz');
  assert.strictEqual(go({}, { key: 'Escape' }, {}).used, false, 'kip kapalıyken Esc pencerenin');
  // Kayıt yoksa (eski çağrı) MilkDrop'un K tuşları
  assert.strictEqual(S.spriteKey({}, { key: 'K', shift: true }).st.mode, 'kill');
  const vis = read('src/visualizer/visualizer.js');
  assert.match(vis, /const act = H \? H\.match\(e, hotkeysOf \? hotkeysOf\(\) : null, 'output'\) : undefined;/);
  assert.match(read('src/visualizer/index.html'), /<script src="\.\.\/shared\/hotkeys\.js"><\/script>\s*<script src="\.\.\/shared\/milkdrop-sprites\.js">/);
});

test('düzenleyiciler kayıttan okur', () => {
  const tl = read('src/admin/timeline-panel.js');
  assert.match(tl, /const act = H && !H\.capturing \? H\.match\(e, hotkeyOv\(\), 'timeline'\) : null;/);
  assert.match(tl, /AU\.key\(e, act\)/);
  assert.ok(!/low === 'j'|low === 'k'|low === 'm'/.test(tl), 'zaman çizelgesinde sabit harf kalmadı');
  const au = read('src/admin/timeline-audio.js');
  assert.match(au, /function key\(e, act\)/);
  const le = read('src/admin/layout-editor.js');
  assert.match(le, /H\.match\(e, hotkeyOv\(\), 'layout'\)/);
  assert.match(le, /shortcutRows\(\)\.map/);
  const sp = read('src/admin/scene-panels.js');
  assert.match(sp, /HK\.match\(e, hotkeyOv\(\), 'shape'\)/);
  const panel = read('src/admin/hotkeys-panel.js');
  for (const g of ['Zaman Çizelgesi', 'Düzen Editörü', 'Şekil Düzenleyici']) assert.ok(panel.includes("'" + g + "':"), g);
});

test('panel izinleri bileşime göre', () => {
  const el = (tag, extra) => Object.assign({ tagName: tag, getAttribute: () => null }, extra || {});
  const btn = el('BUTTON');
  const text = el('INPUT', { type: 'text' });
  const range = el('INPUT', { type: 'range' });
  assert.strictEqual(HK.panelAllows('blackout', btn, { chord: 'Space' }), false, 'Boşluk düğmenin');
  assert.strictEqual(HK.panelAllows('blackout', btn, { chord: 'Space', pointerFocus: true }), true);
  assert.strictEqual(HK.panelAllows('blackout', btn, { chord: 'Ctrl+B' }), true, 'Ctrl+B düğmede de karartır');
  assert.strictEqual(HK.panelAllows('mdNext', btn, { chord: 'M' }), true, 'düğme harf kullanmıyor');
  assert.strictEqual(HK.panelAllows('mdNext', text, { chord: 'M' }), false, 'yazı alanına harf yazılır');
  assert.strictEqual(HK.panelAllows('mdNext', text, { chord: 'Ctrl+M' }), false);
  assert.strictEqual(HK.panelAllows('mdNext', range, { chord: 'Ctrl+M' }), true);
  assert.strictEqual(HK.panelAllows('mdNext', range, { chord: 'Enter' }), false, 'kaydırıcı odağında Enter');
  assert.strictEqual(HK.isPlain('M'), true);
  assert.strictEqual(HK.isPlain('Shift+M'), true);
  assert.strictEqual(HK.isPlain('F5'), false);
  assert.strictEqual(HK.isPlain('Ctrl+M'), false);
  assert.strictEqual(HK.isControlKey('Space'), true);
  assert.strictEqual(HK.isControlKey('ArrowLeft'), true);
  assert.strictEqual(HK.isControlKey('Ctrl+ArrowLeft'), false);
  assert.strictEqual(HK.isControlKey('M'), false);
});

test('atanabilir eylemler MIDI/OSC hedefleriyle aynı', () => {
  const src = read('src/admin/control.js');
  const block = src.slice(src.indexOf('const TARGETS = Schema.SLIDERS.concat(['), src.indexOf(']);', src.indexOf('const TARGETS')));
  const ids = [...block.matchAll(/\{ action: '([A-Za-z]+)', label: '([^']+)' \}/g)].map((m) => [m[1], m[2]]);
  assert.ok(ids.length > 20);
  const own = new Set(['blackout', 'previewTake']);
  assert.deepStrictEqual(HK.CONTROL_ACTIONS, ids.filter(([id]) => !own.has(id)));
  for (const id of own) assert.ok(HK.ACTIONS.some((a) => a.id === id), id);
  const admin = read('src/admin/admin.js');
  assert.match(admin, /if \(HK && HK\.CONTROL_ACTIONS\.some\(\(c\) => c\[0\] === action\)\) \{/);
});

test('kısayol listesi değiştirilen tuşları gösterir', () => {
  const rows = (ov) => HK.groups(ov).flatMap((g) => g.keys.map((r) => g.title + ': ' + [r.keys].concat(r.alts).map((k) => k.join('+')).join(' / ')));
  const def = rows({});
  assert.ok(def.includes('Panel: Alt+1…5'));
  assert.ok(def.includes('Canlı Sayfası: F1…F12'));
  assert.ok(def.includes('Panel: Ctrl+Y / Ctrl+Shift+Z'));
  assert.ok(!def.some((r) => r.startsWith('Atanabilir')), 'bağlanmamış eylem listede yok');
  const ov = HK.addChord(HK.setKeys({}, 'page2', ['Alt+L']), 'mdNext', 'Ctrl+Alt+N');
  const changed = rows(ov);
  assert.ok(changed.includes('Panel: Alt+1') && changed.includes('Panel: Alt+L'), 'seri açılıyor');
  assert.ok(changed.includes('Atanabilir Eylemler: Ctrl+Alt+N'));
  assert.ok(rows(HK.setKeys({}, 'blackout', [])).every((r) => !r.includes('Boşluk Tuşu')));
  assert.deepStrictEqual(HK.groups({}, true)[1].keys.find((r) => r.text.startsWith('Sayfa')).keys, ['Option', '1…5']);
});

test('her metin çevrilmiş', () => {
  const i18n = read('src/shared/i18n.js');
  const has = (s) => i18n.includes("'" + s.replace(/'/g, "\\'") + "':");
  const same = new Set(['Panel', 'Tab, Shift+Tab', 'Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A, Ctrl+Z', 'Alt+F4, Alt+Tab, Ctrl+Alt+Delete, Ctrl+Shift+Esc', '0…9, *, Delete', 'Tab, Esc']);
  const texts = new Set();
  HK.ACTIONS.forEach((a) => { texts.add(a.text); texts.add(a.group); if (a.label) texts.add(a.label); });
  HK.FIXED.forEach((f) => { texts.add(f.keys); texts.add(f.text); });
  Object.values(HK.RESERVED).forEach((t) => texts.add(t));
  for (const t of texts) if (!same.has(t)) assert.ok(has(t), 'çevirisi yok: ' + t);
  const panel = read('src/admin/hotkeys-panel.js');
  for (const m of panel.matchAll(/tr\('([^']+)'\)/g)) assert.ok(has(m[1]), 'panel metni çevrilmemiş: ' + m[1]);
  for (const s of ['Kayıt başladı. Durdurmak için {k}.', 'Kapatma tuşu kapalı (Kaza Koruması). Kapatmak için Kapat düğmesini ya da {k} kullanın.', 'Kısayolları Düzenle']) assert.ok(has(s), s);
});

test('bağlantılar: ana süreç, panel, ayar ve önizleme', () => {
  const main = read('src/main/main.js');
  assert.match(main, /const hotkeyOverrides = \(\) => \(currentConfig && currentConfig\.hotkeys\) \|\| null;/);
  assert.match(main, /ipcMain\.on\('hotkeys:capture', \(e, on\) => \{ hotkeyCapture = !!on; \}\);/);
  assert.match(main, /if \(input\.type !== 'keyDown' \|\| hotkeyCapture\) return;\s*const a = hotkeys\.match\(input, hotkeyOverrides\(\), 'panel'\);/);
  assert.match(main, /const out = hotkeys\.match\(input, ov, 'output'\);/);
  assert.ok(!/key === 'f11'|isRescue/.test(main), 'sabit tuş denetimi kalmadı');
  assert.ok(read('src/main/preload-admin.js').includes("hotkeyCapture: (on) => ipcRenderer.send('hotkeys:capture', !!on),"));
  const admin = read('src/admin/admin.js');
  assert.match(admin, /\{ type: 'hotkeys', group: 'Kısayollar', keywords: \[/);
  assert.match(admin, /case 'hotkeys':\s*return window\.SVHotkeysPanel \? window\.SVHotkeysPanel\.panel\(\) : null;/);
  // Bildirimler etkin tuşu yazar
  assert.match(admin, /HK\.primary\('record', cfg\.hotkeys, PLATFORM\.isMac, tr\)/);
  assert.match(admin, /HK\.primary\('rescue', cfg\.hotkeys, PLATFORM\.isMac, tr\)/);
  assert.match(admin, /keyOf\('undo'\)/);
  const html = read('src/admin/index.html');
  assert.ok(html.indexOf('<script src="hotkeys-panel.js"></script>') > 0);
  assert.ok(html.indexOf('<script src="hotkeys-panel.js"></script>') < html.indexOf('<script src="admin.js"></script>'));
  // Uygulama tercihi: önizleme kipinde iki tarafta ortak, varsayılan boş
  assert.ok(require('../src/shared/program-draft.js').SHARED_KEYS.includes('hotkeys'));
  const saved = global.window;
  global.window = {};
  try {
    delete require.cache[require.resolve('../src/shared/defaults.js')];
    require('../src/shared/defaults.js');
    assert.deepStrictEqual(global.window.SV.defaultConfig().hotkeys, {});
  } finally {
    if (saved === undefined) delete global.window; else global.window = saved;
  }
  assert.strictEqual(require('../src/shared/mcp.js').PATH_GROUPS.hotkeys, 'never');
  // Tuş kaydı sürerken panel kısayolları susar
  const panel = read('src/admin/hotkeys-panel.js');
  assert.match(panel, /H\.capturing = true;\s*if \(window\.api && window\.api\.hotkeyCapture\) window\.api\.hotkeyCapture\(true\);/);
  for (const f of ['src/admin/admin.js', 'src/admin/live-shell.js', 'src/admin/scene-shell.js', 'src/admin/preview-mode.js']) {
    assert.ok(/HK\.capturing/.test(read(f)), 'kayıt sırasında susmuyor: ' + f);
  }
});

test('tuş kaydı: başka yere tıklamak kaydı bitirir', () => {
  // Arama kutusuna tıklayıp yazınca ilk harf eyleme atanıyordu
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/admin/hotkeys-panel.js'), 'utf8');
  assert.match(src, /window\.addEventListener\('pointerdown', away, true\)/);
  assert.match(src, /window\.removeEventListener\('pointerdown', capture\.away, true\)/);
});
