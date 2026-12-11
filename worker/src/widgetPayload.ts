import {
  renderBaroSparkPngBase64,
  renderRuleVPngBase64,
  renderSolarArcPngBase64,
  type BaroTrendStatus,
  type WidgetWeatherCondition,
} from "./png";

export type WidgetLang = "en" | "ja" | "zh" | "ko" | "de" | "fr" | "es" | "it";
export type WidgetLangSource = "query" | "header" | "accept-language" | "cf-country" | "default";
export type WidgetLocationSource = "query-coords" | "query-city" | "cf" | "default";

export const SUPPORTED_WIDGET_LANGS: readonly WidgetLang[] = [
  "en",
  "ja",
  "zh",
  "ko",
  "de",
  "fr",
  "es",
  "it",
] as const;

export interface CityPresetDef {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  utcOffsetFallbackSec: number;
  localized: Partial<Record<WidgetLang, string>>;
}

export const WIDGET_CITY_PRESETS: readonly CityPresetDef[] = [
  {
    id: "tokyo",
    name: "Tokyo",
    latitude: 35.6762,
    longitude: 139.6503,
    timeZone: "Asia/Tokyo",
    utcOffsetFallbackSec: 9 * 3600,
    localized: { ja: "東京", zh: "东京", ko: "도쿄", de: "Tokio", es: "Tokio" },
  },
  {
    id: "seoul",
    name: "Seoul",
    latitude: 37.5665,
    longitude: 126.978,
    timeZone: "Asia/Seoul",
    utcOffsetFallbackSec: 9 * 3600,
    localized: { ja: "ソウル", zh: "首尔", ko: "서울", fr: "Séoul", es: "Seúl", it: "Seul" },
  },
  {
    id: "singapore",
    name: "Singapore",
    latitude: 1.3521,
    longitude: 103.8198,
    timeZone: "Asia/Singapore",
    utcOffsetFallbackSec: 8 * 3600,
    localized: { ja: "シンガポール", zh: "新加坡", ko: "싱가포르", de: "Singapur", fr: "Singapour", es: "Singapur" },
  },
  {
    id: "sydney",
    name: "Sydney",
    latitude: -33.8688,
    longitude: 151.2093,
    timeZone: "Australia/Sydney",
    utcOffsetFallbackSec: 11 * 3600,
    localized: { ja: "シドニー", zh: "悉尼", ko: "시드니", es: "Sídney" },
  },
  {
    id: "london",
    name: "London",
    latitude: 51.5072,
    longitude: -0.1276,
    timeZone: "Europe/London",
    utcOffsetFallbackSec: 0,
    localized: { ja: "ロンドン", zh: "伦敦", ko: "런던", fr: "Londres", es: "Londres", it: "Londra" },
  },
  {
    id: "berlin",
    name: "Berlin",
    latitude: 52.52,
    longitude: 13.405,
    timeZone: "Europe/Berlin",
    utcOffsetFallbackSec: 3600,
    localized: { ja: "ベルリン", zh: "柏林", ko: "베를린", es: "Berlín", it: "Berlino" },
  },
  {
    id: "new-york",
    name: "New York",
    latitude: 40.7128,
    longitude: -74.006,
    timeZone: "America/New_York",
    utcOffsetFallbackSec: -5 * 3600,
    localized: { ja: "ニューヨーク", zh: "纽约", ko: "뉴욕", es: "Nueva York" },
  },
  {
    id: "san-francisco",
    name: "San Francisco",
    latitude: 37.7749,
    longitude: -122.4194,
    timeZone: "America/Los_Angeles",
    utcOffsetFallbackSec: -8 * 3600,
    localized: { ja: "サンフランシスコ", zh: "旧金山", ko: "샌프란시스코" },
  },
] as const;

const AUTO_LANG_SENTINELS = new Set(["", "auto", "default", "null", "undefined"]);

/**
 * Normalize an explicit language token (e.g. "ja", "ja-JP", "zh-Hant-TW", "es-419")
 * to one of the 8 supported WidgetLang values, or return null if unset/auto/unsupported.
 */
export function normalizeExplicitWidgetLang(raw: string | null | undefined): WidgetLang | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (AUTO_LANG_SENTINELS.has(trimmed)) return null;
  const primary = trimmed.split(/[-_]/)[0];
  return (SUPPORTED_WIDGET_LANGS as readonly string[]).includes(primary)
    ? (primary as WidgetLang)
    : null;
}

export function normalizeWidgetLang(raw: string | null | undefined): WidgetLang {
  return normalizeExplicitWidgetLang(raw) ?? "en";
}

const RFC9110_QVALUE_RE = /^(?:0(?:\.\d{1,3})?|1(?:\.0{1,3})?)$/;
const MAX_ACCEPT_LANGUAGE_LEN = 512;

/**
 * Strict RFC 4647 / RFC 9110 weighted Accept-Language parser.
 * Caps input at 512 chars, validates each `q=` parameter strictly against RFC 9110 `qvalue`
 * (`0`, `0.x..0.xxx`, `1`, `1.0..1.000`), rejects invalid/out-of-range weights (`q=1.5`, `q=.5`,
 * `q=1e2`, `q=NaN`, `q=0`, `q=0.000`) and `*`, sorts stably descending by `q`, and returns the
 * first matching supported WidgetLang.
 */
export function parseAcceptLanguage(header: string | null | undefined): WidgetLang | null {
  if (!header || !header.trim()) return null;
  const capped = header.slice(0, MAX_ACCEPT_LANGUAGE_LEN);
  const candidates: Array<{ lang: WidgetLang; q: number; idx: number }> = [];
  const parts = capped.split(",");
  for (let idx = 0; idx < parts.length; idx++) {
    const rawPart = parts[idx].trim();
    if (!rawPart) continue;
    const segments = rawPart.split(";");
    const tag = segments[0]?.trim() ?? "";
    if (!tag || tag === "*") continue;

    let q = 1;
    let validWeight = true;
    for (let s = 1; s < segments.length; s++) {
      const param = segments[s].trim();
      if (!param.toLowerCase().startsWith("q=")) continue;
      const qStr = param.slice(2).trim();
      if (!RFC9110_QVALUE_RE.test(qStr)) {
        validWeight = false;
        break;
      }
      q = Number(qStr);
    }
    if (!validWeight || q <= 0) continue;

    const lang = normalizeExplicitWidgetLang(tag);
    if (lang) {
      candidates.push({ lang, q, idx });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => (b.q !== a.q ? b.q - a.q : a.idx - b.idx));
  return candidates[0].lang;
}

const COUNTRY_TO_WIDGET_LANG: Record<string, WidgetLang> = {
  JP: "ja",
  KR: "ko",
  CN: "zh",
  TW: "zh",
  HK: "zh",
  MO: "zh",
  DE: "de",
  AT: "de",
  LI: "de",
  FR: "fr",
  MC: "fr",
  ES: "es",
  MX: "es",
  AR: "es",
  CO: "es",
  CL: "es",
  PE: "es",
  VE: "es",
  EC: "es",
  GT: "es",
  CU: "es",
  BO: "es",
  DO: "es",
  HN: "es",
  PY: "es",
  SV: "es",
  NI: "es",
  CR: "es",
  PA: "es",
  UY: "es",
  PR: "es",
  IT: "it",
  SM: "it",
  VA: "it",
};

/** Map an ISO 3166-1 alpha-2 country code to a supported WidgetLang (null for multilingual/other). */
export function mapCountryToWidgetLang(country: string | null | undefined): WidgetLang | null {
  if (!country) return null;
  const code = country.trim().toUpperCase();
  return COUNTRY_TO_WIDGET_LANG[code] ?? null;
}

const COUNTRY_TO_PRESET_ID: Record<string, string> = {
  KR: "seoul",
  SG: "singapore",
  AU: "sydney",
  GB: "london",
  DE: "berlin",
  US: "new-york",
};

/** Map an ISO 3166-1 alpha-2 country code to the nearest built-in city preset when coords are absent. */
export function mapCountryToCityPresetId(country: string | null | undefined): string {
  if (!country) return "tokyo";
  return COUNTRY_TO_PRESET_ID[country.trim().toUpperCase()] ?? "tokyo";
}

export function resolveCityPreset(rawCity: string | null | undefined): CityPresetDef {
  if (!rawCity) return WIDGET_CITY_PRESETS[0];
  const q = rawCity.trim().toLowerCase();
  for (const preset of WIDGET_CITY_PRESETS) {
    if (preset.id === q || preset.name.toLowerCase() === q) return preset;
    for (const locName of Object.values(preset.localized)) {
      if (locName && locName.toLowerCase() === q) return preset;
    }
  }
  return WIDGET_CITY_PRESETS[0];
}

export function getWidgetCityLabel(preset: CityPresetDef, lang: WidgetLang): string {
  return preset.localized[lang] ?? preset.name;
}

export function getWidgetLocalLabel(lang: WidgetLang): string {
  return DICT[lang].localGps;
}

// ---------------------------------------------------------------------------
// Cultural Time-Unit Formatting (Matches src/i18n.ts)
// ---------------------------------------------------------------------------

export function formatMinutesLoc(minutes: number, lang: WidgetLang): string {
  const n = Math.max(0, Math.round(minutes));
  if (lang === "ja" || lang === "zh") return `${n}分`;
  if (lang === "ko") return `${n}분`;
  return `${n}m`;
}

export function formatDurationHmLoc(ms: number, lang: WidgetLang): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60_000);
  if (totalMinutes <= 0) {
    if (safeMs > 0) {
      if (lang === "ja") return "1分未満";
      if (lang === "zh") return "不足1分";
      if (lang === "ko") return "1분 미만";
      return "<1m";
    }
    return formatMinutesLoc(0, lang);
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return formatMinutesLoc(minutes, lang);
  const mm = String(minutes).padStart(2, "0");
  if (lang === "ja") return `${hours}時間${mm}分`;
  if (lang === "zh") return `${hours}小时${mm}分`;
  if (lang === "ko") return `${hours}시간${mm}분`;
  return `${hours}h ${mm}m`;
}

export function formatLocalClock(epochMs: number, utcOffsetSec: number): string {
  const shifted = new Date(epochMs + utcOffsetSec * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatSignedDelta(delta: number | null): string {
  if (delta === null || !Number.isFinite(delta)) return "--";
  const rounded = Math.round(delta * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded.toFixed(1)}`;
}

// ---------------------------------------------------------------------------
// LVGL 20px Fixed-Font Width Estimator (Conservative, Zero-Wrap Guarantee)
// ---------------------------------------------------------------------------

const CJK_RE = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/;
const WIDE_ASCII_RE = /[WM@%mw]/;
const NARROW_ASCII_RE = /[il1.,:/'| !()<>~·-]/;

export function estimateLvglWidthPx(line: string): number {
  let w = 0;
  for (const ch of line) {
    if (CJK_RE.test(ch)) {
      w += 21;
    } else if (WIDE_ASCII_RE.test(ch)) {
      w += 13.5;
    } else if (NARROW_ASCII_RE.test(ch)) {
      w += 6.5;
    } else if (ch >= "A" && ch <= "Z") {
      w += 12;
    } else if (ch >= "0" && ch <= "9") {
      w += 11.2;
    } else {
      w += 10.5;
    }
  }
  return Math.ceil(w);
}

/** Trim cleanly only if an unexpected custom city/value exceeds its single-line pixel budget. */
export function fitSingleLinePx(text: string, maxPx: number): string {
  const clean = text.replace(/\r?\n/g, " ").trim();
  if (estimateLvglWidthPx(clean) <= maxPx) return clean;
  let out = "";
  for (const ch of clean) {
    if (estimateLvglWidthPx(out + ch) > maxPx) break;
    out += ch;
  }
  return out.trimEnd();
}

// ---------------------------------------------------------------------------
// Compact Cultural Duration Formatting for Tight LVGL Boxes
// ---------------------------------------------------------------------------

/** Format remaining daylight duration compactly so it fits cleanly inside 146px Expanded cells. */
export function formatDurationCompactLoc(ms: number, lang: WidgetLang): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60_000);
  if (totalMinutes <= 0) {
    if (safeMs > 0) {
      if (lang === "ja") return "1分未満";
      if (lang === "zh") return "不足1分";
      if (lang === "ko") return "1분 미만";
      return "<1m";
    }
    return formatMinutesLoc(0, lang);
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return formatMinutesLoc(minutes, lang);
  if (lang === "ja") {
    if (hours >= 10) return `${Math.round(totalMinutes / 60)}時間`;
    if (minutes >= 20 && minutes <= 40) return `${hours}時間半`;
    if (minutes > 40) return `${hours + 1}時間`;
    return `${hours}時間`;
  }
  if (lang === "zh") {
    if (hours >= 10) return `${Math.round(totalMinutes / 60)}小时`;
    if (minutes >= 20 && minutes <= 40) return `${hours}.5小时`;
    if (minutes > 40) return `${hours + 1}小时`;
    return `${hours}小时`;
  }
  if (lang === "ko") {
    if (hours >= 10) return `${Math.round(totalMinutes / 60)}시간`;
    if (minutes >= 20 && minutes <= 40) return `${hours}시간반`;
    if (minutes > 40) return `${hours + 1}시간`;
    return `${hours}시간`;
  }
  const mm = String(minutes).padStart(2, "0");
  if (minutes === 0) return `${hours}h`;
  const spaced = `${hours}h ${mm}m`;
  if (hours >= 10 || estimateLvglWidthPx(`00:00 (${spaced})`) > 146) {
    return `${hours}h${mm}m`;
  }
  return spaced;
}

// ---------------------------------------------------------------------------
// 8-Language Everyday Weather & Body-Comfort Dictionary (Zero Jargon, Full Diacritics)
// ---------------------------------------------------------------------------

export type WidgetAirVerdict = "CLEAN" | "FAIR" | "ELEVATED" | "HIGH" | "UNAVAILABLE";
export type WidgetHumidityTier = "DRY" | "COMFORT" | "HUMID" | "UNAVAILABLE";
export type WidgetUvTier = "LOW" | "MODERATE" | "HIGH" | "VERY_HIGH" | "UNAVAILABLE";
export type WidgetWindTier = "CALM" | "BREEZY" | "WINDY" | "STRONG" | "UNAVAILABLE";

interface WidgetDict {
  titleCard: string;
  titleExp: string;
  localGps: string;
  weatherWord: Record<WidgetWeatherCondition, string>;
  feelsCard: (temp: string, feels: string) => string;
  feelsExp: (temp: string, feels: string) => string;
  weatherPrecipCard: (weather: string, pct: number | null, umbrella: boolean) => string;
  weatherHeroExp: (weather: string, pct: number | null, umbrella: boolean) => string;
  humidityCard: (pct: number, tier: string) => string;
  humidityExp: (pct: number, tier: string) => string;
  humidityTier: Record<WidgetHumidityTier, string>;
  baroCard: (status: string, detail: string) => string;
  baroHeroExp: (status: string) => string;
  baroStatus: Record<BaroTrendStatus, string>;
  airVerdictCard: Record<WidgetAirVerdict, string>;
  airVerdictExp: Record<WidgetAirVerdict, string>;
  uvTierShort: Record<WidgetUvTier, string>;
  uvExpVal: (tier: WidgetUvTier, uv: number | null) => string;
  windCardShort: Record<WidgetWindTier, string>;
  windExpVal: (tier: WidgetWindTier, kmh: number) => string;
  precipMaxExp: (pct: number | null) => string;
  precipAtHourExp: (pct: number, hh: string) => string;
  baroDeltaRow: (hours: 3 | 6, deltaStr: string) => string;
  solarCardVal: (clock: string, dur: string) => string;
  solarExpVal: (clock: string, dur: string) => string;
  lblAir: string;
  lblUv: string;
  lblSunset: string;
  lblSunrise: string;
  lblHiLo: string;
  lblRain: string;
  lblHumidity: string;
  lblWind: string;
  lblBaroDelta: string;
  cueUmbrella: (hh: string | null) => string;
  cueAirElevated: string;
  cueAirHigh: string;
  cueDropAlert: string;
  cueWatch: string;
  cueDryAir: string;
  cueHighUv: string;
  cueWindy: string;
  cueComfortDay: string;
  cueEvening: string;
  cueOffline: string;
}

function fitFeelsExp(
  temp: string,
  feels: string,
  longLabel: string,
  shortLabel: string
): string {
  const full = `${temp} ${longLabel} ${feels}`;
  if (estimateLvglWidthPx(full) <= 146) return full;
  const mid = `${temp} ${shortLabel} ${feels}`;
  if (estimateLvglWidthPx(mid) <= 146) return mid;
  return `${temp} ${shortLabel}${feels}`;
}

function fitWindExp(w: string, kmh: number): string {
  const full = `${w} (${kmh} km/h)`;
  if (estimateLvglWidthPx(full) <= 148) return full;
  const tight = `${w} (${kmh}km/h)`;
  if (estimateLvglWidthPx(tight) <= 148) return tight;
  return `${w} ${kmh}km/h`;
}

function fitBaroDeltaRow(label: string, deltaStr: string): string {
  const withUnit = `${label} ${deltaStr} hPa`;
  return estimateLvglWidthPx(withUnit) <= 148 ? withUnit : `${label} ${deltaStr}`;
}

const DICT: Record<WidgetLang, WidgetDict> = {
  en: {
    titleCard: "TODAY",
    titleExp: "TODAY · WEATHER & COMFORT",
    localGps: "Local",
    weatherWord: {
      CLEAR: "Clear",
      PARTLY_CLOUDY: "Pt Cloudy",
      CLOUDY: "Cloudy",
      FOG: "Fog",
      DRIZZLE: "Drizzle",
      RAIN: "Rain",
      SNOW: "Snow",
      STORM: "Storm",
    },
    feelsCard: (temp, feels) => `${temp} (Feels ${feels})`,
    feelsExp: (temp, feels) => fitFeelsExp(temp, feels, "Feels", "Fls"),
    weatherPrecipCard: (w, pct, _umb) => (pct === null ? w : `${w} · Rain ${pct}%`),
    weatherHeroExp: (w, pct, umb) => {
      if (umb) return pct === null ? `${w} · Umb.` : `Rain ${pct}% Umb.`;
      if (pct === null) return w;
      const full = `${w} · No rain`;
      if (estimateLvglWidthPx(full) <= 146) return full;
      return `${w} · ${pct}%`;
    },
    humidityCard: (pct, tier) => `Humidity ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "Dry", COMFORT: "Comfy", HUMID: "Humid", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `Pressure ${st} (${detail})`,
    baroHeroExp: (st) => `Press. ${st}`,
    baroStatus: {
      DROP_ALERT: "Drop!",
      WATCH: "Watch",
      RISING: "Rising",
      STABLE: "Stable",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "Clean",
      FAIR: "Fair",
      ELEVATED: "Elevated (Mask)",
      HIGH: "High (Mask)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "Clean",
      FAIR: "Fair",
      ELEVATED: "Elev. (Mask)",
      HIGH: "High (Mask)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "Low", MODERATE: "Mod.", HIGH: "High", VERY_HIGH: "V.High", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.en.uvTierShort[tier]} (Shield)`
        : `${DICT.en.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "Calm", BREEZY: "Breezy", WINDY: "Windy", STRONG: "Strong", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => fitWindExp(DICT.en.windCardShort[tier], kmh),
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (12h max)`),
    precipAtHourExp: (pct, hh) => `${pct}% (~${hh}:00)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}h`, d),
    solarCardVal: (clk, dur) => `${clk} (in ${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "Air",
    lblUv: "UV",
    lblSunset: "Sunset",
    lblSunrise: "Sunrise",
    lblHiLo: "Hi / Lo",
    lblRain: "Rain",
    lblHumidity: "Humid.",
    lblWind: "Wind",
    lblBaroDelta: "Press. ±",
    cueUmbrella: (hh) => (hh ? `Rain likely around ${hh}:00 · pack umbrella` : "Rain ahead · pack an umbrella"),
    cueAirElevated: "Air elevated · mask advised",
    cueAirHigh: "Air high · limit outdoor time",
    cueDropAlert: "Pressure drop · hydrate & pace tasks",
    cueWatch: "Pressure easing · sip water & pace breaks",
    cueDryAir: "Dry air today · drink +1 extra cup",
    cueHighUv: "Strong UV · sunglasses & shade advised",
    cueWindy: "Windy outdoors · secure light layers",
    cueComfortDay: "Comfortable air & sky · great for a walk",
    cueEvening: "Calm evening · dim screens & unwind",
    cueOffline: "Offline preview · Open-Meteo",
  },
  ja: {
    titleCard: "今日の環境",
    titleExp: "今日の環境",
    localGps: "現在地",
    weatherWord: {
      CLEAR: "晴れ",
      PARTLY_CLOUDY: "薄曇り",
      CLOUDY: "曇り",
      FOG: "霧",
      DRIZZLE: "小雨",
      RAIN: "雨",
      SNOW: "雪",
      STORM: "雷雨",
    },
    feelsCard: (temp, feels) => `${temp} (体感${feels})`,
    feelsExp: (temp, feels) => `${temp} 体感${feels}`,
    weatherPrecipCard: (w, pct, umb) =>
      pct === null ? (umb ? `${w} · 傘` : w) : umb ? `${w} · 降水 ${pct}% 傘` : `${w} · 降水 ${pct}%`,
    weatherHeroExp: (w, pct, umb) =>
      umb ? (pct === null ? `${w} · 傘` : `降水 ${pct}% 傘`) : pct === null ? w : `${w} · 傘不要`,
    humidityCard: (pct, tier) => `湿度 ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "乾燥", COMFORT: "快適", HUMID: "多湿", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `気圧 ${st} (${detail})`,
    baroHeroExp: (st) => `気圧 ${st}`,
    baroStatus: {
      DROP_ALERT: "急低下",
      WATCH: "低下注意",
      RISING: "上昇",
      STABLE: "安定",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "きれい",
      FAIR: "ふつう",
      ELEVATED: "多め (マスク)",
      HIGH: "注意 (マスク)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "きれい",
      FAIR: "ふつう",
      ELEVATED: "多め (マスク)",
      HIGH: "注意 (マスク)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "弱い", MODERATE: "中程度", HIGH: "強い", VERY_HIGH: "非常に強い", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${tier === "VERY_HIGH" ? "極強" : "強い"} (対策を)`
        : `${tier === "MODERATE" ? "中" : "弱い"} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "風 弱", BREEZY: "風 やや強", WINDY: "風 強", STRONG: "強風", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => {
      const w = tier === "CALM" ? "弱い" : tier === "BREEZY" ? "中程度" : tier === "WINDY" ? "強い" : tier === "STRONG" ? "強風" : "--";
      const full = `${w} (${kmh} km/h)`;
      if (estimateLvglWidthPx(full) <= 148) return full;
      const wShort = tier === "BREEZY" ? "やや強" : w;
      return `${wShort} ${kmh}km/h`;
    },
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (今日最大)`),
    precipAtHourExp: (pct, hh) => `${pct}% (${Number(hh)}時頃)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}時間`, d),
    solarCardVal: (clk, dur) => `${clk} (あと${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "空気",
    lblUv: "紫外線",
    lblSunset: "日没",
    lblSunrise: "日の出",
    lblHiLo: "最高/最低",
    lblRain: "降水確率",
    lblHumidity: "湿度",
    lblWind: "風",
    lblBaroDelta: "気圧変化",
    cueUmbrella: (hh) => (hh ? `${Number(hh)}時頃から雨予報 · 傘をお持ちください` : "雨予報あり · 傘をお持ちください"),
    cueAirElevated: "空気やや多め · 外出時はマスク推奨",
    cueAirHigh: "空気注意 · 長時間の外出は控えめに",
    cueDropAlert: "気圧が急低下 · 水分補給と休憩を多めに",
    cueWatch: "気圧が低下傾向 · こまめに水分と休憩を",
    cueDryAir: "空気が乾燥中 · 水をもう1杯多めに",
    cueHighUv: "紫外線が強め · 日差し対策を忘れずに",
    cueWindy: "風が強め · 羽織るものを1枚あると安心",
    cueComfortDay: "過ごしやすい陽気 · 散歩や換気に最適",
    cueEvening: "穏やかな夜 · 照明を落として休息へ",
    cueOffline: "オフライン表示 · Open-Meteo",
  },
  zh: {
    titleCard: "今日环境",
    titleExp: "今日环境 · 天气与体感",
    localGps: "本地",
    weatherWord: {
      CLEAR: "晴",
      PARTLY_CLOUDY: "多云",
      CLOUDY: "阴",
      FOG: "雾",
      DRIZZLE: "小雨",
      RAIN: "雨",
      SNOW: "雪",
      STORM: "雷雨",
    },
    feelsCard: (temp, feels) => `${temp} (体感${feels})`,
    feelsExp: (temp, feels) => `${temp} 体感${feels}`,
    weatherPrecipCard: (w, pct, umb) =>
      pct === null ? (umb ? `${w} · 伞` : w) : umb ? `${w} · 降水 ${pct}% 伞` : `${w} · 降水 ${pct}%`,
    weatherHeroExp: (w, pct, umb) =>
      umb ? (pct === null ? `${w} · 带伞` : `降水 ${pct}% 带伞`) : pct === null ? w : `${w} · 免带伞`,
    humidityCard: (pct, tier) => `湿度 ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "干燥", COMFORT: "舒适", HUMID: "潮湿", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `气压 ${st} (${detail})`,
    baroHeroExp: (st) => `气压 ${st}`,
    baroStatus: {
      DROP_ALERT: "骤降",
      WATCH: "偏低",
      RISING: "上升",
      STABLE: "稳定",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "清新",
      FAIR: "一般",
      ELEVATED: "偏多 (口罩)",
      HIGH: "注意 (口罩)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "清新",
      FAIR: "一般",
      ELEVATED: "偏多 (口罩)",
      HIGH: "注意 (口罩)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "弱", MODERATE: "中等", HIGH: "强", VERY_HIGH: "极强", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.zh.uvTierShort[tier]} (防晒)`
        : `${DICT.zh.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "微风", BREEZY: "和风", WINDY: "较大风", STRONG: "强风", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => fitWindExp(DICT.zh.windCardShort[tier], kmh),
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (今日最大)`),
    precipAtHourExp: (pct, hh) => `${pct}% (${Number(hh)}时起)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}小时`, d),
    solarCardVal: (clk, dur) => `${clk} (剩${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "空气",
    lblUv: "紫外线",
    lblSunset: "日落",
    lblSunrise: "日出",
    lblHiLo: "最高/最低",
    lblRain: "降水概率",
    lblHumidity: "湿度",
    lblWind: "风力",
    lblBaroDelta: "气压变化",
    cueUmbrella: (hh) => (hh ? `${Number(hh)}时前后有雨 · 请随身带伞` : "预计有雨 · 外出请带伞"),
    cueAirElevated: "空气颗粒偏多 · 外出建议戴口罩",
    cueAirHigh: "空气较差 · 减少长时间户外活动",
    cueDropAlert: "气压骤降 · 注意补水与调整节奏",
    cueWatch: "气压偏低 · 记得补水与适度休息",
    cueDryAir: "空气干燥 · 建议多喝一杯水",
    cueHighUv: "紫外线较强 · 外出注意遮阳防晒",
    cueWindy: "户外风大 · 注意防风保暖",
    cueComfortDay: "体感舒适 · 适合散步与通风",
    cueEvening: "夜晚平静 · 调暗屏幕放松身心",
    cueOffline: "离线预览 · Open-Meteo",
  },
  ko: {
    titleCard: "오늘 환경",
    titleExp: "오늘 환경 · 날씨와 컨디션",
    localGps: "현재위치",
    weatherWord: {
      CLEAR: "맑음",
      PARTLY_CLOUDY: "구름조금",
      CLOUDY: "흐림",
      FOG: "안개",
      DRIZZLE: "이슬비",
      RAIN: "비",
      SNOW: "눈",
      STORM: "뇌우",
    },
    feelsCard: (temp, feels) => `${temp} (체감${feels})`,
    feelsExp: (temp, feels) => `${temp} 체감${feels}`,
    weatherPrecipCard: (w, pct, umb) => {
      const shortW = w === "구름조금" ? "구름" : w;
      if (pct === null) return umb ? `${shortW} · 우산` : w;
      return umb ? `${shortW} · 비 ${pct}% 우산` : `${w} · 강수 ${pct}%`;
    },
    weatherHeroExp: (w, pct, umb) => {
      const shortW = w === "구름조금" ? "구름" : w;
      if (umb) return pct === null ? `${shortW} · 우산` : `강수 ${pct}% 우산`;
      if (pct === null) return w;
      const candidate = `${shortW} · 비 없음`;
      return estimateLvglWidthPx(candidate) <= 146 ? candidate : `${shortW} · 비X`;
    },
    humidityCard: (pct, tier) => `습도 ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "건조", COMFORT: "쾌적", HUMID: "다습", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `기압 ${st} (${detail})`,
    baroHeroExp: (st) => `기압 ${st}`,
    baroStatus: {
      DROP_ALERT: "급하강",
      WATCH: "주의",
      RISING: "상승",
      STABLE: "안정",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "좋음",
      FAIR: "보통",
      ELEVATED: "주의 (마스크)",
      HIGH: "나쁨 (마스크)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "좋음",
      FAIR: "보통",
      ELEVATED: "주의 (마스크)",
      HIGH: "나쁨 (마스크)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "약함", MODERATE: "보통", HIGH: "강함", VERY_HIGH: "매우강", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.ko.uvTierShort[tier]} (차단)`
        : `${DICT.ko.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "바람 약", BREEZY: "약간강", WINDY: "바람 강", STRONG: "강풍", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => {
      const w = tier === "CALM" ? "약함" : tier === "BREEZY" ? "보통" : tier === "WINDY" ? "강함" : tier === "STRONG" ? "강풍" : "--";
      return fitWindExp(w, kmh);
    },
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (최대)`),
    precipAtHourExp: (pct, hh) => `${pct}% (${Number(hh)}시쯤)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}시간`, d),
    solarCardVal: (clk, dur) => `${clk} (${dur} 후)`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "공기",
    lblUv: "자외선",
    lblSunset: "일몰",
    lblSunrise: "일출",
    lblHiLo: "최고/최저",
    lblRain: "강수확률",
    lblHumidity: "습도",
    lblWind: "바람",
    lblBaroDelta: "기압변화",
    cueUmbrella: (hh) => (hh ? `${Number(hh)}시경 비 예보 · 우산을 챙기세요` : "비 예보 있음 · 우산을 챙기세요"),
    cueAirElevated: "공기 주의 · 외출 시 마스크 권장",
    cueAirHigh: "공기 나쁨 · 장시간 외출 자제",
    cueDropAlert: "기압 급하강 · 수분 보충과 휴식 권장",
    cueWatch: "기압 하강 추세 · 물 마시며 휴식하기",
    cueDryAir: "건조한 공기 · 물 한 잔 더 챙기세요",
    cueHighUv: "자외선 강함 · 선글라스·차단 챙기기",
    cueWindy: "바람이 강함 · 가벼운 겉옷 권장",
    cueComfortDay: "쾌적한 날씨 · 가벼운 산책에 좋아요",
    cueEvening: "편안한 저녁 · 화면 밝기 낮추고 휴식",
    cueOffline: "오프라인 미리보기 · Open-Meteo",
  },
  de: {
    titleCard: "HEUTE",
    titleExp: "HEUTE · WETTER & KOMFORT",
    localGps: "Lokal",
    weatherWord: {
      CLEAR: "Klar",
      PARTLY_CLOUDY: "Wolkig",
      CLOUDY: "Bewölkt",
      FOG: "Nebel",
      DRIZZLE: "Niesel",
      RAIN: "Regen",
      SNOW: "Schnee",
      STORM: "Gewitter",
    },
    feelsCard: (temp, feels) => `${temp} (Gef. ${feels})`,
    feelsExp: (temp, feels) => fitFeelsExp(temp, feels, "Gef.", "Gef."),
    weatherPrecipCard: (w, pct, _umb) => (pct === null ? w : `${w} · Regen ${pct}%`),
    weatherHeroExp: (w, pct, umb) => {
      if (umb) return pct === null ? `${w} · Sch.` : pct >= 100 ? `Reg. ${pct}% Sch.` : `Regen ${pct}% Sch.`;
      return pct === null ? w : `${w} · OK`;
    },
    humidityCard: (pct, tier) => `Feuchte ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "Trocken", COMFORT: "Angen.", HUMID: "Schwül", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `Druck ${st} (${detail})`,
    baroHeroExp: (st) => `Druck ${st}`,
    baroStatus: {
      DROP_ALERT: "Abfall",
      WATCH: "Sinkt",
      RISING: "Steigt",
      STABLE: "Stabil",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "Sauber",
      FAIR: "Mäßig",
      ELEVATED: "Erhöht (Maske)",
      HIGH: "Hoch (Maske)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "Sauber",
      FAIR: "Mäßig",
      ELEVATED: "Erh. (Maske)",
      HIGH: "Hoch (Maske)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "Niedr.", MODERATE: "Mäßig", HIGH: "Hoch", VERY_HIGH: "S.Hoch", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.de.uvTierShort[tier]} (Schutz)`
        : `${DICT.de.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "Ruhig", BREEZY: "Brise", WINDY: "Windig", STRONG: "Stark", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => fitWindExp(DICT.de.windCardShort[tier], kmh),
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (12h max)`),
    precipAtHourExp: (pct, hh) => `${pct}% (~${hh}:00)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}h`, d),
    solarCardVal: (clk, dur) => `${clk} (in ${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "Luft",
    lblUv: "UV",
    lblSunset: "Unterg.",
    lblSunrise: "Aufgang",
    lblHiLo: "Max / Min",
    lblRain: "Regen",
    lblHumidity: "Feuchte",
    lblWind: "Wind",
    lblBaroDelta: "Druck ±",
    cueUmbrella: (hh) => (hh ? `Regen gegen ${hh}:00 · Schirm mitnehmen` : "Regen erwartet · Schirm einpacken"),
    cueAirElevated: "Luft belastet · Maske empfohlen",
    cueAirHigh: "Luft schlecht · draußen kurz halten",
    cueDropAlert: "Starker Druckabfall · trinken & pausieren",
    cueWatch: "Druck sinkt leicht · Wasser & Pausen",
    cueDryAir: "Trockene Luft · +1 Glas Wasser trinken",
    cueHighUv: "Hohe UV-Werte · Sonnenschutz einplanen",
    cueWindy: "Windig draußen · Jacke empfehlenswert",
    cueComfortDay: "Angenehmes Klima · ideal zum Spazieren",
    cueEvening: "Ruhige Abendzeit · Bildschirme dimmen",
    cueOffline: "Offline-Vorschau · Open-Meteo",
  },
  fr: {
    titleCard: "MÉTÉO",
    titleExp: "MÉTÉO & CONFORT",
    localGps: "Local",
    weatherWord: {
      CLEAR: "Clair",
      PARTLY_CLOUDY: "Nuageux",
      CLOUDY: "Couvert",
      FOG: "Brouill.",
      DRIZZLE: "Bruine",
      RAIN: "Pluie",
      SNOW: "Neige",
      STORM: "Orage",
    },
    feelsCard: (temp, feels) => `${temp} (Ress. ${feels})`,
    feelsExp: (temp, feels) => fitFeelsExp(temp, feels, "Ress.", "Res."),
    weatherPrecipCard: (w, pct, _umb) => (pct === null ? w : `${w} · Pluie ${pct}%`),
    weatherHeroExp: (w, pct, umb) =>
      umb ? (pct === null ? `${w} · Par.` : `Pluie ${pct}% Par.`) : pct === null ? w : `${w} · ${pct}%`,
    humidityCard: (pct, tier) => `Humidité ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "Sec", COMFORT: "Confort", HUMID: "Humide", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `Pression ${st} (${detail})`,
    baroHeroExp: (st) => `Press. ${st}`,
    baroStatus: {
      DROP_ALERT: "Chute",
      WATCH: "Baisse",
      RISING: "Hausse",
      STABLE: "Stable",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "Propre",
      FAIR: "Correct",
      ELEVATED: "Élevé (Masque)",
      HIGH: "Fort (Masque)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "Propre",
      FAIR: "Correct",
      ELEVATED: "Élevé (Masq.)",
      HIGH: "Fort (Masq.)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "Faible", MODERATE: "Modéré", HIGH: "Élevé", VERY_HIGH: "T.Fort", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.fr.uvTierShort[tier]} (Prot.)`
        : `${DICT.fr.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "Calme", BREEZY: "Brise", WINDY: "Venté", STRONG: "Fort", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => fitWindExp(DICT.fr.windCardShort[tier], kmh),
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (12h max)`),
    precipAtHourExp: (pct, hh) => `${pct}% (~${hh}h)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}h`, d),
    solarCardVal: (clk, dur) => `${clk} (dans ${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "Air",
    lblUv: "UV",
    lblSunset: "Coucher",
    lblSunrise: "Lever",
    lblHiLo: "Max / Min",
    lblRain: "Pluie",
    lblHumidity: "Humid.",
    lblWind: "Vent",
    lblBaroDelta: "Press. ±",
    cueUmbrella: (hh) => (hh ? `Pluie vers ${hh}h · prenez un parapluie` : "Pluie prévue · prenez un parapluie"),
    cueAirElevated: "Air chargé · masque conseillé",
    cueAirHigh: "Air médiocre · limiter les sorties",
    cueDropAlert: "Chute de pression · hydrater & ralentir",
    cueWatch: "Pression en baisse · eau & pauses",
    cueDryAir: "Air sec · buvez +1 verre d'eau",
    cueHighUv: "UV élevé · lunettes & ombre conseillées",
    cueWindy: "Vent soutenu · couvrez-vous dehors",
    cueComfortDay: "Air agréable · idéal pour marcher",
    cueEvening: "Soirée calme · réduisez les écrans",
    cueOffline: "Aperçu hors ligne · Open-Meteo",
  },
  es: {
    titleCard: "HOY",
    titleExp: "HOY · CLIMA Y CONFORT",
    localGps: "Local",
    weatherWord: {
      CLEAR: "Despej.",
      PARTLY_CLOUDY: "Nuboso",
      CLOUDY: "Nublado",
      FOG: "Niebla",
      DRIZZLE: "Lloviz.",
      RAIN: "Lluvia",
      SNOW: "Nieve",
      STORM: "Torm.",
    },
    feelsCard: (temp, feels) => `${temp} (Sens. ${feels})`,
    feelsExp: (temp, feels) => fitFeelsExp(temp, feels, "Sens.", "Sen."),
    weatherPrecipCard: (w, pct, _umb) => (pct === null ? w : `${w} · Lluvia ${pct}%`),
    weatherHeroExp: (w, pct, umb) => {
      if (umb) return pct === null ? `${w} · Par.` : pct >= 100 ? `Lluv. ${pct}% Par.` : `Lluvia ${pct}% Par.`;
      return pct === null ? w : `${w} · ${pct}%`;
    },
    humidityCard: (pct, tier) => `Humedad ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "Seco", COMFORT: "Cómodo", HUMID: "Húmedo", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `Presión ${st} (${detail})`,
    baroHeroExp: (st) => `Pres. ${st}`,
    baroStatus: {
      DROP_ALERT: "Baja!",
      WATCH: "Aviso",
      RISING: "Sube",
      STABLE: "Estab.",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "Limpio",
      FAIR: "Acept.",
      ELEVATED: "Alto (Mascar.)",
      HIGH: "Malo (Mascar.)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "Limpio",
      FAIR: "Acept.",
      ELEVATED: "Alto (Mascar.)",
      HIGH: "Malo (Mascar.)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "Bajo", MODERATE: "Mod.", HIGH: "Alto", VERY_HIGH: "M.Alto", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.es.uvTierShort[tier]} (Prot.)`
        : `${DICT.es.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "Calma", BREEZY: "Brisa", WINDY: "Viento", STRONG: "Fuerte", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => fitWindExp(DICT.es.windCardShort[tier], kmh),
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (12h máx)`),
    precipAtHourExp: (pct, hh) => `${pct}% (~${hh}:00)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}h`, d),
    solarCardVal: (clk, dur) => `${clk} (en ${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "Aire",
    lblUv: "UV",
    lblSunset: "Ocaso",
    lblSunrise: "Alba",
    lblHiLo: "Máx / Mín",
    lblRain: "Lluvia",
    lblHumidity: "Humed.",
    lblWind: "Viento",
    lblBaroDelta: "Pres. ±",
    cueUmbrella: (hh) => (hh ? `Lluvia sobre las ${hh}:00 · lleva paraguas` : "Lluvia prevista · lleva paraguas"),
    cueAirElevated: "Aire cargado · usar mascarilla",
    cueAirHigh: "Aire malo · limitar salidas largas",
    cueDropAlert: "Baja de presión · hidratar y pausar",
    cueWatch: "Presión bajando · bebe agua y pausa",
    cueDryAir: "Aire seco · bebe +1 vaso de agua",
    cueHighUv: "UV alto · gafas y sombra recomendadas",
    cueWindy: "Viento fuerte · abrigo ligero",
    cueComfortDay: "Clima cómodo · ideal para caminar",
    cueEvening: "Noche tranquila · baja el brillo",
    cueOffline: "Vista sin conexión · Open-Meteo",
  },
  it: {
    titleCard: "OGGI",
    titleExp: "OGGI · METEO E COMFORT",
    localGps: "Locale",
    weatherWord: {
      CLEAR: "Sereno",
      PARTLY_CLOUDY: "Nuvol.",
      CLOUDY: "Coperto",
      FOG: "Nebbia",
      DRIZZLE: "Piogg.",
      RAIN: "Pioggia",
      SNOW: "Neve",
      STORM: "Temp.",
    },
    feelsCard: (temp, feels) => `${temp} (Perc. ${feels})`,
    feelsExp: (temp, feels) => fitFeelsExp(temp, feels, "Perc.", "Prc."),
    weatherPrecipCard: (w, pct, _umb) => (pct === null ? w : `${w} · Pioggia ${pct}%`),
    weatherHeroExp: (w, pct, umb) =>
      umb ? (pct === null ? `${w} · Omb.` : `Piog. ${pct}% Omb.`) : pct === null ? w : `${w} · OK`,
    humidityCard: (pct, tier) => `Umidità ${pct}% (${tier})`,
    humidityExp: (pct, tier) => `${pct}% (${tier})`,
    humidityTier: { DRY: "Secco", COMFORT: "Comodo", HUMID: "Umido", UNAVAILABLE: "--" },
    baroCard: (st, detail) => `Press. ${st} (${detail})`,
    baroHeroExp: (st) => `Press. ${st}`,
    baroStatus: {
      DROP_ALERT: "Calo!",
      WATCH: "In calo",
      RISING: "Sale",
      STABLE: "Stab.",
      UNAVAILABLE: "--",
    },
    airVerdictCard: {
      CLEAN: "Pulita",
      FAIR: "Discreta",
      ELEVATED: "Alta (Masch.)",
      HIGH: "Allerta (Masch.)",
      UNAVAILABLE: "--",
    },
    airVerdictExp: {
      CLEAN: "Pulita",
      FAIR: "Discreta",
      ELEVATED: "Alta (Masch.)",
      HIGH: "All. (Masch.)",
      UNAVAILABLE: "--",
    },
    uvTierShort: { LOW: "Basso", MODERATE: "Mod.", HIGH: "Alto", VERY_HIGH: "M.Alto", UNAVAILABLE: "--" },
    uvExpVal: (tier, uv) => {
      if (tier === "UNAVAILABLE" || uv === null) return "--";
      return tier === "HIGH" || tier === "VERY_HIGH"
        ? `${DICT.it.uvTierShort[tier]} (Prot.)`
        : `${DICT.it.uvTierShort[tier]} (UV ${Math.round(uv)})`;
    },
    windCardShort: { CALM: "Calmo", BREEZY: "Brezza", WINDY: "Ventoso", STRONG: "Forte", UNAVAILABLE: "--" },
    windExpVal: (tier, kmh) => {
      const w = tier === "WINDY" ? "Vent." : DICT.it.windCardShort[tier];
      return fitWindExp(w, kmh);
    },
    precipMaxExp: (pct) => (pct === null ? "--" : `${pct}% (12h max)`),
    precipAtHourExp: (pct, hh) => `${pct}% (~${hh}:00)`,
    baroDeltaRow: (h, d) => fitBaroDeltaRow(`${h}h`, d),
    solarCardVal: (clk, dur) => `${clk} (tra ${dur})`,
    solarExpVal: (clk, dur) => `${clk} (${dur})`,
    lblAir: "Aria",
    lblUv: "UV",
    lblSunset: "Tram.",
    lblSunrise: "Alba",
    lblHiLo: "Max / Min",
    lblRain: "Pioggia",
    lblHumidity: "Umidità",
    lblWind: "Vento",
    lblBaroDelta: "Press. ±",
    cueUmbrella: (hh) => (hh ? `Pioggia verso le ${hh}:00 · porta ombrello` : "Pioggia prevista · porta un ombrello"),
    cueAirElevated: "Aria densa · mascherina consigliata",
    cueAirHigh: "Aria scarsa · limita uscite lunghe",
    cueDropAlert: "Calo pressione · idratati e fai pause",
    cueWatch: "Pressione in calo · bevi acqua e pausa",
    cueDryAir: "Aria secca · bevi +1 bicchiere d'acqua",
    cueHighUv: "UV alto · occhiali e ombra consigliati",
    cueWindy: "Vento forte · porta una giacca",
    cueComfortDay: "Clima comodo · ideale per passeggiare",
    cueEvening: "Sera calma · abbassa gli schermi",
    cueOffline: "Anteprima offline · Open-Meteo",
  },
};

// ---------------------------------------------------------------------------
// Upstream Forecast & Air Parsing + Payload Assembly (v0.7.0)
// ---------------------------------------------------------------------------

export interface RawOpenMeteoForecast {
  latitude?: number;
  longitude?: number;
  utc_offset_seconds?: number;
  timezone?: string;
  timezone_abbreviation?: string;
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
    uv_index?: Array<number | null>;
    cloud_cover?: Array<number | null>;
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

export interface RawOpenMeteoAir {
  current?: {
    time?: number;
    us_aqi?: number | null;
    pm2_5?: number | null;
  };
}

export interface WidgetResponsePayload {
  meta: {
    version: string;
    lang: WidgetLang;
    city: string;
    lat: number;
    lon: number;
    tzAbbr: string;
    updatedClock: string;
    offline: boolean;
    generatedAtSec: number;
  };
  display: {
    cardHdr: string;
    cardHero: string;
    cardBaro: string;
    cardColLbl: string;
    cardColVal: string;
    expHdr: string;
    expDayHero: string;
    expDayLbl: string;
    expDayVal: string;
    expEnvHero: string;
    expEnvLbl: string;
    expEnvVal: string;
    expCue: string;
  };
  images: {
    solarArc: string;
    baroSpark: string;
    ruleV: string;
  };
}

function findSeriesNear(
  times: number[],
  values: Array<number | null> | undefined,
  targetSec: number,
  maxSkewSec = 5400
): number | null {
  if (!values || values.length === 0) return null;
  const len = Math.min(times.length, values.length);
  let best: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < len; i++) {
    const val = values[i];
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    const d = Math.abs(times[i] - targetSec);
    if (d <= maxSkewSec && d < bestDist) {
      bestDist = d;
      best = val;
    }
  }
  return best;
}

export function classifyWidgetWeather(
  code: number | null | undefined,
  cloudCoverPct: number
): WidgetWeatherCondition {
  if (typeof code === "number" && Number.isFinite(code)) {
    const c = Math.round(code);
    if (c === 0) return "CLEAR";
    if (c === 1 || c === 2) return "PARTLY_CLOUDY";
    if (c === 3) return "CLOUDY";
    if (c === 45 || c === 48) return "FOG";
    if (c >= 51 && c <= 57) return "DRIZZLE";
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "RAIN";
    if ((c >= 71 && c <= 77) || (c >= 85 && c <= 86)) return "SNOW";
    if (c >= 95 && c <= 99) return "STORM";
  }
  if (cloudCoverPct < 30) return "CLEAR";
  if (cloudCoverPct < 70) return "PARTLY_CLOUDY";
  return "CLOUDY";
}

export function classifyWidgetHumidity(humidityPct: number | null): WidgetHumidityTier {
  if (humidityPct === null || !Number.isFinite(humidityPct)) return "UNAVAILABLE";
  if (humidityPct < 40) return "DRY";
  if (humidityPct <= 65) return "COMFORT";
  return "HUMID";
}

function classifyBaro(
  currentHpa: number | null,
  d3: number | null,
  d6: number | null
): BaroTrendStatus {
  if (currentHpa === null || !Number.isFinite(currentHpa)) return "UNAVAILABLE";
  if ((d3 !== null && d3 <= -3.0) || (d6 !== null && d6 <= -5.0)) return "DROP_ALERT";
  if ((d3 !== null && d3 <= -1.5) || (d6 !== null && d6 <= -3.0)) return "WATCH";
  if ((d3 !== null && d3 >= 1.5) || (d6 !== null && d6 >= 3.0)) return "RISING";
  return "STABLE";
}

/**
 * Japan-safe Air Quality verdict combining PM2.5 (Japan MOE 35 ug/m3 anchor) and US AQI,
 * always taking the STRICTER (worse) tier.
 */
export function classifyWidgetAirVerdict(
  usAqi: number | null,
  pm25: number | null
): WidgetAirVerdict {
  const hasAqi = usAqi !== null && Number.isFinite(usAqi);
  const hasPm = pm25 !== null && Number.isFinite(pm25);
  if (!hasAqi && !hasPm) return "UNAVAILABLE";

  const pmRank = (v: number) => (v <= 15 ? 0 : v <= 35 ? 1 : v <= 70 ? 2 : 3);
  const aqiRank = (v: number) => (v <= 50 ? 0 : v <= 100 ? 1 : v <= 150 ? 2 : 3);

  let worst = -1;
  if (hasPm) worst = Math.max(worst, pmRank(pm25!));
  if (hasAqi) worst = Math.max(worst, aqiRank(usAqi!));

  if (worst === 0) return "CLEAN";
  if (worst === 1) return "FAIR";
  if (worst === 2) return "ELEVATED";
  return "HIGH";
}

function classifyUv(uv: number | null): WidgetUvTier {
  if (uv === null || !Number.isFinite(uv)) return "UNAVAILABLE";
  if (uv < 3) return "LOW";
  if (uv < 6) return "MODERATE";
  if (uv < 8) return "HIGH";
  return "VERY_HIGH";
}

function classifyWind(kmh: number | null): WidgetWindTier {
  if (kmh === null || !Number.isFinite(kmh)) return "UNAVAILABLE";
  if (kmh < 15) return "CALM";
  if (kmh < 30) return "BREEZY";
  if (kmh < 45) return "WINDY";
  return "STRONG";
}

function localCalendarDayIndex(epochMs: number, utcOffsetSec: number): number {
  return Math.floor((epochMs + utcOffsetSec * 1000) / 86_400_000);
}

/**
 * Pick the active solar day for `nowMs`.
 * Critically: during pre-dawn (local midnight through sunrise, e.g. 05:30),
 * selects TODAY's upcoming sunrise/sunset pair so `nowMs < sunriseMs` (pre-dawn
 * state & left-side crescent moon) rather than lingering on yesterday's solar day.
 */
export function selectSolarDay(
  nowMs: number,
  dailySunriseSec: number[],
  dailySunsetSec: number[],
  utcOffsetSec = 0
): { sunriseMs: number; sunsetMs: number; nextSunriseMs: number } {
  const DAY_MS = 86_400_000;
  const count = Math.min(dailySunriseSec.length, dailySunsetSec.length);
  if (count === 0) {
    const base =
      localCalendarDayIndex(nowMs, utcOffsetSec) * DAY_MS - utcOffsetSec * 1000;
    return {
      sunriseMs: base + 6 * 3600_000,
      sunsetMs: base + 18 * 3600_000,
      nextSunriseMs: base + 30 * 3600_000,
    };
  }
  const pairs = Array.from({ length: count }, (_, idx) => ({
    sunriseMs: dailySunriseSec[idx] * 1000,
    sunsetMs: dailySunsetSec[idx] * 1000,
  })).sort((a, b) => a.sunriseMs - b.sunriseMs);

  const nowDay = localCalendarDayIndex(nowMs, utcOffsetSec);
  const sameDayPairIdx = pairs.findIndex(
    (p) => localCalendarDayIndex(p.sunriseMs, utcOffsetSec) === nowDay
  );
  if (sameDayPairIdx >= 0) {
    const cur = pairs[sameDayPairIdx];
    const nextSunriseMs =
      nowMs < cur.sunriseMs
        ? cur.sunriseMs
        : sameDayPairIdx + 1 < pairs.length
          ? pairs[sameDayPairIdx + 1].sunriseMs
          : cur.sunriseMs + DAY_MS;
    return { sunriseMs: cur.sunriseMs, sunsetMs: cur.sunsetMs, nextSunriseMs };
  }

  let activeIdx = -1;
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].sunriseMs <= nowMs) activeIdx = i;
  }
  if (activeIdx === -1) {
    return {
      sunriseMs: pairs[0].sunriseMs,
      sunsetMs: pairs[0].sunsetMs,
      nextSunriseMs: pairs[0].sunriseMs,
    };
  }
  const cur = pairs[activeIdx];
  const nextSunriseMs =
    activeIdx + 1 < pairs.length ? pairs[activeIdx + 1].sunriseMs : cur.sunriseMs + DAY_MS;
  return { sunriseMs: cur.sunriseMs, sunsetMs: cur.sunsetMs, nextSunriseMs };
}

function formatTzOffsetFallback(utcOffsetSec: number): string {
  const hrs = Math.round(utcOffsetSec / 3600);
  if (hrs === 0) return "UTC";
  return `GMT${hrs > 0 ? "+" : ""}${hrs}`;
}

export interface BuildWidgetPayloadInput {
  lang: WidgetLang;
  cityLabel: string;
  lat: number;
  lon: number;
  nowMs: number;
  forecast: RawOpenMeteoForecast | null;
  air: RawOpenMeteoAir | null;
  utcOffsetFallbackSec?: number;
  offline?: boolean;
}

export function buildWidgetPayload(input: BuildWidgetPayloadInput): WidgetResponsePayload {
  const { lang, cityLabel, lat, lon, nowMs, forecast, air } = input;
  const t = DICT[lang];
  const isOffline = Boolean(input.offline || !forecast);

  const utcOffsetSec =
    typeof forecast?.utc_offset_seconds === "number" && Number.isFinite(forecast.utc_offset_seconds)
      ? forecast.utc_offset_seconds
      : (input.utcOffsetFallbackSec ?? Math.round(lon / 15) * 3600);

  const rawTzAbbr =
    typeof forecast?.timezone_abbreviation === "string" && forecast.timezone_abbreviation.trim().length > 0
      ? forecast.timezone_abbreviation.trim()
      : formatTzOffsetFallback(utcOffsetSec);

  const nowSec = Math.floor(nowMs / 1000);
  const clockNow = formatLocalClock(nowMs, utcOffsetSec);

  // Compute solar day (or local-offset fallback if offline)
  let dailySunriseSec = Array.isArray(forecast?.daily?.sunrise) ? forecast.daily.sunrise : [];
  let dailySunsetSec = Array.isArray(forecast?.daily?.sunset) ? forecast.daily.sunset : [];

  if (dailySunriseSec.length === 0 || dailySunsetSec.length === 0) {
    const localDayStartUtcMs =
      localCalendarDayIndex(nowMs, utcOffsetSec) * 86_400_000 - utcOffsetSec * 1000;
    const r0 = Math.floor((localDayStartUtcMs + 6 * 3600_000 + 30 * 60_000) / 1000);
    const s0 = Math.floor((localDayStartUtcMs + 17 * 3600_000 + 30 * 60_000) / 1000);
    dailySunriseSec = [r0 - 86400, r0, r0 + 86400];
    dailySunsetSec = [s0 - 86400, s0, s0 + 86400];
  }

  const { sunriseMs, sunsetMs, nextSunriseMs } = selectSolarDay(
    nowMs,
    dailySunriseSec,
    dailySunsetSec,
    utcOffsetSec
  );

  const isPreSunrise = nowMs < sunriseMs;
  const isPostSunset = nowMs >= sunsetMs;
  const isDay = !isPreSunrise && !isPostSunset;

  const targetSolarMs = isPreSunrise ? sunriseMs : isPostSunset ? nextSunriseMs : sunsetMs;
  const solarCountdownMs = Math.max(0, targetSolarMs - nowMs);
  const solarClock = formatLocalClock(targetSolarMs, utcOffsetSec);
  const solarDurCompact = formatDurationCompactLoc(solarCountdownMs, lang);
  const solarDurCard =
    estimateLvglWidthPx(t.solarCardVal(solarClock, formatDurationHmLoc(solarCountdownMs, lang))) <= 224
      ? formatDurationHmLoc(solarCountdownMs, lang)
      : solarDurCompact;

  const hTimes = Array.isArray(forecast?.hourly?.time) ? forecast.hourly.time : [];
  const hPress = Array.isArray(forecast?.hourly?.surface_pressure) ? forecast.hourly.surface_pressure : [];
  const hTemps = Array.isArray(forecast?.hourly?.temperature_2m) ? forecast.hourly.temperature_2m : [];
  const hPrecip = Array.isArray(forecast?.hourly?.precipitation_probability)
    ? forecast.hourly.precipitation_probability
    : [];
  const hUv = Array.isArray(forecast?.hourly?.uv_index) ? forecast.hourly.uv_index : [];
  const hHum = Array.isArray(forecast?.hourly?.relative_humidity_2m) ? forecast.hourly.relative_humidity_2m : [];
  const hWind = Array.isArray(forecast?.hourly?.wind_speed_10m) ? forecast.hourly.wind_speed_10m : [];
  const hCodes = Array.isArray(forecast?.hourly?.weather_code) ? forecast.hourly.weather_code : [];

  const refSec =
    typeof forecast?.current?.time === "number" && Number.isFinite(forecast.current.time)
      ? forecast.current.time
      : nowSec;

  const cloudCoverPct =
    typeof forecast?.current?.cloud_cover === "number" && Number.isFinite(forecast.current.cloud_cover)
      ? Math.max(0, Math.min(100, Math.round(forecast.current.cloud_cover)))
      : 42;

  const rawTemp =
    typeof forecast?.current?.temperature_2m === "number" && Number.isFinite(forecast.current.temperature_2m)
      ? forecast.current.temperature_2m
      : findSeriesNear(hTimes, hTemps, refSec);
  const rawFeels =
    typeof forecast?.current?.apparent_temperature === "number" &&
    Number.isFinite(forecast.current.apparent_temperature)
      ? forecast.current.apparent_temperature
      : rawTemp;
  const rawHum =
    typeof forecast?.current?.relative_humidity_2m === "number" &&
    Number.isFinite(forecast.current.relative_humidity_2m)
      ? forecast.current.relative_humidity_2m
      : findSeriesNear(hTimes, hHum, refSec);
  const rawWind =
    typeof forecast?.current?.wind_speed_10m === "number" && Number.isFinite(forecast.current.wind_speed_10m)
      ? forecast.current.wind_speed_10m
      : findSeriesNear(hTimes, hWind, refSec);
  const rawCode =
    typeof forecast?.current?.weather_code === "number" && Number.isFinite(forecast.current.weather_code)
      ? forecast.current.weather_code
      : findSeriesNear(hTimes, hCodes, refSec);
  const rawUv =
    typeof forecast?.current?.uv_index === "number" && Number.isFinite(forecast.current.uv_index)
      ? forecast.current.uv_index
      : findSeriesNear(hTimes, hUv, refSec);
  const rawPrecipNow =
    typeof forecast?.current?.precipitation_probability === "number" &&
    Number.isFinite(forecast.current.precipitation_probability)
      ? forecast.current.precipitation_probability
      : findSeriesNear(hTimes, hPrecip, refSec);

  const tempC = rawTemp !== null ? Math.round(rawTemp) : null;
  const feelsC = rawFeels !== null ? Math.round(rawFeels) : tempC;
  const humidityPct = rawHum !== null ? Math.max(0, Math.min(100, Math.round(rawHum))) : null;
  const windKmh = rawWind !== null ? Math.max(0, Math.round(rawWind)) : null;
  const uvVal = rawUv !== null ? Math.max(0, Math.round(rawUv * 10) / 10) : null;
  const precipNowPct =
    rawPrecipNow !== null ? Math.max(0, Math.min(100, Math.round(rawPrecipNow))) : null;

  // 12h upcoming precipitation max and first rainy hour (>=40%)
  const baseHourSec = Math.floor(refSec / 3600) * 3600;
  let precipMax12h: number | null = precipNowPct;
  let firstRainHh: string | null = null;
  for (let h = 0; h <= 11; h++) {
    const p = findSeriesNear(hTimes, hPrecip, baseHourSec + h * 3600, 2400);
    if (p !== null) {
      const rp = Math.max(0, Math.min(100, Math.round(p)));
      if (precipMax12h === null || rp > precipMax12h) precipMax12h = rp;
      if (firstRainHh === null && rp >= 40) {
        firstRainHh = formatLocalClock((baseHourSec + h * 3600) * 1000, utcOffsetSec).slice(0, 2);
      }
    }
  }
  const precipDisplayPct: number | null =
    precipNowPct !== null && precipMax12h !== null
      ? Math.max(precipNowPct, precipMax12h)
      : precipMax12h ?? precipNowPct;

  // Daily High / Low matched to local calendar day
  const nowDay = localCalendarDayIndex(nowMs, utcOffsetSec);
  let dailyIdx = dailySunriseSec.findIndex(
    (s) => localCalendarDayIndex(s * 1000, utcOffsetSec) === nowDay
  );
  if (dailyIdx < 0) dailyIdx = dailySunriseSec.length > 1 ? 1 : 0;
  const rawMax = forecast?.daily?.temperature_2m_max?.[dailyIdx];
  const rawMin = forecast?.daily?.temperature_2m_min?.[dailyIdx];
  const maxC = typeof rawMax === "number" && Number.isFinite(rawMax) ? Math.round(rawMax) : null;
  const minC = typeof rawMin === "number" && Number.isFinite(rawMin) ? Math.round(rawMin) : null;

  const weatherCond = classifyWidgetWeather(rawCode, cloudCoverPct);
  const weatherWord = t.weatherWord[weatherCond];
  const umbrellaNeeded =
    (precipNowPct !== null && precipNowPct >= 40) ||
    (precipMax12h !== null && precipMax12h >= 40) ||
    weatherCond === "RAIN" ||
    weatherCond === "DRIZZLE" ||
    weatherCond === "STORM" ||
    weatherCond === "SNOW";

  const humidityTier = classifyWidgetHumidity(humidityPct);
  const uvTier = classifyUv(uvVal);
  const windTier = classifyWind(windKmh);

  // Barometric history & 3h/6h deltas
  const currentHpa =
    typeof forecast?.current?.surface_pressure === "number" &&
    Number.isFinite(forecast.current.surface_pressure)
      ? Math.round(forecast.current.surface_pressure * 10) / 10
      : findSeriesNear(hTimes, hPress, refSec);

  const p3 = findSeriesNear(hTimes, hPress, refSec - 3 * 3600);
  const p6 = findSeriesNear(hTimes, hPress, refSec - 6 * 3600);
  const d3 = currentHpa !== null && p3 !== null ? Math.round((currentHpa - p3) * 10) / 10 : null;
  const d6 = currentHpa !== null && p6 !== null ? Math.round((currentHpa - p6) * 10) / 10 : null;

  const history12h: number[] = [];
  for (let h = 12; h >= 1; h--) {
    const sample = findSeriesNear(hTimes, hPress, refSec - h * 3600, 2400);
    if (sample !== null) history12h.push(Math.round(sample * 10) / 10);
  }
  if (currentHpa !== null) history12h.push(currentHpa);

  const baroStatus = classifyBaro(currentHpa, d3, d6);
  const baroStatusText = t.baroStatus[baroStatus];

  // Japan-safe Air Quality verdict (stricter of PM2.5 and US AQI; zero jargon tokens)
  const usAqi =
    typeof air?.current?.us_aqi === "number" && Number.isFinite(air.current.us_aqi)
      ? Math.max(0, Math.round(air.current.us_aqi))
      : null;
  const pm25 =
    typeof air?.current?.pm2_5 === "number" && Number.isFinite(air.current.pm2_5)
      ? Math.max(0, Math.round(air.current.pm2_5 * 10) / 10)
      : null;
  const airVerdict = classifyWidgetAirVerdict(usAqi, pm25);

  // Dynamic monochrome PNGs (100x64, 100x44, 20x100)
  const dayLen = Math.max(1, sunsetMs - sunriseMs);
  const rawSolarT = (nowMs - sunriseMs) / dayLen;
  const solarArc = renderSolarArcPngBase64({
    tMorningEnd: 0.2,
    tPeakEnd: 0.6,
    tCaffeine: 0.7,
    rawSolarT,
    cloudCoverPct,
    weatherCondition: weatherCond,
  });

  const baroSpark = renderBaroSparkPngBase64({
    history12h: history12h.length >= 2 ? history12h : [1013.2, 1013.0, 1012.8, 1012.5, 1012.4],
    status: baroStatus,
  });

  const ruleV = renderRuleVPngBase64();

  // Practical 1-line daily cue (priority: offline -> rain/umbrella -> air mask -> baro drop/watch -> dry -> high UV -> windy -> day/evening)
  let cueBody: string;
  if (isOffline) {
    cueBody = t.cueOffline;
  } else if (umbrellaNeeded) {
    cueBody = t.cueUmbrella(firstRainHh);
  } else if (airVerdict === "HIGH") {
    cueBody = t.cueAirHigh;
  } else if (airVerdict === "ELEVATED") {
    cueBody = t.cueAirElevated;
  } else if (baroStatus === "DROP_ALERT") {
    cueBody = t.cueDropAlert;
  } else if (baroStatus === "WATCH") {
    cueBody = t.cueWatch;
  } else if (humidityTier === "DRY") {
    cueBody = t.cueDryAir;
  } else if (isDay && (uvTier === "HIGH" || uvTier === "VERY_HIGH")) {
    cueBody = t.cueHighUv;
  } else if (windTier === "WINDY" || windTier === "STRONG") {
    cueBody = t.cueWindy;
  } else if (!isDay) {
    cueBody = t.cueEvening;
  } else {
    cueBody = t.cueComfortDay;
  }
  const expCueSuffix = " · Open-Meteo";
  const expCueMaxBodyPx = Math.max(120, 532 - estimateLvglWidthPx(expCueSuffix));
  const expCueLine = isOffline
    ? fitSingleLinePx(cueBody, 532)
    : `${fitSingleLinePx(cueBody, expCueMaxBodyPx)}${expCueSuffix}`;

  // --- Card (352x288) ---
  const fullCardHdr = `${t.titleCard} · ${cityLabel} · ${clockNow}`;
  const cardHdr =
    estimateLvglWidthPx(fullCardHdr) <= 328
      ? fullCardHdr
      : fitSingleLinePx(`${cityLabel} · ${clockNow}`, 328);

  const tempStr = tempC !== null ? `${tempC}°C` : "--°C";
  const feelsStr = feelsC !== null ? `${feelsC}°` : "--°";
  const cardHeroL1 = fitSingleLinePx(t.feelsCard(tempStr, feelsStr), 224);
  const rawCardHeroL2 = t.weatherPrecipCard(
    weatherWord,
    precipDisplayPct,
    umbrellaNeeded
  );
  const dedupCardHeroL2 =
    weatherCond === "RAIN"
      ? rawCardHeroL2.replace(
          new RegExp(`^(${weatherWord.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}) · \\1 `),
          "$1 · "
        )
      : rawCardHeroL2;
  const cardHeroL2 = fitSingleLinePx(dedupCardHeroL2, 224);
  const cardHero = `${cardHeroL1}\n${cardHeroL2}`;

  const cardBaroL1 =
    humidityPct !== null
      ? fitSingleLinePx(t.humidityCard(humidityPct, t.humidityTier[humidityTier]), 224)
      : fitSingleLinePx(`${t.lblHumidity} --`, 224);
  const baroDetailCard =
    baroStatus === "DROP_ALERT" || baroStatus === "WATCH"
      ? formatSignedDelta(d3)
      : currentHpa !== null
        ? `${Math.round(currentHpa)}`
        : "--";
  const cardBaroL2 = fitSingleLinePx(t.baroCard(baroStatusText, baroDetailCard), 224);
  const cardBaro = `${cardBaroL1}\n${cardBaroL2}`;

  const solarLbl = isDay ? t.lblSunset : t.lblSunrise;
  const cardColLbl = [
    fitSingleLinePx(t.lblAir, 98),
    fitSingleLinePx(t.lblUv, 98),
    fitSingleLinePx(solarLbl, 98),
  ].join("\n");

  const uvWindCard = `${t.uvTierShort[uvTier]} · ${t.windCardShort[windTier]}`;
  const cardColVal = [
    fitSingleLinePx(t.airVerdictCard[airVerdict], 224),
    fitSingleLinePx(uvWindCard, 224),
    fitSingleLinePx(t.solarCardVal(solarClock, solarDurCard), 224),
  ].join("\n");

  // --- Expanded (576x288) ---
  const fullExpHdr = `${t.titleExp} · ${cityLabel} · ${clockNow} ${rawTzAbbr}`;
  const expHdr =
    estimateLvglWidthPx(fullExpHdr) <= 544
      ? fullExpHdr
      : fitSingleLinePx(`${t.titleCard} · ${cityLabel} · ${clockNow} ${rawTzAbbr}`, 544);

  const expDayHeroL1 = fitSingleLinePx(t.feelsExp(tempStr, feelsStr), 146);
  const expDayHeroL2 = fitSingleLinePx(
    t.weatherHeroExp(weatherWord, precipDisplayPct, umbrellaNeeded),
    146
  );
  const expDayHero = `${expDayHeroL1}\n${expDayHeroL2}`;

  const expDayLbl = [
    fitSingleLinePx(t.lblHiLo, 110),
    fitSingleLinePx(t.lblRain, 110),
    fitSingleLinePx(t.lblUv, 110),
    fitSingleLinePx(solarLbl, 110),
  ].join("\n");

  const hiLoStr = maxC !== null && minC !== null ? `${maxC}° / ${minC}°` : "-- / --";
  const rainExpStr =
    firstRainHh !== null && precipMax12h !== null
      ? t.precipAtHourExp(precipMax12h, firstRainHh)
      : t.precipMaxExp(precipMax12h);
  const expDayVal = [
    fitSingleLinePx(hiLoStr, 146),
    fitSingleLinePx(rainExpStr, 146),
    fitSingleLinePx(t.uvExpVal(uvTier, uvVal), 146),
    fitSingleLinePx(t.solarExpVal(solarClock, solarDurCompact), 146),
  ].join("\n");

  const expEnvHeroL1 = fitSingleLinePx(t.baroHeroExp(baroStatusText), 148);
  const expEnvHeroL2 =
    currentHpa !== null
      ? fitSingleLinePx(`${Math.round(currentHpa)} hPa (${formatSignedDelta(d3)})`, 148)
      : "-- hPa";
  const expEnvHero = `${expEnvHeroL1}\n${expEnvHeroL2}`;

  const expEnvLbl = [
    fitSingleLinePx(t.lblHumidity, 98),
    fitSingleLinePx(t.lblAir, 98),
    fitSingleLinePx(t.lblWind, 98),
    fitSingleLinePx(t.lblBaroDelta, 98),
  ].join("\n");

  const baroDeltaVal =
    d6 !== null
      ? t.baroDeltaRow(6, formatSignedDelta(d6))
      : d3 !== null
        ? t.baroDeltaRow(3, formatSignedDelta(d3))
        : "--";

  const expEnvVal = [
    fitSingleLinePx(
      humidityPct !== null ? t.humidityExp(humidityPct, t.humidityTier[humidityTier]) : "--",
      148
    ),
    fitSingleLinePx(t.airVerdictExp[airVerdict], 148),
    fitSingleLinePx(windKmh !== null ? t.windExpVal(windTier, windKmh) : "--", 148),
    fitSingleLinePx(baroDeltaVal, 148),
  ].join("\n");

  const expCue = expCueLine;

  return {
    meta: {
      version: "0.7.0",
      lang,
      city: cityLabel,
      lat: Math.round(lat * 10) / 10,
      lon: Math.round(lon * 10) / 10,
      tzAbbr: rawTzAbbr,
      updatedClock: clockNow,
      offline: isOffline,
      generatedAtSec: nowSec,
    },
    display: {
      cardHdr,
      cardHero,
      cardBaro,
      cardColLbl,
      cardColVal,
      expHdr,
      expDayHero,
      expDayLbl,
      expDayVal,
      expEnvHero,
      expEnvLbl,
      expEnvVal,
      expCue,
    },
    images: {
      solarArc,
      baroSpark,
      ruleV,
    },
  };
}
