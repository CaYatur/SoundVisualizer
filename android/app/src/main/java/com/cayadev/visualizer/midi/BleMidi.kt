/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.midi

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.le.ScanFilter
import android.companion.AssociationRequest
import android.companion.BluetoothLeDeviceFilter
import android.companion.CompanionDeviceManager
import android.content.Context
import android.content.IntentSender
import android.content.pm.PackageManager
import android.media.midi.MidiDevice
import android.media.midi.MidiDeviceInfo
import android.media.midi.MidiManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.UUID

/* BLUETOOTH MIDI (docs/android/HOST.md "MIDI controllers").

   USB denetleyiciyi WebView'in Web MIDI'si kendisi buluyor. Bluetooth olanı Android listeye
   ancak bir uygulama açınca koyuyor; burası yalnız onu yapar: açar, açık tutar, bırakır.
   Baytlar buradan geçmez.

   Yakındaki aygıtları sistemin kendi penceresi arar (CompanionDeviceManager): konum ve tarama
   izni gerekmez, uygulama yalnız kullanıcının seçtiği aygıtı görür. Bağlanmak için Android 12+
   "Yakındaki cihazlar" izni ister; düğmeye basılınca sorulur. */
@SuppressLint("MissingPermission")
object BleMidi {
    private const val TAG = "SVMidi"
    private val SERVICE: UUID = UUID.fromString("03b80e5a-ede8-4b33-a751-6ce34ec4c700")
    private val main = Handler(Looper.getMainLooper())

    /** Durum değişince (ana iş parçacığında). */
    var listener: ((JSONObject) -> Unit)? = null

    private val open = HashMap<String, MidiDevice>()
    private val opening = HashSet<String>()
    private var wanted = false
    private var watching = false

    private fun adapter(c: Context): BluetoothAdapter? = c.getSystemService(BluetoothManager::class.java)?.adapter
    private fun companion(c: Context): CompanionDeviceManager? = c.getSystemService(CompanionDeviceManager::class.java)
    private fun midi(c: Context): MidiManager? = c.getSystemService(MidiManager::class.java)

    fun supported(c: Context): Boolean {
        val pm = c.packageManager
        return pm.hasSystemFeature(PackageManager.FEATURE_MIDI) && pm.hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE) &&
            pm.hasSystemFeature(PackageManager.FEATURE_COMPANION_DEVICE_SETUP) && adapter(c) != null && midi(c) != null && companion(c) != null
    }

    fun permitted(c: Context): Boolean =
        Build.VERSION.SDK_INT < 31 || c.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED

    fun enabled(c: Context): Boolean = try { adapter(c)?.isEnabled == true } catch (e: SecurityException) { false }

    /** Kullanıcının seçtiği aygıtlar: adres (büyük harf) → görünen ad. */
    @Suppress("DEPRECATION")
    private fun chosen(c: Context): Map<String, String> {
        val cdm = companion(c) ?: return emptyMap()
        val out = LinkedHashMap<String, String>()
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                for (a in cdm.myAssociations) a.deviceMacAddress?.let { out[it.toString().uppercase()] = a.displayName?.toString().orEmpty() }
            } else for (a in cdm.associations) out[a.uppercase()] = ""
        } catch (e: RuntimeException) {
            Log.w(TAG, "seçilen aygıtlar okunamadı", e)
        }
        if (permitted(c)) for ((k, v) in out) if (v.isEmpty()) out[k] = try { adapter(c)?.getRemoteDevice(k)?.name.orEmpty() } catch (e: RuntimeException) { "" }
        return out
    }

    fun state(c: Context): JSONObject {
        val list = JSONArray()
        val ok = supported(c)
        if (ok) for ((address, name) in chosen(c)) list.put(JSONObject().put("address", address).put("name", name).put("open", open.containsKey(address)))
        return JSONObject().put("supported", ok).put("devices", list)
    }

    private fun changed(c: Context) { listener?.invoke(state(c)) }

    /** Sistemin seçme penceresi. [show] pencereyi açar, [fail] neden açılamadığını söyler. */
    fun choose(c: Context, show: (IntentSender) -> Unit, fail: (String) -> Unit) {
        val cdm = companion(c)
        if (cdm == null) { fail("no-device"); return }
        val filter = BluetoothLeDeviceFilter.Builder()
            .setScanFilter(ScanFilter.Builder().setServiceUuid(ParcelUuid(SERVICE)).build())
            .build()
        var done = false
        try {
            cdm.associate(AssociationRequest.Builder().addDeviceFilter(filter).build(), object : CompanionDeviceManager.Callback() {
                @Deprecated("Android 13 öncesinde de çalışan yol")
                override fun onDeviceFound(sender: IntentSender) { if (!done) { done = true; show(sender) } }
                override fun onFailure(error: CharSequence?) { if (!done) { done = true; Log.i(TAG, "aygıt seçilmedi: $error"); fail("no-device") } }
            }, main)
        } catch (e: RuntimeException) {
            Log.w(TAG, "aygıt penceresi açılamadı", e)
            fail("no-device")
        }
    }

    /** Seçilen aygıtların açık olmayanlarını açar. Uzaktaki aygıt sessizce atlanır. */
    fun openAll(c: Context, first: BluetoothDevice? = null) {
        val app = c.applicationContext
        if (!supported(app)) return
        wanted = true
        watch(app)
        if (!permitted(app) || !enabled(app)) return
        for (address in chosen(app).keys) {
            if (open.containsKey(address) || !opening.add(address)) continue
            val device = first?.takeIf { it.address.equals(address, true) } ?: adapter(app)?.getRemoteDevice(address)
            if (device == null) { opening.remove(address); continue }
            // Yanıt hiç gelmezse (aygıt kapalı) sonraki açma denemesi engellenmesin
            main.postDelayed({ opening.remove(address) }, 35_000)
            try {
                midi(app)?.openBluetoothDevice(device, { d ->
                    opening.remove(address)
                    when {
                        d == null -> Log.i(TAG, "Bluetooth denetleyiciye ulaşılamadı")
                        !wanted || open.containsKey(address) -> shut(d)
                        else -> { open[address] = d; changed(app) }
                    }
                }, main)
            } catch (e: RuntimeException) {
                opening.remove(address)
                Log.w(TAG, "Bluetooth denetleyici açılamadı", e)
            }
        }
    }

    // Aygıt kapandı ya da uzaklaştı: kaydı bırak ki yeniden açılabilsin
    @Suppress("DEPRECATION")
    private fun watch(app: Context) {
        if (watching) return
        watching = true
        midi(app)?.registerDeviceCallback(object : MidiManager.DeviceCallback() {
            override fun onDeviceRemoved(device: MidiDeviceInfo) {
                val gone = open.entries.firstOrNull { it.value.info.id == device.id } ?: return
                open.remove(gone.key)
                shut(gone.value)
                changed(app)
            }
        }, main)
    }

    private fun shut(d: MidiDevice) { try { d.close() } catch (e: IOException) { Log.i(TAG, "kapanırken: ${e.message}") } }

    fun closeAll() {
        wanted = false
        open.values.forEach(::shut)
        open.clear()
    }

    @Suppress("DEPRECATION")
    fun remove(c: Context, address: String) {
        open.remove(address.uppercase())?.let(::shut)
        val cdm = companion(c) ?: return
        try {
            if (Build.VERSION.SDK_INT >= 33) {
                cdm.myAssociations.filter { it.deviceMacAddress?.toString().equals(address, true) }.forEach { cdm.disassociate(it.id) }
            } else cdm.associations.filter { it.equals(address, true) }.forEach { cdm.disassociate(it) }
        } catch (e: RuntimeException) {
            Log.w(TAG, "aygıt kaldırılamadı", e)
        }
    }
}
