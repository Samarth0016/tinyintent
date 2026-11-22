# Push GGUF models from .cache/models to the app's external files dir on the phone.
# Usage: powershell -File scripts/push_models.ps1 [-Only qwen3]
param([string]$Only = "")
$ErrorActionPreference = "Stop"
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$pkg = "com.tinyintent.app"
$dest = "/sdcard/Android/data/$pkg/files/models"
$src = Join-Path $PSScriptRoot "..\.cache\models"
& $adb shell mkdir -p $dest
Get-ChildItem $src -Filter *.gguf | Where-Object { $_.Name -like "*$Only*" } | ForEach-Object {
  $remoteSize = "$(& $adb shell "stat -c %s '$dest/$($_.Name)' 2>/dev/null")".Trim()
  if ($remoteSize -eq "$($_.Length)") { Write-Host "skip $($_.Name) (already on device)"; return }
  Write-Host "push $($_.Name) ($([math]::Round($_.Length / 1MB)) MB)"
  & $adb push $_.FullName "$dest/$($_.Name)"
}
& $adb shell ls -l $dest
