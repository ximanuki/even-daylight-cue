import type {
  AirQualityVerdict,
  AqiTier,
  Breathe60Phase,
  Breathe60Status,
  CircadianPhaseId,
  FocusTimerStatus,
  HumidityComfortTier,
  LanguageCode,
  PressureStatus,
  UvTier,
  WeatherConditionKind,
  WindTier,
} from "./types";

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
  uiThemeAuto: string;
  uiThemeLight: string;
  uiThemeDark: string;
  uiBreatheRhythmTag: string;
  uiQuickCitiesAria: string;
  controlsDetailsSummary: string;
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
  gpsCurrentLabel: string;
  gpsLocalLabel: string;
  syncRefreshing: string;
  syncJustNow: string;
  syncMinsAgo: (m: number) => string;
  syncOfflineCached: (m: number) => string;
  syncOfflineEmpty: string;
  syncWaiting: string;
  badgeOffline: string;
  badgeSyncing: string;
  toastUpdated: string;
  toastOfflineCached: string;
  toastGpsUnavailable: string;
  toastGpsDeclined: string;
  bannerExitPreview: string;
  focusStatusLabel: Record<FocusTimerStatus, string>;
  breatheStatusLabel: Record<Breathe60Status, string>;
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
  companionCafAfter: (clock: string) => string;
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
  companionPressureDeltaParts: (d3: string, d6: string) => [string, string];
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
  hydrationGoalReachedDropHint: string;
  hydrationGoalReachedHint: string;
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

  // Companion UI Sentence/Title-case status badges (zero ALL-CAPS in Western locales)
  companionPhase: Record<CircadianPhaseId, string>;
  companionPhasePreDawn: string;
  companionPhasePostSunset: string;
  companionPressureStatus: Record<PressureStatus, string>;
  companionAqiTier: Record<AqiTier, string>;
  companionWearingOff: string;
  companionBreakStatus: string;

  // G2 HUD strings (STRICTLY ZERO EMOJIS, crisp for 576x288)
  hudHeaderP1: string;
  hudHeaderBaroDetail: string;
  hudHeaderP2: (todayMins: number) => string;
  hudHeaderBreathe60: string;
  hudHeaderP3: (streak: number) => string;
  hudHeaderCard: string;
  hudHeaderEyeRest: string;
  hudCachedTag: string;
  hudSolarSyncing: string;
  hudArcCafLabel: (clock: string) => string;
  hudDialDrop: string;
  hudDialRun: string;
  hudDialCue: string;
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
  hudP2LogLabel: string;
  hudBreatheInhaleShort: string;
  hudBreatheHoldShort: string;
  hudBreatheExhaleShort: string;
  hudBreatheCycle: (cur: number, total: number) => string;
  hudBreatheOverall: (mmss: string, cur: number, total: number) => string;
  hudBreathePhaseSub: (
    icon: string,
    phase: Breathe60Phase,
    secText: string,
    status: Breathe60Status
  ) => string;
  hudBreatheCalmCue: string;
  hudBreatheDone: string;
  hudEyeRestHeadline: string;
  hudEyeRestSub: string;
  hudEyeRestSec: (sec: number) => string;

  // Page 4 Left Progress & Virtual List rows (<= 60 UTF-8 bytes, ZERO emojis!)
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
  listRowWater: (cups: number, goal: number, isDryAir?: boolean) => string;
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

  // v0.7.0 Everyday Weather, Body-Comfort, Focus Finish, Breathing Coaching & Dry-Air Water Goal
  weatherCondition: Record<WeatherConditionKind, string>;
  humidityComfort: Record<HumidityComfortTier, string>;
  airVerdict: Record<AirQualityVerdict, string>;
  airVerdictCue: Record<AirQualityVerdict, string>;
  uvTierLabel: Record<UvTier, string>;
  windTierLabel: Record<WindTier, string>;
  hudFeelsShort: (tempStr: string) => string;
  hudRainShort: (pct: number | null, umbrella: boolean) => string;
  hudHumidityLine: (pct: number, tier: string) => string;
  hudUvWindShort: (uvLbl: string, windLbl: string) => string;
  hudAirLabel: string;
  hudAirLine: (verdict: AirQualityVerdict) => string;
  hudBaroSummary: (status: string, hpa: string, d3: string) => string;
  hudBaroDeltaLabel: string;
  hudHiLoShort: (maxC: string, minC: string) => string;
  hudForecastNow: string;
  hudForecastHourLabel: (hh: string) => string;
  hudActionUmbrella: (hh: string | null) => string;
  hudActionAirElevated: string;
  hudActionAirHigh: string;
  hudActionBaroDrop: string;
  hudActionDryAir: string;
  hudActionHighUv: string;
  hudActionComfort: string;
  hudActionEvening: string;
  hudFocusEndsAt: (clock: string) => string;
  hudFocusTodayGoal: (done: number, target: number, mins: number, streak: number) => string;
  hudFocusEnvBaroCue: string;
  hudFocusEnvDryCue: string;
  hudFocusEnvAirElevated: string;
  hudFocusEnvAirHigh: string;
  hudFocusEnvCalmCue: string;
  hudBreathePhaseLine: (phaseName: string, secText: string, cur: number, total: number) => string;
  hudBreatheLeftOnly: (mmss: string) => string;
  hudBreatheTipIdle: string;
  hudBreatheTipInhale: string;
  hudBreatheTipHold: string;
  hudBreatheTipExhale: string;
  hudBreatheTipPaused: string;
  hudBreatheTipDone: string;
  hudBreatheTodayCount: (count: number) => string;
  hudBreatheShortCount: (count: number) => string;
  hudDryWaterBonusHint: string;
  hudDryBadgeShort: string;
  companionForecast12hTitle: string;
  companionHiLoRainLabel: string;
  companionHumidityLabel: string;
  companionUvWindLabel: string;

  // v0.7.1 Borderless Dual-Canvas Optical Hairline Page 1/4 helpers
  hudArcHumidity: (pct: number, tier: HumidityComfortTier) => string;
  hudArcCountdown: (isNight: boolean, dur: string) => string;
  hudHeroEyebrow: (cond: string, maxC: number | null, minC: number | null) => string;
  hudHeroRainCalm: (pct: number | null) => string;
  hudHeroRainPctOnly: (pct: number | null) => string;
  hudUmbrellaPill: string;
  hudAirShortVerdict: Record<AirQualityVerdict, string>;
  hudAirBadge: Record<AirQualityVerdict, string>;
  hudSubNightLine: (riseClock: string) => string;
  hudSubDayLine: (setClock: string, dur: string) => string;
  hudActionRainContext: (hh: string | null) => string;
  hudActionAirIndoorCue: string;
}

const EN: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Weather, comfort, focus timer & daily log synced to Even G2",
  bridgeConnecting: "Connecting...",
  bridgeConnected: "G2 Connected",
  bridgePreview: "Browser Preview",
  btnCardView: "Summary",
  btnExpandedView: "Standard",
  hudMirrorLabel: "G2 Screen Preview",
  hudModeExpanded: (p) => `Page ${p}/4`,
  hudModeBaroDetail: "12h Forecast & Pressure",
  hudModeCard: "Summary View",
  hudModeBreathe60: "60s Breathing",
  hudModeEyeRest: "Eye Rest (20-20-20)",
  uiThemeAuto: "Theme: Auto",
  uiThemeLight: "Theme: Light",
  uiThemeDark: "Theme: Dark",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "Quick city presets",
  controlsDetailsSummary: "Test Controls",
  controlsLabel: "Test:",
  btnPrev: "Prev",
  btnTap: "Tap",
  btnHoldR: "Hold",
  btnHoldL: "60s Breathe",
  btnDoubleExit: "2x: Exit",
  btnDoubleBack: "2x: Back",
  btnNext: "Next",
  labelLocation: "Location",
  labelLanguage: "Language",
  btnUseGps: "Use Current Location",
  btnRefresh: "Refresh",
  sourcePreset: "Preset",
  sourceGps: "GPS",
  sourceBridgeGps: "Even App GPS",
  gpsCurrentLabel: "Current Location",
  gpsLocalLabel: "Current Location",
  syncRefreshing: "Syncing...",
  syncJustNow: "Just now",
  syncMinsAgo: (m) => `${m}m ago`,
  syncOfflineCached: (m) => `Offline · ${m}m ago`,
  syncOfflineEmpty: "Offline · No saved data",
  syncWaiting: "Waiting for data...",
  badgeOffline: "Offline",
  badgeSyncing: "Loading",
  toastUpdated: "Updated",
  toastOfflineCached: "Offline - saved data",
  toastGpsUnavailable: "Location unavailable",
  toastGpsDeclined: "Location declined - using preset",
  bannerExitPreview: "On G2: opens exit confirm",
  focusStatusLabel: {
    idle: "Idle",
    running: "Active",
    paused: "Paused",
    completed: "Done",
  },
  breatheStatusLabel: {
    inactive: "Ready",
    running: "Breathing",
    paused: "Paused",
    completed: "Done",
  },
  tabCondition: "1. Today",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Breathe",
  tabActions: "4. Log",
  cardConditionTitle: "1. Today's Weather & Comfort",
  cardBaroDetailTitle: "12h Forecast, Pressure & Air",
  cardFocusTitle: "2. Focus Timer",
  cardBreatheTitle: "3. 60s Breathing (4-4-6)",
  cardActionsTitle: "4. Daily Log",
  btnOpenBaroDetail: "12h Forecast & Pressure",
  btnSkipBreak: "Skip Break",
  btnStartBreathe60: "Start 60s Breathing",
  metricMorningLight: "Morning Light (est.)",
  metricDeepWork: "Focus Peak",
  metricCaffeine: "Limit Caffeine",
  metricSunset: "Sunset",
  metricNextSunrise: "Next Sunrise",
  companionCafAfter: (clock) => `After ${clock}`,
  caffeineAnchorLabel: "Caffeine Cutoff Rule",
  caffeineAnchorNote: "For better sleep, avoid caffeine after this time.",
  caffeineOptSunset3: "3h before sunset (default)",
  caffeineOptSunset2: "2h before sunset",
  caffeineOptSunset4: "4h before sunset",
  caffeineOptBed22: "Bedtime 22:00 (after 13:00)",
  caffeineOptBed23: "Bedtime 23:00 (after 14:00)",
  caffeineOptBed24: "Bedtime 00:00 (after 15:00)",
  labelSurfacePressure: "Barometric Pressure",
  labelUsAqi: "Air Comfort",
  companionPressureDeltas: (d3, d6) => `3h ${d3} / 6h ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3h ${d3}`, `6h ${d6} hPa`],
  disclaimerInline: "Informational wellness cue only - not medical advice or diagnosis.",
  btnStartFocus: (m, b) => `Start ${m}/${b}m`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Resume",
  btnReset: "Reset",
  focusModeFocusBadge: "Focus",
  focusModeBreakBadge: (b) => `Auto Break (${b}m)`,
  focusTodaySummary: (sessions, mins) => `Today: ${sessions} (${mins}m)`,
  hydrationTitle: "Water (cups)",
  hydrationGoalLabel: "Daily goal (cups)",
  hydrationDropHint: "Pressure dip detected - consider a glass of water.",
  hydrationGoalReachedDropHint: "Goal reached (stay hydrated during pressure dip).",
  hydrationGoalReachedHint: "Daily hydration goal reached.",
  caffeineTitle: "Caffeine (cups)",
  caffeineOkHint: (clock) => `For better sleep, avoid caffeine after ${clock}.`,
  caffeineWarnHint: (n) => `Logged ${n} cup(s) in the avoid-caffeine window.`,
  dailyRhythmHeader: "Today's Rhythm",
  todayCount: (d, full) => `${d}/3 today${full ? " · Done" : ""}`,
  streakBadge: (d) => `Streak ${d}d`,
  chkDaylightFull: "Morning light (10m+)",
  chkCaffeineFull: "Avoided late caffeine",
  chkCaffeineWithTime: (clock) => `Avoided caffeine after ${clock}`,
  chkFocusFull: "1 Focus session completed",
  checkinFocusHint: "Checked automatically when a focus session finishes.",
  hardwareSectionTitle: "Glasses Features",
  toggleAutoPauseLabel: "Auto-pause when glasses removed",
  toggleAutoPauseHint: "Pauses focus when removed and resumes when worn again.",
  toggleImuLabel: "Eye-rest reminder (20-20-20)",
  toggleImuHint: "OFF by default. Prompts a 20s eye rest if looking down during Focus.",
  btnPreviewEyeRest: "Test Display",
  attributionHtml:
    '<strong>Data Attribution (CC BY 4.0):</strong> Weather, solar, and barometric data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; air quality data by Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a> under CC BY 4.0. <span class="nowrap-phrase">No API keys required.</span>',
  disclaimerFooterHtml:
    "<strong>Informational Disclaimer:</strong> Daylight windows, barometric pressure cues, hydration/caffeine logs, eye-rest reminders, and air-quality indicators are provided strictly for daily routine awareness and do not constitute medical advice, diagnosis, or treatment.",
  logSummary: "Activity & Sync Log",

  companionPhase: {
    MORNING_LIGHT: "Morning light",
    DEEP_WORK_PEAK: "Focus peak",
    CAFFEINE_CUTOFF: "Last caffeine",
    SUNSET: "Until sunset",
  },
  companionPhasePreDawn: "Before sunrise",
  companionPhasePostSunset: "Evening rest",
  companionPressureStatus: {
    DROP_ALERT: "Drop alert",
    WATCH: "Watch",
    STABLE: "Stable",
    RISING: "Rising",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "Good",
    MODERATE: "Moderate",
    USG: "Sensitive",
    UNHEALTHY: "Poor",
    VERY_UNHEALTHY: "Very poor",
    HAZARDOUS: "Hazardous",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "Off-head",
  companionBreakStatus: "Break",

  hudHeaderP1: "1/4 TODAY",
  hudHeaderBaroDetail: "1/4 12H FORECAST",
  hudHeaderP2: (m) => `2/4 FOCUS & BREAK | ${m}m`,
  hudHeaderBreathe60: "3/4 BREATHE 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DAILY LOG | ${s}d`,
  hudHeaderCard: "TODAY & FOCUS",
  hudHeaderEyeRest: "EYE REST (20-20-20)",
  hudCachedTag: "[CACHED]",
  hudSolarSyncing: "Solar data syncing...",
  hudArcCafLabel: (c) => `Caf ${c}`,
  hudDialDrop: "DROP",
  hudDialRun: "RUN",
  hudDialCue: "CUE",
  hudFooterP1: "[Scroll] Page [Tap] 12h [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Back to Today (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Cycle [Scroll] Pg [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Cycle [Scroll] Pg [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterP2Paused: "[Tap] Resume [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterBreathePaused: "[Tap] Resume [Hold] Reset [Scroll] Pg [2x] Exit",
  hudFooterP3: "[Scroll] Move [Tap] Log [Hold] Undo [2x] Exit",
  hudFooterCard: "[Tap/2x] Back [Hold] Focus [Scroll] Page",
  hudFooterEyeRest: "[Tap/2x] Dismiss · Look 6m away",
  hudPhase: {
    MORNING_LIGHT: "MORNING LIGHT",
    DEEP_WORK_PEAK: "FOCUS PEAK",
    CAFFEINE_CUTOFF: "LAST CAFFEINE",
    SUNSET: "UNTIL SUNSET",
  },
  hudPhasePreDawn: "BEFORE SUNRISE",
  hudPhasePostSunset: "EVENING REST",
  hudCloudLabel: "Cloud",
  hudOutLight: (m) => `Morning light ~${m}m`,
  hudPeakShort: "Focus peak",
  hudEveningCueLine1: "Wind down for sleep",
  hudEveningCueLine2: (riseClock) => `Next sunrise ${riseClock}`,
  hudPreDawnCueLine1: "Morning light after sunrise",
  hudPreDawnCueLine2: (riseClock, min) => `Sunrise ${riseClock} | Light ~${min}m`,
  hudRiseShort: "Rise",
  hudSetShort: "Set",
  hudCafShort: "Caffeine",
  hudCafPast: "Avoid now",
  hudCafIn: (d) => `in ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caffeine until ${clock} (${dur})`,
  hudHeroCafAfter: "Avoid caffeine now",
  hudPressureStatus: {
    DROP_ALERT: "Drop",
    WATCH: "Watch",
    STABLE: "Stable",
    RISING: "Rising",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Sharp drop · hydrate & pace tasks",
    WATCH: "Moderate dip · hydrate & pace breaks",
    STABLE: "Pressure steady · normal pace",
    RISING: "Pressure rising · settling trend",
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
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "Clean air for outdoor breaks",
    MODERATE: "Acceptable outdoor air",
    USG: "Elevated haze · keep breaks brief",
    UNHEALTHY: "Poor air · prefer indoor breaks",
    VERY_UNHEALTHY: "Very poor air · stay indoors",
    HAZARDOUS: "Hazardous air · stay indoors",
    UNAVAILABLE: "Air quality syncing",
  },
  hudInfoOnlyShort: "Info cue only - not medical advice",
  hudWearingOn: "Worn",
  hudWearingOff: "OFF-HEAD",
  hudImuActive: "20-20-20 ON",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "BREAK",
  hudRingFocusLabel: () => "FOCUS",
  hudRingBreakLabel: () => "BREAK",
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Auto Break (${m}m)`,
  hudBreakDoneBanner: () => "Break done - Focus ready",
  hudBreakCueLine1: "Look 6m away to rest eyes",
  hudBreakCueLine2: "Drink a glass of water",
  hudFocusAutoBreakHint: (b) => `Auto ${b}m break`,
  hudDoneSummary: (sessions, mins) => `Today: ${sessions} (${mins}m)`,
  hudP2LogLabel: "Log",
  hudBreatheInhaleShort: "In",
  hudBreatheHoldShort: "Hold",
  hudBreatheExhaleShort: "Out",
  hudBreatheCycle: (c, t) => `Cycle ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Left ${mmss} · Cycle ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "DONE · 60s";
    const verb = phase === "inhale" ? "Inhale" : phase === "hold" ? "Hold" : "Exhale";
    if (status === "inactive") return `${icon} ${verb} ${secText}`;
    return `${icon} ${verb} ${secText}`;
  },
  hudBreatheCalmCue: "Take a quiet minute to reset",
  hudBreatheDone: "60s done · Tap to repeat",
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
  listRowWater: (c, g, dry) => (dry ? `Water ${c}/${g} [+1·Dry]` : `Water ${c}/${g} cups [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Coffee ${c} [+1 · late]`
      : isPast
        ? `Coffee ${c} [+1 · avoid]`
        : `Coffee ${c} [+1]`,
  listRowBackPage1: "-> Today (1/4)",

  menuPage1: "1/4 Today",
  menuPage2: "2/4 Focus Timer",
  menuPage3: "3/4 Breathe 60s",
  menuPage4: "4/4 Daily Log",
  menuSummaryCard: "Summary View",
  menuBackExpanded: "Back to Page",
  menuBaroDetail: "12h Forecast",
  menuStartFocus: "Start Focus",
  menuPauseFocus: "Pause Focus",
  menuCyclePreset: "Cycle 25/50/90",
  menuSkipBreak: "Skip Break",
  menuResetTimer: "Reset Timer",
  menuBreathe60: "60s Breathe",
  menuWaterMinus: "Water -1",
  menuCoffeeMinus: "Coffee -1",

  widgetTitle: "TODAY",
  widgetLblCloud: "Cloud",
  widgetLblBaro: "Press.",
  widgetLblRise: "Rise",
  widgetLblSet: "Set",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "Clear",
    PARTLY_CLOUDY: "Pt Cloudy",
    CLOUDY: "Cloudy",
    FOG: "Fog",
    DRIZZLE: "Drizzle",
    RAIN: "Rain",
    SNOW: "Snow",
    STORM: "Storm",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "Dry", COMFORT: "Comfy", HUMID: "Humid", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "Clean",
    FAIR: "Fair",
    ELEVATED: "Elevated (Mask)",
    HIGH: "High (Mask)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "Fresh outdoor air",
    FAIR: "Comfortable outdoors",
    ELEVATED: "Mask advised outdoors",
    HIGH: "Limit outdoor time",
    UNAVAILABLE: "Air feed syncing",
  },
  uvTierLabel: { LOW: "Low", MODERATE: "Mod.", HIGH: "High", VERY_HIGH: "V.High", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "Calm", BREEZY: "Breezy", WINDY: "Windy", STRONG: "Strong", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `Feels ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "Rain (Umb.)"
        : "Rain --"
      : umb
        ? `Rain ${pct}% (Umb.)`
        : `Rain ${pct}% (No umb.)`,
  hudHumidityLine: (pct, tier) => `Hum. ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `UV ${uv} · ${wind}`,
  hudAirLabel: "Air",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "Air Clean · Fresh outdoors"
      : v === "FAIR"
        ? "Air Fair · Comfortable"
        : v === "ELEVATED"
          ? "Air Elevated · Mask advised"
          : v === "HIGH"
            ? "Air High · Mask & limit outdoors"
            : "Air -- · Syncing",
  hudBaroSummary: (st, hpa, d3) => `Press ${st} ${hpa} (3h ${d3})`,
  hudBaroDeltaLabel: "Press. chg",
  hudHiLoShort: (hi, lo) => `Hi ${hi} / Lo ${lo}`,
  hudForecastNow: "Now",
  hudForecastHourLabel: (hh) => `${hh}:00`,
  hudActionUmbrella: (hh) => (hh ? `Rain around ${hh}:00 - pack umbrella` : "Rain ahead - pack an umbrella"),
  hudActionAirElevated: "Air elevated - mask advised outdoors",
  hudActionAirHigh: "Air high - mask & limit outdoor time",
  hudActionBaroDrop: "Pressure dropping - hydrate & pace",
  hudActionDryAir: "Dry air - sip +1 extra cup of water",
  hudActionHighUv: "Strong UV - sunglasses & shade",
  hudActionComfort: "Comfortable air - great for a walk",
  hudActionEvening: "Calm evening - dim screens & unwind",
  hudFocusEndsAt: (clk) => `Ends ${clk}`,
  hudFocusTodayGoal: (done, target, mins, streak) => `Today ${done}/${target} (${mins}m) · Streak ${streak}d`,
  hudFocusEnvBaroCue: "Pressure falling - keep pace gentle",
  hudFocusEnvDryCue: "Dry air - sip water before starting",
  hudFocusEnvAirElevated: "Air elevated - steady focus indoors",
  hudFocusEnvAirHigh: "Air high outside - stay calm indoors",
  hudFocusEnvCalmCue: "Relax shoulders & settle into focus",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · Cycle ${cur}/${total}`,
  hudBreatheLeftOnly: (mmss) => `Left ${mmss}`,
  hudBreatheTipIdle: "Take a quiet minute to reset",
  hudBreatheTipInhale: "Breathe in slowly through your nose",
  hudBreatheTipHold: "Soften shoulders & hold gently",
  hudBreatheTipExhale: "Exhale long & steadily through mouth",
  hudBreatheTipPaused: "Paused - tap anytime to resume",
  hudBreatheTipDone: "60s complete - carry this calm",
  hudBreatheTodayCount: (n) => `Breathing today: ${n} done`,
  hudBreatheShortCount: (n) => `Breathe ${n}`,
  hudDryWaterBonusHint: "Dry air (<40%) - daily goal +1 cup today.",
  hudDryBadgeShort: "Dry +1",
  companionForecast12hTitle: "12h Forecast",
  companionHiLoRainLabel: "Hi/Lo & Rain",
  companionHumidityLabel: "Humidity & Comfort",
  companionUvWindLabel: "UV & Wind",
  hudArcHumidity: (pct, tier) =>
    tier === "HUMID" ? `Humid ${pct}%` : tier === "DRY" ? `Dry ${pct}%` : `Humidity ${pct}%`,
  hudArcCountdown: (isNight, dur) => (isNight ? `Rise ${dur}` : `Set ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) => (hi !== null && lo !== null ? `${cond} · ${hi}° / ${lo}°` : cond),
  hudHeroRainCalm: (pct) => (pct !== null ? `Rain ${pct}% · No umbrella` : "Rain --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `Rain ${pct}%` : "Rain likely"),
  hudUmbrellaPill: "Umbrella",
  hudAirShortVerdict: {
    CLEAN: "Clean",
    FAIR: "Fair",
    ELEVATED: "Elevated",
    HIGH: "High",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "Fresh",
    FAIR: "Normal",
    ELEVATED: "Mask Adv.",
    HIGH: "Wear Mask",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `Rise ${riseClock} · Wind down`,
  hudSubDayLine: (setClock, dur) => `Sunset ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `Rain expected around ${hh}:00` : "Showers expected ahead"),
  hudActionAirIndoorCue: "Keep windows closed & pace indoors",
};

const JA: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "天気・体調・集中タイマー・日々の記録をメガネと連携",
  bridgeConnecting: "接続確認中...",
  bridgeConnected: "G2 接続済み",
  bridgePreview: "プレビュー表示",
  btnCardView: "サマリー",
  btnExpandedView: "通常表示",
  hudMirrorLabel: "G2 画面プレビュー",
  hudModeExpanded: (p) => `ページ ${p}/4`,
  hudModeBaroDetail: "12時間予報・気圧",
  hudModeCard: "サマリー表示",
  hudModeBreathe60: "60秒呼吸",
  hudModeEyeRest: "目の休息 (20-20-20)",
  uiThemeAuto: "外観: 自動",
  uiThemeLight: "外観: ライト",
  uiThemeDark: "外観: ダーク",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "都市プリセット一覧",
  controlsDetailsSummary: "操作テスト",
  controlsLabel: "操作テスト:",
  btnPrev: "前ページ",
  btnTap: "タップ",
  btnHoldR: "長押し",
  btnHoldL: "60秒呼吸",
  btnDoubleExit: "2回: 終了",
  btnDoubleBack: "2回: 戻る",
  btnNext: "次ページ",
  labelLocation: "エリア",
  labelLanguage: "言語",
  btnUseGps: "現在地を取得",
  btnRefresh: "更新",
  sourcePreset: "プリセット",
  sourceGps: "GPS",
  sourceBridgeGps: "EvenアプリGPS",
  gpsCurrentLabel: "現在地",
  gpsLocalLabel: "現在地",
  syncRefreshing: "更新中...",
  syncJustNow: "たった今",
  syncMinsAgo: (m) => `${m}分前`,
  syncOfflineCached: (m) => `オフライン · ${m}分前`,
  syncOfflineEmpty: "オフライン · 保存データなし",
  syncWaiting: "データ読み込み中...",
  badgeOffline: "オフライン",
  badgeSyncing: "読込中",
  toastUpdated: "更新しました",
  toastOfflineCached: "オフライン・保存済データ表示",
  toastGpsUnavailable: "位置情報を利用できません",
  toastGpsDeclined: "位置情報が拒否されました",
  bannerExitPreview: "実機では終了確認を表示します",
  focusStatusLabel: {
    idle: "待機中",
    running: "集中中",
    paused: "一時停止",
    completed: "完了",
  },
  breatheStatusLabel: {
    inactive: "待機中",
    running: "呼吸中",
    paused: "一時停止",
    completed: "完了",
  },
  tabCondition: "1. 今日の環境",
  tabFocusBreak: "2. 集中",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 記録",
  cardConditionTitle: "1. 今日の環境・天気と体感",
  cardBaroDetailTitle: "12時間予報・気圧と空気",
  cardFocusTitle: "2. 集中タイマー",
  cardBreatheTitle: "3. 60秒呼吸 (4-4-6)",
  cardActionsTitle: "4. 今日の記録",
  btnOpenBaroDetail: "12時間予報・気圧を見る",
  btnSkipBreak: "休憩をスキップ",
  btnStartBreathe60: "60秒呼吸を開始",
  metricMorningLight: "朝の光（目安）",
  metricDeepWork: "集中ピーク",
  metricCaffeine: "カフェイン控えめ",
  metricSunset: "日の入り",
  metricNextSunrise: "明日の日の出",
  companionCafAfter: (clock) => `${clock}以降`,
  caffeineAnchorLabel: "カフェイン控えめ基準",
  caffeineAnchorNote: "睡眠の質を保つため、この時刻以降はカフェインを控える目安です。",
  caffeineOptSunset3: "日没3時間前 (標準)",
  caffeineOptSunset2: "日没2時間前",
  caffeineOptSunset4: "日没4時間前",
  caffeineOptBed22: "就寝22:00 (13:00以降控えめ)",
  caffeineOptBed23: "就寝23:00 (14:00以降控えめ)",
  caffeineOptBed24: "就寝00:00 (15:00以降控えめ)",
  labelSurfacePressure: "気圧変化",
  labelUsAqi: "空気の状態",
  companionPressureDeltas: (d3, d6) => `3時間 ${d3} / 6時間 ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3時間 ${d3}`, `6時間 ${d6} hPa`],
  disclaimerInline: "日常の参考目安です。医療助言・診断ではありません。",
  btnStartFocus: (m, b) => `${m}/${b}分 開始`,
  btnPauseFocus: "一時停止",
  btnResumeFocus: "再開",
  btnReset: "戻す",
  focusModeFocusBadge: "集中",
  focusModeBreakBadge: (b) => `自動休憩 (${b}分)`,
  focusTodaySummary: (sessions, mins) => `今日の集中: ${sessions}回 (${mins}分)`,
  hydrationTitle: "水分記録 (杯)",
  hydrationGoalLabel: "1日の目標（杯）",
  hydrationDropHint: "気圧低下を検知 · 意識して水を1杯どうぞ。",
  hydrationGoalReachedDropHint: "目標達成（気圧低下時はこまめに水分補給）",
  hydrationGoalReachedHint: "今日の水分目標を達成しました。",
  caffeineTitle: "カフェイン記録 (杯)",
  caffeineOkHint: (clock) => `睡眠のため ${clock} 以降はカフェイン控えめ目安です。`,
  caffeineWarnHint: (n) => `控えめ時間帯に ${n}杯 記録されました（水やデカフェ推奨）。`,
  dailyRhythmHeader: "今日のリズムチェック",
  todayCount: (d, full) => `今日 ${d}/3${full ? " · 達成" : ""}`,
  streakBadge: (d) => `連続 ${d}日`,
  chkDaylightFull: "朝の光を浴びる (10分以上)",
  chkCaffeineFull: "目安時刻以降はカフェインを控える",
  chkCaffeineWithTime: (clock) => `${clock}以降はカフェインを控える`,
  chkFocusFull: "集中タイマー 1回完了",
  checkinFocusHint: "集中タイマーを1回完了すると自動でチェックされます。",
  hardwareSectionTitle: "メガネ連動機能",
  toggleAutoPauseLabel: "メガネを外すと自動停止",
  toggleAutoPauseHint: "メガネを外すと一時停止し、再び装着すると再開します。",
  toggleImuLabel: "目の休息リマインダー (20-20-20)",
  toggleImuHint: "集中中に下向きが続くと20秒の休息を案内します（初期値OFF）。",
  btnPreviewEyeRest: "表示をテスト",
  attributionHtml:
    '<strong>データ出典 (CC BY 4.0):</strong> 気象・日出没・気圧は <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>、大気質は Open-Meteo および <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Atmosphere Monitoring Service (CAMS)</a>（CC BY 4.0）を利用。<span class="nowrap-phrase">APIキー不要。</span>',
  disclaimerFooterHtml:
    "<strong>免責事項（情報提供のみ）:</strong> 光の目安・気圧変化・水分/カフェイン記録・大気質・目の休息案内は日常リズムの参考情報であり、医療行為・診断・治療を目的としたものではありません。",
  logSummary: "動作・同期ログ",

  companionPhase: {
    MORNING_LIGHT: "朝の光",
    DEEP_WORK_PEAK: "集中ピーク",
    CAFFEINE_CUTOFF: "カフェイン目安まで",
    SUNSET: "日没まで",
  },
  companionPhasePreDawn: "日の出前",
  companionPhasePostSunset: "夜の休息",
  companionPressureStatus: {
    DROP_ALERT: "低下警戒",
    WATCH: "低下注意",
    STABLE: "安定",
    RISING: "上昇",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "良好",
    MODERATE: "普通",
    USG: "注意",
    UNHEALTHY: "不良",
    VERY_UNHEALTHY: "悪化",
    HAZARDOUS: "警戒",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "外れ停止",
  companionBreakStatus: "休憩",

  hudHeaderP1: "1/4 今日の環境",
  hudHeaderBaroDetail: "1/4 12時間予報・気圧",
  hudHeaderP2: (m) => `2/4 集中・休憩 | 今日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒呼吸 | 4-4-6",
  hudHeaderP3: (s) => `4/4 今日の記録 | 連続 ${s}日`,
  hudHeaderCard: "今日の環境・集中",
  hudHeaderEyeRest: "目の休息 (20-20-20)",
  hudCachedTag: "[保存済]",
  hudSolarSyncing: "太陽データ同期中...",
  hudArcCafLabel: (c) => `${c}まで`,
  hudDialDrop: "低下",
  hudDialRun: "集中",
  hudDialCue: "環境",
  hudFooterP1: "[上下]ページ [タップ]12時間 [長押し]更新 [2回]終了",
  hudFooterBaroDetail: "[タップ/2回/上下] 今日の環境(1/4)へ戻る",
  hudFooterP2: "[タップ]開始 [長押し]長さ変更 [上下]ページ [2回]終了",
  hudFooterP2Idle: "[タップ]開始 [長押し]長さ変更 [上下]ページ [2回]終了",
  hudFooterP2Running: "[タップ]一時停止 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterP2Paused: "[タップ]再開 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterBreathe60: "[タップ]開始 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterBreatheIdle: "[タップ]開始 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterBreatheRunning: "[タップ]一時停止 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterBreathePaused: "[タップ]再開 [長押し]戻す [上下]ページ [2回]終了",
  hudFooterP3: "[上下]選択 [タップ]記録 [長押し]取消 [2回]終了",
  hudFooterCard: "[タップ/2回]戻る [長押し]集中 [上下]ページ",
  hudFooterEyeRest: "[タップ/2回]閉じる · 6m先を見る",
  hudPhase: {
    MORNING_LIGHT: "朝の光",
    DEEP_WORK_PEAK: "集中ピーク",
    CAFFEINE_CUTOFF: "カフェイン目安まで",
    SUNSET: "日没まで",
  },
  hudPhasePreDawn: "日の出前",
  hudPhasePostSunset: "夜の休息",
  hudCloudLabel: "雲量",
  hudOutLight: (m) => `朝の光 約${m}分`,
  hudPeakShort: "集中ピーク",
  hudEveningCueLine1: "照明を落として睡眠準備",
  hudEveningCueLine2: (riseClock) => `明日の日の出 ${riseClock}`,
  hudPreDawnCueLine1: "起きて朝の光を浴びる",
  hudPreDawnCueLine2: (riseClock, min) => `日の出 ${riseClock} | 光 約${min}分`,
  hudRiseShort: "日の出",
  hudSetShort: "日没",
  hudCafShort: "カフェイン",
  hudCafPast: "今は控えめ",
  hudCafIn: (d) => `あと${d}`,
  hudHeroCafBefore: (clock, dur) => `カフェイン ${clock}まで (あと${dur})`,
  hudHeroCafAfter: "今はカフェイン控えめ",
  hudPressureStatus: {
    DROP_ALERT: "低下警戒",
    WATCH: "低下注意",
    STABLE: "安定",
    RISING: "上昇",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "気圧急低下 · 水分補給と休憩を",
    WATCH: "緩やかな低下 · ペース配分を意識",
    STABLE: "気圧安定 · 通常ペースで過ごせます",
    RISING: "気圧上昇中 · 落ち着いた推移",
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
    UNAVAILABLE: "--",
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
  hudImuActive: "目の休息 20-20-20 ON",
  hudFocusModeShort: "集中",
  hudBreakModeShort: "休憩",
  hudRingFocusLabel: () => "集中",
  hudRingBreakLabel: () => "休憩",
  hudRingPausedLabel: "停止",
  hudRingBreakPausedLabel: "停止",
  hudAutoBreakLabel: (m) => `自動休憩 ${m}分`,
  hudBreakDoneBanner: () => "休憩完了 · 次の集中へ",
  hudBreakCueLine1: "6m先を見て目を休める",
  hudBreakCueLine2: "水を1杯飲んで肩の力を抜く",
  hudFocusAutoBreakHint: (b) => `終了後 ${b}分休憩`,
  hudDoneSummary: (sessions, mins) => `今日の集中: ${sessions}回 (${mins}分)`,
  hudP2LogLabel: "記録",
  hudBreatheInhaleShort: "吸う",
  hudBreatheHoldShort: "止める",
  hudBreatheExhaleShort: "吐く",
  hudBreatheCycle: (c, t) => `サイクル ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `残り ${mmss} · サイクル ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "完了 · 60秒";
    const w = phase === "inhale" ? "吸う" : phase === "hold" ? "止める" : "吐く";
    if (status === "inactive") return `${icon} ${w} ${secText}`;
    return `${icon} ${w} ${secText}`;
  },
  hudBreatheCalmCue: "ひと息ついて、リズムを整える",
  hudBreatheDone: "60秒完了 · タップでもう一度",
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
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} 朝の光を浴びる (10分以上)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `${clk}以降カフェイン控えめ` : "午後カフェイン控えめ"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 集中タイマー 1回完了`,
  listRowWater: (c, g, dry) => (dry ? `水 ${c}/${g}杯 [+1·乾燥]` : `水 ${c}/${g}杯 [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `コーヒー ${c}杯 [+1·控えめ時間]`
      : isPast
        ? `コーヒー ${c}杯 [+1·今は控えめ]`
        : `コーヒー ${c}杯 [+1]`,
  listRowBackPage1: "-> 今日の環境 (1/4)",

  // Strictly <= 32 UTF-8 bytes
  menuPage1: "1/4 今日の環境",
  menuPage2: "2/4 集中タイマー",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 今日の記録",
  menuSummaryCard: "サマリー表示",
  menuBackExpanded: "通常表示に戻る",
  menuBaroDetail: "12時間予報・気圧",
  menuStartFocus: "集中を開始",
  menuPauseFocus: "一時停止",
  menuCyclePreset: "時間変更 25/50/90",
  menuSkipBreak: "休憩をスキップ",
  menuResetTimer: "タイマーを戻す",
  menuBreathe60: "60秒呼吸",
  menuWaterMinus: "水 -1杯",
  menuCoffeeMinus: "コーヒー -1杯",

  widgetTitle: "今日の環境",
  widgetLblCloud: "雲量",
  widgetLblBaro: "気圧",
  widgetLblRise: "日の出",
  widgetLblSet: "日没",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "晴れ",
    PARTLY_CLOUDY: "薄曇り",
    CLOUDY: "曇り",
    FOG: "霧",
    DRIZZLE: "小雨",
    RAIN: "雨",
    SNOW: "雪",
    STORM: "雷雨",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "乾燥", COMFORT: "快適", HUMID: "多湿", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "きれい",
    FAIR: "ふつう",
    ELEVATED: "多め (マスク)",
    HIGH: "注意 (マスク)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "外出しやすい",
    FAIR: "普段どおり快適",
    ELEVATED: "マスク推奨",
    HIGH: "長時間の外出控えめ",
    UNAVAILABLE: "同期中",
  },
  uvTierLabel: { LOW: "弱", MODERATE: "中", HIGH: "強", VERY_HIGH: "極強", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "風弱", BREEZY: "風やや強", WINDY: "風強", STRONG: "強風", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `体感 ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "降水 (傘)"
        : "降水 --"
      : umb
        ? `降水 ${pct}% (傘)`
        : `降水 ${pct}% (傘不要)`,
  hudHumidityLine: (pct, tier) => `湿度 ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `紫外線${uv} · ${wind}`,
  hudAirLabel: "空気",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "空気 きれい · 外出しやすい"
      : v === "FAIR"
        ? "空気 ふつう · 普段どおり快適"
        : v === "ELEVATED"
          ? "空気 やや多め · 外出時はマスク推奨"
          : v === "HIGH"
            ? "空気 注意 · マスク着用・外出控えめ"
            : "空気 -- · 同期中",
  hudBaroSummary: (st, hpa, d3) => `気圧 ${st} ${hpa} (3時間 ${d3})`,
  hudBaroDeltaLabel: "気圧変化",
  hudHiLoShort: (hi, lo) => `最高 ${hi} / 最低 ${lo}`,
  hudForecastNow: "今",
  hudForecastHourLabel: (hh) => `${Number(hh)}時`,
  hudActionUmbrella: (hh) => (hh ? `${Number(hh)}時頃から雨予報 · 傘を持参` : "雨予報あり · 傘を持参"),
  hudActionAirElevated: "空気やや多め · 外出時はマスク推奨",
  hudActionAirHigh: "空気注意 · 長時間の外出は控えめに",
  hudActionBaroDrop: "気圧低下中 · 水分補給と休憩を多めに",
  hudActionDryAir: "空気乾燥中 · 水をもう1杯多めに",
  hudActionHighUv: "紫外線が強め · 日差し対策を忘れずに",
  hudActionComfort: "過ごしやすい陽気 · 散歩や換気に最適",
  hudActionEvening: "穏やかな夜 · 照明を落として休息へ",
  hudFocusEndsAt: (clk) => `${clk} 終了予定`,
  hudFocusTodayGoal: (done, target, mins, streak) => `今日 ${done}/${target}回 (${mins}分) · 連続 ${streak}日`,
  hudFocusEnvBaroCue: "気圧低下中 · 短め集中と休憩を優先",
  hudFocusEnvDryCue: "空気乾燥中 · 作業前にひと口水分補給",
  hudFocusEnvAirElevated: "外気やや多め · 室内で落ち着いて集中",
  hudFocusEnvAirHigh: "外気注意 · 室内で無理なく集中",
  hudFocusEnvCalmCue: "背筋を伸ばし、肩の力を抜いて集中",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · ${cur}/${total}周`,
  hudBreatheLeftOnly: (mmss) => `残り ${mmss}`,
  hudBreatheTipIdle: "ひと息ついて、リズムを整える",
  hudBreatheTipInhale: "鼻からゆっくり息を吸い込む",
  hudBreatheTipHold: "肩の力を抜いて静かに保つ",
  hudBreatheTipExhale: "口から細く長く吐ききる",
  hudBreatheTipPaused: "一時停止中 · タップで再開",
  hudBreatheTipDone: "60秒完了 · そのまま穏やかな呼吸へ",
  hudBreatheTodayCount: (n) => `今日の呼吸 ${n}回完了`,
  hudBreatheShortCount: (n) => `呼吸 ${n}回`,
  hudDryWaterBonusHint: "空気が乾燥中 (40%未満) · 今日の目標を+1杯に調整",
  hudDryBadgeShort: "乾燥+1",
  companionForecast12hTitle: "12時間予報",
  companionHiLoRainLabel: "最高/最低・降水",
  companionHumidityLabel: "湿度・快適度",
  companionUvWindLabel: "紫外線・風",
  hudArcHumidity: (pct, tier) =>
    `湿度 ${pct}%${tier === "DRY" ? " 乾燥" : tier === "HUMID" ? " 多湿" : tier === "COMFORT" ? " 快適" : ""}`,
  hudArcCountdown: (_isNight, dur) => `あと${dur}`,
  hudHeroEyebrow: (cond, hi, lo) =>
    hi !== null && lo !== null ? `${cond} · 最高${hi}° 最低${lo}°` : cond,
  hudHeroRainCalm: (pct) => (pct !== null ? `降水 ${pct}% · 傘不要` : "降水 --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `降水 ${pct}%` : "雨予報"),
  hudUmbrellaPill: "傘必携",
  hudAirShortVerdict: {
    CLEAN: "きれい",
    FAIR: "ふつう",
    ELEVATED: "多め",
    HIGH: "注意",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "換気OK",
    FAIR: "通常OK",
    ELEVATED: "マスク推奨",
    HIGH: "マスク着用",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `日の出 ${riseClock} · 照明を落とす`,
  hudSubDayLine: (setClock, dur) => `日没 ${setClock} · あと${dur}`,
  hudActionRainContext: (hh) => (hh ? `${Number(hh)}時ごろ雨の予報` : "このあと雨の予報"),
  hudActionAirIndoorCue: "窓を閉めて室内で穏やかに過ごす",
};

const ZH: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "天气体感、专注计时与每日记录同步至 Even G2 眼镜",
  bridgeConnecting: "连接确认中...",
  bridgeConnected: "G2 已连接",
  bridgePreview: "浏览器预览",
  btnCardView: "摘要视图",
  btnExpandedView: "标准视图",
  hudMirrorLabel: "G2 画面预览",
  hudModeExpanded: (p) => `第 ${p}/4 页`,
  hudModeBaroDetail: "12小时预报·气压",
  hudModeCard: "摘要视图",
  hudModeBreathe60: "60秒呼吸",
  hudModeEyeRest: "护眼休息 (20-20-20)",
  uiThemeAuto: "外观: 自动",
  uiThemeLight: "外观: 浅色",
  uiThemeDark: "外观: 深色",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "快捷城市列表",
  controlsDetailsSummary: "操作测试",
  controlsLabel: "操作测试:",
  btnPrev: "上页",
  btnTap: "轻点",
  btnHoldR: "长按",
  btnHoldL: "60秒呼吸",
  btnDoubleExit: "双击: 退出",
  btnDoubleBack: "双击: 返回",
  btnNext: "下页",
  labelLocation: "位置",
  labelLanguage: "语言",
  btnUseGps: "获取当前位置",
  btnRefresh: "刷新",
  sourcePreset: "预设城市",
  sourceGps: "GPS",
  sourceBridgeGps: "Even 应用定位",
  gpsCurrentLabel: "当前位置",
  gpsLocalLabel: "当前位置",
  syncRefreshing: "更新中...",
  syncJustNow: "刚刚",
  syncMinsAgo: (m) => `${m}分钟前`,
  syncOfflineCached: (m) => `离线 · ${m}分钟前`,
  syncOfflineEmpty: "离线 · 暂无缓存数据",
  syncWaiting: "正在加载数据...",
  badgeOffline: "离线",
  badgeSyncing: "加载中",
  toastUpdated: "已更新",
  toastOfflineCached: "离线 · 使用缓存数据",
  toastGpsUnavailable: "无法获取位置信息",
  toastGpsDeclined: "已拒绝定位，使用预设城市",
  bannerExitPreview: "真机上将弹出退出确认",
  focusStatusLabel: {
    idle: "待机",
    running: "专注中",
    paused: "已暂停",
    completed: "已完成",
  },
  breatheStatusLabel: {
    inactive: "就绪",
    running: "呼吸中",
    paused: "已暂停",
    completed: "已完成",
  },
  tabCondition: "1. 今日环境",
  tabFocusBreak: "2. 专注",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 记录",
  cardConditionTitle: "1. 今日环境·天气与体感",
  cardBaroDetailTitle: "12小时预报·气压与空气",
  cardFocusTitle: "2. 专注计时",
  cardBreatheTitle: "3. 60秒呼吸 (4-4-6)",
  cardActionsTitle: "4. 今日记录",
  btnOpenBaroDetail: "查看12小时预报与气压",
  btnSkipBreak: "跳过休息",
  btnStartBreathe60: "开始60秒呼吸",
  metricMorningLight: "晨间采光（建议）",
  metricDeepWork: "专注峰值",
  metricCaffeine: "咖啡因控量",
  metricSunset: "日落",
  metricNextSunrise: "明日日出",
  companionCafAfter: (clock) => `${clock}后`,
  caffeineAnchorLabel: "睡眠友好咖啡因参考",
  caffeineAnchorNote: "为保障睡眠质量，建议此时间之后减少或避免咖啡因。",
  caffeineOptSunset3: "日落前3小时 (默认)",
  caffeineOptSunset2: "日落前2小时",
  caffeineOptSunset4: "日落前4小时",
  caffeineOptBed22: "22:00入睡 (13:00后少喝)",
  caffeineOptBed23: "23:00入睡 (14:00后少喝)",
  caffeineOptBed24: "00:00入睡 (15:00后少喝)",
  labelSurfacePressure: "气压变化",
  labelUsAqi: "空气状态",
  companionPressureDeltas: (d3, d6) => `3小时 ${d3} / 6小时 ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3小时 ${d3}`, `6小时 ${d6} hPa`],
  disclaimerInline: "仅供参考提示，不构成医疗建议或诊断。",
  btnStartFocus: (m, b) => `开始 ${m}/${b}分`,
  btnPauseFocus: "暂停",
  btnResumeFocus: "继续",
  btnReset: "重置",
  focusModeFocusBadge: "专注",
  focusModeBreakBadge: (b) => `自动休息 (${b}分)`,
  focusTodaySummary: (s, m) => `今日专注: ${s}次 (${m}分)`,
  hydrationTitle: "饮水记录 (杯)",
  hydrationGoalLabel: "每日目标（杯）",
  hydrationDropHint: "检测到气压下降 · 建议补充一杯水。",
  hydrationGoalReachedDropHint: "已达标（气压下降期间请适量补水）。",
  hydrationGoalReachedHint: "已完成今日饮水目标。",
  caffeineTitle: "咖啡因记录 (杯)",
  caffeineOkHint: (clock) => `为保障睡眠，建议 ${clock} 之后少喝咖啡因。`,
  caffeineWarnHint: (n) => `晚间控量时段已记录 ${n}杯。`,
  dailyRhythmHeader: "今日节律打卡",
  todayCount: (d, full) => `今日 ${d}/3${full ? " · 已达成" : ""}`,
  streakBadge: (d) => `连续 ${d}天`,
  chkDaylightFull: "晨间采光 (10分以上)",
  chkCaffeineFull: "晚间避开咖啡因",
  chkCaffeineWithTime: (clock) => `${clock}后未摄入咖啡因`,
  chkFocusFull: "完成1次专注计时",
  checkinFocusHint: "完成1次专注计时后会自动勾选。",
  hardwareSectionTitle: "眼镜联动功能",
  toggleAutoPauseLabel: "摘下眼镜自动暂停",
  toggleAutoPauseHint: "摘下眼镜时自动暂停专注，重新佩戴后继续。",
  toggleImuLabel: "护眼休息提醒 (20-20-20)",
  toggleImuHint: "默认关闭。专注时持续低头将提示远眺休息20秒。",
  btnPreviewEyeRest: "测试显示",
  attributionHtml:
    '<strong>数据署名 (CC BY 4.0):</strong> 气象与气压数据来自 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>；空气质量来自 Open-Meteo 及 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a>（CC BY 4.0）。<span class="nowrap-phrase">无需 API 密钥。</span>',
  disclaimerFooterHtml:
    "<strong>免责声明:</strong> 采光、气压、饮水/咖啡因记录、空气质量及护眼提示仅供日常节律参考，不构成医疗建议或诊断。",
  logSummary: "运行与同步日志",

  companionPhase: {
    MORNING_LIGHT: "晨间采光",
    DEEP_WORK_PEAK: "专注峰值",
    CAFFEINE_CUTOFF: "咖啡因参考前",
    SUNSET: "距日落",
  },
  companionPhasePreDawn: "日出前",
  companionPhasePostSunset: "夜间放松",
  companionPressureStatus: {
    DROP_ALERT: "骤降警戒",
    WATCH: "走低注意",
    STABLE: "稳定",
    RISING: "回升",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "优",
    MODERATE: "良",
    USG: "轻度",
    UNHEALTHY: "中度",
    VERY_UNHEALTHY: "重度",
    HAZARDOUS: "严重",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "摘镜暂停",
  companionBreakStatus: "休息",

  hudHeaderP1: "1/4 今日环境",
  hudHeaderBaroDetail: "1/4 12小时预报·气压",
  hudHeaderP2: (m) => `2/4 专注·休息 | 今日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒呼吸 | 4-4-6",
  hudHeaderP3: (s) => `4/4 今日记录 | 连续 ${s}天`,
  hudHeaderCard: "环境与专注",
  hudHeaderEyeRest: "护眼休息 (20-20-20)",
  hudCachedTag: "[已缓存]",
  hudSolarSyncing: "太阳数据同步中...",
  hudArcCafLabel: (c) => `至 ${c}`,
  hudDialDrop: "骤降",
  hudDialRun: "专注",
  hudDialCue: "环境",
  hudFooterP1: "[滚]切页 [点]详情 [长按]刷新 [2x]退出",
  hudFooterBaroDetail: "[点/2x/滚] 返回今日环境(1/4)",
  hudFooterP2: "[点]开始 [长按]切时长 [滚]切页 [2x]退出",
  hudFooterP2Idle: "[点]开始 [长按]切时长 [滚]切页 [2x]退出",
  hudFooterP2Running: "[点]暂停 [长按]重置 [滚]切页 [2x]退出",
  hudFooterP2Paused: "[点]继续 [长按]重置 [滚]切页 [2x]退出",
  hudFooterBreathe60: "[点]开始 [长按]重置 [滚]切页 [2x]退出",
  hudFooterBreatheIdle: "[点]开始 [长按]重置 [滚]切页 [2x]退出",
  hudFooterBreatheRunning: "[点]暂停 [长按]重置 [滚]切页 [2x]退出",
  hudFooterBreathePaused: "[点]继续 [长按]重置 [滚]切页 [2x]退出",
  hudFooterP3: "[滚]选择 [点]记录 [长按]撤销 [2x]退出",
  hudFooterCard: "[点/2x]返回 [长按]专注 [滚]切页",
  hudFooterEyeRest: "[点/2x]关闭 · 远眺6米",
  hudPhase: {
    MORNING_LIGHT: "晨间采光",
    DEEP_WORK_PEAK: "专注峰值",
    CAFFEINE_CUTOFF: "咖啡因参考前",
    SUNSET: "距日落",
  },
  hudPhasePreDawn: "日出前",
  hudPhasePostSunset: "夜间放松",
  hudCloudLabel: "云量",
  hudOutLight: (m) => `晨光约${m}分`,
  hudPeakShort: "专注峰值",
  hudEveningCueLine1: "调暗灯光准备入睡",
  hudEveningCueLine2: (riseClock) => `明日日出 ${riseClock}`,
  hudPreDawnCueLine1: "日出后到户外采光",
  hudPreDawnCueLine2: (riseClock, min) => `日出 ${riseClock} | 约${min}分`,
  hudRiseShort: "日出",
  hudSetShort: "日落",
  hudCafShort: "咖啡因",
  hudCafPast: "此时宜少喝",
  hudCafIn: (d) => `剩${d}`,
  hudHeroCafBefore: (clock, dur) => `咖啡因至 ${clock} (剩${dur})`,
  hudHeroCafAfter: "此时段宜少喝咖啡因",
  hudPressureStatus: {
    DROP_ALERT: "骤降警戒",
    WATCH: "走低注意",
    STABLE: "稳定",
    RISING: "回升",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "气压骤降 · 补水并放缓节奏",
    WATCH: "气压缓降 · 注意补水休息",
    STABLE: "气压平稳 · 可按常规节奏安排",
    RISING: "气压回升 · 趋于稳定",
    UNAVAILABLE: "暂无气压数据",
  },
  hudSparkSpanLabel: (min, max) => `-12小时 (${min}-${max})`,
  hudSparkNowLabel: "现在",
  hudSparkSyncing: "12小时趋势同步中...",
  hudAqiTier: {
    GOOD: "优",
    MODERATE: "良",
    USG: "轻度",
    UNHEALTHY: "中度",
    VERY_UNHEALTHY: "重度",
    HAZARDOUS: "严重",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "空气清新，适合户外采光",
    MODERATE: "空气良好，正常户外休息",
    USG: "轻度雾霾，缩短户外停留",
    UNHEALTHY: "空气较差，建议室内休息",
    VERY_UNHEALTHY: "空气很差，优先室内环境",
    HAZARDOUS: "严重污染，请留在室内",
    UNAVAILABLE: "正在同步空气质量",
  },
  hudInfoOnlyShort: "仅作日常参考，非医疗建议",
  hudWearingOn: "佩戴中",
  hudWearingOff: "摘镜暂停",
  hudImuActive: "护眼 20-20-20 已开启",
  hudFocusModeShort: "专注",
  hudBreakModeShort: "休息",
  hudRingFocusLabel: () => "专注",
  hudRingBreakLabel: () => "休息",
  hudRingPausedLabel: "暂停",
  hudRingBreakPausedLabel: "暂停",
  hudAutoBreakLabel: (m) => `自动休息 ${m}分`,
  hudBreakDoneBanner: () => "休息结束 · 准备专注",
  hudBreakCueLine1: "远眺6米放松双眼",
  hudBreakCueLine2: "喝一杯水放松肩颈",
  hudFocusAutoBreakHint: (b) => `自动休息 ${b}分`,
  hudDoneSummary: (b, m) => `今日专注: ${b}次 (${m}分)`,
  hudP2LogLabel: "记录",
  hudBreatheInhaleShort: "吸气",
  hudBreatheHoldShort: "屏息",
  hudBreatheExhaleShort: "呼气",
  hudBreatheCycle: (c, t) => `循环 ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `剩余 ${mmss} · 循环 ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "完成 · 60秒";
    const word = phase === "inhale" ? "吸气" : phase === "hold" ? "屏息" : "呼气";
    return `${icon} ${word} ${secText}`;
  },
  hudBreatheCalmCue: "深呼吸片刻，调整专注节奏",
  hudBreatheDone: "60秒完成 · 轻点再来一次",
  hudEyeRestHeadline: "远眺6米休息20秒",
  hudEyeRestSub: "抬头放松双眼与肩颈",
  hudEyeRestSec: (s) => `剩余 ${s}秒`,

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
  listRowWater: (c, g, dry) => (dry ? `饮水 ${c}/${g}杯 [+1·干燥]` : `饮水 ${c}/${g}杯 [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `咖啡 ${c}杯 [+1·晚间]`
      : isPast
        ? `咖啡 ${c}杯 [+1·宜少喝]`
        : `咖啡 ${c}杯 [+1]`,
  listRowBackPage1: "-> 今日环境 (1/4)",

  menuPage1: "1/4 今日环境",
  menuPage2: "2/4 专注计时",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 今日记录",
  menuSummaryCard: "摘要视图",
  menuBackExpanded: "返回标准视图",
  menuBaroDetail: "12小时预报·气压",
  menuStartFocus: "开始专注",
  menuPauseFocus: "暂停计时",
  menuCyclePreset: "切换 25/50/90",
  menuSkipBreak: "跳过休息",
  menuResetTimer: "重置计时",
  menuBreathe60: "60秒呼吸",
  menuWaterMinus: "饮水 -1杯",
  menuCoffeeMinus: "咖啡 -1杯",

  widgetTitle: "今日环境",
  widgetLblCloud: "云量",
  widgetLblBaro: "气压",
  widgetLblRise: "日出",
  widgetLblSet: "日落",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "晴",
    PARTLY_CLOUDY: "多云",
    CLOUDY: "阴",
    FOG: "雾",
    DRIZZLE: "小雨",
    RAIN: "雨",
    SNOW: "雪",
    STORM: "雷雨",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "干燥", COMFORT: "舒适", HUMID: "潮湿", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "清新",
    FAIR: "一般",
    ELEVATED: "偏多 (口罩)",
    HIGH: "注意 (口罩)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "适合户外活动",
    FAIR: "日常外出舒适",
    ELEVATED: "外出建议戴口罩",
    HIGH: "减少户外停留",
    UNAVAILABLE: "同步中",
  },
  uvTierLabel: { LOW: "弱", MODERATE: "中", HIGH: "强", VERY_HIGH: "极强", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "微风", BREEZY: "和风", WINDY: "较大风", STRONG: "强风", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `体感 ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "降水 (带伞)"
        : "降水 --"
      : umb
        ? `降水 ${pct}% (带伞)`
        : `降水 ${pct}% (免伞)`,
  hudHumidityLine: (pct, tier) => `湿度 ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `紫外线${uv} · ${wind}`,
  hudAirLabel: "空气",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "空气 清新 · 适合户外活动"
      : v === "FAIR"
        ? "空气 一般 · 日常外出舒适"
        : v === "ELEVATED"
          ? "空气 偏多 · 外出建议戴口罩"
          : v === "HIGH"
            ? "空气 注意 · 戴口罩减少外出"
            : "空气 -- · 同步中",
  hudBaroSummary: (st, hpa, d3) => `气压 ${st} ${hpa} (3小时 ${d3})`,
  hudBaroDeltaLabel: "气压变化",
  hudHiLoShort: (hi, lo) => `最高 ${hi} / 最低 ${lo}`,
  hudForecastNow: "现在",
  hudForecastHourLabel: (hh) => `${Number(hh)}时`,
  hudActionUmbrella: (hh) => (hh ? `${Number(hh)}时前后有雨 · 请带伞` : "预计有雨 · 请带伞"),
  hudActionAirElevated: "空气颗粒偏多 · 外出建议戴口罩",
  hudActionAirHigh: "空气较差 · 减少长时间户外活动",
  hudActionBaroDrop: "气压下降 · 注意补水与休息",
  hudActionDryAir: "空气干燥 · 建议多喝1杯水",
  hudActionHighUv: "紫外线强 · 注意遮阳防晒",
  hudActionComfort: "体感舒适 · 适合散步与通风",
  hudActionEvening: "夜晚平静 · 调暗屏幕放松",
  hudFocusEndsAt: (clk) => `预计 ${clk} 结束`,
  hudFocusTodayGoal: (done, target, mins, streak) => `今日 ${done}/${target}次 (${mins}分) · 连续 ${streak}天`,
  hudFocusEnvBaroCue: "气压偏低 · 缩短专注并多休息",
  hudFocusEnvDryCue: "空气干燥 · 开始前先喝一口水",
  hudFocusEnvAirElevated: "室外偏浑浊 · 室内安心专注",
  hudFocusEnvAirHigh: "室外空气较差 · 优先室内专注",
  hudFocusEnvCalmCue: "放松双肩 · 专注当下任务",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · 第${cur}/${total}轮`,
  hudBreatheLeftOnly: (mmss) => `剩余 ${mmss}`,
  hudBreatheTipIdle: "停下片刻，调整呼吸节奏",
  hudBreatheTipInhale: "用鼻腔缓慢深吸气",
  hudBreatheTipHold: "放松双肩，轻柔屏息",
  hudBreatheTipExhale: "经口细长平稳呼出",
  hudBreatheTipPaused: "已暂停 · 点击随时继续",
  hudBreatheTipDone: "60秒完成 · 保持平稳呼吸",
  hudBreatheTodayCount: (n) => `今日呼吸已完成 ${n}次`,
  hudBreatheShortCount: (n) => `呼吸 ${n}次`,
  hudDryWaterBonusHint: "空气干燥 (<40%) · 今日饮水目标已+1杯",
  hudDryBadgeShort: "干燥+1",
  companionForecast12hTitle: "12小时预报",
  companionHiLoRainLabel: "最高/最低·降水",
  companionHumidityLabel: "湿度·体感",
  companionUvWindLabel: "紫外线·风力",
  hudArcHumidity: (pct, tier) =>
    `湿度 ${pct}%${tier === "DRY" ? " 干燥" : tier === "HUMID" ? " 潮湿" : tier === "COMFORT" ? " 舒适" : ""}`,
  hudArcCountdown: (isNight, dur) => (isNight ? `日出 ${dur}` : `日落 ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) =>
    hi !== null && lo !== null ? `${cond} · 最高${hi}° 最低${lo}°` : cond,
  hudHeroRainCalm: (pct) => (pct !== null ? `降水 ${pct}% · 无需带伞` : "降水 --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `降水 ${pct}%` : "预计有雨"),
  hudUmbrellaPill: "请带伞",
  hudAirShortVerdict: {
    CLEAN: "清新",
    FAIR: "一般",
    ELEVATED: "偏多",
    HIGH: "注意",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "可通风",
    FAIR: "正常",
    ELEVATED: "建议口罩",
    HIGH: "请戴口罩",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `日出 ${riseClock} · 调暗灯光`,
  hudSubDayLine: (setClock, dur) => `日落 ${setClock} · 余 ${dur}`,
  hudActionRainContext: (hh) => (hh ? `预计${Number(hh)}时前后有雨` : "稍后预计有雨"),
  hudActionAirIndoorCue: "关窗保持室内舒适节奏",
};

const KO: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "날씨·컨디션, 집중 타이머, 일일 기록을 Even G2와 연동",
  bridgeConnecting: "연결 확인 중...",
  bridgeConnected: "G2 연결됨",
  bridgePreview: "브라우저 미리보기",
  btnCardView: "요약 보기",
  btnExpandedView: "기본 보기",
  hudMirrorLabel: "G2 화면 미리보기",
  hudModeExpanded: (p) => `페이지 ${p}/4`,
  hudModeBaroDetail: "12시간 예보·기압",
  hudModeCard: "요약 보기",
  hudModeBreathe60: "60초 호흡",
  hudModeEyeRest: "눈 휴식 (20-20-20)",
  uiThemeAuto: "테마: 자동",
  uiThemeLight: "테마: 라이트",
  uiThemeDark: "테마: 다크",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "빠른 도시 선택",
  controlsDetailsSummary: "조작 테스트",
  controlsLabel: "조작 테스트:",
  btnPrev: "이전",
  btnTap: "탭",
  btnHoldR: "길게",
  btnHoldL: "60초 호흡",
  btnDoubleExit: "2회: 종료",
  btnDoubleBack: "2회: 뒤로",
  btnNext: "다음",
  labelLocation: "위치",
  labelLanguage: "언어",
  btnUseGps: "현재 위치 가져오기",
  btnRefresh: "새로고침",
  sourcePreset: "프리셋",
  sourceGps: "GPS",
  sourceBridgeGps: "Even 앱 GPS",
  gpsCurrentLabel: "현재 위치",
  gpsLocalLabel: "현재 위치",
  syncRefreshing: "갱신 중...",
  syncJustNow: "방금",
  syncMinsAgo: (m) => `${m}분 전`,
  syncOfflineCached: (m) => `오프라인 · ${m}분 전`,
  syncOfflineEmpty: "오프라인 · 저장 데이터 없음",
  syncWaiting: "데이터 불러오는 중...",
  badgeOffline: "오프라인",
  badgeSyncing: "로딩 중",
  toastUpdated: "업데이트됨",
  toastOfflineCached: "오프라인 · 저장 데이터 표시",
  toastGpsUnavailable: "위치 정보를 사용할 수 없습니다",
  toastGpsDeclined: "위치 거부됨 · 프리셋 사용",
  bannerExitPreview: "실기기에서는 종료 확인을 표시합니다",
  focusStatusLabel: {
    idle: "대기 중",
    running: "집중 중",
    paused: "일시정지",
    completed: "완료",
  },
  breatheStatusLabel: {
    inactive: "대기 중",
    running: "호흡 중",
    paused: "일시정지",
    completed: "완료",
  },
  tabCondition: "1. 오늘 환경",
  tabFocusBreak: "2. 집중",
  tabBreathe: "3. 호흡",
  tabActions: "4. 기록",
  cardConditionTitle: "1. 오늘 환경·날씨와 체감",
  cardBaroDetailTitle: "12시간 예보·기압과 공기",
  cardFocusTitle: "2. 집중 타이머",
  cardBreatheTitle: "3. 60초 호흡 (4-4-6)",
  cardActionsTitle: "4. 오늘의 기록",
  btnOpenBaroDetail: "12시간 예보·기압 보기",
  btnSkipBreak: "휴식 건너뛰기",
  btnStartBreathe60: "60초 호흡 시작",
  metricMorningLight: "아침 햇빛 (권장)",
  metricDeepWork: "집중 피크",
  metricCaffeine: "카페인 자제",
  metricSunset: "일몰",
  metricNextSunrise: "내일 일출",
  companionCafAfter: (clock) => `${clock} 이후`,
  caffeineAnchorLabel: "수면용 카페인 기준",
  caffeineAnchorNote: "숙면을 위해 이 시각 이후에는 카페인을 줄이는 기준입니다.",
  caffeineOptSunset3: "일몰 3시간 전 (기본)",
  caffeineOptSunset2: "일몰 2시간 전",
  caffeineOptSunset4: "일몰 4시간 전",
  caffeineOptBed22: "취침 22:00 (13:00 이후 자제)",
  caffeineOptBed23: "취침 23:00 (14:00 이후 자제)",
  caffeineOptBed24: "취침 00:00 (15:00 이후 자제)",
  labelSurfacePressure: "기압 변화",
  labelUsAqi: "공기 상태",
  companionPressureDeltas: (d3, d6) => `3시간 ${d3} / 6시간 ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3시간 ${d3}`, `6시간 ${d6} hPa`],
  disclaimerInline: "일반 참고 정보이며 의학적 조언이나 진단이 아닙니다.",
  btnStartFocus: (m, b) => `${m}/${b}분 시작`,
  btnPauseFocus: "일시정지",
  btnResumeFocus: "재개",
  btnReset: "되돌리기",
  focusModeFocusBadge: "집중",
  focusModeBreakBadge: (b) => `자동 휴식 (${b}분)`,
  focusTodaySummary: (s, m) => `오늘 집중: ${s}회 (${m}분)`,
  hydrationTitle: "수분 기록 (잔)",
  hydrationGoalLabel: "하루 목표 (잔)",
  hydrationDropHint: "기압 하락 감지 · 물 한 잔을 권장합니다.",
  hydrationGoalReachedDropHint: "목표 달성 (기압 하락 시 수분을 자주 보충하세요).",
  hydrationGoalReachedHint: "오늘 수분 목표를 달성했습니다.",
  caffeineTitle: "카페인 기록 (잔)",
  caffeineOkHint: (clock) => `숙면을 위해 ${clock} 이후에는 카페인을 줄여보세요.`,
  caffeineWarnHint: (n) => `자제 시간대에 ${n}잔 기록되었습니다.`,
  dailyRhythmHeader: "오늘의 리듬 체크",
  todayCount: (d, full) => `오늘 ${d}/3${full ? " · 달성" : ""}`,
  streakBadge: (d) => `연속 ${d}일`,
  chkDaylightFull: "아침 햇빛 쬐기 (10분 이상)",
  chkCaffeineFull: "늦은 카페인 자제",
  chkCaffeineWithTime: (clock) => `${clock} 이후 카페인 자제`,
  chkFocusFull: "집중 타이머 1회 완료",
  checkinFocusHint: "집중 타이머를 1회 완료하면 자동으로 체크됩니다.",
  hardwareSectionTitle: "안경 연동 기능",
  toggleAutoPauseLabel: "안경 벗으면 자동 일시정지",
  toggleAutoPauseHint: "안경을 벗으면 멈추고, 다시 착용하면 이어집니다.",
  toggleImuLabel: "눈 휴식 알림 (20-20-20)",
  toggleImuHint: "기본 꺼짐. 집중 중 고개를 숙이고 있으면 20초 눈 휴식을 안내합니다.",
  btnPreviewEyeRest: "표시 테스트",
  attributionHtml:
    '<strong>데이터 출처 (CC BY 4.0):</strong> 날씨·기압은 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>, 대기질은 Open-Meteo 및 <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). <span class="nowrap-phrase">API 키 불필요.</span>',
  disclaimerFooterHtml:
    "<strong>정보 안내:</strong> 생체리듬, 기압, 수분/카페인 기록, 대기질 및 눈 휴식 안내는 일상 참고용이며 의학적 조언이나 진단이 아닙니다.",
  logSummary: "동작·동기화 로그",

  companionPhase: {
    MORNING_LIGHT: "아침 햇빛",
    DEEP_WORK_PEAK: "집중 피크",
    CAFFEINE_CUTOFF: "카페인 자제 전",
    SUNSET: "일몰까지",
  },
  companionPhasePreDawn: "일출 전",
  companionPhasePostSunset: "저녁 휴식",
  companionPressureStatus: {
    DROP_ALERT: "급강하",
    WATCH: "하락주의",
    STABLE: "안정",
    RISING: "상승",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "좋음",
    MODERATE: "보통",
    USG: "민감",
    UNHEALTHY: "나쁨",
    VERY_UNHEALTHY: "매우나쁨",
    HAZARDOUS: "위험",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "미착용",
  companionBreakStatus: "휴식",

  hudHeaderP1: "1/4 오늘 환경",
  hudHeaderBaroDetail: "1/4 12시간 예보·기압",
  hudHeaderP2: (m) => `2/4 집중·휴식 | 오늘 ${m}분`,
  hudHeaderBreathe60: "3/4 60초 호흡 | 4-4-6",
  hudHeaderP3: (s) => `4/4 오늘 기록 | 연속 ${s}일`,
  hudHeaderCard: "환경과 집중",
  hudHeaderEyeRest: "눈 휴식 (20-20-20)",
  hudCachedTag: "[저장됨]",
  hudSolarSyncing: "태양 데이터 동기화 중...",
  hudArcCafLabel: (c) => `${c}까지`,
  hudDialDrop: "하락",
  hudDialRun: "집중",
  hudDialCue: "환경",
  hudFooterP1: "[스크롤]페이지 [탭]상세 [길게]갱신 [2x]종료",
  hudFooterBaroDetail: "[탭/2x/스크롤] 오늘 환경(1/4) 복귀",
  hudFooterP2: "[탭]시작 [길게]시간 [스크롤]페이지 [2x]종료",
  hudFooterP2Idle: "[탭]시작 [길게]시간 [스크롤]페이지 [2x]종료",
  hudFooterP2Running: "[탭]일시정지 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterP2Paused: "[탭]재개 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterBreathe60: "[탭]시작 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterBreatheIdle: "[탭]시작 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterBreatheRunning: "[탭]일시정지 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterBreathePaused: "[탭]재개 [길게]초기화 [스크롤]페이지 [2x]종료",
  hudFooterP3: "[스크롤]선택 [탭]기록 [길게]취소 [2x]종료",
  hudFooterCard: "[탭/2x]복귀 [길게]집중 [스크롤]페이지",
  hudFooterEyeRest: "[탭/2x]닫기 · 6m 먼 곳 보기",
  hudPhase: {
    MORNING_LIGHT: "아침 햇빛",
    DEEP_WORK_PEAK: "집중 피크",
    CAFFEINE_CUTOFF: "카페인 자제 전",
    SUNSET: "일몰까지",
  },
  hudPhasePreDawn: "일출 전",
  hudPhasePostSunset: "저녁 휴식",
  hudCloudLabel: "구름양",
  hudOutLight: (m) => `아침 햇빛 약${m}분`,
  hudPeakShort: "집중 피크",
  hudEveningCueLine1: "조명을 낮추고 취침 준비",
  hudEveningCueLine2: (riseClock) => `내일 일출 ${riseClock}`,
  hudPreDawnCueLine1: "일출 후 아침 햇빛 쬐기",
  hudPreDawnCueLine2: (riseClock, min) => `일출 ${riseClock} | 약${min}분`,
  hudRiseShort: "일출",
  hudSetShort: "일몰",
  hudCafShort: "카페인",
  hudCafPast: "지금은 자제",
  hudCafIn: (d) => `${d} 남음`,
  hudHeroCafBefore: (clock, dur) => `카페인 ${clock}까지 (${dur} 남음)`,
  hudHeroCafAfter: "지금은 카페인 자제",
  hudPressureStatus: {
    DROP_ALERT: "급강하",
    WATCH: "하락주의",
    STABLE: "안정",
    RISING: "상승",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "기압 급하락 · 수분 섭취와 휴식",
    WATCH: "기압 하락세 · 페이스 조절",
    STABLE: "기압 안정 · 평소 페이스 유지",
    RISING: "기압 상승세 · 안정화 추세",
    UNAVAILABLE: "기압 데이터 없음",
  },
  hudSparkSpanLabel: (min, max) => `-12시간 (${min}-${max})`,
  hudSparkNowLabel: "현재",
  hudSparkSyncing: "12시간 추이 동기화 중...",
  hudAqiTier: {
    GOOD: "좋음",
    MODERATE: "보통",
    USG: "민감",
    UNHEALTHY: "나쁨",
    VERY_UNHEALTHY: "매우나쁨",
    HAZARDOUS: "위험",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "야외 채광에 쾌적한 공기",
    MODERATE: "일반 야외 휴식 무난함",
    USG: "야외 휴식은 짧게 권장",
    UNHEALTHY: "실내 휴식을 권장합니다",
    VERY_UNHEALTHY: "실내 환경을 우선하세요",
    HAZARDOUS: "외출을 피하고 실내에 머무세요",
    UNAVAILABLE: "대기질 동기화 중",
  },
  hudInfoOnlyShort: "참고 정보 전용 - 의학 조언 아님",
  hudWearingOn: "착용 중",
  hudWearingOff: "미착용",
  hudImuActive: "눈 휴식 20-20-20 켜짐",
  hudFocusModeShort: "집중",
  hudBreakModeShort: "휴식",
  hudRingFocusLabel: () => "집중",
  hudRingBreakLabel: () => "휴식",
  hudRingPausedLabel: "정지",
  hudRingBreakPausedLabel: "정지",
  hudAutoBreakLabel: (m) => `자동휴식 ${m}분`,
  hudBreakDoneBanner: () => "휴식 완료 · 집중 준비",
  hudBreakCueLine1: "6m 먼 곳을 보며 눈 휴식",
  hudBreakCueLine2: "물 한 잔으로 긴장 풀기",
  hudFocusAutoBreakHint: (b) => `자동 ${b}분 휴식`,
  hudDoneSummary: (b, m) => `오늘 집중: ${b}회 (${m}분)`,
  hudP2LogLabel: "기록",
  hudBreatheInhaleShort: "들숨",
  hudBreatheHoldShort: "멈춤",
  hudBreatheExhaleShort: "날숨",
  hudBreatheCycle: (c, t) => `사이클 ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `남음 ${mmss} · 사이클 ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "완료 · 60초";
    const word = phase === "inhale" ? "들숨" : phase === "hold" ? "멈춤" : "날숨";
    return `${icon} ${word} ${secText}`;
  },
  hudBreatheCalmCue: "잠시 숨을 고르며 리듬 정돈",
  hudBreatheDone: "60초 완료 · 탭하여 다시",
  hudEyeRestHeadline: "6m 먼 곳 보며 20초 휴식",
  hudEyeRestSub: "고개를 들고 눈과 목 이완",
  hudEyeRestSec: (s) => `남은 ${s}초`,

  hudConstellationLabel: "달성",
  hudStreakShort: (d) => `연속 ${d}일`,
  hudWaterShort: "물",
  hudCoffeeShort: "커피",
  hudConstNode1: "햇빛",
  hudConstNode2: "카페인",
  hudConstNode3: "집중",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} 아침 햇빛 (10분+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `${clk} 이후 카페인 자제` : "오후 카페인 자제"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 집중 타이머 1회 완료`,
  listRowWater: (c, g, dry) => (dry ? `물 ${c}/${g}잔 [+1·건조]` : `물 ${c}/${g}잔 [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `커피 ${c}잔 [+1·자제시간]`
      : isPast
        ? `커피 ${c}잔 [+1·지금자제]`
        : `커피 ${c}잔 [+1]`,
  listRowBackPage1: "-> 오늘 환경 (1/4)",

  menuPage1: "1/4 오늘 환경",
  menuPage2: "2/4 집중 타이머",
  menuPage3: "3/4 60초 호흡",
  menuPage4: "4/4 오늘 기록",
  menuSummaryCard: "요약 보기",
  menuBackExpanded: "기본 화면",
  menuBaroDetail: "12시간 예보·기압",
  menuStartFocus: "집중 시작",
  menuPauseFocus: "일시정지",
  menuCyclePreset: "시간 변경 25/50/90",
  menuSkipBreak: "휴식 건너뛰기",
  menuResetTimer: "타이머 되돌리기",
  menuBreathe60: "60초 호흡",
  menuWaterMinus: "물 -1잔",
  menuCoffeeMinus: "커피 -1잔",

  widgetTitle: "오늘 환경",
  widgetLblCloud: "구름양",
  widgetLblBaro: "기압",
  widgetLblRise: "일출",
  widgetLblSet: "일몰",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "맑음",
    PARTLY_CLOUDY: "구름조금",
    CLOUDY: "흐림",
    FOG: "안개",
    DRIZZLE: "이슬비",
    RAIN: "비",
    SNOW: "눈",
    STORM: "뇌우",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "건조", COMFORT: "쾌적", HUMID: "다습", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "좋음",
    FAIR: "보통",
    ELEVATED: "주의 (마스크)",
    HIGH: "나쁨 (마스크)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "야외 활동 쾌적",
    FAIR: "평소대로 무난",
    ELEVATED: "마스크 착용 권장",
    HIGH: "야외 활동 줄이기",
    UNAVAILABLE: "동기화 중",
  },
  uvTierLabel: { LOW: "약함", MODERATE: "보통", HIGH: "강함", VERY_HIGH: "매우강", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "바람약", BREEZY: "바람보통", WINDY: "바람강", STRONG: "강풍", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `체감 ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "강수 (우산)"
        : "강수 --"
      : umb
        ? `강수 ${pct}% (우산)`
        : `강수 ${pct}% (비 없음)`,
  hudHumidityLine: (pct, tier) => `습도 ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `자외선 ${uv} · ${wind}`,
  hudAirLabel: "공기",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "공기 좋음 · 야외 활동 쾌적"
      : v === "FAIR"
        ? "공기 보통 · 평소대로 무난"
        : v === "ELEVATED"
          ? "공기 주의 · 외출 시 마스크 권장"
          : v === "HIGH"
            ? "공기 나쁨 · 마스크·외출 자제"
            : "공기 -- · 동기화 중",
  hudBaroSummary: (st, hpa, d3) => `기압 ${st} ${hpa} (3시간 ${d3})`,
  hudBaroDeltaLabel: "기압변화",
  hudHiLoShort: (hi, lo) => `최고 ${hi} / 최저 ${lo}`,
  hudForecastNow: "지금",
  hudForecastHourLabel: (hh) => `${Number(hh)}시`,
  hudActionUmbrella: (hh) => (hh ? `${Number(hh)}시경 비 예보 · 우산을 챙기세요` : "비 예보 있음 · 우산을 챙기세요"),
  hudActionAirElevated: "공기 주의 · 외출 시 마스크 권장",
  hudActionAirHigh: "공기 나쁨 · 장시간 외출 자제",
  hudActionBaroDrop: "기압 하강 중 · 수분 보충과 휴식 권장",
  hudActionDryAir: "건조한 공기 · 물 한 잔 더 챙기세요",
  hudActionHighUv: "자외선 강함 · 선글라스·차단 권장",
  hudActionComfort: "쾌적한 날씨 · 가벼운 산책에 좋아요",
  hudActionEvening: "편안한 저녁 · 화면 밝기 낮추고 휴식",
  hudFocusEndsAt: (clk) => `${clk} 종료 예정`,
  hudFocusTodayGoal: (done, target, mins, streak) => `오늘 ${done}/${target}회 (${mins}분) · 연속 ${streak}일`,
  hudFocusEnvBaroCue: "기압 하강 중 · 짧게 집중하고 쉬기",
  hudFocusEnvDryCue: "건조한 공기 · 시작 전 물 한 모금",
  hudFocusEnvAirElevated: "외기 주의 · 실내에서 차분히 집중",
  hudFocusEnvAirHigh: "외기 나쁨 · 실내에서 무리 없이 집중",
  hudFocusEnvCalmCue: "어깨 힘을 빼고 편안하게 집중하세요",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · ${cur}/${total}회`,
  hudBreatheLeftOnly: (mmss) => `${mmss} 남음`,
  hudBreatheTipIdle: "잠시 멈춰 호흡을 가다듬어 보세요",
  hudBreatheTipInhale: "코로 천천히 숨을 들이마세요",
  hudBreatheTipHold: "어깨 힘을 빼고 고요히 머무세요",
  hudBreatheTipExhale: "입으로 길고 부드럽게 내쉬세요",
  hudBreatheTipPaused: "일시정지 · 탭하여 계속하기",
  hudBreatheTipDone: "60초 완료 · 차분한 호흡을 이어가세요",
  hudBreatheTodayCount: (n) => `오늘 호흡 ${n}회 완료`,
  hudBreatheShortCount: (n) => `호흡 ${n}회`,
  hudDryWaterBonusHint: "공기가 건조함 (<40%) · 오늘 물 목표 +1잔 조정",
  hudDryBadgeShort: "건조+1",
  companionForecast12hTitle: "12시간 예보",
  companionHiLoRainLabel: "최고/최저·강수",
  companionHumidityLabel: "습도·쾌적도",
  companionUvWindLabel: "자외선·바람",
  hudArcHumidity: (pct, tier) =>
    `습도 ${pct}%${tier === "DRY" ? " 건조" : tier === "HUMID" ? " 다습" : tier === "COMFORT" ? " 쾌적" : ""}`,
  hudArcCountdown: (isNight, dur) => (isNight ? `일출 ${dur}` : `일몰 ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) =>
    hi !== null && lo !== null ? `${cond} · 최고${hi}° 최저${lo}°` : cond,
  hudHeroRainCalm: (pct) => (pct !== null ? `강수 ${pct}% · 우산 불필요` : "강수 --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `강수 ${pct}%` : "비 예보"),
  hudUmbrellaPill: "우산 필수",
  hudAirShortVerdict: {
    CLEAN: "좋음",
    FAIR: "보통",
    ELEVATED: "주의",
    HIGH: "나쁨",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "환기 OK",
    FAIR: "보통",
    ELEVATED: "마스크 권장",
    HIGH: "마스크 착용",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `일출 ${riseClock} · 취침 준비`,
  hudSubDayLine: (setClock, dur) => `일몰 ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `${Number(hh)}시경 비 예보` : "곧 비 예보 있음"),
  hudActionAirIndoorCue: "창문을 닫고 실내에서 여유롭게",
};

const DE: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Wetter, Komfort, Fokus-Timer & Tageslog für Even G2",
  bridgeConnecting: "Verbindung wird geprüft...",
  bridgeConnected: "G2 Verbunden",
  bridgePreview: "Browser-Vorschau",
  btnCardView: "Kurzansicht",
  btnExpandedView: "Standard",
  hudMirrorLabel: "G2 Bildschirm-Vorschau",
  hudModeExpanded: (p) => `Seite ${p}/4`,
  hudModeBaroDetail: "12h Prognose & Druck",
  hudModeCard: "Kurzansicht",
  hudModeBreathe60: "60s Atemübung",
  hudModeEyeRest: "Augenpause (20-20-20)",
  uiThemeAuto: "Design: Auto",
  uiThemeLight: "Design: Hell",
  uiThemeDark: "Design: Dunkel",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "Schnellauswahl Städte",
  controlsDetailsSummary: "Steuerung testen",
  controlsLabel: "Test:",
  btnPrev: "Zurück",
  btnTap: "Tippen",
  btnHoldR: "Halten",
  btnHoldL: "60s Atem",
  btnDoubleExit: "2x: Beenden",
  btnDoubleBack: "2x: Zurück",
  btnNext: "Weiter",
  labelLocation: "Ort",
  labelLanguage: "Sprache",
  btnUseGps: "Aktuellen Ort nutzen",
  btnRefresh: "Aktualisieren",
  sourcePreset: "Voreinstellung",
  sourceGps: "GPS",
  sourceBridgeGps: "Even-App GPS",
  gpsCurrentLabel: "Aktueller Ort",
  gpsLocalLabel: "Aktueller Ort",
  syncRefreshing: "Aktualisiert...",
  syncJustNow: "Gerade eben",
  syncMinsAgo: (m) => `Vor ${m} Min.`,
  syncOfflineCached: (m) => `Offline · vor ${m} Min.`,
  syncOfflineEmpty: "Offline · Keine gespeicherten Daten",
  syncWaiting: "Daten werden geladen...",
  badgeOffline: "Offline",
  badgeSyncing: "Lädt",
  toastUpdated: "Aktualisiert",
  toastOfflineCached: "Offline · Gespeicherte Daten",
  toastGpsUnavailable: "Standort nicht verfügbar",
  toastGpsDeclined: "Standort abgelehnt · Voreinstellung",
  bannerExitPreview: "Auf G2: Beenden-Dialog öffnen",
  focusStatusLabel: {
    idle: "Bereit",
    running: "Aktiv",
    paused: "Pausiert",
    completed: "Fertig",
  },
  breatheStatusLabel: {
    inactive: "Bereit",
    running: "Atmet",
    paused: "Pausiert",
    completed: "Fertig",
  },
  tabCondition: "1. Heute",
  tabFocusBreak: "2. Fokus",
  tabBreathe: "3. Atem",
  tabActions: "4. Log",
  cardConditionTitle: "1. Wetter & Wohlbefinden",
  cardBaroDetailTitle: "12h Prognose, Druck & Luft",
  cardFocusTitle: "2. Fokus-Timer",
  cardBreatheTitle: "3. 60s Atemübung (4-4-6)",
  cardActionsTitle: "4. Tageslog",
  btnOpenBaroDetail: "12h Prognose & Druck",
  btnSkipBreak: "Pause überspringen",
  btnStartBreathe60: "60s Atemübung starten",
  metricMorningLight: "Morgenlicht (Empf.)",
  metricDeepWork: "Fokus-Hoch",
  metricCaffeine: "Koffein meiden",
  metricSunset: "Sonnenuntergang",
  metricNextSunrise: "Nächster Aufgang",
  companionCafAfter: (clock) => `Ab ${clock}`,
  caffeineAnchorLabel: "Koffein-Richtzeit",
  caffeineAnchorNote: "Für besseren Schlaf nach dieser Zeit auf Koffein verzichten.",
  caffeineOptSunset3: "3h vor Sonnenuntergang (Standard)",
  caffeineOptSunset2: "2h vor Sonnenuntergang",
  caffeineOptSunset4: "4h vor Sonnenuntergang",
  caffeineOptBed22: "Schlafenszeit 22:00 (ab 13:00 meiden)",
  caffeineOptBed23: "Schlafenszeit 23:00 (ab 14:00 meiden)",
  caffeineOptBed24: "Schlafenszeit 00:00 (ab 15:00 meiden)",
  labelSurfacePressure: "Luftdruck",
  labelUsAqi: "Luftkomfort",
  companionPressureDeltas: (d3, d6) => `3h ${d3} / 6h ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3h ${d3}`, `6h ${d6} hPa`],
  disclaimerInline: "Nur als Alltagshinweis – keine medizinische Beratung oder Diagnose.",
  btnStartFocus: (m, b) => `${m}/${b}m starten`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Weiter",
  btnReset: "Zurücksetzen",
  focusModeFocusBadge: "Fokus",
  focusModeBreakBadge: (b) => `Auto-Pause (${b}m)`,
  focusTodaySummary: (s, m) => `Heute: ${s} Einheiten (${m}m)`,
  hydrationTitle: "Wasser (Gläser)",
  hydrationGoalLabel: "Tagesziel (Gläser)",
  hydrationDropHint: "Druckabfall erkannt · Ein Glas Wasser trinken.",
  hydrationGoalReachedDropHint: "Ziel erreicht (bei Druckabfall weiter trinken).",
  hydrationGoalReachedHint: "Tagesziel für Wasser erreicht.",
  caffeineTitle: "Koffein (Tassen)",
  caffeineOkHint: (clock) => `Für guten Schlaf ab ${clock} kein Koffein.`,
  caffeineWarnHint: (n) => `${n} späte Tasse(n) in der Ruhezeit erfasst.`,
  dailyRhythmHeader: "Heutiger Rhythmus",
  todayCount: (d, full) => `Heute ${d}/3${full ? " · Erreicht" : ""}`,
  streakBadge: (d) => `Serie ${d}T`,
  chkDaylightFull: "Morgenlicht (10m+)",
  chkCaffeineFull: "Spät kein Koffein",
  chkCaffeineWithTime: (clock) => `Kein Koffein ab ${clock}`,
  chkFocusFull: "1 Fokus-Einheit abgeschlossen",
  checkinFocusHint: "Wird nach einer abgeschlossenen Fokus-Einheit automatisch abgehakt.",
  hardwareSectionTitle: "Brillen-Funktionen",
  toggleAutoPauseLabel: "Automatisch pausieren beim Absetzen",
  toggleAutoPauseHint: "Pausiert beim Absetzen der Brille und setzt beim Aufsetzen fort.",
  toggleImuLabel: "Augenpausen-Hinweis (20-20-20)",
  toggleImuHint: "Standardmäßig AUS. Erinnert bei längerem Blick nach unten an 20s Pause.",
  btnPreviewEyeRest: "Anzeige testen",
  attributionHtml:
    '<strong>Datenquelle (CC BY 4.0):</strong> Wetter & Luftdruck von <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; Luftqualität von Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). <span class="nowrap-phrase">Kein API-Key nötig.</span>',
  disclaimerFooterHtml:
    "<strong>Hinweis:</strong> Licht-, Luftdruck-, Wasser/Koffein-, Luftqualitäts- und Augenpausen-Hinweise dienen ausschließlich der allgemeinen Orientierung und stellen keine medizinische Beratung dar.",
  logSummary: "Aktivitäts- & Sync-Log",

  companionPhase: {
    MORNING_LIGHT: "Morgenlicht",
    DEEP_WORK_PEAK: "Fokus-Hoch",
    CAFFEINE_CUTOFF: "Letztes Koffein",
    SUNSET: "Bis Sonnenuntergang",
  },
  companionPhasePreDawn: "Vor Sonnenaufgang",
  companionPhasePostSunset: "Abendruhe",
  companionPressureStatus: {
    DROP_ALERT: "Druckabfall",
    WATCH: "Sinkend",
    STABLE: "Stabil",
    RISING: "Steigend",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "Gut",
    MODERATE: "Mäßig",
    USG: "Sensibel",
    UNHEALTHY: "Schlecht",
    VERY_UNHEALTHY: "Sehr schlecht",
    HAZARDOUS: "Gefahr",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "Abgesetzt",
  companionBreakStatus: "Pause",

  hudHeaderP1: "1/4 HEUTE",
  hudHeaderBaroDetail: "1/4 12H PROGNOSE",
  hudHeaderP2: (m) => `2/4 FOKUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 60S ATEM | 4-4-6",
  hudHeaderP3: (s) => `4/4 TAGESLOG | ${s}T`,
  hudHeaderCard: "WETTER & FOKUS",
  hudHeaderEyeRest: "AUGENPAUSE (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sonnendaten laden...",
  hudArcCafLabel: (c) => `Bis ${c}`,
  hudDialDrop: "SINKT",
  hudDialRun: "FOKUS",
  hudDialCue: "INFO",
  hudFooterP1: "[Scroll] S. [Tap] 12h [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Zurück zu Heute (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP2Paused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathePaused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP3: "[Scroll] Wahl [Tap] Log [Hold] Undo [2x] Exit",
  hudFooterCard: "[Tap/2x] Zurück [Hold] Fokus [Scroll] S.",
  hudFooterEyeRest: "[Tap/2x] Weiter · 6m weit blicken",
  hudPhase: {
    MORNING_LIGHT: "MORGENLICHT",
    DEEP_WORK_PEAK: "FOKUS-HOCH",
    CAFFEINE_CUTOFF: "LETZTES KOFFEIN",
    SUNSET: "BIS SONNENUNTERGANG",
  },
  hudPhasePreDawn: "VOR SONNENAUFGANG",
  hudPhasePostSunset: "ABENDRUHE",
  hudCloudLabel: "Wolken",
  hudOutLight: (m) => `Licht ~${m}m`,
  hudPeakShort: "Fokus-Hoch",
  hudEveningCueLine1: "Licht dimmen für Schlaf",
  hudEveningCueLine2: (riseClock) => `Sonnenaufgang ${riseClock}`,
  hudPreDawnCueLine1: "Morgenlicht nach Aufgang",
  hudPreDawnCueLine2: (riseClock, min) => `Aufgang ${riseClock} | ~${min}m`,
  hudRiseShort: "Aufg",
  hudSetShort: "Unterg.",
  hudCafShort: "Koffein",
  hudCafPast: "Jetzt meiden",
  hudCafIn: (d) => `in ${d}`,
  hudHeroCafBefore: (clock, dur) => `Koffein bis ${clock} (${dur})`,
  hudHeroCafAfter: "Koffeinfrei jetzt",
  hudPressureStatus: {
    DROP_ALERT: "Abfall",
    WATCH: "Sinkend",
    STABLE: "Stabil",
    RISING: "Steigend",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Starker Abfall · Wasser & Pausen",
    WATCH: "Leichter Abfall · ruhig takten",
    STABLE: "Druck stabil · normaler Takt",
    RISING: "Druck steigt · ruhiger Trend",
    UNAVAILABLE: "Keine Druckdaten",
  },
  hudSparkSpanLabel: (min, max) => `-12h (${min}-${max})`,
  hudSparkNowLabel: "JETZT",
  hudSparkSyncing: "12h Trend wird geladen...",
  hudAqiTier: {
    GOOD: "GUT",
    MODERATE: "OK",
    USG: "SENS",
    UNHEALTHY: "SCHLECHT",
    VERY_UNHEALTHY: "SEHR SCHL",
    HAZARDOUS: "GEFAHR",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "Gute Luft für kurze Pausen draußen",
    MODERATE: "Akzeptable Außenluft",
    USG: "Leichte Belastung · Pausen kurz halten",
    UNHEALTHY: "Schlechte Luft · besser drinnen bleiben",
    VERY_UNHEALTHY: "Sehr schlechte Luft · drinnen bleiben",
    HAZARDOUS: "Gefahr · bitte drinnen bleiben",
    UNAVAILABLE: "Luftqualität wird geladen",
  },
  hudInfoOnlyShort: "Nur Hinweis - kein Arzt-Rat",
  hudWearingOn: "Getragen",
  hudWearingOff: "ABGESETZT",
  hudImuActive: "20-20-20 AKTIV",
  hudFocusModeShort: "FOKUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: () => "FOKUS",
  hudRingBreakLabel: () => "PAUSE",
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Auto-Pause (${m}m)`,
  hudBreakDoneBanner: () => "Pause fertig - Fokus bereit",
  hudBreakCueLine1: "6m weit blicken für Augen",
  hudBreakCueLine2: "Ein Glas Wasser trinken",
  hudFocusAutoBreakHint: (b) => `Danach ${b}m Pause`,
  hudDoneSummary: (b, m) => `Heute: ${b} (${m}m)`,
  hudP2LogLabel: "Check",
  hudBreatheInhaleShort: "Ein",
  hudBreatheHoldShort: "Halt",
  hudBreatheExhaleShort: "Aus",
  hudBreatheCycle: (c, t) => `Zyklus ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Rest ${mmss} · Zyklus ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "FERTIG · 60s";
    const w = phase === "inhale" ? "Ein" : phase === "hold" ? "Halten" : "Aus";
    return `${icon} ${w} ${secText}`;
  },
  hudBreatheCalmCue: "60s ruhig durchatmen",
  hudBreatheDone: "60s fertig · Tippen erneut",
  hudEyeRestHeadline: "6M WEIT BLICKEN",
  hudEyeRestSub: "Augen & Nacken lockern",
  hudEyeRestSec: (s) => `Noch ${s}s`,

  hudConstellationLabel: "Ziel",
  hudStreakShort: (d) => `Serie ${d}T`,
  hudWaterShort: "Wasser",
  hudCoffeeShort: "Kaffee",
  hudConstNode1: "Licht",
  hudConstNode2: "Koffein",
  hudConstNode3: "Fokus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Morgenlicht (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Kein Koffein ab ${clk}` : "Spät kein Koffein"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 Fokus-Einheit`,
  listRowWater: (c, g, dry) => (dry ? `Wasser ${c}/${g} [+1·Trock.]` : `Wasser ${c}/${g} [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Kaffee ${c} [+1 · spät]`
      : isPast
        ? `Kaffee ${c} [+1 · meiden]`
        : `Kaffee ${c} [+1]`,
  listRowBackPage1: "-> Heute (1/4)",

  menuPage1: "1/4 Heute",
  menuPage2: "2/4 Fokus-Timer",
  menuPage3: "3/4 60s Atem",
  menuPage4: "4/4 Tageslog",
  menuSummaryCard: "Kurzansicht",
  menuBackExpanded: "Standardansicht",
  menuBaroDetail: "12h Prognose",
  menuStartFocus: "Fokus Start",
  menuPauseFocus: "Fokus Pause",
  menuCyclePreset: "Takt 25/50/90",
  menuSkipBreak: "Pause überspr.",
  menuResetTimer: "Timer Reset",
  menuBreathe60: "60s Atem",
  menuWaterMinus: "Wasser -1",
  menuCoffeeMinus: "Kaffee -1",

  widgetTitle: "HEUTE",
  widgetLblCloud: "Wolken",
  widgetLblBaro: "Druck",
  widgetLblRise: "Aufg",
  widgetLblSet: "Unterg.",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "Klar",
    PARTLY_CLOUDY: "Wolkig",
    CLOUDY: "Bewölkt",
    FOG: "Nebel",
    DRIZZLE: "Niesel",
    RAIN: "Regen",
    SNOW: "Schnee",
    STORM: "Gewitter",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "Trock.", COMFORT: "Angen.", HUMID: "Schwül", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "Sauber",
    FAIR: "Mäßig",
    ELEVATED: "Erhöht (Maske)",
    HIGH: "Hoch (Maske)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "Frische Außenluft",
    FAIR: "Draußen angenehm",
    ELEVATED: "Draußen Maske ratsam",
    HIGH: "Draußen kurz bleiben",
    UNAVAILABLE: "Daten laden",
  },
  uvTierLabel: { LOW: "Niedr.", MODERATE: "Mäßig", HIGH: "Hoch", VERY_HIGH: "Max", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "Ruhig", BREEZY: "Brise", WINDY: "Windig", STRONG: "Stark", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `Gef. ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "Regen (Schirm)"
        : "Regen --"
      : umb
        ? `Regen ${pct}% (Schirm)`
        : `Regen ${pct}% (o. Schirm)`,
  hudHumidityLine: (pct, tier) => `Feucht. ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `UV ${uv} · ${wind}`,
  hudAirLabel: "Luft",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "Luft Sauber · Frisch draußen"
      : v === "FAIR"
        ? "Luft Mäßig · Angenehm draußen"
        : v === "ELEVATED"
          ? "Luft Erhöht · Maske ratsam"
          : v === "HIGH"
            ? "Luft Hoch · Maske & kurz raus"
            : "Luft -- · Daten laden",
  hudBaroSummary: (st, hpa, d3) => `Druck ${st} ${hpa} (3h ${d3})`,
  hudBaroDeltaLabel: "Druck ±",
  hudHiLoShort: (hi, lo) => `Max ${hi} / Min ${lo}`,
  hudForecastNow: "Jetzt",
  hudForecastHourLabel: (hh) => `${hh}:00`,
  hudActionUmbrella: (hh) => (hh ? `Regen um ${hh}:00 - Schirm mitnehmen` : "Regen erwartet - Schirm mitnehmen"),
  hudActionAirElevated: "Luft belastet - Maske ratsam",
  hudActionAirHigh: "Luft schlecht - draußen kurz bleiben",
  hudActionBaroDrop: "Druckabfall - trinken & pausieren",
  hudActionDryAir: "Trockene Luft - +1 Glas Wasser trinken",
  hudActionHighUv: "Starke UV - Sonnenbrille & Schatten",
  hudActionComfort: "Angenehmes Klima - ideal zum Spazieren",
  hudActionEvening: "Ruhiger Abend - Bildschirme dimmen",
  hudFocusEndsAt: (clk) => `Ende ${clk}`,
  hudFocusTodayGoal: (done, target, mins, streak) => `Heute ${done}/${target} (${mins}m) · Serie ${streak}T`,
  hudFocusEnvBaroCue: "Druck sinkt - ruhiges Tempo wählen",
  hudFocusEnvDryCue: "Trockene Luft - kurz Wasser trinken",
  hudFocusEnvAirElevated: "Draußen belastet - ruhig drinnen",
  hudFocusEnvAirHigh: "Schlechte Luft - drinnen bleiben",
  hudFocusEnvCalmCue: "Schultern lockern & ruhig starten",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · Zyklus ${cur}/${total}`,
  hudBreatheLeftOnly: (mmss) => `Noch ${mmss}`,
  hudBreatheTipIdle: "Kurz innehalten & Atem beruhigen",
  hudBreatheTipInhale: "Langsam durch die Nase einatmen",
  hudBreatheTipHold: "Schultern entspannen & sanft halten",
  hudBreatheTipExhale: "Lang und ruhig ausatmen",
  hudBreatheTipPaused: "Pausiert - tippen zum Fortsetzen",
  hudBreatheTipDone: "60s fertig - diese Ruhe mitnehmen",
  hudBreatheTodayCount: (n) => `Heute geatmet: ${n}x fertig`,
  hudBreatheShortCount: (n) => `Atem ${n}x`,
  hudDryWaterBonusHint: "Trockene Luft (<40%) - Tagesziel heute +1 Glas.",
  hudDryBadgeShort: "Trock.+1",
  companionForecast12hTitle: "12h Prognose",
  companionHiLoRainLabel: "Max/Min & Regen",
  companionHumidityLabel: "Feuchte & Komfort",
  companionUvWindLabel: "UV & Wind",
  hudArcHumidity: (pct, tier) =>
    tier === "HUMID" ? `Schwül ${pct}%` : tier === "DRY" ? `Trocken ${pct}%` : `Feuchte ${pct}%`,
  hudArcCountdown: (isNight, dur) => (isNight ? `Aufg. ${dur}` : `Unterg. ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) => (hi !== null && lo !== null ? `${cond} · ${hi}° / ${lo}°` : cond),
  hudHeroRainCalm: (pct) => (pct !== null ? `Regen ${pct}% · Kein Schirm` : "Regen --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `Regen ${pct}%` : "Regen"),
  hudUmbrellaPill: "Schirm",
  hudAirShortVerdict: {
    CLEAN: "Sauber",
    FAIR: "Mäßig",
    ELEVATED: "Erhöht",
    HIGH: "Hoch",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "Frisch",
    FAIR: "Normal",
    ELEVATED: "Maske empf.",
    HIGH: "Maske",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `Aufg. ${riseClock} · Licht dimmen`,
  hudSubDayLine: (setClock, dur) => `Unterg. ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `Regen gegen ${hh}:00 erwartet` : "Regen in den nächsten Std."),
  hudActionAirIndoorCue: "Fenster schließen & ruhig bleiben",
};

const FR: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Météo, confort, minuteur focus & journal synchronisés sur Even G2",
  bridgeConnecting: "Connexion...",
  bridgeConnected: "G2 Connecté",
  bridgePreview: "Aperçu navigateur",
  btnCardView: "Résumé",
  btnExpandedView: "Standard",
  hudMirrorLabel: "Aperçu écran G2",
  hudModeExpanded: (p) => `Page ${p}/4`,
  hudModeBaroDetail: "Prévision 12h & Pression",
  hudModeCard: "Vue résumé",
  hudModeBreathe60: "Respiration 60s",
  hudModeEyeRest: "Pause yeux (20-20-20)",
  uiThemeAuto: "Thème : Auto",
  uiThemeLight: "Thème : Clair",
  uiThemeDark: "Thème : Sombre",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "Villes rapides",
  controlsDetailsSummary: "Test commandes",
  controlsLabel: "Test :",
  btnPrev: "Préc.",
  btnTap: "Tap",
  btnHoldR: "Maintien",
  btnHoldL: "Resp. 60s",
  btnDoubleExit: "2x : Quitter",
  btnDoubleBack: "2x : Retour",
  btnNext: "Suiv.",
  labelLocation: "Lieu",
  labelLanguage: "Langue",
  btnUseGps: "Ma position",
  btnRefresh: "Actualiser",
  sourcePreset: "Préréglage",
  sourceGps: "GPS",
  sourceBridgeGps: "GPS App Even",
  gpsCurrentLabel: "Position actuelle",
  gpsLocalLabel: "Position actuelle",
  syncRefreshing: "Actualisation...",
  syncJustNow: "À l'instant",
  syncMinsAgo: (m) => `Il y a ${m} min`,
  syncOfflineCached: (m) => `Hors ligne · ${m} min`,
  syncOfflineEmpty: "Hors ligne · Aucune donnée",
  syncWaiting: "Chargement des données...",
  badgeOffline: "Hors ligne",
  badgeSyncing: "Chargement",
  toastUpdated: "Mis à jour",
  toastOfflineCached: "Hors ligne · Données enregistrées",
  toastGpsUnavailable: "Position indisponible",
  toastGpsDeclined: "Position refusée · Préréglage utilisé",
  bannerExitPreview: "Sur G2 : ouvre la confirmation de sortie",
  focusStatusLabel: {
    idle: "Prêt",
    running: "En cours",
    paused: "En pause",
    completed: "Terminé",
  },
  breatheStatusLabel: {
    inactive: "Prêt",
    running: "En cours",
    paused: "En pause",
    completed: "Terminé",
  },
  tabCondition: "1. Météo",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Journal",
  cardConditionTitle: "1. Météo & confort du jour",
  cardBaroDetailTitle: "Prévision 12h, pression & air",
  cardFocusTitle: "2. Minuteur Focus",
  cardBreatheTitle: "3. Respiration 60s (4-4-6)",
  cardActionsTitle: "4. Journal du jour",
  btnOpenBaroDetail: "Prévision 12h & pression",
  btnSkipBreak: "Passer la pause",
  btnStartBreathe60: "Lancer 60s",
  metricMorningLight: "Lumière du matin",
  metricDeepWork: "Pic de focus",
  metricCaffeine: "Limite caféine",
  metricSunset: "Coucher du soleil",
  metricNextSunrise: "Prochain lever",
  companionCafAfter: (clock) => `Après ${clock}`,
  caffeineAnchorLabel: "Repère caféine & sommeil",
  caffeineAnchorNote: "Pour préserver le sommeil, évitez la caféine après cette heure.",
  caffeineOptSunset3: "3h avant le coucher (défaut)",
  caffeineOptSunset2: "2h avant le coucher",
  caffeineOptSunset4: "4h avant le coucher",
  caffeineOptBed22: "Coucher 22:00 (après 13:00)",
  caffeineOptBed23: "Coucher 23:00 (après 14:00)",
  caffeineOptBed24: "Coucher 00:00 (après 15:00)",
  labelSurfacePressure: "Pression barométrique",
  labelUsAqi: "Confort de l'air",
  companionPressureDeltas: (d3, d6) => `3h ${d3} / 6h ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3h ${d3}`, `6h ${d6} hPa`],
  disclaimerInline: "Information bien-être uniquement – pas un avis médical.",
  btnStartFocus: (m, b) => `Lancer ${m}/${b}m`,
  btnPauseFocus: "Pause",
  btnResumeFocus: "Reprendre",
  btnReset: "Réinitialiser",
  focusModeFocusBadge: "Focus",
  focusModeBreakBadge: (b) => `Pause auto (${b}m)`,
  focusTodaySummary: (s, m) => `Aujourd'hui : ${s} (${m}m)`,
  hydrationTitle: "Eau (verres)",
  hydrationGoalLabel: "Objectif (verres)",
  hydrationDropHint: "Baisse de pression détectée · Pensez à boire un verre d'eau.",
  hydrationGoalReachedDropHint: "Objectif atteint (continuez à vous hydrater).",
  hydrationGoalReachedHint: "Objectif d'hydratation atteint.",
  caffeineTitle: "Caféine (tasses)",
  caffeineOkHint: (clock) => `Pour mieux dormir, évitez la caféine après ${clock}.`,
  caffeineWarnHint: (n) => `${n} tasse(s) tardive(s) enregistrée(s).`,
  dailyRhythmHeader: "Rythme du jour",
  todayCount: (d, full) => `${d}/3 aujourd'hui${full ? " · Atteint" : ""}`,
  streakBadge: (d) => `Série ${d}j`,
  chkDaylightFull: "Lumière du matin (10m+)",
  chkCaffeineFull: "Sans caféine tard",
  chkCaffeineWithTime: (clock) => `Sans caféine après ${clock}`,
  chkFocusFull: "1 session focus terminée",
  checkinFocusHint: "Se coche automatiquement à la fin d'une session focus.",
  hardwareSectionTitle: "Fonctions des lunettes",
  toggleAutoPauseLabel: "Pause auto au retrait",
  toggleAutoPauseHint: "Met en pause si vous retirez les lunettes et reprend au port.",
  toggleImuLabel: "Rappel pause yeux (20-20-20)",
  toggleImuHint: "Désactivé par défaut. Propose 20s de pause visuelle pendant le focus.",
  btnPreviewEyeRest: "Tester l'affichage",
  attributionHtml:
    '<strong>Attribution (CC BY 4.0) :</strong> Météo et pression par <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> ; qualité de l\'air par Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). <span class="nowrap-phrase">Sans clé API.</span>',
  disclaimerFooterHtml:
    "<strong>Avertissement :</strong> Les repères de lumière, pression, eau/caféine, qualité de l'air et pause visuelle sont fournis à titre informatif uniquement et ne constituent pas un avis médical.",
  logSummary: "Journal d'activité & sync",

  companionPhase: {
    MORNING_LIGHT: "Lumière matin",
    DEEP_WORK_PEAK: "Pic focus",
    CAFFEINE_CUTOFF: "Dernière caféine",
    SUNSET: "Avant coucher",
  },
  companionPhasePreDawn: "Avant lever",
  companionPhasePostSunset: "Soirée calme",
  companionPressureStatus: {
    DROP_ALERT: "Chute",
    WATCH: "Baisse",
    STABLE: "Stable",
    RISING: "Hausse",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "Bon",
    MODERATE: "Modéré",
    USG: "Sensible",
    UNHEALTHY: "Mauvais",
    VERY_UNHEALTHY: "Très mauvais",
    HAZARDOUS: "Danger",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "Retirées",
  companionBreakStatus: "Pause",

  hudHeaderP1: "1/4 MÉTÉO",
  hudHeaderBaroDetail: "1/4 PRÉVISION 12H",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 JOURNAL | ${s}j`,
  hudHeaderCard: "MÉTÉO & FOCUS",
  hudHeaderEyeRest: "PAUSE YEUX (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sync solaire...",
  hudArcCafLabel: (c) => `Avant ${c}`,
  hudDialDrop: "CHUTE",
  hudDialRun: "FOCUS",
  hudDialCue: "ÉTAT",
  hudFooterP1: "[Scroll] P. [Tap] 12h [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Retour Météo (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Cycle [Scroll] P. [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Cycle [Scroll] P. [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterP2Paused: "[Tap] Suite [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterBreathePaused: "[Tap] Suite [Hold] Reset [Scroll] P. [2x] Exit",
  hudFooterP3: "[Scroll] Choix [Tap] Log [Hold] Annul [2x] Exit",
  hudFooterCard: "[Tap/2x] Retour [Hold] Focus [Scroll] P.",
  hudFooterEyeRest: "[Tap/2x] Fermer · Regard 6m",
  hudPhase: {
    MORNING_LIGHT: "LUMIÈRE MATIN",
    DEEP_WORK_PEAK: "PIC FOCUS",
    CAFFEINE_CUTOFF: "DERNIÈRE CAFÉINE",
    SUNSET: "AVANT COUCHER",
  },
  hudPhasePreDawn: "AVANT LEVER",
  hudPhasePostSunset: "SOIRÉE CALME",
  hudCloudLabel: "Nuages",
  hudOutLight: (m) => `Lumière ~${m}m`,
  hudPeakShort: "Pic focus",
  hudEveningCueLine1: "Baisser lumière pour dormir",
  hudEveningCueLine2: (riseClock) => `Prochain lever ${riseClock}`,
  hudPreDawnCueLine1: "Prévoir lumière après lever",
  hudPreDawnCueLine2: (riseClock, min) => `Lever ${riseClock} | ~${min}m`,
  hudRiseShort: "Lev",
  hudSetShort: "Cou",
  hudCafShort: "Caféine",
  hudCafPast: "À éviter",
  hudCafIn: (d) => `dans ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caféine jusqu'à ${clock} (${dur})`,
  hudHeroCafAfter: "Éviter la caféine",
  hudPressureStatus: {
    DROP_ALERT: "Chute",
    WATCH: "Baisse",
    STABLE: "Stable",
    RISING: "Hausse",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Chute pression · eau & pauses",
    WATCH: "Baisse modérée · garder le rythme",
    STABLE: "Pression stable · rythme normal",
    RISING: "Pression en hausse · temps calme",
    UNAVAILABLE: "Pression indisponible",
  },
  hudSparkSpanLabel: (min, max) => `-12h (${min}-${max})`,
  hudSparkNowLabel: "MAINT.",
  hudSparkSyncing: "Courbe 12h en cours...",
  hudAqiTier: {
    GOOD: "BON",
    MODERATE: "MOD",
    USG: "SENS",
    UNHEALTHY: "MAUVAIS",
    VERY_UNHEALTHY: "T.MAUV",
    HAZARDOUS: "DANGER",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "Air pur pour vos pauses dehors",
    MODERATE: "Qualité d'air acceptable",
    USG: "Air chargé · pauses courtes dehors",
    UNHEALTHY: "Air médiocre · pause en intérieur",
    VERY_UNHEALTHY: "Très mauvais air · restez dedans",
    HAZARDOUS: "Air dangereux · restez à l'intérieur",
    UNAVAILABLE: "Qualité d'air en cours",
  },
  hudInfoOnlyShort: "Info seulement - non médical",
  hudWearingOn: "Portées",
  hudWearingOff: "RETIRÉES",
  hudImuActive: "20-20-20 ACTIF",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: () => "FOCUS",
  hudRingBreakLabel: () => "PAUSE",
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Pause auto (${m}m)`,
  hudBreakDoneBanner: () => "Pause finie - Prêt au focus",
  hudBreakCueLine1: "Regardez à 6m pour les yeux",
  hudBreakCueLine2: "Buvez un verre d'eau",
  hudFocusAutoBreakHint: (b) => `Pause auto ${b}m`,
  hudDoneSummary: (b, m) => `Fait: ${b} (${m}m)`,
  hudP2LogLabel: "Bilan",
  hudBreatheInhaleShort: "Insp",
  hudBreatheHoldShort: "Tenir",
  hudBreatheExhaleShort: "Exp",
  hudBreatheCycle: (c, t) => `Cycle ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Reste ${mmss} · Cycle ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "FINI · 60s";
    const w = phase === "inhale" ? "Insp." : phase === "hold" ? "Tenir" : "Exp.";
    return `${icon} ${w} ${secText}`;
  },
  hudBreatheCalmCue: "Prenez une minute pour souffler",
  hudBreatheDone: "60s terminé · Tap relancer",
  hudEyeRestHeadline: "REGARDER À 6M",
  hudEyeRestSub: "Détendez les yeux et la nuque",
  hudEyeRestSec: (s) => `${s}s rest.`,

  hudConstellationLabel: "Fait",
  hudStreakShort: (d) => `Série ${d}j`,
  hudWaterShort: "Eau",
  hudCoffeeShort: "Café",
  hudConstNode1: "Matin",
  hudConstNode2: "Caféine",
  hudConstNode3: "Focus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Lumière matin (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Sans caféine après ${clk}` : "Sans caféine tard"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 session focus`,
  listRowWater: (c, g, dry) => (dry ? `Eau ${c}/${g} [+1·Sec]` : `Eau ${c}/${g} verres [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Café ${c} [+1 · tardif]`
      : isPast
        ? `Café ${c} [+1 · éviter]`
        : `Café ${c} [+1]`,
  listRowBackPage1: "-> Météo (1/4)",

  menuPage1: "1/4 Météo",
  menuPage2: "2/4 Minuteur Focus",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Journal",
  menuSummaryCard: "Vue Résumé",
  menuBackExpanded: "Vue Standard",
  menuBaroDetail: "Prévision 12h",
  menuStartFocus: "Lancer Focus",
  menuPauseFocus: "Mettre en Pause",
  menuCyclePreset: "Durée 25/50/90",
  menuSkipBreak: "Passer Pause",
  menuResetTimer: "Réinit Chrono",
  menuBreathe60: "Resp. 60s",
  menuWaterMinus: "Eau -1",
  menuCoffeeMinus: "Café -1",

  widgetTitle: "MÉTÉO",
  widgetLblCloud: "Nuages",
  widgetLblBaro: "Pression",
  widgetLblRise: "Lever",
  widgetLblSet: "Coucher",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "Clair",
    PARTLY_CLOUDY: "Nuageux",
    CLOUDY: "Couvert",
    FOG: "Brouillard",
    DRIZZLE: "Bruine",
    RAIN: "Pluie",
    SNOW: "Neige",
    STORM: "Orage",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "Sec", COMFORT: "Confort", HUMID: "Humide", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "Propre",
    FAIR: "Correct",
    ELEVATED: "Élevé (Masque)",
    HIGH: "Fort (Masque)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "Air frais dehors",
    FAIR: "Agréable dehors",
    ELEVATED: "Masque conseillé",
    HIGH: "Limiter les sorties",
    UNAVAILABLE: "Synchronisation",
  },
  uvTierLabel: { LOW: "Faible", MODERATE: "Modéré", HIGH: "Élevé", VERY_HIGH: "T.Fort", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "Calme", BREEZY: "Brise", WINDY: "Venté", STRONG: "Fort", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `Ress. ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "Pluie (Parap.)"
        : "Pluie --"
      : umb
        ? `Pluie ${pct}% (Parap.)`
        : `Pluie ${pct}% (Sans par.)`,
  hudHumidityLine: (pct, tier) => `Hum. ${pct}% (${tier === "Confort" ? "Conf." : tier})`,
  hudUvWindShort: (uv, wind) => `UV ${uv} · ${wind}`,
  hudAirLabel: "Air",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "Air Propre · Air frais dehors"
      : v === "FAIR"
        ? "Air Correct · Agréable dehors"
        : v === "ELEVATED"
          ? "Air Élevé · Masque conseillé"
          : v === "HIGH"
            ? "Air Fort · Masque & sorties courtes"
            : "Air -- · Sync",
  hudBaroSummary: (st, hpa, d3) => `Press ${st} ${hpa} (3h ${d3})`,
  hudBaroDeltaLabel: "Press. ±",
  hudHiLoShort: (hi, lo) => `Max ${hi} / Min ${lo}`,
  hudForecastNow: "Maint.",
  hudForecastHourLabel: (hh) => `${hh}h`,
  hudActionUmbrella: (hh) => (hh ? `Pluie vers ${hh}h - prenez un parapluie` : "Pluie prévue - prenez un parapluie"),
  hudActionAirElevated: "Air chargé - masque conseillé dehors",
  hudActionAirHigh: "Air médiocre - limiter les sorties",
  hudActionBaroDrop: "Chute de pression - eau & pauses",
  hudActionDryAir: "Air sec - buvez +1 verre d'eau",
  hudActionHighUv: "UV élevé - lunettes & ombre",
  hudActionComfort: "Air agréable - idéal pour marcher",
  hudActionEvening: "Soirée calme - réduisez les écrans",
  hudFocusEndsAt: (clk) => `Fin ${clk}`,
  hudFocusTodayGoal: (done, target, mins, streak) => `Auj. ${done}/${target} (${mins}m) · Série ${streak}j`,
  hudFocusEnvBaroCue: "Pression en baisse - rythme doux",
  hudFocusEnvDryCue: "Air sec - buvez avant de démarrer",
  hudFocusEnvAirElevated: "Air chargé dehors - calme dedans",
  hudFocusEnvAirHigh: "Air médiocre dehors - restez dedans",
  hudFocusEnvCalmCue: "Détendez les épaules & concentrez-vous",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · Cycle ${cur}/${total}`,
  hudBreatheLeftOnly: (mmss) => `Reste ${mmss}`,
  hudBreatheTipIdle: "Prenez une minute pour vous recentrer",
  hudBreatheTipInhale: "Inspirez lentement par le nez",
  hudBreatheTipHold: "Relâchez les épaules en douceur",
  hudBreatheTipExhale: "Expirez longuement par la bouche",
  hudBreatheTipPaused: "En pause - touchez pour reprendre",
  hudBreatheTipDone: "60s terminées - gardez ce calme",
  hudBreatheTodayCount: (n) => `Respirations du jour : ${n}`,
  hudBreatheShortCount: (n) => `Resp. ${n}`,
  hudDryWaterBonusHint: "Air sec (<40%) - objectif eau +1 verre aujourd'hui.",
  hudDryBadgeShort: "Sec+1",
  companionForecast12hTitle: "Prévision 12h",
  companionHiLoRainLabel: "Max/Min & Pluie",
  companionHumidityLabel: "Humidité & Confort",
  companionUvWindLabel: "UV & Vent",
  hudArcHumidity: (pct, tier) =>
    tier === "HUMID" ? `Humide ${pct}%` : tier === "DRY" ? `Air sec ${pct}%` : `Humidité ${pct}%`,
  hudArcCountdown: (isNight, dur) => (isNight ? `Lever ${dur}` : `Couch. ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) => (hi !== null && lo !== null ? `${cond} · ${hi}° / ${lo}°` : cond),
  hudHeroRainCalm: (pct) => (pct !== null ? `Pluie ${pct}% · Sans parapl.` : "Pluie --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `Pluie ${pct}%` : "Pluie"),
  hudUmbrellaPill: "Parapluie",
  hudAirShortVerdict: {
    CLEAN: "Propre",
    FAIR: "Correct",
    ELEVATED: "Élevé",
    HIGH: "Fort",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "Frais",
    FAIR: "Normal",
    ELEVATED: "Masque",
    HIGH: "Port masque",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `Lever ${riseClock} · Lumière douce`,
  hudSubDayLine: (setClock, dur) => `Coucher ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `Pluie attendue vers ${hh}h` : "Averses attendues"),
  hudActionAirIndoorCue: "Gardez fenêtres fermées au calme",
};

const ES: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Clima, confort, temporizador de foco y registro diario en Even G2",
  bridgeConnecting: "Conectando...",
  bridgeConnected: "G2 Conectado",
  bridgePreview: "Vista previa",
  btnCardView: "Resumen",
  btnExpandedView: "Estándar",
  hudMirrorLabel: "Vista previa G2",
  hudModeExpanded: (p) => `Página ${p}/4`,
  hudModeBaroDetail: "Pronóstico 12h y Presión",
  hudModeCard: "Vista resumen",
  hudModeBreathe60: "Respiración 60s",
  hudModeEyeRest: "Descanso visual (20-20-20)",
  uiThemeAuto: "Tema: Auto",
  uiThemeLight: "Tema: Claro",
  uiThemeDark: "Tema: Oscuro",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "Ciudades rápidas",
  controlsDetailsSummary: "Probar controles",
  controlsLabel: "Prueba:",
  btnPrev: "Ant.",
  btnTap: "Toque",
  btnHoldR: "Mantener",
  btnHoldL: "Resp. 60s",
  btnDoubleExit: "2x: Salir",
  btnDoubleBack: "2x: Volver",
  btnNext: "Sig.",
  labelLocation: "Ubicación",
  labelLanguage: "Idioma",
  btnUseGps: "Usar mi ubicación",
  btnRefresh: "Actualizar",
  sourcePreset: "Preajuste",
  sourceGps: "GPS",
  sourceBridgeGps: "GPS App Even",
  gpsCurrentLabel: "Ubicación actual",
  gpsLocalLabel: "Ubicación actual",
  syncRefreshing: "Actualizando...",
  syncJustNow: "Ahora",
  syncMinsAgo: (m) => `Hace ${m}m`,
  syncOfflineCached: (m) => `Sin conexión · ${m}m`,
  syncOfflineEmpty: "Sin conexión · Sin datos guardados",
  syncWaiting: "Cargando datos...",
  badgeOffline: "Sin red",
  badgeSyncing: "Cargando",
  toastUpdated: "Actualizado",
  toastOfflineCached: "Sin conexión · Datos guardados",
  toastGpsUnavailable: "Ubicación no disponible",
  toastGpsDeclined: "Ubicación rechazada · Usando preajuste",
  bannerExitPreview: "En G2: abre confirmación de salida",
  focusStatusLabel: {
    idle: "En espera",
    running: "En foco",
    paused: "En pausa",
    completed: "Listo",
  },
  breatheStatusLabel: {
    inactive: "Listo",
    running: "Respirando",
    paused: "En pausa",
    completed: "Listo",
  },
  tabCondition: "1. Hoy",
  tabFocusBreak: "2. Foco",
  tabBreathe: "3. Resp.",
  tabActions: "4. Diario",
  cardConditionTitle: "1. Clima y confort de hoy",
  cardBaroDetailTitle: "Pronóstico 12h, presión y aire",
  cardFocusTitle: "2. Temporizador de foco",
  cardBreatheTitle: "3. Respiración 60s (4-4-6)",
  cardActionsTitle: "4. Registro de hoy",
  btnOpenBaroDetail: "Pronóstico 12h y presión",
  btnSkipBreak: "Saltar pausa",
  btnStartBreathe60: "Iniciar 60s",
  metricMorningLight: "Luz matinal (est.)",
  metricDeepWork: "Pico de foco",
  metricCaffeine: "Límite cafeína",
  metricSunset: "Atardecer",
  metricNextSunrise: "Próximo alba",
  companionCafAfter: (clock) => `Tras ${clock}`,
  caffeineAnchorLabel: "Guía de cafeína y sueño",
  caffeineAnchorNote: "Para cuidar tu sueño, evita cafeína después de esta hora.",
  caffeineOptSunset3: "3h antes del ocaso (estándar)",
  caffeineOptSunset2: "2h antes del ocaso",
  caffeineOptSunset4: "4h antes del ocaso",
  caffeineOptBed22: "Dormir 22:00 (evitar tras 13:00)",
  caffeineOptBed23: "Dormir 23:00 (evitar tras 14:00)",
  caffeineOptBed24: "Dormir 00:00 (evitar tras 15:00)",
  labelSurfacePressure: "Presión barométrica",
  labelUsAqi: "Confort del aire",
  companionPressureDeltas: (d3, d6) => `3h ${d3} / 6h ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3h ${d3}`, `6h ${d6} hPa`],
  disclaimerInline: "Solo guía informativa – no es consejo médico ni diagnóstico.",
  btnStartFocus: (m, b) => `Iniciar ${m}/${b}m`,
  btnPauseFocus: "Pausar",
  btnResumeFocus: "Seguir",
  btnReset: "Reiniciar",
  focusModeFocusBadge: "Foco",
  focusModeBreakBadge: (b) => `Pausa auto (${b}m)`,
  focusTodaySummary: (s, m) => `Hoy: ${s} sesiones (${m}m)`,
  hydrationTitle: "Agua (vasos)",
  hydrationGoalLabel: "Meta diaria (vasos)",
  hydrationDropHint: "Bajada de presión detectada · Bebe un vaso de agua.",
  hydrationGoalReachedDropHint: "Meta cumplida (hidrátate durante la bajada).",
  hydrationGoalReachedHint: "Meta diaria de hidratación cumplida.",
  caffeineTitle: "Cafeína (tazas)",
  caffeineOkHint: (clock) => `Para dormir mejor, evita cafeína tras ${clock}.`,
  caffeineWarnHint: (n) => `${n} taza(s) tardía(s) en horario de descanso.`,
  dailyRhythmHeader: "Ritmo de hoy",
  todayCount: (d, full) => `${d}/3 hoy${full ? " · Logrado" : ""}`,
  streakBadge: (d) => `Racha ${d}d`,
  chkDaylightFull: "Luz matinal (10m+)",
  chkCaffeineFull: "Sin cafeína tarde",
  chkCaffeineWithTime: (clock) => `Sin cafeína tras ${clock}`,
  chkFocusFull: "1 sesión de foco completada",
  checkinFocusHint: "Se marca automáticamente al terminar una sesión de foco.",
  hardwareSectionTitle: "Funciones de las gafas",
  toggleAutoPauseLabel: "Pausar al quitar las gafas",
  toggleAutoPauseHint: "Pausa el foco al quitarlas y reanuda al volver a ponerlas.",
  toggleImuLabel: "Recordatorio ocular (20-20-20)",
  toggleImuHint: "Desactivado por defecto. Sugiere 20s de descanso al mirar abajo.",
  btnPreviewEyeRest: "Probar vista",
  attributionHtml:
    '<strong>Atribución (CC BY 4.0):</strong> Clima y presión de <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; calidad del aire de Open-Meteo y <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). <span class="nowrap-phrase">Sin clave API.</span>',
  disclaimerFooterHtml:
    "<strong>Aviso informativo:</strong> Las señales circadianas, de presión, agua/cafeína, aire y descanso visual son solo orientativas y no constituyen consejo médico.",
  logSummary: "Registro de actividad y sync",

  companionPhase: {
    MORNING_LIGHT: "Luz matinal",
    DEEP_WORK_PEAK: "Pico de foco",
    CAFFEINE_CUTOFF: "Última cafeína",
    SUNSET: "Hasta ocaso",
  },
  companionPhasePreDawn: "Antes del alba",
  companionPhasePostSunset: "Calma nocturna",
  companionPressureStatus: {
    DROP_ALERT: "Caída",
    WATCH: "Bajando",
    STABLE: "Estable",
    RISING: "Subiendo",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "Bueno",
    MODERATE: "Moderado",
    USG: "Sensible",
    UNHEALTHY: "Malo",
    VERY_UNHEALTHY: "Muy malo",
    HAZARDOUS: "Peligro",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "Quitadas",
  companionBreakStatus: "Pausa",

  hudHeaderP1: "1/4 HOY",
  hudHeaderBaroDetail: "1/4 PRONÓSTICO 12H",
  hudHeaderP2: (m) => `2/4 FOCO & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DIARIO | ${s}d`,
  hudHeaderCard: "CLIMA Y FOCO",
  hudHeaderEyeRest: "DESCANSO (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sincronizando sol...",
  hudArcCafLabel: (c) => `Hasta ${c}`,
  hudDialDrop: "CAÍDA",
  hudDialRun: "FOCO",
  hudDialCue: "CLIMA",
  hudFooterP1: "[Scroll] P. [Tap] 12h [Hold] Sync [2x] Salir",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Volver a Hoy (1/4)",
  hudFooterP2: "[Tap] Inicio [Hold] Ciclo [Scroll] P. [2x] Salir",
  hudFooterP2Idle: "[Tap] Inicio [Hold] Ciclo [Scroll] P. [2x] Salir",
  hudFooterP2Running: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterP2Paused: "[Tap] Seguir [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreathe60: "[Tap] Inicio [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreatheIdle: "[Tap] Inicio [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreatheRunning: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterBreathePaused: "[Tap] Seguir [Hold] Reset [Scroll] P. [2x] Salir",
  hudFooterP3: "[Scroll] Mover [Tap] Log [Hold] Desh [2x] Salir",
  hudFooterCard: "[Tap/2x] Volver [Hold] Foco [Scroll] P.",
  hudFooterEyeRest: "[Tap/2x] Cerrar · Mira a 6m",
  hudPhase: {
    MORNING_LIGHT: "LUZ MAÑANA",
    DEEP_WORK_PEAK: "PICO DE FOCO",
    CAFFEINE_CUTOFF: "ÚLTIMA CAFEÍNA",
    SUNSET: "HASTA OCASO",
  },
  hudPhasePreDawn: "ANTES ALBA",
  hudPhasePostSunset: "CALMA NOCTURNA",
  hudCloudLabel: "Nubes",
  hudOutLight: (m) => `Luz ~${m}m`,
  hudPeakShort: "Pico foco",
  hudEveningCueLine1: "Baja luces y prepara sueño",
  hudEveningCueLine2: (riseClock) => `Próximo alba ${riseClock}`,
  hudPreDawnCueLine1: "Luz exterior tras el alba",
  hudPreDawnCueLine2: (riseClock, min) => `Alba ${riseClock} | ~${min}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Ocaso",
  hudCafShort: "Cafeína",
  hudCafPast: "Evitar ahora",
  hudCafIn: (d) => `en ${d}`,
  hudHeroCafBefore: (clock, dur) => `Cafeína hasta ${clock} (${dur})`,
  hudHeroCafAfter: "Sin cafeína ahora",
  hudPressureStatus: {
    DROP_ALERT: "Caída",
    WATCH: "Bajando",
    STABLE: "Estable",
    RISING: "Subiendo",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Caída fuerte · agua y pausas",
    WATCH: "Baja moderada · regula ritmo",
    STABLE: "Presión estable · ritmo normal",
    RISING: "Presión en alza · tiempo estable",
    UNAVAILABLE: "Sin datos de presión",
  },
  hudSparkSpanLabel: (min, max) => `-12h (${min}-${max})`,
  hudSparkNowLabel: "AHORA",
  hudSparkSyncing: "Curva 12h cargando...",
  hudAqiTier: {
    GOOD: "BUENO",
    MODERATE: "MOD",
    USG: "SENS",
    UNHEALTHY: "MALO",
    VERY_UNHEALTHY: "M.MALO",
    HAZARDOUS: "PELIGRO",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "Aire limpio para pausas fuera",
    MODERATE: "Aire exterior aceptable",
    USG: "Bruma leve · pausas breves fuera",
    UNHEALTHY: "Aire pobre · descansa en interior",
    VERY_UNHEALTHY: "Aire muy malo · quédate dentro",
    HAZARDOUS: "Aire peligroso · evita salir",
    UNAVAILABLE: "Sincronizando aire",
  },
  hudInfoOnlyShort: "Solo guía - no es consejo médico",
  hudWearingOn: "Puestas",
  hudWearingOff: "QUITADAS",
  hudImuActive: "20-20-20 ACTIVO",
  hudFocusModeShort: "FOCO",
  hudBreakModeShort: "PAUSA",
  hudRingFocusLabel: () => "FOCO",
  hudRingBreakLabel: () => "PAUSA",
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: () => "Pausa lista - Listo foco",
  hudBreakCueLine1: "Mira a 6m para descansar ojos",
  hudBreakCueLine2: "Toma un vaso de agua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m`,
  hudDoneSummary: (b, m) => `Hoy: ${b} (${m}m)`,
  hudP2LogLabel: "Reg.",
  hudBreatheInhaleShort: "Inh",
  hudBreatheHoldShort: "Pausa",
  hudBreatheExhaleShort: "Exh",
  hudBreatheCycle: (c, t) => `Ciclo ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Resta ${mmss} · Ciclo ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "LISTO · 60s";
    const w = phase === "inhale" ? "Inhala" : phase === "hold" ? "Pausa" : "Exhala";
    return `${icon} ${w} ${secText}`;
  },
  hudBreatheCalmCue: "Un minuto tranquilo para respirar",
  hudBreatheDone: "60s listo · Toque repetir",
  hudEyeRestHeadline: "MIRA A 6M LEJOS",
  hudEyeRestSub: "Relaja ojos y postura",
  hudEyeRestSec: (s) => `${s}s rest.`,

  hudConstellationLabel: "Hecho",
  hudStreakShort: (d) => `Racha ${d}d`,
  hudWaterShort: "Agua",
  hudCoffeeShort: "Café",
  hudConstNode1: "Luz",
  hudConstNode2: "Cafeína",
  hudConstNode3: "Foco",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Luz mañana (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `Sin cafeína tras ${clk}` : "Sin cafeína tarde"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 sesión de foco`,
  listRowWater: (c, g, dry) => (dry ? `Agua ${c}/${g} [+1·Seco]` : `Agua ${c}/${g} vasos [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Café ${c} [+1 · tarde]`
      : isPast
        ? `Café ${c} [+1 · evitar]`
        : `Café ${c} [+1]`,
  listRowBackPage1: "-> Hoy (1/4)",

  menuPage1: "1/4 Hoy",
  menuPage2: "2/4 Foco",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Diario",
  menuSummaryCard: "Vista Resumen",
  menuBackExpanded: "Vista Normal",
  menuBaroDetail: "Pronóstico 12h",
  menuStartFocus: "Iniciar Foco",
  menuPauseFocus: "Pausar Foco",
  menuCyclePreset: "Ciclo 25/50/90",
  menuSkipBreak: "Saltar Pausa",
  menuResetTimer: "Reiniciar",
  menuBreathe60: "Respirar 60s",
  menuWaterMinus: "Agua -1",
  menuCoffeeMinus: "Café -1",

  widgetTitle: "HOY",
  widgetLblCloud: "Nubes",
  widgetLblBaro: "Presión",
  widgetLblRise: "Alba",
  widgetLblSet: "Ocaso",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "Despejado",
    PARTLY_CLOUDY: "Nuboso",
    CLOUDY: "Nublado",
    FOG: "Niebla",
    DRIZZLE: "Llovizna",
    RAIN: "Lluvia",
    SNOW: "Nieve",
    STORM: "Tormenta",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "Seco", COMFORT: "Cómodo", HUMID: "Húmedo", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "Limpio",
    FAIR: "Aceptable",
    ELEVATED: "Alto (Mascar.)",
    HIGH: "Malo (Mascar.)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "Aire fresco afuera",
    FAIR: "Cómodo al aire libre",
    ELEVATED: "Mascarilla afuera",
    HIGH: "Reducir salidas",
    UNAVAILABLE: "Sincronizando",
  },
  uvTierLabel: { LOW: "Bajo", MODERATE: "Mod.", HIGH: "Alto", VERY_HIGH: "M.Alto", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "Calma", BREEZY: "Brisa", WINDY: "Viento", STRONG: "Fuerte", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `Sens. ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "Lluvia (Par.)"
        : "Lluvia --"
      : umb
        ? `Lluvia ${pct}% (Par.)`
        : `Lluvia ${pct}% (Sin par.)`,
  hudHumidityLine: (pct, tier) => `Hum. ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `UV ${uv} · ${wind}`,
  hudAirLabel: "Aire",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "Aire Limpio · Fresco afuera"
      : v === "FAIR"
        ? "Aire Acept. · Cómodo afuera"
        : v === "ELEVATED"
          ? "Aire Alto · Mascarilla afuera"
          : v === "HIGH"
            ? "Aire Malo · Mascarilla y menos calle"
            : "Aire -- · Sync",
  hudBaroSummary: (st, hpa, d3) => `Pres ${st} ${hpa} (3h ${d3})`,
  hudBaroDeltaLabel: "Pres. ±",
  hudHiLoShort: (hi, lo) => `Máx ${hi} / Mín ${lo}`,
  hudForecastNow: "Ahora",
  hudForecastHourLabel: (hh) => `${hh}:00`,
  hudActionUmbrella: (hh) => (hh ? `Lluvia sobre ${hh}:00 - lleva paraguas` : "Lluvia prevista - lleva paraguas"),
  hudActionAirElevated: "Aire cargado - usar mascarilla afuera",
  hudActionAirHigh: "Aire malo - limitar salidas largas",
  hudActionBaroDrop: "Baja de presión - agua y pausas",
  hudActionDryAir: "Aire seco - bebe +1 vaso de agua",
  hudActionHighUv: "UV alto - gafas y sombra",
  hudActionComfort: "Clima cómodo - ideal para caminar",
  hudActionEvening: "Noche tranquila - baja el brillo",
  hudFocusEndsAt: (clk) => `Fin ${clk}`,
  hudFocusTodayGoal: (done, target, mins, streak) => `Hoy ${done}/${target} (${mins}m) · Racha ${streak}d`,
  hudFocusEnvBaroCue: "Presión bajando - ritmo pausado",
  hudFocusEnvDryCue: "Aire seco - bebe agua al iniciar",
  hudFocusEnvAirElevated: "Aire cargado afuera - calma adentro",
  hudFocusEnvAirHigh: "Aire malo afuera - enfócate adentro",
  hudFocusEnvCalmCue: "Relaja hombros y enfócate con calma",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · Ciclo ${cur}/${total}`,
  hudBreatheLeftOnly: (mmss) => `Quedan ${mmss}`,
  hudBreatheTipIdle: "Toma un minuto para equilibrarte",
  hudBreatheTipInhale: "Inhala despacio por la nariz",
  hudBreatheTipHold: "Relaja los hombros y sostén suave",
  hudBreatheTipExhale: "Exhala largo y suave por la boca",
  hudBreatheTipPaused: "En pausa - toca para continuar",
  hudBreatheTipDone: "60s completos - mantén esta calma",
  hudBreatheTodayCount: (n) => `Respiraciones hoy: ${n}`,
  hudBreatheShortCount: (n) => `Resp. ${n}`,
  hudDryWaterBonusHint: "Aire seco (<40%) - meta de agua +1 vaso hoy.",
  hudDryBadgeShort: "Seco+1",
  companionForecast12hTitle: "Pronóstico 12h",
  companionHiLoRainLabel: "Máx/Mín y Lluvia",
  companionHumidityLabel: "Humedad y Confort",
  companionUvWindLabel: "UV y Viento",
  hudArcHumidity: (pct, tier) =>
    tier === "HUMID" ? `Húmedo ${pct}%` : tier === "DRY" ? `Seco ${pct}%` : `Humedad ${pct}%`,
  hudArcCountdown: (isNight, dur) => (isNight ? `Alba ${dur}` : `Ocaso ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) => (hi !== null && lo !== null ? `${cond} · ${hi}° / ${lo}°` : cond),
  hudHeroRainCalm: (pct) => (pct !== null ? `Lluvia ${pct}% · Sin paraguas` : "Lluvia --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `Lluvia ${pct}%` : "Lluvia"),
  hudUmbrellaPill: "Paraguas",
  hudAirShortVerdict: {
    CLEAN: "Limpio",
    FAIR: "Aceptable",
    ELEVATED: "Alto",
    HIGH: "Malo",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "Fresco",
    FAIR: "Normal",
    ELEVATED: "Mascarilla",
    HIGH: "Usar masc.",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `Alba ${riseClock} · Baja las luces`,
  hudSubDayLine: (setClock, dur) => `Ocaso ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `Lluvia prevista sobre ${hh}:00` : "Lluvia en las próximas horas"),
  hudActionAirIndoorCue: "Cierra ventanas y quédate en calma",
};

const IT: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Meteo, comfort, timer focus e diario sincronizzati con Even G2",
  bridgeConnecting: "Connessione...",
  bridgeConnected: "G2 Connesso",
  bridgePreview: "Anteprima browser",
  btnCardView: "Sintesi",
  btnExpandedView: "Standard",
  hudMirrorLabel: "Anteprima schermo G2",
  hudModeExpanded: (p) => `Pagina ${p}/4`,
  hudModeBaroDetail: "Previsioni 12h e Pressione",
  hudModeCard: "Vista sintesi",
  hudModeBreathe60: "Respiro 60s",
  hudModeEyeRest: "Pausa occhi (20-20-20)",
  uiThemeAuto: "Tema: Auto",
  uiThemeLight: "Tema: Chiaro",
  uiThemeDark: "Tema: Scuro",
  uiBreatheRhythmTag: "4-4-6",
  uiQuickCitiesAria: "Città rapide",
  controlsDetailsSummary: "Test comandi",
  controlsLabel: "Test:",
  btnPrev: "Prec.",
  btnTap: "Tap",
  btnHoldR: "Tieni",
  btnHoldL: "Respiro 60s",
  btnDoubleExit: "2x: Esci",
  btnDoubleBack: "2x: Indietro",
  btnNext: "Succ.",
  labelLocation: "Luogo",
  labelLanguage: "Lingua",
  btnUseGps: "Usa posizione",
  btnRefresh: "Aggiorna",
  sourcePreset: "Predefinito",
  sourceGps: "GPS",
  sourceBridgeGps: "GPS App Even",
  gpsCurrentLabel: "Posizione attuale",
  gpsLocalLabel: "Posizione attuale",
  syncRefreshing: "Aggiornamento...",
  syncJustNow: "Ora",
  syncMinsAgo: (m) => `${m}m fa`,
  syncOfflineCached: (m) => `Offline · ${m}m fa`,
  syncOfflineEmpty: "Offline · Nessun dato salvato",
  syncWaiting: "Caricamento dati...",
  badgeOffline: "Offline",
  badgeSyncing: "Caricamento",
  toastUpdated: "Aggiornato",
  toastOfflineCached: "Offline · Dati salvati",
  toastGpsUnavailable: "Posizione non disponibile",
  toastGpsDeclined: "Posizione negata · Uso predefinito",
  bannerExitPreview: "Su G2: apre conferma di uscita",
  focusStatusLabel: {
    idle: "In attesa",
    running: "Attivo",
    paused: "In pausa",
    completed: "Fatto",
  },
  breatheStatusLabel: {
    inactive: "Pronto",
    running: "In corso",
    paused: "In pausa",
    completed: "Fatto",
  },
  tabCondition: "1. Oggi",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Diario",
  cardConditionTitle: "1. Meteo e comfort di oggi",
  cardBaroDetailTitle: "Previsioni 12h, pressione e aria",
  cardFocusTitle: "2. Timer Focus",
  cardBreatheTitle: "3. Respiro 60s (4-4-6)",
  cardActionsTitle: "4. Diario di oggi",
  btnOpenBaroDetail: "Previsioni 12h e pressione",
  btnSkipBreak: "Salta pausa",
  btnStartBreathe60: "Avvia 60s",
  metricMorningLight: "Luce mattutina",
  metricDeepWork: "Picco focus",
  metricCaffeine: "Limite caffeina",
  metricSunset: "Tramonto",
  metricNextSunrise: "Prossima alba",
  companionCafAfter: (clock) => `Dopo ${clock}`,
  caffeineAnchorLabel: "Guida caffeina e sonno",
  caffeineAnchorNote: "Per dormire bene, evita la caffeina dopo questo orario.",
  caffeineOptSunset3: "3h prima del tramonto (predef.)",
  caffeineOptSunset2: "2h prima del tramonto",
  caffeineOptSunset4: "4h prima del tramonto",
  caffeineOptBed22: "Sonno 22:00 (evita dopo 13:00)",
  caffeineOptBed23: "Sonno 23:00 (evita dopo 14:00)",
  caffeineOptBed24: "Sonno 00:00 (evita dopo 15:00)",
  labelSurfacePressure: "Pressione barometrica",
  labelUsAqi: "Comfort aria",
  companionPressureDeltas: (d3, d6) => `3h ${d3} / 6h ${d6} hPa`,
  companionPressureDeltaParts: (d3, d6) => [`3h ${d3}`, `6h ${d6} hPa`],
  disclaimerInline: "Solo guida informativa – non è parere medico o diagnosi.",
  btnStartFocus: (m, b) => `Avvia ${m}/${b}m`,
  btnPauseFocus: "Pausa",
  btnResumeFocus: "Riprendi",
  btnReset: "Azzera",
  focusModeFocusBadge: "Focus",
  focusModeBreakBadge: (b) => `Pausa auto (${b}m)`,
  focusTodaySummary: (s, m) => `Oggi: ${s} sessioni (${m}m)`,
  hydrationTitle: "Acqua (bicchieri)",
  hydrationGoalLabel: "Obiettivo (bicchieri)",
  hydrationDropHint: "Calo di pressione rilevato · Bevi un bicchiere d'acqua.",
  hydrationGoalReachedDropHint: "Obiettivo raggiunto (idratati durante il calo).",
  hydrationGoalReachedHint: "Obiettivo giornaliero di acqua raggiunto.",
  caffeineTitle: "Caffeina (tazze)",
  caffeineOkHint: (clock) => `Per dormire meglio, evita caffeina dopo le ${clock}.`,
  caffeineWarnHint: (n) => `${n} tazza/e tardiva/e registrata/e.`,
  dailyRhythmHeader: "Ritmo di oggi",
  todayCount: (d, full) => `${d}/3 oggi${full ? " · Completo" : ""}`,
  streakBadge: (d) => `Serie ${d}g`,
  chkDaylightFull: "Luce del mattino (10m+)",
  chkCaffeineFull: "Niente caffeina tardi",
  chkCaffeineWithTime: (clock) => `No caffeina dopo le ${clock}`,
  chkFocusFull: "1 sessione focus completata",
  checkinFocusHint: "Si seleziona automaticamente al termine di una sessione focus.",
  hardwareSectionTitle: "Funzioni occhiali",
  toggleAutoPauseLabel: "Pausa automatica se rimossi",
  toggleAutoPauseHint: "Mette in pausa quando togli gli occhiali e riprende indossandoli.",
  toggleImuLabel: "Promemoria occhi (20-20-20)",
  toggleImuHint: "Spento di default. Suggerisce 20s di pausa guardando in basso.",
  btnPreviewEyeRest: "Prova avviso",
  attributionHtml:
    '<strong>Attribuzione (CC BY 4.0):</strong> Meteo e pressione da <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>; qualità aria da Open-Meteo &amp; <a href="https://atmosphere.copernicus.eu/" target="_blank" rel="noreferrer">CAMS</a> (CC BY 4.0). <span class="nowrap-phrase">Nessuna API key.</span>',
  disclaimerFooterHtml:
    "<strong>Nota informativa:</strong> I segnali circadiani, di pressione, acqua/caffeina, aria e pausa visiva sono puramente informativi e non costituiscono consulenza medica.",
  logSummary: "Registro attività e sync",

  companionPhase: {
    MORNING_LIGHT: "Luce mattina",
    DEEP_WORK_PEAK: "Picco focus",
    CAFFEINE_CUTOFF: "Ultima caffeina",
    SUNSET: "Al tramonto",
  },
  companionPhasePreDawn: "Prima dell'alba",
  companionPhasePostSunset: "Relax serale",
  companionPressureStatus: {
    DROP_ALERT: "Calo",
    WATCH: "In calo",
    STABLE: "Stabile",
    RISING: "In salita",
    UNAVAILABLE: "--",
  },
  companionAqiTier: {
    GOOD: "Buona",
    MODERATE: "Moderata",
    USG: "Sensibile",
    UNHEALTHY: "Scarsa",
    VERY_UNHEALTHY: "Pessima",
    HAZARDOUS: "Pericolo",
    UNAVAILABLE: "--",
  },
  companionWearingOff: "Rimossi",
  companionBreakStatus: "Pausa",

  hudHeaderP1: "1/4 OGGI",
  hudHeaderBaroDetail: "1/4 PREVISIONI 12H",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESPIRO 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DIARIO | ${s}g`,
  hudHeaderCard: "METEO & FOCUS",
  hudHeaderEyeRest: "PAUSA OCCHI (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sync solare...",
  hudArcCafLabel: (c) => `Fino ${c}`,
  hudDialDrop: "CALO",
  hudDialRun: "FOCUS",
  hudDialCue: "STATO",
  hudFooterP1: "[Scroll] P. [Tap] 12h [Hold] Sync [2x] Esci",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Torna a Oggi (1/4)",
  hudFooterP2: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Idle: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Running: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP2Paused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathe60: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheIdle: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheRunning: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathePaused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP3: "[Scroll] Muovi [Tap] Log [Hold] Annulla [2x] Esci",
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
  hudOutLight: (m) => `Luce ~${m}m`,
  hudPeakShort: "Picco focus",
  hudEveningCueLine1: "Abbassa luci, riposa",
  hudEveningCueLine2: (riseClock) => `Prossima alba ${riseClock}`,
  hudPreDawnCueLine1: "Luce esterna dopo l'alba",
  hudPreDawnCueLine2: (riseClock, min) => `Alba ${riseClock} | ~${min}m`,
  hudRiseShort: "Alba",
  hudSetShort: "Tram",
  hudCafShort: "Caffeina",
  hudCafPast: "Evita ora",
  hudCafIn: (d) => `tra ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caffeina fino ${clock} (${dur})`,
  hudHeroCafAfter: "Senza caffeina ora",
  hudPressureStatus: {
    DROP_ALERT: "Calo",
    WATCH: "In calo",
    STABLE: "Stabile",
    RISING: "In salita",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Calo netto · acqua e pause",
    WATCH: "Calo lieve · ritmo costante",
    STABLE: "Pressione stabile · ritmo normale",
    RISING: "Pressione in rialzo · stabile",
    UNAVAILABLE: "Pressione non disp.",
  },
  hudSparkSpanLabel: (min, max) => `-12h (${min}-${max})`,
  hudSparkNowLabel: "ORA",
  hudSparkSyncing: "Curva 12h in corso...",
  hudAqiTier: {
    GOOD: "BUONA",
    MODERATE: "MOD",
    USG: "SENS",
    UNHEALTHY: "SCARSA",
    VERY_UNHEALTHY: "PESS.",
    HAZARDOUS: "PERIC.",
    UNAVAILABLE: "--",
  },
  hudAqiCue: {
    GOOD: "Aria pulita per pause fuori",
    MODERATE: "Aria esterna accettabile",
    USG: "Foschia lieve · pause brevi",
    UNHEALTHY: "Aria scarsa · pausa al chiuso",
    VERY_UNHEALTHY: "Aria pessima · resta al chiuso",
    HAZARDOUS: "Aria pericolosa · evita uscite",
    UNAVAILABLE: "Sincronizzazione aria",
  },
  hudInfoOnlyShort: "Solo info - non parere medico",
  hudWearingOn: "Indossati",
  hudWearingOff: "RIMOSSI",
  hudImuActive: "20-20-20 ATTIVO",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "PAUSA",
  hudRingFocusLabel: () => "FOCUS",
  hudRingBreakLabel: () => "PAUSA",
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: () => "Pausa finita - Focus pronto",
  hudBreakCueLine1: "Guarda a 6m per gli occhi",
  hudBreakCueLine2: "Bevi un bicchiere d'acqua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m`,
  hudDoneSummary: (b, m) => `Oggi: ${b} (${m}m)`,
  hudP2LogLabel: "Reg.",
  hudBreatheInhaleShort: "Insp",
  hudBreatheHoldShort: "Tieni",
  hudBreatheExhaleShort: "Esp",
  hudBreatheCycle: (c, t) => `Ciclo ${c}/${t}`,
  hudBreatheOverall: (mmss, c, t) => `Resta ${mmss} · Ciclo ${c}/${t}`,
  hudBreathePhaseSub: (icon, phase, secText, status) => {
    if (status === "completed") return "FATTO · 60s";
    const w = phase === "inhale" ? "Insp." : phase === "hold" ? "Tieni" : "Esp.";
    return `${icon} ${w} ${secText}`;
  },
  hudBreatheCalmCue: "Un minuto calmo per respirare",
  hudBreatheDone: "60s completato · Tap ripeti",
  hudEyeRestHeadline: "GUARDA A 6M",
  hudEyeRestSub: "Rilassa gli occhi e il collo",
  hudEyeRestSec: (s) => `${s}s rest.`,

  hudConstellationLabel: "Fatto",
  hudStreakShort: (d) => `Serie ${d}g`,
  hudWaterShort: "Acqua",
  hudCoffeeShort: "Caffè",
  hudConstNode1: "Luce",
  hudConstNode2: "Caffeina",
  hudConstNode3: "Focus",
  listRowDaylight: (d) => `${d ? "[x]" : "[ ]"} Luce mattino (10m+)`,
  listRowCaffeine: (d, clk) =>
    `${d ? "[x]" : "[ ]"} ${clk ? `No caffeina dopo ${clk}` : "Stop caffeina sera"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 sessione focus`,
  listRowWater: (c, g, dry) => (dry ? `Acqua ${c}/${g} [+1·Secco]` : `Acqua ${c}/${g} bicch. [+1]`),
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Caffè ${c} [+1 · tardi]`
      : isPast
        ? `Caffè ${c} [+1 · evita]`
        : `Caffè ${c} [+1]`,
  listRowBackPage1: "-> Oggi (1/4)",

  menuPage1: "1/4 Oggi",
  menuPage2: "2/4 Timer Focus",
  menuPage3: "3/4 Respiro 60s",
  menuPage4: "4/4 Diario",
  menuSummaryCard: "Vista Sintesi",
  menuBackExpanded: "Vista Standard",
  menuBaroDetail: "Previsioni 12h",
  menuStartFocus: "Avvia Focus",
  menuPauseFocus: "Pausa Focus",
  menuCyclePreset: "Ciclo 25/50/90",
  menuSkipBreak: "Salta Pausa",
  menuResetTimer: "Azzera Timer",
  menuBreathe60: "Respiro 60s",
  menuWaterMinus: "Acqua -1",
  menuCoffeeMinus: "Caffè -1",

  widgetTitle: "OGGI",
  widgetLblCloud: "Nuvole",
  widgetLblBaro: "Press.",
  widgetLblRise: "Alba",
  widgetLblSet: "Tram.",
  widgetFoot: "Open-Meteo",
  weatherCondition: {
    CLEAR: "Sereno",
    PARTLY_CLOUDY: "Nuvoloso",
    CLOUDY: "Coperto",
    FOG: "Nebbia",
    DRIZZLE: "Pioggerella",
    RAIN: "Pioggia",
    SNOW: "Neve",
    STORM: "Temporale",
    UNKNOWN: "--",
  },
  humidityComfort: { DRY: "Secco", COMFORT: "Comodo", HUMID: "Umido", UNAVAILABLE: "--" },
  airVerdict: {
    CLEAN: "Pulita",
    FAIR: "Discreta",
    ELEVATED: "Alta (Masch.)",
    HIGH: "Allerta (Masch.)",
    UNAVAILABLE: "--",
  },
  airVerdictCue: {
    CLEAN: "Aria fresca fuori",
    FAIR: "Comodo all'aperto",
    ELEVATED: "Mascherina fuori",
    HIGH: "Riduci uscite",
    UNAVAILABLE: "Sincronizzazione",
  },
  uvTierLabel: { LOW: "Basso", MODERATE: "Mod.", HIGH: "Alto", VERY_HIGH: "M.Alto", UNAVAILABLE: "--" },
  windTierLabel: { CALM: "Calmo", BREEZY: "Brezza", WINDY: "Vent.", STRONG: "Forte", UNAVAILABLE: "--" },
  hudFeelsShort: (t) => `Perc. ${t}`,
  hudRainShort: (pct, umb) =>
    pct === null
      ? umb
        ? "Pioggia (Omb.)"
        : "Pioggia --"
      : umb
        ? `Pioggia ${pct}% (Omb.)`
        : `Pioggia ${pct}% (No omb.)`,
  hudHumidityLine: (pct, tier) => `Umid. ${pct}% (${tier})`,
  hudUvWindShort: (uv, wind) => `UV ${uv} · ${wind}`,
  hudAirLabel: "Aria",
  hudAirLine: (v) =>
    v === "CLEAN"
      ? "Aria Pulita · Fresca fuori"
      : v === "FAIR"
        ? "Aria Discreta · Comodo fuori"
        : v === "ELEVATED"
          ? "Aria Alta · Mascherina fuori"
          : v === "HIGH"
            ? "Aria Scarsa · Mascherina, esci poco"
            : "Aria -- · Sync",
  hudBaroSummary: (st, hpa, d3) => `Press ${st} ${hpa} (3h ${d3})`,
  hudBaroDeltaLabel: "Press. ±",
  hudHiLoShort: (hi, lo) => `Max ${hi} / Min ${lo}`,
  hudForecastNow: "Ora",
  hudForecastHourLabel: (hh) => `${hh}:00`,
  hudActionUmbrella: (hh) => (hh ? `Pioggia alle ${hh}:00 - porta ombrello` : "Pioggia prevista - porta ombrello"),
  hudActionAirElevated: "Aria densa - mascherina consigliata",
  hudActionAirHigh: "Aria scarsa - limita uscite lunghe",
  hudActionBaroDrop: "Calo pressione - acqua e pause",
  hudActionDryAir: "Aria secca - bevi +1 bicchiere",
  hudActionHighUv: "UV alto - occhiali e ombra",
  hudActionComfort: "Clima comodo - ideale per uscire",
  hudActionEvening: "Sera calma - abbassa gli schermi",
  hudFocusEndsAt: (clk) => `Fine ${clk}`,
  hudFocusTodayGoal: (done, target, mins, streak) => `Oggi ${done}/${target} (${mins}m) · Serie ${streak}g`,
  hudFocusEnvBaroCue: "Pressione in calo - ritmo graduale",
  hudFocusEnvDryCue: "Aria secca - bevi prima di iniziare",
  hudFocusEnvAirElevated: "Aria densa fuori - focus al chiuso",
  hudFocusEnvAirHigh: "Aria scarsa fuori - resta al chiuso",
  hudFocusEnvCalmCue: "Rilassa le spalle e resta concentrato",
  hudBreathePhaseLine: (name, sec, cur, total) => `${name} (${sec}) · Ciclo ${cur}/${total}`,
  hudBreatheLeftOnly: (mmss) => `Resta ${mmss}`,
  hudBreatheTipIdle: "Prenditi un minuto per calmarti",
  hudBreatheTipInhale: "Inspira lentamente dal naso",
  hudBreatheTipHold: "Rilassa le spalle e trattieni piano",
  hudBreatheTipExhale: "Espira a lungo dalla bocca",
  hudBreatheTipPaused: "In pausa - tocca per riprendere",
  hudBreatheTipDone: "60s finiti - mantieni questa calma",
  hudBreatheTodayCount: (n) => `Respiri di oggi: ${n}`,
  hudBreatheShortCount: (n) => `Resp. ${n}`,
  hudDryWaterBonusHint: "Aria secca (<40%) - obiettivo acqua +1 oggi.",
  hudDryBadgeShort: "Sec.+1",
  companionForecast12hTitle: "Previsioni 12h",
  companionHiLoRainLabel: "Max/Min e Pioggia",
  companionHumidityLabel: "Umidità e Comfort",
  companionUvWindLabel: "UV e Vento",
  hudArcHumidity: (pct, tier) =>
    tier === "HUMID" ? `Umido ${pct}%` : tier === "DRY" ? `Secco ${pct}%` : `Umidità ${pct}%`,
  hudArcCountdown: (isNight, dur) => (isNight ? `Alba ${dur}` : `Tram. ${dur}`),
  hudHeroEyebrow: (cond, hi, lo) => (hi !== null && lo !== null ? `${cond} · ${hi}° / ${lo}°` : cond),
  hudHeroRainCalm: (pct) => (pct !== null ? `Pioggia ${pct}% · No ombrello` : "Pioggia --"),
  hudHeroRainPctOnly: (pct) => (pct !== null ? `Pioggia ${pct}%` : "Pioggia"),
  hudUmbrellaPill: "Ombrello",
  hudAirShortVerdict: {
    CLEAN: "Pulita",
    FAIR: "Discreta",
    ELEVATED: "Alta",
    HIGH: "Allerta",
    UNAVAILABLE: "--",
  },
  hudAirBadge: {
    CLEAN: "Fresca",
    FAIR: "Normale",
    ELEVATED: "Mascherina",
    HIGH: "Usa masch.",
    UNAVAILABLE: "--",
  },
  hudSubNightLine: (riseClock) => `Alba ${riseClock} · Abbassa luci`,
  hudSubDayLine: (setClock, dur) => `Tram. ${setClock} · ${dur}`,
  hudActionRainContext: (hh) => (hh ? `Pioggia attesa alle ${hh}:00` : "Pioggia nelle prossime ore"),
  hudActionAirIndoorCue: "Tieni chiuse le finestre al riparo",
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

function matchSupportedLocaleTag(raw: string | null | undefined): LanguageCode | null {
  if (!raw || typeof raw !== "string") return null;
  const prefix = raw.trim().toLowerCase().split(/[-_]/)[0];
  return isSupportedLanguage(prefix) ? prefix : null;
}

/**
 * Detect initial companion UI language from ordered locale hints:
 * 1) `navigator.languages` (ordered preferred locales)
 * 2) `navigator.language`
 * 3) `Intl.DateTimeFormat().resolvedOptions().locale`
 * 4) Fallback `"en"`
 *
 * Also accepts a single locale string as the first argument for backwards compatibility.
 */
export function detectInitialLanguage(
  navLanguages?: readonly string[] | string,
  navLanguage?: string,
  intlLocale?: string
): LanguageCode {
  if (typeof navLanguages === "string") {
    return matchSupportedLocaleTag(navLanguages) ?? "en";
  }

  const useAmbient =
    navLanguages === undefined && navLanguage === undefined && intlLocale === undefined;

  const list: readonly string[] =
    navLanguages ??
    (useAmbient && typeof navigator !== "undefined" && Array.isArray(navigator.languages)
      ? navigator.languages
      : []);
  for (const tag of list) {
    const matched = matchSupportedLocaleTag(tag);
    if (matched) return matched;
  }

  const single =
    navLanguage ??
    (useAmbient && typeof navigator !== "undefined" ? navigator.language : undefined);
  const matchedSingle = matchSupportedLocaleTag(single);
  if (matchedSingle) return matchedSingle;

  const resolvedIntl =
    intlLocale ??
    (useAmbient && typeof Intl !== "undefined"
      ? (() => {
          try {
            return Intl.DateTimeFormat().resolvedOptions().locale;
          } catch {
            return undefined;
          }
        })()
      : undefined);
  const matchedIntl = matchSupportedLocaleTag(resolvedIntl);
  if (matchedIntl) return matchedIntl;

  return "en";
}

export function getStrings(lang: LanguageCode): I18nStrings {
  return DICTIONARY[lang] ?? EN;
}
