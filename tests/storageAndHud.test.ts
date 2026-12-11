import { describe, expect, it } from "vitest";
import {
  ListContainerProperty,
  ListItemContainerProperty,
  validateEvenHubPageContainer,
} from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { computeCircadianSnapshot } from "../src/circadian";
import {
  adjustWaterCups,
  createInitialCheckInStore,
  createInitialFocusTimer,
  logCaffeineCup,
  setCheckInItem,
  startOrResumeTimer,
} from "../src/focusCheckin";
import { buildHudRenderFrame, sanitizeForGlasses } from "../src/hudFormatter";
import { detectInitialLanguage } from "../src/i18n";
import { buildAirQualityUrl, buildForecastUrl, fetchEnvironmentData } from "../src/openMeteo";
import { createInitialPostureCueState } from "../src/postureCue";
import { computeAirQualitySnapshot, computeBarometricSnapshot } from "../src/pressureAir";
import {
  defaultPreferences,
  loadCheckInStore,
  loadEnvironmentCache,
  loadFocusTimer,
  loadLocation,
  loadPreferences,
  resolveWidgetBridgeLanguage,
  saveCheckInStore,
  saveEnvironmentCache,
  saveFocusTimer,
  saveLocation,
  savePreferences,
  STORAGE_KEYS,
  type StorageLike,
} from "../src/storage";
import type { CachedEnvironmentData, ForecastPayload, HudOverlayMode } from "../src/types";

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function sampleForecast(): ForecastPayload {
  const base = Date.UTC(2026, 11, 7, 15, 0, 0);
  const rise = Math.floor((base + 6.65 * 3600_000) / 1000);
  const set = Math.floor((base + 16.46 * 3600_000) / 1000);
  const nowSec = rise + 3600;
  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 32400,
    timezone: "Asia/Tokyo",
    currentTimeSec: nowSec,
    cloudCoverPct: 62,
    uvIndex: 1.5,
    surfacePressureHpa: 1009.4,
    hourlyTimeSec: [nowSec - 6 * 3600, nowSec - 3 * 3600, nowSec],
    hourlyPressureHpa: [1015.2, 1012.8, 1009.4],
    hourlyCloudCoverPct: [60, 62, 62],
    hourlyUvIndex: [0, 0.5, 1.5],
    dailySunriseSec: [rise - 86400, rise, rise + 86400],
    dailySunsetSec: [set - 86400, set, set + 86400],
  };
}

describe("localStorage persistence & graceful fallback", () => {
  it("persists and restores focus timer, check-in/water/caffeine, location, prefs, and weather cache", () => {
    const store = new MemoryStorage();
    const loc = presetToLocation(findCityPreset("london"));
    expect(saveLocation(loc, store)).toBe(true);
    expect(loadLocation(store)).toEqual(loc);

    const runningTimer = startOrResumeTimer(createInitialFocusTimer(50), 1_796_700_000_000);
    expect(saveFocusTimer(runningTimer, store)).toBe(true);
    const restoredTimer = loadFocusTimer(store);
    expect(restoredTimer.startedAt).toBe(1_796_700_000_000);
    expect(restoredTimer.durationMs).toBe(50 * 60_000);
    expect(restoredTimer.status).toBe("running");
    expect(restoredTimer.sessionMode).toBe("focus");

    let checkIn = createInitialCheckInStore();
    checkIn = setCheckInItem(checkIn, "2026-12-07", "morningDaylight", true);
    checkIn = setCheckInItem(checkIn, "2026-12-08", "focusBlock", true);
    checkIn = adjustWaterCups(checkIn, "2026-12-08", 4);
    checkIn = logCaffeineCup(checkIn, "2026-12-08", true);
    expect(saveCheckInStore(checkIn, store)).toBe(true);
    const restoredCheckIn = loadCheckInStore(Date.UTC(2026, 11, 8, 2, 0, 0), store);
    expect(restoredCheckIn.streak).toBe(2);
    expect(restoredCheckIn.days["2026-12-08"].waterCups).toBe(4);
    expect(restoredCheckIn.days["2026-12-08"].caffeineCups).toBe(1);
    expect(restoredCheckIn.days["2026-12-08"].caffeineAfterCutoffCups).toBe(1);

    const cache: CachedEnvironmentData = {
      locationKey: "51.51,-0.13",
      locationLabel: "London",
      fetchedAtMs: 1_796_700_123_000,
      forecast: sampleForecast(),
      airQuality: { currentTimeSec: 1_796_700_000, usAqi: 42, pm25: 8.6 },
    };
    expect(saveEnvironmentCache(cache, store)).toBe(true);
    expect(loadEnvironmentCache(store)?.fetchedAtMs).toBe(1_796_700_123_000);

    expect(
      savePreferences(
        {
          language: "ja",
          caffeineAnchorMode: "bedtime",
          caffeineBeforeSunsetMinutes: 180,
          targetBedtimeHour: 22,
          activePage: 3,
          viewMode: "card",
          autoPauseOnRemove: false,
          imuPostureCueEnabled: true,
          waterGoalCups: 10,
        },
        store
      )
    ).toBe(true);
    const restoredPrefs = loadPreferences(store);
    expect(restoredPrefs.language).toBe("ja");
    expect(restoredPrefs.viewMode).toBe("card");
    expect(restoredPrefs.activePage).toBe(3);
    expect(restoredPrefs.targetBedtimeHour).toBe(22);
    expect(restoredPrefs.autoPauseOnRemove).toBe(false);
    expect(restoredPrefs.imuPostureCueEnabled).toBe(true);
    expect(restoredPrefs.waterGoalCups).toBe(10);
  });

  it("falls back safely on corrupt JSON or unavailable storage", () => {
    const corrupt = new MemoryStorage();
    corrupt.setItem(STORAGE_KEYS.focusTimer, "{not-valid-json");
    corrupt.setItem(STORAGE_KEYS.location, "123");
    corrupt.setItem(STORAGE_KEYS.envCache, "{}");

    expect(loadFocusTimer(corrupt).status).toBe("idle");
    expect(loadLocation(corrupt).label.length).toBeGreaterThan(0);
    expect(loadEnvironmentCache(corrupt)).toBeNull();

    const throwing: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(saveFocusTimer(createInitialFocusTimer(25), throwing)).toBe(false);
    expect(loadFocusTimer(throwing).presetMinutes).toBe(25);
  });
});

describe("Open-Meteo URL builder & graceful air quality fallback", () => {
  it("builds keyless CORS-simple URLs with past_days=1 and unixtime", () => {
    const fUrl = buildForecastUrl(35.6762, 139.6503);
    const aUrl = buildAirQualityUrl(35.6762, 139.6503);
    expect(fUrl).toContain("https://api.open-meteo.com/v1/forecast?");
    expect(fUrl).toContain("past_days=1");
    expect(fUrl).toContain("surface_pressure");
    expect(aUrl).toContain("https://air-quality-api.open-meteo.com/v1/air-quality?");
    expect(aUrl).toContain("us_aqi");
    expect(aUrl).toContain("pm2_5");
  });

  it("succeeds with forecast even if air quality endpoint fails", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("air-quality-api")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      return new Response(
        JSON.stringify({
          latitude: 35.7,
          longitude: 139.625,
          utc_offset_seconds: 32400,
          timezone: "Asia/Tokyo",
          current: { time: 1796680000, cloud_cover: 45, uv_index: 1.2, surface_pressure: 1011.2 },
          hourly: { time: [1796658400, 1796669200, 1796680000], surface_pressure: [1014.0, 1012.5, 1011.2] },
          daily: { sunrise: [1796679502, 1796765948], sunset: [1796714872, 1796801277] },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    };

    const result = await fetchEnvironmentData(presetToLocation(findCityPreset("tokyo")), mockFetch);
    expect(result.forecast.surfacePressureHpa).toBe(1011.2);
    expect(result.airQuality).toBeNull();
  });
});

describe("Even G2 Optical HUD & SDK 0.0.16 validation across all v0.4.0 modes", () => {
  it("passes validateEvenHubPageContainer and bounds checks on all 4 root pages + BaroDetail/Card/EyeRest", () => {
    const encoder = new TextEncoder();
    const forecast = sampleForecast();
    const nowMs = forecast.currentTimeSec * 1000;
    const circadian = computeCircadianSnapshot(forecast, nowMs);
    const barometric = computeBarometricSnapshot(forecast);
    const airQuality = computeAirQualitySnapshot({
      currentTimeSec: forecast.currentTimeSec,
      usAqi: 42,
      pm25: 8.6,
    });
    const timer = createInitialFocusTimer(25);
    const checkIn = createInitialCheckInStore();
    const location = presetToLocation(findCityPreset("tokyo"));

    const modes: Array<{ overlay: HudOverlayMode; page: 0 | 1 | 2 | 3 }> = [
      { overlay: "none", page: 0 },
      { overlay: "baroDetail", page: 0 },
      { overlay: "none", page: 1 },
      { overlay: "none", page: 2 },
      { overlay: "none", page: 3 },
      { overlay: "card", page: 0 },
      { overlay: "eyeRest", page: 1 },
    ];

    for (const m of modes) {
      const frame = buildHudRenderFrame({
        nowMs,
        language: "en",
        location,
        page: m.page,
        overlay: m.overlay,
        circadian,
        barometric,
        airQuality,
        focusTimer: timer,
        checkInStore: checkIn,
        waterGoalCups: 8,
        breathe60: m.page === 2 ? startBreathe60(nowMs - 2000) : createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
      });

      const listObject = frame.listBoxes.map(
        (lb) =>
          new ListContainerProperty({
            xPosition: lb.xPosition,
            yPosition: lb.yPosition,
            width: lb.width,
            height: lb.height,
            containerID: lb.containerID,
            containerName: lb.containerName,
            zOrderIndex: lb.zOrderIndex,
            isEventCapture: lb.isEventCapture,
            borderWidth: lb.borderWidth,
            borderColor: lb.borderColor,
            borderRadius: lb.borderRadius,
            paddingLength: lb.paddingLength,
            itemContainer: new ListItemContainerProperty({
              itemCount: lb.itemNames.length,
              itemWidth: lb.itemWidth,
              isItemSelectBorderEn: lb.isItemSelectBorderEn,
              itemName: lb.itemNames,
            }),
          })
      );

      const validation = validateEvenHubPageContainer({
        textObject: frame.textBoxes,
        imageObject: frame.imageBoxes.length > 0 ? frame.imageBoxes : undefined,
        listObject: listObject.length > 0 ? listObject : undefined,
        menuObject: { menuItems: frame.menuItems },
      });
      expect(validation.valid, `Invalid container for ${m.overlay}:${m.page}`).toBe(true);

      // Exactly one event-capture container across textBoxes + listBoxes
      const captureCount =
        frame.textBoxes.filter((b) => b.isEventCapture === 1).length +
        frame.listBoxes.filter((b) => b.isEventCapture === 1).length;
      expect(captureCount).toBe(1);

      // Image containers strictly within SDK 20..288 x 20..144
      for (const img of frame.imageBoxes) {
        expect(img.width).toBeGreaterThanOrEqual(20);
        expect(img.width).toBeLessThanOrEqual(288);
        expect(img.height).toBeGreaterThanOrEqual(20);
        expect(img.height).toBeLessThanOrEqual(144);
      }

      for (const box of frame.textBoxes) {
        expect(encoder.encode(box.content).length).toBeLessThanOrEqual(900);
        expect(box.content).not.toContain("µ");
        expect(box.content).not.toContain("`");
      }

      for (const lb of frame.listBoxes) {
        expect(lb.itemNames.length).toBe(6);
        for (const row of lb.itemNames) {
          expect(encoder.encode(row).length).toBeLessThanOrEqual(60);
        }
      }
    }

    expect(sanitizeForGlasses("12.4 µg/m³ `test` — ok")).toBe("12.4 ug/m3 test - ok");
  });

  it("v0.6.1: detects initial language via navigator.languages -> navigator.language -> Intl and bridges auto vs manual cleanly", () => {
    // Ordered navigator.languages priority
    expect(detectInitialLanguage(["pt-BR", "ja-JP", "en-US"], "en-US", "en-US")).toBe("ja");
    expect(detectInitialLanguage(["zh-Hant-TW", "en-US"], "en-US", "en-US")).toBe("zh");
    expect(detectInitialLanguage(["es-419"], "en-US", "en-US")).toBe("es");
    // Falls through to navLanguage when navLanguages has no supported entries
    expect(detectInitialLanguage(["pt-BR", "sv-SE"], "de-AT", "en-US")).toBe("de");
    // Falls through to Intl locale when both navigator hints are unsupported
    expect(detectInitialLanguage(["pt-BR"], "nl-NL", "ko-KR")).toBe("ko");
    // Falls back to "en" when nothing matches
    expect(detectInitialLanguage(["pt-BR"], "nl-NL", "sv-SE")).toBe("en");

    // Bridge language resolution protects iOS WKWebView from locking "en"
    expect(resolveWidgetBridgeLanguage({ language: "en", languageMode: "auto" })).toBe("auto");
    expect(resolveWidgetBridgeLanguage({ language: "en", languageMode: undefined })).toBe("auto");
    expect(resolveWidgetBridgeLanguage({ language: "en", languageMode: "manual" })).toBe("en");
    expect(resolveWidgetBridgeLanguage({ language: "ja", languageMode: "auto" })).toBe("ja");
    expect(resolveWidgetBridgeLanguage({ language: "fr", languageMode: "manual" })).toBe("fr");

    // Storage round-trip: "auto" in edc_language never corrupts companion UI language
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEYS.language, "auto");
    const loadedFromAuto = loadPreferences(storage);
    expect(["en", "ja", "zh", "ko", "de", "fr", "es", "it"]).toContain(loadedFromAuto.language);
    expect(loadedFromAuto.languageMode).toBe("auto");

    savePreferences({ ...defaultPreferences(), language: "en", languageMode: "manual" }, storage);
    const loadedManualEn = loadPreferences(storage);
    expect(loadedManualEn.language).toBe("en");
    expect(loadedManualEn.languageMode).toBe("manual");
    expect(resolveWidgetBridgeLanguage(loadedManualEn)).toBe("en");

    // Legacy v0.6.0 -> v0.6.1 upgrade policy (all 3 explicit cases):
    // 1. Legacy v0.6.0 { language: "en" } with NO languageMode -> loads "auto" -> bridges "auto"
    const legacyEnStorage = new MemoryStorage();
    legacyEnStorage.setItem(STORAGE_KEYS.language, "en");
    legacyEnStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify({ language: "en", waterGoalCups: 8 }));
    const migratedEn = loadPreferences(legacyEnStorage);
    expect(migratedEn.language).toBe("en");
    expect(migratedEn.languageMode).toBe("auto");
    expect(resolveWidgetBridgeLanguage(migratedEn)).toBe("auto");

    // 2. Legacy v0.6.0 { language: "ja" } with NO languageMode -> loads "ja" -> bridges "ja"
    const legacyJaStorage = new MemoryStorage();
    legacyJaStorage.setItem(STORAGE_KEYS.language, "ja");
    legacyJaStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify({ language: "ja", waterGoalCups: 8 }));
    const migratedJa = loadPreferences(legacyJaStorage);
    expect(migratedJa.language).toBe("ja");
    expect(resolveWidgetBridgeLanguage(migratedJa)).toBe("ja");

    // 3. v0.6.1 explicit English (language: "en", languageMode: "manual") -> reloads "manual" -> bridges "en"
    const manualEnStorage = new MemoryStorage();
    savePreferences({ ...defaultPreferences(), language: "en", languageMode: "manual" }, manualEnStorage);
    const reloadedManualEn = loadPreferences(manualEnStorage);
    expect(reloadedManualEn.language).toBe("en");
    expect(reloadedManualEn.languageMode).toBe("manual");
    expect(resolveWidgetBridgeLanguage(reloadedManualEn)).toBe("en");
  });
});
