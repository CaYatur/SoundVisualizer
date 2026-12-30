/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Zaman çizelgesi DÜZENLEME İŞLEMLERİ (#636) — saf veri, saf aritmetik.
 *
 * Panel tuvali çiziyor ve fareyi dinliyor; bir klibi bölmek, çoğaltmak,
 * kaydırmak ya da geri almak burada. Ayrı olmalarının sebebi test: bu
 * işlemler DOM olmadan, tek tek sınanabiliyor ve bir gösteriyi bozan hata
 * çoğunlukla tam buralarda (kimlik çakışması, sıfır süreli parça, eski bir
 * anlık görüntünün yeni işin üstüne yazılması).
 */
(function () {
  function num(v, fallback) {
    v = Number(v);
    return isFinite(v) ? v : fallback;
  }

  function TL() {
    if (typeof window !== 'undefined' && window.SVTimeline) return window.SVTimeline;
    try {
      return require('./timeline.js');
    } catch (e) {
      return null;
    }
  }

  // ==========================================================================
  // Geri al / yinele
  //
  // Anlık görüntü bir METİN (parçalar, işaretler, döngü). Metin karşılaştırması
  // iki şeyi birden sağlıyor: aynı görüntü iki kez yığına girmiyor ve
  // yapılandırma DIŞARIDAN değiştiyse (sahne uygulandı, ayar dosyası yüklendi,
  // deste kaydı parça ekledi) `sync` bunu görüp geçmişi yeni bir tabanla
  // başlatıyor. Başlatmasaydı Ctrl+Z eski bir gösteriyi yeni işin üstüne
  // yapıştırırdı.
  // ==========================================================================
  function History(limit) {
    this.limit = Math.max(2, num(limit, 100) | 0);
    this.stack = [];
    this.idx = -1;
  }
  History.prototype.reset = function (snap) {
    this.stack = [snap];
    this.idx = 0;
  };
  History.prototype.current = function () {
    return this.idx >= 0 ? this.stack[this.idx] : null;
  };
  // Yapılandırma geçmişin başındakinden farklıysa yeni taban
  History.prototype.sync = function (snap) {
    if (this.idx < 0 || this.stack[this.idx] !== snap) this.reset(snap);
  };
  History.prototype.push = function (snap) {
    if (this.idx >= 0 && this.stack[this.idx] === snap) return false;
    this.stack = this.stack.slice(0, this.idx + 1);
    this.stack.push(snap);
    if (this.stack.length > this.limit) this.stack.splice(0, this.stack.length - this.limit);
    this.idx = this.stack.length - 1;
    return true;
  };
  History.prototype.canUndo = function () {
    return this.idx > 0;
  };
  History.prototype.canRedo = function () {
    return this.idx >= 0 && this.idx < this.stack.length - 1;
  };
  History.prototype.undo = function () {
    if (!this.canUndo()) return null;
    this.idx--;
    return this.stack[this.idx];
  };
  History.prototype.redo = function () {
    if (!this.canRedo()) return null;
    this.idx++;
    return this.stack[this.idx];
  };

  /* Geçmişe giren kısım. Tempo da giriyor: cetvelde düzenlendiği için
     düzenlemenin bir parçası (bir DAW'da da tempo değişimi geri alınıyor).
     Önce "ayrı bir ayar" diye girmiyordu; o zaman yalnız tek bir BPM vardı.
     Her tempo düzenlemesi de bu yüzden commit() üzerinden geçiyor: yoksa
     sonraki bir klip adımını geri almak BPM'i de sessizce geri alırdı. */
  function snapshot(tlCfg) {
    const c = tlCfg || {};
    const s = { tracks: c.tracks || [], markers: c.markers || [], loop: c.loop || null,
      tempo: Array.isArray(c.tempo) ? c.tempo : null };
    // Ses parçaları (#1171) aynı geri al adımında; yoksa anlık görüntü eskisiyle aynı
    if (Array.isArray(c.audioTracks)) s.audioTracks = c.audioTracks;
    return JSON.stringify(s);
  }

  function restore(tlCfg, snap) {
    const s = JSON.parse(snap);
    tlCfg.tracks = s.tracks;
    tlCfg.markers = s.markers;
    if (s.loop) tlCfg.loop = s.loop;
    if (Array.isArray(s.tempo)) tlCfg.tempo = s.tempo;
    if (Array.isArray(s.audioTracks)) tlCfg.audioTracks = s.audioTracks;
    else delete tlCfg.audioTracks;
    return tlCfg;
  }

  // ==========================================================================
  // Tempo değişimleri (#636)
  //
  // Yapılandırmanın tempo listesi: [{ t, bpm, beatsPerBar }], sıralı, ilki
  // 0'da. Model (SVTimeline.makeTempoMap) birikimli vuruşları bu listeden
  // hesaplıyor; burada yalnız düz liste düzenleniyor. Hepsi YENİ bir liste
  // döndürüyor. İlk giriş hiç silinmiyor ve taşınmıyor: parçanın başındaki
  // tempo o.
  // ==========================================================================
  const TEMPO_GAP = 0.05; // iki tempo değişimi arasındaki en kısa süre (sn)

  function tempoList(map) {
    const src = Array.isArray(map) && map.length ? map : [{ t: 0, bpm: 120, beatsPerBar: 4 }];
    const out = src.map((e) => ({
      t: Math.max(0, Number(e.t) || 0),
      bpm: Math.max(1, Math.min(999, Number(e.bpm) || 120)),
      beatsPerBar: Math.max(1, Math.min(16, Math.round(Number(e.beatsPerBar) || 4))),
    })).sort((a, b) => a.t - b.t);
    out[0].t = 0;
    return out;
  }

  // t anında geçerli olan tempo girişinin sırası
  function tempoIndexAt(list, t) {
    let i = 0;
    for (let k = 1; k < list.length; k++) {
      if (list[k].t <= t + 1e-9) i = k;
      else break;
    }
    return i;
  }

  /* t'ye bir tempo değişimi. BPM verilmezse o andaki tempo (değişim çizgisi
     yerinde, sonra düzenlenir). Aynı yerde zaten varsa yenisi eklenmiyor. */
  function addTempoChange(map, t, bpm) {
    const list = tempoList(map);
    t = Math.max(0, Number(t) || 0);
    const at = tempoIndexAt(list, t);
    if (Math.abs(list[at].t - t) < TEMPO_GAP) return { list, index: at };
    const cur = list[at];
    const e = { t, bpm: bpm == null ? cur.bpm : Math.max(1, Math.min(999, Number(bpm) || cur.bpm)), beatsPerBar: cur.beatsPerBar };
    list.splice(at + 1, 0, e);
    return { list, index: at + 1 };
  }

  // Komşularının arasında kalacak şekilde taşı; ilk giriş yerinde
  function moveTempoChange(map, i, t) {
    const list = tempoList(map);
    if (!(i > 0 && i < list.length)) return list;
    const lo = list[i - 1].t + TEMPO_GAP;
    const hi = i + 1 < list.length ? list[i + 1].t - TEMPO_GAP : Infinity;
    list[i].t = Math.max(lo, Math.min(hi, Number(t) || 0));
    return list;
  }

  function removeTempoChange(map, i) {
    const list = tempoList(map);
    if (i > 0 && i < list.length) list.splice(i, 1);
    return list;
  }

  function setTempo(map, i, patch) {
    const list = tempoList(map);
    const e = list[i];
    if (!e) return list;
    if (patch && patch.bpm != null) e.bpm = Math.max(1, Math.min(999, Number(patch.bpm) || e.bpm));
    if (patch && patch.beatsPerBar != null) e.beatsPerBar = Math.max(1, Math.min(16, Math.round(Number(patch.beatsPerBar) || e.beatsPerBar)));
    return list;
  }

  /* TEMPOYU PARÇAYA OTURT (#373). start..end arası (ses klibi) `bpm` olur ve `down` anına bir
     ölçü başı düşer. Izgara baştan sayıldığı için klibin başından ölçü başına kadar olan kısa
     giriş, arası tam ölçü tutacak tempoyu alır. Klibin dışındaki tempo değişimleri kalır;
     klipten sonra başka değişim yoksa yeni tempo sürer. */
  function alignTempo(map, start, end, down, bpm) {
    const src = tempoList(map);
    const bar = src[tempoIndexAt(src, start)].beatsPerBar;
    const barSec = (60 / bpm) * bar;
    // Vuruş sayısı, haritadaki kuralla aynı
    const beatAt = (t) => {
      let b = 0;
      for (let i = 0; i < src.length && src[i].t < t; i++) b += ((Math.min(t, i + 1 < src.length ? src[i + 1].t : t) - src[i].t) * src[i].bpm) / 60;
      return b;
    };
    let d = down;
    while (d - barSec >= start + 1e-6) d -= barSec;
    while (d < start - 1e-6) d += barSec;
    const keep = src.filter((e) => e.t < start - 1e-6);
    const after = src.filter((e) => e.t > end + 1e-6);
    const b0 = beatAt(start);
    const whole = Math.abs(b0 / bar - Math.round(b0 / bar)) < 1e-4;
    if (d - start < 1e-4 && whole) return keep.concat([{ t: start, bpm, beatsPerBar: bar }], after);
    // Giriş en az yarım ölçü: çok kısa aralık aşırı bir tempo isterdi
    if (d - start < barSec / 2) d += barSec;
    const target = Math.max(Math.floor(b0 / bar) + 1, Math.round((b0 + ((d - start) * bpm) / 60) / bar)) * bar;
    const lead = ((target - b0) * 60) / (d - start);
    return keep.concat([{ t: start, bpm: lead, beatsPerBar: bar }, { t: d, bpm, beatsPerBar: bar }], after);
  }

  // ==========================================================================
  // Klip işlemleri
  // ==========================================================================
  const MIN_DUR = 0.05;

  /* Klibi `t` anında ikiye böl. Sol parça yerinde kısalıyor, sağ parça yeni
     kimlikle dönüyor. Sağ parçanın kırpma başı ilerliyor: bir video klibi
     bölününce ikinci yarı kaldığı yerden sürmeli, baştan başlamamalı.
     Parçalardan biri en kısa süreden kısa kalacaksa bölünmüyor (null). */
  /* Klip yerel kopyası (Timeline kullan, klip düzenleme) kopyalanan klipte
     DERİN kopyalanır ve katman kimlikleri yenilenir: iki örnek aynı nesneyi
     paylaşırsa birini düzenlemek ötekini de değiştirirdi. */
  let isoSeq = 0;
  function isolateLocal(copy) {
    if (!copy || !copy.local || !copy.local.data) return copy;
    copy.local = JSON.parse(JSON.stringify(copy.local));
    const layers = Array.isArray(copy.local.data.layers) ? copy.local.data.layers : [];
    const map = {};
    for (const l of layers) {
      if (!l) continue;
      isoSeq = (isoSeq + 1) % 0x7fffffff;
      const nid = 'ly_' + Date.now().toString(36) + '_' + isoSeq.toString(36) + Math.floor(Math.random() * 0xffff).toString(36);
      if (l.id) map[l.id] = nid;
      l.id = nid;
    }
    for (const l of layers) if (l && l.mask && map[l.mask.from]) l.mask.from = map[l.mask.from];
    return copy;
  }

  /* SOL KENARDAN KIRP: klibin sonu yerinde kalır, görünen kareler kaymaz; bölmedeki gibi
     kaynağın başı kırpılan süre × hız kadar ilerler. `o`: sürüklemenin başındaki
     { start, dur, inPoint, outPoint } (her adım ondan hesaplanır), `srcDur`: dosya süresi
     (biliniyorsa). Kaynağın başından öteye uzatılınca baş 0'da kalır. */
  function trimStart(clip, o, start, tl, srcDur) {
    const end = o.start + o.dur;
    clip.start = Math.min(start, end - 0.05);
    clip.dur = end - clip.start;
    const a = num(o.inPoint, 0);
    const b = num(o.outPoint, 0);
    clip.inPoint = o.inPoint;
    clip.outPoint = o.outPoint;
    const moved = clip.start - o.start;
    if (Math.abs(moved) < 1e-9 || (clip.type === 'video' && clip.freeze === true)) return clip;
    const TC = typeof require === 'function' && typeof module !== 'undefined' ? require('./timeline-compose.js') : window.SVTimelineCompose;
    const flat = clip.speed > 0 ? clip.speed : 1;
    let used = moved * flat;
    if (tl && TC && TC.clipSpeedAt && TC.clipSpeedAt(tl, clip, o.start) != null) {
      // Hız rampası: geçen kaynak süresi hızın integrali
      const n = Math.max(1, Math.min(2000, Math.ceil(Math.abs(moved) * 60)));
      used = 0;
      for (let i = 0; i < n; i++) {
        const v = TC.clipSpeedAt(tl, clip, o.start + ((i + 0.5) / n) * moved);
        used += ((v == null ? flat : v) * moved) / n;
      }
    }
    if (clip.type === 'video' && clip.reverse === true) {
      const last = b > 0 ? b : num(srcDur, 0);
      if (last > 0) clip.outPoint = Math.max(a + 0.05, srcDur > 0 ? Math.min(srcDur, last - used) : last - used);
      return clip;
    }
    let at = Math.max(0, a + used);
    const stop = clip.type === 'video' ? (b > 0 ? b : num(srcDur, 0)) : 0;
    // Dönen video bir turdan fazla kırpıldı: aynı kare, turun içindeki yeriyle
    if (stop - a > 0.1 && at > stop - 0.05) at = clip.loop === false ? stop - 0.05 : a + ((at - a) % (stop - a));
    clip.inPoint = at;
    return clip;
  }

  function splitFades(left, right, leftDur, rightDur) {
    left.fadeIn = Math.min(num(left.fadeIn, 0), leftDur);
    left.fadeOut = 0;
    right.fadeIn = 0;
    right.fadeOut = Math.min(num(right.fadeOut, 0), rightDur);
  }

  function splitClip(clip, t) {
    if (!clip) return null;
    t = num(t, NaN);
    const end = clip.start + clip.dur;
    if (!(t > clip.start + MIN_DUR - 1e-9) || !(t < end - MIN_DUR + 1e-9)) return null;
    const leftDur = t - clip.start;
    const used = leftDur * (num(clip.speed, 1) || 1);
    const spec = { id: undefined, start: t, dur: end - t, inPoint: num(clip.inPoint, 0) + used };
    /* Video düzenleyici (#1174). Donuk kare: iki parça da aynı karede. Geri oynatma:
       video bölgenin SONUNDAN geriye akar; sol parça sondaki `used` saniyeyi, sağ parça
       kalanı alır (çıkış noktası biliniyorsa; bilinmiyorsa dosya süresi gerekir, eski
       davranış). */
    if (clip.type === 'video' && clip.freeze === true) spec.inPoint = num(clip.inPoint, 0);
    else if (clip.type === 'video' && clip.reverse === true && num(clip.outPoint, 0) > 0) {
      const cutAt = Math.max(num(clip.inPoint, 0), num(clip.outPoint, 0) - used);
      spec.inPoint = num(clip.inPoint, 0);
      spec.outPoint = cutAt;
      clip.inPoint = cutAt;
    }
    const right = TL().makeClip(Object.assign({}, clip, spec));
    if (clip.color) right.color = clip.color;
    isolateLocal(right);
    clip.dur = leftDur;
    // Kesim yeri kesintisiz: giriş solması solda, çıkış solması sağda kalır (ses klipleriyle aynı)
    splitFades(clip, right, leftDur, right.dur);
    if (clip.audio && right.audio) {
      clip.audio = Object.assign({}, clip.audio);
      right.audio = Object.assign({}, right.audio);
      splitFades(clip.audio, right.audio, leftDur, right.dur);
    }
    return right;
  }

  /* BİRLEŞTİR (#1174): aynı videonun art arda iki parçası (bölmenin tersi). Aynı kaynak,
     bitişik (1 ms), aynı hız, ikincinin kırpma başı birincinin bittiği yer, aynı
     dönüşüm/kırpma/sığdırma/ses; donuk kare ve geri oynatmada birleştirilmez. */
  function canJoinVideo(a, b) {
    if (!a || !b || a.type !== 'video' || b.type !== 'video' || a.ref !== b.ref) return false;
    if (a.freeze || b.freeze || a.reverse || b.reverse) return false;
    if (Math.abs(a.start + a.dur - b.start) > 1e-3) return false;
    const sa = num(a.speed, 1) || 1;
    if (Math.abs(sa - (num(b.speed, 1) || 1)) > 1e-6) return false;
    if (Math.abs(num(a.inPoint, 0) + a.dur * sa - num(b.inPoint, 0)) > 1e-3) return false;
    const same = (k) => JSON.stringify(a[k] || null) === JSON.stringify(b[k] || null);
    // Ses solmaları karşılaştırılmaz: bölmede giriş solda, çıkış sağda kalıyor
    const snd = (c) => (c.audio ? JSON.stringify([c.audio.on === true, num(c.audio.gain, 0), c.audio.mute === true]) : '');
    return snd(a) === snd(b) && ['transform', 'crop', 'fit', 'target', 'opacity'].every(same) && (a.loop !== false) === (b.loop !== false);
  }
  function joinVideo(a, b) {
    if (!canJoinVideo(a, b)) return false;
    a.dur = a.dur + b.dur;
    a.outPoint = b.outPoint != null ? b.outPoint : a.outPoint;
    a.fadeOut = b.fadeOut || 0;
    if (a.audio && b.audio) a.audio = Object.assign({}, a.audio, { fadeOut: num(b.audio.fadeOut, 0) });
    return true;
  }

  /* BOŞLUĞU KAPATARAK SİL (#1174): seçili klipler parçadan çıkar, aynı parçada
     arkalarındaki klipler BOŞALAN süre kadar sola kayar: üst üste binen silinenler bir kez
     sayılır, kalan bir klibin örttüğü yer boşalmış sayılmaz. Dönen: silinen sayı. */
  function rippleDelete(track, ids) {
    if (!track || !Array.isArray(track.clips)) return 0;
    const want = new Set(ids || []);
    const gone = track.clips.filter((c) => want.has(c.id)).sort((x, y) => x.start - y.start);
    if (!gone.length) return 0;
    track.clips = track.clips.filter((c) => !want.has(c.id));
    const kept = track.clips.map((c) => [c.start, c.start + c.dur]).sort((x, y) => x[0] - y[0]);
    const free = [];
    let last = -Infinity;
    for (const g of gone) {
      let from = Math.max(g.start, last);
      const to = g.start + g.dur;
      last = Math.max(last, to);
      for (const [a, b] of kept) {
        if (b <= from) continue;
        if (a >= to) break;
        if (a > from) free.push([from, a]);
        from = Math.max(from, b);
      }
      if (to > from) free.push([from, to]);
    }
    for (const c of track.clips) {
      let shift = 0;
      for (const [a, b] of free) if (b <= c.start + 1e-9) shift += b - a;
      if (shift > 0) c.start = Math.max(0, c.start - shift);
    }
    sortClips(track);
    return gone.length;
  }

  /* Çoğalt: kopya aslının hemen ardına (Ableton'daki gibi). Kopya yeni
     kimlik alıyor; aynı kimlik iki klipte olsaydı seçim ve "son uygulanan
     klip" kaydı ikisini ayıramazdı. */
  function duplicateClip(clip) {
    const copy = TL().makeClip(Object.assign({}, clip, { id: undefined, start: clip.start + clip.dur }));
    if (clip.color) copy.color = clip.color;
    return isolateLocal(copy);
  }

  // Panodan yapıştırma: verilen başlangıçta, yeni kimlikle
  function pasteClip(clip, at) {
    const copy = TL().makeClip(Object.assign({}, clip, { id: undefined, start: Math.max(0, num(at, 0)) }));
    if (clip.color) copy.color = clip.color;
    return isolateLocal(copy);
  }

  function sortClips(track) {
    if (track && Array.isArray(track.clips)) track.clips.sort((a, b) => a.start - b.start);
    return track;
  }

  // ==========================================================================
  // Çoklu seçim (#636 TL-2)
  //
  // Seçim kimliklerle tutuluyor ({ trackId, clipId }); model her çizimde
  // yeniden kurulduğu için nesne tutmak bir sonraki çizimde bayatlardı.
  // ==========================================================================

  // Kutu seçimi: [t0, t1] aralığına değen, [i0, i1] şeritlerindeki klipler
  function clipsInRect(tl, t0, t1, i0, i1) {
    const a = Math.min(num(t0, 0), num(t1, 0));
    const b = Math.max(num(t0, 0), num(t1, 0));
    const lo = Math.max(0, Math.min(i0, i1));
    const hi = Math.max(i0, i1);
    const out = [];
    ((tl && tl.tracks) || []).forEach((trk, i) => {
      // Kilitli parçanın klipleri seçilemez (kutu seçimi de almaz)
      if (i < lo || i > hi || trk.kind !== 'clip' || trk.locked) return;
      for (const c of trk.clips || []) {
        if (c.start < b && c.start + c.dur > a) out.push({ trackId: trk.id, clipId: c.id });
      }
    });
    return out;
  }

  /* Grup taşımada ortak kayma: hiçbir klip sıfırın soluna geçmesin. Tek
     tek sınırlamak grubun biçimini bozardı (baştaki klip dururken
     arkadakiler ona yığılırdı). */
  function groupDelta(starts, delta) {
    if (!starts.length) return 0;
    return Math.max(num(delta, 0), -Math.min.apply(null, starts));
  }

  /* ÇOK PARÇALI KOPYALA / YAPIŞTIR. Şerit farkı KLİP PARÇALARI arasında sayılıyor
     (otomasyon parçaları atlanır): eskiden ham sıra farkı tutuluyordu, arada bir otomasyon
     parçası varsa ya da yapıştırma tabanı farklı bir yerdeyse göreli şerit "uygun değil"
     sayılıp klip taban şeride düşüyordu. Farklı parçalardaki klipler tek şeride yığılıyor,
     sıraları ve aralıkları bozuluyordu.

     Çapa: en üstteki klip parçası ve en erken başlangıç. Her klip çapaya göre şerit ve
     zaman farkını korur. Hedef son klip parçasının ötesine taşarsa sona YENİ klip parçaları
     eklenir (sıra hiç değişmez, sıkıştırılmaz). Hedeflerden biri kilitliyse yapıştırma
     bütünüyle yapılmaz (boş liste): bir kısmını yapıştırıp kalanı kaydırmak grubun biçimini
     bozardı.

     `picked`: [{ trackIndex, clip }], `tl` verilirse şerit farkı klip parçası sırasıyla. */
  function clipOrdinals(tl) {
    const out = [];
    ((tl && tl.tracks) || []).forEach((t, i) => { if (t && t.kind === 'clip') out.push(i); });
    return out;
  }
  function copyGroup(picked, tl) {
    if (!picked || !picked.length) return null;
    const ords = tl ? clipOrdinals(tl) : null;
    const lane = (i) => (ords && ords.indexOf(i) >= 0 ? ords.indexOf(i) : i);
    const base = Math.min.apply(null, picked.map((p) => lane(p.trackIndex)));
    const t0 = Math.min.apply(null, picked.map((p) => p.clip.start));
    const t1 = Math.max.apply(null, picked.map((p) => p.clip.start + p.clip.dur));
    const items = picked.map((p) => ({ dTrack: lane(p.trackIndex) - base, dStart: p.clip.start - t0, clip: JSON.parse(JSON.stringify(p.clip)) }));
    // Belirli sıra: şerit, sonra başlangıç (seçim sırası sonucu değiştirmesin)
    items.sort((a, b) => a.dTrack - b.dTrack || a.dStart - b.dStart);
    return { span: t1 - t0, lanes: 'clip', items };
  }

  /* Yapıştırma: grup `at` anına, `baseIndex` şeridinin klip sırasından başlayarak.
     Dönen: [{ trackIndex, clip }] — yeni kimliklerle; gerekirse tl.tracks sonuna klip
     parçası eklenmiş olur. Kilitli hedef: []. */
  function pasteGroup(tl, board, at, baseIndex) {
    if (!board || !board.items || !tl) return [];
    if (!Array.isArray(tl.tracks)) tl.tracks = [];
    const ords = clipOrdinals(tl);
    let baseOrd = ords.indexOf(baseIndex);
    if (baseOrd < 0) {
      // Taban klip parçası değil: ondan sonraki ilk klip parçası, yoksa sona eklenecek olan
      baseOrd = ords.filter((i) => i < baseIndex).length;
    }
    const need = baseOrd + Math.max.apply(null, board.items.map((it) => it.dTrack));
    for (let k = 0; k <= need; k++) {
      const i = ords[k];
      if (i != null && tl.tracks[i].locked && board.items.some((it) => baseOrd + it.dTrack === k)) return [];
    }
    const T = TL();
    while (ords.length <= need) {
      const trk = T && T.makeTrack ? T.makeTrack({ kind: 'clip' }) : { id: 'trk_' + Date.now().toString(36) + ords.length, kind: 'clip', name: 'Parça', clips: [] };
      tl.tracks.push(trk);
      ords.push(tl.tracks.length - 1);
    }
    const t = Math.max(0, num(at, 0));
    return board.items.map((it) => ({ trackIndex: ords[baseOrd + it.dTrack], clip: pasteClip(it.clip, t + it.dStart) }));
  }

  // Grubu çoğalt: kopyalar grubun hemen ardına, aynı şeritlere
  function duplicateGroup(tl, picked) {
    const board = copyGroup(picked, tl);
    if (!board) return [];
    const base = Math.min.apply(null, picked.map((p) => p.trackIndex));
    const t0 = Math.min.apply(null, picked.map((p) => p.clip.start));
    return pasteGroup(tl, board, t0 + board.span, base);
  }

  /* Izgaranın bir adımı (saniye): kaydırma okları bu kadar taşıyor.
     Yakalama kapalıyken 0,1 sn; "kare" kipinde bir kare. Adım o andaki
     tempodan: tempo haritası değişiyorsa ölçü uzunluğu da değişir. */
  function gridStep(tempo, mode, fps, at) {
    const T = TL();
    if (mode === 'frame') return 1 / Math.max(1, num(fps, 60));
    if (mode === '1s') return 1;
    if (mode === '0.5s') return 0.5;
    if (mode === 'off' || !T) return 0.1;
    const beat = { beat: 1, half: 0.5, quarter: 0.25 }[mode];
    const t = Math.max(0, num(at, 0));
    const b0 = T.secondsToBeats(tempo, t);
    if (beat) return Math.max(1e-3, T.beatsToSeconds(tempo, b0 + beat) - t);
    // Ölçü: o andaki segmentin ölçü uzunluğu
    const bpb = Math.max(1, num(T.secondsToBars(tempo, t).beatsPerBar, 4));
    return Math.max(1e-3, T.beatsToSeconds(tempo, b0 + bpb) - t);
  }

  /* Hepsini sığdır: çizelgenin tamamı görünür genişliğe, sağda biraz pay.
     Boş ya da çok kısa çizelge 8 saniyelik bir görünüm alıyor; sıfıra
     bölünüp sonsuz yakınlaşma olmasın. */
  function fitView(length, width, minZoom, maxZoom) {
    const span = Math.max(8, num(length, 0) * 1.05);
    const w = Math.max(50, num(width, 800));
    const z = Math.max(num(minZoom, 4), Math.min(num(maxZoom, 400), w / span));
    return { zoom: z, scroll: 0 };
  }

  // ==========================================================================
  // Renkler
  // ==========================================================================
  /* Tür başına varsayılan renk: tuvalde türler renginden ayırt edilsin.
     Klibin kendi rengi, yoksa parçanın rengi, yoksa bu. */
  const SCENE_TINTS = ['#a8843f', '#4f79ad', '#b0524f', '#7560b5', '#3f9272', '#a15a7e', '#5a8f9e', '#8a7a4f'];
  const TYPE_COLORS = {
    scene: '#4f8cff',
    preset: '#a970ff',
    palette: '#ffb020',
    background: '#2f9d8a',
    video: '#28c76f',
    image: '#20c9d6',
    shader: '#ff5ca8',
    logo: '#e0a24a',
    action: '#9aa0aa',
  };
  function clipColor(clip, track) {
    const ok = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
    if (clip && ok(clip.color)) return clip.color;
    if (track && ok(track.color)) return track.color;
    /* Sahne klipleri birbirinden ayrılsın: aynı sahne hep aynı ton. */
    if (clip && clip.type === 'scene' && clip.ref) {
      let h = 0;
      for (const ch of String(clip.ref)) h = (h * 31 + ch.charCodeAt(0)) | 0;
      return SCENE_TINTS[Math.abs(h) % SCENE_TINTS.length];
    }
    return TYPE_COLORS[clip && clip.type] || TYPE_COLORS.scene;
  }


  // --------------------------------------------------------------------------
  // NLE düzenleme yardımcıları (#957): parçalar arası taşıma, mıknatıslı
  // yakalama, otomasyon hedef bilgisi ve kayıt
  // --------------------------------------------------------------------------

  /* Klibi başka bir parçaya taşı. Yalnız klip parçaları uyumlu; otomasyon
     parçası klip almaz. Kilitli hedef reddediliyor. Hedef sıra parça
     sayısına eşitse (son parçanın altı) yeni bir klip parçası açılıyor;
     `makeTrack` verilmediyse açılamaz. Dönen: taşındığı parça ya da null. */
  function moveClipToTrack(tl, clip, toIndex, makeTrack) {
    if (!tl || !Array.isArray(tl.tracks) || !clip) return null;
    const from = tl.tracks.find((t) => t.kind === 'clip' && Array.isArray(t.clips) && t.clips.indexOf(clip) >= 0);
    if (!from || from.locked) return null;
    let to = tl.tracks[toIndex];
    if (!to) {
      if (toIndex !== tl.tracks.length || typeof makeTrack !== 'function') return null;
      to = makeTrack();
      if (!to) return null;
      tl.tracks.push(to);
    }
    if (to.kind !== 'clip' || to.locked) return null;
    if (to === from) return from;
    from.clips.splice(from.clips.indexOf(clip), 1);
    to.clips.push(clip);
    sortClips(to);
    return to;
  }

  /* Komşu klip parçası: `dir` -1 yukarı, +1 aşağı; araya giren otomasyon
     ve kilitli parçalar atlanıyor. Yoksa -1. */
  function adjacentClipTrack(tl, index, dir) {
    if (!tl || !Array.isArray(tl.tracks)) return -1;
    for (let i = index + dir; i >= 0 && i < tl.tracks.length; i += dir) {
      const t = tl.tracks[i];
      if (t.kind === 'clip' && !t.locked) return i;
    }
    return -1;
  }

  /* Mıknatıslı yakalama: `t` bir adayın `tol` saniye yakınındaysa ona
     oturur. Adaylar klip kenarları, işaretler, oynatma kafası. En yakın
     aday kazanıyor; hiçbiri yakın değilse null. */
  function magnetSnap(t, candidates, tol) {
    let best = null;
    let bd = tol;
    for (const c of candidates || []) {
      if (!isFinite(c)) continue;
      const d = Math.abs(c - t);
      if (d <= bd) { bd = d; best = c; }
    }
    return best;
  }

  // Bir parça dışındaki kliplerin kenarları, işaretler ve kafa
  function snapCandidates(tl, playhead, skipClips) {
    const out = [];
    const skip = skipClips || [];
    for (const trk of (tl && tl.tracks) || []) {
      if (trk.kind !== 'clip') continue;
      for (const c of trk.clips) {
        if (skip.indexOf(c) >= 0) continue;
        out.push(c.start, c.start + c.dur);
      }
    }
    for (const m of (tl && tl.markers) || []) out.push(m.t);
    if (isFinite(playhead)) out.push(playhead);
    return out;
  }

  /* Otomasyon hedefinin okunur bilgisi: katalogdaki ad, grup ve aralık.
     Katalogda yoksa yolun son parçası ad; aralık mevcut değerden. */
  function targetInfo(catalog, path, current) {
    const cat = Array.isArray(catalog) ? catalog : [];
    const hit = cat.find((c) => c.path === path);
    let min;
    let max;
    if (hit && hit.min != null && hit.max != null) { min = hit.min; max = hit.max; }
    else {
      const v = typeof current === 'number' && isFinite(current) ? current : 1;
      if (v >= 0 && v <= 1) { min = 0; max = 1; }
      else { const span = Math.max(1, Math.abs(v) * 2); min = v - span; max = v + span; }
    }
    const last = String(path || '').split('.').pop();
    return { path, label: hit ? hit.label : last, group: hit ? hit.group : '', min, max, known: !!hit };
  }

  // Aramada eşleşen hedefler: ad, grup ya da yol, büyük/küçük harf ve Türkçe i duyarsız
  function filterTargets(catalog, q) {
    const norm = (s) => String(s || '').toLocaleLowerCase('tr');
    const words = norm(q).split(/\s+/).filter(Boolean);
    return (catalog || []).filter((c) => {
      const hay = norm(c.group + ' ' + (c.sub || '') + ' ' + c.label + ' ' + (c.keys || '') + ' ' + c.path);
      return words.every((w) => hay.indexOf(w) >= 0);
    });
  }

  /* Kayıt: gerçek değeri 0..1'e çevirip anahtara yaz. `gap` saniyeden yakın
     anahtar varsa EN YAKININI güncelliyor; nokta yağmuru olmuyor. */
  function recordKey(trk, t, value, gap) {
    if (!trk || !Array.isArray(trk.keys)) return null;
    const span = trk.max - trk.min;
    const v = span ? Math.max(0, Math.min(1, (value - trk.min) / span)) : 0;
    const g = gap == null ? 0.1 : gap;
    let near = null;
    for (const k of trk.keys) {
      const d = Math.abs(k.t - t);
      if (d < g && (!near || d < Math.abs(near.t - t))) near = k;
    }
    if (near) { near.v = v; return near; }
    const k = { t: Math.max(0, t), v, curve: 'linear' };
    trk.keys.push(k);
    trk.keys.sort((a, b) => a.t - b.t);
    return k;
  }

  // Birden çok şerit aynı hedefi sürüyorsa: sonuncusu kazanır, diğerleri uyarı alır
  function duplicateTargets(tl) {
    const seen = {};
    const dup = new Set();
    for (const t of (tl && tl.tracks) || []) {
      if (t.kind !== 'automation' || !t.target) continue;
      if (seen[t.target]) { dup.add(seen[t.target]); dup.add(t.id); }
      seen[t.target] = t.id;
    }
    return dup;
  }

  const api = {
    moveClipToTrack,
    adjacentClipTrack,
    magnetSnap,
    snapCandidates,
    targetInfo,
    filterTargets,
    recordKey,
    duplicateTargets,
    History,
    snapshot,
    restore,
    MIN_DUR,
    splitClip,
    trimStart,
    canJoinVideo,
    joinVideo,
    rippleDelete,
    duplicateClip,
    pasteClip,
    sortClips,
    clipsInRect,
    groupDelta,
    copyGroup,
    pasteGroup,
    duplicateGroup,
    gridStep,
    fitView,
    TYPE_COLORS,
    clipColor,
    TEMPO_GAP,
    tempoList,
    tempoIndexAt,
    alignTempo, addTempoChange,
    moveTempoChange,
    removeTempoChange,
    setTempo,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.SVTimelineEdit = api;
})();
