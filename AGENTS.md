# TinyIntent - agent notes

Expo/React Native specifics live in `app/AGENTS.md`.

## Commands (Windows, from repo root)
- Regenerate prompt/schema/test set after editing `schema/intents.json` or `data/test.jsonl`: `python schema/build.py`
- Typecheck: `cd app && npx tsc --noEmit` (run from PowerShell; `npx` is not on Git Bash PATH)
- Unit tests (pure modules, Node 24 built-in runner): `cd app && npm test`
- Lint: `cd app && npx expo lint`
- Web preview (UI only; model, speech and Android actions are faked by `*.web.ts(x)` files): `cd app && npx expo start --web`.
  Web-only URL switches: `?demo=idle|listen|type|ask&q=...`, `?slow=1` (long thinking), `?voice=needs-download|unavailable|denied`, `?cutout=a32` (simulate the notch).
- Release build (arm64 only), from `app/android` in PowerShell with `JAVA_HOME` = JDK 17 and `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`:
  `.\gradlew.bat app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a` then `adb install -r app\build\outputs\apk\release\app-release.apk`
  (`npx expo prebuild --platform android` first if `app/android` is missing.)
- Push models: `powershell -File scripts\push_models.ps1`
- Drive the app: `/usr/bin/bash scripts/ti.sh parse|eval|bench ...` (must be Git Bash's `/usr/bin/bash`; plain `bash` is WSL)
- Score: `powershell -File scripts\pull_results.ps1` -> `results/baseline.md` (or `python eval/score.py` on already-pulled files)
- Fine-tuning data: `python data/gen/check_slots.py` (must print all ok) then `python data/gen/generate.py` (seed 7, deterministic)
  -> `data/{train,val,pilot}.jsonl`, `data/finetune/*.jsonl`, `data/stats.md`. Labelling policy: `data/README.md`.

## Data rules
- English only. Held-out tests: `data/test.jsonl` (v1) + `data/test_hard.jsonl`; never train on them. The generator
  drops anything that equals or nearly equals a test input.
- Fine-tune targets are compact JSON (`separators=(",", ":")`) with entities in schema order; system prompt = `finetune_system`
  in `schema/intents.json`. After editing the schema or tests, run `python schema/build.py` again.
- `transformers` fails to import on this PC (sklearn/numpy binary mismatch); use the `tokenizers` package for token counts.

## App structure
- Screens are Expo Router routes in `app/src/app/` (`index.tsx` assistant, `developer.tsx` research tools). `+native-intent.tsx` keeps `tinyintent://parse|eval|bench` links from being treated as routes; `src/engine/EngineProvider.tsx` runs them.
- `[tinyintent] ...` log lines are parsed by `scripts/ti.sh` and `scripts/pull_results.ps1`: never change their text. Other logs use `[voice]` / `[ui]`.
- Speech must stay on-device (`requiresOnDeviceRecognition: true`); never add a network fallback.
- UI spec: `docs/superpowers/specs/2026-11-25-siri-ui-design.md`. Never show the word "Siri" or Apple artwork.

## Gotchas
- adb from Git Bash needs `MSYS_NO_PATHCONV=1` for `/sdcard/...` paths.
- Phone must be unlocked with the app in the foreground; otherwise it runs on little cores only (~3x slower).
- Best llama.cpp thread count on the A32 (Helio G80): 6.
- Gradle's first build downloads ~170 MB react-android AAR; `~/.gradle/gradle.properties` sets HTTP timeouts/retries for the flaky network.
- Heredocs through the agent shell collapse `\` to `\`; use the file write tool for code containing backslashes.
