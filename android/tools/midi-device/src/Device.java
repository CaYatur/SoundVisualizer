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
