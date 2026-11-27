"""Compare fine-tuned vs base models on the phone and write results/finetuned.md.

Reads every on-device run in results/raw/*.json (written by app/src/eval.ts). For an `auto` run (free decoding, then
one grammar-constrained retry when the answer fails validation) it also derives a `free*` variant: rows that were
retried are re-scored from the first, free answer (`firstText`). If the GPU-side
evaluations from train/ are in runs/ (or $RUNS_DIR), the fine-tuned models are also checked against llama-server on
the PC.

    python eval/compare.py
"""
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "schema")]
from score import RAW, RETIRED_TAGS, ROOT, SET_NAMES, exact, pctl, score, slots  # noqa: E402
from build import load_spec, validate  # noqa: E402

SPEC = load_spec()
OUT = ROOT / "results" / "finetuned.md"
LOG = ROOT / "results" / "run_evals.log"
PC_RUNS = Path(os.environ.get("RUNS_DIR", ROOT / "runs"))
PC_RUN_NAMES = {"qwen2.5-0.5b-ft": "qwen25-main", "qwen3-0.6b-ft": "qwen3-main"}
BASE_OF = {"qwen2.5-0.5b-ft": "qwen2.5-0.5b", "qwen3-0.6b-ft": "qwen3-0.6b"}
SETS = list(SET_NAMES)  # v1, hard
LAT_BUCKETS = [(0, 1000, "<1 s"), (1000, 2000, "1-2 s"), (2000, 3000, "2-3 s"), (3000, 5000, "3-5 s"),
               (5000, 10000, "5-10 s"), (10000, 10**9, ">10 s")]


def extract(text):
    i = (text or "").find("{")
    if i < 0:
        return None
    try:
        return json.JSONDecoder().raw_decode(text[i:])[0]
    except ValueError:
        return None


def free_from_auto(run):
    rows = []
    for r in run["rows"]:
        if r.get("retried"):
            obj = extract(r.get("firstText"))
            errs = ["no JSON"] if obj is None else validate(obj, SPEC)
            r = {**r, "text": r.get("firstText") or "", "jsonOk": obj is not None, "parsed": None if errs else obj, "retried": False}
        rows.append(r)
    return {**run, "summary": {**run["summary"], "mode": "free*"}, "rows": rows}


def label(s):
    return f"{s['model']} {s['mode']}"


def same(a, b):
    """Two predictions agree (intent + normalized entities; unknown compares intent only)."""
    if not a or not b:
        return not a and not b
    return a["intent"] == b["intent"] and slots(a) == slots(b)


def retry_rate(run, sets=None):
    rows = [r for r in run["rows"] if sets is None or r.get("set") in sets]
    return 100 * sum(bool(r.get("retried")) for r in rows) / len(rows) if rows else 0


def pc(s, key="exact"):
    return f"{s[key]:.1f}%" if s else "-"


def md_table(header, rows):
    return ["| " + " | ".join(header) + " |", "|" + "---|" * len(header)] + ["| " + " | ".join(map(str, r)) + " |" for r in rows]


def main():
    files = sorted(RAW.glob("*.json"))
    if not files:
        sys.exit(f"No result files in {RAW}")
    runs = [json.loads(f.read_text(encoding="utf-8")) for f in files]
    runs += [free_from_auto(r) for r in runs if r["summary"]["mode"] == "auto"]
    ft_first = lambda r: (not r["summary"]["model"].endswith("-ft"), r["summary"]["model"], {"auto": 0, "free*": 1}.get(r["summary"]["mode"], 2))
    runs.sort(key=ft_first)
    both = [score(r) for r in runs]
    per_set = {s: [score(r, {s}) for r in runs] for s in SETS}
    device = runs[0]["meta"].get("device", {})
    created = min(r["meta"]["createdAt"] for r in runs)[:10]

    L = ["# TinyIntent on the phone: fine-tuned vs base", ""]
    L.append(f"Device: Samsung Galaxy A32 4G (Helio G80, CPU only, 6 threads), Android {device.get('Release', '?')}. Run on {created}. "
             "Q4_K_M GGUF via llama.rn, greedy decoding, warm prompt cache. Test v1 (131) + test hard (211) English commands.")
    L += ["", "- **-ft** models: fine-tuned with LoRA, short `finetune_system` prompt, no few-shot examples.",
          "- **base** models: long system prompt + 12 few-shot examples (the baseline setup).",
          "- **auto**: free decoding, retried once with grammar-constrained decoding when the answer fails schema validation. "
          "**free\\***: the same run scored on the first (free) answer only, so its latency is the auto latency.",
          "- **Exact match**: intent and all entities correct after normalization; for `unknown` only the intent is compared.",
          "- **Conditions**: phone on AC power, unlocked, app in front, exempt from battery optimization; scripts/run_evals.sh waits "
          "for the battery to drop below 37 C before each run. Android thermal status still reached 3 (severe) during the fine-tuned runs "
          "(see the run log at the end), so latencies are somewhat pessimistic; single commands on a cool phone took 1.0-1.4 s. "
          "Load 0.0 s means the model was already in memory."]

    # 1. Headline matrix
    L += ["", "## 1. Evaluation matrix", ""]
    head = ["Model", "Decoding", "Exact v1", "Exact hard", "**Exact both**", "Intent acc", "Schema-valid", "Slot F1",
            "Retries", "p50", "p95", "Gen tok/s", "Load", "Size"]
    rows = []
    for r, s in zip(runs, both):
        v1, hd = (per_set[k][runs.index(r)] for k in SETS)
        rows.append([s["model"], s["mode"], pc(v1), pc(hd), f"**{s['exact']:.1f}%**",
                     f"{s['intent']:.1f}%", f"{s['valid']:.1f}%", f"{s['slot_f1']:.1f}",
                     f"{retry_rate(r):.1f}%" if s["mode"] == "auto" else "-",
                     f"{s['p50'] / 1000:.2f} s", f"{s['p95'] / 1000:.2f} s", f"{s['gen_tps']:.1f}", f"{s['load_s']:.1f} s", f"{s['size_mb']:.0f} MB"])
    L += md_table(head, rows)

    # 2. Gain from fine-tuning
    by = {(s["model"], s["mode"]): (r, s) for r, s in zip(runs, both)}
    gains = []
    for ft, base in BASE_OF.items():
        a = by.get((ft, "auto")) or by.get((ft, "free"))
        b = by.get((base, "free"))
        if not a or not b:
            continue
        sa, sb = a[1], b[1]
        sets_a = {k: per_set[k][runs.index(a[0])] for k in SETS}
        sets_b = {k: per_set[k][runs.index(b[0])] for k in SETS}
        gains.append([f"{ft} {sa['mode']} vs {base} free",
                      f"{pc(sets_b['v1'])} -> {pc(sets_a['v1'])}",
                      f"{pc(sets_b['hard'])} -> {pc(sets_a['hard'])}",
                      f"{sb['exact']:.1f} -> **{sa['exact']:.1f}** (+{sa['exact'] - sb['exact']:.1f})",
                      f"{sb['p50'] / 1000:.2f} -> {sa['p50'] / 1000:.2f} s ({sb['p50'] / max(1, sa['p50']):.1f}x faster)",
                      f"{sb['prompt_p50']} -> {sa['prompt_p50']}"])
    if gains:
        L += ["", "## 2. Gain from fine-tuning (same base model)", ""]
        L += md_table(["Pair", "Exact v1", "Exact hard", "Exact both", "p50 latency", "New prompt tokens p50"], gains)

    # 3. Phone vs PC
    srv_rows = []
    for model, d in PC_RUN_NAMES.items():
        f = PC_RUNS / d / "eval-gguf-Q4_K_M-free.json"
        mine = by.get((model, "free*")) or by.get((model, "free"))
        if not f.exists() or not mine:
            continue
        srv = {r["input"]: r for r in json.loads(f.read_text(encoding="utf-8"))["rows"] if r.get("set") in SETS}
        phone = [r for r in mine[0]["rows"] if r["input"] in srv]
        diff = [r for r in phone if not same(r.get("parsed"), srv[r["input"]].get("parsed"))]
        srv_exact = 100 * sum(exact(srv[r["input"]].get("parsed"), r["expected"]) for r in phone) / len(phone)
        ph_exact = 100 * sum(exact(r.get("parsed"), r["expected"]) for r in phone) / len(phone)
        srv_rows.append([model, len(phone), f"{srv_exact:.1f}%", f"{ph_exact:.1f}%", len(diff),
                         "; ".join(f"`{r['input']}`" for r in diff[:5]) or "-"])
    if srv_rows:
        L += ["", "## 3. Phone vs PC (same Q4_K_M file, free decoding)", "",
              "Checks that llama.rn on the phone with the app's prompt reproduces llama-server's results on the PC.", ""]
        L += md_table(["Model", "Commands", "PC exact", "Phone exact", "Different answers", "Examples"], srv_rows)

    # 4. Exact match by slice and set
    tags = sorted({r["tag"] for run in runs for r in run["rows"]} - RETIRED_TAGS)
    L += ["", "## 4. Exact match by test slice", ""]
    for k in SETS:
        n_tag = Counter(r["tag"] for r in runs[0]["rows"] if r.get("set") == k)
        L += [f"**{SET_NAMES[k]}**", ""]
        L += md_table(["Model", "Decoding"] + [f"{t} (n={n_tag[t]})" for t in tags],
                      [[s["model"], s["mode"]] + [f"{s['per_tag'][t]:.0f}%" if t in s["per_tag"] else "-" for t in tags] for s in per_set[k] if s])
        L.append("")

    # 5. Per-intent F1
    intents = list(SPEC["intents"])
    L += ["## 5. Per-intent F1 (intent classification, both sets)", ""]
    L += md_table(["Intent"] + [label(s) for s in both],
                  [[i] + [f"{s['per_intent_f1'].get(i, 0):.0f}" for s in both] for i in intents])

    # 6. Latency distribution
    L += ["", "## 6. Latency distribution (end to end, per command)", ""]
    lat_rows = []
    for r, s in zip(runs, both):
        if s["mode"] == "free*":
            continue
        lat = [x["latencyMs"] for x in r["rows"]]
        lat_rows.append([label(s)] + [f"{100 * sum(lo <= v < hi for v in lat) / len(lat):.0f}%" for lo, hi, _ in LAT_BUCKETS]
                        + [f"{pctl(lat, 0.9) / 1000:.2f} s", f"{max(lat) / 1000:.1f} s"])
    L += md_table(["Run"] + [b[2] for b in LAT_BUCKETS] + ["p90", "max"], lat_rows)

    # 7. Confusion matrices
    def confusion(s, title):
        labels = intents + (["INVALID"] if any(p == "INVALID" for _, p in s["confusion"]) else [])
        short = lambda x: re.sub(r"^(create_|open_|set_|send_|call_|play_)", "", x)[:9]
        out = ["", f"## {title}: {label(s)}", "", "Rows = expected, columns = predicted. Off-diagonal cells are intent errors.", ""]
        out += md_table([""] + [short(l) for l in labels],
                        [[e] + [(f"**{c}**" if e == p else str(c)) if (c := s["confusion"].get((e, p))) else "" for p in labels] for e in intents])
        return out

    best_ft = max((s for s in both if s["model"].endswith("-ft") and s["mode"] != "free*"), key=lambda s: s["exact"], default=None)
    best_base = max((s for s in both if not s["model"].endswith("-ft")), key=lambda s: s["exact"], default=None)
    if best_ft:
        L += confusion(best_ft, "7. Confusion matrix, best fine-tuned run")
    if best_base:
        L += confusion(best_base, "8. Confusion matrix, best base run")

    # 9. Failures of fine-tuned runs
    for r, s in zip(runs, both):
        if not s["model"].endswith("-ft") or s["mode"] == "free*":
            continue
        L += ["", f"## Failures: {label(s)} ({len(s['failures'])} of {s['n']})", ""]
        L += md_table(["Set", "Tag", "Input", "Expected", "Got"],
                      [[f.get("set"), f["tag"], f["input"], f"`{json.dumps(f['expected'], ensure_ascii=False)}`",
                        f"`{json.dumps(f['parsed'], ensure_ascii=False)}`" if f.get("parsed") else f"INVALID `{f['text'][:60]}`"]
                       for f in s["failures"]])
        retried = [x for x in r["rows"] if x.get("retried")]
        if retried:
            L += ["", f"Retried with grammar ({len(retried)}):", ""]
            L += [f"- `{x['input']}`: free `{(x.get('firstText') or '')[:80]}` -> {'ok' if x.get('parsed') else 'still invalid'}" for x in retried]

    if LOG.exists():
        L += ["", "## Run log (battery temperature in 0.1 C, Android thermal status)", "", "```"]
        L += [l for l in LOG.read_text(encoding="utf-8").splitlines() if l.strip()][-40:] + ["```"]

    OUT.write_text("\n".join(L) + "\n", encoding="utf-8")
    print("\n".join(L[:30]))
    print(f"\nWrote {OUT}")


if __name__ == "__main__":
    main()
