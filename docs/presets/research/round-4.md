# Round 4 — qwen3.5:4b baseline on the expanded bench

Baseline for a planned fine-tune. No cloud model was used. The goal is to measure how often a small local model needs repair, and how much the new auto-fix mode (`bench/autofix.py`) repairs, **before** any training.

## Setup

- Model: `qwen3.5:4b`, reasoning **off**, single pass per prompt, 24 prompts (`bench/prompts-v2.json`; P1 and P2 are the original two, P3–P24 are new).
- Same draft schema, system instruction and two few-shot examples as rounds 1–3. The schema was passed as the response format. Temperature 0.3, 2500-token completion cap, 300 s timeout, `num_ctx` 8192 per request. Model warmed up first; load time is excluded.
- Hardware: Ryzen 9 8940HX, 28.7 GB RAM, RTX 5070 Laptop GPU with 8 GB VRAM. The 3.3 GB model ran 100% on the GPU.
- 8 December 2026 (Europe/Istanbul).
- "Valid" means JSON parses, passes JSON Schema, and has no semantic **errors** (literal or route range, bad destination, unknown expression name). "Clean" is valid with no range warnings either (`validate.py --strict`).

## Prompt set

The 24 prompts cover dark techno, ambient, synthwave, kaleidoscopes, 3D terrain, 3D solids, glitch, fireworks, minimal waveforms, lo-fi, drum and bass, ice, lava, laser, orchestral, cyberpunk and meditative styles; slow and fast camera moves; single-band (bass only, treble only) and full-band reactions; 2D-only and 3D prompts; and one prompt with text on screen.

## Summary

| Metric | Before auto-fix | After auto-fix |
|---|---:|---:|
| Valid (no errors) | 16 / 24 (invalid 33%) | 21 / 24 (invalid 12.5%) |
| Clean (no errors, no range warnings) | 12 / 24 | 21 / 24 |
| Fixes needed per document | — | 1.13 average (27 total; 0 in 12 documents, max 6) |
| Latency, wall clock | 6.0 s average (median 6.2, range 4.4–7.6) | — |
| Generation speed | 80.3 tok/s average (67–87) | — |
| Output length | 457 tokens average | — |

All 24 calls finished (no timeouts, no empty bodies, no truncated JSON). Four documents failed JSON Schema itself (a literal below or above a field limit: `text.size` 0.8 and 4, `bloom.radius` 12 twice), which confirms the earlier finding that structured output does not enforce numeric limits.

Fix types across the 27 fixes: 15 expression rescales, 4 literal clamps, 3 route clamps and 5 route drops (three of the drops were routes whose min and max both fell outside the range, so they would have collapsed to a constant; two named a field the target block does not have).

The 3 documents still invalid after auto-fix (P8, P9, P13) all use a variable name the grammar does not have (`spectrum`, `snare`, `hue`). Auto-fix does not invent a replacement. Run through the retry helper (`author_with_retry`, one retry with the error list), all three were valid and clean on the second attempt (the model call for the retry plus re-validation took 8–12 s). That makes the invalid rate **0 / 24 after fix plus one retry** for this set.

## Per-prompt results

Errors / warnings are the validator counts on the raw output.

| Prompt | Errors / warnings | Valid before | Fixes | Valid after | Latency | tok/s | Tokens |
|---|---|---|---:|---|---:|---:|---:|
| P1 | 0 / 1 | yes | 1 | yes | 6.8 s | 83.1 | 532 |
| P2 | 0 / 0 | yes | 0 | yes | 5.9 s | 85.8 | 482 |
| P3 | 0 / 1 | yes | 1 | yes | 5.6 s | 80.5 | 430 |
| P4 | 0 / 0 | yes | 0 | yes | 4.8 s | 85.0 | 392 |
| P5 | 0 / 0 | yes | 0 | yes | 6.6 s | 82.7 | 522 |
| P6 | 0 / 0 | yes | 0 | yes | 5.7 s | 79.1 | 426 |
| P7 | 3 / 0 | no | 2 | yes | 6.3 s | 85.5 | 515 |
| P8 | 1 / 0 | no | 0 | no | 6.5 s | 83.2 | 515 |
| P9 | 3 / 0 | no | 1 | no | 7.6 s | 67.2 | 489 |
| P10 | 0 / 1 | yes | 1 | yes | 6.5 s | 73.6 | 459 |
| P11 | 0 / 0 | yes | 0 | yes | 6.2 s | 73.7 | 438 |
| P12 | 0 / 0 | yes | 0 | yes | 4.4 s | 74.4 | 307 |
| P13 | 3 / 4 | no | 6 | no | 7.2 s | 78.5 | 541 |
| P14 | 3 / 1 | no | 3 | yes | 6.5 s | 80.4 | 502 |
| P15 | 2 / 1 | no | 3 | yes | 7.0 s | 78.8 | 525 |
| P16 | 0 / 0 | yes | 0 | yes | 5.1 s | 79.3 | 382 |
| P17 | 1 / 4 | no | 5 | yes | 5.9 s | 75.8 | 421 |
| P18 | 0 / 2 | yes | 2 | yes | 5.8 s | 85.5 | 472 |
| P19 | 0 / 0 | yes | 0 | yes | 6.1 s | 86.2 | 501 |
| P20 | 0 / 0 | yes | 0 | yes | 6.3 s | 87.1 | 520 |
| P21 | 0 / 0 | yes | 0 | yes | 4.6 s | 86.0 | 372 |
| P22 | 0 / 0 | yes | 0 | yes | 4.8 s | 83.2 | 378 |
| P23 | 3 / 0 | no | 2 | yes | 6.4 s | 77.3 | 471 |
| P24 | 0 / 0 | yes | 0 | yes | 5.3 s | 74.9 | 373 |

## Strict rubric sample (8 documents)

Same structural 1–5 rubric as the parent issue, scored from the saved JSON of the raw output (not a rendered frame). "After fix" is the score for the auto-fixed document; it can only change the range and destination part of the rubric, so prompt-fit problems stay.

| Prompt | Raw | After fix | Notes |
|---|---:|---:|---|
| P1 tunnel | 3 | 3 | Torus mesh, not a tunnel shape; an empty text layer; particle speed `3 + 5*bass` reaches 8 (max 5). |
| P2 crystal | 4 | 4 | Faceted solid, slow orbit camera (0.15), treble on scale and bloom; in range, not a copy. Extra particle layer. |
| P5 synthwave | 4 | 4 | In range, gradient and horizon line fit; the sun is a constant-scale sphere pulsed only by a route. |
| P7 terrain | 2 | 3 | Fails schema (`bloom.radius` 12, route above `displace` max). A wireframe sphere, not terrain, and an orbit camera instead of forward motion. |
| P13 psychedelic | 3 | 3 | Heavy feedback and cycling colours fit; four expression overflows, two route overflows, and an unknown name `hue` that auto-fix cannot repair. |
| P15 icosahedron | 3 | 4 | Two routes target fields the layer lacks (dropped by auto-fix); bloom overflow. Camera pull-back on the beat and displace on kick fit the prompt. |
| P17 drum and bass | 3 | 4 | Good fit (red/black, shaking camera, bars, glitch) but glitch amount `5 + 10*kick` (max 1), three speed overflows and a route 5..15 on a 0..1 field. |
| P20 lava | 4 | 4 | In range; warping gradient, sphere and bloom fit. The warp follows energy, not the bass the prompt asked for. |
| **Average** | **3.25** | **3.6** | |

## What we learned

- The 4B model writes a usable document in about 6 seconds at 80 tok/s on a GPU that holds it entirely, and every call finished. Latency and speed are not the problem.
- One in three raw documents is not valid, and half are not clean. Almost all of it is mechanical: literals and expressions that overshoot a range, and routes that copy their numbers from another field. Auto-fix removes 5 of the 8 invalid documents and every range warning.
- The remaining failure class is an invented variable name inside an expression. One retry with the error list repaired all three, so the practical pipeline is: generate, auto-fix, validate, retry once with the errors.
- Quality is capped by creativity and fit, not by validity: the sample averages 3.25 raw and about 3.6 once repaired. Typical misses are a torus or sphere standing in for a tunnel or terrain, a constant-scale mesh that only a route pulses, and a default "particles with spectrum emit" layer in most documents. That is the part training data has to improve.
- Caveat: one pass per prompt, one operator machine, and the quality scores are a single reviewer's structural reading.
