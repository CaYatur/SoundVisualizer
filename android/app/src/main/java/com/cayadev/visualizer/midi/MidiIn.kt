/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.midi

import android.content.Context
import android.media.midi.MidiDevice
import android.media.midi.MidiDeviceInfo
import android.media.midi.MidiManager
import android.media.midi.MidiOutputPort
import android.media.midi.MidiReceiver
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException

/* MIDI GİRİŞİ (docs/android/HOST.md "MIDI controllers"): USB, Bluetooth ve sanal denetleyiciler.

   WebView'in Web MIDI'si KULLANILMAZ. Ölçüldü (WebView 133): görünüp hemen kaybolan aygıtta
   (gevşek USB kablosu) onun geri çağrısı uygulamayı çökertiyor, açılıştaki istek de ara sıra
   boş dönüyor. Burada her açma denemesi korunur. Baytlar olduğu gibi sayfaya gider; iletilere
   ayırmak sayfanın işi (src/mobile/midi-map.js `framer`). */
object MidiIn {
    private const val TAG = "SVMidi"
    // Bir kaydırıcı saniyede yüzlerce ileti yollar: sayfaya kare başına bir olay
    private const val FLUSH_MS = 8L
    private const val MAX_BYTES = 8192
    private const val SETTLE_MS = 250L

    /** `midiPorts` ve `midiIn` olayları (ana iş parçacığında). */
    var events: ((String, JSONObject) -> Unit)? = null

    private val main = Handler(Looper.getMainLooper())
    private var manager: MidiManager? = null
    private val open = HashMap<Int, Open>()
    private val seen = HashSet<Int>()

    private class Open(val info: MidiDeviceInfo) {
        var gone = false
        var device: MidiDevice? = null
        val ports = ArrayList<Port>()
    }

    private class Port(val id: String, val name: String, val out: MidiOutputPort) : MidiReceiver() {
        private val buf = ByteArrayOutputStream()
        private val flush = Runnable { send() }
        // Aygıtın kendi iş parçacığından gelir
        override fun onSend(msg: ByteArray, offset: Int, count: Int, timestamp: Long) {
            synchronized(buf) {
                if (buf.size() + count > MAX_BYTES) buf.reset()
                if (buf.size() == 0) main.postDelayed(flush, FLUSH_MS)
                buf.write(msg, offset, count)
            }
        }
        private fun send() {
            val b = synchronized(buf) { buf.toByteArray().also { buf.reset() } }
            if (b.isEmpty()) return
            val list = JSONArray()
            for (x in b) list.put(x.toInt() and 0xff)
            events?.invoke("midiIn", JSONObject().put("id", id).put("bytes", list))
        }
        fun shut() {
            main.removeCallbacks(flush)
            try { out.disconnect(this); out.close() } catch (e: IOException) { Log.i(TAG, "giriş kapanırken: ${e.message}") }
        }
    }

    private val watcher = object : MidiManager.DeviceCallback() {
        // Oynayan fiş aygıtı art arda gösterip saklıyor: oturunca açılır, bu arada giden hiç açılmaz
        override fun onDeviceAdded(info: MidiDeviceInfo) { seen.add(info.id); main.postDelayed({ if (seen.remove(info.id)) add(info) }, SETTLE_MS) }
        override fun onDeviceRemoved(info: MidiDeviceInfo) { seen.remove(info.id); drop(info.id); changed() }
    }

    @Suppress("DEPRECATION") // yerine gelenler Android 13 ister
    fun start(c: Context) {
        if (manager == null) {
            val m = c.applicationContext.getSystemService(MidiManager::class.java) ?: return changed()
            manager = m
            m.registerDeviceCallback(watcher, main)
        }
        for (d in manager?.devices.orEmpty()) add(d)
        changed()
    }

    fun stop() {
        val m = manager ?: return
        manager = null
        m.unregisterDeviceCallback(watcher)
        seen.clear()
        for (id in open.keys.toList()) drop(id)
    }

    private fun add(info: MidiDeviceInfo) {
        val m = manager ?: return
        if (info.outputPortCount < 1 || open.containsKey(info.id)) return
        val o = Open(info)
        open[info.id] = o
        try {
            m.openDevice(info, { d -> ready(o, d) }, main)
        } catch (e: RuntimeException) {
            // Aygıt bu arada çıkarılmış
            Log.i(TAG, "denetleyici açılamadı: ${e.message}")
            open.remove(info.id)
        }
    }

    private fun ready(o: Open, d: MidiDevice?) {
        if (d == null || o.gone) {
            if (!o.gone) open.remove(o.info.id)
            shut(d)
            return
        }
        o.device = d
        val p = o.info.properties
        val name = (p.getString(MidiDeviceInfo.PROPERTY_PRODUCT) ?: p.getString(MidiDeviceInfo.PROPERTY_NAME)).orEmpty().ifBlank { "MIDI" }
        for (i in 0 until o.info.outputPortCount) {
            // Başka uygulama girişi tutuyorsa null
            val out = try { d.openOutputPort(i) } catch (e: RuntimeException) { null } ?: continue
            val port = Port(freeId("$name#$i"), if (o.info.outputPortCount > 1) "$name ${i + 1}" else name, out)
            out.connect(port)
            o.ports.add(port)
        }
        changed()
    }

    /* Kimlik yeniden başlatmada ve yeniden takınca aynı kalır (Android'in numarası değişiyor).
       Aynı modelden ikincisi sırasını ekler. */
    private fun freeId(want: String): String {
        val used = open.values.flatMap { it.ports }.map { it.id }
        var id = want
        var n = 2
        while (id in used) id = "$want~${n++}"
        return id
    }

    private fun drop(id: Int) {
        val o = open.remove(id) ?: return
        o.gone = true
        o.ports.forEach { it.shut() }
        shut(o.device)
    }

    private fun shut(d: MidiDevice?) { try { d?.close() } catch (e: IOException) { Log.i(TAG, "denetleyici kapanırken: ${e.message}") } }

    private fun changed() {
        val list = JSONArray()
        for (o in open.values) for (p in o.ports) list.put(JSONObject().put("id", p.id).put("name", p.name))
        events?.invoke("midiPorts", JSONObject().put("ports", list))
    }
}
