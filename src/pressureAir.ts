import type {
  AirQualityPayload,
  AirQualitySnapshot,
  AirQualityVerdict,
  AqiTier,
  BarometricSnapshot,
  EverydayWeatherSnapshot,
  ForecastPayload,
  HourlyForecastPoint,
  HumidityComfortTier,
  PressureStatus,
  UvTier,
  WeatherConditionKind,
  WindTier,
} from "./types";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Find the closest non-null hourly surface_pressure sample within `maxSkewSec` of `targetSec`.
 */
export function findPressureNearTime(
  hourlyTimeSec: number[],
  hourlyPressureHpa: Array<number | null>,
  targetSec: number,
  maxSkewSec = 5400
): number | null {
  const len = Math.min(hourlyTimeSec.length, hourlyPressureHpa.length);
  let bestVal: number | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < len; i++) {
    const val = hourlyPressureHpa[i];
    if (val === null || !Number.isFinite(val)) continue;
    const dist = Math.abs(hourlyTimeSec[i] - targetSec);
    if (dist <= maxSkewSec && dist < bestDist) {
      bestDist = dist;
      bestVal = val;
    }
  }
  return bestVal;
}

/**
 * Extract an ordered 12-hour barometric history (hourly points from -12h through current)
 * from the single Open-Meteo forecast payload (which includes `past_days=1`).
 */
export function extractPressureHistory12h(
  forecast: ForecastPayload,
  nowSecOverride?: number
): number[] {
  const refSec = nowSecOverride ?? forecast.currentTimeSec;
  const points: number[] = [];

  for (let h = 12; h >= 1; h--) {
    const sample = findPressureNearTime(
      forecast.hourlyTimeSec,
      forecast.hourlyPressureHpa,
      refSec - h * 3600,
      2400
    );
    if (sample !== null) {
      points.push(round1(sample));
    }
  }

  const current =
    forecast.surfacePressureHpa ??
    findPressureNearTime(forecast.hourlyTimeSec, forecast.hourlyPressureHpa, refSec);
  if (current !== null && Number.isFinite(current)) {
    points.push(round1(current));
  }

  return points;
}

/**
 * Classify 3h / 6h barometric pressure deltas into clear informational cues.
 * - DROP_ALERT: delta3h <= -3.0 hPa OR delta6h <= -5.0 hPa
 * - WATCH:      delta3h <= -1.5 hPa OR delta6h <= -3.0 hPa
 * - RISING:     delta3h >= +1.5 hPa OR delta6h >= +3.0 hPa
 * - STABLE:     otherwise
 */
export function classifyBarometricDeltas(
  currentHpa: number | null,
  delta3h: number | null,
  delta6h: number | null,
  pressureHistory12h: number[] = []
): BarometricSnapshot {
  if (currentHpa === null || !Number.isFinite(currentHpa)) {
    return {
      currentHpa: null,
      delta3h: null,
      delta6h: null,
      pressureHistory12h,
      status: "UNAVAILABLE",
      statusLabel: "UNAVAILABLE",
      cue: "Barometric data unavailable (informational cue only)",
    };
  }

  const cur = round1(currentHpa);
  const d3 = delta3h !== null && Number.isFinite(delta3h) ? round1(delta3h) : null;
  const d6 = delta6h !== null && Number.isFinite(delta6h) ? round1(delta6h) : null;

  let status: PressureStatus = "STABLE";
  let statusLabel = "STABLE";
  let cue = "Pressure steady — normal daily pace";

  if ((d3 !== null && d3 <= -3.0) || (d6 !== null && d6 <= -5.0)) {
    status = "DROP_ALERT";
    statusLabel = "DROP ALERT";
    cue = "Sharp pressure drop — hydrate & pace tasks";
  } else if ((d3 !== null && d3 <= -1.5) || (d6 !== null && d6 <= -3.0)) {
    status = "WATCH";
    statusLabel = "WATCH";
    cue = "Moderate drop — stay hydrated & pace breaks";
  } else if ((d3 !== null && d3 >= 1.5) || (d6 !== null && d6 >= 3.0)) {
    status = "RISING";
    statusLabel = "RISING";
    cue = "Pressure rising steadily — settling trend";
  }

  return {
    currentHpa: cur,
    delta3h: d3,
    delta6h: d6,
    pressureHistory12h,
    status,
    statusLabel,
    cue,
  };
}

export function computeBarometricSnapshot(
  forecast: ForecastPayload,
  nowSecOverride?: number
): BarometricSnapshot {
  const refSec = nowSecOverride ?? forecast.currentTimeSec;
  const currentHpa =
    forecast.surfacePressureHpa ??
    findPressureNearTime(forecast.hourlyTimeSec, forecast.hourlyPressureHpa, refSec);
  const history12h = extractPressureHistory12h(forecast, refSec);

  if (currentHpa === null) {
    return classifyBarometricDeltas(null, null, null, history12h);
  }

  const p3hAgo = findPressureNearTime(
    forecast.hourlyTimeSec,
    forecast.hourlyPressureHpa,
    refSec - 3 * 3600
  );
  const p6hAgo = findPressureNearTime(
    forecast.hourlyTimeSec,
    forecast.hourlyPressureHpa,
    refSec - 6 * 3600
  );

  const delta3h = p3hAgo !== null ? currentHpa - p3hAgo : null;
  const delta6h = p6hAgo !== null ? currentHpa - p6hAgo : null;

  return classifyBarometricDeltas(currentHpa, delta3h, delta6h, history12h);
}

/**
 * Japan-safe Air Quality verdict combining PM2.5 (Japan Ministry of the Environment 35 ug/m3 anchor)
 * and US AQI, always taking the STRICTER (worse) tier so elevated PM2.5 is never understated.
 * - PM2.5: <=15 CLEAN, 15.1..35 FAIR, 35.1..70 ELEVATED, >70 HIGH
 * - US AQI: <=50 CLEAN, 51..100 FAIR, 101..150 ELEVATED, >150 HIGH
 */
export function classifyAirQualityVerdict(
  usAqi: number | null,
  pm25: number | null
): AirQualityVerdict {
  const hasAqi = usAqi !== null && Number.isFinite(usAqi);
  const hasPm = pm25 !== null && Number.isFinite(pm25);
  if (!hasAqi && !hasPm) return "UNAVAILABLE";

  const rankFromPm = (v: number): number => {
    if (v <= 15) return 0;
    if (v <= 35) return 1;
    if (v <= 70) return 2;
    return 3;
  };
  const rankFromAqi = (v: number): number => {
    if (v <= 50) return 0;
    if (v <= 100) return 1;
    if (v <= 150) return 2;
    return 3;
  };

  let worst = -1;
  if (hasPm) worst = Math.max(worst, rankFromPm(pm25!));
  if (hasAqi) worst = Math.max(worst, rankFromAqi(usAqi!));

  if (worst === 0) return "CLEAN";
  if (worst === 1) return "FAIR";
  if (worst === 2) return "ELEVATED";
  return "HIGH";
}

/** Map WMO weather code (with cloud cover fallback) to clean everyday weather category. */
export function classifyWeatherCode(
  code: number | null | undefined,
  cloudCoverPct?: number | null
): WeatherConditionKind {
  if (typeof code === "number" && Number.isFinite(code)) {
    const c = Math.round(code);
    if (c === 0) return "CLEAR";
    if (c === 1 || c === 2) return "PARTLY_CLOUDY";
    if (c === 3) return "CLOUDY";
    if (c === 45 || c === 48) return "FOG";
    if ((c >= 51 && c <= 57)) return "DRIZZLE";
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "RAIN";
    if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return "SNOW";
    if (c >= 95 && c <= 99) return "STORM";
  }
  if (typeof cloudCoverPct === "number" && Number.isFinite(cloudCoverPct)) {
    if (cloudCoverPct < 30) return "CLEAR";
    if (cloudCoverPct < 70) return "PARTLY_CLOUDY";
    return "CLOUDY";
  }
  return "UNKNOWN";
}

/** Humidity comfort tiers: <40% Dry, 40-65% Comfort, >65% Humid. */
export function classifyHumidityComfort(humidityPct: number | null | undefined): HumidityComfortTier {
  if (humidityPct === null || humidityPct === undefined || !Number.isFinite(humidityPct)) {
    return "UNAVAILABLE";
  }
  if (humidityPct < 40) return "DRY";
  if (humidityPct <= 65) return "COMFORT";
  return "HUMID";
}

/** UV intensity tiers for everyday guidance. */
export function classifyUvTier(uvIndex: number | null | undefined): UvTier {
  if (uvIndex === null || uvIndex === undefined || !Number.isFinite(uvIndex)) return "UNAVAILABLE";
  if (uvIndex < 3) return "LOW";
  if (uvIndex < 6) return "MODERATE";
  if (uvIndex < 8) return "HIGH";
  return "VERY_HIGH";
}

/** Wind speed tiers (km/h) for everyday comfort. */
export function classifyWindTier(windSpeedKmh: number | null | undefined): WindTier {
  if (windSpeedKmh === null || windSpeedKmh === undefined || !Number.isFinite(windSpeedKmh)) {
    return "UNAVAILABLE";
  }
  if (windSpeedKmh < 15) return "CALM";
  if (windSpeedKmh < 30) return "BREEZY";
  if (windSpeedKmh < 45) return "WINDY";
  return "STRONG";
}

function findSeriesNear(
  times: number[],
  values: Array<number | null> | undefined,
  targetSec: number,
  maxSkewSec = 5400
): number | null {
  if (!values || values.length === 0) return null;
  const len = Math.min(times.length, values.length);
  let bestVal: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < len; i++) {
    const val = values[i];
    if (val === null || !Number.isFinite(val)) continue;
    const dist = Math.abs(times[i] - targetSec);
    if (dist <= maxSkewSec && dist < bestDist) {
      bestDist = dist;
      bestVal = val;
    }
  }
  return bestVal;
}

/**
 * Compute everyday weather, comfort, umbrella, and 12-hour forecast snapshot
 * from Open-Meteo ForecastPayload.
 */
export function computeEverydayWeatherSnapshot(
  forecast: ForecastPayload,
  nowSecOverride?: number
): EverydayWeatherSnapshot {
  const refSec = nowSecOverride ?? forecast.currentTimeSec;
  const hTimes = forecast.hourlyTimeSec ?? [];
  const hTemps = forecast.hourlyTemperatureC ?? [];
  const hPrecip = forecast.hourlyPrecipProbPct ?? [];
  const hCodes = forecast.hourlyWeatherCode ?? [];
  const hPress = forecast.hourlyPressureHpa ?? [];
  const hHum = forecast.hourlyHumidityPct ?? [];
  const hUv = forecast.hourlyUvIndex ?? [];
  const hWind = forecast.hourlyWindSpeedKmh ?? [];

  const rawTemp =
    forecast.temperatureC !== undefined && forecast.temperatureC !== null && Number.isFinite(forecast.temperatureC)
      ? forecast.temperatureC
      : findSeriesNear(hTimes, hTemps, refSec);
  const rawFeels =
    forecast.apparentTemperatureC !== undefined &&
    forecast.apparentTemperatureC !== null &&
    Number.isFinite(forecast.apparentTemperatureC)
      ? forecast.apparentTemperatureC
      : rawTemp;
  const rawHum =
    forecast.humidityPct !== undefined && forecast.humidityPct !== null && Number.isFinite(forecast.humidityPct)
      ? forecast.humidityPct
      : findSeriesNear(hTimes, hHum, refSec);
  const rawCode =
    forecast.weatherCode !== undefined && forecast.weatherCode !== null && Number.isFinite(forecast.weatherCode)
      ? forecast.weatherCode
      : findSeriesNear(hTimes, hCodes, refSec);
  const rawWind =
    forecast.windSpeedKmh !== undefined && forecast.windSpeedKmh !== null && Number.isFinite(forecast.windSpeedKmh)
      ? forecast.windSpeedKmh
      : findSeriesNear(hTimes, hWind, refSec);
  const rawPrecipNow =
    forecast.precipitationProbPct !== undefined &&
    forecast.precipitationProbPct !== null &&
    Number.isFinite(forecast.precipitationProbPct)
      ? forecast.precipitationProbPct
      : findSeriesNear(hTimes, hPrecip, refSec);
  const rawUv =
    forecast.uvIndex !== null && Number.isFinite(forecast.uvIndex)
      ? forecast.uvIndex
      : findSeriesNear(hTimes, hUv, refSec);

  const tempC = rawTemp !== null ? Math.round(rawTemp) : null;
  const feelsLikeC = rawFeels !== null ? Math.round(rawFeels) : null;
  const humidityPct = rawHum !== null ? Math.max(0, Math.min(100, Math.round(rawHum))) : null;
  const windSpeedKmh = rawWind !== null ? Math.max(0, Math.round(rawWind)) : null;
  const precipProbNowPct =
    rawPrecipNow !== null ? Math.max(0, Math.min(100, Math.round(rawPrecipNow))) : null;
  const uvIndex = rawUv !== null ? Math.max(0, round1(rawUv)) : null;

  const condition = classifyWeatherCode(rawCode, forecast.cloudCoverPct);
  const humidityTier = classifyHumidityComfort(humidityPct);
  const uvTier = classifyUvTier(uvIndex);
  const windTier = classifyWindTier(windSpeedKmh);

  // Extract upcoming 12h hourly forecast (+0h..+12h, snapping to closest hour >= refSec - 1800)
  const hourly12h: HourlyForecastPoint[] = [];
  const baseHourSec = Math.floor(refSec / 3600) * 3600;
  let precipProbMax12hPct: number | null = precipProbNowPct;
  let firstRainHourSec: number | null = null;

  for (let h = 0; h <= 12; h++) {
    const target = baseHourSec + h * 3600;
    const tVal = findSeriesNear(hTimes, hTemps, target, 2400);
    const pVal = findSeriesNear(hTimes, hPrecip, target, 2400);
    const cVal = findSeriesNear(hTimes, hCodes, target, 2400);
    const prVal = findSeriesNear(hTimes, hPress, target, 2400);
    if (tVal === null && pVal === null && cVal === null && prVal === null) continue;
    const roundedP = pVal !== null ? Math.max(0, Math.min(100, Math.round(pVal))) : null;
    hourly12h.push({
      timeSec: target,
      offsetHours: h,
      tempC: tVal !== null ? Math.round(tVal) : null,
      precipProbPct: roundedP,
      weatherCode: cVal !== null ? Math.round(cVal) : null,
      condition: classifyWeatherCode(cVal, forecast.cloudCoverPct),
      pressureHpa: prVal !== null ? round1(prVal) : null,
    });
    if (h <= 11 && roundedP !== null) {
      if (precipProbMax12hPct === null || roundedP > precipProbMax12hPct) {
        precipProbMax12hPct = roundedP;
      }
      if (firstRainHourSec === null && roundedP >= 40) {
        firstRainHourSec = target;
      }
    }
  }

  // Match today's daily high/low index using local calendar day from dailySunriseSec
  const localDayIdx = (sec: number) => Math.floor((sec + forecast.utcOffsetSeconds) / 86400);
  const todayDay = localDayIdx(refSec);
  let dailyIdx = forecast.dailySunriseSec.findIndex((s) => localDayIdx(s) === todayDay);
  if (dailyIdx < 0) dailyIdx = forecast.dailySunriseSec.length > 1 ? 1 : 0;

  const dMaxRaw = forecast.dailyTempMaxC?.[dailyIdx];
  const dMinRaw = forecast.dailyTempMinC?.[dailyIdx];
  const todayMaxC =
    typeof dMaxRaw === "number" && Number.isFinite(dMaxRaw) ? Math.round(dMaxRaw) : null;
  const todayMinC =
    typeof dMinRaw === "number" && Number.isFinite(dMinRaw) ? Math.round(dMinRaw) : null;

  const umbrellaNeeded =
    (precipProbNowPct !== null && precipProbNowPct >= 40) ||
    (precipProbMax12hPct !== null && precipProbMax12hPct >= 40) ||
    condition === "RAIN" ||
    condition === "DRIZZLE" ||
    condition === "STORM" ||
    condition === "SNOW";

  return {
    tempC,
    feelsLikeC,
    weatherCode: rawCode !== null ? Math.round(rawCode) : null,
    condition,
    precipProbNowPct,
    precipProbMax12hPct,
    firstRainHourSec,
    umbrellaNeeded,
    humidityPct,
    humidityTier,
    isDryAir: humidityTier === "DRY",
    uvIndex,
    uvTier,
    windSpeedKmh,
    windTier,
    todayMaxC,
    todayMinC,
    utcOffsetSeconds: forecast.utcOffsetSeconds,
    hourly12h,
  };
}

/** Map US AQI + PM2.5 to EPA tier and Japan-safe combined AirQualityVerdict. */
export function classifyUsAqi(usAqi: number | null, pm25: number | null): AirQualitySnapshot {
  const verdict = classifyAirQualityVerdict(usAqi, pm25);
  if (usAqi === null || !Number.isFinite(usAqi)) {
    return {
      usAqi: null,
      pm25: pm25 !== null && Number.isFinite(pm25) ? round1(pm25) : null,
      tier: "UNAVAILABLE",
      verdict,
      tierLabel: "UNAVAILABLE",
      cue: "Air quality feed unavailable",
    };
  }

  const aqi = Math.max(0, Math.round(usAqi));
  const pm = pm25 !== null && Number.isFinite(pm25) ? round1(pm25) : null;

  let tier: AqiTier;
  let tierLabel: string;
  let cue: string;

  if (aqi <= 50) {
    tier = "GOOD";
    tierLabel = "GOOD";
    cue = "Clean air — great for outdoor daylight breaks";
  } else if (aqi <= 100) {
    tier = "MODERATE";
    tierLabel = "MODERATE";
    cue = "Acceptable air — outdoor breaks generally fine";
  } else if (aqi <= 150) {
    tier = "USG";
    tierLabel = "SENSITIVE";
    cue = "Elevated haze — shorten intense outdoor exertion";
  } else if (aqi <= 200) {
    tier = "UNHEALTHY";
    tierLabel = "UNHEALTHY";
    cue = "Poor outdoor air — prefer brief window light or indoor air";
  } else if (aqi <= 300) {
    tier = "VERY_UNHEALTHY";
    tierLabel = "VERY POOR";
    cue = "Very poor air — limit outdoor time & keep windows closed";
  } else {
    tier = "HAZARDOUS";
    tierLabel = "HAZARDOUS";
    cue = "Hazardous air index — stay indoors with filtered air";
  }

  return {
    usAqi: aqi,
    pm25: pm,
    tier,
    verdict,
    tierLabel,
    cue,
  };
}

export function computeAirQualitySnapshot(air: AirQualityPayload | null): AirQualitySnapshot {
  if (!air) return classifyUsAqi(null, null);
  return classifyUsAqi(air.usAqi, air.pm25);
}

export function formatSignedDelta(delta: number | null): string {
  if (delta === null || !Number.isFinite(delta)) return "--";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toFixed(1)}`;
}
