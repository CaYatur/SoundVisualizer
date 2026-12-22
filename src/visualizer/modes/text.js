/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Metin ve şarkı sözü katmanı.

   Görselleştirici sözleşmesini kullanıyor (new Mode(canvas) / draw / dispose),
   böylece bir katman olarak istenen sıraya konabiliyor: sözün arkaplanın
   üstünde ama parçacıkların altında olması gerekebilir.

   Üç kaynak:
     'static'  — sabit metin
     'lyrics'  — LRC/SRT dosyasından zamanlanmış söz (karaoke vurgusuyla)
     'now'     — çalan parçanın bilgisi

   Yazı tipi ölçüsü ekranın KISA kenarına oranla verilir; aynı sahne 1080p
   monitörde ve 4K projektörde aynı görünsün diye. Piksel cinsinden vermek
   çözünürlük değişince yazıyı kaybettirirdi. */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* main'deki çalan parça gezintisi: uçta kısa bekleme, arada ease.
     Süre taşma uzunluğuna bağlıdır; birkaç pikselik taşma bir karede
     bitmez. Hız çarpanı bu süreyi böler. */
  function overflowAlong(clock, overPx, fontPx, speed) {
    const rate = Math.max(0.15, speed || 1);
    const cruise = Math.max(1, fontPx) * 3;
    const travel = Math.max(0.85, overPx / cruise) / rate;
    const pause = 0.28 / rate;
    const half = pause + travel;
    let local = clock % (half * 2);
    const ease = (u) => {
      const x = u < 0 ? 0 : u > 1 ? 1 : u;
      return x * x * (3 - 2 * x);
    };
    if (local < pause) return 0;
    if (local < half) return overPx * ease((local - pause) / travel);
    if (local < half + pause) return overPx;
    return overPx * (1 - ease((local - half - pause) / travel));
  }

  /* Tek yönlü gezinti (zamanlanmamış söz satırı): başta kısa bekleme, sonra
     sabit hızla sona, sonda BEKLER. Başa dönmez; satır değişince yeniden başlar.
     Ping-pong söz satırında sonu görünür olur olmaz başa dönüyordu, okunmuyordu. */
  function overflowOnce(clock, overPx, fontPx, speed) {
    if (!(overPx > 0)) return 0;
    const rate = Math.max(0.15, speed || 1);
    const cruise = Math.max(1, fontPx) * 3;
    const travel = Math.max(0.85, overPx / cruise) / rate;
    const pause = 0.6 / rate;
    if (clock <= pause) return 0;
    const u = Math.min(1, (clock - pause) / travel);
    // Yalnız başta yumuşak kalkış; sonda ani durma yok (sona yavaşlayarak oturur)
    return overPx * u * u * (3 - 2 * u);
  }

  /* Söz satırının zamana bağlı kayması. `sungPx`: satırın söylenen kısmının
     genişliği (kelime zamanı varsa kelimeden, yoksa satır süresinin oranından).
     Söylenen yer görünür alanın %40'ına tutulur: okunacak kelimeler sağda görünür.
     Hız satırın süresinden ve genişliğinden çıkar; ses düzeyi hızı değiştirmez.
     Satır biterken kaydırma sonda kalır (başa dönmez). Dönen: 0..overPx. */
  function lyricScroll(overPx, viewPx, sungPx) {
    if (!(overPx > 0)) return 0;
    const lead = Math.max(0, viewPx) * 0.4;
    return clamp((Number(sungPx) || 0) - lead, 0, overPx);
  }

  /* Masaüstü süreçleri aynı Date.now() değerini görür. Tarayıcı ve OBS
     başka bir makinedeyse SVServerNow ofseti sunucu saatine çeker. */
  function wallNow() {
    const box = window.SVServerNow;
    const off = box && isFinite(box.offset) ? box.offset : 0;
    return Date.now() + off;
  }

  /* Çıpa yoksa ekranın kendi açılış saati. Çıpa varsa bütün pencereler
     aynı süreyi görür; oynat, duraklat ve durdur oradan gelir. */
  function manualLyricTime(frameT) {
    const run = window.SVLyricsRun;
    const clock = window.SVLyricsClock;
    if (run && run.anchor && clock && clock.resolve) return clock.resolve(run.anchor, wallNow());
    return frameT;
  }

  function colorsOf(cfg) {
    const c = (cfg.background && cfg.background.gradient && cfg.background.gradient.colors) || [];
    return c.length ? c : ['#ffffff', '#7c5cff'];
  }
  function paletteAt(cfg, pos) {
    const cols = colorsOf(cfg);
    const x = clamp(pos, 0, 0.9999) * (cols.length - 1);
    const i = Math.floor(x);
    const f = x - i;
    const a = window.SV.hexToRgb01(cols[i]);
    const b = window.SV.hexToRgb01(cols[Math.min(cols.length - 1, i + 1)]);
    return [
      ((a[0] + (b[0] - a[0]) * f) * 255) | 0,
      ((a[1] + (b[1] - a[1]) * f) * 255) | 0,
      ((a[2] + (b[2] - a[2]) * f) * 255) | 0,
    ];
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* Yalnız şablonun kendi yer tutucuları çevrilir; bayrak kalmış olsa da
     kullanıcının yazdığı başka bir metin ("Sahne", "Logo") olduğu gibi
     çizilir. */
  const PLACEHOLDERS = ['SANATÇI ADI', 'PARÇA ADI'];

  class TextMode {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.doc = null;
      this.docSrc = '';
      this.t0 = 0;
      this.lastLine = -1;
      this.lastNow = '';
      this.lineAge = 0;
      this.marquee = 0;
      this.scrollT = 0;
      this.scrollKey = '';
    }
    resize() {}

    _ensureLyrics(t) {
      /* Anahtar metnin kendisi. Her 17. harfe bakan özet, aynı uzunlukta
         tek rakamlık bir zaman düzeltmesini çoğu kez kaçırıyordu ve ekran
         eski zamanlamayla çiziyordu (#695). Ayar değişmedikçe dize aynı
         başvurudur; karşılaştırma ucuzdur. */
      const src = t.lyricsSource || '';
      if (src === this.docSrc) return;
      this.docSrc = src;
      this.doc = src && window.SVLyrics ? window.SVLyrics.parse(src) : null;
    }

    draw(audio, cfg, t, dt) {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const step = Math.min(0.05, dt || 0.016);
      ctx.clearRect(0, 0, W, H);
      // Yerleşim kutusu (#534): çizilmeyen karede yok
      this.layoutBounds = null;
      const T = cfg.text || {};
      const isStandaloneText = cfg.visualizer && cfg.visualizer.type === 'text';
      if (!isStandaloneText && T.enabled === false) return;

      const minDim = Math.min(W, H);
      const size = Math.max(8, (T.size == null ? 0.09 : T.size) * minDim);
      const weight = T.weight || 700;
      const family = T.font || 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      ctx.font = weight + ' ' + size.toFixed(1) + 'px ' + family;
      // Genişlik (#1176, değişken yazı tipinin wdth ekseni); her karede yazılır, eski kayıtta normal
      if (typeof ctx.fontStretch === 'string') {
        const M = typeof window !== 'undefined' ? window.SVFontMeta : null;
        const want = M && M.stretchWord ? M.stretchWord(T.stretch) : 'normal';
        if (ctx.fontStretch !== want) ctx.fontStretch = want;
      }
      ctx.textBaseline = 'middle';
      ctx.textAlign = T.align || 'center';

      const sens = (cfg.visualizer && cfg.visualizer.sensitivity) || 1;
      const level = clamp(audio.level * sens, 0, 1.4);
      const bass = clamp(audio.bass * sens, 0, 1.4);

      let content = '';
      let progress = 0;
      let wordIndex = -1;
      let wordProgress = 0;
      let words = null;
      let timed = false; // söz satırının zamanı biliniyor (LRC/SRT)

      const src = T.source || 'static';
      /* Söz katmanında sürekli kayan bant (marquee) kullanılmaz: bant satırın
         ortasında başa sarıyor, söz kaçıyordu. Taşan söz satırı zamana bağlı kayar. */
      const marquee = !!T.marquee && src !== 'lyrics';
      if (src === 'lyrics') {
        /* Takip kapalıysa ya da Windows değilse use yoktur: söz, elle
           yüklenen dosyayla kalır. Saat, ekran açılınca başlar; panelden
           gelen çıpa varsa bütün ekranlar onu paylaşır. */
        const sync = window.SVLyricsSync;
        /* İzleme yalnız Windows oturumunda açılır. Dışa aktarma da aynı
           kuralı kullanır: macOS ve Linux yüklenen söz dosyasında kalır. */
        const use = (sync && sync.playback) ? sync.playback({
          // Sistem medya oturumu: Windows'ta SMTC, Android'de medya oturumları (bildirim erişimi)
          // Web sürümü: içe aktarılan dosyanın etiketi (SV_CAPS.nowPlayingFeed, yalnız web-host.js kuruyor)
          windows: !!(window.SV_PLATFORM && (window.SV_PLATFORM.isWindows || window.SV_PLATFORM.isAndroid)) || !!(window.SV_CAPS && window.SV_CAPS.nowPlayingFeed === true),
          follow: T.lyricsFollow === true,
          match: T.lyricsMatch || 'exact',
          library: (window.SVLyricsLib && window.SVLyricsLib.items) || [],
          live: (window.SVNowLive && window.SVNowLive.state) || null,
          manualText: T.lyricsSource || '',
          nowMs: wallNow(),
        }) : null;
        if (use && use.line) {
          content = use.text || '';
          if (content !== this.lyricKey) { this.lyricKey = content; this.lineAge = 0; }
          else this.lineAge += step;
        } else if (use && use.source === 'none') {
          content = '';
        } else {
          /* Elle dosya yoksa dışa aktarmanın otomatik bulduğu söz (#937).
             Elle yüklenen dosya her zaman önce gelir. */
          const auto = window.SVLyricsAuto && window.SVLyricsAuto.text ? window.SVLyricsAuto.text : '';
          const body = use ? (use.text || '') : (T.lyricsSource || auto);
          const clock = (use && use.time != null) ? use.time : manualLyricTime(t);
          this._ensureLyrics({ lyricsSource: body });
          if (this.doc && window.SVLyrics) {
            const hit = window.SVLyrics.at(this.doc, clock, T.offset || 0);
            if (hit.index >= 0) {
              content = hit.line.text;
              progress = hit.progress;
              timed = true;
              wordIndex = hit.wordIndex;
              wordProgress = hit.wordProgress || 0;
              words = hit.line.words && hit.line.words.length ? hit.line.words : null;
            }
            if (hit.index !== this.lastLine) { this.lastLine = hit.index; this.lineAge = 0; }
            else this.lineAge += step;
          }
        }
      } else if (src === 'now') {
        /* Sistemden okunan parça varsa o kazanır; yoksa elle yazılana düşer.
           Böylece hiçbir oynatıcı açık değilken alan boş kalmıyor. */
        const live = (T.nowSource || 'system') === 'system'
          && window.SVNowLive && window.SVNowLive.state && window.SVNowLive.state.has
          ? window.SVNowLive.state : null;
        const n = live || T.nowPlaying || {};
        const field = T.field || 'both';
        /* Şablon yer tutucusu arayüz dilinde ("SANATÇI ADI" / "ARTIST
           NAME"). Eskiden İngilizce yazılıydı, Türkçe arayüzde de çıkışa
           öyle basılıyordu. Kullanıcının yazdığı metne dokunulmaz. */
        const I = window.SVI18n;
        const fallback = T.placeholder && PLACEHOLDERS.indexOf(T.content) >= 0 && I && typeof I.t === 'function'
          ? I.t(T.content) : (T.content || '');
        if (field === 'title') content = n.title || fallback;
        else if (field === 'artist') content = n.artist || fallback;
        else content = [n.title, n.artist].filter(Boolean).join(' — ') || fallback;
        /* Parça değişince giriş canlandırması yeniden oynasın; sabit yazı
           gibi durmasın. Söz satırlarındaki mantığın aynısı. */
        const key = (n.title || '') + ' ' + (n.artist || '');
        if (key !== this.lastNow) { this.lastNow = key; this.lineAge = 0; }
        else this.lineAge += step;
      } else {
        content = T.content || '';
        this.lineAge += step;
      }
      if (!content) return;

      const defX = T.align === 'left' ? 0.06 : T.align === 'right' ? 0.94 : 0.5;
      const cx = W * (T.x == null ? defX : T.x);
      const cy = H * (T.y == null ? 0.5 : T.y);

      // Giriş canlandırması
      const anim = T.animation || 'fade';
      const dur = Math.max(0.05, T.animDuration == null ? 0.45 : T.animDuration);
      const k = clamp(this.lineAge / dur, 0, 1);
      const ease = k * k * (3 - 2 * k);

      ctx.save();
      let alpha = 1;
      let ox = 0;
      let oy = 0;
      let scale = 1;
      if (anim === 'fade') alpha = ease;
      else if (anim === 'slideUp') { alpha = ease; oy = (1 - ease) * size * 0.8; }
      else if (anim === 'slideLeft') { alpha = ease; ox = (1 - ease) * size * 1.5; }
      else if (anim === 'scale') { alpha = ease; scale = 0.7 + ease * 0.3; }
      else if (anim === 'none') alpha = 1;

      // Sese tepki: nabız ve titreşim
      const pulse = 1 + bass * (T.audioScale == null ? 0.12 : T.audioScale);
      const jitter = level * (T.audioJitter || 0) * size * 0.15;

      ctx.globalAlpha = clamp(alpha * (T.opacity == null ? 1 : T.opacity), 0, 1);
      ctx.translate(cx + ox, cy + oy);
      ctx.scale(scale * pulse, scale * pulse);

      const drawOne = (text, x, y, fill) => {
        if (T.shadow > 0) {
          ctx.shadowColor = 'rgba(0,0,0,0.75)';
          ctx.shadowBlur = T.shadow * size * 0.3;
          ctx.shadowOffsetY = T.shadow * size * 0.05;
        }
        if (T.outline > 0) {
          ctx.lineWidth = T.outline * size * 0.06;
          ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.lineJoin = 'round';
          ctx.strokeText(text, x, y);
        }
        ctx.fillStyle = fill;
        ctx.fillText(text, x, y);
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      };

      /* Katmanın kendi kipi önce gelir. Sahne görselleştiricisi yedektir;
         eski katmanlarda yalnız useCustomColor duruyorsa sabit renk odur. */
      const colorMode = T.colorMode
        || (T.useCustomColor ? 'custom' : null)
        || (cfg.visualizer && cfg.visualizer.colorMode)
        || 'theme';
      let baseColor, hiColor;
      if (colorMode === 'custom') {
        baseColor = window.SV.hexToRgb01(T.color || '#ffffff').map((v) => (v * 255) | 0);
        hiColor = window.SV.hexToRgb01(T.colorHighlight || '#ffd23f').map((v) => (v * 255) | 0);
      } else if (colorMode === 'rainbow') {
        const hsl = (pos) => {
          const h = ((t * 40 + pos * 300) % 360 + 360) % 360;
          const a = h / 60;
          const x = 1 - Math.abs(a % 2 - 1);
          let r = 0, g = 0, b = 0;
          if (a < 1) { r = 1; g = x; }
          else if (a < 2) { r = x; g = 1; }
          else if (a < 3) { g = 1; b = x; }
          else if (a < 4) { g = x; b = 1; }
          else if (a < 5) { r = x; b = 1; }
          else { r = 1; b = x; }
          return [(r * 255) | 0, (g * 255) | 0, (b * 255) | 0];
        };
        baseColor = hsl(0.85);
        hiColor = hsl(0.35);
      } else {
        baseColor = paletteAt(cfg, 0.85);
        hiColor = paletteAt(cfg, 0.35);
      }

      /* Kutu hizaya göre kurulur, sonra tuvalin içine kırpılır. Yazı bu
         görünür aralıktan uzunsa (ya da olduğu yerde ekrandan taşıyorsa)
         ileri geri kayar. Ölçü dönüşümden bağımsızdır; nabız ölçeği ekran
         genişliğine ayrıca katılır. Kayan yazı açıksa o döngü kullanılır. */
      const align = T.align || 'center';
      const anchorX = cx + ox;
      const fitScale = Math.max(0.05, scale * pulse);
      const limitPx = Math.min(W * clamp(T.maxWidth == null ? 0.9 : T.maxWidth, 0.15, 1), W);
      const rawLeft = align === 'left' ? anchorX : align === 'right' ? anchorX - limitPx : anchorX - limitPx / 2;
      const slotLeftPx = clamp(rawLeft, 0, W);
      const slotRightPx = clamp(rawLeft + limitPx, 0, W);
      const slotPx = Math.max(0, slotRightPx - slotLeftPx);
      const scrollOn = (T.scrollOverflow !== false || (src === 'lyrics' && !!T.marquee)) && !marquee;
      const scrollSpeed = clamp(T.scrollSpeed == null ? 1 : T.scrollSpeed, 0.15, 4);
      if (content !== this.scrollKey) {
        this.scrollKey = content;
        this.scrollT = 0;
      }
      if (scrollOn) this.scrollT += step;

      /* Yerleşim, ölçülen genişliğe göre. Sığan yazı null döner ve eski
         hizasında kalır. Taşan yazı kutuya kırpılır; kaydırma açıksa x
         ileri geri gider. Karaoke ve satır silme aynı x'i kullanır, böylece
         vurgu rengi kaydırma açıkken de söylenen kelimenin üstünde kalır. */
      /* Kayma konumu nabızsız ölçekle hesaplanır, sonra o anki ölçeğe oranla
         uygulanır: bas vuruşu yazıyı büyütse de kayma hızı ve konumu zıplamaz.
         Eskiden taşma payı her karede nabızla değişiyor, hız sesle oynuyordu. */
      const layoutScale = Math.max(0.05, scale);
      const placeInSlot = (textWidth, sungX) => {
        const textPx = textWidth * fitScale;
        const naturalLeft = align === 'left' ? anchorX : align === 'right' ? anchorX - textPx : anchorX - textPx / 2;
        const hangs = naturalLeft < -0.5 || naturalLeft + textPx > W + 0.5;
        const tooWide = textPx > slotPx + 1;
        if (!hangs && !tooWide) return null;
        const overUser = Math.max(0, (textPx - slotPx) / fitScale);
        const userLeft = (slotLeftPx - anchorX) / fitScale;
        const userW = slotPx / fitScale;
        let x = userLeft;
        if (overUser > 1 && scrollOn) {
          const viewStable = slotPx / layoutScale;
          const overStable = Math.max(1, textWidth - viewStable);
          let frac;
          if (src === 'lyrics' && timed) {
            const sung = sungX != null ? sungX : progress * textWidth;
            frac = lyricScroll(overStable, viewStable, sung) / overStable;
          } else if (src === 'lyrics') {
            frac = overflowOnce(this.scrollT, overStable * layoutScale, size * layoutScale, scrollSpeed) / (overStable * layoutScale);
          } else {
            frac = overflowAlong(this.scrollT, overStable * layoutScale, size * layoutScale, scrollSpeed) / (overStable * layoutScale);
          }
          x = userLeft - clamp(frac, 0, 1) * overUser;
        } else if (align === 'right') {
          x = userLeft + userW - textWidth;
        } else if (align === 'center') {
          x = userLeft + (userW - textWidth) / 2;
        }
        return { userLeft, userW, x };
      };

      const clipSlot = (slot, paint) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(slot.userLeft, -size * 1.2, slot.userW, size * 2.4);
        ctx.clip();
        const prevAlign = ctx.textAlign;
        ctx.textAlign = 'left';
        paint(slot.x);
        ctx.textAlign = prevAlign;
        ctx.restore();
      };

      const drawScrolled = (text, fill) => {
        const slot = placeInSlot(ctx.measureText(text).width);
        if (!slot) return false;
        clipSlot(slot, (x) => drawOne(text, x, 0, fill));
        return true;
      };

      const lines = String(content).split(/\r?\n/);
      const single = lines.length === 1;
      /* Üst hiza kutunun tepesini çapaya koyar; orta, eski gibi kutunun
         ortasını. Böylece söz satırı ekranın tepesine de oturur. */
      const vAlign = T.vAlign || 'middle';
      const blockH = Math.max(1, lines.length) * size * 1.2;
      const yBias = vAlign === 'top' ? blockH / 2 : vAlign === 'bottom' ? -blockH / 2 : 0;
      /* Yerleşim kutusu (#534): giriş canlandırması ve nabız OLMADAN, yani
         yazının durduğu yer. Taşan yazı görünür aralığa kırpılıyor, kutu da. */
      if (!marquee) {
        let tw = 0;
        lines.forEach((ln) => { tw = Math.max(tw, ctx.measureText(ln).width); });
        const lim = Math.min(W * clamp(T.maxWidth == null ? 0.9 : T.maxWidth, 0.15, 1), W);
        const rl = align === 'left' ? cx : align === 'right' ? cx - lim : cx - lim / 2;
        const sl = clamp(rl, 0, W);
        const sr = clamp(rl + lim, 0, W);
        let left = align === 'left' ? cx : align === 'right' ? cx - tw : cx - tw / 2;
        let right = left + tw;
        if (tw > sr - sl + 1 || left < -0.5 || right > W + 0.5) { left = Math.max(left, sl); right = Math.min(right, sr); }
        const top = cy + yBias - blockH / 2;
        this.layoutBounds = right > left && W > 0 && H > 0
          ? { x: left / W, y: top / H, w: (right - left) / W, h: blockH / H } : null;
      }
      if (yBias) ctx.translate(0, yBias);

      const paintLines = (fill) => {
        const gapY = size * 1.2;
        const y0 = -((lines.length - 1) * gapY) / 2;
        lines.forEach((line, i) => {
          ctx.save();
          ctx.translate(0, y0 + i * gapY);
          if (!drawScrolled(line, fill)) drawOne(line, 0, 0, fill);
          ctx.restore();
        });
      };

      // Yol üstünde yazı (#415): tek satır harf harf yolun üstüne; kayan yazı açıksa o önce gelir
      const pathKind = !marquee && TEXT_PATHS.indexOf(T.textPath) >= 0 ? T.textPath : '';
      const curveKey = pathKind === 'curve' ? String(T.pathCurve || 'lemniscate') : '';
      if (pathKind) {
        const flat = String(content).replace(/\s*\r?\n\s*/g, ' ');
        const chars = Array.from(flat);
        const widths = chars.map((c) => ctx.measureText(c).width);
        const spin = clamp(T.pathSpeed == null ? 0 : Number(T.pathSpeed) || 0, -2, 2);
        this.pathPhase = (this.pathPhase || 0) + step * spin;
        const pts = pathLayout(pathKind, widths, { size, bend: T.pathBend, phase: this.pathPhase, curve: curveKey, spread: T.pathSize, box: minDim });
        const prevAlign = ctx.textAlign;
        ctx.textAlign = 'center';
        if (pts) {
          for (let i = 0; i < chars.length; i++) {
            if (!chars[i].trim()) continue;
            ctx.save();
            ctx.translate(pts[i].x, pts[i].y);
            ctx.rotate(pts[i].a);
            drawOne(chars[i], 0, 0, rgba(baseColor, 1));
            ctx.restore();
          }
          // Yerleşim kutusu: harf merkezlerinin kapsadığı alan, yazı boyu kadar payla
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
          const pad = size * 0.7;
          this.layoutBounds = W > 0 && H > 0 ? { x: (cx + x0 - pad) / W, y: (cy + yBias + y0 - pad) / H, w: (x1 - x0 + pad * 2) / W, h: (y1 - y0 + pad * 2) / H } : null;
        }
        ctx.textAlign = prevAlign;
      } else if (marquee) {
        /* Kayan bant: ekran pikseliyle zamana bağlı akar (kare hızından ve bas
           nabzından bağımsız). Döngü = yazı + boşluk; kopyalar ekranı boşluksuz
           doldurur, kısa yazıda da delik ve sıçrama olmaz. Sayaç döngüyle sarılır,
           uzun gösteride kayan nokta birikmez. */
        const pxPerSec = (T.marqueeSpeed == null ? 0.12 : Number(T.marqueeSpeed) || 0) * W;
        const textW = ctx.measureText(content).width;
        const gap = Math.max(size * 2, textW * 0.15);
        const cycle = Math.max(1, (textW + gap) * layoutScale);
        this.marquee = ((this.marquee + step * pxPerSec) % cycle + cycle) % cycle;
        const prevAlign = ctx.textAlign;
        ctx.textAlign = 'left';
        // Ekran x'i → yazının yerel birimi (çapa ve o anki ölçek)
        const toUser = (X) => (X - anchorX) / fitScale;
        for (let X = -this.marquee; X < W; X += cycle) drawOne(content, toUser(X), 0, rgba(baseColor, 1));
        ctx.textAlign = prevAlign;
      } else if (single && words && T.karaoke !== false) {
        /* Karaoke: satır tek parça çizilmez. Söylenen kelimeler vurgu
           renginde, gelecek kelimeler sönük. Tek fillText iki renk veremez.
           Satır kutuya sığmıyorsa kelimeler birlikte kırpılıp kayar. */
        /* Uzatılan hece (#938): ses analizi yok — süre LRC damgalarından.
           Eşik aşılınca son sesli harf çoğalır (love → loooove). Kapalıyken
           veya kısa kelimelerde metin eskisiyle aynı. */
        const holdOn = T.karaokeHold === true;
        const holdMin = T.karaokeHoldMin == null ? 0.6 : T.karaokeHoldMin;
        const holdAmt = T.karaokeHoldAmount == null ? 0.25 : T.karaokeHoldAmount;
        const stretchFn = window.SVLyrics && window.SVLyrics.stretchHeldVowel;
        const parts = words.map((w, i) => {
          const raw = w.text;
          if (!holdOn || i !== wordIndex || !stretchFn) return raw;
          const dur = Math.max(0, (w.end != null && w.end > w.t ? w.end : w.t) - w.t);
          return stretchFn(raw, dur, wordProgress, { minDuration: holdMin, amount: holdAmt });
        });
        const widths = parts.map((p) => ctx.measureText(p).width);
        const total = widths.reduce((s, w) => s + w, 0);
        /* Dolum: 'word' (eski: kelime bir anda yanar) ya da 'progressive'
           (etkin kelime süresi boyunca soldan sağa dolar). Varsayılan akan. */
        const progressive = T.karaokeFill !== 'word';
        const paintWords = (origin) => {
          let x = origin;
          for (let i = 0; i < parts.length; i++) {
            const sung = i <= wordIndex;
            const dy = jitter * Math.sin(i * 1.7 + t * 9);
            /* Tutulan notada hafif nabız — harf tekrarı asıl ipucu. */
            let pulse = 1;
            if (holdOn && i === wordIndex && words[i]) {
              const dur = Math.max(0, (words[i].end != null && words[i].end > words[i].t ? words[i].end : words[i].t) - words[i].t);
              if (dur >= holdMin) pulse = 1 + 0.04 * Math.sin(t * 8 + wordProgress * Math.PI);
            }
            const paint = (fill) => {
              if (pulse === 1) { drawOne(parts[i], x, dy, fill); return; }
              ctx.save();
              ctx.translate(x + widths[i] / 2, dy);
              ctx.scale(pulse, pulse);
              drawOne(parts[i], -widths[i] / 2, 0, fill);
              ctx.restore();
            };
            if (progressive && i === wordIndex && wordProgress < 1) {
              paint(rgba(baseColor, 0.45));
              ctx.save();
              ctx.beginPath();
              ctx.rect(x, -size * 2, widths[i] * wordProgress, size * 4);
              ctx.clip();
              paint(rgba(hiColor, 1));
              ctx.restore();
            } else {
              paint(rgba(sung ? hiColor : baseColor, sung ? 1 : 0.45));
            }
            x += widths[i];
          }
        };
        // Söylenen yerin genişliği: bitmiş kelimeler + etkin kelimenin dolan kısmı
        let sungX = 0;
        for (let i = 0; i < parts.length && i < wordIndex; i++) sungX += widths[i];
        if (wordIndex >= 0 && wordIndex < parts.length) sungX += widths[wordIndex] * clamp(wordProgress, 0, 1);
        const slot = placeInSlot(total, sungX);
        if (slot) clipSlot(slot, paintWords);
        else {
          const origin = ctx.textAlign === 'center' ? -total / 2
            : ctx.textAlign === 'right' ? -total : 0;
          const prevAlign = ctx.textAlign;
          ctx.textAlign = 'left';
          paintWords(origin);
          ctx.textAlign = prevAlign;
        }
      } else if (single && T.perCharacter) {
        // Harf harf: her harf spektrumun bir bandına tepki verir
        const chars = Array.from(content);
        const widths = chars.map((c) => ctx.measureText(c).width);
        const total = widths.reduce((s, w) => s + w, 0);
        let x = ctx.textAlign === 'center' ? -total / 2
          : ctx.textAlign === 'right' ? -total : 0;
        const prevAlign = ctx.textAlign;
        ctx.textAlign = 'left';
        const bars = audio.getBars(Math.max(1, chars.length), 60, 12000);
        for (let i = 0; i < chars.length; i++) {
          const e = clamp(bars[i] * sens, 0, 1);
          const dy = -e * size * (T.audioLift == null ? 0.25 : T.audioLift);
          drawOne(chars[i], x, dy, rgba(paletteAt(cfg, i / chars.length), 0.55 + e * 0.45));
          x += widths[i];
        }
        ctx.textAlign = prevAlign;
      } else if (single && src === 'lyrics' && T.karaoke !== false && progress > 0) {
        /* Kelime zamanı yoksa satırın söylenen oranı vurgu rengiyle silinir.
           Taşan satırda silme, kayan kutunun içinde kalır. */
        const wdt = ctx.measureText(content).width;
        const slot = placeInSlot(wdt);
        const paintWipe = (left, at) => {
          drawOne(content, at, 0, rgba(baseColor, 0.45));
          ctx.save();
          ctx.beginPath();
          ctx.rect(left, -size, wdt * progress, size * 2);
          ctx.clip();
          drawOne(content, at, 0, rgba(hiColor, 1));
          ctx.restore();
        };
        if (slot) clipSlot(slot, (x) => paintWipe(x, x));
        else {
          const left = ctx.textAlign === 'center' ? -wdt / 2 : ctx.textAlign === 'right' ? -wdt : 0;
          paintWipe(left, 0);
        }
      } else {
        paintLines(rgba(baseColor, 1));
      }
      ctx.restore();
    }

    /* Geri sarma yığını baştan kurar. Giriş yaşı çizelge saati değil: yeni örnek
       saydam başlardı ve parça adı, hâlâ görünmesi gereken yerde kaybolurdu. */
    rewindState() {
      return {
        lineAge: this.lineAge, lastNow: this.lastNow, lastLine: this.lastLine, lyricKey: this.lyricKey,
        scrollT: this.scrollT, scrollKey: this.scrollKey, marquee: this.marquee, t0: this.t0,
        doc: this.doc, docSrc: this.docSrc,
      };
    }
    resumeAfterRewind(s) {
      if (!s) return;
      this.lineAge = s.lineAge || 0;
      this.lastNow = s.lastNow || '';
      this.lastLine = s.lastLine == null ? -1 : s.lastLine;
      this.lyricKey = s.lyricKey || '';
      this.scrollT = s.scrollT || 0;
      this.scrollKey = s.scrollKey || '';
      this.marquee = s.marquee || 0;
      this.t0 = s.t0 || 0;
      this.doc = s.doc || null;
      this.docSrc = s.docSrc || '';
    }
    dispose() { this.doc = null; }
  }

  /* YOL ÜSTÜNDE YAZI (#415). Harflerin genişliklerinden (yazının yerel biriminde) her harfin
     merkezini ve dönüş açısını veren saf işlev; çizim ve sınama aynı formülü kullanıyor.
     kind: 'arc' (yay, bend 0..1 yayın açıklığı: 1 yarım daire), 'circle' (yazı bir çemberin
     tepesinden saat yönünde dolanıyor; spin zamanla döndürür), 'wave' (dalga: bend genlik,
     spin dalgayı kaydırır). Başka değer: null (düz yazı, eski yol). */
  const TEXT_PATHS = ['arc', 'circle', 'wave', 'curve'];

  /* FORMÜL EĞRİSİ (#415): kitaplıktaki düzlem eğrisinin yay uzunluğuna göre çizelgesi.
     Uzunluk 1'e ölçekli, merkez kutunun ortası, y aşağı. Kapalı eğri ekranda saat yönünde
     dolanır ve en üst noktadan başlar; açık eğri başından. Anahtar başına bir kez hesaplanır. */
  const curveCache = new Map();
  function curveTable(key) {
    if (curveCache.has(key)) return curveCache.get(key);
    const F = window.SVFormulas;
    const def = F && F.get('curve2d', key);
    let out = null;
    if (def) {
      const p = F.defaults(def);
      const N = 720;
      let pts = [];
      for (let i = 0; i <= N; i++) {
        const v = def.f(i / N, p);
        if (Number.isFinite(v[0]) && Number.isFinite(v[1])) pts.push([v[0], -v[1]]);
      }
      let len = 0;
      const total = (q) => { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return L; };
      if (pts.length > 8) len = total(pts);
      if (len > 1e-6) {
        const first = pts[0], last = pts[pts.length - 1];
        const closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < len * 0.01;
        if (closed) {
          let area = 0;
          for (let i = 1; i < pts.length; i++) area += pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1];
          if (area < 0) pts.reverse();
          pts.pop();
          let top = 0;
          for (let i = 1; i < pts.length; i++) if (pts[i][1] < pts[top][1]) top = i;
          pts = pts.slice(top).concat(pts.slice(0, top + 1));
        } else if (last[0] < first[0]) pts.reverse();
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const q of pts) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
        len = total(pts);
        const s = new Float64Array(pts.length);
        pts = pts.map((q) => [(q[0] - (x0 + x1) / 2) / len, (q[1] - (y0 + y1) / 2) / len]);
        for (let i = 1; i < pts.length; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        out = { pts, s, closed, span: Math.max(x1 - x0, y1 - y0) / len };
      }
    }
    curveCache.set(key, out);
    return out;
  }
  // Uzunluğun d oranındaki nokta
  function curveAt(t, d) {
    let a = 0, b = t.s.length - 1;
    const want = (d - Math.floor(d)) * t.s[b];
    while (b - a > 1) { const m = (a + b) >> 1; if (t.s[m] <= want) a = m; else b = m; }
    const f = (want - t.s[a]) / Math.max(1e-12, t.s[b] - t.s[a]);
    return [t.pts[a][0] + (t.pts[b][0] - t.pts[a][0]) * f, t.pts[a][1] + (t.pts[b][1] - t.pts[a][1]) * f];
  }
  function pathLayout(kind, widths, o) {
    if (TEXT_PATHS.indexOf(kind) < 0 || !widths || !widths.length) return null;
    const opt = o || {};
    const size = Math.max(1, Number(opt.size) || 16);
    const bend = clamp(opt.bend == null ? 0.5 : Number(opt.bend), 0.05, 1);
    const phase = Number(opt.phase) || 0;
    const L = widths.reduce((s, w) => s + Math.max(0, w), 0);
    const table = kind === 'curve' ? curveTable(opt.curve) : null;
    if (kind === 'curve' && !table) return null;
    // Eğrinin geniş kenarı kutunun (kısa kenar) `spread` oranı; yazı sığmıyorsa eğri uzar
    const spread = clamp(opt.spread == null ? 0.75 : Number(opt.spread) || 0, 0.05, 2);
    const curveLen = table ? Math.max(size * 4, L * 1.04, (Number(opt.box) || 0) * spread / Math.max(1e-3, table.span)) : 0;
    const out = [];
    let s = 0;
    for (const w0 of widths) {
      const w = Math.max(0, w0);
      const mid = s + w / 2;
      s += w;
      if (table) {
        const at = (table.closed ? 0 : 0.5) + (mid - L / 2) / curveLen + phase / (2 * Math.PI);
        const [x, y] = curveAt(table, at);
        // Eğim harfin eni boyunca: köşelerde harf savrulmaz
        const h = Math.max(w, size * 0.5) / 2 / curveLen;
        const lo = table.closed ? at - h : Math.max(Math.floor(at), at - h);
        const hi = table.closed ? at + h : Math.min(Math.floor(at) + 1 - 1e-9, at + h);
        const p0 = curveAt(table, lo), p1 = curveAt(table, hi);
        out.push({ x: x * curveLen, y: y * curveLen, a: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) });
      } else if (kind === 'arc') {
        // Yay: toplam açı bend·π; merkez yazının altında, yazı gökkuşağı gibi kavisli
        const R = Math.max(size, L / (bend * Math.PI));
        const th = (mid - L / 2) / R;
        out.push({ x: R * Math.sin(th), y: R * (1 - Math.cos(th)), a: th });
      } else if (kind === 'circle') {
        // Çember: çevre en az yazının boyu; harfler dışa bakıyor, tepeden başlıyor
        const R = Math.max(size * 1.5, L / (2 * Math.PI * 0.92));
        const th = -Math.PI / 2 + (mid - L / 2) / R + phase;
        out.push({ x: R * Math.cos(th), y: R * Math.sin(th), a: th + Math.PI / 2 });
      } else {
        // Dalga: 1,5 dalga boyu; eğim harfin açısı
        const A = size * 1.2 * bend;
        const k = (2 * Math.PI * 1.5) / Math.max(1, L);
        const x = mid - L / 2;
        out.push({ x, y: A * Math.sin(k * x + phase), a: Math.atan(A * k * Math.cos(k * x + phase)) });
      }
    }
    return out;
  }
  TextMode.pathLayout = pathLayout;
  TextMode.lyricScroll = lyricScroll;
  TextMode.overflowOnce = overflowOnce;
  TextMode.PATHS = TEXT_PATHS;

  window.SVModes = window.SVModes || {};
  window.SVModes.text = TextMode;
})();
