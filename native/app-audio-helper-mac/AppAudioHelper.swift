/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
// Uygulama başına ses yakalama — macOS yardımcısı (ScreenCaptureKit).
//
// GERÇEK MAC'TE DENENDİ, HEPSİ DEĞİL. Windows'ta yazıldı; 09.12.2026'da
// gerçek bir Mac'te (M2 Pro, macOS 27.2.1, kaynaktan) scripts/mac-check.js
// ile ölçüldü. Geçenler: izin okuma (--check), --list, --system ile tüm
// sistem sesi (440 Hz ton), --system <pid> ile bir uygulamayı hariç tutma,
// include/exclude, 48 kHz float32 stereo biçim, TARGET-EXITED ve
// PARENT-EXITED, uygulamanın Varsayılan kaynaktan sesi duyması. Aynı
// deneme -3805 kesintisini buldu (runStream'deki yeniden başlatma). 10.12'de
// aynı Mac'te ScreenCaptureKit akışı açtı ama hiç ses tamponu vermedi (-3818);
// sistem sesinde ve uygulama başına yakalamada artık Core Audio Tap yedeği
// var (SystemTap). Henüz ölçülmeyenler en altta (DOĞRULANACAKLAR).
//
//   app-audio-helper --system-tap [pid]   yalnız Core Audio Tap (macOS 14.2+)
//   app-audio-helper --tap-check          {"tap":"authorized|denied|unknown","available":bool}
//
// NEDEN AYRI BİR SÜREÇ: ScreenCaptureKit bir Objective-C/Swift çerçevesi ve
// Node'dan çağrılamıyor. Windows yardımcısıyla (native/app-audio-helper) aynı
// desen ve AYNI sözleşme, böylece ana süreç farkı görmüyor:
//
//   app-audio-helper --list
//       Uygulamaları JSON olarak yazar: [{pid, name, label, audible}]
//       name = paket kimliği (com.spotify.client) — kararlı, eşleşme buna göre.
//       İzin yoksa "[]" yazar ve stderr'e PERMISSION-DENIED; izin PENCERESİ AÇMAZ.
//   app-audio-helper --capture <pid> [include|exclude]
//       48 kHz stereo float32 (küçük endian, araya serpiştirilmiş) ham PCM'i
//       stdout'a akıtır. Durum satırları stderr'e.
//   app-audio-helper --system [pid]
//       Tüm sistem sesi, bu uygulama (pid ve paket kimliği) hariç (#1283).
//       Sanal ses aygıtı gerekmez. Biçim ve durum satırları --capture ile
//       aynı; başlarken SYSTEM-CAPTURE-START, pid kapanınca çıkar.
//   app-audio-helper --check
//       {"permission": true|false} — CGPreflightScreenCaptureAccess, pencere açmaz.
//   app-audio-helper --request
//       İzin penceresini açar (yalnızca ilk seferde görünür) ve sonucu yazar.
//
// İZİN: ScreenCaptureKit yalnızca ses için bile Ekran Kaydı izni istiyor.
// İzin, yardımcıyı başlatan uygulamaya (CAYADEV Visualizer.app — macOS'un
// "sorumlu süreç" kuralı) veriliyor. Uygulama imzasız (ad-hoc) dağıtıldığı
// için her güncellemede imza değişir ve macOS izni yeniden isteyebilir.
//
// Durum satırları (stderr): *-CAPTURE-START ... backend=screencapturekit|coreaudio-tap,
// AUDIO-FLOWING backend=... (ilk gerçek ses verisi), NO-AUDIO, TAP-STEP/TAP-FAIL
// (dinleme kurulumu), STREAM-RESTART/STREAM-RESUMED, TARGET-EXITED, PARENT-EXITED.
//
// Çıkış kodları: 0 normal, 1 hata, 2 hatalı argüman, 3 Ekran Kaydı izni yok,
// 4 hedef yok, 5 Sistem Sesi Kaydı izni yok (Core Audio Tap reddedildi).

import Foundation
import Darwin
import ScreenCaptureKit
import CoreMedia
import CoreGraphics
import CoreAudio
import AudioToolbox
import AVFAudio

let SAMPLE_RATE = 48000
let CHANNELS = 2

/* TANI: SV_MAC_FORCE_TAP_FALLBACK=1 iken ScreenCaptureKit'in ses tamponları
   yok sayılır; yardımcı "ses gelmiyor" kararını verip Core Audio Tap'a geçer.
   Yalnız sınama içindir (mac-check): CI'da yedeğe geçiş zinciri, gerçek Mac'te
   yedek yolun sesi ScreenCaptureKit sağlamken de ölçülebilsin. */
let FORCE_TAP_FALLBACK = ProcessInfo.processInfo.environment["SV_MAC_FORCE_TAP_FALLBACK"] == "1"

// MARK: - çıktı

func err(_ s: String) {
    if let d = (s + "\n").data(using: .utf8) {
        FileHandle.standardError.write(d)
    }
}

/* stdout'a hepsini yaz. Ana süreç boruyu kapatınca write hata verir; o an
   çıkıyoruz, yoksa görselleştirici kapansa da yardımcı ayakta kalırdı.
   SIGPIPE main'de yok sayılıyor ki süreç sinyalle değil burada bitsin. */
func writeAll(_ ptr: UnsafeRawPointer, _ count: Int) {
    var off = 0
    while off < count {
        let n = Darwin.write(1, ptr + off, count - off)
        if n < 0 {
            if errno == EINTR { continue }
            exit(0)
        }
        off += n
    }
}

func jsonEscape(_ s: String) -> String {
    var out = ""
    for u in s.unicodeScalars {
        switch u {
        case "\"": out += "\\\""
        case "\\": out += "\\\\"
        case "\n": out += "\\n"
        case "\r": out += "\\r"
        case "\t": out += "\\t"
        default:
            if u.value < 0x20 || u.value > 0x7e {
                // UTF-16 kod birimleri olarak kaçır (BMP dışı için vekil çift)
                for cu in String(u).utf16 { out += String(format: "\\u%04x", cu) }
            } else {
                out.unicodeScalars.append(u)
            }
        }
    }
    return out
}

func isPermissionError(_ error: Error) -> Bool {
    let ns = error as NSError
    // SCStreamError.userDeclined = -3801
    return ns.domain == SCStreamErrorDomain && ns.code == SCStreamError.Code.userDeclined.rawValue
}

// MARK: - hangi süreç ses çıkarıyor (macOS 14.2+)

/* ScreenCaptureKit hangi uygulamanın o an ses çıkardığını söylemiyor. macOS
   14.2 ile Core Audio süreç nesneleri geldi; orada "çıkış yapıyor mu" var.
   Daha eski sürümde nil döner ve liste sesli/sessiz ayırmadan gelir.
   Tarayıcılar sesi ayrı bir yardımcı süreçten çalabilir; o zaman uygulamanın
   kendisi sesli görünmez — bu yalnızca sıralama ipucu. */
func audiblePids() -> Set<pid_t>? {
    if #available(macOS 14.2, *) {
        var addr = AudioObjectPropertyAddress(
            mSelector: kAudioHardwarePropertyProcessObjectList,
            mScope: kAudioObjectPropertyScopeGlobal,
            mElement: kAudioObjectPropertyElementMain)
        let system = AudioObjectID(kAudioObjectSystemObject)
        var size: UInt32 = 0
        guard AudioObjectGetPropertyDataSize(system, &addr, 0, nil, &size) == noErr, size > 0 else {
            return nil
        }
        let count = Int(size) / MemoryLayout<AudioObjectID>.size
        var ids = [AudioObjectID](repeating: 0, count: count)
        guard AudioObjectGetPropertyData(system, &addr, 0, nil, &size, &ids) == noErr else { return nil }
        var out = Set<pid_t>()
        for id in ids {
            var pidAddr = AudioObjectPropertyAddress(
                mSelector: kAudioProcessPropertyPID,
                mScope: kAudioObjectPropertyScopeGlobal,
                mElement: kAudioObjectPropertyElementMain)
            var pid: pid_t = -1
            var pidSize = UInt32(MemoryLayout<pid_t>.size)
            guard AudioObjectGetPropertyData(id, &pidAddr, 0, nil, &pidSize, &pid) == noErr else { continue }
            var runAddr = AudioObjectPropertyAddress(
                mSelector: kAudioProcessPropertyIsRunningOutput,
                mScope: kAudioObjectPropertyScopeGlobal,
                mElement: kAudioObjectPropertyElementMain)
            var running: UInt32 = 0
            var runSize = UInt32(MemoryLayout<UInt32>.size)
            if AudioObjectGetPropertyData(id, &runAddr, 0, nil, &runSize, &running) == noErr, running != 0 {
                out.insert(pid)
            }
        }
        return out
    }
    return nil
}

// MARK: - listeleme

func listApps() async -> Int32 {
    /* İzin yokken SCShareableContent'i çağırmıyoruz: çağrı sistemin izin
       penceresini açar ve bu liste her açılışta isteniyor. İzin yalnızca
       kullanıcı düğmeye basınca (--request) sorulmalı. */
    guard CGPreflightScreenCaptureAccess() else {
        err("PERMISSION-DENIED ekran kaydi izni yok")
        print("[]")
        return 0
    }
    /* LİSTE SCREENCAPTUREKIT'TEN ALINMIYOR (#1283). Bir süreç SCShareableContent
       istediğinde makinedeki AÇIK BÜTÜN yakalama akışları -3805 ile duruyor
       (gerçek Mac ve CI'da ölçüldü: --list 700 ms'de bir çağrılınca akış 1 sn
       içinde düştü; --check, ikinci bir akış, desktopCapturer düşürmedi). Panel
       bu listeyi açılışta ve ses durumu değiştikçe istiyor, yani uygulama kendi
       sistem sesi yakalamasını kesiyordu. ScreenCaptureKit yalnız yakalama
       süzgeci için, yardımcının kendi akışını açmadan önce bir kez soruluyor.

       APPKIT YOK: liste önce NSWorkspace'ten geliyordu. AppKit'in bağlandığı
       iki derlemede (aad5e06, 111e70c) gerçek Mac'te (macOS 27.2.1) hiçbir
       yakalama satırı ses duymadı; AppKit'siz 21416dd aynı Mac'te tonu
       duymuştu. Çalışan süreçler libproc'tan, adlar paketin Info.plist'inden
       (Foundation) okunuyor. Liste: bir .app paketinin ana çalıştırılabilir
       dosyası olan süreçler; başka bir paketin içindeki yardımcı paketler ve
       LSBackgroundOnly servisler listelenmiyor. */
    let audible = audiblePids()
    let me = getpid()
    var rows: [String] = []
    for (pid, bundle, label) in runningAppBundles() where pid != me {
        let name = bundle.isEmpty ? label : bundle
        let isAudible = audible?.contains(pid) ?? false
        rows.append("{\"pid\":\(pid),\"name\":\"\(jsonEscape(name))\",\"label\":\"\(jsonEscape(label.isEmpty ? name : label))\",\"audible\":\(isAudible ? "true" : "false")}")
    }
    print("[" + rows.joined(separator: ",") + "]")
    return 0
}

/* Çalışan uygulama paketleri: (pid, paket kimliği, görünen ad). */
func runningAppBundles() -> [(pid_t, String, String)] {
    let cap = Int(proc_listallpids(nil, 0))
    guard cap > 0 else { return [] }
    var pids = [pid_t](repeating: 0, count: cap + 64)
    let n = Int(proc_listallpids(&pids, Int32(pids.count * MemoryLayout<pid_t>.size)))
    guard n > 0 else { return [] }
    var out: [(pid_t, String, String)] = []
    var buf = [CChar](repeating: 0, count: 4096)
    let marker = ".app/Contents/MacOS/"
    for pid in pids.prefix(n) where pid > 0 {
        let len = proc_pidpath(pid, &buf, UInt32(buf.count))
        guard len > 0 else { continue }
        let path = String(cString: buf)
        guard let r = path.range(of: marker, options: .backwards) else { continue }
        let bundlePath = String(path[..<r.lowerBound]) + ".app"
        // Başka bir paketin içindeki yardımcı (Chrome Helper vb.) değil
        if bundlePath.dropLast(4).contains(".app/") { continue }
        guard let b = Bundle(path: bundlePath), let info = b.infoDictionary else { continue }
        // Yalnız paketin ana çalıştırılabilir dosyası
        if let exe = b.executableURL?.resolvingSymlinksInPath().path,
           exe != URL(fileURLWithPath: path).resolvingSymlinksInPath().path { continue }
        if (info["LSBackgroundOnly"] as? Bool) == true || (info["LSBackgroundOnly"] as? String) == "1" { continue }
        let id = b.bundleIdentifier ?? ""
        let shown = (b.localizedInfoDictionary?["CFBundleDisplayName"] as? String)
            ?? (info["CFBundleDisplayName"] as? String)
            ?? (b.localizedInfoDictionary?["CFBundleName"] as? String)
            ?? (info["CFBundleName"] as? String)
            ?? URL(fileURLWithPath: bundlePath).deletingPathExtension().lastPathComponent
        if id.isEmpty && shown.isEmpty { continue }
        out.append((pid, id, shown))
    }
    return out
}

// MARK: - yakalama

final class Capture: NSObject, SCStreamOutput, SCStreamDelegate {
    let audioQueue = DispatchQueue(label: "com.cayadev.appaudio.audio")
    let videoQueue = DispatchQueue(label: "com.cayadev.appaudio.video")
    private var interleaved = [Float]()
    private var lastWrite = DispatchTime.now()
    private var timer: DispatchSourceTimer?
    private var formatWarned = false
    var onStop: ((String) -> Void)?
    var watch: DispatchSourceTimer?
    var wd: DispatchSourceTimer?

    /* Ses gelmezken sıfır yaz. ScreenCaptureKit'in sessizlikte tampon
       gönderip göndermediği doğrulanmadı; göndermiyorsa görselleştiricinin
       halkası son pencerede donar ve tayf hareketsiz kalırdı. Yazmalar ses
       kuyruğunda — aynı seri kuyruk, tamponlarla karışmasın. */
    func startSilenceClock() {
        let t = DispatchSource.makeTimerSource(queue: audioQueue)
        t.schedule(deadline: .now() + .milliseconds(50), repeating: .milliseconds(50))
        t.setEventHandler { [weak self] in
            guard let self = self else { return }
            let idleNs = DispatchTime.now().uptimeNanoseconds - self.lastWrite.uptimeNanoseconds
            if idleNs > 100_000_000 {
                let frames = SAMPLE_RATE / 20 // 50 ms
                let zeros = [Float](repeating: 0, count: frames * CHANNELS)
                zeros.withUnsafeBytes { writeAll($0.baseAddress!, $0.count) }
                self.lastWrite = DispatchTime.now()
            }
        }
        t.resume()
        timer = t
    }

    /* Son GERÇEK ses tamponunun zamanı (sessizlik saatinin sıfırları sayılmaz).
       ScreenCaptureKit sessizlikte de tampon gönderiyor (CI: 1.5 sn sessizlikte
       1.6 sn veri); hiç gelmiyorsa ses yakalama bozuk demektir. Gerçek Mac'te
       (macOS 27.2.1, 10.12) akış açıldı ama hiç ses tamponu gelmedi. */
    var lastAudio = DispatchTime(uptimeNanoseconds: 0)
    /* Core Audio Tap'a geçildi: ScreenCaptureKit tamponları artık yazılmıyor. */
    var tapActive = false

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        // Görüntü yalnızca ScreenCaptureKit bir görüntü filtresi istediği için var; atılıyor
        guard type == .audio, CMSampleBufferIsValid(sampleBuffer), !tapActive, !FORCE_TAP_FALLBACK else { return }
        // İlk gerçek tampon: mac-check ölçüme bu satırdan sonra başlıyor
        if lastAudio.uptimeNanoseconds == 0 { err("AUDIO-FLOWING backend=screencapturekit") }
        lastAudio = DispatchTime.now()
        writePCM(sampleBuffer)
    }

    /* Core Audio Tap'ın 48 kHz araya serpiştirilmiş stereo float32 verisi.
       audioQueue üzerinde çağrılır: sessizlik saatiyle aynı seri kuyruk,
       stdout'a iki yerden aynı anda yazılmaz. */
    func writeTapFrames(_ ptr: UnsafeRawPointer, frames: Int) {
        if frames <= 0 { return }
        writeAll(ptr, frames * CHANNELS * 4)
        lastWrite = DispatchTime.now()
    }

    /* Bağlantı kesintisi (SCStreamError -3805) runStream'e ayrı bildiriliyor:
       orada aynı süzgeçle yeniden başlatılıyor. */
    var onInterrupted: ((SCStream, String) -> Void)?

    /* İŞLEYİCİLER KURULMADAN GELEN DURMA (#1283). Akış açılırken ya da açılıp
       işleyiciler kurulmadan hemen önce gelen bir kesinti eskiden hiçbir yere
       gitmiyordu: akış ölü kalıyor, yardımcı yalnız sessizlik saatinin
       sıfırlarını yazıyor, günlükte de hiçbir şey görünmüyordu (gerçek Mac,
       10.12: panel 34 uygulamayı listelerken uygulama 0 duydu). Artık saklanıp
       hooksReady() ile işleniyor. */
    private let hookLock = NSLock()
    private var ready = false
    private var missed: [(SCStream, Error)] = []

    func hooksReady() {
        hookLock.lock()
        ready = true
        let m = missed
        missed = []
        hookLock.unlock()
        for (s, e) in m { handleStop(s, e) }
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        hookLock.lock()
        if !ready {
            missed.append((stream, error))
            hookLock.unlock()
            err("STREAM-EARLY-STOP " + error.localizedDescription + " [\((error as NSError).code)] (handled once the stream is up)")
            return
        }
        hookLock.unlock()
        handleStop(stream, error)
    }

    private func handleStop(_ stream: SCStream, _ error: Error) {
        let ns = error as NSError
        // Alan ve kod da yazılıyor: aynı metin farklı nedenlerden gelebiliyor (#1283)
        let text = error.localizedDescription + " [\(ns.domain) \(ns.code)]"
        // -3805 = SCStreamError failedApplicationConnectionInterrupted (gerçek Mac'te ve CI'da ölçülen kod)
        if ns.domain == SCStreamErrorDomain && ns.code == -3805,
           let restart = onInterrupted {
            restart(stream, text)
            return
        }
        onStop?((isPermissionError(error) ? "PERMISSION-DENIED " : "STREAM-STOPPED ") + text)
    }

    /* Ses tamponu genelde "planar" float32 geliyor (her kanal ayrı tampon).
       Biçim varsayılmıyor: tarif (ASBD) okunup ona göre L/R araya
       serpiştiriliyor. Beklenmeyen bir biçimde bir kez uyarıp atlıyoruz. */
    private func writePCM(_ sb: CMSampleBuffer) {
        guard let fmt = CMSampleBufferGetFormatDescription(sb),
              let asbdPtr = CMAudioFormatDescriptionGetStreamBasicDescription(fmt) else { return }
        let asbd = asbdPtr.pointee
        let isFloat = (asbd.mFormatFlags & kAudioFormatFlagIsFloat) != 0
        guard asbd.mFormatID == kAudioFormatLinearPCM, isFloat, asbd.mBitsPerChannel == 32 else {
            if !formatWarned {
                formatWarned = true
                err("FORMAT-UNSUPPORTED id=\(asbd.mFormatID) flags=\(asbd.mFormatFlags) bits=\(asbd.mBitsPerChannel)")
            }
            return
        }
        if Int(asbd.mSampleRate) != SAMPLE_RATE && !formatWarned {
            formatWarned = true
            err("RATE-MISMATCH sr=\(asbd.mSampleRate)")
        }
        let frames = CMSampleBufferGetNumSamples(sb)
        if frames <= 0 { return }

        var needed = 0
        var st = CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
            sb, bufferListSizeNeededOut: &needed, bufferListOut: nil, bufferListSize: 0,
            blockBufferAllocator: nil, blockBufferMemoryAllocator: nil, flags: 0, blockBufferOut: nil)
        guard needed > 0 else { return }
        let ablMem = UnsafeMutableRawPointer.allocate(byteCount: needed, alignment: 16)
        defer { ablMem.deallocate() }
        let abl = ablMem.bindMemory(to: AudioBufferList.self, capacity: 1)
        var block: CMBlockBuffer?
        st = CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
            sb, bufferListSizeNeededOut: nil, bufferListOut: abl, bufferListSize: needed,
            blockBufferAllocator: nil, blockBufferMemoryAllocator: nil,
            flags: kCMSampleBufferFlag_AudioBufferList_Assure16ByteAlignment, blockBufferOut: &block)
        guard st == noErr else { return }

        let buffers = UnsafeMutableAudioBufferListPointer(abl)
        if buffers.count == 0 { return }
        let nonInterleaved = (asbd.mFormatFlags & kAudioFormatFlagIsNonInterleaved) != 0
        let total = frames * CHANNELS
        if interleaved.count < total { interleaved = [Float](repeating: 0, count: total) }

        var n = frames
        if nonInterleaved {
            guard let lData = buffers[0].mData else { return }
            let l = lData.assumingMemoryBound(to: Float.self)
            n = min(n, Int(buffers[0].mDataByteSize) / 4)
            var r = l
            if buffers.count > 1, let rData = buffers[1].mData {
                r = rData.assumingMemoryBound(to: Float.self)
                n = min(n, Int(buffers[1].mDataByteSize) / 4)
            }
            for i in 0..<n {
                interleaved[i * 2] = l[i]
                interleaved[i * 2 + 1] = r[i]
            }
        } else {
            guard let data = buffers[0].mData else { return }
            let ch = max(1, Int(asbd.mChannelsPerFrame))
            let p = data.assumingMemoryBound(to: Float.self)
            n = min(n, Int(buffers[0].mDataByteSize) / 4 / ch)
            for i in 0..<n {
                interleaved[i * 2] = p[i * ch]
                interleaved[i * 2 + 1] = ch > 1 ? p[i * ch + 1] : p[i * ch]
            }
        }
        if n <= 0 { return }
        interleaved.withUnsafeBytes { writeAll($0.baseAddress!, n * CHANNELS * 4) }
        lastWrite = DispatchTime.now()
    }
}

// MARK: - Core Audio Tap (macOS 14.2+) — ScreenCaptureKit'in yedeği

/* NEDEN (#1283): gerçek bir Mac'te (M2 Pro, macOS 27.2.1, 10.12) ScreenCaptureKit
   akışı açtı ama HİÇ ses tamponu vermedi ve uygulamada "akış sesi
   başlatamadı" (SCStreamError -3818) döndü; aynı kod GitHub'ın macOS 26
   koşucusunda tonu duydu. Chromium ve Electron 39+ macOS 14.2'den beri
   sistem sesini ScreenCaptureKit yerine Core Audio süreç dinlemesiyle (tap)
   alıyor (media/audio/mac/catap_audio_input_stream.mm); bu yol replayd'ye ve
   ScreenCaptureKit kesintilerine bağlı değil. Kurulum sırası oradakiyle aynı:
   CATapDescription(stereoGlobalTapButExcludeProcesses:) — uygulama başına
   "yalnız bu uygulama"da stereoMixdownOfProcesses: —, özel (private) dinleme,
   yalnız dinlemeden oluşan özel birleşik aygıt (TapAutoStart hayır, kayma
   düzeltmesi açık), IOProc, AudioDeviceStart.

   İZİN: ayrı bir izin ("Yalnız Sistem Sesi Kaydı", kTCCServiceAudioCapture);
   uygulamanın Info.plist'inde NSAudioCaptureUsageDescription var (package.json).
   İzin yokken dinleme hata vermeden sessiz kalabildiği için önce TCC'ye
   soruluyor (AudioCap'in yaptığı gibi özel TCCAccessPreflight); "reddedildi"
   ise dinlemeye geçilmiyor. Henüz sorulmadıysa kurulum izin penceresini açar
   ve yanıt gelene dek bekler (CI'da yanıtlayan yokken 15 sn'den uzun sürdü;
   hangi adımda beklediği TAP-STEP satırlarından okunur). Bu yüzden kurulum
   hiçbir bekçinin kuyruğunda yapılmıyor. "İzin Verme" denirse dinleme hata
   vermeden sıfır verebilir: kurulumdan sonra izin yeniden soruluyor.

   CI'DA ÖLÇÜLEMİYOR: GitHub'ın barındırılan macOS koşucularında dinleme ve
   birleşik aygıt oluşuyor ama AudioDeviceStart 0x10004003 ile düşüyor (bizim
   sınama dalımız test/mac-catap-probe ve ostendorf-cloud/audio-router#86 aynı
   duvarı kaydetti). Bu yüzden ScreenCaptureKit birincil, dinleme yalnız
   ölçülen bir arızada (hiç ses tamponu yok ya da -3818) devreye giriyor. */

enum TapPermission: String { case authorized, denied, unknown }

func tapPermission() -> TapPermission {
    guard let h = dlopen("/System/Library/PrivateFrameworks/TCC.framework/Versions/A/TCC", RTLD_NOW),
          let sym = dlsym(h, "TCCAccessPreflight") else { return .unknown }
    typealias Preflight = @convention(c) (CFString, CFDictionary?) -> Int
    let preflight = unsafeBitCast(sym, to: Preflight.self)
    switch preflight("kTCCServiceAudioCapture" as CFString, nil) {
    case 0: return .authorized
    case 1: return .denied
    default: return .unknown
    }
}

func parentPid(_ pid: pid_t) -> pid_t {
    var info = kinfo_proc()
    var size = MemoryLayout<kinfo_proc>.stride
    var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, pid]
    guard sysctl(&mib, 4, &info, &size, nil, 0) == 0, size > 0 else { return 0 }
    return info.kp_eproc.e_ppid
}

/* Uygulamanın sesi ana süreçten değil Electron'un ses hizmeti alt
   sürecinden çıkıyor: kökün kendisi ve bütün torunları hariç. */
func isSelfOrDescendant(_ pid: pid_t, of root: pid_t) -> Bool {
    guard root > 1 else { return false }
    var p = pid
    var hops = 0
    while p > 1 && hops < 32 {
        if p == root { return true }
        p = parentPid(p)
        hops += 1
    }
    return false
}

@available(macOS 14.2, *)
func audioProcessObjects() -> [AudioObjectID] {
    var addr = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyProcessObjectList,
                                          mScope: kAudioObjectPropertyScopeGlobal,
                                          mElement: kAudioObjectPropertyElementMain)
    let system = AudioObjectID(kAudioObjectSystemObject)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(system, &addr, 0, nil, &size) == noErr, size > 0 else { return [] }
    var ids = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
    guard AudioObjectGetPropertyData(system, &addr, 0, nil, &size, &ids) == noErr else { return [] }
    return ids
}

@available(macOS 14.2, *)
func processPid(_ id: AudioObjectID) -> pid_t {
    var addr = AudioObjectPropertyAddress(mSelector: kAudioProcessPropertyPID,
                                          mScope: kAudioObjectPropertyScopeGlobal,
                                          mElement: kAudioObjectPropertyElementMain)
    var pid: pid_t = -1
    var size = UInt32(MemoryLayout<pid_t>.size)
    return AudioObjectGetPropertyData(id, &addr, 0, nil, &size, &pid) == noErr ? pid : -1
}

@available(macOS 14.2, *)
func processBundle(_ id: AudioObjectID) -> String {
    var addr = AudioObjectPropertyAddress(mSelector: kAudioProcessPropertyBundleID,
                                          mScope: kAudioObjectPropertyScopeGlobal,
                                          mElement: kAudioObjectPropertyElementMain)
    var ref: Unmanaged<CFString>?
    var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
    guard AudioObjectGetPropertyData(id, &addr, 0, nil, &size, &ref) == noErr, let r = ref else { return "" }
    return r.takeRetainedValue() as String
}

/* Hariç tutulacak ses süreç nesneleri: uygulama (kök ve torunları) ve
   paket kimliği bizimki olanlar. */
@available(macOS 14.2, *)
func excludedAudioObjects(root: pid_t) -> [AudioObjectID] {
    let me = getpid()
    return audioProcessObjects().filter { id in
        let pid = processPid(id)
        if pid == me { return true }
        if pid > 0 && isSelfOrDescendant(pid, of: root) { return true }
        let b = processBundle(id)
        return b == "com.cayadev.visualizer" || b.hasPrefix("com.cayadev.visualizer.")
    }.sorted()
}

/* Dinlemenin kapsamı: ScreenCaptureKit'teki üç süzgecin karşılığı. */
enum TapTarget {
    case system(root: pid_t)                // her şey, uygulamamız hariç (--system)
    case include(pid: pid_t)                // yalnız bu uygulama (--capture include)
    case exclude(pid: pid_t, root: pid_t)   // bu uygulama ve uygulamamız hariç (--capture exclude)

    var isInclude: Bool { if case .include = self { return true }; return false }
    var label: String {
        switch self {
        case .system: return "system"
        case .include(let p): return "include pid=\(p)"
        case .exclude(let p, _): return "exclude pid=\(p)"
        }
    }
}

/* Bir sürecin "sorumlu" süreci (Safari'nin WebKit ses süreci gibi launchd'nin
   açtığı yardımcılar için uygulamanın kendisi). Özel ama libsystem'de; yoksa 0. */
func responsiblePid(_ pid: pid_t) -> pid_t {
    typealias Fn = @convention(c) (pid_t) -> pid_t
    guard let sym = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_get_pid_responsible_for_pid") else { return 0 }
    return unsafeBitCast(sym, to: Fn.self)(pid)
}

/* Çalışan bir sürecin paket kimliği (.app içindeyse), yoksa boş. */
func bundleIdOfPid(_ pid: pid_t) -> String {
    var buf = [CChar](repeating: 0, count: 4096)
    guard proc_pidpath(pid, &buf, UInt32(buf.count)) > 0 else { return "" }
    let path = String(cString: buf)
    guard let r = path.range(of: ".app/Contents/MacOS/", options: .backwards) else { return "" }
    return Bundle(path: String(path[..<r.lowerBound]) + ".app")?.bundleIdentifier ?? ""
}

/* Ses süreci hedef uygulamaya mı ait: kendisi, alt süreci, sorumlusu o, ya
   da paket kimliği onunki ya da altı (com.google.Chrome.helper gibi).
   ScreenCaptureKit'in uygulama süzgeci de uygulamanın bütün süreçlerini alıyor. */
@available(macOS 14.2, *)
func belongsToTarget(_ id: AudioObjectID, pid target: pid_t, bundle: String) -> Bool {
    let p = processPid(id)
    if p > 0 && (p == target || isSelfOrDescendant(p, of: target) || responsiblePid(p) == target) { return true }
    if bundle.isEmpty { return false }
    let b = processBundle(id)
    return b == bundle || b.hasPrefix(bundle + ".")
}

/* Dinleme tanımındaki süreç nesneleri: include'da dinlenenler, ötekilerde
   hariç tutulanlar. */
@available(macOS 14.2, *)
func tapProcessObjects(_ t: TapTarget, targetBundle: String) -> [AudioObjectID] {
    switch t {
    case .system(let root):
        return excludedAudioObjects(root: root)
    case .include(let pid):
        return audioProcessObjects().filter { belongsToTarget($0, pid: pid, bundle: targetBundle) }.sorted()
    case .exclude(let pid, let root):
        let target = audioProcessObjects().filter { belongsToTarget($0, pid: pid, bundle: targetBundle) }
        return Array(Set(excludedAudioObjects(root: root) + target)).sorted()
    }
}

/* Hedef uygulama şu an ses çıkarıyor mu (Core Audio "çıkış yapıyor").
   Uygulama başına yakalamada ScreenCaptureKit hedef susunca tampon
   göndermeyebilir; "ses yok" kararı yalnız hedef çalarken verilir. */
@available(macOS 14.2, *)
func targetIsPlaying(pid: pid_t, bundle: String) -> Bool {
    for id in audioProcessObjects() where belongsToTarget(id, pid: pid, bundle: bundle) {
        var running: UInt32 = 0
        if readProperty(id, kAudioProcessPropertyIsRunningOutput, &running) == noErr, running != 0 { return true }
    }
    return false
}

func readProperty<T>(_ obj: AudioObjectID, _ selector: AudioObjectPropertySelector, _ value: inout T) -> OSStatus {
    var addr = AudioObjectPropertyAddress(mSelector: selector,
                                          mScope: kAudioObjectPropertyScopeGlobal,
                                          mElement: kAudioObjectPropertyElementMain)
    var size = UInt32(MemoryLayout<T>.size)
    return AudioObjectGetPropertyData(obj, &addr, 0, nil, &size, &value)
}

@available(macOS 14.2, *)
final class SystemTap: @unchecked Sendable {
    let target: TapTarget
    let targetBundle: String
    let queue: DispatchQueue          // Capture.audioQueue: stdout'a tek yerden yazılır
    let write: (UnsafeRawPointer, Int) -> Void
    private var tap = AudioObjectID(kAudioObjectUnknown)
    private var agg = AudioObjectID(kAudioObjectUnknown)
    private var proc: AudioDeviceIOProcID?
    private var desc: CATapDescription?
    private(set) var excluded: [AudioObjectID] = []
    private var inFormat: AVAudioFormat?
    private var converter: AVAudioConverter?
    private let outFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Double(SAMPLE_RATE),
                                          channels: AVAudioChannelCount(CHANNELS), interleaved: true)!
    private var listeners: [(AudioObjectID, AudioObjectPropertyAddress, AudioObjectPropertyListenerBlock)] = []
    private let lock = NSLock()
    private var lastCallback = DispatchTime(uptimeNanoseconds: 0)
    private(set) var rate: Double = 0
    // Kurulum başlarken izin (sessizlikte "pencerede yeni verildi" ayrımı için)
    var permissionAtStart: TapPermission = .unknown
    // Günlük için (yalnız `queue` üzerinde): ilk IOProc verisi, ilk sessiz olmayan blok
    private var sawData = false
    private var sawSound = false

    init(target: TapTarget, queue: DispatchQueue, write: @escaping (UnsafeRawPointer, Int) -> Void) {
        self.target = target
        switch target {
        case .include(let p), .exclude(let p, _): targetBundle = bundleIdOfPid(p)
        case .system: targetBundle = ""
        }
        self.queue = queue
        self.write = write
    }

    /* Dinleme şimdiye dek sessiz olmayan bir blok verdi mi (bekçi okur). */
    func heardSound() -> Bool {
        lock.lock(); defer { lock.unlock() }
        return sawSound
    }

    /* Başka bir süreç şu an ses çıkarıyor mu (dinlemenin duyması gereken):
       include'da hedef, ötekilerde hariç tutulmayan herhangi bir süreç. */
    func somethingAudibleToTap() -> Bool {
        if case .include(let p) = target { return targetIsPlaying(pid: p, bundle: targetBundle) }
        let skip = Set(excluded)
        for id in audioProcessObjects() where !skip.contains(id) {
            var running: UInt32 = 0
            if readProperty(id, kAudioProcessPropertyIsRunningOutput, &running) == noErr, running != 0 { return true }
        }
        return false
    }

    /* Son IOProc çağrısından bu yana geçen süre (ms); hiç çağrılmadıysa nil. */
    func msSinceCallback() -> UInt64? {
        lock.lock(); defer { lock.unlock() }
        if lastCallback.uptimeNanoseconds == 0 { return nil }
        return (DispatchTime.now().uptimeNanoseconds - lastCallback.uptimeNanoseconds) / 1_000_000
    }

    /* Kurar ve başlatır; hata metni ya da nil döner. İlk seferde izin
       penceresi açıksa AudioDeviceCreateIOProcIDWithBlock yanıt gelene dek bekler. */
    func start() -> String? {
        /* Her adım günlüğe: CI dinlemeyi çalıştıramıyor, gerçek Mac'in raporu
           tek kanıt; hangi adımda durduğu oradan okunur. */
        excluded = tapProcessObjects(target, targetBundle: targetBundle)
        let d = target.isInclude
            ? CATapDescription(stereoMixdownOfProcesses: excluded)
            : CATapDescription(stereoGlobalTapButExcludeProcesses: excluded)
        d.name = "CAYADEV Visualizer"
        d.isPrivate = true
        var st = AudioHardwareCreateProcessTap(d, &tap)
        err("TAP-STEP create-process-tap \(target.label) processes=\(excluded.count) bundle=\(targetBundle) status=\(st)")
        guard st == noErr else { return "AudioHardwareCreateProcessTap \(st)" }
        desc = d
        let aggDesc: [String: Any] = [
            kAudioAggregateDeviceNameKey: "CAYADEV Visualizer Tap",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceTapListKey: [[kAudioSubTapUIDKey: d.uuid.uuidString,
                                               kAudioSubTapDriftCompensationKey: true]],
            kAudioAggregateDeviceTapAutoStartKey: false,
            kAudioAggregateDeviceIsPrivateKey: true,
        ]
        st = AudioHardwareCreateAggregateDevice(aggDesc as CFDictionary, &agg)
        err("TAP-STEP create-aggregate-device status=\(st)")
        guard st == noErr else { teardown(); return "AudioHardwareCreateAggregateDevice \(st)" }

        /* Chromium (catap_audio_input_stream.mm): macOS 15+'da birleşik aygıt
           istenen hıza ayarlanıyor, dinleme gerekirse kendisi dönüştürüyor.
           macOS 14'te dinleme dönüştürmüyor; orada aygıtın kendi hızı kalır ve
           aşağıda okunan hızdan biz dönüştürürüz (zorla 48 kHz yanlış hızda ses
           verirdi). */
        if #available(macOS 15, *) {
            var want = Float64(SAMPLE_RATE)
            var rateAddr = AudioObjectPropertyAddress(mSelector: kAudioDevicePropertyNominalSampleRate,
                                                      mScope: kAudioObjectPropertyScopeGlobal,
                                                      mElement: kAudioObjectPropertyElementMain)
            let setRate = AudioObjectSetPropertyData(agg, &rateAddr, 0, nil, UInt32(MemoryLayout<Float64>.size), &want)
            err("TAP-STEP set-rate \(SAMPLE_RATE) status=\(setRate)")
        }

        /* Biçim dinlemeden, hız birleşik aygıttan: dinleme 48 kHz derken aygıt
           44.1 kHz çalışabiliyor (dwm8/audiotap'in notu) — yanlış hız sesi hızlandırır. */
        var asbd = AudioStreamBasicDescription()
        st = readProperty(tap, kAudioTapPropertyFormat, &asbd)
        guard st == noErr else { teardown(); return "kAudioTapPropertyFormat \(st)" }
        var nominal: Float64 = 0
        if readProperty(agg, kAudioDevicePropertyNominalSampleRate, &nominal) == noErr, nominal > 0 {
            asbd.mSampleRate = nominal
        }
        rate = asbd.mSampleRate
        err("TAP-STEP format rate=\(Int(asbd.mSampleRate)) channels=\(asbd.mChannelsPerFrame) flags=\(asbd.mFormatFlags) bits=\(asbd.mBitsPerChannel)")
        guard let inF = AVAudioFormat(streamDescription: &asbd) else { teardown(); return "unsupported tap format" }
        inFormat = inF
        let direct = inF.commonFormat == .pcmFormatFloat32 && inF.isInterleaved
            && inF.channelCount == AVAudioChannelCount(CHANNELS) && Int(inF.sampleRate) == SAMPLE_RATE
        converter = direct ? nil : AVAudioConverter(from: inF, to: outFormat)
        if !direct && converter == nil { teardown(); return "no converter from \(inF)" }

        st = AudioDeviceCreateIOProcIDWithBlock(&proc, agg, nil) { [weak self] _, input, _, _, _ in
            self?.ioProc(input)
        }
        err("TAP-STEP create-ioproc status=\(st) converter=\(direct ? "none" : "yes")")
        guard st == noErr, proc != nil else { teardown(); return "AudioDeviceCreateIOProcIDWithBlock \(st)" }
        /* İzin sınaması (Chromium'un ProbeAudioTapPermissions'ı): izin yoksa
           dinleme tanımı geri yazılamıyor. İzin penceresi IOProc oluşturulurken
           yanıtlandı; bu, iznin gerçekten bu uygulamaya (sorumlu süreç) verilip
           verilmediğini söylüyor. Yalnız özel TCC sorgusu da "reddedildi"
           diyorsa ret sayılır; sorgu "bilinmiyor" derse (gerçek Mac'te henüz
           görülmedi) devam edilir, sessizliği TAP-SILENT söyler. */
        var descAddr = AudioObjectPropertyAddress(mSelector: kAudioTapPropertyDescription,
                                                  mScope: kAudioObjectPropertyScopeGlobal,
                                                  mElement: kAudioObjectPropertyElementMain)
        /* Chromium gibi: tanımı oku, aynısını geri yaz. Okunan nesne bırakılmıyor
           (sahipliği belgelenmemiş; tek seferlik küçük sızıntı, çifte bırakmadan iyi). */
        var probeRef: Unmanaged<CATapDescription>? = nil
        var probeSize = UInt32(MemoryLayout<Unmanaged<CATapDescription>?>.size)
        var probe = AudioObjectGetPropertyData(tap, &descAddr, 0, nil, &probeSize, &probeRef)
        if probe == noErr, probeRef != nil {
            probe = AudioObjectSetPropertyData(tap, &descAddr, 0, nil, probeSize, &probeRef)
        }
        err("TAP-STEP permission-probe status=\(probe)")
        if probe != noErr && tapPermission() == .denied {
            teardown()
            return "PERMISSION the tap description could not be written back (\(probe)): System Audio Recording is not granted"
        }
        st = AudioDeviceStart(agg, proc)
        err("TAP-STEP device-start status=\(st)")
        guard st == noErr else { teardown(); return "AudioDeviceStart \(st)" }
        listen()
        return nil
    }

    func stop() {
        for (obj, addr, block) in listeners {
            var a = addr
            AudioObjectRemovePropertyListenerBlock(obj, &a, queue, block)
        }
        listeners = []
        teardown()
    }

    private func teardown() {
        if let p = proc, agg != kAudioObjectUnknown {
            AudioDeviceStop(agg, p)
            AudioDeviceDestroyIOProcID(agg, p)
        }
        proc = nil
        if agg != kAudioObjectUnknown { AudioHardwareDestroyAggregateDevice(agg) }
        agg = AudioObjectID(kAudioObjectUnknown)
        if tap != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tap) }
        tap = AudioObjectID(kAudioObjectUnknown)
    }

    /* Gerçek zamanlı iş parçacığı: yalnız kopyala, dönüştürme ve yazma seri kuyrukta. */
    private func ioProc(_ input: UnsafePointer<AudioBufferList>) {
        lock.lock(); lastCallback = DispatchTime.now(); lock.unlock()
        let abl = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input))
        var chunks: [Data] = []
        for b in abl {
            guard let p = b.mData, b.mDataByteSize > 0 else { continue }
            chunks.append(Data(bytes: p, count: Int(b.mDataByteSize)))
        }
        if chunks.isEmpty { return }
        queue.async { [weak self] in self?.emit(chunks) }
    }

    private func emit(_ chunks: [Data]) {
        guard let inF = inFormat else { return }
        if !sawData {
            sawData = true
            err("AUDIO-FLOWING backend=coreaudio-tap")
        }
        if !sawSound, chunks.contains(where: { c in c.contains { $0 != 0 } }) {
            lock.lock(); sawSound = true; lock.unlock()
            err("TAP-FIRST-SOUND non-silent data from the tap")
        }
        guard let conv = converter else {
            chunks[0].withUnsafeBytes { raw in
                if let base = raw.baseAddress { write(base, raw.count / (CHANNELS * 4)) }
            }
            return
        }
        let bpf = Int(inF.streamDescription.pointee.mBytesPerFrame)
        guard bpf > 0 else { return }
        let frames = AVAudioFrameCount(chunks[0].count / bpf)
        guard frames > 0, let inBuf = AVAudioPCMBuffer(pcmFormat: inF, frameCapacity: frames) else { return }
        inBuf.frameLength = frames
        let dst = UnsafeMutableAudioBufferListPointer(inBuf.mutableAudioBufferList)
        for (i, c) in chunks.enumerated() where i < dst.count {
            guard let d = dst[i].mData else { continue }
            c.withUnsafeBytes { raw in
                if let base = raw.baseAddress { memcpy(d, base, min(raw.count, Int(dst[i].mDataByteSize))) }
            }
        }
        let cap = AVAudioFrameCount(Double(frames) * Double(SAMPLE_RATE) / max(1, inF.sampleRate)) + 64
        guard let out = AVAudioPCMBuffer(pcmFormat: outFormat, frameCapacity: cap) else { return }
        var given = false
        var error: NSError?
        conv.convert(to: out, error: &error) { _, status in
            if given { status.pointee = .noDataNow; return nil }
            given = true
            status.pointee = .haveData
            return inBuf
        }
        if out.frameLength > 0, let p = out.audioBufferList.pointee.mBuffers.mData {
            write(p, Int(out.frameLength))
        }
    }

    /* Yeni bir süreç ses çalmaya başlayınca süreç nesnesi o an oluşuyor:
       uygulamanın ses hizmeti sonradan açılırsa hariç listesine eklenir.
       Varsayılan çıkış değişince dinleme yeniden kurulur. */
    private func listen() {
        let system = AudioObjectID(kAudioObjectSystemObject)
        let procList = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyProcessObjectList,
                                                  mScope: kAudioObjectPropertyScopeGlobal,
                                                  mElement: kAudioObjectPropertyElementMain)
        let onProcs: AudioObjectPropertyListenerBlock = { [weak self] _, _ in self?.refreshExcluded() }
        var a1 = procList
        if AudioObjectAddPropertyListenerBlock(system, &a1, queue, onProcs) == noErr {
            listeners.append((system, procList, onProcs))
        }
        let defOut = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyDefaultOutputDevice,
                                                mScope: kAudioObjectPropertyScopeGlobal,
                                                mElement: kAudioObjectPropertyElementMain)
        let onDefault: AudioObjectPropertyListenerBlock = { [weak self] _, _ in self?.rebuild("default output changed") }
        var a2 = defOut
        if AudioObjectAddPropertyListenerBlock(system, &a2, queue, onDefault) == noErr {
            listeners.append((system, defOut, onDefault))
        }
    }

    private func refreshExcluded() {
        guard let d = desc, tap != kAudioObjectUnknown else { return }
        let now = tapProcessObjects(target, targetBundle: targetBundle)
        if now == excluded { return }
        excluded = now
        d.processes = now
        var addr = AudioObjectPropertyAddress(mSelector: kAudioTapPropertyDescription,
                                              mScope: kAudioObjectPropertyScopeGlobal,
                                              mElement: kAudioObjectPropertyElementMain)
        var obj: CATapDescription = d
        let st = withUnsafeMutablePointer(to: &obj) {
            AudioObjectSetPropertyData(tap, &addr, 0, nil, UInt32(MemoryLayout<CATapDescription>.size), $0)
        }
        err("TAP-PROCESSES \(target.label) \(now.count) process objects" + (st == noErr ? "" : " (update failed \(st))"))
    }

    private func rebuild(_ why: String) {
        for (obj, addr, block) in listeners {
            var a = addr
            AudioObjectRemovePropertyListenerBlock(obj, &a, queue, block)
        }
        listeners = []
        teardown()
        if let e = start() {
            err("STREAM-STOPPED tap rebuild failed (\(why)): \(e)")
            _exit(0) // ana süreç yardımcıyı baştan açar
        }
        err("TAP-REBUILT \(why) sr=\(Int(rate))")
    }
}

func capture(pid: pid_t, exclude: Bool) async -> Int32 {
    guard CGPreflightScreenCaptureAccess() else {
        err("PERMISSION-DENIED ekran kaydi izni yok")
        return 3
    }
    let content: SCShareableContent
    do {
        content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    } catch {
        if isPermissionError(error) { err("PERMISSION-DENIED " + error.localizedDescription); return 3 }
        err("CONTENT-FAIL " + error.localizedDescription)
        return 1
    }
    /* ScreenCaptureKit'te ses filtresi tek başına yok; uygulama süzgeci bir
       ekran filtresine bağlanıyor. Hangi ekran olduğu ses için önemsiz. */
    guard let display = content.displays.first else { err("NO-DISPLAY"); return 1 }
    guard let target = content.applications.first(where: { $0.processID == pid }) else {
        err("NO-TARGET pid=\(pid)")
        return 4
    }

    let filter: SCContentFilter
    if exclude {
        /* Hariç tutmada görselleştiricinin kendi sesi de dışarıda kalsın,
           yoksa çaldığı medya geri beslenirdi. excludesCurrentProcessAudio
           yalnız BU yardımcıyı kapsıyor (ayrı süreç), uygulamayı değil;
           uygulama paket kimliğinden (package.json build.appId) bulunuyor. */
        var excluded = [target]
        let myBundle = Bundle.main.bundleIdentifier ?? ""
        for app in content.applications where app.processID != pid {
            if app.processID == getppid() || (!myBundle.isEmpty && app.bundleIdentifier == myBundle)
                || app.bundleIdentifier == "com.cayadev.visualizer" {
                excluded.append(app)
            }
        }
        filter = SCContentFilter(display: display, excludingApplications: excluded, exceptingWindows: [])
    } else {
        filter = SCContentFilter(display: display, including: [target], exceptingWindows: [])
    }

    return await runStream(
        filter: filter,
        startLine: "APP-CAPTURE-START pid=\(pid) mode=\(exclude ? "exclude" : "include") sr=\(SAMPLE_RATE) ch=\(CHANNELS) backend=screencapturekit",
        watchPid: pid,
        exitLine: "TARGET-EXITED pid=\(pid)",
        tapTarget: exclude ? .exclude(pid: pid, root: getppid()) : .include(pid: pid)
    )
}

/* TÜM SİSTEM SESİ (#1283): sanal ses aygıtı olmadan, bu uygulamanın kendi
   sesi hariç. Aynı ScreenCaptureKit akışı; hedef uygulama yerine ekranın
   tamamı, uygulamamız (ana süreç ve aynı paket kimliğindeki yardımcıları)
   dışarıda. Hedef listede olmasa da çalışır: süzgeç "hariç tut" listesi.
   selfPid: uygulamanın ana süreci; o kapanınca yardımcı da çıkar. */
func captureSystem(selfPid: pid_t, forceTap: Bool = false) async -> Int32 {
    let parent = selfPid > 0 ? selfPid : getppid()
    if forceTap {
        // Yalnız Core Audio Tap (mac-check'in ayırıcı satırı): ScreenCaptureKit'e hiç sorulmuyor
        return await runStream(filter: nil, startLine: "", watchPid: parent,
                               exitLine: "PARENT-EXITED pid=\(parent)", tapTarget: .system(root: parent), forceTap: true)
    }
    guard CGPreflightScreenCaptureAccess() else {
        err("PERMISSION-DENIED ekran kaydi izni yok")
        return 3
    }
    let content: SCShareableContent
    do {
        content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    } catch {
        if isPermissionError(error) { err("PERMISSION-DENIED " + error.localizedDescription); return 3 }
        err("CONTENT-FAIL " + error.localizedDescription)
        return 1
    }
    guard let display = content.displays.first else { err("NO-DISPLAY"); return 1 }
    let myBundle = Bundle.main.bundleIdentifier ?? ""
    var excluded: [SCRunningApplication] = []
    for app in content.applications {
        let b = app.bundleIdentifier
        if app.processID == parent || (!myBundle.isEmpty && b == myBundle)
            || b == "com.cayadev.visualizer" || b.hasPrefix("com.cayadev.visualizer.") {
            excluded.append(app)
        }
    }
    let filter = SCContentFilter(display: display, excludingApplications: excluded, exceptingWindows: [])
    return await runStream(
        filter: filter,
        startLine: "SYSTEM-CAPTURE-START excluded=\(excluded.count) sr=\(SAMPLE_RATE) ch=\(CHANNELS) backend=screencapturekit",
        watchPid: parent,
        exitLine: "PARENT-EXITED pid=\(parent)",
        tapTarget: .system(root: parent)
    )
}

/* Dinlemeyi kurar (izin reddedilmişse kurmaz). Başarılıysa ScreenCaptureKit
   tamponları artık yazılmaz. İzin henüz sorulmadıysa start() izin penceresi
   yanıtlanana dek bekler: bu yüzden hiçbir bekçinin kuyruğunda çağrılmaz.
   "İzin Verme" denirse dinleme hata vermeden sıfır verir; start() döndükten
   sonra izin yeniden soruluyor ve reddedildiyse ayrı bir çıkış kodu (5). */
enum TapStart {
    case started(AnyObject)
    case denied
    case failed
}

func startTapNow(target: TapTarget, cap: Capture, why: String) -> TapStart {
    guard #available(macOS 14.2, *) else {
        err("TAP-UNAVAILABLE macOS older than 14.2")
        return .failed
    }
    let perm = tapPermission()
    if perm == .denied {
        err("TAP-PERMISSION-DENIED System Audio Recording is off for this app (\(why))")
        return .denied
    }
    /* İzin "sorumlu uygulamaya" yazılır: terminalden başlatılırsa terminale.
       Fiziksel raporda kimin izni sorulduğu buradan okunur. */
    let resp = responsiblePid(getpid())
    err("TAP-STARTING \(why) \(target.label) permission=\(perm.rawValue) responsible=\(resp) \(bundleIdOfPid(resp))")
    let t = SystemTap(target: target, queue: cap.audioQueue) { p, n in cap.writeTapFrames(p, frames: n) }
    t.permissionAtStart = perm
    if let e = t.start() {
        err("TAP-FAIL " + e)
        return e.hasPrefix("PERMISSION") || tapPermission() == .denied ? .denied : .failed
    }
    let after = tapPermission()
    if after == .denied {
        t.stop()
        err("TAP-PERMISSION-DENIED System Audio Recording was declined (\(why))")
        return .denied
    }
    cap.audioQueue.sync { cap.tapActive = true }
    let tail = "sr=\(SAMPLE_RATE) ch=\(CHANNELS) backend=coreaudio-tap tapRate=\(Int(t.rate)) permission=\(after.rawValue)"
    switch target {
    case .system:
        err("SYSTEM-CAPTURE-START excluded=\(t.excluded.count) " + tail)
    case .include(let p):
        err("APP-CAPTURE-START pid=\(p) mode=include processes=\(t.excluded.count) " + tail)
    case .exclude(let p, _):
        err("APP-CAPTURE-START pid=\(p) mode=exclude excluded=\(t.excluded.count) " + tail)
    }
    return .started(t)
}

/* Etkin dinleme (varsa); zamanlayıcı ve kapanış ayrı iş parçacıklarında. */
final class TapBox: @unchecked Sendable {
    private let lock = NSLock()
    private var obj: AnyObject?
    private var since = DispatchTime.now()
    func set(_ o: AnyObject) { lock.lock(); obj = o; since = DispatchTime.now(); lock.unlock() }
    func get() -> AnyObject? { lock.lock(); defer { lock.unlock() }; return obj }
    func msSinceStart() -> UInt64 { lock.lock(); defer { lock.unlock() }; return (DispatchTime.now().uptimeNanoseconds - since.uptimeNanoseconds) / 1_000_000 }
}

/* Ortak akış: ses tamponlarını 48 kHz stereo float32 olarak stdout'a yazar;
   watchPid kapanınca ya da akış durunca döner. */
func runStream(filter: SCContentFilter?, startLine: String, watchPid: pid_t, exitLine: String,
               tapTarget: TapTarget? = nil, forceTap: Bool = false) async -> Int32 {
    let cfg = SCStreamConfiguration()
    // Görüntü istenmiyor ama akış bir görüntü boyutu şart koşuyor: en küçüğü
    cfg.width = 2
    cfg.height = 2
    cfg.minimumFrameInterval = CMTime(value: 1, timescale: 1) // 1 kare/sn
    cfg.queueDepth = 3
    cfg.showsCursor = false
    cfg.capturesAudio = true
    cfg.sampleRate = SAMPLE_RATE
    cfg.channelCount = CHANNELS
    cfg.excludesCurrentProcessAudio = true

    let cap = Capture()
    /* Akış nesnesi kesintiden sonra yenisiyle değişiyor; son hâli kapanışta durduruluyor. */
    let current = StreamBox()
    func openStream() async throws -> SCStream {
        let s = SCStream(filter: filter!, configuration: cfg, delegate: cap)
        // Görüntü çıkışı da ekleniyor: eklenmezse çerçeve her kareyi "çıkış yok" diye günlüğe yazıyor
        try s.addStreamOutput(cap, type: .screen, sampleHandlerQueue: cap.videoQueue)
        try s.addStreamOutput(cap, type: .audio, sampleHandlerQueue: cap.audioQueue)
        try await s.startCapture()
        return s
    }
    /* İlk açılış da takılabiliyor (açılırken gelen kesintide startCapture
       dönmüyor; yeniden başlatmada CI'da görüldü). 4 sn'de açılmazsa çık:
       ana süreç 2 sn sonra yeni bir yardımcı açıyor. */
    let tapBox = TapBox()
    /* Dinleme ilk anda gerekiyorsa nedeni; kendisi aşağıda, ebeveyn bekçisi
       kurulduktan sonra ayrı bir iş parçacığında başlatılıyor (izin penceresi
       beklerken uygulama kapanırsa yardımcı öksüz kalmasın). */
    var tapAtStart: String? = nil
    if forceTap, tapTarget != nil {
        tapAtStart = "requested"
    } else {
        let openGuard = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
        openGuard.schedule(deadline: .now() + 4)
        openGuard.setEventHandler {
            err("STREAM-STOPPED the stream did not start in 4 s")
            _exit(0) // exit() kapanışta kilit bekleyip takılabiliyor
        }
        openGuard.resume()
        do {
            current.set(try await openStream())
            openGuard.cancel()
            err(startLine)
        } catch {
            openGuard.cancel()
            if isPermissionError(error) { err("PERMISSION-DENIED " + error.localizedDescription); return 3 }
            let ns = error as NSError
            err("START-FAIL " + error.localizedDescription + " [\(ns.domain) \(ns.code)]")
            /* Gerçek Mac'te (macOS 27.2.1, 10.12): -3818 "akış sesi başlatamadı".
               Core Audio Tap'a geç (sistem ve uygulama başına). */
            guard tapTarget != nil else { return 1 }
            tapAtStart = "screencapturekit could not start"
        }
    }
    cap.startSilenceClock()

    /* İzlenen süreç kapanınca çık. Uygulama başına yakalamada bu hedef
       uygulamadır: ana süreç uygulama yeniden açıldığında ada göre yeniden
       bağlanıyor (Windows yardımcısıyla aynı). Tüm sistemde uygulamanın
       kendisidir: yardımcı öksüz kalmasın. */
    let reason: String = await withCheckedContinuation { (cont: CheckedContinuation<String, Never>) in
        var done = false
        let lock = NSLock()
        let finish: (String) -> Void = { why in
            lock.lock(); defer { lock.unlock() }
            if done { return }
            done = true
            cont.resume(returning: why)
        }
        var tapTried = tapAtStart != nil
        /* Dinlemeyi ayrı bir iş parçacığında başlatır (izin penceresinde
           bekleyebilir). Başlamazsa: izin reddi 5, öteki hata 1 ile çıkılır. */
        func launchTap(_ t: TapTarget, why: String, onFail: String) {
            DispatchQueue.global().async {
                /* Chromium'un notu: izin penceresi ~60 sn yanıtlanmazsa Core Audio
                   bu süreçte süreç yeniden başlayana dek çalışmıyor. 59 sn'de çık;
                   ana süreç yenisini açar (pencere yeniden gelir). Kilitli bir
                   kapanışta takılmamak için _exit. */
                let limit = DispatchWorkItem {
                    err("TAP-FAIL the System Audio Recording prompt was not answered in 59 s")
                    _exit(1)
                }
                DispatchQueue.global().asyncAfter(deadline: .now() + 59, execute: limit)
                defer { limit.cancel() }
                switch startTapNow(target: t, cap: cap, why: why) {
                case .started(let obj):
                    tapBox.set(obj)
                    if let s = current.get() { Task { try? await s.stopCapture() } }
                case .denied:
                    finish("TAP-PERMISSION-DENIED " + onFail)
                case .failed:
                    finish("TAP-FAILED " + onFail)
                }
            }
        }
        cap.onStop = { why in
            if tapBox.get() != nil { return } // dinleme çalışıyor; eski akışın durması önemsiz
            lock.lock(); let triedBefore = tapTried; tapTried = true; lock.unlock()
            if let t = tapTarget, !why.hasPrefix("PERMISSION-DENIED"), !triedBefore {
                err(why + " — trying Core Audio Tap")
                launchTap(t, why: "screencapturekit stopped", onFail: why)
                return
            }
            if triedBefore && tapTarget != nil { return } // dinleme deneniyor; sonucu kararı verir
            finish(why)
        }
        /* KESİNTİDE YENİDEN BAŞLAT (#1283). Başka bir süreç ScreenCaptureKit'ten
           paylaşılabilir içerik listesi isteyince (SCShareableContent, örneğin
           uygulama listesi için `--list`) o an açık olan her akış -3805 ile
           duruyor; süzgeçte hiçbir şey hariç tutulmasa da. Gerçek bir Mac'te
           (M2 Pro, macOS 27.2) ve CI'da ölçüldü: liste her yenilendiğinde akış
           düşüyor, yardımcı çıkıyor, ana süreç 2 sn sonra yeniden bağlanıyordu.
           Artık aynı süzgeçle yeni bir akış açılıyor (yeni içerik listesi
           İSTENMİYOR: o da başka yardımcıların akışını keserdi). Aradaki kısa
           boşluğu sessizlik saati sıfırla dolduruyor. Kesinti art arda
           geliyorsa (dakikada 30'dan fazla) eskisi gibi çıkılır. */
        var restarts: [Date] = []
        var sckOpenedAt = DispatchTime.now()
        /* Yeniden başlatmalar TEK TEK: açılış sürerken gelen ikinci kesinti
           (çoğu zaman yeni akışın kendisi) ayrı bir görev açmıyor, bitince bir
           tur daha deneniyor. CI'da iki görev üst üste binince ikisinin de
           startCapture'ı dönmedi ve uygulama yalnız sessizlik aldı. */
        var restarting = false
        var again = false
        func restartLoop() {
            Task {
                var attempt = 0
                let began = DispatchTime.now()
                while true {
                    attempt += 1
                    try? await Task.sleep(nanoseconds: UInt64(min(attempt, 4)) * 100_000_000)
                    lock.lock(); again = false; let over = done; lock.unlock()
                    if over { return }
                    /* Açılış dönmezse (gözlendi) süreç çıkar: ana süreç 2 sn
                       sonra yardımcıyı baştan açıyor, o yol her zaman çalıştı. */
                    let guardTimer = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
                    guardTimer.schedule(deadline: .now() + 3)
                    guardTimer.setEventHandler {
                        err("STREAM-STOPPED restart did not finish in 3 s")
                        _exit(0) // exit() kapanışta kilit bekleyip takılabiliyor
                    }
                    guardTimer.resume()
                    do {
                        let s = try await openStream()
                        guardTimer.cancel()
                        current.set(s)
                        lock.lock(); sckOpenedAt = DispatchTime.now(); lock.unlock()
                    } catch {
                        guardTimer.cancel()
                        finish((isPermissionError(error) ? "PERMISSION-DENIED " : "STREAM-STOPPED restart failed: ")
                            + error.localizedDescription)
                        return
                    }
                    lock.lock()
                    let more = again
                    if !more { restarting = false }
                    lock.unlock()
                    if !more {
                        let ms = (DispatchTime.now().uptimeNanoseconds - began.uptimeNanoseconds) / 1_000_000
                        err("STREAM-RESUMED after \(ms) ms")
                        return
                    }
                    err("STREAM-RESTART again: interrupted while opening")
                }
            }
        }
        cap.onInterrupted = { stream, why in
            if tapBox.get() != nil { return } // dinleme çalışıyor
            /* Dinleme kuruluyor (izin penceresi açık olabilir): sesi zaten
               vermeyen akışı yeniden açmak, kurulumu "yeniden açılamadı"
               çıkışıyla yarıda kesebilirdi. */
            lock.lock(); let tapPending = tapTried; lock.unlock()
            if tapPending && tapTarget != nil { return }
            lock.lock()
            let now = Date()
            restarts = restarts.filter { now.timeIntervalSince($0) < 60 } + [now]
            let tooMany = restarts.count > 30
            let over = done
            let busy = restarting
            let live = current.get()
            /* Kesinti hangi akıştan: açık olandan (yeniden başlat), açılmakta
               olandan (bir tur daha) ya da çoktan bırakılmış eskisinden (yok say;
               yoksa iki akış aynı anda yazar). */
            let stale = !busy && live != nil && stream !== live
            if busy { if stream !== live { again = true } } else if !stale { restarting = true }
            lock.unlock()
            if over || stale { return }
            if tooMany { finish("STREAM-STOPPED " + why + " (30 restarts in a minute)"); return }
            if busy { return }
            err("STREAM-RESTART " + why)
            restartLoop()
        }
        /* Doğrudan ebeveyn yakalama sürecidir (loopback-helper); kaynak her
           değiştiğinde yeniden kuruluyor. Ebeveyn değişirse (öldürüldü,
           launchd'ye devredildik) akış açık kalmasın: kayıt göstergesi
           yanık kalır ve kullanıcı kaynağı değiştirdiği halde yakalama
           sürerdi. stdout yazımı da EPIPE'te çıkıyor; bu ikinci güvence. */
        let startParent = getppid()
        let watch = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
        watch.schedule(deadline: .now() + 1, repeating: 1)
        watch.setEventHandler {
            let pp = getppid()
            if pp != startParent || pp == 1 { finish("PARENT-EXITED orphaned") }
            if watchPid > 0 && kill(watchPid, 0) != 0 && errno == ESRCH { finish(exitLine) }
        }
        watch.resume()
        cap.watch = watch // kapanana dek saat yaşasın

        /* SES GELİYOR MU (#1283). Sistem sesinde: ScreenCaptureKit 2.5 sn hiç ses
           tamponu vermezse (sessizlikte de verir) dinlemeye geç. Dinleme
           çalışırken: 3 sn IOProc çağrısı yoksa çık, ana süreç baştan açar. */
        if let target = tapTarget {
            let targetBundle: String
            switch target {
            case .include(let p), .exclude(let p, _): targetBundle = bundleIdOfPid(p)
            case .system: targetBundle = ""
            }
            var playingSince = DispatchTime(uptimeNanoseconds: 0)
            var silentReported = false
            let wd = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
            wd.schedule(deadline: .now() + 0.5, repeating: 0.5)
            wd.setEventHandler {
                if let obj = tapBox.get() {
                    if #available(macOS 14.2, *), let t = obj as? SystemTap {
                        let since = t.msSinceCallback()
                        if (since ?? 0) > 3000 || (since == nil && tapBox.msSinceStart() > 5000) {
                            finish("STREAM-STOPPED the tap delivered nothing for 3 s")
                        }
                        /* İzin yoksa ya da izin başka bir uygulamaya yazıldıysa (terminal,
                           Info.plist'inde NSAudioCaptureUsageDescription yok) dinleme hata
                           vermeden yalnız sıfır veriyor. Ses çalan bir süreç varken 4 sn
                           hep sıfırsa bir kez söyle; karar raporu okuyana kalır (çalan
                           süreç gerçekten sessizlik çalıyor olabilir). */
                        if !silentReported, tapBox.msSinceStart() > 4000, !t.heardSound(), t.somethingAudibleToTap() {
                            silentReported = true
                            let now = tapPermission()
                            err("TAP-SILENT the tap delivers only zeros while another process plays audio: System Audio Recording may be off, or granted to a different app (\(target.label), permission=\(now.rawValue), at start \(t.permissionAtStart.rawValue))")
                            /* İzin bu süreç çalışırken (pencerede) verildiyse geçerli
                               olması için yeni bir süreç gerekebilir: çık, ana süreç
                               ~2 sn sonra yenisini açar; o izni baştan "verilmiş" görür,
                               bu yüzden döngüye girmez. */
                            if t.permissionAtStart != .authorized && now == .authorized {
                                finish("STREAM-STOPPED the permission was granted while this helper ran; a new helper starts with it")
                            }
                        }
                    }
                    return
                }
                lock.lock()
                let busy = restarting || tapTried
                let opened = sckOpenedAt
                lock.unlock()
                if busy { return }
                /* Yalnız bir uygulama dinlenirken: o uygulama susunca
                   ScreenCaptureKit tampon göndermeyebilir. Karar hedef çalarken
                   verilir; ölçüm çalmaya başladığı andan sayılır. */
                if case .include(let p) = target {
                    var playing = false
                    if #available(macOS 14.2, *) { playing = targetIsPlaying(pid: p, bundle: targetBundle) }
                    if !playing { playingSince = DispatchTime(uptimeNanoseconds: 0); return }
                    if playingSince.uptimeNanoseconds == 0 { playingSince = DispatchTime.now(); return }
                }
                let last = cap.audioQueue.sync { cap.lastAudio }
                let ref = max(last.uptimeNanoseconds, opened.uptimeNanoseconds, playingSince.uptimeNanoseconds)
                guard DispatchTime.now().uptimeNanoseconds - ref > 2_500_000_000 else { return }
                lock.lock(); tapTried = true; lock.unlock()
                err("NO-AUDIO screencapturekit delivered no sound buffers for 2.5 s (\(target.label))")
                launchTap(target, why: "no audio from screencapturekit", onFail: "screencapturekit delivered no sound and the tap could not start")
            }
            wd.resume()
            cap.wd = wd
        }
        if FORCE_TAP_FALLBACK && tapTarget != nil {
            err("FORCED-FALLBACK screencapturekit audio is ignored (SV_MAC_FORCE_TAP_FALLBACK=1)")
        }
        if let why = tapAtStart, let t = tapTarget {
            launchTap(t, why: why, onFail: why)
        }
        // İşleyiciler hazır: bu ana dek gelen durma bildirimleri şimdi işlenir
        cap.hooksReady()
    }
    err(reason)
    if #available(macOS 14.2, *), let t = tapBox.get() as? SystemTap { t.stop() }
    if let s = current.get() { try? await s.stopCapture() }
    if reason.hasPrefix("PERMISSION-DENIED") { return 3 }
    if reason.hasPrefix("TAP-PERMISSION-DENIED") { return 5 } // Sistem Sesi Kaydı izni
    if reason.hasPrefix("TAP-FAILED") { return 1 }
    return 0
}

/* Kesintiden sonra değişen akış nesnesi; kilitli, çünkü yeniden başlatma
   ayrı bir görevde, kapanış ana akışta. */
final class StreamBox: @unchecked Sendable {
    private let lock = NSLock()
    private var stream: SCStream?
    func set(_ s: SCStream) { lock.lock(); stream = s; lock.unlock() }
    func get() -> SCStream? { lock.lock(); defer { lock.unlock() }; return stream }
}

// MARK: - giriş

@main
enum AppAudioHelper {
    static func main() async {
        signal(SIGPIPE, SIG_IGN)
        let args = CommandLine.arguments
        var code: Int32 = 2
        if args.count > 1 && args[1] == "--list" {
            code = await listApps()
        } else if args.count > 1 && args[1] == "--check" {
            print("{\"permission\":\(CGPreflightScreenCaptureAccess() ? "true" : "false")}")
            code = 0
        } else if args.count > 1 && args[1] == "--request" {
            // İlk seferde sistem penceresini açar; sonuç hemen döner (kullanıcı henüz yanıtlamamış olabilir)
            let ok = CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess()
            print("{\"permission\":\(ok ? "true" : "false")}")
            code = 0
        } else if args.count > 2 && args[1] == "--capture" {
            let pid = pid_t(args[2]) ?? 0
            if pid <= 0 {
                err("BAD-ARGS gecersiz surec kimligi")
            } else {
                code = await capture(pid: pid, exclude: args.count > 3 && args[3] == "exclude")
            }
        } else if args.count > 1 && args[1] == "--tap-check" {
            // Core Audio Tap izni ve kullanılabilirliği; pencere açmaz
            var available = false
            if #available(macOS 14.2, *) { available = true }
            print("{\"tap\":\"\(tapPermission().rawValue)\",\"available\":\(available)}")
            code = 0
        } else if args.count > 1 && args[1] == "--system-tap" {
            // Yalnız Core Audio Tap ile tüm sistem sesi (ayırıcı sınama)
            let selfPid = args.count > 2 ? (pid_t(args[2]) ?? 0) : 0
            code = await captureSystem(selfPid: selfPid, forceTap: true)
        } else if args.count > 1 && args[1] == "--system" {
            // Tüm sistem sesi, bu uygulama hariç (#1283); isteğe bağlı ana süreç kimliği
            let selfPid = args.count > 2 ? (pid_t(args[2]) ?? 0) : 0
            code = await captureSystem(selfPid: selfPid)
        } else {
            err("BAD-ARGS kullanim: --list | --check | --request | --capture <pid> [include|exclude] | --system [pid] | --system-tap [pid] | --tap-check")
        }
        exit(code)
    }
}

// DOĞRULANACAKLAR (09.12 gerçek Mac denemesinden sonra kalanlar):
//  1. --check izin verilmişken true döndü. Açık: izin yokken false mı, ve
//     izin Electron uygulamasına mı (sorumlu süreç) yoksa yardımcıya mı yazılıyor?
//  2. include ve exclude ölçüldü (iki uygulamada iki ton, 70 dB'den fazla ayrım).
//     Açık: tarayıcının ayrı ses süreci hedef uygulamaya sayılıyor mu?
//  3. Sessizlikte ScreenCaptureKit'in kendisi tampon gönderiyor mu? Ölçülen
//     akış sessizlik saatinin sıfırlarını da içeriyor, bu yüzden belli değil.
//  4. Penceresi olmayan (yalnız menü çubuğunda duran) bir oynatıcı
//     SCShareableContent.applications içinde görünüyor mu?
//  5. --system başka bir uygulamayı hariç tuttu ve PARENT-EXITED çalıştı.
//     Açık: görselleştiricinin KENDİ sesi (zaman çizelgesi, demo) gelmiyor mu?
//  6. Kurulu .dmg ile (geliştirme kopyası değil) izin ve güncelleme sonrası.
//  7. Core Audio Tap (SystemTap) hiçbir gerçek Mac'te ölçülmedi; GitHub
//     koşucularında AudioDeviceStart 0x10004003 ile başlamıyor. Açık: gerçek
//     Mac'te tonu duyuyor mu, izin penceresi uygulama adına mı açılıyor,
//     uygulamanın kendi ses hizmeti (Electron alt süreci) hariç kalıyor mu,
//     44.1 kHz çıkışta dönüştürme doğru mu, include'da tarayıcının ayrı ses
//     süreci hedefe sayılıyor mu. mac-check'in "--system-tap" satırı ve
//     raporun "arka uç" notları (backend=, TAP-STEP).
