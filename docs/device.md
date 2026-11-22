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
