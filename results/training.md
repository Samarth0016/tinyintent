# Training runs (PC / GPU side)

LoRA r=16, alpha=32, dropout 0.05, all linear layers, lr 2e-4 cosine with 5% warmup, batch 16, 3 epochs, max length 256,
seed 0. Loss on the assistant JSON only. Pilot runs use `data/finetune/pilot.jsonl` (2,000 rows), main runs use
`data/finetune/train.jsonl` (7,210 rows). Commands: see the README's "Train" section.

Every row is greedy decoding, scored with the same rules as the on-device eval (`eval/score.py`).
`checkpoint-*` rows are the HF model in bf16 on the GPU; `gguf-*` rows are the exported GGUF served by `llama-server`
(`-constrained` = JSON-schema grammar). val = 363 generated rows, v1 = `data/test.jsonl` (131), hard =
`data/test_hard.jsonl` (211), test = v1 + hard. The last five columns are test exact match per tag. Shipped model:
`qwen25-main`, Q4_K_M.

Produced by `python train/report.py runs`.

| Eval | val exact | v1 valid | v1 intent | v1 exact | v1 slot F1 | hard valid | hard exact | hard slot F1 | test exact | gen tok | basic | paraphrase | typo | ambiguous | oos |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| baseline/qwen2.5-0.5b-fewshot-free | - | 82.4 | 59.5 | **36.6** | 50.0 | 81.0 | **29.9** | 41.2 | 32.5 | 22.3 | 38 | 13 | 31 | 12 | 64 |
| baseline/qwen3-0.6b-fewshot-free | - | 92.4 | 78.6 | **50.4** | 65.1 | 89.1 | **36.5** | 56.0 | 41.8 | 22.6 | 46 | 32 | 50 | 6 | 59 |
| qwen25-main/checkpoint-1353 | 96.4 | 100.0 | 100.0 | **100.0** | 100.0 | 100.0 | **97.2** | 97.8 | 98.2 | 17.0 | 99 | 97 | 94 | 100 | 100 |
| qwen25-main/checkpoint-451 | 93.7 | 100.0 | 98.5 | **97.7** | 98.7 | 99.5 | **93.8** | 95.7 | 95.3 | 17.0 | 97 | 94 | 94 | 100 | 90 |
| qwen25-main/checkpoint-902 | 95.3 | 100.0 | 100.0 | **100.0** | 100.0 | 99.5 | **97.6** | 98.6 | 98.5 | 17.0 | 99 | 98 | 94 | 100 | 100 |
| qwen25-main/gguf-Q4_K_M-constrained | 96.4 | 100.0 | 100.0 | **100.0** | 100.0 | 100.0 | **97.6** | 98.2 | 98.5 | 17.0 | 99 | 98 | 94 | 100 | 100 |
| qwen25-main/gguf-Q4_K_M-free | 96.4 | 100.0 | 100.0 | **100.0** | 100.0 | 100.0 | **97.6** | 98.2 | 98.5 | 17.0 | 99 | 98 | 94 | 100 | 100 |
| qwen25-main/gguf-bf16-free | 96.7 | 100.0 | 100.0 | **100.0** | 100.0 | 100.0 | **96.7** | 97.3 | 98.0 | 17.0 | 98 | 97 | 94 | 100 | 100 |
| qwen25-pilot/checkpoint-125 | 79.6 | 97.7 | 90.1 | **81.7** | 88.2 | 98.1 | **78.2** | 86.6 | 79.5 | 16.6 | 78 | 78 | 69 | 71 | 97 |
| qwen25-pilot/checkpoint-250 | 89.8 | 100.0 | 98.5 | **94.7** | 96.1 | 100.0 | **91.0** | 93.6 | 92.4 | 16.9 | 94 | 87 | 88 | 100 | 97 |
| qwen25-pilot/checkpoint-375 | 90.9 | 99.2 | 97.7 | **94.7** | 96.7 | 99.5 | **94.3** | 96.1 | 94.4 | 16.9 | 97 | 92 | 88 | 100 | 92 |
| qwen3-main/checkpoint-1353 | 96.4 | 100.0 | 100.0 | **99.2** | 99.4 | 100.0 | **97.6** | 98.4 | 98.2 | 17.0 | 98 | 98 | 94 | 100 | 100 |
| qwen3-main/checkpoint-451 | 92.6 | 99.2 | 99.2 | **96.9** | 97.4 | 99.5 | **92.9** | 94.5 | 94.4 | 17.0 | 95 | 93 | 88 | 100 | 95 |
| qwen3-main/checkpoint-902 | 96.4 | 100.0 | 100.0 | **99.2** | 99.4 | 100.0 | **96.7** | 97.8 | 97.7 | 17.0 | 98 | 97 | 94 | 100 | 97 |
| qwen3-main/gguf-Q4_K_M-constrained | 96.7 | 100.0 | 100.0 | **99.2** | 99.4 | 100.0 | **97.2** | 98.0 | 98.0 | 17.0 | 98 | 97 | 94 | 100 | 100 |
| qwen3-main/gguf-Q4_K_M-free | 96.7 | 99.2 | 99.2 | **98.5** | 98.7 | 100.0 | **97.2** | 98.0 | 97.7 | 17.0 | 98 | 97 | 88 | 100 | 100 |
| qwen3-main/gguf-bf16-free | 96.4 | 100.0 | 100.0 | **99.2** | 99.4 | 100.0 | **97.6** | 98.4 | 98.2 | 17.0 | 98 | 98 | 94 | 100 | 100 |
| qwen3-pilot/checkpoint-125 | 83.2 | 99.2 | 98.5 | **92.4** | 94.7 | 98.6 | **86.7** | 90.1 | 88.9 | 17.1 | 92 | 85 | 88 | 94 | 85 |
| qwen3-pilot/checkpoint-250 | 92.3 | 100.0 | 99.2 | **97.7** | 98.7 | 100.0 | **94.3** | 95.9 | 95.6 | 17.0 | 97 | 92 | 94 | 100 | 97 |
| qwen3-pilot/checkpoint-375 | 93.1 | 100.0 | 99.2 | **97.7** | 98.7 | 100.0 | **94.8** | 96.1 | 95.9 | 17.0 | 97 | 93 | 94 | 100 | 97 |
