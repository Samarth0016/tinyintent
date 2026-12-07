"""Greedy eval on val / test v1 / test hard, scored with the repo's rules.

    # HF weights (optionally base + LoRA checkpoint), batched on the GPU
    python evaluate.py --base Qwen/Qwen3-0.6B --adapter RUN/ckpt/checkpoint-375 --out RUN/eval-ep3.json
    # GGUF through llama-server (closest to the phone: same file, same chat template, optional JSON-schema grammar)
    python evaluate.py --gguf RUN/model-Q4_K_M.gguf [--constrained] [--prompt fewshot] --out RUN/eval-q4.json
"""
import argparse
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

from common import OUTPUT_SCHEMA, SET_ORDER, TEMPLATE_KW, eval_rows, messages, parse, summarize

p = argparse.ArgumentParser()
p.add_argument("--base", help="HF model id or path")
p.add_argument("--adapter", help="LoRA checkpoint dir (with --base)")
p.add_argument("--gguf", help="GGUF file, served by llama-server")
p.add_argument("--prompt", default="finetune", choices=["finetune", "fewshot"])
p.add_argument("--constrained", action="store_true", help="GGUF only: JSON-schema grammar like the app's constrained mode")
p.add_argument("--sets", default="val,v1,hard")
p.add_argument("--batch", type=int, default=64)
p.add_argument("--max-new", type=int, default=128, help="the app's n_predict")
p.add_argument("--port", type=int, default=8931)
p.add_argument("--out", required=True)
a = p.parse_args()
rows = eval_rows(set(a.sets.split(",")))


def run_hf():
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    tok = AutoTokenizer.from_pretrained(a.base, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(a.base, dtype=torch.bfloat16, attn_implementation="sdpa").cuda()
    if a.adapter:
        from peft import PeftModel
        model = PeftModel.from_pretrained(model, a.adapter).merge_and_unload()
    model.eval()
    prompts = [tok.apply_chat_template(messages(r["input"], a.prompt), add_generation_prompt=True, tokenize=False,
                                       **TEMPLATE_KW) for r in rows]
    end_ids = [tok.convert_tokens_to_ids("<|im_end|>"), tok.eos_token_id]
    for i in range(0, len(rows), a.batch):
        enc = tok(prompts[i:i + a.batch], return_tensors="pt", padding=True, add_special_tokens=False).to("cuda")
        with torch.no_grad():
            g = model.generate(**enc, max_new_tokens=a.max_new, do_sample=False, temperature=None, top_p=None,
                               top_k=None, eos_token_id=end_ids, pad_token_id=tok.pad_token_id)
        for r, ids in zip(rows[i:i + a.batch], g[:, enc["input_ids"].shape[1]:].tolist()):
            ids = [t for t in ids if t != tok.pad_token_id]
            r["gen_tokens"] = len(ids)
            r["text"] = tok.decode(ids, skip_special_tokens=True).strip()


def post(path, body):
    req = urllib.request.Request(f"http://127.0.0.1:{a.port}{path}", json.dumps(body).encode(),
                                 {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as f:
        return json.loads(f.read())


def run_gguf():
    server = os.environ.get("LLAMA_SERVER", "llama-server")
    log = open(a.out + ".server.log", "w")
    # one slot, like the app (n_parallel 1); greedy decoding; the GGUF's own Jinja chat template
    proc = subprocess.Popen([server, "-m", a.gguf, "--port", str(a.port), "-ngl", "99", "-c", "4096", "-np", "1",
                             "--jinja", "--temp", "0", "--seed", "0"], stdout=log, stderr=subprocess.STDOUT)
    try:
        for _ in range(240):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{a.port}/health", timeout=2) as f:
                    if f.status == 200:
                        break
            except OSError:
                pass
            if proc.poll() is not None:
                raise SystemExit(f"llama-server exited, see {log.name}")
            time.sleep(0.5)
        fmt = {"response_format": {"type": "json_schema", "json_schema": {"strict": True, "schema": OUTPUT_SCHEMA}}} \
            if a.constrained else {}
        for r in rows:
            res = post("/v1/chat/completions", {"messages": messages(r["input"], a.prompt), "temperature": 0,
                                                "max_tokens": a.max_new, "chat_template_kwargs": TEMPLATE_KW, **fmt})
            msg = res["choices"][0]["message"]
            r["text"] = ((msg.get("reasoning_content") or "") + (msg.get("content") or "")).strip()
            r["gen_tokens"] = res["usage"]["completion_tokens"]
    finally:
        proc.terminate()
        proc.wait()


t0 = time.time()
run_gguf() if a.gguf else run_hf()
for r in rows:
    r["json_ok"], r["parsed"], r["errors"] = parse(r["text"])
summary = summarize(rows)
meta = {k: v for k, v in vars(a).items() if k not in ("out", "port")} | {"seconds": round(time.time() - t0, 1)}
Path(a.out).write_text(json.dumps({"meta": meta, "summary": summary, "rows": rows}, indent=1, ensure_ascii=False))
name = a.gguf or (a.adapter or a.base)
print(f"{name}  prompt={a.prompt}{' constrained' if a.constrained else ''}  ({meta['seconds']}s)")
for s in SET_ORDER + ["test"]:
    if s in summary:
        x = summary[s]
        print(f"  {s:5} n={x['n']:4}  json {x['json']:5.1f}  valid {x['valid']:5.1f}  intent {x['intent']:5.1f}  "
              f"exact {x['exact']:5.1f}  slotF1 {x['slot_f1']:5.1f}  gen_tok {x['gen_tokens']:.1f}")
