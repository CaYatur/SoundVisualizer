/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* REHBERLİ SES ONARIMI (#1285).

   Ses gelmediğinde ne olduğunu bulan ve kullanıcıya ne önereceğine karar
   veren saf modül. Ölçüm (aygıt listesi, izin, ses sunucusu, sinyal) ana
   süreçte yapılır ve buraya "olgular" olarak gelir; karar burada verilir.
   Böylece çalıştıramadığımız platformların (macOS, Linux) yolu da testle
   sınanabilir.

   Kurallar:
   - Hiçbir değişiklik sessiz değil: her öneri bir düğmedir, kullanıcı seçer.
   - Mikrofon asla kendiliğinden önerilmez. Yalnız kullanıcı "mikrofonu da
     öner" dediyse ve ayrı, açık bir seçenek olarak gelir.
   - Bilerek seçilmiş sessizlik (kaynak yok, yalnız örnek ses) arıza değildir.
   - Metinler anahtar olarak döner (i18n.js MCP_I18N içinde "repair.*");
     arayüz ve otomasyon aynı anahtarları kendi dilinde gösterir.
   - Kayıt dökümü dosya yolu, belirteç ve ses içermez. */
(function () {
  const devicesLib = (typeof module !== 'undefined' && module.exports)
    ? require('./audio-devices.js')
    : (typeof window !== 'undefined' ? window.SVAudioDevices : null);

  /* Bu kadar süre hiç ses gelmezse "sinyal yok" sayılır. */
  const SILENT_MS = 4000;
  /* Ardışık bu kadar yeniden başlatma başarısızsa takılma sayılır. */
  const RESTART_LIMIT = 3;
  /* Sinyal yokken önerilecek diğer sistem sesi aygıtı sayısı. */
  const MAX_ALTERNATIVES = 3;

  function plat(p) {
    return p === 'darwin' || p === 'linux' ? p : 'win32';
  }

  function marked(devices, platform) {
    return devicesLib ? devicesLib.markLoopback(devices || [], platform) : (devices || []);
  }

  /* Mikrofon: sistem sesini vermeyen giriş aygıtı. */
  function isMic(device) {
    return !!device && device.kind === 'input' && !device.loopback;
  }

  /* "Varsayılan" kaynağın bu listede neye çözüleceği — ama mikrofona hiç
     düşmeden. audio-devices.pickDefault son çare olarak listenin ilk
     aygıtını seçer; o bir mikrofon olabilir, onarım önerisi olamaz. */
  function systemDefault(devices, platform) {
    const all = marked(devices, platform);
    return (
      all.find((d) => d.loopback && d.isDefault) ||
      all.find((d) => d.loopback) ||
      all.find((d) => d.kind === 'output' && d.isDefault && !isMic(d)) ||
      all.find((d) => d.kind === 'output' && !isMic(d)) ||
      null
    );
  }

  function isAppSource(s) {
    return !!s && typeof s === 'object' && s.kind === 'app';
  }

  function sameSources(a, b) {
    return JSON.stringify(a || []) === JSON.stringify(b || []);
  }

  /* Bilerek seçilmiş sessizlik: boş liste ya da yalnız örnek ses. */
  function intentionalSilence(sources) {
    return Array.isArray(sources) && (sources.length === 0 || sources.every((s) => s === 'demo'));
  }

  function offer(id, key, action, extra) {
    return Object.assign({
      id: id,
      key: key,
      action: action,
      needsGrant: false,
      explicit: false,
      mic: false,
      detail: '',
    }, extra || {});
  }

  /* Tanılama hata kodu → bulgu ve öneriler. Kod yalnız ayrıntıda görünür;
     kullanıcıya giden metin anahtardan gelir. */
  function diagnosticFindings(code, p, facts) {
    const f = [];
    const o = [];
    switch (code) {
      case 'HELPER_MISSING':
      case 'RUNTIME_MISSING':
      case 'AUDIFY_MISSING':
        f.push({ code: code, key: 'repair.find.installDamaged' });
        o.push(offer('reinstall', 'repair.offer.reinstall', { type: 'open-help', topic: 'reinstall' }));
        break;
      case 'AUDIFY_LOAD_FAILED':
      case 'NATIVE_ABI_MISMATCH':
        f.push({ code: code, key: 'repair.find.engineLoad' });
        o.push(offer('retry', 'repair.offer.retry', { type: 'retry' }));
        o.push(offer('reinstall', 'repair.offer.reinstall', { type: 'open-help', topic: 'reinstall' }));
        break;
      case 'NODE_NOT_FOUND':
        /* Paketli uygulama yardımcıyı kendi ikilisiyle çalıştırır; bu kod
           yalnız o yol da olmadığında görülür. Kurulum en son çaredir,
           yalnız Windows'ta ve her zaman açık onayla. */
        f.push({ code: code, key: 'repair.find.runtimeMissing' });
        o.push(offer('retry', 'repair.offer.retry', { type: 'retry' }));
        if (p === 'win32') {
          o.push(offer('install-runtime', 'repair.offer.installRuntime', { type: 'install-runtime' }, { needsGrant: true, explicit: true }));
        } else {
          o.push(offer('reinstall', 'repair.offer.reinstall', { type: 'open-help', topic: 'reinstall' }));
        }
        break;
      case 'ACCESS_DENIED':
        f.push({ code: code, key: 'repair.find.accessDenied.' + p });
        if (p === 'linux') o.push(offer('server-help', 'repair.offer.serverHelp', { type: 'open-help', topic: 'linux-server' }));
        else o.push(offer('open-settings', 'repair.offer.openPrivacy.' + p, { type: 'open-settings', target: p === 'darwin' ? 'mac-microphone' : 'win-privacy' }, { needsGrant: true }));
        o.push(offer('retry', 'repair.offer.retry', { type: 'retry' }));
        break;
      case 'NO_DEVICES':
        if (p === 'linux' && facts.linux && facts.linux.server === false) {
          f.push({ code: 'LINUX_SERVER_DOWN', key: 'repair.find.serverDown' });
          o.push(offer('server-help', 'repair.offer.serverHelp', { type: 'open-help', topic: 'linux-server' }));
        } else {
          f.push({ code: code, key: 'repair.find.noDevices.' + p });
          if (p === 'linux') o.push(offer('server-help', 'repair.offer.serverHelp', { type: 'open-help', topic: 'linux-server' }));
          else o.push(offer('open-settings', 'repair.offer.openSound.' + p, { type: 'open-settings', target: p === 'darwin' ? 'mac-sound' : 'win-sound' }));
        }
        o.push(offer('retry', 'repair.offer.retry', { type: 'retry' }));
        break;
      default:
        // Zaman aşımı, başlatılamama, beklenmedik çıkış, bozuk çıktı
        f.push({ code: code || 'UNKNOWN', key: 'repair.find.helperFailed' });
        o.push(offer('retry', 'repair.offer.retry', { type: 'retry' }));
        o.push(offer('reinstall', 'repair.offer.reinstall', { type: 'open-help', topic: 'reinstall' }));
    }
    return { findings: f, offers: o };
  }

  /* Sinyal yokken sırayla: varsayılan sistem sesi, diğer sistem sesi
     aygıtları, belirli bir uygulama, en son (istenirse) mikrofon. */
  function signalOffers(devices, sources, p, facts) {
    const o = [];
    const all = marked(devices, p);
    const def = systemDefault(all, p);
    if (def && !sameSources(sources, ['default'])) {
      o.push(offer('switch-default', 'repair.offer.switchDefault', { type: 'switch-sources', sources: ['default'] }, { detail: def.name }));
    }
    /* Varsayılan ya zaten seçili ya da yukarıda önerildi; ikisinde de
       aynı aygıtı ayrıca saymıyoruz. */
    const selectedNames = new Set((sources || []).filter((s) => typeof s === 'string'));
    const others = all.filter((d) => d.loopback && !selectedNames.has(d.name) && (!def || d.name !== def.name));
    for (const d of others.slice(0, MAX_ALTERNATIVES)) {
      o.push(offer('switch:' + d.name, 'repair.offer.switchDevice', { type: 'switch-sources', sources: [d.name] }, { detail: d.name }));
    }
    if (facts.appCapture !== false) {
      o.push(offer('pick-app', 'repair.offer.pickApp', { type: 'open-picker' }));
    }
    if (facts.wantMic) {
      for (const d of all.filter(isMic).slice(0, MAX_ALTERNATIVES)) {
        if (selectedNames.has(d.name)) continue;
        o.push(offer('mic:' + d.name, 'repair.offer.switchMic', { type: 'switch-sources', sources: [d.name] }, { detail: d.name, explicit: true, mic: true }));
      }
    }
    return o;
  }

  /* Olgulardan bulgulara ve önerilere.
     facts = {
       platform, packaged,
       diagnostic: { ok, error: { code }, devices: [{ name, kind, isDefault }] },
       sources,                 // audio.sources (dizi; aygıt adı, 'default', 'demo' ya da uygulama nesnesi)
       inputVia,                // '' | 'bridge' | 'phone': görüntü yerel yakalamayı dinlemiyor
       signal: { capturing, silentMs },
       expecting,               // kullanıcı şu an ses çaldığını söylüyor (sinyal kontrolü için)
       capture: { restarts, status },
       mac: { permission, helper, nativeSystem },
       linux: { pactl, server, defaultMonitor },
       appCapture,              // uygulama başına yakalama bu sistemde var mı
       wantMic,                 // kullanıcı mikrofonun da önerilmesini istedi
     }
     Sonuç: { state: 'healthy'|'intentional'|'problem', findings, offers } */
  function assess(facts) {
    const F = facts || {};
    const p = plat(F.platform);
    const sources = Array.isArray(F.sources) ? F.sources : ['default'];
    const diag = F.diagnostic || {};
    const findings = [];
    let offers = [];
    const restart = offer('restart', 'repair.offer.restart', { type: 'restart' });

    if (intentionalSilence(sources)) {
      findings.push({ code: 'INTENTIONAL_SILENCE', key: 'repair.find.intentionalSilence' });
      const def = diag.ok ? systemDefault(diag.devices, p) : null;
      if (def) {
        offers.push(offer('switch-default', 'repair.offer.switchDefault', { type: 'switch-sources', sources: ['default'] }, { detail: def.name }));
      }
      return { state: 'intentional', findings: findings, offers: offers };
    }

    if (!diag.ok) {
      const code = (diag.error && diag.error.code) || 'UNKNOWN';
      const r = diagnosticFindings(code, p, F);
      return { state: 'problem', findings: r.findings, offers: r.offers };
    }

    const all = marked(diag.devices, p);
    const hasLoopback = all.some((d) => d.loopback);
    const nativeMac = p === 'darwin' && F.mac && F.mac.nativeSystem === true;

    if (F.inputVia === 'bridge' || F.inputVia === 'phone') {
      findings.push({ code: 'REMOTE_INPUT', key: 'repair.find.remoteInput.' + F.inputVia });
    }

    // Sistem sesi kaynağı olması gerekirken yok
    const L = p === 'linux' ? (F.linux || {}) : null;
    /* Linux'ta ses sunucusuna sorulan durum (#1284): genel "monitör yok"
       yerine makineye uyan neden ve bir sonraki adım. */
    const LINUX_SETUP = {
      NO_PULSE_LAYER: ['LINUX_NO_PULSE_LAYER', 'repair.find.linux.noPulseLayer', offer('linux-pulse', 'repair.offer.linuxPulseHelp', { type: 'open-help', topic: 'linux-pulse-layer' })],
      ALSA_ONLY: ['LINUX_ALSA_ONLY', 'repair.find.linux.alsaOnly', offer('pick-source', 'repair.offer.pickSource', { type: 'open-picker' })],
      NO_DEFAULT_SINK: ['LINUX_NO_DEFAULT_SINK', 'repair.find.linux.noDefaultSink', offer('pick-source', 'repair.offer.pickSource', { type: 'open-picker' })],
      MONITOR_MISSING: ['LINUX_MONITOR_MISSING', 'repair.find.noDefaultMonitor', offer('pick-source', 'repair.offer.pickSource', { type: 'open-picker' })],
    };
    if (!hasLoopback && !nativeMac) {
      if (L && (L.server === false || L.setupCode === 'SERVER_DOWN')) {
        findings.push({ code: 'LINUX_SERVER_DOWN', key: 'repair.find.serverDown' });
        offers.push(offer('server-help', 'repair.offer.serverHelp', { type: 'open-help', topic: 'linux-server' }));
      } else if (L && L.monitor && L.defaultMonitor === null) {
        findings.push({ code: 'LINUX_MONITOR_NOT_VISIBLE', key: 'repair.find.linux.notVisible' });
        offers.push(offer('linux-lib', 'repair.offer.linuxLibHelp', { type: 'open-help', topic: 'linux-client-lib' }));
      } else if (L && LINUX_SETUP[L.setupCode]) {
        const [code, key, o] = LINUX_SETUP[L.setupCode];
        findings.push({ code: code, key: key });
        offers.push(o);
      } else {
        findings.push({ code: 'NO_LOOPBACK_' + p.toUpperCase(), key: 'repair.find.noSystemSource.' + p });
        if (p === 'darwin') offers.push(offer('mac-help', 'repair.offer.macLoopbackHelp', { type: 'open-help', topic: 'mac-loopback' }));
        else if (p === 'linux') offers.push(offer('server-help', 'repair.offer.serverHelp', { type: 'open-help', topic: 'linux-server' }));
        else offers.push(offer('open-settings', 'repair.offer.openSound.win32', { type: 'open-settings', target: 'win-sound' }));
      }
    } else if (L && L.monitor && L.defaultMonitor === null) {
      /* Sunucunun monitörü var ama ses modülü görmüyor; "Varsayılan" ad
         kalıbına düşüyor ve başka bir çıkışın monitörünü dinliyor olabilir. */
      findings.push({ code: 'LINUX_MONITOR_NOT_VISIBLE', key: 'repair.find.linux.notVisible' });
      offers.push(offer('linux-lib', 'repair.offer.linuxLibHelp', { type: 'open-help', topic: 'linux-client-lib' }));
    } else if (L && L.defaultMonitor === null) {
      findings.push({ code: 'LINUX_NO_DEFAULT_MONITOR', key: 'repair.find.noDefaultMonitor' });
      offers.push(offer('pick-source', 'repair.offer.pickSource', { type: 'open-picker' }));
    }

    // macOS uygulama/sistem sesi izni
    const wantsApp = sources.some(isAppSource);
    if (p === 'darwin' && F.mac && F.mac.permission === false && (wantsApp || nativeMac)) {
      findings.push({ code: 'MAC_PERMISSION_OFF', key: 'repair.find.macPermission' });
      offers.push(offer('mac-permission', 'repair.offer.macPermission', { type: 'request-permission' }, { needsGrant: true }));
    }
    /* Linux'ta uygulama başına yakalama pactl ve parec ister. Sistem paketi
       uygulama tarafından kurulmaz (sudo ve dağıtıma göre paket yöneticisi
       gerekir); kullanıcıya kopyalanabilir komut gösterilir. */
    if (p === 'linux' && wantsApp && F.linux && (F.linux.pactl === false || F.linux.parec === false)) {
      findings.push({
        code: 'LINUX_TOOLS_MISSING',
        key: 'repair.find.linuxTools',
        detail: [F.linux.pactl === false && 'pactl', F.linux.parec === false && 'parec'].filter(Boolean).join(', '),
      });
      offers.push(offer('linux-tools', 'repair.offer.linuxTools', { type: 'open-help', topic: 'linux-tools' }));
    }
    if (p === 'darwin' && wantsApp && F.mac && F.mac.helper === false) {
      findings.push({ code: 'MAC_HELPER_MISSING', key: 'repair.find.macHelper' });
      offers.push(offer('reinstall', 'repair.offer.reinstall', { type: 'open-help', topic: 'reinstall' }));
    }

    // Seçili aygıtlardan kaybolan var mı
    const names = new Set(all.map((d) => d.name));
    const missing = sources.filter((s) => typeof s === 'string' && s !== 'default' && s !== 'demo' && !names.has(s));
    if (missing.length) {
      const def = systemDefault(all, p);
      for (const m of missing) findings.push({ code: 'SOURCE_MISSING', key: 'repair.find.sourceMissing', detail: m });
      if (def) {
        const next = [];
        for (const s of sources) {
          const v = missing.indexOf(s) >= 0 ? 'default' : s;
          if (!next.some((x) => sameSources([x], [v]))) next.push(v);
        }
        offers.push(offer('replace-missing', 'repair.offer.replaceMissing', { type: 'switch-sources', sources: next }, { detail: def.name }));
      }
    }

    // Yakalama tekrar tekrar düşüyor
    const cap = F.capture || {};
    if ((cap.restarts || 0) >= RESTART_LIMIT) {
      findings.push({ code: 'CAPTURE_STALLED', key: 'repair.find.captureStalled' });
    }

    // Sinyal: kaynak açık ama ses yok
    const sig = F.signal || {};
    const silent = sig.capturing && typeof sig.silentMs === 'number' && sig.silentMs >= SILENT_MS;
    if (silent && F.expecting !== false && F.inputVia !== 'bridge' && F.inputVia !== 'phone') {
      findings.push({ code: 'NO_SIGNAL', key: 'repair.find.noSignal' });
      for (const o of signalOffers(all, sources, p, F)) {
        if (!offers.some((x) => x.id === o.id)) offers.push(o);
      }
    }

    if (!findings.length) {
      return { state: 'healthy', findings: [{ code: 'OK', key: 'repair.find.healthy' }], offers: [restart] };
    }
    if (!offers.some((x) => x.id === 'restart')) offers.push(restart);
    /* Mikrofon her durumda sonda, açık seçim olarak. */
    offers = offers.filter((o) => !o.mic).concat(offers.filter((o) => o.mic));
    const onlyInfo = findings.every((f) => f.code === 'REMOTE_INPUT');
    return { state: onlyInfo ? 'healthy' : 'problem', findings: findings, offers: offers };
  }

  /* --------------------------------------------------------------------
     Sinyal izleyici: ham yakalama karesinin zaman dizisi (Uint8, 128 orta).
     Zaman çizelgesinin iç sesi karışmadan, yakalama geri çağrısının
     başında beslenir; yoksa ölü bir kaynak çizelge çalarken canlı görünür. */
  function createSignalWatch(opts) {
    const o = opts || {};
    const threshold = typeof o.threshold === 'number' ? o.threshold : 2;
    const stride = o.stride || 8;
    let first = 0;
    let lastLoud = 0;
    return {
      push(time, now) {
        if (!time || !time.length) return;
        if (!first) first = now;
        for (let i = 0; i < time.length; i += stride) {
          const v = time[i] - 128;
          if (v > threshold || v < -threshold) { lastLoud = now; return; }
        }
      },
      reset() { first = 0; lastLoud = 0; },
      state(now) {
        if (!first) return { capturing: false, silentMs: null };
        return { capturing: true, silentMs: now - (lastLoud || first) };
      },
    };
  }

  /* --------------------------------------------------------------------
     Kayıt dökümü temizliği: kullanıcı adı taşıyan yollar, belirteçler ve
     uzun gizli değerler hata raporuna girmez. */
  function redact(value) {
    let s = String(value == null ? '' : value);
    s = s.replace(/\b[A-Za-z]:[\\/][^\s'"<>|]*/g, '<path>');
    s = s.replace(/\\\\[^\s'"<>|]+/g, '<path>');
    s = s.replace(/(^|[\s'"(=])\/(?:home|Users|root|var|tmp|private|opt|mnt|media|run)\/[^\s'"<>|)]*/g, '$1<path>');
    s = s.replace(/(token|secret|password|passwd|key|auth|bearer)(["']?\s*[:=]\s*["']?)[^\s"'&,;]+/gi, '$1$2<redacted>');
    s = s.replace(/\b[A-Za-z0-9+/_-]{32,}={0,2}/g, '<redacted>');
    return s;
  }

  /* Kaynak listesinin dökümdeki hali: uygulama nesnesinden yalnız görünen
     ad (match bir yürütülebilir yol olabilir). */
  function describeSources(sources) {
    return (Array.isArray(sources) ? sources : []).map((s) => {
      if (isAppSource(s)) return 'app:' + redact(s.label || 'app');
      return redact(String(s));
    });
  }

  function clone(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  }

  /* --------------------------------------------------------------------
     Onarım oturumu: denenenler, seçimler, sonuçlar ve geri alma. */
  function createSession(opts) {
    const o = opts || {};
    const now = o.now || (() => Date.now());
    const platform = plat(o.platform);
    const started = now();
    const steps = [];
    const undo = [];
    let lastAssessment = null;

    function push(entry) {
      steps.push(Object.assign({ at: now() }, entry));
      if (steps.length > 200) steps.shift();
    }

    return {
      platform: platform,
      assessed(assessment, facts) {
        lastAssessment = assessment;
        const F = facts || {};
        const devices = (F.diagnostic && F.diagnostic.devices) || [];
        push({
          kind: 'diagnose',
          state: assessment.state,
          codes: assessment.findings.map((f) => f.code),
          offers: assessment.offers.map((x) => x.id),
          sources: describeSources(F.sources),
          devices: marked(devices, platform).map((d) => redact(d.name) + ' [' + (d.kind || '?') + (d.loopback ? ', system' : '') + (d.isDefault ? ', default' : '') + ']'),
          diagnosticCode: F.diagnostic && F.diagnostic.error ? F.diagnostic.error.code : '',
        });
      },
      offerById(id) {
        return lastAssessment ? lastAssessment.offers.find((x) => x.id === id) || null : null;
      },
      /* choice: 'accepted' | 'declined' | 'cancelled' */
      choice(offerId, choice) { push({ kind: 'choice', offer: offerId, choice: choice }); },
      /* result: 'ok' | 'failed' | 'skipped' | 'cancelled' | 'needs-user' */
      result(offerId, result, detail) { push({ kind: 'result', offer: offerId, result: result, detail: detail ? redact(detail) : '' }); },
      sourcesChanged(prev, next) {
        undo.push(clone(prev));
        if (undo.length > 20) undo.shift();
        push({ kind: 'sources', from: describeSources(prev), to: describeSources(next) });
      },
      canUndo() { return undo.length > 0; },
      /* Son kaynak değişikliğinden önceki liste (kopya; boş liste de geçerli). */
      takeUndo(current) {
        if (!undo.length) return null;
        const prev = undo.pop();
        push({ kind: 'undo', from: describeSources(current), to: describeSources(prev) });
        return prev;
      },
      steps() { return steps.map((s) => Object.assign({}, s)); },
      exportText(meta) {
        const m = meta || {};
        const lines = [
          'SoundVisualizer audio repair log',
          'version: ' + redact(m.version || '?'),
          'platform: ' + platform + (m.arch ? ' ' + redact(m.arch) : '') + (m.osRelease ? ' (' + redact(m.osRelease) + ')' : ''),
          'packaged: ' + (m.packaged ? 'yes' : 'no'),
          'started: ' + new Date(started).toISOString(),
          '',
        ];
        for (const s of steps) {
          const t = new Date(s.at).toISOString();
          if (s.kind === 'diagnose') {
            lines.push(t + ' diagnose state=' + s.state + (s.diagnosticCode ? ' error=' + s.diagnosticCode : '') + ' findings=' + s.codes.join(',') + ' offers=' + s.offers.map(redact).join(','));
            lines.push('    sources: ' + (s.sources.join(' | ') || '(none)'));
            lines.push('    devices: ' + (s.devices.join(' | ') || '(none)'));
          } else if (s.kind === 'choice') {
            lines.push(t + ' choice ' + redact(s.offer) + ' -> ' + s.choice);
          } else if (s.kind === 'result') {
            lines.push(t + ' result ' + redact(s.offer) + ' -> ' + s.result + (s.detail ? ' (' + s.detail + ')' : ''));
          } else if (s.kind === 'sources' || s.kind === 'undo') {
            lines.push(t + ' ' + (s.kind === 'undo' ? 'undo' : 'sources') + ' ' + (s.from.join(' | ') || '(none)') + ' => ' + (s.to.join(' | ') || '(none)'));
          }
        }
        return lines.join('\n') + '\n';
      },
    };
  }

  /* Durum tablosundaki her metin anahtarı (i18n testi bunları arar). */
  const KEYS = [
    'repair.find.installDamaged', 'repair.find.engineLoad', 'repair.find.runtimeMissing',
    'repair.find.accessDenied.win32', 'repair.find.accessDenied.darwin', 'repair.find.accessDenied.linux',
    'repair.find.serverDown', 'repair.find.noDevices.win32', 'repair.find.noDevices.darwin', 'repair.find.noDevices.linux',
    'repair.find.helperFailed', 'repair.find.intentionalSilence', 'repair.find.remoteInput.bridge', 'repair.find.remoteInput.phone',
    'repair.find.noSystemSource.win32', 'repair.find.noSystemSource.darwin', 'repair.find.noSystemSource.linux',
    'repair.find.noDefaultMonitor', 'repair.find.linuxTools', 'repair.find.linux.noPulseLayer', 'repair.find.linux.alsaOnly',
    'repair.find.linux.noDefaultSink', 'repair.find.linux.notVisible', 'repair.find.macPermission', 'repair.find.macHelper', 'repair.find.sourceMissing',
    'repair.find.captureStalled', 'repair.find.noSignal', 'repair.find.healthy',
    'repair.offer.reinstall', 'repair.offer.retry', 'repair.offer.installRuntime',
    'repair.offer.openPrivacy.win32', 'repair.offer.openPrivacy.darwin', 'repair.offer.serverHelp',
    'repair.offer.openSound.win32', 'repair.offer.openSound.darwin', 'repair.offer.restart',
    'repair.offer.switchDefault', 'repair.offer.switchDevice', 'repair.offer.pickApp', 'repair.offer.switchMic',
    'repair.offer.macLoopbackHelp', 'repair.offer.macPermission', 'repair.offer.linuxTools', 'repair.offer.replaceMissing',
    'repair.offer.linuxPulseHelp', 'repair.offer.pickSource', 'repair.offer.linuxLibHelp',
  ];

  const api = {
    assess, createSignalWatch, createSession, redact, describeSources, systemDefault, isMic,
    intentionalSilence, SILENT_MS, RESTART_LIMIT, KEYS,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVAudioRepair = api;
})();
