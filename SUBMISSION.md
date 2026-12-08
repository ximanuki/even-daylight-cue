# Even Hub Dev Portal Submission Guide — Daylight & Focus Cue (`v0.3.1`)

Ready-to-paste metadata, compliance text, reviewer verification steps, and local CLI commands for **Daylight & Focus Cue** (`v0.3.1`) — **Even Hub "Daily Utility" Challenge** (`2026-12-07` through `2026-12-20 GMT+8`, **Routines** track).

---

## 1. Store Listing Fields (Ready to Paste)

- **Challenge Track:** `Routines`
- **Package ID:** `studio.blubone.daylightcue`
- **App Name (<= 20 chars):** `Daylight & Focus Cue` (`20` chars)
- **Tagline (<= 50 chars):** `Daylight, pressure, focus & daily actions on G2` (`47` chars)
- **Version:** `0.3.1`
- **Min SDK Version:** `0.0.16`
- **Min App Version:** `2.5.0` (required for official declarative Glasses Widget support)
- **CLI Packer Validated:** `@evenrealities/evenhub-cli@0.3.1`
- **Supported Languages:** `en`, `de`, `fr`, `es`, `it`, `zh`, `ja`, `ko`
- **Icon Asset:** `icon_24.png` (24×24 RGBA PNG, opaque `#F4F4F4` raster-consumed 2×2 blocks on transparent background)

### Changelog (`v0.3.1`, <= 500 chars)
Whole-app wording & UX clarity polish from real Even G2 hardware testing: sleek English INHALE/HOLD/EXHALE breathing cues across all 8 languages, clearer sleep-friendly caffeine guidance with dynamic clock time on Page 3, natural circadian phase cues (including Evening Wind-Down with tomorrow's sunrise), cleaner Japanese/English navigation footers, crisp barometric delta arrows, and clarified focus session labels across HUD, Widget, and Companion UI.

### Short Description
Zero-setup 8-language optical HUD & Glasses Widget: unified solar/baro/AQI view, focus-break + 60s breathing reset, and native G2 action list.

### Full Description (< 2,000 chars)
Daylight & Focus Cue turns Even Realities G2 into a quiet, glasses-first optical daily rhythm instrument in 8 languages (EN/JA/ZH/KO/DE/FR/ES/IT) with zero setup and no API keys.

Three glanceable 4-bit grayscale pages:
1. Unified Condition (Page 1) — Solar Horizon Arc (sunrise/sunset, sun orb, Deep Work Peak, sleep-friendly caffeine marker, cloud veil), Hero Countdown with natural circadian phase cues (Morning Light, Deep Work Peak, Evening Wind-Down), and Compact Baro & AQI Pill (hPa, 3h delta arrow, Drop Alert badge, US AQI, PM2.5) on one screen. Tap once to open the 12h Barometric Sparkline & US AQI Radial Gauge; tap or double-tap to return. Weather auto-syncs quietly in the background.
2. Focus & Auto-Break + 60s Breathing Reset (Page 2) — Drift-free cycles (25/5m, 50/10m, 90/20m) that auto-transition from Focus into a calm Break (Skip Break in menu) and track today's sessions and minutes. Long-press on Page 2 for the standalone 60s Breathing Reset (4s INHALE / 4s HOLD / 6s EXHALE). Includes isWearing auto-pause and an opt-in (OFF by default) 1Hz IMU 20-20-20 Eye-Rest cue.
3. Daily Actions (Page 3) — Native Even G2 ListContainer paired with a vertical 3-node progress graphic and Hydration bar. Scroll and tap from R1 or temple to toggle Morning Light, No Caffeine After HH:MM, and 1 Focus Session, log Water (+1) and Coffee (+1, highlighting late cups), or jump back to Page 1.

Includes the Official Declarative Glasses Widget (Card 352x288 + Expanded 576x288) with sun-arc graphics and localized Open-Meteo bindings.

Controls: Scroll switches pages (or moves cursor on P3); Tap opens Baro Detail (P1), starts/pauses Focus/Break (P2), or logs selected row (P3); Hold opens Card (P1), 60s Breathe (P2), or jumps to P1 (P3); Double-tap exits via shutDownPageContainer(1) on root pages and returns from sub-views.

Attribution (CC BY 4.0): Open-Meteo & CAMS. Informational wellness cues only — not medical advice or diagnosis.

---

## 2. Permissions Rationale (`app.json`)

| Permission | Whitelist | Rationale |
| --- | --- | --- |
| `network` | `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Keyless, CORS-simple GET requests to Open-Meteo Forecast (with `past_days=1` for 12h barometric history & Δ3h/Δ6h) and Air Quality APIs (US AQI, PM2.5). |
| `location` | — | Optional approximate coordinates via Even App Location / Browser Geolocation; never blocks launch and falls back immediately to timezone-matched worldwide city presets. |

---

## 3. Reviewer Verification Steps

1. **Unified Page 1 & On-Demand Baro Detail:** Open Page 1 (`1/3 Condition`) and confirm Solar Horizon Arc + Hero Countdown + Compact Baro/AQI Pill render crisply without clipping. Single-tap to open the `12h Baro & AQI Detail` sub-view (12h sparkline + radial AQI gauge); tap or double-tap to return to Page 1 without exiting.
2. **Focus & Auto-Break + 60s Breathing Reset (Page 2):** Scroll to Page 2, tap to start/pause Focus (`25/5m`, `50/10m`, `90/20m`), verify Auto-Break mode and `Skip Break` in menu/companion, and long-press to launch the standalone 60s 4-4-6 Breathing Reset (`INHALE` / `HOLD` / `EXHALE`; tap pauses/resumes, long-press or double-tap returns to Page 2). Confirm opt-in IMU defaults to OFF and only runs during active Focus.
3. **Native G2 ListContainer Daily Actions (Page 3):** Scroll to Page 3, move selection across all 6 rows using R1/temple, tap to toggle check-ins (`Morning Light`, `No caffeine after HH:MM`, `1 Focus session`), log Water (`+1`), log Coffee (`+1`, highlighting late-window cups), and select `-> Condition (1/3)` (or long-press) to return to Page 1. Confirm background ticks never reset the list cursor.
4. **Root Double-Tap Exit & 8 Languages:** Double-tap on any root page (Pages 1, 2, 3) to verify `shutDownPageContainer(1)` exit confirmation (with IMU stopped first). Switch between `EN`, `JA`, `ZH`, `KO`, `DE`, `FR`, `ES`, `IT` to verify zero emojis and clean truncation.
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

# 3. Upload v0.3.1 build to existing Even Hub Draft/App (manual CLI)
npx --yes @evenrealities/evenhub-cli@0.3.1 upload even-daylight-cue.ehpk \
  -m "v0.3.1: Full copy & UX clarity polish from real G2 testing (INHALE/HOLD/EXHALE pacer, sleep-friendly caffeine wording, Evening Wind-Down cues, clean JP/EN footers & menus)"
```
