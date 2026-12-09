/*
 * SoundVisualizer — CaYaDev Ses Görselleştirici
 * Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
 * https://github.com/CaYatur/SoundVisualizer
 * SPDX-License-Identifier: MIT
 */
// Mac sınaması için ton çalan küçük uygulama (scripts/mac-check.js).
//
// Yalnız sınamada kullanılır, pakete girmez. Ses yakalama yardımcısının
// uygulama başına ve tüm sistem kiplerini ölçmek için bilinen bir frekansta
// ses çıkaran, ScreenCaptureKit'in "uygulama" olarak gördüğü bir süreç
// gerekiyor: küçük bir pencere açar, sinüs çalar, süre dolunca kapanır.
//
//   SVTone <frekans Hz> <saniye>
//
// stdout: "START <epoch ms>" ses motoru başlayınca, "STOP" bitince.

import AppKit
import AVFoundation

let argv = CommandLine.arguments
let toneHz = argv.count > 1 ? (Double(argv[1]) ?? 440) : 440
let toneSeconds = argv.count > 2 ? (Double(argv[2]) ?? 6) : 6

final class ToneDelegate: NSObject, NSApplicationDelegate {
    let engine = AVAudioEngine()
    var window: NSWindow?
    var phase = 0.0

    func applicationDidFinishLaunching(_ note: Notification) {
        let w = NSWindow(contentRect: NSRect(x: 60, y: 60, width: 240, height: 40),
                         styleMask: [.titled], backing: .buffered, defer: false)
        w.title = "SoundVisualizer test \(Int(toneHz)) Hz"
        w.orderFront(nil)
        window = w

        let sr = engine.outputNode.outputFormat(forBus: 0).sampleRate
        let rate = sr > 0 ? sr : 48000
        let step = 2.0 * Double.pi * toneHz / rate
        guard let fmt = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 2) else {
            print("ENGINE-FAIL format"); fflush(stdout); exit(1)
        }
        let src = AVAudioSourceNode(format: fmt) { [unowned self] _, _, frameCount, abl -> OSStatus in
            let bufs = UnsafeMutableAudioBufferListPointer(abl)
            for f in 0..<Int(frameCount) {
                let v = Float(sin(self.phase) * 0.25)
                self.phase += step
                if self.phase > 2.0 * Double.pi { self.phase -= 2.0 * Double.pi }
                for b in bufs {
                    if let p = b.mData { p.assumingMemoryBound(to: Float.self)[f] = v }
                }
            }
            return noErr
        }
        engine.attach(src)
        engine.connect(src, to: engine.mainMixerNode, format: fmt)
        do {
            try engine.start()
        } catch {
            print("ENGINE-FAIL \(error.localizedDescription)"); fflush(stdout); exit(1)
        }
        print("START \(Int(Date().timeIntervalSince1970 * 1000))"); fflush(stdout)
        DispatchQueue.main.asyncAfter(deadline: .now() + toneSeconds) {
            self.engine.stop()
            print("STOP"); fflush(stdout)
            exit(0)
        }
    }
}

let app = NSApplication.shared
let toneDelegate = ToneDelegate()
app.delegate = toneDelegate
app.setActivationPolicy(.regular)
app.run()
