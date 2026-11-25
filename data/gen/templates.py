"""Templates per intent and the placeholder -> slot filler registry.

A template is T(text, fixed_entities, tag, wrap, weight). `wrap` controls politeness wrappers:
  W = prefix ("can you ...") and suffix (" please"), P = prefix only, S = short suffix only, N = none.
A suffix is never added after a copied span (e.g. a message), so "please" never leaks into a label.
"""
import random
import string
from collections import namedtuple

import slots as S
import vocab as V
from slots import Part

T_ = namedtuple("T", "text ents tag wrap w")


def T(text, ents=None, tag="basic", wrap="W", w=1.0):
    return T_(text, ents or {}, tag, wrap, w)


def num_part(surface, ents):
    return Part(surface, ents, typo="units", numeric=True)


def _dur(r):
    s, v = S.duration(r)
    return num_part(s, {"duration_seconds": v})


def _dur_adj(r, article=False):
    s, v = S.duration_adj(r)
    return num_part(f"{S.a_or_an(s)} {s}" if article else s, {"duration_seconds": v})


def _label(r, pool, article=False, strip=False):
    lab = r.choice(pool)
    return Part(f"{S.a_or_an(lab)} {lab}" if article else lab, copy="label", strip=strip or article)


def _atime(r, bare_ok=True):
    s, v = S.clock(r, bare_ok)
    return num_part(s, {"time": v})


def _atime_a(r):
    s, v = S.digit_clock(r)
    return num_part(f"{S.a_or_an(s)} {s}", {"time": v})


def _atime_tonight(r):
    h, m = r.randrange(6, 12), r.choice(S.MINUTES)
    return num_part(f"{S._digits(h, m, r)} tonight", {"time": S.hhmm(h + 12, m)})


def _generic_music(r):
    return copy("query", True)(r.choice(["music", "some music", "songs", "some songs", "some good music",
                                         "good music", "nice music", "something by " + r.choice(V.ARTISTS)]))


def _atime_bare(r):
    while True:
        s, v = S.clock(r, bare_ok=True)
        if not any(x in s.lower() for x in ("am", "a.m", "pm", "p.m", "noon", "midnight", "midday", "morning",
                                             "evening", "afternoon", "night")) and int(v[:2]) < 12:
            return num_part(s, {"time": v})


def _days(r):
    s, v = S.repeat_days(r)
    return Part(s, {"days": v})


def _rdate(r):
    s, v = S.date_phrase(r)
    return Part(s, {"date": v}, typo="units")


def _rdt(r):
    s, ents = S.date_time_phrase(r)
    return Part(s, ents, typo="units", numeric=True)


def _after(r):
    s, v = S.after_phrase(r)
    return num_part(s, {"after_seconds": v})


def copy(key, strip=False):
    return lambda value: Part(value, copy=key, strip=strip)


def _media_any(r):
    return r.choices([_song, _songby, _artist_songs, _genre_music, _ambient, _playlist, _album],
                     [3, 2, 2, 2, 1, 1, 1])[0](r)


def _song(r):
    return copy("query", True)(r.choice(V.SONGS))


def _songby(r):
    return copy("query", True)(f"{r.choice(V.SONGS)} by {r.choice(V.ARTISTS)}")


def _artist_songs(r):
    a = r.choice(V.ARTISTS)
    return copy("query", True)(r.choice([f"{a} songs", f"songs by {a}", f"the latest {a} songs", f"{a}'s new song",
                                         f"{a}'s greatest hits", f"music by {a}", f"the best of {a}", f"{a} hits"]))


def _genre_music(r):
    g = r.choice(V.GENRES)
    return copy("query", True)(r.choice([f"{g} music", f"{g} songs", f"{g} playlist", g, f"{g} mix", f"{g} hits"]))


def _ambient(r):
    a = r.choice(V.AMBIENT)
    return copy("query", True)(f"some {a}" if r.random() < 0.3 else a)


def _podcast_q(r):
    p = r.choice(V.PODCASTS)
    return copy("query", True)(r.choice([f"{p} podcast", f"the latest episode of {p}", p, f"the new episode of {p}"]))


def _playlist(r):
    pl = r.choice(V.PLAYLISTS)
    return copy("query", True)(r.choice([f"my {pl}", f"my {pl}", f"the {pl}", pl]))


def _album(r):
    return copy("query", True)("the " + r.choice(V.ALBUMS))


def _question(r):
    q = r.choice(V.QUESTIONS)
    return copy("query")(q + "?" if r.random() < 0.3 else q)


def _app(r):
    s, label = S.app_surface(r)
    return Part(s, {"app": label}, typo="any")


def _media_app(app, surfaces):
    return lambda r: Part(r.choice(surfaces), {"app": app}, typo="any")


def _level(r):
    n = r.choice([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 0, 33, 42, 66])
    s = S.num(n, r, p_words=0.25)
    return num_part(r.choice([s, f"{s} percent", f"{s}%" if s.isdigit() else s, f"{s} per cent"]), {"level": n})


# plain-text fillers for unknown commands (no entities)
lit = lambda pool: (lambda r: Part(r.choice(pool), typo="any"))
FILL = {
    "dur": _dur, "dur_adj": _dur_adj, "dur_adj_a": lambda r: _dur_adj(r, article=True),
    "tlab_n": lambda r: _label(r, V.TIMER_LABELS_N), "tlab_a": lambda r: _label(r, V.TIMER_LABELS_N, article=True),
    "tlab_np": lambda r: _label(r, V.TIMER_LABELS_NP, strip=True),
    "alab_n": lambda r: _label(r, V.ALARM_LABELS_N), "alab_a": lambda r: _label(r, V.ALARM_LABELS_N, article=True),
    "alab_np": lambda r: _label(r, V.ALARM_LABELS_NP, strip=True),
    "atime": _atime, "atime_a": _atime_a, "atime_bare": _atime_bare, "rtime": lambda r: _atime(r, bare_ok=False),
    "atime_tonight": _atime_tonight, "generic_music": _generic_music,
    "days": _days, "rdate": _rdate, "rdt": _rdt, "after": _after,
    "rtask": lambda r: copy("text")(r.choice(V.TASKS)), "revent": lambda r: copy("text", True)(r.choice(V.EVENTS)),
    "contact": S.contact, "msg": lambda r: copy("text")(r.choice(V.MESSAGES)),
    "song": _song, "songby": _songby, "artist": lambda r: copy("query", True)(r.choice(V.ARTISTS)),
    "artist_songs": _artist_songs, "genre_music": _genre_music, "ambient": _ambient, "podcast_q": _podcast_q,
    "video": lambda r: copy("query", True)(r.choice(V.VIDEOS)), "howto": lambda r: copy("query")(r.choice(V.HOWTO)),
    "playlist": _playlist, "album": _album, "media_any": _media_any,
    "yt": _media_app("youtube", ["youtube", "YouTube", "youtube", "you tube"]),
    "sp": _media_app("spotify", ["spotify", "Spotify"]),
    "app": _app, "level": _level, "place": S.place, "note": lambda r: copy("text")(r.choice(V.NOTES)),
    "q": lambda r: copy("query", True)(r.choice(V.SEARCH_TOPICS)), "question": _question,
    "plainq": lambda r: copy("query")(r.choice(V.PLAIN_QUERIES)),
    # unknown helpers
    "room": lit(V.ROOMS), "appliance": lit(V.APPLIANCES), "door": lit(V.DOORS), "amount": lit(V.AMOUNTS),
    "payapp": lit(V.PAY_APPS), "bill": lit(V.BILLS), "food": lit(V.FOODS), "foodapp": lit(V.FOOD_APPS),
    "ride": lit(V.RIDES), "shop": lit(V.SHOPS), "item": lit(V.ITEMS), "movie": lit(V.MOVIES),
    "restaurant": lit(V.RESTAURANTS), "city": lit(V.CITIES), "anyname": lit(V.NAMES + V.FAMILY),
    "placetxt": lit(V.GENERIC_PLACES + V.NAMED_PLACES), "temp": lambda r: Part(str(r.randint(16, 30))),
    "n": lambda r: Part(r.choice(["two", "2", "three", "4", "four", "six"])), "chit": lit(V.CHITCHAT),
}

P, B = "paraphrase", "basic"
ON, OFF = {"state": "on"}, {"state": "off"}
HOME = {"destination": "home"}

TEMPLATES = {
    "set_timer": [
        T("set a timer for {dur}"), T("set timer for {dur}"), T("start a timer for {dur}"), T("timer for {dur}", wrap="S"),
        T("{dur} timer", wrap="S", w=0.5), T("set {dur_adj_a} timer"), T("start {dur_adj_a} timer"),
        T("{dur_adj_a} timer", wrap="S"), T("{dur_adj} timer", wrap="S"), T("countdown {dur}", wrap="S"),
        T("start a countdown for {dur}"), T("set a countdown for {dur}"), T("count down {dur}"),
        T("put a timer on for {dur}"), T("timer {dur}", wrap="N"), T("set the timer to {dur}"),
        T("set the timer for {dur}"), T("time {dur}", wrap="P"), T("time {dur} for me", wrap="P"),
        T("give me {dur_adj_a} timer"), T("i need a timer for {dur}", tag=P, wrap="S"),
        T("i need {dur_adj_a} timer", tag=P, wrap="S"), T("make a timer for {dur}"), T("create {dur_adj_a} timer"),
        T("set a timer of {dur}"), T("start timing {dur}"), T("can you time {dur}", tag=P, wrap="N"),
        T("timer: {dur}", wrap="N"), T("alert me in {dur}", tag=P), T("buzz me in {dur}", tag=P),
        T("ring after {dur}", tag=P, wrap="S"),
        # relative alarms become timers
        T("wake me up in {dur}", tag=P), T("wake me in {dur}", tag=P), T("set an alarm for {dur} from now", tag=P),
        T("set an alarm in {dur}", tag=P), T("alarm in {dur}", tag=P, wrap="S"),
        T("set an alarm to go off in {dur}", tag=P),
        # labels
        T("set {tlab_a} timer for {dur}"), T("set a timer for {dur} for {tlab_np}"), T("start {tlab_a} timer for {dur}"),
        T("{tlab_n} timer for {dur}", wrap="S"), T("{tlab_n} timer, {dur}", wrap="N"),
        T("timer for {tlab_np}, {dur}", wrap="N"), T("set a timer for {dur} called {tlab_n}"),
        T("set a timer for {dur} and call it {tlab_n}", tag=P), T("set a timer for {dur} named {tlab_n}"),
        T("set a timer for {dur} labeled {tlab_n}"), T("start {dur_adj_a} timer for {tlab_np}"),
        T("{dur_adj} {tlab_n} timer", wrap="S"), T("set {dur_adj_a} {tlab_n} timer"),
        T("set a timer for {tlab_np} for {dur}"), T("time {tlab_np} for {dur}", wrap="P", tag=P),
        T("{dur} timer for {tlab_np}", wrap="S"), T("{dur_adj} timer for {tlab_np}", wrap="S"),
        T("set a timer for {dur}, it's for {tlab_np}", tag=P, wrap="N"),
    ],
    "set_alarm": [
        T("set an alarm for {atime}"), T("set alarm for {atime}"), T("alarm at {atime}", wrap="S"),
        T("alarm for {atime}", wrap="S"), T("wake me up at {atime}"), T("wake me at {atime}"),
        T("set an alarm at {atime}"), T("set my alarm for {atime}"), T("create an alarm for {atime}"),
        T("make an alarm for {atime}"), T("add an alarm for {atime}"), T("i need an alarm at {atime}", tag=P, wrap="S"),
        T("i want to wake up at {atime}", tag=P, wrap="S"), T("i have to get up at {atime}", tag=P, wrap="S"),
        T("get me up at {atime}", tag=P), T("{atime} alarm", wrap="S"), T("set {atime_a} alarm"),
        T("put an alarm on for {atime}"), T("alarm {atime}", wrap="N"), T("set an alarm for {atime} tomorrow"),
        T("wake me up tomorrow at {atime}"), T("set an alarm for tomorrow at {atime}"),
        T("wake me up at {atime_bare} in the morning"), T("wake me up tomorrow morning at {atime_bare}"),
        T("set an alarm for {atime_bare} in the morning"), T("can you wake me up at {atime}", tag=P, wrap="N"),
        T("i'd like an alarm at {atime}", tag=P, wrap="S"), T("alarm clock for {atime}", wrap="S"),
        T("set the alarm to {atime}"), T("set the alarm for {atime}"),
        T("set an alarm for {atime_tonight}"), T("alarm at {atime_tonight}", wrap="S"),
        T("wake me up at {atime_tonight}", tag=P), T("set my alarm for {atime_tonight}"),
        # repeat days
        T("set an alarm for {atime} {days}"), T("set a recurring alarm for {atime} {days}"),
        T("alarm at {atime} {days}", wrap="S"), T("wake me up at {atime} {days}"),
        T("{days} at {atime}, wake me up", tag=P, wrap="N"), T("set an alarm {days} at {atime}"),
        T("set a repeating alarm {days} at {atime}"), T("i need to be up at {atime} {days}", tag=P, wrap="S"),
        T("alarm {days} at {atime}", wrap="S"),
        # labels
        T("set an alarm for {atime} called {alab_n}"), T("set an alarm for {atime} labeled {alab_n}"),
        T("set an alarm for {atime} named {alab_n}"), T("set an alarm for {atime} for {alab_np}"),
        T("alarm at {atime} for {alab_np}", wrap="S"), T("wake me up at {atime} for {alab_np}"),
        T("set {alab_a} alarm for {atime}"), T("{alab_n} alarm at {atime}", wrap="S"),
        T("set an alarm named {alab_n} at {atime}"), T("set an alarm called {alab_n} for {atime}"),
        # both
        T("set an alarm for {atime} {days} called {alab_n}"), T("alarm {days} at {atime} for {alab_np}", wrap="S"),
        T("set {alab_a} alarm at {atime} {days}"),
    ],
    "create_reminder": [
        T("remind me to {rtask}", wrap="P"), T("set a reminder to {rtask}", wrap="P"),
        T("create a reminder to {rtask}", wrap="P"), T("add a reminder to {rtask}", wrap="P"),
        T("remind me about {revent}", wrap="P"), T("set a reminder for {revent}", wrap="P"),
        T("don't let me forget to {rtask}", tag=P, wrap="P"), T("can you remind me to {rtask}", tag=P, wrap="N"),
        T("reminder to {rtask}", wrap="N"), T("i need a reminder to {rtask}", tag=P, wrap="N"),
        T("make sure i remember to {rtask}", tag=P, wrap="P"), T("ping me to {rtask}", tag=P, wrap="P"),
        T("remind me that i need to {rtask}", tag=P, wrap="P"),
        # relative delay
        T("remind me {after} to {rtask}", wrap="P"), T("remind me to {rtask} {after}"),
        T("{after}, remind me to {rtask}", tag=P, wrap="N"), T("{after} remind me to {rtask}", tag=P, wrap="N"),
        T("set a reminder {after} to {rtask}", wrap="P"), T("ping me {after} to {rtask}", tag=P, wrap="P"),
        T("remind me {after} about {revent}", wrap="P"), T("nudge me {after} to {rtask}", tag=P, wrap="P"),
        T("set a reminder to {rtask} {after}"),
        # date only
        T("remind me {rdate} to {rtask}", wrap="P"), T("remind me to {rtask} {rdate}"),
        T("{rdate}, remind me to {rtask}", tag=P, wrap="N"), T("set a reminder for {revent} {rdate}"),
        T("remind me about {revent} {rdate}"), T("don't let me forget to {rtask} {rdate}", tag=P),
        T("add a reminder {rdate} to {rtask}", wrap="P"), T("set a reminder {rdate} to {rtask}", wrap="P"),
        # time only
        T("remind me at {rtime} to {rtask}", wrap="P"), T("remind me to {rtask} at {rtime}"),
        T("at {rtime}, remind me to {rtask}", tag=P, wrap="N"), T("set a reminder for {revent} at {rtime}"),
        T("ping me at {rtime} to {rtask}", tag=P, wrap="P"), T("set a reminder at {rtime} to {rtask}", wrap="P"),
        # date + time
        T("remind me {rdt} to {rtask}", wrap="P"), T("remind me to {rtask} {rdt}"),
        T("{rdt}, remind me to {rtask}", tag=P, wrap="N"), T("{rdt} remind me to {rtask}", tag=P, wrap="N"),
        T("set a reminder for {revent} {rdt}"), T("remind me about {revent} {rdt}"),
        T("set a reminder {rdt} to {rtask}", wrap="P"), T("don't let me forget to {rtask} {rdt}", tag=P),
        T("can you remind me {rdt} to {rtask}", tag=P, wrap="N"), T("i need to {rtask} {rdt}, remind me", tag=P, wrap="N"),
        T("i have to {rtask} {rdate}, please remind me", tag=P, wrap="N"),
        T("remind me {rdt} that i have to {rtask}", tag=P, wrap="P"), T("reminder: {rtask} {rdt}", wrap="N"),
        T("create a reminder to {rtask} {rdt}"),
    ],
    "send_message": [
        T("text {contact} {msg}", wrap="P"), T("text {contact} that {msg}", wrap="P"),
        T("text {contact} saying {msg}", wrap="P"), T("send {contact} a text saying {msg}", wrap="P"),
        T("send a text to {contact} saying {msg}", wrap="P"), T("send a message to {contact} saying {msg}", wrap="P"),
        T("message {contact} {msg}", wrap="P"), T("message {contact}: {msg}", wrap="P"),
        T("tell {contact} {msg}", tag=P, wrap="P"), T("tell {contact} that {msg}", tag=P, wrap="P"),
        T("let {contact} know {msg}", tag=P, wrap="P"), T("let {contact} know that {msg}", tag=P, wrap="P"),
        T("send {contact} a message: {msg}", wrap="P"), T("drop {contact} a message saying {msg}", tag=P, wrap="P"),
        T("shoot {contact} a text: {msg}", tag=P, wrap="P"), T("can you text {contact} {msg}", tag=P, wrap="N"),
        T("write to {contact}: {msg}", tag=P, wrap="P"), T("msg {contact} {msg}", wrap="P"),
        T("send a message to {contact}: {msg}", wrap="P"), T("text {contact} and say {msg}", tag=P, wrap="P"),
        T("reply to {contact} {msg}", tag=P, wrap="P"), T("send this to {contact}: {msg}", tag=P, wrap="P"),
        # whatsapp
        T("whatsapp {contact} {msg}", {"app": "whatsapp"}, wrap="P"),
        T("whatsapp {contact} saying {msg}", {"app": "whatsapp"}, wrap="P"),
        T("send a whatsapp to {contact} saying {msg}", {"app": "whatsapp"}, wrap="P"),
        T("send a whatsapp message to {contact}: {msg}", {"app": "whatsapp"}, wrap="P"),
        T("message {contact} on whatsapp: {msg}", {"app": "whatsapp"}, wrap="P"),
        T("on whatsapp, tell {contact} {msg}", {"app": "whatsapp"}, tag=P, wrap="N"),
        T("send {contact} a whatsapp: {msg}", {"app": "whatsapp"}, wrap="P"),
        T("whatsapp message to {contact} saying {msg}", {"app": "whatsapp"}, wrap="N"),
        T("tell {contact} on whatsapp that {msg}", {"app": "whatsapp"}, tag=P, wrap="P"),
        T("text {contact} on whatsapp {msg}", {"app": "whatsapp"}, wrap="P"),
        T("use whatsapp to tell {contact} {msg}", {"app": "whatsapp"}, tag=P, wrap="P"),
        T("send a whatsapp to {contact}: {msg}", {"app": "whatsapp"}, wrap="P"),
        # sms
        T("sms {contact} {msg}", {"app": "sms"}, wrap="P"),
        T("send an sms to {contact} saying {msg}", {"app": "sms"}, wrap="P"),
        T("send {contact} an sms: {msg}", {"app": "sms"}, wrap="P"),
        T("text {contact} via sms: {msg}", {"app": "sms"}, wrap="P"),
        T("send an sms to {contact}: {msg}", {"app": "sms"}, wrap="P"),
        T("sms to {contact}: {msg}", {"app": "sms"}, wrap="N"),
        T("send an sms to {contact} that {msg}", {"app": "sms"}, wrap="P"),
        T("send a text message to {contact} by sms: {msg}", {"app": "sms"}, tag=P, wrap="P"),
    ],
    "call_contact": [
        T("call {contact}"), T("phone {contact}"), T("ring {contact}"), T("dial {contact}"),
        T("give {contact} a call", tag=P), T("give a call to {contact}", tag=P), T("make a call to {contact}"),
        T("place a call to {contact}"), T("call {contact} now", wrap="P"), T("can you call {contact}", tag=P, wrap="S"),
        T("i want to call {contact}", tag=P, wrap="S"), T("get {contact} on the phone", tag=P), T("ring up {contact}"),
        T("call up {contact}"), T("phone call to {contact}", wrap="S"), T("start a call with {contact}"),
        T("call {contact} on speaker", tag=P), T("connect me to {contact}", tag=P), T("call {contact} back", tag=P),
        T("voice call {contact}"), T("audio call {contact}"), T("give {contact} a ring", tag=P),
        T("i need to call {contact}", tag=P, wrap="S"), T("call {contact} for me", wrap="P"),
        T("please ring {contact} for me", tag=P, wrap="N"), T("dial {contact}'s number", tag=P),
    ],
    "play_media": [
        T("play {song}"), T("play {songby}"), T("play {artist}"), T("play some {artist}"), T("play {artist_songs}"),
        T("play {genre_music}"), T("play some {genre_music}"), T("put on {media_any}"), T("put on some {genre_music}"),
        T("i want to listen to {media_any}", tag=P, wrap="S"), T("listen to {media_any}"), T("play {ambient}"),
        T("listen to {podcast_q}"), T("play {podcast_q}"), T("put on {podcast_q}"), T("watch {video}"),
        T("i want to watch {video}", tag=P, wrap="S"), T("play a video on {howto}"), T("play a video about {howto}"),
        T("show me a video on {howto}", tag=P), T("play {playlist}"), T("start {playlist}"), T("shuffle {playlist}"),
        T("play {album}"), T("i wanna hear {media_any}", tag=P, wrap="S"), T("can you play {media_any}", tag=P, wrap="N"),
        T("play me {song}", tag=P), T("queue up {song}"), T("play the song {song}"),
        T("play {generic_music}"), T("put on {generic_music}"), T("i want to listen to {generic_music}", tag=P, wrap="S"),
        T("start playing {generic_music}"), T("play {generic_music} on {sp}"), T("play {generic_music} on {yt}"),
        # youtube
        T("play {song} on {yt}"), T("play {media_any} on {yt}"), T("watch {video} on {yt}"),
        T("{yt} {video}", tag=P, wrap="N"), T("search {yt} for {video}", tag=P), T("search {yt} for {howto}", tag=P),
        T("open {yt} and play {media_any}", tag=P), T("open {yt} and search for {video}", tag=P),
        T("on {yt}, play {video}", tag=P, wrap="N"), T("find {video} on {yt}"), T("put on {video} on {yt}"),
        T("i want to see {video} on {yt}", tag=P, wrap="S"), T("play a video on {howto} on {yt}"),
        T("show me {howto} on {yt}", tag=P), T("look up {video} on {yt}", tag=P), T("watch {howto} on {yt}", tag=P),
        # spotify
        T("play {song} on {sp}"), T("play {artist} on {sp}"), T("play {media_any} on {sp}"),
        T("{sp} {artist}", tag=P, wrap="N"), T("play {playlist} on {sp}"), T("open {sp} and play {genre_music}", tag=P),
        T("open {sp} and play {media_any}", tag=P), T("put on {podcast_q} on {sp}"), T("listen to {media_any} on {sp}"),
        T("shuffle {artist} on {sp}"), T("start {playlist} on {sp}"), T("on {sp}, play {song}", tag=P, wrap="N"),
        T("play {podcast_q} on {sp}"),
    ],
    "open_app": [
        T("open {app}"), T("launch {app}"), T("start {app}"), T("open up {app}"), T("go to {app}", tag=P),
        T("fire up {app}", tag=P), T("bring up {app}", tag=P), T("switch to {app}", tag=P), T("load {app}"),
        T("run {app}"), T("open the {app} app"), T("open my {app} app"), T("open {app} app"),
        T("launch the {app} app"), T("start the {app} app"), T("can you open {app}", tag=P, wrap="N"),
        T("i want to open {app}", tag=P, wrap="S"), T("take me to the {app} app", tag=P), T("go to my {app}", tag=P),
        T("pull up {app}", tag=P), T("open the {app}", w=0.5), T("quick, open {app}", wrap="N"),
        T("let's open {app}", tag=P, wrap="N"), T("start up {app}"), T("bring {app} up", tag=P),
        T("open {app} please", wrap="P"), T("launch {app} for me", wrap="P"), T("i need to open {app}", tag=P, wrap="S"),
    ],
    "flashlight": [T(t, ON, tag=g, wrap=wr) for t, g, wr in [
        ("turn on the flashlight", B, "W"), ("turn the flashlight on", B, "W"), ("switch on the flashlight", B, "W"),
        ("switch the flashlight on", B, "W"), ("flashlight on", B, "S"), ("torch on", B, "S"), ("turn on the torch", B, "W"),
        ("turn the torch on", B, "W"), ("switch on the torch", B, "W"), ("switch the torch on", B, "W"),
        ("enable the flashlight", B, "W"), ("enable flashlight", B, "W"), ("turn on my flashlight", B, "W"),
        ("turn my flashlight on", B, "W"), ("put the torch on", B, "W"), ("put on the flashlight", B, "W"),
        ("start the flashlight", B, "W"), ("activate the torch", B, "W"), ("activate the flashlight", B, "W"),
        ("turn on the flash light", B, "W"), ("turn on the phone's flashlight", B, "W"), ("turn on the phone flashlight", B, "W"),
        ("turn on the light on my phone", P, "W"), ("i need the flashlight", P, "S"), ("i need a torch", P, "S"),
        ("it's dark, turn on the torch", P, "N"), ("i can't see anything, turn on the flashlight", P, "N"),
        ("give me some light", P, "W"), ("can you turn on the torch", P, "N"), ("turn on torch", B, "W"),
        ("flashlight on now", B, "N"), ("light up the torch", P, "W"), ("torch light on", B, "S"),
        ("switch on my phone's torch", B, "W"), ("power on the flashlight", B, "W"), ("can i get some light", P, "N"),
        ("i need the torch on", P, "S"), ("turn that torch on", P, "W"), ("flash light on", B, "S"),
        ("get the flashlight on", P, "W"), ("put my torch on", B, "W"), ("switch the phone torch on", B, "W"),
    ]] + [T(t, OFF, tag=g, wrap=wr) for t, g, wr in [
        ("power off the flashlight", B, "W"), ("the flashlight is still on, turn it off", P, "N"),
        ("turn that torch off", P, "W"), ("switch my torch off", B, "W"), ("turn the light on my phone off", P, "W"),
        ("put my torch off", B, "W"), ("get the flashlight off", P, "W"), ("flash light off", B, "S"),
        ("shut down the torch", P, "W"), ("switch the phone torch off", B, "W"),
        ("turn off the flashlight", B, "W"), ("turn the flashlight off", B, "W"), ("switch off the flashlight", B, "W"),
        ("switch the flashlight off", B, "W"), ("flashlight off", B, "S"), ("torch off", B, "S"), ("turn off the torch", B, "W"),
        ("turn the torch off", B, "W"), ("switch off the torch", B, "W"), ("switch the torch off", B, "W"),
        ("disable the flashlight", B, "W"), ("disable flashlight", B, "W"), ("turn off my flashlight", B, "W"),
        ("turn my flashlight off", B, "W"), ("put the torch off", B, "W"), ("shut off the flashlight", B, "W"),
        ("shut the torch off", B, "W"), ("stop the flashlight", B, "W"), ("deactivate the torch", B, "W"),
        ("kill the flashlight", P, "W"), ("kill the torch light", P, "W"), ("turn off the flash light", B, "W"),
        ("turn off the phone's flashlight", B, "W"), ("turn off the light on my phone", P, "W"),
        ("i'm done with the torch, turn it off", P, "N"), ("can you turn off the torch", P, "N"), ("turn off torch", B, "W"),
        ("switch off flashlight", B, "W"), ("flashlight off now", B, "N"), ("torch light off", B, "S"),
        ("no more flashlight", P, "S"), ("the torch can go off now", P, "N"),
    ]],
    "set_volume": [T(t, {"action": a}, tag=g, wrap=wr) for t, a, g, wr in [
        ("turn the volume up", "up", B, "W"), ("turn up the volume", "up", B, "W"), ("volume up", "up", B, "S"),
        ("increase the volume", "up", B, "W"), ("raise the volume", "up", B, "W"), ("louder", "up", B, "S"),
        ("make it louder", "up", P, "W"), ("turn it up", "up", P, "W"), ("crank up the volume", "up", P, "W"),
        ("pump up the volume", "up", P, "W"), ("a bit louder", "up", P, "S"), ("i can't hear it, turn it up", "up", P, "N"),
        ("boost the volume", "up", B, "W"), ("volume higher", "up", B, "S"), ("can you make it louder", "up", P, "N"),
        ("turn the sound up", "up", B, "W"), ("increase the sound", "up", B, "W"), ("turn up the music", "up", P, "W"),
        ("louder please", "up", B, "N"), ("it's too quiet", "up", P, "N"), ("i can barely hear this", "up", P, "N"),
        ("turn the volume down", "down", B, "W"), ("turn down the volume", "down", B, "W"), ("volume down", "down", B, "S"),
        ("decrease the volume", "down", B, "W"), ("lower the sound", "down", B, "W"), ("quieter", "down", B, "S"),
        ("make it quieter", "down", P, "W"), ("turn it down", "down", P, "W"), ("it's too loud", "down", P, "N"),
        ("reduce the volume", "down", B, "W"), ("a bit quieter", "down", P, "S"), ("turn the sound down", "down", B, "W"),
        ("volume lower", "down", B, "S"), ("that's too loud, turn it down", "down", P, "N"), ("turn down the music", "down", P, "W"),
        ("lower the music", "down", P, "W"), ("not so loud", "down", P, "S"), ("bring the volume down", "down", B, "W"),
        ("mute", "mute", B, "S"), ("mute the volume", "mute", B, "W"), ("mute the sound", "mute", B, "W"),
        ("mute it", "mute", B, "W"), ("turn the sound off", "mute", P, "W"), ("volume off", "mute", B, "S"),
        ("kill the sound", "mute", P, "W"), ("mute audio", "mute", B, "W"), ("mute the music", "mute", B, "W"),
        ("mute my phone", "mute", B, "W"), ("silence the volume", "mute", P, "W"),
        ("unmute", "unmute", B, "S"), ("unmute the volume", "unmute", B, "W"), ("unmute the sound", "unmute", B, "W"),
        ("unmute it", "unmute", B, "W"), ("turn the sound back on", "unmute", P, "W"), ("sound on", "unmute", B, "S"),
        ("bring the sound back", "unmute", P, "W"), ("unmute my phone", "unmute", B, "W"), ("unmute the music", "unmute", B, "W"),
    ]] + [
        T("set the volume to {level}", {"action": "set"}), T("volume {level}", {"action": "set"}, wrap="S"),
        T("volume to {level}", {"action": "set"}, wrap="S"), T("set volume at {level}", {"action": "set"}),
        T("change the volume to {level}", {"action": "set"}), T("put the volume at {level}", {"action": "set"}),
        T("turn the volume to {level}", {"action": "set"}), T("make the volume {level}", {"action": "set"}),
        T("media volume {level}", {"action": "set"}, wrap="S"), T("set media volume to {level}", {"action": "set"}),
        T("set the sound to {level}", {"action": "set"}), T("volume at {level}", {"action": "set"}, wrap="S"),
    ] + [T(t, {"action": "set", "level": lv}, tag=g, wrap=wr) for t, lv, g, wr in [
        ("max volume", 100, B, "S"), ("full volume", 100, B, "S"), ("volume to max", 100, B, "S"),
        ("turn the volume all the way up", 100, P, "W"), ("set the volume to maximum", 100, B, "W"),
        ("volume to full", 100, B, "S"), ("maximum volume", 100, B, "S"), ("half volume", 50, P, "S"),
        ("volume to half", 50, P, "S"), ("set the volume to half", 50, P, "W"), ("volume to zero", 0, B, "S"),
        ("set the volume to minimum", 0, P, "W"), ("turn the volume all the way down", 0, P, "W"),
    ]],
    "open_setting": [T(t, {"setting": s}, tag=g, wrap=wr) for t, s, g, wr in [
        ("turn on wifi", "wifi", B, "W"), ("turn off the wifi", "wifi", B, "W"), ("switch on wi-fi", "wifi", B, "W"),
        ("enable wifi", "wifi", B, "W"), ("disable wifi", "wifi", B, "W"), ("wifi settings", "wifi", B, "S"),
        ("connect to wifi", "wifi", B, "W"), ("connect to a wifi network", "wifi", B, "W"),
        ("show me wifi networks", "wifi", P, "W"), ("wifi on", "wifi", B, "S"), ("wifi off", "wifi", B, "S"),
        ("turn wi-fi off", "wifi", B, "W"), ("go to wifi settings", "wifi", B, "W"), ("switch the wifi on", "wifi", B, "W"),
        ("turn the wifi back on", "wifi", P, "W"), ("open wi-fi settings", "wifi", B, "W"),
        ("turn off bluetooth", "bluetooth", B, "W"), ("enable bluetooth", "bluetooth", B, "W"),
        ("disable bluetooth", "bluetooth", B, "W"), ("bluetooth on", "bluetooth", B, "S"), ("bluetooth off", "bluetooth", B, "S"),
        ("open bluetooth settings", "bluetooth", B, "W"), ("pair my headphones", "bluetooth", P, "W"),
        ("connect my earbuds", "bluetooth", P, "W"), ("connect to my car's bluetooth", "bluetooth", P, "W"),
        ("switch bluetooth on", "bluetooth", B, "W"), ("pair a new device", "bluetooth", P, "W"),
        ("turn the bluetooth on", "bluetooth", B, "W"), ("connect my speaker via bluetooth", "bluetooth", P, "W"),
        ("open display settings", "display", B, "W"), ("change the brightness", "display", B, "W"),
        ("increase the brightness", "display", B, "W"), ("make the screen brighter", "display", P, "W"),
        ("lower the brightness", "display", B, "W"), ("dim the screen", "display", P, "W"),
        ("turn off dark mode", "display", B, "W"), ("change the font size", "display", P, "W"),
        ("screen timeout settings", "display", B, "S"), ("brightness up", "display", B, "S"),
        ("brightness down", "display", B, "S"), ("make the screen dimmer", "display", P, "W"),
        ("enable dark mode", "display", B, "W"), ("adjust the screen brightness", "display", B, "W"),
        ("open sound settings", "sound", B, "W"), ("sound settings", "sound", B, "S"),
        ("change the notification sound", "sound", P, "W"), ("turn on vibration", "sound", P, "W"),
        ("ringtone settings", "sound", B, "S"), ("change the ringtone", "sound", P, "W"), ("turn off vibration", "sound", P, "W"),
        ("battery settings", "battery", B, "S"), ("show battery usage", "battery", B, "W"),
        ("check battery health", "battery", B, "W"), ("turn on battery saver", "battery", B, "W"),
        ("turn on power saving mode", "battery", B, "W"), ("what's draining my battery", "battery", P, "N"),
        ("how much battery do i have left", "battery", P, "N"), ("enable battery saver", "battery", B, "W"),
        ("turn off location", "location", B, "W"), ("enable gps", "location", B, "W"), ("turn on gps", "location", B, "W"),
        ("disable location services", "location", B, "W"), ("location settings", "location", B, "S"),
        ("switch off gps", "location", B, "W"), ("open location settings", "location", B, "W"),
        ("turn location on", "location", B, "W"), ("turn on location services", "location", B, "W"),
        ("turn on airplane mode", "airplane_mode", B, "W"), ("turn off airplane mode", "airplane_mode", B, "W"),
        ("put my phone in airplane mode", "airplane_mode", P, "W"), ("switch on flight mode", "airplane_mode", B, "W"),
        ("airplane mode on", "airplane_mode", B, "S"), ("flight mode off", "airplane_mode", B, "S"),
        ("go into airplane mode", "airplane_mode", P, "W"), ("disable flight mode", "airplane_mode", B, "W"),
        ("turn on aeroplane mode", "airplane_mode", B, "W"),
        ("turn on mobile data", "mobile_data", B, "W"), ("enable cellular data", "mobile_data", B, "W"),
        ("disable mobile data", "mobile_data", B, "W"), ("mobile data on", "mobile_data", B, "S"),
        ("switch off data", "mobile_data", B, "W"), ("turn on 4g", "mobile_data", P, "W"),
        ("check my data usage", "mobile_data", P, "W"), ("open mobile network settings", "mobile_data", B, "W"),
        ("mobile data off", "mobile_data", B, "S"), ("turn off cellular data", "mobile_data", B, "W"),
        ("open notification settings", "notifications", B, "W"), ("notification settings", "notifications", B, "S"),
        ("manage notifications", "notifications", B, "W"), ("turn off notifications for instagram", "notifications", P, "W"),
        ("stop app notifications", "notifications", P, "W"), ("change notification settings", "notifications", B, "W"),
        ("turn on notifications", "notifications", B, "W"), ("turn off notifications", "notifications", B, "W"),
        ("open storage settings", "storage", B, "W"), ("how much space is left", "storage", P, "N"),
        ("check my storage", "storage", B, "W"), ("free up some space", "storage", P, "W"),
        ("storage settings", "storage", B, "S"), ("is my phone storage full", "storage", P, "N"),
        ("clear storage", "storage", B, "W"), ("show me what's using my storage", "storage", P, "W"),
        ("open app settings", "apps", B, "W"), ("manage my apps", "apps", P, "W"), ("show installed apps", "apps", B, "W"),
        ("app settings", "apps", B, "S"), ("see all apps", "apps", B, "W"), ("go to the apps settings", "apps", B, "W"),
        ("check app permissions", "apps", P, "W"), ("show me all my apps", "apps", P, "W"),
        ("switch off the wifi", "wifi", B, "W"), ("connect to my home wifi", "wifi", P, "W"),
        ("show available wifi networks", "wifi", P, "W"), ("join a wifi network", "wifi", B, "W"),
        ("forget this wifi network", "wifi", P, "W"), ("toggle wifi", "wifi", B, "W"), ("turn on the wifi", "wifi", B, "W"),
        ("toggle bluetooth", "bluetooth", B, "W"), ("open the bluetooth menu", "bluetooth", B, "W"),
        ("connect my headphones", "bluetooth", P, "W"), ("pair my airpods", "bluetooth", P, "W"),
        ("disconnect my earbuds", "bluetooth", P, "W"), ("connect to the car stereo", "bluetooth", P, "W"),
        ("turn up the screen brightness", "display", B, "W"), ("make the text bigger", "display", P, "W"),
        ("turn on night mode", "display", P, "W"), ("turn on eye comfort mode", "display", P, "W"),
        ("change the screen timeout", "display", B, "W"), ("keep the screen on longer", "display", P, "W"),
        ("the screen is too bright", "display", P, "N"), ("reduce the brightness", "display", B, "W"),
        ("put my phone on vibrate", "sound", P, "W"), ("turn off keyboard sounds", "sound", P, "W"),
        ("open sound and vibration settings", "sound", B, "W"), ("set my phone to vibrate", "sound", P, "W"),
        ("turn off battery saver", "battery", B, "W"), ("battery saver off", "battery", B, "S"),
        ("why is my battery draining so fast", "battery", P, "N"), ("show me my battery percentage", "battery", P, "W"),
        ("enable power saving", "battery", B, "W"), ("turn gps on", "location", B, "W"), ("location off", "location", B, "S"),
        ("disable gps", "location", B, "W"), ("location on", "location", B, "S"),
        ("turn airplane mode on", "airplane_mode", B, "W"), ("airplane mode off", "airplane_mode", B, "S"),
        ("switch to flight mode", "airplane_mode", P, "W"), ("turn off flight mode", "airplane_mode", B, "W"),
        ("turn data off", "mobile_data", B, "W"), ("switch on mobile data", "mobile_data", B, "W"),
        ("enable 5g", "mobile_data", P, "W"), ("how much data have i used", "mobile_data", P, "N"),
        ("turn on data roaming", "mobile_data", P, "W"), ("show my notification settings", "notifications", B, "W"),
        ("block notifications from facebook", "notifications", P, "W"),
        ("turn off whatsapp notifications", "notifications", P, "W"),
        ("silence notifications from instagram", "notifications", P, "W"), ("clean up storage", "storage", B, "W"),
        ("delete junk files", "storage", P, "W"), ("how much storage do i have", "storage", P, "N"),
        ("check free space", "storage", B, "W"), ("uninstall an app", "apps", P, "W"), ("show app info", "apps", B, "W"),
        ("manage app permissions", "apps", B, "W"), ("force stop an app", "apps", P, "W"),
        ("see which apps are installed", "apps", P, "W"),
    ]],
    "web_search": [
        T("search for {q}", wrap="P"), T("search {q}", wrap="P"), T("google {q}", wrap="P"), T("look up {q}", wrap="P"),
        T("find {q}", wrap="P"), T("search the web for {q}", wrap="P"), T("do a search for {q}", wrap="P"),
        T("can you look up {q}", tag=P, wrap="N"), T("search online for {q}", wrap="P"), T("find me {q}", wrap="P"),
        T("look for {q}", wrap="P"), T("web search {q}", wrap="N"), T("search {q} on google"),
        T("google search {q}", wrap="P"), T("search google for {q}", wrap="P"),
        T("i want to search for {q}", tag=P, wrap="N"), T("browse for {q}", tag=P, wrap="P"),
        T("could you google {q}", tag=P, wrap="N"), T("get me info on {q}", tag=P, wrap="P"),
        T("{question}", wrap="N", w=4), T("hey, {question}", wrap="N"), T("quick question, {question}", tag=P, wrap="N"),
        T("tell me {question}", tag=P, wrap="N"), T("can you tell me {question}", tag=P, wrap="N"),
        T("i want to know {question}", tag=P, wrap="N"), T("do you know {question}", tag=P, wrap="N"),
        T("{plainq}", wrap="N", w=2), T("show me {plainq}", tag=P, wrap="N"),
    ],
    "navigate": [
        T("navigate to {place}", w=2), T("directions to {place}", wrap="S"), T("get directions to {place}"),
        T("take me to {place}"), T("how do i get to {place}", tag=P, wrap="N"), T("route to {place}", wrap="S"),
        T("show me the way to {place}", tag=P), T("show me the route to {place}"), T("start navigation to {place}"),
        T("navigate me to {place}"), T("find the way to {place}", tag=P), T("guide me to {place}", tag=P),
        T("how can i reach {place}", tag=P, wrap="N"), T("get me to {place}", tag=P), T("i need directions to {place}", tag=P, wrap="S"),
        T("show me how to get to {place}", tag=P), T("let's go to {place}", tag=P, wrap="N"), T("head to {place}", tag=P),
        T("take me home", HOME), T("navigate home", HOME), T("directions home", HOME, wrap="S"),
        T("how do i get home", HOME, tag=P, wrap="N"), T("take me back home", HOME, tag=P),
        T("drive to {place}", {"mode": "driving"}), T("drive me to {place}", {"mode": "driving"}),
        T("driving directions to {place}", {"mode": "driving"}), T("how do i drive to {place}", {"mode": "driving"}, tag=P, wrap="N"),
        T("navigate to {place} by car", {"mode": "driving"}), T("car route to {place}", {"mode": "driving"}, wrap="S"),
        T("drive home", {**HOME, "mode": "driving"}), T("drive me to work", {"destination": "work", "mode": "driving"}),
        T("walk to {place}", {"mode": "walking"}), T("walking directions to {place}", {"mode": "walking"}),
        T("how do i walk to {place}", {"mode": "walking"}, tag=P, wrap="N"),
        T("walking route to {place}", {"mode": "walking"}, wrap="S"), T("navigate to {place} on foot", {"mode": "walking"}),
        T("show me how to walk to {place}", {"mode": "walking"}, tag=P), T("walk me home", {**HOME, "mode": "walking"}, tag=P),
        T("get me to {place} by bus", {"mode": "transit"}), T("how do i get to {place} by train", {"mode": "transit"}, tag=P, wrap="N"),
        T("public transport to {place}", {"mode": "transit"}, wrap="S"), T("take the metro to {place}", {"mode": "transit"}, tag=P),
        T("transit directions to {place}", {"mode": "transit"}), T("bus route to {place}", {"mode": "transit"}, wrap="S"),
        T("navigate to {place} by public transport", {"mode": "transit"}),
        T("how to reach {place} by metro", {"mode": "transit"}, tag=P, wrap="N"),
        T("how do i get to {place} by public transport", {"mode": "transit"}, tag=P, wrap="N"),
        T("cycle to {place}", {"mode": "bicycling"}), T("bike route to {place}", {"mode": "bicycling"}, wrap="S"),
        T("cycling directions to {place}", {"mode": "bicycling"}), T("how do i bike to {place}", {"mode": "bicycling"}, tag=P, wrap="N"),
        T("navigate to {place} by bike", {"mode": "bicycling"}), T("bicycle route to {place}", {"mode": "bicycling"}, wrap="S"),
        T("ride my bicycle to {place}", {"mode": "bicycling"}, tag=P),
    ],
    "add_note": [
        T("note down {note}", wrap="P"), T("make a note that {note}", wrap="P"), T("make a note: {note}", wrap="P"),
        T("take a note: {note}", wrap="P"), T("take a note that {note}", wrap="P"), T("add a note: {note}", wrap="P"),
        T("add a note saying {note}", wrap="P"), T("note: {note}", wrap="N"), T("write down {note}", wrap="P"),
        T("write this down: {note}", wrap="P"), T("jot down {note}", wrap="P"), T("save a note: {note}", wrap="P"),
        T("save a note saying {note}", wrap="P"), T("remember that {note}", tag=P, wrap="P"),
        T("create a note: {note}", wrap="P"), T("new note: {note}", wrap="N"), T("add to my notes: {note}", tag=P, wrap="P"),
        T("put this in my notes: {note}", tag=P, wrap="P"), T("note that {note}", wrap="P"),
        T("keep a note that {note}", tag=P, wrap="P"), T("can you note down {note}", tag=P, wrap="N"),
        T("i want to make a note: {note}", tag=P, wrap="N"), T("store this note: {note}", tag=P, wrap="P"),
        T("jot this down: {note}", tag=P, wrap="P"), T("note down that {note}", wrap="P"),
    ],
}

# more no-mode navigation so the model does not over-predict `mode`
TEMPLATES["navigate"] = [t._replace(w=t.w * 1.6) if "mode" not in t.ents else t for t in TEMPLATES["navigate"]]

MISSING = [
    ("set a timer", "missing duration"), ("start a timer", "missing duration"), ("timer", "missing duration"),
    ("set the timer", "missing duration"), ("start a countdown", "missing duration"), ("i need a timer", "missing duration"),
    ("make a timer", "missing duration"), ("can you set a timer", "missing duration"), ("timer please", "missing duration"),
    ("set up a timer", "missing duration"), ("countdown", "missing duration"), ("start the timer", "missing duration"),
    ("set a timer for the pasta", "missing duration"), ("set an alarm", "missing time"), ("set alarm", "missing time"),
    ("wake me up", "missing time"), ("set my alarm", "missing time"), ("create an alarm", "missing time"),
    ("i need an alarm", "missing time"), ("alarm", "missing time"), ("add an alarm", "missing time"),
    ("wake me up tomorrow", "missing time"), ("set an alarm for tomorrow", "missing time"),
    ("set an alarm every weekday", "missing time"), ("set an alarm for work", "missing time"),
    ("remind me", "missing text"), ("set a reminder", "missing text"), ("remind me later", "missing text"),
    ("create a reminder", "missing text"), ("add a reminder", "missing text"), ("remind me at 5 pm", "missing text"),
    ("remind me in an hour", "missing text"), ("set a reminder for monday", "missing text"), ("remind me on friday", "missing text"),
    ("new reminder", "missing text"), ("reminder", "missing text"), ("remind me in 10 minutes", "missing text"),
    ("can you remind me", "missing text"), ("remind me tonight", "missing text"), ("set a reminder for 6 pm", "missing text"),
    ("send a message", "missing contact"), ("send a text", "missing contact"), ("text someone", "missing contact"),
    ("message someone", "missing contact"), ("send an sms", "missing contact"), ("write a message", "missing contact"),
    ("send a whatsapp message", "missing contact"), ("text", "missing contact"), ("message", "missing contact"),
    ("text {anyname}", "missing text"), ("message {anyname}", "missing text"), ("send a whatsapp to {anyname}", "missing text"),
    ("sms {anyname}", "missing text"), ("send a message to {anyname}", "missing text"), ("whatsapp {anyname}", "missing text"),
    ("send a text to {anyname}", "missing text"), ("call", "missing contact"), ("make a call", "missing contact"),
    ("call someone", "missing contact"), ("phone call", "missing contact"), ("dial", "missing contact"),
    ("place a call", "missing contact"), ("i want to make a call", "missing contact"), ("start a call", "missing contact"),
    ("play", "missing query"), ("play something", "missing query"), ("put something on", "missing query"),
    ("play on spotify", "missing query"), ("play on youtube", "missing query"),
    ("play something on spotify", "missing query"), ("play something good", "missing query"),
    ("open", "missing app"), ("open an app", "missing app"), ("launch", "missing app"), ("open the app", "missing app"),
    ("launch an app", "missing app"), ("start an app", "missing app"), ("open something", "missing app"),
    ("search", "missing query"), ("google something", "missing query"), ("look it up", "missing query"),
    ("search the web", "missing query"), ("search for something", "missing query"), ("do a search", "missing query"),
    ("look something up", "missing query"), ("google it", "missing query"), ("search online", "missing query"),
    ("navigate", "missing destination"), ("directions", "missing destination"), ("give me directions", "missing destination"),
    ("start navigation", "missing destination"), ("take me there", "missing destination"), ("navigate there", "missing destination"),
    ("get directions", "missing destination"), ("show me the way", "missing destination"), ("start the gps", "missing destination"),
    ("take a note", "missing text"), ("make a note", "missing text"), ("note this down", "missing text"),
    ("add a note", "missing text"), ("write this down", "missing text"), ("new note", "missing text"),
    ("create a note", "missing text"), ("save a note", "missing text"), ("jot this down", "missing text"), ("note", "missing text"),
]

UNSUPPORTED = [
    "turn on the {room} lights", "turn off the {room} light", "switch on the lights in the {room}", "dim the {room} lights",
    "turn on the lights", "turn off all the lights", "switch off the lights", "lights on", "lights off",
    "make the lights brighter", "turn on the {appliance}", "turn off the {appliance}", "switch on the {appliance}",
    "start the {appliance}", "set the ac to {temp} degrees", "set the temperature to {temp}", "make the room cooler",
    "increase the fan speed", "lock the {door}", "unlock the {door}", "open the {door}", "close the {door}",
    "pay {amount} to {anyname}", "send {amount} to {anyname} on {payapp}", "transfer {amount} to {anyname}",
    "pay my {bill} bill", "recharge my phone for {amount}", "pay {anyname} {amount}", "split the bill with {anyname}",
    "check my bank balance", "request {amount} from {anyname}", "send money to {anyname}", "pay with {payapp}",
    "order {food} from {foodapp}", "order {food}", "get me {food} from {foodapp}", "buy {item} on {shop}",
    "add {item} to my cart", "order {item} from {shop}", "book {ride} to {placetxt}", "book {ride}", "call {ride}",
    "get me {ride}", "book {ride} to the airport", "book a table at {restaurant}", "book a table for {n}",
    "book {n} tickets for {movie}", "book a movie ticket", "book a flight to {city}", "book a train ticket to {city}",
    "book a hotel in {city}", "reserve a room in {city}", "book a doctor's appointment", "email {anyname} the report",
    "send an email to {anyname}", "email my boss", "video call {anyname}", "facetime {anyname}",
    "start a video call with {anyname}", "take a screenshot", "restart my phone", "switch off my phone",
    "turn off my phone", "reboot the phone", "turn on the hotspot", "turn on hotspot", "share my location with {anyname}",
    "read my messages", "read my notifications", "delete all my photos", "clear my call history", "record my screen",
    "set the thermostat to {temp}", "start the car", "lock the car", "unlock my car", "change the tv channel",
    "turn up the tv volume", "mute the tv", "turn on the tv in the {room}", "open the garage", "close the curtains",
    "turn on the sprinklers", "feed the cat", "make me a coffee", "do my homework", "clean my room",
    "translate this conversation", "scan this document", "turn on wireless charging", "format my phone",
]

ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"]
SALAD = ["banana", "purple", "keyboard", "seven", "elephant", "window", "cloud", "pencil", "river", "orange", "potato",
         "galaxy", "monkey", "spoon", "jelly", "rocket", "pillow", "turtle", "carpet", "dinosaur", "lemon", "blue",
         "happy", "sideways", "fifteen", "marble", "tiger", "noodle", "cactus", "teapot", "dishwasher", "giraffe",
         "velvet", "sock", "moon", "pickle", "umbrella", "toaster", "quantum", "jazz hands"]
FILLERS = ["um", "uh", "hmm", "uhh", "erm", "mmm", "huh", "ah", "oh", "meh", "eh", "umm", "hmmm", "uh huh", "er"]


def gibberish(r):
    k = r.random()
    if k < 0.3:
        row = r.choice(ROWS[:3])
        i = r.randrange(0, len(row) - 3)
        s = row[i:i + r.randint(4, min(8, len(row) - i))]
        return s[::-1] if r.random() < 0.3 else s
    if k < 0.45:
        return "".join(r.choices(string.ascii_lowercase, k=r.randint(5, 9)))
    if k < 0.55:
        return r.choice(string.ascii_lowercase) * r.randint(4, 7)
    if k < 0.8:
        return " ".join(r.sample(SALAD, r.randint(2, 4)))
    if k < 0.92:
        return r.choice(FILLERS)
    return f"{''.join(r.choices(string.ascii_lowercase, k=3))} {''.join(r.choices(string.ascii_lowercase, k=4))}"


VERBS = {"set", "start", "make", "create", "add", "wake", "remind", "send", "call", "dial", "place", "play", "put",
         "open", "launch", "search", "google", "look", "do", "navigate", "give", "take", "get", "show", "write",
         "save", "jot", "turn", "switch", "dim", "lock", "unlock", "close", "pay", "transfer", "recharge", "split",
         "check", "request", "order", "buy", "book", "reserve", "email", "video", "facetime", "restart", "reboot",
         "share", "read", "delete", "clear", "record", "change", "mute", "feed", "clean", "translate", "scan",
         "format", "increase", "note"}


def unknown_wrap(text):
    """Grammar-safe wrappers: imperative phrases take prefix+suffix; a phrase ending in a name takes no suffix."""
    words = text.split()
    if len(words) == 1:
        return "S"
    if words[0] not in VERBS:
        return "N"
    return "P" if text.endswith("{anyname}") else "W"


UNKNOWN = {
    "missing": [T(t, {"reason": why}, tag="ambiguous", wrap=unknown_wrap(t)) for t, why in MISSING],
    "unsupported": [T(t, {"reason": "unsupported task"}, tag="oos", wrap=unknown_wrap(t)) for t in UNSUPPORTED],
    "chitchat": [T("{chit}", {"reason": "chit-chat"}, tag="oos", wrap="N", w=4),
                 T("hey, {chit}", {"reason": "chit-chat"}, tag="oos", wrap="N"),
                 T("ok {chit}", {"reason": "chit-chat"}, tag="oos", wrap="N", w=0.5),
                 T("{chit} lol", {"reason": "chit-chat"}, tag="oos", wrap="N", w=0.5)],
    "gibberish": None,  # generated by gibberish()
}

# training examples per intent (unknown is split into its buckets); validation adds 5% on top
TARGETS = {
    "set_timer": 550, "set_alarm": 550, "create_reminder": 600, "send_message": 550, "call_contact": 350,
    "play_media": 500, "open_app": 550, "flashlight": 220, "set_volume": 350, "open_setting": 420,
    "web_search": 450, "navigate": 450, "add_note": 400,
}
UNKNOWN_TARGETS = {"missing": 450, "unsupported": 520, "chitchat": 150, "gibberish": 150}
