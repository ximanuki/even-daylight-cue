import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { utf8ByteLength } from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { computeCircadianSnapshot } from "../src/circadian";
import {
  createInitialCheckInStore,
  createInitialFocusTimer,
  logCaffeineCup,
  reconcileTimer,
  setCheckInItem,
  startOrResumeTimer,
} from "../src/focusCheckin";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState, triggerPreviewEyeRest } from "../src/postureCue";
import { computeAirQualitySnapshot, computeBarometricSnapshot } from "../src/pressureAir";
import type { ForecastPayload, HudOverlayMode } from "../src/types";

const BANNED_JA_PATTERNS: readonly RegExp[] = [
  /頁/,
  /締切/,
  /集中ブロック/,
  /夜間リラックス/,
  /星座/,
  /\bBRK\b/,
  /\bFOC\b/,
  /光学呼吸/,
  /実行\/\+1/,
  /吸う/,
  /止める/,
  /吐く/,
];

const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;

function makeTokyoForecast(): ForecastPayload {
  // 2026-12-08 Tokyo (UTC+9): sunrise 06:38, sunset 16:27 -> caffeine avoid-after 13:27
  const jstMidnightMs = Date.UTC(2026, 11, 7, 15, 0, 0);
  const HOUR = 3600_000;
  const MIN = 60_000;
  const rise = Math.floor((jstMidnightMs + 6 * HOUR + 38 * MIN) / 1000);
  const set = Math.floor((jstMidnightMs + 16 * HOUR + 27 * MIN) / 1000);
  const nowSec = rise + 4 * 3600;
  return {
    latitude: 35.6762,
    longitude: 139.6503,
    utcOffsetSeconds: 9 * 3600,
    timezone: "Asia/Tokyo",
    currentTimeSec: nowSec,
    cloudCoverPct: 23,
    uvIndex: 1.8,
    surfacePressureHpa: 1014.2,
    hourlyTimeSec: [nowSec - 6 * 3600, nowSec - 3 * 3600, nowSec],
    hourlyPressureHpa: [1013.0, 1013.7, 1014.2],
    hourlyCloudCoverPct: [20, 23, 23],
    hourlyUvIndex: [0, 1.0, 1.8],
    dailySunriseSec: [rise - 86400, rise, rise + 86400],
    dailySunsetSec: [set - 86400, set, set + 86400],
  };
}

function collectStringsFromObject(obj: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const val of Object.values(obj)) {
    if (typeof val === "string") {
      out.push(val);
    } else if (typeof val === "function") {
      // Sample representative arguments for string formatter functions
      const fn = val as (...args: unknown[]) => unknown;
      const samples: unknown[][] = [
        [1, 5, 0],
        [true, "13:27"],
        [false, "13:27"],
        [0, false, 0],
        [0, true, 0],
        [1, true, 1],
        ["13:27", "3h 25m"],
        ["06:40", 10],
      ];
      for (const args of samples) {
        try {
          const res = fn(...args);
          if (typeof res === "string") out.push(res);
        } catch {
          // ignore mismatched arity
        }
      }
    } else if (val && typeof val === "object") {
      out.push(...collectStringsFromObject(val as Record<string, unknown>));
    }
  }
  return out;
}

describe("v0.3.1 Copy Hygiene & UX Clarity Regression Suite", () => {
  it("contains zero banned Japanese wording across JA i18n dictionary and all user-facing source files", () => {
    const ja = getStrings("ja");
    const jaStrings = collectStringsFromObject(ja as unknown as Record<string, unknown>);
    expect(jaStrings.length).toBeGreaterThan(60);

    for (const pat of BANNED_JA_PATTERNS) {
      for (const s of jaStrings) {
        expect(s, `Banned pattern ${pat} found in JA string "${s}"`).not.toMatch(pat);
      }
    }

    const root = path.resolve(import.meta.dirname, "..");
    const filesToScan = [
      "index.html",
      "src/i18n.ts",
      "src/hudFormatter.ts",
      "src/g2Canvas.ts",
      "src/main.ts",
      "public/widget/manifest.json",
      "public/widget/layout.json",
      "public/widget/fixture.json",
    ];
    for (const rel of filesToScan) {
      const text = fs.readFileSync(path.join(root, rel), "utf8");
      for (const pat of BANNED_JA_PATTERNS) {
        expect(text, `Banned pattern ${pat} found in ${rel}`).not.toMatch(pat);
      }
    }
  });

  it("renders sleek English INHALE / HOLD / EXHALE in 60s breathing pacer across all 8 languages including ja & en", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const t0 = Date.UTC(2026, 11, 8, 1, 0, 0);
    const breathe = startBreathe60(t0);

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      expect(t.hudBreatheInhaleShort).toBe("INHALE");
      expect(t.hudBreatheHoldShort).toBe("HOLD");
      expect(t.hudBreatheExhaleShort).toBe("EXHALE");

      const phaseOffsets: Array<[number, string]> = [
        [1_500, "INHALE"],
        [5_500, "HOLD"],
        [10_000, "EXHALE"],
      ];
      for (const [offsetMs, expectedPhase] of phaseOffsets) {
        const frame = buildHudRenderFrame({
          nowMs: t0 + offsetMs,
          language: lang,
          location: loc,
          page: 1,
          overlay: "breathe60",
          circadian: null,
          barometric: null,
          airQuality: null,
          focusTimer: createInitialFocusTimer(25),
          checkInStore: createInitialCheckInStore(),
          waterGoalCups: 8,
          breathe60: breathe,
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: t0,
          isOffline: false,
          statusBanner: "",
        });
        const ring = frame.imageBoxes.find((b) => b.containerName === "br_ring");
        expect(ring?.graphic.kind).toBe("breatheRing");
        if (ring?.graphic.kind === "breatheRing") {
          expect(ring.graphic.label).toBe(expectedPhase);
        }
        const brText = frame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "";
        expect(brText).toContain("INHALE 4s");
        expect(brText).toContain("HOLD 4s");
        expect(brText).toContain("EXHALE 6s");
        expect(brText).toContain(`[${expectedPhase}`);
      }
    }
  });

  it("renders clear Japanese copy across Daytime P1, Evening P1 (16:45 JST), Baro Detail, Break P2, Page 3 List, Card, and Eye-Rest", () => {
    const forecast = makeTokyoForecast();
    const barometric = computeBarometricSnapshot(forecast);
    const airQuality = computeAirQualitySnapshot({
      currentTimeSec: forecast.currentTimeSec,
      usAqi: 38,
      pm25: 7.4,
    });
    const loc = presetToLocation(findCityPreset("tokyo"));
    const jstMidnightMs = Date.UTC(2026, 11, 7, 15, 0, 0);
    const dayNowMs = jstMidnightMs + 10 * 3600_000 + 15 * 60_000; // 10:15 JST
    const eveNowMs = jstMidnightMs + 16 * 3600_000 + 45 * 60_000; // 16:45 JST (post-sunset)

    // 1. Daytime Page 1
    const dayCirc = computeCircadianSnapshot(forecast, dayNowMs);
    const p1Day = buildHudRenderFrame({
      nowMs: dayNowMs,
      language: "ja",
      location: loc,
      page: 0,
      overlay: "none",
      circadian: dayCirc,
      barometric,
      airQuality,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: dayNowMs,
      isOffline: false,
      statusBanner: "",
    });
    const dayHero = p1Day.imageBoxes.find((b) => b.containerName === "p1_hero")?.graphic;
    expect(dayHero?.kind).toBe("heroCountdown");
    if (dayHero?.kind === "heroCountdown") {
      expect(dayHero.topLabel).toBe("集中ピーク");
      expect(dayHero.subText).toContain("カフェイン ~13:27");
    }
    const daySub = p1Day.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
    expect(daySub).toContain("朝の光目安 ~10分");
    expect(daySub).toContain("集中ピーク");
    expect(p1Day.footer).toContain("ページ");
    expect(p1Day.footer).not.toContain("頁");

    // 2. Evening Page 1 (16:45 JST post-sunset)
    const eveCirc = computeCircadianSnapshot(forecast, eveNowMs);
    const p1Eve = buildHudRenderFrame({
      nowMs: eveNowMs,
      language: "ja",
      location: loc,
      page: 0,
      overlay: "none",
      circadian: eveCirc,
      barometric,
      airQuality,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: eveNowMs,
      isOffline: false,
      statusBanner: "",
    });
    const eveHero = p1Eve.imageBoxes.find((b) => b.containerName === "p1_hero")?.graphic;
    if (eveHero?.kind === "heroCountdown") {
      expect(eveHero.topLabel).toBe("夜のクールダウン");
      expect(eveHero.subText).toBe("以降はカフェイン控えめ");
    }
    const eveSub = p1Eve.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
    expect(eveSub).toContain("照明を落として睡眠準備");
    expect(eveSub).toContain("明日の日の出 06:38");

    // 3. Page 2 Auto-Break (zero BRK/FOC, clean 達成 0/3)
    const running = startOrResumeTimer(createInitialFocusTimer(25), dayNowMs);
    const inBreak = reconcileTimer(running, dayNowMs + 26 * 60_000).state;
    const p2Break = buildHudRenderFrame({
      nowMs: dayNowMs + 26 * 60_000,
      language: "ja",
      location: loc,
      page: 1,
      overlay: "none",
      circadian: dayCirc,
      barometric,
      airQuality,
      focusTimer: inBreak,
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: dayNowMs,
      isOffline: false,
      statusBanner: "",
    });
    const ring = p2Break.imageBoxes.find((b) => b.containerName === "p2_ring")?.graphic;
    if (ring?.kind === "focusRing") {
      expect(ring.subLabel).toBe("休憩 5分");
    }
    const p2Meta = p2Break.textBoxes.find((b) => b.containerName === "p2_meta")?.content ?? "";
    expect(p2Meta).toContain("達成 0/3");

    // 4. Page 3 Daily Actions: 3 coffee states + dynamic 13:27 cutoff row + 達成 1/3 + カフェイン node
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-08", "morningDaylight", true);

    // State A: daytime before cutoff (0 cups -> [+1])
    const p3Day = buildHudRenderFrame({
      nowMs: dayNowMs,
      language: "ja",
      location: loc,
      page: 2,
      overlay: "none",
      circadian: dayCirc,
      barometric,
      airQuality,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: store,
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: dayNowMs,
      isOffline: false,
      statusBanner: "",
    });
    expect(p3Day.listBoxes[0].itemNames[1]).toBe("[ ] 13:27以降カフェインOFF");
    expect(p3Day.listBoxes[0].itemNames[2]).toBe("[ ] 集中タイマー1回");
    expect(p3Day.listBoxes[0].itemNames[4]).toBe("コーヒー 0杯 [+1]");

    // State B: evening after cutoff (0 cups -> 今は控えめ)
    const p3Eve0 = buildHudRenderFrame({
      nowMs: eveNowMs,
      language: "ja",
      location: loc,
      page: 2,
      overlay: "none",
      circadian: eveCirc,
      barometric,
      airQuality,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: store,
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: eveNowMs,
      isOffline: false,
      statusBanner: "",
    });
    expect(p3Eve0.listBoxes[0].itemNames[4]).toBe("コーヒー 0杯 (今は控えめ)");

    // State C: evening after logging coffee (1 cup -> 控えめ時間)
    const storeWithLateCoffee = logCaffeineCup(store, "2026-12-08", true);
    const p3Eve1 = buildHudRenderFrame({
      nowMs: eveNowMs,
      language: "ja",
      location: loc,
      page: 2,
      overlay: "none",
      circadian: eveCirc,
      barometric,
      airQuality,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: storeWithLateCoffee,
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: eveNowMs,
      isOffline: false,
      statusBanner: "",
    });
    expect(p3Eve1.listBoxes[0].itemNames[4]).toBe("コーヒー 1杯 (控えめ時間)");
    const p3Sub = p3Eve1.textBoxes.find((b) => b.containerName === "p3_sub")?.content ?? "";
    expect(p3Sub).toContain("達成 1/3");
    expect(p3Sub).toContain("連続 1日");
    const constImg = p3Eve1.imageBoxes.find((b) => b.containerName === "p3_const_water")?.graphic;
    if (constImg?.kind === "verticalConstellationWater") {
      expect(constImg.nodeLabels).toEqual(["朝の光", "カフェイン", "集中"]);
    }

    // 5. Verify zero banned terms across ALL rendered JA overlays
    const allModes: Array<{ overlay: HudOverlayMode; page: 0 | 1 | 2 }> = [
      { overlay: "none", page: 0 },
      { overlay: "baroDetail", page: 0 },
      { overlay: "none", page: 1 },
      { overlay: "breathe60", page: 1 },
      { overlay: "none", page: 2 },
      { overlay: "card", page: 0 },
      { overlay: "eyeRest", page: 1 },
    ];
    for (const m of allModes) {
      const frame = buildHudRenderFrame({
        nowMs: eveNowMs,
        language: "ja",
        location: loc,
        page: m.page,
        overlay: m.overlay,
        circadian: eveCirc,
        barometric,
        airQuality,
        focusTimer: inBreak,
        checkInStore: storeWithLateCoffee,
        waterGoalCups: 8,
        breathe60: m.overlay === "breathe60" ? startBreathe60(eveNowMs - 5_000) : createInactiveBreathe60(),
        postureCue:
          m.overlay === "eyeRest"
            ? triggerPreviewEyeRest(createInitialPostureCueState(), eveNowMs)
            : createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: eveNowMs,
        isOffline: false,
        statusBanner: "",
      });
      const allTexts = [
        ...frame.textBoxes.map((b) => b.content),
        ...frame.listBoxes.flatMap((lb) => lb.itemNames),
        ...frame.menuItems.map((mi) => mi.itemName),
      ];
      for (const txt of allTexts) {
        expect(txt).not.toMatch(EMOJI_RE);
        for (const pat of BANNED_JA_PATTERNS) {
          expect(txt, `Banned pattern ${pat} in ${m.overlay}:${m.page}: "${txt}"`).not.toMatch(pat);
        }
      }
    }

    // 6. Verify all 8 languages Page 3 ListContainer rows <= 60 bytes in all 3 coffee states
    for (const lang of SUPPORTED_LANGUAGES) {
      for (const [isPast, afterCups] of [
        [false, 0],
        [true, 0],
        [true, 2],
      ] as const) {
        const t = getStrings(lang);
        const rows = [
          t.listRowDaylight(true),
          t.listRowCaffeine(false, "13:27"),
          t.listRowFocus(true),
          t.listRowWater(4, 8),
          t.listRowCoffee(2, isPast, afterCups),
          t.listRowBackPage1,
        ];
        for (const row of rows) {
          expect(utf8ByteLength(row), `Row too long in ${lang}: "${row}"`).toBeLessThanOrEqual(60);
          expect(row).not.toMatch(EMOJI_RE);
        }
      }
    }
  });
});
