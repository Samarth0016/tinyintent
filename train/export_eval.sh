#!/usr/bin/env bash
# Export the chosen checkpoint to GGUF and evaluate bf16 + Q4_K_M (free and constrained) through llama-server.
#   bash export_eval.sh <base> <run_name> <checkpoint> <gguf_name>
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1 HF_HUB_DISABLE_TELEMETRY=1
cd "$(dirname "$0")"
PY=${PYTHON:-python} BASE=$1 RUN=$(realpath -m "${RUNS_DIR:-../runs}/$2") CK=$3 NAME=$4
bash export.sh "$BASE" "$RUN/ckpt/$CK" "$RUN" "$NAME" > "$RUN/export.log" 2>&1
tail -3 "$RUN/export.log"
for q in bf16 Q4_K_M; do
  $PY evaluate.py --gguf "$RUN/$NAME-$q.gguf" --out "$RUN/eval-gguf-$q-free.json" | grep -v gen_tok
done
$PY evaluate.py --gguf "$RUN/$NAME-Q4_K_M.gguf" --constrained --out "$RUN/eval-gguf-Q4_K_M-constrained.json" | grep -v gen_tok
echo "EXPORT-DONE $RUN"
