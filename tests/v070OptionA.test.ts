import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { computeCircadianSnapshot } from "../src/circadian";
import {
  createInitialCheckInStore,
  createInitialFocusTimer,
  getEffectiveWaterGoal,
  getProjectedEndMs,
  getTodayEntry,
  incrementBreatheCount,
  startOrResumeTimer,
  toLocalDateKey,
} from "../src/focusCheckin";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { SUPPORTED_LANGUAGES } from "../src/i18n";
import { parseForecastResponse } from "../src/openMeteo";
import { createInitialPostureCueState } from "../src/postureCue";
import {
  classifyAirQualityVerdict,
  classifyHumidityComfort,
  classifyUsAqi,
  classifyWeatherCode,
  computeBarometricSnapshot,
  computeEverydayWeatherSnapshot,
} from "../src/pressureAir";
import { loadCheckInStore, saveCheckInStore, type StorageLike } from "../src/storage";
import type { ForecastPayload, LanguageCode } from "../src/types";
import {
  buildWidgetPayload,
  classifyWidgetAirVerdict,
  classifyWidgetHumidity,
  getWidgetCityLabel,
  SUPPORTED_WIDGET_LANGS,
  WIDGET_CITY_PRESETS,
  type RawOpenMeteoForecast,
} from "../worker/src/widgetPayload";

const ROOT = path.resolve(import.meta.dirname, "..");

const FORBIDDEN_JARGON_REGEX =
  /\bAQI\b|\bPM2\.5\b|ug\/m3|µg\/m³|集中帯|(?<![A-Za-z気圧])3\/6時間/;

function makeSampleForecast(nowMs: number, overrides?: Partial<ForecastPayload>): ForecastPayload {
  const nowSec = Math.floor(nowMs / 1000);
  const startOfHourSec = nowSec - (nowSec % 3600);
  const hourlyTimeSec: number[] = [];
  const hourlyPressureHpa: number[] = [];
  const hourlyTemperatureC: number[] = [];
  const hourlyHumidityPct: number[] = [];
  const hourlyPrecipProbPct: number[] = [];
  const hourlyWeatherCode: number[] = [];
  const hourlyUvIndex: number[] = [];
  const hourlyCloudCoverPct: number[] = [];
  const hourlyWindSpeedKmh: number[] = [];

  for (let h = -8; h <= 14; h++) {
    hourlyTimeSec.push(startOfHourSec + h * 3600);
    hourlyPressureHpa.push(1016 - h * 0.2);
    hourlyTemperatureC.push(13 + Math.sin((h / 12) * Math.PI) * 4);
    hourlyHumidityPct.push(35);
    hourlyPrecipProbPct.push(h === 5 ? 65 : 10);
    hourlyWeatherCode.push(h === 5 ? 61 : 2);
    hourlyUvIndex.push(h >= 0 && h <= 6 ? 3 : 0);
    hourlyCloudCoverPct.push(h === 5 ? 85 : 35);
    hourlyWindSpeedKmh.push(11);
  }

  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 9 * 3600,
    timezone: "Asia/Tokyo",
    currentTimeSec: nowSec,
    cloudCoverPct: 35,
    uvIndex: 3,
    surfacePressureHpa: 1016,
    temperatureC: 14,
    apparentTemperatureC: 12,
    humidityPct: 35,
    weatherCode: 2,
    windSpeedKmh: 11,
    precipitationProbPct: 10,
    dailySunriseSec: [nowSec - 2 * 3600, nowSec + 22 * 3600],
    dailySunsetSec: [nowSec + 8 * 3600, nowSec + 32 * 3600],
    dailyTempMaxC: [17, 16],
    dailyTempMinC: [8, 7],
    dailyUvIndexMax: [4, 4],
    dailyPrecipProbMaxPct: [65, 20],
    hourlyTimeSec,
    hourlyPressureHpa,
    hourlyTemperatureC,
    hourlyHumidityPct,
    hourlyPrecipProbPct,
    hourlyWeatherCode,
    hourlyUvIndex,
    hourlyCloudCoverPct,
    hourlyWindSpeedKmh,
    ...overrides,
  };
}

describe("v0.7.0 Option A — Everyday Weather, Comfort, Zero-Jargon & Routine Integration", () => {
  it("enforces Japan-safe PM2.5 + US AQI stricter-of-both verdict in both Main App and Worker", () => {
    // Critical real-world safety case: PM2.5 = 57.7 ug/m3 with moderate US AQI = 75
    // MUST be ELEVATED (Mask), NEVER CLEAN or FAIR / Moderate / 普通
    expect(classifyAirQualityVerdict(75, 57.7)).toBe("ELEVATED");
    expect(classifyWidgetAirVerdict(75, 57.7)).toBe("ELEVATED");
    const appSnap = classifyUsAqi(75, 57.7);
    expect(appSnap.verdict).toBe("ELEVATED");

    // Exact PM2.5 boundaries (Japan MOE 35 ug/m3 anchor)
    expect(classifyAirQualityVerdict(20, 15.0)).toBe("CLEAN");
    expect(classifyAirQualityVerdict(20, 15.1)).toBe("FAIR");
    expect(classifyAirQualityVerdict(20, 35.0)).toBe("FAIR");
    expect(classifyAirQualityVerdict(20, 35.1)).toBe("ELEVATED");
    expect(classifyAirQualityVerdict(20, 70.0)).toBe("ELEVATED");
    expect(classifyAirQualityVerdict(20, 70.1)).toBe("HIGH");

    expect(classifyWidgetAirVerdict(20, 15.0)).toBe("CLEAN");
    expect(classifyWidgetAirVerdict(20, 15.1)).toBe("FAIR");
    expect(classifyWidgetAirVerdict(20, 35.0)).toBe("FAIR");
    expect(classifyWidgetAirVerdict(20, 35.1)).toBe("ELEVATED");
    expect(classifyWidgetAirVerdict(20, 70.0)).toBe("ELEVATED");
    expect(classifyWidgetAirVerdict(20, 70.1)).toBe("HIGH");

    // Exact US AQI boundaries when PM2.5 is low
    expect(classifyAirQualityVerdict(50, 5)).toBe("CLEAN");
    expect(classifyAirQualityVerdict(51, 5)).toBe("FAIR");
    expect(classifyAirQualityVerdict(100, 5)).toBe("FAIR");
    expect(classifyAirQualityVerdict(101, 5)).toBe("ELEVATED");
    expect(classifyAirQualityVerdict(150, 5)).toBe("ELEVATED");
    expect(classifyAirQualityVerdict(151, 5)).toBe("HIGH");

    // Null fallbacks
    expect(classifyAirQualityVerdict(null, null)).toBe("UNAVAILABLE");
    expect(classifyWidgetAirVerdict(null, null)).toBe("UNAVAILABLE");
    expect(classifyAirQualityVerdict(null, 40)).toBe("ELEVATED");
    expect(classifyAirQualityVerdict(120, null)).toBe("ELEVATED");

    // Confirm Widget Japanese & English output for PM2.5=57.7 / AQI=75 never says 普通/ふつう/Moderate
    const tokyo = WIDGET_CITY_PRESETS[0];
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const jaPayload = buildWidgetPayload({
      nowMs,
      lang: "ja",
      lat: tokyo.latitude,
      lon: tokyo.longitude,
      cityLabel: getWidgetCityLabel(tokyo, "ja"),
      forecast: null,
      air: { current: { us_aqi: 75, pm2_5: 57.7 } },
      offline: false,
    });
    expect(jaPayload.display.cardColVal).toContain("多め");
    expect(jaPayload.display.cardColVal).not.toContain("ふつう");
    expect(jaPayload.display.cardColVal).not.toContain("普通");

    const enPayload = buildWidgetPayload({
      nowMs,
      lang: "en",
      lat: tokyo.latitude,
      lon: tokyo.longitude,
      cityLabel: getWidgetCityLabel(tokyo, "en"),
      forecast: null,
      air: { current: { us_aqi: 75, pm2_5: 57.7 } },
      offline: false,
    });
    expect(enPayload.display.cardColVal).toContain("Mask");
    expect(enPayload.display.cardColVal).not.toContain("Moderate");
  });

  it("classifies humidity comfort tiers (<40 DRY, 40-65 COMFORT, >65 HUMID) and adds +1 dry-air hydration cup", () => {
    expect(classifyHumidityComfort(39)).toBe("DRY");
    expect(classifyHumidityComfort(40)).toBe("COMFORT");
    expect(classifyHumidityComfort(65)).toBe("COMFORT");
    expect(classifyHumidityComfort(66)).toBe("HUMID");
    expect(classifyHumidityComfort(null)).toBe("UNAVAILABLE");

    expect(classifyWidgetHumidity(39)).toBe("DRY");
    expect(classifyWidgetHumidity(40)).toBe("COMFORT");
    expect(classifyWidgetHumidity(65)).toBe("COMFORT");
    expect(classifyWidgetHumidity(66)).toBe("HUMID");

    const dryGoal = getEffectiveWaterGoal(8, 34);
    expect(dryGoal.effectiveGoal).toBe(9);
    expect(dryGoal.dryBonus).toBe(true);

    const comfortGoal = getEffectiveWaterGoal(8, 45);
    expect(comfortGoal.effectiveGoal).toBe(8);
    expect(comfortGoal.dryBonus).toBe(false);

    // Verify Page 4 Row 3 stays <= 60 UTF-8 bytes in ALL 8 languages when dry air bonus is active
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const forecast = makeSampleForecast(nowMs, { humidityPct: 30 });
    const weather = computeEverydayWeatherSnapshot(forecast);
    const loc = presetToLocation(findCityPreset("tokyo"));
    const encoder = new TextEncoder();

    for (const lang of SUPPORTED_LANGUAGES) {
      const frame = buildHudRenderFrame({
        nowMs,
        language: lang,
        location: loc,
        circadian: computeCircadianSnapshot(forecast, nowMs),
        barometric: computeBarometricSnapshot(forecast),
        airQuality: classifyUsAqi(30, 10),
        weather,
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
        overlay: "none",
        page: 3,
      });
      const actionsBox = frame.textBoxes.find((b) => b.containerName === "p4_actions");
      const rows = (actionsBox?.content ?? "").split("\n");
      const waterRow = rows[3] ?? "";
      expect(waterRow).toContain("/9");
      expect(
        encoder.encode(waterRow).length,
        `Page 4 dry water row overflow for ${lang}: "${waterRow}"`
      ).toBeLessThanOrEqual(60);
    }
  });

  it("parses Open-Meteo 12h forecast with hourly fallback for current uv_index and precipitation_probability", () => {
    const nowSec = Math.floor(Date.UTC(2026, 11, 11, 2, 15, 0) / 1000);
    const hour0 = nowSec - (nowSec % 3600);
    const hourlyTimes: number[] = [];
    const temps: number[] = [];
    const hums: number[] = [];
    const precips: number[] = [];
    const codes: number[] = [];
    const pressures: number[] = [];
    const uvs: number[] = [];
    const clouds: number[] = [];
    const winds: number[] = [];

    for (let h = -6; h <= 12; h++) {
      hourlyTimes.push(hour0 + h * 3600);
      temps.push(12 + h * 0.5);
      hums.push(48);
      precips.push(h === 0 ? 15 : h === 4 ? 70 : 10);
      codes.push(h === 4 ? 63 : 2);
      pressures.push(1015 - h * 0.1);
      uvs.push(h === 0 ? 4.2 : 2.0);
      clouds.push(40);
      winds.push(12);
    }

    const parsed = parseForecastResponse({
      latitude: 35.6762,
      longitude: 139.6503,
      utc_offset_seconds: 9 * 3600,
      timezone: "Asia/Tokyo",
      current: {
        time: nowSec,
        temperature_2m: 14.3,
        apparent_temperature: 12.1,
        relative_humidity_2m: 48,
        weather_code: 2,
        cloud_cover: 40,
        surface_pressure: 1015,
        wind_speed_10m: 12,
        // Intentionally omit uv_index and precipitation_probability to verify hourly fallback
      },
      hourly: {
        time: hourlyTimes,
        temperature_2m: temps,
        relative_humidity_2m: hums,
        precipitation_probability: precips,
        weather_code: codes,
        surface_pressure: pressures,
        uv_index: uvs,
        cloud_cover: clouds,
        wind_speed_10m: winds,
      },
      daily: {
        sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
        sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
        temperature_2m_max: [18.4],
        temperature_2m_min: [7.6],
        uv_index_max: [5.1],
        precipitation_probability_max: [70],
      },
    });

    expect(parsed.uvIndex).toBeCloseTo(4.2, 1);
    expect(parsed.precipitationProbPct).toBe(15);
    expect(parsed.dailyTempMaxC?.[0]).toBeCloseTo(18.4, 1);
    expect(parsed.dailyTempMinC?.[0]).toBeCloseTo(7.6, 1);
    expect(classifyWeatherCode(63)).toBe("RAIN");

    const weather = computeEverydayWeatherSnapshot(parsed, nowSec);
    expect(weather.hourly12h.length).toBeGreaterThanOrEqual(12);
    expect(weather.precipProbMax12hPct).toBe(70);
    expect(weather.umbrellaNeeded).toBe(true);
    expect(weather.firstRainHourSec).toBe(hour0 + 4 * 3600);
  });

  it("persists daily breathing completion count, eliminates Page 3 blank lines, and preserves 3-PNG/14s BLE dedup", () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const todayKey = toLocalDateKey(nowMs);
    let store = createInitialCheckInStore();
    store = incrementBreatheCount(store, todayKey);
    store = incrementBreatheCount(store, todayKey);
    expect(getTodayEntry(store, todayKey).breatheCountToday).toBe(2);

    saveCheckInStore(store, storage);
    const reloaded = loadCheckInStore(nowMs, storage);
    expect(getTodayEntry(reloaded, todayKey).breatheCountToday).toBe(2);

    const loc = presetToLocation(findCityPreset("tokyo"));
    const forecast = makeSampleForecast(nowMs);
    const active = startBreathe60(nowMs);
    const frame = buildHudRenderFrame({
      nowMs: nowMs + 1000,
      language: "ja",
      location: loc,
      circadian: computeCircadianSnapshot(forecast, nowMs),
      barometric: computeBarometricSnapshot(forecast),
      airQuality: classifyUsAqi(25, 10),
      weather: computeEverydayWeatherSnapshot(forecast),
      focusTimer: createInitialFocusTimer(25),
      checkInStore: reloaded,
      waterGoalCups: 8,
      breathe60: active,
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: nowMs,
      isOffline: false,
      statusBanner: "",
      overlay: "none",
      page: 2,
    });

    const brText = frame.textBoxes.find((t) => t.containerName === "br_text")?.content ?? "";
    // Zero empty blank lines inside br_text
    const lines = brText.split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(4);
    expect(lines.every((l) => l.trim().length > 0)).toBe(true);
    // Persisted breathing count shown
    expect(brText).toContain("2");
    // Strict 3-PNG/14s BLE dedup key preserved
    expect(frame.imageBoxes[0]?.renderKey).toBe("br60:v040:inhale");
  });

  it("computes Focus projected end clock and renders live environment-linked cue on Page 2", () => {
    const nowMs = Date.UTC(2026, 11, 11, 1, 0, 0); // 10:00 JST
    const running = startOrResumeTimer(createInitialFocusTimer(25), nowMs);
    expect(getProjectedEndMs(running, nowMs)).toBe(nowMs + 25 * 60_000);

    const loc = presetToLocation(findCityPreset("tokyo"));
    const dryForecast = makeSampleForecast(nowMs, { humidityPct: 28 });
    const frame = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: loc,
      circadian: computeCircadianSnapshot(dryForecast, nowMs),
      barometric: computeBarometricSnapshot(dryForecast),
      airQuality: classifyUsAqi(25, 10),
      weather: computeEverydayWeatherSnapshot(dryForecast),
      focusTimer: running,
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: nowMs,
      isOffline: false,
      statusBanner: "",
      overlay: "none",
      page: 1,
    });

    const p2Body = frame.textBoxes.find((t) => t.containerName === "p2_body")?.content ?? "";
    expect(p2Body).toContain("終了予定");
    expect(p2Body).toContain("連続");
    expect(p2Body).toContain("乾燥");
  });

  it("guarantees ZERO forbidden jargon tokens across ALL 8 languages on ALL 4 G2 pages, 12h Detail, Summary Card, and Widget Card/Expanded", () => {
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const forecast = makeSampleForecast(nowMs);
    const circadian = computeCircadianSnapshot(forecast, nowMs);
    const barometric = computeBarometricSnapshot(forecast);
    const airQuality = classifyUsAqi(75, 57.7);
    const weather = computeEverydayWeatherSnapshot(forecast);
    const loc = presetToLocation(findCityPreset("tokyo"));

    const pagesAndOverlays: Array<{ page: 0 | 1 | 2 | 3; overlay: "none" | "baroDetail" | "card" }> = [
      { page: 0, overlay: "none" },
      { page: 0, overlay: "baroDetail" },
      { page: 0, overlay: "card" },
      { page: 1, overlay: "none" },
      { page: 2, overlay: "none" },
      { page: 3, overlay: "none" },
    ];

    for (const lang of SUPPORTED_LANGUAGES as readonly LanguageCode[]) {
      for (const { page, overlay } of pagesAndOverlays) {
        const frame = buildHudRenderFrame({
          nowMs,
          language: lang,
          location: loc,
          circadian,
          barometric,
          airQuality,
          weather,
          focusTimer: createInitialFocusTimer(25),
          checkInStore: createInitialCheckInStore(),
          waterGoalCups: 8,
          breathe60: createInactiveBreathe60(),
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: nowMs,
          isOffline: false,
          statusBanner: "",
          overlay,
          page,
        });
        const allText = frame.textBoxes.map((t) => t.content).join("\n");
        expect(
          FORBIDDEN_JARGON_REGEX.test(allText),
          `Forbidden jargon in G2 (${lang}, page=${page}, overlay=${overlay}):\n${allText}`
        ).toBe(false);
      }
    }

    // Also verify Worker widget payload across all 8 languages
    const tokyo = WIDGET_CITY_PRESETS[0];
    const hour0 = Math.floor(nowMs / 1000) - (Math.floor(nowMs / 1000) % 3600);
    const rawForecast: RawOpenMeteoForecast = {
      utc_offset_seconds: 9 * 3600,
      timezone: "Asia/Tokyo",
      current: {
        time: hour0,
        temperature_2m: 14,
        apparent_temperature: 12,
        relative_humidity_2m: 36,
        weather_code: 2,
        cloud_cover: 40,
        surface_pressure: 1016,
        wind_speed_10m: 12,
        uv_index: 3,
        precipitation_probability: 20,
      },
      hourly: {
        time: Array.from({ length: 20 }, (_, i) => hour0 + (i - 7) * 3600),
        surface_pressure: Array.from({ length: 20 }, (_, i) => 1018 - i * 0.2),
        precipitation_probability: Array.from({ length: 20 }, (_, i) => (i === 10 ? 60 : 10)),
        uv_index: Array.from({ length: 20 }, () => 3),
        temperature_2m: Array.from({ length: 20 }, () => 14),
        relative_humidity_2m: Array.from({ length: 20 }, () => 36),
        weather_code: Array.from({ length: 20 }, () => 2),
        wind_speed_10m: Array.from({ length: 20 }, () => 12),
      },
      daily: {
        sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
        sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
        temperature_2m_max: [17],
        temperature_2m_min: [8],
        uv_index_max: [4],
        precipitation_probability_max: [60],
      },
    };

    for (const lang of SUPPORTED_WIDGET_LANGS) {
      const widget = buildWidgetPayload({
        nowMs,
        lang,
        lat: tokyo.latitude,
        lon: tokyo.longitude,
        cityLabel: getWidgetCityLabel(tokyo, lang),
        forecast: rawForecast,
        air: { current: { us_aqi: 75, pm2_5: 57.7 } },
        offline: false,
      });
      expect(widget.meta.version).toBe("0.7.0");
      const allDisplay = Object.values(widget.display).join("\n");
      expect(
        FORBIDDEN_JARGON_REGEX.test(allDisplay),
        `Forbidden jargon in Widget (${lang}):\n${allDisplay}`
      ).toBe(false);
    }
  });

  it("preserves Main App zero-backend invariant and v0.7.0 metadata/Worker hardening", () => {
    // 1. Main app src/* MUST NOT call or reference the Cloudflare Worker URL
    const srcFiles = fs.readdirSync(path.join(ROOT, "src")).filter((f) => f.endsWith(".ts"));
    for (const file of srcFiles) {
      const content = fs.readFileSync(path.join(ROOT, "src", file), "utf8");
      expect(content, `Worker URL leak in src/${file}`).not.toContain("workers.dev");
    }

    // 2. Version bumps to 0.7.0
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));
    expect(pkg.version).toBe("0.7.0");
    expect(appJson.version).toBe("0.7.0");
    expect(appJson.min_app_version).toBe("2.5.0");
    expect(appJson.min_sdk_version).toBe("0.0.16");
    expect(manifest.defaultData.response.meta.version).toBe("0.7.0");
    expect(fixture.response.meta.version).toBe("0.7.0");

    // 3. Worker wrangler.toml preserves [[ratelimits]] and invocation_logs = false
    const wranglerToml = fs.readFileSync(path.join(ROOT, "worker/wrangler.toml"), "utf8");
    expect(wranglerToml).toContain("ORIGIN_MISS_IP_LIMITER");
    expect(wranglerToml).toContain("ORIGIN_MISS_POP_LIMITER");
    expect(wranglerToml).toContain("invocation_logs = false");
  });
});
