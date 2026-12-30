/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* AYARLAR SEKMESİ (docs/android/PLAN.md Faz 3.6; onaylı taslak 8).

   - Görünüm: tema (masaüstündeki temalar, `ui.theme`; "Cihaz varsayılanı" sistemi izler),
     dil (masaüstüyle aynı `sv-language` anahtarı; değişince sayfa yeniden yüklenir, ayar
     önce yazılır).
   - Performans: çizim ölçeği (`power.renderScale`), kare sınırı (`power.fpsCap`, 0 = ekran),
     pilde düşük güç (`power.lowPower` 'battery' / 'off').
   - Veri: bölüm bölüm yedek alma ve geri yükleme (src/mobile/shell-backup.js)
     ve Hakkında.
   - Güncellemeler: yeni sürüm uyarısı (src/mobile/shell-updates.js, PLAN K13). */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon, A } = S;
  const en = () => !!(window.SVI18n && window.SVI18n.locale === 'en');
  const cfg = () => (A() && A().config.get()) || {};
  /* Performans ve "Ekranı açık tut" bu telefonundur. Hedef PC iken config.get PC'nin ayarını
     verir: eskiden bu bölüm PC'nin kare sınırını ve ölçeğini değiştiriyor, telefona hiç
     dokunmuyordu. */
  const own = () => (A() && A().config.local()) || {};
  const pcTarget = () => !!(A() && A().target && A().target.get().target === 'pc');
  const env = window.__SV_ANDROID || {};

  function patchPower(p) {
    A().config.patchLocal({ power: Object.assign({}, own().power, p) });
  }

  // ---- Tema örnekleri: temanın kendi zemini ve vurgusu ----
  function swatch(choice, current) {
    const T = window.SVUiThemes;
    let style = '';
    if (choice.id === 'system') {
      const l = T.byId('light').tokens;
      const d = T.byId('dark').tokens;
      style = 'background:linear-gradient(135deg,' + l['--bg'] + ' 50%,' + d['--bg'] + ' 50%)';
    } else {
      const t = T.byId(choice.id).tokens;
      style = 'background:linear-gradient(135deg,' + t['--bg'] + ' 55%,' + t['--accent'] + ' 55%)';
    }
    const on = choice.id === current;
    return h('button', {
      class: 'sw' + (on ? ' on' : ''), 'aria-label': choice.name, title: choice.name, 'aria-pressed': on ? 'true' : 'false',
      onclick: () => A().config.patch({ ui: Object.assign({}, cfg().ui, { theme: choice.id }) }),
    }, [h('i', { style, 'aria-hidden': 'true' })]);
  }

  function langPref() {
    try { return localStorage.getItem('sv-language') || 'auto'; } catch (e) { return 'auto'; }
  }
  function setLang(v) {
    try { if (v === 'auto') localStorage.removeItem('sv-language'); else localStorage.setItem('sv-language', v); } catch (e) { return; }
    // Bekleyen ayar önce diske; sonra sayfa yeni dille açılır (motor aynı ayarla döner)
    Promise.resolve(A().config.flush()).then(() => location.reload(), () => location.reload());
  }

  function tourMark(node, id) { node.setAttribute('data-tour', id); return node; }
  function navRow(name, title, sub, onclick) {
    return h('button', { class: 'ctl-row nav-row', onclick }, [
      icon(name),
      h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: title }), h('div', { class: 'row-sub', text: sub })]),
      icon('chevron-right'),
    ]);
  }

  // ---- İçe aktarma ----
  let importing = false;
  let importResult = null;
  function startImport(ctx) {
    if (importing) return;
    importing = true;
    importResult = null;
    ctx.refresh();
    A().importProfile({}).then((r) => { importResult = { ok: true, r }; }, (e) => { importResult = { ok: false, code: String((e && e.message) || e) }; })
      .then(() => { importing = false; ctx.refresh(); });
  }
  const IMPORT_ERRORS = {
    NOT_BACKUP: 'Bu dosya SoundVisualizer yedeği değil.',
    FORMAT: 'Yedek daha yeni bir sürümden; uygulamayı güncelleyin.',
    NOT_SETTINGS: 'Bu dosya bir ayar dosyası değil.',
    cancelled: 'Dosya seçilmedi.',
  };
  function importStatus() {
    if (importing) return h('div', { class: 'banner info', role: 'status' }, [icon('download'), h('div', { class: 'grow-text', text: 'İçe aktarılıyor… Büyük kitaplıklarda bir dakika sürebilir.' })]);
    if (!importResult) return null;
    if (!importResult.ok) {
      const t = IMPORT_ERRORS[importResult.code] || ((en() ? 'Import failed: ' : 'İçe aktarılamadı: ') + importResult.code);
      return h('div', { class: 'banner', role: 'alert' }, [icon('warning'), h('div', { class: 'grow-text', text: t })]);
    }
    const r = importResult.r || {};
    const lines = en()
      ? [(r.scenes || 0) + ' scenes', (r.presets || 0) + ' presets'].concat(r.skipped ? [r.skipped + ' skipped'] : [])
      : [(r.scenes || 0) + ' sahne', (r.presets || 0) + ' preset'].concat(r.skipped ? [r.skipped + ' atlandı'] : []);
    const lb = r.libraries || {};
    if (lb.logos || lb.lyrics || lb.videos) {
      lines.push.apply(lines, en()
        ? [].concat(lb.logos ? [lb.logos + ' logos'] : [], lb.videos ? [lb.videos + ' videos'] : [], lb.lyrics ? [lb.lyrics + ' lyrics'] : [])
        : [].concat(lb.logos ? [lb.logos + ' logo'] : [], lb.videos ? [lb.videos + ' video'] : [], lb.lyrics ? [lb.lyrics + ' söz'] : []));
    }
    // Sınırı aşan ya da tanınmayan kitaplık dosyaları
    const later = r.later && Object.values(r.later).some((n) => n > 0);
    return h('div', { class: 'banner info ok', role: 'status' }, [icon('check-circle'), h('div', { class: 'grow-text' }, [
      h('b', { text: 'İçe aktarıldı.' }), ' ' + lines.join(' · '),
      later ? h('div', { class: 'row-sub', text: 'Bazı kitaplık dosyaları alınamadı (boyut sınırı ya da tanınmayan dosya).' }) : null,
    ])]);
  }

  // ---- Hakkında ----
  const aboutPage = {
    size: 'screen',
    title: 'Hakkında',
    render(body) {
      body.appendChild(h('div', { class: 'about-head' }, [
        h('img', { class: 'logo lg', src: '../../assets/icon.svg', alt: '' }),
        h('div', { class: 'row-text' }, [
          h('div', { class: 'row-title', text: 'SoundVisualizer' }),
          h('div', { class: 'row-sub' }, [h('span', { text: 'Sürüm' }), ' ' + (env.version || '?')]),
          h('div', { class: 'row-sub' }, ['WebView ' + (env.webview || '?')]),
        ]),
      ]));
      body.appendChild(U.card([
        h('div', { class: 'hint', text: 'CaYaDev Ses Görselleştirici. Kaynak kodu MIT lisansıyla açık: github.com/CaYatur/SoundVisualizer' }),
      ]));
      body.appendChild(h('div', { class: 'section-label', text: 'Lisanslar' }));
      const LIC = [
        ['AndroidX, Media3', 'Apache License 2.0'],
        ['ZXing (QR okuma)', 'Apache License 2.0'],
        ['Geist, Geist Mono', 'SIL Open Font License 1.1'],
        ['MilkDrop preset paketi', 'Her presetin yazarı ve lisansı kitaplıkta'],
      ];
      body.appendChild(U.card(LIC.map(([n, l]) => h('div', { class: 'ctl-row' }, [h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: n }), h('div', { class: 'row-sub', text: l })])]))));
    },
  };

  // "PC'ye Bağlan" satırının alt yazısı bağlantıyla birlikte değişir
  let linkSub = '';
  function watchLink() {
    const L = window.SVShellPcLink;
    if (linkSub || !L) return;
    linkSub = L.rowSub();
    L.onChange(() => { const s = L.rowSub(); if (s !== linkSub) { linkSub = s; S.softRefresh(page); } });
  }
  const page = {
    size: 'screen',
    title: 'Ayarlar',
    lead(slot) { slot.appendChild(h('img', { class: 'logo', src: '../../assets/icon.svg', alt: '' })); },
    render(body, ctx) {
      watchLink();
      const T = window.SVUiThemes;
      const c = cfg();
      const power = Object.assign({ renderScale: 1, fpsCap: 0, lowPower: 'off' }, own().power);
      const current = T ? T.normalizeId(c.ui && c.ui.theme) : 'cayadev';
      // Yeni sürüm varken en üstte şerit (src/mobile/shell-updates.js)
      const UP = window.SVShellUpdates;
      const upBanner = UP && UP.banner();
      if (upBanner) body.appendChild(upBanner);
      body.appendChild(h('div', { class: 'section-label', text: 'Görünüm' }));
      body.appendChild(U.card([
        h('div', { class: 'ctl-row col' }, [
          h('div', { class: 'ctl-label', text: 'Tema' }),
          h('div', { class: 'swatches', role: 'group', 'aria-label': 'Tema' }, (T ? T.CHOICES : []).map((ch) => swatch(ch, current))),
        ]),
        h('div', { class: 'divider flush' }),
        U.seg({ label: 'Dil', options: [['auto', 'Cihaz'], ['tr', 'Türkçe\u200B'], ['en', 'English']], value: langPref(), onChange: setLang }),
      ]));
      body.appendChild(h('div', { class: 'section-label', text: 'Performans' }));
      const cap = power.fpsCap === 30 ? '30' : power.fpsCap === 60 ? '60' : '0';
      body.appendChild(U.card([
        U.seg({ label: 'Çözünürlük sınırı', options: [['720', '720p'], ['1080', '1080p'], ['native', 'Ekran']], value: power.maxRes == null ? '720' : String(power.maxRes), def: '720', onChange: (v) => patchPower({ maxRes: v }) }),
        U.slider({ label: 'Çizim ölçeği', min: 0.5, max: 1, step: 0.05, percent: true, value: power.renderScale || 1, def: 1, onChange: (v) => patchPower({ renderScale: v }) }),
        U.seg({ label: 'Kare sınırı', options: [['30', '30'], ['60', '60'], ['0', 'Ekran']], value: cap, def: '30', onChange: (v) => patchPower({ fpsCap: +v }) }),
        h('div', { class: 'ctl-row' }, [
          h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: 'Pilde düşük güç' }), h('div', { class: 'row-sub', text: 'Şarj olmazken ölçek ve kare hızı düşer' })]),
          h('button', {
            class: 'toggle', role: 'switch', 'aria-label': 'Pilde düşük güç', 'aria-checked': power.lowPower === 'battery' || power.lowPower === 'on' ? 'true' : 'false',
            onclick: (e) => {
              const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
              e.currentTarget.setAttribute('aria-checked', on ? 'true' : 'false');
              patchPower({ lowPower: on ? 'battery' : 'off' });
            },
          }),
        ]),
        U.toggle({ label: 'Isınınca kaliteyi düşür', value: power.thermal !== false, def: true, onChange: (v) => patchPower({ thermal: v }) }),
        h('div', { class: 'hint', text: A().thermal && A().thermal() ? 'Telefon ısındı: kalite geçici olarak düşürüldü. Soğudukça kendiliğinden geri gelir.' : 'Telefon ısınırsa görüntü kasmasın diye çözünürlük ve kare hızı geçici olarak iner.' }),
        U.toggle({ label: 'Ekranı açık tut', value: power.keepAwake !== false, def: true, onChange: (v) => patchPower({ keepAwake: v }) }),
        pcTarget() ? h('div', { class: 'hint', text: 'Bu ayarlar telefonundur. Bilgisayarınkiler: üstteki hedef düğmesi → PC Ayarları.' }) : null,
      ].filter(Boolean)));
      body.appendChild(h('div', { class: 'section-label', text: 'Veri ve bağlantı' }));
      body.appendChild(h('div', { class: 'card nav-card' }, [
        // data-tour: ilk açılış turunun son adımı bu satırı gösterir (#1118)
        window.SVShellPcLink ? tourMark(navRow('monitor', 'PC\'ye Bağlan', window.SVShellPcLink.rowSub(), () => ctx.push(window.SVShellPcLink.page())), 'pclink') : null,
        window.SVShellPcLink ? h('div', { class: 'divider flush' }) : null,
        window.SVShellMidi ? navRow('keys', 'MIDI denetleyici', window.SVShellMidi.sub(), () => ctx.push(window.SVShellMidi.page())) : null,
        window.SVShellMidi ? h('div', { class: 'divider flush' }) : null,
        navRow('upload', 'Yedek Al', 'Bölümleri seçin; telefonda ve bilgisayarda açılır', () => ctx.push(window.SVShellBackup.exportPage())),
        h('div', { class: 'divider flush' }),
        navRow('download', 'Yedekten Geri Yükle', 'Telefon ya da bilgisayar yedeği (.svbackup, settings.json)', () => window.SVShellBackup.openRestore(ctx)),
        h('div', { class: 'divider flush' }),
        navRow('info', 'Hakkında ve lisanslar', (en() ? 'Version ' : 'Sürüm ') + (env.version || '?'), () => ctx.push(aboutPage)),
      ]));
      // İlk açılış: karşılamayı geri getir, turu yeniden oynat (#1118, shell-onboarding.js)
      if (window.SVShellOnboarding) {
        body.appendChild(h('div', { class: 'section-label', text: 'İlk açılış' }));
        body.appendChild(U.card(window.SVShellOnboarding.settingsRows(U)));
      }
      if (UP) for (const n of UP.section(ctx)) body.appendChild(n);
      const st = importStatus() || window.SVShellBackup.status();
      if (st) body.appendChild(st);
    },
    onConfig(ctx) { ctx.refresh(); },
  };

  if (A() && A().onThermal) A().onThermal(() => S.softRefresh(page));
  S.tab('settings', page);
  window.SVShellSettings = Object.freeze({ startImport, importStatus });
})();
