/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* ZAMAN ÇİZELGESİ SESİ (#1171, #1172, #1173) — saf model, DOM yok.

   Ses parçaları `timeline.audioTracks` dizisinde durur: eski sürümler bu anahtarı
   tanımaz ve yok sayar; `tracks` dizisi hiç değişmez (eski sürüm bilinmeyen parça
   türünü sahne parçasına çevirirdi).

   Gerçek zamanlı çalma (panel) ve dışa aktarma (ffmpeg karışımı) AYNI karışım
   tanımını kullanır: her kaynak için zaman aralığı ve kazanç noktaları listesi.
   İki taraf da noktalar arasında doğrusal ara değer alır; böylece duyulan ile
   dışa aktarılan aynı. Kaynak dosyaya hiç yazılmaz (yıkıcı olmayan düzenleme). */
(function () {
  const root = typeof window !== 'undefined' ? window : null;
  const MIN_DB = -60;
  const MAX_DB = 12;
  const CURVES = ['linear', 'equal', 'exp'];
  const FADE_STEPS = 16; // geçiş eğrisi bu kadar doğrusal parçayla örneklenir
  const MAX_POINTS = 160; // ffmpeg ifadesi sınırlı kalsın
  const EXTS = ['mp3', 'wav', 'flac', 'ogg', 'oga', 'opus', 'm4a', 'aac'];

  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let seq = 0;
  const newId = (p) => p + '-' + Date.now().toString(36) + '-' + (seq++).toString(36);

  function dbToGain(db) {
    const d = num(db, 0);
    return d <= MIN_DB ? 0 : Math.pow(10, d / 20);
  }

  function makeClip(c) {
    const s = c && typeof c === 'object' ? c : {};
    const dur = Math.max(0.01, num(s.dur, 1));
    const fadeIn = clamp(num(s.fadeIn, 0), 0, dur);
    return {
      id: typeof s.id === 'string' && s.id ? s.id : newId('ac'),
      src: typeof s.src === 'string' ? s.src : '',
      name: typeof s.name === 'string' ? s.name.slice(0, 120) : '',
      start: Math.max(0, num(s.start, 0)),
      in: Math.max(0, num(s.in, 0)),
      dur,
      srcDur: num(s.srcDur, 0) > 0 ? num(s.srcDur, 0) : 0,
      /* Kaynağın çalma hızı (#1175: video klibin hızı sese de uygulanır). Çizelgede
         `dur` saniye sürer, kaynaktan `dur * rate` saniye tüketir. Ses dosyası klibinde 1. */
      rate: clamp(num(s.rate, 1), 0.05, 20),
      // Sanal video sesi parçasında görsel klibin kimliği (seçim ve denetçi için)
      ref: typeof s.ref === 'string' ? s.ref.slice(0, 80) : '',
      gain: clamp(num(s.gain, 0), MIN_DB, MAX_DB),
      fadeIn,
      fadeOut: clamp(num(s.fadeOut, 0), 0, dur - fadeIn),
      curve: CURVES.indexOf(s.curve) >= 0 ? s.curve : 'linear',
      mute: s.mute === true,
      color: typeof s.color === 'string' ? s.color.slice(0, 32) : '',
    };
  }

  function makeDuck(d) {
    if (!d || typeof d !== 'object' || typeof d.key !== 'string' || !d.key) return null;
    return {
      key: d.key,
      threshold: clamp(num(d.threshold, 0.1), 0.001, 1),
      amount: clamp(num(d.amount, -12), MIN_DB, 0),
      attack: clamp(num(d.attack, 0.05), 0.001, 5),
      release: clamp(num(d.release, 0.4), 0.001, 10),
      hold: clamp(num(d.hold, 0.1), 0, 10),
    };
  }

  function makeTrack(t) {
    const s = t && typeof t === 'object' ? t : {};
    const clips = (Array.isArray(s.clips) ? s.clips : []).map(makeClip).sort((a, b) => a.start - b.start);
    const volume = (Array.isArray(s.volume) ? s.volume : [])
      .filter((p) => p && Number.isFinite(Number(p.t)))
      .map((p) => ({ t: Math.max(0, Number(p.t)), db: clamp(num(p.db, 0), MIN_DB, MAX_DB) }))
      .sort((a, b) => a.t - b.t);
    return {
      id: typeof s.id === 'string' && s.id ? s.id : newId('at'),
      name: typeof s.name === 'string' && s.name ? s.name.slice(0, 80) : 'Ses',
      gain: clamp(num(s.gain, 0), MIN_DB, MAX_DB),
      pan: clamp(num(s.pan, 0), -1, 1),
      mute: s.mute === true,
      solo: s.solo === true,
      // Kilit (Premiere A1/A2 gibi): şeritteki klipler seçilmez, taşınmaz, kırpılmaz, silinmez.
      // Eski kayıtlarda alan yok: kilitsiz sayılır (geçiş gerekmez).
      locked: s.locked === true,
      clips,
      volume,
      duck: makeDuck(s.duck),
    };
  }

  function normalize(list) {
    return (Array.isArray(list) ? list : []).map(makeTrack);
  }

  // Sessiz/solo kuralı görsel parçalarla aynı: solo varsa yalnız solo parçalar
  function audibleTracks(tracks) {
    const ts = normalize(tracks);
    const solo = ts.some((t) => t.solo && !t.mute);
    return ts.filter((t) => !t.mute && (!solo || t.solo));
  }

  function hasAudio(tracks) {
    return audibleTracks(tracks).some((t) => t.clips.some((c) => !c.mute && c.src));
  }

  function shape(curve, x) {
    const v = clamp(x, 0, 1);
    if (curve === 'equal') return Math.sin(v * Math.PI / 2);
    if (curve === 'exp') return v * v;
    return v;
  }

  /* Klibin kendi kazancı (geçişler dahil); localT klibin başından saniye.
     xf: overlapFades'in bu klip için verdiği { in, out } çakışma geçişi. */
  function clipGainAt(clip, localT, xf) {
    const c = clip;
    let g = dbToGain(c.gain);
    if (c.fadeIn > 0 && localT < c.fadeIn) g *= shape(c.curve, localT / c.fadeIn);
    const outAt = c.dur - c.fadeOut;
    if (c.fadeOut > 0 && localT > outAt) g *= shape(c.curve, (c.dur - localT) / c.fadeOut);
    if (xf) {
      if (xf.in > 0 && localT < xf.in) g *= shape('equal', localT / xf.in);
      if (xf.out > 0 && localT > c.dur - xf.out) g *= shape('equal', (c.dur - localT) / xf.out);
    }
    return g;
  }

  /* ÇAKIŞMA GEÇİŞİ (#1173). Aynı şeritte bir klip öncekinin bitmesinden önce
     başlıyorsa çakışan aralık eşit güçte geçiştir: önceki kosinüsle iner,
     sonraki sinüsle çıkar. İki kazancın kareleri toplamı her an 1, ses
     ortada çukur yapmaz. Sonraki klip öncekinin İÇİNDE bitiyorsa geçiş yok:
     bu bilinçli üst üste bindirmedir. Dönen: clipId → { in, out } saniye. */
  function overlapFades(track) {
    const out = new Map();
    const list = (track && Array.isArray(track.clips) ? track.clips : [])
      .filter((c) => !c.mute && c.src)
      .slice()
      .sort((a, b) => a.start - b.start);
    const get = (id) => {
      let o = out.get(id);
      if (!o) { o = { in: 0, out: 0 }; out.set(id, o); }
      return o;
    };
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1];
      const b = list[i];
      const aEnd = a.start + a.dur;
      if (b.start >= aEnd - 1e-6 || b.start + b.dur <= aEnd + 1e-6) continue;
      const len = aEnd - b.start;
      get(a.id).out = Math.max(get(a.id).out, len);
      get(b.id).in = Math.max(get(b.id).in, len);
    }
    return out;
  }

  /* Solma eğrisinin ÇİZİM noktaları: yalnız solma aralığında, n+1 eşit adım.
     Döner: [[çizelge zamanı (sn), kazanç 0..1], …] soldan sağa. Panel eskiden
     eğriyi klibin TAMAMINA 24 noktayla yayıyordu: 180 sn'lik klipte adım 7,5 sn,
     2 sn'lik giriş solması 7,5 sn'de tamamlanıyor gibi, olduğundan çok ileride
     görünüyordu (duyulan ise doğruydu). which: 'in' | 'out'. */
  function fadeCurve(clip, which, n) {
    const c = clip;
    const k = Math.max(1, Math.round(num(n, FADE_STEPS)));
    const d = which === 'out' ? c.fadeOut : c.fadeIn;
    const out = [];
    if (!(d > 0)) return out;
    for (let i = 0; i <= k; i++) {
      const lt = (d * i) / k;
      if (which === 'out') out.push([c.start + c.dur - d + lt, shape(c.curve, (d - lt) / d)]);
      else out.push([c.start + lt, shape(c.curve, lt / d)]);
    }
    return out;
  }

  // Parça ses otomasyonu (dB noktaları, doğrusal); nokta yoksa 0 dB
  function automationDbAt(points, t) {
    const p = points || [];
    if (!p.length) return 0;
    if (t <= p[0].t) return p[0].db;
    for (let i = 1; i < p.length; i++) {
      if (t <= p[i].t) {
        const a = p[i - 1];
        const b = p[i];
        const k = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
        return a.db + (b.db - a.db) * k;
      }
    }
    return p[p.length - 1].db;
  }

  /* KISMA (ducking). Anahtar zarfı (0..1 tepe değerleri, `rate` Hz) eşiği aşınca
     hedef `amount` dB'e `attack` sürede iner, `hold` boyunca kalır, `release` sürede
     döner. Tek kutuplu, belirlenimci: çalma ve dışa aktarma aynı eğriyi alır.
     Dönen dizi: her zarf örneği için kazanç çarpanı (doğrusal). */
  function duckCurve(env, rate, duck) {
    const d = makeDuck(duck);
    const n = env ? env.length : 0;
    const out = new Array(n);
    if (!d || !n || !(rate > 0)) { for (let i = 0; i < n; i++) out[i] = 1; return out; }
    const dt = 1 / rate;
    const low = dbToGain(d.amount);
    const aK = 1 - Math.exp(-dt / Math.max(d.attack / 3, dt / 10));
    const rK = 1 - Math.exp(-dt / Math.max(d.release / 3, dt / 10));
    let g = 1;
    let held = 0;
    for (let i = 0; i < n; i++) {
      const over = env[i] >= d.threshold;
      if (over) held = d.hold;
      else held = Math.max(0, held - dt);
      const target = over || held > 0 ? low : 1;
      g += (target - g) * (target < g ? aK : rK);
      out[i] = g;
    }
    return out;
  }

  // Bir parçanın verilen anda çalan klip zarfı (tepe değeri): kısma anahtarı için
  function trackEnvelope(track, peaksOf, rate, length) {
    const n = Math.max(0, Math.ceil(length * rate));
    const env = new Float32Array(n);
    if (!track || track.mute) return env;
    const xfs = overlapFades(track);
    for (const c of track.clips) {
      if (c.mute) continue;
      const xf = xfs.get(c.id) || null;
      const pk = peaksOf ? peaksOf(c.src) : null;
      if (!pk || !pk.data || !(pk.rate > 0)) continue;
      const i0 = Math.max(0, Math.floor(c.start * rate));
      const i1 = Math.min(n, Math.ceil((c.start + c.dur) * rate));
      for (let i = i0; i < i1; i++) {
        const local = i / rate - c.start;
        const j = Math.floor((c.in + local * c.rate) * pk.rate);
        const v = j >= 0 && j < pk.data.length ? pk.data[j] * clipGainAt(c, local, xf) : 0;
        if (v > env[i]) env[i] = v;
      }
    }
    return env;
  }

  /* Noktaları en çok `max` taneye indirir (ilk ve son korunur). */
  function thin(points, max) {
    if (points.length <= max) return points;
    const out = [];
    const step = (points.length - 1) / (max - 1);
    for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]);
    return out;
  }

  /* KARIŞIM TANIMI. opts: { from, to, peaksOf(src) -> {rate, data}, envRate }.
     Dönen: { duration, sources: [{ trackId, clipId, src, at, offset, dur, pan, points }] }
     at: karışımın başından saniye; offset: kaynak dosyada başlangıç; points: [[t, kazanç]]
     t kaynağın bu parçasının başından saniye. */
  function mixDescription(tracks, opts) {
    const o = opts || {};
    const all = normalize(tracks);
    const audible = audibleTracks(all);
    const from = Math.max(0, num(o.from, 0));
    let end = 0;
    for (const t of audible) for (const c of t.clips) end = Math.max(end, c.start + c.dur);
    const to = o.to != null && Number(o.to) > from ? Number(o.to) : end;
    const envRate = num(o.envRate, 50);
    const duckOf = new Map();
    for (const t of audible) {
      if (!t.duck) continue;
      const key = all.find((x) => x.id === t.duck.key && x.id !== t.id);
      if (!key) continue;
      const env = trackEnvelope(key, o.peaksOf, envRate, Math.max(end, to));
      duckOf.set(t.id, duckCurve(env, envRate, t.duck));
    }
    const sources = [];
    for (const t of audible) {
      const tg = dbToGain(t.gain);
      const duck = duckOf.get(t.id) || null;
      const xfs = overlapFades(t);
      for (const c of t.clips) {
        if (c.mute || !c.src) continue;
        const xf = xfs.get(c.id) || null;
        const s0 = Math.max(c.start, from);
        const s1 = Math.min(c.start + c.dur, to);
        if (s1 - s0 <= 1e-6) continue;
        // Örnek noktalar: sınırlar, geçiş eğrisi, otomasyon noktaları, kısma örnekleri
        const ts = new Set([s0, s1]);
        const addFade = (a, len) => { for (let k = 0; k <= FADE_STEPS; k++) ts.add(a + len * k / FADE_STEPS); };
        if (c.fadeIn > 0) addFade(c.start, c.fadeIn);
        if (c.fadeOut > 0) addFade(c.start + c.dur - c.fadeOut, c.fadeOut);
        if (xf && xf.in > 0) addFade(c.start, xf.in);
        if (xf && xf.out > 0) addFade(c.start + c.dur - xf.out, xf.out);
        // Otomasyon dB'de doğrusal: kazanç noktaları arası doğrusal olduğundan parça başına 8 ara örnek
        for (let k = 0; k < t.volume.length; k++) {
          ts.add(t.volume[k].t);
          const nx = t.volume[k + 1];
          if (nx && nx.t > t.volume[k].t && nx.db !== t.volume[k].db) {
            for (let q = 1; q < 8; q++) ts.add(t.volume[k].t + (nx.t - t.volume[k].t) * q / 8);
          }
        }
        if (duck) { for (let i = Math.floor(s0 * envRate); i <= Math.ceil(s1 * envRate); i += 2) ts.add(i / envRate); }
        const list = Array.from(ts).filter((x) => x >= s0 - 1e-9 && x <= s1 + 1e-9).sort((a, b) => a - b);
        let points = list.map((x) => {
          let g = tg * clipGainAt(c, x - c.start, xf) * dbToGain(automationDbAt(t.volume, x));
          if (duck) { const i = Math.min(duck.length - 1, Math.max(0, Math.round(x * envRate))); g *= duck.length ? duck[i] : 1; }
          return [Math.round((x - s0) * 1e6) / 1e6, Math.round(g * 1e6) / 1e6];
        });
        points = thin(points, MAX_POINTS);
        sources.push({
          trackId: t.id, clipId: c.id, src: c.src,
          at: Math.round((s0 - from) * 1e6) / 1e6,
          offset: Math.round((c.in + (s0 - c.start) * c.rate) * 1e6) / 1e6,
          dur: Math.round((s1 - s0) * 1e6) / 1e6,
          rate: c.rate,
          pan: t.pan,
          points,
        });
      }
    }
    return { duration: Math.max(0, to - from), sources };
  }

  // Noktalar arasında doğrusal kazanç (çalma bunu, ffmpeg ifadesi aynısını kullanır)
  function gainAtPoints(points, t) {
    const p = points || [];
    if (!p.length) return 1;
    if (t <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) {
      if (t <= p[i][0]) {
        const a = p[i - 1];
        const b = p[i];
        return b[0] > a[0] ? a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) : b[1];
      }
    }
    return p[p.length - 1][1];
  }

  // Denge (pan): sol/sağ kazanç; ortada ikisi de 1 (çalma ve dışa aktarma aynı)
  function panGains(pan) {
    const p = clamp(num(pan, 0), -1, 1);
    return [p > 0 ? 1 - p : 1, p < 0 ? 1 + p : 1];
  }

  /* ffmpeg karışımı: her kaynak bir giriş; atrim + volume ifadesi + denge + gecikme,
     sonra amix (normalize=0: kazançlar olduğu gibi toplanır). */
  /* atempo tek basamakta 0,5..2 kabul eder (eski ffmpeg); dışındaki hız çarpanlara bölünür.
     Perde korunur (panel de preservesPitch ile çalar). */
  function atempoChain(rate) {
    let r = num(rate, 1);
    if (!(r > 0) || Math.abs(r - 1) < 1e-6) return '';
    const parts = [];
    while (r > 2) { parts.push(2); r /= 2; }
    while (r < 0.5) { parts.push(0.5); r /= 0.5; }
    parts.push(r);
    return parts.map((f) => ',atempo=' + (Math.round(f * 1e6) / 1e6)).join('');
  }

  /* VİDEO KLİP SESİ (#1175). Görsel parçalardaki video kliplerinden sesi açık olanlar
     tek bir sanal ses parçası olur (VIDEO_TRACK); karışım, çalma, dışa aktarma, kısma
     ve çözümleme ses şeritleriyle AYNI yoldan geçer. Kayıtta ayrı parça yok: alan
     klibin kendisinde (`clip.audio`), eski sürüm tanımaz ve video sessiz kalır.
     Susturulan görsel parçanın klipleri sessizdir. */
  const VIDEO_TRACK = '__video';
  function hasSpeedRamp(tl, c) {
    const path = 'tl.clip.' + c.id + '.speed';
    return (Array.isArray(tl.tracks) ? tl.tracks : []).some((t) => t && t.kind === 'automation' && t.target === path && t.muted !== true && Array.isArray(t.keys) && t.keys.length > 0);
  }
  function videoAudioTrack(timeline) {
    const tl = timeline && typeof timeline === 'object' ? timeline : {};
    const clips = [];
    for (const t of Array.isArray(tl.tracks) ? tl.tracks : []) {
      if (!t || t.kind === 'automation' || t.muted) continue;
      for (const c of Array.isArray(t.clips) ? t.clips : []) {
        if (!c || c.type !== 'video' || !c.ref || !c.audio || c.audio.on !== true) continue;
        /* Hız rampası (#1174): sabit hızlı zaman germe rampayı izleyemez; rampalı
           klibin sesi karışıma girmez (görüntü rampayı izler). */
        if (hasSpeedRamp(tl, c)) continue;
        const dur = Math.max(0.01, num(c.dur, 0));
        clips.push({
          id: 'v_' + String(c.id || ''),
          ref: String(c.id || ''),
          src: c.ref,
          name: typeof c.name === 'string' ? c.name : '',
          start: Math.max(0, num(c.start, 0)),
          in: Math.max(0, num(c.inPoint, 0)),
          dur,
          rate: num(c.speed, 1) > 0 ? num(c.speed, 1) : 1,
          gain: num(c.audio.gain, 0),
          fadeIn: num(c.audio.fadeIn, 0),
          fadeOut: num(c.audio.fadeOut, 0),
          curve: 'equal',
          mute: c.audio.mute === true,
        });
      }
    }
    if (!clips.length) return null;
    const vd = tl.videoAudio && typeof tl.videoAudio === 'object' ? tl.videoAudio : {};
    return makeTrack({ id: VIDEO_TRACK, name: 'Video sesi', clips, gain: num(vd.gain, 0), duck: vd.duck || null });
  }
  /* Karışıma giren bütün parçalar: ses şeritleri + video klip sesi. */
  function allTracks(timeline) {
    const tl = timeline && typeof timeline === 'object' ? timeline : {};
    const list = normalize(tl.audioTracks);
    const v = videoAudioTrack(tl);
    if (v) list.push(v);
    return list;
  }

  function ffmpegFilter(desc, inputIndexOf) {
    const parts = [];
    const labels = [];
    desc.sources.forEach((s, i) => {
      const idx = inputIndexOf(s.src);
      const expr = volumeExpr(s.points);
      const [l, r] = panGains(s.pan);
      const delay = Math.max(0, Math.round(s.at * 1000));
      const rate = s.rate > 0 ? s.rate : 1;
      parts.push('[' + idx + ':a]atrim=start=' + s.offset.toFixed(6) + ':duration=' + (s.dur * rate).toFixed(6) +
        ',asetpts=PTS-STARTPTS' + atempoChain(rate) + ',aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo' +
        // Küçük kareler: kazanç kare başına hesaplanır, 64 örnek (~1,3 ms) gecikmeyi önler
        ',asetnsamples=n=64:p=0' +
        ",volume='" + expr + "':eval=frame" +
        (l !== 1 || r !== 1 ? ',pan=stereo|c0=' + l.toFixed(4) + '*c0|c1=' + r.toFixed(4) + '*c1' : '') +
        ',adelay=' + delay + '|' + delay + '[s' + i + ']');
      labels.push('[s' + i + ']');
    });
    if (!labels.length) return '';
    return parts.join(';') + ';' + labels.join('') + 'amix=inputs=' + labels.length + ':normalize=0:dropout_transition=0,apad,atrim=duration=' + desc.duration.toFixed(6) + '[mix]';
  }
  /* Düz toplam (iç içe if yerine): ffmpeg ifade ayrıştırıcısı derin iç içe geçmeyi
     reddeder. Her parça yalnız kendi [a, b) aralığında katkı verir. */
  function volumeExpr(points) {
    const p = points && points.length ? points : [[0, 1]];
    const f = (x) => (Math.round(x * 1e6) / 1e6).toString();
    const terms = ['lt(t,' + f(p[0][0]) + ')*' + f(p[0][1])];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1];
      const b = p[i];
      if (!(b[0] > a[0])) continue;
      const dv = b[1] - a[1];
      terms.push('gte(t,' + f(a[0]) + ')*lt(t,' + f(b[0]) + ')*(' + f(a[1]) + (dv ? '+(' + f(dv) + ')*(t-' + f(a[0]) + ')/' + f(b[0] - a[0]) : '') + ')');
    }
    terms.push('gte(t,' + f(p[p.length - 1][0]) + ')*' + f(p[p.length - 1][1]));
    return terms.join('+');
  }

  // ---- Düzenleme (#1173): yeni nesne döner, kaynağa dokunmaz ----
  function splitClip(clip, t) {
    const c = makeClip(clip);
    const cut = t - c.start;
    if (cut <= 0.01 || cut >= c.dur - 0.01) return null;
    const a = makeClip(Object.assign({}, c, { dur: cut, fadeOut: 0 }));
    const b = makeClip(Object.assign({}, c, { id: newId('ac'), start: t, in: c.in + cut, dur: c.dur - cut, fadeIn: 0 }));
    a.fadeIn = Math.min(c.fadeIn, a.dur);
    b.fadeOut = Math.min(c.fadeOut, b.dur);
    return [a, b];
  }
  function canJoin(a, b) {
    if (!a || !b || a.src !== b.src) return false;
    return Math.abs(a.start + a.dur - b.start) < 0.002 && Math.abs(a.in + a.dur - b.in) < 0.002;
  }
  function joinClips(a, b) {
    if (!canJoin(a, b)) return null;
    return makeClip(Object.assign({}, a, { dur: a.dur + b.dur, fadeOut: b.fadeOut }));
  }
  // Sol kenar: başlangıç ve kaynak giriş noktası birlikte kayar (sağ kenar yerinde)
  function trimStart(clip, newStart) {
    const c = makeClip(clip);
    const endT = c.start + c.dur;
    let s = Math.min(newStart, endT - 0.05);
    s = Math.max(s, c.start - c.in); // kaynağın başından öteye gidilmez
    s = Math.max(0, s);
    const d = s - c.start;
    return makeClip(Object.assign({}, c, { start: s, in: c.in + d, dur: endT - s }));
  }
  function trimEnd(clip, newEnd) {
    const c = makeClip(clip);
    let e = Math.max(newEnd, c.start + 0.05);
    if (c.srcDur > 0) e = Math.min(e, c.start + (c.srcDur - c.in));
    return makeClip(Object.assign({}, c, { dur: e - c.start }));
  }
  /* ---- Seçim işlemleri (kısayollar; görsel kliplerle aynı anlam) ----
     Hepsi SAF: normalleştirilmiş kopya üzerinde çalışır, kaynağa dokunmaz.
     Kilitli şeritteki klip hiçbir işleme girmez. Döner: { tracks, ids } —
     ids: işlemden sonra seçili kalacak klipler. */
  function where(list, ids) {
    const want = new Set(ids || []);
    const out = [];
    list.forEach((t, ti) => t.clips.forEach((c) => { if (want.has(c.id) && !t.locked) out.push({ t, ti, c }); }));
    return out;
  }
  // Sil (Delete); ripple: Shift+Delete — her şeritte silinenin sağı boşluk kadar sola kayar
  function removeClips(tracks, ids, ripple) {
    const list = normalize(tracks);
    const hit = where(list, ids);
    for (const h of hit) {
      h.t.clips = h.t.clips.filter((c) => c.id !== h.c.id);
      if (ripple) for (const o of h.t.clips) if (o.start >= h.c.start + h.c.dur - 1e-6) o.start = Math.max(0, o.start - h.c.dur);
    }
    return { tracks: list, ids: [], removed: hit.length };
  }
  // Grup kayması: hiçbir klip sıfırın soluna geçmez, biçim korunur
  function nudgeClips(tracks, ids, delta) {
    const list = normalize(tracks);
    const hit = where(list, ids);
    if (!hit.length) return { tracks: list, ids: [], moved: 0 };
    const min = Math.min.apply(null, hit.map((h) => h.c.start));
    const d = Math.max(-min, Number(delta) || 0);
    for (const h of hit) h.c.start += d;
    for (const t of list) t.clips.sort((a, b) => a.start - b.start);
    return { tracks: list, ids: hit.map((h) => h.c.id), moved: d ? hit.length : 0 };
  }
  /* Panoya: şerit sırası ve başlangıç gruba göreli (en üstteki şerit 0, en erken klip 0). */
  function copyClips(tracks, ids) {
    const list = normalize(tracks);
    const hit = where(list, ids);
    if (!hit.length) return null;
    const t0 = Math.min.apply(null, hit.map((h) => h.c.start));
    const l0 = Math.min.apply(null, hit.map((h) => h.ti));
    const end = Math.max.apply(null, hit.map((h) => h.c.start + h.c.dur));
    return { kind: 'audio', span: end - t0, items: hit.map((h) => ({ dLane: h.ti - l0, dt: h.c.start - t0, clip: JSON.parse(JSON.stringify(h.c)) })) };
  }
  /* Yapıştır: `at` saniyesine, `lane` şeridinden başlayarak; eksik şerit sona
     eklenir. Hedef şeritlerden biri kilitliyse hiçbir şey yapıştırılmaz (yarım grup yok). */
  function pasteClips(tracks, board, at, lane, name) {
    const list = normalize(tracks);
    if (!board || !Array.isArray(board.items) || !board.items.length) return { tracks: list, ids: [], pasted: 0 };
    const base = Math.max(0, Math.min(list.length, Number.isFinite(lane) ? lane : 0));
    const need = Math.max.apply(null, board.items.map((it) => it.dLane)) + base + 1;
    for (let i = base; i < Math.min(need, list.length); i++) {
      if (board.items.some((it) => it.dLane + base === i) && list[i].locked) return { tracks: normalize(tracks), ids: [], pasted: 0, locked: true };
    }
    while (list.length < need) list.push(makeTrack({ name: (name || 'Ses') + ' ' + (list.length + 1) }));
    const ids = [];
    const t0 = Math.max(0, num(at, 0));
    for (const it of board.items) {
      const c = makeClip(Object.assign({}, it.clip, { id: newId('ac'), start: t0 + it.dt }));
      list[base + it.dLane].clips.push(c);
      ids.push(c.id);
    }
    for (const t of list) t.clips.sort((a, b) => a.start - b.start);
    return { tracks: list, ids, pasted: ids.length };
  }
  // Çoğalt (Ctrl+D): kopyalar grubun hemen ardına, aynı şeritlere
  function duplicateClips(tracks, ids) {
    const list = normalize(tracks);
    const hit = where(list, ids);
    if (!hit.length) return { tracks: list, ids: [], duplicated: 0 };
    const board = copyClips(list, ids);
    const t0 = Math.min.apply(null, hit.map((h) => h.c.start));
    const l0 = Math.min.apply(null, hit.map((h) => h.ti));
    const r = pasteClips(list, board, t0 + board.span, l0);
    return { tracks: r.tracks, ids: r.ids, duplicated: r.pasted };
  }
  /* Kafada böl (S / Ctrl+K): seçili klipler; seçim yoksa kafanın altındaki
     (kilitsiz) bütün klipler. Seçili kalan: kafanın sağındaki parçalar. */
  function splitClips(tracks, ids, at) {
    const list = normalize(tracks);
    const pick = ids && ids.length ? new Set(ids) : null;
    const out = [];
    for (const t of list) {
      if (t.locked) continue;
      for (let i = 0; i < t.clips.length; i++) {
        const c = t.clips[i];
        if (pick && !pick.has(c.id)) continue;
        const parts = splitClip(c, at);
        if (parts) { t.clips.splice(i, 1, parts[0], parts[1]); i++; out.push(parts[1].id); }
      }
    }
    return { tracks: list, ids: out, split: out.length };
  }
  // Hepsini seç (Ctrl+A): kilitsiz şeritlerdeki bütün klipler
  function allClipIds(tracks) {
    const out = [];
    for (const t of normalize(tracks)) if (!t.locked) for (const c of t.clips) out.push(c.id);
    return out;
  }
  // Şerit değiştir (↑/↓): seçili klipler bir şerit yukarı/aşağı (kilitli ya da olmayan şeride gidilmez)
  function moveClipsLane(tracks, ids, dir) {
    const list = normalize(tracks);
    const hit = where(list, ids);
    if (!hit.length) return { tracks: list, ids: [], moved: 0 };
    for (const h of hit) { const to = list[h.ti + dir]; if (!to || to.locked) return { tracks: normalize(tracks), ids: hit.map((x) => x.c.id), moved: 0 }; }
    for (const h of hit) { h.t.clips = h.t.clips.filter((c) => c.id !== h.c.id); }
    for (const h of hit) list[h.ti + dir].clips.push(h.c);
    for (const t of list) t.clips.sort((a, b) => a.start - b.start);
    return { tracks: list, ids: hit.map((h) => h.c.id), moved: hit.length };
  }

  function gainToDb(g) {
    return g > 0 ? clamp(20 * Math.log10(g), MIN_DB, MAX_DB) : MIN_DB;
  }

  /* Kısmanın bu şerit için ürettiği kazanç eğrisi (çizim ve otomasyona
     işleme). Karışımla aynı hesap: aynı zarf, aynı duckCurve. Anahtar
     şeridin dalga verisi henüz yüklenmediyse `ready: false` döner. */
  function duckGainCurve(tracks, trackId, peaksOf, rate, length) {
    const all = normalize(tracks);
    const t = all.find((x) => x.id === trackId);
    if (!t || !t.duck) return null;
    const key = all.find((x) => x.id === t.duck.key && x.id !== t.id);
    if (!key) return null;
    const r = num(rate, 50) > 0 ? num(rate, 50) : 50;
    const len = num(length, 0) > 0 ? num(length, 0) : audioLength(all);
    let ready = true;
    for (const c of key.clips) {
      if (c.mute || !c.src) continue;
      const pk = peaksOf ? peaksOf(c.src) : null;
      if (!pk || !pk.data) ready = false;
    }
    const env = trackEnvelope(key, peaksOf, r, len);
    return { rate: r, gains: duckCurve(env, r, t.duck), ready };
  }

  /* FADER KAYDI (#1173): çalarken kaydırılan şerit kaydırıcısının örnekleri
     ({ t, db }, zamana göre) ses otomasyonuna yazılır. Kayıt aralığındaki
     [t0, t1] eski noktalar silinir, örnekler `tol` dB içinde inceltilir; eski
     otomasyon varsa aralığın iki ucuna eski değer konur (kayıttan önce ve sonra
     eğri olduğu gibi kalır). Dönen yeni nokta listesi, zamana göre sıralı. */
  function mergeRecorded(original, samples, t0, t1, tol) {
    const orig = (Array.isArray(original) ? original : []).filter((p) => p && Number.isFinite(p.t) && Number.isFinite(p.db));
    const rec = (Array.isArray(samples) ? samples : []).filter((p) => p && Number.isFinite(p.t) && Number.isFinite(p.db))
      .map((p) => ({ t: Math.max(0, p.t), db: Math.max(MIN_DB, Math.min(MAX_DB, p.db)) }))
      .sort((a, b) => a.t - b.t);
    if (!rec.length) return orig.slice();
    const a = Math.min(t0, rec[0].t);
    const b = Math.max(t1, rec[rec.length - 1].t);
    const EPS = 0.001;
    const out = orig.filter((p) => p.t < a - EPS || p.t > b + EPS);
    if (orig.length) {
      const r1 = (v) => Math.round(v * 10) / 10;
      if (a - EPS > 0) out.push({ t: Math.round((a - EPS) * 1e4) / 1e4, db: r1(automationDbAt(orig, a)) });
      out.push({ t: Math.round((b + EPS) * 1e4) / 1e4, db: r1(automationDbAt(orig, b)) });
    }
    for (const p of simplifyPoints(rec, tol == null ? 0.25 : tol)) out.push({ t: Math.round(p.t * 1e4) / 1e4, db: Math.round(p.db * 10) / 10 });
    out.sort((x, y) => x.t - y.t);
    return out;
  }

  /* Ramer-Douglas-Peucker: dB eğrisini `tol` dB içinde kalan en az noktaya indirir. */
  function simplifyPoints(points, tol) {
    const p = points || [];
    if (p.length <= 2) return p.slice();
    const keep = new Uint8Array(p.length);
    keep[0] = 1;
    keep[p.length - 1] = 1;
    const stack = [[0, p.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop();
      let worst = -1;
      let at = -1;
      for (let i = a + 1; i < b; i++) {
        const k = p[b].t > p[a].t ? (p[i].t - p[a].t) / (p[b].t - p[a].t) : 0;
        const d = Math.abs(p[i].db - (p[a].db + (p[b].db - p[a].db) * k));
        if (d > worst) { worst = d; at = i; }
      }
      if (worst > tol && at > 0) {
        keep[at] = 1;
        stack.push([a, at], [at, b]);
      }
    }
    return p.filter((_, i) => keep[i]);
  }

  /* KISMAYI OTOMASYONA İŞLE. Kısma eğrisi şeridin ses otomasyonuyla
     birleşir (dB toplanır), 0,5 dB içinde sadeleşir ve kısma kalkar.
     Sonra el ile düzeltilebilir. Döner: { tracks, points } ya da hata. */
  function bakeDuck(tracks, trackId, peaksOf, opts) {
    const o = opts || {};
    const all = normalize(tracks);
    const t = all.find((x) => x.id === trackId);
    if (!t || !t.duck) return { error: 'NO_DUCK' };
    const rate = num(o.rate, 50);
    const cur = duckGainCurve(all, trackId, peaksOf, rate, o.length);
    if (!cur) return { error: 'NO_KEY' };
    if (!cur.ready && !o.force) return { error: 'NOT_READY' };
    const raw = [];
    for (let i = 0; i < cur.gains.length; i++) {
      const time = i / cur.rate;
      raw.push({ t: Math.round(time * 1e4) / 1e4, db: clamp(automationDbAt(t.volume, time) + gainToDb(cur.gains[i]), MIN_DB, MAX_DB) });
    }
    if (!raw.length) return { error: 'EMPTY' };
    const points = simplifyPoints(raw, num(o.tolerance, 0.5)).map((q) => ({ t: q.t, db: Math.round(q.db * 100) / 100 }));
    t.volume = points;
    t.duck = null;
    return { tracks: all, points: points.length };
  }

  function audioLength(tracks) {
    let end = 0;
    for (const t of normalize(tracks)) for (const c of t.clips) end = Math.max(end, c.start + c.dur);
    return end;
  }
  /* Oynatma kafasında çalan klip: EN ÜSTTEKİ duyulur ses parçasının klibi
     (liste sırası = ekrandaki sıra). Çalan Parça katmanı bunu gösterir. */
  function clipAt(tracks, t) {
    for (const trk of audibleTracks(tracks)) {
      for (const c of trk.clips) {
        if (c.mute || !c.src) continue;
        if (t >= c.start && t < c.start + c.dur) return { track: trk, clip: c, local: t - c.start };
      }
    }
    return null;
  }
  function baseName(src) {
    let s = String(src || '');
    try { s = decodeURIComponent(s); } catch { /* ham ad */ }
    return s.split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
  }
  /* Çalan Parça durumu (SVNowLive.state biçimi). tagsOf(src) → { title, artist,
     album, artwork } ya da boş; başlık yoksa klip adı / dosya adı. */
  function nowPlayingAt(tracks, t, tagsOf, opts) {
    const hit = clipAt(tracks, t);
    if (!hit) return null;
    const c = hit.clip;
    const tag = (tagsOf && tagsOf(c.src)) || {};
    const o = opts || {};
    return {
      has: true,
      playing: o.playing === true,
      title: tag.title || (c.name ? c.name.replace(/\.[^.]+$/, '') : '') || baseName(c.src),
      artist: tag.artist || '',
      album: tag.album || '',
      artwork: tag.artwork || '',
      app: '',
      position: Math.max(0, c.in + hit.local * c.rate),
      rate: c.rate, // konum dosyanın saatinde ilerler (nowplaying.js positionAt)
      duration: c.srcDur > 0 ? c.srcDur : c.in + c.dur * c.rate,
      updated: num(o.now, 0),
      received: num(o.now, 0),
      src: c.src,
      clipId: c.id,
    };
  }

  /* Dışa aktarma ses kaynağı kuralı (#1172). Panel, kuyruk ve MCP aynı kuralı
     kullanır. o: { audioFrom, audioPath, timeline (işin çizelgesinde duyulur ses
     var mı), included (çizelge dışa aktarıma dahil mi) }. audioFrom verilmezse
     eski çağrılar aynen çalışır: dosya yolu varsa dosya, yoksa çizelge sesi;
     çizelge dahil ama sesi yoksa sessiz video (çizelge uzunluğunda).
     Dönen: { source: 'file'|'timeline'|'none' } ya da
     { error: 'BAD_AUDIO_FROM'|'NO_FILE'|'NO_TIMELINE_AUDIO'|'NO_TIMELINE' } */
  const AUDIO_FROM = ['timeline', 'file', 'none'];
  function exportAudioSource(o) {
    const x = o || {};
    const from = x.audioFrom == null || x.audioFrom === '' || x.audioFrom === 'auto' ? 'auto' : x.audioFrom;
    if (from !== 'auto' && AUDIO_FROM.indexOf(from) < 0) return { error: 'BAD_AUDIO_FROM' };
    const hasFile = typeof x.audioPath === 'string' && x.audioPath.length > 0;
    const included = !!(x.included || x.timeline);
    if (from === 'file') return hasFile ? { source: 'file' } : { error: 'NO_FILE' };
    if (from === 'timeline') return x.timeline ? { source: 'timeline' } : { error: 'NO_TIMELINE_AUDIO' };
    if (from === 'none') return included ? { source: 'none' } : { error: 'NO_TIMELINE' };
    if (hasFile) return { source: 'file' };
    if (x.timeline) return { source: 'timeline' };
    return included ? { source: 'none' } : { error: 'NO_FILE' };
  }
  /* Kilitli seçicinin etiketi için özet: duyulur klip sayısı ve karışımın
     uzunluğu (sessiz parça ve klipler sayılmaz). */
  function exportAudioSummary(tracks) {
    let clips = 0;
    let end = 0;
    for (const t of audibleTracks(tracks)) for (const c of t.clips) {
      if (c.mute || !c.src) continue;
      clips++;
      end = Math.max(end, c.start + c.dur);
    }
    return { clips, duration: end };
  }

  function isAudioFile(name) {
    const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return !!m && EXTS.indexOf(m[1].toLowerCase()) >= 0;
  }

  const api = {
    MIN_DB, MAX_DB, CURVES, EXTS, FADE_STEPS,
    dbToGain, makeClip, makeTrack, makeDuck, normalize, audibleTracks, hasAudio,
    shape, clipGainAt, overlapFades, fadeCurve, automationDbAt, duckCurve, duckGainCurve, bakeDuck, simplifyPoints, mergeRecorded, gainToDb, trackEnvelope, mixDescription, gainAtPoints,
    panGains, ffmpegFilter, volumeExpr, splitClip, atempoChain, VIDEO_TRACK, videoAudioTrack, allTracks,
    removeClips, nudgeClips, copyClips, pasteClips, duplicateClips, splitClips, allClipIds, moveClipsLane, canJoin, joinClips, trimStart, trimEnd,
    audioLength, isAudioFile, newId, clipAt, nowPlayingAt,
    AUDIO_FROM, exportAudioSource, exportAudioSummary,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SVTimelineAudioCore = api;
})();
