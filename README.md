# Daylight & Focus Cue (`even-daylight-cue`) — v0.7.2

Even Hub **"Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`) — **Routines** track everyday weather, body-comfort & daily rhythm HUD + Official Dashboard Widget for **Even Realities G2**.

Worldwide, zero-setup, **8-language** (`en`, `ja`, `zh`, `ko`, `de`, `fr`, `es`, `it`) everyday companion with **no API keys** and a **zero-backend main app**.

## What's New in `v0.7.2`
- **100% `network.whitelist` Manifest Parity & Cancel-Safe 4/4 Root Double-Tap Exit**:
  - Updated `app.json` `permissions[network].whitelist` to official `https://` origin entries covering 100% of external hosts referenced in the built bundle (Open-Meteo Forecast & Air Quality APIs, Official Glasses Widget edge proxy, and Open-Meteo & CAMS CC BY 4.0 attribution links), with an automated build-bundle regression test enforcing zero undeclared hosts.
  - Hardened root-screen double-tap exit (`shutDownPageContainer(1)`) across all 4 circular root pages (`1/4`–`4/4`) so cancelling the Even G2 exit confirmation dialog keeps the HUD 100% live and responsive immediately.

## Previous Highlights (`v0.7.1`)
- **Restored Borderless Dual-Canvas Refined Optical Hairline on G2 Page 1/4**:
  - Restored the hardware-verified `v0.5.1` borderless 6-container Dual-Canvas optical instrument geometry (`288×144` full-width Solar Arc + `278×84` Weather Hero + `278×104` Pressure/Air/Cue optical band + borderless 2-line `p1_sub`, ZERO rounded outer text wall) loaded with `v0.7.0`'s zero-jargon everyday weather, feels-like, umbrella, humidity comfort, barometric pressure, safe-side air quality, and non-duplicate everyday cues across all 8 languages.
  - Added crisp monochrome weather icons, giant bold temperature + feels-like hero typography, high-contrast inverted filled badge pills (`[傘必携]` / `[低下注意]` / `[マスク着用]`), and `>=14px bold` canvas typography floor across all 8 languages.

## Previous Highlights (`v0.7.0`)
- **Everyday Weather & Body-Comfort + Routine Integration (Zero Jargon, All 8 Languages)**:
  - Upgraded both the 4-page G2 main app and the live Official Dashboard Widget (`352×288` Card & `576×288` Expanded) with practical everyday indicators from free zero-key Open-Meteo APIs: temperature, feels-like, weather condition, precipitation probability / umbrella cue, humidity comfort tier (`<40%` Dry / `40–65%` Comfort / `>65%` Humid), barometric pressure wellness with explicit pressure-change labels, Japan-safe air quality verdict (taking the stricter of PM2.5 `35 µg/m³` caution anchor and US AQI so elevated particulate levels are never understated), UV, wind, and sunrise/sunset.
  - Eliminated technical jargon (`AQI`, `PM2.5`, `ug/m3`, bare `3/6h`) across all 8 languages on both the G2 HUD and Dashboard Widget while preserving cultural time units and full European diacritics.
- **Dense, Glanceable 4-Page G2 Layout (Eliminated Dead Whitespace)**:
  - **Page 1/4 Overview & 12h Detail**: Crisp weather + daylight + pressure canvas alongside full-height weather/comfort/baro/air/action-tip text; tap to open the **12-hour temperature, precipitation & pressure chart** with 3-hour forecast rows.
  - **Page 2/4 Focus Timer**: Added live projected finish clock, today's session target & streak, and environment-linked wellness cues (pressure drop, dry air, elevated haze).
  - **Page 3/4 60s Breathing**: Removed empty blank lines, added phase-matched breathing coaching tips and persisted daily breathing completion count while preserving the 3-PNGs-per-14s-cycle BLE dedup and single-source countdown.
  - **Page 4/4 Daily Log**: Added **humidity-linked hydration goals** (`+1` cup automatically when live humidity `< 40%`), reflected in both the virtual list and left progress canvas alongside daily breathing count.

## Previous Highlights (`v0.6.1`)
- **Automatic Device-Language & Locale Widget Localization (All 8 Languages)**:
  - Removed hardcoded English/Tokyo defaults from `public/widget/manifest.json` (`defaultData.config: { lang: "auto", city: "auto" }`) and tightened Widget polling interval from `300s` to `120s` for faster sync after main-app language or city updates.
  - Upgraded the stateless Cloudflare Worker proxy (`worker/src/index.ts`, `worker/src/widgetPayload.ts`) with a strict 5-step language resolution priority (`?lang=` explicit query → EvenHub headers → RFC 4647 `Accept-Language` q-value parser → Cloudflare `request.cf.country` fallback → `"en"`), `request.cf` auto-location when unconfigured, split `caches.default` vs client `Cache-Control: private` + `Vary` anti-poisoning headers, and non-PII Cloudflare Workers observability logs.
  - Upgraded main-app language detection (`src/i18n.ts` `navigator.languages` → `navigator.language` → `Intl.DateTimeFormat` locale) and added `languageMode: "auto" | "manual"` (`src/storage.ts`, `src/main.ts`) so unconfirmed iOS WKWebView `"en"` writes `"auto"` to native Widget storage instead of overriding automatic localization, while any detected non-English locale or explicit user choice syncs immediately on boot, foreground resume, and setting changes.

## Previous Highlights (`v0.6.0`)
- **Real-Device 100%-Compliant Official Dashboard Widget (`public/widget/` + `worker/`)**:
  - Upgraded the Even G2 Card (`352×288`) and Expanded (`576×288`) Dashboard Widget to a live, zero-setup dynamic layout backed by a dedicated stateless Cloudflare Edge caching proxy (`https://daylight-cue-widget-proxy.ximanuki-qota.workers.dev/api/widget`).
  - Generates crisp **8-bit pure monochrome dynamic PNG graphics** (`R === G === B`, transparent background) on the fly:
    - `solarArc` (`100×64 px`): dashed horizon, solar trajectory arc, Deep Work Peak band, caffeine cutoff tick, and live daytime sun / nighttime crescent moon orb.
    - `baroSpark` (`100×44 px`): 12-hour barometric pressure sparkline, reference baseline, live current dot, and sharp drop / rising trend indicator.
    - `ruleV` (`20×100 px`): crisp vertical dotted pane divider for Expanded view.
  - Pixel-aligned multi-column `textObject` grids with zero space-padding alignment, 1:1 direct `from` data bindings, empty initial layout strings, zero required setup fields (renders live immediately upon adding), and full 8-language support with culturally appropriate time units (CJK `時間/小时/시간/分`, Western `h/m`).
  - Syncs optional language and city/location preferences cleanly to Even App native widget storage (`bridge.setLocalStorage`) while keeping the main 4-page G2 app and mobile companion 100% direct-GET to Open-Meteo with zero backend dependency.

## Previous Highlights (`v0.5.1` – `v0.5.0`)
- **`minimal-editorial` Craft Polish, `pixelarticons` 24×24 SVG Unification & Bundled `Paper Mono`**:
  - Unified 100% of companion UI icons onto a crisp 24×24 integer 2px pixel-grid SVG set (`src/pixelIcons.ts`), bundled SIL OFL 1.1 variable `Paper Mono` (`public/fonts/PaperMono[wght].woff2`), and refined mobile header telemetry across `375px`–`430px` screens.
- **Adaptive Light × Dark Companion UI (TE Warm Gallery Light × Linear Obsidian Dark)**:
  - Zero-FOUC theme switching (`Auto` / `Light` / `Dark`), strict G2 emerald isolation inside `#030905`, underline 4-page tabs, `>= 44px` touch targets, `16px` selects, and horizontal snap `#cityQuickRail`.
- **Even G2 `576×288` Refined Optical Hairline**:
  - Clean 1px structural hairlines, asymmetric L-frame accents, high-contrast inverted alert badges, and a balanced `4/3/2` optical luminance hierarchy.

## Previous Highlights (`v0.4.0` – `v0.4.2`)
- **4 Flat Circular Root Pages (`1/4` ↔ `2/4` ↔ `3/4` ↔ `4/4`)**:
  - **`1/4` Daylight, Pressure & Air**: Solar Horizon Arc, Hero Countdown, Compact Baro/AQI Pill, tap for 12h trend & AQI gauge, long-press to refresh.
  - **`2/4` Focus & Auto-Break**: Drift-free `25/5`, `50/10`, `90/20` cycles with automatic break transition, wear-detection auto-pause/resume, and optional 20-20-20 eye-rest reminder.
  - **`3/4` 60s Breathing Reset**: `160×144` side-profile chibi character with pure phase-keyed BLE sync (strictly 3 PNG uploads per 14s cycle).
  - **`4/4` Daily Log**: Zero-rebuild bordered `TextContainer` virtual list (`p4_actions`) with preserved `>` cursor, highlighted-row long-press undo (`[x] → [ ]` / `-1`), and smooth top/bottom boundary page navigation.
- **Root Double-Tap Exit Compliance**: Double-tap on any of the 4 root pages stops IMU (if running) and calls `bridge.shutDownPageContainer(1)`; double-tap inside sub-views returns to root without exiting.

## Data Attribution & Informational Disclaimer

- **Attribution (CC BY 4.0)**: Weather, solar, and barometric pressure data provided by [Open-Meteo](https://open-meteo.com/); air quality data provided by Open-Meteo & [Copernicus Atmosphere Monitoring Service (CAMS)](https://atmosphere.copernicus.eu/) under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license.
- **Informational-Only Disclaimer**: All circadian light windows, barometric pressure alerts, hydration/caffeine logs, eye-rest reminders, and air quality cues are strictly for general informational and daily routine awareness. They are **not** medical advice, clinical guidance, or diagnosis.

## Local Development & Packaging

```bash
npm install
npm run test          # Vitest unit & widget contract test suite
npm run typecheck     # tsc --noEmit
npm run build         # Vite production build -> dist/ (includes dist/widget/)
npm run pack          # Local @evenrealities/evenhub-cli@0.3.1 pack + WASM widget validation -> even-daylight-cue.ehpk
npm run dev           # Local dev server (port 5173)
```
