/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.midiprobe;

import android.media.midi.MidiDeviceService;
import android.media.midi.MidiReceiver;

/** Sanal denetleyici: Send'in verdiği baytları bağlanan uygulamaya yollar. */
public class Device extends MidiDeviceService {
    static volatile Device live;
    @Override public void onCreate() { super.onCreate(); live = this; }
    @Override public void onDestroy() { live = null; super.onDestroy(); }
    @Override public MidiReceiver[] onGetInputPortReceivers() { return new MidiReceiver[0]; }
}
