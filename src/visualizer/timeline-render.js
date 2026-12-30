/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Her Timeline klibi ayrı bir sahne yüzeyidir. Sahne efektleri birleşmeden
   ÖNCE uygulanır; klip/parça opaklığı işlenmiş yüzeye bir kez uygulanır.
   Mevcut geçiş birleştiricisi (wipe/slide/zoom/maske/…) saf p ile sürülür.
   Canlı LayerStack.draw ve dışa aktarım composeTo AYNI yolu kullanır. */
(function () {
  function keepOnRewind(stack) {
    const out = { media: null, images: stack._imageCache || null, layers: new Map() };
    // Havuz yığından ayrılır: dispose oynatıcıları kapatmasın
    if (stack._mediaPool && stack._mediaPool.size) { out.media = stack._mediaPool; stack._mediaPool = null; }
    for (const e of stack.entries || []) {
      const mode = e.mode && e.mode.rewindState ? e.mode.rewindState() : null;
      if (mode || e.sprites) out.layers.set(e.layer.id, { mode, sprites: e.sprites || null });
    }
    return out;
  }
  class Renderer {
    constructor(env) {
      this.env = env || {
        canvas: () => document.createElement('canvas'),
        stack: () => new window.SVLayers.LayerStack(null),
        compositor: () => new window.SVTransition.Compositor(),
      };
      this.children = new Map();
      this.fxPool = []; // biten kliplerin efekt motorları (LayerStack._closeFx)
      this.compositor = this.env.compositor();
      this.from = this.env.canvas();
      this.to = this.env.canvas();
    }
    /* Yaklaşan kliplerin efekt programları (SVTimelineCompose.ahead). Klip başladığı karede
       derlenince kare yüzlerce ms duruyordu (telefon emülatöründe ölçüldü). */
    warm(next) {
      const types = new Set();
      const add = (list) => { for (const f of Array.isArray(list) ? list : []) if (f && f.enabled !== false) types.add(f.type); };
      for (const u of next.units) { add(u.cfg.postfx); for (const l of u.layers || []) add(l.postfx); }
      this.warming = types.size ? { types: [...types], overlap: next.overlap, at: 0 } : null;
    }
    warmStep(now) {
      const w = this.warming;
      if (!w || now < w.at) return;
      w.at = now + 150; // birer birer: GPU süreci arada kareleri de yetiştirsin
      const running = [];
      for (const c of this.children.values()) for (const fx of [c.stack.postfx, c.stack.layerFx]) if (fx && fx.warm) running.push(fx);
      if (!this.fxPool.length && (w.overlap || !running.length)) {
        if (typeof window === 'undefined' || !window.SVPostFX) { this.warming = null; return; }
        this.fxPool.push(new window.SVPostFX.PostFX());
        return;
      }
      const targets = this.fxPool.length ? this.fxPool : running;
      if (!targets.map((fx) => fx.warm(w.types)).some(Boolean)) this.warming = null;
    }
    size(c, w, h) { if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; }
    prepare(plan) {
      /* Geri sarma (döngü başı, geriye sürükleme) yığınları baştan kurar: parçacık, zarf ve
         modülasyon durumu aynı zamanda aynı kareyi versin (dışa aktarımla aynı). Zamana bağlı
         olmayanlar korunur (keepOnRewind): video oynatıcıları, yüklü resimler, çalan parça kartı
         ve yazının giriş yaşı. Eskiden onlar da gidiyordu; her döngüde video siyah kareyle baştan
         yükleniyor, geriye sürüklerken her karede yeniden kurulan resim, kart ve yazı görünmüyordu. */
      let kept = null;
      /* Duraklatınca çıpa, son çizilen kareden bir miktar geride gelir (ileti
         gecikir, pencere o arada ilerler). Bu küçük geri adım geri sarma
         değildir: yığını baştan kurmak ekranı bir an siyaha indiriyordu.
         Gerçek geri sarma ve döngü başı yığını kurmaya devam eder. */
      const back = this.time != null && plan.time != null ? this.time - plan.time : 0;
      const pauseSettle = this.wasPlaying === true && plan.playing === false && back < 0.75;
      this.wasPlaying = plan.playing === true;
      if (back > 1e-6 && !pauseSettle) {
        kept = new Map();
        for (const [id, c] of this.children) kept.set(id, keepOnRewind(c.stack));
        this.closeChildren();
      }
      this.time = plan.time;
      const units = plan.units || [];
      const active = new Set(units.map((u) => u.id));
      for (const [id, c] of this.children) if (!active.has(id)) { c.stack.dispose(); this.children.delete(id); }
      for (const u of units) {
        let c = this.children.get(u.id), keep = null;
        if (!c) {
          c = { stack: this.env.stack(), sig: null, modulator: typeof window !== 'undefined' && window.SVModulation ? new window.SVModulation.Modulator() : null };
          this.children.set(u.id, c);
          c.stack.perf = this.perf; // süre ölçümü (#454)
          c.stack.fxPool = this.fxPool;
          if (c.modulator) { const own = c.stack; c.modulator.motionSource = () => (own.shaderVideo ? own.shaderVideo() : null); }
          // Korunan oynatıcılar aynı klibin yeni yığınına: aynı kaynak anahtarıyla syncMedia yeniden açmaz
          keep = kept && kept.get(u.id);
          if (keep) {
            if (keep.media) { c.stack._mediaPool = keep.media; keep.media = null; }
            if (keep.images) c.stack._imageCache = keep.images;
          }
        }
        const s = c.stack; c.unit = u;
        // Ana ayar değil yalnız sahne alanları: aygıt/kitaplık değişimi motoru yeniden kurmaz
        const keys = (typeof window !== 'undefined' && window.SVSchema && window.SVSchema.SCENE_KEYS) || Object.keys(u.cfg);
        const sig = JSON.stringify(keys.map((k) => u.cfg[k]));
        if (sig !== c.sig) {
          c.sig = sig;
          s.setConfig(u.cfg); s.setPostFX(u.cfg.postfx || []);
          if (s.syncMedia) s.syncMedia(u.cfg);
        }
        // Katman örnekleri setConfig'te kuruldu: durum aynı kimlikli katmana geri verilir
        if (keep) for (const e of s.entries || []) {
          const old = keep.layers.get(e.layer.id);
          if (!old) continue;
          if (old.sprites) e.sprites = old.sprites;
          if (old.mode && e.mode && e.mode.resumeAfterRewind) e.mode.resumeAfterRewind(old.mode);
        }
      }
      // Artık etkin olmayan kliplerin korunan oynatıcıları kapanır
      if (kept) for (const k of kept.values()) if (k.media) for (const m of k.media.values()) { try { m.dispose(); } catch { /* zaten kapalı */ } }
    }
    async readyAssets() {
      const waits = [];
      for (const c of this.children.values()) for (const e of c.stack.entries || []) {
        const l = e.layer, cfg = c.stack.prevCfg || c.stack.cfg;
        if (l.kind === 'sprites' && typeof window !== 'undefined' && window.SVSprites) {
          if (!e.sprites) e.sprites = new window.SVSprites();
          const images = l.settings && l.settings.images || cfg && cfg.images || {};
          e.sprites.setItems(images.enabled === false ? [] : images.items || []);
          waits.push(e.sprites.whenReady());
        }
        if ((l.kind === 'logo' || l.type === 'logoorb') && typeof window !== 'undefined' && window.SVLayers.logoFileSrc) {
          const logo = l.settings && l.settings.logo || l.kind === 'logo' && cfg && cfg.logo;
          const src = logo && window.SVLayers.logoFileSrc(logo);
          const img = src && c.stack._getImage(src);
          if (img && img.decode) waits.push(img.decode().catch(() => {}));
        }
      }
      let timer;
      try {
        return await Promise.race([Promise.all(waits).then(() => true), new Promise((resolve) => { timer = setTimeout(() => resolve(false), 5000); })]);
      } finally { clearTimeout(timer); }
    }
    async seekMedia(plan) {
      this.prepare(plan);
      const waits = [];
      for (const u of plan.units || []) {
        const s = this.children.get(u.id).stack;
        if (s._mediaPool) for (const m of s._mediaPool.values()) if (m.seekTo) waits.push(m.seekTo(u.localTime));
      }
      const assetsReady = await this.readyAssets();
      return assetsReady && (await Promise.all(waits)).every((r) => r !== false);
    }
    draw(ctx, plan, audio, t, dt, w, h, drawLogo) {
      const units = plan.units || [];
      this.prepare(plan);
      /* Kare farkıyla ilerleyen hareketler (parçacık, dönüş) taşıma hızını izler: 2×/4×'te
         video gibi hızlanır, geri oynatırken ileri gitmez. Dururken ilerler: çizelge durmuşken
         sahne canlı sesle çalınmaya devam ediyor. */
      const pr = plan.playing === true ? Number(plan.rate) || 1 : 1;
      if (pr < 0) dt = 1e-6; // sıfır değil: modlar 0'ı "bilinmiyor" sayıp 1/60 alıyor
      else if (pr !== 1) dt = Math.min(0.1, dt * pr);
      this.size(this.from, w, h); this.size(this.to, w, h);
      const fromCtx = this.from.getContext('2d');
      const toCtx = this.to.getContext('2d');
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      for (const u of units) {
        const c = this.children.get(u.id);
        const s = c.stack;
        const localT = plan.time == null ? t : plan.time;
        let childCfg = u.cfg;
        if (c.modulator) { c.modulator.update(childCfg, audio, localT, dt); childCfg = c.modulator.apply(childCfg, dt); }
        /* Video klibin saatine bağlı: çizelge oynarken kendi hızında oynar, dururken
           oynatma kafasının karesinde bekler. Hız = klip hızı × taşıma hızı (J/K/L 2×, 4×).
           Geri oynatmada (J) tarayıcı videoyu geriye oynatamaz: kare kare sarılır. */
        const trRate = Number(plan.rate) || 1;
        const vidPlaying = plan.playing === true && trRate > 0;
        // Geri oynatmada hız bilinsin: sarma, sarmanın bittiği ana göre önden hedeflenir
        // Klip hızı 0 olabilir (hız rampası #1174: video o karede durur); `|| 1` onu 1× yapıyordu
        const ur = Number(u.rate);
        const vidRate = (Number.isFinite(ur) && ur >= 0 ? ur : 1) * Math.abs(trRate) * (plan.playing === true && trRate < 0 ? -1 : 1);
        if (s._mediaPool) for (const m of s._mediaPool.values()) if (!m.offline && m.seekTimeline) m.seekTimeline(u.localTime, vidPlaying && u.hold !== true, vidRate);
        if (s.width !== w || s.height !== h) s.resize(w, h);
        s._ensureComp(); this.size(s.compCanvas, w, h);
        if (c.modulator && c.modulator.touches('postfx')) s.setPostFX(childCfg.postfx);
        /* Klibin açılış animasyonu klibin kendi zamanıyla (#537): duraklatınca son hâlinde kalır,
           geri sarınca yeniden oynar, dışa aktarımda aynı. Eskiden "ilk çizildiği an"dan sayılıyordu;
           duraklatmada yığın yeniden kurulunca donmuş saatte hep 0. saniyede kalıyor, gecikmeli
           açılışlı logo ve yazı çıkışta görünmüyordu (önizlemede görünüyordu). */
        s._revealClock = u.localTime;
        s.drawTo(s.compCtx, audio, childCfg, localT, dt, drawLogo);
        let image = s.compCanvas;
        if (s.postfx && s._lostNow && s._lostNow(s.postfx, '_fxRevivedAt')) {
          const chain = s.postfx.chain; s.postfx.dispose();
          s.postfx = s._newFx ? s._newFx() : new window.SVPostFX.PostFX(); s.postfx.setChain(chain);
        }
        if (s.postfx && s.postfx.hasWork() && (!s.postfx.settled || s.postfx.settled())) {
          s.postfx.resize(w, h); s.postfx.render(image, audio, localT, dt, true); image = s.postfx.canvas;
        }
        /* GEÇİŞ YOKSA DOĞRUDAN (#905). Eskiden her klip için alt bileşim `from`a, oradan `to`ya
           kopyalanıyor, klip `to`ya basılıyor, `to` yeniden ekrana kopyalanıyordu: geçiş olmayan
           klipte bile kare başına tam ekranın dört kopyası. Zemin siyah ve opak (yukarıda
           dolduruldu), klipler kaynak-üstü basılıyor: `to` alt bileşimin birebir kopyası olduğu
           için klibi doğrudan aynı saydamlıkla basmak bayt bayt aynı sonucu veriyor. */
        if (!u.transition) {
          ctx.globalAlpha = u.opacity; ctx.drawImage(image, 0, 0, w, h); ctx.globalAlpha = 1;
          continue;
        }
        // Geçiş: mevcut etkin alt bileşim -> üzerine yeni klip eklenmiş bileşim.
        // Süresi dolmuş klipten snapshot alınmaz; sarma sırası sonucu değiştirmez.
        fromCtx.clearRect(0, 0, w, h); fromCtx.drawImage(ctx.canvas, 0, 0, w, h);
        toCtx.clearRect(0, 0, w, h); toCtx.globalAlpha = 1; toCtx.drawImage(this.from, 0, 0, w, h);
        toCtx.globalAlpha = u.opacity; toCtx.drawImage(image, 0, 0, w, h); toCtx.globalAlpha = 1;
        // Çıkışta klipli bileşimden hâlâ etkin alt bileşime/siyaha dönülür.
        const tr = u.transition;
        this.compositor.compose(ctx, tr.out ? this.to : this.from, tr.out ? this.from : this.to, w, h, tr.type, tr.p, tr.params);
      }
      ctx.restore();
    }
    read(method, ...args) {
      for (const c of Array.from(this.children.values()).reverse()) {
        if (c.unit && c.unit.opacity <= 0) continue;
        if (typeof c.stack[method] !== 'function') continue;
        const value = method === 'palette' ? c.stack.palette(c.unit.cfg) : c.stack[method](...args);
        if (value != null && (!Array.isArray(value) || value.length)) return value;
      }
      return null;
    }
    layerReadouts() {
      const out = {};
      for (const c of this.children.values()) if (c.stack.milkdropLayers) Object.assign(out, c.stack.milkdropLayers() || {});
      return Object.keys(out).length ? out : null;
    }
    assetModes() { return Array.from(this.children.values()).flatMap((c) => c.stack._assetModes()); }
    closeChildren() { for (const c of this.children.values()) c.stack.dispose(); this.children.clear(); }
    dispose() {
      this.closeChildren();
      for (const fx of this.fxPool.splice(0)) { try { fx.dispose(); } catch { /* bağlam zaten gitti */ } }
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Renderer };
  if (typeof window !== 'undefined') window.SVTimelineRender = { Renderer };
})();
