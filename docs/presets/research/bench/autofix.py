#!/usr/bin/env python3
"""Auto-fix svpreset v2 draft documents so they pass the validator.

The schema constraint a model sees at generation time does not enforce numeric
minimums or expression ranges. This module repairs the mechanical mistakes after
the fact and reports everything it touched. It never invents layers.

What is fixed:
  - literal numbers outside a field's range are clamped to min/max
  - expression strings that can leave the field range are rescaled into it
    (see below); the result is still a valid expression
  - modulation routes with a malformed or unknown destination, an index that
    does not exist, or a field the target block does not have are dropped
  - modulation min/max outside the destination field's range are clamped; a route
    whose min and max both fall outside on the same side (it would collapse to a
    constant) is dropped
  - modulation smooth is clamped to 0..1

Expressions: the schema pattern for an expression does not allow a comma, so
min(...) and max(...) with two arguments cannot be written. Instead of a clamp
wrapper the expression is rescaled as `(expr)*scale+offset`, with the scale and
offset chosen so that the sampled result range fits the field. Expressions that
cannot be rescaled (they do not evaluate, or the result would not fit the
60-character pattern) are left alone and listed in `flagged`.

Usage:
  python autofix.py FILE_OR_DIR [FILE_OR_DIR ...] --out OUT_DIR [--expr rescale|flag]

Also exposes `autofix(doc)` and a small `author_with_retry` helper for runners.
Requires the `jsonschema` package only for the retry helper and the CLI.
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

from validate import (
    ALLOWED_FIELDS,
    RANGES,
    ExprError,
    bounds_of,
    check_data,
    check_text,
    looks_like_expr,
)

# Same pattern as the `expr` definition in svp.schema.json.
EXPR_RE = re.compile(r"^[a-z0-9_+*/(). -]{1,60}$")
MOD_SRC = ("bass", "mid", "treble", "beat", "kick", "energy")
DECIMALS = 4


@dataclass
class Fix:
    kind: str  # literal-clamped, expr-rescaled, route-dropped, route-clamped, smooth-clamped
    path: str
    before: object
    after: object
    note: str = ""

    def __str__(self) -> str:
        tail = f" ({self.note})" if self.note else ""
        return f"{self.kind}: {self.path}: {self.before!r} -> {self.after!r}{tail}"


@dataclass
class AutofixResult:
    doc: object
    fixes: list[Fix] = field(default_factory=list)
    flagged: list[str] = field(default_factory=list)  # left as is, still a problem


def _fmt(x: float) -> str:
    text = f"{x:.{DECIMALS}f}".rstrip("0").rstrip(".")
    return "0" if text in ("", "-0") else text


def _clamp(value, lo, hi):
    return min(max(value, lo), hi)


def _rescale_expr(text: str, lo: float, hi: float) -> str | None:
    """Return an equivalent expression whose sampled range fits lo..hi, or None."""
    a, b = bounds_of(text)
    if not (math.isfinite(a) and math.isfinite(b)):
        return None
    span_in, span_out = b - a, hi - lo
    unit = 10 ** DECIMALS
    # Shrink only when the spread itself is too wide (one grid step of slack so
    # the offset can land on the grid), then shift into place.
    scale = 1.0 if span_in <= span_out else math.floor(span_out / span_in * unit - 1) / unit
    if scale <= 0:
        scale = 0.0
    t_min, t_max = lo - a * scale, hi - b * scale
    # Prefer the smallest shift away from the original (offset 0), on the 4-decimal grid.
    offset = round(_clamp(0.0, t_min, t_max), DECIMALS)
    if offset < t_min:
        offset = math.ceil(t_min * unit) / unit
    elif offset > t_max:
        offset = math.floor(t_max * unit) / unit
    body = text.strip()
    for candidate_body in (body, body.replace(" ", "")):
        out = f"({candidate_body})"
        if scale != 1.0:
            out += f"*{_fmt(scale)}"
        if offset:
            out += ("+" if offset > 0 else "-") + _fmt(abs(offset))
        if not EXPR_RE.match(out):
            continue
        try:
            na, nb = bounds_of(out)
        except ExprError:
            return None
        if na >= lo - 1e-9 and nb <= hi + 1e-9:
            return out
    return None


def _fix_value(typ: str, field_name: str, value, path: str, expr_mode: str, result: AutofixResult):
    rng = RANGES.get(typ, {}).get(field_name)
    if rng is None:
        return value
    lo, hi = rng
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        if value < lo or value > hi:
            new = _clamp(value, lo, hi)
            result.fixes.append(Fix("literal-clamped", path, value, new, f"range {lo}..{hi}"))
            return new
        return value
    if isinstance(value, str) and looks_like_expr(value):
        try:
            a, b = bounds_of(value)
        except ExprError as exc:
            result.flagged.append(f"{path}: expression {value!r} does not evaluate ({exc})")
            return value
        if a >= lo and b <= hi:
            return value
        if expr_mode == "rescale":
            new = _rescale_expr(value, lo, hi)
            if new is not None:
                result.fixes.append(
                    Fix("expr-rescaled", path, value, new, f"was {a:.4g}..{b:.4g}, range {lo}..{hi}")
                )
                return new
        result.flagged.append(
            f"{path}: expression {value!r} evaluates to {a:.4g}..{b:.4g}, outside {lo}..{hi}"
        )
    return value


def _fix_route(route, layers: list, index: int, result: AutofixResult):
    """Return the repaired route, or None when it has to be dropped."""
    path = f"mod[{index}]"
    if not isinstance(route, dict):
        result.fixes.append(Fix("route-dropped", path, route, None, "not an object"))
        return None
    dst = str(route.get("dst") or "")
    parts = dst.split(".")
    reason = None
    typ = field_name = None
    if route.get("src") not in MOD_SRC:
        reason = f"unknown source {route.get('src')!r}"
    elif len(parts) != 3 or parts[0] != "layers" or not parts[1].isdigit():
        reason = "destination is not layers.<index>.<field>"
    else:
        idx, field_name = int(parts[1]), parts[2]
        if idx >= len(layers) or not isinstance(layers[idx], dict):
            reason = f"layer index {idx} does not exist"
        else:
            typ = layers[idx].get("type")
            if field_name not in ALLOWED_FIELDS.get(typ, set()):
                reason = f"{field_name} is not a field of {typ}"
    if reason:
        result.fixes.append(Fix("route-dropped", path, dict(route), None, reason))
        return None

    out = dict(route)
    rng = RANGES.get(typ, {}).get(field_name)
    if rng:
        lo_in, hi_in = out.get("min"), out.get("max")
        if (
            all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in (lo_in, hi_in))
            and lo_in != hi_in
            and _clamp(lo_in, rng[0], rng[1]) == _clamp(hi_in, rng[0], rng[1])
        ):
            result.fixes.append(
                Fix("route-dropped", path, dict(route), None, f"min/max both outside {typ}.{field_name} range {rng[0]}..{rng[1]}")
            )
            return None
        for key in ("min", "max"):
            value = out.get(key)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                new = _clamp(value, rng[0], rng[1])
                if new != value:
                    result.fixes.append(
                        Fix("route-clamped", f"{path}.{key}", value, new, f"{typ}.{field_name} range {rng[0]}..{rng[1]}")
                    )
                    out[key] = new
    smooth = out.get("smooth")
    if isinstance(smooth, (int, float)) and not isinstance(smooth, bool) and not 0 <= smooth <= 1:
        new = _clamp(smooth, 0, 1)
        result.fixes.append(Fix("smooth-clamped", f"{path}.smooth", smooth, new, "range 0..1"))
        out["smooth"] = new
    return out


def autofix(doc, expr_mode: str = "rescale") -> AutofixResult:
    """Repair a parsed document. The input is not modified.

    expr_mode "rescale" (default) rewrites out-of-range expressions; "flag" only
    reports them.
    """
    if expr_mode not in ("rescale", "flag"):
        raise ValueError("expr_mode must be 'rescale' or 'flag'")
    result = AutofixResult(copy.deepcopy(doc))
    if not isinstance(result.doc, dict):
        return result
    layers = result.doc.get("layers")
    if isinstance(layers, list):
        for i, layer in enumerate(layers):
            if not isinstance(layer, dict):
                continue
            typ = layer.get("type")
            for key in list(layer):
                value = layer[key]
                if key == "rotate" and typ == "mesh3d" and isinstance(value, list):
                    for j, item in enumerate(value):
                        value[j] = _fix_value(typ, key, item, f"layers[{i}].rotate[{j}]", expr_mode, result)
                else:
                    layer[key] = _fix_value(typ, key, value, f"layers[{i}].{key}", expr_mode, result)
    mod = result.doc.get("mod")
    if isinstance(mod, list):
        kept = []
        for i, route in enumerate(mod):
            fixed = _fix_route(route, layers if isinstance(layers, list) else [], i, result)
            if fixed is not None:
                kept.append(fixed)
        result.doc["mod"] = kept
    return result


def autofix_text(raw: str, expr_mode: str = "rescale") -> tuple[str, AutofixResult | None]:
    """Like autofix, for JSON text. Text that does not parse is returned unchanged with None."""
    try:
        data = json.loads(raw.lstrip("\ufeff"))
    except json.JSONDecodeError:
        return raw, None
    result = autofix(data, expr_mode)
    return json.dumps(result.doc, indent=2, ensure_ascii=False), result


# --- retry once with errors -------------------------------------------------


def build_retry_messages(messages: list[dict], previous: str, errors: list[str]) -> list[dict]:
    """The original chat messages plus the failed answer and a list of what is wrong."""
    listing = "\n".join(f"- {e}" for e in errors[:12])
    return list(messages) + [
        {"role": "assistant", "content": previous},
        {
            "role": "user",
            "content": (
                "The preset has these problems:\n"
                f"{listing}\n"
                "Return the corrected preset as a single JSON object that matches the schema."
            ),
        },
    ]


def author_with_retry(
    generate: Callable[[list[dict]], str],
    messages: list[dict],
    validator,
    expr_mode: str = "rescale",
    retries: int = 1,
) -> dict:
    """Generate, auto-fix, and when problems remain ask again once with the errors.

    `generate(messages)` returns the model's JSON text. `validator` is a
    jsonschema validator for the schema. Returns a dict with the final `text`,
    its remaining `errors` and `warnings`, every `fixes` list per attempt, and
    the number of `attempts`.
    """
    attempts, fixes_per_attempt = 0, []
    convo = messages
    while True:
        raw = generate(convo)
        attempts += 1
        text, result = autofix_text(raw, expr_mode)
        fixes_per_attempt.append([str(f) for f in result.fixes] if result else [])
        errors, warnings = check_text("doc", text, validator)
        if result:
            warnings = warnings + result.flagged
        if not errors or attempts > retries:
            return {
                "text": text,
                "errors": errors,
                "warnings": warnings,
                "fixes": fixes_per_attempt,
                "attempts": attempts,
            }
        convo = build_retry_messages(messages, text, errors)


def main() -> int:
    import jsonschema

    here = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description="Auto-fix svpreset v2 draft documents.")
    parser.add_argument("paths", nargs="+", type=Path, help="JSON files or directories")
    parser.add_argument("--out", type=Path, required=True, help="directory for the fixed copies")
    parser.add_argument("--expr", choices=("rescale", "flag"), default="rescale")
    parser.add_argument("--schema", type=Path, default=here / "svp.schema.json")
    args = parser.parse_args()

    from validate import collect_files

    validator = jsonschema.Draft202012Validator(json.loads(args.schema.read_text(encoding="utf-8")))
    files = collect_files(args.paths)
    if not files:
        sys.stderr.write("No JSON files to fix.\n")
        return 2
    args.out.mkdir(parents=True, exist_ok=True)
    failed = 0
    for path in files:
        raw = path.read_text(encoding="utf-8-sig")
        text, result = autofix_text(raw, args.expr)
        if result is None:
            print("SKIP ", path.name, "(not valid JSON)")
            failed += 1
            continue
        (args.out / path.name).write_text(text + "\n", encoding="utf-8")
        for fix in result.fixes:
            print("FIX  ", path.name, fix)
        for line in result.flagged:
            print("FLAG ", path.name, line)
        errors, _ = check_data(path.name, result.doc, validator)
        for line in errors:
            print("ERROR", line)
        if errors or result.flagged:
            failed += 1
        elif not result.fixes:
            print("OK   ", path.name)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
