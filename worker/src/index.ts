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

/**
 * Origin cache-miss rate limiting:
 * - Primary layer: Cloudflare Workers native `[[ratelimits]]` bindings enforce
 *   shared cross-isolate quotas per Cloudflare edge location (POP) with
 *   approximate/eventual consistency (`ORIGIN_MISS_IP_LIMITER` = 15/60s per IP,
 *   `ORIGIN_MISS_POP_LIMITER` = 100/60s per POP).
 * - Secondary layer: Synchronous per-isolate fixed-window safeguard (also serves
 *   as a safe fallback if a binding is absent in local tests or throws transiently).
 * - Cache HITs are checked strictly before all rate limiting so cached responses
 *   never consume origin-MISS quota.
 */
const RATE_WINDOW_MS = 60_000;
const MAX_IP_MISSES_PER_WINDOW = 15;
const MAX_ISOLATE_MISSES_PER_WINDOW = 100;

export interface WorkerRateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface WorkerEnv {
  ORIGIN_MISS_IP_LIMITER?: WorkerRateLimiter;
  ORIGIN_MISS_POP_LIMITER?: WorkerRateLimiter;
}

function buildRateLimitResponse(): Response {
  return new Response(
    JSON.stringify({
      ok: false,
      error: "rate_limited",
      retryAfterSeconds: 60,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Retry-After": "60",
        "X-Cache": "RATELIMIT",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}

interface RateWindowState {
  windowId: number;
  globalMisses: number;
  ipMisses: Map<string, number>;
}

const rateState: RateWindowState = {
  windowId: -1,
  globalMisses: 0,
  ipMisses: new Map(),
};

/** Exposed strictly for deterministic unit tests. */
export function resetOriginRateLimitForTests(): void {
  rateState.windowId = -1;
  rateState.globalMisses = 0;
  rateState.ipMisses.clear();
}

function checkAndConsumeOriginMissQuota(clientIp: string, nowMs: number): boolean {
  const win = Math.floor(nowMs / RATE_WINDOW_MS);
  if (rateState.windowId !== win) {
    rateState.windowId = win;
    rateState.globalMisses = 0;
    rateState.ipMisses.clear();
  }
  const ipCount = rateState.ipMisses.get(clientIp) ?? 0;
  if (ipCount >= MAX_IP_MISSES_PER_WINDOW || rateState.globalMisses >= MAX_ISOLATE_MISSES_PER_WINDOW) {
    return false;
  }
  rateState.ipMisses.set(clientIp, ipCount + 1);
  rateState.globalMisses += 1;
  return true;
}

interface CfCacheStorage {
  default: Cache;
}

interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

/** Quantize custom coordinates to 0.1 deg (~11 km) to collapse cache keyspace 100x. */
function parseQuantizedCoord(raw: string | null, min: number, max: number): number | null {
  if (!raw || !raw.trim()) return null;
  const n = Number(raw.trim());
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

/** Validate syntax AND semantic IANA timezone existence via Intl.DateTimeFormat. */
export function sanitizeIanaTimeZone(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length > 48 || !/^[A-Za-z0-9_/+:-]+$/.test(cleaned)) return null;
  if (cleaned.toLowerCase() === "auto") return "auto";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: cleaned });
    return cleaned;
  } catch {
    return null;
  }
}

/** Resolve UTC offset seconds for a validated IANA timezone at `nowMs`. */
function computeIanaOffsetSec(timeZone: string, nowMs: number): number | null {
  if (timeZone === "auto") return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(new Date(nowMs));
    const num = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const h = num("hour") === 24 ? 0 : num("hour");
    const asUtcMs = Date.UTC(num("year"), num("month") - 1, num("day"), h, num("minute"), num("second"));
    return Math.round((asUtcMs - Math.floor(nowMs / 1000) * 1000) / 1000);
  } catch {
    return null;
  }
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

function resolveRequestParams(url: URL, nowMs: number): {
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

  const customLat = parseQuantizedCoord(url.searchParams.get("lat"), -90, 90);
  const customLon = parseQuantizedCoord(url.searchParams.get("lon"), -180, 180);
  const customTz = sanitizeIanaTimeZone(url.searchParams.get("tz"));

  const hasCustomCoords = customLat !== null && customLon !== null;
  const lat = hasCustomCoords ? customLat : Math.round(preset.latitude * 10) / 10;
  const lon = hasCustomCoords ? customLon : Math.round(preset.longitude * 10) / 10;

  let cityLabel: string;
  let matchedPresetOffsetSec: number | null = null;
  let matchedPresetTz: string | null = null;

  if (hasCustomCoords) {
    const nearPreset = WIDGET_CITY_PRESETS.find(
      (p) => Math.abs(lat - p.latitude) < 0.25 && Math.abs(lon - p.longitude) < 0.25
    );
    if (nearPreset) {
      cityLabel = getWidgetCityLabel(nearPreset, lang);
      matchedPresetOffsetSec = nearPreset.utcOffsetFallbackSec;
      matchedPresetTz = nearPreset.timeZone;
    } else if (rawCity && rawCity.trim() && rawCity.trim().toLowerCase() !== "gps") {
      const nearRequested =
        Math.abs(lat - preset.latitude) < 0.25 && Math.abs(lon - preset.longitude) < 0.25;
      if (nearRequested) {
        cityLabel = getWidgetCityLabel(preset, lang);
        matchedPresetOffsetSec = preset.utcOffsetFallbackSec;
        matchedPresetTz = preset.timeZone;
      } else {
        cityLabel = getWidgetLocalLabel(lang);
      }
    } else {
      cityLabel = getWidgetLocalLabel(lang);
    }
  } else {
    cityLabel = getWidgetCityLabel(preset, lang);
    matchedPresetOffsetSec = preset.utcOffsetFallbackSec;
    matchedPresetTz = preset.timeZone;
  }

  const tzParam = customTz ?? (hasCustomCoords ? (matchedPresetTz ?? "auto") : preset.timeZone);

  // Never borrow Tokyo GMT+9 for non-Tokyo custom GPS coordinates when offline
  let utcOffsetFallbackSec: number;
  if (customTz && customTz !== "auto") {
    utcOffsetFallbackSec = computeIanaOffsetSec(customTz, nowMs) ?? Math.round(lon / 15) * 3600;
  } else if (matchedPresetOffsetSec !== null) {
    utcOffsetFallbackSec = matchedPresetOffsetSec;
  } else {
    utcOffsetFallbackSec = Math.round(lon / 15) * 3600;
  }

  const cacheKeyUrl = `https://daylight-cue-widget-proxy.cache/api/widget?v=0.6.0p2&lang=${lang}&lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}&city=${encodeURIComponent(cityLabel)}&tz=${encodeURIComponent(tzParam)}`;

  return {
    lang,
    lat,
    lon,
    cityLabel,
    tzParam,
    utcOffsetFallbackSec,
    cacheKeyUrl,
  };
}

export default {
  async fetch(request: Request, env?: WorkerEnv, ctx?: CfExecutionContext): Promise<Response> {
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

    if (request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: {
          Allow: "GET, OPTIONS",
          "Content-Type": "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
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

    const nowMs = Date.now();
    const params = resolveRequestParams(url, nowMs);
    const cache = typeof caches !== "undefined" ? (caches as unknown as CfCacheStorage).default : undefined;
    const cacheReq = new Request(params.cacheKeyUrl, { method: "GET" });

    // Cache HITs never consume origin cache-miss quota
    if (cache) {
      const cached = await cache.match(cacheReq);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("X-Cache", "HIT");
        hitHeaders.set("Cache-Control", CACHE_CONTROL_HEADER);
        return new Response(cached.body, { status: 200, headers: hitHeaders });
      }
    }

    // Protect upstream Open-Meteo against cache-miss fanout bursts:
    // 1) Shared per-POP IP limiter first (blocks abusive single IP without spending POP quota)
    // 2) Shared per-POP aggregate limiter
    // 3) Synchronous per-isolate safeguard (also fallback if binding throws or is absent)
    const clientIp =
      request.headers.get("CF-Connecting-IP") ??
      request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
      "unknown";

    if (env?.ORIGIN_MISS_IP_LIMITER) {
      try {
        const ipOutcome = await env.ORIGIN_MISS_IP_LIMITER.limit({ key: `ip:${clientIp}` });
        if (!ipOutcome.success) {
          return buildRateLimitResponse();
        }
      } catch {
        // Fall through to synchronous per-isolate safeguard rather than returning HTTP 500
      }
    }

    if (env?.ORIGIN_MISS_POP_LIMITER) {
      try {
        const popOutcome = await env.ORIGIN_MISS_POP_LIMITER.limit({ key: "origin-miss-pop" });
        if (!popOutcome.success) {
          return buildRateLimitResponse();
        }
      } catch {
        // Fall through to synchronous per-isolate safeguard rather than returning HTTP 500
      }
    }

    if (!checkAndConsumeOriginMissQuota(clientIp, nowMs)) {
      return buildRateLimitResponse();
    }

    const forecastQs = new URLSearchParams({
      latitude: params.lat.toFixed(1),
      longitude: params.lon.toFixed(1),
      current: "cloud_cover,uv_index,surface_pressure",
      hourly: "surface_pressure",
      daily: "sunrise,sunset",
      past_days: "1",
      forecast_days: "2",
      timezone: params.tzParam,
      timeformat: "unixtime",
    });

    const airQs = new URLSearchParams({
      latitude: params.lat.toFixed(1),
      longitude: params.lon.toFixed(1),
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
      nowMs,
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
