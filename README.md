<div align="center">

<img src="assets/icon.svg" alt="CaYaDev SoundVisualizer logo" width="120" height="120" />

# CaYaDev SoundVisualizer

### Free, open-source music visualizer and VJ software for every screen you own

Turn whatever your computer is playing — Spotify, YouTube, a DAW, a DJ set, a game — into
audio-reactive visuals on one display or ten. A real **MilkDrop** engine with **60 presets of our
own**, **111 visualizer modes**, layers and **47 GPU effects**, an **OBS overlay**, **Spout / Syphon**
in and out, **projection mapping**, **RGB lighting**, a **timeline and clip deck** for live shows,
**video export in 12 formats**, a **broadcast layout editor**, a **hot-standby** second machine, and
**AI control over MCP**.

**Windows** · **macOS** · **Linux** · **Android** · **[Web](https://app.cayadev.com/soundvisualizer/)** — no account, no telemetry, MIT licensed.
New in v4.0.2: **111 visualizer modes**, a virtual camera, Flash Safety, scene groups and Android TV — [what is new](#new-in-v402).

[![Latest release](https://img.shields.io/github/v/release/CaYatur/SoundVisualizer?label=release&color=e11d2a)](https://github.com/CaYatur/SoundVisualizer/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/CaYatur/SoundVisualizer/total?label=downloads)](https://github.com/CaYatur/SoundVisualizer/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-e11d2a.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-111997.svg)](#download)
[![Tests](https://img.shields.io/badge/tests-5734%20passing-2ea043.svg)](#tests)
[![Electron](https://img.shields.io/badge/Electron-44-47848F.svg)](https://www.electronjs.org/)

<a href="https://cayadev.com/product/cayadev-soundvisualizer/download/windows"><img src="https://img.shields.io/badge/Download-Windows-0a84ff?style=for-the-badge" alt="Download for Windows" /></a>
<a href="https://github.com/CaYatur/SoundVisualizer/releases/latest"><img src="https://img.shields.io/badge/Download-macOS-1f1f1f?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS" /></a>
<a href="https://github.com/CaYatur/SoundVisualizer/releases/latest"><img src="https://img.shields.io/badge/Download-Linux-f0b400?style=for-the-badge&logo=linux&logoColor=black" alt="Download for Linux" /></a>
<a href="https://cayadev.com/product/cayadev-soundvisualizer/download/android"><img src="https://img.shields.io/badge/Download-Android-3ddc84?style=for-the-badge&logo=android&logoColor=black" alt="Download for Android" /></a>
<a href="https://app.cayadev.com/soundvisualizer/"><img src="https://img.shields.io/badge/Try_it-in_your_browser-7c3aed?style=for-the-badge" alt="Try it in your browser" /></a>

**[How to install](#install)** ·
**[Run from source](#run-from-source)** ·
**[Features](#features-in-detail)** ·
**[FAQ](#faq)** ·
**[Türkçe](README.tr.md)**

<img src="docs/screenshots/hero.webp" alt="CaYaDev SoundVisualizer showreel: rainbow centre bars around a logo on a cyan and violet gradient, two of the newest CaYaDev MilkDrop presets (Hologram Globe and Stained Glass), the multi-pass Ink Flow shader under Liquid Spectrum, Corona over a night sky, a 3D Lorenz attractor, synthwave and a broadcast title card, all reacting to music" width="800" />

</div>

---

<div align="center">

### The Scene page

<img src="docs/screenshots/showcase-scene.webp" alt="The Scene page with a demo scene: the layer list on the left (Track Info, Spectrum, MilkDrop, Night Sky), the live preview in the middle with the Hologram Globe MilkDrop preset, rainbow spectrum bars and a Now Playing card, the MilkDrop layer's settings on the right and MilkDrop preset thumbnails below" width="900" />

Layers on the left, the live preview in the middle, the selected layer's settings on the right,<br />
and presets, images, backgrounds, templates and saved scenes one click away below.
[→ The control panel](#the-control-panel)

<sub>The v4 interface.</sub>

</div>

---

## At a glance

<div align="center">

| **111** visualizer modes | **65** backgrounds | **46** GPU effects | **18** scene transitions |
|:---:|:---:|:---:|:---:|
| **83** ready-made scenes | **98** formulas + **13** 3D solids | **44** built-in GLSL shaders | **58** colour palettes |
| **10,347** MilkDrop presets tested | **108** MCP tools for AI agents | **17** layer blend modes | **2** languages (EN / TR) |
| **12** video export formats | **60** CaYaDev MilkDrop presets | **7** interface themes | **0.4–0.5 s** hot-standby takeover after a crash |

</div>

---

## Use cases

Each of these is a workflow the app covers on its own. The one add-on is the Companion module for
Stream Deck, which installs into Companion.

<table>
<tr>
<td width="50%" valign="top"><b>Live VJ sets and club nights</b><br />Scenes on the F keys, a T-bar to mix by hand, a beat-quantised clip deck, Auto VJ on the bar, momentary flash and strobe, and controller maps with LED feedback. <a href="#show-control-timeline-clip-deck-auto-vj-midi-and-osc">&rarr;&nbsp;Show control</a></td>
<td width="50%" valign="top"><b>Stream overlays</b><br />A transparent OBS browser source with no plugin, a Now Playing card with album art, synced lyrics, a web page layer for alerts and chat, and visuals that follow one application instead of the game. <a href="#outputs-screens-obs-spout-and-syphon">&rarr;&nbsp;Outputs</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Music videos for your releases</b><br />Frame-exact export from the audio file in 12 formats up to 4K, music video layouts with your logo and the track title, title and end cards, YouTube chapters and a thumbnail. <a href="#recording-and-video-export">&rarr;&nbsp;Export</a></td>
<td width="50%" valign="top"><b>Spotify Canvas, Reels and Shorts</b><br />One-click vertical profiles and seamless loops whose last frame flows into the first, even with feedback and MilkDrop. A batch queue renders one scene across many songs. <a href="#recording-and-video-export">&rarr;&nbsp;Export</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Lyric and karaoke screens</b><br />LRC and SRT with word timing, a karaoke fill that follows each word, held syllables, a timing editor, and a lyrics library that follows the playing track on Windows. <a href="#text-lyrics-and-now-playing">&rarr;&nbsp;Lyrics</a></td>
<td width="50%" valign="top"><b>Concerts, theatre and timecode shows</b><br />A timeline with automation lanes, cue markers with GO, MIDI Time Code chase, Art-Net input from a lighting desk, OSC, and a pre-show check before the doors open. <a href="#show-control-timeline-clip-deck-auto-vj-midi-and-osc">&rarr;&nbsp;Show control</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Projection mapping and LED walls</b><br />Corner pin, mesh warp and soft-edge blending across several projectors, and aspect correction for LED panels whose pixels are not square. <a href="#stage-projection-mapping-and-aspect-correction">&rarr;&nbsp;Stage</a></td>
<td width="50%" valign="top"><b>LED strips and matrices</b><br />WLED over DDP with discovery, WLED Audio Sync, sACN and Art-Net, a matrix mode with serpentine wiring, and colours sampled from the MilkDrop picture. <a href="#rgb-lighting-dynamic-lighting-openrgb-and-art-net">&rarr;&nbsp;Lighting</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Desk and room RGB</b><br />Keyboards, mice, fans and strips through Windows Dynamic Lighting and OpenRGB, with the same colour modes on every device. <a href="#rgb-lighting-dynamic-lighting-openrgb-and-art-net">&rarr;&nbsp;Lighting</a></td>
<td width="50%" valign="top"><b>Smart home and button decks</b><br />MQTT with Home Assistant discovery, a Bitfocus Companion module for Stream Deck, an OpenAPI HTTP API and a phone remote. <a href="#mqtt--home-assistant">&rarr;&nbsp;MQTT</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Events that must not go dark</b><br />A second machine as a hot standby that takes over in about half a second, one machine driving the lights, an audio bridge, and a full backup that moves the whole show. <a href="#show-safety-pre-show-check-redundancy-and-the-audio-bridge">&rarr;&nbsp;Show safety</a></td>
<td width="50%" valign="top"><b>Lounges, shops and waiting rooms</b><br />Calm backgrounds made to sit behind text and a logo, an idle screensaver after silence, low-power mode on battery, and a display that does not go to sleep. <a href="#reliability-power-and-updates">&rarr;&nbsp;Reliability</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>A MilkDrop player on every desktop</b><br />.milk and .milk2 presets, library import with thumbnails, favourites and ratings, a live editor, and 60 presets of our own, on Windows, macOS and Linux. <a href="#milkdrop">&rarr;&nbsp;MilkDrop</a></td>
<td width="50%" valign="top"><b>Green screen and video mixing</b><br />A webcam, video files, a screen or window, and other applications over Spout or Syphon as layers, with a colour key, spill suppression and beat-locked video loops. <a href="#logo-images-and-the-media-layer">&rarr;&nbsp;Media layer</a></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Shader sketching</b><br />GLSL with a live preview, multi-pass buffers, and Shadertoy and ISF import. What you write becomes a layer you can use in a show. <a href="#studio--write-your-own-shader">&rarr;&nbsp;Studio</a></td>
<td width="50%" valign="top"><b>Shows built by an AI agent</b><br />An MCP server with 108 tools lets Claude, Codex, Cursor and other agents read the show, build scenes and run the outputs, behind permission levels. <a href="#mcp--control-from-an-ai-agent">&rarr;&nbsp;MCP</a></td>
</tr>
</table>

---

## Gallery

<div align="center">

| | |
|:---:|:---:|
| ![MilkDrop preset Aurora](docs/screenshots/scene-milkdrop.png) | ![Hyper Tunnel](docs/screenshots/scene-tunnel.png) |
| ![Lorenz attractor in 3D](docs/screenshots/scene-lorenz.png) | ![Plasma](docs/screenshots/scene-plasma.png) |
| ![Synthwave](docs/screenshots/scene-synthwave.png) | ![Klein bottle](docs/screenshots/scene-klein.png) |
| ![Music video layout: Label Card](docs/screenshots/scene-broadcast-label.png) | ![Now Playing with album art](docs/screenshots/scene-nowplaying.png) |

| Hyper Tunnel | 3D attractor |
|:---:|:---:|
| ![Tunnel](docs/screenshots/demo-tunnel.gif) | ![Geometry](docs/screenshots/demo-geometry.gif) |
| **Drum & Bass** | **MilkDrop feedback** |
| ![Drum and bass template](docs/screenshots/demo-dnb.gif) | ![MilkDrop](docs/screenshots/demo-milkdrop.gif) |

</div>

### Classic looks

The spectrum bars, waves and rings the application started with — still one click away, on
fluid gradient backgrounds that move with the music.

<div align="center">

| Layered scene | Frequency bars | Circular |
|:---:|:---:|:---:|
| ![Rainbow centre bars around a logo on a cyan and violet gradient](docs/screenshots/demo-visualizer.gif) | ![Rainbow frequency bars on a soft gradient](docs/screenshots/demo-bars.gif) | ![Circular spectrum with a logo](docs/screenshots/demo-circular.gif) |
| **Mirrored bars** | **Wave** | **Sunset wave** |
| ![Mirrored bars on an ocean gradient](docs/screenshots/demo-mirror.gif) | ![Rainbow waveform on a night gradient](docs/screenshots/demo-wave.gif) | ![Warm mirrored waveform on a sunset gradient](docs/screenshots/demo-sunset.gif) |

</div>

> Every scene image and clip on this page is rendered by the application itself with
> `npm start -- --shots`, driven by a synthetic 120 BPM signal. With real audio the visuals follow
> the music instead.

---

## Inside the app

<div align="center">

<img src="docs/screenshots/panel-live.png" alt="Live page: eight example scenes on F1–F8, MilkDrop Flow live, Aurora cued, and the T-bar halfway through the mix" height="330" />
<img src="docs/screenshots/panel-remote.png" alt="Phone remote: the Live page on a phone, with blackout, scenes and tempo" height="330" />

**Live** — scenes on the F keys, Next and Live monitors and a T-bar · **Phone remote** — the same show over Wi-Fi

| **Timeline** — scenes, palettes and automation on the bar | **Clip deck** — beat-quantised launching |
|:---:|:---:|
| [![Timeline editor with scene, broadcast and palette tracks, an automation lane and markers](docs/screenshots/panel-timeline.png)](#show-control-timeline-clip-deck-auto-vj-midi-and-osc) | [![Clip deck with named rows and columns on the Live page](docs/screenshots/panel-clipdeck.png)](#show-control-timeline-clip-deck-auto-vj-midi-and-osc) |
| **Studio** — write your own GLSL shader | **MilkDrop editor** — change a preset while it runs |
| [![Studio: shader code, parameters and a live preview](docs/screenshots/panel-studio.png)](#studio--write-your-own-shader) | [![MilkDrop preset editor with per-frame equations and the live preview](docs/screenshots/panel-mdedit.png)](#milkdrop) |
| **Layout Editor** — place the broadcast frame by hand | **Recording and export** — 12 formats, one-click profiles |
| [![Layout Editor: the preview framed as 16:9 with safe areas and the element list](docs/screenshots/panel-layout.png)](#broadcast-layout-editor) | [![Recording and export with YouTube, Shorts and Spotify Canvas profiles](docs/screenshots/panel-record.png)](#recording-and-video-export) |

</div>

---

## On your phone (Android)

**CaYaDev SoundVisualizer for Android is a free, open-source music visualizer app for Android phones and
tablets.** It turns the music playing on your device — from Spotify, YouTube Music or any other
app, the built-in player or the microphone — into audio-reactive visuals in real time. It runs the
same visual engine as the desktop app (MilkDrop presets, shaders, layers and effects), makes
music videos on the phone, floats over other apps, and doubles as a Wi-Fi remote for CaYaDev SoundVisualizer on your computer.

**Free** · **Open source (MIT)** · **No ads** · **No account** · **No analytics** · **No watermark** ·
**Android 10 and later, phones and tablets**

<div align="center">

<img src="docs/screenshots/android-demo.webp" alt="CaYaDev SoundVisualizer on an Android phone: picking Club templates from the Library while the visuals keep reacting to the music" width="230" />
<img src="docs/screenshots/android-scene.webp" alt="The Mandala Drop template reacting to music on an Android phone, with the audio source, BPM, Auto VJ and the bottom tabs" width="230" />
<img src="docs/screenshots/android-floating.webp" alt="The floating window: the visualizer stays on top of the Android home screen while you use other apps" width="230" />

**Pick a look in one tap** · **Visuals that follow the beat** · **A floating window over any app**

<img src="docs/screenshots/android-library.webp" alt="Library on Android: Club, Ambient, Streaming and Music Video templates such as Strobe Wall, Hyper Tunnel, Laser Grid and Mandala Drop, plus MilkDrop, Shader and Scenes tabs" width="180" />
<img src="docs/screenshots/android-layers.webp" alt="Layers on Android: a visualizer layer over a background layer, with visibility toggles and drag to reorder" width="180" />
<img src="docs/screenshots/android-audio.webp" alt="Audio on Android: level meter and four sources (in-app player, system audio, output mix, microphone), Now Playing and tempo" width="180" />

**Library** · **Layers** · **Audio sources**

<img src="docs/screenshots/android-tablet-scene.webp" alt="CaYaDev SoundVisualizer on an Android tablet in landscape: the Hyper Tunnel template full width with a side navigation rail" width="720" />

<img src="docs/screenshots/android-tablet-library.webp" alt="The Library on an Android tablet: templates open in a side panel while the visuals keep playing" width="355" />
<img src="docs/screenshots/android-tablet-layers.webp" alt="Layers on an Android tablet: a visualizer over a Retro Grid background, edited in a side panel" width="355" />

**On a tablet** the visuals use the whole screen and the editors open in a side panel.

</div>

### Why install it

- **It works with the music you already play.** No need to move your songs into another player:
  system audio capture hears Spotify, YouTube Music, a game or a video, and the visuals react
  instantly.
- **It looks good in one tap.** Ready-made templates for club, ambient, streaming and music-video
  looks, plus Auto VJ that changes scenes with the music, so you get a show without learning
  anything.
- **It goes as deep as you want.** The same layers, MilkDrop presets, GLSL shaders and GPU effects
  as the desktop app; scenes made on the computer look the same on the phone.
- **It makes videos, not just visuals.** Export a song as an MP4 for Reels, Shorts, TikTok or
  YouTube, portrait or landscape, encoded on the phone.
- **It stays out of your way.** Full screen, picture-in-picture, or a floating window you can
  resize, make see-through and let touches pass through, while you use other apps.
- **It runs smoothly on an ordinary phone.** Measured on a mid-range Redmi Note 9 Pro (Adreno 618,
  Android 12): **60 fps with no dropped frames**, and memory stays flat over a long session.
- **It is honest software.** Free and open source under the MIT licence, with no ads, no account,
  no analytics and no in-app purchases.

### Everything it can do

**Audio**
- Four sources: **system audio** (what other apps play, Android 10+; Android asks for consent each
  session), **output mix** (for apps that block capture), **microphone** and an **in-app player**
  for the cleanest sound from your own files.
- **Open files with Share** (v4.0.2): send a song, pictures, videos, MilkDrop presets or lyrics from
  another app. The song plays, the rest goes to the library.
- One audio analysis for every layer, the same as on the desktop: bands, beats and automatic
  **BPM**, with **tap tempo**.

**Visuals, layers and effects**
- Stack **layers**: visualizers (bars with count, style, height, spacing and mirroring, and many
  more modes), **backgrounds**, **MilkDrop** presets, **Studio shader** presets, **camera**,
  **video**, **logo** and **text** layers.
- **GPU effects** on every layer, blend modes, opacity, position, size, rotation, glow and a key
  color (chroma key).
- **Text along a path** (arc, circle, wave), **reverse video playback** and **frame delay** for
  live camera sources.
- Add your own **.milk** MilkDrop presets, images, logos and videos to the **Library**. Import
  copies the file into the app. Delete one item, or long-press to select several and delete them
  together. Built-in presets, and presets that live on the computer, stay. Adding a logo, video or image layer offers the library or a new
  import. A timeline logo clip can use an image from that library, and logos that arrived in a
  computer backup show up here too.

**Scenes, templates and Auto VJ**
- **Templates** in four groups: Club, Ambient, Streaming and Music Video. Save your own scenes as
  templates.
- **Transitions** between scenes, **color themes** with a five-point palette, a blackout
  animation, and **Auto VJ** that picks the next scene with the music.

**Now Playing and lyrics**
- The **track name, cover and position** of the song playing in your music app, shown in the
  scene (notification access; the app only looks at the playing track). The same cover can travel
  to the computer over Phone link.
- **Synced lyrics**: found automatically from lyric providers when you turn it on, read from the
  song file when it has them, and cached on the phone. You can also keep your own lyric files in
  the library.

**Display**
- **Touch the scene** (v4.0.2): draw with one finger, zoom and rotate with two, double-tap to reset.
- **Android TV** (v4.0.2): the same app on Android TV 10 or later, used with the remote.
- **Scene on a TV or projector** (v4.0.2): connect a screen by cable or wirelessly; it shows only the
  scene and the controls stay on the phone.
- **Screensaver and live wallpaper** (v4.0.2): a scene you choose runs while the phone charges, or
  behind the home screen, and reacts to the music on the phone without the microphone.
- **Quick access** (v4.0.2) from the Quick Settings panel and with a long press on the app icon.
- **Full screen**, **picture-in-picture** and a **floating window** with visibility, touch
  pass-through, position lock, aspect lock and three sizes. Double-tap the window to go back to the
  app.
- **Tablet layout** with a side navigation rail and side-panel editors.
- Resolution limit (720p, 1080p or display), render scale, 30 or 60 fps, **low-power mode on
  battery** and keep-screen-on. When the phone gets hot, resolution and frame rate drop in steps and
  come back as it cools down (v4.0.2, can be turned off).

**Video export and timeline**
- Export **MP4 (H.264)** with your choice of resolution, frame rate, quality, length and
  orientation; encoded on the phone with the song as the audio track. While the included timeline
  has audio, the song picker stays locked; **Use another song** overrides it, and **Preview mix**
  plays the mix before export.
- **Live recording** (v4.0.2): one tap records the scene with the sound that is playing, saves the
  video to the gallery and offers to share it. The buttons are not in the video.
- A **timeline** with scene changes on the song clock, undo and redo, exported exactly as it plays.
- **Audio lanes** under the visual lanes, on the same clock. **Add audio** copies a file from the
  phone into the app; clips show a waveform, a tap selects, a drag moves and a drag on a selected
  edge trims. Each lane has mute and solo. The clip panel has gain, fades, mute, split at the
  playhead and delete; the lane panel has volume, pan, mute, solo and delete. Projects from the
  computer keep their audio paths. A file that is not on the phone is listed with **Relink**, which
  binds the picked file to every clip using that path, and export waits for it. With the computer
  as the target, the lanes are shown and edited on the computer.

**MIDI controllers** (v4.0.2)
- Connect one by USB or Bluetooth: knobs, faders and pads run settings, scenes, actions and momentary
  effects on the phone, or on the computer when that is the target.

**Remote for your computer (Phone link)**
- Pair with CaYaDev SoundVisualizer on Windows, macOS or Linux by **QR code** over Wi-Fi; every new
  phone is approved on the computer.
- **Live tab**: blackout, scenes, T-bar and Take, held momentary effects, clip deck, macros, Auto VJ
  and tap tempo, all acting on the computer's output.
- **Edit the computer's scenes** from the phone, see the computer's **real output**, send the
  **phone's audio**, track and cover to the computer, and manage outputs, audio devices, recording
  and lighting. Videos, logos, lyrics, presets and timeline audio can go across the link too.
- Local network only, encrypted (ECDH P-256, AES-256-GCM). See [Phone link](#phone-link-android).

**Everything else**
- **Backup and restore** of your scenes and settings, eight themes, English and Turkish,
  an update notice when a new version is out.

### Why you can trust it

| | |
|---|---|
| **Price** | Free. No ads, no in-app purchases, no subscription, no watermark on exports. |
| **Source code** | Open source under the MIT licence, in this repository. |
| **Account and tracking** | No account, no analytics, no tracking. |
| **Internet** | Used only to check GitHub for a new version (can be turned off), to look up lyrics if you turn that on, and to talk to your own computer on the local network. |
| **Microphone** | Needed for the microphone source and, on Android, for system audio capture. Sound is analysed live and never uploaded. It is saved only in a live recording that you start. |
| **Screen capture consent** | Android's way of allowing system audio capture. Only audio is used; the screen itself is not recorded. Live recording saves the scene the app draws. |
| **Display over other apps** | Only for the floating window. |
| **Notification access** | Only to read the playing track (name, cover, position). Your notifications are not read. |
| **Camera** | Only for a camera layer, if you add one, and to scan the pairing QR code. |
| **Nearby devices (Bluetooth)** | Only to connect a Bluetooth MIDI controller. |
| **Quality** | 5,734 automated tests on every change; tested on real phones and the Android emulator. |
| **Downloads** | APKs on GitHub Releases with their SHA-256 checksum. The app never installs anything by itself. |

### Status

The Android app is released with the desktop app and carries the same version number: from v4.0.1 the
APK is on the [Releases](https://github.com/CaYatur/SoundVisualizer/releases/latest) page next to the
desktop files, with its SHA-256 checksum. It needs Android 10 or later and an up-to-date Android System
WebView; the app tells you when a new version is out.

---

## New in v4

- **One model and a new panel.** Every scene, template and saved look is now a list of layers, and
  the panel is rebuilt around the picture: Scene, Live, Time, Studio and Output pages, an inspector
  that shows only what the selected layer reads, undo and redo for the whole scene, search that finds
  layer settings, a shortcut list on <kbd>?</kbd>, and panels you can resize. Settings from v3 are
  converted once on the first start, with a backup copy. [→ The control panel](#the-control-panel)
- **A Live page built like a vision mixer.** A scene grid with named scene groups and F-keys, Cued and Live
  monitors, and a **T-bar**: drag it to mix the next scene in by hand, stop halfway to hold a blend
  of two scenes for as long as you like, pull it back to undo the change without restarting
  anything. TAKE does the same on its own clock. The bar can also be a hardware fader over
  **OSC / Companion** (`show/tbar`). [→ Show control](#show-control-timeline-clip-deck-auto-vj-midi-and-osc)
- **A phone remote that looks like the app.** Five pages — Live, Scenes, Layers, Appearance and
  Audio — in the panel's own theme, over Wi-Fi with a token of its own. Blackout is one tap away on
  every page. The protocol is documented for anyone who wants to write their own controller.
  [→ Outputs](#outputs-screens-obs-spout-and-syphon)
- **Multi-pass Studio shaders.** Split a shader into buffers A–D and an image pass with
  `//@pass` markers; buffers keep their previous frame, hold values above 1, and survive a resolution
  change. Multi-buffer shader code can be pasted pass by pass, ISF files with `PASSES` import as
  real passes, and the built-in **Ink Flow** shows what a single pass cannot do.
  [→ Studio](#studio--write-your-own-shader)
- **Video that plays to the beat.** A video layer has speed (0.25–4×), in and out points, a
  **beat-locked loop** of 1–32 beats and a position slider that scrubs every output live. Exports
  stay frame-exact. [→ Media layer](#logo-images-and-the-media-layer)
- **Adaptive resolution.** When a heavy scene cannot keep up with the display, the drawing
  resolution steps down a little and comes back when there is headroom. Measured on an eight-layer
  scene at 2560×1600 on a 75 Hz display: **56.4 fps off, 72.4 fps on**. MilkDrop, trails and
  particles carry across a step instead of restarting. [→ Power and performance](#reliability-power-and-updates)
- **A panel that stays smooth while you work.** Dragging a setting, an opacity or clicking through
  layers no longer stalls the panel: on a seven-layer scene, slider drags went from 33.6 to 59.6 fps
  and opacity drags from 37 to 74 fps, measured against the previous build.
- **A rebuilt Layout Editor.** Undo that works, multi-select, align and distribute, lock and hide
  from the element list, Shift-constrained drags and a shortcut list on F1.
  [→ Layout editor](#broadcast-layout-editor)
- **More to start from.** 71 visualizer modes and 51 backgrounds (19 new), 60 CaYaDev MilkDrop
  presets (4 new), 44 built-in GLSL shaders, and every mode picker shows a real rendered preview.
- **Ready on first launch.** One button on the empty Live page sets up eight example scenes (F1–F8),
  so the scene grid, TAKE, the T-bar and Auto VJ work before you have saved anything.
- **MilkDrop layers that run on their own.** Each MilkDrop layer can keep its own preset and advance
  on its own clock, in seconds or bars, while the others keep theirs. Every screen, Spout/Syphon and
  the backup machine show the same choice per layer. [→ MilkDrop](#milkdrop)
- **A timeline for shows.** Several timelines in tabs, a **Use Timeline** switch whose clips never
  change your saved scenes, cue markers that hold until you press **GO**, and a chase of incoming
  **MIDI Time Code**. [→ Show control](#show-control-timeline-clip-deck-auto-vj-midi-and-osc)
- **Green screen and screen capture on the media layer.** A colour key with spill suppression and
  edge feather, and a screen or window of this computer as a source, at a refresh rate you choose and
  relayed to the OBS overlay. [→ Media layer](#logo-images-and-the-media-layer)
- **LED strips, matrices and lighting desks.** **sACN** and **WLED** (DDP with discovery, and WLED
  Audio Sync) next to Art-Net, a matrix mode with serpentine wiring, and **Art-Net input** so a
  lighting desk can drive the app. [→ Lighting](#rgb-lighting-dynamic-lighting-openrgb-and-art-net)
- **Hooks into the rest of the rig.** MQTT with Home Assistant discovery, an OpenAPI HTTP API, a
  Bitfocus Companion module, controller maps with LED feedback for the APC40 mkII, Launchpad,
  nanoKONTROL2 and Push 2, MIDI clock out, tempo from Ableton Link or a MIDI clock, and gamepads.
  [→ MQTT](#mqtt--home-assistant)
- **Grading and measuring.** Tonemap (ACES / AgX) and 3D LUT (`.cube`) effects, a LUFS meter
  (BS.1770) that is also a modulation source, two step sequencers, and Reaction-Diffusion among the
  11 new visualizer modes. [→ Effects](#layers-masks-and-effects)
- **Lyrics that keep time by the word.** A karaoke fill across each word, held syllables, timing
  tools in the editor, and an optional lookup that tries a file next to the song and its own tags
  before any provider you add. [→ Lyrics](#text-lyrics-and-now-playing)
- **A show you can move and recover.** A **full backup** (`.svbackup`) with the scenes and every file
  they use, a backup machine that receives every video and MilkDrop texture a show can use, rotating
  settings snapshots that repair a damaged file after a crash, the closing state of your last 12
  sessions to return to, and an idle screensaver.
- **Safer by default.** Another website cannot frame the remote page, the page cookie is HttpOnly,
  and the streaming server answers video ranges with the same rules as the app's own player.

Every change since v3.1.7, grouped by area and with its pull request, is in the
[ROADMAP's v4.0.0 section](ROADMAP.md#what-changed-since-v317) and in [CHANGELOG.md](CHANGELOG.md).

---

## New in v4.0.2

- **111 visualizer modes and 65 backgrounds**: 34 and 14 of them new, from plain meters (10-Band
  Equalizer, LED Ring) through lit 3D scenes (Gemstone, Chrome Drops, 3D Bar Ring) to generative
  pieces (Fluid Paint, Game of Life, Ferrofluid). [→ Visualizers](#visualizer-modes-and-backgrounds)
- **The picture as a webcam, the sound as a microphone** (Windows). A **virtual camera** for Discord
  and other apps that take a camera, and **Send to an Audio Cable** for a cable you have installed.
  [→ Outputs](#outputs-screens-obs-spout-and-syphon)
- **Flash Safety** measures the final picture of every live output and dims an area that flashes more
  than three times a second. It is on for new installs; an existing setup is not changed.
  [→ Control panel](#the-control-panel)
- **One beat clock.** MIDI clock, Ableton Link and tap tempo now give the place in the bar and not
  only the BPM. Link can listen or join the session; a listen-only **DJ network** source is experimental.
  [→ Show control](#show-control-timeline-clip-deck-auto-vj-midi-and-osc)
- **Scene groups, a setlist and scene packs.** Keep each event's scenes in its own group, step through
  cues with notes, and send scenes with every file they use in one `.svscenes` file.
- **MilkDrop 3 presets draw much closer to MilkDrop 3**: `.milk2` double presets with its blend
  patterns, wave modes 8 to 17, and the sprites embedded in presets. [→ MilkDrop](#milkdrop)
- **3D geometry** with OBJ models, materials, reflections and depth of field, and a layer that bends
  another. [→ 3D geometry](#3d-geometry-and-formulas)
- **The phone app** gets Android TV, live recording, a TV or projector output, a screensaver and live
  wallpaper, MIDI controllers, and touch on the scene. [→ Android](#on-your-phone-android)
- **Display rotation and video walls** (off until you turn them on) — turn an output by 90, 180 or
  270 degrees for a screen that hangs upright, and give the bezel gap of a video wall in millimetres
  so lines run from panel to panel without a break. One signal can feed the whole wall, or each
  display can take one panel; an alignment pattern helps on site. Not yet tried on a real wall.
- **Club mode** (off until you turn it on) — cuts every output to black 0.5 to 30 seconds after the
  music stops and brings it back with the first sound, even while Ableton Link or a MIDI clock keeps
  counting. It can also follow the breakdown, build-up and drop of the song: harsh effects go quiet
  in the breakdown and the picture brightens on the beat after the drop. Sections are found from the
  bass, so a track whose bass never stops has none.
  [→ Show safety](#show-safety-pre-show-check-redundancy-and-the-audio-bridge)
- **It starts where Windows blocked it.** On some computers the install folder did not let the app's
  sandboxed processes read it and no window opened; the installer, the portable build and the app now
  set that access.
- **Steadier and faster**: recordings and settings survive a failed write, timeline scenes start without
  a freeze, the show keeps running while the panel is minimised, and the Blur effect went from 35 to
  62 fps at 1080p on a small integrated GPU.

The whole list, with pull requests, is in [CHANGELOG.md](CHANGELOG.md).

---

## Why CaYaDev SoundVisualizer

- **No Stereo Mix, no virtual cable on Windows.** System audio is captured straight from your
  speakers or headphones (WASAPI loopback), alongside microphones and line inputs — or from **one
  application only**, so the visuals follow Spotify and ignore the game and the voice chat.
  Per-application capture works on Linux too. [→ Audio](#audio-capture-and-analysis)
- **Every screen, one engine.** Full-screen windows on every display you pick, a transparent
  **OBS browser source**, **Spout / Syphon** for Resolume, TouchDesigner and MadMapper, and a
  **phone remote** — all drawing the same picture. [→ Outputs](#outputs-screens-obs-spout-and-syphon)
- **MilkDrop that really runs your presets.** Per-frame and per-pixel equations, the warp mesh,
  HLSL shaders translated to GLSL, measured against **10,347 real presets** and frame by frame
  against a reference MilkDrop 2 renderer. Import whole libraries, browse them as thumbnails, edit presets live,
  or generate new ones. **60 CaYaDev presets** of our own are built in, free for any MilkDrop player
  under CC BY 4.0. [→ MilkDrop](#milkdrop)
- **A compositor, not a single effect.** Unlimited layers, 17 blend modes, masks, an A/B
  crossfader, 47 GPU effects per layer or on the whole frame, and a modulation matrix that routes
  LFOs, envelopes and live audio analysis to any setting. [→ Layers](#layers-masks-and-effects)
- **Bring other apps and the web in.** A **Spout / Syphon input** puts TouchDesigner, Resolume, OBS
  or a camera app on a layer over the GPU, and a **web page layer** adds alerts, chat, a scoreboard or
  a clock — sandboxed, and on every output. [→ Media layer](#logo-images-and-the-media-layer)
- **Built for live shows.** A **timeline** with automation lanes, a **clip deck** with beat-quantised
  launching, **Auto VJ** that changes scenes on the bar, tap tempo, **MIDI** and **OSC**.
  [→ Show control](#show-control-timeline-clip-deck-auto-vj-midi-and-osc)
- **Ready for the stage.** Projection mapping with corner pin, mesh warp and soft-edge blending
  for multi-projector rigs, plus **aspect correction** for LED walls whose pixels are not square.
  [→ Stage](#stage-projection-mapping-and-aspect-correction)
- **A show that keeps running.** A **Pre-show Check** before the doors open, and a second machine
  as a **hot standby** that draws the same picture and takes over 0.4–0.5 s after the primary
  crashes, with only one machine driving the lights. An **audio bridge** feeds both from one capture.
  [→ Show safety](#show-safety-pre-show-check-redundancy-and-the-audio-bridge)
- **Your lights follow the music.** **Windows Dynamic Lighting**, **OpenRGB** on every platform and
  **Art-Net / DMX**, all fed by one renderer — they can even take their colours from the MilkDrop
  picture. [→ Lighting](#rgb-lighting-dynamic-lighting-openrgb-and-art-net)
- **A video studio for your releases.** Frame-exact **offline export in 12 formats** — H.264 and
  H.265 (also 10-bit), ProRes 422 HQ, ProRes 4444 and VP9 with alpha, DNxHR, GIF, APNG, and PNG or
  OpenEXR frames — H.264, H.265 and VP9 about three times faster than before, in colours that match the screen. One-click
  profiles for YouTube, Reels / Shorts, Instagram, a **Spotify Canvas** loop and a Twitch overlay, a
  batch queue, **seamless loops**, **YouTube chapters** and a **thumbnail**, Title and End Cards, a
  **Now Playing** card with album art, and synced **lyrics** (LRC / SRT).
  [→ Export](#recording-and-video-export)
- **Lay out a broadcast frame by hand.** The **Layout Editor** shows the output at 16:9, 9:16 or
  1:1: drag the bars, the logo, text and the Now Playing card, with snapping, SMPTE / EBU safe areas
  and short-video guides. Reveal animations, logo swapping on the beat, broadcast text styles, and
  layouts saved as files. What you place is what the export renders, checked pixel by pixel.
  [→ Layout editor](#broadcast-layout-editor)
- **AI-ready.** A local **MCP server** with 108 tools lets Claude, Codex, Cursor and other agents
  read the show, build scenes and run the outputs — behind five permission levels, on `127.0.0.1`
  only. [→ MCP](#mcp--control-from-an-ai-agent)
- **Private and offline.** No account, no telemetry, no cloud. The only call the application
  makes on its own is GitHub's latest-release check, and you can switch it off.
  [→ Privacy](#privacy-and-security)

---

## Quick start

<a id="install"></a>

### Download

Get the latest build from **[Releases](https://github.com/CaYatur/SoundVisualizer/releases/latest)**.
The newest release is v4.0.2. Coming from v3.1.7 or older, download it by hand: the old updater cannot
start the installer. Settings convert once to the v4 format and the old file is kept as
`settings.v3-backup.json`.

| Platform | File | Notes |
|---|---|---|
| **Windows 10 / 11** | `…-windows-setup.exe` | Recommended. Registers the Dynamic Lighting identity so lights keep running in the background, and can update itself. |
| Windows, portable | `…-windows-portable.exe` | No installation. Dynamic Lighting works only while the app is focused. |
| **macOS** (Apple Silicon) | `…-macos-arm64.dmg` / `.zip` | Unsigned — see [macOS first launch](#macos-first-launch). System audio is captured natively (macOS 13+, Screen Recording permission); a virtual device such as BlackHole is only a fallback. **If the native capture stays silent (seen on one Mac with macOS 27.2.1, [#1283](https://github.com/CaYatur/SoundVisualizer/issues/1283)), the app switches to a Core Audio tap and asks once for System Audio Recording; that switch passed on the physical Mac.** |
| **Linux** (x64) | `…-linux-x86_64.AppImage` / `…-linux-amd64.deb` | Needs PulseAudio or PipeWire. The AppImage can update itself. |
| **Android** 10+ | `…-android.apk` | Phones and tablets, [see below](#on-your-phone-android). Install it from the file; the app tells you when a new version is out. |

**With winget (Windows 10 / 11).** This installs the same setup file:

```powershell
winget install --id CaYaDev.SoundVisualizer -e
```

`winget upgrade --id CaYaDev.SoundVisualizer -e` updates it later. Windows asks for administrator
permission once. A new version reaches winget a little after it appears on the Releases page.

Nothing else needs to be installed: the audio helper runs on the application's own binary.

### Try it in your browser

**[app.cayadev.com/soundvisualizer](https://app.cayadev.com/soundvisualizer/)** runs the same visual engine in the browser,
with nothing to install. Play an audio file, share a browser tab or use the microphone, add layers, try MilkDrop presets
and templates, import your own presets and media, and export a video. A browser cannot capture system
audio, open output windows on other screens or connect to your phone, so those stay in the desktop app.

### First run

On a brand-new install the app opens with a short, optional welcome: pick where the sound comes
from (computer audio, one application, a microphone or a sample) and the visualizer opens in one
click. It then asks whether you want to connect an Android phone: yes shows a QR code that
downloads the app, the install steps and links, and after the install pairs the phone in the same
window. A short tour of the main controls follows. **Skip** or **Esc** closes both for good;
**Settings → Application → First Run** replays the tour or brings the welcome back. Existing
installs that update see neither. The phone app has its own welcome and tour; it asks whether to
connect to a computer and opens **Settings → Connect to PC**.

1. Pick one or **several** displays from the **Displays** menu at the top, then one or more
   **audio sources** under **Audio**.
2. Click **Open Visualizer**. The visual opens full-screen on every selected display.
3. Change anything on the right — it applies immediately and saves itself.
4. Or start from a finished look: **Library → Preset** holds the 83 ready-made templates.
5. For streaming, turn on **Output → Streaming Output (OBS / Web)** and paste the address into an OBS
   **Browser Source**.
6. Press **ESC** on any visualization window to close them all.

New here? The **[user guide](docs/GUIDE.md)** walks from install to a first show, one short step at a
time. When you want more: the **[modulation cookbook](docs/MODULATION-COOKBOOK.md)** has routes you
can copy, and the **[shader authoring guide](docs/SHADER-GUIDE.md)** covers writing your own visuals
in Studio.

### Run from source

You need **[Node.js](https://nodejs.org/) 20 or newer** (CI tests 20 and 22) and Git.

```bash
git clone https://github.com/CaYatur/SoundVisualizer.git
cd SoundVisualizer
npm install
npm start
```

`npm install` rebuilds the native `audify` audio module for Electron automatically (`postinstall`).
If the audio helper reports `INVALID_HELPER_OUTPUT`, run `npm run rebuild:audio`, then
`npm run check:runtime`. Behind a corporate proxy that breaks certificates, set
`NODE_OPTIONS=--use-system-ca` before `npm install`. Developer mode with DevTools: `npm run dev`.

---

## Who it is for

| You are… | What you get |
|---|---|
| **A streamer** | A transparent overlay for OBS as a browser source, a Now Playing card with album art, lyrics, a web page layer for alerts and chat, a phone remote and a Stream Deck module (Bitfocus Companion) to change scenes mid-stream. Runs on one PC while OBS runs on another. |
| **A VJ or live performer** | A T-bar on the Live page, a timeline, a clip deck with beat-quantised launching, Auto VJ on the bar, MIDI controller maps with LED feedback, OSC, blackout, Spout/Syphon in and out with Resolume or TouchDesigner, and full-screen output on every projector. |
| **A music producer or label** | Frame-exact video export from your track in 12 formats, one-click profiles for YouTube, Shorts and Spotify Canvas, restrained music-video layouts with your logo and the track title, a layout editor to place them, Title and End Cards, YouTube chapters and a thumbnail, and a recorder for the live output. |
| **A venue, event or installation** | Projection mapping, edge blending, aspect correction for LED walls, cue markers with GO and MIDI Time Code, Art-Net input from the lighting desk, a pre-show check, a second machine as a hot standby, a full backup of the show, accidental-close protection, crash recovery, and a display that never goes to sleep mid-show. |
| **An RGB or ambient lighting fan** | Windows Dynamic Lighting, OpenRGB, WLED, sACN and Art-Net/DMX driven by the music, MQTT for Home Assistant, and a screen-saver-style template group for background visuals. |
| **A MilkDrop fan** | A MilkDrop engine that loads `.milk` and `.milk2`, imports whole libraries, shows thumbnails, keeps favourites, ratings and tags, lets you edit or generate presets, and comes with 60 CaYaDev presets of our own. |
| **A developer or AI tinkerer** | A GLSL editor with multi-pass buffers and Shadertoy and ISF import, an MCP server with 108 tools, an OpenAPI HTTP API, a documented remote protocol and config, and 4,500+ tests that check answers rather than lines. |

---

## Features in detail

The sections above are the short version. Everything below is the full list, by category.

- [Audio capture and analysis](#audio-capture-and-analysis)
- [Visualizer modes and backgrounds](#visualizer-modes-and-backgrounds)
- [MilkDrop](#milkdrop)
- [Layers, masks and effects](#layers-masks-and-effects)
- [Modulation](#modulation)
- [3D geometry and formulas](#3d-geometry-and-formulas)
- [Studio — write your own shader](#studio--write-your-own-shader)
- [Scenes, templates, transitions and colour](#scenes-templates-transitions-and-colour)
- [Text, lyrics and Now Playing](#text-lyrics-and-now-playing)
- [Logo, images and the media layer](#logo-images-and-the-media-layer)
- [Broadcast layout editor](#broadcast-layout-editor)
- [Show control: timeline, clip deck, Auto VJ, MIDI and OSC](#show-control-timeline-clip-deck-auto-vj-midi-and-osc)
- [Outputs: screens, OBS, Spout and Syphon](#outputs-screens-obs-spout-and-syphon)
- [Stage: projection mapping and aspect correction](#stage-projection-mapping-and-aspect-correction)
- [RGB lighting: Dynamic Lighting, OpenRGB and Art-Net](#rgb-lighting-dynamic-lighting-openrgb-and-art-net)
- [Recording and video export](#recording-and-video-export)
- [MCP — control from an AI agent](#mcp--control-from-an-ai-agent)
- [The control panel](#the-control-panel)
- [Reliability, power and updates](#reliability-power-and-updates)
- [Show safety: pre-show check, redundancy and the audio bridge](#show-safety-pre-show-check-redundancy-and-the-audio-bridge)
- [Privacy and security](#privacy-and-security)

---

### Audio capture and analysis

<div align="center">

| Live meters | Chroma wheel |
|:---:|:---:|
| ![Deep analysis panel](docs/screenshots/panel-analysis.png) | ![Chroma wheel](docs/screenshots/scene-chroma.png) |

</div>

**Sources**

- **System output** — speaker or headphone loopback. No "Stereo Mix" needed.
- **Microphones and line inputs**, captured the same way.
- **Single applications** (Windows) — WASAPI process loopback. Capture only the chosen apps, or
  everything *except* one. Targets are stored by executable name, so a restarted app reattaches by
  itself, and an app that is not running yet is picked up when it starts. Needs Windows build
  20348 or newer. On Linux it uses PulseAudio's per-stream monitors (`pactl`
  and `parec` from pulseaudio-utils). On macOS 13+ it uses ScreenCaptureKit and needs the Screen
  Recording permission; on a real Mac (M2 Pro, macOS 27.2) excluding one app
  left its tone out of the mix while the other app's tone was heard.
  Each application in the picker shows a live level meter, so you can see which
  one is making sound before you choose it.
- **Several sources at once**, mixed before analysis — "Spotify + microphone" is one selection.
- **Timeline audio is analysed inside the app.** Audio clips on the timeline feed the visuals
  straight from the app's audio graph, with or without a capture source, and are mixed with the
  selected source instead of replacing it. The audible output is unchanged, so streaming and
  recording software still capture it. The app avoids hearing itself twice: on Windows (build
  20348+) the default system output is captured *without this app* (process loopback, exclude
  mode) while the show has timeline audio; on macOS and Linux, when the system output (virtual
  device or monitor source) already carries the app's sound, the internal feed is not added on top.
  Settings → Audio Sources → *Exclude the App's Own Audio from System Audio* turns the Windows
  exclusion off.
- **No source, no freeze.** When no source is selected or a stream stalls, the spectrum and
  waveform fall smoothly to silence (about half a second) instead of holding the last frame; beat
  and idle motion and MilkDrop keep running, and everything resumes on the next frame.
- **Both channels reach the visuals**. Each frame carries the left and right
  channels next to the mono mix, so stereo width, correlation and the Goniometer measure the real
  stereo image. Until v3.1.5 the capture helper averaged the two channels away: width sat at 0,
  correlation at 1, and the Goniometer drew a vertical line for every song.
- **Recovers by itself**. If the capture helper exits or its frames stop (sleep and
  resume, a device unplugged), capture is rebuilt with a growing back-off, and the panel says
  "reconnecting" instead of pretending to capture. A device that drops in and out is not retried in
  a tight loop.
- **Sensitivity, smoothing and bass emphasis**, a mains-hum guard for 50/60 Hz, and live meters for
  overall, bass, mid and treble.

**How capture works.** Capture runs in the **main process**, not in the browser window. A helper
reads the device — WASAPI loopback on Windows, CoreAudio on macOS, PulseAudio or PipeWire on Linux
— computes the FFT, and sends frames to every renderer.

- On **macOS**, system audio is captured with the operating system's own ScreenCaptureKit through
  the app's capture helper (macOS 13 or later): no virtual driver, and this app's own output is left
  out. It needs the Screen Recording permission (System Settings › Privacy & Security › Screen &
  System Audio Recording); the app asks only when you choose system or per-app audio, and
  **Fix Sound Problems** can request it or open the pane. A virtual device such as **BlackHole** is
  only a fallback, used when the native path is unavailable. Microphones work directly. Checked
  on a real Mac (M2 Pro, macOS 27.2): a test tone was heard in the system mix and in the app.
- On **Linux**, system audio is the PulseAudio or PipeWire **monitor** of your output device. It is
  an *input* device; the application marks it as loopback and prefers it by default.

**Spectrum metering.** Bars are measured, not guessed.

- **Frequency scale** — logarithmic, linear, mel or bark.
- **Amplitude scale** — linear or decibel, with a settable floor from −24 to −96 dB. dB is what
  makes quiet detail visible instead of flattened against the baseline.
- **Ballistics** — separate attack and release, so bars snap up and fall smoothly. Frame-rate
  independent.
- **Neighbour spread** (widens peaks without flattening them) and **profile smoothing** (a symmetric
  neighbour average).
- **Spectral tilt** in dB per octave, neutral at 1 kHz, so the top end is not permanently dead.
- Bands narrower than one FFT bin are interpolated at the band's centre frequency, so neighbouring
  bars read their own values instead of sharing one bin. 27 tests cover the engine, including one
  that asserts the bar profile has no step in it.

**Deep analysis.** Every measurement has a live meter and is available as a modulation source.

- **Musical key and chord** from a constant-Q chroma vector — a Goertzel filterbank rather than FFT
  bins, because at 2048 samples the bass register is not resolvable by bins — with
  Krumhansl-Schmuckler key profiles and chord templates.
- **Pitch tracking** with YIN.
- **Harmonic / percussive separation**, and per-band onset detectors for kick, snare and hat.
- **Spectral descriptors** — centroid, rolloff, flatness, crest.
- **Loudness, dynamics, true peak, stereo width, correlation and mid/side bands.**
- **A LUFS meter** (ITU-R BS.1770 / EBU R128): momentary, short-term and gated integrated loudness,
  with momentary loudness as a modulation source. It reads the app's preview frames, so it is a
  monitoring meter, not a certified one.
- Silence detection, auto-gain, and a rolling spectral history buffer.

**Tempo.** BPM is estimated from a period histogram (tested to ±0.5 BPM against 90, 120, 128, 140
and 174 BPM signals), with tap tempo and a BPM lock shared by Auto VJ, the clip deck and MilkDrop.

---

### Visualizer modes and backgrounds

<div align="center">

**All 111 visualizer modes**

![Every visualizer mode](docs/screenshots/modes-visualizer.jpg)

**All 65 backgrounds**

![Every background](docs/screenshots/modes-background.jpg)

</div>

These two sheets are generated from the mode catalogue itself, so a new mode appears in them the
next time the screenshots are rendered. Any visualizer can sit on any background, and with layers
you can stack as many of each as you like.

**Visualizer modes — 111**

- **Basic** — Bars · Center · Blocks (LED equaliser) · Dot Matrix · City Skyline (buildings with lit
  windows) · Capsule Wave (rounded bars opening from the centre, for speech and podcasts) · Stage
  Equalizer (bars on a perspective floor with their reflection) · Hex Spectrum (a honeycomb lit
  per band) · Color Peaks (overlapping bells) · Liquid Tubes
  (glowing liquid in glass) · Speaker (three moving cones) · Cassette (turning reels, a spectrum on the label) ·
  Horizontal Bars · Edge Bars (from the top and bottom edges, the middle stays free) ·
  10-Band Equalizer (31 Hz – 16 kHz, with labels) · Voice Recorder (scrolling level bars)
- **Waveform** — Wave (oscilloscope) · Ribbon (waveform history) · 3D Wave (history stacked in
  perspective) · Stereo Wave (left and right channel) · Line Spectrum · Lissajous (XY oscilloscope) · Strings (each string vibrates with its band) · Terrain
  (perspective wireframe landscape) · Ridgelines · DJ Waveform · Liquid Spectrum (a filled, smoothed curve with a
  reflection) · Dot Wave (a perspective sheet of dots carrying the spectrum history) · Light Silk (three
  sheets of fine light threads) · Sine Bundle (curves that taper off at both ends) · Screen Frame (a line around
  the edge that swells inward, the middle stays free)
- **Radial** — Circle · Radial Wave · LED Ring · Starburst · Arcs (one arc per band) · Pinwheel · Mandala (polar
  rose curve) · Kaleidoscope · Vortex · Helix · Tunnel · Orb · Radar Chart · Neon Rings (one ring per band) · Corona
  (mirrored petals around a clear core) · Spiral Spectrum · 3D Bar Ring (lit columns on a polished floor) ·
  Gemstone (a cut stone that refracts and splits light) · Chrome Drops (merging liquid metal) · Dot Ring · Half Ring ·
  Black Hole (bent light and a turning disk) · Plasma Ball · Fractal Orb
- **Particles and events** — Particle · Fireworks (bursts on the beat) · Lightning (branching bolts
  on bass) · Bubbles · Liquid Drop (metaballs) · Ripple Grid (rings spreading on the beat) ·
  Spectrogram · Confetti · Beat Pads · Bouncing Balls · Stereo Trails (each band launched from its
  place in the stereo image) · Star Warp (streaks from the centre that jump with the bass) · Orbitals
  (one orbit per band)
- **Generative systems** — Flow Field (particles steered by a noise field) · Flock (boids driven by
  the spectrum) · Voronoi · Truchet · Moiré · Wave Interference · Ropes (verlet physics kicked by
  onsets) · Galaxy · DNA Helix · Isometric City · Attractor Field (discrete maps from the formula
  library with two parameters bound to audio) · Pendulum Wave · Cardioid · Reaction-Diffusion
  (coral-like growth on a small grid, fed by the bass) · Fluid Paint (a GPU fluid the bands push and
  the beats splash) · Game of Life (four rule sets, beats sow new cells) · Growing Tree (an L-system) ·
  Crystal Growth (particles that stick to a cluster) · Triangle Mesh (Delaunay facets lit by the spectrum)
- **Music video** — Drawn Path (bars, spikes, dots or a wave along a ready shape or a path you draw)
  · Logo Orb (a ball whose edge bulges with a band, with your logo or the album art inside) · Light
  Strips · Neon Tunnel · Spike Crown · Lit Blobs · Flame (the spectrum raises the tongues) · Word Burst (your
  words fly out on the beat) · Neon Tube Grid · Audio Landscape (a flight over the last seconds of
  sound) · 3D Waterfall (a time and frequency surface) · Piano Roll · Ferrofluid (a magnetic liquid)
- **Text** — Text / Lyrics · Now Playing
- **Metering** — Oscilloscope (XY) · Goniometer (stereo phase scope) · Chroma Wheel (pitch classes in
  circle-of-fifths order, highlighting the detected chord root) · VU Meter · Level Meter (PPM)
- **Advanced engines** — 3D Geometry · MilkDrop · Feedback (the classic infinite-tunnel feedback
  look) · Studio (your own GLSL shader)

Bar count, minimum and maximum frequency, gap, placement (bottom, centre or full), mirror, line
width, amplitude, sensitivity and glow appear whenever they mean something for the selected mode.
Colour comes from the scene palette, a custom colour pair, or **rainbow**. Bars that
stand on a baseline above the bottom edge can cast a **floor reflection** that fades downward
(strength and length).

**Backgrounds — 65**

- **Fluid** — Fluid Gradient (an audio-reactive mesh gradient with flow, wander, orbit, swirl, warp,
  grain and audio hue shift) · Ink (liquid blobs that swirl as they flow) · Nebula (soft gas clouds)
  · Wave Layers (crests that swell with the audio) · Northern Lights (undulating curtains) · Lava
  Lamp · Underwater · Color Cloud (large, slow colour blobs: a calm ground for text) · Silk ·
  Iridescent (glossy folds whose colour shifts with the angle)
- **Geometric** — Retro Grid (a perspective grid to the horizon) · Honeycomb Grid (cells lit by a
  wave from the centre and by the spectrum) · Mosaic (a cell per frequency band) · Corridor (rings
  or polygons coming toward you) · Spiral · Pulse Rings (extra rings on bass hits) · Network
  (drifting linked nodes) · Low Poly · Halftone · Isometric Cubes · Paper Layers (cut paper with
  soft shadows) · Diagonal Stripes · Dot Pattern · Sunburst · Floating Shapes · Speed Lines · Fractal
  Hall (a flight through carved rooms) · Fluted Glass (color blurred behind ribbed glass)
- **Atmosphere** — Starfield · Snow / Embers · Light Particles (bokeh) · Digital Rain · City (a
  parallax skyline whose windows light up with the music) · Clouds · Stage Lights · Fireflies ·
  Storm · Neon Sunset (a sliced sun over water) · Sea of Clouds (volumetric, lit by a low sun) ·
  Open Sea · Rainy Window (drops that refract the city lights behind them) · Fjord (snowy mountains mirrored in water) ·
  Polar Night · Misty Forest · Disco Ball · Studio Backdrop (soft light for text and logos) · Dunes · Night Sky (a shooting star on a strong
  bass hit)
- **Generative grounds** — Liquid Metal · Plasma · Caustics · Ribbons · Contours · Wave Field ·
  Embers · Sand · Stained Glass · Circuit Board · Prism · Globe Mesh · Wire Tunnel · Hex Pulse ·
  Mirror Pattern
- **Other** — Solid Colour · Studio (a GLSL shader you wrote yourself)

**Transparent background.** Turn on **Background → Transparent Background** and the desktop shows
through the visualizer window: a solid colour is not painted, and a background effect's dark parts
turn transparent below a **Transparency Threshold**. Transparency survives the effect chain, so
bloom and blur glow over empty pixels without turning the window into a black rectangle.

---

### MilkDrop

<div align="center">

| Preset library with thumbnails | Live preset editor |
|:---:|:---:|
| ![MilkDrop panel](docs/screenshots/panel-milkdrop.png) | ![MilkDrop preset editor](docs/screenshots/panel-mdedit.png) |

</div>

A MilkDrop engine written for this application — it does not embed projectM or MilkDrop's code.
The preset language runs for real: a tokeniser, a parser and compilation to JavaScript closures;
`per_frame` and `per_pixel` equations drive a warp mesh with feedback; the HLSL warp and composite
shaders are translated to GLSL and run on the GPU.

- **Measured, not claimed.** Over a 10,347-preset corpus from the projectM original and
  cream-of-the-crop packs, every preset loads and runs, all 16,346 shader stages compile, and about
  98% produce a live image. Fidelity is checked frame by frame against a reference renderer built
  from BeatDrop's MilkDrop 2 sources ([`scripts/milkdrop-ref/`](scripts/milkdrop-ref/)). The compile
  and render-rate harnesses are also in `scripts/`, so the numbers can be reproduced.
- **A MilkDrop Fidelity switch** follows MilkDrop 2's own rules — its compiler, its audio chain, its
  mesh transform, its default values and its fixed-function pipeline. The details are in
  [MilkDrop engine notes](#milkdrop-engine-notes) at the end of this page.
- **60 CaYaDev MilkDrop presets of our own ship with the app**, so the engine shows what it does before you import anything. No
  third-party preset pack is bundled.
- **CaYaDev MilkDrop Presets: 60 shader presets of our own, built in.** Each one has warp and comp shaders, and
  each was checked against MilkDrop 2 itself, for 90 s of stability, at 60 and 144 Hz, and for 60 fps at 1080p on
  an entry-level integrated GPU. They are also free to use in any MilkDrop player under CC BY 4.0: get them from
  [`presets`](presets/README.md) (with a picture of each) or as the zip on each release. MilkDrop 2 originals are in
  [`presets/original/md2/cayadev`](presets/original/md2/cayadev), MilkDrop 3 originals in
  [`presets/original/md3/cayadev`](presets/original/md3/cayadev). The app embeds those originals.
  Older-compiler copies are in [`presets/compat/md/cayadev`](presets/compat/md/cayadev).
- **Import a whole library** — from a ZIP pack, a folder, or by searching this
  computer (Winamp, foobar2000 and projectM folders, Downloads, Desktop, Music, Documents). You see
  what will be added before anything is copied; duplicates are skipped; textures come along; folder
  names can become tags. A 9,795-preset folder imports in about six seconds.
- **`.milk` and `.milk2`** — MilkDrop 3's double presets load as a frozen blend of
  their two presets, and a *Preset Format* setting reads files with MilkDrop 2 or MilkDrop 3 rules
  (16 custom waves and shapes, `q1`–`q64`), or picks automatically.
- **Thumbnails** — a *Grid* layout shows each preset as a small picture, drawn once
  in the background and redrawn only when the preset or a texture it uses changes.
- **Favourites, tags, ratings and search by author** — `author:geiss` finds Geiss's
  presets, `#calm` finds a tag; random order is weighted by rating as MilkDrop weights it; Previous
  and Next walk a 64-step history of what was actually shown.
- **A live editor** — frame and pixel equations, waves, shapes, warp and composite
  shaders each have a tab; a change shows in the running picture a moment after you stop typing;
  errors point at the preset's own line. The original is never changed.
- **A preset generator and mash-ups** — write an original preset from four sliders
  (energy, warmth, density, motion) and a seed that brings the same preset back, or build one from
  parts of the presets you already have. Generated presets never flash.
- **Show control** — auto advance by seconds or **on the bar**, hard cuts on loud
  moments, *next preset on track change*, a lock, and MilkDrop actions on MIDI and OSC. Every screen
  shows the same preset with the same random seed.
- **User textures and sprites** — point at a MilkDrop `textures` folder, and launch
  `milk_img.ini` sprites with MilkDrop's own keys or from a controller.
- **Safe to watch** — flash limiting at WCAG 2.3.1's general-flash value, held per
  second so a 144 Hz screen is as safe as a 30 fps one, and the system's *reduce motion* setting
  is honoured.
- **Survives a GPU reset** — a lost WebGL context is rebuilt on the same canvas,
  and the running preset carries on with the same equation state and clock.

The **Feedback** engine is MilkDrop's family resemblance without presets: zoom, rotate, warp and
decay sliders, four wave styles, and bass-driven zoom and rotation for the classic infinite tunnel.

---

### Layers, masks and effects

<div align="center">

| Layers | Effect chain |
|:---:|:---:|
| ![Layers panel](docs/screenshots/panel-layers.png) | ![Effects panel](docs/screenshots/panel-effects.png) |

</div>

- **Unlimited layers**, each with its own source, blend mode, opacity, transform (scale, rotate,
  X/Y, flip) and audio response (band, opacity, scale, rotate). The layer at the top of the list is
  the topmost one in the output.
- **17 blend modes** — Normal, Add, Screen, Multiply, Overlay, Darken, Lighten, Colour Dodge, Colour
  Burn, Hard Light, Soft Light, Difference, Exclusion, Hue, Saturation, Colour, Luminosity.
- **Masks** — alpha from another layer, plus rectangle, ellipse, linear and radial gradients, with
  position, size, angle, feather and invert.
- **Groups** with a single fader, and an **A/B crossfader** on an equal-power curve.
- **Solo, mute and lock** — solo isolates a layer reversibly, mute hides one without losing its
  settings, lock prevents accidental edits.
- Copy, paste and duplicate layers across scenes. Every scene, template and saved look is a layer
  list; v3 settings are converted once on the first v4 start and kept as `settings.v3-backup.json`.
- **One broken layer no longer takes the frame with it**, and layers hidden under
  an opaque MilkDrop layer are not drawn at all.

**Post-processing — 47 GPU effects**, orderable, each with its own opacity, toggleable, and
available per layer as well as on the composite. An effect on a single layer keeps that layer's
transparency, so the layers below stay visible.

- **Composition** — Bloom · Vignette · Trails / Echo · Edge Highlight · Colour Grade
- **Blur and focus** — Gaussian Blur · Radial Blur · Directional Blur · Zoom Blur · Tilt-Shift ·
  Depth of Field (Bokeh) · Sharpen · Emboss
- **Halftone and pattern** — Dither (Bayer) · Halftone · ASCII Mosaic · Cross-Hatch (Pen) · Oil Paint
  (Kuwahara) · Pixelate · Posterize / Invert · Threshold · Solarize
- **Analogue and damage** — Film Grain · CRT / Scanlines · VHS / Analogue Tape · Glitch (Slice Shift)
  · Datamosh (Block Shift) · Bad Signal · Chromatic Aberration
- **Distortion** — Lens Distortion · Twirl · Polar Transform · Ripple Distortion · Slit-Scan ·
  Kaleidoscope · Mirror · Warp from Layer (another layer's brightness pushes or refracts the picture)
- **Colour and light** — Gradient Map · Levels & Curve · God Rays · Star Filter · Tonemap (ACES /
  AgX) · 3D LUT (.cube)
- **Live hits** — Flash · Strobe (also as momentary effects held from the Live page) · Audio Accent · Instant Black.
  Audio Accent reads the raw band and throws a short motion hit (zoom, spin, slide, color split) when that band jumps. Any darkening lasts only for the accent length and never past two seconds. Silence does not hold the picture black. Adapt follows the song's own loudness. The listened band, length and edge are on the effect. Instant Black is the black-only partner: the picture snaps black in the short hole between hits and opens on the next sample of sound. A long silence does not stay black. Sensitivity chooses how shallow a hole still qualifies.

Any parameter of any effect can be driven by the modulation matrix.

---

### Modulation

<div align="center">

![Modulation matrix](docs/screenshots/panel-modulation.png)

</div>

- **Any source to any setting** — routes go to any dotted configuration path, chosen from a live
  tree of the current settings.
- **Sources** — bass, mid, treble, level, onset envelope and onset trigger · eight spectrum bands ·
  four custom bands with your own Hz range and dB window ·
  LFOs · envelope followers · sample-and-hold · random · the beat clock · macro knobs · two **step
  sequencers** (4, 8 or 16 steps on a note division, with glide) · and every deep-analysis
  measurement (key, chord, pitch, loudness and LUFS, drum bands, how sharp a hit starts…) · two
  **counters** that step on every n-th hit, beat or bar · **camera motion**: how much moves in the
  camera, screen or video layer, where it moves, and nine zones. The picture is only compared with the
  previous frame in memory; nothing is stored or sent.
- **An outside tempo** — the beat clock can follow an Ableton Link session, a MIDI clock or a DJ network,
  tempo and beat position included, instead of the detected tempo.
- **Eight LFO shapes** — sine, triangle, saw up, saw down, square, pulse, random ramp and noise —
  with rate in Hz or in beat divisions (1/16 up to 8 bars) locked to the detected tempo, plus phase
  offset and pulse width.
- **Per-route shaping** — minimum, maximum, amount, set or add, a curve (linear, exponent, S-curve,
  quantise, invert), smoothing and slew limiting.
- **Eight macro knobs**, exposed to MIDI learn.
- Values are applied copy-on-write, so modulation never alters your saved settings, and LFO phase
  comes from the draw clock, so offline export is frame-exact.

---

### 3D geometry and formulas

<div align="center">

| | |
|:---:|:---:|
| ![Klein bottle](docs/screenshots/scene-klein.png) | ![Trefoil knot tube](docs/screenshots/scene-knot.png) |
| ![Lorenz attractor](docs/screenshots/scene-lorenz.png) | ![Chladni figure](docs/screenshots/scene-chladni.png) |

![3D geometry panel](docs/screenshots/panel-geometry.png)

</div>

- **Plane curves (30)** — rose curves, lemniscates, cardioids, epicycloids, hypocycloids, spirals,
  roulettes, Lissajous figures, butterfly and superformula curves among them.
- **Space curves (12)** — trefoil and torus knots, Viviani's curve, helices, conical spirals and
  similar.
- **Surfaces (29)** — torus, Klein bottle, Möbius strip, Boy's surface, Dini's surface, breather,
  superellipsoid, Gielis supershapes, Chladni figures, trefoil tube and more.
- **Strange attractors (27)** — Lorenz, Rössler, Chen, Halvorsen, Thomas, Aizawa, Chua, Dadras,
  Sprott, Clifford, de Jong, Hénon and others, continuous and discrete.
- **Solids (13)** — tetrahedron, cube, octahedron, dodecahedron, icosahedron, a geodesic sphere with
  subdivision control, four L-systems (tree, fern, dragon curve, 3D Hilbert curve) and three iterated
  function systems (Barnsley fern, Sierpinski tetrahedron, spiral).
- Render as wireframe, points or shaded, with resolution, deformation, spin, colour mode and audio
  binding on every parameter.
- **Your own model** — load a Wavefront OBJ file. It is stored inside the scene, simplified to 16,000
  triangles when it is larger, so outputs, OBS and exports draw it without the file.
- **Materials** — matte, metal, glass, toon and emissive, with a light you can aim, rim light and
  reflections of a sky made from the scene's own colours.
- **Copies** — up to 64 in a ring, grid, line, sphere or spiral, each growing with its own band of the
  spectrum. **Distance fog** and **depth of field** for the whole arrangement.
- **Own matrix maths** — no third-party 3D library. **Framing is measured, not declared**: the first
  iterations of an attractor are probed for their bounding box, and a test asserts every system
  lands inside the view volume.

---

### Studio — write your own shader

<div align="center">

| Studio | Built-in shaders |
|:---:|:---:|
| ![Studio](docs/screenshots/panel-studio.png) | ![Caustics](docs/screenshots/scene-caustics.png) |

</div>

- **A GLSL editor** with live preview, error line reporting and sliders you declare yourself.
- **Sliders from the code, ready snippets and your own editor** (v4.0.2). Write
  `uniform float uZoom; // 0..4 = 1.5 Zoom` and the slider appears; `vec3` gives a colour, `bool` a
  switch. **Insert Snippet** adds 21 small functions (noise, distance shapes, colour, easing) with
  the ones they need. **Watch File** recompiles whenever another editor saves the file.
- **Shadertoy and ISF import** through local converters. No service is contacted.
- Shaders receive `sv_resolution`, `sv_time`, `sv_level`, `sv_bass`, `sv_mid`, `sv_treble`,
  `sv_beat`, `sv_spec(x)`, `sv_waveAt(x)`, `sv_col(x)` for the scene palette, and `sv_media` for the
  camera or video layer, or for any other layer you pick under **Image Input**.
- **Multi-pass shaders.** Split the code with `//@pass A` … `//@pass D` (buffers, drawn in order,
  each keeping its previous frame) and `//@pass image`; `//@common` is shared. A pass reads the
  current frame of the buffers drawn before it (`sv_bufA`…`sv_bufD`) and `channels=` wires
  `iChannel0`–`3`, so multi-buffer code can be pasted pass by pass. Buffers are half-float where the
  GPU allows and survive a resolution change. ISF `PASSES` import as real passes.
- **Vertex stage.** A `//@vertex` section draws the picture on a mesh and lets the code move its points
  with the sound, with depth. **+ Vertex Stage** adds a pass-through version to start from.
- **44 built-in shaders**, all compiled on a real GPU by the self-test:
  - **Backgrounds (26)** — Cloud Layers · Curl Flow · Lava Lamp · Ink Bleed · Smoke Rings · Hex Flow
    · Warped Grid · Truchet Weave · Moiré Interference · Crystal Cave · Mandelbrot Zoom · Julia Set ·
    Burning Ship · Apollonian Gasket · Kaleidoscopic IFS · Menger Sponge · Mandelbulb · Light Tunnel
    · Star Warp · Aurora Curtain · Liquid Metal · Neon Rain · Reaction Pattern · Water Caustics ·
    Prism Glow · Ink Flow (two passes)
  - **Visualizers (12)** — Glowing Bars · Spectrum Ring · Wave Field · Beat Burst · Glowing
    Oscilloscope · Frequency Mesh · Note Ring · Particle Flow · Kaleidoscope Spectrum · Pulse Grid ·
    Liquid Bars · Silk Sheet (vertex stage)
  - **Six earlier presets** — Plasma Sea, Frequency Rings, Liquid Metal, Star Gate, Wave Curtain,
    Bass Sphere
- **MilkDrop Preset Generator and Editor** live here too — see [MilkDrop](#milkdrop).

---

### Scenes, templates, transitions and colour

<div align="center">

| Templates | Scene transitions |
|:---:|:---:|
| ![Templates](docs/screenshots/panel-templates.png) | ![Transitions](docs/screenshots/panel-transition.png) |

| | |
|:---:|:---:|
| ![Aurora](docs/screenshots/scene-aurora.png) | ![Drum and bass](docs/screenshots/scene-dnb.png) |
| ![Gala](docs/screenshots/scene-gala.png) | ![Stained glass](docs/screenshots/scene-stained.png) |

</div>

**Scenes** store the whole look — background, visualizer, layers, effects, logo, text, modulation,
MilkDrop and visual objects — under a name. Restore with one click, update from the current look,
export and import as JSON.

**83 templates in ten groups.** One click, and your audio device, display selection, streaming
and lighting settings are left alone — trying a template must not damage a working setup, and a
test asserts it.

- *Club (8)* — Strobe Wall, Hyper Tunnel, Laser Grid, Mandala Drop, Strobe Floor, Fireworks,
  MilkDrop Flow, Strange Attractor
- *Ambient (9)* — Aurora, Ink in Water, Topography, Underwater, Embers, Liquid Metal, Night Globe,
  Flow Field, Interference
- *Streaming (6)* — Corner Bars, Clean Wave, Ring Meter, Scope Overlay, Lower Third, Studio Meters
- *Music Video (13)* — Label Card, Artwork Card, Baseline Bars, Amber Room, Minimal White, Quiet
  Frame, Corner Meter, Centre Strip, Wave Card, Cover Ring, Stage Card, plus Title Card and End Card for the start and end of a video, whose elements arrive with reveal animations. The cover, title and artist
  come from one Now Playing layer, so the cover sits beside the text at the same gap in every
  aspect ratio; in the admin preview the card shows placeholder text until a track plays.
- *Music Backdrop (6)* — Aurora Backdrop, Flow Backdrop, Nebula Backdrop, MilkDrop Backdrop, Galaxy
  Backdrop, Soft Glow: a plain, dimmed visualizer behind the track card while music plays
- *Music (6)* — Chroma Wheel, Helix, Silk Ribbons, Strings, Spectrogram, Galaxy
- *Screensaver (6)* — Plasma, Stained Glass, Circuit, Wire Tunnel, Dunes, Prism
- *3D Geometry (8)* — Klein Bottle, Lorenz, Supershape, Trefoil Tube, Chladni, Rose Curve, Chua
  Circuit, Möbius
- *Genre (16)* — Techno, House, Drum & Bass, Hip-Hop, Lo-Fi, Synthwave, Rock, Metal, Jazz,
  Classical, Ambient, Pop, Trance, Dubstep, Chiptune, Experimental
- *Event (5)* — Minimal Line, Corporate, Gala, Festival, Projection Test

**Music video layouts.** Restrained layouts for release videos and official channels, deliberately
separate from the club material: bar placement as a fraction of the frame, a plain ground with no
grain, and the cover, title and artist as one card. The cover sits beside the text at the same gap
in every aspect ratio, and the bars share the card's margin. In the layout
editor, 9:16 and 1:1 also show hatched guides where short-video apps draw their interface (top
bar, side buttons, caption area; the profile grid's 3:4 crop for square posts), so text and logo
can be kept clear of them. The guides never reach the video.

<div align="center">

| | |
|:---:|:---:|
| ![Label Card](docs/screenshots/scene-broadcast-label.png) | ![Minimal White](docs/screenshots/scene-broadcast-minimal.png) |
| ![Baseline Bars](docs/screenshots/scene-broadcast-line.png) | ![Amber Room](docs/screenshots/scene-broadcast-amber.png) |
| ![Cover Ring](docs/screenshots/scene-broadcast-ring.png) | ![Stage Card](docs/screenshots/scene-broadcast-stage.png) |

</div>

**Scene Generator.** Builds a scene from a description. It is **not** a neural network and is not
presented as one: it reduces the text to four axes with a weighted keyword dictionary and seeds a
deterministic generator from them. It runs entirely offline.

**18 scene transitions** — Cut · Crossfade · Dissolve · Wipe · Radial · Clock · Barn · Blinds ·
Stripes · Checker · Iris · Luma (keyed on the outgoing frame's own luminance) · Zoom · Push · Slide ·
Flash · Glitch · Blur. Six easing curves, a duration in seconds or in beats, and a switch to turn
them off. They fire on a change of *scene*, never on a slider, so dragging a control never starts
one.

**Colour.** Five colour stops, **58 built-in palettes** in seven groups (Classics, Warm, Cool, Neon &
Cyber, Dark, Light, Monochrome Families) and your own saved palettes apply to every background, to
Studio and to the 3D engine. Every visualizer can follow the palette (*theme* colour mode).

**Dynamic colour theme (Windows).** The palette can follow the playing track: colours extracted
from the album cover, a harmony style (analogous, complementary, triadic, cyberpunk, synthwave,
aurora…), the mood of the title, or a cycle through presets — applied to the background, the
visualizer, or both.

---

### Text, lyrics and Now Playing

<div align="center">

| Now Playing | Text |
|:---:|:---:|
| ![Now Playing with album art](docs/screenshots/scene-nowplaying.png) | ![Audio-reactive text](docs/screenshots/scene-text.png) |

</div>

**Now Playing.** On Windows the application reads the system media session (SMTC), so the track
from Spotify, YouTube Music, a browser or most players appears on screen by itself: title, artist,
album, elapsed and remaining time, a progress bar and the album cover. It can stay on screen or
appear only when the track changes, with seven animations and *Modern* and *OG* styles. On macOS
and Linux the title, artist and cover are entered by hand. Now Playing also shows in the panel
preview and in exported videos.

**Timeline clips drive Now Playing and lyrics.** While a timeline audio clip plays, Now Playing and
the lyrics layer follow the topmost audible clip on every platform. Lyrics come from a sidecar
`.lrc`/`.srt` next to the file or from embedded tags, and from the lyrics lookup when *Automatic Lyrics Lookup* is
on. They run on the clip's own clock (timeline time minus the clip start, plus
its trim in-point), live and in exports. A manually loaded lyrics file is kept unless *Follow the
Playing Track* is on. When the timeline stops, both fall back to the system track.

**Text.** Audio-reactive typography with per-character response (scale, jitter, lift) · font,
weight, size, alignment, position, opacity, outline and shadow · animation presets · marquee and
ticker · karaoke highlighting · letters along an arc, a circle, a wave or any of the 30 plane curves of
the formula library.

**Lyrics.**

- **LRC and SRT import**, the format detected from the content, enhanced LRC word timings supported.
- **A timing editor** with a sync offset that writes back to LRC.
- **Play, pause and stop** for a loaded lyrics file while the screens are open; all screens and the
  OBS overlay share one clock, corrected to the machine running the app.
- **Lyrics library (Windows)** — keep many LRC or SRT files, each with an artist and
  a title. **Follow the Playing Track** finds the right file for the song from the system media
  session and moves with seek and pause. **Exact Match** or **Partial Match** for small spelling
  differences; timed lyrics from the player are used when the library has no match. Files open in a
  tall editor with colouring for timestamps, word times and tags; removing one asks first. Nothing
  is fetched from the network unless you add a lookup provider.
- **Karaoke by the word** — word end times (including A2 end tags) give a fill that runs across each
  word as it is sung, in the output and in exports. An optional stretch repeats a held vowel, so a
  long "love" reads "loooove".
- **Timing tools** in the editor (Windows, with the library): nudge the selected lines by ±0.1 s or
  ±1 s, and stamp the lyrics clock on a line (<kbd>Alt</kbd> + <kbd>Enter</kbd>) or a word
  (<kbd>Alt</kbd> + <kbd>.</kbd>).
- **Automatic lookup** (off by default, Windows) — for the playing track it tries a `.lrc` or `.srt`
  next to the audio file, then the file's own lyrics tags (ID3, Vorbis, MP4), then a local cache,
  then the providers you define with a URL template. The provider list starts empty, so nothing goes
  to the network until you add one, and a slow provider never holds up the show.

---

### Logo, images and the media layer

- **Logo** — an image placed anywhere in the frame, automatically sized, with size, opacity, glow,
  position and audio pulse; animated GIFs play. The logo can also show the **album cover of the
  playing track**. Applying a template keeps your logo and only changes its placement.
- **Logo and video libraries** — imported files are copied into the app's own
  folder and referenced by id, so the settings file stays small and a moved original does not break
  a scene.
- **Visual objects** — image sprites in front of or behind the visualizer, with count, size, drift,
  rotation and audio response.
- **Media layer** — a webcam, a video file, or a **screen or window** of this computer, in front of or behind the visualizer, with fit (cover,
  contain, stretch), mirror, kaleidoscope with 3–12 slices, hue shift, saturation, blend mode,
  opacity, and audio-driven zoom and opacity. The same frame is readable inside Studio shaders as
  `sv_media`. An **image sequence** (numbered PNG or JPEG files) is turned into a library video; PNG
  transparency is kept. A slow **Ken Burns** zoom and pan (strength and cycle length) and a
  short **beat pulse** follow the draw clock, so an export shows the same motion as the screen.
  A video file has **speed** (0.25–4×), **in and out points**, a **beat-locked loop** of 1–32 beats
  on the app's tempo (**Fit Speed to the Beat** plays the whole section in exactly that many beats), and a **position** slider that scrubs every output live; the export follows
  the same formula frame by frame. A **color key** makes a chosen color (a green screen) or the dark
  or bright side of the picture transparent, with threshold and softness, so the layer underneath
  shows through; **spill suppression** reduces the screen color left on hair and edges, and an
  **edge feather** of up to 12 px softens the cut inwards. Screen and window capture works on
  Windows and macOS (macOS asks for Screen Recording permission) and on Linux with an X11 display;
  a Wayland session without one says so instead. Its **refresh rate** can be 5, 15, 30 (the default)
  or 60 fps. Like a webcam, the screen reaches a connected OBS browser source as relayed frames
  (about 12 a second, 960 px on the long edge) and stays empty in a video export.
- **Spout / Syphon input layer** — the picture of another application on the same
  machine (TouchDesigner, Resolume, OBS, a camera app) as a layer, over the GPU with no CPU copy.
  Pick the sender from a list; the app's own output is left out, so it cannot feed back into
  itself. Fit, mirror, flip, keep or drop the sender's alpha, and hold the last frame when the
  sender stops. Place and size it on the card or by dragging in the Layout Editor. A sender that starts after the app, restarts, or comes back with a `_1` suffix
  after a crash is found again. Windows and macOS.
- **Web page layer** — any web page as a layer: alerts, chat, a scoreboard, a
  clock, a dashboard. Page size, frame rate, zoom, transparent background, custom CSS, automatic
  reload, and an **Interact** window for signing in or answering a cookie prompt. The page runs in
  its own sandboxed session with no access to the app, your files, the camera or the microphone;
  permissions, downloads, pop-ups and dialogs are refused, and addresses on this computer or the
  local network are reachable only when you typed that address. Both layers go to every output:
  screens, the panel preview, Spout/Syphon, and the OBS overlay.
- **Smooth on every output** — videos are decoded on the CPU by default, so they
  play at full frame rate in full-screen windows and in the Spout/Syphon feed. With hardware
  decoding, Chromium produced almost no frames there (0.3 per second, measured) and the clip froze
  at its loop point. HEVC/H.265 videos need **Settings → Application → Hardware Video Decoding**
  (applies after a restart); the panel says so when such a file will not open.

---

### Broadcast layout editor

![Layout Editor: the live preview framed as 16:9 with safe areas, the Now Playing card and the element list](docs/screenshots/panel-layout.png)

The grid button above the live preview opens the **Layout Editor**: the same preview, large, framed
as **16:9, 9:16 or 1:1**. It is not a second renderer, so what you place is what the screens, the
OBS overlay and video export draw.

- **Drag to place** the bars, the Now Playing card, text, the logo, and Spout / Syphon input and web
  page layers; the last three also resize from a corner handle or with <kbd>+</kbd> and <kbd>−</kbd>.
  Elements snap to the frame's edges and centre, to the safe areas and to each other; hold
  <kbd>Alt</kbd> to place freely. Arrow keys nudge (ten times further with <kbd>Shift</kbd>), and the
  numeric fields take exact values.
- **Safe areas** after SMPTE ST 2046-1 and EBU R 95: 93% action-safe and 90% title-safe. At 9:16 and
  1:1, hatched guides show where short-video apps draw their own interface; they never reach the
  video.
- **Reveal animations** — each element can arrive with a fade, a slide, a zoom or a wipe, with its
  own duration, delay and easing. *Stagger* gives the elements rising delays; *Play Reveal* plays
  them again live.
- **Logo swapping** — a logo layer cycles through images from the logo library every N seconds,
  every N bars, on a bass hit or at random intervals, with a crossfade or a cut. The order is the
  same live and in video export.
- **Broadcast text styles** — Clean, Lower Third, Label, Bold Screen and Thin, for text layers and
  the Now Playing card. A text layer can show fixed text or the playing track's title and artist.
- **Shape layer** — draw lower thirds, frames, badges, dividers and pointers inside the app.
  Rectangles (rounded corners), circles and ellipses, lines, arrows (filled or open heads, one or
  both ends), polygons and stars; solid, linear or radial gradient fills from the theme palette or
  your own colours; stroke width, dash pattern, cap and join; soft shadow, opacity and blend mode.
  One layer holds a list of shapes with names, visibility and ordering, plus ready-made designs
  (lower third, frame, badge, divider, pointer arrow) that arrive as groups. Select several shapes
  with Ctrl or Shift, align them to the safe area or to the selection, distribute three or more
  evenly, group and ungroup, duplicate, nudge with the arrow keys, and copy and paste them as JSON
  between layers, scenes or installations. In the Layout Editor a shape layer is one box: drag it
  to move every shape, pull its corner to scale them together. Each shape can carry up to three audio reactions (pulse, scale, opacity, rotation, wobble,
  shake, stretch, lift) driven by the modulation engine's shared sources: bass, mid, treble, level,
  eight spectrum bands, the beat detector and kick, snare and hi-hat triggers, with ready-made
  reactions one click away. Every numeric field of every shape (position, size, rotation, opacity,
  corner, stroke, shadow) is listed as a modulation target. Static shapes are not redrawn while nothing changes.
  Older versions skip the layer instead of failing.
- **Your own fonts** — import TTF, OTF, WOFF or WOFF2 files (or drop them on the font picker). The
  file is checked by its content, copied into the app's font library and detected again by hash if
  you add it twice. The picker lists recent fonts, imported fonts, the fonts installed on the
  computer (read once, then cached) and generic families, each name drawn in its own font, with
  search. Variable fonts expose their weight range. Imported fonts load in the preview, every
  output window, the video exporter (the first exported frame waits for them) and the OBS browser
  source, and travel in full backups and in the show package to a backup machine (only the families
  the show uses). A font that is missing on another computer falls back to a system font and the
  panel says so; the text never goes blank.
- **Layouts as files** — export a layout and import it on another installation. The file carries
  placement and style, never your logo, the track details you typed or lyrics.
- **Checked pixel by pixel** — `npm run parity` composites 23 cases through the live path and the
  export path and compares the two pictures; they match within 0.08 levels on average.

---

### Show control: timeline, clip deck, Auto VJ, MIDI and OSC

<div align="center">

| Timeline | Clip Deck |
|:---:|:---:|
| ![Timeline editor](docs/screenshots/panel-timeline.png) | ![Clip deck](docs/screenshots/panel-clipdeck.png) |

</div>

**Live page and T-bar.** A scene grid with named scene groups and F-keys, Cued and Live monitors, Auto VJ,
momentary effects and layer faders on one page. The Cued monitor shows the scene's last frame from the
output; a scene that has never been live shows its MilkDrop preset's picture or a rendered preview
of its top layer, without starting a second engine on the GPU. **TAKE** puts the cued scene live with its
transition; the **T-bar** next to it mixes the cued scene in by hand: the mix follows the bar,
releasing it halfway holds a blend of both scenes, the far end puts the scene live and pulling it
back to the start undoes the change without restarting anything. Every output, the OBS overlay and
the panel preview follow the bar, and `show/tbar` lets a hardware fader drive it over OSC or
Companion. On a fresh install the empty grid offers **Add example scenes**: eight scenes built from
the ready-made templates, without changing what is on screen.

**Timeline.** Lay scenes and setting changes out along time, aligned to the bar or to the second;
one playhead drives every screen together, and offline export plays the same show.

- Clip tracks for scenes, templates, palettes, video, images, shaders and actions; **automation
  lanes** for any setting, with curves; markers and a loop.
- **A full editor**: a toolbar with
  transport, clock (time and bar.beat), tempo, snap, loop, follow and zoom; track headers with
  colour, mute, solo and lock; split at the playhead, duplicate, copy and paste, nudge, 100-step
  undo; multi-select with box selection; a draggable loop brace and marker flags; per-clip
  transition handles; **tempo changes on the ruler**; adjustable lane height and a full-window mode;
  and keyboard shortcuts that only act while the editor has focus.
- **Several timelines** in tabs; one can be set passive without deleting it. **Use Timeline** puts
  the output on the timeline at the playhead: each clip composes its own layers for its own time and
  never changes your saved scenes, and switching it off leaves the output exactly as it was.
- **Cue markers with GO** — a marker set to hold stops playback there on every screen at the same
  moment; **GO** (or <kbd>Enter</kbd>) runs on to the next cue. Exports ignore holds.
- **MIDI Time Code chase** — the timeline follows incoming MTC at 24, 25, 29.97 drop-frame and
  30 fps, with an offset for a show that starts at 01:00:00:00.
- **Audio lanes** — **New Track → Audio Lane** adds a lane under the visual tracks with the same
  header column, lane height, ruler and playhead; selecting an audio clip or lane shows its settings
  in the **Selection** panel, and the **Now Playing** layer shows the title, artist and cover of the
  clip on the topmost audio lane (file tags, else the file name), live and in exports. **Add Audio** places MP3, WAV, FLAC, OGG, M4A/AAC or Opus files under the
  visual tracks with a waveform. Audio plays only from the control panel (never from output windows),
  locked to the playhead, on the default or a chosen output device. Tracks have gain, balance, mute,
  solo and a level meter; clips have trim, gain, fade in/out (linear, equal power, exponential) and
  mute. **Find Tempo** analyses the whole song and fits the timeline grid to its beats.
  <kbd>S</kbd> splits at the playhead, <kbd>J</kbd> joins two pieces of the same source,
  <kbd>Shift</kbd>+<kbd>Delete</kbd> closes the gap, <kbd>Alt</kbd>+click adds a volume point
  (right-click removes it), and **ducking** lowers a track while another one plays (amount,
  threshold, attack, release and hold; the resulting gain curve is drawn on the lane and **Bake to
  Automation** turns it into editable volume points). Two clips that overlap on one lane crossfade
  at equal power, the lane settings show the master loudness in LUFS (short-term and integrated,
  EBU R128), and <kbd>Z</kbd> zooms to the selection. Arm a lane with its **write automation**
  button and move its fader while the timeline plays: the movement is recorded into the volume
  automation (what you hear is what the fader shows), thinned to the fewest points within a
  quarter decibel, and the curve before and after the pass is kept. Editing never
  changes the source file and every edit is one undo step. Audio is stored in a separate
  `timeline.audioTracks` list, so older versions open the file with the visual timeline intact.
- **Video clip audio** — a timeline video clip can play its own sound (**Clip Audio** in the clip
  settings; off by default, so older timelines stay silent). The sound joins the timeline audio
  mix: it plays only from the control panel (output windows stay silent, however many there are),
  follows the clip trim and speed with the pitch preserved, has its own gain and fades, drives the
  visualizer, can be the ducking key that lowers music while the video speaks, and goes into the
  export. A video without an audio stream is reported in the clip settings and skipped in the mix.
- **Mini video editor** — timeline video clips have per-clip position, scale, rotation and flips
  (keyframable through automation tracks), fill / fit / stretch, a visible-area crop, an out point,
  loop on or off (the loop wraps to the in point), reverse playback and a freeze frame. Clips show a
  filmstrip of the source, generated in the background. Join merges two pieces of the same video
  back together, **Shift**+**Delete** deletes and closes the gap, and splitting a frozen or reversed
  clip keeps the right frames. The settings feed the media layer itself, so the preview, the output
  windows and the video export show the same picture. **Speed ramps**: an automation track on a
  clip's speed (0–4×, any key curve) changes the speed over time; the clip's position in the source
  is the integral of that curve, computed the same way for live playback and export, and a ramp down
  to 0 holds the frame. A ramped clip's own sound is left out of the mix (time-stretch cannot follow
  a ramp).
- **Video layer sound** — a video layer in a scene can play its sound too (**Video Sound** in the
  layer's source settings, off by default). The video keeps playing silently in every output window
  while the sound plays once, from the control panel, following the position of the video in the
  first output window (or the preview when no output is open). Measured drift stays around 10 ms,
  including the loop wrap; reverse playback mutes it, and the visualizer reacts to it.
- **Duck live input while video plays** — an option in the audio settings: while the timeline, a
  video clip or a video layer with sound plays, the selected live source (microphone, system sound,
  audio bridge) reaches the visualizer turned down by a set amount (default −18 dB), so the picture
  follows the video's soundtrack instead of the room. Attack, hold and recovery use the same
  meaning as timeline ducking. Only the analysis is affected, not what anyone hears; when the
  system sound already carries the app's own sound, no ducking is applied.
- **Export uses the timeline audio** — when **Include timeline** is on and the exported timeline has
  audible audio clips, the export panel locks the audio file picker and shows "Using timeline audio:
  N clips, length". The export mixes those clips into a temporary lossless WAV with the same mix
  description as playback (mute, solo, fades, volume points, ducking), so the beat analysis and the
  video's sound match what you heard. **Use another audio file** unlocks the picker and that file is
  used instead; turning it off goes back to the timeline audio. **Timeline to export** defaults
  to the active timeline, and the lock follows that choice, the Include switch and audio clip edits
  at once. **Length** reads "Length of the timeline audio" then. If the timeline is included but
  has no audio and no file is picked, no file is asked for: the video is silent and as long as the
  timeline. Without the timeline nothing changes. Queued jobs keep their own choice, a missing audio file stops the job with its name
  before rendering, and the temporary mix is deleted when the job ends, is cancelled or fails.
- **Timeline audio on the phone (Android)** — the phone's timeline has audio lanes under the visual
  lanes, on the same time axis: **Add audio** picks a file from the phone (copied into the app),
  clips show their waveform, a tap selects, a drag moves and a drag on a selected clip's edge trims.
  Each lane has mute (M) and solo (S); the clip panel has gain, fades, mute, split at playhead and
  delete, the lane panel volume, pan, mute, solo and delete. Audio plays with the timeline's
  playhead. Export follows the desktop rule: the song picker is locked while the included timeline
  has audio, **Use another song** overrides it, **Preview mix** plays the mix, and the export mixes
  the lanes on the phone. Projects from the computer keep their audio paths; a file that is not on
  the phone is listed with **Relink**, which binds the picked file to every clip using that path,
  and the export waits for it instead of failing. With the computer as the target, the lanes are
  shown but edited and played on the computer.

**Clip Deck.** Place scenes, templates, palettes and media on a grid and fire them on the beat.

- **Beat-quantised launching** with a global quantise setting, **follow actions** (next, random,
  go-to, loop, stop) and durations.
- **Launch modes** — trigger, toggle and **gate** (plays while held).
- **Several decks** with tabs, named rows and columns, colours, progress bars, a blinking countdown
  on queued cells, drag-and-drop to move or copy, and a **Performance View** for a second screen.
- **Keyboard play** — 1-9 or arrows pick the row, A-P fires a slot, Enter launches
  the row.
- **Media and action slots** — video, image and shader slots apply to a chosen layer;
  action slots run the same actions as MIDI and OSC mappings.
- Every filled slot shows **a picture of what it holds**: the scene, the preset, the mode, a video frame or
  the palette. **Save Current Picture** puts what is on screen into an empty slot as a scene.
- Timeline action clips can fire slots and rows, so a planned show can drive the deck.
- Fired slots can be **recorded to the timeline**, so an improvised set becomes an editable show.

**Setlist.** The Live page has an ordered list of cues with names and notes. A cue switches to a scene,
launches a clip row, drives the timeline or only shows its note. One button, a key, a MIDI pedal, OSC or
the phone link moves to the next cue; the list stops at the end instead of wrapping, and the position
survives a restart.

**Tempo and Auto VJ.** The track's tempo is detected and **Auto VJ** changes scenes, visualizer
modes or colours by itself, aligned to the bar. Pick exactly which scenes, modes or palettes cycle
(or leave it empty for all), give each visualizer layer its own mode, and read a status line that
says what changed, what comes next, and why nothing can happen when a source is empty.

**Trigger Actions** make a detected kick, snare, hi-hat or onset run an action: next mode, scene, palette,
MilkDrop preset, or a clip deck row. Each rule has its own count (every 1 to 64) and shortest gap.

**Between Two Scenes** blends the numbers and colours of two saved scenes with one slider, and saves
the result as a new scene.

**MIDI.** Learn a control, then map any CC or note to any setting or action — including MilkDrop's
next, previous, random, cut, lock and rating. The modulation clock can follow a MIDI clock or an
Ableton Link session, and **send its tempo as MIDI clock** (24 pulses per quarter note, start and
stop) to one MIDI output or all of them; it is off by default, and the device being listened to is
left out so a clock is not echoed back.

**Ableton Link.** Follow the tempo and the place in the bar of a session on the local network. *Listen
only* (default) stays invisible to the others; *Join the session* shows up as a peer and can set the
session's tempo with a button. It works on Windows, macOS and Linux. There is no start/stop sync, and it
was tested against one other program, not with hardware. See
[docs/link-protocol-notes.md](docs/link-protocol-notes.md).

**DJ network (experimental).** Take the tempo and the place in the bar from the beat messages that networked
DJ players and mixers broadcast. The app only listens and sends nothing. Off by default, and not tried with
real equipment: it was written from public documentation and checked with
one public recording of a mixer. Use a wired network. See
[docs/dj-network-notes.md](docs/dj-network-notes.md).

**Controller maps with LED feedback.** Built-in maps for the Akai APC40 mkII, Novation Launchpad
Mini MK3, X and Pro MK3, Korg nanoKONTROL2 and Ableton Push 2 add bindings without overwriting yours,
and the pads and rings light up with what they control. Off by default. The maps follow each vendor's
protocol document and have not been run on the hardware here; see the
[controller setup](docs/midi-controllers.md) for the port and mode each one needs.

**Art-Net input.** A lighting desk can drive the app: the DMX channels of one universe map to any
slider or action, with Learn. Off by default, it listens on `127.0.0.1` until you choose another
address, and it refuses the universe the app itself sends on.

**Gamepad.** Xbox, PlayStation and generic gamepads map to settings and actions with the same learn
engine as MIDI, while an app window has the focus.

**OSC.** A UDP listener with a hand-written OSC 1.0 parser, for TouchOSC, Resolume, Ableton or QLab.

**OSC output**. The other direction. It is off by default, sends to this computer
until you set another target, and refuses to send to its own OSC input, which would loop. Extra
targets are one `host:port` or `[ipv6]:port` per line. A positive clock latency delays the phase so
lights can wait for a late speaker.

Addresses use the prefix `/cayadev` unless you change it. Level, bass, mid and treble travel in one
bundle, so one lost packet cannot tear the bands. Hits and the clock travel in a bundle with an OSC
time tag of the host clock. Strings are UTF-8. Levels, the spectrum, analysis and hits are measured
by an open output: a screen, the floating window or the Spout / Syphon sender. With only the control
panel open, the clock and the show state still go out.

| Address | Type | Range | When |
|---|---|---|---|
| `/level` `/bass` `/mid` `/treble` | float | 0..1 | at the chosen rate, up to 30 Hz, one bundle |
| `/spectrum` | 16 floats | 0..1 | with the levels; log bands from 30 Hz to 16 kHz |
| `/hit/kick` `/hit/snare` `/hit/hat` | float | 0..1, then 0 | when the capture frame arrives, then a closing 0 |
| `/silence` | int | 0 or 1 | after the level stays under 0.008 for 400 ms |
| `/analysis/centroid` `/rolloff` `/flatness` `/crest` `/flux` `/spread` `/loudness` `/peak` `/dynamics` `/harmonic` `/percussive` `/width` | float | 0..1 | with the levels |
| `/analysis/correlation` | float | -1..1 | with the levels |
| `/analysis/pitch` | float | Hz | with the levels |
| `/analysis/pitch/note` | string | note name | with the levels |
| `/analysis/pitch/confidence` `/key/confidence` `/chord/confidence` | float | 0..1 | with the levels |
| `/analysis/key` `/chord` | string | name | with the levels |
| `/tempo/bpm` `/tempo/confidence` | float | BPM, 0..1 | on a change of 0.01 BPM, otherwise once a second |
| `/tempo/beat` | int int | beat 1..N, N | each beat |
| `/tempo/beat/phase` `/tempo/bar/phase` | float | 0..1 | at the chosen rate |
| `/tempo/downbeat` | float | 1, then 0 | on beat 1, then the next clock |
| `/transport` | string | `playing` or `stopped` | when the preview audio is ready, or not |
| `/timeline/playing` | int | 0 or 1 | the show timeline |
| `/scene` `/visualizer` `/background` `/milkdrop/preset` | string | name | on change, and again every 5 s, including an empty preset |
| `/background/color/1` … `/8` | string | `#rrggbb` | the meter colors, or the theme colors |
| `/show/blackout` `/show/autovj` | int | 0 or 1 | on change, and again every 5 s |
| `/show/palette` `/show/transition` `/show/track` | string | name | on change, and again every 5 s |
| `/show/brightness` | float | panel value | background brightness, often around 1 |
| `/show/opacity` | float | 0..1 | master opacity, 1 is the full picture |
| `/crossfade` | float | 0..1 | the A/B master |
| `/audio/sensitivity` and the other panel sliders | float or int | the slider range | on change, and again every 5 s |
| `/layer/count` | int | 0..32 | on change |
| `/layer/N/name` | string | name | N starts at 1 |
| `/layer/N/opacity` | float | 0..1 | on change |
| `/layer/N/enabled` | int | 0 or 1 | on change |
| `/deck/row` `/deck/col` | int | -1 if none | the newest playing clip |
| `/deck/active` | string | `row:col` list | every playing cell |

**OSC input**. The same prefix, in the other direction. It is off by default and
listens on UDP `9000` for IPv4 and IPv6, from more than one sender. Learn mode still maps any
address the tree does not own. A value on a fixed address is the slider's own range, not a 0..1
guess. Strings are UTF-8.

A `#bundle` is applied in order, as one packet. The time tag is not ignored: a tag up to 30 seconds
ahead waits, and a late tag, the immediate tag, or a tag further ahead is applied at once. A packet
that does not parse is dropped.

`/show/opacity` is the master opacity (0..1). It fades the picture toward black, or toward clear on
a transparent background, and is not stored in a scene. `/show/brightness` stays the background gradient brightness. Output sends the same
writable addresses back, including the panel sliders, so a desk fader can follow.

OSCQuery serves the tree over HTTP, with type, range and the current value. The default port is
`17801`. OSCQuery has no fixed port of its own; `9010` is not used because other programs often
own `localhost` on that port. UDP `9000` (input) and `9001` (output) stay, and mDNS stays on the
IANA port `5353`. If the chosen HTTP port does not answer as this app on `127.0.0.1`, the server
moves to a free port and the Control page shows that port. `/?HOST_INFO` gives the OSC port and a
LAN address, skipping virtual adapters. `_oscjson._tcp` is announced on `5353` when that port can
be shared. If another stack already holds `5353`, the announcement still goes out and queries to
that port are answered by the stack that holds it. Linux and macOS use these same ports.
UDP `5353` is privileged there and is usually held by Avahi or mDNSResponder, so the
announcement leaves from another local port while OSC input on `9000` keeps running.
If the IPv6 socket cannot open, IPv4 keeps listening. The A/B crossfader is `/crossfade` (0..1).
`/deck/launch` takes the row and the column as two integers, the same numbers `/deck/active` reports.

<div align="center">

![OSC output on the Control page](docs/screenshots/panel-control.png)

</div>

**Phone remote.** A page in the panel's own design and theme, served by the same server as the OBS
overlay, for a phone, a tablet or another computer. Five pages: **Live** (open and close the
output, blackout, master opacity, Auto VJ, scene step, A/B crossfade, timeline transport, MilkDrop
previous / next / random), **Scenes** (searchable cards), **Layers** (show/hide and opacity per
layer), **Appearance** (visual and background modes with thumbnails, colour presets, Studio
presets) and **Audio**. The Live page also has your modulation macros, the clip deck, the setlist
and tap tempo when you use them; **Edit Page** changes the order of its cards or hides them, and each
phone keeps its own layout. The header shows the playing track, tempo and a three-band level.
Commands go through the same fixed control tree as OSC and MQTT and are checked in the main
process before they are applied. The messages are documented in
[docs/REMOTE-PROTOCOL.md](docs/REMOTE-PROTOCOL.md) for anyone writing their own controller. With
**Multi-Instance Remote**, a command from one copy's remote also reaches the other copies you list,
without loops.

**Blackout** on <kbd>Space</kbd> or from any controller, with its own transition, leaving the stored
scene untouched.

---

### Outputs: screens, OBS, Spout and Syphon

<div align="center">

![Output page: streaming, Spout and Syphon, displays and the floating window](docs/screenshots/panel-output.png)

</div>

**Multi-monitor.** A separate full-screen window on every display you select. The chosen displays
are remembered by position and size, so a monitor that Windows renumbers after reconnecting is
found again.

**Floating window**. A picture-in-picture window with opacity, a 16:9 aspect lock,
a position lock and **click-through**, for keeping the visuals over your desktop while you work.

**Streaming output — OBS and the browser.** Turn on **Output → Streaming Output** and the
application serves an overlay page.

- Add it to OBS as a **Browser Source**. No plugin, and real transparency.
- The overlay runs the **same engine** as the desktop window, so what you see is what streams —
  MilkDrop presets and their textures included.
- Works across the network, so the visualizer can run on one machine and OBS on another.
- **Transparency is the app's own switch**; add `?transparent=0` or `?transparent=1` to one source's
  address to force it either way.
- **Several sources, different content.** `?scene=Intro` pins a source to one saved scene (by name or
  id) while the live scene keeps changing, and `?layers=Logo,Song` draws only the layers you name.
  The panel builds the scene address for you.
- **Lyrics follow the app**, and the browser corrects its clock to the machine running the app.
- **A diagnostics card** — add `?debug=1` to the address to see the connection,
  configuration, audio frame rate, canvas size, transparency, app version and last error.
- Access is protected by tokens; the overlay and the phone remote have separate ones.

**A different scene per display.** In **Output → Display**, pin a saved scene to any display; the
others follow the live scene. The pinned display ignores the timeline, Auto VJ and the T-bar, and its
own Spout / Syphon source shows the same scene. Blackout and freeze apply to every display.
New in v4.0.2.

**GPU output — Spout and Syphon.** The picture can be handed to another application on the same
machine over the GPU: no window capture, no CPU copy.

- **Spout** on Windows, **Syphon** on macOS. Receivers include Resolume, OBS, TouchDesigner and
  MadMapper — anything that speaks either protocol.
- Pick the **source name**, resolution and frame rate.
- It renders in its own hidden window, so the feed keeps running even when no visualization window
  is open.
- **One source per display.** Any display can also be published under its own name, with its own
  mapping and aspect correction. Two sources never share a name, and names are kept across restarts.
  Each extra source draws the scene once more.
- **See whether it is slow or broken.** The panel shows the real frame rate, the age of the last frame
  and the hand-over time. **Measure Latency** opens a receiver of its own and times the picture from
  drawing to reading. Neither protocol reports how many receivers are connected.
- These two are new in v4.0.2.
- Spout and Syphon stay opaque: a shared GPU texture cannot carry alpha without dropping the sender.
- **Not available on Linux**, which has no built-in equivalent. The panel says so and points at the
  OBS browser source, which works everywhere.

**Send to an audio cable (Windows).** The audio the visualizer uses (selected sources, the phone, the
audio bridge and the timeline) can go to a virtual audio cable that is installed on the computer, so
Discord, OBS or audio software hears it like a microphone. New in
v4.0.2.

- Choose the cable in **Setup → Audio → Send to an Audio Cable**, then choose the cable's recording
  end as the microphone or input in the other program. Level and latency can be set.
- The app does not contain or install a cable. If none is found, a button opens a cable maker's page;
  an installed cable appears in the list on its own.
- If the cable is unplugged or removed, sending stops. The audio never moves to another output.
- Captured audio is not sent when it would loop back: when the cable is the default output in Windows,
  or is itself chosen as an audio source. The card says why.

**Virtual camera (Windows).** The picture appears as a webcam named **CaYaDev SoundVisualizer**, so
an app that takes a camera can show it without OBS in between. New in v4.0.2.

- Turn it on in **Output → Virtual Camera** and choose the resolution (landscape, 4:3 or portrait)
  and frame rate. It is registered for your Windows account only, so no administrator permission is
  needed, and it leaves the camera list when you turn it off.
- **Mirror Horizontally** and **Mirror Vertically** flip the picture that goes to the camera only.
- An app that was already open may need a restart before it lists the camera. Discord keeps running
  when its window is closed: quit it from the icon next to the clock.
- The Cameras page of Windows Settings does not list this type of camera; that is expected.
- While no app is using the camera, its hidden window drops to 2 frames a second.
- If you close the app while it is on, the camera shows the app's logo and the picture returns
  when the app is open again.
- It carries the picture only, with no sound and no transparency. It is a DirectShow camera, so
  apps that list only the newer Windows camera type, such as some Microsoft Store apps, may not
  show it.
- Not available on macOS, Linux or in the web version, where the card is not shown.

---

### Stage: projection mapping and aspect correction

<div align="center">

![Projection mapping](docs/screenshots/panel-mapping.png)

</div>

**Projection mapping**

- **Corner pin** as a true homography, with the denominator written into `gl_Position.w` so the
  texture stays perspective-correct.
- **Mesh warp** on a Catmull-Rom grid that passes through its control points.
- **Soft edge blending** for multi-projector rigs; the curves are tested to sum to exactly 1 across
  the overlap.
- **Per-output crop, colour correction and Bézier polygon masks**, plus alignment grids, crosses,
  colour bars and focus rings, with drag, arrow-key nudge and exact numeric entry.
- **Venue layouts and mapped video** (v4.0.2). Save the mapping of every screen under a name
  and load it with one click at the next venue. Video export can apply the same mapping, without the
  alignment pattern.

**Aspect correction.** A display's reported resolution does not always match its physical shape. A
panel driven at 1920×1080 that is really about 3:1 — a stage LED wall, a bar display, an anamorphic
projector, a TV forced into a stretched mode — draws every circle as an ellipse.

- **The frame is never stretched.** The scene is drawn on a square-pixel canvas matching the panel's
  real shape and squeezed linearly into the framebuffer, where the panel's own distortion undoes
  the squeeze. Nothing is cropped and nothing is pushed off the edge.
- **One setting corrects everything** — background, visualizer, logo, text and sprites together.
- **Calibrated by eye** with a circle, square or grid, or from the panel size, the true aspect ratio
  or the dimensions of an already-stretched image.
- **Per screen or all screens**, composes with projection mapping without moving an existing corner
  calibration, and leaves exported video, the stream and the web overlay alone.

---

### RGB lighting: Dynamic Lighting, OpenRGB and Art-Net

**Windows Dynamic Lighting**

- Off by default, and available only when compatible devices are detected.
- Dynamic modes: visualizer colour flow, bar-spectrum mapping, bass/mid/treble zones,
  background-light sync, synchronised beat flashes, frequency ripples, bar and background fusion,
  cross-device colour flow, rainbow flow, and threshold-triggered bursts.
- Manual modes: one colour, per-device colours, and per-LED or per-zone colours where the hardware
  exposes them.
- Brightness, audio reactivity, smoothing, update rate, LED layout, palette source, per-band colours
  and sensitivity, flash threshold, strength and decay, ripple speed, direction and width, and
  colour spread are all configurable.
- **Level balance** pulls a quiet song and a loud song toward the same range. The **noise gate**
  treats room hiss as silence. Beat flashes follow how fast the sound rises, so a bass note that
  stays loud does not swallow the next hit. Bar spectrum maps **32** log-spaced columns, and
  brightness uses a square-law curve so the middle of a slider looks like the middle.
- The installer registers the Windows background-lighting identity, so lights keep running when the
  app is not focused. Place the app near the top of **Dynamic Lighting → Background light control**.

**OpenRGB — RGB everywhere else.** Talks to a running **OpenRGB** server over its own protocol (TCP,
port 6742 by default) on Windows, macOS and Linux — no vendor software, and the server may sit on
another machine. Every device OpenRGB exposes, per-LED where the hardware allows, with the **same
modes and colour maths** as Dynamic Lighting.

**Art-Net / DMX.** ArtDMX output to fixtures and lighting desks; the packet layout is tested byte by
byte. Art-Net, sACN and WLED (DDP) can also treat the fixtures as a **matrix**, row by row from the
top left: each column has its own hue, the bottom row is as bright as the music and the rows above it
fall off. Columns and rows are set by hand or chosen as a near-square from the fixture count, and a
**serpentine** switch reverses every second row for panels and folded strips wired in a zigzag.
Art-Net and sACN also have **light profiles**: RGB, RGBW, amber and UV lights, separate dimmer and
strobe channels, or your own channel order typed as `D R G B S`. The strobe can fire on the bass.

**sACN (E1.31).** The same fixtures and colour modes as Art-Net, sent to the universe's multicast
address or to one host, with priority and a source name.

**WLED / DDP.** Pixels go to any DDP receiver over UDP `4048`, WLED included, with the LED count,
columns, rows and update rate you type. A 128×128 matrix is 16384 LEDs. The ceiling is the DDP
offset itself: 1431655765 RGB pixels. Each packet still carries at most 480 pixels, and the update
rate stays between 1 and 60 Hz. With the color source set to Matrix and the MilkDrop card set to
the live picture, the grid shows that frame: the top left of the picture is the top left LED, and
serpentine only changes the wiring. The MilkDrop read is one frame late so the visualizer does not
wait. Other visuals are read from their own canvas at the matrix size, up to 256×256 samples.
**Find WLED on Network** and **Get LED Count** touch the network
only when you press them, and the count they read is kept. **WLED Audio Sync**
broadcasts the level, the beat and 16 bands, so WLED's own sound-reactive effects follow the app.

On a redundant pair, only the machine with output authority sends Art-Net, sACN and WLED.

**Colour sources.** The lights can follow the background, the theme, or the **live picture**
(MilkDrop or whichever visual is on screen) — sampled about 30 times a second into eight slices
from left to right, so the fixtures on the left take the colours on the left of the screen. A WLED
matrix uses the same choice to place the picture on the grid instead of the eight slices.

---

### Recording and video export

<div align="center">

![Recording and export](docs/screenshots/panel-record.png)

</div>

- **Offline video export (audio file → video).** Renders a track frame by frame — not a screen
  recording — at 720p, 1080p, 1440p or 4K, 30 or 60 fps, with quality, a CPU or GPU encoder, progress,
  cancellation and a GPU-to-CPU fallback. It is deterministic: the same job gives the same video, the
  property the visual regression tests rely on. Title, artist, album and cover are read from the
  file and feed Now Playing and text layers.
- **Twelve export formats.** H.264, H.265 or 10-bit H.265 MP4, ProRes 422 HQ and DNxHR HQ for
  editing, VP9 WebM, GIF and APNG loops, and PNG or linear OpenEXR frame sequences. ProRes 4444,
  VP9, APNG, PNG and EXR keep the alpha channel for overlay stock. Portrait 1080×1920 and square
  1080×1080, 24 to 60 fps. The GPU encoder is NVIDIA NVENC, AMD AMF, Intel Quick Sync or, on Linux,
  VA-API, whichever passes a test encode on your machine. On Linux the bundled FFmpeg has no Intel or
  VA-API encoders, so GPU encoders are also tried with your system `ffmpeg`, and it is used when its
  test encode passes. Colours are converted and tagged as BT.709, so players
  show what the screen showed. MP4 and WebM export about three times faster than in v3.1.5: a
  1080p60 song renders in about half its own length. The length can be the audio file, a fixed
  time, the timeline or a number of bars; the file is named and tagged with the track, scene and
  BPM, and a cancelled export leaves no half-written file. One-click profiles cover YouTube,
  Reels / Shorts, Instagram, Spotify Canvas, a Twitch overlay with alpha and a ProRes master, and a long show can be
  split at the timeline's markers into files named after them, from a single render. A batch
  queue renders one scene across many songs, or one song at several sizes, and keeps going past
  a failed job.
- **Seamless loops and a Spotify Canvas profile.** A loop export renders the
  length plus a short crossfade and blends the end into the start, so the last frame flows into
  the first, even with feedback and MilkDrop. Loops are silent, and the same job always gives the
  same file. The Spotify Canvas profile makes a 1080×1920, 8-second silent loop; GIF loops close
  the same way.
- **YouTube chapters from the timeline markers.** One click copies them as
  "0:00 Intro" lines for the video description, or the export writes them next to the video. The
  list says when YouTube would not accept it: the first chapter at 0:00, at least three chapters,
  each at least 10 seconds.
- **Audio analysis as files.** An export can also write what the app measured in
  the song, or "Audio Analysis Only" writes it without rendering video:
  - `<name> - analysis.json` and `.csv`: one row per video frame with the bands, custom bands,
    loudness, timbre, the twelve pitch classes, chord, key, BPM and beats;
  - `<name> - analysis.mid`: beats, kick, snare and hi-hat on channel 10 and the stable chords as
    notes, at the detected tempo, so it lines up with the song in a DAW.

  Row N is frame N of the video, and the same file and frame rate always give the same files. The
  CSV uses commas and a decimal point; in a Turkish Excel, open it with Data > From Text and pick
  the comma. Not with a seamless loop, whose output starts mid-render.
- **Live recording can follow the timeline**: it starts when playback starts and
  stops at pause, stop or the end, including when MIDI, OSC or an AI agent drives the transport.
- **Live recording** of the output exactly as it appears — with the live audio, modulation,
  transitions and effects — to MP4 or WebM, on one key.
- **GIF export** with two-pass palette generation, because one pass bands visibly.
- **PNG snapshot** at up to 4×, on a shortcut.
- **YouTube thumbnail**: a 1280×720 JPEG of the frame on screen, kept under
  YouTube's 2 MB limit. It is taken from an open output window at its full resolution (the panel
  preview is small), cropped from the centre to 16:9.
- **Export presets** for common aspect ratios.

---

### MQTT / Home Assistant

**Control → MQTT / Home Assistant** (off by default) connects to an MQTT broker you name (plain or
TLS, optional username and password). The app publishes blackout, Auto VJ, tempo, now playing,
scene, visualizer mode and master opacity to retained `<base>/state/…` topics, with `<base>/status`
as online/offline. Home Assistant discovery makes the device appear on its own. With **Accept
commands** on (off by default), `<base>/set/blackout`, `autovj`, `scene`, `visualizer` and `opacity`
are applied the same way as OSC input; retained commands are ignored. The broker password is hidden
from MCP and from web clients, MCP cannot change `mqtt.*`, and the settings do not replicate to a backup.

### MCP — control from an AI agent

An agent drives the running application over the **Model Context Protocol**. The switch is on the
**Control** card and is off by default. The application stays open while the switch is on. The
setup dialog gives a stdio command for Claude Desktop, Codex, Cursor, Grok and Grok Bot. Ollama is
a local model behind an MCP client and uses that same command.

> **Needs Node.js.** The stdio command runs `node`, so the computer needs
> [Node.js](https://nodejs.org/) LTS installed and on `PATH`. The application itself does not need
> it. Without Node.js the MCP client reports that it cannot start `node`.

The server speaks JSON-RPC `initialize`, `ping`, `tools/list` and `tools/call`. It accepts protocol
versions `2024-11-05`, `2025-03-26` and `2025-06-18`, and answers `2024-11-05` for any other
version. The server name is `soundvisualizer`. There are **108 tools**.

The client spawns the stdio bridge. The bridge posts to `http://127.0.0.1:<port>/mcp` with a bearer
token. The socket binds `127.0.0.1` only. The port is **38471** unless you set another. Port
**8722** is refused, because that port belongs to the stream. A busy port stays busy: the server
does not move, and the card reports the failure. Each start writes a new token into
`mcp-endpoint.json` in the application data folder, next to a copy of the bridge. On Linux and
macOS those two files are readable by this user only. A connection from anywhere else is refused,
and so is a missing or wrong token.

`sv_get_config`, the output-status read and `sv_export_json` replace stream tokens with a
redaction. `sv_set_stream` drops `token` and `remoteToken`.

Every tool lists its parameters in `tools/list`, with types, ranges and allowed values. Values the
panel cannot produce are refused or pulled into the panel's range: a layer position outside -1..1,
a colour that is not `#rrggbb`, an unknown effect type, a modulation route to a setting that does
not exist. `sv_patch_config` writes into a list only at an index that exists (`layers.0.opacity`)
and does not create new top-level keys. A value must keep the type of the one it replaces, and a
write under `layers` passes the same checks as `sv_update_layer`. Arguments a tool does not know
are listed back as `ignored` in its reply.

**Replies and errors.** A refused call answers `{ "ok": false, "error": "…" }`; the message says
what was wrong and, where another tool is the right one, names it. A write answers `ok: true` with
`changed: true` when the configuration changed, or `changed: false` when the result equals the
previous state (nothing is saved). Setter replies carry the stored values back (`applied`, and
`visual` on layer and effect tools). A mutating tool called only with arguments it does not know is
refused with the list of arguments it takes. `params`/`settings` may be an object or a JSON string
of an object; anything else is an error. Booleans accept `true`/`false` or `"true"`/`"false"`.

**GLOBAL vs LAYER effects.** Effect tools start with `GLOBAL:` (the output-wide chain, `postfx`:
`sv_add_effect`, `sv_set_effect_param`, …) or `LAYER:` (one layer's chain, `layers[n].postfx`:
`sv_add_layer_effect`, `sv_set_layer_effect_param`, …). `sv_list_effects` lists both.
`sv_set_layer_settings` refuses `postfx`; a stray `settings.postfx` saved by older versions is
dropped when the settings load, and the next MCP write lists those layers under `cleaned`. A write
tool that fails or changes nothing while unknown arguments were sent names them and lists the
accepted ones; fields sent next to a tool's `patch` argument get the hint to put them inside it.

**Compact tool list.** "Compact tool list" on the MCP card makes `tools/list` return only the core
read and common edit tools with one-sentence descriptions, for small-context local models. Every
tool stays callable by name. The default is the full list.

**HTTP API (OpenAPI).** "HTTP API (REST, OpenAPI)" on the MCP card (off by default) serves the same
tools as plain HTTP on the MCP port, 127.0.0.1 only: `GET /api/v1/openapi.json` (OpenAPI 3.0, no
token), `GET /api/v1/tools`, and `POST /api/v1/tools/<name>` with the tool arguments as the JSON body.
Calls need `Authorization: Bearer <token>` (the MCP token, copyable from the card; it changes each
time MCP starts) and run under the same mode as MCP. Requests that carry an `Origin` header or a
non-loopback `Host` are refused. A refused tool call returns 400 with `ok:false`.

**Bitfocus Companion.** `integrations/companion/` is a Companion module that sends OSC to the
fixed OSC tree: blackout, Auto VJ, scenes, modes, opacity, crossfader, palette, layers, clip deck,
timeline and any slider path. With the OSC output pointed at Companion it also shows blackout, Auto
VJ, now playing, BPM and opacity as variables and button feedback. It is not part of the app build.

Five modes stack. The switch turns on in **Read**. A higher mode includes the ones below it. The
agent cannot raise its own access: `sv_patch_config` refuses any `mcp.*` path. A blocked call names
the mode it needs and tells the agent to leave the mode alone and leave the panel unclicked.
`sv_list_permissions` and `mcp_permissions` report the active mode and, when you pass a tool name,
the minimum that tool needs.

A change the mode allows is saved and pushed the same way a click is. The admin panel, open
visualizer windows and the stream all receive it. After every call, success or error, the preset
folder is re-read and open windows receive the delta.

#### Read

The master switch is enough. These calls only read.

- `sv_get_state` returns the show: active preset, scenes, layers, effects that are on, displays,
  BPM and levels, now playing, the layer stack, stream status, Spout/Syphon status and the live
  analysis from the panel preview (empty while the preview has no sound).
- `sv_get_visual_state`, `sv_list_layers`, `sv_get_layer` and `sv_get_layer_stack` return layer
  position, settings and per-layer effects.
- `sv_get_preview` adds a JPEG of the picture on screen, at most 480 pixels wide. It uses an open
  visualizer window, then the floating window, then the preview rectangle in the admin panel.
- `sv_get_audio` returns level, bass, mid, treble, BPM and confidence from the same meter the panel
  draws. `sv_get_now_playing` returns the current track. `sv_list_audio_sources` lists the
  configured inputs.
- `sv_list_scenes` and `sv_get_scene` read saved scenes. `sv_list_modes` lists every visualizer and
  background id, layer kind and blend mode; the mode and layer tools reject an id it does not list.
  `sv_list_effects` lists the global chain,
  each layer's chain, and the 40 built-in effect types. `sv_list_presets` lists library presets
  (the built-in MilkDrop presets too, marked `builtin`) and user colour palettes. `sv_list_displays` lists screens.
- `sv_get_output_status` reads which visualizer windows are open, the stream switch, port and LAN
  flag, and the Spout/Syphon name. `sv_get_timeline`, `sv_get_clipdeck` and `sv_get_autovj` read
  those panels. `sv_get_config` reads the whole configuration or one dotted path.
- `sv_lyrics_library` reads the lyrics library: `list`, `search` (name, artist, title) or `get`
  (one item's text, capped by `maxChars`). Windows only, like the library itself; on macOS and
  Linux it returns an error that says so. It never writes.
- `sv_timeline_inspect` reads the whole timeline model with nothing cut off: every track, clip,
  automation key and marker, the tempo map, loop, snap and the timeline bank. With `at` (seconds)
  it also returns the clips playing and the automation values at that moment.

#### Apply

Uses what is already saved.

- `sv_apply_scene` loads a saved scene by id, or by name when that name is unique. The snapshot
  covers background, visualizer, layers, groups, crossfade, geometry, effects, logo, images, media,
  text, modulation, transition, Studio, MilkDrop and feedback. Window transparency and taskbar
  cover stay as they were.
- `sv_apply_template` applies a built-in template by id or name. `sv_set_visualizer_type` and
  `sv_set_background_type` switch a layer to an existing mode id. `layerId` names the layer; it is
  required when there are several layers of that kind. A layer of the wrong kind, a locked layer
  or an unknown id changes nothing and returns an error that says why. With **Redirect Modes to a
  Matching Layer** on (Settings), the old rule applies and the mode goes to the first matching
  layer. A Studio shader is shown with type `custom` and its `presetId`. `sv_set_layer_enabled` shows or hides a layer and turns the stack
  on. `sv_set_crossfade` sets the A/B fader from 0 to 1.
- `sv_trigger_clip` fires one clip-deck slot by row and column. `sv_stop_clips` stops every playing
  slot. The grid stays as saved. Both need the admin window open.
- `sv_set_effect_enabled` and `sv_set_effect_param` change a global effect already on the chain.
  The layer pair does the same for one layer. `sv_set_modulation_enabled` turns the modulation
  matrix on or off. `sv_set_macro` sets one existing macro fader.
- `sv_load_preset` copies an existing library or built-in MilkDrop preset into the live MilkDrop
  source. With `layerId` it targets one MilkDrop layer: an Independent layer gets its own preset,
  a Shared one changes the shared pick. A layer of another kind, a locked layer or an unknown id
  changes nothing and returns an error that says why. Without `layerId` the result lists the
  layers that show the shared preset, with a warning when none does.
  `sv_apply_color_preset` paints an existing user or built-in palette onto the background gradient.
  `sv_set_milkdrop_cycle` sets how the library advances: auto next, order, source, tag, unit, bar
  count, track advance and hard cut.

#### Write

Creates and edits.

- Scenes: `sv_create_scene` stores the current look under a new name, `sv_update_scene` overwrites
  one, `sv_rename_scene` gives a scene found by id or current name the `newName`,
  `sv_delete_scene` removes.
- Layers: `sv_add_layer`, `sv_update_layer`, `sv_set_layer_position`, `sv_set_layer_settings`,
  `sv_remove_layer`, `sv_duplicate_layer`, `sv_reorder_layers`. `sv_add_layer` with type
  `milkdrop` adds a ready MilkDrop layer with a preset (`presetId`, or a built-in MilkDrop 3
  preset); when another layer already shows the shared preset the new one is Independent.
  `sv_duplicate_layer` puts a copy with a new id right above the source, like the panel's
  Duplicate; a locked layer can be copied and the copy stays locked. A layer carries kind, type, preset, opacity, blend,
  transform (x, y, scale, rotate, flip), audio response, mask, solo, mute, lock and group. Effects
  on a layer go through the effect tools. Adding or showing a layer turns the stack on.
- `sv_set_text` edits the text overlay, including a lyrics or now-playing source. `sv_set_logo`,
  `sv_set_media` and `sv_set_geometry` edit those blocks.
- Effects: `sv_add_effect` and `sv_remove_effect` on the global chain, `sv_add_layer_effect` and
  `sv_remove_layer_effect` on one layer. The built-in types are bloom, chroma, glitch, grain, crt,
  pixelate, kaleido, mirror, grade, vignette, trails, edge, zoomblur, ripple, posterize, flash, strobe, blur,
  radialblur, motionblur, tiltshift, dof, sharpen, emboss, dither, halftone, ascii, hatch, paint,
  vhs, datamosh, slitscan, lens, twirl, polar, gradientmap, levels, threshold, solarize, godrays,
  badtv, starfilter and chop. `sv_add_modulation_route` and `sv_remove_modulation_route` edit routes.
- Presets: `sv_save_preset` writes a file in the preset store. Shader text with no kind is saved as
  a Studio visualizer (`kind` `visualizer`, `engine` `shader`). Any other save with no kind is
  MilkDrop. `engine` is `shader` or `variation`; `glsl`, `shadertoy`, `isf` and `frag` are read as
  `shader`. `sv_delete_preset` removes a file and reports an id that does not exist. `sv_set_milkdrop_source` writes MilkDrop source into
  the live show. `sv_create_color_preset` saves a user palette of two to five `#rrggbb` colours.
  Like the panel, it stores five, repeating the last one.
  `sv_delete_color_preset` removes a user palette.
- Auto VJ: `sv_set_autovj` sets enabled, source, interval, unit, order, BPM lock, palette source
  and per-layer visualizer targets.
- Export and recording: `sv_start_export` renders an audio file that exists on disk to a video path
  you name. `audioFrom: "timeline"` (with `includeTimeline: true`) uses a mix of the timeline's
  audio clips instead, with no `audioPath`; `audioFrom: "none"` makes a silent video as long as
  the timeline. Calls that pass `audioPath` work as before. Resolution, 30 or 60 frames per second, a CPU or GPU encoder, speed and quality are the
  same options as the export panel. `sv_export_analysis` writes only the audio analysis (JSON,
  CSV and MIDI). `sv_cancel_export` stops a running export. `sv_export_json`
  writes the scene list, or the full settings, to a path, with no dialog. `sv_save_snapshot` writes
  the live picture to a path as a JPEG. These three tools take only an absolute local path with
  the matching extension: `.mp4` for the video, `.json` for the settings, `.jpg` or `.jpeg` for the
  picture. Network paths and addresses such as `tcp://` are refused, and so are the app's own
  folders. An existing file is replaced only with `overwrite: true`. `sv_record_start` and `sv_record_stop` drive the admin recorder.
  Stopping opens the same save dialog as the Record card. The recorder needs the admin window open.

#### Full

Opens the live surfaces.

- `sv_open_output` opens the visualizer on the chosen displays. Passing a display id replaces the
  selected set. `sv_close_output` closes visualizer windows. `sv_set_displays` chooses displays and
  leaves the windows as they are.
- `sv_set_stream` changes the OBS and browser stream. `sv_set_texture_share` changes Spout and
  Syphon. `sv_set_aspect` changes aspect correction. `sv_set_power` changes the frame-rate cap,
  the render scale and `keepAwake`, which keeps the display awake while a visualizer window is open.
- `sv_set_floating` changes floating-window preferences, including opacity and click-through.
  `sv_set_floating_open` opens or closes that same picture-in-picture window.
- `sv_set_window_mode` sets a transparent background, the transparency threshold and taskbar cover.
- `sv_set_lighting` changes Windows Dynamic Lighting. `sv_set_openrgb` changes OpenRGB.
  `sv_set_artnet` changes Art-Net. `sv_set_audio_sources` replaces the input mix.
- `sv_set_mapping` writes one display's projection map: enable, corners, crop, edge blend, masks,
  mesh, colour and test pattern, and turns mapping on. It binds no new network port.
- `sv_timeline_transport` plays, pauses, stops or seeks the timeline through the admin transport.
  The admin window has to be open.
- Timeline editing (same permission as writing `timeline.*` with `sv_patch_config`):
  `sv_timeline_edit_track` adds, updates, removes or moves a clip or automation track;
  `sv_timeline_edit_clip` adds, updates, removes or splits a clip (a scene clip must point at an
  existing scene); `sv_timeline_set_keys` replaces an automation track's keys;
  `sv_timeline_edit_marker` adds, moves, renames or removes a marker; `sv_timeline_set_options`
  sets tempo, loop, snap, fps, **Use Timeline** and the timeline switch; `sv_timeline_bank`
  switches, adds, renames, removes, enables, disables or moves a timeline in the bank. Locked
  tracks only accept unlocking. An automation target is either a numeric config path the current
  mode may write, or a track/clip opacity (`tl.track.<id>.opacity`, `tl.clip.<id>.opacity`).
- `sv_set_blackout` takes `on`, `off` or `toggle` and leaves the stored scene in place.
  `sv_set_blackout_transition` sets the blackout transition type and duration.
- `sv_set_output_freeze` (`on`, `off`, `toggle`) holds the last frame on every output without
  writing the config. `sv_preview_take` sends the preview draft to the outputs (`fade`, `cut` or
  `scene`) and works only while preview mode is on in the panel.

#### Everything, and the general patch

`sv_patch_config` sets any other dotted path. The mode follows the path: scene content, effects
and presets need **Write**; export paths need **Write**; displays, stream, lighting, mapping,
windows and the timeline need **Full**; `control.*` (MIDI and OSC bindings) needs **Everything**.
A path that holds a stricter one needs that mode too: the whole `stream` object needs
**Everything** because it holds the tokens, and the whole `power`, `audio`, `background` and
`transition` objects need **Full**. A path the table does not know needs **Everything**. The paths
`mcp.*`, `version`, `__proto__`, `prototype` and `constructor` are refused.

`sv_updates_download` and `sv_updates_install` download and install an update the app has found.
`sv_rotate_stream_token` replaces the OBS or remote token. `sv_repair_audio` restarts capture when
the audio component is healthy; when it is missing it says so, because installing it needs the
user's consent. All four need **Everything**. The reads `sv_diagnose_audio` and `sv_get_analysis`
return the capture diagnosis and the live analysis (key, chord, pitch, loudness, drum bands).

---

### The control panel

<div align="center">

![Control panel](docs/screenshots/panel-scene.png)

</div>

- **Five pages on top** — Scene, Live, Time, Studio and Output — and Audio, Lighting, Show, Control,
  Library and Settings behind the gear (<kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>5</kbd> switches pages).
- **Scene** is a layer list, a large preview, an inspector for the selected layer and a shelf of
  presets, templates, effects and modulation. **Live** has Cued and Live monitors with TAKE and a T-bar, a scene
  grid on the F keys, layer faders and the clip deck. **Time** puts the preview above a full-width timeline.
  **Output** and **Studio** show one section at a time.
- **Momentary effects** on Live: flash, strobe, blur, kaleidoscope, glitch and negative while you hold
  the button. They never touch your settings, and strobe stays at three flashes a second while flash
  limiting is on.
- **Flash Safety** (Output page) measures the final picture of every live output and dims any area that
  flashes more than three times a second, two for saturated red (WCAG 2.3.1). On for new installs, off
  until you turn it on in an existing setup. It lowers the risk; it is not a medical guarantee.
- **Undo and redo** for scene changes (<kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Y</kbd>).
- **Live everywhere** — every change reaches the output windows immediately and saves itself.
- **A live preview** with its own demo signal, audio meters and saved scenes beside every page.
- **Modified badges** on each card and page, with a reset for the section or the whole page.
- **Search** across every setting on every page, including layer settings, in both languages and
  with the words people type ("green screen", "projector") (<kbd>Ctrl</kbd> + <kbd>K</kbd>).
- **Resizable panels** on the Scene page: drag a divider to give the shelf or a side panel more
  room. The sizes follow the window; **Settings → Application → Reset Panel Sizes** brings them back.
- **A shortcut list** on <kbd>?</kbd>, and a **Simple** switch in the top bar that hides what you
  rarely use.
- **Advanced** toggles hide rarely used controls until you want them; **extended ranges** raise the
  slider limits 5×.
- **Turkish and English**, switchable at runtime; the self-test fails if any interface string is
  left untranslated.
- **Interface themes**: CaYaDev, Dark, Light, High Contrast, Midnight, Sepia and
  Neon, or Device default, which follows your system's light or dark setting and is the default. Every theme is
  contrast-tested: the self-test measures every text it draws.
- **Readability**: Interface Size from 90 to 150%, also with
  <kbd>Ctrl</kbd> + <kbd>+</kbd> / <kbd>−</kbd> / <kbd>0</kbd>, and no text smaller than 11 px.
  Reduce Motion turns off the panel's animations. Device default switches to High Contrast when the
  system asks for more contrast, and switches and selections stay visible in Windows contrast themes.

---

### Reliability, power and updates

- **Accidental-close protection** — a visualizer window that closes unexpectedly (a crash, Alt+F4)
  reopens at once; *Prevent accidental quit* asks before the app closes during a show; an optional
  ESC lock, with <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Q</kbd> as the way out.
- **Keeps the display awake** — on by default while a visualizer window is open and
  not minimised, on Windows, macOS and Linux; minimising or closing hands control back to your power
  settings.
- **Every GPU surface recovers from a lost context** — a driver reset no longer
  leaves black layers until a restart.
- **Main-process faults are contained** — an unexpected error is logged and shown in
  the panel instead of freezing the app behind an error dialog.
- **Two copies at once** — a second copy names the one already running and offers to
  switch to it; a copy never silently writes over settings someone else changed.
- **Updates** — *Settings → Updates* checks GitHub Releases, shows the notes, and
  lets you skip a version. The Windows installer and the AppImage download and install in place;
  nothing runs unless the size and the SHA-256 match exactly. Off, notify (default) or automatic.
- **About** — *Settings → About* (or click the logo; on macOS the app menu's About) shows the
  version, install type and build (Electron, Chromium, Node, graphics card) with a copy button for
  bug reports, where this copy keeps its data on this computer (settings file, presets, media
  library, error log, exported videos, program folder) with Open and Copy, which connections and
  outputs are on, the web version and the Android app (with a download QR code), and the license.
  In the web version the same page lists what the browser supports and how much browser storage
  the site uses.
- **Session history** (v4.0.2) — the closing state of the last 12 sessions is kept on the computer and
  can be brought back; the state you leave is added to the list first.
- **Startup help on Windows** (v4.0.2) — when something stops the app from opening, it says so and
  writes a log, and a startup launcher in the install folder tries other ways to open it and prepares
  a report.
- **Session recovery** — the settings are kept as rotating snapshots (every two minutes, five
  kept); after a crash a damaged settings file is restored from the newest healthy snapshot and the
  panel says so.
- **Idle screensaver** (off by default) — after a silence you choose, the output dims and shows a
  drifting clock and your text.
- **Scene packs.** Exporting scenes can put the files they use (videos, logos, presets, fonts, textures)
  into one `.svscenes` file. Importing it on another computer puts every file in place; your settings and
  other scenes are not touched.
- **Full backup and restore** — the settings, scenes, color presets and every file the scenes use
  (user presets, logos, videos, lyrics, MilkDrop textures) in one `.svbackup` file, videos optional.
  Restoring on another computer puts the files in place and points the scenes at them; items that
  are not in the backup are kept. The settings-only JSON file is still there: palettes and scenes
  have their own export and survive its import, and files written by 1.3 and 2.0 load without
  losing a value.
- **Scene export and import** — one scene, a selection or all of them, in a single file or one file
  per scene. Import takes several files at once, lets you pick from what they hold, and either keeps
  both or replaces the existing scene when names match.
- **Power and performance** — *Match Display* frame rate or a cap of 120, 60 or 30 FPS, background
  resolution scale, pause on silence, hide cursor, always on top, and cover the taskbar. A low-power
  mode, always or only on battery, limits the frame rate to 30, turns effects off and lowers MilkDrop
  and background resolution; exports and the OBS source do not change. The panel preview draws less
  while an output is open.
- **Adaptive resolution** — when a heavy scene cannot keep up with the display, the output's
  drawing resolution drops a step (to half at most) and rises again after ten calm seconds; MilkDrop,
  trails and particles carry across a step instead of restarting. Measured on an eight-layer scene at
  2560×1600 on a 75 Hz display: 56.4 fps off, 72.4 fps on. On by default, off under Performance;
  never applied to video export or the OBS source.
- **Limit per output** — each display's output can have its own highest resolution and frame rate, so a 4K
  projector and a 1080p monitor can run side by side without sharing the heavier setting.
- **Performance measurement** — under Output, Power and Performance: frame rate, a graph against the frame
  budget, and the processor and graphics card time of every layer and effect, with a warning that names the
  most expensive effect. It measures the open output (or the preview) only while the section is open. The
  graphics card time of 2D canvas layers cannot be read.

---

### Show safety: pre-show check, redundancy and the audio bridge

- **Pre-show Check** (Show category) — displays, audio, each output's frame rate
  against its refresh rate, the files the scene uses (with where they are used and a fix), the
  backup, authority and disk space, refreshed every 3 seconds.
  - Files include timeline video and audio clips (also in timelines kept in the bank) and imported
    fonts. **Search Folder…** finds moved files by name in a folder and its subfolders and relinks
    every reference at once, with undo.
  - **Media Report** lists every video and audio file the show uses with its size, state and where
    it is used; **Collect…** copies them into one folder (clashing names are numbered, nothing is
    overwritten, cancel removes the partial copy) and can switch the references to the copies.
- **Hot standby with two machines** — the backup draws the same picture all the
  time and takes over in about 0.4–0.5 s when the primary's process dies, or after the loss limit (1.5 s) when
  it hangs or the network drops. The screen never goes black; your video switcher picks the output.
  - The backup keeps its own show: the primary's copy lives in a separate area, presets and logos
    are imported one by one, and a versioned **show package** copies presets, logos, MilkDrop
    textures and (if you tick them) every video a scene can show, including layers that are
    switched off — chunked, checksummed, resumable and verified before it is swapped in.
  - Machines on different major versions refuse to pair, so a v3 backup never mirrors a v4 show.
  - **Only the machine with authority drives lights and OSC** (Art-Net, OSC output, OpenRGB,
    Dynamic Lighting); terms that survive a restart, a fenced restart, a red **two masters** alarm,
    a guarded **hand back to primary**, and two-way control with a live preview of the other machine.
  - A **status banner** above every category, an alarm on takeover, beat-grid sync so both machines
    count bars together, and an **OBS fallback address** so the browser source moves to the backup.
  - Pairing with an HMAC challenge in both directions; the secret never travels on the network.
- **Audio bridge** — one machine (or a third device) captures and sends audio,
  analysis and the now-playing track over the LAN, so the primary and the backup analyse the same
  signal; automatic fallback to a local input, LAN discovery, a bridge-only mode with a tray icon,
  and listenable audio scheduled on the shared clock. The bridge has its own window with status,
  sources and settings (name, secret, port, this computer's addresses, start at sign-in), and leaves
  bridge mode from there; switching the mode asks to restart. See [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md).

Setup guide, firewall rules for Windows, macOS and Linux, a show-day checklist and the measured
numbers: **[docs/REDUNDANCY.md](docs/REDUNDANCY.md)**. `npm run failover` runs two real app copies
and checks takeover, output authority, hand-back, a network cut, a hung primary and a double restart.

---

### Phone link (Android)

The SoundVisualizer Android app (from v4.0.1, on the Releases page) can run this computer over the
local network. Turn it on in
**Settings → Control → Phone Link** and pair with the QR code, or with the address and code; both
screens show the same six digits, and every new phone is approved on the computer. Then pick the
computer as the target on the phone:

- **Every editor works on the computer**: scenes, layers, effects, colors, text, and the timeline,
  including its audio lanes.
  Only the changed parts are sent, and the panel stays the only writer, so the phone and the panel
  never overwrite each other. The phone keeps its own theme.
- **Live tab**: preview and program, T-bar and Take, blackout, tap tempo, held momentary effects,
  clip deck, macros, Auto VJ, MilkDrop navigation, timeline transport and a show lock.
- **Audio both ways**: the phone's audio (microphone, music playing on the phone, the in-app player)
  and its track and cover can become the computer's audio input, with fallback to the local input.
  The phone can also draw the computer's look with the computer's audio, show the computer's real
  output, or act as an extra display.
- **PC settings from the phone**: outputs, audio device, recording, export (the song sent from the
  phone), the MilkDrop library, sending videos, logos, lyrics, presets, timeline audio and covers, lighting and power, scene
  transfer in both directions.

Local only, with no cloud and no outside service. Everything after the handshake is encrypted
(ECDH P-256, AES-256-GCM). Turning the link on does not open the stream pages or files to the
network. Phones have access levels (view, control, edit, full), and some things no phone can ever
do: write a file path on the computer, read tokens, or change the link's own security settings.
Protocol and security model: [docs/PHONE-LINK.md](docs/PHONE-LINK.md).

### Privacy and security

- **No account, no telemetry, no analytics.** Settings live in your user folder.
- **One network call of its own**: GitHub's latest-release API for the update check, with no
  identifiers. Set updates to *Off* and there are none.
- **Everything else is off until you turn it on.** What each switch opens:
  - **MCP**: `127.0.0.1` only, with a bearer token.
  - **Stream server**: `127.0.0.1` by default. *Open to local network* listens on every interface.
    With *Token Protection* on, the overlay and the remote need the token in their address; with it
    off, any device on the network that finds the address can open them. Either way the server
    refuses pages from other origins and host names it does not know, and clients
    never receive the tokens in the configuration.
  - **OSC input**: UDP `9000` on every interface, IPv4 and IPv6. Like most OSC software it has no
    password, so any device on the network can send to the mapped addresses.
  - **OSCQuery** (with OSC input): HTTP on every interface, port `17801` by default. It answers
    any origin with the address tree and current values, including scene names and the playing
    track, and the service is announced on the local network over mDNS (UDP `5353`).
  - **OSC output**: sends to `127.0.0.1` unless you enter other targets.
  - **OpenRGB** connects to the SDK server you set (`127.0.0.1` by default). **Art-Net** sends DMX to
    the address you set (the network broadcast address by default).
  - **Redundancy**: the backup connects to the primary's stream server with an HMAC challenge; the
    pairing secret never travels on the network. The optional Art-Net witness listens on UDP `6454`.
  - **Audio bridge**: TCP `8741` (audio, analysis, track) and a signed UDP beacon on `8742`, both
    paired with an HMAC secret in both directions.
  - **HTTP API**: on the MCP server (`127.0.0.1`, the same token and permission mode).
  - **MQTT** connects to the broker you name; commands from it are ignored unless *Accept commands*
    is on.
  - **sACN** sends to the universe's multicast address or the host you set. **WLED** sends to the
    host you set, **WLED Audio Sync** to `239.0.0.1:11988`, and the mDNS search for WLED runs only
    when you press its button.
  - **Art-Net input** listens on `127.0.0.1` unless you choose another address. **Ableton Link**
    sends nothing until you pick it. *Listen only* sends just clock questions to the peers it finds;
    *Join the session* also announces the app on the local network, and changes the session's tempo
    only when you press the button. **DJ network** listens on UDP port 50001 once you pick it and never sends.
  - **Multi-Instance Remote** forwards commands only to the copies you list.
  - **Lyrics lookup** asks only the providers you add; the list starts empty.
- **Converters and generators run offline** — Shadertoy and ISF import, the scene generator, the
  MilkDrop preset generator, lyrics files.
- **The camera is never opened by automation.** MilkDrop presets are compiled without `eval` or
  generated source, and injection tests with known attack strings and malformed files check that
  preset text cannot reach JavaScript.

---

## FAQ

**Is there a music visualizer for Android that works with Spotify or YouTube Music?**
Yes — the CaYaDev SoundVisualizer Android app captures the audio other apps play (Android 10 and later),
so it reacts to Spotify, YouTube Music or any player, and shows the track and synced lyrics. It is
free and open source. See [On your phone](#on-your-phone-android).

**Can my phone control the visuals on my computer?**
Yes. Pair the Android app with the desktop app by QR code over Wi-Fi; the phone becomes a live
remote and editor for the computer's show. See [Phone link](#phone-link-android).

**Is it free?**
Yes. CaYaDev SoundVisualizer is open source under the MIT licence. There is no paid tier, no account and
no watermark.

**Do I need Stereo Mix or a virtual audio cable?**
Not on Windows: system audio is captured straight from the output device. (A cable is only useful the
other way round, to send the visualizer's audio to another program.) On macOS 13 and later,
system audio is captured natively once you allow Screen Recording; BlackHole is only a fallback
(microphones work directly). On Linux, the PulseAudio or
PipeWire monitor source is used automatically.

**Does it work with Spotify, YouTube, Apple Music or a DAW?**
Yes — it visualizes whatever your computer plays. On Windows you can capture one application only
(say, Spotify) and ignore everything else, and Now Playing reads the track title and cover from the
system media session.

**Is there free VJ software for beginners?**
Yes. CaYaDev SoundVisualizer is free VJ software that starts with ready-made templates and Auto VJ, so a
first show needs no setup. When you want more, the Live page has scenes on the F keys, a T-bar,
a beat-quantised clip deck, a timeline, MIDI and OSC.

**How do I add an audio visualizer to a Twitch or YouTube live stream?**
Add CaYaDev SoundVisualizer to OBS as a browser source (a transparent overlay) or through Spout/Syphon.
It reacts to the music on your computer and can show the track title and cover.

**How do I make a music visualizer video for YouTube, Shorts or Spotify Canvas?**
Open the song, pick a template and export: one-click profiles cover YouTube, Shorts and Spotify
Canvas, and the export renders frame by frame, so it does not drop frames on a slow computer.

**Can the visuals drive my RGB lights?**
Yes. On Windows 11 it drives Dynamic Lighting keyboards, mice and strips; it also speaks OpenRGB
and Art-Net, so lights follow the same colors and beats as the screen.

**Can I use it as an OBS overlay?**
Yes. Turn on Streaming Output and add the address as a Browser Source. Transparency works, and OBS
can run on a different computer on the same network. Spout (Windows) and Syphon (macOS) are there for
GPU sharing as well.

**Can it load my MilkDrop presets?**
Yes: single `.milk` files, MilkDrop 3 `.milk2` double presets, ZIP packs, folders, or
a search of your computer. Point the app at a MilkDrop `textures` folder for presets that use images.
No third-party preset pack is bundled; 60 original CaYaDev presets are.

**Is it a Winamp or projectM plugin?**
No. It is a standalone application with its own MilkDrop-compatible engine in WebGL2. It does not
embed projectM or MilkDrop.

**Does it support several monitors and projectors?**
Yes — a full-screen window on every selected display, plus projection mapping, edge blending and
aspect correction for projectors and LED walls.

**Can I make a music video from a track?**
Yes. Video Export renders an audio file to video frame by frame, up to 4K at 60 fps, using the current
scene. It is not a screen recording, so the result does not depend on how fast your computer is.

**Can AI agents control it?**
Yes. Turn on MCP on the Control page and connect Claude Desktop, Codex, Cursor or any
MCP client with the command the setup dialog gives you. Access starts at read-only. The command needs
[Node.js](https://nodejs.org/) LTS on the computer.

**Will it slow my computer down?**
It needs a GPU with WebGL2. Use the frame-rate cap, the background resolution scale and pause on
silence on laptops; the MilkDrop panel shows mesh density and internal resolution.

**Can it be a screen saver?**
There is a Screensaver template group, and the display is kept awake while the visuals run, but the
desktop application does not register itself as an operating-system screen saver. The Android app does
from v4.0.2, as a screensaver and as a live wallpaper.

**How well are macOS and Linux supported?**
Both are built on CI runners and the audio engine loads there. For v4.0.1 the macOS version ran on a
real Mac (M2 Pro, macOS 27.2.1, from source) and its system and per-app audio were measured there; the
installed `.dmg` was not. The Linux `.deb` ran on Ubuntu 24.04 in a virtual
machine. Windows is where everything is measured. Reports from Mac and Linux users are very
welcome.

**My video freezes in full screen or in Spout, or an iPhone video will not play.**
Videos are decoded on the CPU by default, which keeps them smooth in full screen and in the
Spout/Syphon feed. HEVC/H.265 files (common from phones) can only be decoded in
hardware: turn on Settings → Application → Hardware Video Decoding and restart the app.

**Is my data sent anywhere?**
No. See [Privacy and security](#privacy-and-security).

---

## MilkDrop engine notes

The engine's fidelity work, measured preset by preset. MilkDrop Fidelity is on by default; switching
it off restores the engine's earlier look.

- **The preset language actually runs** — tokeniser, parser, and compilation to JavaScript
  closures. `per_frame` and `per_pixel` equations drive a real warp mesh with feedback, including
  `megabuf`/`gmegabuf`, `loop`, `while`, `exec2`/`exec3` and compound assignment.
- **Measured against 10,347 real presets** from the projectM original and cream-of-the-crop packs:
  every one loads and runs, 10,344 of them with no skipped statement at all.
- **`.milk` import**, including multi-file packs with per-file compile errors reported.
- **60 CaYaDev MilkDrop presets of our own ship with the application.** They were written here, so the engine shows what it does before you import a pack of your own. They join auto
  advance like any other preset. The pictures on this page are rendered from them.
- **The CaYaDev MilkDrop Presets** ([`presets/original`](presets/original), CC BY 4.0) are those built-in files: shader presets written from scratch, MilkDrop 2 and MilkDrop 3. The folder README lists the checks each
  one passed; the zip on each release holds the same files.
- **No preset text is copied into generated code.** There is no `eval` and no generated source:
  each node becomes a closure, identifiers become pool indices, and function names are resolved
  against a fixed table at compile time.
- **The HLSL warp and composite shaders are translated to GLSL and run on the GPU.** Measured in a
  real WebGL2 context over the 10,332-preset corpus: **all 16,346 shader stages compile**, and every
  one of the 8,485 presets that carries a shader has every stage clean. A separate harness renders each preset and reads the pixels back,
  because a shader that compiles can still draw black: **~98% produce a live image.** The seeded slice resolves to about a preset either way: the harness deliberately carries the feedback buffer between presets, so one preset sitting on a class threshold can move the last digit without anything in the engine changing. Both
  harnesses are in `scripts/`, so the numbers can be reproduced rather than believed.
- **The picture uses MilkDrop's own values, not an approximation of them.** Each of these was found
  by diffing the corpus against what the engine actually reads, and each is measured: two header
  settings never reached the equations at all (`fZoomExponent` and `fWaveParam`, one of which
  66.6% of presets rely on); the warp mesh ran in a vertically mirrored space, so `dy`, `cy` and the
  direction of rotation were flipped (48.8% use `dy` or `cy`); the warp ripple used invented
  constants and ignored `fWarpScale` and `fWarpAnimSpeed` (79.9% and 44.0%); the waveform ignored
  `fWaveSmoothing` (79.0%), a custom wave's own `smoothing`, and `bModWaveAlphaByVolume` (38.9%);
  and the outer/inner borders (37.8%) and the centre darkening (6.9%) were never drawn at all.
  A **MilkDrop Fidelity** switch restores the engine's earlier look.
- **The mesh transform is MilkDrop's own, read from MilkDrop 2's source.** `rad` is left
  unnormalised as MilkDrop leaves it, `ang` keeps its `(-π, π]` range with the centre node pinned,
  aspect is applied at the start of the transform and undone at the end so a circle stays a circle
  on a wide screen, and the steps run in MilkDrop's order — zoom about the centre of the screen,
  then stretch, warp, rotate, translate. `aspectx` and `aspecty` were swapped, so a preset
  correcting for a wide screen corrected the wrong axis. The blurred copy is darkened at its edges
  (`b1ed`, 68.6% ask for it), and a custom wave is drawn at MilkDrop's amplitude and reads the
  spectrum when it asks for the spectrum (23.2% do).
- **Presets without a shader of their own look as they do in MilkDrop 2.** MilkDrop picks a preset's
  warp and composite shaders by the file's version, not by whether shader text is present, and
  draws the rest with a fixed pipeline built from blend passes. Checked against MilkDrop 2's source
  and the original D3D9 code: brighten there is `1−(1−c)²` and solarize `2c(1−c)`, not the
  `sqrt(c)` and `4c(1−c)` the engine used (410 and 83 presets of a 10,332-preset corpus turn them
  on); echo orientation is `(int)x % 4`; gamma below 1 is ignored while echo is on; and when two
  presets whose echoes point different ways blend, the echo fades out and back in instead of
  flipping. A preset that leaves out its decay or gamma gets MilkDrop's 0.98 and 2.0 instead of 0,
  and so do the other values it leaves out — down to MilkDrop's quirk of reading a missing wave
  colour as 0; a rotation centre of 0 stays in the corner. The values MilkDrop keeps out of the
  equations (wave scale and smoothing, the volume fade, warp speed and scale) come from the file as
  they do there, so a wave scale of 0 flattens the wave (102 presets of the corpus). Rendered
  through the engine, every case matches MilkDrop's formula within 2/255.
- **Preset files are read the way MilkDrop reads them.** With fidelity on, keys are case-sensitive,
  a key written twice takes the value MilkDrop finds (usually the first), numbered code ends at the
  first missing number, integer settings drop their fractions, and equation lines are glued the way
  MilkDrop glues them, `\\` comments included. 32 presets of the corpus read differently; with
  fidelity off the old parser stays.
- **Equations run by MilkDrop 2's compiler rules.** With fidelity on, truth and equality tests use
  its 0.00001 tolerance, `%` works on whole numbers without sign, `&` and `|` on 64-bit integers,
  `megabuf` and `gmegabuf` indices are rounded and bounded the way it does, `rand(n)` returns a
  real number (5,361 corpus presets call it), and the compiler's internal names such as `_aboeq`
  run. With fidelity off nothing changes.
- **Each block keeps MilkDrop's own variables.** With fidelity on, per-pixel code and a wave's
  per-point code run in their own variable space the way MilkDrop's separate machines do: they see
  only what MilkDrop hands them (time, audio, the mesh size, q1..q32 and for waves t1..t8), keep
  their own variables and `megabuf`, and nothing they write leaks back. `reg00`..`reg99` are
  shared by every block and preset, so shapes now see the random values init leaves there, and
  `loop`/`while` stop at MilkDrop's 1,048,576 turns a call.
- **Composite shaders get the hue colour MilkDrop gives them.** MilkDrop passes every composite
  shader four slowly drifting corner colours as `hue_shader`, whatever the preset's `fShader`
  says; `fShader` only scales them on the fixed pipeline. The engine applied `fShader` to shaders
  too, so about 950 presets of the corpus drew without their colour or with part of it, and the
  corners were mirrored top to bottom. On the fixed pipeline the colour now goes through MilkDrop's
  own draw passes, the wraparound of out-of-range colours included.
- **Textured shapes, motion vectors, rotation matrices, mesh density, internal resolution scale,
  mouse input and preset transitions** are all implemented, and each sampler is read with the
  filtering and wrapping its name asks for (`sampler_pw_main` is point-sampled, `sampler_fc_main` is
  filtered and clamped — 22.7% of presets read one texture through two different prefixes).
- **User textures load from your own texture folder.** 16.9% of presets ask for an image by name —
  `sampler_worms` looks for `worms.jpg`. Preset packs do not ship these files, so point
  MilkDrop › Texture Pack at the `textures` folder of a MilkDrop installation. Without one the
  preset still runs, with noise in place of that texture. The textures load wherever the preset is
  drawn: the visualizer windows, the panel's live preview, the web overlay — which fetches each
  image by name from the stream server, behind its token, and is sent a short digest of the folder
  rather than its path — and video export, which waits for a texture before drawing the next frame,
  so the same job still gives the same video.
- **Flash limiting holds on every screen.** On by default, it limits how fast the picture's mean
  brightness may change, at WCAG 2.3.1's general-flash value: 0.10 of relative luminance per frame
  at 30 fps, the frame step it was measured at. The limit used to be per frame, so a faster display
  let flashes through faster — measured with a preset that flips between black and white three
  times a second, the swing per cycle was 0.714 in the panel's 45 fps preview but 1.000 on a 74 Hz
  display, the flash untouched. It is now held per second: 0.43–0.49 in the preview, in 60 Hz and
  74 Hz windows, in a 35 fps window and on the web overlay alike.
- **MilkDrop follows the system's reduce-motion setting.** When the operating system asks for
  reduced motion (on Windows, *Animation effects* turned off under Accessibility › Visual effects),
  the flash limiter stays on even if it was turned off, loud moments no longer hard-cut, and every
  change blends over 5 seconds. Auto advance plans with that longer blend, so a preset is still
  shown in full for the time you set. A manual *Cut now* still cuts. The MilkDrop panel says
  whether it is on and why, and *Reduce Motion* overrides it either way: *Always*, or *Off* even
  when the system asks. Each screen reads its own system — a web overlay on another machine follows
  that machine — and video export follows only *Always*, so a video never depends on the machine
  that made it. Checked in an isolated copy with the setting emulated in the browser engine; the
  system's own setting was left alone.
- **A lost GPU context comes back.** A driver reset or a GPU process crash takes every WebGL object
  with it, and MilkDrop stayed black until the application was restarted: nothing in the code
  listened for it. The engine now holds the loss, asks the browser for the context back and rebuilds
  its programs, textures and buffers on the same canvas when it arrives; if it does not arrive
  within three seconds — a browser that gave up, or a context lost by hand — it starts again on a
  fresh canvas. The running preset survives either way: the same object, the same equation state and
  the same clock, so it carries on from where it stopped instead of restarting. What cannot come
  back is the feedback buffer's content, which lived in GPU memory, so the picture flows again from
  black. Chromium's habit of blocking 3D for a page whose GPU process crashed is turned off, because
  that block would leave the recovery with nowhere to go. The GPU self-test loses the context on the
  running engine both ways and checks that frames, pixels and the preset's own state come back.
- **So does every other GPU surface.** A real GPU reset takes every context at once, so MilkDrop
  coming back was not enough while the gradient background, the 3D geometry mode, the shader modes,
  the effect chains and projection mapping stayed black. None of them carries feedback or built-up
  state, so each now reports a lost context and its owner builds a fresh one with the same settings:
  a layer is rebuilt in place, in the same position and with the same blend, opacity and z-order;
  the effect chain keeps its effects. A surface is rebuilt at most every two seconds, so a GPU that
  is still restarting does not get a new canvas every frame. The GPU self-test loses the context of
  a gradient background and of the effect chain on the running stage and checks both come back with
  a picture (brightest sample 175 and 206 of 255, the same as before the loss).
- **Preset transitions are MilkDrop's dual pipeline.** The previous preset does not stop when a new
  one loads: it keeps its own object, its own compiled shaders and its own clock, and both presets
  run their frame and vertex equations every frame. The two warp meshes are blended per node along a
  ramp — a directional wipe, a plasma or a radial sweep, picked at random as MilkDrop picks it — so
  one part of the screen turns over before another, and the same ramp is the per-node alpha the two
  presets' shaders are drawn with. There is still **one** feedback buffer and one blur chain, which
  is what MilkDrop has. Values that do not move pixels (decay, wave and border colours, blur ranges,
  gamma) are blended numerically on a cosine curve; the boolean ones snap. *Approximate:* if the two
  presets use different waveform modes, MilkDrop morphs one shape into the other; here the new
  preset's mode is shown for the transition.
- **What a transition costs, measured.** Running two presets is close to exactly twice the work, so
  the default is only defensible with a number behind it. At 1280×720 against a 60 fps budget of
  16.67 ms, the median frame goes 2.70 ms → 5.20 ms at the default mesh of 64 (**31% of the
  budget**), 0.90 → 1.70 ms at mesh 32, and 5.80 → 11.10 ms at the densest mesh of 96 (67%).
  Separately, the first frame of *any* preset change compiles the new preset's shaders — 9.10 ms at
  mesh 64 with a hard cut, 12.10 ms with a transition; at mesh 96 that one frame goes 12.00 → 18.00
  ms and drops a frame. So the default is 1.7s, MilkDrop's own `fBlendTimeUser`, and automatic
  preset advance stays off by default, which means a transition only ever runs when you ask for one.
- **A preset change no longer stalls the frame.** Measured across 900 presets at 1280×720, the
  frame that loaded a preset ran a median 17 ms and at worst ~119 ms over its neighbours, and six
  changes in ten dropped a frame that would otherwise have held — nine tenths of it the GPU compiling
  the new shaders while the frame waited. Where the driver offers `KHR_parallel_shader_compile` the
  compile now runs in the background and the running preset keeps drawing; the change, transition
  included, starts once the new programs are ready, a median two or three frames later. With auto
  advance the next preset is chosen a second early and compiled in advance, so the change still
  lands on time — on the bar in bar mode — and the other screens prepare the same one. At the
  default mesh the changes that drop a frame fell from 61.9% to 4.9% with a hard cut and from 61.7%
  to 8.1% with a transition. Video export still waits for each compile, so the frame a preset
  appears on never depends on the machine.
- **A new track can bring the next preset.** Next to auto advance, *On Track Change* moves to the
  next preset — in the chosen order, random included — when Now Playing sees a new track. It works
  with the timer off, the lock stops it too, and only the leading screen picks, so every screen
  changes together. The track already playing when the app opens does not count, nor does the gap
  between two tracks.
- **Favourites, tags and search by author.** Star presets in the MilkDrop panel's list, or the one
  on screen with *Favourite* (also from a MIDI or OSC mapping), and give them tags of your own.
  Search matches the name, the author and the tags. MilkDrop names are mostly "Author - Title", so
  `author:geiss` (or `yazar:`) finds Geiss's presets but not a title that mentions him, and `#calm`
  finds a tag. *Show* narrows the list to favourites or one tag, *Author* to one author. *Pool*
  limits auto advance — the timer, hard cuts and track changes — to favourites or one tag, while Previous,
  Next, Random and the list still reach every preset. Favourites and tags live in the settings next to
  your ratings, not in the preset files, and a pack carries all three: *Pack What Is Shown* writes
  the presets in view with them, and importing the pack attaches them to the new copies. Checked in
  an isolated copy: with the pool set to three favourites, the visualizer window went round those
  three and nothing else.
- **Large preset libraries stay light.** Every save or delete used to re-read every preset file
  and send the whole list, sources included, to the panel, each window and every web client. With
  the 10,347 presets of a full MilkDrop library (116 MB) one delete held the app for about 2.4
  seconds and the panel used 631 MB. Presets are now read once and kept; a change sends only what
  changed. At the same size a save now takes 91 ms and the panel uses 273 MB. Deleting or adding
  MilkDrop presets no longer restarts the MilkDrop picture on screen. Web clients get MilkDrop
  presets without their sources (271 KB instead of about 30 MB for 2,000 presets), and the web
  overlay fetches the source of a preset only when it is about to draw it.
- **Import a whole MilkDrop library.** *Import from ZIP Pack*, *Import from Folder* and *Search This
  Computer* in the MilkDrop panel bring in a library in one go: nested folders, the pack's
  textures, and — if you want — the pack's category folders as tags. Nothing is copied until you
  have seen what will be added (presets, textures, MB, and what will be skipped: MilkDrop 3's
  `.milk2` double presets, oversized files, encrypted ZIP entries) and confirmed. Presets with the
  same name and content are skipped, so importing a pack twice adds nothing. Textures go into the
  app's own folder and are looked up after the texture folder you chose, so a pack's
  `sampler_worms` works without choosing a folder. The search looks in the usual Winamp,
  foobar2000 and projectM folders and in Downloads, Desktop, Music and Documents, wherever the
  system keeps them, and stops after a few seconds; a library it could not finish counting is
  scanned in full before you are asked. No preset pack ships with the app. Measured with real
  packs: a 9,795-preset folder was scanned in 1.1 s and imported in 6.2 s, and importing it again
  added nothing.
- **Preset thumbnails.** The MilkDrop panel's list has a *Grid* layout: every preset shows a small
  picture of itself, so a preset can be found by its look. Each thumbnail is drawn once in the
  background — the first two seconds of the preset with the demo sound, from a black screen — kept
  in the app's data, and drawn again when the preset or a texture it uses changes. Only the
  presets you scroll to are drawn. A visualizer window drawing MilkDrop at the same time barely
  noticed: none of its frames took longer than 27 ms. Found while building this: when another
  MilkDrop window was drawing and the computer was busy, a MilkDrop picture that had just set up its
  buffers (a new window, a resize, a thumbnail, a video export) could start from the other window's
  picture. Buffers now start from zeros.
- **A preset generator of our own.** *Studio → MilkDrop Preset Generator* writes an original
  MilkDrop preset from four sliders — energy, warmth, density and motion — and a seed. It runs
  offline, and every motion, wave, shape and shader pattern it uses was written for this app: no
  line of it longer than 30 characters appears in a 10,332-preset corpus. The preset loads straight
  away as a preview without being saved; *Save to Library* keeps it. Moving a slider keeps the
  seed, so you get the same preset with more energy or warmer colours rather than a different one,
  and a code such as `72-15-60-88-2n9c` brings the same preset back. Nothing in a generated preset
  flashes: its colours stay in range at any volume, and invert, solarize and brighten are never
  used. Measured on 200 generated presets with silence, the demo sound and a loud bass line: every
  shader compiled, and none went black, washed out to white, flashed more than twice a second or
  froze.
- **Mash-ups from your library.** The same card builds a preset out of pieces of the presets you
  already have: the look (decay, echo, gamma, the main wave), the motion equations, the custom
  waves, the custom shapes, the warp shader and the composite shader — each taken whole from one
  preset and copied line for line. *New Mash-up* draws every part at random from the presets the
  MilkDrop panel's list shows, so its search and filter apply, and only from presets that have that
  part. A single part can be drawn again, or all six can start from the preset on screen; the arrows step
  back through earlier mash-ups, and *Save to Library* keeps one. A mash-up inherits its donors'
  looks, so it can come out brighter or darker than any of them. Checked on a 10,332-preset corpus:
  a mash-up of one preset is that preset again, and in 5,000 random mash-ups every part was
  exactly its donor's. 300 random mash-ups ran in the engine without a single shader failure.
- **An editor for presets.** *Studio → MilkDrop Preset Editor* opens the preset on screen: frame and
  pixel equations, custom waves and shapes, the warp and composite shaders and the main values each
  have a tab, and a change shows in the running picture a moment after you stop typing. Errors point
  at the preset's own line (`per_frame_14`) with its own text, not at generated code; shaders are
  compiled as you type. Sliders for zoom, warp, rotation, decay and echo say when the preset's
  equations rewrite the value every frame. The original is never changed: *Save as a New Preset*
  keeps your version, and only what you changed is written — the rest of the file keeps its bytes.
- **MilkDrop 2 and MilkDrop 3 rules.** A *Preset Format* setting — Automatic, MilkDrop 2 or
  MilkDrop 3 — picks whose file rules a preset is read with: MilkDrop 3's 16 custom waves and shapes
  and q1–q64, or MilkDrop 2's four and q1–q32. Automatic reads a preset with MilkDrop 3 rules when
  it uses those extensions, and the panel names them. MilkDrop 3's hard-cut modes 1–6 are offered
  with its thresholds and delays. Its `.milk2` double presets load as a frozen blend of their two
  presets. Its new waveforms, new transitions and `get_fft` in shaders are not here yet: nothing
  describes how they behave.
- **Sprites from `milk_img.ini`.** MilkDrop 2 draws images of your own over the picture during a
  show: each one is defined in `milk_img.ini` with an image, code that runs once and code that
  runs every frame, and launched by number. Choose the file in the MilkDrop panel and launch from
  its list, from a MIDI or OSC mapping, or with MilkDrop's own keys in the visualizer window — K
  and two digits launch, SHIFT+K and two digits remove that number, DELETE removes the newest. Up
  to 16 run at once; the five blend modes, the colour key, tiling, flipping and `burn` (the sprite
  leaves its image in the feedback and flows with the preset) follow MilkDrop 2's source. Every
  screen shows the same sprite, `rand` included: the launch carries its seed. Measured in an
  isolated copy with three displays, the web output, Spout and the panel preview: all six drew the
  probe image at every sample point, a sprite placed with `rand` sat at the same x/y on all of
  them, and a burnt sprite's image stayed where the sprite was after it died. Sprites are a live
  tool and are not part of video export.
- **Auto advance advances.** The panel's Auto Advance slider had been there since the engine landed
  and nothing ever read it: set to two seconds, the same preset stayed on screen (measured in the
  running app — nine seconds, no change). It now moves on every *n* seconds, in order or at random,
  and random never picks the preset already showing, since a "transition" to the same preset changes
  nothing on screen. The visualizer does the switching on its own frame clock, so it keeps going
  while the panel is closed or covered, and the preset it moves to is not written into the settings
  file, which is rewritten in full on every change. The panel's Loaded Preset row shows what is on
  screen, and the panel preview follows the visualizer instead of running a sequence of its own.
- **Preset timing is MilkDrop 2's.** Three things MilkDrop 2 does around auto advance were missing,
  and now follow its source. The next change comes after the transition time, the interval and a
  random extra of up to *n* seconds, drawn once per preset (MilkDrop's own default is 16 s plus up
  to 10 s; ours adds nothing unless asked). A lock stops auto advance and hard cuts, and releasing
  it carries on with the time that was left. And a hard cut — off by default, as in MilkDrop —
  changes preset with no blend when bass, mid and treble, each against its own long average,
  together pass three times a threshold; the threshold doubles on each cut and then falls back, so
  a run of bursts is not a run of cuts. MilkDrop calls that fall-back a 60-second half-life, but its
  coefficient is 2·ln 2, so the excess actually halves in 30 s; the formula is kept as it is, so a
  preset cuts as often here as it does there. A preset's `progress` now means what it means in
  MilkDrop — how far through its scheduled life the preset is — instead of a ten-second sawtooth.
  10 of the 23 corpus presets that read it use `above(progress, 0.99)` to fade out just before a
  change, and the sawtooth made them fade every ten seconds; with auto advance off there is no
  scheduled change and `progress` stays at 0, as it does in MilkDrop for a locked preset.
- **Ratings and a history, as MilkDrop keeps them.** Every preset carries a rating in its own file
  (`fRating`, 3 when it is missing), and MilkDrop draws its random order from the cumulative
  distribution of those ratings: a preset rated 1 comes up a fifth as often as one rated 5, and one
  rated 0 never comes up on its own. Random order now works the same way — on by default, as in
  MilkDrop, with a switch — and the panel shows the rating you gave the preset on screen as stars you
  can change; a preset you have not rated shows none, while random order keeps weighting it by its
  own file's rating. Your rating goes into the settings rather than into the preset, because saving a preset
  re-sends the whole library, sources included, to every window. Previous and Next now walk the history of
  what was actually shown, including what auto advance and hard cuts picked, instead of stepping
  through the list from the preset you last clicked; the history keeps MilkDrop's 64 steps. One
  difference is deliberate: after going back, a new preset drops the forward part, as a browser
  does, where MilkDrop's auto advance would replay it — the history lives in the panel and the pick
  is made in the visualizer.
- **MilkDrop on MIDI and OSC.** Controllers could drive the rest of the application but nothing in
  MilkDrop. They now have seven MilkDrop actions — next, previous, random, cut now (MilkDrop's H:
  the next preset with no blend), lock, rating up and rating down — which run the panel's own code,
  so the history, the rating weights and the lock behave the same from a controller; and six
  settings: transition time, auto-advance interval, random spread, hard-cut threshold, mesh density
  and internal resolution. The last two only ever take the panel's own values: a knob's travel is
  split into equal steps, because every value in between would rebuild the mesh or the frame
  buffers.
- **Preset changes on the bar.** Auto advance can count bars instead of seconds: every *n* bars, the
  preset changes on the first beat of a bar, and the transition is rounded to whole beats so it
  also ends on a beat (1.7 s at 120 BPM becomes three beats, 1.5 s). The tempo is estimated from
  the visualizer's own audio, not the panel's — the panel's loop stops while the visualizer covers
  it, which is why auto advance runs in the visualizer in the first place — and the BPM lock and
  tap tempo are the ones in Tempo & Auto VJ, so there is one tempo lock in the application, not
  two. With no tempo to be found the change falls back to time the way Auto VJ does, every twice
  as many seconds as bars and at least every 4 s, and the panel says so; otherwise it shows the
  visualizer's BPM and bar count.
- **Every screen shows the same preset.** With auto advance or hard cuts on, each visualizer
  window, the Spout/Syphon output and the web overlay ran a sequence of its own, so random order
  put a different preset on every screen — and even the same preset differed, since its four
  `rand_preset` numbers and the transition's pattern were drawn separately in each. Now one engine
  picks — the first visualizer window, else the Spout/Syphon window, else the panel preview — and
  the others show its pick with the same seed, so the same `rand_preset` and the same transition.
  Measured across three windows, Spout, the web overlay and the preview with random order every
  2 s: all six agreed on the preset in 58 of 60 samples, the other two falling on a switch, and
  presets that draw `rand_preset` as a flat colour matched to the pixel; before, the six showed 5.7
  different pictures per sample on average. MilkDrop › Displays › Each display picks its own brings
  back separate sequences. Randomness drawn every frame (`rand_frame`) still differs from screen to
  screen.
- **The lights can take MilkDrop's colors.** The lights could follow the background or the theme,
  not what MilkDrop draws. A new color source, MilkDrop picture (live) — in Lighting › Color Source
  or straight from the MilkDrop panel — reads the current frame about 30 times a second: shrunk to
  64×16 and cut into eight slices from left to right, each slice's color weighted by brightness so
  a small bright detail on a dark background still counts, its hue kept and its brightness left to
  the lighting mode. Dynamic Lighting, OpenRGB and Art-Net all take it, and OpenRGB now uses the
  sampled palette the same way Dynamic Lighting does, where it used to draw the configured
  gradient. Measured over Art-Net with a picture red on the left and blue on the right: the first
  four of eight fixtures red and the last four blue, where before all eight showed the fallback
  color; the window ran at 75.2 Hz with the sampling and 75.0 Hz without.
- **A MilkDrop layer survives scene transitions.** A scene transition used to build every layer of
  the arriving scene from scratch, which for MilkDrop means the preset restarting, its feedback trail
  vanishing and auto advance falling back to the preset you picked by hand. The dynamic colour theme
  changes the palette on every track and the palette counts as a scene change, so with both switched
  on this happened on every track — for colours MilkDrop never reads. The layer now stays in the
  arriving scene and the leaving one shows the same canvas through a proxy, so MilkDrop keeps
  running while the layers around it cross-fade. Measured in the running app, one run, the same
  palette change: without the fix a new instance appeared on the hand-picked preset, with it the same
  instance kept the preset it was showing.
- **Presets hear the music the way MilkDrop hears it.** MilkDrop computes `bass`, `mid`, `treb` and
  their `_att` versions with a chain of its own, and presets are written against how that chain
  behaves. We were deriving them from the visualizer's bands — smoothed twice and divided by a
  six-second average — and, fed the same synthetic drum track, that put `bass` *lower* just after a
  kick than between kicks (0.93×, where MilkDrop gives 2.45×), while the `_att` values did not rise
  on a hit at all. With MilkDrop Fidelity on, all six now come from MilkDrop's own chain: the newest
  576 samples, a Hann-windowed 1024-point FFT with MilkDrop's equaliser, three bands summed across
  the lower half of the spectrum, a fast asymmetric average for `_att` and a four-second one to
  divide by. It matches an independent reference implementation to within 3.2e-6. Two differences
  are deliberate and measured: the averages start from the first frame that has sound in it rather
  than from zero (MilkDrop's own start throws every value to about 250 for a moment when the layer
  was created in silence), and values are capped at 30 — on the test track the music itself peaks
  at 11.2 and a drop after an eight-second breakdown at 18.6, so the cap only touches the first
  frames back from a long silence, where MilkDrop reaches 234. The Sensitivity slider still scales
  how far the values move away from 1: its default of 0.7 is 30% less than MilkDrop, 1 is MilkDrop.
- **The per-frame variables reset every frame, as MilkDrop resets them.** MilkDrop re-seeds every
  built-in per-frame variable from the preset file before `per_frame` runs and returns `q1..q32` to
  what `per_frame_init` left. Our pool persisted instead, so `q1 = q1 + x` — written by 19.5% of the
  corpus — grew without bound instead of giving the same answer each frame. Preset authors' own
  variables still persist, as they do in MilkDrop.
- **`vol` and `vol_att` are what MilkDrop hands a shader, bug included.** MilkDrop's shader header
  makes them the fourth component of the bass/mid/treb constants, and the line that fills it reads
  `0.3333f * (imm_rel[0], imm_rel[1], imm_rel[2])` — a comma operator, so the value is a third of
  `treb`, not the average of the three bands the engine passed. 96 presets (0.93%) read them in a
  shader and were tuned against MilkDrop's value. In the equations MilkDrop has no `vol` at all, and
  a custom wave or shape sees only the inputs MilkDrop registers for it: the engine also copied
  `vol`, `vol_att`, the mesh size, the aspect pair and the pixel size into every wave and shape. Run
  through the equations with the switch on and off, 19 presets (0.18%) draw a wave or shape
  differently, all for one reason — the per-frame code assigns `vol` as its own variable and a shape
  reads it, where MilkDrop gives that shape its own zero. Both follow the MilkDrop Fidelity switch.
- **A spectrum wave gets MilkDrop's spectrum at MilkDrop's scale.** The `0.15` multiplier in
  MilkDrop was chosen for the magnitude its own FFT produces, so a normalised 0..1 array draws the
  right shape at the wrong size. The chain is rebuilt from the source: ±128 sample units, the
  two-tap damping, a 576-point Hann envelope, an unnormalised 1024-point FFT and the
  `-0.02·ln((512-i)/512)` equaliser, over the newest 576 samples as MilkDrop takes them — it had
  been reading the oldest 576 of the 2048-sample buffer, about 30 ms behind the sound.
  *Approximate:* the bin-to-frequency axis, because our samples arrive at the AudioContext rate
  rather than MilkDrop's.
- **Waves read the newest audio, from both channels, aligned the way MilkDrop aligns them.** The
  default and custom waves were reading the oldest 576 samples of the 2048-sample buffer, about
  30 ms behind the sound, with the same mono buffer 128 samples further on standing in for the
  right channel. With MilkDrop Fidelity on, each channel's newest 576 samples now go through
  MilkDrop's alignment: the window is compared with the previous frame's, coarse to fine over six
  halvings, and shifted by up to 95 samples, so a steady tone stands still on screen instead of
  starting wherever the window happened to fall. The 96 samples past the 480 that are drawn are
  zeroed, as MilkDrop does, and the default wave's vertex counts start from those 480 rather
  than 512. A spectrum wave's two values are now the left and right spectra. A third of the
  corpus (33.1%) has a custom wave with more than 480 samples, which in MilkDrop reads before the
  start of its array; where that read lands on the other channel it is reproduced exactly, and
  beyond both channels it reads zero.

---

## Building and distribution

```bash
npm run icons
```

```bash
npm run dist:win
```

```bash
npm run dist:mac:arm64
```

```bash
npm run dist:linux
```

| Platform | Output | Built on |
|----------|--------|----------|
| Windows | `CAYADEV Visualizer Setup ….exe` (installer), `…-portable.exe` | Windows |
| macOS | `….dmg` and `….zip` (the `.app` inside) — Apple Silicon | macOS |
| Linux | `….AppImage` and `….deb` — x64 | Linux |

**Every platform builds on itself.** `audify` is a native module and **cannot be cross-compiled**: a
macOS package produced on Windows shows the interface but captures no audio. The GitHub Actions
workflow therefore builds macOS on `macos-latest` and Linux on `ubuntu-latest`. Windows is built
locally instead of in CI, because the installer registers the Dynamic Lighting identity and that
needs a certificate the runner does not have — a CI-built installer would be a different product.

### macOS first launch

The app needs **macOS 13 Ventura or later**, because Electron 44 dropped macOS 12.

**macOS packages are unsigned** and not notarised. macOS quarantines unsigned downloads and reports
them as *damaged and can’t be opened*; right-clicking and choosing **Open** does not clear that on
macOS 15 or later. Drag the app to Applications and remove the flag once:

```bash
xattr -dr com.apple.quarantine "/Applications/CaYaDev SoundVisualizer.app"
```

Coming from 4.0.0? The Mac app is now called **CaYaDev SoundVisualizer**; drag the old
**CAYADEV Visualizer** from Applications to the Trash. Settings and libraries are kept.

It then opens normally every time. To capture system audio, allow **Screen Recording** when asked
(or in System Settings › Privacy & Security). A virtual device such as **BlackHole** is only needed
as a fallback.

**Linux** needs PulseAudio or PipeWire. The `.deb` declares `libpulse0` among its dependencies; the
AppImage expects the same library to already be present. With **Default** selected, the app asks the
audio server for the default output and listens to that output's monitor; when you switch output
(headphones, HDMI, USB) capture follows it. PipeWire needs its PulseAudio layer (`pipewire-pulse`). When
this cannot work, Fix Sound Problems names the reason for that machine.

### Publishing the files to a release

The description next to each file in a release's asset list is written with
`gh release upload file#label`. The table lives in a script:

```bash
npm run release:assets -- v3.1.3 --dir=<the folder CI artifacts were downloaded into>
```

It looks for every expected file in `dist/` and in the folders given with `--dir`, refuses to upload
anything unless all of them are present, and re-reads the release afterwards to confirm each label
was written. Add `--dry-run` to see what would be uploaded, `--check` to audit a published release,
and `--partial` when a partial upload really is intended.

### Regenerating the screenshots

```bash
npm start -- --shots
```

Renders every panel, scene, clip and mode sheet on this page into `docs/screenshots/`, in English,
from a synthetic signal. It never captures real audio, never opens the camera, never writes your
settings, and uses typed-in track details rather than whatever is playing. `--only=<name>` limits it
to matching files (`--only=panel-` for the panel pages). The panel pages show a demo show: the eight
example scenes, a timeline, a clip deck, an effect chain and named macros; the phone remote is
captured from the app's own streaming server. The Scene page clip at the top (`showcase-scene.webp`)
has a demo scene of its own and is recorded from the panel's paint stream once the preset thumbnails
on the shelf are drawn. Panel PNGs are palette-quantized with dithering
(about a quarter of the size, mean difference under 3 levels).

---

## Tests

```bash
npm test
```

```bash
npm start -- --smoke
```

**5734 unit tests, all passing.** They are written to check answers, not to exercise lines:

_The count is the runner's total (`# tests`). A few tests depend on the environment (a git checkout, Node 22's built-in WebSocket, the electron-builder schema); where that is missing they are reported as skipped, not passed, so `pass + skipped` always equals this number and the skipped count may be 0 on one machine and 1–4 on another._

- **Formulas** are checked against values derived by hand from their definitions — Viviani's curve
  staying on its sphere, the torus tube radius, Chladni's m↔n antisymmetry, every attractor staying
  bounded and landing inside the view volume.
- **Tempo** is measured against synthetic signals of known BPM (90/120/128/140/174 →
  89.8/120.4/127.9/140.0/173.7).
- **Analysis** is tested against signals with known answers: a known chord must come back as that
  chord, a 220 Hz tone as 220 Hz.
- **Art-Net** is verified byte by byte against the ArtDMX header.
- **Config migration** loads 1.3 and 2.0 settings files without losing a value.
- **Injection and malformed-input tests** on the preset and pack loaders assert that no MilkDrop
  preset can smuggle JavaScript.
- **MCP coverage** fails when a new setting or feature is added without a matching tool or path rule.

**The GPU self-test** runs the real application on a real GPU. It draws every registered visualizer
mode and background and checks that each one builds its canvas and that shader-based modes compiled;
measures that every effect and every 3D formula leaves a non-blank picture; compiles every built-in
Studio shader; loses and restores the WebGL context of MilkDrop, the gradient background and the
effect chain; loads the OBS overlay from the real stream server; switches the interface to English
and scans for untranslated strings; and asserts that automation never opens the camera.

CI runs the unit tests on Windows and Ubuntu with Node 20 and 22 on every pull request.

### Performance benchmark

```bash
npm run bench
```

The benchmark measures the frame time of every visualizer, background and post effect in the real
visualizer page, with vsync on as in the app and the same synthetic audio every time. It never
touches your settings or lights. `--soak=<minutes>` adds a long switching run that samples the frame
rate and the JavaScript heap each minute. On the reference laptop (Ryzen 9 8940HX, RTX 5070 Laptop,
75 Hz), 136 of the 139 scenes that draw without user content hold the refresh rate (95% of 75 Hz)
at 1920×1080; Wave Field (39 fps), Voronoi (63) and Wave Interference (71) do not. A 10-minute
switching run stayed at 73–75 fps with a flat 6–8 MB heap. How it works, its options and the full
tables are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md).

### Live and export parity

```bash
npm run parity
```

The live window composites layers with CSS, while video export composites the same layers on one
canvas. The parity check opens the real visualizer page and draws each case once with a fixed audio
frame and clock. It then composites the same layer canvases the way the exporter does and compares
the two pictures pixel by pixel. There are 24 cases: broadcast layouts, opacity and transforms, the bar floor reflection,
every blend mode, a mask, the A/B crossfade, and reveal animations caught midway. `--shots=<folder>`
writes the live, export and difference images.

---

## Project structure

```
src/
  main/        Electron main process: windows, audio capture, IPC, stream and MCP servers
  admin/       Control panel
  visualizer/  Output window: layer stack, modes, effects
  exporter/    Offline, deterministic video export
  shared/      Engines with no DOM: spectrum, modulation, analysis, formulas,
               transitions, warp, MilkDrop, templates, lyrics, timeline, clip deck
  web/         OBS overlay and the phone remote
native/        Audio helpers (per-application capture, Dynamic Lighting identity)
presets/       CaYaDev MilkDrop Presets (.milk, CC BY 4.0), embedded by scripts/preset-pack.js
scripts/       Build, release, benchmark, MilkDrop corpus and render harnesses
tests/         Unit tests, run by `npm test`
docs/          Screenshots and benchmark results
```

Shared engines are plain arithmetic with no DOM, GPU or audio device, so their tests run in Node.

---

## Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Blackout; press again to bring the scene back (panel and output window) |
| `Ctrl` + `S` | PNG snapshot (panel and output window) |
| `Ctrl` + `R` | Start / stop recording (panel and output window) |
| `Ctrl` + `K` | Search all settings (panel) |
| `Alt` + `1`–`5` | Switch page: Scene, Live, Time, Studio, Output (panel) |
| `Ctrl` + `Z` / `Ctrl` + `Y` | Undo / redo (panel) |
| `Ctrl` + `+` / `-` | Make the interface larger or smaller (panel) |
| `?` | Open the shortcut list (panel) |
| `F1`–`F12` | Cue a scene (Live page) |
| `Enter` | Take the cued scene live (Live page) |
| `ESC` | Close every visualization window |
| `F11` | Toggle full screen (output window) |
| `Ctrl` + `Shift` + `Q` | Close the visualizer when the ESC lock is on |
| `K` + two digits | Launch a MilkDrop sprite (output window) |

The same list opens inside the app with `?`, from the search box, or from the **Shortcuts** button
at the bottom of Setup. In the panel, `Space` only blacks out while no control has the focus, and on
the Time page it stays the timeline's play key. The timeline editor, the clip deck and the layout
editor have their own shortcuts, listed in their panels. The app has no menu bar on Windows and
Linux, so `Ctrl` + `R` never reloads a window and `Ctrl` + `W` does not close one.

These are the default keys. **Settings → App → Shortcuts** lists every action with its keys: add a
key, remove one, or put an action back to its defaults. The same page binds keys to the actions
MIDI, OSC and the phone use (next preset, next scene, freeze output and so on), which have no key
by default. The timeline, layout editor and shape editor keys and the MilkDrop sprite keys
(`K` by default) are on the same page. If a key is already taken in the same place, the app asks
before moving it. The last
rescue key (`Ctrl` + `Shift` + `Q` by default) cannot be removed. Tab, the arrow keys inside
controls, text editing keys and keys the operating system takes are listed there as fixed, with
the reason.

---

## Roadmap

[ROADMAP.md](ROADMAP.md) records what has actually shipped and what each planned release is for —
Timeline and Clip Deck in v3.1.0, cross-platform builds with OpenRGB and Spout/Syphon in v3.1.1, the
MilkDrop shader engine in v3.1.2, per-application audio capture and aspect correction in v3.1.3, and
the streaming overlay and transparency fixes with MilkDrop fidelity in v3.1.4, and the MilkDrop library
and editor, MCP, OSC in and out and in-app updates in v3.1.5, and in v3.1.6 a far broader and much
faster video export with music video tools, the broadcast layout editor, redundancy with frame sync
and the CaYaDev presets, and in v3.1.7 half the memory, no more garbage collection freezes, low-power
mode and a preset per MilkDrop layer, and v4.0.0 rebuilds the core and the interface: everything under
[New in v4](#new-in-v4), and every change since v3.1.7 in the
roadmap's [v4.0.0 section](ROADMAP.md#what-changed-since-v317). After it comes the music video studio. The
roadmap also keeps an honest list of what is *not* done, and why. [CHANGELOG.md](CHANGELOG.md) lists every change in each release, grouped by
area.

---

## Contributing

Bug reports, ideas, translations and pull requests are welcome, in English or Turkish. See
[CONTRIBUTING.md](CONTRIBUTING.md) for how to build, test and send a change.

## License

MIT — see [LICENSE](LICENSE). Copyright (c) 2026 Çağan Turgut ([CaYatur](https://github.com/CaYatur)) — CaYaDev.

<div align="center">

**[cayadev.com](https://cayadev.com)**

<sub>Keywords: music visualizer · audio visualizer · sound visualizer · VJ software · MilkDrop · MilkDrop presets · OBS overlay · Spotify visualizer · desktop visualizer · multi-monitor · projection mapping · Spout · Syphon · WebGL · Electron · MCP</sub>

</div>
