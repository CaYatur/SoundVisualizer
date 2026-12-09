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
// deneme -3805 kesintisini buldu (runStream'deki yeniden başlatma). Henüz
// ölçülmeyenler en altta (DOĞRULANACAKLAR).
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
// Çıkış kodları: 0 normal, 1 hata, 2 hatalı argüman, 3 izin yok, 4 hedef yok.

import Foundation
import ScreenCaptureKit
import CoreMedia
import CoreGraphics
import CoreAudio
import AudioToolbox

let SAMPLE_RATE = 48000
let CHANNELS = 2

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
    let content: SCShareableContent
    do {
        content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
    } catch {
        err((isPermissionError(error) ? "PERMISSION-DENIED " : "LIST-FAIL ") + error.localizedDescription)
        print("[]")
        return 0
    }
    let audible = audiblePids()
    let me = getpid()
    var seen = Set<pid_t>()
    var rows: [String] = []
    for app in content.applications {
        let pid = app.processID
        if pid <= 0 || pid == me || !seen.insert(pid).inserted { continue }
        let bundle = app.bundleIdentifier
        let label = app.applicationName
        if bundle.isEmpty && label.isEmpty { continue }
        let name = bundle.isEmpty ? label : bundle
        let isAudible = audible?.contains(pid) ?? false
        rows.append("{\"pid\":\(pid),\"name\":\"\(jsonEscape(name))\",\"label\":\"\(jsonEscape(label.isEmpty ? name : label))\",\"audible\":\(isAudible ? "true" : "false")}")
    }
    print("[" + rows.joined(separator: ",") + "]")
    return 0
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

    func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
        // Görüntü yalnızca ScreenCaptureKit bir görüntü filtresi istediği için var; atılıyor
        guard type == .audio, CMSampleBufferIsValid(sampleBuffer) else { return }
        writePCM(sampleBuffer)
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

    /* Açılmakta olan akışlar: startCapture dönmeden gelen durma buraya gider,
       openOnce o akışı bırakıp yenisini açar. */
    private var opening: [ObjectIdentifier: (Error) -> Void] = [:]

    func watchOpening(_ s: SCStream, _ f: @escaping (Error) -> Void) {
        hookLock.lock(); opening[ObjectIdentifier(s)] = f; hookLock.unlock()
    }

    func openingDone(_ s: SCStream) {
        hookLock.lock(); opening.removeValue(forKey: ObjectIdentifier(s)); hookLock.unlock()
    }

    func stream(_ stream: SCStream, didStopWithError error: Error) {
        hookLock.lock()
        if let f = opening.removeValue(forKey: ObjectIdentifier(stream)) {
            hookLock.unlock()
            err("STREAM-OPEN-STOP " + error.localizedDescription + " [\((error as NSError).code)]")
            f(error)
            return
        }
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
        exitLine: "TARGET-EXITED pid=\(pid)"
    )
}

/* TÜM SİSTEM SESİ (#1283): sanal ses aygıtı olmadan, bu uygulamanın kendi
   sesi hariç. Aynı ScreenCaptureKit akışı; hedef uygulama yerine ekranın
   tamamı, uygulamamız (ana süreç ve aynı paket kimliğindeki yardımcıları)
   dışarıda. Hedef listede olmasa da çalışır: süzgeç "hariç tut" listesi.
   selfPid: uygulamanın ana süreci; o kapanınca yardımcı da çıkar. */
func captureSystem(selfPid: pid_t) async -> Int32 {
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
    let parent = selfPid > 0 ? selfPid : getppid()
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
        exitLine: "PARENT-EXITED pid=\(parent)"
    )
}

/* Ortak akış: ses tamponlarını 48 kHz stereo float32 olarak stdout'a yazar;
   watchPid kapanınca ya da akış durunca döner. */
func runStream(filter: SCContentFilter, startLine: String, watchPid: pid_t, exitLine: String) async -> Int32 {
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

    /* Ebeveyn ve hedef bekçisi AÇILIŞTAN ÖNCE de çalışıyor: akış açılırken
       takılırsa ana süreç kapandığında yardımcı geride kalıyordu (gerçek Mac,
       10.12: "uygulama kapanınca yardımcı kalmıyor" düştü). Akış açılınca
       aşağıdaki asıl bekçi devralıyor. */
    let startParent = getppid()
    let earlyWatch = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
    earlyWatch.schedule(deadline: .now() + 1, repeating: 1)
    earlyWatch.setEventHandler {
        let pp = getppid()
        if pp != startParent || pp == 1 { err("PARENT-EXITED orphaned"); exit(0) }
        if watchPid > 0 && kill(watchPid, 0) != 0 && errno == ESRCH { err(exitLine); exit(0) }
    }
    earlyWatch.resume()

    /* AÇILIRKEN KESİLEN AKIŞ (#1283). Başka bir süreç içerik listesi isterken
       açılan akış -3805 ile duruyor ve startCapture o zaman HİÇ DÖNMÜYOR
       (gerçek Mac, 10.12: 34 uygulama, mac-check'in --system satırları her
       seferinde). O akış bırakılıyor, kısa bir beklemeyle yenisi açılıyor.
       Geç dönen bir startCapture olursa o akış hemen durduruluyor; iki akış
       aynı anda yazmasın. */
    func openOnce() async throws -> SCStream {
        let s = SCStream(filter: filter, configuration: cfg, delegate: cap)
        // Görüntü çıkışı da ekleniyor: eklenmezse çerçeve her kareyi "çıkış yok" diye günlüğe yazıyor
        try s.addStreamOutput(cap, type: .screen, sampleHandlerQueue: cap.videoQueue)
        try s.addStreamOutput(cap, type: .audio, sampleHandlerQueue: cap.audioQueue)
        return try await withCheckedThrowingContinuation { (cont: CheckedContinuation<SCStream, Error>) in
            let once = OnceFlag()
            cap.watchOpening(s) { _ in
                if once.claim() { cont.resume(throwing: OpenInterrupted()) }
            }
            Task {
                do {
                    try await s.startCapture()
                    cap.openingDone(s)
                    if once.claim() { cont.resume(returning: s) } else { try? await s.stopCapture() }
                } catch {
                    cap.openingDone(s)
                    if once.claim() { cont.resume(throwing: error) }
                }
            }
        }
    }
    func openStream() async throws -> SCStream {
        var tries = 0
        while true {
            tries += 1
            do {
                return try await openOnce()
            } catch is OpenInterrupted {
                if tries >= 10 { throw OpenInterrupted() }
                err("STREAM-OPEN-INTERRUPTED try \(tries), opening a new stream")
            } catch {
                /* İzin varken gelen "reddedildi" (-3801) de bir kesintinin yüzü
                   olabiliyor: gerçek Mac'te izin verilmişken öz testin ilk açılışı
                   böyle düştü. İzin gerçekten yoksa birkaç denemeden sonra düşer. */
                guard isPermissionError(error) && CGPreflightScreenCaptureAccess() && tries < 4 else { throw error }
                err("STREAM-OPEN-DECLINED try \(tries) although permission is granted, retrying")
            }
            try? await Task.sleep(nanoseconds: UInt64(min(tries, 4)) * 150_000_000)
        }
    }
    /* Açılış yine de takılırsa (başka bir nedenle) çık: ana süreç 2 sn sonra
       yeni bir yardımcı açıyor. Denemelere yer kalsın diye 8 sn. */
    let openGuard = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
    openGuard.schedule(deadline: .now() + 8)
    openGuard.setEventHandler {
        err("STREAM-STOPPED the stream did not start in 8 s")
        exit(0)
    }
    openGuard.resume()
    do {
        current.set(try await openStream())
        openGuard.cancel()
    } catch {
        openGuard.cancel()
        if isPermissionError(error) { err("PERMISSION-DENIED " + error.localizedDescription); return 3 }
        err("START-FAIL " + error.localizedDescription)
        return 1
    }
    err(startLine)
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
        cap.onStop = finish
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
                    guardTimer.schedule(deadline: .now() + 8)
                    guardTimer.setEventHandler {
                        err("STREAM-STOPPED restart did not finish in 8 s")
                        exit(0)
                    }
                    guardTimer.resume()
                    do {
                        let s = try await openStream()
                        guardTimer.cancel()
                        current.set(s)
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
        earlyWatch.cancel() // asıl bekçi devralıyor
        let watch = DispatchSource.makeTimerSource(queue: DispatchQueue.global())
        watch.schedule(deadline: .now() + 1, repeating: 1)
        watch.setEventHandler {
            let pp = getppid()
            if pp != startParent || pp == 1 { finish("PARENT-EXITED orphaned") }
            if watchPid > 0 && kill(watchPid, 0) != 0 && errno == ESRCH { finish(exitLine) }
        }
        watch.resume()
        cap.watch = watch // kapanana dek saat yaşasın
        // İşleyiciler hazır: bu ana dek gelen durma bildirimleri şimdi işlenir
        cap.hooksReady()
    }
    err(reason)
    if let s = current.get() { try? await s.stopCapture() }
    return reason.hasPrefix("PERMISSION-DENIED") ? 3 : 0
}

/* Açılırken kesilen akış: openStream yenisini açar. */
struct OpenInterrupted: Error {}

/* Bir devamın (continuation) yalnız bir kez sürdürülmesi için. */
final class OnceFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var used = false
    func claim() -> Bool {
        lock.lock(); defer { lock.unlock() }
        if used { return false }
        used = true
        return true
    }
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
        } else if args.count > 1 && args[1] == "--system" {
            // Tüm sistem sesi, bu uygulama hariç (#1283); isteğe bağlı ana süreç kimliği
            let selfPid = args.count > 2 ? (pid_t(args[2]) ?? 0) : 0
            code = await captureSystem(selfPid: selfPid)
        } else {
            err("BAD-ARGS kullanim: --list | --check | --request | --capture <pid> [include|exclude] | --system [pid]")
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
