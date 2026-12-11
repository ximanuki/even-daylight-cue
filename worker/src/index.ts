import {
  buildWidgetPayload,
  getWidgetCityLabel,
  getWidgetLocalLabel,
  mapCountryToCityPresetId,
  mapCountryToWidgetLang,
  normalizeExplicitWidgetLang,
  parseAcceptLanguage,
  resolveCityPreset,
  WIDGET_CITY_PRESETS,
  type RawOpenMeteoAir,
  type RawOpenMeteoForecast,
  type WidgetLang,
  type WidgetLangSource,
  type WidgetLocationSource,
} from "./widgetPayload";

const WORKER_VERSION = "0.7.0";
const CACHE_KEY_VERSION = "0.7.0";
const OPEN_METEO_FORECAST_ORIGIN = "https://api.open-meteo.com";
const OPEN_METEO_AIR_ORIGIN = "https://air-quality-api.open-meteo.com";
const UPSTREAM_TIMEOUT_MS = 6_000;
const PUBLIC_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";
const PRIVATE_CACHE_CONTROL = "private, max-age=60";
const PUBLIC_VARY = "Accept-Encoding";
const PRIVATE_VARY = "Accept-Encoding, Accept-Language, X-EvenHub-Language, X-EvenHub-Locale, X-App-Language";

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

export interface CfRequestGeo {
  country?: string;
  latitude?: string | number;
  longitude?: string | number;
  timezone?: string;
  city?: string;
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
function parseQuantizedCoord(raw: string | number | null | undefined, min: number, max: number): number | null {
  if (raw === null || raw === undefined) return null;
  const s = typeof raw === "number" ? String(raw) : raw.trim();
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

/** Validate syntax AND semantic IANA timezone existence via Intl.DateTimeFormat. */
export function sanitizeIanaTimeZone(raw: string | null | undefined): string | null {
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
        "User-Agent": `DaylightFocusCue-WidgetProxy/${WORKER_VERSION}`,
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

/** Build the response stored inside Cloudflare `caches.default` (always public + Vary: Accept-Encoding). */
function buildCacheableResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": PUBLIC_CACHE_CONTROL,
      "X-Cache": "MISS",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      Vary: PUBLIC_VARY,
    },
  });
}

/**
 * Build the HTTP client response with split cache-control headers and dynamic per-request
 * provenance headers (`X-Lang-Source`, `X-Location-Source`) so cross-source `caches.default`
 * HITs never surface stale source provenance from an earlier request.
 */
function buildClientResponse(
  body: BodyInit | null,
  cacheStatus: "HIT" | "MISS" | "FALLBACK",
  params: Pick<ResolvedWidgetParams, "autoResolved" | "langSource" | "locationSource">
): Response {
  const { autoResolved, langSource, locationSource } = params;
  const cacheControl =
    cacheStatus === "FALLBACK"
      ? autoResolved
        ? "private, max-age=15"
        : "public, s-maxage=15"
      : autoResolved
        ? PRIVATE_CACHE_CONTROL
        : PUBLIC_CACHE_CONTROL;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "X-Cache": cacheStatus,
      "X-Lang-Source": langSource,
      "X-Location-Source": locationSource,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Expose-Headers": "X-Cache, X-Lang-Source, X-Location-Source",
      Vary: autoResolved ? PRIVATE_VARY : PUBLIC_VARY,
    },
  });
}

const EVENHUB_LANG_HEADERS = [
  "X-EvenHub-Language",
  "X-EvenHub-Locale",
  "X-App-Language",
] as const;

/**
 * Strict 5-step language resolution priority:
 * 1) Explicit non-auto `?lang=` query param (never override explicit `?lang=en` even in Japan)
 * 2) Host-injected EvenHub headers (`X-EvenHub-Language`, `X-EvenHub-Locale`, `X-App-Language`)
 * 3) `Accept-Language` RFC 4647 / RFC 9110 weighted list
 * 4) Cloudflare `request.cf?.country` ISO 3166-1 alpha-2 geo fallback
 * 5) Final fallback `"en"`
 */
export function resolveWidgetLang(
  request: Request,
  url: URL
): { lang: WidgetLang; langSource: WidgetLangSource; hasEvenHubLang: boolean } {
  let hasEvenHubLang = false;
  for (const headerName of EVENHUB_LANG_HEADERS) {
    const val = request.headers.get(headerName);
    if (val && val.trim().length > 0) {
      hasEvenHubLang = true;
      break;
    }
  }

  const fromQuery = normalizeExplicitWidgetLang(url.searchParams.get("lang"));
  if (fromQuery) {
    return { lang: fromQuery, langSource: "query", hasEvenHubLang };
  }

  for (const headerName of EVENHUB_LANG_HEADERS) {
    const val = request.headers.get(headerName);
    const fromHdr = normalizeExplicitWidgetLang(val);
    if (fromHdr) {
      return { lang: fromHdr, langSource: "header", hasEvenHubLang: true };
    }
  }

  const fromAccept = parseAcceptLanguage(request.headers.get("Accept-Language"));
  if (fromAccept) {
    return { lang: fromAccept, langSource: "accept-language", hasEvenHubLang };
  }

  const cf = (request as Request & { cf?: CfRequestGeo }).cf;
  const fromCountry = mapCountryToWidgetLang(cf?.country);
  if (fromCountry) {
    return { lang: fromCountry, langSource: "cf-country", hasEvenHubLang };
  }

  return { lang: "en", langSource: "default", hasEvenHubLang };
}

const AUTO_LANG_SENTINELS = new Set(["", "auto", "default", "null", "undefined"]);
const AUTO_CITY_SENTINELS = new Set(["", "auto", "default", "null", "undefined"]);
const ISO2_COUNTRY_RE = /^[A-Z]{2}$/;

export interface ResolvedWidgetParams {
  lang: WidgetLang;
  langSource: WidgetLangSource;
  locationSource: WidgetLocationSource;
  autoResolved: boolean;
  lat: number;
  lon: number;
  cityLabel: string;
  tzParam: string;
  utcOffsetFallbackSec: number;
  cacheKeyUrl: string;
  hasEvenHubLang: boolean;
  cfCountry: string | null;
}

export function resolveRequestParams(
  request: Request,
  url: URL,
  nowMs: number
): ResolvedWidgetParams {
  const { lang, langSource, hasEvenHubLang } = resolveWidgetLang(request, url);
  const cf = (request as Request & { cf?: CfRequestGeo }).cf;
  const rawCountry = typeof cf?.country === "string" ? cf.country.trim().toUpperCase() : "";
  const cfCountry = ISO2_COUNTRY_RE.test(rawCountry) ? rawCountry : null;

  const rawCity = url.searchParams.get("city");
  const normalizedCityToken = (rawCity ?? "").trim().toLowerCase();
  const isAutoCity = AUTO_CITY_SENTINELS.has(normalizedCityToken);

  const customLat = parseQuantizedCoord(url.searchParams.get("lat"), -90, 90);
  const customLon = parseQuantizedCoord(url.searchParams.get("lon"), -180, 180);
  const customTz = sanitizeIanaTimeZone(url.searchParams.get("tz"));
  const hasCustomCoords = customLat !== null && customLon !== null;

  let lat: number;
  let lon: number;
  let cityLabel: string;
  let locationSource: WidgetLocationSource;
  let matchedPresetOffsetSec: number | null = null;
  let matchedPresetTz: string | null = null;

  if (hasCustomCoords) {
    lat = customLat;
    lon = customLon;
    locationSource = "query-coords";
    const nearPreset = WIDGET_CITY_PRESETS.find(
      (p) => Math.hypot(lat - p.latitude, lon - p.longitude) <= 0.25
    );
    if (nearPreset) {
      cityLabel = getWidgetCityLabel(nearPreset, lang);
      matchedPresetOffsetSec = nearPreset.utcOffsetFallbackSec;
      matchedPresetTz = nearPreset.timeZone;
    } else if (!isAutoCity && normalizedCityToken !== "gps") {
      const requestedPreset = resolveCityPreset(rawCity);
      const nearRequested =
        Math.hypot(lat - requestedPreset.latitude, lon - requestedPreset.longitude) <= 0.25;
      if (nearRequested) {
        cityLabel = getWidgetCityLabel(requestedPreset, lang);
        matchedPresetOffsetSec = requestedPreset.utcOffsetFallbackSec;
        matchedPresetTz = requestedPreset.timeZone;
      } else {
        cityLabel = getWidgetLocalLabel(lang);
      }
    } else {
      cityLabel = getWidgetLocalLabel(lang);
    }
  } else if (!isAutoCity) {
    const preset = resolveCityPreset(rawCity);
    lat = Math.round(preset.latitude * 10) / 10;
    lon = Math.round(preset.longitude * 10) / 10;
    cityLabel = getWidgetCityLabel(preset, lang);
    locationSource = "query-city";
    matchedPresetOffsetSec = preset.utcOffsetFallbackSec;
    matchedPresetTz = preset.timeZone;
  } else {
    // Auto-location: infer from request.cf coordinates or country when unconfigured
    const cfLat = parseQuantizedCoord(cf?.latitude, -90, 90);
    const cfLon = parseQuantizedCoord(cf?.longitude, -180, 180);
    if (cfLat !== null && cfLon !== null) {
      lat = cfLat;
      lon = cfLon;
      locationSource = "cf";
      const nearPreset = WIDGET_CITY_PRESETS.find(
        (p) => Math.hypot(lat - p.latitude, lon - p.longitude) <= 0.25
      );
      if (nearPreset) {
        cityLabel = getWidgetCityLabel(nearPreset, lang);
        matchedPresetOffsetSec = nearPreset.utcOffsetFallbackSec;
        matchedPresetTz = nearPreset.timeZone;
      } else {
        cityLabel = getWidgetLocalLabel(lang);
        matchedPresetTz = sanitizeIanaTimeZone(cf?.timezone ?? null) ?? "auto";
      }
    } else if (cfCountry) {
      const preset = resolveCityPreset(mapCountryToCityPresetId(cfCountry));
      lat = Math.round(preset.latitude * 10) / 10;
      lon = Math.round(preset.longitude * 10) / 10;
      cityLabel = getWidgetCityLabel(preset, lang);
      locationSource = "cf";
      matchedPresetOffsetSec = preset.utcOffsetFallbackSec;
      matchedPresetTz = preset.timeZone;
    } else {
      const preset = WIDGET_CITY_PRESETS[0];
      lat = Math.round(preset.latitude * 10) / 10;
      lon = Math.round(preset.longitude * 10) / 10;
      cityLabel = getWidgetCityLabel(preset, lang);
      locationSource = "default";
      matchedPresetOffsetSec = preset.utcOffsetFallbackSec;
      matchedPresetTz = preset.timeZone;
    }
  }

  const tzParam = customTz ?? (matchedPresetTz ?? "auto");

  // Never borrow Tokyo GMT+9 for non-Tokyo custom/CF coordinates when offline;
  // prefer DST-aware IANA offset at nowMs before falling back to static preset offset.
  let utcOffsetFallbackSec: number;
  if (customTz && customTz !== "auto") {
    utcOffsetFallbackSec = computeIanaOffsetSec(customTz, nowMs) ?? Math.round(lon / 15) * 3600;
  } else if (matchedPresetTz) {
    utcOffsetFallbackSec =
      computeIanaOffsetSec(matchedPresetTz, nowMs) ??
      matchedPresetOffsetSec ??
      Math.round(lon / 15) * 3600;
  } else if (matchedPresetOffsetSec !== null) {
    utcOffsetFallbackSec = matchedPresetOffsetSec;
  } else if (tzParam !== "auto") {
    utcOffsetFallbackSec = computeIanaOffsetSec(tzParam, nowMs) ?? Math.round(lon / 15) * 3600;
  } else {
    utcOffsetFallbackSec = Math.round(lon / 15) * 3600;
  }

  const autoResolved = langSource !== "query" || locationSource === "cf";

  const cacheKeyUrl = `https://daylight-cue-widget-proxy.cache/api/widget?v=${CACHE_KEY_VERSION}&lang=${lang}&lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}&city=${encodeURIComponent(cityLabel)}&tz=${encodeURIComponent(tzParam)}`;

  return {
    lang,
    langSource,
    locationSource,
    autoResolved,
    lat,
    lon,
    cityLabel,
    tzParam,
    utcOffsetFallbackSec,
    cacheKeyUrl,
    hasEvenHubLang,
    cfCountry,
  };
}

/**
 * Emit strictly closed-set enum & boolean non-PII routing telemetry.
 * Zero raw query params, zero raw HTTP header values, zero IP addresses, zero GPS coordinates.
 */
function logNonPiiWidgetTelemetry(
  request: Request,
  url: URL,
  params: ResolvedWidgetParams,
  cacheStatus: "HIT" | "MISS" | "RATELIMIT" | "OFFLINE"
): void {
  const rawLang = url.searchParams.get("lang");
  const normLang = rawLang === null ? null : rawLang.trim().toLowerCase();
  const langParamMode: "explicit" | "auto" | "absent" =
    normLang === null || normLang === ""
      ? "absent"
      : AUTO_LANG_SENTINELS.has(normLang)
        ? "auto"
        : "explicit";

  const rawCity = url.searchParams.get("city");
  const normCity = rawCity === null ? null : rawCity.trim().toLowerCase();
  const cityParamMode: "preset" | "auto" | "absent" =
    normCity === null || normCity === ""
      ? "absent"
      : AUTO_CITY_SENTINELS.has(normCity)
        ? "auto"
        : "preset";

  const hasCoords =
    Boolean(url.searchParams.get("lat")?.trim()) || Boolean(url.searchParams.get("lon")?.trim());
  const acceptLang = request.headers.get("Accept-Language");
  const hasAcceptLang = Boolean(acceptLang && acceptLang.trim().length > 0);

  console.log(
    JSON.stringify({
      event: "widget_request",
      langParamMode,
      cityParamMode,
      hasCoords,
      hasAcceptLang,
      hasEvenHubLang: params.hasEvenHubLang,
      cfCountry: params.cfCountry,
      resolvedLang: params.lang,
      langSource: params.langSource,
      locationSource: params.locationSource,
      autoResolved: params.autoResolved,
      cacheStatus,
    })
  );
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
        JSON.stringify({ ok: true, service: "daylight-cue-widget-proxy", version: WORKER_VERSION }),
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
    const params = resolveRequestParams(request, url, nowMs);
    const cache = typeof caches !== "undefined" ? (caches as unknown as CfCacheStorage).default : undefined;
    const cacheReq = new Request(params.cacheKeyUrl, { method: "GET" });

    // Cache HITs strictly precede all rate-limiting logic so cached responses never consume origin quota
    if (cache) {
      try {
        const cached = await cache.match(cacheReq);
        if (cached) {
          logNonPiiWidgetTelemetry(request, url, params, "HIT");
          return buildClientResponse(cached.body, "HIT", params);
        }
      } catch {
        // Transient Cache API failure degrades gracefully as a cache miss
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
          logNonPiiWidgetTelemetry(request, url, params, "RATELIMIT");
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
          logNonPiiWidgetTelemetry(request, url, params, "RATELIMIT");
          return buildRateLimitResponse();
        }
      } catch {
        // Fall through to synchronous per-isolate safeguard rather than returning HTTP 500
      }
    }

    if (!checkAndConsumeOriginMissQuota(clientIp, nowMs)) {
      logNonPiiWidgetTelemetry(request, url, params, "RATELIMIT");
      return buildRateLimitResponse();
    }

    const forecastQs = new URLSearchParams({
      latitude: params.lat.toFixed(1),
      longitude: params.lon.toFixed(1),
      current:
        "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,surface_pressure,wind_speed_10m,uv_index,precipitation_probability",
      hourly:
        "temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,surface_pressure,uv_index,cloud_cover,wind_speed_10m",
      daily:
        "sunrise,sunset,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max",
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
    const cacheStatus = offline ? "FALLBACK" : "MISS";

    if (cache && !offline) {
      const toCache = buildCacheableResponse(body);
      if (ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(
          Promise.resolve()
            .then(() => cache.put(cacheReq, toCache))
            .catch(() => undefined)
        );
      } else {
        try {
          await cache.put(cacheReq, toCache);
        } catch {
          // Non-fatal cache write failure; still return the 200 payload
        }
      }
    }

    logNonPiiWidgetTelemetry(request, url, params, offline ? "OFFLINE" : "MISS");
    return buildClientResponse(body, cacheStatus, params);
  },
};
