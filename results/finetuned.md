# TinyIntent on the phone: fine-tuned vs base

Device: Samsung Galaxy A32 4G (Helio G80, CPU only, 6 threads), Android 13. Run on 2026-11-27. Q4_K_M GGUF via llama.rn, greedy decoding, warm prompt cache. Test v1 (131) + test hard (211) English commands.

- **-ft** models: fine-tuned with LoRA, short `finetune_system` prompt, no few-shot examples.
- **base** models: long system prompt + 12 few-shot examples (the baseline setup).
- **auto**: free decoding, retried once with grammar-constrained decoding when the answer fails schema validation. **free\***: the same run scored on the first (free) answer only, so its latency is the auto latency.
- **Exact match**: intent and all entities correct after normalization; for `unknown` only the intent is compared.
- **Conditions**: phone on AC power, unlocked, app in front, exempt from battery optimization; scripts/run_evals.sh waits for the battery to drop below 37 C before each run. Android thermal status still reached 3 (severe) during the fine-tuned runs (see the run log at the end), so latencies are somewhat pessimistic; single commands on a cool phone took 1.0-1.4 s. Load 0.0 s means the model was already in memory.

## 1. Evaluation matrix

| Model | Decoding | Exact v1 | Exact hard | **Exact both** | Intent acc | Schema-valid | Slot F1 | Retries | p50 | p95 | Gen tok/s | Load | Size |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| qwen2.5-0.5b-ft | auto | 100.0% | 97.6% | **98.5%** | 99.7% | 100.0% | 98.9 | 0.0% | 1.63 s | 2.83 s | 12.2 | 0.0 s | 379 MB |
| qwen2.5-0.5b-ft | free* | 100.0% | 97.6% | **98.5%** | 99.7% | 100.0% | 98.9 | - | 1.63 s | 2.83 s | 12.2 | 0.0 s | 379 MB |
| qwen3-0.6b-ft | auto | 99.2% | 96.7% | **97.7%** | 99.1% | 100.0% | 98.2 | 0.6% | 1.56 s | 2.56 s | 12.8 | 5.3 s | 378 MB |
| qwen3-0.6b-ft | free* | 98.5% | 96.7% | **97.4%** | 98.8% | 99.4% | 98.1 | - | 1.56 s | 2.56 s | 12.8 | 5.3 s | 378 MB |
| qwen2.5-0.5b | free | 36.6% | 28.0% | **31.3%** | 52.3% | 81.6% | 43.2 | - | 2.44 s | 3.95 s | 10.8 | 4.3 s | 469 MB |
| qwen3-0.6b | free | 51.1% | 35.1% | **41.2%** | 74.0% | 91.2% | 58.3 | - | 6.38 s | 10.40 s | 4.3 | 5.7 s | 378 MB |

## 2. Gain from fine-tuning (same base model)

| Pair | Exact v1 | Exact hard | Exact both | p50 latency | New prompt tokens p50 |
|---|---|---|---|---|---|
| qwen2.5-0.5b-ft auto vs qwen2.5-0.5b free | 36.6% -> 100.0% | 28.0% -> 97.6% | 31.3 -> **98.5** (+67.3) | 2.44 -> 1.63 s (1.5x faster) | 11 -> 11 |
| qwen3-0.6b-ft auto vs qwen3-0.6b free | 51.1% -> 99.2% | 35.1% -> 96.7% | 41.2 -> **97.7** (+56.4) | 6.38 -> 1.56 s (4.1x faster) | 15 -> 15 |

## 3. Phone vs PC (same Q4_K_M file, free decoding)

Checks that llama.rn on the phone with the app's prompt reproduces llama-server's results on the PC.

| Model | Commands | PC exact | Phone exact | Different answers | Examples |
|---|---|---|---|---|---|
| qwen2.5-0.5b-ft | 342 | 98.5% | 98.5% | 0 | - |
| qwen3-0.6b-ft | 342 | 97.7% | 97.4% | 1 | `open settings` |

## 4. Exact match by test slice

**Test v1 (English)**

| Model | Decoding | ambiguous (n=5) | basic (n=62) | oos (n=14) | paraphrase (n=37) | typo (n=13) |
|---|---|---|---|---|---|---|
| qwen2.5-0.5b-ft | auto | 100% | 100% | 100% | 100% | 100% |
| qwen2.5-0.5b-ft | free* | 100% | 100% | 100% | 100% | 100% |
| qwen3-0.6b-ft | auto | 100% | 100% | 100% | 97% | 100% |
| qwen3-0.6b-ft | free* | 100% | 100% | 100% | 97% | 92% |
| qwen2.5-0.5b | free | 20% | 45% | 64% | 14% | 38% |
| qwen3-0.6b | free | 20% | 55% | 79% | 38% | 54% |

**Test hard**

| Model | Decoding | ambiguous (n=12) | basic (n=111) | oos (n=25) | paraphrase (n=60) | typo (n=3) |
|---|---|---|---|---|---|---|
| qwen2.5-0.5b-ft | auto | 100% | 98% | 100% | 97% | 67% |
| qwen2.5-0.5b-ft | free* | 100% | 98% | 100% | 97% | 67% |
| qwen3-0.6b-ft | auto | 100% | 96% | 100% | 97% | 67% |
| qwen3-0.6b-ft | free* | 100% | 96% | 100% | 97% | 67% |
| qwen2.5-0.5b | free | 8% | 33% | 56% | 12% | 0% |
| qwen3-0.6b | free | 0% | 41% | 48% | 27% | 0% |

## 5. Per-intent F1 (intent classification, both sets)

| Intent | qwen2.5-0.5b-ft auto | qwen2.5-0.5b-ft free* | qwen3-0.6b-ft auto | qwen3-0.6b-ft free* | qwen2.5-0.5b free | qwen3-0.6b free |
|---|---|---|---|---|---|---|
| set_timer | 100 | 100 | 100 | 100 | 91 | 88 |
| set_alarm | 100 | 100 | 100 | 100 | 84 | 87 |
| create_reminder | 100 | 100 | 100 | 100 | 22 | 90 |
| send_message | 100 | 100 | 100 | 100 | 47 | 72 |
| call_contact | 100 | 100 | 100 | 100 | 55 | 78 |
| play_media | 100 | 100 | 100 | 98 | 61 | 68 |
| open_app | 100 | 100 | 96 | 96 | 76 | 53 |
| flashlight | 100 | 100 | 100 | 100 | 40 | 83 |
| set_volume | 100 | 100 | 100 | 100 | 81 | 80 |
| open_setting | 100 | 100 | 98 | 100 | 46 | 81 |
| web_search | 98 | 98 | 98 | 98 | 52 | 81 |
| navigate | 100 | 100 | 100 | 100 | 72 | 97 |
| add_note | 100 | 100 | 100 | 100 | 52 | 85 |
| unknown | 99 | 99 | 98 | 98 | 35 | 53 |

## 6. Latency distribution (end to end, per command)

| Run | <1 s | 1-2 s | 2-3 s | 3-5 s | 5-10 s | >10 s | p90 | max |
|---|---|---|---|---|---|---|---|---|
| qwen2.5-0.5b-ft auto | 0% | 75% | 23% | 3% | 0% | 0% | 2.52 s | 3.4 s |
| qwen3-0.6b-ft auto | 0% | 81% | 18% | 1% | 0% | 0% | 2.32 s | 4.4 s |
| qwen2.5-0.5b free | 0% | 12% | 65% | 23% | 0% | 0% | 3.49 s | 4.8 s |
| qwen3-0.6b free | 0% | 0% | 0% | 4% | 89% | 7% | 9.48 s | 13.4 s |

## 7. Confusion matrix, best fine-tuned run: qwen2.5-0.5b-ft auto

Rows = expected, columns = predicted. Off-diagonal cells are intent errors.

|  | timer | alarm | reminder | message | contact | media | app | flashligh | volume | setting | web_searc | navigate | add_note | unknown |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| set_timer | **31** |  |  |  |  |  |  |  |  |  |  |  |  |  |
| set_alarm |  | **30** |  |  |  |  |  |  |  |  |  |  |  |  |
| create_reminder |  |  | **31** |  |  |  |  |  |  |  |  |  |  |  |
| send_message |  |  |  | **21** |  |  |  |  |  |  |  |  |  |  |
| call_contact |  |  |  |  | **15** |  |  |  |  |  |  |  |  |  |
| play_media |  |  |  |  |  | **23** |  |  |  |  |  |  |  |  |
| open_app |  |  |  |  |  |  | **25** |  |  |  |  |  |  |  |
| flashlight |  |  |  |  |  |  |  | **12** |  |  |  |  |  |  |
| set_volume |  |  |  |  |  |  |  |  | **17** |  |  |  |  |  |
| open_setting |  |  |  |  |  |  |  |  |  | **24** |  |  |  |  |
| web_search |  |  |  |  |  |  |  |  |  |  | **21** |  |  | 1 |
| navigate |  |  |  |  |  |  |  |  |  |  |  | **19** |  |  |
| add_note |  |  |  |  |  |  |  |  |  |  |  |  | **16** |  |
| unknown |  |  |  |  |  |  |  |  |  |  |  |  |  | **56** |

## 8. Confusion matrix, best base run: qwen3-0.6b free

Rows = expected, columns = predicted. Off-diagonal cells are intent errors.

|  | timer | alarm | reminder | message | contact | media | app | flashligh | volume | setting | web_searc | navigate | add_note | unknown | INVALID |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| set_timer | **30** | 1 |  |  |  |  |  |  |  |  |  |  |  |  |  |
| set_alarm | 3 | **26** |  |  |  |  |  |  |  |  |  |  |  |  | 1 |
| create_reminder | 1 | 2 | **27** |  |  |  |  |  |  |  |  |  |  |  | 1 |
| send_message | 1 |  |  | **14** | 1 |  |  |  |  |  |  |  |  | 4 | 1 |
| call_contact |  |  |  |  | **14** |  |  |  |  |  |  |  |  |  | 1 |
| play_media |  |  |  |  |  | **14** |  |  |  |  | 5 |  | 1 |  | 3 |
| open_app |  |  |  |  | 2 | 1 | **9** | 1 |  | 1 |  |  | 1 | 1 | 9 |
| flashlight |  |  |  |  |  |  |  | **12** |  |  |  |  |  |  |  |
| set_volume |  |  |  |  |  |  |  |  | **14** |  |  |  |  | 1 | 2 |
| open_setting |  |  |  |  |  |  |  |  | 3 | **17** |  |  |  | 2 | 2 |
| web_search |  |  |  |  |  |  |  |  |  |  | **19** |  |  | 3 |  |
| navigate |  |  |  |  |  |  |  |  |  |  |  | **19** |  |  |  |
| add_note |  |  |  |  |  |  |  |  |  |  |  |  | **14** |  | 2 |
| unknown | 2 | 1 | 2 | 4 | 4 | 3 |  | 4 | 1 |  | 1 | 1 | 1 | **24** | 8 |

## Failures: qwen2.5-0.5b-ft auto (5 of 342)

| Set | Tag | Input | Expected | Got |
|---|---|---|---|---|
| hard | paraphrase | start a countdown for one hour twenty minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 4800}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 4200}}` |
| hard | basic | set a timer for 1 hour and 5 minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 3900}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 6300}}` |
| hard | paraphrase | set an alarm for quarter to seven | `{"intent": "set_alarm", "entities": {"time": "06:45"}}` | `{"intent": "set_alarm", "entities": {"time": "07:15"}}` |
| hard | typo | opn gmial | `{"intent": "open_app", "entities": {"app": "gmail"}}` | `{"intent": "open_app", "entities": {"app": "google maps"}}` |
| hard | basic | how do i reset my router | `{"intent": "web_search", "entities": {"query": "how do i reset my router"}}` | `{"intent": "unknown", "entities": {"reason": "unsupported task"}}` |

## Failures: qwen3-0.6b-ft auto (8 of 342)

| Set | Tag | Input | Expected | Got |
|---|---|---|---|---|
| v1 | paraphrase | set a 2 hour 15 minute timer | `{"intent": "set_timer", "entities": {"duration_seconds": 8100}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 7500}}` |
| hard | paraphrase | start a countdown for one hour twenty minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 4800}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 5400}}` |
| hard | basic | set a timer for 1 hour and 5 minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 3900}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 6300}}` |
| hard | paraphrase | set an alarm for quarter to seven | `{"intent": "set_alarm", "entities": {"time": "06:45"}}` | `{"intent": "set_alarm", "entities": {"time": "07:15"}}` |
| hard | basic | open the clock | `{"intent": "open_app", "entities": {"app": "clock"}}` | `{"intent": "unknown", "entities": {"reason": "unsupported task"}}` |
| hard | basic | open settings | `{"intent": "open_app", "entities": {"app": "settings"}}` | `{"intent": "open_setting", "entities": {"setting": "apps"}}` |
| hard | typo | opn gmial | `{"intent": "open_app", "entities": {"app": "gmail"}}` | `{"intent": "open_app", "entities": {"app": "google maps"}}` |
| hard | basic | how do i reset my router | `{"intent": "web_search", "entities": {"query": "how do i reset my router"}}` | `{"intent": "unknown", "entities": {"reason": "unsupported task"}}` |

Retried with grammar (2):

- `ply despacito on spotfy`: free `<think>

</think>

{"intent":"play_media","entities":{"query":"despacito","app":` -> ok
- `open settings`: free `<think>

</think>

{"intent":"open_setting","entities":{"setting":"settings"}}` -> ok

## Run log (battery temperature in 0.1 C, Android thermal status)

```
2026-11-27 22:48:46 cooling: battery 398 > 370
2026-11-27 22:49:17 cooling: battery 397 > 370
2026-11-27 22:49:47 cooling: battery 395 > 370
2026-11-27 22:50:17 cooling: battery 392 > 370
2026-11-27 22:50:48 cooling: battery 391 > 370
2026-11-27 22:51:18 cooling: battery 389 > 370
2026-11-27 22:51:48 cooling: battery 387 > 370
2026-11-27 22:52:18 cooling: battery 385 > 370
2026-11-27 22:52:49 cooling: battery 384 > 370
2026-11-27 22:53:19 cooling: battery 381 > 370
2026-11-27 22:53:49 cooling: battery 381 > 370
2026-11-27 22:54:20 cooling: battery 381 > 370
2026-11-27 22:54:50 cooling: battery 378 > 370
2026-11-27 22:55:20 cooling: battery 376 > 370
2026-11-27 22:55:51 cooling: battery 375 > 370
2026-11-27 22:56:21 cooling: battery 372 > 370
2026-11-27 22:56:51 cooling: battery 372 > 370
2026-11-27 22:57:21 cooling: battery 376 > 370
2026-11-27 22:57:52 start qwen3-0.6b-ft auto t=6 battery=369 thermal=1
2026-11-27 23:07:36 done  qwen3-0.6b-ft auto in 583s battery=396 thermal=3
2026-11-27 23:07:36 [tinyintent] eval {"model":"qwen3-0.6b-ft","mode":"auto","threads":6,"n":342,"jsonParseRate":100,"schemaValidRate":100,"intentAccuracy":99.1,"retryRate":0.6,"latencyP50":1561,"latencyP95":2563,"promptTokensP50":15,"genTokPerSec":12.8,"loadMs":5334,"file":"/storage/emulated/0/Android/data/com.tinyintent.app/files/results/qwen3-0.6b-ft_auto_t6.json"}
2026-11-27 23:07:36 cooling: battery 388 > 370
2026-11-27 23:08:06 cooling: battery 387 > 370
2026-11-27 23:08:37 cooling: battery 398 > 370
2026-11-27 23:09:07 cooling: battery 388 > 370
2026-11-27 23:09:37 cooling: battery 387 > 370
2026-11-27 23:10:08 cooling: battery 387 > 370
2026-11-27 23:10:38 cooling: battery 385 > 370
2026-11-27 23:11:08 cooling: battery 388 > 370
2026-11-27 23:11:39 cooling: battery 382 > 370
2026-11-27 23:12:09 cooling: battery 393 > 370
2026-11-27 23:12:39 cooling: battery 377 > 370
2026-11-27 23:13:10 cooling: battery 371 > 370
2026-11-27 23:13:40 start qwen2.5-0.5b free t=6 battery=366 thermal=1
2026-11-27 23:29:16 done  qwen2.5-0.5b free in 935s battery=340 thermal=2
2026-11-27 23:29:16 [tinyintent] eval {"model":"qwen2.5-0.5b","mode":"free","threads":6,"n":342,"jsonParseRate":98.5,"schemaValidRate":81.6,"intentAccuracy":52.3,"retryRate":0,"latencyP50":2442,"latencyP95":3948,"promptTokensP50":11,"genTokPerSec":10.8,"loadMs":4336,"file":"/storage/emulated/0/Android/data/com.tinyintent.app/files/results/qwen2.5-0.5b_free_t6.json"}
2026-11-27 23:29:16 start qwen3-0.6b free t=6 battery=340 thermal=2
2026-11-28 00:08:45 done  qwen3-0.6b free in 2369s battery=336 thermal=2
2026-11-28 00:08:45 [tinyintent] eval {"model":"qwen3-0.6b","mode":"free","threads":6,"n":342,"jsonParseRate":100,"schemaValidRate":91.2,"intentAccuracy":74,"retryRate":0,"latencyP50":6382,"latencyP95":10400,"promptTokensP50":15,"genTokPerSec":4.3,"loadMs":5749,"file":"/storage/emulated/0/Android/data/com.tinyintent.app/files/results/qwen3-0.6b_free_t6.json"}
2026-11-28 00:08:46 all done
```
