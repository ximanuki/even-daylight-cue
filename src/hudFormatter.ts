import { getBreathe60Snapshot } from "./breathe60";
import { getLocalizedLocationLabel } from "./cities";
import { formatLocalClock } from "./circadian";
import {
  countCheckedItems,
  formatCountdownMMSS,
  getActiveSessionTotalMs,
  getBreakMinutesForPreset,
  getEffectiveWaterGoal,
  getProjectedEndMs,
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
  EverydayWeatherSnapshot,
  FocusSessionMode,
  FocusTimerState,
  HudOverlayMode,
  HudPage,
  LanguageCode,
  PostureCueState,
} from "./types";

const utf8Encoder = new TextEncoder();

const HUD_CJK_RE = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
const HUD_WIDE_RE = /[WM@%mw]/;
const HUD_NARROW_RE = /[il1.,:/'| !()<>~·-]/;
const HUD_UPPER_RE = /\p{Lu}/u;

/** Conservative LVGL 20px single-line width estimator for G2 HUD text boxes. */
function estimateHudLinePx(line: string): number {
  let w = 0;
  for (const ch of line) {
    if (HUD_CJK_RE.test(ch)) {
      w += 21;
    } else if (HUD_WIDE_RE.test(ch)) {
      w += 13.5;
    } else if (HUD_NARROW_RE.test(ch)) {
      w += 6.5;
    } else if (HUD_UPPER_RE.test(ch)) {
      w += 12;
    } else if (ch >= "0" && ch <= "9") {
      w += 11.2;
    } else {
      w += 10.5;
    }
  }
  return Math.ceil(w);
}

/** Pixel-width-aware single-line trim with "..." so CJK city names like サンフランシスコ stay unclipped. */
function fitHudTextPx(text: string, maxPx: number): string {
  const clean = text.replace(/\r?\n/g, " ").trim();
  if (estimateHudLinePx(clean) <= maxPx) return clean;
  const ell = "...";
  const ellPx = estimateHudLinePx(ell);
  let out = "";
  for (const ch of clean) {
    if (estimateHudLinePx(out + ch) + ellPx > maxPx) break;
    out += ch;
  }
  return `${out.trimEnd()}${ell}`;
}

const COMPACT_WEATHER_WORDS: Partial<Record<LanguageCode, Partial<Record<EverydayWeatherSnapshot["condition"], string>>>> = {
  en: { PARTLY_CLOUDY: "Pt Cld", DRIZZLE: "Driz." },
  ko: { PARTLY_CLOUDY: "구름" },
  de: { CLOUDY: "Wolkig", STORM: "Gewit." },
  fr: { FOG: "Brouill.", CLOUDY: "Couv.", PARTLY_CLOUDY: "Nuag." },
  es: { CLEAR: "Despej.", DRIZZLE: "Lloviz.", STORM: "Torm.", CLOUDY: "Nubl." },
  it: { DRIZZLE: "Piogg.", STORM: "Temp.", PARTLY_CLOUDY: "Nuvol." },
};

function buildP1SubLines(
  weather: EverydayWeatherSnapshot | null,
  circadian: CircadianSnapshot | null,
  isNight: boolean,
  utcOff: number | undefined,
  language: LanguageCode,
  t: ReturnType<typeof getStrings>
): string[] {
  const maxPx = 276;

  // Line 1: UV & Wind (zero "UV" jargon in Japanese) — or Morning Light + UV when active morning phase
  let line1: string;
  if (weather) {
    const uvWind = t.hudUvWindShort(t.uvTierLabel[weather.uvTier], t.windTierLabel[weather.windTier]);
    if (circadian && !isNight && circadian.phase === "MORNING_LIGHT") {
      const uvOnly =
        language === "ja"
          ? `紫外線${t.uvTierLabel[weather.uvTier]}`
          : language === "zh"
            ? `紫外线${t.uvTierLabel[weather.uvTier]}`
            : language === "ko"
              ? `자외선 ${t.uvTierLabel[weather.uvTier]}`
              : `UV ${t.uvTierLabel[weather.uvTier]}`;
      const morningCand = `${t.hudOutLight(circadian.recommendedLightMinutes)} · ${uvOnly}`;
      line1 = estimateHudLinePx(morningCand) <= maxPx ? morningCand : uvWind;
    } else {
      line1 = uvWind;
    }
  } else if (circadian) {
    if (isNight) {
      line1 = circadian.isPreSunrise ? t.hudPreDawnCueLine1 : t.hudEveningCueLine1;
    } else {
      const uvVal = circadian.uvIndex !== null ? circadian.uvIndex.toFixed(1) : "--";
      const uvLabel =
        language === "ja"
          ? `紫外線 ${uvVal}`
          : language === "zh"
            ? `紫外线 ${uvVal}`
            : language === "ko"
              ? `자외선 ${uvVal}`
              : `UV ${uvVal}`;
      const cand = `${t.hudOutLight(circadian.recommendedLightMinutes)} · ${uvLabel}`;
      line1 = estimateHudLinePx(cand) <= maxPx ? cand : uvLabel;
    }
  } else {
    return [fitHudTextPx(t.syncWaiting, maxPx)];
  }

  // Line 2: Next light / sleep milestone
  let line2 = "";
  if (circadian) {
    if (circadian.isPostSunsetWindDown) {
      const nextRiseClk = formatClock(circadian.nextSunriseMs, utcOff);
      const cand = t.hudSubNightLine(nextRiseClk);
      line2 = estimateHudLinePx(cand) <= maxPx ? cand : `${t.hudRiseShort} ${nextRiseClk}`;
    } else if (circadian.isPreSunrise) {
      const riseClk = formatClock(circadian.sunriseMs, utcOff);
      const cand = t.hudSubNightLine(riseClk);
      line2 = estimateHudLinePx(cand) <= maxPx ? cand : `${t.hudRiseShort} ${riseClk}`;
    } else {
      const setClk = formatClock(circadian.sunsetMs, utcOff);
      const dur = formatDurationHm(circadian.solarCountdownMs, language);
      const cand = t.hudSubDayLine(setClk, dur);
      line2 = estimateHudLinePx(cand) <= maxPx ? cand : `${t.hudSetShort} ${setClk} · ${dur}`;
    }
  }

  const out = [fitHudTextPx(line1, maxPx)];
  if (line2) {
    out.push(fitHudTextPx(line2, maxPx));
  }
  return out;
}

function buildBaroDetailRow(
  lbl: string,
  tStr: string,
  condition: EverydayWeatherSnapshot["condition"],
  rStr: string,
  language: LanguageCode,
  t: ReturnType<typeof getStrings>
): string {
  const maxPx = 266;
  const wFull = t.weatherCondition[condition];
  const full = `${lbl}  ${tStr}  ${wFull}  ${rStr}`;
  if (estimateHudLinePx(full) <= maxPx) return full;

  const wCompact = COMPACT_WEATHER_WORDS[language]?.[condition] ?? wFull;
  const c1 = `${lbl}  ${tStr}  ${wCompact}  ${rStr}`;
  if (estimateHudLinePx(c1) <= maxPx) return c1;

  const c2 = `${lbl} ${tStr} ${wCompact} ${rStr}`;
  if (estimateHudLinePx(c2) <= maxPx) return c2;

  const lblShort = lbl === "Maint." ? "Maint" : lbl === "Ahora" ? "Ya" : lbl;
  return `${lblShort} ${tStr} ${wCompact} ${rStr}`;
}

function wrapHudLineToTwo(line: string, maxPx: number): string {
  if (estimateHudLinePx(line) <= maxPx) return line;
  const dashIdx = line.indexOf(" - ");
  if (dashIdx > 0) {
    const a = line.slice(0, dashIdx).trim();
    const b = line.slice(dashIdx + 3).trim();
    if (estimateHudLinePx(a) <= maxPx && estimateHudLinePx(b) <= maxPx) {
      return `${a}\n${b}`;
    }
  }
  const jpParenIdx = line.indexOf("（");
  if (jpParenIdx > 0) {
    const a = line.slice(0, jpParenIdx).trim();
    const b = line.slice(jpParenIdx).trim();
    if (estimateHudLinePx(a) <= maxPx && estimateHudLinePx(b) <= maxPx) {
      return `${a}\n${b}`;
    }
  }
  return line;
}

function buildCardWeatherLine(
  weather: EverydayWeatherSnapshot,
  cardPrecipPct: number | null,
  language: LanguageCode,
  t: ReturnType<typeof getStrings>
): string {
  const maxPx = 404;
  const tempC = weather.tempC!;
  const feelsC = weather.feelsLikeC ?? tempC;
  const feelsFull = t.hudFeelsShort(`${feelsC}°`);
  const fullWeather = t.weatherCondition[weather.condition];
  const shortWeather = COMPACT_WEATHER_WORDS[language]?.[weather.condition] ?? fullWeather;
  const rainFull = t.hudRainShort(cardPrecipPct, weather.umbrellaNeeded);

  const lineFull = `${tempC}°C (${feelsFull}) ${fullWeather} · ${rainFull}`;
  if (estimateHudLinePx(lineFull) <= maxPx) return lineFull;

  const rainBare =
    !weather.umbrellaNeeded && cardPrecipPct !== null
      ? rainFull.replace(/\s*\([^)]*\)\s*$/, "")
      : rainFull;

  if (rainBare !== rainFull) {
    const c1 = `${tempC}°C (${feelsFull}) ${fullWeather} · ${rainBare}`;
    if (estimateHudLinePx(c1) <= maxPx) return c1;
    const c2 = `${tempC}°C (${feelsFull}) ${shortWeather} · ${rainBare}`;
    if (estimateHudLinePx(c2) <= maxPx) return c2;
    const c3 = `${tempC}° (${feelsFull}) ${shortWeather} · ${rainBare}`;
    if (estimateHudLinePx(c3) <= maxPx) return c3;
    return `${tempC}° (${feelsC}°) ${shortWeather} · ${rainBare}`;
  }

  const rainTight = rainFull
    .replace("(Parap.)", "(Par.)")
    .replace("(Schirm)", "(Sch.)")
    .replace("Pioggia ", "Piog. ")
    .replace("Lluvia ", "Lluv. ")
    .replace("Regen ", "Reg. ");

  const candidates = [
    `${tempC}°C (${feelsFull}) ${shortWeather} · ${rainFull}`,
    `${tempC}° (${feelsFull}) ${shortWeather} · ${rainFull}`,
    `${tempC}° (${feelsFull}) ${shortWeather} · ${rainTight}`,
    `${tempC}° (${feelsC}°) ${shortWeather} · ${rainTight}`,
  ];
  for (const cand of candidates) {
    if (estimateHudLinePx(cand) <= maxPx) return cand;
  }
  return candidates[candidates.length - 1];
}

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
  weather?: EverydayWeatherSnapshot | null;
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
    weather = null,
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
  const utcOff = weather?.utcOffsetSeconds ?? circadian?.utcOffsetSeconds;
  const clock = formatClock(nowMs, utcOff);
  const loc = fitHudTextPx(getLocalizedLocationLabel(location, language, t.gpsCurrentLabel), 180);
  const todayKey = toLocalDateKey(nowMs);
  const todayEntry = getTodayEntry(checkInStore, todayKey);
  const checkedCount = countCheckedItems(todayEntry);
  const breatheCountToday = todayEntry.breatheCountToday ?? 0;
  const { effectiveGoal: effectiveWaterGoal, dryBonus: isDryAir } = getEffectiveWaterGoal(
    waterGoalCups,
    weather?.humidityPct
  );
  const remainingMs = getRemainingMs(focusTimer, nowMs);
  const projectedEndClock = formatClock(getProjectedEndMs(focusTimer, nowMs), utcOff);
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
    const eyeInfoLines = wrapHudLineToTwo(t.hudInfoOnlyShort, 282);
    textBoxes.push({
      containerID: 3,
      containerName: "eye_text",
      xPosition: 272,
      yPosition: 48,
      width: 296,
      height: 176,
      zOrderIndex: 3,
      content: truncateUtf8(
        `${t.hudEyeRestHeadline}\n${t.hudEyeRestSec(secLeft)}\n${t.hudEyeRestSub}\n${eyeInfoLines}`,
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
    // On-demand 12h Forecast + Pressure Detail (tap toggle from Page 1/4)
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

    const fPts = weather?.hourly12h ?? [];
    const fcKey = `fc12:${language}:${fPts.map((p) => `${p.tempC ?? "x"}/${p.precipProbPct ?? "x"}`).join(",")}:${barometric?.status ?? "x"}`;
    const h6Pt = fPts.find((p) => p.offsetHours === 6) ?? fPts[Math.min(6, Math.max(0, fPts.length - 1))];
    const h12Pt = fPts.find((p) => p.offsetHours === 12) ?? fPts[fPts.length - 1];
    const h6Lbl = h6Pt
      ? t.hudForecastHourLabel(formatClock(h6Pt.timeSec * 1000, utcOff).slice(0, 2))
      : `+${formatHours(6, language)}`;
    const h12Lbl = h12Pt
      ? t.hudForecastHourLabel(formatClock(h12Pt.timeSec * 1000, utcOff).slice(0, 2))
      : `+${formatHours(12, language)}`;

    imageBoxes.push(
      makeTile(2, "bd_forecast", 0, 38, 2, fcKey, {
        kind: "forecast12hChart",
        width: 288,
        height: 144,
        weather,
        baro: barometric,
        nowLabel: sanitizeForGlasses(t.hudForecastNow),
        h6Label: sanitizeForGlasses(h6Lbl),
        h12Label: sanitizeForGlasses(h12Lbl),
        syncingLabel: sanitizeForGlasses(t.hudSparkSyncing),
      })
    );

    // 4 crisp 3-hour forecast rows (Now, +3h, +6h, +9h)
    const rowOffsets = [0, 3, 6, 9];
    const forecastRows =
      fPts.length > 0
        ? rowOffsets.map((off) => {
            const pt = fPts.find((p) => p.offsetHours === off);
            if (!pt) return `${off === 0 ? t.hudForecastNow : `+${formatHours(off, language)}`} --`;
            const lbl =
              off === 0
                ? t.hudForecastNow
                : t.hudForecastHourLabel(formatClock(pt.timeSec * 1000, utcOff).slice(0, 2));
            const tStr = pt.tempC !== null ? `${pt.tempC}°` : "--";
            const rStr = pt.precipProbPct !== null ? `${pt.precipProbPct}%` : "--";
            return buildBaroDetailRow(lbl, tStr, pt.condition, rStr, language, t);
          })
        : [t.syncWaiting];

    textBoxes.push({
      containerID: 3,
      containerName: "bd_rows",
      xPosition: 296,
      yPosition: 38,
      width: 280,
      height: 144,
      zOrderIndex: 3,
      content: truncateUtf8(forecastRows.join("\n"), 260, true),
      textColor: 4,
      isEventCapture: 0,
      borderWidth: 1,
      borderColor: 3,
      borderRadius: 6,
      paddingLength: 6,
    });

    const hiLoStr =
      weather?.todayMaxC != null && weather?.todayMinC != null
        ? t.hudHiLoShort(`${weather.todayMaxC}°`, `${weather.todayMinC}°`)
        : t.hudHiLoShort("--", "--");
    const d3Str = `${formatHours(3, language)} ${formatSignedDelta(barometric?.delta3h ?? null)}`;
    const d6Str = `${formatHours(6, language)} ${formatSignedDelta(barometric?.delta6h ?? null)}`;
    const sunPair = circadian
      ? `${formatClock(circadian.sunriseMs, utcOff)}-${formatClock(circadian.sunsetMs, utcOff)}`
      : "--:--";
    const statusBadge = barometric ? t.hudPressureStatus[barometric.status] : "--";
    const airVerdict = airQuality?.verdict ?? "UNAVAILABLE";

    textBoxes.push({
      containerID: 4,
      containerName: "bd_cue",
      xPosition: 0,
      yPosition: 186,
      width: 576,
      height: 64,
      zOrderIndex: 4,
      content: truncateUtf8(
        `${hiLoStr} · ${sunPair} · [${statusBadge}]\n${t.hudBaroDeltaLabel} ${d3Str} / ${d6Str} · ${t.hudAirLabel} ${t.airVerdict[airVerdict]}`,
        260,
        true
      ),
      textColor: 3,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: barometric?.status === "DROP_ALERT" ? 5 : 3,
      borderRadius: 6,
      paddingLength: 4,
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

    const cardPrecipPct =
      weather && (weather.precipProbNowPct !== null || weather.precipProbMax12hPct !== null)
        ? weather.precipProbNowPct !== null && weather.precipProbMax12hPct !== null
          ? Math.max(weather.precipProbNowPct, weather.precipProbMax12hPct)
          : weather.precipProbMax12hPct ?? weather.precipProbNowPct
        : null;
    const weatherLine =
      weather && weather.tempC !== null
        ? buildCardWeatherLine(weather, cardPrecipPct, language, t)
        : circadian
          ? `${getLocalizedPhaseLabel(circadian, language)} (${formatDurationHm(circadian.phaseCountdownMs, language)})`
          : t.syncWaiting;
    const guardLine =
      barometric && barometric.currentHpa !== null
        ? `${Math.round(barometric.currentHpa)}hPa (${formatSignedDelta(barometric.delta3h)}/${formatHours(3, language)} ${t.hudPressureStatus[barometric.status]})`
        : "-- hPa";
    const airVerdict = airQuality?.verdict ?? "UNAVAILABLE";
    const comfortLine =
      weather && weather.humidityPct !== null
        ? `${t.hudHumidityLine(weather.humidityPct, t.humidityComfort[weather.humidityTier])} · ${t.hudAirLabel} ${t.airVerdict[airVerdict]}`
        : t.hudAirLine(airVerdict);
    const modeStr = focusTimer.sessionMode === "break" ? t.hudBreakModeShort : t.hudFocusModeShort;
    const focusLine = `${modeStr} ${timerMMSS} (${formatPresetCycle(focusTimer.presetMinutes, breakMins, language)}) | ${t.hudWaterShort} ${todayEntry.waterCups}/${effectiveWaterGoal}`;

    textBoxes.push({
      containerID: 3,
      containerName: "card_body",
      xPosition: 156,
      yPosition: 42,
      width: 420,
      height: 202,
      zOrderIndex: 3,
      content: truncateUtf8(
        [weatherLine, guardLine, comfortLine, focusLine].join("\n"),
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
    // Page 1/4: Restored v0.5.1 Borderless Dual-Canvas Refined Optical Hairline with v0.7.0 Everyday Weather & Comfort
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

    const isNight = Boolean(circadian && (circadian.isPreSunrise || circadian.isPostSunsetWindDown));
    const solarBucket = circadian
      ? Math.round(
          ((nowMs - circadian.sunriseMs) / Math.max(1, circadian.sunsetMs - circadian.sunriseMs)) * 40
        )
      : -1;
    const weatherCondition = weather?.condition;
    const topRightHumidity =
      weather && weather.humidityPct !== null
        ? t.hudArcHumidity(weather.humidityPct, weather.humidityTier)
        : circadian
          ? `${t.hudCloudLabel} ${circadian.cloudCoverPct}%`
          : undefined;
    const centerArcLabel = circadian
      ? !isNight
        ? t.hudArcCafLabel(formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds))
        : t.hudArcCountdown(true, formatDurationHm(circadian.solarCountdownMs, language))
      : undefined;

    const arcKey = `arc:${language}:${solarBucket}:${weatherCondition ?? circadian?.cloudCategory ?? "x"}:${topRightHumidity ?? "x"}:${centerArcLabel ?? "x"}:${circadian?.sunriseMs ?? 0}:${circadian?.sunsetMs ?? 0}:${circadian?.isPastCaffeineCutoff ? 1 : 0}`;
    imageBoxes.push(
      makeTile(2, "p1_arc", 0, 40, 2, arcKey, {
        kind: "solarArc",
        width: 288,
        height: 144,
        circadian,
        nowMs,
        cloudLabel: sanitizeForGlasses(t.hudCloudLabel),
        syncingLabel: sanitizeForGlasses(t.hudSolarSyncing),
        weatherCondition,
        topRightLabel: topRightHumidity ? sanitizeForGlasses(topRightHumidity) : undefined,
        centerLabel: centerArcLabel ? sanitizeForGlasses(centerArcLabel) : undefined,
      })
    );

    // Right Upper Optical Band (278x84): Weather Eyebrow + Giant Bold Temp & Feels-like + Rain / Umbrella Pill
    const p1PrecipPct =
      weather && (weather.precipProbNowPct !== null || weather.precipProbMax12hPct !== null)
        ? weather.precipProbNowPct !== null && weather.precipProbMax12hPct !== null
          ? Math.max(weather.precipProbNowPct, weather.precipProbMax12hPct)
          : weather.precipProbMax12hPct ?? weather.precipProbNowPct
        : null;
    const heroEyebrow = weather
      ? t.hudHeroEyebrow(t.weatherCondition[weather.condition], weather.todayMaxC, weather.todayMinC)
      : circadian
        ? getLocalizedPhaseLabel(circadian, language)
        : loc;
    const heroTemp = weather?.tempC != null ? `${weather.tempC}°C` : "--°C";
    const heroFeels =
      weather?.feelsLikeC != null ? t.hudFeelsShort(`${weather.feelsLikeC}°`) : "";
    const umbrellaNeeded = Boolean(weather?.umbrellaNeeded);
    const heroRainText = weather
      ? umbrellaNeeded
        ? t.hudHeroRainPctOnly(p1PrecipPct)
        : t.hudHeroRainCalm(p1PrecipPct)
      : t.syncWaiting;
    const heroUmbrellaBadge = umbrellaNeeded ? sanitizeForGlasses(t.hudUmbrellaPill) : undefined;
    const heroAccentLevel = umbrellaNeeded || !isNight ? 15 : 11;

    const heroKey = `hero:${language}:${heroEyebrow}:${heroTemp}:${heroFeels}:${heroRainText}:${heroUmbrellaBadge ?? ""}:${heroAccentLevel}`;
    imageBoxes.push(
      makeTile(3, "p1_hero", 298, 40, 3, heroKey, {
        kind: "weatherHero",
        width: 278,
        height: 84,
        eyebrowText: sanitizeForGlasses(heroEyebrow),
        tempText: sanitizeForGlasses(heroTemp),
        feelsText: sanitizeForGlasses(heroFeels),
        rainText: sanitizeForGlasses(heroRainText),
        umbrellaBadge: heroUmbrellaBadge,
        accentLevel: heroAccentLevel,
      })
    );

    // Right Lower Optical Band (278x104): Pressure + 3h delta + Safe-Side Air Quality + Non-duplicate Cue
    const airVerdict = airQuality?.verdict ?? "UNAVAILABLE";
    const firstRainHh =
      weather?.firstRainHourSec != null
        ? formatClock(weather.firstRainHourSec * 1000, utcOff).slice(0, 2)
        : null;

    // Strictly non-duplicate everyday cue:
    // - NEVER repeat umbrella-packing instruction when p1_hero already shows inverted [Umbrella] pill.
    // - Prioritize barometric DROP_ALERT hydration/pacing guidance when rain + sharp drop coincide.
    // - NEVER repeat the mask/air warning already shown in Row 2 badge; use indoor-air cue (not focus-timer posture cue).
    let actionTip: string;
    if (barometric?.status === "DROP_ALERT") {
      actionTip = t.hudActionBaroDrop;
    } else if (weather?.umbrellaNeeded) {
      actionTip = t.hudActionRainContext(firstRainHh);
    } else if (barometric?.status === "WATCH") {
      actionTip = t.hudActionBaroDrop;
    } else if (weather?.isDryAir) {
      actionTip = t.hudActionDryAir;
    } else if (!isNight && (weather?.uvTier === "HIGH" || weather?.uvTier === "VERY_HIGH")) {
      actionTip = t.hudActionHighUv;
    } else if (isNight) {
      actionTip = t.hudActionEvening;
    } else if (airVerdict === "HIGH" || airVerdict === "ELEVATED") {
      actionTip = t.hudActionAirIndoorCue;
    } else {
      actionTip = t.hudActionComfort;
    }

    const hpaText =
      barometric?.currentHpa != null ? `${Math.round(barometric.currentHpa)} hPa` : "-- hPa";
    const deltaText =
      barometric?.delta3h == null
        ? ""
        : barometric.delta3h <= -0.5
          ? `↓${formatSignedDelta(barometric.delta3h)}`
          : barometric.delta3h >= 0.5
            ? `↑${formatSignedDelta(barometric.delta3h)}`
            : `→${formatSignedDelta(barometric.delta3h)}`;
    const baroStatusText = barometric ? t.hudPressureStatus[barometric.status] : "--";
    const baroAlert: "alert" | "watch" | "calm" =
      barometric?.status === "DROP_ALERT"
        ? "alert"
        : barometric?.status === "WATCH"
          ? "watch"
          : "calm";
    const airLeftText = `${t.hudAirLabel} ${t.hudAirShortVerdict[airVerdict]}`;
    const airBadgeText = t.hudAirBadge[airVerdict];
    const airAlert: "high" | "elevated" | "calm" =
      airVerdict === "HIGH" ? "high" : airVerdict === "ELEVATED" ? "elevated" : "calm";

    const pillKey = `pill:${language}:${hpaText}:${deltaText}:${baroStatusText}:${baroAlert}:${airLeftText}:${airBadgeText}:${airAlert}:${actionTip}`;
    imageBoxes.push(
      makeTile(4, "p1_baro_pill", 298, 132, 4, pillKey, {
        kind: "baroAirCuePanel",
        width: 278,
        height: 104,
        hpaText: sanitizeForGlasses(hpaText),
        deltaText: sanitizeForGlasses(deltaText),
        baroStatusText: sanitizeForGlasses(baroStatusText),
        baroAlert,
        airLeftText: sanitizeForGlasses(airLeftText),
        airBadgeText: sanitizeForGlasses(airBadgeText),
        airAlert,
        cueText: sanitizeForGlasses(actionTip),
      })
    );

    // Left Bottom Text (288x58, borderWidth: 0, strictly 2 airy LVGL lines <= 276px each)
    const p1SubLines = buildP1SubLines(weather, circadian, isNight, utcOff, language, t);
    textBoxes.push({
      containerID: 5,
      containerName: "p1_sub",
      xPosition: 0,
      yPosition: 188,
      width: 288,
      height: 58,
      zOrderIndex: 5,
      content: truncateUtf8(p1SubLines.join("\n"), 180, true),
      textColor: 2,
      isEventCapture: 0,
      borderWidth: 0,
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
    // Page 2/4: Focus & Auto-Break (Eliminates ~40% empty bottom band with projected finish + env cue)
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

    const envWellnessCue =
      barometric?.status === "DROP_ALERT" || barometric?.status === "WATCH"
        ? t.hudFocusEnvBaroCue
        : isDryAir
          ? t.hudFocusEnvDryCue
          : airQuality?.verdict === "HIGH"
            ? t.hudFocusEnvAirHigh
            : airQuality?.verdict === "ELEVATED"
              ? t.hudFocusEnvAirElevated
              : t.hudFocusEnvCalmCue;

    const waterLine = isDryAir
      ? `${t.hudWaterShort} ${todayEntry.waterCups}/${effectiveWaterGoal} (${t.hudDryBadgeShort})`
      : `${t.hudWaterShort} ${todayEntry.waterCups}/${effectiveWaterGoal}`;

    const bodyLines = isBreak
      ? [
          `${timerMMSS} [${t.hudAutoBreakLabel(breakMins)}] (${t.hudFocusEndsAt(projectedEndClock)})`,
          t.hudBreakCueLine1,
          t.hudBreakCueLine2,
          t.hudFocusTodayGoal(focusTimer.completedCountToday, 3, focusTimer.completedFocusMinutesToday, checkInStore.streak),
          envWellnessCue,
        ]
      : [
          `${timerMMSS}  (${t.hudFocusEndsAt(projectedEndClock)})`,
          `${cycleStrip} · ${t.hudFocusAutoBreakHint(breakMins)}`,
          t.hudFocusTodayGoal(focusTimer.completedCountToday, 3, focusTimer.completedFocusMinutesToday, checkInStore.streak),
          offHead
            ? t.hudWearingOff
            : imuActive
              ? `${t.hudImuActive} · ${waterLine}`
              : `${waterLine} · ${t.hudBreatheShortCount(breatheCountToday)}`,
          envWellnessCue,
        ];

    textBoxes.push({
      containerID: 3,
      containerName: "p2_body",
      xPosition: 180,
      yPosition: 42,
      width: 392,
      height: 198,
      zOrderIndex: 3,
      content: truncateUtf8(bodyLines.join("\n"), 480, true),
      textColor: 4,
      isEventCapture: 1,
      borderWidth: 1,
      borderColor: isBreak ? 4 : 3,
      borderRadius: 6,
      paddingLength: 6,
    });

    const p2MetaImu = estimateHudLinePx(t.hudImuActive) <= 160 ? t.hudImuActive : "20-20-20 ON";
    const metaLines: string[] = [
      formatPresetCycle(focusTimer.presetMinutes, breakMins, language),
      offHead ? t.hudWearingOff : imuActive ? p2MetaImu : `${t.hudP2LogLabel} ${checkedCount}/3`,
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
    // Page 3/4: Independent 60s 4-4-6 Breathing Pacer (Option A chibi + 3-PNG/14s dedup + zero blank lines)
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
    const phaseSecTotal = snap.phase === "exhale" ? 6 : 4;
    const phaseCycleLine =
      snap.status === "completed"
        ? t.hudBreatheDone
        : t.hudBreathePhaseLine(
            phaseLabel,
            formatSeconds(phaseSecTotal, language),
            snap.cycleNumber,
            snap.totalCycles
          );
    const leftOnlyLine = t.hudBreatheLeftOnly(totalMMSS);
    const coachingTip =
      snap.status === "completed"
        ? t.hudBreatheTipDone
        : snap.status === "paused"
          ? t.hudBreatheTipPaused
          : snap.status === "inactive"
            ? t.hudBreatheTipIdle
            : snap.phase === "inhale"
              ? t.hudBreatheTipInhale
              : snap.phase === "hold"
                ? t.hudBreatheTipHold
                : t.hudBreatheTipExhale;
    const countLine = t.hudBreatheTodayCount(breatheCountToday);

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
        [rhythmLine, phaseCycleLine, leftOnlyLine, coachingTip, countLine].join("\n"),
        420,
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
    // Page 4/4: Daily Actions (JS-managed TextContainer virtual list + Humidity-Linked Water Goal)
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
        `cw:${todayEntry.morningDaylight ? 1 : 0}${todayEntry.caffeineCutoff ? 1 : 0}${todayEntry.focusBlock ? 1 : 0}:${todayEntry.waterCups}/${effectiveWaterGoal}:${isDryAir ? 1 : 0}:${language}`,
        {
          kind: "verticalConstellationWater",
          width: 156,
          height: 144,
          entry: todayEntry,
          nodeLabels,
          waterLabel: sanitizeForGlasses(t.hudWaterShort),
          waterCups: todayEntry.waterCups,
          waterGoal: effectiveWaterGoal,
          dryBadge: isDryAir ? "+1" : undefined,
        }
      )
    );

    const p3SubLines = [
      `${t.hudConstellationLabel} ${checkedCount}/3`,
      timerTag ? timerTag : t.hudBreatheShortCount(breatheCountToday),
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
      t.listRowWater(todayEntry.waterCups, effectiveWaterGoal, isDryAir),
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
