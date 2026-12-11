import {
  renderBaroSparkPngBase64,
  renderRuleVPngBase64,
  renderSolarArcPngBase64,
  type BaroTrendStatus,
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

/**
 * RFC 4647 / RFC 9110 weighted Accept-Language parser.
 * Parses comma-separated tags with optional `;q=<weight>`, discards `q=0` / invalid weights / `*`,
 * clamps weights to `(0, 1]`, sorts stably descending by `q`, and returns the first supported WidgetLang.
 */
export function parseAcceptLanguage(header: string | null | undefined): WidgetLang | null {
  if (!header || !header.trim()) return null;
  const candidates: Array<{ lang: WidgetLang; q: number; idx: number }> = [];
  const parts = header.split(",");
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
      const parsed = Number(param.slice(2).trim());
      if (!Number.isFinite(parsed) || parsed < 0) {
        validWeight = false;
        break;
      }
      q = Math.min(1, parsed);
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
// 8-Language Widget Dictionary (Full Diacritics, Natural Copy, Zero Emojis)
// ---------------------------------------------------------------------------

type AqiTierKey =
  | "GOOD"
  | "MODERATE"
  | "USG"
  | "UNHEALTHY"
  | "VERY_UNHEALTHY"
  | "HAZARDOUS"
  | "UNAVAILABLE";

interface WidgetDict {
  titleCard: string;
  titleExp: string;
  localGps: string;
  sunsetShort: string;
  sunriseShort: string;
  sunsetUntil: string;
  sunriseUntil: string;
  cafCardBefore: (clock: string) => string;
  cafDone: string;
  cafUntil: (clock: string) => string;
  cafAfter: (clock: string) => string;
  lblSun: string;
  lblPeak: string;
  lblCaf: string;
  lblLightCard: string;
  lblLightExp: string;
  lblDelta36: string;
  lblAqi: string;
  lblPm25: string;
  lblCloud: string;
  approxMin: (min: number) => string;
  baroStatus: Record<BaroTrendStatus, string>;
  aqiTier: Record<AqiTierKey, string>;
  cueDropAlert: string;
  cueWatch: string;
  cuePoorAir: string;
  cueMorning: (min: number) => string;
  cuePeak: string;
  cueCafLast: (clock: string) => string;
  cueEvening: string;
  cueNight: string;
  cueOffline: string;
}

const DICT: Record<WidgetLang, WidgetDict> = {
  en: {
    titleCard: "DAYLIGHT",
    titleExp: "DAYLIGHT & FOCUS",
    localGps: "Local",
    sunsetShort: "Sunset",
    sunriseShort: "Sunrise",
    sunsetUntil: "Sunset in",
    sunriseUntil: "Sunrise in",
    cafCardBefore: (c) => `Caffeine <${c}`,
    cafDone: "Caffeine Off",
    cafUntil: (c) => `<${c} OK`,
    cafAfter: (c) => `Off (${c})`,
    lblSun: "Sun",
    lblPeak: "Peak",
    lblCaf: "Caffeine",
    lblLightCard: "Light",
    lblLightExp: "Light/UV",
    lblDelta36: "3h / 6h",
    lblAqi: "US AQI",
    lblPm25: "PM2.5",
    lblCloud: "Cloud",
    approxMin: (m) => `~${m}m`,
    baroStatus: {
      DROP_ALERT: "Alert",
      WATCH: "Watch",
      RISING: "Rising",
      STABLE: "Stable",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "Good",
      MODERATE: "Moderate",
      USG: "Sens.",
      UNHEALTHY: "Poor",
      VERY_UNHEALTHY: "V.Poor",
      HAZARDOUS: "Hazard",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "Sharp pressure drop · hydrate & pace",
    cueWatch: "Pressure easing · hydrate & pace breaks",
    cuePoorAir: "Elevated air haze · shorten outdoor stay",
    cueMorning: (m) => `Morning light window · ~${m}m outdoors`,
    cuePeak: "Prime focus window · tackle deep work",
    cueCafLast: (c) => `Last caffeine window before ${c}`,
    cueEvening: "Past caffeine time · switch to water",
    cueNight: "Evening wind-down · dim bright screens",
    cueOffline: "Offline cached preview · Open-Meteo",
  },
  ja: {
    titleCard: "光と気圧",
    titleExp: "光・気圧・集中",
    localGps: "現在地",
    sunsetShort: "日没まで",
    sunriseShort: "日の出まで",
    sunsetUntil: "日没まで",
    sunriseUntil: "日の出まで",
    cafCardBefore: (c) => `カフェイン ~${c}`,
    cafDone: "カフェイン控えめ",
    cafUntil: (c) => `${c}まで`,
    cafAfter: (c) => `控えめ (${c})`,
    lblSun: "日の出/没",
    lblPeak: "集中帯",
    lblCaf: "カフェイン",
    lblLightCard: "朝の光",
    lblLightExp: "光 / UV",
    lblDelta36: "3/6時間",
    lblAqi: "空気質",
    lblPm25: "PM2.5",
    lblCloud: "雲量",
    approxMin: (m) => `約${m}分`,
    baroStatus: {
      DROP_ALERT: "急低下",
      WATCH: "低下注意",
      RISING: "上昇",
      STABLE: "安定",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "良好",
      MODERATE: "普通",
      USG: "敏感",
      UNHEALTHY: "低下",
      VERY_UNHEALTHY: "悪化",
      HAZARDOUS: "警戒",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "気圧が急低下 · 水分補給と休憩を多めに",
    cueWatch: "気圧がゆるやかに低下 · 休憩を意識",
    cuePoorAir: "空気質がやや低下 · 屋外は短めに",
    cueMorning: (m) => `朝の光の時間帯 · 屋外で約${m}分が目安`,
    cuePeak: "集中しやすい時間帯 · 重要作業に最適",
    cueCafLast: (c) => `${c}までカフェイン目安 · 以後は水へ`,
    cueEvening: "カフェイン控えめ時間 · 水や白湯へ",
    cueNight: "夜の休息時間 · 画面の光を控えめに",
    cueOffline: "オフライン表示 · Open-Meteo",
  },
  zh: {
    titleCard: "光照·气压",
    titleExp: "光照·气压·专注",
    localGps: "本地",
    sunsetShort: "日落",
    sunriseShort: "日出",
    sunsetUntil: "距日落",
    sunriseUntil: "距日出",
    cafCardBefore: (c) => `咖啡因 <${c}`,
    cafDone: "停用咖啡因",
    cafUntil: (c) => `${c}前`,
    cafAfter: (c) => `已过 (${c})`,
    lblSun: "日出/落",
    lblPeak: "专注期",
    lblCaf: "咖啡因",
    lblLightCard: "晨光",
    lblLightExp: "晨光/UV",
    lblDelta36: "3/6小时",
    lblAqi: "空气质量",
    lblPm25: "PM2.5",
    lblCloud: "云量",
    approxMin: (m) => `约${m}分`,
    baroStatus: {
      DROP_ALERT: "骤降",
      WATCH: "注意",
      RISING: "上升",
      STABLE: "稳定",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "优",
      MODERATE: "良",
      USG: "轻度",
      UNHEALTHY: "中度",
      VERY_UNHEALTHY: "重度",
      HAZARDOUS: "严重",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "气压骤降 · 注意补水与调整节奏",
    cueWatch: "气压偏低 · 适当补水与休息",
    cuePoorAir: "空气较差 · 缩短户外停留时间",
    cueMorning: (m) => `晨光窗口 · 户外约${m}分钟`,
    cuePeak: "专注黄金期 · 适合处理核心任务",
    cueCafLast: (c) => `咖啡因建议${c}前 · 之后改喝水`,
    cueEvening: "建议停用咖啡因 · 改喝温水",
    cueNight: "夜间放松 · 调暗屏幕与灯光",
    cueOffline: "离线预览 · Open-Meteo",
  },
  ko: {
    titleCard: "햇빛·기압",
    titleExp: "햇빛·기압·집중",
    localGps: "현재위치",
    sunsetShort: "일몰",
    sunriseShort: "일출",
    sunsetUntil: "일몰까지",
    sunriseUntil: "일출까지",
    cafCardBefore: (c) => `카페인 <${c}`,
    cafDone: "카페인 자제",
    cafUntil: (c) => `${c}까지`,
    cafAfter: (c) => `자제 (${c})`,
    lblSun: "일출/몰",
    lblPeak: "집중 피크",
    lblCaf: "카페인",
    lblLightCard: "아침 햇빛",
    lblLightExp: "햇빛/UV",
    lblDelta36: "3/6시간",
    lblAqi: "대기질",
    lblPm25: "PM2.5",
    lblCloud: "구름양",
    approxMin: (m) => `약${m}분`,
    baroStatus: {
      DROP_ALERT: "급하강",
      WATCH: "주의",
      RISING: "상승",
      STABLE: "안정",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "좋음",
      MODERATE: "보통",
      USG: "민감",
      UNHEALTHY: "나쁨",
      VERY_UNHEALTHY: "매우나쁨",
      HAZARDOUS: "위험",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "기압 급하강 · 수분 보충과 휴식 권장",
    cueWatch: "기압 완만 하강 · 수분과 휴식 챙기기",
    cuePoorAir: "대기질 저하 · 야외 활동 짧게",
    cueMorning: (m) => `아침 햇빛 시간 · 야외 약${m}분 권장`,
    cuePeak: "집중 최적기 · 핵심 업무에 집중",
    cueCafLast: (c) => `카페인 ${c}까지 권장 · 이후 물 섭취`,
    cueEvening: "카페인 제한 시간 · 물이나 차 권장",
    cueNight: "저녁 휴식 시간 · 화면 밝기 낮추기",
    cueOffline: "오프라인 미리보기 · Open-Meteo",
  },
  de: {
    titleCard: "LICHT",
    titleExp: "LICHT & FOKUS",
    localGps: "Lokal",
    sunsetShort: "Untergang",
    sunriseShort: "Aufgang",
    sunsetUntil: "Untergang in",
    sunriseUntil: "Aufgang in",
    cafCardBefore: (c) => `Koffein <${c}`,
    cafDone: "Koffein Aus",
    cafUntil: (c) => `<${c} OK`,
    cafAfter: (c) => `Aus (${c})`,
    lblSun: "Sonne",
    lblPeak: "Fokus",
    lblCaf: "Koffein",
    lblLightCard: "Licht",
    lblLightExp: "Licht/UV",
    lblDelta36: "3h / 6h",
    lblAqi: "US AQI",
    lblPm25: "PM2.5",
    lblCloud: "Wolken",
    approxMin: (m) => `~${m}m`,
    baroStatus: {
      DROP_ALERT: "Abfall",
      WATCH: "Beob.",
      RISING: "Steigt",
      STABLE: "Stabil",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "Gut",
      MODERATE: "Mäßig",
      USG: "Sens.",
      UNHEALTHY: "Schl.",
      VERY_UNHEALTHY: "S.Schl",
      HAZARDOUS: "Gefahr",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "Starker Druckabfall · trinken & pausieren",
    cueWatch: "Druck fällt leicht · Pausen einplanen",
    cuePoorAir: "Luft belastet · draußen kurz bleiben",
    cueMorning: (m) => `Morgenlicht · ~${m}m draußen einplanen`,
    cuePeak: "Fokus-Hoch · Kernaufgaben jetzt angehen",
    cueCafLast: (c) => `Koffein bis ${c} · danach Wasser`,
    cueEvening: "Koffein-Grenze vorbei · Wasser wählen",
    cueNight: "Abendruhe · Bildschirme abdunkeln",
    cueOffline: "Offline-Vorschau · Open-Meteo",
  },
  fr: {
    titleCard: "LUMIÈRE",
    titleExp: "LUMIÈRE & FOCUS",
    localGps: "Local",
    sunsetShort: "Coucher",
    sunriseShort: "Lever",
    sunsetUntil: "Coucher dans",
    sunriseUntil: "Lever dans",
    cafCardBefore: (c) => `Caféine <${c}`,
    cafDone: "Caféine Off",
    cafUntil: (c) => `<${c} OK`,
    cafAfter: (c) => `Fin (${c})`,
    lblSun: "Soleil",
    lblPeak: "Focus",
    lblCaf: "Caféine",
    lblLightCard: "Matin",
    lblLightExp: "Lum./UV",
    lblDelta36: "3h / 6h",
    lblAqi: "US AQI",
    lblPm25: "PM2.5",
    lblCloud: "Nuages",
    approxMin: (m) => `~${m}m`,
    baroStatus: {
      DROP_ALERT: "Chute",
      WATCH: "Baisse",
      RISING: "Hausse",
      STABLE: "Stable",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "Bon",
      MODERATE: "Moyen",
      USG: "Sens.",
      UNHEALTHY: "Faible",
      VERY_UNHEALTHY: "Mauv.",
      HAZARDOUS: "Danger",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "Chute de pression · hydrater & ralentir",
    cueWatch: "Pression en baisse · pauses régulières",
    cuePoorAir: "Air chargé · limiter le temps dehors",
    cueMorning: (m) => `Lumière matinale · ~${m}m dehors`,
    cuePeak: "Pic de focus · prioriser le travail clé",
    cueCafLast: (c) => `Caféine avant ${c} · eau ensuite`,
    cueEvening: "Après limite caféine · passer à l'eau",
    cueNight: "Soirée calme · réduire les écrans",
    cueOffline: "Aperçu hors ligne · Open-Meteo",
  },
  es: {
    titleCard: "LUZ",
    titleExp: "LUZ Y ENFOQUE",
    localGps: "Local",
    sunsetShort: "Ocaso",
    sunriseShort: "Alba",
    sunsetUntil: "Ocaso en",
    sunriseUntil: "Alba en",
    cafCardBefore: (c) => `Café <${c}`,
    cafDone: "Sin café",
    cafUntil: (c) => `<${c} OK`,
    cafAfter: (c) => `Fin (${c})`,
    lblSun: "Sol",
    lblPeak: "Foco",
    lblCaf: "Cafeína",
    lblLightCard: "Luz",
    lblLightExp: "Luz/UV",
    lblDelta36: "3h / 6h",
    lblAqi: "US AQI",
    lblPm25: "PM2.5",
    lblCloud: "Nubes",
    approxMin: (m) => `~${m}m`,
    baroStatus: {
      DROP_ALERT: "Baja!",
      WATCH: "Aviso",
      RISING: "Sube",
      STABLE: "Estab.",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "Bueno",
      MODERATE: "Mod.",
      USG: "Sens.",
      UNHEALTHY: "Malo",
      VERY_UNHEALTHY: "M.Malo",
      HAZARDOUS: "Pelig.",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "Baja de presión · hidratar y pausar",
    cueWatch: "Presión bajando · mantener pausas",
    cuePoorAir: "Aire denso · acortar salidas",
    cueMorning: (m) => `Luz de mañana · ~${m}m al aire libre`,
    cuePeak: "Pico de enfoque · tarea clave ahora",
    cueCafLast: (c) => `Cafeína hasta ${c} · luego agua`,
    cueEvening: "Sin cafeína ahora · elegir agua",
    cueNight: "Noche tranquila · bajar brillo",
    cueOffline: "Vista sin conexión · Open-Meteo",
  },
  it: {
    titleCard: "LUCE",
    titleExp: "LUCE E FOCUS",
    localGps: "Locale",
    sunsetShort: "Tramonto",
    sunriseShort: "Alba",
    sunsetUntil: "Tramonto tra",
    sunriseUntil: "Alba tra",
    cafCardBefore: (c) => `Caffè <${c}`,
    cafDone: "Fine caffeina",
    cafUntil: (c) => `<${c} OK`,
    cafAfter: (c) => `Fine (${c})`,
    lblSun: "Sole",
    lblPeak: "Focus",
    lblCaf: "Caffeina",
    lblLightCard: "Luce",
    lblLightExp: "Luce/UV",
    lblDelta36: "3h / 6h",
    lblAqi: "US AQI",
    lblPm25: "PM2.5",
    lblCloud: "Nuvole",
    approxMin: (m) => `~${m}m`,
    baroStatus: {
      DROP_ALERT: "Calo!",
      WATCH: "Atten.",
      RISING: "Sale",
      STABLE: "Stab.",
      UNAVAILABLE: "--",
    },
    aqiTier: {
      GOOD: "Buona",
      MODERATE: "Mod.",
      USG: "Sens.",
      UNHEALTHY: "Scarsa",
      VERY_UNHEALTHY: "Pess.",
      HAZARDOUS: "Peric.",
      UNAVAILABLE: "--",
    },
    cueDropAlert: "Calo pressione · idratati e fai pause",
    cueWatch: "Pressione in calo · ritmi graduali",
    cuePoorAir: "Aria densa · riduci uscite lunghe",
    cueMorning: (m) => `Luce mattutina · ~${m}m all'aperto`,
    cuePeak: "Picco focus · dedica ora al lavoro",
    cueCafLast: (c) => `Caffeina entro ${c} · poi acqua`,
    cueEvening: "Stop caffeina · scegli acqua o tisana",
    cueNight: "Sera calma · abbassa gli schermi",
    cueOffline: "Anteprima offline · Open-Meteo",
  },
};

// ---------------------------------------------------------------------------
// Upstream Forecast & Air Parsing + Payload Assembly
// ---------------------------------------------------------------------------

export interface RawOpenMeteoForecast {
  latitude?: number;
  longitude?: number;
  utc_offset_seconds?: number;
  timezone?: string;
  timezone_abbreviation?: string;
  current?: {
    time?: number;
    cloud_cover?: number | null;
    uv_index?: number | null;
    surface_pressure?: number | null;
  };
  hourly?: {
    time?: number[];
    surface_pressure?: Array<number | null>;
  };
  daily?: {
    sunrise?: number[];
    sunset?: number[];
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
    langSource?: WidgetLangSource;
    locationSource?: WidgetLocationSource;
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

function findPressureNear(
  times: number[],
  pressures: Array<number | null>,
  targetSec: number,
  maxSkewSec = 5400
): number | null {
  const len = Math.min(times.length, pressures.length);
  let best: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < len; i++) {
    const val = pressures[i];
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    const d = Math.abs(times[i] - targetSec);
    if (d <= maxSkewSec && d < bestDist) {
      bestDist = d;
      best = val;
    }
  }
  return best;
}

function classifyMorningMinutes(cloudPct: number): number {
  const c = Math.max(0, Math.min(100, Math.round(cloudPct)));
  if (c < 30) return 10;
  if (c < 55) return 15;
  if (c < 75) return 20;
  if (c < 90) return 25;
  return 30;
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

function classifyAqi(aqi: number | null): AqiTierKey {
  if (aqi === null || !Number.isFinite(aqi)) return "UNAVAILABLE";
  if (aqi <= 50) return "GOOD";
  if (aqi <= 100) return "MODERATE";
  if (aqi <= 150) return "USG";
  if (aqi <= 200) return "UNHEALTHY";
  if (aqi <= 300) return "VERY_UNHEALTHY";
  return "HAZARDOUS";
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
  langSource?: WidgetLangSource;
  locationSource?: WidgetLocationSource;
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
  const HOUR_MS = 3_600_000;
  const MIN_MS = 60_000;

  const morningEndMs = Math.min(sunriseMs + 2 * HOUR_MS, sunsetMs);
  const rawCafMs = sunsetMs - 180 * MIN_MS;
  const minCaf = Math.min(sunsetMs - 30 * MIN_MS, morningEndMs + 30 * MIN_MS);
  const maxCaf = Math.max(minCaf, sunsetMs - 30 * MIN_MS);
  const caffeineCutoffMs = Math.max(minCaf, Math.min(maxCaf, rawCafMs));
  const deepWorkEndMs = Math.min(sunriseMs + 6 * HOUR_MS, Math.max(morningEndMs, caffeineCutoffMs - 60 * MIN_MS));

  const isPreSunrise = nowMs < sunriseMs;
  const isPostSunset = nowMs >= sunsetMs;
  const isDay = !isPreSunrise && !isPostSunset;
  const isPastCaf = nowMs >= caffeineCutoffMs || isPreSunrise;

  const solarCountdownMs = isPreSunrise
    ? Math.max(0, sunriseMs - nowMs)
    : isPostSunset
      ? Math.max(0, nextSunriseMs - nowMs)
      : Math.max(0, sunsetMs - nowMs);
  const solarDur = formatDurationHmLoc(solarCountdownMs, lang);

  const sunriseClock = formatLocalClock(sunriseMs, utcOffsetSec);
  const sunsetClock = formatLocalClock(sunsetMs, utcOffsetSec);
  const peakStartClock = formatLocalClock(morningEndMs, utcOffsetSec);
  const peakEndClock = formatLocalClock(deepWorkEndMs, utcOffsetSec);
  const cafClock = formatLocalClock(caffeineCutoffMs, utcOffsetSec);

  const cloudCoverPct =
    typeof forecast?.current?.cloud_cover === "number" && Number.isFinite(forecast.current.cloud_cover)
      ? Math.max(0, Math.min(100, Math.round(forecast.current.cloud_cover)))
      : 42;
  const uvIndex =
    typeof forecast?.current?.uv_index === "number" && Number.isFinite(forecast.current.uv_index)
      ? Math.max(0, Math.round(forecast.current.uv_index * 10) / 10)
      : 1.8;
  const morningMin = classifyMorningMinutes(cloudCoverPct);

  // Barometric history & 3h/6h deltas
  const hTimes = Array.isArray(forecast?.hourly?.time) ? forecast.hourly.time : [];
  const hPress = Array.isArray(forecast?.hourly?.surface_pressure) ? forecast.hourly.surface_pressure : [];
  const refSec =
    typeof forecast?.current?.time === "number" && Number.isFinite(forecast.current.time)
      ? forecast.current.time
      : nowSec;

  const currentHpa =
    typeof forecast?.current?.surface_pressure === "number" &&
    Number.isFinite(forecast.current.surface_pressure)
      ? Math.round(forecast.current.surface_pressure * 10) / 10
      : findPressureNear(hTimes, hPress, refSec);

  const p3 = findPressureNear(hTimes, hPress, refSec - 3 * 3600);
  const p6 = findPressureNear(hTimes, hPress, refSec - 6 * 3600);
  const d3 = currentHpa !== null && p3 !== null ? Math.round((currentHpa - p3) * 10) / 10 : null;
  const d6 = currentHpa !== null && p6 !== null ? Math.round((currentHpa - p6) * 10) / 10 : null;

  const history12h: number[] = [];
  for (let h = 12; h >= 1; h--) {
    const sample = findPressureNear(hTimes, hPress, refSec - h * 3600, 2400);
    if (sample !== null) history12h.push(Math.round(sample * 10) / 10);
  }
  if (currentHpa !== null) history12h.push(currentHpa);

  const baroStatus = classifyBaro(currentHpa, d3, d6);
  const baroStatusText = t.baroStatus[baroStatus];

  // Air quality (US AQI + PM2.5)
  const usAqi =
    typeof air?.current?.us_aqi === "number" && Number.isFinite(air.current.us_aqi)
      ? Math.max(0, Math.round(air.current.us_aqi))
      : null;
  const pm25 =
    typeof air?.current?.pm2_5 === "number" && Number.isFinite(air.current.pm2_5)
      ? Math.max(0, Math.round(air.current.pm2_5 * 10) / 10)
      : null;
  const aqiTier = classifyAqi(usAqi);
  const aqiTierText = t.aqiTier[aqiTier];

  // Dynamic monochrome PNGs (100x64, 100x44, 20x100)
  const dayLen = Math.max(1, sunsetMs - sunriseMs);
  const rawSolarT = (nowMs - sunriseMs) / dayLen;
  const solarArc = renderSolarArcPngBase64({
    tMorningEnd: (morningEndMs - sunriseMs) / dayLen,
    tPeakEnd: (deepWorkEndMs - sunriseMs) / dayLen,
    tCaffeine: (caffeineCutoffMs - sunriseMs) / dayLen,
    rawSolarT,
    cloudCoverPct,
  });

  const baroSpark = renderBaroSparkPngBase64({
    history12h: history12h.length >= 2 ? history12h : [1013.2, 1013.0, 1012.8, 1012.5, 1012.4],
    status: baroStatus,
  });

  const ruleV = renderRuleVPngBase64();

  // Editorial bottom guidance (single line <= 548px)
  let cueBody: string;
  if (isOffline) {
    cueBody = t.cueOffline;
  } else if (baroStatus === "DROP_ALERT") {
    cueBody = t.cueDropAlert;
  } else if (aqiTier === "UNHEALTHY" || aqiTier === "VERY_UNHEALTHY" || aqiTier === "HAZARDOUS") {
    cueBody = t.cuePoorAir;
  } else if (baroStatus === "WATCH") {
    cueBody = t.cueWatch;
  } else if (isPreSunrise || isPostSunset) {
    cueBody = t.cueNight;
  } else if (nowMs < morningEndMs) {
    cueBody = t.cueMorning(morningMin);
  } else if (nowMs < deepWorkEndMs) {
    cueBody = t.cuePeak;
  } else if (!isPastCaf) {
    cueBody = t.cueCafLast(cafClock);
  } else {
    cueBody = t.cueEvening;
  }
  const expCueLine = isOffline ? cueBody : `${cueBody} · Open-Meteo`;

  // Pre-formatted strings strictly bounded to layout.json container widths (margin 6px):
  // Card widths: hdr=336(328), hero=230(224), baro=230(224), colLbl=104(98), colVal=230(224)
  // Exp widths:  hdr=552(544), dayHero=152(146), dayLbl=116(110), dayVal=152(146),
  //              envHero=154(148), envLbl=104(98), envVal=154(148), cue=556(548)
  const fullCardHdr = `${t.titleCard} · ${cityLabel} · ${clockNow}`;
  const cardHdr =
    estimateLvglWidthPx(fullCardHdr) <= 328
      ? fullCardHdr
      : fitSingleLinePx(`${cityLabel} · ${clockNow}`, 328);

  const solarLabelShort = isDay ? t.sunsetShort : t.sunriseShort;
  const solarLabelUntil = isDay ? t.sunsetUntil : t.sunriseUntil;

  const cardHeroL1 = fitSingleLinePx(`${solarLabelShort} ${solarDur}`, 224);
  const cardHeroL2 = fitSingleLinePx(
    isPastCaf ? t.cafDone : t.cafCardBefore(cafClock),
    224
  );
  const cardHero = `${cardHeroL1}\n${cardHeroL2}`;

  const hpaCardText =
    currentHpa !== null
      ? `${currentHpa.toFixed(1)} hPa ${formatSignedDelta(d3)}`
      : `-- hPa`;
  const aqiCardText = usAqi !== null ? `AQI ${usAqi} ${aqiTierText}` : `AQI --`;
  const cardBaro = `${fitSingleLinePx(hpaCardText, 224)}\n${fitSingleLinePx(aqiCardText, 224)}`;

  // 1:1 semantic purity on Card bottom 3 rows: Peak (time range), Light (duration only), PM2.5 (ug/m3 only)
  const cardColLbl = [
    fitSingleLinePx(t.lblPeak, 98),
    fitSingleLinePx(t.lblLightCard, 98),
    fitSingleLinePx(t.lblPm25, 98),
  ].join("\n");

  const pmText = pm25 !== null ? `${pm25.toFixed(1)} ug/m3` : `-- ug/m3`;
  const cardColVal = [
    fitSingleLinePx(`${peakStartClock}-${peakEndClock}`, 224),
    fitSingleLinePx(t.approxMin(morningMin), 224),
    fitSingleLinePx(pmText, 224),
  ].join("\n");

  const fullExpHdr = `${t.titleExp} · ${cityLabel} · ${clockNow} ${rawTzAbbr}`;
  const expHdr =
    estimateLvglWidthPx(fullExpHdr) <= 544
      ? fullExpHdr
      : fitSingleLinePx(`${t.titleCard} · ${cityLabel} · ${clockNow} ${rawTzAbbr}`, 544);

  const expDayHero = `${fitSingleLinePx(solarLabelUntil, 146)}\n${fitSingleLinePx(solarDur, 146)}`;
  const expDayLbl = [
    fitSingleLinePx(t.lblSun, 110),
    fitSingleLinePx(t.lblPeak, 110),
    fitSingleLinePx(t.lblCaf, 110),
    fitSingleLinePx(t.lblLightExp, 110),
  ].join("\n");
  const expDayVal = [
    fitSingleLinePx(`${sunriseClock}-${sunsetClock}`, 146),
    fitSingleLinePx(`${peakStartClock}-${peakEndClock}`, 146),
    fitSingleLinePx(isPastCaf ? t.cafAfter(cafClock) : t.cafUntil(cafClock), 146),
    fitSingleLinePx(`${t.approxMin(morningMin)} · UV ${uvIndex.toFixed(1)}`, 146),
  ].join("\n");

  const expEnvHeroL1 = currentHpa !== null ? `${currentHpa.toFixed(1)} hPa` : `-- hPa`;
  const expEnvHeroL2 =
    d3 !== null ? `${formatSignedDelta(d3)} ${baroStatusText}` : baroStatusText;
  const expEnvHero = `${fitSingleLinePx(expEnvHeroL1, 148)}\n${fitSingleLinePx(expEnvHeroL2, 148)}`;

  const expEnvLbl = [
    fitSingleLinePx(t.lblDelta36, 98),
    fitSingleLinePx(t.lblAqi, 98),
    fitSingleLinePx(t.lblPm25, 98),
    fitSingleLinePx(t.lblCloud, 98),
  ].join("\n");
  const expEnvVal = [
    fitSingleLinePx(`${formatSignedDelta(d3)} / ${formatSignedDelta(d6)}`, 148),
    fitSingleLinePx(usAqi !== null ? `${usAqi} ${aqiTierText}` : "--", 148),
    fitSingleLinePx(pmText, 148),
    fitSingleLinePx(`${cloudCoverPct}%`, 148),
  ].join("\n");

  const expCue = fitSingleLinePx(expCueLine, 548);

  return {
    meta: {
      version: "0.6.1",
      lang,
      ...(input.langSource ? { langSource: input.langSource } : {}),
      ...(input.locationSource ? { locationSource: input.locationSource } : {}),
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
