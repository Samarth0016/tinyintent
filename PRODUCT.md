# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Primary: a **demo audience**. The team hands a Samsung Galaxy A32 4G (2021 budget phone) to people (judges, investors, portfolio or video viewers) to show that a small LLM running fully offline on a cheap phone can feel like a premium voice assistant. The first ten seconds and the feel of one command end-to-end matter most.

Secondary: the research team, who use the same app to evaluate and benchmark models (Developer screen, deep links driven from a PC).

## Product Purpose

TinyIntent turns a spoken or typed natural-language command into structured JSON with an on-device LLM, then performs the real Android action (timer, alarm, reminder, message, call, media, open app, flashlight, volume, settings, search, navigation, note). v0 runs base models with no fine-tuning and establishes the baseline a fine-tuned model must beat.

Success for this surface: a person speaks a command and, without the network, the phone understands it and acts, in an interaction that reads as a modern system assistant rather than a developer tool.

## Positioning

Everything runs on the phone: llama.cpp (via llama.rn) on the CPU of a Helio G80, on-device speech recognition, no server round trip. Few assistants can honestly claim offline intent parsing on a 2021 budget device.

## Operating Context

- Device: Galaxy A32 4G, Android 13, 1080x2400 AMOLED, waterdrop camera notch, CPU-only inference (6 threads best). Generation ~8 tok/s; a command takes several seconds, so the "thinking" state is long and must stay pleasant.
- Demos happen hand-to-hand in person or on screen recordings.
- The research workflow drives the app from a PC with `tinyintent://parse|eval|bench` deep links and reads `[tinyintent] ...` logcat lines (`scripts/ti.sh`, `scripts/pull_results.ps1`). These must keep working unchanged.

## Capabilities and Constraints

- 14 intents (see README); `unknown` carries a reason (chit-chat, unsupported, missing info).
- Nothing irreversible is automatic: SMS/WhatsApp/calls open a pre-filled composer or dialer; reminders open the Calendar insert screen.
- Single-turn: the model has no conversation memory, so there is no follow-up/chat mode.
- Voice: `expo-speech-recognition` with on-device recognition only (never server fallback), en-IN preferred, en-US fallback; answers spoken via `expo-speech` only for voice-initiated requests.
- Dependencies are deliberately lean; `@shopify/react-native-skia` is ruled out. Animation work must not noticeably slow inference (target: under ~5% tok/s loss).
- Android only. Builds and device tests happen on a Windows machine.

## Brand Commitments

- Name: **TinyIntent**. The interaction model, layout and motion follow Apple's iOS 27 Siri closely, but the product never uses the word "Siri", Apple's logos, icons, or artwork.
- Dark-only interface.

## Evidence on Hand

- Baseline results: `results/baseline.md` (accuracy, latency per model and mode).
- Device facts: `docs/device.md`.
- No testimonials, users, or press exist; do not invent any.

## Product Principles

1. Offline is the story: never imply or quietly use the network for understanding speech or commands.
2. The phone acts, the user stays in control: show what will happen; never perform irreversible actions silently.
3. Waiting is part of the experience: multi-second inference is honest and should feel alive, not broken.
4. Research tooling stays intact: the demo surface never breaks the eval/bench workflow.

## Accessibility & Inclusion

- TalkBack labels on the orb, cards and controls.
- Respect Android's "remove animations" setting with a calm, static presentation.
- Text scales with the system font size.
- Commands may be Hinglish or Indian English; copy and recognition must not assume US English only.
