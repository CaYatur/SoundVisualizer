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

## Publishing

`npm run web:build` writes a production build to `dist/web`. All paths are relative, so the same
files work at a domain root or under a path. The published address is
`https://app.cayadev.com/soundvisualizer/` (option B below on the `app.cayadev.com` server). The server only sends files; audio, rendering and storage run in the
visitor's browser.

What the build does for hosting:

| Step | Effect |
| --- | --- |
| Bundles | Consecutive `<script>` tags with no HTML between them become one `bundle.<hash>.js`. Scripts in `<head>` and at the end of `<body>` stay in separate bundles, so execution order and DOM timing are unchanged. The panel goes from 200+ requests to 2. |
| Version suffix | Other local scripts and stylesheets get `?v=<build hash>`, so a new release never mixes with an old cache. |
| Precompression | Every text file over 1 KB gets `.br` and `.gz` copies. |
| Headers | `_headers` (Cloudflare Pages / Netlify) carries the CSP and the cache table below. Every page also has the CSP as a `<meta>` tag, so a host that ignores `_headers` still enforces it. |
| Indexing | The root `index.html` is the app itself (the control panel) and can be indexed: `index, follow`, a canonical link to `https://app.cayadev.com/soundvisualizer/` and a meta description. The pages under `app/` (`admin`, `visualizer`, `thumbs/index.html`, `thumbs/store-preview.html`) carry `noindex`. |

Measured in headless Edge, first visit of the panel served under `/web/`:

| | Requests | Transferred |
| --- | --- | --- |
| Before (one file per script, no compression) | 233 | 7.4 MB |
| After (bundles, Brotli) | 32 | 2.1 MB |

Repeat visits only revalidate the HTML; bundles are cached for a year.

Cache table (`cacheControlFor` in `scripts/build-web.js`):

| Files | Cache-Control |
| --- | --- |
| `bundle.<hash>.js` | `public, max-age=31536000, immutable` |
| `*.html`, directory index | `no-cache` (revalidated, 304 when unchanged) |
| other `*.js`, `*.css` (have `?v=`) | `public, max-age=86400, stale-while-revalidate=604800` |
| images, thumbnails | `public, max-age=604800` |

Try the production behaviour locally (precompressed files, cache headers, sub-path):

```bash
node scripts/build-web.js --serve --prefix=/web/   # http://localhost:8790/web/
```

Build flags: `--no-bundle` (one file per script, for debugging), `--no-compress` (skip `.br`/`.gz`),
`--out=DIR`.

### Published address: app.cayadev.com/soundvisualizer/

`app.cayadev.com` is a reverse proxy managed from the site's admin panel: each service is a process on
its own port, opened at `app.cayadev.com/<slug>`. `scripts/web-server.js` is that process for the web
build (no dependencies; it uses `web-express-mount.js` next to it).

Recommended: let the panel clone, build and update it (CaYaDevWeb `docs/service-auto-update.md`).
The build goes into versioned folders (`build-web.js --release-dir`) and the server follows the
`current` pointer, so a new version goes live without a restart and visitors never see a half-copied
build.

| Field | Value |
| --- | --- |
| Name / slug | SoundVisualizer / `soundvisualizer` (HTTP, slug access) |
| Target | Host + Port, HTTP, `127.0.0.1`, `3091` (any free port) |
| Startup command | `node scripts/web-server.js --dir=../sv-web-releases --port=3091` |
| Working directory | an empty folder, e.g. `...\Hizmetler\SoundVisualizer` |
| Auto update: repository | `https://github.com/CaYatur/SoundVisualizer.git`, branch `main` |
| Auto update: build command | `node scripts/build-web.js --release-dir=../sv-web-releases` |
| Auto update: restart | off |

First setup: save with the startup command disabled, press the update button once (clone + build),
then enable and start the service.

Without the panel updater, copy `web-server.js`, `web-express-mount.js` and `dist/web` (as `sv-web/`)
into one folder and run `node web-server.js --port=3091` there; to update, replace `sv-web/`.

What the server does behind the proxy:

- Sends `X-CaYaDev-Proxy-Aware: 1`, so the proxy streams responses untouched: no HTML/JS rewriting, no
  injected script, Brotli and `ETag` kept. Without it the proxy would buffer and rewrite the 6 MB
  bundles.
- Works whether the proxy forwards `/soundvisualizer/...` or strips the slug (it does); redirects use
  the proxy's `X-Forwarded-Prefix`.
- Verified with the real proxy module (`proxy/app-proxy.js` of the site) in front of it: the bundle
  arrives Brotli-encoded and byte-identical, `/soundvisualizer` and `/soundvisualizer/app` redirect to
  their trailing-slash addresses, the app's CSP reaches the browser unchanged, and the page loads with
  32 requests / 2.1 MB and no console errors.

Release folders: `build-web.js --release-dir=DIR` builds into `DIR/.building-*`, renames it to
`DIR/<version>` and then rewrites `DIR/current`; the version that was live before and one older stay for
rollback (`--keep=N`). `web-server.js --dir=DIR` re-reads `current` at most every 2 s and keeps serving
the last good version if the pointer is missing or invalid. HTML is `no-cache` and bundle names carry a
hash, so visitors get the new version on their next load.

For an existing Express site instead of the panel, use the option B module below with
`prefix: '/soundvisualizer'`. The product page links to this address (`webApp.url` in the product page
strings) and the app links back to the product page.

Things to know about sharing `app.cayadev.com` with other apps:

- Same origin: `localStorage`, IndexedDB and the storage quota (about 5 MB of `localStorage`)
  are shared with every other app on `app.cayadev.com`. Every key this build writes starts with
  `sv-` or `sv-web:`, so nothing collides, but a large preset library in one app leaves less room
  for the others.
- Session cookies of other apps on that host should be `HttpOnly` and `SameSite`, as noted below.
- Check after deploying: `https://app.cayadev.com/soundvisualizer` redirects to the trailing-slash
  address, `bundle.*.js` answers with `Content-Encoding: br` and the one-year cache header, and
  `index.html` answers with `no-cache`.

### Option A: subdomain on Cloudflare Pages

- Build with `node scripts/build-web.js --no-compress` (Cloudflare compresses itself; the copies only
  add files) and upload `dist/web` as a Pages project, or connect the repository with that build
  command and output directory.
- Add the custom domain (for example `web.cayadev.com`). `_headers` is applied as is.
- No load on the home server, and the app runs on its own origin: it cannot read the main site's
  cookies, `localStorage` or session, and the main site cannot read the app's.

### Option B: on the cayadev.com server (Express)

Serve `dist/web` as static files behind the same Cloudflare proxy. With the cache headers below,
Cloudflare keeps the bundles and images at the edge, so the home server sends each file roughly once
per edge location per release instead of once per visitor. Without them (Express sends
`max-age=0` by default) every visit reaches the home server.

`scripts/web-express-mount.js` does this and has no dependencies: copy it next to the site's
`app.js`. Its CSP and cache table are the build's (`tests/web-host.test.js` keeps them equal).

```js
// app.js of the site: before the compression middleware and the site's own routes
const mountSoundVisualizer = require('./sv-web/web-express-mount');
mountSoundVisualizer(app, { dir: '/srv/sv-web', prefix: '/soundvisualizer' });
```

What it does: `/soundvisualizer` redirects to `/soundvisualizer/` (the app uses relative paths);
`.br` / `.gz` copies are sent when the browser accepts them; `ETag` answers repeat visits with
304; the CSP, `nosniff` and the cache table go on every file; paths outside `dir`, dotfiles and
`_headers` are refused; missing files fall through to the site's own 404.

Notes for option B:

- If the site already uses the `compression` middleware, mount this route before it, or the
  precompressed files are compressed a second time.
- The same goes for a site-wide `helmet` or CSP middleware: a second `Content-Security-Policy`
  header is enforced together with this one, and the site's policy can block the app's workers,
  `blob:` media or the lyrics provider. Mount this module before it.
- Under a path on the main domain the app shares the site's origin: it can read non-`HttpOnly`
  cookies and `localStorage`, and same-origin requests carry the visitor's session. Keep session
  cookies `HttpOnly` and `SameSite`. A subdomain on the same server (an Express virtual host for
  `web.cayadev.com`) avoids this and needs no other change.

### Size guide

A new visitor downloads about 2 MB (panel and engine) plus thumbnails as they scroll; opening the
separate output window adds the visualizer bundle (about 0.8 MB Brotli). 1,000 new visitors are
roughly 2-3 GB before Cloudflare caching; returning visitors cost a few HTML revalidations.

## Layers

| File | Role |
| --- | --- |
| `src/web-app/web-host.js` | `window.api` for the panel and visualizer pages. Every key of `preload-admin.js` / `preload-visualizer.js` is defined (test: `tests/web-host.test.js`). Working: settings + presets (localStorage), audio, output window, MilkDrop import, JSON import/export. Everything else answers "unavailable" without throwing. |
| `src/web-app/web-audio.js` | Browser audio: demo signal, microphone, tab/screen audio (`getDisplayMedia`), local audio file. Produces the same frame shape as the desktop capture (`src/shared/audio-spectrum.js`). |
| `src/web-app/web-ui.js`, `web.css` | Audio popover, opened from the top-bar audio chip (`#audioChip`): Demo / Mic / Tab / File, plus seek bar, ±10 s and play/pause for an imported file (Alt+←/→ = ±5 s) and an "Audio settings" link to the desktop behaviour of the chip. It writes `audio.sources` through the same path as the Audio Sources card (`window.SVAudioSourcesHost`), so card, preview and output follow it, and the card's choice shows in the popover. Styled only with theme variables; every label in Turkish and English. |
| `src/web-app/web-timeline.js` | Timeline audio clips: picked files are kept in IndexedDB (`sv-web-media`), peaks come from `OfflineAudioContext` (100 Hz envelope, same shape as the desktop ffmpeg peaks), and clip URLs are re-created on load so a saved timeline survives a reload. |
| `src/web-app/web-media-info.js` | Tags of an imported file read in the browser (desktop uses ffmpeg): ID3v2 (title, artist, album, APIC cover, USLT/SYLT/TXXX lyrics), FLAC and Ogg Vorbis/Opus comments with PICTURE / METADATA_BLOCK_PICTURE, MP4 `ilst`. Feeds Now Playing (title, artist, album, cover, position) and the lyrics library. Also the lyrics library (localStorage), lyrics cache and provider lookup. |
| `src/web-app/web-md-thumbs.js`, `web-thumbs-bridge.js` | MilkDrop thumbnails without a shipped preview (legacy built-ins, imported presets) are drawn in the browser by the desktop thumbnail page (`src/thumbs`) in a hidden iframe, same recipe; kept in memory for the session. |
| `src/web-app/store-preview.js` | Preset store preview page, built as `app/thumbs/store-preview.html` for cayadev.com's preset store (users upload code only). Its script list is generated from `src/thumbs/modes.html`, so it runs the app's own engine and follows every engine change on the next web build. MilkDrop renders through `SVModes.milkdrop` (with the preset's own textures as blob URLs), Studio presets through `SVStudio.applyPresetToCfg` and `LayerStack.composeTo`. Jobs arrive by `postMessage` from `https://cayadev.com` (and localhost for development); it answers with a WebP thumbnail (fullest frame after the first second), a short WebM (`MediaRecorder`) and frame times. Test: `tests/store-preview.test.js`. |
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
* Link previews: the root page (`index.html`, the app itself) and `app/admin/index.html` carry Open Graph / X card tags (`summary_large_image`). The preview image is `assets/og-cover.png` (1200x630), copied from `assets/og-cover.png` in the repository and served at `https://app.cayadev.com/soundvisualizer/assets/og-cover.png`.
* Browser-drawn MilkDrop thumbnails are not persisted; they are redrawn on the next visit. Presets that need textures are drawn without them.
