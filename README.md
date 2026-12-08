# Daylight & Focus Cue (`even-daylight-cue`) — v0.2.0

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track optical instrument HUD & Glasses Widget for **Even Realities G2**.

Worldwide, zero-setup, **8-language** daily rhythm instrument with **no API keys** and **no backend required**.

## What's New in `v0.2.0`
- **4-Bit 16-Level Grayscale Optical Instrument HUD (`src/g2Canvas.ts` + `src/imageQueue.ts`)**:
  - **Page 1 (`1/3 CIRCADIAN`)**: Left `288×144` Solar Horizon Arc (sunrise-to-sunset curve, glowing sun position marker, highlighted Deep Work Peak arc, Caffeine Cutoff tick, cloud cover veils) + oversized Canvas countdown + framed localized details.
  - **Page 2 (`2/3 PRESSURE & AIR`)**: Left `288×144` 12-hour barometric sparkline curve (extracted from the single Open-Meteo Forecast GET with `past_days=1`, shaded drop area, glowing `NOW` dot, bold hPa + Δ3h/Δ6h) + Right `240×144` semi-circular 6-segment US AQI radial meter with unobstructed center numeral + PM2.5 + localized cue & disclaimer.
  - **Page 3 (`3/3 FOCUS & RHYTHM`)**: Left `160×144` circular Focus Progress Ring (2% quantized updates to conserve BLE/battery while 1s countdown ticks update text lightly) + Right `288×64` 3-node Rhythm Constellation + drift-free wall-clock focus timer & check-ins.
  - **Serialized, Epoch-Cancellable BLE Image Queue**: Strictly awaits one `updateImageRawData` transfer at a time, cancels stale queued tiles on page scroll, and deduplicates unchanged tiles.
  - **5-Step Hardware Luminance Hierarchy**: `textColor` `4` (focal), `3` (headers/cues), `2` (secondary metadata), `1` (dim footers & disclaimers), with explicit unique `zOrderIndex` validated by `validateEvenHubPageContainer`.
- **Smart G2 Hardware & Opt-In 1Hz IMU**:
  - **`isWearing` Smart Auto-Pause**: Subscribes to `onDeviceStatusChanged` to auto-pause active Focus when glasses are removed (`autoPauseOnRemove`, default `true`) and auto-resume when worn again without disturbing manual pauses.
  - **Left Temple vs Right Temple / R1 (`EventSourceType`)**: Left-temple Hold (`TOUCH_EVENT_FROM_GLASSES_L`) opens a tactile **Hold-to-Breathe** expanding ring guide and returns on release; Right-temple / R1 Hold toggles Compact Summary Card (Pages 1–2) or cycles `25m / 50m / 90m` focus presets (Page 3).
  - **Opt-In IMU 20-20-20 Eye-Rest Cue (`src/postureCue.ts`)**: Default **OFF** (`imuPostureCueEnabled: false`). Streams `ImuReportPace.P1000` (1Hz) strictly while opt-in is enabled AND Focus is running; always calls `imuControl(false)` on pause/stop/toggle-off/exit. Includes a Companion UI **Preview 20-20-20 Cue** button.
  - **`onLaunchSource`**: Registered early on boot to surface `glassesMenu` vs `appMenu`.
- **Full 8-Language Multilingual i18n (`src/i18n.ts`)**:
  - Supports all 8 official Even Hub languages: `en`, `ja`, `zh`, `ko`, `de`, `fr`, `es`, `it` with `navigator.language` auto-detection and `localStorage` (`edc_language`) persistence.
  - Every G2 Contextual Menu item in all 8 languages is verified `<= 32` UTF-8 bytes with zero emojis.
- **Upgraded Official Declarative Glasses Widget (`public/widget/`)**:
  - Card (`352×288`) + Expanded (`576×288`) layouts with `imageObject` (`sun_arc.png`), raw Open-Meteo Forecast JSON `defaultData.response` + `fixture.json`, and localized `localStorage` config bindings (`edc_widget_title`, `edc_widget_lbl_cloud`, `edc_widget_lbl_baro`, `edc_widget_lbl_rise`, `edc_widget_lbl_set`, `edc_widget_foot`, `edc_widget_lat`, `edc_widget_lon`, `edc_widget_city`).
- **Root Double-Tap Exit Compliance**:
  - On all 3 root pages, `DOUBLE_CLICK_EVENT` stops IMU (if running) and calls `bridge.shutDownPageContainer(1)` (Even OS exit confirmation dialog).
  - Inside any sub-view (Summary Card, Hold-to-Breathe, 20-20-20 Eye-Rest), `DOUBLE_CLICK_EVENT` returns cleanly to root without exiting.

## Data Attribution & Informational Disclaimer

- **Attribution (CC BY 4.0)**: Weather, solar, and barometric pressure data provided by [Open-Meteo](https://open-meteo.com/); air quality data provided by Open-Meteo & [Copernicus Atmosphere Monitoring Service (CAMS)](https://atmosphere.copernicus.eu/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license.
- **Informational-Only Disclaimer**: All circadian light windows, barometric pressure alerts, eye-rest reminders, and air quality cues are strictly for general informational and daily routine awareness. They are **not** medical advice, clinical guidance, or diagnosis.

## Local Development & Packaging

```bash
npm install
npm run test          # Vitest unit test suite (6 files, 41 tests)
npm run typecheck     # tsc --noEmit
npm run build         # Vite production build -> dist/ (includes dist/widget/)
npm run pack          # Local @evenrealities/evenhub-cli@0.3.1 pack + widget validation -> even-daylight-cue.ehpk
npm run dev           # Local dev server (port 5173)
```
