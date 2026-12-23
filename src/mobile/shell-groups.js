/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* SAHNE GRUPLARI SAYFASI: oluştur, adlandır, sürükleyerek sırala, sil, sahne taşı. Kurallar
   masaüstüyle ortak (src/shared/scene-groups.js). Hedef telefonsa ayarın kopyasına yazılır;
   PC ise tek işlem gider (`scene.groups`) ve PC kendi listesine uygular: bütün sahne listesi
   bağlantıdan geçmez, liste PC'nin ayar olayıyla döner. */
(function () {
  const S = window.SVShell;
  const { h, icon, A } = S;
  const G = window.SVSceneGroups;
  const tr = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);
  const cfg = () => A().config.get() || {};
  const onPc = () => !!(A().target && A().target.get && A().target.get().target === 'pc');

  function nameOf(c, id) {
    const gs = G.list(c);
    const i = gs.findIndex((g) => g.id === id);
    return i < 0 ? '' : gs[i].name || tr('Grup') + ' ' + G.letter(i);
  }
  /** Bir işi ayarın üzerinde yapar; dönen: değişti mi. (Testler doğrudan çağırıyor.) */
  function applyTo(c, a) {
    if (a.action === 'add') return G.add(c, a.id, a.name);
    if (a.action === 'rename') return G.rename(c, a.id, a.name);
    if (a.action === 'remove') return !!G.remove(c, a.id);
    if (a.action === 'order') return G.order(c, a.ids, (id) => nameOf(c, id));
    if (a.action === 'assign') return G.assign(c, a.ids, a.id) > 0;
    return false;
  }
  async function run(a) {
    if (onPc()) {
      const r = await A().pc.request('scene.groups', a);
      if (r && r.ok) return true;
      const code = (r && r.error) || '';
      S.toast(code === 'unknown-op' ? 'PC\'deki sürüm sahne gruplarını telefondan düzenleyemiyor. PC uygulamasını güncelleyin.'
        : S.pcErrText(code) || 'PC değişikliği uygulamadı.');
      return false;
    }
    const cur = cfg();
    const c = { sceneGroups: cur.sceneGroups, scenes: (cur.scenes || []).map((s) => (s ? Object.assign({}, s) : s)) };
    if (!applyTo(c, a)) return false;
    A().config.patch({ sceneGroups: c.sceneGroups, scenes: c.scenes });
    return true;
  }

  async function create(ctx) {
    const c = cfg();
    const gs = G.list(c);
    const used = new Set(gs.map((g) => nameOf(c, g.id)));
    let i = gs.length;
    while (used.has(tr('Grup') + ' ' + G.letter(i))) i++;
    const name = await S.prompt(tr('Yeni sahne grubu'), tr('Grup') + ' ' + G.letter(i), tr('Oluştur'));
    if (!name) return;
    const id = 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    if (await run({ action: 'add', id, name })) ctx.refresh();
  }
  async function rename(id, ctx) {
    const was = nameOf(cfg(), id);
    const name = await S.prompt(tr('Grubu yeniden adlandır'), was, tr('Kaydet'));
    if (name && name !== was && await run({ action: 'rename', id, name })) ctx.refresh();
  }
  async function remove(id, ctx) {
    const c = cfg();
    const to = G.heir(c, id);
    if (!to) return;
    const n = G.scenesOf(c, id).length;
    const text = tr('Bu sahne grubu silinecek.') + ' (' + nameOf(c, id) + ')'
      + (n ? ' ' + tr('Sahneleri silinmez; şu gruba taşınır:') + ' ' + nameOf(c, to) + ' (' + n + ')' : '');
    if (await S.confirm(text, 'Sil', true) && await run({ action: 'remove', id })) ctx.refresh();
  }
  async function moveTo(ids, id) {
    if (!await run({ action: 'assign', id, ids })) return false;
    S.toast(tr('{n} sahne taşındı:').replace('{n}', String(ids.length)) + ' ' + nameOf(cfg(), id));
    return true;
  }
  /** Kitaplık'taki sahne menüsünden: grubu seçtirir ve taşır. */
  async function askMove(sc) {
    const c = cfg();
    const from = G.groupOf(c, sc);
    const opts = G.list(c).filter((g) => g.id !== from).map((g) => [g.id, nameOf(c, g.id)]);
    const v = await S.choose(tr('Gruba taşı'), opts, '');
    return v ? moveTo([sc.id], v) : false;
  }

  // ---- başka gruptan sahne seçme: işaretle, sonra tek seferde taşı ----
  function movePage(id) {
    const picked = new Set();
    return {
      size: 'full',
      title: () => tr('Bu gruba sahne taşı'),
      subtitle: () => nameOf(cfg(), id),
      onConfig(ctx) { ctx.refresh(); },
      render(body, ctx) {
        const c = cfg();
        const list = (c.scenes || []).filter((s) => s && G.groupOf(c, s) !== id);
        for (const x of Array.from(picked)) if (!list.some((s) => s.id === x)) picked.delete(x);
        if (!list.length) { body.appendChild(h('div', { class: 'empty', text: 'Başka grupta sahne yok.' })); return; }
        const label = () => tr('Taşı ({n})').replace('{n}', String(picked.size));
        const go = h('button', {
          class: 'btn primary block', disabled: picked.size ? null : true, text: label(),
          onclick: async () => { go.disabled = true; if (await moveTo(Array.from(picked), id)) ctx.pop(); else ctx.refresh(); },
        });
        body.appendChild(go);
        body.appendChild(h('div', { class: 'layer-list' }, list.map((s) => {
          const mark = h('span', { class: 'group-mark', 'aria-hidden': 'true' }, picked.has(s.id) ? [icon('check')] : []);
          const row = h('button', { class: 'row group-scene' + (picked.has(s.id) ? ' sel' : ''), role: 'checkbox', 'aria-checked': picked.has(s.id) ? 'true' : 'false' }, [
            mark,
            h('span', { class: 'row-text' }, [
              h('span', { class: 'row-title', text: s.name || tr('Sahne') }),
              h('span', { class: 'row-sub', text: nameOf(c, G.groupOf(c, s)) }),
            ]),
          ]);
          row.addEventListener('click', () => {
            const on = !picked.has(s.id);
            if (on) picked.add(s.id); else picked.delete(s.id);
            row.classList.toggle('sel', on);
            row.setAttribute('aria-checked', on ? 'true' : 'false');
            mark.replaceChildren(...(on ? [icon('check')] : []));
            go.disabled = !picked.size;
            go.textContent = label();
          });
          return row;
        })));
      },
    };
  }

  function page() {
    return {
      size: 'full',
      title: 'Sahne grupları',
      onConfig(ctx) { ctx.refresh(); },
      render(body, ctx) {
        const c = cfg();
        const gs = G.list(c);
        const many = gs.length > 1;
        body.appendChild(h('button', { class: 'btn primary block', onclick: () => create(ctx) }, [icon('plus'), 'Yeni sahne grubu']));
        const box = h('div', { class: 'layer-list', role: 'list', 'aria-label': 'Sahne grupları' });
        for (const g of gs) {
          const nm = nameOf(c, g.id);
          const n = G.scenesOf(c, g.id).length;
          const btn = (ic, label, fn) => h('button', { class: 'iconbtn', 'aria-label': tr(label) + ': ' + nm, title: label, onclick: fn }, [icon(ic)]);
          const grip = many ? h('span', { class: 'grip', 'aria-hidden': 'true' }, [icon('grip')]) : null;
          const row = h('div', { class: 'row', role: 'listitem', 'data-group': g.id }, [
            h('button', { class: 'row-main', 'aria-label': tr('Bu gruba sahne taşı') + ': ' + nm, onclick: () => ctx.push(movePage(g.id)) }, [
              h('div', { class: 'row-text' }, [
                h('div', { class: 'row-title', text: nm }),
                h('div', { class: 'row-sub', text: tr('{n} sahne').replace('{n}', String(n)) }),
              ]),
            ]),
            btn('pencil', 'Grubu yeniden adlandır', () => rename(g.id, ctx)),
            many ? btn('trash', 'Grubu sil (sahneleri silinmez)', () => remove(g.id, ctx)) : null,
            grip,
          ]);
          if (grip) {
            S.dragRow(grip, row, async (from, to) => {
              const ids = gs.map((x) => x.id);
              ids.splice(to, 0, ids.splice(from, 1)[0]);
              await run({ action: 'order', ids });
              ctx.refresh();
            });
          }
          box.appendChild(row);
        }
        body.appendChild(box);
        body.appendChild(h('div', { class: 'hint', text: many
          ? 'Bir gruba dokununca başka gruplardan sahne taşıyabilirsiniz. Sıralamak için tutamaktan sürükleyin.'
          : 'Her etkinliğin sahnelerini kendi grubunda tutun. Var olan sahneler ilk gruptadır.' }));
      },
    };
  }

  window.SVShellGroups = Object.freeze({ page, askMove, applyTo, nameOf });
})();
