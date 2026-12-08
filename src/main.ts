import "./styles.css";
import { CITY_PRESETS, findCityPreset, makeLocationKey, presetToLocation } from "./cities";
import { computeCircadianSnapshot, formatDurationCompact, formatLocalClock } from "./circadian";
import {
  applyWearingStatusToTimer,
  countCheckedItems,
  cycleTimerPreset,
  formatCountdownMMSS,
  getRemainingMs,
  getTodayEntry,
  reconcileTimer,
  resetTimer,
  selectTimerPreset,
  setCheckInItem,
  toLocalDateKey,
  toggleCheckInItem,
  toggleStartPauseTimer,
} from "./focusCheckin";
import { renderOpticalTileToCompanionCanvas } from "./g2Canvas";
import {
  getStrings,
  isSupportedLanguage,
  LANGUAGE_NAMES,
  SUPPORTED_LANGUAGES,
} from "./i18n";
import { EvenHudController, EventSourceType, MENU_IDS } from "./hudController";
import { buildHudRenderFrame, type HudRenderFrame } from "./hudFormatter";
import { fetchEnvironmentData } from "./openMeteo";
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
  formatSignedDelta,
} from "./pressureAir";
import {
  loadCheckInStore,
  loadEnvironmentCache,
  loadFocusTimer,
  loadLocation,
  loadPreferences,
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
  BreatheOverlayState,
  CachedEnvironmentData,
  CheckInItemKey,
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

let prefs: AppPreferences = loadPreferences();
let activeLocation: ActiveLocation = loadLocation();
let envCache: CachedEnvironmentData | null = loadEnvironmentCache();
let focusTimer: FocusTimerState = loadFocusTimer();
let checkInStore: DailyCheckInStore = loadCheckInStore(Date.now());
let breatheState: BreatheOverlayState = { active: false, startedAtMs: 0 };
let postureCue: PostureCueState = createInitialPostureCueState();
let isWearing = true;
let launchSourceLabel = "";
let isOffline = false;
let isFetching = false;
let statusBanner = "";
let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
let lastMirrorSignature = "";

// DOM references
const elAppTitle = document.getElementById("appTitle")!;
const elAppSubtitle = document.getElementById("appSubtitle")!;
const elBridgeStatus = document.getElementById("bridgeStatus")!;
const elBtnViewMode = document.getElementById("btnViewMode")!;
const elHudMirrorLabel = document.getElementById("hudMirrorLabel")!;
const elHudModeBadge = document.getElementById("hudModeBadge")!;
const elHudStage = document.getElementById("hudStage")!;
const elControlsLabel = document.getElementById("controlsLabel")!;
const elBtnPrevPage = document.getElementById("btnPrevPage")!;
const elBtnTapAction = document.getElementById("btnTapAction")!;
const elBtnHoldAction = document.getElementById("btnHoldAction")!;
const elBtnLeftHoldBreathe = document.getElementById("btnLeftHoldBreathe")!;
const elBtnDoubleTap = document.getElementById("btnDoubleTap")!;
const elBtnNextPage = document.getElementById("btnNextPage")!;
const elLabelLocation = document.getElementById("labelLocation")!;
const elLabelLanguage = document.getElementById("labelLanguage")!;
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
const elStreakBadge = document.getElementById("streakBadge")!;
const elFocusClock = document.getElementById("focusClock")!;
const elFocusStatusBadge = document.getElementById("focusStatusBadge")!;
const elBtnTimerToggle = document.getElementById("btnTimerToggle")!;
const elBtnTimerReset = document.getElementById("btnTimerReset")!;
const elCheckinCount = document.getElementById("checkinCount")!;
const elChkAutoPause = document.getElementById("chkAutoPause") as HTMLInputElement;
const elChkImuOptIn = document.getElementById("chkImuOptIn") as HTMLInputElement;
const elBtnPreviewEyeRest = document.getElementById("btnPreviewEyeRest")!;
const elLaunchSourceBadge = document.getElementById("launchSourceBadge")!;
const elAttributionFooter = document.getElementById("attributionFooter")!;
const elDisclaimerFooter = document.getElementById("disclaimerFooter")!;
const elEventLog = document.getElementById("eventLog")!;

function log(msg: string): void {
  const ts = new Date().toTimeString().slice(0, 8);
  elEventLog.textContent = `[${ts}] ${msg}\n` + elEventLog.textContent.slice(0, 3000);
}

function activeOverlayMode(): HudOverlayMode {
  if (breatheState.active) return "breathe";
  if (postureCue.phase === "resting") return "eyeRest";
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

function syncImuLifecycle(): void {
  const shouldRunImu =
    prefs.imuPostureCueEnabled && focusTimer.status === "running" && isWearing;
  void hudController.setImuEnabled(shouldRunImu);
}

function setPage(nextPage: HudPage): void {
  prefs = { ...prefs, activePage: nextPage };
  savePreferences(prefs);
  renderAll();
}

function toggleViewMode(): void {
  if (breatheState.active) {
    breatheState = { active: false, startedAtMs: 0 };
  } else if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, Date.now());
  } else {
    prefs = { ...prefs, viewMode: prefs.viewMode === "card" ? "expanded" : "card" };
    savePreferences(prefs);
  }
  renderAll();
}

function startBreatheOverlay(): void {
  breatheState = { active: true, startedAtMs: Date.now() };
  renderAll();
}

function stopBreatheOverlay(): void {
  if (!breatheState.active) return;
  breatheState = { active: false, startedAtMs: 0 };
  renderAll();
}

function handleDoubleTapAction(): void {
  if (breatheState.active) {
    stopBreatheOverlay();
    return;
  }
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, Date.now());
    renderAll();
    return;
  }
  if (prefs.viewMode === "card") {
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  // Root page (Expanded 3-page view): MUST invoke shutDownPageContainer(1) (and stop IMU)
  if (!hudController.isConnected) {
    flashBanner("2x Exit -> G2 confirm dialog", 2200);
  }
  void hudController.requestSystemExitConfirm();
}

function handleLongPressAction(source?: EventSourceType): void {
  // Left temple hold from any root page opens tactile Hold-to-Breathe guide
  if (source === EventSourceType.TOUCH_EVENT_FROM_GLASSES_L) {
    startBreatheOverlay();
    return;
  }
  if (breatheState.active) {
    stopBreatheOverlay();
    return;
  }
  if (postureCue.phase === "resting") {
    postureCue = dismissEyeRest(postureCue, Date.now());
    renderAll();
    return;
  }
  if (prefs.viewMode === "card") {
    handleToggleFocusTimer();
    return;
  }
  if (prefs.activePage === 2) {
    handleCyclePreset();
  } else {
    prefs = { ...prefs, viewMode: "card" };
    savePreferences(prefs);
    renderAll();
  }
}

function handleLongPressReleaseAction(source?: EventSourceType): void {
  if (source === EventSourceType.TOUCH_EVENT_FROM_GLASSES_L && breatheState.active) {
    stopBreatheOverlay();
  }
}

function toggleCheckIn(item: CheckInItemKey): void {
  const todayKey = toLocalDateKey(Date.now());
  checkInStore = toggleCheckInItem(checkInStore, todayKey, item);
  saveCheckInStore(checkInStore);
  const t = getStrings(prefs.language);
  const label =
    item === "morningDaylight"
      ? t.hudChkDaylight
      : item === "caffeineCutoff"
        ? t.hudChkCaffeine
        : t.hudChkFocus;
  const done = getTodayEntry(checkInStore, todayKey)[item];
  flashBanner(`${label}: ${done ? "OK" : "--"}`);
}

function handleToggleFocusTimer(): void {
  const now = Date.now();
  const prevStatus = focusTimer.status;
  focusTimer = toggleStartPauseTimer(focusTimer, now);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  if (focusTimer.status === "completed") {
    onFocusCompleted(now);
  } else {
    flashBanner(
      focusTimer.status === "running"
        ? prevStatus === "paused"
          ? "Focus resumed"
          : `Focus ${focusTimer.presetMinutes}m`
        : "Focus paused"
    );
  }
}

function handleResetFocusTimer(): void {
  focusTimer = resetTimer(focusTimer);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  flashBanner(`Reset (${focusTimer.presetMinutes}m)`);
}

function handleSelectPreset(preset: FocusPresetMinutes): void {
  focusTimer = selectTimerPreset(focusTimer, preset);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  flashBanner(`Preset: ${preset}m`);
}

function handleCyclePreset(): void {
  focusTimer = cycleTimerPreset(focusTimer);
  saveFocusTimer(focusTimer);
  syncImuLifecycle();
  flashBanner(`Preset: ${focusTimer.presetMinutes}m`);
}

function onFocusCompleted(nowMs: number): void {
  const todayKey = toLocalDateKey(nowMs);
  checkInStore = setCheckInItem(checkInStore, todayKey, "focusBlock", true);
  saveCheckInStore(checkInStore);
  syncImuLifecycle();
  log(`Focus block completed (${focusTimer.presetMinutes}m) -> auto-marked Focus Block.`);
  flashBanner(`Focus complete! (${checkInStore.streak}d)`, 3600);
}

function reconcileFocusNow(): void {
  const now = Date.now();
  const res = reconcileTimer(focusTimer, now);
  if (res.justCompleted) {
    focusTimer = res.state;
    saveFocusTimer(focusTimer);
    onFocusCompleted(now);
  }
  const postureTick = tickPostureCue(postureCue, now);
  if (postureTick.completedRest) {
    postureCue = postureTick.state;
  }
}

const hudController = new EvenHudController({
  onNextPage: () => {
    if (breatheState.active || postureCue.phase === "resting") return;
    setPage(((prefs.activePage + 1) % 3) as HudPage);
  },
  onPrevPage: () => {
    if (breatheState.active || postureCue.phase === "resting") return;
    setPage(((prefs.activePage + 2) % 3) as HudPage);
  },
  onTap: () => {
    if (breatheState.active) {
      stopBreatheOverlay();
      return;
    }
    if (postureCue.phase === "resting") {
      postureCue = dismissEyeRest(postureCue, Date.now());
      renderAll();
      return;
    }
    if (prefs.viewMode === "card") {
      prefs = { ...prefs, viewMode: "expanded" };
      savePreferences(prefs);
      renderAll();
      return;
    }
    if (prefs.activePage === 2) {
      handleToggleFocusTimer();
    } else {
      void refreshEnvironment(true);
    }
  },
  onDoubleTap: () => handleDoubleTapAction(),
  onLongPress: (source) => handleLongPressAction(source),
  onLongPressRelease: (source) => handleLongPressReleaseAction(source),
  onMenuAction: (itemId) => {
    switch (itemId) {
      case MENU_IDS.TOGGLE_VIEW_MODE:
        toggleViewMode();
        break;
      case MENU_IDS.REFRESH_DATA:
        void refreshEnvironment(true);
        break;
      case MENU_IDS.TOGGLE_TIMER:
        handleToggleFocusTimer();
        break;
      case MENU_IDS.NEXT_PRESET:
        handleCyclePreset();
        break;
      case MENU_IDS.RESET_TIMER:
        handleResetFocusTimer();
        break;
      case MENU_IDS.TOGGLE_DAYLIGHT:
        toggleCheckIn("morningDaylight");
        break;
      case MENU_IDS.TOGGLE_CAFFEINE:
        toggleCheckIn("caffeineCutoff");
        break;
      case MENU_IDS.TOGGLE_FOCUS_CHECK:
        toggleCheckIn("focusBlock");
        break;
      case MENU_IDS.OPEN_FOCUS_PAGE:
        breatheState = { active: false, startedAtMs: 0 };
        prefs = { ...prefs, viewMode: "expanded", activePage: 2 };
        savePreferences(prefs);
        renderAll();
        break;
      case MENU_IDS.OPEN_BREATHE:
        startBreatheOverlay();
        break;
      default:
        break;
    }
  },
  onForegroundEnter: () => {
    reconcileFocusNow();
    syncImuLifecycle();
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
    launchSourceLabel = source;
    elLaunchSourceBadge.textContent = `launch: ${source}`;
  },
  onImuSample: (sample) => {
    if (!prefs.imuPostureCueEnabled || focusTimer.status !== "running") return;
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

/** Paint the 576x288 scaled optical HUD mirror in the Companion WebView. */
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
    div.className = `hud-box-text lum-${box.textColor}${box.borderWidth ? " bordered" : ""}`;
    div.style.left = `${(box.xPosition / W) * 100}%`;
    div.style.top = `${(box.yPosition / H) * 100}%`;
    div.style.width = `${(box.width / W) * 100}%`;
    div.style.height = `${(box.height / H) * 100}%`;
    div.style.zIndex = String(box.zOrderIndex);
    div.textContent = box.content;
    elHudStage.appendChild(div);
  }
}

function applyStaticLocalization(): void {
  const t = getStrings(prefs.language);
  document.documentElement.lang = prefs.language;
  elAppTitle.textContent = t.appTitle;
  elAppSubtitle.textContent = t.appSubtitle;
  elBridgeStatus.textContent = hudController.isConnected ? t.bridgeConnected : t.bridgePreview;
  elHudMirrorLabel.textContent = t.hudMirrorLabel;
  elControlsLabel.textContent = t.controlsLabel;
  elBtnPrevPage.textContent = `▲ ${t.btnPrev}`;
  elBtnTapAction.textContent = `● ${t.btnTap}`;
  elBtnHoldAction.textContent = `◆ ${t.btnHoldR}`;
  elBtnLeftHoldBreathe.textContent = `◇ ${t.btnHoldL}`;
  elBtnNextPage.textContent = `▼ ${t.btnNext}`;
  elLabelLocation.textContent = t.labelLocation;
  elLabelLanguage.textContent = t.labelLanguage;
  elBtnUseGps.textContent = t.btnUseGps;
  elBtnRefresh.textContent = `↻ ${t.btnRefresh}`;
  document.getElementById("tabPage0")!.textContent = t.tabCircadian;
  document.getElementById("tabPage1")!.textContent = t.tabPressureAir;
  document.getElementById("tabPage2")!.textContent = t.tabFocus;
  document.getElementById("cardCircadianTitle")!.textContent = t.cardCircadianTitle;
  document.getElementById("cardPressureTitle")!.textContent = t.cardPressureTitle;
  document.getElementById("cardFocusTitle")!.textContent = t.cardFocusTitle;
  document.getElementById("dtMorningLight")!.textContent = t.metricMorningLight;
  document.getElementById("dtDeepWork")!.textContent = t.metricDeepWork;
  document.getElementById("dtCaffeine")!.textContent = t.metricCaffeine;
  document.getElementById("caffeineAnchorLabel")!.textContent = t.caffeineAnchorLabel;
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
  document.getElementById("dailyRhythmHeader")!.textContent = t.dailyRhythmHeader;
  document.getElementById("chkDaylightText")!.textContent = t.chkDaylightFull;
  document.getElementById("chkCaffeineText")!.textContent = t.chkCaffeineFull;
  document.getElementById("chkFocusText")!.textContent = t.chkFocusFull;
  document.getElementById("hardwareSectionTitle")!.textContent = t.hardwareSectionTitle;
  document.getElementById("toggleAutoPauseLabel")!.textContent = t.toggleAutoPauseLabel;
  document.getElementById("toggleAutoPauseHint")!.textContent = t.toggleAutoPauseHint;
  document.getElementById("toggleImuLabel")!.textContent = t.toggleImuLabel;
  document.getElementById("toggleImuHint")!.textContent = t.toggleImuHint;
  elBtnPreviewEyeRest.textContent = t.btnPreviewEyeRest;
  elAttributionFooter.innerHTML = t.attributionHtml;
  elDisclaimerFooter.innerHTML = t.disclaimerFooterHtml;
  document.getElementById("logSummary")!.textContent = t.logSummary;
  if (launchSourceLabel) {
    elLaunchSourceBadge.textContent = `launch: ${launchSourceLabel}`;
  }
}

function renderAll(): void {
  const nowMs = Date.now();
  const t = getStrings(prefs.language);
  const overlay = activeOverlayMode();
  const cache = getMatchingCache();
  const circadian = cache ? computeCircadianSnapshot(cache.forecast, nowMs, prefs) : null;
  const barometric = cache ? computeBarometricSnapshot(cache.forecast) : null;
  const airQuality = cache ? computeAirQualitySnapshot(cache.airQuality) : null;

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
    focusTimer,
    checkInStore,
    breathe: breatheState,
    postureCue,
    imuActive: hudController.isImuRunning,
    isWearing,
    fetchedAtMs: cache?.fetchedAtMs ?? null,
    isOffline,
    statusBanner,
  });

  if (frame.frameSignature !== lastMirrorSignature) {
    lastMirrorSignature = frame.frameSignature;
    renderCompanionOpticalMirror(frame);
    hudController.render(frame);
  }

  elBtnViewMode.textContent = overlay !== "none" ? t.btnExpandedView : t.btnCardView;
  elBtnDoubleTap.textContent =
    overlay !== "none" ? `●● ${t.btnDoubleBack}` : `●● ${t.btnDoubleExit}`;
  elHudModeBadge.textContent =
    overlay === "breathe"
      ? t.hudModeBreathe
      : overlay === "eyeRest"
        ? t.hudModeEyeRest
        : overlay === "card"
          ? t.hudModeCard
          : t.hudModeExpanded(prefs.activePage + 1);

  for (let p = 0; p < 3; p++) {
    document.getElementById(`tabPage${p}`)?.classList.toggle("active", prefs.activePage === p);
    document.getElementById(`cardPage${p}`)?.classList.toggle("active-card", prefs.activePage === p);
  }

  const sourceLabel =
    activeLocation.source === "bridge"
      ? t.sourceBridgeGps
      : activeLocation.source === "geolocation"
        ? t.sourceGps
        : t.sourcePreset;
  elLocationSummary.textContent = `${sourceLabel}: ${activeLocation.label} (${activeLocation.latitude.toFixed(2)}, ${activeLocation.longitude.toFixed(2)})`;

  if (isFetching) {
    elFreshnessSummary.textContent = t.syncRefreshing;
  } else if (cache) {
    const ageMin = Math.max(0, Math.round((nowMs - cache.fetchedAtMs) / 60_000));
    elFreshnessSummary.textContent = isOffline
      ? t.syncOfflineCached(ageMin)
      : ageMin === 0
        ? t.syncJustNow
        : t.syncMinsAgo(ageMin);
  } else {
    elFreshnessSummary.textContent = isOffline ? t.syncOfflineEmpty : t.syncWaiting;
  }

  // Page 1 Companion Card
  if (circadian) {
    elCircadianPhaseBadge.textContent = circadian.isPreSunrise
      ? t.hudPhasePreDawn
      : circadian.isPostSunsetWindDown
        ? t.hudPhasePostSunset
        : t.hudPhase[circadian.phase];
    elCircadianCountdown.textContent = formatDurationCompact(circadian.phaseCountdownMs);
    elCircadianGuidance.textContent = `${t.hudOutLight(circadian.recommendedLightMinutes)} · ${t.hudCloudLabel} ${circadian.cloudCoverPct}%`;
    elMetricMorningLight.textContent = `~${circadian.recommendedLightMinutes}m (${circadian.cloudCoverPct}% · UV ${circadian.uvIndex.toFixed(1)})`;
    elMetricDeepWork.textContent = `${formatLocalClock(circadian.morningEndMs, circadian.utcOffsetSeconds)}–${formatLocalClock(circadian.deepWorkEndMs, circadian.utcOffsetSeconds)}`;
    elMetricCaffeine.textContent = circadian.isPastCaffeineCutoff
      ? `${t.hudCafPast} (${formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds)})`
      : `${formatLocalClock(circadian.caffeineCutoffMs, circadian.utcOffsetSeconds)} (${t.hudCafIn(formatDurationCompact(circadian.caffeineCountdownMs))})`;
    elMetricSolarLabel.textContent =
      circadian.solarEventLabel === "Sunset" ? t.metricSunset : t.metricNextSunrise;
    const solarClock =
      circadian.solarEventLabel === "Sunset"
        ? formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds)
        : formatLocalClock(circadian.nextSunriseMs, circadian.utcOffsetSeconds);
    elMetricSolar.textContent = `${solarClock} (${formatDurationCompact(circadian.solarCountdownMs)})`;
  } else {
    elCircadianPhaseBadge.textContent = isOffline ? "OFFLINE" : "SYNCING";
    elCircadianCountdown.textContent = "--";
    elCircadianGuidance.textContent = t.syncWaiting;
  }

  // Page 2 Companion Card
  if (barometric) {
    elPressureStatusBadge.textContent = t.hudPressureStatus[barometric.status];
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
      barometric.currentHpa !== null ? `${barometric.currentHpa.toFixed(1)} hPa` : "-- hPa";
    elPressureDeltas.textContent = `Δ3h ${formatSignedDelta(barometric.delta3h)} hPa · Δ6h ${formatSignedDelta(barometric.delta6h)} hPa`;
    elPressureCue.textContent = t.hudPressureCue[barometric.status];
  }

  if (airQuality) {
    elAirAqi.textContent =
      airQuality.usAqi !== null
        ? `AQI ${airQuality.usAqi} (${t.hudAqiTier[airQuality.tier]})`
        : "AQI --";
    elAirPm25.textContent =
      airQuality.pm25 !== null ? `PM2.5 ${airQuality.pm25.toFixed(1)} µg/m³` : "PM2.5 -- µg/m³";
    elAirCue.textContent = t.hudAqiCue[airQuality.tier];
  }

  // Page 3 Companion Card
  const remaining = getRemainingMs(focusTimer, nowMs);
  elFocusClock.textContent = formatCountdownMMSS(remaining);
  elFocusStatusBadge.textContent =
    !isWearing && focusTimer.pausedByRemove
      ? t.hudWearingOff
      : focusTimer.status.toUpperCase();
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
        : t.btnStartFocus(focusTimer.presetMinutes);

  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    const val = Number(btn.dataset.preset);
    btn.classList.toggle("active", val === focusTimer.presetMinutes);
  });

  const todayKey = toLocalDateKey(nowMs);
  const entry = getTodayEntry(checkInStore, todayKey);
  const doneCount = countCheckedItems(entry);
  elStreakBadge.textContent = t.streakBadge(checkInStore.streak);
  elCheckinCount.textContent = t.todayCount(doneCount, doneCount === 3);

  const map: Array<[string, boolean]> = [
    ["chkDaylight", entry.morningDaylight],
    ["chkCaffeine", entry.caffeineCutoff],
    ["chkFocus", entry.focusBlock],
  ];
  for (const [id, checked] of map) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.classList.toggle("checked", checked);
    const box = el.querySelector(".chk-box");
    if (box) box.textContent = checked ? "[x]" : "[ ]";
  }
}

async function refreshEnvironment(userInitiated: boolean): Promise<void> {
  if (isFetching) return;
  isFetching = true;
  if (userInitiated) flashBanner("Syncing Open-Meteo...", 1800);
  renderAll();

  try {
    const fresh = await fetchEnvironmentData(activeLocation);
    envCache = fresh;
    isOffline = false;
    saveEnvironmentCache(fresh);
    log(
      `Synced ${fresh.locationLabel}: cloud=${fresh.forecast.cloudCoverPct}% p=${fresh.forecast.surfacePressureHpa ?? "--"}hPa aqi=${fresh.airQuality?.usAqi ?? "--"}`
    );
    if (userInitiated) flashBanner("Updated", 1600);
  } catch (err) {
    isOffline = true;
    log(`Open-Meteo fetch failed (using cache if available): ${String(err)}`);
    if (userInitiated) flashBanner("Offline - cached", 2400);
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
        label: "Current GPS",
        latitude: appLoc.latitude,
        longitude: appLoc.longitude,
      };
      saveLocation(activeLocation);
      log(`Even App location acquired (${appLoc.latitude.toFixed(3)}, ${appLoc.longitude.toFixed(3)}).`);
      await refreshEnvironment(explicitRequest);
      return;
    }
  }

  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    if (explicitRequest) flashBanner("Geolocation unavailable");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      activeLocation = {
        source: "geolocation",
        presetId: activeLocation.presetId,
        label: "Local GPS",
        latitude,
        longitude,
      };
      saveLocation(activeLocation);
      log(`Browser GPS acquired (${latitude.toFixed(3)}, ${longitude.toFixed(3)}).`);
      void refreshEnvironment(explicitRequest);
    },
    (err) => {
      log(`Geolocation skipped (${err.message}); staying on ${activeLocation.label}.`);
      if (explicitRequest) flashBanner("GPS declined - using preset");
    },
    { enableHighAccuracy: false, timeout: 6000, maximumAge: 15 * 60_000 }
  );
}

function populateControls(): void {
  elCitySelect.innerHTML = "";
  for (const city of CITY_PRESETS) {
    const opt = document.createElement("option");
    opt.value = city.id;
    opt.textContent = `${city.name} (${city.region})`;
    elCitySelect.appendChild(opt);
  }
  elCitySelect.value = activeLocation.presetId;

  elLangSelect.innerHTML = "";
  for (const code of SUPPORTED_LANGUAGES) {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = `${LANGUAGE_NAMES[code]} (${code.toUpperCase()})`;
    elLangSelect.appendChild(opt);
  }
  elLangSelect.value = prefs.language;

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
  elBtnViewMode.onclick = () => toggleViewMode();
  elBtnPrevPage.onclick = () => setPage(((prefs.activePage + 2) % 3) as HudPage);
  elBtnNextPage.onclick = () => setPage(((prefs.activePage + 1) % 3) as HudPage);
  elBtnTapAction.onclick = () => {
    if (breatheState.active) {
      stopBreatheOverlay();
    } else if (postureCue.phase === "resting") {
      postureCue = dismissEyeRest(postureCue, Date.now());
      renderAll();
    } else if (prefs.viewMode === "card") {
      prefs = { ...prefs, viewMode: "expanded" };
      savePreferences(prefs);
      renderAll();
    } else if (prefs.activePage === 2) {
      handleToggleFocusTimer();
    } else {
      void refreshEnvironment(true);
    }
  };
  elBtnHoldAction.onclick = () => handleLongPressAction(EventSourceType.TOUCH_EVENT_FROM_GLASSES_R);
  elBtnLeftHoldBreathe.onclick = () => {
    if (breatheState.active) stopBreatheOverlay();
    else startBreatheOverlay();
  };
  elBtnDoubleTap.onclick = () => handleDoubleTapAction();

  for (let p = 0; p < 3; p++) {
    document.getElementById(`tabPage${p}`)?.addEventListener("click", () => {
      breatheState = { active: false, startedAtMs: 0 };
      if (postureCue.phase === "resting") postureCue = dismissEyeRest(postureCue, Date.now());
      prefs = { ...prefs, viewMode: "expanded", activePage: p as HudPage };
      savePreferences(prefs);
      renderAll();
    });
  }

  elCitySelect.onchange = () => {
    const preset = findCityPreset(elCitySelect.value);
    activeLocation = presetToLocation(preset);
    saveLocation(activeLocation);
    log(`Switched to preset city: ${preset.name}`);
    void refreshEnvironment(true);
  };

  elLangSelect.onchange = () => {
    const nextLang = elLangSelect.value;
    if (isSupportedLanguage(nextLang)) {
      prefs = { ...prefs, language: nextLang as LanguageCode };
      savePreferences(prefs);
      applyStaticLocalization();
      lastMirrorSignature = "";
      renderAll();
      log(`Language changed -> ${nextLang}`);
    }
  };

  elBtnUseGps.onclick = () => void detectLiveLocation(true);
  elBtnRefresh.onclick = () => void refreshEnvironment(true);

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
  elBtnTimerReset.onclick = () => handleResetFocusTimer();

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
    breatheState = { active: false, startedAtMs: 0 };
    postureCue = triggerPreviewEyeRest(postureCue, Date.now());
    log("Triggered 20-20-20 Eye-Rest preview overlay.");
    renderAll();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      reconcileFocusNow();
      renderAll();
    }
  });
}

async function boot(): Promise<void> {
  // Optional URL query overrides (e.g. ?lang=en or ?preview=eyeRest) for deterministic simulator QA
  try {
    const qp = new URLSearchParams(window.location.search);
    const qLang = qp.get("lang");
    if (isSupportedLanguage(qLang)) {
      prefs = { ...prefs, language: qLang };
    }
    const qPage = qp.get("page");
    if (qPage === "0" || qPage === "1" || qPage === "2") {
      prefs = { ...prefs, activePage: Number(qPage) as HudPage, viewMode: "expanded" };
    }
    if (qp.get("preview") === "eyeRest") {
      postureCue = triggerPreviewEyeRest(postureCue, Date.now());
    }
  } catch {
    // ignore URL parsing errors
  }

  // Ensure Official Glasses Widget localStorage config keys (location + localized labels) exist on first boot
  try {
    if (!window.localStorage.getItem(STORAGE_KEYS.widgetLat)) {
      window.localStorage.setItem(STORAGE_KEYS.widgetLat, activeLocation.latitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetLon, activeLocation.longitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetCity, activeLocation.label.slice(0, 24));
    }
  } catch {
    // ignore restricted storage
  }
  syncWidgetLanguageKeys(prefs.language);

  populateControls();
  applyStaticLocalization();
  bindDomEvents();
  reconcileFocusNow();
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

  // Lightweight 1s tick (skips G2 redraws when signature is unchanged or when paused off-head)
  setInterval(() => {
    reconcileFocusNow();
    if (!isWearing && focusTimer.status !== "running" && !breatheState.active) {
      return;
    }
    renderAll();
  }, 1000);

  setInterval(() => {
    void refreshEnvironment(false);
  }, REFRESH_INTERVAL_MS);
}

void boot();
