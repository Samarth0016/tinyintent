# TinyIntent assistant UI (iOS 27 Siri-style) - design spec

Status: agreed with the user on 2026-11-25 (grilling rounds 1-3 + icon question). Product truth lives in `PRODUCT.md`.

## Decisions

| # | Decision |
|---|---|
| D1 | Follow **iOS 27 Siri** everywhere: no bezel glow. Island pill -> glass orb with multicolor waveform -> thinking pill -> dark translucent result panel; "Search or Ask" field for typing. |
| D2 | In-app only (no system assistant / overlay). Android only. |
| D3 | Expo Router: `src/app/index.tsx` (assistant) + `src/app/developer.tsx` (all old dev tooling). `tinyintent://parse|eval|bench` links and every `[tinyintent] ...` log line keep their exact current behaviour. |
| D4 | `useVoice()` interface; real implementation on `expo-speech-recognition` (SDK 57 line, `^57.1.1`), web build uses a mock. |
| D5 | One snippet card layout per intent (14). Raw JSON + timings behind a "Details" toggle and on the Developer screen. |
| D6 | No `@shopify/react-native-skia`. Orb/glow = Reanimated transforms over pre-rendered soft PNG blobs tinted with `tintColor`. |
| D7 | Dark only. |
| D8 | Name stays **TinyIntent**. Never show the word "Siri", Apple logos, icons or artwork. |
| D9 | Action behaviour unchanged (nothing irreversible is automatic; no new confirm step). |
| D10 | Single-turn. No conversation mode, no history on the main screen; Developer screen keeps a log. |
| D11 | Verify on the Mac with the Expo web preview (native bits mocked) + `tsc` + lint; device checks on the user's Windows machine. |
| D12 | Island wraps the phone's real top camera cutout (new Kotlin `displayCutouts()`); off-centre hole -> island stays at the hole, orb glides to top centre; no cutout -> centred pill. Island is visible only while the assistant is active. Status bar hidden on the assistant screen. |
| D13 | Speech: on-device only (`requiresOnDeviceRecognition: true`), never server fallback. Prefer `en-IN`, fall back `en-US`, chosen from installed on-device locales; Developer screen shows/overrides. Missing pack -> card offering the one-time download; typing works meanwhile. |
| D14 | TTS with `expo-speech`, only for voice-initiated requests, same locale. |
| D15 | Defaults: Qwen3 0.6B, 6 threads, constrained JSON on, execute on; model preloads at launch (skipped when launched by a deep link). Developer changes are in-memory only. |
| D16 | Launch = invoke: orb drops from the island and starts listening. Swipe down or keyboard button -> "Search or Ask" with suggestions. |
| D17 | Allowed new packages: `expo-router` (+ `react-native-safe-area-context`, `react-native-screens`, `expo-linking`, `expo-constants`), `react-native-reanimated` (+ `react-native-worklets`), `react-native-gesture-handler`, `expo-haptics`, `expo-speech`, `expo-speech-recognition`, `@expo/vector-icons`, web preview: `react-dom`, `react-native-web`, `@expo/metro-runtime`. Lint tooling that `npx expo lint` sets up (dev only). Anything else: ask first. |
| D18 | No test framework package. Pure logic is tested with Node's built-in runner (`node --test`, Node 24 strips TS types). |
| D19 | Accessibility: TalkBack labels on orb/cards/controls; Android "remove animations" -> static orb and crossfades; text scales with font size (cap display digits). |

## Visual tokens (`src/ui/theme.ts`)

Colors
- `bg #050507`, `island #000000`
- `panel rgba(24,24,30,0.78)`, `card rgba(255,255,255,0.05)`, `field rgba(30,30,38,0.92)`
- `hairline rgba(255,255,255,0.08)`, `rim rgba(255,255,255,0.16)`
- `text #F4F4F6`, `text2 rgba(235,235,245,0.62)`, `text3 rgba(235,235,245,0.34)`
- Palette (WWDC 2026, softened): `pink #F27BB0`, `orange #F5A066`, `purple #A68CFF`, `blue #5B74F5`
- `ok #6FD68A`, `danger #FF7A85`

Tone per intent: orange = timer, alarm, reminder, note; pink = message, call; blue = media, app, search, navigate; purple = flashlight, volume, setting; neutral (`text3`) = unknown.

Type roles (sp, system Roboto): `display 56/60 w300 tabular`, `headline 22/28 w500`, `title 17/22 w600`, `body 15/20 w400`, `label 13/18 w500`, `caption 12/16 w400 ls 0.2`, `mono 12/17 monospace`.

Radii: panel 32, card 20, field 26, tile 8, chip 18. Spacing on a 4 dp grid.

Motion (Reanimated springs): `drop {damping 18, stiffness 210}`, `expand {damping 20, stiffness 180}`, `settle {damping 22, stiffness 260}`; fades 180 ms; orb clock 12 s loop; thinking label pulse 1.6 s.

## Geometry

- Island default (no cutout): 112 x 34 dp, centred, top 10 dp.
- With cutout rect `r` (dp): lens = min(r.w, r.h); centreY = r.y + r.h - lens/2; height = max(34, lens + 12); width = max(112, r.w + 48); x = clamp(r.x + r.w/2 - width/2, 8, W - width - 8); y = max(6, centreY - height/2). Only rects with `y < 80` count; the topmost wins.
- Thinking island width: max(frame.width, 188).
- Orb 76 dp, centred horizontally, top = island bottom + 20.
- Result panel: top = island bottom + 12, side margin 10, padding 20.
- Ask field: top = island bottom + 14, side margin 12, height 52.
- Touch targets >= 48 dp.

## Copy

- Field placeholder `Search or Ask`; suggestions label `Try`; idle hint `Tap the orb to speak` / `Swipe down to type`.
- Thinking island label `Thinking`; after 4 s a caption under the query: `Running on this phone · no internet`.
- Status chip: `Offline · <model label>` with dot (ready = ok, loading = orange, missing/error = danger) and text `Loading…` while loading.
- Spoken answer per intent: see `describe()` table in the plan (Task 2).
- Voice setup cards:
  - needs-download: title `Offline voice needs a one-time download`, body `TinyIntent only listens on this phone. Download the English (India) voice to talk to it. You can type in the meantime.` (language name follows the chosen locale), buttons `Download` / `Type instead`.
  - unavailable: title `This phone can't recognise speech offline`, body `You can still type commands.`, button `Type instead`.
  - denied: title `Microphone access is off`, body `Allow the microphone in Settings to talk to TinyIntent.`, buttons `Open Settings` / `Type instead`.
- Model missing error: `Model not installed. Push models from the PC with scripts/push_models.ps1.`
