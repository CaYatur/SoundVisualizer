# SoundVisualizer — Web (browser) host

> Türkçe özet: Masaüstü panel ve motor tarayıcıda **olduğu gibi** çalışır. Electron'un
> `window.api` yüzeyini `src/web-app/web-host.js` sağlar (Android'deki `android-host.js` gibi
> ayrı bir katman). Tarayıcının yapamadığı özellikler işletim sistemi adına bakılarak değil,
> **yetenek kuralıyla** (`src/shared/capabilities.js`) arayüzden otomatik gizlenir.
> Masaüstünde `SV_CAPS` tanımlı olmadığı için hiçbir şey gizlenmez; davranış değişmez.

## Try it

```bash
npm run web:serve            # builds dist/web and serves http://localhost:8790
node scripts/build-web.js --serve --port=8833
npm run web:build            # only build dist/web (static files, host anywhere)
```

Open `http://localhost:8790/`. It must be served over `http://localhost` or HTTPS —
`file://` does not work (microphone, BroadcastChannel and module loading need an origin).
`dist/web` is plain static files; any static server works (`npx serve dist/web`,
`python -m http.server -d dist/web`). The build writes a `_headers` file with the CSP for
hosts that read it (Cloudflare Pages / Netlify).

"Çıkışı aç" opens the visualizer in a second browser window (popup) that receives the
config and audio from the panel over `BroadcastChannel`; put it on a projector and go
full screen with F11.

## Layers

| File | Role |
| --- | --- |
| `src/web-app/web-host.js` | `window.api` for the panel and visualizer pages. Every key of `preload-admin.js` / `preload-visualizer.js` is defined (test: `tests/web-host.test.js`). Working: settings + presets (localStorage), audio, output window, MilkDrop import, JSON import/export. Everything else answers "unavailable" without throwing. |
| `src/web-app/web-audio.js` | Browser audio: demo signal, microphone, tab/screen audio (`getDisplayMedia`), local audio file. Produces the same frame shape as the desktop capture (`src/shared/audio-spectrum.js`). |
| `src/web-app/web-ui.js`, `web.css` | Audio popover, opened from the top-bar audio chip (`#audioChip`): Demo / Mic / Tab / File, plus seek bar, ±10 s and play/pause for an imported file (Alt+←/→ = ±5 s) and an "Audio settings" link to the desktop behaviour of the chip. It writes `audio.sources` through the same path as the Audio Sources card (`window.SVAudioSourcesHost`), so card, preview and output follow it, and the card's choice shows in the popover. Styled only with theme variables; every label in Turkish and English. |
| `src/web-app/web-timeline.js` | Timeline audio clips: picked files are kept in IndexedDB (`sv-web-media`), peaks come from `OfflineAudioContext` (100 Hz envelope, same shape as the desktop ffmpeg peaks), and clip URLs are re-created on load so a saved timeline survives a reload. |
| `src/web-app/web-media-info.js` | Tags of an imported file read in the browser (desktop uses ffmpeg): ID3v2 (title, artist, album, APIC cover, USLT/SYLT/TXXX lyrics), FLAC and Ogg Vorbis/Opus comments with PICTURE / METADATA_BLOCK_PICTURE, MP4 `ilst`. Feeds Now Playing (title, artist, album, cover, position) and the lyrics library. Also the lyrics library (localStorage), lyrics cache and provider lookup. |
| `src/web-app/web-md-thumbs.js`, `web-thumbs-bridge.js` | MilkDrop thumbnails without a shipped preview (legacy built-ins, imported presets) are drawn in the browser by the desktop thumbnail page (`src/thumbs`) in a hidden iframe, same recipe; kept in memory for the session. |
| `src/shared/capabilities.js` | The capability rule. |
| `scripts/build-web.js` | Copies the pages, rewrites the CSP, injects the host scripts. Nothing in `src/` changes at build time. |

## The capability rule

The host declares what it can do in `window.SV_CAPS`. A feature is hidden only when a
capability it needs is **explicitly `false`**:

* settings cards: `NEEDS` table (card id → capabilities), applied in `sectionSchema()`;
  a tab/setup category whose cards are all hidden disappears too;
* single controls: `CONTROL_NEEDS` (setting path or `action:<name>`);
* any DOM element: `data-needs="cap1 cap2"`.

No `SV_CAPS` (desktop, Android) → nothing hidden. New desktop-only feature? Add its card id to
`NEEDS` with the capability it needs; the web build hides it automatically.

Capabilities the web host turns off: `desktopApp, network, localServer, dynamicLighting,
mediaSession, multiDisplay, textureShare, videoExport, recordSave, fileSystem, updates,
systemAudio, appAudio`. Turned on: `timelineAudio`, `lyricsLookup`, `nowPlayingFeed`.
Detected from the browser: `midi, gamepad, microphone, displayAudio, webgl2`.

`nowPlayingFeed` (set only by `web-host.js`) tells the panel and the text/now-playing
renderers that Now Playing has a source (the imported file's tags) even though the platform
is not Windows. Without `SV_CAPS` (desktop, Android) the old Windows/Android rule is used
unchanged.

## Now Playing, cover and lyrics

* The file picked in the audio popover, or the timeline clip under the playhead (it wins, as
  on desktop), publishes Now Playing: title (falls back to the file name, as on desktop),
  artist, album, cover (shrunk to 512 px JPEG), position, duration, playing. Missing tags
  stay empty.
* Lyrics, in the desktop order: lyrics embedded in the file → local cache → providers the
  user enabled. The provider list is empty and lookup is off by default, so the page makes
  no network request by itself. The page CSP allows only `https://lrclib.net`; a custom
  provider on another origin is blocked by the browser. Sidecar `.lrc` files next to the
  song cannot be read by a browser: add them to the Lyrics library instead (stored in
  localStorage).
* The OS "now playing" session cannot be read by a browser.

## Fixes worth knowing

* `recoveryStatus` returns `null`: a generic "unavailable" object is truthy and made the
  panel show "previous session closed unexpectedly" on every load.
* `allSections` is `false`: on desktop it is a self-test boolean, not a function. A truthy
  stub made the panel skip section tabs (Studio/Output cards stacked) and keep every setup
  group expanded.
* The preview FPS readout: the web audio meter has no `fps` field, so `paintLiveHud` now
  leaves the readout alone when the field is absent (desktop messages always carry it).

Saved settings are never rewritten for the browser: like the Android "engine view",
lighting/network outputs are switched off only in the config sent to the engine.

## Details added after the first review round

* First launch: the audio popover opens once (with a short hint) so the audio button is
  discoverable; a `sv-web:audio-intro` flag is stored and later visits do not force it open.
  The audio button reopens it.
* The seek bar follows playback continuously (animation frame loop plus a 250 ms fallback
  timer). Files whose duration the browser reports as `Infinity` (streamed webm/ogg/opus,
  mp3 without a header) are decoded once to learn the length. A stuck drag state is released
  on right-click, drag end, focus loss or a pointer move with no button down.
* `SV_PLATFORM.isWindows` is `null` (unknown), not `false`, on the web: the logo renderer
  treats `false` as "cannot read cover art" and never tries the song artwork. Every panel
  check tests it for truthiness, so no Windows-only path opens. The logo layer's song
  artwork, the Now Playing layer and the lyrics layer now share the same cover and tags
  (manual file and timeline clip). Desktop and Android set the real values and are unchanged.
* New "Şarkı Sözü" layers start with "Çalan Parçayı İzle" on, as on Windows. Once per
  browser, saved lyrics layers that have no lyric file loaded and follow off are switched on
  (the old web build forced it off); a layer with a loaded file is left alone.

## Known gaps

* Storage is `localStorage` (about 5 MB); large imported preset libraries may not fit.
* No video export/recording/backup, lighting, OSC/MIDI-over-network, phone link,
  NDI/Spout/Syphon, system or per-app audio capture (browser limits). Tab audio needs
  Chrome/Edge "share tab audio".
* Timeline: audio clips work; video clips' film strip, video export, and media on disk
  (paths, proxies, collect) do not. Timeline media lives in IndexedDB, limited by the
  browser's storage quota.
* The cover comes only from the tags of a file you open or a timeline clip: there is no
  operating-system "now playing" to read in a browser. Files without a cover leave it empty.
* Tested in headless Chromium only. Firefox/Safari untested; WebGL2 is required.
* CaYaDev pack thumbnails come from `presets/previews`; Visual/Background thumbnails from `assets/mode-thumbs` (keys computed at build time like the desktop app, `web-mode-thumbs.js`).
* Browser-drawn MilkDrop thumbnails are not persisted; they are redrawn on the next visit. Presets that need textures are drawn without them.
