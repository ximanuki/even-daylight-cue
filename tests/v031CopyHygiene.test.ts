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
import {
  drawOpticalGraphic,
  fitCanvasFontSize,
  quantizeCanvasTo4Bit,
  type OpticalGraphicSpec,
} from "../src/g2Canvas";
import {
  formatDurationHm,
  formatHours,
  formatMinutes,
  formatPresetCycle,
  formatSeconds,
  getStrings,
  SUPPORTED_LANGUAGES,
} from "../src/i18n";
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
        ["13:27", "3時間25分"],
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

  it("renders Option A 160x144 chibi breathing character & icon step bar across all 3 phases and all 8 languages", () => {
    const loc = presetToLocation(findCityPreset("tokyo"));
    const t0 = Date.UTC(2026, 11, 8, 1, 0, 0);
    const breathe = startBreathe60(t0);

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      const s4 = formatSeconds(4, lang);
      const s6 = formatSeconds(6, lang);
      const isCjk = lang === "ja" || lang === "zh" || lang === "ko";
      const sp = isCjk ? "" : " ";
      const inh = `← ${t.hudBreatheInhaleShort}${sp}${s4}`;
      const hld = `◎ ${t.hudBreatheHoldShort}${sp}${s4}`;
      const exh = `→ ${t.hudBreatheExhaleShort}${sp}${s6}`;
      const phaseCases: Array<[number, string, string]> = [
        [1_500, t.hudBreatheInhaleShort, `[${inh}] · ${hld} · ${exh}`],
        [5_500, t.hudBreatheHoldShort, `${inh} · [${hld}] · ${exh}`],
        [10_000, t.hudBreatheExhaleShort, `${inh} · ${hld} · [${exh}]`],
      ];
      for (const [offsetMs, expectedLabel, expectedBar] of phaseCases) {
        const frame = buildHudRenderFrame({
          nowMs: t0 + offsetMs,
          language: lang,
          location: loc,
          page: 2,
          overlay: "none",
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
        expect(ring?.width).toBe(160);
        expect(ring?.height).toBe(144);
        expect(ring?.graphic.kind).toBe("breatheRing");
        if (ring?.graphic.kind === "breatheRing") {
          expect(ring.graphic.label).toBe(expectedLabel);
        }
        const brText = frame.textBoxes.find((b) => b.containerName === "br_text")?.content ?? "";
        expect(brText).toContain(expectedBar);
        expect(brText).not.toMatch(EMOJI_RE);
      }
    }
  });

  it("draws distinct, bounded 160x144 4-bit grayscale Canvas 2D geometry for inhale, hold, exhale, paused, and completed", () => {
    const recordDraw = (spec: OpticalGraphicSpec): string[] => {
      const ops: string[] = [];
      const mockCtx = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        lineCap: "butt",
        lineJoin: "miter",
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        save: () => ops.push("save"),
        restore: () => ops.push("restore"),
        translate: (x: number, y: number) => ops.push(`translate(${x},${y})`),
        scale: (x: number, y: number) => ops.push(`scale(${x},${y})`),
        fillRect: (x: number, y: number, w: number, h: number) => ops.push(`fillRect(${x},${y},${w},${h})`),
        beginPath: () => ops.push("beginPath"),
        closePath: () => ops.push("closePath"),
        moveTo: (x: number, y: number) => ops.push(`M(${x.toFixed(1)},${y.toFixed(1)})`),
        lineTo: (x: number, y: number) => ops.push(`L(${x.toFixed(1)},${y.toFixed(1)})`),
        bezierCurveTo: (a: number, b: number, c: number, d: number, e: number, f: number) =>
          ops.push(`C(${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)},${d.toFixed(1)},${e.toFixed(1)},${f.toFixed(1)})`),
        quadraticCurveTo: (a: number, b: number, c: number, d: number) =>
          ops.push(`Q(${a.toFixed(1)},${b.toFixed(1)},${c.toFixed(1)},${d.toFixed(1)})`),
        arc: (x: number, y: number, r: number) => ops.push(`A(${x.toFixed(1)},${y.toFixed(1)},${r.toFixed(1)})`),
        roundRect: (x: number, y: number, w: number, h: number, r: number) =>
          ops.push(`RR(${x},${y},${w},${h},${r})`),
        setLineDash: (arr: number[]) => ops.push(`dash(${arr.join(",")})`),
        fill: () => ops.push(`fill(${mockCtx.fillStyle})`),
        stroke: () => ops.push(`stroke(${mockCtx.strokeStyle})`),
        measureText: (txt: string) => ({ width: txt.length * 8 }),
        fillText: (txt: string, x: number, y: number) => ops.push(`text(${txt}@${x.toFixed(1)},${y.toFixed(1)})`),
      } as unknown as CanvasRenderingContext2D;

      drawOpticalGraphic(mockCtx, spec);
      return ops;
    };

    const base = { kind: "breatheRing" as const, width: 160, height: 144 };
    const inhaleOps = recordDraw({
      ...base,
      phase: "inhale",
      status: "running",
      phase01: 0.25,
      phaseSecondsLeft: 4,
      label: "INHALE",
      subLabel: "4s",
    });
    const holdOps = recordDraw({
      ...base,
      phase: "hold",
      status: "running",
      phase01: 1,
      phaseSecondsLeft: 4,
      label: "HOLD",
      subLabel: "4s",
    });
    const exhaleOps = recordDraw({
      ...base,
      phase: "exhale",
      status: "running",
      phase01: 0.8,
      phaseSecondsLeft: 6,
      label: "EXHALE",
      subLabel: "6s",
    });
    const pausedOps = recordDraw({
      ...base,
      phase: "hold",
      status: "paused",
      phase01: 1,
      phaseSecondsLeft: 3,
      label: "HOLD",
      subLabel: "PAUSE",
    });
    const doneOps = recordDraw({
      ...base,
      phase: "exhale",
      status: "completed",
      phase01: 0.2,
      phaseSecondsLeft: 0,
      label: "DONE",
      subLabel: "DONE",
    });

    const sigs = new Set([
      inhaleOps.join("|"),
      holdOps.join("|"),
      exhaleOps.join("|"),
      pausedOps.join("|"),
      doneOps.join("|"),
    ]);
    expect(sigs.size).toBe(5);
    // Inhale draws dot eye; Hold draws puffed cheek curve + dashed stillness halo; Exhale draws hollow o mouth
    // v0.4.0 Q2 Option A: ZERO text/numerals inside the breathing PNG!
    expect(inhaleOps).toContain("A(55.0,46.0,2.9)");
    expect(holdOps).toContain("C(70.0,67.0,61.0,76.0,44.0,76.0)");
    expect(holdOps).toContain("dash(4,3)");
    expect(exhaleOps).toContain("A(63.0,63.0,2.7)");
    for (const opList of [inhaleOps, holdOps, exhaleOps, pausedOps, doneOps]) {
      expect(opList.filter((o) => o.startsWith("text("))).toHaveLength(0);
    }

    // Verify 4-bit quantization snaps every RGB channel to exact multiples of 17
    const buf = new Uint8ClampedArray([100, 150, 200, 255, 10, 20, 30, 128]);
    const qCtx = {
      getImageData: () => ({ data: buf }),
      putImageData: () => {},
    } as unknown as CanvasRenderingContext2D;
    quantizeCanvasTo4Bit(qCtx, 2, 1);
    for (let i = 0; i < buf.length; i += 4) {
      expect(buf[i] % 17).toBe(0);
      expect(buf[i]).toBe(buf[i + 1]);
      expect(buf[i + 1]).toBe(buf[i + 2]);
      expect(buf[i + 3]).toBe(255);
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
      expect(dayHero.subText).toContain("カフェイン 13:27まで");
    }
    const daySub = p1Day.textBoxes.find((b) => b.containerName === "p1_sub")?.content ?? "";
    expect(daySub).toContain("朝の光 約10分");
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
      expect(eveHero.topLabel).toBe("夜の休息");
      expect(eveHero.subText).toBe("今はカフェイン控えめ");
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
    expect(p2Meta).toContain("記録 0/3");

    // 4. Page 4 Daily Actions: 3 coffee states + dynamic 13:27 cutoff row + 達成 1/3 + カフェイン node
    let store = createInitialCheckInStore();
    store = setCheckInItem(store, "2026-12-08", "morningDaylight", true);

    // State A: daytime before cutoff (0 cups -> [+1])
    const p3Day = buildHudRenderFrame({
      nowMs: dayNowMs,
      language: "ja",
      location: loc,
      page: 3,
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
    const p3DayLines = (p3Day.textBoxes.find((b) => b.containerName === "p4_actions")?.content ?? "").split("\n");
    expect(p3DayLines).toHaveLength(5);
    expect(p3DayLines[1]).toBe("  [ ] 13:27以降カフェイン控えめ");
    expect(p3DayLines[2]).toBe("  [ ] 集中タイマー 1回完了");
    expect(p3DayLines[4]).toBe("  コーヒー 0杯 [+1]");

    // State B: evening after cutoff (0 cups -> 今は控えめ)
    const p3Eve0 = buildHudRenderFrame({
      nowMs: eveNowMs,
      language: "ja",
      location: loc,
      page: 3,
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
    const p3Eve0Lines = (p3Eve0.textBoxes.find((b) => b.containerName === "p4_actions")?.content ?? "").split("\n");
    expect(p3Eve0Lines[4]).toBe("  コーヒー 0杯 [+1·今は控えめ]");

    // State C: evening after logging coffee (1 cup -> 控えめ時間)
    const storeWithLateCoffee = logCaffeineCup(store, "2026-12-08", true);
    const p3Eve1 = buildHudRenderFrame({
      nowMs: eveNowMs,
      language: "ja",
      location: loc,
      page: 3,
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
    const p3Eve1Lines = (p3Eve1.textBoxes.find((b) => b.containerName === "p4_actions")?.content ?? "").split("\n");
    expect(p3Eve1Lines[4]).toBe("  コーヒー 1杯 [+1·控えめ時間]");
    const p3Sub = p3Eve1.textBoxes.find((b) => b.containerName === "p3_sub")?.content ?? "";
    expect(p3Sub).toContain("達成 1/3");
    expect(p3Sub).toContain("連続 1日");
    const constImg = p3Eve1.imageBoxes.find((b) => b.containerName === "p3_const_water")?.graphic;
    if (constImg?.kind === "verticalConstellationWater") {
      expect(constImg.nodeLabels).toEqual(["朝の光", "カフェイン", "集中"]);
    }

    // 5. Verify zero banned terms across ALL rendered JA pages & overlays
    const allModes: Array<{ overlay: HudOverlayMode; page: 0 | 1 | 2 | 3 }> = [
      { overlay: "none", page: 0 },
      { overlay: "baroDetail", page: 0 },
      { overlay: "none", page: 1 },
      { overlay: "none", page: 2 },
      { overlay: "none", page: 3 },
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
        breathe60: m.page === 2 ? startBreathe60(eveNowMs - 5_000) : createInactiveBreathe60(),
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

  it("enforces v0.3.3 cultural time units (JA 秒/分/時間, ZH 秒/分/小时, KO 초/분/시간, Western s/m/h) while preserving 6m meters & hPa", () => {
    // 1. Direct formatter unit checks
    expect(formatSeconds(4, "ja")).toBe("4秒");
    expect(formatSeconds(6, "zh")).toBe("6秒");
    expect(formatSeconds(4, "ko")).toBe("4초");
    expect(formatSeconds(4, "en")).toBe("4s");

    expect(formatMinutes(10, "ja")).toBe("10分");
    expect(formatMinutes(10, "zh")).toBe("10分");
    expect(formatMinutes(10, "ko")).toBe("10분");
    expect(formatMinutes(10, "de")).toBe("10m");

    expect(formatHours(12, "ja")).toBe("12時間");
    expect(formatHours(12, "zh")).toBe("12小时");
    expect(formatHours(12, "ko")).toBe("12시간");
    expect(formatHours(12, "fr")).toBe("12h");

    const dur2h12 = (2 * 60 + 12) * 60_000;
    const dur13h54 = (13 * 60 + 54) * 60_000;
    expect(formatDurationHm(dur2h12, "ja")).toBe("2時間12分");
    expect(formatDurationHm(dur13h54, "ja")).toBe("13時間54分");
    expect(formatDurationHm(dur13h54, "zh")).toBe("13小时54分");
    expect(formatDurationHm(dur13h54, "ko")).toBe("13시간54분");
    for (const wLang of ["en", "de", "fr", "es", "it"] as const) {
      expect(formatDurationHm(dur2h12, wLang)).toBe("2h 12m");
      expect(formatDurationHm(dur13h54, wLang)).toBe("13h 54m");
      expect(formatPresetCycle(25, 5, wLang)).toBe("25/5m");
    }
    expect(formatPresetCycle(25, 5, "ja")).toBe("25/5分");
    expect(formatPresetCycle(25, 5, "zh")).toBe("25/5分");
    expect(formatPresetCycle(25, 5, "ko")).toBe("25/5분");

    // 2. Zero stray English time suffixes in JA HUD/Companion strings (while preserving 6m meters & hPa!)
    const STRAY_EN_TIME_RE = /\b\d+s\b|\b60s\b|\b\d+\/\d+m\b|\b(?:3|6|12)h\b/;
    const jaStrings = collectStringsFromObject(getStrings("ja") as unknown as Record<string, unknown>);
    for (const s of jaStrings) {
      expect(s, `Stray English time unit in JA string "${s}"`).not.toMatch(STRAY_EN_TIME_RE);
    }
    // Verify meters (6m先) and hPa stay untouched in JA
    const ja = getStrings("ja");
    expect(ja.hudBreakCueLine1).toContain("6m先");
    expect(ja.hudFooterEyeRest).toContain("6m先");
    expect(ja.hudEyeRestHeadline).toContain("6m先");
    expect(ja.hudEyeRestHeadline).toContain("20秒");
    expect(ja.companionPressureDeltas("+2.6", "+3.5")).toContain("hPa");

    // 3. Verify rendered JA HUD frames (Day P1, Evening P1, Baro Detail, Break P2, Breathe, Card, EyeRest)
    const forecast = makeTokyoForecast();
    const barometric = computeBarometricSnapshot(forecast);
    const airQuality = computeAirQualitySnapshot({
      currentTimeSec: forecast.currentTimeSec,
      usAqi: 38,
      pm25: 7.4,
    });
    const loc = presetToLocation(findCityPreset("tokyo"));
    const jstMidnightMs = Date.UTC(2026, 11, 7, 15, 0, 0);
    const eveNowMs = jstMidnightMs + 16 * 3600_000 + 45 * 60_000; // 16:45 JST
    const eveCirc = computeCircadianSnapshot(forecast, eveNowMs);
    const running = startOrResumeTimer(createInitialFocusTimer(25), eveNowMs - 26 * 60_000);
    const inBreak = reconcileTimer(running, eveNowMs).state;

    const allModes: Array<{ overlay: HudOverlayMode; page: 0 | 1 | 2 | 3 }> = [
      { overlay: "none", page: 0 },
      { overlay: "baroDetail", page: 0 },
      { overlay: "none", page: 1 },
      { overlay: "none", page: 2 },
      { overlay: "none", page: 3 },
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
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: m.page === 2 ? startBreathe60(eveNowMs - 5_000) : createInactiveBreathe60(),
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
      for (const box of frame.textBoxes) {
        expect(box.content, `Stray EN time unit in JA ${m.overlay}:${m.page} "${box.content}"`).not.toMatch(
          STRAY_EN_TIME_RE
        );
      }
      for (const mi of frame.menuItems) {
        expect(mi.itemName, `Stray EN time unit in JA menu "${mi.itemName}"`).not.toMatch(STRAY_EN_TIME_RE);
      }
      if (m.overlay === "none" && m.page === 0) {
        const hero = frame.imageBoxes.find((b) => b.containerName === "p1_hero")?.graphic;
        if (hero?.kind === "heroCountdown") {
          expect(hero.bigText).toBe("13時間53分");
        }
      }
      if (m.overlay === "card") {
        const body = frame.textBoxes.find((b) => b.containerName === "card_body")?.content ?? "";
        expect(body).toContain("13時間53分");
        expect(body).toContain("/3時間");
        expect(body).toContain("25/5分");
      }
    }

    // 4. Verify Hero Canvas font auto-fit keeps wide CJK strings (13時間54分 / 13小时54分 / 13시간54分) inside 248px
    const cjkWidthCtx = {
      font: "",
      measureText: (txt: string) => {
        const m = /(\d+(?:\.\d+)?)px/.exec(cjkWidthCtx.font);
        const px = m ? Number(m[1]) : 28;
        // Approximate wide CJK glyphs at 1.0em and digits at 0.62em
        let w = 0;
        for (const ch of txt) w += ch.charCodeAt(0) > 127 ? px * 1.02 : px * 0.62;
        return { width: w };
      },
    } as unknown as CanvasRenderingContext2D;

    for (const wide of ["13時間54分", "13小时54分", "13시간54分"]) {
      const fitted = fitCanvasFontSize(cjkWidthCtx, wide, 248, 28, 18, "bold");
      expect(fitted).toBeGreaterThanOrEqual(18);
      expect(fitted).toBeLessThanOrEqual(28);
      expect(cjkWidthCtx.measureText(wide).width).toBeLessThanOrEqual(248);
    }
  });
});
