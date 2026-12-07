# Push GGUF models from .cache/models to the app's external files dir on the phone.
# Usage: powershell -File scripts/push_models.ps1 [-Only qwen3]
param([string]$Only = "")
$ErrorActionPreference = "Stop"
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$pkg = "com.tinyintent.app"
$dest = "/sdcard/Android/data/$pkg/files/models"
$src = Join-Path $PSScriptRoot "..\.cache\models"
# hf download preserves v1/. Prefer the published file over flat or legacy copies.
$legacy = "tinyintent-qwen2.5-0.5b-ft-Q4_K_M.gguf"
$shipped = "tinyintent-qwen2.5-0.5b-ft-v1-Q4_K_M.gguf"
$models = @{}
foreach ($file in (Get-ChildItem -LiteralPath $src -File -Filter *.gguf)) {
  if ($file.Name -eq $legacy) {
    if (!$models.ContainsKey($shipped)) { $models[$shipped] = $file }
  } else { $models[$file.Name] = $file }
}
$published = Join-Path $src "v1\$shipped"
if (Test-Path -LiteralPath $published -PathType Leaf) { $models[$shipped] = Get-Item -LiteralPath $published }
$names = @($models.Keys | Where-Object { $_ -like "*$Only*" } | Sort-Object)
if (!$names.Count) { throw "No matching GGUF in $src or $src\v1 (filter: '$Only')." }
function RemoteSize($name) { "$(& $adb shell "stat -c %s '$dest/$name' 2>/dev/null")".Trim() }
# After a fresh install the app must create its own files folder first: if adb creates it, Android leaves it owned by
# the shell and the app can't read the model (seen on a Pixel 7a, Android 16). So open the app once if it's missing.
if ("$(& $adb shell "[ -d /sdcard/Android/data/$pkg/files ] && echo yes")".Trim() -ne "yes") {
  Write-Host "opening the app once so it creates its folder"
  & $adb shell am start -n "$pkg/.MainActivity" | Out-Null
  Start-Sleep -Seconds 4
}
& $adb shell mkdir -p $dest
if ($LASTEXITCODE -ne 0) { throw "adb could not create $dest" }
foreach ($name in $names) {
  $file = $models[$name]
  if ((RemoteSize $name) -eq "$($file.Length)") { Write-Host "skip $name (already on device)"; continue }
  if ($name -eq $shipped -and (RemoteSize $legacy) -eq "$($file.Length)") {
    Write-Host "rename $legacy -> $shipped (on device)"
    & $adb shell mv "$dest/$legacy" "$dest/$shipped"
    if ($LASTEXITCODE -ne 0) { throw "adb could not rename $legacy" }
    continue
  }
  Write-Host "push $name ($([math]::Round($file.Length / 1MB)) MB)"
  & $adb push $file.FullName "$dest/$name"
  if ($LASTEXITCODE -ne 0) { throw "adb push failed for $name" }
}
& $adb shell ls -l $dest
