/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

/* WEB TARAFI DERLEMEDE KOPYALANIR (docs/android/PLAN.md §2). Motor ve mobil
   arayüz deponun src/ klasöründe kalıyor; dosya taşınmıyor, böylece PC'nin
   yolları ve testleri olduğu gibi kalıyor. Kopya derleme klasöründe üretiliyor
   ve APK'nın assets/web/ altına giriyor; git'e hiçbir şey girmiyor. Yerleşim
   depodakinin aynısı (assets/web/src/visualizer, assets/web/src/shared, …),
   çünkü sayfalar birbirine göreli yollarla (../shared/x.js) bağlı. */
abstract class CopyWebAssets : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webFiles: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @get:Inject
    abstract val fs: FileSystemOperations

    @TaskAction
    fun copy() {
        fs.sync {
            from(webFiles)
            into(outputDir.dir("web"))
        }
    }
}

/* MOD KÜÇÜK RESİMLERİNİN DİZİNİ (android/tools/thumb-index.js): resimlerin adı
   içeriğe bağlı bir anahtar; eşleme masaüstünün kendi koduyla derlemede çıkarılıyor
   (Node gerekir). Resimler eskiyse derleme durur. */
abstract class ThumbIndex : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val sources: ConfigurableFileCollection

    @get:InputFile
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val script: RegularFileProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @get:Inject
    abstract val exec: ExecOperations

    @TaskAction
    fun run() {
        val out = outputDir.file("assets/mode-thumbs/index.json").get().asFile
        exec.exec { commandLine("node", script.get().asFile.absolutePath, out.absolutePath) }
    }
}

val repoRoot: File = rootProject.projectDir.parentFile

/* UYGULAMANIN SÜRÜMÜ (PLAN K9; 16.12 kararı): masaüstüyle BİREBİR aynı numara, ön sürüm eki
   dahil, kökteki package.json'dan ("4.0.2-beta.1"). APK masaüstü dosyalarıyla aynı GitHub
   Release'inde yayınlanır (android/tools/release-apk.js).
   versionCode her sürümde artmalı ve beta, aynı çekirdekli asıl sürümden küçük olmalı:
   (büyük*10000 + küçük*100 + yama) * 100 + sıra; sıra beta.N için N (1–98), asıl sürüm için 99.
   4.0.2-beta.1 → 4000201, 4.0.2 → 4000299. Eski biçimdeki son kod 40001 (4.0.1); yenisi hep büyük. */
val appVersion: String = Regex("\"version\"\\s*:\\s*\"(\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.]+)?)\"")
    .find(File(repoRoot, "package.json").readText())?.groupValues?.get(1)
    ?: error("package.json: version X.Y.Z yok")
val appVersionCode: Int = run {
    val m = Regex("^(\\d+)\\.(\\d+)\\.(\\d+)(?:-beta\\.(\\d+))?$").find(appVersion)
        ?: error("package.json: sürüm X.Y.Z ya da X.Y.Z-beta.N olmalı: " + appVersion)
    val (a, b, c) = (1..3).map { m.groupValues[it].toInt() }
    val pre = m.groupValues[4].takeIf { it.isNotEmpty() }?.toInt()
    require(pre == null || pre in 1..98) { "beta sırası 1–98 olmalı: " + appVersion }
    (a * 10000 + b * 100 + c) * 100 + (pre ?: 99)
}

val thumbIndex = tasks.register<ThumbIndex>("thumbIndex") {
    sources.from(
        fileTree(repoRoot) {
            include("src/**", "scripts/gen-mode-thumbs.js", "assets/mode-thumbs/**")
            exclude("**/*.gen.js", "**/*.gen.html", "**/.DS_Store")
        },
    )
    script.set(File(repoRoot, "android/tools/thumb-index.js"))
    outputDir.set(layout.buildDirectory.dir("generated/thumbIndex"))
}

val copyWebAssets = tasks.register<CopyWebAssets>("copyWebAssets") {
    webFiles.from(
        fileTree(repoRoot) {
            include(
                "src/visualizer/**",
                "src/shared/**",
                "src/exporter/**",
                "src/mobile/**",
                // Arayüzün yazı tipi (Geist), masaüstü paneliyle aynı dosyalar
                "src/admin/fonts/**",
                // Otomasyon hedef kataloğu (zaman çizelgesi): masaüstüyle aynı dosya
                "src/admin/modulation-panel.js",
                "assets/**",
            )
            // Paketleme ya da ölçümden kalan üretilmiş tek paketler (bundle-pages.js)
            exclude("**/*.gen.js", "**/*.gen.html", "**/.DS_Store")
            // Masaüstü karşılamasındaki telefon görseli (#1118); telefonda gösterilmiyor
            exclude("assets/onboarding/**")
        },
        // Şablon ve MilkDrop önizlemeleri (android/tools/previews.js): APK'da web/previews/
        fileTree(File(repoRoot, "android")) { include("previews/**") },
        // assets/mode-thumbs/index.json
        thumbIndex.flatMap { it.outputDir },
    )
    outputDir.set(layout.buildDirectory.dir("generated/webAssets"))
}

android {
    namespace = "com.cayadev.visualizer"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.cayadev.visualizer"
        // Android 10: sistem sesini yakalamanın (AudioPlaybackCapture) alt sınırı
        minSdk = 29
        targetSdk = 36
        versionCode = appVersionCode
        versionName = appVersion
    }

    /* DAĞITIM (Google Play): aynı kod, aynı applicationId, iki derleme.
       github (varsayılan): bugünkü gibi GitHub sürüm listesine bakar (update/AppUpdate.kt).
       play: GitHub denetimi tamamen kapalı; güncellemeyi Google Play uygulama içi güncellemesi
       yapar (src/play, update/StoreUpdates.kt). Derleme adı window.__SV_ANDROID.distribution ile
       ortak web arayüzüne gider (web/WebShell.kt). */
    flavorDimensions += "distribution"
    productFlavors {
        create("github") {
            dimension = "distribution"
            isDefault = true
            buildConfigField("String", "DISTRIBUTION", "\"github\"")
        }
        create("play") {
            dimension = "distribution"
            buildConfigField("String", "DISTRIBUTION", "\"play\"")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
        // Geliştirme sürümü ayırt edilsin (Hakkında: "1.0.0-dev")
        debug {
            versionNameSuffix = "-dev"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    lint {
        abortOnError = true
        /* Sürümler bilerek sabit (gradle/libs.versions.toml): AGP 8.13, kurulu
           Android Studio'nun açabildiği son sürüm; androidx.core 1.19 AGP 9
           istiyor. "Daha yenisi var" uyarıları bu yüzden kapalı. */
        disable += setOf("AndroidGradlePluginVersion", "GradleDependency", "NewerVersionAvailable")
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(copyWebAssets, CopyWebAssets::outputDir)
    }
}

dependencies {
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity)
    // Uygulama içi çalar (PLAN 2.3, K11): şarkı çözme, oynatma ve medya bildirimi
    implementation(libs.androidx.media3.exoplayer)
    implementation(libs.androidx.media3.session)
    // PC bağlantısı: eşleşme QR'ını çözme (link/QrDecode.kt)
    implementation(libs.zxing.core)
    // Yalnız Play derlemesi: Google Play uygulama içi güncelleme (src/play)
    "playImplementation"(libs.play.app.update)
    "playImplementation"(libs.androidx.fragment)
    testImplementation(libs.junit)
    // Birim testlerinde gerçek org.json (Android'in kendisi testte boş taslak)
    testImplementation("org.json:json:20240303")
}
