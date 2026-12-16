/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';

/* Kurulum klasörünün korumalı alt süreçlerce okunabilmesi (#1335).
   Korumalı alt süreçler (GPU, çizim) kısıtlı bir token ile çalışır. Klasörün
   izin listesinde bir uygulama paketi SID'i (S-1-15-2-…) varsa Windows bu
   tokena okumayı yalnız ALL APPLICATION PACKAGES (S-1-15-2-1) satırıyla
   verir. Program Files bunu varsayılan verir; başka bir sürücüdeki ya da
   %TEMP% altındaki klasör vermeyebilir. O zaman Electron, ilk alt süreçten
   önce (PreCreateThreads) denetleyip "Sandboxed processes cannot read …"
   diye durur (0x80000003).
   main.js'in üst düzeyi bu denetimden ÖNCE çalışır (ölçüldü). Kurucu ve
   taşınabilir kabuk izni zaten verir; bu adım sonradan başka bir programın
   eklediği satırı da kapsar. Her açılışta icacls çalıştırmamak için yalnız
   (a) bu exe ile ilk açılışta, (b) bir önceki açılış hazır olmadan
   bittiyse çalışır. Klasörün izinlerini değiştiremeyen kullanıcıda (yönetici
   kurulumu) sessizce geçer; onu kurucu verir. */

const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');

const AAP_GRANT = '*S-1-15-2-1:(OI)(CI)(RX)';

function exeKey(exePath) {
  const st = fs.statSync(exePath);
  return `${exePath}|${st.size}|${Math.round(st.mtimeMs)}`;
}

function readState(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function writeState(file, state) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(state));
  } catch { /* yazılamadıysa bir sonraki açılış yine dener */ }
}

/* Açılışta, Electron'un denetiminden önce çağrılır. Dönen markReady(),
   uygulama hazır olunca çağrılır: o açılışın denetimi geçtiğini kaydeder. */
function prepareInstallDirAccess({ platform = process.platform, packaged, exePath = process.execPath, stateFile, run = execFileSync, systemRoot = process.env.SystemRoot || 'C:\\Windows' } = {}) {
  const none = { ran: false, ok: false, markReady() {} };
  if (platform !== 'win32' || !packaged || !stateFile) return none;
  let key;
  try { key = exeKey(exePath); } catch { return none; }
  const prev = readState(stateFile);
  const need = !prev || prev.key !== key || prev.pending === true;
  let ok = false;
  if (need) {
    try {
      run(path.join(systemRoot, 'System32', 'icacls.exe'), [path.dirname(exePath), '/grant', AAP_GRANT, '/Q'], { windowsHide: true, stdio: 'ignore', timeout: 10000 });
      ok = true;
    } catch { ok = false; }
  }
  writeState(stateFile, { key, pending: true, granted: need ? ok : (prev && prev.granted) || false });
  return {
    ran: need,
    ok,
    markReady() { writeState(stateFile, { key, pending: false, granted: need ? ok : (prev && prev.granted) || false }); },
  };
}

module.exports = { AAP_GRANT, prepareInstallDirAccess };
