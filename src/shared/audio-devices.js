/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Sistem sesini hangi aygıtın verdiğini bulur.
 *
 * "Bilgisayarda çalanı duy" üç platformda üç farklı şekilde görünür ve bu
 * fark, kodun geri kalanının hiç görmemesi gereken bir ayrıntı:
 *
 *   win32   Çıkış aygıtı doğrudan yakalamaya açılır (WASAPI loopback).
 *   linux   PulseAudio/PipeWire her çıkışa otomatik bir "monitor" kaynağı
 *           verir. ALSA arka ucunda ya da adı "monitor" geçen bir GİRİŞ
 *           olarak görünür; ses modülünün Pulse arka ucunda ise ÇIKIŞIN
 *           kendisi listelenir ve giriş kanalları o monitördür (bkz.
 *           isPulseOutputMonitor). ALSA'da hoparlörü girişmiş gibi açmak
 *           sistem sesini vermez.
 *   darwin  CoreAudio bir loopback AYGITI vermez. Sistem sesi uygulamanın
 *           kendi ScreenCaptureKit yardımcısından gelir (#1283; aygıt listesi
 *           dışında, bkz. internal-audio.planNativeSystem). Bu modül yalnız
 *           yedek yolu bilir: kullanıcının kurduğu sanal aygıt (BlackHole
 *           gibi), o da bir giriştir.
 *
 * Burası saf bir modül: çalıştıramadığımız platformların davranışı ancak
 * böyle sınanabilir. Yardımcı süreç de, testler de aynı kuralı kullanır.
 */
(function () {
  /* "Monitor of Built-in Audio" / "alsa_output...analog-stereo.monitor" gibi
     adlar. Kelime sınırıyla eşleşir ki "Monitörlü Mikrofon" gibi bir ada
     yanlışlıkla takılmasın. */
  const MONITOR_RE = /(^|[^a-z])monitor([^a-z]|$)/i;

  /* macOS'ta yaygın sanal ses aygıtları. Kullanıcı bunlardan birini kurmadan
     sistem sesi yakalanamaz. */
  const VIRTUAL_RE = /blackhole|soundflower|loopback audio|vb-?cable|virtual (audio|cable)/i;

  /* Ses modülünün (audify, RtAudio) PulseAudio arka ucu her çıkışı TEK
     aygıt olarak listeliyor: adı çıkışınki, giriş kanalları da o çıkışın
     monitörü. Ayrı bir "Monitor of …" girişi yok; bu aygıt giriş olarak
     açılınca çıkışta çalanı veriyor (Ubuntu 24.04, PipeWire 1.0.5 üzerinde
     ölçüldü: varsayılan giriş sessiz bir kaynakken de ton duyuldu). ALSA
     arka ucunda aynı biçim mikrofonu verir; o yüzden yalnız Pulse. */
  function isPulseOutputMonitor(device) {
    return !!device && device.kind === 'output' && device.api === 'pulse' && Number(device.inputChannels) > 0;
  }

  /* Bu aygıt "bilgisayarda çalanı" verir mi? */
  function isLoopbackDevice(device, platform) {
    if (!device || !device.name) return false;
    const p = platform || process.platform;
    if (p === 'linux') return (device.kind === 'input' && MONITOR_RE.test(device.name)) || isPulseOutputMonitor(device);
    if (p === 'darwin') return device.kind === 'input' && VIRTUAL_RE.test(device.name);
    return device.kind === 'output';
  }

  /* Listeye loopback işaretini basar. Arayüz bunu kullanarak kullanıcıya
     hangi aygıtın sistem sesini verdiğini gösterir — Linux'ta bir düzine
     monitor adı arasından seçim yapmak aksi halde tahmin işidir. */
  function markLoopback(devices, platform) {
    return (devices || []).map((d) =>
      Object.assign({}, d, { loopback: isLoopbackDevice(d, platform) })
    );
  }

  /* Varsayılan istendiğinde hangi aygıt seçilmeli.
     Sıra önemli: önce bu platformda sistem sesini GERÇEKTEN veren aygıt,
     sonra varsayılan çıkış, sonra eldeki ilk şey. */
  function pickDefault(devices, platform) {
    const all = markLoopback(devices, platform);
    return (
      all.find((d) => d.loopback && d.isDefault) ||
      all.find((d) => d.loopback) ||
      all.find((d) => d.kind === 'output' && d.isDefault) ||
      all.find((d) => d.kind === 'output') ||
      /* macOS: sistem sesi istendiğinde mikrofon seçilmez (#1283). Öteki
         platformlarda eski davranış (ilk aygıt) korunuyor. */
      ((platform || process.platform) === 'darwin' ? null : (all[0] || null))
    );
  }

  /* Bu platformda sistem sesi hiç yakalanamıyorsa nedenini söyle.
     Sessizce mikrofona düşmek, kullanıcının saatlerce yanlış kaynağı
     dinlemesine yol açar. */
  function loopbackAdvice(devices, platform) {
    const p = platform || process.platform;
    if (markLoopback(devices, p).some((d) => d.loopback)) return null;
    if (p === 'darwin') {
      return {
        code: 'NO_LOOPBACK_DARWIN',
        message:
          "macOS's own system audio capture is not available here (it needs macOS 13 or later and the app's capture helper). As a fallback, install a virtual audio device such as BlackHole (free), route your output through it, and select it here.",
      };
    }
    if (p === 'linux') {
      return {
        code: 'NO_LOOPBACK_LINUX',
        message:
          'No monitor source was found. PulseAudio or PipeWire normally exposes one per output — check that the audio server is running.',
      };
    }
    return {
      code: 'NO_LOOPBACK_WIN32',
      message: 'No playback device was found to capture. Check Windows Sound settings.',
    };
  }

  const api = { isLoopbackDevice, isPulseOutputMonitor, markLoopback, pickDefault, loopbackAdvice, MONITOR_RE, VIRTUAL_RE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVAudioDevices = api;
})();
