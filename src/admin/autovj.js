/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Tempo ve Otomatik VJ paneli.

   Tempo motoru (shared/tempo.js) panelin canlı önizleme ses motorundan
   beslenir — böylece görselleştirici penceresi kapalıyken de BPM okunur.
   Seçim ve sıra kuralları shared/autovj.js'te ve sınanabilir; burada
   yalnızca uygulama ve arayüz var.

   BU PANEL NEDEN YENİDEN YAZILDI

   1) SESSİZ BAŞARISIZLIK. Varsayılan kaynak "Sahneler"di. Kayıtlı sahnesi
      olmayan kullanıcıda seçim listesi boş kalıyor, değişim başarısız
      oluyor ve hiçbir yerde tek kelime çıkmıyordu. Ölçüldü: kaynak
      "Sahneler" + 0 sahne = sonsuza kadar hiçbir şey. Artık durum satırı
      sebebi yazıyor ve boş kaynak önceden uyarılıyor.

   2) PANELİN KENDİNİ YENİDEN ÇİZMESİ. Her değişimde P().rerender()
      çağrılıyordu; panelin tamamı yıkılıp yeniden kuruluyordu. Kullanıcı o
      sırada bir düğmeye basarsa tıklama, yerinden kaldırılmış bir düğüme
      gidiyor ve hiçbir şey olmuyordu — "düğmelere basınca bir şey olmuyor"
      şikâyetinin doğrudan sebebi. Artık çalışırken panel yeniden
      kurulmuyor; yalnızca durum satırı yerinde güncelleniyor.

   3) METİN KATMANI KAYBI. Metin katmanı da kind:'visualizer' taşıyor.
      Eski kod ilk 'visualizer' katmanını bulup türünü değiştiriyordu ve
      kullanıcının metin katmanını spektrum çizerine dönüştürüyordu.

   4) TEK KATMAN. Yalnızca ilk görselleştirici katmanı değişiyordu; iki
      görselleştiricili sahnede ikincisi hiç dokunulmadan kalıyordu.
*/
(function () {
  const P = () => window.SVPanel;
  const R = () => window.SVAutoVJRules;

  let tempo = null;
  let raf = 0;
  let started = false;
  let lastSwitch = 0; // saniye
  let barsSince = 0;
  let lastBpmPaint = 0;
  let lastOscClock = 0;
  let rules = null; // { cursors, last }
  let lastResult = null; // { kind, label } — durum satırı için
  let lastFailure = null; // { code, kind }
  /* Sayaçlar yalnızca ölçüm için. Eski kod her değişimde paneli yeniden
     kuruyordu; duman testi bunu "yeniden kurulum sayısı değişim sayısına
     yaklaşmıyor" diye sınıyor. Mutlak sıfır iddia edilemez: ışık aygıtı
     sayısı değişince admin zaten tüm paneli yeniden çiziyor (nadir, ama
     gerçek). */
  let panelRenders = 0;
  let switchCount = 0;

  const SOURCE_LABELS = [
    ['scenes', 'Sahneler'],
    ['visualizers', 'Görselleştiriciler'],
    ['palettes', 'Renk Şablonları'],
    ['backgrounds', 'Arkaplanlar'],
    ['custom', 'Özel'],
    ['all', 'Hepsi (sırayla)'],
  ];
  const CUSTOM_MODE_LABELS = [['sequential', 'Sırayla'], ['simultaneous', 'Hepsi aynı anda']];
  const UNIT_LABELS = [['bars', 'Ölçü'], ['seconds', 'Saniye']];
  const ORDER_LABELS = [['sequential', 'Sırayla'], ['random', 'Rastgele']];
  const PALETTE_SOURCE_LABELS = [
    ['both', 'Hepsi'], ['builtin', 'Hazır'], ['user', 'Kendi Yaptıklarım'],
  ];
  const VIS_TARGET_LABELS = [
    ['all', 'Tüm Görselleştirici Katmanları'], ['first', 'Yalnızca İlki'],
  ];
  const KIND_LABELS = {
    scenes: 'Sahne', visualizers: 'Görselleştirici', palettes: 'Renk Şablonu', backgrounds: 'Arkaplan', custom: 'Özel',
  };

  /* Kullanıcıya gösterilecek görselleştirici adları. Etiketler burada
     TEKRAR EDİLMİYOR: panelin kendi tür seçicisinden okunuyor, böylece yeni
     bir tür eklendiğinde iki liste ayrışamaz. */
  function visLabel(id) {
    const map = P().visualizerLabels ? P().visualizerLabels() : null;
    const raw = (map && map[id]) || id;
    return T(raw);
  }

  function T(s) {
    return window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s;
  }

  /* Kural modülünün dış dünyaya bakan bağlamı: sahneler ve paletler. */
  /* Elle sahne seçilmediyse çalışırken yalnız seçili sahne grubu dolaşılır (`all`: seçim listesi
     bütün sahneleri gösterir). */
  function ctxOf(cfg, all) {
    const a = R().normalize(cfg.autovj);
    const grouped = !all && !a.picks.scenes.length && P().groupScenes;
    return {
      scenes: (grouped ? P().groupScenes() : cfg.scenes) || [],
      builtinPalettes: window.SV.GRADIENT_PRESETS || [],
      userPalettes: cfg.userPresets || [],
      paletteSource: a.paletteSource,
      // User Studio presets; the rules keep only shader backgrounds
      studioPresets: window.SVPresets && window.SVPresets.all ? window.SVPresets.all() : [],
    };
  }

  // --------------------------------------------------------------------------
  // Değişimi uygula
  // --------------------------------------------------------------------------

  /* Sahne uygulama KOPYALANMIYOR.

     Burada 17 anahtarı elle kopyalayan bir sürüm vardı ve üç şeyi
     kaçırıyordu: karartma koruması (karartma açıkken sahne doğrudan
     yazılınca sahnedeki karartma kalkıyordu), görsel nesnelerin
     normalleştirilmesi ve katman yığını durumunun eşitlenmesi. Bunların
     hepsi panelin kendi sahne yükleyicisinde zaten var; ikinci bir kopya
     tutmak yalnızca ikisinin ayrışmasını beklemek olurdu.

     Yükleyici kendi push()'unu ve render()'ını yapıyor: sahne değişimi
     panelde görünen her şeyi değiştirdiği için yeniden çizim burada
     istenen davranış. */
  function applyScene(sceneItem) {
    if (!P().applyScene) return false;
    P().applyScene(String(sceneItem.id));
    return true;
  }

  /* Katman başına AYRI görselleştirici.

     Tüm katmanlara aynı türü yazmak iki görselleştiriciyi tek
     görselleştiricinin iki kopyasına çevirirdi; kullanıcının kurduğu katman
     düzeni görsel olarak yok olurdu. Her katman kendi çekimini alıyor. */
  function applyVisualizer(cfg, items, targets) {
    const layers = R().visualizerLayers(cfg.layers);

    if (layers.length) {
      const hit = targets === 'first' ? layers.slice(0, 1) : layers;
      hit.forEach((l, i) => { l.type = items[i % items.length].id; });
      return true;
    }
    // Yığında görselleştiricilerin hepsi kilitliyse değiştirilecek bir şey yok
    if ((cfg.layers || []).some((l) => l && l.kind === 'visualizer' && l.locked)) return false;
    if (cfg.visualizer) { cfg.visualizer.type = items[0].id; return true; }
    return false;
  }

  /* Background switch. Stock modes set the type; a Studio preset sets
     type 'custom' plus the preset id, which is how the renderer resolves
     custom backgrounds (layer.presetId, or custom.backgroundId outside the
     layer stack). Locked or hidden background layers are never touched,
     and a transparent (stream overlay) background is left alone so the
     overlay keeps its alpha. */
  function applyBackground(cfg, item) {
    if (!item || !item.id) return false;
    const preset = item.presetId || null;
    const type = preset ? 'custom' : item.id;
    const setCustom = () => {
      if (preset) cfg.custom = Object.assign({}, cfg.custom, { backgroundId: preset });
    };
    const layers = R().backgroundLayers(cfg.layers);
    if (layers.length) {
      layers.forEach((l) => { l.type = type; l.presetId = preset; });
      return true;
    }
    // Background layers exist but all are locked or transparent: report it, do not fall back
    if ((cfg.layers || []).some((l) => l && l.kind === 'background' && (l.locked || R().isTransparentBackground(l)))) return false;
    if (!cfg.background || cfg.background.transparent || cfg.background.type === 'transparent') return false;
    cfg.background.type = type;
    setCustom();
    return true;
  }

  function applyPalette(cfg, item) {
    const colors = (item && item.colors) || null;
    if (!colors || !colors.length) return false;
    /* Paleti hem arkaplan gradyanına hem görselleştirici renklerine uygula.
       Eskiden yalnızca gradyana yazılıyordu; arkaplan gradyan kipinde
       değilse ekranda hiçbir şey değişmiyor, kullanıcı da renk şablonu
       değişiminin çalışmadığını sanıyordu. */
    let touched = false;
    if (cfg.background && cfg.background.gradient) {
      cfg.background.gradient.colors = colors.slice();
      touched = true;
    }
    if (cfg.visualizer) {
      cfg.visualizer.color = colors[0];
      if (colors.length > 1) cfg.visualizer.color2 = colors[colors.length - 1];
      // Yığında ilk görselleştirici katmanına da (kopyası genel rengi eziyordu)
      // Kilitli katmanın kendi rengi korunur (setEffective kilide bakar)
      const L = window.SVLayers;
      if (L && L.setEffective) {
        L.setEffective(cfg, 'visualizer.color', cfg.visualizer.color);
        L.setEffective(cfg, 'visualizer.color2', cfg.visualizer.color2);
      }
      touched = true;
    }
    return touched;
  }

  /* Bir değişim uygula.
     Dönüş: { ok, kind, pushed } ya da { ok:false, code, kind } */
  function applySwitch() {
    const target = window.SVTimelineTarget;
    return target ? target.withManual(applySwitchManual) : applySwitchManual();
  }
  function applySwitchManual() {
    const cfg = P().cfg();
    const a = R().normalize(cfg.autovj);
    const ctx = ctxOf(cfg);

    /* Kaç farklı tür gerekiyor: her görselleştirici katmanı kendi çekimini
       alacak. Diğer kaynaklarda tek öğe yeter. */
    const layerCount = a.visualizerTargets === 'first'
      ? 1 : Math.max(1, R().visualizerLayers(cfg.layers).length);

    const res = R().plan(cfg.autovj, ctx, rules, layerCount);
    if (!res.ok) {
      lastFailure = { code: res.code, kind: res.kind };
      lastResult = null;
      return res;
    }
    rules = res.state;

    let done = false;
    let pushed = false;
    const applyStep = (step) => {
      // A scene load replaces the config object, so read it again per step
      const c = P().cfg();
      if (step.kind === 'scenes') { const ok = applyScene(step.item); if (ok) pushed = true; return ok; }
      if (step.kind === 'visualizers') return applyVisualizer(c, step.items, a.visualizerTargets);
      if (step.kind === 'palettes') return applyPalette(c, step.item);
      if (step.kind === 'backgrounds') return applyBackground(c, step.item);
      return false;
    };
    const stepLabel = (step) => (step.kind === 'visualizers'
      ? step.items.map((x) => visLabel(x.id)).join(' + ')
      : T(step.item.label));
    if (res.steps) {
      // custom + simultaneous: every selected kind changes in this step
      const hit = res.steps.filter((step) => applyStep(step));
      done = hit.length > 0;
      if (done) {
        lastFailure = null;
        switchCount++;
        lastResult = { kind: 'custom', label: hit.map((step) => T(KIND_LABELS[step.kind]) + ': ' + stepLabel(step)).join(' · ') };
        return { ok: true, kind: 'custom', pushed };
      }
    } else {
      done = applyStep(res);
    }

    if (!done) {
      lastFailure = { code: 'EMPTY', kind: res.kind };
      lastResult = null;
      return { ok: false, code: 'EMPTY', kind: res.kind };
    }
    lastFailure = null;
    switchCount++;
    lastResult = {
      kind: res.kind,
      label: res.kind === 'visualizers'
        ? res.items.map((x) => visLabel(x.id)).join(' + ')
        : res.item.label,
    };
    return { ok: true, kind: res.kind, pushed };
  }

  // --------------------------------------------------------------------------
  // Durum satırı — kullanıcı çalıştığını GÖRSÜN
  // --------------------------------------------------------------------------
  /* Son satırın bir uyarı olup olmadığı: ikon metinden değil bundan (#665) */
  let statusWarn = false;

  /* Durum satırını yerinde yazar; değişmediyse DOM'a dokunmaz. */
  function paintStatus(st, text) {
    const icon = statusWarn ? 'warning' : '';
    if (st._svText === text && st._svIcon === icon) return;
    st._svText = text;
    st._svIcon = icon;
    if (window.SVIcons && st.nodeType === 1) window.SVIcons.set(st, icon, text);
    else st.textContent = text;
  }

  function statusText(a, ctx) {
    statusWarn = false;
    if (!a.enabled) return T('Otomatik VJ kapalı.');

    const d = R().diagnose(cfg0(), ctx);
    if (!d.ok) {
      statusWarn = true;
      if (a.source === 'scenes' && (cfg0().scenes || []).length) return T('Seçili sahne grubunda sahne yok. Başka bir grup seçin ya da bu gruba sahne ekleyin.');
      if (a.source === 'scenes') return T('Kayıtlı sahne yok. Canlı sayfasında “Örnek sahneleri ekle”ye basın, “Kaydet” ile kendi sahnenizi saklayın ya da başka bir kaynak seçin.');
      if (a.source === 'palettes') return T('Seçilen kaynakta renk şablonu yok.');
      return T('Bu kaynakta değiştirilecek bir şey yok.');
    }

    const parts = [];
    if (lastResult) {
      parts.push(T('Son değişim') + ': ' + T(KIND_LABELS[lastResult.kind] || lastResult.kind)
        + ' → ' + lastResult.label);
    }
    if (lastFailure) {
      parts.push(T('Son deneme başarısız') + ': ' + T(KIND_LABELS[lastFailure.kind] || lastFailure.kind));
      // Neden kilitse söylenir: kilitli katmana Otomatik VJ bilerek dokunmuyor
      const full = P().cfg();
      if (lastFailure.kind === 'visualizers' && (full.layers || []).some((l) => l && l.kind === 'visualizer' && l.locked)) {
        parts.push(T('görselleştirici katmanları kilitli'));
      }
    }

    // Sıradaki değişime kalan
    if (a.unit === 'seconds') {
      const left = Math.max(0, a.interval - (performance.now() / 1000 - lastSwitch));
      parts.push(T('sıradaki') + ': ' + left.toFixed(1) + ' ' + T('sn'));
    } else {
      const left = Math.max(0, a.interval - barsSince);
      parts.push(T('sıradaki') + ': ' + left + ' ' + T('ölçü'));
    }
    if (a.source === 'all' && d.skipped && d.skipped.length) {
      parts.push(T('atlanan') + ': ' + d.skipped.map((k) => T(KIND_LABELS[k] || k)).join(', '));
    }
    return parts.join('  ·  ');
  }

  // statusText içinde ham yapılandırma gerekiyor (diagnose normalize ediyor)
  function cfg0() {
    return P().cfg().autovj;
  }

  /* OSC saati (#437). Karartma admin.js'te, deste ve zaman çizelgesi kendi
     panellerinde durur. Yoklarsa alan boş kalır; ana süreç parçayı ekler. */
  function oscClockPayload(tempo, audio, cfg) {
    const bg = (cfg && cfg.background) || {};
    const show = {
      blackout: !!(window.SVShow && window.SVShow.blackout),
      timeline: false,
      deck: null,
      palette: typeof bg.colorMode === 'string' ? bg.colorMode : '',
      brightness: bg.gradient && Number.isFinite(bg.gradient.brightness) ? bg.gradient.brightness : 1,
      transition: cfg.transition && typeof cfg.transition.type === 'string' ? cfg.transition.type : '',
      autovj: !!(cfg.autovj && cfg.autovj.enabled),
      layers: Array.isArray(cfg.layers) ? cfg.layers.slice(0, 32).map((l) => ({
        name: l && typeof l.name === 'string' ? l.name : '',
        opacity: l && Number.isFinite(Number(l.opacity)) ? Number(l.opacity) : 1,
        enabled: !l || l.enabled !== false,
      })) : [],
    };
    try {
      const tp = window.SVTimelinePanel;
      const tr = tp && typeof tp.transport === 'function' ? tp.transport() : null;
      if (tr) show.timeline = tr.playing === true;
    } catch { /* zaman çizelgesi yok */ }
    try {
      const panel = window.SVClipDeckPanel;
      const eng = panel && typeof panel.engine === 'function' ? panel.engine() : null;
      const slots = eng && typeof eng.activeSlots === 'function' ? eng.activeSlots() : null;
      if (slots) {
        let best = null;
        const parts = [];
        for (const s of slots) {
          if (!best || (s.startedAt || 0) >= (best.startedAt || 0)) best = s;
          if (s.slot) parts.push(s.slot.row + ':' + s.slot.col);
        }
        show.deck = {
          row: best && best.slot ? best.slot.row : -1,
          col: best && best.slot ? best.slot.col : -1,
          active: parts.join(','),
        };
      }
    } catch { /* klip destesi yok */ }
    return {
      beat: tempo.barPosition + 1,
      beatsPerBar: tempo.beatsPerBar,
      bpm: tempo.bpm,
      phase: tempo.phase,
      confidence: tempo.confidence,
      playing: !!(audio && audio.ready),
      hostTime: Date.now(),
      show,
    };
  }

  // --------------------------------------------------------------------------
  // Döngü
  // --------------------------------------------------------------------------
  /* Panel küçültülünce kareler saniyede bire iniyor: 100 ms kare gelmezse adımı
     zamanlayıcı atar, geçişler ve vuruş çıkışı sürer. */
  let lastStep = 0;
  function loop() {
    raf = requestAnimationFrame(loop);
    step();
  }
  function step() {
    const stepMs = lastStep ? performance.now() - lastStep : 16.7;
    lastStep = performance.now();
    const audio = window.SVPreview && window.SVPreview.audioEngine ? window.SVPreview.audioEngine() : null;
    if (!audio || !tempo) return;
    /* Yedek makine birincili izlerken Otomatik VJ karar vermez (#540):
       seçimler birincilden gelir; kendi seçimi görüntüyü ayrıştırırdı.
       Yetkiyi alınca kaldığı yerden sürer. Tempo motoru yine de çalışır
       (#815): devralmada soğuk başlamasın, izlerken birincilin ızgarasında. */
    // Yedek izlerken ya da yetki yedekteyken (birincil geri çekildi, #814) karar yok
    const held = !!(window.SVRedundancyPanel && (window.SVRedundancyPanel.following() || window.SVRedundancyPanel.steppedBack()));
    const cfg = P().cfg();
    const a = R().normalize(cfg.autovj);
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, stepMs / 1000);

    tempo.beatsPerBar = a.beatsPerBar;
    if (a.bpmLock > 0) tempo.setLock(a.bpmLock);
    else if (tempo.locked) tempo.setLock(0);

    // Ortak vuruş saati: dış kaynak ya da elle tutulan ızgara motoru sürer (yedek izlerken birincilinki)
    const watching = !!(window.SVRedundancyPanel && window.SVRedundancyPanel.following());
    if (window.SVBeatPanel) window.SVBeatPanel.frame(tempo, now, cfg, watching);
    const fired = tempo.update(audio, now, dt);
    if (window.SVBeatPanel) window.SVBeatPanel.heard(tempo, now);
    if (fired && tempo.barPosition === 0) barsSince++;
    reportGrid(tempo, now);
    /* OSC çıkışı (#437): tempo motorunun vuruşu, ölçüdeki yeri 1..N. Yalnız
       çıkış açıkken: kapalıyken her vuruşta boşuna IPC olmasın. */
    if (fired && cfg.oscOut && cfg.oscOut.enabled && window.api && window.api.reportTempoBeat) {
      window.api.reportTempoBeat({
        beat: tempo.barPosition + 1,
        beatsPerBar: tempo.beatsPerBar,
        bpm: tempo.bpm,
        phase: tempo.phase,
        confidence: tempo.confidence,
        hostTime: Date.now(),
      });
    }
    /* Faz ölçer hızında değil, tempo motorunun kendi karesinde gider.
       50 ms, vuruşlar arasında bir süpürme için yeter ve paneli meşgul etmez. */
    /* OSC çıkışı kapalıyken de, MQTT ya da telefon kumandası dinliyorsa durum seyrek gider
       (saniyede dört): karartma, tempo ve çizelge onlarda da güncel kalsın. */
    const oscOn = !!(cfg.oscOut && cfg.oscOut.enabled);
    const liveWanted = oscOn || !!(cfg.mqtt && cfg.mqtt.enabled) || !!(cfg.stream && cfg.stream.enabled && cfg.stream.remote !== false);
    if (liveWanted && window.api && window.api.reportTempoClock && now - lastOscClock >= (oscOn ? 0.05 : 0.25)) {
      lastOscClock = now;
      window.api.reportTempoClock(oscClockPayload(tempo, audio, cfg));
    }

    if (now - lastBpmPaint > 0.2) {
      lastBpmPaint = now;
      const el = document.getElementById('bpmValue');
      if (el) el.textContent = tempo.bpm ? Math.round(tempo.bpm) + ' BPM' : '— BPM';
      const conf = document.getElementById('bpmConf');
      if (conf) conf.style.width = Math.round(tempo.confidence * 100) + '%';
      if (window.api && window.api.mcpReportLive) window.api.mcpReportLive({ bpm: tempo.bpm || 0, confidence: tempo.confidence || 0 });
      const dot = document.getElementById('beatDot');
      if (dot) dot.classList.toggle('hit', tempo.energy > 0.35);
      /* Durum satırı yerinde güncelleniyor — paneli yeniden çizmeden.
         Yeniden çizmek kullanıcının tıklamasını düşürüyordu. */
      const st = document.getElementById('autovjStatus');
      if (st) paintStatus(st, statusText(a, ctxOf(cfg)));
    }

    /* Yetkisizken ölçü sayılmaz (#815): tempo izlerken akıyor; sayaç
       birikseydi devralma ya da geri verme anında hemen geçiş yapılırdı. */
    if (window.SVTriggerPanel) window.SVTriggerPanel.tick(audio, cfg, now, held);
    if (held) { barsSince = 0; lastSwitch = now; return; }
    if (!a.enabled) return;

    let due = false;
    if (a.unit === 'seconds') {
      due = now - lastSwitch >= a.interval;
    } else {
      due = barsSince >= a.interval;
      // Tempo bulunamıyorsa ölçü sayılamaz; zamana düş
      if (!tempo.bpm && now - lastSwitch > Math.max(4, a.interval * 2)) due = true;
    }
    if (!due) return;

    // Ölçü kipinde geçişi vuruşa hizala
    if (a.unit === 'bars' && tempo.bpm && !tempo.justFired()) return;

    lastSwitch = now;
    barsSince = 0;
    const res = applySwitch();
    /* SADECE gönder, yeniden çizme — panelin yeniden kurulması kullanıcının o
       anda yaptığı tıklamayı düşürüyordu. Sahne yükleyicisi kendi push'unu
       yaptığı için orada tekrar gönderilmiyor. */
    if (res.ok && !res.pushed) P().push(true);
  }

  /* VURUŞ EŞLEMESİ (#815). Rol açıkken ızgara saniyede on kez ana sürece
     (birincil atışa koyar); yedekte birincilin ızgarası gelince izlenir.
     `beatAt` son vuruşun duvar saati: iki makinenin performance.now()
     başlangıcı farklı, duvar saati farkı yedeklilik ölçüyor. */
  let lastGrid = 0;
  const errs = [];
  function wallOf(perfSec) { return Date.now() - (performance.now() / 1000 - perfSec) * 1000; }
  function reportGrid(t, now) {
    const st = window.SVRedundancyState;
    if (!st || st.role === 'off' || now - lastGrid < 0.1 || !window.api || !window.api.reportRedTempo) return;
    lastGrid = now;
    const sorted = errs.slice().sort((x, y) => x - y);
    window.api.reportRedTempo({
      bpm: t.bpm || 0, beatAt: t.lastBeat > 0 ? wallOf(t.lastBeat) : 0, bar: t.barPosition, beatsPerBar: t.beatsPerBar,
      confidence: t.confidence || 0, clock: window.SVBeatPanel ? window.SVBeatPanel.wire() : null, following: t.following(now),
      phaseErrP95: sorted.length >= 10 ? Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10 : null,
    });
  }
  /* Birincilin ızgarası (bu makinenin duvar saatinde). Yalnız izlerken ve
     ayar açıksa; yetkiyi alınca kendi algısına döner (ttl dolar). Faz farkı:
     kendi akısının son vuruşu ile ızgaranın en yakın vuruşu arası (ms). */
  function followGrid(g) {
    if (!tempo || !g || !(g.bpm > 0)) return;
    if (window.SVBeatPanel) window.SVBeatPanel.follow(g.clock);
    const rc = (P().cfg() || {}).redundancy || {};
    const lock = rc.phaseLock !== false;
    const nowPerf = performance.now() / 1000;
    const beatAt = nowPerf - (Date.now() - g.beatAt) / 1000;
    if (lock) tempo.follow({ bpm: g.bpm, beatAt, bar: g.bar, beatsPerBar: g.beatsPerBar, confidence: g.confidence }, nowPerf, 1.5);
    const period = 60 / g.bpm;
    // Kendi algısının son vuruşu (ızgara izlenirken de akı ölçülüyor)
    const own = tempo.lastFlux > 0 ? tempo.lastFlux : tempo.lastBeat;
    if (!(own > 0)) return;
    const d = ((own - beatAt) / period) % 1;
    const err = Math.abs((d > 0.5 ? d - 1 : d < -0.5 ? d + 1 : d) * period * 1000);
    errs.push(err);
    if (errs.length > 120) errs.shift();
  }

  /* Zamanlayıcıyı sıfırla. Kullanıcı bir ayarı değiştirdiğinde çağrılır:
     aksi hâlde 8 ölçülük aralıkta değişikliğin etkisi ~16 saniye sonra
     görünüyor ve düğme çalışmamış gibi hissediliyor. */
  function restartTiming() {
    lastSwitch = performance.now() / 1000;
    barsSince = 0;
  }

  // --------------------------------------------------------------------------
  // Seçim listesi
  // --------------------------------------------------------------------------
  function pickList(kind, a, ctx, rerender) {
    const el = P().el;
    const all = R().catalog(kind, ctx);
    if (!all.length) return null;

    const cfg = P().cfg();
    cfg.autovj.picks = cfg.autovj.picks || { scenes: [], visualizers: [], palettes: [], backgrounds: [] };
    const cur = cfg.autovj.picks[kind] || (cfg.autovj.picks[kind] = []);
    const has = (id) => cur.indexOf(String(id)) >= 0;

    const rows = all.map((item) => {
      const box = el('input', {
        type: 'checkbox',
        onchange: (e) => {
          const id = String(item.id);
          const i = cur.indexOf(id);
          if (e.target.checked) { if (i < 0) cur.push(id); }
          else if (i >= 0) cur.splice(i, 1);
          restartTiming();
          P().push(true);
          const c = document.getElementById('autovjPickCount');
          if (c) c.textContent = ' ' + countText(cur.length, all.length);
        },
      });
      box.checked = has(item.id);
      return el('label', { class: 'pick-row' }, [
        box,
        el('span', { class: 'pick-label', text: kind === 'visualizers' ? visLabel(item.id) : kind === 'backgrounds' ? T(item.label) : item.label }),
      ]);
    });

    return el('div', { class: 'pick-box' }, [
      el('div', { class: 'row' }, [
        el('span', { class: 'lbl', text: 'Hangileri' }),
        el('span', { id: 'autovjPickCount', class: 'val', text: ' ' + countText(cur.length, all.length) }),
      ]),
      el('div', { class: 'studio-note dim-hint', text: 'Hiçbiri seçili değilse hepsi kullanılır.' }),
      el('div', { class: 'pick-list' }, rows),
      el('div', { class: 'row' }, [
        el('button', {
          class: 'btn ghost tiny', type: 'button', text: 'Hepsini Seç',
          onclick: () => { cfg.autovj.picks[kind] = all.map((x) => String(x.id)); restartTiming(); rerender(); },
        }),
        el('button', {
          class: 'btn ghost tiny', type: 'button', text: 'Seçimi Temizle',
          onclick: () => { cfg.autovj.picks[kind] = []; restartTiming(); rerender(); },
        }),
      ]),
    ]);
  }

  function countText(n, total) {
    return n === 0 ? T('hepsi') + ' (' + total + ')' : n + ' / ' + total;
  }

  // --------------------------------------------------------------------------
  // Panel
  // --------------------------------------------------------------------------
  function panel() {
    panelRenders++;
    const el = P().el;
    const cfg = P().cfg();
    if (!cfg.autovj) cfg.autovj = window.SV.defaultConfig().autovj;
    const raw = cfg.autovj;
    const a = R().normalize(raw);
    const ctx = ctxOf(cfg, true);
    const rerender = () => P().apply();
    const nodes = [];

    // --- tempo göstergesi ---
    nodes.push(el('div', { class: 'bpm-box' }, [
      el('div', { class: 'bpm-hero' }, [
        el('span', { id: 'bpmValue', class: 'bpm-value', text: tempo && tempo.bpm ? Math.round(tempo.bpm) + ' BPM' : '— BPM' }),
        el('span', { id: 'beatDot', class: 'beat-dot' }),
        el('button', { class: 'sv-info', type: 'button', icon: 'info', 'aria-label': T('Tempo, spektral akıdan bulunan vuruşların aralık histogramıyla kestirilir ve 60–180 BPM aralığına katlanır; böylece aynı parça bazen 75 bazen 150 görünmez. Elle vurarak sabitleyebilir ya da Vuruş Saati kartından Ableton Link veya MIDI saatine bağlayabilirsiniz.') }),
      ]),
      el('div', { class: 'bpm-conf', title: 'Tempo güveni' }, [el('i', { id: 'bpmConf' })]),
      el('button', {
        class: 'btn small', type: 'button', icon: 'hand', text: 'Tempoya Vur',
        title: 'Ritimle birkaç kez basın; tempo elle sabitlenir',
        onclick: () => {
          if (window.SVBeatPanel) window.SVBeatPanel.act('beatTap');
        },
      }),
      el('button', {
        class: 'btn small', type: 'button', icon: 'reset', text: 'Sıfırla',
        title: 'Elle verilen tempoyu bırak, müzikten bulsun',
        onclick: () => { if (window.SVBeatPanel) window.SVBeatPanel.act('beatRelease'); },
      }),
    ]));
    if (window.SVBeatPanel) nodes.push(window.SVBeatPanel.strip());

    nodes.push(P().slider('BPM Kilidi', 'autovj.bpmLock', {
      min: 0, max: 200, step: 1,
      fmt: (v) => (v > 0 ? Math.round(v) + ' BPM' : 'otomatik'),
    }));
    nodes.push(P().slider('Ölçüdeki Vuruş', 'autovj.beatsPerBar', {
      min: 1, max: 16, step: 1, fmt: (v) => String(Math.round(v)),
    }));


    // --- otomatik VJ ---
    /* Durum satırı — kapalıyken de duruyor ki kullanıcı nereye bakacağını
       bilsin. Döngü bunu yerinde günceller. */
    const stText = statusText(a, ctxOf(cfg));
    nodes.push(P().moduleHead({
      id: 'autovj', title: 'Otomatik VJ', on: !!a.enabled,
      status: el('div', {
        id: 'autovjStatus', class: 'studio-status autovj-status',
        icon: statusWarn ? 'warning' : '',
        text: stText,
      }),
      start: 'Otomatik VJ\'yi Başlat', stop: 'Durdur',
      toggle: (next) => {
        raw.enabled = next;
        restartTiming();
        lastResult = null;
        lastFailure = null;
        P().push(true);
        P().rerender();
      },
    }));

    if (a.enabled) {
      /* Kaynak değişince zamanlayıcı sıfırlanır. Eskiden sıfırlanmıyordu ve
         8 ölçülük aralıkta kullanıcı düğmeye basıp ~16 saniye hiçbir şey
         olmadığını görüyordu. */
      nodes.push(P().segment('Neyi Değiştirsin', 'autovj.source',
        SOURCE_LABELS.map(([v, l]) => ({ value: v, label: l })), { onChange: () => { restartTiming(); rerender(); } }));

      // Kaynağa özel ayarlar
      if (a.source === 'palettes' || a.source === 'all' || (a.source === 'custom' && a.customKinds.indexOf('palettes') >= 0)) {
        nodes.push(P().segment('Şablon Kaynağı', 'autovj.paletteSource',
          PALETTE_SOURCE_LABELS.map(([v, l]) => ({ value: v, label: l })), { onChange: rerender }));
      }
      if (a.source === 'visualizers' || a.source === 'all' || (a.source === 'custom' && a.customKinds.indexOf('visualizers') >= 0)) {
        nodes.push(P().segment('Hangi Katmanlar', 'autovj.visualizerTargets',
          VIS_TARGET_LABELS.map(([v, l]) => ({ value: v, label: l }))));
      }

      // Custom source: which kinds take part and how they step
      if (a.source === 'custom') {
        if (!Array.isArray(raw.customKinds)) raw.customKinds = a.customKinds.slice();
        const boxes = R().KINDS.map((k) => {
          const box = el('input', {
            type: 'checkbox',
            onchange: (e) => {
              const cur = R().normalize(raw).customKinds;
              const next = e.target.checked ? cur.concat([k]) : cur.filter((x) => x !== k);
              // At least one kind stays selected
              raw.customKinds = R().customKindsOf(next.length ? next : cur);
              restartTiming();
              P().push(true);
              rerender();
            },
          });
          box.checked = a.customKinds.indexOf(k) >= 0;
          return el('label', { class: 'pick-row' }, [box, el('span', { class: 'pick-label', text: KIND_LABELS[k] })]);
        });
        nodes.push(el('div', { class: 'pick-box' }, [
          el('div', { class: 'row' }, [el('span', { class: 'lbl', text: 'Katılan Türler' })]),
          el('div', { class: 'pick-list' }, boxes),
        ]));
        nodes.push(P().segment('Adım Kipi', 'autovj.customMode',
          CUSTOM_MODE_LABELS.map(([v, l]) => ({ value: v, label: l })), { onChange: () => { restartTiming(); rerender(); } }));
      }

      // Seçim listesi — 'all' kipinde her tür için ayrı
      const kinds = a.source === 'all' ? R().KINDS : a.source === 'custom' ? a.customKinds : [a.source];
      for (const k of kinds) {
        const box = pickList(k, a, ctx, rerender);
        if (box) {
          if (kinds.length > 1) {
            nodes.push(el('div', { class: 'row' }, [
              el('span', { class: 'lbl', text: KIND_LABELS[k] || k }),
            ]));
          }
          nodes.push(box);
        }
      }

      nodes.push(P().segment('Aralık Birimi', 'autovj.unit',
        UNIT_LABELS.map(([v, l]) => ({ value: v, label: l })), { onChange: () => { restartTiming(); rerender(); } }));
      nodes.push(P().slider('Aralık', 'autovj.interval', {
        min: 1, max: 64, step: 1,
        fmt: (v) => Math.round(v) + (a.unit === 'seconds' ? ' sn' : ' ölçü'),
      }));
      nodes.push(P().segment('Sıra', 'autovj.order',
        ORDER_LABELS.map(([v, l]) => ({ value: v, label: l }))));

      nodes.push(el('div', { class: 'row' }, [
        el('button', {
          class: 'btn ghost small', type: 'button', icon: 'next', text: 'Şimdi Değiştir',
          onclick: () => {
            restartTiming();
            const res = applySwitch();
            if (res.ok && !res.pushed) P().push(true);
            const st = document.getElementById('autovjStatus');
            if (st) paintStatus(st, statusText(R().normalize(raw), ctxOf(P().cfg())));
          },
        }),
      ]));
    }

    if (window.SVTriggerPanel) nodes.push(window.SVTriggerPanel.panel());
    return el('div', { class: 'autovj-panel' }, nodes);
  }

  function init() {
    if (started) return;
    started = true;
    tempo = new window.SVTempo.Tempo();
    restartTiming();
    raf = requestAnimationFrame(loop);
    let frames = 0;
    let seen = raf;
    setInterval(() => {
      if (raf !== seen) { seen = raf; frames = performance.now(); }
      else if (performance.now() - frames >= 100) step();
    }, 25);
  }

  window.SVAutoVJ = {
    panel, init, tempoOf: () => tempo, followGrid, applySwitch, applyBackground,
    statusOf: () => ({ lastResult, lastFailure }),
    counters: () => ({ panelRenders, switchCount }),
  };
})();
