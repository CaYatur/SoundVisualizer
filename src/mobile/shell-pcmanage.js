/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* PC AYARLARI (PC bağlantısı B6; PLAN §4.8–4.9, taslak 20–21). Hedef menüsünden açılır; tam
   erişim ister (bilgisayar düzeyi denetler, burada yalnız yanıtı söyleriz).

   Çıkışlar (ekranlar, yüzen pencere), bilgisayarın ses girişi, kayıt, dışa aktarma (şarkı
   telefondan gönderilir, video bilgisayarın Videolar klasörüne), MilkDrop kitaplığında arama,
   telefondan dosya gönderme (video, logo, söz, preset; uygulama gönderir, sayfa kapansa da sürer),
   ışık ve güç, sahne aktarma (telefona kopyala / PC'ye gönder). Hiçbir yerde yol yazılmaz:
   bilgisayar kimlik ve kendi klasörleriyle çalışır (docs/PHONE-LINK.md "Operations", "Files"). */
(function () {
  if (typeof window === 'undefined' || !window.SVShell || !window.SVShellUI) return;
  const S = window.SVShell;
  const U = window.SVShellUI;
  const { h, icon, A } = S;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const ask = (op, args) => A().pc.request(op, args);
  const cfg = () => A().config.get() || {};

  const MIXED = '__mixed'; // PC'de birden çok kaynak ya da uygulama sesi seçili
  const KINDS = [['video', 'Video'], ['logo', 'Logo'], ['lyrics', 'Söz'], ['milk', 'MilkDrop preseti']];
  const uploads = new Map(); // anahtar → son ilerleme
  const downloads = new Map(); // PC'den inen videolar: anahtar → son ilerleme
  let exportP = null;
  let song = null; // { id, name } gönderilmiş şarkı
  let outputs = null;
  let devices = null;
  let outputTimer = 0;
  let outputSig = '';
  let outputHold = 0;
  let wired = false;
  let page = null;

  function mb(n) { return (Math.round((Number(n) || 0) / 1048576 * 10) / 10).toLocaleString(window.SVI18n && window.SVI18n.locale === 'en' ? 'en' : 'tr') + ' MB'; }
  // Arka plandan gelen yenileme: yalnız bu sayfa üstteyken, dokunma sürerken bekler
  function refresh() { S.softRefresh(page); }
  // Seçimler sayfa yenilenince (gönderim ilerlemesi, PC'deki değişiklik) başa dönmesin
  const exportPick = { format: 'mp4-h264', resolution: '1080p', fps: '60' };

  function wire() {
    if (wired) return;
    wired = true;
    A().pc.onUpload((u) => {
      if (!u || !u.key) return;
      uploads.set(u.key, u);
      if (u.state === 'done' && u.kind === 'audio' && u.result && u.result.id && !u.result.url) song = { id: u.result.id, name: u.name };
      if (u.state === 'done' && u.kind !== 'audio') S.toast(tr('PC\'ye gönderildi') + ': ' + u.name);
      if (u.state === 'error') S.toast(tr('Gönderilemedi') + ': ' + u.name + ' (' + (S.pcErrText(u.error) ? tr(S.pcErrText(u.error)) : u.error) + ')');
      refresh();
    });
    A().pc.onExport((p) => { exportP = p; refresh(); });
  }

  /* PC'NİN VİDEOSU TELEFONA İNİYOR (link/LinkDownload.kt). Hedef PC'yken video indirme bitene
     kadar telefonda çizilmez; eskiden bu arada hiçbir şey görünmüyordu. Başlarken ve bitince
     bildirim, sürerken PC Ayarları'nda ilerleme çubuğu. Zaten telefonda olan dosya ("begin"
     gelmeden "done") bildirilmez. */
  function wireDownloads() {
    if (!A().pc || !A().pc.onDownload) return;
    A().pc.onDownload((d) => {
      if (!d || !d.key) return;
      const seen = downloads.has(d.key);
      if (d.state === 'begin') S.toast(tr('PC\'den video indiriliyor') + ': ' + d.name);
      if (d.state === 'done' && seen) S.toast(tr('Video indirildi') + ': ' + d.name);
      if (d.state === 'error' && seen) S.toast(tr('Video indirilemedi') + ': ' + d.name + ' (' + (d.error || '') + ')');
      if (d.state === 'begin' || d.state === 'sending') downloads.set(d.key, d);
      else downloads.delete(d.key);
      refresh();
    });
  }
  // Ev sahibi (android-host.js) bu betikten önce yükleniyor (WebShell.kt)
  if (A()) wireDownloads();

  function downloadRows(body) {
    for (const d of downloads.values()) {
      const pct = d.size ? Math.round((d.got / d.size) * 100) : 0;
      body.appendChild(h('div', { class: 'card export-card' }, [
        h('div', { class: 'export-head' }, [h('span', { class: 'grow-text', text: tr('İndiriliyor') + ': ' + d.name }), h('span', { class: 'export-pct mono', text: pct + '%' })]),
        h('div', { class: 'export-bar' }, [h('i', { style: 'width:' + pct + '%' })]),
        h('div', { class: 'hint', text: mb(d.got) + ' / ' + mb(d.size) }),
      ]));
    }
  }

  async function send(kind) {
    let f;
    try { f = await A().pc.pick(kind); } catch (e) { return; }
    if (!f || !f.uri) return;
    await A().pc.upload(f, kind);
  }

  function uploadRows(body) {
    const live = Array.from(uploads.values()).filter((u) => u.state === 'begin' || u.state === 'sending');
    for (const u of live) {
      const pct = u.size ? Math.round((u.sent / u.size) * 100) : 0;
      body.appendChild(h('div', { class: 'card export-card' }, [
        h('div', { class: 'export-head' }, [h('span', { class: 'grow-text', text: tr('Gönderiliyor') + ': ' + u.name }), h('span', { class: 'export-pct mono', text: pct + '%' })]),
        h('div', { class: 'export-bar' }, [h('i', { style: 'width:' + pct + '%' })]),
        h('div', { class: 'hint', text: mb(u.sent) + ' / ' + mb(u.size) }),
        h('button', { class: 'btn', onclick: () => A().pc.cancelUpload(u.key) }, [icon('x'), h('span', { text: 'İptal' })]),
      ]));
    }
  }

  /* Canlı girişi kısma (#1175, PC'nin audio.duckInput ayarı). Telefonun kendi ses yolu tek
     kaynaklı (çizelge sesi seçilince mikrofon kapanır); kısma yalnız bilgisayarda anlamlı.
     Sürüklerken PC'ye yazılmaz; bırakınca tek yazım. */
  const DUCK = { enabled: false, amount: -18, attack: 0.08, release: 0.6, hold: 0.25 };
  function duckCard(c, ctx) {
    const d = Object.assign({}, DUCK, (c.audio && c.audio.duckInput) || {});
    const put = (part) => {
      const now = cfg();
      const cur = Object.assign({}, DUCK, (now.audio && now.audio.duckInput) || {}, part);
      A().config.patch({ audio: Object.assign({}, now.audio || {}, { duckInput: cur }) });
    };
    return U.card([
      U.toggle({ label: 'Video ya da Çizelge Çalarken Canlı Girişi Kıs', value: !!d.enabled, onChange: (on) => { put({ enabled: !!on }); setTimeout(() => ctx.refresh(), 0); } }),
      d.enabled ? U.slider({ label: 'Kısma Miktarı', min: -40, max: 0, step: 1, value: Number(d.amount), def: DUCK.amount, format: (v) => Math.round(v) + ' dB', onChange: (v) => put({ amount: Math.round(v) }) }) : null,
      d.enabled ? U.slider({ label: 'Geri Dönüş Süresi', min: 0.05, max: 3, step: 0.05, value: Number(d.release), def: DUCK.release, format: (v) => (+v).toFixed(2) + ' ' + tr('sn'), onChange: (v) => put({ release: Math.round(v * 100) / 100 }) }) : null,
      h('div', { class: 'hint', text: 'Zaman çizelgesi ya da video çalarken bilgisayarın canlı girişi görselleştiriciye kısılarak gider. Yalnız çözümlemeyi etkiler, duyulan sese dokunmaz.' }),
    ]);
  }

  function render(body, ctx) {
    wire();
    page.ctx = ctx;
    const st = A().target.get();
    if (st.target !== 'pc') { body.appendChild(h('div', { class: 'hint', text: 'Önce hedef olarak PC\'yi seçin.' })); return; }
    if (st.level && st.level !== 'full') body.appendChild(h('div', { class: 'banner info' }, [icon('info'), h('div', { text: 'Bu sayfadaki işler bilgisayarda tam erişim ister. Erişim düzeyi bilgisayardaki Telefon Bağlantısı kartından değiştirilir.' })]));
    const c = cfg();

    // ---- Çıkışlar. Açık pencereler ve PC'deki ekran seçimi birlikte güncellenir;
    // yalnız bir kimlik yollamak diğer ekranları kapatıyordu ve seçim PC'de eski kalıyordu.
    body.appendChild(h('div', { class: 'section-label', text: 'Çıkışlar' }));
    if (!outputTimer) outputTimer = setInterval(() => {
      if (Date.now() < outputHold || !S.isTop(page) || document.visibilityState === 'hidden') return;
      ask('output.list').then((r) => {
        if (!r || !r.ok || !r.result || Date.now() < outputHold) return;
        const sig = JSON.stringify([r.result.open, r.result.selected, r.result.floating]);
        if (sig === outputSig) return;
        outputSig = sig;
        outputs = r.result;
        refresh();
      });
    }, 1500);
    if (!outputs) ask('output.list').then((r) => { outputs = r && r.ok ? r.result : { displays: [], open: [], floating: false, selected: [] }; ctx.refresh(); });
    else {
      const open = [];
      for (const x of outputs.open || []) { const n = Number(x); if (Number.isFinite(n) && open.indexOf(n) < 0) open.push(n); }
      const card = [];
      for (const d of outputs.displays) {
        const id = Number(d.id);
        card.push(U.toggle({
          label: d.label + (d.width ? ' · ' + d.width + '×' + d.height : ''), value: open.indexOf(id) >= 0,
          onChange: (on) => {
            const next = on ? (open.indexOf(id) >= 0 ? open.slice() : open.concat([id])) : open.filter((n) => n !== id);
            /* İlk dokunuş pencereyi de seçimi de bırakır. Yanıt gelene kadar
               anahtar açık pencerede kalıyordu; ikinci dokunuş seçimi siliyordu. */
            outputs = Object.assign({}, outputs, { open: next.slice(), selected: next.slice() });
            outputHold = Date.now() + 1500;
            const job = next.length ? ask('output.open', { ids: next }) : ask('output.close', {});
            job.then((r) => {
              if (r && r.ok && r.result) outputs = Object.assign({}, outputs, r.result);
              else S.toast('Açılamadı.');
              outputSig = '';
              ctx.refresh();
            });
          },
        }));
      }
      card.push(U.toggle({ label: 'Yüzen pencere', value: !!outputs.floating, onChange: (on) => ask('output.set', { floating: on }).then((r) => { if (r && r.ok) outputs.floating = r.result.floating; ctx.refresh(); }) }));
      body.appendChild(U.card(card));
    }

    // ---- Ses girişi
    body.appendChild(h('div', { class: 'section-label', text: 'PC\'nin ses girişi' }));
    if (!devices) ask('audio.sources').then((r) => { devices = r && r.ok ? r.result : { devices: [], sources: [] }; refresh(); });
    else {
      // Seçim PC'nin ayarından okunur: PC'de değişince burada da değişir
      const list = c.audio && Array.isArray(c.audio.sources) && c.audio.sources.length ? c.audio.sources : ['default'];
      const mixed = list.length > 1 || typeof list[0] !== 'string';
      const cur = mixed ? MIXED : list[0];
      const opts = [['default', tr('Sistem sesi (varsayılan)')]].concat(devices.devices.filter((d) => d.name && d.name !== 'default').map((d) => [d.name, d.name]));
      /* PC'de birden çok kaynak ya da tek uygulama seçiliyse öyle söylenir: eskiden "varsayılan"
         görünüyor, dokununca o seçim siliniyordu. */
      if (mixed) opts.unshift([MIXED, tr('PC\'de ayarlanmış kaynaklar')]);
      else if (!opts.some(([v]) => v === cur)) opts.push([cur, cur]);
      body.appendChild(U.card([
        U.select({
          label: 'Aygıt', value: cur, options: opts,
          onChange: (v) => { if (v !== MIXED) A().config.set(Object.assign({}, cfg(), { audio: Object.assign({}, cfg().audio || {}, { sources: [v] }) })); },
        }),
        h('div', { class: 'hint', text: st.audioSend ? 'Şu an PC\'nin girişi bu telefon (Ses → PC\'ye gönder).' : 'Telefonun sesini PC\'ye vermek için Ses → PC\'ye gönder.' }),
      ]));
    }
    body.appendChild(duckCard(c, ctx));

    // ---- Kayıt ve dışa aktarma
    body.appendChild(h('div', { class: 'section-label', text: 'Kayıt ve dışa aktarma' }));
    body.appendChild(h('div', { class: 'btn-row' }, [
      h('button', { class: 'btn', onclick: () => ask('record.start').then((r) => S.toast(r && r.ok ? 'PC\'de kayıt başladı.' : 'Kayıt başlamadı.')) }, [icon('record'), h('span', { text: 'Kaydı Başlat' })]),
      h('button', { class: 'btn', onclick: () => ask('record.stop').then((r) => S.toast(r && r.ok ? 'PC\'de kayıt durdu.' : 'Kayıt durmadı.')) }, [icon('stop'), h('span', { text: 'Kaydı Durdur' })]),
    ]));
    const running = exportP && exportP.phase && exportP.phase !== 'done' && exportP.phase !== 'error' && exportP.phase !== 'cancelled';
    const pct = exportP && exportP.total ? Math.round(((exportP.done || 0) / exportP.total) * 100) : 0;
    body.appendChild(U.card([
      h('div', { class: 'ctl-row' }, [h('div', { class: 'row-text' }, [h('div', { class: 'row-title small', text: 'Şarkı' }), h('div', { class: 'row-sub', 'data-user-text': song ? '' : null, text: song ? song.name : 'Seçilmedi' })]),
        h('button', { class: 'btn', onclick: () => send('audio') }, [icon('upload'), h('span', { text: 'Telefondan Gönder' })])]),
      U.select({ label: 'Biçim', value: exportPick.format, options: [['mp4-h264', 'MP4 (H.264)'], ['mp4-hevc', 'MP4 (HEVC)'], ['webm-vp9', 'WebM (VP9)'], ['mov-prores', 'MOV (ProRes)']], onChange: (v) => { exportPick.format = v; } }),
      U.select({ label: 'Çözünürlük', value: exportPick.resolution, options: [['720p', '720p'], ['1080p', '1080p'], ['1440p', '1440p'], ['2160p', '4K'], ['1080x1920', '1080×1920'], ['1080x1080', '1080×1080']], onChange: (v) => { exportPick.resolution = v; } }),
      U.select({ label: 'Kare hızı', value: exportPick.fps, options: [['30', '30'], ['50', '50'], ['60', '60']], onChange: (v) => { exportPick.fps = v; } }),
      running ? h('div', { class: 'export-bar' }, [h('i', { style: 'width:' + pct + '%' })]) : null,
      h('div', { class: 'btn-row' }, [
        h('button', { class: 'btn primary', disabled: !song || running, onclick: () => ask('export.start', { audio: song.id, format: exportPick.format, resolution: exportPick.resolution, fps: Number(exportPick.fps) }).then((r) => S.toast(r && r.ok ? tr('PC\'de dışa aktarma başladı') + ': ' + r.result.file : tr('Başlamadı') + (r && r.detail ? ': ' + r.detail : ''))) }, [icon('export'), h('span', { text: 'PC\'de Dışa Aktar' })]),
        running ? h('button', { class: 'btn', onclick: () => ask('export.cancel') }, [icon('x'), h('span', { text: 'İptal' })]) : null,
      ]),
      h('div', { class: 'hint', text: 'Video bilgisayarın Videolar/SoundVisualizer klasörüne yazılır.' }),
    ]));

    // ---- Dosya gönder
    body.appendChild(h('div', { class: 'section-label', text: 'PC\'ye dosya gönder' }));
    body.appendChild(h('div', { class: 'btn-row' }, KINDS.map(([k, label]) => h('button', { class: 'btn', onclick: () => send(k) }, [icon('upload'), h('span', { text: label })]))));
    uploadRows(body);
    downloadRows(body);
    body.appendChild(h('div', { class: 'hint', text: 'Dosya PC\'nin kitaplığına eklenir. Gönderim uygulama arka plandayken de sürer.' }));

    // ---- Işık ve güç
    body.appendChild(h('div', { class: 'section-label', text: 'Işık ve güç' }));
    const L = c.lighting || {};
    const P = c.power || {};
    body.appendChild(U.card([
      U.toggle({ label: 'Işık', value: !!L.enabled, onChange: (on) => A().config.set(Object.assign({}, cfg(), { lighting: Object.assign({}, cfg().lighting || {}, { enabled: on }) })) }),
      U.slider({ label: 'Parlaklık', min: 0, max: 1, step: 0.01, percent: true, value: L.brightness == null ? 1 : L.brightness,
        onInput: (v) => A().config.patch({ lighting: Object.assign({}, cfg().lighting || {}, { brightness: v }) }),
        onChange: (v) => A().config.set(Object.assign({}, cfg(), { lighting: Object.assign({}, cfg().lighting || {}, { brightness: v }) })) }),
      U.select({ label: 'Kare sınırı', value: String(P.fpsCap || 0), options: [['0', tr('Ekranla eşitle')], ['30', '30'], ['60', '60'], ['120', '120']],
        onChange: (v) => A().config.set(Object.assign({}, cfg(), { power: Object.assign({}, cfg().power || {}, { fpsCap: Number(v) }) })) }),
      U.select({ label: 'Düşük güç', value: P.lowPower || 'off', options: [['off', tr('Kapalı')], ['battery', tr('Pildeyken')], ['on', tr('Açık')]],
        onChange: (v) => A().config.set(Object.assign({}, cfg(), { power: Object.assign({}, cfg().power || {}, { lowPower: v }) })) }),
    ]));

    // ---- Sahne aktarma
    body.appendChild(h('div', { class: 'section-label', text: 'Sahne aktarma' }));
    const pcScenes = Array.isArray(c.scenes) ? c.scenes : [];
    const mine = (A().config.local() || {}).scenes || [];
    body.appendChild(h('div', { class: 'hint', text: 'Sahnenin ayarları aktarılır. Kullandığı video ve logo gibi dosyalar ayrıca gönderilir; bilgisayara özgü katmanlar (web sayfası, görüntü girişleri) telefonda çalışmaz.' }));
    body.appendChild(U.select({
      label: 'PC\'den telefona', value: '', options: [['', tr('Sahne seçin')]].concat(pcScenes.map((x) => [x.id, x.name || x.id])),
      onChange: (id) => {
        const sc = pcScenes.find((x) => x.id === id);
        if (!sc) return;
        const local = A().config.local();
        const copy = { id: 'sc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: sc.name, createdAt: Date.now(), data: JSON.parse(JSON.stringify(sc.data || {})) };
        // Telefonun kendi ayarına: hedef PC iken config.set PC'ye gider, bu yüzden yerel yol
        A().pc.copyToPhone(Object.assign({}, local, { scenes: (local.scenes || []).concat([copy]) }));
        S.toast(tr('Telefona kopyalandı') + ': ' + (sc.name || ''));
      },
    }));
    body.appendChild(U.select({
      label: 'Telefondan PC\'ye', value: '', options: [['', tr('Sahne seçin')]].concat(mine.map((x) => [x.id, x.name || x.id])),
      onChange: (id) => {
        const sc = mine.find((x) => x.id === id);
        if (!sc) return;
        ask('scene.create', { name: sc.name || '', data: sc.data || {} }).then((r) => S.toast(r && r.ok ? tr('PC\'ye gönderildi') + ': ' + (sc.name || '') : tr('Gönderilemedi') + (r && r.detail ? ': ' + r.detail : '')));
      },
    }));
  }

  page = {
    size: 'tall',
    title: 'PC Ayarları',
    subtitle: () => (A() && A().target ? A().target.get().name || '' : ''),
    render,
    // PC'de değişen ışık, güç, ses girişi ve sahneler açık sayfaya gelir
    onConfig(ctx) { ctx.refresh(); },
    onLeave() { clearInterval(outputTimer); outputTimer = 0; outputs = null; devices = null; outputSig = ''; },
  };
  window.SVShellPcManage = { page: () => { clearInterval(outputTimer); outputTimer = 0; outputs = null; devices = null; outputSig = ''; return page; } };
})();
