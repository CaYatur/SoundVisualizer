# Changelog

What changed in each release, grouped by area. Numbers in brackets are pull requests or issues on
GitHub. The full reasoning and the measurements behind each change are in [ROADMAP.md](ROADMAP.md).

## v4.0.2 — not released yet

### Visuals

- **34 new visualizers and 14 new backgrounds** (#1361, #1362, #1367, #1369). There are 111 visualizers
  and 65 backgrounds now. The new ones range from plain meters (Horizontal Bars, 10-Band Equalizer,
  LED Ring, Voice Recorder) through lit 3D scenes (3D Bar Ring, Gemstone, Chrome Drops) to generative
  pieces (Fluid Paint, Game of Life, Growing Tree, Piano Roll, Ferrofluid).
- **3D geometry** (#1370). Copies, materials, reflections, fog, depth of field and your own OBJ models.
- **Blend between two scenes** and **warp one layer with another** (#1370).
- **Text along curves** and **numbered PNG or JPEG sequences** as a video layer (#1371).
- **Fixes**: the Sand background draws sand (#1361), Snow no longer disappears at high depth (#1363),
  and Mirror keeps the middle bar when the bar count is odd (#1364).
- **No more jumping after a long run** (#1392): Liquid Metal, Spiral, Underwater, Vortex and Pinwheel moved further
  with every change in the sound the longer the app had been open. City no longer changes all its
  buildings when one of them grows.
- **The Trails effect leaves real trails** (#1403). It only echoed the last frame before. Trails have the same length at every
  frame rate, and the trails of two layers no longer mix.
- **Picture fixes**: an animated logo that follows the music no longer jumps, Stereo Trails keeps drawing while the
  timeline is paused, and the memory of unused animated logos is freed.

### MilkDrop

- **MilkDrop 3 presets draw much closer to MilkDrop 3** (#1342). `.milk2` double presets use its 30
  blend patterns (#1345). Wave modes 8 to 17, `get_fft`, `get_fft_peak`, `get_wave` and `sound(a, b)`
  work (#1344, #1346, #1347, #1353), as do back drawing, shape capture, per-channel decay and per-axis
  wrap (#1351, #1352).
- **Sprites embedded in presets are drawn**, with their layers and blend modes (#1354, #1358).
- **More preset shaders translate** (#1343), and a 0/0 in one no longer blacks out the picture (#1357).
- MilkDrop 3's placeholder presets say why they look empty (#1355), and the preset search box keeps the
  focus while you type (#1350).
- **MilkDrop**: shaders of MilkDrop 3 presets can read q33 to q64, the remainder of negative numbers is the same as
  in MilkDrop, and shapes of the new preset no longer cover the custom waves of the old one during a blend.

### Tempo

- **One beat clock for everything** (#1390). MIDI clock now gives the position of the beat and not only the BPM,
  and it drives the modulation, tempo-synced LFOs and sequencers, Auto VJ, OSC output and the preview
  together. For the position to be known, start the clock while the app is listening.
- **Live beat controls** (#1390): tap (the first tap is the start of the bar), shift by 10 ms, ×2, ÷2, "1" and
  Lock, from the panel, keyboard, MIDI, OSC, the phone app and the web remote. They only change the
  clock of this app.
- **Ableton Link gives the beat and the bar, not only the BPM** (#1394). *Listen only* is the default and stays
  invisible to the others. *Join the session* shows the app as a peer; a button sets the session's tempo,
  and nothing else changes it. The panel shows the peers, the clock error, a port in use and what to
  check when no peer appears. No start/stop sync yet.
- **DJ network (experimental, off by default)** (#1397): takes the tempo and the bar from the beat messages of networked
  DJ players and mixers. It only listens. Not tried with real equipment.
- **New options, all off or neutral by default**: delay compensation, BPM range, visuals driven by the
  detected beat, and a clip deck that follows this clock.
- **Fixes**: the MIDI clock phase was one pulse early, and MIDI clock output now sends the tempo that is
  really running.

### Live use

- **Setlist with notes**, pictures on Clip Deck slots, slots fired from the timeline, clip speed fitted
  to the beat, and a session history (#1371).
- **Phone remote**: macros, the Clip Deck, the setlist, tap tempo and a layout you can edit (#1373).
- **Trigger actions**, camera motion as a modulation source and DMX light profiles (#1370).
- **Every keyboard shortcut can be changed or removed** under Settings → App → Shortcuts (#1356).
- **Club mode** (#1395) (off by default): every output goes black shortly after the music stops and returns with
  the first sound. It can also follow breakdowns, build-ups and drops: harsh effects rest in the
  breakdown, and the picture brightens on the beat after the drop.

### Output

- **Flash Safety** (#1391) limits fast flashes on every live output: displays, the floating window, OBS, Spout /
  Syphon and the virtual camera. It measures the final picture; when an area flashes more than three times
  a second (two for saturated red) that area is dimmed. The measure is WCAG 2.3.1. It is on for new installs.
  **An existing setup is not changed**: it stays off, the app says so once, and Output has the switch.
  Scenes, backups and Reset to Defaults never change it. It lowers the risk and is not a medical guarantee.
- **Fix**: an output opened while the picture was frozen or muted could miss that state.
- **Virtual camera on Windows** (#1359). The picture appears as a camera named "CaYaDev
  SoundVisualizer" for video call and streaming programs. It needs no administrator rights. The picture can
  be mirrored horizontally and vertically, and the camera shows the app's logo while the app is closed.
- **Send the visualizer's audio to a virtual audio cable on Windows** (#1384). Discord, OBS or audio software can
  listen to it like a microphone. The app does not install a cable; it lists the ones on the computer and
  points to a maker's page if there is none.
- **One Spout or Syphon source per display**, a scene pinned to a display, and a delivery rate and
  latency measurement (#1376). A running source can be renamed (#1377).
- **Resolution and frame rate limit per display**, and a measurement that shows what each layer and
  effect costs (#1371).
- **Browser sources pinned** to a scene or to chosen layers (#1370).
- **Projection mapping**: ready venue layouts, and video export with the mapping applied (#1368).
- **The screensaver no longer dims Spout and Syphon output.**
- **Display rotation and video walls** (#1396) (off by default): 90, 180 or 270 degrees per display, and bezel gaps in
  millimetres so the picture runs across the panels without a break.

### Scenes, timeline and Studio

- **Scene groups** (#1388, #1389). Keep each event's scenes in its own group, name and reorder them, and switch between groups from the
  Scene shelf, the Live page, the Timeline or the library; the choice is the same everywhere. F1 to F12,
  the next scene and Auto VJ stay inside the chosen group. Groups replace the automatic A to D banks on
  the Live page. Existing scenes start in the first group, and deleting a group keeps its scenes. The
  phone app and the web remote can show one group or all scenes, and the phone app can also
  create, rename, reorder and delete groups and move scenes between them, on the phone or on
  the connected PC.
- **The scene shelf's grid view is readable again**: picture cards with the name on top, and the shelf's
  buttons share one row.
- **Choose which scenes to export and import** (#1360), and pack scenes with the videos, logos, presets
  and fonts they use into one `.svscenes` file (#1372).
- **Find Tempo** measures the tempo of a song on the timeline (#1372).
- **Studio** has sliders from shader uniforms, a snippet library, watched files and a vertex stage
  (#1368, #1371).
- **Splitting a clip that has fades** no longer darkens the picture or dips the sound at the cut
  (#1382).
- **Timeline scenes start without a freeze** (#1407). A scene with effects used to stop the picture while it set them up; now
  they are prepared ahead. Timelines with effects on single layers also no longer use more GPU memory with every clip.
- **Trimming the start of a clip cuts the start of the video** (#1402) instead of moving the whole video later.
- **Timeline fixes** (#1402): deleting overlapping clips with the gap closed no longer pushes the rest into each other,
  recording automation changes the nearest key, a speed curve follows solo, and 2× and 4× playback speed up
  particles and rotation along with the video.
- **Lyrics fixes** (#1402): timed lyrics from the player win over lyrics found online, and lyrics follow the speed of a
  timeline clip.
- **More fixes**: Shader Studio sliders change the picture when the scene has its own value, scenes from
  older partial backups open correctly, and MIDI timecode no longer mixes two positions after a jump.

### Video export

- **Cancel works while the export is being prepared**, and a second export cannot start during that
  time (#1382). Before, Cancel did nothing until the audio was mixed and the videos were copied.
- **Closing the app during an export asks first** (#1382). It used to cancel the export and delete the
  part written so far without a word.
- Retrying a queued export keeps its file name instead of adding "(2)" (#1382).

### Phone app and PC link (Android)

- **The phone's own performance settings stay on the phone.** With the PC as the target, the frame
  limit and keep-awake switch in the phone's Settings changed the computer instead.
- **Menus follow the computer.** PC Settings and the Audio page now show changes made on the computer,
  and a refresh waits while you type or hold a control, so the code field keeps the keyboard, the QR
  camera does not restart and export choices are not reset. The camera closes when you change tabs.
- **Videos, pictures and logos from the phone's library work on the PC.** They are sent to the
  computer's library first, once. Before, the new layer stayed empty. Sending a file that the computer
  already has no longer fails.
- **A changed access level reaches a connected phone at once.** Before, the phone kept the old
  level until it reconnected: PC Settings did not say that full access is needed, and taps were refused.
- The Preview and Program labels on the Live page are readable in the light themes.
- **Undo takes back a slider drag** made for the computer in one step.
- PC audio played on the phone starts at full level instead of silent, and PC videos are included in a
  video exported on the phone.
- **A paired phone stays paired after a restart on every computer** (#1399). On about one in 256 computers the app could
  not read its own link key again, and the phone could not reconnect. Pairings that v4.0.1
  could not read come back.
- **Android**: the app no longer closes when the system refuses background audio capture, and an unconfirmed reply
  no longer removes a saved computer.
- **Android: open files with Share** (#1404). Send a song, pictures, videos, MilkDrop presets or lyrics from another app: the
  song plays, the rest goes to the library.
- **Android: quality follows the temperature** (#1404). When the phone gets hot, resolution and frame rate drop in steps and
  come back as it cools down. It can be turned off in Settings.
- **Android: quick access** (#1404) from the Quick Settings panel and with a long press on the app icon.
- **Android: live recording** (#1406). One tap on the Export page records the scene with the sound that is playing, saves the
  video to the gallery and offers to share it. The buttons are not in the video, and the scene can be changed meanwhile.
- **Android: MIDI controllers** (#1408) by USB or Bluetooth. Knobs, faders and pads run settings, scenes, actions and momentary
  effects on the phone, or on the computer when that is the target. Settings → MIDI controller.
- **Android: the lower quality on a hot phone also works on phones that do not report their heat** (#1412). The battery's
  temperature is used there. The automatic resolution also no longer rises while the phone is hot.
- **Android: frequencies are right on 48 kHz phones** (#1410). Without screen-capture audio, the app read the phone's sound at
  the wrong rate and every tone showed about 8% too low.
- **Android: screensaver and live wallpaper** (#1409). The scene you choose runs while the phone charges or sits in a dock, with
  the time and the song that is playing, or behind the home screen. Both work without opening the app, react to the
  music on the phone, and never use the microphone or the camera. The wallpaper stops when it is not visible and in
  battery saver. View → When the app is closed.
- **Android TV** (#1413). The same app installs on Android TV 10 or later and appears on the TV's home screen. The remote's
  arrow keys, OK and Back reach the whole app except editing on the timeline; holding OK is a long press. The controls
  hide after 15 seconds and any arrow key brings them back. Arrow keys on a keyboard or game controller connected to
  a phone work the same way. A device without a file picker now says so instead of closing the app.
- **Android: touch the scene** (#1413). Draw with one finger: the line moves with the sound and fades. Zoom, rotate and move
  the scene with two fingers, and double-tap to reset. It also shows on a connected TV and in live recordings, and
  MilkDrop presets that follow the mouse follow your finger. Can be turned off on the Display page.
- **Android: scene on a TV or projector** (#1405). Connect a screen by cable or wirelessly and open it on the Display page: only
  the scene is shown there and the controls stay on the phone, with a small picture of the TV. The TV keeps running
  while the app is in the background.

### Windows start

- **The app starts where Windows blocked it** (#1335). On some computers the install folder did not let
  Chromium's sandboxed processes read it, so no window opened. The installer, the portable build and
  the app itself now set that access (#1341).
- When something still blocks the app, it says so and writes a log (#1336), and a startup launcher tries
  other ways to open it and prepares a report (#1337, #1339, #1340).

### Reliability

- **Recordings are not lost.** A recording that could not be saved stays available, the app asks before
  closing with an unsaved one, and conversion to MP4 or GIF never replaces the original with a broken
  file (#1375, #1377).
- **Settings and libraries survive a failed write.** Files are replaced only after the new one is
  complete, and a file that cannot be read is kept as a `.broken` copy (#1375, #1377).
- The Clip Deck draws while the timeline is in use (#1366), and the active scene stays marked correctly
  after a delete (#1365).
- **The panel no longer freezes after a reload behind another window** (#1393), for example after changing the
  language or recovering from a crash while a full-screen output covers it.
- **Auto VJ, triggers, the clip deck and the timeline keep running while the panel is minimised** (#1398). They used to
  drop to about one step per second.
- **Backup files carry the local date** (#1412). Just after midnight the name used to say the day before.
- **Stricter checks on what a paired phone, the web remote and web layers may reach** (#1401), and tighter limits on the
  data the app accepts from other programs on the network.
- **Settings are safer when another program holds the file** (#1401): a failed write no longer leaves a half-written
  file, and a file that cannot be read for a moment is tried again before anything is written over it.
- **Audio devices with different sample rates can be mixed** without the second one playing at the wrong speed in the picture.
- **Fixes**: the audio bridge starts by itself when its port becomes free, stopping the virtual camera while it
  is starting stops it, cancelling an export also stops the silent soundtrack, temporary export videos are
  removed, and a failed recovery copy is tried again.

### Performance

- **Less processor work per frame** in several backgrounds, colour lookups and pitch tracking (#1380),
  and in the control panel, where pitch and harmonic ratio are measured only when something uses them
  (#1382).
- Electron 44.13.3 (#1379).
- **Faster Blur effect** (#1415). It draws the same picture with 22 samples a pixel instead of 121: 62 fps instead of 35 at 1080p on a
  small integrated GPU. Tilt-Shift is a little faster too.

## v4.0.1 — 2026-12-11

### Visuals

- **Drawn Path** (#1276). A visualizer that follows a shape: bars, spikes, dots or a wave outside,
  inside or on both sides of a ready shape or a path you draw by hand in the layer card. It has its
  own card in Add Layer and moves in the Layout Editor.
- **Logo Orb** (#1277). A ball whose edge bulges with the bass, mids, highs or a range you set. The
  middle shows your logo, the playing track's album art (Windows), or nothing.
- **Light Strips, Neon Tunnel, Spike Crown and Lit Blobs** (#1276), four more modes in the style of
  music videos. There are 77 visualizer modes now.
- **Shape layer** (#1246, #1253, #1265). Rectangles, circles, lines, arrows, polygons and stars with
  fills, strokes, shadows and audio reaction; multi-select, align, distribute, groups, copy and paste,
  and a rotate handle in the Layout Editor.
- **Your own fonts** (#1244, #1252, #1262). The text layer imports TTF, OTF, WOFF and WOFF2 files and
  lists the fonts installed on the computer. Imported fonts also reach the OBS page and the show
  package, and variable fonts offer a width choice.
- **Audio Accent and Instant Black** (#1235, #1238, #1241). One throws the picture on a jump in the
  chosen band, the other goes black in the short gaps between hits and opens as soon as the sound
  returns.
- **Layer effects can be bound to audio** from the panel, as scene effects already were (#1228).
- **Video playback speed driven by audio** (#1112), reverse playback on the video layer, and a frame
  delay for camera and screen sources (#1140).
- **The Experimental template is no longer black** (#1063).

### Timeline and video editing

- **Audio lanes** (#1196, #1202, #1216, #1219, #1243, #1255). Songs sit on the timeline with
  waveforms, fades, volume points, crossfades where clips overlap, ducking that can be baked to
  automation, loudness in LUFS, and volume automation recorded by moving the lane fader. The visuals
  react to this audio without capturing it from the speakers (#1218).
- **Video clip editing** (#1250, #1257). Position, scale, rotation, crop, fit, reverse, freeze frame,
  loop, speed ramps, a filmstrip on the clip, join and ripple delete.
- **Sound from video clips and video layers** (#1249). It is off by default, plays from the panel,
  drives the visuals and can duck the music; live input can also duck while a video or the timeline
  plays (#1254).
- **Export takes the timeline's audio** (#1211, #1215). There is no need to write the mix to a file and
  pick it again. Export starts on the active timeline.
- **Timeline videos play instead of stepping** (#1161), and they survive loops and scrubbing backwards
  without a black frame (#1164).
- **The Now Playing card shows on a stopped timeline** and stays when you scrub backwards (#1275,
  #1276).
- **Pausing the timeline keeps the picture** (#1281, #1282). A pause that landed a few frames behind
  the video showed a black frame, and title text disappeared when scrubbing backwards.

### Audio setup

- **Fix Sound Problems** (#1294; #1285). A guided dialog in Audio Sources checks what is wrong on
  Windows, macOS and Linux: a missing or unplugged device, no system-audio source, silence while
  sound is expected, a capture that keeps restarting, missing permissions or tools. It offers fixes
  in order, applies a source change only after you confirm, can undo it, and can copy or save a log
  with personal paths removed. It never switches to a microphone unless you ask for one, and it does
  not install system packages. The `sv_repair_audio` automation tool uses the same checks.
- **Linux follows the default output** (#1296; #1284). With **Default** selected, the app asks
  PulseAudio or PipeWire for the default output and listens to that output's monitor. Switching to
  headphones, HDMI or USB moves capture with it. When this cannot work (no PulseAudio layer, ALSA
  only, no default output), Fix Sound Problems names the reason. The AppImage no longer passes its
  own libraries to the system audio tools. On PipeWire the audio module lists each output once and
  records its monitor through it; that output now counts as the system-audio source, so a working
  capture no longer shows "No monitor source was found" (#1315; measured on Ubuntu 24.04).
- **macOS captures system audio without a virtual driver** (#1297; #1283). The app's ScreenCaptureKit
  helper (macOS 13 or later) records the whole system mix without this app's own output, after you
  allow Screen Recording. A virtual device such as BlackHole is only a fallback: it is used when the
  permission is off and the device is installed. A denied permission is shown on the source row and
  Fix Sound Problems can ask for it again. Checked on a real Mac (M2 Pro, macOS 27.2.1) with
  `scripts/mac-check.sh`: the system mix, excluding and including one app, and the helper exiting
  with its target and its parent all passed, and the app heard a test tone.
- **macOS system audio: Core Audio fallback** (#1283). The app no longer interrupts its own
  capture when it reads the app list, and an interrupted stream restarts in place (#1319). On one
  physical Mac (M2 Pro, macOS 27.2.1) ScreenCaptureKit opens the stream but delivers no sound, for
  the system mix and for single apps. When no sound arrives for 2.5 s, the helper switches to a
  Core Audio process tap (macOS 14.2+), set up the way Chromium does it, which asks once for System
  Audio Recording (#1320). On that Mac every `scripts/mac-check.sh` row passed with the tap: the
  system mix, excluding and including one app, the app list and the self-test. GitHub's macOS 26
  and 27 runners pass with ScreenCaptureKit itself.
- **Latency Test** (#1331, #1332). A card in Audio shows how many milliseconds pass between the
  sound and the picture for the active input, split into capture, analysis, smoothing and drawing.
  An optional click test plays a short click and measures when the analysis sees it; it works with
  Exclude Own Sound on, plays on the device being captured, and has its own output and microphone
  pickers. Nothing runs until Start Test is pressed.

### Live use

- **Preview mode** (#1188, #1191, #1193, #1204, #1262). With it on, edits go to a draft while the outputs
  keep showing the program; **Take** sends the draft with a cut, a crossfade or the scene's transition,
  on the beat if you want. Freeze, mute and blackout act on the program at once, undo has its own
  history per area, and a small monitor shows what is on air. Off by default.
- **Pre-show Check finds and relinks missing files** (#1251) across timelines, audio clips and fonts,
  searches a folder for them, and can collect the media a show uses.
- **No capture source, or a sample source** (#1151). Audio capture can be empty, and a built-in clip can
  stand in when nothing is playing.
- **MIDI note velocity** as a value, and a Recently used order in the MilkDrop library (#1140).
- **Safer live keys and clearer state on the Live page** (#1322). Enter with a modifier no longer takes
  the cue, clicking the armed scene clears the cue and it stays clear, F1-F12 follow the visible bank,
  and blackout shows on the live badge and the Program monitor. Space blacks out on a button clicked
  with the mouse; a button reached with the keyboard still gets Space. In preview mode the Live page
  monitor and the clip deck show and drive the program, and a T-bar take keeps the draft history.
  Delete and reset questions focus Cancel, and they and the notices stay above the full-screen
  timeline.
  Settings, Panel has a switch that makes Space press a button you clicked with the mouse again,
  as before; it is off by default (#1323).

### Phone link

- **The desktop side of the Android app** (#1122 to #1159, #1225, #1260, #1270; tracked in #1054). Pair
  with a QR code or a six-digit comparison, approved on the computer. The session is encrypted and each
  phone has its own access level. The phone can run scenes, the T-bar, effects, the timeline and the
  outputs, send its own audio to the computer, and see the picture.
- **The Android app ships with this release** (#1273). It has the same version number as the desktop
  app and is an optional file in the same release, not a separate line.
- **The APK installs from a browser or file manager** (#1334). Google Play Protect blocked the first
  4.0.1 APK without a scan, because it declared a notification listener (used to show the track
  playing in other apps). The listener now starts switched off and is switched on when you tap
  Allow Access, so the install shows the usual scan and goes through. The APK in the v4.0.1 release
  was replaced on 2026-12-11 with this build; the desktop files did not change.
- **The phone edits this release's timeline and layer features** (#1261, #1267, #1271): speed ramps,
  fader recording, ducking, shapes, video clip sound in the phone mix, and fonts installed on the
  computer.
- **A song that was already playing when the phone app opened now shows** on the phone and the
  computer (#1280). A real stop clears it on the computer too.
- **Restoring a phone backup** changes only the sections it carries (#1121).

### Web version

- **SoundVisualizer runs in the browser** (#1306, #1308, #1309), at
  [app.cayadev.com/soundvisualizer](https://app.cayadev.com/soundvisualizer). It is the same panel and
  engine as the desktop app. Audio comes from a file, the microphone, a browser tab's sound or the
  demo clip; the timeline, Now Playing from file tags, lyrics, MilkDrop presets and a second output
  window work. Features a browser cannot do (lights, network outputs, phone link, system audio
  capture, video export, backups, updates) are hidden instead of failing. Settings stay in the
  browser. Chrome or Edge is recommended.
- **The web version has its own welcome** (#1307). It offers the audio choices the browser has and
  points to the free desktop and Android apps. A plain loading screen shows while it starts (#1309).

### Lighting

- **A tighter light response** (#1233, #1237, #1241). Lights follow the selected band, and the light
  curve, level balance and noise gate are settings.
- **DDP LED count for large matrices** (#1065). The WLED (DDP) card takes the LED count, columns,
  rows and update rate as numbers. The panel ceiling of 1500 and the sender ceiling of 4096 are
  gone. The remaining ceiling is the DDP byte offset, 1,431,655,765 RGB pixels, which covers a
  128×128 matrix (16384 LEDs). Each packet still holds at most 480 pixels, and the update rate
  stays 1–60 Hz. Get LED Count keeps the number the controller reports. The address does not have
  to be a WLED device. With the color source set to Matrix and the MilkDrop card set to the live
  picture, the grid shows that frame. The top left stays the top left; serpentine only changes the
  wiring. MilkDrop is read one frame late so the visualizer does not wait. Other visuals are read
  from their own canvas, at most 256×256 samples. The eight-slice palette is unchanged for strips
  and for the other light outputs. Checked with a fake WLED server, a loopback listener and a fake
  WebGL readback, not a physical panel.

### Panel

- **Optional first-run welcome and a short tour, on the desktop and the phone** (#1118, #1307, #1311). A new
  install asks where the sound comes from and starts the picture in one click; a short tour points
  at real controls, including the phone link. Skip or Esc (Back on the phone) closes both for good;
  Settings replays them. Existing installs that update see nothing. After the sound choice the
  desktop asks whether to connect an Android phone: yes shows a QR code that downloads the app,
  install steps and links, then pairs the phone in the same window. The phone asks whether to
  connect to a computer and opens Connect to PC. "Show the welcome on next launch" in Settings brings
  back the whole flow, including the tour and the phone step; with a phone already paired, that step
  says so and offers to add another one.
- **Automatic panel preview** (#1310), the new default. The preview stays smooth while an output
  window is open and only drops to a lower rate and size when the output itself starts missing
  frames for a few seconds. It returns to smooth after the output has been steady for a while,
  waiting longer each time the slowdown comes back. The earlier choices (slower while an output is
  open, always smooth, always slower) are still there; a saved choice is kept.
- **A shelf you can close, with Themes and Studio presets on it** (#1195, #1198, #1200, #1206, #1208).
  Built-in palettes and saved colour themes have previews, and Studio presets get thumbnails,
  categories and favourites.
- **Text boxes keep their text** when the card redraws, and the Studio error band sits on the right
  line (#1264).
- **Cleaner panel styles** (#1247). 403 rules that never applied are gone, a test keeps new ones out,
  and content no longer touches the card edges.
- Logo, sprite and media audio settings moved to the audio tab (#1114, #1116).

### Fixes

- **Undo reaches more places** (#1322). Ctrl+Z works while a slider or checkbox has focus, every
  timeline tab keeps its own history, and adding a scene at the playhead is one step that selecting
  the clip no longer wipes. Blackout no longer drops the active scene marker.
- **Quiet failures now say so** (#1322): clearing web layer data, a video that will not preview, empty
  size or LED fields, an OpenRGB rescan, a saved audio device that is not connected. The recording
  card says it records no sound, MIDI and Art-Net learning pick the control you actually moved, locked
  layers stay put from the menu too, and the library's Update button asks first.
- **The timeline no longer draws a blue frame when you click it** (#1323); the frame still shows when you
  reach it with Tab. Deleting an audio lane that has clips asks first from every menu, and a DMX
  channel outside 1-512 keeps the previous value and says so.
- **Overwriting is asked first on the phone too** (#1324). The phone's Update Scene asks before it
  replaces a saved scene, removing a mapping that has a target asks first, phone info messages have
  a single button, and the Live page's Save says whether it saves the preview draft.
- **The Mac app is called CaYaDev SoundVisualizer** (#1325) in Finder, the Dock, the menu bar and
  the disk window; the app menu says About, Hide and Quit CaYaDev SoundVisualizer. Settings and
  libraries stay where they were. Coming from 4.0.0, move the old CAYADEV Visualizer from
  Applications to the Trash.
- **About page** (#1326): *Settings > About*, the logo, or About in the macOS app menu shows the
  version and build with a copy button for bug reports, where this copy keeps its data with Open
  and Copy, which connections and outputs are on, the web version and the Android app with a
  download QR code, and the license. In the browser it lists what the browser supports and the
  site's storage.
- **Copy Details on the About page copies** (#1327). The panel asks the main process to write the
  clipboard and says "Could not copy" if every path fails. The stream address, MCP, chapter, bridge
  and sound-repair copy buttons now report success only after the text is written.
- **A MilkDrop rating can be removed** (#1329, #1330). Clicking the current star again clears it,
  so random order uses the preset file's own rating again. Rate Down still stops at 0.
- **The phone permission menu lines up with Forget** in Phone Link (#1328).
- **Video export no longer fails with an image from the logo library in the scene** (#1070).
- **Light theme notes clear the contrast check.** The quieter text colour `#5b6170` measured 4.46:1
  on the display and frame-rate notes (threshold 4.5). It is now `#545a68`. The primary muted colour
  stays darker.
- **A window whose render process crashes comes back** (#1292; #1290). Output windows, the floating
  visualizer and the panel reload in place instead of staying blank. A window that crashes more than
  three times in a minute is left alone and the panel says so. Uncaught page errors are written to the
  same error log as the app's own errors.
- **The app shows its name as CaYaDev SoundVisualizer** everywhere a user sees it (#1291; #1289):
  window and notification titles, the remote and overlay pages, and the macOS permission text.
  File names and the install folder are unchanged, so updates keep working.

## v4.0.0 — 2026-11-13

### Security

- **The remote page can no longer be framed by another website while Token protection is off.**
  In that mode `/remote` opens without a token, so any site you visited could load it in a hidden
  frame and get you to press Blackout or a scene. It is now sent with `frame-ancestors 'none'`.
  With Token protection on nothing changes: a foreign site does not know the token, and a dashboard
  that embeds the tokened address keeps working. The overlay page has no controls and stays
  embeddable.
- **The page token cookie is HttpOnly and is not accepted inside a frame.** `SameSite` is per site, not
  per port: on `127.0.0.1` or the LAN address, another web server on the same computer (a dev
  server, another app's web UI) counts as the same site and receives the cookie. Such a page could
  have read the cookie with script, or framed the remote with the cookie. Now the cookie cannot be
  read by script, and a frame, embed or object load (`Sec-Fetch-Dest`) needs the token in the
  address; a dashboard that embeds the tokened address still works, and clients that send no
  `Sec-Fetch-Dest` (OBS, older browsers) are unchanged.
- **Video ranges from the streaming server follow the same rules as the app's own player.** The
  server had its own copy of the `Range` parser:
  - `bytes=-500` returned the start of the file instead of the last 500 bytes;
  - an end past the file sent a wrong `Content-Length` and left the client waiting;
  - an inverted range threw inside the request handler, so no reply was sent and the panel showed
    an error.
  Both paths now share one parser, which answers with 206 or 416. A read error mid-file closes that
  one connection.
- **A phone remote added to the home screen opens with Token protection on.** The installed remote
  starts at `/remote` without the token. The page only looked at the address, so it answered 401,
  even though the first visit had stored the token in a cookie (the WebSocket already accepted that
  cookie). The overlay and remote pages now accept their own `SameSite=Strict` cookie, which another
  site's frame or link never sends. The cookie lasts 30 days instead of ending when the phone
  browser closes. Checked in a real browser at phone size: tokened address connected, then the bare
  `/remote` connected.

### Testing and release checks

- **`npm run smoke:packaged`** (#466). Runs the self-test, with export, inside the packaged app after
  `npm run pack:dir`, from the archive, with a temporary profile. It first checks that the pages are
  served from `app.asar` and not from a loose `resources/app` folder. It replaces a step that was done
  by hand before every release. Run on this machine's build: archive check and self-test pass.
- **`npm run golden -- --repeat`** (#467). Each case is exported twice in the same run and the frames
  are compared byte for byte, so a template with modulation, transitions and effects must give the
  same video every time. Checked with the software renderer.
- **How to accept an intended golden difference** (#461) is now written in the script and in
  CONTRIBUTING: review the videos with `--keep`, say so in the PR, then use the new `golden.json` as
  the baseline.
- **`--only` in `npm run golden` and `engine-parity` works on a Turkish system.** The filter lowercased
  names with the system locale, which turns a capital I into a dotless ı: `--only=template:interference`
  matched nothing because the name became `template:ınterference`. Names are now lowercased without a
  locale (reproduced and checked on the same tree: 0 cases before, 1 after).

### Performance

- **Galaxy draws seven times faster.** It computed a colour, built an rgba string and made the canvas parse it for each of its 2,600 stars on every frame, the most expensive mode in the output profile of a real scene. Stars are now sorted once into 48 rings by their fixed radius and the colour is set once per ring; 48 is a multiple of the 16 bands, so the stars of a ring share their band and size, and additive blending does not depend on order. Measured at 1920×1080: 3.0 ms → 0.41 ms per frame (five runs, twice). The colour along the radius now moves in 48 steps: mean difference 0.036 / 255 per channel against the previous frame, not visible side by side.
- **The six slowest scenes now keep up with the display** (#905). Measured with `npm run bench` at 1920×1080 on a 75 Hz output, two alternating runs against the previous build; "frame time" is from `--uncapped`, over the default background.
  - **Wave Field** 33.5–39.0 fps (4–28 % of frames over 33 ms) → 75 fps, none over 33 ms. Each of its 26 layers filled the area under its wave down to the bottom of the screen as one path, and the canvas processed such a path over its whole bounding box. The path now covers only the wave's band, down to a whole pixel row below its lowest point, and the rest is a plain rectangle starting on that row, so nothing overlaps and nothing is left open. The outline is drawn along the wave only: before, it also traced the sides and bottom of the closed shape, and the 26 layers stacked into a bright one-pixel frame on the left, right and bottom edges of the screen (brightness 89 against 38–42 next to it). That frame is gone; checked on the old layout, elsewhere 5 of 230,400 sampled pixels differ, by at most 3 / 255. **The rows were also stacked the wrong way round:** the newest row, which has the widest wave and is drawn last, sat at the top of the screen, and its fill covered the other 25 rows, so Wave Field showed a single wave and Row Count changed almost nothing. The newest row is now at the front, near the bottom, and older rows recede upwards as their waves shrink, which is what the shrinking was for; Row Spacing scales how far they spread. The new layout also holds 75 fps (frame time 24.9 → 7.7 ms).
  - **Pulse Rings** 56.6–66.5 fps → 75 fps. The rings were drawn with round line caps, which the canvas cannot draw as a plain circle, so each ring became a screen-sized path. A full circle's caps fall inside the line, so they are now flat; side by side the rings look the same (edge pixels differ by at most 16 / 255).
  - **Voronoi** 71.6 fps (up to 1.1 % of frames over 33 ms) → 75 fps; frame time 13.5–14.1 → 0.94–0.99 ms. A cell's colour depends only on its nearest seed, so it is worked out once per seed (26) instead of once per cell (about 14,000 at 1080p), and the cells are written into a small image drawn once, scaled up without smoothing. Neighbouring cells used to overlap by a pixel, which drew a faint grid over the picture (opacity 118–130 on the cell boundaries against 88 inside the cells); the grid is gone and the cells themselves are unchanged (all 10,981 cell centres identical in a 1080p frame).
  - **Wave Interference** frame time 11.0–11.3 → 4.4 ms. The sine of every pixel and source (about 400,000 per frame) comes from a 4,096-step table with interpolation (error 3·10⁻⁷) instead of `Math.sin`, and a silent band is skipped. A precomputed per-pixel table was faster (2.7 ms) but took 24–95 ms to rebuild on every size or Thickness change and 3–13 MB of memory, so it was not kept. In a video export, 47 of 60 frames are byte-identical, and across the whole video the mean difference is 0.003 / 255 per channel.
  - **Blocks** 4.9–5.3 → 3.6 ms and **Dot Matrix** 4.65 → 3.9 ms. With the theme colour, each of up to 6,400 cells sampled the palette and built a new colour string on every frame. The strings are built once and reused until the bar count, the size or the theme changes. Exports are byte-identical (Strobe Wall, Dubstep, Lower Third, Chiptune: 60 of 60 frames each).
  - `tests/mode-draw-cache.test.js` checks each against the previous formula or drawing.
- **No more panel stalls while dragging or clicking through layers** (#905). Measured on a real seven-layer scene with the output window open, back to back against the previous build (two runs each). Dragging an inspector slider: panel 33.6 → 59.6 fps, frames over 33 ms 122 → 3–4, and twice as many input events handled. Dragging layer opacity: 37 → 74 fps, frames over 33 ms 72 → 0. Clicking through layers: 52 → 64 fps, frames over 33 ms 30 → 3. The causes, all found by profiling:
  - Every setting change rebuilt the page tabs in the top bar, and the top bar re-measured itself at up to six compaction levels (2 of every 6 seconds of panel time during an opacity drag). The tabs and the setup tree are now rebuilt only when their content changes, and the top bar starts from its current level (one or two measurements instead of up to six). A button turning disabled no longer triggers a measurement.
  - Refreshing the "changed from default" marks read the layout twice on every change, even when no mark changed (1.7 of 6 seconds). It now works out what changes first and reads the layout only when something does.
  - The panel preview re-measured its box on every setting change (3.5 of 6 seconds during a slider drag). It now uses the size it already knows; a resize observer still measures when the box changes.
  - Selecting a layer rebuilt the whole library shelf whenever the selected layer did not fit the open shelf (727 ms over 38 selections). The lock note and the locked frame are now put on and taken off in place; the library itself stays.
- **MilkDrop no longer dims for a moment when the app drops a frame.** A dropped frame makes adaptive resolution step down; at that step the flash limiter's "previous frame" was recreated black, so the limiter treated the next frame as a sudden flash from black and held it down. Measured: mean brightness 68 before the step, then 10, 20, 31, 51, 62, 75 over five frames. The previous frame is now copied to the new size like the feedback buffers: 73.3, 73.4, 73.7 after the step. This is the brief back-and-forth seen during timeline transitions, which push the frame rate down and trigger a step.
- **Trails and slit-scan keep their history at a resolution step.** The effect chain's previous-frame buffer was recreated empty, so the trail vanished at each step. It is now copied across.
- **Timeline clips without a transition are drawn straight onto the frame.** Each clip used to copy the full frame four times per frame even when no transition was running. The result is byte-identical (`scripts/ui-tl-render.js`: every transition type, 102 samples).
- **The outgoing scene is released after the transition's last frame**, one layer at a time, instead of inside it (closing a gradient's WebGL context took about 11 ms in that frame).

- **A resolution step no longer restarts the picture.** Measured after #997: when adaptive resolution changed size, MilkDrop rebuilt its feedback buffers and the frame went nearly black (mean brightness 13 → 7) before the preset built up again; Flow Field re-seeded its particles and dropped its trails; Confetti, Flock and Ropes reset. MilkDrop and the shader host now copy their feedback buffers to the new size, trail buffers are scaled across, and particle and rope positions are scaled instead of re-seeded. Checked by capturing output frames on both sides of a forced step: the step frame now differs from its neighbour no more than two ordinary frames do.
- **Adaptive resolution** (#453, on by default). When the output window cannot keep up with the display, the drawing resolution drops one step (0.1) at a time, to half at most, and rises again after the scene has been calm for ten seconds. A step that does not hold doubles the wait before the next try, so a scene on the edge does not blur and sharpen every few seconds. It multiplies the Background Resolution setting, can be turned off under Performance, and never applies to video export, the OBS overlay or the measuring tools. Measured on an eight-layer scene at 2560×1600 on a 75 Hz output: 57 fps before, 72.5 fps with it on (30 s average, including the seconds it takes to settle).
- **Adaptive resolution has a floor you can set and follows the frame cap** (#453). **Power / Performance → Lowest Resolution** (30–90 %, default 50 %) is how far it may step down; raising it above the current scale applies at once. With a frame cap (Frame Rate (FPS)) the target is the cap, not the display: a scene capped at 30 fps on a 144 Hz display no longer counts every frame as late and drops resolution for nothing. `tests/adaptive-scale.test.js`.

### Visuals

- **Tonemap and 3D LUT effects** (#985). **Tonemap** converts the frame to linear light, applies an
  exposure and an ACES, AgX or Reinhard curve, and returns to sRGB; the exposure can follow the
  audio. **3D LUT** loads a `.cube` file in the panel (nothing is written to disk), resamples it to
  at most 33³ and saves it with the scene, so outputs and exports grade the same. With no LUT it
  passes the picture through unchanged, and a malformed file is refused with a reason. Both are on
  the global chain and on every layer's chain.
- **Multi-pass Studio shaders** (#905). A Studio shader can now split into passes: `//@pass A` … `//@pass D` are buffers drawn in that order, each keeping its previous frame, and `//@pass image` goes to the screen; `//@common` code is shared. A pass reads the current frame of every buffer drawn before it and the previous frame of itself and the ones after (`sv_bufA`…`sv_bufD`), and `channels=` wires `iChannel0`–`3`, so multi-buffer shader code can be pasted pass by pass. Buffers are half-float where the GPU allows (values above 1 survive), and they keep their content across a resolution step. ISF files with `PASSES` are now imported as real passes (targets bound to A–D in order) instead of being reduced to one. Without the markers a shader runs exactly as before. Checked in a real WebGL context: an accumulating trail grew from 16 to 102 lit pixels over 60 frames and kept them through a resize (118); B read A's value from the same frame (255 on the first frame); a buffer held 3.5 (shown as 223 after /4); an error in pass B was reported as pass B, line 5 of the original text.
- **Choosing an audio source shows that audio.** The panel preview starts on a sample signal
  ("Demo") and only followed real audio after a click on that badge, so picking a microphone or an
  application in Audio Sources appeared to change nothing. Choosing a source now switches the
  preview to live audio; the badge still switches it back. Checked in the app: the badge read Demo,
  and Live after ticking a source.
- **The Add Layer menu has an icon per layer type.** All twelve buttons carried the same plus sign.
- **Electron 44.11.1** (from 44.9.0), the current patch release of the same major, for its Chromium
  security fixes. The self-test passed on it with an isolated profile, and MilkDrop and five heavy
  scenes still hold the 75 Hz refresh rate at 1920×1080. `follow-redirects`, a build-time
  dependency, moved to 1.16.3 for an advisory; the remaining `npm audit` findings are in `tar`
  under the native audio module's build tool, which is not shipped in the installer.
- **Adding a modulation route shows the route.** On the Scene page's shelf, **+ Add Route** added
  the route to the settings but the panel did not redraw: it kept saying "No routing yet", and the
  routes only appeared after switching to another tab and back. Undo did not update the shelf
  either. The shelf compared a signature before repainting, and for the tabs that show a settings
  card (Effect Chain, Modulation, Groups, Preset) that signature never changed. Those tabs repaint
  on every change again; the Scene tab keeps its stable signature, so its list still does not jump.
  Checked in the app: three routes added one after another each appeared at once, the shelf kept
  its scroll position, and undo removed the last one from the list.
- **Modulation targets have real names.** The target list showed raw setting keys
  (`reflectionLength`, `capHold`, `bassPush`) and put every background mode's settings into one
  "Background" group, with `count` several times and `bassPush` more than thirty times and nothing to say
  which mode each belonged to. Background settings are now grouped per mode ("Background ·
  Starfield") with the labels and ranges from the mode catalogue, common visualizer fields carry
  their panel names, and anything still unknown is split into words instead of shown as an
  identifier. Choosing a background target also fills Min and Max with that setting's own range.
- **Three guides** in `docs/`: a **[user guide](docs/GUIDE.md)** from install to a first show
  (English and [Turkish](docs/GUIDE.tr.md), #474), a
  **[shader authoring guide](docs/SHADER-GUIDE.md)** for Studio (#475) and a
  **[modulation cookbook](docs/MODULATION-COOKBOOK.md)** with eight routes to copy (#476). The four
  complete shaders in the shader guide were compiled in the app's shader engine. A test checks every
  relative link and heading anchor in them, and that the interface names the user guide quotes are
  still the ones in the dictionary.
- **English names on the shelf.** The Visualizer and Background tabs read "Image" and "Ground" in
  the English interface, the genre presets were grouped under "Type", and one background group was
  "Generative Grounds": the dictionary translates word by word and those words mean something else
  elsewhere. They now read Visualizer, Background, Genre and Generative Backgrounds.
- **Serpentine wiring for the LED matrix** (#1023). Most ready-made LED panels and folded strips
  double back at the end of each row. Driven row by row from the left, every second row came out
  mirrored. A **Serpentine Layout** switch next to the matrix columns and rows counts odd rows right
  to left, for Art-Net, sACN and WLED alike. Off by default, so existing setups send the same bytes.
  `tests/led-matrix.test.js`.
- **The timeline's shortcut list opens as a dialog.** Pressing `?` on the Time page appended the list
  to the page with no position and no background: it pushed the whole page down and ran along the
  left edge. Its styles had never been written. It now uses the panel's dialog shell, scrolls when
  it is taller than the window, and closes with Esc, `?` or a click outside. Checked in the app.
- **A security policy and a code of conduct** in the repository root (`SECURITY.md`,
  `CODE_OF_CONDUCT.md`): how to report a vulnerability privately, what is in scope, and what the
  app opens on the network and when.
- **The documented show shortcuts now exist, and `Ctrl` + `R` no longer reloads the app.** The README
  has listed `Space` (blackout), `Ctrl` + `S` (snapshot) and `Ctrl` + `R` (record) since v3, but no
  code handled them. Worse, the app never set a menu, so Electron installed its default one: with
  the bar hidden its accelerators still worked, and `Ctrl` + `R` **reloaded** the panel or the output
  window, `Ctrl` + `W` closed the focused window, `Ctrl` + `Shift` + `I` opened the developer tools
  and `Alt` showed a generic File / Edit / View bar in the panel. Now:
  - Windows and Linux have no application menu; macOS keeps the app, Edit and Window menus (copy,
    paste and quit come from there) without View. `--dev` keeps reload on `F5` and the tools on `F12`.
  - The three shortcuts work in the panel and in the output window, where the focus is during a
    show. In the panel `Space` only acts while no control has the focus, and stays the play key on
    the Time page. Holding a key does not repeat.
  - Checked in the app with real keystrokes and an isolated profile: `Space` blacked out and
    restored from both windows, `Ctrl` + `R` started a recording from both, neither window reloaded,
    and `Ctrl` + `W` and `Ctrl` + `Shift` + `I` did nothing.
- **A shortcut list inside the app.** `?`, the search box ("shortcut") or the Shortcuts button at the
  bottom of Setup open one list for the panel, the Live page and the output window. The README table
  is the same list; it had been missing the page keys, undo and the Live page keys.
- **Search finds what people type.** The panel lowered text with the Turkish locale, which turns
  "MIDI" into "mıdı" and "GIF" into "gıf": typing "midi" or "gif" found nothing. Every search box
  (settings, modes, templates, logos, MilkDrop, the phone remote) now compares through one key that
  ignores case, the Turkish I/ı pair and accents, so "sarki sozu" finds "Şarkı Sözü". Sections and
  layer settings also carry the words people use for them, in both languages: microphone, phone,
  green screen, webcam, export, language, projector, shortcut. Of 69 everyday words tried in the app,
  29 found nothing before and 4 after (those four name things the app does not have). A query of three letters or fewer only matches at the start of a word,
  so "ndi" no longer returns "Kendi" and "lut" no longer returns "Bulutsu". The template search also
  looks at the translated names, which the English interface could not search before.
- **"Application audio" no longer looks empty.** In Audio Sources, the line that says no application
  is playing, or that per-application capture is unavailable, was folded into the info button of a
  different label, leaving a bare heading. A note directly under a heading now stays there.
- **Screen source: refresh rate and OBS** (#421). A screen or window on a media layer now has a
  **refresh rate**: 5, 15, 30 or 60 fps. Without a limit Chromium captures at 30 fps (measured), so
  that is the default; a lower rate reduces the capture load for slides or a chat window. The screen
  also reaches a connected OBS browser source the way a webcam does: the app relays JPEG frames
  (about 12 a second, at most 960 px on the long edge), and only while a stream page is connected.
  Checked in the app on Windows with an isolated profile: 15 and 5 fps requests measured 15 and 5
  frames a second, a stream client received 71 frames in 6 seconds under the screen's key, and
  encoding stopped when it disconnected. The layer is still empty in a video export.
- **Color key: spill suppression and edge feather** (#419). Two more settings on the media layer's
  color key. **Spill suppression** (chosen color only) lowers the key's dominant channel on the
  pixels that stay visible, where it exceeds the larger of the other two channels: the green cast a
  screen leaves on hair and shoulders. A key color with no clear dominant channel (gray, yellow) is
  left alone. **Edge feather** (0–12 px) blurs the matte with a box average and never raises alpha,
  so the cut softens inwards and the screen color does not come back at the edge. On a 960×540 frame
  the key costs 2.1 ms, spill adds 0.1 ms and the feather 2.3 ms (Node, same machine); both are off
  by default, and with them off the output is unchanged. `tests/media-key-edges.test.js`.
- **Screen and window source on the media layer** (#421, #1024). Next to a webcam and a video file, a
  media layer can show one of this computer's screens or windows, picked from a list the main process
  reads. Windows and macOS are supported (a macOS Screen Recording refusal shows as a message); Linux
  only with an X11 display (`DISPLAY` set or an x11 session, XWayland included), and a Wayland session
  without one gets a reason instead of an attempt. Web page layers still cannot capture the screen.
  At that point the source was not relayed to the OBS browser source (see the entry above); it is
  empty in a video export.
  Checked in the app on Windows with an isolated profile: a 1920×1080 screen and a single window both
  opened and drew a picture, no selection showed "Choose a screen or a window.", and closing the layer
  stopped the stream. `tests/screen-capture.test.js`.
- **Color key on the media layer** (#419, #1022). A media layer can make a chosen color (a green
  screen) or the dark or bright side of the picture transparent, with threshold and softness; the
  layer underneath shows through the hole. It works on the source frame before fit, kaleidoscope and
  colour filters, at most 960 px on the long edge, and is off until a layer turns it on. A paused
  video is not keyed again until its frame or the settings change. The per-pixel test compares
  squared distances and takes a square root only inside the soft edge: on a 960×540 frame the colour
  key went from 7.0 to 1.6 ms and the brightness key from 2.2 to 1.2 ms (Node, one machine), with
  identical output. `tests/media-key.test.js` checks it against the plain formula on 240 setting
  combinations.
- **Ink Flow**, a built-in two-pass Studio background: ink drifts through a flow field and three bands of the spectrum lay down new colour, something a single-pass shader cannot do.
- **Video layer transport** (#905). A video file on a media layer now has **speed** (0.25–4×), **in and out points**, a **beat-locked loop** (1, 2, 4, 8 or 16 beats, restarted on the app's tempo grid, the same one the LFOs use) and a **position** slider that scrubs the video live on every output and the panel preview without saving anything. The live player, timeline clips and video export use one formula, so an export with these settings is frame-exact like any other; with the defaults the formula is the old one. Measured in the output window on a 10 s test video: normal speed advanced 0.25 s per 250 ms, 2× advanced 0.51 s; a 2–4 s region wrapped from 3.73 back to 2.04; a 4-beat loop at 120 BPM restarted every 2 s (1.87 → 0.14); scrubbing to 70 % landed on 7.15 s.
- **No more empty mode previews.** Fireworks, Lightning, Attractor Field, Now Playing and Studio showed a black card in the mode picker, and Spectrogram, DJ Waveform, Lissajous, Confetti and Particles a half-drawn one. Three causes, all measured:
  - The demo signal used by the panel preview and the thumbnails held the bass at its ceiling (1.00 for the whole run), so the beat detector fired once in five seconds and beat-driven modes never started. The bass now has headroom (0.69–0.97) and the detector finds the two kicks a second; the kick term also no longer slams the upper bins to full on every beat. With no audio playing, the panel preview of these modes now moves too.
  - A thumbnail was the single frame at 1.5 s. It is now drawn for 6 s and the fullest of the candidate frames after the second second is kept (blown-out flash frames are not picked). Studio shows its first built-in shader and Now Playing a sample track.
  - All 120 shipped thumbnails were redrawn.
- **Ropes stay on screen.** The rope physics took one step a frame with three constraint passes, so the ropes stretched like rubber and the sag depended on the frame rate: at 1080p the middle of the top rope hung 1.66 screen heights down at 60 fps, 4.1 at 30 fps (video export), 0.81 at 144 fps, and only the two ends were visible. It now runs in fixed steps of at most 1/120 s with sixteen constraint passes: the same sag (about 14 % of the height) at 30, 60 and 144 fps and at 4K, with the lowest rope on screen.
- **Ripple Grid rings are visible.** The ripple's crest sat 78 px behind the wave front while the ring faded out after 9 % of the width, so at small sizes the grid barely moved on a beat. The ring shape now scales with the ring width, with the crest on the front.
- **Fireworks open up.** Drag stopped each burst early: measured over the two seconds after a beat, 90 % of the sparks stayed within 7–10 % of the short side from the centre. With lower drag and a stronger base speed that is now 26–34 %. Each spark draws the last 45 ms of its path instead of the last frame's, so trails no longer shrink at high refresh rates.
- **Four new CaYaDev MilkDrop presets** (60 in the pack): Stained Glass, Thunderhead, Hologram Globe and Double Helix. Each compiles in MilkDrop 2 (checked with the SDK compiler), was run for 90 seconds without fading out, blowing out or freezing, and was compared frame by frame with MilkDrop 2 itself; they draw in 6.5–7 ms a frame at 1080p on the development machine.
- **Reaction-Diffusion**, a new visualizer mode in Generative Systems (#1025). Two chemicals on a small grid (at most 96 cells on the long edge, drawn scaled to the canvas): each step the neighbours diffuse and a feed/kill rule grows coral-like structure. The bass moves the feed rate a little around the value that keeps a pattern alive (about 0.050–0.060, kill 0.062), so the grid neither empties nor fills solid. The seed is fixed, so the same frames give the same picture, and the canvas stays transparent outside the pattern. 0.44 ms a frame at 1920×1080 with `npm run bench -- --uncapped`. Named apart from the Studio background shader "Reaksiyon Deseni". `tests/reaction-mode.test.js`.
- **Ten new visualizer modes** (#905): Capsule Wave, Stage Equalizer, Hex Spectrum, Liquid Spectrum, Dot Wave, Neon Rings, Corona, Spiral Spectrum, Star Warp and Orbitals. They read the same colour, bar-count, gap, thickness and glow settings as the existing modes and keep the canvas transparent.
- **Eight new backgrounds**: Color Cloud, Silk, Paper Layers, Diagonal Stripes, Dot Pattern, Neon Sunset, Dunes and Night Sky, each with five settings of its own. The first five are calm grounds meant to sit behind text and a logo.
- Measured with `npm run bench` at 1920×1080 on the development machine: all eighteen held the display rate with no frame over 33 ms. That is one machine with a discrete GPU; nothing slower was measured.

### Interface

- **The T-bar and scene transitions keep each scene's effects and lyrics.**
  - **Effects:** the incoming scene's effect chain (CRT, chromatic aberration) was applied to the
    whole mix. With the T-bar held at 0–10 %, the outgoing scene already bent and fringed, and
    releasing at 0 % dropped the effect in one frame. Now each scene is drawn with its own chain
    before the mix, in the T-bar and in timed transitions.
  - **Lyrics:** moving to a scene without a lyrics layer cleared the automatically found lyrics at
    once. During a transition, or with the T-bar held, the outgoing scene lost its lyrics, and
    they came back a moment after a cancel. They now stay until lyrics lookup is turned off.
  - **Thumbnails:** a scene's thumbnail was taken 1.4 s after it was applied, in the middle of a
    2.5 s transition. After a T-bar cancel, the cancelled scene got the live scene's picture, and
    the Cued monitor showed it. It is now taken only once the transition is over and the scene is
    still live. Thumbnails already saved wrong are replaced the next time that scene goes live.
  - **Release at 0 %:** output windows, the web overlay and Spout showed the cued scene for one
    frame when the T-bar was released at 0 %; the panel preview did not. Outputs receive the
    cancel and the old configuration as two messages, and a frame drawn between them used the
    cued scene's settings for layers both scenes share. The cancelled scene's configuration is
    now held for drawing until the next one arrives. Recorded frame by frame on an output: the
    cued scene appeared at +21 and +39 ms before, and in no frame after.
  - `tests/tbar-transition-fx.test.js`, `tests/tbar-cancel-gap.test.js`.
- **A locked floating window shows no bar.** Lock Position only stopped dragging: the bar still
  appeared under the mouse, and its corner and S/M/L buttons moved and resized the window anyway.
  With the lock on, the bar is hidden and those commands from the window are ignored; the same
  buttons in the panel still work, and Esc still closes it. `tests/floating-lock-bar.test.js`.
- **Resizable Scene page panels.** The library shelf under the preview had a fixed height, so on a
  wide window it shrank to one row of cards. Drag the divider between the preview and the shelf, or
  between the side panels (Layers, Inspector) and the centre, to resize them.
  - Sizes are kept as a share of the window, not in pixels: a larger shelf stays larger by the same
    share when the window grows or shrinks. The preview and the shelf never get smaller than 150 px,
    and the centre column keeps at least 420 px.
  - Double-click a divider to reset it. Settings → Application → Panel → **Reset Panel Sizes**
    resets all of them. Dividers also move with the arrow keys.
  - Sizes are saved on this computer only: not in the settings file, the full backup or the
    redundancy backup.
- **Example scenes on first launch.** A new user had no saved scenes, so the Live page's scene
  grid, F-keys, TAKE, the T-bar and Auto VJ (scene source) did nothing until they saved one
  themselves. The empty grid, and the empty scene lists on the Time page and in the Library, now
  offer **Add example scenes**. It builds eight scenes from the ready-made templates (MilkDrop Flow,
  Hyper Tunnel, Aurora, Galaxy, Fireworks, Synthwave, Stained Glass, Lorenz) on F1–F8, the same way
  applying a template and pressing Save would, without changing the live picture. Checked in the
  app: each scene's layers match what applying the same template from the Library produces, and
  each one draws.
- **"Press ESC to return to the panel."** On a one-screen computer, Open Visualizer covers the whole
  panel, and the only hint on how to get back was the panel's own footer.
  - A short note now appears at the bottom of the output for three and a half seconds, but only
    when the output opens on the same screen as the panel. It never shows on a projector or second
    screen, nor while Escape is locked, nor in automated runs.
  - It is drawn on the page, not on the canvas, so Spout, the overlay and exports never carry it.
  - The note appears at most three times per profile. A laptop mirrored to a projector is one screen
    to the app, so without a limit the audience would see it every time the output opens.
- **Setting labels wrap instead of being cut off.** At 1280×720 (a 1080p laptop at 150 % scaling)
  labels such as Blackout Duration, Beats per Bar, Floating Window Opacity and Enable Dynamic Colour
  Theme ended in "…". They now take a second line before they shorten.
- **The process count in the audio source list is readable in every theme.** "6 processes" was
  drawn at 60 % opacity on top of the secondary text colour: contrast 2.6–3.6 against a 4.5
  threshold (5.8 in High Contrast against 7). It now uses the secondary colour as is: 5.8–13.8.
  The note only appears while a multi-process program plays sound, so the self-test caught it
  only on such a machine.
- **Light theme notes clear the contrast check.** The quieter text colour `#5b6170` measured 4.46:1
  on the display and frame-rate notes (threshold 4.5). It is now `#545a68`. The primary muted colour
  stays darker.
- **Application audio shows program names, not paths.** Some processes appeared as
  `C:\Windows\System32\cmd.exe`; the list now shows `cmd.exe`, and capture still matches the full
  path.
- **The colour presets hint pointed at colours "below"** that are not on that page any more. It now
  says to set the background colours on the Scene page.
- **The Cued monitor shows a picture for every scene.** A scene that had never been live showed only its colours and a list of its layers. It now shows the rendered preview of its MilkDrop preset, or of its background and top visual together (the visual's preview is laid over the background's with screen blending, close to how the layers combine on screen; at first only the top layer was used, so Aurora showed as a wave on black). No second renderer runs for it: a continuous preview of the cued scene would take its frames from the live output on the same GPU.
- **Layer rows and Live faders show the mode they draw.** Only MilkDrop layers had a picture; visualizer and background layers showed a generic icon. They now show the same rendered preview as the library shelf. Text, logo, Now Playing and media layers keep their icon.
- **Automation lanes no longer show Turkish in the English interface.** A lane's target was drawn on the timeline canvas as "group · name" built from the Turkish catalogue, so the English UI read "Ses · Duyarlılık [0..4]"; the target button and the picker's group headings did the same. Each part is now translated. Canvas text is invisible to the UI audit, which is how it slipped through; found in the README screenshots.
- **"Deep Analysis" in the English menu.** The Audio setup page had two entries both called Audio
  Analysis: the sensitivity settings and the key / chord / loudness meters. The second is now Deep
  Analysis, as the README already called it.
- **Scenes whose MilkDrop layer uses the default preset show a picture.** With no preset chosen, the
  engine draws the first built-in preset, but the panel asked for no thumbnail at all. MilkDrop Flow,
  for example, was a "2 Layers" caption on the Cued monitor. The panel now uses the preset the
  engine actually draws. A preset that arrives later now also reaches the Cued monitor, not only the
  grid cards.
- **The Streaming Output note said Spout output was not available.** It is, under Spout / Syphon Output. The note now points there; NDI is still not available.
- **One spelling in the English interface.** Nine strings said "colour" while about 150 said "color", sometimes on the same card (Color Theme next to Colour Preset). They now all say "color"; the background mode is Color Cloud.
- **Scene grid cards show what the scene looks like.** Scenes that had never been live were a colour gradient on the Live page. They now use the same rendered previews as the Cued monitor.
- **During a held T-bar mix the grid marks the right scenes.** The panel applies the incoming scene when the mix starts, so the grid's Live badge jumped to it and the outgoing scene, still on screen, had no mark. As on a vision mixer, the outgoing scene now keeps the Live badge until the transition completes, and the incoming one shows as Cued. The Live monitor already read "old → new · %".
- **T-bar on the Live page** (#905). Between the Cued and Live monitors there is now a bar, as on a vision mixer. Dragging it from its resting end towards the other mixes the cued scene in with the scene's own transition type (crossfade if the transition is set to cut); the mix follows the bar, not a clock. Reaching the far end puts the scene live and the bar stays there for the next change, which runs the other way. Releasing it on the way holds the mix (two scenes half and half, as long as you like); bringing it back to the resting end undoes the change: the outgoing scene's layers were never torn down, so MilkDrop, particles and video carry on where they were instead of restarting. TAKE still runs the transition by itself and, during a held mix, completes it. Every output window, the OBS overlay and the panel preview follow the same bar. Keyboard: arrows, Page Up/Down, Home/End. Measured on two solid-colour scenes in the output window: 30 % gave 184/0/71 (red/green/blue), 70 % gave 76/1/181, 50 % held at 124/4/126, back to the start returned pure red with the first scene live again.
- **`show/tbar` on the control tree.** OSC, Companion and the remote protocol can drive the bar with an absolute position 0–1. A controller is ignored until it has been at the bar's resting end once, so a hardware fader left at the other end does not take a scene with its first message.
- **Scenes with the same layers now transition.** The output decided that a scene had changed from its layer structure alone, so two scenes with the same layers and different colours or settings switched with a cut even with a transition set. A manual scene change (TAKE, the grid, F keys, Auto VJ, the clip deck, MIDI/OSC, the remote) now counts as a change; dragging a setting still does not, the timeline keeps its own transitions, and re-applying the active scene restores its settings without restarting anything.

- **The remote protocol has a version.** `hello` now carries `protocol: 1`; it goes up only for a change that breaks existing clients, so a phone app or a show panel can tell whether it understands the app it connected to.
- **Remote control protocol documented** in [docs/REMOTE-PROTOCOL.md](docs/REMOTE-PROTOCOL.md): connecting, tokens, every message the app sends and every command it accepts, with the allow-lists. It is the contract for the built-in phone remote and for future controllers. `tests/remote-protocol-doc.test.js` fails if the allow-lists in the code and the page drift apart.
- **A new phone remote** (#443). The remote page was rebuilt in the panel's design and follows the panel's interface theme. Five pages: Live (output, blackout on every page, master opacity, Auto VJ, scene step, A/B crossfade, timeline transport, MilkDrop previous / next / random), Scenes (searchable cards in the scene's colours), Layers (show/hide and opacity for each layer), Appearance (visual and background modes with their thumbnails, colour presets, Studio presets) and Audio. Now playing shows cover art, tempo and a three-band level. On a tablet or desktop the navigation moves to the side and the Live page uses two columns. Sliders send at most one message per frame and are not pulled back by the echo while a finger is on them.
- **The remote writes through the fixed control tree.** Master opacity, crossfade, Auto VJ and layer commands use the same addresses and ranges as OSC, MQTT and Companion (`src/shared/osc-tree.js`), validated in the main process by the tree's own planner; named actions come from a short allow-list. There is no separate write path for the phone. Validation lives in `src/main/remote-commands.js` and is covered by `tests/remote-v2.test.js`.
- **MQTT and the remote see blackout, tempo and timeline state with OSC output off.** That state was only recorded while OSC output was enabled, so Home Assistant could show a stale blackout or tempo when MQTT ran on its own.

- **Layout editor rebuilt** (#905). Ctrl+Z used to leave the editor black: undo redrew the page behind it and the page pulled the preview stage back out of the editor. The stage now stays in the editor for as long as it is open. Arrow-key nudges and alignment leave their own undo step, and an edit made just before Ctrl+Z is no longer merged with the step before it. Keys are handled in one place and no longer reach the panel behind (Alt+1…5 does not switch pages under the editor). New: select several elements (Shift-click, Ctrl+A, or drag a frame on empty space) and move them together, align and distribute, show/hide and lock from the element list, Shift to keep a drag on one axis, Esc to cancel a drag, undo and redo buttons, a pixel readout of the selection, and a shortcut list (F1). Dragging writes the setting once per frame instead of once per mouse event. Checked live by `scripts/ui-layedit.js`.
- **Adding a track after undo works.** The timeline's New Strip menu kept the model it was built with. When the track list was replaced from outside (undo, a scene, MCP) and the panel refreshed in place, a track added from the menu went to the old model and was silently lost. The self-test caught it; `tests/timeline-panel-reuse.test.js` covers it.
- **One left edge in the inspector.** The dot that marks a changed setting reserved its own column, so labels started 11 px to the right of the notes and buttons in the same pane. The dot now sits in the margin and labels, notes, buttons and section titles share one edge; labels also get that width back before they are shortened.
- **MilkDrop library search is no longer flush against the card edge.**
- **Interface text no longer invalidates the shipped mode thumbnails.** The thumbnail key included the translation table, so every new interface string made all shipped thumbnails stale and they were redrawn and committed again with each change. The table is no longer part of the key.

- **Selecting on the timeline no longer blinks the output.** Clicking a clip, touching clips with the lasso or pressing to start a drag opened and closed the clip edit session, and each of those sent the full configuration to the outputs and rebuilt the preview even though nothing that is drawn had changed: the picture dropped to black for a frame and the visualizer restarted, mid-show. The panel now compares the configuration that goes out (without the edit session) with the last one sent and sends nothing when it is the same; page renders go through the same check before touching the preview. Selection is UI state only; real edits still go out. Layer-list selection was already clean. `tests/live-selection-output.test.js`.
- **Drag an unselected clip in one gesture.** Pressing on a clip that wasn't selected selected it and opened the edit session, which rebuilt the timeline model under the drag, so the first press only selected and a second press was needed to move. The session now waits until the drag ends, the drag re-binds to its clips by id if the model is rebuilt, and a 4 px threshold keeps a plain click from nudging the clip. Group drags keep each clip on its own track. `tests/timeline-tl2.test.js`.
- **Multi-track copy / paste keeps the layout.** Copied clips stored track offsets that counted automation tracks, and pasting dropped clips onto the anchor track whenever the offset landed on an automation, locked or missing track, so clips from three tracks could collapse onto one. Offsets now count clip tracks only, are ordered deterministically (track, then start), and a paste that runs past the last clip track appends new clip tracks at the end (it never clamps or reorders). If any target clip track is locked the paste is refused as a whole. Duplicate uses the same path. `tests/timeline-tl2.test.js`.
- **Shelf highlight follows the selected layer.** The highlighted card was set only when a shelf was built, and the Visual and Ground shelves were not rebuilt when the selected layer's mode changed, so a lyrics layer drawing Chroma Wheel could still show Oscilloscope (XY) highlighted. One shared sync now runs after every paint and moves the highlight in place on all five shelves (Visual, Ground, MilkDrop, Template, Scene), whether the change came from the layer list, the inspector, MCP, undo or a selection change. The shelf is not rebuilt, so its scroll stays. `tests/shelf-current-sync.test.js`.
- **MilkDrop in Add Layer.** A MilkDrop card next to Visualizer adds a visualizer layer in MilkDrop mode with a calm built-in MilkDrop 3 preset (Twelve Moons), selects it and opens the MilkDrop shelf. If another layer already shows the shared preset, the new layer is Independent so the two don't draw the same picture. `tests/layer-tools-mcp.test.js`.
- **The MilkDrop picker only loads onto a MilkDrop layer.** Picking a preset in the list, Previous / Next, Random and Back to Default used to convert the first visualizer when the selected layer was something else. With a non-MilkDrop or locked layer selected the picker now refuses with a short note; with nothing selected it uses the shared MilkDrop layer or adds one. **Redirect Modes to a Matching Layer** brings back the old behaviour. MIDI / OSC / show-step mode changes now skip locked layers. `tests/milkdrop-guard.test.js`.

- **Modes only change the layer you selected.** With a background layer selected, picking a visual mode used to switch the topmost visualizer layer instead (and the MilkDrop shelf converted the first visualizer). Shelves that don't fit the selected layer now stay visible behind a lock scrim with the reason and a way out (go to the matching shelf, clear the selection, or convert the layer to MilkDrop); with nothing selected a mode adds a new layer, as the shelf line already said. **Settings → Redirect Modes to a Matching Layer** (off by default) brings back the old behaviour. `tests/mode-target.test.js`.
- **Converting a layer to lyrics opens the lyrics library.** Switching a text layer's source to lyrics on Windows now starts with "Follow the playing track" on (like the ready-made Lyrics layer) and jumps the inspector to the Lyrics Library tab instead of leaving it at the end of the tab strip. 3D Geometry and Feedback layers no longer show Color Mode / Color / Glow controls those engines never read. A table test walks every visualizer and background mode. `tests/layer-mode-sections.test.js`.
- **Timeline editing is smooth.** Every page render rebuilt the whole timeline (canvas, toolbar, inspector), and a stale or non-editable selection (after undo or removing the selected clip) re-entered the clip target and asked for another full render: 46–52 rebuilds per 500 ms, the flicker and jumping. The panel is now reused when its structure is the same (only the heads and inspector refresh, scroll, caret and selection stay), and a selection that can't be a clip target no longer re-renders the page. `tests/timeline-panel-reuse.test.js`.
- **Layout editor keeps its view.** The preview stage was `overflow: hidden`, which browsers can scroll: focusing a box dragged outside the frame (Tab, the element list) scrolled the stage, so half the picture disappeared and the preview stayed shifted after closing. The stage now clips without scrolling, the view only changes from **Fit Frame / Show Surroundings**, and boxes outside the frame stay visible and grabbable. Every placeable layer is listed, including hidden, muted, not-drawn and locked ones (marked), instead of only what the renderer drew at that moment; dragging and arrow keys keep a 24 px piece inside the frame, locked layers don't move, and **Bring Into Frame** pulls a stray element back. `tests/layout-editor-viewport.test.js`.
- **The preview's aspect-ratio picker lines up with the icon buttons.** The global `select` margin pushed it 3.5 px down and the native arrow looked oversized; it now matches the buttons' height, colour and baseline.

- **Timeline right-click menus are fully English again.** Empty-track, clip, marker and automation menus still used Turkish for several lines and for the “Double-click” badge; those strings now go through the i18n table, and `tests/timeline-context-i18n.test.js` checks them. Composed “Transition type/ease: …” rows translate each part.
- **Timeline auto clip titles match the UI language.** Shelf “Scene 1” / “Forest” while the clip still showed “Sahne 1” / “Orman” — `clipLabel` and the source picker now use the same i18n resolution as the shelf (stable source ids, no rewrite of user-named clips). Covers scenes, colour presets, visualizers and the clip deck.
- **Colour-preset playback no longer sticks on a future clip; unrelated action/media clips are not replayed when a palette on another track enters or leaves** (edge-trigger per track; palette winner restored declaratively). With Forest from 0 and Night from 2 s, seeking or playing back before Night’s start re-applies Forest; selection alone does not drive output. `tests/timeline-palette-order.test.js`.
- **Snap grid offers 1 s and 0.5 s steps** beside bars/beats/frames, plus Off for free placement. Ruler unit stays independent of snap. Alt+drag still suspends snap; Start/Duration keep fractional values. `tests/timeline-snap-seconds.test.js`.
- **Use Timeline** (#972). One switch puts the output on the timeline at the playhead, without
  starting playback. Each visual clip composes its own layers for its own time only, so saved scenes,
  templates and your manual settings are never changed; switching it off leaves the output exactly as
  it was. With it on, selecting a single clip makes the normal Scene panels edit that clip's own copy.
  Actions fire once when playback runs into their clip, not on a seek or an undo. It replaces the
  Apply Immediately toggle. The live output, the panel preview and the export draw the same
  composition: 17 transition styles were compared at 6 points each between the live and the export
  path.
- **The web output follows Use Timeline.** The playhead clock went to the output windows and to
  Spout/Syphon but never to the web page, so in OBS the page stayed at second 0 and showed black
  wherever no clip starts there. The clock now reaches the page when it changes and when the page
  connects, and is moved onto the page's own clock if OBS runs on another computer. Measured on a
  copy of a real profile: before, the page sat at 0 s while the panel played at 6 s; after, both
  read the same time and the page drew the composed clips. `tests/web-show-clock.test.js`.
- **Automation and modulation can reach every setting the panel has.** The target list missed
  MilkDrop's own audio input: its gain, MilkDrop's separate sensitivity, sat in the general Audio
  group as "Gain" with no range. Now it has its own MilkDrop Audio Input group and is found by
  "sensitivity". Text, Now Playing, media, feedback, MilkDrop timing and Master Opacity were
  missing too. Each layer's own settings are targets: 23 of 117 layers in a real profile carried
  their own Sensitivity, and the general target only reaches the first layer. Names and ranges come
  from the panel's sliders. Before, 104 targets had no range, so Sensitivity stopped at 1, and 57
  showed raw English keys; now none show a raw key, and only MilkDrop's two step-only settings (mesh
  and internal resolution) have no range. Saved tracks keep their paths.
  `tests/automation-targets.test.js`.
- **Several timelines** (#959). The Time page has tabs: create, rename and switch timelines, and set
  one passive without deleting it; a passive timeline drives neither the output nor an export. With
  the loop off, the last clip's state stays after the end instead of clearing. **Include Timeline**
  in Export (off by default since #973) applies the timeline's scene clips and automation to the video.
- **Cue markers with GO** (#988). A marker can be set to **Cue: hold here**. Playback stops there on
  every output window, the preview, the overlay and a backup machine at the same time, with no
  overshoot. **GO** (also <kbd>Enter</kbd> in the editor) resumes until the next hold; while playing
  it jumps to the next marker. Exports ignore holds, so they stay linear and frame-exact.
- **Visualizer is a real timeline clip type** (Type list, source list, apply path) alongside scene / preset / palette / media.
- **Timeline scene clips link to the full Scene editor.** A clip is still a reference (timing/transition stay on the clip); “Open scene” jumps to the Scene page so layers and effects are not mistaken for missing inspector fields.
- **Layer Groups A/B crossfader no longer wraps in a narrow inspector.** The A / value / B row and the A / Mid / B buttons stay on two clean grid rows at ~340 px.
- **MilkDrop Previous / Next / Random / Lock no longer jump the inspector scroll.** The scene inspector keeps its scroll across in-place refreshes (double rAF, focus parked without scrolling) and resets only when you select a different layer or the scene.
- **Preset shelf card-size slider works.** The template grid now follows the same `--sv-card` size as MilkDrop / Image / Ground; `ui-cardsize` covers the Preset tab too.

- **A new panel** (#905). The picture sits in the centre, with tools around it on floating surfaces.
  The top bar has the page tabs (Scene, Live, Time, Studio, Output), the screen picker, search,
  undo and redo, and a Simple switch that hides what you rarely use. Everything else moves to Setup
  behind the gear: audio, lighting, show, control, library and settings. All themes stay.
- **Scene page.** Layers on the left, with solo, mute, lock, on/off and a drag bar for opacity, and
  drag to reorder. An inspector on the right shows only what the selected layer or engine reads.
  A shelf under the picture holds the library (MilkDrop with thumbnails, visuals, backgrounds,
  templates, scenes) and the tools (effect chain, modulation, groups).
- **Live page.** Cue and live monitors with a TAKE button, a scene grid with banks and F keys, layer
  and output faders, effects on the chain, tempo, Auto VJ, the MilkDrop queue and the clip deck.
- **Time, Studio and Output pages.** Time puts the preview above a full-width timeline, with coloured
  clips, section markers and curves you can read at a glance. Output has a destination list on the left,
  the preview in the middle with the export queue under it, and the settings on the right. Studio has
  tabs; the shader list shows a small picture of each shader, and the two generators put their result
  large in the middle of the page.
- **The preview works from where it is.** On every page it carries the aspect ratio, safe area, grid,
  pause and fullscreen controls, plus beat, tempo, chord, level and frame rate. The page background picks
  up the colours of the picture.
- **Start and stop instead of on/off switches.** The stream server, MIDI, OSC, gamepad, MCP, lighting
  outputs, texture sharing, mapping, the clip deck and Auto VJ show their state and one button. The
  timeline goes live when you press play or link it to the output. Stream settings can be changed before
  the server starts.
- **MilkDrop layers are Shared or Independent**, chosen on the layer itself.
- **Setup is one tree.** Only the open category shows its sections; the others wait as headings with a
  running light and a count of changed settings. Sections group their settings into panels that fold, and
  long help text stays out of the way until you ask for it.
- **Momentary effects on Live.** Flash, strobe, blur, kaleidoscope, glitch and negative apply while you
  hold the button. They are never saved. Strobe stays at three flashes a second while flash limiting
  is on. `flash` and `strobe` are also regular effects now, so the chain has 42.
- **Undo and redo** for everything in the scene, not only the timeline.
- **The Time page shortcut list is in English again.** The list was rewritten for the new keys but
  most of its lines had no English text, so the English panel showed them in Turkish. Found by
  `npm run ui-audit`; `tests/timeline-shortcuts-i18n.test.js` now checks every line.
- **Time page timeline tabs sit clear of the card edge** and use the flat outline of the other
  panel buttons instead of the old bordered style. Found by `npm run ui-layout`.
- **`npm run ui-walk` works on a fresh profile on any system language.** It opens the panel in
  Turkish, saves one scene when the profile has none (so the scene shelf and the Live TAKE checks
  have something to use), and searches a logo setting that exists outside Windows too.
- **Search finds layer settings.** A result selects the layer, opens the right tab and highlights the
  control. If the scene has no layer of that kind, the result says so and adds one.
- **One path for the picture.** Every scene is now a layer list, and the separate Background,
  Visualizer, Text, Now Playing, Media, Logo and Visual Objects cards are gone. All their settings are
  on the layer, including extended ranges, each image's motion and audio reaction, Studio preset
  parameters and the Now Playing status line.
- **Settings upgrade once and one way.** The first v4 start converts settings and saved scenes to layer
  lists and keeps a copy as `settings.v3-backup.json`. Settings saved by v4 do not open in 3.x.

### MCP

- **Timeline editing tools** (seven new, 104 in total): `sv_timeline_inspect` reads the whole model without the 40-item cut and can report what plays at a given time; `sv_timeline_edit_track`, `sv_timeline_edit_clip` (add / update / remove / split), `sv_timeline_set_keys`, `sv_timeline_edit_marker`, `sv_timeline_set_options` (tempo, loop, snap, fps, Use Timeline) and `sv_timeline_bank`. Editing uses the same permission as `timeline.*` in `sv_patch_config` (Full mode, off by default); locked tracks are respected. `tests/mcp-timeline-edit.test.js`.
- **`sv_duplicate_layer` and `sv_lyrics_library`** (106 tools in total). `sv_duplicate_layer` copies a layer right above it with a new id, like the panel's Duplicate (Scene editing permission; a locked layer can be copied and the copy stays locked). `sv_lyrics_library` reads the lyrics library with list, search and get; it is Windows only and says so elsewhere. `tests/layer-tools-mcp.test.js`.
- **`sv_add_layer` adds MilkDrop layers** with type `milkdrop` and an optional `presetId` (default: a built-in MilkDrop 3 preset).
- **`sv_load_preset` takes `layerId` and the built-in MilkDrop presets.** A wrong-kind, locked or unknown layer returns a clear error and changes nothing; the result says which layers show the shared preset and warns when none does. `sv_list_presets` now lists the built-in MilkDrop presets too (they were in the panel but not reachable over MCP). `tests/milkdrop-guard.test.js`.
- **`sv_set_visualizer_type` / `sv_set_background_type` take `layerId`** and return a clear error for a wrong-kind, locked or unknown layer, or when several layers could be meant, instead of silently changing the first one.

### Performance

- **The output window opens faster** (#905). Packaged builds load the visualizer page from one script
  instead of 85. Median time to the first frame fell from 646 ms in v3.1.7 to 553 ms, and limited to two
  logical cores from 1161 ms to 1072 ms. Without this step v4 would have opened slower than v3.1.7.
- **Changing a setting no longer costs the output a frame** (#905). Each full settings send copied a
  291 KB MilkDrop tag table to every window, which only matters when auto advance picks from a tag.
  With the CPU slowed 4 times, the output's longest frame during a send fell from 67-93 ms to 13.5 ms.
  The OBS overlay no longer receives the scene list at all, so its first message fell from 704 KB to 24 KB.
- **The panel costs less while an output is open** (#905). On an RTX machine the panel fell from 21-29%
  to 13-17% CPU and total memory by about 200 MB. On a Radeon 610M the panel fell from 26-38% to 14-20%.
  The preview draws smaller while an output is open, unless Preview Rate is Full, and preset thumbnails
  wait until the output closes, so undrawn ones stay blank until then.
- **Presets with many shape instances draw much faster** (#905). A custom shape runs its frame
  equations up to 1024 times per frame, and each run copied the shared inputs, the q variables and the
  shape's base by looking up their names. In the slowest presets of a 300-preset sample that was 20-45%
  of the frame. It now copies by index, as the per-vertex path already did, and wave points do the same.
  Main thread draw time fell 21-49% on seven of the eight slowest presets, for example from 47.8 to
  60.2 fps. The eighth has no shapes and did not change. Output is bit for bit the same on all 10,347
  corpus presets in both compatibility modes.
- **The main process no longer keeps preset text in memory** (#905). With 10,392 presets its working set
  fell from 311-323 MB to 175-192 MB, its peak from 318-325 MB to 180-197 MB, and the app's total by
  about 110-180 MB in real scenes. Text is read from the file when a preset is drawn or edited, about
  0.3-0.8 ms per preset, and the last 32 stay in memory. Starting an export takes about 1.3 s longer at
  that library size, because the export window still gets every text up front.

### Visualizer

- **Each MilkDrop layer can run on its own** (#905). A layer with its own preset used to stay on that
  preset. It can now advance on its own interval, in seconds or bars, in order or at random, while
  the other layers keep theirs. The pool and hard cuts still come from the shared settings. Every
  screen, Spout/Syphon, the web output and a backup machine show the same choice per layer.
  `sv_set_milkdrop_cycle` takes a `layerId`.
- **Shared MilkDrop layers in one window show one choice** (#905). Each ran its own timer, so two
  shared layers drifted to different presets with auto advance on. This also changes an export with
  two shared MilkDrop layers and auto advance on: both now show the same preset.

### Lyrics

- **Automatic lyrics lookup** (#937). Off by default. When on, the playing track's lyrics are taken from
  a `.lrc`/`.srt` next to the audio file, then from embedded tags (ID3 USLT/SYLT, Vorbis `LYRICS`,
  MP4 lyrics), then from a local cache, then from providers you define (URL template with `{artist}`,
  `{title}`, `{album}`, `{duration}` and a JSON path or raw LRC). The provider list is empty by
  default, so nothing goes to the network; a failing or slow provider never blocks playback.
  Following the playing track depends on the Windows media session, so this works on Windows only.
- **Held syllables** (#938). Word end times, including A2 end tags (`<mm:ss.xx>` after a word), are
  parsed from timestamps only (no audio analysis). Karaoke fills the active word left-to-right and,
  when a word is held past a threshold, repeats the held vowel so "love" reads as "loooove" (and
  Turkish "yar" as "yaaar"), in the live output and the exporter. Short words and plain LRC look as
  before.
  Stretching is off by default: a held word stays "love" for its timed duration while the fill runs
  across it. Turn on "Uzatılan Heceyi Esnet" on a text layer for the "loooove" look; layers saved with
  it on keep stretching.
- **Timing tools in the lyrics editor** (#414, Windows, like the lyrics library): nudge the selected lines by ±0.1 s or ±1 s, and
  stamp the current lyrics clock on a line (Alt+Enter) or a word (Alt+.).
- **Lyrics editor text no longer shows twice.** With colouring on, the panel's general text box
  style overrode the editor's, so the raw text and the coloured copy were drawn on top of each other
  at different sizes. Only the coloured copy shows now, aligned with the caret.
- **Lyrics files come from the lyrics library only** (Windows). The Source tab of a lyrics layer no
  longer has its own "Load Lyrics File" / "Clear" buttons or file row; add files in the Lyrics Library
  tab. Follow the playing track and matching are unchanged. Platforms without the library keep the
  per-layer picker.
- **Follow the playing track is on for new lyrics layers on Windows.** Layers that saved it off stay
  off. Linux and macOS do not have the feature; it stays hidden and off there.
  Its factory default is now on as well, so the reset-to-default button only shows when it is off
  and brings it back on.

### Control and show

- **DDP LED count for large matrices** (#1065). The WLED (DDP) card takes the LED count, columns,
  rows and update rate as numbers. The panel ceiling of 1500 and the sender ceiling of 4096 are
  gone. The remaining ceiling is the DDP byte offset, 1,431,655,765 RGB pixels, which covers a
  128×128 matrix (16384 LEDs). Each packet still holds at most 480 pixels, and the update rate
  stays 1–60 Hz. Get LED Count keeps the number the controller reports. The address does not have
  to be a WLED device. With the color source set to Matrix and the MilkDrop card set to the live
  picture, the grid shows that frame. The top left stays the top left; serpentine only changes the
  wiring. MilkDrop is read one frame late so the visualizer does not wait. Other visuals are read
  from their own canvas, at most 256×256 samples. The eight-slice palette is unchanged for strips
  and for the other light outputs. Checked with a fake WLED server, a loopback listener and a fake
  WebGL readback, not a physical panel.
- **Full backup and restore.** Back Up / Restore Settings wrote only the settings: saved scenes and
  color presets were left out, and so were the files the scenes use, so a setup moved to another
  computer opened with empty layers. **Create Full Backup** writes one `.svbackup` file:
  - the settings, scenes and color presets;
  - the user presets (Studio and MilkDrop);
  - the logo, video and lyrics libraries;
  - the MilkDrop textures (the same choice as the show package);
  - the videos the scenes use from outside the library, including layers that are switched off.

  Videos are optional; the card says how many the scenes use and how large they are.
  **Restore from Full Backup** shows what the file holds before anything is written. It adds library
  items under their own ids, so the scenes still find them, and the backup's version wins where an
  id already exists; nothing that is missing from the backup is deleted. Videos from outside the
  library go to a `restored-media` folder and the scenes are pointed there. On the same computer,
  where the original files still exist, the paths are left as they are. The archive is read as
  untrusted: ids, names and extensions are checked before anything is written, large files are
  copied without loading them into memory, and every file is checked against its CRC.
  An entry that cannot be written (a name Windows refuses, a locked file) is skipped and counted;
  the settings still come back.
  Checked in the app with two profiles: a backup from one, restored into an empty one with the first
  one's folders removed, brought back the scene, preset, logo, texture and both videos. The videos
  pointed into the new profile and played (HTTP 206), and Pre-show Check reported the scene's files
  in place. The settings-only JSON file is still there as **Settings Only**.
- **The backup machine gets every file a show can use.** The show package skipped the video of a
  layer that was switched off or muted, so turning that layer on after a takeover showed nothing.
  It now carries every video a scene can show, from the live scene and every saved scene: the same
  slots Pre-show Check reads. Video export still opens only the layers that are drawn.
- **MilkDrop textures travel with the show package.** Imported presets reached the backup, but the
  textures imported with them stayed on the primary, so a preset that draws a texture looked
  different on the backup. The package now carries the textures imported with MilkDrop packs and
  the ones user presets ask for by name from the primary's texture folder. The backup looks in its
  own folders first and then in the package, by the original file name; open windows reload the
  list when a package arrives or the role ends. A backup also used the primary's texture folder
  path, which does not exist on that machine; it now uses its own. A backup on an older version
  asks without a list of kinds and gets only presets, logos and videos, instead of rejecting the
  whole package.
- **The settings backup file records the real version.** It always wrote `1.3.1`.
- **Tempo sync**: the modulation clock BPM can follow an Ableton Link session (listen-only) or a
  MIDI clock.
- **Matrix colour source for network lights** (#1023). Art-Net, sACN and WLED (DDP) can drive the
  fixtures as a row-major grid: each column has its own hue, and the audio level lights the bottom
  row fully and each row above it less. Columns and rows come from the settings when they are whole
  numbers of at least 1, otherwise from the fixture count as a near-square; cells past the count are
  not read. The three outputs share one colour function, and the strip modes send the same bytes
  as before. Rows are wired left to right on every row; a serpentine option came later (see above).
  `tests/led-matrix.test.js`.
- **MIDI clock out** (#434, #1019). Control → Tempo sends the modulation tempo as MIDI clock: start
  (`0xFA`) when switched on, 24 pulses per quarter note from the modulation BPM (120 when it is 0),
  and one stop (`0xFC`) when switched off. Off by default. It goes to one chosen output or to every
  connected one; the automatic choice leaves out the device being listened to, so an incoming clock
  is not sent back. After a stall at most four pulses go out at once. Each byte is its own Web MIDI
  message; sent together, Chromium rejects the packet and the start byte is lost.
  `tests/live-sync-features.test.js`. Checked against the 120 BPM pulse spacing; not checked with
  MIDI hardware.
- **Gamepad control**: Xbox, PlayStation and generic gamepads map to settings and actions with the
  same learn/mapping engine as MIDI.
- **Multi-instance remote**: commands from one instance's remote are forwarded to the other
  instances listed under Multi-Instance Remote, without loops.
- **Idle screensaver**: after a configurable silence the output window dims and shows a drifting
  clock and text.
- **Session recovery**: rotating settings snapshots; after a crash a corrupt settings file is
  restored from the newest healthy snapshot and the panel says so. If there is no snapshot to restore,
  the panel says the settings file could not be read.

- **sACN output, WLED and WLED Audio Sync** (#984), on the Lighting page, all off by default.
  **sACN (E1.31)** sends the same channels as Art-Net to a universe's multicast address or to one
  host, with priority and source name, and closes the stream when stopped. **WLED** gets pixels over
  DDP (UDP 4048, up to 480 per packet); **Find WLED on Network** sends one mDNS query and **Get LED
  Count** reads the controller's `/json/info`, only when pressed. **WLED Audio Sync** broadcasts the
  level, the beat and 16 bands to `239.0.0.1:11988`. All three go through the redundancy authority
  gate, so a backup machine never sends twice. Tested against loopback listeners and a fake WLED
  server, not a real controller.
- **Art-Net input** (#987). The DMX channels of one universe map to any slider or action, with
  Learn; a value above half fires an action, as with MIDI. Off by default, it listens on `127.0.0.1`
  unless you choose otherwise, refuses the universe the Art-Net output uses, and shares port 6454 with
  the redundancy witness.
- **MIDI Time Code chase** (#987). The timeline follows incoming MTC (quarter frames and full-frame
  messages at 24, 25, 29.97 drop-frame and 30 fps): it plays while code runs, seeks when it drifts by
  more than 0.15 s, and parks when code stops. An offset maps a show that starts at 01:00:00:00. Off
  by default. Not driven by real timecode yet.
- **MIDI controller maps with LED feedback** (#986). Maps for the Akai APC40 mkII, Novation Launchpad
  Mini MK3, X and Pro MK3, Korg nanoKONTROL2 and Ableton Push 2 add bindings that do not clash with
  yours, and the controller's LEDs show what they control. **Prepare Controller** and **Return to
  Normal Mode** send the documented mode commands to one chosen output; nothing is sent on start,
  hot-plug or when a map is applied. Off by default. Written from each vendor's protocol document
  ([docs/midi-controllers.md](docs/midi-controllers.md)) and tested with fake devices, not on the
  hardware.
- **HTTP API and a Bitfocus Companion module** (#989). **HTTP API (REST, OpenAPI)** on the MCP card
  (off by default) serves `/api/v1/openapi.json`, `/api/v1/tools` and `POST /api/v1/tools/{name}` on
  the MCP server: the same loopback address, token and permission mode, and requests with an
  `Origin` header or another host name are refused. `integrations/companion/` is a Companion module
  with actions, presets and feedback over the app's OSC tree; it is not part of the app's install.
- **MQTT / Home Assistant** (#991). Control → MQTT / Home Assistant (off by default) connects to the
  broker you name, publishes the show state to retained topics and announces itself to Home
  Assistant. Commands are read only with **Accept commands** on, and go through the same path as OSC
  input. No dependency is added; the client is plain MQTT 3.1.1 with TLS.
- **Step sequencers** (#982). Two sequencers in the modulation matrix, with 4, 8 or 16 steps, a note
  division and glide. The step comes from the draw clock and the tempo, so exports stay frame-exact.
- **LUFS meter** (#983). Deep Analysis has momentary, short-term and integrated loudness after ITU-R
  BS.1770 / EBU R128, with gating and **Reset Integrated**; **Loudness (LUFS)** is a modulation
  source and a column in the analysis export. Checked against the answers in EBU Tech 3341. It reads
  the preview's frames, so it is a monitoring meter, not a certified one.

### Export

- **H.264 Quick Sync on Linux when the driver rejects ICQ** (#904). The test encode used
  `-global_quality`, which FFmpeg turns into ICQ. A Tiger Lake machine rejected that with "Selected
  ratecontrol mode is unsupported", although H.264 Quick Sync itself works, so the app fell back to
  VA-API. H.264 now also tries constant QP (`-qscale:v`) with and without `-low_power`, after the
  existing attempts. Where the old arguments pass, they are kept. H.265 is unchanged, because on that
  machine `hevc_qsv` with low power failed and VA-API already works.

### Documentation

- **README: a "New in v4" section** (English and Turkish) with the Live page and T-bar, the phone remote, multi-pass shaders, video transport, adaptive resolution and the editing-speed work, each with its measurement. Corrected counts that had drifted from the code: 44 GPU effects (the effect list and two summaries said 40 and 42; Flash, Strobe, Tonemap and 3D LUT were missing from the list), 43 built-in shaders, 106 MCP tools (the table said 104). Quick start now names the panel as it is: **Library → Preset** and **Output → Streaming Output (OBS / Web)**. Adaptive resolution, which the README did not mention, is described under power and performance.
- **A new showreel at the top** (`hero.webp`, 3.8 MB instead of 5.1 MB): the two newest CaYaDev MilkDrop presets, the multi-pass Ink Flow shader under Liquid Spectrum, Corona over a night sky, the Lorenz attractor, synthwave and a broadcast card, after your own recording.
- **ROADMAP** records what was added in November, with measurements, and what was deliberately not taken.
- **The documents say where the project stands.** Readers and AI assistants were told the project was
  still being planned, for two reasons.
  - `docs/PLAN.md` opened with "the current release is v3.1.6; next comes v3.1.7" and listed 96 open
    tasks, many of which shipped long ago. It is now `docs/archive/PLAN-3.0.md`, headed as an archive,
    with the current state and examples of later-shipped tasks.
  - The ROADMAP's v4 section said work happened "on a separate `dev/v4` branch" and listed its stages
    as a plan. It now opens with where things stand (v4.0.0 on `main` as 4.0.0-beta, not released),
    gives each stage its status, and keeps the status table to released versions. The README's
    roadmap section says the same. (Release preparation later added one marked **v4.0.0 (beta)**
    column; see the next entry.)
- **Use cases, and everything since v3.1.7.** The README (English and Turkish) has a **Use cases**
  section with sixteen workflows, each linked to its feature section, and **New in v4** now covers
  every area. Feature sections describe what had only been in the changelog: the LUFS meter, step
  sequencers, word karaoke and lyrics lookup, several timelines and Use Timeline, cue markers, MTC,
  controller maps, Art-Net input, sACN, WLED, session recovery and the screensaver; the privacy list
  names what each new network feature opens. The ROADMAP lists every change since v3.1.7 by area
  with its pull request, says what has not run against real devices, and its status table has a
  **v4.0.0 (beta)** column. Stale text fixed along the way: the mode list said 70 (it is 71), the
  layer stack could no longer be switched off in v4, and the README still said 56 CaYaDev presets.
- **No comparisons with other products.** The archived plan no longer lists the products it was
  compared with. The timeline editor, the clip deck and its launch modes are no longer described as
  modelled on another program, the ROADMAP and code comments no longer point at other engines' open
  issues, and the README keywords no longer call the app an alternative to another player. Product
  names stay wherever they say what the app works with or reads: the MilkDrop 3 format and its hard
  cuts, the folders the importer searches, the programs that Spout, Syphon, OSC and Art-Net connect
  to, and the sources and preset collections the MilkDrop engine is measured against.
- **Interface names match the app:** Pre-show Check, "Don't Open the Status Window at Start", and
  Settings → Application.
- **All twenty panel screenshots retaken on the current interface**, with three new ones: the Live
  page (example scenes on F1–F8 and a T-bar held at 45 %), the phone remote, and the Layout Editor.
  - The generator's demo show now includes the example scenes, an effect chain, named macros with
    modulation routes, and synthetic audio for the panel itself. Before, the effects card was empty,
    the macros were eight unnamed knobs at 0 %, and Deep Analysis read "silent".
  - Two setup pages are now opened on the right section; their pictures had not been taken.
  - Panel PNGs are palette-quantized with dithering. The twenty come to 5.8 MB, against 10.2 MB for
    the old set and 22 MB unquantized; the mean channel difference is 0.5–2.5 levels.
- **The README opens with pictures.** Under the showreel comes the Scene page in motion with a demo
  scene (`showcase-scene.webp`), then the numbers, the gallery and an *Inside the app* grid: Live and
  the phone remote, the timeline, the clip deck, Studio, the MilkDrop editor, the Layout Editor and
  Recording. *New in v4* and *Why* follow as text. The same order in Turkish.
  - The clip is recorded from the panel's paint stream, about 10 frames a second; `capturePage`
    took about 360 ms a frame on this window. It is written only once the shelf's preset
    thumbnails have loaded, and the device-name check runs before and after the frames.

## v3.1.7 — 2026-11-03

### Performance

- **Much lighter than v3.1.6.** `npm run perf`, the same settings and a library of 10,392 presets, two
  alternating runs of each version on one machine:

  | | v3.1.6 | v3.1.7 |
  |---|---:|---:|
  | Total memory | 2,731 and 2,838 MB | 1,370 and 1,388 MB |
  | Total CPU (% of one core) | 174 and 158 | 131 and 131 |
  | Frame gaps over 100 ms in 60 s | 5 and 6 | 0 and 0 |
  | Longest frame | 227 and 253 ms | 27 and 27 ms |
  | Opening a visualizer window | 783 and 513 ms | 364 and 372 ms |
  | Opening the panel | 2.0 and 1.6 s | 1.8 and 1.6 s |

  Exports at 60 fps are unchanged: six scenes of 180 frames each came out identical, frame by frame. The
  intended difference is at other frame rates, where bar peak caps now fall at the right speed (#878).
- **A large preset library no longer costs memory and freezes in every window** (#906). Every window
  held the full text of every MilkDrop preset: 122 MB for 10,392 presets, and a freeze of 216-239 ms
  about every 11.5 seconds while garbage collection went through it. Windows now get a list without
  the text and ask for it when a preset is drawn, edited or mixed.
- **Compiling a shader no longer freezes the picture** (#907). Studio shaders, effects and the gradient
  background now compile in the background. The picture keeps running, the previous shader stays on
  screen until the new one is ready, and an effect joins once it has compiled. With an empty shader
  cache, the longest frame on the heaviest Studio preset in a real library went from 542 to 32 ms, and
  for the gradient background from 219 to 41 ms. Export still waits for each compile, so a video does
  not depend on compile speed.
- **The panel preview draws less while an output window is open** (#908). It redraws the whole scene, and
  while an output is open it now does so 20 times a second instead of 45. On a real scene, total CPU went
  from about 174 to 150 (% of one core). Audio in the panel stays at full rate, so tempo tracking for Auto
  VJ does not change. *Output › Power / Performance › Panel Preview* can keep it always smooth or always slower.
- **Output windows skip audio analysis nobody reads** (#908). Chroma and harmonic analysis now run in an
  output window only for OSC output, a modulation route that uses them, or the Goniometer and Chroma
  Wheel modes. That was about 4% of one core per window.
- **Low-power mode** (#458), for laptops on battery and long unattended runs. *Output › Power / Performance › Low-Power
  Mode* can be on always or only on battery. It limits the frame rate to 30, turns effects off, and lowers
  MilkDrop and background resolution. Exports and the OBS source do not change, and neither do your
  settings. It is off by default.
- **`npm run perf` measures a real setup** (#910). It runs the whole app with your settings and
  library in a temporary profile, and compares the result with an earlier run.

### Visualizer

- **Each MilkDrop layer can show its own preset** (#909). Two MilkDrop layers always showed the same
  preset, because the panel could only write the shared one. Turn on *Own Preset* on a layer card, and
  what you choose in the preset list goes to that layer; *Selection Goes To* switches between layers. Such
  a layer keeps its preset and stays out of automatic changes, and every output window shows the same
  thing. Layers that change automatically on their own are planned for v4.
- **The MilkDrop layer card shows only what works** (#909). Color Mode and Glow are gone from it, since the
  engine reads only Sensitivity there.
- **Choosing a preset no longer changes another layer** (#909). With a bars layer above a MilkDrop layer,
  choosing a preset turned the bars into MilkDrop too.
- **Nine CaYaDev presets are back to their MilkDrop 3 originals in the app** (Harmonograph, Harp Strings,
  Twelve Moons, Firefly Meadow, Constellations, Night Bloom, Tesla Coil, Smoke Ribbons, Spectrum City).
  The MilkDrop 2 packing from #894 made them look worse in our own engine, where the originals always
  worked. The pack uses the originals again, unchanged.
- **Preset folders match the preset version.** [`presets/original/md2/cayadev/`](presets/original/md2/cayadev/) holds the
  MilkDrop 2 originals, [`presets/original/md3/cayadev/`](presets/original/md3/cayadev/) holds only the MilkDrop 3 originals,
  and the app embeds both. Reduced copies for MilkDrop 2 players and older shader compilers stay in
  [`presets/compat/md/cayadev/`](presets/compat/md/cayadev/) and are not in the preset list. Those copies stay within MilkDrop 2
  limits (q1 to q32, at most four custom waves and shapes, no pw_ samplers). `CaYaDev - Spectrum City Old Compiler.milk`
  in that folder is the older-compiler copy: it drops the antenna `tall` factor (antenna lights blink on every tower). The original Spectrum City is unchanged.
- **Arcade Invaders drops the pw_noise_lq sampler** and reads the same noise from noise_lq.
- **Arcade Invaders reacts to the music again** (CaYaDev MilkDrop pack). Beats now come from bass or treble
  peaks relative to the track's own level, so the cannon fires on the music (auto-fire only after a quiet
  stretch), the fleet's march and the alien bombs follow the bass, the cannon glides faster with the mids.
- **New preset: Arcade Invaders Score** (CaYaDev MilkDrop pack, id `md_caya_arcade_invaders_score`). The score and
  wave version from #889 ships as its own preset next to the bomb version: a score and wave counter run along the top,
  and when the fleet reaches the bunkers a red alarm clears the score.
- **Arcade Invaders Score: shot aliens no longer come back** when the fleet reaches the bunkers. The red
  alarm now clears the score and pushes the surviving aliens back to the top; the full fleet returns only
  when a wave is cleared.
- **Arcade Invaders plays a real game** (CaYaDev MilkDrop pack). The cannon's shots used to pass through
  everything and only made an alien flash. Now each shot hits: an alien it strikes explodes and is gone,
  and a shot or an alien bomb that reaches a bunker chips a piece out of it. The aliens drop zigzag bombs
  that can hit the cannon, a mystery saucer crosses the top from time to time, and the cannon glides to a
  column that still has aliens and fires on the beat. The fleet marches faster as it thins out. Once it
  is cleared a new, faster wave starts lower down with fresh bunkers. The preset id stays the same.
- **Colour mode for Studio visualizers** (#883), on the Visualizer card and on a Studio layer. The
  Studio shaders draw with a five-colour palette that always came from the background gradient. It
  can now be *Colour Theme* (as before, the default), *Fixed Colour* (primary to secondary colour) or
  *Rainbow* (hues that move with the draw clock, so exports match). It has its own setting, so
  scenes that use a colour mode on another visualizer keep their Studio colours.
- **More options for bars** (#879), on the Visualizer card and on a bars layer. With their defaults
  the bars draw exactly as before.
  - *Bar Style*: solid, or segmented LED blocks with a block size and gap.
  - *Corner Roundness*, from square to fully round (0.4 before).
  - *Fill*: flat, or a vertical gradient from the base to the height of the tallest bar.
  - *Grow Direction*: up, or down from the baseline. The layout editor box follows it.
  - Peak caps: *Peak Hold* time, *Peak Fall Speed*, and an own *Peak Colour*.

### Fixes

- **GPU export on Linux** (#904). The FFmpeg bundled for Linux has no Intel or VA-API encoders, so export
  offered only CPU encoders on those machines. GPU encoders are now also tried with your system `ffmpeg`,
  which is used when its test encode passes. Quick Sync also tries `-low_power 1`, which Tiger Lake needs,
  and `h264_vaapi` and `hevc_vaapi` are new. Windows and macOS run the same tests and arguments as before.
- **Export no longer fails on a machine without WebGL2.** It stopped with "Could not set up the GPU colour
  converter". The colour conversion now falls back to FFmpeg, which is slower but gives the same result.
- **New visualizer layers start at factory settings.** A new layer took over values from the scene's
  visualizer (for example *Glow* 80%), so it showed reset badges on *Sensitivity*, *Glow* and *Bar Gap*
  from the start. It now starts with the defaults that *Reset* returns to. The reset targets of the
  layer card (*Sensitivity*, *Glow*, *Bar Count*, *Bar Gap*, *Line Width*, *Amplitude*, logo *Glow*)
  now come from the same defaults instead of separate hand-written values.
- **Bars layer choices now show at once.** On a bars layer, picking *Flat* or *Vertical Gradient*
  for *Fill*, or *Up* or *Down* for *Grow Direction*, changed the drawing but left the old button
  highlighted until you went to another category and back. The layer's two-way and three-way
  choices now always highlight the current value, also after a reset to default.
- **New layers show their real defaults.** A freshly added bars layer showed *Bar Width*, *Horizontal
  Position*, *Bar Height* and *Baseline* at 0% with a reset badge, although it drew with the normal
  layout, so *Reset* seemed to do nothing. Unset values on layer cards now show the value the layer
  draws with, and the badge appears only for real changes.
- **The panel no longer jumps to the active MilkDrop preset** (#877). Once the preset list had been
  scrolled, every change on the Scene page scrolled the page to the active preset: muting a layer moved
  it from 1135 to 3517 px. The list now scrolls only itself. The template grid and the Studio preset
  list used the same call and are fixed with it.
- **3D geometry and feedback layers can be set up again** (#881). With the layer stack on, their
  settings cards were never shown, so a geometry layer's family and formula could not be changed
  anywhere. Like the MilkDrop card, both now appear when a layer of that kind exists.
- **A bars layer has every bar setting of the Visualizer card** (#878). Floor reflection and its
  length were missing from the layer card. The frequency range and the eight spectrum metering
  settings were missing too; they are on a new *Spectrum Metering* tab of every layer that reads
  frequency bands. Peak caps can now be turned off on both cards; they were always on.
- **Two layers of the same bar count no longer share one meter** (#878). They stepped attack and
  release twice per frame, so the second layer's bars moved twice as fast, and different attack or
  release settings mixed. Each setting combination now has its own meter, measured once per frame.
- **Peak caps fall at the same speed at any refresh rate** (#878). They fell about 5.8 times faster
  at 144 Hz than at 60 Hz, so a 60 fps export did not match a 144 Hz screen. At 60 Hz they fall
  exactly as before.

## v3.1.6 — 2026-10-29

The broadcast layout editor (#533) and redundancy (#540) were first planned for v3.1.7 and v3.2.0.
They were built ahead of time and ship in 3.1.6, together with video export. The sections up to the
CaYaDev presets and the audio bridge came after the 3.1.6-beta build; the ones after them were in it.

### Spout/Syphon input and web page layers [866]

Two new layer kinds bring pictures from outside the app into a scene. Each source opens once in
the main process, and its frames go to every output as shared GPU textures: the screens, the panel
preview, the Spout/Syphon output and the exporter. The OBS overlay cannot take a GPU texture, so it
gets them as WebP frames over the stream server, which keeps transparency.

- **Spout/Syphon input.** Pick a sender from the list. The app's own output is left out, including
  the `_1` name Spout gives it after an unclean exit, so the picture cannot feed back into itself.
  - **Settings:** fit, mirror, vertical flip, keep or drop the sender's alpha, and hold the last
    frame when the sender stops. Alpha is dropped by default because many senders write
    meaningless values there and the picture would not show.
  - **Reconnection.** It follows what was measured with texture-bridge 0.15.0 on Windows:
    - A new receiver reports "not connected" until its first receive call, and that call makes
      the connection.
    - A receiver made before its sender starts, or before a sender restarts, never connects. It
      was watched for 14 s. So the app rebuilds it once the sender is listed.
    - A sender that comes back as `Name_1` after a crash is found when it is the only such name.
  - **Measured:** 64–66 fps from a 60 fps sender. When the app was opened first, the sender
    started later, then killed and restarted, the layer reconnected each time.
  - **On a real Mac**, from the macOS CI job: creating a receiver for a server that does not exist
    throws, where Windows creates it and reports "not connected". The app creates a receiver only
    once the server is listed, and counts this error as waiting.
- **Placement.** Both kinds have their own position and size (`x`, `y`, `size`), stored in the
  layer like the logo's position. The picture is fitted into that box. The Layout Editor lists
  both kinds and can drag and resize them. Mirror and flip turn around the box's own centre.
  Layout files carry the box but not the sender, address or CSS, and importing a layout does not
  add a layer with no source.
- **Web page.** Any http/https page as a layer: alerts, chat, a scoreboard, a clock.
  - **Settings:** page size (up to 3840×2160, portrait sizes too), 15/30/60 fps, zoom, transparent
    background, custom CSS, automatic reload and page sound (off by default).
  - **Buttons:** an Interact window opens the same page so you can sign in or answer a cookie
    prompt, and the layer reloads when it closes. There are also Reload and Clear Web Layer Data.
- **Web page security.** The page is untrusted.
  - **Session:** it runs in its own partition with no preload, sandboxed, with dev tools off.
  - **Refused:** every permission, device chooser, screen share, download, pop-up, alert,
    `beforeunload`, HTTP auth prompt and client certificate. Without a handler, Electron sends the
    first certificate in the system store to any site that asks.
  - **Navigation:** main and sub frames may go only to http/https.
  - **Local network:** the app's own servers (stream page and remote, MCP, OSCQuery, audio bridge,
    redundancy) are blocked, and so are loopback, private, link-local and local-name addresses.
    - A local address you typed opens only that origin, and only from that layer. Another layer's
      page cannot reach it.
    - DNS rebinding is checked against the resolved address.
    - WebRTC exposes only the public interface, so a page cannot read the machine's LAN address.
  - **Closing itself:** a page can no longer close its own hidden window with `window.close()`.
    Before the fix the frames froze while the status still said loaded. Quitting the app,
    signing out and shutting down still close the window.
  - **Red-team page.** A test page tried all of these from inside a layer. Every attempt was
    blocked and no file reached the downloads folder. It tried:
    - the app's own port by IP, by `localhost` and over WebSocket;
    - `localtest.me` and `127.0.0.1.nip.io`, public names that resolve to loopback;
    - another layer's local origin, the LAN, `file:` and `sv-media:`;
    - camera, notifications, location, clipboard, MIDI, a pop-up and a download.

    A public control request went through.
- **A handle leak found in the 20-minute run.** The app ran with an input layer, a web layer and
  the Spout output for 20 minutes. The main process gained one handle per input frame, from 3412
  to 85 893.
  - **Cause:** texture-bridge's notes say Electron takes ownership of the handle on import.
    Electron's source shows it does not: Windows duplicates the handle, and macOS retains its own
    IOSurface reference. The caller's handle is left open on both platforms.
  - **Isolated:** painting, sending to Spout, the web layer, and receive-then-close all stayed
    flat. Receive-then-import alone leaked 64 handles per second.
  - **Fix:** the handle is now closed right after import. The leak was zero, and the picture was
    unchanged at 60 fps.
- **Robustness:**
  - Every imported texture and native handle is released on every path, including failed imports
    and windows that close mid-transfer.
  - A window still taking the previous frame is skipped rather than queued.
  - If import fails three times, the source falls back to bitmaps. Linux web layers always use
    bitmaps.
  - A crashed page reopens after 1, 2, 4, 8, 16 and 30 s, then waits for Reload.
  - A source that leaves the scene closes after 3 s, so a crossfade can finish.
  - A muted or soloed-out layer keeps its source open without drawing.
- **Video export** draws the live frame at drawing time, and the export page says so. Export does
  not run in real time, so moving content does not match the video's speed.
- **MCP:** `sv_add_layer` accepts `input` and `web`.
- **Tests:** 36 new tests cover:
  - URL and local-network classification, including the IPv6, IPv4-mapped, hex and decimal forms;
  - the guard's decisions and session hardening;
  - the frame hub with a fake GPU and a fake receiver modelled on the measured behaviour;
  - the shared preload block, quitting with a web layer open, and the Layout Editor kinds;
  - the real native module on Windows and on the macOS CI runner. On the runner the module loads
    and lists Syphon servers, and a missing server is refused. A send-and-receive test inside one
    process got no frame and was skipped, so receiving from a Syphon sender is not verified yet.

### For music videos and short video [837, 838, 839, 840, 841, 842, 843]

- **Seamless loops and a Spotify Canvas profile [840].** A new export option, "Seamless loop", is off by default.
  - **Method:** feedback and MilkDrop states are not periodic, so the last frame of a normal render never meets the first. A loop export renders the length L plus a crossfade X (0.2–2 s, default 0.5, at most half of L). One ffmpeg filter chain (`split`/`trim`/`xfade`) then starts the output at frame X and blends its last X seconds with the first X. The file is exactly L long and its last frame flows into its first.
  - **Scope:** the render core is unchanged. Loops are silent, because a cut-and-joined audio track would be heard. The option is unavailable with chapters and frame sequences. GIF and APNG loops close the same way.
  - **Spotify Canvas profile:** 1080×1920, 30 fps, 8 s, looped and silent. Every other profile now turns the loop off. A profile's duration is merged rather than replaced, so bars and BPM are kept, and settings saved before this release still match their profile.
  - **Measured** (720p30, 3 s, 0.5 s crossfade): 90 frames, yuv420p, and two runs byte for byte identical. The jump from the last frame to the first is 1.00, within the normal frame-to-frame change (mean 0.51, max 1.22; 160×90 grey). The first version came out yuv444p on the GPU I420 input path; the chain now ends in `format=yuv420p` there.

- **Title Card and End Card templates [843].** Two new templates in the Music Video group (83 templates now), for the start and end of a video, as clips on the timeline or on their own. Title Card brings the cover in at the centre with a scale reveal and the track title and artist beneath it. End Card brings in a free closing line ("Thanks for listening", editable) and fades in the cover and track details. Both have a thin line of bars along the bottom. Cover, title and artist come from the usual Now Playing layer, so they show the song's own details. Like every template, applying them leaves audio, display, streaming and lighting settings alone. Checked in an export.

- **Ken Burns and beat pulse on the media layer [841].** Both are off by default.
  - "Ken Burns" adds a slow zoom (up to 12%) and pan over the video or webcam, with its own cycle length (4–60 s, default 20). The pan never shows the frame's edge, because it is limited to the margin the zoom leaves.
  - "Beat Pulse" adds a short zoom peak (up to 8%) when the bass rises clearly above its slow average, fading in about 0.3 s.
  - Both follow the draw clock, not the wall clock, so an export shows the same motion as the screen.

- **Floor reflection for bars [842].** Bars that stand on a baseline above the bottom edge can cast a mirrored reflection that fades downward. "Floor Reflection" sets the strength (off by default) and "Reflection Length" the length as a share of the bar height. The canvas is drawn onto itself flipped under the baseline, then faded with a gradient that erases only below the baseline. It depends on nothing but the audio, so live and export match: a new `npm run parity` case shows no difference (24 cases, 0 failed). Checked in an export with music.

- **YouTube thumbnail [839].** A "YouTube Thumbnail" button next to Snapshot saves a 1280×720 JPEG of the frame on screen. If the image is too big, quality steps down from 0.92 until it fits YouTube's 2 MB limit, and a source that is not 16:9 is cropped from the centre, so no bars appear. The frame comes from an open output window at its full resolution: the panel preview measured 341×192 in a small window, and enlarging it adds no detail. The preview is used only when no output window is open. Checked in the running app: from a 1280×1024 output window, a sharp 1280×720 JPEG of 31 KB.

- **Short-video interface guides in the layout editor [838].** At 9:16 and 1:1 the editor also shows hatched areas where short-video apps draw over the video. At 9:16 these are a top bar, a column of side buttons and a caption and navigation band, sized as the union of the three big platforms' current layouts and kept generous: at 1080×1920, 230 px top, 480 px bottom, about 150 px right and 60 px left. At 1:1 the hatched areas are the 12.5% on each side that the profile grid's 3:4 crop hides. These are guides only, under a "Platform interface" switch next to "Safe areas", and nothing reaches the output. Checked in the running app at both ratios.

- **YouTube chapters from the timeline markers [837].** "Copy YouTube Chapters" in the timeline's marker list puts them on the clipboard as "0:00 Intro" lines for a video description. A new export option (off by default) writes the same list to "<video name> - YouTube chapters.txt"; when the export is split into chapters, it goes into the folder. A marker at 0 names the first chapter; otherwise a "Start" line is added, and unnamed markers become "Chapter N". YouTube only treats the list as chapters when the first is at 0:00, there are at least three and each lasts at least 10 seconds; the list is still written, and the panel says which rule fails. Markers after the end of the video are left out. Checked with a real export (single file, split folder, no markers: no file).

### 10-bit H.265 export [858]

- **A twelfth format, "MP4 — H.265 10-bit".** H.265 Main 10 (`yuv420p10le`) with the same BT.709 tags and `hvc1` tag as the 8-bit file. It is for dark, smooth gradients: in 8-bit, the YUV conversion and the compression turn them into visible steps. The picture is still drawn in 8-bit RGBA, so 10-bit does not remove steps that are already in the drawing; it stops the encoder adding more. The existing formats and profiles are unchanged.
- **Measured** on a dark gradient scene (1080p30, 4 s), against the raw RGBA frames the renderer sent, at about the same file size: x265 48.35 → 49.87 dB PSNR (560 → 553 kB), NVENC 49.42 → 51.20 dB (740 → 710 kB). A contrast-stretched crop shows the 8-bit file's large blocks of flat colour; the 10-bit one follows the original gradient. ffprobe reports `Main 10`, `yuv420p10le` and the BT.709 tags for both encoders.
- **Encoders:** x265 on the CPU, NVIDIA NVENC and Intel Quick Sync. AMD AMF is not offered, because ffmpeg's AMF encoder does not take 10-bit input. 10-bit is probed separately from 8-bit (`hevc_nvenc@10`), since a GPU can encode one and not the other. Checked here: x265 and NVENC (RTX 5070). Quick Sync could not be checked on this machine; it is offered only where its own 10-bit test encode passes.
- **Speed:** this format does not use the GPU's 8-bit I420 conversion and sends RGBA frames instead, so it takes about 1.6 times as long as 8-bit H.265 (x265 2.9 → 4.6 s, NVENC 2.5 → 3.9 s for the 4 s clip).

### Audio analysis as files: JSON, CSV and MIDI [857]

- **What it writes.** A new export option, "Write the audio analysis next to it (JSON, CSV, MIDI)", is off by default. "Audio Analysis Only" writes the same files from an audio file without rendering video, in seconds (a 3-minute song at 60 fps took about 9 s). The files:
  - `<name> - analysis.json` and `.csv`: one row per video frame. Each row has every modulation source measured from the audio: bands, custom bands, loudness, timbre, the twelve pitch classes and the drum detectors. It also has the beat and downbeat of the beat grid, pitch, the chord of the current beat and the key.
  - The JSON also has a summary (BPM, key, how well the beat grid fits), events (beats, onsets, kick, snare and hi-hat with strength), chord and key sections, and a description of every field.
  - `<name> - analysis.mid`: beats, kick, snare and hi-hat on channel 10, the chords as notes, and markers for BPM and key. The file's tempo is the detected one, so the grid lines up with the song in a DAW.
  - Field names are the modulation source ids in English, so scripts keep working when the interface language changes. The CSV uses commas and a decimal point.
- **Frame alignment.** Row N is frame N of the video. The analysis runs on its own audio engine fed the same frame bytes, so the video does not change. `--bench-export` gave the same frame digest with the option on and off. Two runs, and an analysis-only run of the same file, gave byte-identical JSON, CSV and MIDI. Frame sequences and chapter exports write `analysis.*` inside their folder. The option is not available with a seamless loop, whose output starts in the middle of the render.
- **Whole-file analysis for the summary.** The live tempo and chord engines see only the past and are tuned to react fast for the visuals. On a 20 s excerpt, the tempo wandered from 172 to 80 BPM and the frame chord changed 136 times. With the whole song available:
  - **Tempo** comes from the autocorrelation of the loudness rise, weighted around 120 BPM. On four released tracks it agreed with the kick spacing (126.3, 126.3, 128.55, 104.85 BPM). An envelope from the eight spectrum bands gave 96 BPM on one of them, because those bands saturate on loud masters.
  - **The beat grid** keeps that tempo, with its phase fitted to the onsets. Downbeats are where the kick is strongest. `beatGridFit` in the summary reports how well a steady grid fits.
  - **Chords** come from the average pitch classes of each beat. A chord must last at least two beats. On the four tracks, the median chord section went from 0.48 s to about 2 s.
  - **The key** comes from the pitch classes of the whole file.
  - **Event times** are moved back by half the analysis window (21 ms), so they line up with the audio. Frame columns stay as frame N saw them.
- **Also over MCP.** `sv_start_export` takes `analysis: true`. A new tool, `sv_export_analysis`, writes only the analysis, so there are 97 tools.
- **Checked.** Known-answer tests:
  - a 120 BPM kick train gives 120 BPM and a grid within one frame of the kicks;
  - a C major triad gives a C chord and the key of C;
  - an eighth-note pulse picks the common tempo over its halves and thirds;
  - the MIDI file parses back: chunk lengths match, times only increase, every note closes, and kick times match the JSON.

  In the running app: an export with the option and an analysis-only run on four songs, and a cancelled analysis that left no files.

### Custom frequency bands as modulation sources [856]

- **Four "Custom Band" sources.** In the Modulation Matrix, each has its own frequency range (20 Hz–20 kHz, on a logarithmic slider) and dB window: the source is 0 at the floor and 1 at the ceiling, with its own attack and release. The eight fixed spectrum bands cannot isolate a kick's 50 Hz or a vocal's 3 kHz; these can. They appear in the route source list under "Custom Band", and a band does nothing until a route uses it, so existing scenes and exports are unchanged.
- **Method:** the level is read from the raw spectrum, before sensitivity and smoothing, so the dB window matches the real level. Bins are averaged as power, not as dB, so one loud peak in a wide band is not averaged away by its quiet neighbours. A band too narrow to contain a bin's centre reads the nearest bin. Attack and release follow the draw clock and are the same at any frame rate. Live, preview and export use the same audio engine and the same byte scale (-90 to -18 dB).
- **Default windows** (40–90 Hz, 150–400 Hz, 1.5–4 kHz, 6–14 kHz) come from levels measured on four released tracks: the floor at about the 10th percentile, the ceiling at about the 95th. The spectrum's scale stops at -18 dB, so a loudly mastered kick often reaches the ceiling.
- **Checked** in the running app in Turkish and English: the panel, saving, the source list and the live meters. New tests cover the byte scale, power averaging, narrow and reversed ranges, the dB window, frame-rate independence, invalid settings, and that an unrouted band leaves the configuration untouched.

### Fresh bridge profile and recording row

- **A fresh standalone bridge keeps its settings.** With `--bridge` and an empty profile folder (no `settings.json`), the bridge window's Settings tab ignored every change: "New Secret", the name and the port were dropped, the secret box stayed empty and the badge stayed "Secret missing". The window's write handlers (settings, sources, leaving bridge mode) now start an empty configuration on the first write, so the first change is saved and the badge becomes "Broadcasting". Checked in the running bridge under Xvfb with an empty profile folder; the normal app's first start is not affected.
- **Recording card at 1024 px.** The three buttons ran inline, so "YouTube Thumbnail" broke across lines and stuck to its neighbour. The row now wraps whole buttons onto the next line with a gap, and the timer stays on the right.

### Export loop, panel and bridge fixes

- **Seamless loop and Spotify Canvas exports work again [840].** ffmpeg stopped with exit code 234 ("xfade ... constant frame rate; current rate of 1/0 is invalid"): after `trim` and `setpts` the two branches had no frame rate, and `xfade` needs one. Each branch now ends in `fps=<fps>`. Checked with a real ffmpeg run (2 s at 30 fps: 60 frames, yuv420p, exit 0); the same command failed before the change.
- **Bar placement.** Switching "Placement" to Bottom now rebuilds the panel, so the Floor Reflection control appears at once; "Reflection Length" no longer waits for the reflection slider to be above zero.
- **Blend mode "Screen".** In an English UI the blend option showed "Display" because it shared a label with the display section. It has its own label now; the Turkish text is unchanged.
- **Audio bridge badge.** The bridge window showed "Starting" forever when no pairing secret was set. It now says "Secret missing", like the settings page.
- **Studio presets.** A long preset name that is cut off in the list shows in full on hover.
- **Layout import, by design.** A layout file with a text element adds a second visualizer-type layer (text is a sub-type of the visualizer layer): a fresh scene ends up with [background, visualizer, visualizer]. Importing the same file again updates those layers instead of adding more. Covered by a test.

### Web layer, Layout Editor and export fixes after testing

- **Web layer at the frame rate you pick.** On the CPU path (always on Linux, and wherever a GPU texture is unavailable) the page's frames were limited to 30 per second whatever the layer said, and the exact-interval check dropped every frame that arrived a little early, so "60" delivered about 46. The 30 fps limit is gone for web layers: the layer's own frame rate is the limit, with a small tolerance for timer jitter. The 8 MB copy is only made for frames that are sent, and the colour swap and the image buffer are reused. In a virtual-display run (xvfb, software rendering, a busy box) the frames reaching the panel went from about 22 per second to 37-57 with 60 selected; the page itself was painting at 60 both times. The Spout/Syphon input's GPU-readback fallback had the same 30 fps limit; it is gone too, so that path now delivers every frame the sender produces (a synthetic 1080p feed at 60 fps went from about 21 frames per second reaching the window to about 62), and the card is no longer read for windows that cannot use the picture.
- **Layout Editor: web, input and logo elements can be resized.** A handle sits on the box's bottom-right corner; drag it, or press + and - with the box selected (Shift for ten times the step). Only the "Size" field existed before.
- **Spout/Syphon output at the size you pick.** On the first start with 1920×1080 selected the sender came up as 1920×1032 (the work area without the taskbar), and 4K came up smaller still: the hidden window was clamped to the screen when it was created. The window is now forced to the requested size right after it is created, again when the page has loaded, and on every re-activation. Reproduced on a 1280×1024 virtual screen (the page painted 1279×1023 instead of 1920×1080 and 3840×2160; both are right after the fix).
- **Spout/Syphon output switch.** It no longer shows up, clickable, for a moment before the card is rebuilt on a platform that cannot send.
- **Layer status.** A web or input layer that is switched off, muted or not soloed shows "paused" and 0 fps instead of "live".
- **Page size on small screens.** The hidden page window was clamped to the screen, so a 1920x1080 page on a 1280x1024 screen was laid out at 1279x1023 and lost its aspect ratio. The window is sized after creation, so the page keeps the configured size.
- **Seamless loop with a live source.** A page with a running timer cannot meet itself at the loop point. The export now freezes web and Spout/Syphon layers at their picture when the export starts, and the panel says so.
- **Queued scene with a live source.** A queue job keeps the scene as it was when it was added. If that scene had a web or Spout/Syphon layer and the live scene did not, the layer came out black, because sources were opened only for the live scene. Sources of the job's scene now stay open while the job runs, and the export waits up to 5 seconds for their first frame. Checked in the app: a green test page in the queued scene came out black before (1, 0, 2) and green from the first frame after (19, 255, 9); the source closed when the job ended.
- **YouTube chapter list.** An export split into chapters now writes "YouTube chapters.txt" into its folder without the separate option; a single video still needs the option.

### English interface: the remaining Turkish text [868]

- **Translated** in the English interface:
  - the web layer's Reload button and Zoom choices;
  - formula parameter labels;
  - the built-in MilkDrop presets' descriptions and compile messages, which are now one message per line so each can be translated;
  - recording and export error messages;
  - the web layer window's title and the stream server's "invalid or missing token" reply, which follow the app's language.
- **Covered by a test** (`tests/i18n-english-leftovers.test.js`) that runs these strings through the English translation.

### Layout Editor and theme card fixes

- **Fresh profile no longer breaks on the first drag.** The Visualizer fields showed 0, 0, 0, 0 and the first drag wrote those zeros back, collapsing the bars into a small icon. Empty bar placement now resolves to the real defaults (position-aware, same as the renderer).
- **Theme cards keep keyboard focus.** After a mouse click or an arrow key the focus returns to the newly selected card, so the arrow keys keep working.
- **Layout export follows the UI language.** The default file name (`layout.json`) and the default layer names are English in an English UI.

### CaYaDev MilkDrop Presets [825]

- **Our own shader presets, built in.** 55 of them, ten for MilkDrop 3:
  - liquid: *Neon Monsoon*, *Oil Slick*, *Mercury Rain*, *Wax Lamp*, *Ocean Sunset* (a sunset sea with a path of glinting dashes);
  - tunnel: *Event Horizon*, *Data Corridor*, *Spiral Wormhole*, *Neon Arches*;
  - geometric: *Prism Lattice*, *Cymatics*, *Crystal Shards*, *Infinite Frame*, *Truchet Weave*, *Hex Reactor*;
  - ambient: *Northern Veil*, *Caustic Floor* (light focused through moving water onto rippled sand, bent by raindrop rings on the beat), *Rain Glass* (drops on a window that bend the city lights behind), *Snowy Pines*;
  - retro:
    - *Phosphor Scope*, *Synthwave Horizon*, *Spectrum City*, *Arcade Invaders*;
    - *Vinyl Groove*: a turntable that engraves the song into the record as a glowing spiral, groove width set by loudness;
    - *Halftone Pop*: a four-colour halftone print with screen angles and black outlines;
  - organic: *Coral Script*, *Ember Storm*, *Bioluminescence*, *Mycelium*, *Fern Frond* (four fronds grown by the chaos game);
  - space: *Hyperlane*, *Galaxy Spiral*, *Solar Flare*;
  - abstract:
    - *Kintsugi*, *Ribbon Dance*;
    - *Ink Bloom*: ink drops curling through water on paper, mixing like real pigment;
    - *Contour Survey*: a living contour map lit by sonar rings;
  - club:
    - *Laser Cathedral*, *Glitch Pulse*, *Plasma Globe*;
    - *Halo Spectrum*: a mirrored circular spectrum whose loud bars shed sparks;
  - fractal: *Julia Bloom*, *Mandala Mirror* (a feedback kaleidoscope), *Mandelbrot Dive*, *Apollonian Lace*;
  - MilkDrop 3:
    - *Twelve Moons*, *Night Bloom*;
    - *Spectral Ridges*: twelve ridgelines that hide the ones behind them;
    - *Tesla Coil*: eight discharges and a beat-struck arc to a grounded sphere;
    - *Harmonograph*: ten damped pendulum figures, each on its own plate;
    - *Smoke Ribbons*: eight incense sticks whose smoke rises and breaks into curls;
    - *Firefly Meadow*: twelve swarms blinking over a meadow at dusk;
    - *Harp Strings*: twelve strings, each tuned to its own slice of the spectrum;
    - *Constellations*: twelve star chains traced in turn across a turning sky;
    - *Lantern Night*: 48 sky lanterns from twelve instanced shapes, mirrored in a lake.

  They sit next to the five original built-ins in the preset list and auto advance, with English names and author "CaYaDev".
- **Free to use elsewhere under CC BY 4.0.** The `.milk` files are in [`presets/compat/md/cayadev`](presets/compat/md/cayadev) with a license and a README, and `node scripts/preset-pack.js --zip` builds the release zip (`CaYaDev-MilkDrop-Presets-<version>.zip`, now in the release asset list). The app embeds them from that folder; a test fails if the embedded copy drifts from the files.
- **A picture of each preset.** The folder's README is a gallery: one 960×540 frame per preset (in `previews/`, also in the zip), linked to its `.milk` file, with the English description as alt text. `node scripts/preset-pack.js` builds the gallery from `pack.json` and `--check` fails if it is out of date (rows added by hand had once landed above the table, where GitHub shows them as plain text).
- **Checked before they were added.** Each preset has warp and comp shaders. Each was run for 90 s on looped music (no fade to black, white-out or freeze) and measured at 1080p: 8.9–14.8 ms per frame on a Radeon 610M iGPU, 4.0–9.9 ms on an RTX 5070 Laptop, so 60 fps on both. All 55 were rendered at 60 and 144 Hz, and average brightness stays within −15% to +12% for every one. The largest gaps are *Night Bloom* −15%, *Phosphor Scope* −13%, *Fern Frond* +12%, *Halftone Pop* −12% and *Infinite Frame* +9%.

  *Prism Lattice* was −36%: each resample of the feedback buffer softens its thin rings, and at 144 Hz there are 2.4 times as many resamples. Its sharpening step now scales with `pow(q30, 0.4)` instead of linearly. Mean brightness at 30/60/144 Hz went from 75/44/28 to 50/44/43, and its 60 Hz picture is unchanged.

  Several other rules keep the presets consistent across frame rates:
  - The feedback buffers fade by at least one 8-bit step per frame, so dim trails no longer stick at high refresh rates. Before this, *Hyperlane* was 46% brighter at 144 Hz.
  - Per-frame additions scale with the frame rate.
  - Where the step of at least one per frame would eat a slow fade faster at 144 Hz, the step comes from a time tick in the frame code instead, a fixed number of 8-bit steps per second: *Mandala Mirror* went from −27% to +5%. The same tick lets *Vinyl Groove*'s grooves and *Harmonograph*'s figures stay on screen for a minute or more.

  The MilkDrop 2 presets were also rendered in MilkDrop 2 itself (BeatDrop) and show the same picture. Detail can differ where a preset grows from noise or chaotic feedback, because our noise textures are generated rather than MilkDrop's files. The MilkDrop 3 presets were checked in our engine; for the newest seven, MilkDrop 2 was also checked to show the documented fallback (the first four figures, ribbons, discharges, swarms, strings, constellations or lantern shapes).
- **MilkDrop 2 rules the comparison caught, now enforced by tests.** Our engine accepted all of these; MilkDrop 2 did not:
  - MilkDrop 2 does not pass `aspectx`/`aspecty` to custom wave and shape code, so the presets carry them in q31/q32. Shapes use them to stay round; custom waves must not: MilkDrop already stretches a wave's y by the aspect, so its coordinates are square on screen. Five presets multiplied wave points by q31/q32 and drew their rings and figures 1.78 times too tall on a 16:9 screen (*Phosphor Scope*'s figure ran off the screen); fixed in *Neon Monsoon*, *Night Bloom*, *Phosphor Scope*, *Prism Lattice* and *Twelve Moons*, with their pictures redone, and a test now rejects it.
  - Prefixed noise samplers such as `sampler_pw_noise_lq` must be declared in the shader, or MilkDrop drops the comp shader.
  - MilkDrop `#define`s its shader inputs (`time`, `bass`, `q1`…`q32`, and per stage `rad`, `ang`, `uv`, `uv_orig`, `hue_shader`), so a variable with one of those names does not compile there.
  - `PSVERSION=3` means ps_2_x, not ps_3_0, so there is no dynamic `break`, and loops have to unroll within 512 instructions.
  - With `PSVERSION=4` (ps_3_0) a `break` compiles, but MilkDrop 2 draws that stage black: *Mandelbrot Dive* was black there until its loop lost the early exit. No preset uses `break` now.

  Every preset is compiled the way MilkDrop does it (its header and wrapper, the SDK shader compiler, ps_2_a then ps_2_b) before it is added.
- **Engine: HLSL C-style casts compile.** `(float)k * 0.2`, `(float2)x` and `(int)(a + b)` are valid HLSL and MilkDrop compiles them; our shader translator did not, and the stage was dropped as "not compiled" (found while building a preset). They are now turned into GLSL constructors, binding to the term right after the cast as in HLSL. No preset in the 10,347-file test corpus uses them, so no existing preset changes.
- ***Halo Spectrum* matches MilkDrop 2 [825].** Against MilkDrop 2 with a test tone, some bars in the upper half stood much taller in our engine. A debug preset that blows up the hidden data rows found two causes:
  - Our spectrum's floor in the top bins is slightly higher. The preset's treble weight (up to ×7) turned that floor into bars. The bin layout and the tone peak are the same in both engines.
  - MilkDrop 2 draws the data line about one pixel lower.

  The preset now takes a small floor off the spectrum before weighting, and reads the data row at its centre and one texel either side. Side by side with MilkDrop 2 the ring is now the same, including the tone's own spikes. Why the top-bin floor is higher (8-bit input or analyser dither) is left for a separate engine check (#560).
- **Engine: the comp shader sees the same frame as its blur.** MilkDrop binds `sampler_main` to `m_lpVS[0]` in every preset shader (plugin.cpp:2415-2418, milkdropfs.cpp:3678-3679). When the comp shader runs, that buffer is still the warp's input: the previous finished frame, which is also the frame the blur chain reads. We gave the comp shader the frame just drawn, so `main` and `GetBlur` were one frame apart. On fast motion the glow trailed the shape, and presets that find edges with `main - blur` drew thick coloured rims. Found while building a pop-art preset whose outlines came out much heavier than in MilkDrop 2. In a synthetic test (a disc sliding at constant speed, main in red and blur in green), MilkDrop 2 showed the two on top of each other and we showed green one frame behind; now they line up. On 80 seeded corpus presets against MilkDrop 2, the coarse difference fell from a median of 25.5 to 23.1 (9.9 to 9.3 on the 22 without random or textures), and none of those 22 got clearly worse. A comp shader's picture is now one frame later, as in MilkDrop. Presets without a comp shader still show the current frame (`m_lpVS[1]`, milkdropfs.cpp:3803), and so does the engine with accuracy mode off.
- **Engine: noise textures keep their alpha.** Reading `.w`/`.a` from a noise texture (`tex2D(sampler_pw_noise_lq, p).w`, or `float4 h = tex2D(sampler_noise_hq, p)`) gave 1.0 in our engine; MilkDrop gives the texture's random alpha. A preset that picked a colour per cell from `.w` showed every cell in the same hue next to MilkDrop 2's many hues (measured side by side). Those reads now keep the alpha; the main buffer and blur textures still read 1.0 as before. The corpus still compiles in full (16,346 of 16,346 stages before and after).

### Audio bridge: its own window for everything, mode switch with restart, clock fix [822]

- **The bridge window is the bridge's whole UI.** Three tabs, Status, Sources and Settings, under a header that stays on top. Settings has the bridge name, the pairing secret (show, copy, New Secret with a warning that receivers drop), the port, this computer's addresses with the port and a copy button (for a receiver that has to type the address), the firewall rule, "Start the Bridge at Sign-in" (installed and portable builds; Windows startup list, Linux autostart), "Don't Open the Status Window at Start", and the way out of bridge mode. The panel is still there as "Advanced Settings (Panel)" but is no longer needed. Fields are saved when you leave them, and the window no longer redraws under a field while you type.
- **Start at sign-in uses the Startup folder on Windows.** In a process with the package identity Dynamic Lighting needs, registry writes go to a private copy: measured on `win-unpacked` (running with that identity), the app wrote and read back a `Run` entry that the real registry never had. A shortcut in the user's Startup folder lands in the real folder (measured) and is used instead; turning it off in Task Manager reads as off.
- **Leaving bridge mode from the bridge.** "Back to Normal Mode" turns the setting off, checks that it reached the disk and reopens the app normally. A bridge opened with `--bridge` (its own settings folder) offers "Close Bridge, Open the App" instead: if the normal app is already running it comes to the front, otherwise it opens. A dialog asks first and says how many receivers will fall back to their local input; starting at sign-in is turned off too. The tray menu has the same entries.
- **"Open Audio Bridge Separately"** in the panel starts a bridge next to the running app (its own settings folder, window and tray); if one is running it comes to the front. It works in the portable build too (see below).
- **Fixed: native message boxes crashed the packaged Windows app.** Packaging replaced Electron's exe manifest with the Dynamic Lighting identity manifest, dropping Common Controls v6, the Windows 10 `supportedOS` entries and the DPI setting. Every `dialog.showMessageBox` ("already running" on a second launch, "Back to Normal Mode", "settings not saved") ended the app with 0x80000003. The identity is now merged into Electron's manifest and the result is checked at build time. Measured on the packaged build: the dialogs open, the package identity stays. Releases up to 3.1.5 have this bug.
- **Fixed: opening the portable exe a second time deleted the running copy's files.** The stub unpacks into one fixed temporary folder and deleted it before unpacking and after the app exited; measured, 170 of 177 files went. The stub template is patched before packaging: a folder whose exe is in use is neither deleted nor re-unpacked, and is kept on exit while a copy still runs from it. Measured afterwards: 177 of 177; a separate bridge next to the portable app keeps running after the app quits; restarting into "Audio Bridge Only" works.
- **Taskbar "Audio Bridge" task in the installed build.** With the package identity the taskbar button belongs to the package app and `setUserTasks` writes nothing; the task is now written with the WinRT JumpList API (measured: written under the package's app ID with `--bridge`). Not checked by installing: that it shows on the taskbar, and the installer's Start menu shortcut.
- **"Audio Bridge Only" asks to restart.** Turning it on or off in the panel asks "Restart now?": Restart Now saves, verifies and reopens the app in the new mode; At Next Start keeps it for later. In a bridge opened with `--bridge` the switch is hidden, because the flag decides there.
- **Fixed: frame age and the shared clock were ~100 ms off for a second after connecting (Windows).** The receiver's first clock ping is answered while the bridge starts its capture helper; that one slow round trip (204 ms) set the offset 102 ms wrong until the next ping a second later. The bridge rig read it as a frame age p95 of 105 ms. The first five pings now go 100 ms apart. Windows bridge rig afterwards: frame age p95 2 ms (bridge-only) and 1.5 ms (normal mode), no lost frames.
- **Fixed: the redundancy clock offset could start too high and take ~25 s to settle.** The backup took its first heartbeat sample as the offset and then moved 1 ms per beat; a sample read while the backup was busy right after connecting would linger. For the first eight beats after a (re)connect the offset now goes straight to the best sample, then slews as before.
- **Fixed: Turkish device names counted as untranslated text.** Device and app names come from the system ("Hoparlör" on a Turkish Windows) and are now marked as user text in the shared source picker, so the English self-test no longer fails on them.

### Redundancy overhaul, phase 4: beat sync, OBS fallback, status banner, failover tests and the setup guide [815, 816]

Setup guide in English and Turkish: [docs/REDUNDANCY.md](docs/REDUNDANCY.md), [docs/REDUNDANCY.tr.md](docs/REDUNDANCY.tr.md); the README has a new "Show safety" section.

- **Beat and phase sync.** The primary sends its tempo grid (BPM, the last beat on the wall clock, bar position) with every second heartbeat. A following backup uses it ("Use the Primary's Beat While Following", on by default), so both machines count bars together and the backup's Auto VJ does not start cold after a takeover. The backup's tempo engine now keeps running while it follows (before, Auto VJ's loop returned early and the tempo stopped). The panel shows the primary's tempo and how far the backup's own detection is from the grid. Simulated with 0–15 ms delivery jitter, the grid lands within p95 < 20 ms.
- **OBS / browser source fallback.** "Streaming Page Fallback Addresses" (Redundancy → Connection) lists the other machine's page with its token. The server sends the page a small heartbeat twice a second; after 1.5 s of silence (a dead, hung or unplugged machine: an unplugged cable never closes the socket) the page drops the connection without waiting for the close handshake and moves to the next address, and it returns to the first as soon as that answers. A connection attempt is cut after 1.5 s. The page keeps its last frame and settings. The other machine accepts the page's origin only when it is in its own list. Fallback tokens never reach web clients and are hidden from MCP. Measured in an unthrottled window: on the backup 2.2 s after the primary hung, 2.1 s after it was killed, back on the primary 5.3 s after it resumed. The first version waited three tries and the socket's close and switched after ~5 s, or never when the primary hung.
- **Status banner and alarm.** While a role is on, a banner above every category shows role and state, authority and term, last beat, clock offset, jitter and the audio input, in green, amber or red. Takeover, two masters and a primary that stepped back raise an alarm: the banner flashes until OK, the OS shows a notification, and a short sound plays only if "Play a Sound on Alarm" is on (off by default, so it cannot leak into a monitor mix). The pulse respects reduced motion.
- **Review fixes.** Output authority, the Art-Net witness and loss behaviour, the hand-back moment, the alarm sound and the beat lock now apply while the app runs (they were only read when a link setting changed too; the rig now flips Art-Net to "Always" and back on a running backup). Auto VJ no longer switches the moment authority arrives: its bar counter is held at zero while it may not decide. The archive list and the package manifest behind the status are cached by modification time instead of being read from disk every second. "On the other machine" no longer truncates in the English tiles ("Other machine").
- **Fixed: OSC beats, clock and hits bypassed output authority.** They are sent from the tempo engine and the hit detector, not the meter frame, so phase 3's gate missed them; they are gated too now.
- **Remove Copied Videos.** On the backup, Show Data → Remove Copied Videos rewrites the package manifest without videos and deletes their files; presets and logos stay, a video that is playing is deleted at the next clean-up, and a later pull without videos still completes.
- **Bridge audio on the shared clock.** Each PCM chunk is scheduled at the bridge's timestamp (converted to this machine's clock) plus the latency, through the output timestamp. Two receivers with the same latency play the same sample together (simulated: within 5 ms under 2–60 ms jitter). Late or overlapping chunks are dropped instead of shifting the timeline.
- **`npm run failover` has five scenarios**, two new ones in this phase: a network cut with the socket left open (a TCP proxy that stops forwarding), a hung primary (process suspended with `NtSuspendProcess` / `SIGSTOP`), the peer preview with a real visualizer window, and both machines restarted. `--report=<file>` writes the results as JSON for the two-PC run. Measured on Windows over seven full runs (five back to back, all scenarios passing every time): network-cut takeover 1415–1515 ms with the primary stepping back ~316 ms after the link returns and no alarm; hung-primary takeover 2044–2459 ms; the preview leaves the longest heartbeat gap unchanged; the term survives a double restart. The rig's UDP listener now binds port 0 (a TCP-free number fell into a Windows-reserved range once).
- **Not done (stated in the guide):** a real two-PC LAN run, macOS measurements, packaged jump list / dock / tray checks on macOS and Linux, Opus, a slim standalone bridge, several bridges, and the bridge as a split-brain witness.
### Redundancy overhaul, phase 3: output authority, terms, fencing, hand-back and two-way control [814, 816]

Details and measurements: [docs/REDUNDANCY.md](docs/REDUNDANCY.md).

- **Only the machine with authority drives lights and OSC.** Before, Art-Net, OSC output, OpenRGB and Dynamic Lighting ran on both machines whenever they were on, so a primary and a backup could drive one DMX universe together. Each of them is now "Only with authority" (default) or "Always". The picture, Spout/Syphon and the overlay page are not gated. Art-Net holds its last frame when authority leaves (default) or sends one black frame.
- **Terms.** Every takeover opens a new term, stored in `<userData>/redundancy/term.json`; it never goes down and resets with a new pairing secret. The primary sends its term and authority in every heartbeat; the backup now sends its own beat back. A primary that sees the backup active with a newer term steps back: its gated outputs stop, and Auto VJ, the timeline and Clip Deck make no decisions.
- **Fenced restart.** A primary that starts with the role on sends nothing to gated outputs until it has seen the backup's state, or no backup for twice the loss limit. Measured: a primary restarted while the backup was active sent zero Art-Net packets.
- **Two masters.** When both machines act as authority (equal terms, or the optional Art-Net witness on UDP 6454 sees our universe from another address while this machine sends), both panels and the pre-show check say so in red, and the backup does not take over by itself. The witness also holds automatic takeover when the backup loses the primary's beats but still sees it sending Art-Net.
- **Resync on every return to following**, not only after Release; snapshots carry a revision number. Measured: 164 ms from Release to the backup showing the primary's live scene.
- **Hand back to primary.** On an active backup, with every condition listed (primary beating for 5 s, shows match, clock synced, same version) and a switch moment (now, next scene change, blackout). Measured: 266 ms, no overlap; refused with the condition named when the shows differ.
- **Two-way control and monitoring.** Each machine shows the other's authority, term, state, frame rate, audio level, open outputs and a small preview (two frames a second, at most about 30 KB, only while the section is on screen). Show commands run on the machine with authority and are forwarded otherwise, applied once and acknowledged.
- **Pairing without the secret in the URL.** HMAC challenge in both directions; a backup will not follow a primary that cannot prove the secret. The old `token=` address still works for one release, with a pre-show warning.
- **Pre-show check:** two masters, a fenced primary, a primary that stepped back, old pairing, both machines always sending to one Art-Net universe, and a backup whose Art-Net target differs from the primary's.
- **macOS:** the app holds an App Nap exception while a role is on.
- **Tests.** Unit tests for authority, gates, terms (persistence, never down, reset on a new secret, BOM and broken files), the split-brain rule, the takeover veto, hand-back conditions and moments, the command allow list and de-duplication, the HMAC client against a fake and a real streaming server (wrong secret, fake primary, old primary fallback), the Art-Net witness and black frame, and the pre-show rows. `npm run failover` has a fourth scenario that counts Art-Net packets per sender across takeover, Release, hand-back and a fenced restart.
- **Not done:** the bridge as a third witness (it would tie the optional bridge to redundancy) and a real two-PC network cut (phase 4).
### Show category: a tidier layout and live redundancy statistics [816]

- **One layout for both cards.** The Show category used a separate bordered box for every line, a status box with its icon pressed against the text, and long explanations stacked under each other. Both cards now use the audio bridge card's parts: a status pill, stat tiles, groups with one divider, and "?" help that opens over the card instead of pushing it down.
- **Pre-Show Check:** the overall pill, "4 / 6 passed · 1 warning", the "?" help and "Check Now" sit on one line above the list.
- **Redundancy, live statistics.** The tiles update once a second while the card is open, without redrawing it, so a field being typed in keeps its cursor.
  - On the backup: time since the last beat (coloured against the loss limit), the longest gap (and the primary's own), the beat interval p95, jitter, missed beats (sequence gaps) and beats received, the clock offset with its sample count, and the time in the current state.
  - On the primary: whether the backup is connected and what it is doing, how long it has been connected, the heartbeat interval and beats sent, this machine's longest send delay, and whether the shows match.
- **Groups:** Status, Authority, Connection, Show Data, Show Package, Archives. Long lists (the primary's scenes, copied videos, package files, isolated and conflicting items, archives) are folded with their count in the title. The heartbeat and loss limit fields moved to the Advanced view.
- **Manual takeover is no longer the glowing blue button.** On a following backup the most prominent control was "Take Over", in the primary blue style that glows on hover, and it took control at once without asking. It is now "Take Over Manually" in the warning tone, it says what it does, and it asks first; when the primary is still running it warns that you should only take over if the primary failed or for a rehearsal. "Release" also asks first.
### Redundancy overhaul, phase 1: isolated show, show package, scene parity [812, 816]

- **Panel polish from the Windows test round.**
  - The show package's file list no longer runs into the "Also copy video files" row: the box is laid out as a column with its own spacing, the list scrolls, and the video row sits on its own line. File kinds read "Preset" and "Logo" instead of the raw `preset`/`logo`.
  - "Send Differences to Backup" asks with two lists, "Missing on the backup" and "Different on the backup (the backup keeps its own version)", instead of counting both as missing.
  - With auto takeover paused after a manual hand-back, the backup's status read "waiting for a manual takeover · Auto takeover on hold". It now reads "The primary is not responding · Auto takeover is paused since the manual hand-back: take over manually or re-arm it", and while following, "Auto takeover paused (handed back manually)".
  - The docs say the test count is the runner's total, so environment-dependent skips (0 on one machine, 1 on another) do not change it.
- **Review fixes.**
  - **Fixed: a new package failed while the backup played a copied video.** Measured on Windows: a folder that holds an open file cannot be renamed, and an open file cannot be replaced (EPERM). The swap renamed the whole package folder, so every new package (including the one "Send Differences to Backup" pulls) ended in "Copying stopped" while a copied video was on screen. Files now live in a content-addressed store (`package/store/<hash>/<name>`) and are never moved or overwritten; the swap is a single atomic write of `current/manifest.json`. Unused files are removed after the swap, and a locked one is left for the next swap. Packages installed by the earlier layout keep working. The failover rig now holds the video open during the second package.
  - Unchanged files from the last package are read in place instead of hard-linked. Before, a corrupt earlier file that was downloaded again was written through the shared link into the verified copy.
  - Retrying a locked rename no longer blocks the main process (it used `Atomics.wait`, up to about 0.6 s per rename).
  - A different package no longer deletes a half-downloaded one: the two newest staging folders are kept and can resume.
  - The primary's version was never recorded (the `hello` branch returned before it), so `primary-show.json` always had an empty version.
  - Local show archives are capped at the newest 20.
- **The backup keeps its own show.**
  - Before, everything the backup received from the primary was written into its own settings. That covered the scene, saved scenes, Studio presets, timeline, Clip Deck and Auto VJ. "Send Differences to Backup" also replaced presets and logos with the same ID.
  - Now the primary's copy lives in `<userData>/redundancy/primary-show.json`.
  - The backup's own show is kept in `local-show.json`, and `settings.json` keeps being written from it.
  - Turning the role off puts the local show back exactly as it was. The file is archived as `local-show.restored-<time>.json`, not deleted.
  - **Upgrading:** a machine that already ran as a backup on 3.1.6-beta keeps whatever its settings hold at the first start, as its local show. Nothing is deleted.
- **Importing is per item and confirmed.**
  - Each of the primary's saved scenes has "Import to Local Show". On an ID clash the copy gets a new ID, and existing scenes are never changed.
  - "Send Differences to Backup" no longer writes into the backup's library. The backup pulls the package without video files, and the items stay in the separate area.
- **Fixed: a panel edit after turning the role off could overwrite the backup's show.** Found on Linux. Turning the role off put the local show back into `settings.json`, but the backup's panel kept showing the primary's show. The panel's next edit sent that copy back and wrote the primary's scenes to disk. Now the panel gets the restored show straight away. The same immediate update now happens on takeover, Release, switching the takeover show, and importing a scene while the local show is rendering.
- **Fixed: pulling the same package again hung at 100%.** Found on Linux. When every file was already present from the last copy, no chunk was requested, and the verify-and-install step only ran when a chunk arrived. The pull stayed in "transferring" with every file done and a speed of 0. Now confirming or resuming a pull with nothing missing goes straight to verifying and installing. A unit test and a failover-rig step (a third identical package) cover it.
- **Following the primary no longer blocks the main process on disk writes.** One rig run showed a 750 ms heartbeat gap, half the limit, before Push. It did not reproduce (the largest gap in later runs was 182 ms, also with a cold disk cache), but the follow path did work that could block on a slow disk or under a virus scan: every change of the primary's show was serialized twice, parsed back and written synchronously, and `settings.json` was rewritten even when nothing in it had changed. The copy of the primary's show is now written in the background from the text that was already computed, and only the newest of several queued writes goes to disk. `settings.json` is not rewritten when the text is the same and the file was not changed by someone else.
- **Fixed: a package copied without video files deleted the videos from an earlier package.** Found on Windows, where 2.8 GB disappeared. The swap replaced the whole package folder. Now every verified video in the old copy that the new package does not bring is carried into the new copy and stays in its manifest. This also happens when the primary no longer lists the video. The carry uses a hard link, so nothing is copied or doubled on disk. On a file system without hard links (FAT32, exFAT) it falls back to a copy. If a carry fails, the swap does not happen and the old copy stays. Unchanged files from the last package are also hard-linked now instead of copied. There is no "remove copied videos" action yet, so videos are only removed by deleting `<userData>/redundancy/package` by hand.
- **Fixed: auto takeover took control straight back after a manual Release.** Found on Windows. With the primary still down, "Release" handed control back, and auto takeover took it again at once. After a manual Release, auto takeover is now on hold until the primary is seen alive again or the operator re-arms it. The panel shows "Auto takeover on hold" with a "Re-arm Auto Takeover" button, which asks for confirmation. Manual takeover always works.
- **Local show archives can be restored.** The panel lists the last ten `local-show.restored-<time>.json` archives in every role, with date and size. "Restore" asks for confirmation and archives the current show first, so a restore can be undone. On a backup that is rendering the primary's copy, the restored show becomes the local show without touching the live picture.
- **Videos are listed before you tick the box.** The package offer lists every video by name and size before "Also copy video files" is ticked, and marks the ones already on this machine. Under "Show Data", the backup lists the videos already copied to it, which the primary's copy uses on takeover.
- **"Send Differences to Backup" no longer pauses the heartbeat.** It used to send each logo whole in a single message on the link. On a cold start that held the heartbeat for 1.7 s, against a 0.75 s limit. A backup on this version now reports that it pulls packages, so the primary only sends a short notice and the items arrive in 256 KB chunks. An older backup still gets items one by one, with a yield after each one.
- **Takeover data.**
  - "Show to Use on Takeover" chooses between the primary's copy (the default) and this machine's own show.
  - While in control, the operator can switch between the two.
  - Changing the choice does not reconnect the link.
- **Resync after Release.**
  - While in control, the backup still records what the primary sends.
  - On Release it applies that, then asks the primary for a fresh snapshot and show clock. Before, it kept a stale picture until the primary's next change.
- **Show package.**
  - "Request Package from Primary" builds a versioned manifest with a SHA-256 for each file and a hash for the package.
  - The package holds every user preset, every logo and the video files used by the scenes.
  - The backup lists the contents and asks first. Video files are copied only if you tick them; the size is shown.
  - Files arrive in 256 KB chunks, two at a time on the existing link, each with its own checksum. A corrupt chunk is requested again.
  - The transfer resumes after a dropped connection or a restart, and files that are unchanged since the last package are not downloaded again.
  - Every file is verified before anything is put in place. The swap takes two steps and is retried on the brief file locks that are common on Windows. A swap that fails halfway is rolled back, so the last good copy stays.
  - The panel shows a progress bar, the file list, speed and errors.
  - Nothing from the package is written into the backup's library on its own.
    - Presets and logos the backup does not have stay in the package folder. While the primary's copy is rendering, the windows see them as if they were in the library. They disappear again with the local show or with the role off.
    - Each one has "Add to Library", with its own confirmation.
    - An item with the same ID but different content is listed as a conflict, the local one is kept, and "Use the Primary's" replaces it after confirmation.
  - Video files stay in the package, and the primary's scene is mapped to those copies. A file that already exists at the same path on the backup is left as it is.
- **MilkDrop parity.**
  - The primary's MilkDrop choice now also carries the preset's content hash and the moment of the switch. The seed already travelled with it (#585).
  - The backup lists a preset that is missing or different there, under "The picture may differ from the primary".
  - A preset picked by hand is checked too. Found on Windows: the warning only came from auto-pick, so a primary-only preset picked by hand gave no warning. The scene copy carries the preset's ID and source, and the backup compares them with its own library and the separate area. That covers the panel, Clip Deck, Auto VJ and the timeline, which all write the scene's MilkDrop preset or a MilkDrop layer's preset. Built-in presets ship with the app and are not checked. The list says whether each entry came from auto-pick or a manual pick.
  - The auto-pick check needs the primary's visualizer window (or Spout/Syphon window, or panel preview) to be open, because the leader window sends the choice. The manual check works from the scene copy alone. The panel notes this.
  - Found in the code:
    - When the chosen preset is missing on the backup, its windows silently stay on the previous preset.
    - Per-frame equations follow each machine's own audio.
    - The `rand_frame` input and one random rotation source are drawn per frame.
    - Frame rate and feedback history differ per machine.
  - The leader now sends the moment its transition started. A window or backup that starts the same transition late moves its blend forward to that moment, once and never backwards, so both screens finish the blend together. On the backup the moment is converted from the primary's clock. Web pages on other machines do not get it, since their clock is separate.
  - Fixed: the backup's windows got the primary's wall-clock `at` field, which overwrote the window's own receive time. Following then never timed out after 1.5 s.
  - Hash, seed and timing remove the first cause. Audio is phase 2 (#813); the rest is documented in #812.
- **Tests.**
  - New unit tests for the manifest, safe names (path traversal, absolute paths, backslashes, case-insensitive collisions), chunk checksums, resume, verification, the atomic swap with Windows rename failures, media confirmation, isolation and restore, scene import, media mapping, the takeover data choice, MilkDrop parity, the isolated package layer, per-item import and blend alignment.
  - `npm run failover` now also checks that the backup's `settings.json` keeps its own scenes and that the copy lands in `primary-show.json`. It copies a show package with a video and a conflicting preset, and takes over with the local show and then turns the role off. It checks that pushed and packaged items stay out of the backup's library until each one is imported. It also turns the role off while the primary's copy is rendering, makes a panel edit, and checks that `settings.json` keeps the backup's own show. It copies a second package without videos and checks that the earlier video stays and was listed before the box was ticked. It releases control with the primary down and checks that auto takeover waits past the 5 s start grace until it is re-armed. It also restores a local show archive.

### Audio bridge, redundancy overhaul phase 2 [813, 816]

- **Review fixes.** The bridge refuses a 17th connection that has not paired yet (each one held a buffer and a 5 s timer), and a packet split over many TCP segments (cover art up to 400 KB) is joined once instead of being copied again on every segment.
- **Fixed: starting the audio bridge a second time crashed on Windows** with "ReferenceError: Cannot access 'instanceTimer' before initialization". The second copy called `app.quit()` while the main process was still loading, and Electron ran the `will-quit` cleanup at once, before the state it touches existed. The second copy now exits right away (the running bridge brings its status window to the front), and the `will-quit` cleanup is skipped until the main process has fully loaded, which also covers a quit signal during startup.
- **What it solves.** Every machine captured its own device. A backup without the same signal drew a flat picture. Now one machine's capture can go to the others, so the primary and the backup analyse the same signal. Details, the wire format and the measurements are in [docs/AUDIO-BRIDGE.md](docs/AUDIO-BRIDGE.md).
- **Inside the app, not a separate program.**
  - "Send This Machine's Audio to the Bridge" works in normal mode, so the primary can be the bridge itself. It uses the same capture, so nothing competes for the device.
  - `--bridge`, or Settings → "Audio Bridge Only", starts without visual output or visualizer windows, without lighting, streaming or OSC, and without hardware acceleration. It opens a small status window and sits in the system tray.
  - **Status window:** broadcasting or stopped, the source, a live level meter with bands, BPM and beats, the connected receivers (name, address, round trip, frame age, lost frames, failed pairings), now playing and errors (device missing, capture failed, port busy). Buttons open the bridge settings, stop or start the bridge, or quit. Closing it keeps the bridge in the tray; the tray reopens it. Without a tray (stock GNOME) the window is the main UI. `--bridge --hidden`, or "Do Not Open the Status Window at Start", starts without it.
  - **Live panel tiles:** the Audio Bridge card's level, bands and beat tiles update about 6 times a second while the panel is visible (bridge-only mode included); only those tiles redraw.
  - **Theme:** an open status window follows theme changes live.
  - **Playback:** drift control trims the buffer back to the target in small steps; playback starts at 30 % volume; the panel warns when the output may echo into this machine's capture.
  - **App sources follow the app:** a ticked app that quits shows "closed, waiting" within about 2 s and its stale capture helper stops; when the app starts again it is reattached by name on its new process, without unticking. Other sources keep running.
  - **Now Playing card:** the status window redraws on every track or cover change instead of lagging one update behind.
  - **Source switch:** the bridge tells receivers before it restarts its capture, so they do not briefly fall back.
  - **Where:** the Audio Bridge card is in the Audio category below Audio Sources and Audio Analysis, not behind Advanced. The settings search finds it ("köprü", "bridge"), Settings → App links to it, and "Open Bridge Settings" in the status window or tray opens the panel on it.
  - **Sources:** the status window and the bridge's settings card show the app's own Audio Sources picker (Active Sources, Application Audio with live meters, Refresh Devices). Any mix of outputs (loopback), inputs and single apps is captured and mixed by the same capture helper, and the bridge sends and analyses that mix. Single-app capture: WASAPI process loopback on Windows build 20348+, ScreenCaptureKit on macOS 13+ (Screen Recording permission), the app's PulseAudio/PipeWire stream on Linux. Switching is live and receivers stay connected. If one source is missing or fails, the others keep running and the window names it. In bridge-only mode the list is kept in `<userData>/bridge`. The default is still the single default output.
  - `--bridge` keeps its settings in `<userData>/bridge`, so it can run next to the normal app on the same machine.
  - Bridge-only mode is a single instance. Starting it again brings the running bridge's status window to the front instead of a second bridge.
  - On Windows the installer adds a "CAYADEV Visualizer Audio Bridge" Start menu shortcut, and the taskbar jump list has "Audio Bridge" (installed build). The Linux deb adds an "Audio Bridge" action to the launcher. On macOS use `open -n -a "CAYADEV Visualizer" --args --bridge`, and on the AppImage pass `--bridge`.
- **What is sent.**
  - The capture helper's own analysis frame (spectrum and stereo waveform), about 64 a second on Windows and 69 on Linux (3.7-4 Mbit/s), plus the now-playing track.
  - The bridge's own analysis: bands, level and peak, beat, BPM and confidence, beat phase, onsets. Beat and BPM use the visualizer's tempo engine. It goes out every second frame and right away on a beat.
  - Every frame, analysis packet, audio chunk and track update carries a format version and the bridge's timestamp. The receiver converts it to its own clock with the measured offset, and with redundancy on, onto the shared show clock, so the same bridge moment has the same time on the primary and the backup.
  - It runs on its own TCP socket (8741), not on the redundancy link.
  - **Listenable audio:** "Play the Bridge's Audio on This Machine" plays the bridge's sound (16-bit stereo PCM, about 1.5 Mbit/s) on a chosen output, with a volume and a jitter buffer. Only receivers that ask for it get it.
  - The bridge's own now-playing track is sent: title, artist, album, duration, position, play state and the cover. The cover is shrunk to 512 px JPEG and sent once per track and receiver, keyed by its hash. Every field is optional. On a receiver whose input is the bridge, the now-playing card, text layers and lyrics use it. The media session is read on Windows (SMTC) only; on macOS and Linux the bridge sends no track and the status window says why, and the rest of the bridge is unaffected.
- **Pairing and discovery.**
  - The pairing secret is checked in both directions with HMAC, and is never sent.
  - The bridge sends a signed UDP beacon on 8742. With the address field empty, the receiver connects to the first bridge whose signature matches. It needs no mDNS daemon. A typed address still works.
  - A bridge with several network adapters (Hyper-V, WSL, VPN) is listed once. While connected the receiver keeps its address; it switches only after a failure, preferring an address on its own subnet, and closes the old socket. Before, every new beacon address caused a reconnect about once a second on Windows.
  - After a drop the receiver retries within 250 ms to 1 s (no more 5 s back-off), and a beacon from its bridge triggers an immediate reconnect.
- **"Audio Input: Network Bridge".**
  - The bridge's frames replace local capture, and local capture stops.
  - If the bridge is silent for 600 ms, the input falls back to the local device. It returns after 0.5 s of steady frames; after an 8 s outage the input is back on the bridge about 1 s after the bridge restarts.
  - The panel's capture label switches to the bridge when the input does, and a late local "started" message no longer overwrites it.
  - "Fallback Input" chooses what is captured meanwhile: the normal input, or another device such as a mixer split.
  - The pre-show check shows the active source, with the bridge's name or the fallback device.
  - While the input is on the bridge, the bridge's track is used everywhere: outputs, panel, OSC track title, the stream page and MCP.
  - The panel shows the round trip, the clock offset, the frame age and lost frames.
- **Measured** with `npm run bridge-rig`, on Linux with PulseAudio:
  - Discovery took about 1 s.
  - The p95 frame age on one host was 2.5–4.5 ms.
  - The fallback came 610–680 ms after the bridge was killed.
  - The bridge-only process used about 5 % of one core and about 610 MB RSS across all processes while capturing, about 400 MB hidden and idle. Closing the status window frees its renderer.
- **Settings card redesign.** The Audio Bridge card is grouped into Mode, Connection and Status, with the same switches, rows and separators as the other cards, a status pill and stat tiles. Long explanations moved into "?" hints. The bridge source is one clear picker (default output, outputs, inputs) instead of a tickbox list.
- **Self-test.** `npm run smoke:bridge` checks that bridge-only mode opens only the status window and no visual output, has hardware acceleration off, has a tray and listens. It also checks that the status window and the panel's Audio Bridge section are fully translated in English.
- **Tests.** New tests for the bridge's analysis (bands, level, a 120 BPM beat train), analysis and track timestamps across a 5 s clock skew, the fallback device, the single-instance lock, the frame encoder, packets, pairing (wrong secret, fake bridge), real TCP transfer and reconnect, clock offset, beacon signing, broadcast addresses, a real UDP beacon, the fallback state machine, the pre-show row and the panel's TR/EN strings, a beacon heard from several addresses, the receiver keeping its address and rotating on failure, the capped back-off, PCM packets and the helper's mixed frame/PCM stream, the audio player's scheduler, the early-quit guard, and the deb desktop action. `npm run bridge-sources-rig` checks two synthetic sources (440 Hz and 1000 Hz) plus a missing one, in the helper's mix and end to end. The bridge rig now waits 8 s before relaunching the bridge and fails if the input is not back within 6 s, cold start included.

### Broadcast layout editor

- **Live and export parity [539].** `npm run parity` opens the real visualizer page and draws
  each case once with a fixed audio frame and clock. It composites the same layer canvases
  through the live CSS path and through the export canvas path, then compares the two pictures
  pixel by pixel. There are 23 cases: broadcast layouts, opacity and transforms, every blend
  mode, a mask, the A/B crossfade and reveals caught midway. All now match, with a mean
  difference of at most 0.08 levels. The check and the review behind it found these
  differences, now fixed:
  - **Additive blend.** A layer set to "add" used `screen` live and real addition in export, so
    the video was visibly brighter: 13.5% of pixels were off by more than 8 levels. Live now uses
    `plus-lighter`, which is the same addition.
  - **Video layers in export.** The exporter never loaded the media layer, so a video background
    was simply missing from the exported video. Each export frame now seeks the video to that
    frame's time and waits for it to decode, looping as it does live. A camera is a live source,
    so it stays empty in export; the export panel says so when the scene has one. The export
    smoke test now renders a video whose frames carry their own number and checks every frame.
  - The export page's content policy also blocked video, and a queued scene's video was refused
    by the media protocol when that scene was not the current one.
  - **Now-playing timing.** The card's entrance and its "show on change" envelope followed the
    wall clock, so in export they depended on render speed. They now follow the frame clock.
  - **Text placeholders.** The exporter did not load the dictionary, so the "ARTIST NAME"
    placeholder stayed in Turkish in an English interface.
  - **Wipe edge.** The reveal wipe snaps to whole pixels on both paths.
  - A test now checks that every script drawn on the live page is also loaded by the exporter
    and the overlay. Each live-only script is listed with its reason.
- **Reveal animations per element [537].** In the Layout Editor every element can arrive at the
  start of the video with a fade, a slide (up, down, left or right), a zoom or a wipe. Each has
  its own duration, delay and easing, so the elements do not all land at once.
  - "Stagger" gives the elements rising delays in list order. "Play Reveal" plays them again
    live.
  - Reveals are applied where the layers are composited, so the live output, the overlay and
    video export use the same calculation. In export the clock starts at frame 0.
  - An element plays its reveal when it first appears: at the start of an export, when a scene
    loads, or after "Play Reveal". An element that stays across a scene change does not play
    again. The text and now-playing entrance that plays on a content change still plays; the
    reveal is applied once on top of it.
  - While a layer is still revealing, it no longer hides the layers beneath it.
  - Layout files carry the reveal. An older file leaves the existing reveal as it is.
  - Fixed: without the layer stack, a logo dragged in the Layout Editor jumped back. The
    position was written to a copy that was rebuilt on the next update.
  - Fixed: in English the "wipe" entrance of text and the now-playing card was labelled "Pitch".
- **Logo swapping [535].** A logo layer can cycle through images picked from the logo library:
  every N seconds, every N bars, on a bass hit or at random intervals. It crossfades or cuts,
  and it is off by default.
  - The order is the same live and in video export.
    - The seconds and bars rules follow the clock. The bars rule takes its tempo from the
      settings: the timeline when it is on, otherwise the locked tempo, otherwise 120 BPM.
    - Random intervals come from a fixed seed, never from `Math.random`.
    - The bass rule follows the kick detector and restarts when export starts over.
  - The exporter now loads every layer logo, swap images included, before the first frame. A
    library logo used to arrive a few frames late.
  - It works in the layer stack, which is what broadcast layouts use. Animated GIFs swap as
    their first frame.
- **Text styles and metadata binding [536].**
  - The Layout Editor offers five restrained broadcast styles for text layers and the now-playing
    card: Clean, Lower Third (condensed type), Label, Bold Screen and Thin. A style sets the
    typeface, weight, outline, shadow and, on the card, capitals. It never changes colour. When
    you change a value by hand, the style shows as "Custom".
  - A text layer's source can be fixed text or the now-playing title, artist or both. Track
    details typed on the text card stay as the fallback when the system reports nothing.
  - Capitals now follow the track's language. They always used the Turkish rule, so an English
    "Mind" became "MİND". Now Turkish letters get the Turkish rule and everything else the
    general one.
- **Layouts as files [538].** "Export Layout" and "Import Layout" in the Layout Editor.
  - A layout file holds the scene's bars, now-playing card, text and logo, in order: each layer's
    name, blend, opacity and group, and the element's own settings.
  - It does not hold your content: the logo image and its library entry, track details you
    typed, and lyric text all stay out. So the file opens on another installation with that
    installation's logo.
  - Importing asks first. It then updates the same kinds of element in the scene, in order, and
    adds any that are missing. Everything else in the scene stays as it was.
  - The file is checked: wrong type, wrong version and empty files are refused. Keys such as
    `__proto__` are dropped, and depth and size are limited.
- **Layout editor [534].** The grid button above the live preview opens the preview large,
  framed as 16:9, 9:16 or 1:1.
  - Drag the bars, the now-playing card, a text layer or the logo. They snap to the frame's edges
    and centre, to the safe areas and to each other. Hold Alt to place freely.
  - Arrow keys move the selected element; with Shift the step is ten times larger. The numeric
    fields take exact values.
  - The values land in each element's own settings, so the other cards show the same numbers.
    The output is drawn from the same settings as the preview.
  - It is the same preview, not a second renderer.
  - The self-test opens the editor and checks that every control in it has a name and that the
    preview returns to its place.
- **Groundwork [534].**
  - Bars, text, the now-playing card and the logo report the box they actually draw, in their
    rest pose, without the entrance animation or the audio pulse.
  - Safe areas follow SMPTE ST 2046-1 and EBU R 95: 93% action-safe and 90% title-safe.
  - Snapping uses the frame's edges and centre, the safe areas and the other elements' edges and
    centres.

### Redundancy

- **Show category.** The admin panel has a new category, Show, between Output and Control. It
  holds what keeps a show running rather than where the picture goes: Pre-show Check first,
  then Redundancy.
- **Primary and backup machines [542, 546, 547].** Show → Redundancy sets this machine's role.
  - **Backup.** It connects to the primary and renders the same picture the whole time as a hot
    standby. When the primary stops, it takes over, automatically or on command, chosen in
    advance. Taking over switches who makes decisions, so the backup's screen never goes black.
    Your video switcher decides which output the audience sees.
  - **What is copied.** Only the picture and the show: the scene and its layers, saved scenes,
    the timeline, the Clip Deck, Auto VJ settings and the MilkDrop library's ratings. Audio
    device, displays, ports, lighting, mapping, export and MCP settings stay on each machine;
    `src/shared/show-keys.js` holds the one list.
  - **While following.** The backup's Auto VJ makes no picks, its MilkDrop windows take the
    primary's preset choices, and a scene change made on the backup is overwritten by the
    primary's next change. A backup that has taken over keeps control, even when the primary
    returns, until you release it, so the show is not shaken twice.
  - **How the link works.** The backup connects to the primary's streaming server as its own
    client kind. It always needs a pairing secret of at least 16 characters, even when the
    overlay needs no token, and it never receives overlay traffic. If the streaming output is
    off, the primary opens the server for the backup only, with no overlay pages and no tokens.
    The secret never reaches web clients and MCP cannot change any redundancy setting.
  - **Two signals of a failure, measured apart.**
    - When the primary process ends, the operating system closes the connection. The backup then
      decides within 300 ms, or three heartbeats if that is longer, and reconnects first in case
      the primary only restarted its server.
    - When the connection stays open but heartbeats stop, the full threshold applies (1.5 s by
      default). A primary's main thread was measured stalling 0.2–0.7 s on a scene change; a
      600 ms threshold took over while the primary was alive.
    - A backup started while the primary is down takes over after a start-up grace of at least
      5 s.
  - **Taking over by hand.** "Take Over" and "Release" are buttons in the panel and controller
    actions (MIDI or OSC), so an operator can force it without touching the network setup.
  - **`npm run failover`** starts a real primary and backup with separate profiles and ports.
    It changes the scene on the primary and checks that the backup follows. Then it kills only
    the primary process tree it started, and measures the takeover. Automatic takeover came in
    352–425 ms over three runs, on the scene the primary was showing. Manual mode reported the
    loss in 405–462 ms, waited, and took over on command.
- **Frame sync across the app's own windows [543].** Every output window now computes its
  time from one shared session clock and the vsync timestamp of the frame, not from the moment
  that window opened.
  - **What it fixes.** Windows on one machine already advance on the same vsync: Chromium ties
    them to the primary display. But each counted time from its own opening. Animation phase,
    logo-swap order and modulation were therefore off between screens by as much as the windows'
    opening times differed.
  - **Measured on two displays over 4 s (241 frames):** 187–196 frames fell on the same vsync
    within 1 ms. On those frames the time of the two windows now differs by 0 ms (median) and
    at most 0.1 ms; before, by the windows' opening gap of 49–53 ms.
  - **A lost message, also fixed.** The shared clock was sent as soon as a window loaded, before
    the window had set up its listener, so it was often lost. That is why both windows still
    differed by 53 ms in the first measurement. A window now asks for it once its listener is in
    place. This also applies to the backup's modulation phase from #544.
  - **No jumps on a live output.**
    - A new output window receives the shared clock as it is created, so its first frame
      already uses it. A clock arriving a few frames late made the time jump forward by the
      app's uptime, and a reveal could finish before it was seen. Checked: an output opened
      25 s after start played its reveal from 0 to 1.
    - A backup that has taken over keeps its clock when the primary comes back. A restarted
      primary has a new session start, which used to step the backup's time backward on air.
      The new start is adopted only when the backup is following again. `npm run failover`
      now relaunches the primary after the takeover: the backup's clock stayed the same and
      it kept control.
    - A reveal keeps its progress when the clock jumps either way, for example after a long
      pause in silence. Before, a backward jump replayed it and a forward jump cut it short.
  - **Long uptimes.** Time now grows with the app's uptime rather than the window's. A
    machine left running for a week hands shaders a time whose 32-bit step is about 0.06 s;
    restart the app between long installations.
  - **Hardware genlock is not included.** Sync cards (such as NVIDIA Quadro Sync or AMD FirePro
    S400) have no interface that Chromium exposes, and none was available to test. Between two
    machines, frames line up only as closely as the two displays' refresh clocks; the shared time
    still keeps the content in step.
- **Pre-show check [545].** Show → Pre-show Check shows on one page whether the rig is
  ready, refreshing every 3 s while it is open:
  - every display selected for output is connected;
  - each output window holds its target frame rate: the display's refresh rate, or the frame
    cap if one is set. On Windows the primary display's refresh also counts, because Chromium
    ties every window to it;
  - audio frames are arriving and are not silent;
  - every video file, logo-library item and user preset the scene and the saved scenes refer to
    is present;
  - the backup is connected and the shows match (or, on the backup, that it follows the
    primary);
  - at least 2 GB is free for settings, temporary files and video export.

  A graphics card's load cannot be read on every system. The page measures what is: whether
  each output keeps its frame rate. Output windows now report their drawn frame rate with the
  level meter. Checked in an isolated profile: with no output open the page warns; with one
  output open it shows 75 / 75 fps and audio arriving.

  Rows with details open on click:
  - **Outputs.** Each output is listed with its display, refresh rate and measured frame rate.
    - A window still in its first second of measuring shows "measuring". It used to report
      0 / 60 fps and warn.
    - A window that stops reporting is flagged as not drawing; it may be minimised or covered.
  - **Shared rate.** On Windows, every output window draws at one rate: the slowest of the
    primary display and the open outputs. Measured with a 75 Hz primary, a 60 Hz and a
    165 Hz display, rAF per window:

    | Open outputs | Rate per window |
    |---|---|
    | 165 Hz only | 75 |
    | 75 Hz primary + 165 Hz | 75, 75 |
    | 60 Hz + 165 Hz | 60, 60 |
    | 75 Hz primary + 60 Hz | 60, 60 |

    - The check now uses this shared rate as the target. Before, a 165 Hz output running at
      60 next to a 60 Hz output was reported as "below target", as if the graphics card could
      not keep up.
    - A row names the display setting the rate and suggests a fix: close or move the slow
      output, or try making the fast display the main one if the primary limits it.
    - `--disable-frame-rate-limit` lifts the limit only by dropping vsync, giving 533–629 fps
      unaligned to the display, so it is not used.
    - Making the faster display primary was not tested here.
  - **Missing files.** Each item shows its type, reason and full path, and where it is used:
    live scene or saved scene by name, layer number and name, and field.
    - A file missing only from a saved scene is now a warning instead of making the whole rig
      "not ready".
    - Fixes ask for confirmation first:
      - locate a moved video, which switches every reference to it;
      - show the file or folder;
      - remove the reference from every scene.
  - **No lost cursor.** The page refreshes every 3 s, and Redundancy is on the same page.
    While a field outside the check has focus, a refresh waits until you leave the field.
    Before, typing an address lost the cursor whenever the result changed.
- **Presets saved with a BOM load.** A preset file starting with a UTF-8 byte order mark, as
  PowerShell and Notepad write it, was skipped as unreadable. The pre-show check then reported
  it missing although it was on disk. JSON import from a file picker had the same problem.
- **The backup keeps the primary's time [544].**
  - **Clock offset.** The backup estimates the difference between the two machines' clocks from
    the heartbeats. It takes the smallest "arrived minus sent" over the last 10 s: a stalled
    backup inflates samples and the minimum discards them, while a stalled primary does not
    matter, because heartbeats are stamped when sent. The first estimate is applied directly.
    After that, corrections slew by at most 1 ms per heartbeat, so a clock adjustment on either
    machine never makes the picture jump.
  - **Timeline.** The primary's timeline transport (play, pause, seek, loop) reaches the backup.
    Its moment is converted to the backup's clock, then given to the backup's windows and
    timeline panel. After a takeover, the backup's timeline carries on from the same point.
  - **Modulation.** While redundancy is on, both machines count LFOs, random sources, the time
    source and beat phase from the primary's session start, so they are in the same phase.
    Windows on one machine now share that phase too. Since #543 this shared clock is also used
    with redundancy off, for every output window. The count runs from the session start, not
    Unix time: shaders receive time as 32-bit floats, which at 1.7 billion seconds advance in
    64-second steps.
  - **Measured by `npm run failover`** on one computer, with the timeline playing on the primary
    and 40 paired readings: the backup's panel was within 0 ms (median) and 1 ms (p95). Between
    two computers the accuracy is bounded by the network's one-way delay, which this rig cannot
    measure.
- **Both machines can prove they run the same show [541].**
  - **The comparison.** On the primary, Redundancy shows a show comparison: a hash of each
    machine's inventory, then the differences, each named.
  - **What the inventory covers:** the app version, every replicated setting, every user preset
    (Studio and MilkDrop), every logo-library item and every video file the scenes use. Logos and
    videos are compared by content, not by path.
  - **When it runs:** when the backup connects, after any preset or setting change, and on
    "Compare".
  - **Sending differences.** "Send Differences to Backup" lists what will change and asks first.
    It then sends the presets and logos, which keep their IDs (the scenes refer to them by ID),
    and checks again. Video files are reported but not sent: gigabytes on the connection that
    carries the heartbeat would cause the very failover they are meant to prevent.
  - **Large libraries.** Preset fingerprints are cached and computed 200 at a time, so a
    10,000-preset MilkDrop library does not stall the heartbeat. The backup sends its inventory
    in parts, because a client message is capped at 256 KB.
  - **Pushed items are checked like imports.** A received logo goes through the same checks as an
    import: type, size and image signature.
  - **A setting deleted on the primary is now deleted on the backup too.** JSON drops undefined
    values, so a removed key used to linger.
  - `npm run failover` now seeds a logo and a preset that only the primary has. The comparison
    must report exactly those two, with no setting differences. After the push, both hashes must
    be equal and the backup must have both items. All of this passes, and takeover in the same
    run came in 361 ms.

### Control panel

- **Readability and accessibility [864].** People could not read parts of the 3.1.5 panel. A scan
  of every category found 406 of 1514 visible texts below 11 px (8.5–10.5 px). The worst case was
  the colour template names, at 10 px in secondary grey under each swatch, and the self-test's
  contrast scan had skipped them.
  - **No text below 11 px.** The 62 smaller sizes in the panel's stylesheets are now 11 px, as
    are the timeline and mapping canvas labels (10 px), and template names are 11.5 px in the body
    text colour. The same scan now finds none. Nothing is
    clipped at 1100×760 that was not clipped before.
  - **Interface Size** (Settings → Application → Accessibility): 90, 100, 110, 125 or 150%, and
    <kbd>Ctrl</kbd> + <kbd>+</kbd> / <kbd>−</kbd> / <kbd>0</kbd> (<kbd>Cmd</kbd> on macOS) from
    anywhere in the panel. The shortcuts read the typed character, so Ctrl − shrinks on a Turkish
    keyboard too, where that key sits in the US = position. It is the window's own zoom, so layout, canvas clicks and menus scale
    together. It applies to the panel and the audio bridge window only: at 125% the panel reported
    a device pixel ratio of 1.25 while an open visualizer stayed at 1. The size survives a theme
    change and a reload, and the shortcut saves it, so the panel's next update cannot undo it.
  - **Reduce Motion** turns off the panel's slides, fades and blinking. The operating system's
    "turn off animations" setting does the same without the switch. The visualizer is not affected.
  - **Device default follows high contrast.** When the system asks for more contrast (Windows
    contrast themes, macOS Increase Contrast), Device default switches to High Contrast, live.
  - **Windows contrast themes.** These replace every colour with the system's and remove
    gradients. Switches, the selected button, slider thumbs and level meters were drawn only with
    background colour, so they disappeared. They now use the system highlight colour, and theme
    previews and your own colours keep theirs.
  - Checked by emulating `prefers-contrast`, `forced-colors` and `prefers-reduced-motion`; Windows
    display settings were not changed. Settings → Reset to Defaults keeps all three settings. The
    self-test fails on any visible text below 11 px. It now measures template names too, and finds
    no text below the contrast threshold in any of the seven themes (3554 texts).
- **Interface themes [770].** Settings → Application → Interface Theme offers Device default,
  which is the default, and seven themes:
  - CaYaDev, the existing look;
  - Dark, a neutral graphite;
  - Light;
  - High Contrast, black with yellow, held to WCAG AAA (7:1 for text);
  - Midnight, Sepia and Neon.

  Device default follows the operating system's light or dark preference and switches live: a
  dark system shows Dark, a light one shows Light. If you never chose a theme, the panel follows
  your system from this version on. A theme you picked is kept.
  The theme changes the panel only. The visualizer output, the stream overlay and your own
  colours stay as they are. It is saved in the settings file, so a backup carries it, and
  "Reset to Defaults" keeps it.
- **Every panel colour comes from one table.** `src/shared/ui-themes.js` defines 64 colour tokens
  per theme. `admin.css` and `studio.css` no longer contain a colour outside the CaYaDev `:root`
  block. The timeline and projection-mapping canvases read the same tokens and redraw when the
  theme changes. The window opens in the theme's background, so a light theme does not flash
  dark first.
- **Readability is tested, not assumed.**
  - Every theme is checked against 143 contrast rules: 4.5:1 for text on every surface, button
    text in the middle of the gradient, the code editors, focus rings and switch knobs at 3:1.
  - Every rule in the panel's CSS that sets both a text colour and a background is measured in
    every theme.
  - A guard fails when a colour is written into the panel CSS or a panel script outside the
    table, so a new panel cannot break a theme quietly.
  - The self-test selects every theme from the picker, walks every category, and measures the
    colour Chromium actually draws for each visible text against its background: about 2,600
    texts per theme, none below the threshold.
- **CaYaDev looks the same, with these visible changes.**
  - Four colours moved so the default theme passes the same test:
    - the small hint text was 3.4–4.4:1 on cards and is now at least 4.5:1;
    - code comments in the shader editor were 3.3:1;
    - white text on the solid red danger button was 3.9:1;
    - the end of the red gradient on filled buttons is slightly deeper, so white text reads in
      the middle of the gradient too.
  - Near-identical shades became one per role. Error text had six reds across the panel and
    Studio, and now uses one. The status greens and ambers each come down to one fill shade and
    one text shade.
  - The Performance View had its own neutral greys. It now uses the panel's surfaces.
  - The lyric editor and the MCP setup snippets use the code editor's background and text colour.
  - Studio's solid danger button is the panel's red.
  - The projection-mapping guide line is the panel's info blue instead of cyan. A selected tempo
    marker on the timeline is drawn in the strong text colour.
- **Clip Deck cells stay readable in any slot colour.**
  - A cell's background is tinted with the slot colour. On a white slot, the small info line fell
    to 3.3:1 on hover. The tint is now 10%, and 12% on hover, with a stronger border showing the
    hover.
  - Countdown numbers use the readable amber. They were 3.5:1 in Light.
  - A slot with no source was faded with opacity, so its name fell to 3.3:1. It now has a dashed
    border, no tint and secondary text.
  - The empty-cell "+" was drawn in the line colour, at 1.5:1. It is now secondary text.
  - The Auto VJ conflict note uses the amber meant for text, which is paler in CaYaDev.
  - A test checks every text in a cell, in every state, on white, black, grey and the six primary
    and secondary colours. The self-test now measures clip cells too and reads `color-mix()`
    backgrounds. Before, it skipped them and measured the text against the card underneath.
  - In a cell that shows a scene preview or an image, the name, info line and countdown now sit on
    their own card-coloured backing. The preview stays visible around them. On a white scene
    the text used to fall below 3:1, and the info line was drawn underneath the preview.
- **The selected scene's info line** was 3.9:1 in Light and 4.1–4.4:1
  in Midnight and CaYaDev. On the selected row's accent tint it now uses the secondary text
  colour, and the contrast rules cover body and secondary text on selected rows.
- **Screen readers and keyboards [777].**
  - Chromium's accessibility tree showed 139 controls without a name: 54 sliders, 53 switches,
    21 lists and some number and text boxes. A screen reader said only "slider". The setting's
    label sat beside the control but was not tied to it.
  - Each row's label text is now linked to its controls. The "reset to default" button inside the
    label stays out of the name. The name follows the language, because the linked text is the
    same node the translation updates.
  - A few controls with their own layout got a name of their own: the A/B crossfader, the Smart
    Silence Filter switch, the MCP port, and the timeline's BPM, beats-per-bar and snapping
    controls.
  - Pressing Tab through the panel reached 606 elements. On 68 of them focus could not be seen:
    - sliders, which removed the outline and changed only on mouse hover;
    - the export and update lists, where an inline border overrode the focus style;
    - the lighting picker.

    All of them now show focus.
  - The self-test reads the accessibility tree in every category with folds open and walks
    every category with real Tab presses. It fails on any control without a name or any
    focusable element whose look does not change on focus. In the self-test's panel that is
    872 named controls and 595 focusable elements.
- **The self-test scans a populated panel [777].**
  - The self-test's settings had no saved scenes, no clip cells with a preview and no slot without
    a source. So the untranslated-text scan and the contrast audit never drew those screens. The
    selected scene's 3.9:1 label above was found by hand.
  - The self-test now adds representative content to the panel in memory:
    - three saved scenes (white, black and gradient backgrounds) and a selected one that changes
      nothing;
    - clip slots that reference them;
    - a white image, white and black colour slots, and a slot with no source.
  - It also opens every fold, and puts the panel back afterwards.
  - It counts what it actually scanned and fails if the selected row, four preview cells or the
    sourceless slot were not drawn. On the first run they were not: an earlier step leaves the
    deck at 2×2.
  - Each theme now measures about 3,040 texts, with none below the threshold.
- **Two labels were unreadable in every theme.** The empty side of the A/B crossfader and the
  "built-in" tag in Studio's list were dimmed with opacity to 2.9:1 and 3.7:1. They now use the
  secondary text colour. The decorative "·" separators in status lines are hidden from screen
  readers.

### Now playing

- **Capitals follow the track's language.** The card's capitals option always used the Turkish
  rule, so an English "Mind" became "MİND". Text with Turkish letters gets the Turkish rule,
  and everything else gets the general one.

### Video export

- **Exports match the live picture [539].** The pixel comparison of the live window against the
  export path (`npm run parity`, under "Broadcast layout editor" above) found these differences.
  All are fixed.
  - **Video layers were missing.** The exporter never loaded the media layer, so a video
    background was simply absent from the exported video. Each export frame now seeks the video
    to that frame's time and waits for it to decode, looping as it does live. A camera is a live
    source, so it stays empty in export; the export panel says so when the scene has one. The
    export page's content policy also blocked video. A queued scene's video was also refused by
    the media protocol when that scene was not the current one.
  - **Video layers export fast.** In an ordinary video, keyframes come seconds apart, so each
    seek decoded forward from the last one: about 150 ms per frame. A 20 s 1080p export took 98 s
    instead of 8 s. Before the export starts, each video now gets a temporary copy in which every
    frame is a keyframe. The copy is cut to the export length and scaled down to the output when
    the source is larger, and it is deleted when the export ends. The same export now takes 11 s
    (20 s at 60 fps, which took 195 s before), and two runs give identical frames. Videos with
    transparency keep the original file, because H.264 has no alpha; they export correctly but
    slowly. If a frame of a video cannot be read, the export stops with a message instead of
    drawing whatever frame happens to be current.
  - **Additive blend.** A layer set to "add" used `screen` live and real addition in export, so
    the video was visibly brighter: 13.5% of pixels were off by more than 8 levels. Live now uses
    `plus-lighter`, which is the same addition.
  - **Now-playing timing.** The card's entrance and its "show on change" envelope followed the
    wall clock, so in export they depended on render speed. They now follow the frame clock.
  - **Text placeholders.** The exporter did not load the dictionary, so the "ARTIST NAME"
    placeholder stayed in Turkish in an English interface.
  - The export smoke test now renders a video whose frames carry their own number and checks
    every exported frame. A test checks that every script drawn on the live page is also loaded
    by the exporter and the overlay.
- **Eleven formats instead of one MP4 [521].** H.264 and H.265 in MP4, ProRes 422 HQ and DNxHR HQ
  in MOV for editing, VP9 in WebM, GIF and APNG for short loops, and PNG and OpenEXR frame
  sequences. The list is data in one module (`src/shared/export-formats.js`): the panel, the MCP
  schema, the path check and the ffmpeg arguments all come from it.
- **AMD and Intel GPUs encode too [521].** "GPU" meant NVIDIA only and quietly fell back to the CPU
  elsewhere. It now picks the first working encoder of NVENC, AMF and Quick Sync. Every encoder is
  test-encoded at start with the exact arguments a real export uses, and one that fails is not
  offered. AMF and NVENC were verified on this machine; Quick Sync was not, for lack of an Intel GPU.
- **Colours match the screen [521].** ffmpeg converted HD frames to YUV with the BT.601 matrix and
  left the file untagged, so players read it as BT.709 and shifted the colours. Frames are now
  converted with BT.709 and tagged. On a test pattern the average error fell from 8.9 to 1.2
  levels (worst case 45 to 36).
- **Transparent exports [525].** ProRes 4444, VP9 with alpha, APNG, PNG and EXR keep the alpha
  channel. The scene is drawn under the same rule as the streaming overlay: no background is
  painted, and a background effect's dark areas key out. The master fader fades to transparent
  rather than to black. MilkDrop stays opaque, as it does in the live overlay.
- **Frame sequences [529].** PNG or OpenEXR, one file per frame, written into a new folder named
  after the chosen file. EXR holds linear light in half floats; colour and alpha take separate
  paths, because zscale alone treated alpha as limited range (0.091 off) and swscale's float
  conversion was 0.004 off. A cancelled sequence removes its folder.
- **Portrait, square and more frame rates.** 1080×1920 and 1080×1080, and 24, 25, 30, 50 and
  60 fps. GIF and APNG cap at 30.
- **Export is about three times faster [531].** For H.264, H.265 and VP9 the frame is converted
  to BT.709 I420 on the GPU, so 3.1 MB crosses to ffmpeg instead of 8.3 MB and ffmpeg converts
  nothing. The main process no longer copies each frame a second time, and the colour conversion
  that remains runs on several threads. With 20 s of audio, fireworks at 1080p60 went from about
  31 s to 11 s, MilkDrop at 1080p60 from 31 s to 13 s, and MilkDrop at 4K from 60–67 s to 18–19 s.
  The conversion matches ffmpeg's to within one level on luma; the scene itself is drawn exactly as
  before.
- **One-click profiles [522].** YouTube 1080p60, YouTube 4K60 (H.265), Reels / Shorts / TikTok
  1080×1920, Instagram square, a Twitch / OBS overlay in WebM with alpha, a ProRes 422 HQ 4K
  master and a 720p GIF loop. A profile sets the format, size, frame rate and quality; the GPU or
  CPU choice and the speed balance stay yours. The profile is read from the settings themselves, so
  changing any of them by hand shows "Custom", and every setting stays available underneath. MCP's
  `sv_start_export` takes a `profile` too, with explicit arguments taking precedence.
- **Two render modes, named apart [530].** The export card is the offline mode: an audio file
  drawn frame by frame as fast as possible, the same video every time. The recording card is the
  realtime mode: what is on screen with the live audio. Realtime recording can now follow the
  timeline: it starts when playback starts and stops on pause, stop or the end of the timeline,
  whether the transport is driven from the panel, MIDI, OSC or MCP.
- **A batch queue [526].** Queue the current song with the current settings, or several audio
  files at once into one folder, and start the queue. Each job keeps the scene and settings from
  the moment it was added, so you can change the scene and queue the next variation; one song at
  three resolutions gets three distinctly named files. A failing job is marked and the next one
  runs. Each row shows its status, failed or cancelled jobs can be retried, and Stop cancels the
  running job without leaving a half-written file.
- **Split a long show at the timeline markers [527].** One render is cut at forced keyframes into
  a folder of files named after the markers ("01 - Intro.mp4", "02 - Drop.mp4"), so feedback
  layers like MilkDrop run continuously across the cuts instead of restarting cold in each part.
  Measured on H.264 (x264 and NVENC), H.265, VP9 and ProRes: chapters of exactly 60, 45 and 45
  frames for markers at 2 s and 3.5 s, each starting on a keyframe. AMD's AMF ignores forced
  keyframes, so chapters use the next encoder that honours them.
- **Choose how long the export runs [523].** The length of the audio file (as before), a fixed
  number of seconds, the length of the timeline, or N bars at a BPM (or at the timeline's tempo).
  Video and audio come out exactly that long: shorter audio is padded with silence, and longer
  audio is cut (a trimmed MP3 is still copied, not re-encoded). An empty timeline is refused with
  a reason instead of rendering nothing.
- **Scene and BPM go into the file [528].** The save dialog suggests "Track - Scene - 128 BPM",
  with characters Windows forbids and reserved names like CON removed. The file's comment carries
  the scene name and BPM next to the title, artist and album.
- **A cancelled export leaves nothing behind [532].** The file is written under a `.partial` name
  and moved to its real name only when ffmpeg finishes cleanly, so a cancel, an error or quitting
  the app never leaves a half-written file at the chosen path. Quitting during an export used to
  leave ffmpeg running; it is now stopped and its partial output removed. The status line shows
  frames per second and the time left.
- **The panel opens without waiting for the encoder probe [521].** GPU encoders are tested one at
  a time, and a saved "GPU" choice is no longer rewritten to "CPU" on a machine without one; the
  export runs on the CPU and the box shows it.
- **Exporting right after a cancel works [767].** The cancelled job's ffmpeg exited late and closed
  the new export's render window ("The render window could not be loaded"). Every ffmpeg and window
  handler is now bound to its own job.
- **Wrong export settings are refused, not replaced [767].** `sv_start_export` with `8k` or 144 fps
  quietly exported 1080p60. It now answers with the allowed values. The panel still falls back to
  defaults for stale saved values.
- **Timeline-follow recording set over MCP or a settings file takes effect at once [767].** Before,
  it waited until the Output card was drawn.
- **English fixes [767].** The queue heading said "Tail", and export errors, MCP export replies and
  some toasts were in Turkish.

### Studio

- **New presets start in the app language [772].** In English, Studio → "+ Shader" opened a visualizer
  named "Yeni Görselleştirici", and the discard-changes prompt showed that Turkish name. The name,
  the default "Amount" slider label, the variation names and the starter shader's comment header
  become the user's own editable text, so they are now written in the UI language at creation,
  like the import fix in [759].
  A new draft that was not edited no longer asks before it is discarded (it did in both languages
  before), and the self-test's untranslated-text scan skips user content marked with
  `data-user-text` / `data-user-attr`, so saved preset names are no longer flagged.
- **Imported presets follow the app language [759].** A `.milk`, Shadertoy or ISF file imported
  through Studio got a Turkish description even in English, and the import notes stayed Turkish.
  The description is the user's own editable text once saved, so it is now written in the UI
  language at import. The notes are translated one by one rather than as a joined sentence, the
  three missing ones were added, and the ISF note that carries an input name from the file
  translates through a pattern.

### Audio

- **Per-application audio capture on Linux [514].** Pick one or more applications as the source,
  or capture everything except one. It uses PulseAudio's per-stream monitors through `pactl` and
  `parec` (pulseaudio-utils), so no new binary ships, and it should work under pipewire-pulse too,
  although only PulseAudio was tested. Streams that start mid-capture are picked up, and a closed
  application is re-attached by name when it reopens. When the tools or the sound server are
  missing, the panel says what to install or start. Verified in WSLg: a captured 440 Hz tone read
  0.5 while another app at 0.2 stayed out, and the reverse in exclude mode.
- **Per-application audio capture on macOS 13+ [517], not yet run on a Mac.** A ScreenCaptureKit
  helper captures one application or everything except one. It needs the Screen Recording
  permission; the panel explains this and has a "Request Screen Recording Permission" button, and
  the app never asks on its own. The helper compiles on CI's macOS runner, but nothing about its
  behaviour has been observed on real hardware.
- **A live level meter for every application in the picker [516].** Choosing an application only
  works if you can see which one is making sound. Each row now has a moving bar on a dB scale next
  to its audible/silent icon. The helper reads every audio session's peak meter
  (`IAudioMeterInformation`) about 16 times a second, and only while the picker is on screen and
  the panel is neither minimised nor hidden; it costs about 0.4% of one core. Several processes of
  one app share one bar, which shows the loudest. A missing or older helper keeps the icons.
- **The app no longer lists itself as a source [516].** The capture child that records the system
  mix runs from our own executable and opened an audio session of its own, so the picker offered
  the visualizer itself, and its meter followed the whole mix. Our own processes are now left out.
- **Linux: two apps that share one program are separate rows [767].** Two `pacat` clients showed as
  one app with two processes, and capturing it took both. Streams are told apart by the stream's
  application name, so each is its own row. A plain key saved earlier still captures every stream of
  that program.
- **Linux: the app quits on SIGTERM [767].** Chromium's own handler closed the windows. With "confirm
  before closing" on, the close dialog then blocked and the process stayed alive. SIGTERM, SIGINT and
  SIGHUP now skip the dialog, stop the queue and the export, and exit within 5 seconds. A second
  signal exits at once.

### OSC

- **OSCQuery discovery follows network changes.** The mDNS announcement kept the address it started
  with, so after switching from Wi-Fi to cable or getting a new DHCP lease, discovery pointed at the
  old IP until OSC was turned off and on. The address is now re-read before every announcement and
  reply, a change is announced within 10 seconds, and the address records carry the cache-flush bit
  so listeners replace the old address instead of keeping both.

### MCP

- **`sv_get_now_playing` leaves the cover art out unless asked [755].** The cover is a data URI
  that can run to hundreds of KB, and a small model that receives it can lose the track title in it.
  The tool now returns `hasArtwork` and sends the cover only with `includeArtwork: true`.
  `sv_get_state` never carries it. Clients that showed the cover need to pass the flag.
- **Every write tool applies its input or says why not [768].**
  - Parameters can be an object or a JSON string. Invalid JSON, arrays, `null` and keys such as
    `__proto__` are errors.
  - `enabled` accepts `true`/`false` or `"true"`/`"false"`. `0` and `"yes"` are errors.
  - A call whose arguments are all unknown is refused, and the error lists the arguments the tool
    takes.
  - Replies say `changed: true/false`. A call that changes nothing is not saved or broadcast.
  - Setting tools return the stored values (`applied`).
- **GLOBAL and LAYER effect tools are named apart [768].** Every effect tool's description, in
  English and Turkish, starts with `GLOBAL:` or `LAYER:` and names the matching tool of the other
  family. `sv_set_layer_settings` refuses `postfx` and points to the layer effect tools. A stray
  `postfx` inside a layer's settings is dropped on load and reported once.
- **A compact tool list for small models [768].** "Compact tool list" on the MCP card (setting
  `mcp.toolProfile`) lists 27 core tools with one-sentence descriptions. Every tool stays callable
  by name, and the default list is unchanged.

### MilkDrop

- **Switching to a MilkDrop layer stutters less [777].**
  - Building a MilkDrop layer took one long frame: 133 ms the first time and 53–67 ms after that,
    measured on a 1920×1080, 74 Hz display. The seven built-in programs were compiled and their
    status was asked at once, and the first such question also waited for the new context to
    get ready on the GPU.
  - They now compile in the background, as preset shaders have since #573. The layer starts
    drawing once they are ready, a few frames later.
  - Device limits (anisotropy, texture units) are asked once per process instead of once per
    texture.
  - The first switch now takes 80 ms, and the next ones 27–53 ms, mostly 40.
  - Video export and thumbnails still wait for the compile, so the first frame of a video is
    unchanged. The MilkDrop export in the self-test is byte-for-byte the same size.
- **Motion vectors can be drawn mirrored, as MilkDrop 2 draws them [750].**
  - MilkDrop 2 draws each vector in its place but reads its direction from the vertically
    mirrored row of the mesh. So motion a preset asks for in the top half shows in the bottom
    half. BeatDrop fixed this upstream after #750.
  - Our engine draws what the preset asks for, and that stays the default.
  - Settings → MilkDrop → Motion Vectors → "Mirrored, as in MilkDrop" gives MilkDrop's own
    picture for presets tuned against it. It applies while MilkDrop Fidelity is on.
  - Measured at 960×720, frame 59, on four presets, as the coarse difference out of 255. The
    mirrored mode against stock MilkDrop came out at 1.66, 0.53, 0.95 and 5.47. The default
    mode against patched MilkDrop came out at 0.82, 1.73, 0.92 and 4.8. Across the two (the
    default mode against stock MilkDrop) the differences were 12.9, 31.2, 6.6 and 25.
- **A still motion-vector field draws its stubs down and to the right, as MilkDrop does [751].**
  Where nothing moves, MilkDrop draws a one-texel stub at `dx = dy = min_len`. Its 2D projection
  flips y, so on screen that stub points down; ours pointed up.
- **Motion vectors are drawn into the warp's source, before the warp, as MilkDrop does [752].**
  They were drawn on top of the finished frame. Now, as in MilkDrop, they read the previous frame's
  mesh, pass through the warp once, fade with `decay`, sit under shapes and waves, and reach blur and
  textured shapes. A preset with `decay = 0` showed vectors that MilkDrop never shows.
- **Motion vectors include MilkDrop's half-texel offset [752].** MilkDrop adds half a texel to its
  mesh coordinates for Direct3D 9's pixel centres, and the motion vectors read that half texel as
  movement. So even a still field draws short diagonal strokes that grow with `mv_l`, and presets
  that push `mv_l` into the thousands turn them into rays across the screen ("Sensual Enjoyment").
  The engine had no such offset and drew those presets almost empty.
- **Anti-aliased lines draw MilkDrop's footprint and leave MilkDrop's light in accurate mode
  [752].** The "Smooth" style used to leave 2 to 5 times MilkDrop's light, and feedback presets near
  saturation blew out (De-Orbit, Answer42, Music Box). Waves, shape outlines and motion vectors now
  draw MilkDrop's one-texel line, or its two-texel block for thick lines, with soft edges. Above
  1024 wide the line grows with the resolution, so at 4K it keeps the share of the picture it had in
  the buffer the preset was written for. "Thin" draws MilkDrop's footprint at every resolution. With
  accurate mode off, both styles keep their old calibration.
  - The "Smooth" option is renamed "Anti-aliased (scales with resolution)".
  - Measured against patched MilkDrop on 120 presets that draw motion vectors, over the presets
    without user textures or randomness: the median frame-59 difference fell from 28.1 to 5.3, with
    no preset worse at frames 2, 10, 30 or 59.
- **Blur levels 2 and 3 are no longer one and two frames behind [752].** Each blur level read the
  previous level through mipmaps that were only rebuilt after the whole chain, so it got last
  frame's image. Each level now reads the base level, as MilkDrop does ("liquid firesticks" frame 2:
  26.7 → 2.3; "Tricolors" frame 30: 71.0 → 8.8).
- **`sampler_main` wraps in preset shaders, as MilkDrop does [752].** MilkDrop sets the wrap mode
  from the sampler's name; a plain `sampler_main` wraps, and `bTexWrap` only applies to presets
  without a warp shader. The engine followed `bTexWrap` in shaders too, so content leaving the
  screen stuck to the edge. This covers 3,325 corpus presets (34%). Blur now always reads clamped,
  and textured shapes read clamped after a blur pass, both as in MilkDrop ("truth, rarity" frame 30:
  23.8 → 8.4).
- **The feedback rounds to 8 bits, as MilkDrop's does [752].** MilkDrop's buffer rounds every write to
  the nearest 1/255, so a small per-frame increment either always moves a level or never does, and a
  decay stops at a floor. Our 10-bit buffer ran these differently: "Dead CellWerx" flooded with red
  (frame 59: 20.0 → 8.7). In accurate mode the warp's output is now rounded the same way. The buffer
  stays 10-bit, so waves, shapes and lines drawn after the warp keep their soft edges.

### Packaging

- **The app no longer ships its dependencies' install tools [777].**
  - `app.asar` carried about 120 packages that only run while `npm install` downloads or builds
    native parts. Among them were `cmake-js`, `prebuild-install`, `tar` 6, `axios` and the ffmpeg
    downloader, and some had known vulnerabilities. The app never loads any of them.
  - The package now takes only what the app requires at run time: `audify` with `bindings`,
    `ffmpeg-static` and the Spout texture bridge.
  - audify's C++ sources (17.7 MB) are left out too. The licence texts of the libraries it links,
    Opus and RtAudio, stay in.
  - On Windows, `resources` went from 132 MB to 108 MB.
  - A test fails if the source starts requiring a module the package leaves out.
- **A package without ffmpeg can no longer be built [777].**
  - npm 12 silently skips dependency install scripts that `package.json` does not allow. So on a
    machine with npm 12, `npm install` left out `ffmpeg.exe`, and a package built there would
    have had no working video export.
  - `allowScripts` now allows the scripts of audify, ffmpeg-static and sharp.
  - The packaging step stops if ffmpeg, audify's native module or the Spout bridge is missing.
  - Published builds were not affected: v3.1.5 shipped with ffmpeg.
- **Electron 44 [777].** The app moves from Electron 43 to 44.9.0, Chromium 152.
  - **macOS 13 Ventura or later is now required.** Electron 44 dropped macOS 12.
  - ANGLE is linked into the Electron binary, so `libEGL.dll` and `libGLESv2.dll` no longer ship
    beside it.
  - Electron no longer publishes 32-bit builds; ours were already 64-bit only.
  - None of the other breaking changes reach our code. The `clipboard` module leaves the
    renderer, but ours never used it. The new `net.request` rule does not apply, because the
    updater uses `net.fetch`. And the login-item fields that went away were never used.
  - `node-abi` is updated so `@electron/rebuild` recognises Electron 44.
  - The Dynamic Lighting module, audify and the Spout bridge all load in Electron 44.
- **Electron 43.6.0 → 43.8.0 [777].** The 43.7 and 43.8 releases carry fixes backported from
  upstream Chromium, V8, ANGLE, PDFium, Skia, Dawn and WebRTC. 43.8.0 also fixes Linux start-up
  crashes when GTK fails to load. It is the same major version, and 43 is still supported.
- **Build tools updated [777].** The non-breaking `npm audit` fixes move electron-builder from
  26.15.3 to 26.17.0, along with axios, form-data, undici, xmldom and others in the build chain.
  This takes the audit from 21 findings to 13. The rest have no non-breaking fix:
  - `tar` 6 under `cmake-js` runs only if audify has to be compiled from source, and it no longer
    ships;
  - `sharp` 0.35 is a major version, and sharp is used only for README images;
  - DoS findings deep in electron-builder's dependencies.
- **CI runs with read-only tokens [777].** Every workflow declares `permissions: contents: read`,
  and a test fails if one does not.

## v3.1.5 — 2026-10-13

Everything since v3.1.4: 142 pull requests and about 40 direct engine commits. 1402 tests were
added, 2999 in total.

### Highlights

- **MilkDrop library, editor and MilkDrop 3 presets** — import whole libraries, thumbnails,
  favourites and tags, a preset editor, a preset generator, and show control on the bar.
- **AI control over MCP** — 96 tools for Claude Desktop, Codex, Cursor and other agents, local only.
- **OSC in and out** — a fixed address tree with OSCQuery and mDNS, and levels, hits, tempo and show
  state out to desks, Resolume and TouchDesigner.
- **Timeline and Clip Deck rebuilt** for real shows.
- **In-app updates**, with size and SHA-256 checks.
- **60 visualizer modes, 43 backgrounds, 81 templates**, including Music Video cards.

### MilkDrop — show control and library (#583)

- Preset timing from MilkDrop 2: interval spread, a lock and hard cuts on loud beats (#568).
- Ratings, rating-weighted random order and a back/forward history (#569); stars show only the
  ratings you gave (#587).
- Presets and settings on MIDI and OSC (#570); preset changes on the bar from the tempo engine (#571);
  a new track can bring the next preset (#582).
- Every screen shows the same preset, or each picks its own (#585); the lights can take MilkDrop's
  colours (#589).
- Import whole libraries from ZIP packs, folders and libraries already on the machine (#574, #607);
  every preset is listed, not only the first 400 (#635, #639).
- Thumbnails in a grid (#575, #608); favourites, tags and search by author (#576, #605).
- An in-app preset editor (#578, #628).
- A preset generator of our own, and mash-ups from the library (#579, #609, #610); five presets of
  our own ship with the app.
- MilkDrop 3: `.milk2` double presets and an Automatic / MilkDrop 2 / MilkDrop 3 format (#567, #629,
  #656).
- Sprites from `milk_img.ini` (#577, #601); user textures load in the preview, the web overlay and
  export (#586).
- Follows the system's reduce-motion setting (#581, #603); flash limiting holds per second on every
  screen (#588).
- Recovers from a lost WebGL context (#572, #593); a preset change no longer stalls the frame (#573,
  #597).

### MilkDrop — fidelity (#560, #580)

- Waveforms read the newest audio from both channels, aligned as MilkDrop aligns them; the bands
  read the aligned left channel; the default and custom waves follow MilkDrop's geometry, seeds,
  alpha chain and line passes (#664).
- Shader `vol` and `vol_att`, hue corner colours, the fixed composite, borders, blur levels, the
  fixed warp's wrap and the composite stage's `rad`/`ang` computed as MilkDrop computes them (#611,
  #612, #630–#633, #663).
- Shapes take their side count, texturing and blending from their equations; textured shapes sample
  the window MilkDrop samples; motion vectors sit and point where MilkDrop puts them.
- Preset files are read, and equations compiled and run, by MilkDrop 2's own rules; each block keeps
  its own variables (#613, #614, #619, #620, #625).
- Internal buffers in MilkDrop's orientation, settled against a reference renderer (#660).
- The layer releases its WebGL context when it closes; the panel preview's demo signal is broadband
  stereo.

### AI control — MCP (new)

- An MCP control card with five modes on `127.0.0.1`: Read, Apply, Write, Full and Everything (#693).
- 96 tools; a coverage test fails when the app gains something MCP does not know (#705).
- Validation of every write path, locked layers respected, file tools limited to their own file
  type (#722, #724, #725, #726, #730).

### OSC (new: input tree, OSCQuery, output)

- OSC output of levels, the spectrum, analysis, drum hits, the tempo clock and the show state
  (#437, #733).
- OSC input on a fixed address tree, with OSCQuery over HTTP and mDNS; UDP on IPv4 and IPv6 (#734,
  #735, #736); Linux and macOS LAN interfaces and the mDNS port handled (#737); OSCQuery start-up
  serialised (#738).
- The listeners no longer restart on every settings change, the OSCQuery tree lists every address,
  and inherited names answer 404 (#741).
- Master opacity (`/show/opacity`).

### Timeline and Clip Deck (#636, #637)

- Timeline: a DAW-style editor with undo, split, duplicate and solo (#642); multi-select, loop
  brace, marker drag, fade handles and a full-window mode (#648); tempo changes on the ruler and
  lane height (#662); media clips get a target (#659); drags keep their clip and keyboard focus stays
  in the editor (#641, #650).
- Clip Deck: a performance grid with named columns, a beat bar and progress (#643); launch modes,
  grid keyboard, drag and drop and several decks (#649); video, image and shader slots apply to a
  chosen target, and action slots run (#651, #659).

### Modes, backgrounds and templates

- One mode catalogue for every picker and cycle (#644); every background shows its own settings
  (#645).
- Ten new visualizers and ten new backgrounds (#638, #647, #652), and Stereo Trails, which launches
  each band from its place in the stereo image (#732).
- Music Video cards rebuilt — no grain, cover beside the text, from one Now Playing layer — and a
  Music Backdrop group (#728).
- Now Playing as a first-class layer kind (#688), cover fit modes and a separate cover pulse (#677,
  #680), and the mode loads in the panel preview and the exporter (#661).
- Trail modes no longer cover the background (#646).

### Auto VJ

- Backgrounds, your own Studio background presets, and a custom mix of kinds (#731).

### Media, lyrics and libraries

- A floating picture-in-picture window, animated GIF logos and an image library (#598).
- A lyrics library that follows the playing track, a video library, and shared playback clocks
  (#694).
- The dynamic theme keeps a solid visualizer colour you chose (#739, #740).

### Audio

- Both channels travel from capture to the visuals (#566).
- A capture helper that stops sending frames is restarted, with a growing back-off (#711, #714).

### Output and streaming

- A diagnostics card on the overlay with `?debug=1` (#565).
- The stream server refuses other websites; a refused client no longer freezes the app (#709).
- Media-layer video no longer freezes in full screen or Spout (#716); Spout frames keep moving
  (#691).
- The chosen display is found again after Windows renumbers it (#697).
- Covering the taskbar in transparent full screen (#672, #673, #674); the installed taskbar icon has
  no grey plate (#727).

### Updates (new)

- Checks GitHub Releases and says how to update (#653); downloads, verifies and installs on Windows
  and AppImage (#654); AppImage update information and `.zsync` (#655).

### Performance and optimisation

- Large preset libraries stay light (#606); preset ids no longer collide on large imports (#658).
- The visualizer no longer slows down as settings grow (#621, #623).
- MilkDrop equations take a third less time with unchanged results (#627); noise textures are made
  once per page (#634).
- Eight draw loops stop allocating arrays every frame (#657).
- Moving a slider no longer stalls the app (#700); OpenRGB no longer reconnects on every settings
  change (#704).
- `npm run bench`, a reproducible performance benchmark (#719).

### Reliability

- Warns when two copies of the app run at once (#564).
- Every GPU surface recovers from a lost context (#599); one layer that throws no longer drops the
  whole frame (#626); an effect on one layer no longer blacks out the layers below (#590).
- An uncaught main-process error no longer freezes the app in a modal box (#710).
- Closing the app during an export no longer leaves a broken file (#712).
- The display stays awake while a visualizer window is open (#713).
- The stabilisation series before this release (#695): #696–#717 and four rounds of outside review
  (#722–#726).

### Control panel

- A balanced panel: collapsible layers, stable card columns, aligned rows (#622, #624, #699).
- The clicked control stays in place when the panel redraws, and scroll positions are kept (#615,
  #616, #675, #698).
- Its own icon set instead of emoji (#666); Settings in one card with Updates (#683–#686).
- Lighting is off by default and its reset is separate from Dynamic Lighting (#669, #670).
- English text for every error message from the main process (#718).

### Security and privacy

- Stream clients no longer receive the access tokens; app windows stay on the app's own pages and
  links open in the system browser; export paths are checked; MilkDrop function names resolve only
  from the engine's own table (#742).
- The privacy section lists what each switch opens (#745); vulnerabilities can be reported privately
  from the Security tab.

### Documentation

- The README rewritten, with screenshots generated by the app (#715, #729), and a showreel as
  animated WebP (#743, #744).
- A copyright notice in every source file (#702); CONTRIBUTING.md and issue and pull request
  templates (#745).
