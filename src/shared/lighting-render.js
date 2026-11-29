/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Işık renk hesabı — Windows Dynamic Lighting ve OpenRGB için ORTAK.
 *
 * Bu kod src/main/dynamic-lighting.js içindeydi ve yalnız Windows
 * LampArray'ini sürüyordu. OpenRGB eklenince aynı hesabın ikinci bir
 * uygulaması gerekecekti; iki uygulama zamanla birbirinden kayar ve aynı
 * sahnede iki farklı renk üretirdi. Onun yerine hesap buraya taşındı.
 *
 * Fabrika biçiminde: her tüketici createRenderer() ile KENDİ animasyon
 * durumunu alır. Ortak durum olsaydı iki tüketici aynı karede zamanlayıcıyı
 * iki kez ilerletir, dalgalar ve parlamalar hızlanırdı.
 *
 * Renk hesabı kasıtlı olarak yenilendi. Anlık görüntü artık bu hesabın
 * sözleşmesidir; sessiz kaymayı test yakalar. Davranış testleri vuruşun
 * sürekli basta da sürmesini, bantların şerit boyunca ayrılmasını, seviye
 * dengelemesini ve ışık eğrisini ayrıca kilitler. Eğri, dengeleme ve
 * gürültü kapısı varsayılanı eski doğrusal yanıttır; karartma isteğe bağlıdır.
 */
(function () {
  const STATIC_MODES = new Set(['single-color', 'per-device', 'per-led']);
  const DYNAMIC_MODES = new Set([
    'visualizer-sync',
    'spectrum-bars',
    'band-zones',
    'background-sync',
    'beat-pulse',
    'ripple',
    'ambient-fusion',
    'device-flow',
    'rainbow',
    'threshold-background-burst',
  ]);

  function createRenderer() {
    const animation = {
      lastFrameAt: 0,
      lastTickAt: 0,
      phase: 0,
      flash: 0,
      previousTrigger: 0,
      lastBeatAt: 0,
      rippleFlip: false,
      ripples: [],
      mode: '',
      smooth: { level: 0, bass: 0, mid: 0, treble: 0 },
      bandEnvelope: { bass: 0, mid: 0, treble: 0 },
      thresholdBurst: 0,
      thresholdPrevious: 0,
      thresholdLastAt: 0,
      agcPeak: 0.62,
      agcGain: 1,
      agcApplied: 1,
    };
    /* scaleHex bunu okur. renderPixel kare başında ayardaki eğriye çeker.
       Doğrudan çağrı (test, ana parlaklık) varsayılan 1'de doğrusal kalır. */
    let lightCurve = 1;

    function clamp(value, min = 0, max = 1) {
      return Math.max(min, Math.min(max, Number(value) || 0));
    }

    function mod(value, divisor = 1) {
      return ((value % divisor) + divisor) % divisor;
    }

    function curveOf(value) {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 1) return 1;
      return Math.min(2.6, n);
    }

    function normalizeLighting(config) {
      const src = config && typeof config === 'object' ? Object.assign({}, config) : {};
      /* Eğri anahtarı yokken 0.75 / 0.04 motorun kendi kısma varsayılanıydı
         ve kayda geçmiş olabilir. Eğri elle seçilmediyse o çift eski doğrusal
         yanıta döner. Başka bir dengeleme veya kapı değeri korunur. */
      /* Eski kurulum doygunluğu 0.92 yazıyordu. O değer artık varsayılan değil. */
      const sat = Number(src.saturation);
      if (!Number.isFinite(sat) || Math.abs(sat - 0.92) < 0.001) src.saturation = 1.5;
      if (src.responseCurve == null) {
        const norm = Number(src.normalize);
        const gate = Number(src.squelch);
        if (Number.isFinite(norm) && Number.isFinite(gate)
          && Math.abs(norm - 0.75) < 0.001 && Math.abs(gate - 0.04) < 0.001) {
          src.normalize = 0;
          src.squelch = 0.3;
        }
      }
      return {
        enabled: false,
        mode: 'visualizer-sync',
        color: '#ff3366',
        color2: '#33aaff',
        bassColor: '#52ff3f',
        midColor: '#35b8ff',
        trebleColor: '#d43cff',
        brightness: 1,
        intensity: 0.85,
        smoothing: 0.65,
        updateRate: 24,
        layout: 'global',
        paletteSource: 'visualizer',
        colorSpeed: 0.45,
        spread: 1,
        saturation: 1.5,
        baseLevel: 0.14,
        bassGain: 1.15,
        midGain: 1,
        trebleGain: 1,
        spectrumContrast: 0.82,
        zoneBlend: 0.55,
        flashStrength: 0.85,
        flashThreshold: 0.42,
        flashDecay: 0.82,
        triggerBand: 'bass',
        rippleSpeed: 0.8,
        rippleWidth: 0.16,
        rippleDirection: 'forward',
        fusionMix: 0.55,
        flowSpeed: 0.45,
        audioAcceleration: 0.8,
        bandResponse: 'instant',
        normalize: 0,
        squelch: 0.3,
        responseCurve: 1,
        bandAttack: 0.92,
        bandRelease: 0.38,
        bandThreshold: 0.08,
        bandHardness: 0.78,
        bandSeparation: 0.72,
        bandPattern: 'zones',
        rainbowStyle: 'ordered',
        rainbowSpeed: 0.5,
        rainbowAudioBand: 'level',
        rainbowAudioBrightness: 0.85,
        rainbowBaseBrightness: 0.2,
        rainbowSpread: 1.0,
        thresholdBurstSource: 'bass',
        thresholdBurstThreshold: 0.55,
        thresholdBurstMode: 'hybrid',
        thresholdBurstStrength: 1.0,
        thresholdBurstDecay: 0.82,
        thresholdBurstCooldown: 120,
        thresholdBurstBaseBrightness: 0.04,
        thresholdBurstColorPosition: 'source',
        deviceColors: {},
        deviceLedColors: {},
        ...src,
      };
    }

    function onsetCtor() {
      if (typeof require === 'function') {
        try { return require('./onset.js').Onset; } catch (e) { /* sayfa bağlamı */ }
      }
      const g = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
      return g && g.SVOnset ? g.SVOnset.Onset : null;
    }

    const Onset = onsetCtor();

    function makeOnset(refractory) {
      if (!Onset) return { push() { return 0; }, reset() {}, refractory };
      return new Onset({ refractory, floor: 0.28, gate: 0.012, tau: 0.42, ratio: 1.22 });
    }

    const onsets = {
      bass: makeOnset(0.09),
      mid: makeOnset(0.09),
      treble: makeOnset(0.048),
      level: makeOnset(0.09),
    };

    function resetAnimation(mode) {
      animation.lastFrameAt = 0;
      animation.lastTickAt = 0;
      animation.phase = 0;
      animation.flash = 0;
      animation.previousTrigger = 0;
      animation.lastBeatAt = 0;
      animation.ripples = [];
      animation.mode = mode;
      animation.smooth = { level: 0, bass: 0, mid: 0, treble: 0 };
      animation.bandEnvelope = { bass: 0, mid: 0, treble: 0 };
      animation.thresholdBurst = 0;
      animation.thresholdPrevious = 0;
      animation.thresholdLastAt = 0;
      animation.agcPeak = 0.62;
      animation.agcGain = 1;
      animation.agcApplied = 1;
      for (const key of Object.keys(onsets)) onsets[key].reset();
    }

    function parseHex(hex) {
      const raw = String(hex || '#000000').replace('#', '').trim();
      const normalized = raw.length === 3 ? raw.split('').map((char) => char + char).join('') : raw.padEnd(6, '0').slice(0, 6);
      const value = Number.parseInt(normalized, 16);
      return Number.isFinite(value)
        ? [(value >> 16) & 255, (value >> 8) & 255, value & 255]
        : [0, 0, 0];
    }

    function rgbHex(rgb) {
      return '#' + rgb.map((value) => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0')).join('');
    }

    function mixHex(a, b, amount) {
      const left = parseHex(a);
      const right = parseHex(b);
      const t = clamp(amount);
      return rgbHex(left.map((value, index) => value * (1 - t) + right[index] * t));
    }

    /* Işık eğrisi. 1 eski doğrusal çarpımdır: sesin yarısı ışığın yarısıdır.
       1'in üstü orta seviyeleri karartır. O zaman 1'i aşan pay kanalları ayrı
       ayrı tavana yapıştırmaz; üç kanal birlikte beyaza yaklaşır, ton kaymaz.
       Sıfır kanal sıfır kalır. */
    function scaleHex(color, factor, curve) {
      const c = curve == null ? lightCurve : curveOf(curve);
      const rgb = parseHex(color);
      let x = Math.max(0, Number(factor) || 0);
      if (c <= 1) return rgbHex(rgb.map((value) => (value <= 0 ? 0 : value * x)));
      let over = 0;
      if (x > 1) {
        over = 1 - Math.exp(-(x - 1) * 1.6);
        x = 1;
      }
      const shaped = Math.pow(x, c);
      const lift = over * 0.42;
      return rgbHex(rgb.map((value) => (value <= 0 ? 0 : value + (255 - value) * lift) * shaped));
    }

    /* Ana parlaklık, eğri uygulanmış rengin ÜSTÜNE biner. Eğri 1 iken düz
       çarpımdır. Eğri yükselince baytı ikinci kez kuvvetlememek için önce
       doğrusal ışığa dönülür, çarpılır, aynı eğriyle yeniden kodlanır. */
    function scaleMaster(color, master, curve) {
      const m = clamp(master, 0, 1);
      if (m >= 0.999) return color;
      const c = curve == null ? lightCurve : curveOf(curve);
      if (c <= 1) return scaleHex(color, m, 1);
      const rgb = parseHex(color);
      const inv = 1 / c;
      return rgbHex(rgb.map((value) => (value <= 0 ? 0 : Math.pow(Math.pow(value / 255, inv) * m, c) * 255)));
    }

    function saturateHex(color, saturation) {
      const rgb = parseHex(color);
      const gray = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
      const amount = clamp(saturation, 0, 1.5);
      return rgbHex(rgb.map((value) => gray + (value - gray) * amount));
    }

    function hslToHex(hue, saturation, lightness) {
      const h = mod(hue, 360) / 360;
      const s = clamp(saturation);
      const l = clamp(lightness);
      if (s === 0) return rgbHex([l * 255, l * 255, l * 255]);
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      const channel = (offset) => {
        let t = mod(h + offset, 1);
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      return rgbHex([channel(1 / 3) * 255, channel(0) * 255, channel(-1 / 3) * 255]);
    }

    function samplePalette(colors, position) {
      const palette = (Array.isArray(colors) ? colors : []).filter(Boolean);
      if (!palette.length) return '#000000';
      if (palette.length === 1) return palette[0];
      const p = mod(position, 1);
      const scaled = p * palette.length;
      const index = Math.floor(scaled) % palette.length;
      return mixHex(palette[index], palette[(index + 1) % palette.length], scaled - Math.floor(scaled));
    }

    function sampleLinearPalette(colors, position) {
      const palette = (Array.isArray(colors) ? colors : []).filter(Boolean);
      if (!palette.length) return '#000000';
      if (palette.length === 1) return palette[0];
      const p = clamp(position);
      const scaled = p * (palette.length - 1);
      const index = Math.floor(scaled);
      return mixHex(palette[index], palette[Math.min(palette.length - 1, index + 1)], scaled - index);
    }

    function backgroundPalette(visualConfig) {
      const sampled = visualConfig?.__lightingBackgroundColors;
      if (Array.isArray(sampled) && sampled.length) return sampled;
      if (visualConfig?.background?.type === 'solid') {
        return [visualConfig.background.solidColor || '#08080f'];
      }
      const colors = visualConfig?.background?.gradient?.colors;
      return Array.isArray(colors) && colors.length ? colors : ['#5b4be0', '#3aa6ff', '#37e0c8', '#7be07b', '#d24bff'];
    }

    function sourceColor(source, position, value, time, lighting, visualConfig) {
      const saturation = clamp(lighting.saturation, 0, 1.5);
      /* MilkDrop görüntüsü (#589): görselleştirici örneklenmiş paleti bu
         kaynakta MilkDrop'un o anki karesinden dolduruyor, yani geri kalan
         her şey arkaplan paletinin aynısı. Arkaplana bağlı kipler de
         (arkaplan senkronu, eşik patlaması, füzyon) böylece MilkDrop'u
         izliyor. */
      if (source === 'milkdrop') source = 'background';
      if (source === 'visualizer') {
        const visualizer = visualConfig?.visualizer || {};
        const colorMode = visualizer.colorMode || (visualizer.rainbow ? 'rainbow' : '');
        if (visualizer.rainbow || colorMode === 'rainbow') {
          return hslToHex(position * 320 + time * 12, clamp(0.85 * saturation), clamp(0.55 + value * 0.12, 0.12, 0.8));
        }
        return saturateHex(mixHex(visualizer.color || lighting.color, visualizer.color2 || lighting.color2, mod(position, 1)), saturation);
      }
      if (source === 'background') {
        const sampled = Array.isArray(visualConfig?.__lightingBackgroundColors)
          && visualConfig.__lightingBackgroundColors.length > 0;
        const color = sampled
          ? sampleLinearPalette(backgroundPalette(visualConfig), position)
          : samplePalette(backgroundPalette(visualConfig), position);
        return saturateHex(color, saturation);
      }
      if (source === 'bands') {
        return saturateHex(samplePalette([lighting.bassColor, lighting.midColor, lighting.trebleColor], position), saturation);
      }
      if (source === 'rainbow') {
        return hslToHex(position * 360 + time * 24, clamp(0.9 * saturation), clamp(0.52 + value * 0.14, 0.15, 0.82));
      }
      return saturateHex(samplePalette([lighting.color, lighting.color2], position), saturation);
    }

    function sampleArray(values, position) {
      if (!Array.isArray(values) || !values.length) return 0;
      if (values.length === 1) return clamp(values[0]);
      const p = clamp(position);
      const scaled = p * (values.length - 1);
      const index = Math.floor(scaled);
      return clamp((Number(values[index]) || 0) * (1 - (scaled - index)) + (Number(values[Math.min(values.length - 1, index + 1)]) || 0) * (scaled - index));
    }

    function gainForPosition(position, lighting) {
      if (position < 1 / 3) return clamp(lighting.bassGain, 0, 3);
      if (position < 2 / 3) return clamp(lighting.midGain, 0, 3);
      return clamp(lighting.trebleGain, 0, 3);
    }

    function triggerValue(triggerBand, bands) {
      const bass = bands.bass || 0;
      const mid = bands.mid || 0;
      const treble = bands.treble || 0;
      if (triggerBand === 'mid') return mid;
      if (triggerBand === 'treble') return treble;
      if (triggerBand === 'level') return bands.level || 0;
      if (triggerBand === 'auto') return Math.max(bass, mid, treble);
      return bass;
    }

    function shapeBand(value, threshold, hardness) {
      const normalized = clamp((value - threshold) / Math.max(0.001, 1 - threshold));
      const exponent = 2.4 - clamp(hardness) * 2.1;
      return clamp(Math.pow(normalized, Math.max(0.18, exponent)));
    }

    /* Kare katsayısını 24 Hz'deki hisse kilitler, sonra süreyi üstel uygular.
       Böylece 24 Hz ile 60 Hz aynı saldırı ve bırakmayı üretir. */
    function followAmount(prev, target, dt, amount) {
      const a = clamp(amount, 0, 1);
      if (a >= 0.999) return target;
      if (a <= 0) return prev;
      const tau = -(1 / 24) / Math.log(1 - a);
      const k = 1 - Math.exp(-Math.max(0.001, dt) / tau);
      return prev + (target - prev) * k;
    }

    function followRemain(prev, target, dt, remain) {
      const s = clamp(remain, 0, 0.96);
      if (s <= 0.001) return target;
      const tau = -(1 / 24) / Math.log(s);
      const k = 1 - Math.exp(-Math.max(0.001, dt) / tau);
      return prev + (target - prev) * k;
    }

    function updateBandEnvelope(key, target, lighting, dt) {
      const profile = lighting.bandResponse || 'instant';
      if (profile === 'instant') {
        animation.bandEnvelope[key] = target;
        return target;
      }
      const attack = profile === 'punchy' ? clamp(lighting.bandAttack, 0.55, 1) : clamp(lighting.bandAttack, 0.15, 1);
      const release = profile === 'punchy' ? clamp(lighting.bandRelease, 0.08, 0.65) : clamp(lighting.bandRelease, 0.03, 0.45);
      const previous = animation.bandEnvelope[key] || 0;
      const amount = target >= previous ? attack : release;
      const next = followAmount(previous, target, dt, amount);
      animation.bandEnvelope[key] = next;
      return next;
    }

    /* Ayrıştırma bandı sıfırlamaz. Eşit güçte rakipler payı en fazla yarıya
       indirir; baskın bant neredeyse olduğu gibi kalır. */
    function keepShare(self, others, separation) {
      const rival = Math.max(others[0] || 0, others[1] || 0, 0);
      const dominance = self / (self + rival + 1e-4);
      const keep = 1 - separation * (1 - dominance);
      return clamp(self * keep);
    }

    function separatedBands(raw, lighting, dt) {
      const threshold = clamp(lighting.bandThreshold, 0, 0.8);
      const hardness = clamp(lighting.bandHardness);
      const separation = clamp(lighting.bandSeparation);
      const bassRaw = shapeBand(raw.bass * clamp(lighting.bassGain, 0, 3), threshold, hardness);
      const midRaw = shapeBand(raw.mid * clamp(lighting.midGain, 0, 3), threshold, hardness);
      const trebleRaw = shapeBand(raw.treble * clamp(lighting.trebleGain, 0, 3), threshold, hardness);
      const bass = keepShare(bassRaw, [midRaw, trebleRaw], separation);
      const mid = keepShare(midRaw, [bassRaw, trebleRaw], separation);
      const treble = keepShare(trebleRaw, [bassRaw, midRaw], separation);
      return {
        bass: updateBandEnvelope('bass', bass, lighting, dt),
        mid: updateBandEnvelope('mid', mid, lighting, dt),
        treble: updateBandEnvelope('treble', treble, lighting, dt),
      };
    }

    /* Kazanç uygulanmış, eşik ve ayrıştırmadan önceki bant. Tetik ve
       parlaklık bunu izler; ayrıştırma yalnız bölge renklerini ayırır.
       Aksi halde yüksek bas, seçilen orta ve tizi yarıya indirip eşiğin
       altında bırakıyor ve lamba yalnız basa bakıyor gibi kalıyordu. */
    function listenBands(raw, lighting) {
      const bassGain = clamp(lighting.bassGain, 0, 3);
      const midGain = clamp(lighting.midGain, 0, 3);
      const trebleGain = clamp(lighting.trebleGain, 0, 3);
      return {
        level: clamp(raw.level),
        bass: clamp((raw.bass || 0) * bassGain),
        mid: clamp((raw.mid || 0) * midGain),
        treble: clamp((raw.treble || 0) * trebleGain),
      };
    }

    function dominantPosition(bands) {
      const weighted = [bands.bass || 0, bands.mid || 0, bands.treble || 0];
      const index = weighted.indexOf(Math.max(...weighted));
      return [0.08, 0.5, 0.9][index];
    }

    function triggerPosition(triggerBand, bands) {
      if (triggerBand === 'bass') return 0.08;
      if (triggerBand === 'mid') return 0.5;
      if (triggerBand === 'treble') return 0.9;
      if (triggerBand === 'level') return 0.5;
      return dominantPosition(bands);
    }

    function gateValue(value, floor) {
      const x = clamp(value);
      if (!(floor > 0)) return x;
      if (x <= floor) return 0;
      return clamp((x - floor) / (1 - floor));
    }

    /* Tepe izleyici. Yükseliş hızlı, iniş yavaş: bir vuruş kazancı düşürür,
       kısık bir parça kazancı birkaç saniyede açar. Sessizlikte kazanç 1'de kalır. */
    function balanceInput(frame, lighting, dt) {
      const amount = clamp(lighting.normalize, 0, 1);
      const floor = clamp(lighting.squelch, 0, 0.45);
      const level = gateValue(frame && frame.level, floor);
      const peakK = level >= animation.agcPeak ? (1 - Math.exp(-dt / 0.05)) : (1 - Math.exp(-dt / 1.35));
      animation.agcPeak += (Math.max(level, 0.02) - animation.agcPeak) * peakK;
      if (animation.agcPeak < 0.02) animation.agcPeak = 0.02;
      let goal = 0.64 / animation.agcPeak;
      if (level <= floor && animation.agcPeak <= 0.1) goal = 1;
      goal = clamp(goal, 0.45, 4.5);
      const gainK = 1 - Math.exp(-dt / 0.45);
      animation.agcGain += (goal - animation.agcGain) * gainK;
      const g = 1 + (animation.agcGain - 1) * amount;
      animation.agcApplied = g;
      const shaped = {
        level: clamp(level * g),
        bass: clamp(gateValue(frame && frame.bass, floor) * g),
        mid: clamp(gateValue(frame && frame.mid, floor) * g),
        treble: clamp(gateValue(frame && frame.treble, floor) * g),
      };
      let bars = null;
      if (Array.isArray(frame && frame.bars) && frame.bars.length) {
        bars = frame.bars.map((value) => clamp(gateValue(value, floor) * g));
      }
      return { shaped, bars, floor, gain: g };
    }

    function readOnset(name, value, dt, refractory) {
      const detector = onsets[name] || onsets.bass;
      if (refractory != null && refractory >= 0) detector.refractory = refractory;
      return detector.push(value, dt);
    }

    function updateAnimation(frame, lighting, visualConfig, now) {
      if (animation.mode && lighting.mode && animation.mode !== lighting.mode) resetAnimation(lighting.mode);
      const dt = animation.lastTickAt ? clamp((now - animation.lastTickAt) / 1000, 0.001, 0.15) : 1 / 24;
      animation.lastTickAt = now;
      const balanced = balanceInput(frame, lighting, dt);
      const shaped = balanced.shaped;
      const smoothing = clamp(lighting.smoothing, 0, 0.96);
      for (const key of ['level', 'bass', 'mid', 'treble']) {
        animation.smooth[key] = followRemain(animation.smooth[key] || 0, shaped[key], dt, smoothing);
      }

      const rawBands = shaped;
      const profile = lighting.bandResponse || 'instant';
      const bandInput = profile === 'smooth' ? animation.smooth : rawBands;
      const separated = separatedBands(bandInput, lighting, dt);
      const heard = listenBands(bandInput, lighting);
      const bands = {
        level: profile === 'instant' ? rawBands.level : animation.smooth.level,
        bass: separated.bass,
        mid: separated.mid,
        treble: separated.treble,
      };

      let thresholdInput = 0;
      let thresholdExcess = 0;
      let onsetStrength = 0;
      if (lighting.mode === 'threshold-background-burst') {
        const source = lighting.thresholdBurstSource || 'bass';
        thresholdInput = triggerValue(source, rawBands);
        const threshold = clamp(lighting.thresholdBurstThreshold, 0.01, 0.99);
        thresholdExcess = clamp((thresholdInput - threshold) / Math.max(0.01, 1 - threshold));
        const decay = clamp(lighting.thresholdBurstDecay, 0.45, 0.995);
        animation.thresholdBurst *= Math.pow(decay, dt * 30);

        const burstMode = lighting.thresholdBurstMode || 'hybrid';
        const cooldown = Math.max(0.02, clamp(lighting.thresholdBurstCooldown, 0, 1000) / 1000);
        if (source === 'auto') {
          onsetStrength = Math.max(
            readOnset('bass', rawBands.bass, dt, cooldown),
            readOnset('mid', rawBands.mid, dt, cooldown),
            readOnset('treble', rawBands.treble, dt, Math.min(cooldown, 0.048))
          );
        } else {
          const key = onsets[source] ? source : 'bass';
          onsetStrength = readOnset(key, thresholdInput, dt, key === 'treble' ? Math.min(cooldown, 0.048) : cooldown);
        }
        if ((burstMode === 'pulse' || burstMode === 'hybrid') && onsetStrength > 0 && thresholdInput >= threshold) {
          animation.thresholdBurst = Math.max(animation.thresholdBurst, Math.max(onsetStrength, 0.18));
          animation.thresholdLastAt = now;
        }
        if (burstMode === 'proportional') animation.thresholdBurst = thresholdExcess;
        else if (burstMode === 'hybrid') animation.thresholdBurst = Math.max(animation.thresholdBurst, thresholdExcess * 0.85);
        animation.thresholdPrevious = thresholdInput;
      }

      const gradient = visualConfig?.background?.gradient || {};
      let speed = clamp(lighting.colorSpeed, 0, 3);
      if (lighting.mode === 'background-sync') {
        speed = clamp(gradient.speed ?? lighting.colorSpeed, 0, 3)
          * (1 + bands.bass * clamp(gradient.audioReactivity, 0, 2) * 2.4 + bands.level * clamp(gradient.audioReactivity, 0, 2) * 0.9);
      } else if (lighting.mode === 'device-flow') {
        speed = clamp(lighting.flowSpeed, 0, 3) * (1 + bands.level * clamp(lighting.audioAcceleration, 0, 3));
      } else if (lighting.mode === 'rainbow') {
        speed = clamp(lighting.rainbowSpeed, 0.05, 3) * (1 + bands.level * clamp(lighting.audioAcceleration, 0, 3) * 0.45);
      } else if (lighting.mode === 'threshold-background-burst') {
        speed = 0.16;
      } else {
        speed *= 1 + bands.level * clamp(lighting.audioAcceleration, 0, 3) * 0.45;
      }
      animation.phase = mod(animation.phase + dt * speed, 1);

      animation.flash *= Math.pow(clamp(lighting.flashDecay, 0.45, 0.995), dt * 30);
      const trigger = triggerValue(lighting.triggerBand, heard);
      const threshold = clamp(lighting.flashThreshold, 0.02, 0.98);
      if (lighting.mode !== 'threshold-background-burst') {
        const bandName = lighting.triggerBand || 'bass';
        if (bandName === 'auto') {
          onsetStrength = Math.max(
            readOnset('bass', heard.bass, dt, 0.09),
            readOnset('mid', heard.mid, dt, 0.09),
            readOnset('treble', heard.treble, dt, 0.048)
          );
        } else {
          const key = onsets[bandName] ? bandName : 'bass';
          onsetStrength = readOnset(key, trigger, dt, key === 'treble' ? 0.048 : 0.09);
        }
      }
      const hit = onsetStrength > 0 && (trigger >= threshold || onsetStrength > 0.72);
      if (hit && lighting.mode !== 'threshold-background-burst') {
        animation.flash = Math.max(animation.flash, onsetStrength * clamp(lighting.flashStrength, 0, 1.5));
        animation.lastBeatAt = now;
        if (lighting.mode === 'ripple') {
          let direction = lighting.rippleDirection || 'forward';
          if (direction === 'alternate') {
            animation.rippleFlip = !animation.rippleFlip;
            direction = animation.rippleFlip ? 'forward' : 'reverse';
          }
          animation.ripples.push({
            position: direction === 'reverse' ? 1 : 0,
            direction: direction === 'reverse' ? -1 : 1,
            strength: Math.max(0.45, onsetStrength),
            colorPosition: triggerPosition(lighting.triggerBand, heard),
          });
          if (animation.ripples.length > 6) animation.ripples.shift();
        }
      }
      animation.previousTrigger = trigger;

      if (lighting.mode === 'ripple' && animation.ripples.length) {
        const velocity = clamp(lighting.rippleSpeed, 0.05, 3);
        for (const ripple of animation.ripples) {
          ripple.position += ripple.direction * velocity * dt;
          ripple.strength *= Math.pow(0.985, dt * 30);
        }
        animation.ripples = animation.ripples.filter((ripple) => ripple.position > -0.35 && ripple.position < 1.35 && ripple.strength > 0.03);
      }

      if (!animation.mode) animation.mode = lighting.mode || '';
      return {
        dt,
        bands,
        listen: heard,
        rawBands,
        bars: balanced.bars,
        hit,
        onsetStrength,
        thresholdInput,
        thresholdExcess,
        thresholdBurst: animation.thresholdBurst,
        time: Number(frame?.time) || now / 1000,
      };
    }

    function layoutPosition(lighting, deviceIndex, ledIndex, device, globalIndex, totalLamps, deviceCount) {
      if (lighting.layout === 'uniform') return 0.5;
      if (lighting.layout === 'per-device') {
        if (device.lampCount <= 1) return deviceCount <= 1 ? 0.5 : deviceIndex / (deviceCount - 1);
        return ledIndex / Math.max(1, device.lampCount - 1);
      }
      return totalLamps <= 1 ? 0.5 : globalIndex / (totalLamps - 1);
    }

    function bandAt(position, bands) {
      const b = Math.max(0, 1 - Math.abs(position - 0.12) * 3);
      const m = Math.max(0, 1 - Math.abs(position - 0.5) * 2.2);
      const t = Math.max(0, 1 - Math.abs(position - 0.88) * 3);
      const w = b + m + t + 1e-4;
      return clamp((bands.bass * b + bands.mid * m + bands.treble * t) / w);
    }

    function renderPixel(mode, position, bars, lighting, visualConfig, state) {
      const { bands, time } = state;
      lightCurve = curveOf(lighting && lighting.responseCurve);
      const heard = (state && state.listen) || bands;
      const drive = triggerValue(lighting.triggerBand, heard);
      const columns = state && Array.isArray(state.bars) && state.bars.length ? state.bars : bars;
      const baseLevel = clamp(lighting.baseLevel, 0, 0.75);
      const spreadPosition = position * clamp(lighting.spread, 0.1, 4);
      const response = clamp(lighting.intensity);

      if (mode === 'visualizer-sync') {
        const value = Array.isArray(columns) && columns.length > 3
          ? sampleArray(columns, position)
          : bandAt(position, bands);
        const color = sourceColor(lighting.paletteSource || 'visualizer', spreadPosition + animation.phase * 0.12, value, time, lighting, visualConfig);
        return scaleHex(color, baseLevel + value * response * (1 - baseLevel));
      }

      if (mode === 'spectrum-bars') {
        const raw = sampleArray(columns, position);
        const contrast = clamp(lighting.spectrumContrast);
        const value = clamp(Math.pow(raw * gainForPosition(position, lighting), 1.65 - contrast * 1.25));
        const color = sourceColor(lighting.paletteSource, spreadPosition + animation.phase * 0.08, value, time, lighting, visualConfig);
        return scaleHex(color, baseLevel + value * clamp(lighting.intensity) * (1 - baseLevel));
      }

      if (mode === 'band-zones') {
        const pattern = lighting.bandPattern || 'zones';
        let bandIndex;
        if (pattern === 'alternate') bandIndex = Math.floor(position * 12) % 3;
        else if (pattern === 'mirror') bandIndex = Math.min(2, Math.floor(Math.abs(position - 0.5) * 6));
        else if (pattern === 'dominant') {
          const values = [bands.bass, bands.mid, bands.treble];
          bandIndex = values.indexOf(Math.max(...values));
        } else bandIndex = position < 1 / 3 ? 0 : position < 2 / 3 ? 1 : 2;
        const values = [bands.bass, bands.mid, bands.treble];
        const positions = [0, 0.5, 1];
        const value = values[bandIndex];
        const blend = clamp(lighting.zoneBlend);
        const colorPosition = positions[bandIndex] * (1 - blend) + position * blend;
        const color = sourceColor('bands', colorPosition, value, time, lighting, visualConfig);
        return scaleHex(color, baseLevel + clamp(value) * clamp(lighting.intensity) * (1 - baseLevel));
      }

      if (mode === 'rainbow') {
        const audio = triggerValue(lighting.rainbowAudioBand || 'level', heard);
        const ordered = lighting.rainbowStyle !== 'single';
        const huePosition = ordered ? position * clamp(lighting.rainbowSpread, 0.1, 4) : 0;
        const hue = animation.phase * 360 + huePosition * 360;
        const color = hslToHex(hue, clamp(0.92 * lighting.saturation, 0, 1), 0.55);
        const brightness = clamp(lighting.rainbowBaseBrightness, 0.02, 1)
          + clamp(audio) * clamp(lighting.rainbowAudioBrightness, 0, 1.5);
        return scaleHex(color, clamp(brightness));
      }

      if (mode === 'threshold-background-burst') {
        const sampled = Array.isArray(visualConfig?.__lightingBackgroundColors)
          && visualConfig.__lightingBackgroundColors.length > 0;
        const source = lighting.thresholdBurstSource || 'bass';
        const sourcePosition = source === 'bass'
          ? 0.12
          : source === 'mid'
            ? 0.5
            : source === 'treble'
              ? 0.88
              : source === 'auto'
                ? dominantPosition(state.rawBands || bands)
                : 0.5;
        const colorMode = lighting.thresholdBurstColorPosition || 'source';
        const colorPosition = colorMode === 'spread'
          ? clamp(position)
          : colorMode === 'center'
            ? 0.5
            : sourcePosition;
        const samplePosition = sampled ? colorPosition : colorPosition + animation.phase;
        const backgroundColor = sourceColor('background', samplePosition, state.thresholdInput, time, lighting, visualConfig);
        const burst = clamp(state.thresholdBurst * clamp(lighting.thresholdBurstStrength, 0, 2));
        const flashColor = mixHex(backgroundColor, '#ffffff', clamp(burst * 0.28));
        const brightness = clamp(lighting.thresholdBurstBaseBrightness, 0, 1) + burst;
        return scaleHex(flashColor, clamp(brightness));
      }

      if (mode === 'background-sync') {
        const sampled = Array.isArray(visualConfig?.__lightingBackgroundColors)
          && visualConfig.__lightingBackgroundColors.length > 0;
        const samplePosition = sampled ? clamp(position) : spreadPosition + animation.phase;
        const color = sourceColor('background', samplePosition, drive, time, lighting, visualConfig);
        const reactive = baseLevel + clamp(drive) * clamp(lighting.intensity) * (1 - baseLevel);
        return scaleHex(color, reactive * (1 + animation.flash * clamp(lighting.flashStrength, 0, 1.5)));
      }

      if (mode === 'beat-pulse') {
        const tonePosition = triggerPosition(lighting.triggerBand, heard);
        const ambient = sourceColor(lighting.paletteSource, spreadPosition + animation.phase * 0.2, drive, time, lighting, visualConfig);
        const tone = sourceColor(lighting.paletteSource, tonePosition + animation.phase * 0.08, drive, time, lighting, visualConfig);
        const color = mixHex(ambient, tone, clamp(animation.flash * 1.4));
        const follow = clamp(drive * response);
        const punch = clamp(animation.flash * response);
        return scaleHex(color, baseLevel + clamp(Math.max(follow, punch)) * (1 - baseLevel));
      }

      if (mode === 'ripple') {
        let color = scaleHex(sourceColor(lighting.paletteSource, spreadPosition + animation.phase * 0.25, drive, time, lighting, visualConfig), baseLevel);
        let peak = baseLevel;
        const width = clamp(lighting.rippleWidth, 0.03, 0.6);
        for (const ripple of animation.ripples) {
          const distance = position - ripple.position;
          const strength = Math.exp(-(distance * distance) / (2 * width * width)) * ripple.strength;
          if (strength <= 0.01) continue;
          const rippleColor = sourceColor(lighting.paletteSource, ripple.colorPosition + animation.phase * 0.08, strength, time, lighting, visualConfig);
          color = mixHex(color, rippleColor, clamp(strength));
          peak = Math.max(peak, strength);
        }
        const body = baseLevel + clamp(drive) * response * (1 - baseLevel);
        const lit = baseLevel + Math.max(0, peak - baseLevel) * response;
        return scaleHex(color, Math.max(body, lit));
      }

      if (mode === 'ambient-fusion') {
        const bar = sampleArray(columns, position);
        const sampled = Array.isArray(visualConfig?.__lightingBackgroundColors)
          && visualConfig.__lightingBackgroundColors.length > 0;
        const visualizerColor = sourceColor('visualizer', spreadPosition + animation.phase * 0.08, bar, time, lighting, visualConfig);
        const backgroundColor = sourceColor('background', sampled ? clamp(position) : spreadPosition + animation.phase, drive, time, lighting, visualConfig);
        const color = mixHex(visualizerColor, backgroundColor, clamp(lighting.fusionMix));
        const factor = baseLevel + clamp(bar * 0.35 + drive * 0.65) * clamp(lighting.intensity) * (1 - baseLevel);
        return scaleHex(color, factor * (1 + animation.flash * clamp(lighting.flashStrength, 0, 1.5) * 0.7));
      }

      if (mode === 'device-flow') {
        const color = sourceColor(lighting.paletteSource, spreadPosition + animation.phase, drive, time, lighting, visualConfig);
        const factor = baseLevel + clamp(drive) * response * (1 - baseLevel);
        return scaleHex(color, factor * (1 + animation.flash * clamp(lighting.flashStrength, 0, 1.5) * 0.55));
      }

      return lighting.color;
    }

    return {
      animation,
      clamp,
      mod,
      normalizeLighting,
      resetAnimation,
      updateAnimation,
      renderPixel,
      layoutPosition,
      parseHex,
      rgbHex,
      mixHex,
      scaleHex,
      scaleMaster,
      saturateHex,
      hslToHex,
      samplePalette,
      sampleLinearPalette,
      backgroundPalette,
      sourceColor,
      separatedBands,
      dominantPosition,
    };
  }

  /* Görselleştiricinin ölçer karesinde örneklenmiş palet varsa (arkaplan ya
     da MilkDrop, #589) çizime o veriliyor. Dynamic Lighting ve OpenRGB AYNI
     yoldan geçiyor: OpenRGB kareden gelen renkleri hiç almıyordu ve
     arkaplana bağlı kiplerde ayardaki gradyanı çiziyordu. */
  /* Logaritmik güç sütunları. Her sütun kendi frekans penceresinin RMS'idir.
     Tiz kutular dar kaldığı için merkeze göre dördüncü-kök kadar kaldırılır;
     düz bir tayf şeridin sağında solunda kaybolmaz. Dar pencereler aynı FFT
     kutusuna düşse bile eğim onları birbirinin kopyası yapmaz. */
  function spectrumColumns(spec, binHz, count) {
    const n = count > 1 ? count | 0 : 32;
    const out = new Array(n);
    const nyq = binHz > 0 && spec && spec.length ? binHz * spec.length : 0;
    const fHi = Math.min(16000, nyq > 0 ? nyq * 0.96 : 16000);
    const log0 = Math.log(30);
    const log1 = Math.log(Math.max(31, fHi));
    for (let i = 0; i < n; i++) {
      if (!spec || !spec.length || !(binHz > 0)) { out[i] = 0; continue; }
      const f0 = Math.exp(log0 + (log1 - log0) * (i / n));
      const f1 = Math.exp(log0 + (log1 - log0) * ((i + 1) / n));
      let i0 = Math.max(1, Math.floor(f0 / binHz));
      let i1 = Math.min(spec.length - 1, Math.ceil(f1 / binHz));
      if (i1 < i0) i1 = Math.min(spec.length - 1, i0);
      let power = 0;
      const bins = Math.max(1, i1 - i0 + 1);
      for (let k = i0; k <= i1; k++) {
        const v = Number(spec[k]) || 0;
        power += v * v;
      }
      const rms = Math.sqrt(power / bins);
      const center = Math.sqrt(Math.max(1, f0 * f1));
      const tilt = Math.pow(center / 200, 0.3);
      const lifted = rms * tilt * 1.35;
      out[i] = lifted < 0 ? 0 : lifted > 1 ? 1 : lifted;
    }
    return out;
  }

  function withSampledColors(visualConfig, frame) {
    return frame && Array.isArray(frame.backgroundColors) && frame.backgroundColors.length
      ? Object.assign({}, visualConfig, { __lightingBackgroundColors: frame.backgroundColors })
      : visualConfig;
  }

  const api = { createRenderer, DYNAMIC_MODES, STATIC_MODES, withSampledColors, spectrumColumns };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVLightingRender = api;
})();
