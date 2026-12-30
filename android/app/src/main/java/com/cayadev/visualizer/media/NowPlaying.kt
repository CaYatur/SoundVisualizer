/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
package com.cayadev.visualizer.media

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSession
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream

/* Bildirim erişiminin sahibi. İçi boş: bildirimleri okumuyoruz. Android başka
   uygulamaların medya oturumlarını (çalan parça, kapak, konum) yalnız bildirim
   erişimi verilmiş bir uygulamaya açıyor; masaüstündeki Windows medya oturumunun
   (SMTC) karşılığı bu. */
class NowPlayingService : NotificationListenerService() {
    /* Erişim bu servis bağlanınca açılır. Sayfa daha önce start() çağırdıysa
       oturum listesi boş kalıyordu; şarkı yeniden açılınca ancak görünüyordu. */
    override fun onListenerConnected() {
        super.onListenerConnected()
        NowPlaying.start(this)
    }
}

/* ÇALAN PARÇA (Faz 4, masaüstündeki src/main/media-session.js'in karşılığı).

   Kullanıcı bildirim erişimi verirse başka uygulamalarda (Spotify, YouTube Music, …)
   çalan parça izlenir: ad, sanatçı, albüm, kapak, süre ve konum. Durum masaüstündeki
   "şimdi çalıyor" biçiminde sayfaya gider (`mediaSession` olayı); konum saniye,
   `updated` konumun ölçüldüğü an (motor aradaki süreyi kendisi ekliyor). Uygulamanın
   kendi çaları burada sayılmaz: onun durumu zaten sayfada (PlayerHub).

   Birden çok oturum varsa çalan kazanır; hiçbiri çalmıyorsa en son değişen. Kapak
   256 px'e küçültülüp JPEG olarak gönderilir, aynı kapak yeniden kodlanmaz. */
object NowPlaying {
    private const val TAG = "SVNowPlaying"
    private const val ART_PX = 256

    /** Durum değişince (sayfaya olay). */
    var events: ((JSONObject) -> Unit)? = null

    private val main = Handler(Looper.getMainLooper())
    private var msm: MediaSessionManager? = null
    private var component: ComponentName? = null
    private var current: MediaController? = null
    private var ownPackage = ""
    private var last: JSONObject = idle()
    private var artKey: Any? = null
    private var artData = ""
    /* Sayfa arka plandayken olayı WebView kuyruğuna yazma: kuyruk şişince çizim
       süreci düşüyor, PC aktarımı da kopuyordu. Son örnek `snapshot` ile okunur. */
    @Volatile var pagePaused = false
    private var holdTask: Runnable? = null
    private var attempt = 0
    private var rebindAt = 0L
    private val retryDelays = longArrayOf(400L, 1200L, 3000L, 7000L)
    private val retry: Runnable = Runnable {
        refresh()
        if (!last.optBoolean("has") && attempt < retryDelays.size) {
            main.postDelayed(retry, retryDelays[attempt])
            attempt++
        }
    }

    /** Dinleyici hizmeti manifestte kapalı başlar (AndroidManifest.xml'deki nota bakın).
        Erişim ekranı yalnız açık hizmetleri listeler: ekrana gitmeden önce açılır. */
    fun ensureComponent(ctx: Context) {
        val pm = ctx.packageManager
        val c = ComponentName(ctx, NowPlayingService::class.java)
        try {
            if (pm.getComponentEnabledSetting(c) != PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
                pm.setComponentEnabledSetting(c, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP)
            }
        } catch (e: Exception) {
            Log.w(TAG, "dinleyici hizmeti açılamadı", e)
        }
    }

    fun enabled(ctx: Context): Boolean =
        NotificationManagerCompat.getEnabledListenerPackages(ctx).contains(ctx.packageName)

    /** Bildirim erişimi ekranı (mümkünse doğrudan bu uygulamanın satırı). */
    fun accessIntent(ctx: Context): Intent {
        val comp = ComponentName(ctx, NowPlayingService::class.java)
        return if (Build.VERSION.SDK_INT >= 30) {
            Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, comp.flattenToString())
        } else {
            Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        }
    }

    /** Sayfa açılırken olay düşmüş olabilir. Durum sorulunca oturumlar yeniden okunur. */
    fun status(ctx: Context): JSONObject {
        if (enabled(ctx) && msm != null) refresh()
        return JSONObject().put("enabled", enabled(ctx)).put("state", JSONObject(last.toString())).put("sessions", sessions())
    }

    /** PC aktarımı sayfa durmuşken son örneği buradan alır. */
    fun snapshot(): JSONObject = JSONObject(last.toString())

    /** İzlemeyi başlatır (erişim yoksa hiçbir şey yapmaz). Tekrar çağrılabilir.
        Zaten izleniyorsa oturumlar yeniden okunur: sayfa arka plandayken konum
        donmuş olabilir, dönüşte güncel konum yayınlanır. */
    fun start(ctx: Context) {
        val app = ctx.applicationContext
        ownPackage = app.packageName
        if (!enabled(app)) { stop(); return }
        // Erişim verilmiş ama hizmet kapalıysa (eski sürümden geçiş) sistem bağlanamaz
        ensureComponent(app)
        if (msm == null) {
            try {
                val m = app.getSystemService(MediaSessionManager::class.java) ?: return
                val c = ComponentName(app, NowPlayingService::class.java)
                m.addOnActiveSessionsChangedListener(sessionsChanged, c, main)
                msm = m
                component = c
            } catch (e: SecurityException) {
                Log.w(TAG, "medya oturumları okunamadı (erişim yok)", e)
                stop()
                return
            }
        }
        attempt = 0
        main.removeCallbacks(retry)
        refresh()
        /* Şarkı uygulamadan önce açıldıysa ilk okuma boş kalabiliyor. Oturum
           değişmeden tekrar bakılmazsa parça hiç görünmüyordu. */
        if (!last.optBoolean("has")) {
            maybeRebind(app)
            main.postDelayed(retry, retryDelays[0])
            attempt = 1
        }
    }

    /** Açık oturumların konumunu şimdi yeniden ölçer. */
    fun refresh() {
        val m = msm ?: return
        val c = component ?: return
        try {
            val list = m.getActiveSessions(c)
            if (list.isEmpty()) {
                if (current != null) hold() else pick(emptyList())
                return
            }
            cancelHold()
            pick(list)
        } catch (e: SecurityException) {
            Log.w(TAG, "medya oturumları okunamadı (erişim yok)", e)
        }
    }

    /* Boş liste çoğu zaman bir anlık: dinleyici yeni bağlandı ya da uygulama
       arka plana geçti. Çalanı hemen silmek ekranı boşaltıyor, PC ise son
       kopyayı tutuyordu. Liste bir süre boş kalırsa gerçekten bitti sayılır. */
    private fun hold() {
        if (current == null) { pick(emptyList()); return }
        publish()
        if (holdTask != null) return
        val task = Runnable {
            holdTask = null
            val m = msm
            val c = component
            val list = if (m != null && c != null) try { m.getActiveSessions(c) } catch (_: SecurityException) { return@Runnable } else emptyList()
            if (list.isEmpty()) {
                current = null
                watch(emptyList())
                publish(ended = true)
            } else pick(list)
        }
        holdTask = task
        main.postDelayed(task, 1600)
    }

    private fun cancelHold() {
        holdTask?.let { main.removeCallbacks(it) }
        holdTask = null
    }

    private fun maybeRebind(ctx: Context) {
        if (Build.VERSION.SDK_INT < 24) return
        val now = SystemClock.elapsedRealtime()
        if (now - rebindAt < 8000) return
        rebindAt = now
        try { NotificationListenerService.requestRebind(ComponentName(ctx, NowPlayingService::class.java)) } catch (_: Exception) {}
    }

    fun stop() {
        msm?.let { try { it.removeOnActiveSessionsChangedListener(sessionsChanged) } catch (_: Exception) {} }
        msm = null
        watch(emptyList())
        current = null
        cancelHold()
        main.removeCallbacks(retry)
        publish(ended = true)
    }

    private val sessionsChanged = MediaSessionManager.OnActiveSessionsChangedListener { list ->
        val items = list ?: emptyList()
        if (items.isEmpty()) hold() else { cancelHold(); pick(items) }
    }

    /* Bütün oturumlar izlenir. Yalnız seçili oturum izlendiğinde duraklamış ya da kapanmış bir
       uygulamaya takılı kalınıyordu: YouTube çalmaya başlayınca haber gelmiyordu. */
    private class Watch(val controller: MediaController, val callback: MediaController.Callback)
    private val watched = LinkedHashMap<MediaSession.Token, Watch>()
    /** Oturumun en son çalmaya başladığı sıra (bu süreçte görüldüyse). */
    private val startedAt = HashMap<MediaSession.Token, Long>()
    private var clock = 0L

    private fun repick() {
        val m = msm
        val c = component
        if (m != null && c != null) try {
            val list = m.getActiveSessions(c)
            if (list.isEmpty()) hold() else { cancelHold(); pick(list) }
            return
        } catch (_: SecurityException) {}
        val left = watched.values.map { it.controller }
        if (left.isEmpty()) hold() else pick(left)
    }

    private fun isLive(c: MediaController): Boolean = when (c.playbackState?.state) {
        PlaybackState.STATE_PLAYING, PlaybackState.STATE_BUFFERING, PlaybackState.STATE_CONNECTING,
        PlaybackState.STATE_FAST_FORWARDING, PlaybackState.STATE_REWINDING,
        PlaybackState.STATE_SKIPPING_TO_NEXT, PlaybackState.STATE_SKIPPING_TO_PREVIOUS,
        PlaybackState.STATE_SKIPPING_TO_QUEUE_ITEM -> true
        else -> false
    }

    private fun titleOf(md: MediaMetadata?): String =
        md?.getString(MediaMetadata.METADATA_KEY_TITLE)?.takeIf { it.isNotBlank() }
            ?: md?.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)?.takeIf { it.isNotBlank() }
            ?: md?.description?.title?.toString()?.takeIf { it.isNotBlank() }
            ?: ""

    private fun watch(list: List<MediaController>) {
        val keep = list.map { it.sessionToken }.toSet()
        for (t in watched.keys.filter { it !in keep }) {
            watched.remove(t)?.let { w -> try { w.controller.unregisterCallback(w.callback) } catch (_: Exception) {} }
            startedAt.remove(t)
        }
        for (c in list) {
            val token = c.sessionToken
            if (token in watched) continue
            var live = isLive(c)
            if (live) startedAt[token] = ++clock
            val cb = object : MediaController.Callback() {
                override fun onMetadataChanged(metadata: MediaMetadata?) = repick()
                override fun onPlaybackStateChanged(state: PlaybackState?) {
                    // Yalnız duruştan çalmaya geçiş sayılır: köprü uygulamaları aynı durumu sürekli yeniler
                    val now = isLive(c)
                    if (now && !live) startedAt[token] = ++clock
                    live = now
                    repick()
                }
                override fun onSessionDestroyed() {
                    watched.remove(token)
                    startedAt.remove(token)
                    repick()
                }
            }
            c.registerCallback(cb, main)
            watched[token] = Watch(c, cb)
        }
    }

    /** Yalnız geliştirme sürümünde, sınama için: uygulamanın kendi çaları da sayılır
        (emülatörde oturum açmadan medya oturumu okuma zincirini denemek için). */
    var includeSelf = false
        set(v) { field = v; repick() }

    /* Seçim: adı olan oturumlar arasında çalan kazanır, birden çok çalıyorsa en son başlayan.
       Hiçbiri çalmıyorsa en son çalmış olan, o da yoksa sistemin öncelik sırasındaki ilk oturum. */
    private fun pick(list: List<MediaController>) {
        val others = list.filter { includeSelf || it.packageName != ownPackage }
        watch(others)
        val named = others.filter { titleOf(it.metadata).isNotEmpty() }
        val rank = { c: MediaController -> startedAt[c.sessionToken] ?: 0L }
        current = named.filter { isLive(it) }.maxByOrNull(rank)
            ?: named.filter { rank(it) > 0L }.maxByOrNull(rank)
            ?: named.firstOrNull()
        publish()
    }

    /** Görülen oturumlar (Ses sayfasında "neden görünmüyor" sorusu için). */
    private fun sessions(): JSONArray {
        val out = JSONArray()
        for (w in watched.values) {
            val c = w.controller
            out.put(JSONObject().put("app", appLabel(c.packageName)).put("live", isLive(c)).put("named", titleOf(c.metadata).isNotEmpty()))
        }
        return out
    }

    private fun idle(): JSONObject = JSONObject()
        .put("has", false).put("playing", false).put("title", "").put("artist", "").put("album", "")
        .put("artwork", "").put("subtitle", "").put("app", "").put("position", 0).put("duration", 0)
        .put("updated", 0).put("received", System.currentTimeMillis())

    private fun publish(ended: Boolean = false) {
        val c = current
        val md = c?.metadata
        val title = titleOf(md)
        val st = c?.playbackState
        val j = if (c == null || title.isEmpty()) idle().put("ended", ended) else {
            val artist = md?.getString(MediaMetadata.METADATA_KEY_ARTIST)
                ?: md?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
                ?: md?.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE) ?: ""
            val playing = st?.state == PlaybackState.STATE_PLAYING
            // Konum: oturumun son ölçümü + o andan beri geçen süre (hızla)
            var posMs = st?.position ?: 0L
            if (st != null && playing && st.lastPositionUpdateTime > 0) {
                posMs += ((SystemClock.elapsedRealtime() - st.lastPositionUpdateTime) * st.playbackSpeed).toLong()
            }
            val now = System.currentTimeMillis()
            JSONObject()
                .put("has", true)
                .put("playing", playing)
                .put("title", title)
                .put("artist", artist)
                .put("album", md?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: "")
                .put("artwork", artwork(md))
                .put("subtitle", "")
                .put("app", appLabel(c.packageName))
                .put("position", maxOf(0L, posMs) / 1000.0)
                .put("duration", maxOf(0L, md?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L) / 1000.0)
                .put("updated", now)
                .put("received", now)
        }
        last = j
        if (!pagePaused) events?.invoke(j)
        com.cayadev.visualizer.idle.SoloStage.event("mediaSession", j)
    }

    private fun artwork(md: MediaMetadata?): String {
        val bmp = md?.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
            ?: md?.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: md?.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)
        val uri = md?.getString(MediaMetadata.METADATA_KEY_ALBUM_ART_URI) ?: md?.getString(MediaMetadata.METADATA_KEY_ART_URI)
        if (bmp == null) return if (uri != null && uri.startsWith("http")) uri else ""
        // Her okumada yeni Bitmap nesnesi geliyor: aynı parçanın kapağı yeniden kodlanmasın
        val key = listOf(titleOf(md), md?.getString(MediaMetadata.METADATA_KEY_ARTIST), md?.getString(MediaMetadata.METADATA_KEY_ALBUM), bmp.width, bmp.height)
        if (key == artKey) return artData
        artKey = key
        artData = try {
            val k = minOf(1f, ART_PX.toFloat() / maxOf(bmp.width, bmp.height))
            val small = if (k < 1f) Bitmap.createScaledBitmap(bmp, maxOf(1, (bmp.width * k).toInt()), maxOf(1, (bmp.height * k).toInt()), true) else bmp
            val out = ByteArrayOutputStream()
            small.compress(Bitmap.CompressFormat.JPEG, 85, out)
            "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        } catch (e: Exception) {
            Log.w(TAG, "kapak okunamadı", e)
            ""
        }
        return artData
    }

    private var labels = HashMap<String, String>()
    private var appCtx: Context? = null
    fun init(ctx: Context) { appCtx = ctx.applicationContext }
    private fun appLabel(pkg: String): String = labels.getOrPut(pkg) {
        val pm = appCtx?.packageManager ?: return@getOrPut pkg
        try { pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString() } catch (_: Exception) { pkg }
    }
}
