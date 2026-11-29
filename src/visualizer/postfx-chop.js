/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses kesiği efekti.
 *
 * Küçük resim sayfası bu dosyayı yüklemez: orada efekt zinciri boştur ve
 * dosya anahtara girerse her mod resmi eskirdi. Çizen sayfalar (canlı,
 * dışa aktarım, yayın, panel) postfx.js'ten sonra yükler.
 */
(function () {
  const P = window.SVPostFX;
  const G = window.SVChopGate;
  if (!P || !G || !P.PostFX) return;
  const p = (name, label, min, max, step, def) => ({ name, label, min, max, step, default: def });

  const proto = P.PostFX.prototype;
  if (!proto._chopWrapped) {
    const render = proto.render;
    proto.render = function (source, audio, t, dt, seeThrough) {
      this._chopAudio = audio || null;
      this._chopDt = dt > 0 ? dt : 1 / 60;
      return render.call(this, source, audio, t, dt, seeThrough);
    };
    proto._chopWrapped = true;
  }

  const origEntry = P.defaultChainEntry;
  P.defaultChainEntry = function (type) {
    const entry = origEntry(type);
    if (entry && type === 'chop') entry.audioBand = 'level';
    return entry;
  };

  P.register({
    chop: {
      label: 'Ses Kesiği',
      listens: true,
      hint: 'Şarkı kesildiğinde görüntü simsiyah kesilir ve ses dönünce açılır. Uyarlama, eşiği parçanın kendi yüksekliğine göre kaydırır. Anlık kesim için uyarlamayı kapatıp eşiği elle koyun.',
      params: [
        p('depth', 'Kesik Derinliği', 0, 1, 0.01, 1),
        p('adapt', 'Kesik Uyarlaması', 0, 1, 0.01, 1),
        p('threshold', 'Eşik', 0.02, 0.8, 0.01, 0.2),
        p('hold', 'Kesik Tutması', 0, 0.25, 0.005, 0.03),
        p('edge', 'Kesik Yumuşaklığı', 0, 1, 0.01, 0),
      ],
      audio: ['depth'],
      frag: `uniform float depth, uGate;
void main(){
  vec3 c = texture(uTex, vUV).rgb;
  float g = clamp(uGate, 0.0, 1.0) * clamp(depth, 0.0, 1.0);
  outColor = vec4(c * (1.0 - g), 1.0);
}`,
      bind(gl, owner, fx, u) {
        if (!fx._chop) fx._chop = G.createState();
        const params = fx.params || {};
        const gate = G.step(fx._chop, G.bandEnergy(owner._chopAudio, fx.audioBand || 'level'), owner._chopDt || 1 / 60, {
          adapt: params.adapt,
          threshold: params.threshold,
          hold: params.hold,
          edge: params.edge,
        });
        gl.uniform1f(u('uGate'), gate);
      },
    },
  });
})();
