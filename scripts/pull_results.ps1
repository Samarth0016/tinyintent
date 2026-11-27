# Pull eval result JSON files from the phone into results/raw and write results/finetuned.md.
$ErrorActionPreference = "Stop"
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$raw = Join-Path $PSScriptRoot "..\results\raw"
New-Item -ItemType Directory -Force $raw | Out-Null
& $adb pull /sdcard/Android/data/com.tinyintent.app/files/results/. $raw
python (Join-Path $PSScriptRoot "..\eval\compare.py")
