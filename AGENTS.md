# TinyIntent - agent notes

Expo/React Native specifics live in `app/AGENTS.md`.

## Commands (Windows, from repo root)
- Regenerate prompt/schema/test set after editing `schema/intents.json` or `data/test.jsonl`: `python schema/build.py`
- Typecheck: `cd app && npx tsc --noEmit` (run from PowerShell; `npx` is not on Git Bash PATH)
- Release build (arm64 only), from `app/android` in PowerShell with `JAVA_HOME` = JDK 17 and `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`:
  `.\gradlew.bat app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a` then `adb install -r app\build\outputs\apk\release\app-release.apk`
  (`npx expo prebuild --platform android` first if `app/android` is missing.)
- Push models: `powershell -File scripts\push_models.ps1`
- Drive the app: `/usr/bin/bash scripts/ti.sh parse|eval|bench ...` (must be Git Bash's `/usr/bin/bash`; plain `bash` is WSL)
- Score: `powershell -File scripts\pull_results.ps1` -> `results/baseline.md`

## Gotchas
- adb from Git Bash needs `MSYS_NO_PATHCONV=1` for `/sdcard/...` paths.
- Phone must be unlocked with the app in the foreground; otherwise it runs on little cores only (~3x slower).
- Best llama.cpp thread count on the A32 (Helio G80): 6.
- Gradle's first build downloads ~170 MB react-android AAR; `~/.gradle/gradle.properties` sets HTTP timeouts/retries for the flaky network.
- Heredocs through the agent shell collapse `\` to `\`; use the file write tool for code containing backslashes.
