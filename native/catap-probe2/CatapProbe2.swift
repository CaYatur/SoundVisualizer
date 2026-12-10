// CATap tarif sınaması 2 (#1283): CI koşucusunda AudioDeviceStart 0x10004003
// ile düşen dinlemenin koşucu kısıtı mı yoksa tarif mi olduğunu ayırır.
// Yalnız CI'da; uygulamaya girmez.
//
// Kullanım: catap-probe2 <tarif> <saniye>
//   plain    birleşik aygıt yalnız dinlemeden (Chromium; yardımcının tarifi)
//   mainsub  birleşik aygıtın ana alt aygıtı varsayılan çıkış (AudioCap tarifi)
//   public   plain, ama dinleme ve aygıt özel (private) değil
//   autostart plain, TapAutoStart açık
// stdout: araya serpiştirilmiş float32 stereo; stderr: durum satırları.

import Foundation
import CoreAudio
import AudioToolbox

func err(_ s: String) { FileHandle.standardError.write((s + "\n").data(using: .utf8)!) }

func prop<T>(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector, _ v: inout T,
             scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> OSStatus {
    var a = AudioObjectPropertyAddress(mSelector: sel, mScope: scope, mElement: kAudioObjectPropertyElementMain)
    var size = UInt32(MemoryLayout<T>.size)
    return AudioObjectGetPropertyData(obj, &a, 0, nil, &size, &v)
}

func cfString(_ obj: AudioObjectID, _ sel: AudioObjectPropertySelector) -> String {
    var ref: Unmanaged<CFString>?
    guard prop(obj, sel, &ref) == noErr, let r = ref else { return "?" }
    return r.takeRetainedValue() as String
}

func listDevices() {
    var a = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyDevices, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    var size: UInt32 = 0
    AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &a, 0, nil, &size)
    var ids = [AudioObjectID](repeating: 0, count: Int(size) / 4)
    AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &a, 0, nil, &size, &ids)
    for id in ids {
        var rate: Float64 = 0
        _ = prop(id, kAudioDevicePropertyNominalSampleRate, &rate)
        var transport: UInt32 = 0
        _ = prop(id, kAudioDevicePropertyTransportType, &transport)
        let t = String(bytes: withUnsafeBytes(of: transport.bigEndian) { Array($0) }, encoding: .ascii) ?? "?"
        err("DEVICE id=\(id) name=\(cfString(id, kAudioObjectPropertyName)) uid=\(cfString(id, kAudioDevicePropertyDeviceUID)) rate=\(rate) transport=\(t)")
    }
}

@main
struct Probe {
    static func main() {
        let args = CommandLine.arguments
        let recipe = args.count > 1 ? args[1] : "plain"
        let seconds = args.count > 2 ? (Double(args[2]) ?? 4) : 4
        guard #available(macOS 14.2, *) else { err("UNSUPPORTED"); exit(4) }
        listDevices()
        var outDev = AudioObjectID(kAudioObjectUnknown)
        _ = prop(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice, &outDev)
        let outUID = cfString(outDev, kAudioDevicePropertyDeviceUID)
        err("RECIPE \(recipe) defaultOutput=\(outDev) uid=\(outUID)")

        let desc = CATapDescription(stereoGlobalTapButExcludeProcesses: [])
        desc.name = "SVCatapProbe2"
        desc.isPrivate = recipe != "public"
        var tap = AudioObjectID(kAudioObjectUnknown)
        var st = AudioHardwareCreateProcessTap(desc, &tap)
        err("STEP create-tap \(st)")
        guard st == noErr else { exit(1) }

        var agg: [String: Any] = [
            kAudioAggregateDeviceNameKey: "SVCatapProbe2",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceTapListKey: [[kAudioSubTapUIDKey: desc.uuid.uuidString, kAudioSubTapDriftCompensationKey: true]],
            kAudioAggregateDeviceTapAutoStartKey: recipe == "autostart",
            kAudioAggregateDeviceIsPrivateKey: recipe != "public",
        ]
        if recipe == "mainsub" {
            agg[kAudioAggregateDeviceMainSubDeviceKey] = outUID
            agg[kAudioAggregateDeviceSubDeviceListKey] = [[kAudioSubDeviceUIDKey: outUID]]
            agg[kAudioAggregateDeviceIsStackedKey] = false
        }
        var dev = AudioObjectID(kAudioObjectUnknown)
        st = AudioHardwareCreateAggregateDevice(agg as CFDictionary, &dev)
        err("STEP create-aggregate \(st)")
        guard st == noErr else { AudioHardwareDestroyProcessTap(tap); exit(1) }
        var rate: Float64 = 0
        _ = prop(dev, kAudioDevicePropertyNominalSampleRate, &rate)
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
            // mainsub: giriş listesinde yalnız dinleme var (çıkış aygıtının girişi yoksa)
            for b in abl {
                guard let p = b.mData else { continue }
                let count = Int(b.mDataByteSize) / MemoryLayout<Float>.size
                let f = p.bindMemory(to: Float.self, capacity: count)
                for i in 0..<count { local = max(local, abs(f[i])) }
                n = count / Int(max(1, b.mNumberChannels))
                out.write(Data(bytes: p, count: Int(b.mDataByteSize)))
                break
            }
            lock.lock(); callbacks += 1; frames += n; peak = max(peak, local); lock.unlock()
        }
        err("STEP create-ioproc \(st)")
        guard st == noErr, let pid = procID else { exit(1) }
        st = AudioDeviceStart(dev, pid)
        err("STEP device-start \(st) hex=\(String(UInt32(bitPattern: st), radix: 16))")
        guard st == noErr else {
            AudioDeviceDestroyIOProcID(dev, pid); AudioHardwareDestroyAggregateDevice(dev); AudioHardwareDestroyProcessTap(tap)
            exit(1)
        }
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
