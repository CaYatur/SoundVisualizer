/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';

/* Windows başlatıcısını (native/startup-launcher, #1335) NativeAOT ile derler.
   Derlenemezse paket yine çıkar: kurulum betiği kısayolu yalnız başlatıcı kuruluysa
   ona bağlar, yoksa uygulamanın kendisine. NativeAOT bağlayıcısı vswhere'i PATH'te
   arar; Visual Studio Installer klasörü burada eklenir. */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

if (process.platform !== 'win32') {
  console.log('The startup launcher is built only for Windows.');
  process.exit(0);
}

const root = path.join(__dirname, '..');
const projectDir = path.join(root, 'native', 'startup-launcher');
const output = path.join(projectDir, 'bin', 'Release', 'net8.0-windows10.0.17763.0', 'win-x64', 'publish', 'CaYaDev SoundVisualizer Launcher.exe');
const strict = process.argv.includes('--strict');

const env = { ...process.env };
const vsInstaller = path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft Visual Studio', 'Installer');
if (fs.existsSync(vsInstaller)) env.PATH = `${env.PATH};${vsInstaller}`;

function fail(msg) {
  console.warn(msg);
  process.exit(strict ? 1 : 0);
}

console.log('Building the startup launcher (NativeAOT)...');
const result = spawnSync('dotnet', ['publish', projectDir, '-c', 'Release', '-nologo'], { stdio: 'inherit', windowsHide: true, env });
if (result.error) fail('dotnet CLI not found; the installer will point shortcuts at the app itself: ' + result.error.message);
if (result.status !== 0) fail('dotnet publish exited with code ' + result.status + '; shortcuts will point at the app itself.');
if (!fs.existsSync(output)) fail('Launcher binary not found after publish; shortcuts will point at the app itself.');

const sizeMiB = fs.statSync(output).size / (1024 * 1024);
console.log(`Startup launcher prepared: ${output} (${sizeMiB.toFixed(2)} MiB)`);
