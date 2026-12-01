'use strict';
/* İKİ PANEL HATASI (kullanıcı raporu 2026-12-01).
   1) Metin katmanının "Yazı Metni" kutusu kayan yazı ya da kaydırma açılınca, başka katmana
      geçip dönünce boş görünüyordu (yazı ayarda ve ekranda duruyordu). Panelin el() yardımcısı
      value'yu setAttribute ile yazıyordu; <textarea> değerini öznitelikten almaz.
   2) Stüdyo'da hatalı satırın kırmızı bandı bir önceki satıra kayıyordu: satır yüksekliği
      scrollHeight / satır sayısıydı (dolgular dahil) ve üst dolgu eklenmiyordu. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

// admin.js'teki el() gövdesi en küçük DOM taklidiyle çalıştırılır
function loadEl() {
  const src = read('src/admin/admin.js');
  const start = src.indexOf('  function el(tag, props, kids) {');
  assert.ok(start > 0, 'el() bulundu');
  let depth = 0;
  let end = start;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  const body = src.slice(start, end);
  const boolStart = src.indexOf('const BOOL_ATTRS');
  const boolLine = src.slice(boolStart, src.indexOf(';', boolStart) + 1);
  const make = (tag) => ({
    tagName: tag.toUpperCase(), attrs: {}, kids: [], value: '', defaultValue: '', className: '', textContent: '',
    setAttribute(k, v) { this.attrs[k] = String(v); }, removeAttribute(k) { delete this.attrs[k]; },
    addEventListener() {}, appendChild(c) { this.kids.push(c); }, append() {}, insertBefore() {},
  });
  const document = { createElement: make, createTextNode: (t) => ({ text: t }) };
  // eslint-disable-next-line no-new-func
  return new Function('document', 'window', boolLine + '\n' + body + '\nreturn el;')(document, { SVIcons: null });
}

test('el(): textarea değeri özelliğe yazılır; input özniteliği değişmez', () => {
  const el = loadEl();
  const ta = el('textarea', { class: 'p-in txt-area', value: 'MERHABA' });
  assert.strictEqual(ta.value, 'MERHABA', 'kutu metni gösterir');
  assert.strictEqual(ta.defaultValue, 'MERHABA');
  assert.ok(!('value' in ta.attrs), 'öznitelik yazılmaz');
  assert.strictEqual(el('textarea', { value: undefined }).value, '');
  const inp = el('input', { type: 'text', value: 'abc' });
  assert.strictEqual(inp.attrs.value, 'abc', 'input eskisi gibi');
});

test('Stüdyo hata bandı: satır yüksekliği ve üst dolgu stilden; MilkDrop kaydırması da', () => {
  const s = read('src/admin/studio.js');
  assert.doesNotMatch(s, /const lineH = ta\.scrollHeight \/ Math\.max/);
  assert.match(s, /errLine\.style\.top = padTop \+ \(compileState\.line - 1\) \* lineH - ta\.scrollTop \+ 'px';/);
  assert.match(s, /let lineH = parseFloat\(cs\.lineHeight\);/);
  const m = read('src/admin/milkdrop-editor.js');
  assert.doesNotMatch(m, /const lh = ta\.scrollHeight \/ Math\.max/);
});
