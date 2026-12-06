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
  class Renderer {
    constructor(env) {
      this.env = env || {
        canvas: () => document.createElement('canvas'),
        stack: () => new window.SVLayers.LayerStack(null),
        compositor: () => new window.SVTransition.Compositor(),
      };
      this.children = new Map();
      this.compositor = this.env.compositor();
      this.from = this.env.canvas();
      this.to = this.env.canvas();
    }
    size(c, w, h) { if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; }
    prepare(plan) {
      /* Geri sarma (döngü başı, geriye sürükleme) yığınları baştan kurar: parçacık, zarf ve
         modülasyon durumu aynı zamanda aynı kareyi versin (dışa aktarımla aynı). Yalnız video
         oynatıcıları korunur: konumlarını zaten her karede çizelgeden alıyorlar. Eskiden onlar
         da kapatılıyordu; her döngüde video baştan yükleniyor, arada siyah kare görünüyordu. */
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
        for (const [id, c] of this.children) {
          if (c.stack._mediaPool && c.stack._mediaPool.size) { kept.set(id, c.stack._mediaPool); c.stack._mediaPool = null; }
        }
        this.dispose();
      }
      this.time = plan.time;
      const units = plan.units || [];
      const active = new Set(units.map((u) => u.id));
      for (const [id, c] of this.children) if (!active.has(id)) { c.stack.dispose(); this.children.delete(id); }
      for (const u of units) {
        let c = this.children.get(u.id);
        if (!c) {
          c = { stack: this.env.stack(), sig: null, modulator: typeof window !== 'undefined' && window.SVModulation ? new window.SVModulation.Modulator() : null };
          this.children.set(u.id, c);
          // Korunan oynatıcılar aynı klibin yeni yığınına: aynı kaynak anahtarıyla syncMedia yeniden açmaz
          if (kept && kept.has(u.id)) { c.stack._mediaPool = kept.get(u.id); kept.delete(u.id); }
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
      }
      // Artık etkin olmayan kliplerin korunan oynatıcıları kapanır
      if (kept) for (const pool of kept.values()) for (const m of pool.values()) { try { m.dispose(); } catch { /* zaten kapalı */ } }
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
        if (l.kind === 'logo' && typeof window !== 'undefined' && window.SVLayers.logoFileSrc) {
          const logo = l.settings && l.settings.logo || cfg && cfg.logo;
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
          s.postfx = new window.SVPostFX.PostFX(); s.postfx.setChain(chain);
        }
        if (s.postfx && s.postfx.hasWork()) {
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
    dispose() { for (const c of this.children.values()) c.stack.dispose(); this.children.clear(); }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { Renderer };
  if (typeof window !== 'undefined') window.SVTimelineRender = { Renderer };
})();
