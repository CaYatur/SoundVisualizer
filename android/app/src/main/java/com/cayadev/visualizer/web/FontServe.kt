/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.web

import android.content.Context
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import com.cayadev.visualizer.store.FontStore
import java.io.ByteArrayInputStream
import java.io.FileInputStream

/* YAZI TİPLERİ SAYFAYA (#1176). src/shared/font-runtime.js HTTP'den açılan sayfada (OBS ve
   telefon) listeyi `/font-list`, dosyayı `/font-file?id=` adresinden ister; masaüstünün yayın
   sunucusundaki yolların aynısı. Burada telefonun yazı tipi kitaplığından (store/FontStore.kt)
   yanıtlanır. Yalnız GET ve yalnız kendi alanımız; kimlik denetlenir, yol alınmaz. */
object FontServe {
    fun serve(context: Context, request: WebResourceRequest): WebResourceResponse? {
        val url = request.url
        if (url.host != WebShell.HOST || request.method != "GET") return null
        val head = mapOf("Cache-Control" to "no-store", "Access-Control-Allow-Origin" to "https://" + WebShell.HOST)
        return when (url.path) {
            "/font-list" -> {
                val body = FontStore.list(context.filesDir).toString().toByteArray(Charsets.UTF_8)
                WebResourceResponse("application/json", "utf-8", 200, "OK", head, ByteArrayInputStream(body))
            }
            "/font-file" -> {
                val hit = FontStore.file(context.filesDir, url.getQueryParameter("id") ?: "")
                if (hit == null) WebResourceResponse("text/plain", "utf-8", 404, "Not Found", head, ByteArrayInputStream(ByteArray(0)))
                // Uzunluk başlığını WebView kendisi ekliyor (ikinci kez yazılınca "n, n" oluyordu)
                else WebResourceResponse(hit.second, null, 200, "OK", head, FileInputStream(hit.first))
            }
            else -> null
        }
    }
}
