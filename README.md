# Daylight & Focus Cue (`even-daylight-cue`) — v0.5.1

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track daily rhythm HUD & Glasses Widget for **Even Realities G2**.

Worldwide, zero-setup, **8-language** (`en`, `ja`, `zh`, `ko`, `de`, `fr`, `es`, `it`) daily rhythm companion with **no API keys** and **no backend required**.

## What's New in `v0.5.1`
- **`minimal-editorial` Craft Polish, `pixelarticons` 24×24 SVG Unification & Bundled `Paper Mono`**:
  - Unified 100% of companion UI icons onto a crisp 24×24 integer 2px pixel-grid SVG set (`src/pixelIcons.ts`, `fill="currentColor"`, `shape-rendering="crispEdges"`, zero strokes), combining official `halfmage/pixelarticons` (MIT) paths with matched companion icons across theme toggle, 4-page tabs, action bar, test controls, barometric trend, glasses features, hydration/caffeine headers, checkmarks, GPS, and external source links.
  - Bundled the SIL Open Font License 1.1 variable monospace typeface `Paper Mono` (`public/fonts/PaperMono[wght].woff2` + `public/fonts/OFL.txt`) with preserved CSS license notices, plus `src: local(...)`-only bindings for `Suisse Int'l Local` and `AXIS Std Local` (`font-feature-settings: "palt" 1, "kern" 1`), bringing sharp tabular monospace clarity to clocks, countdowns, and numeric metrics with zero external CDN requests.
  - Removed thick left-border cliches in favor of `1px` hairline frames (`--line` / `--ok` border + `--ok-tint`) and tightened the header telemetry row across all 8 languages so city and sync freshness remain clean and readable without mid-word truncation on `375px`–`430px` mobile screens.

## Previous Highlights (`v0.5.0`)
- **Adaptive Light × Dark Companion UI (TE Warm Gallery Light × Linear Obsidian Dark)**:
  - Zero-FOUC theme resolution (`?theme=light|dark|auto`, persisted `daylight_cue_theme_pref`, OS `prefers-color-scheme` sync) and an empty-tap-free smart-cycling theme button.
  - Strict isolation of Even G2 phosphor green inside the matte-black optical lens window (`#030905`), eliminating neon green leakage into mobile clocks and chrome.
  - De-boxed hairline information architecture with underline 4-page tabs directly above the G2 preview and single-active `role="tabpanel"` switching, cutting mobile height by ~60% so primary controls sit in the first viewport.
  - All interactive controls meet `>= 44px` touch target height, all `<select>` elements use `16px` font size to prevent iOS auto-zoom, plus `tabular-nums`, `viewport-fit=cover`, `env(safe-area-inset-*)`, `:focus-visible`, `prefers-reduced-motion`, monochrome inline SVG icons, custom `44×26px` pill switches, and a horizontal snap `#cityQuickRail`.
- **Even G2 `576×288` Refined Optical Hairline & Widget Polish**:
  - Removed redundant 4-sided rounded tile boxes across circular/character graphics (`focusRing`, `breatheRing`, `miniDial`, `aqiGauge`, `eyeRest`), replaced horizontal meter frames (`solarArc`, `baroSparkline`, `verticalConstellationWater`) with crisp `1px` top hairlines, and upgraded `heroCountdown` / alert `compactBaroAqiPill` to asymmetric L-frame accent bars while preserving high-contrast inverted alert badges and the `p4_actions` border contract.
  - Dimmed right-side text frame borders (`5 → 3`) for improved waveguide text contrast and lifted Official Glasses Widget footer luminance (`1 → 2`) to complete a `4/3/2` optical hierarchy.

## Previous Highlights (`v0.4.0` – `v0.4.2`)
- **4 Flat Circular Root Pages (`1/4` ↔ `2/4` ↔ `3/4` ↔ `4/4`)**:
  - **`1/4` Daylight, Pressure & Air**: Solar Horizon Arc, Hero Countdown, Compact Baro/AQI Pill, tap for 12h trend & AQI gauge, long-press to refresh.
  - **`2/4` Focus & Auto-Break**: Drift-free `25/5`, `50/10`, `90/20` cycles with automatic break transition, wear-detection auto-pause/resume, and optional 20-20-20 eye-rest reminder.
  - **`3/4` 60s Breathing Reset**: `160×144` side-profile chibi character with pure phase-keyed BLE sync (strictly 3 PNG uploads per 14s cycle).
  - **`4/4` Daily Log**: Zero-rebuild bordered `TextContainer` virtual list (`p4_actions`) with preserved `>` cursor, highlighted-row long-press undo (`[x] → [ ]` / `-1`), and smooth top/bottom boundary page navigation.
- **Root Double-Tap Exit Compliance**: Double-tap on any of the 4 root pages stops IMU (if running) and calls `bridge.shutDownPageContainer(1)`; double-tap inside sub-views returns to root without exiting.
- **Official Declarative Glasses Widget (`public/widget/`)**: Card (`352×288`) + Expanded (`576×288`) layouts with `sun_arc.png` and localized Open-Meteo bindings (`min_app_version: "2.5.0"`).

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
