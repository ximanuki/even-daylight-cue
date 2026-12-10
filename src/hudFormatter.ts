import { getBreathe60Snapshot } from "./breathe60";
import { getLocalizedLocationLabel } from "./cities";
import { formatLocalClock } from "./circadian";
import {
  countCheckedItems,
  formatCountdownMMSS,
  getActiveSessionTotalMs,
  getBreakMinutesForPreset,
  getRemainingMs,
  getTodayEntry,
  toLocalDateKey,
} from "./focusCheckin";
import { renderOpticalTilePng, type OpticalGraphicSpec } from "./g2Canvas";
import {
  formatDurationHm,
  formatHours,
  formatMinutes,
  formatPresetCycle,
  formatSeconds,
  getStrings,
} from "./i18n";
import { getEyeRestRemainingMs } from "./postureCue";
import { formatSignedDelta } from "./pressureAir";
import type {
  ActiveLocation,
  AirQualitySnapshot,
  BarometricSnapshot,
  Breathe60State,
  CircadianSnapshot,
  DailyCheckInStore,
  FocusSessionMode,
  FocusTimerState,
  HudOverlayMode,
  HudPage,
  LanguageCode,
  PostureCueState,
} from "./types";

const utf8Encoder = new TextEncoder();

export const MENU_IDS = {
  TOGGLE_VIEW_MODE: 1,
  OPEN_PAGE_1: 2,
  OPEN_PAGE_2: 3,
  OPEN_PAGE_3: 4,
  OPEN_BARO_DETAIL: 5,
  TOGGLE_TIMER: 6,
  NEXT_PRESET: 7,
  SKIP_BREAK: 8,
  RESET_TIMER: 9,
  OPEN_BREATHE_60: 10,
  WATER_MINUS: 11,
  COFFEE_MINUS: 12,
  OPEN_PAGE_4: 13,
} as const;

export interface HudMenuItemSpec {
  itemID: number;
  itemName: string;
}

export interface HudTextBoxSpec {
  containerID: number;
  containerName: string;
  xPosition: number;
  yPosition: number;
  width: number;
  height: number;
  zOrderIndex: number;
  content: string;
  textColor: number;
  isEventCapture: 0 | 1;
  borderWidth?: number;
  borderColor?: number;
  borderRadius?: number;
  paddingLength?: number;
}

export interface HudImageBoxSpec {
  containerID: number;
  containerName: string;
  xPosition: number;
  yPosition: number;
  width: number;
  height: number;
  zOrderIndex: number;
  renderKey: string;
  graphic: OpticalGraphicSpec;
  produceBytes: () => Promise<number[] | null>;
}

export interface HudListBoxSpec {
  containerID: number;
  containerName: string;
  xPosition: number;
  yPosition: number;
  width: number;
  height: number;
  zOrderIndex: number;
  isEventCapture: 0 | 1;
  borderWidth?: number;
  borderColor?: number;
  borderRadius?: number;
  paddingLength?: number;
  itemWidth: number;
  isItemSelectBorderEn: 0 | 1;
  itemNames: string[];
}

export interface HudRenderFrame {
  layoutKey: string;
  page: HudPage;
  overlay: HudOverlayMode;
  language: LanguageCode;
  containerTotalNum: number;
  textBoxes: HudTextBoxSpec[];
  imageBoxes: HudImageBoxSpec[];
  listBoxes: HudListBoxSpec[];
  menuItems: HudMenuItemSpec[];
  /** Convenience summaries for tests & logging. */
  header: string;
  footer: string;
  frameSignature: string;
}

export interface HudRenderInput {
  nowMs: number;
  language: LanguageCode;
  location: ActiveLocation;
  page: HudPage;
  overlay: HudOverlayMode;
  circadian: CircadianSnapshot | null;
  barometric: BarometricSnapshot | null;
  airQuality: AirQualitySnapshot | null;
  focusTimer: FocusTimerState;
  checkInStore: DailyCheckInStore;
  waterGoalCups: number;
  breathe60: Breathe60State;
  postureCue: PostureCueState;
  imuActive: boolean;
  isWearing: boolean;
  fetchedAtMs: number | null;
  isOffline: boolean;
  statusBanner: string;
  /** Highlighted action row (0..4) on Page 4/4 virtual TextContainer list. */
  selectedActionRow?: number;
}

/** Strip glyphs unsupported by Even G2 LVGL firmware font (zero emojis, zero backticks). */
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

export function buildMenuForState(
  language: LanguageCode,
  overlay: HudOverlayMode,
  page: HudPage,
  timerRunning: boolean,
  sessionMode: FocusSessionMode = "focus"
): HudMenuItemSpec[] {
  const t = getStrings(language);
  const raw: HudMenuItemSpec[] = [];

  if (overlay !== "none") {
    raw.push({ itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuBackExpanded });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_1, itemName: t.menuPage1 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_2, itemName: t.menuPage2 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_3, itemName: t.menuPage3 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_4, itemName: t.menuPage4 });
    raw.push({
      itemID: MENU_IDS.TOGGLE_TIMER,
      itemName: timerRunning ? t.menuPauseFocus : t.menuStartFocus,
    });
    if (sessionMode === "break") {
      raw.push({ itemID: MENU_IDS.SKIP_BREAK, itemName: t.menuSkipBreak });
    }
  } else if (page === 0) {
    raw.push({ itemID: MENU_IDS.OPEN_BARO_DETAIL, itemName: t.menuBaroDetail });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_2, itemName: t.menuPage2 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_3, itemName: t.menuPage3 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_4, itemName: t.menuPage4 });
    raw.push({ itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard });
  } else if (page === 1) {
    raw.push({
      itemID: MENU_IDS.TOGGLE_TIMER,
      itemName: timerRunning ? t.menuPauseFocus : t.menuStartFocus,
    });
    raw.push({ itemID: MENU_IDS.NEXT_PRESET, itemName: t.menuCyclePreset });
    if (sessionMode === "break") {
      raw.push({ itemID: MENU_IDS.SKIP_BREAK, itemName: t.menuSkipBreak });
    }
    raw.push({ itemID: MENU_IDS.RESET_TIMER, itemName: t.menuResetTimer });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_1, itemName: t.menuPage1 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_3, itemName: t.menuPage3 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_4, itemName: t.menuPage4 });
    raw.push({ itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard });
  } else if (page === 2) {
    // Keep Page 3/4 menu invariant across start/pause ticks so BLE never rebuilds the image container
    raw.push({ itemID: MENU_IDS.RESET_TIMER, itemName: t.menuResetTimer });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_1, itemName: t.menuPage1 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_2, itemName: t.menuPage2 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_4, itemName: t.menuPage4 });
    raw.push({ itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard });
  } else {
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_1, itemName: t.menuPage1 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_2, itemName: t.menuPage2 });
    raw.push({ itemID: MENU_IDS.OPEN_PAGE_3, itemName: t.menuPage3 });
    raw.push({ itemID: MENU_IDS.WATER_MINUS, itemName: t.menuWaterMinus });
    raw.push({ itemID: MENU_IDS.COFFEE_MINUS, itemName: t.menuCoffeeMinus });
    raw.push({
      itemID: MENU_IDS.TOGGLE_TIMER,
      itemName: timerRunning ? t.menuPauseFocus : t.menuStartFocus,
    });
    raw.push({ itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard });
  }

  return raw.map((item) => ({
    itemID: item.itemID,
    itemName: truncateUtf8(item.itemName, 32),
  }));
}

function formatClock(nowMs: number, utcOffsetSeconds?: number): string {
  if (typeof utcOffsetSeconds === "number" && Number.isFinite(utcOffsetSeconds)) {
    return formatLocalClock(nowMs, utcOffsetSeconds);
  }
  const d = new Date(nowMs);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function makeTile(
  containerID: number,
  containerName: string,
  xPosition: number,
  yPosition: number,
  zOrderIndex: number,
  renderKey: string,
  graphic: OpticalGraphicSpec
): HudImageBoxSpec {
  return {
    containerID,
    containerName,
    xPosition,
    yPosition,
    width: graphic.width,
    height: graphic.height,
    zOrderIndex,
    renderKey,
    graphic,
    produceBytes: () => renderOpticalTilePng(graphic),
  };
}

function getLocalizedPhaseLabel(circadian: CircadianSnapshot, lang: LanguageCode): string {
  const t = getStrings(lang);
  if (circadian.isPreSunrise) return t.hudPhasePreDawn;
  if (circadian.isPostSunsetWindDown) return t.hudPhasePostSunset;
  return t.hudPhase[circadian.phase];
}

/**
 * Build the complete v0.3.0 SDK 0.0.16 multi-container optical instrument HUD frame.
 * Every container receives an explicit unique zOrderIndex, bounded image dimensions (20..288 x 20..144),
 * 5-step textColor hierarchy (1..4), and exactly one isEventCapture=1 container (Text or List).
 */
export function buildHudRenderFrame(input: HudRenderInput): HudRenderFrame {
  const {
    nowMs,
    language,
    location,
    page,
    overlay,
    circadian,
    barometric,
    airQuality,
    focusTimer,
    checkInStore,
    waterGoalCups,
    breathe60,
    postureCue,
    imuActive,
    isWearing,
    fetchedAtMs,
    isOffline,
    statusBanner,
  } = input;

  const t = getStrings(language);
  const clock = formatClock(nowMs, circadian?.utcOffsetSeconds);
  const loc = truncateUtf8(getLocalizedLocationLabel(location, language, t.gpsCurrentLabel), 18);
  const todayKey = toLocalDateKey(nowMs);
  const todayEntry = getTodayEntry(checkInStore, todayKey);
  const checkedCount = countCheckedItems(todayEntry);
  const remainingMs = getRemainingMs(focusTimer, nowMs);
  const totalSpanMs = Math.max(1, getActiveSessionTotalMs(focusTimer));
  const focusProgress01 =
    focusTimer.status === "completed"
      ? 1
      : focusTimer.status === "idle"
        ? 0
        : Math.max(0, Math.min(1, 1 - remainingMs / totalSpanMs));
  // Quantize Focus Ring image updates to 2% steps (50 buckets) so 1s text ticks avoid BLE churn
  const focusStep2Pct = Math.floor(focusProgress01 * 50);
  const timerMMSS = formatCountdownMMSS(remainingMs);
  const modePrefix = focusTimer.sessionMode === "break" ? "B" : "F";
  const timerTag =
    focusTimer.status === "running"
      ? `${modePrefix}:${timerMMSS}`
      : focusTimer.status === "paused"
        ? `P:${timerMMSS}`
        : "";
  const staleTag =
    isOffline || (fetchedAtMs !== null && nowMs - fetchedAtMs > 25 * 60_000)
      ? ` ${t.hudCachedTag}`
      : "";
  const breakMins = getBreakMinutesForPreset(focusTimer.presetMinutes);

  const textBoxes: HudTextBoxSpec[] = [];
  const imageBoxes: HudImageBoxSpec[] = [];
  const listBoxes: HudListBoxSpec[] = [];
  let headerText = "";
  let footerText = "";

  if (overlay === "eyeRest") {
    headerText = `${t.hudHeaderEyeRest} | ${clock}`;
    const restRemMs = getEyeRestRemainingMs(postureCue, nowMs);
    const secLeft = Math.ceil(restRemMs / 1000);
    const progress01 =
      postureCue.restDurationMs > 0 ? 1 - restRemMs / postureCue.restDurationMs : 1;

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 96),
      textColor: 3,
      isEventCapture: 0,
    });
    imageBoxes.push(
      makeTile(2, "eye_img", 16, 48, 2, `eye:${language}:${secLeft}`, {
        kind: "eyeRest",
        width: 240,
        height: 144,
        progress01,
        secondsLeft: secLeft,
        secText: formatSeconds(secLeft, language),
      })
    );
    textBoxes.push({
      containerID: 3,
      containerName: "eye_text",
      xPosition: 272,
      yPosition: 48,
      width: 296,
      height: 176,
      zOrderIndex: 3,
      content: truncateUtf8(
        `${t.hudEyeRestHeadline}\n${t.hudEyeRestSec(secLeft)}\n${t.hudEyeRestSub}\n${t.hudInfoOnlyShort}`,
        320,
        true
      ),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 3,
      borderRadius: 8,
      paddingLength: 6,
    });
    footerText = statusBanner || t.hudFooterEyeRest;
    textBoxes.push({
      containerID: 4,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 4,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  } else if (overlay === "baroDetail") {
    // On-demand 12h Baro Sparkline + US AQI Radial Gauge (tap from Page 1)
    headerText = `${t.hudHeaderBaroDetail} | ${loc} | ${clock}${staleTag}`;

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 115),
      textColor: 3,
      isEventCapture: 0,
    });

    const baroKey = barometric
      ? `baro:${language}:${barometric.currentHpa}:${barometric.delta3h}:${barometric.delta6h}:${barometric.pressureHistory12h.join(",")}`
      : `baro:${language}:empty`;
    imageBoxes.push(
      makeTile(2, "bd_baro", 0, 38, 2, baroKey, {
        kind: "baroSparkline",
        width: 288,
        height: 144,
        baro: barometric,
        delta3Label: formatHours(3, language),
        delta6Label: formatHours(6, language),
        spanLabel: t.hudSparkSpanLabel,
        nowLabel: sanitizeForGlasses(t.hudSparkNowLabel),
        syncingLabel: sanitizeForGlasses(t.hudSparkSyncing),
      })
    );

    const tierText = airQuality ? t.hudAqiTier[airQuality.tier] : t.hudAqiTier.UNAVAILABLE;
    const aqiKey = `aqi:${airQuality?.usAqi ?? -1}:${airQuality?.pm25 ?? -1}:${tierText}`;
    imageBoxes.push(
      makeTile(3, "bd_aqi", 336, 38, 3, aqiKey, {
        kind: "aqiGauge",
        width: 240,
        height: 144,
        air: airQuality,
        tierText: sanitizeForGlasses(tierText),
      })
    );

    const statusBadge = barometric ? t.hudPressureStatus[barometric.status] : "--";
    const cueLine = barometric ? t.hudPressureCue[barometric.status] : t.syncWaiting;
    textBoxes.push({
      containerID: 4,
      containerName: "bd_cue",
      xPosition: 0,
      yPosition: 186,
      width: 576,
      height: 64,
      zOrderIndex: 4,
      content: truncateUtf8(`[${statusBadge}] ${cueLine}\n${t.hudInfoOnlyShort}`, 260, true),
      textColor: 3,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: barometric?.status === "DROP_ALERT" ? 5 : 3,
      borderRadius: 6,
      paddingLength: 2,
    });

    footerText = statusBanner || t.hudFooterBaroDetail;
    textBoxes.push({
      containerID: 5,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 5,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  } else if (overlay === "card") {
    headerText = `${t.hudHeaderCard} | ${loc} | ${clock}${staleTag}`;
    const solarT = circadian
      ? Math.max(
          0,
          Math.min(1, (nowMs - circadian.sunriseMs) / Math.max(1, circadian.sunsetMs - circadian.sunriseMs))
        )
      : 0.5;
    const dropAlert = barometric?.status === "DROP_ALERT";

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 110),
      textColor: 3,
      isEventCapture: 0,
    });
    imageBoxes.push(
      makeTile(
        2,
        "card_dial",
        0,
        44,
        2,
        `dial:${language}:${Math.round(solarT * 20)}:${focusStep2Pct}:${focusTimer.status}:${dropAlert ? 1 : 0}`,
        {
          kind: "miniDial",
          width: 144,
          height: 144,
          solarProgress01: solarT,
          focusProgress01,
          focusRunning: focusTimer.status === "running",
          dropAlert,
          centerText: sanitizeForGlasses(
            dropAlert ? t.hudDialDrop : focusTimer.status === "running" ? t.hudDialRun : t.hudDialCue
          ),
        }
      )
    );

    const lightLine = circadian
      ? `${getLocalizedPhaseLabel(circadian, language)} (${formatDurationHm(circadian.phaseCountdownMs, language)})`
      : t.syncWaiting;
    const guardLine =
      barometric && barometric.currentHpa !== null
        ? `${barometric.currentHpa.toFixed(1)}hPa (${formatSignedDelta(barometric.delta3h)}/${formatHours(3, language)} ${t.hudPressureStatus[barometric.status]})`
        : "-- hPa";
    const airLine =
      airQuality && airQuality.usAqi !== null
        ? `AQI ${airQuality.usAqi} ${t.hudAqiTier[airQuality.tier]} | PM2.5 ${airQuality.pm25?.toFixed(1) ?? "--"}`
        : "AQI --";
    const modeStr = focusTimer.sessionMode === "break" ? t.hudBreakModeShort : t.hudFocusModeShort;
    const focusLine = `${modeStr} ${timerMMSS} (${formatPresetCycle(focusTimer.presetMinutes, breakMins, language)}) | ${t.hudWaterShort} ${todayEntry.waterCups}/${waterGoalCups}`;

    textBoxes.push({
      containerID: 3,
      containerName: "card_body",
      xPosition: 156,
      yPosition: 42,
      width: 420,
      height: 202,
      zOrderIndex: 3,
      content: truncateUtf8(
        [lightLine, guardLine, airLine, focusLine].join("\n"),
        520,
        true
      ),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 3,
      borderRadius: 6,
      paddingLength: 6,
    });
    footerText = statusBanner || t.hudFooterCard;
    textBoxes.push({
      containerID: 4,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 4,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  } else if (page === 0) {
    // Page 1: Unified Condition (Solar Arc + Hero Countdown + Compact Baro/AQI Pill)
    headerText = `${t.hudHeaderP1} | ${loc} | ${clock}${timerTag ? ` | ${timerTag}` : ""}${staleTag}`;

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 115),
      textColor: 3,
      isEventCapture: 0,
    });

    const solarBucket = circadian
      ? Math.round(
          ((nowMs - circadian.sunriseMs) / Math.max(1, circadian.sunsetMs - circadian.sunriseMs)) * 40
        )
      : -1;
    imageBoxes.push(
      makeTile(
        2,
        "p1_arc",
        0,
        40,
        2,
        `arc:${solarBucket}:${circadian?.cloudCoverPct ?? -1}:${circadian?.sunriseMs ?? 0}:${circadian?.caffeineCutoffMs ?? 0}:${language}`,
        {
          kind: "solarArc",
          width: 288,
          height: 144,
          circadian,
          nowMs,
          cloudLabel: sanitizeForGlasses(t.hudCloudLabel),
          syncingLabel: sanitizeForGlasses(t.hudSolarSyncing),
          cafLabel: circadian
            ? sanitizeForGlasses(
                t.hudArcCafLabel(formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds))
              )
            : undefined,
        }
      )
    );

    const heroTop = circadian ? getLocalizedPhaseLabel(circadian, language) : loc;
    const heroBig = circadian ? formatDurationHm(circadian.phaseCountdownMs, language) : "--";
    const heroSub = circadian
      ? circadian.isPastCaffeineCutoff
        ? t.hudHeroCafAfter
        : t.hudHeroCafBefore(
            formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds),
            formatDurationHm(circadian.caffeineCountdownMs, language)
          )
      : t.syncWaiting;
    imageBoxes.push(
      makeTile(
        3,
        "p1_hero",
        298,
        40,
        3,
        `hero:${heroTop}:${heroBig}:${heroSub}`,
        {
          kind: "heroCountdown",
          width: 278,
          height: 84,
          topLabel: sanitizeForGlasses(heroTop),
          bigText: heroBig,
          subText: sanitizeForGlasses(heroSub),
          accentLevel:
            circadian?.phase === "MORNING_LIGHT" || circadian?.phase === "DEEP_WORK_PEAK" ? 15 : 11,
        }
      )
    );

    const baroBadge = barometric ? t.hudPressureStatus[barometric.status] : "--";
    const aqiTier = airQuality ? t.hudAqiTier[airQuality.tier] : "--";
    const pillCue = barometric ? t.hudPressureCue[barometric.status] : t.syncWaiting;
    const pillKey = `pill:${barometric?.currentHpa ?? -1}:${barometric?.delta3h ?? -1}:${barometric?.status ?? "x"}:${airQuality?.usAqi ?? -1}:${airQuality?.pm25 ?? -1}:${language}`;
    imageBoxes.push(
      makeTile(4, "p1_baro_pill", 298, 132, 4, pillKey, {
        kind: "compactBaroAqiPill",
        width: 278,
        height: 104,
        baro: barometric,
        air: airQuality,
        baroBadgeText: sanitizeForGlasses(baroBadge),
        aqiTierText: sanitizeForGlasses(aqiTier),
        cueText: sanitizeForGlasses(pillCue),
      })
    );

    const subText = circadian
      ? circadian.isPostSunsetWindDown
        ? `${t.hudEveningCueLine1}\n${t.hudEveningCueLine2(formatLocalClock(circadian.nextSunriseMs, circadian.utcOffsetSeconds))}`
        : circadian.isPreSunrise
          ? `${t.hudPreDawnCueLine1}\n${t.hudPreDawnCueLine2(formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds), circadian.recommendedLightMinutes)}`
          : `${t.hudOutLight(circadian.recommendedLightMinutes)} | UV ${circadian.uvIndex.toFixed(1)}\n${t.hudPeakShort} ${formatLocalClock(circadian.morningEndMs, circadian.utcOffsetSeconds)}-${formatLocalClock(circadian.deepWorkEndMs, circadian.utcOffsetSeconds)}`
      : t.syncWaiting;
    textBoxes.push({
      containerID: 5,
      containerName: "p1_sub",
      xPosition: 0,
      yPosition: 188,
      width: 288,
      height: 58,
      zOrderIndex: 5,
      content: truncateUtf8(subText, 180, true),
      textColor: 2,
      isEventCapture: 0,
    });

    footerText = statusBanner || t.hudFooterP1;
    textBoxes.push({
      containerID: 6,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 6,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 1,
    });
  } else if (page === 1) {
    // Page 2: Focus & Auto-Break
    headerText = `${t.hudHeaderP2(focusTimer.completedFocusMinutesToday)} | ${clock}`;

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 115),
      textColor: 3,
      isEventCapture: 0,
    });

    const isBreak = focusTimer.sessionMode === "break";
    const offHead = !isWearing && Boolean(focusTimer.pausedByRemove);
    const ringCenter =
      focusTimer.status === "idle"
        ? formatMinutes(focusTimer.presetMinutes, language)
        : `${Math.round(focusProgress01 * 100)}%`;
    const ringSub = offHead
      ? t.hudWearingOff
      : isBreak
        ? focusTimer.status === "paused"
          ? t.hudRingBreakPausedLabel
          : t.hudRingBreakLabel(breakMins)
        : focusTimer.status === "paused"
          ? t.hudRingPausedLabel
          : t.hudRingFocusLabel(focusTimer.presetMinutes);

    imageBoxes.push(
      makeTile(
        2,
        "p2_ring",
        8,
        42,
        2,
        `ring:${language}:${focusTimer.sessionMode}:${focusTimer.presetMinutes}:${focusTimer.status}:${focusStep2Pct}:${offHead ? 1 : 0}`,
        {
          kind: "focusRing",
          width: 160,
          height: 144,
          progress01: focusProgress01,
          centerLabel: ringCenter,
          subLabel: sanitizeForGlasses(ringSub),
          status: focusTimer.status,
          sessionMode: focusTimer.sessionMode,
          offHead,
        }
      )
    );

    const cycleStrip = ([25, 50, 90] as const)
      .map((m) => {
        const b = getBreakMinutesForPreset(m);
        return m === focusTimer.presetMinutes ? `[${m}/${b}]` : `${m}/${b}`;
      })
      .join(" ");

    const bodyLines = isBreak
      ? [
          `${timerMMSS}  [${t.hudAutoBreakLabel(breakMins)}]`,
          t.hudBreakCueLine1,
          t.hudBreakCueLine2,
          t.hudDoneSummary(focusTimer.completedCountToday, focusTimer.completedFocusMinutesToday),
        ]
      : [
          `${timerMMSS}  ${cycleStrip}`,
          t.hudFocusAutoBreakHint(breakMins),
          t.hudDoneSummary(focusTimer.completedCountToday, focusTimer.completedFocusMinutesToday),
          offHead
            ? t.hudWearingOff
            : imuActive
              ? t.hudImuActive
              : `${t.hudWaterShort} ${todayEntry.waterCups}/${waterGoalCups} | ${t.hudStreakShort(checkInStore.streak)}`,
        ];

    textBoxes.push({
      containerID: 3,
      containerName: "p2_body",
      xPosition: 180,
      yPosition: 42,
      width: 392,
      height: 198,
      zOrderIndex: 3,
      content: truncateUtf8(bodyLines.join("\n"), 440, true),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: isBreak ? 4 : 3,
      borderRadius: 6,
      paddingLength: 6,
    });

    const metaLines: string[] = [
      formatPresetCycle(focusTimer.presetMinutes, breakMins, language),
      offHead ? t.hudWearingOff : imuActive ? t.hudImuActive : `${t.hudP2LogLabel} ${checkedCount}/3`,
    ];
    textBoxes.push({
      containerID: 4,
      containerName: "p2_meta",
      xPosition: 8,
      yPosition: 188,
      width: 164,
      height: 60,
      zOrderIndex: 4,
      content: truncateUtf8(metaLines.join("\n"), 120, true),
      textColor: 2,
      isEventCapture: 0,
    });

    const p2DefaultFooter =
      focusTimer.status === "idle" && focusTimer.sessionMode === "focus"
        ? t.hudFooterP2Idle
        : focusTimer.status === "running"
          ? t.hudFooterP2Running
          : t.hudFooterP2Paused;
    footerText = statusBanner || p2DefaultFooter;
    textBoxes.push({
      containerID: 5,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 5,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  } else if (page === 2) {
    // Page 3/4: Independent 60s 4-4-6 Breathing Pacer (Q1/Q2/Q3 Option A)
    headerText = `${t.hudHeaderBreathe60} | ${clock}`;
    const snap = getBreathe60Snapshot(breathe60, nowMs);
    const visualPhase: "inhale" | "hold" | "exhale" | "paused" | "completed" =
      snap.status === "completed"
        ? "completed"
        : snap.status === "paused"
          ? "paused"
          : snap.status === "inactive"
            ? "inhale"
            : snap.phase;
    const phaseLabel =
      snap.status === "completed"
        ? t.breatheStatusLabel.completed
        : snap.phase === "inhale"
          ? t.hudBreatheInhaleShort
          : snap.phase === "hold"
            ? t.hudBreatheHoldShort
            : t.hudBreatheExhaleShort;
    const phaseIcon = snap.phase === "inhale" ? "←" : snap.phase === "hold" ? "◎" : "→";

    const isCjk = language === "ja" || language === "zh" || language === "ko";
    const sp = isCjk ? "" : " ";
    const inh = `← ${t.hudBreatheInhaleShort}${sp}${formatSeconds(4, language)}`;
    const hld = `◎ ${t.hudBreatheHoldShort}${sp}${formatSeconds(4, language)}`;
    const exh = `→ ${t.hudBreatheExhaleShort}${sp}${formatSeconds(6, language)}`;
    const rhythmLine =
      snap.status === "completed"
        ? t.hudBreatheDone
        : snap.phase === "inhale"
          ? `[${inh}] · ${hld} · ${exh}`
          : snap.phase === "hold"
            ? `${inh} · [${hld}] · ${exh}`
            : `${inh} · ${hld} · [${exh}]`;

    const totalMMSS = formatCountdownMMSS(snap.totalRemainingMs);
    const overallLine = t.hudBreatheOverall(totalMMSS, snap.cycleNumber, snap.totalCycles);
    const phaseSubLine = t.hudBreathePhaseSub(
      phaseIcon,
      snap.phase,
      formatSeconds(snap.phaseSecondsLeft, language),
      snap.status
    );

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 110),
      textColor: 3,
      isEventCapture: 0,
    });

    // Pure phase-keyed BLE dedup: NO per-second suffix -> uploads ONLY on page entry or phase switch!
    imageBoxes.push(
      makeTile(2, "br_ring", 8, 44, 2, `br60:v040:${visualPhase}`, {
        kind: "breatheRing",
        width: 160,
        height: 144,
        phase: snap.phase,
        status: snap.status,
        phase01: snap.ringFactor01,
        phaseSecondsLeft: snap.phaseSecondsLeft,
        label: sanitizeForGlasses(phaseLabel),
        subLabel: "",
      })
    );

    textBoxes.push({
      containerID: 3,
      containerName: "br_text",
      xPosition: 180,
      yPosition: 44,
      width: 392,
      height: 196,
      zOrderIndex: 3,
      content: truncateUtf8(
        [
          rhythmLine,
          overallLine,
          snap.status === "completed" ? t.hudBreatheDone : t.hudBreatheCalmCue,
        ].join("\n\n"),
        360,
        true
      ),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 3,
      borderRadius: 6,
      paddingLength: 6,
    });

    // Bottom-left TextContainer: current-phase icon + remaining phase seconds ONLY (zero duplicate timer!)
    textBoxes.push({
      containerID: 4,
      containerName: "br_sub",
      xPosition: 8,
      yPosition: 194,
      width: 160,
      height: 46,
      zOrderIndex: 4,
      content: truncateUtf8(phaseSubLine, 80),
      textColor: 3,
      isEventCapture: 0,
    });

    const p3BreatheFooter =
      snap.status === "running"
        ? t.hudFooterBreatheRunning
        : snap.status === "paused"
          ? t.hudFooterBreathePaused
          : t.hudFooterBreatheIdle;
    footerText = statusBanner || p3BreatheFooter;
    textBoxes.push({
      containerID: 5,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 5,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  } else {
    // Page 4/4: Daily Actions (JS-managed TextContainer virtual list + Vertical Rhythm Progress + Hydration)
    // v0.4.1: Zero rebuildPageContainer on cursor moves/taps/undos; cursor preserved + [Hold] row cancel + [Up/Down] boundary page nav
    headerText = `${t.hudHeaderP3(checkInStore.streak)} | ${clock}`;

    textBoxes.push({
      containerID: 1,
      containerName: "hdr",
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 34,
      zOrderIndex: 1,
      content: truncateUtf8(headerText, 115),
      textColor: 3,
      isEventCapture: 0,
    });

    const nodeLabels: [string, string, string] = [
      sanitizeForGlasses(t.hudConstNode1),
      sanitizeForGlasses(t.hudConstNode2),
      sanitizeForGlasses(t.hudConstNode3),
    ];
    imageBoxes.push(
      makeTile(
        2,
        "p3_const_water",
        8,
        44,
        2,
        `cw:${todayEntry.morningDaylight ? 1 : 0}${todayEntry.caffeineCutoff ? 1 : 0}${todayEntry.focusBlock ? 1 : 0}:${todayEntry.waterCups}/${waterGoalCups}:${language}`,
        {
          kind: "verticalConstellationWater",
          width: 156,
          height: 144,
          entry: todayEntry,
          nodeLabels,
          waterLabel: sanitizeForGlasses(t.hudWaterShort),
          waterCups: todayEntry.waterCups,
          waterGoal: waterGoalCups,
        }
      )
    );

    const p3SubLines = [
      `${t.hudConstellationLabel} ${checkedCount}/3`,
      timerTag ? timerTag : t.hudStreakShort(checkInStore.streak),
    ];
    textBoxes.push({
      containerID: 3,
      containerName: "p3_sub",
      xPosition: 8,
      yPosition: 190,
      width: 160,
      height: 58,
      zOrderIndex: 3,
      content: truncateUtf8(p3SubLines.join("\n"), 100, true),
      textColor: 2,
      isEventCapture: 0,
    });

    const cutoffClock = circadian
      ? formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds)
      : undefined;
    const isPastWindow = Boolean(circadian?.isPastCaffeineCutoff);
    const afterWindowCups =
      todayEntry.caffeineAfterCutoffCups > 0
        ? todayEntry.caffeineAfterCutoffCups
        : isPastWindow && todayEntry.caffeineCups > 0 && !todayEntry.caffeineCutoff
          ? todayEntry.caffeineCups
          : 0;
    const activeRow = Math.max(0, Math.min(4, Math.floor(input.selectedActionRow ?? 0)));
    const actionRows = [
      t.listRowDaylight(todayEntry.morningDaylight),
      t.listRowCaffeine(todayEntry.caffeineCutoff, cutoffClock),
      t.listRowFocus(todayEntry.focusBlock),
      t.listRowWater(todayEntry.waterCups, waterGoalCups),
      t.listRowCoffee(todayEntry.caffeineCups, isPastWindow, afterWindowCups),
    ].map((row, idx) => `${idx === activeRow ? "> " : "  "}${truncateUtf8(row, 58)}`);

    textBoxes.push({
      containerID: 4,
      containerName: "p4_actions",
      xPosition: 180,
      yPosition: 44,
      width: 392,
      height: 204,
      zOrderIndex: 4,
      content: actionRows.join("\n"),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 5,
      borderRadius: 8,
      paddingLength: 8,
    });

    footerText = statusBanner || t.hudFooterP3;
    textBoxes.push({
      containerID: 5,
      containerName: "foot",
      xPosition: 0,
      yPosition: 252,
      width: 576,
      height: 34,
      zOrderIndex: 5,
      content: truncateUtf8(footerText, 110),
      textColor: statusBanner ? 3 : 1,
      isEventCapture: 0,
    });
  }

  const menuItems = buildMenuForState(
    language,
    overlay,
    page,
    focusTimer.status === "running",
    focusTimer.sessionMode
  );
  const menuSig = menuItems.map((m) => `${m.itemID}:${m.itemName}`).join("|");
  const listSig = listBoxes.map((lb) => `${lb.containerID}:${lb.itemNames.join("||")}`).join(";");
  // IMPORTANT: layoutKey intentionally excludes clock & running timer text so background ticks
  // only invoke textContainerUpgrade and NEVER call rebuildPageContainer (protecting Page 3 cursor!).
  const layoutKey = `${overlay}:${overlay === "none" ? page : overlay}:${language}:${menuSig}:${listSig}`;
  const textSig = textBoxes.map((b) => `${b.containerID}:${b.textColor}:${b.content}`).join("\n");
  const imgSig = imageBoxes.map((b) => `${b.containerID}:${b.renderKey}`).join("|");

  return {
    layoutKey,
    page,
    overlay,
    language,
    containerTotalNum: textBoxes.length + imageBoxes.length + listBoxes.length,
    textBoxes,
    imageBoxes,
    listBoxes,
    menuItems,
    header: textBoxes[0]?.content ?? "",
    footer: textBoxes[textBoxes.length - 1]?.content ?? "",
    frameSignature: `${layoutKey}\n${textSig}\n${imgSig}`,
  };
}
