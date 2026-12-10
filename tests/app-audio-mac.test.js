'use strict';
/* macOS'ta uygulama başına ses yakalama — kaynak denetimleri (#517).
 *
 * Swift yardımcısı bizde çalıştırılamıyor; yalnız CI'daki macOS koşucusu
 * onu derliyor ve gerçek bir Mac'te hiç denenmedi. Burada derlenmeden
 * görülebilen sözleşme korunuyor: ana sürecin beklediği biçim, izin
 * penceresinin kendiliğinden açılmaması, paketleme ve CI adımı. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/\r\n/g, '\n');
const SWIFT = read('native/app-audio-helper-mac/AppAudioHelper.swift');
const pkg = JSON.parse(read('package.json'));

test("yardımcı gerçek Mac'te neyin ölçüldüğünü ve neyin kaldığını söylüyor", () => {
  assert.match(SWIFT, /GERÇEK MAC'TE DENENDİ, HEPSİ DEĞİL/);
  assert.match(SWIFT, /DOĞRULANACAKLAR/);
});

/* Windows yardımcısıyla aynı sözleşme: ana süreç farkı görmüyor. */
test('Windows yardımcısıyla aynı kipler ve biçim', () => {
  for (const flag of ['--list', '--check', '--request', '--capture']) {
    assert.ok(SWIFT.includes('"' + flag + '"'), 'kip yok: ' + flag);
  }
  assert.match(SWIFT, /let SAMPLE_RATE = 48000/);
  assert.match(SWIFT, /let CHANNELS = 2/);
  assert.match(SWIFT, /cfg\.capturesAudio = true/);
  assert.match(SWIFT, /cfg\.excludesCurrentProcessAudio = true/);
  assert.match(SWIFT, /cfg\.sampleRate = SAMPLE_RATE/);
  assert.match(SWIFT, /cfg\.channelCount = CHANNELS/);
  assert.match(SWIFT, /APP-CAPTURE-START/);
  // Dahil etme ve hariç tutma ayrı filtrelerle
  assert.match(SWIFT, /SCContentFilter\(display: display, including: \[target\]/);
  assert.match(SWIFT, /SCContentFilter\(display: display, excludingApplications:/);
});

/* Liste her açılışta ve ses durumu değiştikçe isteniyor. ScreenCaptureKit'ten
   alınmamalı: bir süreç SCShareableContent isteyince açık bütün yakalama
   akışları -3805 ile duruyor (#1283; gerçek Mac ve CI'da ölçüldü), yani
   uygulama kendi sistem sesi yakalamasını keserdi. İzin de sorulmamalı. */
test("liste ScreenCaptureKit'e sormuyor ve izin penceresi açmıyor", () => {
  const body = SWIFT.slice(SWIFT.indexOf('func listApps()'), SWIFT.indexOf('// MARK: - yakalama'));
  assert.ok(body.includes('proc_listallpids'), "liste libproc'tan");
  assert.ok(!/SCShareableContent\.\w/.test(body), 'liste SCShareableContent çağırmamalı');
  assert.ok(!/CGRequestScreenCaptureAccess/.test(body), 'liste izin istememeli');
});

/* AppKit bağlanan iki derlemede gerçek Mac'te (macOS 27.2.1) hiçbir yakalama
   satırı ses duymadı; AppKit'siz derleme duymuştu (#1283). */
test('yardımcı AppKit bağlamıyor', () => {
  assert.ok(!/^import AppKit/m.test(SWIFT), 'AppKit içe aktarılmamalı');
  assert.ok(!/NSWorkspace|NSApplication|NSRunningApplication/.test(SWIFT.replace(/\/\*[\s\S]*?\*\//g, '')), 'AppKit türleri kullanılmamalı');
});

/* Gerçek Mac'te (macOS 27.2.1) ScreenCaptureKit hiç ses tamponu vermedi:
   sistem sesinde Core Audio Tap yedeği, Chromium'un kurulum sırasıyla (#1283). */
test('sistem sesinde Core Audio Tap yedeği var ve ölçülen arızada devreye giriyor', () => {
  assert.ok(SWIFT.includes('CATapDescription(stereoGlobalTapButExcludeProcesses:'), 'genel dinleme, hariç listesiyle');
  assert.ok(SWIFT.includes('d.isPrivate = true'), 'özel dinleme');
  assert.ok(SWIFT.includes('kAudioAggregateDeviceTapAutoStartKey: false'), 'otomatik başlatma kapalı');
  assert.ok(SWIFT.includes('kAudioSubTapDriftCompensationKey: true'), 'kayma düzeltmesi açık');
  assert.ok(!/isExclusive\s*=\s*false/.test(SWIFT), 'isExclusive=false dinlemeyi boşaltır');
  assert.ok(SWIFT.includes('kAudioDevicePropertyNominalSampleRate'), 'hız birleşik aygıttan');
  assert.ok(SWIFT.includes('TCCAccessPreflight'), 'izin reddedilmişse dinlemeye geçilmez');
  assert.ok(SWIFT.includes('NO-AUDIO'), 'ses tamponu gelmezse');
  assert.ok(SWIFT.includes('isSelfOrDescendant'), 'uygulamanın alt süreçleri de hariç');
  assert.ok(SWIFT.includes('"--system-tap"') && SWIFT.includes('"--tap-check"'), 'ayırıcı kipler');
});

/* 10.12 gerçek Mac: uygulama başına yakalama da 0 seviye verdi; yedek
   orada da var, ama yalnız hedef çalarken "ses yok" deniyor (hedef susunca
   ScreenCaptureKit tampon göndermeyebilir; çalışan bir Mac'te boşuna izin
   penceresi açılmasın). */
test('uygulama başına yakalamada da dinleme yedeği, hedef çalarken', () => {
  assert.ok(SWIFT.includes('CATapDescription(stereoMixdownOfProcesses:'), 'include: yalnız hedefin süreçleri');
  assert.match(SWIFT, /tapTarget: exclude \? \.exclude\(pid: pid, root: getppid\(\)\) : \.include\(pid: pid\)/);
  assert.match(SWIFT, /targetIsPlaying\(pid: p, bundle: targetBundle\)/);
  assert.match(SWIFT, /kAudioProcessPropertyIsRunningOutput/);
  assert.match(SWIFT, /responsibility_get_pid_responsible_for_pid/, 'WebKit gibi launchd yardımcıları');
});

/* CI dinlemeyi çalıştıramıyor: gerçek Mac'in raporu tek kanıt, her adım
   günlüğe yazılıyor; izin penceresi beklerken bekçiler durmuyor; reddedilen
   izin sessizce "çalışıyor" görünmüyor. */
test('dinleme kurulumu ölçülebilir ve izin penceresinde takılmıyor', () => {
  for (const step of ['create-process-tap', 'create-aggregate-device', 'format', 'create-ioproc', 'device-start']) {
    assert.ok(SWIFT.includes('TAP-STEP ' + step), step);
  }
  assert.ok(SWIFT.includes('AUDIO-FLOWING backend=screencapturekit') && SWIFT.includes('AUDIO-FLOWING backend=coreaudio-tap'));
  assert.ok(SWIFT.includes('TAP-FIRST-SOUND'));
  // Kurulum ayrı iş parçacığında ve ebeveyn bekçisi kurulduktan sonra
  const rs = SWIFT.slice(SWIFT.indexOf('func runStream'), SWIFT.indexOf('final class StreamBox'));
  assert.ok(rs.indexOf('launchTap(t, why: why, onFail: why)') > rs.indexOf('finish("PARENT-EXITED orphaned")'));
  assert.match(rs, /DispatchQueue\.global\(\)\.async \{[\s\S]{0,700}defer \{ limit\.cancel\(\) \}\s*switch startTapNow/);
  // Reddedilen izin: 5 ile çıkış, ana süreç ayrı ileti
  assert.match(SWIFT, /tapPermission\(\) == \.denied \? \.denied : \.failed/);
  assert.match(rs, /hasPrefix\("TAP-PERMISSION-DENIED"\) \{ return 5 \}/);
  const cap = require('../src/main/app-capture.js');
  assert.strictEqual(cap.EXIT_TAP_PERMISSION, 5);
  assert.match(read('src/main/loopback-helper.js'), /code === appCapture\.EXIT_TAP_PERMISSION/);
});

/* İzin yoksa ya da başka bir uygulamaya yazıldıysa dinleme hata vermeden
   sıfır veriyor (Terminal.app'te NSAudioCaptureUsageDescription yok, CI'da
   ölçüldü): yardımcı bunu söylüyor, mac-check dinlemeyi Electron.app
   kimliğiyle (open) sınıyor. */
test('sessiz dinleme raporlanıyor, mac-check dinlemeyi uygulama kimliğiyle sınıyor', () => {
  assert.ok(SWIFT.includes('TAP-SILENT'));
  assert.match(SWIFT, /!t\.heardSound\(\), t\.somethingAudibleToTap\(\)/);
  // Pencerede yeni verilen izin: yeni süreçle geçerli olsun, döngü olmasın
  assert.match(SWIFT, /t\.permissionAtStart != \.authorized && now == \.authorized/);
  const mc = read('scripts/mac-check.js');
  assert.match(mc, /'open', \['-n', '-W', '-g', '--env', 'ELECTRON_RUN_AS_NODE=1'/);
  assert.match(mc, /startHelper\(\['--system-tap', '1'\], 'app'\)/);
});

/* Chromium'un catap_audio_input_stream.mm'si ile karşılaştırıldı: birleşik
   aygıt 48 kHz'e ayarlanıyor, IOProc'tan sonra tanım okunup geri yazılarak
   izin sınanıyor, yanıtsız izin penceresi 59 sn'de bırakılıyor. Yedeğe geçiş
   zinciri tanı anahtarıyla CI'da da sınanabiliyor. */
test('dinleme kurulumu Chromium ile aynı korumaları taşıyor, yedek zorlanabiliyor', () => {
  assert.match(SWIFT, /TAP-STEP set-rate/);
  assert.match(SWIFT, /AudioObjectGetPropertyData\(tap, &descAddr[\s\S]{0,200}AudioObjectSetPropertyData\(tap, &descAddr/);
  assert.match(SWIFT, /e\.hasPrefix\("PERMISSION"\)/);
  assert.match(SWIFT, /asyncAfter\(deadline: \.now\(\) \+ 59/);
  assert.match(SWIFT, /responsible=\\\(resp\)/);
  assert.match(SWIFT, /!tapActive, !FORCE_TAP_FALLBACK/);
  const mc = read('scripts/mac-check.js');
  assert.match(mc, /startHelper\(\['--system'\], 'app', \['SV_MAC_FORCE_TAP_FALLBACK=1'\]\)/);
  // Terminal kimliğiyle çalışan yedeğin sessizliği uygulamaya FAIL olarak yazılmıyor
  // ...ama yalnız yedek yol bu Mac'te uygulama kimliğiyle kanıtlandıysa; gerçek Mac'te karar satırı FAIL verebiliyor
  assert.match(mc, /if \(status === 'FAIL' && terminalTap && \(opts\.ci \|\| tapProven\)\)/);
  assert.match(mc, /\(opts\.ci \? 'INFO' : 'FAIL'\), 'Core Audio Tap \(uygulama kimliğiyle\): 440 Hz ton duyuldu'/);
  assert.match(mc, /viaElectron !== 'app' && !terminalTap/);
});

test('mac-check ölçümü ilk gerçek ses verisinden sayıyor', () => {
  const mc = read('scripts/mac-check.js');
  assert.match(mc, /\/AUDIO-FLOWING\/g/);
  // İzin, sistem sesi ölçümlerinden önce isteniyor
  assert.ok(mc.indexOf("section('Core Audio Tap (--system-tap)')") < mc.indexOf("section('Tüm sistem sesi (--system)')"));
});

test('izin reddi ayrı bir koddan çıkıyor', () => {
  assert.match(SWIFT, /PERMISSION-DENIED/);
  assert.match(SWIFT, /userDeclined/);
});

test('boru kapanınca ve hedef kapanınca çıkıyor', () => {
  assert.match(SWIFT, /signal\(SIGPIPE, SIG_IGN\)/);
  assert.match(SWIFT, /TARGET-EXITED/);
});

test('mac paketi yardımcıyı resources/bin altına koyuyor', () => {
  const res = JSON.stringify(pkg.build.mac.extraResources || []);
  assert.match(res, /native\/app-audio-helper-mac\/build\/app-audio-helper/);
  assert.match(res, /"bin\/app-audio-helper"/);
  assert.match(pkg.scripts['dist:mac:arm64'], /prepare-app-audio-mac\.js/);
});

/* Ana süreç yardımcıyı geliştirmede derleme betiğinin çıktısında arıyor. */
test('ana süreç derleme çıktısının yolunu biliyor', () => {
  const cap = read('src/main/app-capture.js');
  assert.match(cap, /'native', 'app-audio-helper-mac', 'build', EXE/);
  const prep = read('scripts/prepare-app-audio-mac.js');
  assert.match(prep, /path\.join\(dir, 'build'\)/);
  assert.match(prep, /'app-audio-helper'\)/);
  assert.match(prep, /apple-macos13\.0/);
});

/* build.yml yalnız etiket ve elle tetiklemede koşuyor; derleme hatası
   ancak yayın günü görülürdü. Derleme ayrı bir iş akışında ve yalnız
   yardımcı ya da betiği değişince koşuyor: her PR'da macOS dakikası
   harcanmasın. */
test('CI yardımcıyı her değişiklikte derliyor', () => {
  const t = read('.github/workflows/mac-helper.yml');
  assert.match(t, /runs-on: macos-latest/);
  assert.match(t, /prepare-app-audio-mac\.js --strict/);
  for (const p of ["'native/app-audio-helper-mac/**'", "'scripts/prepare-app-audio-mac.js'"]) {
    assert.strictEqual(t.split(p).length - 1, 2, p + ' hem push hem PR süzgecinde');
  }
  assert.doesNotMatch(read('.github/workflows/test.yml'), /macos-latest/, 'birim iş akışı macOS koşmuyor');
  const b = read('.github/workflows/build.yml');
  assert.match(b, /prepare-app-audio-mac\.js --strict/);
});

test('izin isteme köprüsü panele bağlı', () => {
  assert.match(read('src/main/preload-admin.js'), /requestAppAudioPermission: \(\) => ipcRenderer\.invoke\('app-audio:request-permission'\)/);
  assert.match(read('src/main/main.js'), /ipcMain\.handle\('app-audio:request-permission'/);
  // Seçici ortak parçada; panel ve köprünün durum penceresi izni aynı yoldan ister (#813)
  assert.match(read('src/admin/audio-sources.js'), /status\.canRequest && host\.requestPermission/);
  assert.match(read('src/admin/admin.js'), /requestPermission: \(\) => actions\.requestAppAudioPermission\(\),/);
  assert.match(read('src/main/main.js'), /ipcMain\.handle\('bridge-win:request-permission', \(e\) => \{\n  if \(!fromBridgeWin\(e\)\) return \{ permission: false \};\n  return requestAppAudioPermission\(\);/);
});
