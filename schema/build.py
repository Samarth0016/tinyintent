"""Generate app assets from schema/intents.json and validate the test sets (data/test.jsonl, data/test_hard.jsonl).

Outputs (app/src/generated/):
  prompt.json        base-model system prompt + few-shot chat turns, and the short fine-tune system prompt
  output.schema.json JSON Schema used for grammar-constrained decoding
  intents.json       copy of the schema for runtime validation
  testset.json       test cases (with their "set") bundled into the app for on-device eval
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "src" / "generated"
TIME_RE = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"
MAX_STR = 100


def entity_schema(e):
    t = e["type"]
    if t == "integer":
        return {"type": "integer", "minimum": e["minimum"], "maximum": e["maximum"]}
    if t == "time":
        return {"type": "string", "pattern": TIME_RE}
    if t == "enum":
        return {"type": "string", "enum": e["values"]}
    if t == "array":
        return {"type": "array", "items": {"type": "string", "enum": e["items"]}, "minItems": 1, "maxItems": len(e["items"])}
    return {"type": "string", "minLength": 1, "maxLength": MAX_STR}


def output_schema(spec):
    variants = []
    for name, it in spec["intents"].items():
        ents = it["entities"]
        variants.append({
            "type": "object",
            "properties": {
                "intent": {"const": name},
                "entities": {
                    "type": "object",
                    "properties": {k: entity_schema(v) for k, v in ents.items()},
                    "required": [k for k, v in ents.items() if v.get("required")],
                    "additionalProperties": False,
                },
            },
            "required": ["intent", "entities"],
            "additionalProperties": False,
        })
    return {"oneOf": variants}


def describe_entity(k, e):
    t = e["type"]
    kind = {"integer": "int", "time": "\"HH:MM\"", "string": "text"}.get(t)
    if t == "enum":
        kind = "|".join(e["values"])
    if t == "array":
        kind = "list of " + "|".join(e["items"])
    s = f"{k}{'*' if e.get('required') else ''} ({kind}"
    if e.get("description"):
        s += f"; {e['description']}"
    return s + ")"


def system_prompt(spec):
    lines = [
        "You turn a phone voice command into JSON. Reply with exactly one JSON object and nothing else:",
        '{"intent": "<intent>", "entities": {...}}',
        "",
        "Intents and their entities (* = required):",
    ]
    for name, it in spec["intents"].items():
        ents = ", ".join(describe_entity(k, e) for k, e in it["entities"].items())
        lines.append(f"- {name}: {it['description']}. {ents}")
    lines += ["", "Rules:"] + [f"- {r}" for r in spec["rules"]]
    return "\n".join(lines)


def validate(obj, spec):
    """Return a list of schema violations (empty list = valid)."""
    if not isinstance(obj, dict) or set(obj) != {"intent", "entities"}:
        return ["top level must be {intent, entities}"]
    it = spec["intents"].get(obj["intent"])
    if it is None:
        return [f"unknown intent {obj['intent']!r}"]
    ents, errs = obj["entities"], []
    if not isinstance(ents, dict):
        return ["entities must be an object"]
    for k, v in ents.items():
        e = it["entities"].get(k)
        if e is None:
            errs.append(f"unexpected entity {k}")
            continue
        t = e["type"]
        ok = {
            "integer": lambda: isinstance(v, int) and not isinstance(v, bool) and e["minimum"] <= v <= e["maximum"],
            "time": lambda: isinstance(v, str) and re.match(TIME_RE, v) is not None,
            "enum": lambda: v in e["values"],
            "array": lambda: isinstance(v, list) and len(v) > 0 and all(x in e["items"] for x in v),
            "string": lambda: isinstance(v, str) and 0 < len(v) <= MAX_STR,
        }[t]()
        if not ok:
            errs.append(f"bad value for {k}: {v!r}")
    errs += [f"missing {k}" for k, e in it["entities"].items() if e.get("required") and k not in ents]
    return errs


TEST_SETS = {"v1": "test.jsonl", "hard": "test_hard.jsonl"}


def load_spec():
    return json.loads((ROOT / "schema" / "intents.json").read_text(encoding="utf-8"))


def read_jsonl(path):
    return [json.loads(l) for l in Path(path).read_text(encoding="utf-8").splitlines() if l.strip()]


def load_tests():
    """All held-out test cases, each tagged with the set it came from."""
    return [{**t, "set": name} for name, file in TEST_SETS.items() for t in read_jsonl(ROOT / "data" / file)]


def norm_text(s):
    """Normalization used for duplicate / leakage checks."""
    return " ".join(re.sub(r"[^a-z0-9' ]+", " ", s.lower()).split())


def main():
    spec = load_spec()
    tests = load_tests()

    failed = False
    for ex in spec["examples"]:
        if errs := validate(ex["output"], spec):
            print("EXAMPLE INVALID:", ex["input"], errs); failed = True
    shot_inputs = {norm_text(ex["input"]) for ex in spec["examples"]}
    seen = set()
    for i, t in enumerate(tests, 1):
        where = f"TEST {t['set']}#{i}"
        if errs := validate(t["expected"], spec):
            print(f"{where} INVALID:", t["input"], errs); failed = True
        key = norm_text(t["input"])
        if key in shot_inputs:
            print(f"{where} LEAKS a few-shot example:", t["input"]); failed = True
        if key in seen:
            print(f"{where} DUPLICATE:", t["input"]); failed = True
        seen.add(key)
    if failed:
        sys.exit(1)

    fewshot = []
    for ex in spec["examples"]:
        fewshot += [{"role": "user", "content": ex["input"]},
                    {"role": "assistant", "content": json.dumps(ex["output"], ensure_ascii=False)}]
    OUT.mkdir(parents=True, exist_ok=True)
    dump = lambda name, obj: (OUT / name).write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    dump("prompt.json", {"system": system_prompt(spec), "fewshot": fewshot, "finetune_system": spec["finetune_system"]})
    dump("output.schema.json", output_schema(spec))
    dump("intents.json", spec)
    dump("testset.json", tests)

    print(f"OK: {len(spec['intents'])} intents, {len(spec['examples'])} few-shot, {len(tests)} tests")
    for name in TEST_SETS:
        counts = {}
        for t in tests:
            if t["set"] == name:
                counts[t["expected"]["intent"]] = counts.get(t["expected"]["intent"], 0) + 1
        print(f"  {name} ({sum(counts.values())}):", counts)


if __name__ == "__main__":
    main()
