"""Slot fillers: each returns a Part (surface text + the entities it implies).

Numbers, times, days and dates are computed here, so labels are correct by construction.
"""
import calendar
from dataclasses import dataclass, field

import vocab as V

DETERMINERS = ("the ", "a ", "an ", "my ", "some ")


@dataclass
class Part:
    text: str
    entities: dict = field(default_factory=dict)  # fixed entity values implied by this part
    copy: str | None = None    # entity whose value is this part's final (transformed) text
    strip: bool = False        # drop one leading determiner from the copied value
    typo: str | None = None    # "any" = typo-able word(s), "units" = only known unit/date words, None = never
    numeric: bool = False      # contains times/numbers: keep its punctuation in speech style


def strip_det(s):
    low = s.lower()
    for d in DETERMINERS:
        if low.startswith(d) and len(s) > len(d):
            return s[len(d):]
    return s


# ---------------------------------------------------------------- numbers
ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen "
        "sixteen seventeen eighteen nineteen").split()
TENS = {2: "twenty", 3: "thirty", 4: "forty", 5: "fifty", 6: "sixty", 7: "seventy", 8: "eighty", 9: "ninety"}


def words(n, rng):
    if n < 20:
        return ONES[n]
    t, o = divmod(n, 10)
    return TENS[t] + ("" if o == 0 else rng.choice([" ", "-"]) + ONES[o])


def num(n, rng, p_words=0.3):
    return words(n, rng) if n < 100 and rng.random() < p_words else str(n)


def a_or_an(word):
    w = word.lower()
    return "an" if (w[:1] and w[:1] in "aeio") or w.startswith(("8", "11", "18", "hour")) else "a"


UNIT = {
    "sec": (1, ["second", "sec"], ["seconds", "secs", "sec"]),
    "min": (60, ["minute", "min"], ["minutes", "mins", "min"]),
    "hour": (3600, ["hour", "hr"], ["hours", "hrs", "hr"]),
}
POOLS = {
    "sec": [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120],
    "min": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 25, 30, 35, 40, 45, 50, 55, 60, 75, 90],
    "hour": [1, 2, 3, 4, 5, 6, 8, 10, 12],
}


def unit_word(unit, n, rng):
    _, sing, plur = UNIT[unit]
    full_p = 0.8
    return (sing[0] if rng.random() < full_p else rng.choice(sing[1:])) if n == 1 else \
        (plur[0] if rng.random() < full_p else rng.choice(plur[1:]))


def one(unit, rng):
    """'a minute' / 'an hour' / 'one minute' / '1 minute'."""
    w = UNIT[unit][1][0]
    return rng.choice([f"{a_or_an(w)} {w}", f"one {w}", f"1 {w}"])


def duration(rng, units=("sec", "min", "hour"), weights=(0.15, 0.6, 0.25)):
    """Returns (surface, seconds)."""
    r = rng.random()
    if r < 0.55:
        unit = rng.choices(units, weights)[0]
        n = rng.choice(POOLS[unit])
        mult = UNIT[unit][0]
        if n == 1:
            return one(unit, rng), mult
        return f"{num(n, rng)} {unit_word(unit, n, rng)}", n * mult
    if r < 0.72:
        opts = [("half an hour", 1800), ("half a minute", 30), ("an hour and a half", 5400),
                ("a minute and a half", 90), ("a quarter of an hour", 900), ("quarter of an hour", 900),
                ("three quarters of an hour", 2700), ("a couple of minutes", 120), ("a couple of hours", 7200),
                ("one and a half hours", 5400), ("1.5 hours", 5400), ("half hour", 1800)]
        n = rng.choice([2, 3, 4, 5])
        opts += [(f"{num(n, rng)} and a half minutes", n * 60 + 30), (f"{num(n, rng)} and a half hours", n * 3600 + 1800),
                 (f"{n}.5 hours", n * 3600 + 1800)]
        return rng.choice(opts)
    if r < 0.92:
        if rng.random() < 0.6:
            h, m = rng.choice([1, 1, 1, 2, 2, 3, 4]), rng.choice([5, 10, 15, 20, 25, 30, 40, 45, 50])
            hw = one("hour", rng) if h == 1 else f"{num(h, rng)} {unit_word('hour', h, rng)}"
            sep = rng.choice([" and ", " ", " and "])
            return f"{hw}{sep}{num(m, rng)} {unit_word('min', m, rng)}", h * 3600 + m * 60
        m, s = rng.choice([1, 1, 2, 3, 4, 5, 10]), rng.choice([10, 15, 20, 30, 45])
        mw = one("min", rng) if m == 1 else f"{num(m, rng)} {unit_word('min', m, rng)}"
        return f"{mw}{rng.choice([' and ', ' '])}{num(s, rng)} {unit_word('sec', s, rng)}", m * 60 + s
    unit = rng.choice(["min", "min", "hour", "sec"])
    n = rng.choice([1, 2, 3, 5, 10, 12] if unit == "hour" else [1, 2, 3, 5, 10, 15, 20, 30, 45])
    if n == 1:
        return one(unit, rng), UNIT[unit][0]
    return f"{num(n, rng)} {unit_word(unit, n, rng)}", n * UNIT[unit][0]


def duration_adj(rng):
    """Adjective form for 'a 10 minute timer'. Returns (surface, seconds)."""
    if rng.random() < 0.12:
        return rng.choice([("half hour", 1800), ("half-hour", 1800), ("one hour", 3600), ("one-hour", 3600),
                           ("thirty second", 30), ("ninety second", 90)])
    unit = rng.choices(["sec", "min", "hour"], [0.15, 0.65, 0.2])[0]
    n = rng.choice(POOLS[unit][:-1] if unit != "hour" else [1, 2, 3, 4, 6, 8])
    w = UNIT[unit][1][0] if rng.random() < 0.85 else UNIT[unit][1][1]
    sep = "-" if rng.random() < 0.3 else " "
    return f"{num(n, rng)}{sep}{w}", n * UNIT[unit][0]


# ---------------------------------------------------------------- clock times
AM = [" am", "am", " a.m.", " AM", " in the morning"]
PM_ANY = [" pm", "pm", " p.m.", " PM"]
MINUTES = [0] * 8 + [5, 10, 15, 15, 20, 25, 30, 30, 30, 35, 40, 45, 45, 50, 55]


def hhmm(h, m):
    return f"{h:02d}:{m:02d}"


def to24(h12, pm):
    return (h12 % 12) + (12 if pm else 0)


def _digits(h12, m, rng):
    if m == 0:
        return str(h12) if rng.random() < 0.85 else f"{h12}:00"
    return f"{h12}{'.' if rng.random() < 0.08 else ':'}{m:02d}"


def _words(h12, m, rng):
    if m == 0:
        return f"{words(h12, rng)} o'clock" if rng.random() < 0.5 else words(h12, rng)
    mw = f"oh {words(m, rng)}" if m < 10 else words(m, rng)
    return f"{words(h12, rng)} {mw}"


def _relative(h12, m, rng):
    """'half past six' style surface meaning h12:m, or None when there is no natural form."""
    hw = lambda h: words(h, rng) if rng.random() < 0.6 else str(h)
    if m == 30:
        return f"half past {hw(h12)}"
    if m == 15:
        return f"quarter past {hw(h12)}"
    if m == 45 and h12 <= 10:
        return f"quarter to {hw(h12 + 1)}"
    if m in (10, 20):
        return f"{words(m, rng)} past {hw(h12)}"
    return None


def daypart(H):
    if 4 <= H <= 11:
        return " in the morning"
    if 12 <= H <= 16:
        return " in the afternoon"
    if 17 <= H <= 21:
        return " in the evening"
    if H >= 22:
        return " at night"
    return None


def clock(rng, bare_ok):
    """Returns (surface, 'HH:MM'). bare_ok allows morning times without am/pm (the alarm rule)."""
    r = rng.random()
    if r < 0.05:
        return rng.choice([("noon", "12:00"), ("midday", "12:00"), ("12 noon", "12:00"), ("midnight", "00:00")])
    if r < 0.09:
        H, m = rng.randrange(5, 24), rng.choice([0, 15, 30, 45])
        return hhmm(H, m), hhmm(H, m)
    if bare_ok and r < 0.30:  # no am/pm -> morning
        h12, m = rng.randrange(5, 12), rng.choice(MINUTES)
        rel = _relative(h12, m, rng) if rng.random() < 0.3 else None
        if rel:
            return rel, hhmm(h12, m)
        surf = _words(h12, m, rng) if rng.random() < 0.25 else _digits(h12, m, rng)
        if m == 0 and ":" not in surf and "o'clock" not in surf and rng.random() < 0.3:
            surf += " o'clock"
        return surf, hhmm(h12, m)
    pm = rng.random() < 0.5
    h12, m = rng.randrange(1, 13), rng.choice(MINUTES)
    if to24(h12, pm) < 4 and rng.random() < 0.8:  # keep most times in waking hours
        h12, pm = rng.randrange(5, 12), False
    H = to24(h12, pm)
    part = daypart(H)
    rel = _relative(h12, m, rng) if rng.random() < 0.2 else None
    base = rel or (_words(h12, m, rng) if rng.random() < 0.2 else _digits(h12, m, rng))
    if part and rng.random() < (0.6 if rel else 0.3):
        suffix = part
    else:
        suffix = rng.choice(PM_ANY) if pm else rng.choice(AM[:4])
        if suffix in ("am", "pm") and not base[-1].isdigit():
            suffix = " " + suffix
    return base + suffix, hhmm(H, m)


def digit_clock(rng):
    """Digits-only time with am/pm (for 'set a 7 pm alarm'). Returns (surface, 'HH:MM')."""
    pm = rng.random() < 0.5
    h12, m = rng.randrange(1, 13) if pm else rng.randrange(4, 12), rng.choice(MINUTES)
    return _digits(h12, m, rng) + rng.choice(PM_ANY if pm else AM[:4]), hhmm(to24(h12, pm), m)


# ---------------------------------------------------------------- days / dates
DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
DAY_NAMES = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
MONTHS = [m.lower() for m in calendar.month_name[1:]]
MONTH_ABBR = [m.lower() for m in calendar.month_abbr[1:]]


def ordinal(d):
    return f"{d}{'th' if 10 <= d % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(d % 10, 'th')}"


def repeat_days(rng):
    """Returns (surface, [day keys])."""
    r = rng.random()
    if r < 0.2:
        return rng.choice(["every day", "daily", "each day", "every single day", "everyday"]), DAY_KEYS[:]
    if r < 0.42:
        return rng.choice(["every weekday", "on weekdays", "monday to friday", "monday through friday",
                           "on working days", "every working day", "on weekdays only", "from monday to friday"]), DAY_KEYS[:5]
    if r < 0.58:
        return rng.choice(["on weekends", "every weekend", "on saturday and sunday", "on saturdays and sundays",
                           "at the weekend", "every saturday and sunday"]), ["sat", "sun"]
    k = rng.choice([1, 1, 1, 2, 2, 3])
    idx = sorted(rng.sample(range(7), k))
    names = [DAY_NAMES[i] for i in idx]
    keys = [DAY_KEYS[i] for i in idx]
    if k == 1:
        return rng.choice([f"every {names[0]}", f"on {names[0]}s", f"each {names[0]}"]), keys
    if k == 2:
        return rng.choice([f"on {names[0]} and {names[1]}", f"every {names[0]} and {names[1]}",
                           f"on {names[0]}s and {names[1]}s"]), keys
    return f"on {names[0]}, {names[1]} and {names[2]}", keys


def calendar_date(rng):
    """Returns (surface, 'MM-DD')."""
    mo = rng.randrange(12)
    d = rng.randint(1, calendar.monthrange(2027, mo + 1)[1])
    month = MONTHS[mo] if rng.random() < 0.75 else MONTH_ABBR[mo]
    day = ordinal(d) if rng.random() < 0.6 else str(d)
    surface = rng.choice([f"{month} {day}", f"the {ordinal(d)} of {MONTHS[mo]}", f"{day} {month}"])
    return surface, f"{mo + 1:02d}-{d:02d}"


def date_phrase(rng):
    """A reminder date with its preposition. Returns (surface, date value)."""
    r = rng.random()
    if r < 0.35:
        return rng.choice(["tomorrow", "tomorrow", "tomorrow", "tmrw"]), "tomorrow"
    if r < 0.42:
        return rng.choice(["later today", "today", "sometime today"]), "today"
    if r < 0.8:
        i = rng.randrange(7)
        return rng.choice([f"on {DAY_NAMES[i]}", f"this {DAY_NAMES[i]}", DAY_NAMES[i], f"on {DAY_NAMES[i]}"]), DAY_NAMES[i]
    s, v = calendar_date(rng)
    return f"on {s}", v


def date_time_phrase(rng):
    """Date + time together. Returns (surface, {date, time})."""
    r = rng.random()
    if r < 0.2:  # tonight / this evening: date today, pm time
        h, m = rng.randrange(5, 12), rng.choice([0, 0, 0, 15, 30, 45])
        hs = _digits(h, m, rng) if rng.random() < 0.8 else _words(h, m, rng)
        word = "this evening" if h <= 6 else rng.choice(["tonight", "tonight", "this evening"]) if h <= 9 else "tonight"
        surf = rng.choice([f"{word} at {hs}", f"at {hs} {word}"])
        return surf, {"date": "today", "time": hhmm(h + 12, m)}
    if r < 0.38:  # tomorrow morning at 8 / on friday evening at 6
        date_s, date_v = (rng.choice(["tomorrow", "tomorrow"]), "tomorrow") if rng.random() < 0.6 else \
            ((lambda i: (f"on {DAY_NAMES[i]}" if rng.random() < 0.5 else DAY_NAMES[i], DAY_NAMES[i]))(rng.randrange(7)))
        dp, hours, pm = rng.choice([("morning", range(5, 12), False), ("afternoon", range(1, 6), True),
                                    ("evening", range(5, 10), True), ("night", range(8, 12), True)])
        h = rng.choice(list(hours))
        m = rng.choice([0, 0, 15, 30, 45])
        return f"{date_s} {dp} at {_digits(h, m, rng)}", {"date": date_v, "time": hhmm(to24(h, pm), m)}
    date_s, date_v = date_phrase(rng)
    time_s, time_v = clock(rng, bare_ok=False)
    if rng.random() < 0.65:
        return f"{date_s} at {time_s}", {"date": date_v, "time": time_v}
    return f"at {time_s} {'today' if date_v == 'today' else date_s}", {"date": date_v, "time": time_v}


def after_phrase(rng):
    """Relative delay for reminders. Returns (surface, seconds)."""
    s, sec = duration(rng, units=("min", "hour", "sec"), weights=(0.65, 0.3, 0.05))
    form = rng.random()
    if form < 0.6:
        return f"in {s}", sec
    if form < 0.8:
        return f"after {s}", sec
    return f"{s} from now", sec


# ---------------------------------------------------------------- copy slots
def contact(rng):
    r = rng.random()
    if r < 0.42:
        return Part(rng.choice(V.NAMES), copy="contact", strip=True)
    if r < 0.5:
        return Part(rng.choice(V.FULL_NAMES + V.TITLED), copy="contact", strip=True)
    if r < 0.85:
        rel = rng.choice(V.FAMILY)
        return Part(f"my {rel}" if rng.random() < 0.35 else rel, copy="contact", strip=True)
    role = rng.choice(V.ROLES)
    return Part(f"{rng.choice(['the', 'the', 'my'])} {role}", copy="contact", strip=True)


def place(rng):
    r = rng.random()
    if r < 0.12:
        s = rng.choice(["home", "work", "the office", "my office", "my home"])
        return Part(s, copy="destination", strip=True)
    if r < 0.55:
        p = rng.choice(V.GENERIC_PLACES)
        s = rng.choice([f"the {p}", f"the {p}", f"the nearest {p}", f"the closest {p}", p])
        return Part(s, copy="destination", strip=True)
    if r < 0.85:
        return Part(rng.choice(V.NAMED_PLACES), copy="destination", strip=True)
    if r < 0.93:
        return Part(rng.choice(V.ADDRESSES), copy="destination", strip=True)
    return Part(rng.choice(V.POSSESSIVE_PLACES), copy="destination", strip=True)


def app_surface(rng):
    """Returns (surface, label) for open_app. The label is the clean lowercase name as said."""
    canon = rng.choice(list(V.APPS))
    s = rng.choice(V.APPS[canon])
    return s, s.lower()
