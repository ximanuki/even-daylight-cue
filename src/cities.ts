import type { ActiveLocation, CityPreset } from "./types";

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
