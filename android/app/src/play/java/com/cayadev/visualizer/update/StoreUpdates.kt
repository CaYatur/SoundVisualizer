/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.update

import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import com.cayadev.visualizer.R
import android.app.AlertDialog
import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability

/* PLAY DERLEMESİ: GOOGLE PLAY UYGULAMA İÇİ GÜNCELLEME (esnek akış).
   Play, uygulamanın kendini Play dışından (GitHub'dan) güncellemesine izin vermez; bu derlemede
   GitHub denetimi kapalıdır (AppRequests, BuildConfig.DISTRIBUTION).

   - Açılışta Play'e yeni sürüm sorulur. Varsa Play'in kendi onay penceresi çıkar; kullanıcı kabul
     ederse güncelleme arka planda iner, uygulama kullanılmaya devam eder.
   - İndirme bitince "Yeniden başlat" / "Sonra" seçenekli bir pencere çıkar; basılınca Play kurulumu yapar ve
     uygulamayı yeniden açar. "Sonra" seçilirse pencere sonraki açılışta yeniden gösterilir.
   - Play'den kurulmamış (ör. elle yüklenmiş) kopyada Play yanıt vermez: sessizce geçilir. */
object StoreUpdates {
    private const val TAG = "StoreUpdates"
    private var manager: AppUpdateManager? = null
    private var launcher: ActivityResultLauncher<IntentSenderRequest>? = null
    private var listener: InstallStateUpdatedListener? = null
    private var asked = false
    private var readyShown = false

    fun attach(activity: ComponentActivity) {
        // Sonuç alıcısı STARTED olmadan kaydedilmeli: onCreate içinden çağrılır
        launcher = activity.registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { }
        val m = AppUpdateManagerFactory.create(activity.applicationContext)
        manager = m
        val l = InstallStateUpdatedListener { s ->
            if (s.installStatus() == InstallStatus.DOWNLOADED) showReady(activity)
        }
        listener = l
        m.registerListener(l)
        m.appUpdateInfo.addOnSuccessListener { info ->
            if (asked) return@addOnSuccessListener
            if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) {
                asked = true
                start(info)
            }
        }.addOnFailureListener { e -> Log.i(TAG, "Play güncelleme bilgisi alınamadı: ${e.message}") }
    }

    private fun start(info: AppUpdateInfo) {
        val m = manager ?: return
        val l = launcher ?: return
        try {
            m.startUpdateFlowForResult(info, l, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build())
        } catch (e: Exception) {
            Log.i(TAG, "Play güncelleme akışı başlatılamadı: ${e.message}")
        }
    }

    fun onResume(activity: ComponentActivity) {
        // Uygulama arka plandayken inmiş olabilir
        manager?.appUpdateInfo?.addOnSuccessListener { info ->
            if (info.installStatus() == InstallStatus.DOWNLOADED) showReady(activity)
        }
    }

    private fun showReady(activity: ComponentActivity) {
        if (readyShown || activity.isFinishing || activity.isDestroyed) return
        readyShown = true
        AlertDialog.Builder(activity)
            .setMessage(R.string.play_update_ready)
            .setPositiveButton(R.string.play_update_restart) { _, _ -> manager?.completeUpdate() }
            .setNegativeButton(R.string.play_update_later, null)
            .show()
    }

    fun onDestroy(activity: ComponentActivity) {
        listener?.let { manager?.unregisterListener(it) }
        listener = null
        manager = null
        launcher = null
        readyShown = false
    }
}
