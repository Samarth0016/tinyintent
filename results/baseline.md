# TinyIntent baseline (no fine-tuning)

Device: Samsung Galaxy A32 4G (Helio G80, CPU only). Android 13. Greedy decoding, system prompt + 12 few-shot examples (cached). English test commands only.

## Test v1 (English) (n=131)

| Model | Decoding | Size (MB) | JSON parse | Schema-valid | Intent acc | Exact match | Slot F1 | p50 latency | p95 latency | Gen tok/s |
|---|---|---|---|---|---|---|---|---|---|---|
| qwen2.5-1.5b | constrained (6t) | 1066 | 100.0% | 100.0% | 87.8% | **61.1%** | 78.8 | 10.89s | 14.57s | 4.1 |
| qwen2.5-1.5b | free (6t) | 1066 | 100.0% | 98.5% | 87.0% | **59.5%** | 77.3 | 5.72s | 9.54s | 4.5 |
| qwen3-0.6b | free (6t) | 378 | 100.0% | 93.9% | 81.7% | **54.2%** | 68.0 | 6.41s | 10.29s | 4.3 |
| qwen3-0.6b | constrained (6t) | 378 | 100.0% | 100.0% | 84.7% | **49.6%** | 62.3 | 10.03s | 15.54s | 3.6 |
| qwen2.5-0.5b | constrained (6t) | 469 | 100.0% | 100.0% | 67.2% | **39.7%** | 48.4 | 4.07s | 7.43s | 7.7 |
| qwen2.5-0.5b | free (6t) | 469 | 100.0% | 84.0% | 62.6% | **38.9%** | 50.9 | 2.68s | 4.46s | 9.6 |

For reference, the original 145-case run including the 14 retired Hinglish commands: qwen2.5-1.5b free 59.3%, qwen2.5-1.5b constrained 59.3%, qwen3-0.6b free 52.4%, qwen3-0.6b constrained 47.6%, qwen2.5-0.5b constrained 37.9%, qwen2.5-0.5b free 37.2% exact match.

Notes: exact match compares intent + all entities after normalization (lowercase, no punctuation, articles dropped); for `unknown` only the intent is compared. Latency is end-to-end per command on the phone with a warm prompt cache. Runs were back-to-back over ~2.5 h while charging (Qwen3 -> Qwen2.5-0.5B -> Qwen2.5-1.5B); battery reached ~41 C and Android thermal status 4 (observed during the 1.5B runs, earlier runs may also have been throttled), so latencies are pessimistic vs a cool phone. Thread sweep and gotchas: [docs/device.md](../docs/device.md).

## Exact match by test slice

| Model | Decoding | basic | paraphrase | typo | ambiguous | oos |
|---|---|---|---|---|---|---|
| qwen2.5-1.5b | constrained | 63% | 51% | 62% | 0% | 100% |
| qwen2.5-1.5b | free | 60% | 46% | 69% | 20% | 100% |
| qwen3-0.6b | free | 58% | 46% | 54% | 20% | 71% |
| qwen3-0.6b | constrained | 52% | 35% | 62% | 20% | 79% |
| qwen2.5-0.5b | constrained | 45% | 30% | 46% | 20% | 43% |
| qwen2.5-0.5b | free | 45% | 19% | 46% | 20% | 64% |

## Per-intent F1 (intent classification)

| Intent | qwen2.5-1.5b const | qwen2.5-1.5b free | qwen3-0.6b free | qwen3-0.6b const | qwen2.5-0.5b const | qwen2.5-0.5b free |
|---|---|---|---|---|---|---|
| add_note | 94 | 94 | 89 | 100 | 95 | 71 |
| call_contact | 89 | 89 | 80 | 84 | 90 | 75 |
| create_reminder | 84 | 89 | 88 | 94 | 0 | 36 |
| flashlight | 100 | 91 | 92 | 100 | 0 | 29 |
| navigate | 100 | 94 | 95 | 100 | 90 | 84 |
| open_app | 80 | 80 | 62 | 62 | 75 | 80 |
| open_setting | 71 | 71 | 88 | 76 | 74 | 80 |
| play_media | 95 | 95 | 82 | 89 | 82 | 80 |
| send_message | 95 | 95 | 82 | 62 | 57 | 46 |
| set_alarm | 89 | 94 | 95 | 95 | 82 | 80 |
| set_timer | 95 | 95 | 95 | 95 | 64 | 95 |
| set_volume | 100 | 93 | 80 | 88 | 67 | 88 |
| unknown | 67 | 70 | 67 | 65 | 42 | 44 |
| web_search | 100 | 100 | 95 | 95 | 61 | 67 |

## Confusion matrix - best run (qwen2.5-1.5b, constrained)

Rows = expected, columns = predicted.

| | add_note | call_con | create_r | flashlig | navigate | open_app | open_set | play_med | send_mes | set_alar | set_time | set_volu | unknown | web_sear |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| add_note | 8 |  | 1 |  |  |  |  |  |  |  |  |  |  |  |
| call_contact |  | 8 |  |  |  |  |  |  |  |  |  |  | 1 |  |
| create_reminder |  |  | 8 |  |  |  |  |  |  | 1 |  |  |  |  |
| flashlight |  |  |  | 6 |  |  |  |  |  |  |  |  |  |  |
| navigate |  |  |  |  | 9 |  |  |  |  |  |  |  |  |  |
| open_app |  |  |  |  |  | 6 |  |  |  |  |  |  | 3 |  |
| open_setting |  |  |  |  |  |  | 5 |  |  |  |  |  | 4 |  |
| play_media |  |  |  |  |  |  |  | 9 |  |  |  |  |  |  |
| send_message |  |  |  |  |  |  |  |  | 9 |  |  |  |  |  |
| set_alarm |  |  |  |  |  |  |  |  |  | 8 |  |  | 1 |  |
| set_timer |  |  |  |  |  |  |  |  |  |  | 9 |  |  |  |
| set_volume |  |  |  |  |  |  |  |  |  |  |  | 7 |  |  |
| unknown |  | 1 | 1 |  |  |  |  | 1 | 1 |  | 1 |  | 14 |  |
| web_search |  |  |  |  |  |  |  |  |  |  |  |  |  | 9 |

## Failure sample - best run (51 failures)

| Input | Expected | Got |
|---|---|---|
| set a 2 hour 15 minute timer | `{"intent": "set_timer", "entities": {"duration_seconds": 8100}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 1530}}` |
| countdown 45 seconds | `{"intent": "set_timer", "entities": {"duration_seconds": 45}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 45, "label": "45 seconds"}}` |
| set a pasta timer for 12 minutes | `{"intent": "set_timer", "entities": {"duration_seconds": 720, "label": "pasta"}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 720}}` |
| can you time 20 minutes for my workout | `{"intent": "set_timer", "entities": {"duration_seconds": 1200, "label": "workout"}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 1200}}` |
| half an hour timer please | `{"intent": "set_timer", "entities": {"duration_seconds": 1800}}` | `{"intent": "set_timer", "entities": {"duration_seconds": 300}}` |
| set an alarm for 7 am | `{"intent": "set_alarm", "entities": {"time": "07:00"}}` | `{"intent": "set_alarm", "entities": {"time": "07:00", "label": "morning"}}` |
| wake me up at 5:45 | `{"intent": "set_alarm", "entities": {"time": "05:45"}}` | `{"intent": "unknown", "entities": {"reason": "chit-chat"}}` |
| alarm at 10 pm | `{"intent": "set_alarm", "entities": {"time": "22:00"}}` | `{"intent": "set_alarm", "entities": {"time": "22:00", "label": "alarm"}}` |
| set an alarm for 6 am every weekday | `{"intent": "set_alarm", "entities": {"time": "06:00", "days": ["mon", "tue", "wed", "thu", "fri"]}}` | `{"intent": "set_alarm", "entities": {"time": "06:00", "label": "morning", "days": ["mon", "tue", "wed", "thu", "fri"]}}` |
| alarm for 9:15 on saturday and sunday | `{"intent": "set_alarm", "entities": {"time": "09:15", "days": ["sat", "sun"]}}` | `{"intent": "set_alarm", "entities": {"time": "09:15", "label": "saturday", "days": ["sat", "sun"]}}` |
| wake me at noon | `{"intent": "set_alarm", "entities": {"time": "12:00"}}` | `{"intent": "set_alarm", "entities": {"time": "12:00", "label": "noon"}}` |
| set an alrm for 8 in the morning | `{"intent": "set_alarm", "entities": {"time": "08:00"}}` | `{"intent": "set_alarm", "entities": {"time": "08:00", "label": "morning"}}` |
| remind me to call dad at 8 pm | `{"intent": "create_reminder", "entities": {"text": "call dad", "time": "20:00"}}` | `{"intent": "create_reminder", "entities": {"text": "call dad", "date": "tomorrow", "time": "20:00"}}` |
| remind me in 30 minutes to take the clothes out | `{"intent": "create_reminder", "entities": {"text": "take the clothes out", "after_seconds": 1800}}` | `{"intent": "create_reminder", "entities": {"text": "take clothes out", "date": "today", "time": "15:00", "after_seconds": 1800}}` |
| don't let me forget to water the plants today at 6pm | `{"intent": "create_reminder", "entities": {"text": "water the plants", "date": "today", "time": "18:00"}}` | `{"intent": "set_alarm", "entities": {"time": "18:00", "label": "water the plants", "days": ["mon", "tue", "wed", "thu", "fri"]}}` |
| remind me in an hour to check the oven | `{"intent": "create_reminder", "entities": {"text": "check the oven", "after_seconds": 3600}}` | `{"intent": "create_reminder", "entities": {"text": "check the oven", "date": "today", "time": "18:00", "after_seconds": 3600}}` |
| remind me to renew my passport | `{"intent": "create_reminder", "entities": {"text": "renew my passport"}}` | `{"intent": "create_reminder", "entities": {"text": "renew my passport", "date": "tomorrow", "time": "12:00"}}` |
| remnd me to buy eggs tomorow | `{"intent": "create_reminder", "entities": {"text": "buy eggs", "date": "tomorrow"}}` | `{"intent": "create_reminder", "entities": {"text": "buy eggs", "date": "tomorrow", "time": "07:00"}}` |
| send a whatsapp to Rahul saying happy birthday | `{"intent": "send_message", "entities": {"contact": "Rahul", "text": "happy birthday", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Rahul", "text": "Happy birthday!"}}` |
| send an sms to dad saying call me back | `{"intent": "send_message", "entities": {"contact": "dad", "text": "call me back", "app": "sms"}}` | `{"intent": "send_message", "entities": {"contact": "dad", "text": "call me back"}}` |
| whatsapp Neha are we still on for dinner | `{"intent": "send_message", "entities": {"contact": "Neha", "text": "are we still on for dinner", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Neha", "text": "are we still on for dinner"}}` |
| send a message to Kavya on whatsapp: thanks for the gift | `{"intent": "send_message", "entities": {"contact": "Kavya", "text": "thanks for the gift", "app": "whatsapp"}}` | `{"intent": "send_message", "entities": {"contact": "Kavya", "text": "thanks for the gift"}}` |
| cal rohit | `{"intent": "call_contact", "entities": {"contact": "rohit"}}` | `{"intent": "unknown", "entities": {"reason": "chit-chat"}}` |
| play shape of you | `{"intent": "play_media", "entities": {"query": "shape of you"}}` | `{"intent": "play_media", "entities": {"query": "shape of you", "app": "spotify"}}` |
| put on some relaxing piano music | `{"intent": "play_media", "entities": {"query": "relaxing piano music"}}` | `{"intent": "play_media", "entities": {"query": "relaxing piano music", "app": "youtube"}}` |
