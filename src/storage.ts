import {
  detectDefaultCityPreset,
  findCityPreset,
  getLocalizedLocationLabel,
  presetToLocation,
} from "./cities";
import {
  computeConsecutiveStreak,
  createInitialCheckInStore,
  createInitialFocusTimer,
  FOCUS_PRESETS,
  toLocalDateKey,
} from "./focusCheckin";
import { detectInitialLanguage, getStrings, isSupportedLanguage } from "./i18n";
import type {
  ActiveLocation,
  AppPreferences,
  CachedEnvironmentData,
  DailyCheckInEntry,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusSessionMode,
  FocusTimerState,
  LanguageCode,
} from "./types";

export const STORAGE_KEYS = {
  location: "edc_location_v1",
  envCache: "edc_env_cache_v1",
  focusTimer: "edc_focus_timer_v1",
  checkIn: "edc_checkin_v1",
  prefs: "edc_prefs_v1",
  language: "edc_language",
  widgetLat: "edc_widget_lat",
  widgetLon: "edc_widget_lon",
  widgetCity: "edc_widget_city",
  widgetCityId: "edc_widget_city_id",
  widgetTitle: "edc_widget_title",
  widgetLblCloud: "edc_widget_lbl_cloud",
  widgetLblBaro: "edc_widget_lbl_baro",
  widgetLblRise: "edc_widget_lbl_rise",
  widgetLblSet: "edc_widget_lbl_set",
  widgetFoot: "edc_widget_foot",
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(custom?: StorageLike | null): StorageLike | null {
  if (custom !== undefined) return custom;
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted WebView or private mode
  }
  return null;
}

function readJson<T>(key: string, storage?: StorageLike | null): T | null {
  const s = resolveStorage(storage);
  if (!s) return null;
  try {
    const raw = s.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown, storage?: StorageLike | null): boolean {
  const s = resolveStorage(storage);
  if (!s) return false;
  try {
    s.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** Mirror localized Official Glasses Widget labels into localStorage. */
export function syncWidgetLanguageKeys(lang: LanguageCode, storage?: StorageLike | null): void {
  const s = resolveStorage(storage);
  if (!s) return;
  const t = getStrings(lang);
  try {
    s.setItem(STORAGE_KEYS.language, lang);
    s.setItem(STORAGE_KEYS.widgetTitle, t.widgetTitle);
    s.setItem(STORAGE_KEYS.widgetLblCloud, t.widgetLblCloud);
    s.setItem(STORAGE_KEYS.widgetLblBaro, t.widgetLblBaro);
    s.setItem(STORAGE_KEYS.widgetLblRise, t.widgetLblRise);
    s.setItem(STORAGE_KEYS.widgetLblSet, t.widgetLblSet);
    s.setItem(STORAGE_KEYS.widgetFoot, t.widgetFoot);
    const savedLoc = readJson<Partial<ActiveLocation>>(STORAGE_KEYS.location, s);
    if (savedLoc && typeof savedLoc.label === "string") {
      const loc: ActiveLocation = {
        source:
          savedLoc.source === "geolocation" || savedLoc.source === "bridge" || savedLoc.source === "preset"
            ? savedLoc.source
            : "preset",
        presetId: typeof savedLoc.presetId === "string" ? savedLoc.presetId : "tokyo",
        label: savedLoc.label,
        latitude: typeof savedLoc.latitude === "number" ? savedLoc.latitude : 35.6762,
        longitude: typeof savedLoc.longitude === "number" ? savedLoc.longitude : 139.6503,
      };
      s.setItem(
        STORAGE_KEYS.widgetCity,
        getLocalizedLocationLabel(loc, lang, t.gpsCurrentLabel).slice(0, 24)
      );
    }
  } catch {
    // ignore storage errors in restricted webviews
  }
}

export function defaultPreferences(): AppPreferences {
  return {
    language: detectInitialLanguage(),
    languageMode: "auto",
    caffeineAnchorMode: "sunset",
    caffeineBeforeSunsetMinutes: 180,
    targetBedtimeHour: 23,
    activePage: 0,
    viewMode: "expanded",
    waterGoalCups: 8,
    autoPauseOnRemove: true,
    imuPostureCueEnabled: false,
  };
}

/**
 * Resolve the value written to Even App native `edc_language` for the Official Glasses Widget:
 * - Explicit user selection (`languageMode === "manual"`): always send exact `prefs.language`
 * - Auto-detected non-English locale (`ja/zh/ko/de/fr/es/it`): send exact detected code
 * - Unconfirmed auto-detected `"en"` (ambiguous on iOS WKWebView): send `"auto"` so the
 *   Worker's `Accept-Language` + `cf.country` chain can localize the Widget accurately.
 */
export function resolveWidgetBridgeLanguage(
  prefs: Pick<AppPreferences, "language" | "languageMode">
): string {
  if (prefs.languageMode === "manual") return prefs.language;
  if (prefs.language !== "en") return prefs.language;
  return "auto";
}

export function loadPreferences(storage?: StorageLike | null): AppPreferences {
  const saved = readJson<Partial<AppPreferences>>(STORAGE_KEYS.prefs, storage);
  const base = defaultPreferences();
  const s = resolveStorage(storage);
  let langFromKey: LanguageCode | null = null;
  try {
    const rawLang = s?.getItem(STORAGE_KEYS.language);
    if (rawLang && rawLang !== "auto" && isSupportedLanguage(rawLang)) {
      langFromKey = rawLang;
    }
  } catch {
    // ignore
  }

  if (!saved || typeof saved !== "object") {
    return {
      ...base,
      language: langFromKey ?? base.language,
      languageMode: langFromKey && langFromKey !== "en" ? "manual" : "auto",
    };
  }
  const waterGoal =
    typeof saved.waterGoalCups === "number" &&
    Number.isFinite(saved.waterGoalCups) &&
    saved.waterGoalCups >= 4 &&
    saved.waterGoalCups <= 16
      ? Math.round(saved.waterGoalCups)
      : base.waterGoalCups;

  const resolvedLang =
    langFromKey ?? (isSupportedLanguage(saved.language) ? saved.language : base.language);
  /**
   * Legacy v0.6.0 -> v0.6.1 migration policy:
   * v0.6.0 Private Beta persisted `"en"` in `edc_language` without any `languageMode`
   * provenance key, making an iOS WKWebView auto-fallback `"en"` indistinguishable from
   * a manual English pick. Intentionally migrating missing `languageMode` + `"en"` to
   * `"auto"` allows non-English beta testers to recover automatically to device/geo
   * localization without a blocking prompt; legacy non-English (`"ja"`, etc.) still
   * bridges its exact code, and any v0.6.1+ explicit `#langSelect` change persists
   * `languageMode: "manual"` permanently.
   */
  const resolvedMode =
    saved.languageMode === "manual" || saved.languageMode === "auto"
      ? saved.languageMode
      : "auto";

  return {
    language: resolvedLang,
    languageMode: resolvedMode,
    caffeineAnchorMode: saved.caffeineAnchorMode === "bedtime" ? "bedtime" : "sunset",
    caffeineBeforeSunsetMinutes:
      typeof saved.caffeineBeforeSunsetMinutes === "number" &&
      saved.caffeineBeforeSunsetMinutes >= 60 &&
      saved.caffeineBeforeSunsetMinutes <= 360
        ? saved.caffeineBeforeSunsetMinutes
        : base.caffeineBeforeSunsetMinutes,
    targetBedtimeHour:
      typeof saved.targetBedtimeHour === "number" &&
      saved.targetBedtimeHour >= 19 &&
      saved.targetBedtimeHour <= 26
        ? saved.targetBedtimeHour
        : base.targetBedtimeHour,
    activePage:
      saved.activePage === 0 ||
      saved.activePage === 1 ||
      saved.activePage === 2 ||
      saved.activePage === 3
        ? saved.activePage
        : 0,
    viewMode: saved.viewMode === "card" ? "card" : "expanded",
    waterGoalCups: waterGoal,
    autoPauseOnRemove:
      typeof saved.autoPauseOnRemove === "boolean"
        ? saved.autoPauseOnRemove
        : base.autoPauseOnRemove,
    imuPostureCueEnabled:
      typeof saved.imuPostureCueEnabled === "boolean"
        ? saved.imuPostureCueEnabled
        : base.imuPostureCueEnabled,
  };
}

export function savePreferences(prefs: AppPreferences, storage?: StorageLike | null): boolean {
  syncWidgetLanguageKeys(prefs.language, storage);
  return writeJson(STORAGE_KEYS.prefs, prefs, storage);
}

export function loadLocation(storage?: StorageLike | null): ActiveLocation {
  const saved = readJson<Partial<ActiveLocation>>(STORAGE_KEYS.location, storage);
  if (
    saved &&
    typeof saved.latitude === "number" &&
    Number.isFinite(saved.latitude) &&
    typeof saved.longitude === "number" &&
    Number.isFinite(saved.longitude) &&
    typeof saved.label === "string" &&
    saved.label.trim().length > 0
  ) {
    const presetId =
      typeof saved.presetId === "string" ? saved.presetId : findCityPreset("tokyo").id;
    const source =
      saved.source === "geolocation" || saved.source === "bridge" || saved.source === "preset"
        ? saved.source
        : "preset";
    return {
      source,
      presetId,
      label: saved.label.trim(),
      latitude: saved.latitude,
      longitude: saved.longitude,
    };
  }
  return presetToLocation(detectDefaultCityPreset());
}

export function saveLocation(
  loc: ActiveLocation,
  storage?: StorageLike | null,
  lang?: LanguageCode
): boolean {
  const ok = writeJson(STORAGE_KEYS.location, loc, storage);
  const s = resolveStorage(storage);
  if (s) {
    try {
      s.setItem(STORAGE_KEYS.widgetLat, loc.latitude.toFixed(4));
      s.setItem(STORAGE_KEYS.widgetLon, loc.longitude.toFixed(4));
      s.setItem(STORAGE_KEYS.widgetCityId, loc.source === "preset" ? loc.presetId : "");
      const cityLabel = lang
        ? getLocalizedLocationLabel(loc, lang, getStrings(lang).gpsCurrentLabel)
        : loc.label;
      s.setItem(STORAGE_KEYS.widgetCity, cityLabel.slice(0, 24));
    } catch {
      // Ignore storage quota errors for optional widget mirror keys
    }
  }
  return ok;
}

export function loadEnvironmentCache(storage?: StorageLike | null): CachedEnvironmentData | null {
  const saved = readJson<CachedEnvironmentData>(STORAGE_KEYS.envCache, storage);
  if (
    !saved ||
    typeof saved !== "object" ||
    typeof saved.fetchedAtMs !== "number" ||
    !saved.forecast ||
    !Array.isArray(saved.forecast.dailySunriseSec)
  ) {
    return null;
  }
  return saved;
}

export function saveEnvironmentCache(
  cache: CachedEnvironmentData,
  storage?: StorageLike | null
): boolean {
  return writeJson(STORAGE_KEYS.envCache, cache, storage);
}

export function loadFocusTimer(storage?: StorageLike | null): FocusTimerState {
  const saved = readJson<Partial<FocusTimerState>>(STORAGE_KEYS.focusTimer, storage);
  const fallback = createInitialFocusTimer(25);
  if (!saved || typeof saved !== "object") return fallback;

  const presetMinutes: FocusPresetMinutes = FOCUS_PRESETS.includes(
    saved.presetMinutes as FocusPresetMinutes
  )
    ? (saved.presetMinutes as FocusPresetMinutes)
    : 25;

  const sessionMode: FocusSessionMode = saved.sessionMode === "break" ? "break" : "focus";

  const status =
    saved.status === "idle" ||
    saved.status === "running" ||
    saved.status === "paused" ||
    saved.status === "completed"
      ? saved.status
      : "idle";

  const startedAt =
    typeof saved.startedAt === "number" && Number.isFinite(saved.startedAt)
      ? saved.startedAt
      : null;

  const durationMs =
    typeof saved.durationMs === "number" && Number.isFinite(saved.durationMs) && saved.durationMs > 0
      ? saved.durationMs
      : presetMinutes * 60_000;

  const remainingAtPauseMs =
    typeof saved.remainingAtPauseMs === "number" && Number.isFinite(saved.remainingAtPauseMs)
      ? Math.max(0, saved.remainingAtPauseMs)
      : null;

  if (status === "running" && startedAt === null) {
    return createInitialFocusTimer(presetMinutes);
  }

  return {
    presetMinutes,
    sessionMode,
    status,
    startedAt,
    durationMs,
    remainingAtPauseMs,
    pausedByRemove: Boolean(saved.pausedByRemove),
    lastCompletedDate: typeof saved.lastCompletedDate === "string" ? saved.lastCompletedDate : null,
    completedCountToday:
      typeof saved.completedCountToday === "number" && saved.completedCountToday >= 0
        ? Math.floor(saved.completedCountToday)
        : 0,
    completedFocusMinutesToday:
      typeof saved.completedFocusMinutesToday === "number" &&
      saved.completedFocusMinutesToday >= 0
        ? Math.floor(saved.completedFocusMinutesToday)
        : 0,
  };
}

export function saveFocusTimer(state: FocusTimerState, storage?: StorageLike | null): boolean {
  return writeJson(STORAGE_KEYS.focusTimer, state, storage);
}

export function loadCheckInStore(
  nowMs: number = Date.now(),
  storage?: StorageLike | null
): DailyCheckInStore {
  const saved = readJson<Partial<DailyCheckInStore>>(STORAGE_KEYS.checkIn, storage);
  if (!saved || typeof saved !== "object" || !saved.days || typeof saved.days !== "object") {
    return createInitialCheckInStore();
  }
  const cleanDays: Record<string, DailyCheckInEntry> = {};
  for (const [key, val] of Object.entries(saved.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !val || typeof val !== "object") continue;
    const raw = val as Partial<DailyCheckInEntry>;
    cleanDays[key] = {
      morningDaylight: Boolean(raw.morningDaylight),
      caffeineCutoff: Boolean(raw.caffeineCutoff),
      focusBlock: Boolean(raw.focusBlock),
      waterCups:
        typeof raw.waterCups === "number" && Number.isFinite(raw.waterCups) && raw.waterCups >= 0
          ? Math.floor(raw.waterCups)
          : 0,
      caffeineCups:
        typeof raw.caffeineCups === "number" &&
        Number.isFinite(raw.caffeineCups) &&
        raw.caffeineCups >= 0
          ? Math.floor(raw.caffeineCups)
          : 0,
      caffeineAfterCutoffCups:
        typeof raw.caffeineAfterCutoffCups === "number" &&
        Number.isFinite(raw.caffeineAfterCutoffCups) &&
        raw.caffeineAfterCutoffCups >= 0
          ? Math.floor(raw.caffeineAfterCutoffCups)
          : 0,
      breatheCountToday:
        typeof raw.breatheCountToday === "number" &&
        Number.isFinite(raw.breatheCountToday) &&
        raw.breatheCountToday >= 0
          ? Math.floor(raw.breatheCountToday)
          : 0,
    };
  }
  const todayKey = toLocalDateKey(nowMs);
  return {
    days: cleanDays,
    streak: computeConsecutiveStreak(cleanDays, todayKey),
  };
}

export function saveCheckInStore(store: DailyCheckInStore, storage?: StorageLike | null): boolean {
  return writeJson(STORAGE_KEYS.checkIn, store, storage);
}
