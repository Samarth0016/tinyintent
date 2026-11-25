---
name: TinyIntent
description: An offline voice assistant that lives at the camera cutout of a black screen, born from the island, answering in a glass panel.
colors:
  field: "#050507"
  island: "#000000"
  panel: "rgba(24,24,30,0.78)"
  card: "rgba(255,255,255,0.05)"
  input-field: "rgba(30,30,38,0.92)"
  hairline: "rgba(255,255,255,0.08)"
  rim: "rgba(255,255,255,0.16)"
  text: "#F4F4F6"
  text-2: "rgba(235,235,245,0.62)"
  text-3: "rgba(235,235,245,0.34)"
  pink: "#F27BB0"
  orange: "#F5A066"
  purple: "#A68CFF"
  blue: "#5B74F5"
  blue-glow: "#7C93FF"
  ok: "#6FD68A"
  danger: "#FF7A85"
  orb-sphere: "#0B0B10"
typography:
  display:
    fontFamily: "System (Roboto)"
    fontSize: "56px"
    fontWeight: 300
    lineHeight: "60px"
    fontFeature: "tabular-nums"
  headline:
    fontFamily: "System (Roboto)"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: "28px"
  title:
    fontFamily: "System (Roboto)"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: "22px"
  body:
    fontFamily: "System (Roboto)"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "20px"
  label:
    fontFamily: "System (Roboto)"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "18px"
  caption:
    fontFamily: "System (Roboto)"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.2px"
  mono:
    fontFamily: "monospace"
    fontSize: "12px"
    lineHeight: "17px"
rounded:
  panel: "32px"
  field: "26px"
  card: "20px"
  chip: "18px"
  tile: "8px"
  round: "24px"
spacing:
  panel-pad: "20px"
  card-pad: "16px"
  orb-gap: "20px"
  touch: "48px"
components:
  island:
    backgroundColor: "{colors.island}"
    rounded: "999px"
    height: "34px"
    width: "112px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel-pad}"
  panel-card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  ask-field:
    backgroundColor: "{colors.input-field}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    height: "52px"
  dock-button:
    backgroundColor: "rgba(255,255,255,0.06)"
    rounded: "{rounded.round}"
    size: "48px"
  status-chip:
    backgroundColor: "rgba(255,255,255,0.06)"
    textColor: "{colors.text-2}"
    typography: "{typography.caption}"
    rounded: "{rounded.chip}"
    height: "36px"
  tone-tile:
    textColor: "#FFFFFF"
    rounded: "{rounded.tile}"
  button-primary:
    backgroundColor: "{colors.purple}"
    rounded: "{rounded.round}"
    height: "48px"
    padding: "0 20px"
---

# Design System: TinyIntent

## Overview

**Creative North Star: "Born from the Cutout"**

The assistant lives at the top of a black screen and is born from the camera cutout. One sequence repeats for every command: island, orb, thinking pill, answer panel. The screen has no chat transcript and no bottom sheet; there is one moment at a time, and it always grows out of (and returns to) the island.

The form is user-pinned: it follows the iOS 27 Siri look on Android. The user's pinned brief replaced Impeccable's concept roll, so no concept seed was run and this direction was not chosen from alternatives. The product never shows the word "Siri" or Apple artwork (PRODUCT.md brand commitment); the lookalike is of interaction, layout and motion only.

The world is dark glass on near-black. Light comes from four hues (pink, orange, purple, blue) used as colored light, never as flat fills, except on tone tiles and the one purple button. Waiting is part of the experience, so the thinking state is designed to stay pleasant for several seconds.

**Key Characteristics:**
- Near-black field with a faint, static four-hue haze; nothing on the field animates.
- Black island pill with a thin pink/blue glow, centered on the real cutout when one exists.
- Dark glass orb: four large soft tinted blobs, screen-blended, under a pre-rendered glass shell raster.
- Dark translucent panel (radius 32) holding a lighter inner card (radius 20) with an app-icon-like tone tile.
- System Roboto only; hierarchy by size and weight, with one 300-weight tabular display for clocks and numbers.
- Dark only. No light theme exists or is planned.

## Colors

A black field lit by four hues. Strategy: committed dark neutrals plus a four-hue accent set that appears together in the orb, haze and spinner, and singly as intent tone.

### Primary (the four lights)
- **Bloom Pink** (#F27BB0): orb blob, island left glow, haze (top-left), message tone.
- **Ember Orange** (#F5A066): orb blob, timer/lamp tone, loading-state dot.
- **Violet Haze** (#A68CFF): orb blob and halo, text-field selection, the one primary button fill (voice setup), slider fills.
- **Signal Blue** (#5B74F5): island right glow, haze, link/route tone, spinner dot. It vanishes when screen-blended over the dark sphere, so the orb uses **Blue Glow** (#7C93FF) instead.

### Neutral
- **Void Field** (#050507): the screen background everywhere.
- **Island Black** (#000000): the island pill, true black to merge with the cutout.
- **Glass Panel** (rgba 24,24,30 at 0.78): answer panel and setup card body.
- **Card Veil** (rgba 255,255,255 at 0.05): inner cards, chips on the Developer screen.
- **Field Slate** (rgba 30,30,38 at 0.92): the Search or Ask field.
- **Hairline** (rgba 255,255,255 at 0.08) and **Rim** (rgba 255,255,255 at 0.16): 1px borders, rim for ghost buttons.
- **Text** (#F4F4F6), **Text 2** (rgba 235,235,245 at 0.62), **Text 3** (rgba 235,235,245 at 0.34).
- **Orb Sphere** (#0B0B10): the dark glass ball under the blobs.
- **OK Green** (#6FD68A) and **Danger Coral** (#FF7A85): status glyphs and dots only.

### Named Rules
**The Light-Not-Paint Rule.** The four hues are light. In the orb they are screen-blended; in the haze they are low-opacity (0.06 to 0.14); on the island they are glow. They do not fill large surfaces.

**The Text-2 Floor Rule.** Real text on the field is Text 2 or brighter. Text 3 fails contrast and is allowed only for non-text marks (idle status dot, the neutral tone fill).

**The Dark-Only Rule.** There is no light theme and no `prefers-color-scheme` branch.

## Typography

**Font:** the system face (Roboto on Android), with `monospace` for the Details JSON. No custom font is loaded.

**Character:** plain and quiet so the orb and panel carry the personality. Weight does the work: light for big numerals, medium for the answer, regular for body.

### Hierarchy
- **Display** (300, 56/60, tabular-nums): clock and countdown numerals inside the panel card.
- **Headline** (500, 22/28): the spoken answer line and the live transcript under the orb.
- **Title** (600, 17/22): card titles.
- **Body** (400, 15/20): field input, suggestion rows, unknown-reason text.
- **Label** (500, 13/18): "Thinking" in the island, Details toggle.
- **Caption** (400, 12/16, +0.2): the quoted request, status line, status chip, "Running on this phone · no internet". Colored Text 2.
- **Mono** (12/17, monospace): parsed JSON in Details.

### Named Rules
**The System Face Rule.** Type is the platform face. Do not add a display font to make the assistant feel more premium.

**The Scale With The User Rule.** Text honors the system font scale; the island label and status chip cap it (`maxFontSizeMultiplier` 1 and 1.3) because their containers are fixed height.

## Layout

A single full-screen column, anchored to the top. All geometry is in dp from `island.ts`.

- **Island:** found from the real display cutout nearest the top (within 80dp). Centered on the lens, height max(34, lens + 12), width max(112, cutout width + 48), clamped 8dp from each edge, top at least 6dp. With no cutout it is a 112x34 pill at top 10, unanchored. While thinking it widens to 188.
- **First viewport:** island at the cutout; the 76dp orb sits 20dp below the island; the live transcript sits 24dp below the orb, centered with 24dp side margins. The bottom dock holds the 48dp mic, the status chip (36dp) and the 48dp keyboard button, 16dp from the edges, space-between.
- **Answer panel:** absolutely positioned under the island, 10dp side inset, 20dp padding, inner cards 16dp padding with 16dp top margin.
- **Ask field:** 12dp side inset, 52dp high, suggestions below as 52dp rows with 28dp tone tiles.
- **Density:** sparse. One orb, one line of words, one panel. Touch targets are 48dp; the Details toggle and status chip extend with hit slop.

## Elevation & Depth

Depth is layered translucency and light, not drop shadows. The panel is a 0.78-alpha dark layer with a 1px hairline over the haze, so the glow shows through. The only box-shadow in the build is the island's two-sided glow. The orb gets depth from a pre-rendered glass raster (rim light, specular, caustic), not from CSS.

### Shadow Vocabulary
- **Island glow** (`box-shadow: -6px 0 16px 0 rgba(242,123,176,0.45), 6px 0 16px 0 rgba(91,116,245,0.45)`): pink left, blue right, only on the island.
- **Orb halo**: the blob raster at 2.2x orb size tinted violet, opacity 0.2 to 0.55 following the voice level.

### Named Rules
**The Raster Highlight Rule.** Orb highlights come from `assets/orb/glass.png` (made by `scripts/make_glass.py`) and its blobs from `blob.png` (`scripts/make_blobs.py`). No CSS-bevel, inner-shadow or gradient highlights on the orb.

**The No-Skia Rule.** No `@shopify/react-native-skia`. Effects use images, `mixBlendMode: 'screen'`, and Reanimated transforms.

## Shapes

Pill and soft-rect geometry, nested. Island is a full pill (radius = height / 2). Panel 32, Ask field 26, inner card 20, status chip 18, Details block 14, suggestion row 14, round dock buttons and primary buttons 24 (circles at 48dp). Tone tile radius is max(8, size * 0.26), the app-icon silhouette. Borders are 1px hairline; the orb and avatars are true circles.

## Components

### Island
Black pill hugging the cutout. Hidden at rest (fades to 0, scale 0.9 to 1). Active: glow. Thinking: widens to 188 on a childless layer, with a three-dot spinner (pink, purple, blue, 1.2 s) and a pulsing "Thinking" label (1.6 s). After about 4 s of thinking, a caption below reads "Running on this phone · no internet".

### Orb
76dp on the assistant screen, 22dp inside the Ask field. Modes: listening (12 s loop, blobs swell with voice level), rest (36 s drift), hidden. Two rigid blob pairs (pink/orange at 1x, purple/blue at 2x) a quarter turn apart. Springs out of and back into the island.

### Answer Panel (PanelShell)
Radius 32, Glass Panel fill, hairline border, 20 padding, transform origin top. Content order: quoted request (caption), spoken line (headline, live region), snippet card, footer with status glyph plus caption and a Details toggle. Details reveals mono JSON, receipt and timing on a black 0.35 inset, radius 14.

### Snippet card and tone tile
Inner card (radius 20, Card Veil). Tone tile is a colored rounded square with a white glyph, like an app icon; tone maps intent to pink, orange, purple or blue, with neutral as Text 3. Snippets include clock/countdown, contact avatar (56), lamp (64), level track (8, purple fill).

### Ask field
52dp slate field with a small orb leading, "Search or Ask" placeholder, a 40dp mic button, and a four-color cycling cursor (600 ms). "Try" suggestions follow with staggered fade-in.

### Dock and status chip
48dp circular mic and keyboard buttons, translucent white 0.06 with hairline. Status chip reads "Offline · <model label>" with a 6dp state dot (green ready, orange loading, coral failure) and doubles as the quiet door to the Developer screen.

### Voice setup card
Reuses PanelShell. 48dp icon tile in tinted violet, one 48dp violet-filled primary button and a ghost secondary.

### Developer screen
A utilitarian research surface on the same tokens: chips (radius 18, active = Text fill), buttons (radius 24, ghost uses Rim), cards (radius 16). It is not part of the demo composition and does not set rules for the assistant.

### Motion
- **Orb in/out:** spring 450 ms, damping ratio 0.8 (`springs.drop`), a hint of liquid overshoot.
- **Island width and returns to rest:** spring 400 ms, damping 1 (`springs.settle`).
- **Panel enter:** spring 400 ms, damping 0.9, scale 0.6 to 1 and 16dp rise, origin top.
- **Panel exit:** reverse of the grow, 220 ms ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`); on swipe-up (past 60dp or 600 dp/s), a velocity-seeded 300 ms spring flings it 360dp up.
- **Fades:** 180 ms; press 120 ms. Never ease-in on UI.
- **Orb clock stops** when the orb is hidden, when the screen is covered, during eval/bench, and under reduced motion. Reduced motion replaces springs with 180 ms fades and no scale.
- **Interaction:** speak, or swipe down to type; words appear live under the orb; the orb sinks into the island; the panel grows from it; tap outside or Back returns it, swipe-up flings it.

### Copy and voice
Authored, calm, first-person, short. Unknown intents speak "Sorry, I can't help with that yet." and carry a reason line. Failures speak authored sentences via `describeFailure` / `describeError`, never raw exceptions or stack text. Speech recognition stays on-device. Answers are spoken only for voice-initiated requests.

## Do's and Don'ts

### Do:
- **Do** keep the sequence island, orb, thinking pill, answer panel, and make every new surface grow from the island.
- **Do** use Text 2 (rgba 235,235,245 at 0.62) or brighter for any real text on #050507.
- **Do** keep touch targets at 48dp minimum (hit slop for visually smaller controls).
- **Do** give TalkBack labels to the orb, cards and controls, and honor the remove-animations setting with a static presentation.
- **Do** use `blueGlow` (#7C93FF) for blue inside the orb and `blue` (#5B74F5) elsewhere.
- **Do** keep the `[tinyintent]` log lines and the deep-link driver unchanged; they are a research contract.
- **Do** write failure states as authored sentences.

### Don't:
- **Don't** show the word "Siri" or any Apple logo, icon or artwork.
- **Don't** add a light theme.
- **Don't** add a chat transcript or a bottom sheet; the product is single-turn with no follow-up mode.
- **Don't** add `@shopify/react-native-skia`.
- **Don't** fake orb highlights with CSS bevels, inner shadows or gradients; edit the glass raster.
- **Don't** use Text 3 for real text.
- **Don't** animate the haze field, or run the orb clock while it is hidden, covered, in eval/bench, or under reduced motion.
- **Don't** call the network for understanding speech or commands, and never fall back to server recognition.
- **Don't** surface raw exceptions to the user.

## Build notes (not canonized)

- **Text 3 drift:** the Developer screen's input placeholder uses Text 3, which breaks the Text-2 Floor Rule. It is a defect the build carries, not a rule.
- **Verification:** all values come from code. The screenshots in `.impeccable/review/` are a web preview at 411x914dp, not device captures. Device verification on the Galaxy A32 is pending: Roboto rendering, the real notch geometry, `mixBlendMode` and `boxShadow` on Android, and tok/s impact. See `docs/device-check-siri-ui.md`.
- **Code over spec:** radii, springs and durations are recorded as built in `theme.ts`; where `docs/superpowers/specs/2026-11-25-siri-ui-design.md` differs, the code wins. The status chip is 36dp high (extended by hit slop), not 48dp, and the mic button inside the Ask field is 40dp.
