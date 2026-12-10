# Daylight & Focus Cue (`even-daylight-cue`) — v0.4.2

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track daily rhythm HUD & Glasses Widget for **Even Realities G2**.

Worldwide, zero-setup, **8-language** (`en`, `ja`, `zh`, `ko`, `de`, `fr`, `es`, `it`) daily rhythm companion with **no API keys** and **no backend required**.

## What's New in `v0.4.2`
- **All-Screen Copy & Logic Fixes Across 8 Languages**:
  - Fixed the inverted break-completion banner (`hudBreakDoneBanner`) to announce `"休憩完了 · 次の集中へ"` / `"Break done - Focus ready"` across all 8 languages.
  - Replaced `"くもり"` with `"雲量"` on Page 1 & Official Widget so clear-sky `0%` reads naturally (`雲量 0%`).
  - Added explicit streak & log labels on Page 2 (`連続 0日`, `記録 0/3`, `集中タイム`, `今日の集中: 0回 (0分)`), eliminating duplicate `25` labels.
  - Restored breathing action words (`吸う・止める・吐く` / `Inhale・Hold・Exhale`) on Page 3/4 text containers while strictly preserving the `v0.4.0` 3-PNG/14s BLE deduplication.
  - Updated Page 4/4 (`今日の記録`) copy and preserved the `[+1]` tap affordance on Coffee even after caffeine cutoff across all 8 languages.
  - Added multi-day solar-day rollover normalization in `selectSolarDay()` so stale offline caches or clock offsets never produce `>24h` sunrise countdowns.
- **Zero English Leaks & Complete 8-Language Localization**:
  - Localized all Canvas labels (`solarArc` syncing/cutoff label, `miniDial` `低下!/集中/状態`), G2 `[保存済]` cached tag, preset city names (`東京`, `ソウル`, `ロンドン`, etc.), and Companion status badges/toasts.
  - Eliminated all `...EN` fallback gaps across `zh`, `ko`, `de`, `fr`, `es`, and `it` with native accented Companion copy and G2-safe bounded HUD labels (`<= 32B` OS menu, `<= 60B` list rows, single-line footers).
  - Unified G2 Japanese footer wording (`[上下]`, `[タップ]`, `[長押し]`, `[2回]`, `一時停止`, `戻す`) and Korean `[길게]`.
- **Companion UI — Clear Slate Dark & Clean Layout**:
  - Upgraded to the high-contrast **Clear Slate Dark** palette (`#0B0F14` / `#131A22` / `#2C3B4E`), WCAG AA+ G2 preview (`--g2-l1: #34A862`), distinct solid emerald Primary CTA (`#22C55E`) vs subtle active-selection tint, and sky-blue hydration bar (`#38BDF8`).
  - Prevented badge/delta mid-word wrapping (`white-space: nowrap; flex-shrink: 0`), removed developer jargon (`isWearing`, `1Hz IMU`, `launch:`, raw coordinates), and folded simulator controls into a collapsible panel.
- **Official Glasses Widget & Store Copy**:
  - Cleaned up `public/widget/manifest.json` / `layout.json` to remove hardcoded English text and duplicate `CC BY 4.0` attribution.
  - Refreshed `app.json` and `SUBMISSION.md` with user-friendly English & Japanese store listings and release notes.

## Previous Highlights (`v0.4.0` – `v0.4.1`)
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
