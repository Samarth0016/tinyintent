# TinyIntent

Offline natural-language command -> structured JSON -> real Android action, running a small LLM entirely on a 2021 budget phone (Samsung Galaxy A32 4G, Helio G80, CPU only).

```
"remind me tomorrow at 9am to call the bank"
  -> {"intent": "create_reminder", "entities": {"text": "call the bank", "date": "tomorrow", "time": "09:00"}}
  -> Calendar opens pre-filled for tomorrow 09:00
```

The app ships a **fine-tuned Qwen2.5-0.5B** (LoRA, Q4_K_M, 379 MB): **98.5% exact match** on 342 held-out commands, about **1.6 s** per command on the phone. Base models with few-shot prompting reach 31-41%. See [results/finetuned.md](results/finetuned.md); the earlier base-model baseline is in [results/baseline.md](results/baseline.md).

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
app/                     Expo SDK 57 app (App.tsx, src/{llm,actions,eval,validate,models}.ts)
app/modules/tinyintent-actions/   local Expo module (Kotlin) for Android actions
eval/compare.py          fine-tuned vs base on-device runs -> results/finetuned.md (evaluation matrix)
eval/score.py            base-model baseline runs -> results/baseline.md
scripts/                 push_models.ps1, pull_results.ps1, ti.sh (drive the app from the PC), run_evals.sh (evals with cool-down)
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
/usr/bin/bash scripts/ti.sh parse "turn on the flashlight" qwen2.5-0.5b-ft 6 1 auto  # model, threads, execute, mode
/usr/bin/bash scripts/ti.sh bench qwen2.5-0.5b-ft 2,4,6,8
/usr/bin/bash scripts/run_evals.sh qwen2.5-0.5b-ft:auto qwen3-0.6b:free     # evals, waits for battery < 37 C between runs
powershell -File scripts/pull_results.ps1                                     # pull + compare -> results/finetuned.md
```

(`/usr/bin/bash` = Git Bash; plain `bash` on this machine resolves to WSL.)

## Fine-tuned results (on the phone)

From [results/finetuned.md](results/finetuned.md): 342 commands (test v1 + test hard), 6 threads, `auto` decoding for the fine-tuned models (free decoding, plus one grammar-constrained retry if the answer is invalid).

| Model | Exact match | Intent acc | p50 latency | p95 latency |
|---|---|---|---|---|
| **Qwen2.5-0.5B fine-tuned** | **98.5%** | 99.7% | 1.63 s | 2.83 s |
| Qwen3-0.6B fine-tuned | 97.7% | 99.1% | 1.56 s | 2.56 s |
| Qwen3-0.6B base + few-shot | 41.2% | 74.0% | 6.38 s | 10.40 s |
| Qwen2.5-0.5B base + few-shot | 31.3% | 52.3% | 2.44 s | 3.95 s |

The phone gives the same answers as llama-server on the PC for the same GGUF (0 and 1 differences out of 342).
The remaining errors are hour+minute durations, "quarter to seven", "opn gmial" and "how do I ..." questions.
Both test sets were written by the same author as the training templates, so a real-user test set is next.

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
