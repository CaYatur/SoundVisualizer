/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PANEL STİLİNDE ÖLÜ BİLDİRİM DENETİMİ.

   Panel beş stil dosyasını sırayla yüklüyor (admin, studio, bridge, shell, pages).
   v3'ün tabanı v4 katmanlarının altında kalmıştı: aynı seçici için aynı özellik
   sonraki dosyada yeniden yazılınca öncekinin hiçbir etkisi kalmıyor ama okuyan
   onu geçerli sanıyor; yeni bir bileşende hangi kuralın kazanacağı tahmin
   edilemiyordu (ölçüldü: 9608 bildirimin 404'ü ölüydü, 230 seçici birden çok
   dosyada). Bu araç onları bulur:

     node scripts/css-dead.js           # sayım
     node scripts/css-dead.js --list    # liste
     node scripts/css-dead.js --write   # sil (görünüm değişmez)

   Ölü sayılma: aynı bağlam (@media / @supports zinciri) ve aynı seçicide DAHA
   SONRA aynı özellik yazılmış (aynı özgüllük, sonraki kazanır); seçici
   listesindeki her seçici için. !important, yerine geçen !important değilse
   ölü değildir. Aynı kural bloğundaki tekrar (eski motor için yedek, ör.
   `overflow: hidden; overflow: clip;`) ölü sayılmaz. @keyframes / @font-face içine bakılmaz. Köprü durum sayfası
   (src/bridge-status) yalnız admin.css + bridge.css yüklüyor: o sayfanın
   kullandığı bir sınıfı içeren ya da sınıfsız (body, button) seçici yalnız
   oradaki dosyalarca ezilirse ölü sayılır.

   Silme doğrulaması (01.12): beş sayfadaki 4751 öğenin hesaplanan stili
   silmeden önce ve sonra birebir aynı (yalnız ölçer değerleri değişiyor).
   tests/css-dead.test.js yeni ölü bildirimi engeller. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const FILES = ['admin.css', 'studio.css', 'bridge.css', 'shell.css', 'pages.css'].map((f) => 'src/admin/' + f);

function parse(file, fi) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const decls = []; // { file, fi, start, end, prop, value, imp, sels, ctx, order }
  let i = 0;
  const stack = []; // { kind: 'at'|'rule', head }
  let headStart = 0;
  const n = src.length;
  let order = 0;
  while (i < n) {
    const ch = src[i];
    if (ch === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; if (!stack.length || stack[stack.length - 1].kind === 'at') headStart = i; continue; }
    if (ch === '"' || ch === "'") { const q = ch; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') i++; i++; } i++; continue; }
    const top = stack[stack.length - 1];
    if (top && top.kind === 'rule') {
      // bildirimler: ; ya da } ile biter
      if (ch === '}') { stack.pop(); i++; headStart = i; continue; }
      // bir bildirimin başlangıcı
      let j = i;
      while (j < n && /\s/.test(src[j])) j++;
      if (src[j] === '}' ) { i = j; continue; }
      if (src[j] === '/' && src[j + 1] === '*') { i = j; continue; }
      let k = j; let depth = 0;
      while (k < n) {
        const c = src[k];
        if (c === '(') depth++;
        else if (c === ')') depth--;
        else if ((c === ';' || c === '}') && depth === 0) break;
        else if (c === '"' || c === "'") { const q = c; k++; while (k < n && src[k] !== q) { if (src[k] === '\\') k++; k++; } }
        else if (c === '/' && src[k + 1] === '*') { const e = src.indexOf('*/', k + 2); k = e < 0 ? n : e + 1; }
        k++;
      }
      const text = src.slice(j, k).replace(/\/\*[\s\S]*?\*\//g, '').trim();
      const c = text.indexOf(':');
      if (c > 0) {
        const prop = text.slice(0, c).trim().toLowerCase();
        let value = text.slice(c + 1).trim();
        const imp = /!important\s*$/i.test(value);
        const end = src[k] === ';' ? k + 1 : k;
        decls.push({ file, fi, start: j, end, prop, value, imp, sels: top.sels, ctx: top.ctx, rule: top.id, order: order++ });
      }
      i = src[k] === ';' ? k + 1 : k;
      continue;
    }
    if (ch === '{') {
      const head = src.slice(headStart, i).replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/\s+/g, ' ');
      if (head.startsWith('@')) {
        const skip = /^@(keyframes|-webkit-keyframes|font-face|page)/i.test(head);
        stack.push({ kind: 'at', head, skip });
      } else {
        const ats = stack.filter((s) => s.kind === 'at');
        const skip = ats.some((s) => s.skip);
        stack.push({ kind: skip ? 'skip' : 'rule', id: file + '#' + i, sels: head.split(',').map((x) => x.trim()), ctx: ats.map((s) => s.head).join(' && ') });
        if (skip) { // keyframe bloğunu atla
          let d = 1; i++;
          while (i < n && d) { if (src[i] === '{') d++; else if (src[i] === '}') d--; i++; }
          stack.pop(); headStart = i; continue;
        }
      }
      i++; headStart = i; continue;
    }
    if (ch === '}') { stack.pop(); i++; headStart = i; continue; }
    i++;
  }
  return { src, decls };
}

function findDead() {
  const parsed = FILES.map((f, fi) => parse(f, fi));
  const all = parsed.flatMap((p) => p.decls);
  // Global sıra: dosya sırası, sonra dosya içi sıra
  all.sort((a, b) => (a.fi - b.fi) || (a.order - b.order));
  all.forEach((d, idx) => { d.g = idx; });
  // (ctx, seçici, özellik) → son bildirim
  const last = new Map();
  for (const d of all) for (const s of d.sels) last.set(d.ctx + '|' + s + '|' + d.prop, d);
  /* Köprü durum sayfası (src/bridge-status) yalnız admin.css + bridge.css yüklüyor.
     O iki dosyadaki bir bildirim yalnız studio/shell/pages tarafından eziliyorsa o
     sayfada hâlâ etkili olabilir: seçicisi o sayfanın betik ve HTML'inde geçen bir
     sınıf/kimlik içeriyorsa ya da hiç sınıf/kimlik içermiyorsa (body, button…) dokunulmaz. */
  const BRIDGE_FILES = ['src/bridge-status/index.html', 'src/bridge-status/status.js', 'src/admin/bridge-view.js', 'src/admin/audio-sources.js', 'src/admin/theme-boot.js'];
  const bridgeText = () => BRIDGE_FILES.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  let bridgeTokens = null;
  const BOTH = new Set(['src/admin/admin.css', 'src/admin/bridge.css']);
  function bridgeSafe(sel) {
    if (!bridgeTokens) bridgeTokens = new Set(bridgeText().match(/[A-Za-z0-9_-]+/g));
    const names = (sel.match(/[.#]([A-Za-z0-9_-]+)/g) || []).map((x) => x.slice(1));
    if (!names.length) return false;
    return !names.some((n) => bridgeTokens.has(n));
  }
  const dead = [];
  for (const d of all) {
    const ok = d.sels.every((s) => {
      const L = last.get(d.ctx + '|' + s + '|' + d.prop);
      if (!L || L === d || L.g <= d.g) return false;
      if (d.imp && !L.imp) return false;
      // Aynı blokta tekrar kasıtlı yedektir (overflow: hidden; overflow: clip;): dokunulmaz
      if (L.rule === d.rule) return false;
      if (BOTH.has(d.file) && !BOTH.has(L.file) && !bridgeSafe(s)) return false;
      return true;
    });
    if (ok) dead.push(d);
  }
  return { parsed, all, dead };
}

function main() {
  const write = process.argv.includes('--write');
  const { parsed, all, dead } = findDead();
  const byFile = {};
  for (const d of dead) byFile[d.file] = (byFile[d.file] || 0) + 1;
  console.log({ declarations: all.length, dead: dead.length, byFile });
  if (process.argv.includes('--list')) for (const d of dead.slice(0, 400)) console.log(d.file.replace('src/admin/', '') + ' :: ' + d.ctx + ' ' + d.sels.join(', ') + ' { ' + d.prop + ': ' + d.value + ' }');
  if (write) {
    for (const p of parsed) {
      const mine = dead.filter((d) => d.file === p.decls[0]?.file).sort((a, b) => b.start - a.start);
      let s = p.src;
      for (const d of mine) {
        // satırın tamamı yalnız bu bildirimse satırı sil, değilse yalnız bildirimi
        let a = d.start; let b = d.end;
        const ls = s.lastIndexOf('\n', a - 1) + 1;
        const le = s.indexOf('\n', b);
        const lineEnd = le < 0 ? s.length : le;
        if (/^\s*$/.test(s.slice(ls, a)) && /^\s*$/.test(s.slice(b, lineEnd))) { a = ls; b = lineEnd + 1; }
        else { while (s[b] === ' ') b++; }
        s = s.slice(0, a) + s.slice(b);
      }
      /* İçi boşalan kurallar: seçici listesinin TAMAMI silinir. Seçici birden çok
         satıra yayılabiliyor; yalnız son satırı silmek öncekileri bir sonraki
         kurala yapıştırıyordu. Geri yürüyüş: önceki '}' ya da ';' ya da '{' ya da
         yorum sonuna kadar. */
      for (;;) {
        const m = /\{\s*\}/.exec(s);
        if (!m) break;
        let a = m.index;
        while (a > 0) {
          const c = s[a - 1];
          if (c === '}' || c === '{' || c === ';') break;
          if (c === '/' && s[a - 2] === '*') break;
          a--;
        }
        // baştaki boşlukları koru (önceki satırın sonu), seçiciyi ve boş gövdeyi sil
        while (a < m.index && /\s/.test(s[a])) a++;
        let b = m.index + m[0].length;
        if (s[b] === '\n') b++;
        // @media içinde tek kural silinince @media de boşalabilir: döngü onu da yakalar
        s = s.slice(0, a) + s.slice(b);
      }
      if (p.decls[0]) fs.writeFileSync(path.join(ROOT, p.decls[0].file), s);
    }
    console.log('written');
  }
}

module.exports = { findDead, FILES };
if (require.main === module) main();
