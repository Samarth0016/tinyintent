# Device check: assistant UI (branch `siri-ui`)

The Mac checkout has no Android SDK, so the Kotlin change (`displayCutouts()`), on-device speech, TTS and real performance can only be verified on the Windows machine with the Galaxy A32. Run these in order and note anything that fails.

## 1. Build

New native modules were added (expo-router, reanimated, worklets, gesture-handler, haptics, speech, speech-recognition), so regenerate `android/`:

```powershell
cd app
npm ci
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a
adb install -r app\build\outputs\apk\release\app-release.apk
```

(`JAVA_HOME` = JDK 17, `ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk`, as in `AGENTS.md`.) Models are already on the phone; if not, `powershell -File scripts\push_models.ps1`.

Keep logcat open in another window: `adb logcat -s ReactNativeJS:V | findstr /R "\[tinyintent\] \[voice\] \[ui\]"`

## 2. Look and feel (phone unlocked, app in front)

| # | Check | Expected |
|---|---|---|
| 1 | Launch the app | Black screen; a black pill grows around the teardrop notch with a faint pink/blue glow; the orb drops out of it; colours swirl and swell when you talk |
| 2 | First launch | Android asks for the microphone. Allow it |
| 3 | Voice language | `[voice] locales installed=... pick=... ready` in logcat. If it says `needs-download`, the "Offline voice needs a one-time download" card appears; tap **Download**, finish the system dialog, come back: the card switches to "Offline voice is ready" |
| 4 | Say "set a timer for 2 minutes" | Words appear live under the orb; orb sinks into the pill, pill widens and says "Thinking"; after ~4 s "Running on this phone · no internet"; panel grows out of the pill with "Timer set for 2 minutes." and a 2:00 countdown that ticks; the sentence is spoken aloud; the Clock timer really runs |
| 5 | Swipe down (or keyboard button), tap "turn on the flashlight" | Torch turns on; card shows On; **nothing is spoken** (typed request) |
| 6 | "text mom I am running late" | Card shows the bubble; SMS composer opens pre-filled; nothing is sent automatically |
| 7 | Swipe the panel up / tap outside it | Panel leaves; resting orb + "Tap the orb to speak" |
| 8 | Back button in each state | Listening / typing / answer / setup card -> back to the resting orb (panels shrink back into the pill). Resting -> leaves the app. While "Thinking": back to the resting orb, the command's action is **not** performed and nothing is spoken later (the parse still finishes and logs) |
| 9 | Say nothing after tapping the orb | Returns quietly to the resting orb; logcat has no `[tinyintent] error` |
| 10 | Status chip "Offline · Qwen3 0.6B" | Opens the Developer screen; Back returns |
| 11 | Developer screen | Model/threads/grammar/execute controls, Speech language chips (Auto / en-IN / en-US) with the active language, Quick parse, Eval, Bench, Log all work |
| 12 | Settings > Accessibility > Remove animations, relaunch | Orb is still (no swirl), panels fade instead of growing |
| 13 | Settings > Display > Font size largest | No clipped text in the panel, chip, field or Developer screen |
| 14 | TalkBack on | Orb reads "Start listening"/"Stop listening"; mic/keyboard/chip buttons are labelled; answer sentence is announced |

## 3. Research workflow still intact

```bash
/usr/bin/bash scripts/ti.sh parse "turn on the flashlight" qwen3-0.6b 6 1
/usr/bin/bash scripts/ti.sh bench qwen3-0.6b 6
/usr/bin/bash scripts/ti.sh eval qwen3-0.6b 6 constrained
powershell -File scripts\pull_results.ps1
```

Expected: same `[tinyintent] parse|action|bench|eval|eval-done` lines as on `main`; a `parse` link shows the answer card on the assistant screen, `eval`/`bench` links open the Developer screen; `pull_results.ps1` scores as before.

## 4. Does the animation slow the model? (target: < 5% tok/s loss)

Run the same command five times on `main` and five times on `siri-ui`, phone unlocked, app in front, then compare `timings.predicted_per_second` in the `[tinyintent] parse` lines:

```bash
for i in 1 2 3 4 5; do /usr/bin/bash scripts/ti.sh parse "turn on the flashlight" qwen3-0.6b 6 0; done
```

Also compare a **warm** bench (app already open on the assistant screen, so the Developer screen opens on top of it), `main` vs `siri-ui`:

```bash
/usr/bin/bash scripts/ti.sh bench qwen3-0.6b 6
```

Compare the `[tinyintent] bench` `tg` (gen tok/s). The orb's animation clock is paused whenever the assistant screen is covered or an eval/bench runs, so this should match `main`.

If `siri-ui` is more than ~5% slower on either, tell Claude: the fallback is to drop the island spinner/label pulse during thinking.

## 5. Report back

Send screenshots (`adb exec-out screencap -p > shot.png`) of: resting orb with the island around the notch, listening, thinking, one answer card, and the setup card if you saw it; plus the tok/s numbers from step 4.
