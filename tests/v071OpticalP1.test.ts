import { describe, expect, it, vi } from "vitest";
import {
  ImageContainerProperty,
  ImageRawDataUpdateResult,
  MenuContainerProperty,
  MenuItemProperty,
  StartUpPageCreateResult,
  TextContainerProperty,
  validateEvenHubPageContainer,
  type EvenAppBridge,
} from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { computeCircadianSnapshot } from "../src/circadian";
import { createInitialCheckInStore, createInitialFocusTimer } from "../src/focusCheckin";
import { drawOpticalGraphic, quantizeCanvasTo4Bit, type OpticalGraphicSpec } from "../src/g2Canvas";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame, type HudRenderFrame } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState } from "../src/postureCue";
import {
  classifyUsAqi,
  computeBarometricSnapshot,
  computeEverydayWeatherSnapshot,
} from "../src/pressureAir";
import type { ForecastPayload, LanguageCode } from "../src/types";

function estimateLvglWidthPx(line: string): number {
  let w = 0;
  for (const ch of line) {
    if (/[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch)) {
      w += 21;
    } else if (/[WM@%mw]/.test(ch)) {
      w += 13.5;
    } else if (/[il1.,:/'| !()<>~·-]/.test(ch)) {
      w += 6.5;
    } else if (/\p{Lu}/u.test(ch)) {
      w += 12;
    } else if (ch >= "0" && ch <= "9") {
      w += 11.2;
    } else {
      w += 10.5;
    }
  }
  return Math.ceil(w);
}

function makeForecast(nowMs: number, overrides: Partial<ForecastPayload> = {}): ForecastPayload {
  const nowSec = Math.floor(nowMs / 1000);
  const riseSec = Math.floor(Date.UTC(2026, 11, 10, 21, 40, 0) / 1000); // 06:40 JST
  const setSec = Math.floor(Date.UTC(2026, 11, 11, 7, 28, 0) / 1000); // 16:28 JST
  const hourlyTimeSec = Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600);
  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 9 * 3600,
    timezone: "Asia/Tokyo",
    currentTimeSec: nowSec,
    cloudCoverPct: 35,
    uvIndex: 2.0,
    surfacePressureHpa: 1019.0,
    temperatureC: 9,
    apparentTemperatureC: 8,
    humidityPct: 94,
    weatherCode: 2,
    windSpeedKmh: 5,
    precipitationProbPct: 4,
    hourlyTimeSec,
    hourlyPressureHpa: hourlyTimeSec.map(() => 1019.0),
    hourlyCloudCoverPct: hourlyTimeSec.map(() => 35),
    hourlyUvIndex: hourlyTimeSec.map(() => 2.0),
    hourlyTemperatureC: hourlyTimeSec.map((_, i) => 8 + (i % 6)),
    hourlyHumidityPct: hourlyTimeSec.map(() => 94),
    hourlyPrecipProbPct: hourlyTimeSec.map(() => 4),
    hourlyWeatherCode: hourlyTimeSec.map(() => 2),
    hourlyWindSpeedKmh: hourlyTimeSec.map(() => 5),
    dailySunriseSec: [riseSec - 86400, riseSec, riseSec + 86400],
    dailySunsetSec: [setSec - 86400, setSec, setSec + 86400],
    dailyTempMaxC: [14, 14, 15],
    dailyTempMinC: [7, 7, 6],
    dailyUvIndexMax: [3, 3, 3],
    dailyPrecipProbMaxPct: [10, 4, 10],
    ...overrides,
  };
}

interface RecordedDraw {
  ops: string[];
  fonts: string[];
  texts: string[];
  roundRects: Array<[number, number, number, number]>;
}

function recordOpticalGraphic(spec: OpticalGraphicSpec): RecordedDraw {
  const ops: string[] = [];
  const fonts: string[] = [];
  const texts: string[] = [];
  const roundRects: Array<[number, number, number, number]> = [];
  let currentFont = "bold 14px sans-serif";

  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    textAlign: "left",
    textBaseline: "alphabetic",
    get font() {
      return currentFont;
    },
    set font(v: string) {
      currentFont = v;
      fonts.push(v);
    },
    fillRect(x: number, y: number, w: number, h: number) {
      ops.push(`fillRect(${x},${y},${w},${h})`);
    },
    beginPath() {},
    closePath() {},
    moveTo(x: number, y: number) {
      ops.push(`M(${x.toFixed(1)},${y.toFixed(1)})`);
    },
    lineTo(x: number, y: number) {
      ops.push(`L(${x.toFixed(1)},${y.toFixed(1)})`);
    },
    arc() {},
    roundRect(x: number, y: number, w: number, h: number) {
      roundRects.push([x, y, w, h]);
      ops.push(`RR(${x.toFixed(1)},${y.toFixed(1)},${w.toFixed(1)},${h.toFixed(1)})`);
    },
    stroke() {},
    fill() {},
    setLineDash() {},
    measureText(text: string) {
      const m = /(\d+(?:\.\d+)?)px/.exec(currentFont);
      const px = m ? Number(m[1]) : 14;
      let width = 0;
      for (const ch of text) {
        width += /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/.test(ch) ? px * 1.02 : px * 0.58;
      }
      return { width };
    },
    fillText(text: string) {
      texts.push(text);
    },
  } as unknown as CanvasRenderingContext2D;

  drawOpticalGraphic(ctx, spec);
  return { ops, fonts, texts, roundRects };
}

function validateSdkFrame(frame: HudRenderFrame): { valid: boolean; reason?: string } {
  const params = {
    containerTotalNum: frame.containerTotalNum,
    textObject: frame.textBoxes.map(
      (b) =>
        new TextContainerProperty({
          xPosition: b.xPosition,
          yPosition: b.yPosition,
          width: b.width,
          height: b.height,
          containerID: b.containerID,
          containerName: b.containerName,
          zOrderIndex: b.zOrderIndex,
          content: b.content,
          textColor: b.textColor,
          isEventCapture: b.isEventCapture,
          borderWidth: b.borderWidth,
          borderColor: b.borderColor,
          borderRadius: b.borderRadius,
          paddingLength: b.paddingLength,
        })
    ),
    imageObject: frame.imageBoxes.map(
      (img) =>
        new ImageContainerProperty({
          xPosition: img.xPosition,
          yPosition: img.yPosition,
          width: img.width,
          height: img.height,
          containerID: img.containerID,
          containerName: img.containerName,
          zOrderIndex: img.zOrderIndex,
        })
    ),
    menuObject: new MenuContainerProperty({
      menuItems: frame.menuItems.map(
        (m) => new MenuItemProperty({ itemID: m.itemID, itemName: m.itemName })
      ),
    }),
  };
  const res = validateEvenHubPageContainer(params);
  return { valid: res.valid, reason: res.valid ? undefined : JSON.stringify(res) };
}

describe("v0.7.1 — Restored v0.5.1 Borderless Dual-Canvas Refined Optical Hairline on G2 Page 1/4", () => {
  it("restores exact v0.5.1 hardware-proven 6-container Dual-Canvas coordinates, borderWidth=0, zero p1_body box, isEventCapture singleton, and valid EvenHub SDK schema", () => {
    const nowMs = Date.UTC(2026, 11, 11, 5, 15, 5); // 14:15:05 JST (mid-minute) // 14:15 JST daytime
    const forecast = makeForecast(nowMs);
    const frame = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: presetToLocation(findCityPreset("tokyo")),
      page: 0,
      overlay: "none",
      circadian: computeCircadianSnapshot(forecast, nowMs),
      barometric: computeBarometricSnapshot(forecast),
      airQuality: classifyUsAqi(35, 10),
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
    });

    // Exact 6 containers: 3 TextContainers + 3 ImageContainers
    expect(frame.containerTotalNum).toBe(6);
    expect(frame.textBoxes).toHaveLength(3);
    expect(frame.imageBoxes).toHaveLength(3);
    expect(frame.listBoxes).toHaveLength(0);

    // ZERO boxed 6-line p1_body LVGL text wall
    expect(frame.textBoxes.find((b) => b.containerName === "p1_body")).toBeUndefined();

    // Exact v0.5.1 hardware-verified coordinates & IDs
    const hdr = frame.textBoxes.find((b) => b.containerName === "hdr")!;
    const p1Arc = frame.imageBoxes.find((b) => b.containerName === "p1_arc")!;
    const p1Hero = frame.imageBoxes.find((b) => b.containerName === "p1_hero")!;
    const p1Pill = frame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")!;
    const p1Sub = frame.textBoxes.find((b) => b.containerName === "p1_sub")!;
    const foot = frame.textBoxes.find((b) => b.containerName === "foot")!;

    expect(hdr).toMatchObject({ containerID: 1, xPosition: 0, yPosition: 0, width: 576, height: 34, isEventCapture: 0 });
    expect(hdr.content).toContain("1/4 今日の環境");
    expect(p1Arc).toMatchObject({ containerID: 2, xPosition: 0, yPosition: 40, width: 288, height: 144 });
    expect(p1Hero).toMatchObject({ containerID: 3, xPosition: 298, yPosition: 40, width: 278, height: 84 });
    expect(p1Pill).toMatchObject({ containerID: 4, xPosition: 298, yPosition: 132, width: 278, height: 104 });
    expect(p1Sub).toMatchObject({
      containerID: 5,
      xPosition: 0,
      yPosition: 188,
      width: 288,
      height: 58,
      borderWidth: 0,
      isEventCapture: 0,
    });
    expect(foot).toMatchObject({ containerID: 6, xPosition: 0, yPosition: 252, width: 576, height: 34, isEventCapture: 1 });

    // Singleton isEventCapture === 1
    const captureCount = frame.textBoxes.filter((b) => b.isEventCapture === 1).length;
    expect(captureCount).toBe(1);

    // Passes official EvenHub SDK container validator
    const validation = validateSdkFrame(frame);
    expect(validation.valid, validation.reason).toBe(true);

    // Borderless Refined Optical Hairline draw verification: top hairline + 3px left accent bar, ZERO 4-sided outer box
    const heroRec = recordOpticalGraphic(p1Hero.graphic);
    expect(heroRec.ops).toContain("M(0.0,0.5)");
    expect(heroRec.ops).toContain("L(278.0,0.5)");
    expect(heroRec.ops).toContain("fillRect(0,2,3,80)");
    expect(heroRec.ops.some((op) => op.startsWith("RR(0.5,0.5,"))).toBe(false);

    const pillRec = recordOpticalGraphic(p1Pill.graphic);
    expect(pillRec.ops).toContain("M(0.0,0.5)");
    expect(pillRec.ops).toContain("L(278.0,0.5)");
    expect(pillRec.ops).toContain("fillRect(0,2,3,100)");
    expect(pillRec.ops.some((op) => op.startsWith("RR(0.5,0.5,"))).toBe(false);
  });

  it("enforces >=14px bold canvas floor, p1_sub <= 2 lines & <= 276px, zero AQI/PM2.5, zero Dry contradiction, zero duplicate air cue, and inverted pills across all 8 languages x extreme scenarios", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const scenarios = [
      {
        name: "daytime-calm",
        nowMs: Date.UTC(2026, 11, 11, 5, 15, 0), // 14:15 JST
        tempC: 14,
        feelsC: 12,
        maxC: 17,
        minC: 8,
        rainPct: 4,
        hum: 94,
        wCode: 2,
        aqi: 25,
        pm25: 8,
        d3: 0.0,
      },
      {
        name: "extreme-cold-rain-baro-drop-high-air",
        nowMs: Date.UTC(2026, 11, 11, 15, 45, 0), // 00:45 JST night
        tempC: -12,
        feelsC: -18,
        maxC: -5,
        minC: -19,
        rainPct: 100,
        hum: 98,
        wCode: 95, // STORM (long strings in DE/FR/ES/IT)
        aqi: 185,
        pm25: 95,
        d3: -3.4,
      },
      {
        name: "morning-dry-fog-elevated-air",
        nowMs: Date.UTC(2026, 11, 10, 22, 30, 0), // 07:30 JST morning light
        tempC: 6,
        feelsC: 3,
        maxC: 13,
        minC: 2,
        rainPct: 15,
        hum: 28,
        wCode: 45, // FOG (Brouillard in FR)
        aqi: 115,
        pm25: 44,
        d3: -1.8,
      },
    ];

    for (const lang of SUPPORTED_LANGUAGES as readonly LanguageCode[]) {
      const t = getStrings(lang);
      for (const sc of scenarios) {
        const nowSec = Math.floor(sc.nowMs / 1000);
        const hourlyTimeSec = Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600);
        const forecast = makeForecast(sc.nowMs, {
          currentTimeSec: nowSec,
          temperatureC: sc.tempC,
          apparentTemperatureC: sc.feelsC,
          humidityPct: sc.hum,
          weatherCode: sc.wCode,
          precipitationProbPct: sc.rainPct,
          surfacePressureHpa: 1015 + sc.d3,
          hourlyTimeSec,
          hourlyPressureHpa: hourlyTimeSec.map((_, i) => (i < 4 ? 1015 : 1015 + sc.d3)),
          hourlyPrecipProbPct: hourlyTimeSec.map(() => sc.rainPct),
          hourlyWeatherCode: hourlyTimeSec.map(() => sc.wCode),
          dailyTempMaxC: [sc.maxC, sc.maxC, sc.maxC],
          dailyTempMinC: [sc.minC, sc.minC, sc.minC],
        });

        const frame = buildHudRenderFrame({
          nowMs: sc.nowMs,
          language: lang,
          location: loc,
          page: 0,
          overlay: "none",
          circadian: computeCircadianSnapshot(forecast, sc.nowMs),
          barometric: computeBarometricSnapshot(forecast),
          airQuality: classifyUsAqi(sc.aqi, sc.pm25),
          weather: computeEverydayWeatherSnapshot(forecast, nowSec),
          focusTimer: createInitialFocusTimer(25),
          checkInStore: createInitialCheckInStore(),
          waterGoalCups: 8,
          breathe60: createInactiveBreathe60(),
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: sc.nowMs,
          isOffline: false,
          statusBanner: "",
        });

        // SDK valid for all 8 languages
        expect(validateSdkFrame(frame).valid).toBe(true);

        // p1_sub strictly <= 2 lines, every line <= 276px, zero "UV" jargon in JA
        const p1Sub = frame.textBoxes.find((b) => b.containerName === "p1_sub")!;
        expect(p1Sub.borderWidth).toBe(0);
        const subLines = p1Sub.content.split("\n");
        expect(subLines.length).toBeLessThanOrEqual(2);
        for (const line of subLines) {
          expect(
            estimateLvglWidthPx(line),
            `p1_sub > 276px (${lang}/${sc.name}): "${line}"`
          ).toBeLessThanOrEqual(276);
          if (lang === "ja") {
            expect(line).not.toMatch(/\bUV\b/i);
          }
        }

        // Check all 3 canvases: >=14px bold floor + zero AQI/PM2.5
        for (const box of frame.imageBoxes) {
          const rec = recordOpticalGraphic(box.graphic);
          for (const f of rec.fonts) {
            const m = /(\d+(?:\.\d+)?)px/.exec(f);
            expect(m, `Unparseable font (${lang}/${box.containerName}): ${f}`).not.toBeNull();
            expect(Number(m![1]), `Font < 14px (${lang}/${box.containerName}): ${f}`).toBeGreaterThanOrEqual(14);
            expect(f.toLowerCase(), `Non-bold font (${lang}/${box.containerName}): ${f}`).toContain("bold");
          }
          for (const txt of rec.texts) {
            expect(txt, `Forbidden AQI/PM2.5 jargon (${lang}/${box.containerName}): "${txt}"`).not.toMatch(
              /\bAQI\b|PM2\.5/i
            );
          }
        }

        // Check hero rain has zero Dry contradiction and renders inverted pill when umbrellaNeeded
        const heroBox = frame.imageBoxes.find((b) => b.containerName === "p1_hero")!;
        const heroRec = recordOpticalGraphic(heroBox.graphic);
        if (heroBox.graphic.kind === "weatherHero") {
          expect(heroBox.graphic.rainText).not.toMatch(/\b(Dry|Sec|Seco|Trocken|Asc\.)\b/);
          if (sc.rainPct >= 30) {
            expect(heroBox.graphic.umbrellaBadge).toBe(t.hudUmbrellaPill);
            expect(heroRec.roundRects.length).toBeGreaterThanOrEqual(1);
          } else {
            expect(heroBox.graphic.umbrellaBadge).toBeUndefined();
          }
        }

        // Check baroAirCuePanel: inverted pills on baro drop + elevated/high air, ZERO duplicate air cue
        const pillBox = frame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")!;
        const pillRec = recordOpticalGraphic(pillBox.graphic);
        if (pillBox.graphic.kind === "baroAirCuePanel") {
          expect(pillBox.graphic.cueText).not.toBe(t.hudActionAirHigh);
          expect(pillBox.graphic.cueText).not.toBe(t.hudActionAirElevated);
          if (sc.name === "extreme-cold-rain-baro-drop-high-air") {
            expect(pillBox.graphic.baroAlert).toBe("alert");
            expect(pillBox.graphic.airAlert).toBe("high");
            // Both pressure alert pill and air mask pill drawn
            expect(pillRec.roundRects.length).toBe(2);
          }
        }
      }
    }
  });

  it("quantizes canvas pixels to strict 4-bit monochrome grayscale (non_gray_pixels === 0)", () => {
    const w = 16;
    const h = 8;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      data[i * 4] = (i * 19) % 256;
      data[i * 4 + 1] = (i * 73) % 256;
      data[i * 4 + 2] = (i * 137) % 256;
      data[i * 4 + 3] = 255;
    }
    const imgData = { data, width: w, height: h };
    const fakeCtx = {
      getImageData: () => imgData,
      putImageData: () => {},
    } as unknown as CanvasRenderingContext2D;

    quantizeCanvasTo4Bit(fakeCtx, w, h);

    let nonGrayPixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (r !== g || g !== b) nonGrayPixels++;
      expect(r % 17).toBe(0);
      expect(a).toBe(255);
    }
    expect(nonGrayPixels).toBe(0);
  });

  it("deduplicates idle Page 1/4 PNG uploads and cleanly re-uploads all 3 canvases across Page 1 <-> 12h Detail / Pages 2-4 / Card / Eye-Rest transitions", async () => {
    const uploaded: Array<{ id: number; name: string }> = [];
    const mockBridge = {
      createStartUpPageContainer: vi.fn().mockResolvedValue(StartUpPageCreateResult.success),
      rebuildPageContainer: vi.fn().mockResolvedValue(true),
      textContainerUpgrade: vi.fn().mockResolvedValue(true),
      updateImageRawData: vi.fn().mockImplementation(async (req: { containerID: number; containerName: string }) => {
        uploaded.push({ id: req.containerID, name: req.containerName });
        return ImageRawDataUpdateResult.success;
      }),
      onEvenHubEvent: vi.fn(),
      onDeviceStatusChanged: vi.fn(),
      onLaunchSource: vi.fn(),
      imuControl: vi.fn().mockResolvedValue(true),
      shutDownPageContainer: vi.fn().mockResolvedValue(true),
    } as unknown as EvenAppBridge;

    const controller = new EvenHudController({
      onNextPage: () => {},
      onPrevPage: () => {},
      onTap: () => {},
      onDoubleTap: () => {},
      onLongPress: () => {},
      onLongPressRelease: () => {},
      onMenuAction: () => {},
      onForegroundEnter: () => {},
      onWearingChange: () => {},
      onLaunchSource: () => {},
      onImuSample: () => {},
      onLog: () => {},
      onBridgeStatusChange: () => {},
    });
    controller.attachBridge(mockBridge);

    const nowMs = Date.UTC(2026, 11, 11, 5, 15, 5); // 14:15:05 JST (mid-minute)
    const forecast = makeForecast(nowMs);
    const makeFrame = (page: 0 | 1 | 2 | 3, overlay: "none" | "baroDetail" | "card" | "eyeRest", tickMs = nowMs) => {
      const f = buildHudRenderFrame({
        nowMs: tickMs,
        language: "ja",
        location: presetToLocation(findCityPreset("tokyo")),
        page,
        overlay,
        circadian: computeCircadianSnapshot(forecast, tickMs),
        barometric: computeBarometricSnapshot(forecast),
        airQuality: classifyUsAqi(35, 10),
        weather: computeEverydayWeatherSnapshot(forecast, Math.floor(tickMs / 1000)),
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
      });
      // Stub produceBytes in Node vitest (no DOM canvas) so ImageTransferQueue exercises real dedup & upload
      for (const box of f.imageBoxes) {
        box.produceBytes = async () => [0x89, 0x50, 0x4e, 0x47, box.containerID];
      }
      return f;
    };

    const flush = async () => {
      await new Promise((r) => setTimeout(r, 40));
    };

    // 1. Initial Page 1/4 render uploads all 3 tiles once
    controller.render(makeFrame(0, "none", nowMs));
    await flush();
    expect(uploaded.map((u) => u.name)).toEqual(["p1_arc", "p1_hero", "p1_baro_pill"]);

    // 2. Idle tick (+5s): zero redundant PNG re-uploads
    uploaded.length = 0;
    controller.render(makeFrame(0, "none", nowMs + 5_000));
    await flush();
    expect(uploaded).toHaveLength(0);

    // 3. Tap to 12h Detail -> return to Page 1/4 -> must re-upload all 3 Page 1 tiles
    controller.render(makeFrame(0, "baroDetail", nowMs + 6_000));
    await flush();
    uploaded.length = 0;
    controller.render(makeFrame(0, "none", nowMs + 7_000));
    await flush();
    expect(uploaded.map((u) => u.name)).toEqual(["p1_arc", "p1_hero", "p1_baro_pill"]);

    // 4. Cycle Page 2 -> Page 3 -> Page 4 -> Card -> Eye-Rest -> Page 1/4
    for (const [pg, ov] of [
      [1, "none"],
      [2, "none"],
      [3, "none"],
      [0, "card"],
      [0, "eyeRest"],
    ] as const) {
      controller.render(makeFrame(pg, ov, nowMs + 8_000));
      await flush();
    }
    uploaded.length = 0;
    controller.render(makeFrame(0, "none", nowMs + 9_000));
    await flush();
    expect(uploaded.map((u) => u.name)).toEqual(["p1_arc", "p1_hero", "p1_baro_pill"]);
  });

  it("Pass 2 (P1-1, P1-2, P1-3, P2-1..P2-6): enforces cross-surface air parity, zero umbrella cue duplication, DROP_ALERT priority, clean DE/JA/KO/IT/ES copy, and all LVGL width budgets across all 8 languages", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const dayMs = Date.UTC(2026, 11, 11, 4, 30, 0); // 13:30 JST daytime
    const nowSec = Math.floor(dayMs / 1000);

    const umbrellaWordRe = /umbrella|schirm|parapluie|paraguas|ombrello|傘|伞|우산/i;
    const maskWordRe = /mask|マスク|口罩|마스크|masque|mascarilla|mascherina/i;

    for (const lang of SUPPORTED_LANGUAGES as readonly LanguageCode[]) {
      const t = getStrings(lang);

      // P1-1: 1:1 base-word parity between hudAirShortVerdict (G2 P1) and airVerdict (12h Detail / Summary Card / Mobile)
      const verdicts = ["CLEAN", "FAIR", "ELEVATED", "HIGH", "UNAVAILABLE"] as const;
      const seenBaseWords = new Set<string>();
      for (const v of verdicts) {
        const baseFromFull = t.airVerdict[v].replace(/\s*\([^)]*\)\s*$/, "").trim();
        expect(
          t.hudAirShortVerdict[v],
          `Cross-surface air label mismatch (${lang}/${v}): hudAirShortVerdict="${t.hudAirShortVerdict[v]}" vs airVerdict base="${baseFromFull}"`
        ).toBe(baseFromFull);
        if (v !== "UNAVAILABLE") {
          expect(seenBaseWords.has(t.hudAirShortVerdict[v]), `Duplicate tier word (${lang}/${v})`).toBe(false);
          seenBaseWords.add(t.hudAirShortVerdict[v]);
        }
      }

      // P1-2A: Rain + DROP_ALERT -> p1_baro_pill Row 3 prioritizes barometric drop cue (never repeats umbrella)
      const rainDropForecast = makeForecast(dayMs, {
        currentTimeSec: nowSec,
        weatherCode: 95,
        precipitationProbPct: 95,
        surfacePressureHpa: 998.4,
        hourlyTimeSec: Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600),
        hourlyPressureHpa: Array.from({ length: 24 }, (_, i) => (i < 4 ? 1002.1 : 998.4)),
        hourlyPrecipProbPct: Array.from({ length: 24 }, () => 95),
        hourlyWeatherCode: Array.from({ length: 24 }, () => 95),
      });
      const rainDropFrame = buildHudRenderFrame({
        nowMs: dayMs,
        language: lang,
        location: loc,
        page: 0,
        overlay: "none",
        circadian: computeCircadianSnapshot(rainDropForecast, dayMs),
        barometric: computeBarometricSnapshot(rainDropForecast),
        airQuality: classifyUsAqi(180, 90),
        weather: computeEverydayWeatherSnapshot(rainDropForecast, nowSec),
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: dayMs,
        isOffline: false,
        statusBanner: "",
      });
      const dropPill = rainDropFrame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")!.graphic;
      expect(dropPill.kind).toBe("baroAirCuePanel");
      if (dropPill.kind === "baroAirCuePanel") {
        expect(dropPill.cueText).toBe(t.hudActionBaroDrop);
        expect(dropPill.cueText).not.toMatch(umbrellaWordRe);
      }

      // P1-2B: Rain + STABLE pressure -> p1_baro_pill Row 3 shows concise rain timing/context ONLY (zero umbrella repeat)
      const rainStableForecast = makeForecast(dayMs, {
        currentTimeSec: nowSec,
        weatherCode: 61,
        precipitationProbPct: 80,
        surfacePressureHpa: 1018.0,
        hourlyTimeSec: Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600),
        hourlyPressureHpa: Array.from({ length: 24 }, () => 1018.0),
        hourlyPrecipProbPct: Array.from({ length: 24 }, () => 80),
        hourlyWeatherCode: Array.from({ length: 24 }, () => 61),
      });
      const rainStableFrame = buildHudRenderFrame({
        nowMs: dayMs,
        language: lang,
        location: loc,
        page: 0,
        overlay: "none",
        circadian: computeCircadianSnapshot(rainStableForecast, dayMs),
        barometric: computeBarometricSnapshot(rainStableForecast),
        airQuality: classifyUsAqi(30, 8),
        weather: computeEverydayWeatherSnapshot(rainStableForecast, nowSec),
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: dayMs,
        isOffline: false,
        statusBanner: "",
      });
      const rainPill = rainStableFrame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")!.graphic;
      if (rainPill.kind === "baroAirCuePanel") {
        expect(rainPill.cueText).not.toMatch(umbrellaWordRe);
      }

      // P2-1: Daytime ELEVATED/HIGH air without rain/baro-drop/dry/high-UV -> indoor-air cue (not focus posture cue, no mask repeat)
      const calmHazeForecast = makeForecast(dayMs, {
        currentTimeSec: nowSec,
        weatherCode: 2,
        humidityPct: 52,
        uvIndex: 2.0,
        windSpeedKmh: 16, // BREEZY -> also tests JA/KO breezy wind label width
        precipitationProbPct: 5,
        surfacePressureHpa: 1018.0,
        hourlyTimeSec: Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600),
        hourlyPressureHpa: Array.from({ length: 24 }, () => 1018.0),
        hourlyPrecipProbPct: Array.from({ length: 24 }, () => 5),
      });
      const hazeFrame = buildHudRenderFrame({
        nowMs: dayMs,
        language: lang,
        location: loc,
        page: 0,
        overlay: "none",
        circadian: computeCircadianSnapshot(calmHazeForecast, dayMs),
        barometric: computeBarometricSnapshot(calmHazeForecast),
        airQuality: classifyUsAqi(120, 45), // ELEVATED
        weather: computeEverydayWeatherSnapshot(calmHazeForecast, nowSec),
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: dayMs,
        isOffline: false,
        statusBanner: "",
      });
      const hazePill = hazeFrame.imageBoxes.find((b) => b.containerName === "p1_baro_pill")!.graphic;
      if (hazePill.kind === "baroAirCuePanel") {
        expect(hazePill.cueText).toBe(t.hudActionAirIndoorCue);
        expect(hazePill.cueText).not.toBe(t.hudFocusEnvCalmCue);
        expect(hazePill.cueText).not.toMatch(maskWordRe);
      }

      // Verify width budgets across ALL surfaces after P1/P2 edits (p1_sub <= 276, bd_rows <= 266, card_body <= 404, p2_body <= 376, eye_text <= 282, p4_actions)
      const p1Sub = hazeFrame.textBoxes.find((b) => b.containerName === "p1_sub")!.content;
      for (const line of p1Sub.split("\n")) {
        expect(estimateLvglWidthPx(line), `p1_sub > 276 (${lang}): "${line}"`).toBeLessThanOrEqual(276);
      }

      const dryForecast = makeForecast(dayMs, {
        currentTimeSec: nowSec,
        humidityPct: 28,
        weatherCode: 95,
        temperatureC: -12,
        apparentTemperatureC: -18,
        precipitationProbPct: 90,
        hourlyTimeSec: Array.from({ length: 24 }, (_, i) => nowSec - (6 - i) * 3600),
        hourlyTemperatureC: Array.from({ length: 24 }, () => -12),
        hourlyPrecipProbPct: Array.from({ length: 24 }, () => 90),
        hourlyWeatherCode: Array.from({ length: 24 }, () => 95),
      });
      const dryWeather = computeEverydayWeatherSnapshot(dryForecast, nowSec);
      const dryCirc = computeCircadianSnapshot(dryForecast, dayMs);
      const dryBaro = computeBarometricSnapshot(dryForecast);
      const dryAir = classifyUsAqi(180, 90);

      const baseDry = {
        nowMs: dayMs,
        language: lang,
        location: loc,
        circadian: dryCirc,
        barometric: dryBaro,
        airQuality: dryAir,
        weather: dryWeather,
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: dayMs,
        isOffline: false,
        statusBanner: "",
      };

      // 12h Detail bd_rows <= 266px
      const detailFrame = buildHudRenderFrame({ ...baseDry, page: 0, overlay: "baroDetail" });
      for (const line of detailFrame.textBoxes.find((b) => b.containerName === "bd_rows")!.content.split("\n")) {
        expect(estimateLvglWidthPx(line), `bd_rows > 266 (${lang}): "${line}"`).toBeLessThanOrEqual(266);
      }

      // Summary Card card_body <= 404px
      const cardFrame = buildHudRenderFrame({ ...baseDry, page: 0, overlay: "card" });
      for (const line of cardFrame.textBoxes.find((b) => b.containerName === "card_body")!.content.split("\n")) {
        expect(estimateLvglWidthPx(line), `card_body > 404 (${lang}): "${line}"`).toBeLessThanOrEqual(404);
      }

      // Page 2 p2_body <= 376px
      const p2Frame = buildHudRenderFrame({ ...baseDry, page: 1, overlay: "none" });
      for (const line of p2Frame.textBoxes.find((b) => b.containerName === "p2_body")!.content.split("\n")) {
        expect(estimateLvglWidthPx(line), `p2_body > 376 (${lang}): "${line}"`).toBeLessThanOrEqual(376);
      }

      // Eye-Rest eye_text <= 282px & footer <= 576px
      const eyeFrame = buildHudRenderFrame({ ...baseDry, page: 0, overlay: "eyeRest" });
      for (const line of eyeFrame.textBoxes.find((b) => b.containerName === "eye_text")!.content.split("\n")) {
        expect(estimateLvglWidthPx(line), `eye_text > 282 (${lang}): "${line}"`).toBeLessThanOrEqual(282);
      }
      expect(estimateLvglWidthPx(eyeFrame.footer), `eyeRest footer > 576 (${lang})`).toBeLessThanOrEqual(576);

      // Page 4 p4_actions <= 376px & footer <= 576px
      const p4Frame = buildHudRenderFrame({ ...baseDry, page: 3, overlay: "none" });
      for (const line of p4Frame.textBoxes.find((b) => b.containerName === "p4_actions")!.content.split("\n")) {
        expect(estimateLvglWidthPx(line), `p4_actions > 376 (${lang}): "${line}"`).toBeLessThanOrEqual(376);
      }
      expect(estimateLvglWidthPx(p4Frame.footer), `p4 footer > 576 (${lang})`).toBeLessThanOrEqual(576);
    }

    // P1-3 & P2-2..P2-6 specific assertions
    const de = getStrings("de");
    expect(de.hudFooterEyeRest).not.toContain("fernsehen");
    expect(de.hudFooterEyeRest).toContain("6m weit blicken");
    expect(de.hudAirBadge.ELEVATED).toBe("Maske empf.");
    expect(de.hudAirBadge.ELEVATED).not.toBe("Maske Rat");
    expect(de.hudDialDrop).toBe("SINKT");
    expect(de.hudDryBadgeShort).toBe("Trock.+1");
    expect(de.listRowWater(2, 9, true)).toContain("[+1·Trock.]");
    expect(de.hudSetShort).toBe("Unterg.");
    expect(de.hudArcCountdown(false, "2h 10m")).toContain("Unterg.");

    const ja = getStrings("ja");
    expect(ja.windTierLabel.BREEZY).toBe("風やや強");
    const ko = getStrings("ko");
    expect(ko.windTierLabel.BREEZY).toBe("바람보통");
    expect(ko.hudBreatheLeftOnly("00:45")).toBe("00:45 남음");
    const itStr = getStrings("it");
    expect(itStr.hudFooterP3).toContain("[Hold] Annulla");
    for (const lang of ["zh", "ko", "de", "fr", "it"] as const) {
      expect(getStrings(lang).hudHumidityLine(55, "OK")).toContain("% (");
    }
  });
});
