# TinyIntent data (English)

Training and test data for fine-tuning the command -> JSON parser. English only for now; the earlier Hinglish
test cases are archived in `archive/test_hinglish.jsonl` and excluded from scoring.

## Files

| File | Rows | What it is |
|---|---|---|
| `test.jsonl` | 131 | **Test v1**: hand-written held-out set used for the baseline (English part). |
| `test_hard.jsonl` | 211 | **Test hard**: hand-written held-out set aimed at the baseline's failure categories (`focus` field). |
| `train.jsonl` | 7,210 | Generated training examples (raw format). |
| `val.jsonl` | 363 | Generated validation examples (same generator, no overlap with train). |
| `pilot.jsonl` | 2,000 | Stratified subset of `train.jsonl` for a first quick fine-tuning run. |
| `finetune/{train,val,pilot}.jsonl` | | The same rows in chat format, ready for SFT. |
| `audit_sample.jsonl` | 200 | Random training rows to hand-check before the first training run. |
| `stats.md` | | Distribution report written by the generator. |
| `gen/` | | Generator: `vocab.py` (slot values), `slots.py` (numbers/times/dates), `templates.py`, `generate.py`, `check_slots.py`. |

Never train on `test.jsonl` / `test_hard.jsonl`. They are the only honest measure of generalization.

## Vocabulary provenance

The message and note bodies are literal examples in `gen/vocab.py`; the generator selects from these lists, not
from a phone's messages or contacts. The original v1 dataset included a dialable-looking number and password-,
PIN- and identifier-like examples. The dataset author confirmed that these values were invented for the generator.
They have been replaced with ordinary task text in the current generated splits to avoid ambiguity.
Do not add real contact details, credentials or account identifiers as examples.

The released v1 weights and reported scores are unchanged. The dataset used for those runs is at research commit
`848b7eeecb6d9b984a49d317b330fd90e88cb4a7`; regenerating from the current vocabulary produces different training data.

## Formats

Raw (`train/val/pilot.jsonl`):
```json
{"input": "set a pasta timer for 12 minutes", "output": {"intent": "set_timer", "entities": {"duration_seconds": 720, "label": "pasta"}}, "tag": "basic", "source": "set_timer:38"}
```
`tag` is one of basic / paraphrase / typo / ambiguous (missing info) / oos (unsupported, chit-chat, gibberish).
`source` is the template that produced the row.

Chat (`finetune/*.jsonl`), for TRL / Unsloth `SFTTrainer`:
```json
{"messages": [
  {"role": "system", "content": "You are TinyIntent. Convert the user's phone command into one JSON object ..."},
  {"role": "user", "content": "set a pasta timer for 12 minutes"},
  {"role": "assistant", "content": "{\"intent\":\"set_timer\",\"entities\":{\"duration_seconds\":720,\"label\":\"pasta\"}}"}
]}
```
- The system prompt is `finetune_system` in `schema/intents.json` (69 tokens, also exported to `app/src/generated/prompt.json`).
  The app must send exactly this prompt, with no few-shot examples, to the fine-tuned model.
- The assistant target is **compact JSON** (no spaces) with entities in schema order. That's 24% fewer output tokens than
  spaced JSON (96 vs 126 on 5 samples, Qwen3 tokenizer), which saves about 0.75 s per command at ~8 tok/s on the A32.
- Qwen3: apply the chat template with `enable_thinking=False` (adds the empty `<think></think>` block, same as the app)
  and compute the loss on assistant tokens only.

## Labelling policy

The generator and both test sets follow these rules. Keep them in mind when adding or reviewing data.

**Shape**
- `{"intent": ..., "entities": {...}}`, entities in schema order, and **only entities the user actually said**.
- Missing required info -> `unknown` with `missing <first missing required entity>`:
  `missing duration | time | text | contact | query | app | destination`. Other reasons: `chit-chat`, `unsupported task`, `gibberish`.

**Copying text**
- Copy spans exactly as typed (casing, inner punctuation). Remove the trigger words around them:
  "saying", "that", "search for", "note down", "remind me to", "don't let me forget to".
- Short slots drop one leading `the / a / an / my / some`: contact ("my mom" -> "mom"), destination ("the airport" -> "airport"),
  app, labels, media query ("my workout playlist" -> "workout playlist"), reminder text ("my dentist appointment" -> "dentist appointment").
- Free text is kept whole: message text, note text, and web-search questions.
- `open_app.app` is the correctly spelled lowercase name as said ("opn youtub" -> "youtube", "google drive" -> "google drive").

**Numbers and time**
- `duration_seconds` / `after_seconds` = total seconds ("an hour and a half" -> 5400, "2 hours 15 minutes" -> 8100).
- `time` = 24-hour "HH:MM". am/pm or "in the morning / afternoon / evening / at night" decide. No am/pm -> morning
  (alarms and wake-ups). noon = 12:00, midnight = 00:00, "half past six" = 06:30, "quarter to seven" = 06:45.
- "tonight" / "this evening" -> pm, and `date: "today"` for reminders.
- `date` = today | tomorrow | weekday | MM-DD ("on the 5th of january" -> "01-05"). Alarms have no date, so "tomorrow" is dropped.
- Relative alarms are timers: "wake me up in 30 minutes", "alarm in 2 hours" -> `set_timer`.
- Relative reminders use `after_seconds`: "remind me in 20 minutes to ..." -> 1200.
- `days`: every day -> all 7, weekdays -> mon-fri, weekends -> sat+sun, "every monday" -> [mon].

**Intent boundaries**
- open_app vs open_setting: a named settings page or toggle (wifi, bluetooth, brightness, dark mode, ringtone, storage...)
  -> `open_setting`; plain "open settings" -> `open_app` "settings".
- Toggling wifi / bluetooth / airplane mode / mobile data / location -> `open_setting` (the app opens the panel).
- Brightness / screen -> `open_setting` display; volume -> `set_volume`.
- Volume: mute -> mute, max/full -> set 100, half -> set 50, zero -> set 0, louder/"turn it up" -> up. `level` only with `set`.
- Message `app` only if named ("whatsapp ..." -> whatsapp, "sms ..." -> sms); "text" / "message" alone -> no app.
- `play_media`: "watch X" is media; "search youtube for X" and "open spotify and play X" are `play_media` with the app;
  "play music" -> query "music"; "play" / "play something" -> unknown missing query.
- "how do I get to X" -> `navigate`; any other question -> `web_search` with the full question.
- "remember that X" -> `add_note`; "remind me ..." -> `create_reminder`.
- Unsupported look-alikes -> `unknown` "unsupported task": smart home (lights, fan, AC, TV, doors), payments / UPI,
  ordering food or shopping, rides ("call an uber"), bookings (flights, tables, tickets), email, video calls,
  screenshots, restarting the phone, hotspot. But reminders *about* them are fine ("remind me to pay rent").

## What the training set contains

See `stats.md` for the exact numbers. The mix targets the baseline's weak spots:
- **Numbers and times**: durations in digits, words, halves/quarters and combinations; clock times with am/pm,
  a.m./p.m., day-parts, "half past", "quarter to", 24-hour, noon/midnight; relative reminders; calendar dates.
- **Optional entities**: about half to two-thirds of timer / alarm / message / media / volume / navigation rows have
  *no* optional entity, so the model learns to omit them (reminders: 27% have no date/time).
- **Span extraction**: many trigger phrases per intent, always stripped from the label.
- **Intent contrasts**: open_app vs open_setting vs play_media, alarm vs reminder vs timer, note vs reminder,
  navigate vs search, flashlight vs smart-home lights, volume vs brightness, "call mom" vs "call an uber".
- **unknown** (18%): missing info for every intent, unsupported look-alikes, chit-chat, gibberish.
- **Noise**: ~10% typos (only in non-copied words, so labels stay exact), ~15% speech-recognizer style
  (lowercase, no punctuation), politeness wrappers ("can you ... please").

## Checks that run every time

- Every label passes the schema validator (`schema/build.py`); generation stops on the first invalid one.
- `check_slots.py` re-parses 30,000 samples from each number/time/date/days generator with separate code: all match.
- Nothing in train/val equals or nearly equals a test input. The check normalizes, strips politeness wrappers, then
  compares by token overlap (Jaccard >= 0.85) and character similarity (>= 0.92). 415 candidates were dropped.
- The same input never appears with two different labels (0 conflicts).

## Known limitations

- **Template data**: phrasing variety is limited to the templates and slot lists, and the same author wrote the test sets.
  The best extra test is 50-100 commands from real use (yours, friends'), labelled with this policy, kept as
  `test_user.jsonl` and never trained on.
- Some generated sentences are slightly unnatural ("text daughter and say ..."). The labels are still correct.
- Contacts, apps, places and songs come from fixed lists, so unusual names are under-represented.
- Validation rows come from the same templates as training, so they track fit, not generalization.

## Using it for fine-tuning

1. Hand-check `audit_sample.jsonl` (200 rows) against the policy above.
2. Pilot run on `finetune/pilot.jsonl` (2,000 rows, LoRA), evaluate on both test sets, check the format and the failure types.
3. Main run on `finetune/train.jsonl` (7,210 rows) with `finetune/val.jsonl` for early stopping.
4. Convert to GGUF Q4_K_M, re-run the on-device eval (the app bundles both test sets) and compare with
   `results/baseline.md`: Qwen3-0.6B base scores 54.2% exact match on test v1 (free decoding).

## Regenerating

```bash
python schema/build.py            # validate test sets, regenerate app assets + prompts
python data/gen/check_slots.py    # independent re-parse of numbers/times/dates (exits 1 on any mismatch)
python data/gen/generate.py       # deterministic (seed 7); rewrites train/val/pilot/finetune/stats
```
To add phrasing, add templates in `gen/templates.py` or values in `gen/vocab.py`, regenerate, and look at `stats.md`.
