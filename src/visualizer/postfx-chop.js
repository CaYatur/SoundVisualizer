/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses vurgusu efekti. Kalıcı kesik değil: vuruşta kısa kararma ve hareket.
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
    if (entry && (type === 'chop' || type === 'blackhit')) entry.audioBand = 'level';
    return entry;
  };

  P.register({
    chop: {
      label: 'Ses Vurgusu',
      listens: true,
      hint: 'Sese göre kısa hareket vurguları vurur: zoom, dönüş, kayma ve renk ayrımı. Kararma yalnız vuruş anında olur ve seçilen sürede söner; iki saniyeden uzun kalmaz. Sessizlik görüntüyü siyah tutmaz. Hareket 0 ise yalnız kısa kararma kalır.',
      displaces: true,
      params: [
        p('depth', 'Vurgu Kararması', 0, 1, 0.01, 0.55),
        p('motion', 'Vurgu Hareketi', 0, 1, 0.01, 0.85),
        p('adapt', 'Vurgu Uyarlaması', 0, 1, 0.01, 1),
        p('threshold', 'Eşik', 0.02, 0.8, 0.01, 0.2),
        p('hold', 'Vurgu Süresi', 0, 2, 0.01, 0.08),
        p('edge', 'Vurgu Yumuşaklığı', 0, 1, 0.01, 0),
      ],
      audio: ['depth', 'motion'],
      frag: `uniform float depth, motion, uGate, uPunch, uKick;
void main(){
  float g = clamp(uGate, 0.0, 1.0) * clamp(depth, 0.0, 1.0);
  float m = clamp(motion, 0.0, 1.0);
  float p = clamp(uPunch, 0.0, 1.0) * m;
  float k = clamp(uKick, -1.0, 1.0);
  float fly = (1.0 - g) * m;
  float push = fly * (0.12 + 0.07 * sin(uTime * 2.6));
  float ang = k * p * 0.16 + k * fly * 0.045 * sin(uTime * 1.15);
  vec2 from = vUV - 0.5;
  float s = sin(ang);
  float co = cos(ang);
  vec2 rot = vec2(co * from.x - s * from.y, s * from.x + co * from.y);
  float z = 1.0 - p * 0.58 - push;
  vec2 slide = vec2(k * (p * 0.24 + fly * 0.04 * sin(uTime * 1.9)), -p * p * 0.09);
  vec2 uv = rot * z + slide + 0.5;
  vec2 off = vec2(k, 0.28) * (p * 0.06 + fly * 0.016);
  vec3 c;
  c.r = texture(uTex, clamp(uv + off, 0.0, 1.0)).r;
  c.g = texture(uTex, clamp(uv, 0.0, 1.0)).g;
  c.b = texture(uTex, clamp(uv - off, 0.0, 1.0)).b;
  c += vec3(p * p * 0.62);
  c = c * (1.0 - g);
  outColor = vec4(c, 1.0);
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
        gl.uniform1f(u('uPunch'), fx._chop.punch || 0);
        gl.uniform1f(u('uKick'), fx._chop.kick || 1);
      },
    },
    blackhit: {
      label: 'Anlık Karartma',
      listens: true,
      hint: 'Vuruşların arasındaki kısa boşlukta görüntü anında kararır ve ses dönünce hemen açılır. Süre boşluğun kendisidir; uzun sessizlikte siyah kalmaz. Hassasiyet, ne kadar sığ bir boşluğun kararacağını seçer.',
      params: [
        p('depth', 'Karartma Derinliği', 0, 1, 0.01, 1),
        p('sensitivity', 'Hassasiyet', 0, 1, 0.01, 0.7),
        p('adapt', 'Karartma Uyarlaması', 0, 1, 0.01, 1),
        p('edge', 'Karartma Yumuşaklığı', 0, 1, 0.01, 0),
      ],
      audio: ['depth'],
      frag: `uniform float depth, sensitivity, adapt, edge, uGate;
void main(){
  float g = clamp(uGate, 0.0, 1.0) * clamp(depth, 0.0, 1.0);
  vec3 c = texture(uTex, vUV).rgb;
  c = c * (1.0 - g);
  outColor = vec4(c, 1.0);
}`,
      bind(gl, owner, fx, u) {
        if (!fx._dip) fx._dip = G.createDipState();
        const params = fx.params || {};
        const gate = G.dip(fx._dip, G.bandEnergy(owner._chopAudio, fx.audioBand || 'level'), owner._chopDt || 1 / 60, {
          sensitivity: params.sensitivity,
          adapt: params.adapt,
          edge: params.edge,
        });
        gl.uniform1f(u('uGate'), gate);
      },
    },
  });
})();
