/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Studio — kullanıcının kendi görselleştirici/arkaplan presetlerini yaptığı editör.

   İki motor:
     • Varyasyon — hazır bir modun ayarlarının anlık görüntüsü. Kod yok; "şu an
       ekranda gördüğüm görünümü isimlendirip sakla" demek.
     • Shader    — WebGL2 fragment shader. Giriş noktası Shadertoy ile aynı
       (mainImage), üstüne ses uniform'ları ve kullanıcının kendi tanımladığı
       kaydırıcılar eklenir.

   Neden shader tercih edildi: GPU sürücüsü shader'ı zaten kumlar. İnternetten
   indirilen bir preset dosya sistemine, ağa veya uygulamanın belleğine
   erişemez — keyfi JavaScript çalıştıran bir eklenti sisteminin aksine. */
(function () {
  const P = () => window.SVPanel;
  const IS = () => window.SVPresets;
  const trStudio = (s) => (window.SVI18n && window.SVI18n.t ? window.SVI18n.t(s) : s);

  let selectedId = null;
  let draft = null; // düzenlenen presetin çalışma kopyası
  let dirty = false;
  let sidebarScroll = 0;
  let host = null; // önizleme shader motoru
  let previewCanvas = null;
  let previewRaf = 0;
  let compileState = { ok: true, message: '', line: 0 };
  let compileTimer = null;
  let watching = null; // izlenen dış dosyanın adı (#408)

  /* Şablonun başlık yorumu kullanıcının düzenleyeceği koda giriyor; içe aktarılan
     açıklamalar gibi (#759) oluşturulurken arayüz dilinde yazılıyor. Satırlar
     ayrı çevriliyor: birleşik metin sözlükte eşleşmez. */
  const STARTER_HEADER = [
    '// Kendi görselleştiricin.',
    '// Kullanabileceklerin:',
    '//   sv_resolution, sv_time, sv_level, sv_bass, sv_mid, sv_treble, sv_beat',
    '//   sv_spec(x)   -> 0..1 konumundaki spektrum değeri',
    '//   sv_waveAt(x) -> dalga formu (-1..1)',
    '//   sv_col(x)    -> senin 5 renkli paletinden renk',
    '//   sv_prev      -> bir önceki kare (geri besleme), sv_media -> kamera/video',
    '// Çok geçiş: //@pass A … //@pass D tamponlar, //@pass image ekran; sv_bufA…sv_bufD',
    '// Aşağıya kendi kaydırıcılarını da ekleyebilirsin (Parametreler bölümü).',
  ];
  const STARTER_BODY = `void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - 0.5 * sv_resolution) / min(sv_resolution.x, sv_resolution.y);
  float r = length(uv);
  float a = atan(uv.y, uv.x);

  float spec = sv_spec(clamp(r * 1.6, 0.0, 1.0));
  float ring = smoothstep(0.02, 0.0, abs(r - 0.25 - spec * 0.25));

  vec3 col = sv_col(fract(a / 6.2831853 + sv_time * 0.05)) * ring;
  col += sv_col(0.5) * exp(-r * 5.0) * sv_bass * 0.8;

  fragColor = vec4(col, clamp(ring + sv_bass * 0.2, 0.0, 1.0));
}`;
  const VERTEX_NOTES = [
    '// Köşe aşaması: görüntü 64×64 hücreli bir ağa çizilir.',
    '// Bu hâliyle hiçbir şeyi değiştirmez; position ve uv değerlerini değiştir.',
    '// Örnek: position.xy *= 1.0 + 0.2 * sv_spec(uv.x);',
  ];
  const starterShader = () => STARTER_HEADER.map(trStudio).join('\n') + '\n\n' + STARTER_BODY;

  // ==========================================================================
  // GLSL renklendirme
  //
  // Tam bir ayrıştırıcı gerekmiyor: metin önce HTML olarak kaçırılıyor, sonra
  // tek geçişte belirteçlere ayrılıyor. Öncelik sırası önemli — yorum ve sayı
  // önce yakalanmazsa anahtar kelime kuralı onların içine girer.
  // ==========================================================================
  const KEYWORDS = /\b(void|return|if|else|for|while|break|continue|discard|const|uniform|in|out|inout|struct|precision|highp|mediump|lowp|true|false)\b/g;
  const TYPES = /\b(float|int|bool|vec2|vec3|vec4|ivec2|ivec3|ivec4|bvec2|bvec3|bvec4|mat2|mat3|mat4|sampler2D)\b/g;
  const BUILTINS = /\b(sv_time|sv_resolution|sv_level|sv_bass|sv_mid|sv_treble|sv_beat|sv_spec|sv_waveAt|sv_col|sv_prev|sv_media|sv_palette|sv_hueRotate|sv_spectrum|sv_wave|iTime|iResolution|iMouse|iFrame|iTimeDelta|iChannel0|iChannel1|iChannel2|iChannel3|mainImage|mainVertex|sv_vary|gl_FragCoord|texture|mix|clamp|smoothstep|fract|floor|ceil|abs|sin|cos|tan|atan|pow|exp|log|sqrt|min|max|length|normalize|dot|cross|mod|step|sign|reflect)\b/g;

  function highlight(src) {
    let s = src
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    // Yorumlar ve sayılar önce; sonrasında bunların içine girilmesin diye
    // yer tutucu kullanılıyor.
    /* Sıra numarası RAKAMLA yazılınca sayı kuralı onu da yakalıyordu:
       "// Shadertoy" yorumu editörde "0" olarak görünüyordu. Numara özel
       kullanım alanı karakterleriyle yazılır; hiçbir kural onlara uymaz. */
    const holds = [];
    const hold = (cls, text) => {
      holds.push('<span class="' + cls + '">' + text + '</span>');
      const n = String(holds.length - 1).replace(/\d/g, (d) => String.fromCharCode(0xe000 + Number(d)));
      return '\u0000' + n + '\u0000';
    };
    s = s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => hold('c-com', m));
    s = s.replace(/^[ \t]*#[^\n]*/gm, (m) => hold('c-pre', m));
    s = s.replace(/\b\d+\.?\d*(e[-+]?\d+)?\b/gi, (m) => hold('c-num', m));
    s = s.replace(TYPES, '<span class="c-typ">$1</span>');
    s = s.replace(KEYWORDS, '<span class="c-kw">$1</span>');
    s = s.replace(BUILTINS, '<span class="c-fn">$1</span>');
    s = s.replace(/\u0000([\ue000-\ue009]+)\u0000/g, (m, n) => holds[+n.replace(/[\ue000-\ue009]/g, (c) => c.charCodeAt(0) - 0xe000)]);
    return s;
  }

  // ==========================================================================
  // Kod editörü — satır numarası, renklendirme, sekme, hata satırı
  // ==========================================================================
  function codeEditor(value, onChange) {
    const el = P().el;
    const gutter = el('div', { class: 'code-gutter' });
    const code = el('code');
    const pre = el('pre', { class: 'code-hl' }, [code]);
    const ta = el('textarea', {
      class: 'code-input',
      'aria-label': trStudio('Shader kodu'),
      spellcheck: 'false',
      autocomplete: 'off',
      autocapitalize: 'off',
    });
    ta.value = value || '';

    const sync = () => {
      code.innerHTML = highlight(ta.value) + '\n';
      const lines = ta.value.split('\n').length;
      let g = '';
      for (let i = 1; i <= lines; i++) g += i + '\n';
      gutter.textContent = g;
      markError();
    };
    const scroll = () => {
      pre.scrollTop = ta.scrollTop;
      pre.scrollLeft = ta.scrollLeft;
      gutter.scrollTop = ta.scrollTop;
    };

    const errLine = el('div', { class: 'code-errline' });
    function markError() {
      if (compileState.ok || !compileState.line) {
        errLine.style.display = 'none';
        return;
      }
      /* Satır yüksekliği ve üst dolgu kutunun hesaplanmış stilinden. Eskiden yükseklik
         scrollHeight / satır sayısıydı: scrollHeight dolguları da içeriyor ve üst dolgu
         eklenmiyordu; işaret hatalı satırın yarım satır kadar üstüne (önceki satıra) düşüyordu. */
      const cs = getComputedStyle(ta);
      const padTop = parseFloat(cs.paddingTop) || 0;
      let lineH = parseFloat(cs.lineHeight);
      if (!(lineH > 0)) lineH = (parseFloat(cs.fontSize) || 12) * 1.5;
      errLine.style.display = 'block';
      errLine.style.top = padTop + (compileState.line - 1) * lineH - ta.scrollTop + 'px';
      errLine.style.height = lineH + 'px';
    }

    ta.addEventListener('input', () => { sync(); onChange(ta.value); });
    ta.addEventListener('scroll', () => { scroll(); markError(); });
    // Sekme tuşu odağı değil, girinti eklesin
    ta.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const s = ta.selectionStart;
      const en = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + '  ' + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + 2;
      sync();
      onChange(ta.value);
    });

    const wrap = el('div', { class: 'code-editor' }, [gutter, el('div', { class: 'code-body' }, [errLine, pre, ta])]);
    sync();
    wrap.refresh = sync;
    /* Metni ekler ve eklenen yeri gösterir. execCommand geri alma geçmişini koruyor;
       olmazsa değer doğrudan yazılır. */
    wrap.insert = (r) => {
      const piece = r.text.slice(r.at, r.text.length - (ta.value.length - r.at));
      ta.focus();
      ta.setSelectionRange(r.at, r.at);
      let ok = false;
      try { ok = document.execCommand('insertText', false, piece); } catch { /* aşağıda */ }
      if (!ok || ta.value !== r.text) { ta.value = r.text; sync(); onChange(ta.value); }
      ta.setSelectionRange(r.start, r.end);
      const lineH = parseFloat(getComputedStyle(ta).lineHeight) || 18;
      ta.scrollTop = Math.max(0, (r.text.slice(0, r.start).split('\n').length - 3) * lineH);
      scroll();
    };
    wrap.textarea = ta;
    return wrap;
  }

  // ==========================================================================
  // Önizleme
  // ==========================================================================
  function ensureHost() {
    if (host) return host;
    try { host = new window.SVShaderHost({ transparent: true }); } catch { host = null; }
    return host;
  }

  function startPreview() {
    stopPreview();
    if (!previewCanvas) return;
    const ctx = previewCanvas.getContext('2d');
    const h = ensureHost();
    if (!h) return;
    let last = 0;
    const loop = (now) => {
      previewRaf = requestAnimationFrame(loop);
      if (!previewCanvas.isConnected) { stopPreview(); return; }
      if (now - last < 22) return; // ~45 FPS
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const rect = previewCanvas.getBoundingClientRect();
      const w = Math.max(2, Math.round(rect.width));
      const hh = Math.max(2, Math.round(rect.height));
      if (previewCanvas.width !== w || previewCanvas.height !== hh) {
        previewCanvas.width = w;
        previewCanvas.height = hh;
      }
      h.resize(w, hh);
      const audio = window.SVPreview && window.SVPreview.audioEngine ? window.SVPreview.audioEngine() : null;
      const cfg = P().cfg();
      ctx.clearRect(0, 0, w, hh);
      if (!compileState.ok || !draft) return;
      const values = valuesFor(draft);
      if (h.render(audio, cfg, now / 1000, dt, draft.controls, values)) {
        ctx.drawImage(h.canvas, 0, 0, w, hh);
      }
    };
    previewRaf = requestAnimationFrame(loop);
  }

  function stopPreview() {
    if (previewRaf) cancelAnimationFrame(previewRaf);
    previewRaf = 0;
  }

  // Kaydırıcının değeri: sahnede kayıtlıysa o, yoksa varsayılan
  const valueOf = (c) => (c.value == null ? c.default : c.value);
  /* Değişiklik presetin varsayılanıdır; sahnede kalan eski değer onu gölgelemesin,
     yoksa ne önizleme ne de kayıttan sonra sahne değişirdi. */
  function setValue(c, v) {
    c.default = v;
    delete c.value;
    markDirty();
  }

  function valuesFor(preset) {
    const out = {};
    for (const c of preset.controls || []) out[c.name] = valueOf(c);
    return out;
  }

  /* Kodda yazılan uniform'lar kaydırıcı olur (#406). Yerleşik presetlerin kodu bildirim
     içermez, onlarda bir şey değişmez. */
  function syncDeclared() {
    const L = window.SVShaderLib;
    if (!L || !draft) return;
    const r = L.syncControls(draft.shader, draft.controls);
    if (!r.changed) return;
    draft.controls = r.controls;
    // Yalnız parametre listesi yenilenir; koddaki imleç yerinde kalır
    const old = document.querySelector('.studio-params');
    if (old) old.replaceWith(paramsEditor());
  }

  function compileNow() {
    if (!draft || draft.engine !== 'shader') { compileState = { ok: true, message: '', line: 0 }; return; }
    syncDeclared();
    const h = ensureHost();
    if (!h) { compileState = { ok: false, message: 'WebGL2 kullanılamıyor.', line: 0, noGl: true }; return; }
    h.resize(64, 64);
    const r = h.setSource(draft.shader, draft.controls);
    compileState = r.ok
      ? { ok: true, message: 'Derlendi.', line: 0 }
      : { ok: false, message: r.error.message, line: r.error.line || 0 };
  }

  // ==========================================================================
  // Preset işlemleri
  // ==========================================================================
  function newShader(kind) {
    return IS().normalize({
      /* Ad ve etiket kullanıcının kendi düzenlenebilir metni oluyor; editör onu
         çevirmiyor. Bu yüzden oluşturulurken arayüz dilinde yazılıyor (#759 gibi). */
      name: trStudio(kind === 'background' ? 'Yeni Arkaplan' : 'Yeni Görselleştirici'),
      kind,
      engine: 'shader',
      shader: starterShader(),
      controls: [
        { name: 'uAmount', label: trStudio('Miktar'), type: 'slider', min: 0, max: 2, step: 0.01, default: 1 },
      ],
    });
  }

  /* Şu anki görünüm. Yığın açıkken ekranı ilk canlı katman çiziyor ve
     klasik `visualizer.type` bilerek 'none'; varyasyon eskiden onu
     yakalıyordu (taban 'none', ayarlar katmanınki değil). */
  function currentLook(cfg, kind) {
    const L = window.SVLayers;
    const section = kind === 'background' ? 'background' : 'visualizer';
    if (L && L.firstLayerIndex && L.layerConfig) {
      const i = L.firstLayerIndex(cfg, section);
      if (i >= 0) return L.layerConfig(cfg, cfg.layers[i]);
    }
    return cfg;
  }

  function newVariation(kind) {
    const look = currentLook(P().cfg(), kind);
    return IS().normalize({
      name: trStudio(kind === 'background' ? 'Arkaplan Varyasyonum' : 'Görselleştiricim'),
      kind,
      engine: 'variation',
      base: kind === 'background' ? look.background.type : look.visualizer.type,
      overrides:
        kind === 'background'
          ? { background: JSON.parse(JSON.stringify(look.background)) }
          : { visualizer: JSON.parse(JSON.stringify(look.visualizer)), feedback: JSON.parse(JSON.stringify(look.feedback || {})) },
    });
  }

  /* Kaydedilen/silinen hemen ortak listeye (#574). Değişiklik yayını da
     geliyor ama IPC yanıtından sonra gelebilir; ikisi aynı sonucu veriyor,
     yani iki kez uygulanması zararsız. */
  function adopt(delta) {
    const S = IS();
    if (S && typeof S.applyDelta === 'function') S.applyDelta(delta);
  }

  function stopWatching() {
    if (!watching) return;
    watching = null;
    if (window.api.shaderFileUnwatch) window.api.shaderFileUnwatch();
  }

  async function watchFile(write) {
    if (!draft) return;
    const target = draft;
    const r = await window.api.shaderFileWatch(write ? { name: draft.name, text: draft.shader } : null);
    if (!r || !r.ok) {
      if (r && r.error) P().toast(r.error === 'FILE_TOO_LARGE' ? 'Dosya çok büyük (2 MB üstü).' : trStudio('Dosya açılamadı') + ': ' + r.error, 'err');
      return;
    }
    if (draft !== target) { window.api.shaderFileUnwatch(); return; } // pencere açıkken başka presete geçilmiş
    watching = r.name;
    if (r.text !== draft.shader) { draft.shader = r.text; markDirty(); compileNow(); }
    P().rerender();
  }

  function fileChanged(d) {
    if (!watching || !draft || draft.engine !== 'shader' || !d) return;
    if (d.error) {
      const n = document.getElementById('studioWatch');
      if (n) { n.classList.add('err'); n.textContent = trStudio('Dosya okunamıyor, geri gelmesi bekleniyor') + ': ' + watching; }
      return;
    }
    const n = document.getElementById('studioWatch');
    if (n) { n.classList.remove('err'); n.textContent = trStudio('İzleniyor') + ': ' + watching; }
    if (d.text === draft.shader) return;
    draft.shader = d.text;
    markDirty();
    const ed = document.getElementById('studioCode');
    if (ed && ed.textarea) ed.textarea.value = d.text;
    scheduleCompile(0);
  }
  if (window.api && window.api.onShaderFile) window.api.onShaderFile(fileChanged);

  function selectPreset(id) {
    stopWatching();
    const p = IS().get(id);
    const sb = document.querySelector('.studio-sidebar');
    if (sb) sidebarScroll = sb.scrollTop;
    selectedId = id;
    try { localStorage.setItem('sv-studio-last', id || ''); } catch { /* yalnız kolaylık */ }
    draft = p ? JSON.parse(JSON.stringify(p)) : null;
    // Kaydedilmiş parametre değerlerini taslağa taşı (editörde canlı görünsün)
    if (draft) {
      const saved = (P().cfg().custom.params || {})[draft.id] || {};
      for (const c of draft.controls || []) if (c.name in saved) c.value = saved[c.name];
    }
    dirty = false;
    compileNow();
    P().rerender();
  }

  /* Kaydedildiyse true. Derlenmeyen shader de kaydedilebilir (yarım iş
     saklanır) ama kullanıcı uyarılır. */
  async function saveDraft() {
    if (!draft) return false;
    if (draft.builtin) {
      // Yerleşikler değiştirilemez: düzenleme kopya üzerinden sürer
      const baseName = trStudio(draft.name);
      draft = IS().normalize(Object.assign({}, draft, { id: null, builtin: false, name: baseName + ' (kopya)' }));
    }
    const toSave = JSON.parse(JSON.stringify(draft));
    // Parametre değerleri presetin içinde değil, yapılandırmada tutulur
    const values = {};
    for (const c of toSave.controls || []) {
      if (c.value != null) values[c.name] = c.value;
      delete c.value;
    }
    const r = await window.api.savePreset(toSave);
    if (!r.ok) {
      P().toast(r.error === 'TOO_LARGE' ? 'Preset çok büyük (512 KB üstü).' : 'Kaydedilemedi: ' + r.error, 'err');
      return false;
    }
    adopt({ upsert: [r.preset] });
    const cfg = P().cfg();
    cfg.custom.params = cfg.custom.params || {};
    if (Object.keys(values).length) cfg.custom.params[r.preset.id] = values;
    else delete cfg.custom.params[r.preset.id];
    P().push(true);
    selectedId = r.preset.id;
    dirty = false;
    P().rerender();
    if (shaderBroken()) P().toast('“' + r.preset.name + '” kaydedildi, ama shader derlenmiyor.', 'warn');
    else P().toast('“' + r.preset.name + '” kaydedildi.', 'ok');
    return true;
  }

  // Taslak shader'ı şimdi derlenmiyor mu (WebGL yoksa bilinemez, engel sayılmaz)
  function shaderBroken() {
    if (!draft || draft.engine !== 'shader') return false;
    return !!(compileState && compileState.ok === false && !compileState.noGl);
  }

  /* Taslak kaydedilmemişse ne yapılsın? Değişiklik yoksa sormaz.
     Eskiden başka bir presete tıklamak düzenlemeyi uyarısız atıyordu. */
  async function confirmDiscard() {
    if (!dirty || !draft) return true;
    return P().confirm('“' + (draft.name || '') + '” üzerindeki kaydedilmemiş değişiklikler kaybolacak.', { danger: true, okText: 'Değişiklikleri At' });
  }

  async function guardedSelect(id) {
    if (id === selectedId && !dirty) return;
    if (!(await confirmDiscard())) return;
    selectPreset(id);
  }

  async function startDraft(make) {
    if (!(await confirmDiscard())) return;
    draft = make();
    selectedId = null;
    /* Dokunulmamış yeni taslak "değişmiş" sayılmaz: atılırken sormaya gerek
       yok. Eskiden burada true'ydu ve TR/EN fark etmeden onay çıkıyordu.
       Kaydedilmemiş olduğu yine belli: Kaydet düğmesi !selectedId ile vurgulu. */
    dirty = false;
    compileNow();
    P().rerender();
  }

  /* Ekran presetin KAYITLI hâlini kimliğiyle çizer; kaydedilmemiş kod
     sahneye gidemez. Eskiden düğme son kaydı uyguluyor, ekranda eski hâl
     kalıyordu; yeni (hiç kaydedilmemiş) taslakta da hiçbir şey olmuyordu.
     Derlenmeyen shader için de "uygulandı" deniyor, çıkış boş kalıyordu. */
  async function applyToScene() {
    if (!draft) return;
    if (draft.engine === 'shader') {
      clearTimeout(compileTimer);
      compileNow();
      if (shaderBroken()) {
        P().rerender();
        P().toast('Shader derlenmiyor; sahneye uygulanmadı. Önce hatayı düzeltin.', 'err');
        return;
      }
    }
    if (dirty || !selectedId) {
      const ok = await P().confirm(
        'Sahnede kullanmak için önce kaydedilmesi gerekiyor. ' + (draft.builtin ? 'Yerleşik preset değişmez; kendi kopyan kaydedilir.' : 'Değişiklikler kaydedilecek.'),
        { okText: 'Kaydet ve Uygula' }
      );
      if (!ok) return;
      if (!(await saveDraft())) return;
    }
    const cfg = P().cfg();
    const p = IS().get(selectedId) || draft;
    applyPresetToCfg(cfg, p);
    P().push(true);
    P().rerender();
    P().toast('“' + p.name + '” sahneye uygulandı.', 'ok');
  }

  // Presetin sahneye uygulanması (panelsiz sınanabilsin diye ayrı)
  function applyPresetToCfg(cfg, p) {
    const L = window.SVLayers;
    if (p.engine === 'variation') {
      // Varyasyon: kaydedilmiş ayar parçalarını doğrudan sahneye uygula
      for (const key of Object.keys(p.overrides || {})) {
        cfg[key] = window.SV.deepMerge(cfg[key] || {}, p.overrides[key]);
      }
      /* Yığın açıkken klasik tür 'none' olabilir; yığında yakalanmış eski
         bir varyasyon da 'none' taşıyabilir. Görünen bir tür seçilir. */
      const real = (x) => (x && x !== 'none' ? x : null);
      if (p.kind !== 'background' && L && L.adoptVisualizer) {
        L.adoptVisualizer(cfg, {
          type: real(p.overrides && p.overrides.visualizer && p.overrides.visualizer.type) || real(p.base)
            || real(cfg.visualizer && cfg.visualizer.type) || 'bars',
          visualizer: p.overrides && p.overrides.visualizer,
        });
      }
      // Arkaplan varyasyonu yığında ilk arkaplan katmanına (kopyası genel alanı eziyordu)
      if (p.kind === 'background' && L && L.adoptBackground) {
        L.adoptBackground(cfg, {
          type: (p.overrides && p.overrides.background && p.overrides.background.type) || p.base || cfg.background.type,
          background: p.overrides && p.overrides.background,
        });
      }
    } else if (p.kind === 'background') {
      cfg.background.type = 'custom';
      cfg.custom.backgroundId = p.id;
      if (L && L.adoptBackground) L.adoptBackground(cfg, { type: 'custom', presetId: p.id });
    } else {
      cfg.visualizer.type = 'custom';
      cfg.custom.visualizerId = p.id;
      if (L && L.adoptVisualizer) L.adoptVisualizer(cfg, { type: 'custom', presetId: p.id });
    }
  }

  async function exportPreset(asPack) {
    const list = asPack ? IS().user() : [draft];
    if (!list.length || !list[0]) { P().toast('Dışa aktarılacak preset yok.', 'err'); return; }
    /* Pakette MilkDrop presetlerinin favori, etiket ve puanları da gidiyor
       (#576); kayıt her presetin kendi `library` alanında. */
    const ML = window.SVMilkdropLibrary;
    const lib = P().cfg().milkdropLibrary;
    const libraryOf = ML ? (p) => ML.packEntry(lib, p.id) : null;
    const data = asPack ? IS().makePack(list, { name: 'CAYADEV Preset Paketi' }, libraryOf) : IS().normalize(list[0]);
    const name = asPack ? 'cayadev-presetler.svpack' : slug(list[0].name) + '.svpreset';
    const r = await window.api.exportJson(name, data);
    if (r && r.ok) P().toast('Dosyaya yazıldı.', 'ok');
  }

  function slug(s) {
    return String(s || 'preset').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'preset';
  }

  // İçe aktarma: hem kendi biçimimiz hem Shadertoy / ISF / MilkDrop
  async function importAny() {
    if (!(await confirmDiscard())) return;
    const r = await window.api.importShaderText();
    if (!r || !r.ok) {
      if (r && r.error === 'FILE_TOO_LARGE') P().toast('Dosya çok büyük (2 MB üstü).', 'err');
      return;
    }
    const ext = r.ext;
    let result = null;

    if (ext === '.json' || ext === '.svpreset' || ext === '.svpack') {
      let data;
      try { data = JSON.parse(r.text); } catch { P().toast('JSON çözümlenemedi.', 'err'); return; }
      const read = IS().readImported(data);
      if (!read.ok) { P().toast(read.error, 'err'); return; }
      const saved = await window.api.savePresets(read.presets);
      adopt({ upsert: (saved && saved.saved) || [] });
      // Paketle gelen favori, etiket ve puanlar yeni kimliklere (#576)
      const ML = window.SVMilkdropLibrary;
      const cfg = P().cfg();
      if (ML && read.library && Object.keys(read.library).length) {
        const lib = cfg.milkdropLibrary || (cfg.milkdropLibrary = {});
        if (ML.adopt(lib, read.library, (saved && saved.saved) || [])) P().push(true);
      }
      P().toast(read.presets.length + ' preset içe aktarıldı.', 'ok');
      if (saved.saved && saved.saved[0]) selectPreset(saved.saved[0].id);
      return;
    }

    if (ext === '.milk') result = IS().fromMilk(r.text, r.name);
    else if (/\/\*\s*\{/.test(r.text) && /INPUTS|ISFVSN/.test(r.text)) result = IS().fromISF(r.text, r.name);
    else result = IS().fromShadertoy(r.text, r.name);

    if (!result.ok) { P().toast(result.error, 'err'); return; }
    /* İçe aktarıcı (presets.js) dil bilmiyor ve Türkçe kaynak metin
       üretiyor. Açıklama bundan sonra kullanıcının kendi, düzenlenebilir
       metni: editör onu çevirmeden gösteriyor. Bu yüzden KAYITTAN ÖNCE
       arayüz dilinde yazılıyor (#759). Dosyanın kendi açıklaması (ISF
       DESCRIPTION) sözlükte olmadığı için olduğu gibi kalıyor. */
    result.preset.description = trStudio(result.preset.description || '');
    const saveRes = await window.api.savePreset(result.preset);
    if (!saveRes.ok) { P().toast('Kaydedilemedi: ' + saveRes.error, 'err'); return; }
    adopt({ upsert: [saveRes.preset] });
    selectPreset(saveRes.preset.id);
    // Parçalar AYRI çevriliyor: birleşik cümle sözlükte eşleşmez (#759)
    const note = (result.notes || []).map(trStudio).join(' ');
    /* Derlenmeyen dosya da kaydediliyor (düzeltilebilsin diye) ama
       eskiden uyarı yoktu; hata yalnız editörde satır olarak görünüyordu. */
    if (shaderBroken()) P().toast(trStudio('İçe aktarıldı, ama shader derlenmiyor. Hata editörde gösteriliyor.') + (note ? ' ' + note : ''), 'warn');
    else P().toast(trStudio('İçe aktarıldı.') + (note ? ' ' + note : ''), 'ok');
  }

  /* Bir sahne (ya da şimdiki görünüm) bu Studio presetini kullanıyor mu?
     Klasik kipte `custom.visualizerId/backgroundId` tür 'custom' iken,
     yığında katmanın `presetId`si ya da kimliksiz 'custom' katmanın
     devraldığı genel kimlik. */
  function usesPreset(data, id) {
    if (!data || !id) return false;
    const c = data.custom || {};
    const layers = Array.isArray(data.layers) ? data.layers : [];
    if (layers.some((l) => l && l.presetId === id)) return true;
    const inherits = (kind) => layers.some((l) => l && l.kind === kind && l.type === 'custom' && !l.presetId);
    if (c.visualizerId === id && ((data.visualizer && data.visualizer.type === 'custom') || inherits('visualizer'))) return true;
    if (c.backgroundId === id && ((data.background && data.background.type === 'custom') || inherits('background'))) return true;
    return false;
  }
  function presetUsers(cfg, id) {
    const scenes = (Array.isArray(cfg && cfg.scenes) ? cfg.scenes : [])
      .filter((sc) => sc && usesPreset(sc.data, id))
      .map((sc) => sc.name || sc.id);
    return { scenes, live: usesPreset(cfg, id) };
  }

  /* Silme onayı presetin nerede kullanıldığını söyler. Eskiden yalnız
     "kalıcı olarak silinecek" deniyordu; sahne sonra uygulanınca katman
     "Görselleştirici · Studio" olarak kalıyor, hiçbir şey çizmiyordu. */
  function deleteMessage(cfg, p) {
    const u = presetUsers(cfg, p.id);
    let msg = '“' + p.name + '” kalıcı olarak silinecek.';
    if (u.scenes.length) msg += ' Bu sahnelerde kullanılıyor: ' + u.scenes.join(', ') + '. O sahnelerde bu görsel boş kalır.';
    if (u.live) msg += ' Şu anki görünümde de kullanılıyor.';
    return msg;
  }

  async function deleteDraft() {
    if (!draft || draft.builtin) return;
    if (!(await P().confirm(deleteMessage(P().cfg(), draft), { danger: true, okText: 'Sil' }))) return;
    await window.api.deletePreset(draft.id);
    adopt({ remove: [draft.id] });
    selectedId = null;
    draft = null;
    P().rerender();
  }

  // ==========================================================================
  // Liste küçük resimleri
  // ==========================================================================
  /* Her shader bir kez küçük çiziliyor, sonuç saklanıyor. Boştayken ve teker teker: derleme
     pahalı, listeyi açmak beklemesin. Kod değişince özet değişiyor, resim yenileniyor. */
  /* Raf galerisi (Preset > Studio) aynı resmi kart boyunda gösteriyor: 16:9 ve listedekinin
     iki katından büyük. Eski küçük resimler boy farkından yeniden çiziliyor. */
  const THUMB_W = 192;
  const THUMB_H = 108;
  const thumbQueue = [];
  let thumbHost = null;
  let thumbBusy = false;

  function sourceHash(text) {
    let h = 5381;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h >>> 0;
  }
  function storedThumb(p) {
    try {
      const v = JSON.parse(localStorage.getItem('sv-shader-thumb:' + p.id) || 'null');
      return v && v.h === sourceHash(p.shader) && v.w === THUMB_W ? v.url : '';
    } catch { return ''; }
  }
  function drawThumb(p) {
    if (!thumbHost) thumbHost = new window.SVShaderHost({ transparent: true });
    thumbHost.resize(THUMB_W, THUMB_H);
    if (!thumbHost.setSource(p.shader, p.controls).ok) return '';
    const audio = window.SVPreview && window.SVPreview.audioEngine ? window.SVPreview.audioEngine() : null;
    // Sekizinci saniye: açılış karesi çoğu shader'da boş ya da tek renk
    if (!thumbHost.render(audio, P().cfg(), 8, 0.016, p.controls, valuesFor(p))) return '';
    const c = document.createElement('canvas');
    c.width = THUMB_W;
    c.height = THUMB_H;
    c.getContext('2d').drawImage(thumbHost.canvas, 0, 0, THUMB_W, THUMB_H);
    return c.toDataURL('image/webp', 0.7);
  }
  function runThumbs() {
    const job = thumbQueue.shift();
    if (!job) { thumbBusy = false; return; }
    if (job.alive()) {
      try {
        const url = drawThumb(job.p);
        if (url) {
          job.done(url);
          localStorage.setItem('sv-shader-thumb:' + job.p.id, JSON.stringify({ h: sourceHash(job.p.shader), w: THUMB_W, url }));
        }
      } catch { /* çizilemeyen shader listede simgesiz kalır */ }
    }
    requestIdleCallback(runThumbs, { timeout: 400 });
  }
  /* Küçük resim: saklıysa hemen, değilse boşta çizilip `done(url)` ile. `alive()` false
     dönen iş (liste/raf kapandı) atlanıyor. Shader olmayan presetin resmi yok. */
  function thumbAsync(p, done, alive) {
    if (!p || p.engine !== 'shader' || !p.shader) return '';
    const url = storedThumb(p);
    if (url) return url;
    if (typeof requestIdleCallback === 'function' && window.SVShaderHost) {
      thumbQueue.push({ p, done, alive: alive || (() => true) });
      if (!thumbBusy) { thumbBusy = true; requestIdleCallback(runThumbs, { timeout: 400 }); }
    }
    return '';
  }
  function thumbFor(p) {
    const img = P().el('img', { class: 'si-thumb', alt: '' });
    const url = thumbAsync(p, (u) => { img.src = u; }, () => img.isConnected);
    if (url) img.src = url;
    return img;
  }

  // ==========================================================================
  // Arayüz
  // ==========================================================================
  function presetList() {
    const el = P().el;
    const list = IS().all();
    const host = el('div', { class: 'studio-list' });
    const groups = [
      ['Görselleştirici', list.filter((p) => p.kind === 'visualizer')],
      ['Arkaplan', list.filter((p) => p.kind === 'background')],
    ];
    for (const [title, items] of groups) {
      host.appendChild(el('div', { class: 'studio-group', text: trStudio(title) }));
      if (!items.length) {
        host.appendChild(el('div', { class: 'studio-empty', text: 'Henüz yok.' }));
        continue;
      }
      for (const p of items) {
        host.appendChild(
          el(
            'button',
            {
              class: 'studio-item' + (p.id === selectedId ? ' active' : ''),
              type: 'button',
              title: trStudio(p.description || p.name),
              // Kendi presetinin adı/açıklaması kullanıcı içeriği: öz test çeviri aramaz
              ...(p.builtin ? {} : { 'data-user-attr': '' }),
              onclick: () => guardedSelect(p.id),
            },
            [
              thumbFor(p),
              // title: dar listede kısaltılan uzun adın tamamı fare üstünde görünsün
              el('span', { class: 'si-name', text: p.builtin ? trStudio(p.name) : p.name, ...(p.builtin ? {} : { 'data-user-text': '' }), title: p.builtin ? trStudio(p.name) : p.name }),
              el('span', { class: 'si-tag', text: trStudio(p.builtin ? 'yerleşik' : p.engine === 'shader' ? 'shader' : 'varyasyon') }),
            ]
          )
        );
      }
    }
    return host;
  }

  const openParams = new Set();
  function paramsEditor() {
    const el = P().el;
    const host = el('div', { class: 'studio-params' });
    (draft.controls || []).forEach((c, i) => {
      const nameIn = el('input', {
        class: 'p-in', type: 'text', value: c.name, placeholder: 'uAd',
        oninput: (e) => {
          const v = e.target.value.trim();
          if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(v)) { c.name = v; markDirty(); scheduleCompile(); }
        },
      });
      const labelVal = draft.builtin ? trStudio(c.label || c.name) : (c.label || c.name);
      const labelIn = el('input', {
        class: 'p-in', type: 'text', value: labelVal, placeholder: trStudio('Etiket'),
        oninput: (e) => { c.label = e.target.value; markDirty(); },
      });
      const typeSel = el('select', {
        class: 'p-in',
        'aria-label': trStudio('Tür'),
        onchange: (e) => {
          c.type = e.target.value;
          c.default = c.type === 'color' ? '#3aa6ff' : c.type === 'toggle' ? true : 1;
          delete c.value;
          markDirty();
          scheduleCompile();
          P().rerender();
        },
      });
      [['slider', 'Kaydırıcı'], ['toggle', 'Anahtar'], ['color', 'Renk']].forEach(([v, t]) => {
        const o = el('option', { value: v, text: trStudio(t) });
        if (c.type === v) o.selected = true;
        typeSel.appendChild(o);
      });

      /* Üstte asıl iş: değeri kaydırıp önizlemede görmek. Tanım (uniform adı, tür, sınırlar) ayrıntıda. */
      const field = (cap, node) => el('label', { class: 'sp-f' }, [el('span', { text: trStudio(cap) }), node]);
      const inCode = c.decl != null; // adı ve türü kod belirliyor
      nameIn.disabled = typeSel.disabled = inCode;
      const fields = [field('Uniform', nameIn), field('Etiket', labelIn), field('Tür', typeSel)];
      let value;
      if (c.type === 'slider' || !c.type) {
        const num = (v) => String(Math.round((Number(v) || 0) * 1000) / 1000);
        const val = el('span', { class: 'val', text: num(valueOf(c)) });
        const range = el('input', {
          type: 'range', min: c.min == null ? 0 : c.min, max: c.max == null ? 1 : c.max, step: c.step == null ? 0.01 : c.step, value: valueOf(c) == null ? 0 : valueOf(c),
          'aria-label': labelVal,
          oninput: (e) => { setValue(c, parseFloat(e.target.value)); val.textContent = num(c.default); },
        });
        value = [range, val];
        for (const [key, cap] of [['min', 'En Az'], ['max', 'En Çok'], ['step', 'Adım']]) {
          fields.push(field(cap, el('input', {
            class: 'p-in p-num', type: 'number', step: 'any', value: c[key] == null ? '' : c[key],
            oninput: (e) => { c[key] = parseFloat(e.target.value); range.setAttribute(key, e.target.value); markDirty(); },
          })));
        }
      } else if (c.type === 'color') {
        value = [el('input', {
          class: 'p-in', type: 'color', value: valueOf(c) || '#3aa6ff',
          oninput: (e) => { setValue(c, e.target.value); },
        })];
      } else {
        const t = el('input', { type: 'checkbox', onchange: (e) => { setValue(c, e.target.checked); } });
        t.checked = !!valueOf(c);
        value = [el('label', { class: 'switch small' }, [t, el('span', { class: 'track' })])];
      }

      const del = el('button', {
        class: 'btn ghost small', type: 'button', icon: 'x', text: 'Parametreyi Kaldır',
        onclick: () => { draft.controls.splice(i, 1); markDirty(); scheduleCompile(); P().rerender(); },
      });
      const row = el('div', { class: 'studio-param' + (openParams.has(c.name) ? ' open' : '') }, [
        el('div', { class: 'sp-main' }, [
          el('span', { class: 'sp-name', text: labelVal, title: c.name }),
          ...value,
          el('button', {
            class: 'icon-btn small', type: 'button', icon: 'sliders', title: trStudio('Tanımı Düzenle'), 'aria-label': trStudio('Tanımı Düzenle'),
            onclick: () => { if (row.classList.toggle('open')) openParams.add(c.name); else openParams.delete(c.name); },
          }),
        ]),
        el('div', { class: 'sp-detail' }, [...fields, inCode ? el('div', { class: 'studio-note', text: trStudio('Bu parametre kodda bildirilmiş; kaldırmak için koddaki uniform satırını silin.') }) : del]),
      ]);
      host.appendChild(row);
    });

    host.appendChild(
      el('button', {
        class: 'btn ghost small', type: 'button', icon: 'plus', text: 'Parametre Ekle',
        onclick: () => {
          draft.controls = draft.controls || [];
          draft.controls.push({
            name: 'uParam' + (draft.controls.length + 1),
            label: 'Parametre ' + (draft.controls.length + 1),
            type: 'slider', min: 0, max: 1, step: 0.01, default: 0.5,
          });
          markDirty();
          scheduleCompile();
          P().rerender();
        },
      })
    );
    return host;
  }

  function markDirty() {
    dirty = true;
    const b = document.getElementById('studioSave');
    if (b) b.classList.add('primary');
  }

  function scheduleCompile(wait) {
    clearTimeout(compileTimer);
    compileTimer = setTimeout(() => {
      compileNow();
      const st = document.getElementById('studioStatus');
      if (st) {
        st.className = 'studio-status ' + (compileState.ok ? 'ok' : 'err');
        const msg = compileState.ok
          ? 'Derlendi'
          : (compileState.line ? 'Satır ' + compileState.line + ': ' : '') + compileState.message;
        if (window.SVIcons) window.SVIcons.set(st, compileState.ok ? 'check' : 'x', msg);
        else st.textContent = msg;
      }
      const ed = document.getElementById('studioCode');
      if (ed && ed.refresh) ed.refresh();
    }, wait == null ? 350 : wait);
  }

  // Kodun üstündeki araçlar: hazır parçalar (#407) ve dış dosya (#408)
  function codeTools() {
    const el = P().el;
    const L = window.SVShaderLib;
    const kids = [];
    if (L) {
      const sel = el('select', { class: 'p-in', 'aria-label': trStudio('Hazır Kod Ekle'), title: trStudio('Hazır bir GLSL işlevini, gerektirdikleriyle birlikte koda ekler') });
      sel.appendChild(el('option', { value: '', text: trStudio('Hazır Kod Ekle') }));
      let group = null;
      for (const s of L.SNIPPETS) {
        if (!group || group.dataset.g !== s.group) {
          group = el('optgroup', { label: trStudio(s.group) });
          group.dataset.g = s.group;
          sel.appendChild(group);
        }
        group.appendChild(el('option', { value: s.id, text: trStudio(s.label) }));
      }
      sel.addEventListener('change', () => {
        const id = sel.value;
        sel.value = '';
        const ed = document.getElementById('studioCode');
        if (!id || !ed || !ed.textarea) return;
        const r = L.insertSnippet(ed.textarea.value, id, trStudio);
        if (!r.added.length) { P().toast(trStudio('Bu işlev kodda zaten var') + ': ' + id, 'warn'); return; }
        ed.insert(r);
        P().toast(trStudio('Eklendi') + ': ' + r.added.join(', '), 'ok');
      });
      kids.push(sel);
    }
    // Köşe aşaması (#402): geçiş sağlayan başlangıç bölümü kodun sonuna
    kids.push(el('button', {
      class: 'btn ghost small', type: 'button', icon: 'plus', text: 'Köşe Aşaması', title: trStudio('Koda köşe aşaması ekler: görüntü bir ağa çizilir, köşeleri sesle taşıyabilirsin'),
      onclick: () => {
        const ed = document.getElementById('studioCode');
        if (!ed || !ed.textarea) return;
        const src = ed.textarea.value;
        if (/^\s*\/\/\s*@vertex\b/im.test(src)) { P().toast(trStudio('Bu kodda zaten bir köşe aşaması var.'), 'warn'); return; }
        const block = ['//@vertex grid=64', ...VERTEX_NOTES.map(trStudio), 'void mainVertex(inout vec4 position, inout vec2 uv) {', '}'].join('\n');
        const lead = src.endsWith('\n') ? '\n' : '\n\n';
        ed.insert({ text: src + lead + block + '\n', at: src.length, start: src.length + lead.length, end: src.length + lead.length + block.length, added: ['mainVertex'] });
        P().toast(trStudio('Eklendi') + ': mainVertex', 'ok');
      },
    }));
    if (window.api.shaderFileWatch && (!window.SVCaps || window.SVCaps.has('desktopApp'))) {
      kids.push(el('span', { class: 'studio-tools-gap' }));
      if (watching) {
        kids.push(el('span', { id: 'studioWatch', class: 'studio-watch', text: trStudio('İzleniyor') + ': ' + watching }));
        kids.push(el('button', { class: 'btn ghost small', type: 'button', icon: 'x', text: 'İzlemeyi Bırak', onclick: () => { stopWatching(); P().rerender(); } }));
      } else {
        kids.push(el('button', { class: 'btn ghost small', type: 'button', icon: 'folder', text: 'Dosyayı İzle', title: trStudio('Kodu başka bir düzenleyicide yaz: dosya her kaydedildiğinde buradaki kod yenilenir'), onclick: () => watchFile(false) }));
        kids.push(el('button', { class: 'btn ghost small', type: 'button', icon: 'export', text: 'Dosyaya Yaz ve İzle', title: trStudio('Bu kodu yeni bir dosyaya yazar ve dosyayı izler'), onclick: () => watchFile(true) }));
      }
    }
    return el('div', { class: 'studio-tools' }, kids);
  }

  function editor() {
    const el = P().el;
    if (!draft) {
      return el('div', { class: 'studio-hint' }, [
        el('p', { text: 'Soldan bir preset seç ya da yeni bir tane oluştur.' }),
        el('p', { class: 'dim', text: 'Varyasyon: şu anki görünümü isimlendirip saklar, kod gerektirmez. Shader: sıfırdan kendi efektini yazarsın.' }),
      ]);
    }

    const nameVal = draft.builtin ? trStudio(draft.name) : draft.name;
    const nameIn = el('input', {
      class: 'p-in wide', type: 'text', value: nameVal, placeholder: trStudio('Preset adı'),
      oninput: (e) => { draft.name = e.target.value.slice(0, 60); markDirty(); },
    });
    const descVal = draft.builtin ? trStudio(draft.description || '') : (draft.description || '');
    const descIn = el('input', {
      class: 'p-in wide', type: 'text', value: descVal, placeholder: trStudio('Kısa açıklama (isteğe bağlı)'),
      oninput: (e) => { draft.description = e.target.value.slice(0, 160); markDirty(); },
    });

    const kindSeg = el('div', { class: 'segment' });
    [['visualizer', 'Görselleştirici'], ['background', 'Arkaplan']].forEach(([v, t]) => {
      kindSeg.appendChild(
        el('button', {
          class: draft.kind === v ? 'active' : '', type: 'button', text: trStudio(t),
          onclick: () => { draft.kind = v; markDirty(); P().rerender(); },
        })
      );
    });

    // Ad ve tür "Kaydet" grubunda, sağ sütunda; orta sütun yalnız kod
    const rows = [];
    const meta = [
      P().row('Ad', nameIn),
      P().row('Tür', kindSeg),
      P().row('Açıklama', descIn),
    ];

    if (draft.builtin) {
      meta.push(el('div', { class: 'studio-note', text: trStudio('Bu yerleşik bir preset. Kaydettiğinde kendi kopyan oluşturulur; orijinali korunur.') }));
    }

    if (draft.engine === 'variation') {
      rows.push(
        el('div', { class: 'studio-note' }, [
          el('span', { text: trStudio('Bu bir varyasyon presetidir: temel mod') + ' “' + (draft.base || '—') + '” ' + trStudio('ve o anki tüm ayarları saklanır.') }),
        ])
      );
      rows.push(
        el('button', {
          class: 'btn ghost small', type: 'button', icon: 'refresh', text: trStudio('Şu Anki Görünümle Güncelle'),
          onclick: () => {
            const look = currentLook(P().cfg(), draft.kind);
            draft.base = draft.kind === 'background' ? look.background.type : look.visualizer.type;
            draft.overrides =
              draft.kind === 'background'
                ? { background: JSON.parse(JSON.stringify(look.background)) }
                : { visualizer: JSON.parse(JSON.stringify(look.visualizer)), feedback: JSON.parse(JSON.stringify(look.feedback || {})) };
            markDirty();
            P().toast(trStudio('Varyasyon güncel görünümle tazelendi.'), 'ok');
          },
        })
      );
    } else {
      // --- shader editörü ---
      const status = el('div', {
        id: 'studioStatus',
        class: 'studio-status ' + (compileState.ok ? 'ok' : 'err'),
        icon: compileState.ok ? 'check' : 'x',
        text: compileState.ok
          ? trStudio('Derlendi')
          : (compileState.line ? trStudio('Kod satırı') + ' ' + compileState.line + ': ' : '') + trStudio(compileState.message),
      });
      const ed = codeEditor(draft.shader, (v) => { draft.shader = v; markDirty(); scheduleCompile(); });
      ed.id = 'studioCode';

      previewCanvas = el('canvas', { class: 'studio-preview-canvas' });
      const preview = el('div', { class: 'studio-preview' }, [previewCanvas, el('span', { class: 'sp-badge', text: trStudio('canlı') })]);

      rows.push(
        el('div', { class: 'studio-editor-grid' }, [
          el('div', { class: 'sv-card studio-code-col' }, [codeTools(), ed, status]),
          el('div', { class: 'studio-side-col', 'data-studio-side': '1' }, [preview, el('div', { class: 'studio-group', text: trStudio('Parametreler') }), paramsEditor()]),
        ])
      );
      setTimeout(startPreview, 0);
    }

    const actions = el('div', { class: 'studio-actions' }, [
      el('button', { id: 'studioSave', class: 'btn ' + (dirty || !selectedId ? 'primary' : ''), type: 'button', icon: 'save', text: 'Kaydet', onclick: saveDraft }),
      el('button', { class: 'btn', type: 'button', icon: 'play', text: 'Sahnede Kullan', onclick: applyToScene }),
      el('button', {
        class: 'btn ghost small', type: 'button', icon: 'copy', text: 'Çoğalt',
        onclick: () => {
          draft = IS().normalize(Object.assign({}, draft, { id: null, builtin: false, name: draft.name + ' 2' }));
          selectedId = null;
          markDirty();
          P().rerender();
        },
      }),
      el('button', { class: 'btn ghost small', type: 'button', icon: 'export', text: 'Dışa Aktar', onclick: () => exportPreset(false) }),
      draft.builtin
        ? null
        : el('button', { class: 'btn ghost small danger', type: 'button', icon: 'trash', text: 'Sil', onclick: deleteDraft }),
    ]);
    const saveBox = el('div', { class: 'studio-save' }, [el('div', { class: 'studio-group', text: trStudio('Kaydet') })].concat(meta, [actions]));
    const side = rows.length ? rows[rows.length - 1].querySelector && rows[rows.length - 1].querySelector('[data-studio-side]') : null;
    if (side) side.appendChild(saveBox);
    else rows.push(el('div', { class: 'studio-side-col' }, [saveBox]));

    return el('div', { class: 'studio-editor' }, rows);
  }

  // Sahne kartında görünen kompakt preset seçici
  /* Studio presetinin kendi kaydırıcıları, katman denetçisinde. Değerler presete göre tutuluyor
     (custom.params), aynı preseti kullanan katmanlar ve Studio sayfası aynı değeri görür. */
  function presetParams(id) {
    const el = P().el;
    const cfg = P().cfg();
    const nodes = [];
    const active = IS().get(id);
    if (!active || !active.controls || !active.controls.length) return nodes;
    cfg.custom = cfg.custom || {};
    cfg.custom.params = cfg.custom.params || {};
    const store = (cfg.custom.params[active.id] = cfg.custom.params[active.id] || {});
    for (const c of active.controls) {
      const cur = c.name in store ? store[c.name] : c.default;
      const label = trStudio(c.label || c.name);
      if (c.type === 'color') {
        const inp = el('input', {
          type: 'color', value: cur || '#ffffff',
          oninput: (e) => { store[c.name] = e.target.value; P().push(false); },
        });
        nodes.push(P().row(label, inp));
      } else if (c.type === 'toggle') {
        const inp = el('input', { type: 'checkbox', onchange: (e) => { store[c.name] = e.target.checked; P().push(false); } });
        inp.checked = !!cur;
        nodes.push(P().row(label, el('label', { class: 'switch' }, [inp, el('span', { class: 'track' })])));
      } else if (Array.isArray(c.options) && c.options.length) {
        // ISF VALUES/LABELS (#404): seçenekler açılır menüde; değer sayı olarak yazılıyor
        const sel = el('select', { class: 'sel', 'aria-label': label, onchange: (e) => { store[c.name] = Number(e.target.value); P().push(false); } });
        for (const o of c.options) {
          const op = el('option', { value: String(o.value), text: String(o.label) });
          if (Number(o.value) === Number(cur)) op.selected = true;
          sel.appendChild(op);
        }
        nodes.push(P().row(label, sel));
      } else {
        const opts = { min: c.min == null ? 0 : c.min, max: c.max == null ? 1 : c.max, step: c.step == null ? 0.01 : c.step, extend: true };
        nodes.push(window.SVScenePanels.miniSlider(label, () => (c.name in store ? store[c.name] : c.default), (v) => { store[c.name] = v; }, opts));
      }
    }
    return nodes;
  }

  function panel() {
    const el = P().el;
    stopPreview();
    /* Sayfa boş açılmasın: son çalışılan preset, yoksa ilk shader. */
    if (!draft && !selectedId) {
      let last = '';
      try { last = localStorage.getItem('sv-studio-last') || ''; } catch { /* yalnız kolaylık */ }
      const all = IS().all();
      const first = IS().get(last) || all.find((p) => p.engine === 'shader') || all[0];
      if (first) {
        selectedId = first.id;
        draft = JSON.parse(JSON.stringify(first));
        const saved = (P().cfg().custom.params || {})[draft.id] || {};
        for (const c of draft.controls || []) if (c.name in saved) c.value = saved[c.name];
        dirty = false;
        compileNow();
      }
    }
    const toolbar = el('div', { class: 'studio-toolbar' }, [
      el('button', { class: 'btn small', type: 'button', icon: 'plus', text: trStudio('Shader'), title: trStudio('Sıfırdan GLSL shader'), onclick: () => startDraft(() => newShader('visualizer')) }),
      el('button', { class: 'btn small', type: 'button', icon: 'plus', text: trStudio('Varyasyon'), title: trStudio('Şu anki görünümü preset olarak sakla'), onclick: () => startDraft(() => newVariation('visualizer')) }),
      // Simge düğmeleri tek grup: dar sütunda birlikte alt satıra iniyor, biri yalnız kalmıyor
      el('span', { class: 'studio-toolbar-icons' }, [
        el('button', { class: 'icon-btn small', type: 'button', icon: 'import', 'aria-label': trStudio('İçe Aktar'), title: trStudio('Shadertoy / ISF / MilkDrop / .svpreset / .svpack'), onclick: importAny }),
        el('button', { class: 'icon-btn small', type: 'button', icon: 'box', 'aria-label': trStudio('Paket Dışa Aktar'), title: trStudio('Tüm kendi presetlerini tek dosyada paylaş'), onclick: () => exportPreset(true) }),
        el('button', { class: 'icon-btn small', type: 'button', icon: 'folder', 'aria-label': trStudio('Klasör'), title: trStudio('Preset klasörünü aç'), onclick: () => window.api.openPresetsFolder() }),
      ]),
    ]);

    const sidebar = el('div', {
      class: 'studio-sidebar',
      onscroll: (e) => { sidebarScroll = e.target.scrollTop; },
    }, [presetList()]);

    if (sidebarScroll > 0) {
      setTimeout(() => {
        sidebar.scrollTop = sidebarScroll;
        const active = sidebar.querySelector('.studio-item.active');
        if (active) P().revealInList(sidebar, active);
      }, 0);
    }

    return el('div', { class: 'studio' }, [
      el('div', { class: 'studio-body' }, [
        el('div', { class: 'sv-card studio-listcard' }, [
          el('div', { class: 'sv-chead' }, [el('h3', { class: 'sv-grow', text: trStudio('Presetler') })]),
          toolbar,
          sidebar,
        ]),
        el('div', { class: 'studio-main' }, [editor()]),
      ]),
    ]);
  }

  window.SVStudio = { panel, presetParams, selectPreset, currentLook, applyPresetToCfg, presetUsers, deleteMessage, highlight, thumbAsync, importAny };
})();
