"""LoRA fine-tune on data/finetune/{pilot,train}.jsonl.

    python train/train.py --base Qwen/Qwen2.5-0.5B-Instruct --data pilot --out runs/qwen25-pilot [--check]

Each row is rendered with the base model's own chat template and enable_thinking=False. The prompt part is exactly the
generation prompt the app builds (system + user + assistant header, incl. Qwen3's empty think block); the loss is on
the assistant JSON + <|im_end|> only. Saves the LoRA adapter after every epoch (ckpt/checkpoint-*), merging is done by
merge.py on the chosen checkpoint.
"""
import argparse
import json
import random
import statistics
import sys
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer, DataCollatorForSeq2Seq, Trainer, TrainingArguments

from common import REPO, SYSTEM, TEMPLATE_KW, read_jsonl

p = argparse.ArgumentParser()
p.add_argument("--base", required=True)
p.add_argument("--out", required=True)
p.add_argument("--data", default="pilot", help="pilot | train (data/finetune/<name>.jsonl)")
p.add_argument("--epochs", type=float, default=3)
p.add_argument("--lr", type=float, default=2e-4)
p.add_argument("--r", type=int, default=16)
p.add_argument("--alpha", type=int, default=32)
p.add_argument("--dropout", type=float, default=0.05)
p.add_argument("--bs", type=int, default=16)
p.add_argument("--max-len", type=int, default=256)
p.add_argument("--seed", type=int, default=0)
p.add_argument("--check", action="store_true", help="render + tokenize everything, print samples and exit")
a = p.parse_args()
random.seed(a.seed)

tok = AutoTokenizer.from_pretrained(a.base)
END = "<|im_end|>"
END_ID = tok.convert_tokens_to_ids(END)


def render(msgs):
    assert [m["role"] for m in msgs] == ["system", "user", "assistant"] and msgs[0]["content"] == SYSTEM, msgs
    prompt = tok.apply_chat_template(msgs[:2], add_generation_prompt=True, tokenize=False, **TEMPLATE_KW)
    full = tok.apply_chat_template(msgs, tokenize=False, **TEMPLATE_KW)
    if not full.startswith(prompt):
        sys.exit(f"chat template mismatch: the trained prompt would differ from the generation prompt\n{prompt!r}\n{full!r}")
    completion = full[len(prompt):].rstrip("\n")
    if completion != msgs[2]["content"] + END:
        sys.exit(f"unexpected completion {completion!r}")
    p_ids = tok(prompt, add_special_tokens=False)["input_ids"]  # tokenized separately, like the app at inference
    c_ids = tok(completion, add_special_tokens=False)["input_ids"]
    assert c_ids[-1] == END_ID, c_ids[-5:]
    return {"input_ids": p_ids + c_ids, "attention_mask": [1] * (len(p_ids) + len(c_ids)),
            "labels": [-100] * len(p_ids) + c_ids, "_prompt": prompt, "_completion": completion}


def load(name):
    rows = [render(r["messages"]) for r in read_jsonl(REPO / "data" / "finetune" / f"{name}.jsonl")]
    long = [r for r in rows if len(r["input_ids"]) > a.max_len]
    if long:
        sys.exit(f"{name}: {len(long)} rows longer than --max-len {a.max_len}")
    return rows


train, val = load(a.data), load("val")
lens = [len(r["input_ids"]) for r in train]
clens = [sum(x != -100 for x in r["labels"]) for r in train]
print(f"train {len(train)} ({a.data})  val {len(val)}  tokens/row mean {statistics.mean(lens):.0f} max {max(lens)}  "
      f"completion mean {statistics.mean(clens):.1f} max {max(clens)}", flush=True)

if a.check:
    for x in random.sample(train, 3):
        print("=" * 80 + "\n" + x["_prompt"] + "\033[32m" + x["_completion"] + "\033[0m")
    print("prompt token ids (tail):", train[0]["input_ids"][-12:], "labels (tail):", train[0]["labels"][-12:])
    sys.exit()

strip = lambda rows: Dataset.from_list([{k: v for k, v in x.items() if not k.startswith("_")} for x in rows])
model = AutoModelForCausalLM.from_pretrained(a.base, dtype=torch.bfloat16, attn_implementation="sdpa").cuda()
model = get_peft_model(model, LoraConfig(r=a.r, lora_alpha=a.alpha, lora_dropout=a.dropout, target_modules="all-linear",
                                         task_type="CAUSAL_LM"))
model.print_trainable_parameters()

args = TrainingArguments(
    output_dir=a.out + "/ckpt", num_train_epochs=a.epochs, learning_rate=a.lr, lr_scheduler_type="cosine",
    warmup_steps=0.05, weight_decay=0.0, per_device_train_batch_size=a.bs, per_device_eval_batch_size=64, bf16=True,
    logging_steps=10, eval_strategy="epoch", save_strategy="epoch", report_to=[], dataloader_num_workers=2,
    seed=a.seed, data_seed=a.seed)
trainer = Trainer(model=model, args=args, train_dataset=strip(train), eval_dataset=strip(val),
                  data_collator=DataCollatorForSeq2Seq(tok, padding=True, label_pad_token_id=-100))
trainer.train()
Path(a.out, "train_args.json").write_text(json.dumps(vars(a), indent=1))
Path(a.out, "log_history.json").write_text(json.dumps(trainer.state.log_history, indent=1))
print("done", a.out)
