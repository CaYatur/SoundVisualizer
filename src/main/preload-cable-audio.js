/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
'use strict';
/* Ses kablosu çalıcısının köprüsü: ses ana süreçten gelir; durum ve çıkış listesi geri gider. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cableAudio', {
  onPcm: (cb) => ipcRenderer.on('cable-audio:pcm', (e, m) => cb(m)),
  onConfig: (cb) => ipcRenderer.on('cable-audio:config', (e, c) => cb(c)),
  ready: () => ipcRenderer.send('cable-audio:ready'),
  status: (st) => ipcRenderer.send('cable-audio:status', st),
  outputs: (list) => ipcRenderer.send('cable-audio:outputs', list),
});
