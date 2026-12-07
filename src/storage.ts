import { detectDefaultCityPreset, findCityPreset, presetToLocation } from "./cities";
import {
  computeConsecutiveStreak,
  createInitialCheckInStore,
  createInitialFocusTimer,
  FOCUS_PRESETS,
  toLocalDateKey,
} from "./focusCheckin";
import type {
  ActiveLocation,
  AppPreferences,
  CachedEnvironmentData,
  DailyCheckInEntry,
  DailyCheckInStore,
  FocusPresetMinutes,
  FocusTimerState,
} from "./types";

export const STORAGE_KEYS = {
  location: "edc_location_v1",
  envCache: "edc_env_cache_v1",
  focusTimer: "edc_focus_timer_v1",
  checkIn: "edc_checkin_v1",
  prefs: "edc_prefs_v1",
  widgetLat: "edc_widget_lat",
  widgetLon: "edc_widget_lon",
  widgetCity: "edc_widget_city",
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

export function defaultPreferences(): AppPreferences {
  return {
    caffeineAnchorMode: "sunset",
    caffeineBeforeSunsetMinutes: 180,
    targetBedtimeHour: 23,
    activePage: 0,
    viewMode: "expanded",
  };
}

export function loadPreferences(storage?: StorageLike | null): AppPreferences {
  const saved = readJson<Partial<AppPreferences>>(STORAGE_KEYS.prefs, storage);
  const base = defaultPreferences();
  if (!saved || typeof saved !== "object") return base;
  return {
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
    activePage: saved.activePage === 0 || saved.activePage === 1 || saved.activePage === 2 ? saved.activePage : 0,
    viewMode: saved.viewMode === "card" ? "card" : "expanded",
  };
}

export function savePreferences(prefs: AppPreferences, storage?: StorageLike | null): boolean {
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
    const presetId = typeof saved.presetId === "string" ? saved.presetId : findCityPreset("tokyo").id;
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

export function saveLocation(loc: ActiveLocation, storage?: StorageLike | null): boolean {
  const ok = writeJson(STORAGE_KEYS.location, loc, storage);
  const s = resolveStorage(storage);
  if (s) {
    try {
      // Mirror plain string keys for the official declarative Glasses Widget config bindings
      s.setItem(STORAGE_KEYS.widgetLat, loc.latitude.toFixed(4));
      s.setItem(STORAGE_KEYS.widgetLon, loc.longitude.toFixed(4));
      s.setItem(STORAGE_KEYS.widgetCity, loc.label.slice(0, 24));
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

  // Guard against corrupt running state missing startedAt
  if (status === "running" && startedAt === null) {
    return createInitialFocusTimer(presetMinutes);
  }

  return {
    presetMinutes,
    status,
    startedAt,
    durationMs,
    remainingAtPauseMs,
    lastCompletedDate: typeof saved.lastCompletedDate === "string" ? saved.lastCompletedDate : null,
    completedCountToday:
      typeof saved.completedCountToday === "number" && saved.completedCountToday >= 0
        ? Math.floor(saved.completedCountToday)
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
    cleanDays[key] = {
      morningDaylight: Boolean(val.morningDaylight),
      caffeineCutoff: Boolean(val.caffeineCutoff),
      focusBlock: Boolean(val.focusBlock),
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
