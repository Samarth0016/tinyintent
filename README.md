# TinyIntent

A 0.5B-parameter LLM that turns a spoken-style phone command into structured JSON, fine-tuned with LoRA and running
fully offline on a 2021 budget phone (Samsung Galaxy A32 4G, Helio G80, CPU only).

```
"remind me tomorrow at 9am to call the bank"
  -> {"intent":"create_reminder","entities":{"text":"call the bank","date":"tomorrow","time":"09:00"}}
```

This repo has the schema, the data generator and datasets, the LoRA training and evaluation scripts, and a small
React Native test app that runs the GGUF on the phone. Write-up: [Teaching a budget phone](https://samarthai.me/writing/teaching-a-budget-phone).

**Model:** [semitune/tinyintent-qwen2.5-0.5b](https://huggingface.co/semitune/tinyintent-qwen2.5-0.5b) on Hugging Face has the Q4_K_M GGUF and the LoRA adapter, one folder
per version (`v1/` is the release below). The app that uses it is [tinyintent-product](https://github.com/Samarth0016/tinyintent-product).

## Results

342 held-out commands, measured on the phone (6 threads, Q4_K_M GGUF). Details in [results/finetuned.md](results/finetuned.md)
(on-device) and [results/training.md](results/training.md) (GPU-side runs).

| Model | Exact match | Intent acc | p50 latency |
|---|---|---|---|
| **Qwen2.5-0.5B-Instruct + LoRA** | **98.5%** | 99.7% | 1.6 s |
| Qwen3-0.6B + LoRA | 97.7% | 99.1% | 1.6 s |
| Qwen3-0.6B base, few-shot | 41.2% | 74.0% | 6.4 s |
| Qwen2.5-0.5B base, few-shot | 31.3% | 52.3% | 2.4 s |

**Please read this before quoting the numbers.** All of the data was written by me: the training data comes from my
own templates and word lists, and both test sets were hand-written by me too. They don't overlap (near-duplicates are
filtered out), but they share one author's phrasing, so these scores are likely optimistic. A test set of real users'
commands hasn't been done yet. English only.

## What's here

```
schema/intents.json     14 intents, entities, labelling rules, prompts (single source of truth)
schema/build.py         validates the test sets, writes the app's prompt / JSON schema / test set
data/                   generated train/val/pilot sets, hand-written test sets, generator (data/gen/), see data/README.md
train/                  LoRA training, merge, GGUF export, evaluation (GPU)
eval/                   scoring for the on-device runs
results/                baseline, fine-tuned and training results
app/                    Expo / React Native test app (llama.rn) with an Android action dispatcher
scripts/                drive the app and pull results over adb
```

## Data

```bash
python data/gen/check_slots.py   # independent check of generated numbers / times / dates
python data/gen/generate.py      # deterministic (seed 7) -> data/{train,val,pilot}.jsonl, data/finetune/, data/stats.md
python schema/build.py           # after editing the schema or the test sets
```

`data/finetune/*.jsonl` are chat-format SFT files (short system prompt, compact JSON answer). The labelling policy and
known limitations are in [data/README.md](data/README.md). Never train on `data/test.jsonl` or `data/test_hard.jsonl`.

## Train

Needs a CUDA GPU (the main run took about 2 minutes) and `pip install -r train/requirements.txt`.

```bash
# LoRA run (r=16, alpha=32, 3 epochs); evaluates every epoch checkpoint on val + both test sets
bash train/run.sh Qwen/Qwen2.5-0.5B-Instruct qwen25-main train      # or "pilot" for the 2,000-row set
python train/train.py --base Qwen/Qwen2.5-0.5B-Instruct --data train --out runs/x --check   # just render + print samples
```

Runs go to `runs/<name>/` (git-ignored; set `RUNS_DIR` to change it). The loss is on the JSON answer only, and the
prompt is rendered with the model's own chat template exactly as the app sends it.

## Export and evaluate

Needs a [llama.cpp](https://github.com/ggml-org/llama.cpp) checkout (`LLAMA_CPP`, for `convert_hf_to_gguf.py`) and
`llama-quantize` / `llama-server` on `PATH`.

```bash
# merge the LoRA, convert to GGUF (bf16 + Q4_K_M), evaluate both through llama-server (free + grammar-constrained)
bash train/export_eval.sh Qwen/Qwen2.5-0.5B-Instruct qwen25-main checkpoint-1353 tinyintent-qwen2.5-0.5b-ft

# evaluate any HF model / LoRA checkpoint / GGUF on its own
python train/evaluate.py --base Qwen/Qwen2.5-0.5B-Instruct --adapter runs/qwen25-main/ckpt/checkpoint-902 --out eval.json
python train/evaluate.py --gguf model-Q4_K_M.gguf --prompt fewshot --out eval-base.json   # base model + few-shot prompt
python train/report.py runs                                                           # table of all evals
```

## Run it on a phone

The app in `app/` loads GGUF files from the phone's storage and can run the bundled test sets on-device. Setup is
Windows-flavoured (Node 24, JDK 17, Android SDK 36, NDK 27.1):

```powershell
cd app; npm install; npx expo prebuild --platform android
cd android; .\gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a
adb install -r app\build\outputs\apk\release\app-release.apk
cd ..\..
hf download semitune/tinyintent-qwen2.5-0.5b LICENSE v1/tinyintent-qwen2.5-0.5b-ft-v1-Q4_K_M.gguf --revision 57344d7efef080212951dc830c9e295461ba1dca --local-dir .cache\models
powershell -File scripts\push_models.ps1 -Only qwen2.5-0.5b-ft
```

```bash
bash scripts/ti.sh parse "turn on the flashlight" qwen2.5-0.5b-ft 6 1 auto   # model, threads, execute, mode
bash scripts/run_evals.sh qwen2.5-0.5b-ft:auto qwen3-0.6b:free              # on-device evals with cool-down
powershell -File scripts/pull_results.ps1                                    # -> results/finetuned.md
```

Keep the phone unlocked with the app in front: in the background Android moves it to the slow cores and it gets about
3x slower. More device notes in [docs/device.md](docs/device.md).

## License

MIT, see [LICENSE](LICENSE). Base models are Qwen2.5 / Qwen3 under their own licenses (Apache 2.0).
