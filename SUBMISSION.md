# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.2.0`)

Ready-to-paste metadata, compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.2.0`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Circadian light, pressure & focus cues on G2` (`44` chars)
- **Version:** `0.2.0`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official declarative Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `ja`, `zh`, `ko`, `de`, `fr`, `es`, `it`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.2.0`, <= 500 chars)
Optical Instrument HUD overhaul with 4-bit grayscale Canvas graphics (Solar Horizon Arc, 12h Barometric Sparkline, US AQI Radial Meter, Focus Progress Ring, Rhythm Constellation) over a serialized BLE image queue; full 8-language i18n (en/ja/zh/ko/de/fr/es/it); isWearing smart auto-pause; left-temple Hold-to-Breathe; opt-in 1Hz IMU 20-20-20 eye-rest cues; upgraded Official Glasses Widget with static sun-arc graphic & localized bindings.

### Short Description
Worldwide 8-language optical HUD & Glasses Widget for circadian light, 12h barometric sparkline, US AQI radial meter, and drift-free focus — zero API keys.

### Full Description
**Daylight & Focus Cue** turns your Even Realities G2 into a quiet, high-craft optical daily rhythm instrument that works worldwide in 8 languages right out of the box with zero setup and no API keys.

**Optical Instrument HUD (4-Bit 16-Level Grayscale Graphics + 5-Step Luminance Hierarchy):**
1. **Circadian Cue (`1/3 CIRCADIAN`)** — Features a live **Solar Horizon Arc** showing sunrise-to-sunset progression, glowing sun position orb, highlighted Deep Work Peak segment, Caffeine Cutoff tick, and cloud cover veils alongside an oversized countdown and cloudy-day outdoor light duration adjustment (~10m clear, ~15–20m partly cloudy, ~25–30m overcast).
2. **Pressure & Air Guard (`2/3 PRESSURE & AIR`)** — Combines a **12-hour Barometric Sparkline** (current hPa, Δ3h, Δ6h, `DROP ALERT` / `WATCH` / `STABLE` / `RISING`) with a **Semi-Circular US AQI Radial Meter** (EPA tier + PM2.5 µg/m³) and clear informational-only cues.
3. **Focus Session & Daily Check-In (`3/3 FOCUS & RHYTHM`)** — Pairs a **Circular Focus Progress Ring** (`25m / 50m / 90m` drift-free wall-clock timer) with a **3-Node Rhythm Constellation** (`Morning Daylight`, `Caffeine Cutoff`, `Focus Block` auto-marked on finish) and consecutive-day streak persistence.
4. **Smart G2 Hardware Integration** — Supports `isWearing` automatic focus pause/resume when glasses are removed/worn, **Left Temple Hold-to-Breathe** expanding ring guide, and an **opt-in (OFF by default)** 1Hz IMU **20-20-20 Eye-Rest** posture break cue.
5. **Official Declarative Glasses Widget (`Card 352×288` + `Expanded 576×288`)** — Displays a crisp sun-horizon graphic (`sun_arc.png`) and live Open-Meteo sky/pressure/solar readings localized to the user's chosen language and location via `localStorage` bindings.

**Controls (R1 Ring / Temple — Dev Portal Exit Compliant):**
- **Scroll Up / Down:** Cycle root pages `1/3 -> 2/3 -> 3/3`
- **Single Tap:** Start/Pause focus timer (Page 3), dismiss overlay / return from Card, or Refresh weather (Pages 1–2)
- **Right Temple / R1 Long Press:** Open Compact Summary Card (Pages 1–2) or switch `25m / 50m / 90m` preset (Page 3)
- **Left Temple Long Press / Release:** Tactile **Hold-to-Breathe** optical ring guide while held; release to return
- **Double Tap:** Calls `shutDownPageContainer(1)` (Even OS exit confirmation dialog) on all 3 root pages; returns cleanly to Expanded root from Summary Card, Breathe, or Eye-Rest overlays
- **Contextual Menu:** Localized (`<= 32` UTF-8 bytes in all 8 languages) access to Summary Card, Focus controls, Breathe Guide, all 3 check-ins, and Refresh

**Data Attribution (CC BY 4.0):**
Weather, solar, and barometric pressure data provided by Open-Meteo (`https://open-meteo.com/`); air quality data provided by Open-Meteo & Copernicus Atmosphere Monitoring Service (CAMS, `https://atmosphere.copernicus.eu/`) under the CC BY 4.0 license.

**Informational-Only Disclaimer:**
Circadian light windows, barometric pressure alerts, eye-rest reminders, and air quality indicators are strictly for general informational and daily routine awareness. They do not constitute medical advice, diagnosis, or clinical treatment.

---

## 2. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast (with `past_days=1` for 12h barometric history & Δ3h/Δ6h) and Air Quality APIs (US AQI, PM2.5). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation; never blocks launch and falls back immediately to timezone-matched worldwide city presets. |

---

## 3. Reviewer Verification Steps

1. **Zero-Setup & 8-Language Localization:** Open the app (auto-detects browser language; switch between `JA`, `EN`, `ZH`, `KO`, `DE`, `FR`, `ES`, `IT` in the companion Language dropdown). Confirm all HUD headers, optical canvases, menus, CC BY 4.0 attribution, and informational disclaimer update cleanly with zero emojis or truncation.
2. **Optical Instrument Pages & Serialized Images:** Scroll through `1/3 CIRCADIAN` (Solar Horizon Arc + hero countdown), `2/3 PRESSURE & AIR` (12h Barometric Sparkline + US AQI Radial Meter), and `3/3 FOCUS & RHYTHM` (Focus Progress Ring + 3-Node Rhythm Constellation).
3. **Smart Hardware & Overlays:**
   - Test Left-temple Hold (or Companion `L-Hold Breathe`) to open Hold-to-Breathe and release to return.
   - Test Right-temple Hold on Page 1–2 to open Compact Summary Card, double-tap to return to root without exiting, then double-tap on any root page to verify Even OS exit confirmation (`shutDownPageContainer(1)`).
   - Tap `Preview 20-20-20 Cue` in Companion UI to inspect the Eye-Rest overlay; confirm opt-in IMU toggle defaults to OFF and only activates 1Hz IMU while Focus is running.
4. **Persistence & Offline Fallback:** Start Focus, reload the WebView to confirm drift-free wall-clock remaining time and streak persistence; disconnect network to verify `[CACHED]` fallback.
5. **Official Glasses Widget (`Even App >= 2.5.0`):** Pin the widget and verify Card (`352×288`) and Expanded (`576×288`) render `sun_arc.png` and live Open-Meteo readings adapted to the user's selected city & language.

---

## 4. TOMO's Local Commands (Manual Execution Only)

```bash
# 1. Verify tests (41 tests), typecheck, production build, and 0.3.1 .ehpk pack
npm run test
npx tsc --noEmit
npm run build
npm run pack

# 2. Live LAN preview on physical Even G2 via QR code
npm run dev
npx --yes @evenrealities/evenhub-cli@0.3.1 qr --port 5173

# 3. Upload v0.2.0 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.2.0: 4-bit optical Canvas HUD, 8-language i18n, isWearing auto-pause, Left Hold-to-Breathe, opt-in 1Hz IMU 20-20-20 eye-rest, upgraded Glasses Widget"
```
