#!/usr/bin/env bash
# Merge a LoRA checkpoint and convert it to GGUF (bf16 reference + Q4_K_M, the quant the app's baseline uses).
#   bash export.sh <base> <adapter_dir> <run_dir> <name>
set -euo pipefail
BASE=$1 ADAPTER=$2 RUN=$3 NAME=$4
PY=${PYTHON:-python}
LLAMA_CPP=${LLAMA_CPP:-$HOME/llama.cpp}  # a llama.cpp checkout (for convert_hf_to_gguf.py)
HERE=$(cd "$(dirname "$0")" && pwd)
$PY "$HERE/merge.py" --base "$BASE" --adapter "$ADAPTER" --out "$RUN/merged"
$PY "$LLAMA_CPP/convert_hf_to_gguf.py" "$RUN/merged" --outtype bf16 --outfile "$RUN/$NAME-bf16.gguf"
"${LLAMA_QUANTIZE:-llama-quantize}" "$RUN/$NAME-bf16.gguf" "$RUN/$NAME-Q4_K_M.gguf" Q4_K_M
ls -l "$RUN"/*.gguf
