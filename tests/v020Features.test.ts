import { describe, expect, it } from "vitest";
import { utf8ByteLength } from "@evenrealities/even_hub_sdk";
import { createInactiveBreathe60, startBreathe60 } from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import {
  applyWearingStatusToTimer,
  createInitialCheckInStore,
  createInitialFocusTimer,
  pauseTimer,
  startOrResumeTimer,
} from "../src/focusCheckin";
import { normalizeSparklineSeries } from "../src/g2Canvas";
import { buildHudRenderFrame, buildMenuForState } from "../src/hudFormatter";
import { detectInitialLanguage, getStrings, SUPPORTED_LANGUAGES } from "../src/i18n";
import { ImageTransferQueue } from "../src/imageQueue";
import {
  computeDownwardPitchDeg,
  createInitialPostureCueState,
  DEFAULT_POSTURE_CONFIG,
  isDownwardPitch,
  stepPostureCueWithImu,
  triggerPreviewEyeRest,
} from "../src/postureCue";
import { extractPressureHistory12h } from "../src/pressureAir";
import type { ForecastPayload, HudOverlayMode } from "../src/types";

const EMOJI_RE = /[\uD800-\uDFFF\u2600-\u27BF]/;

describe("8-language i18n completeness, <= 32 byte G2 menus, <= 60 byte List rows, and zero emojis", () => {
  it("supports all 8 official Even Hub languages with auto-detection", () => {
    expect(SUPPORTED_LANGUAGES).toEqual(["en", "ja", "zh", "ko", "de", "fr", "es", "it"]);
    expect(detectInitialLanguage("ja-JP")).toBe("ja");
    expect(detectInitialLanguage("zh-CN")).toBe("zh");
    expect(detectInitialLanguage("ko-KR")).toBe("ko");
    expect(detectInitialLanguage("de-DE")).toBe("de");
    expect(detectInitialLanguage("fr-FR")).toBe("fr");
    expect(detectInitialLanguage("es-MX")).toBe("es");
    expect(detectInitialLanguage("it-IT")).toBe("it");
    expect(detectInitialLanguage("pt-BR")).toBe("en");
  });

  it("guarantees every G2 contextual menu item is <= 32 UTF-8 bytes, List row <= 60 bytes, and emoji-free across all 8 languages", () => {
    const overlays: HudOverlayMode[] = ["none", "baroDetail", "card", "eyeRest"];
    const pages: Array<0 | 1 | 2 | 3> = [0, 1, 2, 3];

    for (const lang of SUPPORTED_LANGUAGES) {
      const t = getStrings(lang);
      expect(t.hudHeaderP1).not.toMatch(EMOJI_RE);
      expect(t.hudHeaderP2(50)).not.toMatch(EMOJI_RE);
      expect(t.hudHeaderBreathe60).not.toMatch(EMOJI_RE);
      expect(t.hudHeaderP3(3)).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP1).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP2Idle).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP2Running).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP2Paused).not.toMatch(EMOJI_RE);
      expect(t.hudFooterBreatheIdle).not.toMatch(EMOJI_RE);
      expect(t.hudFooterBreatheRunning).not.toMatch(EMOJI_RE);
      expect(t.hudFooterBreathePaused).not.toMatch(EMOJI_RE);
      expect(t.hudFooterP3).not.toMatch(EMOJI_RE);

      for (const overlay of overlays) {
        for (const page of pages) {
          for (const running of [false, true]) {
            for (const mode of ["focus", "break"] as const) {
              const items = buildMenuForState(lang, overlay, page, running, mode);
              expect(items.length).toBeGreaterThan(0);
              expect(items.length).toBeLessThanOrEqual(10);
              for (const item of items) {
                expect(item.itemName.length).toBeGreaterThan(0);
                expect(utf8ByteLength(item.itemName)).toBeLessThanOrEqual(32);
                expect(item.itemName).not.toMatch(EMOJI_RE);
              }
            }
          }
        }
      }

      // Render Page 1, Page 2, Page 3 (60s Breathe), and Page 4 (ListContainer) per language
      for (const cfg of [
        { overlay: "none" as const, page: 0 as const },
        { overlay: "none" as const, page: 1 as const },
        { overlay: "none" as const, page: 2 as const },
        { overlay: "none" as const, page: 3 as const },
      ]) {
        const nowMs = Date.UTC(2026, 11, 8, 1, 0, 0);
        const frame = buildHudRenderFrame({
          nowMs,
          language: lang,
          location: presetToLocation(findCityPreset("tokyo")),
          page: cfg.page,
          overlay: cfg.overlay,
          circadian: null,
          barometric: null,
          airQuality: null,
          focusTimer: createInitialFocusTimer(25),
          checkInStore: createInitialCheckInStore(),
          waterGoalCups: 8,
          breathe60: cfg.page === 2 ? startBreathe60(nowMs - 2000) : createInactiveBreathe60(),
          postureCue: createInitialPostureCueState(),
          imuActive: false,
          isWearing: true,
          fetchedAtMs: null,
          isOffline: false,
          statusBanner: "",
        });
        for (const box of frame.textBoxes) {
          expect(box.content).not.toMatch(EMOJI_RE);
        }
        for (const lb of frame.listBoxes) {
          for (const row of lb.itemNames) {
            expect(utf8ByteLength(row)).toBeLessThanOrEqual(60);
            expect(row).not.toMatch(EMOJI_RE);
          }
        }
      }
    }
  });
});

describe("12-hour barometric history extraction & sparkline normalization", () => {
  it("extracts 13 hourly points (-12h..now) and normalizes cleanly", () => {
    const nowSec = 1_796_700_000;
    const hourlyTimeSec: number[] = [];
    const hourlyPressureHpa: number[] = [];
    for (let h = -15; h <= 3; h++) {
      hourlyTimeSec.push(nowSec + h * 3600);
      hourlyPressureHpa.push(1015 - (h + 15) * 0.5);
    }
    const forecast: ForecastPayload = {
      latitude: 35.67,
      longitude: 139.65,
      utcOffsetSeconds: 32400,
      timezone: "Asia/Tokyo",
      currentTimeSec: nowSec,
      cloudCoverPct: 50,
      uvIndex: 1,
      surfacePressureHpa: 1007.5,
      hourlyTimeSec,
      hourlyPressureHpa,
      hourlyCloudCoverPct: [],
      hourlyUvIndex: [],
      dailySunriseSec: [nowSec - 3600],
      dailySunsetSec: [nowSec + 28800],
    };

    const history = extractPressureHistory12h(forecast);
    expect(history).toHaveLength(13);
    expect(history[0]).toBe(1013.5);
    expect(history[history.length - 1]).toBe(1007.5);

    const { normalized, min, max } = normalizeSparklineSeries(history);
    expect(min).toBe(1007.5);
    expect(max).toBe(1013.5);
    expect(normalized[0]).toBeCloseTo(1, 2);
    expect(normalized[normalized.length - 1]).toBeCloseTo(0, 2);
  });
});

describe("Serialized, epoch-cancellable BLE ImageTransferQueue", () => {
  it("serializes image transfers strictly 1-at-a-time and deduplicates identical render keys", async () => {
    let active = 0;
    let maxActive = 0;
    const delivered: string[] = [];

    const queue = new ImageTransferQueue(async (id, name) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 15));
      delivered.push(`${id}:${name}`);
      active -= 1;
      return { ok: true };
    });

    queue.enqueue([
      { containerID: 2, containerName: "arc", renderKey: "k1", produceBytes: async () => [1, 2] },
      { containerID: 3, containerName: "hero", renderKey: "k2", produceBytes: async () => [3, 4] },
    ]);
    await queue.waitIdle();

    expect(maxActive).toBe(1);
    expect(delivered).toEqual(["2:arc", "3:hero"]);

    queue.enqueue([
      { containerID: 2, containerName: "arc", renderKey: "k1", produceBytes: async () => [1, 2] },
    ]);
    await queue.waitIdle();
    expect(delivered).toEqual(["2:arc", "3:hero"]);
  });

  it("drops stale pending tiles immediately on bumpEpoch()", async () => {
    const sent: string[] = [];
    const queue = new ImageTransferQueue(async (id, name) => {
      await new Promise((r) => setTimeout(r, 25));
      sent.push(`${id}:${name}`);
      return { ok: true };
    });

    const epoch1 = queue.currentEpoch;
    queue.enqueue(
      [
        { containerID: 2, containerName: "old1", renderKey: "a", produceBytes: async () => [1] },
        { containerID: 3, containerName: "old2", renderKey: "b", produceBytes: async () => [2] },
      ],
      epoch1
    );

    const epoch2 = queue.bumpEpoch(true);
    queue.enqueue(
      [{ containerID: 2, containerName: "new1", renderKey: "c", produceBytes: async () => [9] }],
      epoch2
    );

    await queue.waitIdle();
    expect(sent).not.toContain("3:old2");
    expect(sent).toContain("2:new1");
  });
});

describe("isWearing smart auto-pause/auto-resume & IMU 20-20-20 posture state machine", () => {
  it("auto-pauses running focus on removal and auto-resumes on re-wear without disturbing manual pause", () => {
    const t0 = 1_796_700_000_000;
    const running = startOrResumeTimer(createInitialFocusTimer(25), t0);

    const removed = applyWearingStatusToTimer(running, false, true, t0 + 60_000);
    expect(removed.changed).toBe("auto-paused");
    expect(removed.state.status).toBe("paused");
    expect(removed.state.pausedByRemove).toBe(true);

    const worn = applyWearingStatusToTimer(removed.state, true, true, t0 + 180_000);
    expect(worn.changed).toBe("auto-resumed");
    expect(worn.state.status).toBe("running");
    expect(worn.state.pausedByRemove).toBe(false);

    const manualPause = pauseTimer(worn.state, t0 + 200_000, false);
    const stayPaused = applyWearingStatusToTimer(manualPause, true, true, t0 + 240_000);
    expect(stayPaused.changed).toBeNull();
    expect(stayPaused.state.status).toBe("paused");
  });

  it("triggers 20-20-20 eye-rest after sustained downward IMU pitch and dismisses cleanly on look-up", () => {
    const downSample = { x: 0.45, y: 0.0, z: 0.89 };
    const levelSample = { x: 0.02, y: 0.0, z: 1.0 };

    expect(computeDownwardPitchDeg(downSample)).toBeGreaterThan(20);
    expect(isDownwardPitch(downSample)).toBe(true);
    expect(isDownwardPitch(levelSample)).toBe(false);

    const cfg = { ...DEFAULT_POSTURE_CONFIG, downwardHoldMs: 10_000, restDurationMs: 20_000 };
    let st = createInitialPostureCueState();
    const t0 = 100_000;

    let res = stepPostureCueWithImu(st, downSample, t0, cfg);
    st = res.state;
    expect(res.triggeredRest).toBe(false);

    res = stepPostureCueWithImu(st, downSample, t0 + 10_000, cfg);
    st = res.state;
    expect(res.triggeredRest).toBe(true);
    expect(st.phase).toBe("resting");

    res = stepPostureCueWithImu(st, levelSample, t0 + 12_000, cfg);
    st = res.state;
    res = stepPostureCueWithImu(st, levelSample, t0 + 16_000, cfg);
    st = res.state;
    expect(res.completedRest).toBe(true);
    expect(st.phase).toBe("monitoring");

    const preview = triggerPreviewEyeRest(st, t0 + 20_000);
    expect(preview.phase).toBe("resting");
  });
});
