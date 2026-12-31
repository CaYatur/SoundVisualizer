/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GÖRÜNTÜLEME SAYFASI (docs/android/PLAN.md Faz 3.4; onaylı taslak 7).

   Üst bilgideki pencere düğmesi açar. Üç büyük düğme: tam ekran, sistemin resim içinde
   resmi, yüzen pencere. Altında yüzen pencerenin ayarları: görünürlük, dokunuş geçirme
   (Android 12+: açıkken görünürlük sistemin sınırında, bugün %80), oranı koru, konumu
   kilitle, boyut. Ayarlar bu cihaza ait (yerel depo); masaüstü profiline yazılmaz.
   Pencere açıkken değişiklik hemen uygulanır. */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon, A } = S;

  const TV = !!(window.__SV_ANDROID && window.__SV_ANDROID.tv);
  const KEY = 'sv-floating';
  const DEF = { opacity: 0.8, clickThrough: false, keepAspect: true, locked: false, size: 'medium' };
  const SIZES = { small: 0.45, medium: 0.6, large: 0.85 };
  function load() {
    try { return Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return Object.assign({}, DEF); }
  }
  function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* depo yok */ } }
  let prefs = load();
  let maxPass = 0.8;
  let showing = false;
  let lastError = '';

  /* Pencere boyu ekranın kısa kenarına göre, 16:9 */
  function sizePx(size) {
    const d = window.devicePixelRatio || 1;
    const short = Math.min(screen.width, screen.height) * d;
    const w = Math.round(short * (SIZES[size] || SIZES.medium));
    return { width: w, height: Math.round(w * 9 / 16) };
  }
  function apply(patch) {
    prefs = Object.assign({}, prefs, patch);
    save(prefs);
    if (!showing) return;
    const o = { opacity: prefs.opacity, clickThrough: prefs.clickThrough, keepAspect: prefs.keepAspect, locked: prefs.locked };
    if (patch.size) Object.assign(o, sizePx(prefs.size));
    A().floating.set(o).catch(() => {});
  }
  function refreshState(ctx) {
    A().floating.state().then((st) => {
      if (!st) return;
      maxPass = st.maxPassThroughOpacity || 1;
      if (st.showing !== showing) { showing = !!st.showing; if (ctx) ctx.refresh(); }
    }, () => {});
  }

  function bigButton(label, name, onclick, primary) {
    return h('button', { class: 'card big' + (primary ? ' primary' : ''), onclick }, [icon(name), h('span', { text: label })]);
  }

  /* TV YA DA PROJEKTÖR (android-host.js SVAndroid.output). Orada yalnız sahne; telefonda
     denetimler ve TV'deki görüntünün küçük resmi. */
  const O = () => (A() && A().output) || null;
  function outputCard(ctx) {
    const o = O() && O().get();
    if (!o) return null;
    const own = A().config.local ? A().config.local() : A().config.get();
    const power = (own && own.power) || {};
    const rows = o.displays.map((d) => {
      const here = o.open && !o.rec && o.display === d.id;
      return h('div', { class: 'ctl-row' }, [
        h('div', { class: 'row-text' }, [
          h('div', { class: 'row-title small', text: d.name }),
          h('div', { class: 'row-sub', text: d.width + ' × ' + d.height }),
        ]),
        h('button', {
          class: 'btn' + (here ? '' : ' primary'), text: here ? 'Kapat' : 'Sahneyi göster',
          disabled: o.rec ? true : null, onclick: () => { (here ? O().close() : O().open(d.id)).catch(() => { S.toast('Ekran açılamadı. Bağlantıyı denetleyip yeniden deneyin.'); }).then(() => ctx.refresh()); },
        }),
      ]);
    });
    if (!rows.length) {
      rows.push(h('div', { class: 'ctl-row' }, [
        h('div', { class: 'row-text' }, [
          h('div', { class: 'row-title small', text: 'Bağlı ekran yok' }),
          h('div', { class: 'row-sub', text: 'Kabloyla bağlayın ya da kablosuz ekranı seçin.' }),
        ]),
        h('button', { class: 'btn', text: 'Kablosuz ekran', onclick: () => { O().cast().catch(() => { S.toast('Bu telefonda kablosuz ekran ayarı bulunamadı.'); }); } }),
      ]));
    }
    rows.push(U.seg({
      label: 'TV çözünürlüğü', options: [['720', '720p'], ['1080', '1080p'], ['native', 'Ekran']], value: power.outputRes == null ? '720' : String(power.outputRes), def: '720',
      onChange: (v) => A().config.patchLocal({ power: Object.assign({}, power, { outputRes: v }) }),
    }));
    return U.card(rows);
  }

  const page = {
    size: 'tall',
    title: 'Görüntüleme',
    render(body, ctx) {
      if (TV) {
        // Televizyonda yüzen pencere, ikinci ekran ve dokunma yok
        body.appendChild(U.card([h('div', { class: 'row-sub', text: 'Denetimler 15 saniye tuşa basılmayınca kendiliğinden gizlenir. Kumandada herhangi bir yön tuşu geri getirir.' }),
          h('button', { class: 'btn primary', text: 'Sahneyi tam ekran göster', onclick: () => S.fullscreen(true) })]));
        const idle = window.SVShellIdle && window.SVShellIdle.card(ctx);
        if (idle) {
          body.appendChild(h('div', { class: 'section-label', text: 'Uygulama kapalıyken' }));
          body.appendChild(idle);
        }
        return;
      }
      refreshState(ctx);
      body.appendChild(h('div', { class: 'grid3' }, [
        bigButton('Tam ekran', 'fullscreen', () => S.fullscreen(true)),
        bigButton('Resim içinde resim', 'monitor', () => { A().pip(16, 9).catch(() => {}); }),
        bigButton('Yüzen pencere', 'window', () => {
          lastError = '';
          A().floating.open(Object.assign({ opacity: prefs.opacity, clickThrough: prefs.clickThrough }, sizePx(prefs.size)))
            .then(() => A().floating.set({ keepAspect: prefs.keepAspect, locked: prefs.locked }), (e) => { lastError = String((e && e.message) || e); ctx.refresh(); });
        }),
      ]));
      const tv = outputCard(ctx);
      if (tv) {
        body.appendChild(h('div', { class: 'section-label', text: 'TV ya da projektör' }));
        body.appendChild(h('div', { class: 'row-sub', text: 'Orada yalnız sahne görünür, denetimler telefonda kalır. Telefonun ekranı kapanırsa TV de kararabilir.' }));
        body.appendChild(tv);
      }
      if (window.SVShellTouch) {
        const Tch = window.SVShellTouch;
        body.appendChild(h('div', { class: 'section-label', text: 'Sahnede dokunma' }));
        body.appendChild(U.card([h('div', { class: 'ctl-row' }, [
          h('div', { class: 'row-text' }, [
            h('div', { class: 'row-title small', text: 'Parmakla çiz, yakınlaştır, döndür' }),
            h('div', { class: 'row-sub', text: 'Tek parmakla çizin, iki parmakla yakınlaştırıp döndürün. Çift dokunuş görünümü sıfırlar. TV\'de ve canlı kayıtta da görünür.' }),
          ]),
          h('button', {
            class: 'toggle', role: 'switch', 'aria-label': 'Sahnede dokunma', 'aria-checked': Tch.enabled() ? 'true' : 'false',
            onclick: () => { Tch.enable(!Tch.enabled()); ctx.refresh(); },
          }),
        ])]));
      }
      const rest = window.SVShellIdle && window.SVShellIdle.card(ctx);
      if (rest) {
        body.appendChild(h('div', { class: 'section-label', text: 'Uygulama kapalıyken' }));
        body.appendChild(rest);
      }
      /* Üç düğme eşit görünür: vurgulu düğme "seçili" sanılıyordu (telefon denemesi 25.11).
         Aşağıdaki ayarlar yalnız yüzen pencereye ait; resim içinde resim Android'in kendi
         penceresi, saydamlık/dokunuş/kilit/boyut almaz. */
      body.appendChild(h('div', { class: 'section-label', text: 'Yüzen pencere ayarları' }));
      body.appendChild(h('div', { class: 'row-sub', text: 'Yalnız yüzen pencerede geçerli; resim içinde resim Android\'in kendi penceresidir. Pencereye çift dokununca uygulamaya dönülür, pencere kapanır; ayarlar bir sonraki açılışta uygulanır.' }));
      const capped = prefs.clickThrough && maxPass < 1;
      const op = U.slider({
        label: 'Görünürlük', min: 0.2, max: 1, step: 0.05, percent: true, value: capped ? Math.min(prefs.opacity, maxPass) : prefs.opacity,
        onInput: (v) => apply({ opacity: v }),
      });
      const through = h('div', { class: 'ctl-row' }, [
        h('div', { class: 'row-text' }, [
          h('div', { class: 'row-title small', text: 'Dokunuşları geçir' }),
          h('div', { class: 'row-sub', text: 'Açıkken görünürlük en çok %80 (Android 12+)' }),
        ]),
        h('button', {
          class: 'toggle', role: 'switch', 'aria-label': 'Dokunuşları geçir', 'aria-checked': prefs.clickThrough ? 'true' : 'false',
          onclick: () => { apply({ clickThrough: !prefs.clickThrough }); ctx.refresh(); },
        }),
      ]);
      body.appendChild(U.card([
        op,
        through,
        U.toggle({ label: 'Oranı koru', value: prefs.keepAspect, onChange: (v) => apply({ keepAspect: v }) }),
        U.toggle({ label: 'Konumu kilitle', value: prefs.locked, onChange: (v) => apply({ locked: v }) }),
        U.seg({ label: 'Boyut', options: [['small', 'Küçük'], ['medium', 'Orta boy'], ['large', 'Büyük']], value: prefs.size, onChange: (v) => apply({ size: v }) }),
      ]));
      const needPerm = lastError === 'overlay-permission';
      body.appendChild(h('div', { class: 'banner info' + (needPerm ? ' warn' : '') }, [
        icon('info'),
        h('div', { class: 'grow-text' }, [
          h('span', { text: 'Yüzen pencere için “Diğer uygulamaların üzerinde göster” izni gerekir. Xiaomi telefonlarda ayrıca “Arka planda açılır pencere” izni.' }),
          needPerm ? h('div', { class: 'row-sub', text: 'İzin ekranı açıldı; izni verip yeniden deneyin.' }) : null,
        ]),
      ]));
    },
  };

  /* Telefonun kendi sahnesi TV açıkken çizilmez; yerine TV'nin küçük resmi. Kabuğun DIŞINDA:
     tam ekranda ve küçük pencerede kabuk gizleniyor, orada da görünsün. */
  if (O()) {
    const shot = h('img', { id: 'sv-out-shot', alt: '', hidden: true, decoding: 'async' });
    Object.assign(shot.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', objectFit: 'contain', background: '#000', pointerEvents: 'none' });
    const place = () => document.body.insertBefore(shot, document.getElementById('sv-shell'));
    O().onShot((v) => {
      if (!v) { shot.hidden = true; shot.removeAttribute('src'); return; }
      if (!shot.isConnected) place();
      shot.src = v.src;
      shot.hidden = false;
    });
    let known = null;
    let wasOpen = false;
    let wasRec = false;
    O().onChange((o) => {
      const ids = o.displays.map((d) => d.id);
      if (known && !o.open && !o.rec && ids.some((id) => known.indexOf(id) < 0)) S.toast('Ekran bağlandı. Sahneyi oraya göndermek için Görüntüleme sayfasını açın.');
      if (wasOpen && !o.open && !ids.length && !wasRec) S.toast('Ekran bağlantısı kesildi. Sahne telefonda sürüyor.');
      known = ids;
      wasOpen = o.open;
      wasRec = !!o.rec;
      S.softRefresh(page);
    });
  }

  window.SVShellDisplay = Object.freeze({ page: () => page, prefs: () => Object.assign({}, prefs) });
})();
