# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue

Ready-to-paste metadata, compliance text, reviewer verification steps, and local CLI commands for submitting **Daylight & Focus Cue** to the **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`).

---

## 1. Store Listing Fields (Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Circadian light, pressure & focus cues on G2` (`44` chars)
- **Version:** `0.1.0`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.2.10`
- **Supported Languages:** `en`, `ja`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Short Description
Worldwide zero-setup circadian light, barometric pressure, air quality, and ultradian focus timer HUD for Even G2 — no API key or account required.

### Full Description
**Daylight & Focus Cue** turns your Even Realities G2 into a quiet, glanceable daily rhythm companion that works worldwide right out of the box with zero setup and no API keys.

**Three focused HUD screens + a Compact Widget Card view:**
1. **Circadian Cue (`1/3 CIRCADIAN`)** — Tracks your active daily light phase (`MORNING LIGHT WINDOW`, `DEEP WORK PEAK`, `CAFFEINE CUTOFF`, and `SUNSET` / post-sunset wind-down) using live solar times and cloud cover from Open-Meteo. Automatically adjusts recommended morning outdoor light duration on cloudy days (~10m clear, ~15–20m partly cloudy, ~25–30m overcast) and lets you anchor caffeine cutoff to sunset or target bedtime.
2. **Pressure & Air Guard (`2/3 PRESSURE & AIR`)** — Computes current surface barometric pressure (hPa) along with 3-hour (Δ3h) and 6-hour (Δ6h) deltas (`DROP ALERT`, `WATCH`, `STABLE`, `RISING`), paired with live US AQI (EPA tier) and PM2.5 (µg/m³).
3. **Focus Session & Daily Check-In (`3/3 FOCUS & RHYTHM`)** — 1-tap `25m / 50m / 90m` ultradian focus timer backed by wall-clock timestamp persistence (`startedAt` / `durationMs`) so countdown accuracy survives WebView suspension and reload with zero drift. Includes a 3-item daily rhythm check-in (`Morning Daylight`, `Caffeine Cutoff Respected`, `Focus Block Completed` auto-marked on finish) with consecutive-day streak tracking.
4. **Compact Widget Card View** — Double-tap on glasses (or use the contextual menu / companion toggle) to view all three pillars on one glanceable card and single-tap to expand.

**Controls (R1 Ring / Temple):**
- Scroll Up / Down: Cycle pages `1/3 -> 2/3 -> 3/3`
- Single Tap: Start/Pause focus timer (Page 3), Expand from Card View, or Refresh weather (Pages 1–2)
- Long Press: Cycle `25m / 50m / 90m` preset (Page 3), toggle Morning Daylight (Page 1), or Start/Pause focus timer (Card View)
- Double Tap: Toggle Compact Widget Card <-> Expanded 3-Page View
- Contextual Menu: Direct toggles for check-in items, timer controls, refresh, and view mode

**Data Attribution (CC BY 4.0):**
Weather, solar, and barometric pressure data provided by Open-Meteo (`https://open-meteo.com/`); air quality data provided by Open-Meteo & Copernicus Atmosphere Monitoring Service (CAMS, `https://atmosphere.copernicus.eu/`) under the CC BY 4.0 license.

**Informational-Only Disclaimer:**
Circadian light windows, barometric pressure drop cues, and air quality indicators are strictly for general informational and daily routine awareness. They do not constitute medical advice, diagnosis, or clinical treatment.

---

## 2. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast and Air Quality APIs for sunrise/sunset, cloud cover, UV index, hourly surface pressure (Δ3h/Δ6h), US AQI, and PM2.5. |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation to personalize solar & atmosphere cues. Never blocks launch; falls back immediately to timezone-matched worldwide city presets (`Tokyo`, `Seoul`, `Singapore`, `Sydney`, `London`, `Berlin`, `New York`, `San Francisco`). |

---

## 3. Reviewer Verification Steps

1. **Zero-Setup Launch:** Open the app with or without granting location permission. Confirm Page 1 (`1/3 CIRCADIAN`) renders immediately with a timezone-matched city preset and fetches live Open-Meteo data with no login or API key prompt.
2. **Switch City Preset & Caffeine Anchor:** In the companion WebView, change the city preset (e.g., `London` or `New York`) and adjust the Caffeine Anchor dropdown; confirm solar times, cloud-adjusted morning light duration, and HUD mirror update immediately.
3. **Scroll Through All 3 Pages & Widget Card:** Scroll down on R1 ring / temple to verify `1/3 CIRCADIAN`, `2/3 PRESSURE & AIR` (current hPa, Δ3h, Δ6h, alert badge, US AQI, PM2.5, informational disclaimer), and `3/3 FOCUS & RHYTHM`. Double-tap to enter Compact Widget Card view and single-tap to expand back.
4. **Focus Timer & Reload Persistence:** On Page 3, single-tap to start the focus timer (`25m`), long-press to cycle `50m`/`90m`, toggle a daily rhythm check-in via tap or contextual menu, and reload/background the WebView. Confirm the timer continues accurately from wall-clock timestamps and the check-in streak persists in `localStorage`.
5. **Offline Fallback:** Disconnect network / enable airplane mode and tap Refresh. Confirm cached readings remain visible with `[CACHED]` indicator and zero crashes.

---

## 4. TOMO's Local Commands (Manual Execution Only)

> Do **not** run login/upload commands automatically from agents. Run these locally when ready to test on hardware or submit to the Even Hub Dev Portal:

```bash
# 1. Verify tests, types, production build, and fresh .ehpk package
npm run test
npx tsc --noEmit
npm run build
evenhub pack app.json dist -o even-daylight-cue.ehpk --sdk-ver 0.0.16

# 2. Live LAN preview on physical Even G2 via QR code
npm run dev
# (In another terminal)
evenhub qr --port 5173

# 3. Sign in to Even Hub Dev Portal CLI
evenhub login
evenhub self-check

# 4. Create initial Draft app + upload .ehpk with 24x24 icon
evenhub create even-daylight-cue.ehpk \
  --package-id studio.blubone.daylightcue \
  --name "Daylight & Focus Cue" \
  --tagline "Circadian light, pressure & focus cues on G2" \
  --icon icon_24.png

# (For subsequent version updates)
# evenhub upload even-daylight-cue.ehpk -m "Polish G2 HUD layout and pressure cues"
```
