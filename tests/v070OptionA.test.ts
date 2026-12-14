import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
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
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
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
import workerHandler, {
  resetOriginRateLimitForTests,
  resolveRequestParams,
} from "../worker/src/index";
import {
  buildWidgetPayload,
  classifyWidgetAirVerdict,
  classifyWidgetHumidity,
  estimateLvglWidthPx,
  fitSingleLinePx,
  formatDurationCompactLoc,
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

    // 2. Version bumps to 0.7.2
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));
    expect(pkg.version).toBe("0.7.2");
    expect(appJson.version).toBe("0.7.2");
    expect(appJson.min_app_version).toBe("2.5.0");
    expect(appJson.min_sdk_version).toBe("0.0.16");
    expect(manifest.defaultData.response.meta.version).toBe("0.7.2");
    expect(fixture.response.meta.version).toBe("0.7.2");

    // 3. Worker wrangler.toml preserves [[ratelimits]] and invocation_logs = false
    const wranglerToml = fs.readFileSync(path.join(ROOT, "worker/wrangler.toml"), "utf8");
    expect(wranglerToml).toContain("ORIGIN_MISS_IP_LIMITER");
    expect(wranglerToml).toContain("ORIGIN_MISS_POP_LIMITER");
    expect(wranglerToml).toContain("invocation_logs = false");
  });

  it("Pass 2: guarantees ZERO silent truncations, ZERO precip 'Dry' contradiction, CJK baro units, monotonic zh wind & ko air, and distinct ELEVATED vs HIGH cues across all 8 languages", () => {
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const hour0 = Math.floor(nowMs / 1000) - (Math.floor(nowMs / 1000) % 3600);
    const tokyo = WIDGET_CITY_PRESETS[0];

    const boxLimits: Record<string, number> = {
      cardHdr: 336,
      cardHero: 230,
      cardBaro: 230,
      cardColLbl: 104,
      cardColVal: 230,
      expHdr: 556,
      expDayHero: 152,
      expDayLbl: 116,
      expDayVal: 152,
      expEnvHero: 154,
      expEnvLbl: 104,
      expEnvVal: 154,
      expCue: 556,
    };

    const weatherCodes = [0, 2, 3, 45, 53, 63, 73, 95];
    const extremeCases = [
      { tempC: -28, feelsC: -39, precip: 0 as number | null, wind: 199, aqi: 80, pm25: 57.7, d6: -12.3 },
      { tempC: -18, feelsC: -29, precip: 100 as number | null, wind: 115, aqi: 180, pm25: 95, d6: 3.9 },
      { tempC: 14, feelsC: 12, precip: 12 as number | null, wind: 3, aqi: 20, pm25: 8, d6: -4.2 },
      { tempC: 38, feelsC: 44, precip: 95 as number | null, wind: 42, aqi: 180, pm25: 95, d6: 12.4 },
    ];

    for (const lang of SUPPORTED_WIDGET_LANGS) {
      let elevatedCue = "";
      let highCue = "";

      for (const wCode of weatherCodes) {
        for (const c of extremeCases) {
          const forecast: RawOpenMeteoForecast = {
            utc_offset_seconds: 9 * 3600,
            timezone: "Asia/Tokyo",
            current: {
              time: hour0,
              temperature_2m: c.tempC,
              apparent_temperature: c.feelsC,
              relative_humidity_2m: 89,
              weather_code: wCode,
              cloud_cover: 75,
              surface_pressure: 1016,
              wind_speed_10m: c.wind,
              uv_index: 9,
              precipitation_probability: c.precip ?? undefined,
            },
            hourly: {
              time: Array.from({ length: 20 }, (_, i) => hour0 + (i - 7) * 3600),
              surface_pressure: Array.from({ length: 20 }, (_, i) => (i === 1 ? 1016 - c.d6 : 1016)),
              precipitation_probability: c.precip === null ? [] : Array.from({ length: 20 }, () => c.precip!),
              uv_index: Array.from({ length: 20 }, () => 9),
            },
            daily: {
              sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
              sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
              temperature_2m_max: [c.tempC + 4],
              temperature_2m_min: [c.tempC - 5],
            },
          };

          const res = buildWidgetPayload({
            lang,
            cityLabel: getWidgetCityLabel(tokyo, lang),
            lat: tokyo.latitude,
            lon: tokyo.longitude,
            nowMs,
            forecast,
            air: { current: { us_aqi: c.aqi, pm2_5: c.pm25 } },
            offline: false,
          });

          if (wCode === 3 && c.precip === 0 && c.aqi === 80) elevatedCue = res.display.expCue;
          if (wCode === 3 && c.precip === 0 && c.aqi === 180) highCue = res.display.expCue;

          expect(res.display.expCue.endsWith("· Open-Meteo"), `${lang} expCue missing suffix`).toBe(true);

          for (const [field, val] of Object.entries(res.display)) {
            const limit = boxLimits[field];
            for (const line of val.split("\n")) {
              // Exact fit without silent truncation
              expect(
                fitSingleLinePx(line, limit),
                `${lang}.${field} overflowed ${limit}px: "${line}"`
              ).toBe(line);
              expect(estimateLvglWidthPx(line)).toBeLessThanOrEqual(limit);
              // Balanced parentheses
              expect((line.match(/\(/g) ?? []).length).toBe((line.match(/\)/g) ?? []).length);
              // Zero forbidden jargon
              expect(FORBIDDEN_JARGON_REGEX.test(line)).toBe(false);
              // Zero precip "Dry" / "Sec" / "Seco" / "Trocken" / "Asc."
              if (field === "expDayHero" || field === "cardHero") {
                expect(/\b(Dry|Sec|Seco|Trocken|Asc\.)\b/.test(line)).toBe(false);
              }
              // Zero Western 3h/6h in CJK expEnvVal
              if (field === "expEnvVal" && ["ja", "zh", "ko"].includes(lang)) {
                expect(/\b[36]h\b/.test(line)).toBe(false);
              }
              // Zero clipped degree symbol on feels line
              if (field === "expDayHero" && line.includes("°C")) {
                expect(line.endsWith("°")).toBe(true);
              }
              // Zero clipped ko/de/es endings
              if (field === "expDayHero") {
                expect(line).not.toContain("우산불필");
                expect(line.endsWith("Sch")).toBe(false);
                expect(line.endsWith("Par")).toBe(false);
              }
            }
          }
        }
      }

      // Check distinct ELEVATED vs HIGH expCue when non-rainy
      const nonRainForecast: RawOpenMeteoForecast = {
        utc_offset_seconds: 9 * 3600,
        timezone: "Asia/Tokyo",
        current: {
          time: hour0, temperature_2m: 14, apparent_temperature: 12,
          relative_humidity_2m: 55, weather_code: 3, cloud_cover: 75,
          surface_pressure: 1016, wind_speed_10m: 5, uv_index: 1, precipitation_probability: 5,
        },
        hourly: {
          time: Array.from({ length: 20 }, (_, i) => hour0 + (i - 7) * 3600),
          surface_pressure: Array.from({ length: 20 }, () => 1016),
          precipitation_probability: Array.from({ length: 20 }, () => 5),
          uv_index: Array.from({ length: 20 }, () => 1),
        },
        daily: {
          sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
          sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
          temperature_2m_max: [17], temperature_2m_min: [8],
        },
      };
      const wElev = buildWidgetPayload({
        lang, cityLabel: getWidgetCityLabel(tokyo, lang), lat: tokyo.latitude, lon: tokyo.longitude,
        nowMs, forecast: nonRainForecast, air: { current: { us_aqi: 80, pm2_5: 57.7 } }, offline: false,
      });
      const wHigh = buildWidgetPayload({
        lang, cityLabel: getWidgetCityLabel(tokyo, lang), lat: tokyo.latitude, lon: tokyo.longitude,
        nowMs, forecast: nonRainForecast, air: { current: { us_aqi: 180, pm2_5: 95 } }, offline: false,
      });
      expect(wHigh.display.expCue).not.toBe(wElev.display.expCue);
      expect(wHigh.display.expCue.endsWith("· Open-Meteo")).toBe(true);
      expect(wElev.display.expCue.endsWith("· Open-Meteo")).toBe(true);
    }

    // Verify ko air severity order (ELEVATED = 주의, HIGH = 나쁨) & zh monotonic wind (微风 < 和风 < 较大风 < 强风)
    const koStrings = getStrings("ko");
    expect(koStrings.airVerdict.CLEAN).toBe("좋음");
    expect(koStrings.airVerdict.ELEVATED).toContain("주의");
    expect(koStrings.airVerdict.HIGH).toContain("나쁨");
    const zhStrings = getStrings("zh");
    expect([
      zhStrings.windTierLabel.CALM,
      zhStrings.windTierLabel.BREEZY,
      zhStrings.windTierLabel.WINDY,
      zhStrings.windTierLabel.STRONG,
    ]).toEqual(["微风", "和风", "较大风", "强风"]);
  });

  it("Pass 2: enforces every p1_body line <= 376px, zero double parens in hudAirLine, explicit air label in bd_cue, and distinct ELEVATED/HIGH cues across all 8 languages", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const times = [
      Date.UTC(2026, 11, 11, 2, 0, 0),
      Date.UTC(2026, 11, 11, 13, 0, 0),
      Date.UTC(2026, 11, 10, 20, 30, 0),
    ];

    for (const lang of SUPPORTED_LANGUAGES as readonly LanguageCode[]) {
      const t = getStrings(lang);
      expect(t.hudActionAirHigh).not.toBe(t.hudActionAirElevated);
      expect(t.hudFocusEnvAirHigh).not.toBe(t.hudFocusEnvAirElevated);

      // Zero double parentheses in hudAirLine across all verdicts
      for (const v of ["CLEAN", "FAIR", "ELEVATED", "HIGH", "UNAVAILABLE"] as const) {
        const line = t.hudAirLine(v);
        expect(line).not.toContain(") (");
        expect(line).not.toMatch(/\(.*\(.*\).*\)/);
      }

      for (const nowMs of times) {
        const forecast = makeSampleForecast(nowMs, {
          humidityPct: 89,
          windSpeedKmh: 55,
          uvIndex: 9,
          weatherCode: 2,
          precipitationProbPct: 12,
        });
        const frameP1 = buildHudRenderFrame({
          nowMs,
          language: lang,
          location: loc,
          circadian: computeCircadianSnapshot(forecast, nowMs),
          barometric: computeBarometricSnapshot(forecast),
          airQuality: classifyUsAqi(180, 95),
          weather: computeEverydayWeatherSnapshot(forecast),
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
          page: 0,
        });
        // v0.7.1: borderless Dual-Canvas P1 (zero p1_body box; p1_sub <= 276px; p1_hero rain never says Dry)
        expect(frameP1.textBoxes.find((b) => b.containerName === "p1_body")).toBeUndefined();
        const p1Sub = frameP1.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
        for (const line of p1Sub.split("\n")) {
          expect(
            estimateLvglWidthPx(line),
            `p1_sub wrap risk (${lang}): "${line}"`
          ).toBeLessThanOrEqual(276);
        }
        const heroGraphic = frameP1.imageBoxes.find((b) => b.containerName === "p1_hero")?.graphic;
        expect(heroGraphic?.kind).toBe("weatherHero");
        if (heroGraphic?.kind === "weatherHero") {
          expect(heroGraphic.rainText).not.toMatch(/\b(Dry|Sec|Seco|Trocken|Asc\.)\b/);
        }

        // Verify explicit air label on 12h Detail bd_cue line 2
        const frameDetail = buildHudRenderFrame({
          nowMs,
          language: lang,
          location: loc,
          circadian: computeCircadianSnapshot(forecast, nowMs),
          barometric: computeBarometricSnapshot(forecast),
          airQuality: classifyUsAqi(180, 95),
          weather: computeEverydayWeatherSnapshot(forecast),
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
          overlay: "baroDetail",
          page: 0,
        });
        const bdCue = frameDetail.textBoxes.find((b) => b.containerName === "bd_cue")?.content ?? "";
        expect(bdCue.split("\n")[1]).toContain(t.hudAirLabel);
      }
    }
  });

  it("Pass 2: enforces >= 14px bold canvas floor across all active ImageContainer renderers and removes dead AQI canvas helpers", () => {
    const src = fs.readFileSync(path.join(ROOT, "src/g2Canvas.ts"), "utf8");
    expect(src).not.toContain("drawCompactBaroAqiPill");
    expect(src).not.toContain("drawAqiRadialMeter");

    // Extract bodies of all active renderers used by hudFormatter.ts
    const activeFns = [
      "drawFocusProgressRing",
      "drawVerticalConstellationWater",
      "drawWeatherDaylightCard",
      "drawForecast12hChart",
      "drawMiniSummaryDial",
      "drawEyeRestTarget",
    ];
    for (const fn of activeFns) {
      const start = src.indexOf(`function ${fn}(`);
      expect(start, `Missing ${fn}`).toBeGreaterThan(-1);
      const nextFn = src.indexOf("\nfunction ", start + 10);
      const body = nextFn > -1 ? src.slice(start, nextFn) : src.slice(start);

      // Every direct ctx.font assignment must be >= 14px and explicit bold (never 600)
      for (const m of body.matchAll(/ctx\.font\s*=\s*["`']([^"`']+)["`']/g)) {
        const fontStr = m[1];
        const pxMatch = /(\d+(?:\.\d+)?)px/.exec(fontStr);
        expect(pxMatch, `${fn} font missing px: ${fontStr}`).not.toBeNull();
        expect(Number(pxMatch![1]), `${fn} font < 14px: ${fontStr}`).toBeGreaterThanOrEqual(14);
        expect(/\bbold\b/.test(fontStr), `${fn} font not explicit bold: ${fontStr}`).toBe(true);
        expect(/\b600\b/.test(fontStr), `${fn} font uses non-bold 600: ${fontStr}`).toBe(false);
      }
      // Every fitCanvasFontSize call must have minPx >= 14
      for (const m of body.matchAll(/fitCanvasFontSize\([^,]+,[^,]+,[^,]+,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/g)) {
        expect(Number(m[1]), `${fn} maxPx < 14`).toBeGreaterThanOrEqual(14);
        expect(Number(m[2]), `${fn} minPx < 14`).toBeGreaterThanOrEqual(14);
      }
    }
  });

  it("Pass 2 (P2): preserves null/unavailable UV & precipitation without fabricating zero or no-rain in both Worker and Main App", () => {
    const nowSec = Math.floor(Date.UTC(2026, 11, 11, 2, 0, 0) / 1000);
    const hour0 = nowSec - (nowSec % 3600);

    // 1. Main App: current & hourly uv_index + precipitation_probability all absent/null
    const parsed = parseForecastResponse({
      latitude: 35.6762,
      longitude: 139.6503,
      utc_offset_seconds: 9 * 3600,
      timezone: "Asia/Tokyo",
      current: {
        time: nowSec,
        temperature_2m: 15,
        apparent_temperature: 14,
        relative_humidity_2m: 50,
        weather_code: 3,
        cloud_cover: 70,
        surface_pressure: 1015,
        wind_speed_10m: 8,
        uv_index: null,
        precipitation_probability: null,
      },
      hourly: {
        time: [hour0 - 3600, hour0, hour0 + 3600],
        surface_pressure: [1015, 1015, 1015],
        cloud_cover: [70, 70, 70],
        uv_index: [null, null, null],
        precipitation_probability: [null, null, null],
      },
      daily: {
        sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
        sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
      },
    });
    expect(parsed.uvIndex).toBeNull();
    expect(parsed.precipitationProbPct).toBeNull();

    const snap = computeEverydayWeatherSnapshot(parsed, nowSec);
    expect(snap.uvIndex).toBeNull();
    expect(snap.uvTier).toBe("UNAVAILABLE");
    expect(snap.precipProbNowPct).toBeNull();
    expect(snap.precipProbMax12hPct).toBeNull();
    expect(snap.umbrellaNeeded).toBe(false);

    // Main App HUD must NOT fabricate "0%" or "No umb." / "傘不要"
    const frameEn = buildHudRenderFrame({
      nowMs: nowSec * 1000,
      language: "en",
      location: presetToLocation(findCityPreset("tokyo")),
      circadian: computeCircadianSnapshot(parsed, nowSec * 1000),
      barometric: computeBarometricSnapshot(parsed),
      airQuality: null,
      weather: snap,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: nowSec * 1000,
      isOffline: false,
      statusBanner: "",
      overlay: "none",
      page: 0,
    });
    const heroEn = frameEn.imageBoxes.find((b) => b.containerName === "p1_hero")?.graphic;
    expect(heroEn?.kind).toBe("weatherHero");
    if (heroEn?.kind === "weatherHero") {
      expect(heroEn.rainText).toContain("Rain --");
      expect(heroEn.rainText).not.toContain("Rain 0%");
      expect(heroEn.rainText).not.toContain("No umbrella");
    }
    const p1SubEn = frameEn.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
    expect(p1SubEn).toContain("UV --");

    // 2. Worker: all-null UV & precip -> "--" and does NOT assert "No rain" / "傘不要" / "Low (UV 0)"
    const tokyo = WIDGET_CITY_PRESETS[0];
    const wEn = buildWidgetPayload({
      lang: "en",
      cityLabel: "Tokyo",
      lat: tokyo.latitude,
      lon: tokyo.longitude,
      nowMs: nowSec * 1000,
      forecast: {
        utc_offset_seconds: 9 * 3600,
        timezone: "Asia/Tokyo",
        current: {
          time: nowSec,
          temperature_2m: 15,
          apparent_temperature: 14,
          relative_humidity_2m: 50,
          weather_code: 3,
          cloud_cover: 70,
          surface_pressure: 1015,
          wind_speed_10m: 8,
        },
        hourly: {
          time: [hour0 - 3600, hour0, hour0 + 3600],
          surface_pressure: [1015, 1015, 1015],
          uv_index: [null, null, null],
          precipitation_probability: [null, null, null],
        },
        daily: {
          sunrise: [hour0 - 3 * 3600, hour0 + 21 * 3600],
          sunset: [hour0 + 7 * 3600, hour0 + 31 * 3600],
        },
      },
      air: null,
      offline: false,
    });
    expect(wEn.display.expDayHero).toBe("15°C Feels 14°\nCloudy");
    expect(wEn.display.expDayVal.split("\n")[1]).toBe("--");
    expect(wEn.display.expDayVal.split("\n")[2]).toBe("--");
    expect(wEn.display.cardColVal.split("\n")[1]).toContain("--");
    expect(wEn.display.cardHero).toBe("15°C (Feels 14°)\nCloudy");

    const wJa = buildWidgetPayload({
      lang: "ja",
      cityLabel: "東京",
      lat: tokyo.latitude,
      lon: tokyo.longitude,
      nowMs: nowSec * 1000,
      forecast: {
        utc_offset_seconds: 9 * 3600,
        timezone: "Asia/Tokyo",
        current: { time: nowSec, temperature_2m: 15, weather_code: 3, cloud_cover: 70, surface_pressure: 1015 },
        hourly: { time: [hour0], surface_pressure: [1015] },
        daily: { sunrise: [hour0 - 3 * 3600], sunset: [hour0 + 7 * 3600] },
      },
      air: null,
      offline: false,
    });
    expect(wJa.display.expDayHero).not.toContain("傘不要");
    expect(wJa.display.expDayVal.split("\n")[1]).toBe("--");
    expect(wJa.display.expDayVal.split("\n")[2]).toBe("--");
  });

  it("Pass 2 (P2): persists daily breathing completion count accurately past 99 through 100+", () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const todayKey = toLocalDateKey(nowMs);
    let store = createInitialCheckInStore();
    for (let i = 0; i < 105; i++) {
      store = incrementBreatheCount(store, todayKey);
    }
    expect(getTodayEntry(store, todayKey).breatheCountToday).toBe(105);

    saveCheckInStore(store, storage);
    const reloaded = loadCheckInStore(nowMs, storage);
    expect(getTodayEntry(reloaded, todayKey).breatheCountToday).toBe(105);

    const frame = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: presetToLocation(findCityPreset("tokyo")),
      circadian: null,
      barometric: null,
      airQuality: null,
      weather: null,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: reloaded,
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: nowMs,
      isOffline: false,
      statusBanner: "",
      overlay: "none",
      page: 2,
    });
    const brText = frame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "";
    expect(brText).toContain("105");
  });

  // =========================================================================
  // Pass 3 — Round 2 Blind Audit Pinpoint Regression Gates
  // =========================================================================

  it("Pass 3: formatDurationCompactLoc / solarExpVal has 0 silent truncations and intact ')' across 0..23h x all 8 languages", () => {
    const minsSweep = [0, 15, 25, 30, 35, 45, 59];
    for (const lang of SUPPORTED_WIDGET_LANGS) {
      for (let h = 0; h <= 23; h++) {
        for (const m of minsSweep) {
          const ms = (h * 60 + m) * 60_000;
          const dur = formatDurationCompactLoc(ms, lang);
          const solarVal = `06:50 (${dur})`;
          expect(
            fitSingleLinePx(solarVal, 146),
            `solarExpVal truncated (${lang}, ${h}h${m}m): "${solarVal}" (${estimateLvglWidthPx(solarVal)}px)`
          ).toBe(solarVal);
          expect(solarVal.endsWith(")"), `missing closing ')' (${lang}, ${h}h${m}m): "${solarVal}"`).toBe(true);
        }
      }
    }

    // End-to-end winter night >= 14h & high-latitude >= 20h widget payload check
    const nowSec = Math.floor(Date.UTC(2026, 11, 21, 9, 0, 0) / 1000); // 18:00 JST (after sunset, 14h+ until next sunrise)
    const riseToday = nowSec - 11 * 3600;
    const setToday = nowSec - 1 * 3600;
    const riseNext14h = nowSec + 14 * 3600 + 23 * 60;
    const riseNext20h = nowSec + 20 * 3600 + 35 * 60;

    for (const nextRise of [riseNext14h, riseNext20h]) {
      for (const lang of SUPPORTED_WIDGET_LANGS) {
        const p = buildWidgetPayload({
          lang,
          cityLabel: getWidgetCityLabel(WIDGET_CITY_PRESETS[0], lang),
          lat: 35.7,
          lon: 139.7,
          nowMs: nowSec * 1000,
          forecast: {
            utc_offset_seconds: 9 * 3600,
            timezone: "Asia/Tokyo",
            current: { time: nowSec, temperature_2m: 5, apparent_temperature: 2, relative_humidity_2m: 45, weather_code: 3, cloud_cover: 60, surface_pressure: 1018, wind_speed_10m: 8, uv_index: 0, precipitation_probability: 10 },
            hourly: { time: [nowSec - 3600, nowSec, nowSec + 3600], surface_pressure: [1018, 1018, 1018], uv_index: [0, 0, 0], precipitation_probability: [10, 10, 10] },
            daily: { sunrise: [riseToday, nextRise], sunset: [setToday, setToday + 86400], temperature_2m_max: [10, 9], temperature_2m_min: [2, 1] },
          },
          air: { current: { time: nowSec, us_aqi: 20, pm2_5: 5 } },
          offline: false,
        });
        const solarRow = p.display.expDayVal.split("\n")[3];
        expect(solarRow.endsWith(")"), `expDayVal solar truncated (${lang}): "${solarRow}"`).toBe(true);
        expect(estimateLvglWidthPx(solarRow)).toBeLessThanOrEqual(146);
      }
    }
  });

  it("Pass 3: guarantees ZERO p1_body lines > 376px across ALL 8 langs x 8 weather codes x normal & extreme temps x 0/35/100% rain x all diurnal/comfort/air states", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const weatherCodes = [0, 2, 3, 45, 51, 61, 71, 95]; // CLEAR, PARTLY_CLOUDY, CLOUDY, FOG, DRIZZLE, RAIN, SNOW, STORM
    const tempPairs: Array<[number, number, number, number]> = [
      [14, 12, 17, 8], // normal
      [-28, -39, -22, -35], // extreme negative
    ];
    const rainStates = [0, 35, 100];
    const diurnalHoursUtc = [21, 0, 5, 12]; // pre-dawn, morning, post-caffeine daytime, evening (JST = UTC+9)
    const comfortCombos: Array<{ hum: number; uv: number; wind: number; aqi: number; pm25: number; d3: number }> = [
      { hum: 25, uv: 1, wind: 4, aqi: 20, pm25: 5, d3: 0 },
      { hum: 50, uv: 4, wind: 22, aqi: 85, pm25: 38, d3: -1.5 },
      { hum: 98, uv: 9, wind: 45, aqi: 185, pm25: 95, d3: -3.2 },
    ];

    // Independent conservative estimator treating \p{Lu} (accented uppercase) as 12px
    const estimateStrictLuPx = (line: string): number => {
      let w = 0;
      for (const ch of line) {
        if (/[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) w += 21;
        else if (/[WM@%mw]/.test(ch)) w += 13.5;
        else if (/[il1.,:/'| !()<>~·-]/.test(ch)) w += 6.5;
        else if (/\p{Lu}/u.test(ch)) w += 12;
        else if (ch >= "0" && ch <= "9") w += 11.2;
        else w += 10.5;
      }
      return Math.ceil(w);
    };

    const baseDayMs = Date.UTC(2026, 11, 11, 0, 0, 0);
    const riseSec = Math.floor(Date.UTC(2026, 11, 10, 21, 40, 0) / 1000); // 06:40 JST
    const setSec = Math.floor(Date.UTC(2026, 11, 11, 7, 28, 0) / 1000); // 16:28 JST

    for (const lang of SUPPORTED_LANGUAGES) {
      for (const wCode of weatherCodes) {
        for (const [tempC, feelsC, maxC, minC] of tempPairs) {
          for (const rainPct of rainStates) {
            for (const hourUtc of diurnalHoursUtc) {
              const nowMs = hourUtc === 21 ? Date.UTC(2026, 11, 10, 20, 30, 0) : baseDayMs + hourUtc * 3600_000;
              const nowSec = Math.floor(nowMs / 1000);
              for (const combo of comfortCombos) {
                const forecast: ForecastPayload = makeSampleForecast(nowMs, {
                  currentTimeSec: nowSec,
                  temperatureC: tempC,
                  apparentTemperatureC: feelsC,
                  humidityPct: combo.hum,
                  weatherCode: wCode,
                  windSpeedKmh: combo.wind,
                  precipitationProbPct: rainPct,
                  uvIndex: combo.uv,
                  surfacePressureHpa: 1015 + combo.d3,
                  hourlyTimeSec: Array.from({ length: 18 }, (_, i) => nowSec - (6 - i) * 3600),
                  hourlyPressureHpa: Array.from({ length: 18 }, (_, i) => (i < 3 ? 1015 : 1015 + combo.d3)),
                  hourlyPrecipProbPct: Array.from({ length: 18 }, () => rainPct),
                  hourlyUvIndex: Array.from({ length: 18 }, () => combo.uv),
                  dailySunriseSec: [riseSec - 86400, riseSec, riseSec + 86400],
                  dailySunsetSec: [setSec - 86400, setSec, setSec + 86400],
                  dailyTempMaxC: [maxC, maxC, maxC],
                  dailyTempMinC: [minC, minC, minC],
                });
                const frame = buildHudRenderFrame({
                  nowMs,
                  language: lang,
                  location: loc,
                  circadian: computeCircadianSnapshot(forecast, nowMs),
                  barometric: computeBarometricSnapshot(forecast),
                  airQuality: classifyUsAqi(combo.aqi, combo.pm25),
                  weather: computeEverydayWeatherSnapshot(forecast, nowSec),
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
                  page: 0,
                });
                expect(frame.textBoxes.find((b) => b.containerName === "p1_body")).toBeUndefined();
                const p1Sub = frame.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
                const lines = p1Sub.split("\n");
                expect(lines.length).toBeLessThanOrEqual(2);
                for (let idx = 0; idx < lines.length; idx++) {
                  const line = lines[idx];
                  const pxA = estimateLvglWidthPx(line);
                  const pxB = estimateStrictLuPx(line);
                  expect(
                    Math.max(pxA, pxB),
                    `p1_sub[${idx}] > 276px (${lang}, wCode=${wCode}, ${maxC}/${minC}, rain=${rainPct}%, h=${hourUtc}): "${line}" (${pxA}/${pxB}px)`
                  ).toBeLessThanOrEqual(276);
                }
              }
            }
          }
        }
      }
    }
  });

  it("Pass 3: enforces zero kana in ZH, zero LUMIÈRE in FR Widget/P1 titles (all 8 cities zero-truncation), JA 日の出, ES Malo (Mascar.), and EN Air High consistency", () => {
    // 1. ZH dictionary has ZERO Japanese hiragana/katakana
    const i18nSrc = fs.readFileSync(path.join(ROOT, "src/i18n.ts"), "utf8");
    const zhStart = i18nSrc.indexOf("const ZH: I18nStrings = {");
    const koStart = i18nSrc.indexOf("const KO: I18nStrings = {");
    expect(zhStart).toBeGreaterThan(-1);
    expect(koStart).toBeGreaterThan(zhStart);
    const zhBlock = i18nSrc.slice(zhStart, koStart);
    expect(zhBlock).not.toMatch(/[ぁ-んァ-ヶ]/);
    expect(getStrings("zh").hudRiseShort).toBe("日出");

    // 2. JA widgetLblRise uses natural 日の出
    expect(getStrings("ja").widgetLblRise).toBe("日の出");

    // 3. FR has ZERO LUMIÈRE in Widget headers & G2 P1 titles/menus, and fits all 8 cities incl. San Francisco with 0 truncation
    const fr = getStrings("fr");
    expect(fr.hudHeaderP1).not.toContain("LUMIÈRE");
    expect(fr.hudHeaderCard).not.toContain("LUMIÈRE");
    expect(fr.hudFooterBaroDetail).not.toContain("Lumière");
    expect(fr.listRowBackPage1).not.toContain("Lumière");
    expect(fr.menuPage1).not.toContain("Lumière");
    expect(fr.widgetTitle).not.toContain("LUMIÈRE");
    expect(new TextEncoder().encode(fr.menuPage1).length).toBeLessThanOrEqual(32);

    const nowMs = Date.UTC(2026, 11, 11, 13, 30, 0);
    for (const preset of WIDGET_CITY_PRESETS) {
      const cityLbl = getWidgetCityLabel(preset, "fr");
      const p = buildWidgetPayload({
        lang: "fr",
        cityLabel: cityLbl,
        lat: preset.latitude,
        lon: preset.longitude,
        nowMs,
        forecast: null,
        air: null,
        utcOffsetFallbackSec: preset.utcOffsetFallbackSec,
        offline: true,
      });
      expect(p.display.cardHdr).not.toContain("LUMIÈRE");
      expect(p.display.expHdr).not.toContain("LUMIÈRE");
      expect(fitSingleLinePx(p.display.cardHdr, 336)).toBe(p.display.cardHdr);
      expect(fitSingleLinePx(p.display.expHdr, 544)).toBe(p.display.expHdr);
    }

    // 4. ES airVerdictCard.HIGH === "Malo (Mascar.)"
    const nowSec = Math.floor(nowMs / 1000);
    const liveForecast: RawOpenMeteoForecast = {
      utc_offset_seconds: 9 * 3600,
      timezone: "Asia/Tokyo",
      current: { time: nowSec, temperature_2m: 14, apparent_temperature: 12, relative_humidity_2m: 50, weather_code: 3, cloud_cover: 60, surface_pressure: 1016, wind_speed_10m: 8, uv_index: 2, precipitation_probability: 10 },
      hourly: { time: [nowSec - 3600, nowSec, nowSec + 3600], surface_pressure: [1016, 1016, 1016], uv_index: [2, 2, 2], precipitation_probability: [10, 10, 10] },
      daily: { sunrise: [nowSec - 3 * 3600, nowSec + 21 * 3600], sunset: [nowSec + 7 * 3600, nowSec + 31 * 3600], temperature_2m_max: [17, 16], temperature_2m_min: [8, 7] },
    };
    const esHigh = buildWidgetPayload({
      lang: "es",
      cityLabel: "Madrid",
      lat: 40.4,
      lon: -3.7,
      nowMs,
      forecast: liveForecast,
      air: { current: { time: nowSec, us_aqi: 185, pm2_5: 90 } },
      utcOffsetFallbackSec: 3600,
      offline: false,
    });
    expect(esHigh.display.cardColVal.split("\n")[0]).toBe("Malo (Mascar.)");
    expect(esHigh.display.expEnvVal.split("\n")[1]).toBe("Malo (Mascar.)");

    // 5. EN HIGH air wording consistency ("High" / "Air high") across Main App + Widget
    const en = getStrings("en");
    expect(en.airVerdict.HIGH).toBe("High (Mask)");
    expect(en.hudAirLine("HIGH")).toContain("Air High");
    expect(en.hudActionAirHigh).toContain("Air high");
    expect(en.hudFocusEnvAirHigh).toContain("Air high");
    const enHigh = buildWidgetPayload({
      lang: "en",
      cityLabel: "Tokyo",
      lat: 35.7,
      lon: 139.7,
      nowMs,
      forecast: liveForecast,
      air: { current: { time: nowSec, us_aqi: 185, pm2_5: 90 } },
      utcOffsetFallbackSec: 9 * 3600,
      offline: false,
    });
    expect(enHigh.display.expCue).toContain("Air high");
  });

  it("Pass 3 (P2): preserves CircadianSnapshot.uvIndex === null and renders UV -- in circadian-only HUD fallback", () => {
    const nowMs = Date.UTC(2026, 11, 11, 2, 0, 0);
    const forecast = makeSampleForecast(nowMs, { uvIndex: null });
    const circadian = computeCircadianSnapshot(forecast, nowMs);
    expect(circadian.uvIndex).toBeNull();

    const frame = buildHudRenderFrame({
      nowMs,
      language: "en",
      location: presetToLocation(findCityPreset("tokyo")),
      circadian,
      barometric: null,
      airQuality: null,
      weather: null,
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
      page: 0,
    });
    const p1Sub = frame.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
    expect(p1Sub).toContain("UV --");
    expect(p1Sub).not.toContain("UV 0.0");
  });

  it("Pass 3 (P2): computes DST-aware offline preset offsets (New York summer -4h / winter -5h, Sydney winter +10h / summer +11h)", () => {
    const summerUtcMs = Date.UTC(2026, 6, 15, 12, 0, 0); // July 15 (NH summer / SH winter)
    const winterUtcMs = Date.UTC(2026, 0, 15, 12, 0, 0); // Jan 15 (NH winter / SH summer)

    const nyReq = new Request("https://daylight-cue-widget-proxy.ximanuki-qota.workers.dev/api/widget?lang=en&city=new-york");
    const nyUrl = new URL(nyReq.url);
    expect(resolveRequestParams(nyReq, nyUrl, summerUtcMs).utcOffsetFallbackSec).toBe(-4 * 3600);
    expect(resolveRequestParams(nyReq, nyUrl, winterUtcMs).utcOffsetFallbackSec).toBe(-5 * 3600);

    const sydReq = new Request("https://daylight-cue-widget-proxy.ximanuki-qota.workers.dev/api/widget?lang=en&city=sydney");
    const sydUrl = new URL(sydReq.url);
    expect(resolveRequestParams(sydReq, sydUrl, summerUtcMs).utcOffsetFallbackSec).toBe(10 * 3600);
    expect(resolveRequestParams(sydReq, sydUrl, winterUtcMs).utcOffsetFallbackSec).toBe(11 * 3600);
  });

  it("Pass 3 (P2): degrades gracefully without HTTP 500 when caches.default.match or caches.default.put throws", async () => {
    resetOriginRateLimitForTests();
    const origCaches = (globalThis as Record<string, unknown>).caches;
    const origFetch = globalThis.fetch;

    try {
      (globalThis as Record<string, unknown>).caches = {
        default: {
          match: vi.fn().mockRejectedValue(new Error("transient cache match error")),
          put: vi.fn().mockRejectedValue(new Error("transient cache put error")),
        },
      };
      const nowSec = Math.floor(Date.now() / 1000);
      globalThis.fetch = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("air-quality")) {
          return new Response(JSON.stringify({ current: { time: nowSec, us_aqi: 25, pm2_5: 8 } }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            utc_offset_seconds: 9 * 3600,
            timezone: "Asia/Tokyo",
            current: { time: nowSec, temperature_2m: 15, apparent_temperature: 14, relative_humidity_2m: 48, weather_code: 1, cloud_cover: 20, surface_pressure: 1016, wind_speed_10m: 7, uv_index: 2, precipitation_probability: 10 },
            hourly: { time: [nowSec - 3600, nowSec, nowSec + 3600], surface_pressure: [1016, 1016, 1016], uv_index: [2, 2, 2], precipitation_probability: [10, 10, 10] },
            daily: { sunrise: [nowSec - 3 * 3600, nowSec + 21 * 3600], sunset: [nowSec + 7 * 3600, nowSec + 31 * 3600], temperature_2m_max: [18, 17], temperature_2m_min: [9, 8] },
          }),
          { status: 200 }
        );
      }) as typeof fetch;

      const req = new Request("https://daylight-cue-widget-proxy.ximanuki-qota.workers.dev/api/widget?lang=en&city=tokyo", {
        headers: { "CF-Connecting-IP": "198.51.100.42" },
      });
      const res = await workerHandler.fetch(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Cache")).toBe("MISS");
      const json = (await res.json()) as { meta: { version: string; offline: boolean } };
      expect(json.meta.version).toBe("0.7.0");
      expect(json.meta.offline).toBe(false);
    } finally {
      if (origCaches === undefined) {
        delete (globalThis as Record<string, unknown>).caches;
      } else {
        (globalThis as Record<string, unknown>).caches = origCaches;
      }
      globalThis.fetch = origFetch;
      vi.restoreAllMocks();
    }
  });

  // =========================================================================
  // Pass 4 — Round 3 Hydrogen Blind-Audit Surgical Fixes (F1–F5)
  // =========================================================================

  it("Pass 4 (F1): EN Widget baroStatus.STABLE uses 'Stable' (never 'Calm') across live payload, manifest defaultData, and fixture", () => {
    const nowSec = Math.floor(Date.UTC(2026, 11, 11, 15, 0, 0) / 1000);
    const p = buildWidgetPayload({
      lang: "en",
      cityLabel: "Tokyo",
      lat: 35.7,
      lon: 139.7,
      nowMs: nowSec * 1000,
      forecast: {
        utc_offset_seconds: 9 * 3600,
        timezone: "Asia/Tokyo",
        current: { time: nowSec, temperature_2m: 9, apparent_temperature: 8, relative_humidity_2m: 93, weather_code: 2, cloud_cover: 40, surface_pressure: 1019, wind_speed_10m: 3, uv_index: 0, precipitation_probability: 12 },
        hourly: { time: [nowSec - 6 * 3600, nowSec - 3 * 3600, nowSec], surface_pressure: [1017, 1018.7, 1019], uv_index: [0, 0, 0], precipitation_probability: [10, 12, 12] },
        daily: { sunrise: [nowSec - 17 * 3600, nowSec + 7 * 3600], sunset: [nowSec - 7 * 3600, nowSec + 17 * 3600], temperature_2m_max: [14, 15], temperature_2m_min: [7, 8] },
      },
      air: { current: { time: nowSec, us_aqi: 20, pm2_5: 5 } },
      offline: false,
    });
    expect(p.display.cardBaro).toContain("Pressure Stable (1019)");
    expect(p.display.cardBaro).not.toContain("Pressure Calm");
    expect(p.display.expEnvHero).toContain("Press. Stable");
    expect(p.display.expEnvHero).not.toContain("Press. Calm");
    expect(estimateLvglWidthPx(p.display.cardBaro.split("\n")[1])).toBeLessThanOrEqual(224);
    expect(estimateLvglWidthPx(p.display.expEnvHero.split("\n")[0])).toBeLessThanOrEqual(148);

    // Manifest & Fixture parity
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8"));
    const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, "public/widget/fixture.json"), "utf8"));
    expect(manifest.defaultData).toEqual(fixture);
    expect(fixture.response.display.cardBaro).toContain("Pressure Stable");
    expect(fixture.response.display.expEnvHero).toContain("Press. Stable");
  });

  it("Pass 4 (F2): G2 Page 1 p1_body Line 4 and Line 6 NEVER duplicate air warnings on HIGH or ELEVATED across all 8 languages", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const dayMs = Date.UTC(2026, 11, 11, 2, 0, 0); // 11:00 JST (daytime)
    const nightMs = Date.UTC(2026, 11, 11, 15, 0, 0); // 00:00 JST (nighttime)

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      for (const nowMs of [dayMs, nightMs]) {
        const forecast = makeSampleForecast(nowMs, {
          humidityPct: 55,
          uvIndex: 2,
          precipitationProbPct: 10,
          hourlyPrecipProbPct: Array.from({ length: 23 }, () => 10),
        });
        for (const [aqi, pm25] of [
          [185, 95], // HIGH
          [110, 42], // ELEVATED
        ]) {
          const frame = buildHudRenderFrame({
            nowMs,
            language: lang,
            location: loc,
            circadian: computeCircadianSnapshot(forecast, nowMs),
            barometric: computeBarometricSnapshot(forecast),
            airQuality: classifyUsAqi(aqi, pm25),
            weather: computeEverydayWeatherSnapshot(forecast, Math.floor(nowMs / 1000)),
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
            page: 0,
          });
          const pill = frame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")?.graphic;
          expect(pill?.kind).toBe("baroAirCuePanel");
          if (pill?.kind === "baroAirCuePanel") {
            const verdict = aqi >= 151 ? "HIGH" : "ELEVATED";
            expect(pill.airLeftText).toBe(`${t.hudAirLabel} ${t.hudAirShortVerdict[verdict]}`);
            expect(pill.airBadgeText).toBe(t.hudAirBadge[verdict]);
            expect(pill.airAlert).toBe(verdict === "HIGH" ? "high" : "elevated");
            expect(pill.cueText).not.toBe(t.hudActionAirHigh);
            expect(pill.cueText).not.toBe(t.hudActionAirElevated);
            expect(pill.cueText).not.toBe(t.hudActionComfort);
          }
        }
      }
    }
  });

  it("Pass 4 (F3, F4, F5): preserves 'サンフランシスコ' unclipped in G2 header, fits CJK Break 20m Line 1 <= 376px & p2_meta IMU <= 164px, and adds JA humidity space", () => {
    const nowMs = Date.UTC(2026, 11, 11, 4, 0, 0);
    const forecast = makeSampleForecast(nowMs);
    const sfLoc = presetToLocation(findCityPreset("san-francisco"));

    // F3: サンフランシスコ stays unclipped in G2 Page 1 header
    const sfFrame = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: sfLoc,
      circadian: computeCircadianSnapshot(forecast, nowMs),
      barometric: computeBarometricSnapshot(forecast),
      airQuality: classifyUsAqi(25, 8),
      weather: computeEverydayWeatherSnapshot(forecast, Math.floor(nowMs / 1000)),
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
      page: 0,
    });
    const hdr = sfFrame.textBoxes.find((b) => b.containerName === "hdr")?.content ?? "";
    expect(hdr).toContain("サンフランシスコ");
    expect(hdr).not.toContain("サンフラン...");

    // F5: JA humidity line has space before (tier) and stays <= 376px
    expect(getStrings("ja").hudHumidityLine(94, "多湿")).toBe("湿度 94% (多湿)");

    // F4: CJK (and all 8 langs) Page 2 Break 20m Line 1 <= 376px & p2_meta IMU <= 164px
    const breakTimer = {
      ...createInitialFocusTimer(90),
      sessionMode: "break" as const,
      status: "running" as const,
      startedAtMs: nowMs,
      endAtMs: nowMs + 20 * 60_000,
      remainingMs: 20 * 60_000,
    };
    for (const lang of SUPPORTED_LANGUAGES) {
      const p2Frame = buildHudRenderFrame({
        nowMs,
        language: lang,
        location: presetToLocation(findCityPreset("tokyo")),
        circadian: computeCircadianSnapshot(forecast, nowMs),
        barometric: computeBarometricSnapshot(forecast),
        airQuality: classifyUsAqi(25, 8),
        weather: computeEverydayWeatherSnapshot(forecast, Math.floor(nowMs / 1000)),
        focusTimer: breakTimer,
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: true,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
        overlay: "none",
        page: 1,
      });
      const p2Line1 = (p2Frame.textBoxes.find((b) => b.containerName === "p2_body")?.content ?? "").split("\n")[0];
      expect(
        estimateLvglWidthPx(p2Line1),
        `p2_body break 20m Line 1 > 376px (${lang}): "${p2Line1}"`
      ).toBeLessThanOrEqual(376);

      const p2MetaLines = (p2Frame.textBoxes.find((b) => b.containerName === "p2_meta")?.content ?? "").split("\n");
      expect(p2MetaLines.length).toBe(2);
      for (const mLine of p2MetaLines) {
        expect(
          estimateLvglWidthPx(mLine),
          `p2_meta > 164px (${lang}): "${mLine}"`
        ).toBeLessThanOrEqual(164);
      }
    }
  });

  // =========================================================================
  // Pass 5 — Round 4 Hydrogen Final Fixes (F1–F3)
  // =========================================================================

  it("Pass 5 (F1): aligns hudHeaderCard & ja/zh/ko hudDialCue away from pre-v0.7.0 Light/Daylight titles across all 8 languages", () => {
    const forbiddenCardHeaders = /DAYLIGHT|光と集中|日光与专注|햇빛과 집중|\bLICHT\b|LUMIÈRE|LUZ Y|LUCE &/;
    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      expect(t.hudHeaderCard, `Pre-v0.7.0 hudHeaderCard in ${lang}: ${t.hudHeaderCard}`).not.toMatch(forbiddenCardHeaders);
    }
    expect(getStrings("ja").hudDialCue).toBe("環境");
    expect(getStrings("zh").hudDialCue).toBe("环境");
    expect(getStrings("ko").hudDialCue).toBe("환경");
    expect(getStrings("ja").hudDialCue).not.toBe("光");
    expect(getStrings("zh").hudDialCue).not.toBe("光");
    expect(getStrings("ko").hudDialCue).not.toBe("빛");

    // Verify Summary Card header fits <= 560px across all 8 langs x all 8 cities
    const nowMs = Date.UTC(2026, 11, 11, 4, 0, 0);
    const forecast = makeSampleForecast(nowMs);
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const preset of WIDGET_CITY_PRESETS) {
        const frame = buildHudRenderFrame({
          nowMs,
          language: lang,
          location: presetToLocation(findCityPreset(preset.id)),
          circadian: computeCircadianSnapshot(forecast, nowMs),
          barometric: computeBarometricSnapshot(forecast),
          airQuality: classifyUsAqi(25, 8),
          weather: computeEverydayWeatherSnapshot(forecast, Math.floor(nowMs / 1000)),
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
          overlay: "card",
          page: 0,
        });
        const hdr = frame.textBoxes.find((b) => b.containerName === "hdr")?.content ?? "";
        expect(estimateLvglWidthPx(hdr), `Summary Card hdr > 560px (${lang}/${preset.id}): "${hdr}"`).toBeLessThanOrEqual(560);
      }
    }
  });

  it("Pass 5 (F2): guarantees p2_body <= 376px across ALL 8 langs x all presets x all states x all 5 env cues, and card_body <= 404px across ALL 8 langs x 8 weather codes x extremes", () => {
    const estimateStrictLuPx = (line: string): number => {
      let w = 0;
      for (const ch of line) {
        if (/[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) w += 21;
        else if (/[WM@%mw]/.test(ch)) w += 13.5;
        else if (/[il1.,:/'| !()<>~·-]/.test(ch)) w += 6.5;
        else if (/\p{Lu}/u.test(ch)) w += 12;
        else if (ch >= "0" && ch <= "9") w += 11.2;
        else w += 10.5;
      }
      return Math.ceil(w);
    };

    const nowMs = Date.UTC(2026, 11, 11, 4, 0, 0);
    const nowSec = Math.floor(nowMs / 1000);
    const loc = presetToLocation(findCityPreset("tokyo"));

    // 1. Page 2 p2_body <= 376px matrix
    const presets: Array<25 | 50 | 90> = [25, 50, 90];
    const states: Array<{ mode: "focus" | "break"; status: "idle" | "running" | "paused" }> = [
      { mode: "focus", status: "idle" },
      { mode: "focus", status: "running" },
      { mode: "focus", status: "paused" },
      { mode: "break", status: "running" },
    ];
    const envCases = [
      { d3: -3.2, hum: 55, aqi: 20, pm25: 5 }, // baroDrop
      { d3: 0, hum: 28, aqi: 20, pm25: 5 }, // dryAir
      { d3: 0, hum: 55, aqi: 185, pm25: 95 }, // airHigh
      { d3: 0, hum: 55, aqi: 110, pm25: 42 }, // airElevated
      { d3: 0, hum: 55, aqi: 20, pm25: 5 }, // calm
    ];

    for (const lang of SUPPORTED_LANGUAGES) {
      for (const preset of presets) {
        for (const st of states) {
          for (const env of envCases) {
            const forecast = makeSampleForecast(nowMs, {
              humidityPct: env.hum,
              surfacePressureHpa: 1015 + env.d3,
              hourlyTimeSec: Array.from({ length: 18 }, (_, i) => nowSec - (6 - i) * 3600),
              hourlyPressureHpa: Array.from({ length: 18 }, (_, i) => (i < 3 ? 1015 : 1015 + env.d3)),
            });
            const baseTimer = createInitialFocusTimer(preset);
            const timer = {
              ...baseTimer,
              sessionMode: st.mode,
              status: st.status,
              startedAtMs: st.status === "idle" ? null : nowMs,
              endAtMs: st.status === "running" ? nowMs + (st.mode === "break" ? 20 : preset) * 60_000 : null,
              remainingMs: (st.mode === "break" ? 20 : preset) * 60_000,
            };
            const frame = buildHudRenderFrame({
              nowMs,
              language: lang,
              location: loc,
              circadian: computeCircadianSnapshot(forecast, nowMs),
              barometric: computeBarometricSnapshot(forecast),
              airQuality: classifyUsAqi(env.aqi, env.pm25),
              weather: computeEverydayWeatherSnapshot(forecast, nowSec),
              focusTimer: timer,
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
            const lines = (frame.textBoxes.find((b) => b.containerName === "p2_body")?.content ?? "").split("\n");
            for (let idx = 0; idx < lines.length; idx++) {
              const px = Math.max(estimateLvglWidthPx(lines[idx]), estimateStrictLuPx(lines[idx]));
              expect(
                px,
                `p2_body[${idx}] > 376px (${lang}, ${preset}m, ${st.mode}/${st.status}): "${lines[idx]}" (${px}px)`
              ).toBeLessThanOrEqual(376);
            }
          }
        }
      }
    }

    // 2. Summary Card card_body <= 404px matrix across all 8 langs x 8 weather codes x normal & extreme temps x 0/35/100% rain
    const weatherCodes = [0, 2, 3, 45, 51, 61, 71, 95];
    const tempPairs: Array<[number, number, number, number]> = [
      [14, 12, 17, 8],
      [-28, -39, -22, -35],
    ];
    const rainStates = [0, 35, 100];

    for (const lang of SUPPORTED_LANGUAGES) {
      for (const wCode of weatherCodes) {
        for (const [tempC, feelsC, maxC, minC] of tempPairs) {
          for (const rainPct of rainStates) {
            const forecast = makeSampleForecast(nowMs, {
              temperatureC: tempC,
              apparentTemperatureC: feelsC,
              weatherCode: wCode,
              humidityPct: 98,
              precipitationProbPct: rainPct,
              hourlyPrecipProbPct: Array.from({ length: 23 }, () => rainPct),
              dailyTempMaxC: [maxC, maxC],
              dailyTempMinC: [minC, minC],
            });
            const frame = buildHudRenderFrame({
              nowMs,
              language: lang,
              location: loc,
              circadian: computeCircadianSnapshot(forecast, nowMs),
              barometric: computeBarometricSnapshot(forecast),
              airQuality: classifyUsAqi(185, 95),
              weather: computeEverydayWeatherSnapshot(forecast, nowSec),
              focusTimer: createInitialFocusTimer(90),
              checkInStore: createInitialCheckInStore(),
              waterGoalCups: 8,
              breathe60: createInactiveBreathe60(),
              postureCue: createInitialPostureCueState(),
              imuActive: false,
              isWearing: true,
              fetchedAtMs: nowMs,
              isOffline: false,
              statusBanner: "",
              overlay: "card",
              page: 0,
            });
            const lines = (frame.textBoxes.find((b) => b.containerName === "card_body")?.content ?? "").split("\n");
            for (let idx = 0; idx < lines.length; idx++) {
              const px = Math.max(estimateLvglWidthPx(lines[idx]), estimateStrictLuPx(lines[idx]));
              expect(
                px,
                `card_body[${idx}] > 404px (${lang}, wCode=${wCode}, ${tempC}/${feelsC}, rain=${rainPct}%): "${lines[idx]}" (${px}px)`
              ).toBeLessThanOrEqual(404);
            }
          }
        }
      }
    }
  });

  // =========================================================================
  // Pass 6 — Ultra-Surgical All-Container Width Regression Gates (bd_rows, bd_cue, eye_text, br_text)
  // =========================================================================

  it("Pass 6 (F1, F2): guarantees bd_rows <= 266px, bd_cue <= 548px, eye_text <= 282px (<= 5 lines), and br_text <= 376px across ALL 8 languages & extremes", () => {
    const estimateStrictLuPx = (line: string): number => {
      let w = 0;
      for (const ch of line) {
        if (/[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) w += 21;
        else if (/[WM@%mw]/.test(ch)) w += 13.5;
        else if (/[il1.,:/'| !()<>~·-]/.test(ch)) w += 6.5;
        else if (/\p{Lu}/u.test(ch)) w += 12;
        else if (ch >= "0" && ch <= "9") w += 11.2;
        else w += 10.5;
      }
      return Math.ceil(w);
    };

    const nowMs = Date.UTC(2026, 11, 11, 14, 0, 0); // 23:00 JST (double-digit wide hour labels 23:00/02:00/05:00/08:00)
    const nowSec = Math.floor(nowMs / 1000);
    const loc = presetToLocation(findCityPreset("tokyo"));
    const weatherCodes = [0, 2, 3, 45, 51, 61, 71, 95];
    const temps = [24, -28];
    const rainPcts = [0, 35, 100];

    for (const lang of SUPPORTED_LANGUAGES) {
      // 1. 12h Detail: bd_rows <= 266px & bd_cue <= 548px
      for (const wCode of weatherCodes) {
        for (const tempC of temps) {
          for (const rainPct of rainPcts) {
            const forecast = makeSampleForecast(nowMs, {
              temperatureC: tempC,
              apparentTemperatureC: tempC - 4,
              weatherCode: wCode,
              precipitationProbPct: rainPct,
              hourlyTemperatureC: Array.from({ length: 23 }, () => tempC),
              hourlyWeatherCode: Array.from({ length: 23 }, () => wCode),
              hourlyPrecipProbPct: Array.from({ length: 23 }, () => rainPct),
              dailyTempMaxC: [tempC, tempC],
              dailyTempMinC: [tempC - 10, tempC - 10],
            });
            const frame = buildHudRenderFrame({
              nowMs,
              language: lang,
              location: loc,
              circadian: computeCircadianSnapshot(forecast, nowMs),
              barometric: computeBarometricSnapshot(forecast),
              airQuality: classifyUsAqi(185, 95),
              weather: computeEverydayWeatherSnapshot(forecast, nowSec),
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
              overlay: "baroDetail",
              page: 0,
            });
            const bdRows = (frame.textBoxes.find((b) => b.containerName === "bd_rows")?.content ?? "").split("\n");
            expect(bdRows.length).toBe(4);
            for (const row of bdRows) {
              const px = Math.max(estimateLvglWidthPx(row), estimateStrictLuPx(row));
              expect(px, `bd_rows > 266px (${lang}, wCode=${wCode}, ${tempC}°, ${rainPct}%): "${row}" (${px}px)`).toBeLessThanOrEqual(266);
            }
            const bdCue = (frame.textBoxes.find((b) => b.containerName === "bd_cue")?.content ?? "").split("\n");
            for (const line of bdCue) {
              const px = Math.max(estimateLvglWidthPx(line), estimateStrictLuPx(line));
              expect(px, `bd_cue > 548px (${lang}): "${line}" (${px}px)`).toBeLessThanOrEqual(548);
            }
          }
        }
      }

      // 2. Eye-Rest Overlay: eye_text <= 282px & <= 5 lines
      const eyeFrame = buildHudRenderFrame({
        nowMs,
        language: lang,
        location: loc,
        circadian: null,
        barometric: null,
        airQuality: null,
        weather: null,
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: {
          ...createInitialPostureCueState(),
          phase: "resting" as const,
          restStartedAtMs: nowMs,
          restDurationMs: 20_000,
        },
        imuActive: true,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
        overlay: "eyeRest",
        page: 1,
      });
      const eyeLines = (eyeFrame.textBoxes.find((b) => b.containerName === "eye_text")?.content ?? "").split("\n");
      expect(eyeLines.length, `eye_text > 5 lines (${lang})`).toBeLessThanOrEqual(5);
      for (const line of eyeLines) {
        const px = Math.max(estimateLvglWidthPx(line), estimateStrictLuPx(line));
        expect(px, `eye_text > 282px (${lang}): "${line}" (${px}px)`).toBeLessThanOrEqual(282);
      }

      // 3. Page 3 Breathing: br_text <= 376px across idle/inhale/hold/exhale/paused/completed
      const started = startBreathe60(nowMs);
      const breatheCases = [
        { state: createInactiveBreathe60(), tMs: nowMs },
        { state: started, tMs: nowMs + 1_000 }, // inhale
        { state: started, tMs: nowMs + 5_000 }, // hold
        { state: started, tMs: nowMs + 10_000 }, // exhale
        { state: { ...started, status: "paused" as const, remainingMs: 42_000 }, tMs: nowMs + 18_000 },
        { state: { ...started, status: "completed" as const, remainingMs: 0 }, tMs: nowMs + 60_000 },
      ];
      for (const bc of breatheCases) {
        const brFrame = buildHudRenderFrame({
          nowMs: bc.tMs,
          language: lang,
          location: loc,
          circadian: null,
          barometric: null,
          airQuality: null,
          weather: null,
          focusTimer: createInitialFocusTimer(25),
          checkInStore: createInitialCheckInStore(),
          waterGoalCups: 8,
          breathe60: bc.state,
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: nowMs,
          isOffline: false,
          statusBanner: "",
          overlay: "none",
          page: 2,
        });
        const brLines = (brFrame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "").split("\n");
        for (const line of brLines) {
          const px = Math.max(estimateLvglWidthPx(line), estimateStrictLuPx(line));
          expect(px, `br_text > 376px (${lang}, ${bc.state.status}): "${line}" (${px}px)`).toBeLessThanOrEqual(376);
        }
      }
    }
  });
});
