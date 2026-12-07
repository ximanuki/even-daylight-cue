import { formatDurationCompact, formatLocalClock } from "./circadian";
import {
  countCheckedItems,
  formatCountdownMMSS,
  getRemainingMs,
  getTodayEntry,
  toLocalDateKey,
} from "./focusCheckin";
import { formatSignedDelta } from "./pressureAir";
import type {
  ActiveLocation,
  AirQualitySnapshot,
  BarometricSnapshot,
  CircadianSnapshot,
  DailyCheckInStore,
  FocusTimerState,
  HudPage,
  HudViewMode,
} from "./types";

const utf8Encoder = new TextEncoder();

export const MENU_IDS = {
  TOGGLE_VIEW_MODE: 1,
  REFRESH_DATA: 2,
  TOGGLE_TIMER: 3,
  NEXT_PRESET: 4,
  RESET_TIMER: 5,
  TOGGLE_DAYLIGHT: 6,
  TOGGLE_CAFFEINE: 7,
  TOGGLE_FOCUS_CHECK: 8,
  OPEN_FOCUS_PAGE: 9,
} as const;

export interface HudMenuItemSpec {
  itemID: number;
  itemName: string;
}

export interface HudRenderFrame {
  layoutKey: string;
  page: HudPage;
  viewMode: HudViewMode;
  header: string;
  body: string;
  footer: string;
  footerBrightness: number;
  menuItems: HudMenuItemSpec[];
  frameSignature: string;
}

export interface HudRenderInput {
  nowMs: number;
  location: ActiveLocation;
  page: HudPage;
  viewMode: HudViewMode;
  circadian: CircadianSnapshot | null;
  barometric: BarometricSnapshot | null;
  airQuality: AirQualitySnapshot | null;
  focusTimer: FocusTimerState;
  checkInStore: DailyCheckInStore;
  fetchedAtMs: number | null;
  isOffline: boolean;
  statusBanner: string;
}

/** Strip glyphs unsupported by Even G2 LVGL firmware font. */
export function sanitizeForGlasses(input: string): string {
  return input
    .replace(/[\uD800-\uDFFF]/g, "")
    .replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D]/g, "")
    .replace(/`/g, "")
    .replace(/µ|μ/g, "u")
    .replace(/³/g, "3")
    .replace(/—|–/g, "-")
    .replace(/\t/g, " ");
}

export function truncateUtf8(input: string, maxBytes: number, preserveNewlines = false): string {
  const clean = preserveNewlines
    ? sanitizeForGlasses(input).replace(/\r/g, "").trim()
    : sanitizeForGlasses(input).replace(/\s+/g, " ").trim();
  if (utf8Encoder.encode(clean).length <= maxBytes) return clean;
  let out = "";
  let bytes = 0;
  const suffix = "...";
  const suffixBytes = 3;
  for (const ch of clean) {
    const b = utf8Encoder.encode(ch).length;
    if (bytes + b + suffixBytes > maxBytes) break;
    out += ch;
    bytes += b;
  }
  return out + suffix;
}

function buildMenuForState(viewMode: HudViewMode, page: HudPage, timerRunning: boolean): HudMenuItemSpec[] {
  if (viewMode === "card") {
    return [
      { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: "Back to Expanded" },
      { itemID: MENU_IDS.TOGGLE_TIMER, itemName: timerRunning ? "Pause Focus" : "Start Focus" },
      { itemID: MENU_IDS.REFRESH_DATA, itemName: "Refresh Weather" },
    ];
  }
  if (page === 0) {
    return [
      { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: "Summary Card" },
      { itemID: MENU_IDS.TOGGLE_DAYLIGHT, itemName: "Toggle Daylight" },
      { itemID: MENU_IDS.TOGGLE_CAFFEINE, itemName: "Toggle Caffeine" },
      { itemID: MENU_IDS.REFRESH_DATA, itemName: "Refresh Now" },
    ];
  }
  if (page === 1) {
    return [
      { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: "Summary Card" },
      { itemID: MENU_IDS.REFRESH_DATA, itemName: "Refresh Now" },
      { itemID: MENU_IDS.OPEN_FOCUS_PAGE, itemName: "Go to Focus" },
    ];
  }
  return [
    { itemID: MENU_IDS.TOGGLE_TIMER, itemName: timerRunning ? "Pause Focus" : "Start Focus" },
    { itemID: MENU_IDS.NEXT_PRESET, itemName: "Next Preset" },
    { itemID: MENU_IDS.RESET_TIMER, itemName: "Reset Timer" },
    { itemID: MENU_IDS.TOGGLE_DAYLIGHT, itemName: "Toggle Daylight" },
    { itemID: MENU_IDS.TOGGLE_CAFFEINE, itemName: "Toggle Caffeine" },
    { itemID: MENU_IDS.TOGGLE_FOCUS_CHECK, itemName: "Toggle Focus Done" },
    { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: "Summary Card" },
  ];
}

function formatClock(nowMs: number, utcOffsetSeconds?: number): string {
  if (typeof utcOffsetSeconds === "number" && Number.isFinite(utcOffsetSeconds)) {
    return formatLocalClock(nowMs, utcOffsetSeconds);
  }
  const d = new Date(nowMs);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function shortLocation(label: string): string {
  return truncateUtf8(label, 14);
}

/**
 * Render the Compact Card ("Glasses Widget") or Expanded 3-Page G2 HUD frame.
 */
export function buildHudRenderFrame(input: HudRenderInput): HudRenderFrame {
  const {
    nowMs,
    location,
    page,
    viewMode,
    circadian,
    barometric,
    airQuality,
    focusTimer,
    checkInStore,
    fetchedAtMs,
    isOffline,
    statusBanner,
  } = input;

  const clock = formatClock(nowMs, circadian?.utcOffsetSeconds);
  const loc = shortLocation(location.label);
  const todayKey = toLocalDateKey(nowMs);
  const todayEntry = getTodayEntry(checkInStore, todayKey);
  const checkedCount = countCheckedItems(todayEntry);
  const remainingMs = getRemainingMs(focusTimer, nowMs);
  const timerMMSS = formatCountdownMMSS(remainingMs);
  const timerTag =
    focusTimer.status === "running"
      ? `F:${timerMMSS}`
      : focusTimer.status === "paused"
        ? `P:${timerMMSS}`
        : "";
  const staleTag =
    isOffline || (fetchedAtMs !== null && nowMs - fetchedAtMs > 25 * 60_000) ? " [CACHED]" : "";

  let header = "";
  let body = "";
  let footer = "";

  if (viewMode === "card") {
    header = `DAYLIGHT CUE | ${loc} | ${clock}${staleTag}`;
    const lightLine = circadian
      ? `LIGHT: ${circadian.phaseLabel} (${formatDurationCompact(circadian.phaseCountdownMs)})`
      : "LIGHT: Loading solar schedule...";
    const lightSub = circadian
      ? `  Out ~${circadian.recommendedLightMinutes}m (${circadian.cloudCoverPct}% cld) | ${
          circadian.isPastCaffeineCutoff
            ? "Caf: PAST"
            : `Caf -${formatDurationCompact(circadian.caffeineCountdownMs)}`
        }`
      : "  Open-Meteo zero-setup sync";

    const guardLine =
      barometric && barometric.currentHpa !== null
        ? `GUARD: ${barometric.currentHpa.toFixed(1)}hPa (${formatSignedDelta(barometric.delta3h)}/3h ${barometric.statusLabel})`
        : "GUARD: Pressure loading...";
    const airLine =
      airQuality && airQuality.usAqi !== null
        ? `  AQI ${airQuality.usAqi} ${airQuality.tierLabel} | PM2.5 ${
            airQuality.pm25 !== null ? airQuality.pm25.toFixed(1) : "--"
          } ug/m3`
        : "  Air quality syncing...";

    const timerStateStr =
      focusTimer.status === "running"
        ? "RUN"
        : focusTimer.status === "paused"
          ? "PAUSE"
          : focusTimer.status === "completed"
            ? "DONE"
            : "IDLE";
    const focusLine = `FOCUS: ${timerMMSS} ${timerStateStr} (${focusTimer.presetMinutes}m) | ${checkedCount}/3 (${checkInStore.streak}d)`;

    body = [lightLine, lightSub, guardLine, airLine, focusLine].join("\n");
    footer = statusBanner || "[Tap/2x] Back [Hold] Focus [Scroll] Page";
  } else if (page === 0) {
    // Page 1: Circadian Cue
    header = `1/3 CIRCADIAN | ${loc} | ${clock}${timerTag ? ` | ${timerTag}` : ""}${staleTag}`;
    if (!circadian) {
      body = [
        "Fetching Open-Meteo solar & sky cues...",
        `Location: ${location.label}`,
        "Zero-setup mode - no API key needed.",
      ].join("\n");
    } else {
      const riseStr = formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds);
      const peakStart = formatLocalClock(circadian.morningEndMs, circadian.utcOffsetSeconds);
      const peakEnd = formatLocalClock(circadian.deepWorkEndMs, circadian.utcOffsetSeconds);
      const setStr = formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds);
      const nextRiseStr = formatLocalClock(circadian.nextSunriseMs, circadian.utcOffsetSeconds);

      body = [
        `>> ${circadian.phaseLabel}`,
        `${circadian.phaseCountdownLabel}`,
        `Daylight: ~${circadian.recommendedLightMinutes}m (${circadian.cloudCoverPct}% cloud, UV ${circadian.uvIndex.toFixed(1)})`,
        `Peak: ${peakStart}-${peakEnd} | Rise ${riseStr}`,
        `Caf : ${circadian.caffeineCue}`,
        `${circadian.solarEventLabel}: ${
          circadian.solarEventLabel === "Sunset" ? setStr : nextRiseStr
        } (in ${formatDurationCompact(circadian.solarCountdownMs)})`,
      ].join("\n");
    }
    footer = statusBanner || "[Scroll] Page [Tap] Sync [Hold] Card [2x] Exit";
  } else if (page === 1) {
    // Page 2: Pressure & Air Guard
    header = `2/3 PRESSURE & AIR | ${loc} | ${clock}${staleTag}`;
    const baroLine =
      barometric && barometric.currentHpa !== null
        ? `BARO: ${barometric.currentHpa.toFixed(1)} hPa  [${barometric.statusLabel}]`
        : "BARO: Waiting for surface pressure...";
    const deltaLine = barometric
      ? `Delta: 3h ${formatSignedDelta(barometric.delta3h)} hPa | 6h ${formatSignedDelta(barometric.delta6h)} hPa`
      : "Delta: 3h -- | 6h --";
    const airLine =
      airQuality && airQuality.usAqi !== null
        ? `AIR : US AQI ${airQuality.usAqi} (${airQuality.tierLabel})`
        : "AIR : US AQI unavailable";
    const pmLine =
      airQuality && airQuality.pm25 !== null
        ? `PM2.5: ${airQuality.pm25.toFixed(1)} ug/m3  (CAMS / Open-Meteo)`
        : "PM2.5: -- ug/m3";
    const cueLine = barometric ? `Cue : ${barometric.cue}` : "Cue : Syncing weather guard...";

    body = [
      baroLine,
      deltaLine,
      airLine,
      pmLine,
      truncateUtf8(cueLine, 84),
      "Info wellness cue only - not medical advice",
    ].join("\n");
    footer = statusBanner || "[Scroll] Page [Tap] Sync [Hold] Card [2x] Exit";
  } else {
    // Page 3: Focus Session & Daily Check-In
    header = `3/3 FOCUS & RHYTHM | ${checkInStore.streak}d | ${clock}`;
    const statusWord = focusTimer.status.toUpperCase();
    const presetRow = ([25, 50, 90] as const)
      .map((m) => (m === focusTimer.presetMinutes ? `[${m}m]` : `${m}m`))
      .join("  ");
    const c1 = todayEntry.morningDaylight ? "[x]" : "[ ]";
    const c2 = todayEntry.caffeineCutoff ? "[x]" : "[ ]";
    const c3 = todayEntry.focusBlock ? "[x]" : "[ ]";
    const fullTag = checkedCount === 3 ? " FULL" : "";

    body = [
      `TIMER : ${timerMMSS}  [${statusWord}]`,
      `Preset: ${presetRow}  (Hold: switch)`,
      `Done today: ${focusTimer.completedCountToday} block(s)`,
      `Rhythm (${checkedCount}/3${fullTag}):`,
      `${c1} Daylight   ${c2} Caf Cutoff`,
      `${c3} Focus Block (auto on finish)`,
    ].join("\n");
    footer = statusBanner || "[Tap] Focus [Hold] Preset [Scroll] Pg [2x] Exit";
  }

  const menuItems = buildMenuForState(viewMode, page, focusTimer.status === "running");
  const safeHeader = truncateUtf8(header, 120);
  const safeBody = truncateUtf8(body, 900, true);
  const safeFooter = truncateUtf8(footer, 120);
  const menuSig = menuItems.map((m) => `${m.itemID}:${m.itemName}`).join("|");
  const layoutKey = `${viewMode}:${viewMode === "card" ? "card" : page}:${menuSig}`;
  const frameSignature = `${layoutKey}\n${safeHeader}\n${safeBody}\n${safeFooter}`;

  return {
    layoutKey,
    page,
    viewMode,
    header: safeHeader,
    body: safeBody,
    footer: safeFooter,
    footerBrightness: statusBanner ? 4 : 2,
    menuItems,
    frameSignature,
  };
}
