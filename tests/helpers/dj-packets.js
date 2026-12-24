/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
// docs/dj-network-notes.md'deki tabloya göre vuruş paketi kurar; aygıt kaydı değildir
function packet(o) {
  const b = Buffer.alloc(0x60, 0xff);
  Buffer.from('5173707431576d4a4f4c28', 'hex').copy(b, 0);
  b.fill(0, 0x0b, 0x1f);
  b.write(o.name || '', 0x0b, 20, 'latin1');
  b[0x1f] = 1;
  b[0x20] = 0;
  b[0x21] = o.device;
  b.writeUInt16BE(0x3c, 0x22);
  b.writeUInt32BE(Math.round((o.speed == null ? 1 : o.speed) * 0x100000), 0x54);
  b.writeUInt16BE(0, 0x58);
  b.writeUInt16BE(Math.round(o.bpm * 100), 0x5a);
  b[0x5c] = o.beat;
  b.writeUInt16BE(0, 0x5d);
  b[0x5f] = o.device;
  return b;
}
// Kısa sahne: 180 BPM'de bir oynatıcı ve onu izleyen mikser, araya karışan başka paketler
function fixture() {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const ms = Math.round((i * 60000) / 180);
    out.push({ ms, device: 2, beat: (i % 4) + 1, data: packet({ device: 2, name: 'PLAYER', bpm: 180, beat: (i % 4) + 1 }) });
    out.push({ ms: ms + 3, device: 33, beat: 1, data: packet({ device: 33, name: 'MIXER', bpm: 180, beat: 1 }) });
    out.push({ ms: ms + 5, device: 0, data: Buffer.from('5173707431576d4a4f4c0b00', 'hex') });
  }
  return out;
}
module.exports = { packet, fixture };
