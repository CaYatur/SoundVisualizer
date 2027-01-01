# CaYaDev SoundVisualizer — Roadmap

This document records, honestly, what has actually shipped and what is planned.
A row is only marked done when the feature works in the application and is
covered by a test or by the GPU self-test.

**Current release: v4.0.2** (2027-01-01) · **Next: the music video studio**

**Where things stand (13 November 2026):** v4.0.0 is released. Every change since v3.1.7 is listed in
[What changed since v3.1.7](#what-changed-since-v317), the status table has a v4.0.0 column, and
the README's "Use cases" and "New in v4" sum it up for users.

**v4.0.2:** released. It adds visuals, MilkDrop 3 parity, a shared beat clock, safer output and more on the phone;
[v4.0.2](#v402--new-visuals-a-shared-beat-clock-safer-output-and-more-on-the-phone--shipped) below has the details.

**v4.0.1 (11 December 2026):** released. Everything merged after v4.0.0 is in it;
[v4.0.1](#v401--audio-setup-timeline-editing-phone-link-and-the-web-version--shipped)
below sums it up by area, the status table's v4.0.1 column shows what it changes, and
[CHANGELOG.md](CHANGELOG.md) lists every pull request.

v3.1.6 carried three planned releases at once. The broadcast layout editor (first planned as v3.1.7)
and redundancy, failover and frame sync (first planned as v3.2.0) were built ahead of time, and the
owner shipped them with video export rather than hold them back.

A review on 2 and 3 November changed what comes next. Measurements showed that most of the slowness
comes from how the application is built, not from Electron. So v3.1.7 held fixes and performance
work, and v4.0.0 rebuilds the core and the interface (see their sections below). The music video
studio moves after v4.0.0, because it would otherwise be built twice. NDI, which waits for a licence
decision, moves after that.

| Release | Theme | Released | State |
|---|---|:--:|:--:|
| v1.3.1 | Modes, backgrounds, recording | 2026-08-07 | Shipped |
| v2.0.0 | Shader editor, MIDI, OSC, OBS source, offline render | 2026-08-30 | Shipped |
| v2.1.0 | Layers, post-FX, 3D geometry, Art-Net, Auto VJ | 2026-09-02 | Shipped |
| v3.0.0 | Modulation, deep analysis, MilkDrop language, mapping, transitions | 2026-09-02 | Shipped |
| v3.1.0 | Timeline, Clip Deck, accidental-close protection, Electron 43 | 2026-09-03 | Shipped |
| v3.1.1 | Cross-platform builds, OpenRGB, Spout and Syphon | 2026-09-04 | Shipped |
| v3.1.2 | MilkDrop shader engine, Now Playing overlay, transparent visualizer | 2026-09-05 | Shipped |
| v3.1.3 | Per-application audio capture, aspect correction, Auto VJ rebuild | 2026-09-08 | Shipped |
| v3.1.4 | Streaming overlay and transparency fixes, MilkDrop fidelity | 2026-09-15 | Shipped |
| v3.1.5 | MilkDrop library and editor, MCP, OSC in and out, updates | 2026-10-13 | Shipped |
| v3.1.6 | Video export, music video tools, broadcast layout editor, redundancy, CaYaDev presets | 2026-10-29 | Shipped |
| v3.1.7 | Fixes and performance: half the memory, background shader compiles, low-power mode, a preset per MilkDrop layer, GPU export on Linux | 2026-11-03 | Shipped |
| v4.0.0 | New core and interface: every scene a layer list, a rebuilt panel, a Live page with a T-bar, MilkDrop layers that run on their own, timeline cues and timecode, sACN and WLED, MQTT, an HTTP API and a Companion module, full backup | 2026-11-13 | Shipped |
| v4.0.1 | Guided sound repair, native macOS and Linux system audio, timeline audio lanes and video clip editing, shapes and your own fonts, Preview mode, the phone link and Android app, the web version | 2026-12-11 | Shipped |
| **v4.0.2** | **111 visualizers and 65 backgrounds, MilkDrop 3 parity, a shared beat clock with Ableton Link, Flash Safety, the virtual camera, scene groups, packs and a setlist, Android TV and live recording, and the Windows start fix** | **2027-01-01** | **Current** |
| After v4.0.0 | Music video studio: video project, guided setup, music structure, lyrics, 3D and particles | — | Planned |
| Later | NDI output (first planned as v3.1.8, then v3.1.7) | — | Waiting for a licence decision |

---

## Status table

Each column is a released version. Rows added for v4 show ❌ in the earlier columns; [What changed since
v3.1.7](#what-changed-since-v317) has the full list for v4.0.0. Notes marked "v4.0.1" describe what
changed after v4.0.0; rows added in v4.0.1 show ❌ up to v4.0.0. "v4.0.2" does the same for what came after
v4.0.1.

| Feature | v1.3.1 | v2.0.0 | v2.1.0 | v3.0.0 | v3.1.0 | v3.1.1 | v3.1.2 | v3.1.3 | v3.1.4 | v3.1.5 | v3.1.6 | v3.1.7 | v4.0.0 | v4.0.1 | **v4.0.2** | Note |
| --- | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | :--: | --- |
| Multi-monitor | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | A separate window on every selected display. v3.1.5: the chosen displays are found again after Windows renumbers them. v3.1.6: the windows advance on the same vsync, within 0.1 ms of each other on two displays v4.0.2: a scene pinned to one display, and a resolution and frame rate limit for each |
| System audio | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | WASAPI loopback on Windows, CoreAudio on macOS, PulseAudio/PipeWire monitor on Linux. v4.0.1: macOS records the whole system mix with its own ScreenCaptureKit helper, BlackHole only as a fallback; Linux follows the default output, checked on Ubuntu 24.04 in a virtual machine; Fix Sound Problems names what is wrong on all three |
| Multi-source mixing | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Mixed before the FFT |
| Per-application audio | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | Shipped in v3.1.3 on Windows: WASAPI process loopback, include or exclude, several applications at once, targets stored by name and re-attached. v3.1.6 adds Linux (`pactl`/`parec`, measured in WSLg) and macOS (ScreenCaptureKit; v4.0.1: run on a real Mac, include and exclude isolate audio), and a live level meter per application |
| Layer compositing | ❌ | ❌ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Unlimited layers, 17 blend modes, groups, solo/mute/lock. v4: every scene, template and saved look is a layer list v4.0.2: a layer can warp another by its brightness |
| Layer masks | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Alpha from another layer, plus shape and gradient masks |
| Post-FX | ❌ | ❌ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | 40 GPU effects, orderable, audio-bindable, per-layer chains. v4.0.0: 44 effects, with Flash, Strobe, Tonemap (ACES / AgX) and 3D LUT (.cube). v4.0.1: 46, adding Audio Accent (hits on raw-band jumps, does not hold black) and Instant Black (follows the hit, opens when it ends); layer effects can be bound to audio. v4.0.2: 47, and Trails accumulates |
| Visualizer modes | 14 | 31 | 32 | **48** | **48** | **48** | **50** | **50** | **50** | **60** | **60** | **60** | **71** | **77** | **111** | Includes 14 generative modes, nowplaying and geometry. v4.0.1 adds six: Drawn Path, Logo Orb, Light Strips, Neon Tunnel, Spike Crown and Lit Blobs. Ten added in v3.1.5 (#638), among them Stereo Trails, which launches each band from its place in the stereo image. v4.0.0 adds 11, among them Reaction-Diffusion v4.0.2 adds 34 |
| Spectrum metering | ❌ | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Four frequency scales, dB amplitude, attack/release ballistics, spread and smoothing |
| Broadcast layouts | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Bar placement, logo beside the bars, track and artist text. v3.1.5: music video cards with the cover beside the text, from one layer. v3.1.6: a layout editor with snapping and the SMPTE/EBU safe areas at 16:9, 9:16 and 1:1, layout files, text styles, logo swapping and reveal animations; live and exported frames are compared pixel by pixel in 23 cases |
| Backgrounds | 10 | 19 | 19 | **31** | **31** | **31** | **31** | **31** | **31** | **43** | **43** | **43** | **51** | **51** | **65** | All share the palette and template system. v4.0.0 adds 8, five of them calm grounds for text and a logo. v4.0.2 adds 14 |
| Colour presets | 10 | 10 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | 58 | Seven groups; apply to Studio and the 3D engine too |
| Formulas | ❌ | ❌ | 35 | **98** | **98** | **98** | **98** | **98** | **98** | **98** | **98** | **98** | **98** | **98** | **98** | 30 plane curves, 12 space curves, 29 surfaces, 27 attractors |
| 3D solids | ❌ | ❌ | ❌ | **13** | **13** | **13** | **13** | **13** | **13** | **13** | **13** | **13** | **13** | **13** | **13** | Platonic solids, geodesic spheres, L-systems, IFS clouds |
| True 3D | ❌ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | Own matrix maths; no third-party 3D library. v4.0.2: OBJ models, materials, reflections, fog, depth of field and up to 64 copies |
| Modulation engine | ❌ | ❌ | ❌ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | LFOs, envelopes, S&H, random → any config path. v3.1.6: four custom frequency bands as sources, each with its own Hz range and dB window. v4: two step sequencers, and tempo from Ableton Link or a MIDI clock v4.0.2: camera motion and hit counters |
| Deep audio analysis | ❌ | ❌ | ◐ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Constant-Q chroma, key, chords, HPSS, YIN pitch, loudness. v3.1.6: written to JSON, CSV and MIDI, next to an export or on its own. v4: a LUFS meter (BS.1770), also a modulation source |
| Scene transitions | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | 18 transitions, switchable off. v4.0.2: one slider blends two saved scenes |
| Projection mapping | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | Corner pin, mesh warp, soft edge, per-output masks. v4.0.2: named venue layouts, mapping in the export, display rotation and bezel gaps (not tried on a real wall) |
| Aspect correction | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.3. Corrects panels whose pixels are not square: the scene is drawn on a canvas matching the display's real shape and squeezed into the framebuffer, so nothing is cropped and every layer is corrected together. Calibrated by eye. Works on all three platforms |
| MilkDrop | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | Baseline in v3.1.2 (#559); fidelity work in v3.1.4 (#560): 16,346 of 16,346 shader stages compile and ~98% of presets render a live image. v3.1.5: a library with ZIP import, a live editor, a generator and show control. v3.1.6: CaYaDev presets under CC BY 4.0. v4.0.2 (#1342): MilkDrop 3 blend patterns, wave modes 8–17, `get_fft`, embedded sprites |
| Live shader editor | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | GLSL, live preview, error line, custom sliders. v4: multi-pass shaders with buffers A–D, ISF `PASSES` imported as passes. v4.0.2: sliders from uniforms, snippets, watched files and a vertex stage |
| Built-in shaders | ❌ | 5 | 5 | **42** | **42** | **42** | **42** | **42** | **42** | **42** | **42** | **42** | **43** | **44** | **44** | All compile on the GPU in the self-test |
| Shadertoy / ISF import | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Local converters; no service is contacted |
| Scene templates | ❌ | ❌ | ❌ | **72** | **72** | **72** | **72** | **72** | **72** | **81** | **83** | **83** | **83** | **83** | **83** | Ten groups, each verified not to damage a working setup. v3.1.5 adds the Music Video cards and the Music Backdrop group. v3.1.6 adds Title Card and End Card |
| Text and lyrics | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | Audio-reactive typography, LRC/SRT import, timing editor. v3.1.5: a lyrics library that follows the playing track. v4: a karaoke fill by the word, held syllables, timing tools and an optional lookup that sends nothing until you add a provider. v4.0.1: imported TTF, OTF, WOFF and WOFF2 fonts and the computer's installed fonts, also on the OBS page and in the show package |
| MIDI | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | Learn; CC/note → any setting or action. v4: controller maps with LED feedback, MIDI clock in and out. v4.0.2: the clock gives the place in the bar |
| OSC | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Hand-written OSC 1.0 parser. v3.1.5 adds input on a fixed address tree with OSCQuery and mDNS, and output of levels, hits, tempo and show state |
| Art-Net / DMX | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ArtDMX output; packet layout tested byte by byte. v4: input from a lighting desk, a matrix mode with serpentine wiring, and sACN and WLED next to it. v4.0.2: light profiles with RGBW, amber, UV, dimmer and strobe |
| BPM / tempo | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | Period histogram; tested to ±0.5 BPM. v4.0.2: one beat clock for the whole app, from detection, tap, MIDI clock, Ableton Link (listen or join) or a DJ network (experimental); Find Tempo on a song |
| Auto VJ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Rebuilt in v3.1.3: pick exactly which scenes, visualizers or presets cycle, all 46 visualizer modes, per-layer variety, and a status line saying what changed and why nothing can. v3.1.5 adds backgrounds and a custom mix of kinds |
| Recording | ◐ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | One-key capture, GIF export, 4× PNG snapshot |
| Video / webcam input | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | Also readable as `sv_media` inside shaders. v3.1.6: Ken Burns drift and beat pulse, and video backgrounds now reach the export. v4: speed, in and out points, a beat-locked loop and live scrub; a screen or window as a source; a colour key; v4.0.2: numbered image sequences |
| OBS integration | ❌ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ◐ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Browser source — no plugin, real transparency. v3.1.3's overlay crashed on load and showed an empty page (#563); the self-test now opens it from the stream server on every run |
| Offline render | ◐ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Frame-exact and deterministic — the regression net. v3.1.6: twelve formats including alpha, 10-bit and PNG/EXR sequences, about 3× faster, profiles, a queue, chapters, and BT.709 colours that match the screen |
| Windows Dynamic Lighting | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Unusual in this class. Windows only — elsewhere the card explains why and OpenRGB takes over |
| Mobile remote | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | Scenes, templates, Studio presets. v4: rebuilt in the panel's design, five pages, on the fixed control tree, protocol documented in `docs/REMOTE-PROTOCOL.md`. v4.0.1: see "Phone link and Android app". v4.0.2: macros, clip deck, setlist, tap tempo and an editable layout |
| Automated tests | ❌ | ◐ | ✅ | ✅✅ | ✅✅ | ✅✅ | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **✅✅** | **5734** unit tests at v4.0.2 (5206 at v4.0.1, 4549 at v4.0.0) + a GPU self-test over every engine (3785 at v3.1.7, 3666 at v3.1.6, 2999 at v3.1.5, 1597 at v3.1.4, 1128 at v3.1.3, 971 at v3.1.2, 808 at v3.1.1, 703 at v3.1.0) |
| Timeline | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | Shipped in v3.1.0. v3.1.5 (#636): a DAW-style editor with undo, split, loop brace, fades and tempo changes. v3.1.6: YouTube chapters from markers. v4: several timelines, cue markers with GO, MTC chase. v4.0.1: audio lanes, video clip sound and editing, export from the timeline's audio. v4.0.2: Find Tempo, scenes prepared ahead, trimming fixes |
| Clip deck | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | Shipped in v3.1.0: sparse grid, beat-quantised launch, follow actions, performance view. v3.1.5 (#637): several decks, trigger/toggle/gate launch modes, keyboard play, drag and drop, video, image and shader slots on a chosen layer, and action slots. v4.0.2: pictures on slots, slots fired from the timeline |
| Accidental-close protection | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.0. Recovery and an Esc lock, both off by default |
| Windows build | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | NSIS installer and a portable build. v3.1.6 fixes two crashes of the packaged app: a native message box ended it, and starting the portable exe a second time deleted the running copy's files. v4.0.2: opens where the install folder kept sandboxed processes out (#1335), with a startup launcher and report |
| macOS build | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | Shipped in v3.1.1. `.dmg` and `.zip`, Apple Silicon, built on a macOS runner. Unsigned. Needs macOS 13 Ventura or later since v3.1.6 (Electron 44). v4.0.1: native system audio, checked from source on one real Mac (M2 Pro, macOS 27.2.1), and a 4.0.1 `.dmg` was installed and ran there. v4.0.2 was not run on a Mac |
| Linux build | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | Shipped in v3.1.1. AppImage and `.deb`, x64, built on a Linux runner. The audio engine loads; never launched on a real desktop. v4.0.1: the `.deb` installed and ran on Ubuntu 24.04 in a virtual machine (no GPU there, so no WebGL) |
| Runs without a Node install | ✅ | ✅ | ✅ | ✅ | ✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | ✅✅ | Windows never needed one: every build since v1.3.1 carried its own 93 MB `node.exe`. v3.1.1 drops that payload and covers all three platforms — the helper runs on the app’s own binary (`ELECTRON_RUN_AS_NODE`) |
| OpenRGB | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | Shipped in v3.1.1. All three platforms, per-LED, sharing one renderer with Dynamic Lighting. Tested against a protocol-level server, not real devices |
| Spout / Syphon | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | Shipped in v3.1.1. GPU handoff, measured end to end on Windows at 30 fps with none dropped. Syphon shares the code path but has never run on a Mac. Absent on Linux. v3.1.6 adds input: another application's sender becomes a layer. Spout input was measured on Windows; Syphon input has never received a picture on a Mac. v4.0.2: a source per display |
| Now Playing / SMTC | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.2. Windows SMTC session reader via persistent PowerShell loop, anchor interpolation, 7 animations, OG & Modern styles. v3.1.5: a layer kind of its own, cover fit modes and music video cards |
| Transparent window | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.2 but first worked in v3.1.4: the page painted an inline background colour over the transparent window, and every post-FX pass wrote opaque alpha. The page now stays clear, alpha survives post-FX and projection mapping, and a background effect keys out its dark areas below a threshold |
| MCP for AI agents | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.5: 96 tools on `127.0.0.1` with a bearer token, five permission modes from Read to Everything, off by default. v3.1.6: 97 tools; v4: 106 (timeline editing, layer duplicate, lyrics library). v4.0.2: 108 |
| In-app updates | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.5: checks GitHub Releases and notifies by default; the Windows installer and the AppImage install in place only when the size and SHA-256 match. Off sends no request |
| Web page layer | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.6 (#866): any web page as a layer, in its own sandboxed session that cannot reach the app, files, camera, microphone or the local network unless that address was typed; placed and resized in the layout editor |
| Interface themes | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | **8** | **8** | **8** | **8** | **8** | Shipped in v3.1.6 (#770): CaYaDev, Dark, Light, Device default, High Contrast, Midnight, Sepia and Neon, contrast tested in every theme; Interface Size 90–150% and Reduce Motion |
| Redundancy and failover | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.6 (#540, #816): a hot-standby backup takes over automatically or on command, about 0.35–0.45 s after the primary exits in a two-instance test, with show comparison and a show package, output authority, a pre-show check and `npm run failover`. The owner ran it on two computers; no measured figures from two machines yet. v4: every video and MilkDrop texture go in the show package |
| Network audio bridge | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | Shipped in v3.1.6 (#813): one machine's capture goes to the others with pairing and signed discovery, inside the app or as `--bridge`. See [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md) |
| Electron | 33 | 33 | 33 | 33 | **43** | **43** | **43** | **43** | **43** | **43** | **44** | **44** | **44** | **44** | **44** | 33.4.11 reached end of life in April 2025. v3.1.6: 44.9.0. v4: 44.11.1. v4.0.2: 44.13.3 |
| Low-power mode | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ | Always or only on battery: 30 fps, effects off, lower MilkDrop and background resolution. Exports and the OBS source do not change |
| Live page with a T-bar | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | Cued and Live monitors, TAKE, a hand-mixed T-bar that holds a blend and undoes by pulling back, `show/tbar` for OSC and Companion (#1003) |
| Adaptive resolution | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | The output steps its resolution down and back up to keep the display rate: 56.4 → 72.4 fps on an eight-layer scene at 2560×1600. Never applied to export or the OBS source (#997, #1000, #1020) |
| Colour key and screen source | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | Green screen with spill suppression and edge feather; a screen or window as a media source, relayed to the OBS overlay. Checked on Windows; macOS not run (#1022, #1024, #1031) |
| Tonemap and 3D LUT | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ACES, AgX or Reinhard with exposure; `.cube` files resampled to at most 33³ and saved with the scene (#985) |
| LUFS meter | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ITU-R BS.1770 / EBU R128, checked against the EBU Tech 3341 answers; a monitoring meter, not a certified one (#983) |
| Step sequencers | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | Two, with 4, 8 or 16 steps on a note division and glide; frame-exact in export (#982) |
| Cue markers and GO | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | A held marker stops every window at the same time, GO runs on to the next; exports ignore holds (#988) |
| MIDI Time Code chase | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | 24, 25, 29.97 drop-frame and 30 fps with an offset. Decoded from synthetic messages; no MTC source has driven it (#987) |
| Art-Net input | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | DMX channels of one universe to any slider or action, `127.0.0.1` by default; real ArtDmx packets received on localhost in the tests (#987) |
| sACN output | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | E1.31 to the multicast address or one host, the same fixtures and colours as Art-Net; packets tested byte by byte and sent to a loopback listener (#984) |
| WLED (DDP and Audio Sync) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | Pixels over DDP with mDNS discovery, and WLED Audio Sync v2. Tested against a fake WLED server and loopback listeners, never a real controller (#984). v4.0.1: LED count, columns and rows are plain numbers up to the DDP offset limit, and the Matrix source can show the live picture (#1065) |
| MIDI controller maps | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | APC40 mkII, Launchpad Mini MK3 / X / Pro MK3, nanoKONTROL2 and Push 2, with LED feedback. Written from the vendors' protocol documents and tested with fake devices, not on the hardware (#986) |
| MQTT / Home Assistant | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | State, discovery and opt-in commands over MQTT 3.1.1 with TLS. Tested against a fake broker, not a running Home Assistant (#991) |
| HTTP API (OpenAPI) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | On the MCP server, off by default, the same token and permission mode; the tests start a real loopback server (#989) |
| Companion module | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | ◐ | In `integrations/companion/`, outside the app. Every action is checked against the app's OSC tree and the module runs against a fake Companion base, not inside Companion (#989) |
| Full backup and restore | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | One `.svbackup` with the settings, scenes, presets, libraries, textures and videos; restored into a second profile in the app with the original folders removed (#1039) |
| Session recovery | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | Rotating settings snapshots; after a crash a damaged settings file is restored from the newest healthy one (#939, #942). v4.0.2: the last 12 sessions can be brought back |
| Guided sound repair | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | v4.0.1 (#1294): Fix Sound Problems checks the device, the system-audio source, silence, restarts, permissions and tools on Windows, macOS and Linux, offers fixes in order and can undo a source change; `sv_repair_audio` for automation |
| Shape layer | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | v4.0.1 (#1246, #1253, #1265): rectangles, circles, lines, arrows, polygons and stars with fills, strokes, shadows and audio reaction; multi-select, align, groups and a rotate handle in the Layout Editor |
| Preview mode | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | v4.0.1 (#1188 onward): edits go to a draft while the outputs keep the program; Take with a cut, crossfade or the scene's transition, freeze, mute and blackout on the program. Off by default |
| Phone link and Android app | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | ◐ | v4.0.1 (#1122 to #1159; #1054): pairing approved on the computer, an encrypted session, per-phone access. v4.0.2: Android TV, a TV or projector output, live recording, MIDI, screensaver and wallpaper, Share, touch, quality by temperature. Tried on one phone (Redmi Note 9 Pro) and on emulators; no real TV |
| Web version | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | v4.0.1 (#1306, #1308): the same panel and engine in the browser at app.cayadev.com/soundvisualizer; features a browser cannot do are hidden |
| First-run welcome | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | v4.0.1 (#1307, #1311): asks where the sound comes from, a short tour of real controls and an optional phone step; existing installs see nothing |
| Beat clock sessions (Link, DJ network) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | v4.0.2 (#1390, #1394, #1397): an independent Ableton Link implementation that listens or joins, tested against one other program; a listen-only DJ network source, checked with one public recording and never with real equipment |
| Flash Safety | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1391): measures the final picture of every live output and dims areas that flash more than three times a second (WCAG 2.3.1). On for new installs, off for existing ones. Not a medical guarantee |
| Virtual camera | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | v4.0.2 (#1359, #1387), Windows only: a DirectShow camera without administrator rights, with mirroring. Works in Discord and in Chromium and FFmpeg receivers; apps that list only the newer Windows camera type may not show it |
| Send to an audio cable | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ | v4.0.2 (#1384, #1385), Windows only: the visualizer's audio into an installed virtual cable. The app ships no driver. Confirmed with one brand of cable |
| Scene groups and scene packs | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1360, #1372, #1388, #1389): named groups shared by the shelf, Live page, timeline, library and phones; chosen scenes exported with the files they use (`.svscenes`) |
| Setlist | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1371): ordered cues with names and notes, stepped by a key, a MIDI pedal, OSC or the phone link |
| Club mode | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1395): blackout when the music stops, back with the first sound; can follow breakdown, build-up and drop. Off by default |
| Keyboard shortcut editor | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1356): every shortcut can be changed or removed |
| Performance measurement | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | v4.0.2 (#1371): CPU and GPU time of every layer and effect with a frame budget graph |
Legend: ✅ present · ✅✅ best-in-class · ◐ partial · ❌ absent

### Not shipped yet

Kept separate from the table above on purpose: that one records what has
actually been released; this one records intent. Nothing here is in a user’s
hands yet. A row moves up only once it is built, tested and released.

| Feature | Target | State today |
|---|:--:|---|
| Video project view and video wizard | After v4.0.0 | Planned (music video studio, phase 1), with mix videos from a track list |
| Song sections and an edit that follows them | After v4.0.0 | Planned (phase 2): intro, verse, chorus, bridge and drop from the audio, as modulation sources and markers |
| Kinetic lyric styles, podcast and audiogram templates | After v4.0.0 | Planned (phase 3) |
| glTF models, a particle editor and 3D text | After v4.0.0 | Planned (phase 4) |
| LTC/MTC timecode and a browser demo | After v4.0.0 | Planned (phase 5) |
| Phone remote for the web version | After v4.0.2 | Planned: scan a QR code in the browser version and control it from the phone, with nothing to install. A direct encrypted link between the two (WebRTC) and a small pairing service; first on the same network, without a relay server |
| NDI | Later | Was v3.1.8, then v3.1.7; now after the music video studio. Deferred for licence reasons, not difficulty — see "Not done, and why" |
| Hardware genlock | — | Not planned: sync cards have no interface in Chromium, and there is no sync hardware here to verify against. v3.1.6 ships software frame sync instead |

### Shipped, but never run on real hardware

Some things pass their tests and are in users’ hands, but this machine
cannot verify them. They belong in the table above rather than in "not
shipped" — but calling them proven would be a lie.

| What | Verified | Not verified |
|---|---|---|
| macOS build | Builds on a macOS runner; arm64 Mach-O binaries confirmed inside the `.dmg`, and `NSMicrophoneUsageDescription` is present. v4.0.1: run from source on a real Mac (M2 Pro, macOS 27.2.1): the app opens and hears the system mix through ScreenCaptureKit | v4.0.2 was not run on a Mac. Gatekeeper behaviour, the BlackHole fallback and CoreAudio device enumeration are unobserved |
| Linux build | Builds on a Linux runner; `audify` loads there in CI, and the `.deb` declares `libpulse0`. v4.0.1: the `.deb` installed and ran on Ubuntu 24.04 (PipeWire 1.0.5) in VirtualBox: the panel opens, the Default source hears the system output and follows a change of output | Never run on a physical Linux machine. The virtual machine used null sinks, so a real sound card under PipeWire (and how its microphone appears next to the outputs) is untested |
| OpenRGB | Protocol encoded and decoded against a server implementing the wire format, 38 tests | Never driven a physical LED. Vendor quirks and per-device direct-mode support are unknown |
| Syphon | Shares the whole code path with Spout, which was measured end to end on Windows. The macOS handle conversion is unit-tested | Never run on a Mac. The IOSurface path has never touched a real GPU |
| Per-app audio capture on Linux | Implemented with `pactl`/`parec` and measured in WSLg (PulseAudio 17): include, exclude, exclude while the target is silent, and reattach by name after a restart. `pactl` parsing runs against real output as fixtures | Not run on a Linux desktop or under PipeWire's pipewire-pulse. The full Electron app was not run in WSL; the capture module was |
| Syphon input | Shares the receiver code with the Spout input, which was measured on Windows: it finds a sender again after a restart or a crash, and every output gets the picture. On CI's macOS runner the module loads, lists Syphon servers, and a receiver for a missing server is treated as waiting | Never received a picture from a real Syphon sender on a Mac. A send-and-receive test inside one process got no frame on the runner and is skipped |
| Redundancy across two computers | `npm run failover` runs five scenarios with two instances on one Windows machine. The owner ran the v3.1.6 release build on two computers, and it worked | No measured takeover time, clock offset or phase error with live audio between two physical machines, and no run between Windows and macOS |
| Quick Sync and VA-API on Linux | Argument paths run in WSL with the real app and FFmpeg 6.1, through a wrapper that records them. The system ffmpeg route ran for real with NVENC. FFmpeg's own help confirms the options | Never encoded on an Intel or VA-API GPU: WSL has no `/dev/dri`. A reporter on Tiger Lake offered to test (#904) |
| Web page layers on Linux | Frames go as bitmaps at the layer's frame rate there, not as GPU textures. Checked on Windows by forcing that path, and in a virtual Linux display | Not run on a Linux desktop |
| Per-app audio capture on macOS | A ScreenCaptureKit helper (`native/app-audio-helper-mac`) compiles with `--strict` on CI's macOS runner, is signed ad hoc, starts, and rejects bad arguments with exit 2. v4.0.1, on a real Mac (M2 Pro, macOS 27.2.1): include and exclude isolate audio (the excluded tone 71–82 dB down), buffers are float32 stereo and keep coming in silence, and the helper exits with its target and its parent | Unobserved: whether the permission attaches to the app or the helper, whether a browser's audio process counts as the browser, menu-bar-only players, a grant without restart, and re-granting after an update |
| Android TV and the TV or projector output | A phone emulator put into TV mode, driven with a remote's keys; a simulated second display | Never run on a real TV, TV box or projector |
| DJ network tempo | Written from public documentation and checked with one public recording of a mixer | Never connected to a real player or mixer |
| Display rotation and bezel gaps | The geometry is tested and the picture was checked on ordinary displays | Never used on a real video wall |

This table shrinks as the hardware becomes available; nothing is moved out of
it on the strength of an argument.

---

## Use cases

What people use the application for, and what each use is built from. The README presents these as
features; this table keeps them honest: the release each part arrived in, and what has not been
checked on real hardware.

| Use case | Built from | Since | State |
|---|---|---|---|
| Live VJ sets and club nights | Live page and T-bar, clip deck, Auto VJ, momentary effects, MIDI and OSC, controller maps with LED feedback | MIDI and OSC v2.0.0, clip deck v3.1.0, T-bar and maps v4.0.0 | Shipped; controller maps not run on the hardware |
| Stream overlays | OBS browser source with real transparency, Now Playing, lyrics, a web page layer, per-application audio, phone remote, Companion module | OBS v2.0.0, per-app audio v3.1.3, web layer v3.1.6, Companion v4.0.0 | Shipped; Companion not run inside Companion |
| Music videos for releases | Offline export in 12 formats, music video layouts, Layout Editor, title and end cards, chapters, thumbnail | Export v2.0.0, 12 formats and the editor v3.1.6 | Shipped; the music video studio comes after v4.0.0 |
| Spotify Canvas, Reels and Shorts | Vertical profiles, seamless loops, batch queue | v3.1.6 | Shipped |
| Lyric and karaoke screens | LRC / SRT, lyrics library, karaoke fill by the word, held syllables, lookup | Lyrics v3.0.0, library v3.1.5, word karaoke and lookup v4.0.0 | Shipped; library and lookup on Windows only |
| Concerts, theatre and timecode shows | Timeline, cue markers with GO, MIDI Time Code chase, Art-Net input, OSC, Pre-show Check | Timeline v3.1.0, cues, MTC and Art-Net input v4.0.0 | Shipped; MTC not driven by real timecode |
| Projection mapping and LED walls | Corner pin, mesh warp, soft edge, aspect correction | Mapping v3.0.0, aspect correction v3.1.3 | Shipped |
| LED strips and matrices | Art-Net, sACN, WLED (DDP and Audio Sync), matrix mode, serpentine wiring, MilkDrop colours | Art-Net v2.1.0, sACN and WLED v4.0.0 | Shipped; WLED never run on a real controller |
| Desk and room RGB | Windows Dynamic Lighting, OpenRGB | Dynamic Lighting v1.3.1, OpenRGB v3.1.1 | Shipped; OpenRGB has not driven a real LED |
| Smart home and button decks | MQTT with Home Assistant discovery, HTTP API (OpenAPI), Companion module, phone remote | Remote v2.0.0, the rest v4.0.0 | Shipped; MQTT and Companion tested against fakes |
| Events that must not go dark | Hot standby, output authority, audio bridge, Pre-show Check, full backup | Redundancy v3.1.6, full backup v4.0.0 | Shipped; no measured takeover between two physical machines |
| Lounges, shops and waiting rooms | Calm backgrounds, idle screensaver, low-power mode | Backgrounds v1.3.1, low power v3.1.7, screensaver v4.0.0 | Shipped |
| A MilkDrop player on every desktop | MilkDrop engine, library with thumbnails, live editor, generator, 60 CaYaDev presets | Engine v3.1.2, library v3.1.5 | Shipped; macOS and Linux builds not launched on real machines |
| Green screen and video mixing | Media layer, colour key, screen and window source, Spout / Syphon input, video transport | Media v2.0.0, Spout / Syphon input v3.1.6, key, screen and transport v4.0.0 | Shipped; Syphon input never received a real picture |
| Shader sketching | Studio with live preview, multi-pass buffers, Shadertoy and ISF import | Studio v2.0.0, multi-pass v4.0.0 | Shipped |
| Shows built by an AI agent | MCP server with 108 tools and five permission levels | v3.1.5 | Shipped |

---

## Verifiability

Counting features is easy; showing they are correct is not. Every claim above
is backed by something runnable:

```bash
npm test
```

```bash
npm start -- --smoke
```

- **5734 unit tests, all passing** on `main`. 703 of those shipped in v3.1.0;
  105 came with v3.1.1; 163 came with v3.1.2; 157 came with v3.1.3 — 1128 at
  that tag — 469 more with v3.1.4, most of them from the MilkDrop work — 1597 at
  that tag — 1402 more with v3.1.5 — 2999 at that tag — and 667
  more with v3.1.6 — 3666 at that tag — and 119
  more with v3.1.7 — 3785 at that tag — and 764 more with v4.0.0 — 4549 at that tag — and 657 more with v4.0.1 — 5206 at that tag — and 528
  more with v4.0.2 — 5734 at that tag.
  Formulas are checked against values derived
  by hand from their definitions — Viviani's curve staying on its sphere, the
  torus tube radius, Chladni's m↔n antisymmetry, every attractor staying
  bounded and landing inside the view volume.
- **Tempo** is measured against synthetic signals of known BPM
  (90/120/128/140/174 → 89.8/120.4/127.9/140.0/173.7).
- **Analysis** is tested against synthetic signals with known answers: a known
  chord must come back as that chord, a 220 Hz tone as 220 Hz.
- **Art-Net** is verified byte by byte against the ArtDMX header.
- **The GPU self-test** draws every registered mode, background, post-FX
  effect, shader, formula and transition on a real GPU and measures that the
  result is not blank; it then switches the interface to English and scans for
  untranslated strings. It also asserts that automation never opens the
  camera, after the screenshot generator was caught doing exactly that.

---

## v3.1.0 — Timeline and Clip Deck · shipped

Two performance surfaces that share one clock and one quantiser. A deck with
its own clock would drift from the timeline, and things meant to fire on the
same beat would visibly separate.

### Timeline

- Tracks holding clips, and automation lanes writing into the same targets the
  modulation engine exposes — anything modulatable is automatable.
- Transport with play, pause, stop, a loop region and scrubbing that updates
  the scene immediately, including while paused.
- A zoomable canvas ruler reading in seconds and in bars, with grid density
  chosen from the zoom so it never turns into noise.
- Clip placement by dragging, edge-trimming and snapping to bar, beat, half,
  quarter or frame, with Alt suspending the snap mid-drag.
- A keyframe editor reusing the modulation engine’s curve set, so a curve
  named the same behaves the same in both places.
- Named markers, jumpable, importable from an LRC or SRT file through the
  existing lyrics parser.

Seconds are the single source of truth; bars and beats are derived from a
tempo map. Storing both would let them disagree with no way to tell which was
right. Conversion accumulates across tempo changes, because multiplying by one
constant BPM shifts everything after the first change and the error only shows
during a show. `retimeToTempo()` preserves musical positions across a tempo
change as an explicit action rather than a silent side effect.

### Clip Deck

- A sparse grid: empty slots are not stored, so an 8x8 deck holding one clip
  writes one record rather than sixty-four.
- Beat-quantised launching from one frame up to four bars, with a countdown on
  the armed slot. Launching exactly on a grid line waits for the next one —
  otherwise hitting the beat squarely makes quantisation look random.
- A cut is a true cut, with the fade forced to zero rather than left to the
  drawing side; a fade reuses the existing 18 transitions.
- Column launch fires a whole row on one frame, aligned to the longest
  quantisation in that row so nothing staggers.
- Follow actions: stop, loop, next, random in column, or go to a named slot.
  They chain, with a per-frame fire cap so a chain of near-zero-duration clips
  reports an overrun instead of pinning the machine.
- A performance view with nothing but the deck, transport and blackout: large
  targets, high contrast, every slot reachable from the keyboard.
- Deck activity records back onto the timeline as tracks, turning an improvised
  set into an editable one.

### Determinism

Offline export is the project’s visual regression net, and it only works
because every time-dependent source derives from the draw clock. The timeline
obeys the same rule: automation evaluated at a time is the same value however
the playhead reached it, and the exporter derives time from the frame index
alone. The live path uses a separate wall-clock anchor so that several
visualizer windows compute the same playhead in closed form, without a message
per frame and without drift between them.

### Also in v3.1.0

**Accidental-close protection.** Two switches in Settings, both off by
default. With protection on, a visualizer window that closes unexpectedly
reopens at once; recovery keys off intent, so closing from the panel, from the
remote or with Esc is never undone. A second switch locks Esc, leaving the
panel’s Close button and Ctrl+Alt+Shift+Esc as the ways out — a visualizer
that cannot be closed would be worse than one that closes by accident.

**Electron 43.5.1.** 33.4.11 reached end of life in April 2025 and shipped
Chromium 130. The upgrade is also the floor for the Spout and Syphon senders
in v3.1.1, which need Electron 40 or newer.

### Not in v3.1.0

Written down rather than quietly dropped:

- **Multiple decks (A, B, C…).** The data model carries a deck list and every
  engine call is addressed by deck id, so the work is a deck selector rather
  than an engine change. One deck is what ships.
- **Timeline arming deck slots.** The other half of the bridge — recording deck
  activity onto the timeline — is done; driving the deck from the timeline is
  not.
- **Multi-select and numeric nudge on the timeline canvas.** Clips move and trim
  one at a time; exact positions are typed in the inspector.
- **Tempo changes mid-show through the interface.** The engine and the tests
  support a full tempo map; the panel edits a single tempo.
- **Rendered clip thumbnails.** Slots show the referenced scene’s colours.
  Capturing a real frame would mean switching the visualizer to that scene —
  changing the show to draw a preview of it.

## v3.1.1 — Cross-platform builds, OpenRGB, Spout and Syphon · shipped

Live video output to other applications on the same machine, straight over
the GPU. The visualizer feeds Resolume, OBS or any Spout/Syphon receiver
without window capture and without a plugin install.

The release grew beyond that, and not by accident: **Syphon needs a macOS
build**, and there has never been one. Nine releases have claimed Windows and
macOS support while shipping only `.exe` files. So the platform work is not
scope creep around Spout and Syphon — it is their precondition, and Linux comes
along with the same CI job.

### Running on three platforms

The application assumed Windows in four places that would each have broken a
macOS or Linux build on its own.

**The audio helper had no runtime.** It ran on a system Node, and the Windows
build carried a 93 MB `node.exe` so that users would not have to install one.
The other two platforms got neither. Electron is itself a Node runtime:
`ELECTRON_RUN_AS_NODE=1` makes the application's own binary behave as one, and
`audify` loads under it because it is N-API. That removes the bundled `node.exe`
entirely, and the download shrinks with it.

**Packaging demanded Windows files unconditionally.** `extraResources` listed
`node.exe` and the Dynamic Lighting native module with no platform condition, so
a macOS or Linux build failed before it started.

**Capturing system audio works differently on each platform**, and only the
Windows case existed:

| | How the system's own audio is captured |
|---|---|
| Windows | An output device is opened for capture — WASAPI loopback |
| Linux | The PulseAudio/PipeWire **monitor**, which is an *input* device |
| macOS | Not possible. CoreAudio has no loopback at all |

The old code looked for an output device on every platform. On Linux that picks
the speakers and tries to capture them, which PulseAudio will not do. On macOS
nothing would have worked at all. That rule now lives in a pure module, so the
two platforms that cannot be run here are still covered by tests.

macOS therefore needs a virtual audio device — BlackHole is free — and when
there is none the application says so and names it, rather than falling back to
the microphone and letting someone visualise the wrong source without noticing.
The real fix is CoreAudio's process taps (`AudioHardwareCreateProcessTap`,
macOS 14.2+), which is the same API family as Windows' process loopback, so it
belongs with v3.1.2 rather than here.

**Windows Dynamic Lighting is a Windows API.** Its card is now hidden off
Windows instead of being shown saying only that it is unsupported. A settings
file carried over from Windows explains why the setting is inactive.

### What macOS users have to accept in this release

Written plainly rather than discovered after downloading:

- **The build is unsigned.** No Apple Developer Program membership was bought,
  so macOS reports the app as damaged and it has to be cleared by hand. This is
  a cost decision and can be reversed at any time.
- **System audio needs BlackHole** or another virtual device, per the table
  above.
- **Windows Dynamic Lighting is absent.** OpenRGB and Art-Net/DMX are the RGB
  paths on macOS.
- **Apple Silicon only.** Apple finished the Intel transition: the last Intel
  Macs left sale in mid-2023, and macOS Tahoe 26 was announced as the final
  release supporting them. An arm64 .dmg will not launch on an Intel Mac at
  all, so this is a real if shrinking exclusion rather than a degraded
  experience. A universal binary would cover both, at the cost of carrying two
  sets of native binaries in one package, and it is not worth that here. The
  GitHub Intel runners also sat queued for over fifteen minutes without ever
  starting, on two separate attempts.

### OpenRGB — RGB on all three platforms

Dynamic Lighting leaving with Windows would have left macOS and Linux with no
consumer RGB support at all. OpenRGB is cross-platform, supports far more
devices than Windows' LampArray, and speaks a documented TCP protocol — the same
shape as the Art-Net/DMX output that already exists, so it slots in beside it
rather than replacing anything.

On Windows it is an **addition, not a replacement**: Dynamic Lighting stays, and
the two can be used separately or together.

NDI was originally part of this release. It moved to v3.1.8, then to v3.1.7 when v3.1.6 took in the next releases, and then after v3.1.7 — not because it
is harder to build, but because it is the only one of the three with a licence
burden. Spout is BSD 2-Clause and Syphon is Simplified BSD: both need nothing
more than a copyright notice. The reasoning is under "Not done, and why".

### How it works

Chromium keeps the WebGL2 output inside its GPU process, and the D3D11 texture
handle is not normally reachable from the application. Reading pixels back to
the CPU would cost roughly 475 MB/s at 1080p60 and would defeat the point of a
low-latency sender.

Electron exposes the GPU path directly. With
`webPreferences.offscreen.useSharedTexture`, the `paint` event carries the
texture itself — a shared `ID3D11Texture2D` handle on Windows, an `IOSurface`
on macOS — with no CPU copy at any point.

The architecture this slots into already exists. A hidden offscreen window
loads the same page `src/main/stream-server.js` already serves to OBS as a
browser source, so audio frames arrive over the WebSocket that is already
there and the rendering engine needs no changes at all. Spout and Syphon
become output targets beside "OBS browser source" rather than a parallel
pipeline.

### Linux gets no texture sharing, and there is no way around it

Spout is a Windows technology and Syphon is a macOS one. `texture-bridge` ships
prebuilt binaries for `win32-x64-msvc`, `darwin-x64` and `darwin-arm64` and none
for Linux, and Linux has no established equivalent to port to. The option is not
offered there at all rather than shown as a switch that does nothing; Linux
keeps the OBS browser source, which already works.

### Dependencies, and the question that is now answered

`@napolab/texture-bridge` covers both platforms in a single MIT dependency:
Spout over DXGI shared handles on Windows, Syphon over IOSurface and Metal on
macOS, with prebuilt N-API binaries for `win32-x64-msvc`, `darwin-x64` and
`darwin-arm64`.

It also ships a **receiver**, which the roadmap had not previously accounted
for: Resolume or any other Spout/Syphon sender can be read *into* the
visualizer as an input layer. That arrives free with the same dependency and
is worth a layer source of its own.

One thing was assumed rather than proven, and it was checked before anything
was built on top of it: `audify` runs in a separate Node subprocess precisely
because its prebuilds target the Node ABI rather than Electron.
`texture-bridge` has to load **inside the main process**, since that is where
`paint` events are raised. Node-API is ABI-stable across both runtimes, so it
should load without `electron-rebuild` — but that is exactly the kind of
assumption `audify` punished.

It held. A bare `require` in the main process succeeded, and so did the second
assumption underneath it: that Electron’s offscreen renderer really hands over
a GPU texture rather than falling back to a CPU copy. Measured at 60 fps with a
texture on every frame. Both were proven before the sender was written, which
is why the sender itself worked the first time it ran.

### Electron upgrade — a prerequisite, not a side quest

`texture-bridge` requires **Electron 40 or newer**. This shipped in v3.1.0:
the application now runs Electron 43.5.1, so the floor is already met.

The target is **43.5.1**. Electron 33.4.11 reached end of life on 29 April
2025 and carries Chromium 130 against 152 in the current line, which is the
real security argument on its own. Two smaller reasons pick 43 over 44: 43 has
had five patch cycles to settle where 44 is days old, and 43 carries
electron/electron#51287, which removed the white borders frameless fullscreen
windows had on Windows — this application creates exactly that kind of window.
Version 44 would cost no extra migration work and buys a longer support
runway, so it is a reasonable alternative rather than a wrong answer.
`electron-builder` moves from 26.8.1 to 26.15.x in the same change.

What the upgrade does **not** fix: electron/electron#45774, the white flash on
the first `show()` of a hidden window, is closed as not planned and untouched
since August 2025. The workaround — creating the window already visible and
already fullscreen, never calling `show()` — has to survive the upgrade intact,
and verifying that it still does is part of the work.

## v3.1.2 — MilkDrop shader engine, Now Playing overlay, and transparent visualizer · shipped

- **MilkDrop shader engine and bugfixes (#559)**:
  - Rewrote the expression compiler from `new Function` JavaScript generation to an AST closure tree, solving the Content Security Policy eval block without `unsafe-eval`.
  - Translated MilkDrop HLSL warp and composite pixel shaders into WebGL2 GLSL with multi-pass type inference. **91.7% of all shader stages compile** across 10,347 official and community presets; **85.0% of presets have completely clean shader pipelines**.
  - Fixed warp texture wrapping: MilkDrop defaults to `REPEAT`, whereas the engine previously clamped edges, causing effects to collapse and empty (e.g. Agitator brightness dropping from 16.7 to 0.7).
  - Restored 8-bit saturation clamping on feedback buffers, preventing runaway white/yellow blowouts on float buffers.
  - Implemented all 8 MilkDrop waveform modes, custom shapes, and custom wave geometries matching BeatDrop / MilkDrop reference implementations.
  - Aligned audio scale and decay mappings (`bass/mid/treb` normalized to long-term average, `fDecay` header mapped to per-frame decay).
  - *Deferred to Phase 2 (quality pass)*: User sprite textures (`img.ini`), motion vectors, preset crossfade blending, and mouse interaction.
- **Now Playing overlay**:
  - Live system media integration via Windows SMTC (GlobalSystemMediaTransportControlsSessionManager) through an event-driven native C# helper, with a persistent PowerShell 5.1 helper as fallback (0–1 ms steady-state overhead).
  - Anchor-based time extrapolation (`positionAt` / `anchorMs`) to provide smooth elapsed/remaining progress between sparse OS timeline updates.
  - 7 entrance animations (`fade`, `slideUp`, `slideLeft`, `scale`, `typewriter`, `wipe`), marquee scrolling for long titles, and audio-reactive bass pulse.
  - Modern and Classic OG Winamp styles with continuous or 40-segment progress bars.
  - Full admin configuration panel with live playback status indicator (green/dim/red).
- **Transparent visualizer window (Addendum 4.0)**:
  - Support for `background.transparent` toggle, creating an Electron window with `transparent: true` and `#00000000` background, clearing canvases with `clearRect`, and removing body background to run overlays directly above the desktop or game capture.
- **Verification**: 971 unit tests passed at release. Automated GPU smoke test verifies all 50 modes, 31 backgrounds, 40 post-fx, and zero untranslated UI strings.

## v3.1.3 — Per-application audio capture and aspect correction · shipped

Pick which application's audio is analysed. Separate a game or a voice chat
from the music, so the visualizer follows only Spotify or the DAW instead of
whatever the system is mixing.

### Per-application audio capture

- **Windows**: WASAPI process loopback — `ActivateAudioInterfaceAsync` with
  `VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK`, in a self-contained .NET helper
  (`native/app-audio-helper`) because the API is COM-only and cannot be
  reached from Node. Chosen over a native node addon so it does not have to
  be rebuilt against every Electron ABI bump. Requires Windows build 20348.
- **A source kind, not a mode.** An application target sits in the same
  `audio.sources` list as devices and mixes into the same buffer before the
  FFT, so "Spotify + microphone" is one selection rather than a special case.
  Several applications can be captured at once.
- **Include or exclude.** Capture only the chosen applications, or everything
  *except* one. Exclude is limited to a single application: the OS interface
  takes one process id, and two exclusion streams would each carry the other
  application's audio and double-count it when mixed.
- **Targets are stored by executable name, not process id.** A pid changes
  every time the user restarts the application; a source bound to one would
  silently fall to silence. The saved target is re-resolved on each start,
  preferring a process that is actually producing audio.
- **Reattaches on its own.** Choosing an application that is not running yet
  is normal — the capture stays alive, silent, and attaches when the
  application appears. It also survives that application being restarted.
- **macOS and Linux**: the platform rules are implemented and tested
  (`src/shared/app-audio.js`), but no capture backend exists yet. Both report
  clearly why rather than failing silently. macOS needs ScreenCaptureKit on
  13+, Linux needs PipeWire or PulseAudio. **Neither has been verified on
  real hardware.**

Measured on Windows 11 build 28020, against the packaged build — the helper
resolved from `resources/bin`, the path that only exists on a user machine:
a browser playing music gave 299 packets / 143,520 frames in 3 s at 48 kHz,
peak amplitude 0.21. End to end through the analysis pipeline, one
application gave a peak bin of 236/255, and mixing two applications with the
default output device gave 255.

Exclude took two measurements rather than one, because a single one cannot
tell filtering apart from a dead stream. Excluding the browser that was
playing gave peak 0; excluding a *different*, silent application gave peak
247. The second is what carries the claim: the stream is alive and passes
everything else through, and it is the named application that disappears
from it.

Only applications with a live audio session can be picked from the list —
that is where the list comes from. A saved target outlives the session: it
is stored by name, so closing and reopening the application re-attaches it.

### Aspect correction

A display's reported resolution does not always match its physical shape. A
panel driven at 1920x1080 that is really about 3:1 — a stage LED wall, a bar
display, an anamorphic projector, a TV forced into a stretched mode — draws
every circle as an ellipse. Logos come out squashed, and so does everything
else: text, effects, the background. The operating system does not know, and
the application cannot see it: the window is 1920x1080 and the rest is behind
the glass.

- **The frame is not stretched.** Scaling a finished frame up crops it and
  scaling it down leaves bars; both lose picture. Instead the scene is drawn
  onto a square-pixel canvas whose proportions match the panel's real shape,
  and that canvas is squeezed linearly into the framebuffer. The panel's own
  distortion undoes the squeeze. No cropping, no bars, nothing pushed off the
  edge.
- **One setting corrects everything.** Background, visualizer, logo, text and
  sprites all share the same logical space, so they are corrected together —
  which is the point, since the usual workaround (pre-stretching an image in
  another program) fixes the logo and nothing else. The panel says to swap
  such images back to their originals, because they already carry the
  compensation and would otherwise be corrected twice.
- **Calibration is by eye.** Nobody can measure the LED wall behind the stage,
  but anyone can see whether a circle is round. Turn on a circle, square or
  grid pattern and move a logarithmic slider until it looks right. Entering
  the panel size, its true aspect ratio, or the dimensions of an image already
  stretched by hand are secondary paths to the same number.
- **Per screen or all screens**, keyed the same way as projection mapping.
- **Full resolution by default.** Splitting the difference between the axes
  keeps the pixel count identical but, at a real pixel ratio of 1.68, renders
  833 rows and stretches them over the panel's 1080 — throwing away
  resolution the display can actually show. The default keeps every axis at or
  above the framebuffer instead; the cost is stated in the panel and capped so
  an extreme ratio on a 4K panel cannot stall the render.
- **Cross-platform.** This is canvas geometry, not native code: it works on
  Windows, macOS and Linux alike.
- **A property of a physical output, not of the scene.** It applies only to
  the visualizer window on that display. Exported video, the stream and the
  web overlay are left alone — they are watched on other screens, where the
  correction would itself be the distortion.
- **Composes with projection mapping**, which stays a separate stage for a
  different problem: mapping fits the image to an uneven surface, this repairs
  the panel's pixel geometry. Mapping coordinates are normalized and the
  squeeze is linear, so an existing corner calibration does not move.

Measured on Windows 11 build 28020: on a 1920x1080 window with a pixel ratio
of 1.681 the logical canvas becomes 3228x1080, and a shape drawn 1:1 comes out
at 0.9999 — round. With the correction switched off the same measurement
reports 1.68, so it distinguishes the two cases rather than always agreeing.
With projection mapping enabled at the same time, the mapper canvas follows
the corrected source exactly.

### Tempo and Auto VJ

Auto VJ was reported as not working. It had been working the whole time; it
had no way to say so, and four other faults were silent.

- **The silent failure.** The default source was Scenes, and with no saved
  scenes — every new install — the switch failed and returned false. Nothing
  changed, nothing was printed, and the feature was indistinguishable from a
  broken one. The default is now Visualizers, which is never empty, and a
  status line reports what changed, what is next, and why nothing can happen
  when a source is empty.
- **Clicks were being dropped.** The panel rebuilt itself on every switch, so
  a click landing during the rebuild hit a node that was being replaced. This
  is why the source buttons appeared dead. The status line now updates in
  place and the panel is not rebuilt while running.
- **Text layers were destroyed.** A text layer carries `kind: 'visualizer'`
  with `type: 'text'`. Auto VJ took the first match and overwrote its type,
  turning a configured text layer into a spectrum analyzer with no undo.
- **Two visualizers collapsed into one.** Every targeted layer was given the
  same type. Each layer now draws its own, distinct within a switch.
- **One cursor drove two rotations** — which item comes next, and in All mode
  which kind comes next — so they interfered. Cursors are now per source.
- **Colour presets did nothing visible** unless the background happened to be
  in gradient mode; they now drive the visualizer colours as well.
- **Scenes bled into each other**, and the copy of the scene loader that Auto
  VJ carried was missing blackout protection, image normalization and layer
  stack sync. With the output blacked out, switching a scene would have lifted
  the blackout on stage. There is now one loader.
- **Comprehensiveness.** Each source takes an optional list of exactly which
  scenes, visualizers or presets to cycle, empty meaning all; colour presets
  can be limited to built-in or user-made; the rotation covers all 46
  visualizers the type picker offers rather than the 30 that were hard-coded —
  spectrogram, flowfield, galaxy, dna and milkdrop among those it had never
  once reached. A test compares the two lists so they cannot drift apart.
- Random no longer repeats the item it just showed, which read as the feature
  having stopped.

Rules live in `src/shared/autovj.js` with 23 tests. Measured in the packaged
build: with two visualizer layers and one text layer, three switches in 2.6 s
produced different types per layer, left the text layer untouched, and
rebuilt the panel zero times.

### Also landed in this release

- **Adaptive colour theme engine** (`src/shared/adaptive-theme.js`):
  - Derives the 5-point background gradient and the visualizer primary and
    secondary colours from the playing track. Six modes: `artwork`,
    `artworkOrRandom`, `random`, `energyMood`, `presetRandom`, `presetCycle`.
  - Album-cover extraction bins pixels into 16 hue buckets plus three neutral
    buckets, weights saturated mid-tones higher, and rejects candidates closer
    than 36 in luminance-weighted colour distance so the gradient stays legible.
  - `random` draws from eight harmony styles (analogous, complementary, triadic,
    cyberpunk, warm sunset, deep ocean, synthwave, aurora); `energyMood` maps
    the track title and artist through a six-family lexicon, falling back to a
    deterministic hash of the text so the same track always gets the same palette.
  - Off by default (`dynamicTheme.enabled: false`), with separate
    `applyToBackground` and `applyToVisualizer` switches.
- **`theme` colour mode across every visualizer mode**: `visualizer.colorMode`
  is now `'custom' | 'theme' | 'rainbow'`, and `theme` samples the 5-point
  gradient by position, so a mode's colours follow the scene palette instead of
  a fixed hue ramp. Old configurations that only carried `rainbow` are migrated.
- **Windows SMTC hardening (#561)**: replaced the blocking artwork retry loop
  with a cancellable staged fetch, and added SHA-256 hash tracking of previous
  covers so a late-arriving thumbnail from the previous track cannot overwrite
  the current one on rapid skips.
- **Album artwork as a logo source**: `logo.source` gained `'track'`, so the
  logo layer can display the cover of the playing track.
- **Stream server**: overlay and mobile-remote tokens are now separate, with
  cookie-backed sessions, an explicit token-enforcement switch, and a hardened
  shutdown path. A native clipboard bridge replaces the browser copy fallback.
- **Web surfaces**: the mobile remote gained a live now-playing card; the OBS
  overlay is wired to the show clock and the colour theme.
- **Spout / Syphon output** (`texture-share`): dynamic resizing, paint-loop
  triggers and an `onReady` lifecycle hook. Verified working on Windows.
- **Transitions**: dissolve now composites with `destination-out` on blackout
  and detects transparent backgrounds, so a transition over the transparent
  visualizer window no longer flashes a black rectangle.
- **Layer fixes (#561)**: stale layers no longer persist across template
  switches, and layer synthesis, logo coordinates and preview synchronisation
  were corrected.
- **Audio**: the smart silence filter gained a dual mode with 50/60 Hz mains-hum
  detection (`audio.humGuard`), so a quiet room is not mistaken for signal.
- **Power**: a silent accidental-close confirmation (`power.confirmClose`), a
  crash-recovery status watchdog, and a Ctrl+Shift+Q rescue shortcut for when
  the visualizer window cannot be reached.
- **Shutdown**: closing the panel now really ends the process. Electron counts
  hidden windows in `window-all-closed`, so the offscreen Spout/Syphon window —
  created at startup whenever the setting is saved — kept the event from ever
  firing: `app.quit()` was never called, the `before-quit` cleanup never ran,
  and the application stayed alive in the background with no visible window.
  Helper windows are now torn down with the panel, the export render window
  included, and the cleanup list lives in one place because the two branches of
  `before-quit` had drifted apart, both missing `textureShare` and `openrgb` —
  which left the Spout sender registered after the application closed.

### Verification

1128 unit tests pass at v3.1.3 (157 added during this release). The GPU smoke
test passes, and the packaged build passes its own self-test; `dist/` holds
v3.1.3 artifacts.

## v3.1.4 — Streaming overlay, transparency and MilkDrop fidelity · shipped

An interim release. v3.1.3's streaming overlay was blank for everyone who used
it, and the transparent background had never worked; both are fixed, and the
MilkDrop work that had been on `main` since v3.1.3 ships with them. The
refinements this work turned up are planned for v3.1.5 rather than rushed in.

- **Streaming overlay (#563).** The overlay page crashed on load in v3.1.3:
  aspect correction made the visualizer call `SVAspect`, and `overlay.html`
  never loaded `aspect.js`. The error sat in a hidden box, so OBS and the
  browser showed an empty page with nothing in the console. The page now shows
  the error and logs it, and the self-test opens the overlay from the real
  stream server on every run, the packaged build's self-test included —
  verified by removing the script tag and watching it fail with v3.1.3's exact
  error.
- **Transparent background.** The desktop window was created transparent, but
  the page painted an inline background colour over it, and every post-FX pass
  wrote opaque alpha, so neither the window nor the overlay was ever
  see-through. The page now stays clear, alpha survives post-FX and projection
  mapping, and a background effect keys out its dark areas below a threshold.
  The overlay follows the same switch as the app (it no longer forces a
  transparent type that dropped effects and broke text); post-FX keeps source
  coverage so dark glyphs and outlines stay intact; Windows no longer uses
  exclusive fullscreen when transparent; the layer stack exposes the switch
  at the top of the list. Spout/Syphon stays opaque — the GPU texture cannot
  carry alpha without dropping the sender.
- **MilkDrop (#560).** v3.1.2 left a working baseline; this is the release
  where it became faithful. Phase 2 shipped first — textured shapes, motion
  vectors, rotation matrices, mesh density and internal resolution settings,
  mouse input, preset transitions, per-sampler filtering and wrapping, and
  user textures loaded from your own texture folder, which 16.9% of the corpus
  asks for by name. Everything below it sits behind the **MilkDrop Fidelity**
  switch, and every figure comes from the 10,332-preset corpus, measured by
  `scripts/milkdrop-compile-rate.js` for what compiles and
  `scripts/milkdrop-render-rate.js` for what draws a live image.

  - *Two fidelity passes.* The first closed what a corpus diff turned up: two
    header settings that never reached the equations (`fZoomExponent`,
    `fWaveParam`), a vertically mirrored warp mesh, the warp ripple's real
    coefficients with `fWarpScale`/`fWarpAnimSpeed`, waveform smoothing,
    volume-driven wave alpha, and the outer and inner borders with centre
    darkening. The second was worked from Nullsoft's own MilkDrop 2 C++ source
    rather than from a port, and corrected the mesh transform's order and
    spaces, the swapped `aspectx`/`aspecty`, the shader clock,
    `bMotionVectorsOn`'s real meaning, the blurred copy's edge darkening and
    the custom-wave amplitude.
  - *Per-frame state resets where MilkDrop resets it.* The built-in per-frame
    variables reload from the preset file every frame and `q1..q32` return to
    their post-init values, which 19.5% of the corpus depends on — it writes an
    accumulation that grew without bound here. The same reset reaches one level
    down: a wave or shape block's `t1..t8` return to their post-init values
    before every per_frame run, per instance for shapes as MilkDrop reloads
    them, and a custom wave's sample count is reset to the file value and read
    back after per_frame, so a preset that drives its point count from audio is
    heard. 1,805 presets write `t` in a wave block, 1,139 in a shape block, 196
    write `samples`.
  - *Preset transitions are the dual pipeline.* Both presets keep running, the
    two warp meshes blend per node along a random ramp, and that same ramp is
    the alpha their shaders draw with, over one shared feedback buffer.
  - *The blur chain reads what MilkDrop reads* — the warp pass' input buffer,
    which is the previous frame complete with the shapes, waves and borders
    drawn onto it, rather than the warp's output: the same content one warp
    step too far along, which dragged the bloom through the motion field and
    dimmed it by the decay. 71.3% of the corpus reads `GetBlur`. The chain also
    builds only the levels a preset actually reads, the way MilkDrop counts
    them — 28.7% of the corpus reads no blur at all and was paying for six
    passes a frame, and across the corpus 47.0% of the passes were unread. The
    frame-time effect measured below this harness' noise floor at both 1024x768
    and 1920x1080, so this is faithfulness and removed work rather than a
    demonstrated speedup.
  - *Waveform smoothing as MilkDrop smooths it:* a four-tap kernel inserts a
    point between every pair, doubling the vertex count, with the negative
    outer weights that keep a curve from flattening as it smooths —
    unconditionally on the default waveform, and on every custom wave not drawn
    as dots, 7,798 of the corpus' 11,884 live wave blocks.
  - *Colour wraps where it used to clamp.* Vertex colours go through MilkDrop's
    `COLOR_NORM`, which does not clamp out-of-range values but wraps them
    modulo 256: a preset whose equation yields 1.5 draws at 0.494 there, not at
    1.0, and we were drawing it white. 36.9% of the corpus produces at least one colour or
    alpha where the two differ materially, and 19.9% goes past 1.4, where the
    wrap is a different colour entirely.
  - *The feedback buffer is a normalised RGB10_A2 target rather than
    half-float.* MilkDrop's buffer is 8-bit integer, so every write clamps and
    the whole engine assumes it — a half-float target let additively drawn
    shapes accumulate without bound, measured reaching 65504 within forty
    frames. Ten bits a channel keeps four times MilkDrop's precision while
    restoring its clamping.
  - *The `monitor` variable is finally read.* It is the preset author's own
    debug probe, written by 43.4% of the corpus and never surfaced anywhere, so
    those lines were dead. It now shows live in the MilkDrop panel.
  - *A decay of exactly zero is honoured* rather than read as "not set" and
    replaced with 0.98. 225 presets (2.17%) end up asking for no trail at all
    and were getting a heavy one, while exactly one preset in the corpus omits
    decay and actually wants the default.
  - *Flash limiting* caps how far the picture's mean luminance may move between
    frames, at WCAG 2.3.1's general-flash value. Measured, 90% of presets never
    reach it and pass through untouched, while a synthetic strobe drops from
    0.996 to 0.098.
  - *Every shader stage in the corpus compiles.* Each of the last 134 that did
    not was traced from the compiler's own line number back to a cause, which
    is not the same as grouping them by error text: one message ("wrong operand
    types") was hiding five separate causes, and one cause — HLSL's `bool` used
    as a number, which presets treat as a float holding 0 or 1 — accounted for
    46 stages across four different messages. The rest were a `#define` gluing
    itself to the declaration below it and so defeating global-initialiser
    hoisting (19), a wrapped declarator list losing its tail so `Kugel1..3`
    stayed untyped and a vec2+vec3 went out unnarrowed (20), the same name
    declared with three different types in three different functions (16),
    `int(x)` rewritten as a type rather than kept as a conversion (10), a
    preset that `#define`s `main` over ours (9), and eight smaller ones down to
    a single preset each. The corpus now compiles 16,346 of 16,346 stages with
    all 8,485 shader-carrying presets clean. Every step was checked with a diff
    keyed on file+stage rather than on the aggregate percentage, which cannot
    tell "fixed 45" from "fixed 45, broke 33" — it caught exactly that twice,
    and the final state is 134 fixed and none broken.
  - *Shape outlines and motion vectors got the treatment the waveform had
    already had*, and two separate things were missing at once. `thick` never
    reached the renderer: the parser read `thickOutline` and the draw code
    never looked at it, so a shape's border was always a single draw where
    MilkDrop draws it four times, offset around a one-texel square
    (milkdropfs.cpp:2247-2259) — and MilkDrop registers `thick` as an
    input/output variable (state.cpp:496), so the shape's own per_frame code
    can set it, which 15 presets do. Neither the border nor the motion vectors
    were resolution-compensated either, so at 1920 they stayed one pixel wide
    while every waveform in the same frame was already scaled; MilkDrop's own
    line is one texel in a 512-wide buffer, close to four pixels in ours. 2,961
    of the corpus' 15,989 live shape blocks draw a border (1,821 presets,
    17.6%), 425 of those ask for `thickOutline` as well (309 presets, 3.0%),
    and 884 presets (8.6%) draw motion vectors. Measured with the feedback loop
    removed — decay=0, no shaders, the fill fully transparent so only the
    border is on screen, at 512x384 — the border's deposit was 380 whether
    `thick` was set or not and whether it came from the file or from the
    equations: the identical number in all four cases is the gap itself. It is
    920 without `thick` and 1,300 with it now, and motion vectors went from
    9,140 to 23,444.
  - *Lines are anti-aliased ribbons* rather than one-texel GL lines fattened by
    offset redraws — a deliberate divergence from MilkDrop, and the one place
    we set out to be better than it rather than equal to it. The default conserves the light the old path
    deposited so no preset changes brightness, measured within about 12% per
    frame with the feedback loop removed, and a setting offers the physically
    true width instead, or MilkDrop's own fattening. One setting drives all
    three line kinds rather than leaving a smooth waveform beside a jagged
    outline in the same frame: the border as a closed strip, the motion vectors
    as independent segments batched into a single triangle strip with
    degenerate joins, because a 64x48 grid is 3,072 vectors and one draw call
    each would eat the frame. Calibrating it turned up a defect in the shipped
    waveform path: the gain that conserves the old path's light divides by the
    number of draws that path made, and draw count stops predicting light once
    the offset copies overlap. With `bWaveThick` set — the saturated case,
    seven draws — waveforms were depositing +16.0 / +33.7 / -9.6 / +19.0 /
    +17.1 percent against the path they were supposed to match. Measured, going
    from weight 2 to weight 4 multiplies draws by 1.75 but light by 1.58 on
    average, so the proxy carries a 0.90 overlap factor now, applied only where
    the offset list saturates — the weight-2 case AA_TRIM was calibrated
    against is bit-for-bit unchanged. That brings the same five to +4.8 / +24.6
    / -18.9 / +7.3 / +5.4, the outline to +15.0 and motion vectors to -6.6. The
    spread does not close and cannot: it tracks segment count, which no single
    multiplier can cancel.
  - *Presets hear the music the way MilkDrop hears it.* `bass`, `mid`, `treb`
    and their `_att` values come from MilkDrop's own chain — the newest 576
    samples, a Hann-windowed 1024-point FFT with its equaliser, three bands
    summed over the lower half of the spectrum, a fast asymmetric average for
    `_att` and a four-second one to divide by — instead of the visualizer's
    bands smoothed twice and divided by a six-second average, which on a
    synthetic drum track put bass lower just after a kick than between kicks
    (0.93x against MilkDrop's 2.45x) and never raised `_att` on a hit. The
    averages start from the first frame with sound rather than from zero, and
    values are capped at 30, where the track's own music peaks at 18.6 and
    MilkDrop reaches 234 coming back from a long silence. Spectrum waves read
    the newest 576 samples too, where they had been reading the oldest 576 of
    the 2048-sample buffer, about 30 ms behind the sound.
  - *A MilkDrop scene exports to video.* It produced a 0-byte file: the
    exporter's page never loaded the engine's audio, HLSL and shader parts —
    the same gap the web overlay had already been fixed for — so the mode threw
    on every frame. In the same self-test run the other two scenes exported
    1,607 KB and 125 KB; MilkDrop now exports 1,394 KB with no black frames,
    and the self-test exports a MilkDrop scene every run.
  - *Auto advance advances.* The panel's slider had been writing
    `milkdrop.autoNext` since the engine landed and nothing read it — set to
    two seconds, the preset on screen was unchanged nine seconds later in the
    running app. The visualizer now switches on its own frame clock, in order
    or at random without repeating the preset on screen, and never writes the
    pick into `settings.json`, which is rewritten in full on every change; the
    panel shows the live preset and its preview follows the visualizer.
  - *A MilkDrop layer survives scene transitions.* A transition rebuilt every
    layer of the arriving scene, so MilkDrop restarted its preset, lost its
    feedback trail and fell back from auto advance to the hand-picked preset —
    on every track for anyone running the dynamic colour theme with scene
    transitions, since the palette is part of the scene signature. The instance
    now stays and the leaving scene composites its canvas through a proxy;
    measured in one run with the fix switched off and on, off gave a new
    instance on the hand-picked preset, on kept the same instance and preset.

### Verification

1597 unit tests pass at v3.1.4 (469 added since v3.1.3). The GPU smoke test
passes, and the packaged build passes its own self-test. 881 of 900 sampled
presets render a live image.

## v3.1.5 — MilkDrop library and editor, MCP, OSC in and out, updates · shipped

Released 2026-10-13. What the v3.1.4 work turned up, done carefully rather than
rushed into an interim release — and what that work turned up in turn. The
MilkDrop show control and library, the professional timeline and clip deck, and
MCP were planned without a number and are part of this release; their
sections follow this one.

MilkDrop (#560):
- **Waveforms read the newest audio** · done on `main`. The default and custom
  waves read the oldest 576 samples of the 2048-sample buffer, ~30 ms behind
  the sound, with the mono buffer 128 samples further on standing in for the
  right channel, and MilkDrop's wave alignment did not exist. With the switch
  on, each channel's newest 576 samples now go through that alignment
  (pluginshell.cpp:1526-1667): compared with the previous frame coarse to fine
  over six halvings and shifted by up to 95 samples, the other 96 zeroed, so a
  steady tone stands still on screen. The default wave's vertex counts start
  from the 480 valid samples instead of 512, and a spectrum wave's two values
  are the left and right spectra. A custom wave with more than 480 samples
  reads before the start of its array in MilkDrop — 33.1% of the corpus has
  one: the part of that read that lands on the other channel is reproduced
  exactly and the rest reads zero, a stated choice for what C leaves undefined.
  On the 900-preset sample no preset changes class in either mode and the
  switch-off results are identical; that measurement checks whether a preset
  renders a live image, which the ends of a wave do not decide, so the checks
  that matter are 20 unit tests running the alignment, including 120 frames
  of mixed signals whose offsets match a separately written implementation of
  the source algorithm. Twelve presets rendered alone — six default-wave modes,
  custom waves and spectrum waves — were identical pixel for pixel with the
  switch off; with it on, the wave arrays
  the engine drew matched the alignment fed the same audio on every frame, and
  a custom wave's two values differed on every frame where they had been
  equal.
- **The bands read the aligned left channel** · done on `main`. Found with the
  item above: MilkDrop computes `bass`, `mid` and `treb` from `fWaveform[0]`
  (plugin.cpp:6875-6884) - the left channel - and it does so after aligning,
  not before (pluginshell.cpp:833-835 then plugin.cpp:3401). Ours read the
  mono mix, unaligned. Every preset reads the bands, so this was measured on
  its own: on the 900-preset sample 10 presets (1.1%) changed any recorded
  value and 5 changed class - two live images now read as blown out, two
  frozen ones as live and one live one as frozen - so 880 render a live image
  where 881 did. The legacy path is untouched and its run is identical byte
  for byte. Re-rendered alone in both trees, 9 of those 10 keep their class,
  and the one that moves goes from blown out to clean (mean brightness 0.974
  to 0.889). The analysed window is MilkDrop's own as well: when the aligner
  shifts, the last 96 samples are zeroed and enter the FFT as zeros, and on
  the measurement's own signal the shift is zero on 23% of frames, so that
  window alternates between 576 real samples and 480 plus 96 zeros - as it
  does in MilkDrop.
- **The default wave's modes draw as MilkDrop draws them** · done on `main`,
  in three measured steps (milkdropfs.cpp:2666-3035). 96.7% of the corpus
  draws the default wave.
  **Channels:** mode 0's circle reads the right channel and mode 4's Y the
  left, where we averaged both - averaging keeps what the channels share and
  cancels what differs - and mode 6 is a single line where we drew mode 7's
  pair, so 753 presets (7.3%) got a second line from the right channel and a
  gap MilkDrop never draws.
  **Geometry:** modes 4, 6 and 7 cap their points at a third of the render
  width, read from the middle of the valid window, and clip their line to the
  screen at 1.1 before spreading the points over what is left. We spread every
  point over the unclipped line from -3 to 3, so two thirds fell off screen
  and the visible part was drawn with a third of the points MilkDrop uses.
  **Alpha:** the mode's own factor applies before the volume modulation and
  the clamp, not after - `wave_a` = 2 in mode 2 is 0.18 there and was 0.09
  here, and 19.9% of the corpus sets `wave_a` above 1 - mode 3 assigns its
  alpha rather than scaling `wave_a` and multiplies by the square of the raw
  treble band, mode 5's faintness multiplier was missing altogether, and the
  mode number is truncated rather than rounded, with a negative one drawing
  nothing.
  Measured on the 900-preset sample with textures, accurate mode, at 960x720,
  because these modes read the render width and the old 240x180 runs do not
  describe them: the three steps changed 0, 1 and 0 presets, the one being a
  frozen picture that came alive. At 240x180 they changed 1, 0 and 2. The
  legacy path is untouched and its run is identical byte for byte at every
  step. Classes cannot see a picture that changes without crossing a
  threshold, so presets were rendered alone in both trees and compared pixel
  for pixel: all four mode-6 presets moved with the channel step (means of
  15.9 to 47.0 of 255), the mode-4 preset and three mode-6 presets with the
  geometry step (7.1, 9.4, 10.6, 1.9), and with the alpha step every one of
  ten mode-2/3/5 presets drew its wave at a different alpha (0.09 to 0.45,
  0.60 to 0.98, 1.00 to 0.45) with four pictures moving by 4.1 to 15.4.
  One deliberate divergence, and it is in the alpha: MilkDrop picks those
  values with a switch that matches only texture sizes 256, 512, 1024 and
  2048, while its own default makes that texture the window's width, so at
  any real size no case matches and the mode its source calls "constant and
  faint" draws fully opaque. The switch is widened to ranges here.
- **A custom wave's points start from MilkDrop's own seeds** · done on `main`.
  Found while reading the per-point loop for the item above
  (milkdropfs.cpp:2470-2478): MilkDrop seeds every point with `x` = 0.5 plus
  the wave's own sample, `y` = 0.5 plus the second sample, and the colour from
  what the wave's per-frame code left, then runs the point code. Ours seeded
  `x` with the sample's position, `y` with 0.5, and never re-seeded the
  colour, so a block that reads a channel before writing it carried the
  previous point's value: `a = a * 0.9` faded along the wave instead of
  applying once per point. Run through the engine's own equations across the
  corpus - twelve frames, six points a wave, both switch positions - 319
  presets (3.1%, and 5.0% of those that write per-point code) produce
  different points, and with the switch off none do. Of eight such presets
  rendered alone, four move visibly (means of 1.3, 10.0, 20.4 and 21.4 of
  255, up to 58% of pixels past 8) and all eight are pixel-identical with the
  switch off. On the 900-preset sample no preset changes class at 960x720.
- **The mesh's `q` writes stay in the mesh** · done on `main`. MilkDrop copies
  `q1`..`q32` into a second set of slots when the per-frame code finishes
  (milkdropfs.cpp:649-650); the per-vertex code writes that copy, while the
  waves and shapes drawn in the same frame read what per_frame left. We kept
  one pool, so a preset whose per_pixel writes `q` - 155 of them, 1.5% -
  handed the mesh's last value to its own waves and shapes. Run through the
  engine's equations across the corpus, with the mesh nodes evaluated between
  the frame code and the wave and shape code, 5 presets produce different
  output and none do with the switch off; four of the five differ on screen
  when rendered alone, one of them over 75% of its pixels. No preset changes
  class on the 900-preset sample.
- **A shape's side count, texturing and blending come from its equations** ·
  done on `main`. MilkDrop registers `sides`, `textured` and `additive` as
  input/output variables of a shape's per-frame code (state.cpp:491-495) and
  reads all three after running it (milkdropfs.cpp:2171-2176, 2205); the file
  value is only where they start. We read the file and never looked again, so
  53 presets that switch additive blending per frame, 8 that switch texturing
  and 4 that drive the side count were frozen at their first value - the same
  gap `thick` had. The side count is truncated and clamped to 3..100 after the
  equations, as the source does. On the 900-preset sample at 960x720 one
  preset changes class, and rendered alone in both trees it is identical -
  that flip is the picture it inherits from the preset before it in the run,
  not this change. The legacy run is identical byte for byte.
- **`hue_shader` gets the colour MilkDrop sends** · done on `main`,
  corrected in #580. MilkDrop builds four corner colours every frame and uses
  them in two ways. Every composite shader gets the full colour as
  `hue_shader`, whatever the preset's `fShader` says - the D3D11 and the D3D9
  code both note "since we don't know if shader uses it or not"
  (milkdropfs.cpp:4122) - and `fShader` scales it only in the shader MilkDrop
  writes for a preset without one. The fixed composite mixes the colours
  towards white by `fShader`, skips them below 0.001 (milkdropfs.cpp:
  3857-3884; the default is zero, state.cpp:548) and draws its quad with them
  as vertex colours (3940-3946). The first version of this change (16
  September) took the fixed composite's rule for the shaders too: with
  fidelity on, the 914 presets whose composite shader reads `hue_shader` and
  leaves `fShader` at zero lost their colour, and 36 got part of it. #580 gave
  the full colour back and found the shader corners mirrored top to bottom as
  well. The fixed composite applied no colour at all before this change; the
  631 presets without a composite shader that ask for a non-zero `fShader`
  got the tint here and kept it, and #580 takes its amount from the file
  instead of per-frame values and draws it as MilkDrop does.
- **Motion vectors sit where MilkDrop puts them and point where it points** ·
  done on `main`. Four differences in one field (milkdropfs.cpp:1172-1320):
  the count is truncated with its fraction widening the grid spacing, and the
  caps are 64 across but 48 down, where we rounded and capped both at 64; the
  grid runs from one edge of the screen to the other at `(i + 0.25) / (n +
  fraction + 0.25 - 1)`, where we centred it in half-cells; a trail shorter
  than one texel is stretched to one texel, where ours could vanish; and the
  segment runs from the point to where that point's content came from, where
  ours drew the mirror image of that - the whole field pointed the wrong way.
  884 presets (8.6%) draw them. Measured at 960x720, two presets changed a
  recorded value and one crossed into frozen at 8.1e-5 movement; of six
  presets that really draw vectors, five differ when rendered alone - means of
  3.4, 38.1, 49.7, 51.2 and 158.2 of 255, the last one over 95% of its pixels
  - and all six are identical with the fidelity switch off, whose run is also
  identical byte for byte.
- **A textured shape samples the window MilkDrop samples** · done on `main`.
  MilkDrop places a shape's corners at its own angle but does not turn the
  window it reads from the previous frame with them (milkdropfs.cpp:2198-2200):
  the texture angle is `tex_ang` alone, and the horizontal coordinate carries
  the aspect correction the vertical one does not. We added the shape's `ang`
  to the texture angle, so a turning shape dragged its image around with it,
  and we left the aspect factor out, so at 16:9 the window was 1.8 times too
  wide. 64.1% of the corpus draws a textured shape and 3,388 presets (32.8%)
  turn one. Measured on the 900-preset sample at 960x720, three presets
  changed a recorded value and one went from frozen to live; six textured
  presets rendered alone in both trees show five moving (means of 0.1 to 21.1
  of 255, up to 67% of pixels past 8), and all six are pixel-identical with
  the fidelity switch off.
- **The layer releases its WebGL context when it closes** · done on `main`.
  It deleted its GL objects one by one but left the context to garbage
  collection, and until then Chromium counts it as active; past the limit it
  drops the oldest context, which belongs to a layer or effect chain still on
  screen. Measured in an Electron page with one live WebGL2 context open while
  the layer was created, drew two frames and was disposed 40 times: before,
  the warning "Too many active WebGL contexts" came on the 16th and the live
  context was lost; now there is no warning, the live context survives, and
  all 40 disposed contexts are released at once. A disposed layer no longer
  draws, and three GL objects missing from its clean-up list — the textured
  shape buffers and the flash-limit program — are deleted too. Checking the
  other WebGL layers turned up the same gap in the Studio shader background,
  which had no `dispose` at all: the same measurement lost the live context on
  the 16th cycle, and now it releases its context like the rest.
- **The panel preview's demo signal gets broadband audio** · done on `main`.
  With MilkDrop's own band chain the demo's three low sines moved little more
  than `bass`. Measured at 45 FPS through the panel's own frames, `mid` stayed
  between 0.64 and 1.38 and `treb` between 0.66 and 1.30 - those are the
  8-bit quantisation noise against its own long average, not the music -
  while `bass` swung from 0.52 to 2.24. The panel now plays the waveform the
  900-preset render measurement plays: kick, snare, hi-hat, a bass line and a
  pad, from one shared file both read, so what the preview shows comes from
  the sound that was measured. On the same window `mid` runs 0.38 to 10.5,
  `treb` 0.25 to 11.4 and `bass` 0.44 to 4.11. The frame carries the two
  channels as well, so the Goniometer draws an area in the demo instead of a
  line, and the spectrum curve is untouched - it already shared the beat grid.
  The signal is defined before zero too: the panel asks for its first frame at
  time zero, where the recipe used to index past the start of its note table
  and hand back silence. Moving the recipe out of the measurement script
  changed nothing there - 2,459,200 samples identical byte for byte, and the
  900-preset run identical in both modes. The `--shots` screenshot generator
  still builds its own frame from three low sines; the README's two MilkDrop
  images no longer come from it — they are rendered with this signal by the
  item below.
- **Five MilkDrop presets of our own, in the application** · done on `main`.
  The engine has been here since v3.1.2 and the application shipped with one
  fallback preset: until you found a `.milk` pack and imported it, nothing on
  screen showed what any of this work does. Five presets now ship in the
  build, written in this repository, each a different kind — *Kutup Işığı*, a
  flowing nebula whose warp field opens and closes on the bass; *Erimiş
  Altın*, the loud one, with fast warp, thick polygons, a 48×36 motion-vector
  grid and cold lightning over a hot field; *Dingin Halkalar*, slow and
  nearly black, a few rings breathing with one dotted wave; *Sonsuz Tünel*,
  the classic flow with a radially exponentiated zoom and a core burning at
  the end of it; and *Nabız Örgüsü*, the graphic one, squares jumping on the
  beat between two spectrum waves over the weave the motion vectors leave.
  They live in code (`src/shared/presets-milkdrop.js`), not in the preset
  store: copied into `userData` they could be deleted by accident and an
  upgrade could leave a second copy of each. They register through the same
  built-in pool the 42 shaders use, so the panel, the layer picker and auto
  advance all see them without knowing they are different — auto advance
  reads `byKind('milkdrop')`, and that is now non-empty on a fresh install.
  The panel shows them with a *yerleşik* badge instead of a delete button,
  because a built-in has no file for `deletePreset` to remove and the row
  would come back on the next refresh. With no preset chosen the engine now
  draws the first of them rather than the minimal fallback, which stays as
  the last resort for a page that does not load the module.
  9 tests: every preset compiles with no errors, writes both `per_frame` and
  `per_pixel`, draws at least one shape or wave, and keeps its decay under
  0.99 — the first drafts saturated to white within a second at 0.982, which
  is the failure this bound is drawn around. The ids are `md_caya_*` so they
  cannot collide with the store's `md_<random>`, and they survive
  `safeName`'s character filter. Loading the module twice does not throw, the
  way `registerBuiltin` does on a duplicate id.
  The README's two MilkDrop images are regenerated from these presets: the
  still from *Kutup Işığı* at 1600×900, the animation from *Sonsuz Tünel* at
  760×428 and 11 fps, both rendered by the real engine on a real GPU with the
  shared demo signal, and the animation given the two-pass palette because a
  single pass bands visibly. The pictures they replace were rendered from
  corpus presets — other people's work, displayed in our README, which was
  the one place a third-party preset was actually being published.
- **Shader `vol` and `vol_att` as MilkDrop computes them** · done on `main`.
  The shader header maps them to the fourth component of the bass/mid/treb
  constants (include.fx:62, :66), and the line that fills it is a comma
  operator (milkdropfs.cpp:3732-3733): a shader's `vol` is a third of `treb`
  and `vol_att` a third of `treb_att`, not the three-band average the engine
  passed. 96 presets (0.93%) read them in a shader. Three of them rendered alone
  changed picture with the switch on while the value reaching the shader matched
  MilkDrop's formula on every frame, and stayed identical pixel for pixel with
  it off. The same change stopped copying `vol`, `vol_att`, the mesh size, the
  aspect pair and the pixel size into custom waves and shapes, where MilkDrop
  does not register them: run through the equations with the switch on and off,
  19 presets (0.18%) draw a wave or shape differently, every one because a shape
  reads a `vol` the per-frame code assigned for itself. On the 900-preset sample
  no preset changes class in either mode — 881 render a live image with the
  switch on, 862 with it off, as before.
- **The default wave's green and blue stay in order** · checked on `main`, no
  change on screen. The pinned source writes the default wave's green from
  `cb` and its blue from `cg` (milkdropfs.cpp:3101-3102), and this was put off
  three times because the vertex struct was not at hand. It is plain floats in
  RGBA order (support.h:71-75), so that fork does draw the two swapped — but
  the fork is a D3D11 port, and the D3D9 code it was ported from sets the
  colour in one call, `D3DCOLOR_RGBA_01(cr, cg, cb, alpha1)` (mvsoft74/BeatDrop
  53d83ee, milkdropfs.cpp:3225), a line the fork still carries as a comment in
  every wave mode. The swap came in with the port. The engine already draws in
  order; a test now pins it in all eight modes.
- **Layers hidden under MilkDrop are no longer drawn** · done on `main`. The
  rest of item 8. With the layer stack off, the scene still builds the
  background, and every frame drew it under a MilkDrop layer that covers the
  canvas with an opaque picture — the engine copies from a context created
  with `alpha: false`. Nothing showed, so this was a cost, not a glitch:
  measured in an isolated copy at 1920×1080 with the frame-rate cap off, a 2D
  aurora background took ~0.47 ms a frame and the WebGL gradient ~0.17 ms.
  A layer now covers what is under it only when its engine says its last
  frame covered the canvas (`covers()`, MilkDrop for now; a resized canvas or
  the engine's fallback text does not count), its blend is normal, its
  opacity full, it has no transform, mask or per-layer effect, and the audio
  is ready — without audio a visualizer layer clears its canvas that frame.
  Covered layers are skipped on both drawing paths, their canvases are hidden
  so the compositor skips them as well, and a layer is drawn again in the
  same frame it is uncovered. When the lights sample the background's
  colours, the background keeps drawing, or they would read a frozen frame.
  The same measurement afterwards, alternating new and old: 253.6/260.7 fps
  against 246.2/246.6 over the gradient, 264.8/266.9 against 234.8/238.5 over
  aurora. Export composes through the same path and is unchanged: MilkDrop
  over aurora exported on the commit before and after matches frame for
  frame, 60 of 60, each tree twice. One thing does change: a background that
  builds state frame by frame stops while covered and resumes from there when
  uncovered, rather than from where it would have been. The item's other
  point, the MilkDrop section hiding itself, was
  already gone: it has had no visibility condition since b6ef117. 6 tests;
  9 of 9 mutations caught.
- **The README's pictures hear the same sound as the preview** · done on
  `main`. The last place with its own signal was the `--shots` generator: its
  time data was three low sines, 4, 6 and 12 cycles per 2048 samples, the
  same narrow band the panel's demo lost in the item above, and the level
  every mode reads is that data's RMS. It now takes the time data and both
  channels from `src/shared/demo-audio.js`; its spectrum curve stays, with
  the hi-hat moved to the signal's eighth notes. Regenerating the pictures
  turned up three faults in the generator, all fixed: the four broadcast
  scenes came out without their logo, because the logo was written over the
  finished scene and never reached the template's logo layer — it now goes
  in through the base, the way a user's own logo does; the text scene carried
  a faded title from the scene before, captured 2 s into a 2.5 s transition —
  scene transitions are off while shooting; and a full run would have
  overwritten the two MilkDrop pictures, which were made separately from our
  own presets, so it now skips them unless `--only` names MilkDrop. 21
  pictures are regenerated from a fresh profile. Two are not: the shared
  signal is quieter (RMS −16.4 dBFS against the old −12.8), the tunnel's
  brightness follows loudness, and its still and animation came out 58% and
  42% as bright. They keep the previous render until the demo's loudness is
  settled; changing that would move the MilkDrop measurement's baseline.
  5 tests; 9 of 9 mutations caught.
- **Sprites from `milk_img.ini` (#577)** · done on `main`. The last item of
  this issue. MilkDrop 2 overlays images during a show, each defined in
  `milk_img.ini` with an image, init and per-frame code and a colour key, and
  launched by number (plugin.cpp:6695-6868, texmgr.cpp, milkdropfs.cpp:3286).
  The behaviour was written down from the source and the sample ini's own
  documentation first, and the code built from that description.
  - **What it does.** Up to 16 at once; a full set drops the oldest. The
    outputs start from MilkDrop's defaults, init runs once before the frame
    inputs exist, and every value persists from frame to frame. The five
    blend modes are 0 blend (the image's alpha ignored), 1 decal,
    2 additive, 3 srccolor and 4 colour key; the key makes exactly matching
    pixels transparent black at load. Tiling repeats from the centre, flips
    swap the corners, and `done` draws a last frame before the sprite goes.
    With `burn`, on by default, the sprite is also drawn into the feedback
    buffer, so it leaves its image and flows with the preset. Sprites are
    drawn over the composited picture and before the flash limiter, so a
    flashing sprite is limited too (#588). An image shared by several
    sprites is one texture, freed when its last sprite goes.
  - **Where the source overrides its documentation.**
    - `progress` is the preset transition's progress, not the preset's.
    - Positive `rot` turns clockwise on screen.
    - The width normalisation comes after the translation, so on a wide
      screen the y position scales with it too: the visible range is
      y = 0.5 ± 0.5·H/W, 0.22..0.78 at 16:9.

    The D3D11 port the rest of #560 was checked against comments out the
    kill on `done`; the D3D9 code kills.
  - **One deliberate divergence.** MilkDrop corrects for a 4:3 feedback
    texture and undoes that correction, but it undoes it every frame and
    applies it only on the last. On a wide screen the sprite is stretched
    vertically by (W/H)/(4/3), while its imprint is not. The feedback buffer
    here has the window's aspect, so neither step is applied.
  - **Launching.**
    - Choose the file in the MilkDrop panel (it lives outside scenes) and
      launch from its list, from MIDI and OSC mappings (every defined sprite
      is a target), or with MilkDrop's own keys in the visualizer window.
    - Main re-reads the ini on every launch, as MilkDrop does, and sends
      the command with a seed to every engine: visualizer windows,
      Spout/Syphon, the web output and the panel preview.
    - The page asks for the image by an opaque key. Its path never leaves
      the main process, and the web route is behind the token.
    - MilkDrop loads the image before the sprite starts. Here the load is
      asynchronous, so the launch waits for it, up to 5 s, keeping the
      order of later commands. Measured: without that, a sprite that died
      after eight frames never showed.
    - TGA, DDS, PPM and DIB, which MilkDrop also read, are reported as
      unsupported.
  - **Measured.** In the GPU self-test, a red decal sprite fills the centre
    ([255,0,0]) and is gone after remove-all. In an isolated copy with three
    displays, the web output, Spout and the panel preview:
    - all six drew the probe image at 5 of 5 sample points;
    - a sprite placed with `rand` sat at the same x/y on every engine;
    - remove-all cleared them all;
    - an unknown key got 404, and a request without the token got 401;
    - a burnt sprite's image stayed exactly where it was after the sprite
      died, and not mirrored.
  - **Tests.** 37 tests; 16 of 16 mutations that change behaviour are
    caught. Two more mutations did not change behaviour:
    - one showed a network-path check that the driveless-root rule
      already covers, and the check was removed;
    - the other, DELETE outside sprite mode, is already stopped by a later
      check.

Audio:
- **Both channels reach the visuals (#566)** · done on `main`. Found while
  planning the waveform item above: the capture helper averaged left and right
  into one channel before anything else saw them. Stereo width sat at 0 and
  correlation at 1 for every song — both are modulation sources — and the
  Goniometer, which the README calls a stereo phase scope, drew a vertical line.
  Each frame now carries the left and right channels next to the mono mix,
  which is computed exactly as before, so the spectrum, the bands and MilkDrop
  see the same numbers; the analyser gets both channels, the Goniometer
  draws left against right, and MilkDrop's waveforms read them with the switch
  on (the waveform item above). The web overlay receives them appended after its
  existing payload, so a page from an older build still reads its frame; the
  exporter decodes both channels of the file; screenshot mode and the MilkDrop
  render harness send a stereo signal whose mid channel is the old mono one.
  The self-test fails if a frame from the helper arrives without both channels;
  it passed with 4,637 frames and none missing them, and the export self-test,
  whose tone is now stereo with different channels, exported all three scenes
  with no black frames. With the harness sending stereo and the engine
  unchanged, all 900 sampled results are identical to the previous run, with
  MilkDrop Fidelity on and off.

Streaming and transparency:
- *Shipped early, in v3.1.4:* the overlay keeps a background effect and keys
  out its dark areas, following the app's Transparent Background switch, and
  switching it re-creates open visualizer windows.
- **Two copies at once (#564)** · done on `main`. Development, installed and
  portable builds share one settings folder with no lock, and two copies
  overwrote each other's settings. A second copy now asks at start-up and names
  the copy already running; while more than one runs, every copy's panel says
  so; and a copy that finds `settings.json` changed by someone else stops
  writing over it and asks whether to load that file or keep its own — which
  also covers older versions and hand edits. Verified with three copies on one
  isolated profile: 30 of 30 checks, from the start-up question to the load and
  keep choices and the warning clearing when a copy closes.
- **An overlay diagnostics card (#565)** · done on `main`. `?debug=1` on the
  overlay address shows the connection and its attempts, whether and when the
  configuration arrived, audio frames per second and the age of the last one,
  the page's frame rate and canvas size, the transparency in use, the version
  that served the page and the last error, a script that failed to load
  included. The self-test opens the overlay with the card on every run and
  checks what it reports; checked by hand connected, with a script removed, in
  English, and with the application closed.

Performance (#621):
- **The visualizer no longer slows down as settings grow** · done on `main`.
  Reported in use: with Auto VJ or MilkDrop on, the app got slower over time.
  Measured on a copy of the reporter's own 842 KB settings file (saved scenes,
  MilkDrop library records): the visualizer drew 33 fps on a 74 Hz display,
  and 87% of its CPU time went into one function. Every frame, every layer
  with its own settings merged them into a deep copy of the whole
  configuration — scenes and library records included — so each saved scene
  and each rated preset made every frame dearer. The classic, layer-less
  path paid it too. Only the sections a layer overrides are merged now; the
  result is the same (the tests compare it with the old code). Same file:
  74.6 fps, the window idle 80% of the time. An eight-minute MilkDrop
  auto-cycle (a new preset every 4 s) over the reporter's 10,369-preset
  library then held 73.1-75 fps with the heap flat at 190 MB; 4 of 36,206
  frames took over 50 ms.
- **The panel no longer lays itself out every frame** · done on `main`. The
  level meters animated their width, which re-ran layout and re-measured the
  scene list's and the cards' scrollbars on every frame, and a value was
  rewritten 30 times a second even when unchanged: the panel's main thread
  spent 2,206 ms of every 5 s working, now 839 ms, and layout per frame is gone.
- **Smaller costs in the same measurements** · done on `main`. Settings writes
  are coalesced: while a slider was dragged the file was rewritten
  synchronously about 18 times a second; it is now written once within
  300 ms and flushed on exit (main-thread round trip during a drag, p95
  15 → 12 ms — the rest is carrying the configuration itself between
  processes). A layer canvas thrown away by a scene or Auto VJ change now
  frees its memory at once instead of waiting for garbage collection.
- **One broken layer no longer takes the frame with it** · done on `main`.
  A soak on the same settings with exceptions counted found the particles
  visualizer throwing on every frame in the theme colour (a name that was
  never defined), 886 times in four minutes while Auto VJ had it on screen.
  A throw left the layer loop, so every layer above it, the effect chain and
  the lights were skipped in those frames. The name is fixed, and a layer
  that throws is now skipped alone and reported once per kind and type.
  Every visualizer in all three colour modes and every background were then
  drawn in the app with exceptions counted. One more turned up, now and then
  and only during a scene change: a layer canvas of zero size reached the
  compositor, which the browser refuses with an exception — the same frame
  loss. A canvas thrown away by a scene change drops to zero size since the
  memory fix above, and one made before the window has its size is born at
  zero. The compositor, layer masks and layer effects now pass over a
  zero-size canvas; there is nothing on it to draw.
- **MilkDrop equations take a third less time** · done on `main`. On the
  reporter's own preset (per-pixel code with three `pow`/`acos`/`sin`/`cos`
  groups, run on a 64x48 mesh) the equations took 9.5 ms a frame; now
  6.6 ms. Over 200 corpus presets the average went from 1.05 to 0.63 ms,
  which more than pays back what the MilkDrop-exact arithmetic of #580
  added. Four changes, none of them changing a result: the round-toward-zero
  step is one multiplication instead of a trip through typed arrays (bits
  only for subnormals); `+ − ×` read plain variables and numbers directly
  instead of through a call each; common functions (`sin`, `cos`, `pow`,
  `min`, …) get call sites of their own that the JavaScript engine can
  inline; and a mesh point no longer looks its variables up by name. Old
  and new engine were run side by side over all 10,347 corpus presets,
  fidelity on and off — frame, mesh, wave and shape outputs are identical
  to the bit.
- **A MilkDrop layer sets up faster** · done on `main`. Auto VJ builds a
  new MilkDrop engine each time it switches a layer to MilkDrop, and that
  frame was measured (reporter's settings, warm runs) at about 130 ms, 95
  of it in the GL setup and 41–47 of those regenerating the six noise
  textures in JavaScript — the same pixels every time, since the
  generator always starts from the same seed. They are now generated once
  per page and only uploaded per engine: noise 4–7 ms, GL setup ~50 ms,
  the setup frame 80–120 ms. *Not done:* the rest of that frame is the
  WebGL context itself, the render targets, the seven fixed programs and
  the first preset's shaders; keeping one engine alive across Auto VJ
  switches would remove it but ties the engine to a canvas the layer
  stack disposes.
- *Not done:* the panel still sends the whole configuration on every change,
  so a very large settings file still costs some IPC per change; on the
  measured machine this no longer shows as a dropped frame, and splitting the
  configuration is a larger change than the measurements justify.

Panel layout (#622):
- **The Layers card lists layers, and opens the one being edited** · done on
  `main`. Every layer showed all its settings at once: on the reporter's
  six-layer scene the card was 4,356 px tall, four screens of scrolling before
  the next card. Layers now arrive collapsed; each row shows the kind, the
  source, the blend mode and the opacity, and opens on a click (remembered on
  this machine, not in the settings file). An open layer lays its controls out
  in columns sized to the card, and its five sub-sections are a tab strip
  instead of five folded headings at the bottom. The same scene's card is
  612 px with everything collapsed. A newly added layer opens.
- **Rows no longer squeeze their labels** · done on `main`. A drop-down next
  to its label took the whole row and sat 7 px lower, breaking labels over two
  lines ("Image / Source"); it now takes most of the row beside a one-line
  label, in every card.
- **Cards fill the columns** · done on `main`. Cards were laid out row by row,
  so a short card beside a tall one left a hole under it, and a half-width card
  alone between two wide ones left half the row empty (Art-Net, Tempo and Auto
  VJ, My Color Presets). Cards now stack under the shortest column in order,
  re-measured when a card grows, and a lone half-width card takes the full
  row. Where only two cards sit side by side, the shorter one still ends
  first — there is nothing to put under it.
- **Preset tiles end their rows** · done on `main`. The colour preset groups
  hold 10 and 6 tiles and the grid gave 9 columns, so every group of 10 left
  its last tile alone on a new row; the column count is now one of 4, 6, 7, 8
  or 10.
- Checked by screenshots of every category at 1100, 1300, 1600 and 1900 px
  wide, in Turkish and English, with the reporter's settings.

Icons and top bar (#665):
- **Our own icons instead of emoji** · done on the branch.
  - **The problem.** The panel, the visualizer window's own controls and the phone remote used emoji and Unicode pictographs as icons (💾 📤 🗑 ⚠️ ⏭ …): about 350 code lines in 30 files, plus their dictionary entries. They drew in the system's colour emoji font, so they ignored the panel's colours and looked different on each system. Some (⏸ ⏹ ⏭) fell back to colour emoji while others (▶ ■) drew as text, so one toolbar mixed two styles, and an emoji made its button taller: "Open" was 34 px and "Close" beside it 32 px.
  - **The set.** 119 line icons drawn for this application in `src/shared/icons.js`: a 24 grid, one stroke weight, round ends, `currentColor`. Each icon is only path data, so the same definition draws as SVG in the page and through `Path2D` on the timeline's canvas. The panel, the visualizer window, the phone remote and the web overlay all load it.
  - **How it is used.** A button names its icon (`icon: 'save'`) and keeps its text in its own text node, so the dictionary still matches the whole label. Buttons whose state changes (Open / Apply displays, Blackout, play / pause, favourite, lock) swap icon and text together. Status lines (audio capture, export, recording, lighting, Auto VJ) take their icon from their state, not from a character in the text. A drop-down option cannot hold an icon, so options lost the glyph.
  - **Dictionary.** 174 keys started with a glyph: 142 lost it, and 32 then matched an existing key with the same meaning and were removed. About ten more were edited by hand: help texts that named a button by its emoji ("press 🔄 Refresh Devices") now name it by its label. The rules that translate counted status lines were rewritten without the glyphs.
  - **Kept as text on purpose:** arrows inside sentences (→ ← ↑ ↓), ♩ for a beat and ▮ for a bar in the clip cells, fractions and ×.
  - A test fails if a UI file gets an emoji outside a comment again, if code names an icon the set does not have, or if the dictionary gets a duplicate key.
- **The Displays picker lines up with the top bar** · done on the branch. Its label sat above it and pushed the picker about 8 px below Open / Close / Blackout; the label now sits beside it.
- Checked with screenshots of Scene, Audio, Control (timeline, Clip Deck, performance view), Library, MilkDrop and the search results in Turkish, Control in English, the floating window's bar and the phone remote at 375 px. A script opened every category and found no unknown icon and no glyph left in Turkish, and no untranslated text in English; the smoke run's English scan passed.

Stabilisation (#695):
- **Small fixes found with real settings** · done on the branch.
  - Flip Horizontal / Vertical on a layer passed its options in the callback's place and threw "onAfter is not a function" on every click; the reset button did not appear either.
  - The Layers panel wrote `false` into the empty layer-stack flag while drawing, so a new install showed "1 change" on Scene. The panel now reads the flag the way the renderer does and leaves it alone.
  - "Basla Nabız" is "Bas Nabzı" again in the four places it appeared.
  - MCP was synced on every settings push, about 18 times a second while a slider moved, and tried to delete its endpoint file each time while off. It now syncs when the switch or port changes; a busy port is retried at most every five seconds.
  - The MCP file tools take only an absolute local path with the matching extension: `.mp4` for an export, `.json` for settings, `.jpg` / `.jpeg` for a snapshot. Before, a client in Write mode could leave a `.bat` anywhere, and ffmpeg would also have sent an export to `tcp://` or `pipe:`.
- **The chosen display survives a new display id** · done on the branch. Windows gives a reconnected display a new id. The saved selection matched by id only, so it came back empty and Open did nothing — the reporter's saved display was gone this way. The selection now keeps each display's position, size and primary flag. A lost id is matched by position and size first, then by size when only one display has it. If nothing matches, the primary display is chosen. A first start selects the primary display. A selection the user emptied on purpose stays empty, and Open then opens the Displays menu with a note instead of doing nothing.
- **A click keeps its control in place** · done on the branch. Measured with a copy of the reporter's settings and real mouse events.
  - **Anchor.** The panel redraws the whole category and put the clicked control back by reading the focused element. Every switch input was `display: none` and never took focus, so the anchor was empty: turning "Use Layer Stack" on or off moved the switch about 1,260 px off screen. The panel now remembers the element under the last pointer or key press, and falls back to the first fully visible control. The switch stays where it was clicked; the page scrolls by the height of the cards that appeared above it.
  - **Switches can take focus.** Their input is now invisible but focusable, so the anchor works and the keyboard reaches them, with a focus ring.
  - **Background redraws wait.** MCP and phone edits, preset changes, the lyrics library, the lighting device poll and the WebGL fallback note redrew the category directly, even while a slider was being dragged. They now redraw only when the category that shows the data is open, at most once a frame, and after the mouse button is released.
  - Opening a fold still moved a card in the other column by up to 916 px. That was the masonry grid; see the next entry.
- **Stable card columns instead of the masonry grid** · done on the branch. The 4 px masonry grid from #622 placed each card from its height. A card that opened or closed moved the cards after it into other columns, and a shrinking card kept its old span until the next full redraw, so the gap closed all at once. Now a wide card is its own row and the half-width cards between wide cards form a band. The band has as many columns as the window allows, never more than it has cards: one card takes the full width, two share it. Each card goes to the shortest column once and stays there while the category and the column count stay the same. A card that grows only pushes the cards below it in its own column. Measured with the reporter's settings: opening the LFO fold moved another card by 916 px before and 0 px now, and the Dynamic Theme switch by 264 px before and 0 px now. Checked with screenshots of every category in Turkish and English at 1484 px, Output and Library at 1100 and 1900 px, and Control with the timeline and Clip Deck switched on.
- **Moving a slider no longer stalls the app** · done on the branch. Measured with a copy of the reporter's settings (about 640 KB: 22 scenes take about 330 KB, the MilkDrop tags about 290 KB) and the Spout window as a receiving renderer off screen.
  - **The problem.** While a slider moved, the panel sent the whole configuration about 18 times a second. Each send cost the panel about 15 ms, and the main process copied it again to every visualizer window, the Spout window and the stream. The main process answered in 14–19 ms (95th percentile 34–42 ms) instead of 0.3 ms, the Spout window dropped frames (worst 33–66 ms), and the panel had 14–17 long frames in three seconds. With three displays, OBS and the floating window open, every extra window adds another copy.
  - **Only what changed.** During a drag the panel sends only the top-level keys that changed (`patch-config`). The scenes, the MilkDrop library and the colour presets are never compared or sent in a patch. 700 ms after the last change the whole configuration goes once more, so anything a patch missed still arrives. A click, a removed key, a blackout and the first send after an outside change always send everything. The main process merges a patch only onto a full configuration and skips unsafe keys. Windows and the web pages apply a patch only after their first full configuration.
  - **Visualizer windows no longer receive the scene list or the colour presets.** Only the panel and the phone remote use them.
  - **The Spout window was restarted on every settings push.** Each restart sent it the whole configuration again and read the lyrics library from disk. It now restarts only when its own settings change.
  - Measured after: the main process answers in 0.3 ms during a drag (95th percentile about 16 ms), the Spout window drops no frame (worst 16.8 ms), and the panel has no long frame. The saved file still holds all 22 scenes and 9,734 tags.
  - **The settings file is written once a drag ends.** It was written every 300 ms while a slider moved: about 640 KB of JSON, synchronously, in the main process. It is now written 300 ms after the last change, and at most 2 s after the first unsaved one, so a long drag still saves. A pending write is still flushed on quit. With this, the main process's 95th percentile during a drag fell from about 16 ms to 10–14 ms.
  - **The MCP preset poll is a slow fallback.** With MCP on, the panel asked for preset changes every 400 ms, and each request listed the preset folder (about 10,000 names) in the main process. The main process already broadcasts after every MCP request and when the folder watcher sees a change, so the poll now runs every 3 s and not while the window is hidden.
  - **Logo and cover glow no longer reallocate every frame.** The audio pulse changes the picture's size every frame, and the glow's two scratch canvases were resized each time. They now only grow, with some headroom, and only the used area is drawn. With a pulsing logo at 1080p a frame took 0.56–0.76 ms before and 0.26 ms after. Compared pixel by pixel with the old code in the same page: only the soft halo differs, by at most 7/255, because the GPU blur works slightly differently on a larger canvas.
- **Review pass** · done on the branch. A script added every layer kind with the reporter's settings, opened every layer and tab, and changed every switch, slider, list and segment in every category. That was 423 controls on Scene alone, with errors collected in the panel and in the Spout window. It found no error. After all the changes, the panel, its preview and the Spout window held the same 22 layers in the same order. Two small bugs were found while reading code:
  - After a language switch, display names stayed in the old language ("Display 1 (Primary)" in Turkish), because the panel asked for the display list before it told the main process the language.
  - With Follow the Playing Track on, lyrics matching normalised the whole lyrics library every frame, for every text layer on every screen. The result is now kept while the library, the track and the match mode stay the same.
  - A visualizer or background layer without its own value is drawn with the scene's value: the renderer merges the scene's visualizer or background with the layer. The panel showed the factory value instead, so a layer could show "Colour Theme" in the panel while it drew a rainbow. The panel now shows the value that is drawn; a reset still returns to the factory value.
  - The OBS overlay page was checked with the new patch protocol: during a drag it received each change, then the full configuration, and kept the 22 scenes the phone remote needs.
- **Copyright notice in every source file** · done on the branch. Every JavaScript, CSS, HTML, C#, C++, shell and NSIS file under `src`, `scripts` and `native` starts with the same notice: Çağan Turgut (CaYatur), CaYaDev, cayadev.com, the repository and `SPDX-License-Identifier: MIT`. In HTML it follows the doctype, in the shell script the shebang. A BOM and the line endings of each file are kept. JSON, `binding.gyp` and the `.csproj` files are manifests and have no notice; tests have none either. LICENSE, both READMEs and `build.copyright` (the copyright in the Windows file properties and the macOS bundle) name the same holder. The native code was checked first: it uses only the public WinRT, WASAPI and N-API interfaces, and the SMTC helper follows the owner's own MIT project Windows-to-Android-Bridge. The Dynamic Lighting addon was rebuilt with the notice and compiled without warnings. A test fails when a new source file has no notice.
- **General check** · done on the branch. A last pass over the areas the earlier entries did not measure.
  - With two lyrics layers open in the panel, only the last one's clock advanced. Each Play / Pause / Stop row started its own timer and stopped the one before. One timer now paints every open row and stops when none is left.
  - The lock on a visualizer window's bar (after F11 to a window) changed the setting but did not save it. The panel does not send an outside change back, so the lock was lost at the next start unless something else was changed. It is now saved when it is clicked; checked with a copy of the reporter's settings.
  - The Lighting category's description named only Windows Dynamic Lighting, on every system. The category also holds OpenRGB and Art-Net, and macOS and Linux have no Dynamic Lighting card. It now names all three and says Dynamic Lighting is on Windows. Found by opening the panel as macOS and as Linux (the preload's platform patched in a throwaway copy) and listing every visible text and tooltip that mentions Windows, Spout, Syphon, Dynamic Lighting or the taskbar. Nothing else turned up: the Spout card falls back to its "not on this system" note from the main process, and the Dynamic Lighting card is hidden.
  - MCP told clients it was version 3.1.5-beta in its handshake, from a string typed into the code; after the release it would still have said beta. It now reads the version from the package.
  - **OpenRGB reconnected on every settings change.** Each push called `openrgb.start`. That closed the socket, connected again, listed every device and switched each one to its direct mode again. No colour went out while this happened. Measured with a fake OpenRGB server that speaks the protocol, and a copy of the reporter's settings with OpenRGB pointed at it: three seconds of slider drag and five clicks opened 46 new connections and sent 92 mode switches to two devices. With real hardware, each mode switch can reset the LEDs, which is a likely cause of the reported flicker. The connection is now made only when the output is switched on or the host or port changes; the device choice, brightness and rate are read from the current settings on every frame anyway. The same test now opens no connection and sends no mode switch, and the colour packets keep flowing. The panel's switch, host and port fields still connect at once. Refresh Devices now also retries the connection when it is down, so starting OpenRGB after the app no longer means waiting for the next retry. A pending retry timer is cancelled when a new connection starts, so it can no longer drop that connection a moment later.
  - **MCP kept up with the app only by hand, and had a permission gap.** Found while reading the MCP code line by line:
    - Writing a whole object fell through to the lowest write mode. A client in **Write** could replace the whole `stream` object (tokens, LAN) or `power` (Escape lock, protection), which need **Everything** and **Full**. Every top-level setting now has an explicit group, a path takes the strictest group below it, and a path the table does not know needs **Everything**.
    - Six tools were listed but not connected in the running app: `sv_get_analysis`, `sv_diagnose_audio`, `sv_repair_audio`, `sv_rotate_stream_token`, `sv_updates_download`, `sv_updates_install`. They now work. The repair restarts capture and leaves installing a missing component to the user, because that needs consent. Checked live through the MCP endpoint.
    - The mode and layer tools accepted any id; a wrong one left the screen empty, and a client had no way to learn the valid ids. They now check against the app's own mode catalogue, layer kinds and blend modes, and the new `sv_list_modes` lists them. A background layer added without a type started as `bars`; it now starts like the panel's Add Layer button. An existing test used the id `circle`, which does not exist; it now uses `circular`.
    - `mcp-coverage.test.js` fails when the app gains something MCP does not know: a top-level setting without a permission group, an effect missing from the MCP list, a layer field, a mode or layer kind MCP cannot set, a tool without Turkish and English text, a `ctx` member the main process does not connect, or a tool that throws on empty arguments. It also checks that the four copies of the scene keys agree. On the old code it fails in 8 places.
  - **Text and Now Playing colour modes were tied to the visualizer.** With the layer stack off, the Colour Mode on the Text and Lyrics card and on the Now Playing card wrote the visualizer's colour mode. The text is drawn as an overlay on the visualizer, so choosing Rainbow for the text turned the Bars rainbow too, and changing the Bars changed the text. The renderers already read the text's own mode first; the cards now write it, and touch the visualizer only when the text or Now Playing is the visualizer itself. The visualizer card keeps that case in step. Checked live: Rainbow on the text left the Bars red. The layer panel was already separate.
  - **The libraries copied the same file again.** Choosing a video, logo or lyrics file that was already in the library added a second entry, and for a video a second copy of the whole file. Video, logo and lyrics imports now compare with what is there (for video and logo: size, then a fingerprint of the first and last megabyte; for lyrics: the text) and skip a match. A choice that was skipped or could not be added (wrong format, empty, too large) was silent; the panel now says which. Checked live with the import dialog stubbed in the main process.
  - **Lyrics follow, checked live.** A silent, tagged track played in a browser registered with Windows media controls. The app saw title, artist, position and length, matched the lyrics file from the library, and the karaoke line advanced on time (75 % of the first line at 2.3 s). Pausing froze it mid-line (48 % of the second line at 4.4 s, unchanged 6 s later). A 720p30 CPU export of the same track drew the library lyrics at the same timing, with the title from the file's tags. Cancelling a 1080p60 export after 2.5 s reported cancelled, removed the partial file and left no ffmpeg process.
  - **F11 with the window lock on did not cover the screen.** Tested with real key presses on an opaque visualizer on a 1280×1024 display. With the lock off, F11 went to a 1280×976 window and back to 1280×1024 full screen. With the lock on, the way back left a 1294×983 window that Windows still called full screen: Electron cannot take a window that may not be resized into full screen. F11 is now handled in the main process: the lock is lifted just before full screen and restored when the window comes back, and a window that comes back the size of the whole display is fitted to the work area as Electron's own shortcut did. Checked again with real keys, lock on and off, and Escape still closes.
  - **Audio capture stayed dead after its helper exited.** If the capture helper crashed or was killed, the main process did not notice: it kept the source as "being captured", so choosing the same source again did nothing, the visualizer got no frames and the panel still said "Capturing". A selected device that was not present (an unplugged USB headset) ended the same way, with no reason shown. An unexpected exit is now reported, and capture is set up again after 1, 2, 5 and then every 10 seconds while something still wants audio; a successful start resets the wait. The panel says it is reconnecting, a missing device gets its own message, and a banner closed by the user does not reopen on every retry. Checked live by killing the helper three times (frames back after about 1 s each time) and by selecting a device that does not exist, then the default again.
  - **A camera layer encoded frames for nobody.** So that OBS can show a camera it does not open itself, a window with a camera layer turns the picture into JPEG every 80 ms and sends it to the main process for the stream server. It did this even with no stream overlay connected, and the main process threw the frames away: measured live, 62 frames (about 920 KB) in 5 seconds and about 5 % of a CPU core across the panel, GPU and main processes. A window now only gets to send frames while an overlay is connected, and stops when the last one leaves. Checked live with OBS Virtual Camera: no frames with no overlay, about 12 a second to a connected overlay, none again after it left.
  - **A lyric timing fix of the same length did not reach the screen.** Moving a line from `[00:12.34]` to `[00:12.35]` keeps the text the same length. The text layer cached the parsed lyrics under a key built from every 17th character and missed 17 of 18 such one-digit edits, so the screen kept the old timing. The library's change check looked only at the text's length, so the same edit saved in the lyrics editor never reached the windows at all. The text layer now compares the text itself, and the library check hashes the whole text. Checked live: a same-length edit saved in the library reached the visualizer window.
  - **Other websites could connect to the stream server.** A browser does not apply cross-origin rules to WebSocket connections. With Token Protection off, which is the default and the recommended setting for local use, a web page open in the user's browser while the stream server ran could connect as the phone remote. It could open and close the visualizer, switch scenes, change the settings the remote may change and trigger blackout. It could also read the configuration, the now-playing track and the lyrics library. The server now refuses a browser connection whose origin is not the server itself, and any request addressed to a name other than an IP address, `localhost`, the machine's own name, a single-label network name or a `.local` name. The configured video is no longer offered to other sites, and the token cookies are `SameSite=Strict`. The app's own overlay and remote pages, the addresses the panel shares, and clients that send no origin, such as OBS plugins and scripts, are not affected. The cost is that reaching the server through a public host name, such as a tunnel or reverse proxy, is now refused.
  - **A refused stream client could freeze the app.** When the server refused a connection (a wrong token with Token Protection on, or one of the new checks above) and the client then dropped the connection abruptly, the socket had no error handler. The main process raised an uncaught exception, and Electron's error box held the whole app until it was closed. Found live while testing the change above; the refused socket now has a handler.
  - **Any uncaught error in the main process froze the app.** Electron's default for an uncaught exception in the main process is a modal error box that holds the main thread until someone closes it. Audio frames stop reaching the windows, and the panel and the phone remote stop answering. In a live show nobody may be at the computer. The main process now logs the error to `main-errors.log` in the settings folder, with the file's size capped and nothing written when there is no error. The panel shows a short notice, at most once every 30 seconds for the same message, and the app keeps running. If the panel window is not up yet, as during start-up, the old error box is still shown, so a half-started app does not stay invisible. A smoke run counts any such error as a failure. Checked live: 50 errors thrown from a timer in the main process gave no error box, one notice in the panel, 50 log entries, and audio frames kept reaching the visualizer at the usual rate.
  - **Audio capture could stall without ending.** Once started, the capture helper sends a frame about 70 times a second, silence included. If it stayed alive but stopped sending, for example when the audio path hangs on the way back from sleep, nothing noticed. The visualizer stood still and the panel kept saying "Capturing". The main process now watches the frames after the first one arrives. If none come for 3 seconds, it ends the helper, and the restart added earlier in this round sets capture up again. A late watchdog tick, as after the main thread was busy or the computer slept, does not count as a stall: frames may still be waiting to be read. Checked with a simulated stall by suspending the helper process, not a real sleep. Frames stopped and came back about 4 seconds later, and the panel went from reconnecting to capturing.
  - **Closing the app during an export left a broken file.** Closing the panel while an export ran cancelled it and stopped ffmpeg. The partial file was meant to be deleted by a single 200 ms timer, but the app exited before the timer fired. An unplayable partial MP4 stayed in the user's folder: 4.7 MB in the live test. The file is now deleted once ffmpeg has really closed, with a few retries while Windows still holds the file. On quit, the app deletes what is left, waiting at most 1.5 seconds. Checked live: closing the panel 4 seconds into a 1080p60 export left no ffmpeg process and no file. Cancelling inside the app still deletes the file.
  - **The display could go to sleep mid-show.** Nothing in the app asked the system to keep the display on, and Chromium does not do so for a drawing canvas. Under a power plan with a display timeout, the output went dark when nobody touched the mouse. A new setting, **Keep the Display Awake While Visualizing** (Settings → Window), is on by default and can be turned off. While a visualizer window, per-display or floating, is open and not minimised, the app holds Electron's `prevent-display-sleep`, which works on Windows, macOS and Linux. The hidden Spout window and exports do not count. It is released when the window closes or is minimised, when the setting is turned off, and on quit. On Windows a full-screen window that is restored from the taskbar sends `focus`, not `restore`, so the app re-checks after those events and every 30 seconds while a window is open. `sv_set_power` sets `keepAwake` over MCP. Checked live on Windows: held while open, released when minimised, held again when restored, released when the setting was turned off, held again when it was turned back on, and released on close; the floating window behaved the same. macOS and Linux use the same Electron call and were not tried on a device.
  - **The phone remote's numbers were not range-checked.** The remote may change a short list of settings, and numbers were written as sent. A frame-rate cap of `0.01` left the output on one frame about every 100 seconds, and a smoothing value above 1 is outside what the analyser accepts. The fixed numeric paths now have safe ranges, with upper limits matching the panel's extended ranges. A frame-rate cap is 0 (match the display) or at least 10. Non-finite numbers are refused. Checked live through a remote connection: `0.01` became 10, `1.5` smoothing became 0.99, opacity `7` became 1, and 60 stayed 60.
  - **A device that kept dropping out was restarted every few seconds.** The capture restart reset its wait as soon as capture started again. A device that started and then failed every time, whether it stalled or exited, was set up again about every 4 seconds for as long as it kept failing. The wait now resets only after capture has run for 15 seconds, so a device that keeps failing is retried after 1, 2, 5 and then every 10 seconds. Checked live by suspending each new helper as soon as it started: the gaps grew from about 6 to 5, 9 and 14 seconds instead of staying at 4.
  - **Removing lyrics from the library did not ask.** Changes made in the lyrics editor live only in the library's copy, so Remove deleted them for good with one click. It now asks first, and a pending title or artist change for that entry is dropped instead of being sent to an entry that is gone. The logo and video libraries still remove without asking: they keep no edits, and the original file stays where it was. Checked live: Cancel kept the entry, and confirming removed it.
  - A 6-second 1080p60 export with the reporter's 6-layer scene finished in about 8 seconds with the GPU encoder: 360 frames, the audio copied, none of them black, and the same layers as the live window.
- **The README, rewritten** · done on the branch. The page had grown into a changelog: the first screen had no download link, setup sat 1,370 lines down, 385 lines of MilkDrop measurements came before most features, and the counts were stale (41 backgrounds and 60 modes, where the catalogue has 43 and 59 plus Off; twelve modes and ten backgrounds were not listed at all). Several features had no mention: Now Playing from Spotify, OSC from Ableton or QLab, the clip deck, the update system, the MilkDrop editor.
  - **Order.** A showreel GIF, download buttons and the figures first; then why it stands out, a gallery, quick start (download, first run, run from source), who it is for, every feature by category, privacy, an FAQ, and the MilkDrop measurements, build, tests and structure at the end. `README.tr.md` has the same structure.
  - **Release labels.** Everything on `main` is described; what is not in the v3.1.4 download carries a <kbd>3.1.5</kbd> label, to be removed with the release.
  - **Claims checked against the code.** Counts come from the mode catalogue, transitions, templates, formulas, solids, shaders, palettes and MCP tool list. Three earlier claims were wrong and are gone: a "Glow" effect that does not exist (the 40 are listed by id), macro knobs on the phone remote (it has none), and a GPU self-test that "measures every mode is not blank" (it checked that each mode built a canvas; see the next item).
- **The Feedback engine drew nothing** · done on the branch. Its shader declared the control uniforms (`uZoom`, `uDecay`…) that ShaderHost already declares from the control list, and GLSL refused the redefinition: the mode has drawn an empty layer since it was added. Found as an empty tile in the README's mode sheet. The declarations are gone; checked live in an isolated copy (the preview draws the feedback tunnel, `host.error` is null). `tests/shader-control-decls.test.js` fails on the old code, and covers the built-in Studio shaders too. The self-test's mode pass now also fails when a shader-based visualizer holds a compile error, where it only checked that a canvas existed.
- **The clip deck printed raw durations** · done on the branch. A slot whose length came from bars (8 bars at 124 BPM) showed `15.483870967741936s` in its cell. One decimal now; test included.
- **The screenshot tool** · done on the branch. `npm start -- --shots` renders everything the README shows.
  - It no longer captures real audio (the panel showed the user's device name, "Capturing: Speakers (…)", in the published pictures) and never writes settings: the panel is given a demo show for the timeline, clip deck and MilkDrop shots through the same path as MCP, and saving is frozen as in the self-test.
  - New: the timeline, clip deck, MilkDrop library grid, preset editor and output page; a Now Playing scene with typed-in track details and a generated cover (never the system session, which would publish whatever is playing); six classic gradient GIFs; a showreel GIF without the strobe scene; and two sheets drawn from the mode catalogue, so every mode and background is pictured and a new one appears by itself. The old 16-mode sheet and the June stills are removed.
  - Audio sensitivity is fixed at 0.6 for the shots. The bars read the time-domain demo signal, which is quieter than loud music, and at the factory 0.25 the pictures came out faint.
- **Media layer video froze in full screen and in Spout** · done on the branch. Reported: a video file played smoothly in the OBS overlay but stuttered or stopped in every desktop output; hovering the window's taskbar thumbnail made it run, moving away stopped it again; the Spout feed froze too.
  - **Measured** in an isolated copy with a 1080p60 test clip and the visualizer set to Off, so only the video moves. Per player `getVideoPlaybackQuality()` and loop count, plus the screen itself through DXGI capture. Full-screen visualizer, hidden Spout window and panel preview: 0.3 decoded frames a second and the clip stuck at its last frame; the screen showed one new frame in six seconds.
  - **Variables separated** one at a time: player count (one player in a full-screen window still stalls), transparency (an opaque window taken out of full screen plays), and composition (the same full-screen window plays at 60 fps once a 1-pixel window overlaps its corner, which is what the taskbar thumbnail does). Earlier guesses, open-ended range requests, background media suspend and occlusion tracking, were each ruled out by measurement.
  - **Cause.** The layer draws an off-DOM `<video>` into a canvas. Chromium's hardware decoder (D3D11 on Windows) only produced frames for it while the window went through the desktop compositor; a full-screen window that Windows presents directly, and the off-screen Spout window, did not, and one such player held the others back. The OBS overlay is drawn by OBS's own browser, which is why it stayed smooth.
  - **Fix.** Video is decoded in software by default (`disable-accelerated-video-decode`, set before any window opens, `src/main/video-decode.js`). This does not depend on how the window is presented, and the switch works the same on macOS; Chromium on Linux already decodes in software. Measured after the change with no manual flags: full-screen window, Spout and preview all at 60 decoded frames a second with clean loops, and 52-56 new frames a second on the screen. Cost: about half a core per 1080p60 player (three players: 185% of one core on a 32-thread machine).
  - **Setting.** *Settings → Application → Hardware Video Decoding* (off; applies after a restart) for HEVC/H.265, which Chromium only plays in hardware, or 4K on a weak CPU. Checked both ways: with it on, the switch is absent and an HEVC clip plays; with it off, the layer reports "This video format cannot be played. If it is HEVC/H.265, turn on …" instead of Chromium's raw message. Errors raised during playback now reach the panel (the `error` event was not listened to), and the message on the canvas wraps instead of running off the edges.
  - **Not verified:** a real Mac or Linux desktop, and a Spout receiver (the decode in the Spout window was measured, not the received texture).
  - Tests: `tests/video-decode.test.js` (the setting parser, the switch before `app.whenReady`, the default, the panel toggle and its English, the error text, the wrap).
- **Package metadata in English** · done on the branch. `package.json`'s description was Turkish; it now describes the app in English, and the author and the Linux maintainer read CaYaDev. The product name and artifact names (`CAYADEV Visualizer`, `CAYADEV-Visualizer-…`) are unchanged on purpose: AppImages already installed look for their next update by the `CAYADEV-Visualizer-*` file name built into them (`scripts/appimage-update-info.sh`), the release script expects those names, and the product name decides the install folder, shortcut and app name users already have. Renaming is possible, but as its own change with a migration.
- **Performance benchmark (`npm run bench`)** · done on the branch. It opens the real visualizer page with its own preload, answers the page's requests itself and feeds the shots tool's synthetic 120 BPM audio. It measures every visualizer, background and post effect alone, with vsync on and transitions off, plus an optional long switching run with the heap read after garbage collection. The main process, settings, lights, MCP and Spout are never loaded. Results and method are in `docs/BENCHMARKS.md`.
  - **What it found.** At 1920×1080 on the reference laptop, 136 of the 139 scenes that draw without user content reach 95% of the 75 Hz refresh; Wave Field (39 fps), Voronoi (63) and Wave Interference (71) do not. At 2562×1533, Plasma, Liquid Metal, Caustics, Pulse Rings and Halftone miss it as well. A 10-minute run of 299 switches held 73–75 fps with a 6–8 MB heap. Wave Field's time goes into rasterising 26 large anti-aliased paths, filled and stroked, every frame; no visually identical fix was found, so the drawing is unchanged.
  - **Two measurement traps, both recorded in the script.** Uncapped, a GPU-heavy scene leaves queued work that slows the next scene for seconds (Solid read 50 fps right after Wave Field, and 75 with vsync on). On Windows, Chromium ties every window to the primary display's vsync, so the refresh rate is measured rather than read from the display.
- **Pre-release audit, confirmed findings** · done on the branch. An outside review of `v3.1.4..main` was checked against the code item by item; only the findings that held and are safe to change are fixed here.
  - **Preset poll in the visualizer.** With MCP on, every visualizer window asked the main process every 400 ms, and each ask re-read the preset folder (`readdirSync`). The panel was moved to 3 s and skipped while hidden in #700; the visualizer copy was missed. It now uses the same interval and condition. The main process still pushes each MCP and folder change at once; the poll only catches a missed push.
  - **English UI.** Five Turkish strings had no English entry: the export "render process closed" error, the Windows-only dynamic theme warning, the visualizer's "window bridge missing" start error, the spectrum-bars lighting help and the Now Playing cover position "Top". The audio "Node.js not found" text the review also listed was a false positive: in English that message comes from the helper's own English text, not the dictionary.
  - **Logo library timer.** The thumbnail refresh timer stopped only when the library had items and all thumbnails were ready, so an empty library kept it ticking every 120 ms for as long as the panel lived. It now stops when nothing is pending and after about 30 s at most; loading the list starts it again.
  - **BOM in `settings.json`.** The hardware video decode switch is read before the main settings loader runs. A file saved by Notepad with a UTF-8 BOM failed to parse there and the switch was ignored; the BOM is now stripped, as the main loader does. The unused `HW_VIDEO_DECODE` constant is gone.
  - **MCP needs Node.js.** The stdio command the setup dialog gives runs `node`; both READMEs now say so in the MCP section and the FAQ.
  - **Cover and logo glow, measured afterwards.** On the 2560×1600 screen, a logo at half the short side read 68.0–68.3 fps with glow 0, 0.2, 0.46 and 1, with the halo drawn in each. No change was made.
  - **Ready Templates card reset stays hidden** (user's decision, 09.10). The badge bounce fixed in `f577c01` was checked in an isolated copy with 6 templates, layer stack on and off, and it no longer comes back. The card stays hidden for another reason: its reset is not "undo the template" but a factory reset of the whole scene. On the user's own settings the badge read 11 before any template was applied, and resetting removed all 6 layers and 3 effects. A future "undo last template" button, shown only after a template is applied, can build on `resetScene` and `SCENE_KEYS`.
  - **Global controls reach the layer stack** (found 09.10 by comparing the two modes in an isolated copy). With the layer stack on, the layers draw the screen, and the layers made when the stack is first turned on carry a full copy of the visualizer, background and logo settings. Several controls still wrote only the global fields, so nothing changed on screen and nothing reported an error.
    - **What was broken, measured.** MIDI/OSC and Clip Deck "next/previous visualizer" and "next background"; MIDI/OSC faders (bar count 160 stayed 160, gradient speed, logo opacity and size); the phone remote's mode and background buttons. By the same path: modulation and timeline automation of those settings, MCP `sv_set_background_type`, applying a Studio background, Studio's "Update with current look", which captured the type `none`, and the visualizer colours set by the dynamic theme and by Auto VJ's palette switch. In both modes, "Next scene" from MIDI/OSC or the Clip Deck turned Transparent Background off when the scene was saved without it, so an OBS overlay went opaque mid-show; the panel's scene buttons and the phone remote already kept it. And a scene with no visualizer came back with `bars` after the stack was turned on and off.
    - **The rule.** With the stack on, a global setting goes to the first visible layer of its kind, as Studio and MCP already did for the visualizer type (`adoptVisualizer`). One place holds it: `effectivePath`, `currentType` and `adoptBackground` in `layers.js`. Modulation and timeline automation route through it, so `add` and `mul` start from the layer's own value. The MIDI/OSC fader writes the layer and the global field (the value chip reads the global one). The remote goes through the same helpers in the main process, and its page loads `layers.js` to mark the mode on screen. "Next scene" uses the panel's own scene apply. If the layer does not carry that value, the global value already flows and the path is left alone. Classic mode is unchanged. The palette needs no change: in the "theme" colour mode the background layer already reads the live palette, and the "solid" and "rainbow" modes ignore it in both modes.
    - **Verified** in an isolated copy, both modes, with real OSC packets and remote WebSocket commands: actions, faders (bar 160→16, speed 0.5→0, logo opacity 1→0, size 0.22→0.05), remote buttons, the round trip and "Next scene" with transparency on now match classic mode. A modulation route (bar count 20) and a timeline automation track (gradient speed 1.7) reach the drawn layer every frame, at a steady 60 fps, with the same layer canvases and mode instances throughout; on the previous code both stayed at 160 and 0.5 in stack mode, and the same OSC packets changed nothing. Tests: `tests/stack-global-controls.test.js` (27; 25 fail on the previous code, one pins classic mode and one pins the "Switch to layers" button with the stack on and an empty list).
  - **Outside review, MCP and core** (two reports from a Linux run of 68ca436, 10.10). Each item was checked in the code first, and the fixes were then measured over real MCP HTTP calls in an isolated copy.
    - **Critical.** `sv_patch_config` replaced any list on the path with an object: `layers.0.opacity` deleted every layer and saved that. A path now enters a list only at an index that exists; unknown top-level keys such as `MCP.mode` are not created. `sv_export_json` wrote the stream tokens that `sv_get_config` hides, and could replace any `.json`, `settings.json` included. One redaction helper now serves both, and the three file writers refuse the app's own folders and only replace an existing file with `overwrite: true`.
    - **Validation.** Values the panel cannot produce are refused or pulled into the panel's range: layer position, scale and rotation (slider ranges), opacity and flags, palette colours (`#rrggbb`, five like the panel), modulation routes (known source, existing numeric target), Auto VJ options, text/logo/media/geometry keys and types, effect types, clip slots. `engine: "glsl"` is saved as `shader`; unknown engines and kinds are refused. Preset ids take the file name's form. `sv_rename_scene` takes `newName`; `sv_delete_preset` reports a missing id. Guard tests run every template layer, built-in Studio preset, palette and default section through the checks.
    - **Other.** Every tool lists its parameters in `tools/list` (70 of 96; the rest take none), and a test fails when a tool reads an argument its schema does not name. `sv_set_floating_open` waits for the window to close before answering. Responses declare `charset=utf-8`. Layer reads show preset, solo, mute, lock, group, audio and mask. The media protocol serves only video extensions. Two files used a raw NUL byte as a separator, so git showed them as binary; they use `\u0000` now.
    - **Measured live:** `layers.0.opacity` left 9 layers in place; the export held `[redacted]`; a second export without `overwrite` and an export onto `settings.json` were refused; the floating window reported `open:false` 6 ms after the close call; the header read `application/json; charset=utf-8`.
    - **Not changed, with reasons.** A now-playing card moved down with the layer's vertical position can leave the screen. The panel's own slider allows the same move, and it is the user's choice. The white rectangle reported with a logo and screen blend did not reproduce: a transparent PNG logo with glow, under layer blends normal/screen/lighten and logo blends screen/add, drew no rectangle.
    - Tests: `tests/external-review.test.js`.
  - **Outside review, admin panel** (second report, same run). Measured in an isolated copy with real DOM clicks; the header was measured at 984–1366 px wide in both languages.
    - **Studio "Use on Scene".** It applied the last saved version, because the output draws a preset by id from the store; unsaved code never reached the screen, and a new draft did nothing. It also announced "applied" for a shader that does not compile, over a blank output. The draft is now compiled first and a broken shader is refused; unsaved changes are saved after a "Save and Apply" prompt (a built-in saves the user's copy). Switching presets, "+ Shader", "+ Variation" and import ask before dropping unsaved edits. Deleting a preset names the scenes that use it.
    - **Layers and output.** A locked layer cannot be removed or moved, and a neighbour cannot swap past it. The media layer's error text and dim ("camera not found") show only in the admin preview, not on the output, floating window, stream or a live recording (which records the preview surface).
    - **Narrow window.** At the minimum width the header needed 1119 px (TR) / 1097 px (EN): Blackout was cut and the status and settings gear were off screen; with "Remove Blackout" and "Open on 2 displays" it also overflowed at 1181 px. Up to 1280 px the display label, the Ctrl K hint and the status text hide (the status moves to a tooltip) and Close and Blackout become icons. The minimum height is 560: a 1366×768 screen at 125% leaves about 574 px, and the panel works at 540 (rail and sections scroll).
    - **Smaller.** Outside Windows, and without NVENC, the values forced at startup are now also the defaults the badges and resets compare with, so a clean install shows no changed badges. Template placeholders are drawn in the UI language ("SANATÇI ADI" / "ARTIST NAME"). Only those two strings are translated; editing the text or leaving the now-playing source drops the flag, and the text is kept in the UI language. The second "Sıvı Metal" is "Metal Bantlar". Scene swatches follow the first background layer with the stack on. The image library checks the file header.
    - **Measured live:** a new red shader went through "Save and Apply" to the scene; a syntax error stopped at the error toast with nothing applied; cancelling the switch prompt kept the edited code; the locked layer's three buttons were disabled and the layer count stayed 6; the header fit at every width in both languages.
    - **Not changed:** scene thumbnails stay colour swatches, not rendered frames; a real snapshot per scene is a feature, not a fix. Badges outside Windows are covered by a test that stubs the platform; Linux and macOS were not run by hand.
  - **Outside review, second round** (run on ffce67b). It confirmed most of the earlier fixes and found new gaps, measured again here in an isolated copy (MCP over HTTP, panel over CDP).
    - **MCP.** `sv_patch_config` refuses a value whose type differs from the existing one: `{"path":"layers","value":"x"}` had turned the layer list into a string and saved it. New keys and null stay free. Layer locks now hold over MCP as in the panel: a locked layer cannot be removed, reordered, or have its fields, position, settings or effects changed. Show, solo, mute and the lock itself still work, and a patch with `locked:false` unlocks and edits in one call. The file-write guard resolves real paths, so a symlink or junction into the app's folder no longer gets past it. MilkDrop tags given to `sv_save_preset` go into `milkdropLibrary.tags`, where the panel searches. `sv_set_visualizer_type` returns a Studio id only for the Studio type. Template effects get ids, so `effectId` can target them.
    - **Panel.** Auto VJ skips locked visualizer layers, does not write palette colours into them, and its status says the layers are locked. Studio's highlighter showed a comment as "0", because its placeholder index was matched again by the number rule; the index is now written in private-use characters. A shader file that does not compile still imports, so it can be fixed, but now warns. The colour preset import skips presets with an invalid colour and says how many. All six image pickers have the browser decode the file first (a real image whose type the system does not know still passes). The video library checks the container header (ISO boxes, EBML, AVI). The arrows next to a locked layer are disabled and say why. A layer whose Studio preset was deleted now says so.
    - **Measured live:** `layers:"x"` and `sensitivity:"abc"` were refused; a locked layer refused remove and opacity but took solo; `bars` returned `presetId:null`; a MilkDrop preset tagged `#dans` was found by the panel's `#dans` search; the arrows beside the locked layer were disabled with the reason; Auto VJ left a locked `bars` layer and its colour unchanged while the global palette changed, and switched the same layer once it was unlocked; the deleted-preset note appeared; a text file picked as a logo was refused with a message and the logo stayed; `// Shadertoy` and `#define` lines were highlighted as a comment and a directive.
    - **Not changed.** Template names stay English in both languages: all 72 have been English since they were added, and the descriptions are translated. The lock blocks direct edits to a layer (panel, MCP layer tools) and unattended automation (Auto VJ, dynamic theme; both write through `setEffective`, which now skips a locked layer). Operator controls (MIDI/OSC "next visualizer", faders, `sv_set_visualizer_type`, Studio apply) still reach the visible visualizer layer: they are deliberate show control. An unknown Auto VJ argument is ignored, as with every tool (`additionalProperties`). A media path to a non-video file is still accepted in settings, but `sv-media` serves only video, so nothing reaches the page.
    - Tests: `tests/external-review-v2.test.js` (14; 13 fail on the previous code, one guards the type check against values the app writes).
  - **Outside review, third round** (run on 93b874f). It confirmed the second round's fixes and found smaller gaps. Measured here in an isolated copy (MCP over HTTP, panel over CDP).
    - **MCP.** A write under `layers` in `sv_patch_config` skipped the layer checks: `layers.1.opacity = 7`, `transform.scale = -5` and `enabled = "yes"` on a locked layer were saved as given. The write is now made on a copy and every affected layer goes through the `sv_update_layer` rules: flags must be true or false, opacity and position are pulled into the panel's range, and a changed type or blend must exist. A field the settings do not have yet is checked against the default's type, and a field that holds `null` takes only a single value (`display.id = {a:1}` was accepted); the display map still takes an object. A path cannot reach below a null or single value either (`display.id.a = 1` would have made the same object). The file-write guard refuses to replace a file that has other hard links, which `realpath` cannot see. Arguments a tool does not know are now listed as `ignored` in the reply, and `sv_set_autovj` refuses a call where none of the arguments are known (`{patch:{...}}` returned `ok:true` and changed nothing).
    - **Panel and files.** The top layer's up arrow and the bottom layer's down arrow looked enabled and did nothing; they are disabled with a reason, as are the same arrows in item lists and the timeline. The MilkDrop import skipped nothing: a 0-byte file and a text file were added as presets. Empty files are now skipped at scan time, so the confirm count is right, and files with no `name=value` line are skipped at import and reported; across the 10,350-file corpus (both packs and three `.milk2` files) the check rejects none. Single-file import uses the same check. The OSC, stream and OpenRGB port fields read `1e3` as 1 and turned empty input into the default; they now need a whole number in range (1024 and up for the ports the app listens on) and keep the old value with a message otherwise. While a recording or snapshot was being saved, a redraw of the panel re-enabled Snapshot and Start, so a second save dialog could open; both now stay disabled until the file is written, and MCP `sv_record_start` reports that the previous file is still saving. The video signature also checks the ISO box size, so text with `free` at byte 4 is no longer taken for a video.
    - **Measured live:** `enabled:"yes"` on a locked layer and `display.id = {a:1}` were refused; `opacity 7` and `scale -5` were saved as 1 and 0.2; `display.id.a = 1` was refused and `display.id` stayed null; `{patch:{...}}` was refused and an unknown `x` came back as `ignored`; the top and bottom arrows were disabled with "Already at the top/bottom"; `1e3`, `80` and `1.5` in the OSC port field were refused with the message and `2e4` gave 20000; with the save dialog open after a recording stopped, Snapshot and Start stayed disabled. The item-list and timeline arrows and single-file `.milk` import are covered by tests, not run by hand.
    - **Not changed.** Template names (Y14) are still the owner's decision. A media path to a non-video file and a layer whose Studio preset was deleted behave as before; the second already says so in the panel.
    - Tests: `tests/external-review-v3.test.js` (11; 10 fail on the previous code, one checks that every template layer passes the new layer check unchanged).
  - **Outside review, fourth round** (run on 853becc). It confirmed every third-round fix live and found one more raw-path gap: `layers.N.postfx` accepted an unknown effect type and effects without ids. Probing the same path one level up in an isolated copy showed the whole class: `postfx`, `visualizer.type`, `background.type`, `background.gradient.colors`, `modulation.routes` and `autovj` all took values their own tools refuse. A write to one of those sections is now made on a copy and checked with that tool's rules: known effect types with an object `params` (ids are given), existing mode ids, hex colours (at least two), modulation routes with a known source and an existing numeric target, Auto VJ options with the interval and BPM lock pulled into range. Only changed list items are checked, so an old stale route does not block editing another one. The transparent stream background, which the app writes but the mode catalogue does not list, is accepted (`sv_set_background_type` refused it before). The OSC port floor is 1 on Windows and 1024 elsewhere; the stream port stays at 1024 because its server enforces that. Closing the floating window from the window itself turned the panel's PiP switch off, measured live, so nothing changed there. Tests: `tests/external-review-v4.test.js` (4; 3 fail on the previous code, one runs every template's sections and layer effects through the new checks and expects them unchanged).
  - **Music Video cards rebuilt, Music Backdrop group added** (user feedback, 10.10: the card templates looked grainy, and the cover, title and visualizer needed better alignment and sizing).
    - **Grain removed** from every card: the shared ground had film grain at 0.1–0.2. No template in either group uses grain or VHS noise now. A contrast-boosted crop of the plain grounds shows only single-level steps, which are not visible at normal contrast.
    - **One card layer.** Cover, title and artist now come from one Now Playing layer instead of a logo layer and two text layers that were placed separately. The engine puts the cover beside the text and centres it on the two lines, so the gap is the same at 16:9, 9:16 and 1:1; before, it was wide at 16:9 and narrow at 9:16, and the text sat low against the cover. A new `anchor: 'group'` option makes `x` the cover's outer edge, so the margin holds at every ratio and a track without a cover puts the text against the margin. Bars and card share the same side margin. The card follows the system's track, then the card's own manual track (macOS and Linux cannot read the system's). With neither, it shows "TRACK TITLE / ARTIST NAME" in the admin preview only (`placeholder`), so the layout can be judged without music; outputs and the stream stay empty, and a live recording (which records the preview surface) does too, measured in an isolated copy. One behaviour change: the old cards' logo slot showed the channel's own logo when a track had no cover; the new card leaves that space to the text. Cover Ring keeps a logo layer and still falls back to the logo.
    - **Layouts.** In the side-by-side cards (Corner Meter, Quiet Frame, Stage Card) the text's scroll area ends before the bars at 16:9, 9:16 and 1:1; a test computes it. Long titles scroll inside their area.
    - **New cards:** Wave Card (a soft wave across the screen), Cover Ring (a round cover inside a circular spectrum; the cover's radius stays inside the ring's inner radius and both share a centre), Stage Card (large cover and title on the left half, bars on the right).
    - **Music Backdrop (new group):** Aurora, Flow, Nebula, MilkDrop and Galaxy Backdrop and Soft Glow put a plain, dimmed visualizer behind the track card while music plays.
    - **Measured** in an isolated copy through the admin preview at 1280×720, 540×960 and 720×720, with a cover, without one, with no track and with a long Turkish title. The template ids are unchanged. The README screenshot generator feeds the card layer a manual track, since no track plays while it runs. The bars were laid out against the demo signal; an export from a real music file was not run, so their height with real music is not measured. Tests: `tests/card-templates.test.js` (8).
  - **Grey plate behind the installed app's taskbar icon** (outside report, 10.10). `npm start` showed a clean icon; the installed build showed it on a grey square. The installer registers the sparse identity package with the install folder as its external location, and the taskbar then draws the package's `Square44x44Logo`. The transparent (`altform-unplated`) variants are found through `resources.pri`, which sat only inside the package, not in the install folder the logo paths resolve against. The `.pri` files now go to the install root (`extraFiles`), the window icon `build/icon.ico` is packed (the installed build passed no window icon at all), and the installer refreshes the shell icon cache after registering the identity. Checked in an unpacked build: the five `.pri` files sit next to the exe and `build/icon.ico` is in the asar. The taskbar itself can only be checked after installing a build with this change; installing needs elevation, so that check is left to the next setup run.
  - **Left as they are:** the build workflow on the release commit and the ROADMAP/README version wording (release steps), "Full" MCP mode reaching LAN streaming (documented by design), the unused status URL port (nothing reads it) and two pre-existing unused IPC channels.
  - Tests: `tests/audit-695.test.js`.

OSC, modes and Auto VJ:
- **OSC output (#437, #733).** Levels, the spectrum, analysis, drum hits, the
  tempo clock (BPM, beat, beat and bar phase, downbeat) and the show state go
  to one or more targets under a `/cayadev` prefix. Bands travel in one bundle;
  hits and the clock carry an OSC time tag. It refuses to send to its own OSC
  input. Levels and hits need an open output (a screen, the floating window or
  Spout/Syphon); with only the panel open, the clock and the show state still
  go out.
- **OSC input on a fixed address tree (#734, #735, #736, #737, #738).** The same
  prefix, UDP `9000` on IPv4 and IPv6, values in each slider's own range,
  `#bundle` applied as one packet, time tags up to 30 s ahead honoured.
  OSCQuery serves the tree over HTTP (default `17801`, moves when localhost
  there is not this app) and is announced over mDNS; Linux and macOS announce
  from another port when Avahi or mDNSResponder holds `5353`. Learn mode still
  maps addresses the tree does not own.
- **Master opacity** (`/show/opacity`): fades the picture toward black, or
  toward clear on a transparent background, and is not stored in a scene.
- **Stereo Trails (#732, #638).** Every band launches its own particles; the
  angle comes from where the band sits between the channels, the scatter
  from how diffuse it is.
- **Auto VJ: backgrounds and a custom mix (#731).** Background modes and your
  own Studio background presets can cycle; *Custom* picks which kinds take
  part, one per step or all at once. Transparent and locked background layers
  are left alone.
- **Dynamic theme keeps a solid colour (#739, #740).** Album-art colours only
  change visualizers set to the colour theme, and the panel preview redraws
  when the cover changes.
- **MCP checks `control` and `nowplaying.anchor` (#730).**
- **Pre-release review (12.10).** Measured on an isolated copy:
  - #741: every settings push restarted the OSC listeners, OSCQuery and the
    mDNS announcement (3 of 30 OSCQuery requests refused, 10 announcements).
    They now restart only when a port changes. The OSCQuery tree had lost 12
    of 51 addresses, and `GET /constructor` threw in the main process; both
    are fixed. Master opacity no longer darkens a transparent window, and the
    preview no longer draws an extra frame per settings change.
  - #742: stream clients no longer receive the tokens; windows stay on the
    app's own pages and links open in the system browser; export paths
    follow the MCP rule; MilkDrop function names resolve as own properties.
  - #743, #744: the README showreel opens with the new recording and ships as
    animated WebP (the shared GIF palette had distorted its colours: 30.4 dB
    against 35.2 dB PSNR).
  - #745: the privacy section lists what each switch opens; CONTRIBUTING.md
    and issue and pull request templates.

## v3.1.5 — MilkDrop show control, library and MilkDrop 3 compatibility · shipped

Tracked in #583. Order: show control, then robustness, then the library; the
rest after.

- **Preset timing from MilkDrop 2 (#568)** · done. Auto advance had one rule,
  "every *n* seconds"; MilkDrop 2 has three more and all three now follow its
  source. The next change comes after the transition time, the interval and a
  random extra drawn once per preset (milkdropfs.cpp:765-769). A lock stops
  auto advance and hard cuts, and releasing it resumes the time that was left
  (771-778). A hard cut, off by default as in MilkDrop, changes preset with no
  blend when bass, mid and treble — each against its long average — together
  pass three times a threshold, which doubles on each cut and then falls back
  (882-906). MilkDrop calls the fall-back a 60 s half-life, but its coefficient
  is 2·ln 2: the excess halves in 30 s. The formula is kept as written. The
  hard cut reads the bands before the sensitivity setting, as MilkDrop reads
  `imm_rel`, so the sensitivity slider does not move the threshold.
  `progress` was a ten-second sawtooth; it is now the share of the preset's
  scheduled life that has passed (476), frozen by the lock and 0 when nothing
  is scheduled. 23 corpus presets read it and 10 of those fade out on
  `above(progress, 0.99)`, which the sawtooth triggered every ten seconds.
  24 tests, including the same demo audio cutting on the same frames twice.
  MilkDrop 3's hard-cut modes follow once the compatibility mode exists (#567).
- **Ratings, rating-weighted random order and a back/forward history (#569)** ·
  done. MilkDrop reads each preset's rating from its own file — `fRating`, 3
  when missing, clamped to 0..5 (plugin.cpp:5795-5796) — and with ratings on,
  its default (509), draws random order from their cumulative distribution,
  falling back to uniform when they sum under 0.1 (5160-5199). Random order
  now does the same, still excluding the preset on screen; a rating of 0
  never comes up. The panel shows the on-screen preset's rating as stars; a
  rating you give is kept in the settings, not the preset, because every
  preset save re-broadcasts the whole library with its sources. ◀/▶ walk a
  64-step history (plugin.h:57) of what was shown — auto advance and hard
  cuts included, recorded from the visualizer's meter message — and the list
  step itself now starts from the preset on screen. Deliberate difference:
  after going back, a new preset drops the forward part; MilkDrop's auto
  advance would replay it, but here the history is in the panel and the pick
  in the visualizer. The file rating is read without a cache: 0.16 ms for a
  695-preset library, and a cache keyed on id and length would miss an
  `fRating` edit that keeps the length. 19 tests; the panel was also driven
  end to end in an isolated copy — ◀/▶, the stars, the lock, and auto-advance
  picks entering the history with the visualizer open.
- **Stars show only the ratings you gave (#587)** · done. Found in use: the
  stars showed a preset's own `fRating`, so a preset nobody had rated came up
  with five stars — 95% of the corpus writes 5 — and moving on from a preset
  you had just rated looked broken. A preset you have not rated now shows
  empty, dimmed stars. Random order is deliberately unchanged: an unrated
  preset is still weighted by its file's rating, MilkDrop's rule, and rating
  up or down steps from that effective rating so "up" never makes a preset
  rarer. 6 tests pin both halves.
- **Textures on every output (#586)** · done. Found in use: user textures
  seemed to load in the main visualizer window only. Measured in an isolated
  copy with a preset that draws a solid probe texture full screen: before the
  fix the panel's live preview, the web overlay and video export drew noise,
  while the visualizer windows on all three displays and the Spout window
  drew the texture — secondary windows were not affected. The preview's
  bridge could list the folder but not fetch an image, the overlay had no way
  to reach the folder, and the exporter had no bridge at all. The stream
  server now serves the list and single images by name, behind its token and
  through the same path check as the application, and pages are sent a short
  digest of the folder instead of its path. Export waits for textures in
  flight before drawing the next frame, so two exports of the same job still
  match frame for frame (measured), and it stops with an error rather than
  write a different video if a texture takes more than 20 s. A texture
  requested before the folder listing arrives is now fetched as soon as it
  does: export went from two frames of noise at the start to one. Images
  still load asynchronously, so that first frame stays, and a preset whose
  texture is not cached yet shows noise until it arrives — one frame in
  export, a few on the live outputs. 15 tests,
  the endpoints among them over real HTTP and WebSocket, path traversal
  included.
- **Flash limiting holds on every screen (#588)** · done. Found in use: the
  limiter seemed to work in the panel preview only. Measured in an isolated
  copy with a preset that flips between black and white three times a
  second, one window at a time: the limiter ran on every surface — no frame
  moved more than 0.102 — but its limit was per frame, 0.10 of mean relative
  luminance, so what it let through per second grew with the frame rate. The
  swing per cycle was 0.714 in the 45 fps preview, 0.918 on the web overlay,
  0.980 on a 60 Hz display and 1.000 on a 74 Hz one, where the flash passed
  as if the limiter were off. The threshold now scales with the frame's
  duration from the step it was measured at — the corpus tool draws at
  1/30 s — so 3.0 per second: 0.10 per frame at 30 fps, 0.04 at 74 Hz, and
  never above 0.10 on a slower screen. After the change the swing is
  0.43–0.49 on all five surfaces and the largest change within 100 ms
  0.28–0.32, against 0.30 expected. The limiter is still a limit on the rate
  of change, not a count of flashes: a strobe faster than three a second
  still gets through, at reduced amplitude. 3 tests read the threshold
  `_flashPass` actually loads, through a fake GL.
- **Every screen shows the same preset (#585)** · done. Found in use: with
  random order every screen showed something different. Each visualizer
  window, the Spout/Syphon window and the web overlay ran its own auto
  advance, and even on the same preset two things were drawn per window:
  the four `rand_preset` numbers and the transition's pattern. One engine
  now picks — the window whose meter message main already forwards (the
  first visualizer window, else the Spout/Syphon window), or the panel
  preview when neither exists — and main passes its pick on, at once when it
  changes and every 250 ms otherwise, to the other windows, Spout/Syphon and
  the web overlay. The pick carries a seed; `rand_preset` and the transition
  pattern come from it, and a manual pick seeds from the pick itself. A
  follower that hears nothing for 1.5 s runs its own cycle from where it
  was, so when the leader closes, the next window carries on from the same
  preset — measured by closing the leading window mid-run: for the next
  second the other five surfaces kept the same preset and seed, and they
  stayed together in 50 of 50 samples after it, through four changes under
  the new leader. Measured in an isolated copy — three windows, Spout, the web
  overlay and the preview, random order every 2 s: before, the six showed
  5.7 different pictures per sample and never one; after, all six agreed
  on the preset in 58 of 60 samples (the other two at a switch) and presets
  drawing `rand_preset` as a flat colour matched to the pixel. The new
  MilkDrop › Displays option, off by default, lets each display pick its own
  again — 5.3 pictures per sample with it on. It lives in `milkdropControl`,
  outside scenes. Per-frame randomness (`rand_frame`, `rot_rand`) still
  differs between screens. 12 tests, two engines side by side among them.
- **The lights can take MilkDrop's colors (#589)** · done. Asked for in
  use: the lights followed the background or the theme, and the sampled
  palette came from background layers only. A new color source, `milkdrop`,
  fills that palette from MilkDrop's current frame instead — shrunk to 64×16
  and cut into eight slices from left to right, each slice's color averaged
  with weights of brightness squared so a small bright detail on a dark
  background still counts, its hue kept and its brightest channel brought
  to full, since the lighting mode sets the brightness. Because it fills the
  same palette, the modes tied to the background follow MilkDrop too, and
  with no MilkDrop in the stack it falls back to the background. It is
  read for any light output that is on — Dynamic Lighting, OpenRGB or
  Art-Net — and the MilkDrop panel has a shortcut that keeps the previous
  source and restores it. OpenRGB now takes the sampled palette the way
  Dynamic Lighting does, through one shared helper; it used to draw the
  configured gradient. Measured in an isolated copy over Art-Net sent to
  localhost, with a picture red on the left and blue on the right: the
  first four of eight fixtures red and the last four blue; before, all
  eight showed the fallback color and the panel received no palette. The
  window ran at 75.2 Hz with the sampling and 75.0 Hz without. 12 tests,
  the sampler through a fake canvas and Art-Net's channels through its own
  code.
- **An effect on one layer no longer blacks out the layers below (#590)** ·
  done. Found in use: an effect given to a single layer hid everything under
  it, while the same effect on the global chain did not. The layer's chain
  ran in the effect chain's opaque mode whenever the scene was not
  transparent, and that mode writes alpha 1 on every pixel, so the layer's
  empty areas became a black cover. A layer's chain now always runs in the
  see-through mode, which takes coverage from the layer's own alpha and
  counts a spreading effect's glow into empty space; the global chain still
  asks whether the scene is transparent, since it draws the final picture.
  Measured in an isolated copy with a red background under a bar layer
  carrying a bloom: the top corner was red without the effect and with it on
  the global chain, black with it on the layer — the bar layer's canvas
  opaque there, alpha 255. After the change it is red in all three and the
  canvas is transparent there. Export composes through the same path and
  had the same fault: the corner of the 30th frame was black before and is
  red now, and two exports of the job still match frame for frame. 4 tests.
- **Every other GPU surface recovers from a lost context too (#594)** ·
  done. A real GPU reset takes every context at once; with only MilkDrop
  recovering (#572), the gradient background, the 3D geometry mode, the
  shader modes, the effect chains and projection mapping still stayed black.
  None of them carries feedback or built-up state, so each now answers
  `contextLost()` and its owner builds a fresh instance with the same
  settings: the layer stack rebuilds a layer in place — same DOM position,
  same inline style, so z-order, blend and opacity carry over, same entry
  object for transitions and proxies — the global and per-layer effect
  chains keep their effects, and the visualizer replaces the mapper. A lost
  context never comes back on its own for these surfaces, so each is rebuilt
  at most every two seconds rather than every frame while the GPU restarts.
  MilkDrop is deliberately not asked: rebuilding the layer would throw away
  its preset and equation state, which #572 keeps. Measured in the GPU
  self-test on the running stage: the gradient background's and the effect
  chain's contexts are lost, both are rebuilt (0 → 2) and both come back
  with a picture — brightest sample 175 and 206 of 255, as before the loss;
  the sample is taken right after the next frame, since these surfaces do
  not preserve their drawing buffer. 6 tests.
- **A preset change no longer stalls the frame (#573)** · done. Measured
  first, as the issue asked, with `scripts/milkdrop-switch-cost.js`: 900
  presets at 1280×720, every mesh and mode in its own process, the switch
  frame compared with its neighbours. The switch frame ran a median 17 ms and
  at worst ~119 ms over them at every mesh density, and about six changes in
  ten dropped a frame that would otherwise have held; the GL compile and link
  were 14–15 ms of it, because the engine asked for the result at once.
  Where `KHR_parallel_shader_compile` exists the compile now runs in the
  background: the running preset keeps drawing and the change — transition
  included — starts when both new programs are ready, a median 2–3 frames
  later; a selection changed or taken back meanwhile drops the half-built
  job. With auto advance the cycle picks the next preset a second early
  (`upcoming`) and the engine compiles it in advance, so the change still
  lands on time, on the bar in bar mode; followers get the leader's `next`
  and prepare the same one, and a hard cut takes the prepared preset. Early
  picking uses the same draw from the same generator, so the order and the
  random distribution are unchanged — a seeded test checks both sequences
  are identical. Export, the render-rate harness and the first load keep the
  waiting path, so the frame a preset appears on never depends on compile
  speed. Across the 900: changes that drop a frame fell from 58.7% to 6.5%
  (mesh 32), 61.9% to 4.9% (64) and 60.6% to 19.0% (128) with a hard cut,
  and from 61.7% to 8.1% at mesh 64 with a transition; the worst frame's
  median went 21.7 → 7.6 ms at mesh 64. Not done: a program cache of our
  own keyed by source — Chromium already keeps one in the process (a second
  load of the same preset compiled in 5.8 ms instead of 18.3 ms), and with
  the compile off the frame a cache would only shorten the 2–3 frame wait.
  19 tests.
- **MilkDrop recovers from a lost WebGL context (#572)** · done. A driver
  reset or a GPU process crash takes every WebGL object with it, and nothing
  in `src` listened for `webglcontextlost`: the layer stayed black until the
  application was restarted. The engine now holds the loss on the canvas
  that owns the context, asks for it back (`preventDefault`, without which
  the browser never restores it) and rebuilds its programs, buffers,
  textures and the running preset's shaders when it arrives; if it does not
  arrive within three seconds it starts again on a fresh canvas, and an
  abandoned canvas whose context is restored later is released at once so it
  does not hold a slot. The preset object, its equation pool and its clock
  are kept, so the preset carries on rather than restarting; the feedback
  buffer's content cannot come back, so the picture flows again from black,
  and a half-finished transition counts as finished. Chromium's per-domain
  3D block after a GPU crash is disabled in the main process, since a
  blocked page cannot get a new context at all. Measured in the GPU
  self-test on the running engine, both ways: with a restore, frames go 12 →
  101 and the brightest sample stays 246 of 255; without one, 99 → 242 at
  244, and both keep the same preset object and clock (0.25 s → 1.42 s). 13
  unit tests drive the engine with a fake GL: the event is refused, the
  listener sits on the offscreen canvas, our own `dispose` loss is ignored,
  every GL name the engine creates is forgotten, and the inventory is read
  from the source so a new buffer cannot be left behind.
- **Preset changes on the bar, from the tempo engine (#571)** · done. Auto
  advance can count bars (`autoNextUnit`, `autoNextBars`) instead of
  seconds: every n bars the preset changes on the first beat of a bar, and
  the transition is rounded to whole beats so it ends on one (1.7 s at 120
  BPM → 1.5 s). The tempo is estimated in the visualizer from its own audio,
  since the panel's loop stops while the visualizer covers it; `tempo.js` now
  loads in the visualizer, exporter and overlay pages, and the clock is the
  engine's step, so an export counts bars in video time. The BPM lock and
  beats per bar are Auto VJ's (`autovj.bpmLock`, `beatsPerBar`) — the one
  tempo lock, which tap tempo writes. With no tempo, the change falls back to
  Auto VJ's rule, 2n seconds and at least 4, and reports NOTEMPO; the panel's
  bar readout comes from the visualizer, not a second estimate. Measured in
  the engine with a 120 BPM signal: changes every 4.00 s for 2 bars, each
  blending 1.495 s (44 frames at 30 fps). 14 tests, including the real tempo
  estimator giving the same switch frames twice.
- **MilkDrop on MIDI and OSC (#570)** · done. Seven actions — next, previous,
  random, cut now, lock, rating up and down — run the panel's own functions,
  so a controller walks the same history and uses the same rating weights
  and lock. Cut now is MilkDrop's H key, the next preset with no blend: the
  panel writes the new preset's id to `milkdropControl.cutTo`, the engine
  loads that one switch unblended, and the next manual pick clears it.
  Measured in the engine: the same switch took 0 blend frames with it and
  50 (1.7 s at 30 fps) without. Six settings: transition time, auto-advance
  interval, random spread and hard-cut threshold map over the panel's
  slider ranges; mesh density and internal resolution take only the panel's
  own values, a knob's travel split into equal steps, since every value in
  between would rebuild the mesh or the frame buffers. 12 tests; the
  actions were also driven end to end in an isolated copy through the
  controller's own entry point.
- **Ratings and the lock stay out of scenes** · done. #569 kept the ratings,
  and #568 the lock, inside the `milkdrop` block, which a scene saves and
  restores whole and a template resets. Going back to an older scene, Auto
  VJ pulling one or trying a template would have wiped every rating given,
  and a scene would have carried the lock with it. Both now live in blocks
  of their own that no scene or template list includes (`milkdropLibrary`,
  `milkdropControl`). 4 tests, including a template applied over ratings and
  a lock that come through untouched. Found before either reached `main`.
- **The MilkDrop panel shows its presets on first open** · done. The list was
  requested once at start-up with no callback; a panel drawn while that
  request was in flight made no request of its own, so the list, ◀/▶ and the
  lock stayed missing until some other setting redrew the panel. Reproduced
  in an isolated copy by opening the Scene tab straight after start-up. A
  test drives the race on a fresh module and fails without the fix.
- **A new track can bring the next preset (#582)** · done. Now Playing
  already knew when the track changed. Next to auto advance, *On Track
  Change* now moves to the next preset when a new track starts.
  - **Rules.** The pick goes through the cycle's own rule: the chosen order,
    the rating weight in random order, and a pick the timer had already made
    (#573). It is independent of the timer, so it works with the timer off.
    The lock stops it too. The preset's scheduled life restarts, as if the
    timer had fired, and the change blends with the configured time.
  - **What counts as a new track.** A track is its title, artist and album.
    The track already playing when the app opens does not count, and neither
    does the gap between two tracks: the same track after a gap is no change.
  - **Only the leading screen picks**, and the others follow it as for any
    other pick (#585). Every engine updates the track it has seen even while
    following, so an engine that becomes leader later does not fire a change
    that happened before.
  - **Measured** in an isolated copy with one window leading and the panel
    preview following. The first track left the preset alone. The next two
    each moved to the next preset in order, and the window and the preview
    showed the same one every time. With the lock on, a fourth track changed
    nothing.
  - **Tests.** 7 tests run the engine's own `_autoCycle` in a fake
    environment, as leader and as follower. 7 of 7 mutations are caught,
    among them asking about the track only on the leader's path.
- **MilkDrop follows the system's reduce-motion setting (#581)** · done. When
  the operating system asks for reduced motion (`prefers-reduced-motion:
  reduce`; on Windows, *Animation effects* off), the flash limiter stays on,
  hard cuts are off and blends are long. The panel says why, and *Reduce
  Motion* overrides it either way.
  - **What changes.** The flash limiter cannot be turned off while motion is
    reduced. Loud moments no longer cut: the cycle sees the hard cut as off
    while the setting itself stays as it was, so the user's hard cut comes
    back when reduced motion ends. Every blend runs the engine's full 5
    seconds, a 0-second setting included. A manual *Cut now* is an explicit
    command and still cuts.
  - **The plan follows the blend.** MilkDrop starts a preset's life with its
    blend, so the timer counts blend plus interval. Planning with the
    configured blend while the engine blended for 5 seconds would have cut
    the time a preset is shown in full short, and with a short interval kept
    the screen blending from one preset straight into the next. The cycle,
    the look-ahead compile (#573) and `progress` all use the same plan.
    Found while writing the tests.
  - **Whose system.** Each screen asks its own: a follower (a web overlay on
    another machine) blends a leader's hard cut when its own system asks for
    reduced motion. Video export and the measurement scripts do not read the
    system at all (`SVMilkdropSync`), only *Always*: the same job must give
    the same video on every machine.
  - **Setting.** `milkdropControl.reduceMotion`: *Follow the system*
    (default), *Always*, *Off (even if the system asks)*. It belongs to the
    show, not the scene, like the lock.
  - **Measured** in an isolated copy with one window leading and the panel
    preview following, the setting emulated in the browser engine (CDP
    `Emulation.setEmulatedMedia`) and the system left alone. Not asked: the
    limiter off as set, the hard cut armed, a 1 s blend. Asked: the limiter
    on with its targets allocated, the hard cut off, a 5 s blend, and *Cut
    now* still a cut. *Off* while asked: 1 s again; *Always* while not asked:
    5 s. A change to the system setting while the app ran was picked up
    without a restart, and the panel named the reason every time.
  - **Tests.** 18 tests run the engine's own `_reducedMotion`, `_autoCycle`
    and `_ensurePreset` in a fake window with a fake `matchMedia`, draw the
    panel with a fake DOM, and follow *Always* from the export job to the
    layer the engine draws. 29 of 29 mutations are caught.
- **Favourites, tags and search by author (#576)** · done. Search matched
  the name only.
  - **Where they live.** Favourites and free-form tags are the user's, not
    the preset's: in the settings next to the ratings (#569), keyed by
    preset id (`milkdropLibrary.favorites`, `milkdropLibrary.tags`), outside
    every scene. The preset files are untouched.
  - **In a pack.** Ids differ on the other side — an import gives every
    preset a new one — so a pack carries each preset's own `library` record
    (favourite, tags, rating), and the import folds it onto the new id. The
    record never reaches the preset file, and only presets that were really
    saved get one. Both the MilkDrop panel (*Pack What Is Shown*, *Import
    Pack*) and the Studio's pack export do this. Built-in presets stay out of
    packs: every install has them.
  - **Author.** MilkDrop files have no author field; names are mostly
    "Author - Title" ("Flexi, martin + geiss - …"). The author comes from
    the name at search time, so nothing on disk needs migrating. `+`, `&`
    and commas separate authors; the first " - " ends them; a part without a
    letter is no author.
  - **Search.** Words match the name (also the translated name of a
    built-in), the authors and the tags, and all must match. `#tag` or
    `tag:`/`etiket:` search tags only, `author:`/`yazar:` authors only.
    Comparison ignores case and the Turkish I/ı, İ/i difference. *Show*
    narrows to favourites or one tag, *Author* to one author; these are
    view settings and send no config.
  - **Pool.** Auto advance — the timer, hard cuts, track changes and the
    look-ahead compile (#573) — can pick from favourites or one tag only
    (`milkdrop.autoFrom`/`autoTag`, saved with the scene). The filter sits
    where the cycle's list is built; an empty or one-preset pool says so
    through the cycle's own reasons (EMPTY, ALONE) and in the panel. A
    follower does not filter: the leader's pick already came from the pool.
    ◀, ▶, Random and the list reach every preset.
  - **Also:** *Favourite* for the preset on screen, as a button and a MIDI/
    OSC action; deleting a preset clears its rating, favourite and tags; a
    search or filter hidden because six or fewer presets remain no longer
    keeps narrowing the list.
  - **Measured** in an isolated copy with eight presets of our own. Stars in
    the list and the on-screen *Favourite* wrote the settings;
    `author:martin` found the three Martin presets and not a title naming
    him; with the pool on three favourites the visualizer window went round
    those three for nine seconds and nothing else. A pack of the eight
    carried two records; imported through the real save path, the favourites
    and tags landed on the new ids and in `settings.json`, and no preset
    file held a `library` field. The file dialog itself was not driven: the
    bridge object cannot be stubbed from the page.
  - **Tests.** 29 tests cover authors, folding, tags, search, the pool, the
    pack round trip, the engine's own `_autoCycle` with a pool (timer, hard
    cut, track change, follower), a pick made in advance that the pool no
    longer holds, and the panel drawn with a fake DOM — its own pack buttons
    included, with only the file dialogs stubbed, and ◀/▶/🎲 still reaching
    presets outside the pool. 49 of 49 mutations are caught.
- **Large preset libraries (#574, part 1 of 2: scale)** · done. Importing a
  ZIP or a library found on the machine means thousands of presets; the
  store could not carry them. Measured in an isolated copy with the corpus
  (10,347 presets, 116 MB): `presets:list` took 3.8 s, one save held the main
  process for about 2.4 s, the panel used 631 MB, and every web client got
  116 MB on every change. The user chose to scale the store before adding
  the importer.
  - **Store.** Files are read once — in the background at start-up — and
    kept; saves and deletes update the cache. `list()` still looks at the
    folder's file names on every call, so a file added or removed by hand
    shows up. A file edited by hand is re-read when the folder watcher or an
    MCP turn names it, and open windows take that change without a restart.
    Bulk saves are
    written in batches with pauses so the main process keeps serving audio,
    lights and IPC, report progress, and keep the pack's own order.
  - **Change broadcast.** A save or delete sends only what changed
    (`presets-delta`); the whole list is sent only when a page opens. Pages
    apply it in the store's order — newest first, ties broken by id, so
    presets saved in the same millisecond no longer land in a different
    order on each machine.
  - **Web clients** get MilkDrop presets without their sources. The overlay
    engine asks for a source by id (`/milkdrop/preset`, behind the token)
    only when it is about to draw that preset, keeps the current one on
    screen until it arrives, and drops the pick if it cannot be fetched
    rather than falling back to the default preset.
  - **Found on the way:** every preset change rebuilt the visualizer
    window's whole layer stack, so importing or deleting a MilkDrop preset
    restarted the MilkDrop picture on screen. The stack is now rebuilt only
    when a Studio preset changes. The MilkDrop panel no longer keeps a
    second copy of the list.
  - **Measured** after the change, same corpus: `presets:list` 0.3 s, a
    save 29 ms (91 ms with a window open), the panel 273 MB. With 2,000
    presets and a web overlay open in a real browser: the connect message
    was 271 KB instead of about 30 MB; the overlay followed the window's
    auto advance preset for preset and fetched the sources of the seven it
    showed; a delete took 68 ms while the window's MilkDrop kept drawing
    (same preset, 97 frames in 1.2 s), and the window, overlay and panel
    lists all dropped to 1,999.
  - **Not done here:** visualizer windows still hold every source (141 MB
    with 10,347 presets), since they draw from them directly; the importer
    itself is part 2.
  - **Tests.** 20 tests: the store against a temporary folder (one read,
    cache updates, hand-made files, background load with a save and a
    delete in between — the delete made deterministic, since a load that
    had already read the file brought it back — and batched saves in the
    pack's order), the change broadcast on the page, the stream server
    stripping sources and serving them behind the token, the web bridge,
    the visualizer's rebuild rule and the engine waiting for a source (and
    saying so once if a page ever gets a sourceless preset with no way to
    fetch it). 26 of 26 mutations are caught.
- **Large preset libraries (#574, part 2 of 2: the importer)** · done. The
  MilkDrop panel imports a whole library from a ZIP pack, from a folder, or
  from one found on the machine. Two steps: a scan shows what will be added —
  presets, textures, MB, and what will be skipped — and nothing is copied
  until the user confirms. The plan stays in the main process; the page only
  gets its summary and a token.
  - **What is taken.** `.milk` files in nested folders; images in `textures`
    or `sprites` folders; images lying next to the presets only when a
    preset asks for them by `sampler_<name>` (MilkDrop looks in the preset's
    folder too) — a preview picture beside each preset is not a texture, and
    the summary lists those images apart instead of counting them into the
    size. Skipped and reported: `.milk2` (#567), presets over 450 KB,
    textures over 8 MB, encrypted or unsupported ZIP entries; macOS
    `__MACOSX` and AppleDouble leftovers, hidden folders and `node_modules`
    are not looked at. A preset with the same name and the same content is a
    duplicate and skipped; the same name with other content is imported.
  - **ZIP reading** is our own: only the central directory for the scan,
    ZIP64, stored and deflate entries, the CRC checked, each entry inflated
    with a hard output cap, a suspicious compression ratio refused, at most
    200,000 entries, CP437 and UTF-8 names. Only an entry's file name is
    used, so `../../x.milk` cannot write outside (zip-slip).
  - **Textures** are copied into the app's own folder (`milkdrop-textures`
    in the user data), which is looked up after the texture folder the user
    chose: when a name is in both, the user's wins, and a texture already in
    the app's folder with other content is kept and reported. A counter in
    the settings makes every engine — windows, Spout/Syphon, the preview,
    the web overlay — reload its texture list after an import.
  - **Tags.** The first folder below the pack's common prefix becomes a tag
    (#576) unless it is a generic name (presets, milkdrop …); it can be
    turned off.
  - **Search.** Known install folders (Winamp's `Plugins\Milkdrop2`,
    foobar2000's `milkdrop2`, projectM's preset folders) and the user
    folders where portable installs get unpacked, in the order Downloads,
    Desktop, Music, Documents, as the system reports them (OneDrive can move
    them on Windows; the names are localized on Linux). Every subfolder and
    ZIP there is a candidate, and presets lying in one of those folders
    itself are one too. Candidates are searched breadth first — the first
    level of each, then the second — because a depth-first walk spent the
    budget inside the first huge folder and never reached a small pack next
    to it; the first end-to-end run showed exactly that. Finding uses at
    most 60% of an 8-second budget and counting the rest, shared between
    the libraries found. One whose count did not finish is listed with "+"
    (or "not counted") and scanned in full before the confirmation, so the
    confirmation shows the real numbers and nothing is imported from a
    partial scan. If finding ran out of time, the panel says so and points
    to *Import from Folder*.
  - **Measured** in an isolated store with real packs: the Cream of the Crop
    folder was scanned in 1.1 s (9,795 presets, 11 category tags), imported
    in 6.2 s, and imported again in 1.2 s with every preset skipped as a
    duplicate; the original pack's ZIP was scanned in 6 ms and imported in
    287 ms, 14 of its presets already there from Cream. In an isolated copy
    with the panel driven: the search listed a test pack and the libraries
    in the user's own Downloads in 5–7 s; importing the test pack added 79
    presets tagged Dancer (74) and Fractal (5) and copied `worms.jpg` into
    the app's folder, and the visualizer window loaded it with no texture
    folder chosen. A web overlay opened in a real browser before the import
    asked for its texture list again after it and loaded `worms.jpg` from
    the server when a preset needing it was chosen. An 80,000-preset folder
    the search could count only to 10,013 was listed as "10,013+"; *Import*
    scanned it again (10.8 s), the confirmation showed 80,000 presets and 80
    folder tags, and cancelling imported nothing. The English UI was checked
    the same way.
  - **Not done:** `.milk2` (#567); RAR and 7z packs; a ZIP inside a ZIP or
    inside a chosen folder is not opened; the search does not look at other
    drives or anywhere outside the places above — *Import from Folder*
    reaches those.
  - **Tests.** 29 tests: 7 for the ZIP reader (with a hand-written ZIP
    writer, ZIP64 included) and 22 for the importer — real temporary
    folders and archives, zip-slip, duplicates, textures, tags, the search
    order and breadth-first finding (made deterministic with a file budget
    instead of time), a library found but not counted, the rescan, the
    main-process handlers, the engine's texture counter, and the panel
    drawn with a fake DOM, confirmation and rescan included. 57 of 57
    mutations are caught.
- **Preset thumbnails (#575)** · done. The MilkDrop panel's list gets a
  *Layout* choice, *List* or *Grid*. In the grid every preset shows a
  thumbnail, drawn once in a hidden window and kept in the user data
  (`milkdrop-thumbs/`).
  - **Recipe, measured** on a seeded 200-preset sample of the corpus: a
    black start; 60 frames of the demo sound at 1/30 s; drawn at 640x360
    and scaled to a 256x144 WebP (~3.6 KB). A fixed seed image (a builtin
    preset for 45 frames, then a hard cut) lowered the black thumbnails only
    from 20 to 18 — fixing four and breaking two — made each job 45% longer
    and painted its own colours into the thumbnails of presets that draw
    nothing like it. 90 and 150 frames gave 20 and 22 black thumbnails (some
    presets fade out), at a median of 350 and 538 ms against 259 ms. Drawing
    at 640x360 instead of 320x180 barely moved the time (250 against 259 ms
    median): the work is the per-frame code, not the pixels.
  - **The same every time.** Each thumbnail is drawn by a new engine
    instance, whose context `dispose` releases, from black buffers.
    `Math.random` and the preset's seed come from the key. A texture the
    preset asks for is waited for right after the frame that asks, and a
    thumbnail whose texture does not arrive within 8 s is not written;
    neither is one whose frames were not all drawn on a live context (with
    no context the engine draws a placeholder, after a loss it keeps the
    last frame — either would be kept for good under a content key). A
    crashed drawing process is replaced instead of making every later cell
    wait for the 30 s limit. Checked in the real page: seven presets, each
    drawn after two different busy presets, gave the same bytes both times
    — the five busiest of 40 (6.8–13 KB), a textured one and one using
    `sampler_randNN`. Also checked under load (below): one preset drawn 48
    times with a visualizer window drawing MilkDrop and the CPU busy gave
    the same bytes every time.
  - **Key** = a hash of the recipe (the bytes of every file the thumbnail
    page loads, plus the sizes and the frame count) + the preset's source +
    a signature of the textures it asks for (name, size, modification time;
    the whole list for `sampler_randNN`). An engine change (#580, #567)
    therefore retires every thumbnail by itself, an edited preset or a
    changed texture gets a new one, and two presets with the same content
    share one. Once per session, files no current preset produces are
    deleted.
  - **Panel.** The visible cells are asked for; cached thumbnails come back
    at once, the rest as they are drawn, newest request first, one at a
    time. A waiting cell is striped and a failed one has a dashed frame, so
    neither looks like a thumbnail that is really black (about 9% are). The
    layout is the viewer's own choice, kept in browser storage rather than
    in the settings. Images come through an `sv-thumb:` protocol that
    accepts only a key and reads only the thumbnail folder. The hidden
    window closes after 20 s idle and when the panel closes — otherwise it
    would keep the app from quitting.
  - **Found on the way — a picture from another window in a new buffer.**
    The engine allocated its render targets empty and cleared them with
    `gl.clear`. With another MilkDrop context drawing on the same GPU and
    the CPU busy, a freshly allocated feedback buffer could still hold that
    context's picture, and the feedback loop grew it: a preset whose
    thumbnail is black came out as the starburst the visualizer window was
    showing at the time, in 13 of 24 draws with the flash limiter off and 3
    of 16 with it on. Neither condition alone did it (18 of 18 clean with
    the window drawing bars under load, and with the window drawing MilkDrop
    and the CPU idle). The same GPU, context attributes and formats were
    reported every time. Targets are now allocated from zeros — a shared
    zero buffer that is never written (8 MB at 1080p) — and the clear
    stays; the same conditions gave 0 of 48. This is not only about
    thumbnails: any window whose buffers are allocated again (a second
    window opening, a resize, a restored context) and the video export
    could start from another window's picture. Drawing alone is unchanged:
    200 presets gave identical results before and after. The price is paid
    only when buffers are allocated: a full rebuild of the targets at
    1920x1080 (feedback, blur and flash limiter) takes 8.6 ms instead of
    3.3 ms, less than one frame.
  - **Found on the way, smaller:** `sampler_randNN` picked from the texture
    list in the order the file system returned — alphabetical on Windows,
    arbitrary on Linux — so the same preset could get another texture on
    another machine; the list is now sorted the way the measurement script
    sorts it. The importer (#574) did not strip the filter/wrap prefix from
    sampler names, so a preset asking for `sampler_fw_worms` did not bring
    the `worms.jpg` beside it; now it does. The builtin presets module gave
    Node nothing; the main process now reads their sources from it. The
    light colour sampler (#589) read its 64x16 canvas with `getImageData`
    about 30 times a second and Chromium warned about it — the smoke test
    caught the warning once lights were set to take MilkDrop's colours; the
    downscale stays on the GPU and only the 4 KB result is read back from a
    canvas made for reading.
  - **Found on the way — the smoke test could drive real lights.** The smoke
    test and the screenshot tool run on the user's own profile. With
    Dynamic Lighting on in the settings, the app drove the lights at
    start-up in those runs too, and the smoke test itself turns OpenRGB on
    in the panel. As with the camera, which automation never opens, the
    physical outputs are now off in these runs: every Dynamic Lighting
    setting goes through one function that sends it switched off, the
    device scan is skipped, and OpenRGB and Art-Net are never started.
    Diagnostics (`--diag`) still drives the lights, since that is what it
    is for.
  - **Measured** in an isolated copy with 120 corpus presets and the panel
    driven: the first thumbnail after 1.0 s, the 20 visible cells full in
    10–17 s. With a visualizer window drawing MilkDrop at 75 Hz, 20 s idle
    against 20 s while 31 thumbnails were drawn: frame time p99 13.5 against
    13.6 ms, longest frame 17.2 against 26.7 ms, none over 33 ms either way
    — so no pause between jobs was added. Asking for 40 cached thumbnails
    took 2.9 ms (median round trip from the panel) with no texture folder
    and 4.2 ms with the corpus texture pack chosen, so the texture listing
    is not cached. The English UI was checked.
  - **Not done:** thumbnails in the web remote and in the list view;
    drawing every thumbnail ahead of time (only what is looked at is drawn;
    10,000 presets would take over an hour); a thumbnail shows the first two
    seconds, not a preset's later look. Thumbnails always use the engine's
    defaults (MilkDrop fidelity on, mesh 64, smooth lines, flash limiter
    on): with other settings the live picture differs a little.
  - **Tests.** 22 tests: recipe and page files, key and texture signature,
    the queue (cache, one job per key, newest first, failure, staleness,
    cap, clear), cleanup, the protocol, the page driver with a fake engine
    (new instance per job, seeding, texture wait and timeout, no or lost
    context, a frame not drawn), the builtins
    in Node, the main-process pins, and the panel's grid with a fake DOM.
    The smoke test draws a builtin preset's thumbnail through the whole
    chain — the recipe files read from the package, the hidden window, the
    protocol and the panel's CSP — into a temporary folder, not the user's
    data. One engine test drives `_makeTarget` against a fake GL: a zero
    array of the right type and length for both formats, the unpack
    alignment set first, the clear kept, the buffer shared and grown. One
    checks that the light sampler reads only the small canvas made for
    reading, and three check that every path to the lights passes the
    automation flag. 57 of 58 mutations are caught; the survivor removes
    the "no context" check, which the frame counter already makes (without
    a context no frame is drawn).
- **Every preset in the list (#635)** · done on `main`. The list and the
  grid used to show only the first 400 presets of the current filter, with
  a note to narrow the search. Now every preset can be scrolled to.
  - **Only what is in view is built.** Above 200 presets the panel draws the
    rows in view plus six on each side; two empty boxes above and below keep
    the scroll bar at full length. The row pitch and, in the grid, the
    column count are measured from the drawn rows, so the CSS stays the one
    source of both. Rows still in view are reused when the window moves,
    and the grid asks thumbnails only for the cells that exist.
  - **Measured** in the app with 10,347 presets: the list is 17–24 rows in
    the DOM and the grid 47–85 cells; scrolling to the end shows the last
    preset; a click in the middle keeps the chosen preset highlighted and in
    view after the redraw; a full panel redraw takes 32–41 ms. No
    exceptions.
  - **Fixed on the way.** The window first redrew on `requestAnimationFrame`;
    a window in the background gets no frames, so the list stayed on its
    first rows. It now redraws in the scroll handler, which only rebuilds
    when the range changes.
  - **Tests** (4): a small library is drawn whole with no boxes; a
    10,347-preset one draws a small window with the boxes at the right
    height; neither the cap nor its note remains; the boxes do not shrink in
    the list and span every column in the grid.
- **A preset generator of our own, and mash-ups (#579)** · done. The
  generator came first; the mash-ups are described after it.
  - **What it does.** *Studio → MilkDrop Preset Generator* writes an
    original `.milk` from four sliders and a seed. Energy sets how strongly
    zoom, rotation, warp and the size and brightness of shapes and waves
    follow bass, mids and treble; warmth picks the palette (icy blue,
    violet, pink, orange); density adds custom waves, shapes, shape
    instances and per-pixel terms; motion scales every time coefficient.
    Six motion patterns (tunnel, vortex, rings, current, bloom, breath), six
    wave patterns, four shape patterns (a breathing core, orbiting
    instances, a rotating frame, and a textured shape that draws the
    previous frame into itself), four composite and two warp shaders — all
    written for this app, in MilkDrop 2's file format. The version lines are
    written only when there is a shader, so a shaderless preset is a
    MilkDrop 1 file.
  - **Preview, then save.** *Generate* loads the preset through the
    MilkDrop panel's own selection path — the layer stack switches to
    MilkDrop, the history records it, every window shows it — without
    saving it. Rating, favorite and tags stay off for an unsaved preset, ◀
    skips it and *Next* goes on from the top of the list. *Save to Library*
    saves the generator's last result, not whatever is on screen:
    auto-advance may have moved on. The id comes from the code
    (`md_gen1_72-15-60-88-2n9c`), so saving the same preset twice leaves one
    file. The author is *Generator* — *Üretici* in the Turkish interface:
    like the name, it is written in the interface's language when the
    preset is saved — so the author filter lists the generated presets
    together as long as the language stays the same.
  - **A code brings it back.** `energy-warmth-density-motion-seed`. Spaces,
    capitals and leading zeros read as the same code; an axis above 100
    makes the code invalid instead of clamping it to another preset. A
    slider keeps the seed: each part draws from its own random stream and
    the number of draws does not depend on the axes, so warmth changes only
    colours and density adds elements without re-rolling the palette. The
    same code writes the same file on Windows and Linux under Node 20 and
    22: every number written goes through arithmetic and rounding only;
    sin, pow and exp run in the preset, not in the generator. Seven golden
    hashes pin it, and a change to the patterns must bump the version in
    the id so earlier saves are not overwritten.
  - **Safe by construction.** Invert, solarize, brighten and darken stay
    off; no step functions (`above`, `below`, `if`) and no `rand`. Colour
    and alpha expressions are built from the numbers they print, so they
    stay in [0, 1] at any volume — MilkDrop wraps a colour above 1 instead
    of clamping it, and a wrap flickers with the beat. Bass, mids and treble
    are capped at 2.5 inside the preset. A warp shader dims the picture
    itself, independent of the frame rate (`q8 = pow(decay, 30/fps)`).
  - **Measured.** 200 generated presets — every 0/100 corner of the four
    axes twice, and 168 random points — each drawn for 5 s at 320×180 with
    silence, the demo sound and a loud bass line, flash limiter and reduced
    motion off. No shader stage fell back to the fixed pipeline, and all
    200 were clean with all three sounds: never black (at least 4% of the
    screen lit in silence, 9% with sound), never washed out (at most 33%
    near white), at most 2 flashes a second in any sixteenth of the screen
    (in 2 of the 600 runs; 587 had none), and never frozen (at least 4.7%
    of the pixels visibly changing within a second). A frame took 3.0 to
    3.4 ms (median). 40 of them at 960×720: all clean, at most 15% near
    white, at most 2 flashes a second (in 1 of the 120 runs). All of these
    figures come from the committed generator, measured again after the
    last change. Every line and statement longer than
    30 characters in 2,000 generated presets (73,405 fragments) was looked
    up in the 10,332-preset corpus (30,563 distinct long lines): none is
    there. In an isolated copy the card generated a preset and the
    visualizer window drew it, a slider kept the seed, a typed code brought
    its preset back, saving twice left one file, the favorite worked after
    saving, and the English UI had no Turkish left.
  - **Found by the measurement.** A sparse preset with only the main wave
    came out nearly black: the wave is a thin line, and modes 1, 2, 3 and 5
    draw the left channel against the right, which collapses to a point in
    silence. A sparse preset now always gets one custom wave, those modes
    and a dotted main wave need at least two elements, and the centre is
    darkened only when density leaves something elsewhere. A decay of 0.99
    let a thick additive line drawn in the same place every frame fill 61%
    of the screen with white, even in silence: decay stops at 0.98 and the
    main wave's alpha follows it. A ring or a round core that only rotates
    looked frozen in silence: both now change over time. An edge-sharpening
    composite made a fast Lissajous figure flash three times a second in
    one part of the screen: its gains are lower.
  - **Not done:** a MIDI/OSC action and a web-remote button that generate
    or mix.
  - **Mash-ups.** The same card builds a preset out of six parts of the
    presets in the library: the look (decay, gamma, echo, the four flags,
    the main wave, borders, motion vectors, the rating), the motion
    (`per_frame_init`, `per_frame`, `per_pixel` and zoom, rot, cx, cy, dx,
    dy, warp, sx, sy, `fWarpAnimSpeed`, `fWarpScale`, `fZoomExponent`), the
    custom waves, the custom shapes, the warp shader, and the composite
    shader with the blur ranges (`b1n`…`b3x`, `b1ed`) — `GetBlur`'s scale
    comes from them and the composite shader reads the blur most. Every
    key belongs to exactly one part; the list was counted from the corpus
    (86 header keys), and an unknown key goes to the look. A part comes
    whole from one preset and its lines are copied as they are, numbers
    included. The version lines are written anew from the presets that give
    the shaders, since MilkDrop 2 reads a shader only when its version is
    above zero. Written from a description of the behaviour in our own
    words; MilkDrop 2's mash-up code was not opened.
    - *New Mash-up* draws each part from the presets the MilkDrop panel's
      list shows — its search and filter apply — and only from presets that
      have the part. Warp and composite come out "none" 12% of the time:
      in a library of mostly MilkDrop 2 presets every mash-up would
      otherwise get both shaders, and the look's fixed pipeline (echo,
      gamma, flags) would never run. A single part can be drawn again, or
      all six can start from the preset on screen; an unsaved preview (a
      generated preset or a mash-up) is never in the list, so it never
      gives a part. ◀ ▶ step through a history of recipes (part → preset);
      a recipe whose preset was deleted is skipped. The id comes from the
      recipe (`md_mix`, the rule version and two 32-bit hashes; the
      version is 3 since #580), so the same mash-up saved twice leaves one
      file, and the version in it keeps later rule changes from
      overwriting earlier saves.
    - *Part tests* decide which presets can give a part: a non-comment
      equation line, an enabled wave or shape block, a non-empty shader
      line. They first worked on the text without parsing it (13.5 µs a
      test); since #580 they read the file the way MilkDrop does (0.04 ms)
      and a shader counts only if MilkDrop draws it.
  - **Mash-ups measured** on the whole 10,332-preset corpus. The part tests
    agree with the parser for every preset and part. A mash-up whose six
    parts come from one preset is that preset again for all 10,332 —
    equations, waves, shapes, shaders and every parameter; only 5 files
    get different version lines, all malformed or old headers (three with
    `MILKDROP_PRESET_VERSION` but no `PSVERSION`, one declaring a composite
    shader that is empty, one version-200 file). In 5,000 random mash-ups
    (warp and composite "none" one time in ten) every part equals its
    donor's, parameters split by part, and the version lines match the
    shaders. 300 random mash-ups ran in the engine (214 with a warp shader,
    221 with a composite one): no shader stage or equation failed that did
    not fail in its own preset, and there were none of those either. In an
    isolated copy with 40 corpus presets: a search in the MilkDrop panel
    left 20 in the list and six mash-ups drew 14 different presets, all
    from those 20; the visualizer window drew the mash-up; drawing one part
    again changed only that part; ◀ went back; saving twice left one file;
    the English UI had no Turkish left.
  - **Found by the mash-up measurement.** The composite part's blur ranges
    were first taken for a shader, and 308 MilkDrop 1 presets that have
    them got version lines for a composite shader they do not have; only
    `comp_N` lines count now. One corpus file writes the same key twice
    (`shapecode_2_enabled=1`, later `=0`): our parser keeps the last value
    and the part test follows it. Which one MilkDrop 2 keeps was not
    checked here (#580). A check of the English interface found two names
    that did not stay names: the interface splits text at " · " and
    translates the pieces, so a mash-up saved as "Karışım · …" read
    "Blend · …", and one generated word pair, "Dingin Halkalar" ("Still
    Rings"), is a builtin preset's name. Mash-up names now use ": ", the
    ring nouns are "Çemberler" and "Circles", and a test runs every
    generated word pair and a mash-up name through the English
    translation.
  - **Tests.** 37 tests. 24 for the generator: the code and id (round trip,
    one spelling, invalid codes, one file in the real store), determinism
    and golden hashes, 512 presets on an axis grid compiled block by block
    with every function known, shaders translated without hard or
    approximate notes, number formatting, nothing that flashes, colours in
    range at five volumes and five times, decay, gamma and the main wave's
    alpha, the rules the measurement found, the four axes' effects averaged
    over 60 seeds, the independent streams, and the three range helpers
    directly. 13 for the panel with a fake DOM: an unsaved preview leaves
    rating, favorite and tags alone, ◀ skips it, saving writes the last
    result under the same id and the list takes it at once, the code field,
    the sliders, 🎲 and the wiring. 26 of 26 mutations are caught. The
    mash-ups add 19: 10 for the module — every key's part, one-preset round
    trip, mixed presets part by part, lines copied as they are, version
    lines (MilkDrop 1 look with MilkDrop 2 shaders, none, composite only,
    version 3 kept, a shaderless MilkDrop 2 file kept), "none" taking the
    blur ranges with it, the part tests against the parser on edge cases
    from the corpus, id and name, and candidate picking — and 9 for the
    panel with a fake DOM, the search typed into the MilkDrop panel's real
    search box: parts only from the visible list and only from presets
    with the part, the mash-up's text from its donors, one part drawn again
    leaving the others, starting from the preset on screen (and never from
    an unsaved preview), a "none" part drawn again always giving a preset,
    the history skipping a deleted preset, saving the mash-up and not the
    generated preset, and the rows. One more checks the names against the
    English translation, and the card's wiring test now also requires the
    mash-up module before the panel. 23 of 23 mutations are caught; a 24th
    was equivalent, and the branch it changed was removed. Putting back
    the old ring nouns, the " · " in mash-up names or removing the
    module's script tag each fails a test.
- **An in-app preset editor (#578)** · done on `main`.
  - **What it does.** *Studio → MilkDrop Preset Editor* opens the preset
    on screen. Frame and pixel equations, the four custom waves (init, per
    frame, per point), the four custom shapes, the warp and composite
    shaders, the main values and the whole file text each have a tab. A
    change reaches the running preset about 0.4 s after typing stops, as a
    new version of it loaded without a blend and without an entry in the
    ◀/▶ history; automatic switching pauses while the editor is open and
    comes back as it was when it closes.
  - **Errors point at the preset's own line.** Each statement is parsed on
    its own, the way MilkDrop reads the block (comments cut per line, lines
    glued, statements split at top-level `;`), and its error is reported at
    the line where it starts, with the key (`per_frame_14`) and the
    preset's own text — not the engine's rewritten code. An unclosed or
    extra parenthesis and an unknown function are named as such; with
    fidelity on, the list also says that MilkDrop drops the whole block.
    Shaders are translated and compiled in a WebGL context of the panel's
    own; the GPU compiler's line is mapped back to the preset's shader line
    by the tokens they share, since the translator rewrites lines.
  - **Sliders for zoom, warp, rotation, decay and echo**, with a note when
    the preset's equations rewrite the value every frame: whether they
    compute it from itself (the slider changes where it starts) or
    overwrite it (the slider has no effect), with a link to that line.
  - **The original never changes.** *Save as a New Preset* writes a new
    library entry; later saves update that copy, *New Copy* makes another.
    Closing without saving brings the original back on screen. A stage
    whose version line makes MilkDrop ignore its shader text is pointed out.
  - **The file stays the file.** Only changed blocks and values are
    written; everything else keeps its bytes, line endings included. A
    block is read with MilkDrop's own reader (up to the first missing
    number; for a repeated number, the line its search lands on). Measured
    over all 10,347 corpus files: rewritten unchanged, every one is
    byte-identical; every block read equals what MilkDrop reads; adding a
    line to one block and changing two values changes exactly those in
    MilkDrop's reading. In the app a line added through the editor was
    read back from the running engine, a broken block was dropped exactly
    where the editor said, and closing restored the original preset and
    the lock.
  - **Tests.** 12 for the text side (reading, byte-identical writing,
    placement of new blocks, values, error lines and messages, gluing and
    comments, overridden values, GLSL line mapping) and 7 for the session
    (opening the preset on screen, a new id per change without history,
    errors, saving as new and updating, closing, starting over); the
    panel is in the i18n source scan.
  - *Not done:* no syntax highlighting or autocompletion; shader errors in
    the part before `shader_body` are mapped by similarity and can be
    missed; a wave's or shape's parameters (colour, sides, point count)
    are edited as text in the *Text* tab rather than with controls.
- **MilkDrop 3 compatibility: Automatic / MilkDrop 2 / MilkDrop 3 (#567)** ·
  the parts that can be pinned down are done on `main`; the rest is below
  with the reason.
  - **Where the rules come from.** MilkDrop 3's public repository still
    carries MilkDrop 2.2-level source (`NUM_Q_VAR 32`, four wave and shape
    slots), its example presets ship only inside a 92 MB installer, and the
    only description of the extensions is its README: 16 custom shapes and
    waves, q1–q64, eight new simple waveforms (16 in all), `get_fft(pos)`
    and `get_fft_hz(freq)` in shaders, `mouse.x/y/z/w` in shaders, `.milk2`
    double presets, 27+ transitions by name and seven hard-cut modes. The
    installer was not run or unpacked: an untrusted binary.
  - **A Preset Format setting**, next to MilkDrop Fidelity and separate from
    it: fidelity picks MilkDrop's values, the format picks whose file rules.
    *MilkDrop 3* reads 16 wave and shape slots and carries q1–q64 from the
    frame equations to the pixel equations, the waves and the shapes;
    *MilkDrop 2* reads four slots and q1–q32 (q33 and up are then ordinary
    variables that do not cross between the equation blocks, as in
    MilkDrop 2). Switching it rebuilds the running preset only when that
    preset's rules change. The panel names the extensions the selected
    preset uses.
  - **Automatic** reads a preset with MilkDrop 3 rules when it enables or
    has code in slots 6–16, uses q33–q64 in its equations, or calls
    `get_fft`/`get_fft_hz` or reads `mouse.` in a shader. Two other signs
    are deliberately not counted: over the 10,347-preset corpus, 7 files
    enable or code the fifth slot (162 carry its keys) and 5 write a wave
    mode of 8 or more — all MilkDrop 2-era files whose authors saw
    MilkDrop 2 ignore the slot and take the mode modulo 8. With that rule
    Automatic reads no corpus preset as MilkDrop 3, and old and new engine
    agree to the bit on every output of every corpus preset, fidelity on
    and off — except those 7 files with fidelity off, where the old reader
    drew the fifth slot MilkDrop 2 never reads. A genuine MilkDrop 3 preset
    that uses only a fifth slot is read as MilkDrop 2 in Automatic; the
    MilkDrop 3 setting reads it fully.
  - **Hard cuts 1–6 of MilkDrop 3**, offered in Automatic and MilkDrop 3
    and hidden in MilkDrop 2 (a selected one falls back to MilkDrop 2's
    there): bass above 1.5 (1 and 6) or treble above 2.9 (2–5), each
    against its long average, once at least 0.2 / 0.5 / 1 / 3 / 5 s have
    passed since the last change (a pick by hand counts); in 4, treble
    above 8 does not wait. Two numbers are our choice, as the README gives
    none: mode 6 waits 0.2 s like mode 1, and mode 4's "at once" still
    waits 0.2 s, or treble staying above 8 would change the preset every
    frame.
  - **The editor follows the format**: with MilkDrop 3 rules its wave and
    shape pickers offer 16 slots; with MilkDrop 2 rules four, and lines of
    the other slots are kept untouched when the file is written.
  - **Tests.** 10: the detection signs and the Automatic rule, 16 against 4
    slots in both readers, q33–q64 crossing (and not crossing) into pixels
    and waves, a MilkDrop 2 file giving the same outputs under both rules,
    the engine rebuilding only when the rules change, the setting's
    default, the three hard-cut rules, the MilkDrop 2 fallback, and the
    editor's slots.
  - *Not done, as nothing describes the behaviour:* the eight new simple
    waveforms (modes 8–15 are still taken modulo 8, as MilkDrop 2 does);
    `get_fft`/`get_fft_hz` and `mouse` in shaders (a shader using them does
    not compile and its stage falls back to the fixed path, as for any
    shader that fails); q33–q64 in shaders; `.milk2` double presets and
    their blend patterns (import still says they are not supported); the
    new transitions, known by name only; hard cut 6 loading a particular
    preset on very loud bass, and hard cut 7's effect; 500-point shapes.
    Any of these can follow once a description or sample files are
    available — reading MilkDrop 3's own presets needs them outside the
    installer.
- **Fidelity follow-ups (#580)** · the fixed composite, the stage rule,
  MilkDrop's defaults, the hue colour, the values that stay in the file,
  MilkDrop's way of reading a file, its expression compiler's rules and
  the scope of expression variables are done; the other audits are next.
  - **Checked against the source.** Nullsoft's own code
    (jecassis/foo_vis_milk2 5b44cea) and, for the fixed pipeline's blend
    passes, the D3D9 code the D3D11 fork was ported from (BeatDrop
    53d83ee). Both agree on everything below. Expressions are the
    exception: the D3D11 fork evaluates them with projectM's
    re-implementation by default, which differs from MilkDrop in places
    (its `%` keeps the sign, its memory index adds 0.0001), so there the
    reference is Nullsoft's compiler, ns-eel2, as BeatDrop carries it.
  - **Which stage draws.** MilkDrop picks a preset's warp and composite
    shaders by version, not by whether shader text exists. A file with no
    `MILKDROP_PRESET_VERSION`, or one below 200, is a MilkDrop 1 preset and
    any shader text in it is ignored; 200 uses `PSVERSION`, 201 and above
    `PSVERSION_WARP` and `PSVERSION_COMP`, each 2 when missing. A stage with
    a version but no text gets a shader MilkDrop writes at load time with
    the file's decay, gamma, echo, hue and flags baked in, so per-frame
    changes to them are ignored there. With fidelity on the engine follows
    this, and switching fidelity rebuilds the running preset's stages. In
    the corpus it changes one preset: a composite with a version and no
    text, whose per-frame code writes gamma and echo that MilkDrop ignores.
    The corpus has no MilkDrop 1 file carrying shader text.
  - **The fixed composite** — every preset without a composite shader,
    2,128 in the corpus. MilkDrop draws its flags with blend passes of a
    white quad: brighten inverts, squares and inverts again, so it is
    `1−(1−c)²`, and solarize multiplies by the inverse and then adds the
    result to itself, so it is `2c(1−c)`. The engine used `sqrt(c)` and
    `4c(1−c)`, which are what MilkDrop writes into a shader it generates,
    not what it draws for these presets. 410 presets turn brighten on and 83
    solarize. Echo orientation is `(int)x % 4` with C's sign rule, where the
    engine rounded (38 presets write `echo_orient` per frame). Gamma draws
    the picture again additively, so below 1 it is not applied while echo is
    on (2 presets). When two presets whose echoes point different ways
    blend, the echo now fades out before the snap point and back in after
    it, instead of flipping.
  - **MilkDrop's defaults for keys a file does not write**: decay 0.98,
    gamma 2.0, echo zoom 2.0, wave alpha 0.8, motion-vector length 0.9 and
    grid 12×9, border size 0.01, inner border colour 0.25. The per-frame
    reset wrote the pool's 0 back every frame, so a preset without `fDecay`
    left no trail and one without `fGammaAdj` rendered at half brightness,
    and the engine's own "decay missing → 0.98" check never fired because
    the reset made the name exist. Init code sees the defaults too, as in
    MilkDrop.
  - **A centre of 0 is a centre.** `cx` and `cy` of 0 put rotation and
    stretch in the corner; the engine turned an explicit 0 into 0.5 (84
    presets write it in the header). A zoom or stretch of 0 still falls
    back, since it divides by zero in MilkDrop too.
  - **Our own presets write MilkDrop's key.** The five builtin MilkDrop
    presets and the generator wrote the main wave's alpha as `wave_a`, the
    name per-frame code uses. MilkDrop reads `fWaveAlpha` from the file —
    every corpus preset writes that and none writes `wave_a` there — so in
    MilkDrop these presets drew the wave at its default 0.8. They now write
    `fWaveAlpha`. The engine reads both, so nothing changes on screen here:
    the same generator code gives the same picture, and its golden hashes
    were renewed without a new generator version.
  - **Measured.** Rendered through the engine on the GPU: a warp shader
    writes a known flat colour — or a UV gradient for the echo — into the
    buffer, the composite takes the fixed path, and every flag, gamma and
    orientation case read back within 2/255 of MilkDrop's formula, with
    fidelity on and with it off (66 of 66). The 900-preset sample with the
    texture pack sorts into the same classes before and after (882 clean,
    12 blown, 4 frozen, 2 black). The last ten of 60 frames compared between
    `main` and this change: among 120 brighten presets, 99 changed by more
    than 1% (median 3.8%, darks darker: median brightness 0.181 → 0.152);
    among the 83 solarize presets, 63 changed and the median brightness
    roughly halved (0.291 → 0.112), with four more near black; 23 of 49
    presets with a centre of 0 and 7 of 38 that write `echo_orient` changed.
  - **Mash-ups follow the same rule.** A preset whose shader MilkDrop
    ignores cannot give that part, and the version written for a shader is
    the one its preset has for that stage. A recipe from the history can
    therefore give different version lines than before — a warp from a
    preset with `PSVERSION_WARP=0` was written as version 2 and drawn — so
    the mash-up rule version went from 1 to 2: a mash-up saved under the
    old rule keeps its file, and saving the recipe again writes a new one.
  - **The hue colour, as MilkDrop gives it** (found while finishing the
    first change). MilkDrop hands every composite shader the full hue
    colour, and the engine had applied `fShader` there as well (see the
    corrected #560 entry). With fidelity on, preset shaders get the full
    colour again. Their corners were mirrored top to bottom too: MilkDrop
    weighs them by the composite grid's screen position, with y at 1 on top
    (plugin.cpp:1475-1490), and our translation flipped y. On the fixed
    composite the amount is the file's `fShader`, blended linearly through a
    transition like MilkDrop's other file values; 16 presets write `fshader`
    in per-frame code, which MilkDrop never sees. It is no longer clamped to
    1, and each draw's corner colour goes through `COLOR_NORM`, so the 16
    presets with `fShader` 10 wrap into other colours as in MilkDrop. The
    quad is interpolated as MilkDrop's two triangles, not bilinearly, and a
    generated composite stage no longer gets a partial `fShader` twice. Echo
    fading during a blend now looks at the new side's blended echo alpha, as
    MilkDrop does, so the old echo fades out even when the new preset has
    none.
  - **Measured.** Four pure colours read back from the screen: corner 0
    sits top right in shaders and top left on the fixed quad, as in
    MilkDrop, and the quad's centre is the mean of corners 1 and 2. The
    fixed composite through the engine: 72 of 72 cases within 2/255,
    including gamma 3.7 with echo 0.5, which is eight draws; a simulation
    that rounds after every draw, as MilkDrop's 8-bit buffer does, differs
    from our single rounding by at most 0.6/255 in those cases. The last
    ten of 60 frames against `main`, up to 120 presets a group:
    - shader presets that do not read `hue_shader`: 120 of 120 identical;
    - `fShader` at 0: 95 of 120 changed by more than 1%, and their median
      saturation went from 0.006 to 0.150;
    - `fShader` 1 or more, where only the corners move: 90 of 120 changed,
      median 4.3%;
    - partial `fShader`: 28 of 36 changed;
    - fixed composite with `fShader` above 0.001: 30 of 120 changed,
      median 0.5%, and 12 of the 16 at 10;
    - fixed composite without it: rounding only, the largest mean change
      0.36%.

    On the 900-preset sample one preset moves from blown to clean (882 →
    883 clean): it scales its picture by `hue_shader`, which was white on
    `main`; rendered alone its brightness goes from 0.555 to 0.507 and its
    share of pixels at full from 45.8% to 41.7%.
    With fidelity off the fixed composite and the control group stay
    byte-identical; presets that read `hue_shader` differ in at most 0.1%
    of pixels by one level, the same four equal corner colours summed in
    another order.
  - **Keys that fall back to other values.** MilkDrop reads a missing
    `wave_r`, `wave_g`, `wave_b`, `wave_x` or `wave_y` with `rot`'s value as
    the default (state.cpp:1389-1393, the same in the D3D9 code), and `rot`
    is still Default's 0 at that point — so a file without them draws a
    black wave in the corner, where the engine had white and centred.
    Custom shapes that leave out their colours are red inside and green
    outside (state.cpp:619-626), where the engine had white and black. With
    fidelity on the engine now does both. No corpus preset leaves any of
    these keys out, and neither do ours.
  - **Values that stay in the file.** Wave scale and smoothing, the volume
    fade's switch and range, warp speed and warp scale are not per-frame
    variables in MilkDrop; the engine read them from per-frame values, with
    `|| 1` fallbacks. With fidelity on they now come from the file: missing
    smoothing is 0.75 and the fade range 0.75 to 0.95, as in MilkDrop; a
    wave scale of 0 flattens the wave (102 presets) and a warp speed of 0
    stops the warp pattern (4 presets), where `|| 1` turned both into 1.
    Through a transition wave scale and smoothing, the fade range and warp
    scale blend linearly between the two files, and the warp's speed and
    scale are the new preset's for both meshes, since MilkDrop computes the
    warp frequencies once a frame from the new state (milkdropfs.cpp:
    1591-1597); a custom wave takes the wave scale of its own preset,
    unblended (2429).
  - **Measured** against `main`, the last ten of 60 frames: 120 presets
    that write none of these zeros are identical; of the 102 with wave
    scale 0, 12 change and 7 by more than 1% (up to 23%), their waves now
    flat; of the 4 with warp speed 0, one changes, slightly. With fidelity
    off all of them are identical. The 900-preset sample sorts into the
    same classes, preset for preset.
  - **Files read the way MilkDrop reads them.** With fidelity on, a preset
    file goes through a reader that follows MilkDrop's own
    (`parseMilkMd2`; state.cpp _GetLineByName, the GetFast readers,
    ReadCode and the three Import functions, the same in the D3D9 code);
    with it off the old parser stays. MilkDrop first indexes the file line
    by line — a line's name runs to the first `=`, space or line break —
    and then looks the keys up in its own order, trying the line after the
    previous read before scanning from the top. So keys are case-sensitive;
    an indented line has an empty name and is never read; `key value` is
    read and `key = value` is not; a key written twice takes the next line
    or the first occurrence, not the last; integer keys are `%d`
    (`textured=0.05` is off, where we had it on) and float keys take the
    leading number (`.975;` is 0.975); numbered code ends at the first
    missing number; and equation lines lose `//` and `\\` comments and are
    glued with nothing between them, trailing spaces kept. A simulation of
    that reader against our parser found real differences in 25 files of
    the corpus; the engine-side check (`readingsDiffer`: stage versions,
    the numeric keys the engine reads, equations without whitespace) finds
    32 — duplicated keys (4 presets), fractions in integer keys (11), key
    case (2), a per-frame name written in the header, shapes past MilkDrop
    2's four, a `\\` comment, a gap in the numbering. Our builtins,
    generated presets and mash-ups read the same both ways. Turning
    fidelity over rebuilds the running preset only when the two readings
    differ for it, and the stage choice reads the file the same way.
  - **Mash-ups read their donors the same way.** A preset gives a part only
    if MilkDrop reads that part from it, and the version lines written for a
    shader are the ones MilkDrop reads from its donor — a donor writing
    `PSVERSION_comp=3` gives version 2. The same recipe can give different
    version lines than before, so the mash-up rule version went to 3. The
    part test now reads the file (0.04 ms a test, was 0.014); on the whole
    corpus it agrees with the engine for every preset and part, a mash-up of
    one preset reads as that preset for all 10,332, and 5,000 random
    mash-ups keep every part and stage of their donors.
  - **Measured** against `main`, the last ten of 60 frames: 120 control
    presets are identical with fidelity on and off; of the 32 that read
    differently, 15 change with fidelity on, 12 by more than 1% (up to
    32%), and all 32 are identical with it off. The 900-preset sample sorts
    into the same classes, preset for preset.
  - **Expressions follow MilkDrop 2's compiler.** With fidelity on the
    equations run by the rules of ns-eel2 as MilkDrop 2 builds it:
    - truth tests (`if`, `!`, `&&`, `||`, `while`, `bnot`) count |x| of
      0.00001 or more as true, `band` and `bor` need more than 0.00001,
      `==`, `!=` and `equal` compare with the same tolerance, and `<`, `>`,
      `above`, `below` stay exact; NaN is false, and equal to anything;
    - the compiler's own operator names compile (`_aboeq`, `_if`, `_and`,
      `_or`, `_equal`, `_set`, `_addop` and the rest, `_mem`, `_gmem`);
      `_and` and `_or` skip their right side like `&&` and `||`;
    - `%` works on whole numbers without sign — both sides lose their
      sign and fraction, so `(0-7) % 3` is 1 and `5 % 0.5` is 0 — and a
      value outside the signed 32-bit range turns into 2^31, as the x87
      conversion does (written `-7 % 3` it is −1: the minus applies to the
      remainder, see the next item);
    - `&` and `|` work on 64-bit integers;
    - a `megabuf` index is rounded down after adding 0.00001, reaches
      8,388,608 cells, and reads 0 outside them; `gmegabuf` has 2^20
      cells and its index wraps;
    - `rand(n)` returns a real number between 0 and n, not an integer.
    Every block of a preset and its sprites read one switch, so turning
    fidelity over changes all of them in the same frame, and a preset that
    uses the internal names is rebuilt. With fidelity off nothing changes.
  - **Measured** against the previous step, the last ten of 60 frames, 120
    presets per group. Truth tests: 119 of 120 presets with conditions are
    identical, and one moves 4% — it asks `equal(sin(ang), 0)`, where
    sin(π) is 1.2e-16; the three `_aboeq` presets change by up to 29%,
    since the engine did not run that code before. `%`: 118 of 120
    identical; one takes the remainder of negative samples (6%), one
    hashes with numbers past 2^31 and its points pile up (48%). `&` and
    `|`: 120 of 120 identical. Memory: 119 of 120; one computes its
    `gmegabuf` indices (3%). `rand`, which 5,361 presets call: 92 of 120
    identical, 14 change by more than 1%, up to 18%, the median of those
    that change 1.07%. Control groups without the feature are identical,
    and every group is identical with fidelity off. The whole change costs
    no time: 0.62-0.64 ms for a 1,728-point per-pixel frame, 0.71-0.75 ms
    before. The 900-preset sample keeps 899 of 900 classes; the one that
    moves, Goody's Molten Wavepool (blown → clean), uses none of these
    features and renders the same alone before and after (clean,
    brightness 0.038); main itself classed it blown in the sample run, so
    its class there depends on the order of the run, not on this change.
  - **Each block has MilkDrop's own variables.** MilkDrop gives every
    block a virtual machine of its own (state.cpp:213-225): init and
    per-frame share one, per-pixel has one, each wave has one for
    per-frame and one for per-point, each shape has one. Variables and
    `megabuf` belong to the machine; only `reg00`..`reg99` and `gmegabuf`
    are shared by all of them and by both presets of a transition. With
    fidelity on the engine now does the same:
    - `reg00`..`reg99` live in one array for everything, as ns-eel2's
      `nseel_globalregs`; with fidelity off each pool keeps its own;
    - per-pixel gets time, fps, frame, progress, the six audio values, the
      mesh and pixel sizes and the aspect once a frame before per-frame
      runs, q1..q32 after it, and zoom..sy per vertex from what per-frame
      left (milkdropfs.cpp:619-650, 1647-1660); it no longer sees
      per-frame's variables, and what it writes no longer reaches
      per-frame or the drawing;
    - a wave's per-point gets time, audio and the frame counters before
      the wave's per-frame runs, q1..q32 and t1..t8 after it
      (milkdropfs.cpp:2405-2421), and keeps its own variables;
    - waves and shapes read time and audio from before per-frame, not
      the values per-frame rewrote;
    - `loop` and `while` stop at 1,048,576 turns a call
      (`NSEEL_LOOPFUNC_SUPPORT_MAXLEN`), and the engine's budget is wider
      where MilkDrop allows it: 4,194,304 for init, 1,048,576 for
      per-frame code, at most 4,194,304 a frame for one shape over all its
      instances; per-pixel and per-point keep 1,024 a vertex, where
      MilkDrop's cap would freeze the app.
    Per-pixel and per-point code is compiled twice, once per pool, since
    fidelity can flip while a preset runs. Thumbnails clear `gmegabuf`
    and the registers before each render, so a thumbnail no longer
    depends on the preset drawn before it; a video export opens a fresh
    page, so it starts from zero too. Two MilkDrop layers in one window
    share the registers, as they already shared `gmegabuf`.
  - **Measured** against the previous step, the last ten of 60 frames,
    each preset in a fresh page so nothing carries over. Registers: of 120
    presets that use them, 40 change, 38 by more than 1% — the common
    idiom is init writing random values to `reg01`..`reg03` and shapes
    reading them, and the shapes saw 0 and stacked their instances on one
    point. Per-pixel: of 120 presets whose per-pixel code reads or writes
    something per-frame uses (696 in the corpus by a text scan), 46
    change, median 94%; of the 70 whose per-pixel reads a per-frame
    variable it never sets, 31. Per-point: of 120 wave presets, 6 change
    — the text scan counts 868 but ignores statement order and whether the
    wave is enabled; in the one preset checked, per-point sets the shared
    name before reading it. Time and audio before per-frame: the three presets
    the scan predicts change (5% to 28%). Loop cap: of the six presets
    that ran out of budget, four change. Every group is identical with
    fidelity off, and control groups are identical with it on. A preset
    costs about 0.03 ms more to build; a 1,728-vertex frame costs the
    same. The 900-preset sample keeps 899 of 900 classes. The one that
    moves, LuxXx – Benefiscient Prescience (clean → blown), keeps its own
    `x` and `y` in per-frame and hands them to per-pixel as the zoom
    centre; the last vertex used to overwrite them every frame, and now
    the centre stays where the beat put it, as in MilkDrop. Alone in a
    fresh page it differs by 61% and is not blown (brightness 0.62), so
    its class in the sample also depends on the order of the run.
  - **Equations are read and computed the way MilkDrop 2 does, checked
    against MilkDrop's own compiler.** Nullsoft's ns-eel2 (the BeatDrop
    copy the rest of this work follows) was built from source into a small
    command-line tool outside the repository, and the same expressions
    were run in it and in the engine. It showed that several things this
    roadmap had written down were wrong, and what the rules actually are:
    - ns-eel2 does not parse most operators; a preprocessor rewrites
      `= += == < > && || % ^ ! ?: [ ]` into calls, finding each operand's
      extent by scanning the text, and only `+ - * / & |` reach the
      grammar. The engine now does the same when fidelity is on, which is
      where MilkDrop's odd precedence comes from: `-2^2` is −4,
      `3*-7%4` is −9, `2^2^3` is 64, `1<2<3` is 1<(2<3), `a||z&&z` is
      (a||z)&&z, `3|4*2` is 11, and an assignment binds to the term just
      before it, so a line glued to the next one (`g = 1 + b*b = 7`)
      assigns `b` and gives 50, as MilkDrop does; inside parentheses `;`
      becomes a sequence or a space depending on what follows;
    - one statement that does not compile drops its whole block, as in
      MilkDrop (which warns and skips the block); numbers without a point
      are cut to 2,147,483,647, `1e3` and `0x1F` do not compile, `1.5e-2`
      is 1.5 minus 2, a lone `.` is 0, and `$pi`, `$e`, `$phi`, `$x1F`,
      `$'A'` work; a function name used without parentheses does not
      compile;
    - numbers are not guarded. Division by zero gives infinity or NaN,
      `log(-1)`, `asin(2)` and `tan` of a huge value give NaN, and those
      flow through the expression — `min(1/0, 5)` is 5, `above(1/0, 3)`
      is 1 — until an assignment: `=` writes 0 for infinity, NaN and
      denormals, while `+=` and the other compound assignments keep them.
      The earlier note that MilkDrop keeps infinity in the variable was
      wrong; so was giving 0 at the division;
    - MilkDrop runs its code with the x87 rounding mode set to chop, so
      every `+ − × ÷` and `sqrt` rounds toward zero — 0.3·50 is
      14.999999999999998 and `int(0.3*50)` is 14 — and an overflow gives
      the largest double, not infinity; the engine reproduces both,
      detecting the direction of each rounding exactly;
    - NaN compares the x87 way (`<` and `>` true, `<=` and `>=` false,
      `min(NaN, 1)` NaN but `min(1, NaN)` 1), `sin` and `cos` return
      arguments past 2^63 unchanged, `sigmoid` is guarded like MilkDrop's,
      `invsqrt` is MilkDrop's fast inverse square root, and a variable in
      an expression is read when the operation runs, after the other
      operand — `b*(b = 7)` is 49.
  - **Measured.** Every unique block of the corpus (10,757) was compiled
    in both: whether it compiles agrees in all of them (4 fail in both).
    Each was then run for four frames with the same inputs and every
    variable compared: of the 9,486 blocks that do not call `rand`, 17
    differ, all traced to the last bit of `atan2`, `sin` and `cos` — 16 of
    them bouncing-ball presets whose balls start on the same spot in this
    test, where `atan2` of a 1e-18 difference decides the angle. 20,000
    random expressions over special values (0, −0, ±infinity, NaN,
    denormals, 1e300) differ in 0.1%, the same three causes. Rendered in a
    fresh page against the previous step, the 26 presets whose code
    contains an operator pattern that parses differently changed in 25;
    of 60 random presets 46 are identical to the pixel, 7 change by more
    than 1% — traced in each to a last-bit rounding the feedback loop
    amplifies, or to a shape drawing random numbers from a value that
    moved by a bit. With fidelity off nothing changes. Cost: the
    equations take about 20% longer per frame (0.78 → 0.96 ms per preset
    on 200 corpus presets), half of it the exact rounding.
  - **Borders and centre darkening, checked against the source.** Centre
    darkening already matched (a diamond of half-size 0.05, alpha 3/32 in
    the middle fading to 0, x scaled by the aspect). The borders did not:
    MilkDrop draws each ring in clip space from `1 − size` to `1` (the
    inner one inside the outer), as four mitred trapezoids, with the sizes
    unclamped and the 0.001 alpha threshold on the raw value before the
    colour wraps. The engine clamped the width to the screen, skipped a
    negative width and tested the wrapped alpha against 0.002. Running the
    corpus for 30 frames with the values the per-frame code produces: 31
    presets reach a negative outer width, 13 a negative inner one (drawn by
    MilkDrop as a band on top of the outer ring), 29 an alpha that crosses
    one threshold and not the other, and 7 widths above 1 (the trapezoids
    overlap in the middle). The geometry is now MilkDrop's
    (`borderRings`); its tests sample the triangles for coverage.
  - **The blur chain, checked against the source** (`BlurPasses`,
    `blur1_ps.fx`, `blur2_ps.fx`). Weights, paired tap distances, the
    number of passes, the progressive min/max chain and the edge darkening
    on the first vertical pass already matched. The `+1 texel` offsets in
    MilkDrop's blur shaders make up for Direct3D 9's half-pixel rule at a
    2:1 reduction, so the net sampling position is the texel centre — which
    is where the engine samples. One difference: MilkDrop applies each
    level's min/max in the HORIZONTAL pass and writes to an 8-bit target,
    so brightness outside the range is clipped before the vertical blur;
    the engine applied it in the vertical pass on half-float targets and
    never clipped. With fidelity on it now scales in the horizontal pass
    and both passes saturate to 0..1. It shows in presets that read a blur
    level and narrow its range: 246 of the 7,379 corpus presets that read
    one. The 8-bit rounding of each pass is not reproduced.
  - **The fixed warp path and the blend snap point, checked against the
    source** (`WarpedBlit_NoShaders`, `RunPerFrameEquations`). Matching:
    the previous frame sampled bilinearly and multiplied by the vertex
    colour, i.e. `decay` through COLOR_NORM; no gamma; the lists of values
    blended and snapped during a transition, and the rule that picks the
    snap point (only the composite shaders count: −0.01 when only the old
    preset has one, 1.01 when only the new one does). Different: MilkDrop
    compares `wrap` with that snap point in the fixed warp, not with 0.5,
    so in those one-sided transitions the fixed warp always wraps (−0.01)
    or never does (1.01); now it does too. The snap point is used in one
    other place, the echo orientation of the fixed composite, already
    covered. The per-frame `decay` stays corrected for the frame rate
    (`decay^(30/fps)`): MilkDrop applies it per frame and its default
    frame-rate cap is 30 (`m_max_fps_fs`), so the correction reproduces
    that default at any frame rate.
  - **The composite stage's `rad` and `ang`, MilkDrop's formula.** In
    MilkDrop the composite mesh carries `rad = |p| / |aspect|` (1 at the
    corners) and `ang = atan2(py, px)` in 0..2π, with
    `p = (2u − 1, 2v − 1) × aspect` (`UvToMathSpace`); the warp mesh
    differs on purpose — `rad` not normalised, `ang` in −π..π — and the
    engine's warp values already matched. The engine's composite had no
    divisor (1.15 in the corners at 16:9), no aspect in `ang` and a
    −π..π range; 1,276 corpus composite shaders read `rad` or `ang`. With
    fidelity on it now uses MilkDrop's formula; all 16,346 corpus stages
    still compile (`scripts/milkdrop-compile-rate.js` now translates the
    way the engine does, `--legacy` for fidelity off).
  - **`uv` orientation — settled with a reference renderer, fixed in the
    follow-up below ("Internal buffers in MilkDrop's orientation").** The
    source alone did not settle it; frames from MilkDrop 2 itself did. The
    expression side is compared separately (see below). Left out of the compiler: the last bit
    of `sin`, `cos`, `tan`, `atan2`, `exp`, `log` and `pow`, which x87
    computes in 80 bits and chops to 64, where JavaScript rounds to
    nearest — matching it needs each call evaluated beyond double
    precision; the sign bit of NaN, which x87 sets on a fresh NaN and
    `sign()` reads (`sign(0/0)` is −1 in both, `sign(-(0/0))` is 1 in
    MilkDrop and −1 here); and `rand`'s generator, a Mersenne Twister in
    MilkDrop whose sequence runs across every preset since the program
    started, so no two sessions draw the same numbers either way; the
    functions `memcpy`, `memset` and `freembuf`, which no corpus preset
    uses. Variable names are compared on their first 16 characters only
    in MilkDrop (`NSEEL_MAX_VARIABLE_NAMELEN`); 24 corpus presets use names
    that long and none has two that would collide. Left out of the reader
    on purpose: MilkDrop reads bytes and the engine gets decoded text, so
    its two byte rules — a 0xFF byte ends the file, a value over 251
    characters splits into a second index line — cannot be kept exactly,
    and neither touches a corpus file; values stay double where MilkDrop
    stores float, a difference below 1e-7.
  - **Tests.** 14 new: the version rule and the stage choice, the two
    generated shaders (float rounding, samplers, echo, hue, flag order,
    and that they translate), echo orientation and gamma cases, the
    defaults with fidelity on and off, init seeing them, a header value
    winning over them, the centre of 0, the engine choosing stages by
    version and by text, the echo fade during a blend, the shader's
    formulas behind the switch, and our own presets — the builtins, 64
    generated ones and 30 mash-ups of them — writing only keys MilkDrop
    reads, each once, unindented, with code lines numbered from 1 without
    a gap. Eight older test files were updated: two used presets with
    `PSVERSION` lines but no `MILKDROP_PRESET_VERSION`, which MilkDrop
    reads as MilkDrop 1; the generator's golden hashes and wave-alpha
    check follow the new key; the mash-up tests check the part test
    against the engine's stage choice and expect `md_mix2_` ids. 36 of 36
    mutations are caught, one of them putting the mash-up rule version
    back to 1. The hue change adds three tests — the fixed quad's two
    triangles run through the shader's own formula, the fixed amount taken
    from the file and not from per-frame values, and its linear blend — and
    reworks the hue tests: preset shaders at full colour for every
    `fShader`; the fixed amount's threshold, partial mix and no clamp; the
    draw weights (pass counts, the 1.0001 cut, the edge below −0.999,
    wraparound, per-corner order); the echo fade with no echo on the new
    side; and `hueAt` not flipping y. 18 of 18 mutations are caught. The
    values that stay in the file add three: missing wave keys at 0 and
    shape colours red and green with fidelity on and the old base with it
    off; a wave scale of 0 flattening the main wave with fidelity on and
    counting as 1 with it off; and the volume fade's switch and range from
    the file with MilkDrop's defaults, a negative switch counting as on.
    Five test files follow the new reads, one of them with a flat custom
    wave at scale 0. 16 of 16 mutations are caught. The file reading adds
    ten: the reader's naming (case, indentation, the space separator), the
    next-line and first-occurrence lookup, `%d` and `%f`, code ending at a
    gap with comments cut and lines glued, the version lines in MilkDrop's
    order, `readMilk` and the Preset's `readAcc`, `readingsDiffer`, every
    Preset built in `src` naming its reading rule, the toggle rebuilding
    only when the readings differ, and a mash-up's version lines from its
    donor's reading. The own-presets test also requires both readings to
    agree, and the mash-up part test compares with the new reader.
    23 of 23 mutations are caught.
    The expression rules add 25 (`milkdrop-md2-eel.test.js`): the internal
    names with fidelity on and off, their arity and case, `_and` and `_or`
    skipping their right side, the truth boundaries at 0.00001 for every
    test, NaN, `while`, switching mode at run time, the remainder's sign,
    fractions and values outside the signed 32-bit range, 64-bit `&` and
    `|`, the memory index, capacity and wrap (with a compound write past
    the old limit and two `gmegabuf` indices that alias only under the
    wrong mask), the real
    `rand` and its repeatability, the Preset switching all its blocks,
    `readingsDiffer` seeing the names, sprites, and every expression compile
    in `src` passing the mode. 71 of 71 mutations are caught. The
    variable scope adds 24 (`milkdrop-md2-scope.test.js`): registers seen
    by shapes, waves and a second preset, their name rule, `Preset.get`
    and `set`, `resetGlobals`; per-pixel not seeing per-frame's variables
    and not leaking its own, keeping them across vertices and frames,
    taking its inputs before per-frame and q after, its own `megabuf`
    beside the shared `gmegabuf` and registers, zoom..sy from per-frame
    and `zoom_base` only with fidelity off; the same for a wave's
    per-point with t1..t8; waves and shapes reading time and audio from
    before per-frame; the loop cap, the budgets and one shape's total over
    its instances; and every one of them flipping with fidelity in the
    same frame. The thumbnail page test checks the reset before each
    engine, two wave tests pass a per-frame counter through t1 and t2 as
    a MilkDrop preset has to, and the compile guard counts 13 calls. 51
    of 52 mutations are caught; the one left caps loops with fidelity off
    too, which changes nothing, since that budget never exceeds the cap.

## v3.1.5 — Timeline and Clip Deck, professional (#636, #637) · shipped

The two surfaces from v3.1.0 worked in a demo but not under real use. The
first step is making them reliable. Only then do they get the editor a VJ
expects.

- **Reliability (#636, #637)** · done on `main`. Each bug below was found in
  the app, in an isolated profile, by driving both surfaces with real mouse
  events over CDP:
  - **Listeners piling up.** Every panel redraw added one more window
    listener. Ten redraws took `mousemove` from 1 to 11. The window
    listeners are now bound once.
  - **Dragged clips colliding.** Dragging clip A (1 s) past clip B (5 s)
    left both at 8 s. The drag held a position in the list, the list was
    re-sorted on every move, and the drag jumped to the neighbour.
    Keyframes had the same fault. The drag now holds the object itself, and
    keys are sorted in place, since `sortKeys` builds new objects.
  - **Inspector not following the selection.** Clicking a clip selected it,
    but the inspector still said "select a clip". It now refreshes on
    selection. Only the inspector is rebuilt: rebuilding the whole panel
    would replace the canvas under the second click of a double-click.
  - **Row naming broken.** "Name Row" opened `window.prompt`, which Electron
    does not support, and threw on a deck with no row-name map. The row name
    is now a text field in the slot editor.
  - **Deck edits lost.** A config with an empty deck list got a temporary
    deck, so grid size, slots and row names written to it were lost. The
    default deck is now written into the config.
  - **Canvas bound to frame callbacks.** The canvas was bound, and the grid
    painted, on `requestAnimationFrame`. A background window gets no frames,
    so mouse events went to the old, detached canvas. Both now use a timer.
  - **Tests** (8): the timeline panel is driven through a fake DOM and
    canvas, with mouse events handed to its own listeners. The tests cover
    listener counts, moving and trimming a clip past its neighbour, a
    keyframe past its neighbour, and the inspector. On the deck side they
    cover the row name, a deck with no row-name map, and an empty deck list.
    All 8 fail on the old code.
- **The timeline editor (#636, TL-1)** · done on `main`. It follows the
  research table on #636.
  - **Layout.**
    - A one-row toolbar holds the transport, a clock (time and bar.beat),
      tempo, snap, loop, follow, zoom (out / in / fit) and undo/redo.
    - Below it, track headers sit beside the lanes, row for row. Each header
      has a colour, a name, and mute, solo and lock.
    - The editing area gets its height from the track count and can be
      resized from its corner. The size is remembered.
    - Below the lanes: an inspector for the selected clip, keyframe or
      track, and a folded section for loop bounds, markers and the ruler.
    - The ruler is 38 px. Bar and time labels are on top, marker flags
      underneath (a marker name used to cover the time label). Bar lines
      run down through the lanes.
  - **Clips.**
    - A clip is coloured by its own colour, else the track's, else its
      type's.
    - Its label is the scene's or template's name, not its id.
    - A clip with no source is hatched, since firing it would do nothing.
  - **Editing.**
    - Split at the playhead, with the second half's in-point advanced, so
      a split video continues rather than restarts.
    - Duplicate right after the clip, copy, paste at the playhead, delete,
      and nudge by one grid step (Alt: one frame).
    - Undo/redo, 100 steps.
    - Clicking an empty lane selects the track, so paste and split know
      where to go.
    - These operations live in `shared/timeline-edit.js`, as pure
      functions.
  - **Shortcuts.** Space, Home/End, arrows, Ctrl+Z/Y, Ctrl+D, S,
    Ctrl+C/V, Del, + / − / 0, M and L. They work only while the editor has
    focus and nothing is being typed into a field. The list is in the panel.
  - **Solo is in the shared model** (`clipsAt`, `automationAt`), not the
    panel. Visualizer windows and offline export read the same functions,
    so export matches live playback. A muted track stays silent even when
    soloed.
  - **Undo history follows outside changes.** If the config changed from
    outside (a scene applied, settings imported, deck recording appending
    tracks), the history restarts from the new state. Otherwise Ctrl+Z
    would paste an old show over the new work.
  - **Found on the way:**
    - **Clip speed.** Every clip with no speed set ran at 0.05 instead of
      1: `clamp(undefined)` returned the lower bound, so `|| 1` never
      applied.
    - **Focus lost after an edit.** Rebuilding the whole panel after an
      edit dropped the editor's focus. Measured with real key events:
      after Ctrl+D, the next S, Del and Ctrl+Z went nowhere. Edits now
      refresh the headers, inspector, markers and canvas in place.
  - **Checked in the app**, isolated profile, real mouse and key events
    over CDP:
    - Ctrl+D, S at the playhead, Del and Ctrl+Z twice gave the expected
      clip lists, with focus kept in the editor.
    - Del while typing in a field deletes nothing.
    - Dragging past a neighbour is still correct.
    - Screenshots in Turkish and English at 1100, 1400 and 1800 px.
  - **Tests** (19, `tests/timeline-edit.test.js`):
    - history: undo, redo, the limit, and a new base after outside changes
    - snapshot and restore
    - split, including edges and the in-point
    - duplicate and paste
    - grid step, including after a tempo change
    - fit
    - colour precedence
    - colour and solo surviving the model rebuild
    - solo semantics
    - default speed
    - shortcuts driven through the panel's own key handler, including
      typing in a field and undo after an outside change
    - English entries
- **Timeline editing, TL-2 (#636)** · done on `main`.
  - **Ruler:**
    - The loop brace is drawn even when the loop is off. Its edges resize it and its middle moves it.
    - Shift+drag on the ruler draws a new loop.
    - Marker flags can be dragged. A click on a flag jumps the playhead there.
  - **Multi-select:**
    - Ctrl/Shift+click toggles a clip. Dragging on an empty lane box-selects, and Ctrl+A selects every clip.
    - A group moves together and stops at zero without changing its shape.
    - Delete, duplicate, copy/paste and nudge work on the whole group. Paste keeps the relative lanes.
    - The inspector shows the count, a colour and transition for all selected clips, and the group actions.
  - **Transitions:**
    - A handle in the top-left corner of a clip drags its transition length. A ramp shows it on the clip.
    - The transition is now actually applied. Before, `clip.fade` was only shown and every clip used the global transition. It goes through the same path as clip deck slots, and 0 still means the global setting.
  - **Full window:** F or the ⛶ button fills the window, and Esc closes it. The full-window height does not overwrite the height the user set.
  - **Tests** (`tests/timeline-tl2.test.js`):
    - the pure group operations (box hit test, clamped group delta, copy/paste with lane fallback, duplicate);
    - the panel driven through its own mouse and key handlers;
    - confirmed in the app with real mouse and key events.
  - **Next:** tempo changes on the ruler and lane height — done below ("Tempo changes on the ruler"). Clip fade-out is left out on purpose: our clips change state (a scene, a template, a palette) rather than layer media with an opacity, so a fade-out has no defined target. The transition into the next clip is that clip's own fade, and fading to black at the end is an Action clip (Blackout).
- **The clip deck as a performance grid (#637, CD-1)** · done on `main`.
  It follows the clip-grid layout performers already know (research
  table on #637).
  - **Header bar.**
    - Bar.beat, with one dot per beat. The downbeat dot is a different
      colour.
    - The tempo, and a **global quantise**.
    - A slot set to "Global" (new slots are) fires on the deck's grid.
      Changing the global setting moves every such slot at once, without
      editing them.
    - Stop All, and the performance view.
  - **Grid.**
    - Columns are named inline, falling back to A, B, C…, each with its own
      stop.
    - Row launch buttons carry the row name.
  - **Cells.**
    - A filled cell shows its colour (its own, else the type's), a type
      icon, and the scene's or template's name instead of its id.
    - It also shows short quantise, follow and duration hints, and a
      progress bar.
    - The progress bar shows elapsed time for a slot with a duration, and
      the position in the bar for one without.
    - A playing cell has a green frame and ▶. A queued cell blinks, and has
      its countdown in the corner. Blinking stops with reduce-motion.
    - An empty cell shows "+". Clicking it offers Scene / Template / Colour
      as one-click types.
    - Right-click edits a cell as Shift-click does.
  - **Slot editor.**
    - Fire, stop the column and clear the slot, laid out in the same grid
      as the timeline inspector.
    - The **transition type is chosen from the transition engine's list**
      rather than typed as free text.
    - A **go-to follow target is picked by row and column**, where it used
      to be a "row:col" text whose counting base was unclear. The stored
      format is unchanged.
    - A warning appears when a follow action is set on a slot with no
      duration, since it would never run.
  - **Performance view.**
    - The same colours, names and progress bars as the grid.
    - Column names appear after the key letter.
  - **Model.** `color` on slots and `colNames` on decks carry through
    `makeSlot`, `makeDeck` and `serializeDeck`. A `global` quantise is
    resolved by the engine (`quantizeOf`), including for row launches.
  - **Checked in the app** (real events over CDP):
    - A fired slot is marked active.
    - With the transport running, the progress bar reads 65% at bar 1.3,
      and the beat dots and BPM update.
    - The performance view shows the same state.
    - Grid resizing works.
    - No exceptions.
  - **Tests** (9, `tests/clipdeck-grid.test.js`):
    - the model round trip
    - global-quantise resolution, including row launch and a bad value
    - the empty-cell "+" and one-click type
    - cell label, colour and hints
    - column names
    - the transition select and the target row/column selects
    - the no-duration warning
    - the header's global quantise reaching the engine
    - English entries, with the old ones removed
- **Clip deck performance, CD-2 (#637)** · done on `main`.
  - **Launch modes:**
    - trigger, the default and the earlier behaviour;
    - toggle, where a second press stops the slot or cancels it while armed;
    - gate, which plays while held. On release the column returns to the slot that was playing before, or stops, and a slot fired in the meantime is left alone.
    - The engine's `press`/`release` implement them. The panel, the keyboard and the Performance View all go through them.
  - **Keyboard in the panel,** the same scheme as the Performance View: 1-9 or ↑/↓ picks the row, A-P fires that row's slot, and Enter launches the row. Key repeat does not count as a second press.
  - **Focus bug fixed:** firing a scene re-rendered the panel and focus fell to BODY, so the keyboard stopped after the first key. The grid now keeps focus across re-renders, and the gate release is heard on the window.
  - **Drag and drop:** a slot dropped on an empty cell moves there, and dropped on a filled cell the two swap. Ctrl or Alt copies.
  - **Several decks:**
    - tabs with a playing dot, and + for a new deck;
    - name, duplicate and delete in the deck settings (delete stops the deck's columns first);
    - the grid and the Performance View show only the current deck's playing and armed slots.
- **Media slots, CD-3 (#637)** · done on `main`.
  - Video, image and shader slots now apply to a target. Before, the model knew these types but firing them did nothing.
  - **Targets** (the slot's `target`; if empty, the first suitable one):
    - video: the main media or a media layer;
    - shader: the main visualizer, the main background, or a visualizer or background layer (text and Now Playing layers are excluded);
    - image: an image object in the main list or in a sprites layer.
    - A deleted target falls back to the first suitable one, and with no target nothing is overwritten.
  - **Sources:**
    - video: the system file dialog;
    - image: a data URL, the same format as image objects;
    - shader: the Studio shader presets matching the target's kind.
  - **Editor:** the empty-slot type buttons offer all six types. The slot editor has a Target row, and an image slot with no image objects says where to add one.
  - **Timeline clips too** (follow-up): video, image and shader clips carry the same `target`. The clip inspector uses the deck's source picker and target list, and the clip's own transition is applied to the chosen target. The inspector note that said these clips "are not applied yet" had been wrong since CD-3: they were applied, but only to the first suitable target. Image clips are labelled "Image" on the canvas, not with their data URL.
- **Action slots and clips (#637, #636)** · done on `main`.
  - The Action type was stored but did nothing when fired. It now runs the same action list as MIDI and OSC mappings (`SVControl.runAction`), so "Next Scene" on a slot is the same thing as on a controller.
  - The deck's own actions (fire a slot or row, stop all) are left out of the list. Chaining slots is what follow actions are for, and a slot firing slots could loop.
  - An action has no transition. Firing one leaves the user's transition setting alone, and the slot editor hides the transition rows.
  - Tests: the list and its exclusions, running and refusing actions, an action slot fired through the engine with the transition unchanged, the editor, and timeline clips firing with their target. Mutations catch each path.
- **Now Playing in the panel preview and in exports (#638)** · done on `main`.
  - The Now Playing mode was not loaded on these two pages, so a Now Playing visualizer or layer drew nothing in the panel preview or in an exported video. The page check listed both as deliberate exceptions, saying the live system media information is missing there.
  - That reason held only half-way. The preview already receives the live information (`preview.js`, `SVNowLive`), and the manually entered source needs none. Both pages now load the mode, and the exceptions are gone.
  - **In exports** the live system source stays empty: an offline render has no system media session. Manual text works. Its visibility envelope followed the wall clock, not the export clock, so "on change" timing in an export was approximate; since #539 it follows the frame clock and is exact.
  - Checked in the app: a manual Now Playing visualizer shows its title and artist in the panel preview.
- **Tempo changes on the ruler, lane height (#636)** · done on `main`.
  - **Bug fixed:** the header BPM edited only the first tempo entry and replaced the whole tempo list with that one entry, so tempo changes from an imported show file were silently deleted. The model always supported a tempo map; the panel did not.
  - **Tempo changes** show on the ruler as cyan ♩ tags (BPM, and the metre when it changes) with a line down the lanes:
    - **♩＋** adds one at the playhead;
    - a tag drags along the ruler and snaps to the bar lines of the tempo before it, not to its own, which would slide under it;
    - clicking a tag selects it: the inspector has time, BPM and beats per bar, Go and Delete (Del also deletes);
    - the first entry, the tempo the show starts with, cannot be moved or deleted.
  - **The header BPM** shows and edits the tempo at the playhead, and follows the playhead as it crosses a change.
  - **Undo:** tempo is now part of the timeline's undo history. Every tempo edit goes through the same commit, so undoing a later clip edit cannot silently revert a BPM change.
  - **Lane height:** ▭− / ▭+ set `timeline.laneHeight` from 28 to 120 px (default 40). Before, full window made the editor taller but left the lanes at 40 px, and the extra room collected at the bottom.
  - **Checks:**
    - pure functions in `timeline-edit.js` (list, add, move between neighbours, delete, set, the first entry fixed);
    - the panel through its own handlers (header edit keeping other changes, undo, ♩＋, drag, inspector BPM with the resulting bar count, Del, lane height and its limits);
    - in the app (`perf-tools/tl3probe.js`): the header read 90 at 10 s, ♩＋ added a change at 4 s, a drag from 8 s landed on the bar at 10 s, lanes reached 56 px with 0 exceptions. That probe caught the snapping fix above: snapping against the dragged change's own map first landed on 10.67.
- **Update checks (#640, step 1 of 3)** · done on `main`.
  - The Library › Updates card shows the installed version and install type, a Check Now button, the latest version and date, the release notes as plain text, Download / Release Page / Skip This Version, and how to update this kind of install.
  - Settings: on (notify, the default) or off. A new release is announced once per version per session.
  - Automatic checks every 6 hours, only in packaged real use (never in dev copies, smoke or the screenshot tool). The only network call is GitHub's latest-release API, with no identifiers. The skipped version lives in `update-state.json`, not in the settings file.
  - Assets are matched to the install type: Windows setup and portable, Linux AppImage and .deb, macOS arm64. Only github.com URLs and SHA-256 digests are accepted.
- **Update install (#640, step 2 of 3)** · done on `main`.
  - Windows installer and AppImage copies can Download and Install from the card. Other types still open the download in the browser.
  - Downloads use HTTPS only. Redirects are allowed only to github.com and *.githubusercontent.com, at most 5. A `.part` file stops growing past the release's size.
  - Nothing runs or replaces anything unless the size and the SHA-256 (GitHub's asset digest) match exactly. A mismatch deletes the file.
  - **Windows:** the installer starts detached with `--updated`, which the NSIS template uses to wait for the app to close, and the app quits past the close guard.
  - **AppImage:** the new file downloads next to the old one, is made executable and replaces it atomically. A restart relaunches from `$APPIMAGE`. A read-only folder falls back to notify.
  - **Automatic mode:** downloads by itself. On Windows it installs silently (`/S --updated`) when the app quits.
- **AppImageUpdate support (#640, step 3 of 3)** · done on `main`.
  - `scripts/appimage-update-info.sh` writes `gh-releases-zsync|CaYatur|SoundVisualizer|latest|CAYADEV-Visualizer-*-linux-x86_64.AppImage.zsync` into the AppImage runtime's `.upd_info` section (1024 bytes) and reads it back. It then runs `zsyncmake` beside the file. There is no repack and no extra binary.
  - `build.yml` runs it on the Linux job and collects the `.zsync`, and `release-assets.js` expects the `.zsync` among the release files.
  - Checked with a `workflow_dispatch` build of the branch, which made no release: the runtime's own `--appimage-updateinformation` prints the string. AppImageUpdate and AppImageLauncher can update in place with delta downloads from the next release on.
- **MilkDrop 3 double presets (.milk2, #567)** · done on `main`.
  - `.milk2` files import as presets. They used to be skipped as unsupported.
  - The engine loads them in two steps. Preset 1 loads with a hard cut. Preset 2 then starts a normal transition, which is frozen at the file's `blending_progress`. The two presets' per-vertex mix (MD2's transition patterns) uses the file's pattern: `side` is a wipe, `plasma` is plasma, and radial, circle or zoom are radial. `random_1..5` and `blending_direction` seed that pattern.
  - Checked against three real MilkDrop 3.x files, kept outside the repository: each reaches the frozen mix on frame 3 and holds it.
  - **Not yet:** MD3 sprite sections, which point at MD3's own image files. The exact meaning of the random values is our reading of the files, because MilkDrop 3's source is not public.
- **Reference renderer and internal buffers in MilkDrop's orientation (#580)** · done on `main`.
  - **The reference renderer.** A small offline host built from BeatDrop's D3D9 sources (mvsoft74/BeatDrop 53d83ee, BSD-3) and Microsoft's D3DX NuGet package. It takes a preset, fixed 576+576-sample audio per frame and a fixed 30 fps step, and writes chosen frames as raw pixels. A matching script renders the same preset, audio and frames through our engine and compares them. The tool lives outside the repository (the project notes record its sources); nothing of it ships.
  - **What it measured.** MilkDrop 2 draws in Direct3D, where texture row 0 is the top of the picture. The engine kept its buffers GL-style and used MilkDrop's 2D formulas unchanged:
    - per-pixel `x`, `y`, `dx`, `dy` matched;
    - shapes and custom waves were vertically mirrored (a shape at `y = 0.75` drew near the bottom, while MilkDrop and its own documentation put it near the top);
    - `uv.y` and `ang` in warp and composite shaders were mirrored, and so was the direction of offset texture reads;
    - `rot`, `cx`/`cy`, `sx`/`sy` and the built-in warp only looked right because two mirrors cancelled out.
  - **Change.** The warp mesh flips its position and `uv` once, and the composite mesh flips its `uv`. Internal buffers now have row 0 at the top, and MilkDrop's formulas apply as written:
    - shapes, waves and borders use `y·−2+1`;
    - the built-in wave negates every `y` before drawing (milkdropfs.cpp:3223-3230);
    - textured shapes use MilkDrop's `tv`;
    - burned sprites skip the display flip;
    - hue corners keep their on-screen placement. (The fixed composite's corners turned out to be mirrored already; see "Hue corner colours as in MilkDrop".)
  - **After.** 26 synthetic presets, each asking one question (uv in warp and composite, `ang`, read direction, `rot`, `cx`/`cy`, `sx`/`sy`, warp, per-pixel rotation, shapes, textured shapes, waves, echo, borders, motion vectors), match MilkDrop 2 within 0.0–0.6 of 255 on a 16-pixel grid.
  - **A warm-up before comparing.** MilkDrop's band averages start from zero in a new session, so its `bass`, `mid` and `treb` sit at the cap of 10 on the first frame and settle over about 20 frames. The engine seeds its averages instead. Both engines therefore first run the same audio for 90 frames on a black preset, then hard-cut to the preset under test. After that, the bands agree to three decimals frame by frame (for example 0.052 / 0.549 / 0.439 against 0.052 / 0.547 / 0.437). Without the warm-up, a preset like "Flexi - psychenapping", whose swirls scale with `bass`, looked like it was missing half its picture.
  - **On 200 random corpus presets** (seed 11, 90-frame warm-up, mean difference on a 16-pixel grid, 0..255):

    | | frame 2 | frame 10 | frame 30 | frame 59 |
    |---|---|---|---|---|
    | median, before → after | 6.0 → 5.0 | 11.5 → 8.7 | 20.0 → 16.7 | 25.1 → 22.1 |
    | better / worse by more than 2 | 28 / 6 | 49 / 3 | 61 / 10 | 63 / 16 |
    | our image mirrored matches better | 21 → 5 | 38 → 2 | 41 → 2 | 41 → 8 |

    Among the 68 presets without user textures or `rand()`, frame 2 is 8 better and 0 worse (median 3.4 → 2.4), and frame 10 is 16 better and 1 worse. Later frames diverge in both engines, because small differences grow in feedback.
  - **Found alongside and still open:**
    - the built-in wave and motion vectors draw about 2.5× brighter than MilkDrop 2 — fixed for the `milkdrop` line style in "Wave dots, line passes and custom wave aspect";
    - hue colours and the fixed composite's corners — fixed in the next entry;
    - presets with user textures, `rand()` or `rand_frame` can't be compared frame for frame yet.
- **Hue corner colours as in MilkDrop (#580)** · done on `main`.
  - **Phase.** The four hue colours (`hue_shader` in composite shaders, and the corner colours of the fixed composite) used `rand_preset` as their phase. MilkDrop's formula adds `m_fRandStart`, but nothing ever assigns it: the primary source has no `Randomize()`, and BeatDrop defines one but never calls it. The phase is therefore 0, and the colours depend on the session clock alone. The old phase also only moved the colours within one radian of the cycle.
  - **Fixed composite corners.** MilkDrop draws the fixed composite as a two-triangle quad. Its first two vertices have clip `y = +1` but texture `tv = 1`, the bottom row of the picture (milkdropfs.cpp:4154-4155), so after the sprite transform they are the **bottom** corners on screen. The engine put corner 0 at the top left. Corner 0 is now bottom left, and the shared edge of the two triangles runs from bottom right to top left.
  - **Measured** on the reference renderer with two synthetic presets, mean difference on a 16-pixel grid (0..255):
    - `hue_shader` in a composite shader: 13.75 → 0.49;
    - the fixed composite with `fShader = 1`: 11.09 (and 0.03 when our image was flipped) → 0.03, with no pixel off by more than 2.
  - In the corpus, 631 of the 2,128 presets without a composite shader set `fShader` above zero, so this is visible on many presets: the tint now sits where MilkDrop puts it and changes colour at MilkDrop's pace.
- **Wave dots, line passes and custom wave aspect (#580)** · done on the branch.
  - **Dots did not show.** The line shader never wrote `gl_PointSize`. WebGL leaves the point size undefined then, and on Windows (ANGLE) dots were not drawn at all. In the corpus, 4,086 of 11,884 enabled custom waves use dots, as do presets with `bWaveDots`.
  - **MilkDrop's pass rules.** MilkDrop thickens a line by drawing it again, each time one texel further: x, then y, then x back, a 2×2 block. How many passes depends on what is drawn:
    - built-in wave: 4 when thick or dots and the buffer is at least 512 wide, point size 1 (milkdropfs.cpp:3259);
    - custom wave: dot size 2 on a buffer at least 1024 wide, otherwise 1, plus 1 when thick; 4 passes only for thick lines (milkdropfs.cpp:2650-2654);
    - thick shape border: 4 (milkdropfs.cpp:2371);
    - motion vectors: 1 (milkdropfs.cpp:1301).
  - **Where it applies.** Dots follow these rules in every line style: a point has no edge to smooth, and MilkDrop's 512/1024 thresholds already grow it with the buffer. Lines follow them in the `milkdrop` style. `smooth` and `thin` keep their own width and light calibration on purpose.
  - **Custom wave aspect.** MilkDrop multiplies every custom wave point by the inverse aspect (milkdropfs.cpp:2612-2613), so on a wide buffer the wave stretches vertically by W/H: 4/3 at 4:3, 1.78 at 16:9. The engine did not, and custom waves looked flattened. This follows the accuracy setting.
  - **Measured** on the reference renderer at 960×720, one frame of a preset with `fDecay = 0` (mean difference on a 16-pixel grid, 0..255):

    | synthetic preset | before | after |
    |---|---|---|
    | built-in wave, thin / thick / additive | 0.95 / 0.44 / 0.95 | 0.05 / 0.12 / 0.05 |
    | built-in wave, mode 0 / mode 6 at alpha 0.5 | 1.32 / 0.74 | 0.07 / 0.02 |
    | built-in wave, dots | 0.65 (nothing drawn) | 0.10 |
    | custom wave, thick line | 2.86 | 0.29 |
    | custom wave, dots / thick dots | 0.07 / 0.30 (nothing drawn) | 0.02 / 0.07 |
    | shape, thick border | 0.22 | 0.06 |

    The light each preset leaves now matches MilkDrop's to three decimals.
  - **Not matched:** MilkDrop's thin line lands between two rows at about half brightness, where ours lights one row fully. The light is the same; the half-texel placement is Direct3D 9's rasterisation and is not chased.

## v3.1.5 — MCP · shipped

The Control card lets an agent drive the app. It is off by default.

- Five modes stack: Read, Apply, Write, Full, Everything. Turning the card on
  starts at Read. Read changes nothing. Apply uses what already exists. Write
  creates and edits, including Auto VJ. Full adds lighting, mapping, windows,
  timeline transport, Spout and the stream. Everything adds updates, audio
  repair and stream-token rotation.
- The server binds `127.0.0.1` only, port 38471 unless the user confirms
  another. A busy port is left busy. Agents use the stdio command from the
  setup dialog, which forwards to `http://127.0.0.1:<port>/mcp`.
- Tools cover scenes, layers, effects, presets, displays, the floating window,
  the clip deck, timeline transport, recording and export. A denied call names
  the minimum mode and tells the agent not to change the mode or click the
  panel. Allowed edits refresh the admin panel through the same config push a
  click already uses, including the display selection.

## v3.1.6 — Overview · shipped

Released on 29 October 2026, two weeks after v3.1.5:
[v3.1.6 on GitHub](https://github.com/CaYatur/SoundVisualizer/releases/tag/v3.1.6). It carries what
was planned as three releases, and work added on the way. 667 tests were added, 3666 in total. Every
change, by area, is in [CHANGELOG.md](CHANGELOG.md).

| Part | Where it is described |
|---|---|
| Video export: twelve formats, about 3× faster, profiles, a queue, chapters, colours that match the screen | "Comprehensive video export" below |
| Per-application capture on Linux and macOS, level meters per application, interface themes, MilkDrop fidelity | Subsections of "Comprehensive video export" |
| Tools for music videos and short video | "Additions for music videos and short video" |
| Broadcast layout editor | "Broadcast layout editor" |
| Redundancy, failover, frame sync and the network audio bridge | "Redundancy, failover and frame sync", [docs/REDUNDANCY.md](docs/REDUNDANCY.md), [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md) |
| 60 CaYaDev MilkDrop presets | "CaYaDev MilkDrop presets" below, [presets](presets/README.md) |
| Spout/Syphon input and web page layers | "Spout/Syphon input and web page layers" below |
| Readability, Electron 44 and two packaged Windows crashes | "Also in v3.1.6" below |

### CaYaDev MilkDrop presets (#825) · done

60 presets of our own, built into the app and also attached to the release as a zip with a picture
of each, under CC BY 4.0 with the attribution "CaYaDev". Ten of them are for MilkDrop 3. Each one
was compared with MilkDrop 2 itself through the reference renderer, run for 90 s without fading,
blowing out or freezing, checked at 60 and 144 Hz, and held 60 fps at 1080p on an entry-level
integrated GPU ([docs/BENCHMARKS.md](docs/BENCHMARKS.md)). Making them found three engine faults,
fixed in the same release: the comp shader now sees the same frame as its blur, noise textures keep
their alpha, and HLSL C-style casts compile.

### Spout/Syphon input and web page layers (#866) · done, Syphon input unverified

Two layer kinds bring pictures in from outside the app. Both reach the screens, the panel preview,
the Spout/Syphon output and the OBS overlay, and both can be placed in the layout editor.
- **Spout/Syphon input** shows another application's output over the GPU. It finds the sender again
  when it starts after the app, restarts, or returns with a `_1` suffix after a crash. A handle
  leak found in a 20-minute run (one handle per frame) was fixed before merging.
- **Web page** shows a web page with its own size, frame rate, zoom, transparent background, CSS and
  reload, and an Interact window for signing in. It runs in a sandboxed session and cannot reach the
  app, files, camera, microphone, or this computer and its network unless that address was typed.
- **Not done:** Studio shaders cannot read an input layer yet (#875). Live sources in an export are
  drawn at the moment of drawing, not at the video's speed; the export panel says so.

### Also in v3.1.6 · done

- **Readability.** A quarter of the 3.1.5 panel's text was 8.5–10.5 px; nothing is smaller than
  11 px now. Interface Size (90–150%, also Ctrl + / − / 0) and Reduce Motion were added.
- **Electron 44** (44.9.0). macOS 13 Ventura is now the minimum.
- **Packaged Windows crashes** (#824). A native message box ended the app, and starting the
  portable exe a second time deleted the running copy's files.
- **A smaller package.** Only run-time modules ship; packaging stops if ffmpeg or the audio module
  is missing.

## v3.1.6 — Comprehensive video export · shipped

Faster export, more formats, and enough presets that a content creator never
has to think about encoder settings. Cutting export time is a first-class goal
of this release, not a side effect.

| Feature | What it gives you |
|---|---|
| Multiple formats | MP4 (H.264/H.265), ProRes/DNx for editing, WebM, GIF/APNG for short loops |
| Preset profiles | "YouTube 1080p60", "Reels 1080×1920", "Twitch overlay", "Master 4K" — one click |
| Duration sources | Fixed seconds · timeline length · audio file length · N bars from the BPM |
| Audio muxing | Muxed from the chosen wav/mp3/flac rather than from the system mix, so the master is in sync and clean |
| Alpha / transparency | ProRes 4444 or WebM VP9 with alpha, for overlay stock |
| Batch | Queue one scene across ten songs, or three resolutions |
| Chapters | Split a long show at markers |
| Metadata | Title, BPM and scene name written into the file name and ffmetadata |
| Frame sequence | PNG/EXR sequences for post — slow but lossless |
| Two render modes | (1) realtime encode that follows the playhead, (2) offline maximum-speed render. They stay separate modes |

### Formats, alpha and frame sequences (#521, #525, #529) · done

- **The format list is data.** `src/shared/export-formats.js` holds eleven formats, the encoders for each, the quality and speed tables and the ffmpeg arguments. The panel, the MCP schema (`format`, `resolution`, `fps` enums) and the output path check are derived from it.
- **An encoder is offered only if it works.** At start every encoder is test-encoded with the same arguments a real export uses. On this machine (RTX 5070 Laptop, Radeon 610M iGPU) NVENC, AMF and every CPU encoder pass. Quick Sync fails for want of an Intel GPU and is not offered. Its arguments are therefore unverified on hardware, and the probe is what keeps a wrong one from reaching a user.
- **Colour.** Frames were converted with ffmpeg's default BT.601 matrix and left untagged, and players read untagged HD as BT.709. Measured on testsrc2, lossless x264, decoded the way a player does:

  | path | mean error | worst |
  |---|---|---|
  | BT.601, untagged (before) | 8.90 | 45 |
  | BT.709, tagged (now) | 1.17 | 36 |

- **Alpha.** The exporter turns on the same see-through rule as the streaming overlay and installs the same key filter. Measured alpha on a test pattern survives ProRes 4444 and VP9 within 1–2 levels. MilkDrop's WebGL context is opaque (`alpha: false`), in the live overlay and in the export alike.
- **EXR is linear.** Colour and alpha take separate filter paths. Measured against the sRGB formula on every pixel:

  | path | colour | alpha |
  |---|---|---|
  | zscale only | 0.00013 | 0.091 (treated as limited range) |
  | swscale to float, then zscale | 0.0042 | 0.0005 |
  | separate paths (shipped) | 0.00013 | 0 |

- **Verified end to end** in the app with an isolated profile: all eleven formats exported, ffprobe shows the expected codec, pixel format (`yuva444p12le` for ProRes 4444), BT.709 tags, metadata and audio codec per container, and the GIF capped to 30 fps. `--smoke-export` now round-trips ProRes 4444, WebM and a PNG sequence. The H.264 frames hash the same as before the change (`40ff27e4…`), so the rendered picture did not move.
- **The first #531 baseline was wrong and is withdrawn.** It read 66.5 s for fireworks at 1080p60 and 138.6 s for MilkDrop at 4K. Re-measured the same evening, the same code took about 30 s and 60 s. Two things were off: the machine was under an unknown load, and the bench driver laid each job over the profile's saved settings, which were empty on the first run and full after the panel had saved once (fireworks and bars hashed differently, MilkDrop did not). The driver now uses only the job's own settings, and the numbers below come from one session.

### Export speed (#531) · done

Export is about three times faster for MP4 and WebM, with no change to the picture.

- **Where the time went.** `--bench-export` times each stage and hashes every frame. With the profile fixed, a 1080p60 frame cost:

  | stage | ms |
  |---|---|
  | draw | 2–5 |
  | `getImageData` readback | 6–9 |
  | IPC serialisation of 8.3 MB in the renderer | 10–11 |
  | `Buffer.from` copy in the main process | 7 |

  ffmpeg was not the bottleneck: fed from a file it encodes 150–270 frames a second at 1080p, and a plain Node pipe carries a frame in 3–4 ms.
- **Three changes:**
  1. **No second copy.** IPC already decodes each frame into fresh memory; `Buffer.from(typedArray)` copied the `Uint8ClampedArray` element by element again. The main process now wraps the IPC buffer. Frames hash the same.
  2. **`-filter_threads`.** The colour conversion runs on up to eight threads. `framemd5` is identical with one and eight threads for yuv420p, yuv422p10le and yuva444p10le.
  3. **I420 from the GPU.** For 8-bit 4:2:0 targets (H.264, H.265, VP9 without alpha), the composited frame is uploaded to a WebGL2 texture and converted to BT.709 limited-range I420 there (`src/exporter/yuv-readout.js`), so 3.1 MB crosses to ffmpeg instead of 8.3 MB and ffmpeg converts nothing. The scene is still drawn on the same CPU canvas, so no pixel of the drawing changes. Alpha, 4:2:2/4:4:4, GIF, APNG and frame sequences keep the RGBA path, as does any size whose width is not a multiple of 4 or height not even.
- **The conversion matches ffmpeg's.** Raw frames from the same jobs were compared byte for byte: the GPU's I420 against ffmpeg's BT.709 conversion of the identical RGBA frames (720p, 150 frames each).

  | plane | identical | worst |
  |---|---|---|
  | Y (MilkDrop / fireworks) | 99.28% / 99.97% | 1 |
  | U, V (MilkDrop) | 87–89%, the rest almost all ±1 | 5 |
  | U, V (fireworks) | 96%, the rest almost all ±1 | 6 |

  Chroma is the average of each 2×2 block. That was measured to be what ffmpeg does (U mean error 0.13 against ffmpeg), not left-sited [1/4 1/2 1/4] (0.38) or a single sample (0.63).
- **Result**, 20 s of audio on NVENC. Each pair was measured in one session, and the GPU path ran twice in alternation with the RGBA path:

  | job | before | after | frames per second |
  |---|---|---|---|
  | fireworks 1080p60 | 30.0–32.7 s | 10.3–11.0 s | 109–117 |
  | MilkDrop 1080p60 | 30.0–32.5 s | 12.7–13.1 s | 92–95 |
  | MilkDrop 2160p30 | 59.8–67.1 s | 18.1–19.5 s | 31–33 |

  A 20 s song at 1080p60 now exports in about half its own length, where it took one and a half times as long. "Before" is the RGBA path with the old copy, equivalent to main before this change.
- **Still deterministic.** Each job hashed identically on every repeat: four times at 1080p60 and five times at 720p, each as the first job in a fresh process. One earlier RGBA run produced a different hash for its first job under load; that did not reproduce.
- **Also in this change:**
  - Encoders are probed CPU-first, then the GPU encoders one at a time, so launch no longer starts fifteen ffmpeg processes at once.
  - The panel no longer waits for the probe; the format list fills in when it arrives.
  - A saved "GPU" preference is no longer rewritten to "CPU" on a machine without one: the export runs on the CPU and the box says so.
  - The bench-only options, a raw frame dump and a forced RGBA path, are a separate argument that neither the panel nor MCP can set, because the dump writes a file.

### Two render modes (#530) · done

- **Two modes, two cards.** Offline render is the export card: an audio file drawn frame by frame as fast as possible, deterministic, the regression net. Realtime capture is the recording card: what is on screen, with the live audio. The cards now say which mode they are, in both languages, rather than leaving it to be inferred.
- **Realtime follows the playhead.** With "Follow the timeline" on, recording starts when playback starts. It stops on pause or stop, or at the end of the timeline when the loop is off. MIDI, OSC and MCP drive the same transport, so they start and stop it too.
- **The decision is a pure function.**
  - It starts only on the transition into playing, so a recording stopped by hand during playback does not restart itself.
  - It stops only a recording it started; a manual one is left alone.
  - `start()` waits up to 1.5 s for the preview surface. A pending start keeps the follower's flag, because otherwise the recording would have looked finished and pause would not have stopped it.
  - The follower is armed at launch when the option is saved, not only after the recording card has been opened.
- **Measured in the panel:**
  - Play gave a recording after 2.5 s, and pause stopped it.
  - On a 2 s timeline with the loop off, recording was on at 1 s and off after the end. The transport itself kept playing to 3.7 s.

### Batch queue (#526) · done

- **Where it lives.** The queue is in the main process and runs jobs one after another. Each job carries a copy of the scene configuration taken when it was added, and `startExportJob` renders that copy rather than the live config. You can therefore change the scene and queue the next variation.
- **Adding jobs.**
  - "Add to Queue" adds the chosen song with the current settings.
  - "Add Several Audio Files" adds one job per file into a chosen folder.
  - Names follow "Track - Scene - 1080p". A name already on disk or in the queue gets " (2)", so one song at three resolutions, or ten songs into one folder, never overwrite each other.
  - The path rule is the same as for a single export.
  - The queue is capped at 200 jobs.
- **Failure handling.**
  - A job that fails is marked with its message, and the queue moves on.
  - A job that never started gives back its completion waiter. Otherwise the next job's result would have been reported against it.
  - Failed or cancelled jobs can be retried.
- **Stopping.** Stop cancels the running job and leaves the rest waiting. Quitting the app stops the queue before cancelling the running job, so the next job does not start during shutdown.
- **Single exports.** A single export is refused while the queue runs.
- **Measured end to end:**
  - **Bench queue mode.** Two jobs with the same name came out as `q1.mp4` and `q1 (2).mp4`. A job with a missing audio file failed with "Ses dosyası bulunamadı." and the WebM and ProRes jobs after it ran. The scene was changed after the jobs were added, and the first two videos still decode to identical frames (`framemd5`).
  - **Stopping mid-run.** The running job was cancelled, the rest stayed waiting, and the folder was empty. A `.partial` first seemed to remain, but only because the bench exited with `app.exit()`, which skips the delayed delete; the driver now flushes pending deletes before it exits.
  - **Panel.** Driven by its own buttons over CDP, the rows went Waiting → Running → Done, and the button switched between Start and Stop. After the queue ended, "Export to Video" stayed disabled: a queue update arriving after the last job's done event re-marked the panel as busy. The panel now releases the state it set when the queue stops.
- **Not in MCP yet.** `sv_start_export` remains one job at a time.

### Chapters at the timeline markers (#527) · done

- **One render, cut afterwards.** The markers inside the export become forced keyframes, and ffmpeg's segment muxer cuts the single render at them. Rendering each chapter on its own would start MilkDrop and other feedback layers cold at every boundary, so the cut would show.
- **Output.**
  - Files go to a folder named after the chosen file, one per chapter, named from the marker: `01 - Intro.mp4`, `02 - Drop.mp4`.
  - A marker at 0 names the first chapter. Without one, the first chapter is called "Start".
  - Markers that land on the same frame count once.
  - The folder is written as `.partial` and renamed when the job succeeds, like a frame sequence.
  - If the number of files does not match the plan, the job fails instead of silently missing a chapter.
- **Two measured traps:**
  - **Exact split times drop cuts.** Given the exact time, the segment muxer skipped the cut whose packet time rounded a hair below it: x264 produced 2 files instead of 3. Split times are now half a frame early, and the keyframe stays at the exact frame.
  - **AMF ignores forced keyframes.** It produced one file, and none of its options enforces an IDR at a given time. Chapters therefore pick the next GPU encoder that honours forced keyframes (NVENC with `-forced-idr 1`, Quick Sync), and fall back to the CPU.
- **Measured.** 5 s of audio, markers at 2.0 s ("Nakarat") and 3.5 s ("Son: Bitiş"), 30 fps.
  - x264, NVENC, x265, VP9 and ProRes each give 60 / 45 / 45 frames, and every file starts on a keyframe.
  - The names come out as `01 - Başlangıç`, `02 - Nakarat` and `03 - Son Bitiş`.
  - Audio is cut on AAC frame boundaries, so it differs from the video by up to a few tens of milliseconds per file: 2.043 / 1.486 / 1.494 s against 2.0 / 1.5 / 1.5 s.
- **Found on the way.** The bench driver's first job sometimes ran on the panel's settings instead of its own, because the panel sends its config while it loads. This is what produced the odd first-job hash noted under #531. The driver now holds panel updates the same way the self-test does.

### Preset profiles (#522) · done

- **The profiles are data** in `export-formats.js`: YouTube 1080p60, YouTube 4K60 (H.265), Reels / Shorts / TikTok 1080×1920 at 30 fps, Instagram square 1080×1080, a Twitch / OBS overlay as 1080p60 WebM VP9 with alpha, a 4K60 ProRes 422 HQ master, and a 720p GIF loop at 24 fps.
- **What a profile sets.** Each one fixes format, resolution, frame rate and quality. Colour is BT.709 for every format already. The encoder (GPU/CPU) and the speed balance remain the user's choice.
- **No stored field.** The panel derives the profile from the current settings (`matchProfile`). Choosing one fills the fields, and changing any of them by hand shows "Custom". In the panel, changing the frame rate first left the old profile showing, because only the format select rebuilt the card. Resolution, frame rate and quality now rebuild it too.
- **Availability.** Only profiles whose format works on this machine are listed.
- **MCP.** `profile` supplies defaults, explicit arguments override them, and the profile's format decides the allowed extension.

### Duration, audio, metadata and clean cancel (#523, #524, #528, #532) · done

- **Duration.** The export lasts the audio file's length (the default), a fixed number of seconds, the timeline's length (latest clip, marker or loop end), or N bars. Bars use a typed BPM or, when it is 0, the timeline's tempo map. The main process measures the audio with ffmpeg and resolves the length before it starts. The renderer draws exactly `ceil(seconds × fps)` frames, and the frames past the end of the audio are drawn with silence.
- **Audio follows the video's length (#524).** If the audio is shorter, it is padded with `apad` and re-encoded, because a copied stream cannot be filtered. If it is longer, it is cut with `-t`, and an MP3 or AAC source is still copied. Each container keeps its codec: AAC or a copy in MP4, PCM s24 in MOV, Opus in WebM, and no audio for GIF, APNG or frame sequences.
- **Metadata (#528).**
  - The save dialog suggests "Track - Scene - 128 BPM".
  - Characters Windows forbids, reserved names (CON, NUL, COM1…) and trailing dots or spaces are removed, and the name is capped at 150 characters.
  - The file's `comment` carries `Scene: … · BPM: …` next to the title, artist and album. MP4 and MOV do not write custom keys, and `comment` is read everywhere.
  - Over MCP, an export without a scene name takes the active scene.
- **No partial file at the final path (#532).**
  - **Rename on success.** Output goes to `name.partial.ext`, or `folder.partial` for a sequence, and is renamed only after ffmpeg exits with 0. If the rename fails, the job reports an error and points at the partial file instead of losing it.
  - **Cancel or error.** The partial output is removed. A renderer crash still keeps what was written.
  - **Quitting.** Quitting during an export now stops ffmpeg and removes the partial file. Before, ffmpeg could keep running after the app closed.
  - **Status line.** It shows frames per second and the time left. The clock starts at the first frame, so decoding and scene setup do not inflate it.
- **Measured in the app** with 5 s of audio:

  | job | frames | video / audio | audio |
  |---|---|---|---|
  | 8 s fixed | 240 | 8.000 / 8.000 s | AAC; silence after 5 s (−inf dB) |
  | 3 s fixed, WAV | 90 | 3.000 / 3.000 s | AAC |
  | 3 s fixed, MP3 | 90 | 3.000 / 3.005 s | copied; packet boundary |
  | 8 bars at 120 BPM | 480 | 16.000 / 16.000 s | comment "BPM: 120" |
  | timeline, marker at 6 s | 180 | 6.000 / 6.000 s | |
  | empty timeline | — | refused with a reason | |
  | cancel after 2.5 s | — | no file, no `.partial` | |
  | quit after 3 s | — | no file, no `.partial`, no ffmpeg left | |

  A 6 s PNG sequence over 5 s of audio wrote 180 frames into the final folder.

### Per-application capture on Linux and macOS (#514, #517) · done, macOS unverified

- **Linux** needs no new binary. It lists applications from `pactl list sink-inputs` (always under `LC_ALL=C`; JSON on pactl 16+, text before) and captures each matching stream with `parec --monitor-stream=<idx>` as 48 kHz stereo float32, the format the Windows helper delivers. A clock-driven mixer adds the streams and sends silence when nothing plays.
  - Include captures every stream of the target; exclude captures every stream except the target's and works while the target is silent or closed.
  - `pactl subscribe` and a 2 s poll pick up new streams; a closed target reattaches by name.
  - `availability()` says what is missing: `NO_SOUND_SERVER`, `LINUX_NO_TOOLS` (names the package) or `SOUND_SERVER_DOWN`. PipeWire on its own no longer counts as supported.
  - **Measured in WSLg** (PulseAudio 17.0, pactl 16.1) with two processes playing 440 Hz at 0.5 and 1000 Hz at 0.2: include read 0.5 and 0.0001; exclude read 0 and 0.2; exclude while the target was silent read 0.2; killing and restarting the other app reattached it by name with 6.00 s of PCM in a 6 s session. Capture follows the app's own volume (50% gave 0.0625). The first audio arrives 0.6–1.3 s after start, which is WSLg's sink latency.
- **macOS** has a Swift helper on ScreenCaptureKit with the Windows helper's contract: `--list`, `--capture <pid> include|exclude`, plus `--check` (reads the Screen Recording permission without prompting) and `--request`. `--list` never prompts, so a Mac user is not asked at launch. The panel shows a "Request Screen Recording Permission" button; later presses open System Settings, because macOS asks only once.
  - It compiles in its own workflow (`mac-helper.yml`), which runs only when the helper or its build script changes. `build.yml` compiles it again before packaging, so no `.dmg` ships without it.
  - Everything about its behaviour on a real Mac is unverified; see "Shipped, but never run on real hardware".
- The app's own processes are left out of the Linux list too.

### Live level meters in the application picker (#516) · done

- The C# helper has a `--meters` mode. It reads each audio session's `IAudioMeterInformation::GetPeakValue` about every 60 ms and writes one line per tick, only when it changes, plus a heartbeat each second. It re-reads the device and the session list every 1.5 s and exits when stdin closes.
- The main process runs it only while the panel is subscribed, visible and not minimised. Levels are combined per executable, and the newest line is sent to the panel at most every 66 ms. An older helper that does not know `--meters` exits with code 2, and the panel then keeps the old icons.
- The bar uses a dB scale from −48 dB to 0 dB. It rises at once and falls at 1.6 full-scale per second.
- **Measured:**
  - A 440 Hz tone played by a PowerShell process read 0.093 while it played and 0 afterwards. The bar sat at 0.57 and then fell 0.57 → 0.53 → 0.42 → 0.29 → 0.18 → 0.07 → 0.
  - The helper exited 52 ms after stdin closed.
  - CPU use was 125 ms over 30 s, about 0.42% of one core.
  - Helper processes across the panel's states: 0 with the Audio page hidden, 1 when shown, 0 when minimised, 0 when fully covered, 1 after a reload, 0 after quit, and 0 after the main process was hard-killed.
- **The app left itself out of the list.** Its system-mix capture child runs from the same executable and showed up as a source whose meter followed the whole mix. Rows whose executable name matches ours are now dropped from the list and from the meter stream. This is covered by unit tests; the self-listing did not reproduce in an isolated run, so it was not seen end to end.

### MilkDrop fidelity since v3.1.5

- **Motion vectors: draw order, width and the vertical axis (#750, #751, #752)** · on the branch.
  - **The vertical axis, settled by measurement.** MilkDrop's 2D projection flips y (support.cpp:179, `D3DXMatrixOrthoLH(.., 2, -2, ..)`), so a motion vector's `fy` runs top-down on screen. The engine's drawing `y` runs bottom-up, like shape and wave `y`.
    - Grid rows land on MilkDrop's pixels.
    - The still-field stub points down and to the right in both engines.
    - #751 changed the stub to this direction, but its comments, test and changelog line described the axes the other way round. They are corrected.
  - **MilkDrop's own field is mirrored.** `ReversePropagatePoint(fx, fy)` reads the mesh row at the mirrored height, so stock MilkDrop shows the motion at the mirrored height and pointing the mirrored way.
    - #750's test presets show it plainly. "Motion Vectors Test - Align" asks for diagonal motion at the top left and gets it at the bottom left. In "Y slide" the band sits at the top instead of `y` 0.55–1.0 at t = 5 s.
    - The engine draws what the preset asks for, which is also what BeatDrop draws with the #750 patch. That patched build is the reference for motion vectors from here on.
  - **Draw order.** MilkDrop draws the vectors into VS0, the warp's source, before the warp (milkdropfs.cpp:950-965). It rebuilds the mesh only afterwards (`ComputeGridAlphaValues`, :1006), so the vectors read the previous frame's mesh. The engine drew them on top of the finished frame.
    - In accurate mode it now matches. A `decay = 0` preset showed 4136 lit pixels where MilkDrop shows none.
  - **The half-texel offset.** MilkDrop adds half a texel to the mesh's `tu`/`tv` for Direct3D 9's pixel centres (milkdropfs.cpp:1838-1839).
    - The picture doesn't move, but `ReversePropagatePoint` reads that half texel as displacement. A still field therefore draws diagonal strokes of `0.5 × mv_l` texels.
    - "Rovastar - Sensual Enjoyment" sets `mv_l = 1500 + 1000·bass`, which turns those strokes into rays across the screen. The engine had no offset and drew the preset nearly empty.
    - The direction was measured: right, and down on screen. A `mv_l = 200` synthetic field went from 1.56 to 0.36; the opposite vertical sign gives 2.56.
  - **Width and light: the line styles.** Measured on single layers (`decay = 0`), the old `smooth` calibration left 2–5× MilkDrop's light. It aimed at the old offset-redraw path, not at MilkDrop. Feedback presets near saturation blew out late: De-Orbit's luminance was 0.35 against MilkDrop's 0.04. In accurate mode:
    - `smooth` draws MilkDrop's footprint with soft edges and leaves its light. The footprint is one texel, or two for the four-pass block of thick lines (milkdropfs.cpp:2371, 2654, 3259). Above 1024 wide the footprint grows with the buffer and the light per pixel stays the same. The picture is then MilkDrop's picture at 1024 wide, scaled up, so a 4K screen keeps the line weight the preset was written for. The option is renamed "Anti-aliased (scales with resolution)".
    - `thin` ("true width") draws MilkDrop's footprint at every size. Before, it used a 512-wide reference with gain 1, which was about 2× MilkDrop's light at 960 wide.
    - `milkdrop` stays the raw offset-redraw style. Its vectors are plain one-texel lines.
    - Motion vectors follow the same rules. MilkDrop draws them as one line list into a window-sized buffer: `nTexSize` defaults to -1 in BeatDrop (plugin.cpp:949) and MilkDrop 2.25 (plugin.cpp:498).
    - The soft-edged path also draws a one-texel still stub: a 16×12 field lights 418 pixels against MilkDrop's 365, where a plain `gl.LINES` lit 166.
  - **Measuring at the right size.** MilkDrop rounds its buffer up to a multiple of 16 (plugin.cpp:1886) and crops it on display. At 1440×900 every row sat 5 px off. All comparisons here use sizes that are multiples of 16.
  - **Measuring only what can be compared.** A preset using `rand()`, `rand_frame`, `rand_preset` or user textures can't be compared frame by frame. The harness had only looked for `rand(`. Three apparent regressions turned out to be warp shaders sampling noise at `rand_frame`.
  - **Measured.** Reference: BeatDrop 53d83ee with the #750 patch. Mean difference on a 16-pixel grid (0..255), median over the presets that can be compared, v3.1.5 → now.

    | set | `smooth` (default) | `thin` | `milkdrop` |
    |---|---|---|---|
    | 120 presets that draw motion vectors (30 comparable), frame 10 / 59 | 12.8 / 28.1 → 2.5 / 5.3 | 9.8 / 20.7 → 2.5 / 5.3 | 4.0 / 6.0 → 2.7 / 3.9 |
    | 150 random library presets (44 comparable), frame 30 / 59 | 7.0 / 10.6 → 3.6 / 4.8 | 4.9 / 7.1 → 3.6 / 4.8 | 3.4 / 4.0 → 2.8 / 3.6 |
    | #750's 21 test and Vectrip presets, 1440×896 | 18.1 → 3.8 | 13.8 → 3.5 | 3.6 → 3.0 |
    | six presets at 1920×1072 | 50.5 → 11.8 | | |

    - **`smooth` among the comparable presets.**
      - Of the 120, none is worse by more than 2 at frames 2, 10, 30 or 59.
      - Of #750's 21, none is worse by more than 0.3, in any style.
      - Of the 150 random presets, two are worse by about 2 at frame 59:
        - "liquid circuitry from the oblivion hive rw6": 47.5 → 49.6;
        - "Tricolors (have you listened anyway)": 55.7 → 58.0.
      - On both, the `milkdrop` style lands at the same place (49.2 and 58.5), and earlier frames are equal or better. Both sit about 50 from MilkDrop for a reason unrelated to lines. The old excess light happened to sit closer late in the run.
    - **The other styles.**
      - `thin` has one late outlier: "willing you sick of every shader", 52.3 → 55.0 at frame 59 (better at 2, 10 and 30).
      - `milkdrop` has two: spincycle at frame 10 (15.2 → 18.0) and "truth, rarity" at frame 30 (19.6 → 22.1). Both are equal again at frame 59.
- **Blur chain and texture wrap (#752 quality round 2)** · on the branch.
  - **Blur levels were one and two frames behind.** Each blur level's `out` texture is mipmapped, and the mipmaps were generated after the whole chain. Level 2 read level 1 through `texture()` at a smaller size, so it sampled last frame's mipmap. At a preset's start blur2 was empty on its first frame and blur3 on its first two, where MilkDrop fills both. MilkDrop's blur textures have one level and are read bilinearly. Each level now reads its source with `textureLod(…, 0)`.
  - **`sampler_main` wraps in preset shaders.** MilkDrop sets a sampler's wrap mode from its name. A plain `sampler_main` is filtered and wrapping (plugin.cpp:3445-3446); `fc_`/`pc_` clamp. `bTexWrap` is read only by the shader-less warp (milkdropfs.cpp:2217). The engine followed `bTexWrap` in shaders too, so content leaving the screen stuck to the edge and smeared.
    - Measured on a synthetic preset with `bTexWrap = 0`, a warp shader that shifts `uv` and a comp shader that zooms out: MilkDrop wraps and matches `sampler_fw_main` exactly. The engine went from 3.02 to 0.15.
    - 3,325 library presets (34%) have a shader and `bTexWrap = 0`.
    - "truth, rarity --- Isosceles edit05" was the clearest case. Its per-pixel rotation sends the corners off screen, and the clamped edge fed a warp shader with two unstable equilibria. Fixing only the blur chain blew it out (frame 30: 23.8 → 74). With the wrap fixed it reads 8.4, and the picture finally has MilkDrop's colour and wire mesh. The old engine's number was low but its picture was a different one.
  - **What reads clamped.** MilkDrop's `BlurPasses` sets the sampler to CLAMP and never sets it back. Blur now always reads its source clamped, through a sampler object. Textured shapes, drawn after the blur, read clamped when a blur pass ran; otherwise they keep the warp's setting, as in MilkDrop.
  - **Tried and dropped.** Giving vector segments full light, instead of the strip calibration's 0.86, matched a single layer better (0.006 → 0.007 against MilkDrop's 0.008). But it made all 21 of #750's presets equal or worse in feedback (Radar 4.97 → 7.12).
  - **Measured.** Same reference and metric, main → branch, comparable presets.

    | set | frame 2 | frame 10 | frame 30 | frame 59 |
    |---|---|---|---|---|
    | 150 presets with a shader and `bTexWrap = 0` (26 comparable) | 2.33 → 1.52 | 3.44 → 3.48 | 10.23 → 8.97 | 13.60 → 11.51 |
    | 150 random library presets (44 comparable) | 1.19 → 0.98 | 2.18 → 1.89 | 3.64 → 3.64 | 4.75 → 4.75 |
    | 120 presets that draw motion vectors (30 comparable) | 1.64 → 1.64 | 2.54 → 2.49 | 3.86 → 3.86 | 5.25 → 5.00 |
    | #750's 21 presets, 1440×896 | | | | 4.25 → 4.25 |

    - Over all 150 wrap presets, the frame-59 median fell from 21.1 to 15.5. 41 are better by more than 2 and 9 worse.
    - Large single wins: "liquid firesticks" at frame 2 (26.7 → 2.3), "Tricolors" at frame 30 (71.0 → 8.8), "Furry Synthesis" at frame 59 (40.7 → 24.2), "Accelerator" at frame 59 (26.4 → 14.7). "fed - DSC-011 LSD Edit 4" was black in the engine and now shows MilkDrop's coloured fields. Its number got worse (65.8 → 98.3) because the fields sit at a different place.
    - **Presets that sample noise can't be compared across MilkDrop runs.** BeatDrop seeds its noise textures from `std::random_device` and the performance counter (plugin.cpp:645-646, 2863). The same preset rendered twice gives different frames, up to 17.6 apart at frame 59 on "liquid firesticks". Noise-free presets come out byte-identical. Every main → branch comparison here uses one copy of MilkDrop's frames for both sides, so the deltas are the engine's own. Across separate MilkDrop runs, only noise-free presets count.
    - **Looked at frame by frame.**
      - "out of the paradigm" (noise) at frame 30: 67.3 → 72.7. Its brightness is now closer to MilkDrop (0.49 against MilkDrop's 0.43; the old engine had 0.32). No artifact.
      - "various artists - 1200773722134" at frame 59: 4.2 → 8.5, a few percent darker. The blur chain alone causes it, and the chain now reads what MilkDrop reads (VS0 before the flip, milkdropfs.cpp:1239, 1332-1334).
      - "Dead CellWerx": with the blur fix alone, frame 59 went 17.3 → 20.1 and a stepped ring appeared. The 8-bit rounding below takes it to 8.7, with no ring and no red background.
- **The feedback rounds to 8 bits, as MilkDrop's does (#752 quality round 2)** · on the branch.
  - **Measured in MilkDrop.** Synthetic warps with fixed behaviour, patched MilkDrop, 960×720:

    | warp | MilkDrop | 10-bit buffer | now |
    |---|---|---|---|
    | `+0.0025` a frame, value at frame 59 | 59 | 39 | 60 |
    | `+0.0015` a frame, value at frame 59 | 0 | 19 | 0 |
    | `×0.9` decay, floor (warp shader) | 4 | 1 | 4 |
    | `×0.9` decay, floor (no warp shader) | 4 | 1 | 4 |

    MilkDrop's buffer is 8-bit and rounds every write to the nearest 1/255. Presets were written against that: a small increment either always moves a level or never does, and a decay stops at a floor. Other MilkDrop engines are 8-bit too. The engine's 10-bit buffer (RGB10_A2, 43ed486) ran all of these differently. "Dead CellWerx" adds 0.004 a frame and flooded with red.
  - **Only the warp's output is rounded.** The preset warp shader and the shader-less warp both round to 1/255 in accurate mode. The buffer stays 10-bit. Waves, shapes and lines drawn after the warp keep their soft edges on screen. The comp pass isn't fed back and isn't rounded.
  - **A plain 8-bit buffer was measured and rejected.** It rounds those soft edges away in the feedback, so line presets darkened:
    - "vector exp 1" at frame 30: 24.4 → 26.3;
    - "EoS - 7th galaxy" at frame 59: 43.8 → 63.3;
    - the motion-vector median at frame 30: 3.86 → 4.72.
    Rounding only the warp keeps those at the 10-bit values (43.81 → 43.81).
  - **The threshold is the standard one.** On this card MilkDrop's threshold sits between 0.52 and 0.6 of a level (100.5 → 100, 100.6 → 101). D3D allows tolerance in float → UNORM conversion, so it changes between cards. Round-to-nearest was chosen, not this card's threshold. It is why "Isosceles mashup04", which uses the same `+0.004` warp, moves by 1.2–1.9.
  - **Measured.** Branch before → after rounding, same MilkDrop frames, comparable presets.

    | set | frame 10 | frame 59 |
    |---|---|---|
    | 150 presets with a shader and `bTexWrap = 0` (26) | 3.48 → 2.84 | 11.51 → 11.11 |
    | 150 random library presets (44) | 1.89 → 1.86 | 4.75 → 4.68 |
    | 100 presets without a warp shader (68) | 1.24 → 1.24 | mean −0.06, 11 better and 8 worse, none by more than 0.67 |
    | 120 presets that draw motion vectors (30) | 2.49 → 2.54 | 5.00 → 4.73 |
    | #750's 21 presets | | 4.25 → 4.19 |

  - **Main → branch, both rounds together**, noise-free comparable presets:
    - the wrap set at frame 30: 7.13 → 3.62;
    - the random 150 at frame 59: 3.93 → 3.60;
    - the motion-vector 120 at frame 10: 2.16 → 2.00.
    Nothing is worse by more than 1.03 except "fed - DSC-011", which went from black to MilkDrop's coloured fields.
  - **The harness runs in parallel** (`--jobs=N`). MilkDrop instances and engine processes share the list. On 100 presets, MilkDrop's 60 frames took 113 s on 8 jobs, against about 98 s for 13 presets before. Results match the sequential run for every noise-free preset.

### Interface themes (#770) · done

The panel had one look. It now has seven themes and Device default, chosen under Settings → Application → Interface Theme.

- **One table.** `src/shared/ui-themes.js` holds 64 colour tokens per theme: surfaces, text, accent, states, overlays, the clip deck and performance view, the code editors and the media backdrop. Some tokens are channels (`--fg-rgb: 255 255 255`) that the CSS uses with an alpha, as `rgb(var(--fg-rgb) / .05)`. A white hover tint on a dark theme becomes a dark tint on a light theme, and the alpha stays in the CSS.
- **Nothing else holds a colour.**
  - About 320 colour literals in `admin.css` and `studio.css` became tokens.
  - Undefined variables with fallbacks (`--fg`, `--bad`, `--err`) now point at real tokens.
  - The timeline and projection-mapping canvases read tokens at draw time and redraw on a theme change.
  - Colours left in panel scripts are user content: palette defaults, clip colours, the recording's own frame. They are listed with a reason.
- **What stays fixed.**
  - The media preview backdrop is dark in every theme, because a picture sits on it.
  - The visualizer output, the stream overlay and user colours are not themed.
  - `nativeTheme.themeSource` is never set, because it would change `prefers-color-scheme` in the visualizer window too.
- **No dark flash.**
  - The main process opens the panel window in the theme's background colour and passes the theme in the page address.
  - A script in `<head>` applies it before the body paints.
  - The address is updated on change, so the language switch's reload opens in the same theme.
- **Device default** resolves to Dark or Light from `prefers-color-scheme` and follows a change live, measured with an emulated scheme flip.
- **Contrast thresholds** come from WCAG 2.2. Text is 4.5:1, since most panel text is 10.5–13 px. Focus rings, meaningful borders and switch knobs are 3:1. High Contrast is held to 7:1.
  - `--accent2` is both heading text and the end of the button gradient. It cannot be both: a red that reads at 4.5:1 on a dark card cannot carry white text at 4.5:1. So the gradient end became its own token, `--accent-grad`.
- **Measured before and after in CaYaDev.**
  - Panel screenshots of every category in both languages, taken before any CSS change, were compared pixel by pixel.
  - With the four contrast fixes set back to their old values, the remaining differences in those screenshots were live content (BPM, the app list, meters), the new picker, and one consolidated green on the lighting status.
  - The screenshots did not cover every surface. Reading the old CSS afterwards found more visible CaYaDev changes:
    - near-identical status shades merged: six error reds became `--danger-text`, and greens and ambers became one fill and one text shade each;
    - the Performance View moved from its own neutral greys to the panel's surfaces;
    - the lyric editor and MCP snippets moved to the code editor's colours;
    - Studio's solid danger button became the panel's red;
    - the mapping guide line became info blue;
    - the selected tempo marker became the strong text colour.

    The CHANGELOG lists them.
- **Clip cells, checked afterwards.** The Performance View, the Auto VJ conflict note, the lyric editor and the MCP setup were opened in all seven themes and measured. The clip cells were not covered by the self-test, which skipped them because the background is the user's slot colour.
  - Measured with them included, a white slot dropped the small info line to 3.3:1 on hover in CaYaDev.
  - In Light, the countdown was 3.5:1.
  - A slot with no source was faded with opacity, which brought its name to 3.3:1.
  - The tint is now 10% (12% on hover), the countdowns use `--warn-text`, and the sourceless slot is dimmed with colour instead of opacity.
  - A test measures every text in a cell, in every state, against nine extreme slot colours, and forbids opacity on the cell.
  - The self-test also read `color-mix()` backgrounds (`color(srgb …)`) as nothing and measured the text against the card underneath. It now parses them and measures every clip cell.
  - A cell with a scene preview or an image puts its texts on their own `--card` backing. On a white scene the text was below 3:1, and `.cd-meta` was not positioned, so the preview was drawn over it.
- **Profile with content.** Running the audit through every category with scenes, preview cells, a lyric file and open folds found the selected scene's info line (`--muted2` on `accent-soft`) at 3.90:1 in Light. The self-test missed it because it loads its own settings with no saved scenes. That row now uses `--muted`, and the rules cover `--text` and `--muted` on `--accent-rgb .16`. After the fix, every category in every theme measured 2,966–3,005 texts, none below the threshold.
- **Tests that fail on misuse.**
  - Every theme defines exactly the token set.
  - `:root` equals the CaYaDev table.
  - No colour literal outside `:root`.
  - Every `var()` is defined, and channel tokens are used only as channels.
  - Panel scripts carry no colour outside the content list, and the list cannot go stale.
  - 143 contrast rules per theme.
  - Every CSS rule with both a text colour and a background is measured in every theme. This caught the "Live" pill in Light and Sepia at 4.17:1.
  - The head script was tested in a fake DOM.
- **Self-test.** Every theme is picked from the panel's own picker, every category is scrolled through, and the colour Chromium draws for each visible text is measured against its composited background.
  - About 2,600 texts per theme, none below the threshold.
  - The lowest ratio per theme: CaYaDev 4.54, Dark 4.54, Light 4.96, High Contrast 7.8, Midnight 4.54, Sepia 5.12, Neon 4.54.
  - The first run found the decorative status separators and a dimmed link.
  - Two measurement traps:
    - A gradient's `transparent` stop was averaged as black.
    - In a background window, CSS transitions do not advance, so the old theme's colour was measured. Pending transitions are now finished before measuring.

## v3.1.6 — Additions for music videos and short video · shipped

Small additions made after the market review of 26–27 October. Each one is opt-in: existing scenes, templates and exports render exactly as before. Each can be checked here without extra hardware, and live output and export agree because both follow the draw clock. The larger work from that review (a video project view, a wizard, mix videos, lyric styles, section detection, timecode) is planned for v3.1.7.

- **Seamless loops and a Spotify Canvas profile (#840) · done.** L + X seconds rendered, the tail crossfaded into the head by ffmpeg; silent; deterministic.
- **Title Card and End Card templates (#843) · done.** For the start and end of a video; elements arrive with reveal animations.
- **Ken Burns drift and beat pulse on the media layer (#841) · done.** Draw-clock driven, off by default.
- **Floor reflection for bars (#842) · done.** Mirrored under the baseline, fading downward; a parity case keeps live and export equal.
- **YouTube thumbnail (#839) · done.** 1280×720 JPEG under 2 MB, from an open output window at full resolution.
- **Short-video interface guides in the layout editor (#838) · done.** Hatched areas at 9:16 and 1:1 where the apps' own interface covers the video. Guides only.
- **YouTube chapters from the timeline markers (#837) · done.** Copied from the timeline as "0:00 Intro" lines, or written next to the export. The panel says which of YouTube's rules fails: first chapter at 0:00, at least three chapters, each at least 10 s.
- **Custom frequency bands as modulation sources (#856) · done.** Four sources with their own Hz range and dB window (floor 0, ceiling 1), attack and release. Read from the raw spectrum and averaged as power; an unrouted band changes nothing.
- **10-bit H.265 export (#858) · done.** H.265 Main 10 MP4 with BT.709 tags, for dark gradients that band in 8-bit. Measured against the raw frames at about the same size: +1.5 dB PSNR with x265, +1.8 dB with NVENC. AMD AMF is not offered (no 10-bit input); 10-bit is probed separately from 8-bit.
- **Audio analysis as files (#857) · done.** JSON and CSV with one row per video frame (every audio-derived modulation source, beat grid, chord, key) and a MIDI file (beats, drums, chords) at the detected tempo; next to an export or on its own. Tempo, grid, chords and key come from the whole file; the video is unchanged.

## v3.1.6 — Broadcast layout editor (first planned as v3.1.7) · shipped

v3.0.0 already ships the broadcast template group: a restrained bar
visualizer, corner or centre placement, a logo beside the bars rather than
behind them, track and artist text, and a still or calm video background.
v3.1.6 turns that from a set of templates into an editor.

- Free placement of the logo, text and bar block, with snapping and safe areas.
- Logo swapping driven by time, beat, bass or a random interval — the same
  video can show the label mark in one section and the release artwork in
  another.
- Text styling presets, automatic track metadata, and per-element reveal
  animations.
- Everything usable live and as an export preset.

**Status:** all of the above shipped in v3.1.6 (#534, #538, #536, #535,
#537). Live and export parity (#539) is checked by `npm run parity`. It
composites the same layer canvases through the live CSS path and the export
canvas path, and compares the pictures pixel by pixel across 23 cases. The
check and the review behind it found and fixed six differences:
- The `add` blend was `screen` live but additive in export: 13.5% of pixels
  were off by more than 8 levels.
- The exporter never loaded the media layer, so a video background was
  missing from the video. Each export frame now seeks the video to its own
  time; a camera is a live source and stays empty, with a note in the export
  panel.
- The now-playing card's "on change" envelope followed the wall clock.
- The exporter did not load the dictionary, so text placeholders stayed in
  Turkish.
- The export page's content policy blocked video.
- A queued scene's video was refused by the media protocol.

## v3.1.6 — Redundancy, failover and frame sync (first planned as v3.2.0) · shipped

The release aimed at staged, professional shows. This category is large and
will be built carefully rather than quickly.

- A backup machine takes over automatically, or very quickly, if the main one
  fails.
- The same show file runs synchronised on two machines.
- Genlock / frame-sync so multiple outputs advance on the same frame boundary.
- Health monitoring and a pre-show check that reports what is not ready.

This is close to mandatory at large festivals and corporate events, and is
standard in media servers of that class.

**Status: shipped in v3.1.6.**
- **Done: the link, the heartbeat and both takeover modes** (#542, #546). The backup follows the
  primary's scene and MilkDrop choices as a hot standby and takes over, automatically or by hand.
- **Done: failover test** (#547). `npm run failover` kills the primary in a real two-instance
  run. Automatic takeover came 352–425 ms after the kill, on the right scene.
- **Measured: process exit and a busy primary are different signals.** When the primary process
  exits, its connection closes, and a short grace is enough. A primary that is only busy keeps
  the connection open while heartbeats arrive late: its main thread stalls 0.2–0.7 s on a scene
  change. That case uses the full threshold.
- **Done: show comparison and push** (#541). Both machines hash their inventory; the primary
  lists differences and, after confirmation, sends presets and logos. Video files are only
  reported.
- **Done: same time on both machines** (#544). A heartbeat-based clock offset (rolling
  minimum, slewed) converts the primary's timeline anchors, and a shared session clock aligns
  modulation phase. On one computer: 0 ms median, 1 ms p95.
- **Done: pre-show check** (#545). One page for displays, output frame rate (the measurable
  form of GPU headroom), audio, the scene's files, the backup and disk space.
- **Done: software frame sync across the app's own windows** (#543). Windows compute time from
  one shared session clock and the frame's vsync timestamp. On two displays, frames on the same
  vsync differ by 0 ms (median) and at most 0.1 ms, against 49–53 ms before.
- **Not done, and why: hardware genlock.** Sync cards have no interface in Chromium, and there is
  no sync hardware here to verify against. Two machines therefore line up frames only as closely
  as their displays' refresh clocks; the shared time keeps the content in step.
- **Done: redundancy overhaul (#816), in four phases.** Setup and use are in
  [docs/REDUNDANCY.md](docs/REDUNDANCY.md); the audio bridge has its own guide,
  [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md).
  - **Phase 1 (#812, PR #817):** an isolated show space, so the backup never overwrites its own
    show; a takeover data choice; a show package with a hash manifest, chunk checksums, resume,
    verification and an atomic swap, video files included after confirmation; MilkDrop preset-hash
    parity; resync after release.
  - **Phase 2 (#813, PR #818):** the audio bridge inside the app, so a primary and its backup
    analyse the same signal.
  - **Phase 3 (#814, PR #820):** output authority with terms and fenced restarts, so only one
    machine drives lights and OSC, and guarded failback.
  - **Phase 4 (#815, PR #821):** beat and phase sync, an OBS/browser source fallback, a status
    banner with an alarm, and five scripted failover scenarios.
- **Still open (#822):** measured runs on two computers and between Windows and macOS, the phase
  error with live audio, and the tray and desktop actions on macOS and Linux.

## v3.1.7 — Fixes and performance · shipped

Fixes since v3.1.6, plus the performance work that does not need the new core.

Measured with `npm run perf` on one machine, with the same real setup (10,392 presets, one output window),
two alternating runs of the v3.1.6 tag and of this release. Single runs vary, so both values are given:

| | v3.1.6 | v3.1.7 |
|---|---:|---:|
| Total memory | 2,731 and 2,838 MB | 1,370 and 1,388 MB |
| Total CPU (% of one core) | 174 and 158 | 131 and 131 |
| Frame gaps over 100 ms in 60 s | 5 and 6 | 0 and 0 |
| Longest frame | 227 and 253 ms | 27 and 27 ms |
| Opening a visualizer window | 783 and 513 ms | 364 and 372 ms |
| Opening the panel | 2.0 and 1.6 s | 1.8 and 1.6 s |

Quality: six export scenes of 180 frames each (gradient and effects, Studio, MilkDrop, layers) came out
identical to v3.1.6, frame by frame, with a control run of the same build also at zero difference.

- **Preset list without text** (#906). Every window held all preset text, 122 MB for this library, and
  garbage collection went through it about every 11.5 s. Windows now ask for a text when they need it.
  The main process still holds all the text.
- **Background shader compiles** (#907). With an empty shader cache, the longest frame on the heaviest
  Studio preset went from 542 to 32 ms, and for the gradient background from 219 to 41 ms. Export still
  waits for each compile. Mapping, 3D geometry and the Studio editor's own compile still wait too.
- **Lighter preview and analysis** (#908). With an output open, the preview draws 20 times a second instead
  of 45: total CPU went from about 174 to 150 (% of one core). Analysis in an output window now runs
  only when something reads it. That was only about 4% of one core, less than expected.
- **A preset per MilkDrop layer** (#909). A layer can keep its own preset. It stays out of automatic
  changes, because making those work per layer across windows needs the v4.0.0 engine.
- **Low-power mode** (#458), off by default, always or only on battery. It limits the frame rate to 30, turns
  effects off, and lowers MilkDrop and background resolution. Total CPU went from about 146 to 94 on a real
  scene with an effect. Exports and the OBS source do not change.
- **GPU export on Linux** (#904). GPU encoders are also tried with the system `ffmpeg`, Quick Sync also with
  `-low_power 1`, and `h264_vaapi` and `hevc_vaapi` are new. Quick Sync and VA-API have not run on a real GPU
  here; see "Shipped, but never run on real hardware".
- **`npm run perf`** (#910), to measure a real setup and compare runs.

## v4.0.0 — New core and interface · shipped

Tracked in #905. Developed on `dev/v4`, on `main` from 11 November 2026 and released on 13 November 2026.
The list below and the CHANGELOG are its release notes.

### What changed since v3.1.7

Everything merged after the v3.1.7 tag (3 November 2026), by area. Numbers are pull requests; #905 is
the v4 tracking issue. The measurements behind each change are in [CHANGELOG.md](CHANGELOG.md) under
"Unreleased".

**Core and settings**

- Every scene, template and saved look is a layer list. The old single Background + Visualizer path,
  its switch and the classic cards are gone; their settings live on the layers (#931, #932, #947, #951).
- Settings and saved scenes convert once and one way on the first v4 start, and the v3 file is kept as
  `settings.v3-backup.json`. Settings saved by v4 do not open in 3.x (#931).
- Scenes and the library are kept in their own files (#934).
- One schema for scene fields and slider limits, also checked when MCP writes a value (#928, #933, #935,
  #936).
- Applying a template resets every scene field (#930).

**Interface**

- A new panel: Scene, Live, Time, Studio and Output pages, Setup behind the gear, floating surfaces
  around the picture, every theme kept (#948, #952, #956, #957).
- Undo and redo for the whole scene; search that finds layer settings, ignores the Turkish I/ı pair and
  accents, and knows the words people type (#951, #1032).
- A shortcut list, the documented show keys (`Space`, `Ctrl` + `S`, `Ctrl` + `R`), and no default
  application menu, so `Ctrl` + `R` no longer reloads a window (#1032).
- Resizable Scene page panels, reset from Settings (#1041).
- Example scenes on first launch, the ESC hint on a one-screen computer, labels that wrap (#1012).
- The Layout Editor rebuilt: undo that works, multi-select, align and distribute, lock and hide (#994).
- Modes change only the selected layer; a shelf that does not fit it is locked with the reason, and
  **Redirect Modes to a Matching Layer** brings the old behaviour back (#980, #981).
- Fixes found by `ui-audit`, `ui-walk` and `ui-layout` (#950, #958, #960, #961, #962, #969, #970, #971,
  #979, #1016, #1034, #1035).

**Live**

- A T-bar between the Cued and Live monitors: the mix follows the bar, a release holds the blend,
  pulling back undoes the change; `show/tbar` for OSC and Companion (#1003).
- Scenes with the same layers transition instead of cutting (#1003).
- The Cued monitor and the scene grid show a rendered preview of scenes that have never been live
  (#1007).
- Momentary effects held from the Live page: flash, strobe, blur, kaleidoscope, glitch, negative (#952).

**Timeline and show control**

- Several timelines in tabs, a passive state, Include Timeline in export, and the last state held when
  the loop is off (#959).
- **Use Timeline**: an isolated composition whose clips never change saved scenes, with clip-local
  editing; Apply Immediately is gone (#972, #973, #974).
- Shared clip transitions, exit fade handles, smooth and live-safe editing (#975, #976, #980, #981).
- Cue markers with **GO** (#988, #993).
- MIDI Time Code chase and Art-Net (DMX) input (#987).
- Timeline editing tools over MCP (#980).

**Visuals and content**

- 11 visualizer modes (#996, and Reaction-Diffusion in #1025) and 8 backgrounds (#996). Empty mode
  previews filled; ropes, ripples and fireworks fixed (#1002).
- Four CaYaDev MilkDrop presets, 60 in the pack (#998).
- Each MilkDrop layer can advance on its own; shared layers in one window agree (#946).
- Multi-pass Studio shaders (buffers A–D), ISF `PASSES` imported as passes, and Ink Flow (#1006).
- Tonemap (ACES / AgX) and 3D LUT (`.cube`) effects (#985).

**Media layer**

- Video transport: speed, in and out points, a beat-locked loop, live scrub (#1005).
- A colour key, then spill suppression and edge feather (#1022, #1031).
- A screen or window as a source, then a refresh rate and the relay to OBS (#1024, #1031).
- Choosing an audio source switches the preview to it; icons in the Add Layer menu (#1035).

**Audio, modulation and analysis**

- A LUFS meter (BS.1770) with a modulation source (#983).
- Two step sequencers (#982).
- Tempo from Ableton Link (listen-only) or a MIDI clock (#939), and MIDI clock out (#1019).
- Modulation targets with real names and ranges (#1034).

**Lighting**

- sACN output, WLED over DDP with discovery, and WLED Audio Sync (#984).
- A matrix colour source for network fixtures, and serpentine wiring (#1023, #1033).

**Control and integrations**

- MIDI LED feedback and controller maps for the APC40 mkII, Launchpad Mini MK3 / X / Pro MK3,
  nanoKONTROL2 and Push 2 (#986).
- An HTTP API with an OpenAPI document, and a Bitfocus Companion module (#989).
- MQTT with Home Assistant discovery, read-only by default (#991).
- The phone remote rebuilt on the fixed control tree, with a documented and versioned protocol (#995,
  #999, #1001).
- Gamepad control, and the multi-instance remote (#939).
- The launcher name and Windows Start search (#992).

**Lyrics**

- Automatic lookup: a file next to the song, its tags, a local cache, then your providers; off, and
  the provider list empty, by default (#939, #964).
- Word end times, a karaoke fill by the word, and held syllables, with stretching opt-in (#939, #963,
  #966).
- Timing tools; files only through the library; Follow the Playing Track on by default on Windows
  (#939, #965, #967, #968).

**Show safety and backup**

- Full backup and restore in one `.svbackup` file (#1039).
- The show package carries every video a scene can show and the MilkDrop textures (#1038).
- Session recovery snapshots and an idle screensaver (#939, #942).
- Machines on different major versions refuse to pair (#929).

**Performance**

- Preset text out of the main process and the windows, and the tag table out of renderer settings
  (#945, #953).
- The output page loads from one script when packaged (#949).
- Shape instances and wave points copied by index (#944).
- Adaptive resolution, its floor and frame-cap target, and state carried across a step (#997, #1000,
  #1020).
- No panel stalls while dragging or selecting; MilkDrop no longer dims at a step (#1004).
- Galaxy seven times faster, and the six slowest scenes keep up with the display (#1007, #1021).
- The engine in a Worker was built, measured and not taken (#940).

**Export**

- The same job gives the same video, and `npm run golden` pins exports while the core changes (#922,
  #923).
- H.264 Quick Sync on Linux also tries constant QP (#941).
- Timeline exports: the right bank, no black frames, no empty effect canvas, and blackout (#977, #978,
  #990).

**Security**

- The remote page cannot be framed by another site, the page cookie is HttpOnly, one `Range` parser,
  and a home-screen remote that works with a token (#1011, #1014).
- `SECURITY.md` and `CODE_OF_CONDUCT.md` (#1033).

**Updates, tests and release checks**

- The Windows installer starts through the permission prompt (#927).
- `release-assets --check` also checks the release notes (#924, #925).
- `npm run smoke:packaged`, `golden --repeat`, and how to accept a golden change (#1018).
- Electron 44.11.1 (#1036).

**Documentation**

- README: New in v4, Use cases, retaken screenshots and a new showreel (#1008, #1009, #1013, #1028).
- A user guide in English and Turkish, a shader guide and a modulation cookbook (#1034).
- The 3.0 plan archived; no comparisons with other products (#1017, #1020, #1027).

### Not run against real devices yet

These are in v4.0.0 and pass their tests, but nothing here has run them against the real thing. The
same rule as "Shipped, but never run on real hardware" applies: they move out of this list only when
someone does.

- **MIDI controller maps** (#986): written from the vendors' protocol documents and tested with fake
  devices; no APC40, Launchpad, nanoKONTROL2 or Push 2 was connected.
- **MIDI Time Code chase** (#987) and **MIDI clock out** (#1019): decoded and timed against synthetic
  messages; no timecode source or MIDI hardware.
- **WLED** (#984): a fake WLED server and loopback listeners, no controller.
- **MQTT / Home Assistant** (#991): a fake broker in the tests, no running Home Assistant.
- **Companion module** (#989): checked against the app's OSC tree and a fake Companion base, not run in
  Companion.
- **macOS**: v4 has not been launched on a Mac at all.

### Where it stands

Measured on the development machine against v3.1.7. The Radeon 610M numbers and the two-core limit are
the closest available stand-ins for the minimum target; no real low-end machine has run v4 yet.

| Target | v3.1.7 | v4 | Result |
|---|---|---|---|
| Frames over 100 ms in a real scene | 6-7 | 0 | Met |
| Total memory, real scene, 10,392 presets (≤1.2 GB) | 3.0 GB | 1.2 GB | Met narrowly |
| Real scene with main thread slowed 4 times (≥30 fps) | 7.8 fps | 46 fps | Met |
| Preview's added panel CPU (≤15%) | 55-60% | 11-16% | Met or close |
| Longest output frame on a full settings send, slowed 4 times (≤30 ms) | not measured | 13.5 ms | Met |
| Output window open, median (≤300 ms) | 646 ms | 553 ms | Better, target not met |
| Output window open, two logical cores | 1161 ms | 1072 ms | Better |
| Longest frame on a Studio preset change (≤33 ms) | 680 ms | 40 ms | Near |
| Empty scene total CPU (≤25%) | 58% | 36-42% | Better, target not met |

What changed from the plan:

- **No worker compositor.** Stage 2 planned one GL compositor in a worker. Measured on real scenes it gave
  no gain worth its limits (four WebGL contexts per worker), so live drawing stays on the page. It can be
  reopened if a measurement calls for it.
- **The settings schema is not the single source yet.** Slider limits come from one schema. The panel,
  MCP and OSC still declare their own controls.
- **Stage 4 and 5 are partly done.** See the v4 notes in #905 for what ran on real hardware. macOS has not
  been run at all.

### Measured additions in November (#994 onward)

Closing gaps against other VJ and music-visualizer software, and the slowdowns reported in daily use. Every row was
measured in the real application; the numbers are from the development machine.

| Area | What | Measured |
|---|---|---|
| Live | T-bar on the Live page: hand-mixed scene transition, held blend, undo by pulling back; `show/tbar` for OSC / Companion | Output colour followed the bar: 30 % → 184/0/71, 70 % → 76/1/181, back to start → first scene unchanged |
| Live | Scenes with the same layers now transition (manual scene changes counted) | Previously a cut |
| Live | Cued monitor shows a picture for a scene that has never been live: its MilkDrop preset's, or a rendered preview of its top layer | Previously only a text summary |
| Studio | Multi-pass shaders (buffers A–D), ISF `PASSES` imported as passes, Ink Flow | Golden: 83/83 templates unchanged |
| Media | Video speed, in/out points, beat-locked loop, live scrub | 2× → +0.51 s per 250 ms; 4-beat loop at 120 BPM restarts every 2 s |
| Remote | Phone remote rebuilt in the panel's design; protocol documented (`docs/REMOTE-PROTOCOL.md`) | LAN with a required token: page 401 without, 200 with; commands applied |
| Performance | Adaptive resolution | Eight-layer scene, 2560×1600, 75 Hz: 56.4 → 72.4 fps |
| Performance | Panel stalls while editing removed | Slider drag 33.6 → 59.6 fps, opacity drag 37 → 74 fps, layer clicks 52 → 64 fps |
| Performance | MilkDrop no longer dims at a resolution step (flash limiter's previous frame carried) | 68 → 10…75 before, 73.3 → 73.7 after |
| Performance | Galaxy colours per ring | 3.0 → 0.41 ms per frame at 1080p |
| Content | 10 visualizer modes, 8 backgrounds, 4 MilkDrop presets; mode previews no longer empty | — |

Not taken, on purpose: NDI (licence decision), a central preset store (the app contacts no server), WebGPU (a
rewrite for no visible gain) and a continuously rendered Cued monitor (a second engine on the same GPU takes
frames from the live output). See "Not done, and why".

### What the review found

- **Electron is not the main cost.** Pure GPU work ran at the same speed in a native D3D11 test and in
  Electron (49.5 fps), and Electron's fixed overhead was 0.6-2 ms per frame. It does have real limits: on a
  165 Hz panel a native window reached 163 fps and Electron 75, and bare Electron starts at about 580 MB
  against 60-110 MB for native. Tauri was rejected because its system web views differ between platforms.
  ANGLE on Vulkan was 3-8 times slower and was rejected too.
- **The structure is the main cost and the main source of bugs.** Simple view and layers are separate
  paths that disagree. Settings are declared several times, for the panel, MCP, OSC and the timeline. Most
  tests read source text instead of running code: 231 of 297 test files.
- **Growth.** The visualizer page went from 63 KB in v1.1 to 2,759 KB in v3.1.6, and `main.js` from 954 to
  12,319 lines. The Scene page has 13 cards, up to 211 buttons and 12 button heights.

### Decisions

1. Electron stays, and the core and interface are rebuilt. A native output layer is a later decision, made
   from measurements.
2. The release is v4.0.0, on its own branch.
3. Fixes and the safe performance wins ship first as v3.1.7.
4. The music video studio comes after v4.0.0.
5. Minimum target: 4 cores with an integrated GPU, a basic 1080p scene at 60 fps. Slower machines run it
   without a speed guarantee.
6. Settings upgrade once and one way, with an automatic backup. v4 settings do not open in 3.x.
7. Interface: a clickable design first, approved by the owner, then code. This step is done.

### Stages

1. **Document and schema** · done, with one gap. One model (scene, layer, source), where simple view is only a view of it. One
   settings schema that generates the panel, MCP, OSC and timeline targets. Behaviour tests come first.
   The schema sets the slider limits; the panel, MCP and OSC still declare their own controls.
2. **Engine** · done without the worker compositor (see above). Engines owned by layers, one GL compositor in a worker, one analysis, a preset index. This
   is also where automatic preset changes per layer become possible across windows.
3. **Interface** · done. The approved design: floating surfaces around the stage, a mode switch and screen picker
   in the top bar, every colour theme, conditional rows instead of long cards.
4. **Outputs** · done on Windows. Windows, recording, Spout and Syphon, web output and redundancy on the new core.
5. **Cross-platform check** · partly: Windows on real hardware, the Linux packages in WSL, macOS not run. Windows, macOS and Linux, each on real hardware where available.

Afterwards comes the native output decision, then other requests from users.

What must not break: the translation keys, settings search, the dots that mark changed settings, live
preview, colours coming only from the theme tokens, and export producing the same video for the same job.

## v4.0.1 — Audio setup, timeline editing, phone link and the web version · shipped

Everything merged after v4.0.0 (13 November) up to the release on 9 December 2026. [CHANGELOG.md](CHANGELOG.md) lists each
change with its pull request; this section keeps what was measured and what is still unproven.

### What it adds

| Area | What | Pull requests |
|---|---|---|
| Audio setup | Fix Sound Problems, a guided repair on all three platforms | #1294 (#1285) |
| Audio setup | Linux listens to the default output's monitor and follows output changes | #1296 (#1284), #1315 |
| Audio setup | macOS records system audio with its own ScreenCaptureKit helper; BlackHole is only a fallback | #1297 (#1283) |
| Audio setup | No capture source, or a sample source | #1151 |
| Visuals | Drawn Path, Logo Orb, Light Strips, Neon Tunnel, Spike Crown, Lit Blobs: 77 visualizer modes | #1276, #1277 |
| Visuals | Shape layer; your own fonts | #1244, #1246, #1252, #1253, #1265 |
| Visuals | Audio Accent and Instant Black: 46 effects; layer effects bound to audio | #1228, #1235, #1238, #1241 |
| Timeline | Audio lanes, sound from video, video clip editing, export from the timeline's audio | #1196 to #1257 |
| Live | Preview mode with Take, freeze and blackout; Pre-show Check relinks missing files | #1188 to #1204, #1251 |
| Phone | The desktop side of the phone link, and the Android app in the same release | #1122 to #1159, #1225, #1260, #1270 |
| Web | The app in the browser at app.cayadev.com/soundvisualizer | #1306, #1308, #1309 |
| Panel | First-run welcome and tour; Automatic preview; a closable shelf with Themes and Studio presets | #1307, #1310, #1311, #1195 to #1208 |
| Lighting | Tighter light response; DDP LED count for large matrices | #1065, #1233, #1237 |
| Fixes | Crashed windows reload; export with library images; the CaYaDev SoundVisualizer name | #1070, #1291, #1292 |

### Measured

- **Linux system audio, Ubuntu 24.04.3 with PipeWire 1.0.5, VirtualBox, `.deb` from this release.** With
  a 440 Hz tone the Default source went from 0.0000 to 0.20–0.21 (RMS of the panel's frames); after
  the default output was switched to another sink it followed (0 → 0.20), and after switching back
  and removing that sink it returned (0 → 0.21). The default input was a silent source during the
  test, so the tone could only come from the output's monitor. The VM's emulated sound card stalled
  PipeWire, so the test ran on null sinks with the card profile off.
- **What that test found** (#1315): the audio module's PulseAudio backend lists each output once and
  records its monitor through it. The device rules only knew monitors as inputs named "monitor", so
  a working capture still raised "No monitor source was found". Fixed and re-measured with the
  release package.
- **macOS, CI's macOS runner (macOS 26, arm64).** `scripts/mac-check.js` builds the helper, plays
  tones from two small apps and checks the capture: the system mix, excluding one app, including
  one app, and the helper exiting with its target and its parent. In the app the Default source
  heard the tone (0 → 0.05–0.07).
- **macOS, a real Mac (M2 Pro, macOS 27.2.1, from source).** The same script passed the helper
  build, the permission, the app list, the system mix with a 440 Hz tone, excluding and including
  one app, and the helper exiting with its target and its parent; the app heard the tone
  (0 → 0.05). It also showed the stream stopping ("application connection interrupted", -3805)
  every time something read the app list, so the app's sound came in short bursts. Measured on
  the CI runner: any ScreenCaptureKit request for shareable content stops every open stream. The
  app list no longer asks ScreenCaptureKit, the helper restarts an interrupted stream in place
  (#1319), and mac-check has a row for it. That passed every row on the CI runner (macOS 26), but a
  later run on the physical Mac (macOS 27.2.1) heard no system audio at all: ScreenCaptureKit
  opened the stream and delivered no sound. The helper now falls back to a Core Audio process tap
  when no sound arrives (#1320); the runners (macOS 26 and 27) pass every row, including a forced
  switch to the tap. On the physical Mac the tap took over and every mac-check row passed: the
  system mix, excluding and including one app, the app list and the self-test.
- **Tests:** 5206 unit tests and the self-test pass; the Windows packages pass the
  packaged self-test.

### Not run against real devices yet

- **macOS:** the BlackHole fallback. The mac-check run on the real Mac was from source; a 4.0.1
  `.dmg` from CI was then installed there and ran. `curl -fsSL https://raw.githubusercontent.com/CaYatur/SoundVisualizer/main/scripts/mac-check.sh | bash`
  runs the checks and writes a report to the Desktop.
- **Linux with a physical sound card under PipeWire:** how a real microphone appears in the audio
  module's list next to the outputs was not measured.
- **The Android app on more phones.** It was tried on one physical phone (Redmi Note 9 Pro,
  Android 12). The signed release APK was also installed and opened on Android 16 and Android 14
  emulators; on Android 14 the emulator's WebView 113 is too old and the app asks for a WebView
  update, as designed.

## v4.0.2 — New visuals, a shared beat clock, safer output and more on the phone · shipped

Everything merged after v4.0.1 (11 December 2026). [CHANGELOG.md](CHANGELOG.md) lists each change for users; this
section keeps how it was built, what was measured and what is still unproven.

### What it adds

| Area | What | Pull requests |
|---|---|---|
| Visuals | 34 visualizer modes and 14 backgrounds: 111 and 65 in total | #1361, #1362, #1367, #1369 |
| Visuals | 3D models and materials, scene blend, layer warp, text on curves, image sequences | #1370, #1371 |
| MilkDrop | MilkDrop 3 blend patterns, wave modes 8 to 17, `get_fft`, sprites, shader translation | #1343 to #1358 (#1342) |
| Tempo | One beat clock; MIDI clock and Ableton Link with the place in the bar; DJ network (experimental) | #1390, #1394, #1397 |
| Output | Flash Safety on every live output | #1391 |
| Output | Virtual camera and audio cable on Windows | #1359, #1384 to #1387 |
| Output | A source, a scene and limits per display; rotation and bezel gaps | #1371, #1376, #1377, #1396 |
| Live | Club mode, setlist, trigger actions, a fuller phone remote, editable shortcuts | #1356, #1370, #1371, #1373, #1395 |
| Scenes | Groups, chosen export and import, scene packs, Find Tempo | #1360, #1372, #1388, #1389 |
| Studio | Sliders from uniforms, snippets, watched files, a vertex stage | #1368, #1371 |
| Android | Android TV, TV output, live recording, MIDI, screensaver and wallpaper, Share, touch | #1383, #1404 to #1413 |
| Windows | The app opens where the install folder kept its sandboxed processes out; startup launcher | #1336, #1337, #1339 to #1341 (#1335) |
| Reliability | Nothing is lost when a write fails; the show runs while the panel is minimised | #1375, #1377, #1393, #1398, #1401 to #1403 |
| Performance | Less CPU per frame, timeline scenes prepared ahead, a faster Blur | #1380, #1382, #1407, #1415 |

### How it works

- **Virtual camera (Windows).** The hidden window that feeds Spout also feeds a webcam named
  "CaYaDev SoundVisualizer". Frames are scaled and converted to NV12 on the GPU, written to shared
  memory, and read there by a DirectShow source in the receiving app (64-bit and 32-bit).
  - It is registered in the user's own registry hive, so it needs no administrator permission and
    also works from the portable build. Turning it off or uninstalling removes the registration.
  - Checked with a Chromium receiver and an FFmpeg receiver: every offered landscape and portrait
    size, 30 and 60 fps, and closing and reopening the app while a receiver stayed connected. Also
    works in Discord, which has to be restarted once if it was open before the camera was turned on.
  - macOS, Linux and the web version do not show it. Apps that list only the newer Windows camera
    type are not expected to see it; that would need the Windows 11 virtual camera API.
- **Send to an audio cable (Windows).** The visualizer's audio is played into an installed virtual audio
  cable by a hidden window of its own. The app ships no driver: an own cable would need a kernel driver
  signed by Microsoft.
  - The output opens only after the chosen device is confirmed and is muted when the device goes away, so
    captured system audio never reaches the speakers by mistake. Loops through the cable are detected
    from the driver name shared by its two ends.
  - Checked with live system audio on a normal output at zero volume, and through a real virtual device:
    a 1 kHz tone sent to Voicemod's output arrived at its microphone end (−150 dB before, −32 dB while
    sending), and it was then confirmed in everyday use. Other brands of cable are not tested yet.
- **Scene export and import.** Choose which scenes to export, in one file or one file each; import
  several files at once and pick from what they hold.
- **3D geometry: models, materials, copies.** OBJ import stored in the scene (#333); matte, metal, glass,
  toon and emissive materials with an aimed light (#330) and generated reflections (#331); distance fog
  and depth of field (#332); up to 64 copies, each on its own spectrum band (#329). The old look stays
  the default. The last row and column of a surface now deform with the rest, which removes the flat
  disc seen on a deformed torus.
- **Layers that read other layers.** Warp from Layer bends the picture by another layer's brightness (#350),
  and a Studio shader can take any layer as `sv_media`: an input, a web page, a visualizer (#875). The
  camera or video a shader reads now also reaches video export, where it stayed empty before.
- **Browser sources of their own.** An overlay address can be pinned to one saved scene or to named layers
  (#430), so one running app feeds several different OBS sources. Blackout still covers all of them.
- **Camera motion as a modulation source.** Amount, position and nine zones, measured from a 32×24 grey
  copy only while a route uses them (#423).
- **DMX light profiles.** RGBW, amber, UV, dimmer and strobe layouts, or a typed channel order, for Art-Net
  and sACN (#439).
- **Session history.** The closing state of the last 12 sessions is kept on the computer and can be brought back;
  the state you leave is added to the list first (#452).
- **Vertex stage in Studio.** `//@vertex` draws the picture on a mesh with depth; Silk Sheet is the built-in
  example (#402).
- **Text along a formula curve.** Any of the 30 plane curves, with size and drift (#415).
- **Phone remote layout.** Macros, the clip deck, the setlist and tap tempo on the Live page, with an order
  and visibility each phone keeps (#443). Clip deck commands over OSC, MQTT, Companion and the phone link
  work again.
- **Scene packs.** Scenes exported together with the videos, logos, presets, fonts and textures they use, and
  opened on another computer without touching its settings (#449).
- **Find the tempo of a song.** An audio clip's whole file is analysed, and the timeline grid is fitted to its
  beats and bar starts (#373).
- **Setlist.** Ordered cues with names and notes on the Live page, stepped by a key, a MIDI pedal, OSC or the
  phone link (#371).
- **Clip deck pictures.** Slots show what they hold (#370), the current picture can be saved into a slot
  (#375), and timeline action clips can fire the deck (#502).
- **Clips on the beat.** A video section can be fitted to 1–32 beats (#374), and a numbered PNG or JPEG
  sequence becomes a library video with its transparency (#418).
- **Performance measurement.** CPU and GPU time of every layer and effect with a frame budget graph
  (#454, #455), and a resolution and frame rate limit for each display (#429).
- **Leak check in the self-test.** All 172 modes that cycle and all 47 effects are drawn twice; the number of
  live GPU objects and the heap must not grow (#460).
- **Actions from the music.** A kick, snare, hi-hat or onset can run an action (#268), two counters and hit
  sharpness join the modulation sources (#282), and one slider blends two saved scenes (#448).
- **Eleven generative modes: 111 visualizer modes.** Fluid Paint (#295), Game of Life (#289), Growing Tree
  (#291), Crystal Growth (#292), Triangle Mesh (#294), Audio Landscape (#306), 3D Waterfall (#309), Piano
  Roll (#311), Neon Tube Grid (#312), Ferrofluid (#315) and Word Burst (#316). They use
  seeded generators and the frame's own time step, so an export repeats. The fluid borrows the shared WebGL2 context.
- **Studio tools and mapping.** Sliders from declared uniforms, snippets and watched shader files (#406,
  #407, #408); named venue layouts (#384) and mapping in video export (#386).
- **100 visualizer modes, 65 backgrounds.** Twelve more modes: Black Hole, Plasma Ball, Flame, Fractal
  Orb, Liquid Tubes, Color Peaks, Half Ring, Dot Ring, Sine Bundle, Speaker, Cassette and Screen Frame.
  Ten more backgrounds: Fjord, Polar Night, Misty Forest, Fractal Hall, Fluted Glass, Disco Ball,
  Sunburst, Floating Shapes, Speed Lines and Studio Backdrop. A shader that links but fails on the
  driver's first draw now falls back to the 2D drawing instead of showing the previous scene.
- **Seven plain modes.** Horizontal Bars, Edge Bars, 10-Band Equalizer, Voice
  Recorder, Stereo Wave, Line Spectrum and LED Ring.
- **Eight lit GPU scenes; 55 backgrounds.** 3D Bar Ring, Gemstone, Chrome Drops
  and Light Silk; Sea of Clouds, Open Sea, Iridescent and Rainy Window. They share one WebGL2 context
  per page and a pixel limit, so a 4K output costs the same as 1080p, and fall back to a 2D drawing
  without WebGL2.
- **Beat clock.** One clock keeps tempo, beat and bar for modulation, Auto VJ, OSC output and the preview; the
  sources feed it and never drive those parts directly. MIDI clock needs the start message while the app
  listens, otherwise only the tempo is known. Link was written from its public behaviour on the network
  ([docs/link-protocol-notes.md](docs/link-protocol-notes.md)), without its source code.
- **Flash Safety.** The composed picture is read back small, in zones, and general and red flashes are counted by the
  WCAG 2.3.1 definition. Only the zone that exceeds the limit is dimmed.
- **Windows start (#1335).** Electron 44 stops with a fatal error when the install folder carries an access entry for
  another app package but none for "all application packages". Reproduced with a real install, a portable
  copy and plain Electron; adding the missing entry fixed all three, and the person who reported it
  confirmed the beta.

### Measured

- **Blur at 1080p on a Radeon 610M:** 35 → 62 fps. It draws the same picture in two passes, 22 samples a pixel
  instead of 121. Tilt-Shift: 43 → 47 fps.
- **Android on a Redmi Note 9 Pro (Android 12):** the audio tests, tones, live recording, screensaver, wallpaper and MIDI
  (with a software device) were run on the phone. That found the wrong tone frequencies at 48 kHz and a phone that does not report its
  temperature; both are fixed (#1410, #1412).
- **Tests:** 5734 unit tests pass, and live and export still match in all 26 parity cases.

### Not run against real devices yet

- **Android TV** and the TV or projector output: emulator and simulated displays only. **MIDI on the phone:** a software device, no real controller.
- **macOS and Linux:** the packages are built and their audio engine loads on CI; 4.0.2 was not opened on a real machine.
- **A DJ network, a Link session with hardware, and a real video wall.**

## After v4.0.0 — Music video studio · planned

The aim is a single path from one song to a finished video,
built mostly by joining pieces that already exist (the timeline and its automation lanes, the
keyframe editor, the broadcast layout editor and the export pipeline) rather than writing a separate
editing engine. It is planned in phases, each its own reviewed set of changes:

- **Phase 0, groundwork:** a versioned settings schema with upgrade and downgrade tests (the project
  view enlarges the settings model), measured memory and time for hour-long renders, and an
  integrated-GPU frame budget for the new 3D and particle work.
- **Phase 1, video creators:** a video project view (the song's waveform with layer in and out
  points and per-layer curves from the existing keyframe editor), a four-step video wizard (song,
  style, artwork and titles, aspect ratio, then export), mix videos from a track list or cue file
  with a Now Playing card and transition at each change and the chapter list written automatically.
- **Phase 2, understanding the music:** song section detection (intro, verse, chorus, bridge, drop)
  from a self-similarity matrix and the energy curve, our own code with no network; sections become
  modulation sources and timeline markers; an automatic edit that changes scene on section changes
  and is deterministic in export; a frequency zone picker dragged on the spectrum, with trigger,
  envelope, hold and release.
- **Phase 3, lyrics and speech:** kinetic lyric styles (word by word, bounce, typewriter, line
  scroll, grow on stress, 3D turn), podcast and audiogram templates, and optional speech alignment.
- **Phase 4, 3D and particles:** glTF/GLB models in our own renderer, a particle emitter editor
  (emitter shape, gravity, drag, attractors, turbulence, life and colour curves) with particles
  from a logo, text or image, extruded 3D text, and 2.5D parallax from cover art.
- **Phase 5, setup and reach:** camera interaction (motion amount, optical flow), LTC and MTC
  timecode, a patch view of the modulation matrix, a browser demo with no installation, and optional
  stem separation.

Added to the plan on 27 October, after looking at where the result still falls short of
professional video tools. Each item notes why it did not go into 3.1.6:

- **Export that knows the song (Phase 2).** An export has the whole audio file before the first
  frame. The whole-file analysis that 3.1.6 writes to JSON, CSV and MIDI (#857) becomes a set of
  modulation sources for the render: the beat grid exact to the frame, downbeats, chords and key,
  and later the song sections. A scene can then build up before a known drop instead of reacting
  after it, and the live drum detector's extra snare hits no longer reach the picture. Not in 3.1.6:
  live output cannot see ahead, so live and export would stop matching. The plan is to give live
  file playback the same pre-analysed sources, so both read the same values.
- **Motion blur and anti-aliasing in export (Phase 1).** Several sub-frames per output frame,
  averaged, for real motion blur, and an optional supersampled render. Not in 3.1.6: extra
  sub-frames advance MilkDrop's feedback state and would change how presets look, and MilkDrop's
  output depends on the render width. Each renderer needs its own rule (sub-frames only for
  stateless layers, or feedback stepped once per output frame), checked with the parity harness.
- **10-bit delivery and HDR.** 10-bit H.265 shipped in 3.1.6 (#858); ProRes 422 HQ and 4444 were
  already 10-bit and every format is tagged BT.709. Real HDR (PQ or HLG) needs a floating-point
  render path from the canvas to the encoder; marking 8-bit SDR pictures as HDR would be wrong, so
  HDR waits for that path and is not in the current plan.
- **Project files, autosave and recovery (Phase 0).** The video project view needs "save project"
  and "open project", periodic autosave, and recovery of unsaved work after a crash. Output windows
  already recover; work in progress does not. It belongs with the versioned settings schema.
- **Sharing scenes and a gallery (Phase 5).** A scene as one file or one link that carries the data
  itself (no server), and a gallery inside the app to browse them. A gallery that downloads from the
  internet falls under the same rule as optional models: only when the user starts it, and only
  from this project's own release files.
- **More interface languages (after the interface redesign).** Spanish, Portuguese and German first,
  for the music video audience. The translation system already handles Turkish and English; each
  language needs a review by a native speaker and the same parity tests as English, so it starts
  once the interface review has settled the labels.

Two policies were decided with the plan. Optional models (stem separation, speech recognition,
depth) are downloaded only when the user starts the download, and only from this project's own
GitHub Release; nothing is contacted otherwise. Image generation by diffusion models stays out of
scope.

---

## Later — NDI output

The same picture across a network: one machine runs the visualizer, another
running Resolume or a mixing console receives it over IP. This is the standard
in professional live and stage setups.

NDI inverts the difficulty of Spout and Syphon. It is **technically easier** —
the send side takes a CPU buffer, so the shared-texture path is not needed and
the `image` bitmap from the same `paint` event is enough. It is **legally
harder**: the application EULA has to cover the NDI SDK terms, a link to
`ndi.video` is required in the application, on the website and in the
documentation, and the NDI tools may not be redistributed. Placing an
EULA-bound binary inside an MIT-licensed project is the actual obstacle, which
is why it ships as a separate optional package. `grandiose` provides the
bindings.

First planned as v3.1.8, then as v3.1.7 once 3.1.6 took in the broadcast layout editor and
redundancy. It now follows the music video studio work and still waits for the owner's decision on
the NDI licence and SDK download.

---

## Not done, and why

These are deliberate omissions, not oversights.

### NDI
Free to use in commercial products, and no fee is involved — but the licence
is the whole difficulty. The application EULA must cover the NDI SDK terms, a
`ndi.video` link is required in the application, on the website and in the
documentation, and the NDI tools may not be redistributed. An EULA-bound
binary inside an MIT-licensed project is a packaging problem rather than an
engineering one, so NDI will ship as a separate optional package after the music video studio (first planned as v3.1.8).

Spout (BSD 2-Clause) and Syphon (Simplified BSD) carry none of this, which is
why they go first in v3.1.1.

**What exists instead:** the **browser source** for OBS does the same job with
no plugin install and real transparency, and `src/main/stream-server.js`
already abstracts the output.

### WebGPU
The Studio engine is built on WebGL2. WebGPU (WGSL) is more modern, but today
the entire Shadertoy and ISF ecosystem is GLSL. Compatibility was chosen
deliberately.

### Ableton Link
Done in v4.0.2, as an independent implementation: listen to a session or join it, with the place in
the bar (`docs/link-protocol-notes.md`). **Still not built:** start/stop sync, because its message could
not be observed.

### DJ network tempo
Experimental and listen-only, since v4.0.2 (`docs/dj-network-notes.md`). **Still not built:** knowing for
certain which player leads, because that needs a device that announces itself on the DJ network. Not tried
with real equipment.

### A central preset store
Deliberate: the application contacts no server, asks for no account and sends
no telemetry. Sharing happens through files (`.svpreset`, `.svpack`).

### "AI" scene generation
The Scene Generator is **not** a neural network and is not presented as one.
It reduces text to four axes with a weighted keyword dictionary and builds the
scene with a deterministic generator seeded from those axes. It runs entirely
offline.
