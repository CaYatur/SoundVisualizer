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
| `src/web-app/web-ui.js`, `web.css` | Audio strip (bottom left): Demo / Mic / Tab / File, plus seek bar, ±10 s and play/pause for an imported file (Alt+←/→ = ±5 s). It writes `audio.sources` through the same path as the Audio Sources card (`window.SVAudioSourcesHost`), so card, preview and output follow it, and the card's choice shows on the strip. Styled only with theme variables. |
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
mediaSession, multiDisplay, textureShare, videoExport, recordSave, timelineAudio,
lyricsLookup, fileSystem, updates, systemAudio, appAudio`. Detected from the browser:
`midi, gamepad, microphone, displayAudio, webgl2`.

Saved settings are never rewritten for the browser: like the Android "engine view",
lighting/network outputs are switched off only in the config sent to the engine.

## Known gaps

* Storage is `localStorage` (about 5 MB); large imported preset libraries may not fit.
* No timeline/export/recording/backup, lighting, OSC/MIDI-over-network, phone link,
  NDI/Spout/Syphon, system or per-app audio capture (browser limits). Tab audio needs
  Chrome/Edge "share tab audio".
* Tested in headless Chromium only. Firefox/Safari untested; WebGL2 is required.
* CaYaDev pack thumbnails come from `presets/previews`; Visual/Background thumbnails from `assets/mode-thumbs` (keys computed at build time like the desktop app, `web-mode-thumbs.js`).
* Browser-drawn MilkDrop thumbnails are not persisted; they are redrawn on the next visit. Presets that need textures are drawn without them.
