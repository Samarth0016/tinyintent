# Target device

| Property | Value |
|---|---|
| Model | Samsung Galaxy A32 4G (`SM-A325F`, serial `RZ8T31JWNWK`) |
| SoC | MediaTek Helio G80 (`MT6769V/CT`, platform `mt6768`) |
| CPU | 8 cores: 2x Cortex-A75 @ 2.0 GHz (cpu6-7) + 6x Cortex-A55 @ 1.8 GHz (cpu0-5) |
| CPU features | arm64-v8a, NEON (asimd), **dotprod (asimddp)**, fp16 (fphp/asimdhp) |
| GPU | Mali-G52 MC2 (no llama.cpp OpenCL support - CPU inference only) |
| RAM | 7.5 GB total, ~4.1 GB available at idle (+8 GB swap / RAM Plus) |
| Storage | 107 GB, **only ~5.8 GB free** (95% full) |
| OS | Android 13 (API 33), One UI 5.1 |
| Display | 1080x2400 @ 420 dpi |

## Implications
- CPU-only inference; dotprod makes Q4_K_M/Q4_0 matmuls reasonably fast.
- Thread sweep to try: 2 (big cores only), 4, 6, 8. Mixed big/little clusters often peak at 4 threads.
- 3 models (~0.4 + 0.5 + 1.1 GB) fit in free storage, but keep an eye on space.

## Thread sweep (Qwen3-0.6B Q4_K_M, llama.rn `bench(pp=256, tg=64)`, app in foreground)

| Threads | Prompt tok/s | Gen tok/s |
|---|---|---|
| 2 | 37.9 | 7.2 |
| 4 | 53.7 | 7.6 |
| **6** | **58.9** | **8.6** |
| 8 | 60.8 | 3.7 |

6 threads is the sweet spot. At 8 the two slow-cluster stragglers stall every sync barrier and generation collapses.

## Gotchas
- **Lock screen = slow.** When the keyguard is up (or another app is in front and the screen times out), Android moves the app to the `background` cpuset (CPUs 0-3, A55 only) and generation drops to ~3 tok/s. Keep the phone unlocked with the app in the foreground for benchmarks.
- **Thermals.** Sustained eval runs pushed the battery to ~41 C and Android thermal status to 4 (critical) while charging; later runs (Qwen2.5-1.5B) were measured under throttling, so their latency is pessimistic.
- Constrained decoding (JSON-schema grammar) adds ~3-5 s per command on this CPU vs free decoding.
