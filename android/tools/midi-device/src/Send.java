/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.midiprobe;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.midi.MidiReceiver;

/** adb shell am broadcast -n com.cayadev.midiprobe/.Send --es hex "B00740 B00741": her sözcük bir ileti. */
public class Send extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Device d = Device.live;
        if (d == null) { setResultData("kapalı"); return; }
        try {
            MidiReceiver out = d.getOutputPortReceivers()[0];
            for (String w : i.getStringExtra("hex").trim().split("\\s+")) {
                byte[] b = new byte[w.length() / 2];
                for (int k = 0; k < b.length; k++) b[k] = (byte) Integer.parseInt(w.substring(2 * k, 2 * k + 2), 16);
                out.send(b, 0, b.length);
            }
            setResultData("tamam");
        } catch (Exception e) { setResultData(String.valueOf(e)); }
    }
}
