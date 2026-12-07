# Daylight & Focus Cue (`even-daylight-cue`)

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track utility for **Even Realities G2**.

Worldwide, zero-setup daily rhythm HUD with **no API keys** and **no backend required**.

## Features

### Page 1 — Circadian Cue
- **Zero-setup worldwide location**: Immediately boots with a timezone-matched global city preset (`Tokyo`, `Seoul`, `Singapore`, `Sydney`, `London`, `Berlin`, `New York`, `San Francisco`) persisted in `localStorage`, and opportunistically upgrades via Even App Location (`bridge.getAppLocation`) or Browser Geolocation (`navigator.geolocation`) without blocking.
- **Pure circadian phase engine** backed by Open-Meteo daily sunrise/sunset, cloud cover, and UV index:
  - `MORNING LIGHT WINDOW` (sunrise to sunrise +2h) with **cloudy-day outdoor duration adjustment** (`~10m` clear `<30%`, `~15–20m` partly cloudy `30–74%`, `~25–30m` overcast `>=75%`).
  - `DEEP WORK PEAK` following morning light with live countdown.
  - `CAFFEINE CUTOFF` countdown (anchored to sunset `-3h` by default, customizable to sunset `-2h/-4h` or bedtime `-9h` in companion UI) and explicit post-cutoff cue.
  - `SUNSET` countdown and post-sunset wind-down / low-light cue until next sunrise.

### Page 2 — Pressure & Air Guard
- **Barometric deltas**: Computes current surface pressure (hPa), **Δ3h**, and **Δ6h** from Open-Meteo hourly `surface_pressure` (`past_days=1`) with thresholds:
  - `DROP ALERT`: `Δ3h <= -3.0 hPa` or `Δ6h <= -5.0 hPa`
  - `WATCH`: `Δ3h <= -1.5 hPa` or `Δ6h <= -3.0 hPa`
  - `RISING`: `Δ3h >= +1.5 hPa` or `Δ6h >= +3.0 hPa`
  - `STABLE`: otherwise
- **Air quality**: Displays **US AQI** with US EPA tier (`GOOD`, `MODERATE`, `SENSITIVE`, `UNHEALTHY`, `VERY POOR`, `HAZARDOUS`) and **PM2.5** (`µg/m³`).

### Page 3 — Focus Session & Daily Check-In
- **1-tap ultradian focus timer** (`25m` / `50m` / `90m`) with **wall-clock timestamp persistence** (`startedAt`, `durationMs`, `remainingAtPauseMs`, `status` in `localStorage`) so countdown accuracy survives Android Chromium WebView background suspension and reloads with zero drift.
- **3-item daily rhythm check-in** (`Morning Daylight`, `Caffeine Cutoff Respected`, `Focus Block Completed` — auto-marked on focus timer completion, plus 1-tap toggles) keyed by local calendar date with consecutive-day **streak** persistence.

### Live HUD, R1 Ring / Temple Navigation & Widget Card View
- **R1 Ring / Temple Controls**:
  - Scroll Up / Down: Cycle pages `1/3 -> 2/3 -> 3/3`
  - Single Tap: Start/Pause focus timer (Page 3), Expand from Card View, or Refresh weather (Pages 1–2)
  - Long Press: Cycle `25m / 50m / 90m` preset (Page 3), toggle Morning Daylight check-in (Page 1), or Start/Pause focus timer (Card View)
  - Double Tap: Toggle **Widget Card View** <-> **Expanded 3-Page View**
  - Contextual Menu (`MenuContainerProperty`): Direct access to view toggle, focus controls, all 3 check-in toggles, and refresh
- **Differential G2 bridge updates**: Uses `textContainerUpgrade` only for containers whose text actually changed, avoiding redundant BLE redraws.
- **SDK & Glasses Widget status (`@evenrealities/even_hub_sdk@0.0.16`, `evenhub@0.2.0`)**:
  - Verified against `@evenrealities/even_hub_sdk@0.0.16` and `@evenrealities/evenhub-cli@0.2.0`: neither the SDK nor the CLI `app.json` Zod schema exposes a standalone OS dashboard Glasses Widget API or manifest field yet (`CreateStartUpPageContainer.widgetId` is internal/bridge-injected).
  - Implemented the closest supported equivalent: a **Compact Card View ("Widget Card") + Expanded 3-Page View** toggleable via double-tap, contextual menu, or companion button, backed by pure formatters in `src/hudFormatter.ts`.

## Data Attribution & Informational Disclaimer

- **Attribution (CC BY 4.0)**: Weather, solar, and barometric pressure data provided by [Open-Meteo](https://open-meteo.com/); air quality data provided by Open-Meteo & [Copernicus Atmosphere Monitoring Service (CAMS)](https://atmosphere.copernicus.eu/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license.
- **Informational-Only Disclaimer**: All circadian light windows, barometric pressure alerts, and air quality cues are strictly for general informational and daily routine awareness. They are **not** medical advice, clinical guidance, or diagnosis.

## Local Development & Packaging

```bash
npm install
npm run test          # Vitest unit test suite
npm run typecheck     # tsc --noEmit
npm run build         # Vite production build -> dist/
npm run dev           # Local dev server (port 5173)

# Package .ehpk locally (requires evenhub CLI 0.2.0+)
evenhub pack app.json dist -o even-daylight-cue.ehpk
```

## Simulator & Even G2 Verification Checklist

1. **Browser Preview**: Run `npm run dev` and open `http://localhost:5173`. Confirm live Open-Meteo sync with zero CORS/console errors and switch between city presets.
2. **Even Hub Simulator / G2 Hardware**: Serve via `evenhub qr` or sideload `even-daylight-cue.ehpk`:
   - Verify `1/3 CIRCADIAN`, `2/3 PRESSURE & AIR`, and `3/3 FOCUS & RHYTHM` render cleanly with zero glyph boxes or truncation.
   - Scroll up/down on R1 ring / temple to cycle all 3 pages.
   - Double-tap to toggle **Widget Card View** and single-tap to expand back.
   - On Page 3, single-tap to start the focus timer, long-press to cycle `25m / 50m / 90m`, background/reload the WebView, and confirm drift-free remaining time.
   - Open the G2 contextual menu and toggle daily rhythm check-in items; verify streak updates and persists across reload.
   - Toggle airplane mode / disconnect network and verify cached data displays `[CACHED]` gracefully without crashing.
