/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* GÖSTERİ ÖNCESİ DENETİM paneli (#545). Denetim ana süreçte
   (main/preshow.js); burada sonuç. Panel görünürken 3 sn'de bir yenilenir.
   Kapılar açılmadan bakılır, bir şey bozulduktan sonra değil.

   Ayrıntısı olan satır (çıkışlar, eksik dosyalar, yenileme sınırı)
   tıklanınca açılır: hangi ekran, hangi sahne ve katman, dosyanın yolu ve
   düzeltme. Düzeltmeler ayara yazar; her biri önce onay ister. Başvuruların
   yeri ve değiştirilmesi shared/preshow-refs.js'te (denetimle aynı alanlar). */
(function () {
  const P = () => window.SVPanel;
  const Refs = () => window.SVPreshowRefs;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  let last = null;
  let busy = false;
  let timer = null;
  const open = new Set(); // açık ayrıntı satırları (denetim kimliği)

  const ICON = { ok: 'check', warn: 'warning', fail: 'x', info: 'info' };
  const OVERALL = { ok: 'Düzen hazır', warn: 'Düzen hazır, uyarılar var', fail: 'Düzen hazır değil' };
  const KIND = { preset: 'Preset', logo: 'Logo', media: 'Video dosyası', audio: 'Ses dosyası', font: 'Yazı tipi' };
  const FIELD = {
    'custom.visualizerId': 'Studio görselleştiricisi',
    'custom.backgroundId': 'Studio arkaplanı',
    presetId: 'Katmanın preseti',
    'logo.libraryId': 'Logo',
    'settings.logo.libraryId': 'Logo',
    'logo.swap': 'Logo değişim listesi',
    'settings.logo.swap': 'Logo değişim listesi',
    'media.file': 'Video',
    'settings.media.file': 'Video',
    'timeline.video': 'Video klibi',
    'timeline.audio': 'Ses klibi',
    'text.fontId': 'Metin yazı tipi',
    'settings.text.fontId': 'Metin yazı tipi',
    'nowplaying.fontId': 'Çalan Parça yazı tipi',
    'settings.nowplaying.fontId': 'Çalan Parça yazı tipi',
  };
  const REASON = {
    'preset:unreadable': 'Dosya diskte var ama okunamıyor: içeriği bozuk ya da geçerli JSON değil.',
    'preset:absent': 'Preset bu bilgisayarda yok: silinmiş ya da başka bir bilgisayardan gelen sahnede kalmış.',
    'logo:absent': 'Logo kitaplıkta yok: silinmiş ya da başka bir bilgisayardan gelen sahnede kalmış.',
    'media:absent': 'Video dosyası bu yolda yok: taşınmış, silinmiş ya da başka bir diskte.',
    'audio:absent': 'Ses dosyası bu yolda yok: taşınmış, silinmiş ya da başka bir diskte.',
    'font:absent': 'İçe aktarılan yazı tipi bu bilgisayarın kitaplığında yok; metin yedek yazı tipiyle çiziliyor.',
  };
  const FIX = {
    'preset:unreadable': 'Dosyayı düzeltin ya da yerine yenisini kaydedin. Başvuruyu kaldırırsanız katman boş kalır.',
    'preset:absent': 'Preseti içe aktarın ya da Studio\'da yeniden kaydedin. Başvuruyu kaldırırsanız katman boş kalır.',
    'logo:absent': 'Logoyu kitaplığa yeniden ekleyip sahnede seçin ya da başvuruyu kaldırın.',
    'media:absent': 'Dosya taşındıysa yeni yerini gösterin; bütün başvurular ona çevrilir.',
    'audio:absent': 'Dosya taşındıysa yeni yerini gösterin ya da klasörde aratın; bütün başvurular ona çevrilir.',
    'font:absent': 'Yazı tipi dosyasını içe aktarın; bütün başvurular ona çevrilir.',
  };

  /* Yeniden çizim bütün sayfayı kurar. Aynı sayfadaki Yedeklilik kartında
     adres ya da parola yazan kişi her 3 sn'lik sonuçta imleci kaybediyordu
     (ölçüldü: değer kaldı, odak gitti). Odak başka bir giriş alanındaysa
     çizim, alandan çıkılınca yapılır. */
  let deferred = false;
  function typingElsewhere() {
    const a = document.activeElement;
    return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !a.closest('.preshow-panel'));
  }
  function redraw() {
    if (!document.querySelector('.preshow-panel')) return;
    if (typingElsewhere()) {
      if (deferred) return;
      deferred = true;
      document.addEventListener('focusout', () => { deferred = false; setTimeout(redraw, 0); }, { once: true });
      return;
    }
    P().rerender();
  }

  async function run() {
    if (busy || !window.api || !window.api.preshowCheck) return;
    busy = true;
    try {
      const r = await window.api.preshowCheck();
      const changed = JSON.stringify(r) !== JSON.stringify(last);
      last = r;
      if (changed) redraw();
    } catch { /* ana süreç yanıt vermedi */ } finally { busy = false; }
  }

  function ensureTimer() {
    if (timer) return;
    timer = setInterval(() => {
      if (!document.querySelector('.preshow-panel')) { clearInterval(timer); timer = null; return; }
      run();
    }, 3000);
  }

  const sep = () => P().el('span', { class: 'st-sep', 'aria-hidden': 'true', text: ' · ' });
  const user = (t) => P().el('span', { class: 'st-num', text: String(t), 'data-user-text': '' });

  // "Kayıtlı sahne «Test 2» · Katman 2 · Bakir Halkalar · Katmanın preseti"
  function whereRow(w) {
    const el = P().el;
    const li = el('li', { class: 'preshow-where' });
    if (w.timeline) {
      li.appendChild(el('span', { class: w.timeline.active ? 'preshow-live' : '', text: w.timeline.active ? 'Zaman çizelgesi' : 'Bankadaki çizelge' }));
      if (w.timeline.name) { li.appendChild(el('span', { text: ' «' })); li.appendChild(user(w.timeline.name)); li.appendChild(el('span', { text: '»' })); }
      if (w.clip) {
        if (w.clip.track) { li.appendChild(sep()); li.appendChild(user(w.clip.track)); }
        li.appendChild(sep());
        const s = Math.max(0, w.clip.start || 0);
        li.appendChild(user(Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')));
      }
    } else if (w.scene) {
      li.appendChild(el('span', { text: 'Kayıtlı sahne' }));
      li.appendChild(el('span', { text: ' «' }));
      li.appendChild(user(w.scene.name || String(w.scene.index + 1)));
      li.appendChild(el('span', { text: '»' }));
    } else {
      li.appendChild(el('span', { class: 'preshow-live', text: 'Canlı sahne' }));
    }
    if (w.layer) {
      li.appendChild(sep());
      li.appendChild(el('span', { text: 'Katman' }));
      li.appendChild(user(' ' + (w.layer.index + 1)));
      if (w.layer.name) { li.appendChild(sep()); li.appendChild(user(w.layer.name)); }
    }
    if (FIELD[w.field]) { li.appendChild(sep()); li.appendChild(el('span', { class: 'dim-hint', text: FIELD[w.field] })); }
    return li;
  }

  async function confirmed(text, okText) {
    return P().confirm(text, { okText: tr(okText) });
  }

  // Değişiklik canlı ayara ve kayıtlı sahnelere yazılır, sonra yeniden denetlenir
  function applyReplace(item, to) {
    const n = Refs().replace(P().cfg(), item.kind, item.id, to);
    if (n) afterRefsChanged();
    return n;
  }
  /* Zaman çizelgesi paneli düzenleme sırasında yapılandırmanın bir kopyasını
     (taşıyıcı model) tutar; geçersiz kılınmazsa sonraki düzenleme eski
     başvuruları geri yazardı (#1178). */
  function afterRefsChanged() {
    const tp = window.SVTimelinePanel;
    if (tp && typeof tp.invalidate === 'function') tp.invalidate();
    P().apply();
    setTimeout(run, 300);
  }

  async function locate(item) {
    // Ses dosyası (#1178): çizelgenin ses seçicisiyle; yazı tipi: kitaplığa içe aktar
    if (item.kind === 'audio' && window.api.pickTimelineAudio) {
      const files = await window.api.pickTimelineAudio();
      const f = files && files.find((x) => x && !x.error);
      if (!f) return;
      const ok = await confirmed(tr('Bu ses dosyasının bütün başvuruları seçilen dosyaya çevrilecek:') + '\n\n' + (item.name || item.id) + '\n→ ' + f.name + '\n\n' + tr('Geçtiği yer sayısı:') + ' ' + item.where.length, 'Çevir');
      if (!ok) return;
      const n = applyReplace(item, f.url);
      P().toast(n ? tr('Başvurular güncellendi.') : tr('Değişecek başvuru bulunamadı.'), n ? 'ok' : 'warn');
      return;
    }
    if (item.kind === 'font' && window.api.fontLibImport) {
      const r = await window.api.fontLibImport();
      const f = r && r.added && r.added[0];
      if (!f) { if (r && r.duplicates) P().toast(tr('Bu yazı tipi zaten kitaplıkta; yazı tipi seçicisinden seçin.'), 'warn'); return; }
      const n = applyReplace(item, f.id);
      P().toast(n ? tr('Başvurular güncellendi.') : tr('Değişecek başvuru bulunamadı.'), n ? 'ok' : 'warn');
      return;
    }
    const r = await window.api.pickVideo();
    if (!r) return;
    const ok = await confirmed(tr('Bu videonun bütün başvuruları seçilen dosyaya çevrilecek:') + '\n\n' + (item.name || item.id) + '\n→ ' + r.name +
      '\n\n' + tr('Geçtiği yer sayısı:') + ' ' + item.where.length, 'Çevir');
    if (!ok) return;
    const n = applyReplace(item, r.url);
    P().toast(n ? tr('Başvurular güncellendi.') : tr('Değişecek başvuru bulunamadı.'), n ? 'ok' : 'warn');
  }

  async function drop(item) {
    const ok = await confirmed(tr('Bu başvuru bütün sahnelerden kaldırılacak:') + '\n\n' + (KIND[item.kind] ? tr(KIND[item.kind]) + ': ' : '') + (item.name || item.id) +
      '\n\n' + tr('Geçtiği yer sayısı:') + ' ' + item.where.length, 'Kaldır');
    if (!ok) return;
    const n = applyReplace(item, null);
    P().toast(n ? tr('Başvuru kaldırıldı.') : tr('Değişecek başvuru bulunamadı.'), n ? 'ok' : 'warn');
  }

  function fileItem(item) {
    const el = P().el;
    const key = item.kind + ':' + (item.reason || 'absent');
    const box = el('div', { class: 'preshow-item' });
    box.appendChild(el('div', { class: 'preshow-item-head' }, [
      el('span', { class: 'preshow-kind', text: KIND[item.kind] || item.kind }),
      sep(),
      el('span', { class: 'preshow-name', text: item.name || item.id, 'data-user-text': '' }),
    ]));
    if (REASON[key]) box.appendChild(el('div', { class: 'preshow-reason', text: REASON[key] }));
    if (item.path) box.appendChild(el('div', { class: 'preshow-path', text: item.path, 'data-user-text': '', title: item.path }));
    const wl = el('ul', { class: 'preshow-wheres' });
    item.where.slice(0, 6).forEach((w) => wl.appendChild(whereRow(w)));
    if (item.where.length > 6) wl.appendChild(el('li', { class: 'preshow-where dim-hint', text: '+' + (item.where.length - 6) }));
    box.appendChild(wl);
    if (FIX[key]) box.appendChild(el('div', { class: 'preshow-fix dim-hint', text: FIX[key] }));
    const acts = el('div', { class: 'preshow-actions' });
    if (item.kind === 'media' || item.kind === 'audio') {
      acts.appendChild(el('button', { class: 'btn small primary', type: 'button', icon: 'search', text: 'Dosyayı Bul…', onclick: () => locate(item) }));
    } else if (item.kind === 'font') {
      acts.appendChild(el('button', { class: 'btn small primary', type: 'button', icon: 'upload', text: 'Yazı Tipini İçe Aktar…', onclick: () => locate(item) }));
    }
    // Yalnız var olan dosya/klasör (ana süreç `reveal`'ı yalnız öyleyse verir)
    if (item.reveal && window.api.preshowReveal) {
      acts.appendChild(el('button', {
        class: 'btn small', type: 'button', icon: 'folder-open', text: item.revealFile ? 'Klasörde Göster' : 'Klasörü Aç',
        onclick: () => window.api.preshowReveal(item.reveal),
      }));
    }
    acts.appendChild(el('button', { class: 'btn small ghost', type: 'button', icon: 'trash', text: 'Başvuruyu Kaldır', onclick: () => drop(item) }));
    box.appendChild(acts);
    return box;
  }

  function outputItem(it) {
    const el = P().el;
    const STATE = { measuring: 'ölçülüyor', paused: 'sessizlikte duraklatıldı', stale: 'çizmiyor' };
    const row = el('div', { class: 'preshow-out ' + it.state }, [
      el('span', { class: 'preshow-icon', icon: ICON[it.state] || 'info', 'aria-hidden': 'true' }),
      user(it.label),
    ]);
    if (it.hz) { row.appendChild(sep()); row.appendChild(user(it.hz + ' Hz')); }
    row.appendChild(sep());
    const st = it.stale ? 'stale' : it.measuring ? 'measuring' : it.paused ? 'paused' : '';
    if (st) row.appendChild(el('span', { class: 'dim-hint', text: STATE[st] }));
    else row.appendChild(user(it.fps + ' / ' + it.target + ' fps'));
    return row;
  }

  function detail(c) {
    const el = P().el;
    const box = el('div', { class: 'preshow-detail', id: 'preshow-detail-' + c.id });
    if (c.id === 'files') {
      /* Satırın sayısı canlı sahnedekiler; liste hepsini gösterir — iki
         başlıkla ayrılır ki "1" yazan satırın altında 3 öğe kafa karıştırmasın. */
      const items = c.items || [];
      const live = items.filter((it) => Refs().live(it));
      const saved = items.filter((it) => !Refs().live(it));
      const group = (title, list) => {
        if (!list.length) return;
        if (live.length && saved.length) box.appendChild(el('div', { class: 'group-label', text: title }));
        list.forEach((it) => box.appendChild(fileItem(it)));
      };
      if (items.some((it) => it.kind === 'media' || it.kind === 'audio')) {
        box.appendChild(el('div', { class: 'preshow-actions preshow-bulk' }, [
          el('button', { class: 'btn small primary', type: 'button', icon: 'folder-open', text: 'Klasörde Ara…', title: tr('Eksik video ve ses dosyalarını seçilen klasörde (alt klasörleriyle) adıyla ara ve bağla'), onclick: () => findInFolder() }),
          el('button', { class: 'btn small', type: 'button', icon: 'list', text: 'Medya Raporu…', onclick: () => openReport() }),
        ]));
      }
      group('Canlı sahnede', live);
      group('Yalnız kayıtlı sahnelerde', saved);
    }
    else if (c.id === 'outputs') (c.items || []).forEach((it) => box.appendChild(outputItem(it)));
    else if (c.id === 'refresh' && c.limiter) {
      box.appendChild(el('div', { class: 'preshow-out info' }, [
        el('span', { text: 'Hızı belirleyen ekran' }), el('span', { text: ': ' }),
        user(c.limiter.label), sep(), user(c.limiter.hz + ' Hz'),
      ]));
    }
    if (c.hint) box.appendChild(el('div', { class: 'preshow-fix dim-hint', text: c.hint }));
    return box;
  }

  /* Üst satır (#816): genel durum hapı, kaç denetimin geçtiği, uyarı ve
     hata sayısı, "Şimdi Denetle" ve "?" aynı satırda. Eskiden durum kutusu,
     liste, düğme ve uzun bir açıklama alt alta diziliyordu. */
  let helpOpen = false;
  function header() {
    const el = P().el;
    const n = { ok: 0, warn: 0, fail: 0, info: 0 };
    if (last) last.checks.forEach((c) => { n[c.state] = (n[c.state] || 0) + 1; });
    const tone = !last ? 'off' : last.overall === 'ok' ? 'ok' : last.overall === 'fail' ? 'err' : 'warn';
    const counts = el('span', { class: 'preshow-counts' });
    if (last) {
      counts.appendChild(user(n.ok + ' / ' + last.checks.length));
      counts.appendChild(el('span', { text: ' ' }));
      counts.appendChild(el('span', { text: 'tamam' }));
      if (n.warn) { counts.appendChild(sep()); counts.appendChild(user(String(n.warn))); counts.appendChild(el('span', { text: ' ' })); counts.appendChild(el('span', { text: 'uyarı' })); }
      if (n.fail) { counts.appendChild(sep()); counts.appendChild(user(String(n.fail))); counts.appendChild(el('span', { text: ' ' })); counts.appendChild(el('span', { text: 'hata' })); }
    }
    const help = el('details', { class: 'br-help red-help' }, [
      el('summary', { 'aria-label': tr('Yardım'), title: tr('Yardım'), text: '?' }),
      el('div', { class: 'br-help-body', text: 'Ekranlar, ses, çıkışların kare hızı, sahnenin dosyaları, yedek ve disk. Kare hızı ekran kartının payını gösterir: çıkış ekranın yenileme hızını (kare sınırı varsa onu) tutmuyorsa kart yetişmiyordur. Ayrıntısı olan satıra tıklayın.' }),
    ]);
    if (helpOpen) help.open = true;
    help.addEventListener('toggle', () => { helpOpen = help.open; });
    return el('div', { class: 'br-head preshow-head' }, [
      el('div', { class: 'red-head-l' }, [
        el('span', { class: 'br-pill ' + tone, role: 'status' }, [el('span', { class: 'br-dot' }), el('span', { text: last ? (OVERALL[last.overall] || OVERALL.ok) : 'Denetleniyor…' })]),
        counts,
        help,
      ]),
      el('div', { class: 'preshow-head-r' }, [
        el('button', { class: 'btn small', type: 'button', icon: 'list', text: 'Medya Raporu…', title: tr('Gösterinin kullandığı bütün dosyalar: durum, boyut, nerede; yeniden bağla ve tek klasörde topla'), onclick: () => openReport() }),
        el('button', { class: 'btn small', type: 'button', icon: 'refresh', text: 'Şimdi Denetle', onclick: () => run() }),
      ]),
    ]);
  }

  /* ---- MEDYA RAPORU, YENİDEN BAĞLAMA, TOPLAMA (#1178) ----
     Değişiklikler shared/preshow-refs.js replaceMany ile yazılır (sahneler, kayıtlı
     sahneler, çizelgeler ve klip kopyaları aynı anda); son işlem "Geri Al" ile
     tersine çevrilir (undoMany). Sahnenin genel geri alması çizelgeyi kapsamadığı
     için bu kayıt ayrı tutulur. */
  let lastChanges = null;
  function applyMany(changes) {
    const done = Refs().replaceMany(P().cfg(), changes);
    if (done.length) { lastChanges = done; afterRefsChanged(); }
    return done;
  }
  function undoLast() {
    if (!lastChanges) return 0;
    const n = Refs().undoMany(P().cfg(), lastChanges);
    lastChanges = null;
    if (n) afterRefsChanged();
    P().toast(n ? tr('Son yeniden bağlama geri alındı.') : tr('Geri alınacak değişiklik yok.'), n ? 'ok' : 'warn');
    if (reportBox) refreshReport();
    return n;
  }
  function undoToast(text) {
    P().toast(text, 'ok');
  }
  async function findInFolder() {
    if (!window.api.mediaFindInFolder) return;
    const r = await window.api.mediaFindInFolder();
    if (!r || r.canceled) return;
    if (!r.missing) { P().toast(tr('Eksik video ya da ses dosyası yok.'), 'ok'); return; }
    if (!r.found.length) { P().toast(tr('Seçilen klasörde eşleşen dosya bulunamadı.') + (r.truncated ? ' ' + tr('Klasör çok büyük; daha dar bir klasör seçin.') : ''), 'warn'); return; }
    const list = r.found.slice(0, 12).map((f) => '• ' + f.name).join('\n') + (r.found.length > 12 ? '\n+' + (r.found.length - 12) : '');
    const ok = await confirmed(tr('Eksik dosyaların bu kadarı klasörde bulundu:') + ' ' + r.found.length + ' / ' + r.missing + '\n\n' + list + '\n\n' + tr('Bütün başvurular bulunan dosyalara çevrilsin mi?'), 'Bağla');
    if (!ok) return;
    const done = applyMany(r.found.map((f) => ({ kind: f.kind, from: f.id, to: f.to })));
    undoToast(done.length ? tr('Dosyalar yeniden bağlandı:') + ' ' + done.length + '. ' + tr('Medya Raporu penceresinden geri alınabilir.') : tr('Değişecek başvuru bulunamadı.'));
    if (reportBox) refreshReport();
  }

  let reportBox = null;
  let collecting = false;
  const fmtBytes = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(0, Math.round(n / 1024)) + ' KB');
  async function refreshReport() {
    if (!reportBox || !window.api.mediaReport) return;
    const el = P().el;
    const r = await window.api.mediaReport();
    const body = reportBox.querySelector('.mr-body');
    const sum = reportBox.querySelector('.mr-sum');
    if (!body || !sum) return;
    sum.textContent = '';
    sum.appendChild(el('span', { text: tr('Dosya sayısı:') + ' ' }));
    sum.appendChild(user(String(r.items.length)));
    sum.appendChild(sep());
    sum.appendChild(user(fmtBytes(r.total)));
    sum.appendChild(sep());
    sum.appendChild(el('span', { class: r.missing ? 'mr-bad' : 'mr-good', text: r.missing ? tr('eksik') + ': ' + r.missing : tr('hepsi yerinde') }));
    body.textContent = '';
    if (!r.items.length) body.appendChild(el('div', { class: 'dim-hint', text: tr('Gösteri henüz bir video ya da ses dosyası kullanmıyor.') }));
    const sorted = r.items.slice().sort((a, b) => Number(a.exists) - Number(b.exists) || a.name.localeCompare(b.name));
    for (const it of sorted) {
      const row = el('div', { class: 'mr-row' + (it.exists ? '' : ' missing') }, [
        // Küçük resim: videonun bir karesi (dosya zaten yerel, yalnız başı okunur)
        it.exists && it.kind === 'video' && it.id ? Object.assign(el('video', { class: 'mr-thumb', src: it.id + '#t=1', preload: 'metadata', 'aria-hidden': 'true' }), { muted: true }) : el('span', { class: 'mr-thumb' }),
        el('span', { class: 'mr-kind', text: tr(KIND[it.kind] || it.kind) }),
        el('span', { class: 'mr-name', text: it.name, title: it.path, 'data-user-text': '' }),
        el('span', { class: 'mr-size', text: it.exists ? fmtBytes(it.size) : tr('eksik') }),
        el('span', { class: 'mr-where', text: '×' + it.where.length, title: tr('Geçtiği yer sayısı:') + ' ' + it.where.length }),
      ]);
      if (!it.exists) row.appendChild(el('button', { class: 'btn small', type: 'button', icon: 'search', text: 'Bul…', onclick: () => locate(Object.assign({ where: it.where }, it)).then(refreshReport) }));
      body.appendChild(row);
    }
    const undo = reportBox.querySelector('.mr-undo');
    if (undo) undo.disabled = !lastChanges;
  }
  async function collect() {
    if (collecting || !window.api.mediaCollect) return;
    const rewrite = reportBox && reportBox.querySelector('.mr-rewrite') ? reportBox.querySelector('.mr-rewrite').checked : true;
    const prog = reportBox.querySelector('.mr-prog');
    const cancel = reportBox.querySelector('.mr-cancel');
    collecting = true;
    if (cancel) cancel.hidden = false;
    const off = window.api.onMediaCollectProgress ? window.api.onMediaCollectProgress((p) => {
      if (!prog) return;
      prog.hidden = false;
      prog.value = p.totalBytes > 0 ? p.bytes / p.totalBytes : p.total ? p.done / p.total : 0;
      prog.title = p.done + ' / ' + p.total + ' · ' + (p.name || '');
    }) : null;
    try {
      const r = await window.api.mediaCollect();
      if (!r || r.canceled) return;
      if (r.error === 'empty') { P().toast(tr('Toplanacak dosya yok (eksik dosyalar kopyalanamaz).'), 'warn'); return; }
      if (r.cancelled) { P().toast(tr('Toplama iptal edildi; yarım kalan kopya silindi.'), 'warn'); return; }
      let msg = tr('Dosyalar klasöre kopyalandı:') + ' ' + r.copied + (r.failed && r.failed.length ? ' · ' + tr('kopyalanamayan') + ': ' + r.failed.length : '');
      if (rewrite && r.map && r.map.length) {
        const done = applyMany(r.map);
        msg += ' · ' + tr('başvurular yeni yere çevrildi') + ' (' + done.length + ')';
      }
      P().toast(msg, r.failed && r.failed.length ? 'warn' : 'ok');
    } finally {
      collecting = false;
      if (off) off();
      if (cancel) cancel.hidden = true;
      if (prog) prog.hidden = true;
      refreshReport();
    }
  }
  function openReport() {
    const el = P().el;
    if (reportBox && reportBox.isConnected) return;
    const close = () => { if (collecting) return; reportBox.remove(); reportBox = null; document.removeEventListener('keydown', onEsc, true); };
    const onEsc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
    const rewrite = el('input', { type: 'checkbox', class: 'mr-rewrite', checked: true, 'aria-label': tr('Başvuruları kopyalara çevir') });
    rewrite.checked = true;
    const prog = el('progress', { class: 'mr-prog', max: '1', value: '0' });
    prog.hidden = true;
    const cancel = el('button', { class: 'btn small danger mr-cancel', type: 'button', icon: 'x', text: 'İptal', onclick: () => window.api.mediaCollectCancel && window.api.mediaCollectCancel() });
    cancel.hidden = true;
    reportBox = el('div', { class: 'ask-backdrop mr-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': tr('Medya Raporu') }, [
      el('div', { class: 'ask-panel mr-panel' }, [
        el('div', { class: 'mr-head' }, [
          el('div', { class: 'ask-title', text: 'Medya Raporu' }),
          el('button', { class: 'btn small', type: 'button', icon: 'x', title: tr('Kapat (Esc)'), onclick: close }),
        ]),
        el('div', { class: 'mr-sum' }),
        el('div', { class: 'mr-body' }),
        el('div', { class: 'mr-foot' }, [
          el('button', { class: 'btn small', type: 'button', icon: 'folder-open', text: 'Klasörde Ara…', title: tr('Eksik dosyaları seçilen klasörde adıyla ara ve bağla'), onclick: () => findInFolder() }),
          el('button', { class: 'btn small mr-undo', type: 'button', icon: 'undo', text: 'Geri Al', title: tr('Son yeniden bağlamayı ya da toplamanın başvuru değişikliğini geri al'), onclick: () => undoLast() }),
          el('span', { class: 'mr-gap' }),
          el('label', { class: 'mr-check' }, [rewrite, el('span', { text: 'Başvuruları kopyalara çevir' })]),
          el('button', { class: 'btn small primary', type: 'button', icon: 'download', text: 'Topla…', title: tr('Kullanılan bütün video ve ses dosyalarını seçilen klasöre kopyala'), onclick: () => collect() }),
          cancel,
        ]),
        prog,
        el('div', { class: 'ctrl settings-io-note', text: 'Yalnız gösterinin kullandığı dosyalar listelenir ve kopyalanır; kitaplık öğeleri (logo, yazı tipi, kitaplık videoları) uygulamanın klasöründe kalır. Çakışan adlar numaralanır, var olan dosyanın üzerine yazılmaz.' }),
      ]),
    ]);
    reportBox.addEventListener('mousedown', (e) => { if (e.target === reportBox) close(); });
    document.addEventListener('keydown', onEsc, true);
    document.body.appendChild(reportBox);
    refreshReport();
  }

  function panel() {
    const el = P().el;
    ensureTimer();
    if (!last) run();
    const nodes = [header()];
    if (last) {
      const list = el('ul', { class: 'preshow-list' });
      last.checks.forEach((c) => {
        const more = !!((c.items && c.items.length) || c.hint);
        const isOpen = more && open.has(c.id);
        const row = el('li', { class: 'preshow-row ' + c.state + (more ? ' has-more' : '') }, [
          el('span', { class: 'preshow-icon', icon: ICON[c.state] || 'info', 'aria-hidden': 'true' }),
          el('span', { class: 'preshow-text', text: c.text }),
        ]);
        (c.parts || []).forEach((p) => { row.appendChild(sep()); row.appendChild(user(p)); });
        if (more) {
          const toggle = () => { if (open.has(c.id)) open.delete(c.id); else open.add(c.id); P().rerender(); };
          row.appendChild(el('button', {
            class: 'icon-btn small preshow-more', type: 'button', icon: isOpen ? 'chevron-up' : 'chevron-down',
            title: tr(isOpen ? 'Ayrıntıları Gizle' : 'Ayrıntılar'), 'aria-expanded': isOpen ? 'true' : 'false',
            'aria-controls': 'preshow-detail-' + c.id, onclick: (e) => { e.stopPropagation(); toggle(); },
          }));
          row.addEventListener('click', toggle);
        }
        list.appendChild(row);
        if (isOpen) list.appendChild(el('li', { class: 'preshow-detail-row' }, [detail(c)]));
      });
      nodes.push(list);
    }
    return el('div', { class: 'preshow-panel' }, nodes);
  }

  window.SVPreshowPanel = { panel, run, openReport, findInFolder, _undoLast: undoLast };
})();
