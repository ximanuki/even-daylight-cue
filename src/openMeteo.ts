import { makeLocationKey } from "./cities";
import type {
  ActiveLocation,
  AirQualityPayload,
  CachedEnvironmentData,
  ForecastPayload,
} from "./types";

export const OPEN_METEO_FORECAST_ORIGIN = "https://api.open-meteo.com";
export const OPEN_METEO_AIR_ORIGIN = "https://air-quality-api.open-meteo.com";

export function buildForecastUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: "cloud_cover,uv_index,surface_pressure",
    hourly: "surface_pressure,cloud_cover,uv_index",
    daily: "sunrise,sunset",
    past_days: "1",
    forecast_days: "2",
    timezone: "auto",
    timeformat: "unixtime",
  });
  return `${OPEN_METEO_FORECAST_ORIGIN}/v1/forecast?${params.toString()}`;
}

export function buildAirQualityUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current: "us_aqi,pm2_5",
    timezone: "auto",
    timeformat: "unixtime",
  });
  return `${OPEN_METEO_AIR_ORIGIN}/v1/air-quality?${params.toString()}`;
}

interface RawForecastResponse {
  latitude?: number;
  longitude?: number;
  utc_offset_seconds?: number;
  timezone?: string;
  current?: {
    time?: number;
    cloud_cover?: number | null;
    uv_index?: number | null;
    surface_pressure?: number | null;
  };
  hourly?: {
    time?: number[];
    surface_pressure?: Array<number | null>;
    cloud_cover?: Array<number | null>;
    uv_index?: Array<number | null>;
  };
  daily?: {
    sunrise?: number[];
    sunset?: number[];
  };
}

interface RawAirQualityResponse {
  current?: {
    time?: number;
    us_aqi?: number | null;
    pm2_5?: number | null;
  };
}

export function parseForecastResponse(raw: RawForecastResponse): ForecastPayload {
  const dailySunriseSec = Array.isArray(raw.daily?.sunrise) ? raw.daily.sunrise : [];
  const dailySunsetSec = Array.isArray(raw.daily?.sunset) ? raw.daily.sunset : [];
  if (dailySunriseSec.length === 0 || dailySunsetSec.length === 0) {
    throw new Error("Open-Meteo forecast missing sunrise/sunset");
  }
  return {
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    utcOffsetSeconds: Number(raw.utc_offset_seconds ?? 0),
    timezone: String(raw.timezone ?? "UTC"),
    currentTimeSec: Number(raw.current?.time ?? Math.floor(Date.now() / 1000)),
    cloudCoverPct: Number(raw.current?.cloud_cover ?? 0),
    uvIndex: Number(raw.current?.uv_index ?? 0),
    surfacePressureHpa:
      typeof raw.current?.surface_pressure === "number" &&
      Number.isFinite(raw.current.surface_pressure)
        ? raw.current.surface_pressure
        : null,
    hourlyTimeSec: Array.isArray(raw.hourly?.time) ? raw.hourly.time : [],
    hourlyPressureHpa: Array.isArray(raw.hourly?.surface_pressure)
      ? raw.hourly.surface_pressure
      : [],
    hourlyCloudCoverPct: Array.isArray(raw.hourly?.cloud_cover)
      ? raw.hourly.cloud_cover
      : [],
    hourlyUvIndex: Array.isArray(raw.hourly?.uv_index) ? raw.hourly.uv_index : [],
    dailySunriseSec,
    dailySunsetSec,
  };
}

export function parseAirQualityResponse(raw: RawAirQualityResponse): AirQualityPayload {
  const usAqi =
    typeof raw.current?.us_aqi === "number" && Number.isFinite(raw.current.us_aqi)
      ? raw.current.us_aqi
      : null;
  const pm25 =
    typeof raw.current?.pm2_5 === "number" && Number.isFinite(raw.current.pm2_5)
      ? raw.current.pm2_5
      : null;
  const currentTimeSec =
    typeof raw.current?.time === "number" && Number.isFinite(raw.current.time)
      ? raw.current.time
      : null;
  return {
    currentTimeSec,
    usAqi,
    pm25,
  };
}

/**
 * Fetch Open-Meteo Forecast + Air Quality using CORS-simple GET requests (no custom headers).
 * If Air Quality fails transiently, forecast still succeeds with `airQuality: null`.
 */
export async function fetchEnvironmentData(
  location: ActiveLocation,
  fetchFn: typeof fetch = fetch
): Promise<CachedEnvironmentData> {
  const forecastUrl = buildForecastUrl(location.latitude, location.longitude);
  const airUrl = buildAirQualityUrl(location.latitude, location.longitude);

  const [forecastRes, airRes] = await Promise.allSettled([
    fetchFn(forecastUrl, { method: "GET" }),
    fetchFn(airUrl, { method: "GET" }),
  ]);

  if (forecastRes.status !== "fulfilled") {
    throw new Error(`Forecast network error: ${String(forecastRes.reason)}`);
  }
  if (!forecastRes.value.ok) {
    throw new Error(`Forecast HTTP ${forecastRes.value.status}`);
  }
  const rawForecast = (await forecastRes.value.json()) as RawForecastResponse;
  const forecast = parseForecastResponse(rawForecast);

  let airQuality: AirQualityPayload | null = null;
  if (airRes.status === "fulfilled" && airRes.value.ok) {
    try {
      const rawAir = (await airRes.value.json()) as RawAirQualityResponse;
      airQuality = parseAirQualityResponse(rawAir);
    } catch {
      airQuality = null;
    }
  }

  return {
    locationKey: makeLocationKey(location.latitude, location.longitude),
    locationLabel: location.label,
    fetchedAtMs: Date.now(),
    forecast,
    airQuality,
  };
}
