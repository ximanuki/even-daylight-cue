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
- **Min App Version:** `2.5.0` (required for official declarative Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `ja`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Short Description
Worldwide zero-setup circadian light, barometric pressure, air quality, and ultradian focus timer HUD + Glasses Widget for Even G2 — no API key or account required.

### Full Description
**Daylight & Focus Cue** turns your Even Realities G2 into a quiet, glanceable daily rhythm companion that works worldwide right out of the box with zero setup and no API keys.

**Three focused HUD screens + Compact Summary Card + Official Declarative Glasses Widget:**
1. **Circadian Cue (`1/3 CIRCADIAN`)** — Tracks your active daily light phase (`MORNING LIGHT WINDOW`, `DEEP WORK PEAK`, `CAFFEINE CUTOFF`, and `SUNSET` / post-sunset wind-down) using live solar times and cloud cover from Open-Meteo. Automatically adjusts recommended morning outdoor light duration on cloudy days (~10m clear, ~15–20m partly cloudy, ~25–30m overcast) and lets you anchor caffeine cutoff to sunset or target bedtime.
2. **Pressure & Air Guard (`2/3 PRESSURE & AIR`)** — Computes current surface barometric pressure (hPa) along with 3-hour (Δ3h) and 6-hour (Δ6h) deltas (`DROP ALERT`, `WATCH`, `STABLE`, `RISING`), paired with live US AQI (EPA tier) and PM2.5 (µg/m³).
3. **Focus Session & Daily Check-In (`3/3 FOCUS & RHYTHM`)** — 1-tap `25m / 50m / 90m` ultradian focus timer backed by wall-clock timestamp persistence (`startedAt` / `durationMs`) so countdown accuracy survives WebView suspension and reload with zero drift. Includes a 3-item daily rhythm check-in (`Morning Daylight`, `Caffeine Cutoff Respected`, `Focus Block Completed` auto-marked on finish) with consecutive-day streak tracking.
4. **Official Declarative Glasses Widget (`Card 352×288` + `Expanded 576×288`)** — Ships `widget/manifest.json` and `widget/layout.json` bound directly to keyless Open-Meteo HTTPS Forecast JSON (`~566 B`, 15-minute refresh interval). Automatically picks up your chosen city preset or GPS coordinates via `localStorage` bindings (`edc_widget_lat`, `edc_widget_lon`, `edc_widget_city`) with a zero-setup Tokyo default.

**Controls (R1 Ring / Temple — Dev Portal Exit Compliant):**
- **Scroll Up / Down:** Cycle root pages `1/3 -> 2/3 -> 3/3`
- **Single Tap:** Start/Pause focus timer (Page 3), return to Expanded from Summary Card sub-view, or Refresh weather (Pages 1–2)
- **Long Press:** Cycle `25m / 50m / 90m` preset (Page 3), open Compact Summary Card sub-view (Pages 1–2), or Start/Pause focus timer (Summary Card)
- **Double Tap:** Calls `shutDownPageContainer(1)` (Even OS exit confirmation dialog) on all 3 root pages; returns cleanly to Expanded view when inside the Summary Card sub-view
- **Contextual Menu:** Direct toggles for `Summary Card` / `Back to Expanded`, focus controls, all 3 check-in items, and refresh

**Data Attribution (CC BY 4.0):**
Weather, solar, and barometric pressure data provided by Open-Meteo (`https://open-meteo.com/`); air quality data provided by Open-Meteo & Copernicus Atmosphere Monitoring Service (CAMS, `https://atmosphere.copernicus.eu/`) under the CC BY 4.0 license.

**Informational-Only Disclaimer:**
Circadian light windows, barometric pressure drop cues, and air quality indicators are strictly for general informational and daily routine awareness. They do not constitute medical advice, diagnosis, or clinical treatment.

---

## 2. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast and Air Quality APIs for sunrise/sunset, cloud cover, UV index, hourly surface pressure (Δ3h/Δ6h), US AQI, and PM2.5 (used by both the main app and declarative Glasses Widget). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation to personalize solar & atmosphere cues. Never blocks launch; falls back immediately to timezone-matched worldwide city presets (`Tokyo`, `Seoul`, `Singapore`, `Sydney`, `London`, `Berlin`, `New York`, `San Francisco`). |

---

## 3. Declarative Glasses Widget Architecture (`dist/widget/`)

- `widget/manifest.json` — Declares `layout: "layout.json"`, optional `localStorage` config bindings (`lat`, `lon`, `city` with regex/maxLength validation), HTTPS `data.endpoint` (`https://api.open-meteo.com/v1/forecast?...`, `interval: 900`, `~566 B` JSON response), `defaultData`, and template `bindings`.
- `widget/layout.json` — Declares **Card (`352×288`)** and **Expanded (`576×288`)** 3-container text layouts (`w_card_hdr`, `w_card_body`, `w_card_foot` and `w_exp_hdr`, `w_exp_body`, `w_exp_foot`) validated with zero warnings by `@evenrealities/evenhub-cli@0.3.1`.
- Whenever the user changes their city preset or grants GPS in the companion WebView, `saveLocation()` automatically mirrors `edc_widget_lat`, `edc_widget_lon`, and `edc_widget_city` into `localStorage` so the widget stays synced to the user's location worldwide.

---

## 4. Reviewer Verification Steps

1. **Zero-Setup Launch:** Open the app with or without granting location permission. Confirm Page 1 (`1/3 CIRCADIAN`) renders immediately with a timezone-matched city preset and fetches live Open-Meteo data with no login or API key prompt.
2. **Switch City Preset & Caffeine Anchor:** In the companion WebView, change the city preset (e.g., `London` or `New York`) and adjust the Caffeine Anchor dropdown; confirm solar times, cloud-adjusted morning light duration, and HUD mirror update immediately.
3. **Scroll Root Pages, Sub-View Back & Root Double-Tap Exit:**
   - Scroll down on R1 ring / temple to verify `1/3 CIRCADIAN`, `2/3 PRESSURE & AIR` (current hPa, Δ3h, Δ6h, alert badge, US AQI, PM2.5, informational disclaimer), and `3/3 FOCUS & RHYTHM`, each displaying a crisp single-line `[2x] Exit` footer.
   - Long-press on Page 1 or Page 2 (or choose `Summary Card` from the Contextual Menu) to open the Compact Summary Card sub-view; double-tap to return cleanly to root Expanded view without exiting.
   - Double-tap on any root page (`1/3`, `2/3`, `3/3`) to verify the Even OS system exit confirmation dialog (`shutDownPageContainer(1)`) opens.
4. **Focus Timer & Reload Persistence:** On Page 3, single-tap to start the focus timer (`25m`), long-press to cycle `50m`/`90m`, toggle a daily rhythm check-in via tap or contextual menu, and reload/background the WebView. Confirm the timer continues accurately from wall-clock timestamps and the check-in streak persists in `localStorage`.
5. **Official Glasses Widget (`Even App >= 2.5.0`):** Pin the Daylight & Focus Cue widget on the glasses dashboard and verify both **Card (`352×288`)** and **Expanded (`576×288`)** views display live cloud cover, UV, barometric pressure, and sunrise/sunset.
6. **Offline Fallback:** Disconnect network / enable airplane mode and tap Refresh. Confirm cached readings remain visible with `[CACHED]` indicator and zero crashes.

---

## 5. TOMO's Local Commands (Manual Execution Only)

> Do **not** run login/upload commands automatically from agents. Run these locally when ready to test on hardware or submit to the Even Hub Dev Portal:

```bash
# 1. Verify tests, types, production build, and fresh 0.3.1 .ehpk package (with widget validation)
npm run test
npx tsc --noEmit
npm run build
npm run pack
# (Equivalent explicit npx command without touching global evenhub-cli):
# npx --yes @evenrealities/evenhub-cli@0.3.1 pack app.json dist -o even-daylight-cue.ehpk --sdk-ver 0.0.16 --json

# 2. Live LAN preview on physical Even G2 via QR code
npm run dev
# (In another terminal)
npx --yes @evenrealities/evenhub-cli@0.3.1 qr --port 5173

# 3. Sign in to Even Hub Dev Portal CLI
npx --yes @evenrealities/evenhub-cli@0.3.1 login
npx --yes @evenrealities/evenhub-cli@0.3.1 self-check

# 4. Create initial Draft app + upload .ehpk with 24x24 icon
npx --yes @evenrealities/evenhub-cli@0.3.1 create even-daylight-cue.ehpk \
  --package-id studio.blubone.daylightcue \
  --name "Daylight & Focus Cue" \
  --tagline "Circadian light, pressure & focus cues on G2" \
  --icon icon_24.png

# (For subsequent version updates)
# npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk -m "Add official Glasses Widget and root double-tap exit"
```
