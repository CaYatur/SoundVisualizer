/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNELERİ TAŞIMA. Dışa aktarma hep bütün sahneleri tek dosyaya yazıyor, içe
   aktarma tek dosyadaki her şeyi sormadan ekliyordu. Burada ikisi de seçmeli:
   dışa aktarırken hangi sahneler ve tek dosya mı ayrı dosyalar mı; içe
   aktarırken birden çok dosya, içlerinden hangi sahneler ve aynı adlı sahnede
   ne olacağı. Dosya biçimi aynı ({ type: 'sv-scenes', version: 1, scenes }):
   eski dosyalar açılır, yeni dosyaları eski sürüm de açar. */
(function () {
  const tr = (s) => (typeof window !== 'undefined' && window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s) || s;
  const fill = (s, o) => Object.keys(o).reduce((t, k) => t.replace('{' + k + '}', String(o[k])), tr(s));

  // ---- saf kısım (testler tarayıcısız çağırıyor) ----
  const pack = (scenes) => ({ type: 'sv-scenes', version: 1, scenes });
  const nameKey = (s) => String(s || '').trim().toLocaleLowerCase('tr');

  /* Sahne adından dosya adı: Windows'ta yasak karakterler ve adlar elenir,
     aynı ad ikinci kez gelirse numara alır. `taken` küçük harfli adların kümesi. */
  function fileName(name, taken) {
    let base = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '');
    if (!base || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base.split('.')[0])) base = ('sahne ' + base).trim();
    let out = base;
    for (let n = 2; taken && taken.has(out.toLowerCase()); n++) out = base + ' (' + n + ')';
    if (taken) taken.add(out.toLowerCase());
    return out + '.json';
  }

  /* Seçilen dosyalar: [{ name, ok, data, error }] → bulunan sahneler ve okunamayanlar.
     Dosya bir sahne listesi, { scenes } (tam ayar dosyası da olabilir) ya da tek sahne. */
  function collect(files) {
    const found = [];
    const bad = [];
    for (const f of files || []) {
      const d = f && f.ok ? f.data : null;
      const list = Array.isArray(d) ? d : d && Array.isArray(d.scenes) ? d.scenes : d && d.data && typeof d.data === 'object' ? [d] : [];
      const good = list.filter((s) => s && s.data && typeof s.data === 'object' && !Array.isArray(s.data));
      if (!good.length) { bad.push((f && f.name) || '?'); continue; }
      for (const s of good) found.push({ file: f.name || '', scene: s, pack: f.pack || '' });
    }
    return { found, bad };
  }

  const size = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB');

  function uniqueName(name, taken) {
    let out = name;
    for (let n = 2; taken.has(nameKey(out)); n++) out = name + ' (' + n + ')';
    taken.add(nameKey(out));
    return out;
  }

  /* Listeye ekler. mode: 'keep' aynı adlıyı numaralayıp ekler; 'replace' aynı
     adlı ilk sahnenin (inScope verilirse yalnız o gruptakilerin) görünümünü değiştirir (kimliği ve yeri kalır: çizelge ve
     klip destesi bağlantıları bozulmaz). Yeni sahne kendi kimliğini korur; o
     kimlik doluysa yenisini alır. Girdi listesi değişmez. */
  function merge(existing, picked, o) {
    const list = (existing || []).slice();
    const ids = new Set(list.map((s) => s && s.id));
    const taken = new Set(list.map((s) => nameKey(s && s.name)));
    const done = new Set(); // bu turda yazılan adlar: iki dosyadaki aynı ad birbirini ezmesin
    let added = 0;
    let replaced = 0;
    for (const s of picked || []) {
      const name = String(s.name || '').trim() || o.fallbackName;
      const at = o.mode === 'replace' && !done.has(nameKey(name)) ? list.findIndex((x) => x && nameKey(x.name) === nameKey(name) && (!o.inScope || o.inScope(x))) : -1;
      if (at >= 0) {
        list[at] = Object.assign({}, list[at], { data: s.data });
        done.add(nameKey(name));
        replaced++;
        continue;
      }
      const id = /^[\w-]{1,64}$/.test(String(s.id || '')) && !ids.has(s.id) ? s.id : o.uid();
      ids.add(id);
      const free = uniqueName(name, taken);
      done.add(nameKey(free));
      list.push({ id, name: free, createdAt: s.createdAt || o.now, data: s.data });
      added++;
    }
    return { list, added, replaced };
  }

  // ---- pencere ----
  /* items: [{ label, meta, swatch, on }]; choices: [[değer, ad, açıklama]].
     Söz verir: { picked: [sıra], choice } ya da null (vazgeçildi). */
  function pick(el, o) {
    return new Promise((resolve) => {
      const on = o.items.map((x) => x.on !== false);
      let choice = o.choices ? o.choices[0][0] : null;
      const back = document.activeElement;
      const close = (v) => {
        document.removeEventListener('keydown', onKey, true);
        backdrop.remove();
        if (back && back.isConnected && back.focus) back.focus();
        resolve(v);
      };
      const okBtn = el('button', { class: 'btn primary', type: 'button', onclick: () => close({ picked: on.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), choice }) });
      const count = el('span', { class: 'sio-count', role: 'status' });
      const boxes = o.items.map((x, i) => el('input', { type: 'checkbox', onchange: (e) => { on[i] = e.target.checked; sync(); } }));
      const allBtn = el('button', { class: 'btn ghost small', type: 'button', onclick: () => { const v = on.some((x) => !x); on.fill(v); sync(); } });
      const choiceBox = o.choices ? el('div', { class: 'sio-choices', role: 'radiogroup', 'aria-label': o.choiceTitle },
        [el('div', { class: 'sio-choice-title', text: o.choiceTitle })].concat(o.choices.map(([v, label, note], i) => {
          const r = el('input', { type: 'radio', name: 'sioChoice', onchange: () => { choice = v; } });
          r.checked = !i;
          return el('label', { class: 'sio-choice' }, [r, el('span', {}, [el('b', { text: label }), el('small', { text: note })])]);
        }))) : null;
      function sync() {
        const n = on.filter(Boolean).length;
        boxes.forEach((b, i) => { b.checked = on[i]; });
        count.textContent = fill('{n} / {t} sahne seçili', { n, t: on.length });
        allBtn.textContent = tr(on.every(Boolean) ? 'Seçimi Temizle' : 'Tümünü Seç');
        okBtn.textContent = o.okText(n);
        okBtn.disabled = !n;
        if (choiceBox && o.choiceNeeds) choiceBox.hidden = !o.choiceNeeds(on);
      }
      const panel = el('div', { class: 'ask-panel sio-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, [
        el('div', { class: 'ask-title', text: o.title }),
        o.note ? el('div', { class: 'sio-note', text: o.note }) : null,
        el('div', { class: 'sio-head' }, [count, allBtn]),
        el('div', { class: 'sio-list' }, o.items.map((x, i) => el('label', { class: 'sio-item' }, [
          boxes[i],
          el('span', { class: 'sio-swatch', style: 'background:' + x.swatch }),
          el('span', { class: 'sio-text' }, [el('b', { text: x.label }), el('small', { text: x.meta })]),
        ]))),
        choiceBox,
        el('div', { class: 'ask-actions' }, [el('button', { class: 'btn ghost', type: 'button', text: tr('Vazgeç'), onclick: () => close(null) }), okBtn]),
      ]);
      const backdrop = el('div', { class: 'ask-backdrop' }, [panel]);
      const onKey = (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); return; }
        if (e.key !== 'Tab') return;
        const f = [...panel.querySelectorAll('button:not([disabled]), input')].filter((x) => x.getClientRects().length);
        const a = document.activeElement;
        if (e.shiftKey ? a === f[0] || !panel.contains(a) : a === f[f.length - 1] || !panel.contains(a)) {
          e.preventDefault();
          (e.shiftKey ? f[f.length - 1] : f[0]).focus();
        }
      };
      backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) close(null); });
      document.body.appendChild(backdrop);
      document.addEventListener('keydown', onKey, true);
      sync();
      okBtn.focus();
    });
  }

  /* host: { el, scenes(), toast, summary(scene), swatch(scene), uid, migrate } */
  async function runExport(scenes, host) {
    let list = scenes;
    let mode = 'one';
    // Sahneler dosya kullanıyorsa onlarla birlikte paketlenebilir (#449)
    let plan = null;
    try { plan = window.api.scenePackPlan ? await window.api.scenePackPlan(scenes) : null; } catch { plan = null; }
    const canPack = !!(plan && plan.ok && plan.files > 0);
    if (scenes.length > 1 || canPack) {
      const r = await pick(host.el, {
        title: tr('Sahneleri Dışa Aktar'),
        items: scenes.map((s) => ({ label: tr(s.name || 'Sahne'), meta: host.summary(s), swatch: host.swatch(s), on: !host.preselect || host.preselect(s) })),
        okText: (n) => fill('Dışa Aktar ({n})', { n }),
        choiceTitle: tr('Dosyalar'),
        choices: [
          ['one', tr('Tek dosya'), tr(canPack ? 'Yalnız sahne ayarları; kullandıkları dosyalar girmez' : 'Seçilen sahneler bir dosyada')],
          scenes.length > 1 ? ['each', tr('Her sahne ayrı dosya'), tr('Seçtiğiniz klasöre, sahnenin adıyla')] : null,
          canPack ? ['pack', tr('Dosyalarıyla paket'), fill('Videolar, logolar, presetler, yazı tipleri ve dokular da pakette; başka bilgisayarda eksiksiz açılır. En çok {s}', { s: size(plan.bytes) })] : null,
        ].filter(Boolean),
        choiceNeeds: (on) => canPack || on.filter(Boolean).length > 1,
      });
      if (!r) return;
      list = r.picked.map((i) => scenes[i]);
      mode = r.choice === 'each' && list.length < 2 ? 'one' : r.choice;
    }
    let res;
    if (mode === 'pack') {
      host.toast(tr('Paket hazırlanıyor…'), 'info');
      res = await window.api.scenePackExport({ scenes: list, name: list.length === 1 ? fileName(tr(list[0].name || 'Sahne')) : 'sahneler' });
    } else if (mode === 'each') {
      const taken = new Set();
      res = await window.api.exportJsonMany(list.map((s) => ({ name: fileName(tr(s.name || 'Sahne'), taken), data: pack([s]) })));
    } else {
      res = await window.api.exportJson(list.length === 1 ? fileName(tr(list[0].name || 'Sahne')) : 'sahneler.json', pack(list));
    }
    if (!res || res.canceled) return;
    if (!res.ok) { host.toast(tr('Dışa aktarılamadı:') + ' ' + (res.error || ''), 'err'); return; }
    host.toast(fill('{n} sahne dışa aktarıldı.', { n: list.length }), 'ok');
  }

  /* Dönen: yeni sahne listesi ya da null (değişiklik yok). Liste host.scenes() ile her
     seferinde yeniden okunur: pencere açıkken kumandadan kaydedilen sahne kaybolmasın. */
  async function runImport(host) {
    const r = await window.api.importJsonMany('Sahneleri İçe Aktar');
    if (!r || r.canceled) return null;
    if (!r.ok) { host.toast(tr('İçe aktarılamadı:') + ' ' + (r.error || ''), 'err'); return null; }
    const { found, bad } = collect(r.files);
    const newer = r.files.some((f) => f && f.newer);
    const badText = newer ? tr('Bu paket daha yeni bir sürümle hazırlanmış. Açmak için uygulamayı güncelleyin.') : bad.length ? tr('Sahne bulunamayan dosyalar:') + ' ' + bad.slice(0, 4).join(', ') + (bad.length > 4 ? ' …' : '') : '';
    if (!found.length) { host.toast(badText || tr('Dosyada sahne bulunamadı.'), 'warn'); return null; }
    // Eski sürümden gelen sahne de katman listesi olsun (#905); özet de bundan sonra doğru
    found.forEach((x) => host.migrate(x.scene.data));
    const have = new Set(host.scenes().filter((s) => s && (!host.inScope || host.inScope(s))).map((s) => nameKey(s.name)));
    const clash = found.map((x) => have.has(nameKey(x.scene.name)));
    let picked = found.map((x) => x.scene);
    let mode = 'keep';
    if (found.length > 1 || clash[0]) {
      const many = r.files.length > 1;
      const c = await pick(host.el, {
        title: tr('Sahneleri İçe Aktar'),
        note: badText,
        items: found.map((x, i) => ({
          label: tr(x.scene.name || 'İçe Aktarılan'),
          meta: [host.summary(x.scene), many ? x.file : '', clash[i] ? tr('Bu adda bir sahne var') : ''].filter(Boolean).join(' · '),
          swatch: host.swatch(x.scene),
        })),
        okText: (n) => fill('İçe Aktar ({n})', { n }),
        choiceTitle: tr('Aynı adlı sahneler'),
        choices: [
          ['keep', tr('İkisini de tut'), tr('Gelen sahne numaralı bir adla eklenir')],
          ['replace', tr('Var olanı değiştir'), tr('Listedeki sahnenin görünümü dosyadakiyle değişir; geri alınamaz')],
        ],
        choiceNeeds: (on) => on.some((v, i) => v && clash[i]),
      });
      if (!c) return null;
      picked = c.picked.map((i) => found[i].scene);
      if (c.picked.some((i) => clash[i])) mode = c.choice;
    }
    // Seçilen sahnelerin paketleri: dosyalar kitaplıklara, sahneler bu makinenin yollarıyla
    for (const token of new Set(found.filter((x) => x.pack && picked.includes(x.scene)).map((x) => x.pack))) {
      host.toast(tr('Paketin dosyaları açılıyor…'), 'info');
      const p = await window.api.scenePackRestore(token);
      if (!p || !p.ok) { host.toast(tr('İçe aktarılamadı:') + ' ' + ((p && p.error) || ''), 'err'); return null; }
      const local = found.filter((x) => x.pack === token);
      local.forEach((x, i) => { const s = p.scenes[i]; if (s && s.data) { host.migrate(s.data); x.scene.data = s.data; } });
      if (p.counts && p.counts.skipped) host.toast(fill('{n} öğe okunamadı ve atlandı.', { n: p.counts.skipped }), 'warn');
    }
    const m = merge(host.scenes(), picked, { mode, inScope: host.inScope, uid: host.uid, now: Date.now(), fallbackName: tr('İçe Aktarılan') });
    const parts = [];
    if (m.added) parts.push(fill('{n} sahne eklendi.', { n: m.added }));
    if (m.replaced) parts.push(fill('{n} sahne değiştirildi.', { n: m.replaced }));
    if (badText) parts.push(badText);
    host.toast(parts.join(' '), badText ? 'warn' : 'ok');
    return m.list;
  }

  const api = { pack, fileName, collect, merge, pick, runExport, runImport };
  if (typeof window !== 'undefined') window.SVSceneIO = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
