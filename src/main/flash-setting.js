/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* FLAŞ SINIRLAYICISI AÇIK MI. Gösteri ayarında (settings.json) DEĞİL, kendi dosyasında: sahne
   çağırma, eski yedek, gösteri paketi, geri alma, "Varsayılanlara Sıfırla", MCP ve telefon
   yamaları bu değeri değiştiremez.

   Dosya yoksa: yeni kurulumda açık yazılır; daha önce kullanılmış profilde kapalı kalır ve
   panel bunu bir kez söyler. Okunamayan dosya "yeni kurulum" değildir ama kullanıcının seçimi
   bilinmiyor: güvenli taraf, açık. */
const fs = require('fs');
const path = require('path');
const { writeFileSafe } = require('./safe-write');

function create({ file, existing, readOnly }) {
  let on = false;
  let told = true;
  const save = () => {
    if (readOnly) return true;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      writeFileSafe(file, JSON.stringify({ flashGuard: on, told }) + '\n', { flush: true });
      return true;
    } catch { return false; }
  };
  let text = null;
  let missing = false;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { missing = !!e && e.code === 'ENOENT'; }
  let saved = null;
  try { saved = text === null ? null : JSON.parse(text); } catch { saved = null; }
  if (saved && typeof saved.flashGuard === 'boolean') {
    on = saved.flashGuard;
    told = saved.told !== false;
  } else if (missing) {
    on = !existing;
    told = !existing;
    save();
  } else on = true;

  return {
    get: () => ({ on, told }),
    set(v) { on = v === true; told = true; return save(); },
    markTold() { if (!told) { told = true; save(); } },
  };
}

module.exports = { create };
