# Authoring bench

Repeatable materials for the AI authoring benchmark. Nothing in this folder names a vendor, a model family, or a machine-local path.

The recorded rounds used a P1 wording that mentioned a legacy-engine idiom. The copy stored here is the **sanitized** prompt, which is what later repeats of the bench should use. The original wording is not kept in this tree.

| File | Role |
|---|---|
| `svp.schema.json` | Draft v2 JSON Schema used in the recorded rounds (12 blocks). The `$id` is documentary; the body matches the research schema. |
| `prompts.json` | **P1** deep-bass neon tunnel with feedback and kick pulses. **P2** rotating 3D crystal with bloom, treble reaction, and a slow camera orbit. |
| `examples/ex1.json`, `examples/ex2.json` | Few-shot examples included in the system instruction. |
| `prompts-v2.json` | Expanded 24-prompt set for baselines and later training runs. P1 and P2 are the same two prompts as above; P3–P24 add genres, moods, palettes, camera moves, audio bands, and 2D/3D. |
| `validate.py` | JSON parse, JSON Schema, and semantic checks (expression ranges, modulation destinations). |
| `autofix.py` | Auto-fix mode: clamps literals, rescales out-of-range expressions, repairs or drops bad modulation routes, and lists every change. Includes a small retry-once-with-errors helper. |
| `test_autofix.py` | Unit tests for `autofix.py`, built from the failures recorded in rounds 2 and 3. |
| `run.py` | Generic HTTP runner. You pass `--url` and `--model`. |

## Validate a document

```bash
python -m pip install jsonschema
python validate.py path/to/preset.json
python validate.py path/to/a/folder --strict
```

`--strict` treats an expression that *can* leave its field range as an error. The default is to print those as warnings, which matches the proposed "clamp at runtime, warn at load" rule.

## Auto-fix a document

Structured output does not enforce numeric limits, so a document can be schema-shaped and still out of range. `autofix.py` repairs the mechanical mistakes and prints what it changed:

```bash
python autofix.py path/to/a/folder --out ./fixed
python validate.py ./fixed --strict
```

| Problem | Fix |
|---|---|
| Literal outside the field range | Clamped to min/max. |
| Expression whose sampled result leaves the range | Rescaled as `(expr)*scale+offset` so it fits. The schema's expression pattern has no comma, so a two-argument `min`/`max` clamp cannot be written. `--expr flag` only reports instead. |
| Expression that cannot be rescaled (unknown name, or result longer than 60 characters) | Left as is and listed as flagged. |
| Route destination malformed, on a missing layer, or on a field the block does not have | Route dropped. |
| Route min/max outside the destination range | Clamped. A route whose min and max both fall outside on the same side is dropped. |
| Route smooth outside 0..1 | Clamped. |

From Python: `autofix.autofix(doc)` returns the repaired document, the list of fixes, and the flagged items; the input is not changed. `autofix.author_with_retry(generate, messages, validator)` runs generate, auto-fix and validate, and asks once more with the remaining errors when the first answer still fails.

```bash
python -m unittest test_autofix -v
```

## Run a prompt

```bash
python run.py --url http://127.0.0.1:PORT/v1/chat/completions --model MODEL_ID --prompt P1 --out ./out
python validate.py ./out
```

`--adapter chat_completions` (the default) posts a messages list and a JSON-Schema response format. If your server uses a different body, write a JSON template and pass `--adapter raw --template request-template.json`. The placeholders are `{{model}}`, `{{system}}`, `{{user}}`, and `{{schema_json}}`.

`SVP_BENCH_URL`, `SVP_BENCH_MODEL`, and `SVP_BENCH_TOKEN` can replace the corresponding flags. The runner does not score quality; that is the 1–5 rubric in the parent [README](../README.md).

## What this bench does not include

Raw output files from the recorded rounds are not stored here. The tables live in [round-1.md](../round-1.md), [round-2.md](../round-2.md), and [round-4.md](../round-4.md) (the 24-prompt baseline).
