# Daylight & Focus Cue (`even-daylight-cue`) — v0.4.1

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track optical instrument HUD & Glasses Widget for **Even Realities G2**.

Worldwide, zero-setup, **8-language** daily rhythm instrument with **no API keys** and **no backend required**.

## What's New in `v0.4.1`
- **Page `4/4` Zero-Rebuild Virtual List (`TextContainer`), Highlighted-Row Long-Press Undo & Boundary Page Navigation**:
  - Replaced `p3_list` (`ListContainer`) with a JS-managed bordered `TextContainer` (`p4_actions`, `isEventCapture: 1`) updated in-place via `textContainerUpgrade` (**zero `rebuildPageContainer`** and **zero image re-uploads** on cursor moves).
  - Cursor (`> `) stays anchored across `[押]` and `[長押]` (never jumping back to Row 0).
  - **`[長押]` (`LONG_PRESS_EVENT`) explicitly cancels/undoes the highlighted row**: unchecks `[x] → [ ]` (safe no-op if already `[ ]`) on Rows `0..2`, and decrements `-1` (clamped `>= 0`) on Water (Row 3) and Coffee (Row 4).
  - **`[上下]` boundary navigation**: scrolling UP past Row 0 smoothly returns to Page `3/4` (60s Breathing), and scrolling DOWN past Row 4 smoothly advances to Page `1/4` (Condition), eliminating the old Row 5 escape item.

## Previous Polish (`v0.4.0`)
- **4 Flat Circular Root Pages (`1/4` ↔ `2/4` ↔ `3/4` ↔ `4/4`)**:
  - **`1/4` Condition**: Tap opens 12h Baro/AQI Detail; long-press refreshes forecast/AQI; double-tap invokes `shutDownPageContainer(1)`.
  - **`2/4` Focus & Auto-Break**: Tap starts/pauses; long-press **cycles presets (`25/5` → `50/10` → `90/20`)** when idle or **resets timer** cleanly when running/paused/in-break, with context-sensitive single-line footers.
  - **`3/4` 60s Breathing Reset**: Independent root page (4-4-6 chibi pacer) — calm ready state on entry, pauses automatically on swipe away, tap starts/pauses, long-press resets to `01:00`, double-tap invokes `shutDownPageContainer(1)`.
  - **`4/4` Daily Actions**: Native SDK `ListContainer` check-ins, Hydration, and Caffeine log (`-> Condition (1/4)`).
- **Zero-Lag Breathing BLE Sync (~75% Traffic Reduction) & Single-Source Counters**:
  - Removed all per-second numerals from the `160×144` breathing Canvas PNG so `updateImageRawData` uploads strictly **3 PNGs per 14s cycle** (on phase transition only).
  - Bottom-left `TextContainer` displays live phase seconds (`← あと 4秒` / `◎ あと 4秒` / `→ あと 6秒`); right panel displays overall timer + cycle once (`残り 00:56 · サイクル 1/4`) plus calm natural Japanese copy (`ひと息ついて、リズムを整える`).

## Previous Polish (`v0.3.3`)
- **Cultural Time-Unit Localization (Unicode CLDR Narrow / Wearable Standard)**:
  - **CJK (`ja`, `zh`, `ko`)**: Native time units across every HUD page, Canvas graphic, Summary Card, Eye-Rest overlay, and Companion control — **Japanese** (`4秒` / `10分` / `25/5分` / `12時間` / `13時間54分`), **Chinese** (`4秒` / `10分` / `25/5分` / `12小时` / `13小时54分`), and **Korean** (`4초` / `10분` / `25/5분` / `12시간` / `13시간54분`), while preserving distance meters (`6m先`) and scientific units (`hPa`, `UV`, `AQI`, `PM2.5`).
  - **Western 5 (`en`, `de`, `fr`, `es`, `it`)**: Crisp international units (`4s` / `6s` / `25/5m` / `12h` / `2h 12m` / `13h 54m`).
  - Dynamic Canvas font auto-fitting ensures wide CJK durations (`13時間54分`) and sparkline headers (`3時間 +2.6 | 6時間 +3.5`) never clip or collide.

## Previous Polish (`v0.3.2`)
- **Animated Chibi Breathing Reset Character (`160×144` 4-bit Grayscale Canvas 2D)**:
  - Replaced the static breathing circle with an expressive 2-head-tall side-profile chibi character across all 3 phases: **Inhale (4s)** dot eye + 3 intake wind arrows pulling leftward, **Hold (4s)** puffed cheek + closed horizontal eye + concentric stillness rings, and **Exhale (6s)** blissful curved eye + hollow `o` mouth + 3 graceful wind curls flowing rightward, plus crisp vector phase icons and a clean language-independent step bar.

## Previous Polish (`v0.3.1`)
- **Whole-App Copy & UX Clarity Polish (from real Even G2 hardware testing)**:
  - Sleek English **`INHALE` / `HOLD` / `EXHALE`** breathing phases inside the 60s 4-4-6 ring and guide line across all 8 languages.
  - Natural sleep-friendly caffeine guidance with dynamic time on Page 3 (`[ ] 13:27以降カフェインOFF` / `[ ] No caffeine after 13:27`) and clear 3-state coffee labels (`[+1]`, `(今は控えめ)`, `(控えめ時間)`).
  - Clear circadian phase labels & concrete evening sub-cues (`夜のクールダウン` + `照明を落として睡眠準備` / `明日の日の出 HH:MM`).
  - Clean Japanese/English HUD footers (katakana `ページ` instead of kanji), crisp `↑`/`↓` barometric delta arrows, and clearer focus session & daily progress labels across HUD, Widget, and Companion UI.

## Core Architecture (`v0.3.x`)
- **Page 1 — Unified Condition (`1/3 Condition`) + On-Demand 12h Baro/AQI Detail**:
  - Combines the `288×144` **Solar Horizon Arc**, `278×84` **Hero Countdown** (phase label + oversized countdown + sleep-friendly caffeine guidance), and `278×104` **Compact Baro & AQI Pill** (current hPa, 3h delta arrow, inverted high-contrast `DROP ALERT` / `WATCH` badge, US AQI + PM2.5, calm non-medical cue) on a single glanceable screen.
  - **Tap on Page 1** opens the full **On-Demand 12h Barometric Sparkline & US AQI Radial Meter** sub-view (`overlay = "baroDetail"`); tap, scroll, or double-tap returns cleanly to Page 1.
  - Weather & AQI sync quietly in the background every 12 minutes (manual refresh remains available in Companion UI, never cluttering G2 gestures).
- **Page 2 — Focus & Auto-Break (`2/3 Focus & Break`) + Standalone 60s Optical Breathing Pacer**:
  - Drift-free wall-clock cycles (**`25/5m`**, **`50/10m`**, **`90/20m`**) automatically transition from completed Focus into a calm Auto-Break countdown (with distinct dashed outer halo ring, recovery cue, today's blocks & focus minutes counter, and **Skip Break** via G2 Contextual Menu or Companion UI).
  - **Long-Press anywhere on Page 2** launches the standalone **60-Second Optical Breathing Pacer** (`src/breathe60.ts`, **4s Inhale → 4s Hold → 6s Exhale**, 4 cycles, 1 Hz optical ring). Tap pauses/resumes; long-press or double-tap returns cleanly to Page 2.
  - Preserves `isWearing` smart auto-pause/resume and opt-in (OFF by default) 1 Hz IMU **20-20-20 Eye-Rest** cue (strictly active only during Focus running, automatically stopped during Break, 60s Breathe, Pause, or Exit).
- **Page 3 — Daily Actions (`3/3 Daily Actions`) via Native SDK `ListContainer`**:
  - Left `156×144` **Vertical 3-Node Rhythm Constellation + Hydration Progress Bar** paired with a right-hand native `ListContainerProperty` (`404×204`, 6 interactive rows, every row `<= 60` UTF-8 bytes, zero emojis):
    1. `[ ] / [x]` Morning Light toggle
    2. `[ ] / [x]` Avoid late caffeine (`No caffeine after HH:MM`) toggle
    3. `[ ] / [x]` 1 Focus session toggle
    4. `[+]` Water `+1` cup (goal adjustable 4..16, default 8)
    5. `[+]` Coffee `+1` cup (automatically flags cups logged during the avoid-caffeine sleep window)
    6. `>>` Back to Page 1 Condition (or Long-Press to jump straight to Page 1)
  - **Cursor Stability**: Page 3's `layoutKey` excludes clock minutes and running timers so background ticks only call `textContainerUpgrade` on header/subtext and never rebuild the `ListContainer` mid-scroll.
- **Full 8-Language Multilingual i18n (`en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`)**:
  - Every G2 Contextual Menu item is verified `<= 32` UTF-8 bytes and every List row `<= 60` UTF-8 bytes with zero emojis across all 8 languages.
- **Official Declarative Glasses Widget (`public/widget/`)**:
  - Card (`352×288`) + Expanded (`576×288`) layouts with `sun_arc.png`, raw Open-Meteo Forecast JSON `defaultData.response` + `fixture.json`, and localized `localStorage` bindings (`min_app_version: "2.5.0"`).
- **Root Double-Tap Exit Compliance**:
  - On all 3 root pages (including Page 3 `listEvent`), `DOUBLE_CLICK_EVENT` stops IMU (if running) and calls `bridge.shutDownPageContainer(1)` (Even OS exit confirmation dialog). Inside any sub-view (`baroDetail`, `card`, `breathe60`, `eyeRest`), `DOUBLE_CLICK_EVENT` returns cleanly to root without exiting.

## Data Attribution & Informational Disclaimer

- **Attribution (CC BY 4.0)**: Weather, solar, and barometric pressure data provided by [Open-Meteo](https://open-meteo.com/); air quality data provided by Open-Meteo & [Copernicus Atmosphere Monitoring Service (CAMS)](https://atmosphere.copernicus.eu/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license.
- **Informational-Only Disclaimer**: All circadian light windows, barometric pressure alerts, hydration/caffeine logs, eye-rest reminders, and air quality cues are strictly for general informational and daily routine awareness. They are **not** medical advice, clinical guidance, or diagnosis.

## Local Development & Packaging

```bash
npm install
npm run test          # Vitest unit test suite
npm run typecheck     # tsc --noEmit
npm run build         # Vite production build -> dist/ (includes dist/widget/)
npm run pack          # Local @evenrealities/evenhub-cli@0.3.1 pack + widget validation -> even-daylight-cue.ehpk
npm run dev           # Local dev server (port 5173)
```
