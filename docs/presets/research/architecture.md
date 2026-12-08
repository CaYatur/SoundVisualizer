# Preset format v2 — engine architecture proposal

**Status: Proposed — not started.**

This page is an architecture proposal for the runtime that would play preset format v2. Nothing described here is implemented, and no implementation has been approved. It builds on the [research notes](README.md), the [decisions](decisions.md) and the [epic](https://github.com/CaYatur/SoundVisualizer/issues/1185). The source tree it describes was read at main commit `1fefc27`.

Two rules shape every option below:

- The existing legacy (`.milk`) engine must keep working exactly as it does today (D9).
- v2 is a thin document layer on top of engines that already ship; it does not replace them.

## 1. Current architecture map

All files are in the application source tree.

- **v1 preset and pack loader** — `src/shared/presets.js`. Functions: `normalize()`, `makePack()`, `readImported()`, `fromShadertoy()`, `fromISF()`, `fromMilk()`. A preset runs on one of two engines: `engine: "shader"` (GLSL) or `engine: "variation"` (parameter overrides on an existing mode). `svpack` is a JSON document, not a zip. Storage: `src/main/presets-store.js` (`prepare`, `save`, `get`) writes JSON files into the user preset store.
- **Scene layer stack** — `src/visualizer/layers.js`. A layer has `id`, `kind` (`background | visualizer | media | sprites | logo | nowplaying | input | web`), `type` (mode name), `presetId`, `blend`, `opacity`, `transform`, `audio`, `settings`, `mask` and a per-layer `postfx` chain. Functions: `normalizeLayer`, `layerConfig`, `makeMilkdropLayer`, `isOwnMilkdrop`, `effectivePath`. `class LayerStack` draws each layer into its own canvas and lets the compositor blend them; the offline exporter uses the same layer list through `drawTo`.
- **Modulation matrix** — `src/shared/modulation.js`. `Modulator.update()` computes the source values for the frame; `Modulator.apply()` applies routes `{source, target, min, max, mode, curve, smooth, amount}`. Targets are dotted config paths (`postfx.0.params.x`, `layers.<i>.settings…`), and `apply()` copies only the touched path. The frame loop in `src/visualizer/visualizer.js` runs `update` → `apply` → `stack.draw`. The per-frame source table is also attached to the audio frame as `audio.mod`.
- **GLSL shader host** — `src/visualizer/modes/shaderhost.js`, `class ShaderHost` (WebGL2). Entry point `mainImage`, like the common shader sandbox. Audio uniforms: `sv_level`, `sv_bass`, `sv_mid`, `sv_treble`, `sv_beat`; helpers `sv_spec(x)`, `sv_waveAt(x)`, `sv_col(x)`; previous frame `sv_prev`; media `sv_media`; multi-pass buffers `sv_bufA..D`. `CustomVisualizer` (Studio presets) and `FeedbackMode` (the built-in feedback engine) use this host.
- **Legacy visualizer engine** — `src/visualizer/modes/milkdrop.js` (`class MilkdropMode`) and `src/shared/milkdrop.js` (`parseMilk`, `parseMilkMd2`, `compile`, `class Preset`). Per-frame and per-pixel equations are compiled into a **closure tree**, not into generated code, because the page's Content-Security-Policy does not allow `unsafe-eval`. `src/shared/milkdrop-audio.js` provides the legacy engine's own audio scale. The library importer `src/main/milkdrop-import.js` (`scanFolder`, `scanZip`, `runImport`) stores the raw `.milk` text unchanged.
- **Lossy `.milk` parameter importer** — `fromMilk()` in `src/shared/presets.js`. It copies static parameters (`fZoom`, `fRot`, `fWarpAmount`, `fDecay`, `nWaveMode`, …) into a `base: "feedback"` variation and does not take per-frame equations. Its only caller is the Studio import in `src/admin/studio.js`.
- **Mode catalogue** — `src/shared/mode-catalog.js`: `VISUALIZERS` and `BACKGROUNDS`, the single list of modes. Modes register as `window.SVModes.*` and `window.SVBackgrounds.*`. Engine modes: `geometry`, `milkdrop`, `feedback`, `custom`.
- **Post-effects** — `src/visualizer/postfx.js` (`EFFECTS`: bloom, chroma, glitch, grain, crt, kaleido, mirror, grade, vignette, trails, zoomblur, …) plus `postfx-extra.js` and `postfx-chop.js`. A chain entry is `{id, type, enabled, params, audio, audioBand}` and can live on a layer (`layer.postfx`) or on the scene (`cfg.postfx`).
- **Scene templates** — `src/shared/templates.js`. A template is a `{patch}` that sets `layers`, `postfx` and `modulation.routes`; `apply(cfg, tpl, env)` opens it as a layer stack. A v2 compiler produces the same kind of patch.
- **Audio features** — `src/visualizer/audio.js` computes smoothed `bass` (20–160 Hz), `mid` (160–2000 Hz), `treble` (2000–9000 Hz) and an RMS `level`. `src/shared/onset.js` is a flux-based onset detector, exposed by `Modulator.update()` as `onset` (a decaying envelope) and `onsetTrig`. Drum detection in `src/main/drum-hits.js` produces kick, snare and hat hits (kick on 30–130 Hz), exposed as `kickTrig` and `anKick`.
- **MCP preset tools** — `src/shared/mcp.js`: `sv_list_presets`, `sv_load_preset`, `sv_save_preset` (`kind: visualizer | background | milkdrop`, `engine: shader | variation`), `sv_set_milkdrop_source`, `sv_add_layer`, `sv_set_layer_settings`, `sv_add_modulation_route`, `sv_add_layer_effect`.
- **Support** — `src/shared/low-power.js` and `src/shared/adaptive-scale.js` lower frame rate and render scale on weak machines; `src/main/zip-reader.js` and `zip-writer.js` can read and write the proposed `.svp` zip; `src/visualizer/engine-worker.js` can boot the engine in a Worker.

### Findings

1. **There are three beat definitions.** (a) `sv_beat` in the shader host is computed inside `render()` from bass against a running average. (b) `onset` / `onsetTrig` come from the shared flux onset detector used by the modulation matrix. (c) `kickTrig` / `anKick` come from the drum detector on the 30–130 Hz band. A v2 token named `beat` is ambiguous until one of these is chosen.
2. **`readImported()` ignores `version`.** A document with `format: "svpreset"` and `version: 2` is currently accepted as a v1 preset: it is passed through `normalize()`, which fills in `engine: "shader"` and an empty `shader`. A v2 file would therefore load silently as an empty shader preset. A version-based dispatch is required before any v2 file is saved.

## 2. Architecture options for the v2 engine

| | A) Compile v2 to existing scene layers | B) New standalone v2 renderer | C) Hybrid (A, plus a small set of new blocks) |
|---|---|---|---|
| Idea | A v2 document is compiled into the layer stack, post-effect chains and modulation routes the app already renders. | Write a new renderer that interprets v2 blocks directly. | Start with A. Blocks that need new drawing are added later behind an adapter interface. |
| MilkDrop | Untouched. `.milk` stays a `type: "milkdrop"` layer on the existing engine. | Would have to wrap or re-implement the legacy engine as a layer; high risk. | Untouched. |
| Weak PCs and Android | Reuses `low-power.js`, `adaptive-scale.js`, render scale, Worker boot and fallbacks. | All of those protections must be rebuilt. | Same as A. |
| Standalone player | Hard. The compiled output depends on the full app (modes, post-effects, legacy engine). Only the document, validator and compiler are portable. | Easiest: a small WebGL2 core. | Medium: core blocks can be portable; legacy blocks stay app-only. |
| Effort | Low (about 3–4 weeks). | Very high (about 3–4 months), with a large regression risk. | Medium (about 5–6 weeks). |
| Pros | Fast, safe, reuses the golden and parity test net. | One clean, consistent model. | Safety of A, with the player door open. |
| Cons | Some blocks may not map 1:1 (for example a tunnel mesh). | A second render and GLSL stack, against D1; double maintenance. | Needs design discipline on the adapter interface. |

## 3. Recommendation: A now, C later

Build option A first. The first runtime slice compiles v2 documents into existing layers, post-effects and modulation routes. Write the block layer behind an adapter interface, so that option C (and, later, a standalone player) can be added without changing the document format.

### Module layout

The repository style is plain JavaScript: `'use strict'`, an IIFE that exports through `window.SV…` and `module.exports`, and tests under `tests/*.test.js` using `node:test`. No TypeScript.

```
src/shared/preset-v2/
  schema.js      block definitions (single source): fields, ranges, defaults, target mapping
  validate.js    JSON Schema checks plus semantic checks (range sampling, destination ids)
  expr.js        safe expression interpreter (tokenize → parse → closure tree)
  blocks.js      block adapters: document block → existing layer / postfx / config patch
  compile.js     document → { layers, postfx, modulation.routes, exprs[] }
  upgrade.js     v1 svpreset / svpack → v2 (D8)
  index.js       load(): dispatch by type and version (v1 / v2 / .milk)
src/shared/presets.js        only change: version === 2 branch in readImported()
src/visualizer/visualizer.js one call in the frame loop: v2.evalFrame(base, audio.mod)
src/main/svp-package.js      .svp zip read/write (on top of zip-reader / zip-writer)
tests/preset-v2-*.test.js
docs/presets/schema/svpreset-v2.schema.json   generated from schema.js
```

### Data flow

1. **Load.** `index.load()` looks at the file: a `.milk` file goes to the legacy layer; `version: 1` goes through `upgrade()`; `version: 2` goes through `validate()`.
2. **Compile.** `compile()` turns blocks into `layers[]`, `postfx[]` and `modulation.routes[]`. Each layer keeps its stable `id`. A `mod[].dst` that names a layer id is resolved at compile time to the index path the existing `Modulator` uses, which satisfies D5 in the document while reusing the runtime.
3. **Split fields.** Literal numbers are written straight into `settings`. Fields that hold an expression are collected as `exprs[] = {layerId, path, fn, min, max}`.
4. **Per frame.** `evalFrame()` evaluates the expressions with sources from `audio.mod`, clamps to `[min, max]`, and writes into a copy of the config. Then the existing `Modulator.apply()` runs, and finally `low-power` lowering. This is the order proposed in D12.
5. **Draw.** The existing `LayerStack` draws the frame.

### Expression interpreter (safe, no eval)

- Input is limited to the schema grammar: the characters `[a-z0-9_+*/(). -]`, at most 60 characters.
- Tokens, variables (`bass`, `mid`, `treble`, `beat`, `kick`, `energy`, `time`) and functions (`sin`, `cos`, `abs`, `min`, `max`, `smooth`) are allowlisted. A recursive-descent parser builds a small tree.
- At load time the tree is turned into a **closure tree**, the same approach the legacy equation engine already uses in `src/shared/milkdrop.js`. There is no `new Function` and no `eval`, and name tables are created with `Object.create(null)` so inherited properties such as `constructor` cannot leak in.
- Branching happens once at compile time, not on every evaluation, as in the legacy engine.
- Load-time range analysis reuses the sampling idea in `docs/presets/research/bench/validate.py`. Golden vectors should confirm that the Python bench validator and the JavaScript runtime return the same results.

### First 12 blocks → existing code

| v2 block | Existing code it wraps |
|---|---|
| `feedback` | Mode `feedback` (`FeedbackMode` in `shaderhost.js`, `cfg.feedback`: zoom, rotate, decay, warp, …) |
| `gradient` | Background `gradient` (`cfg.background.gradient`: colors, speed, swirl). An angle field has no direct match and needs a mapping decision. |
| `particles` | Mode `particles` (`src/visualizer/modes/particles.js`) |
| `mesh3d` | Mode `geometry` (`cfg.geometry`: formula, render, spin, deform; cube, sphere, torus, crystal via `formulas.js` and `solids.js`). The shape `tunnel` is not a geometry formula, so it maps to mode `tunnel` (`src/visualizer/modes/tunnel.js`). |
| `camera` | `cfg.geometry` tilt, spin, zoom and `cameraAudio` (orbit and shake may need an extra field) |
| `text` | `makeTextLayer` (`src/visualizer/layers.js`) |
| `bloom` | Post-effect `bloom` (threshold, intensity, radius) |
| `colorgrade` | Post-effect `grade` |
| `kaleido` | Post-effect `kaleido` |
| `waveform` | Modes `wave` / radial wave / bars (`cfg.visualizer`) |
| `glitch` | Post-effect `glitch`, plus a `kickTrig` or `onsetTrig` route for `on: beat / kick` |
| `vignette` | Post-effect `vignette` |

The GLSL escape hatch (D1) is a layer with `type: "custom"` and a `presetId`, which is the existing Studio shader host.

### v1 upgrade path (D8)

- `engine: "shader"` → a `custom` layer with the same shader and controls.
- `engine: "variation"` → a layer of the `base` mode, with `overrides` placed in the layer's `settings`.
- `id`, `author`, `tags` and `controls` are kept.
- `svpack` → each preset in the pack is upgraded on its own.
- `readImported()` checks `version` first, so a v2 document is no longer treated as a v1 shader preset.

## 4. Open items — proposed answers

**All answers in this section are proposals only. They are not accepted until the schema is frozen.**

| Open item | Proposal | Reason from the code |
|---|---|---|
| `kick` vs `beat` vs the host beat pulse; `energy` | `kick` → `audio.mod.kickTrig`, with the smoothed `anKick`; fall back to `onset` when deep analysis is off. `beat` → `audio.mod.onset` (the flux envelope). `energy` → `audio.level`. `bass/mid/treble` → `audio.bass/mid/treble`. | These sources already exist in `modulation.js` and `audio.js`, and `audio.mod` is shared by the live window, preview and exporter. The shader host's own `sv_beat` is a third definition and should be aligned to `beat` for v2 shader layers. |
| `smooth` | `smooth(x, tau)`: one-pole, frame-rate independent, default tau ≈ 0.12 s. | Same formula as `alphaFor(dt, tau)` in `modulation.js`; `audio.js` smooths its bands on a similar time scale. |
| Division by zero | Return 0. | The legacy equation engine already handles degenerate arithmetic safely; a field default would silently change the picture. |
| Clamp-and-warn vs reject on load | Keep D4: clamp at runtime, warn at load. | `Modulator.apply()` already clamps; the same policy keeps one rule. |
| First block count | 12, as in the table above. | Every block maps to existing code, with `tunnel` through mode `tunnel`. |
| Package field names and app-version range | `preset.json` with `format`, `version: 2`, `minApp`, inside the `.svp` zip. Do not freeze until reviewed against the pack-format issue (D10). | `zip-reader.js` and `zip-writer.js` exist; pack work belongs to the existing pack-format issue. |
| Standalone MIT player in the first slice | No. Write `schema`, `validate`, `expr` and `compile` without DOM dependencies so a player can be added later. | Keeps the first slice small; the player is a format goal in the epic. |
| Visual (rendered) score | Use the golden export (`scripts/golden.js`) to render saved presets and derive a visual score. | It already renders real frames and compares hashes. |
| YAML in the first loader | Later. | A single `load()` entry point makes adding a YAML front end easy later. |

## 5. Phased implementation plan

Each step is one pull request. None of these is started.

1. **PR-1 — Schema, expressions, validator** (`schema.js`, `expr.js`, `validate.js`).
   - Tests: golden vectors shared with `bench/validate.py`; division by zero; `constructor` / `__proto__` leaks; 60-character limit; the bench examples and saved model outputs.
2. **PR-2 — Compiler, 12 blocks, per-frame evaluation** (`blocks.js`, `compile.js`, one call in `visualizer.js`).
   - Tests: snapshot of "document → expected layers / postfx / routes" per block; `dst` id → index resolution; order expression → matrix → clamp; a cost test showing zero extra work when `exprs` is empty.
3. **PR-3 — Loading, v1 upgrade, MCP** (`upgrade.js`, `index.js`, version branch in `presets.js`, `sv_save_preset` accepts v2).
   - Tests: existing v1 files and built-in presets give the same frames after upgrade (golden / parity); a v2 document is not turned into an empty v1 shader; MCP range and robustness tests.
4. **PR-4 — `.svp` package, `.milk` routing, documentation** (`svp-package.js`, the `.milk` branch in `index.load`).
   - Tests: zip round trip, broken zip, size limit, `.milk` → `type: "milkdrop"` layer.

### Risks

- If dataset generation starts before the open items and D5 are frozen, the generated data can become invalid.
- The `sv_beat` vs `onset` difference can cause visible differences between v2 shader layers and other layers; any accepted difference must be a written decision in the golden output.
- Some blocks (`mesh3d` tunnel, `camera` orbit/shake, `gradient` angle) do not map one-to-one and may need small additions.
- Package fields can conflict with the pack-format issue if they are not reviewed together.

## 6. MilkDrop safety

The `.milk` path stays on the existing engine. Evidence from the code:

- MilkDrop is already a separate layer type. `makeMilkdropLayer()` in `src/visualizer/layers.js` creates `{kind: "visualizer", type: "milkdrop"}`, drawn by `window.SVModes.milkdrop` (`src/visualizer/modes/milkdrop.js`). Its source lives in `cfg.milkdrop.source` or the layer's `settings.milkdrop`. A v2 compiler does not touch those fields.
- The library importer (`src/main/milkdrop-import.js`, `runImport`) stores raw `.milk` text as it is; it does not go through `fromMilk()`.
- The lossy `fromMilk()` path is used only by the Studio import in `src/admin/studio.js`. A v2 loader must never route a `.milk` file there (D9); `index.load()` uses `makeMilkdropLayer()` for `.milk`.
- The proposal adds new files under `src/shared/preset-v2/`. The only existing code it changes is the version check in `readImported()` and one `evalFrame()` call in `visualizer.js`.

### Guard tests

1. **Static guard.** The content of `src/shared/milkdrop.js`, `src/visualizer/modes/milkdrop.js` and `src/shared/milkdrop-audio.js` does not change in the v2 PRs, unless a change is approved and explained.
2. **Routing guard.** Loading a `.milk` file through `index.load()` produces a `type: "milkdrop"` layer and never calls `fromMilk()` (checked with a spy).
3. **Parity guard.** `scripts/engine-parity.js --only=milkdrop` and `scripts/golden.js --repeat --software` give the same hashes before and after each v2 PR. The existing `tests/milkdrop-*.test.js` and `tests/presets-milkdrop.test.js` keep passing.
4. **Mixed scene.** A v2 layer and a MilkDrop layer in one scene: the MilkDrop frames do not change when the v2 layer is added or removed, and the independent/shared preset logic (`isOwnMilkdrop`) is preserved.
5. **Version dispatch.** `readImported({format: "svpreset", version: 2})` no longer falls through to v1 `normalize()`.
