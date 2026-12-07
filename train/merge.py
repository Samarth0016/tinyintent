"""Merge a LoRA checkpoint into the base model (in fp32, saved as bf16) with the base model's own tokenizer files.

    python merge.py --base Qwen/Qwen3-0.6B --adapter RUN/ckpt/checkpoint-902 --out RUN/merged
"""
import argparse

import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

p = argparse.ArgumentParser()
p.add_argument("--base", required=True)
p.add_argument("--adapter", required=True)
p.add_argument("--out", required=True)
a = p.parse_args()

model = AutoModelForCausalLM.from_pretrained(a.base, dtype=torch.float32)
model = PeftModel.from_pretrained(model, a.adapter).merge_and_unload().to(torch.bfloat16)
model.save_pretrained(a.out, safe_serialization=True)
AutoTokenizer.from_pretrained(a.base).save_pretrained(a.out)  # keeps the original chat template for the GGUF
print("saved", a.out)
