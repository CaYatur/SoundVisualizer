/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sanal kameranın ikilileri (Windows):
   - virtual_camera.node: uygulamanın içinde çalışan yazıcı (node-gyp);
   - svcam64.dll / svcam32.dll: kamerayı açan uygulamaya yüklenen kaynak.
     32 bit de gerekli: 32 bit bir alıcı 64 bit DLL yükleyemez. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

if (process.platform !== 'win32') {
  console.log('The virtual camera is required only for Windows builds.');
  process.exit(0);
}

const root = path.join(__dirname, '..');
const dir = path.join(root, 'native', 'virtual-camera');
const out = path.join(dir, 'build', 'Release');

function run(cmd, args, opts) {
  const r = spawnSync(cmd, args, Object.assign({ stdio: 'inherit', windowsHide: true }, opts));
  if (r.error) throw r.error;
  if (r.status !== 0) process.exit(r.status || 1);
}

/* x86 ve x64 derleyicisi olan en yeni Visual Studio kurulumu. */
function findVcvars() {
  const vswhere = path.join(process.env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  const r = spawnSync(vswhere, ['-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath'], { encoding: 'utf8', windowsHide: true });
  const base = String(r.stdout || '').trim().split(/\r?\n/)[0];
  const bat = base && path.join(base, 'VC', 'Auxiliary', 'Build', 'vcvarsall.bat');
  if (!bat || !fs.existsSync(bat)) throw new Error('Visual Studio C++ tools were not found.');
  return bat;
}

if (!process.argv.includes('--dll-only')) {
  const nodeGyp = path.join(root, 'node_modules', 'node-gyp', 'bin', 'node-gyp.js');
  const electron = require(path.join(root, 'node_modules', 'electron', 'package.json')).version;
  run(process.execPath, [nodeGyp, 'rebuild', '--directory', dir, `--target=${electron}`, '--dist-url=https://electronjs.org/headers']);
}

fs.mkdirSync(out, { recursive: true });
const vcvars = findVcvars();
for (const [arch, bits] of [['x64', 64], ['x64_x86', 32]]) {
  const obj = path.join(dir, 'build', 'dll' + bits);
  fs.mkdirSync(obj, { recursive: true });
  const dll = path.join(out, `svcam${bits}.dll`);
  const cl = ['cl', '/nologo', '/std:c++17', '/O2', '/MT', '/EHsc', '/permissive-', '/utf-8', '/W4', '/GS', '/guard:cf',
    '/DUNICODE', '/D_UNICODE', '/DNOMINMAX', '/D_WIN32_WINNT=0x0A00', '/LD', `"${path.join(dir, 'camera.cpp')}"`, `/Fo"${obj}\\\\"`, `/Fe"${dll}"`,
    '/link', `/DEF:"${path.join(dir, 'camera.def')}"`, '/guard:cf', '/DYNAMICBASE', '/NXCOMPAT', `/IMPLIB:"${path.join(obj, 'svcam.lib')}"`,
    'ole32.lib', 'strmiids.lib', 'user32.lib'].join(' ');
  const bat = path.join(obj, 'build.bat');
  fs.writeFileSync(bat, `@echo off\r\nchcp 65001 >nul\r\ncall "${vcvars}" ${arch} >nul || exit /b 1\r\n${cl}\r\n`);
  run('cmd.exe', ['/d', '/c', bat]);
}
for (const f of ['virtual_camera.node', 'svcam64.dll', 'svcam32.dll']) {
  const p = path.join(out, f);
  if (!fs.existsSync(p)) throw new Error('Virtual camera binary was not produced: ' + f);
  console.log(`Virtual camera prepared: ${f} (${(fs.statSync(p).size / 1024).toFixed(1)} KiB)`);
}
