# TinyIntent

Offline natural-language command -> structured JSON -> real Android action, running a small LLM entirely on a 2021 budget phone (Samsung Galaxy A32 4G, Helio G80, CPU only).

```
"remind me tomorrow at 9am to call the bank"
  -> {"intent": "create_reminder", "entities": {"text": "call the bank", "date": "tomorrow", "time": "09:00"}}
  -> Calendar opens pre-filled for tomorrow 09:00
```

This is **v0: base models, no fine-tuning**. It establishes the baseline the fine-tuned model has to beat. See [results/baseline.md](results/baseline.md).

## How it works

```
App (React Native / Expo, llama.rn = llama.cpp)
  command text
    -> system prompt (14 intents + rules) + 12 few-shot turns   [identical every call -> KV cache reused]
    -> GGUF model on CPU, greedy decoding
       optional: JSON-Schema -> GBNF grammar (constrained decoding, invalid JSON impossible)
    -> validate against schema
    -> dispatcher (src/actions.ts) -> Kotlin module / Android intents
```

- The model only **extracts** normalized values (`"HH:MM"`, seconds, `today|tomorrow|weekday`). Date arithmetic happens in code (`reminderStart` in `app/src/actions.ts`), never in the model.
- Nothing irreversible is automatic: SMS / WhatsApp / calls open a pre-filled composer or dialer, reminders open the Calendar insert screen.

| Intent | Action on the phone |
|---|---|
| set_timer, set_alarm | `AlarmClock.ACTION_SET_TIMER/SET_ALARM` (Clock app, no UI) |
| create_reminder | Calendar insert screen, pre-filled |
| send_message, call_contact | contact lookup -> `smsto:` / `wa.me` / `tel:` |
| play_media | YouTube / Spotify search deep link |
| open_app | match installed launcher apps by label |
| flashlight, set_volume | `CameraManager.setTorchMode`, `AudioManager` |
| open_setting | Settings panels / pages |
| web_search, navigate | Google search, Google Maps directions |
| add_note | appends to `notes.txt` in app storage |
| unknown | explains why (chit-chat, unsupported, missing info) |

## Layout

```
schema/intents.json      single source of truth: intents, entities, rules, few-shot examples
schema/build.py          -> app/src/generated/{prompt,output.schema,intents,testset}.json; validates the test sets
data/test.jsonl          131 hand-written held-out English commands (test v1, used for the baseline)
data/test_hard.jsonl     211 hand-written held-out commands aimed at the baseline's failure categories
data/train.jsonl ...     generated fine-tuning data (7,210 train / 363 val / 2,000 pilot) - see data/README.md
data/gen/                data generator (templates + slot vocabularies, numbers/times computed in code)
app/                     Expo SDK 57 app (Expo Router)
  src/app/               screens: index.tsx (voice/typing assistant), developer.tsx (model, eval, bench, log)
  src/engine/            EngineProvider (model load/parse/execute, deep links, [tinyintent] logs), links, queue
  src/assistant/         pure UI logic: answer-card copy (describe), island geometry, screen phases
  src/voice/             on-device speech (expo-speech-recognition) + TTS (expo-speech); *.web.tsx = mock
  src/ui/                orb, island, panel, cards, theme tokens
  src/{llm,actions,eval,validate,models}.ts   model, Android dispatcher, eval harness (*.web.ts = preview stand-ins)
  tests/                 node --test unit tests for the pure modules (npm test)
app/modules/tinyintent-actions/   local Expo module (Kotlin) for Android actions
eval/score.py            scores raw on-device outputs -> results/baseline.md
scripts/                 push_models.ps1, pull_results.ps1, ti.sh (drive the app from the PC)
docs/device.md           device specs
```

## Setup (Windows)

Prereqs: Node 24, JDK 17, Android SDK (platform 36, build-tools 36, NDK 27.1, CMake 3.22) at `%LOCALAPPDATA%\Android\Sdk`, phone with USB debugging.

```powershell
# models (~2 GB) -> .cache/models
python -c "from huggingface_hub import hf_hub_download as d; [d(r,f,local_dir='.cache/models') for r,f in [('unsloth/Qwen3-0.6B-GGUF','Qwen3-0.6B-Q4_K_M.gguf'),('Qwen/Qwen2.5-0.5B-Instruct-GGUF','qwen2.5-0.5b-instruct-q4_k_m.gguf'),('Qwen/Qwen2.5-1.5B-Instruct-GGUF','qwen2.5-1.5b-instruct-q4_k_m.gguf')]]"

python schema/build.py                       # regenerate prompt / schema / test set
cd app; npm install; npx expo prebuild --platform android
cd android; .\gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
adb install -r app\build\outputs\apk\release\app-release.apk
cd ..\..; powershell -File scripts\push_models.ps1
```

## Driving it from the PC

Keep the phone **unlocked with the app in the foreground**. With the lock screen up, Android moves the app to the background cpuset (little cores only) and generation is ~3x slower.

```bash
/usr/bin/bash scripts/ti.sh parse "turn on the flashlight" qwen3-0.6b 6 1   # model, threads, execute
/usr/bin/bash scripts/ti.sh bench qwen3-0.6b 2,4,6,8
/usr/bin/bash scripts/ti.sh eval all 6                                      # 3 models x constrained/free
powershell -File scripts/pull_results.ps1                                   # pull + score -> results/baseline.md
```

(`/usr/bin/bash` = Git Bash; plain `bash` on this machine resolves to WSL.)

## Baseline results

See [results/baseline.md](results/baseline.md). On the 131 English test-v1 commands, all on-device: Qwen2.5-1.5B 61.1% exact match
(87.8% intent), Qwen3-0.6B 54.2% (81.7% intent). Scope is English only; the 14 earlier Hinglish cases are archived.

## Fine-tuning data

`data/finetune/{pilot,train,val}.jsonl` are chat-format SFT files (short system prompt, compact JSON target).
The labelling policy, composition, checks and limitations are in [data/README.md](data/README.md).

```bash
python data/gen/check_slots.py   # independent check of generated numbers/times/dates
python data/gen/generate.py      # deterministic (seed 7) -> data/{train,val,pilot}.jsonl, data/finetune/, data/stats.md
```
