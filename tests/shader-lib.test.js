'use strict';
/* Studio kod araçları: koddan kaydırıcı (#406), hazır GLSL parçaları (#407), dosya izleme (#408).
   Parçaların gerçek GPU'da derlendiği ayrıca uygulama içinde denendi; burada bağımlılık,
   yer ve ad çakışması denetleniyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const L = require('../src/shared/shader-lib.js');

const MAIN = 'void mainImage(out vec4 o, in vec2 p){ o = vec4(uA); }';

test('uniform satırı kaydırıcı, renk ve anahtar olur; yorumdaki aralık, varsayılan, adım ve etiket okunur', () => {
  const src = ['uniform float uFogDepth;', 'uniform float uZoom; // -2..4 = 1.5 / 0.1 Yakınlık', 'uniform vec3 uTint; // = #FF8800 Renk',
    'uniform vec3 uBase = vec3(1.0, 0.0, 0.5);', 'uniform bool uInv; // = true', 'uniform float uA = 3.0, uB;', MAIN].join('\n');
  const c = Object.fromEntries(L.syncControls(src, []).controls.map((x) => [x.name, x]));
  assert.deepStrictEqual(Object.keys(c), ['uFogDepth', 'uZoom', 'uTint', 'uBase', 'uInv', 'uA', 'uB']);
  assert.deepStrictEqual([c.uFogDepth.label, c.uFogDepth.min, c.uFogDepth.max, c.uFogDepth.default, c.uFogDepth.step], ['Fog Depth', 0, 1, 0.5, 0.01]);
  assert.deepStrictEqual([c.uZoom.label, c.uZoom.min, c.uZoom.max, c.uZoom.default, c.uZoom.step], ['Yakınlık', -2, 4, 1.5, 0.1]);
  assert.deepStrictEqual([c.uTint.type, c.uTint.default, c.uTint.label], ['color', '#ff8800', 'Renk']);
  assert.strictEqual(c.uBase.default, '#ff0080');
  assert.deepStrictEqual([c.uInv.type, c.uInv.default], ['toggle', true]);
  assert.deepStrictEqual([c.uA.default, c.uA.max], [3, 6]);
});

test('yorumdaki, ayrılmış ve desteklenmeyen bildirimler denetim olmaz', () => {
  const src = '// uniform float uX;\n/* uniform float uY;\n */\nuniform float iTime;\nuniform float sv_bass;\nuniform sampler2D uS;\nuniform vec2 uV;\nuniform int uN;\n' + MAIN;
  assert.deepStrictEqual(L.syncControls(src, []), { controls: [], changed: false });
});

test('panelde yapılan ayar bildirim değişene dek kalır; silinen bildirimin denetimi gider, elle eklenen kalır', () => {
  const src = 'uniform float uA; // 0..2 = 1\n' + MAIN;
  const hand = { name: 'uHand', label: 'El', type: 'slider', min: 0, max: 9, step: 1, default: 4 };
  let list = L.syncControls(src, [hand]).controls;
  list[1].default = 1.7;
  list[1].label = 'Benim adım';
  let r = L.syncControls(src, list);
  assert.strictEqual(r.changed, false);
  assert.strictEqual(r.controls[1].default, 1.7);
  r = L.syncControls(src.replace('0..2', '0..5'), list);
  assert.deepStrictEqual([r.changed, r.controls[1].max, r.controls[1].default], [true, 5, 1]);
  r = L.syncControls(MAIN, list);
  assert.deepStrictEqual(r.controls, [hand]);
  // Elle eklenmiş olanı sonradan kodda bildirmek ayarlarını bozmaz
  r = L.syncControls('uniform float uHand;\n' + MAIN, [hand]);
  assert.deepStrictEqual([r.controls[0].max, r.controls[0].default], [9, 4]);
});

test('çizici: denetimi olan bildirim örtülür, satır ve uzunluk aynı kalır', () => {
  const src = 'uniform float uA; // 0..2\n// uniform float uA;\nuniform float uA,\n  uB;\nuniform float uC;\n' + MAIN;
  const out = L.blankDeclared(src, [{ name: 'uA', type: 'slider' }, { name: 'uB' }]);
  assert.strictEqual(out.length, src.length);
  assert.strictEqual(out.split('\n').length, src.split('\n').length);
  assert.ok(!/uniform float uA;/.test(L.maskComments(out)));
  assert.ok(!/uB;/.test(out));
  assert.ok(/uniform float uC;/.test(out), 'denetimi olmayan bildirime dokunulmaz');
  // Tür uyuşmuyorsa örtülmez: hata kullanıcıya görünsün
  assert.ok(/uniform float uA/.test(L.blankDeclared('uniform float uA;', [{ name: 'uA', type: 'color' }])));
  assert.strictEqual(L.blankDeclared(MAIN, [{ name: 'uA' }]), MAIN);
  const host = fs.readFileSync(path.join(__dirname, '../src/visualizer/modes/shaderhost.js'), 'utf8');
  assert.strictEqual(host.split('userCode = this._ownCode(userCode, controls);').length - 1, 2, 'iki derleme yolu da');
});

test('hazır parçalar: gerekenlerden sonra gelir, ikinci kez eklenmez, mainImage ile yorumunun üstüne girer', () => {
  const src = '// başlık\n\nfloat z;\n// ana\n' + MAIN;
  const r = L.insertSnippet(src, 'fbm');
  assert.deepStrictEqual(r.added, ['hash21', 'valueNoise', 'fbm']);
  assert.ok(r.text.indexOf('float hash21') < r.text.indexOf('float valueNoise') && r.text.indexOf('float valueNoise') < r.text.indexOf('float fbm'));
  assert.ok(r.text.indexOf('float fbm') < r.text.indexOf('// ana') && r.text.indexOf('float z;') < r.text.indexOf('float hash21'));
  assert.ok(r.text.slice(r.start, r.end).startsWith('//') && r.text.slice(r.start, r.end).endsWith('}'));
  assert.deepStrictEqual(L.insertSnippet(r.text, 'fbm').added, []);
  assert.deepStrictEqual(L.insertSnippet(r.text, 'cellNoise').added, ['hash22', 'cellNoise']);
  const multi = '//@pass A\n' + MAIN + '\n//@pass image\n' + MAIN;
  const m = L.insertSnippet(multi, 'rot2');
  assert.ok(m.text.startsWith('// ') && m.text.indexOf('mat2 rot2') < m.text.indexOf('//@pass A'), 'ortak bölüme');
});

test('her parça kendi adıyla tanımlı, gerekenleri listede; kullandığı başka parça gerekenlerde yazılı', () => {
  const ids = L.SNIPPETS.map((s) => s.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const s of L.SNIPPETS) {
    assert.ok(new RegExp('^(float|vec2|vec3|mat2) ' + s.id + '\\(', 'm').test(s.code), s.id);
    const used = ids.filter((k) => k !== s.id && new RegExp('\\b' + k + '\\(').test(s.code));
    assert.deepStrictEqual(used, s.needs || [], s.id);
  }
});

test('hazır parçaların adı, grubu ve açıklaması İngilizcede var', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/shared/i18n.js'), 'utf8');
  const has = (t) => src.includes("'" + t.replace(/'/g, "\\'") + "':");
  for (const s of L.SNIPPETS) {
    for (const t of [s.label, s.group, ...[...s.code.matchAll(/^\/\/ (.*)$/gm)].map((m) => m[1])]) assert.ok(has(t), s.id + ': ' + t);
  }
});

test('dosya izleme: değişiklik bir kez, silinip gelen dosya, büyük dosya', () => {
  const { createWatcher, MAX } = require('../src/main/shader-file.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-shader-'));
  const f = path.join(dir, 'a.glsl');
  const got = [];
  const w = createWatcher({ send: (d) => got.push(d), interval: 60000 });
  try {
    assert.deepStrictEqual(w.start(f, 'bir\n'), { ok: true, name: 'a.glsl', text: 'bir\n' });
    w.check();
    assert.strictEqual(got.length, 0, 'değişmeyen dosya bildirilmez');
    fs.writeFileSync(f, '\uFEFFiki\r\n');
    w.check();
    w.check();
    assert.deepStrictEqual(got, [{ text: 'iki\n' }]);
    fs.unlinkSync(f);
    w.check();
    w.check();
    assert.strictEqual(got.length, 2);
    assert.ok(got[1].error);
    fs.writeFileSync(f, 'iki\n');
    w.check();
    assert.deepStrictEqual(got[2], { text: 'iki\n' }, 'geri gelen dosya aynı olsa da bildirilir');
    w.stop();
    fs.writeFileSync(f, 'üç');
    w.check();
    assert.strictEqual(got.length, 3);
    fs.writeFileSync(f, Buffer.alloc(MAX + 1, 32));
    assert.deepStrictEqual(w.start(f), { ok: false, error: 'FILE_TOO_LARGE' });
    assert.strictEqual(w.watching(), null);
  } finally {
    w.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
