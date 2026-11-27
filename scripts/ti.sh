#!/usr/bin/bash
# Drive the TinyIntent app from the PC via deep links and print its [tinyintent] log lines.
#   scripts/ti.sh parse "turn on the flashlight" [model] [threads] [exec 0|1] [mode auto|free|constrained]
#   scripts/ti.sh eval [models=all|id,id] [threads] [mode, e.g. auto or free,constrained]
#   scripts/ti.sh bench [model] [threads=2,4,6,8]
export MSYS_NO_PATHCONV=1
ADB="${ADB:-$HOME/AppData/Local/Android/Sdk/platform-tools/adb.exe}"
[ -x "$ADB" ] || { echo "adb not found at $ADB"; exit 1; }
enc() { node -e "process.stdout.write(encodeURIComponent(process.argv[1]))" "$1"; }
case "$1" in
  parse) url="tinyintent://parse?text=$(enc "$2")&model=${3:-qwen2.5-0.5b-ft}&threads=${4:-6}&exec=${5:-0}&mode=${6:-auto}"; done_re='\[tinyintent\] (action|parse|error)'; [ "${5:-0}" = 1 ] && done_re='\[tinyintent\] (action|error)';;
  eval) url="tinyintent://eval?models=${2:-all}&threads=${3:-6}${4:+&mode=$4}"; done_re='\[tinyintent\] (eval-done|error)';;
  bench) url="tinyintent://bench?model=${2:-qwen2.5-0.5b-ft}&threads=${3:-2,4,6,8}"; done_re='\[tinyintent\] (bench-done|error)';;
  *) echo "usage: $0 parse|eval|bench ..."; exit 1;;
esac
"$ADB" logcat -c
"$ADB" shell am start -a android.intent.action.VIEW -d "'$url'" com.tinyintent.app >/dev/null 2>&1
for _ in $(seq 1 ${TI_TIMEOUT:-1800}); do
  sleep 1
  out=$("$ADB" logcat -d -s ReactNativeJS:V | grep -o '\[tinyintent\].*')
  [ -n "$out" ] && echo "$out" | grep -qE "$done_re" && break
done
echo "$out"
