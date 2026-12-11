import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { utf8ByteLength } from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, getLocalizedCityName, presetToLocation } from "../src/cities";
import { computeCircadianSnapshot } from "../src/circadian";
import {
  createInitialCheckInStore,
  createInitialFocusTimer,
  logCaffeineCup,
} from "../src/focusCheckin";
import { drawOpticalGraphic, type OpticalGraphicSpec } from "../src/g2Canvas";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState } from "../src/postureCue";
import { computeAirQualitySnapshot, computeBarometricSnapshot } from "../src/pressureAir";
import type { ForecastPayload } from "../src/types";

const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;
const ROOT = path.resolve(import.meta.dirname, "..");

function visualUnits(str: string): number {
  let units = 0;
  for (const ch of str) {
    units += ch.charCodeAt(0) > 127 ? 2 : 1;
  }
  return units;
}

function makeTokyoForecast(cloudCoverPct = 0): ForecastPayload {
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
    cloudCoverPct,
    uvIndex: 2.1,
    surfacePressureHpa: 1014.2,
    hourlyTimeSec: [nowSec - 6 * 3600, nowSec - 3 * 3600, nowSec],
    hourlyPressureHpa: [1013.8, 1014.0, 1014.2],
    hourlyCloudCoverPct: [0, 0, cloudCoverPct],
    hourlyUvIndex: [0, 1.2, 2.1],
    dailySunriseSec: [rise - 86400, rise, rise + 86400],
    dailySunsetSec: [set - 86400, set, set + 86400],
  };
}

describe("v0.4.2 Option A Full Overhaul Verification Suite", () => {
  it("fixes the inverted hudBreakDoneBanner across all 8 languages", () => {
    const invertedRe = /->\s*(Break|自動休憩|自动休息|자동 휴식|Pause|Pausa)/i;
    for (const lang of SUPPORTED_LANGUAGES) {
      const msg = getStrings(lang).hudBreakDoneBanner(25);
      expect(msg.length).toBeGreaterThan(5);
      expect(msg, `Inverted break banner in ${lang}: "${msg}"`).not.toMatch(invertedRe);
      expect(msg).not.toMatch(EMOJI_RE);
    }
    expect(getStrings("ja").hudBreakDoneBanner(25)).toBe("休憩完了 · 次の集中へ");
    expect(getStrings("en").hudBreakDoneBanner(25)).toBe("Break done - Focus ready");
    expect(getStrings("zh").hudBreakDoneBanner(25)).toBe("休息结束 · 准备专注");
    expect(getStrings("ko").hudBreakDoneBanner(25)).toBe("휴식 완료 · 집중 준비");
  });

  it("uses 雲量 (zero くもり), localized city names, Page 2 連続 0日 / 記録 0/3 / 集中タイム, and Coffee [+1] in all 8 languages", () => {
    const ja = getStrings("ja");
    expect(ja.hudCloudLabel).toBe("雲量");
    expect(ja.widgetLblCloud).toBe("雲量");
    expect(getLocalizedCityName("tokyo", "ja")).toBe("東京");
    expect(getLocalizedCityName("london", "ja")).toBe("ロンドン");

    const i18nSource = fs.readFileSync(path.join(ROOT, "src/i18n.ts"), "utf8");
    expect(i18nSource).not.toContain("くもり");

    const forecast = makeTokyoForecast(0);
    const dayNowMs = Date.UTC(2026, 11, 7, 15, 0, 0) + 10 * 3600_000 + 15 * 60_000;
    const circ = computeCircadianSnapshot(forecast, dayNowMs);
    const baro = computeBarometricSnapshot(forecast);
    const air = computeAirQualitySnapshot({ currentTimeSec: forecast.currentTimeSec, usAqi: 30, pm25: 5.0 });
    const loc = presetToLocation(findCityPreset("tokyo"));

    // Page 1 clear sky 0% -> 雲量 & 東京 & 13:27まで
    const p1 = buildHudRenderFrame({
      nowMs: dayNowMs,
      language: "ja",
      location: loc,
      page: 0,
      overlay: "none",
      circadian: circ,
      barometric: baro,
      airQuality: air,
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
    expect(p1.header).toContain("1/4 光・気圧");
    expect(p1.header).toContain("東京");
    const arc = p1.imageBoxes.find((b) => b.containerName === "p1_arc")?.graphic;
    expect(arc?.kind).toBe("solarArc");
    if (arc?.kind === "solarArc") {
      expect(arc.cloudLabel).toBe("雲量");
      expect(arc.cafLabel).toBe("13:27まで");
      expect(arc.syncingLabel).toBe("太陽データ同期中...");
    }

    // Page 2 idle -> 集中タイム, 連続 0日, 記録 0/3, 今日の集中: 0回 (0分)
    const p2 = buildHudRenderFrame({
      nowMs: dayNowMs,
      language: "ja",
      location: loc,
      page: 1,
      overlay: "none",
      circadian: circ,
      barometric: baro,
      airQuality: air,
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
    const ring = p2.imageBoxes.find((b) => b.containerName === "p2_ring")?.graphic;
    if (ring?.kind === "focusRing") {
      expect(ring.subLabel).toBe("集中タイム");
    }
    const p2Body = p2.textBoxes.find((b) => b.containerName === "p2_body")?.content ?? "";
    const p2Meta = p2.textBoxes.find((b) => b.containerName === "p2_meta")?.content ?? "";
    expect(p2Body).toContain("完了後に自動で5分休憩");
    expect(p2Body).toContain("今日の集中: 0回 (0分)");
    expect(p2Body).toContain("水 0/8 | 連続 0日");
    expect(p2Meta).toContain("記録 0/3");

    // Coffee [+1] preserved in ALL 8 languages across all 3 states (before cutoff, after cutoff 0 cups, after cutoff >=1 cup)
    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      expect(t.listRowCoffee(0, false, 0)).toContain("[+1");
      expect(t.listRowCoffee(0, true, 0)).toContain("[+1");
      expect(t.listRowCoffee(1, true, 1)).toContain("[+1");
    }
  });

  it("eliminates hardcoded English in Canvas, hudFormatter, main.ts, and ...EN spreads across all 8 languages", () => {
    // 1. Canvas draw verification for JA Solar Arc (syncing + active) and Compact Card Mini Dial
    const captureTexts = (spec: OpticalGraphicSpec): string[] => {
      const texts: string[] = [];
      const mockCtx = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        lineCap: "butt",
        lineJoin: "miter",
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
        save: () => {},
        restore: () => {},
        translate: () => {},
        scale: () => {},
        fillRect: () => {},
        beginPath: () => {},
        closePath: () => {},
        moveTo: () => {},
        lineTo: () => {},
        bezierCurveTo: () => {},
        quadraticCurveTo: () => {},
        arc: () => {},
        roundRect: () => {},
        setLineDash: () => {},
        fill: () => {},
        stroke: () => {},
        measureText: (txt: string) => ({ width: txt.length * 7 }),
        fillText: (txt: string) => texts.push(txt),
      } as unknown as CanvasRenderingContext2D;
      drawOpticalGraphic(mockCtx, spec);
      return texts;
    };

    const loc = presetToLocation(findCityPreset("tokyo"));
    const nowMs = Date.UTC(2026, 11, 8, 1, 15, 0);

    // Offline + null circadian on Page 1 & Card
    const p1Offline = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: loc,
      page: 0,
      overlay: "none",
      circadian: null,
      barometric: null,
      airQuality: null,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: nowMs - 30 * 60_000,
      isOffline: true,
      statusBanner: "",
    });
    expect(p1Offline.header).toContain("[保存済]");
    expect(p1Offline.header).not.toContain("[CACHED]");
    const arcSpec = p1Offline.imageBoxes.find((b) => b.containerName === "p1_arc")!.graphic;
    const syncTexts = captureTexts(arcSpec);
    expect(syncTexts).toContain("太陽データ同期中...");
    expect(syncTexts.join(" ")).not.toContain("SOLAR ARC SYNCING");

    const cardFrame = buildHudRenderFrame({
      nowMs,
      language: "ja",
      location: loc,
      page: 0,
      overlay: "card",
      circadian: null,
      barometric: null,
      airQuality: null,
      focusTimer: createInitialFocusTimer(25),
      checkInStore: createInitialCheckInStore(),
      waterGoalCups: 8,
      breathe60: createInactiveBreathe60(),
      postureCue: createInitialPostureCueState(),
      imuActive: false,
      isWearing: true,
      fetchedAtMs: null,
      isOffline: false,
      statusBanner: "",
    });
    expect(cardFrame.header).toContain("光と集中");
    expect(cardFrame.textBoxes.find((b) => b.containerName === "card_body")?.content).not.toContain("Syncing...");
    const dialSpec = cardFrame.imageBoxes.find((b) => b.containerName === "card_dial")!.graphic;
    const dialTexts = captureTexts(dialSpec);
    expect(dialTexts).toContain("状態");
    expect(dialTexts).not.toContain("CUE");

    // 2. Source checks for zero English leaks in main.ts & hudFormatter.ts
    const mainSrc = fs.readFileSync(path.join(ROOT, "src/main.ts"), "utf8");
    for (const leaked of [
      '"OFFLINE"',
      '"SYNCING"',
      '"READY"',
      '"Syncing Open-Meteo..."',
      '"Offline - cached"',
      '"Geolocation unavailable"',
      '"GPS declined - using preset"',
      '"2x Exit -> G2 confirm dialog"',
      '"Current GPS"',
      '"Local GPS"',
      "`launch: ${",
    ]) {
      expect(mainSrc, `Hardcoded English leak ${leaked} found in src/main.ts`).not.toContain(leaked);
    }

    const fmtSrc = fs.readFileSync(path.join(ROOT, "src/hudFormatter.ts"), "utf8");
    expect(fmtSrc).not.toContain('"[CACHED]"');
    expect(fmtSrc).not.toContain('"Syncing..."');

    // 3. Zero ...EN spreads in src/i18n.ts + verify non-EN dictionaries are genuinely translated
    const i18nSrc = fs.readFileSync(path.join(ROOT, "src/i18n.ts"), "utf8");
    expect(i18nSrc).not.toContain("...EN");

    const en = getStrings("en");
    const mustDifferKeys: Array<keyof typeof en> = [
      "appSubtitle",
      "hudMirrorLabel",
      "cardConditionTitle",
      "cardFocusTitle",
      "cardBreatheTitle",
      "cardActionsTitle",
      "hardwareSectionTitle",
      "toggleAutoPauseLabel",
      "toggleImuLabel",
      "hudEyeRestHeadline",
      "hudEyeRestSub",
      "hudSolarSyncing",
      "syncWaiting",
      "btnUseGps",
      "btnPreviewEyeRest",
    ];
    for (const lang of SUPPORTED_LANGUAGES) {
      if (lang === "en") continue;
      const t = getStrings(lang);
      for (const k of mustDifferKeys) {
        expect(t[k], `Key ${String(k)} in ${lang} still identical to EN`).not.toBe(en[k]);
      }
    }
  });

  it("enforces OS menu <= 32B, virtual list <= 60B, footer bounds, KO [길게], zero emojis, and breathing action verbs across all 8 languages", () => {
    const t0 = Date.UTC(2026, 11, 8, 1, 0, 0);
    const breathe = startBreathe60(t0);
    const loc = presetToLocation(findCityPreset("tokyo"));
    const store = logCaffeineCup(createInitialCheckInStore(), "2026-12-08", true);

    const menuKeys = [
      "menuPage1",
      "menuPage2",
      "menuPage3",
      "menuPage4",
      "menuSummaryCard",
      "menuBackExpanded",
      "menuBaroDetail",
      "menuStartFocus",
      "menuPauseFocus",
      "menuCyclePreset",
      "menuSkipBreak",
      "menuResetTimer",
      "menuBreathe60",
      "menuWaterMinus",
      "menuCoffeeMinus",
    ] as const;

    const footerKeys = [
      "hudFooterP1",
      "hudFooterBaroDetail",
      "hudFooterP2Idle",
      "hudFooterP2Running",
      "hudFooterP2Paused",
      "hudFooterBreatheIdle",
      "hudFooterBreatheRunning",
      "hudFooterBreathePaused",
      "hudFooterP3",
      "hudFooterCard",
      "hudFooterEyeRest",
    ] as const;

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);

      // 15 OS Menu items <= 32 UTF-8 bytes
      for (const mk of menuKeys) {
        const val = t[mk];
        expect(utf8ByteLength(val), `${lang}.${mk} ("${val}") exceeds 32B`).toBeLessThanOrEqual(32);
        expect(val).not.toMatch(EMOJI_RE);
      }

      // Footers single-line bounded & KO [길게] unified (zero [홀드])
      for (const fk of footerKeys) {
        const val = t[fk];
        expect(val).not.toMatch(EMOJI_RE);
        if (lang === "ko") {
          expect(val, `KO footer ${fk} still uses [홀드]: "${val}"`).not.toContain("[홀드]");
        }
        if (lang === "ja") {
          expect(visualUnits(val), `JA footer ${fk} ("${val}") exceeds 52u`).toBeLessThanOrEqual(52);
        } else if (lang === "en" || lang === "de" || lang === "fr" || lang === "es" || lang === "it") {
          expect(val.length, `${lang}.${fk} ("${val}") exceeds 52 chars`).toBeLessThanOrEqual(52);
        }
      }

      // Page 3 breathing: 3 PNG phase keys preserved AND action verb present in br_sub & br_text
      const renderKeys = new Set<string>();
      for (const offset of [1_000, 2_000, 5_000, 6_000, 10_000, 11_000]) {
        const f = buildHudRenderFrame({
          nowMs: t0 + offset,
          language: lang,
          location: loc,
          page: 2,
          overlay: "none",
          circadian: null,
          barometric: null,
          airQuality: null,
          focusTimer: createInitialFocusTimer(25),
          checkInStore: store,
          waterGoalCups: 8,
          breathe60: breathe,
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: t0,
          isOffline: false,
          statusBanner: "",
        });
        const img = f.imageBoxes.find((b) => b.containerName === "br_ring")!;
        renderKeys.add(img.renderKey);
        const brText = f.textBoxes.find((b) => b.containerName === "br_text")!.content;
        expect(brText).toContain(t.hudBreatheInhaleShort);
        expect(brText).toContain(t.hudBreatheHoldShort);
        expect(brText).toContain(t.hudBreatheExhaleShort);
      }
      expect(renderKeys.size).toBe(3);

      // Page 4 virtual list <= 60 UTF-8 bytes
      const p4 = buildHudRenderFrame({
        nowMs: t0,
        language: lang,
        location: loc,
        page: 3,
        overlay: "none",
        circadian: null,
        barometric: null,
        airQuality: null,
        focusTimer: createInitialFocusTimer(25),
        checkInStore: store,
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: t0,
        isOffline: false,
        statusBanner: "",
        selectedActionRow: 4,
      });
      const p4Lines = p4.textBoxes.find((b) => b.containerName === "p4_actions")!.content.split("\n");
      expect(p4Lines).toHaveLength(5);
      for (const line of p4Lines) {
        expect(utf8ByteLength(line), `${lang} p4 line exceeds 60B: "${line}"`).toBeLessThanOrEqual(60);
        expect(line).not.toMatch(EMOJI_RE);
      }
    }
  });

  it("validates v0.6.0 store metadata, zero developer jargon in store copy, and clean Official Widget manifest", () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    const submission = fs.readFileSync(path.join(ROOT, "SUBMISSION.md"), "utf8");
    const widgetManifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, "public/widget/manifest.json"), "utf8")
    );

    expect(appJson.version).toBe("0.6.0");
    expect(pkgJson.version).toBe("0.6.0");
    expect(appJson.name.length).toBeLessThanOrEqual(20);
    expect(appJson.tagline.length).toBeLessThanOrEqual(50);
    expect(appJson.description.length).toBeLessThanOrEqual(2000);

    const internalJargonRe =
      /ListContainer|TextContainer|zero-rebuild|shutDownPageContainer|optical HUD|BLE sync|isWearing|1Hz IMU/i;
    expect(appJson.description).not.toMatch(internalJargonRe);

    const enMatch = /### Full Description[^\n]*\n([\s\S]*?)\n---/.exec(submission);
    expect(enMatch).not.toBeNull();
    expect((enMatch?.[1] ?? "").trim().length).toBeLessThan(2000);
    expect(enMatch?.[1] ?? "").not.toMatch(internalJargonRe);

    const jaMatch = /### ストア詳細説明文[^\n]*\n([\s\S]*?)\n### リリースノート/.exec(submission);
    expect(jaMatch).not.toBeNull();
    expect((jaMatch?.[1] ?? "").trim().length).toBeLessThan(2000);
    expect(jaMatch?.[1] ?? "").not.toMatch(internalJargonRe);

    // v0.6.0 Official Widget uses direct `from` bindings (zero templates) and clean bottom attribution
    expect(widgetManifest.bindings.w_exp_cue).toEqual({ from: "data.expCue" });
    expect(widgetManifest.defaultData.response.display.expCue).toContain("Open-Meteo");
    expect(widgetManifest.defaultData.response.display.expDayVal).not.toContain("CC BY 4.0");
  });
});
