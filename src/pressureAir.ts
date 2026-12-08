import type {
  AirQualityPayload,
  AirQualitySnapshot,
  AqiTier,
  BarometricSnapshot,
  ForecastPayload,
  PressureStatus,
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

/** Map US AQI integer value to US EPA tier & informational outdoor wellness cue. */
export function classifyUsAqi(usAqi: number | null, pm25: number | null): AirQualitySnapshot {
  if (usAqi === null || !Number.isFinite(usAqi)) {
    return {
      usAqi: null,
      pm25: pm25 !== null && Number.isFinite(pm25) ? round1(pm25) : null,
      tier: "UNAVAILABLE",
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
