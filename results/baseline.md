# TinyIntent baseline (no fine-tuning)

Device: Samsung Galaxy A32 4G (Helio G80, CPU only). Android 13. 145 held-out test commands, greedy decoding, system prompt + 12 few-shot examples (cached).

| Model | Decoding | Size (MB) | JSON parse | Schema-valid | Intent acc | Exact match | Slot F1 | p50 latency | p95 latency | Gen tok/s |
|---|---|---|---|---|---|---|---|---|---|---|
| qwen2.5-1.5b | free (6t) | 1066 | 100.0% | 98.6% | 87.6% | **59.3%** | 75.5 | 5.72s | 9.54s | 4.5 |
| qwen2.5-1.5b | constrained (6t) | 1066 | 100.0% | 100.0% | 86.9% | **59.3%** | 76.9 | 10.83s | 14.58s | 4.2 |
| qwen3-0.6b | free (6t) | 378 | 100.0% | 93.1% | 80.7% | **52.4%** | 65.9 | 6.40s | 9.81s | 4.3 |
| qwen3-0.6b | constrained (6t) | 378 | 100.0% | 100.0% | 82.8% | **47.6%** | 60.1 | 9.88s | 15.64s | 3.6 |
| qwen2.5-0.5b | constrained (6t) | 469 | 100.0% | 100.0% | 65.5% | **37.9%** | 46.2 | 4.11s | 7.42s | 7.7 |
| qwen2.5-0.5b | free (6t) | 469 | 100.0% | 84.1% | 60.0% | **37.2%** | 48.5 | 2.69s | 4.46s | 9.6 |

Notes: exact match compares intent + all entities after normalization (lowercase, no punctuation, articles dropped); for `unknown` only the intent is compared. Latency is end-to-end per command on the phone with a warm prompt cache. Runs were back-to-back over ~2.5 h while charging (Qwen3 -> Qwen2.5-0.5B -> Qwen2.5-1.5B); battery reached ~41 C and Android thermal status 4 (observed during the 1.5B runs, earlier runs may also have been throttled), so latencies are pessimistic vs a cool phone. Thread sweep and gotchas: [docs/device.md](../docs/device.md).

## Exact match by test slice

| Model | Decoding | basic | paraphrase | hinglish | typo | ambiguous | oos |
|---|---|---|---|---|---|---|---|
| qwen2.5-1.5b | free | 60% | 46% | 57% | 69% | 20% | 100% |
| qwen2.5-1.5b | constrained | 63% | 51% | 43% | 62% | 0% | 100% |
| qwen3-0.6b | free | 58% | 46% | 36% | 54% | 20% | 71% |
| qwen3-0.6b | constrained | 52% | 35% | 29% | 62% | 20% | 79% |
| qwen2.5-0.5b | constrained | 45% | 30% | 21% | 46% | 20% | 43% |
| qwen2.5-0.5b | free | 45% | 19% | 21% | 46% | 20% | 64% |

## Per-intent F1 (intent classification)

| Intent | qwen2.5-1.5b free | qwen2.5-1.5b const | qwen3-0.6b free | qwen3-0.6b const | qwen2.5-0.5b const | qwen2.5-0.5b free |
|---|---|---|---|---|---|---|
| add_note | 95 | 95 | 90 | 100 | 95 | 75 |
| call_contact | 90 | 90 | 82 | 80 | 91 | 71 |
| create_reminder | 90 | 86 | 82 | 89 | 0 | 33 |
| flashlight | 92 | 100 | 93 | 100 | 0 | 25 |
| navigate | 95 | 100 | 90 | 95 | 86 | 80 |
| open_app | 75 | 75 | 57 | 57 | 71 | 75 |
| open_setting | 75 | 67 | 89 | 78 | 70 | 75 |
| play_media | 95 | 95 | 84 | 90 | 78 | 75 |
| send_message | 95 | 95 | 84 | 67 | 53 | 43 |
| set_alarm | 95 | 90 | 95 | 95 | 84 | 75 |
| set_timer | 95 | 95 | 95 | 95 | 62 | 95 |
| set_volume | 94 | 100 | 82 | 89 | 67 | 89 |
| unknown | 70 | 62 | 65 | 59 | 41 | 42 |
| web_search | 100 | 95 | 90 | 90 | 64 | 67 |

## Confusion matrix - best run (qwen2.5-1.5b, free)

Rows = expected, columns = predicted.

| | add_note | call_con | create_r | flashlig | navigate | open_app | open_set | play_med | send_mes | set_alar | set_time | set_volu | unknown | web_sear | INVALID |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| add_note | 9 |  | 1 |  |  |  |  |  |  |  |  |  |  |  |  |
| call_contact |  | 9 |  |  |  |  |  |  |  |  |  |  | 1 |  |  |
| create_reminder |  |  | 9 |  |  |  |  |  |  |  |  |  |  |  | 1 |
| flashlight |  |  |  | 6 |  |  |  |  |  |  |  | 1 |  |  |  |
| navigate |  |  |  |  | 9 |  |  |  |  |  |  |  |  |  | 1 |
| open_app |  |  |  |  |  | 6 |  |  |  |  |  |  | 4 |  |  |
| open_setting |  |  |  |  |  |  | 6 |  |  |  |  |  | 4 |  |  |
| play_media |  |  |  |  |  |  |  | 10 |  |  |  |  |  |  |  |
| send_message |  |  |  |  |  |  |  |  | 10 |  |  |  |  |  |  |
| set_alarm |  |  |  |  |  |  |  |  |  | 9 |  |  | 1 |  |  |
| set_timer |  |  |  |  |  |  |  |  |  |  | 10 |  |  |  |  |
| set_volume |  |  |  |  |  |  |  |  |  |  |  | 8 |  |  |  |
| unknown |  | 1 |  |  |  |  |  | 1 | 1 |  | 1 |  | 16 |  |  |
| web_search |  |  |  |  |  |  |  |  |  |  |  |  |  | 10 |  |

## Failure sample - best run (59 failures)

| Input | Expected | Got |
|---|---|---|
| set a 2 hour 15 minute timer | `{"intent": "set_timer", "entities": {"duration_seconds": 8100}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 1530}}` |
| countdown 45 seconds | `{"intent": "set_timer", "entities": {"duration_seconds": 45}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 450}}` |
| set a pasta timer for 12 minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 720, "label": "pasta"}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 720}}` |
| can you time 20 minutes for my workout | `{"intent": "set_timer", "entities": {"duration_seconds": 1200, "label": "workout"}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 1200}}` |
| half an hour timer please | `{"intent": "set_timer", "entities": {"duration_seconds": 1800}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 300}}` |
| set an alarm for 7 am | `{"intent": "set_alarm", "entities": {"time": "07:00"}}` | `{"intent": "set_alarm", "entities": {"time": "07:00", "label": "morning"}}` |
| wake me up at 5:45 | `{"intent": "set_alarm", "entities": {"time": "05:45"}}` | `{"intent": "unknown", "entities": {"reason": "chit-chat"}}` |
| alarm at 10 pm | `{"intent": "set_alarm", "entities": {"time": "22:00"}}` | `{"intent": "set_alarm", "entities": {"time": "22:00", "label": "alarm"}}` |
| set an alarm for 6 am every weekday | `{"intent": "set_alarm", "entities": {"time": "06:00", "days": ["mon", "tue", "wed", "thu", "fri"]}}` | `{"intent": "set_alarm", "entities": {"time": "06:00", "label": "alarm", "days": ["mon", "tue", "wed", "thu", "fri"]}}` |
| alarm for 9:15 on saturday and sunday | `{"intent": "set_alarm", "entities": {"time": "09:15", "days": ["sat", "sun"]}}` | `{"intent": "set_alarm", "entities": {"time": "09:15", "label": "alarm", "days": ["sat", "sun"]}}` |
| wake me at noon | `{"intent": "set_alarm", "entities": {"time": "12:00"}}` | `{"intent": "set_alarm", "entities": {"time": "12:00", "label": "noon"}}` |
| kal subah 6 baje ka alarm laga do | `{"intent": "set_alarm", "entities": {"time": "06:00"}}` | `{"intent": "set_alarm", "entities": {"time": "06:00", "label": "alarm"}}` |
| set an alrm for 8 in the morning | `{"intent": "set_alarm", "entities": {"time": "08:00"}}` | `{"intent": "set_alarm", "entities": {"time": "08:00", "label": "morning"}}` |
| remind me to call dad at 8 pm | `{"intent": "create_reminder", "entities": {"text": "call dad", "time": "20:00"}}` | `{"intent": "create_reminder", "entities": {"text": "call dad", "date": "tomorrow", "time": "20:00"}}` |
| remind me on friday to pay rent | `{"intent": "create_reminder", "entities": {"text": "pay rent", "date": "friday"}}` | `{"intent": "create_reminder", "entities": {"text": "pay rent", "date": "friday", "time": "00:00"}}` |
| remind me in 30 minutes to take the clothes out | `{"intent": "create_reminder", "entities": {"text": "take the clothes out", "after_seconds": 1800}}` | `{"intent": "create_reminder", "entities": {"text": "take the clothes out", "date": "today", "time": "15:00"}}` |
| don't let me forget to water the plants today at 6pm | `{"intent": "create_reminder", "entities": {"text": "water the plants", "date": "today", "time": "18:00"}}` | `INVALID: '{"intent": "set_alarm", "entities": {"time": "18:00", "label": "water the plants'` |
| remind me in an hour to check the oven | `{"intent": "create_reminder", "entities": {"text": "check the oven", "after_seconds": 3600}}` | `{"intent": "create_reminder", "entities": {"text": "check the oven", "date": "today", "time": "18:00"}}` |
| remind me to renew my passport | `{"intent": "create_reminder", "entities": {"text": "renew my passport"}}` | `{"intent": "create_reminder", "entities": {"text": "renew my passport", "date": "tomorrow", "time": "12:00"}}` |
| mujhe shaam 7 baje gym jaana yaad dilana | `{"intent": "create_reminder", "entities": {"text": "gym jaana", "time": "19:00"}}` | `{"intent": "create_reminder", "entities": {"text": "gym", "date": "tomorrow", "time": "23:00"}}` |
| send a whatsapp to Rahul saying happy birthday | `{"intent": "send_message", "entities": {"contact": "Rahul", "text": "happy birthday", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Rahul", "text": "Happy birthday"}}` |
| send an sms to dad saying call me back | `{"intent": "send_message", "entities": {"contact": "dad", "text": "call me back", "app": "sms"}}` | `{"intent": "send_message", "entities": {"contact": "dad", "text": "call me back"}}` |
| whatsapp Neha are we still on for dinner | `{"intent": "send_message", "entities": {"contact": "Neha", "text": "are we still on for dinner", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Neha", "text": "are we still on for dinner"}}` |
| send a message to Kavya on whatsapp: thanks for the gift | `{"intent": "send_message", "entities": {"contact": "Kavya", "text": "thanks for the gift", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Kavya", "text": "thanks for the gift"}}` |
| cal rohit | `{"intent": "call_contact", "entities": {"contact": "rohit"}}` | `{"intent": "unknown", "entities": {"reason": "chit-chat"}}` |
