# Push GGUF models from .cache/models to the app's external files dir on the phone.
# Usage: powershell -File scripts/push_models.ps1 [-Only qwen3]
param([string]$Only = "")
$ErrorActionPreference = "Stop"
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$pkg = "com.tinyintent.app"
$dest = "/sdcard/Android/data/$pkg/files/models"
$src = Join-Path $PSScriptRoot "..\.cache\models"
# The TinyIntent product app loads the shipped model by a versioned name, so it goes to the phone under that name.
# A copy already there under the old name is renamed in place instead of pushed again. The dev app in app/ still
# expects the old name.
$deviceName = @{ "tinyintent-qwen2.5-0.5b-ft-Q4_K_M.gguf" = "tinyintent-qwen2.5-0.5b-ft-v1-Q4_K_M.gguf" }
function RemoteSize($name) { "$(& $adb shell "stat -c %s '$dest/$name' 2>/dev/null")".Trim() }
# After a fresh install the app must create its own files folder first: if adb creates it, Android leaves it owned by
# the shell and the app can't read the model (seen on a Pixel 7a, Android 16). So open the app once if it's missing.
if ("$(& $adb shell "[ -d /sdcard/Android/data/$pkg/files ] && echo yes")".Trim() -ne "yes") {
  Write-Host "opening the app once so it creates its folder"
  & $adb shell am start -n "$pkg/.MainActivity" | Out-Null
  Start-Sleep -Seconds 4
}
& $adb shell mkdir -p $dest
Get-ChildItem $src -Filter *.gguf | Where-Object { $_.Name -like "*$Only*" } | ForEach-Object {
  $name = $_.Name
  if ($deviceName.ContainsKey($name)) { $name = $deviceName[$name] }
  if ((RemoteSize $name) -eq "$($_.Length)") { Write-Host "skip $name (already on device)"; return }
  if ($name -ne $_.Name -and (RemoteSize $_.Name) -eq "$($_.Length)") {
    Write-Host "rename $($_.Name) -> $name (on device)"
    & $adb shell mv "'$dest/$($_.Name)'" "'$dest/$name'"
    return
  }
  Write-Host "push $name ($([math]::Round($_.Length / 1MB)) MB)"
  & $adb push $_.FullName "$dest/$name"
}
& $adb shell ls -l $dest
