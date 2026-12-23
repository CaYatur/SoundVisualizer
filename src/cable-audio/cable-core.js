/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses kablosu çalıcısının çekirdeği: çıkış bağlanması. KURAL: seçilen çıkış onaylanmadan ses
   açılmaz ve aygıt kaybolunca susulur. AudioContext aygıtsız kalınca varsayılan çıkışa düşebilir;
   o zaman yakalanan sistem sesi hoparlörden ikinci kez duyulurdu. */
(function (root) {
  /* o: { setSink(id) -> Promise, mute(on), rules } */
  function createBinder(o) {
    let list = [];
    let want = { device: '', label: '' };
    let bound = '';
    let busy = false;
    let again = false;
    const st = { state: 'off', error: '', label: '' };
    function closed(state, error) {
      o.mute(true);
      bound = '';
      st.state = state;
      st.error = error || '';
    }
    async function apply() {
      if (busy) { again = true; return; }
      busy = true;
      try {
        do {
          again = false;
          if (!want.device) { closed('off'); continue; }
          const hit = o.rules.resolve(list, want.device, want.label);
          if (!hit) { closed('missing'); continue; }
          if (hit.id === bound) continue;
          closed('opening');
          st.label = hit.label || want.label;
          try {
            await o.setSink(hit.id);
            if (again) continue; // bu arada istek değişti: eski aygıtta ses açma
            bound = hit.id;
            st.state = 'open';
            o.mute(false);
          } catch (e) { closed('error', (e && e.name) || 'error'); }
        } while (again);
      } finally { busy = false; }
    }
    return {
      want(device, label) { want = { device: device || '', label: label || '' }; return apply(); },
      devices(l) { list = l || []; return apply(); },
      lost() { closed('missing'); return apply(); },
      status: () => ({ state: st.state, error: st.error, label: st.label, open: !!bound }),
    };
  }
  const api = { createBinder };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SVCableCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
