import type {
  AqiTier,
  Breathe60Phase,
  Breathe60Status,
  CircadianPhaseId,
  FocusTimerStatus,
  LanguageCode,
  PressureStatus,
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
  appSubtitle: "Daylight, pressure, focus timer & daily log synced to Even G2",
  bridgeConnecting: "Connecting...",
  bridgeConnected: "G2 Connected",
  bridgePreview: "Browser Preview",
  btnCardView: "Summary",
  btnExpandedView: "Standard",
  hudMirrorLabel: "G2 Screen Preview",
  hudModeExpanded: (p) => `Page ${p}/4`,
  hudModeBaroDetail: "12h Pressure & Air",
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
  tabCondition: "1. Light",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Breathe",
  tabActions: "4. Log",
  cardConditionTitle: "1. Daylight, Pressure & Air",
  cardBaroDetailTitle: "12h Pressure Trend & Air Quality",
  cardFocusTitle: "2. Focus Timer",
  cardBreatheTitle: "3. 60s Breathing (4-4-6)",
  cardActionsTitle: "4. Daily Log",
  btnOpenBaroDetail: "12h Pressure & Air",
  btnSkipBreak: "Skip Break",
  btnStartBreathe60: "Start 60s Breathing",
  metricMorningLight: "Morning Light (est.)",
  metricDeepWork: "Focus Peak",
  metricCaffeine: "Limit Caffeine",
  metricSunset: "Sunset",
  metricNextSunrise: "Next Sunrise",
  companionCafAfter: (clock) => `After ${clock} (avoid)`,
  caffeineAnchorLabel: "Caffeine Cutoff Rule",
  caffeineAnchorNote: "For better sleep, avoid caffeine after this time.",
  caffeineOptSunset3: "3h before sunset (default)",
  caffeineOptSunset2: "2h before sunset",
  caffeineOptSunset4: "4h before sunset",
  caffeineOptBed22: "Bedtime 22:00 (after 13:00)",
  caffeineOptBed23: "Bedtime 23:00 (after 14:00)",
  caffeineOptBed24: "Bedtime 00:00 (after 15:00)",
  labelSurfacePressure: "Surface Pressure",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 LIGHT & BARO",
  hudHeaderBaroDetail: "1/4 12H BARO & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & BREAK | ${m}m`,
  hudHeaderBreathe60: "3/4 BREATHE 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DAILY LOG | ${s}d`,
  hudHeaderCard: "DAYLIGHT & FOCUS",
  hudHeaderEyeRest: "EYE REST (20-20-20)",
  hudCachedTag: "[CACHED]",
  hudSolarSyncing: "Solar data syncing...",
  hudArcCafLabel: (c) => `Caf ${c}`,
  hudDialDrop: "DROP!",
  hudDialRun: "RUN",
  hudDialCue: "CUE",
  hudFooterP1: "[Scroll] Page [Tap] Baro [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Back to Light & Baro (1/4)",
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
  hudEveningCueLine1: "Dim lights & wind down for sleep",
  hudEveningCueLine2: (riseClock) => `Next sunrise ${riseClock}`,
  hudPreDawnCueLine1: "Plan outdoor light after sunrise",
  hudPreDawnCueLine2: (riseClock, min) => `Sunrise ${riseClock} | Light ~${min}m`,
  hudRiseShort: "Rise",
  hudSetShort: "Set",
  hudCafShort: "Caffeine",
  hudCafPast: "Avoid now",
  hudCafIn: (d) => `in ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caffeine until ${clock} (${dur})`,
  hudHeroCafAfter: "Avoid caffeine now",
  hudPressureStatus: {
    DROP_ALERT: "DROP",
    WATCH: "WATCH",
    STABLE: "STABLE",
    RISING: "RISING",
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
  hudRingBreakLabel: (m) => `BREAK ${m}m`,
  hudRingPausedLabel: "PAUSED",
  hudRingBreakPausedLabel: "PAUSED",
  hudAutoBreakLabel: (m) => `Auto Break (${m}m)`,
  hudBreakDoneBanner: () => "Break done - Focus ready",
  hudBreakCueLine1: "Look 6m away to rest eyes",
  hudBreakCueLine2: "Drink a glass of water",
  hudFocusAutoBreakHint: (b) => `Auto ${b}m break on finish`,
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
  listRowWater: (c, g) => `Water ${c}/${g} cups [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Coffee ${c} [+1 · late]`
      : isPast
        ? `Coffee ${c} [+1 · avoid]`
        : `Coffee ${c} [+1]`,
  listRowBackPage1: "-> Light & Baro (1/4)",

  menuPage1: "1/4 Light & Baro",
  menuPage2: "2/4 Focus Timer",
  menuPage3: "3/4 Breathe 60s",
  menuPage4: "4/4 Daily Log",
  menuSummaryCard: "Summary View",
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
  appSubtitle: "光と気圧・集中タイマー・日々の記録をメガネと連携",
  bridgeConnecting: "接続確認中...",
  bridgeConnected: "G2 接続済み",
  bridgePreview: "プレビュー表示",
  btnCardView: "サマリー",
  btnExpandedView: "通常表示",
  hudMirrorLabel: "G2 画面プレビュー",
  hudModeExpanded: (p) => `ページ ${p}/4`,
  hudModeBaroDetail: "12時間 気圧推移・空気質",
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
  tabCondition: "1. 光・気圧",
  tabFocusBreak: "2. 集中",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 記録",
  cardConditionTitle: "1. 光と気圧・空気質",
  cardBaroDetailTitle: "12時間 気圧推移・空気質",
  cardFocusTitle: "2. 集中タイマー",
  cardBreatheTitle: "3. 60秒呼吸 (4-4-6)",
  cardActionsTitle: "4. 今日の記録",
  btnOpenBaroDetail: "12時間グラフを見る",
  btnSkipBreak: "休憩をスキップ",
  btnStartBreathe60: "60秒呼吸を開始",
  metricMorningLight: "朝の光（目安）",
  metricDeepWork: "集中ピーク",
  metricCaffeine: "カフェイン控えめ",
  metricSunset: "日の入り",
  metricNextSunrise: "明日の日の出",
  companionCafAfter: (clock) => `${clock}以降 控えめ`,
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

  hudHeaderP1: "1/4 光・気圧",
  hudHeaderBaroDetail: "1/4 気圧推移・空気質",
  hudHeaderP2: (m) => `2/4 集中・休憩 | 今日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒呼吸 | 4-4-6",
  hudHeaderP3: (s) => `4/4 今日の記録 | 連続 ${s}日`,
  hudHeaderCard: "光と集中",
  hudHeaderEyeRest: "目の休息 (20-20-20)",
  hudCachedTag: "[保存済]",
  hudSolarSyncing: "太陽データ同期中...",
  hudArcCafLabel: (c) => `${c}まで`,
  hudDialDrop: "低下!",
  hudDialRun: "集中",
  hudDialCue: "状態",
  hudFooterP1: "[上下]ページ [タップ]詳細 [長押し]更新 [2回]終了",
  hudFooterBaroDetail: "[タップ/2回/上下] 光・気圧(1/4)へ戻る",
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
  hudPreDawnCueLine1: "日の出後に朝の光を浴びる",
  hudPreDawnCueLine2: (riseClock, min) => `日の出 ${riseClock} | 光 約${min}分`,
  hudRiseShort: "日出",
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
  hudRingFocusLabel: () => "集中タイム",
  hudRingBreakLabel: (m) => `休憩 ${m}分`,
  hudRingPausedLabel: "一時停止",
  hudRingBreakPausedLabel: "休憩停止",
  hudAutoBreakLabel: (m) => `自動休憩 (${m}分)`,
  hudBreakDoneBanner: () => "休憩完了 · 次の集中へ",
  hudBreakCueLine1: "6m先を見て目を休める",
  hudBreakCueLine2: "水を1杯飲んで肩の力を抜く",
  hudFocusAutoBreakHint: (b) => `完了後に自動で${b}分休憩`,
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
  listRowWater: (c, g) => `水 ${c}/${g}杯 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `コーヒー ${c}杯 [+1·控えめ時間]`
      : isPast
        ? `コーヒー ${c}杯 [+1·今は控えめ]`
        : `コーヒー ${c}杯 [+1]`,
  listRowBackPage1: "-> 光・気圧 (1/4)",

  // Strictly <= 32 UTF-8 bytes
  menuPage1: "1/4 光・気圧",
  menuPage2: "2/4 集中タイマー",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 今日の記録",
  menuSummaryCard: "サマリー表示",
  menuBackExpanded: "通常表示に戻る",
  menuBaroDetail: "12時間気圧・空気質",
  menuStartFocus: "集中を開始",
  menuPauseFocus: "一時停止",
  menuCyclePreset: "時間変更 25/50/90",
  menuSkipBreak: "休憩をスキップ",
  menuResetTimer: "タイマーを戻す",
  menuBreathe60: "60秒呼吸",
  menuWaterMinus: "水 -1杯",
  menuCoffeeMinus: "コーヒー -1杯",

  widgetTitle: "光・気圧",
  widgetLblCloud: "雲量",
  widgetLblBaro: "気圧",
  widgetLblRise: "日出",
  widgetLblSet: "日没",
  widgetFoot: "Open-Meteo",
};

const ZH: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "日光气压、专注计时与每日记录同步至 Even G2 眼镜",
  bridgeConnecting: "连接确认中...",
  bridgeConnected: "G2 已连接",
  bridgePreview: "浏览器预览",
  btnCardView: "摘要视图",
  btnExpandedView: "标准视图",
  hudMirrorLabel: "G2 画面预览",
  hudModeExpanded: (p) => `第 ${p}/4 页`,
  hudModeBaroDetail: "12小时 气压与空气质量",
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
  tabCondition: "1. 光照",
  tabFocusBreak: "2. 专注",
  tabBreathe: "3. 呼吸",
  tabActions: "4. 记录",
  cardConditionTitle: "1. 光照、气压与空气",
  cardBaroDetailTitle: "12小时 气压趋势与空气质量",
  cardFocusTitle: "2. 专注计时",
  cardBreatheTitle: "3. 60秒呼吸 (4-4-6)",
  cardActionsTitle: "4. 今日记录",
  btnOpenBaroDetail: "查看12小时气压图",
  btnSkipBreak: "跳过休息",
  btnStartBreathe60: "开始60秒呼吸",
  metricMorningLight: "晨间采光（建议）",
  metricDeepWork: "专注峰值",
  metricCaffeine: "咖啡因控量",
  metricSunset: "日落",
  metricNextSunrise: "明日日出",
  companionCafAfter: (clock) => `${clock}后 少喝`,
  caffeineAnchorLabel: "睡眠友好咖啡因参考",
  caffeineAnchorNote: "为保障睡眠质量，建议此时间之后减少或避免咖啡因。",
  caffeineOptSunset3: "日落前3小时 (默认)",
  caffeineOptSunset2: "日落前2小时",
  caffeineOptSunset4: "日落前4小时",
  caffeineOptBed22: "22:00入睡 (13:00后少喝)",
  caffeineOptBed23: "23:00入睡 (14:00后少喝)",
  caffeineOptBed24: "00:00入睡 (15:00后少喝)",
  labelSurfacePressure: "当地气压",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 光照·气压",
  hudHeaderBaroDetail: "1/4 气压趋势·空气",
  hudHeaderP2: (m) => `2/4 专注·休息 | 今日 ${m}分`,
  hudHeaderBreathe60: "3/4 60秒呼吸 | 4-4-6",
  hudHeaderP3: (s) => `4/4 今日记录 | 连续 ${s}天`,
  hudHeaderCard: "日光与专注",
  hudHeaderEyeRest: "护眼休息 (20-20-20)",
  hudCachedTag: "[已缓存]",
  hudSolarSyncing: "太阳数据同步中...",
  hudArcCafLabel: (c) => `至 ${c}`,
  hudDialDrop: "骤降!",
  hudDialRun: "专注",
  hudDialCue: "状态",
  hudFooterP1: "[滚]切页 [点]详情 [长按]刷新 [2x]退出",
  hudFooterBaroDetail: "[点/2x/滚] 返回光照·气压(1/4)",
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
  hudRingFocusLabel: () => "专注时段",
  hudRingBreakLabel: (m) => `休息 ${m}分`,
  hudRingPausedLabel: "已暂停",
  hudRingBreakPausedLabel: "休息暂停",
  hudAutoBreakLabel: (m) => `自动休息 (${m}分)`,
  hudBreakDoneBanner: () => "休息结束 · 准备专注",
  hudBreakCueLine1: "远眺6米放松双眼",
  hudBreakCueLine2: "喝一杯水放松肩颈",
  hudFocusAutoBreakHint: (b) => `完成后自动休息${b}分`,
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
  listRowWater: (c, g) => `饮水 ${c}/${g}杯 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `咖啡 ${c}杯 [+1·晚间]`
      : isPast
        ? `咖啡 ${c}杯 [+1·宜少喝]`
        : `咖啡 ${c}杯 [+1]`,
  listRowBackPage1: "-> 光照·气压 (1/4)",

  menuPage1: "1/4 光照·气压",
  menuPage2: "2/4 专注计时",
  menuPage3: "3/4 60秒呼吸",
  menuPage4: "4/4 今日记录",
  menuSummaryCard: "摘要视图",
  menuBackExpanded: "返回标准视图",
  menuBaroDetail: "12小时气压趋势",
  menuStartFocus: "开始专注",
  menuPauseFocus: "暂停计时",
  menuCyclePreset: "切换 25/50/90",
  menuSkipBreak: "跳过休息",
  menuResetTimer: "重置计时",
  menuBreathe60: "60秒呼吸",
  menuWaterMinus: "饮水 -1杯",
  menuCoffeeMinus: "咖啡 -1杯",

  widgetTitle: "光照·气压",
  widgetLblCloud: "云量",
  widgetLblBaro: "气压",
  widgetLblRise: "日出",
  widgetLblSet: "日落",
  widgetFoot: "Open-Meteo",
};

const KO: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "햇빛·기압, 집중 타이머, 일일 기록을 Even G2와 연동",
  bridgeConnecting: "연결 확인 중...",
  bridgeConnected: "G2 연결됨",
  bridgePreview: "브라우저 미리보기",
  btnCardView: "요약 보기",
  btnExpandedView: "기본 보기",
  hudMirrorLabel: "G2 화면 미리보기",
  hudModeExpanded: (p) => `페이지 ${p}/4`,
  hudModeBaroDetail: "12시간 기압·대기질",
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
  tabCondition: "1. 햇빛",
  tabFocusBreak: "2. 집중",
  tabBreathe: "3. 호흡",
  tabActions: "4. 기록",
  cardConditionTitle: "1. 햇빛·기압·대기질",
  cardBaroDetailTitle: "12시간 기압 추이·대기질",
  cardFocusTitle: "2. 집중 타이머",
  cardBreatheTitle: "3. 60초 호흡 (4-4-6)",
  cardActionsTitle: "4. 오늘의 기록",
  btnOpenBaroDetail: "12시간 기압 그래프",
  btnSkipBreak: "휴식 건너뛰기",
  btnStartBreathe60: "60초 호흡 시작",
  metricMorningLight: "아침 햇빛 (권장)",
  metricDeepWork: "집중 피크",
  metricCaffeine: "카페인 자제",
  metricSunset: "일몰",
  metricNextSunrise: "내일 일출",
  companionCafAfter: (clock) => `${clock} 이후 자제`,
  caffeineAnchorLabel: "수면용 카페인 기준",
  caffeineAnchorNote: "숙면을 위해 이 시각 이후에는 카페인을 줄이는 기준입니다.",
  caffeineOptSunset3: "일몰 3시간 전 (기본)",
  caffeineOptSunset2: "일몰 2시간 전",
  caffeineOptSunset4: "일몰 4시간 전",
  caffeineOptBed22: "취침 22:00 (13:00 이후 자제)",
  caffeineOptBed23: "취침 23:00 (14:00 이후 자제)",
  caffeineOptBed24: "취침 00:00 (15:00 이후 자제)",
  labelSurfacePressure: "현지 기압",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 햇빛·기압",
  hudHeaderBaroDetail: "1/4 기압 추이·대기질",
  hudHeaderP2: (m) => `2/4 집중·휴식 | 오늘 ${m}분`,
  hudHeaderBreathe60: "3/4 60초 호흡 | 4-4-6",
  hudHeaderP3: (s) => `4/4 오늘 기록 | 연속 ${s}일`,
  hudHeaderCard: "햇빛과 집중",
  hudHeaderEyeRest: "눈 휴식 (20-20-20)",
  hudCachedTag: "[저장됨]",
  hudSolarSyncing: "태양 데이터 동기화 중...",
  hudArcCafLabel: (c) => `${c}까지`,
  hudDialDrop: "하락!",
  hudDialRun: "집중",
  hudDialCue: "상태",
  hudFooterP1: "[스크롤]페이지 [탭]상세 [길게]갱신 [2x]종료",
  hudFooterBaroDetail: "[탭/2x/스크롤] 햇빛·기압(1/4) 복귀",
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
  hudRingFocusLabel: () => "집중 시간",
  hudRingBreakLabel: (m) => `휴식 ${m}분`,
  hudRingPausedLabel: "일시정지",
  hudRingBreakPausedLabel: "휴식정지",
  hudAutoBreakLabel: (m) => `자동 휴식 (${m}분)`,
  hudBreakDoneBanner: () => "휴식 완료 · 집중 준비",
  hudBreakCueLine1: "6m 먼 곳을 보며 눈 휴식",
  hudBreakCueLine2: "물 한 잔으로 긴장 풀기",
  hudFocusAutoBreakHint: (b) => `완료 후 자동 ${b}분 휴식`,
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
  listRowWater: (c, g) => `물 ${c}/${g}잔 [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `커피 ${c}잔 [+1·자제시간]`
      : isPast
        ? `커피 ${c}잔 [+1·지금자제]`
        : `커피 ${c}잔 [+1]`,
  listRowBackPage1: "-> 햇빛·기압 (1/4)",

  menuPage1: "1/4 햇빛·기압",
  menuPage2: "2/4 집중 타이머",
  menuPage3: "3/4 60초 호흡",
  menuPage4: "4/4 오늘 기록",
  menuSummaryCard: "요약 보기",
  menuBackExpanded: "기본 화면",
  menuBaroDetail: "12시간 기압 추이",
  menuStartFocus: "집중 시작",
  menuPauseFocus: "일시정지",
  menuCyclePreset: "시간 변경 25/50/90",
  menuSkipBreak: "휴식 건너뛰기",
  menuResetTimer: "타이머 되돌리기",
  menuBreathe60: "60초 호흡",
  menuWaterMinus: "물 -1잔",
  menuCoffeeMinus: "커피 -1잔",

  widgetTitle: "햇빛·기압",
  widgetLblCloud: "구름양",
  widgetLblBaro: "기압",
  widgetLblRise: "일출",
  widgetLblSet: "일몰",
  widgetFoot: "Open-Meteo",
};

const DE: I18nStrings = {
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Tageslicht, Luftdruck, Fokus-Timer & Tageslog für Even G2",
  bridgeConnecting: "Verbindung wird geprüft...",
  bridgeConnected: "G2 Verbunden",
  bridgePreview: "Browser-Vorschau",
  btnCardView: "Kurzansicht",
  btnExpandedView: "Standard",
  hudMirrorLabel: "G2 Bildschirm-Vorschau",
  hudModeExpanded: (p) => `Seite ${p}/4`,
  hudModeBaroDetail: "12h Druck & Luftqualität",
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
  tabCondition: "1. Licht",
  tabFocusBreak: "2. Fokus",
  tabBreathe: "3. Atem",
  tabActions: "4. Log",
  cardConditionTitle: "1. Licht, Luftdruck & Luft",
  cardBaroDetailTitle: "12h Luftdruck-Trend & Luftqualität",
  cardFocusTitle: "2. Fokus-Timer",
  cardBreatheTitle: "3. 60s Atemübung (4-4-6)",
  cardActionsTitle: "4. Tageslog",
  btnOpenBaroDetail: "12h Druck-Verlauf",
  btnSkipBreak: "Pause überspringen",
  btnStartBreathe60: "60s Atemübung starten",
  metricMorningLight: "Morgenlicht (Empf.)",
  metricDeepWork: "Fokus-Hoch",
  metricCaffeine: "Koffein meiden",
  metricSunset: "Sonnenuntergang",
  metricNextSunrise: "Nächster Aufgang",
  companionCafAfter: (clock) => `Ab ${clock} meiden`,
  caffeineAnchorLabel: "Koffein-Richtzeit",
  caffeineAnchorNote: "Für besseren Schlaf nach dieser Zeit auf Koffein verzichten.",
  caffeineOptSunset3: "3h vor Sonnenuntergang (Standard)",
  caffeineOptSunset2: "2h vor Sonnenuntergang",
  caffeineOptSunset4: "4h vor Sonnenuntergang",
  caffeineOptBed22: "Schlafenszeit 22:00 (ab 13:00 meiden)",
  caffeineOptBed23: "Schlafenszeit 23:00 (ab 14:00 meiden)",
  caffeineOptBed24: "Schlafenszeit 00:00 (ab 15:00 meiden)",
  labelSurfacePressure: "Luftdruck",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 LICHT & DRUCK",
  hudHeaderBaroDetail: "1/4 DRUCK 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOKUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 60S ATEM | 4-4-6",
  hudHeaderP3: (s) => `4/4 TAGESLOG | ${s}T`,
  hudHeaderCard: "LICHT & FOKUS",
  hudHeaderEyeRest: "AUGENPAUSE (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sonnendaten laden...",
  hudArcCafLabel: (c) => `Bis ${c}`,
  hudDialDrop: "ABFALL",
  hudDialRun: "FOKUS",
  hudDialCue: "STATUS",
  hudFooterP1: "[Scroll] S. [Tap] Druck [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Zurueck zu Licht & Druck (1/4)",
  hudFooterP2: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Idle: "[Tap] Start [Hold] Takt [Scroll] S. [2x] Exit",
  hudFooterP2Running: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP2Paused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathe60: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheIdle: "[Tap] Start [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreatheRunning: "[Tap] Pause [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterBreathePaused: "[Tap] Weiter [Hold] Reset [Scroll] S. [2x] Exit",
  hudFooterP3: "[Scroll] Wahl [Tap] Log [Hold] Undo [2x] Exit",
  hudFooterCard: "[Tap/2x] Zurueck [Hold] Fokus [Scroll] S.",
  hudFooterEyeRest: "[Tap/2x] Weiter · 6m fernsehen",
  hudPhase: {
    MORNING_LIGHT: "MORGENLICHT",
    DEEP_WORK_PEAK: "FOKUS-HOCH",
    CAFFEINE_CUTOFF: "LETZTES KOFFEIN",
    SUNSET: "BIS SONNENUNTERGANG",
  },
  hudPhasePreDawn: "VOR SONNENAUFGANG",
  hudPhasePostSunset: "ABENDRUHE",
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
  hudCafPast: "Jetzt meiden",
  hudCafIn: (d) => `in ${d}`,
  hudHeroCafBefore: (clock, dur) => `Koffein bis ${clock} (${dur})`,
  hudHeroCafAfter: "Jetzt besser koffeinfrei",
  hudPressureStatus: {
    DROP_ALERT: "ABFALL",
    WATCH: "SINKEND",
    STABLE: "STABIL",
    RISING: "STEIGEND",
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
    GOOD: "Gute Luft fuer kurze Pausen draussen",
    MODERATE: "Akzeptable Aussenluft",
    USG: "Leichte Belastung · Pausen kurz halten",
    UNHEALTHY: "Schlechte Luft · besser drinnen bleiben",
    VERY_UNHEALTHY: "Sehr schlechte Luft · drinnen bleiben",
    HAZARDOUS: "Gefahr · bitte drinnen bleiben",
    UNAVAILABLE: "Luftqualitaet wird geladen",
  },
  hudInfoOnlyShort: "Nur Hinweis - kein Arzt-Rat",
  hudWearingOn: "Getragen",
  hudWearingOff: "ABGESETZT",
  hudImuActive: "20-20-20 AKTIV",
  hudFocusModeShort: "FOKUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: () => "FOKUS",
  hudRingBreakLabel: (m) => `PAUSE ${m}m`,
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Auto-Pause (${m}m)`,
  hudBreakDoneBanner: () => "Pause fertig - Fokus bereit",
  hudBreakCueLine1: "6m weit blicken fuer Augen",
  hudBreakCueLine2: "Ein Glas Wasser trinken",
  hudFocusAutoBreakHint: (b) => `Danach ${b}m Auto-Pause`,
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
  hudEyeRestSub: "Augen entspannen & Kopf heben",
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
    `${d ? "[x]" : "[ ]"} ${clk ? `Kein Koffein ab ${clk}` : "Spaet kein Koffein"}`,
  listRowFocus: (d) => `${d ? "[x]" : "[ ]"} 1 Fokus-Einheit`,
  listRowWater: (c, g) => `Wasser ${c}/${g} [+1]`,
  listRowCoffee: (c, isPast, afterCups) =>
    afterCups > 0
      ? `Kaffee ${c} [+1 · spaet]`
      : isPast
        ? `Kaffee ${c} [+1 · meiden]`
        : `Kaffee ${c} [+1]`,
  listRowBackPage1: "-> Licht & Druck (1/4)",

  menuPage1: "1/4 Licht & Druck",
  menuPage2: "2/4 Fokus-Timer",
  menuPage3: "3/4 60s Atem",
  menuPage4: "4/4 Tageslog",
  menuSummaryCard: "Kurzansicht",
  menuBackExpanded: "Standardansicht",
  menuBaroDetail: "12h Druck & AQI",
  menuStartFocus: "Fokus Start",
  menuPauseFocus: "Fokus Pause",
  menuCyclePreset: "Takt 25/50/90",
  menuSkipBreak: "Pause ueberspr.",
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
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Lumière, pression, minuteur focus & journal synchronisés sur Even G2",
  bridgeConnecting: "Connexion...",
  bridgeConnected: "G2 Connecté",
  bridgePreview: "Aperçu navigateur",
  btnCardView: "Résumé",
  btnExpandedView: "Standard",
  hudMirrorLabel: "Aperçu écran G2",
  hudModeExpanded: (p) => `Page ${p}/4`,
  hudModeBaroDetail: "Pression 12h & Air",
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
  tabCondition: "1. Lumière",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Journal",
  cardConditionTitle: "1. Lumière, pression & air",
  cardBaroDetailTitle: "Pression sur 12h & qualité de l'air",
  cardFocusTitle: "2. Minuteur Focus",
  cardBreatheTitle: "3. Respiration 60s (4-4-6)",
  cardActionsTitle: "4. Journal du jour",
  btnOpenBaroDetail: "Courbe 12h",
  btnSkipBreak: "Passer la pause",
  btnStartBreathe60: "Lancer 60s",
  metricMorningLight: "Lumière du matin",
  metricDeepWork: "Pic de focus",
  metricCaffeine: "Limite caféine",
  metricSunset: "Coucher du soleil",
  metricNextSunrise: "Prochain lever",
  companionCafAfter: (clock) => `Après ${clock} (éviter)`,
  caffeineAnchorLabel: "Repère caféine & sommeil",
  caffeineAnchorNote: "Pour préserver le sommeil, évitez la caféine après cette heure.",
  caffeineOptSunset3: "3h avant le coucher (défaut)",
  caffeineOptSunset2: "2h avant le coucher",
  caffeineOptSunset4: "4h avant le coucher",
  caffeineOptBed22: "Coucher 22:00 (après 13:00)",
  caffeineOptBed23: "Coucher 23:00 (après 14:00)",
  caffeineOptBed24: "Coucher 00:00 (après 15:00)",
  labelSurfacePressure: "Pression locale",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 LUMIERE & BARO",
  hudHeaderBaroDetail: "1/4 PRESSION 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSE | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 JOURNAL | ${s}j`,
  hudHeaderCard: "LUMIERE & FOCUS",
  hudHeaderEyeRest: "PAUSE YEUX (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sync solaire...",
  hudArcCafLabel: (c) => `Avant ${c}`,
  hudDialDrop: "CHUTE",
  hudDialRun: "FOCUS",
  hudDialCue: "ETAT",
  hudFooterP1: "[Scroll] P. [Tap] Courbe [Hold] Sync [2x] Exit",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Retour Lumiere (1/4)",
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
  hudCafPast: "A eviter",
  hudCafIn: (d) => `dans ${d}`,
  hudHeroCafBefore: (clock, dur) => `Cafeine jusqu'a ${clock} (${dur})`,
  hudHeroCafAfter: "Eviter la cafeine",
  hudPressureStatus: {
    DROP_ALERT: "CHUTE",
    WATCH: "BAISSE",
    STABLE: "STABLE",
    RISING: "HAUSSE",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Chute pression · eau & pauses",
    WATCH: "Baisse moderee · garder le rythme",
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
    MODERATE: "Qualite d'air acceptable",
    USG: "Air charge · pauses courtes dehors",
    UNHEALTHY: "Air mediocre · pause en interieur",
    VERY_UNHEALTHY: "Tres mauvais air · restez dedans",
    HAZARDOUS: "Air dangereux · restez a l'interieur",
    UNAVAILABLE: "Qualite d'air en cours",
  },
  hudInfoOnlyShort: "Info seulement - non medical",
  hudWearingOn: "Portees",
  hudWearingOff: "RETIREES",
  hudImuActive: "20-20-20 ACTIF",
  hudFocusModeShort: "FOCUS",
  hudBreakModeShort: "PAUSE",
  hudRingFocusLabel: () => "FOCUS",
  hudRingBreakLabel: (m) => `PAUSE ${m}m`,
  hudRingPausedLabel: "PAUSE",
  hudRingBreakPausedLabel: "PAUSE",
  hudAutoBreakLabel: (m) => `Pause auto (${m}m)`,
  hudBreakDoneBanner: () => "Pause finie - Pret au focus",
  hudBreakCueLine1: "Regardez a 6m pour les yeux",
  hudBreakCueLine2: "Buvez un verre d'eau",
  hudFocusAutoBreakHint: (b) => `Pause auto ${b}m a la fin`,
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
  hudBreatheDone: "60s termine · Tap relancer",
  hudEyeRestHeadline: "REGARDER A 6M",
  hudEyeRestSub: "Detendez les yeux et la nuque",
  hudEyeRestSec: (s) => `${s}s rest.`,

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
      ? `Cafe ${c} [+1 · tardif]`
      : isPast
        ? `Cafe ${c} [+1 · eviter]`
        : `Cafe ${c} [+1]`,
  listRowBackPage1: "-> Lumiere (1/4)",

  menuPage1: "1/4 Lumiere",
  menuPage2: "2/4 Minuteur Focus",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Journal",
  menuSummaryCard: "Vue Resume",
  menuBackExpanded: "Vue Standard",
  menuBaroDetail: "Courbe 12h",
  menuStartFocus: "Lancer Focus",
  menuPauseFocus: "Mettre en Pause",
  menuCyclePreset: "Duree 25/50/90",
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
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Luz, presión, temporizador de foco y registro diario en Even G2",
  bridgeConnecting: "Conectando...",
  bridgeConnected: "G2 Conectado",
  bridgePreview: "Vista previa",
  btnCardView: "Resumen",
  btnExpandedView: "Estándar",
  hudMirrorLabel: "Vista previa G2",
  hudModeExpanded: (p) => `Página ${p}/4`,
  hudModeBaroDetail: "Presión 12h y Aire",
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
  tabCondition: "1. Luz",
  tabFocusBreak: "2. Foco",
  tabBreathe: "3. Resp.",
  tabActions: "4. Diario",
  cardConditionTitle: "1. Luz, presión y aire",
  cardBaroDetailTitle: "Tendencia 12h y calidad del aire",
  cardFocusTitle: "2. Temporizador de foco",
  cardBreatheTitle: "3. Respiración 60s (4-4-6)",
  cardActionsTitle: "4. Registro de hoy",
  btnOpenBaroDetail: "Gráfica 12h",
  btnSkipBreak: "Saltar pausa",
  btnStartBreathe60: "Iniciar 60s",
  metricMorningLight: "Luz matinal (est.)",
  metricDeepWork: "Pico de foco",
  metricCaffeine: "Límite cafeína",
  metricSunset: "Atardecer",
  metricNextSunrise: "Próximo alba",
  companionCafAfter: (clock) => `Tras ${clock} (evitar)`,
  caffeineAnchorLabel: "Guía de cafeína y sueño",
  caffeineAnchorNote: "Para cuidar tu sueño, evita cafeína después de esta hora.",
  caffeineOptSunset3: "3h antes del ocaso (estándar)",
  caffeineOptSunset2: "2h antes del ocaso",
  caffeineOptSunset4: "4h antes del ocaso",
  caffeineOptBed22: "Dormir 22:00 (evitar tras 13:00)",
  caffeineOptBed23: "Dormir 23:00 (evitar tras 14:00)",
  caffeineOptBed24: "Dormir 00:00 (evitar tras 15:00)",
  labelSurfacePressure: "Presión local",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 LUZ Y PRESION",
  hudHeaderBaroDetail: "1/4 PRESION 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCO & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESP. 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DIARIO | ${s}d`,
  hudHeaderCard: "LUZ Y FOCO",
  hudHeaderEyeRest: "DESCANSO (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sincronizando sol...",
  hudArcCafLabel: (c) => `Hasta ${c}`,
  hudDialDrop: "CAIDA",
  hudDialRun: "FOCO",
  hudDialCue: "ESTADO",
  hudFooterP1: "[Scroll] P. [Tap] Curva [Hold] Sync [2x] Salir",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Volver a Luz (1/4)",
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
  hudCafPast: "Evitar ahora",
  hudCafIn: (d) => `en ${d}`,
  hudHeroCafBefore: (clock, dur) => `Cafeina hasta ${clock} (${dur})`,
  hudHeroCafAfter: "Mejor sin cafeina ahora",
  hudPressureStatus: {
    DROP_ALERT: "CAIDA",
    WATCH: "BAJANDO",
    STABLE: "ESTABLE",
    RISING: "SUBIENDO",
    UNAVAILABLE: "--",
  },
  hudPressureCue: {
    DROP_ALERT: "Caida fuerte · agua y pausas",
    WATCH: "Baja moderada · regula ritmo",
    STABLE: "Presion estable · ritmo normal",
    RISING: "Presion en alza · tiempo estable",
    UNAVAILABLE: "Sin datos de presion",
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
    VERY_UNHEALTHY: "Aire muy malo · quedate dentro",
    HAZARDOUS: "Aire peligroso · evita salir",
    UNAVAILABLE: "Sincronizando aire",
  },
  hudInfoOnlyShort: "Solo guia - no es consejo medico",
  hudWearingOn: "Puestas",
  hudWearingOff: "QUITADAS",
  hudImuActive: "20-20-20 ACTIVO",
  hudFocusModeShort: "FOCO",
  hudBreakModeShort: "PAUSA",
  hudRingFocusLabel: () => "FOCO",
  hudRingBreakLabel: (m) => `PAUSA ${m}m`,
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: () => "Pausa lista - Listo foco",
  hudBreakCueLine1: "Mira a 6m para descansar ojos",
  hudBreakCueLine2: "Toma un vaso de agua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m al acabar`,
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
      ? `Cafe ${c} [+1 · tarde]`
      : isPast
        ? `Cafe ${c} [+1 · evitar]`
        : `Cafe ${c} [+1]`,
  listRowBackPage1: "-> Luz y Presion (1/4)",

  menuPage1: "1/4 Luz y Presion",
  menuPage2: "2/4 Foco",
  menuPage3: "3/4 Resp. 60s",
  menuPage4: "4/4 Diario",
  menuSummaryCard: "Vista Resumen",
  menuBackExpanded: "Vista Normal",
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
  appTitle: "Daylight & Focus Cue",
  appSubtitle: "Luce, pressione, timer focus e diario sincronizzati con Even G2",
  bridgeConnecting: "Connessione...",
  bridgeConnected: "G2 Connesso",
  bridgePreview: "Anteprima browser",
  btnCardView: "Sintesi",
  btnExpandedView: "Standard",
  hudMirrorLabel: "Anteprima schermo G2",
  hudModeExpanded: (p) => `Pagina ${p}/4`,
  hudModeBaroDetail: "Pressione 12h e Aria",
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
  tabCondition: "1. Luce",
  tabFocusBreak: "2. Focus",
  tabBreathe: "3. Resp.",
  tabActions: "4. Diario",
  cardConditionTitle: "1. Luce, pressione e aria",
  cardBaroDetailTitle: "Andamento pressione 12h e aria",
  cardFocusTitle: "2. Timer Focus",
  cardBreatheTitle: "3. Respiro 60s (4-4-6)",
  cardActionsTitle: "4. Diario di oggi",
  btnOpenBaroDetail: "Grafico 12h",
  btnSkipBreak: "Salta pausa",
  btnStartBreathe60: "Avvia 60s",
  metricMorningLight: "Luce mattutina",
  metricDeepWork: "Picco focus",
  metricCaffeine: "Limite caffeina",
  metricSunset: "Tramonto",
  metricNextSunrise: "Prossima alba",
  companionCafAfter: (clock) => `Dopo ${clock} (evita)`,
  caffeineAnchorLabel: "Guida caffeina e sonno",
  caffeineAnchorNote: "Per dormire bene, evita la caffeina dopo questo orario.",
  caffeineOptSunset3: "3h prima del tramonto (predef.)",
  caffeineOptSunset2: "2h prima del tramonto",
  caffeineOptSunset4: "4h prima del tramonto",
  caffeineOptBed22: "Sonno 22:00 (evita dopo 13:00)",
  caffeineOptBed23: "Sonno 23:00 (evita dopo 14:00)",
  caffeineOptBed24: "Sonno 00:00 (evita dopo 15:00)",
  labelSurfacePressure: "Pressione locale",
  labelUsAqi: "US AQI / PM2.5",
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

  hudHeaderP1: "1/4 LUCE & PRESS.",
  hudHeaderBaroDetail: "1/4 PRESSIONE 12H & AQI",
  hudHeaderP2: (m) => `2/4 FOCUS & PAUSA | ${m}m`,
  hudHeaderBreathe60: "3/4 RESPIRO 60S | 4-4-6",
  hudHeaderP3: (s) => `4/4 DIARIO | ${s}g`,
  hudHeaderCard: "LUCE & FOCUS",
  hudHeaderEyeRest: "PAUSA OCCHI (20-20-20)",
  hudCachedTag: "[CACHE]",
  hudSolarSyncing: "Sync solare...",
  hudArcCafLabel: (c) => `Fino ${c}`,
  hudDialDrop: "CALO",
  hudDialRun: "FOCUS",
  hudDialCue: "STATO",
  hudFooterP1: "[Scroll] P. [Tap] Curva [Hold] Sync [2x] Esci",
  hudFooterBaroDetail: "[Tap/2x/Scroll] Torna a Luce (1/4)",
  hudFooterP2: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Idle: "[Tap] Avvia [Hold] Ciclo [Scroll] P. [2x] Esci",
  hudFooterP2Running: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP2Paused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathe60: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheIdle: "[Tap] Avvia [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreatheRunning: "[Tap] Pausa [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterBreathePaused: "[Tap] Ripr. [Hold] Reset [Scroll] P. [2x] Esci",
  hudFooterP3: "[Scroll] Muovi [Tap] Log [Hold] Annull [2x] Esci",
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
  hudCafPast: "Evita ora",
  hudCafIn: (d) => `tra ${d}`,
  hudHeroCafBefore: (clock, dur) => `Caffeina fino ${clock} (${dur})`,
  hudHeroCafAfter: "Meglio senza caffeina",
  hudPressureStatus: {
    DROP_ALERT: "CALO",
    WATCH: "IN CALO",
    STABLE: "STABILE",
    RISING: "IN SALITA",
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
  hudRingBreakLabel: (m) => `PAUSA ${m}m`,
  hudRingPausedLabel: "PAUSA",
  hudRingBreakPausedLabel: "PAUSA",
  hudAutoBreakLabel: (m) => `Pausa auto (${m}m)`,
  hudBreakDoneBanner: () => "Pausa finita - Focus pronto",
  hudBreakCueLine1: "Guarda a 6m per gli occhi",
  hudBreakCueLine2: "Bevi un bicchiere d'acqua",
  hudFocusAutoBreakHint: (b) => `Pausa auto ${b}m al termine`,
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
      ? `Caffe ${c} [+1 · tardi]`
      : isPast
        ? `Caffe ${c} [+1 · evita]`
        : `Caffe ${c} [+1]`,
  listRowBackPage1: "-> Luce & Press. (1/4)",

  menuPage1: "1/4 Luce & Press.",
  menuPage2: "2/4 Timer Focus",
  menuPage3: "3/4 Respiro 60s",
  menuPage4: "4/4 Diario",
  menuSummaryCard: "Vista Sintesi",
  menuBackExpanded: "Vista Standard",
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
