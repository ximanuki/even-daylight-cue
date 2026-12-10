import type { ActiveLocation, CityPreset, LanguageCode } from "./types";

const LOCALIZED_CITY_NAMES: Record<string, Partial<Record<LanguageCode, string>>> = {
  tokyo: {
    ja: "東京",
    zh: "东京",
    ko: "도쿄",
    de: "Tokio",
    es: "Tokio",
  },
  seoul: {
    ja: "ソウル",
    zh: "首尔",
    ko: "서울",
    fr: "Séoul",
    es: "Seúl",
    it: "Seul",
  },
  singapore: {
    ja: "シンガポール",
    zh: "新加坡",
    ko: "싱가포르",
    de: "Singapur",
    fr: "Singapour",
    es: "Singapur",
  },
  sydney: {
    ja: "シドニー",
    zh: "悉尼",
    ko: "시드니",
    es: "Sídney",
  },
  london: {
    ja: "ロンドン",
    zh: "伦敦",
    ko: "런던",
    fr: "Londres",
    es: "Londres",
    it: "Londra",
  },
  berlin: {
    ja: "ベルリン",
    zh: "柏林",
    ko: "베를린",
    es: "Berlín",
    it: "Berlino",
  },
  "new-york": {
    ja: "ニューヨーク",
    zh: "纽约",
    ko: "뉴욕",
    es: "Nueva York",
  },
  "san-francisco": {
    ja: "サンフランシスコ",
    zh: "旧金山",
    ko: "샌프란시스코",
  },
};

const LOCALIZED_REGIONS: Record<string, Partial<Record<LanguageCode, string>>> = {
  JP: { ja: "日本", zh: "日本", ko: "일본" },
  KR: { ja: "韓国", zh: "韩国", ko: "한국" },
  SG: { ja: "シンガポール", zh: "新加坡", ko: "싱가포르" },
  AU: { ja: "豪州", zh: "澳大利亚", ko: "호주" },
  UK: { ja: "英国", zh: "英国", ko: "영국" },
  DE: { ja: "ドイツ", zh: "德国", ko: "독일" },
  US: { ja: "米国", zh: "美国", ko: "미국" },
};

export function getLocalizedCityName(presetId: string, lang: LanguageCode): string {
  const preset = findCityPreset(presetId);
  return LOCALIZED_CITY_NAMES[preset.id]?.[lang] ?? preset.name;
}

export function getLocalizedCityOptionLabel(preset: CityPreset, lang: LanguageCode): string {
  const name = LOCALIZED_CITY_NAMES[preset.id]?.[lang] ?? preset.name;
  const region = LOCALIZED_REGIONS[preset.region]?.[lang] ?? preset.region;
  if (name === region) return name;
  return `${name} (${region})`;
}

export function getLocalizedLocationLabel(
  location: ActiveLocation,
  lang: LanguageCode,
  gpsLabel?: string
): string {
  if (location.source === "preset") {
    const preset = CITY_PRESETS.find((c) => c.id === location.presetId);
    if (preset) {
      return LOCALIZED_CITY_NAMES[preset.id]?.[lang] ?? preset.name;
    }
  }
  if ((location.source === "bridge" || location.source === "geolocation") && gpsLabel) {
    return gpsLabel;
  }
  return location.label;
}

export const CITY_PRESETS: readonly CityPreset[] = [
  {
    id: "tokyo",
    name: "Tokyo",
    region: "JP",
    latitude: 35.6762,
    longitude: 139.6503,
    timeZone: "Asia/Tokyo",
  },
  {
    id: "seoul",
    name: "Seoul",
    region: "KR",
    latitude: 37.5665,
    longitude: 126.978,
    timeZone: "Asia/Seoul",
  },
  {
    id: "singapore",
    name: "Singapore",
    region: "SG",
    latitude: 1.3521,
    longitude: 103.8198,
    timeZone: "Asia/Singapore",
  },
  {
    id: "sydney",
    name: "Sydney",
    region: "AU",
    latitude: -33.8688,
    longitude: 151.2093,
    timeZone: "Australia/Sydney",
  },
  {
    id: "london",
    name: "London",
    region: "UK",
    latitude: 51.5072,
    longitude: -0.1276,
    timeZone: "Europe/London",
  },
  {
    id: "berlin",
    name: "Berlin",
    region: "DE",
    latitude: 52.52,
    longitude: 13.405,
    timeZone: "Europe/Berlin",
  },
  {
    id: "new-york",
    name: "New York",
    region: "US",
    latitude: 40.7128,
    longitude: -74.006,
    timeZone: "America/New_York",
  },
  {
    id: "san-francisco",
    name: "San Francisco",
    region: "US",
    latitude: 37.7749,
    longitude: -122.4194,
    timeZone: "America/Los_Angeles",
  },
] as const;

export function findCityPreset(id: string): CityPreset {
  return CITY_PRESETS.find((c) => c.id === id) ?? CITY_PRESETS[0];
}

export function detectDefaultCityPreset(timeZone?: string): CityPreset {
  const tz =
    timeZone ??
    (typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "Asia/Tokyo");
  const exact = CITY_PRESETS.find((c) => c.timeZone === tz);
  if (exact) return exact;
  if (tz.startsWith("America/Los_Angeles") || tz.startsWith("America/Vancouver")) {
    return findCityPreset("san-francisco");
  }
  if (tz.startsWith("America/")) {
    return findCityPreset("new-york");
  }
  if (tz.startsWith("Europe/London") || tz.startsWith("Europe/Dublin")) {
    return findCityPreset("london");
  }
  if (tz.startsWith("Europe/")) {
    return findCityPreset("berlin");
  }
  if (tz.startsWith("Australia/") || tz.startsWith("Pacific/Auckland")) {
    return findCityPreset("sydney");
  }
  if (tz.startsWith("Asia/Singapore") || tz.startsWith("Asia/Kuala_Lumpur") || tz.startsWith("Asia/Bangkok")) {
    return findCityPreset("singapore");
  }
  if (tz.startsWith("Asia/Seoul")) {
    return findCityPreset("seoul");
  }
  return findCityPreset("tokyo");
}

export function presetToLocation(preset: CityPreset): ActiveLocation {
  return {
    source: "preset",
    presetId: preset.id,
    label: preset.name,
    latitude: preset.latitude,
    longitude: preset.longitude,
  };
}

export function makeLocationKey(lat: number, lon: number): string {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}
