"""Independent re-parse of generated numbers/times/dates to catch generator bugs.

    python data/gen/check_slots.py [N]

Samples N surfaces from each slot generator in slots.py, parses them with separate logic and compares.
"""
import random
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import slots as S  # noqa: E402

WORDS = {w: i for i, w in enumerate("zero one two three four five six seven eight nine ten eleven twelve thirteen "
                                     "fourteen fifteen sixteen seventeen eighteen nineteen".split())}
WORDS.update({"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90})
UNITS = {"second": 1, "seconds": 1, "sec": 1, "secs": 1, "minute": 60, "minutes": 60, "min": 60, "mins": 60,
         "hour": 3600, "hours": 3600, "hr": 3600, "hrs": 3600}
DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
          "november", "december"]


def words_to_digits(s):
    toks = s.replace("-", " ").split()
    out, i = [], 0
    while i < len(toks):
        t = toks[i]
        if t in WORDS:
            v = WORDS[t]
            if v >= 20 and i + 1 < len(toks) and toks[i + 1] in WORDS and WORDS[toks[i + 1]] < 10:
                v += WORDS[toks[i + 1]]
                i += 1
            out.append(str(v))
        else:
            out.append(t)
        i += 1
    return " ".join(out)


def parse_duration(s):
    s = words_to_digits(s.lower())
    s = re.sub(r"\ban hour and a half\b", "1.5 hours", s)
    s = re.sub(r"\ba minute and a half\b", "1.5 minutes", s)
    s = re.sub(r"\b(\d+) and a half (\w+)", r"\1.5 \2", s)
    s = re.sub(r"\bhalf an hour\b|\bhalf hour\b", "0.5 hours", s)
    s = re.sub(r"\bhalf a minute\b", "0.5 minutes", s)
    s = re.sub(r"\b3 quarters of an hour\b", "0.75 hours", s)
    s = re.sub(r"\b(a )?quarter of an hour\b", "0.25 hours", s)
    s = re.sub(r"\ba couple of\b", "2", s)
    s = re.sub(r"\b(a|an) (second|minute|hour)\b", r"1 \2", s)
    total, found = 0.0, False
    for n, u in re.findall(r"(\d+(?:\.\d+)?) (\w+)", s):
        if u in UNITS:
            total += float(n) * UNITS[u]
            found = True
    assert found, s
    return round(total)


def parse_clock(s, default_pm=None):
    s = s.lower().strip()
    if s in ("noon", "midday", "12 noon"):
        return "12:00"
    if s == "midnight":
        return "00:00"
    pm = None
    for suf, is_pm in ((" in the morning", False), (" in the afternoon", True), (" in the evening", True),
                       (" at night", True), ("a.m.", False), ("p.m.", True), ("am", False), ("pm", True)):
        if s.endswith(suf):
            s, pm = s[: -len(suf)].strip(), is_pm
            break
    s = words_to_digits(s).replace("o'clock", "").strip()
    s = re.sub(r"^(\d+) oh (\d)$", r"\1:0\2", s)
    m = re.fullmatch(r"(half|quarter|10|20) (past|to) (\d+)", s)
    if m:
        h = int(m.group(3))
        mins = {"half": 30, "quarter": 15, "10": 10, "20": 20}[m.group(1)]
        if m.group(2) == "to":
            h, mins = h - 1, 60 - mins
    else:
        m = re.fullmatch(r"(\d+)(?:[:. ](?:0 )?(\d+))?", s)
        assert m, s
        h, mins = int(m.group(1)), int(m.group(2) or 0)
        if pm is None and (h >= 12 or (m.group(1).startswith("0") and len(m.group(1)) == 2)):
            return f"{h:02d}:{mins:02d}"  # 24-hour clock ("12:30" is half past noon)
    if pm is None:
        pm = default_pm if default_pm is not None else False
    H = (h % 12) + (12 if pm else 0)
    return f"{H:02d}:{mins:02d}"


def parse_date(s):
    s = s.lower().replace("on ", "").replace("this ", "").strip()
    if s in ("tomorrow", "tmrw"):
        return "tomorrow"
    if s in ("today", "later today", "sometime today"):
        return "today"
    if s in DAYS:
        return s
    s = s.replace("the ", "").replace(" of", "")
    m = re.fullmatch(r"(\d+)(?:st|nd|rd|th)? (\w+)|(\w+) (\d+)(?:st|nd|rd|th)?", s)
    assert m, s
    day, mon = (m.group(1), m.group(2)) if m.group(1) else (m.group(4), m.group(3))
    mo = next(i for i, name in enumerate(MONTHS) if name.startswith(mon[:3]))
    return f"{mo + 1:02d}-{int(day):02d}"


def parse_date_time(s):
    s = s.lower()
    m = re.fullmatch(r"(?:(tonight|this evening) at (.+))|(?:at (.+) (tonight|this evening))", s)
    if m:
        return {"date": "today", "time": parse_clock(m.group(2) or m.group(3), default_pm=True)}
    m = re.fullmatch(r"(.+) (morning|afternoon|evening|night) at (.+)", s)
    if m:
        return {"date": parse_date(m.group(1)), "time": parse_clock(m.group(3), default_pm=m.group(2) != "morning")}
    m = re.fullmatch(r"at (.+?) (today|tomorrow|tmrw|on .+|this \w+|\w+day)", s)
    if m:
        return {"date": parse_date(m.group(2)), "time": parse_clock(m.group(1))}
    m = re.fullmatch(r"(.+?) at (.+)", s)
    assert m, s
    return {"date": parse_date(m.group(1)), "time": parse_clock(m.group(2))}


def parse_days(s):
    s = s.lower()
    if any(x in s for x in ("every day", "daily", "each day", "everyday", "every single day")):
        return KEYS[:]
    if any(x in s for x in ("weekday", "monday to friday", "monday through friday", "working day")):
        return KEYS[:5]
    if "weekend" in s or s in ("on saturday and sunday", "on saturdays and sundays", "every saturday and sunday"):
        return ["sat", "sun"]
    return [KEYS[i] for i, d in enumerate(DAYS) if d in s]


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
    rng = random.Random(1)
    checks = [
        ("duration", lambda: S.duration(rng), parse_duration),
        ("duration_adj", lambda: S.duration_adj(rng), parse_duration),
        ("after", lambda: S.after_phrase(rng),
         lambda s: parse_duration(re.sub(r"^(in|after) | from now$", "", s))),
        ("clock_bare", lambda: S.clock(rng, True), parse_clock),
        ("clock", lambda: S.clock(rng, False), parse_clock),
        ("digit_clock", lambda: S.digit_clock(rng), parse_clock),
        ("date", lambda: S.date_phrase(rng), parse_date),
        ("date_time", lambda: S.date_time_phrase(rng), parse_date_time),
        ("days", lambda: S.repeat_days(rng), parse_days),
    ]
    bad = 0
    for name, gen, parse in checks:
        errs = []
        for _ in range(n):
            surface, value = gen()
            try:
                got = parse(surface)
            except Exception as e:  # noqa: BLE001
                got = f"PARSE ERROR {e!r}"
            if got != value:
                errs.append((surface, value, got))
        bad += len(errs)
        print(f"{name:12} {n - len(errs)}/{n} ok")
        for e in errs[:8]:
            print("    ", e)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
