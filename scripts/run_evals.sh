#!/usr/bin/bash
# Run several on-device evals back to back, letting the phone cool down between runs.
#   scripts/run_evals.sh "qwen2.5-0.5b-ft:auto" "qwen3-0.6b:free" ...
# Env: MAX_TEMP (battery, deci-degrees C, default 370), THREADS (default 6). Log: results/run_evals.log
export MSYS_NO_PATHCONV=1
ADB="${ADB:-$HOME/AppData/Local/Android/Sdk/platform-tools/adb.exe}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOG="$DIR/results/run_evals.log"
MAX_TEMP="${MAX_TEMP:-370}"
THREADS="${THREADS:-6}"

temp() { "$ADB" shell dumpsys battery | sed -n 's/.*temperature: //p' | tr -d '\r'; }
thermal() { "$ADB" shell dumpsys thermalservice | sed -n 's/^Thermal Status: //p' | tr -d '\r'; }
log() { echo "$(date '+%F %T') $*" | tee -a "$LOG"; }

for spec in "$@"; do
  model="${spec%%:*}"; mode="${spec#*:}"
  for _ in $(seq 1 40); do  # up to 20 min cool-down
    t=$(temp); [ "${t:-999}" -le "$MAX_TEMP" ] && break
    log "cooling: battery ${t} > ${MAX_TEMP}"; sleep 30
  done
  log "start $model $mode t=$THREADS battery=$(temp) thermal=$(thermal)"
  start=$(date +%s)
  out=$(TI_TIMEOUT=7200 /usr/bin/bash "$DIR/scripts/ti.sh" eval "$model" "$THREADS" "$mode" | grep -E 'eval |error' | tail -2)
  log "done  $model $mode in $(( $(date +%s) - start ))s battery=$(temp) thermal=$(thermal)"
  log "$out"
done
log "all done"
