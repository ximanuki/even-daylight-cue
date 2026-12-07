import "./styles.css";
import { CITY_PRESETS, findCityPreset, makeLocationKey, presetToLocation } from "./cities";
import { computeCircadianSnapshot, formatDurationCompact, formatLocalClock } from "./circadian";
import {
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
import { EvenHudController, MENU_IDS } from "./hudController";
import { buildHudRenderFrame } from "./hudFormatter";
import { fetchEnvironmentData } from "./openMeteo";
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
} from "./storage";
import type {
  ActiveLocation,
  AppPreferences,
  CachedEnvironmentData,
  CheckInItemKey,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusTimerState,
  HudPage,
} from "./types";

const REFRESH_INTERVAL_MS = 12 * 60_000; // 12 minutes
const STALE_CACHE_MS = 10 * 60_000;

let prefs: AppPreferences = loadPreferences();
let activeLocation: ActiveLocation = loadLocation();
let envCache: CachedEnvironmentData | null = loadEnvironmentCache();
let focusTimer: FocusTimerState = loadFocusTimer();
let checkInStore: DailyCheckInStore = loadCheckInStore(Date.now());
let isOffline = false;
let isFetching = false;
let statusBanner = "";
let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
let lastMirrorSignature = "";

// DOM references
const elBridgeStatus = document.getElementById("bridgeStatus")!;
const elBtnViewMode = document.getElementById("btnViewMode")!;
const elBtnDoubleTap = document.getElementById("btnDoubleTap")!;
const elHudModeBadge = document.getElementById("hudModeBadge")!;
const elMirrorHeader = document.getElementById("mirrorHeader")!;
const elMirrorBody = document.getElementById("mirrorBody")!;
const elMirrorFooter = document.getElementById("mirrorFooter")!;
const elCitySelect = document.getElementById("citySelect") as HTMLSelectElement;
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
const elCheckinCount = document.getElementById("checkinCount")!;
const elEventLog = document.getElementById("eventLog")!;

function log(msg: string): void {
  const ts = new Date().toTimeString().slice(0, 8);
  elEventLog.textContent = `[${ts}] ${msg}\n` + elEventLog.textContent.slice(0, 2800);
}

function flashBanner(message: string, durationMs = 2600): void {
  statusBanner = message;
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    statusBanner = "";
    renderAll();
  }, durationMs);
  renderAll();
}

function setPage(nextPage: HudPage): void {
  prefs = { ...prefs, activePage: nextPage };
  savePreferences(prefs);
  renderAll();
}

function toggleViewMode(): void {
  prefs = { ...prefs, viewMode: prefs.viewMode === "card" ? "expanded" : "card" };
  savePreferences(prefs);
  renderAll();
}

function handleDoubleTapAction(): void {
  if (prefs.viewMode === "card") {
    // Sub-view back navigation: return cleanly to root Expanded view without exiting
    prefs = { ...prefs, viewMode: "expanded" };
    savePreferences(prefs);
    renderAll();
    return;
  }
  // Root page (Expanded 3-page view): MUST invoke system exit confirmation dialog (mode 1)
  if (!hudController.isConnected) {
    flashBanner("2x Exit -> G2 confirm dialog", 2200);
  }
  void hudController.requestSystemExitConfirm();
}

function handleLongPressAction(): void {
  if (prefs.viewMode === "card") {
    handleToggleFocusTimer();
    return;
  }
  if (prefs.activePage === 2) {
    handleCyclePreset();
  } else {
    // Long-press on Page 1 & Page 2 opens Compact Summary Card view
    prefs = { ...prefs, viewMode: "card" };
    savePreferences(prefs);
    renderAll();
  }
}

function toggleCheckIn(item: CheckInItemKey): void {
  const todayKey = toLocalDateKey(Date.now());
  checkInStore = toggleCheckInItem(checkInStore, todayKey, item);
  saveCheckInStore(checkInStore);
  const done = getTodayEntry(checkInStore, todayKey)[item];
  flashBanner(`${item === "morningDaylight" ? "Daylight" : item === "caffeineCutoff" ? "Caffeine" : "Focus"} ${done ? "checked" : "unchecked"}`);
}

function handleToggleFocusTimer(): void {
  const now = Date.now();
  const prevStatus = focusTimer.status;
  focusTimer = toggleStartPauseTimer(focusTimer, now);
  saveFocusTimer(focusTimer);
  if (focusTimer.status === "completed") {
    onFocusCompleted(now);
  } else {
    flashBanner(
      focusTimer.status === "running"
        ? prevStatus === "paused"
          ? "Focus resumed"
          : `Focus ${focusTimer.presetMinutes}m started`
        : "Focus paused"
    );
  }
}

function handleResetFocusTimer(): void {
  focusTimer = resetTimer(focusTimer);
  saveFocusTimer(focusTimer);
  flashBanner(`Timer reset (${focusTimer.presetMinutes}m)`);
}

function handleSelectPreset(preset: FocusPresetMinutes): void {
  focusTimer = selectTimerPreset(focusTimer, preset);
  saveFocusTimer(focusTimer);
  flashBanner(`Preset: ${preset}m`);
}

function handleCyclePreset(): void {
  focusTimer = cycleTimerPreset(focusTimer);
  saveFocusTimer(focusTimer);
  flashBanner(`Preset: ${focusTimer.presetMinutes}m`);
}

function onFocusCompleted(nowMs: number): void {
  const todayKey = toLocalDateKey(nowMs);
  checkInStore = setCheckInItem(checkInStore, todayKey, "focusBlock", true);
  saveCheckInStore(checkInStore);
  log(`Focus block completed (${focusTimer.presetMinutes}m) -> auto-marked Focus Block.`);
  flashBanner(`Focus complete! Check-in marked (${checkInStore.streak}d)`, 4200);
}

function reconcileFocusNow(): void {
  const now = Date.now();
  const res = reconcileTimer(focusTimer, now);
  if (res.justCompleted) {
    focusTimer = res.state;
    saveFocusTimer(focusTimer);
    onFocusCompleted(now);
  }
}

const hudController = new EvenHudController({
  onNextPage: () => {
    const next = ((prefs.activePage + 1) % 3) as HudPage;
    setPage(next);
  },
  onPrevPage: () => {
    const prev = ((prefs.activePage + 2) % 3) as HudPage;
    setPage(prev);
  },
  onTap: () => {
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
  onDoubleTap: () => {
    handleDoubleTapAction();
  },
  onLongPress: () => {
    handleLongPressAction();
  },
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
        prefs = { ...prefs, viewMode: "expanded", activePage: 2 };
        savePreferences(prefs);
        renderAll();
        break;
      default:
        break;
    }
  },
  onForegroundEnter: () => {
    reconcileFocusNow();
    if (!envCache || Date.now() - envCache.fetchedAtMs > STALE_CACHE_MS) {
      void refreshEnvironment(false);
    } else {
      renderAll();
    }
  },
  onLog: log,
  onBridgeStatusChange: (connected) => {
    elBridgeStatus.textContent = connected ? "Bridge: CONNECTED (Even G2)" : "Bridge: Browser Preview";
    elBridgeStatus.classList.toggle("ok", connected);
  },
});

function getMatchingCache(): CachedEnvironmentData | null {
  if (!envCache) return null;
  const activeKey = makeLocationKey(activeLocation.latitude, activeLocation.longitude);
  if (envCache.locationKey === activeKey) return envCache;
  // Fall back to last cache only when offline so UI never blanks out
  return isOffline ? envCache : null;
}

function renderAll(): void {
  const nowMs = Date.now();
  const cache = getMatchingCache();
  const circadian = cache ? computeCircadianSnapshot(cache.forecast, nowMs, prefs) : null;
  const barometric = cache ? computeBarometricSnapshot(cache.forecast) : null;
  const airQuality = cache ? computeAirQualitySnapshot(cache.airQuality) : null;

  // 1. Render Even G2 HUD frame & mirror
  const frame = buildHudRenderFrame({
    nowMs,
    location: activeLocation,
    page: prefs.activePage,
    viewMode: prefs.viewMode,
    circadian,
    barometric,
    airQuality,
    focusTimer,
    checkInStore,
    fetchedAtMs: cache?.fetchedAtMs ?? null,
    isOffline,
    statusBanner,
  });

  if (frame.frameSignature !== lastMirrorSignature) {
    lastMirrorSignature = frame.frameSignature;
    elMirrorHeader.textContent = frame.header;
    elMirrorBody.textContent = frame.body;
    elMirrorFooter.textContent = frame.footer;
    hudController.render(frame);
  }

  elBtnViewMode.textContent = prefs.viewMode === "card" ? "Expanded View" : "Card View";
  elBtnDoubleTap.textContent = prefs.viewMode === "card" ? "●● 2x Back" : "●● 2x Exit";
  elHudModeBadge.textContent =
    prefs.viewMode === "card"
      ? "Summary Card Sub-View"
      : `Expanded · Page ${prefs.activePage + 1}/3`;

  // Tabs & active card highlight
  for (let p = 0; p < 3; p++) {
    const tab = document.getElementById(`tabPage${p}`);
    const card = document.getElementById(`cardPage${p}`);
    tab?.classList.toggle("active", prefs.activePage === p);
    card?.classList.toggle("active-card", prefs.activePage === p);
  }

  // Location & freshness summary
  const sourceLabel =
    activeLocation.source === "bridge"
      ? "Even App GPS"
      : activeLocation.source === "geolocation"
        ? "Device GPS"
        : "Preset";
  elLocationSummary.textContent = `${sourceLabel}: ${activeLocation.label} (${activeLocation.latitude.toFixed(2)}, ${activeLocation.longitude.toFixed(2)})`;

  if (isFetching) {
    elFreshnessSummary.textContent = "Refreshing Open-Meteo...";
  } else if (cache) {
    const ageMin = Math.max(0, Math.round((nowMs - cache.fetchedAtMs) / 60_000));
    elFreshnessSummary.textContent = isOffline
      ? `Offline · Cached ${ageMin}m ago`
      : ageMin === 0
        ? "Updated just now"
        : `Updated ${ageMin}m ago`;
  } else {
    elFreshnessSummary.textContent = isOffline ? "Offline · No cached data yet" : "Waiting for data...";
  }

  // Page 1 DOM
  if (circadian) {
    elCircadianPhaseBadge.textContent = circadian.phaseLabel;
    elCircadianCountdown.textContent = circadian.phaseCountdownLabel;
    elCircadianGuidance.textContent = circadian.guidance;
    elMetricMorningLight.textContent = `~${circadian.recommendedLightMinutes}m (${circadian.cloudCoverPct}% cloud · UV ${circadian.uvIndex.toFixed(1)})`;
    elMetricDeepWork.textContent = `${formatLocalClock(circadian.morningEndMs, circadian.utcOffsetSeconds)}–${formatLocalClock(circadian.deepWorkEndMs, circadian.utcOffsetSeconds)}`;
    elMetricCaffeine.textContent = circadian.caffeineCue;
    elMetricSolarLabel.textContent = circadian.solarEventLabel;
    const solarClock =
      circadian.solarEventLabel === "Sunset"
        ? formatLocalClock(circadian.sunsetMs, circadian.utcOffsetSeconds)
        : formatLocalClock(circadian.nextSunriseMs, circadian.utcOffsetSeconds);
    elMetricSolar.textContent = `${solarClock} (in ${formatDurationCompact(circadian.solarCountdownMs)})`;
  } else {
    elCircadianPhaseBadge.textContent = isOffline ? "OFFLINE" : "LOADING";
    elCircadianCountdown.textContent = "--";
    elCircadianGuidance.textContent = isOffline
      ? "Unable to reach Open-Meteo. Tap Refresh to retry."
      : "Fetching solar schedule from Open-Meteo...";
  }

  // Page 2 DOM
  if (barometric) {
    elPressureStatusBadge.textContent = barometric.statusLabel;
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
    elPressureCue.textContent = barometric.cue;
  }

  if (airQuality) {
    elAirAqi.textContent =
      airQuality.usAqi !== null ? `AQI ${airQuality.usAqi} (${airQuality.tierLabel})` : "AQI --";
    elAirPm25.textContent =
      airQuality.pm25 !== null ? `PM2.5 ${airQuality.pm25.toFixed(1)} µg/m³` : "PM2.5 -- µg/m³";
    elAirCue.textContent = airQuality.cue;
  }

  // Page 3 DOM
  const remaining = getRemainingMs(focusTimer, nowMs);
  elFocusClock.textContent = formatCountdownMMSS(remaining);
  elFocusStatusBadge.textContent = focusTimer.status.toUpperCase();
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
      ? "Pause Focus"
      : focusTimer.status === "paused"
        ? "Resume Focus"
        : `Start ${focusTimer.presetMinutes}m Focus`;

  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    const val = Number(btn.dataset.preset);
    btn.classList.toggle("active", val === focusTimer.presetMinutes);
  });

  const todayKey = toLocalDateKey(nowMs);
  const entry = getTodayEntry(checkInStore, todayKey);
  const doneCount = countCheckedItems(entry);
  elStreakBadge.textContent = `Streak: ${checkInStore.streak}d`;
  elCheckinCount.textContent = `${doneCount}/3 today${doneCount === 3 ? " · FULL" : ""}`;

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
  if (userInitiated) flashBanner("Syncing Open-Meteo...", 2000);
  renderAll();

  try {
    const fresh = await fetchEnvironmentData(activeLocation);
    envCache = fresh;
    isOffline = false;
    saveEnvironmentCache(fresh);
    log(
      `Synced ${fresh.locationLabel}: cloud=${fresh.forecast.cloudCoverPct}% p=${fresh.forecast.surfacePressureHpa ?? "--"}hPa aqi=${fresh.airQuality?.usAqi ?? "--"}`
    );
    if (userInitiated) flashBanner("Updated from Open-Meteo", 1800);
  } catch (err) {
    isOffline = true;
    log(`Open-Meteo fetch failed (using cache if available): ${String(err)}`);
    if (userInitiated) flashBanner("Offline - using cached data", 2800);
  } finally {
    isFetching = false;
    renderAll();
  }
}

async function detectLiveLocation(explicitRequest: boolean): Promise<void> {
  // 1. Try Even App Bridge location first if running inside Even App WebView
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

  // 2. Fall back to Browser Geolocation API without blocking startup
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    if (explicitRequest) flashBanner("Geolocation unavailable - using city preset");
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
      if (explicitRequest) flashBanner("GPS declined - using preset city");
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

  const anchorVal =
    prefs.caffeineAnchorMode === "bedtime"
      ? `bedtime:${prefs.targetBedtimeHour}`
      : `sunset:${prefs.caffeineBeforeSunsetMinutes}`;
  if ([...elCaffeineAnchorSelect.options].some((o) => o.value === anchorVal)) {
    elCaffeineAnchorSelect.value = anchorVal;
  }
}

function bindDomEvents(): void {
  elBtnViewMode.onclick = () => toggleViewMode();
  document.getElementById("btnPrevPage")!.onclick = () => {
    setPage(((prefs.activePage + 2) % 3) as HudPage);
  };
  document.getElementById("btnNextPage")!.onclick = () => {
    setPage(((prefs.activePage + 1) % 3) as HudPage);
  };
  document.getElementById("btnTapAction")!.onclick = () => {
    if (prefs.viewMode === "card") {
      prefs = { ...prefs, viewMode: "expanded" };
      savePreferences(prefs);
      renderAll();
    } else if (prefs.activePage === 2) {
      handleToggleFocusTimer();
    } else {
      void refreshEnvironment(true);
    }
  };
  document.getElementById("btnHoldAction")!.onclick = () => handleLongPressAction();
  elBtnDoubleTap.onclick = () => handleDoubleTapAction();

  for (let p = 0; p < 3; p++) {
    const tab = document.getElementById(`tabPage${p}`);
    tab?.addEventListener("click", () => {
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

  document.getElementById("btnUseGps")!.onclick = () => void detectLiveLocation(true);
  document.getElementById("btnRefresh")!.onclick = () => void refreshEnvironment(true);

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
  document.getElementById("btnTimerReset")!.onclick = () => handleResetFocusTimer();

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

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      reconcileFocusNow();
      renderAll();
    }
  });
}

async function boot(): Promise<void> {
  // Ensure declarative Glasses Widget localStorage config keys exist on first boot
  try {
    if (!window.localStorage.getItem(STORAGE_KEYS.widgetLat)) {
      window.localStorage.setItem(STORAGE_KEYS.widgetLat, activeLocation.latitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetLon, activeLocation.longitude.toFixed(4));
      window.localStorage.setItem(STORAGE_KEYS.widgetCity, activeLocation.label.slice(0, 24));
    }
  } catch {
    // ignore restricted WebView storage errors
  }
  populateControls();
  bindDomEvents();
  reconcileFocusNow();
  renderAll();

  // Immediately fetch for current preset/saved location (zero-setup, non-blocking)
  const cache = getMatchingCache();
  if (!cache || Date.now() - cache.fetchedAtMs > STALE_CACHE_MS) {
    void refreshEnvironment(false);
  }

  // Connect Even G2 bridge in parallel, then opportunistically try non-blocking GPS
  // on first launch (when no saved location exists yet) or if user previously chose GPS.
  const hasSavedLocation = (() => {
    try {
      return Boolean(window.localStorage.getItem(STORAGE_KEYS.location));
    } catch {
      return false;
    }
  })();

  const connected = await hudController.connect();
  if (connected) {
    // Force initial push to glasses now that bridge is ready
    lastMirrorSignature = "";
    renderAll();
  }

  if (!hasSavedLocation || activeLocation.source === "geolocation" || activeLocation.source === "bridge") {
    void detectLiveLocation(false);
  }

  // Lightweight 1s tick: only triggers DOM/G2 updates when rendered string actually changes
  setInterval(() => {
    reconcileFocusNow();
    renderAll();
  }, 1000);

  // Periodic weather & air quality auto-refresh (12 min)
  setInterval(() => {
    void refreshEnvironment(false);
  }, REFRESH_INTERVAL_MS);
}

void boot();
