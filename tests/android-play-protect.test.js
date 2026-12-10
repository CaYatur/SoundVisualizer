'use strict';
/* Play Protect'in sahtekârlık koruması: internetten (tarayıcı, mesajlaşma, bazı dosya
   yöneticileri) açılan bir APK SMS okuma, bildirim dinleyici ya da erişilebilirlik
   hizmeti BİLDİRİYORSA kurulumu taramadan engelliyor. v4.0.1'in ilk APK'sı böyle
   engellendi (11.12, Redmi Note 9 Pro). Dinleyici manifestte kapalı başlayınca tarama
   çıkıyor ve kurulum geçiyor; uygulama erişim isteyince hizmeti açıyor. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const manifest = read('android/app/src/main/AndroidManifest.xml').replace(/<!--[\s\S]*?-->/g, '');

test('APK engel tetikleyen izin ya da erişilebilirlik hizmeti bildirmiyor', () => {
  for (const p of ['RECEIVE_SMS', 'READ_SMS', 'RECEIVE_MMS', 'BIND_ACCESSIBILITY_SERVICE']) {
    assert.ok(!manifest.includes(p), p + ' bildirilmiş: Play Protect dosyadan kurulumu engeller');
  }
});

test('bildirim dinleyicisi manifestte kapalı, erişim istenince açılıyor', () => {
  const blocks = manifest.split('<service').slice(1).map((b) => b.split('</service>')[0]);
  const listeners = blocks.filter((b) => b.includes('BIND_NOTIFICATION_LISTENER_SERVICE'));
  assert.strictEqual(listeners.length, 1, 'tek dinleyici hizmeti beklenir');
  assert.match(listeners[0], /android:enabled="false"/);
  assert.match(listeners[0], /\.media\.NowPlayingService/);

  const np = read('android/app/src/main/java/com/cayadev/visualizer/media/NowPlaying.kt');
  assert.match(np, /fun ensureComponent\(ctx: Context\)/);
  assert.match(np, /setComponentEnabledSetting\(c, PackageManager\.COMPONENT_ENABLED_STATE_ENABLED, PackageManager\.DONT_KILL_APP\)/);
  // Erişim verilmiş ama hizmet kapalıysa izlemeye başlarken açılır
  assert.match(np, /if \(!enabled\(app\)\) \{ stop\(\); return \}\s*\n\s*\/\/[^\n]*\n\s*ensureComponent\(app\)/);

  const req = read('android/app/src/main/java/com/cayadev/visualizer/AppRequests.kt');
  const i = req.indexOf('"nowPlayingAccess" ->');
  assert.ok(i > 0);
  const body = req.slice(i, i + 600);
  assert.ok(body.indexOf('NowPlaying.ensureComponent(live)') > 0, 'ekrana gitmeden önce hizmet açılmalı');
  assert.ok(body.indexOf('NowPlaying.ensureComponent(live)') < body.indexOf('accessIntent(live)'));
});
