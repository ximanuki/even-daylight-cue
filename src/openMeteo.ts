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
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,surface_pressure,wind_speed_10m,uv_index,precipitation_probability",
    hourly:
      "temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,surface_pressure,uv_index,cloud_cover,wind_speed_10m",
    daily:
      "sunrise,sunset,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max",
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
    temperature_2m?: number | null;
    apparent_temperature?: number | null;
    relative_humidity_2m?: number | null;
    weather_code?: number | null;
    cloud_cover?: number | null;
    uv_index?: number | null;
    surface_pressure?: number | null;
    wind_speed_10m?: number | null;
    precipitation_probability?: number | null;
  };
  hourly?: {
    time?: number[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    weather_code?: Array<number | null>;
    surface_pressure?: Array<number | null>;
    cloud_cover?: Array<number | null>;
    uv_index?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
  daily?: {
    sunrise?: number[];
    sunset?: number[];
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
    uv_index_max?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
  };
}

interface RawAirQualityResponse {
  current?: {
    time?: number;
    us_aqi?: number | null;
    pm2_5?: number | null;
  };
}

function finiteOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function findHourlyValueNear(
  times: number[],
  values: Array<number | null>,
  targetSec: number,
  maxSkewSec = 5400
): number | null {
  const len = Math.min(times.length, values.length);
  let best: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < len; i++) {
    const val = values[i];
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    const dist = Math.abs(times[i] - targetSec);
    if (dist <= maxSkewSec && dist < bestDist) {
      bestDist = dist;
      best = val;
    }
  }
  return best;
}

export function parseForecastResponse(raw: RawForecastResponse): ForecastPayload {
  const dailySunriseSec = Array.isArray(raw.daily?.sunrise) ? raw.daily.sunrise : [];
  const dailySunsetSec = Array.isArray(raw.daily?.sunset) ? raw.daily.sunset : [];
  if (dailySunriseSec.length === 0 || dailySunsetSec.length === 0) {
    throw new Error("Open-Meteo forecast missing sunrise/sunset");
  }
  const currentTimeSec = Number(raw.current?.time ?? Math.floor(Date.now() / 1000));
  const hourlyTimeSec = Array.isArray(raw.hourly?.time) ? raw.hourly.time : [];
  const hourlyPressureHpa = Array.isArray(raw.hourly?.surface_pressure)
    ? raw.hourly.surface_pressure
    : [];
  const hourlyCloudCoverPct = Array.isArray(raw.hourly?.cloud_cover)
    ? raw.hourly.cloud_cover
    : [];
  const hourlyUvIndex = Array.isArray(raw.hourly?.uv_index) ? raw.hourly.uv_index : [];
  const hourlyTemperatureC = Array.isArray(raw.hourly?.temperature_2m)
    ? raw.hourly.temperature_2m
    : [];
  const hourlyHumidityPct = Array.isArray(raw.hourly?.relative_humidity_2m)
    ? raw.hourly.relative_humidity_2m
    : [];
  const hourlyPrecipProbPct = Array.isArray(raw.hourly?.precipitation_probability)
    ? raw.hourly.precipitation_probability
    : [];
  const hourlyWeatherCode = Array.isArray(raw.hourly?.weather_code)
    ? raw.hourly.weather_code
    : [];
  const hourlyWindSpeedKmh = Array.isArray(raw.hourly?.wind_speed_10m)
    ? raw.hourly.wind_speed_10m
    : [];

  const uvFromHourly = findHourlyValueNear(hourlyTimeSec, hourlyUvIndex, currentTimeSec);
  const uvIndex = finiteOrNull(raw.current?.uv_index) ?? uvFromHourly ?? 0;

  const precipFromHourly = findHourlyValueNear(hourlyTimeSec, hourlyPrecipProbPct, currentTimeSec);
  const precipitationProbPct =
    finiteOrNull(raw.current?.precipitation_probability) ?? precipFromHourly;

  const temperatureC =
    finiteOrNull(raw.current?.temperature_2m) ??
    findHourlyValueNear(hourlyTimeSec, hourlyTemperatureC, currentTimeSec);
  const apparentTemperatureC = finiteOrNull(raw.current?.apparent_temperature) ?? temperatureC;
  const humidityPct =
    finiteOrNull(raw.current?.relative_humidity_2m) ??
    findHourlyValueNear(hourlyTimeSec, hourlyHumidityPct, currentTimeSec);
  const weatherCode =
    finiteOrNull(raw.current?.weather_code) ??
    findHourlyValueNear(hourlyTimeSec, hourlyWeatherCode, currentTimeSec);
  const windSpeedKmh =
    finiteOrNull(raw.current?.wind_speed_10m) ??
    findHourlyValueNear(hourlyTimeSec, hourlyWindSpeedKmh, currentTimeSec);

  return {
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    utcOffsetSeconds: Number(raw.utc_offset_seconds ?? 0),
    timezone: String(raw.timezone ?? "UTC"),
    currentTimeSec,
    cloudCoverPct: Number(
      finiteOrNull(raw.current?.cloud_cover) ??
        findHourlyValueNear(hourlyTimeSec, hourlyCloudCoverPct, currentTimeSec) ??
        0
    ),
    uvIndex,
    surfacePressureHpa:
      finiteOrNull(raw.current?.surface_pressure) ??
      findHourlyValueNear(hourlyTimeSec, hourlyPressureHpa, currentTimeSec),
    temperatureC,
    apparentTemperatureC,
    humidityPct,
    weatherCode,
    windSpeedKmh,
    precipitationProbPct,
    hourlyTimeSec,
    hourlyPressureHpa,
    hourlyCloudCoverPct,
    hourlyUvIndex,
    hourlyTemperatureC,
    hourlyHumidityPct,
    hourlyPrecipProbPct,
    hourlyWeatherCode,
    hourlyWindSpeedKmh,
    dailySunriseSec,
    dailySunsetSec,
    dailyTempMaxC: Array.isArray(raw.daily?.temperature_2m_max) ? raw.daily.temperature_2m_max : [],
    dailyTempMinC: Array.isArray(raw.daily?.temperature_2m_min) ? raw.daily.temperature_2m_min : [],
    dailyUvIndexMax: Array.isArray(raw.daily?.uv_index_max) ? raw.daily.uv_index_max : [],
    dailyPrecipProbMaxPct: Array.isArray(raw.daily?.precipitation_probability_max)
      ? raw.daily.precipitation_probability_max
      : [],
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
