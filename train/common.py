"""Shared helpers: repo paths, eval sets, chat messages, JSON extraction and scoring.

Validation and exact-match rules are imported from the repo (schema/build.py, eval/score.py) so the numbers here
mean the same as results/baseline.md.
"""
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

REPO = Path(os.environ.get("TI_REPO", Path(__file__).resolve().parents[1])).resolve()  # repo root by default
sys.path[:0] = [str(REPO / "schema"), str(REPO / "eval")]
from build import load_spec, load_tests, read_jsonl, validate  # noqa: E402
from score import exact, slots  # noqa: E402

SPEC = load_spec()
SYSTEM = SPEC["finetune_system"]
GEN = REPO / "app" / "src" / "generated"
PROMPT = json.loads((GEN / "prompt.json").read_text(encoding="utf-8"))
OUTPUT_SCHEMA = json.loads((GEN / "output.schema.json").read_text(encoding="utf-8"))
TEMPLATE_KW = {"enable_thinking": False}  # what the app sends; templates without the flag ignore it
SET_ORDER = ["val", "v1", "hard"]


def eval_rows(names):
    """Rows {input, expected, tag, set} for the requested sets: val (generated), v1 (test.jsonl), hard (test_hard.jsonl)."""
    rows = []
    if "val" in names:
        rows += [{"input": r["input"], "expected": r["output"], "tag": r["tag"], "set": "val"}
                 for r in read_jsonl(REPO / "data" / "val.jsonl")]
    rows += [t for t in load_tests() if t["set"] in names]
    return rows


def messages(user, prompt="finetune"):
    """finetune: short system prompt only (what the fine-tuned model is trained on). fewshot: the base-model prompt."""
    if prompt == "finetune":
        return [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]
    return [{"role": "system", "content": PROMPT["system"]}, *PROMPT["fewshot"], {"role": "user", "content": user}]


def extract_json(text):
    """First balanced {...} object in the text (mirrors extractJson in app/src/validate.ts)."""
    start = text.find("{")
    if start < 0:
        return None
    depth, in_str, i = 0, False, start
    while i < len(text):
        c = text[i]
        if in_str:
            if c == "\\":
                i += 1
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start:i + 1])
                except json.JSONDecodeError:
                    return None
        i += 1
    return None


def parse(text):
    """Raw model text -> (json_ok, parsed or None, errors)."""
    obj = extract_json(text)
    if obj is None:
        return False, None, ["no JSON object found"]
    try:
        errs = validate(obj, SPEC)
    except Exception as e:  # e.g. a non-string intent
        errs = [f"invalid: {e}"]
    return True, (None if errs else obj), errs


def score(rows):
    n = len(rows)
    tp = fp = fn = 0
    tags = defaultdict(list)
    for r in rows:
        ps, es = slots(r["parsed"]), slots(r["expected"])
        tp, fp, fn = tp + len(ps & es), fp + len(ps - es), fn + len(es - ps)
        tags[r["tag"]].append(exact(r["parsed"], r["expected"]))
    prec = tp / (tp + fp) if tp + fp else 0
    rec = tp / (tp + fn) if tp + fn else 0
    pct = lambda k: 100 * sum(k(r) for r in rows) / n
    return {
        "n": n,
        "json": pct(lambda r: r["json_ok"]),
        "valid": pct(lambda r: r["parsed"] is not None),
        "intent": pct(lambda r: r["parsed"] is not None and r["parsed"]["intent"] == r["expected"]["intent"]),
        "exact": pct(lambda r: exact(r["parsed"], r["expected"])),
        "slot_f1": 100 * (2 * prec * rec / (prec + rec) if prec + rec else 0),
        "gen_tokens": sum(r.get("gen_tokens", 0) for r in rows) / n,
        "per_tag": {t: 100 * sum(v) / len(v) for t, v in tags.items()},
    }


def summarize(rows):
    """Scores per set, plus 'test' = v1 + hard combined."""
    out = {s: score([r for r in rows if r["set"] == s]) for s in SET_ORDER if any(r["set"] == s for r in rows)}
    test = [r for r in rows if r["set"] in ("v1", "hard")]
    if test:
        out["test"] = score(test)
    return out
