/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* FLAŞ SINIRLAYICISININ EKRANA UYGULANIŞI (hesap: shared/flash-guard.js).

   Bütün canlı çıkışlar (ekranlar, yüzen pencere, OBS sayfası, Spout/Syphon ve ondan beslenen
   sanal kamera) bu sayfayı çizer. Örtü sayfanın en üstünde: efekt zinciri, sahne geçişi,
   haritalama, basılı tutulan efektler ve ana opaklık onun altında kalır.

   Çizimle AYNI karede ölçülür: WebGL tamponu yalnız çizildiği görevde okunabiliyor ve bir kare
   gecikme dördüncü flaşı ekrana kaçırırdı. Ama okumayı beklemek GPU'nun kareyi bitirmesini
   beklemektir (tümleşik ekran kartında 8-15 ms ölçüldü). Bu yüzden bütçe dolmaya yakın değilken
   (guard.tense) örnek beklemeden okunur ve bir iki kare sonra kendi damgasıyla sayılır; ikinci
   artıştan sonra aynı karede beklenir. Çizilmeyen karede (dondurma, sessizlikte duraklama)
   son örnek kullanılır. Kapalıyken hiçbir şey okunmaz, örtü sayfada yoktur. */
(function () {
  const G = window.SVFlashGuard;
  // 12x12 örnek/hücre. Daha küçüğü tarayıcıda işlemciye düşüyor ve kaynağın tamamını okutuyor
  const W = G.COLS * 12;
  const H = G.ROWS * 12;
  const OPS = { normal: 'source-over', 'plus-lighter': 'lighter' };

  function create(doc) {
    let guard = null;
    let veil = null;
    let vctx = null;
    let img = null;
    let ctx = null;
    let gl = null;
    let queue = [];
    let spare = [];
    let buf = null;
    let px = null;
    let m = null;
    let shown = false;
    let failed = '';
    const cost = { n: 0, ms: 0 };

    function open() {
      guard = G.create();
      const c = doc.createElement('canvas');
      c.width = W;
      c.height = H;
      ctx = c.getContext('2d', { willReadFrequently: false });
      openReader();
      veil = doc.createElement('canvas');
      veil.id = 'flashVeil';
      veil.width = G.COLS;
      veil.height = G.ROWS;
      vctx = veil.getContext('2d');
      img = vctx.createImageData(G.COLS, G.ROWS);
      veil.style.display = 'none';
      doc.body.appendChild(veil);
      shown = false;
      failed = '';
    }
    function close() {
      if (!guard) return;
      if (veil.parentNode) veil.parentNode.removeChild(veil);
      if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
      guard = veil = vctx = img = ctx = px = m = gl = buf = null;
      queue = [];
      spare = [];
    }

    /* Okuyucu: küçük kopya dokuya, oradan PBO'ya. WebGL2 yoksa ya da bağlam kaybolduysa
       getImageData ile her karede beklenir; yavaş ama doğru. */
    function openReader() {
      const g = doc.createElement('canvas').getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'default' });
      if (!g) return;
      const tex = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, tex);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
      g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, W, H);
      g.bindFramebuffer(g.FRAMEBUFFER, g.createFramebuffer());
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      buf = new Uint8Array(W * H * 4);
      gl = g;
    }
    const upload = () => gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
    function readNow() {
      if (gl && gl.isContextLost()) { gl = null; queue = []; spare = []; }
      if (!gl) { px = ctx.getImageData(0, 0, W, H).data; return; }
      upload();
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      px = buf;
    }
    function readLater(now, master) {
      upload();
      const p = spare.pop() || gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      queue.push({ p, now, master, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) });
      gl.flush();
    }
    // Biten okumaları sırayla say; all: gerginliğe geçerken bekleyenlerin hepsi
    function drain(all) {
      while (queue.length) {
        const q = queue[0];
        if (!all && gl.getSyncParameter(q.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return;
        queue.shift();
        gl.deleteSync(q.sync);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, q.p);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, buf);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        spare.push(q.p);
        px = buf;
        m = G.measure(buf, W, H, G.COLS, G.ROWS, m, q.master);
        guard.step(m, q.now, null);
      }
    }

    // Ekrandaki bileşimin küçük kopyası: tek yüzey varsa o, yoksa katman tuvalleri CSS'teki gibi
    function sample(stack, page) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      // Düz renk zemin tuvalde değil, sayfanın kendi zemininde
      if (page && page !== 'transparent') { ctx.fillStyle = page; ctx.fillRect(0, 0, W, H); }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      const one = stack.surface();
      if (one) {
        if (one.width && one.height) ctx.drawImage(one, 0, 0, W, H);
      } else {
        for (const e of stack.entries) {
          const c = e.canvas;
          if (!c || !c.width || !c.height || c.style.display === 'none' || c.style.visibility === 'hidden') continue;
          const op = c.style.opacity === '' ? 1 : Number(c.style.opacity);
          if (!(op > 0)) continue;
          const mix = c.style.mixBlendMode || 'normal';
          ctx.globalAlpha = op;
          ctx.globalCompositeOperation = OPS[mix] || mix;
          if (c.style.transform) {
            // Tuval ekran boyunda ve merkezden dönüyor: yüzde ve derece aynı, yalnız ölçek küçük
            const k = new DOMMatrix(c.style.transform.replace(/(-?[\d.e+-]+)%/g, (s, v, at, all) => (
              (all.lastIndexOf(',', at) > all.lastIndexOf('(', at) ? H : W) * Number(v) / 100) + 'px'));
            ctx.setTransform(1, 0, 0, 1, W / 2, H / 2);
            ctx.transform(k.a, k.b, k.c, k.d, k.e, k.f);
            ctx.translate(-W / 2, -H / 2);
          } else ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(c, 0, 0, W, H);
        }
      }
    }

    /* o: { on, drawn, master (0..1), mapped, page (zemin rengi ya da 'transparent') }. Dönen: 'off' | 'idle' | 'active' | 'failed' */
    function tick(stack, o, now) {
      if (!o.on) { close(); return 'off'; }
      if (!guard) open();
      if (failed) return 'failed';
      const t0 = performance.now();
      try {
        const lost = gl && gl.isContextLost();
        if (gl && !lost) drain(false);
        const calm = gl && !lost && !o.mapped && o.drawn && queue.length < 4 && !guard.tense(now);
        if (o.drawn || !px) sample(stack, o.page);
        if (calm) {
          readLater(now, o.master);
          if (shown) { shown = false; veil.style.display = 'none'; }
          cost.n++;
          cost.ms += performance.now() - t0;
          return guard.engaged(now) ? 'active' : 'idle';
        }
        if (gl && !lost) drain(true);
        if (o.drawn || !px) readNow();
        // Çevrilemeyen bir dönüşüm ya da okunamayan (kökeni farklı) bir tuval sessizce geçilmez
      } catch (err) {
        failed = String((err && err.message) || err);
        console.error('[flaş sınırı] ölçülemedi:', failed);
        veil.style.display = 'none';
        return 'failed';
      }
      m = G.measure(px, W, H, G.COLS, G.ROWS, m, o.master);
      const r = guard.step(m, now, { uniform: !!o.mapped });
      if (r.active) {
        for (let i = 0; i < r.alpha.length; i++) {
          // Saydam pencerede masaüstünü değil yalnız kendi görüntümüzü karart
          img.data[i * 4 + 3] = Math.ceil(r.alpha[i] * Math.min(1, m.cover[i] * 1.5) * 255);
        }
        vctx.putImageData(img, 0, 0);
      }
      if (r.active !== shown) {
        shown = r.active;
        veil.style.display = shown ? 'block' : 'none';
      }
      cost.n++;
      cost.ms += performance.now() - t0;
      return guard.engaged(now) ? 'active' : 'idle';
    }

    return { tick, cost, error: () => failed };
  }

  window.SVFlashVeil = { create, W, H };
})();
