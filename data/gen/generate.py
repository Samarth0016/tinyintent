"""Generate TinyIntent fine-tuning data (English).

    python data/gen/generate.py [--seed 7]

Writes data/train.jsonl, data/val.jsonl, data/pilot.jsonl (raw), data/finetune/{train,val,pilot}.jsonl
(chat format), data/audit_sample.jsonl and data/stats.md.

Labels are built from the template + slot values: numbers and times are computed in code, copied spans are
taken from the rendered text, and every example is checked with schema/build.py validate(). Anything that
duplicates or nearly duplicates a held-out test case (data/test.jsonl, data/test_hard.jsonl) is dropped.
"""
import argparse
import difflib
import json
import math
import random
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE), str(ROOT / "schema")]

from build import load_spec, load_tests, norm_text, validate  # noqa: E402
from slots import Part, strip_det  # noqa: E402
from templates import TARGETS, TEMPLATES, UNKNOWN, UNKNOWN_TARGETS, FILL, gibberish  # noqa: E402

DATA = ROOT / "data"
SLOT_RE = re.compile(r"\{(\w+)\}")
PREFIXES = ["please ", "hey, ", "hey ", "ok, ", "can you ", "could you ", "would you ", "can you please ",
            "could you please ", "i want you to ", "quickly ", "hi, ", "okay ", "hey can you ", "go ahead and ",
            "i need you to "]
SUFFIX_W = [" please", " now", " for me", " right now", " thanks", " quickly", " asap", " pls"]
SUFFIX_S = [" please", " now", " thanks", " pls"]
SUFFIX_POLITE = [" please", " thanks", " pls"]  # after a time/date: "at 5 pm now" reads wrong
STYLES = ["lower", "asis", "sentence", "speech"], [0.45, 0.25, 0.15, 0.15]
P_PREFIX, P_SUFFIX, P_TYPO, P_PUNCT = 0.3, 0.25, 0.10, 0.08
VAL_FRAC, PILOT_SIZE, AUDIT_SIZE = 0.05, 2000, 200

MISSPELL = {
    "remind": ["remnd", "remid", "rmind"], "reminder": ["remider", "reminer"], "alarm": ["alrm", "alram", "alarn"],
    "timer": ["timr", "timmer", "tmer"], "minutes": ["minuts", "mintues", "minits"], "minute": ["minut", "mintue"],
    "seconds": ["secnds", "seconsd"], "hours": ["hous", "hrs"], "hour": ["hr", "huor"], "message": ["mesage", "msg"],
    "whatsapp": ["whatsap", "watsapp", "whatapp"], "spotify": ["spotfy", "spotifiy"], "youtube": ["youtub", "yutube"],
    "flashlight": ["flashlite", "flashligth"], "torch": ["torh", "tourch"], "volume": ["volum", "volumn"],
    "bluetooth": ["bluetoth", "blutooth"], "settings": ["setings", "settigns"], "navigate": ["navigat", "navigte"],
    "directions": ["directons", "drections"], "search": ["serch", "seach", "saerch"], "call": ["cal", "caal"],
    "play": ["ply", "paly"], "open": ["opn", "oepn"], "please": ["pls", "plz", "pleas"],
    "tomorrow": ["tomorow", "tmrw", "tommorow"], "text": ["txt", "tetx"], "note": ["nte", "noet"],
    "send": ["snd", "sned"], "turn": ["trun", "tun"], "launch": ["lauch", "lanch"], "brightness": ["brightnes"],
    "notifications": ["notifcations", "notificatons"], "location": ["locaton", "loction"], "camera": ["camra"],
    "calculator": ["calculater", "calcualtor"], "instagram": ["instagarm", "instgram"], "gmail": ["gmial", "gamil"],
    "netflix": ["netflx", "neflix"], "wake": ["wkae", "wak"], "start": ["strat", "satrt"], "set": ["st", "sett"],
}
UNIT_WORDS = {"minutes", "minute", "seconds", "second", "hours", "hour", "mins", "tomorrow"}
ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
NEIGHBORS = {c: "".join(row[j] for j in (i - 1, i + 1) if 0 <= j < len(row)) for row in ROWS for i, c in enumerate(row)}
PUNCT_RE = re.compile(r"[,!?;\"]")
COLON_RE = re.compile(r"(?<!\d):|:(?!\d)")


# ---------------------------------------------------------------- rendering
def misspell(word, rng):
    low = word.lower()
    if low in MISSPELL and rng.random() < 0.7:
        new = rng.choice(MISSPELL[low])
    elif len(low) >= 4:
        i, op = rng.randrange(1, len(low) - 1), rng.random()
        if op < 0.3:
            new = low[:i] + low[i + 1:]
        elif op < 0.55:
            new = low[:i] + low[i + 1] + low[i] + low[i + 2:]
        elif op < 0.75:
            new = low[:i] + low[i] + low[i:]
        else:
            new = low[:i] + rng.choice(NEIGHBORS.get(low[i], low[i])) + low[i + 1:]
    else:
        return word
    return new[:1].upper() + new[1:] if word[:1].isupper() else new


def apply_typo(parts, rng):
    cands = []
    for pi, p in enumerate(parts):
        if not p.typo:
            continue
        for m in re.finditer(r"[A-Za-z]+", p.text):
            w = m.group(0).lower()
            if (p.typo == "units" and w not in UNIT_WORDS) or (len(w) < 4 and w not in MISSPELL):
                continue
            cands.append((pi, m.start(), m.end()))
    if not cands:
        return False
    pi, s, e = rng.choice(cands)
    old = parts[pi].text[s:e]
    new = misspell(old, rng)
    if new.lower() == old.lower():
        return False
    parts[pi].text = parts[pi].text[:s] + new + parts[pi].text[e:]
    return True


def apply_style(parts, style):
    if style in ("lower", "speech"):
        for p in parts:
            p.text = p.text.lower()
    elif style == "sentence":
        first = next((p for p in parts if p.text.strip()), None)
        if first:
            i = len(first.text) - len(first.text.lstrip())
            if first.text[i:i + 1].isalpha():
                first.text = first.text[:i] + first.text[i].upper() + first.text[i + 1:]
    if style == "speech":  # what a speech recognizer would emit: no commas / question marks / colons
        for p in parts:
            if not p.numeric:
                p.text = COLON_RE.sub("", PUNCT_RE.sub("", p.text))
                if p.copy:
                    p.text = p.text.rstrip(".")


def render(tmpl, rng):
    parts, pos = [], 0
    for m in SLOT_RE.finditer(tmpl.text):
        if m.start() > pos:
            parts.append(Part(tmpl.text[pos:m.start()], typo="any"))
        parts.append(FILL[m.group(1)](rng))
        pos = m.end()
    if pos < len(tmpl.text):
        parts.append(Part(tmpl.text[pos:], typo="any"))
    prefixed = tmpl.wrap in ("W", "P") and rng.random() < P_PREFIX
    if prefixed:
        parts.insert(0, Part(rng.choice(PREFIXES), typo="any"))
    suffixed = parts[-1].copy is None and tmpl.wrap in ("W", "S") and rng.random() < P_SUFFIX
    if suffixed:
        timed = any(k in parts[-1].entities for k in ("time", "date", "days", "after_seconds"))
        pool = SUFFIX_POLITE if timed else SUFFIX_W if tmpl.wrap == "W" else SUFFIX_S
        parts.append(Part(rng.choice(pool), typo="any"))
    typoed = rng.random() < P_TYPO and apply_typo(parts, rng)
    style = rng.choices(*STYLES)[0]
    apply_style(parts, style)
    if style != "speech" and parts[-1].copy is None and not parts[-1].text.endswith(".") and rng.random() < P_PUNCT:
        parts[-1].text += rng.choice([".", ".", "!"])
    text = re.sub(r"\s+", " ", "".join(p.text for p in parts)).strip()
    ents = dict(tmpl.ents)
    for p in parts:
        ents.update(p.entities)
        if p.copy:
            v = re.sub(r"\s+", " ", p.text).strip()
            ents[p.copy] = strip_det(v) if p.strip else v
    meta = {"tag": "typo" if typoed else tmpl.tag, "style": style, "prefix": prefixed, "suffix": suffixed}
    return text, ents, meta


# ---------------------------------------------------------------- leakage
def _wrap_norms(xs):
    return sorted({norm_text(x) for x in xs}, key=len, reverse=True)


PRE_N, SUF_N = _wrap_norms(PREFIXES), _wrap_norms(SUFFIX_W + SUFFIX_S)


def core(s):
    """Normalized text with politeness wrappers removed, so 'please take me home' == 'take me home'."""
    t, changed = norm_text(s), True
    while changed:
        changed = False
        for p in PRE_N:
            if t.startswith(p + " "):
                t, changed = t[len(p) + 1:], True
        for p in SUF_N:
            if t.endswith(" " + p):
                t, changed = t[:-len(p) - 1], True
    return t


class LeakIndex:
    def __init__(self, tests):
        self.cores = [core(t["input"]) for t in tests]
        self.exact = set(self.cores) | {norm_text(t["input"]) for t in tests}
        self.toks = [set(c.split()) for c in self.cores]

    def leaks(self, text):
        c = core(text)
        if c in self.exact or norm_text(text) in self.exact:
            return True
        ct = set(c.split())
        for tc, tt in zip(self.cores, self.toks):
            if len(ct & tt) / len(ct | tt) >= 0.85:
                return True
            if abs(len(c) - len(tc)) <= 3 and difflib.SequenceMatcher(None, c, tc).ratio() >= 0.92:
                return True
        return False


# ---------------------------------------------------------------- generation
def label_key(output):
    """Label identity ignoring case / punctuation of copied text (those just follow the input's spelling)."""
    return json.dumps({k: norm_text(v) if isinstance(v, str) else v for k, v in output["entities"].items()},
                      sort_keys=True) + output["intent"]


def ordered(intent, ents, spec):
    keys = list(spec["intents"][intent]["entities"])
    extra = set(ents) - set(keys)
    if extra:
        raise ValueError(f"{intent}: unexpected entities {extra}")
    return {k: ents[k] for k in keys if k in ents}


def fill_bucket(bucket, intent, templates, total, rng, spec, seen, conflicts, leak, report):
    out, used, attempts = [], Counter(), 0
    n_t = len(templates) if templates else 1
    cap = max(4, math.ceil(3 * total / n_t))
    weights = [t.w for t in templates] if templates else None
    while len(out) < total and attempts < total * 80:
        attempts += 1
        if templates is None:  # gibberish
            i, text, ents = 0, gibberish(rng), {"reason": "gibberish"}
            meta = {"tag": "oos", "style": "lower", "prefix": False, "suffix": False}
        else:
            i = rng.choices(range(n_t), weights)[0]
            if used[i] >= cap:
                continue
            text, ents, meta = render(templates[i], rng)
        output = {"intent": intent, "entities": ordered(intent, ents, spec)}
        if errs := validate(output, spec):
            raise ValueError(f"{bucket}: {templates[i].text!r} -> {text!r} gave invalid {output}: {errs}")
        key = norm_text(text)
        if not key:
            continue
        if key in seen:
            if label_key(seen[key]) != label_key(output):
                conflicts[key].append(output)
            report["duplicates"] += 1
            continue
        if leak.leaks(text):
            report["leaks"] += 1
            report["leak_examples"].append(text)
            continue
        seen[key] = output
        used[i] += 1
        out.append({"input": text, "output": output, "tag": meta["tag"], "source": f"{bucket}:{i}", "_meta": meta})
    if len(out) < total:
        print(f"WARNING {bucket}: only {len(out)}/{total} unique examples")
    report["templates"][bucket] = (len(used), n_t)
    return out


def stratified(rows, n, rng):
    by = defaultdict(list)
    for r in rows:
        by[r["output"]["intent"]].append(r)
    picked = []
    for intent, rs in by.items():
        picked += rng.sample(rs, max(1, round(n * len(rs) / len(rows))))
    rng.shuffle(picked)
    return picked[:n]


def chat(row, system):
    return {"messages": [{"role": "system", "content": system}, {"role": "user", "content": row["input"]},
                         {"role": "assistant", "content": json.dumps(row["output"], ensure_ascii=False, separators=(",", ":"))}]}


def write_jsonl(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")


def stats_md(train, val, pilot, spec, report, conflicts):
    L = ["# Training data stats", "", f"Generated by `data/gen/generate.py --seed {report['seed']}`. "
         f"train **{len(train)}**, val **{len(val)}**, pilot **{len(pilot)}** (stratified subset of train).", "",
         f"Dropped: {report['leaks']} near-duplicates of test cases, {report['duplicates']} duplicates, "
         f"{len(conflicts)} conflicting inputs (same text, different label).", ""]
    by = defaultdict(list)
    for r in train:
        by[r["output"]["intent"]].append(r)
    L += ["| Intent | Train | Val | Templates used | Typo | Paraphrase | No optional entity | Optional entity coverage |",
          "|---|---|---|---|---|---|---|---|"]
    val_n = Counter(r["output"]["intent"] for r in val)
    for intent in spec["intents"]:
        rs = by[intent]
        if not rs:
            continue
        opt = [k for k, e in spec["intents"][intent]["entities"].items() if not e.get("required")]
        cov = ", ".join(f"{k} {100 * sum(k in r['output']['entities'] for r in rs) / len(rs):.0f}%" for k in opt) or "-"
        none = f"{100 * sum(not any(k in r['output']['entities'] for k in opt) for r in rs) / len(rs):.0f}%" if opt else "-"
        buckets = [b for b in report["templates"] if b == intent or (intent == "unknown" and b in UNKNOWN)]
        used = sum(report["templates"][b][0] for b in buckets)
        total = sum(report["templates"][b][1] for b in buckets)
        pct = lambda f: f"{100 * sum(f(r) for r in rs) / len(rs):.0f}%"
        L.append(f"| {intent} | {len(rs)} | {val_n[intent]} | {used}/{total} | {pct(lambda r: r['tag'] == 'typo')} | "
                 f"{pct(lambda r: r['tag'] == 'paraphrase')} | {none} | {cov} |")
    reasons = Counter(r["output"]["entities"]["reason"] for r in train if r["output"]["intent"] == "unknown")
    L += ["", "Unknown reasons: " + ", ".join(f"{k} {v}" for k, v in reasons.most_common()), ""]
    tags = Counter(r["tag"] for r in train)
    styles = Counter(r["_meta"]["style"] for r in train)
    L += ["Tags: " + ", ".join(f"{k} {100 * v / len(train):.0f}%" for k, v in tags.most_common()),
          "", "Styles: " + ", ".join(f"{k} {100 * v / len(train):.0f}%" for k, v in styles.most_common()),
          "", f"Wrapped: prefix {100 * sum(r['_meta']['prefix'] for r in train) / len(train):.0f}%, "
              f"suffix {100 * sum(r['_meta']['suffix'] for r in train) / len(train):.0f}%",
          "", f"Average input length: {sum(len(r['input'].split()) for r in train) / len(train):.1f} words", ""]
    if conflicts:
        L += ["Conflicts (dropped):", ""] + [f"- `{k}`" for k in list(conflicts)[:20]] + [""]
    L += ["Sample of dropped test near-duplicates:", ""] + [f"- `{t}`" for t in report["leak_examples"][:15]]
    return "\n".join(L) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()
    rng = random.Random(args.seed)
    spec = load_spec()
    leak = LeakIndex(load_tests())
    seen, conflicts = {}, defaultdict(list)
    report = {"seed": args.seed, "leaks": 0, "duplicates": 0, "leak_examples": [], "templates": {}}

    jobs = [(intent, intent, TEMPLATES[intent], n) for intent, n in TARGETS.items()]
    jobs += [(b, "unknown", UNKNOWN[b], n) for b, n in UNKNOWN_TARGETS.items()]
    train, val = [], []
    for bucket, intent, templates, n in jobs:
        n_val = max(1, round(n * VAL_FRAC))
        rows = fill_bucket(bucket, intent, templates, n + n_val, rng, spec, seen, conflicts, leak, report)
        rng.shuffle(rows)
        val += rows[:n_val]
        train += rows[n_val:]
    bad = set(conflicts)
    train = [r for r in train if norm_text(r["input"]) not in bad]
    val = [r for r in val if norm_text(r["input"]) not in bad]
    rng.shuffle(train)
    rng.shuffle(val)
    pilot = stratified(train, PILOT_SIZE, rng)
    audit = rng.sample(train, AUDIT_SIZE)

    (DATA / "stats.md").write_text(stats_md(train, val, pilot, spec, report, conflicts), encoding="utf-8")
    clean = lambda rows: [{k: v for k, v in r.items() if k != "_meta"} for r in rows]
    system = spec["finetune_system"]
    for name, rows in (("train", train), ("val", val), ("pilot", pilot)):
        write_jsonl(DATA / f"{name}.jsonl", clean(rows))
        write_jsonl(DATA / "finetune" / f"{name}.jsonl", [chat(r, system) for r in rows])
    write_jsonl(DATA / "audit_sample.jsonl", clean(audit))
    print(f"train {len(train)}  val {len(val)}  pilot {len(pilot)}  leaks dropped {report['leaks']}  "
          f"duplicates {report['duplicates']}  conflicts {len(conflicts)}")
    for k in list(conflicts)[:10]:
        print("  conflict:", k, seen[k], conflicts[k][:1])


if __name__ == "__main__":
    main()
