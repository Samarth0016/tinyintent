"""Table of eval results: python report.py RUNS_DIR [--failures EVAL.json]"""
import argparse
import json
from pathlib import Path

from common import exact

TAGS = ["basic", "paraphrase", "typo", "ambiguous", "oos"]

p = argparse.ArgumentParser()
p.add_argument("runs")
p.add_argument("--failures", help="print the test failures of one eval file")
a = p.parse_args()

L = ["| Eval | val exact | v1 valid | v1 intent | v1 exact | v1 slot F1 | hard valid | hard exact | hard slot F1 | "
     "test exact | gen tok | " + " | ".join(TAGS) + " |", "|---" * (11 + len(TAGS)) + "|"]
for f in sorted(Path(a.runs).glob("**/eval-*.json")):
    s = json.loads(f.read_text())["summary"]
    g = lambda k, m: f"{s[k][m]:.1f}" if k in s else "-"
    tags = s.get("test", {}).get("per_tag", {})
    L.append(f"| {f.parent.name}/{f.stem[5:]} | {g('val', 'exact')} | {g('v1', 'valid')} | {g('v1', 'intent')} | "
             f"**{g('v1', 'exact')}** | {g('v1', 'slot_f1')} | {g('hard', 'valid')} | **{g('hard', 'exact')}** | "
             f"{g('hard', 'slot_f1')} | {g('test', 'exact')} | {g('test', 'gen_tokens')} | "
             + " | ".join(f"{tags[t]:.0f}" if t in tags else "-" for t in TAGS) + " |")
print("\n".join(L))

if a.failures:
    rows = json.loads(Path(a.failures).read_text())["rows"]
    bad = [r for r in rows if r["set"] != "val" and not exact(r["parsed"], r["expected"])]
    print(f"\n{len(bad)} test failures in {a.failures}\n")
    for r in bad:
        got = json.dumps(r["parsed"], separators=(",", ":")) if r["parsed"] else f"INVALID {r['text'][:100]!r} {r['errors'][:2]}"
        print(f"[{r['set']}/{r['tag']}] {r['input']}\n   exp {json.dumps(r['expected'], separators=(',', ':'))}\n   got {got}")
