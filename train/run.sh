#!/usr/bin/env bash
# Train one LoRA run and evaluate every epoch checkpoint (HF, bf16) on val + both test sets.
#   bash run.sh <base> <run_name> <data pilot|train> [extra train.py args...]
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1 HF_HUB_DISABLE_TELEMETRY=1 TOKENIZERS_PARALLELISM=false
cd "$(dirname "$0")"
PY=${PYTHON:-python} BASE=$1 RUN=$(realpath -m "${RUNS_DIR:-../runs}/$2") DATA=$3; shift 3
mkdir -p "$RUN"
$PY train.py --base "$BASE" --data "$DATA" --out "$RUN" "$@" 2>&1 | tr '\r' '\n' | grep -vE "it/s\]$|s/it\]$" > "$RUN/train.log"
for ck in $(ls -d "$RUN"/ckpt/checkpoint-* | sort -t- -k2 -n); do
  $PY evaluate.py --base "$BASE" --adapter "$ck" --out "$RUN/eval-$(basename "$ck").json" 2>&1 | grep -vE "Warning|warn" | tail -5
done
echo "RUN-DONE $RUN"
