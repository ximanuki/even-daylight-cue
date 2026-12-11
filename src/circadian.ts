import type {
  AppPreferences,
  CircadianPhaseId,
  CircadianSnapshot,
  CloudSkyCategory,
  ForecastPayload,
} from "./types";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export interface DaylightRecommendation {
  cloudCategory: CloudSkyCategory;
  recommendedMinutes: number;
  summary: string;
}

/**
 * Compute cloudy-day recommended outdoor morning light duration.
 * - Clear (<30%): ~10 min
 * - Partly cloudy (30-54%): ~15 min; (55-74%): ~20 min
 * - Overcast / heavy cloud (75-89%): ~25 min; (>=90%): ~30 min
 */
export function computeMorningLightDuration(cloudCoverPct: number): DaylightRecommendation {
  const clamped = Math.max(0, Math.min(100, Math.round(cloudCoverPct)));
  if (clamped < 30) {
    return {
      cloudCategory: "CLEAR",
      recommendedMinutes: 10,
      summary: `Clear sky (${clamped}% cloud) - ~10m outdoor daylight`,
    };
  }
  if (clamped < 55) {
    return {
      cloudCategory: "PARTLY_CLOUDY",
      recommendedMinutes: 15,
      summary: `Partly cloudy (${clamped}% cloud) - ~15m outdoor daylight`,
    };
  }
  if (clamped < 75) {
    return {
      cloudCategory: "PARTLY_CLOUDY",
      recommendedMinutes: 20,
      summary: `Broken clouds (${clamped}% cloud) - ~20m outdoor daylight`,
    };
  }
  if (clamped < 90) {
    return {
      cloudCategory: "OVERCAST",
      recommendedMinutes: 25,
      summary: `Overcast (${clamped}% cloud) - ~25m outdoor daylight`,
    };
  }
  return {
    cloudCategory: "OVERCAST",
    recommendedMinutes: 30,
    summary: `Heavy overcast (${clamped}% cloud) - ~30m outdoor daylight`,
  };
}

/** Format a positive duration in ms as compact human-readable countdown (e.g. "2h 15m", "42m", "<1m"). */
export function formatDurationCompact(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / MINUTE_MS);
  if (totalMinutes <= 0) {
    return safeMs > 0 ? "<1m" : "0m";
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

/** Format an epoch timestamp in the target location's UTC offset as HH:MM (timezone-independent). */
export function formatLocalClock(epochMs: number, utcOffsetSeconds: number): string {
  const shifted = new Date(epochMs + utcOffsetSeconds * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Pick the active solar day (sunrise, sunset, and next sunrise) for `nowMs`.
 * Supports Open-Meteo `past_days=1&forecast_days=2` (3 daily entries) or 2-day arrays.
 */
export function selectSolarDay(
  nowMs: number,
  dailySunriseSec: number[],
  dailySunsetSec: number[]
): { sunriseMs: number; sunsetMs: number; nextSunriseMs: number } {
  const count = Math.min(dailySunriseSec.length, dailySunsetSec.length);
  if (count === 0) {
    // Graceful synthetic fallback if API omits daily values
    const base = Math.floor(nowMs / DAY_MS) * DAY_MS;
    return {
      sunriseMs: base + 6 * HOUR_MS,
      sunsetMs: base + 18 * HOUR_MS,
      nextSunriseMs: base + 30 * HOUR_MS,
    };
  }

  const pairs = Array.from({ length: count }, (_, idx) => ({
    sunriseMs: dailySunriseSec[idx] * 1000,
    sunsetMs: dailySunsetSec[idx] * 1000,
  })).sort((a, b) => a.sunriseMs - b.sunriseMs);

  // Find the latest solar day whose sunrise has already passed
  let activeIdx = -1;
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].sunriseMs <= nowMs) {
      activeIdx = i;
    }
  }

  if (activeIdx === -1) {
    // If nowMs is >= 24h earlier than the first cached solar day (e.g. clock offset or multi-day shift),
    // roll the solar day back in whole 24h steps so sunrise/sunset align with nowMs's day (< 24h countdown).
    if (pairs[0].sunriseMs - nowMs >= DAY_MS) {
      const shiftDays = Math.floor((nowMs - pairs[0].sunriseMs) / DAY_MS);
      const sunriseMs = pairs[0].sunriseMs + shiftDays * DAY_MS;
      const sunsetMs = pairs[0].sunsetMs + shiftDays * DAY_MS;
      return {
        sunriseMs,
        sunsetMs,
        nextSunriseMs: sunriseMs + DAY_MS,
      };
    }
    // Current time is within <24h before the first sunrise in the array (pre-dawn)
    return {
      sunriseMs: pairs[0].sunriseMs,
      sunsetMs: pairs[0].sunsetMs,
      nextSunriseMs: pairs[0].sunriseMs,
    };
  }

  const current = pairs[activeIdx];
  if (activeIdx === pairs.length - 1 && nowMs - current.sunriseMs >= DAY_MS) {
    // Stale offline cache (>24h past the latest cached solar day): roll forward in whole 24h steps
    const shiftDays = Math.floor((nowMs - current.sunriseMs) / DAY_MS);
    const sunriseMs = current.sunriseMs + shiftDays * DAY_MS;
    const sunsetMs = current.sunsetMs + shiftDays * DAY_MS;
    return {
      sunriseMs,
      sunsetMs,
      nextSunriseMs: sunriseMs + DAY_MS,
    };
  }

  const nextSunriseMs =
    activeIdx + 1 < pairs.length
      ? pairs[activeIdx + 1].sunriseMs
      : current.sunriseMs + DAY_MS;

  return {
    sunriseMs: current.sunriseMs,
    sunsetMs: current.sunsetMs,
    nextSunriseMs,
  };
}

/** Compute caffeine cutoff timestamp for the active solar day. */
export function computeCaffeineCutoffMs(
  sunriseMs: number,
  sunsetMs: number,
  utcOffsetSeconds: number,
  prefs?: Partial<Pick<AppPreferences, "caffeineAnchorMode" | "caffeineBeforeSunsetMinutes" | "targetBedtimeHour">>
): number {
  const mode = prefs?.caffeineAnchorMode ?? "sunset";
  const morningEndMs = sunriseMs + 2 * HOUR_MS;

  let rawCutoffMs: number;
  if (mode === "bedtime") {
    const bedtimeHour = prefs?.targetBedtimeHour ?? 23;
    const cutoffLocalHour = Math.max(8, Math.min(20, bedtimeHour - 9));
    // Anchor to the same local calendar day as sunriseMs
    const localSunrise = new Date(sunriseMs + utcOffsetSeconds * 1000);
    const localMidnightUtcMs =
      Date.UTC(
        localSunrise.getUTCFullYear(),
        localSunrise.getUTCMonth(),
        localSunrise.getUTCDate()
      ) -
      utcOffsetSeconds * 1000;
    rawCutoffMs = localMidnightUtcMs + cutoffLocalHour * HOUR_MS;
  } else {
    const leadMin = Math.max(60, Math.min(360, prefs?.caffeineBeforeSunsetMinutes ?? 180));
    rawCutoffMs = sunsetMs - leadMin * MINUTE_MS;
  }

  // Clamp within [morningEndMs + 30m, sunsetMs - 30m] when solar day allows it
  const minAllowed = Math.min(sunsetMs - 30 * MINUTE_MS, morningEndMs + 30 * MINUTE_MS);
  const maxAllowed = Math.max(minAllowed, sunsetMs - 30 * MINUTE_MS);
  return Math.max(minAllowed, Math.min(maxAllowed, rawCutoffMs));
}

export function computeCircadianSnapshot(
  forecast: ForecastPayload,
  nowMs: number,
  prefs?: Partial<Pick<AppPreferences, "caffeineAnchorMode" | "caffeineBeforeSunsetMinutes" | "targetBedtimeHour">>
): CircadianSnapshot {
  const { sunriseMs, sunsetMs, nextSunriseMs } = selectSolarDay(
    nowMs,
    forecast.dailySunriseSec,
    forecast.dailySunsetSec
  );

  const cloudCoverPct = Math.max(0, Math.min(100, Math.round(forecast.cloudCoverPct)));
  const uvIndex =
    forecast.uvIndex !== null && Number.isFinite(forecast.uvIndex)
      ? Math.max(0, Math.round(forecast.uvIndex * 10) / 10)
      : null;
  const daylight = computeMorningLightDuration(cloudCoverPct);

  const morningEndMs = Math.min(sunriseMs + 2 * HOUR_MS, sunsetMs);
  const caffeineCutoffMs = computeCaffeineCutoffMs(
    sunriseMs,
    sunsetMs,
    forecast.utcOffsetSeconds,
    prefs
  );

  // Deep work peak runs from sunrise+2h up to min(sunrise+6h, caffeineCutoff - 60m)
  // so that CAFFEINE_CUTOFF always gets a clear countdown window even on short winter days.
  const preferredDeepWorkEnd = sunriseMs + 6 * HOUR_MS;
  const maxDeepWorkBeforeCutoff = Math.max(morningEndMs, caffeineCutoffMs - 60 * MINUTE_MS);
  const deepWorkEndMs = Math.min(preferredDeepWorkEnd, maxDeepWorkBeforeCutoff);

  const isPreSunrise = nowMs < sunriseMs;
  const isPostSunsetWindDown = nowMs >= sunsetMs;
  const isPastCaffeineCutoff = nowMs >= caffeineCutoffMs || isPreSunrise;
  const caffeineCountdownMs = isPastCaffeineCutoff ? 0 : Math.max(0, caffeineCutoffMs - nowMs);

  let phase: CircadianPhaseId;
  let phaseLabel: string;
  let phaseCountdownMs: number;
  let phaseCountdownLabel: string;
  let guidance: string;

  if (isPreSunrise) {
    phase = "SUNSET";
    phaseLabel = "PRE-DAWN WIND-DOWN";
    phaseCountdownMs = Math.max(0, sunriseMs - nowMs);
    phaseCountdownLabel = `Sunrise in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = `Keep light low until sunrise; plan ${daylight.recommendedMinutes}m outdoor light after dawn`;
  } else if (nowMs < morningEndMs) {
    phase = "MORNING_LIGHT";
    phaseLabel = "MORNING LIGHT WINDOW";
    phaseCountdownMs = Math.max(0, morningEndMs - nowMs);
    phaseCountdownLabel = `Window closes in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = daylight.summary;
  } else if (nowMs < deepWorkEndMs) {
    phase = "DEEP_WORK_PEAK";
    phaseLabel = "DEEP WORK PEAK";
    phaseCountdownMs = Math.max(0, deepWorkEndMs - nowMs);
    phaseCountdownLabel = `Peak ends in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = "Prime cognitive window — tackle high-focus work now";
  } else if (nowMs < caffeineCutoffMs) {
    phase = "CAFFEINE_CUTOFF";
    phaseLabel = "CAFFEINE CUTOFF";
    phaseCountdownMs = Math.max(0, caffeineCutoffMs - nowMs);
    phaseCountdownLabel = `Cutoff in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = "Last window for caffeine before afternoon taper";
  } else if (nowMs < sunsetMs) {
    phase = "SUNSET";
    phaseLabel = "SUNSET APPROACH";
    phaseCountdownMs = Math.max(0, sunsetMs - nowMs);
    phaseCountdownLabel = `Sunset in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = "Avoid caffeine now for better sleep — switch to water/decaf";
  } else {
    phase = "SUNSET";
    phaseLabel = "POST-SUNSET WIND-DOWN";
    phaseCountdownMs = Math.max(0, nextSunriseMs - nowMs);
    phaseCountdownLabel = `Next sunrise in ${formatDurationCompact(phaseCountdownMs)}`;
    guidance = "Dim overhead screens & keep evening light warm until sleep";
  }

  const cutoffClock = formatLocalClock(caffeineCutoffMs, forecast.utcOffsetSeconds);
  const caffeineCue = isPastCaffeineCutoff
    ? `Avoid caffeine after ${cutoffClock} for better sleep`
    : `Caffeine OK until ${cutoffClock} (in ${formatDurationCompact(caffeineCountdownMs)})`;

  const solarEventLabel: "Sunset" | "Next Sunrise" =
    isPreSunrise || isPostSunsetWindDown ? "Next Sunrise" : "Sunset";
  const solarCountdownMs = isPreSunrise
    ? Math.max(0, sunriseMs - nowMs)
    : isPostSunsetWindDown
      ? Math.max(0, nextSunriseMs - nowMs)
      : Math.max(0, sunsetMs - nowMs);

  return {
    phase,
    phaseLabel,
    isPostSunsetWindDown,
    isPreSunrise,
    phaseCountdownMs,
    phaseCountdownLabel,
    guidance,
    cloudCoverPct,
    cloudCategory: daylight.cloudCategory,
    recommendedLightMinutes: daylight.recommendedMinutes,
    uvIndex,
    sunriseMs,
    morningEndMs,
    deepWorkEndMs,
    caffeineCutoffMs,
    sunsetMs,
    nextSunriseMs,
    caffeineCountdownMs,
    isPastCaffeineCutoff,
    caffeineCue,
    solarEventLabel,
    solarCountdownMs,
    utcOffsetSeconds: forecast.utcOffsetSeconds,
  };
}
