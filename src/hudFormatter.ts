import { formatDurationCompact, formatLocalClock } from "./circadian";
import {
  countCheckedItems,
  formatCountdownMMSS,
  getRemainingMs,
  getTodayEntry,
  toLocalDateKey,
} from "./focusCheckin";
import { renderOpticalTilePng, type OpticalGraphicSpec } from "./g2Canvas";
import { getStrings } from "./i18n";
import { getEyeRestRemainingMs } from "./postureCue";
import { formatSignedDelta } from "./pressureAir";
import type {
  ActiveLocation,
  AirQualitySnapshot,
  BarometricSnapshot,
  BreatheOverlayState,
  CircadianSnapshot,
  DailyCheckInStore,
  FocusTimerState,
  HudOverlayMode,
  HudPage,
  LanguageCode,
  PostureCueState,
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
  OPEN_BREATHE: 10,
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

export interface HudRenderFrame {
  layoutKey: string;
  page: HudPage;
  overlay: HudOverlayMode;
  language: LanguageCode;
  containerTotalNum: number;
  textBoxes: HudTextBoxSpec[];
  imageBoxes: HudImageBoxSpec[];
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
  breathe: BreatheOverlayState;
  postureCue: PostureCueState;
  imuActive: boolean;
  isWearing: boolean;
  fetchedAtMs: number | null;
  isOffline: boolean;
  statusBanner: string;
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
  timerRunning: boolean
): HudMenuItemSpec[] {
  const t = getStrings(language);
  const raw: HudMenuItemSpec[] =
    overlay !== "none"
      ? [
          { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuBackExpanded },
          {
            itemID: MENU_IDS.TOGGLE_TIMER,
            itemName: timerRunning ? t.menuPauseFocus : t.menuStartFocus,
          },
          { itemID: MENU_IDS.REFRESH_DATA, itemName: t.menuRefresh },
        ]
      : page === 0
        ? [
            { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard },
            { itemID: MENU_IDS.TOGGLE_DAYLIGHT, itemName: t.menuDaylight },
            { itemID: MENU_IDS.TOGGLE_CAFFEINE, itemName: t.menuCaffeine },
            { itemID: MENU_IDS.OPEN_BREATHE, itemName: t.menuBreathe },
            { itemID: MENU_IDS.REFRESH_DATA, itemName: t.menuRefresh },
          ]
        : page === 1
          ? [
              { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard },
              { itemID: MENU_IDS.OPEN_FOCUS_PAGE, itemName: t.menuGoFocus },
              { itemID: MENU_IDS.OPEN_BREATHE, itemName: t.menuBreathe },
              { itemID: MENU_IDS.REFRESH_DATA, itemName: t.menuRefresh },
            ]
          : [
              {
                itemID: MENU_IDS.TOGGLE_TIMER,
                itemName: timerRunning ? t.menuPauseFocus : t.menuStartFocus,
              },
              { itemID: MENU_IDS.NEXT_PRESET, itemName: t.menuNextPreset },
              { itemID: MENU_IDS.RESET_TIMER, itemName: t.menuResetTimer },
              { itemID: MENU_IDS.TOGGLE_DAYLIGHT, itemName: t.menuDaylight },
              { itemID: MENU_IDS.TOGGLE_CAFFEINE, itemName: t.menuCaffeine },
              { itemID: MENU_IDS.TOGGLE_FOCUS_CHECK, itemName: t.menuFocusDone },
              { itemID: MENU_IDS.OPEN_BREATHE, itemName: t.menuBreathe },
              { itemID: MENU_IDS.TOGGLE_VIEW_MODE, itemName: t.menuSummaryCard },
            ];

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

function computeBreatheCycle(elapsedMs: number): {
  stage: "inhale" | "hold" | "exhale";
  phase01: number;
  bucket: number;
} {
  // 12s box-calm breathing cycle: 4s inhale, 2s hold, 6s exhale
  const cycleMs = 12_000;
  const pos = Math.max(0, elapsedMs) % cycleMs;
  if (pos < 4_000) {
    const p = pos / 4_000;
    return { stage: "inhale", phase01: p, bucket: Math.round(p * 8) };
  }
  if (pos < 6_000) {
    return { stage: "hold", phase01: 1, bucket: 9 };
  }
  const p = 1 - (pos - 6_000) / 6_000;
  return { stage: "exhale", phase01: p, bucket: 10 + Math.round((1 - p) * 10) };
}

/**
 * Build the complete SDK 0.0.16 multi-container optical instrument HUD frame.
 * Every container receives an explicit unique zOrderIndex, bounded image dimensions (20..288 x 20..144),
 * 5-step textColor hierarchy (1..4), and exactly one isEventCapture=1 text container.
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
    breathe,
    postureCue,
    imuActive,
    isWearing,
    fetchedAtMs,
    isOffline,
    statusBanner,
  } = input;

  const t = getStrings(language);
  const clock = formatClock(nowMs, circadian?.utcOffsetSeconds);
  const loc = truncateUtf8(location.label, 14);
  const todayKey = toLocalDateKey(nowMs);
  const todayEntry = getTodayEntry(checkInStore, todayKey);
  const checkedCount = countCheckedItems(todayEntry);
  const remainingMs = getRemainingMs(focusTimer, nowMs);
  const totalSpanMs = Math.max(1, focusTimer.presetMinutes * 60_000);
  const focusProgress01 =
    focusTimer.status === "completed"
      ? 1
      : focusTimer.status === "idle"
        ? 0
        : Math.max(0, Math.min(1, 1 - remainingMs / totalSpanMs));
  // Quantize Focus Ring image updates to 2% steps (50 buckets) so 1s text ticks avoid BLE churn
  const focusStep2Pct = Math.floor(focusProgress01 * 50);
  const timerMMSS = formatCountdownMMSS(remainingMs);
  const timerTag =
    focusTimer.status === "running"
      ? `F:${timerMMSS}`
      : focusTimer.status === "paused"
        ? `P:${timerMMSS}`
        : "";
  const staleTag =
    isOffline || (fetchedAtMs !== null && nowMs - fetchedAtMs > 25 * 60_000) ? " [CACHED]" : "";
  const streakUnit = language === "ja" ? "日" : language === "zh" ? "天" : language === "ko" ? "일" : "d";

  const textBoxes: HudTextBoxSpec[] = [];
  const imageBoxes: HudImageBoxSpec[] = [];
  let headerText = "";
  let footerText = "";

  if (overlay === "breathe") {
    headerText = `${t.hudHeaderBreathe} | ${clock}`;
    const cycle = computeBreatheCycle(nowMs - breathe.startedAtMs);
    const stageHeadline =
      cycle.stage === "inhale"
        ? t.hudBreatheInhale
        : cycle.stage === "hold"
          ? t.hudBreatheHold
          : t.hudBreatheExhale;
    const ringLabel =
      cycle.stage === "inhale" ? "IN" : cycle.stage === "hold" ? "HOLD" : "OUT";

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
      makeTile(2, "br_ring", 16, 48, 2, `br:${cycle.stage}:${cycle.bucket}`, {
        kind: "breatheRing",
        width: 240,
        height: 144,
        phase01: cycle.phase01,
        label: ringLabel,
      })
    );
    textBoxes.push({
      containerID: 3,
      containerName: "br_text",
      xPosition: 272,
      yPosition: 52,
      width: 296,
      height: 168,
      zOrderIndex: 3,
      content: truncateUtf8(`${stageHeadline}\n\n${t.hudBreatheSub}`, 240, true),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 5,
      borderRadius: 8,
      paddingLength: 8,
    });
    footerText = statusBanner || t.hudFooterBreathe;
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
  } else if (overlay === "eyeRest") {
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
      makeTile(2, "eye_img", 16, 48, 2, `eye:${secLeft}`, {
        kind: "eyeRest",
        width: 240,
        height: 144,
        progress01,
        secondsLeft: secLeft,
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
      borderColor: 5,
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
        `dial:${Math.round(solarT * 20)}:${focusStep2Pct}:${focusTimer.status}:${dropAlert ? 1 : 0}`,
        {
          kind: "miniDial",
          width: 144,
          height: 144,
          solarProgress01: solarT,
          focusProgress01,
          focusRunning: focusTimer.status === "running",
          dropAlert,
        }
      )
    );

    const lightLine = circadian
      ? `${getLocalizedPhaseLabel(circadian, language)} (${formatDurationCompact(circadian.phaseCountdownMs)})`
      : "Syncing...";
    const guardLine =
      barometric && barometric.currentHpa !== null
        ? `${barometric.currentHpa.toFixed(1)}hPa (${formatSignedDelta(barometric.delta3h)}/3h ${t.hudPressureStatus[barometric.status]})`
        : "-- hPa";
    const airLine =
      airQuality && airQuality.usAqi !== null
        ? `AQI ${airQuality.usAqi} ${t.hudAqiTier[airQuality.tier]} | PM2.5 ${airQuality.pm25?.toFixed(1) ?? "--"}`
        : "AQI --";
    const focusLine = `FOCUS ${timerMMSS} (${focusTimer.presetMinutes}m) | ${checkedCount}/3 (${checkInStore.streak}${streakUnit})`;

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
      borderColor: 5,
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
    // Page 1: Circadian Cue — Left 288x144 Solar Horizon Arc + Right Hero Countdown + Framed Details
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
        `arc:${solarBucket}:${circadian?.cloudCoverPct ?? -1}:${circadian?.sunriseMs ?? 0}:${circadian?.caffeineCutoffMs ?? 0}`,
        {
          kind: "solarArc",
          width: 288,
          height: 144,
          circadian,
          nowMs,
        }
      )
    );

    const heroBig = circadian ? formatDurationCompact(circadian.phaseCountdownMs) : "--";
    const heroSub = circadian
      ? `${t.hudOutLight(circadian.recommendedLightMinutes)} | UV ${circadian.uvIndex.toFixed(1)}`
      : location.label;
    imageBoxes.push(
      makeTile(
        3,
        "p1_hero",
        298,
        40,
        3,
        `hero:${heroBig}:${heroSub}`,
        {
          kind: "heroCountdown",
          width: 278,
          height: 66,
          bigText: heroBig,
          subText: sanitizeForGlasses(heroSub),
          accentLevel: circadian?.phase === "MORNING_LIGHT" || circadian?.phase === "DEEP_WORK_PEAK" ? 15 : 11,
        }
      )
    );

    const infoBody = circadian
      ? [
          `${getLocalizedPhaseLabel(circadian, language)}`,
          `${t.hudPeakShort}: ${formatLocalClock(circadian.morningEndMs, circadian.utcOffsetSeconds)}-${formatLocalClock(circadian.deepWorkEndMs, circadian.utcOffsetSeconds)}`,
          `${t.hudCafShort}: ${
            circadian.isPastCaffeineCutoff
              ? t.hudCafPast
              : `${formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds)} (${formatDurationCompact(circadian.caffeineCountdownMs)})`
          }`,
        ].join("\n")
      : `Open-Meteo\n${location.label}`;

    textBoxes.push({
      containerID: 4,
      containerName: "p1_info",
      xPosition: 298,
      yPosition: 112,
      width: 278,
      height: 132,
      zOrderIndex: 4,
      content: truncateUtf8(infoBody, 420, true),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 5,
      borderRadius: 6,
      paddingLength: 6,
    });

    const subText = circadian
      ? `${t.hudCloudLabel} ${circadian.cloudCoverPct}% | UV ${circadian.uvIndex.toFixed(1)}\n${t.hudRiseShort} ${formatLocalClock(circadian.sunriseMs, circadian.utcOffsetSeconds)} / ${t.hudSetShort} ${formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds)}`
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

    footerText = statusBanner || t.hudFooterP1P2;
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
      isEventCapture: 0,
    });
  } else if (page === 1) {
    // Page 2: Pressure & Air Guard — Left 288x144 12h Baro Sparkline + Right 240x144 US AQI Radial Meter
    headerText = `${t.hudHeaderP2} | ${loc} | ${clock}${staleTag}`;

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
      ? `baro:${barometric.currentHpa}:${barometric.delta3h}:${barometric.delta6h}:${barometric.pressureHistory12h.join(",")}`
      : "baro:empty";
    imageBoxes.push(
      makeTile(2, "p2_baro", 0, 38, 2, baroKey, {
        kind: "baroSparkline",
        width: 288,
        height: 144,
        baro: barometric,
      })
    );

    const tierText = airQuality ? t.hudAqiTier[airQuality.tier] : "N/A";
    const aqiKey = `aqi:${airQuality?.usAqi ?? -1}:${airQuality?.pm25 ?? -1}:${tierText}`;
    imageBoxes.push(
      makeTile(3, "p2_aqi", 336, 38, 3, aqiKey, {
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
      containerName: "p2_cue",
      xPosition: 0,
      yPosition: 186,
      width: 576,
      height: 64,
      zOrderIndex: 4,
      content: truncateUtf8(`[${statusBadge}] ${cueLine}\n${t.hudInfoOnlyShort}`, 260, true),
      textColor: 3,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: barometric?.status === "DROP_ALERT" ? 6 : 4,
      borderRadius: 6,
      paddingLength: 2,
    });

    footerText = statusBanner || t.hudFooterP1P2;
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
    // Page 3: Focus & Rhythm — Left 160x144 Progress Ring + Right 288x64 Constellation + Live Timer & Check-ins
    headerText = `${t.hudHeaderP3} | ${checkInStore.streak}${streakUnit} | ${clock}`;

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

    const offHead = !isWearing && Boolean(focusTimer.pausedByRemove);
    const ringCenter =
      focusTimer.status === "idle"
        ? `${focusTimer.presetMinutes}m`
        : `${Math.round(focusProgress01 * 100)}%`;
    const ringSub = offHead
      ? "OFF-HEAD"
      : focusTimer.status === "running"
        ? "RUN"
        : focusTimer.status === "paused"
          ? "PAUSE"
          : focusTimer.status === "completed"
            ? "DONE"
            : "READY";

    imageBoxes.push(
      makeTile(
        2,
        "p3_ring",
        8,
        42,
        2,
        `ring:${focusTimer.presetMinutes}:${focusTimer.status}:${focusStep2Pct}:${offHead ? 1 : 0}`,
        {
          kind: "focusRing",
          width: 160,
          height: 144,
          progress01: focusProgress01,
          centerLabel: ringCenter,
          subLabel: ringSub,
          status: focusTimer.status,
          offHead,
        }
      )
    );

    imageBoxes.push(
      makeTile(
        3,
        "p3_const",
        184,
        42,
        3,
        `const:${todayEntry.morningDaylight ? 1 : 0}${todayEntry.caffeineCutoff ? 1 : 0}${todayEntry.focusBlock ? 1 : 0}:${checkInStore.streak}:${streakUnit}`,
        {
          kind: "constellation",
          width: 288,
          height: 64,
          entry: todayEntry,
          streak: checkInStore.streak,
          streakUnit: sanitizeForGlasses(streakUnit),
        }
      )
    );

    const presetRow = ([25, 50, 90] as const)
      .map((m) => (m === focusTimer.presetMinutes ? `[${m}m]` : `${m}m`))
      .join(" ");
    const c1 = todayEntry.morningDaylight ? "[x]" : "[ ]";
    const c2 = todayEntry.caffeineCutoff ? "[x]" : "[ ]";
    const c3 = todayEntry.focusBlock ? "[x]" : "[ ]";

    textBoxes.push({
      containerID: 4,
      containerName: "p3_body",
      xPosition: 184,
      yPosition: 112,
      width: 388,
      height: 132,
      zOrderIndex: 4,
      content: truncateUtf8(
        [
          `${timerMMSS}  ${presetRow}`,
          `${c1} ${t.hudChkDaylight}   ${c2} ${t.hudChkCaffeine}`,
          `${c3} ${t.hudChkFocus} (${checkedCount}/3)`,
        ].join("\n"),
        420,
        true
      ),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: 5,
      borderRadius: 6,
      paddingLength: 6,
    });

    const metaLines: string[] = [t.hudDoneToday(focusTimer.completedCountToday)];
    if (offHead) metaLines.push(t.hudWearingOff);
    else if (imuActive) metaLines.push(t.hudImuActive);
    textBoxes.push({
      containerID: 5,
      containerName: "p3_meta",
      xPosition: 8,
      yPosition: 192,
      width: 164,
      height: 52,
      zOrderIndex: 5,
      content: truncateUtf8(metaLines.join("\n"), 120, true),
      textColor: 2,
      isEventCapture: 0,
    });

    footerText = statusBanner || t.hudFooterP3;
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
      isEventCapture: 0,
    });
  }

  const menuItems = buildMenuForState(language, overlay, page, focusTimer.status === "running");
  const menuSig = menuItems.map((m) => `${m.itemID}:${m.itemName}`).join("|");
  const layoutKey = `${overlay}:${overlay === "none" ? page : overlay}:${language}:${menuSig}`;
  const textSig = textBoxes.map((b) => `${b.containerID}:${b.textColor}:${b.content}`).join("\n");
  const imgSig = imageBoxes.map((b) => `${b.containerID}:${b.renderKey}`).join("|");

  return {
    layoutKey,
    page,
    overlay,
    language,
    containerTotalNum: textBoxes.length + imageBoxes.length,
    textBoxes,
    imageBoxes,
    menuItems,
    header: textBoxes[0]?.content ?? "",
    footer: textBoxes[textBoxes.length - 1]?.content ?? "",
    frameSignature: `${layoutKey}\n${textSig}\n${imgSig}`,
  };
}
