# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.4.1`)

Ready-to-paste metadata, compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.4.1`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Daylight, pressure, focus & daily actions on G2` (`47` chars)
- **Version:** `0.4.1`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official declarative Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.4.1`, <= 500 chars)
Upgraded Page 4/4 (Daily Actions) from native ListContainer to a zero-rebuild JS-managed TextContainer virtual list: cursor position stays anchored across taps and undos (never snapping back to Row 0), long-press explicitly cancels/undoes the highlighted row (unchecks [x] -> [ ] or decrements Water/Coffee -1), and scrolling past Row 0 or Row 4 smoothly navigates to Page 3/4 or Page 1/4.

### Short Description
Zero-setup 8-language 4-page optical HUD & Glasses Widget: Condition, Focus/Break, zero-lag 60s chibi Breathing Reset, and Daily Actions with long-press undo.

### Full Description (< 2,000 chars)
Daylight & Focus Cue turns Even Realities G2 into a quiet, glasses-first optical daily rhythm instrument in 8 languages (EN/JA/ZH/KO/DE/FR/ES/IT) with zero setup and no API keys.

Four glanceable 4-bit grayscale circular pages:
1. Unified Condition (1/4) — Solar Horizon Arc (sunrise/sunset, sun orb, Deep Work Peak, sleep-friendly caffeine marker, cloud veil), Hero Countdown, and Compact Baro & AQI Pill (hPa, 3h delta arrow, Drop Alert badge, US AQI, PM2.5). Tap for 12h Baro Sparkline & US AQI Radial Gauge; hold to refresh.
2. Focus & Auto-Break (2/4) — Drift-free cycles (25/5, 50/10, 90/20) that auto-transition to Break (Skip Break in menu) and track daily sessions. Tap starts/pauses; long-press cycles presets when idle or resets cleanly when running/paused/in-break. Includes isWearing auto-pause and opt-in (OFF by default) 1Hz IMU 20-20-20 Eye-Rest cue.
3. 60s Breathing Reset (3/4) — Dedicated 4-4-6 breathing page featuring a 160x144 side-profile chibi character (inhale / puffed-cheek hold / wind-curl exhale). Pure phase art uploads only 3 times per 14s cycle (~75% BLE reduction) while crisp text containers sync live phase seconds and overall progress with zero lag. Tap starts/pauses; hold resets to 01:00.
4. Daily Actions (4/4) — Zero-rebuild virtual list paired with a vertical 3-node progress graphic and Hydration bar. Scroll moves the `>` cursor across 5 rows (and wraps at top/bottom to 3/4 or 1/4); tap toggles check-ins or logs Water/Coffee (+1) without resetting cursor; long-press explicitly cancels/undoes the highlighted row (`[x]` -> `[ ]` or `-1`).

Includes the Official Declarative Glasses Widget (Card 352x288 + Expanded 576x288) with sun-arc graphics and localized Open-Meteo bindings.

Controls: Scroll navigates all 4 circular pages (and rows on 4/4); Double-tap exits via shutDownPageContainer(1) on all 4 root pages and returns from sub-views.

Attribution (CC BY 4.0): Open-Meteo & CAMS. Informational wellness cues only — not medical advice or diagnosis.

---

## 2. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast (with `past_days=1` for 12h barometric history & Δ3h/Δ6h) and Air Quality APIs (US AQI, PM2.5). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation; never blocks launch and falls back immediately to timezone-matched worldwide city presets. |

---

## 3. Reviewer Verification Steps

1. **Unified Condition (1/4) & On-Demand Baro Detail:** Open Page 1 (`1/4`) and confirm Solar Horizon Arc + Hero Countdown + Compact Baro/AQI Pill render crisply without clipping. Single-tap to open the `12h Baro & AQI Detail` sub-view; tap or double-tap to return to `1/4` without exiting. Long-press refreshes forecast/AQI.
2. **Focus & Auto-Break (2/4):** Scroll to Page 2 (`2/4`), long-press while idle to cycle presets (`25/5` -> `50/10` -> `90/20`), tap to start/pause Focus, and long-press while running/paused/in-break to reset cleanly back to idle. Confirm opt-in IMU defaults to OFF and only runs during active Focus.
3. **Zero-Lag 60s Breathing Reset (3/4):** Scroll to Page 3 (`3/4`), confirm calm ready state (`01:00`), tap to start/pause, and long-press to reset to `01:00`. Confirm the pure chibi Canvas PNG updates only on phase transitions (3 PNGs/14s) while bottom-left and right TextContainers stay in sync with zero duplicated counters. Swiping away pauses active breathing.
4. **Zero-Rebuild Daily Actions Virtual List (4/4) & Root Exit:** Scroll to Page 4 (`4/4`), move the `>` cursor across Rows `0..4`, tap to toggle check-ins or log Water/Coffee (`+1`) confirming the cursor stays in place, long-press to explicitly uncheck (`[x]` → `[ ]`) or decrement (`-1`) the highlighted row, and scroll past Row 0 / Row 4 to transition smoothly to `3/4` or `1/4`. Double-tap on any of the 4 root pages (`1/4`..`4/4`) to verify `shutDownPageContainer(1)` exit confirmation (with IMU stopped first).
5. **Official Glasses Widget (`Even App >= 2.5.0`):** Pin the widget and verify Card (`352×288`) and Expanded (`576×288`) layouts render `sun_arc.png` and live Open-Meteo readings.

---

## 4. TOMO's Local Commands (Manual Execution Only)

```bash
# 1. Verify tests, typecheck, production build, and 0.3.1 .ehpk pack
npm run test
npx tsc --noEmit
npm run build
npm run pack

# 2. Live LAN preview on physical Even G2 via QR code
npm run dev
npx --yes @evenrealities/evenhub-cli@0.3.1 qr --port 5173

# 3. Upload v0.4.1 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.4.1: Page 4/4 zero-rebuild TextContainer virtual list with preserved cursor, highlighted-row long-press cancel/undo ([x]->[ ] and Water/Coffee -1), and smooth top/bottom boundary page navigation"
```
