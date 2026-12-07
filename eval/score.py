"""Score the base-model baseline runs (results/raw/baseline_v1/*.json) and write results/baseline.md.

Fine-tuned vs base comparisons are written by eval/compare.py (results/finetuned.md).

Each raw file is written by the app (app/src/eval.ts) and holds the model's raw output per test case,
so scoring rules can change without re-running inference on the phone. Rows tagged "hinglish" belong to the
retired Hinglish cases (data/archive/test_hinglish.jsonl) and are excluded from the headline numbers.
"""
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "results" / "raw"
BASELINE_RAW = RAW / "baseline_v1"  # the 2026-11-22 base-model runs (test v1 only)
MODELS_DIR = ROOT / ".cache" / "models"
STOP = {"a", "an", "the", "some", "my", "please"}
TAGS = ["basic", "paraphrase", "typo", "ambiguous", "oos"]
RETIRED_TAGS = {"hinglish"}
SET_NAMES = {"v1": "Test v1 (English)", "hard": "Test hard"}


def norm(v):
    if isinstance(v, str):
        s = re.sub(r"[^a-z0-9 ]+", " ", v.lower().replace("\u2019", "'").replace("'", ""))
        return " ".join(w for w in s.split() if w not in STOP)
    if isinstance(v, list):
        return tuple(sorted(norm(x) for x in v))
    return v


def slots(p):
    if not p or p["intent"] == "unknown":
        return set()
    return {(k, norm(v)) for k, v in p["entities"].items()}


def exact(pred, exp):
    if not pred or pred["intent"] != exp["intent"]:
        return False
    return exp["intent"] == "unknown" or slots(pred) == slots(exp)


def pctl(xs, q):
    s = sorted(xs)
    return s[min(len(s) - 1, int(q * len(s)))] if s else 0


def score(run, sets=None, retired=False):
    """Score one raw run, optionally restricted to test sets; retired (Hinglish) rows are skipped unless asked."""
    rows = [r for r in run["rows"] if (retired or r["tag"] not in RETIRED_TAGS)
            and (sets is None or r.get("set", "v1") in sets)]
    if not rows:
        return None
    n = len(rows)
    tp = fp = fn = 0
    per_tag = defaultdict(lambda: [0, 0])
    intent_counts = defaultdict(Counter)  # intent -> tp/fp/fn
    confusion = Counter()
    failures = []
    for r in rows:
        exp, pred = r["expected"], r.get("parsed")
        pi = pred["intent"] if pred else "INVALID"
        confusion[(exp["intent"], pi)] += 1
        if pi == exp["intent"]:
            intent_counts[pi]["tp"] += 1
        else:
            intent_counts[exp["intent"]]["fn"] += 1
            intent_counts[pi]["fp"] += 1
        ps, es = slots(pred), slots(exp)
        tp += len(ps & es); fp += len(ps - es); fn += len(es - ps)
        ok = exact(pred, exp)
        per_tag[r["tag"]][0] += ok
        per_tag[r["tag"]][1] += 1
        if not ok:
            failures.append(r)
    prec = tp / (tp + fp) if tp + fp else 0
    rec = tp / (tp + fn) if tp + fn else 0
    f1 = lambda c: 2 * c["tp"] / (2 * c["tp"] + c["fp"] + c["fn"]) if c["tp"] + c["fp"] + c["fn"] else 0
    lat = [r["latencyMs"] for r in rows]
    gen_n = sum(r["timings"]["predicted_n"] for r in rows)
    gen_ms = sum(r["timings"]["predicted_ms"] for r in rows)
    model_file = MODELS_DIR / run["meta"]["modelFile"]
    if not model_file.exists():
        model_file = MODELS_DIR / "v1" / model_file.name
    return {
        **{k: run["summary"][k] for k in ("model", "mode", "threads")},
        "n": n,
        "json": 100 * sum(r["jsonOk"] for r in rows) / n,
        "valid": 100 * sum(bool(r.get("parsed")) for r in rows) / n,
        "intent": 100 * sum(bool(r.get("parsed")) and r["parsed"]["intent"] == r["expected"]["intent"] for r in rows) / n,
        "exact": 100 * sum(exact(r.get("parsed"), r["expected"]) for r in rows) / n,
        "slot_f1": 100 * (2 * prec * rec / (prec + rec) if prec + rec else 0),
        "p50": pctl(lat, 0.5),
        "p95": pctl(lat, 0.95),
        "prompt_p50": pctl([r["timings"]["prompt_n"] for r in rows], 0.5),
        "gen_tps": 1000 * gen_n / gen_ms if gen_ms else 0,
        "size_mb": model_file.stat().st_size / 2**20 if model_file.exists() else float("nan"),
        "load_s": run["summary"]["loadMs"] / 1000,
        "per_tag": {t: 100 * a / b for t, (a, b) in per_tag.items()},
        "per_intent_f1": {i: 100 * f1(c) for i, c in intent_counts.items() if i != "INVALID"},
        "confusion": confusion,
        "failures": failures,
    }


def summary_table(scores):
    L = ["| Model | Decoding | Size (MB) | JSON parse | Schema-valid | Intent acc | Exact match | Slot F1 | p50 latency | p95 latency | Gen tok/s |",
         "|---|---|---|---|---|---|---|---|---|---|---|"]
    for s in scores:
        L.append(f"| {s['model']} | {s['mode']} ({s['threads']}t) | {s['size_mb']:.0f} | {s['json']:.1f}% | {s['valid']:.1f}% | "
                 f"{s['intent']:.1f}% | **{s['exact']:.1f}%** | {s['slot_f1']:.1f} | {s['p50'] / 1000:.2f}s | {s['p95'] / 1000:.2f}s | {s['gen_tps']:.1f} |")
    return L


def ranked(scores):
    return sorted([s for s in scores if s], key=lambda s: (-s["exact"], s["p50"]))


def main():
    files = sorted(BASELINE_RAW.glob("*.json"))
    if not files:
        sys.exit(f"No result files in {BASELINE_RAW}")
    runs = [json.loads(f.read_text(encoding="utf-8")) for f in files]
    present = [s for s in SET_NAMES if any(r.get("set", "v1") == s for run in runs for r in run["rows"])]
    scores = ranked(score(run) for run in runs)  # all English sets combined: used for the detail sections
    best = scores[0]
    device = runs[0]["meta"].get("device", {})

    L = ["# TinyIntent baseline (no fine-tuning)", ""]
    L.append(f"Device: Samsung Galaxy A32 4G (Helio G80, CPU only). Android {device.get('Release', '?')}. "
             "Greedy decoding, system prompt + 12 few-shot examples (cached). English test commands only.")
    for s in present:
        set_scores = ranked(score(run, {s}) for run in runs)
        L += ["", f"## {SET_NAMES[s]} (n={set_scores[0]['n']})", ""] + summary_table(set_scores)
    old = ranked(score(run, {"v1"}, retired=True) for run in runs)
    if old and old[0]["n"] != scores[0]["n"]:
        L += ["", f"For reference, the original {old[0]['n']}-case run including the 14 retired Hinglish commands: "
              + ", ".join(f"{s['model']} {s['mode']} {s['exact']:.1f}%" for s in old) + " exact match."]

    L += ["", "Notes: exact match compares intent + all entities after normalization (lowercase, no punctuation, articles dropped); "
          "for `unknown` only the intent is compared. Latency is end-to-end per command on the phone with a warm prompt cache. "
          "Runs were back-to-back over ~2.5 h while charging (Qwen3 -> Qwen2.5-0.5B -> Qwen2.5-1.5B); battery reached ~41 C and Android thermal status 4 "
          "(observed during the 1.5B runs, earlier runs may also have been throttled), so latencies are pessimistic vs a cool phone. Thread sweep and gotchas: [docs/device.md](../docs/device.md)."]
    L += ["", "## Exact match by test slice", "", "| Model | Decoding | " + " | ".join(TAGS) + " |", "|---|---|" + "---|" * len(TAGS)]
    for s in scores:
        L.append(f"| {s['model']} | {s['mode']} | " + " | ".join(f"{s['per_tag'].get(t, 0):.0f}%" for t in TAGS) + " |")

    intents = sorted({i for s in scores for i in s["per_intent_f1"]})
    L += ["", "## Per-intent F1 (intent classification)", "", "| Intent | " + " | ".join(f"{s['model']} {s['mode'][:5]}" for s in scores) + " |",
          "|---|" + "---|" * len(scores)]
    for i in intents:
        L.append(f"| {i} | " + " | ".join(f"{s['per_intent_f1'].get(i, 0):.0f}" for s in scores) + " |")

    labels = intents + (["INVALID"] if any(p == "INVALID" for _, p in best["confusion"]) else [])
    L += ["", f"## Confusion matrix - best run ({best['model']}, {best['mode']})", "", "Rows = expected, columns = predicted.", "",
          "| | " + " | ".join(l[:8] for l in labels) + " |", "|---|" + "---|" * len(labels)]
    for e in intents:
        L.append(f"| {e} | " + " | ".join(str(best["confusion"].get((e, p), "")) for p in labels) + " |")

    L += ["", f"## Failure sample - best run ({len(best['failures'])} failures)", "", "| Input | Expected | Got |", "|---|---|---|"]
    for r in best["failures"][:25]:
        got = json.dumps(r["parsed"], ensure_ascii=False) if r.get("parsed") else f"INVALID: {r['text'][:80]!r}"
        L.append(f"| {r['input']} | `{json.dumps(r['expected'], ensure_ascii=False)}` | `{got}` |")

    out = ROOT / "results" / "baseline.md"
    out.write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L[:4 + len(scores) + 2]))
    print(f"\nWrote {out}")


if __name__ == "__main__":
    main()
