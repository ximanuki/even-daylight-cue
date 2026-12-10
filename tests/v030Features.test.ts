import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { EvenAppBridge } from "@evenrealities/even_hub_sdk";
import {
  BREATHE60_TOTAL_MS,
  createInactiveBreathe60,
  getBreathe60Snapshot,
  reconcileBreathe60,
  startBreathe60,
  stopBreathe60,
  togglePauseBreathe60,
} from "../src/breathe60";
import { findCityPreset, presetToLocation } from "../src/cities";
import {
  adjustWaterCups,
  createInitialCheckInStore,
  createInitialFocusTimer,
  startOrResumeTimer,
} from "../src/focusCheckin";
import { EvenHudController } from "../src/hudController";
import { buildHudRenderFrame } from "../src/hudFormatter";
import { createInitialPostureCueState } from "../src/postureCue";

describe("v0.3.0 Standalone 60s 4-4-6 Optical Breathing Pacer", () => {
  it("steps through 4s Inhale -> 4s Hold -> 6s Exhale across 60s, supports pause/resume, and stops cleanly", () => {
    const t0 = 1_796_700_000_000;
    let st = startBreathe60(t0);
    expect(st.status).toBe("running");

    // 1.5s -> Inhale
    const s1 = getBreathe60Snapshot(st, t0 + 1_500);
    expect(s1.phase).toBe("inhale");
    expect(s1.phaseSecondsLeft).toBe(3);
    expect(s1.cycleNumber).toBe(1);

    // 5.2s -> Hold (4s..8s)
    const s2 = getBreathe60Snapshot(st, t0 + 5_200);
    expect(s2.phase).toBe("hold");
    expect(s2.ringFactor01).toBe(1);
    expect(s2.phaseSecondsLeft).toBe(3);

    // 10.5s -> Exhale (8s..14s)
    const s3 = getBreathe60Snapshot(st, t0 + 10_500);
    expect(s3.phase).toBe("exhale");
    expect(s3.phaseSecondsLeft).toBe(4);

    // Pause at 10.5s, wait 20s, resume -> elapsed must stay frozen at 10.5s
    st = togglePauseBreathe60(st, t0 + 10_500);
    expect(st.status).toBe("paused");
    expect(getBreathe60Snapshot(st, t0 + 30_500).totalRemainingMs).toBe(BREATHE60_TOTAL_MS - 10_500);

    st = togglePauseBreathe60(st, t0 + 30_500);
    expect(st.status).toBe("running");

    // Finish at +49.5s more -> completed
    st = reconcileBreathe60(st, t0 + 30_500 + 50_000);
    expect(st.status).toBe("completed");
    expect(getBreathe60Snapshot(st, t0 + 90_000).totalRemainingMs).toBe(0);

    // Stop resets to inactive
    st = stopBreathe60();
    expect(st.status).toBe("inactive");
  });
});

describe("v0.4.1 Page 4 Zero-Rebuild Virtual List Stability", () => {
  it("never calls rebuildPageContainer on background ticks OR when actions update rows on Page 4 (uses textContainerUpgrade in-place)", async () => {
    const createStartUpPageContainer = vi.fn(async () => 0);
    const rebuildPageContainer = vi.fn(async () => true);
    const textContainerUpgrade = vi.fn(async () => true);

    const bridge = {
      onEvenHubEvent: vi.fn(() => () => {}),
      onDeviceStatusChanged: vi.fn(() => () => {}),
      onLaunchSource: vi.fn(() => () => {}),
      shutDownPageContainer: vi.fn(async () => true),
      imuControl: vi.fn(async () => true),
      createStartUpPageContainer,
      rebuildPageContainer,
      textContainerUpgrade,
      updateImageRawData: vi.fn(async () => "success"),
      getAppLocation: vi.fn(async () => null),
    } as unknown as EvenAppBridge;

    const controller = new EvenHudController({
      onNextPage: () => {},
      onPrevPage: () => {},
      onTap: () => {},
      onListItemClick: () => {},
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
    controller.attachBridge(bridge);

    const loc = presetToLocation(findCityPreset("tokyo"));
    const t0 = Date.UTC(2026, 11, 8, 5, 30, 0);
    const runningFocus = startOrResumeTimer(createInitialFocusTimer(25), t0);
    let checkIn = createInitialCheckInStore();

    const makeFrame = (nowMs: number, store = checkIn) =>
      buildHudRenderFrame({
        nowMs,
        language: "ja",
        location: loc,
        page: 3,
        overlay: "none",
        circadian: null,
        barometric: null,
        airQuality: null,
        focusTimer: runningFocus,
        checkInStore: store,
        waterGoalCups: 8,
        breathe60: createInactiveBreathe60(),
        postureCue: createInitialPostureCueState(),
        imuActive: false,
        isWearing: true,
        fetchedAtMs: nowMs,
        isOffline: false,
        statusBanner: "",
      });

    // Initial render of Page 4 creates startup container with bordered TextContainer virtual list
    controller.render(makeFrame(t0));
    await new Promise((r) => setTimeout(r, 15));
    expect(createStartUpPageContainer).toHaveBeenCalledTimes(1);
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);

    // Advance by 65 seconds (both focus timer seconds AND header clock minute change!)
    controller.render(makeFrame(t0 + 65_000));
    await new Promise((r) => setTimeout(r, 15));
    // MUST NOT rebuild container — only textContainerUpgrade on header & subtext!
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);
    expect(textContainerUpgrade).toHaveBeenCalled();

    // Now user taps Water +1 -> virtual list updates IN-PLACE via textContainerUpgrade with ZERO rebuildPageContainer!
    checkIn = adjustWaterCups(checkIn, "2026-12-08", 1);
    controller.render(makeFrame(t0 + 66_000, checkIn));
    await new Promise((r) => setTimeout(r, 15));
    expect(rebuildPageContainer).toHaveBeenCalledTimes(0);
    expect(textContainerUpgrade.mock.calls.some(([arg]: any[]) => arg?.containerName === "p4_actions")).toBe(true);
  });
});

describe("v0.5.1 Manifest, Submission & Copy-Hygiene Gates", () => {
  it("keeps app.json & package.json at v0.5.1, min_app_version 2.5.0, 8 languages, and SUBMISSION.md Full Description < 2000 chars", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const appJson = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
    const pkgJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    const submission = fs.readFileSync(path.join(root, "SUBMISSION.md"), "utf8");

    expect(appJson.version).toBe("0.5.1");
    expect(pkgJson.version).toBe("0.5.1");
    expect(appJson.min_app_version).toBe("2.5.0");
    expect(appJson.min_sdk_version).toBe("0.0.16");
    expect(appJson.supported_languages).toHaveLength(8);
    expect(new Set(appJson.supported_languages)).toEqual(
      new Set(["en", "de", "fr", "es", "it", "zh", "ja", "ko"])
    );

    const match = /### Full Description[^\n]*\n([\s\S]*?)\n---/.exec(submission);
    expect(match).not.toBeNull();
    const fullDesc = (match?.[1] ?? "").trim();
    expect(fullDesc.length).toBeGreaterThan(200);
    expect(fullDesc.length).toBeLessThan(2000);
  });
});
