/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* KUMANDA VE KLAVYEYLE GEZİNME (Android TV; telefona takılan klavye ve oyun kolu da).

   - Yön tuşları o yöndeki en yakın düğmeye gider; açık bir iletişim kutusu varsa onun içinde
     kalır. O yönde düğme yoksa sayfa kayar.
   - Tamam basar; basılı tutmak uzun dokunuştur. Kaydırıcıda sol ve sağ değeri değiştirir.
     Sıralama tutamacında Tamam satırı tutar, yukarı ve aşağı taşır, Tamam bırakır.
   - Kabuk sayfaları kendini yeniden çiziyor: odak, silinen düğmenin yerindeki düğmeye geçer.
   - Odak çerçevesi yalnız tuşla gezilirken görünür (`keys` sınıfı); dokunuş onu kaldırır.
   - Televizyonda denetimler bir süre tuşa basılmayınca gizlenir, herhangi bir tuş geri getirir. */
(function (root, make) {
  const api = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.document && root.SVShell) api.start(root);
})(typeof window !== 'undefined' ? window : null, function () {
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const IDLE_MS = 15000;
  const FOCUSABLE = 'button, input, textarea, select, a[href], [tabindex="0"], .grip';

  /** `from` kutusundan `dir` yönündeki en uygun kutunun sırası; yoksa -1.
      Kutular { left, top, right, bottom }. Hizada olan, uzakta da olsa çaprazdakine yeğlenir. */
  function pick(from, rects, dir) {
    const [dx, dy] = dir;
    let best = -1;
    let score = Infinity;
    rects.forEach((r, i) => {
      if (!r) return;
      // Merkezi o yönde ve kutusu gerçekten ötede olmalı (iç içe ve aynı satırdaki düğmeler elenir)
      const ahead = dx ? dx * ((r.left + r.right) - (from.left + from.right)) / 2 : dy * ((r.top + r.bottom) - (from.top + from.bottom)) / 2;
      const gap = dx > 0 ? r.left - from.right : dx < 0 ? from.left - r.right : dy > 0 ? r.top - from.bottom : from.top - r.bottom;
      const size = dx ? Math.min(r.right - r.left, from.right - from.left) : Math.min(r.bottom - r.top, from.bottom - from.top);
      if (ahead <= 1 || gap < -size / 2) return;
      const side = dx ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
      const off = dx ? Math.abs((r.top + r.bottom) - (from.top + from.bottom)) / 2 : Math.abs((r.left + r.right) - (from.left + from.right)) / 2;
      const s = Math.max(0, gap) + side * 3 + (side > 0 ? 60 : 0) + off * 0.25;
      if (s < score) { score = s; best = i; }
    });
    return best;
  }

  /** Verilen kutunun yerine en yakın kutu (silinen düğmenin yerine). */
  function nearest(at, rects) {
    let best = -1;
    let score = Infinity;
    rects.forEach((r, i) => {
      if (!r) return;
      const s = Math.hypot((r.left + r.right - at.left - at.right) / 2, (r.top + r.bottom - at.top - at.bottom) / 2);
      if (s < score) { score = s; best = i; }
    });
    return best;
  }

  function start(win) {
    const doc = win.document;
    const S = win.SVShell;
    const TV = !!(win.__SV_ANDROID && win.__SV_ANDROID.tv);
    const shell = () => doc.getElementById('sv-shell');
    let on = false; // tuşla geziliyor
    let last = null; // son odağın yeri: { left, top, right, bottom, sheet }
    let grabbed = null; // tutulan sıralama satırı
    let pressed = null; // Tamam basılıyken düğme
    let idle = 0;
    let opener = null; // sayfayı açan düğme: kapanınca odak ona döner
    let seen = false; // açık sayfaya odak bir kez taşındı

    const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
    function scope() {
      const root = shell();
      if (!root) return null;
      const d = root.querySelectorAll('.dialog-scrim');
      return d.length ? d[d.length - 1] : root;
    }
    function usable(el) {
      if (el.disabled || el.type === 'file' || el.closest('[inert]')) return false;
      if (el.checkVisibility ? !el.checkVisibility({ visibilityProperty: true }) : !el.offsetParent) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    }
    function list(within) { return within ? Array.from(within.querySelectorAll(FOCUSABLE)).filter(usable) : []; }
    const current = () => { const a = doc.activeElement; const s = scope(); return a && a !== doc.body && s && s.contains(a) && usable(a) ? a : null; };

    function remember(el) {
      last = Object.assign(box(el), { sheet: !!el.closest('.sheet') });
      if (!last.sheet && !el.closest('.dialog-scrim')) opener = el;
    }
    function focus(el) {
      if (!el) return false;
      if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      // Kenardaki satır, yapışık başlığın ya da alt düğmelerin altında kalmasın
      const b = el.closest('.sheet-body');
      if (b) {
        const r = el.getBoundingClientRect();
        const v = b.getBoundingClientRect();
        if (r.top < v.top + 24) b.scrollTop -= v.top + 24 - r.top;
        else if (r.bottom > v.bottom - 24) b.scrollTop += r.bottom - v.bottom + 24;
      }
      remember(el);
      return true;
    }
    /** Odak yoksa: yeni açılan sayfanın ya da kutunun ilk denetimi, yoksa son yerin yakını. */
    function settle() {
      const s = scope();
      if (!s) return;
      const sheet = s.querySelector('.sheet');
      if (s !== shell()) {
        focus(s.querySelector('.btn.primary') || list(s)[0]);
        return;
      }
      if (sheet && !(last && last.sheet)) {
        const body = list(sheet.querySelector('.sheet-body'));
        if (focus(body[0] || list(sheet)[0])) return;
      }
      const all = list(sheet && last && last.sheet ? sheet : s);
      if (!all.length) return;
      const i = last ? nearest(last, all.map(box)) : -1;
      focus(all[i] || s.querySelector('.nav button.on') || all[0]);
    }
    function enter() {
      if (on) return;
      on = true;
      shell().classList.add('keys');
    }
    function leave() {
      if (!on) return;
      on = false;
      drop();
      shell().classList.remove('keys');
    }
    function drop() { if (grabbed) { grabbed.classList.remove('held'); grabbed = null; } }

    /* Satırı bir yer taşır. Sayfa yeniden çizildiği için tutamaç sırayla yeniden bulunur. */
    function moveRow(d) {
      const row = grabbed.closest('.row, [role="listitem"]') || grabbed.parentNode;
      const boxEl = row.parentNode;
      const rows = Array.from(boxEl.children);
      const from = rows.indexOf(row);
      const to = from + d;
      if (!grabbed.svMove || to < 0 || to >= rows.length) return;
      const cls = boxEl.className;
      const nth = Array.from(shell().getElementsByClassName(cls)).indexOf(boxEl);
      grabbed.svMove(from, to);
      win.requestAnimationFrame(() => {
        const b2 = shell().getElementsByClassName(cls)[Math.max(0, nth)];
        const next = b2 && b2.children[to] && b2.children[to].querySelector('.grip');
        if (grabbed) grabbed.classList.remove('held');
        grabbed = next || null;
        if (next) { next.classList.add('held'); focus(next); }
      });
    }

    function scrollBy(dir) {
      const b = scope() && (scope().querySelector('.sheet-body') || scope().querySelector('.dialog'));
      if (!b || !dir[1]) return;
      b.scrollTop += dir[1] * Math.round(b.clientHeight * 0.4);
    }
    function go(dir) {
      const cur = current();
      if (!cur) { settle(); return; }
      const all = list(scope()).filter((el) => el !== cur && !cur.contains(el) && !el.contains(cur));
      const sheet = cur.closest('.sheet');
      // Dikeyde önce açık sayfanın içi: listenin görünmeyen satırı, sayfanın dışındaki düğmeden önce gelir
      if (sheet && dir[1]) {
        const inside = all.filter((el) => sheet.contains(el));
        const i = pick(box(cur), inside.map(box), dir);
        if (i >= 0) focus(inside[i]); else scrollBy(dir);
        return;
      }
      const i = pick(box(cur), all.map(box), dir);
      if (i >= 0) focus(all[i]);
    }

    const pointer = (el, type) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new win.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    };
    const isText = (el) => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(range|checkbox|radio|button|color)$/.test(el.type)));

    function rest() {
      win.clearTimeout(idle);
      if (TV) idle = win.setTimeout(hide, IDLE_MS);
    }
    function hide() {
      const st = S.state();
      if (!st.ready || st.sheet || st.fullscreen || scope() !== shell()) { rest(); return; }
      S.fullscreen(true);
    }

    function down(e) {
      if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
      const dir = DIR[e.key];
      const ok = e.key === 'Enter';
      if (!shell()) return;
      if (!dir && !ok) { rest(); return; }
      rest();
      if (S.state().fullscreen) {
        // Gizli denetimleri tuş yalnız geri getirir, basmaz
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) { S.fullscreen(false); enter(); if (!current()) settle(); }
        return;
      }
      const cur = current();
      if (ok) {
        if (!cur || isText(cur) || !on) { if (on && !cur) { e.preventDefault(); settle(); } return; }
        e.preventDefault();
        if (e.repeat) return;
        if (cur.classList.contains('grip')) {
          if (grabbed) drop(); else { grabbed = cur; cur.classList.add('held'); }
          return;
        }
        pressed = cur;
        pointer(cur, 'pointerdown');
        return;
      }
      if (isText(cur) && dir[0]) return;
      if (cur && cur.type === 'range' && dir[0]) return; // tarayıcı değeri değiştirir
      e.preventDefault();
      enter();
      if (grabbed) { if (dir[1]) moveRow(dir[1]); return; }
      go(dir);
    }
    function up(e) {
      if (e.key !== 'Enter' || !pressed) return;
      e.preventDefault();
      const el = pressed;
      pressed = null;
      pointer(el, 'pointerup');
      if (el.isConnected) { remember(el); el.click(); }
    }
    win.addEventListener('keydown', down, true);
    win.addEventListener('keyup', up, true);
    win.addEventListener('pointerdown', (e) => { if (e.isTrusted) { leave(); rest(); } }, true);

    // Odaktaki düğme silindi ya da yeni bir sayfa açıldı
    let timer = 0;
    const watcher = new win.MutationObserver(() => {
      if (!on || timer) return;
      timer = win.setTimeout(() => {
        timer = 0;
        if (!on || grabbed || S.state().fullscreen) return;
        const st = S.state();
        const cur = current();
        if (!st.sheet && last && last.sheet) {
          last.sheet = seen = false;
          if (scope() === shell() && opener && opener.isConnected && usable(opener)) { focus(opener); return; }
        }
        if (cur && !(st.sheet && scope() === shell() && !cur.closest('.sheet') && !seen)) { seen = st.sheet; return; }
        seen = st.sheet;
        settle();
      }, 60);
    });

    // Bu betik belgeden önce çalışır; kabuk ayar yüklenince hazır
    const wait = win.setInterval(() => {
      if (!shell() || !S.state().ready) return;
      win.clearInterval(wait);
      watcher.observe(shell(), { childList: true, subtree: true });
      if (!TV) return;
      enter();
      if (!current()) settle();
      rest();
    }, 200);
  }

  return { pick, nearest, start };
});
