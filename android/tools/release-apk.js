/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ANDROID SÜRÜMÜNÜN APK'SI (docs/android/PLAN.md K9; 02.12 kararı: masaüstüyle aynı Release).

   Android, masaüstüyle AYNI sürüm numarasını taşır (kökteki package.json) ve APK aynı GitHub
   Release'ine (v4.1.0) masaüstü dosyalarıyla aynı adlandırmayla eklenir:
   CAYADEV-Visualizer-<sürüm>-android.apk. cayadev.com ürün sayfası ve uygulama içi güncelleme
   denetimi APK'yı bu sürümde arar.

     node android/tools/release-apk.js v4.1.0 <apk>            # yalnız denetle (varsayılan)
     node android/tools/release-apk.js v4.1.0 <apk> --upload   # Release'e yükle

   Denetim:
     - etiket vX.Y.Z ve package.json sürümüyle aynı;
     - APK var, imzası geliştirme imzası DEĞİL (Android Debug), apksigner doğruluyor;
     - SHA-256 hesaplanır, yanına .sha256 yazılır (Release'te dosyanın yanında durur).
   Yükleme (--upload) yalnız VAR OLAN bir Release'e: Release'i bu betik açmaz, "Latest"
   işaretine dokunmaz (masaüstü dosyaları da aynı sürümde). Yayın kararı ayrı onayla. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');

/** Uygulamanın sürümü: kökteki package.json'dan (ön sürüm eki atılır), gradle ile aynı kural. */
function appVersion(root) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root || ROOT, 'package.json'), 'utf8'));
  const m = /^(\d+\.\d+\.\d+)/.exec(String(pkg.version || ''));
  if (!m) throw new Error('package.json: version X.Y.Z yok');
  return m[1];
}

/** Release'teki dosya adı: masaüstü dosyalarıyla aynı biçim. */
function assetName(version) {
  return 'CAYADEV-Visualizer-' + version + '-android.apk';
}

/** Etiket denetimi: { ok, version, error }. */
function checkTag(tag, version) {
  const m = /^v(\d+\.\d+\.\d+)$/.exec(String(tag || ''));
  if (!m) return { ok: false, error: 'Etiket vX.Y.Z olmalı, masaüstü sürümüyle aynı (verilen: ' + tag + ')' };
  if (m[1] !== version) return { ok: false, error: 'Etiket ' + m[1] + ', package.json ' + version };
  return { ok: true, version: m[1] };
}

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function apksigner() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || (process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'));
  if (!sdk) return null;
  const bt = path.join(sdk, 'build-tools');
  let dirs = [];
  try { dirs = fs.readdirSync(bt).sort(); } catch (e) { return null; }
  for (const d of dirs.reverse()) {
    for (const n of ['apksigner.bat', 'apksigner']) {
      const f = path.join(bt, d, n);
      if (fs.existsSync(f)) return f;
    }
  }
  return null;
}

function main() {
  const args = process.argv.slice(2);
  const [tag, apk] = args.filter((a) => !a.startsWith('--'));
  const upload = args.includes('--upload');
  if (!tag || !apk) {
    console.error('kullanım: node android/tools/release-apk.js v' + appVersion() + ' <apk> [--upload]');
    process.exit(2);
  }
  const t = checkTag(tag, appVersion());
  if (!t.ok) { console.error(t.error); process.exit(2); }
  if (!fs.existsSync(apk)) { console.error('APK yok: ' + apk); process.exit(2); }
  const signer = apksigner();
  if (!signer) { console.error('apksigner bulunamadı (ANDROID_HOME)'); process.exit(2); }
  const v = spawnSync(signer, ['verify', '--print-certs', apk], { encoding: 'utf8', shell: process.platform === 'win32' });
  if (v.status !== 0) { console.error('İmza doğrulanamadı:\n' + (v.stderr || v.stdout)); process.exit(1); }
  if (/CN=Android Debug/.test(v.stdout)) { console.error('Bu APK geliştirme imzalı (Android Debug): yayımlanamaz. Kalıcı anahtarla imzalayın.'); process.exit(1); }
  // Release'teki adla bir kopya (masaüstü dosyalarıyla aynı biçim) ve yanında SHA-256
  const name = assetName(t.version);
  const named = path.join(path.dirname(apk), name);
  if (path.resolve(named) !== path.resolve(apk)) fs.copyFileSync(apk, named);
  const sum = sha256(named);
  const sumFile = named + '.sha256';
  fs.writeFileSync(sumFile, sum + '  ' + name + '\n');
  console.log(tag + ': ' + name + ' ' + fs.statSync(named).size + ' B, SHA-256 ' + sum);
  if (!upload) { console.log('Denetim tamam (yükleme için --upload).'); return; }
  const gh = (a) => spawnSync('gh', a, { cwd: ROOT, encoding: 'utf8' });
  const rel = gh(['api', 'repos/{owner}/{repo}/releases/tags/' + tag]);
  if (rel.status !== 0) { console.error('Release yok (' + tag + '): önce masaüstü sürümü yayımlanmalı.'); process.exit(1); }
  // Etiket masaüstü dosyalarıyla aynı biçimde: "<dosya> (<açıklama>)" (scripts/release-assets.js --check)
  const up = gh(['release', 'upload', tag, named + '#' + name + ' (Android — APK)', sumFile + '#' + name + '.sha256 (Android — SHA-256)', '--clobber']);
  if (up.status !== 0) { console.error(up.stderr); process.exit(1); }
  console.log('Yüklendi.');
}

if (require.main === module) main();
module.exports = { appVersion, assetName, checkTag, sha256 };
