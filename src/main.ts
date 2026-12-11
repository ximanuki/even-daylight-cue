import "./styles.css";
import {
  createInactiveBreathe60,
  getBreathe60Snapshot,
  reconcileBreathe60,
  startBreathe60,
  stopBreathe60,
  togglePauseBreathe60,
} from "./breathe60";
import {
  CITY_PRESETS,
  findCityPreset,
  getLocalizedCityName,
  getLocalizedCityOptionLabel,
  getLocalizedLocationLabel,
  makeLocationKey,
  presetToLocation,
} from "./cities";
import { computeCircadianSnapshot, formatLocalClock } from "./circadian";
import {
  adjustWaterCups,
  applyWearingStatusToTimer,
  countCheckedItems,
  cycleTimerPreset,
  decrementCaffeineCup,
  formatCountdownMMSS,
  getBreakMinutesForPreset,
  getEffectiveWaterGoal,
  getProjectedEndMs,
  getRemainingMs,
  getTodayEntry,
  incrementBreatheCount,
  logCaffeineCup,
  reconcileTimer,
  resetTimer,
  selectTimerPreset,
  setCheckInItem,
  skipBreak,
  toLocalDateKey,
  toggleCheckInItem,
  toggleStartPauseTimer,
} from "./focusCheckin";
import { renderOpticalTileToCompanionCanvas } from "./g2Canvas";
import {
  formatDurationHm,
  formatMinutes,
  formatPresetCycle,
  formatSeconds,
  getStrings,
  isSupportedLanguage,
  LANGUAGE_NAMES,
  SUPPORTED_LANGUAGES,
} from "./i18n";
import { EvenHudController, EventSourceType, MENU_IDS } from "./hudController";
import { buildHudRenderFrame, type HudRenderFrame } from "./hudFormatter";
import { fetchEnvironmentData } from "./openMeteo";
import { pxIcon } from "./pixelIcons";
import {
  createInitialPostureCueState,
  dismissEyeRest,
  stepPostureCueWithImu,
  tickPostureCue,
  triggerPreviewEyeRest,
} from "./postureCue";
import {
  computeAirQualitySnapshot,
  computeBarometricSnapshot,
  computeEverydayWeatherSnapshot,
  formatSignedDelta,
} from "./pressureAir";
import {
  loadCheckInStore,
  loadEnvironmentCache,
  loadFocusTimer,
  loadLocation,
  loadPreferences,
  resolveWidgetBridgeLanguage,
  saveCheckInStore,
  saveEnvironmentCache,
  saveFocusTimer,
  saveLocation,
  savePreferences,
  STORAGE_KEYS,
  syncWidgetLanguageKeys,
} from "./storage";
import type {
  ActiveLocation,
  AppPreferences,
  Breathe60State,
  CachedEnvironmentData,
  CheckInItemKey,
  CircadianSnapshot,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusTimerState,
  HudOverlayMode,
  HudPage,
  LanguageCode,
  PostureCueState,
} from "./types";

const REFRESH_INTERVAL_MS = 12 * 60_000;
const STALE_CACHE_MS = 10 * 60_000;
const THEME_STORAGE_KEY = "daylight_cue_theme_pref";
const MAX_LOG_LINES = 20;

type ThemePref = "auto" | "light" | "dark";

const ICONS = {
  themeLight: pxIcon("sun", { size: 18 }),
  themeDark: pxIcon("moon", { size: 18 }),
  themeAuto: pxIcon("themeAuto", { size: 18 }),
  tabLight: pxIcon("sun", { size: 14 }),
  tabFocus: pxIcon("focusClock", { size: 14 }),
  tabBreathe: pxIcon("breatheWind", { size: 14 }),
  tabLog: pxIcon("checklist", { size: 14 }),
  glassesCard: pxIcon("glassesCard", { size: 15 }),
  refresh: pxIcon("refresh", { size: 18 }),
  gps: pxIcon("gpsPin", { size: 15 }),
  chevron: pxIcon("chevronRight", { size: 16 }),
  check: pxIcon("check", { size: 16 }),
  up: pxIcon("arrowUp", { size: 15 }),
  down: pxIcon("arrowDown", { size: 15 }),
  tap: pxIcon("tapDot", { size: 15 }),
  hold: pxIcon("holdRing", { size: 15 }),
  doubleTap: pxIcon("doubleTap", { size: 15 }),
  trend: pxIcon("baroChart", { size: 15 }),
  sliders: pxIcon("sliders", { size: 14 }),
  waterDrop: pxIcon("waterDrop", { size: 14, extraClass: "px-ic-water" }),
  coffeeCup: pxIcon("coffeeCup", { size: 14, extraClass: "px-ic-muted" }),
  coffeeCupWarn: pxIcon("coffeeCup", { size: 14, extraClass: "px-ic-warn" }),
  external: pxIcon("external", { size: 12 }),
} as const;

let prefs: AppPreferences = loadPreferences();
let activeLocation: ActiveLocation = loadLocation();
let envCache: CachedEnvironmentData | null = loadEnvironmentCache();
let focusTimer: FocusTimerState = loadFocusTimer();
let checkInStore: DailyCheckInStore = loadCheckInStore(Date.now());
let breathe60: Breathe60State = createInactiveBreathe60();
let baroDetailOpen = false;
let postureCue: PostureCueState = createInitialPostureCueState();
let isWearing = true;
let isOffline = false;
let isFetching = false;
let statusBanner = "";
let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
let lastMirrorSignature = "";
let selectedActionRow = 0;
let qaNowOffsetMs = 0;
let qaCloudCoverOverride: number | null = null;
let themePref: ThemePref = "auto";
let themeQueryOverride: ThemePref | null = null;
const logLines: string[] = [];

function appNowMs(): number {
  return Date.now() + qaNowOffsetMs;
}

// DOM references
const elAppTitle = document.getElementById("appTitle")!;
const elAppSubtitle = document.getElementById("appSubtitle")!;
const elBridgeStatus = document.getElementById("bridgeStatus")!;
const elBtnThemeToggle = document.getElementById("btnThemeToggle") as HTMLButtonElement;
const elMetaThemeColor = document.getElementById("metaThemeColor");
const elBtnViewMode = document.getElementById("btnViewMode")!;
const elHudMirrorLabel = document.getElementById("hudMirrorLabel")!;
const elHudModeBadge = document.getElementById("hudModeBadge")!;
const elHudStage = document.getElementById("hudStage")!;
const elControlsDetailsSummary = document.getElementById("controlsDetailsSummary")!;
const elControlsLabel = document.getElementById("controlsLabel")!;
const elBtnPrevPage = document.getElementById("btnPrevPage")!;
const elBtnTapAction = document.getElementById("btnTapAction")!;
const elBtnHoldAction = document.getElementById("btnHoldAction")!;
const elBtnDoubleTap = document.getElementById("btnDoubleTap")!;
const elBtnNextPage = document.getElementById("btnNextPage")!;
const elLabelLocation = document.getElementById("labelLocation")!;
const elLabelLanguage = document.getElementById("labelLanguage")!;
const elCityQuickRail = document.getElementById("cityQuickRail")!;
const elCitySelect = document.getElementById("citySelect") as HTMLSelectElement;
const elLangSelect = document.getElementById("langSelect") as HTMLSelectElement;
const elBtnUseGps = document.getElementById("btnUseGps")!;
const elBtnRefresh = document.getElementById("btnRefresh")!;
const elLocationSummary = document.getElementById("locationSummary")!;
const elFreshnessSummary = document.getElementById("freshnessSummary")!;
const elCircadianPhaseBadge = document.getElementById("circadianPhaseBadge")!;
const elCircadianCountdown = document.getElementById("circadianCountdown")!;
const elCircadianGuidance = document.getElementById("circadianGuidance")!;
const elMetricMorningLight = document.getElementById("metricMorningLight")!;
const elMetricDeepWork = document.getElementById("metricDeepWork")!;
const elMetricCaffeine = document.getElementById("metricCaffeine")!;
const elMetricSolarLabel = document.getElementById("metricSolarLabel")!;
const elMetricSolar = document.getElementById("metricSolar")!;
const elCaffeineAnchorSelect = document.getElementById("caffeineAnchorSelect") as HTMLSelectElement;
const elPressureStatusBadge = document.getElementById("pressureStatusBadge")!;
const elPressureCurrent = document.getElementById("pressureCurrent")!;
const elPressureDeltas = document.getElementById("pressureDeltas")!;
const elAirAqi = document.getElementById("airAqi")!;
const elAirPm25 = document.getElementById("airPm25")!;
const elPressureCue = document.getElementById("pressureCue")!;
const elAirCue = document.getElementById("airCue")!;
const elBtnOpenBaroDetail = document.getElementById("btnOpenBaroDetail")!;
const elFocusModeBadge = document.getElementById("focusModeBadge")!;
const elFocusClock = document.getElementById("focusClock")!;
const elFocusTodaySummary = document.getElementById("focusTodaySummary")!;
const elFocusStatusBadge = document.getElementById("focusStatusBadge")!;
const elBtnTimerToggle = document.getElementById("btnTimerToggle")!;
const elBtnSkipBreak = document.getElementById("btnSkipBreak") as HTMLButtonElement;
const elBtnTimerReset = document.getElementById("btnTimerReset")!;
const elBreathePhaseBadge = document.getElementById("breathePhaseBadge")!;
const elBreatheClock = document.getElementById("breatheClock")!;
const elBreatheCycleSummary = document.getElementById("breatheCycleSummary")!;
const elBreatheStatusBadge = document.getElementById("breatheStatusBadge")!;
const elBreatheCueText = document.getElementById("breatheCueText")!;
const elBtnBreatheToggle = document.getElementById("btnBreatheToggle")!;
const elBtnBreatheReset = document.getElementById("btnBreatheReset")!;
const elStreakBadge = document.getElementById("streakBadge")!;
const elCheckinCount = document.getElementById("checkinCount")!;
const elWaterCountBadge = document.getElementById("waterCountBadge")!;
const elWaterProgressFill = document.getElementById("waterProgressFill")!;
const elBtnWaterMinus = document.getElementById("btnWaterMinus")!;
const elBtnWaterPlus = document.getElementById("btnWaterPlus")!;
const elWaterGoalSelect = document.getElementById("waterGoalSelect") as HTMLSelectElement;
const elHydrationHint = document.getElementById("hydrationHint")!;
const elCoffeeCountBadge = document.getElementById("coffeeCountBadge")!;
const elBtnCoffeeMinus = document.getElementById("btnCoffeeMinus")!;
const elBtnCoffeePlus = document.getElementById("btnCoffeePlus")!;
const elCaffeineHint = document.getElementById("caffeineHint")!;
const elChkAutoPause = document.getElementById("chkAutoPause") as HTMLInputElement;
const elChkImuOptIn = document.getElementById("chkImuOptIn") as HTMLInputElement;
const elBtnPreviewEyeRest = document.getElementById("btnPreviewEyeRest")!;
const elAttributionFooter = document.getElementById("attributionFooter")!;
const elDisclaimerFooter = document.getElementById("disclaimerFooter")!;
const elLogSummary = document.getElementById("logSummary")!;
const elEventLog = document.getElementById("eventLog")!;

function setIconLabel(el: Element, svgHtml: string, text: string): void {
  el.innerHTML = svgHtml;
  const span = document.createElement("span");
  span.textContent = text;
  el.appendChild(span);
}

function getSystemPrefersDark(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)").matches
    : false;
}

function isThemePref(val: string | null): val is ThemePref {
  return val === "auto" || val === "light" || val === "dark";
}

function resolveEffectiveTheme(pref: ThemePref): "light" | "dark" {
  return pref === "dark" || (pref === "auto" && getSystemPrefersDark()) ? "dark" : "light";
}

function nextThemePref(current: ThemePref, systemDark: boolean): ThemePref {
  if (current === "auto") return systemDark ? "light" : "dark";
  const opposite: ThemePref = systemDark ? "light" : "dark";
  if (current === opposite) return systemDark ? "dark" : "light";
  return "auto";
}

function updateThemeToggleButton(): void {
  const t = getStrings(prefs.language);
  const activePref = themeQueryOverride ?? themePref;
  const label =
    activePref === "light"
      ? t.uiThemeLight
      : activePref === "dark"
        ? t.uiThemeDark
        : t.uiThemeAuto;
  elBtnThemeToggle.innerHTML =
    activePref === "light"
      ? ICONS.themeLight
      : activePref === "dark"
        ? ICONS.themeDark
        : ICONS.themeAuto;
  elBtnThemeToggle.setAttribute("aria-label", label);
  elBtnThemeToggle.title = label;
}

function applyTheme(pref: ThemePref, persist: boolean): void {
  const effective = resolveEffectiveTheme(pref);
  document.documentElement.dataset.theme = effective;
  document.documentElement.dataset.themePref = pref;
  if (elMetaThemeColor) {
    elMetaThemeColor.setAttribute("content", effective === "dark" ? "#090A0C" : "#F2F1EC");
  }
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // ignore restricted storage
    }
  }
  updateThemeToggleButton();
}

function initTheme(): void {
  try {
    const q = new URLSearchParams(window.location.search).get("theme");
    if (isThemePref(q)) {
      themeQueryOverride = q;
    }
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemePref(saved)) {
      themePref = saved;
    }
  } catch {
    themePref = "auto";
  }
  applyTheme(themeQueryOverride ?? themePref, false);

  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (!themeQueryOverride && themePref === "auto") {
        applyTheme("auto", false);
      }
    };
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
    }
  }
}

function handleCycleTheme(): void {
  const current = themeQueryOverride ?? themePref;
  themeQueryOverride = null;
  themePref = nextThemePref(current, getSystemPrefersDark());
  applyTheme(themePref, true);
  log(`Theme preference -> ${themePref}`);
}

function log(msg: string): void {
  const ts = new Date().toTimeString().slice(0, 8);
  logLines.unshift(`[${ts}] ${msg}`);
  if (logLines.length > MAX_LOG_LINES) logLines.length = MAX_LOG_LINES;
  elEventLog.textContent = logLines.join("\n");
}

function isBreathe60Running(): boolean {
  return breathe60.status === "running";
}

function activeOverlayMode(): HudOverlayMode {
  if (postureCue.phase === "resting") return "eyeRest";
  if (baroDetailOpen) return "baroDetail";
  return prefs.viewMode === "card" ? "card" : "none";
}

function flashBanner(message: string, durationMs = 2400): void {
  statusBanner = message;
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    statusBanner = "";
    renderAll();
  }, durationMs);
  renderAll();
}

/**
 * Opt-in 1Hz IMU is strictly active ONLY during an active Focus session while wearing G2.
 * Automatically stopped during Break, active 60s Breathe, Pause, Idle, Off-head, or Exit.
 */
function syncImuLifecycle(): void {
  const shouldRunImu =
    prefs.imuPostureCueEnabled &&
    focusTimer.status === "running" &&
    focusTimer.sessionMode === "focus" &&
    !isBreathe60Running() &&
    isWearing;
  void hudController.setImuEnabled(shouldRunImu);
}

function getCurrentCircadian(nowMs = appNowMs()): CircadianSnapshot | null {
  const cache = getMatchingCache();
  if (!cache) return null;
  const forecast =
    qaCloudCoverOverride !== null
      ? { ...cache.forecast, cloudCoverPct: qaCloudCoverOverride }
      : cache.forecast;
  return computeCircadianSnapshot(forecast, nowMs, prefs);
}

function pauseBreatheIfLeaving(nextPage: HudPage): void {
  if (prefs.activePage === 2 && nextPage !== 2 && breathe60.status === "running") {
    breathe60 = togglePauseBreathe60(breathe60, appNowMs());
    log("Paused 60s breathing timer on leaving Page 3/4.");
  }
}

function setPage(nextPage: HudPage): void {
  const enteringPage4 = prefs.activePage !== 3 && nextPage === 3;
  pauseBreatheIfLeaving(nextPage);
  baroDetailOpen = false;
  if (postureCue.phase === "resting") postureCue = dismissEyeRest(postureCue, appNowMs());
  if (enteringPage4) {
    selectedActionRow = 0;
  }
  prefs = { ...prefs, viewMode: "expanded", activePage: nextPage };
  savePreferences(prefs);
  syncImuLifecycle();
  renderAll();
}

function openBaroDetail(): void {
  pauseBreatheIfLeaving(0);
  if (postureCue.phase === "resting") postureCue = dismissEyeRest(postureCue, appNowMs());
  prefs = { ...prefs, viewMode: "expanded", activePage: 0 };
  savePreferences(prefs);
  baroDetailOpen = true;
  renderAll();
}

function closeBaroDetail(): void {
  if (!baroDetailOpen) return;
  baroDetailOpen = false;
  renderAll();
}

function toggleViewMode(): void {
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, appNowMs());
  } else if (baroDetailOpen) {
    baroDetailOpen = false;
  } else {
    if (prefs.viewMode !== "card" && breathe60.status === "running") {
      breathe60 = togglePauseBreathe60(breathe60, appNowMs());
    }
    prefs = { ...prefs, viewMode: prefs.viewMode === "card" ? "expanded" : "card" };
    savePreferences(prefs);
  }
  syncImuLifecycle();
  renderAll();
}

function handleToggleBreathe60(): void {
  const now = appNowMs();
  breathe60 = togglePauseBreathe60(breathe60, now);
  syncImuLifecycle();
  log(`60s breathing -> ${breathe60.status}`);
  renderAll();
}

function handleResetBreathe60(): void {
  breathe60 = stopBreathe60();
  syncImuLifecycle();
  const t = getStrings(prefs.language);
  log("Reset 60s breathing session to 01:00.");
  flashBanner(`${t.btnReset} (01:00)`);
}

function handleDoubleTapAction(): void {
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, appNowMs());
    renderAll();
    return;
  }
  if (baroDetailOpen) {
    closeBaroDetail();
    return;
  }
  if (prefs.viewMode === "card") {
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  // Root screen (Pages 1/4, 2/4, 3/4, 4/4): MUST stop IMU and invoke shutDownPageContainer(1)
  if (breathe60.status === "running") {
    breathe60 = togglePauseBreathe60(breathe60, appNowMs());
  }
  if (!hudController.isConnected) {
    flashBanner(getStrings(prefs.language).bannerExitPreview, 2200);
  }
  void hudController.requestSystemExitConfirm();
}

function handleLongPressAction(_source?: EventSourceType): void {
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, appNowMs());
    renderAll();
    return;
  }
  if (baroDetailOpen) {
    closeBaroDetail();
    return;
  }
  if (prefs.viewMode === "card") {
    handleToggleFocusTimer();
    return;
  }
  // Page 1/4 (Condition): Long-press triggers manual forecast/AQI refresh
  if (prefs.activePage === 0) {
    void refreshEnvironment(true);
    return;
  }
  // Page 2/4 (Focus & Break): Context-aware Reset (when active/paused/break) OR Preset Cycle (when idle)
  if (prefs.activePage === 1) {
    if (focusTimer.status === "idle" && focusTimer.sessionMode === "focus") {
      handleCyclePreset();
    } else {
      handleResetFocusTimer();
    }
    return;
  }
  // Page 3/4 (60s Breathing): Long-press resets breathing session cleanly to 01:00
  if (prefs.activePage === 2) {
    handleResetBreathe60();
    return;
  }
  // Page 4/4 (Daily Actions): Long-press explicitly cancels/undoes the highlighted row
  handlePage4LongPressUndo(selectedActionRow);
}

function handleLongPressReleaseAction(_source?: EventSourceType): void {
  // v0.3.0 uses a standalone 60s countdown pacer (stays open until finished or explicitly exited)
}

function toggleCheckIn(item: CheckInItemKey): void {
  const todayKey = toLocalDateKey(appNowMs());
  checkInStore = toggleCheckInItem(checkInStore, todayKey, item);
  saveCheckInStore(checkInStore);
  const t = getStrings(prefs.language);
  const label =
    item === "morningDaylight"
      ? t.hudConstNode1
      : item === "caffeineCutoff"
        ? t.hudConstNode2
        : t.hudConstNode3;
  const done = getTodayEntry(checkInStore, todayKey)[item];
  flashBanner(`${label}: ${done ? "OK" : "--"}`);
}

function cancelCheckIn(item: CheckInItemKey): void {
  const todayKey = toLocalDateKey(appNowMs());
  const prev = getTodayEntry(checkInStore, todayKey)[item];
  if (!prev) {
    // Explicit uncheck-only: safe no-op when already unchecked (never checks on long-press)
    return;
  }
  checkInStore = setCheckInItem(checkInStore, todayKey, item, false);
  saveCheckInStore(checkInStore);
  const t = getStrings(prefs.language);
  const label =
    item === "morningDaylight"
      ? t.hudConstNode1
      : item === "caffeineCutoff"
        ? t.hudConstNode2
        : t.hudConstNode3;
  flashBanner(`${label}: --`);
}

function handleAdjustWater(delta: number): void {
  const todayKey = toLocalDateKey(appNowMs());
  checkInStore = adjustWaterCups(checkInStore, todayKey, delta);
  saveCheckInStore(checkInStore);
  const cups = getTodayEntry(checkInStore, todayKey).waterCups;
  const cache = getMatchingCache();
  const weather = cache ? computeEverydayWeatherSnapshot(cache.forecast) : null;
  const { effectiveGoal } = getEffectiveWaterGoal(prefs.waterGoalCups, weather?.humidityPct);
  const t = getStrings(prefs.language);
  flashBanner(`${t.hudWaterShort}: ${cups}/${effectiveGoal}`);
}

function handleLogCoffee(): void {
  const now = appNowMs();
  const todayKey = toLocalDateKey(now);
  const circ = getCurrentCircadian(now);
  const pastCutoff = Boolean(circ?.isPastCaffeineCutoff);
  checkInStore = logCaffeineCup(checkInStore, todayKey, pastCutoff);
  saveCheckInStore(checkInStore);
  const entry = getTodayEntry(checkInStore, todayKey);
  const t = getStrings(prefs.language);
  flashBanner(
    pastCutoff
      ? `${t.hudCoffeeShort}: ${entry.caffeineCups} (${t.hudCafPast})`
      : `${t.hudCoffeeShort}: ${entry.caffeineCups}`
  );
}

function handleDecrementCoffee(): void {
  const todayKey = toLocalDateKey(appNowMs());
  checkInStore = decrementCaffeineCup(checkInStore, todayKey);
  saveCheckInStore(checkInStore);
  const entry = getTodayEntry(checkInStore, todayKey);
  const t = getStrings(prefs.language);
  flashBanner(`${t.hudCoffeeShort}: ${entry.caffeineCups}`);
}

function handlePage4TapAction(index: number): void {
  const row = Math.max(0, Math.min(4, Math.floor(index)));
  selectedActionRow = row;
  switch (row) {
    case 0:
      toggleCheckIn("morningDaylight");
      break;
    case 1:
      toggleCheckIn("caffeineCutoff");
      break;
    case 2:
      toggleCheckIn("focusBlock");
      break;
    case 3:
      handleAdjustWater(1);
      break;
    case 4:
      handleLogCoffee();
      break;
    default:
      break;
  }
}

function handlePage4LongPressUndo(index: number): void {
  const row = Math.max(0, Math.min(4, Math.floor(index)));
  selectedActionRow = row;
  switch (row) {
    case 0:
      cancelCheckIn("morningDaylight");
      break;
    case 1:
      cancelCheckIn("caffeineCutoff");
      break;
    case 2:
      cancelCheckIn("focusBlock");
      break;
    case 3:
      handleAdjustWater(-1);
      break;
    case 4:
      handleDecrementCoffee();
      break;
    default:
      break;
  }
}

function handleScrollNext(): void {
  if (postureCue.phase === "resting") return;
  if (baroDetailOpen) {
    closeBaroDetail();
    return;
  }
  if (prefs.viewMode === "card") {
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  if (prefs.activePage === 3) {
    if (selectedActionRow < 4) {
      selectedActionRow += 1;
      renderAll();
    } else {
      setPage(0);
    }
    return;
  }
  setPage(((prefs.activePage + 1) % 4) as HudPage);
}

function handleScrollPrev(): void {
  if (postureCue.phase === "resting") return;
  if (baroDetailOpen) {
    closeBaroDetail();
    return;
  }
  if (prefs.viewMode === "card") {
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  if (prefs.activePage === 3) {
    if (selectedActionRow > 0) {
      selectedActionRow -= 1;
      renderAll();
    } else {
      setPage(2);
    }
    return;
  }
  setPage(((prefs.activePage + 3) % 4) as HudPage);
}

function handleToggleFocusTimer(): void {
  const now = appNowMs();
  const prevStatus = focusTimer.status;
  focusTimer = toggleStartPauseTimer(focusTimer, now);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  const t = getStrings(prefs.language);
  const brk = getBreakMinutesForPreset(focusTimer.presetMinutes);
  const modeLabel =
    focusTimer.sessionMode === "break"
      ? `${t.hudBreakModeShort} ${formatMinutes(brk, prefs.language)}`
      : `${t.hudFocusModeShort} ${formatMinutes(focusTimer.presetMinutes, prefs.language)}`;
  flashBanner(
    focusTimer.status === "running"
      ? prevStatus === "paused"
        ? `${modeLabel} (${t.btnResumeFocus})`
        : modeLabel
      : `${modeLabel} (${t.btnPauseFocus})`
  );
}

function handleSkipBreak(): void {
  if (focusTimer.sessionMode !== "break") return;
  focusTimer = skipBreak(focusTimer);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  const t = getStrings(prefs.language);
  flashBanner(`${t.hudFocusModeShort} ${formatMinutes(focusTimer.presetMinutes, prefs.language)}`);
}

function handleResetFocusTimer(): void {
  focusTimer = resetTimer(focusTimer);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  const t = getStrings(prefs.language);
  flashBanner(`${t.btnReset} (${formatMinutes(focusTimer.presetMinutes, prefs.language)})`);
}

function handleSelectPreset(preset: FocusPresetMinutes): void {
  focusTimer = selectTimerPreset(focusTimer, preset);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  const brk = getBreakMinutesForPreset(preset);
  flashBanner(formatPresetCycle(preset, brk, prefs.language));
}

function handleCyclePreset(): void {
  focusTimer = cycleTimerPreset(focusTimer);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  const brk = getBreakMinutesForPreset(focusTimer.presetMinutes);
  flashBanner(formatPresetCycle(focusTimer.presetMinutes, brk, prefs.language));
}

function onFocusBlockCompleted(nowMs: number): void {
  const todayKey = toLocalDateKey(nowMs);
  checkInStore = setCheckInItem(checkInStore, todayKey, "focusBlock", true);
  saveCheckInStore(checkInStore);
  syncImuLifecycle();
  const brk = getBreakMinutesForPreset(focusTimer.presetMinutes);
  const t = getStrings(prefs.language);
  log(`Focus block completed (${focusTimer.presetMinutes}m) -> auto-started ${brk}m break & marked Focus Block.`);
  flashBanner(t.hudAutoBreakLabel(brk), 3600);
}

function onBreakCompleted(): void {
  syncImuLifecycle();
  const t = getStrings(prefs.language);
  log(`Auto-break completed -> Focus ${focusTimer.presetMinutes}m ready.`);
  flashBanner(t.hudBreakDoneBanner(focusTimer.presetMinutes), 3200);
}

function reconcileTimersNow(): void {
  const now = appNowMs();
  const res = reconcileTimer(focusTimer, now);
  if (res.state !== focusTimer) {
    focusTimer = res.state;
    saveFocusTimer(focusTimer);
    if (res.justCompleted) {
      onFocusBlockCompleted(now);
    }
    if (res.justCompletedBreak) {
      onBreakCompleted();
    }
  }

  if (breathe60.status === "running") {
    const prevStatus = breathe60.status;
    const nextBreathe = reconcileBreathe60(breathe60, now);
    if (nextBreathe !== breathe60) {
      breathe60 = nextBreathe;
      if (prevStatus === "running" && nextBreathe.status === "completed") {
        checkInStore = incrementBreatheCount(checkInStore, toLocalDateKey(now));
        saveCheckInStore(checkInStore);
        log("60s breathing pacer completed.");
      }
    }
  }

  const postureTick = tickPostureCue(postureCue, now);
  if (postureTick.completedRest) {
    postureCue = postureTick.state;
  }
}

function handleTapAction(): void {
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, appNowMs());
    renderAll();
    return;
  }
  if (baroDetailOpen) {
    closeBaroDetail();
    return;
  }
  if (prefs.viewMode === "card") {
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  if (prefs.activePage === 0) {
    openBaroDetail();
  } else if (prefs.activePage === 1) {
    handleToggleFocusTimer();
  } else if (prefs.activePage === 2) {
    handleToggleBreathe60();
  } else {
    handlePage4TapAction(selectedActionRow);
  }
}

const hudController = new EvenHudController({
  onNextPage: () => handleScrollNext(),
  onPrevPage: () => handleScrollPrev(),
  onTap: () => handleTapAction(),
  onListItemClick: (index) => handlePage4TapAction(index),
  onDoubleTap: () => handleDoubleTapAction(),
  onLongPress: (source) => handleLongPressAction(source),
  onLongPressRelease: (source) => handleLongPressReleaseAction(source),
  onMenuAction: (itemId) => {
    switch (itemId) {
      case MENU_IDS.TOGGLE_VIEW_MODE:
        toggleViewMode();
        break;
      case MENU_IDS.OPEN_PAGE_1:
        setPage(0);
        break;
      case MENU_IDS.OPEN_PAGE_2:
        setPage(1);
        break;
      case MENU_IDS.OPEN_PAGE_3:
        setPage(2);
        break;
      case MENU_IDS.OPEN_PAGE_4:
        setPage(3);
        break;
      case MENU_IDS.OPEN_BARO_DETAIL:
        openBaroDetail();
        break;
      case MENU_IDS.TOGGLE_TIMER:
        handleToggleFocusTimer();
        break;
      case MENU_IDS.NEXT_PRESET:
        handleCyclePreset();
        break;
      case MENU_IDS.SKIP_BREAK:
        handleSkipBreak();
        break;
      case MENU_IDS.RESET_TIMER:
        if (prefs.activePage === 2 && activeOverlayMode() === "none") {
          handleResetBreathe60();
        } else {
          handleResetFocusTimer();
        }
        break;
      case MENU_IDS.OPEN_BREATHE_60:
        setPage(2);
        break;
      case MENU_IDS.WATER_MINUS:
        handleAdjustWater(-1);
        break;
      case MENU_IDS.COFFEE_MINUS:
        handleDecrementCoffee();
        break;
      default:
        break;
    }
  },
  onForegroundEnter: () => {
    reconcileTimersNow();
    syncImuLifecycle();
    syncWidgetToBridge();
    if (!envCache || Date.now() - envCache.fetchedAtMs > STALE_CACHE_MS) {
      void refreshEnvironment(false);
    } else {
      renderAll();
    }
  },
  onWearingChange: (wearing) => {
    isWearing = wearing;
    const now = Date.now();
    const res = applyWearingStatusToTimer(focusTimer, wearing, prefs.autoPauseOnRemove, now);
    if (res.changed) {
      focusTimer = res.state;
      saveFocusTimer(focusTimer);
      log(`isWearing=${wearing} -> focus ${res.changed}`);
    }
    syncImuLifecycle();
    renderAll();
  },
  onLaunchSource: (source) => {
    log(`Launch source: ${source}`);
  },
  onImuSample: (sample) => {
    if (
      !prefs.imuPostureCueEnabled ||
      focusTimer.status !== "running" ||
      focusTimer.sessionMode !== "focus" ||
      isBreathe60Running()
    ) {
      return;
    }
    const now = Date.now();
    const res = stepPostureCueWithImu(postureCue, sample, now);
    postureCue = res.state;
    if (res.triggeredRest || res.completedRest) {
      log(res.triggeredRest ? "IMU 20-20-20 eye-rest triggered." : "IMU eye-rest completed.");
      renderAll();
    }
  },
  onLog: log,
  onBridgeStatusChange: (connected) => {
    const t = getStrings(prefs.language);
    elBridgeStatus.textContent = connected ? t.bridgeConnected : t.bridgePreview;
    elBridgeStatus.classList.toggle("ok", connected);
  },
});

function getMatchingCache(): CachedEnvironmentData | null {
  if (!envCache) return null;
  const activeKey = makeLocationKey(activeLocation.latitude, activeLocation.longitude);
  if (envCache.locationKey === activeKey) return envCache;
  return isOffline ? envCache : null;
}

/** Paint the 576x288 scaled optical HUD mirror in the Companion WebView (including clickable ListContainer). */
function renderCompanionOpticalMirror(frame: HudRenderFrame): void {
  elHudStage.innerHTML = "";
  const W = 576;
  const H = 288;

  for (const img of frame.imageBoxes) {
    const canvas = document.createElement("canvas");
    canvas.className = "hud-box-canvas";
    canvas.style.left = `${(img.xPosition / W) * 100}%`;
    canvas.style.top = `${(img.yPosition / H) * 100}%`;
    canvas.style.width = `${(img.width / W) * 100}%`;
    canvas.style.height = `${(img.height / H) * 100}%`;
    canvas.style.zIndex = String(img.zOrderIndex);
    renderOpticalTileToCompanionCanvas(canvas, img.graphic);
    elHudStage.appendChild(canvas);
  }

  for (const box of frame.textBoxes) {
    const div = document.createElement("div");
    const borderClass = box.borderWidth
      ? box.borderColor && box.borderColor >= 5
        ? " bordered border-hi"
        : box.borderColor && box.borderColor <= 3
          ? " bordered border-low"
          : " bordered"
      : "";
    div.className = `hud-box-text lum-${box.textColor}${borderClass}`;
    div.style.left = `${(box.xPosition / W) * 100}%`;
    div.style.top = `${(box.yPosition / H) * 100}%`;
    div.style.width = `${(box.width / W) * 100}%`;
    div.style.height = `${(box.height / H) * 100}%`;
    div.style.zIndex = String(box.zOrderIndex);
    div.textContent = box.content;
    elHudStage.appendChild(div);
  }

  for (const lb of frame.listBoxes) {
    const listWrap = document.createElement("div");
    listWrap.className = "hud-box-list";
    listWrap.style.left = `${(lb.xPosition / W) * 100}%`;
    listWrap.style.top = `${(lb.yPosition / H) * 100}%`;
    listWrap.style.width = `${(lb.width / W) * 100}%`;
    listWrap.style.height = `${(lb.height / H) * 100}%`;
    listWrap.style.zIndex = String(lb.zOrderIndex);

    lb.itemNames.forEach((label, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hud-list-row${idx === selectedActionRow ? " selected" : ""}`;
      btn.textContent = label;
      btn.onclick = () => handlePage4TapAction(idx);
      listWrap.appendChild(btn);
    });
    elHudStage.appendChild(listWrap);
  }
}

function syncWidgetToBridge(): void {
  const widgetLang = resolveWidgetBridgeLanguage(prefs);
  void hudController.syncWidgetBridgeStorage({
    [STORAGE_KEYS.language]: widgetLang,
    [STORAGE_KEYS.widgetCityId]: activeLocation.source === "preset" ? activeLocation.presetId : "",
    [STORAGE_KEYS.widgetLat]: activeLocation.latitude.toFixed(4),
    [STORAGE_KEYS.widgetLon]: activeLocation.longitude.toFixed(4),
  });
}

function selectPresetCity(cityId: string): void {
  const preset = findCityPreset(cityId);
  activeLocation = presetToLocation(preset);
  elCitySelect.value = preset.id;
  syncCityQuickRailActive();
  saveLocation(activeLocation, undefined, prefs.language);
  syncWidgetToBridge();
  log(`Switched to preset city: ${preset.name}`);
  void refreshEnvironment(true);
}

function syncCityQuickRailActive(): void {
  const activePresetId = activeLocation.source === "preset" ? activeLocation.presetId : "";
  elCityQuickRail.querySelectorAll<HTMLButtonElement>(".city-chip").forEach((btn) => {
    const isActive = btn.dataset.cityId === activePresetId;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function populateCityOptions(): void {
  elCitySelect.innerHTML = "";
  elCityQuickRail.innerHTML = "";
  for (const city of CITY_PRESETS) {
    const opt = document.createElement("option");
    opt.value = city.id;
    opt.textContent = getLocalizedCityOptionLabel(city, prefs.language);
    elCitySelect.appendChild(opt);

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "city-chip";
    chip.dataset.cityId = city.id;
    chip.textContent = getLocalizedCityName(city.id, prefs.language);
    chip.onclick = () => selectPresetCity(city.id);
    elCityQuickRail.appendChild(chip);
  }
  elCitySelect.value = activeLocation.presetId;
  syncCityQuickRailActive();
}

function applyStaticLocalization(): void {
  const t = getStrings(prefs.language);
  document.documentElement.lang = prefs.language;
  populateCityOptions();
  updateThemeToggleButton();
  elAppTitle.textContent = t.appTitle;
  elAppSubtitle.textContent = t.appSubtitle;
  elBridgeStatus.textContent = hudController.isConnected ? t.bridgeConnected : t.bridgePreview;
  elHudMirrorLabel.textContent = t.hudMirrorLabel;
  setIconLabel(elControlsDetailsSummary, ICONS.chevron, t.controlsDetailsSummary);
  elControlsLabel.textContent = t.controlsLabel;
  setIconLabel(elBtnPrevPage, ICONS.up, t.btnPrev);
  setIconLabel(elBtnTapAction, ICONS.tap, t.btnTap);
  setIconLabel(elBtnHoldAction, ICONS.hold, t.btnHoldR);
  setIconLabel(elBtnNextPage, ICONS.down, t.btnNext);
  elLabelLocation.textContent = t.labelLocation;
  elLabelLanguage.textContent = t.labelLanguage;
  elCityQuickRail.setAttribute("aria-label", t.uiQuickCitiesAria);
  setIconLabel(elBtnUseGps, ICONS.gps, t.btnUseGps);
  elBtnRefresh.innerHTML = `${ICONS.refresh}<span class="sr-only"></span>`;
  const refreshSr = elBtnRefresh.querySelector(".sr-only");
  if (refreshSr) refreshSr.textContent = t.btnRefresh;
  elBtnRefresh.setAttribute("aria-label", t.btnRefresh);
  elBtnRefresh.title = t.btnRefresh;
  setIconLabel(document.getElementById("tabPage0")!, ICONS.tabLight, t.tabCondition);
  setIconLabel(document.getElementById("tabPage1")!, ICONS.tabFocus, t.tabFocusBreak);
  setIconLabel(document.getElementById("tabPage2")!, ICONS.tabBreathe, t.tabBreathe);
  setIconLabel(document.getElementById("tabPage3")!, ICONS.tabLog, t.tabActions);
  document.getElementById("cardConditionTitle")!.textContent = t.cardConditionTitle;
  document.getElementById("cardBaroDetailTitle")!.textContent = t.cardBaroDetailTitle;
  document.getElementById("cardFocusTitle")!.textContent = t.cardFocusTitle;
  document.getElementById("cardBreatheTitle")!.textContent = t.cardBreatheTitle;
  document.getElementById("cardActionsTitle")!.textContent = t.cardActionsTitle;
  setIconLabel(elBtnOpenBaroDetail, ICONS.trend, t.btnOpenBaroDetail);
  elBtnSkipBreak.textContent = t.btnSkipBreak;
  elBtnBreatheReset.textContent = t.btnReset;
  elBreatheCueText.textContent = t.hudBreatheCalmCue;
  document.getElementById("dtMorningLight")!.textContent = t.companionHiLoRainLabel;
  document.getElementById("dtDeepWork")!.textContent = t.companionHumidityLabel;
  document.getElementById("dtCaffeine")!.textContent = t.companionUvWindLabel;
  document.getElementById("caffeineAnchorLabel")!.textContent = t.caffeineAnchorLabel;
  document.getElementById("caffeineAnchorNote")!.textContent = t.caffeineAnchorNote;
  document.getElementById("optSunset3")!.textContent = t.caffeineOptSunset3;
  document.getElementById("optSunset2")!.textContent = t.caffeineOptSunset2;
  document.getElementById("optSunset4")!.textContent = t.caffeineOptSunset4;
  document.getElementById("optBed22")!.textContent = t.caffeineOptBed22;
  document.getElementById("optBed23")!.textContent = t.caffeineOptBed23;
  document.getElementById("optBed24")!.textContent = t.caffeineOptBed24;
  document.getElementById("labelSurfacePressure")!.textContent = t.labelSurfacePressure;
  document.getElementById("labelUsAqi")!.textContent = t.labelUsAqi;
  document.getElementById("disclaimerInline")!.textContent = t.disclaimerInline;
  elBtnTimerReset.textContent = t.btnReset;
  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    const val = Number(btn.dataset.preset) as FocusPresetMinutes;
    if (val === 25 || val === 50 || val === 90) {
      btn.textContent = formatPresetCycle(val, getBreakMinutesForPreset(val), prefs.language);
    }
  });
  document.getElementById("dailyRhythmHeader")!.textContent = t.dailyRhythmHeader;
  document.getElementById("chkDaylightText")!.textContent = t.chkDaylightFull;
  document.getElementById("chkCaffeineText")!.textContent = t.chkCaffeineFull;
  document.getElementById("chkFocusText")!.textContent = t.chkFocusFull;
  document.getElementById("checkinFocusHint")!.textContent = t.checkinFocusHint;
  const elHydrationTitle = document.getElementById("hydrationTitle")!;
  elHydrationTitle.classList.add("label-with-icon");
  setIconLabel(elHydrationTitle, ICONS.waterDrop, t.hydrationTitle);
  document.getElementById("hydrationGoalLabel")!.textContent = t.hydrationGoalLabel;
  const elCaffeineTitle = document.getElementById("caffeineTitle")!;
  elCaffeineTitle.classList.add("label-with-icon");
  setIconLabel(elCaffeineTitle, ICONS.coffeeCup, t.caffeineTitle);
  const elHardwareSectionTitle = document.getElementById("hardwareSectionTitle")!;
  elHardwareSectionTitle.classList.add("label-with-icon");
  setIconLabel(elHardwareSectionTitle, ICONS.sliders, t.hardwareSectionTitle);
  document.getElementById("toggleAutoPauseLabel")!.textContent = t.toggleAutoPauseLabel;
  document.getElementById("toggleAutoPauseHint")!.textContent = t.toggleAutoPauseHint;
  document.getElementById("toggleImuLabel")!.textContent = t.toggleImuLabel;
  document.getElementById("toggleImuHint")!.textContent = t.toggleImuHint;
  elBtnPreviewEyeRest.textContent = t.btnPreviewEyeRest;
  elAttributionFooter.innerHTML = t.attributionHtml;
  elAttributionFooter.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]').forEach((a) => {
    const raw = (a.textContent ?? "").trim();
    const match = /^(.*\s)?(\S+)$/.exec(raw);
    const prefix = match?.[1] ?? "";
    const tail = match?.[2] ?? raw;
    a.textContent = prefix;
    const wrap = document.createElement("span");
    wrap.className = "ext-tail";
    const textSpan = document.createElement("span");
    textSpan.className = "ext-tail-text";
    textSpan.textContent = tail;
    wrap.appendChild(textSpan);
    wrap.insertAdjacentHTML("beforeend", ICONS.external);
    a.appendChild(wrap);
  });
  elDisclaimerFooter.innerHTML = t.disclaimerFooterHtml;
  setIconLabel(elLogSummary, ICONS.chevron, t.logSummary);
}

function renderAll(): void {
  const nowMs = appNowMs();
  const realNowMs = Date.now();
  const t = getStrings(prefs.language);
  const overlay = activeOverlayMode();
  const cache = getMatchingCache();
  const effectiveForecast =
    cache && qaCloudCoverOverride !== null
      ? { ...cache.forecast, cloudCoverPct: qaCloudCoverOverride }
      : cache?.forecast ?? null;
  const circadian = effectiveForecast ? computeCircadianSnapshot(effectiveForecast, nowMs, prefs) : null;
  const barometric = effectiveForecast ? computeBarometricSnapshot(effectiveForecast) : null;
  const weather = effectiveForecast ? computeEverydayWeatherSnapshot(effectiveForecast) : null;
  const airQuality = cache ? computeAirQualitySnapshot(cache.airQuality) : null;
  const { effectiveGoal: effectiveWaterGoal, dryBonus: isDryAir } = getEffectiveWaterGoal(
    prefs.waterGoalCups,
    weather?.humidityPct
  );

  // 1. Build & push Even G2 optical HUD frame
  const frame = buildHudRenderFrame({
    nowMs,
    language: prefs.language,
    location: activeLocation,
    page: prefs.activePage,
    overlay,
    circadian,
    barometric,
    airQuality,
    weather,
    focusTimer,
    checkInStore,
    waterGoalCups: prefs.waterGoalCups,
    breathe60,
    postureCue,
    imuActive: hudController.isImuRunning,
    isWearing,
    fetchedAtMs: cache?.fetchedAtMs ?? null,
    isOffline,
    statusBanner,
    selectedActionRow,
  });

  if (frame.frameSignature !== lastMirrorSignature) {
    lastMirrorSignature = frame.frameSignature;
    renderCompanionOpticalMirror(frame);
    hudController.render(frame);
  }

  setIconLabel(
    elBtnViewMode,
    ICONS.glassesCard,
    overlay !== "none" ? t.btnExpandedView : t.btnCardView
  );
  setIconLabel(
    elBtnDoubleTap,
    ICONS.doubleTap,
    overlay !== "none" ? t.btnDoubleBack : t.btnDoubleExit
  );
  elBtnRefresh.classList.toggle("is-fetching", isFetching);
  elBridgeStatus.classList.toggle("ok", hudController.isConnected);
  elBridgeStatus.classList.toggle("offline", !hudController.isConnected && isOffline);
  elHudModeBadge.textContent =
    overlay === "eyeRest"
      ? t.hudModeEyeRest
      : overlay === "baroDetail"
        ? t.hudModeBaroDetail
        : overlay === "card"
          ? t.hudModeCard
          : t.hudModeExpanded(prefs.activePage + 1);

  for (let p = 0; p < 4; p++) {
    const isActive = prefs.activePage === p;
    const tab = document.getElementById(`tabPage${p}`);
    if (tab) {
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    }
    const card = document.getElementById(`cardPage${p}`);
    if (card) {
      card.classList.toggle("active-card", isActive);
      card.hidden = !isActive;
    }
  }
  syncCityQuickRailActive();

  const sourceLabel =
    activeLocation.source === "bridge"
      ? t.sourceBridgeGps
      : activeLocation.source === "geolocation"
        ? t.sourceGps
        : t.sourcePreset;
  const localizedLocName = getLocalizedLocationLabel(activeLocation, prefs.language, t.gpsCurrentLabel);
  const isCjkLang = prefs.language === "ja" || prefs.language === "zh" || prefs.language === "ko";
  const fullLocationLabel = isCjkLang
    ? `${localizedLocName}（${sourceLabel}）`
    : `${localizedLocName} (${sourceLabel})`;
  elLocationSummary.textContent =
    activeLocation.source === "preset" ? localizedLocName : fullLocationLabel;
  elLocationSummary.title = fullLocationLabel;

  if (isFetching) {
    elFreshnessSummary.textContent = t.syncRefreshing;
  } else if (cache) {
    const ageMin = Math.max(0, Math.round((realNowMs - cache.fetchedAtMs) / 60_000));
    elFreshnessSummary.textContent = isOffline
      ? t.syncOfflineCached(ageMin)
      : ageMin === 0
        ? t.syncJustNow
        : t.syncMinsAgo(ageMin);
  } else {
    elFreshnessSummary.textContent = isOffline ? t.syncOfflineEmpty : t.syncWaiting;
  }

  // Card 1: Everyday Weather, Body-Comfort, 12h Forecast & Daylight
  const utcOff = weather?.utcOffsetSeconds ?? circadian?.utcOffsetSeconds;
  const airVerdict = airQuality?.verdict ?? "UNAVAILABLE";
  if (weather || circadian) {
    const condText = weather ? t.weatherCondition[weather.condition] : "";
    const humWord = weather && weather.humidityTier !== "UNAVAILABLE" ? t.humidityComfort[weather.humidityTier] : "";
    elCircadianPhaseBadge.textContent =
      condText && humWord
        ? `${condText} · ${humWord}`
        : condText ||
          (circadian
            ? circadian.isPreSunrise
              ? t.companionPhasePreDawn
              : circadian.isPostSunsetWindDown
                ? t.companionPhasePostSunset
                : t.companionPhase[circadian.phase]
            : "--");
    elCircadianCountdown.textContent =
      weather && weather.tempC !== null
        ? `${weather.tempC}°C (${t.hudFeelsShort(`${weather.feelsLikeC ?? weather.tempC}°`)})`
        : circadian
          ? formatDurationHm(circadian.phaseCountdownMs, prefs.language)
          : "--";
    const firstRainHh =
      weather?.firstRainHourSec != null && typeof utcOff === "number"
        ? formatLocalClock(weather.firstRainHourSec * 1000, utcOff).slice(0, 2)
        : null;
    const isNight = Boolean(circadian && (circadian.isPreSunrise || circadian.isPostSunsetWindDown));
    const everydayTip = weather?.umbrellaNeeded
      ? t.hudActionUmbrella(firstRainHh)
      : airVerdict === "HIGH"
        ? t.hudActionAirHigh
        : airVerdict === "ELEVATED"
          ? t.hudActionAirElevated
          : barometric?.status === "DROP_ALERT" || barometric?.status === "WATCH"
            ? t.hudActionBaroDrop
            : weather?.isDryAir
              ? t.hudActionDryAir
              : !isNight && (weather?.uvTier === "HIGH" || weather?.uvTier === "VERY_HIGH")
                ? t.hudActionHighUv
                : isNight
                  ? t.hudActionEvening
                  : t.hudActionComfort;
    elCircadianGuidance.textContent = everydayTip;

    const hiLoPart =
      weather && weather.todayMaxC !== null && weather.todayMinC !== null
        ? `${weather.todayMaxC}° / ${weather.todayMinC}°`
        : "-- / --";
    const mobPrecipPct =
      weather && (weather.precipProbNowPct !== null || weather.precipProbMax12hPct !== null)
        ? weather.precipProbNowPct !== null && weather.precipProbMax12hPct !== null
          ? Math.max(weather.precipProbNowPct, weather.precipProbMax12hPct)
          : weather.precipProbMax12hPct ?? weather.precipProbNowPct
        : null;
    const rainPart = weather ? t.hudRainShort(mobPrecipPct, weather.umbrellaNeeded) : "--";
    elMetricMorningLight.textContent = "";
    const rainParenMatch = /^(.*?)(\s*\([^)]+\))$/.exec(rainPart);
    if (rainParenMatch) {
      elMetricMorningLight.appendChild(document.createTextNode(`${hiLoPart} · ${rainParenMatch[1]} `));
      const noWrapSpan = document.createElement("span");
      noWrapSpan.className = "nowrap";
      noWrapSpan.textContent = rainParenMatch[2].trim();
      elMetricMorningLight.appendChild(noWrapSpan);
    } else {
      elMetricMorningLight.textContent = `${hiLoPart} · ${rainPart}`;
    }

    elMetricDeepWork.textContent =
      weather && weather.humidityPct !== null
        ? `${weather.humidityPct}% (${t.humidityComfort[weather.humidityTier]})`
        : "--";

    elMetricCaffeine.textContent = weather
      ? t.hudUvWindShort(t.uvTierLabel[weather.uvTier], t.windTierLabel[weather.windTier])
      : "--";

    if (circadian) {
      const cutoffClock = formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds);
      document.getElementById("chkCaffeineText")!.textContent = t.chkCaffeineWithTime(cutoffClock);
      elMetricSolarLabel.textContent =
        circadian.solarEventLabel === "Sunset" ? t.metricSunset : t.metricNextSunrise;
      const solarClock =
        circadian.solarEventLabel === "Sunset"
          ? formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds)
          : formatLocalClock(circadian.nextSunriseMs, circadian.utcOffsetSeconds);
      elMetricSolar.textContent = `${solarClock} (${formatDurationHm(circadian.solarCountdownMs, prefs.language)})`;
    }
  } else {
    elCircadianPhaseBadge.textContent = isOffline ? t.badgeOffline : t.badgeSyncing;
    elCircadianCountdown.textContent = "--";
    elCircadianGuidance.textContent = t.syncWaiting;
  }

  // Render compact 12h forecast strip (Now, +3h, +6h, +9h, +12h) inside cardPage0
  const elForecastStrip = document.querySelector<HTMLElement>(".forecast-12h-strip");
  if (elForecastStrip) {
    elForecastStrip.setAttribute("aria-label", t.companionForecast12hTitle);
    const pts = weather?.hourly12h ?? [];
    if (pts.length > 0 && typeof utcOff === "number") {
      const cols = [0, 3, 6, 9, 12]
        .map((off) => pts.find((p) => p.offsetHours === off))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      elForecastStrip.innerHTML = "";
      for (const pt of cols) {
        const cell = document.createElement("div");
        cell.className = "fc-cell";
        const hrEl = document.createElement("span");
        hrEl.className = "fc-hr";
        hrEl.textContent =
          pt.offsetHours === 0
            ? t.hudForecastNow
            : t.hudForecastHourLabel(formatLocalClock(pt.timeSec * 1000, utcOff).slice(0, 2));
        const tmpEl = document.createElement("strong");
        tmpEl.className = "fc-temp";
        tmpEl.textContent = pt.tempC !== null ? `${pt.tempC}°` : "--";
        const rainEl = document.createElement("span");
        rainEl.className = "fc-rain" + ((pt.precipProbPct ?? 0) >= 40 ? " rain-hi" : "");
        rainEl.textContent = pt.precipProbPct !== null ? `${pt.precipProbPct}%` : "--";
        cell.append(hrEl, tmpEl, rainEl);
        elForecastStrip.appendChild(cell);
      }
      elForecastStrip.hidden = false;
    } else {
      elForecastStrip.hidden = true;
    }
  }

  if (barometric) {
    elPressureStatusBadge.textContent = t.companionPressureStatus[barometric.status];
    elPressureStatusBadge.className =
      "badge " +
      (barometric.status === "DROP_ALERT"
        ? "danger"
        : barometric.status === "WATCH"
          ? "warn"
          : barometric.status === "STABLE" || barometric.status === "RISING"
            ? "ok"
            : "");
    elPressureCurrent.textContent =
      barometric.currentHpa !== null ? `${Math.round(barometric.currentHpa)} hPa` : "-- hPa";
    const [d3Part, d6Part] = t.companionPressureDeltaParts(
      formatSignedDelta(barometric.delta3h),
      formatSignedDelta(barometric.delta6h)
    );
    elPressureDeltas.innerHTML = "";
    const s3 = document.createElement("span");
    s3.className = "nowrap";
    s3.textContent = d3Part;
    const s6 = document.createElement("span");
    s6.className = "nowrap";
    s6.textContent = d6Part;
    elPressureDeltas.append(s3, s6);
    elPressureCue.textContent = t.hudPressureCue[barometric.status];
  } else {
    elPressureStatusBadge.textContent = "--";
    elPressureStatusBadge.className = "badge";
    elPressureCurrent.textContent = "-- hPa";
    const [d3Part, d6Part] = t.companionPressureDeltaParts("--", "--");
    elPressureDeltas.innerHTML = "";
    const s3 = document.createElement("span");
    s3.className = "nowrap";
    s3.textContent = d3Part;
    const s6 = document.createElement("span");
    s6.className = "nowrap";
    s6.textContent = d6Part;
    elPressureDeltas.append(s3, s6);
    elPressureCue.textContent = t.syncWaiting;
  }

  // Zero-jargon Air Comfort verdict + daylight/caffeine link
  elAirAqi.textContent = t.airVerdict[airVerdict];
  elAirPm25.textContent = t.airVerdictCue[airVerdict];
  if (circadian) {
    const cutoffClock = formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds);
    elAirCue.textContent = circadian.isPastCaffeineCutoff
      ? `${t.metricCaffeine}: ${t.companionCafAfter(cutoffClock)}`
      : `${t.metricCaffeine}: ${cutoffClock} (${t.hudCafIn(formatDurationHm(circadian.caffeineCountdownMs, prefs.language))})`;
  } else {
    elAirCue.textContent = "";
  }

  // Card 2: Focus & Auto-Break (with projected finish clock, streak & live env cue)
  const remaining = getRemainingMs(focusTimer, nowMs);
  const brkMin = getBreakMinutesForPreset(focusTimer.presetMinutes);
  const projectedEndClock =
    typeof utcOff === "number"
      ? formatLocalClock(getProjectedEndMs(focusTimer, nowMs), utcOff)
      : (() => {
          const d = new Date(getProjectedEndMs(focusTimer, nowMs));
          return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
        })();
  elFocusClock.textContent = formatCountdownMMSS(remaining);
  elFocusClock.classList.toggle("is-running", focusTimer.status === "running");
  elFocusTodaySummary.textContent = `${t.hudFocusTodayGoal(
    focusTimer.completedCountToday,
    3,
    focusTimer.completedFocusMinutesToday,
    checkInStore.streak
  )} · ${t.hudFocusEndsAt(projectedEndClock)}`;
  const elFocusEnvCue = document.querySelector<HTMLElement>(".focus-env-cue");
  if (elFocusEnvCue) {
    elFocusEnvCue.textContent =
      barometric?.status === "DROP_ALERT" || barometric?.status === "WATCH"
        ? t.hudFocusEnvBaroCue
        : isDryAir
          ? t.hudFocusEnvDryCue
          : airVerdict === "HIGH"
            ? t.hudFocusEnvAirHigh
            : airVerdict === "ELEVATED"
              ? t.hudFocusEnvAirElevated
              : t.hudFocusEnvCalmCue;
  }
  elFocusModeBadge.textContent =
    focusTimer.sessionMode === "break" ? t.focusModeBreakBadge(brkMin) : t.focusModeFocusBadge;
  elFocusModeBadge.className =
    "badge " + (focusTimer.sessionMode === "break" ? "warn" : "accent");
  elFocusStatusBadge.textContent =
    !isWearing && focusTimer.pausedByRemove
      ? t.companionWearingOff
      : focusTimer.sessionMode === "break" && focusTimer.status === "running"
        ? t.companionBreakStatus
        : t.focusStatusLabel[focusTimer.status];
  elFocusStatusBadge.className =
    "badge " +
    (focusTimer.status === "running"
      ? "ok"
      : focusTimer.status === "paused"
        ? "warn"
        : focusTimer.status === "completed"
          ? "accent"
          : "");
  elBtnTimerToggle.textContent =
    focusTimer.status === "running"
      ? t.btnPauseFocus
      : focusTimer.status === "paused"
        ? t.btnResumeFocus
        : t.btnStartFocus(focusTimer.presetMinutes, brkMin);
  elBtnSkipBreak.hidden = focusTimer.sessionMode !== "break";

  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    const val = Number(btn.dataset.preset);
    btn.classList.toggle("active", val === focusTimer.presetMinutes);
  });

  // Card 3: Standalone 60s Breathing Reset (4-4-6) + daily count & phase coaching
  const todayKey = toLocalDateKey(nowMs);
  const entry = getTodayEntry(checkInStore, todayKey);
  const breatheCountToday = entry.breatheCountToday ?? 0;
  const bSnap = getBreathe60Snapshot(breathe60, nowMs);
  const bTotalMMSS = formatCountdownMMSS(bSnap.totalRemainingMs);
  elBreatheClock.textContent = bTotalMMSS;
  elBreatheClock.classList.toggle("is-running", bSnap.status === "running");
  if (bSnap.status === "inactive") {
    elBreathePhaseBadge.textContent = t.uiBreatheRhythmTag;
    elBreathePhaseBadge.className = "badge";
  } else if (bSnap.status === "completed") {
    elBreathePhaseBadge.textContent = t.breatheStatusLabel.completed;
    elBreathePhaseBadge.className = "badge accent";
  } else {
    const phaseWord =
      bSnap.phase === "inhale"
        ? t.hudBreatheInhaleShort
        : bSnap.phase === "hold"
          ? t.hudBreatheHoldShort
          : t.hudBreatheExhaleShort;
    elBreathePhaseBadge.textContent = `${phaseWord} ${formatSeconds(bSnap.phaseSecondsLeft, prefs.language)}`;
    elBreathePhaseBadge.className = "badge " + (bSnap.status === "running" ? "ok" : "warn");
  }
  elBreatheCycleSummary.textContent = `${t.hudBreatheOverall(
    bTotalMMSS,
    bSnap.cycleNumber,
    bSnap.totalCycles
  )} · ${t.hudBreatheTodayCount(breatheCountToday)}`;
  elBreatheCueText.textContent =
    bSnap.status === "completed"
      ? t.hudBreatheTipDone
      : bSnap.status === "paused"
        ? t.hudBreatheTipPaused
        : bSnap.status === "inactive"
          ? t.hudBreatheTipIdle
          : bSnap.phase === "inhale"
            ? t.hudBreatheTipInhale
            : bSnap.phase === "hold"
              ? t.hudBreatheTipHold
              : t.hudBreatheTipExhale;
  elBreatheStatusBadge.textContent = t.breatheStatusLabel[bSnap.status];
  elBreatheStatusBadge.className =
    "badge " +
    (bSnap.status === "running"
      ? "ok"
      : bSnap.status === "paused"
        ? "warn"
        : bSnap.status === "completed"
          ? "accent"
          : "");
  elBtnBreatheToggle.textContent =
    bSnap.status === "running"
      ? t.btnPauseFocus
      : bSnap.status === "paused"
        ? t.btnResumeFocus
        : t.btnStartBreathe60;

  // Card 4: Daily Actions (Check-Ins + Humidity-Linked Hydration + Caffeine)
  const doneCount = countCheckedItems(entry);
  elStreakBadge.textContent = t.streakBadge(checkInStore.streak);
  elCheckinCount.textContent = `${t.todayCount(doneCount, doneCount === 3)} · ${t.hudBreatheShortCount(breatheCountToday)}`;

  const map: Array<[string, boolean]> = [
    ["chkDaylight", entry.morningDaylight],
    ["chkCaffeine", entry.caffeineCutoff],
    ["chkFocus", entry.focusBlock],
  ];
  for (const [id, checked] of map) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.classList.toggle("checked", checked);
    el.setAttribute("aria-pressed", String(checked));
    const box = el.querySelector(".chk-box");
    if (box) box.innerHTML = checked ? ICONS.check : "";
  }

  // Hydration card (Humidity-linked +1 cup bonus when <40%)
  const waterPct = Math.min(100, Math.round((entry.waterCups / Math.max(1, effectiveWaterGoal)) * 100));
  const waterGoalReached = entry.waterCups >= effectiveWaterGoal;
  elWaterCountBadge.textContent = isDryAir
    ? `${entry.waterCups} / ${effectiveWaterGoal} (${t.hudDryBadgeShort})`
    : `${entry.waterCups} / ${effectiveWaterGoal}`;
  elWaterProgressFill.style.width = `${waterPct}%`;
  const baroDropping = barometric?.status === "DROP_ALERT" || barometric?.status === "WATCH";
  if (waterGoalReached) {
    elHydrationHint.hidden = false;
    elHydrationHint.textContent = baroDropping
      ? t.hydrationGoalReachedDropHint
      : t.hydrationGoalReachedHint;
    elHydrationHint.className = "counter-hint ok";
  } else if (isDryAir) {
    elHydrationHint.hidden = false;
    elHydrationHint.textContent = t.hudDryWaterBonusHint;
    elHydrationHint.className = "counter-hint warn";
  } else if (baroDropping) {
    elHydrationHint.hidden = false;
    elHydrationHint.textContent = t.hydrationDropHint;
    elHydrationHint.className = "counter-hint warn";
  } else {
    elHydrationHint.hidden = true;
  }

  // Caffeine card
  const elCaffeineTitleNow = document.getElementById("caffeineTitle");
  if (elCaffeineTitleNow) {
    setIconLabel(
      elCaffeineTitleNow,
      entry.caffeineAfterCutoffCups > 0 ? ICONS.coffeeCupWarn : ICONS.coffeeCup,
      t.caffeineTitle
    );
  }
  elCoffeeCountBadge.textContent = `${entry.caffeineCups}`;
  elCoffeeCountBadge.className = "badge " + (entry.caffeineAfterCutoffCups > 0 ? "warn" : "");
  if (entry.caffeineAfterCutoffCups > 0) {
    elCaffeineHint.textContent = t.caffeineWarnHint(entry.caffeineAfterCutoffCups);
    elCaffeineHint.className = "counter-hint warn";
  } else {
    const cutoffClk = circadian
      ? formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds)
      : "--:--";
    elCaffeineHint.textContent = t.caffeineOkHint(cutoffClk);
    elCaffeineHint.className = "counter-hint";
  }
}

async function refreshEnvironment(userInitiated: boolean): Promise<void> {
  if (isFetching) return;
  isFetching = true;
  const t = getStrings(prefs.language);
  if (userInitiated) flashBanner(t.syncRefreshing, 1800);
  renderAll();

  try {
    const fresh = await fetchEnvironmentData(activeLocation);
    envCache = fresh;
    isOffline = false;
    saveEnvironmentCache(fresh);
    log(
      `Synced ${fresh.locationLabel}: cloud=${fresh.forecast.cloudCoverPct}% p=${fresh.forecast.surfacePressureHpa ?? "--"}hPa aqi=${fresh.airQuality?.usAqi ?? "--"}`
    );
    if (userInitiated) flashBanner(getStrings(prefs.language).toastUpdated, 1600);
  } catch (err) {
    isOffline = true;
    log(`Open-Meteo fetch failed (using cache if available): ${String(err)}`);
    if (userInitiated) flashBanner(getStrings(prefs.language).toastOfflineCached, 2400);
  } finally {
    isFetching = false;
    renderAll();
  }
}

async function detectLiveLocation(explicitRequest: boolean): Promise<void> {
  if (hudController.isConnected) {
    const appLoc = await hudController.tryGetBridgeLocation(4500);
    if (appLoc && Number.isFinite(appLoc.latitude) && Number.isFinite(appLoc.longitude)) {
      activeLocation = {
        source: "bridge",
        presetId: activeLocation.presetId,
        label: getStrings(prefs.language).gpsCurrentLabel,
        latitude: appLoc.latitude,
        longitude: appLoc.longitude,
      };
      saveLocation(activeLocation, undefined, prefs.language);
      syncWidgetToBridge();
      log(`Even App location acquired (${appLoc.latitude.toFixed(3)}, ${appLoc.longitude.toFixed(3)}).`);
      await refreshEnvironment(explicitRequest);
      return;
    }
  }

  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    if (explicitRequest) flashBanner(getStrings(prefs.language).toastGpsUnavailable);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      activeLocation = {
        source: "geolocation",
        presetId: activeLocation.presetId,
        label: getStrings(prefs.language).gpsLocalLabel,
        latitude,
        longitude,
      };
      saveLocation(activeLocation, undefined, prefs.language);
      syncWidgetToBridge();
      log(`Browser GPS acquired (${latitude.toFixed(3)}, ${longitude.toFixed(3)}).`);
      void refreshEnvironment(explicitRequest);
    },
    (err) => {
      log(`Geolocation skipped (${err.message}); staying on ${activeLocation.label}.`);
      if (explicitRequest) flashBanner(getStrings(prefs.language).toastGpsDeclined);
    },
    { enableHighAccuracy: false, timeout: 6000, maximumAge: 15 * 60_000 }
  );
}

function populateControls(): void {
  populateCityOptions();

  elLangSelect.innerHTML = "";
  for (const code of SUPPORTED_LANGUAGES) {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = LANGUAGE_NAMES[code];
    elLangSelect.appendChild(opt);
  }
  elLangSelect.value = prefs.language;

  elWaterGoalSelect.innerHTML = "";
  for (let g = 4; g <= 16; g++) {
    const opt = document.createElement("option");
    opt.value = String(g);
    opt.textContent = `${g}`;
    elWaterGoalSelect.appendChild(opt);
  }
  elWaterGoalSelect.value = String(prefs.waterGoalCups);

  const anchorVal =
    prefs.caffeineAnchorMode === "bedtime"
      ? `bedtime:${prefs.targetBedtimeHour}`
      : `sunset:${prefs.caffeineBeforeSunsetMinutes}`;
  if ([...elCaffeineAnchorSelect.options].some((o) => o.value === anchorVal)) {
    elCaffeineAnchorSelect.value = anchorVal;
  }

  elChkAutoPause.checked = prefs.autoPauseOnRemove;
  elChkImuOptIn.checked = prefs.imuPostureCueEnabled;
}

function bindDomEvents(): void {
  elBtnThemeToggle.onclick = () => handleCycleTheme();
  elBtnViewMode.onclick = () => toggleViewMode();
  elBtnPrevPage.onclick = () => handleScrollPrev();
  elBtnNextPage.onclick = () => handleScrollNext();
  elBtnTapAction.onclick = () => handleTapAction();
  elBtnHoldAction.onclick = () => handleLongPressAction(EventSourceType.TOUCH_EVENT_FROM_GLASSES_R);
  elBtnDoubleTap.onclick = () => handleDoubleTapAction();

  for (let p = 0; p < 4; p++) {
    document.getElementById(`tabPage${p}`)?.addEventListener("click", () => {
      setPage(p as HudPage);
    });
  }

  elCitySelect.onchange = () => {
    selectPresetCity(elCitySelect.value);
  };

  elLangSelect.onchange = () => {
    const nextLang = elLangSelect.value;
    if (isSupportedLanguage(nextLang)) {
      prefs = { ...prefs, language: nextLang as LanguageCode, languageMode: "manual" };
      savePreferences(prefs);
      syncWidgetToBridge();
      applyStaticLocalization();
      lastMirrorSignature = "";
      renderAll();
      log(`Language changed -> ${nextLang}`);
    }
  };

  elBtnUseGps.onclick = () => void detectLiveLocation(true);
  elBtnRefresh.onclick = () => void refreshEnvironment(true);
  elBtnOpenBaroDetail.onclick = () => openBaroDetail();

  elCaffeineAnchorSelect.onchange = () => {
    const [mode, rawVal] = elCaffeineAnchorSelect.value.split(":");
    const num = Number(rawVal);
    if (mode === "bedtime" && Number.isFinite(num)) {
      prefs = { ...prefs, caffeineAnchorMode: "bedtime", targetBedtimeHour: num };
    } else if (Number.isFinite(num)) {
      prefs = { ...prefs, caffeineAnchorMode: "sunset", caffeineBeforeSunsetMinutes: num };
    }
    savePreferences(prefs);
    renderAll();
  };

  elBtnTimerToggle.onclick = () => handleToggleFocusTimer();
  elBtnSkipBreak.onclick = () => handleSkipBreak();
  elBtnTimerReset.onclick = () => handleResetFocusTimer();
  elBtnBreatheToggle.onclick = () => {
    if (prefs.activePage !== 2) setPage(2);
    handleToggleBreathe60();
  };
  elBtnBreatheReset.onclick = () => {
    if (prefs.activePage !== 2) setPage(2);
    handleResetBreathe60();
  };

  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    btn.onclick = () => {
      const val = Number(btn.dataset.preset) as FocusPresetMinutes;
      if (val === 25 || val === 50 || val === 90) {
        handleSelectPreset(val);
      }
    };
  });

  document.querySelectorAll<HTMLButtonElement>(".checkin-item").forEach((btn) => {
    btn.onclick = () => {
      const item = btn.dataset.item as CheckInItemKey | undefined;
      if (item) toggleCheckIn(item);
    };
  });

  elBtnWaterPlus.onclick = () => handleAdjustWater(1);
  elBtnWaterMinus.onclick = () => handleAdjustWater(-1);
  elWaterGoalSelect.onchange = () => {
    const goal = Number(elWaterGoalSelect.value);
    if (Number.isFinite(goal) && goal >= 4 && goal <= 16) {
      prefs = { ...prefs, waterGoalCups: goal };
      savePreferences(prefs);
      renderAll();
    }
  };

  elBtnCoffeePlus.onclick = () => handleLogCoffee();
  elBtnCoffeeMinus.onclick = () => handleDecrementCoffee();

  elChkAutoPause.onchange = () => {
    prefs = { ...prefs, autoPauseOnRemove: elChkAutoPause.checked };
    savePreferences(prefs);
    log(`autoPauseOnRemove -> ${prefs.autoPauseOnRemove}`);
  };

  elChkImuOptIn.onchange = () => {
    prefs = { ...prefs, imuPostureCueEnabled: elChkImuOptIn.checked };
    savePreferences(prefs);
    syncImuLifecycle();
    log(`imuPostureCueEnabled -> ${prefs.imuPostureCueEnabled}`);
    renderAll();
  };

  elBtnPreviewEyeRest.onclick = () => {
    baroDetailOpen = false;
    breathe60 = stopBreathe60();
    postureCue = triggerPreviewEyeRest(postureCue, Date.now());
    syncImuLifecycle();
    log("Triggered 20-20-20 Eye-Rest preview overlay.");
    renderAll();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      reconcileTimersNow();
      renderAll();
    }
  });
}

async function boot(): Promise<void> {
  // Optional URL query overrides for deterministic simulator QA
  try {
    const qp = new URLSearchParams(window.location.search);
    const qNow = qp.get("now");
    if (qNow) {
      const parsed = Date.parse(qNow);
      if (Number.isFinite(parsed)) {
        qaNowOffsetMs = parsed - Date.now();
      }
    }
    const qCloud = qp.get("cloud");
    if (qCloud !== null && /^\d{1,3}$/.test(qCloud)) {
      qaCloudCoverOverride = Math.max(0, Math.min(100, Number(qCloud)));
    }
    const qLang = qp.get("lang");
    if (isSupportedLanguage(qLang)) {
      prefs = { ...prefs, language: qLang, languageMode: "manual" };
    }
    const qPage = qp.get("page");
    if (qPage === "0" || qPage === "1" || qPage === "2" || qPage === "3") {
      prefs = { ...prefs, activePage: Number(qPage) as HudPage, viewMode: "expanded" };
    }
    const qRow = qp.get("row");
    if (qRow !== null && /^[0-4]$/.test(qRow)) {
      selectedActionRow = Number(qRow);
    }
    const qPreview = qp.get("preview");
    if (qPreview === "eyeRest") {
      postureCue = triggerPreviewEyeRest(postureCue, appNowMs());
    } else if (qPreview === "baroDetail") {
      prefs = { ...prefs, activePage: 0, viewMode: "expanded" };
      baroDetailOpen = true;
    } else if (qPreview === "focusIdle") {
      prefs = { ...prefs, activePage: 1, viewMode: "expanded" };
      focusTimer = resetTimer(focusTimer);
    } else if (qPreview === "focusRunning") {
      const now = appNowMs();
      prefs = { ...prefs, activePage: 1, viewMode: "expanded" };
      focusTimer = {
        ...resetTimer(focusTimer),
        status: "running",
        startedAt: now - 3 * 60_000 - 15_000,
      };
    } else if (qPreview === "breathe60") {
      prefs = { ...prefs, activePage: 2, viewMode: "expanded" };
      const qPhase = qp.get("phase");
      const now = appNowMs();
      if (qPhase === "hold") {
        breathe60 = {
          ...startBreathe60(now + 1_800),
          elapsedBeforeRunMs: 4_100,
        };
      } else if (qPhase === "exhale") {
        breathe60 = {
          ...startBreathe60(now + 1_800),
          elapsedBeforeRunMs: 8_100,
        };
      } else if (qPhase === "inhale") {
        breathe60 = startBreathe60(now + 1_800);
      } else if (qPhase === "idle") {
        breathe60 = stopBreathe60();
      } else {
        breathe60 = startBreathe60(now);
      }
    } else if (qPreview === "break") {
      const now = appNowMs();
      const brkMs = getBreakMinutesForPreset(focusTimer.presetMinutes) * 60_000;
      prefs = { ...prefs, activePage: 1, viewMode: "expanded" };
      focusTimer = {
        ...focusTimer,
        sessionMode: "break",
        status: "running",
        startedAt: now - 28_000,
        durationMs: brkMs,
        remainingAtPauseMs: null,
        completedCountToday: Math.max(1, focusTimer.completedCountToday),
        completedFocusMinutesToday: Math.max(
          focusTimer.presetMinutes,
          focusTimer.completedFocusMinutesToday
        ),
        lastCompletedDate: toLocalDateKey(now),
      };
    } else if (qPreview === "card") {
      prefs = { ...prefs, viewMode: "card" };
    }
  } catch {
    // ignore URL parsing errors
  }

  // Ensure Official Glasses Widget localStorage config keys exist on first boot
  try {
    if (!window.localStorage.getItem(STORAGE_KEYS.widgetLat)) {
      window.localStorage.setItem(STORAGE_KEYS.widgetLat, activeLocation.latitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetLon, activeLocation.longitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetCity, activeLocation.label.slice(0, 24));
    }
    window.localStorage.setItem(
      STORAGE_KEYS.widgetCityId,
      activeLocation.source === "preset" ? activeLocation.presetId : ""
    );
  } catch {
    // ignore restricted storage
  }
  syncWidgetLanguageKeys(prefs.language);

  initTheme();
  populateControls();
  applyStaticLocalization();
  bindDomEvents();
  reconcileTimersNow();
  renderAll();

  const cache = getMatchingCache();
  if (!cache || Date.now() - cache.fetchedAtMs > STALE_CACHE_MS) {
    void refreshEnvironment(false);
  }

  const hasSavedLocation = (() => {
    try {
      return Boolean(window.localStorage.getItem(STORAGE_KEYS.location));
    } catch {
      return false;
    }
  })();

  const connected = await hudController.connect();
  if (connected) {
    syncWidgetToBridge();
    lastMirrorSignature = "";
    renderAll();
    syncImuLifecycle();
  }

  if (
    !hasSavedLocation ||
    activeLocation.source === "geolocation" ||
    activeLocation.source === "bridge"
  ) {
    void detectLiveLocation(false);
  }

  // Lightweight 1s tick (skips G2 redraws when signature is unchanged or paused off-head)
  setInterval(() => {
    reconcileTimersNow();
    if (!isWearing && focusTimer.status !== "running" && !isBreathe60Running()) {
      return;
    }
    renderAll();
  }, 1000);

  setInterval(() => {
    void refreshEnvironment(false);
  }, REFRESH_INTERVAL_MS);
}

void boot();
