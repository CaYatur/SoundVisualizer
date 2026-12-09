// CATap sınaması (#1283): Core Audio süreç dinlemesiyle (macOS 14.2+) tüm
// sistem sesi. Yalnız CI'da yöntemi doğrulamak için; uygulamaya girmez.
// Tarif Chromium'un media/audio/mac/catap_audio_input_stream.mm dosyasındaki
// sırayla aynı: CATapDescription(initStereoGlobalTapButExcludeProcesses:),
// özel (private) dinleme, yalnız dinlemeden oluşan özel birleşik aygıt
// (TapAutoStart hayır, kayma düzeltmesi açık), IOProc, AudioDeviceStart.
//
// Kullanım: catap-probe <saniye> [hariç-pid ...]
// stdout'a 48 kHz değilse bile aygıtın hızında araya serpiştirilmiş float32
// stereo yazar; stderr'e durum satırları (RATE, FORMAT, CALLBACKS, PEAK).

import Foundation
import CoreAudio
import AudioToolbox

func err(_ s: String) { FileHandle.standardError.write((s + "\n").data(using: .utf8)!) }

func processObjects(for pids: Set<pid_t>) -> [AudioObjectID] {
    var addr = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyProcessObjectList,
                                          mScope: kAudioObjectPropertyScopeGlobal,
                                          mElement: kAudioObjectPropertyElementMain)
    var size: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &addr, 0, nil, &size) == noErr else { return [] }
    var ids = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
    guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &addr, 0, nil, &size, &ids) == noErr else { return [] }
    var out: [AudioObjectID] = []
    for id in ids {
        var pa = AudioObjectPropertyAddress(mSelector: kAudioProcessPropertyPID,
                                            mScope: kAudioObjectPropertyScopeGlobal,
                                            mElement: kAudioObjectPropertyElementMain)
        var pid: pid_t = -1
        var ps = UInt32(MemoryLayout<pid_t>.size)
        if AudioObjectGetPropertyData(id, &pa, 0, nil, &ps, &pid) == noErr, pids.contains(pid) { out.append(id) }
    }
    return out
}

@main
struct Probe {
    static func main() {
        let args = CommandLine.arguments
        let seconds = args.count > 1 ? (Double(args[1]) ?? 4) : 4
        let excludePids = Set(args.dropFirst(2).compactMap { pid_t($0) })
        guard #available(macOS 14.2, *) else { err("UNSUPPORTED macOS < 14.2"); exit(4) }

        let exclude = processObjects(for: excludePids)
        err("EXCLUDE pids=\(excludePids.sorted()) objects=\(exclude)")
        let desc = CATapDescription(stereoGlobalTapButExcludeProcesses: exclude)
        desc.name = "SVCatapProbe"
        desc.isPrivate = true
        err("TAP-DESC exclusive=\(desc.isExclusive) mixdown=\(desc.isMixdown) mono=\(desc.isMono)")

        var tap = AudioObjectID(kAudioObjectUnknown)
        var st = AudioHardwareCreateProcessTap(desc, &tap)
        guard st == noErr else { err("TAP-FAIL \(st)"); exit(1) }

        let tapUID = desc.uuid.uuidString
        let agg: [String: Any] = [
            kAudioAggregateDeviceNameKey: "SVCatapProbeAggregate",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceTapListKey: [[kAudioSubTapUIDKey: tapUID, kAudioSubTapDriftCompensationKey: true]],
            kAudioAggregateDeviceTapAutoStartKey: false,
            kAudioAggregateDeviceIsPrivateKey: true,
        ]
        var dev = AudioObjectID(kAudioObjectUnknown)
        st = AudioHardwareCreateAggregateDevice(agg as CFDictionary, &dev)
        guard st == noErr else { err("AGG-FAIL \(st)"); AudioHardwareDestroyProcessTap(tap); exit(1) }

        // Biçim: dinlemenin kendi biçimi ve birleşik aygıtın hızı (ikisi farklı olabilir)
        var fa = AudioObjectPropertyAddress(mSelector: kAudioTapPropertyFormat, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
        var asbd = AudioStreamBasicDescription()
        var fs = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
        let fst = AudioObjectGetPropertyData(tap, &fa, 0, nil, &fs, &asbd)
        err("FORMAT st=\(fst) rate=\(asbd.mSampleRate) ch=\(asbd.mChannelsPerFrame) bits=\(asbd.mBitsPerChannel) flags=\(asbd.mFormatFlags) nonInterleaved=\((asbd.mFormatFlags & kAudioFormatFlagIsNonInterleaved) != 0)")
        var ra = AudioObjectPropertyAddress(mSelector: kAudioDevicePropertyNominalSampleRate, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
        var rate: Float64 = 0
        var rs = UInt32(MemoryLayout<Float64>.size)
        AudioObjectGetPropertyData(dev, &ra, 0, nil, &rs, &rate)
        err("RATE aggregate=\(rate)")

        let lock = NSLock()
        var callbacks = 0
        var frames = 0
        var peak: Float = 0
        let out = FileHandle.standardOutput
        var procID: AudioDeviceIOProcID?
        st = AudioDeviceCreateIOProcIDWithBlock(&procID, dev, nil) { _, input, _, _, _ in
            let abl = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input))
            var local: Float = 0
            var n = 0
            for b in abl {
                guard let p = b.mData else { continue }
                let count = Int(b.mDataByteSize) / MemoryLayout<Float>.size
                let f = p.bindMemory(to: Float.self, capacity: count)
                for i in 0..<count { local = max(local, abs(f[i])) }
                n = count / Int(max(1, b.mNumberChannels))
                out.write(Data(bytes: p, count: Int(b.mDataByteSize)))
            }
            lock.lock(); callbacks += 1; frames += n; peak = max(peak, local); lock.unlock()
        }
        guard st == noErr, let pid = procID else { err("IOPROC-FAIL \(st)"); exit(1) }
        st = AudioDeviceStart(dev, pid)
        guard st == noErr else { err("START-FAIL \(st)"); exit(1) }
        err("STARTED")
        let t0 = Date()
        while Date().timeIntervalSince(t0) < seconds {
            Thread.sleep(forTimeInterval: 1)
            lock.lock(); err("CALLBACKS \(callbacks) frames=\(frames) peak=\(peak)"); peak = 0; lock.unlock()
        }
        AudioDeviceStop(dev, pid)
        AudioDeviceDestroyIOProcID(dev, pid)
        AudioHardwareDestroyAggregateDevice(dev)
        AudioHardwareDestroyProcessTap(tap)
        err("DONE")
    }
}
