/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* LINUX: VARSAYILAN ÇIKIŞIN MONİTÖRÜ (#1284).

   Sistem sesi, varsayılan çıkışın (sink) PulseAudio/PipeWire'ın verdiği
   monitör kaynağıdır. Eskiden bu, aygıt adında "monitor" geçen ilk girişten
   tahmin ediliyordu; birden çok çıkışta yanlış olanı seçebiliyor, kullanıcı
   kulaklığa geçince eskisinde kalıyordu.

   Burada ses sunucusuna sorulur: varsayılan sink hangisi, onun monitörü
   hangisi. Ses modülü (audify/RtAudio) Pulse aygıtlarını "device.description"
   özelliğiyle adlandırıyor (RtAudio.cpp rt_pa_set_source_info_and_quit), o
   yüzden eşleme o açıklamayla yapılır; ad kalıbı yalnız yedek.

   Saf modül: pactl çıktısını ayrıştırır ve karar verir. Komutları ana süreç
   çalıştırır (src/main/linux-default-sink.js). Gerçek donanımda değil, CI'da
   PulseAudio null-sink'leriyle doğrulanır. */
(function () {
  /* AppImage'ın başlatıcısı (AppRun) kendi usr/lib'ini LD_LIBRARY_PATH'in
     başına ekliyor. Sistem araçları (pactl, parec) ve ses modülünün yüklediği
     Pulse istemci kütüphanesi oturumun sunucusuyla konuşan sistem
     kütüphanesini kullanmalı, paketin içindekini değil. */
  function systemEnv(env, extra) {
    const out = Object.assign({}, env || {}, extra || {});
    const appdir = out.APPDIR;
    if (appdir && out.LD_LIBRARY_PATH) {
      out.LD_LIBRARY_PATH = String(out.LD_LIBRARY_PATH).split(':').filter((p) => p && !p.startsWith(appdir)).join(':');
      if (!out.LD_LIBRARY_PATH) delete out.LD_LIBRARY_PATH;
    }
    return out;
  }

  /* "pactl get-default-sink" tek satır verir; eski pactl'de yoktur, o zaman
     "pactl info" (C yerel ayarıyla) "Default Sink: ..." satırı. */
  function parseDefaultSink(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    const m = /^Default Sink:\s*(.+)$/m.exec(s);
    if (m) return m[1].trim() || null;
    if (/\n/.test(s) || /:\s/.test(s)) return null;
    return s;
  }

  function unquote(v) {
    const t = String(v || '').trim();
    return t.length >= 2 && t[0] === '"' && t[t.length - 1] === '"' ? t.slice(1, -1).replace(/\\"/g, '"') : t;
  }

  /* "pactl list sources" (C yerel ayarı). Bloklar "Source #N" ile başlar.
     Döner: [{ name, description, monitorOf }]; monitorOf monitör değilse null. */
  function parseSources(text) {
    const out = [];
    let cur = null;
    for (const raw of String(text || '').split(/\r?\n/)) {
      if (/^Source #\d+/.test(raw)) {
        cur = { name: '', description: '', monitorOf: null, propDescription: '' };
        out.push(cur);
        continue;
      }
      if (!cur) continue;
      const line = raw.trim();
      let m;
      if ((m = /^Name:\s*(.*)$/.exec(line))) cur.name = m[1].trim();
      else if ((m = /^Description:\s*(.*)$/.exec(line))) cur.description = m[1].trim();
      else if ((m = /^Monitor of Sink:\s*(.*)$/.exec(line))) {
        const v = m[1].trim();
        cur.monitorOf = v && v !== 'n/a' ? v : null;
      } else if ((m = /^device\.description\s*=\s*(.*)$/.exec(line))) cur.propDescription = unquote(m[1]);
    }
    return out.filter((s) => s.name).map((s) => ({
      name: s.name,
      // Ses modülü özelliği okuyor; özellik yoksa üst satırdaki açıklama
      description: s.propDescription || s.description,
      monitorOf: s.monitorOf || (/\.monitor$/.test(s.name) ? s.name.slice(0, -'.monitor'.length) : null),
    }));
  }

  /* Varsayılan sink'in monitör kaynağı (sunucunun gözünden). */
  function monitorOfSink(sink, sources) {
    if (!sink) return null;
    const list = sources || [];
    return list.find((s) => s.monitorOf === sink) || list.find((s) => s.name === sink + '.monitor') || null;
  }

  /* Ses modülünün Pulse arka ucu monitörü ayrı listelemiyor; çıkışın
     kendisi giriş olarak açılınca monitörü veriyor (bkz.
     audio-devices.isPulseOutputMonitor). */
  function pulseOutputMonitor(d) {
    return !!d && d.kind === 'output' && d.api === 'pulse' && Number(d.inputChannels) > 0;
  }
  function isMonitorDevice(d) {
    return !!d && ((d.kind === 'input' && /(^|[^a-z])monitor([^a-z]|$)/i.test(d.name || '')) || pulseOutputMonitor(d));
  }

  /* VARSAYILAN çıkışın monitörünü ses modülünün aygıt listesinde bul.
     Önce ad (ALSA arka ucu ya da ayrı listelenen monitör), sonra Pulse
     arka ucunun varsayılan işaretli çıkışı: adı sunucudaki açıklamayla
     birebir tutmayabiliyor ("Built-in Audio" / "Built-in Audio Analog
     Stereo"), varsayılan işareti ise sunucunun varsayılanını izliyor. */
  function matchDevice(source, devices) {
    if (!source) return null;
    const list = devices || [];
    const inputs = list.filter((d) => d && d.kind === 'input' && d.name);
    return (
      inputs.find((d) => d.name === source.description) ||
      inputs.find((d) => d.name === source.name) ||
      list.find((d) => pulseOutputMonitor(d) && d.isDefault) ||
      null
    );
  }

  /* Durum sınıfı: makineye uyan neden. Kod arayüzde ve onarımda ("repair.*")
     metne çevrilir.
     input = { tools: { pactl, parec, pipewire }, server, defaultSink, sources, devices }
     Döner: { code, sink, monitor, device } */
  function resolve(input) {
    const I = input || {};
    const tools = I.tools || {};
    const devices = Array.isArray(I.devices) ? I.devices : [];
    const nameMonitors = devices.filter(isMonitorDevice);
    const base = { sink: I.defaultSink || null, monitor: null, device: null };

    if (!tools.pactl) {
      /* pactl olmadan sunucuya soramayız. Ses modülü monitörü görüyorsa
         sistem sesi yine çalışır (pactl yalnız uygulama başına yakalamada
         şart); görmüyorsa makinenin türünü söyle. */
      if (nameMonitors.length) return Object.assign(base, { code: 'NAME_ONLY', device: nameMonitors.find((d) => d.isDefault) || nameMonitors[0] });
      if (tools.pipewire) return Object.assign(base, { code: 'NO_PULSE_LAYER' });
      return Object.assign(base, { code: devices.length ? 'ALSA_ONLY' : 'NO_SERVER' });
    }
    if (I.server === false) return Object.assign(base, { code: 'SERVER_DOWN' });
    if (!I.defaultSink) return Object.assign(base, { code: 'NO_DEFAULT_SINK', device: nameMonitors[0] || null });
    const mon = monitorOfSink(I.defaultSink, I.sources);
    if (!mon) return Object.assign(base, { code: 'MONITOR_MISSING' });
    /* Aygıt listesi verilmediyse (ana süreçteki izleyici) eşlemeyi yakalama
       yardımcısı kendi listesiyle yapar. */
    if (I.devices == null) return Object.assign(base, { code: 'OK', monitor: mon });
    const dev = matchDevice(mon, devices);
    if (!dev) {
      /* Sunucuda var, ses modülünde yok: modül başka bir sunucuya ya da
         paketin içindeki bir kütüphaneye bağlanıyor olabilir (AppImage). */
      return Object.assign(base, { code: 'MONITOR_NOT_VISIBLE', monitor: mon });
    }
    return Object.assign(base, { code: 'OK', monitor: mon, device: dev });
  }

  /* "pactl subscribe" satırı varsayılan çıkışı değiştirebilir mi? Sunucu
     olayı (varsayılan değişti) ya da sink/kaynak eklendi/kalktı. */
  function isRelevantEvent(line) {
    return /Event '(change|new|remove)' on (server|sink|source) #/.test(String(line || ''));
  }

  /* Genel "monitör bulunamadı" yerine makineye uyan neden ve bir sonraki adım.
     OK ve NAME_ONLY'de söylenecek bir şey yok. */
  const ADVICE = {
    SERVER_DOWN: 'The audio server (PulseAudio or PipeWire) is not running for this user. Start it (for example "systemctl --user start pipewire pipewire-pulse" or "pulseaudio --start") and press Refresh Devices.',
    NO_DEFAULT_SINK: 'The audio server has no default output. Pick an output in your system sound settings, or pick a monitor source here by hand.',
    MONITOR_MISSING: 'The default output has no monitor source on this audio server. Pick a monitor source here by hand, or switch to another output.',
    MONITOR_NOT_VISIBLE: 'The audio server has a monitor for the default output, but the app cannot see it. If you use the AppImage, make sure the PulseAudio client library (libpulse0 / pulseaudio-libs) is installed on the system.',
    NO_PULSE_LAYER: 'PipeWire is running without its PulseAudio layer, so no monitor source is visible. Install and start pipewire-pulse.',
    ALSA_ONLY: 'This system has no PulseAudio or PipeWire, so there is no monitor of the output. Pick an input source here by hand.',
    NO_SERVER: 'No audio server or sound device was found. Check that PulseAudio or PipeWire is installed and running.',
  };
  function adviceFor(code) {
    return ADVICE[code] ? { code: 'LINUX_' + code, message: ADVICE[code] } : null;
  }

  const api = { adviceFor, ADVICE, systemEnv, parseDefaultSink, parseSources, monitorOfSink, matchDevice, resolve, isRelevantEvent };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVLinuxMonitor = api;
})();
