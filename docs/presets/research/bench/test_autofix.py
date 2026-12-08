#!/usr/bin/env python3
"""Tests for autofix.py, built on the failures recorded in the bench rounds.

Run from this folder:  python -m unittest test_autofix -v
Requires the `jsonschema` package.
"""
from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path

import jsonschema

import autofix
from validate import check_data

HERE = Path(__file__).resolve().parent
SCHEMA = json.loads((HERE / "svp.schema.json").read_text(encoding="utf-8"))
VALIDATOR = jsonschema.Draft202012Validator(SCHEMA)


def doc(layers, mod=None):
    out = {"format": "svpreset", "version": 2, "name": "Test", "layers": layers}
    if mod is not None:
        out["mod"] = mod
    return out


def problems(d):
    errors, warnings = check_data("t", d, VALIDATOR)
    return errors + warnings


def fix_paths(result):
    return {f.path: f for f in result.fixes}


class Round2Case(unittest.TestCase):
    """qwen3.5:2b, P1: feedback decay 0.7 (min 0.8) and zoom '1.2 + 0.8*kick' (field 0.9..1.1)."""

    def setUp(self):
        self.src = doc(
            [
                {"type": "gradient", "colors": ["#000000", "#220044"]},
                {"type": "feedback", "zoom": "1.2 + 0.8*kick", "rotate": 0.01, "decay": 0.7, "warp": 0.5},
            ]
        )

    def test_input_fails_before(self):
        errors, _ = check_data("t", self.src, VALIDATOR)
        self.assertTrue(any("decay" in e and "0.7" in e for e in errors))

    def test_decay_clamped(self):
        result = autofix.autofix(self.src)
        self.assertEqual(result.doc["layers"][1]["decay"], 0.8)
        fix = fix_paths(result)["layers[1].decay"]
        self.assertEqual((fix.kind, fix.before, fix.after), ("literal-clamped", 0.7, 0.8))

    def test_zoom_expression_rescaled_into_range(self):
        result = autofix.autofix(self.src)
        zoom = result.doc["layers"][1]["zoom"]
        self.assertNotEqual(zoom, "1.2 + 0.8*kick")
        self.assertEqual(fix_paths(result)["layers[1].zoom"].kind, "expr-rescaled")
        self.assertEqual(problems(result.doc), [])

    def test_input_not_modified(self):
        before = copy.deepcopy(self.src)
        autofix.autofix(self.src)
        self.assertEqual(self.src, before)


class Round3Case(unittest.TestCase):
    """qwen4:latest, P1 off and P1 on."""

    def test_text_size_literal(self):
        src = doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "text", "content": "x", "size": 0.02}])
        errors, _ = check_data("t", src, VALIDATOR)
        self.assertTrue(errors)
        result = autofix.autofix(src)
        self.assertEqual(result.doc["layers"][1]["size"], 8)
        self.assertEqual(problems(result.doc), [])

    def test_feedback_zoom_expression_and_route_max(self):
        src = doc(
            [
                {"type": "gradient", "colors": ["#000000", "#111111"]},
                {"type": "feedback", "zoom": "1.02 + 0.06*bass + 0.04*beat", "decay": 0.9},
            ],
            [{"src": "kick", "dst": "layers.1.zoom", "min": 1.0, "max": 1.12}],
        )
        self.assertTrue(problems(src))
        result = autofix.autofix(src)
        self.assertEqual(result.doc["mod"][0]["max"], 1.1)
        self.assertEqual(fix_paths(result)["mod[0].max"].kind, "route-clamped")
        self.assertEqual(fix_paths(result)["layers[1].zoom"].kind, "expr-rescaled")
        self.assertEqual(problems(result.doc), [])

    def test_particles_speed_route_and_expression(self):
        src = doc(
            [
                {"type": "gradient", "colors": ["#000000", "#111111"]},
                {"type": "particles", "count": 800, "size": 3, "speed": "1.5 + 4*treble"},
            ],
            [{"src": "energy", "dst": "layers.1.speed", "min": 0.5, "max": 6}],
        )
        self.assertTrue(problems(src))
        result = autofix.autofix(src)
        self.assertEqual(result.doc["mod"][0]["max"], 5)
        self.assertEqual(problems(result.doc), [])


class RouteCases(unittest.TestCase):
    base = [{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "feedback", "zoom": 1.0, "decay": 0.9}]

    def test_invalid_destinations_dropped(self):
        mod = [
            {"src": "bass", "dst": "layers.1.nonexistent", "min": 0, "max": 1},
            {"src": "bass", "dst": "layers.5.zoom", "min": 1, "max": 1.05},
            {"src": "bass", "dst": "layers.zoom", "min": 1, "max": 1.05},
            {"src": "bass", "dst": "layers.1.zoom", "min": 1, "max": 1.05},
        ]
        result = autofix.autofix(doc(self.base, mod))
        self.assertEqual([r["dst"] for r in result.doc["mod"]], ["layers.1.zoom"])
        self.assertEqual([f.kind for f in result.fixes], ["route-dropped"] * 3)
        self.assertEqual(problems(result.doc), [])

    def test_min_below_range_and_smooth(self):
        mod = [{"src": "mid", "dst": "layers.1.zoom", "min": 0.5, "max": 1.05, "smooth": 3}]
        result = autofix.autofix(doc(self.base, mod))
        self.assertEqual(result.doc["mod"][0]["min"], 0.9)
        self.assertEqual(result.doc["mod"][0]["smooth"], 1)
        self.assertEqual(problems(result.doc), [])

    def test_collapsed_route_dropped(self):
        mod = [{"src": "kick", "dst": "layers.1.zoom", "min": 1.2, "max": 1.6}]
        result = autofix.autofix(doc(self.base, mod))
        self.assertEqual(result.doc["mod"], [])
        self.assertEqual(result.fixes[0].kind, "route-dropped")

    def test_mesh_rotate_array(self):
        src = doc(
            [{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "mesh3d", "shape": "cube", "rotate": [0.1, 9, -9]}]
        )
        result = autofix.autofix(src)
        self.assertEqual(result.doc["layers"][1]["rotate"], [0.1, 3, -3])


class ModesAndHelpers(unittest.TestCase):
    def test_flag_mode_leaves_expression(self):
        src = doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "feedback", "zoom": "1.2 + 0.8*kick", "decay": 0.9}])
        result = autofix.autofix(src, expr_mode="flag")
        self.assertEqual(result.doc["layers"][1]["zoom"], "1.2 + 0.8*kick")
        self.assertEqual(len(result.flagged), 1)
        self.assertEqual(result.fixes, [])

    def test_clean_document_untouched_and_idempotent(self):
        for name in ("ex1.json", "ex2.json"):
            src = json.loads((HERE / "examples" / name).read_text(encoding="utf-8"))
            result = autofix.autofix(src)
            self.assertEqual(result.doc, src)
            self.assertEqual(result.fixes, [])
        bad = doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "feedback", "zoom": "1.2 + 0.8*kick", "decay": 0.7}])
        once = autofix.autofix(bad)
        twice = autofix.autofix(once.doc)
        self.assertEqual(twice.doc, once.doc)
        self.assertEqual(twice.fixes, [])

    def test_rescaled_expression_matches_schema_pattern(self):
        src = doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "feedback", "zoom": "1.2 + 0.8*kick", "decay": 0.9}])
        zoom = autofix.autofix(src).doc["layers"][1]["zoom"]
        self.assertTrue(autofix.EXPR_RE.match(zoom))

    def test_unrescalable_expression_is_flagged(self):
        long_expr = "1 + 5*bass + 5*mid + 5*treble + 5*beat + 5*kick + 5*energy"
        src = doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "feedback", "zoom": long_expr, "decay": 0.9}])
        result = autofix.autofix(src)
        self.assertEqual(result.doc["layers"][1]["zoom"], long_expr)
        self.assertEqual(len(result.flagged), 1)

    def test_expression_pattern_matches_schema(self):
        self.assertEqual(autofix.EXPR_RE.pattern, SCHEMA["$defs"]["expr"]["pattern"])

    def test_text_helper_skips_invalid_json(self):
        raw, result = autofix.autofix_text("{not json")
        self.assertEqual(raw, "{not json")
        self.assertIsNone(result)


class RetryHelper(unittest.TestCase):
    def good(self):
        return json.dumps(doc([{"type": "gradient", "colors": ["#000000", "#111111"]}]))

    def test_no_retry_when_fixable(self):
        calls = []

        def generate(messages):
            calls.append(messages)
            return json.dumps(doc([{"type": "gradient", "colors": ["#000000", "#111111"]}, {"type": "text", "content": "x", "size": 0.02}]))

        out = autofix.author_with_retry(generate, [{"role": "user", "content": "go"}], VALIDATOR)
        self.assertEqual(len(calls), 1)
        self.assertEqual(out["errors"], [])
        self.assertEqual(out["attempts"], 1)
        self.assertEqual(len(out["fixes"][0]), 1)

    def test_retries_once_with_errors(self):
        seen = []

        def generate(messages):
            seen.append(messages)
            return "{broken" if len(seen) == 1 else self.good()

        out = autofix.author_with_retry(generate, [{"role": "user", "content": "go"}], VALIDATOR)
        self.assertEqual(out["attempts"], 2)
        self.assertEqual(out["errors"], [])
        self.assertEqual(seen[1][-2], {"role": "assistant", "content": "{broken"})
        self.assertIn("invalid JSON", seen[1][-1]["content"])

    def test_gives_up_after_one_retry(self):
        calls = []

        def generate(messages):
            calls.append(1)
            return "{broken"

        out = autofix.author_with_retry(generate, [{"role": "user", "content": "go"}], VALIDATOR)
        self.assertEqual(len(calls), 2)
        self.assertTrue(out["errors"])


if __name__ == "__main__":
    unittest.main()
