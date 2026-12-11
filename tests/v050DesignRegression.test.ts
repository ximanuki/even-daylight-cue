import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import { createInitialCheckInStore, createInitialFocusTimer } from "../src/focusCheckin";
import { drawOpticalGraphic, type OpticalGraphicSpec } from "../src/g2Canvas";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { createInitialPostureCueState } from "../src/postureCue";
import type { BarometricSnapshot } from "../src/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;
const FORBIDDEN_KANJI_PAGE = "\u9801";

const PRESERVED_116_IDS = [
  "appTitle",
  "appSubtitle",
  "bridgeStatus",
  "btnViewMode",
  "hudMirrorLabel",
  "hudModeBadge",
  "hudStage",
  "controlsDetails",
  "controlsDetailsSummary",
  "controlsLabel",
  "btnPrevPage",
  "btnTapAction",
  "btnHoldAction",
  "btnDoubleTap",
  "btnNextPage",
  "labelLocation",
  "citySelect",
  "labelLanguage",
  "langSelect",
  "btnUseGps",
  "btnRefresh",
  "locationSummary",
  "freshnessSummary",
  "tabPage0",
  "tabPage1",
  "tabPage2",
  "tabPage3",
  "cardPage0",
  "cardConditionTitle",
  "circadianPhaseBadge",
  "circadianCountdown",
  "circadianGuidance",
  "dtMorningLight",
  "metricMorningLight",
  "dtDeepWork",
  "metricDeepWork",
  "dtCaffeine",
  "metricCaffeine",
  "metricSolarLabel",
  "metricSolar",
  "cardBaroDetailTitle",
  "pressureStatusBadge",
  "labelSurfacePressure",
  "pressureCurrent",
  "pressureDeltas",
  "labelUsAqi",
  "airAqi",
  "airPm25",
  "pressureCue",
  "airCue",
  "btnOpenBaroDetail",
  "disclaimerInline",
  "caffeineAnchorLabel",
  "caffeineAnchorSelect",
  "optSunset3",
  "optSunset2",
  "optSunset4",
  "optBed22",
  "optBed23",
  "optBed24",
  "caffeineAnchorNote",
  "cardPage1",
  "cardFocusTitle",
  "focusModeBadge",
  "focusClock",
  "focusTodaySummary",
  "focusStatusBadge",
  "btnTimerToggle",
  "btnSkipBreak",
  "btnTimerReset",
  "hardwareSectionTitle",
  "toggleAutoPauseLabel",
  "toggleAutoPauseHint",
  "chkAutoPause",
  "toggleImuLabel",
  "toggleImuHint",
  "chkImuOptIn",
  "btnPreviewEyeRest",
  "cardPage2",
  "cardBreatheTitle",
  "breathePhaseBadge",
  "breatheClock",
  "breatheCycleSummary",
  "breatheStatusBadge",
  "breatheCueText",
  "btnBreatheToggle",
  "btnBreatheReset",
  "cardPage3",
  "cardActionsTitle",
  "streakBadge",
  "dailyRhythmHeader",
  "checkinCount",
  "chkDaylight",
  "chkDaylightText",
  "chkCaffeine",
  "chkCaffeineText",
  "chkFocus",
  "chkFocusText",
  "checkinFocusHint",
  "hydrationTitle",
  "waterCountBadge",
  "waterProgressFill",
  "btnWaterMinus",
  "btnWaterPlus",
  "hydrationGoalLabel",
  "waterGoalSelect",
  "hydrationHint",
  "caffeineTitle",
  "coffeeCountBadge",
  "btnCoffeeMinus",
  "btnCoffeePlus",
  "caffeineHint",
  "attributionFooter",
  "disclaimerFooter",
  "logSummary",
  "eventLog",
] as const;

function recordCanvasOps(spec: OpticalGraphicSpec): string[] {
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
    fillRect: (x: number, y: number, w: number, h: number) =>
      ops.push(`fillRect(${x},${y},${w},${h})`),
    beginPath: () => ops.push("beginPath"),
    closePath: () => ops.push("closePath"),
    moveTo: (x: number, y: number) => ops.push(`M(${x.toFixed(1)},${y.toFixed(1)})`),
    lineTo: (x: number, y: number) => ops.push(`L(${x.toFixed(1)},${y.toFixed(1)})`),
    bezierCurveTo: () => ops.push("C"),
    quadraticCurveTo: () => ops.push("Q"),
    arc: (x: number, y: number, r: number) => ops.push(`A(${x.toFixed(1)},${y.toFixed(1)},${r.toFixed(1)})`),
    roundRect: (x: number, y: number, w: number, h: number, r: number) =>
      ops.push(`RR(${x},${y},${w},${h},${r})`),
    setLineDash: (arr: number[]) => ops.push(`dash(${arr.join(",")})`),
    fill: () => ops.push(`fill(${mockCtx.fillStyle})`),
    stroke: () => ops.push(`stroke(${mockCtx.strokeStyle})`),
    measureText: (txt: string) => ({ width: txt.length * 7 }),
    fillText: (txt: string) => ops.push(`text(${txt})`),
  } as unknown as CanvasRenderingContext2D;

  drawOpticalGraphic(mockCtx, spec);
  return ops;
}

describe("v0.5.0 Light×Dark Companion Design & G2 Refined Optical Hairline Regression", () => {
  it("preserves all 116 existing DOM IDs (+ only 3 authorized new IDs) and enforces zero-FOUC theme head setup in index.html", () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    const idSet = new Set(ids);

    expect(ids.length).toBe(idSet.size);
    expect(PRESERVED_116_IDS).toHaveLength(116);
    for (const id of PRESERVED_116_IDS) {
      expect(idSet.has(id), `Missing preserved DOM ID: #${id}`).toBe(true);
    }

    const added = ids.filter((id) => !(PRESERVED_116_IDS as readonly string[]).includes(id));
    expect(new Set(added)).toEqual(new Set(["metaThemeColor", "btnThemeToggle", "cityQuickRail"]));

    expect(html).toContain("viewport-fit=cover");
    expect(html).toContain('<meta name="color-scheme" content="light dark" />');
    expect(html).toContain("daylight_cue_theme_pref");
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-controls="cardPage0"');
    expect(html).toContain('aria-controls="cardPage3"');
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("cdn.");
    expect(html).not.toContain(FORBIDDEN_KANJI_PAGE);
  });

  it("enforces TE Warm Gallery Light × Linear Obsidian Dark CSS tokens, zero hardcoded legacy colors, zero G2 green leakage, and a11y rules", () => {
    const css = fs.readFileSync(path.join(ROOT, "src/styles.css"), "utf8");

    expect(css).toContain('html[data-theme="light"]');
    expect(css).toContain('html[data-theme="dark"]');
    expect(css).toContain("#F2F1EC");
    expect(css).toContain("#FAF9F5");
    expect(css).toContain("#090A0C");
    expect(css).toContain("#111317");
    expect(css).toContain("--lens-bg: #030905");
    expect(css).toContain("font-variant-numeric: tabular-nums");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("env(safe-area-inset-top)");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("font-size: 16px");
    expect(css).not.toContain("--g2-green");
    expect(css).not.toContain("fonts.googleapis.com");
    expect(css).not.toContain("@import");

    // Legacy hardcoded colors that broke Light theme MUST be gone
    for (const legacy of ["#0f172a", "#334155", "#0284c7", "#d97706", "#dc2626", "#1e5c35"]) {
      expect(css.toLowerCase(), `Legacy hardcoded color ${legacy} remains in src/styles.css`).not.toContain(legacy);
    }

    // G2 phosphor levels must be scoped inside .hud-stage, never on :root
    const rootBlock = css.slice(0, css.indexOf('html[data-theme="dark"]'));
    expect(rootBlock).not.toContain("--g2-l4");
    expect(rootBlock).not.toContain("--g2-l1");
    expect(css).toContain(".hud-stage {");
  });

  it("provides all 5 new & 2 revised v0.5.0 i18n keys cleanly across all 8 languages with zero U+9801, forbidden copy, or emojis", () => {
    const forbiddenJa = /締切|集中ブロック|夜間リラックス|星座|BRK|FOC|光学呼吸|実行\/\+1|くもり|会議|meeting/i;

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      const vals = [
        t.uiThemeAuto,
        t.uiThemeLight,
        t.uiThemeDark,
        t.uiBreatheRhythmTag,
        t.uiQuickCitiesAria,
        t.controlsDetailsSummary,
        t.companionCafAfter("13:28"),
      ];
      for (const v of vals) {
        expect(v.trim().length, `Empty v0.5.0 string in ${lang}`).toBeGreaterThan(0);
        expect(v, `Forbidden U+9801 in ${lang}: ${v}`).not.toContain(FORBIDDEN_KANJI_PAGE);
        expect(v, `Emoji in ${lang}: ${v}`).not.toMatch(EMOJI_RE);
        if (lang === "ja") {
          expect(v, `Forbidden JA term in ${v}`).not.toMatch(forbiddenJa);
        }
      }
      expect(t.uiBreatheRhythmTag).toBe("4-4-6");
      expect(t.controlsDetailsSummary.length).toBeLessThanOrEqual(20);
    }
    expect(getStrings("ja").companionCafAfter("13:28")).toBe("13:28以降 控えめ");
    expect(getStrings("ja").controlsDetailsSummary).toBe("操作テスト");
  });

  it("implements Refined Optical Hairline on G2 Canvas, preserves p4_actions border contract & 3-PNG/14s breathing BLE dedup, and lifts Widget footers to 4/3/2", () => {
    const g2Src = fs.readFileSync(path.join(ROOT, "src/g2Canvas.ts"), "utf8");
    expect(g2Src).not.toContain("drawFrameBorder");
    expect(g2Src).toContain("drawTopHairline");

    // Circular / character graphics draw ZERO full-canvas 4-sided roundRect borders
    const focusOps = recordCanvasOps({
      kind: "focusRing",
      width: 160,
      height: 144,
      progress01: 0.4,
      centerLabel: "40%",
      subLabel: "集中タイム",
      status: "running",
      sessionMode: "focus",
      offHead: false,
    });
    expect(focusOps.some((op) => op.startsWith("RR(0.5,0.5,"))).toBe(false);

    const breatheOps = recordCanvasOps({
      kind: "breatheRing",
      width: 160,
      height: 144,
      phase: "inhale",
      status: "running",
      phase01: 0.5,
      label: "吸う",
      subLabel: "",
    });
    expect(breatheOps.some((op) => op.startsWith("RR(0.5,0.5,"))).toBe(false);

    // Hero countdown uses left 3px bar at x=0 and top hairline at y=0.5 (no 4-sided box)
    const heroOps = recordCanvasOps({
      kind: "heroCountdown",
      width: 278,
      height: 84,
      topLabel: "集中タイム",
      bigText: "2時間15分",
      subText: "13:28まで",
      accentLevel: 15,
    });
    expect(heroOps).toContain("M(0.0,0.5)");
    expect(heroOps).toContain("L(278.0,0.5)");
    expect(heroOps).toContain("fillRect(0,2,3,80)");
    expect(heroOps.some((op) => op.startsWith("RR(0.5,0.5,"))).toBe(false);

    // Alert baro pill keeps inverted filled badge + left 3px luminous bar
    const dropBaro: BarometricSnapshot = {
      currentHpa: 1004.2,
      delta3h: -3.2,
      delta6h: -5.1,
      status: "DROP_ALERT",
      statusLabel: "Drop Alert",
      cue: "Pressure dropping fast",
      pressureHistory12h: [1010, 1009, 1008, 1007, 1005.5, 1004.2],
    };
    const alertPillOps = recordCanvasOps({
      kind: "compactBaroAqiPill",
      width: 278,
      height: 104,
      baro: dropBaro,
      air: { usAqi: 42, pm25: 8.1, tier: "GOOD", verdict: "CLEAN", tierLabel: "Good", cue: "Air quality is good" },
      baroBadgeText: "低下警戒",
      aqiTierText: "良好",
      cueText: "気圧が急低下中",
    });
    expect(alertPillOps).toContain("fillRect(0,2,3,100)");
    expect(alertPillOps.some((op) => op.startsWith("RR("))).toBe(true); // inverted alert badge retained

    // Normal baro pill uses borderless text (zero roundRect)
    const stableBaro: BarometricSnapshot = {
      currentHpa: 1014.5,
      delta3h: 0.2,
      delta6h: 0.4,
      status: "STABLE",
      statusLabel: "Stable",
      cue: "Pressure is steady",
      pressureHistory12h: [1014, 1014.2, 1014.5],
    };
    const stablePillOps = recordCanvasOps({
      kind: "compactBaroAqiPill",
      width: 278,
      height: 104,
      baro: stableBaro,
      air: { usAqi: 30, pm25: 5.0, tier: "GOOD", verdict: "CLEAN", tierLabel: "Good", cue: "Air quality is good" },
      baroBadgeText: "安定",
      aqiTierText: "良好",
      cueText: "気圧は安定しています",
    });
    expect(stablePillOps.some((op) => op.startsWith("RR("))).toBe(false);

    // hudFormatter contracts: p4_actions borderColor=5 preserved; p2_body / br_text / card_body dimmed to 3
    const loc = presetToLocation(findCityPreset("tokyo"));
    const nowMs = Date.UTC(2026, 11, 8, 2, 0, 0);
    const makeBase = (page: 0 | 1 | 2 | 3, overlay: "none" | "card" = "none") =>
      buildHudRenderFrame({
        nowMs,
        language: "ja",
        location: loc,
        page,
        overlay,
        circadian: null,
        barometric: stableBaro,
        airQuality: null,
        focusTimer: createInitialFocusTimer(25),
        checkInStore: createInitialCheckInStore(),
        waterGoalCups: 8,
        breathe60: startBreathe60(nowMs),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
        selectedActionRow: 0,
      });

    const p2 = makeBase(1);
    expect(p2.textBoxes.find((b) => b.containerName === "p2_body")?.borderColor).toBe(3);

    const p3 = makeBase(2);
    expect(p3.textBoxes.find((b) => b.containerName === "br_text")?.borderColor).toBe(3);
    expect(p3.imageBoxes.find((b) => b.containerName === "br_ring")?.renderKey).toBe(
      "br60:v040:inhale"
    );

    const p4 = makeBase(3);
    const p4Box = p4.textBoxes.find((b) => b.containerName === "p4_actions");
    expect(p4Box?.borderWidth).toBe(1);
    expect(p4Box?.borderColor).toBe(5);
    expect(p4Box?.borderRadius).toBe(8);

    const card = makeBase(0, "card");
    expect(card.textBoxes.find((b) => b.containerName === "card_body")?.borderColor).toBe(3);

    // Widget layout.json 4/3/2 optical luminance hierarchy
    const widgetLayout = JSON.parse(
      fs.readFileSync(path.join(ROOT, "public/widget/layout.json"), "utf8")
    );
    const cardTexts = widgetLayout.card.textObject as Array<{
      containerName: string;
      textColor: number;
    }>;
    const expTexts = widgetLayout.expanded.textObject as Array<{
      containerName: string;
      textColor: number;
    }>;
    expect(cardTexts.find((c) => c.containerName === "w_card_hero")?.textColor).toBe(4);
    expect(cardTexts.find((c) => c.containerName === "w_card_baro")?.textColor).toBe(4);
    expect(cardTexts.find((c) => c.containerName === "w_card_col_val")?.textColor).toBe(3);
    expect(cardTexts.find((c) => c.containerName === "w_card_hdr")?.textColor).toBe(2);
    expect(cardTexts.find((c) => c.containerName === "w_card_col_lbl")?.textColor).toBe(2);
    expect(expTexts.find((c) => c.containerName === "w_exp_day_hero")?.textColor).toBe(4);
    expect(expTexts.find((c) => c.containerName === "w_exp_env_hero")?.textColor).toBe(4);
    expect(expTexts.find((c) => c.containerName === "w_exp_day_val")?.textColor).toBe(3);
    expect(expTexts.find((c) => c.containerName === "w_exp_env_val")?.textColor).toBe(3);
    expect(expTexts.find((c) => c.containerName === "w_exp_hdr")?.textColor).toBe(2);
    expect(expTexts.find((c) => c.containerName === "w_exp_cue")?.textColor).toBe(2);
  });
});
