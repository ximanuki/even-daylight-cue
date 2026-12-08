import type { AqiTier, CircadianPhaseId, LanguageCode, PressureStatus } from "./types";

export const SUPPORTED_LANGUAGES: readonly LanguageCode[] = [
  "en",
  "ja",
  "zh",
  "ko",
  "de",
  "fr",
  "es",
  "it",
] as const;

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: "English",
  ja: "日本語",
  zh: "中文",
  ko: "한국어",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  it: "Italiano",
};

/** Cultural time-unit formatters (Unicode CLDR Narrow / wearable standard: CJK native units vs Western s/m/h). */
export function formatSeconds(seconds: number, lang: LanguageCode): string {
  const n = Math.max(0, Math.round(seconds));
  if (lang === "ja" || lang === "zh") return `${n}秒`;
  if (lang === "ko") return `${n}초`;
  return `${n}s`;
}

export function formatMinutes(minutes: number, lang: LanguageCode): string {
  const n = Math.max(0, Math.round(minutes));
  if (lang === "ja" || lang === "zh") return `${n}分`;
  if (lang === "ko") return `${n}분`;
  return `${n}m`;
}

export function formatHours(hours: number, lang: LanguageCode): string {
  const n = Math.max(0, Math.round(hours));
  if (lang === "ja") return `${n}時間`;
  if (lang === "zh") return `${n}小时`;
  if (lang === "ko") return `${n}시간`;
  return `${n}h`;
}

export function formatDurationHm(ms: number, lang: LanguageCode): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60_000);
  if (totalMinutes <= 0) {
    if (safeMs > 0) {
      if (lang === "ja") return "1分未満";
      if (lang === "zh") return "不足1分";
      if (lang === "ko") return "1분 미만";
      return "<1m";
    }
    return formatMinutes(0, lang);
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return formatMinutes(minutes, lang);
  const mm = String(minutes).padStart(2, "0");
  if (lang === "ja") return `${hours}時間${mm}分`;
  if (lang === "zh") return `${hours}小时${mm}分`;
  if (lang === "ko") return `${hours}시간${mm}분`;
  return `${hours}h ${mm}m`;
}

export function formatPresetCycle(focusMin: number, breakMin: number, lang: LanguageCode): string {
  if (lang === "ja" || lang === "zh") return `${focusMin}/${breakMin}分`;
  if (lang === "ko") return `${focusMin}/${breakMin}분`;
  return `${focusMin}/${breakMin}m`;
}

export interface I18nStrings {
  appTitle: string;
  appSubtitle: string;
  bridgeConnecting: string;
  bridgeConnected: string;
  bridgePreview: string;
  btnCardView: string;
  btnExpandedView: string;
  hudMirrorLabel: string;
  hudModeExpanded: (page1Based: number) => string;
  hudModeBaroDetail: string;
  hudModeCard: string;
  hudModeBreathe60: string;
  hudModeEyeRest: string;
  controlsLabel: string;
  btnPrev: string;
  btnTap: string;
  btnHoldR: string;
  btnHoldL: string;
  btnDoubleExit: string;
  btnDoubleBack: string;
  btnNext: string;
  labelLocation: string;
  labelLanguage: string;
  btnUseGps: string;
  btnRefresh: string;
  sourcePreset: string;
  sourceGps: string;
  sourceBridgeGps: string;
  syncRefreshing: string;
  syncJustNow: string;
  syncMinsAgo: (m: number) => string;
  syncOfflineCached: (m: number) => string;
  syncOfflineEmpty: string;
  syncWaiting: string;
  tabCondition: string;
  tabFocusBreak: string;
  tabBreathe: string;
  tabActions: string;
  cardConditionTitle: string;
  cardBaroDetailTitle: string;
  cardFocusTitle: string;
  cardBreatheTitle: string;
  cardActionsTitle: string;
  btnOpenBaroDetail: string;
  btnSkipBreak: string;
  btnStartBreathe60: string;
  metricMorningLight: string;
  metricDeepWork: string;
  metricCaffeine: string;
  metricSunset: string;
  metricNextSunrise: string;
  caffeineAnchorLabel: string;
  caffeineAnchorNote: string;
  caffeineOptSunset3: string;
  caffeineOptSunset2: string;
  caffeineOptSunset4: string;
  caffeineOptBed22: string;
  caffeineOptBed23: string;
  caffeineOptBed24: string;
  labelSurfacePressure: string;
  labelUsAqi: string;
  companionPressureDeltas: (d3: string, d6: string) => string;
  disclaimerInline: string;
  btnStartFocus: (min: number, brk: number) => string;
  btnPauseFocus: string;
  btnResumeFocus: string;
  btnReset: string;
  focusModeFocusBadge: string;
  focusModeBreakBadge: (brkMin: number) => string;
  focusTodaySummary: (sessions: number, mins: number) => string;
  hydrationTitle: string;
  hydrationGoalLabel: string;
  hydrationDropHint: string;
  caffeineTitle: string;
  caffeineOkHint: (clock: string) => string;
  caffeineWarnHint: (afterCount: number) => string;
  dailyRhythmHeader: string;
  todayCount: (done: number, full: boolean) => string;
  streakBadge: (days: number) => string;
  chkDaylightFull: string;
  chkCaffeineFull: string;
  chkCaffeineWithTime: (clock: string) => string;
  chkFocusFull: string;
  checkinFocusHint: string;
  hardwareSectionTitle: string;
  toggleAutoPauseLabel: string;
  toggleAutoPauseHint: string;
  toggleImuLabel: string;
  toggleImuHint: string;
  btnPreviewEyeRest: string;
  attributionHtml: string;
  disclaimerFooterHtml: string;
  logSummary: string;

  // G2 HUD strings (STRICTLY ZERO EMOJIS, crisp for 576x288)
  hudHeaderP1: string;
  hudHeaderBaroDetail: string;
  hudHeaderP2: (todayMins: number) => string;
  hudHeaderBreathe60: string;
  hudHeaderP3: (streak: number) => string;
  hudHeaderCard: string;
  hudHeaderEyeRest: string;
  hudFooterP1: string;
  hudFooterBaroDetail: string;
  hudFooterP2: string;
  hudFooterP2Idle: string;
  hudFooterP2Running: string;
  hudFooterP2Paused: string;
  hudFooterBreathe60: string;
  hudFooterBreatheIdle: string;
  hudFooterBreatheRunning: string;
  hudFooterBreathePaused: string;
  hudFooterP3: string;
  hudFooterCard: string;
  hudFooterEyeRest: string;
  hudPhase: Record<CircadianPhaseId, string>;
  hudPhasePreDawn: string;
  hudPhasePostSunset: string;
  hudCloudLabel: string;
  hudOutLight: (min: number) => string;
  hudPeakShort: string;
  hudEveningCueLine1: string;
  hudEveningCueLine2: (riseClock: string) => string;
  hudPreDawnCueLine1: string;
  hudPreDawnCueLine2: (riseClock: string, min: number) => string;
  hudRiseShort: string;
  hudSetShort: string;
  hudCafShort: string;
  hudCafPast: string;
  hudCafIn: (dur: string) => string;
  hudHeroCafBefore: (clock: string, dur: string) => string;
  hudHeroCafAfter: string;
  hudPressureStatus: Record<PressureStatus, string>;
  hudPressureCue: Record<PressureStatus, string>;
  hudSparkSpanLabel: (min: string, max: string) => string;
  hudSparkNowLabel: string;
  hudSparkSyncing: string;
  hudAqiTier: Record<AqiTier, string>;
  hudAqiCue: Record<AqiTier, string>;
  hudInfoOnlyShort: string;
  hudWearingOn: string;
  hudWearingOff: string;
  hudImuActive: string;
  hudFocusModeShort: string;
  hudBreakModeShort: string;
  hudRingFocusLabel: (min: number) => string;
  hudRingBreakLabel: (min: number) => string;
  hudRingPausedLabel: string;
  hudRingBreakPausedLabel: string;
  hudAutoBreakLabel: (min: number) => string;
  hudBreakDoneBanner: (min: number) => string;
  hudBreakCueLine1: string;
  hudBreakCueLine2: string;
  hudFocusAutoBreakHint: (brkMin: number) => string;
  hudDoneSummary: (sessions: number, mins: number) => string;
  hudBreatheInhaleShort: string;
  hudBreatheHoldShort: string;
  hudBreatheExhaleShort: string;
  hudBreatheCycle: (cur: number, total: number) => string;
  hudBreatheOverall: (mmss: string, cur: number, total: number) => string;
  hudBreathePhaseSub: (
    icon: string,
    secText: string,
    status: "inactive" | "running" | "paused" | "completed"
  ) => string;
  hudBreatheCalmCue: string;
  hudBreatheDone: string;
  hudEyeRestHeadline: string;
  hudEyeRestSub: string;
  hudEyeRestSec: (sec: number) => string;

  // Page 3 Left Progress & Native ListContainer rows (<= 60 UTF-8 bytes, ZERO emojis!)
  hudConstellationLabel: string;
  hudStreakShort: (days: number) => string;
  hudWaterShort: string;
  hudCoffeeShort: string;
  hudConstNode1: string;
  hudConstNode2: string;
  hudConstNode3: string;
  listRowDaylight: (done: boolean) => string;
  listRowCaffeine: (done: boolean, avoidAfterClock?: string) => string;
  listRowFocus: (done: boolean) => string;
  listRowWater: (cups: number, goal: number) => string;
  listRowCoffee: (cups: number, isPastWindow: boolean, afterWindowCups: number) => string;
  listRowBackPage1: string;

  // G2 Contextual Menu labels (MUST be <= 32 UTF-8 bytes in EVERY language, ZERO emojis!)
  menuPage1: string;
  menuPage2: string;
  menuPage3: string;
  menuPage4: string;
  menuSummaryCard: string;
  menuBackExpanded: string;
  menuBaroDetail: string;
  menuStartFocus: string;
  menuPauseFocus: string;
  menuCyclePreset: string;
  menuSkipBreak: string;
  menuResetTimer: string;
  menuBreathe60: string;
  menuWaterMinus: string;
  menuCoffeeMinus: string;

  // Official Glasses Widget localized localStorage keys
  widgetTitle: string;
  widgetLblCloud: string;
  widgetLblBaro: string;
  widgetLblRise: string;
  widgetLblSet: string;
  widgetFoot: string;
}

const EN: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Unified circadian & pressure HUD, focus-break cycle, glasses actions",
  bridgeConnecting: "Bridge: connecting...",
  bridgeConnected: "Bridge: CONNECTED (Even G2)",
  bridgePreview: "Bridge: Browser Preview",
  btnCardView: "Card View",
  btnExpandedView: "Expanded View",
  hudMirrorLabel: "EVEN G2 OPTICAL HUD MIRROR (576x288)",
  hudModeExpanded: (p) => `Expanded · Page ${p}/4`,
  hudModeBaroDetail: "12h Baro & AQI Detail",
  hudModeCard: "Summary Card Sub-View",
  hudModeBreathe60: "60s Breathing Reset",
  hudModeEyeRest: "20-20-20 Eye-Rest Overlay",
  controlsLabel: "R1 / Temple:",
  btnPrev: "Prev",
  btnTap: "Tap",
  btnHoldR: "Hold",
  btnHoldL: "Breathe 60s",
  btnDoubleExit: "2x Exit",
  btnDoubleBack: "2x Back",
  btnNext: "Next",
  labelLocation: "LOCATION",
  labelLanguage: "LANGUAGE",
  btnUseGps: "Use GPS",
  btnRefresh: "Refresh",
  sourcePreset: "Preset",
  sourceGps: "Device GPS",
  sourceBridgeGps: "Even App GPS",
  syncRefreshing: "Syncing Open-Meteo...",
  syncJustNow: "Auto-synced just now",
  syncMinsAgo: (m) => `Auto-synced ${m}m ago`,
  syncOfflineCached: (m) => `Offline · Cached ${m}m ago`,
  syncOfflineEmpty: "Offline · No cached data",
  syncWaiting: "Waiting for data...",
  tabCondition: "1. Status",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Breathe",
  tabActions: "4. Actions",
  cardConditionTitle: "1. Unified Condition (Light + Baro + AQI)",
  cardBaroDetailTitle: "12h Barometric Trend & Air Quality",
  cardFocusTitle: "2. Focus & Auto-Break",
  cardBreatheTitle: "3. 60s Breathing Reset (4-4-6)",
  cardActionsTitle: "4. Daily Actions (Hydration & Caffeine)",
  btnOpenBaroDetail: "12h Baro & AQI",
  btnSkipBreak: "Skip Break",
  btnStartBreathe60: "60s Breathing Reset",
  metricMorningLight: "Morning Light",
  metricDeepWork: "Deep Work Peak",
  metricCaffeine: "Avoid Caffeine After",
  metricSunset: "Sunset",
  metricNextSunrise: "Next Sunrise",
  caffeineAnchorLabel: "Sleep-Friendly Caffeine Rule",
  caffeineAnchorNote: "To protect sleep quality, avoid caffeine after this time.",
  caffeineOptSunset3: "3h before sunset (default)",
  caffeineOptSunset2: "2h before sunset",
  caffeineOptSunset4: "4h before sunset",
  caffeineOptBed22: "Bedtime 22:00 (avoid after 13:00)",
  caffeineOptBed23: "Bedtime 23:00 (avoid after 14:00)",
  caffeineOptBed24: "Bedtime 00:00 (avoid after 15:00)",
  labelSurfacePressure: "SURFACE PRESSURE",
  labelUsAqi: "US AQI & PM2.5",
  companionPressureDeltas: (d3, d6) => `Δ3h ${d3} hPa · Δ6h ${d6} hPa`,
  disclaimerInline: "Informational wellness cue only - not medical advice or diagnosis.",
  btnStartFocus: (m, b) => `Start ${m}/${b}m`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Resume",
  btnReset: "Reset",
  focusModeFocusBadge: "FOCUS",
  focusModeBreakBadge: (b) => `AUTO BREAK (${b}m)`,
  focusTodaySummary: (sessions, mins) => `Today: ${sessions} sessions (${mins}m)`,
  hydrationTitle: "HYDRATION LOG",
  hydrationGoalLabel: "Daily goal",
  hydrationDropHint: "Pressure dip detected - consider an extra glass of water.",
  caffeineTitle: "CAFFEINE LOG",
  caffeineOkHint: (clock) => `For better sleep, avoid caffeine after ${clock}.`,
  caffeineWarnHint: (n) => `Logged ${n} late cup(s) in the avoid-caffeine window.`,
  dailyRhythmHeader: "DAILY RHYTHM CHECK-IN",
  todayCount: (d, full) => `${d}/3 today${full ? " · DONE" : ""}`,
  streakBadge: (d) => `Streak: ${d}d`,
  chkDaylightFull: "Morning Daylight (10m+)",
  chkCaffeineFull: "Avoided late caffeine",
  chkCaffeineWithTime: (clock) => `No caffeine after ${clock}`,
  chkFocusFull: "1 Focus session completed",
  checkinFocusHint: "Completing a focus session on Page 2 checks this automatically.",
  hardwareSectionTitle: "G2 HARDWARE & OPT-IN SENSORS",
  toggleAutoPauseLabel: "Auto-pause when glasses removed",
  toggleAutoPauseHint: "Uses G2 isWearing status to pause/resume active focus.",
  toggleImuLabel: "Opt-in 20-20-20 Eye-Rest IMU cue",
  toggleImuHint: "OFF by default. 1Hz IMU streams only during active Focus.",
  btnPreviewEyeRest: "Preview 20-20-20",
  attributionHtml:
    '<strong>Data Attribution (CC BY 4.0):</strong> Weather, solar, and barometric data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; air quality data by Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a> under CC BY 4.0. Zero API keys required.',
  disclaimerFooterHtml:
    "<strong>Informational Disclaimer:</strong> Circadian windows, barometric pressure alerts, hydration/caffeine logs, eye-rest reminders, and air-quality indicators are provided strictly for general informational and daily routine awareness. They do not constitute medical advice, diagnosis, or treatment.",
  logSummary: "Bridge & Sync Log",

  hudHeaderP1: "1/4 CONDITION",
  hudHeaderBaroDetail: "1/4 12H BARO & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & BREAK | ${m}m`,
  hudHeaderBreathe60: "3/4 BREATHE 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 ACTIONS | ${s}d`,
  hudHeaderCard: "DAYLIGHT CUE",
  hudHeaderEyeRest: "20-20-20 EYE REST",
  hudFooterP1: "[Scroll] Page [Tap] Baro [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Back to Condition (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Cycle [Scroll] Pg [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Cycle [Scroll] Pg [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterP2Paused: "[Tap] Resume [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreathePaused: "[Tap] Resume [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterP3: "[Scroll] Select [Tap] Log/+1 [Hold] Pg1 [2x] Exit",
  hudFooterCard: "[Tap/2x] Back [Hold] Focus [Scroll] Page",
  hudFooterEyeRest: "[Tap/2x] Dismiss  Look 6m away",
  hudPhase: {
    MORNING_LIGHT: "MORNING LIGHT",
    DEEP_WORK_PEAK: "DEEP WORK PEAK",
    CAFFEINE_CUTOFF: "LAST CAFFEINE WINDOW",
    SUNSET: "UNTIL SUNSET",
  },
  hudPhasePreDawn: "BEFORE SUNRISE",
  hudPhasePostSunset: "EVENING WIND-DOWN",
  hudCloudLabel: "Cloud",
  hudOutLight: (m) => `Morning light ~${m}m`,
  hudPeakShort: "Focus peak",
  hudEveningCueLine1: "Dim lights & wind down for sleep",
  hudEveningCueLine2: (riseClock) => `Next sunrise ${riseClock}`,
  hudPreDawnCueLine1: "Plan outdoor light after sunrise",
  hudPreDawnCueLine2: (riseClock, min) => `Sunrise ${riseClock} | Light ~${min}m`,
  hudRiseShort: "Rise",
  hudSetShort: "Set",
  hudCafShort: "Caffeine",
  hudCafPast: "Avoid caffeine now",
  hudCafIn: (d) => `in ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caffeine until ${clock} (${dur})`,
  hudHeroCafAfter: "Avoid caffeine now",
  hudPressureStatus: {
    DROP_ALERT: "DROP",
    WATCH: "WATCH",
    STABLE: "STABLE",
    RISING: "RISING",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Sharp drop - hydrate & pace tasks",
    WATCH: "Moderate dip - hydrate & pace breaks",
    STABLE: "Pressure steady - normal pace",
    RISING: "Pressure rising - settling trend",
    UNAVAILABLE: "Pressure data unavailable",
  },
  hudSparkSpanLabel: (min, max) => `-12h (${min}-${max})`,
  hudSparkNowLabel: "NOW",
  hudSparkSyncing: "12h trend syncing...",
  hudAqiTier: {
    GOOD: "GOOD",
    MODERATE: "MOD",
    USG: "SENS",
    UNHEALTHY: "POOR",
    VERY_UNHEALTHY: "V.POOR",
    HAZARDOUS: "HAZARD",
    UNAVAILABLE: "N/A",
  },
  hudAqiCue: {
    GOOD: "Clean air for outdoor breaks",
    MODERATE: "Acceptable outdoor air",
    USG: "Elevated haze - keep breaks brief",
    UNHEALTHY: "Poor air - prefer indoor breaks",
    VERY_UNHEALTHY: "Very poor air - stay indoors",
    HAZARDOUS: "Hazardous air - stay indoors",
    UNAVAILABLE: "Air quality syncing",
  },
  hudInfoOnlyShort: "Info cue only - not medical advice",
  hudWearingOn: "Worn",
  hudWearingOff: "OFF-HEAD",
  hudImuActive: "IMU 20-20-20 ON",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "BREAK",
  hudRingFocusLabel: (m) => `FOCUS ${m}m`,
  hudRingBreakLabel: (m) => `BREAK ${m}m`,
  hudRingPausedLabel: "PAUSED",
  hudRingBreakPausedLabel: "PAUSED",
  hudAutoBreakLabel: (m) => `Auto Break (${m}m)`,
  hudBreakDoneBanner: (m) => `[Focus ${m}m Done] -> Break`,
  hudBreakCueLine1: "Look 6m away to rest eyes",
  hudBreakCueLine2: "Drink a glass of water",
  hudFocusAutoBreakHint: (b) => `Auto ${b}m break on finish`,
  hudDoneSummary: (sessions, mins) => `Done: ${sessions} (${mins}m)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `Cycle ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Left ${mmss} · Cycle ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "DONE · 60s"
      : status === "inactive"
        ? `${icon} ${secText} · READY`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "Calm 60s reset before focus",
  hudBreatheDone: "60s reset complete - tap restart",
  hudEyeRestHeadline: "LOOK 6M AWAY",
  hudEyeRestSub: "Relax eyes & lift posture",
  hudEyeRestSec: (s) => `${s}s left`,

  hudConstellationLabel: "Done",
  hudStreakShort: (d) => `Streak ${d}d`,
  hudWaterShort: "Water",
  hudCoffeeShort: "Coffee",
  hudConstNode1: "Light",
  hudConstNode2: "Caffeine",
  hudConstNode3: "Focus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Morning Light (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `No caffeine after ${clk}` : "Skip late caffeine"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 Focus session`,
  listRowWater: (c, g) => `Water ${c}/${g} cups [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Coffee ${c} (late)`
      : isPast
        ? `Coffee ${c} (avoid now)`
        : `Coffee ${c} [+1]`,
  listRowBackPage1: "-> Condition (1/4)",

  menuPage1: "1/4 Condition",
  menuPage2: "2/4 Focus",
  menuPage3: "3/4 Breathe 60s",
  menuPage4: "4/4 Actions",
  menuSummaryCard: "Summary Card",
  menuBackExpanded: "Back to Page",
  menuBaroDetail: "12h Baro & AQI",
  menuStartFocus: "Start Focus",
  menuPauseFocus: "Pause Focus",
  menuCyclePreset: "Cycle 25/50/90",
  menuSkipBreak: "Skip Break",
  menuResetTimer: "Reset Timer",
  menuBreathe60: "60s Breathe",
  menuWaterMinus: "Water -1",
  menuCoffeeMinus: "Coffee -1",

  widgetTitle: "DAYLIGHT",
  widgetLblCloud: "Cloud",
  widgetLblBaro: "Baro",
  widgetLblRise: "Rise",
  widgetLblSet: "Set",
  widgetFoot: "Open-Meteo",
};

const JA: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "光+気圧+空気質・集中＆自動休憩・メガネ単体記録",
  bridgeConnecting: "接続確認中...",
  bridgeConnected: "G2 接続済み (Even G2)",
  bridgePreview: "ブラウザプレビュー",
  btnCardView: "カード表示",
  btnExpandedView: "通常表示",
  hudMirrorLabel: "EVEN G2 光学HUDミラー (576x288)",
  hudModeExpanded: (p) => `通常表示 · ページ ${p}/4`,
  hudModeBaroDetail: "12時間 気圧変化・空気質",
  hudModeCard: "サマリーカード表示",
  hudModeBreathe60: "60秒 呼吸リセット",
  hudModeEyeRest: "20-20-20 目の休息キュー",
  controlsLabel: "R1 / テンプル:",
  btnPrev: "前ページ",
  btnTap: "タップ",
  btnHoldR: "長押し",
  btnHoldL: "呼吸60秒",
  btnDoubleExit: "2回終了",
  btnDoubleBack: "2回戻る",
  btnNext: "次ページ",
  labelLocation: "エリア",
  labelLanguage: "言語",
  btnUseGps: "現在地GPS",
  btnRefresh: "更新",
  sourcePreset: "都市",
  sourceGps: "端末GPS",
  sourceBridgeGps: "EvenアプリGPS",
  syncRefreshing: "Open-Meteo 同期中...",
  syncJustNow: "自動同期済み (たった今)",
  syncMinsAgo: (m) => `自動同期 (${m}分前)`,
  syncOfflineCached: (m) => `オフライン · ${m}分前のキャッシュ`,
  syncOfflineEmpty: "オフライン · キャッシュなし",
  syncWaiting: "データ待機中...",
  tabCondition: "1. 状態",
  tabFocusBreak: "2. 集中",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 記録",
  cardConditionTitle: "1. コンディション統合 (光 + 気圧 + 空気質)",
  cardBaroDetailTitle: "12時間 気圧変化・空気質",
  cardFocusTitle: "2. 集中＆自動休憩",
  cardBreatheTitle: "3. 60秒 呼吸リセット (4-4-6)",
  cardActionsTitle: "4. デイリーアクション (水分・カフェイン)",
  btnOpenBaroDetail: "12時間気圧 & 空気質",
  btnSkipBreak: "休憩をスキップ",
  btnStartBreathe60: "60秒 呼吸リセット",
  metricMorningLight: "朝の光目安",
  metricDeepWork: "集中ピーク",
  metricCaffeine: "カフェイン控えめ目安",
  metricSunset: "日の入り",
  metricNextSunrise: "明日の日の出",
  caffeineAnchorLabel: "カフェイン控えめ基準",
  caffeineAnchorNote: "睡眠の質を保つため、この時刻以降はカフェインを控える目安です。",
  caffeineOptSunset3: "日没3時間前 (標準)",
  caffeineOptSunset2: "日没2時間前",
  caffeineOptSunset4: "日没4時間前",
  caffeineOptBed22: "就寝22:00 (13:00以降控えめ)",
  caffeineOptBed23: "就寝23:00 (14:00以降控えめ)",
  caffeineOptBed24: "就寝00:00 (15:00以降控えめ)",
  labelSurfacePressure: "現地気圧",
  labelUsAqi: "US AQI / PM2.5",
  companionPressureDeltas: (d3, d6) => `3時間差 ${d3} hPa · 6時間差 ${d6} hPa`,
  disclaimerInline: "日常の参考目安です。医療助言・診断ではありません。",
  btnStartFocus: (m, b) => `${m}/${b}分 開始`,
  btnPauseFocus: "一時停止",
  btnResumeFocus: "再開",
  btnReset: "リセット",
  focusModeFocusBadge: "集中モード",
  focusModeBreakBadge: (b) => `自動休憩 (${b}分)`,
  focusTodaySummary: (sessions, mins) => `本日完了: ${sessions}セット (${mins}分)`,
  hydrationTitle: "水分記録 (杯)",
  hydrationGoalLabel: "1日の目標",
  hydrationDropHint: "気圧低下を検知 - 意識して水を1杯どうぞ。",
  caffeineTitle: "カフェイン記録 (杯)",
  caffeineOkHint: (clock) => `睡眠のため ${clock} 以降はカフェイン控えめ目安です。`,
  caffeineWarnHint: (n) => `控えめ時間帯に ${n}杯 記録されました（水やデカフェ推奨）。`,
  dailyRhythmHeader: "今日のリズムチェック",
  todayCount: (d, full) => `本日 ${d}/3${full ? " · 達成" : ""}`,
  streakBadge: (d) => `連続 ${d}日`,
  chkDaylightFull: "朝の光を浴びた (10分以上)",
  chkCaffeineFull: "目安時刻以降はカフェインを控えた",
  chkCaffeineWithTime: (clock) => `${clock}以降はカフェインを控えた`,
  chkFocusFull: "集中タイマー 1セット完了",
  checkinFocusHint: "ページ2の集中タイマーを1セット完了すると自動でチェックされます。",
  hardwareSectionTitle: "G2 ハードウェア連携・任意センサー",
  toggleAutoPauseLabel: "外したら自動で一時停止 (isWearing)",
  toggleAutoPauseHint: "G2を外すと一時停止し、再装着で自動再開します。",
  toggleImuLabel: "20-20-20 目の休息IMU通知 (任意)",
  toggleImuHint: "既定OFF。集中稼働中のみ低負荷1Hz IMUで下向き姿勢を検知。",
  btnPreviewEyeRest: "20-20-20 プレビュー",
  attributionHtml:
    '<strong>データ出典 (CC BY 4.0):</strong> 気象・日出没・気圧は <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>、大気質は Open-Meteo および <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a>（CC BY 4.0）を利用。APIキー不要。',
  disclaimerFooterHtml:
    "<strong>免責事項（情報提供のみ）:</strong> 体内時計・気圧変化・水分/カフェイン記録・大気質・目の休息キューは日常リズムの参考情報であり、医療行為・診断・治療を目的としたものではありません。",
  logSummary: "ブリッジ・同期ログ",

  hudHeaderP1: "1/4 コンディション",
  hudHeaderBaroDetail: "1/4 12時間気圧 & 空気質",
  hudHeaderP2: (m) => `2/4 集中 & 自動休憩 | 本日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒 呼吸リセット | 4-4-6",
  hudHeaderP3: (s) => `4/4 デイリーアクション | 連続 ${s}日`,
  hudHeaderCard: "デイライトキュー",
  hudHeaderEyeRest: "20-20-20 目の休息",
  hudFooterP1: "[上下] ページ [押] 気圧詳細 [長押] 更新 [2x] 終了",
  hudFooterBaroDetail: "[押/2x/上下] コンディション(1/4)へ戻る",
  hudFooterP2: "[押] 開始 [長押] 時間切替 [上下] ページ [2x] 終了",
  hudFooterP2Idle: "[押] 開始 [長押] 時間切替 [上下] ページ [2x] 終了",
  hudFooterP2Running: "[押] 停止 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterP2Paused: "[押] 再開 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterBreathe60: "[押] 開始 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterBreatheIdle: "[押] 開始 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterBreatheRunning: "[押] 停止 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterBreathePaused: "[押] 再開 [長押] リセット [上下] ページ [2x] 終了",
  hudFooterP3: "[上下] 選択 [押] 記録/+1 [長押] ページ [2x] 終了",
  hudFooterCard: "[押/2x] 戻る [長押] 集中 [上下] ページ",
  hudFooterEyeRest: "[押/2x] 閉じる · 6m先を見る",
  hudPhase: {
    MORNING_LIGHT: "朝の光タイム",
    DEEP_WORK_PEAK: "集中ピーク",
    CAFFEINE_CUTOFF: "カフェイン目安まで",
    SUNSET: "日没まで",
  },
  hudPhasePreDawn: "日の出前",
  hudPhasePostSunset: "夜のクールダウン",
  hudCloudLabel: "くもり",
  hudOutLight: (m) => `朝の光目安 ~${m}分`,
  hudPeakShort: "集中ピーク",
  hudEveningCueLine1: "照明を落として睡眠準備",
  hudEveningCueLine2: (riseClock) => `明日の日の出 ${riseClock}`,
  hudPreDawnCueLine1: "日の出後に朝の光を浴びる",
  hudPreDawnCueLine2: (riseClock, min) => `日の出 ${riseClock} | 光目安 ~${min}分`,
  hudRiseShort: "日出",
  hudSetShort: "日没",
  hudCafShort: "カフェイン",
  hudCafPast: "以降は控えめ",
  hudCafIn: (d) => `あと ${d}`,
  hudHeroCafBefore: (clock, dur) => `カフェイン ~${clock} (あと${dur})`,
  hudHeroCafAfter: "以降はカフェイン控えめ",
  hudPressureStatus: {
    DROP_ALERT: "低下警戒",
    WATCH: "低下注意",
    STABLE: "安定",
    RISING: "上昇",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "気圧急低下 - 水分補給と休憩を",
    WATCH: "緩やかな低下 - ペース配分を意識",
    STABLE: "気圧安定 - 通常ペースでOK",
    RISING: "気圧上昇中 - 落ち着いた推移",
    UNAVAILABLE: "気圧データを取得できません",
  },
  hudSparkSpanLabel: (min, max) => `-12時間 (${min}-${max})`,
  hudSparkNowLabel: "現在",
  hudSparkSyncing: "12時間推移を同期中...",
  hudAqiTier: {
    GOOD: "良好",
    MODERATE: "普通",
    USG: "注意",
    UNHEALTHY: "不良",
    VERY_UNHEALTHY: "悪化",
    HAZARDOUS: "警戒",
    UNAVAILABLE: "N/A",
  },
  hudAqiCue: {
    GOOD: "屋外での光浴に好適",
    MODERATE: "通常の屋外休憩は問題なし",
    USG: "長時間の激しい屋外活動は控えめに",
    UNHEALTHY: "窓際や室内での休憩推奨",
    VERY_UNHEALTHY: "室内環境を優先してください",
    HAZARDOUS: "屋外を避け室内でお過ごしください",
    UNAVAILABLE: "大気質を同期中",
  },
  hudInfoOnlyShort: "日常の参考目安です（医療助言ではありません）",
  hudWearingOn: "装着中",
  hudWearingOff: "外れ停止",
  hudImuActive: "IMU 20-20-20 稼働",
  hudFocusModeShort: "集中",
  hudBreakModeShort: "休憩",
  hudRingFocusLabel: (m) => `集中 ${m}分`,
  hudRingBreakLabel: (m) => `休憩 ${m}分`,
  hudRingPausedLabel: "一時停止",
  hudRingBreakPausedLabel: "休憩停止",
  hudAutoBreakLabel: (m) => `自動休憩 (${m}分)`,
  hudBreakDoneBanner: (m) => `[集中 ${m}分 完了] -> 自動休憩中`,
  hudBreakCueLine1: "6m先を見て目を休める",
  hudBreakCueLine2: "水を1杯飲んで肩の力を抜く",
  hudFocusAutoBreakHint: (b) => `完了後に自動で ${b}分 休憩`,
  hudDoneSummary: (sessions, mins) => `本日完了: ${sessions}セット (${mins}分)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `サイクル ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `残り ${mmss} · サイクル ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "完了 · 60秒"
      : status === "inactive"
        ? `${icon} ${secText} · 待機`
        : `${icon} あと ${secText}`,
  hudBreatheCalmCue: "ひと息ついて、リズムを整える",
  hudBreatheDone: "60秒リセット完了 - タップで再開",
  hudEyeRestHeadline: "6m先を見て20秒休息",
  hudEyeRestSub: "顔を上げて目と首をほぐす",
  hudEyeRestSec: (s) => `残り ${s}秒`,

  hudConstellationLabel: "達成",
  hudStreakShort: (d) => `連続 ${d}日`,
  hudWaterShort: "水",
  hudCoffeeShort: "コーヒー",
  hudConstNode1: "朝の光",
  hudConstNode2: "カフェイン",
  hudConstNode3: "集中",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} 朝の光 (10分以上)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `${clk}以降カフェインOFF` : "午後カフェインOFF"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 集中タイマー1回`,
  listRowWater: (c, g) => `水 ${c}/${g}杯 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `コーヒー ${c}杯 (控えめ時間)`
      : isPast
        ? `コーヒー ${c}杯 (今は控えめ)`
        : `コーヒー ${c}杯 [+1]`,
  listRowBackPage1: "-> コンディション (1/4)",

  // Strictly <= 32 UTF-8 bytes (each CJK char = 3 bytes -> max 10 chars)
  menuPage1: "1/4 コンディション",
  menuPage2: "2/4 集中・休憩",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 アクション",
  menuSummaryCard: "カード表示",
  menuBackExpanded: "通常表示に戻る",
  menuBaroDetail: "12時間気圧・空気質",
  menuStartFocus: "集中を開始",
  menuPauseFocus: "一時停止",
  menuCyclePreset: "25/50/90切替",
  menuSkipBreak: "休憩スキップ",
  menuResetTimer: "タイマー初期化",
  menuBreathe60: "60秒 呼吸リセット",
  menuWaterMinus: "水 -1杯",
  menuCoffeeMinus: "コーヒー -1杯",

  widgetTitle: "光・気圧",
  widgetLblCloud: "くもり",
  widgetLblBaro: "気圧",
  widgetLblRise: "日出",
  widgetLblSet: "日没",
  widgetFoot: "Open-Meteo",
};

const ZH: I18nStrings = {
  ...EN,
  appSubtitle: "采光气压综合仪表、专注自动休息、眼镜单手记录",
  bridgeConnected: "桥接: 已连接 (Even G2)",
  bridgePreview: "桥接: 浏览器预览",
  btnCardView: "卡片视图",
  btnExpandedView: "完整视图",
  btnPrev: "上页",
  btnTap: "轻点",
  btnHoldR: "长按",
  btnHoldL: "呼吸60秒",
  btnDoubleExit: "双击退出",
  btnDoubleBack: "双击返回",
  btnNext: "下页",
  labelLocation: "位置",
  labelLanguage: "语言",
  btnUseGps: "GPS定位",
  btnRefresh: "刷新",
  tabCondition: "1. 状态",
  tabFocusBreak: "2. 专注",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 记录",
  cardConditionTitle: "1. 综合状态 (采光 + 气压 + AQI)",
  cardBaroDetailTitle: "12小时 气压趋势与空气质量",
  cardFocusTitle: "2. 专注自动休息",
  cardBreatheTitle: "3. 60秒呼吸重置 (4-4-6)",
  cardActionsTitle: "4. 每日打卡 (饮水与咖啡因)",
  btnOpenBaroDetail: "12小时气压 & 空气质量",
  btnSkipBreak: "跳过休息",
  btnStartBreathe60: "60秒呼吸引导",
  hudModeBaroDetail: "12小时 气压与空气质量",
  hudModeBreathe60: "60秒 呼吸重置",
  metricCaffeine: "建议停咖啡因",
  caffeineAnchorLabel: "睡眠友好咖啡因参考",
  caffeineAnchorNote: "为保障睡眠质量，建议此时间之后减少或避免咖啡因。",
  caffeineOptSunset3: "日落前3小时 (默认)",
  caffeineOptSunset2: "日落前2小时",
  caffeineOptSunset4: "日落前4小时",
  companionPressureDeltas: (d3, d6) => `3小时差 ${d3} hPa · 6小时差 ${d6} hPa`,
  btnStartFocus: (m, b) => `开始 ${m}/${b}分`,
  btnPauseFocus: "暂停",
  btnResumeFocus: "继续",
  btnReset: "重置",
  focusModeBreakBadge: (b) => `自动休息 (${b}分)`,
  focusTodaySummary: (s, m) => `今日完成: ${s}次 (${m}分)`,
  hydrationTitle: "饮水记录",
  caffeineTitle: "咖啡因记录",
  caffeineOkHint: (clock) => `为保障睡眠，建议 ${clock} 之后少喝咖啡因。`,
  caffeineWarnHint: (n) => `晚间控量时段已记录 ${n}杯。`,
  streakBadge: (d) => `连续 ${d}天`,
  chkDaylightFull: "晨间采光 (10分以上)",
  chkCaffeineFull: "晚间避开咖啡因",
  chkCaffeineWithTime: (clock) => `${clock}后未摄入咖啡因`,
  chkFocusFull: "完成1次专注计时",
  checkinFocusHint: "完成第2页的专注计时后会自动勾选。",
  disclaimerInline: "仅供参考提示，不构成医疗建议或诊断。",
  attributionHtml:
    '<strong>数据署名 (CC BY 4.0):</strong> 气象与气压数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>；空气质量来自 Open-Meteo 及 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a>（CC BY 4.0）。无需 API 密钥。',
  disclaimerFooterHtml:
    "<strong>免责声明:</strong> 采光、气压、饮水/咖啡因记录、空气质量及护眼提示仅供日常节律参考，不构成医疗建议或诊断。",

  hudHeaderP1: "1/4 综合状态",
  hudHeaderBaroDetail: "1/4 12小时气压 & 空气质量",
  hudHeaderP2: (m) => `2/4 专注休息 | 今日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒呼吸 | 4-4-6",
  hudHeaderP3: (s) => `4/4 每日操作 | 连续 ${s}天`,
  hudHeaderCard: "日光节律",
  hudHeaderEyeRest: "20-20-20 护眼",
  hudFooterP1: "[滚] 切页 [点] 气压详情 [长按] 刷新 [2x] 退出",
  hudFooterBaroDetail: "[点/2x/滚] 返回综合状态 (1/4)",
  hudFooterP2: "[点] 开始 [长按] 切时长 [滚] 切页 [2x] 退出",
  hudFooterP2Idle: "[点] 开始 [长按] 切时长 [滚] 切页 [2x] 退出",
  hudFooterP2Running: "[点] 暂停 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterP2Paused: "[点] 继续 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterBreathe60: "[点] 开始 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterBreatheIdle: "[点] 开始 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterBreatheRunning: "[点] 暂停 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterBreathePaused: "[点] 继续 [长按] 重置 [滚] 切页 [2x] 退出",
  hudFooterP3: "[滚] 选择 [点] 记录/+1 [长按] 切页 [2x] 退出",
  hudFooterCard: "[点/2x] 返回 [长按] 专注 [滚] 切页",
  hudFooterEyeRest: "[点/2x] 关闭 · 远眺6米",
  hudPhase: {
    MORNING_LIGHT: "晨光窗口",
    DEEP_WORK_PEAK: "专注峰值",
    CAFFEINE_CUTOFF: "咖啡因参考前",
    SUNSET: "距日落",
  },
  hudPhasePreDawn: "日出前",
  hudPhasePostSunset: "夜间放松过渡",
  hudCloudLabel: "云量",
  hudOutLight: (m) => `晨光建议 ~${m}分`,
  hudPeakShort: "专注峰值",
  hudEveningCueLine1: "调暗灯光准备入睡",
  hudEveningCueLine2: (riseClock) => `明日日出 ${riseClock}`,
  hudPreDawnCueLine1: "日出后到户外采光",
  hudPreDawnCueLine2: (riseClock, min) => `日出 ${riseClock} | 约${min}分`,
  hudRiseShort: "日出",
  hudSetShort: "日落",
  hudCafShort: "咖啡因",
  hudCafPast: "此时段宜少喝",
  hudCafIn: (d) => `剩 ${d}`,
  hudHeroCafBefore: (clock, dur) => `咖啡因 ~${clock} (剩${dur})`,
  hudHeroCafAfter: "此时段宜少喝咖啡因",
  hudPressureStatus: {
    DROP_ALERT: "骤降警戒",
    WATCH: "走低注意",
    STABLE: "稳定",
    RISING: "回升",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "气压骤降 - 补水并放缓节奏",
    WATCH: "气压缓降 - 注意补水休息",
    STABLE: "气压平稳 - 正常安排",
    RISING: "气压回升 - 趋于稳定",
    UNAVAILABLE: "暂无气压数据",
  },
  hudSparkSpanLabel: (min, max) => `-12小时 (${min}-${max})`,
  hudSparkNowLabel: "现在",
  hudSparkSyncing: "12小时趋势同步中...",
  hudEyeRestSec: (s) => `剩余 ${s}秒`,
  hudAqiTier: {
    GOOD: "优",
    MODERATE: "良",
    USG: "轻度",
    UNHEALTHY: "中度",
    VERY_UNHEALTHY: "重度",
    HAZARDOUS: "严重",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "仅作日常参考，非医疗建议",
  hudWearingOn: "佩戴中",
  hudWearingOff: "摘镜暂停",
  hudFocusModeShort: "专注",
  hudBreakModeShort: "休息",
  hudRingFocusLabel: (m) => `专注 ${m}分`,
  hudRingBreakLabel: (m) => `休息 ${m}分`,
  hudRingPausedLabel: "已暂停",
  hudRingBreakPausedLabel: "休息暂停",
  hudAutoBreakLabel: (m) => `自动休息 (${m}分)`,
  hudBreakDoneBanner: (m) => `[专注 ${m}分 完成] -> 自动休息`,
  hudBreakCueLine1: "远眺6米放松双眼",
  hudBreakCueLine2: "喝一杯水放松肩颈",
  hudFocusAutoBreakHint: (b) => `完成后自动休息 ${b}分`,
  hudDoneSummary: (b, m) => `今日完成: ${b}次 (${m}分)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `循环 ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `剩余 ${mmss} · 循环 ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "完成 · 60秒"
      : status === "inactive"
        ? `${icon} ${secText} · 待机`
        : `${icon} 剩 ${secText}`,
  hudBreatheCalmCue: "深呼吸片刻，调整专注节奏",
  hudBreatheDone: "60秒完成 - 轻点重新开始",
  hudConstellationLabel: "达成",
  hudStreakShort: (d) => `连续 ${d}天`,
  hudWaterShort: "饮水",
  hudCoffeeShort: "咖啡",
  hudConstNode1: "晨光",
  hudConstNode2: "咖啡因",
  hudConstNode3: "专注",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} 晨间采光 (10分+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `${clk}后少喝咖啡因` : "午后少喝咖啡因"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 完成1次专注计时`,
  listRowWater: (c, g) => `饮水 ${c}/${g}杯 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `咖啡 ${c}杯 (晚间时段)`
      : isPast
        ? `咖啡 ${c}杯 (此时宜少喝)`
        : `咖啡 ${c}杯 [+1]`,
  listRowBackPage1: "-> 综合状态 (1/4)",

  menuPage1: "1/4 综合状态",
  menuPage2: "2/4 专注休息",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 每日操作",
  menuSummaryCard: "摘要卡片",
  menuBackExpanded: "返回页面",
  menuBaroDetail: "12小时气压曲线",
  menuStartFocus: "开始专注",
  menuPauseFocus: "暂停计时",
  menuCyclePreset: "切换25/50/90",
  menuSkipBreak: "跳过休息",
  menuResetTimer: "重置计时",
  menuBreathe60: "60秒呼吸",
  menuWaterMinus: "饮水 -1杯",
  menuCoffeeMinus: "咖啡 -1杯",

  widgetTitle: "日光节律",
  widgetLblCloud: "云量",
  widgetLblBaro: "气压",
  widgetLblRise: "日出",
  widgetLblSet: "日落",
  widgetFoot: "Open-Meteo",
};

const KO: I18nStrings = {
  ...EN,
  appSubtitle: "통합 컨디션, 집중·자동휴식, 글래스 원탭 기록",
  bridgeConnected: "브리지: 연결됨 (Even G2)",
  bridgePreview: "브리지: 브라우저 미리보기",
  btnCardView: "카드 보기",
  btnExpandedView: "기본 보기",
  btnPrev: "이전",
  btnTap: "탭",
  btnHoldR: "길게",
  btnHoldL: "호흡 60초",
  btnDoubleExit: "2x 종료",
  btnDoubleBack: "2x 뒤로",
  btnNext: "다음",
  labelLocation: "위치",
  labelLanguage: "언어",
  btnUseGps: "GPS",
  btnRefresh: "새로고침",
  tabCondition: "1. 컨디션",
  tabFocusBreak: "2. 집중",
  tabBreathe: "3. 호흡",
  tabActions: "4. 액션",
  cardBaroDetailTitle: "12시간 기압 추이 & 공기질",
  cardBreatheTitle: "3. 60초 호흡 리셋 (4-4-6)",
  hudModeBaroDetail: "12시간 기압 & 공기질",
  hudModeBreathe60: "60초 호흡 리셋",
  btnOpenBaroDetail: "12시간 기압 & 공기질",
  btnSkipBreak: "휴식 건너뛰기",
  btnStartBreathe60: "60초 호흡 리셋",
  metricCaffeine: "카페인 자제 시각",
  caffeineAnchorLabel: "수면용 카페인 기준",
  caffeineAnchorNote: "숙면을 위해 이 시각 이후에는 카페인을 줄이는 기준입니다.",
  caffeineOptSunset3: "일몰 3시간 전 (기본)",
  caffeineOptSunset2: "일몰 2시간 전",
  caffeineOptSunset4: "일몰 4시간 전",
  companionPressureDeltas: (d3, d6) => `3시간차 ${d3} hPa · 6시간차 ${d6} hPa`,
  btnStartFocus: (m, b) => `${m}/${b}분 시작`,
  btnPauseFocus: "일시정지",
  btnResumeFocus: "재개",
  btnReset: "초기화",
  focusModeBreakBadge: (b) => `자동 휴식 (${b}분)`,
  focusTodaySummary: (s, m) => `오늘 완료: ${s}회 (${m}분)`,
  caffeineOkHint: (clock) => `숙면을 위해 ${clock} 이후에는 카페인을 줄여보세요.`,
  caffeineWarnHint: (n) => `자제 시간대에 ${n}잔 기록되었습니다.`,
  streakBadge: (d) => `연속 ${d}일`,
  chkDaylightFull: "아침 햇빛 (10분 이상)",
  chkCaffeineFull: "늦은 카페인 자제",
  chkCaffeineWithTime: (clock) => `${clock} 이후 카페인 OFF`,
  chkFocusFull: "집중 타이머 1회 완료",
  checkinFocusHint: "2페이지 집중 타이머를 완료하면 자동으로 체크됩니다.",
  disclaimerInline: "일반 참고 정보이며 의학적 조언이나 진단이 아닙니다.",
  attributionHtml:
    '<strong>데이터 출처 (CC BY 4.0):</strong> 날씨·기압은 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, 대기질은 Open-Meteo 및 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). API 키 불필요.',
  disclaimerFooterHtml:
    "<strong>정보 안내:</strong> 생체리듬, 기압, 수분/카페인 기록, 대기질 및 눈 휴식 큐는 일상 참고용이며 의학적 조언이나 진단이 아닙니다.",

  hudHeaderP1: "1/4 컨디션",
  hudHeaderBaroDetail: "1/4 12시간 기압 & 공기질",
  hudHeaderP2: (m) => `2/4 집중·휴식 | 오늘 ${m}분`,
  hudHeaderBreathe60: "3/4 60초 호흡 | 4-4-6",
  hudHeaderP3: (s) => `4/4 액션 | 연속 ${s}일`,
  hudHeaderCard: "데이라이트 큐",
  hudHeaderEyeRest: "20-20-20 눈 휴식",
  hudFooterP1: "[스크롤] 페이지 [탭] 기압상세 [홀드] 갱신 [2x] 종료",
  hudFooterBaroDetail: "[탭/2x/스크롤] 컨디션(1/4) 복귀",
  hudFooterP2: "[탭] 시작 [홀드] 시간 [스크롤] 페이지 [2x] 종료",
  hudFooterP2Idle: "[탭] 시작 [홀드] 시간 [스크롤] 페이지 [2x] 종료",
  hudFooterP2Running: "[탭] 정지 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterP2Paused: "[탭] 재개 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterBreathe60: "[탭] 시작 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterBreatheIdle: "[탭] 시작 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterBreatheRunning: "[탭] 정지 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterBreathePaused: "[탭] 재개 [홀드] 리셋 [스크롤] 페이지 [2x] 종료",
  hudFooterP3: "[스크롤] 선택 [탭] 기록/+1 [홀드] 페이지 [2x] 종료",
  hudFooterCard: "[탭/2x] 복귀 [홀드] 집중 [스크롤] 페이지",
  hudFooterEyeRest: "[탭/2x] 닫기 · 6m 먼 곳 보기",
  hudPhase: {
    MORNING_LIGHT: "아침 햇빛",
    DEEP_WORK_PEAK: "집중 피크",
    CAFFEINE_CUTOFF: "카페인 자제 전",
    SUNSET: "일몰까지",
  },
  hudPhasePreDawn: "일출 전",
  hudPhasePostSunset: "저녁 쿨다운",
  hudCloudLabel: "구름",
  hudOutLight: (m) => `아침 햇빛 ~${m}분`,
  hudPeakShort: "집중 피크",
  hudEveningCueLine1: "조명을 낮추고 취침 준비",
  hudEveningCueLine2: (riseClock) => `내일 일출 ${riseClock}`,
  hudPreDawnCueLine1: "일출 후 아침 햇빛 쬐기",
  hudPreDawnCueLine2: (riseClock, min) => `일출 ${riseClock} | 약${min}분`,
  hudRiseShort: "일출",
  hudSetShort: "일몰",
  hudCafShort: "카페인",
  hudCafPast: "지금은 자제",
  hudCafIn: (d) => `${d} 후`,
  hudHeroCafBefore: (clock, dur) => `카페인 ~${clock} (${dur} 남음)`,
  hudHeroCafAfter: "지금은 카페인 자제",
  hudPressureStatus: {
    DROP_ALERT: "급강하",
    WATCH: "하락주의",
    STABLE: "안정",
    RISING: "상승",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "기압 급하락 - 수분 섭취와 휴식",
    WATCH: "기압 하락세 - 페이스 조절",
    STABLE: "기압 안정 - 평소 페이스 유지",
    RISING: "기압 상승세 - 안정화 추세",
    UNAVAILABLE: "기압 데이터 없음",
  },
  hudSparkSpanLabel: (min, max) => `-12시간 (${min}-${max})`,
  hudSparkNowLabel: "현재",
  hudSparkSyncing: "12시간 추이 동기화 중...",
  hudEyeRestSec: (s) => `남은 ${s}초`,
  hudAqiTier: {
    GOOD: "좋음",
    MODERATE: "보통",
    USG: "민감",
    UNHEALTHY: "나쁨",
    VERY_UNHEALTHY: "매우나쁨",
    HAZARDOUS: "위험",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "참고 정보 전용 - 의학 조언 아님",
  hudWearingOn: "착용 중",
  hudWearingOff: "미착용",
  hudFocusModeShort: "집중",
  hudBreakModeShort: "휴식",
  hudRingFocusLabel: (m) => `집중 ${m}분`,
  hudRingBreakLabel: (m) => `휴식 ${m}분`,
  hudRingPausedLabel: "일시정지",
  hudRingBreakPausedLabel: "휴식정지",
  hudAutoBreakLabel: (m) => `자동 휴식 (${m}분)`,
  hudBreakDoneBanner: (m) => `[집중 ${m}분 완료] -> 자동 휴식`,
  hudBreakCueLine1: "6m 먼 곳을 보며 눈 휴식",
  hudBreakCueLine2: "물 한 잔으로 긴장 풀기",
  hudFocusAutoBreakHint: (b) => `완료 후 자동 ${b}분 휴식`,
  hudDoneSummary: (b, m) => `오늘 완료: ${b}회 (${m}분)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `사이클 ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `남음 ${mmss} · 사이클 ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "완료 · 60초"
      : status === "inactive"
        ? `${icon} ${secText} · 대기`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "잠시 숨을 고르며 리듬 정돈",
  hudBreatheDone: "60초 완료 - 탭하여 다시 시작",
  hudConstellationLabel: "달성",
  hudStreakShort: (d) => `연속 ${d}일`,
  hudWaterShort: "물",
  hudCoffeeShort: "커피",
  hudConstNode1: "햇빛",
  hudConstNode2: "카페인",
  hudConstNode3: "집중",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} 아침 햇빛 (10분+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `${clk} 이후 카페인 OFF` : "오후 카페인 OFF"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 집중 타이머 1회`,
  listRowWater: (c, g) => `물 ${c}/${g}잔 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `커피 ${c}잔 (자제 시간대)`
      : isPast
        ? `커피 ${c}잔 (지금은 자제)`
        : `커피 ${c}잔 [+1]`,
  listRowBackPage1: "-> 컨디션 (1/4)",

  menuPage1: "1/4 컨디션",
  menuPage2: "2/4 집중·휴식",
  menuPage3: "3/4 60초 호흡",
  menuPage4: "4/4 액션",
  menuSummaryCard: "요약 카드",
  menuBackExpanded: "기본 화면",
  menuBaroDetail: "12시간 기압상세",
  menuStartFocus: "집중 시작",
  menuPauseFocus: "일시정지",
  menuCyclePreset: "25/50/90 전환",
  menuSkipBreak: "휴식 건너뛰기",
  menuResetTimer: "타이머 초기화",
  menuBreathe60: "60초 호흡",
  menuWaterMinus: "물 -1잔",
  menuCoffeeMinus: "커피 -1잔",

  widgetTitle: "햇빛·기압",
  widgetLblCloud: "구름",
  widgetLblBaro: "기압",
  widgetLblRise: "일출",
  widgetLblSet: "일몰",
  widgetFoot: "Open-Meteo",
};

const DE: I18nStrings = {
  ...EN,
  appSubtitle: "Licht & Druck vereint, Fokus-Pause, Brillen-Aktionen",
  bridgeConnected: "Bridge: VERBUNDEN (Even G2)",
  bridgePreview: "Bridge: Browser-Vorschau",
  btnCardView: "Kartenansicht",
  btnExpandedView: "Vollansicht",
  btnPrev: "Zurueck",
  btnTap: "Tippen",
  btnHoldR: "Halten",
  btnHoldL: "60s Atem",
  btnDoubleExit: "2x Beenden",
  btnDoubleBack: "2x Zurueck",
  btnNext: "Weiter",
  labelLocation: "ORT",
  labelLanguage: "SPRACHE",
  btnUseGps: "GPS",
  btnRefresh: "Sync",
  tabCondition: "1. Zustand",
  tabFocusBreak: "2. Fokus",
  tabBreathe: "3. Atem",
  tabActions: "4. Aktionen",
  cardBreatheTitle: "3. 60s Atem-Reset (4-4-6)",
  btnOpenBaroDetail: "12h Druck & AQI",
  btnSkipBreak: "Pause ueberspr.",
  btnStartBreathe60: "60s Atem-Reset",
  metricCaffeine: "Koffein meiden ab",
  caffeineAnchorLabel: "Schlaffreundliche Koffeinzeit",
  caffeineAnchorNote: "Fuer besseren Schlaf nach dieser Zeit kein Koffein mehr.",
  caffeineOkHint: (clock) => `Fuer guten Schlaf ab ${clock} kein Koffein.`,
  caffeineWarnHint: (n) => `${n} spaete Tasse(n) in der Ruhezeit erfasst.`,
  streakBadge: (d) => `Serie: ${d}T`,
  chkCaffeineFull: "Spaet kein Koffein",
  chkCaffeineWithTime: (clock) => `Kein Koffein ab ${clock}`,
  chkFocusFull: "1 Fokus-Einheit abgeschlossen",
  checkinFocusHint: "Wird nach einer Fokus-Einheit auf Seite 2 automatisch abgehakt.",
  disclaimerInline: "Nur als Alltagshinweis - keine medizinische Beratung.",
  attributionHtml:
    '<strong>Datenquelle (CC BY 4.0):</strong> Wetter & Luftdruck von <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; Luftqualitaet von Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Kein API-Key noetig.',
  disclaimerFooterHtml:
    "<strong>Hinweis:</strong> Licht-, Luftdruck-, Wasser/Koffein-, Luftqualitaets- und Augenpausen-Signale dienen ausschliesslich der allgemeinen Orientierung und stellen keine medizinische Beratung dar.",

  hudHeaderP1: "1/4 ZUSTAND",
  hudHeaderBaroDetail: "1/4 DRUCK 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOKUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 60S ATEM | 4-4-6",
  hudHeaderP3: (s) => `4/4 AKTIONEN | ${s}T`,
  hudHeaderEyeRest: "20-20-20 AUGENPAUSE",
  hudFooterP1: "[Scroll] S. [Tap] Druck [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Zurueck zu Zustand (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP2Paused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathePaused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP3: "[Scroll] Wahl [Tap] +1/OK [Hold] S1 [2x] Exit",
  hudFooterCard: "[Tap/2x] Zurueck [Hold] Fokus [Scroll] S.",
  hudFooterEyeRest: "[Tap/2x] Weiter · 6m fernsehen",
  hudPhase: {
    MORNING_LIGHT: "MORGENLICHT",
    DEEP_WORK_PEAK: "FOKUS-HOCH",
    CAFFEINE_CUTOFF: "LETZTES KOFFEIN",
    SUNSET: "BIS SONNENUNTERGANG",
  },
  hudPhasePreDawn: "VOR SONNENAUFGANG",
  hudPhasePostSunset: "ABEND-RUHEPHASE",
  hudCloudLabel: "Wolken",
  hudOutLight: (m) => `Morgenlicht ~${m}m`,
  hudPeakShort: "Fokus-Hoch",
  hudEveningCueLine1: "Licht dimmen fuer guten Schlaf",
  hudEveningCueLine2: (riseClock) => `Sonnenaufgang ${riseClock}`,
  hudPreDawnCueLine1: "Morgenlicht nach Aufgang planen",
  hudPreDawnCueLine2: (riseClock, min) => `Aufgang ${riseClock} | ~${min}m`,
  hudRiseShort: "Aufg",
  hudSetShort: "Untg",
  hudCafShort: "Koffein",
  hudCafPast: "Jetzt koffeinfrei",
  hudHeroCafBefore: (clock, dur) => `Koffein bis ${clock} (${dur})`,
  hudHeroCafAfter: "Jetzt besser koffeinfrei",
  hudPressureStatus: {
    DROP_ALERT: "ABFALL",
    WATCH: "SINKEND",
    STABLE: "STABIL",
    RISING: "STEIGEND",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Starker Abfall - Wasser & Pausen",
    WATCH: "Leichter Abfall - ruhig takten",
    STABLE: "Druck stabil - normaler Takt",
    RISING: "Druck steigt - ruhiger Trend",
    UNAVAILABLE: "Keine Druckdaten",
  },
  hudAqiTier: {
    GOOD: "GUT",
    MODERATE: "OK",
    USG: "SENS",
    UNHEALTHY: "SCHLECHT",
    VERY_UNHEALTHY: "SEHR SCHL",
    HAZARDOUS: "GEFAHR",
    UNAVAILABLE: "N/A",
  },
  hudInfoOnlyShort: "Nur Hinweis - kein Arzt-Rat",
  hudWearingOn: "Getragen",
  hudWearingOff: "ABGESETZT",
  hudFocusModeShort: "FOKUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: (m) => `FOKUS ${m}m`,
  hudRingBreakLabel: (m) => `PAUSE ${m}m`,
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Auto-Pause (${m}m)`,
  hudBreakDoneBanner: (m) => `[Fokus ${m}m Fertig] -> Pause`,
  hudBreakCueLine1: "6m weit blicken fuer Augen",
  hudBreakCueLine2: "Ein Glas Wasser trinken",
  hudFocusAutoBreakHint: (b) => `Danach ${b}m Auto-Pause`,
  hudDoneSummary: (b, m) => `Heute: ${b} (${m}m)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `Zyklus ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Rest ${mmss} · Zyklus ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "FERTIG · 60s"
      : status === "inactive"
        ? `${icon} ${secText} · BEREIT`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "60s ruhiger Reset vor Fokus",
  hudBreatheDone: "60s fertig - Tippen Neustart",
  hudConstellationLabel: "Ziel",
  hudStreakShort: (d) => `Serie ${d}T`,
  hudWaterShort: "Wasser",
  hudCoffeeShort: "Kaffee",
  hudConstNode1: "Licht",
  hudConstNode2: "Koffein",
  hudConstNode3: "Fokus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Morgenlicht (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Kein Koffein ab ${clk}` : "Spaet kein Koffein"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 Fokus-Einheit`,
  listRowWater: (c, g) => `Wasser ${c}/${g} [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Kaffee ${c} (spaet)`
      : isPast
        ? `Kaffee ${c} (jetzt meiden)`
        : `Kaffee ${c} [+1]`,
  listRowBackPage1: "-> Zustand (1/4)",

  menuPage1: "1/4 Zustand",
  menuPage2: "2/4 Fokus",
  menuPage3: "3/4 60s Atem",
  menuPage4: "4/4 Aktionen",
  menuSummaryCard: "Kurz-Karte",
  menuBackExpanded: "Zurueck",
  menuBaroDetail: "12h Druck & AQI",
  menuStartFocus: "Fokus Start",
  menuPauseFocus: "Fokus Pause",
  menuCyclePreset: "25/50/90 Takt",
  menuSkipBreak: "Pause Ueberspr.",
  menuResetTimer: "Timer Reset",
  menuBreathe60: "60s Atem",
  menuWaterMinus: "Wasser -1",
  menuCoffeeMinus: "Kaffee -1",

  widgetTitle: "LICHT",
  widgetLblCloud: "Wolken",
  widgetLblBaro: "Druck",
  widgetLblRise: "Aufg",
  widgetLblSet: "Untg",
  widgetFoot: "Open-Meteo",
};

const FR: I18nStrings = {
  ...EN,
  appSubtitle: "Lumiere & pression unifies, focus-pause, actions lunettes",
  bridgeConnected: "Pont: CONNECTE (Even G2)",
  bridgePreview: "Pont: Apercu navigateur",
  btnCardView: "Vue carte",
  btnExpandedView: "Vue complete",
  btnPrev: "Prec",
  btnTap: "Tap",
  btnHoldR: "Maintien",
  btnHoldL: "Resp. 60s",
  btnDoubleExit: "2x Quitter",
  btnDoubleBack: "2x Retour",
  btnNext: "Suiv",
  labelLocation: "LIEU",
  labelLanguage: "LANGUE",
  btnUseGps: "GPS",
  btnRefresh: "Sync",
  tabCondition: "1. Etat",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Actions",
  cardBreatheTitle: "3. Respiration 60s (4-4-6)",
  btnOpenBaroDetail: "Courbe 12h",
  btnSkipBreak: "Passer pause",
  btnStartBreathe60: "Respiration 60s",
  metricCaffeine: "Eviter cafeine apres",
  caffeineAnchorLabel: "Repere cafeine & sommeil",
  caffeineAnchorNote: "Pour preserver le sommeil, evitez la cafeine apres cette heure.",
  caffeineOkHint: (clock) => `Pour mieux dormir, evitez la cafeine apres ${clock}.`,
  caffeineWarnHint: (n) => `${n} tasse(s) tardive(s) enregistree(s).`,
  streakBadge: (d) => `Serie: ${d}j`,
  chkCaffeineFull: "Sans cafeine tard",
  chkCaffeineWithTime: (clock) => `Sans cafeine apres ${clock}`,
  chkFocusFull: "1 session focus terminee",
  checkinFocusHint: "Se coche automatiquement apres une session sur la page 2.",
  disclaimerInline: "Information bien-etre uniquement - pas un avis medical.",
  attributionHtml:
    '<strong>Attribution (CC BY 4.0):</strong> Meteo et pression par <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> ; qualite de l\'air par Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Sans cle API.',
  disclaimerFooterHtml:
    "<strong>Avertissement:</strong> Les reperes de lumiere, pression, eau/cafeine, qualite de l'air et pause visuelle sont fournis a titre informatif uniquement et ne constituent pas un avis medical.",

  hudHeaderP1: "1/4 ETAT DU JOUR",
  hudHeaderBaroDetail: "1/4 PRESSION 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 ACTIONS | ${s}j`,
  hudHeaderEyeRest: "PAUSE YEUX 20-20-20",
  hudFooterP1: "[Scroll] P. [Tap] Courbe [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Retour Etat (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Cycle [Scroll] P. [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Cycle [Scroll] P. [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterP2Paused: "[Tap] Suite [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreathePaused: "[Tap] Suite [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterP3: "[Scroll] Choix [Tap] +1/OK [Hold] P1 [2x] Exit",
  hudFooterCard: "[Tap/2x] Retour [Hold] Focus [Scroll] P.",
  hudFooterEyeRest: "[Tap/2x] Fermer · Regard 6m",
  hudPhase: {
    MORNING_LIGHT: "LUMIERE MATIN",
    DEEP_WORK_PEAK: "PIC FOCUS",
    CAFFEINE_CUTOFF: "DERNIERE CAFEINE",
    SUNSET: "AVANT COUCHER",
  },
  hudPhasePreDawn: "AVANT LEVER",
  hudPhasePostSunset: "SOIREE CALME",
  hudCloudLabel: "Nuages",
  hudOutLight: (m) => `Lumiere matin ~${m}m`,
  hudPeakShort: "Pic focus",
  hudEveningCueLine1: "Baisser lumiere pour dormir",
  hudEveningCueLine2: (riseClock) => `Prochain lever ${riseClock}`,
  hudPreDawnCueLine1: "Prevoir lumiere apres lever",
  hudPreDawnCueLine2: (riseClock, min) => `Lever ${riseClock} | ~${min}m`,
  hudRiseShort: "Lev",
  hudSetShort: "Cou",
  hudCafShort: "Cafeine",
  hudCafPast: "Eviter cafeine",
  hudHeroCafBefore: (clock, dur) => `Cafeine jusqu'a ${clock} (${dur})`,
  hudHeroCafAfter: "Eviter la cafeine",
  hudPressureStatus: {
    DROP_ALERT: "CHUTE",
    WATCH: "BAISSE",
    STABLE: "STABLE",
    RISING: "HAUSSE",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Chute pression - eau & pauses",
    WATCH: "Baisse moderee - garder le rythme",
    STABLE: "Pression stable - rythme normal",
    RISING: "Pression en hausse - temps calme",
    UNAVAILABLE: "Pression indisponible",
  },
  hudInfoOnlyShort: "Info seulement - non medical",
  hudWearingOn: "Portees",
  hudWearingOff: "RETIREES",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: (m) => `FOCUS ${m}m`,
  hudRingBreakLabel: (m) => `PAUSE ${m}m`,
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Pause auto (${m}m)`,
  hudBreakDoneBanner: (m) => `[Focus ${m}m Fini] -> Pause`,
  hudBreakCueLine1: "Regardez a 6m pour les yeux",
  hudBreakCueLine2: "Buvez un verre d'eau",
  hudFocusAutoBreakHint: (b) => `Pause auto ${b}m a la fin`,
  hudDoneSummary: (b, m) => `Fait: ${b} (${m}m)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `Cycle ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Reste ${mmss} · Cycle ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "FINI · 60s"
      : status === "inactive"
        ? `${icon} ${secText} · PRET`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "Reset calme 60s avant focus",
  hudBreatheDone: "60s termine - Tap relancer",
  hudConstellationLabel: "Fait",
  hudStreakShort: (d) => `Serie ${d}j`,
  hudWaterShort: "Eau",
  hudCoffeeShort: "Cafe",
  hudConstNode1: "Matin",
  hudConstNode2: "Cafeine",
  hudConstNode3: "Focus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Lumiere matin (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Sans cafeine apres ${clk}` : "Sans cafeine tard"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 session focus`,
  listRowWater: (c, g) => `Eau ${c}/${g} verres [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Cafe ${c} (tardif)`
      : isPast
        ? `Cafe ${c} (a eviter)`
        : `Cafe ${c} [+1]`,
  listRowBackPage1: "-> Etat (1/4)",

  menuPage1: "1/4 Etat",
  menuPage2: "2/4 Focus",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Actions",
  menuSummaryCard: "Carte Resume",
  menuBackExpanded: "Vue Complete",
  menuBaroDetail: "Courbe 12h",
  menuStartFocus: "Lancer Focus",
  menuPauseFocus: "Pause Focus",
  menuCyclePreset: "Cycle 25/50/90",
  menuSkipBreak: "Passer Pause",
  menuResetTimer: "Reinit Chrono",
  menuBreathe60: "Resp. 60s",
  menuWaterMinus: "Eau -1",
  menuCoffeeMinus: "Cafe -1",

  widgetTitle: "LUMIERE",
  widgetLblCloud: "Nuages",
  widgetLblBaro: "Pression",
  widgetLblRise: "Lever",
  widgetLblSet: "Coucher",
  widgetFoot: "Open-Meteo",
};

const ES: I18nStrings = {
  ...EN,
  appSubtitle: "Luz y presion unificados, foco-pausa, acciones en gafas",
  bridgeConnected: "Puente: CONECTADO (Even G2)",
  bridgePreview: "Puente: Vista previa",
  btnCardView: "Tarjeta",
  btnExpandedView: "Vista normal",
  btnPrev: "Ant",
  btnTap: "Toque",
  btnHoldR: "Mantener",
  btnHoldL: "Resp. 60s",
  btnDoubleExit: "2x Salir",
  btnDoubleBack: "2x Volver",
  btnNext: "Sig",
  labelLocation: "UBICACION",
  labelLanguage: "IDIOMA",
  btnUseGps: "GPS",
  btnRefresh: "Sync",
  tabCondition: "1. Estado",
  tabFocusBreak: "2. Foco",
  tabBreathe: "3. Resp.",
  tabActions: "4. Acciones",
  cardBreatheTitle: "3. Respirar 60s (4-4-6)",
  btnOpenBaroDetail: "Curva 12h",
  btnSkipBreak: "Saltar pausa",
  btnStartBreathe60: "Respirar 60s",
  metricCaffeine: "Evitar cafeina tras",
  caffeineAnchorLabel: "Guia de cafeina y sueno",
  caffeineAnchorNote: "Para cuidar tu sueno, evita cafeina despues de esta hora.",
  caffeineOkHint: (clock) => `Para dormir mejor, evita cafeina tras ${clock}.`,
  caffeineWarnHint: (n) => `${n} taza(s) tardia(s) en horario de descanso.`,
  streakBadge: (d) => `Racha: ${d}d`,
  chkCaffeineFull: "Sin cafeina tarde",
  chkCaffeineWithTime: (clock) => `Sin cafeina tras ${clock}`,
  chkFocusFull: "1 sesion de foco completada",
  checkinFocusHint: "Se marca automaticamente al terminar una sesion en la pagina 2.",
  disclaimerInline: "Solo guia informativa - no es consejo medico ni diagnostico.",
  attributionHtml:
    '<strong>Atribucion (CC BY 4.0):</strong> Clima y presion de <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; calidad del aire de Open-Meteo y <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Sin clave API.',
  disclaimerFooterHtml:
    "<strong>Aviso informativo:</strong> Las senales circadianas, de presion, agua/cafeina, aire y descanso visual son solo orientativas y no constituyen consejo medico.",

  hudHeaderP1: "1/4 ESTADO",
  hudHeaderBaroDetail: "1/4 PRESION 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCO & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 ACCIONES | ${s}d`,
  hudHeaderEyeRest: "DESCANSO 20-20-20",
  hudFooterP1: "[Scroll] P. [Tap] Curva [Hold] Sync [2x] Salir",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Volver a Estado (1/4)",
  hudFooterP2: "[Tap] Inicio [Hold] Ciclo [Scroll] P. [2x] Salir",
  hudFooterP2Idle: "[Tap] Inicio [Hold] Ciclo [Scroll] P. [2x] Salir",
  hudFooterP2Running: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterP2Paused: "[Tap] Seguir [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreathe60: "[Tap] Inicio [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreatheIdle: "[Tap] Inicio [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreatheRunning: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreathePaused: "[Tap] Seguir [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterP3: "[Scroll] Elegir [Tap] +1/OK [Hold] P1 [2x] Salir",
  hudFooterCard: "[Tap/2x] Volver [Hold] Foco [Scroll] P.",
  hudFooterEyeRest: "[Tap/2x] Cerrar · Mira a 6m",
  hudPhase: {
    MORNING_LIGHT: "LUZ MANANA",
    DEEP_WORK_PEAK: "PICO DE FOCO",
    CAFFEINE_CUTOFF: "ULTIMA CAFEINA",
    SUNSET: "HASTA OCASO",
  },
  hudPhasePreDawn: "ANTES ALBA",
  hudPhasePostSunset: "CALMA NOCTURNA",
  hudCloudLabel: "Nubes",
  hudOutLight: (m) => `Luz manana ~${m}m`,
  hudPeakShort: "Pico foco",
  hudEveningCueLine1: "Baja luces y prepara sueno",
  hudEveningCueLine2: (riseClock) => `Proximo alba ${riseClock}`,
  hudPreDawnCueLine1: "Luz exterior tras el alba",
  hudPreDawnCueLine2: (riseClock, min) => `Alba ${riseClock} | ~${min}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Ocaso",
  hudCafShort: "Cafeina",
  hudCafPast: "Mejor sin cafeina",
  hudHeroCafBefore: (clock, dur) => `Cafeina hasta ${clock} (${dur})`,
  hudHeroCafAfter: "Mejor sin cafeina ahora",
  hudPressureStatus: {
    DROP_ALERT: "CAIDA",
    WATCH: "BAJANDO",
    STABLE: "ESTABLE",
    RISING: "SUBIENDO",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Caida fuerte - agua y pausas",
    WATCH: "Baja moderada - regula ritmo",
    STABLE: "Presion estable - ritmo normal",
    RISING: "Presion en alza - tiempo estable",
    UNAVAILABLE: "Sin datos de presion",
  },
  hudInfoOnlyShort: "Solo guia - no es consejo medico",
  hudWearingOn: "Puestas",
  hudWearingOff: "QUITADAS",
  hudFocusModeShort: "FOCO",
  hudBreakModeShort: "PAUSA",
  hudRingFocusLabel: (m) => `FOCO ${m}m`,
  hudRingBreakLabel: (m) => `PAUSA ${m}m`,
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: (m) => `[Foco ${m}m Listo] -> Pausa`,
  hudBreakCueLine1: "Mira a 6m para descansar ojos",
  hudBreakCueLine2: "Toma un vaso de agua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m al acabar`,
  hudDoneSummary: (b, m) => `Hoy: ${b} (${m}m)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `Ciclo ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Resta ${mmss} · Ciclo ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "LISTO · 60s"
      : status === "inactive"
        ? `${icon} ${secText} · LISTO`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "Reset tranquilo de 60s",
  hudBreatheDone: "60s listo - Toque reiniciar",
  hudConstellationLabel: "Hecho",
  hudStreakShort: (d) => `Racha ${d}d`,
  hudWaterShort: "Agua",
  hudCoffeeShort: "Cafe",
  hudConstNode1: "Luz",
  hudConstNode2: "Cafeina",
  hudConstNode3: "Foco",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Luz manana (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Sin cafeina tras ${clk}` : "Sin cafeina tarde"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 sesion de foco`,
  listRowWater: (c, g) => `Agua ${c}/${g} vasos [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Cafe ${c} (tardio)`
      : isPast
        ? `Cafe ${c} (evitar ahora)`
        : `Cafe ${c} [+1]`,
  listRowBackPage1: "-> Estado (1/4)",

  menuPage1: "1/4 Estado",
  menuPage2: "2/4 Foco",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Acciones",
  menuSummaryCard: "Tarjeta Resumen",
  menuBackExpanded: "Volver",
  menuBaroDetail: "Curva 12h",
  menuStartFocus: "Iniciar Foco",
  menuPauseFocus: "Pausar Foco",
  menuCyclePreset: "Ciclo 25/50/90",
  menuSkipBreak: "Saltar Pausa",
  menuResetTimer: "Reiniciar",
  menuBreathe60: "Respirar 60s",
  menuWaterMinus: "Agua -1",
  menuCoffeeMinus: "Cafe -1",

  widgetTitle: "LUZ SOLAR",
  widgetLblCloud: "Nubes",
  widgetLblBaro: "Presion",
  widgetLblRise: "Alba",
  widgetLblSet: "Ocaso",
  widgetFoot: "Open-Meteo",
};

const IT: I18nStrings = {
  ...EN,
  appSubtitle: "Luce e pressione unificati, focus-pausa, azioni occhiali",
  bridgeConnected: "Bridge: CONNESSO (Even G2)",
  bridgePreview: "Bridge: Anteprima browser",
  btnCardView: "Scheda",
  btnExpandedView: "Vista normale",
  btnPrev: "Prec",
  btnTap: "Tap",
  btnHoldR: "Tieni",
  btnHoldL: "Respiro 60s",
  btnDoubleExit: "2x Esci",
  btnDoubleBack: "2x Indietro",
  btnNext: "Succ",
  labelLocation: "LUOGO",
  labelLanguage: "LINGUA",
  btnUseGps: "GPS",
  btnRefresh: "Sync",
  tabCondition: "1. Stato",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Azioni",
  cardBreatheTitle: "3. Respiro 60s (4-4-6)",
  btnOpenBaroDetail: "Curva 12h",
  btnSkipBreak: "Salta pausa",
  btnStartBreathe60: "Respiro 60s",
  metricCaffeine: "Evita caffeina dopo",
  caffeineAnchorLabel: "Guida caffeina e sonno",
  caffeineAnchorNote: "Per dormire bene, evita la caffeina dopo questo orario.",
  caffeineOkHint: (clock) => `Per dormire meglio, evita caffeina dopo le ${clock}.`,
  caffeineWarnHint: (n) => `${n} tazza/e tardiva/e registrata/e.`,
  streakBadge: (d) => `Serie: ${d}g`,
  chkCaffeineFull: "Niente caffeina tardi",
  chkCaffeineWithTime: (clock) => `No caffeina dopo ${clock}`,
  chkFocusFull: "1 sessione focus completata",
  checkinFocusHint: "Si seleziona automaticamente al termine di una sessione a pagina 2.",
  disclaimerInline: "Solo guida informativa - non e parere medico o diagnosi.",
  attributionHtml:
    '<strong>Attribuzione (CC BY 4.0):</strong> Meteo e pressione da <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; qualita aria da Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). Nessuna API key.',
  disclaimerFooterHtml:
    "<strong>Nota informativa:</strong> I segnali circadiani, di pressione, acqua/caffeina, aria e pausa visiva sono puramente informativi e non costituiscono consulenza medica.",

  hudHeaderP1: "1/4 STATO",
  hudHeaderBaroDetail: "1/4 PRESSIONE 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESPIRO 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 AZIONI | ${s}g`,
  hudHeaderEyeRest: "PAUSA OCCHI 20-20-20",
  hudFooterP1: "[Scroll] P. [Tap] Curva [Hold] Sync [2x] Esci",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Torna a Stato (1/4)",
  hudFooterP2: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Idle: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Running: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP2Paused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathe60: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheIdle: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheRunning: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathePaused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP3: "[Scroll] Scelta [Tap] +1/OK [Hold] P1 [2x] Esci",
  hudFooterCard: "[Tap/2x] Indietro [Hold] Focus [Scroll] P.",
  hudFooterEyeRest: "[Tap/2x] Chiudi · Guarda 6m",
  hudPhase: {
    MORNING_LIGHT: "LUCE MATTINA",
    DEEP_WORK_PEAK: "PICCO FOCUS",
    CAFFEINE_CUTOFF: "ULTIMA CAFFEINA",
    SUNSET: "AL TRAMONTO",
  },
  hudPhasePreDawn: "PRIMA ALBA",
  hudPhasePostSunset: "RELAX SERALE",
  hudCloudLabel: "Nuvole",
  hudOutLight: (m) => `Luce mattino ~${m}m`,
  hudPeakShort: "Picco focus",
  hudEveningCueLine1: "Abbassa luci e prepara sonno",
  hudEveningCueLine2: (riseClock) => `Prossima alba ${riseClock}`,
  hudPreDawnCueLine1: "Luce esterna dopo l'alba",
  hudPreDawnCueLine2: (riseClock, min) => `Alba ${riseClock} | ~${min}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Tram",
  hudCafShort: "Caffeina",
  hudCafPast: "Meglio senza caffeina",
  hudHeroCafBefore: (clock, dur) => `Caffeina fino ${clock} (${dur})`,
  hudHeroCafAfter: "Meglio senza caffeina",
  hudPressureStatus: {
    DROP_ALERT: "CALO",
    WATCH: "IN CALO",
    STABLE: "STABILE",
    RISING: "IN SALITA",
    UNAVAILABLE: "N/A",
  },
  hudPressureCue: {
    DROP_ALERT: "Calo netto - acqua e pause",
    WATCH: "Calo lieve - ritmo costante",
    STABLE: "Pressione stabile - ritmo normale",
    RISING: "Pressione in rialzo - stabile",
    UNAVAILABLE: "Pressione non disp.",
  },
  hudInfoOnlyShort: "Solo info - non parere medico",
  hudWearingOn: "Indossati",
  hudWearingOff: "RIMOSSI",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "PAUSA",
  hudRingFocusLabel: (m) => `FOCUS ${m}m`,
  hudRingBreakLabel: (m) => `PAUSA ${m}m`,
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: (m) => `[Focus ${m}m Fatto] -> Pausa`,
  hudBreakCueLine1: "Guarda a 6m per gli occhi",
  hudBreakCueLine2: "Bevi un bicchiere d'acqua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m al termine`,
  hudDoneSummary: (b, m) => `Oggi: ${b} (${m}m)`,
  hudBreatheInhaleShort: "INHALE",
  hudBreatheHoldShort: "HOLD",
  hudBreatheExhaleShort: "EXHALE",
  hudBreatheCycle: (c, t) => `Ciclo ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Resta ${mmss} · Ciclo ${c}/${t}`,
  hudBreathePhaseSub: (icon, secText, status) =>
    status === "completed"
      ? "FATTO · 60s"
      : status === "inactive"
        ? `${icon} ${secText} · PRONTO`
        : `${icon} ${secText}`,
  hudBreatheCalmCue: "Reset calmo 60s prima focus",
  hudBreatheDone: "60s completato - Tap riavvia",
  hudConstellationLabel: "Fatto",
  hudStreakShort: (d) => `Serie ${d}g`,
  hudWaterShort: "Acqua",
  hudCoffeeShort: "Caffe",
  hudConstNode1: "Luce",
  hudConstNode2: "Caffeina",
  hudConstNode3: "Focus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Luce mattino (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `No caffeina dopo ${clk}` : "Stop caffeina sera"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 sessione focus`,
  listRowWater: (c, g) => `Acqua ${c}/${g} bicch. [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Caffe ${c} (tardivo)`
      : isPast
        ? `Caffe ${c} (evita ora)`
        : `Caffe ${c} [+1]`,
  listRowBackPage1: "-> Stato (1/4)",

  menuPage1: "1/4 Stato",
  menuPage2: "2/4 Focus",
  menuPage3: "3/4 Respiro 60s",
  menuPage4: "4/4 Azioni",
  menuSummaryCard: "Scheda Sintesi",
  menuBackExpanded: "Vista Completa",
  menuBaroDetail: "Curva 12h",
  menuStartFocus: "Avvia Focus",
  menuPauseFocus: "Pausa Focus",
  menuCyclePreset: "Ciclo 25/50/90",
  menuSkipBreak: "Salta Pausa",
  menuResetTimer: "Azzera Timer",
  menuBreathe60: "Respiro 60s",
  menuWaterMinus: "Acqua -1",
  menuCoffeeMinus: "Caffe -1",

  widgetTitle: "LUCE",
  widgetLblCloud: "Nuvole",
  widgetLblBaro: "Press.",
  widgetLblRise: "Alba",
  widgetLblSet: "Tram.",
  widgetFoot: "Open-Meteo",
};

const DICTIONARY: Record<LanguageCode, I18nStrings> = {
  en: EN,
  ja: JA,
  zh: ZH,
  ko: KO,
  de: DE,
  fr: FR,
  es: ES,
  it: IT,
};

export function isSupportedLanguage(code: unknown): code is LanguageCode {
  return typeof code === "string" && (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

export function detectInitialLanguage(navLanguage?: string): LanguageCode {
  const raw =
    navLanguage ??
    (typeof navigator !== "undefined" ? navigator.language || "en" : "en");
  const prefix = raw.toLowerCase().split(/[-_]/)[0];
  if (isSupportedLanguage(prefix)) return prefix;
  return "en";
}

export function getStrings(lang: LanguageCode): I18nStrings {
  return DICTIONARY[lang] ?? EN;
}
