import {
  buildWidgetPayload,
  getWidgetCityLabel,
  getWidgetLocalLabel,
  normalizeWidgetLang,
  resolveCityPreset,
  WIDGET_CITY_PRESETS,
  type RawOpenMeteoAir,
  type RawOpenMeteoForecast,
  type WidgetLang,
} from "./widgetPayload";

const OPEN_METEO_FORECAST_ORIGIN = "https://api.open-meteo.com";
const OPEN_METEO_AIR_ORIGIN = "https://air-quality-api.open-meteo.com";
const UPSTREAM_TIMEOUT_MS = 6_000;
const CACHE_CONTROL_HEADER = "public, s-maxage=60, stale-while-revalidate=300";

interface CfCacheStorage {
  default: Cache;
}

interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

function parseCoord(raw: string | null, min: number, max: number): number | null {
  if (!raw || !raw.trim()) return null;
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 100) / 100;
}

function sanitizeTz(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 48 || !/^[A-Za-z0-9_/+:-]+$/.test(cleaned)) return null;
  return cleaned;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "DaylightFocusCue-WidgetProxy/0.6.0",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function buildJsonResponse(body: string, cacheStatus: "HIT" | "MISS" | "FALLBACK"): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheStatus === "FALLBACK" ? "public, s-maxage=15" : CACHE_CONTROL_HEADER,
      "X-Cache": cacheStatus,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      Vary: "Accept-Encoding",
    },
  });
}

function resolveRequestParams(url: URL): {
  lang: WidgetLang;
  lat: number;
  lon: number;
  cityLabel: string;
  tzParam: string;
  utcOffsetFallbackSec: number;
  cacheKeyUrl: string;
} {
  const lang = normalizeWidgetLang(url.searchParams.get("lang"));
  const rawCity = url.searchParams.get("city");
  const preset = resolveCityPreset(rawCity);

  const customLat = parseCoord(url.searchParams.get("lat"), -90, 90);
  const customLon = parseCoord(url.searchParams.get("lon"), -180, 180);
  const customTz = sanitizeTz(url.searchParams.get("tz"));

  const hasCustomCoords = customLat !== null && customLon !== null;
  const lat = hasCustomCoords ? customLat : Math.round(preset.latitude * 100) / 100;
  const lon = hasCustomCoords ? customLon : Math.round(preset.longitude * 100) / 100;

  let cityLabel: string;
  if (hasCustomCoords) {
    const nearPreset = WIDGET_CITY_PRESETS.find(
      (p) => Math.abs(lat - p.latitude) < 0.25 && Math.abs(lon - p.longitude) < 0.25
    );
    if (nearPreset) {
      cityLabel = getWidgetCityLabel(nearPreset, lang);
    } else if (rawCity && rawCity.trim() && rawCity.trim().toLowerCase() !== "gps") {
      // Only reuse preset label if custom coords weren't diverged from that preset
      const nearRequested =
        Math.abs(lat - preset.latitude) < 0.25 && Math.abs(lon - preset.longitude) < 0.25;
      cityLabel = nearRequested ? getWidgetCityLabel(preset, lang) : getWidgetLocalLabel(lang);
    } else {
      cityLabel = getWidgetLocalLabel(lang);
    }
  } else {
    cityLabel = getWidgetCityLabel(preset, lang);
  }

  const tzParam = customTz ?? (hasCustomCoords ? "auto" : preset.timeZone);
  const cacheKeyUrl = `https://daylight-cue-widget-proxy.cache/api/widget?v=0.6.0&lang=${lang}&lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&city=${encodeURIComponent(cityLabel)}&tz=${encodeURIComponent(tzParam)}`;

  return {
    lang,
    lat,
    lon,
    cityLabel,
    tzParam,
    utcOffsetFallbackSec: preset.utcOffsetFallbackSec,
    cacheKeyUrl,
  };
}

export default {
  async fetch(request: Request, _env: unknown, ctx?: CfExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response(
        JSON.stringify({ ok: true, service: "daylight-cue-widget-proxy", version: "0.6.0" }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }

    if (url.pathname !== "/api/widget" && url.pathname !== "/") {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const params = resolveRequestParams(url);
    const cache = (typeof caches !== "undefined" ? (caches as unknown as CfCacheStorage).default : undefined);
    const cacheReq = new Request(params.cacheKeyUrl, { method: "GET" });

    if (cache) {
      const cached = await cache.match(cacheReq);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("X-Cache", "HIT");
        hitHeaders.set("Cache-Control", CACHE_CONTROL_HEADER);
        return new Response(cached.body, { status: 200, headers: hitHeaders });
      }
    }

    const forecastQs = new URLSearchParams({
      latitude: params.lat.toFixed(2),
      longitude: params.lon.toFixed(2),
      current: "cloud_cover,uv_index,surface_pressure",
      hourly: "surface_pressure",
      daily: "sunrise,sunset",
      past_days: "1",
      forecast_days: "2",
      timezone: params.tzParam,
      timeformat: "unixtime",
    });

    const airQs = new URLSearchParams({
      latitude: params.lat.toFixed(2),
      longitude: params.lon.toFixed(2),
      current: "us_aqi,pm2_5",
      timezone: params.tzParam,
      timeformat: "unixtime",
    });

    const [forecastRes, airRes] = await Promise.all([
      fetchJsonWithTimeout<RawOpenMeteoForecast>(
        `${OPEN_METEO_FORECAST_ORIGIN}/v1/forecast?${forecastQs.toString()}`,
        UPSTREAM_TIMEOUT_MS
      ),
      fetchJsonWithTimeout<RawOpenMeteoAir>(
        `${OPEN_METEO_AIR_ORIGIN}/v1/air-quality?${airQs.toString()}`,
        UPSTREAM_TIMEOUT_MS
      ),
    ]);

    const offline = forecastRes === null;
    const payload = buildWidgetPayload({
      lang: params.lang,
      cityLabel: params.cityLabel,
      lat: params.lat,
      lon: params.lon,
      nowMs: Date.now(),
      forecast: forecastRes,
      air: airRes,
      utcOffsetFallbackSec: params.utcOffsetFallbackSec,
      offline,
    });

    const body = JSON.stringify(payload);
    const res = buildJsonResponse(body, offline ? "FALLBACK" : "MISS");

    if (cache && !offline) {
      const toCache = buildJsonResponse(body, "MISS");
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(cache.put(cacheReq, toCache));
      } else {
        await cache.put(cacheReq, toCache);
      }
    }

    return res;
  },
};
