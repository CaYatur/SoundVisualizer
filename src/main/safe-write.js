/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* YARIM KALMAYAN YAZIM. writeFileSync var olan dosyayı önce boşaltır: yazarken uygulama kapanırsa
   ya da disk dolarsa eskisi de gider. Kitaplık dizininde bu bütün listeyi siliyordu: bozuk dosya
   boş okunuyor, sonraki ekleme onu tek öğeyle yazıyordu.

   Metin önce yandaki geçici dosyaya yazılır, sonra yeniden adlandırılır. Geçici yazım olmazsa
   eski dosyaya hiç dokunulmaz ve hata yukarı gider. Yalnız yeniden adlandırma olmazsa (dosyayı
   virüs tarayıcısı ya da başka bir kopya açık tutuyor) eskisi gibi doğrudan yazılır.
   O yazım da yarıda kalırsa eski içerik geri konur; o da olmazsa sağlam geçici dosya SİLİNMEZ.

   flush: elektrik kesintisine karşı diske indirir; seyrek yazılan kitaplıklar için. Sürekli
   yazılan ayarlarda yok: eşzamanlı bekleme olay döngüsünü durdurur. */
const nodeFs = require('fs');

let seq = 0;

function writeFileSafe(file, data, opts) {
  const o = opts || {};
  const F = o.fs || nodeFs;
  let target = file;
  // Sembolik bağ bağ olarak kalsın
  try { target = F.realpathSync(file); } catch { /* yeni dosya */ }
  const tmp = target + '.' + process.pid + '-' + (++seq) + '.tmp';
  const drop = () => { try { F.unlinkSync(tmp); } catch { /* yok */ } };
  try {
    F.writeFileSync(tmp, data, { encoding: 'utf8', flush: !!o.flush });
  } catch (e) {
    drop();
    throw e;
  }
  try {
    F.renameSync(tmp, target);
  } catch {
    let old = null;
    try { old = F.readFileSync(target); } catch { /* yok ya da okunamıyor */ }
    try {
      F.writeFileSync(target, data, 'utf8');
    } catch (e) {
      let back = false;
      if (old) { try { F.writeFileSync(target, old); back = true; } catch { /* disk dolu ya da kilitli */ } }
      if (back) drop();
      throw e;
    }
    drop();
  }
}

/* Okunamayan dosyanın baytları yanında kalır (manifest.json.broken): boş sayılıp üstüne
   yazılınca elle kurtarılabilecek liste gidiyordu. İlk bozuk hâl korunur. */
function keepBroken(file, err) {
  if (!(err instanceof SyntaxError)) return; // dosya yok ya da kilitli: bozuk değil
  try { nodeFs.copyFileSync(file, file + '.broken', nodeFs.constants.COPYFILE_EXCL); } catch { /* zaten var */ }
}

module.exports = { writeFileSafe, keepBroken };
